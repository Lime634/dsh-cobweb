// P5 面板模型：/okf/net 的只读拼装（state/project/case/theory/search/anchor）+ overlay 写。
//
// 读取全部复用 I1 的 loader（loadProject / discoverCases / loadCase / queryInfluences / readActivity /
// summarizeActivity / overlayFor / appendOverlayOp / computeReadiness / inspectAt）与 I2 的 findConcepts；
// 不另写扫描、不写项目/案例/理论/basis；只有 applyOverlay 经 appendOverlayOp 写用户 overlay。
// 详情端点（case/theory/anchor/search）记 activity（source:'panel'，best-effort）；state/project/graph 不记。

import fs from 'node:fs'
import path from 'node:path'

import {
  SCHEMA,
  ROLE_KEYS,
  TRUST_LABEL,
  NetError,
  netError,
  nowIso,
  resolveLib,
  libraryInfo,
  readBase,
  resolveSelection,
  sessionIdOf,
  theoryDocsOf,
  casesOf,
  loadCaseCached,
  loadProjectCached,
  allProjectReads,
  anchorCtxOf,
  normalizeNodeBase,
  targetInfo,
  adoptionRowsOf,
  roleTotalsOf,
  questionIndex,
  consultationOf,
  consultationForNode,
  logActivity,
  currentProjectId,
  truthy,
  splitCsv,
  queryTokens,
  resolveAnchorRef,
  inspectAt,
  computeReadiness,
  listProjects,
  readActivity,
  overlayFor,
  appendOverlayOp,
  invalidateNetCache,
  findConcepts,
  parseRef,
  isCaseId,
  isPackName,
} from './core.js'

export { NetError, SCHEMA }

const ok = (extra) => ({ schema: SCHEMA, ok: true, as_of: nowIso(), ...extra })

function roleCountsOf(rows) {
  const out = {}
  for (const k of ROLE_KEYS) out[k] = 0
  for (const r of rows) if (r.role && Object.prototype.hasOwnProperty.call(out, r.role)) out[r.role] += 1
  return out
}

function shortId(id) {
  const s = String(id ?? '')
  if (!s) return ''
  if (s.startsWith('p-')) return `${s.slice(0, 6)}…${s.slice(-4)}`
  return s
}

function anchorView(a, lp) {
  const impl = (lp.implements ?? []).filter((x) => x.from === a.ref).map((x) => ({ ref: x.ref, title: x.title ?? null, resolved: x.resolved !== false, target_kind: x.target_kind ?? null }))
  return {
    ref: a.ref,
    at: a.at ?? null,
    kind: a.kind ?? null,
    note: a.note ?? null,
    from: a.from ?? null,
    resolved: a.resolved !== false,
    fragment_ok: a.fragment_found === false ? false : a.resolved !== false,
    target_found: a.target_found !== false,
    line: a.line ?? null,
    implements: impl,
  }
}

function methodsOf(lp) {
  const out = []
  for (const c of lp.concepts ?? []) {
    const anchors = (c.anchors ?? []).map((a) => anchorView(a, lp))
    if (!anchors.length) continue
    out.push({ concept: c.ref, rel: c.rel, title: c.title, type: c.type, anchors })
  }
  return out
}

function decisionView(d, lp) {
  const influences = (d.influences ?? []).map((i) => ({
    node: i.node,
    title: i.title ?? null,
    target_kind: i.target_kind ?? null,
    role: i.role ?? null,
    effect: i.effect ?? null,
    evidence: i.evidence ?? null,
    counterfactual: i.counterfactual ?? null,
    version: i.version ?? null,
    current_version: i.current_version ?? null,
    resolved: i.resolved !== false,
    version_state: i.version_state ?? null,
    reason: i.reason ?? null,
  }))
  const cites = (lp.cites ?? [])
    .filter((c) => c.from === d.ref)
    .map((c) => ({ ref: c.ref, title: c.title ?? null, kind: c.kind ?? null, via: c.via ?? 'refs', resolved: c.resolved !== false }))
  const anchors = (d.anchors ?? []).map((a) => anchorView(a, lp))
  const alternatives = Array.isArray(d.alternatives) ? d.alternatives : null
  const outcome = d.outcome ?? null
  const review = d.review ?? null
  return {
    ref: d.ref,
    rel: d.rel ?? null,
    title: d.title,
    description: d.description ?? null,
    status: d.status ?? null,
    question_key: d.question_key ?? null,
    question: d.question ?? null,
    options: Array.isArray(d.options) ? d.options : null,
    choice: d.choice ?? null,
    why: d.why ?? null,
    decided_at: d.decided_at ?? null,
    superseded_by: d.superseded_by ?? null,
    influences,
    alternatives,
    outcome,
    review,
    cites,
    anchors,
    flags: {
      question_key: Boolean(d.question_key),
      options: Array.isArray(d.options) && d.options.length > 0,
      choice: Boolean(d.choice),
      why: Boolean(d.why),
      influences: influences.length > 0,
      decisive: influences.some((i) => i.role === 'decisive'),
      alternatives: Boolean(alternatives && alternatives.length),
      outcome: Boolean(outcome && outcome.observed),
      review: Boolean(review && review.verdict),
      anchors: anchors.length > 0,
      decided_at: Boolean(d.decided_at),
    },
  }
}

function sortDecisions(list) {
  const score = (d) => {
    const f = d.flags ?? {}
    return (f.question_key ? 8 : 0) + (f.choice ? 4 : 0) + (f.why ? 4 : 0) + (f.influences ? 4 : 0) + (f.outcome ? 2 : 0) + (f.decided_at ? 2 : 0) + (f.alternatives ? 1 : 0)
  }
  return [...list].sort((a, b) => {
    const s = score(b) - score(a)
    if (s) return s
    const ta = a.decided_at ? Date.parse(a.decided_at) : Number.NEGATIVE_INFINITY
    const tb = b.decided_at ? Date.parse(b.decided_at) : Number.NEGATIVE_INFINITY
    if (ta !== tb) return tb - ta
    return String(a.ref).localeCompare(String(b.ref))
  })
}

// ── GET /okf/net/state ────────────────────────────────────────────────

export function buildState(env, params = {}) {
  const base = readBase(env)
  const { lib, library } = libraryInfo(env, base.lib)
  const session = sessionIdOf(params.session)
  const sel = resolveSelection(base, { session, project: params.project })
  let listed = { projects: [], issues: [], note: null }
  try {
    listed = listProjects({ session, withCounts: true, projectsRegistry: base.projectsRegistry })
  } catch (e) {
    base.notes.push(`项目列表读取失败：${e?.message ?? e}`)
  }
  const curPid = sel.current?.project_id ?? null
  const projects = (listed.projects ?? []).map((p) => ({
    project_id: p.project_id,
    name: p.name ?? '',
    root: p.root ?? null,
    roots: Array.isArray(p.roots) ? p.roots : p.root ? [p.root] : [],
    last_used_at: p.last_used_at ?? null,
    reachable: p.reachable !== false && !p.missing,
    current: p.project_id === curPid,
    concept_count: p.concept_count ?? null,
    decision_count: p.decision_count ?? null,
    issue_count: p.issue_count ?? { fail: 0, warn: 0 },
  }))

  // 就绪度一次算出案例/决定数；不再在 state 里另跑一遍 casesOf + loadCaseCached。
  // 读一次全库案例并校验锚点是这里最贵的部分，重复一遍没有意义。
  let rr = null
  try {
    rr = computeReadiness({ libraryDir: lib, registry: base.projectsRegistry, casesRegistry: base.casesRegistry, annotations: base.annotations ?? undefined })
  } catch (e) {
    base.notes.push(`就绪度计算失败：${e?.message ?? e}`)
  }
  let caseCount = rr ? rr.cases.total : 0
  let caseDecisions = rr ? rr.decisions.case.total : 0
  if (!rr) {
    // 兜底：只有 readiness 计算失败时才逐案计数。
    try {
      for (const c of casesOf(base).cases) {
        caseCount += 1
        const lc = loadCaseCached(base, c.ref ?? `case:${c.case_id}`, { includeInferred: true })
        if (lc?.found) caseDecisions += lc.decisions?.length ?? 0
      }
    } catch (e) {
      base.notes.push(`案例计数失败：${e?.message ?? e}`)
    }
  }
  let theoryNodes = 0
  let packCount = 0
  try {
    const t = theoryDocsOf(base)
    theoryNodes = t.summary?.nodes ?? t.docs.length
    packCount = t.summary?.packs?.length ?? t.byPack.size
  } catch (e) {
    base.notes.push(`理论计数失败：${e?.message ?? e}`)
  }

  const readiness = rr
    ? {
        project: {
          total: rr.project.total,
          concepts: rr.project.concepts,
          with_anchors: rr.project.concepts_with_anchors,
          decisions: rr.project.decisions,
          influences: rr.decisions.project.declared.influences,
          alternatives: rr.decisions.project.declared.alternatives,
          outcome: rr.decisions.project.declared.outcome,
          decided_at: rr.decisions.project.declared.decided_at,
        },
        cases: {
          total: rr.cases.total,
          decisions: rr.decisions.case.total,
          question_keys: rr.cases.declared.question_keys,
          anchors: rr.cases.declared.anchors,
        },
      }
    : null

  return ok({
    library,
    projects,
    resolution: sel.resolution,
    current: sel.current,
    binding: sel.binding,
    default: sel.default,
    stale: sel.stale,
    counts: {
      projects: projects.length,
      cases: caseCount,
      case_decisions: caseDecisions,
      theories: theoryNodes,
      packs: packCount,
    },
    readiness,
    sample: false,
    notes: [...base.notes, ...(listed.issues ?? []).map((i) => i.message ?? String(i)), ...(listed.note ? [listed.note] : [])],
  })
}

// ── GET /okf/net/project ──────────────────────────────────────────────

function basisView(base, lp) {
  const t = theoryDocsOf(base)
  const cs = casesOf(base)
  const raw = lp.basis?.basis ?? { theory: [], cases: [] }
  const theory = (raw.theory ?? []).map((x) => {
    const pack = x.pack
    const current = t.digests[pack] ?? t.summary?.packs?.find((p) => p.pack === pack)?.digest ?? null
    const state = !current ? 'missing' : x.digest && current !== x.digest ? 'stale' : 'current'
    return {
      pack,
      digest: x.digest ?? null,
      title: x.title ?? t.byPack.get(pack)?.[0]?.pack_title ?? pack,
      url: x.url ?? null,
      current_digest: current,
      state,
    }
  })
  const cases = (raw.cases ?? []).map((x) => {
    const rec = cs.byId.get(x.case_id) ?? (x.legacy_ref ? cs.byLegacy.get(x.legacy_ref) : null)
    let resolved = false
    let currentVersion = null
    let trust = null
    let title = x.title ?? ''
    let state = 'missing'
    if (rec) {
      const lc = loadCaseCached(base, rec.ref ?? `case:${x.case_id}`, { includeInferred: true })
      if (lc?.found) {
        resolved = true
        currentVersion = lc.version ?? null
        trust = lc.trust?.tier ?? null
        title = lc.title ?? title
        if (x.file_sha256 && currentVersion && currentVersion.startsWith('casefile:')) {
          state = x.file_sha256 === currentVersion.slice('casefile:'.length) ? 'current' : 'stale'
        } else if (x.fingerprint && currentVersion && currentVersion.startsWith('snapshot:')) {
          state = currentVersion === `snapshot:${x.fingerprint}` ? 'current' : 'stale'
        } else {
          state = 'current'
        }
      }
    }
    return {
      case_id: x.case_id ?? rec?.case_id ?? null,
      title,
      fingerprint: x.fingerprint ?? null,
      file_sha256: x.file_sha256 ?? null,
      legacy_ref: x.legacy_ref ?? null,
      url: x.url ?? null,
      resolved,
      trust: trust ?? null,
      state,
    }
  })
  return { theory, cases }
}

function basisStateFor(row, basis, lp) {
  const base = normalizeNodeBase(row.node)
  if (base.startsWith('theory:')) {
    const p = parseRef(row.node)
    const pack = p.ok && p.kind === 'theory' ? p.pack : (/^theory:([a-z0-9][a-z0-9-]*)\//.exec(base)?.[1] ?? null)
    const hit = basis.theory.find((x) => x.pack === pack)
    return hit ? hit.state : 'local'
  }
  if (base.startsWith('case:')) {
    const id = base.slice('case:'.length)
    const hit = basis.cases.find((x) => x.case_id === id)
    return hit ? hit.state : 'local'
  }
  return 'local'
}

function adoptionView(base, lp, pid, basis) {
  const all = adoptionRowsOf(base).rows.filter((r) => r.kind === 'project' && r.project_id === pid)
  const groups = new Map()
  for (const r of all) {
    const key = normalizeNodeBase(r.node)
    if (!groups.has(key)) {
      groups.set(key, { ref: key, node: r.node, kind: r.target_kind ?? null, title: r.title ?? null, roles: {}, decisions: [], details: [], _decisionSet: new Set() })
    }
    const g = groups.get(key)
    if (!g.title && r.title) g.title = r.title
    if (r.role) g.roles[r.role] = (g.roles[r.role] ?? 0) + 1
    if (r.decision_ref && !g._decisionSet.has(r.decision_ref)) {
      g._decisionSet.add(r.decision_ref)
      g.decisions.push(r.decision_ref)
    }
    g.details.push({
      node: r.node,
      decision_ref: r.decision_ref,
      decision_title: r.decision_title,
      question_key: r.question_key ?? null,
      role: r.role,
      effect: r.effect,
      evidence: r.evidence,
      counterfactual: r.counterfactual ?? null,
      version: r.version ?? null,
      version_state: r.version_state ?? null,
      decided_at: r.decided_at ?? null,
    })
  }
  const rows = [...groups.values()].map((g) => {
    const { _decisionSet, ...rest } = g
    return {
      ...rest,
      basis_state: rest.kind === 'theory' || rest.kind === 'case' ? basisStateFor({ node: rest.node }, basis, lp) : 'local',
      role_totals: roleCountsOf(g.details),
    }
  })
  return { rows, total: all.length }
}

function consultationView(base, pid, adoption) {
  const c = consultationOf(base, { projectId: pid })
  const adopted = new Set((adoption?.rows ?? []).map((r) => r.ref))
  const byRef = {}
  for (const [ref, slot] of Object.entries(c.byRef ?? {})) {
    const baseRef = normalizeNodeBase(ref)
    byRef[ref] = { ...slot, adopted: adopted.has(baseRef), basis_state: null }
  }
  return { byRef, byKind: c.byKind, bySource: c.bySource, total: c.total }
}

function readinessView(lp) {
  const rr = lp.readiness ?? null
  const total = (lp.decisions ?? []).length
  let declared = rr?.decisions?.project?.declared ?? null
  if (!declared) {
    declared = {
      question_key: 0,
      options: 0,
      choice: 0,
      why: 0,
      influences: 0,
      decisive: 0,
      alternatives: 0,
      anchors: 0,
      decided_at: 0,
      outcome: 0,
      review: 0,
      review_judged: 0,
    }
    for (const d of lp.decisions ?? []) {
      const f = d.flags ?? {}
      for (const k of ['question_key', 'options', 'choice', 'why', 'influences', 'alternatives', 'outcome', 'review', 'anchors', 'decided_at']) {
        if (f[k]) declared[k] += 1
      }
      if (f.decisive) declared.decisive += 1
      if (d.review && d.review.verdict && d.review.verdict !== '未知') declared.review_judged += 1
    }
  }
  const anchored = (lp.concepts ?? []).filter((c) => (c.anchors?.length ?? 0) > 0).length
  return {
    decisions: { total, declared },
    concepts: { total: (lp.concepts ?? []).length, with_anchors: anchored },
    cases: rr?.cases
      ? { total: rr.cases.total, questions: rr.cases.declared.question_keys, anchors: rr.cases.declared.anchors, decisions: rr.decisions.case.total }
      : null,
  }
}

function healthView(lp, basis) {
  const check = lp.check ?? { ok: true, fail: 0, warn: 0, issues: [], warnings: [] }
  const issues = Array.isArray(check.issues) ? check.issues : []
  const anchorIssues = issues.filter((i) => /ANCHOR|IMPLEMENTS/.test(String(i.code ?? '')))
  const basisStale = [
    ...basis.theory.filter((x) => x.state !== 'current').map((x) => ({ kind: 'theory', ref: `theory:${x.pack}`, pack: x.pack, state: x.state, title: x.title })),
    ...basis.cases.filter((x) => x.state !== 'current').map((x) => ({ kind: 'case', ref: `case:${x.case_id}`, case_id: x.case_id, state: x.state, title: x.title })),
  ]
  const unregistered = basisStale.filter((x) => x.state === 'missing')
  return {
    check: { ok: Boolean(check.ok), fail: check.fail ?? 0, warn: check.warn ?? 0, issues },
    anchor_issues: anchorIssues,
    unregistered,
    basis_stale: basisStale,
  }
}

function activityView(base, pid, consultation) {
  let rows = []
  let total = 0
  try {
    const r = readActivity({ projectId: pid, limit: 10 })
    rows = [...(r.rows ?? [])].reverse().map((x) => ({ ts: x.ts, kind: x.kind, source: x.source, scope: x.scope, query: x.query ?? null, refs: x.refs ?? [] }))
    total = r.total ?? rows.length
  } catch (e) {
    base.notes.push(`activity 读取失败：${e?.message ?? e}`)
  }
  return { recent: rows, total, truncated: total > rows.length, byKind: consultation?.byKind ?? null, bySource: consultation?.bySource ?? null }
}

function overlayView(base, scope) {
  try {
    const r = overlayFor(scope, { libraryDir: base.lib, ...anchorCtxOf(base) })
    return { ...r.overlay, issues: r.issues ?? [] }
  } catch (e) {
    base.notes.push(`overlay 读取失败：${e?.message ?? e}`)
    return { schema: 'dsh-cobweb/overlay@1', scope, updated_at: null, note_seq: 0, edges: [], notes: [], pinned: [], issues: [{ level: 'WARN', code: 'E_OVERLAY_READ', path: 'overlay', message: `overlay 读取失败：${e?.message ?? e}` }] }
  }
}

function projectScopes(base) {
  const out = []
  for (const p of base.projectsRegistry?.projects ?? []) {
    if (p && typeof p.project_id === 'string' && p.project_id.startsWith('p-')) out.push({ kind: 'project', id: p.project_id })
  }
  return out
}

// 详情页的 overlay：读本 scope + 本机注册项目的 scope（关系页把推断/个人边写在项目 scope 里），
// 只留触碰当前对象（案例/理论/锚点）的边、笔记、置顶；读失败只降级并记 issues，不拖垮详情。
function overlayMerged(base, ownScope, { touch = null, includeProjects = true } = {}) {
  const scopes = [ownScope]
  if (includeProjects) {
    for (const sc of projectScopes(base)) {
      if (!(sc.kind === ownScope.kind && sc.id === ownScope.id)) scopes.push(sc)
    }
  }
  const merged = {
    schema: 'dsh-cobweb/overlay@1',
    scope: ownScope,
    updated_at: null,
    note_seq: 0,
    edges: [],
    notes: [],
    pinned: [],
    issues: [],
    sources: [],
  }
  let latest = null
  const keep = (ref) => (typeof touch === 'function' ? touch(ref) : true)
  for (const sc of scopes) {
    let r
    try {
      r = overlayFor(sc, { libraryDir: base.lib, ...anchorCtxOf(base) })
    } catch (e) {
      merged.issues.push({ level: 'WARN', code: 'E_OVERLAY_READ', path: 'overlay', message: `overlay 读取失败（${sc.kind}:${sc.id}）：${e?.message ?? e}` })
      continue
    }
    const ov = r.overlay ?? { edges: [], notes: [], pinned: [], updated_at: null }
    const issues = r.issues ?? []
    for (const it of issues) merged.issues.push(it)
    merged.sources.push({ scope: sc, updated_at: ov.updated_at ?? null, edges: (ov.edges ?? []).length, issues: issues.length })
    if (ov.updated_at && (!latest || String(ov.updated_at) > String(latest))) latest = ov.updated_at
    for (const e of ov.edges ?? []) {
      if (!touch || keep(e.from) || keep(e.to)) merged.edges.push({ ...e, overlay_scope: sc, scope_kind: sc.kind })
    }
    for (const n of ov.notes ?? []) if (!touch || keep(n.node)) merged.notes.push({ ...n, overlay_scope: sc })
    for (const p of ov.pinned ?? []) if (!touch || keep(p)) merged.pinned.push(p)
    if ((ov.note_seq ?? 0) > merged.note_seq) merged.note_seq = ov.note_seq ?? 0
  }
  merged.updated_at = latest
  return merged
}

export function buildProject(env, params = {}) {
  const base = readBase(env)
  const session = sessionIdOf(params.session)
  const sel = resolveSelection(base, { session, project: params.project })
  if (!sel.current) {
    throw netError('E_NO_PROJECT', sel.stale ? `当前项目不可用（${sel.stale.reason}）；不自动回落到别的项目` : '还没有当前项目：先选择或 /cobweb project init', {
      status: 409,
      detail: sel.stale ? { stale: true, source: sel.stale.source, reason: sel.stale.reason, project_id: sel.stale.project_id } : { stale: false, source: sel.resolution.source },
    })
  }
  const pid = sel.current.project_id
  const r = loadProjectCached(base, pid, { withReadiness: true })
  if (!r.ok) {
    const e = r.error ?? {}
    const staleReason = e.reason ?? (String(e.code ?? '').includes('BASIS') ? 'basis_invalid' : e.code === 'E_ROOT' ? 'missing_root' : 'unregistered')
    throw netError('E_NO_PROJECT', `当前项目读取失败：${e.message ?? 'unknown'}`, {
      status: 409,
      detail: { stale: true, source: sel.resolution.source, reason: staleReason, project_id: pid },
    })
  }
  const lp = r.project
  const basis = basisView(base, lp)
  const decisions = sortDecisions((lp.decisions ?? []).map((d) => decisionView(d, lp)))
  const methods = methodsOf(lp)
  const adoption = adoptionView(base, lp, pid, basis)
  const consultation = consultationView(base, pid, adoption)
  const readiness = readinessView({ ...lp, decisions })
  const health = healthView(lp, basis)
  const activity = activityView(base, pid, consultation)
  const overlay = overlayView(base, { kind: 'project', id: pid })
  return ok({
    project: lp.project,
    basis,
    methods,
    decisions,
    adoption: { rows: adoption.rows, total: adoption.total },
    consultation,
    readiness,
    health,
    activity,
    overlay,
    notes: [...base.notes, ...(lp.notes ?? []), ...(overlay.issues ?? []).filter((i) => i.level === 'WARN').map((i) => i.message ?? String(i))],
  })
}

// ── GET /okf/net/case ─────────────────────────────────────────────────

function anchorBrief(a, caseId) {
  return {
    ref: a.ref ?? (caseId && a.id ? `case:${caseId}#${a.id}` : null),
    id: a.id ?? null,
    at: a.at ?? null,
    kind: a.kind ?? null,
    note: a.note ?? null,
    from: a.from ?? null,
    resolved: a.resolved !== false,
    fragment_ok: a.fragment_found === false ? false : a.resolved !== false,
    target_found: a.target_found !== false,
    inferred: Boolean(a.inferred),
    line: a.line ?? null,
    url: a.url ?? null,
  }
}

function mapInfluences(base, list) {
  return (Array.isArray(list) ? list : [])
    .map((item) => {
      if (!item || typeof item.node !== 'string') return null
      const ti = targetInfo(base, item.node, item.version)
      return {
        node: item.node,
        title: item.title || ti.title || null,
        target_kind: ti.target_kind,
        role: item.role ?? null,
        effect: item.effect ?? null,
        evidence: item.evidence ?? null,
        counterfactual: item.counterfactual ?? null,
        version: item.version ?? null,
        resolved: ti.resolved,
        version_state: ti.version_state,
        current_version: ti.current_version,
        reason: ti.reason,
      }
    })
    .filter(Boolean)
}

function resolveCiteView(base, rawRef) {
  const raw = String(rawRef ?? '').trim()
  const p = parseRef(raw)
  if (!p.ok) return { ref: raw, kind: null, title: null, resolved: false }
  if (p.type === 'url') return { ref: raw, kind: 'url', title: null, resolved: true }
  if (p.type === 'legacy') {
    const t = theoryDocsOf(base)
    const c = casesOf(base)
    const doc = t.byKey.get(raw)
    const rec = c.byLegacy.get(raw)
    if (doc) return { ref: raw, kind: 'theory', title: doc.title, resolved: true }
    if (rec) return { ref: raw, kind: 'case', title: rec.title, resolved: true }
    return { ref: raw, kind: raw.startsWith('ui-design') || raw.includes('/cases/') ? 'case' : 'theory', title: null, resolved: false }
  }
  const ti = targetInfo(base, raw, null)
  return { ref: raw, kind: ti.target_kind, title: ti.title, resolved: ti.resolved }
}

export function buildCase(env, params = {}) {
  const base = readBase(env)
  // 只读调用方（如 /okf/entry 条目页）可传 noActivity:true 跳过 open 记录；返回形状不变。
  const noActivity = truthy(params.noActivity)
  const raw = String(params.ref ?? '').trim()
  if (!raw) throw netError('E_ARGS', '缺少 ref（形如 case:<id> 或 case:<id>#dN）', { status: 400 })
  const p = parseRef(raw)
  if (!p.ok) throw netError('E_ARGS', `ref 非法：${p.message ?? raw}`, { status: 400 })
  let caseId = null
  let focus = null
  if (p.type === 'node' && p.kind === 'case') {
    caseId = p.case_id
  } else if (p.type === 'anchor' && p.kind === 'case') {
    if (p.anchor.type === 'a') throw netError('E_ARGS', '案例锚点请用 /okf/net/anchor?ref=…#aN', { status: 400 })
    caseId = p.case_id
    focus = `d${p.anchor.n}`
  } else {
    throw netError('E_ARGS', 'ref 必须是 case:<id>（可带 #dN）', { status: 400 })
  }
  const cs = casesOf(base)
  if (!cs.byId.has(caseId)) throw netError('E_NOT_FOUND', `案例不存在：case:${caseId}`, { status: 404 })
  const lc = loadCaseCached(base, `case:${caseId}`, { includeInferred: true })
  if (!lc || !lc.found) throw netError('E_NOT_FOUND', `案例读不出：case:${caseId}`, { status: 404 })
  if (focus) {
    const n = Number(focus.slice(1))
    const count = lc.decisions?.length ?? 0
    if (!(n >= 1 && n <= count)) throw netError('E_NOT_FOUND', `决定不存在：case:${caseId}#${focus}（该案例有 ${count} 个决定）`, { status: 404 })
  }

  const declaredAlignments = []
  for (const d of lc.decisions ?? []) {
    const rawInfs = Array.isArray(d.declared?.influences) ? d.declared.influences : []
    for (const item of rawInfs) {
      if (!item || typeof item.node !== 'string') continue
      const ti = targetInfo(base, item.node, item.version)
      declaredAlignments.push({
        node: item.node,
        title: item.title || ti.title || null,
        role: item.role ?? null,
        effect: item.effect ?? null,
        evidence: item.evidence ?? null,
        counterfactual: item.counterfactual ?? null,
        version: item.version ?? null,
        target_kind: ti.target_kind,
        resolved: ti.resolved,
        version_state: ti.version_state,
        via: `decision:#${d.id}`,
        decision_id: d.id,
        question_key: d.question_key ?? null,
        inferred: false,
      })
    }
  }
  const inferredAlignments = []
  for (const d of lc.decisions ?? []) {
    if (!(d.inferred_fields ?? []).includes('influences')) continue
    for (const item of Array.isArray(d.influences) ? d.influences : []) {
      if (!item || typeof item.node !== 'string') continue
      const ti = targetInfo(base, item.node, item.version)
      inferredAlignments.push({
        node: item.node,
        title: item.title || ti.title || null,
        role: item.role ?? null,
        effect: item.effect ?? null,
        evidence: item.evidence ?? null,
        counterfactual: item.counterfactual ?? null,
        version: item.version ?? null,
        target_kind: ti.target_kind,
        resolved: ti.resolved,
        version_state: ti.version_state,
        via: `decision:#${d.id}`,
        decision_id: d.id,
        source: 'sidecar',
        inferred: true,
        by: d.annotation?.by ?? null,
        at: d.annotation?.annotated_at ?? null,
      })
    }
  }

  const overlay = overlayMerged(base, { kind: 'case', id: caseId }, { touch: (ref) => normalizeNodeBase(ref) === `case:${caseId}` })
  for (const e of overlay.edges ?? []) {
    const kind = e.kind === 'related' ? 'related' : 'aligns_with'
    const a = `case:${caseId}`
    const other = normalizeNodeBase(e.from) === a ? e.to : normalizeNodeBase(e.to) === a ? e.from : null
    if (!other) continue
    const ti = targetInfo(base, other, null)
    inferredAlignments.push({
      node: other,
      title: ti.title,
      role: null,
      effect: null,
      evidence: Array.isArray(e.evidence) ? e.evidence : [],
      note: e.note ?? null,
      kind,
      target_kind: ti.target_kind,
      resolved: ti.resolved,
      version_state: ti.version_state,
      via: 'overlay',
      source: 'overlay',
      inferred: true,
      personal: kind === 'related',
      by: e.by ?? null,
      at: e.at ?? null,
    })
  }

  const caseDecisions = (lc.decisions ?? []).map((d) => ({
    ref: d.ref ?? `case:${caseId}#${d.id}`,
    id: d.id,
    question: d.question ?? null,
    question_key: d.question_key ?? null,
    question_key_source: d.question_key_source ?? 'none',
    options: Array.isArray(d.options) ? d.options : null,
    choice: d.choice ?? null,
    why: d.why ?? null,
    decided_at: d.decided_at ?? null,
    influences: mapInfluences(base, d.influences),
    alternatives: Array.isArray(d.alternatives) ? d.alternatives : null,
    outcome: d.outcome ?? null,
    review: d.review ?? null,
    anchors: Array.isArray(d.anchors) ? d.anchors.map((a, i) => anchorBrief({ ...a, ref: a.ref ?? `case:${caseId}#a${i + 1}` }, caseId)) : null,
    inferred_fields: Array.isArray(d.inferred_fields) ? d.inferred_fields : [],
    question_key_inferred: Boolean(d.inferred?.question_key),
  }))

  const questionKeys = (lc.question_keys ?? []).map((q) => ({
    key: q.key,
    source: q.source ?? (q.inferred ? 'inferred' : 'declared'),
    evidence: Array.isArray(q.evidence) ? q.evidence : [],
    decision: q.decision ?? null,
    inferred: Boolean(q.inferred),
  }))

  // 同问题：同 key（精确字符串）；只并排展示，不排名；跨项目上限 12/键
  const qidx = questionIndex(base)
  const sameQuestion = []
  const seenKeys = new Set()
  for (const qk of questionKeys) {
    if (seenKeys.has(qk.key)) continue
    seenKeys.add(qk.key)
    // 同问题“其他做法”不把本案例的案例级条目录成先例（自身决定仍保留；见 net-api 测试）。
    const items = (qidx.get(qk.key) ?? [])
      .filter((it) => !(it.kind === 'case' && it.case_level === true && (it.case_id ?? null) === caseId))
      .slice(0, 12)
      .map((it) => ({
      ref: it.ref,
      kind: it.kind,
      title: it.title,
      choice: it.choice ?? null,
      has_outcome: Boolean(it.has_outcome),
      outcome: it.outcome ?? null,
      review: it.review ?? null,
      when_better: it.when_better ?? null,
      question_key_source: it.question_key_source ?? (it.kind === 'project' ? 'declared' : undefined),
      case_level: Boolean(it.case_level),
      project_id: it.project_id ?? null,
      case_id: it.case_id ?? null,
      decision_id: it.decision_id ?? null,
    }))
    if (items.length) sameQuestion.push({ question_key: qk.key, items })
  }

  // 相邻问题：同 family 不同 key，或不同 family 但 key 首段相同（跨族同域）；只列条件，不并排比较
  const myKeys = new Set(questionKeys.map((q) => q.key))
  const myFamily = lc.family || ''
  const adjacent = new Map()
  for (const c of cs.cases) {
    if (!c || c.case_id === caseId) continue
    const other = loadCaseCached(base, c.ref ?? `case:${c.case_id}`, { includeInferred: true })
    if (!other?.found) continue
    const otherFamily = other.family || c.family || ''
    const sameFamily = Boolean(myFamily && otherFamily && myFamily === otherFamily)
    for (const qk of other.question_keys ?? []) {
      const key = qk?.key
      if (typeof key !== 'string' || !key.trim() || myKeys.has(key)) continue
      const shareDomain = [...myKeys].some((m) => m.split('.')[0] === key.split('.')[0])
      if (!sameFamily && !shareDomain) continue
      const cur = adjacent.get(key) ?? { question_key: key, refs: [], cross_family: !sameFamily, reasons: [] }
      const ref = `case:${other.case_id}`
      if (!cur.refs.includes(ref)) cur.refs.push(ref)
      const reason = sameFamily ? 'same_family' : 'cross_family_same_domain'
      if (!cur.reasons.includes(reason)) cur.reasons.push(reason)
      adjacent.set(key, cur)
    }
  }
  const adjacentQuestions = [...adjacent.values()].slice(0, 8)

  // 被哪些项目引用（只查本机注册项目；空≠没有）
  const citedBy = []
  const projects = allProjectReads(base, { withReadiness: false })
  for (const proj of projects) {
    const pid = proj.project_id
    const pname = proj.name ?? shortId(pid)
    for (const d of proj.decisions ?? []) {
      for (const inf of d.influences ?? []) {
        if (typeof inf.node !== 'string') continue
        if (normalizeNodeBase(inf.node) !== `case:${caseId}`) continue
        citedBy.push({
          ref: d.ref,
          kind: 'project',
          title: d.title,
          project_id: pid,
          project_name: pname,
          via: 'influences',
          role: inf.role ?? null,
          effect: inf.effect ?? null,
          evidence: inf.evidence ?? null,
          version_state: inf.version_state ?? null,
          target: inf.node,
        })
      }
    }
    for (const impl of proj.implements ?? []) {
      if (typeof impl.ref !== 'string') continue
      if (normalizeNodeBase(impl.ref) !== `case:${caseId}`) continue
      const anchor = (proj.anchors ?? []).find((a) => a.ref === impl.from)
      const concept = (proj.concepts ?? []).find((c) => c.ref === impl.concept)
      citedBy.push({
        ref: impl.from,
        kind: 'project',
        title: concept?.title ?? impl.from,
        project_id: pid,
        project_name: pname,
        via: 'implements',
        role: null,
        effect: null,
        evidence: anchor?.note ?? null,
        target: impl.ref,
      })
    }
    const basisCases = proj.basis?.basis?.cases ?? []
    if (basisCases.some((x) => x.case_id === caseId)) {
      citedBy.push({ ref: `project:${pid}`, kind: 'project', title: pname, project_id: pid, project_name: pname, via: 'basis', role: null, effect: null, evidence: null })
    }
  }

  const notes = [
    'cited_by 只查本机注册项目；同问题跨项目上限 12/键；未发现≠没有',
    ...base.notes,
    ...(overlay.issues ?? []).filter((i) => i.level === 'WARN').map((i) => i.message ?? String(i)),
  ]

  const outCase = {
    ref: `case:${caseId}`,
    id: caseId,
    title: lc.title ?? '',
    description: lc.description ?? '',
    family: lc.family ?? '',
    legacy_ref: lc.legacy_ref ?? null,
    pack: lc.pack ?? null,
    rel: lc.rel ?? null,
    status: lc.status ?? '',
    readonly: true,
    source_kind: lc.source_kind ?? null,
    source: lc.source ?? null,
    snapshot: lc.snapshot ?? null,
    envelope: lc.envelope ?? null,
    scale: lc.scale ?? null,
    trust: lc.trust ?? null,
    version: lc.version ?? null,
    generated: lc.generated ?? null,
    verified: Array.isArray(lc.verified) ? lc.verified : [],
    question_keys: questionKeys,
    decisions: caseDecisions,
    failures: Array.isArray(lc.failures) ? lc.failures : [],
    checks: Array.isArray(lc.checks) ? lc.checks : [],
    anchors: (lc.anchors ?? []).map((a) => anchorBrief(a, caseId)),
    alignments: { declared: declaredAlignments, inferred: inferredAlignments },
    adjacent_questions: adjacentQuestions,
    same_question: sameQuestion,
    cited_by: citedBy,
    cites: (lc.refs ?? []).map((r) => resolveCiteView(base, r)),
    refs: Array.isArray(lc.refs) ? lc.refs : [],
    tags: Array.isArray(lc.tags) ? lc.tags : [],
    counts: lc.counts ?? null,
    issues: lc.issues ?? [],
    warnings: lc.warnings ?? [],
  }

  const notesOut = [...notes]
  const pid = currentProjectId(base, { session: params.session, project: params.project })
  if (!noActivity) logActivity(base, { kind: 'open', scope: 'case', case_id: caseId, ...(pid ? { project_id: pid } : {}), refs: [focus ? `case:${caseId}#${focus}` : `case:${caseId}`] }, notesOut)

  return ok({
    ...(focus ? { focus } : {}),
    case: outCase,
    overlay,
    notes: notesOut,
  })
}

// ── GET /okf/net/theory ───────────────────────────────────────────────

function theoryPackOfNode(node) {
  const p = parseRef(node)
  if (p.ok && p.kind === 'theory') return { pack: p.pack, rel: p.rel }
  return { pack: null, rel: null }
}

function theoryAdoptionRows(base, pack = null) {
  return adoptionRowsOf(base).rows.filter((r) => {
    const t = theoryPackOfNode(r.node)
    if (!t.pack) return false
    if (pack && t.pack !== pack) return false
    return true
  })
}

function relatedOf(base, doc) {
  const out = []
  const seen = new Set()
  const push = (ref, title, resolved, via) => {
    if (!ref || seen.has(ref)) return
    seen.add(ref)
    out.push({ ref, title: title ?? null, resolved: Boolean(resolved), via })
  }
  const t = theoryDocsOf(base)
  const pack = doc.pack
  const lines = String(doc.body ?? '').split(/\r?\n/)
  let inRel = false
  for (const line of lines) {
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
    if (h) {
      inRel = h[2].trim() === '相关'
      continue
    }
    if (!inRel) continue
    const m = /^\s*[*-]\s+\[([^\]]*)\]\(([^)]+)\)/.exec(line)
    if (!m) continue
    const text = m[1].trim()
    let target = m[2].trim()
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1)
    if (/^https?:\/\//i.test(target)) {
      push(target, text || null, true, 'related')
      continue
    }
    if (target.startsWith('theory:')) {
      const rv = resolveCiteView(base, target)
      push(target, rv.title ?? text ?? null, rv.resolved, 'related')
      continue
    }
    if (target.startsWith('case:')) {
      const rv = resolveCiteView(base, target)
      push(target, rv.title ?? text ?? null, rv.resolved, 'related')
      continue
    }
    if (target.startsWith('project:')) {
      push(target, text || null, true, 'related')
      continue
    }
    const norm = path.posix.normalize(path.posix.join(path.posix.dirname(doc.rel), target.split('#')[0]))
    const hit = t.byKey.get(`${pack}/${norm}`)
    if (hit) push(hit.ref, text || hit.title, true, 'related')
    else push(`theory:${pack}/${norm}`, text || null, false, 'related')
  }
  return out
}

function citesOf(base, doc, meta) {
  const out = []
  const seen = new Set()
  for (const r of Array.isArray(meta?.refs) ? meta.refs : []) {
    if (typeof r !== 'string') continue
    const rv = resolveCiteView(base, r)
    const key = `refs:${rv.ref}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ref: rv.ref, kind: rv.kind, title: rv.title, resolved: rv.resolved, via: 'refs' })
  }
  for (const r of relatedOf(base, doc)) {
    const key = `rel:${r.ref}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ref: r.ref, kind: parseRef(r.ref).ok ? parseRef(r.ref).kind ?? null : null, title: r.title, resolved: r.resolved, via: r.via })
  }
  return out
}

function theoryRolesView(base, rows, node, { maxDecisions = 50 } = {}) {
  const norm = normalizeNodeBase(node)
  const mine = rows.filter((r) => normalizeNodeBase(r.node) === norm)
  const roles = []
  for (const role of ROLE_KEYS) {
    const list = mine.filter((r) => r.role === role)
    const seen = new Set()
    const decisions = []
    for (const r of list) {
      const k = r.decision_ref ?? `${r.kind}:${r.case_id ?? r.project_id}:${r.decision_id ?? ''}`
      if (seen.has(k)) continue
      seen.add(k)
      decisions.push({
        ref: r.decision_ref,
        kind: r.kind,
        title: r.decision_title ?? r.title ?? '',
        project_id: r.project_id ?? null,
        project_name: r.project_name ?? null,
        case_id: r.case_id ?? null,
        case_title: r.case_title ?? null,
        decision_id: r.decision_id ?? null,
        effect: r.effect ?? null,
        evidence: r.evidence ?? null,
        counterfactual: r.counterfactual ?? null,
        version: r.version ?? null,
        version_state: r.version_state ?? null,
        decided_at: r.decided_at ?? null,
        generated_at: r.generated_at ?? null,
        trust: r.trust ?? null,
      })
    }
    decisions.sort((a, b) => {
      const ta = a.decided_at ? Date.parse(a.decided_at) : Number.NEGATIVE_INFINITY
      const tb = b.decided_at ? Date.parse(b.decided_at) : Number.NEGATIVE_INFINITY
      if (ta !== tb) return tb - ta
      return String(a.ref ?? '').localeCompare(String(b.ref ?? ''))
    })
    roles.push({ role, count: decisions.length, decisions: decisions.slice(0, maxDecisions) })
  }
  return { roles, total: mine.length }
}

export function buildTheory(env, params = {}) {
  const base = readBase(env)
  const t = theoryDocsOf(base)
  const refRaw = typeof params.ref === 'string' ? params.ref.trim() : ''
  if (refRaw) return theoryDetail(base, refRaw, params)

  const packRaw = typeof params.pack === 'string' ? params.pack.trim() : ''
  if (packRaw && !isPackName(packRaw)) throw netError('E_ARGS', `pack 名非法：${packRaw}`, { status: 400 })
  const pack = packRaw || null
  const adoption = theoryAdoptionRows(base, null)
  const rowsForPack = pack ? adoption.filter((r) => theoryPackOfNode(r.node).pack === pack) : adoption

  // 包列表
  const packs = []
  const packMeta =
    t.summary?.packs?.length
      ? t.summary.packs
      : [...t.byPack.entries()].map(([p, docs]) => ({ pack: p, title: docs[0]?.pack_title ?? p, digest: docs[0]?.digest ?? null, url: null, nodes: docs.length }))
  for (const p of packMeta) {
    const docs = t.byPack.get(p.pack) ?? []
    const tiers = { 'human-reviewed': 0, 'machine-confirmed': 0, unverified: 0 }
    for (const d of docs) if (tiers[d.trust] != null) tiers[d.trust] += 1
    let url = p.url ?? null
    try {
      url = packMetaOfFn(base.lib, p.pack)?.url ?? url
    } catch {
      /* url 可选 */
    }
    packs.push({
      pack: p.pack,
      title: p.title ?? p.pack,
      digest: p.digest ?? null,
      current_digest: p.digest ?? null,
      concepts: p.nodes ?? docs.length,
      tiers,
      url,
      state: docs.length || p.digest ? 'current' : 'missing',
    })
  }

  // 被采纳的理论（按 role 计数，不排序分数）
  const groups = new Map()
  for (const r of adoption) {
    const parsed = theoryPackOfNode(r.node)
    if (!parsed.pack) continue
    const key = normalizeNodeBase(r.node)
    if (!groups.has(key)) {
      const doc = t.byKey.get(`${parsed.pack}/${parsed.rel}`) ?? t.byRef.get(r.node)
      groups.set(key, {
        ref: r.node,
        title: r.title ?? doc?.title ?? parsed.rel,
        pack: parsed.pack,
        rel: parsed.rel,
        role_counts: roleCountsOf([]),
        _decisions: new Set(),
      })
    }
    const g = groups.get(key)
    g._decisions.add(r.decision_ref ?? `${r.kind}:${r.case_id ?? r.project_id}:${r.decision_id ?? ''}`)
    if (r.role && Object.prototype.hasOwnProperty.call(g.role_counts, r.role)) g.role_counts[r.role] += 1
  }
  const adoptedTop = [...groups.values()]
    .map((g) => ({ ref: g.ref, title: g.title, pack: g.pack, rel: g.rel, role_counts: g.role_counts, decision_count: g._decisions.size }))
    .sort((a, b) => b.decision_count - a.decision_count || String(a.title).localeCompare(String(b.title)))
    .slice(0, 20)
  const roleTotals = roleTotalsOf(rowsForPack)

  const out = {
    packs,
    adopted_top: adoptedTop,
    role_totals: roleTotals,
    totals: { packs: packs.length, concepts: t.docs.length, adopted: groups.size },
  }

  if (pack) {
    const docs = t.byPack.get(pack)
    if (!docs || !docs.length) throw netError('E_NOT_FOUND', `理论包不存在或没有理论概念：${pack}`, { status: 404 })
    const rowsByKey = new Map()
    for (const r of rowsForPack) {
      const key = normalizeNodeBase(r.node)
      if (!rowsByKey.has(key)) rowsByKey.set(key, [])
      rowsByKey.get(key).push(r)
    }
    const concepts = docs
      .map((d) => {
        const rows = rowsByKey.get(normalizeNodeBase(d.ref)) ?? []
        return {
          ref: d.ref,
          rel: d.rel,
          title: d.title,
          type: d.type,
          prior: d.prior ?? '',
          status: d.status ?? '',
          trust: d.trust ?? null,
          role_counts: roleCountsOf(rows),
          influence_count: rows.length,
        }
      })
      .sort((a, b) => b.influence_count - a.influence_count || String(a.title).localeCompare(String(b.title)))
    out.pack = pack
    out.total = concepts.length
    out.truncated = concepts.length > 50
    out.concepts = concepts.slice(0, 50)
  }

  return ok({ ...out, notes: [...base.notes, ...(t.summary?.note ? [t.summary.note] : [])] })
}

// packMetaOf 直接来自 cases.js；包一层避免未导出时崩
import { packMetaOf as packMetaOfFn } from '../cobweb/cases.js'

function theoryDetail(base, ref, params) {
  const noActivity = truthy(params.noActivity)
  const p = parseRef(ref)
  if (!p.ok) throw netError('E_ARGS', `ref 非法：${p.message ?? ref}`, { status: 400 })
  if (p.type !== 'node' || p.kind !== 'theory') throw netError('E_ARGS', 'ref 必须是理论节点 theory:<pack>@<digest>/<rel>', { status: 400 })
  const t = theoryDocsOf(base)
  const key = `${p.pack}/${p.rel}`
  const doc = t.byKey.get(key)
  let rr = null
  try {
    rr = resolveAnchorRef(ref, anchorCtxOf(base))
  } catch {
    rr = null
  }
  if (!rr || !rr.pack_found) throw netError('E_NOT_FOUND', `当前库未安装理论包：${p.pack}`, { status: 404, detail: { reason: 'missing_pack', pack: p.pack } })
  if (!rr.rel_found || !rr.type_ok || !doc) {
    throw netError('E_NOT_FOUND', `理论概念不存在或不是理论类型：${key}`, { status: 404, detail: { reason: !rr.rel_found ? 'missing_rel' : 'wrong_type' } })
  }
  const currentDigest = rr.current_digest ?? doc.digest ?? null
  const state = rr.stale ? 'stale' : 'current'
  const meta = rr.meta ?? {}
  const full = truthy(params.full)
  const maxChars = full ? 8000 : 4000
  const body = String(doc.body ?? '')
  const bodyTruncated = body.length > maxChars
  const adoption = theoryAdoptionRows(base, p.pack)
  const influences = theoryRolesView(base, adoption, ref)
  const roleCounts = {}
  for (const r of influences.roles) roleCounts[r.role] = r.count
  const consultation = consultationForNode(base, ref)
  const overlay = overlayMerged(base, { kind: 'theory', id: p.pack }, {
    touch: (ref) => {
      const rp = parseRef(ref)
      return rp.ok && rp.kind === 'theory' && rp.pack === p.pack
    },
  })
  const related = relatedOf(base, doc)
  const cites = citesOf(base, doc, meta)
  const notes = [...base.notes]

  const out = {
    ref,
    pack: p.pack,
    digest: p.digest,
    current_digest: currentDigest,
    rel: p.rel,
    title: doc.title,
    description: doc.description ?? '',
    type: doc.type ?? null,
    status: doc.status ?? '',
    prior: doc.prior ?? '',
    trust: { tier: doc.trust ?? 'unverified', label: TRUST_LABEL[doc.trust] ?? doc.trust ?? '' },
    generated: meta.generated ?? null,
    verified: Array.isArray(meta.verified) ? meta.verified : [],
    body: body.slice(0, maxChars),
    body_truncated: bodyTruncated,
    body_total: body.length,
    sources: Array.isArray(meta.sources) ? meta.sources : [],
    related,
    pack_state: { digest_used: p.digest, current_digest: currentDigest, state },
    role_counts: roleCounts,
    influences: { roles: influences.roles, total: influences.total },
    cites,
    consultation,
  }

  const pid = currentProjectId(base, { session: params.session, project: params.project })
  if (!noActivity) logActivity(base, { kind: 'open', scope: 'theory', ...(pid ? { project_id: pid } : {}), refs: [doc.ref ?? ref] }, notes)

  return ok({ theory: out, overlay, notes })
}

// ── GET /okf/net/search ───────────────────────────────────────────────

function normalizeHit(h, base, { pid = null, currentRoot = null } = {}) {
  if (!h || typeof h !== 'object') return null
  const kind = h.kind === 'case' || h.kind === 'theory' || h.kind === 'project' ? h.kind : h.source === 'project' ? 'project' : 'theory'
  let ref = h.ref ?? null
  if (!ref && kind === 'project' && currentRoot) ref = null
  const qks = Array.isArray(h.question_keys)
    ? h.question_keys.map((q) => (typeof q === 'string' ? { key: q, source: 'declared' } : { key: q.key, source: q.source ?? (q.inferred ? 'inferred' : 'declared') })).filter((q) => q.key)
    : []
  let questionKey = h.question_key ?? qks[0]?.key ?? null
  let qkSource = h.question_key_source ?? qks[0]?.source ?? null
  if (questionKey && qkSource == null) qkSource = 'declared'
  const anchors = (Array.isArray(h.anchors) ? h.anchors : [])
    .slice(0, 3)
    .map((a) => (typeof a === 'string' ? { ref: a, at: null, kind: null, note: null } : { ref: a.ref ?? null, at: a.at ?? null, kind: a.kind ?? null, note: a.note ?? null }))
    .filter((a) => a.ref || a.at)
  const roles = Array.isArray(h.roles) ? h.roles.filter((r) => typeof r === 'string') : h.role ? [h.role] : []
  return {
    ref,
    kind,
    title: h.title ?? '',
    type: h.type ?? null,
    description: h.description ?? h.desc ?? '',
    matched: h.matched ?? 'body',
    snippet: h.snippet ?? null,
    question_key: questionKey,
    question_keys: qks,
    question_key_source: qkSource,
    anchors,
    role: h.role ?? null,
    roles,
    trust: h.trust ?? null,
    version: h.version ?? null,
    pack: h.pack ?? null,
    family: h.family ?? null,
    prior: h.prior ?? null,
    inferred: Boolean(h.inferred),
    read: h.read ?? null,
  }
}

// 兼容 I2 新版 findConcepts（hits:{project,case,theory}）与旧版（{project,library}）；
// 旧版用手上的 I1 loader 补 ref/title/trust/version/question_keys/anchors，避免两套检索。
function searchCandidates(base, { q, scope, projectRoot, family, question_key, includeInferred }) {
  let raw = null
  // 没有当前项目时绝不拿 cwd 当项目（HTTP 无 cwd；P5 §3）；project 范围直接空，all 只查库。
  if (!projectRoot && scope === 'project') {
    return { project: [], case: [], theory: [], truncated: { project: false, case: false, theory: false }, candidates: 0, notes: ['没有当前项目：project 范围不检索（不读 cwd）'], mode: 'empty' }
  }
  const fcScope = !projectRoot && scope === 'all' ? 'library' : scope
  try {
    raw = findConcepts({
      projectRoot: projectRoot || undefined,
      libraryDir: base.lib,
      query: q,
      scope: fcScope,
      top: 200,
      ...(family ? { family } : {}),
      ...(question_key ? { question_key } : {}),
      ...(includeInferred ? { include_inferred: true } : {}),
    })
  } catch (e) {
    if (e?.code === 'E_EMPTY_QUERY' || /E_EMPTY_QUERY/.test(String(e?.message ?? ''))) {
      throw netError('E_EMPTY_QUERY', '空查询：请输入关键词，或给出范围/过滤/引用', { status: 400 })
    }
    throw e
  }
  const isNew = raw && raw.hits && typeof raw.hits === 'object' && !Array.isArray(raw.hits)
  const out = { project: [], case: [], theory: [], truncated: { project: false, case: false, theory: false }, candidates: 0, notes: [], mode: isNew ? 'new' : 'legacy' }
  if (isNew) {
    const map = (arr) => (Array.isArray(arr) ? arr : []).map((h) => normalizeHit(h, base, {})).filter(Boolean)
    out.project = map(raw.hits.project)
    out.case = map(raw.hits.case)
    out.theory = map(raw.hits.theory)
    out.truncated = raw.truncated ?? out.truncated
    out.notes = Array.isArray(raw.notes) ? raw.notes : []
    out.candidates = out.project.length + out.case.length + out.theory.length
    out.raw = raw
    return out
  }
  // 旧版兜底：project + library（library 里混着理论/案例/蓝图）
  const t = theoryDocsOf(base)
  const cs = casesOf(base)
  const lpRes = projectRoot ? loadProjectSafeForSearch(base, projectRoot) : null
  const conceptsByRel = new Map((lpRes?.concepts ?? []).map((c) => [c.rel, c]))
  const decisionsByRef = new Map((lpRes?.decisions ?? []).map((d) => [d.ref, d]))
  const anchorsByRel = new Map()
  for (const c of lpRes?.concepts ?? []) if (c.anchors?.length) anchorsByRel.set(c.rel, c.anchors)
  for (const h of raw.project ?? []) {
    const c = conceptsByRel.get(h.path)
    const d = c ? decisionsByRef.get(c.ref) : null
    const ref = c?.ref ?? (lpRes?.project_id && h.path ? `project:${lpRes.project_id}/${h.path}` : null)
    out.project.push(
      normalizeHit(
        {
          kind: 'project',
          ref,
          read: `cobweb/${h.path}`,
          title: h.title ?? c?.title ?? h.path,
          type: h.type ?? c?.type ?? null,
          description: h.description ?? c?.description ?? '',
          matched: 'body',
          question_key: d?.question_key ?? null,
          question_keys: d?.question_key ? [{ key: d.question_key, source: 'declared' }] : [],
          roles: [...new Set((d?.influences ?? []).map((i) => i.role).filter(Boolean))],
          anchors: (c?.anchors ?? []).slice(0, 3).map((a) => ({ ref: a.ref, at: a.at, kind: a.kind, note: a.note ?? null })),
          trust: 'unverified',
          version: null,
        },
        base,
        { pid: lpRes?.project_id ?? null },
      ),
    )
  }
  for (const h of raw.library ?? []) {
    const key = `${h.pack}/${h.path ?? ''}`.replace(/^\/+/, '')
    const rel = String(h.path ?? '')
    if (h.type === 'Case' || /(^|\/)cases\/[^/]+\.md$/.test(rel)) {
      const rec = cs.byLegacy.get(key) ?? cs.cases.find((c) => c.legacy_ref === key)
      if (!rec) continue
      const lc = loadCaseCached(base, rec.ref ?? `case:${rec.case_id}`, { includeInferred: true })
      if (!lc?.found) continue
      out.case.push(
        normalizeHit(
          {
            kind: 'case',
            ref: lc.ref ?? `case:${lc.case_id}`,
            read: lc.legacy_ref ?? lc.rel,
            title: lc.title,
            type: 'Case',
            description: lc.description ?? '',
            matched: 'body',
            question_keys: (lc.question_keys ?? []).map((q) => ({ key: q.key, source: q.source ?? (q.inferred ? 'inferred' : 'declared') })),
            anchors: (lc.anchors ?? []).slice(0, 3).map((a) => ({ ref: a.ref, at: a.at, kind: a.kind, note: a.note ?? null })),
            family: lc.family ?? null,
            pack: lc.pack ?? null,
            trust: lc.trust?.tier ?? null,
            version: lc.version ?? null,
          },
          base,
        ),
      )
      continue
    }
    const doc = t.byKey.get(key) ?? t.byRef.get(h.ref)
    if (!doc) continue
    out.theory.push(
      normalizeHit(
        {
          kind: 'theory',
          ref: doc.ref,
          read: doc.read,
          title: doc.title,
          type: doc.type,
          description: doc.description,
          matched: 'body',
          pack: doc.pack,
          prior: doc.prior,
          trust: doc.trust,
          version: doc.digest,
        },
        base,
      ),
    )
  }
  out.candidates = out.project.length + out.case.length + out.theory.length
  return out
}

function loadProjectSafeForSearch(base) {
  // 旧版兜底用：按当前项目 pid 读（旧形状没有 basis/project_id 时项目命中降级为空）
  const pid = base._searchPid
  if (!pid) return null
  const r = loadProjectCached(base, pid, { withReadiness: false })
  return r.ok ? r.project : null
}

function bump(map, key) {
  if (key == null || key === '') return
  map[key] = (map[key] ?? 0) + 1
}

function facetsOf(hits) {
  const facets = { kind: { project: 0, case: 0, theory: 0 }, pack: {}, family: {}, question_key: {}, anchor_kind: {}, role: {} }
  for (const h of hits) {
    facets.kind[h.kind] = (facets.kind[h.kind] ?? 0) + 1
    bump(facets.pack, h.pack)
    bump(facets.family, h.family)
    bump(facets.question_key, h.question_key)
    const seenKinds = new Set()
    for (const a of h.anchors ?? []) {
      if (a.kind && !seenKinds.has(a.kind)) {
        seenKinds.add(a.kind)
        bump(facets.anchor_kind, a.kind)
      }
    }
    const seenRoles = new Set()
    for (const r of h.roles ?? []) {
      if (!seenRoles.has(r)) {
        seenRoles.add(r)
        bump(facets.role, r)
      }
    }
  }
  return facets
}

function groupHits(hits) {
  const groups = []
  const byKey = new Map()
  for (const h of hits) {
    const key = h.question_key ?? '__unkeyed__'
    if (!byKey.has(key)) {
      const g = { key, question_key: key === '__unkeyed__' ? null : key, hits: [] }
      byKey.set(key, g)
      groups.push(g)
    }
    byKey.get(key).hits.push(h.ref)
  }
  groups.sort((a, b) => {
    if (a.key === '__unkeyed__') return 1
    if (b.key === '__unkeyed__') return -1
    return b.hits.length - a.hits.length || String(a.key).localeCompare(String(b.key))
  })
  return groups
}

export function buildSearch(env, params = {}) {
  const base = readBase(env)
  const session = sessionIdOf(params.session)
  const sel = resolveSelection(base, { session, project: params.project })
  const pid = sel.current?.project_id ?? null
  const projectRoot = sel.current?.root ?? null
  base._searchPid = pid

  const q = String(params.q ?? '').trim()
  const scopeRaw = String(params.scope ?? 'all').trim() || 'all'
  const scope = ['all', 'project', 'case', 'theory'].includes(scopeRaw) ? scopeRaw : 'all'
  const filters = {
    pack: String(params.pack ?? '').trim() || null,
    family: String(params.family ?? '').trim() || null,
    question_key: String(params.question_key ?? '').trim() || null,
    anchor_kind: String(params.anchor_kind ?? '').trim() || null,
    role: String(params.role ?? '').trim() || null,
  }
  if (filters.role && !ROLE_KEYS.includes(filters.role)) throw netError('E_ARGS', `role 非法：${filters.role}`, { status: 400 })
  const includeInferred = truthy(params.include_inferred)
  const topRaw = Number(params.top)
  const top = Number.isFinite(topRaw) && topRaw > 0 ? Math.min(Math.max(Math.floor(topRaw), 1), 100) : 20

  // 空 query：只有范围或过滤/引用才算合法请求（P5：空 query 且无过滤/引用 → 400）
  const hasFilter = Boolean(filters.pack || filters.family || filters.question_key || filters.anchor_kind || filters.role)
  if (!q && scope === 'all' && !hasFilter && !includeInferred) {
    throw netError('E_EMPTY_QUERY', '空查询：请输入关键词，或给出范围/过滤/引用', { status: 400 })
  }
  if (!isPackName(filters.pack) && filters.pack) throw netError('E_ARGS', `pack 非法：${filters.pack}`, { status: 400 })

  const cand = searchCandidates(base, { q, scope, projectRoot, family: filters.family, question_key: filters.question_key, includeInferred })
  const all = [...cand.project, ...cand.case, ...cand.theory]
  const facets = facetsOf(all)

  // P5 收窄：pack / family / question_key / role / anchor_kind（候选内收窄）
  const narrowed = all.filter((h) => {
    if (filters.pack && h.pack !== filters.pack) return false
    if (filters.family && h.family !== filters.family) return false
    if (filters.question_key && h.question_key !== filters.question_key) return false
    if (filters.role) {
      const roles = h.roles?.length ? h.roles : h.role ? [h.role] : []
      if (!roles.includes(filters.role)) return false
    }
    if (filters.anchor_kind) {
      const kinds = (h.anchors ?? []).map((a) => a.kind).filter(Boolean)
      if (!kinds.includes(filters.anchor_kind)) return false
    }
    return true
  })
  // 恢复 kind 顺序：project / case / theory，桶内保持候选顺序（findConcepts 已按 score 排）
  const order = { project: 0, case: 1, theory: 2 }
  narrowed.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9))
  const counts = {
    project: narrowed.filter((h) => h.kind === 'project').length,
    case: narrowed.filter((h) => h.kind === 'case').length,
    theory: narrowed.filter((h) => h.kind === 'theory').length,
    total: narrowed.length,
    shown: Math.min(narrowed.length, top),
    candidates: all.length,
    truncated_candidates: Boolean(cand.truncated.project || cand.truncated.case || cand.truncated.theory),
  }
  const shown = narrowed.slice(0, top)
  const groups = groupHits(shown)
  const notes = [...base.notes, ...cand.notes]
  if (counts.truncated_candidates) notes.push('候选超过上限（每桶 200），已截断；用范围/过滤收窄查询')
  if (cand.mode === 'legacy') notes.push('搜索接口尚未升级到 findConcepts 新形状；已用现有检索 + loader 补齐（无逐决定/锚点粒度）')

  // hint：命中 0 时给词面 OOV 提示（与检索同一 tokenizer）
  let hint = null
  if (q && counts.total === 0) {
    const qt = queryTokens(q)
    let oov = qt
    if (all.length) {
      const hay = new Set()
      for (const h of all) {
        for (const tk of queryTokens(`${h.title} ${h.description} ${h.snippet ?? ''} ${h.question_key ?? ''}`)) hay.add(tk)
      }
      oov = qt.filter((w) => !hay.has(w))
    }
    if (counts.candidates > 0) {
      hint = {
        code: 'FILTERED_EMPTY',
        oov: oov.slice(0, 8),
        oovCount: oov.length,
        text: '当前过滤条件下没有命中；清掉过滤或换范围再试。',
      }
    } else {
      hint = {
        code: 'NO_OVERLAP',
        oov: oov.slice(0, 8),
        oovCount: oov.length,
        text: oov.length ? `没找到；库里没有这些词：${oov.slice(0, 8).join('、')}` : '没找到；换一个说法或换范围再试。',
      }
    }
  }

  const refs = shown.map((h) => h.ref).filter(Boolean).slice(0, 20)
  logActivity(base, { kind: 'search', scope: scope === 'all' ? 'all' : scope, ...(pid ? { project_id: pid } : {}), ...(q ? { query: q } : {}), refs }, notes)

  if (scope === 'project' && !pid) notes.push('没有当前项目：project 范围返回 0 条；先选择项目或用 all/case/theory')
  if (!base.lib) notes.push('没有知识库：理论/案例命中为空（项目仍可检索）')

  return ok({
    query: q,
    scope,
    ...(pid ? { project_id: pid } : {}),
    filters,
    counts,
    facets,
    hits: shown,
    groups,
    hint,
    inferred: includeInferred && Array.isArray(cand.raw?.inferred) ? cand.raw.inferred : [],
    notes,
  })
}

// ── GET /okf/net/anchor ───────────────────────────────────────────────

function langOf(p) {
  const s = String(p ?? '').toLowerCase()
  if (s.endsWith('.js') || s.endsWith('.mjs') || s.endsWith('.cjs')) return 'js'
  if (s.endsWith('.ts') || s.endsWith('.tsx') || s.endsWith('.mts')) return 'ts'
  if (s.endsWith('.json')) return 'json'
  if (s.endsWith('.md')) return 'md'
  if (s.endsWith('.css')) return 'css'
  if (s.endsWith('.html')) return 'html'
  if (s.endsWith('.py')) return 'py'
  return null
}

function sliceOf({ at, baseDir, allowUrl, kind, pathLabel }) {
  let insp = null
  try {
    insp = inspectAt(at, baseDir, { allowUrl, path: pathLabel })
  } catch (e) {
    return { insp: null, slice: null, issue: 'E_ANCHOR_TARGET', message: e?.message ?? String(e), source: null }
  }
  if (insp.isUrl) {
    return { insp, slice: null, issue: null, message: null, source: { kind: 'url', path: null, root: null, url: insp.url } }
  }
  const atPath = insp.path ?? String(at ?? '').split('#')[0]
  const source = { kind, path: atPath, root: baseDir ?? null, url: null }
  if (!insp.targetFound) {
    return { insp, slice: null, issue: 'E_ANCHOR_TARGET', message: insp.issues?.[0]?.message ?? '目标缺失或越界', source }
  }
  let text = insp.rangeText
  // 符号锚点的 line 是命中行，rangeLine 是切片窗口（见 anchors.inspectAt）；行界/标题两者一致。
  const lineRange = insp.rangeLine ?? insp.line
  let fromLine = lineRange?.from ?? null
  let toLine = lineRange?.to ?? null
  const whole = !insp.fragment || insp.fragmentFound !== true
  if (whole) {
    text = insp.text ?? ''
    fromLine = insp.lines?.length ? 1 : null
    toLine = insp.lines?.length ?? null
  }
  const raw = String(text ?? '')
  const maxChars = 2000
  const truncated = raw.length > maxChars
  const slice = {
    kind,
    text: truncated ? raw.slice(0, maxChars) : raw,
    from_line: fromLine,
    to_line: toLine,
    truncated,
    max_chars: maxChars,
    language: langOf(atPath),
    found_symbol: insp.fragmentKind === 'text' && insp.symbolFound ? insp.fragment : null,
    found_heading: insp.fragmentKind === 'text' && insp.headingFound ? insp.fragment : null,
  }
  let issue = null
  let message = null
  if (insp.fragmentFound === false) {
    issue = insp.issues?.[0]?.code ?? 'W_ANCHOR_FRAGMENT_NOT_FOUND'
    message = insp.issues?.[0]?.message ?? null
  }
  return { insp, slice, issue, message, source }
}

function edgeFromInfluence(row, toRef) {
  return {
    kind: 'informed_by',
    from: row.decision_ref,
    to: toRef,
    role: row.role ?? null,
    effect: row.effect ?? null,
    evidence: row.evidence ?? null,
    counterfactual: row.counterfactual ?? null,
    version: row.version ?? null,
    version_state: row.version_state ?? null,
  }
}

export function buildAnchor(env, params = {}) {
  const base = readBase(env)
  // 只读调用方（如 /okf/entry 条目页）可传 noActivity:true 跳过 open 记录；返回形状不变。
  const noActivity = truthy(params.noActivity)
  const raw = String(params.ref ?? '').trim()
  if (!raw) throw netError('E_ARGS', '缺少 ref（形如 <node>#aN）', { status: 400 })
  const p = parseRef(raw)
  if (!p.ok) throw netError('E_NODE_ID', `ref 非法：${p.message ?? raw}`, { status: 400 })
  if (p.type !== 'anchor') throw netError('E_ARGS', 'ref 必须是锚点引用（带 #aN）', { status: 400 })
  if (p.anchor.type !== 'a') throw netError('E_ARGS', '决定引用 #dN 请用 /okf/net/case?ref=case:<id>#dN；/anchor 只取锚点', { status: 400 })
  if (p.kind === 'theory') throw netError('E_ARGS', 'theory 节点没有锚点', { status: 400 })

  const notes = [...base.notes]
  const includeInferred = truthy(params.include_inferred)
  const n = p.anchor.n
  let anchor = null
  let nodeTitle = ''
  let nodeKind = p.kind
  let lp = null
  let lc = null
  let baseDir = null
  let sliceKind = 'file'
  let allowUrl = false
  let implementsList = []
  let edges = []
  let overlayScope = null

  if (p.kind === 'project') {
    const pid = p.project_id
    const r = loadProjectCached(base, pid, { withReadiness: false })
    if (!r.ok) throw netError('E_NOT_FOUND', `项目不可达或不存在：${pid}`, { status: 404, detail: { reason: r.error?.reason ?? 'unregistered' } })
    lp = r.project
    const concept = (lp.concepts ?? []).find((c) => c.ref === p.node)
    if (!concept) throw netError('E_NOT_FOUND', `项目概念不存在：${p.node}`, { status: 404 })
    const rawAnchors = concept.anchors ?? []
    const hit = rawAnchors[n - 1]
    if (!hit || hit.ref !== raw) throw netError('E_NOT_FOUND', `锚点不存在：${raw}（该概念有 ${rawAnchors.length} 个锚点）`, { status: 404 })
    anchor = anchorView(hit, lp)
    nodeTitle = concept.title
    nodeKind = 'project'
    baseDir = lp.root
    sliceKind = 'file'
    allowUrl = false
    implementsList = anchor.implements
    for (const inf of lp.influences ?? []) {
      if (inf.node === raw) edges.push({ kind: 'informed_by', from: inf.decision, to: raw, role: inf.role ?? null, effect: inf.effect ?? null, evidence: inf.evidence ?? null, counterfactual: inf.counterfactual ?? null, version: inf.version ?? null, version_state: inf.version_state ?? null })
    }
    for (const impl of anchor.implements ?? []) {
      edges.push({ kind: 'implements', from: raw, to: impl.ref, role: null, effect: null, evidence: null, version: null, version_state: null, resolved: impl.resolved !== false })
    }
    overlayScope = { kind: 'project', id: pid }
  } else {
    const caseId = p.case_id
    const cs = casesOf(base)
    if (!cs.byId.has(caseId)) throw netError('E_NOT_FOUND', `案例不存在：case:${caseId}`, { status: 404 })
    lc = loadCaseCached(base, `case:${caseId}`, { includeInferred: true })
    if (!lc || !lc.found) throw netError('E_NOT_FOUND', `案例读不出：case:${caseId}`, { status: 404 })
    const rawAnchors = lc.anchors ?? []
    const hit = rawAnchors[n - 1]
    if (!hit || hit.ref !== raw) throw netError('E_NOT_FOUND', `锚点不存在：${raw}（该案例有 ${rawAnchors.length} 个锚点）`, { status: 404 })
    anchor = anchorBrief(hit, caseId)
    anchor.note = hit.note ?? null
    anchor.from = hit.from ?? null
    nodeTitle = lc.title ?? ''
    nodeKind = 'case'
    baseDir = lc.root ?? lc.dir ?? null
    sliceKind = lc.source_kind === 'legacy' ? 'legacy_case' : 'snapshot'
    allowUrl = lc.source_kind === 'legacy' || lc.snapshot?.verifiability === 'linked'
    implementsList = []
    const all = adoptionRowsOf(base).rows
    for (const row of all) {
      if (row.node === raw) edges.push(edgeFromInfluence(row, raw))
    }
    // implements 反向：项目概念的锚点 implements 了这个案例锚点
    for (const proj of allProjectReads(base, { withReadiness: false })) {
      for (const impl of proj.implements ?? []) {
        if (impl.ref !== raw) continue
        edges.push({ kind: 'implements', from: impl.from, to: raw, role: null, effect: null, evidence: null, version: null, version_state: null, resolved: impl.resolved !== false })
      }
    }
    overlayScope = { kind: 'case', id: caseId }
  }
  edges = edges.slice(0, 12)

  const at = anchor.at ?? ''
  const sliced = sliceOf({ at, baseDir, allowUrl, kind: sliceKind, pathLabel: 'at' })
  const insp = sliced.insp
  const resolved = Boolean(insp && insp.targetFound && (insp.fragmentFound !== false || String(sliced.issue ?? '').startsWith('W_')))
  const fragmentOk = Boolean(insp && insp.targetFound && (insp.fragmentFound === true || insp.fragmentKind === 'none'))
  const atPath = insp?.path ?? (at ? at.split('#')[0] : null)
  const line = insp?.line ? { from: insp.line.from ?? null, to: insp.line.to ?? null } : null

  let inferred = []
  if (includeInferred && overlayScope) {
    const ov = overlayMerged(base, overlayScope, { touch: (ref) => ref === raw })
    if (ov.issues?.length) notes.push(...ov.issues.filter((i) => i.level === 'WARN' || i.level === 'FAIL').map((i) => i.message ?? String(i)))
    for (const e of ov.edges ?? []) {
      if (e.from !== raw && e.to !== raw) continue
      inferred.push({ from: e.from, to: e.to, kind: e.kind ?? null, note: e.note ?? null, evidence: Array.isArray(e.evidence) ? e.evidence : [], by: e.by ?? null, at: e.at ?? null, scope: e.overlay_scope ?? overlayScope })
    }
  }

  const pid = currentProjectId(base, { session: params.session, project: params.project })
  if (!noActivity) logActivity(base, { kind: 'open', scope: nodeKind === 'case' ? 'case' : 'project', ...(pid ? { project_id: pid } : {}), ...(nodeKind === 'case' ? { case_id: p.case_id } : {}), refs: [raw] }, notes)

  const anchorOut = {
    ref: raw,
    node: p.node,
    node_title: nodeTitle,
    node_kind: nodeKind,
    at: anchor.at,
    path: atPath,
    line,
    kind: anchor.kind ?? null,
    note: anchor.note ?? null,
    from: anchor.from ?? null,
    inferred: Boolean(anchor.inferred),
    resolved,
    fragment_ok: fragmentOk,
    issue: sliced.issue,
    issue_message: sliced.message,
    slice: sliced.slice,
    implements: implementsList,
    edges,
    source: sliced.source,
    target_found: Boolean(insp?.targetFound),
  }

  return ok({ anchor: anchorOut, inferred, notes })
}

// ── POST /okf/net/overlay ─────────────────────────────────────────────

const OVERLAY_OPS = ['add_edge', 'remove_edge', 'add_note', 'remove_note', 'pin', 'unpin']
const MAX_BODY = 16 * 1024
const MAX_NOTE = 500

function badRequest(message, code = 'E_ARGS', detail = undefined) {
  return netError(code, message, { status: 400, detail })
}

export async function applyOverlay(env, body, { rawSize = 0 } = {}) {
  if (rawSize > MAX_BODY) throw badRequest(`请求体超过 16KB 上限（${rawSize} 字节）`, 'E_BODY_TOO_LARGE')
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('请求体必须是 JSON 对象', 'E_OVERLAY_SHAPE')
  const base = readBase(env)
  const scope = body.scope
  const op = String(body.op ?? '').trim()
  if (!scope || typeof scope !== 'object' || Array.isArray(scope)) throw badRequest("缺少 scope（{kind:'project'|'case'|'theory', id}）", 'E_OVERLAY_SHAPE')
  if (!OVERLAY_OPS.includes(op)) throw badRequest(`未知 op：'${op}'（可用：${OVERLAY_OPS.join(' / ')}）`, 'E_OVERLAY_EDGE')

  // 只接受白名单载荷；`by`/`at`/`note_seq` 由服务端填，客户端传了也忽略（永不接受 ai:）。
  const payload = {}
  if (op === 'add_edge' || op === 'remove_edge') {
    const e = body.edge && typeof body.edge === 'object' ? body.edge : body
    const edge = { from: e.from, to: e.to, kind: e.kind }
    if (op === 'add_edge') {
      if (e.note !== undefined) {
        if (e.note != null && typeof e.note !== 'string') throw badRequest('edge.note 必须是字符串', 'E_OVERLAY_EDGE')
        if (typeof e.note === 'string' && e.note.length > MAX_NOTE) throw badRequest(`edge.note 超过 ${MAX_NOTE} 字上限`, 'E_OVERLAY_EDGE')
        edge.note = e.note
      }
      if (e.evidence !== undefined) {
        if (e.evidence != null && !Array.isArray(e.evidence)) throw badRequest('edge.evidence 必须是字符串数组', 'E_OVERLAY_EDGE')
        edge.evidence = e.evidence
      }
    }
    payload.edge = edge
  } else if (op === 'add_note') {
    const src = body.note && typeof body.note === 'object' ? body.note : body
    if (typeof src.node !== 'string' || !src.node.trim()) throw badRequest('add_note 需要 node', 'E_OVERLAY_EDGE')
    if (typeof src.text !== 'string' || !src.text.trim()) throw badRequest('add_note 的 text 必须非空', 'E_OVERLAY_EDGE')
    if (src.text.length > MAX_NOTE) throw badRequest(`note 超过 ${MAX_NOTE} 字上限`, 'E_OVERLAY_EDGE')
    payload.note = { node: src.node, text: src.text }
  } else if (op === 'remove_note') {
    const id = body.id ?? body.note_id ?? (body.note && typeof body.note === 'object' ? body.note.id : undefined)
    if (typeof id !== 'string' || !/^n-[1-9]\d*$/.test(id)) throw badRequest('remove_note 需要 id: n-<int≥1>', 'E_OVERLAY_EDGE')
    payload.id = id
  } else if (op === 'pin' || op === 'unpin') {
    const node = body.node ?? body.ref
    if (typeof node !== 'string' || !node.trim()) throw badRequest(`${op} 需要 node（节点/锚点引用）`, 'E_OVERLAY_EDGE')
    payload.node = node
  }

  let res
  try {
    res = await appendOverlayOp({
      scope: { kind: scope.kind, id: scope.id },
      op,
      ...payload,
      by: 'human:local',
      ctx: {
        libraryDir: base.lib,
        projectsRegistry: base.projectsRegistry,
        casesRegistry: base.casesRegistry,
        annotations: base.annotations ?? undefined,
        digests: theoryDocsOf(base).digests,
      },
    })
  } catch (e) {
    const code = String(e?.code ?? 'E_OVERLAY')
    if (code === 'E_NOT_FOUND') throw netError('E_NOT_FOUND', e.message ?? 'overlay scope 对象本机不可解析', { status: 404, detail: { scope: { kind: scope.kind, id: scope.id } } })
    if (code === 'E_LOCKED') throw netError('E_LOCKED', e.message ?? '状态锁被占用，稍后重试', { status: 409 })
    if (code.startsWith('E_OVERLAY') || code === 'E_ARGS' || code === 'E_NODE_ID') throw netError(code, e.message ?? String(e), { status: 400 })
    if (code === 'E_LOCK') throw netError('E_LOCKED', e.message ?? '状态锁被占用，稍后重试', { status: 409 })
    throw e
  }

  const overlay = { ...res.overlay, issues: [] }
  invalidateNetCache()
  return ok({ scope: { kind: scope.kind, id: scope.id }, overlay, changed: Boolean(res.changed), warnings: res.warnings ?? [], notes: base.notes })
}

export { shortId, basisStateFor, overlayView }
