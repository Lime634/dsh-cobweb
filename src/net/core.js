// P5 面板模型的共享读取层：库/状态上下文、项目解析、案例/理论缓存、影响汇总与版本态。
//
// 只读（除 appendActivity 由各端点显式调用）；不写项目/案例/理论/basis；overlay 写只经
// appendOverlayOp（在 model.js 的 applyOverlay 里）。所有返回字段是 P5 派生显示字段，不回写文件。

import path from 'node:path'
import fs from 'node:fs'

import {
  loadProject,
  resolveProject,
  listProjects,
  queryInfluences,
  readActivity,
  summarizeActivity,
  overlayFor,
  appendOverlayOp,
} from '../cobweb/projects.js'
import { discoverCases, loadCase, readAnnotations, collectTheoryDocs, theorySummary, packMetaOf } from '../cobweb/cases.js'
import { readRegistry, readBindings, readCasesRegistry, appendActivity, stateDir } from '../cobweb/state.js'
import { parseRef, isProjectId, isCaseId, isPackName } from '../cobweb/ids.js'
import { resolveAnchorRef, inspectAt } from '../cobweb/anchors.js'
import { computeReadiness } from '../cobweb/readiness.js'
import { checkWeb } from '../cobweb/web.js'
import { findConcepts } from '../cobweb/search.js'
import { tokens } from '../text.js'

export const SCHEMA = 'dsh-cobweb/net@1'
export const ROLE_KEYS = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
export const TRUST_LABEL = { 'human-reviewed': '人确认', 'machine-confirmed': '机器确认', unverified: '未核实' }

export class NetError extends Error {
  constructor(code, message, { status = 400, detail = undefined } = {}) {
    super(message)
    this.name = 'NetError'
    this.code = code
    this.status = status
    this.detail = detail
  }
}

export function netError(code, message, opts = {}) {
  return new NetError(code, message, opts)
}

export function nowIso(now) {
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString()
  if (typeof now === 'string' && now.trim()) return now.trim()
  return new Date().toISOString()
}

// ── 库 / 状态上下文 ─────────────────────────────────────────────────

export function resolveLib(env) {
  const e = env && typeof env === 'object' ? env : {}
  let lib = ''
  try {
    if (typeof e.getLib === 'function') lib = e.getLib()
    else if (typeof e.getLib === 'string') lib = e.getLib
  } catch {
    lib = ''
  }
  if (!lib || typeof lib !== 'string') {
    try {
      const cfg = typeof e.getConfig === 'function' ? e.getConfig() : e.getConfig
      lib = String(cfg?.libraryDir ?? '').trim()
    } catch {
      lib = ''
    }
  }
  return typeof lib === 'string' ? lib.trim() : ''
}

export function libraryInfo(env, lib = resolveLib(env)) {
  const e = env && typeof env === 'object' ? env : {}
  const libAbs = lib ? path.resolve(lib) : ''
  let rows = []
  try {
    if (typeof e.getLibraries === 'function') rows = e.getLibraries() || []
  } catch {
    rows = []
  }
  if (!Array.isArray(rows) || !rows.length) rows = lib ? [{ id: path.basename(lib), name: path.basename(lib), path: lib }] : []
  const list = rows
    .filter((r) => r && typeof r === 'object' && r.path)
    .map((r) => {
      const abs = path.resolve(String(r.path))
      return {
        id: String(r.id ?? path.basename(abs)),
        name: String(r.name ?? r.id ?? path.basename(abs)),
        current: Boolean(libAbs && abs === libAbs),
      }
    })
  if (libAbs && !list.some((x) => x.current)) list.push({ id: path.basename(libAbs), name: path.basename(libAbs), current: true })
  const cur = list.find((x) => x.current) ?? list[0] ?? { id: '', name: '' }
  return {
    lib,
    library: {
      id: cur.id,
      name: cur.name,
      libraries: list,
      fallback: typeof e.withLibrary !== 'function',
    },
  }
}

export function sessionIdOf(session) {
  if (typeof session === 'string') return session.trim() || null
  if (session && typeof session === 'object') {
    if (typeof session.id === 'string' && session.id.trim()) return session.id.trim()
    if (typeof session.sessionId === 'string' && session.sessionId.trim()) return session.sessionId.trim()
  }
  return null
}

// ── 跨请求读取缓存（进程级 TTL + 文件 mtime 自动失效；同步不改调用方）──
const NET_READ_CACHE_TTL_MS = 5000
const NET_READ_CACHE_MAX = 8
const _netReadCache = new Map()
export function invalidateNetCache() { _netReadCache.clear() }
function _netReadKey(e, lib) {
  let cfg = ''
  try { if (typeof e?.getConfig === 'function') cfg = JSON.stringify(e.getConfig() ?? {}) } catch { cfg = '' }
  let mt = ''
  const stateFiles = ['projects.json', 'bindings.json', 'cases.json']
  for (const f of stateFiles) {
    try { mt += fs.statSync(path.join(stateDir(), f)).mtimeMs + '|' } catch { mt += '0|' }
  }
  if (lib) {
    try { mt += fs.statSync(path.join(path.resolve(lib), 'cases', 'annotations.json')).mtimeMs + '|' } catch { mt += '0|' }
  }
  return `${lib || ''}|${cfg}|${mt}`
}

// 读一次状态目录 + 库内 annotations；坏文件不抛（记 note/issues），空集合继续。
export function readBase(env) {
  const e = env && typeof env === 'object' ? env : {}
  const lib = resolveLib(e)
  const key = _netReadKey(e, lib)
  const hit = _netReadCache.get(key)
  if (hit && hit.expiresAt > Date.now()) {
    return { ...hit.value, notes: [...(hit.value.notes || [])], env: e }
  }
  const notes = []
  let projectsRegistry = { schema: 'dsh-cobweb/projects@1', projects: [] }
  try {
    const r = readRegistry()
    if (r.ok) projectsRegistry = r.registry
    else notes.push(`projects.json 读不出：${r.issues?.[0]?.message ?? '坏 JSON'}（按无项目处理）`)
  } catch (err) {
    notes.push(`projects.json 读不出：${err?.message ?? err}`)
  }
  let casesRegistry = { schema: 'dsh-cobweb/cases@1', cases: [] }
  try {
    const r = readCasesRegistry()
    if (r.ok && r.present) casesRegistry = r.registry
  } catch {
    /* 空集合继续 */
  }
  let bindings = { sessions: {}, default: null }
  try {
    const r = readBindings()
    if (r.ok) bindings = r.bindings
  } catch {
    /* 空绑定继续 */
  }
  let annotations = null
  if (lib) {
    try {
      const r = readAnnotations(lib)
      if (r.ok) annotations = r.annotations
      else notes.push(`annotations.json 读不出：${r.issues?.[0]?.message ?? '坏 JSON'}`)
    } catch {
      /* annotations 只是推断来源，读不到继续 */
    }
  }
  const _base = { env: e, lib, projectsRegistry, casesRegistry, bindings, annotations, notes }
  _netReadCache.set(key, { value: _base, expiresAt: Date.now() + NET_READ_CACHE_TTL_MS })
  while (_netReadCache.size > NET_READ_CACHE_MAX) {
    const first = _netReadCache.keys().next().value
    _netReadCache.delete(first)
  }
  return { ..._base, notes: [...notes] }
}

// 项目解析：显式 ?project= 只接受 p-…；顺序 explicit > session > default；stale 不回落。
export function resolveSelection(base, { session = null, project = null } = {}) {
  const sid = sessionIdOf(session)
  const explicitRaw = typeof project === 'string' ? project.trim() : ''
  const explicit = explicitRaw || null
  const bindings = base.bindings ?? { sessions: {}, default: null }
  const bindingRow = sid && bindings.sessions ? bindings.sessions[sid] : null
  const defaultRow = bindings.default ?? null
  const binding = bindingRow ? { session: sid, project_id: bindingRow.project_id, root: bindingRow.root, at: bindingRow.at } : null
  const def = defaultRow ? { project_id: defaultRow.project_id, root: defaultRow.root, at: defaultRow.at } : null

  let r
  if (explicit && !isProjectId(explicit)) {
    r = { project: null, source: 'explicit', stale: true, reason: 'unregistered' }
  } else {
    try {
      r = resolveProject({ session: sid, explicit, projectsRegistry: base.projectsRegistry })
    } catch (e) {
      r = { project: null, source: explicit ? 'explicit' : sid ? 'session' : 'default', stale: true, reason: e?.reason ?? 'unregistered' }
    }
  }
  const resolution = { source: r.source ?? 'none', stale: Boolean(r.stale), reason: r.reason ?? null }
  const current = r.project ? { ...r.project, source: resolution.source } : null
  let stale = null
  if (resolution.stale) {
    let pid = null
    if (resolution.source === 'explicit') pid = explicit && isProjectId(explicit) ? explicit : explicit
    else if (resolution.source === 'session') pid = binding?.project_id ?? null
    else if (resolution.source === 'default') pid = def?.project_id ?? null
    stale = { source: resolution.source, project_id: pid, reason: resolution.reason ?? 'unregistered' }
  }
  return { resolution, current, binding, default: def, stale }
}

// ── 理论/案例加载缓存（一次请求内复用） ──────────────────────────────

export function theoryDocsOf(base) {
  if (!base._theory) {
    const docs = base.lib ? collectTheoryDocs(base.lib) : []
    const byRef = new Map()
    const byKey = new Map()
    const byPack = new Map()
    const digests = {}
    for (const d of docs) {
      byRef.set(d.ref, d)
      byKey.set(`${d.pack}/${d.rel}`, d)
      if (!byPack.has(d.pack)) {
        byPack.set(d.pack, [])
        digests[d.pack] = d.digest
      }
      byPack.get(d.pack).push(d)
    }
    let summary = { packs: [], nodes: docs.length, digest_ok: 0, with_url: 0, unreadable: [] }
    try {
      summary = theorySummary(base.lib)
    } catch {
      /* 用 docs 汇总兜底 */
    }
    base._theory = { docs, byRef, byKey, byPack, digests, summary }
  }
  return base._theory
}

export function casesOf(base) {
  if (!base._cases) {
    let discovered = { cases: [], issues: [], unreadable: [], annotations: null, note: null }
    if (base.lib) {
      try {
        discovered = discoverCases({ libraryDir: base.lib, registry: base.casesRegistry, annotations: base.annotations ?? undefined, scanMisplaced: false })
      } catch (e) {
        base.notes.push(`案例发现失败：${e?.message ?? e}`)
      }
    } else {
      // 没有库时也允许 cases registry 里的外部案例（只读）
      try {
        discovered = discoverCases({ libraryDir: '', registry: base.casesRegistry, annotations: null, scanMisplaced: false })
      } catch {
        /* 空集合 */
      }
    }
    const byId = new Map()
    const byLegacy = new Map()
    for (const c of discovered.cases ?? []) {
      if (c?.case_id) byId.set(c.case_id, c)
      if (c?.legacy_ref) byLegacy.set(c.legacy_ref, c)
    }
    base._cases = { discovered, cases: discovered.cases ?? [], byId, byLegacy, issues: discovered.issues ?? [] }
  }
  return base._cases
}

export function loadCaseCached(base, refOrId, { includeInferred = true } = {}) {
  const cache = (base._caseLoads ??= new Map())
  const key = `${includeInferred ? 'i' : 'd'}:${String(refOrId)}`
  if (cache.has(key)) return cache.get(key)
  let res
  try {
    // 复用已发现的案例索引：loadCase 在缺 discovered 时会自行重扫整库；
    // 在“逐案汇总”（state/project/theory 的 case 遍历）里会变成 O(n²) 次发现。
    const discovered = casesOf(base).discovered
    res = loadCase(refOrId, {
      libraryDir: base.lib,
      registry: base.casesRegistry,
      annotations: base.annotations ?? undefined,
      discovered,
      includeInferred,
      validateAnchors: true,
    })
  } catch (e) {
    res = { ok: false, found: false, resolved: false, ref: String(refOrId), issues: [{ level: 'FAIL', code: e?.code ?? 'E_CASE', path: 'case', message: e?.message ?? String(e) }], warnings: [], readonly: true }
  }
  cache.set(key, res)
  return res
}

export function resolveCaseId(base, refOrId) {
  const raw = String(refOrId ?? '').trim()
  if (isCaseId(raw)) return raw
  const p = parseRef(raw)
  if (p.ok && p.kind === 'case' && p.case_id) return p.case_id
  const m = /^case:(c-[0-9a-f]+)$/.exec(raw)
  if (m) return m[1]
  return null
}

// 当前项目（已解析）的 loadProject 结果缓存；失败返回 {ok:false,error}。
export function loadProjectCached(base, pid, { withReadiness = true } = {}) {
  const cache = (base._projectLoads ??= new Map())
  const key = `${withReadiness ? 'r' : 'l'}:${pid}`
  if (cache.has(key)) return cache.get(key)
  let out
  try {
    const p = loadProject(pid, {
      libraryDir: base.lib,
      projectsRegistry: base.projectsRegistry,
      casesRegistry: base.casesRegistry,
      withReadiness,
    })
    out = { ok: true, project: p }
  } catch (e) {
    out = { ok: false, error: e }
  }
  cache.set(key, out)
  return out
}

// 所有已注册且可达的项目 loadProject（列表/同问题/被引用/图用；跳过坏的，不抛）。
export function allProjectReads(base, { withReadiness = false } = {}) {
  const cache = (base._allProjects ??= new Map())
  const key = withReadiness ? 'r' : 'l'
  if (cache.has(key)) return cache.get(key)
  const out = []
  for (const p of base.projectsRegistry?.projects ?? []) {
    if (!p || !isProjectId(p.project_id)) continue
    const r = loadProjectCached(base, p.project_id, { withReadiness })
    if (r.ok) out.push({ project_id: p.project_id, ...r.project })
  }
  cache.set(key, out)
  return out
}

// 锚点解析 ctx：复用已发现的案例与包 digest，避免每次重复哈希/扫盘。
export function anchorCtxOf(base) {
  if (!base._anchorCtx) {
    const t = theoryDocsOf(base)
    const c = casesOf(base)
    base._anchorCtx = {
      libraryDir: base.lib,
      projects: base.projectsRegistry?.projects ?? [],
      registry: base.projectsRegistry,
      casesRegistry: base.casesRegistry,
      cases: c.cases,
      annotations: base.annotations ?? undefined,
      digests: t.digests,
    }
  }
  return base._anchorCtx
}

export function normalizeNodeBase(ref) {
  const raw = String(ref ?? '').trim()
  if (!raw) return ''
  const hash = raw.indexOf('#')
  const base = hash >= 0 ? raw.slice(0, hash) : raw
  if (base.startsWith('theory:')) {
    const rest = base.slice('theory:'.length)
    const at = rest.indexOf('@')
    if (at > 0) {
      const pack = rest.slice(0, at)
      const after = rest.slice(at + 1)
      const slash = after.indexOf('/')
      if (slash > 0) return `theory:${pack}/${after.slice(slash + 1)}`
    }
  }
  return base
}

export function parseNodeKind(ref) {
  const p = parseRef(ref)
  if (!p.ok) return null
  if (p.type === 'anchor') return p.kind
  if (p.type === 'node') return p.kind
  return null
}

// 影响/引用目标解析：目标类型、是否可解析、版本态（current/stale/missing/unpinned）、标题。
export function targetInfo(base, node, recorded, { kindHint = null } = {}) {
  const raw = String(node ?? '').trim()
  const parsed = parseRef(raw)
  const kind = parsed.ok ? parsed.kind ?? (parsed.type === 'node' ? parsed.kind : null) : kindHint
  if (!parsed.ok) {
    return { node: raw, target_kind: kind ?? kindHint ?? null, resolved: false, version_state: 'missing', title: null, current_version: null, reason: 'syntax' }
  }
  let rr = null
  try {
    rr = resolveAnchorRef(raw, anchorCtxOf(base))
  } catch {
    rr = null
  }
  const resolved = Boolean(rr && rr.resolved && rr.anchor_found !== false)
  const currentVersion = rr ? (rr.kind === 'theory' ? rr.current_digest ?? rr.digest ?? null : rr.version ?? null) : null
  const rec = typeof recorded === 'string' && recorded.trim() ? recorded.trim() : null
  let state
  if (!resolved) state = rec || currentVersion ? 'missing' : 'unpinned'
  else if (rr.kind === 'theory') state = (rec && rr.current_digest && rec !== rr.current_digest) || rr.stale ? 'stale' : rec ? 'current' : 'current'
  else state = rec && currentVersion && rec !== currentVersion ? 'stale' : 'current'
  return {
    node: raw,
    target_kind: rr?.kind ?? kind ?? kindHint ?? null,
    resolved,
    version_state: state,
    title: rr?.title ?? null,
    current_version: currentVersion,
    reason: resolved ? null : rr?.reason ?? 'unresolved',
  }
}

// ── 影响（采纳）汇总：项目侧 queryInfluences + 案例侧声明 influences ──

export function adoptionRowsOf(base) {
  if (base._adoption) return base._adoption
  const projectRows = []
  try {
    const q = queryInfluences({ libraryDir: base.lib, projectsRegistry: base.projectsRegistry })
    for (const r of q.rows ?? []) {
      projectRows.push({
        kind: 'project',
        node: r.node,
        role: r.role,
        effect: r.effect,
        evidence: r.evidence,
        counterfactual: r.counterfactual ?? null,
        version: r.version ?? null,
        title: null,
        project_id: r.project_id ?? null,
        project_root: r.project_root ?? null,
        project_name: base.projectsRegistry?.projects?.find((p) => p.project_id === r.project_id)?.name ?? null,
        decision_ref: r.decision,
        decision_id: null,
        decision_title: r.title ?? null,
        decision_rel: r.rel ?? null,
        question_key: r.question_key ?? null,
        decided_at: r.decided_at ?? null,
        generated_at: r.generated_at ?? null,
        trust: null,
        case_id: null,
        case_title: null,
      })
    }
  } catch (e) {
    base.notes.push(`项目影响读取失败：${e?.message ?? e}`)
  }
  const caseRows = []
  const cs = casesOf(base)
  for (const c of cs.cases) {
    if (!c || !c.case_id) continue
    const lc = loadCaseCached(base, c.ref ?? `case:${c.case_id}`, { includeInferred: true })
    if (!lc || !lc.found) continue
    for (const d of lc.decisions ?? []) {
      const declared = Array.isArray(d.declared?.influences) ? d.declared.influences : []
      for (const item of declared) {
        if (!item || typeof item.node !== 'string') continue
        caseRows.push({
          kind: 'case',
          node: item.node,
          role: item.role ?? null,
          effect: item.effect ?? null,
          evidence: item.evidence ?? null,
          counterfactual: item.counterfactual ?? null,
          version: item.version ?? null,
          title: item.title ?? null,
          project_id: null,
          project_root: null,
          project_name: null,
          decision_ref: d.ref ?? null,
          decision_id: d.id ?? null,
          decision_title: d.question ?? lc.title ?? null,
          decision_rel: d.id ? `#${d.id}` : null,
          question_key: d.question_key ?? null,
          decided_at: d.decided_at ?? null,
          generated_at: lc.generated?.at ?? null,
          trust: lc.trust?.tier ?? null,
          case_id: lc.case_id ?? c.case_id,
          case_title: lc.title ?? c.title ?? null,
        })
      }
    }
  }
  // 补全标题/解析/版本态（每行只算一次解析，统一放这里）
  const rows = [...projectRows, ...caseRows].map((row) => {
    const ti = targetInfo(base, row.node, row.version)
    return {
      ...row,
      title: row.title || ti.title || null,
      target_kind: ti.target_kind,
      resolved: ti.resolved,
      version_state: ti.version_state,
      current_version: ti.current_version,
      reason: ti.reason,
    }
  })
  base._adoption = { rows, projectRows, caseRows }
  return base._adoption
}

export function roleTotalsOf(rows) {
  const totals = { decisive: 0, constraint: 0, option: 0, framing: 0, post_hoc: 0 }
  for (const r of rows) if (r.role && Object.prototype.hasOwnProperty.call(totals, r.role)) totals[r.role] += 1
  return totals
}

// 同问题索引：所有可达项目的决策 + 全部案例决定/案例级 sidecar 键；按 question_key 精确分组。
export function questionIndex(base) {
  if (base._qIndex) return base._qIndex
  const index = new Map()
  const add = (key, item) => {
    if (typeof key !== 'string' || !key.trim()) return
    if (!index.has(key)) index.set(key, [])
    index.get(key).push(item)
  }
  for (const proj of allProjectReads(base, { withReadiness: false })) {
    for (const d of proj.decisions ?? []) {
      if (typeof d.question_key !== 'string' || !d.question_key.trim()) continue
      add(d.question_key, {
        ref: d.ref,
        kind: 'project',
        title: d.title,
        choice: d.choice ?? null,
        has_outcome: Boolean(d.outcome && d.outcome.observed),
        outcome: d.outcome ?? null,
        review: d.review ?? null,
        when_better: d.review?.when_other_better ?? null,
        project_id: proj.project_id,
        project_name: proj.name ?? null,
        source: 'declared',
      })
    }
  }
  const cs = casesOf(base)
  for (const c of cs.cases) {
    if (!c || !c.case_id) continue
    const lc = loadCaseCached(base, c.ref ?? `case:${c.case_id}`, { includeInferred: true })
    if (!lc || !lc.found) continue
    const decisionKeys = new Set()
    for (const d of lc.decisions ?? []) {
      const key = d.question_key
      if (typeof key === 'string' && key.trim()) {
        decisionKeys.add(key)
        add(key, {
          ref: d.ref ?? `case:${lc.case_id}#${d.id}`,
          kind: 'case',
          title: lc.title,
          decision_id: d.id,
          choice: d.choice ?? null,
          has_outcome: Boolean(d.outcome && d.outcome.observed),
          outcome: d.outcome ?? null,
          review: d.review ?? null,
          when_better: d.review?.when_other_better ?? null,
          question_key_source: d.question_key_source ?? 'declared',
          case_id: lc.case_id,
          case_title: lc.title,
          source: d.question_key_source ?? 'declared',
        })
      }
    }
    for (const qk of lc.question_keys ?? []) {
      const key = qk?.key
      if (typeof key !== 'string' || !key.trim()) continue
      // 案例级 sidecar 键（无决定对应）也进索引；已有决定级条目的键不重复加。
      if (decisionKeys.has(key)) continue
      add(key, {
        ref: `case:${lc.case_id}`,
        kind: 'case',
        title: lc.title,
        decision_id: null,
        choice: null,
        has_outcome: false,
        outcome: null,
        review: null,
        when_better: null,
        question_key_source: qk.source ?? (qk.inferred ? 'inferred' : 'declared'),
        case_level: true,
        case_id: lc.case_id,
        case_title: lc.title,
        source: qk.source ?? 'inferred',
        evidence: Array.isArray(qk.evidence) ? qk.evidence : [],
      })
    }
  }
  base._qIndex = index
  return index
}

// 查阅（consultation）汇总：查阅≠采纳，永不混算。
export function consultationOf(base, { projectId = null, refs = null } = {}) {
  let summary
  try {
    summary = summarizeActivity(projectId ? { projectId } : {})
  } catch {
    summary = { byRef: {}, byKind: { find: 0, open: 0, search: 0 }, bySource: { tool: 0, panel: 0, command: 0 }, total: 0 }
  }
  const out = {
    byRef: summary.byRef ?? {},
    byKind: summary.byKind ?? { find: 0, open: 0, search: 0 },
    bySource: summary.bySource ?? { tool: 0, panel: 0, command: 0 },
    total: summary.total ?? 0,
  }
  if (Array.isArray(refs)) {
    const wanted = new Set(refs)
    const byRef = {}
    let total = 0
    for (const [ref, slot] of Object.entries(out.byRef)) {
      if (wanted.has(ref) || wanted.has(`${ref}#`)) {
        byRef[ref] = slot
        total += slot.count
      }
    }
    out.byRef = byRef
    out.total = total
  }
  return out
}

// 对某个节点（理论/案例）的查阅汇总：activity 的 refs 里按规范化节点匹配（含锚点/决定）。
export function consultationForNode(base, node) {
  const norm = normalizeNodeBase(node)
  const summary = consultationOf(base)
  const byRef = {}
  let count = 0
  let lastTs = null
  const kinds = {}
  const sources = {}
  for (const [ref, slot] of Object.entries(summary.byRef)) {
    if (normalizeNodeBase(ref) !== norm) continue
    byRef[ref] = slot
    count += slot.count
    for (const [k, v] of Object.entries(slot.kinds ?? {})) kinds[k] = (kinds[k] ?? 0) + v
    for (const [k, v] of Object.entries(slot.sources ?? {})) sources[k] = (sources[k] ?? 0) + v
    if (!lastTs || String(slot.last_ts ?? '') > String(lastTs)) lastTs = slot.last_ts ?? null
  }
  return { count, last_ts: lastTs, kinds, sources, byRef }
}

// 打开/检索日志：best-effort；失败只把 note 写进返回，不让请求失败。
export function logActivity(base, entry, notes) {
  try {
    const ok = appendActivity({ ...entry, source: 'panel' })
    if (!ok && Array.isArray(notes)) notes.push('activity 写失败（只影响查阅统计，不影响本次结果）')
    return ok
  } catch {
    if (Array.isArray(notes)) notes.push('activity 写失败（只影响查阅统计，不影响本次结果）')
    return false
  }
}

export function currentProjectId(base, { session = null, project = null } = {}) {
  const sel = resolveSelection(base, { session, project })
  return sel.current?.project_id ?? null
}

export function truthy(v) {
  return v === true || v === 1 || v === '1' || v === 'true'
}

export { parseRef, isProjectId, isCaseId, isPackName }

export function splitCsv(v, { max = 24 } = {}) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean).slice(0, max)
  const raw = String(v ?? '').trim()
  if (!raw) return []
  return raw
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max)
}

// 简单词面词：用于 OOV 提示（与检索同一 tokenizer，避免两套切词）。
export function queryTokens(q) {
  return [...new Set(tokens(String(q ?? '').toLowerCase()))]
}

export { resolveAnchorRef, inspectAt, computeReadiness, checkWeb, overlayFor, appendOverlayOp, listProjects, readActivity, theorySummary, packMetaOf, findConcepts }
