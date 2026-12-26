// 每轮注入的项目地图：约 200 token，只列入口和概念标题，不注入任何概念正文。
// 模型自己按需求词对上标题，再去读对应概念——不把整份知识网塞进上下文。
//
// 相关片（最多 5 条，只给标题[类型]与命中原因，不给正文）：
//   - 当前项目 overlay 的置顶（最多 3 条，只读；读取失败静默当无置顶）→ 原因「置顶」，
//     同时命中 query 时写「置顶 · 标题/标签/正文命中」；
//   - 可选 query（当前用户消息片段，cap 500 字）的轻量词面匹配，补足到合计 5 条。
// 相关片与基础地图共享 maxTokens 预算（先留相关片预算，剩下的再给基础列表）。
// 无 query 且无置顶时输出与旧版一致；deprecated 不进相关片/地图，只留“已弃用 N 条（略）”。
//
// 没有 cobweb 时：只有项目标记（.git / package.json / README 等）才提示“先评估项目、建知识网”；
// 普通目录（例如 home、临时目录）不注入，免得每轮都刷一条无意义提示。

import fs from 'node:fs'
import path from 'node:path'
import { approxTokens } from '../influence.js'
import { tokens } from '../text.js'
import { scanWeb } from './web.js'
import { findProjectRoot, relativeWebDir } from './root.js'
import { readBasis } from './basis.js'
import { overlayFor } from './overlay.js'
import { parseRef } from './ids.js'

const PROJECT_MARKERS = ['.git', 'package.json', 'README.md', 'pyproject.toml', 'Cargo.toml', 'go.mod']

// 先读身份与约束，再读做法与元素；决定放最后，只在真需要“为什么”时翻。
const ORDER = ['Overview', 'Architecture', 'Constraint', 'Interface', 'Procedure', 'Element', 'Decision']

const QUERY_MAX_CHARS = 500
const MAX_SLICE = 5
const MAX_PINS = 3
const SLICE_HEADERS = {
  query: '相关（当前消息词面命中，先看这些）：',
  pin: '相关（置顶项，先看这些）：',
  both: '相关（置顶 + 当前消息词面命中，先看这些）：',
}

function sortKey(a, b) {
  const ai = ORDER.indexOf(a.type)
  const bi = ORDER.indexOf(b.type)
  if (ai !== bi) return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
  return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0
}

function clip(s, n = 28) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n)}…` : t
}

const statusOf = (meta) => (typeof meta?.status === 'string' && meta.status.trim() ? meta.status.trim() : null)

function tokenSet(text) {
  return new Set(tokens(String(text ?? '').toLowerCase()).filter((w) => w.length >= 2))
}

// 一个查询词在某个字段里的命中数：token 精确命中；4 字以上的英文/数字词再用小写子串兜底
// （标题里的 buildRecallText 能命中 query 里的 recall）。中文 token 都是二元组，token 命中即可。
function fieldHits(qTokens, fieldTokens, fieldLower) {
  let n = 0
  for (const q of qTokens) {
    if (fieldTokens.has(q)) {
      n += 1
      continue
    }
    if (q.length >= 4 && /^[a-z0-9_.-]+$/.test(q) && fieldLower.includes(q)) n += 1
  }
  return n
}

function queryTokensOf(query) {
  const qText = String(query ?? '').trim().slice(0, QUERY_MAX_CHARS)
  if (!qText) return []
  return [...new Set(tokens(qText.toLowerCase()).filter((w) => w.length >= 2))]
}

// 单条概念对 query 的词面命中：返回 { hit, score } 或 null；hit 是标题/标签/正文三类。
function matchEntry(e, qTokens) {
  if (!qTokens.length) return null
  const title = String(e.title ?? '')
  const tags = e.tags.join(' ')
  const description = String(e.description ?? '')
  const body = String(e.body ?? '').slice(0, 2000)
  const th = fieldHits(qTokens, tokenSet(title), title.toLowerCase())
  const gh = fieldHits(qTokens, tokenSet(tags), tags.toLowerCase())
  const dh = fieldHits(qTokens, tokenSet(description), description.toLowerCase())
  const bh = fieldHits(qTokens, tokenSet(body), body.toLowerCase())
  if (!th && !gh && !dh && !bh) return null
  const hit = th ? '标题命中' : gh ? '标签命中' : '正文命中'
  return { hit, score: th * 3 + gh * 2 + dh + bh * 0.5 }
}

// 轻量词面相关片：只回标题[类型]与命中方式（标题/标签/正文），不读正文；deprecated 已在 entries 外。
function relevantHits(entries, query, limit = MAX_SLICE) {
  const qTokens = queryTokensOf(query)
  if (!qTokens.length || !entries.length) return []
  const scored = []
  for (const e of entries) {
    const m = matchEntry(e, qTokens)
    if (m) scored.push({ e, ...m })
  }
  scored.sort((a, b) => b.score - a.score || (a.e.rel < b.e.rel ? -1 : a.e.rel > b.e.rel ? 1 : 0))
  return scored.slice(0, limit)
}

// 当前项目 overlay 的 pinned（只读；读不到/损坏静默当无置顶）：
// 只保留指向本项目、仍存在、非 deprecated 的概念（锚点 ref 归到所在概念）；最多 MAX_PINS 条。
function pinnedEntries({ pid, entries }) {
  if (!pid || !entries.length) return []
  let pinned = []
  try {
    const r = overlayFor({ kind: 'project', id: pid })
    // 形状/读取类 FAIL 视为读取失败（静默当无置顶）；WARN（如本机不可解析）保留，按 ref 自身再筛。
    if (Array.isArray(r?.issues) && r.issues.some((i) => i?.level === 'FAIL')) return []
    pinned = Array.isArray(r?.overlay?.pinned) ? r.overlay.pinned : []
  } catch {
    return []
  }
  const byRel = new Map(entries.map((e) => [e.rel, e]))
  const out = []
  const seen = new Set()
  for (const ref of pinned) {
    if (out.length >= MAX_PINS) break
    if (typeof ref !== 'string') continue
    const p = parseRef(ref)
    // 非 project、别项目、project 节点本身（无 rel）、case/theory/URL/legacy 一律忽略；
    // 概念不存在或已 deprecated（entries 已排除）也跳过。
    if (!p.ok || p.kind !== 'project' || p.project_id !== pid || !p.rel) continue
    if (seen.has(p.rel)) continue
    const e = byRel.get(p.rel)
    if (!e) continue
    seen.add(p.rel)
    out.push(e)
  }
  return out
}

export function hasProjectMarker(root) {
  if (!root) return false
  return PROJECT_MARKERS.some((name) => fs.existsSync(path.join(root, name)))
}

function baseOf({ cwd, projectRoot, webDir }) {
  const cwdAbs = path.resolve(cwd || process.cwd())
  const root = projectRoot ? path.resolve(projectRoot) : findProjectRoot(cwdAbs, webDir || 'cobweb')
  return { cwd: cwdAbs, root, webDir: webDir || 'cobweb' }
}

// 建网提示：项目有标记但还没有 cobweb/index.md 时，每轮只说一句“先读项目、用工具建网”。
export function buildBootstrapText({ cwd, projectRoot, webDir = 'cobweb' } = {}) {
  const { cwd: cwdAbs, root } = baseOf({ cwd, projectRoot, webDir })
  const rel = relativeWebDir(cwdAbs, root, webDir)
  return [
    '## 项目知识网（cobweb）',
    `这个项目还没有 \`${rel}/index.md\`。开始维护前，先评估并总结项目（README、CHANGELOG、入口和关键路径、接口、实现、架构、代码），再用 cobweb_write 建立知识网；规范见 cobweb skill。`,
  ].join('\n')
}

// 项目地图：入口 + 概念标题（含类型与 status）；可选当前消息相关片。绝不带正文；
// 按 maxTokens 截断并标出总条数；deprecated 排除并说明“已弃用 N 条（略）”。
export function buildRecallText({ cwd, projectRoot, webDir = 'cobweb', maxTokens = 200, query = '' } = {}) {
  const { cwd: cwdAbs, root } = baseOf({ cwd, projectRoot, webDir })
  const web = relativeWebDir(cwdAbs, root, webDir)
  const webAbs = path.resolve(root, webDir || 'cobweb')
  if (!fs.existsSync(path.join(webAbs, 'index.md'))) return ''

  const { concepts } = scanWeb(webAbs)
  const all = [...concepts.entries()].map(([rel, { meta, body }]) => ({
    rel,
    type: String(meta.type ?? '').trim() || '?',
    title: String(meta.title ?? '').trim() || path.posix.basename(rel, '.md'),
    tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
    description: String(meta.description ?? '').trim(),
    body: String(body ?? ''),
    status: statusOf(meta),
  }))
  // deprecated 不进地图与相关片，但给一句“已弃用 N 条（略）”。
  const deprecated = all.filter((e) => e.status === 'deprecated')
  const entries = all.filter((e) => e.status !== 'deprecated').sort(sortKey)

  const budget = Number.isFinite(Number(maxTokens)) && Number(maxTokens) > 0 ? Math.floor(Number(maxTokens)) : 200
  const headerLead = [
    '## 项目知识网（cobweb）',
    `\`${web}/index.md\`：维护前先读；改动后用 cobweb_write 同步，cobweb_check 查结构。`,
  ].join('\n')
  const minHeader = `${headerLead}\n概念：`
  // 连入口都放不下就什么都不注入（保证不超 maxTokens）。
  if (approxTokens(minHeader) > budget) return ''

  const depSuffix = deprecated.length ? `；已弃用 ${deprecated.length} 条（略）` : ''
  // 带 status 的条目让状态可见（缺失不补）；deprecated 已被排除。
  const pieces = entries.map((e) => `${clip(e.title)}[${e.type}]${e.status ? ` (${e.status})` : ''}`)

  if (!all.length) {
    const empty = `${minHeader}（还没有概念，先写一条 overview.md）`
    return approxTokens(empty) <= budget ? empty : minHeader
  }
  if (!entries.length) {
    const onlyDep = `${minHeader}（还没有可用概念，先写一条 overview.md）${depSuffix}`
    return approxTokens(onlyDep) <= budget ? onlyDep : minHeader
  }

  const suffixAll = ` …共 ${entries.length} 条，见 index.md${depSuffix}`

  // 当前项目置顶：用 readBasis 取 project_id，再只读 overlay 的 pinned；读不到/损坏静默当无置顶。
  let pid = null
  try {
    const rb = readBasis(root, { webDir })
    if (rb.ok && rb.present && rb.basis?.project_id) pid = rb.basis.project_id
  } catch {
    pid = null
  }
  const qTokens = queryTokensOf(query)
  const pins = pinnedEntries({ pid, entries })
  const pinRels = new Set(pins.map((e) => e.rel))
  const querySlots = Math.max(0, MAX_SLICE - pins.length)
  const queryHits = qTokens.length
    ? relevantHits(entries, query, MAX_SLICE)
        .filter((h) => !pinRels.has(h.e.rel))
        .slice(0, querySlots)
    : []
  // 置顶在前；置顶项同时命中 query 时原因写「置顶 · 标题/标签/正文命中」。
  const pinItems = pins.map((e) => {
    const m = qTokens.length ? matchEntry(e, qTokens) : null
    return { e, hit: m ? `置顶 · ${m.hit}` : '置顶' }
  })
  const sliceItems = [...pinItems, ...queryHits.map((h) => ({ e: h.e, hit: h.hit }))]

  // 相关片先占预算：放不下就从尾部剪（先丢 query 相关，再留置顶）；剩下的预算才给基础列表。
  const sliceBlockOf = (lines) => {
    if (!lines.length) return ''
    const hasPin = lines.some((l) => l.includes('（置顶'))
    const hasQuery = lines.some((l) => /（[^）]*(?:标题|标签|正文)命中）$/.test(l))
    const header = hasPin ? (hasQuery ? SLICE_HEADERS.both : SLICE_HEADERS.pin) : SLICE_HEADERS.query
    return [header, ...lines].join('\n')
  }
  let sliceLines = sliceItems.map((r) => `- ${clip(r.e.title)}[${r.e.type}]（${r.hit}）`)
  let sliceBlock = sliceBlockOf(sliceLines)
  while (sliceLines.length) {
    sliceBlock = sliceBlockOf(sliceLines)
    const fixed = `${headerLead}\n${sliceBlock}\n概念：`
    if (approxTokens(fixed + suffixAll) <= budget) break
    sliceLines = sliceLines.slice(0, -1)
  }
  sliceBlock = sliceLines.length ? sliceBlockOf(sliceLines) : ''

  let text = `${headerLead}\n${sliceBlock ? `${sliceBlock}\n` : ''}概念：`
  let used = 0
  for (let i = 0; i < pieces.length; i++) {
    const next = `${used ? ' · ' : ''}${pieces[i]}`
    const isLast = i === pieces.length - 1
    // 还没列到最后一条时，后面会补“共 N 条”；把这句（含弃用说明）也算进预算。
    const candidate = text + next + (isLast ? depSuffix : suffixAll)
    if (approxTokens(candidate) > budget) break
    text += next
    used += 1
  }
  if (used === pieces.length) return depSuffix ? text + depSuffix : text
  // 截断（或一条基础条目都放不下）：补“共 N 条”与弃用说明，仍不超过上限。
  if (approxTokens(text + suffixAll) <= budget) return text + suffixAll
  if (depSuffix && approxTokens(text + depSuffix) <= budget) return text + depSuffix
  return text
}
