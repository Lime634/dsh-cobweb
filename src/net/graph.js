// GET /okf/net/graph：当前根 ego 派生视图（不是第四种存储；无全局力导向图）。
//
// 节点/边全部由 I1 loader 的声明数据派生：contains（派生常开）、证据边（informed_by/implements/
// based_on/superseded_by 默认开）、引用/导航（cites/related/same_question）、推断（overlay aligns_with）、
// 个人（overlay related）。overlay 按当前项目 scope + 图内节点推导出的 case/theory scope 聚合；
// 读不到只降级并记 note，不拖垮证据图。超 80 节点 / 160 边按 层→类型→ref 稳定截断。

import {
  SCHEMA,
  NetError,
  netError,
  nowIso,
  readBase,
  resolveSelection,
  sessionIdOf,
  theoryDocsOf,
  casesOf,
  loadCaseCached,
  loadProjectCached,
  adoptionRowsOf,
  normalizeNodeBase,
  targetInfo,
  truthy,
  splitCsv,
  questionIndex,
  parseRef,
  isPackName,
  overlayFor,
  anchorCtxOf,
} from './core.js'

const NODE_CAP_DEFAULT = 80
const EDGE_CAP = 160
const KIND_ORDER = ['project', 'project_decision', 'project_concept', 'case', 'case_decision', 'case_anchor', 'theory', 'project_anchor', 'unknown']
const EDGE_GROUP_ORDER = ['contains', 'evidence', 'refs', 'inferred', 'personal']

function makeEdgeIdFactory() {
  let n = 0
  return () => `e${++n}`
}

function styleOf(kind) {
  switch (kind) {
    case 'project':
      return { role_color: 'project', shape: 'circle' }
    case 'project_decision':
      return { role_color: 'project', shape: 'diamond' }
    case 'project_concept':
      return { role_color: 'project', shape: 'diamond' }
    case 'project_anchor':
      return { role_color: 'project', shape: 'dot' }
    case 'case':
      return { role_color: 'case', shape: 'square' }
    case 'case_decision':
      return { role_color: 'case', shape: 'diamond' }
    case 'case_anchor':
      return { role_color: 'case', shape: 'dot' }
    case 'theory':
      return { role_color: 'theory', shape: 'triangle' }
    default:
      return { role_color: 'project', shape: 'circle' }
  }
}

function parseEdgeControls(raw) {
  const list = splitCsv(raw, { max: 8 })
  const on = new Set()
  const aliases = { nav: 'refs', '引用': 'refs', '推断': 'inferred', '个人': 'personal' }
  if (!list.length) {
    on.add('evidence')
    return [...on]
  }
  for (const v of list) {
    const key = aliases[v] ?? v
    if (['evidence', 'refs', 'inferred', 'personal'].includes(key)) on.add(key)
  }
  return [...on]
}

function parseRoot(base, rawRoot, sel) {
  const raw = String(rawRoot ?? '').trim()
  if (!raw) {
    if (!sel.current) throw netError('E_NO_PROJECT', '还没有当前项目：请先选择项目，或用 root=case:… / root=theory:… 指定根', { status: 409, detail: sel.stale ? { stale: true, source: sel.stale.source, reason: sel.stale.reason } : { stale: false } })
    return { kind: 'project', ref: `project:${sel.current.project_id}`, pid: sel.current.project_id, rel: null }
  }
  if (raw.startsWith('case:')) {
    const p = parseRef(raw)
    if (!p.ok || p.kind !== 'case') throw netError('E_ARGS', `root 非法：${raw}`, { status: 400 })
    if (p.type === 'anchor') throw netError('E_ARGS', 'root 只支持 case:<id>（不带 #dN/#aN）', { status: 400 })
    return { kind: 'case', ref: `case:${p.case_id}`, caseId: p.case_id }
  }
  if (raw.startsWith('theory:')) {
    // 允许 theory:<pack>（包级根）或完整理论节点（归一到包）
    if (raw.includes('@')) {
      const p = parseRef(raw)
      if (!p.ok || p.kind !== 'theory') throw netError('E_ARGS', `root 非法：${raw}`, { status: 400 })
      return { kind: 'theory', ref: `theory:${p.pack}`, pack: p.pack }
    }
    const pack = raw.slice('theory:'.length).split('/')[0]
    if (!isPackName(pack)) throw netError('E_ARGS', `root 非法：${raw}`, { status: 400 })
    return { kind: 'theory', ref: `theory:${pack}`, pack }
  }
  if (raw.startsWith('project:')) {
    const p = parseRef(raw)
    if (!p.ok || p.kind !== 'project' || p.type === 'anchor') throw netError('E_ARGS', `root 非法：${raw}`, { status: 400 })
    return { kind: 'project', ref: `project:${p.project_id}`, pid: p.project_id, rel: p.rel ?? null }
  }
  throw netError('E_ARGS', `root 非法：${raw}（支持 project:<pid>、case:<id>、theory:<pack>）`, { status: 400 })
}

function rootScopeOf(root) {
  if (root.kind === 'project') return { kind: 'project', id: root.pid }
  if (root.kind === 'case') return { kind: 'case', id: root.caseId }
  if (root.kind === 'theory') return { kind: 'theory', id: root.pack }
  return null
}

export function buildGraph(env, params = {}) {
  const base = readBase(env)
  const session = sessionIdOf(params.session)
  const sel = resolveSelection(base, { session, project: params.project })
  const root = parseRoot(base, params.root, sel)
  const depthRaw = params.depth != null && params.depth !== '' ? Number(params.depth) : NaN
  const depth = Number.isFinite(depthRaw) ? Math.min(Math.max(Math.floor(depthRaw), 1), 4) : 2
  const enabled = parseEdgeControls(params.edges)
  const edgeOn = (g) => enabled.includes(g)
  const expandSet = new Set(splitCsv(params.expand, { max: 24 }))
  const roleFilter = String(params.role ?? '').trim() || null
  const qkFilter = String(params.question_key ?? '').trim() || null
  const fromParam = String(params.from ?? '').trim() || null
  const toParam = String(params.to ?? '').trim() || null
  const limitRaw = Number(params.limit)
  const nodeCap = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(Math.max(Math.floor(limitRaw), 1), 200) : NODE_CAP_DEFAULT

  const t = theoryDocsOf(base)
  const cs = casesOf(base)
  const nodes = new Map()
  const edgeList = []
  const qkByRef = new Map()
  const rolesByRef = new Map()
  const notes = [...base.notes]

  const addNodeRaw = (ref, kind, layer, extra = {}) => {
    if (!ref) return null
    const existing = nodes.get(ref)
    if (existing) {
      if (extra.title && !existing.title) existing.title = extra.title
      if (extra.subtitle && !existing.subtitle) existing.subtitle = extra.subtitle
      if (extra.source && !existing.source?.path && !existing.source?.at) existing.source = extra.source
      if (extra.expandable) existing.expandable = true
      if (extra.unresolved === false) existing.unresolved = false
      if (extra.expanded) existing.expanded = true
      return existing
    }
    const st = styleOf(kind)
    const node = {
      ref,
      kind,
      layer,
      title: extra.title ?? ref,
      subtitle: extra.subtitle ?? null,
      role_color: st.role_color,
      shape: st.shape,
      expandable: Boolean(extra.expandable),
      expanded: Boolean(extra.expanded),
      unresolved: extra.unresolved ?? true,
      source: { path: extra.source?.path ?? null, at: extra.source?.at ?? null },
    }
    nodes.set(ref, node)
    return node
  }

  // 边去重键：kind|from|to|role|source
  const addEdge = (from, to, data) => {
    if (!from || !to) return null
    const kind = data.kind ?? 'contains'
    const group = data.group ?? (kind === 'contains' ? 'contains' : 'evidence')
    const role = data.role ?? null
    const key = `${kind}|${from}|${to}|${role ?? ''}|${data.source ?? 'declared'}|${data.overlay_scope ? `${data.overlay_scope.kind}:${data.overlay_scope.id}` : ''}`
    if (edgeList.some((e) => e._key === key)) return null
    const e = {
      _key: key,
      id: null,
      from,
      to,
      kind,
      group,
      role,
      label: role,
      effect: data.effect ?? null,
      evidence: data.evidence ?? null,
      counterfactual: data.counterfactual ?? null,
      version: data.version ?? null,
      version_state: data.version_state ?? null,
      inferred: Boolean(data.inferred),
      by: data.by ?? null,
      at: data.at ?? null,
      source: data.source ?? 'declared',
      ...(data.overlay_scope ? { overlay_scope: data.overlay_scope } : {}),
      ...(data.resolved !== undefined ? { resolved: Boolean(data.resolved) } : {}),
      ...(data.via ? { via: data.via } : {}),
    }
    edgeList.push(e)
    return e
  }

  const titleOfRef = (ref, fallback = null) => {
    if (fallback) return fallback
    const p = parseRef(ref)
    if (!p.ok) return ref
    if (p.kind === 'case') {
      const rec = cs.byId.get(p.case_id)
      if (rec) return rec.title ?? `case:${p.case_id}`
      return `case:${p.case_id}`
    }
    if (p.kind === 'theory') {
      const doc = t.byKey.get(`${p.pack}/${p.rel}`) ?? t.byRef.get(ref)
      if (doc) return doc.title
      if (p.rel?.startsWith('constraints/')) return p.rel.slice('constraints/'.length).replace(/\.md$/, '')
      return p.rel ? p.rel.split('/').pop().replace(/\.md$/, '') : p.pack
    }
    return ref
  }

  const projectStates = new Map()
  const ensureProject = (pid) => {
    if (projectStates.has(pid)) return projectStates.get(pid)
    const r = loadProjectCached(base, pid, { withReadiness: false })
    projectStates.set(pid, r)
    return r
  }

  const kindForProjectRef = (pid, ref) => {
    const r = ensureProject(pid)
    if (!r.ok) return { kind: pKindFromRef(ref), layer: 2, title: titleOfRef(ref), unresolved: true }
    const lp = r.project
    const c = (lp.concepts ?? []).find((x) => x.ref === ref)
    if (c) return { kind: c.type === 'Decision' ? 'project_decision' : 'project_concept', layer: 1, title: c.title, unresolved: false, concept: c }
    const a = (lp.anchors ?? []).find((x) => x.ref === ref)
    if (a) {
      const con = (lp.concepts ?? []).find((x) => x.ref === a.concept)
      return { kind: 'project_anchor', layer: 2, title: a.note ?? a.at ?? ref, subtitle: a.kind ?? null, unresolved: false, anchor: a, concept: con }
    }
    if (ref === `project:${pid}`) return { kind: 'project', layer: 0, title: lp.name, unresolved: false }
    return { kind: 'project_concept', layer: 2, title: titleOfRef(ref), unresolved: true }
  }

  // 把任意 ref 补成图内节点（含推导 kind/title/layer）
  const ensureNode = (ref, layerHint, extra = {}) => {
    if (nodes.has(ref)) return nodes.get(ref)
    const p = parseRef(ref)
    let kind = 'unknown'
    let layer = layerHint ?? 2
    let title = extra.title ?? null
    let subtitle = extra.subtitle ?? null
    let source = extra.source ?? { path: null, at: null }
    let unresolved = true
    let expandable = false
    if (p.ok && p.type === 'anchor') {
      if (p.kind === 'case') {
        kind = p.anchor.type === 'd' ? 'case_decision' : 'case_anchor'
        const lc = loadCaseCached(base, `case:${p.case_id}`, { includeInferred: true })
        if (lc?.found) {
          unresolved = false
          title = title ?? (p.anchor.type === 'd' ? lc.decisions?.[p.anchor.n - 1]?.question ?? lc.title : lc.anchors?.[p.anchor.n - 1]?.note ?? lc.title ?? null)
          subtitle = subtitle ?? (p.anchor.type === 'd' ? '决定' : lc.anchors?.[p.anchor.n - 1]?.kind ?? null)
          if (p.anchor.type === 'a') source = { path: lc.root ?? null, at: lc.anchors?.[p.anchor.n - 1]?.at ?? null }
        }
      } else if (p.kind === 'project') {
        kind = 'project_anchor'
        const kr = kindForProjectRef(p.project_id, ref)
        unresolved = kr.unresolved
        title = title ?? kr.title
        subtitle = subtitle ?? kr.subtitle ?? null
        if (kr.anchor) source = { path: `cobweb/${kr.anchor.concept_rel ?? ''}`.replace(/\/$/, '') || null, at: kr.anchor.at ?? null }
        if (kr.concept) source = { path: `cobweb/${kr.concept.rel}`, at: kr.anchor?.at ?? null }
      }
    } else if (p.ok && p.type === 'node') {
      if (p.kind === 'case') {
        kind = 'case'
        const rec = cs.byId.get(p.case_id)
        if (rec) {
          unresolved = false
          title = title ?? rec.title
          subtitle = subtitle ?? rec.family ?? null
          source = { path: rec.legacy_ref ?? `cases/${rec.case_id}/case.md`, at: null }
        }
      } else if (p.kind === 'project') {
        if (p.rel) {
          const kr = kindForProjectRef(p.project_id, ref)
          kind = kr.kind
          layer = layerHint ?? kr.layer
          unresolved = kr.unresolved
          title = title ?? kr.title
          subtitle = subtitle ?? kr.subtitle ?? (kr.concept?.type ?? null)
          source = { path: `cobweb/${p.rel}`, at: null }
        } else {
          kind = 'project'
          layer = layerHint ?? 0
          const kr = kindForProjectRef(p.project_id, ref)
          unresolved = kr.unresolved
          title = title ?? kr.title
        }
      } else if (p.kind === 'theory') {
        kind = 'theory'
        const doc = t.byKey.get(`${p.pack}/${p.rel}`)
        if (doc) {
          unresolved = false
          title = title ?? doc.title
          subtitle = subtitle ?? doc.type ?? null
          source = { path: `packs/${p.pack}/${p.rel}`, at: null }
        } else {
          title = title ?? p.rel?.split('/').pop()?.replace(/\.md$/, '') ?? p.pack
          subtitle = subtitle ?? p.pack
        }
      }
    }
    return addNodeRaw(ref, kind, layer, {
      title: title ?? titleOfRef(ref),
      subtitle,
      source,
      unresolved,
      expandable: expandable || kind === 'case',
    })
  }

  const addOverlayEdges = (scope) => {
    if (!scope) return
    let ov
    try {
      ov = overlayFor(scope, { libraryDir: base.lib, ...anchorCtxOf(base) })
    } catch (e) {
      notes.push(`overlay 读取失败（${scope.kind}:${scope.id}）：${e?.message ?? e}；仅降级推断/个人边`)
      return
    }
    if (ov.issues?.length) {
      for (const it of ov.issues ?? []) {
        if (it.level === 'WARN') notes.push(it.message ?? String(it))
        else if (it.level === 'FAIL') notes.push(`overlay 读取失败（${scope.kind}:${scope.id}）：${it.message ?? it.code ?? 'overlay 不合法'}；仅降级推断/个人边`)
      }
    }
    for (const e of ov.overlay?.edges ?? []) {
      const isInferred = e.kind === 'aligns_with'
      const isPersonal = e.kind === 'related'
      if (isInferred && !edgeOn('inferred')) continue
      if (isPersonal && !edgeOn('personal')) continue
      if (!isInferred && !isPersonal) continue
      const fromIn = nodes.has(e.from)
      const toIn = nodes.has(e.to)
      if (!fromIn && !toIn) continue
      if (!fromIn) ensureNode(e.from, 2, {})
      if (!toIn) ensureNode(e.to, 2, {})
      addEdge(e.from, e.to, {
        kind: e.kind,
        group: isInferred ? 'inferred' : 'personal',
        evidence: Array.isArray(e.evidence) ? e.evidence : null,
        inferred: true,
        by: e.by ?? null,
        at: e.at ?? null,
        source: 'overlay',
        overlay_scope: { kind: scope.kind, id: scope.id },
        ...(e.note ? { effect: e.note } : {}),
      })
    }
  }

  // 由图内现有节点推导 overlay scope（case/theory）；不扫全部 scope。
  const derivedScopes = (rootScope) => {
    const out = []
    const seen = new Set()
    const push = (scope) => {
      if (!scope) return
      const k = `${scope.kind}:${scope.id}`
      if (seen.has(k)) return
      seen.add(k)
      out.push(scope)
    }
    push(rootScope)
    for (const ref of nodes.keys()) {
      const p = parseRef(ref)
      if (!p.ok) continue
      if (p.kind === 'case' && p.case_id) push({ kind: 'case', id: p.case_id })
      if (p.kind === 'theory' && p.pack) push({ kind: 'theory', id: p.pack })
    }
    return out
  }

  let rootRef = root.ref
  let rootKind = root.kind
  let rootTitle = ''
  let layerLabels = { 0: '项目', 1: '决策/方法', 2: '理论/案例/锚点', 3: '扩展' }

  if (root.kind === 'project') {
    const r = ensureProject(root.pid)
    if (!r.ok) {
      const e = r.error ?? {}
      if (e.code === 'E_NOT_FOUND') throw netError('E_NOT_FOUND', `项目不存在：${root.pid}`, { status: 404 })
      throw netError('E_NO_PROJECT', `项目不可读：${e.message ?? 'unknown'}`, { status: 409, detail: { stale: true, reason: e.reason ?? 'unregistered' } })
    }
    const lp = r.project
    rootRef = `project:${root.pid}`
    rootTitle = lp.name ?? root.pid
    layerLabels = { 0: '项目', 1: '决策/方法', 2: '理论/案例/锚点', 3: '扩展' }
    if (root.rel) {
      const node = ensureNode(`${rootRef}/${root.rel}`, 0, {})
      rootRef = node?.ref ?? rootRef
      rootTitle = node?.title ?? rootTitle
    } else {
      addNodeRaw(rootRef, 'project', 0, { title: rootTitle, subtitle: '项目', source: { path: null, at: null }, unresolved: false })
    }
    const concepts = lp.concepts ?? []
    const decisionsByRef = new Map((lp.decisions ?? []).map((d) => [d.ref, d]))
    for (const c of concepts) {
      const isDec = c.type === 'Decision'
      if (root.rel && c.ref === `${rootRef}`) {
        // 根就是该概念时仍加它的锚点/影响，但不再加 contains
      } else {
        addNodeRaw(c.ref, isDec ? 'project_decision' : 'project_concept', 1, {
          title: c.title,
          subtitle: isDec ? (decisionsByRef.get(c.ref)?.question_key ?? null) : c.type,
          expandable: (c.anchors?.length ?? 0) > 0,
          expanded: expandSet.has(c.ref),
          unresolved: false,
          source: { path: `cobweb/${c.rel}`, at: null },
        })
        addEdge(rootRef, c.ref, { kind: 'contains', group: 'contains' })
      }
      if (isDec) qkByRef.set(c.ref, decisionsByRef.get(c.ref)?.question_key ?? null)
    }
    // 决定的影响边（证据）、superseded_by
    for (const d of lp.decisions ?? []) {
      const roles = new Set()
      for (const inf of d.influences ?? []) {
        if (!inf || typeof inf.node !== 'string') continue
        if (inf.role) roles.add(inf.role)
        ensureNode(inf.node, 2, { title: inf.title ?? null })
        addEdge(d.ref, inf.node, {
          kind: 'informed_by',
          group: 'evidence',
          role: inf.role ?? null,
          effect: inf.effect ?? null,
          evidence: inf.evidence ?? null,
          counterfactual: inf.counterfactual ?? null,
          version: inf.version ?? null,
          version_state: inf.version_state ?? null,
          source: 'declared',
        })
      }
      rolesByRef.set(d.ref, roles)
      if (d.superseded_by) {
        ensureNode(d.superseded_by, 1, {})
        addEdge(d.ref, d.superseded_by, { kind: 'superseded_by', group: 'evidence', source: 'declared' })
      }
    }
    // based_on 只连 basis.cases
    const basisCases = lp.basis?.basis?.cases ?? []
    for (const bc of basisCases) {
      if (!bc?.case_id) continue
      const ref = `case:${bc.case_id}`
      ensureNode(ref, 2, { title: bc.title ?? null })
      addEdge(rootRef, ref, { kind: 'based_on', group: 'evidence', source: 'declared' })
    }
    // 引用/导航（cites/related/same_question）
    if (edgeOn('refs')) {
      for (const c of lp.cites ?? []) {
        if (!nodes.has(c.from)) continue
        const p = parseRef(c.ref)
        if (!p.ok || p.type === 'url' || p.type === 'legacy') continue
        ensureNode(c.ref, 2, { title: c.title ?? null })
        addEdge(c.from, c.ref, { kind: c.via === 'related' ? 'related' : 'cites', group: 'refs', via: c.via ?? 'refs', source: 'declared' })
      }
      // same_question：项目决策 → 同 key 的其他决策（案例决定）；同 key 才连
      try {
        const seen = new Set()
        for (const d of lp.decisions ?? []) {
          if (!d.question_key) continue
          for (const other of sameQuestionTargets(base, d.question_key)) {
            if (other === d.ref || seen.has(`${d.ref}|${other}`)) continue
            seen.add(`${d.ref}|${other}`)
            ensureNode(other, 2, {})
            addEdge(d.ref, other, { kind: 'same_question', group: 'refs', source: 'derived' })
            if (seen.size >= 24) break
          }
          if (seen.size >= 24) break
        }
      } catch {
        /* same_question 是可选边，算不出不影响证据图 */
      }
    }
    // expand：项目概念/决定的锚点 + implements；case 展开其决定/锚点
    for (const ref of expandSet) {
      const node = nodes.get(ref)
      if (!node) continue
      if (node.kind === 'project_concept' || node.kind === 'project_decision') {
        const concept = (lp.concepts ?? []).find((c) => c.ref === ref)
        if (!concept) continue
        node.expanded = true
        for (const a of concept.anchors ?? []) {
          addNodeRaw(a.ref, 'project_anchor', 2, {
            title: a.note ?? a.at ?? a.ref,
            subtitle: a.kind ?? null,
            expandable: false,
            expanded: false,
            unresolved: a.resolved === false,
            source: { path: `cobweb/${concept.rel}`, at: a.at ?? null },
          })
          addEdge(ref, a.ref, { kind: 'contains', group: 'contains' })
          for (const impl of lp.implements ?? []) {
            if (impl.from !== a.ref) continue
            ensureNode(impl.ref, 2, { title: impl.title ?? null })
            addEdge(a.ref, impl.ref, { kind: 'implements', group: 'evidence', resolved: impl.resolved !== false, source: 'declared' })
          }
        }
      } else if (node.kind === 'case') {
        const p = parseRef(ref)
        if (!p.ok || !p.case_id) continue
        const lc = loadCaseCached(base, `case:${p.case_id}`, { includeInferred: true })
        if (!lc?.found) continue
        node.expanded = true
        for (const d of lc.decisions ?? []) {
          const dRef = d.ref ?? `case:${p.case_id}#${d.id}`
          addNodeRaw(dRef, 'case_decision', 2, { title: d.question ?? d.id, subtitle: d.question_key ?? null, expanded: false, expandable: false, unresolved: false, source: { path: lc.legacy_ref ?? `cases/${p.case_id}/case.md`, at: d.id ?? null } })
          addEdge(ref, dRef, { kind: 'contains', group: 'contains' })
          qkByRef.set(dRef, d.question_key ?? null)
          const roles = new Set()
          for (const item of Array.isArray(d.inferred_fields) && d.inferred_fields.includes('influences') ? [] : Array.isArray(d.declared?.influences) ? d.declared.influences : []) {
            if (!item || typeof item.node !== 'string') continue
            if (item.role) roles.add(item.role)
            ensureNode(item.node, 2, { title: item.title ?? null })
            addEdge(dRef, item.node, { kind: 'informed_by', group: 'evidence', role: item.role ?? null, effect: item.effect ?? null, evidence: item.evidence ?? null, counterfactual: item.counterfactual ?? null, version: item.version ?? null, version_state: null, source: 'declared' })
          }
          rolesByRef.set(dRef, roles)
        }
        for (const a of lc.anchors ?? []) {
          addNodeRaw(a.ref, 'case_anchor', 2, { title: a.note ?? a.at ?? a.ref, subtitle: a.kind ?? null, unresolved: a.resolved === false, source: { path: lc.root ?? null, at: a.at ?? null } })
          addEdge(ref, a.ref, { kind: 'contains', group: 'contains' })
        }
      }
    }
    // overlay：当前项目 scope + 图内节点推导出的 case/theory scope（+ 对根是 case 的？不，这里根是项目）
    for (const scope of derivedScopes({ kind: 'project', id: root.pid })) addOverlayEdges(scope)
    // 根是项目概念时，把它的决策影响补上
    if (root.rel) {
      const d = decisionsByRef.get(rootRef)
      if (d) {
        const roles = new Set()
        for (const inf of d.influences ?? []) {
          if (!inf || typeof inf.node !== 'string') continue
          if (inf.role) roles.add(inf.role)
          ensureNode(inf.node, 2, { title: inf.title ?? null })
          addEdge(d.ref, inf.node, { kind: 'informed_by', group: 'evidence', role: inf.role ?? null, effect: inf.effect ?? null, evidence: inf.evidence ?? null, counterfactual: inf.counterfactual ?? null, version: inf.version ?? null, version_state: inf.version_state ?? null, source: 'declared' })
        }
        rolesByRef.set(d.ref, roles)
      }
    }
  } else if (root.kind === 'case') {
    const caseId = root.caseId
    if (!cs.byId.has(caseId)) throw netError('E_NOT_FOUND', `案例不存在：case:${caseId}`, { status: 404 })
    const lc = loadCaseCached(base, `case:${caseId}`, { includeInferred: true })
    if (!lc?.found) throw netError('E_NOT_FOUND', `案例读不出：case:${caseId}`, { status: 404 })
    rootRef = `case:${caseId}`
    rootTitle = lc.title ?? rootRef
    layerLabels = { 0: '案例', 1: '决定/锚点', 2: '理论/案例' }
    addNodeRaw(rootRef, 'case', 0, { title: rootTitle, subtitle: lc.family ?? null, expandable: false, expanded: false, unresolved: false, source: { path: lc.legacy_ref ?? `cases/${caseId}/case.md`, at: null } })
    for (const d of lc.decisions ?? []) {
      const dRef = d.ref ?? `case:${caseId}#${d.id}`
      addNodeRaw(dRef, 'case_decision', 1, { title: d.question ?? d.id, subtitle: d.question_key ?? null, expandable: false, unresolved: false, source: { path: lc.legacy_ref ?? `cases/${caseId}/case.md`, at: d.id ?? null } })
      addEdge(rootRef, dRef, { kind: 'contains', group: 'contains' })
      qkByRef.set(dRef, d.question_key ?? null)
      const roles = new Set()
      const declared = Array.isArray(d.inferred_fields) && d.inferred_fields.includes('influences') ? [] : Array.isArray(d.declared?.influences) ? d.declared.influences : []
      for (const item of declared) {
        if (!item || typeof item.node !== 'string') continue
        if (item.role) roles.add(item.role)
        ensureNode(item.node, 2, { title: item.title ?? null })
        addEdge(dRef, item.node, { kind: 'informed_by', group: 'evidence', role: item.role ?? null, effect: item.effect ?? null, evidence: item.evidence ?? null, counterfactual: item.counterfactual ?? null, version: item.version ?? null, version_state: null, source: 'declared' })
      }
      rolesByRef.set(dRef, roles)
    }
    for (const a of lc.anchors ?? []) {
      addNodeRaw(a.ref, 'case_anchor', 1, { title: a.note ?? a.at ?? a.ref, subtitle: a.kind ?? null, unresolved: a.resolved === false, source: { path: lc.root ?? null, at: a.at ?? null } })
      addEdge(rootRef, a.ref, { kind: 'contains', group: 'contains' })
    }
    if (edgeOn('refs')) {
      for (const r of lc.refs ?? []) {
        const p = parseRef(r)
        if (!p.ok || p.type === 'url' || p.type === 'legacy') continue
        ensureNode(r, 2, {})
        addEdge(rootRef, r, { kind: 'cites', group: 'refs', source: 'declared' })
      }
    }
    for (const scope of derivedScopes({ kind: 'case', id: caseId })) addOverlayEdges(scope)
  } else {
    // theory 包级根：理论包 → 被采纳概念 → 决定
    const pack = root.pack
    const docs = t.byPack.get(pack)
    if (!docs || !docs.length) throw netError('E_NOT_FOUND', `理论包不存在或没有理论概念：${pack}`, { status: 404 })
    rootRef = `theory:${pack}`
    rootTitle = docs[0]?.pack_title ?? pack
    layerLabels = { 0: '理论包', 1: '被采纳概念', 2: '决定' }
    addNodeRaw(rootRef, 'theory', 0, { title: rootTitle, subtitle: pack, expandable: false, expanded: false, unresolved: false, source: { path: `packs/${pack}`, at: null } })
    const rows = adoptionRowsOf(base).rows.filter((r) => {
      const p = parseRef(r.node)
      return p.ok && p.kind === 'theory' && p.pack === pack
    })
    for (const r of rows) {
      ensureNode(r.node, 1, { title: r.title ?? null })
      const tNode = nodes.get(r.node)
      if (tNode && tNode.layer !== 0) {
        tNode.layer = 1
        tNode.unresolved = false
      }
      addEdge(rootRef, r.node, { kind: 'contains', group: 'contains' })
      const dRef = r.decision_ref ?? `${r.kind}:${r.case_id ?? r.project_id}:${r.decision_id ?? ''}`
      if (!nodes.has(dRef)) {
        const isCase = r.kind === 'case'
        const kr = isCase
          ? { kind: 'case_decision', title: r.decision_title ?? r.question_key ?? dRef, subtitle: r.case_title ?? r.question_key ?? null, unresolved: false }
          : { kind: 'project_decision', title: r.decision_title ?? r.question_key ?? dRef, subtitle: r.question_key ?? null, unresolved: false }
        addNodeRaw(dRef, kr.kind, 2, {
          title: kr.title,
          subtitle: kr.subtitle,
          unresolved: kr.unresolved,
          source: { path: isCase ? `case:${r.case_id}` : r.decision_ref?.startsWith('project:') ? `cobweb/${r.decision_ref.split('/').slice(1).join('/')}` : null, at: null },
        })
        qkByRef.set(dRef, r.question_key ?? null)
        rolesByRef.set(dRef, new Set())
      }
      if (r.role) rolesByRef.get(dRef)?.add(r.role)
      addEdge(dRef, r.node, {
        kind: 'informed_by',
        group: 'evidence',
        role: r.role ?? null,
        effect: r.effect ?? null,
        evidence: r.evidence ?? null,
        counterfactual: r.counterfactual ?? null,
        version: r.version ?? null,
        version_state: r.version_state ?? null,
        source: 'declared',
      })
    }
    if (edgeOn('refs')) {
      const seen = new Set()
      for (const r of rows) {
        const dRef = r.decision_ref ?? `${r.kind}:${r.case_id ?? r.project_id}:${r.decision_id ?? ''}`
        for (const other of sameQuestionTargets(base, r.question_key)) {
          if (other === dRef || !nodes.has(other)) continue
          const k = dRef < other ? `${dRef}|${other}` : `${other}|${dRef}`
          if (seen.has(k)) continue
          seen.add(k)
          addEdge(dRef, other, { kind: 'same_question', group: 'refs', source: 'derived' })
          if (seen.size >= 24) break
        }
      }
    }
    const scopes = derivedScopes({ kind: 'theory', id: pack })
    if (sel.current && !scopes.some((x) => x.kind === 'project' && x.id === sel.current.project_id)) scopes.push({ kind: 'project', id: sel.current.project_id })
    for (const scope of scopes) addOverlayEdges(scope)
  }

  // 过滤：role / question_key（仅保留匹配的决定及其影响边/端点；根保留）
  let finalEdges = edgeList
  if (roleFilter || qkFilter) {
    const keepDecisions = new Set()
    for (const n of nodes.values()) {
      if (!['project_decision', 'case_decision'].includes(n.kind)) continue
      if (qkFilter && qkByRef.get(n.ref) !== qkFilter) continue
      if (roleFilter) {
        const hasRole = rolesByRef.get(n.ref)?.has(roleFilter) || edgeList.some((e) => e.from === n.ref && e.kind === 'informed_by' && e.role === roleFilter)
        if (!hasRole) continue
      }
      keepDecisions.add(n.ref)
    }
    const connected = new Set([rootRef, ...keepDecisions])
    const outEdges = []
    for (const e of edgeList) {
      if (e.kind !== 'informed_by') continue
      if (!keepDecisions.has(e.from)) continue
      if (roleFilter && e.role !== roleFilter) continue
      outEdges.push(e)
      connected.add(e.from)
      connected.add(e.to)
    }
    for (const e of edgeList) {
      if (e.kind === 'informed_by') continue
      if (!connected.has(e.from) || !connected.has(e.to)) continue
      outEdges.push(e)
    }
    finalEdges = outEdges
    for (const ref of [...nodes.keys()]) if (!connected.has(ref)) nodes.delete(ref)
  }

  // 截断：按 层→类型→ref 稳定排序
  const allNodes = [...nodes.values()].sort((a, b) => {
    const la = a.layer - b.layer
    if (la) return la
    const ka = KIND_ORDER.indexOf(a.kind)
    const kb = KIND_ORDER.indexOf(b.kind)
    if (ka !== kb) return ka - kb
    return String(a.ref).localeCompare(String(b.ref))
  })
  const keptNodes = allNodes.slice(0, nodeCap)
  const keptSet = new Set(keptNodes.map((n) => n.ref))
  const idOf = makeEdgeIdFactory()
  const edgeIn = finalEdges.filter((e) => keptSet.has(e.from) && keptSet.has(e.to))
  const edgeSorted = [...edgeIn].sort((a, b) => {
    const ga = EDGE_GROUP_ORDER.indexOf(a.group)
    const gb = EDGE_GROUP_ORDER.indexOf(b.group)
    if (ga !== gb) return ga - gb
    return String(a.from).localeCompare(String(b.from)) || String(a.to).localeCompare(String(b.to)) || String(a.kind).localeCompare(String(b.kind))
  })
  const keptEdges = edgeSorted.slice(0, EDGE_CAP).map((e) => {
    const { _key, id: _oldId, ...rest } = e
    return { ...rest, id: idOf() }
  })

  // 路径：当前图内无向 BFS，展示保留方向
  let path = null
  if (fromParam || toParam) {
    if (!fromParam || !toParam) {
      path = { from: fromParam, to: toParam, found: false, nodes: [], edges: [], note: '路径需要同时给 from 与 to' }
    } else if (!keptSet.has(fromParam) || !keptSet.has(toParam)) {
      path = { from: fromParam, to: toParam, found: false, nodes: [], edges: [], note: '节点不在当前图中（可能被过滤、收起或截断）；可展开/打开边开关后重试' }
    } else {
      const adj = new Map()
      for (const e of keptEdges) {
        if (!adj.has(e.from)) adj.set(e.from, [])
        if (!adj.has(e.to)) adj.set(e.to, [])
        adj.get(e.from).push({ to: e.to, id: e.id })
        adj.get(e.to).push({ to: e.from, id: e.id })
      }
      const prev = new Map([[fromParam, null]])
      const queue = [fromParam]
      while (queue.length && !prev.has(toParam)) {
        const cur = queue.shift()
        for (const step of adj.get(cur) ?? []) {
          if (prev.has(step.to)) continue
          prev.set(step.to, { from: cur, edge: step.id })
          queue.push(step.to)
        }
      }
      if (!prev.has(toParam)) {
        path = { from: fromParam, to: toParam, found: false, nodes: [], edges: [], note: '在当前边开关下没有路径；打开引用/导航/推断边再试' }
      } else {
        const pnodes = []
        const pedges = []
        let cur = toParam
        while (cur !== null) {
          pnodes.push(cur)
          const step = prev.get(cur)
          if (!step) break
          pedges.push(step.edge)
          cur = step.from
        }
        pnodes.reverse()
        pedges.reverse()
        path = { from: fromParam, to: toParam, found: true, nodes: pnodes, edges: pedges, note: null }
      }
    }
  }

  // 层
  const layerMap = new Map()
  for (const n of keptNodes) {
    if (!layerMap.has(n.layer)) layerMap.set(n.layer, [])
    layerMap.get(n.layer).push(n.ref)
  }
  const layers = [...layerMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([layer, refs]) => ({ layer, label: layerLabels[layer] ?? `第${layer}层`, nodes: refs }))

  const omittedNodes = allNodes.length - keptNodes.length
  const omittedEdges = edgeIn.length - keptEdges.length
  const truncated = omittedNodes > 0 || omittedEdges > 0

  return {
    schema: SCHEMA,
    ok: true,
    as_of: nowIso(),
    root: rootRef,
    controls: { depth, edges: enabled, expand: [...expandSet], role: roleFilter, question_key: qkFilter, limit: nodeCap, from: fromParam, to: toParam },
    nodes: keptNodes,
    edges: keptEdges,
    layers,
    path,
    limits: { nodes: keptNodes.length, edges: keptEdges.length, node_cap: nodeCap, edge_cap: EDGE_CAP, truncated, omitted_nodes: omittedNodes, omitted_edges: omittedEdges },
    notes: [...notes, '不做力导向/全局图；只返回当前根 ego 派生'],
    root_title: rootTitle,
    root_kind: rootKind,
  }
}

// 同问题目标（项目决策/案例决定；只取 ref，供 same_question 边用；≤12/键）
function sameQuestionTargets(base, questionKey) {
  if (!questionKey) return []
  try {
    const idx = questionIndex(base)
    return (idx.get(String(questionKey)) ?? [])
      .map((it) => it.ref)
      .filter((r) => typeof r === 'string' && r)
      .slice(0, 12)
  } catch {
    return []
  }
}

export { rootScopeOf }
