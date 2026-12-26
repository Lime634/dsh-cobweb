// 蛛网页条目页（/okf/entry）：把 OKF 条目（项目概念/决定/锚点、案例/决定/锚点、理论概念/包）
// 服务端渲染成一张只读 HTML。给面板里「新窗口打开」与分享链接用。
//
// 契约（task-39）：
//   - 只读：不写任何文件、不记 activity（buildCase/buildTheory/buildAnchor 传 noActivity:true；
//     绝不调用 buildSearch/buildGraph/buildProject）；不要求 x-scribe。
//   - 不依赖客户端脚本渲染：关掉 JS 也能读；返回/复制是渐进增强。
//   - 全部动态文本转义；正文走 viewer/markdown.js 的 SafeMarkdown；链接只允许 http(s) 外链与
//     本页内部条目链接；未知/未解析 ref 只显示纯文本，不造坏链接。
//   - 内部链接保留 ref + 当前 project + library（以及 ?theme=），所以从条目页点进点出
//     不会丢当前项目/库/主题。
//   - 400/404 给简短友好 HTML；500 只给通用文案；不泄露堆栈、内部路径、notes。
//
// 这里只做「读 + 渲染」：项目用 loadProjectCached（概览才 withReadiness:true，约 1s；
// 其它项目条目 withReadiness:false），案例/理论/锚点复用 model.js 的 buildCase/buildTheory/buildAnchor，
// 保证与 /okf/net 的口径、版本对账、推断标记一致，不另写一套扫描/解析。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  NetError,
  TRUST_LABEL,
  parseRef,
  readBase,
  resolveSelection,
  loadProjectCached,
  loadCaseCached,
  casesOf,
  theoryDocsOf,
  normalizeNodeBase,
  targetInfo,
} from './core.js'
import { buildAnchor, buildCase, buildTheory } from './model.js'

// 安全 markdown：SafeMarkdown 挂到 globalThis；两个文件都是无外部依赖的静态资源。
import '../../viewer/vendor/marked.min.js'
import '../../viewer/markdown.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const VIEWER_DIR = path.resolve(HERE, '../../viewer')

// ── 文本/转义 ────────────────────────────────────────────────────────

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c])
}

// 单行化：标题/元信息/错误文案里不留换行与控制字符。
function cleanLine(v) {
  return String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// 错误文案：单行、去绝对路径、限长。只用于错误页（数据字段按原样/自行处理）。
function safeMessage(v) {
  let s = cleanLine(v)
  s = s.replace(/(^|[\s'"（(])(\/[^\s'"）)]+)/g, (m, lead) => `${lead}…`)
  if (s.length > 220) s = `${s.slice(0, 217)}…`
  return s
}

// 引用缩写：去掉理论 ref 里的 64 位 digest（完整值放在 title 里）。
function shortRef(raw) {
  const s = String(raw ?? '').trim()
  return s.replace(/^(theory:[a-z0-9][a-z0-9-]*)@sha256:[0-9a-f]{64}\//, '$1@…/')
}

// 本机绝对路径只显示末两段（不把 home/工作区目录铺在页面上）；相对路径原样。
function shortPath(p) {
  const s = String(p ?? '').trim()
  if (!s || !(s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s))) return s
  const parts = s.split(/[\\/]+/).filter(Boolean)
  return `…/${parts.slice(-2).join('/')}`
}

function shortHash(v) {
  const s = String(v ?? '').trim()
  if (s.length <= 26) return s
  return `${s.slice(0, 22)}…`
}

function isHttp(u) {
  return /^https?:\/\/[^\s]+$/i.test(String(u ?? '').trim())
}

function fmtTime(v) {
  const s = String(v ?? '').trim()
  if (!s) return ''
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2})?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(s)
  if (!m) return s
  return `${m[1]} ${m[2]}${m[3] === 'Z' ? ' UTC' : ` ${m[3]}`}`
}

function timeEl(v) {
  const s = String(v ?? '').trim()
  if (!s) return ''
  return `<time datetime="${esc(s)}">${esc(fmtTime(s))}</time>`
}

function genText(g) {
  if (!g || typeof g !== 'object') return ''
  const by = cleanLine(g.by)
  const at = g.at ? fmtTime(g.at) : ''
  return [by, at].filter(Boolean).join(' · ')
}

// ── 链接 ─────────────────────────────────────────────────────────────

function entryHref(ref, ctx = {}) {
  const q = new URLSearchParams()
  q.set('ref', String(ref))
  if (ctx.project) q.set('project', String(ctx.project))
  if (ctx.library) q.set('library', String(ctx.library))
  if (ctx.theme === 'dark' || ctx.theme === 'light') q.set('theme', ctx.theme)
  return `/okf/entry?${q.toString()}`
}

// 内部条目链接：href 里的 & 由 esc 转义；# 与中文由 URLSearchParams 编码。
function linkTo(ref, text, ctx) {
  const label = text == null || text === '' ? String(ref) : String(text)
  return `<a href="${esc(entryHref(ref, ctx))}">${esc(label)}</a>`
}

function externalLink(url, label) {
  const u = String(url ?? '').trim()
  if (!isHttp(u)) return esc(label ?? u)
  const text = label == null || label === '' ? u : String(label)
  return `<a class="ext" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`
}

function refMini(ref) {
  const raw = String(ref ?? '').trim()
  if (!raw) return ''
  return `<code class="ref-mini" title="${esc(raw)}">${esc(shortRef(raw))}</code>`
}

function mapLegacyRef(base, raw) {
  try {
    const t = theoryDocsOf(base)
    const hit = t.byKey.get(raw)
    if (hit?.ref) return { ref: hit.ref, kind: 'theory' }
  } catch {
    /* 继续 */
  }
  try {
    const cs = casesOf(base)
    const rec = cs.byLegacy.get(raw)
    if (rec?.case_id) return { ref: `case:${rec.case_id}`, kind: 'case' }
  } catch {
    /* 继续 */
  }
  return null
}

function packExists(base, pack) {
  try {
    return Boolean(theoryDocsOf(base).byPack.get(pack)?.length)
  } catch {
    return false
  }
}

// 把任意关系目标渲染成链接/纯文本：
//   - 外链 → 新窗口（noopener noreferrer）
//   - 理论包 theory:<pack> → 包概览（未安装则纯文本 + 未安装）
//   - 可解析节点/锚点 → 条目页（resolved:false 或 project:<pid>#aN 不造链接）
//   - legacy / 相对路径 / 解析失败 → 纯文本（legacy 能映射到当前库条目时升级为链接）
function targetHtml(view, raw, { title = null, resolved = true, kind = null } = {}) {
  const { base, ctx } = view
  const rawRef = String(raw ?? '').trim()
  if (!rawRef) return ''
  const label = cleanLine(title)
  const chip = (txt, cls = 'chip-muted') => ` <span class="chip ${cls}">${esc(txt)}</span>`
  if (isHttp(rawRef)) return externalLink(rawRef, label || rawRef)
  if (/^theory:[a-z0-9][a-z0-9-]*$/.test(rawRef)) {
    const pack = rawRef.slice('theory:'.length)
    if (packExists(base, pack)) return linkTo(rawRef, label || `理论包 ${pack}`, ctx)
    return `<span class="plain">${esc(label || rawRef)}</span>${chip('未安装')}`
  }
  const p = parseRef(rawRef)
  if (!p.ok) {
    const text = label || rawRef
    return `<span class="plain">${esc(text)}</span>${label && label !== rawRef ? ` <code class="ref-mini">${esc(rawRef)}</code>` : ''}${resolved === false ? chip('未解析') : ''}`
  }
  if (p.type === 'url') return externalLink(rawRef, label || rawRef)
  if (p.type === 'legacy') {
    const m = mapLegacyRef(base, rawRef)
    if (m) return linkTo(m.ref, label || shortRef(rawRef), ctx)
    return `<span class="plain">${esc(label || rawRef)}</span>${label && label !== rawRef ? ` <code class="ref-mini">${esc(rawRef)}</code>` : ''}${resolved === false ? chip('未解析') : ''}`
  }
  let supported = true
  if (p.type === 'anchor') {
    if (p.kind === 'project' && !p.rel) supported = false
    if (p.anchor?.type === 'd' && p.kind !== 'case') supported = false
  }
  if (resolved === false || !supported) {
    const text = label || rawRef
    return `<span class="plain">${esc(text)}</span>${label && label !== rawRef ? ` <code class="ref-mini">${esc(rawRef)}</code>` : ''}${resolved === false ? chip('未解析') : chip('无独立页面')}`
  }
  return linkTo(rawRef, label || shortRef(rawRef), ctx)
}

// 资源/来源（路径、project:pid、URL、local: 标签）的展示。
function resourceHtml(view, raw, label = null) {
  const { base } = view
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const lab = cleanLine(label)
  if (isHttp(s)) return externalLink(s, lab || s)
  if (/^(project:|case:|theory:)/.test(s)) {
    let resolved = true
    try {
      resolved = targetInfo(base, s).resolved
    } catch {
      resolved = false
    }
    return targetHtml(view, s, { title: lab || null, resolved })
  }
  if (s.startsWith('local:')) {
    return `<span class="plain">${esc(lab || s)}</span>${lab && lab !== s ? ` <code class="ref-mini">${esc(s)}</code>` : ''}`
  }
  const looksAbs = s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s)
  if (looksAbs) {
    return `<code class="path-mini" title="本机路径已缩写">${esc(shortPath(s))}</code>${lab ? ` <span class="muted">${esc(lab)}</span>` : ''}`
  }
  if (lab) return `<span class="plain">${esc(lab)}</span>${lab !== s ? ` <code class="ref-mini">${esc(s)}</code>` : ''}`
  return `<code class="ref-mini">${esc(s)}</code>`
}

// ── 小部件 ───────────────────────────────────────────────────────────

const ROLE_LABEL = { project: '项目', case: '案例', theory: '理论' }
const TYPE_LABEL = {
  Fact: '事实',
  Procedure: '做法',
  Constraint: '约束',
  Decision: '决定',
  Preference: '偏好',
  Overview: '概览',
  Architecture: '架构',
  Element: '元素',
  Interface: '接口',
  Blueprint: '蓝图',
  Case: '案例',
  Theory: '理论',
}
const TYPE_CLASS = { Fact: 'fact', Procedure: 'procedure', Constraint: 'constraint', Decision: 'decision', Preference: 'preference' }
const KIND_LABEL = {
  project: '项目',
  case: '案例',
  theory: '理论',
  url: '外链',
  invalid: '无效引用',
  blueprint: '蓝图',
  legacy: '旧引用',
}
const ROLE_GLOSS = { decisive: '决定性影响', constraint: '约束', option: '备选', framing: '框架', post_hoc: '事后合理化' }

function roleBadge(role) {
  const r = ROLE_LABEL[role] ? role : 'project'
  return `<span class="role role-${r}"><span class="role-text">${esc(ROLE_LABEL[r])}</span></span>`
}

function typeChip(type, { label = null, cls = null } = {}) {
  const raw = String(type ?? '').trim()
  let text = label
  let c = cls
  if (text == null) text = TYPE_LABEL[raw] ?? raw
  if (c == null) c = TYPE_CLASS[raw] ?? 'other'
  if (!text && !raw) return ''
  return `<span class="type t-${esc(c)}"${raw ? ` title="${esc(raw)}"` : ''}><span class="type-dot" aria-hidden="true"></span>${esc(text || raw)}</span>`
}

function metaChip(label, value, cls = '') {
  const v = cleanLine(value)
  if (!v) return ''
  const l = cleanLine(label)
  return `<span class="chip${cls ? ` ${cls}` : ''}">${l ? `${esc(l)}：` : ''}${esc(v)}</span>`
}

function roleChip(role) {
  const r = cleanLine(role)
  if (!r) return ''
  const gloss = ROLE_GLOSS[r]
  const cls = r === 'decisive' ? 'chip-decisive' : r === 'post_hoc' ? 'chip-muted' : 'chip-role'
  return `<span class="chip ${cls}"${gloss ? ` title="${esc(gloss)}"` : ''}>${esc(r)}${gloss ? `<span class="chip-sub">${esc(gloss)}</span>` : ''}</span>`
}

function versionChip(state, version) {
  const s = String(state ?? '')
  if (s === 'stale') return '<span class="chip chip-warn">版本已变</span>'
  if (s === 'missing') return '<span class="chip chip-danger">目标缺失</span>'
  if (s === 'unpinned') return '<span class="chip chip-muted">未钉版本</span>'
  if (s === 'current' && version) return '<span class="chip chip-ok">版本一致</span>'
  return ''
}

function qkSourceChip(src) {
  const s = String(src ?? '').trim()
  if (s === 'declared') return '<span class="chip chip-ok">键已声明</span>'
  if (s === 'inferred') return '<span class="chip chip-warn">键为推断</span>'
  if (s === 'none') return '<span class="chip chip-muted">键未声明</span>'
  return s ? `<span class="chip">${esc(s)}</span>` : ''
}

function kindChip(kind) {
  const k = String(kind ?? '').trim()
  if (!k || !KIND_LABEL[k]) return ''
  return `<span class="chip chip-kind">${esc(KIND_LABEL[k])}</span>`
}

function trustChip(trust, { label = '信任' } = {}) {
  if (!trust) return ''
  let tier = null
  let lab = ''
  if (typeof trust === 'string') {
    tier = trust
    lab = TRUST_LABEL[trust] ?? trust
  } else if (typeof trust === 'object') {
    tier = trust.tier ?? null
    lab = trust.label ?? TRUST_LABEL[tier] ?? tier ?? ''
  }
  if (!lab && !tier) return ''
  const cls = tier === 'human-reviewed' ? 'tier-human' : tier === 'machine-confirmed' ? 'tier-machine' : 'tier-none'
  return `<span class="chip ${cls}">${esc(label)}：${esc(lab || tier)}</span>`
}

function verifiedTier(list) {
  const arr = Array.isArray(list) ? list.filter((v) => v && typeof v === 'object') : []
  if (arr.some((v) => String(v.by ?? '').startsWith('human:'))) return 'human-reviewed'
  if (arr.some((v) => String(v.by ?? '').startsWith('ai:'))) return 'machine-confirmed'
  return 'unverified'
}

function statusChip(status) {
  const s = cleanLine(status)
  if (!s) return ''
  const cls = s === 'stable' ? 'chip-ok' : s === 'deprecated' ? 'chip-warn' : s === 'draft' ? 'chip-muted' : ''
  return `<span class="chip${cls ? ` ${cls}` : ''}">状态：${esc(s)}</span>`
}

function tagChips(tags, max = 8) {
  const list = Array.isArray(tags) ? tags.filter((t) => typeof t === 'string' && t.trim()) : []
  if (!list.length) return ''
  const shown = list.slice(0, max)
  return shown.map((t) => `<span class="chip chip-tag">#${esc(cleanLine(t))}</span>`).join('') + (list.length > max ? `<span class="chip chip-muted">+${list.length - max}</span>` : '')
}

function verifiedList(list) {
  const rows = (Array.isArray(list) ? list : []).filter((v) => v && typeof v === 'object')
  if (!rows.length) return ''
  const items = rows.map((v) => {
    const by = String(v.by ?? '')
    const cls = by.startsWith('human:') ? 'tier-human' : by.startsWith('ai:') ? 'tier-machine' : 'tier-none'
    const bits = []
    if (by) bits.push(`<span class="chip ${cls}">${esc(by)}</span>`)
    if (v.at) bits.push(timeEl(v.at))
    if (v.method) bits.push(`<span class="muted">${esc(cleanLine(v.method))}</span>`)
    if (typeof v.evidence === 'string' && v.evidence.trim()) bits.push(`<code class="path-mini">${esc(shortPath(v.evidence))}</code>`)
    return `<li>${bits.join(' ')}</li>`
  })
  return `<ul class="list plain-list verify-list">${items.join('')}</ul>`
}

// 证据/字段值可能是字符串、对象或对象数组（案例 alternatives[].evidence 是 [{at, quote}]）。
// 统一转成可读文本：对象取 quote/text + at/ref，数组逐项用「；」连接；不把 [object Object] 印给读者。
function evidenceText(x) {
  if (x == null) return ''
  if (typeof x === 'string') return x
  if (typeof x === 'number' || typeof x === 'boolean') return String(x)
  if (typeof x !== 'object') return String(x)
  const q = cleanLine(x.quote ?? x.text ?? '')
  const at = cleanLine(x.at ?? x.path ?? x.ref ?? '')
  if (q && at) return `${q}（${at}）`
  if (q) return q
  if (at) return at
  try {
    return JSON.stringify(x)
  } catch {
    return String(x)
  }
}

function textOf(v) {
  if (v == null) return ''
  if (Array.isArray(v)) return v.map(evidenceText).filter(Boolean).join('；')
  return evidenceText(v)
}

// 证据块：字符串→路径 chip；{at, quote}→路径 + 引文；找不到 at/quote 才退回 JSON 文本。
function evidenceChips(list) {
  const arr = Array.isArray(list) ? list : list == null ? [] : [list]
  const out = []
  for (const x of arr) {
    if (x == null) continue
    if (typeof x === 'string') {
      if (x.trim()) out.push(`<code class="path-mini">${esc(shortPath(x))}</code>`)
      continue
    }
    if (typeof x === 'object') {
      const at = cleanLine(x.at ?? x.path ?? x.ref ?? '')
      const q = cleanLine(x.quote ?? x.text ?? '')
      if (at && q) out.push(`<span class="ev"><code class="path-mini">${esc(shortPath(at))}</code> ${esc(q)}</span>`)
      else if (at) out.push(`<code class="path-mini">${esc(shortPath(at))}</code>`)
      else if (q) out.push(`<span class="ev">${esc(q)}</span>`)
      else {
        const t = evidenceText(x)
        if (t) out.push(`<span class="ev">${esc(t)}</span>`)
      }
      continue
    }
    out.push(`<code class="path-mini">${esc(shortPath(String(x)))}</code>`)
  }
  return out.join(' ')
}

function warningText(w) {
  if (w == null) return ''
  if (typeof w === 'string') return w
  if (typeof w === 'object') return String(w.message ?? w.note ?? w.code ?? evidenceText(w))
  return String(w)
}

function quoteLine(k, text) {
  return `<p class="rel-quote"><span class="rel-k">${esc(k)}</span>${esc(textOf(text))}</p>`
}

function relItem({ head = [], lines = [], meta = [], extra = '' }) {
  const h = head.filter(Boolean)
  const l = lines.filter(Boolean)
  const m = meta.filter(Boolean)
  return `<li class="rel">${h.length ? `<div class="rel-head">${h.join(' ')}</div>` : ''}${l.join('')}${extra}${m.length ? `<div class="rel-meta">${m.map((x) => `<span class="rel-meta-i">${x}</span>`).join('')}</div>` : ''}</li>`
}

function emptyP(text) {
  return `<p class="empty">${esc(text)}</p>`
}

function section(title, inner, { count = null, note = '', noteHtml = '', id = '' } = {}) {
  if (!inner) return ''
  return `<section class="section"${id ? ` id="${esc(id)}"` : ''}><h2>${esc(title)}${count != null ? ` <span class="count">${esc(String(count))}</span>` : ''}</h2>${inner}${note ? `<p class="note">${esc(note)}</p>` : ''}${noteHtml ? `<p class="note">${noteHtml}</p>` : ''}</section>`
}

// rows: [label, html]；空值不渲染。值必须是已经转义/构造好的 HTML。
function kv(rows) {
  const items = (Array.isArray(rows) ? rows : [])
    .filter((r) => Array.isArray(r) && r[1] != null && r[1] !== '' && r[1] !== false)
    .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`)
  if (!items.length) return ''
  return `<dl class="kv">${items.join('')}</dl>`
}

function txtBlock(v) {
  return `<div class="prose">${esc(textOf(v))}</div>`
}

// 通用值渲染（对象/数组/标量），用于 outcome.numbers、envelope、counts、未知结构字段。
function renderValue(v) {
  if (v == null) return ''
  if (typeof v === 'string') return v.includes('\n') ? txtBlock(v) : esc(v)
  if (typeof v === 'number' || typeof v === 'boolean') return esc(String(v))
  if (Array.isArray(v)) {
    if (!v.length) return '<span class="muted">—</span>'
    return `<ul class="plain-list">${v.map((x) => `<li>${renderValue(x)}</li>`).join('')}</ul>`
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v)
    if (!entries.length) return '<span class="muted">—</span>'
    return `<dl class="kv kv-inline">${entries.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${renderValue(val)}</dd>`).join('')}</dl>`
  }
  return esc(String(v))
}

// 正文相对链接只在「能解析到本库/本项目条目」时变成 /okf/entry 链接；
// 解析不到就退成纯文本（保留原文字），不把 ../xxx.md 留给浏览器变成 404 坏链。
function decodeAttr(s) {
  return String(s ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function mdRelativeTarget(view, raw, lc) {
  const href = String(raw ?? '').trim()
  if (!href) return null
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#)/i.test(href)) return null
  const pathPart = href.split('#')[0].split('?')[0]
  if (!pathPart) return null
  let decoded = pathPart
  try {
    decoded = decodeURIComponent(pathPart)
  } catch {
    /* 保留原样 */
  }
  const safeJoin = (base, rel) => {
    const out = path.posix.normalize(path.posix.join(base || '', decoded))
    if (!out || out.startsWith('..') || out.startsWith('/')) return null
    return out
  }
  if (lc.kind === 'theory' && lc.pack) {
    const target = safeJoin(path.posix.dirname(lc.rel || ''), decoded)
    if (!target) return null
    const t = theoryDocsOf(view.base)
    return t.byKey.get(`${lc.pack}/${target}`)?.ref ?? null
  }
  if (lc.kind === 'case' && lc.pack) {
    const t = theoryDocsOf(view.base)
    const cands = []
    if (lc.legacyRef) {
      const lp = String(lc.legacyRef).replace(/^[^/]+\//, '')
      cands.push(safeJoin(path.posix.dirname(lp), decoded))
    }
    cands.push(safeJoin('', decoded))
    cands.push(safeJoin('cases', decoded))
    if (lc.caseId) cands.push(safeJoin(`cases/${lc.caseId}`, decoded))
    for (const c of cands) {
      if (!c) continue
      const doc = t.byKey.get(`${lc.pack}/${c}`)
      if (doc?.ref) return doc.ref
    }
    return null
  }
  if (lc.kind === 'project') {
    const pid = lc.pid || view.ctx?.project
    if (!pid) return null
    const target = safeJoin(path.posix.dirname(lc.rel || ''), decoded)
    if (!target) return null
    const pref = `project:${pid}/${target}`
    try {
      if (targetInfo(view.base, pref).resolved) return pref
    } catch {
      /* 未解析 → 纯文本 */
    }
    return null
  }
  return null
}

function rewriteMarkdownLinks(html, view, lc) {
  return String(html).replace(/<a\s+([^>]*?)href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, hrefAttr, post, inner) => {
    const raw = decodeAttr(hrefAttr).trim()
    if (!raw) return inner
    if (/^(?:https?:|mailto:|#|\/okf\/entry\?)/i.test(raw)) return m
    const target = lc ? mdRelativeTarget(view, raw, lc) : null
    if (target) return `<a href="${esc(entryHref(target, view.ctx))}">${inner}</a>`
    return `<span class="plain-link">${inner}</span>`
  })
}

function renderMarkdown(text, linkCtx = null) {
  const md = String(text ?? '')
  if (!md.trim()) return ''
  try {
    const marked = globalThis.marked
    const safe = globalThis.SafeMarkdown
    if (marked && safe && typeof safe.render === 'function') {
      const html = safe.render(marked, md)
      return `<div class="md">${rewriteMarkdownLinks(html, linkCtx.view, linkCtx)}</div>`
    }
  } catch {
    /* 失败时退回纯文本，绝不输出未净化的 HTML */
  }
  return `<div class="prose">${esc(md)}</div>`
}

function optionList(options, choice) {
  const opts = (Array.isArray(options) ? options : []).map((o) => (typeof o === 'string' ? o : JSON.stringify(o)))
  if (!opts.length) return ''
  const ch = choice == null ? null : String(choice)
  const hitCount = ch == null ? 0 : opts.filter((o) => o === ch).length
  const items = opts.map((o) => {
    const sel = ch != null && o === ch
    return `<li class="option${sel ? ' is-choice' : ''}"><span class="option-text">${esc(o)}</span>${sel ? ' <span class="chip chip-ok">选中</span>' : ''}</li>`
  })
  const warn = ch != null && hitCount === 0 ? `<p class="note">声明的 choice 不在 options 列表里；原样显示，未自动修正。</p>` : ''
  return `<ul class="options">${items.join('')}</ul>${warn}`
}

function alternativesList(alts) {
  const list = Array.isArray(alts) ? alts : []
  if (!list.length) return ''
  const items = list.map((a) => {
    if (a == null) return ''
    if (typeof a !== 'object') return `<li class="alt"><p class="alt-option">${esc(a)}</p></li>`
    const bits = []
    if (a.option != null && a.option !== '') bits.push(`<p class="alt-option">${esc(a.option)}</p>`)
    if (a.rejected_because) bits.push(quoteLine('未选原因', a.rejected_because))
    if (a.when_better) bits.push(quoteLine('何时更合适', a.when_better))
    if (a.evidence) bits.push(quoteLine('证据', a.evidence))
    return bits.length ? `<li class="alt">${bits.join('')}</li>` : ''
  })
  const inner = items.filter(Boolean).join('')
  return inner ? `<ol class="alts">${inner}</ol>` : ''
}

function outcomeBlock(o) {
  if (!o || typeof o !== 'object') return ''
  const rows = []
  if (o.observed) rows.push(['观察到的结果', txtBlock(o.observed)])
  if (o.numbers != null && o.numbers !== '') rows.push(['数字', renderValue(o.numbers)])
  if (o.evidence) rows.push(['证据', txtBlock(o.evidence)])
  if (o.at) rows.push(['记录时间', timeEl(o.at)])
  return kv(rows)
}

function reviewBlock(r) {
  if (!r || typeof r !== 'object') return ''
  const rows = []
  if (r.verdict) {
    const v = String(r.verdict)
    const cls = v === '成立' ? 'chip-ok' : v === '不成立' ? 'chip-danger' : 'chip-muted'
    rows.push(['复盘结论', `<span class="chip ${cls}">${esc(v)}</span>`])
  }
  if (r.when_other_better) rows.push(['另一选择何时更好', txtBlock(r.when_other_better)])
  if (r.note) rows.push(['复盘说明', txtBlock(r.note)])
  if (r.at) rows.push(['复盘时间', timeEl(r.at)])
  return kv(rows)
}

function articleHead({ role, type = null, typeLabel = null, typeCls = null, title, description = '', meta = [], ref, extraChips = [] }) {
  const chips = [roleBadge(role), typeChip(type, { label: typeLabel, cls: typeCls }), ...extraChips].filter(Boolean)
  const m = meta.filter(Boolean)
  return `<header class="article-head role-${esc(role)}">
  <div class="kicker">${chips.join('')}</div>
  <h1>${esc(title || '（未命名）')}</h1>
  ${description ? `<p class="lede">${esc(description)}</p>` : ''}
  ${m.length ? `<div class="meta">${m.join('')}</div>` : ''}
  <div class="refrow"><span class="ref-k">条目引用</span><code class="ref">${esc(ref)}</code></div>
</header>`
}

// 角色/类型各配一条色带与色点；正文/链接文字始终用 -ink 或常规文字色，不靠颜色单独传意。
const PAGE_CSS = `
*{box-sizing:border-box}
html{background:#fff}
@media (prefers-color-scheme:dark){html{background:#151517}}
body{margin:0;background:var(--sb-bg);color:var(--sb-text);font-family:var(--sb-font);font-size:15px;line-height:1.7;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--sb-link);text-decoration:none}
a:hover{text-decoration:underline;text-underline-offset:2px}
a.ext::after{content:" ↗";font-size:11px;color:var(--sb-muted)}
code{font-family:var(--sb-mono);font-size:.92em}
:where(a[href],button,summary):focus-visible{outline:var(--sb-focus);outline-offset:2px;border-radius:var(--sb-radius-sm)}
.skip{position:absolute;left:-9999px;top:8px;z-index:100;background:var(--sb-surface);color:var(--sb-text);padding:8px 12px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);box-shadow:var(--sb-shadow)}
.skip:focus{left:12px}
.topbar{position:sticky;top:0;z-index:20;background:var(--sb-bg);background:color-mix(in srgb,var(--sb-bg) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--sb-border)}
.topbar-inner{max-width:940px;margin:0 auto;padding:8px 20px;min-height:52px;display:flex;align-items:center;gap:8px}
.crumb{font-size:12px;color:var(--sb-muted);letter-spacing:.02em;white-space:nowrap}
.spacer{flex:1 1 auto}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 12px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:13px;line-height:1;cursor:pointer;white-space:nowrap}
.btn:hover{border-color:var(--sb-text-2)}
.btn-ghost{border-color:transparent;background:transparent;color:var(--sb-text-2)}
.btn-ghost:hover{background:var(--sb-surface-2);border-color:transparent}
.btn[disabled]{opacity:.6;cursor:default}
.wrap{max-width:940px;margin:0 auto;padding:24px 20px 64px}
.article-head{border-left:4px solid var(--role,var(--sb-border));padding:2px 0 4px 16px;margin:6px 0 20px}
.role-project{--role:var(--sb-role-project);--role-soft:var(--sb-role-project-soft);--role-ink:var(--sb-role-project-ink)}
.role-case{--role:var(--sb-role-case);--role-soft:var(--sb-role-case-soft);--role-ink:var(--sb-role-case-ink)}
.role-theory{--role:var(--sb-role-theory);--role-soft:var(--sb-role-theory-soft);--role-ink:var(--sb-role-theory-ink)}
.kicker{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px}
.role{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--role-ink);background:var(--role-soft);padding:3px 9px;border-radius:999px}
.role::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--role);flex:none}
.type{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--sb-text-2);background:var(--sb-surface-2);padding:3px 9px;border-radius:999px}
.type-dot{width:7px;height:7px;border-radius:2px;background:var(--type,var(--sb-type-other));flex:none}
.t-fact{--type:var(--sb-type-fact)}.t-procedure{--type:var(--sb-type-procedure)}.t-constraint{--type:var(--sb-type-constraint)}.t-decision{--type:var(--sb-type-decision)}.t-preference{--type:var(--sb-type-preference)}.t-other{--type:var(--sb-type-other)}
h1{font-size:clamp(24px,3.4vw,31px);line-height:1.28;letter-spacing:-.01em;font-weight:700;margin:0 0 10px;text-wrap:balance;overflow-wrap:anywhere}
.lede{margin:0 0 12px;color:var(--sb-text-2);font-size:15px;line-height:1.65;max-width:76ch;white-space:pre-wrap;overflow-wrap:anywhere}
.meta{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 8px}
.chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;line-height:1.55;padding:2px 8px;border-radius:999px;background:var(--sb-surface-2);color:var(--sb-text-2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.chip-ok{background:var(--sb-ok-soft);color:var(--sb-ok)}
.chip-warn{background:var(--sb-warn-soft);color:var(--sb-warn)}
.chip-danger{background:var(--sb-danger-soft);color:var(--sb-danger)}
.chip-muted{color:var(--sb-muted)}
.chip-decisive{background:var(--sb-warn-soft);color:var(--sb-warn);font-weight:600}
.chip-role{background:var(--sb-surface-2);color:var(--sb-text-2)}
.chip-kind{background:transparent;border:1px solid var(--sb-border);color:var(--sb-muted)}
.chip-tag{background:transparent;border:1px solid var(--sb-border-soft);color:var(--sb-text-2)}
.chip-sub{color:var(--sb-muted);font-size:11px}
.chip-sub::before{content:"· "}
.tier-human{background:var(--sb-tier-human-soft);color:var(--sb-tier-human)}
.tier-machine{background:var(--sb-tier-machine-soft);color:var(--sb-tier-machine)}
.tier-none{background:var(--sb-tier-none-soft);color:var(--sb-tier-none)}
.refrow{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;margin-top:8px}
.ref-k{font-size:12px;color:var(--sb-muted);flex:none}
.ref{font-family:var(--sb-mono);font-size:12px;color:var(--sb-text-2);background:var(--sb-surface-2);padding:2px 6px;border-radius:5px;overflow-wrap:anywhere;word-break:break-all;user-select:all}
.ref-mini{font-family:var(--sb-mono);font-size:11.5px;color:var(--sb-muted);overflow-wrap:anywhere;word-break:break-all}
.path-mini{font-family:var(--sb-mono);font-size:12px;color:var(--sb-text-2);overflow-wrap:anywhere;word-break:break-all}
.plain{overflow-wrap:anywhere}
.section{margin:28px 0 0}
.section>h2{font-size:16px;font-weight:650;line-height:1.4;margin:0 0 6px;padding-bottom:7px;border-bottom:1px solid var(--sb-border);display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.count{font-size:12px;font-weight:500;color:var(--sb-muted);background:var(--sb-surface-2);padding:1px 7px;border-radius:999px;font-variant-numeric:tabular-nums}
.note{font-size:12px;color:var(--sb-muted);line-height:1.65;margin:8px 0 0;max-width:82ch}
.empty{color:var(--sb-muted);font-size:13.5px;line-height:1.7;margin:8px 0;max-width:78ch}
.muted{color:var(--sb-muted)}
.md{font-size:15px;line-height:1.8;color:var(--sb-text);max-width:78ch;overflow-wrap:anywhere}
.md>:first-child{margin-top:0}.md>:last-child{margin-bottom:0}
.md h1,.md h2,.md h3,.md h4{line-height:1.35;margin:1.5em 0 .5em;font-weight:650}
.md h1{font-size:1.35em}.md h2{font-size:1.22em;padding-bottom:.25em;border-bottom:1px solid var(--sb-border-soft)}.md h3{font-size:1.08em}.md h4{font-size:1em}
.md p{margin:.7em 0}
.md ul,.md ol{padding-left:1.4em;margin:.6em 0}
.md li{margin:.25em 0}
.md blockquote{margin:.9em 0;padding:2px 0 2px 14px;border-left:3px solid var(--sb-border);color:var(--sb-text-2)}
.md code{background:var(--sb-surface-2);padding:1px 5px;border-radius:4px;font-size:.9em}
.md pre{background:var(--sb-surface-2);border:1px solid var(--sb-border-soft);border-radius:var(--sb-radius-sm);padding:12px 14px;overflow:auto;font-size:12.5px;line-height:1.65}
.md pre code{background:transparent;padding:0}
.md table{border-collapse:collapse;display:block;overflow-x:auto;max-width:100%;font-size:13.5px;margin:.9em 0}
.md th,.md td{border:1px solid var(--sb-border);padding:6px 10px;text-align:left;vertical-align:top}
.md th{background:var(--sb-surface-2);font-weight:600}
.md hr{border:0;border-top:1px solid var(--sb-border);margin:1.6em 0}
.md img{max-width:100%}
.md .figure{display:inline-block;color:var(--sb-muted);font-size:12px;border:1px dashed var(--sb-border);border-radius:var(--sb-radius-sm);padding:4px 8px}
.prose{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.75;margin:6px 0 0;max-width:78ch}
.kv{display:grid;grid-template-columns:112px minmax(0,1fr);gap:9px 18px;margin:10px 0 0;padding:0}
.kv dt{color:var(--sb-muted);font-size:12.5px;line-height:1.7;padding-top:2px}
.kv dd{margin:0;min-width:0;font-size:14px;color:var(--sb-text);overflow-wrap:anywhere}
.kv dd>.prose{margin-top:0}
.kv-inline{grid-template-columns:96px minmax(0,1fr);margin:0;gap:4px 10px}
.list{list-style:none;margin:8px 0 0;padding:0}
.list>li{padding:12px 0;border-bottom:1px dashed var(--sb-border-soft)}
.list>li:last-child{border-bottom:0}
.plain-list{list-style:none;margin:4px 0 0;padding:0}
.plain-list>li{padding:3px 0;font-size:13px;color:var(--sb-text-2);overflow-wrap:anywhere}
.verify-list>li{padding:4px 0;font-size:12.5px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.rel-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:14px;line-height:1.55}
.rel-head>a{font-weight:600}
.rel-quote{margin:6px 0 0;font-size:13.5px;line-height:1.7;color:var(--sb-text-2);white-space:pre-wrap;overflow-wrap:anywhere;max-width:82ch}
.rel-k{display:inline-block;min-width:3.4em;margin-right:8px;color:var(--sb-muted);font-size:12px;white-space:nowrap}
.rel-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-top:6px;font-size:12px;color:var(--sb-muted)}
.rel-meta-i{display:inline-flex;align-items:center;gap:4px;overflow-wrap:anywhere}
.row-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}
.row-title{font-weight:600;font-size:14.5px;line-height:1.5}
.row-desc{margin:5px 0 0;color:var(--sb-text-2);font-size:13.5px;line-height:1.65;max-width:82ch;overflow-wrap:anywhere}
.row-meta{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:6px;font-size:12px;color:var(--sb-muted);align-items:center}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:4px 0 0}
.kpi{background:var(--sb-surface);border:1px solid var(--sb-border);border-radius:var(--sb-radius);padding:10px 12px;min-width:0}
.kpi-v{font-size:22px;font-weight:700;line-height:1.25;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.kpi-k{font-size:12px;color:var(--sb-muted);margin-top:2px}
.options{list-style:none;margin:6px 0 0;padding:0}
.option{display:flex;align-items:baseline;gap:8px;padding:7px 10px;border:1px solid var(--sb-border-soft);border-radius:var(--sb-radius-sm);margin-bottom:6px;font-size:14px;line-height:1.6;overflow-wrap:anywhere}
.option:last-child{margin-bottom:0}
.option::before{content:"○";color:var(--sb-muted);font-size:12px;flex:none}
.option.is-choice{background:var(--sb-ok-soft);border-color:transparent}
.option.is-choice::before{content:"●";color:var(--sb-ok)}
.option-text{flex:1 1 auto;min-width:0}
.alts{margin:6px 0 0;padding-left:20px}
.alt{padding:7px 0;border-bottom:1px dashed var(--sb-border-soft);font-size:14px}
.alt:last-child{border-bottom:0}
.alt-option{margin:0;font-weight:600;font-size:14px;overflow-wrap:anywhere}
.codehead{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;font-size:12px;color:var(--sb-muted);margin:8px 0 6px}
pre.code{margin:0;background:var(--sb-surface-2);border:1px solid var(--sb-border-soft);border-radius:var(--sb-radius-sm);padding:12px 14px;overflow:auto;max-height:520px;font-size:12.5px;line-height:1.65;tab-size:2}
pre.code code{background:transparent;padding:0;font-size:inherit}
.box{margin:10px 0 0;padding:10px 12px;border-left:3px solid var(--sb-border);background:var(--sb-surface-2);border-radius:0 var(--sb-radius-sm) var(--sb-radius-sm) 0;font-size:13px;line-height:1.7;color:var(--sb-text-2);max-width:82ch;overflow-wrap:anywhere}
.box-warn{border-left-color:var(--sb-warn);background:var(--sb-warn-soft)}
.box-danger{border-left-color:var(--sb-danger);background:var(--sb-danger-soft)}
.box-ok{border-left-color:var(--sb-ok);background:var(--sb-ok-soft)}
.subhead{font-size:13px;font-weight:650;color:var(--sb-text);margin:16px 0 2px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.subhead .count{font-weight:500}
.page-foot{margin-top:40px;padding-top:14px;border-top:1px solid var(--sb-border);font-size:12px;color:var(--sb-muted);line-height:1.7}
.error-page{padding:40px 0 24px;max-width:64ch}
.error-code{font-family:var(--sb-mono);font-size:12px;font-weight:600;color:var(--sb-muted);letter-spacing:.06em;margin:0 0 8px}
.error-page h1{font-size:26px;margin:0 0 10px}
.error-msg{font-size:14.5px;color:var(--sb-text-2);line-height:1.7;margin:0 0 14px;overflow-wrap:anywhere}
.error-actions{margin-top:18px}
.fold{margin:8px 0 0}
.fold>summary{cursor:pointer;font-size:12.5px;color:var(--sb-text-2);padding:4px 0;min-height:24px}
.fold>summary:hover{color:var(--sb-text)}
.fold-body{padding:4px 0 0}
@media (max-width:600px){
  .wrap{padding:16px 14px 48px}
  .topbar-inner{padding:8px 12px;gap:6px}
  .crumb{display:none}
  .article-head{padding-left:12px;margin-bottom:16px}
  .kv{grid-template-columns:1fr;gap:2px 0}
  .kv dt{padding-top:8px}
  .kv dt:first-child{padding-top:2px}
  .kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  h1{font-size:24px}
  .btn{padding:0 10px;font-size:12.5px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`

// 页面末尾脚本：返回、复制引用、无 ?theme= 时跟随系统深浅色。全部渐进增强；无内联事件属性。
const PAGE_JS = `
(function(){
  try{
    var back=document.getElementById('back-btn');
    if(back){back.addEventListener('click',function(){
      if(window.history.length>1){window.history.back();return;}
      if(document.referrer){window.location.href=document.referrer;return;}
    });}
    var reload=document.getElementById('reload-btn');
    if(reload){reload.addEventListener('click',function(){window.location.reload();});}
    var copy=document.getElementById('copy-ref');
    var status=document.getElementById('copy-status');
    if(copy){
      var say=function(t){if(status){status.textContent=t;}};
      copy.addEventListener('click',function(){
        var ref=copy.getAttribute('data-ref')||'';
        var done=function(ok){say(ok?'已复制条目引用':'复制失败，请手动选中引用复制');copy.textContent=ok?'已复制引用':'复制失败，请手选';setTimeout(function(){copy.textContent='复制本条目引用';},1800);};
        if(navigator.clipboard&&navigator.clipboard.writeText){
          navigator.clipboard.writeText(ref).then(function(){done(true);},function(){if(fallback(ref)){done(true);}else{done(false);}});
        }else{done(fallback(ref));}
      });
      function fallback(text){
        try{
          var ta=document.createElement('textarea');
          ta.value=text;ta.setAttribute('readonly','');
          ta.style.position='fixed';ta.style.left='-9999px';ta.style.top='0';
          document.body.appendChild(ta);ta.select();
          var ok=document.execCommand('copy');
          document.body.removeChild(ta);
          return ok;
        }catch(e){return false;}
      }
    }
  }catch(e){}
})();
`

function tokensCss() {
  try {
    return fs.readFileSync(path.join(VIEWER_DIR, 'tokens.css'), 'utf8')
  } catch {
    return ''
  }
}

// 主题：?theme=dark|light 服务端直接落到 body；否则由 body 后的内联脚本按系统偏好设置（可切换）。
const THEME_BOOT_JS = `
(function(){try{var b=document.body;if(!b||b.getAttribute('data-theme'))return;var mq=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');function apply(){b.setAttribute('data-theme',mq&&mq.matches?'dark':'light');}apply();if(mq&&mq.addEventListener){mq.addEventListener('change',apply);}}catch(e){}})();
`

function pageShell({ title, ctx, body, copyRef = null, isError = false }) {
  const theme = ctx.theme === 'dark' || ctx.theme === 'light' ? ctx.theme : ''
  const copyBtn = copyRef ? `<button type="button" class="btn" id="copy-ref" data-ref="${esc(copyRef)}">复制本条目引用</button>` : ''
  const backBtn = `<button type="button" class="btn btn-ghost" id="back-btn" aria-label="返回上一页">← 返回</button>`
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>${tokensCss()}${PAGE_CSS}</style>
</head>
<body${theme ? ` data-theme="${theme}"` : ''}>
<a class="skip" href="#main">跳到正文</a>
<script>${THEME_BOOT_JS}</script>
<header class="topbar">
  <div class="topbar-inner">
    ${backBtn}
    <span class="crumb">蛛网页 · 条目</span>
    <span class="spacer"></span>
    ${copyBtn}
    <span class="sb-sr" id="copy-status" role="status" aria-live="polite"></span>
  </div>
</header>
<main class="wrap" id="main">
${body}
${isError ? '' : '<footer class="page-foot">只读条目页 · 无外部资源 · 不写文件、不记查阅 · 关系来自声明字段与本地解析；未列出≠没有。</footer>'}
</main>
<script>${PAGE_JS}</script>
</body>
</html>`
}

// ── 关系渲染 ─────────────────────────────────────────────────────────

function clip(v, n = 160) {
  const s = cleanLine(v)
  return s.length > n ? `${s.slice(0, n - 1)}…` : s
}

function qkHtml(key) {
  const k = cleanLine(key)
  if (!k) return ''
  return `<span class="chip chip-kind">键：<code>${esc(k)}</code></span>`
}

function headRow(items) {
  return `<div class="row-head">${items.filter(Boolean).join(' ')}</div>`
}

function metaRow(items) {
  const m = items.filter(Boolean)
  if (!m.length) return ''
  return `<div class="row-meta">${m.map((x) => `<span class="rel-meta-i">${x}</span>`).join('')}</div>`
}

const TYPE_ORDER = ['Overview', 'Architecture', 'Element', 'Interface', 'Procedure', 'Constraint', 'Blueprint', 'Fact', 'Preference', 'Case', 'Theory']
function typeRank(t) {
  const i = TYPE_ORDER.indexOf(String(t ?? ''))
  return i < 0 ? TYPE_ORDER.length : i
}

function byDecidedDesc(a, b) {
  const ta = a?.decided_at ? Date.parse(a.decided_at) : Number.NEGATIVE_INFINITY
  const tb = b?.decided_at ? Date.parse(b.decided_at) : Number.NEGATIVE_INFINITY
  if (ta !== tb) return tb - ta
  return String(a?.ref ?? '').localeCompare(String(b?.ref ?? ''))
}

// 声明影响单条：role + 目标 + 版本态；影响/反事实/证据原文；元信息给 ref/版本散列。
function influenceItem(view, it) {
  const raw = String(it.node ?? '')
  const target = targetHtml(view, raw, {
    title: it.title ?? null,
    resolved: it.resolved !== false,
    kind: it.target_kind ?? null,
  })
  const head = [roleChip(it.role), target, versionChip(it.version_state, it.version)]
  if (it.target_kind) head.push(kindChip(it.target_kind))
  const lines = []
  if (it.effect) lines.push(quoteLine('影响', it.effect))
  if (it.counterfactual) lines.push(quoteLine('反事实', it.counterfactual))
  if (it.evidence) lines.push(quoteLine('证据', it.evidence))
  const meta = []
  if (raw) meta.push(refMini(raw))
  if (it.version) meta.push(`记录版本 <code title="${esc(String(it.version))}">${esc(shortHash(it.version))}</code>`)
  if (it.version_state === 'stale' && it.current_version) meta.push(`当前版本 <code title="${esc(String(it.current_version))}">${esc(shortHash(it.current_version))}</code>`)
  if (it.version_state === 'missing' && it.reason) meta.push(`原因：${esc(cleanLine(it.reason))}`)
  return relItem({ head, lines, meta })
}

function influencesList(view, items) {
  const list = (Array.isArray(items) ? items : []).filter((x) => x && typeof x === 'object' && x.node)
  if (!list.length) return ''
  return `<ul class="list rel-list">${list.map((it) => influenceItem(view, it)).join('')}</ul>`
}

function citesList(view, rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === 'object' && r.ref)
  if (!list.length) return ''
  return `<ul class="list rel-list">${list.map((r) => {
    // 项目/案例/锚点引用在出链接前按本地只读解析复核一次，避免把乐观 resolved 当成可点。
    let resolved = r.resolved !== false
    let title = r.title ?? null
    let kind = r.kind ?? null
    const p = parseRef(String(r.ref ?? ''))
    if (p.ok && (p.type === 'node' || p.type === 'anchor')) {
      try {
        const ti = targetInfo(view.base, r.ref)
        resolved = Boolean(ti?.resolved)
        if (!title && ti?.title) title = ti.title
        if (!kind && ti?.target_kind) kind = ti.target_kind
      } catch {
        /* 保持原值 */
      }
    }
    const head = [targetHtml(view, r.ref, { title, resolved, kind }), kindChip(kind)]
    if (r.via === 'related') head.push('<span class="chip chip-muted">相关</span>')
    const meta = []
    if (kind !== 'url' && (title || resolved === false)) meta.push(refMini(r.ref))
    return relItem({ head, meta })
  }).join('')}</ul>`
}

function anchorTitle(a, fallbackId = '') {
  const id = cleanLine(a?.id || fallbackId)
  const note = cleanLine(a?.note)
  const short = note.length > 72 ? `${note.slice(0, 71)}…` : note
  const base = id ? `锚点 ${id}` : '锚点'
  if (short) return `${base}：${short}`
  const at = cleanLine(a?.at)
  return at ? `${base} · ${at}` : base
}

function anchorItemHtml(view, a) {
  const rawRef = String(a.ref ?? '')
  const id = a.id || (rawRef.match(/#(a\d+)$/) || [])[1] || ''
  const title = anchorTitle(a, id)
  const linkable = Boolean(rawRef) && a.resolved !== false && !a._unaddressable
  const head = []
  if (linkable) head.push(linkTo(rawRef, title, view.ctx))
  else head.push(`<span class="plain">${esc(title)}</span>`)
  if (a.kind) head.push(`<span class="chip chip-kind">${esc(cleanLine(a.kind))}</span>`)
  if (a.inferred) head.push('<span class="chip chip-warn">推断</span>')
  if (a._unaddressable) head.push('<span class="chip chip-muted">未单独声明</span>')
  else if (a.resolved === false) head.push('<span class="chip chip-danger">目标未解析</span>')
  else if (a.fragment_ok === false) head.push('<span class="chip chip-warn">片段定位失败</span>')
  if (a.url && isHttp(a.url)) head.push(`<a class="ext" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">外部链接</a>`)
  const lines = []
  if (a.note) lines.push(quoteLine('说明', a.note))
  if (a.from) lines.push(quoteLine('来自', a.from))
  if (Array.isArray(a.implements) && a.implements.length) {
    const links = a.implements
      .map((im) => targetHtml(view, im?.ref ?? im, { title: im?.title ?? null, resolved: im?.resolved !== false }))
      .join('、')
    lines.push(`<p class="rel-quote"><span class="rel-k">实现目标</span>${links}</p>`)
  }
  const meta = []
  if (a.at) meta.push(`<code class="path-mini">${esc(cleanLine(a.at))}</code>`)
  if (rawRef && !linkable) meta.push(refMini(rawRef))
  return relItem({ head, lines, meta })
}

function anchorsList(view, list) {
  const rows = (Array.isArray(list) ? list : []).filter((a) => a && typeof a === 'object')
  if (!rows.length) return ''
  return `<ul class="list rel-list">${rows.map((a) => anchorItemHtml(view, a)).join('')}</ul>`
}

function projectAnchorLabel(lp, ref) {
  const a = (lp.anchors ?? []).find((x) => x.ref === ref)
  const id = (String(ref).match(/#(a\d+)$/) || [])[1] || ''
  return a ? anchorTitle(a, id) : shortRef(ref)
}

// 本项目内：哪些决定声明影响了 targetRef（概念或决定，含指向其锚点的行）。
function influencedByProject(view, lp, targetRef) {
  const baseNorm = normalizeNodeBase(targetRef)
  const rows = (lp.influences ?? []).filter((r) => normalizeNodeBase(String(r.node ?? '')) === baseNorm)
  if (!rows.length) return ''
  return `<ul class="list rel-list">${rows.map((r) => {
    const ti = targetInfo(view.base, r.node, r.version)
    const head = [roleChip(r.role), linkTo(r.decision, r.title || r.decision, view.ctx)]
    if (normalizeNodeBase(String(r.node)) !== targetRef) {
      head.push('<span class="muted">指向</span>', targetHtml(view, r.node, { title: projectAnchorLabel(lp, r.node), resolved: ti.resolved, kind: ti.target_kind }))
    }
    if (ti.version_state === 'stale') head.push('<span class="chip chip-warn">版本已变</span>')
    if (!ti.resolved) head.push('<span class="chip chip-danger">目标未解析</span>')
    const lines = []
    if (r.effect) lines.push(quoteLine('影响', r.effect))
    if (r.counterfactual) lines.push(quoteLine('反事实', r.counterfactual))
    if (r.evidence) lines.push(quoteLine('证据', r.evidence))
    const meta = []
    if (r.question_key) meta.push(`问题键 <code>${esc(r.question_key)}</code>`)
    if (r.decided_at) meta.push(`决定时间 ${timeEl(r.decided_at)}`)
    return relItem({ head, lines, meta })
  }).join('')}</ul>`
}

function projectSameQuestion(view, lp, d) {
  const key = cleanLine(d.question_key)
  if (!key) return ''
  const others = (lp.decisions ?? []).filter((x) => x.ref !== d.ref && cleanLine(x.question_key) === key)
  if (!others.length) return ''
  return `<ul class="list rel-list">${others.map((x) => {
    const head = [linkTo(x.ref, x.title || x.ref, view.ctx)]
    if (x.status) head.push(statusChip(x.status))
    const lines = []
    if (x.choice) lines.push(quoteLine('选了', x.choice))
    if (x.outcome?.observed) lines.push(quoteLine('结果', x.outcome.observed))
    if (x.review?.verdict) lines.push(quoteLine('复盘', `${x.review.verdict}${x.review.when_other_better ? `；另一选择更好：${x.review.when_other_better}` : ''}`))
    const meta = []
    if (x.decided_at) meta.push(`决定时间 ${timeEl(x.decided_at)}`)
    if (x.description) meta.push(`说明：${esc(clip(x.description, 140))}`)
    return relItem({ head, lines, meta })
  }).join('')}</ul>`
}

// 项目概念的锚点 implements 了哪些目标（只作实现关系，不算影响）。
function implementsRows(view, lp, conceptRef) {
  const rows = (lp.implements ?? []).filter((r) => r.concept === conceptRef)
  if (!rows.length) return ''
  return `<ul class="list rel-list">${rows.map((r) => {
    const fromA = (lp.anchors ?? []).find((x) => x.ref === r.from)
    const head = [
      linkTo(r.from, projectAnchorLabel(lp, r.from), view.ctx),
      '<span class="muted">实现目标</span>',
      targetHtml(view, r.ref, { title: r.title ?? null, resolved: r.resolved !== false, kind: r.target_kind ?? null }),
    ]
    if (!r.resolved) head.push('<span class="chip chip-danger">目标未解析</span>')
    const lines = []
    if (fromA?.note) lines.push(quoteLine('锚点说明', fromA.note))
    if (r.reason) lines.push(quoteLine('原因', r.reason))
    return relItem({ head, lines, meta: [refMini(r.from), refMini(r.ref)] })
  }).join('')}</ul>`
}

function projectCites(view, lp, fromRef) {
  const rows = (lp.cites ?? []).filter((x) => x.from === fromRef)
  return citesList(view, rows)
}

// 项目 basis 对账：理论包按当前摘要、案例按当前版本；只读计数与对账，不改 pin。
function projectBasisRows(view, lp) {
  const { base } = view
  const raw = lp.basis?.basis ?? { theory: [], cases: [] }
  const th = Array.isArray(raw.theory) ? raw.theory : []
  const csIn = Array.isArray(raw.cases) ? raw.cases : []
  if (!th.length && !csIn.length) return ''
  const t = theoryDocsOf(base)
  const cs = casesOf(base)
  const parts = []
  if (th.length) {
    const rows = th.map((x) => {
      const pack = String(x?.pack ?? '')
      const current = t.digests?.[pack] ?? t.summary?.packs?.find((p) => p.pack === pack)?.digest ?? null
      const state = !current ? 'missing' : x.digest && current !== x.digest ? 'stale' : 'current'
      const ttl = x.title ?? t.byPack.get(pack)?.[0]?.pack_title ?? pack
      const head = []
      if (pack && packExists(base, pack)) head.push(linkTo(`theory:${pack}`, ttl || `理论包 ${pack}`, view.ctx))
      else head.push(`<span class="plain">${esc(ttl || `理论包 ${pack}`)}</span>`)
      head.push('<span class="chip chip-kind">理论包</span>')
      if (state === 'missing') head.push('<span class="chip chip-danger">未安装</span>')
      if (state === 'stale') head.push('<span class="chip chip-warn">摘要已变</span>')
      if (state === 'current') head.push('<span class="chip chip-ok">摘要一致</span>')
      const meta = []
      if (pack) meta.push(`包 <code>${esc(pack)}</code>`)
      if (x.digest) meta.push(`声明摘要 <code title="${esc(String(x.digest))}">${esc(shortHash(x.digest))}</code>`)
      if (current && state === 'stale') meta.push(`当前摘要 <code title="${esc(String(current))}">${esc(shortHash(current))}</code>`)
      if (x.url && isHttp(x.url)) meta.push(externalLink(x.url, '来源'))
      return relItem({ head, meta })
    }).join('')
    parts.push(`<h3 class="subhead">理论依据 <span class="count">${th.length}</span></h3><ul class="list rel-list">${rows}</ul>`)
  }
  if (csIn.length) {
    const rows = csIn.map((x) => {
      const rec = (x.case_id && cs.byId.get(x.case_id)) || (x.legacy_ref && cs.byLegacy.get(x.legacy_ref)) || null
      const caseId = rec?.case_id ?? x.case_id ?? null
      const caseRef = caseId ? `case:${caseId}` : null
      let state = 'missing'
      let resolved = false
      let ttl = x.title ?? ''
      if (rec) {
        const lc = loadCaseCached(base, rec.ref ?? caseRef, { includeInferred: true })
        if (lc?.found) {
          resolved = true
          ttl = lc.title ?? ttl
          const cur = lc.version ?? null
          if (x.file_sha256 && cur && cur.startsWith('casefile:')) state = x.file_sha256 === cur.slice('casefile:'.length) ? 'current' : 'stale'
          else if (x.fingerprint && cur && cur.startsWith('snapshot:')) state = cur === `snapshot:${x.fingerprint}` ? 'current' : 'stale'
          else state = 'current'
        }
      }
      const head = []
      if (resolved && caseRef) head.push(linkTo(caseRef, ttl || caseRef, view.ctx))
      else head.push(`<span class="plain">${esc(ttl || caseRef || '（案例）')}</span>`)
      head.push('<span class="chip chip-kind">案例</span>')
      if (state === 'missing') head.push('<span class="chip chip-danger">未找到</span>')
      if (state === 'stale') head.push('<span class="chip chip-warn">版本已变</span>')
      if (state === 'current') head.push('<span class="chip chip-ok">版本一致</span>')
      const meta = []
      if (caseRef) meta.push(refMini(caseRef))
      if (x.file_sha256) meta.push(`文件 <code title="${esc(String(x.file_sha256))}">${esc(shortHash(x.file_sha256))}</code>`)
      if (x.fingerprint) meta.push(`快照 <code title="${esc(String(x.fingerprint))}">${esc(shortHash(x.fingerprint))}</code>`)
      if (x.url && isHttp(x.url)) meta.push(externalLink(x.url, '来源'))
      return relItem({ head, meta })
    }).join('')
    parts.push(`<h3 class="subhead">案例依据 <span class="count">${csIn.length}</span></h3><ul class="list rel-list">${rows}</ul>`)
  }
  return parts.join('')
}

// 声明影响（项目总表）：只列本项目 Decision 的声明 influences；截断时写明总数。
function projectInfluenceRows(view, lp, { limit = 40 } = {}) {
  const rows = Array.isArray(lp.influences) ? lp.influences : []
  if (!rows.length) return ''
  const shown = rows.slice(0, limit)
  const items = shown.map((r) => {
    const ti = targetInfo(view.base, r.node, r.version)
    const head = [
      roleChip(r.role),
      linkTo(r.decision, r.title || r.decision, view.ctx),
      '<span class="muted">→</span>',
      targetHtml(view, r.node, { title: ti.title ?? null, resolved: ti.resolved, kind: ti.target_kind }),
      versionChip(ti.version_state, r.version),
    ]
    const lines = []
    if (r.effect) lines.push(quoteLine('影响', r.effect))
    if (r.counterfactual) lines.push(quoteLine('反事实', r.counterfactual))
    if (r.evidence) lines.push(quoteLine('证据', r.evidence))
    const meta = []
    if (r.question_key) meta.push(`问题键 <code>${esc(r.question_key)}</code>`)
    if (r.decided_at) meta.push(`决定时间 ${timeEl(r.decided_at)}`)
    return relItem({ head, lines, meta })
  }).join('')
  const more = rows.length > limit ? `<p class="note">共 ${rows.length} 条声明影响，此处显示前 ${limit} 条；完整列表见各决定页与 /okf/net 的项目影响明细。</p>` : ''
  return `<ul class="list rel-list">${items}</ul>${more}`
}

function checkList(check) {
  const issues = Array.isArray(check?.issues) ? check.issues : []
  if (!issues.length) return ''
  const show = issues.slice(0, 20)
  const items = show.map((it) => {
    const lv = String(it?.level ?? '')
    const cls = lv === 'FAIL' ? 'chip-danger' : 'chip-warn'
    const head = [`<span class="chip ${cls}">${esc(lv || '问题')}</span>`, it.code ? `<code class="ref-mini">${esc(cleanLine(it.code))}</code>` : '']
    const lines = []
    if (it.message) lines.push(quoteLine('说明', clip(it.message, 320)))
    const meta = []
    if (it.path) meta.push(`<code class="path-mini">${esc(cleanLine(it.path))}</code>`)
    return relItem({ head, lines, meta })
  }).join('')
  const more = issues.length > show.length ? `<p class="note">还有 ${issues.length - show.length} 条校验问题未显示。</p>` : ''
  return `<ul class="list rel-list">${items}</ul>${more}`
}

// 就绪度：只读计数；项目/项目决策为本项目口径，案例/理论/信任为库级；只计声明字段。
function readinessBlock(lp) {
  const r = lp.readiness
  if (!r || typeof r !== 'object') return ''
  const rd = r.decisions?.project ?? {}
  const dp = rd.declared ?? {}
  const total = Number(rd.total ?? 0)
  const cover = (pairs) => pairs.map(([k, label]) => `${esc(label)} ${esc(String(dp[k] ?? 0))}/${esc(String(total))}`).join(' · ')
  const rows = []
  const p = r.project ?? {}
  rows.push(['项目（本项目）', `概念 ${esc(String(p.concepts ?? 0))}（有锚点 ${esc(String(p.concepts_with_anchors ?? 0))}） · 决策 ${esc(String(p.decisions ?? 0))}`])
  rows.push(['项目决策字段（声明）', cover([['question_key', '问题键'], ['options', '选项'], ['choice', '选择'], ['why', '理由'], ['decided_at', '决定时间']])])
  rows.push(['项目决策结构（声明）', cover([['influences', '影响'], ['decisive', '决定性'], ['alternatives', '备选'], ['anchors', '锚点'], ['outcome', '结果'], ['review', '复盘']])])
  const c = r.cases ?? {}
  const cd = c.declared ?? {}
  if (c.total) rows.push(['案例（库级）', `共 ${esc(String(c.total))} 个；声明：决定 ${esc(String(cd.decisions ?? 0))} · 结构化决定 ${esc(String(cd.structured_decision ?? 0))} · 锚点 ${esc(String(cd.anchors ?? 0))} · 问题键 ${esc(String(cd.question_keys ?? 0))} · 影响 ${esc(String(cd.influences ?? 0))} · 快照 ${esc(String(cd.snapshot ?? 0))}`])
  const th = r.theory ?? {}
  rows.push(['理论（库级）', `包 ${esc(String(th.packs ?? 0))} · 概念 ${esc(String(th.nodes ?? 0))} · 摘要一致 ${esc(String(th.digest_ok ?? 0))} · 有来源 ${esc(String(th.with_url ?? 0))}`])
  const tr = r.trust ?? {}
  rows.push(['信任分布（库级）', ['human-reviewed', 'machine-confirmed', 'unverified'].map((k) => `${esc(TRUST_LABEL[k] ?? k)} ${esc(String(tr[k] ?? 0))}`).join(' · ')])
  const unread = Array.isArray(r.unreadable) ? r.unreadable : []
  if (unread.length) rows.push(['不可读对象', `${esc(String(unread.length))} 个（未计入分母；不展示路径，明细见面板就绪度）`])
  const calc = r.as_of ? `计算时间 ${esc(fmtTime(r.as_of))}。` : ''
  return `<h3 class="subhead">数据就绪度 <span class="count">只读计数</span></h3>${kv(rows)}<p class="note">口径：项目/项目决策为本项目；案例、理论、信任为库级。只计声明字段；sidecar/overlay 推断与正文不计入。${calc}空≠没有；计数不是验收结论。</p>`
}

// ── 决定字段（项目/案例共用） ─────────────────────────────────────────

function decisionCoreRows(view, d, { caseMode = false, supersededRel = null, pid = null } = {}) {
  const rows = []
  if (caseMode && d.question) rows.push(['问题', txtBlock(d.question)])
  const qk = cleanLine(d.question_key)
  rows.push([
    '问题键',
    qk ? `<code class="qk">${esc(qk)}</code>${caseMode ? ` ${qkSourceChip(d.question_key_source)}` : ''}` : '<span class="muted">未记录</span>',
  ])
  rows.push(['选择', d.choice ? txtBlock(d.choice) : '<span class="muted">未记录</span>'])
  rows.push(['理由', d.why ? txtBlock(d.why) : '<span class="muted">未记录</span>'])
  rows.push(['决定时间', d.decided_at ? timeEl(d.decided_at) : '<span class="muted">未记录（不拿生成时间冒充）</span>'])
  if (d.superseded_by) {
    const html = supersededRel ? supersededHtml(view, d.superseded_by, supersededRel, pid) : targetHtml(view, d.superseded_by, { title: null, resolved: true })
    rows.push(['被取代', html])
  }
  return rows
}

function supersededHtml(view, raw, rel, pid) {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const p = parseRef(s)
  if (p.ok && p.type !== 'legacy') return targetHtml(view, s, { resolved: true })
  const base = s.split('#')[0]
  if (!rel || !pid) return targetHtml(view, s, { title: s, resolved: false })
  const norm = path.posix.normalize(path.posix.join(path.posix.dirname(rel), base)).replace(/^\.\//, '').replace(/^cobweb\//, '')
  if (!norm || norm.startsWith('..') || norm.startsWith('/')) return targetHtml(view, s, { title: s, resolved: false })
  const pref = `project:${pid}/${norm}`
  const ti = targetInfo(view.base, pref)
  return targetHtml(view, pref, { title: s, resolved: ti.resolved })
}

function decisionOptionalHtml(view, d, { caseMode = false } = {}) {
  const rows = []
  const missing = []
  const opt = optionList(d.options, d.choice)
  if (opt) rows.push(['选项', opt])
  else missing.push('选项')
  const alt = alternativesList(d.alternatives)
  if (alt) rows.push(['备选', alt])
  else missing.push('备选')
  const out = outcomeBlock(d.outcome)
  if (out) rows.push(['结果', out])
  else if (d.outcome && typeof d.outcome === 'string') rows.push(['结果', txtBlock(d.outcome)])
  else missing.push('结果')
  const rev = reviewBlock(d.review)
  if (rev) rows.push(['复盘', rev])
  else if (d.review && typeof d.review === 'string') rows.push(['复盘', txtBlock(d.review)])
  else missing.push('复盘')
  const html = rows.length ? kv(rows) : ''
  const note = missing.length
    ? `<p class="note">未记录：${esc(missing.join('、'))}（结构化字段缺省；不把正文或推断当声明字段）。</p>`
    : ''
  return html + note
}

function decisionAnchorsSection(view, d, { caseMode = false, outCase = null, caseId = null } = {}) {
  let list = []
  if (caseMode) {
    list = decisionAnchorRows(outCase, d, caseId)
  } else {
    list = (Array.isArray(d.anchors) ? d.anchors : []).map((a, i) => ({
      ...a,
      id: a?.id ?? `a${i + 1}`,
      resolved: a?.resolved !== false,
      fragment_ok: a?.fragment_found === false ? false : a?.resolved !== false,
    }))
  }
  if (!list.length) return ''
  const note = caseMode
    ? '锚点在案例的锚点表里单独寻址（case:<id>#aN）；「未单独声明」表示决定里写了锚点但锚点表没有对应条目，无法单独打开。'
    : '锚点可单独打开看源码切片与引用它的决定；解析状态来自本地定位校验。'
  return section('锚点', anchorsList(view, list), { count: list.length, note })
}

function decisionAnchorRows(outCase, d, caseId) {
  const raw = Array.isArray(d.anchors) ? d.anchors : []
  const top = Array.isArray(outCase?.anchors) ? outCase.anchors : []
  return raw.map((a, i) => {
    let ref = `case:${caseId}#a${i + 1}`
    if (a && typeof a === 'object' && typeof a.ref === 'string' && a.ref) ref = a.ref
    else if (typeof a === 'string' && a) ref = a.startsWith('case:') ? a : `case:${caseId}#${a}`
    const hit = top.find((x) => x.ref === ref)
    const id = (String(ref).match(/#(a\d+)$/) || [])[1] || `a${i + 1}`
    const src = a && typeof a === 'object' ? a : {}
    const base = hit ?? src
    return {
      ref,
      id,
      at: base.at ?? null,
      kind: base.kind ?? null,
      note: base.note ?? null,
      from: base.from ?? null,
      url: hit?.url ?? null,
      inferred: Boolean(hit?.inferred),
      resolved: Boolean(hit) && hit?.resolved !== false,
      fragment_ok: hit ? hit.fragment_ok !== false : undefined,
      _unaddressable: !hit,
    }
  })
}

// ── 项目条目 ─────────────────────────────────────────────────────────

function renderProjectOverview(view, lp, pid) {
  const project = lp.project ?? {}
  const pid_ = project.project_id ?? pid
  const allConcepts = Array.isArray(lp.concepts) ? lp.concepts : []
  const decisions = [...(Array.isArray(lp.decisions) ? lp.decisions : [])].sort(byDecidedDesc)
  const concepts = allConcepts.filter((c) => c.type !== 'Decision').sort((a, b) => typeRank(a.type) - typeRank(b.type) || String(a.rel ?? '').localeCompare(String(b.rel ?? '')))
  const anchors = Array.isArray(lp.anchors) ? lp.anchors : []
  const influences = Array.isArray(lp.influences) ? lp.influences : []
  const check = lp.check ?? { ok: true, fail: 0, warn: 0, issues: [] }
  const title = project.name || pid_
  const meta = [metaChip('项目 ID', pid_)]
  if (project.public && typeof project.public === 'object') {
    const pub = project.public.project ?? project.public.library
    if (pub === true) meta.push('<span class="chip">声明为可公开</span>')
    else if (pub === false) meta.push('<span class="chip">声明为不公开</span>')
  }
  if (project.updated_at) meta.push(`<span class="chip">更新 ${timeEl(project.updated_at)}</span>`)

  const parts = []
  parts.push(`<div class="kpis" role="group" aria-label="项目总量">
  <div class="kpi"><div class="kpi-v">${concepts.length}</div><div class="kpi-k">概念</div></div>
  <div class="kpi"><div class="kpi-v">${decisions.length}</div><div class="kpi-k">决策</div></div>
  <div class="kpi"><div class="kpi-v">${anchors.length}</div><div class="kpi-k">锚点</div></div>
  <div class="kpi"><div class="kpi-v">${influences.length}</div><div class="kpi-k">声明影响</div></div>
</div>`)

  // 决策：先看选了什么、何时、问题键。
  const decBody = decisions.length
    ? `<ul class="list">${decisions.map((d) => {
        const head = [typeChip('Decision'), linkTo(d.ref, d.title || d.rel || d.ref, view.ctx)]
        if (d.status) head.push(statusChip(d.status))
        if (d.question_key) head.push(qkHtml(d.question_key))
        const lines = []
        const desc = d.description || ''
        if (desc) lines.push(`<p class="row-desc">${esc(clip(desc, 220))}</p>`)
        if (d.choice) lines.push(quoteLine('选了', clip(d.choice, 180)))
        const meta2 = []
        if (d.decided_at) meta2.push(`决定时间 ${timeEl(d.decided_at)}`)
        if (Array.isArray(d.anchors) && d.anchors.length) meta2.push(`锚点 ${d.anchors.length}`)
        if (Array.isArray(d.influences) && d.influences.length) meta2.push(`影响 ${d.influences.length}`)
        return `<li class="row">${headRow(head)}${lines.join('')}${metaRow(meta2)}</li>`
      }).join('')}</ul>`
    : emptyP('还没有项目决策（cobweb 中 type: Decision 的概念）。')
  parts.push(section('决策', decBody, { count: `${decisions.length} 条`, note: '按决定时间倒序；点开看完整字段、影响、锚点与同问题。' }))

  // 概念：按类型分组。
  let conceptBody = ''
  if (concepts.length) {
    const groups = new Map()
    for (const c of concepts) {
      const t = String(c.type ?? '未分类')
      if (!groups.has(t)) groups.set(t, [])
      groups.get(t).push(c)
    }
    conceptBody = [...groups.entries()].map(([t, list]) => {
      const rows = list.map((c) => {
        const head = [typeChip(c.type), linkTo(c.ref, c.title || c.rel || c.ref, view.ctx)]
        if (c.status) head.push(statusChip(c.status))
        if (Array.isArray(c.verified) && c.verified.length) {
          const tier = verifiedTier(c.verified)
          head.push(trustChip({ tier, label: TRUST_LABEL[tier] ?? tier }))
        }
        const lines = c.description ? [`<p class="row-desc">${esc(clip(c.description, 220))}</p>`] : []
        const meta2 = []
        if (c.rel) meta2.push(`<code class="path-mini">${esc(c.rel)}</code>`)
        if (Array.isArray(c.anchors) && c.anchors.length) meta2.push(`锚点 ${c.anchors.length}`)
        if (Array.isArray(c.paths) && c.paths.length) meta2.push(`路径 ${c.paths.length}`)
        if (Array.isArray(c.tags) && c.tags.length) meta2.push(`标签 ${tagChips(c.tags, 4)}`)
        return `<li class="row">${headRow(head)}${lines.join('')}${metaRow(meta2)}</li>`
      }).join('')
      return `<h3 class="subhead">${esc(TYPE_LABEL[t] ?? t)} <span class="count">${list.length}</span></h3><ul class="list">${rows}</ul>`
    }).join('')
  } else {
    conceptBody = emptyP('还没有非决策概念（概览/架构/元素/接口/做法/约束等）。')
  }
  parts.push(section('概念', conceptBody, { count: `${concepts.length} 条`, note: '按类型分组；决策单独列在上面。' }))

  // 声明影响：项目总表（只本项目）。
  const infBody = influences.length
    ? projectInfluenceRows(view, lp, { limit: 40 })
    : emptyP('还没有决定声明影响。')
  parts.push(section('声明影响', infBody, {
    count: `${influences.length} 条`,
    note: '只统计本项目 Decision 的声明 influences；推断、正文与查阅不计入；未列出≠没有。版本态按目标当前版本对账。',
  }))

  // 依据（basis pin）。
  const basisBody = projectBasisRows(view, lp)
  if (basisBody) {
    parts.push(section('依据（basis）', basisBody, { note: 'basis 只做版本对账（理论摘要 / 案例指纹）；它不影响声明影响的计算；未列出≠没有引用。' }))
  }

  // 校验 + 就绪度。
  const issues = Array.isArray(check.issues) ? check.issues : []
  const fails = Number(check.fail ?? issues.filter((i) => i.level === 'FAIL').length)
  const warns = Number(check.warn ?? issues.filter((i) => i.level === 'WARN').length)
  let checkBody = `<div class="box ${fails ? 'box-danger' : warns ? 'box-warn' : 'box-ok'}">结构校验：${fails ? `FAIL ${fails}` : '无 FAIL'}${warns ? ` · WARN ${warns}` : ''} · ${issues.length ? '存在待看问题' : '未发现结构问题'}。<span class="muted">仅结构校验，不代表内容正确或验收结论。</span></div>`
  if (issues.length) checkBody += checkList(check)
  const rd = readinessBlock(lp)
  if (rd) checkBody += rd
  parts.push(section('校验与就绪度', checkBody, { count: issues.length ? `${issues.length} 项` : '通过', note: '校验只覆盖结构/引用/锚点/依据；就绪度只做字段计数，不是质量分，也不是验收结论。' }))

  const body = articleHead({
    role: 'project',
    type: 'Overview',
    typeLabel: '概览',
    title,
    description: '项目知识网总览：先看决策与概念，再看声明影响、依据与结构校验。',
    meta,
    ref: `project:${pid_}`,
  }) + parts.join('')
  return body
}

function renderProjectDecision(view, lp, d, pid) {
  const meta = []
  if (d.status) meta.push(statusChip(d.status))
  if (d.decided_at) meta.push(`<span class="chip">决定时间 ${timeEl(d.decided_at)}</span>`)
  if (Array.isArray(d.anchors) && d.anchors.length) meta.push(`<span class="chip">锚点 ${d.anchors.length}</span>`)
  if (Array.isArray(d.influences) && d.influences.length) meta.push(`<span class="chip">声明影响 ${d.influences.length}</span>`)

  const head = articleHead({
    role: 'project',
    type: 'Decision',
    title: d.title || d.rel || d.ref,
    description: d.description || '',
    meta,
    ref: d.ref,
  })

  const parts = []
  const core = kv(decisionCoreRows(view, d, { supersededRel: d.rel, pid }))
  parts.push(section('决定字段', core + decisionOptionalHtml(view, d), {
    note: '字段来自决定 frontmatter（声明）；缺的写未记录，不用生成时间或正文补齐。',
  }))

  const rel = d.rel || String(d.ref ?? '').replace(/^project:[^/]+\//, '')
  const bodyMd = renderMarkdown(d.body, { view, kind: 'project', rel, pid })
  if (bodyMd) parts.push(section('正文', bodyMd))

  parts.push(decisionAnchorsSection(view, d))

  const inf = influencesList(view, d.influences)
  if (inf) {
    parts.push(section('影响（声明）', inf, { count: `${d.influences.length} 条`, note: '每条列出被影响的目标、角色、影响/反事实/证据；版本态按目标当前版本对账。只列声明字段；未列出≠没有。' }))
  } else {
    parts.push(section('影响（声明）', emptyP('未记录声明的影响（influences）。'), { note: '没有声明影响 ≠ 没有影响；正文、推断与查阅不计入。' }))
  }

  const cited = influencedByProject(view, lp, d.ref)
  if (cited) {
    parts.push(section('被引用（本项目内）', cited, {
      note: '本项目内其他决定在 influences 里声明影响本决定的行（含指向本决定锚点的行）；只查本项目声明字段，未列出≠没有。',
    }))
  }

  const same = projectSameQuestion(view, lp, d)
  if (same) {
    parts.push(section('同问题（本项目内）', same, {
      note: '与本决定 question_key 相同的其他本项目决定；跨项目/跨案例同问题在案例页与检索里看。',
    }))
  }

  const impl = implementsRows(view, lp, d.ref)
  if (impl) {
    parts.push(section('实现关系', impl, { note: '本决定锚点声明的 implements 目标；只作实现导航，不计入影响。' }))
  }

  const cites = projectCites(view, lp, d.ref)
  if (cites) {
    parts.push(section('引用与相关', cites, { note: 'refs 字段与正文「相关」链接：只作依据/导航，不计入影响；未解析的只显示文本。' }))
  }

  return head + parts.join('')
}

function renderProjectConcept(view, lp, c, pid) {
  const title = c.title || c.rel || c.ref
  const meta = []
  if (c.status) meta.push(statusChip(c.status))
  if (Array.isArray(c.verified) && c.verified.length) {
    const tier = verifiedTier(c.verified)
    meta.push(trustChip({ tier, label: TRUST_LABEL[tier] ?? tier }))
  }
  if (c.generated && (c.generated.by || c.generated.at)) meta.push(`<span class="chip">生成 ${esc(genText(c.generated))}</span>`)
  if (Array.isArray(c.tags) && c.tags.length) meta.push(tagChips(c.tags, 8))

  const head = articleHead({
    role: 'project',
    type: c.type,
    title,
    description: c.description || '',
    meta,
    ref: c.ref,
  })

  const parts = []
  const bodyMd = renderMarkdown(c.body, { view, kind: 'project', rel: c.rel, pid })
  if (bodyMd) parts.push(section('正文', bodyMd))

  // 结构与来源（字段与验证）：缺就写未记录；不把生成时间当验证。
  const fieldRows = []
  fieldRows.push(['文件', `<code class="path-mini">${esc(c.rel)}</code>`])
  if (c.type) fieldRows.push(['类型', `${typeChip(c.type)} <span class="muted">${esc(c.type)}</span>`])
  if (c.status) fieldRows.push(['状态', `<span class="chip">${esc(c.status)}</span>`])
  if (Array.isArray(c.paths) && c.paths.length) {
    fieldRows.push(['路径', `<ul class="plain-list">${c.paths.map((p) => `<li><code class="path-mini">${esc(p)}</code></li>`).join('')}</ul>`])
  }
  if (Array.isArray(c.tags) && c.tags.length) fieldRows.push(['标签', tagChips(c.tags, 12)])
  if (c.generated && (c.generated.by || c.generated.at)) fieldRows.push(['生成', esc(genText(c.generated))])
  const ver = verifiedList(c.verified)
  fieldRows.push(['确认', ver || '<span class="muted">未记录 verified</span>'])
  if (c.superseded_by) fieldRows.push(['被取代', supersededHtml(view, c.superseded_by, c.rel, pid)])
  parts.push(section('结构与来源', kv(fieldRows), {
    note: '只显示已记录字段；「确认」来自 verified 列表（人/机器背书），未记录不推断；生成时间不代表确认。',
  }))

  const anchors = (Array.isArray(c.anchors) ? c.anchors : []).map((a, i) => ({
    ...a,
    id: a?.id ?? `a${i + 1}`,
    resolved: a?.resolved !== false,
    fragment_ok: a?.fragment_found === false ? false : a?.resolved !== false,
  }))
  if (anchors.length) {
    parts.push(section('锚点', anchorsList(view, anchors), { count: anchors.length, note: '锚点指向代码/文档位置；点开看切片与引用它的决定。' }))
  }

  const cited = influencedByProject(view, lp, c.ref)
  if (cited) {
    parts.push(section('被引用（本项目内）', cited, {
      note: '本项目内决定在 influences 里声明影响本概念（或其锚点）的行；只查本项目声明字段，未列出≠没有。',
    }))
  }

  const impl = implementsRows(view, lp, c.ref)
  if (impl) parts.push(section('实现关系', impl, { note: '本概念锚点声明的 implements 目标；只作实现导航，不计入影响。' }))

  const cites = projectCites(view, lp, c.ref)
  if (cites) parts.push(section('引用与相关', cites, { note: 'refs 字段与正文「相关」链接：只作依据/导航，不计入影响；未解析的只显示文本。' }))

  return head + parts.join('')
}

function lineRange(line) {
  if (!line || typeof line !== 'object') return ''
  const from = line.from ?? null
  const to = line.to ?? null
  if (from != null && to != null) return from === to ? `${from}` : `${from}–${to}`
  if (from != null) return `${from}`
  if (to != null) return `${to}`
  return ''
}

// 锚点页底部：informed_by 决定（声明影响行）与 overlay 推断边。
function anchorEvidenceSections(view, out) {
  const parts = []
  const edges = Array.isArray(out?.edges) ? out.edges : []
  const informed = edges.filter((e) => e && e.kind === 'informed_by')
  if (informed.length) {
    const items = informed.map((e) => {
      const ti = targetInfo(view.base, e.from)
      const head = [roleChip(e.role), targetHtml(view, e.from, { title: ti.title ?? null, resolved: ti.resolved, kind: ti.target_kind }), versionChip(e.version_state, e.version)]
      if (!ti.resolved) head.push('<span class="chip chip-danger">来源未解析</span>')
      const lines = []
      if (e.effect) lines.push(quoteLine('影响', e.effect))
      if (e.counterfactual) lines.push(quoteLine('反事实', e.counterfactual))
      if (e.evidence) lines.push(quoteLine('证据', e.evidence))
      const meta = [refMini(e.from)]
      if (e.version) meta.push(`记录版本 <code title="${esc(String(e.version))}">${esc(shortHash(e.version))}</code>`)
      return relItem({ head, lines, meta })
    }).join('')
    parts.push(section('被哪些决定引用', `<ul class="list rel-list">${items}</ul>`, {
      count: `${informed.length} 条`,
      note: '来自声明的 influences（项目决定 + 案例决定）；只列指向本锚点的行；未列出≠没有。',
    }))
  }
  const inferred = Array.isArray(out?.inferred) ? out.inferred : []
  if (inferred.length) {
    const items = inferred.map((e) => {
      const endpoint = (raw) => {
        const ti = targetInfo(view.base, raw)
        return targetHtml(view, raw, { title: ti.title ?? null, resolved: ti.resolved, kind: ti.target_kind })
      }
      const head = [endpoint(e.from), '<span class="muted">↔</span>', endpoint(e.to), '<span class="chip chip-warn">个人推断</span>']
      if (e.kind) head.push(`<span class="chip chip-kind">${esc(cleanLine(e.kind))}</span>`)
      const lines = []
      if (e.note) lines.push(quoteLine('说明', e.note))
      if (Array.isArray(e.evidence) && e.evidence.length) {
        lines.push(`<p class="rel-quote"><span class="rel-k">证据</span>${evidenceChips(e.evidence)}</p>`)
      }
      const meta = []
      if (e.by) meta.push(`by <code>${esc(cleanLine(e.by))}</code>`)
      if (e.at) meta.push(timeEl(e.at))
      return relItem({ head, lines, meta })
    }).join('')
    parts.push(section('推断关系（overlay）', `<ul class="list rel-list">${items}</ul>`, {
      count: `${inferred.length} 条`,
      note: '来自 overlay 的个人推断，不是作者声明的影响/引用；不计入声明关系、声明影响与依据。',
    }))
  }
  return parts.join('')
}

function anchorSliceSection(view, a) {
  const slice = a.slice && typeof a.slice === 'object' ? a.slice : null
  if (!slice || typeof slice.text !== 'string') {
    const msg = a.issue_message ? safeMessage(a.issue_message) : '目标不存在或源码片段未定位到。'
    return section('源码切片', `<div class="box box-warn">无法展示源码切片：${esc(msg)}</div>`, {
      note: '切片定位失败仍保留锚点声明与引用关系；具体问题见面板锚点明细。',
    })
  }
  const at = a.path || a.at || ''
  const range = slice.from_line != null || slice.to_line != null
    ? lineRange({ from: slice.from_line ?? null, to: slice.to_line ?? null })
    : lineRange(a.line)
  const headBits = []
  if (at) headBits.push(`<code class="path-mini">${esc(String(at))}</code>`)
  if (range) headBits.push(`<span>行 ${esc(range)}</span>`)
  if (slice.language) headBits.push(`<span>${esc(cleanLine(slice.language))}</span>`)
  const codeHead = `<div class="codehead"><span>${headBits.join(' · ')}</span>${slice.truncated ? '<span class="chip chip-warn">已截断</span>' : ''}</div>`
  const code = `<pre class="code"><code>${esc(slice.text)}</code></pre>`
  const notes = []
  if (slice.truncated) notes.push(`切片已截断，仅显示前 ${slice.text.length} 字符（上限 ${slice.max_chars ?? '—'} 字符）。`)
  if (slice.found_symbol) notes.push(`按符号定位：${cleanLine(slice.found_symbol)}。`)
  if (slice.found_heading) notes.push(`按标题定位：${cleanLine(slice.found_heading)}。`)
  const noteHtml = notes.map((n) => esc(n)).join(' ')
  return section('源码切片', codeHead + code, { count: slice.truncated ? '截断' : null, noteHtml })
}

function renderProjectAnchor(view, out, rawRef, pid) {
  const a = out?.anchor ?? {}
  const id = (String(rawRef).match(/#(a\d+)$/) || [])[1] || ''
  const title = `${a.node_title || '概念'} · 锚点${id ? ` #${id}` : ''}`
  const meta = []
  if (a.kind) meta.push(metaChip('定位类型', a.kind))
  if (a.at) meta.push(`<span class="chip">位置 <code>${esc(cleanLine(a.at))}</code></span>`)
  if (a.line && (a.line.from != null || a.line.to != null)) meta.push(`<span class="chip">行 ${esc(lineRange(a.line))}</span>`)
  if (a.resolved) meta.push('<span class="chip chip-ok">定位成功</span>')
  else meta.push('<span class="chip chip-danger">定位失败</span>')
  if (a.fragment_ok === false) meta.push('<span class="chip chip-warn">片段未命中</span>')
  if (a.inferred) meta.push('<span class="chip chip-warn">锚点标记为推断</span>')

  const head = articleHead({
    role: 'project',
    type: null,
    typeLabel: '锚点',
    title,
    description: a.note || '',
    meta,
    ref: rawRef,
  })

  const parts = []
  const loc = []
  loc.push(['所属概念', targetHtml(view, a.node, { title: a.node_title || null, resolved: true })])
  if (a.at) loc.push(['文件/地址', `<code class="path-mini">${esc(cleanLine(a.at))}</code>`])
  if (a.line && (a.line.from != null || a.line.to != null)) loc.push(['命中行', `L${esc(lineRange(a.line))}`])
  if (a.kind) loc.push(['定位类型', `<span class="chip chip-kind">${esc(cleanLine(a.kind))}</span>`])
  if (a.from) loc.push(['来自', `<span class="plain">${esc(cleanLine(a.from))}</span>`])
  loc.push(['解析状态', a.resolved ? `<span class="chip chip-ok">目标存在</span>${a.fragment_ok === false ? ' <span class="chip chip-warn">片段未命中</span>' : ''}` : `<span class="chip chip-danger">目标缺失或越界</span>${a.issue_message ? ` <span class="muted">${esc(safeMessage(a.issue_message))}</span>` : ''}`])
  const srcUrl = a.source && isHttp(a.source.url) ? a.source.url : null
  if (srcUrl) loc.push(['外部来源', externalLink(srcUrl, srcUrl)])
  parts.push(section('定位', kv(loc), {
    note: '锚点声明来自概念/决定 frontmatter；解析状态是本地只读定位结果（目标存在性 + 片段命中），不代表内容正确。',
  }))

  parts.push(anchorSliceSection(view, a))

  const impl = Array.isArray(a.implements) ? a.implements : []
  if (impl.length) {
    const items = impl.map((im) => {
      const head = [
        targetHtml(view, im.ref, { title: im.title ?? null, resolved: im.resolved !== false, kind: im.target_kind ?? null }),
        '<span class="chip chip-kind">实现目标</span>',
      ]
      if (im.resolved === false) head.push('<span class="chip chip-danger">目标未解析</span>')
      return relItem({ head, meta: [refMini(im.ref)] })
    }).join('')
    parts.push(section('实现目标', `<ul class="list rel-list">${items}</ul>`, {
      count: `${impl.length} 条`,
      note: '本锚点在 frontmatter 里声明的 implements；只作实现导航，不计入影响。',
    }))
  }

  parts.push(anchorEvidenceSections(view, out))

  if (a.inferred) {
    parts.push(`<div class="box box-warn">此锚点自身在数据里标记为推断（inferred）；引用关系仍按声明字段与 overlay 分开显示。</div>`)
  }

  return head + parts.join('')
}

// ── 案例条目 ─────────────────────────────────────────────────────────

const FIELD_LABEL = {
  where: '位置',
  symptom: '现象',
  cause: '原因',
  detection: '如何发现',
  cost: '代价',
  claim: '主张',
  criterion: '判据',
  how: '方法',
  value: '观测值',
  evidence: '证据',
  note: '说明',
  name: '名称',
  title: '标题',
  description: '说明',
  detail: '细节',
  source: '来源',
  resource: '资源',
  path: '路径',
  file: '文件',
  kind: '类型',
  at: '位置',
  line: '行',
  url: '链接',
  result: '结果',
  status: '状态',
  reason: '原因',
  message: '说明',
  decision: '决定',
  ref: '引用',
}

// 通用值：字符串按纯文本；看起来是本机绝对路径的整串只显示末段；对象/数组递归展示。
function genericValue(v) {
  if (v == null || v === '') return '<span class="muted">—</span>'
  if (typeof v === 'string') {
    const s = v.trim()
    if (isHttp(s)) return externalLink(s, s)
    const looksAbs = s.startsWith('/') || /^[A-Za-z]:[\\/]/.test(s)
    if (looksAbs && !/\s/.test(s)) return `<code class="path-mini" title="本机路径已缩写">${esc(shortPath(s))}</code>`
    return s.includes('\n') ? txtBlock(v) : esc(v)
  }
  if (typeof v === 'number' || typeof v === 'boolean') return esc(String(v))
  if (Array.isArray(v)) {
    if (!v.length) return '<span class="muted">—</span>'
    return `<ul class="plain-list">${v.map((x) => `<li>${genericValue(x)}</li>`).join('')}</ul>`
  }
  if (typeof v === 'object') {
    const entries = Object.entries(v)
    if (!entries.length) return '<span class="muted">—</span>'
    return `<dl class="kv kv-inline">${entries.map(([k, val]) => `<dt>${esc(FIELD_LABEL[k] ?? k)}</dt><dd>${genericValue(val)}</dd>`).join('')}</dl>`
  }
  return esc(String(v))
}

// failures / checks 等作者声明的通用数组：字符串、对象（字段表）、数组都按只读记录展示。
function genericObjectList(view, arr) {
  const list = Array.isArray(arr) ? arr : []
  if (!list.length) return ''
  return `<ul class="list rel-list">${list.map((x) => {
    if (x == null || x === '') return ''
    if (typeof x === 'string') return `<li class="rel"><p class="rel-quote">${esc(x)}</p></li>`
    if (typeof x === 'object' && !Array.isArray(x)) {
      const rows = Object.entries(x).map(([k, v]) => [FIELD_LABEL[k] ?? k, genericValue(v)])
      return `<li class="rel">${kv(rows)}</li>`
    }
    return `<li class="rel">${genericValue(x)}</li>`
  }).filter(Boolean).join('')}</ul>`
}

function inferFieldsHtml(d) {
  const list = Array.isArray(d?.inferred_fields) ? d.inferred_fields.filter((x) => typeof x === 'string' && x.trim()) : []
  if (!list.length) return ''
  return `<div class="box box-warn">本决定的以下字段来自 sidecar/overlay 推断（不是作者声明）：${list.map((x) => `<code>${esc(cleanLine(x))}</code>`).join('、')}；不计入声明字段与声明影响。</div>`
}

// 一个案例决定的完整字段块（概览页内嵌；聚焦页复用字段部分）。
function caseDecisionBlock(view, outCase, d, caseId) {
  const caseRef = `case:${caseId}`
  const dref = d.ref || `${caseRef}#${d.id || ''}`
  const bits = []
  const head = [`<h3 class="subhead">决定 <span class="count">${esc(String(d.id ?? ''))}</span>`]
  if (d.question_key) head.push(qkHtml(d.question_key))
  head.push(qkSourceChip(d.question_key_source), '<span class="spacer"></span>', `<a href="${esc(entryHref(dref, view.ctx))}">单独打开</a></h3>`)
  bits.push(head.join(' '))
  bits.push(kv(decisionCoreRows(view, d, { caseMode: true })) + decisionOptionalHtml(view, d, { caseMode: true }))
  bits.push(inferFieldsHtml(d))
  const da = decisionAnchorRows(outCase, d, caseId)
  if (da.length) bits.push(`<div class="subhead">锚点 <span class="count">${da.length}</span></div>${anchorsList(view, da)}`)
  const inf = (Array.isArray(d.influences) ? d.influences : []).filter((x) => x && typeof x === 'object' && x.node)
  if (inf.length) bits.push(`<div class="subhead">影响（声明） <span class="count">${inf.length}</span></div>${influencesList(view, inf)}`)
  return `<li class="rel">${bits.filter(Boolean).join('')}</li>`
}

// 声明对齐 / 推断对齐：只按目标与来源分开展示，不把推断混进声明。
function alignmentItem(view, r, { caseId = null } = {}) {
  const head = []
  if (r.decision_id != null && caseId) {
    head.push('<span class="muted">来自</span>', linkTo(`case:${caseId}#${r.decision_id}`, `决定 #${r.decision_id}`, view.ctx), '<span class="muted">→</span>')
  }
  head.push(targetHtml(view, r.node, { title: r.title ?? null, resolved: r.resolved !== false, kind: r.target_kind ?? null }))
  if (r.role) head.push(roleChip(r.role))
  if (r.inferred) {
    head.push('<span class="chip chip-warn">个人推断</span>')
    if (r.source === 'overlay') head.push(`<span class="chip chip-kind">${esc(r.kind === 'related' ? '个人联想 related' : '个人对齐 aligns_with')}</span>`)
    else head.push('<span class="chip chip-kind">sidecar 推断</span>')
  } else {
    head.push('<span class="chip chip-kind">声明对齐</span>')
  }
  const lines = []
  if (r.effect) lines.push(quoteLine('影响', r.effect))
  if (r.counterfactual) lines.push(quoteLine('反事实', r.counterfactual))
  if (r.evidence) {
    if (Array.isArray(r.evidence)) {
      if (r.evidence.length) lines.push(`<p class="rel-quote"><span class="rel-k">证据</span>${evidenceChips(r.evidence)}</p>`)
    } else {
      lines.push(quoteLine('证据', r.evidence))
    }
  }
  if (r.note) lines.push(quoteLine('说明', r.note))
  const meta = []
  if (r.node) meta.push(refMini(r.node))
  if (r.version) meta.push(`记录版本 <code title="${esc(String(r.version))}">${esc(shortHash(r.version))}</code>`)
  if (r.by) meta.push(`by <code>${esc(cleanLine(r.by))}</code>`)
  if (r.at) meta.push(timeEl(r.at))
  return relItem({ head, lines, meta })
}

function alignmentsSection(view, c, { caseId = null, decisionId = null, title = '对齐关系（声明与推断分开）' } = {}) {
  const dec = (Array.isArray(c.alignments?.declared) ? c.alignments.declared : []).filter((r) => decisionId == null || r.decision_id === decisionId)
  const inf = (Array.isArray(c.alignments?.inferred) ? c.alignments.inferred : []).filter((r) => decisionId == null || r.decision_id === decisionId)
  if (!dec.length && !inf.length) return ''
  const parts = []
  if (dec.length) {
    parts.push(`<h3 class="subhead">声明对齐 <span class="count">${dec.length}</span></h3><ul class="list rel-list">${dec.map((r) => alignmentItem(view, r, { caseId })).join('')}</ul>`)
  }
  if (inf.length) {
    parts.push(`<h3 class="subhead">推断对齐 <span class="count">${inf.length}</span></h3><div class="box box-warn">以下对齐为 sidecar/overlay 推断，不是作者声明；不计入声明影响与依据。</div><ul class="list rel-list">${inf.map((r) => alignmentItem(view, r, { caseId })).join('')}</ul>`)
  }
  return section(title, parts.join(''), {
    count: `${dec.length + inf.length} 条`,
    note: decisionId
      ? '本决定的对齐关系：声明对齐来自本决定 influences 中指向其他条目的目标；推断对齐来自 sidecar/overlay，分开显示、不并入声明。未列出≠没有。'
      : '声明对齐来自各决定 influences 中指向其他条目的目标；推断对齐来自 sidecar/overlay，单列且不计入声明。未列出≠没有。',
  })
}

const SAME_Q_NOTE = '同键条目并排展示、不排名；只按问题键精确相等（推断键有标记）；每键最多 12 条；未列出≠没有。'

function sameQuestionSection(view, groups, { caseId = null, excludeRef = null, title = '同问题（跨条目并排）' } = {}) {
  const list = Array.isArray(groups) ? groups : []
  const blocks = []
  let total = 0
  for (const g of list) {
    if (!g || typeof g !== 'object') continue
    let items = Array.isArray(g.items) ? g.items : []
    if (excludeRef) items = items.filter((it) => it && it.ref !== excludeRef)
    if (!items.length) continue
    total += items.length
    const rows = items.map((it) => {
      const head = []
      if (it.case_level) {
        head.push(targetHtml(view, it.ref, { title: it.case_title || it.title || it.ref, resolved: true, kind: 'case' }))
        head.push('<span class="chip chip-kind">案例级</span>')
      } else {
        head.push(targetHtml(view, it.ref, { title: it.title || it.ref, resolved: it.resolved !== false, kind: it.kind ?? null }))
        if (it.kind === 'project') head.push('<span class="chip chip-kind">项目</span>')
        else if (it.case_title) head.push(`<span class="muted">${esc(clip(it.case_title, 60))}</span>`)
        if (it.kind === 'case' && it.case_id && caseId && it.case_id === caseId) head.push('<span class="chip chip-kind">本案例</span>')
        if (it.kind === 'project' && it.project_id && view.ctx.project && it.project_id === view.ctx.project) head.push('<span class="chip chip-kind">本项目</span>')
      }
      if (it.source === 'inferred' || it.question_key_source === 'inferred') head.push('<span class="chip chip-warn">键为推断</span>')
      if (it.kind === 'case' && it.decision_id) head.push(`<span class="muted">决定 #${esc(String(it.decision_id))}</span>`)
      const lines = []
      if (it.choice) lines.push(quoteLine('选了', it.choice))
      if (it.outcome?.observed) lines.push(quoteLine('结果', it.outcome.observed))
      else if (it.has_outcome === false) lines.push(`<p class="rel-quote"><span class="rel-k">结果</span><span class="muted">未记录</span></p>`)
      if (it.review?.verdict) {
        const extra = it.review.when_other_better ? `；另一选择更好：${it.review.when_other_better}` : ''
        lines.push(quoteLine('复盘', `${it.review.verdict}${extra}`))
      } else if (it.review?.when_other_better) {
        lines.push(quoteLine('另一选择更好', it.review.when_other_better))
      }
      if (it.when_better) lines.push(quoteLine('另一选择更好', it.when_better))
      const meta = []
      if (Array.isArray(it.evidence) && it.evidence.length) {
        meta.push(`证据 ${evidenceChips(it.evidence.slice(0, 3))}`)
      }
      if (it.kind === 'case' && it.case_id) meta.push(refMini(it.ref))
      return relItem({ head, lines, meta })
    }).join('')
    blocks.push(`<div class="subhead"><code class="qk">${esc(cleanLine(g.question_key))}</code> <span class="count">${items.length}</span></div><ul class="list rel-list">${rows}</ul>`)
  }
  if (!blocks.length) return ''
  return section(title, blocks.join(''), { count: `${total} 条`, note: SAME_Q_NOTE })
}

function adjacentSection(view, rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((x) => x && typeof x === 'object' && x.question_key)
  if (!list.length) return ''
  const items = list.map((x) => {
    const refs = (Array.isArray(x.refs) ? x.refs : []).map((r) => targetHtml(view, r, { resolved: true, kind: 'case' })).join(' ')
    const reasons = (Array.isArray(x.reasons) ? x.reasons : [])
      .map((r) => `<span class="chip chip-kind">${esc(r === 'same_family' ? '同家族' : r === 'cross_family_same_domain' ? '跨家族同域' : String(r))}</span>`)
      .join(' ')
    return relItem({ head: [`<code class="qk">${esc(cleanLine(x.question_key))}</code>`, refs, reasons] })
  }).join('')
  return section('相邻问题', `<ul class="list rel-list">${items}</ul>`, {
    count: `${list.length} 个`,
    note: '同家族或跨家族同域的问题键（上限 8）；只作线索，不是同问题并排。',
  })
}

function questionKeysSection(view, qks, caseId) {
  const list = (Array.isArray(qks) ? qks : []).filter((q) => q && typeof q === 'object' && q.key)
  if (!list.length) return ''
  const items = list.map((q) => {
    const head = [`<code class="qk">${esc(cleanLine(q.key))}</code>`, qkSourceChip(q.source ?? (q.inferred ? 'inferred' : 'declared'))]
    if (q.decision && caseId) {
      const dref = `case:${caseId}#${q.decision}`
      head.push('<span class="muted">来自</span>', targetHtml(view, dref, { title: `决定 #${q.decision}`, resolved: true, kind: 'case' }))
    }
    if (q.by) head.push(`<span class="muted">by <code>${esc(cleanLine(q.by))}</code></span>`)
    const lines = []
    if (Array.isArray(q.evidence) && q.evidence.length) {
      lines.push(`<p class="rel-quote"><span class="rel-k">证据</span>${evidenceChips(q.evidence)}</p>`)
    }
    return relItem({ head, lines })
  }).join('')
  return section('问题键', `<ul class="list rel-list">${items}</ul>`, {
    count: `${list.length} 个`,
    note: '问题键来自决定声明或 sidecar 推断（标「键为推断」）；同键才并排比较；未列出≠没有。',
  })
}

function citedBySection(view, rows) {
  const list = (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === 'object' && r.ref)
  if (!list.length) return ''
  const viaLabel = { influences: '声明影响', implements: 'implements', basis: 'basis 引用' }
  const items = list.map((r) => {
    const head = [targetHtml(view, r.ref, { title: r.title ?? null, resolved: true }), `<span class="chip chip-kind">${esc(viaLabel[r.via] ?? r.via ?? '引用')}</span>`]
    if (r.project_name) head.push(`<span class="muted">项目 ${esc(clip(r.project_name, 50))}</span>`)
    if (r.role) head.push(roleChip(r.role))
    if (r.target && r.target !== r.ref) {
      let tt = null
      try {
        tt = targetInfo(view.base, r.target).title ?? null
      } catch {
        tt = null
      }
      head.push('<span class="muted">→</span>', targetHtml(view, r.target, { title: tt, resolved: true }))
    }
    if (r.version_state) head.push(versionChip(r.version_state, null))
    const lines = []
    if (r.effect) lines.push(quoteLine('影响', r.effect))
    if (r.evidence) lines.push(quoteLine('证据', r.evidence))
    const meta = []
    if (r.target) meta.push(refMini(r.target))
    return relItem({ head, lines, meta })
  }).join('')
  return section('被哪些项目引用', `<ul class="list rel-list">${items}</ul>`, {
    count: `${list.length} 条`,
    note: '只查本机已注册项目：influences（声明）、implements（锚点实现目标）、basis（案例依据）；未发现≠没有；不扫外部项目。',
  })
}

function overlayNotesSection(view, overlay, { nodeRefs = null } = {}) {
  let notes = Array.isArray(overlay?.notes) ? overlay.notes.slice() : []
  if (nodeRefs) {
    const set = new Set(nodeRefs.filter(Boolean).map((r) => normalizeNodeBase(String(r))))
    notes = notes.filter((n) => set.has(normalizeNodeBase(String(n?.node ?? ''))))
  }
  notes = notes.filter((n) => n && typeof n === 'object' && typeof n.text === 'string')
  if (!notes.length) return ''
  const items = notes.map((n) => {
    let ti = { resolved: true, title: null, target_kind: null }
    try {
      ti = targetInfo(view.base, n.node)
    } catch {
      /* 保持纯文本 */
    }
    const head = [targetHtml(view, n.node, { title: ti.title ?? null, resolved: ti.resolved, kind: ti.target_kind }), '<span class="chip chip-warn">个人笔记</span>']
    if (n.id) head.push(`<code class="ref-mini">${esc(cleanLine(n.id))}</code>`)
    const lines = [quoteLine('内容', n.text)]
    const meta = []
    if (n.by) meta.push(`by <code>${esc(cleanLine(n.by))}</code>`)
    if (n.at) meta.push(timeEl(n.at))
    return relItem({ head, lines, meta })
  }).join('')
  return section('个人笔记（overlay）', `<ul class="list rel-list">${items}</ul>`, {
    count: `${notes.length} 条`,
    note: '来自用户 overlay 的个人笔记，不是作者知识、不计入依据与声明关系；只在本机状态目录。',
  })
}

function caseSourceSection(view, c, lc, caseId) {
  const rows = []
  const sk = c.source_kind ?? lc?.source_kind ?? ''
  const skLabel = sk === 'in-lib' ? '库内案例（cases/<id>/case.md）' : sk === 'legacy' ? '旧式案例（包内）' : sk === 'external' ? '注册外部案例' : sk
  if (skLabel) rows.push(['来源形态', esc(skLabel)])
  if (c.rel) rows.push(['位置', `<code class="path-mini">${esc(String(c.rel))}</code>`])
  if (c.legacy_ref) rows.push(['旧引用', `<code class="path-mini">${esc(String(c.legacy_ref))}</code>`])
  if (c.pack) rows.push(['包', esc(String(c.pack))])
  if (c.source && typeof c.source === 'object') {
    const s = c.source
    const bits = []
    if (s.kind) bits.push(`<span class="chip chip-kind">${esc(cleanLine(s.kind))}</span>`)
    if (s.resource) bits.push(resourceHtml(view, s.resource))
    if (s.verifiability) bits.push(`<span class="chip chip-kind">可验证性 ${esc(cleanLine(s.verifiability))}</span>`)
    rows.push(['来源 source', bits.join(' ') || '<span class="muted">未记录</span>'])
  } else {
    rows.push(['来源 source', '<span class="muted">未记录</span>'])
  }
  if (c.snapshot && typeof c.snapshot === 'object') {
    const sn = c.snapshot
    const bits = []
    if (sn.kind) bits.push(`<span class="chip chip-kind">${esc(cleanLine(sn.kind))}</span>`)
    if (sn.source) bits.push(resourceHtml(view, sn.source))
    if (sn.verifiability) bits.push(`<span class="chip chip-kind">可验证性 ${esc(cleanLine(sn.verifiability))}</span>`)
    if (sn.frozen_at) bits.push(`冻结 ${timeEl(sn.frozen_at)}`)
    if (sn.fingerprint) bits.push(`指纹 <code title="${esc(String(sn.fingerprint))}">${esc(shortHash(String(sn.fingerprint)))}</code>`)
    rows.push(['快照 snapshot', bits.join(' ') || '<span class="muted">未记录</span>'])
  } else {
    rows.push(['快照 snapshot', '<span class="muted">未记录（旧式案例可为空）</span>'])
  }
  if (c.version) rows.push(['版本', `<code title="${esc(String(c.version))}">${esc(shortHash(String(c.version)))}</code>`])
  if (c.envelope != null) rows.push(['信封 envelope', genericValue(c.envelope)])
  if (c.scale != null) rows.push(['规模 scale', genericValue(c.scale)])
  if (c.generated && (c.generated.by || c.generated.at)) rows.push(['生成', esc(genText(c.generated))])
  rows.push(['确认 verified', verifiedList(c.verified) || '<span class="muted">未记录 verified</span>'])
  const sources = Array.isArray(lc?.sources) ? lc.sources : []
  if (sources.length) {
    rows.push([
      '素材来源 sources',
      `<ul class="plain-list">${sources.map((s) => {
        const label = s?.title || s?.id || ''
        const body = resourceHtml(view, s?.resource ?? s?.id ?? '', label || null)
        const bits = [body]
        if (s?.id && s?.resource && cleanLine(label) !== cleanLine(s.resource)) bits.push(`<code class="ref-mini">${esc(cleanLine(s.id))}</code>`)
        return `<li>${bits.join(' ')}</li>`
      }).join('')}</ul>`,
    ])
  } else {
    rows.push(['素材来源 sources', '<span class="muted">未记录 sources</span>'])
  }
  rows.push(['只读', '是（条目页不修改案例、不写文件、不记查阅）'])
  return section('来源与验证', kv(rows), {
    note: '来源/快照/确认均为声明字段；本机绝对路径只显示末段；指纹与版本按记录值原样缩写，不在此页重算；未记录不推断。',
  })
}

function renderCaseOverview(view, out, lc, rawRef) {
  const c = out.case ?? {}
  const caseId = c.id ?? String(rawRef).replace(/^case:/, '').split('#')[0]
  const caseRef = `case:${caseId}`
  const decisions = Array.isArray(c.decisions) ? c.decisions : []
  const anchors = Array.isArray(c.anchors) ? c.anchors : []
  const failures = Array.isArray(c.failures) ? c.failures : []
  const checks = Array.isArray(c.checks) ? c.checks : []
  const meta = []
  if (c.family) meta.push(metaChip('家族', c.family))
  if (c.pack) meta.push(metaChip('包', c.pack))
  if (c.status) meta.push(statusChip(c.status))
  if (c.trust) meta.push(trustChip(c.trust, { label: '信任' }))
  if (c.legacy_ref) meta.push(metaChip('旧引用', c.legacy_ref))
  if (c.generated && (c.generated.by || c.generated.at)) meta.push(`<span class="chip">生成 ${esc(genText(c.generated))}</span>`)
  for (const t of (Array.isArray(c.tags) ? c.tags : []).slice(0, 8)) meta.push(`<span class="chip chip-tag">#${esc(cleanLine(t))}</span>`)
  const head = articleHead({
    role: 'case',
    type: 'Case',
    title: c.title || caseId,
    description: c.description || '',
    meta,
    ref: caseRef,
  })
  const parts = []
  parts.push(`<div class="kpis" role="group" aria-label="案例总量">
  <div class="kpi"><div class="kpi-v">${decisions.length}</div><div class="kpi-k">决定</div></div>
  <div class="kpi"><div class="kpi-v">${anchors.length}</div><div class="kpi-k">锚点</div></div>
  <div class="kpi"><div class="kpi-v">${failures.length}</div><div class="kpi-k">失败</div></div>
  <div class="kpi"><div class="kpi-v">${checks.length}</div><div class="kpi-k">校验</div></div>
</div>`)

  // 决定：每个决定的完整字段 + 锚点 + 声明影响；聚焦页可单独打开。
  const decBody = decisions.length
    ? `<ul class="list rel-list">${decisions.map((d) => caseDecisionBlock(view, c, d, caseId)).join('')}</ul>`
    : emptyP('这个案例还没有决定。')
  parts.push(section('决定', decBody, {
    count: `${decisions.length} 条`,
    note: '每个决定的声明字段、锚点与 influences 都在下方；锚点在案例锚点表里单独寻址；推断字段只列在提示里、不并入声明。点「单独打开」看聚焦决定页。',
  }))

  const bodyMd = renderMarkdown(lc?.body ?? '', {
    view,
    kind: 'case',
    pack: c.pack,
    legacyRef: c.legacy_ref,
    caseId,
  })
  if (bodyMd) parts.push(section('正文', bodyMd, { note: '案例正文（case.md）按安全 Markdown 渲染；原始 HTML 一律当文本；相对链接能解析到本库条目才可点，否则保留文字。' }))

  parts.push(questionKeysSection(view, c.question_keys, caseId))
  parts.push(sameQuestionSection(view, c.same_question, { caseId }))
  parts.push(adjacentSection(view, c.adjacent_questions))
  parts.push(alignmentsSection(view, c, { caseId }))

  if (failures.length || checks.length || (Array.isArray(c.issues) && c.issues.length) || (Array.isArray(c.warnings) && c.warnings.length)) {
    const inner = []
    if (failures.length) inner.push(`<h3 class="subhead">失败 failures <span class="count">${failures.length}</span></h3>${genericObjectList(view, failures)}`)
    if (checks.length) inner.push(`<h3 class="subhead">校验 checks <span class="count">${checks.length}</span></h3>${genericObjectList(view, checks)}`)
    if (Array.isArray(c.issues) && c.issues.length) {
      inner.push(`<h3 class="subhead">读取校验问题 <span class="count">${c.issues.length}</span></h3>${checkList({ issues: c.issues })}`)
    }
    if (Array.isArray(c.warnings) && c.warnings.length) {
      inner.push(`<h3 class="subhead">读取提示 <span class="count">${c.warnings.length}</span></h3><ul class="plain-list">${c.warnings.map((w) => `<li>${esc(safeMessage(warningText(w)))}</li>`).join('')}</ul>`)
    }
    parts.push(section('失败与校验', inner.join(''), {
      count: `${failures.length + checks.length} 条`,
      note: 'failures / checks 是作者声明的记录（字段按原样展示，未知字段不翻译）；读取校验问题来自本地只读检查，不代表内容对错。',
    }))
  }

  if (anchors.length) {
    parts.push(section('锚点', anchorsList(view, anchors), {
      count: `${anchors.length} 个`,
      note: '案例锚点可单独打开看源码切片与引用它的决定/项目；解析状态与片段命中来自本地只读定位；「推断」标记来自 sidecar/overlay。',
    }))
  }

  parts.push(citedBySection(view, c.cited_by))
  if (Array.isArray(c.cites) && c.cites.length) {
    parts.push(section('引用与相关', citesList(view, c.cites), {
      count: `${c.cites.length} 条`,
      note: 'refs 字段只作依据/导航，不计入影响；未解析的只显示文本；URL 外链新窗口打开。',
    }))
  }
  parts.push(caseSourceSection(view, c, lc, caseId))
  parts.push(overlayNotesSection(view, out.overlay))

  return head + parts.filter(Boolean).join('')
}

function renderCaseFocus(view, out, lc, focusId, rawRef) {
  const c = out.case ?? {}
  const caseId = c.id ?? String(rawRef).replace(/^case:/, '').split('#')[0]
  const caseRef = `case:${caseId}`
  const decisions = Array.isArray(c.decisions) ? c.decisions : []
  const d = decisions.find((x) => x && (x.id === focusId || x.ref === rawRef)) ?? null
  if (!d) throw new NetError('E_NOT_FOUND', `决定不存在：${caseRef}#${focusId}`, { status: 404 })
  const meta = [`<span class="chip">所属案例：${linkTo(caseRef, c.title || caseId, view.ctx)}</span>`]
  if (c.family) meta.push(metaChip('家族', c.family))
  if (c.trust) meta.push(trustChip(c.trust, { label: '信任' }))
  if (d.question_key) meta.push(`<span class="chip">问题键 <code class="qk">${esc(cleanLine(d.question_key))}</code></span>`)
  meta.push(qkSourceChip(d.question_key_source))
  const head = articleHead({
    role: 'case',
    type: 'Decision',
    title: `决定 #${focusId}`,
    description: d.question || c.title || '',
    meta,
    ref: rawRef,
  })
  const parts = []
  parts.push(`<div class="box"><a href="${esc(entryHref(caseRef, view.ctx))}">← 返回案例概览「${esc(clip(c.title || caseId, 60))}」</a></div>`)
  parts.push(section('决定字段', kv(decisionCoreRows(view, d, { caseMode: true })) + decisionOptionalHtml(view, d, { caseMode: true }) + inferFieldsHtml(d), {
    note: '只列本决定的声明字段；未记录的字段不拿正文或推断补齐；推断字段单独提示、不并入声明。',
  }))
  parts.push(decisionAnchorsSection(view, d, { caseMode: true, outCase: c, caseId }))
  const inf = (Array.isArray(d.influences) ? d.influences : []).filter((x) => x && typeof x === 'object' && x.node)
  parts.push(section('影响（声明）', inf.length ? influencesList(view, inf) : emptyP('本决定还没有声明 influences。'), {
    count: inf.length ? `${inf.length} 条` : null,
    note: '来自决定 frontmatter 的 influences；只按声明字段展示；版本状态来自本地只读对账；未列出≠没有。',
  }))
  parts.push(alignmentsSection(view, c, { caseId, decisionId: focusId, title: '对齐关系（本决定）' }))
  // 同问题：按本决定的问题键来，排除本决定自身。
  const qk = cleanLine(d.question_key)
  let sameGroups = []
  if (qk) {
    sameGroups = (Array.isArray(c.same_question) ? c.same_question : []).filter((g) => g && g.question_key === qk)
    // 模型也可能按推断键分组；本决定键未声明的，不拿别的键硬拼。
  }
  if (qk && sameGroups.length) {
    const sec = sameQuestionSection(view, sameGroups, { caseId, excludeRef: d.ref, title: '同问题（本决定）' })
    parts.push(sec)
  } else if (qk) {
    parts.push(section('同问题（本决定）', emptyP('本决定的问题键暂时没有其他同键条目。'), {
      note: '只按问题键精确相等并排；未列出≠没有。',
    }))
  }
  const others = decisions.filter((x) => x && x !== d && x.ref !== d.ref)
  if (others.length) {
    const rows = others.map((x) => {
      const dref = x.ref || `${caseRef}#${x.id || ''}`
      const head = [linkTo(dref, `决定 #${x.id || ''}`, view.ctx), qkHtml(x.question_key), qkSourceChip(x.question_key_source)]
      const lines = []
      if (x.choice) lines.push(quoteLine('选了', clip(x.choice, 160)))
      return relItem({ head, lines })
    }).join('')
    parts.push(section('本案例其他决定', `<ul class="list rel-list">${rows}</ul>`, {
      count: `${others.length} 条`,
      note: '同一案例内的其他决定；只作导航，不表示相互影响。',
    }))
  }
  parts.push(overlayNotesSection(view, out.overlay, { nodeRefs: [caseRef, d.ref, ...(Array.isArray(d.anchors) ? d.anchors.map((a) => a?.ref).filter(Boolean) : [])] }))
  return head + parts.filter(Boolean).join('')
}

// ── 锚点条目（项目锚点与案例锚点共用） ─────────────────────────────

function renderAnchorPage(view, res, rawRef) {
  const a = res?.anchor ?? {}
  const isCase = a.node_kind === 'case'
  const id = (String(rawRef).match(/#(a\d+)$/) || [])[1] || ''
  const title = `${a.node_title || (isCase ? '案例' : '项目')} · 锚点${id ? ` #${id}` : ''}`
  const meta = []
  meta.push(`<span class="chip">所属：${targetHtml(view, a.node, { title: a.node_title || a.node, resolved: true, kind: a.node_kind })}</span>`)
  if (a.kind) meta.push(metaChip('定位类型', a.kind))
  if (a.at) meta.push(`<span class="chip">位置 <code>${esc(cleanLine(a.at))}</code></span>`)
  if (a.line && (a.line.from != null || a.line.to != null)) meta.push(`<span class="chip">行 ${esc(lineRange(a.line))}</span>`)
  if (a.resolved) meta.push('<span class="chip chip-ok">定位成功</span>')
  else meta.push('<span class="chip chip-danger">定位失败</span>')
  if (a.fragment_ok === false) meta.push('<span class="chip chip-warn">片段未命中</span>')
  if (a.inferred) meta.push('<span class="chip chip-warn">锚点标记为推断</span>')

  const head = articleHead({
    role: isCase ? 'case' : 'project',
    type: null,
    typeLabel: '锚点',
    title,
    description: a.note || '',
    meta,
    ref: rawRef,
  })

  const parts = []
  const loc = []
  loc.push(['所属节点', targetHtml(view, a.node, { title: a.node_title || null, resolved: true, kind: a.node_kind })])
  if (a.at) loc.push(['文件/地址', `<code class="path-mini">${esc(cleanLine(a.at))}</code>`])
  if (a.line && (a.line.from != null || a.line.to != null)) loc.push(['命中行', `L${esc(lineRange(a.line))}`])
  if (a.kind) loc.push(['定位类型', `<span class="chip chip-kind">${esc(cleanLine(a.kind))}</span>`])
  if (a.from) loc.push(['来自', `<span class="plain">${esc(cleanLine(a.from))}</span>`])
  loc.push([
    '解析状态',
    a.resolved
      ? `<span class="chip chip-ok">目标存在</span>${a.fragment_ok === false ? ' <span class="chip chip-warn">片段未命中</span>' : ''}`
      : `<span class="chip chip-danger">目标缺失或越界</span>${a.issue_message ? ` <span class="muted">${esc(safeMessage(a.issue_message))}</span>` : ''}`,
  ])
  const src = a.source && typeof a.source === 'object' ? a.source : null
  if (src) {
    const bits = []
    if (src.kind) bits.push(`<span class="chip chip-kind">${esc(cleanLine(src.kind))}</span>`)
    if (src.url && isHttp(src.url)) bits.push(externalLink(src.url, src.url))
    if (src.path) bits.push(resourceHtml(view, src.path))
    if (bits.length) loc.push(['来源', bits.join(' ')])
  }
  parts.push(section('定位', kv(loc), {
    note: '锚点声明来自概念/决定 frontmatter；解析状态是本地只读定位结果（目标存在性 + 片段命中），不代表内容正确。',
  }))

  parts.push(anchorSliceSection(view, a))

  const impl = Array.isArray(a.implements) ? a.implements : []
  if (impl.length) {
    const items = impl.map((im) => {
      const head2 = [
        targetHtml(view, im.ref, { title: im.title ?? null, resolved: im.resolved !== false, kind: im.target_kind ?? null }),
        '<span class="chip chip-kind">实现目标</span>',
      ]
      if (im.resolved === false) head2.push('<span class="chip chip-danger">目标未解析</span>')
      return relItem({ head: head2, meta: [refMini(im.ref)] })
    }).join('')
    parts.push(section('实现目标', `<ul class="list rel-list">${items}</ul>`, {
      count: `${impl.length} 条`,
      note: '本锚点在 frontmatter 里声明的 implements；只作实现导航，不计入影响。',
    }))
  }

  parts.push(anchorEvidenceSections(view, { edges: Array.isArray(a.edges) ? a.edges : [], inferred: Array.isArray(res?.inferred) ? res.inferred : [] }))

  if (a.inferred) parts.push('<div class="box box-warn">此锚点自身在数据里标记为推断（inferred）；引用关系仍按声明字段与 overlay 分开显示。</div>')
  if (isCase) {
    parts.push(`<div class="box"><a href="${esc(entryHref(a.node || `case:${String(a.ref ?? '').replace(/^case:/, '').split('#')[0]}`, view.ctx))}">← 返回案例概览</a></div>`)
  }
  return head + parts.filter(Boolean).join('')
}

// ── 理论条目 ─────────────────────────────────────────────────────────

function overlayEdgeItems(view, edges, outRef) {
  const baseNorm = normalizeNodeBase(String(outRef ?? ''))
  const list = (Array.isArray(edges) ? edges : []).filter((e) => {
    if (!e || typeof e !== 'object') return false
    return normalizeNodeBase(String(e.from ?? '')) === baseNorm || normalizeNodeBase(String(e.to ?? '')) === baseNorm
  })
  if (!list.length) return ''
  const items = list.map((e) => {
    const endpoint = (raw) => {
      let ti = { resolved: true, title: null, target_kind: null }
      try {
        ti = targetInfo(view.base, raw)
      } catch {
        /* 纯文本 */
      }
      return targetHtml(view, raw, { title: ti.title ?? null, resolved: ti.resolved, kind: ti.target_kind })
    }
    const head = [endpoint(e.from), '<span class="muted">↔</span>', endpoint(e.to), '<span class="chip chip-warn">个人推断</span>']
    if (e.kind) head.push(`<span class="chip chip-kind">${esc(cleanLine(e.kind))}</span>`)
    const lines = []
    if (e.note) lines.push(quoteLine('说明', e.note))
    if (Array.isArray(e.evidence) && e.evidence.length) {
      lines.push(`<p class="rel-quote"><span class="rel-k">证据</span>${evidenceChips(e.evidence)}</p>`)
    }
    const meta = []
    if (e.by) meta.push(`by <code>${esc(cleanLine(e.by))}</code>`)
    if (e.at) meta.push(timeEl(e.at))
    return relItem({ head, lines, meta })
  }).join('')
  return section('推断关系（overlay）', `<ul class="list rel-list">${items}</ul>`, {
    count: `${list.length} 条`,
    note: '来自 overlay 的个人推断，不是作者声明的影响/引用；不计入声明关系、声明影响与依据。',
  })
}

function renderTheoryConcept(view, out, overlay, rawRef) {
  const pack = out.pack || ''
  const packRef = `theory:${pack}`
  const installed = packExists(view.base, pack)
  const meta = []
  meta.push(`<span class="chip">所属包：${installed ? linkTo(packRef, pack, view.ctx) : esc(pack)}</span>`)
  if (out.trust) meta.push(trustChip(out.trust, { label: '信任' }))
  if (out.status) meta.push(statusChip(out.status))
  if (out.prior) meta.push(`<span class="chip">先验：${esc(clip(out.prior, 80))}</span>`)
  if (out.pack_state?.state === 'stale') meta.push('<span class="chip chip-warn">摘要已变</span>')
  if (Number(out.influences?.total ?? 0) > 0) meta.push(`<span class="chip">声明影响 ${out.influences.total} 行</span>`)
  if (Array.isArray(out.cites) && out.cites.length) meta.push(`<span class="chip">引用/相关 ${out.cites.length}</span>`)
  if (out.generated && (out.generated.by || out.generated.at)) meta.push(`<span class="chip">生成 ${esc(genText(out.generated))}</span>`)
  const head = articleHead({
    role: 'theory',
    type: out.type ?? null,
    title: out.title || out.rel || rawRef,
    description: out.description || '',
    meta,
    ref: rawRef,
  })

  const parts = []
  const bodyMd = renderMarkdown(out.body, { view, kind: 'theory', pack, rel: out.rel })
  if (bodyMd) {
    parts.push(section('正文', bodyMd, {
      note: out.body_truncated ? `正文已截断：显示前 ${String(out.body ?? '').length} 字符（全文 ${Number(out.body_total) || 0} 字符）；完整内容见包内文件。` : '',
    }))
  } else {
    parts.push(section('正文', emptyP('该理论概念没有正文。')))
  }

  // 结构与来源（元数据）
  const rows = []
  rows.push(['理论包', installed ? linkTo(packRef, pack, view.ctx) : `<span class="plain">${esc(pack)}</span>`])
  if (out.rel) rows.push(['包内路径', `<code class="path-mini">${esc(String(out.rel))}</code>`])
  if (out.type) rows.push(['类型', typeChip(out.type)])
  if (out.status) rows.push(['状态', `<span class="chip">${esc(cleanLine(out.status))}</span>`])
  if (out.prior) rows.push(['先验', txtBlock(String(out.prior))])
  if (out.trust) rows.push(['信任层级', trustChip(out.trust, { label: '层级' })])
  if (out.generated && (out.generated.by || out.generated.at)) rows.push(['生成', esc(genText(out.generated))])
  rows.push(['确认 verified', verifiedList(out.verified) || '<span class="muted">未记录 verified</span>'])
  const ps = out.pack_state ?? {}
  if (ps.state === 'stale') {
    rows.push([
      '摘要对账',
      `<span class="chip chip-warn">记录摘要 ≠ 当前包摘要</span> 记录 <code title="${esc(String(ps.digest_used ?? ''))}">${esc(shortHash(String(ps.digest_used ?? '')))}</code> · 当前 <code title="${esc(String(ps.current_digest ?? ''))}">${esc(shortHash(String(ps.current_digest ?? '')))}</code>`,
    ])
  } else if (ps.current_digest) {
    rows.push(['摘要对账', `<span class="chip chip-ok">当前包摘要一致</span> <code title="${esc(String(ps.current_digest))}">${esc(shortHash(String(ps.current_digest)))}</code>`])
  }
  parts.push(section('结构与摘要', kv(rows), {
    note: '信任层级、先验、确认来自包内声明；摘要对账按本库当前包版本（只读）；空/未记录不推断。',
  }))

  // 声明影响：按角色分组，只计声明。
  const roleGroups = Array.isArray(out.influences?.roles) ? out.influences.roles : []
  const totalInf = Number(out.influences?.total ?? 0)
  if (totalInf > 0) {
    const blocks = roleGroups.map((g) => {
      const list = Array.isArray(g.decisions) ? g.decisions : []
      if (!list.length) return ''
      const items = list.map((d) => {
        const head2 = [targetHtml(view, d.ref, { title: d.title || d.ref, resolved: true, kind: d.kind ?? null })]
        if (d.kind) head2.push(kindChip(d.kind))
        if (d.project_name) head2.push(`<span class="muted">项目 ${esc(clip(d.project_name, 40))}</span>`)
        if (d.case_title) head2.push(`<span class="muted">案例 ${esc(clip(d.case_title, 40))}</span>`)
        if (d.version_state) head2.push(versionChip(d.version_state, d.version))
        const lines = []
        if (d.effect) lines.push(quoteLine('影响', d.effect))
        if (d.counterfactual) lines.push(quoteLine('反事实', d.counterfactual))
        if (d.evidence) lines.push(quoteLine('证据', d.evidence))
        const meta2 = []
        if (d.version) meta2.push(`记录版本 <code title="${esc(String(d.version))}">${esc(shortHash(String(d.version)))}</code>`)
        if (d.decided_at) meta2.push(`决定时间 ${timeEl(d.decided_at)}`)
        if (d.generated_at) meta2.push(`生成 ${timeEl(d.generated_at)}`)
        return relItem({ head: head2, lines, meta: meta2 })
      }).join('')
      const trunc = g.count > list.length ? `<p class="note">该角色共 ${g.count} 条，此处显示前 ${list.length} 条。</p>` : ''
      return `<h3 class="subhead">${roleChip(g.role)} <span class="count">${g.count}</span></h3><ul class="list rel-list">${items}</ul>${trunc}`
    }).filter(Boolean).join('')
    parts.push(section('影响（声明）', blocks, {
      count: `${totalInf} 行`,
      note: '来自项目/案例决定的声明 influences（只计声明，推断不计）；按角色分组、每角色最多 50 条；同一决定同角色多行只列一次；未列出≠没有。',
    }))
  } else {
    parts.push(section('影响（声明）', emptyP('还没有项目/案例决定在声明里影响本概念。'), {
      note: '未列出≠没有；推断关系不并入声明影响。',
    }))
  }

  const cites = Array.isArray(out.cites) ? out.cites : []
  if (cites.length) {
    parts.push(section('引用与相关', citesList(view, cites), {
      count: `${cites.length} 条`,
      note: 'refs 字段与正文「相关」链接：只作依据/导航，不计入影响；未解析的只显示文本，不造坏链接。',
    }))
  }

  const sources = Array.isArray(out.sources) ? out.sources : []
  if (sources.length) {
    const items = sources.map((s) => {
      const label = s?.title || s?.id || ''
      const body = resourceHtml(view, s?.resource ?? s?.id ?? '', label || null)
      const meta2 = []
      if (s?.id && s?.resource && cleanLine(label) !== cleanLine(s.resource)) meta2.push(`id <code class="ref-mini">${esc(cleanLine(s.id))}</code>`)
      return relItem({ head: [body], meta: meta2 })
    }).join('')
    parts.push(section('来源', `<ul class="list rel-list">${items}</ul>`, {
      count: `${sources.length} 条`,
      note: '包内声明的 sources；本机绝对路径只显示末段；URL 新窗口打开；不计入影响。',
    }))
  }

  const ovEdges = overlayEdgeItems(view, overlay?.edges, out.ref ?? rawRef)
  if (ovEdges) parts.push(ovEdges)
  parts.push(overlayNotesSection(view, overlay, { nodeRefs: [out.ref ?? rawRef, `theory:${pack}/${out.rel}`] }))

  parts.push(`<div class="box"><a href="${esc(entryHref(packRef, view.ctx))}">← 返回理论包「${esc(clip(pack, 60))}」</a></div>`)
  return head + parts.filter(Boolean).join('')
}

function renderTheoryPack(view, out, rawRef) {
  const packName = out.pack || String(rawRef).replace(/^theory:/, '')
  const pm = (Array.isArray(out.packs) ? out.packs : []).find((p) => p && p.pack === packName) ?? {
    pack: packName,
    title: packName,
    digest: null,
    current_digest: null,
    concepts: out.total ?? 0,
    state: 'current',
    url: null,
  }
  const title = pm.title || packName
  const meta = [metaChip('包', packName)]
  if (pm.digest) meta.push(`<span class="chip">摘要 <code title="${esc(String(pm.digest))}">${esc(shortHash(String(pm.digest)))}</code></span>`)
  if (pm.state === 'missing') meta.push('<span class="chip chip-danger">包缺失</span>')
  else meta.push('<span class="chip chip-ok">已安装</span>')
  if (pm.url && isHttp(pm.url)) meta.push(`<span class="chip">来源 ${externalLink(pm.url, '链接')}</span>`)
  const head = articleHead({
    role: 'theory',
    type: null,
    typeLabel: '理论包',
    title,
    description: '',
    meta,
    ref: rawRef,
  })

  const concepts = Array.isArray(out.concepts) ? out.concepts : []
  const total = Number(out.total ?? concepts.length)
  const roleTotals = out.role_totals && typeof out.role_totals === 'object' ? out.role_totals : {}
  const infRows = ROLE_KEYS.reduce((n, r) => n + (Number(roleTotals[r]) || 0), 0)
  const parts = []
  parts.push(`<div class="kpis" role="group" aria-label="理论包总量">
  <div class="kpi"><div class="kpi-v">${total}</div><div class="kpi-k">概念（本包）</div></div>
  <div class="kpi"><div class="kpi-v">${infRows}</div><div class="kpi-k">声明影响行（本包）</div></div>
  <div class="kpi"><div class="kpi-v">${Number(out.totals?.adopted ?? 0)}</div><div class="kpi-k">被采纳概念（库级）</div></div>
  <div class="kpi"><div class="kpi-v">${Number(out.totals?.packs ?? 0)}</div><div class="kpi-k">理论包（库级）</div></div>
</div>`)

  const roleRows = ROLE_KEYS.filter((r) => Number(roleTotals[r]) > 0).map((r) => relItem({
    head: [roleChip(r), `<span class="count">${Number(roleTotals[r])}</span>`],
  })).join('')
  if (roleRows) {
    parts.push(section('角色分布', `<ul class="list rel-list">${roleRows}</ul>`, {
      note: '本包内被声明 influences 引用的行，按 role 计数（只计声明）；同一决定可多行；未列出≠没有。',
    }))
  } else {
    parts.push(section('角色分布', emptyP('本包概念还没有被声明 influences 引用。'), {
      note: '只计声明；未列出≠没有。',
    }))
  }

  if (concepts.length) {
    const rows = concepts.map((c) => {
      const head2 = [linkTo(c.ref, c.title || c.rel || c.ref, view.ctx), typeChip(c.type), trustChip(c.trust, { label: '信任' })]
      if (c.status) head2.push(statusChip(c.status))
      const lines = []
      if (c.prior) lines.push(quoteLine('先验', clip(c.prior, 160)))
      const rc = c.role_counts && typeof c.role_counts === 'object' ? c.role_counts : {}
      const roleBits = ROLE_KEYS.filter((r) => Number(rc[r]) > 0).map((r) => `${r}×${Number(rc[r])}`)
      const meta2 = []
      if (c.rel) meta2.push(`<code class="path-mini">${esc(String(c.rel))}</code>`)
      if (roleBits.length) meta2.push(`声明影响 ${roleBits.join(' / ')}`)
      else meta2.push('声明影响 0')
      return relItem({ head: head2, lines, meta: meta2 })
    }).join('')
    parts.push(section('概念', `<ul class="list rel-list">${rows}</ul>`, {
      count: out.truncated ? `前 ${concepts.length} / 共 ${total}` : `${total} 个`,
      note: out.truncated ? `本页只列出前 50 个概念（本包共 ${total} 个）；其余请在面板或包内查看。` : '按包内文件顺序；点开看正文、声明影响、引用与来源。',
    }))
  } else {
    parts.push(section('概念', emptyP('这个包没有可展示的理论概念。')))
  }

  const adopted = (Array.isArray(out.adopted_top) ? out.adopted_top : []).filter((a) => a && a.pack === packName)
  if (adopted.length) {
    const rows = adopted.map((a) => {
      const rc = a.role_counts && typeof a.role_counts === 'object' ? a.role_counts : {}
      const roleBits = ROLE_KEYS.filter((r) => Number(rc[r]) > 0).map((r) => `${r}×${Number(rc[r])}`)
      return relItem({
        head: [linkTo(a.ref, a.title || a.rel || a.ref, view.ctx), `<span class="chip chip-kind">决定数 ${Number(a.decision_count) || 0}</span>`],
        meta: [roleBits.length ? `声明影响 ${roleBits.join(' / ')}` : '声明影响 0', refMini(a.ref)],
      })
    }).join('')
    parts.push(section('常被采纳的概念（本包）', `<ul class="list rel-list">${rows}</ul>`, {
      count: `${adopted.length} 个`,
      note: '取库级「被采纳概念」前 20 中属于本包的条目；按去重决定数排序，只作导航、不是质量排名；完整采纳见各概念页。',
    }))
  }

  const others = (Array.isArray(out.packs) ? out.packs : []).filter((p) => p && p.pack && p.pack !== packName)
  if (others.length) {
    const rows = others.map((p) => relItem({
      head: [linkTo(`theory:${p.pack}`, p.title || p.pack, view.ctx), `<span class="chip chip-kind">概念 ${Number(p.concepts) || 0}</span>`],
      meta: [p.state === 'missing' ? '<span class="chip chip-danger">包缺失</span>' : '<span class="chip chip-ok">已安装</span>', ...(p.digest ? [`摘要 <code title="${esc(String(p.digest))}">${esc(shortHash(String(p.digest)))}</code>`] : [])],
    })).join('')
    parts.push(section('库内其他理论包', `<ul class="list rel-list">${rows}</ul>`, {
      count: `${others.length} 个`,
      note: '同一知识库里的其他包；切换包只换展示，不装包、不改包。',
    }))
  }

  parts.push(`<div class="box">理论包来自本机知识库只读目录；本页不装包、不改包、不写文件、不记查阅。点开概念看正文与声明影响。</div>`)
  return head + parts.filter(Boolean).join('')
}

// ── 分派与 HTTP 入口 ─────────────────────────────────────────────────

const ROLE_KEYS = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
const SUPPORTED_HINT = '可用引用形如 project:<项目ID>、project:<项目ID>/<概念路径>、project:<项目ID>/<概念路径>#aN、case:<案例ID>、case:<案例ID>#dN、case:<案例ID>#aN、theory:<包>@sha256:<摘要>/<包内路径> 或 theory:<包>。'
const CSP_HEADER = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
const SECURITY_HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': CSP_HEADER,
}

function htmlResponse(html, status = 200, extra = {}, method = 'GET') {
  const headers = new Headers()
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v)
  for (const [k, v] of Object.entries(extra || {})) {
    if (v != null) headers.set(k, String(v))
  }
  const isHead = String(method ?? 'GET').toUpperCase() === 'HEAD'
  return new Response(isHead ? null : html, { status, headers })
}

function projectLoadError(err, pid) {
  const reason = String(err?.reason ?? err?.code ?? '')
  if (reason === 'missing_root' || reason === 'E_ROOT' || reason === 'E_NOT_FOUND') {
    return new NetError('E_NOT_FOUND', `项目根不存在或不可达：${pid}`, { status: 404 })
  }
  return new NetError('E_INTERNAL', '项目读取失败', { status: 500 })
}

function errorBody(status, title, message, hint = '') {
  return `<div class="error-page">
<p class="error-code">${esc(String(status))}</p>
<h1>${esc(title)}</h1>
<p class="error-msg">${esc(message)}</p>
${hint ? `<p class="note">${esc(hint)}</p>` : ''}
<div class="error-actions"><button type="button" class="btn" id="reload-btn">重新加载</button> <a class="btn btn-ghost" href="#main">回到顶部</a></div>
</div>`
}

function toErrorResult(e) {
  if (e && e.name === 'NetError') {
    const raw = Number(e.status) || 400
    const msg = safeMessage(e.message) || '请求没有成功。'
    if (raw === 404) {
      return {
        status: 404,
        title: '条目不存在',
        message: msg,
        hint: '可能已删除、改 ID、未安装对应理论包，或不在当前知识库/项目注册表里。可以回上一页，或从蛛网面板重新打开这个条目。',
      }
    }
    if (raw >= 400 && raw < 500) {
      return { status: 400, title: '无法打开条目', message: msg, hint: SUPPORTED_HINT }
    }
  }
  return {
    status: 500,
    title: '条目页暂时出错',
    message: '服务器内部错误，请稍后重试。',
    hint: '这里不显示内部细节；若持续出现，请从蛛网面板重新打开该条目。',
  }
}

function matchProjectNode(lp, pid, relRaw) {
  const rel = String(relRaw ?? '').replace(/^\.\//, '').replace(/^cobweb\//, '')
  const rels = new Set([rel, `${rel}.md`])
  const refFull = `project:${pid}/${rel}`
  const dec = (Array.isArray(lp.decisions) ? lp.decisions : []).find((d) => d && (d.ref === refFull || rels.has(d.rel)))
  if (dec) return { kind: 'decision', node: dec }
  const con = (Array.isArray(lp.concepts) ? lp.concepts : []).find((c) => c && (c.ref === refFull || rels.has(c.rel)))
  if (con) return { kind: 'concept', node: con }
  return null
}

async function renderEntry(env, rawRef, ctx) {
  const base = readBase(env)
  const view = { base, ctx }

  // 理论包概览：theory:<pack>（parseRef 不认这种无摘要形态，先按正则接住）。
  const packOnly = /^theory:([a-z0-9][a-z0-9-]*)$/.exec(rawRef)
  if (packOnly) {
    const res = await buildTheory(env, { pack: packOnly[1], noActivity: true })
    // buildTheory({pack}) 返回平铺的 ok({packs, concepts, ...})；带 ref 的理论概念详情才包在 .theory 里。
    const out = res?.theory ?? res ?? {}
    const html = renderTheoryPack(view, out, rawRef)
    const pm = (Array.isArray(out.packs) ? out.packs : []).find((p) => p && p.pack === packOnly[1])
    return { status: 200, title: `理论包 ${pm?.title || packOnly[1]}`, html, copyRef: rawRef }
  }
  if (rawRef.startsWith('theory:')) {
    const okForm = /^theory:[a-z0-9][a-z0-9-]*@sha256:[0-9a-f]{64}\/[^#]+\.md$/.test(rawRef)
    if (!okForm) {
      throw new NetError('E_ARGS', '理论引用要带摘要与包内路径：theory:<包>@sha256:<摘要>/<包内路径>；看整个包请用 theory:<包>', { status: 400 })
    }
  }

  const p = parseRef(rawRef)
  if (!p.ok) {
    throw new NetError('E_ARGS', `条目引用不合法：${safeMessage(p.message ?? '格式不符')}`, { status: 400 })
  }
  if (p.type === 'url') throw new NetError('E_ARGS', '外链没有独立条目页；请在关系列表里直接打开外链', { status: 400 })
  if (p.type === 'legacy') throw new NetError('E_ARGS', '旧式引用（pack/路径）没有独立条目页；请在关系列表里点解析后的条目，或使用 case:/theory: 引用', { status: 400 })

  if (p.type === 'node' && p.kind === 'project') {
    const pid = p.project_id
    // 项目条目页即使 URL 没带 project，页内链接也默认把当前项目带上，保持上下文。
    if (!view.ctx.project) view.ctx = { ...view.ctx, project: pid }
    const sel = resolveSelection(base, { project: pid })
    if (!sel || !sel.current) throw new NetError('E_NOT_FOUND', `项目不存在或未注册：${pid}`, { status: 404 })
    if (!p.rel) {
      const lpRes = loadProjectCached(base, pid, { withReadiness: true })
      if (!lpRes.ok) throw projectLoadError(lpRes.error, pid)
      const lp = lpRes.project
      const html = renderProjectOverview(view, lp, pid)
      return { status: 200, title: `项目 ${lp.project?.name || pid}`, html, copyRef: `project:${pid}` }
    }
    const lpRes = loadProjectCached(base, pid, { withReadiness: false })
    if (!lpRes.ok) throw projectLoadError(lpRes.error, pid)
    const lp = lpRes.project
    const hit = matchProjectNode(lp, pid, p.rel)
    if (hit?.kind === 'decision') {
      return { status: 200, title: `${hit.node.title || '决策'} · 项目决策`, html: renderProjectDecision(view, lp, hit.node, pid), copyRef: hit.node.ref }
    }
    if (hit?.kind === 'concept') {
      return { status: 200, title: `${hit.node.title || hit.node.rel} · 项目概念`, html: renderProjectConcept(view, lp, hit.node, pid), copyRef: hit.node.ref }
    }
    throw new NetError('E_NOT_FOUND', `项目里没有这个条目：${String(p.rel)}（可在项目概览页查看全部概念与决策）`, { status: 404 })
  }

  if (p.type === 'node' && p.kind === 'case') {
    const caseId = p.case_id
    const res = await buildCase(env, { ref: rawRef, noActivity: true })
    const out = res
    const c = out?.case ?? {}
    const lc = loadCaseCached(base, `case:${caseId}`, { includeInferred: true })
    if (!lc || !lc.found) throw new NetError('E_NOT_FOUND', `案例读不出：case:${caseId}`, { status: 404 })
    const html = renderCaseOverview(view, out, lc, rawRef)
    return { status: 200, title: `${c.title || caseId} · 案例`, html, copyRef: `case:${caseId}` }
  }

  if (p.type === 'node' && p.kind === 'theory') {
    const res = await buildTheory(env, { ref: rawRef, full: '1', noActivity: true })
    const out = res?.theory ?? {}
    const html = renderTheoryConcept(view, out, res?.overlay ?? null, rawRef)
    return { status: 200, title: `${out.title || out.rel || '理论概念'} · 理论`, html, copyRef: rawRef }
  }

  if (p.type === 'anchor') {
    if (p.anchor?.type === 'd' && p.kind === 'case') {
      const caseId = p.case_id
      const focusId = p.anchor.text
      const res = await buildCase(env, { ref: rawRef, noActivity: true })
      const out = res
      const c = out?.case ?? {}
      const lc = loadCaseCached(base, `case:${caseId}`, { includeInferred: true })
      if (!lc || !lc.found) throw new NetError('E_NOT_FOUND', `案例读不出：case:${caseId}`, { status: 404 })
      const html = renderCaseFocus(view, out, lc, focusId, rawRef)
      return { status: 200, title: `${c.title || caseId} · 决定 #${focusId}`, html, copyRef: rawRef }
    }
    if (p.anchor?.type === 'a' && (p.kind === 'project' || p.kind === 'case')) {
      if (p.kind === 'project' && !p.rel) {
        throw new NetError('E_ARGS', '项目锚点引用要带概念路径：project:<项目ID>/<概念路径>#aN', { status: 400 })
      }
      const res = await buildAnchor(env, { ref: rawRef, include_inferred: '1', noActivity: true })
      const a = res?.anchor ?? {}
      const html = renderAnchorPage(view, res, rawRef)
      return { status: 200, title: `${a.node_title || '条目'} · 锚点${a.ref ? ` #${String(a.ref).split('#')[1] || ''}` : ''}`, html, copyRef: rawRef }
    }
    throw new NetError('E_ARGS', '这个锚点引用没有独立条目页；支持 project:<项目ID>/<路径>#aN、case:<案例ID>#aN 与 case:<案例ID>#dN', { status: 400 })
  }

  throw new NetError('E_ARGS', '不支持的条目引用', { status: 400 })
}

/**
 * GET/HEAD /okf/entry 的只读处理器。
 * 选项：getLib / getConfig（同 index.js 传给 net 的一组）、withLibrary(ref, fn)（?library= 切库）。
 * 只读：不写任何文件、不记 activity、不调用 buildSearch/buildGraph/buildProject。
 */
export function createEntryHandler(options = {}) {
  const getLib = typeof options.getLib === 'function' ? options.getLib : () => ''
  const getConfig = typeof options.getConfig === 'function' ? options.getConfig : () => ({})
  const withLibrary = typeof options.withLibrary === 'function' ? options.withLibrary : (ref, fn) => fn()
  const env = { getLib, getConfig }

  return async function entryHandler(request) {
    const method = String(request?.method ?? 'GET').toUpperCase()
    let url = null
    try {
      url = new URL(String(request?.url ?? ''), 'http://127.0.0.1')
    } catch {
      url = null
    }
    const themeRaw = url ? String(url.searchParams.get('theme') ?? '').trim() : ''
    const ctx0 = { project: null, library: null, theme: themeRaw === 'dark' || themeRaw === 'light' ? themeRaw : null }
    if (method !== 'GET' && method !== 'HEAD') {
      const body = errorBody(405, '请求方法不支持', '这个地址只支持 GET 与 HEAD 只读请求。', '')
      return htmlResponse(pageShell({ title: '405 · 请求方法不支持', ctx: ctx0, body, isError: true }), 405, { allow: 'GET, HEAD' }, method)
    }
    if (!url) {
      const body = errorBody(400, '请求不合法', '无法解析请求地址。', '')
      return htmlResponse(pageShell({ title: '400 · 请求不合法', ctx: ctx0, body, isError: true }), 400, {}, method)
    }
    const refRaw = String(url.searchParams.get('ref') ?? '').trim()
    const projectParam = String(url.searchParams.get('project') ?? '').trim()
    const libraryParam = String(url.searchParams.get('library') ?? '').trim()
    const ctx = { project: projectParam || null, library: libraryParam || null, theme: ctx0.theme }
    if (!refRaw) {
      const body = errorBody(400, '缺少条目引用', '地址里要带 ref 参数，例如 /okf/entry?ref=case:<案例ID>。', SUPPORTED_HINT)
      return htmlResponse(pageShell({ title: '400 · 缺少条目引用', ctx, body, isError: true }), 400, {}, method)
    }
    if (refRaw.length > 1024) {
      const body = errorBody(400, '引用过长', '条目引用超过 1024 字符上限。', SUPPORTED_HINT)
      return htmlResponse(pageShell({ title: '400 · 引用过长', ctx, body, isError: true }), 400, {}, method)
    }
    try {
      const res = await withLibrary(libraryParam || null, async () => renderEntry(env, refRaw, ctx))
      const title = res.title ? `${res.title} · 蛛网页` : '蛛网页 · 条目'
      const html = pageShell({ title, ctx, body: res.html, copyRef: res.copyRef ?? refRaw })
      return htmlResponse(html, 200, {}, method)
    } catch (e) {
      const er = toErrorResult(e)
      const body = errorBody(er.status, er.title, er.message, er.hint)
      const html = pageShell({ title: `${er.status} · ${er.title}`, ctx, body, isError: true })
      return htmlResponse(html, er.status, {}, method)
    }
  }
}

export default createEntryHandler
