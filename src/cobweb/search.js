// 词面检索（P4 §2.1）：项目知识网 + 案例 + 理论，同一个 IDF/覆盖率打分实现。
//
// 打分不在这里重写：把候选文档构造成与 src/search.js 相同形状的索引（title×3、tags×2、
// description、正文截 2000 字），再调用 src/search.js 的 search()——同一份同义扩展与 rare-cut。
// 集合（P2 §1.2）：project = cobweb/ 概念；case = 旧 packs/*/cases/*.md + 新式 cases/<id>/case.md；
// theory = 包 digest 文件集 ∩ type ∉ {Case, Blueprint}。蓝图不进任何命中。
//
// 纯函数：**不记 activity**、不写 overlay/basis（查阅记录由工具 handler 与 /okf/net 记）。
// 返回形状（供 P4 工具与 P5 /okf/net 直接用）：
//   { ok, query, scope, root, project_id, filters, hits:{project,case,theory},
//     totals, truncated, inferred, notes }
// 核心 top 1–200（每桶）；工具层夹 1–30。

import path from 'node:path'
import fs from 'node:fs'
import { collectDocs, buildIndex, search } from '../search.js'
import { loadBundle } from '../bundle.js'
import { tokens } from '../text.js'
import { scanWeb } from './web.js'
import { resolveWebDir, findProjectRoot } from './root.js'
import {
  isPlainObject,
  isQuestionKey,
  parseRef,
  parseLegacyRef,
  isCobwebRel,
  isCaseId,
  projectStateVersion,
  buildTheoryId,
  packDigest,
  legacyCaseId,
} from './ids.js'
import { ANCHOR_KINDS } from './anchors.js'
import { collectCaseDocs, collectTheoryDocs, discoverCases, trustOf } from './cases.js'
import { readBasis } from './basis.js'
import { overlayFor } from './overlay.js'
import { tierOf } from '../bundle.js'

function searchError(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = [{ level: 'FAIL', code, path: '', message }]
  Object.assign(e, extra)
  return e
}

const asString = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0
const round3 = (n) => Number(Number(n).toFixed(3))
const byRef = (a, b) => (a.ref ?? '') < (b.ref ?? '') ? -1 : (a.ref ?? '') > (b.ref ?? '') ? 1 : 0

function tagsOf(meta) {
  return Array.isArray(meta?.tags) ? meta.tags.map(String) : []
}

// 卡片 status：只透传记录里已有的值；缺就 null，不拿 draft 之类的默认值臆造。
const statusOf = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null)

// 项目路径规范化：项目根相对、统一 /、去掉前导 ./ 与尾部 /（URL 原样保留）。
function normalizeProjectPath(value, project) {
  let s = asString(value).trim().replace(/\\/g, '/')
  if (!s) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^(?:doi|arxiv|urn):/i.test(s)) return s
  if (path.isAbsolute(s) && project) {
    const rel = path.relative(path.resolve(project), path.resolve(s)).replace(/\\/g, '/')
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) s = rel
  }
  s = s.replace(/\/{2,}/g, '/')
  while (s.startsWith('./')) s = s.slice(2)
  s = s.replace(/^\/+/, '')
  s = s.replace(/\/+$/, '')
  return s
}

// 目录边界前缀匹配：src/cobweb 匹配 src/cobweb/...；src/a.js 只匹配该文件本身。
function pathPrefixMatch(candidate, filter) {
  if (!filter) return true
  if (!candidate) return false
  if (candidate === filter) return true
  return candidate.startsWith(`${filter}/`)
}

function splitAnchorAt(at, project) {
  const raw = asString(at).trim()
  if (!raw) return { path: '', frag: '', full: '' }
  const hash = raw.indexOf('#')
  const p = hash >= 0 ? raw.slice(0, hash) : raw
  const frag = hash >= 0 ? raw.slice(hash + 1) : ''
  const np = normalizeProjectPath(p, project)
  return { path: np, frag, full: frag ? `${np}#${frag}` : np }
}

function normalizeAtFilter(value, project) {
  const raw = asString(value).trim()
  if (!raw) return null
  const { path: p, frag } = splitAnchorAt(raw, project)
  if (!p && !frag) return null
  return frag ? `${p}#${frag}` : p
}

// at 过滤：带 # 片段时按完整 at 精确匹配；只给路径时按路径前缀匹配（目录边界）。
function anchorAtMatches(anchorAt, filterAt, project) {
  const f = splitAnchorAt(filterAt, project)
  if (!f.path && !f.frag) return false
  const a = splitAnchorAt(anchorAt, project)
  if (!a.path) return false
  if (f.frag) return a.full === f.full
  return pathPrefixMatch(a.path, f.path)
}

// project 桶的 kind/path/at 匹配：kind 与 path/at 必须落在同一个锚点上（交集）。
// path 还可以由概念自己的 paths 满足；at 只由 anchors.at 满足。
function projectAnchorFilterMatch(item, filters, project) {
  const { kind: kindF, path: pathF, at: atF } = filters
  const anchors = item.doc.anchors ?? []
  const matchedAnchors = anchors.filter((a) => {
    if (kindF && a.kind !== kindF) return false
    if (pathF && !pathPrefixMatch(splitAnchorAt(a.at, project).path, pathF)) return false
    if (atF && !anchorAtMatches(a.at, atF, project)) return false
    return true
  })
  const matchedPaths = pathF ? (item.doc.paths ?? []).filter((p) => pathPrefixMatch(p, pathF)) : []
  // kind/at 只能由锚点满足；path 既可以由概念的 paths 满足，也可以由锚点的路径部分满足。
  const anchorOK = !(kindF || atF) || matchedAnchors.length > 0
  const pathOK = !pathF || matchedPaths.length > 0 || matchedAnchors.length > 0
  return { pass: anchorOK && pathOK, paths: matchedPaths, anchors: matchedAnchors }
}

function anchorCard(a) {
  return { ref: a.ref ?? null, at: a.at ?? null, kind: a.kind ?? null, note: a.note ?? null }
}

export function projectDocs(webDir) {
  const web = path.resolve(String(webDir ?? 'cobweb'))
  const { concepts } = scanWeb(web)
  return [...concepts.entries()].map(([rel, { meta, body }]) => ({
    source: 'project',
    key: rel,
    rel,
    title: String(meta.title ?? '').trim(),
    description: String(meta.description ?? '').trim(),
    type: String(meta.type ?? '').trim(),
    tags: tagsOf(meta),
    body,
    abs: path.join(web, rel),
  }))
}

// 与 src/search.js 的 buildIndex 同形：title 权重 3、tags 权重 2、description 1，另外把正文算进来。
// 正文截到 2000 字：一条长文不该因为篇幅压过标题精准命中的概念。
export function buildProjectIndex(docs) {
  const df = new Map()
  const docTokens = docs.map((d) => {
    const body = String(d.body ?? '').slice(0, 2000)
    const text = `${d.title} ${d.title} ${d.title} ${d.tags.join(' ')} ${d.tags.join(' ')} ${d.description} ${body}`.toLowerCase()
    const t = tokens(text)
    for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1)
    return t
  })
  const N = docs.length || 1
  const idf = (w) => Math.log(1 + N / (1 + (df.get(w) ?? 0)))
  return { docs, docTokens, df, idf, N }
}

export function searchProject(webDir, query, { top = 10 } = {}) {
  const docs = projectDocs(webDir)
  if (!docs.length) return []
  return search(buildProjectIndex(docs), query, { top }).hits
}

// 只扫 <库>/packs/：collectDocs 只认带 index.md 的包（兼容旧导出；find 用新集合）。
export function libraryDocs(libraryDir) {
  const lib = typeof libraryDir === 'string' ? libraryDir.trim() : ''
  if (!lib) return []
  return collectDocs(lib)
}

// ── 卡片构造 ───────────────────────────────────────────────────────────

function projectItems({ web, project, pid }) {
  const { concepts, errors } = scanWeb(web)
  const items = []
  const version = projectStateVersion(project, { webDir: web })
  for (const [rel, { meta, body }] of concepts) {
    const ref = pid ? `project:${pid}/${rel}` : null
    const anchors = Array.isArray(meta.anchors) ? meta.anchors.filter(isPlainObject) : []
    const paths = Array.isArray(meta.paths) ? meta.paths.map((p) => normalizeProjectPath(p, project)).filter(Boolean) : []
    const influences = Array.isArray(meta.influences) ? meta.influences.filter(isPlainObject) : []
    const roles = [...new Set(influences.map((i) => i.role).filter((r) => typeof r === 'string'))]
    const qk = nonEmpty(meta.question_key) ? String(meta.question_key).trim() : null
    const qks = qk ? [{ key: qk, source: 'declared' }] : []
    const cardBase = {
      kind: 'project',
      source: 'project',
      ref,
      read: `cobweb/${rel}`,
      title: asString(meta.title).trim(),
      type: asString(meta.type).trim(),
      description: asString(meta.description).trim(),
      status: statusOf(meta.status),
      ...(qk ? { question_key: qk, question_keys: qks, question_key_source: 'declared' } : {}),
      ...(roles.length ? { roles } : {}),
      trust: tierOf(meta),
      version: version ?? null,
    }
    items.push({
      bucket: 'project',
      doc: {
        key: rel,
        rel,
        ref: ref ?? `project:${rel}`,
        read: `cobweb/${rel}`,
        title: cardBase.title,
        description: cardBase.description,
        tags: tagsOf(meta),
        body,
        type: cardBase.type,
        status: cardBase.status,
        paths,
        question_key: qk,
        question_keys: qks,
        roles,
        anchors: anchors.map((a, i) => ({
          ref: pid ? `project:${pid}/${rel}#a${i + 1}` : null,
          at: a.at ?? null,
          kind: a.kind ?? null,
          note: a.note ?? null,
        })),
        influenceRoles: roles,
        trust: cardBase.trust,
        version: cardBase.version,
        order: [cardBase.type, rel],
      },
      cardBase,
      raw: { meta, body, rel, anchors },
    })
  }
  return { items, errors }
}

function caseItems({ libraryDir, casesRegistry, annotations }) {
  // 案例 status 在 discoverCases 的记录上（collectCaseDocs 的检索文档不带）；先发现一次，
  // 把记录传给 collectCaseDocs，避免重复扫描，同时拿到每个案例的 status。
  const discovered = discoverCases({ libraryDir, registry: casesRegistry, annotations, scanMisplaced: false })
  const records = discovered.cases ?? []
  const statusByCase = new Map(records.map((c) => [c.case_id, statusOf(c.status)]))
  const docs = collectCaseDocs({ libraryDir, registry: casesRegistry, annotations, cases: records })
  const items = docs.map((d) => {
    const read = d.read
    const pack = d.pack ?? undefined
    const qks = Array.isArray(d.question_keys)
      ? d.question_keys.map((q) => ({ key: q.key, source: q.source ?? (q.inferred ? 'inferred' : 'declared') }))
      : []
    const qk = d.question_key ?? null
    const anchors =
      d.granularity === 'anchor'
        ? [{ ref: d.ref, at: d.anchor_at ?? null, kind: d.anchor_kind ?? null, note: d.title || null }]
        : []
    const status = statusOf(statusByCase.get(d.case_id) ?? d.status)
    const cardBase = {
      kind: 'case',
      source: 'case',
      ...(pack ? { pack } : {}),
      ...(d.family ? { family: d.family } : {}),
      ref: d.ref,
      read,
      title: d.title ?? '',
      type: 'Case',
      description: d.description ?? d.desc ?? '',
      status,
      ...(qk ? { question_key: qk } : {}),
      ...(qks.length ? { question_keys: qks } : {}),
      ...(d.question_key_source ? { question_key_source: d.question_key_source } : {}),
      ...(anchors.length ? { anchors } : {}),
      trust: d.trust ?? 'unverified',
      version: d.version ?? null,
    }
    return {
      bucket: 'case',
      doc: {
        key: d.key,
        ref: d.ref,
        read,
        title: cardBase.title,
        description: cardBase.description,
        tags: Array.isArray(d.tags) ? d.tags : [],
        body: d.body ?? '',
        type: 'Case',
        status,
        question_key: qk,
        question_keys: qks,
        question_key_source: d.question_key_source ?? null,
        family: d.family ?? '',
        granularity: d.granularity,
        decision_id: d.decision_id ?? null,
        anchor_id: d.anchor_id ?? null,
        anchor_kind: d.anchor_kind ?? null,
        anchors,
        trust: cardBase.trust,
        version: cardBase.version,
      },
      cardBase,
      raw: d,
    }
  })
  return items
}

function theoryItems({ libraryDir }) {
  const docs = collectTheoryDocs(libraryDir)
  return docs.map((d) => {
    const cardBase = {
      kind: 'theory',
      source: 'theory',
      pack: d.pack,
      ref: d.ref,
      read: d.read,
      title: d.title ?? '',
      type: d.type ?? '',
      description: d.description ?? d.desc ?? '',
      status: statusOf(d.status),
      trust: d.trust ?? 'unverified',
      version: d.digest ?? null,
      ...(d.prior ? { prior: d.prior } : {}),
    }
    return {
      bucket: 'theory',
      doc: {
        key: d.key,
        ref: d.ref,
        read: d.read,
        pack: d.pack,
        rel: d.rel,
        title: cardBase.title,
        description: cardBase.description,
        tags: Array.isArray(d.tags) ? d.tags : [],
        body: d.body ?? '',
        type: d.type ?? '',
        prior: d.prior ?? '',
        trust: cardBase.trust,
        version: cardBase.version,
      },
      cardBase,
      raw: d,
    }
  })
}

// ── 过滤（AND；缺该字段的桶不返回） ─────────────────────────────────────

function passesFilters(item, filters, project) {
  const { bucket, doc } = item
  const { family, question_key, kind, path: pathF, at: atF } = filters
  if (family) {
    if (bucket !== 'case' || doc.family !== family) return false
  }
  if (pathF || atF) {
    // path/at 只查项目概念；case/theory 不参与（返回空桶，不是不匹配）。
    if (bucket !== 'project') return false
  }
  if (question_key) {
    if (bucket === 'theory') return false
    if (bucket === 'project') {
      if (doc.type !== 'Decision' || doc.question_key !== question_key) return false
    } else {
      // 只留案例决定（question_key 精确）与案例级 key（含 sidecar 推断键）；锚点级不返回。
      if (doc.granularity === 'decision') {
        if (doc.question_key !== question_key) return false
      } else if (doc.granularity === 'case') {
        if (!doc.question_keys.some((q) => q.key === question_key)) return false
      } else return false
    }
  }
  if (kind) {
    if (bucket === 'theory') return false
    if (bucket === 'case') {
      // case 命中到 #aN（只有锚点级、且 kind 匹配）
      if (doc.granularity !== 'anchor' || doc.anchor_kind !== kind) return false
    }
  }
  if (bucket === 'project' && (kind || pathF || atF)) {
    if (!projectAnchorFilterMatch(item, filters, project).pass) return false
  }
  return true
}

function filterMatch(item, filters, project) {
  // 带 kind/path/at 过滤时：project 卡片只列匹配的锚点与 paths（不返正文）；case 卡片保持原样。
  const hasAnchorFilter = Boolean(filters.kind || filters.path || filters.at)
  if (item.bucket === 'project' && hasAnchorFilter) {
    const m = projectAnchorFilterMatch(item, filters, project)
    return {
      ...item.cardBase,
      ...(m.anchors.length ? { anchors: m.anchors.map(anchorCard) } : {}),
      ...(m.paths.length ? { paths: m.paths } : {}),
    }
  }
  return item.cardBase
}

function makeCard(item, matched, score, filters, project) {
  return { ...filterMatch(item, filters, project), matched, score: round3(score), inferred: false }
}

// ── 引用精确解析（find 的 ref 优先） ───────────────────────────────────
//
// 只有“明显是引用”的查询才走精确解析：已知节点/锚点前缀（theory:/case:/project:）、
// 已知 read 路径（cobweb/<rel>、cases/<id>/case.md），以及可解析的旧包路径 <pack>/<rel>。
// 解析失败 / 非引用形态 → 返回 { bad } / { fallback }，由 findConcepts 回退词面检索并记 note；
// 不再把 "C# async"、"React: hooks"、"node:fs" 这类查询抛成 E_NODE_ID（cobweb_show 仍严格报错）。
function refAttempt(q, { project, pid, libraryDir }) {
  const raw = q.trim()
  if (!raw) return null
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || /^(?:doi|arxiv|urn):/i.test(raw)) return null
  // 已知 read：cobweb/<rel>
  if (raw === 'cobweb' || raw.startsWith('cobweb/')) {
    const rel = raw === 'cobweb' ? '' : raw.slice('cobweb/'.length)
    if (rel && !isCobwebRel(rel)) return { bad: `cobweb 内路径非法：${rel}`, raw }
    return { type: 'project-read', rel, raw }
  }
  // 已知 read：cases/<id>/case.md
  const inLib = /^cases\/(c-[0-9a-f]{10})\/case\.md$/.exec(raw)
  if (inLib) return { type: 'node', ref: `case:${inLib[1]}`, raw }
  // 已知节点/锚点前缀：只这三种 scheme 才当引用；语法错回退词面。
  if (/^(?:theory|case|project):/.test(raw)) {
    const p = parseRef(raw)
    if (!p.ok) return { bad: p.message, raw }
    return { type: 'node', ref: p.ref ?? raw, parsed: p, raw }
  }
  // 旧包路径（read）：<pack>/<rel>；语法成立才算引用（合法但不存在仍只 note，不回退词面）。
  const legacy = parseLegacyRef(raw)
  if (legacy) return { type: 'legacy', raw }
  // 其余“像引用”的写法（含 #、像 scheme、cases/ 开头但不成形）：不是合法引用 → 回退词面。
  if (raw.includes('#') || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(raw) || raw.startsWith('cases/')) return { fallback: raw }
  return null
}

function findRefItem(attempt, items, { project, pid, libraryDir, rctx }) {
  const all = items
  if (attempt.type === 'project-read') {
    return all.find((it) => it.bucket === 'project' && it.doc.rel === attempt.rel && (attempt.rel !== '' || false)) ?? null
  }
  if (attempt.type === 'legacy') {
    const raw = attempt.raw
    const legacy = parseLegacyRef(raw)
    if (!legacy) return null
    if (legacy.rel.startsWith('cases/')) {
      // 旧案例 read/ref：按 legacy_ref 匹配；没有就按推导 ID
      const hit = all.find((it) => it.bucket === 'case' && (it.raw.legacy_ref === raw || it.raw.read === raw))
      if (hit) return hit
      const cid = legacyCaseId(legacy.pack, legacy.rel)
      return all.find((it) => it.bucket === 'case' && it.doc.ref === `case:${cid}`) ?? null
    }
    if (legacy.rel.startsWith('blueprints/')) return null
    // 理论 read：<pack>/<rel> → theory:<pack>@<current digest>/<rel>
    const hit = all.find((it) => it.bucket === 'theory' && (it.doc.read === raw || it.doc.key === raw))
    if (hit) return hit
    const libAbs = libraryDir ? path.resolve(libraryDir) : ''
    const packDir = libAbs ? path.join(libAbs, 'packs', legacy.pack) : ''
    if (packDir && fs.existsSync(path.join(packDir, 'index.md'))) {
      try {
        const ref = buildTheoryId(legacy.pack, packDigest(packDir), legacy.rel)
        return all.find((it) => it.bucket === 'theory' && it.doc.ref === ref) ?? null
      } catch {
        return null
      }
    }
    return null
  }
  // node / anchor
  const ref = attempt.ref
  const p = attempt.parsed ?? parseRef(ref)
  if (!p.ok) return null
  if (p.kind === 'project') {
    // project:<pid> 是项目节点，不是概念命中；find 不返回项目级卡片（0 命中 + note）。
    if (p.rel == null) return null
    if (pid && p.project_id !== pid) return null
    return all.find((it) => it.bucket === 'project' && it.doc.ref === ref) ?? null
  }
  if (p.kind === 'case') {
    if (p.type === 'anchor') return all.find((it) => it.bucket === 'case' && it.doc.ref === ref) ?? null
    return all.find((it) => it.bucket === 'case' && it.doc.ref === ref) ?? null
  }
  if (p.kind === 'theory') {
    return all.find((it) => it.bucket === 'theory' && it.doc.ref === ref) ?? null
  }
  return null
}

// ── 排序 / 排序键 ──────────────────────────────────────────────────────

const TYPE_ORDER = ['Overview', 'Architecture', 'Element', 'Interface', 'Procedure', 'Constraint', 'Decision']
function filterSort(items) {
  return [...items].sort((a, b) => {
    if (a.bucket !== b.bucket) return 0
    if (a.bucket === 'project') {
      const ta = TYPE_ORDER.indexOf(a.doc.type)
      const tb = TYPE_ORDER.indexOf(b.doc.type)
      return (ta < 0 ? 99 : ta) - (tb < 0 ? 99 : tb) || (a.doc.rel < b.doc.rel ? -1 : a.doc.rel > b.doc.rel ? 1 : 0)
    }
    if (a.bucket === 'case') {
      const ca = a.raw.case_id ?? ''
      const cb = b.raw.case_id ?? ''
      if (ca !== cb) return ca < cb ? -1 : 1
      const order = { case: 0, decision: 1, anchor: 2 }
      const oa = order[a.doc.granularity] ?? 9
      const ob = order[b.doc.granularity] ?? 9
      if (oa !== ob) return oa - ob
      const na = Number((a.doc.decision_id ?? a.doc.anchor_id ?? '').replace(/\D/g, '')) || 0
      const nb = Number((b.doc.decision_id ?? b.doc.anchor_id ?? '').replace(/\D/g, '')) || 0
      return na - nb || byRef(a.cardBase, b.cardBase)
    }
    const pa = a.doc.pack ?? ''
    const pb = b.doc.pack ?? ''
    return (pa < pb ? -1 : pa > pb ? 1 : 0) || (a.doc.rel < b.doc.rel ? -1 : a.doc.rel > b.doc.rel ? 1 : 0)
  })
}

function matchedKind(item, q, filters) {
  const ql = q.toLowerCase()
  const doc = item.doc
  if (doc.question_key && (q === doc.question_key || ql === String(doc.question_key).toLowerCase())) return 'question_key'
  if (item.bucket === 'case' && doc.granularity === 'anchor') return 'anchor'
  if (filters.kind && item.bucket === 'project') return 'anchor'
  if (doc.title && doc.title.toLowerCase().includes(ql)) return 'title'
  const qt = [...new Set(tokens(ql))]
  const titleT = tokens(String(doc.title ?? '').toLowerCase())
  if (qt.length && qt.some((w) => titleT.includes(w))) return 'title'
  return 'body'
}

function inferredForHits(hits, { project, pid }) {
  const scopes = new Map()
  const touch = (r, refs) => typeof r === 'string' && refs.some((ref) => r === ref || r.startsWith(`${ref}#`) || ref.startsWith(`${r}#`))
  const add = (scope, refs) => {
    const key = `${scope.kind}:${scope.id}`
    if (!scopes.has(key)) scopes.set(key, { scope, refs: new Set() })
    for (const r of refs) if (typeof r === 'string' && r) scopes.get(key).refs.add(r)
  }
  for (const b of ['project', 'case', 'theory']) {
    for (const h of hits[b] ?? []) {
      if (b === 'project' && pid && typeof h.ref === 'string') {
        const refs = [h.ref, ...(h.anchors ?? []).map((a) => a.ref)]
        add({ kind: 'project', id: pid }, refs)
      } else if (b === 'case' && typeof h.ref === 'string') {
        const m = /^case:(c-[0-9a-f]+)/.exec(h.ref)
        if (m) add({ kind: 'case', id: m[1] }, [h.ref, `case:${m[1]}`, ...(h.anchors ?? []).map((a) => a.ref)])
      } else if (b === 'theory' && h.pack) {
        add({ kind: 'theory', id: h.pack }, [h.ref])
      }
    }
  }
  const out = []
  for (const { scope, refs } of scopes.values()) {
    const list = [...refs]
    try {
      const { overlay } = overlayFor(scope)
      const edges = (overlay.edges ?? []).filter((e) => touch(e.from, list) || touch(e.to, list))
      const notes = (overlay.notes ?? []).filter((n) => touch(n.node, list))
      const pinned = (overlay.pinned ?? []).filter((r) => touch(r, list))
      if (edges.length || notes.length || pinned.length) out.push({ scope, edges, notes, pinned })
    } catch {
      /* overlay 读失败不影响 hits */
    }
  }
  return out
}

/**
 * 检索（P4 §2.1；同步、纯函数、不记 activity）。参数：
 *   { projectRoot?, root?, webDir?='cobweb', libraryDir?='', query?='', scope?='all',
 *     top?=10, family?, question_key?, kind?, path?, at?, include_inferred?=false,
 *     casesRegistry?, annotations? }
 * scope：all(默认)/project/case/theory；一版别名 library(=case+theory)、both(=all)。
 * top 核心 1–200（每桶）；工具夹 1–30。空 query 仅在有收窄（scope≠all 或任一过滤）时列清单，否则 E_EMPTY_QUERY。
 * path/at 只匹配 project 桶（概念 paths 与 anchors.at；路径项目根相对、目录边界前缀），case/theory 不返回。
 * query 只有明显的已知引用形态才精确解析；解析失败回退词面并记 note（不抛 E_NODE_ID）。
 * 卡片带 status（记录里缺则 null，不臆造）；deprecated 不隐藏。
 * 返回 { ok:true, query, scope, root, project_id,
 *        filters:{family,question_key,kind,path,at,include_inferred},
 *        hits:{project,case,theory}, totals:{project,case,theory,total}, truncated:{project,case,theory},
 *        inferred, notes }。
 */
export function findConcepts({
  projectRoot,
  root: rootArg,
  webDir = 'cobweb',
  libraryDir = '',
  query = '',
  scope = 'all',
  top = 10,
  family,
  question_key,
  kind,
  path: pathParam,
  at: atParam,
  include_inferred = false,
  casesRegistry,
  annotations,
} = {}) {
  const scopeRaw = asString(scope).trim() || 'all'
  const alias = { library: 'case+theory', both: 'all' }
  const norm = alias[scopeRaw] ?? scopeRaw
  const want = ['all', 'project', 'case', 'theory', 'case+theory']
  if (!want.includes(norm)) throw searchError('E_ARGS', `scope 非法：'${scopeRaw}'（all/project/case/theory；别名 library/both 一版）`)
  const wantProject = norm === 'all' || norm === 'project'
  const wantCase = norm === 'all' || norm === 'case' || norm === 'case+theory'
  const wantTheory = norm === 'all' || norm === 'theory' || norm === 'case+theory'

  const q = asString(query).trim()
  const fam = nonEmpty(family) ? asString(family).trim() : null
  const qk = nonEmpty(question_key) ? asString(question_key).trim() : null
  if (qk && !isQuestionKey(qk)) throw searchError('E_ARGS', `question_key 语法非法：'${question_key}'（2–4 段小写点分）`)
  const kd = nonEmpty(kind) ? asString(kind).trim() : null
  if (kd && !ANCHOR_KINDS.includes(kd)) throw searchError('E_ARGS', `kind 非法：'${kind}'（${ANCHOR_KINDS.join(' / ')}）`)
  const pathRaw = nonEmpty(pathParam) ? asString(pathParam).trim() : null
  const atRaw = nonEmpty(atParam) ? asString(atParam).trim() : null

  const explicit = projectRoot ?? rootArg
  const project = explicit ? path.resolve(String(explicit)) : findProjectRoot(process.cwd(), webDir)
  const web = resolveWebDir(project, webDir)
  const lib = asString(libraryDir).trim()
  const libAbs = lib ? path.resolve(lib) : ''
  const pathF = pathRaw ? normalizeProjectPath(pathRaw, project) : null
  if (pathRaw && !pathF) throw searchError('E_ARGS', `path 过滤非法（规范化后为空）：'${pathRaw}'`)
  const atF = atRaw ? normalizeAtFilter(atRaw, project) : null
  if (atRaw && !atF) throw searchError('E_ARGS', `at 过滤非法（规范化后为空）：'${atRaw}'`)
  const filters = { family: fam, question_key: qk, kind: kd, path: pathF, at: atF, include_inferred: include_inferred === true }

  const narrowed = norm !== 'all' || Boolean(fam || qk || kd || pathF || atF)
  if (!q && !narrowed) {
    throw searchError('E_EMPTY_QUERY', 'query 为空：要么给主题词，要么给收窄（scope≠all 或 family/question_key/kind/path/at 之一）')
  }

  const topN = Math.min(Math.max(Number.isFinite(Number(top)) && Number(top) > 0 ? Math.trunc(Number(top)) : 10, 1), 200)
  const notes = []
  if ((pathF || atF) && (wantCase || wantTheory)) notes.push('path/at 只匹配项目概念：case/theory 桶不返回')

  // 项目身份（只读；不建 basis）
  const rb = readBasis(project, { webDir })
  let pid = null
  if (rb.ok && rb.present && rb.basis) pid = rb.basis.project_id
  else if (rb.ok && !rb.present) notes.push('cobweb/basis.json 缺失：project 命中不给 project_id/ref（写一次或 /cobweb project init 生成；只读）')
  else notes.push(`cobweb/basis.json 损坏：${rb.issues[0]?.message ?? ''}（project 命中不给 project_id/ref）`)

  const rctx = { libraryDir: libAbs, casesRegistry, annotations }
  const items = []
  const webExists = fs.existsSync(web)
  if (wantProject) {
    if (webExists) {
      const { items: pItems } = projectItems({ web, project, pid })
      items.push(...pItems)
    } else {
      notes.push('项目还没有 cobweb 知识网；先用 cobweb_write 建 overview.md')
    }
  }
  if (wantCase) {
    // 纯案例库（只有 <lib>/cases/，没有 packs/）也要能进 case 桶；theory 桶仍只在 packs 存在时。
    const hasPacks = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'packs'))
    const hasCases = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'cases'))
    if (hasPacks || hasCases) items.push(...caseItems({ libraryDir: libAbs, casesRegistry, annotations }))
    else if (libAbs) notes.push('库目录不存在或没有 packs/ 或 cases/（只读，不创建）：案例桶为空')
    else notes.push('未配置库目录：案例/理论桶为空')
  }
  if (wantTheory) {
    if (libAbs && fs.existsSync(path.join(libAbs, 'packs'))) items.push(...theoryItems({ libraryDir: libAbs }))
    else if (libAbs) notes.push('库目录不存在或没有 packs/（只读，不创建）：理论桶为空')
    else notes.push('未配置库目录：案例/理论桶为空')
  }

  const filtered = items.filter((it) => passesFilters(it, filters, project))
  const buckets = { project: [], case: [], theory: [] }
  const attempt = q ? refAttempt(q, { project, pid, libraryDir: libAbs }) : null
  const refForm = Boolean(attempt && !attempt.bad && !attempt.fallback)

  if (q) {
    // 1) 引用优先：只有明显的已知引用形态（且可解析）才精确解析；解析失败回退词面，不抛 E_NODE_ID。
    let refHandled = false
    if (attempt && refForm) {
      refHandled = true
      const hit = findRefItem(attempt, items, { project, pid, libraryDir: libAbs, rctx })
      if (hit) {
        const pass = passesFilters(hit, filters, project)
        if (!pass) {
          notes.push(`引用被过滤条件排除：${q}`)
        } else {
          buckets[hit.bucket].push(makeCard(hit, 'ref', 1, filters, project))
        }
      } else {
        notes.push(`引用未找到：${q}（语法合法，但本机没有这个对象；scope/过滤可能不覆盖）`)
      }
    } else if (attempt && (attempt.bad || attempt.fallback)) {
      notes.push(`query 不是合法引用，已按词面检索${attempt.bad ? `（${attempt.bad}）` : ''}：${q}`)
    }
    if (!refHandled) {
      // 2) 词面：同一 IDF/覆盖率打分
      if (filtered.length) {
        const docs = filtered.map((it) => ({ ...it.doc, _item: it }))
        const index = buildProjectIndex(docs)
        const { hits } = search(index, q, { top: docs.length, min: 0 })
        for (const h of hits) {
          const it = h.doc._item
          buckets[it.bucket].push(makeCard(it, matchedKind(it, q, filters), h.score, filters, project))
        }
      }
    }
  } else {
    // 空 query：按过滤后的稳定顺序列清单。
    for (const it of filterSort(filtered)) buckets[it.bucket].push(makeCard(it, 'filter', 0, filters, project))
  }

  // 桶内排序：score 降序，平手按 ref 字典序；top 截断。
  const hitsOut = {}
  const totals = {}
  const truncated = {}
  for (const b of ['project', 'case', 'theory']) {
    const list = buckets[b].sort((a, c) => c.score - a.score || byRef(a, c))
    totals[b] = list.length
    truncated[b] = list.length > topN
    hitsOut[b] = list.slice(0, topN)
  }
  totals.total = totals.project + totals.case + totals.theory
  const truncatedAny = Object.values(truncated).some(Boolean)
  if (truncatedAny) notes.push(`命中超过 top=${topN}，已按桶截断；用 family/question_key/kind/path/at 收窄或看 totals`)
  if (q && !refForm && totals.total === 0 && filtered.length === 0 && items.length > 0) {
    notes.push('过滤后没有命中：当前过滤条件（family/question_key/kind/path/at）把候选都排除了')
  }

  // inferred：只读命中对象的 overlay scope；不进 hits/评分/证据。
  let inferred = []
  if (filters.include_inferred) {
    try {
      inferred = inferredForHits(hitsOut, { project, pid })
    } catch {
      notes.push('overlay 读取失败：inferred 为空（不影响 hits）')
    }
  }

  return {
    ok: true,
    query: q,
    scope: scopeRaw,
    root: project,
    project_id: pid,
    filters,
    hits: hitsOut,
    totals,
    truncated,
    inferred,
    notes,
  }
}
