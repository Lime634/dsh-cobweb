// 锚点（`anchors[]` 的 `at` 目标/行界/片段）与锚点引用（`<node>#aN`、`case:<id>#dN`）的校验/解析（P1 §1.3）。
//
// 分工：
//   - `inspectAt` / `inspectAnchor`：检查一个锚点的 `at`（路径越界/不存在 → FAIL；#L 行界 → FAIL；
//     标题/符号找不到 → 只 WARN）与 `implements` 目标语法/解析；
//   - `validateAnchors(list, baseDir, {allowUrl, strict, ctx, allowImplements, rel})` → issue 数组；
//   - `resolveAnchorRef(ref, ctx)` → 解析 theory/case/project 节点与锚点引用（供 influences/implements/overlay/面板）；
//   - `validateAnchorRef(ref, ctx, {target, strict})` → 把解析结果映射成对应目标语境的 issue 数组。
//
// 基准（P1 §1.3）：项目概念锚点 = 项目根；新式 case.md = 案例根；旧案例 sidecar = 所在包目录。
// 只读：不抓 URL、不改任何文件。

import fs from 'node:fs'
import path from 'node:path'

import {
  parseRef,
  isPlainObject,
  isUrlRef,
  legacyCaseEntries,
  caseFileVersion,
  snapshotFingerprint,
  projectStateDigest,
  packDigest,
  isCobwebRel,
  isPackName,
  isDigest,
} from './ids.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'

export const ANCHOR_KINDS = ['method', 'function', 'algorithm', 'tool', 'snippet', 'prompt', 'format', 'spec', 'other']
// 这些 kind 必须带 fragment（P1 §1.3）；其余可省（整文件）。
export const REQUIRED_FRAGMENT_KINDS = ['method', 'function', 'algorithm', 'tool', 'snippet']

const E = (code, pathValue, message) => ({ level: String(code).startsWith('W_') ? 'WARN' : 'FAIL', code, path: pathValue, message })
const isAbsLike = (p) => p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p)

// ── 安全路径（不跟符号链接、不逃出基准） ──────────────────────────────

function safeResolveUnder(baseDir, rel, { allowDir = false } = {}) {
  const base = path.resolve(String(baseDir ?? ''))
  if (!baseDir || typeof baseDir !== 'string') return { ok: false, message: '基准目录为空' }
  let p = String(rel ?? '').trim()
  if (!p) return { ok: false, message: '路径为空' }
  if (p.includes('\\')) return { ok: false, message: `路径不能含反斜杠：'${p}'` }
  if (isAbsLike(p)) return { ok: false, message: `不允许绝对路径：'${p}'` }
  const segs = []
  for (const s of p.split('/')) {
    if (s === '' || s === '.') continue
    if (s === '..') return { ok: false, message: `不允许 ..：'${p}'` }
    segs.push(s)
  }
  if (!segs.length) return { ok: false, message: '路径为空' }
  let cur = base
  for (let i = 0; i < segs.length; i++) {
    cur = path.join(cur, segs[i])
    let st
    try {
      st = fs.lstatSync(cur)
    } catch {
      return { ok: false, message: `目标不存在：'${p}'` }
    }
    if (st.isSymbolicLink()) return { ok: false, message: `不跟符号链接：'${p}'` }
    if (i < segs.length - 1) {
      if (!st.isDirectory()) return { ok: false, message: `路径中段不是目录：'${p}'` }
    } else if (allowDir) {
      if (!st.isDirectory() && !st.isFile()) return { ok: false, message: `目标不是普通文件/目录：'${p}'` }
    } else if (!st.isFile()) {
      return { ok: false, message: `目标不是普通文件：'${p}'` }
    }
  }
  const relCheck = path.relative(base, cur)
  if (relCheck === '' || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    return { ok: false, message: `路径越出基准目录：'${p}'` }
  }
  return { ok: true, abs: cur, rel: segs.join('/') }
}

// 行数：按 /\r?\n/ 切分并去掉末尾换行产生的空段（P1 §1.3）。
export function textLines(text) {
  const s = String(text ?? '')
  if (s === '') return []
  const lines = s.split(/\r?\n/)
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}

function parseLineFragment(frag) {
  // 以 L+数字 开头（或单独的 L）视为行界片段；格式不合法 → E_ANCHOR_RANGE（不是标题查找）。
  if (!/^L(?:\d|$)/.test(frag)) return { lineLike: false }
  const m = /^L([1-9]\d*)(?:-L([1-9]\d*))?$/.exec(frag)
  if (!m) return { lineLike: true, error: `行界片段格式非法：'#${frag}'（需 #La 或 #La-Lb，1-based、不补零）` }
  const from = Number(m[1])
  const to = m[2] ? Number(m[2]) : from
  if (to < from) return { lineLike: true, error: `行界片段起点大于终点：'#${frag}'` }
  return { lineLike: true, range: { from, to } }
}

const isMarkdownFile = (p) => /\.md(?:\.txt)?$/i.test(p)
const stripWs = (s) => String(s ?? '').replace(/\s+/g, '')

function headingRe() {
  return /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/
}

// 找标题：返回 {index0, level, text} 或 null。fragment 可带前导 #。
function findHeading(lines, fragment) {
  const raw = String(fragment ?? '').trim()
  const forms = new Set([raw, raw.replace(/^#+\s*/, '').trim()])
  for (let i = 0; i < lines.length; i++) {
    const m = headingRe().exec(lines[i])
    if (!m) continue
    const heading = m[2].trim()
    if (forms.has(heading)) return { index0: i, level: m[1].length, text: heading }
  }
  return null
}

// 标题区段（P4 §2.2 section 语义）：从该标题行到下一个同级/更高级标题之前（1-based 闭区间）。
function headingSection(lines, heading) {
  let to = lines.length
  for (let j = heading.index0 + 1; j < lines.length; j++) {
    const m = headingRe().exec(lines[j])
    if (m && m[1].length <= heading.level) {
      to = j // 下一个标题的 1-based 行号 = j；前一行的 1-based 行号 = j
      break
    }
  }
  return { from: heading.index0 + 1, to }
}

function hasWordBoundary(text, symbol) {
  const esc = String(symbol).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  try {
    return new RegExp(`(?<![A-Za-z0-9_$])${esc}(?![A-Za-z0-9_$])`).test(text)
  } catch {
    return text.includes(symbol)
  }
}

/**
 * 检查一个 `at` 值（`<相对路径>[#<fragment>]` 或允许时的 URL）。
 * 返回 { ok, issues, isUrl, url, path, abs, text, lines, fragment, fragmentKind, line, rangeText,
 *        targetFound, fragmentFound, headingFound, symbolFound }。
 * - 目标不存在/越界/符号链接/不允许 URL → E_ANCHOR_TARGET (FAIL)
 * - #L 行界非法/越界 → E_ANCHOR_RANGE (FAIL)
 * - 标题/符号找不到 → W_ANCHOR_FRAGMENT_NOT_FOUND (WARN)，rangeText 回退整文件
 */
export function inspectAt(at, baseDir, { allowUrl = false, path: issuePath = 'at' } = {}) {
  const issues = []
  const raw = typeof at === 'string' ? at.trim() : ''
  const result = {
    ok: false,
    issues,
    at: raw,
    isUrl: false,
    url: null,
    path: null,
    abs: null,
    text: null,
    lines: [],
    fragment: '',
    fragmentKind: 'none',
    line: null,
    rangeText: null,
    targetFound: false,
    fragmentFound: null,
    headingFound: null,
    symbolFound: null,
  }
  if (!raw) {
    issues.push(E('E_ANCHOR_TARGET', issuePath, 'at 为空'))
    return result
  }
  if (isUrlRef(raw)) {
    result.isUrl = true
    result.url = raw
    if (!allowUrl) {
      issues.push(E('E_ANCHOR_TARGET', issuePath, 'URL 锚点只允许出现在 linked 快照的 case.md 与旧案例 sidecar；项目概念/copied 快照不允许'))
      return result
    }
    // 只存不抓、不校验可达。
    result.ok = true
    result.targetFound = true
    result.fragmentFound = true
    return result
  }
  const hash = raw.indexOf('#')
  const relPath = hash < 0 ? raw : raw.slice(0, hash)
  const fragment = hash < 0 ? '' : raw.slice(hash + 1)
  result.fragment = fragment
  const target = safeResolveUnder(baseDir, relPath)
  if (!target.ok) {
    issues.push(E('E_ANCHOR_TARGET', issuePath, `at 目标非法：${target.message}`))
    return result
  }
  result.path = target.rel
  result.abs = target.abs
  result.targetFound = true
  let text
  try {
    text = fs.readFileSync(target.abs, 'utf8')
  } catch (e) {
    issues.push(E('E_ANCHOR_TARGET', issuePath, `读不到 at 目标 ${target.rel}：${e?.message ?? e}`))
    result.targetFound = false
    return result
  }
  result.text = text
  const lines = textLines(text)
  result.lines = lines
  result.rangeText = text

  if (!fragment) {
    result.fragmentKind = 'none'
    result.fragmentFound = true
    result.ok = true
    return result
  }

  const lf = parseLineFragment(fragment)
  if (lf.lineLike) {
    result.fragmentKind = 'range'
    if (lf.error) {
      result.fragmentFound = false
      issues.push(E('E_ANCHOR_RANGE', issuePath, lf.error))
      return result
    }
    const { from, to } = lf.range
    if (from < 1 || to < from || to > lines.length) {
      result.fragmentFound = false
      result.line = { from, to }
      issues.push(E('E_ANCHOR_RANGE', issuePath, `行界 #${fragment} 越界：文件共 ${lines.length} 行（1 ≤ a ≤ b ≤ 行数）`))
      return result
    }
    result.line = { from, to }
    result.rangeText = lines.slice(from - 1, to).join('\n')
    result.fragmentFound = true
    result.ok = true
    return result
  }

  // 标题 / 符号文本片段
  result.fragmentKind = 'text'
  if (isMarkdownFile(target.rel)) {
    const heading = findHeading(lines, fragment)
    if (heading) {
      const sec = headingSection(lines, heading)
      result.headingFound = true
      result.fragmentFound = true
      result.line = sec
      result.rangeText = lines.slice(sec.from - 1, sec.to).join('\n')
      result.ok = true
      return result
    }
    // 标题精确匹配不到 → 去空白后字面查整篇
    if (stripWs(fragment) && stripWs(text).includes(stripWs(fragment))) {
      result.headingFound = false
      result.fragmentFound = true
      result.ok = true
      return result
    }
    result.headingFound = false
    result.fragmentFound = false
    issues.push(E('W_ANCHOR_FRAGMENT_NOT_FOUND', issuePath, `标题/片段在 ${target.rel} 里找不到：'${fragment}'（不阻断）`))
    result.ok = true // 只有 WARN
    return result
  }

  // 代码/其它文件：按词边界查字面
  const found = hasWordBoundary(text, fragment)
  result.symbolFound = found
  if (found) {
    result.fragmentFound = true
    const esc = fragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    let lineNo = null
    try {
      const re = new RegExp(`(?<![A-Za-z0-9_$])${esc}(?![A-Za-z0-9_$])`)
      for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) {
          lineNo = i + 1
          break
        }
      }
    } catch {
      /* 保持 line=null */
    }
    if (lineNo) {
      // 符号命中：line 仍是命中行（校验/报告用）；rangeText 取命中行附近的窗口，
      // 供 anchor/切片显示，避免 2000 字上限只截到文件头、看不到命中符号。
      const before = 6
      const after = 24
      const rFrom = Math.max(1, lineNo - before)
      const rTo = Math.min(lines.length, lineNo + after)
      result.line = { from: lineNo, to: lineNo }
      result.rangeLine = { from: rFrom, to: rTo }
      result.rangeText = lines.slice(rFrom - 1, rTo).join('\n')
    }
    result.ok = true
    return result
  }
  result.fragmentFound = false
  issues.push(E('W_ANCHOR_FRAGMENT_NOT_FOUND', issuePath, `符号在 ${target.rel} 里找不到（按词边界）：'${fragment}'（不阻断）`))
  result.ok = true
  return result
}

/**
 * implements 目标语法（只允许出现在项目概念锚点；P1 §1.1）：
 *   case:<id>#aN | case:<id>#dN | project:<pid>/<rel>#aN | theory:<pack>@<digest>/<rel>
 * 裸 case:/project:、project:<pid>#aN、theory 带锚点、URL/legacy、artifact:/decision: 都拒绝（E_NODE_ID）。
 */
export function parseImplementsTarget(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  const fail = (message) => ({ ok: false, code: 'E_NODE_ID', message: `implements 目标非法：${message}`, ref: raw })
  if (!raw) return fail('为空')
  const p = parseRef(raw)
  if (!p.ok) return fail(p.message)
  if (p.type === 'url' || p.type === 'legacy') return fail('只接受 case:<id>#aN|#dN、project:<pid>/<rel>#aN、theory:<pack>@<digest>/<rel>')
  if (p.type === 'node') {
    if (p.kind === 'theory') return { ok: true, form: 'theory', ...p, ref: raw }
    if (p.kind === 'case') return fail('case 目标必须带 #aN 或 #dN（裸 case: 不允许）')
    return fail('project 目标必须形如 project:<pid>/<rel>#aN（裸 project: 或缺锚点都不允许）')
  }
  // anchor
  if (p.kind === 'case') return { ok: true, form: p.anchor.type === 'd' ? 'case_decision' : 'case_anchor', ...p, ref: raw }
  if (p.kind === 'project') {
    if (p.anchor.type !== 'a') return fail('#dN 只属于 case 决定')
    if (!p.rel) return fail('project 目标必须形如 project:<pid>/<rel>#aN（裸 project:<pid>#aN 不允许）')
    return { ok: true, form: 'project_anchor', ...p, ref: raw }
  }
  return fail('theory 节点不支持锚点')
}

/**
 * 检查单个锚点对象（不检查数组形状/id 连续/kind 枚举——那些在 validateAnchors 里）。
 * 返回 { ok, issues, targetFound, fragmentFound, resolved, url, path, abs, line, implements }。
 */
export function inspectAnchor(anchor, baseDir, opts = {}) {
  const { allowUrl = false, allowImplements = true, ctx = null, strict = false, path: loc = 'anchors' } = opts
  const a = isPlainObject(anchor) ? anchor : {}
  const issues = []
  const out = {
    ok: true,
    issues,
    targetFound: false,
    fragmentFound: null,
    resolved: false,
    url: null,
    path: null,
    abs: null,
    line: null,
    implements: null,
    at: typeof a.at === 'string' ? a.at.trim() : '',
  }
  if (typeof a.at !== 'string' || !a.at.trim()) {
    issues.push(E('E_ANCHOR_SHAPE', loc, '锚点缺少 at'))
    out.ok = false
    return out
  }
  const insp = inspectAt(a.at, baseDir, { allowUrl, path: `${loc}.at` })
  issues.push(...insp.issues)
  out.targetFound = insp.targetFound
  out.fragmentFound = insp.fragmentFound
  out.url = insp.url
  out.path = insp.path
  out.abs = insp.abs
  out.line = insp.line
  out.resolved = insp.targetFound && !insp.issues.some((i) => i.level === 'FAIL')
  out.at = insp.at

  if (a.implements != null) {
    const implPath = `${loc}.implements`
    if (!allowImplements) {
      // 案例锚点上的 implements：记 W_FIELD_NOT_APPLICABLE 并忽略（P1 §1.1 / P4 §2.5）。
      issues.push(E('W_FIELD_NOT_APPLICABLE', implPath, 'implements 只适用于项目概念锚点；案例锚点上的 implements 已忽略'))
      out.implements = { ok: false, ignored: true }
    } else {
      const parsed = parseImplementsTarget(a.implements)
      if (!parsed.ok) {
        issues.push(E('E_NODE_ID', implPath, parsed.message))
        out.implements = { ok: false, syntax: false }
      } else if (!ctx) {
        out.implements = { ok: true, syntax: true, resolved: null }
      } else {
        const res = resolveAnchorRef(a.implements, ctx)
        // 旧包版本：允许；缺 rel/类型错只 WARN（不算已知目标缺失的 FAIL）。
        if (res.stale) {
          issues.push(E('W_THEORY_VERSION_STALE', implPath, `依据包版本已变（implements 引用 pin ${String(res.digest).slice(0, 19)}…；当前 ${String(res.current_digest).slice(0, 19)}…）`))
        }
        if (res.resolved && (!res.stale || res.target_found)) {
          out.implements = { ok: true, syntax: true, resolved: true }
        } else if (res.resolved && res.stale && !res.target_found) {
          issues.push(E('W_IMPLEMENTS_UNRESOLVED', implPath, `implements 目标在当前包版本中找不到：${a.implements}`))
          out.implements = { ok: false, syntax: true, resolved: false }
        } else {
          const knownMissing = ['missing_rel', 'wrong_type', 'missing_anchor', 'missing_decision', 'missing_concept'].includes(res.reason)
          if (knownMissing && strict) {
            issues.push(E('E_IMPLEMENTS_TARGET', implPath, `implements 目标缺节点/锚点：${a.implements}（${res.reason}）`))
          } else {
            issues.push(E('W_IMPLEMENTS_UNRESOLVED', implPath, `implements 目标本机不可解析：${a.implements}（${res.reason ?? 'unresolved'}）`))
          }
          out.implements = { ok: false, syntax: true, resolved: false }
        }
      }
    }
  }
  out.ok = !issues.some((i) => i.level === 'FAIL')
  return out
}

/**
 * 校验 anchors 数组（P1 §1.3）：
 *   - 非数组/项非对象/缺字段/id 不连续/kind 缺失 → E_ANCHOR_SHAPE；
 *   - kind 不在枚举 → E_ANCHOR_KIND；
 *   - at 目标/行界/URL 限制 → E_ANCHOR_TARGET / E_ANCHOR_RANGE；
 *   - 标题/符号找不到 → W_ANCHOR_FRAGMENT_NOT_FOUND（只 WARN）；
 *   - method/function/algorithm/tool/snippet 必须带 fragment（URL 除外）；
 *   - implements：语法错 E_NODE_ID；仅项目锚点允许（allowImplements=false 时 W_FIELD_NOT_APPLICABLE 并忽略）；
 *     给了 ctx 才解析目标：写 strict 已知目标缺失 → E_IMPLEMENTS_TARGET，未知/检查 → W_IMPLEMENTS_UNRESOLVED。
 * 返回 issue 数组 [{level, code, path, message}]。
 */
export function validateAnchors(anchors, baseDir, opts = {}) {
  const { allowUrl = false, allowImplements = true, ctx = null, strict = false, rel = null, path: basePath = 'anchors' } = opts
  const issues = []
  const fail = (code, p, message) => issues.push(E(code, p, message))
  if (!Array.isArray(anchors)) {
    fail('E_ANCHOR_SHAPE', rel ?? basePath, 'anchors 必须是数组')
    return issues
  }
  if (anchors.length > 0 && (!baseDir || typeof baseDir !== 'string')) {
    fail('E_ANCHOR_TARGET', rel ?? basePath, '缺少锚点基准目录，无法校验 at 目标')
  }
  anchors.forEach((a, i) => {
    const loc = rel ?? `${basePath}[${i}]`
    if (!isPlainObject(a)) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}] 不是对象`)
      return
    }
    const expectedId = `a${i + 1}`
    if (typeof a.id !== 'string' || a.id !== expectedId) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}].id 必须等于 ${expectedId}（位置连续、1-based、不重复），实际是 '${a.id}'`)
    }
    if (typeof a.at !== 'string' || !a.at.trim()) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}] 缺少 at`)
      return
    }
    if (!ANCHOR_KINDS.includes(a.kind)) {
      fail('E_ANCHOR_KIND', loc, `anchors[${i}].kind 非法：'${a.kind}'（${ANCHOR_KINDS.join(' / ')}）`)
    }
    if (a.note != null && (typeof a.note !== 'string' || /[\r\n]/.test(a.note))) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}].note 必须是单行字符串`)
    }
    if (a.from != null && (typeof a.from !== 'string' || /[\r\n]/.test(a.from))) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}].from 必须是单行字符串`)
    }
    if (a.implements != null && typeof a.implements !== 'string') {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}].implements 必须是字符串`)
    }
    const at = a.at.trim()
    const hasFragment = at.includes('#')
    if (REQUIRED_FRAGMENT_KINDS.includes(a.kind) && !hasFragment && !isUrlRef(at)) {
      fail('E_ANCHOR_SHAPE', loc, `anchors[${i}].kind=${a.kind} 必须带 #fragment（如 #L1-L5 或 #符号名）`)
    }
    const insp = inspectAnchor({ ...a, implements: typeof a.implements === 'string' ? a.implements : null }, baseDir, {
      allowUrl,
      allowImplements,
      ctx,
      strict,
      path: loc,
    })
    issues.push(...insp.issues)
  })
  return issues
}

// ── 引用解析（节点 / 锚点） ───────────────────────────────────────────

function readJsonSafe(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function parseFrontmatterFile(file) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return { ok: false, error: 'read' }
  }
  const { frontmatter, body, hasFrontmatter } = splitDocument(text)
  if (!hasFrontmatter) return { ok: false, error: 'no_frontmatter', text, body }
  try {
    const meta = parseYaml(frontmatter)
    if (!isPlainObject(meta)) return { ok: false, error: 'bad_frontmatter', text, body }
    return { ok: true, meta, body, text }
  } catch (e) {
    return { ok: false, error: 'bad_frontmatter', message: String(e?.message ?? e), text, body }
  }
}

function sidecarFor(ctx) {
  // 显式给了 annotations（含 null=明确没有）就不读盘；未给才按 libraryDir 读 sidecar。
  if (ctx && Object.prototype.hasOwnProperty.call(ctx, 'annotations') && ctx.annotations !== undefined) {
    const a = ctx.annotations
    if (!a || typeof a !== 'object') return null
    return a.cases ? a : a.annotations ?? null
  }
  const lib = ctx?.libraryDir ?? ctx?.lib ?? ''
  if (!lib) return null
  return readJsonSafe(path.join(path.resolve(lib), 'cases', 'annotations.json'))
}

function annotationsCase(sidecar, caseId, legacyRef) {
  if (!sidecar || !Array.isArray(sidecar.cases)) return null
  return (
    sidecar.cases.find(
      (c) =>
        isPlainObject(c) &&
        ((legacyRef && c.case_ref === legacyRef) ||
          (caseId && (c.case_id === caseId || c.ref === `case:${caseId}`))),
    ) ?? null
  )
}

function unwrapRegistry(r) {
  if (r && isPlainObject(r) && isPlainObject(r.registry) && (Array.isArray(r.registry.projects) || Array.isArray(r.registry.cases))) return r.registry
  return r
}

function normalizeRegistryArg(ctx) {
  let projectsRegistry = unwrapRegistry(ctx?.projectsRegistry ?? ctx?.projectRegistry ?? null)
  let casesRegistry = unwrapRegistry(ctx?.casesRegistry ?? ctx?.caseRegistry ?? null)
  const reg = unwrapRegistry(ctx?.registry)
  if (reg && typeof reg === 'object') {
    if (Array.isArray(reg)) {
      if (reg.some((e) => isPlainObject(e) && ('project_id' in e || 'roots' in e))) projectsRegistry ??= { projects: reg }
      else casesRegistry ??= { cases: reg }
    } else {
      if (Array.isArray(reg.projects)) projectsRegistry ??= reg
      if (Array.isArray(reg.cases)) casesRegistry ??= reg
    }
  }
  return { projectsRegistry, casesRegistry }
}

function inLibCaseIds(libraryDir) {
  const ids = new Set()
  if (!libraryDir) return ids
  try {
    for (const d of fs.readdirSync(path.join(path.resolve(libraryDir), 'cases'), { withFileTypes: true })) {
      if (!d.name.startsWith('.') && d.isDirectory() && /^c-[0-9a-f]{10}$/.test(d.name)) ids.add(d.name)
    }
  } catch {
    /* 库不存在就是空集 */
  }
  return ids
}

function caseMetaFor(caseId, ctx) {
  // 返回 { case_id, source, file, dir, legacy_ref, pack, meta, anchors, decisions, version, title } 或 null。
  const provided = []
  if (ctx?.case && isPlainObject(ctx.case)) provided.push(ctx.case)
  const ctxCases = Array.isArray(ctx?.cases) ? ctx.cases : Array.isArray(ctx?.cases?.cases) ? ctx.cases.cases : Array.isArray(ctx?.discovered?.cases) ? ctx.discovered.cases : null
  if (ctx?.cases instanceof Map) {
    if (ctx.cases.has(caseId)) provided.push(ctx.cases.get(caseId))
  } else if (ctxCases) {
    for (const c of ctxCases) if (isPlainObject(c) && (c.case_id === caseId || c.id === caseId || c.ref === `case:${caseId}`)) provided.push(c)
  }
  let loaded = null
  if (!provided.length && typeof ctx?.loadCase === 'function') {
    try {
      const r = ctx.loadCase(caseId)
      if (r && typeof r.then !== 'function') loaded = r
    } catch {
      loaded = null
    }
  }
  if (loaded && !isPlainObject(loaded)) loaded = null

  const lib = ctx?.libraryDir ?? ctx?.lib ?? ctx?.library ?? ''
  const libAbs = lib ? path.resolve(lib) : ''

  // 从库内/registry/旧案例找出文件位置
  let rec = null
  if (provided.length || loaded) {
    const p = provided[0] ?? loaded
    const pid = p.case_id ?? p.id
    if (pid === caseId || p.ref === `case:${caseId}`) {
      rec = {
        case_id: caseId,
        source:
          p.source_kind ??
          (typeof p.source === 'string' ? p.source : null) ??
          (p.legacy_ref ? 'legacy' : p.dir && libAbs && p.dir.startsWith(path.join(libAbs, 'cases')) ? 'in-lib' : 'external'),
        file: p.file ?? null,
        dir: p.dir ?? p.root ?? (p.file ? path.dirname(p.file) : null),
        legacy_ref: p.legacy_ref ?? null,
        meta: isPlainObject(p.meta) ? p.meta : null,
        anchors: Array.isArray(p.anchors) ? p.anchors : null,
        decisions: Array.isArray(p.decisions) ? p.decisions : null,
        version: p.version ?? null,
        title: p.title ?? null,
        loaded: true,
      }
    }
  }
  if (!rec && libAbs) {
    const inLibFile = path.join(libAbs, 'cases', caseId, 'case.md')
    if (fs.existsSync(inLibFile)) {
      rec = { case_id: caseId, source: 'in-lib', file: inLibFile, dir: path.dirname(inLibFile), legacy_ref: null }
    }
    if (!rec) {
      const entries = legacyCaseEntries(libAbs, { reserved: [...inLibCaseIds(libAbs)] })
      const e = entries.find((x) => x.case_id === caseId)
      if (e) rec = { case_id: caseId, source: 'legacy', file: e.file, dir: e.dir, legacy_ref: e.legacy_ref, pack: e.pack }
    }
  }
  if (!rec) {
    // registry 外部案例：不依赖 libraryDir（外部根自带 case.md）。
    const { casesRegistry } = normalizeRegistryArg(ctx)
    if (casesRegistry && Array.isArray(casesRegistry.cases)) {
      const e = casesRegistry.cases.find((c) => isPlainObject(c) && c.case_id === caseId && c.root)
      if (e) {
        const f = path.join(path.resolve(e.root), 'case.md')
        if (fs.existsSync(f)) rec = { case_id: caseId, source: 'external', file: f, dir: path.resolve(e.root), legacy_ref: null }
      }
    }
  }
  if (!rec) {
    // 直接给了 file 但没 case_id 的 ctx.case
    const p = provided[0] ?? loaded
    if (p && p.file && path.basename(p.file) === 'case.md') {
      rec = { case_id: caseId, source: p.source ?? 'external', file: p.file, dir: p.dir ?? path.dirname(p.file), legacy_ref: p.legacy_ref ?? null }
    }
  }
  if (!rec || !rec.file) return null

  let meta = rec.meta
  if (!meta) {
    const parsed = parseFrontmatterFile(rec.file)
    if (!parsed.ok) return { case_id: caseId, source: rec.source, file: rec.file, dir: rec.dir, legacy_ref: rec.legacy_ref ?? null, broken: true }
    meta = parsed.meta
  }
  const dir = rec.dir ?? path.dirname(rec.file)
  let anchors = rec.anchors
  if (!Array.isArray(anchors)) {
    const declared = Array.isArray(meta.anchors) ? meta.anchors : null
    if (declared) anchors = declared
    else if (rec.source === 'legacy') {
      const side = annotationsCase(sidecarFor(ctx), caseId, rec.legacy_ref)
      anchors = Array.isArray(side?.anchors) ? side.anchors : []
    } else anchors = []
  }
  const decisions = Array.isArray(rec.decisions) ? rec.decisions : (Array.isArray(meta.decisions) ? meta.decisions : [])
  let version = rec.version
  if (!version) {
    if (rec.source === 'legacy' || (rec.legacy_ref && !meta.snapshot)) {
      version = caseFileVersion(rec.file)
    } else {
      const fp = isDigest(meta.snapshot?.fingerprint) ? meta.snapshot.fingerprint : snapshotFingerprint(dir)
      version = fp ? `snapshot:${fp}` : null
    }
  }
  return {
    case_id: caseId,
    source: rec.source,
    file: rec.file,
    dir,
    legacy_ref: rec.legacy_ref ?? null,
    pack: rec.pack ?? (rec.legacy_ref ? rec.legacy_ref.split('/')[0] : null),
    meta,
    anchors,
    decisions,
    version,
    title: String(meta.title ?? rec.title ?? '').trim(),
  }
}

function projectRootsFor(pid, ctx) {
  const roots = []
  const addRoot = (r) => {
    if (typeof r === 'string' && r.trim() && !roots.includes(r)) roots.push(r)
  }
  let registered = false
  const ctxPid = ctx?.project_id ?? ctx?.projectId ?? null
  if (ctx?.project && isPlainObject(ctx.project)) {
    const p = ctx.project
    if ((p.project_id ?? p.id) === pid) {
      registered = true
      addRoot(p.root)
    }
  }
  if (ctxPid === pid) {
    registered = true
    addRoot(ctx.projectRoot)
    addRoot(ctx.root)
  } else if (ctxPid == null && (ctx?.projectRoot || ctx?.root)) {
    // 当前项目根（未显式给 project_id 时作为候选；由 basis.project_id 校验归属，不匹配只会得到 basis_invalid）。
    addRoot(ctx.projectRoot)
    addRoot(ctx.root)
  }
  const { projectsRegistry } = normalizeRegistryArg(ctx)
  const list = Array.isArray(ctx?.projects) ? ctx.projects : (projectsRegistry?.projects ?? null)
  if (Array.isArray(list)) {
    for (const p of list) {
      if (!isPlainObject(p) || p.project_id !== pid) continue
      registered = true
      for (const r of Array.isArray(p.roots) ? p.roots : [p.root]) addRoot(r)
    }
  }
  return { roots, registered }
}

// 项目的知识网目录：由 ctx.webDir 传入（buildResolveCtx/调用方），缺省 'cobweb'。
// 相对路径按项目根解析；绝对路径原样使用（与 web.js/readBasis 的约定一致）。
function webDirOf(ctx) {
  const w = ctx && typeof ctx.webDir === 'string' ? ctx.webDir.trim() : ''
  return w || 'cobweb'
}

function webPathFor(root, ctx) {
  const w = webDirOf(ctx)
  return path.isAbsolute(w) ? path.normalize(w) : path.join(path.resolve(String(root ?? '')), w)
}

function projectTargetFor(pid, ctx) {
  const { roots, registered } = projectRootsFor(pid, ctx)
  if (!roots.length) {
    return { kind: 'project', project_id: pid, resolved: false, target_found: false, reason: registered ? 'missing_root' : 'unregistered', registered }
  }
  let sawMissingRoot = false
  let sawBasisInvalid = false
  for (const root of roots) {
    let st
    try {
      st = fs.statSync(root)
    } catch {
      sawMissingRoot = true
      continue
    }
    if (!st.isDirectory()) {
      sawMissingRoot = true
      continue
    }
    const webDir = webDirOf(ctx)
    const web = webPathFor(root, ctx)
    const basisFile = path.join(web, 'basis.json')
    let basis
    try {
      basis = JSON.parse(fs.readFileSync(basisFile, 'utf8'))
    } catch {
      sawBasisInvalid = true
      continue
    }
    if (!isPlainObject(basis) || basis.project_id !== pid) {
      sawBasisInvalid = true
      continue
    }
    return {
      kind: 'project',
      project_id: pid,
      root,
      webDir,
      basis,
      name: String(basis.name ?? ''),
      registered: true,
      resolved: true,
    }
  }
  return {
    kind: 'project',
    project_id: pid,
    root: null,
    resolved: false,
    target_found: false,
    registered,
    reason: sawBasisInvalid ? 'basis_invalid' : sawMissingRoot ? 'missing_root' : 'unregistered',
  }
}

function currentTheoryDigest(pack, packDir, ctx) {
  if (typeof ctx?.packDigest === 'function') {
    try {
      return ctx.packDigest(pack)
    } catch {
      return null
    }
  }
  if (ctx?.digests instanceof Map && ctx.digests.has(packDir)) return ctx.digests.get(packDir)
  if (ctx?.digests instanceof Map && ctx.digests.has(pack)) return ctx.digests.get(pack)
  if (ctx?.digests && typeof ctx.digests === 'object' && !(ctx.digests instanceof Map)) {
    if (packDir in ctx.digests) return ctx.digests[packDir]
    if (pack in ctx.digests) return ctx.digests[pack]
  }
  return packDigest(packDir)
}

function resolveTheory(parsed, ctx) {
  const { pack, digest, rel } = parsed
  const lib = ctx?.libraryDir ?? ctx?.lib ?? ctx?.library ?? ''
  const base = {
    kind: 'theory',
    pack,
    digest,
    rel,
    title: null,
    resolved: false,
    target_found: false,
    pack_found: false,
    rel_found: false,
    type_ok: false,
    stale: false,
    current_digest: null,
    file: null,
    meta: null,
  }
  if (!lib || !isPackName(pack)) return { ...base, reason: 'missing_pack' }
  const packDir = path.join(path.resolve(lib), 'packs', pack)
  let st
  try {
    st = fs.statSync(packDir)
  } catch {
    return { ...base, reason: 'missing_pack' }
  }
  if (!st.isDirectory()) return { ...base, reason: 'missing_pack' }
  base.pack_found = true
  const cur = currentTheoryDigest(pack, packDir, ctx)
  base.current_digest = cur
  base.stale = Boolean(cur && cur !== digest)
  const safe = safeResolveUnder(packDir, rel)
  let meta = null
  if (safe.ok) {
    base.rel_found = true
    base.file = safe.abs
    const parsedFile = parseFrontmatterFile(safe.abs)
    if (parsedFile.ok) {
      meta = parsedFile.meta
      base.meta = meta
      base.title = String(meta.title ?? '').trim() || rel
      const type = String(meta.type ?? '').trim()
      base.type_ok = Boolean(type) && type !== 'Case' && type !== 'Blueprint'
    }
  }
  base.target_found = base.rel_found && base.type_ok
  // 异 digest：按 P1 允许（旧 pin 保留），只要包在；rel 缺失仍记 reason 供 show 提示。
  base.resolved = base.pack_found && (base.stale || base.target_found)
  base.reason = !base.pack_found ? 'missing_pack' : !base.rel_found ? 'missing_rel' : !base.type_ok ? 'wrong_type' : null
  return base
}

function resolveCaseTarget(parsed, ctx) {
  const cid = parsed.case_id
  const base = {
    kind: 'case',
    case_id: cid,
    title: null,
    version: null,
    resolved: false,
    target_found: false,
    anchor_found: null,
    file: null,
    dir: null,
    legacy_ref: null,
    pack: null,
    meta: null,
    anchors: null,
    decisions: null,
    anchor_data: null,
    decision: null,
    stale: false,
  }
  const rec = caseMetaFor(cid, ctx)
  if (!rec) return { ...base, reason: 'missing_case' }
  if (rec.broken) return { ...base, reason: 'missing_case' }
  base.meta = rec.meta
  base.title = rec.title
  base.version = rec.version
  base.file = rec.file
  base.dir = rec.dir
  base.legacy_ref = rec.legacy_ref
  base.pack = rec.pack
  base.anchors = rec.anchors
  base.decisions = rec.decisions
  base.target_found = true
  if (parsed.type === 'anchor') {
    if (parsed.anchor.type === 'a') {
      const n = parsed.anchor.n
      if (n <= rec.anchors.length) {
        base.anchor_data = rec.anchors[n - 1] ?? null
        base.anchor_found = true
      } else {
        base.anchor_found = false
        return { ...base, resolved: false, reason: 'missing_anchor' }
      }
    } else {
      const n = parsed.anchor.n
      if (n <= rec.decisions.length) {
        base.decision = rec.decisions[n - 1] ?? null
        base.anchor_data = base.decision
        base.anchor_found = true
      } else {
        base.anchor_found = false
        return { ...base, resolved: false, reason: 'missing_decision' }
      }
    }
  }
  base.resolved = true
  return base
}

function resolveProjectTarget(parsed, ctx) {
  const pid = parsed.project_id
  const base = {
    kind: 'project',
    project_id: pid,
    rel: parsed.rel ?? null,
    title: null,
    version: null,
    resolved: false,
    target_found: false,
    anchor_found: null,
    file: null,
    meta: null,
    anchors: null,
    anchor_data: null,
    stale: false,
  }
  const p = projectTargetFor(pid, ctx)
  const webDir = webDirOf(ctx)
  if (!p.resolved) return { ...base, webDir, reason: p.reason, registered: p.registered }
  base.title = p.name
  base.root = p.root
  base.webDir = webDir
  base.basis = p.basis
  const stateDigest = projectStateDigest(p.root, { webDir })
  base.version = stateDigest ? `cobweb:${stateDigest}` : null
  if (!parsed.rel) {
    base.target_found = true
    base.resolved = true
    return base
  }
  const web = webPathFor(p.root, ctx)
  if (!isCobwebRel(parsed.rel)) return { ...base, reason: 'missing_concept' }
  const safe = safeResolveUnder(web, parsed.rel)
  if (!safe.ok) return { ...base, reason: 'missing_concept' }
  base.file = safe.abs
  const parsedFile = parseFrontmatterFile(safe.abs)
  if (!parsedFile.ok) return { ...base, reason: 'missing_concept' }
  base.meta = parsedFile.meta
  base.target_found = true
  base.title = String(parsedFile.meta.title ?? '').trim() || parsed.rel
  base.anchors = Array.isArray(parsedFile.meta.anchors) ? parsedFile.meta.anchors : []
  if (parsed.type === 'anchor') {
    const n = parsed.anchor.n
    if (n <= base.anchors.length) {
      base.anchor_data = base.anchors[n - 1] ?? null
      base.anchor_found = true
    } else {
      base.anchor_found = false
      return { ...base, resolved: false, reason: 'missing_anchor' }
    }
  }
  base.resolved = true
  return base
}

/**
 * 解析节点/锚点引用（theory / case / project；可带 #aN/#dN）。
 *
 * ctx 可提供（均可选，按需）：
 *   libraryDir / lib           知识库根（theory 与库内旧/新案例）
 *   casesRegistry / registry   案例 registry（外部案例根）；registry 也可自动识别 projects.json
 *   projectsRegistry / projects 项目 registry（或 [{project_id, roots}]）
 *   project / project_id / projectRoot / root   当前项目（解析 project: 目标与 version）
 *   digests / packDigest       包摘要缓存/函数，避免重复算
 *   annotations                已读的 annotations.json 对象（旧案例 #aN 取 sidecar）
 *   case / cases / loadCase    已知案例对象、发现结果或同步 loader
 *
 * 返回 { ok, syntax_ok, ref, type, kind, node, anchor, resolved, target_found, anchor_found, reason, ... }：
 *   - anchor：解析出的 {type:'a'|'d', n, text}；
 *   - anchor_data：`#aN` 指向的锚点对象 / `#dN` 指向的决定对象（node 引用时为 null）；
 *   - decision：`#dN` 对应决定（别名）；version：case=`casefile:…`/`snapshot:…`、project=`cobweb:…`、theory 无（digest 在 ID 里）；
 *   - theory 另有 stale/current_digest/target_found/rel_found/type_ok；case 另有 anchors/decisions/legacy_ref；
 *   - 旧 digest 且包在 → resolved=true、stale=true；target_found 表示 rel/类型在当前包里是否仍可定位（供 show 提示）。
 * 语法错时 ok=false、syntax_ok=false、issues=[E_NODE_ID]；URL/legacy 不归本函数解析；不抛。
 */
export function resolveAnchorRef(ref, ctx = {}) {
  const raw = typeof ref === 'string' ? ref.trim() : ''
  const parsed = parseRef(raw)
  const syntaxFail = (message) => ({
    ok: false,
    syntax_ok: false,
    ref: raw,
    type: null,
    kind: null,
    node: null,
    anchor: null,
    resolved: false,
    target_found: false,
    anchor_found: null,
    reason: 'syntax',
    issues: [E('E_NODE_ID', 'ref', message ?? `引用语法非法：'${raw}'`)],
  })
  if (!parsed.ok) return syntaxFail(parsed.message)
  if (parsed.type === 'url' || parsed.type === 'legacy') {
    return syntaxFail('resolveAnchorRef 只解析节点/锚点引用；URL/legacy 路径由 refs 解析器处理')
  }
  const parsedNode = parsed.type === 'anchor' ? { ...parsed, type: 'node' } : parsed
  let target
  if (parsedNode.kind === 'theory') target = resolveTheory(parsedNode, ctx)
  else if (parsedNode.kind === 'case') target = resolveCaseTarget(parsed, ctx)
  else target = resolveProjectTarget(parsed, ctx)
  const type = parsed.type === 'anchor' ? 'anchor' : 'node'
  const node = parsed.type === 'anchor' ? parsed.node : parsed.node
  return {
    ...target,
    ok: Boolean(target.resolved),
    syntax_ok: true,
    ref: raw,
    type,
    node,
    anchor: parsed.type === 'anchor' ? parsed.anchor : null,
    issues: [],
  }
}

const TARGET_CODES = {
  influence: {
    unresolved: () => ['WARN', 'W_INFLUENCE_UNRESOLVED'],
    missing: (strict) => (strict ? ['FAIL', 'E_INFLUENCE_TARGET'] : ['WARN', 'W_INFLUENCE_TARGET']),
  },
  implements: {
    unresolved: () => ['WARN', 'W_IMPLEMENTS_UNRESOLVED'],
    missing: (strict) => (strict ? ['FAIL', 'E_IMPLEMENTS_TARGET'] : ['WARN', 'W_IMPLEMENTS_UNRESOLVED']),
  },
  overlay: {
    unresolved: () => ['WARN', 'W_OVERLAY_UNRESOLVED'],
    missing: () => ['WARN', 'W_OVERLAY_UNRESOLVED'],
  },
  ref: {
    unresolved: () => ['WARN', 'W_REF_MISSING'],
    missing: (strict) => (strict ? ['FAIL', 'E_REF_MISSING'] : ['WARN', 'W_REF_MISSING']),
  },
}

const KNOWN_MISSING_REASONS = new Set(['missing_rel', 'wrong_type', 'missing_anchor', 'missing_decision', 'missing_concept'])

/**
 * 校验一条锚点/节点引用并映射成目标语境的 issue 数组（P1 §3、P4 §2.5）。
 * target: 'influence'(默认) | 'implements' | 'overlay' | 'ref'；strict 用于写入（已知目标缺失为 FAIL）。
 * 旧包 digest（W_THEORY_VERSION_STALE）对 influence/implements/ref 都会报 WARN；不影响 resolved。
 * 返回 issue 数组；语法错 → E_NODE_ID。
 */
export function validateAnchorRef(ref, ctx = {}, opts = {}) {
  const { target = 'influence', strict = false, path: issuePath = 'ref' } = opts
  const res = resolveAnchorRef(ref, ctx)
  const issues = []
  if (!res.syntax_ok) {
    issues.push(E('E_NODE_ID', issuePath, res.issues?.[0]?.message ?? `引用语法非法：'${ref}'`))
    return issues
  }
  // 旧包版本：允许但报 WARN（依据包版本已变，旧决定保留当时版本）。
  if (res.kind === 'theory' && res.stale) {
    issues.push(
      E(
        'W_THEORY_VERSION_STALE',
        issuePath,
        `依据包版本已变（引用 pin ${String(res.digest).slice(0, 19)}…；当前 ${String(res.current_digest).slice(0, 19)}…）`,
      ),
    )
  }
  const table = TARGET_CODES[target] ?? TARGET_CODES.influence
  if (!res.resolved) {
    const known = KNOWN_MISSING_REASONS.has(res.reason)
    const [level, code] = known ? table.missing(strict) : table.unresolved()
    issues.push(E(code, issuePath, `目标${known ? '缺节点/锚点' : '本机不可解析'}：${ref}（${res.reason ?? 'unresolved'}）`))
    return issues
  }
  // 旧包 + rel/类型在当前包里已找不到：influence 仍允许（旧 pin）；implements 只 WARN。
  if (res.kind === 'theory' && res.stale && !res.target_found) {
    if (target === 'implements') {
      issues.push(E('W_IMPLEMENTS_UNRESOLVED', issuePath, `implements 目标在当前包版本中找不到：${ref}`))
    } else if (target === 'ref') {
      issues.push(E('W_REF_MISSING', issuePath, `refs 目标在当前包版本中找不到：${ref}`))
    }
  }
  return issues
}
