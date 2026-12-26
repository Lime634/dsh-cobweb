// 数据就绪度（P1 §5）：只读、按对象与字段计数；声明（declared）与 sidecar 推断（annotated）分栏、不合并、不换算百分比。
//
// 口径要点：
//   - 分母：项目 = registry（或显式 root）中可读且有 cobweb/ 的项目数；项目决策 = 可读 cobweb 概念里 type: Decision 的条数；
//     案例 = 可读 Case 节点数（旧 + 新 + 注册外部）；案例决定 = 这些案例 decisions[] 条数之和；理论 = packs 包数与理论节点数；
//     解析失败/坏 JSON 的对象列入 unreadable，不进分母；重复对象（同 project_id / 同 case_id）只算一次；
//   - "有" 只看声明的结构化字段（正文/prose 不算；sidecar 只进 annotated，不并入 declared）：
//     question_key 语法合法；options ≥2 非空互异单行；choice/why 非空；influences ≥1 条结构合法（node 语法可解析、role 合法、
//     effect/evidence 非空）；decisive ≥1 条 role=decisive 且 counterfactual+evidence 非空；alternatives ≥1 条 option 非空；
//     anchors ≥1 条通过定位校验（目标存在且片段定位成功；只 WARN 的片段找不到不算通过）；decided_at 合法 RFC3339；
//     outcome.observed 非空；review.verdict ∈ 成立/不成立/未知；review_judged = 成立/不成立；
//     structured_decision = 任一决定同时有 id（声明）+ question_key + choice + why；
//     cases.question_keys = 任一决定有 question_key（声明）；snapshot = 新式快照存在；
//   - 只读：不建 basis、不写 registry/activity/annotations、不改 verified、不改任何文件。
//
// 返回形状（P1 §5 + 补充 theory/trust 两段；annotated 无 sidecar 时为 {}）：
//   { as_of, unreadable, project:{total,with_basis,with_project_id,concepts,concepts_with_anchors,decisions},
//     decisions:{ project:{total,declared,annotated?}, case:{total,declared,annotated?} },
//     cases:{ total, declared:{decisions,structured_decision,anchors,question_keys,options,alternatives,influences,snapshot,outcome}, annotated? },
//     theory:{packs,nodes,digest_ok,with_url}, trust:{'human-reviewed','machine-confirmed',unverified} }

import fs from 'node:fs'
import path from 'node:path'

import {
  isPlainObject,
  isRfc3339,
  isQuestionKey,
  isProjectId,
  parseRef,
} from './ids.js'
import { inspectAnchor } from './anchors.js'
import { readBasis, scanProjectConcepts } from './basis.js'
import { discoverCases, loadCase, readAnnotations, theorySummary } from './cases.js'
import { readRegistry } from './state.js'

export const ROLES = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
export const VALID_VERDICTS = ['成立', '不成立', '未知']

export const DECISION_FIELDS_PROJECT = [
  'question_key',
  'options',
  'choice',
  'why',
  'influences',
  'decisive',
  'alternatives',
  'anchors',
  'decided_at',
  'outcome',
  'review',
  'review_judged',
]
export const DECISION_FIELDS_CASE = [
  'question_key',
  'options',
  'choice',
  'why',
  'influences',
  'decisive',
  'alternatives',
  'anchors',
  'outcome',
  'review',
  'review_judged',
]
export const CASE_FIELDS = [
  'decisions',
  'structured_decision',
  'anchors',
  'question_keys',
  'options',
  'alternatives',
  'influences',
  'snapshot',
  'outcome',
]

const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0
const oneLine = (v) => nonEmpty(v) && !/[\r\n]/.test(v)

export function validOptions(v) {
  if (!Array.isArray(v) || v.length < 2) return false
  if (!v.every(oneLine)) return false
  return new Set(v.map((s) => s.trim())).size === v.length
}

// 结构合法的 influence 项：node 可解析、role 合法、effect/evidence 非空（单行）。
// 注意：decisive 的反事实是独立判据（decisive 计数才要求 counterfactual+evidence 非空），
// 不把“缺 counterfactual 的 decisive”从 influences 里剔掉——它仍是已记录的影响条目，只是不算 decisive。
export function validInfluenceItem(item) {
  if (!isPlainObject(item)) return false
  if (typeof item.node !== 'string') return false
  const p = parseRef(item.node)
  if (!p.ok || (p.type !== 'node' && p.type !== 'anchor')) return false
  if (!ROLES.includes(item.role)) return false
  if (!oneLine(item.effect) || !oneLine(item.evidence)) return false
  return true
}

export function validOutcome(v) {
  return isPlainObject(v) && nonEmpty(v.observed)
}

export function validReview(v) {
  if (!isPlainObject(v)) return { valid: false, judged: false }
  const verdict = typeof v.verdict === 'string' ? v.verdict.trim() : ''
  const valid = VALID_VERDICTS.includes(verdict)
  return { valid, judged: verdict === '成立' || verdict === '不成立' }
}

/**
 * 分析一条 Decision（项目概念或案例决定）的声明字段就绪度（不读盘；anchors 由调用方给定位结果）。
 * 返回 { question_key, options, choice, why, influences, decisive, alternatives, anchors, decided_at, outcome, review, review_judged }。
 * `anchorsPass`：是否至少 1 条锚点通过定位校验（调用方用 inspectAnchor / loadCase 的 resolved 判定）。
 */
export function analyzeDecision(decision, { anchorsPass = false } = {}) {
  const d = isPlainObject(decision) ? decision : {}
  const inf = Array.isArray(d.influences) ? d.influences : []
  const validInfluences = inf.filter((x) => isPlainObject(x) && validInfluenceItem(x))
  const decisive = inf.some((x) => isPlainObject(x) && x.role === 'decisive' && validInfluenceItem(x) && oneLine(x.counterfactual))
  const alts = Array.isArray(d.alternatives) ? d.alternatives : []
  const review = validReview(d.review)
  return {
    question_key: isQuestionKey(d.question_key),
    options: validOptions(d.options),
    choice: nonEmpty(d.choice),
    why: nonEmpty(d.why),
    influences: validInfluences.length >= 1,
    decisive,
    alternatives: alts.some((a) => isPlainObject(a) && nonEmpty(a.option)),
    anchors: Boolean(anchorsPass),
    decided_at: isRfc3339(d.decided_at),
    outcome: validOutcome(d.outcome),
    review: review.valid,
    review_judged: review.judged,
  }
}

function anchorPass(anchor, baseDir, { allowUrl = false } = {}) {
  if (!isPlainObject(anchor) || typeof anchor.at !== 'string') return false
  try {
    const insp = inspectAnchor({ ...anchor, implements: null }, baseDir, { allowUrl, allowImplements: true, path: 'anchors' })
    return insp.resolved === true && insp.fragmentFound !== false
  } catch {
    return false
  }
}

function anchorsPass(anchors, baseDir, opts = {}) {
  if (!Array.isArray(anchors) || !baseDir) return false
  return anchors.some((a) => anchorPass(a, baseDir, opts))
}

function emptyDeclared(fields) {
  const o = {}
  for (const f of fields) o[f] = 0
  return o
}

function nowIso(now) {
  if (typeof now === 'string' && isRfc3339(now)) return now.trim()
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString()
  return new Date().toISOString()
}

function rawAnnotationsArg(x) {
  if (x == null) return null
  if (isPlainObject(x) && Array.isArray(x.cases)) return x
  if (isPlainObject(x) && isPlainObject(x.annotations) && Array.isArray(x.annotations.cases)) return x.annotations
  return null
}

function sidecarEntryFor(raw, legacyRef, caseId) {
  if (!raw || !Array.isArray(raw.cases)) return null
  return raw.cases.find((c) => isPlainObject(c) && (c.case_ref === legacyRef || (caseId && c.case_id === caseId))) ?? null
}

/**
 * 计算数据就绪度（只读；P1 §5）。
 * 参数：
 *   projectRoot   显式项目根；给了就只统计这一个项目（否则用 registry 中可达的 roots）
 *   libraryDir    知识库根（只读；不存在则理论/案例段为空）
 *   registry      项目 registry（projects.json 形状 / 数组 / null）；未传时读状态目录（只读）
 *   casesRegistry 案例 registry（cases.json）；未传时读状态目录
 *   annotations   已读的 annotations.json（未传时读库内文件）
 *   now / as_of   注入时间（测试可固定 as_of）
 *   webDir        默认 'cobweb'
 */
export function computeReadiness({
  projectRoot = null,
  libraryDir = '',
  registry,
  casesRegistry,
  annotations,
  now,
  webDir = 'cobweb',
} = {}) {
  const asOf = nowIso(now)
  const lib = String(libraryDir ?? '').trim()
  const libAbs = lib ? path.resolve(lib) : ''
  const unreadable = []
  const result = {
    as_of: asOf,
    unreadable,
    project: { total: 0, with_basis: 0, with_project_id: 0, concepts: 0, concepts_with_anchors: 0, decisions: 0 },
    decisions: {
      project: { total: 0, declared: emptyDeclared(DECISION_FIELDS_PROJECT), annotated: {} },
      case: { total: 0, declared: emptyDeclared(DECISION_FIELDS_CASE), annotated: {} },
    },
    cases: { total: 0, declared: emptyDeclared(CASE_FIELDS), annotated: {} },
    theory: { packs: 0, nodes: 0, digest_ok: 0, with_url: 0 },
    trust: { 'human-reviewed': 0, 'machine-confirmed': 0, unverified: 0 },
  }
  const projDecl = result.decisions.project.declared
  const caseDecl = result.decisions.case.declared
  const casesDecl = result.cases.declared

  // ── 项目与项目决策 ────────────────────────────────────────────────
  let roots = []
  if (projectRoot) {
    roots = [path.resolve(String(projectRoot))]
  } else {
    let projects = []
    if (registry === null) projects = []
    else if (Array.isArray(registry)) {
      // 数组元素看起来像项目条目才当 projects registry；否则当 cases registry（忽略，外部案例走 casesRegistry）。
      if (registry.some((x) => isPlainObject(x) && ('roots' in x || 'project_id' in x))) projects = registry
    } else if (isPlainObject(registry) && Array.isArray(registry.projects)) projects = registry.projects
    else if (isPlainObject(registry) && isPlainObject(registry.registry) && Array.isArray(registry.registry.projects)) projects = registry.registry.projects
    else if (registry === undefined) {
      const rr = readRegistry()
      if (rr.ok) projects = rr.registry.projects
      else {
        for (const it of rr.issues) unreadable.push({ kind: 'registry', path: 'projects.json', code: it.code, message: it.message })
      }
    }
    for (const p of projects) {
      if (!isPlainObject(p)) continue
      for (const r of Array.isArray(p.roots) ? p.roots : [p.root]) {
        if (typeof r === 'string' && r.trim()) roots.push(path.resolve(r))
      }
    }
  }
  const seenProjectKeys = new Set()
  const seenRoots = new Set()
  for (const root of roots) {
    if (seenRoots.has(root)) continue
    seenRoots.add(root)
    const webDirAbs = path.join(root, webDir)
    if (!fs.existsSync(webDirAbs)) continue // 没有 cobweb/ 的不算项目
    const rb = readBasis(root, { webDir })
    if (rb.present && !rb.ok) {
      const first = rb.issues[0]
      unreadable.push({ kind: 'project', path: root, code: first?.code ?? 'E_BASIS_JSON', message: first?.message ?? 'basis 损坏' })
      continue // 坏 basis 的项目不进分母
    }
    const key = rb.present && rb.basis?.project_id ? rb.basis.project_id : `root:${root}`
    if (seenProjectKeys.has(key)) continue // 重复对象（同 project_id 多 root / 重复 root）只算一次
    seenProjectKeys.add(key)

    result.project.total += 1
    if (rb.present && rb.basis) {
      result.project.with_basis += 1
      if (isProjectId(rb.basis.project_id)) result.project.with_project_id += 1
    }
    const { concepts, errors } = scanProjectConcepts(root, { webDir })
    for (const e of errors) {
      unreadable.push({ kind: 'project_concept', path: `${webDir}/${e.rel}`, code: e.code, message: e.message })
    }
    result.project.concepts += concepts.length
    for (const c of concepts) {
      const meta = c.meta
      const type = String(meta.type ?? '').trim()
      const anchorsOk = anchorsPass(meta.anchors, root, { allowUrl: false })
      if (anchorsOk) result.project.concepts_with_anchors += 1
      if (type !== 'Decision') continue
      result.project.decisions += 1
      result.decisions.project.total += 1
      const a = analyzeDecision(meta, { anchorsPass: anchorsOk })
      for (const f of DECISION_FIELDS_PROJECT) if (a[f]) projDecl[f] += 1
    }
  }

  // ── 案例 / 案例决定 / 理论 / 信任 ──────────────────────────────────
  // 兼容调用方把 cases.json 当作 registry 传入（P4 外层 contexts 里常见）：自动识别为 casesRegistry。
  let regForCases = casesRegistry
  if (regForCases === undefined && isPlainObject(registry) && Array.isArray(registry.cases)) {
    regForCases = registry
  }
  let annRead = null
  let annRaw = null
  if (annotations !== undefined) {
    annRaw = rawAnnotationsArg(annotations)
    annRead = { ok: true, present: annRaw != null, annotations: annRaw, issues: [] }
  } else if (libAbs) {
    annRead = readAnnotations(libAbs)
    if (annRead.ok) annRaw = annRead.annotations
  } else {
    annRead = { ok: true, present: false, annotations: null, issues: [] }
  }
  if (annRead && !annRead.ok) {
    for (const it of annRead.issues) unreadable.push({ kind: 'annotations', path: 'cases/annotations.json', code: it.code, message: it.message })
  }

  // 案例发现：packs/ 或 cases/ 任一存在即可（纯案例库没有 packs/）；理论桶仍只看 packs/。
  const packsExists = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'packs'))
  const casesDiscoverable = Boolean(libAbs) && (packsExists || fs.existsSync(path.join(libAbs, 'cases')))
  const disc = casesDiscoverable
    ? discoverCases({ libraryDir: libAbs, registry: regForCases, annotations: annRaw ?? null, scanMisplaced: false })
    : discoverCases({ libraryDir: '', registry: regForCases, annotations: null, scanMisplaced: false })
  for (const u of disc.unreadable ?? []) unreadable.push(u)
  for (const it of disc.issues ?? []) {
    const already = (disc.unreadable ?? []).some((u) => u.code === it.code && (u.message === it.message || u.ref === it.path || u.path === it.path))
    if (!already && (it.level === 'FAIL' || it.code === 'W_CASE_UNRESOLVED' || it.code === 'W_INDEX_TRUST_STALE')) {
      // 发现层还有未列进 unreadable 的失败（例如 registry 损坏）：列进 unreadable，但不进分母。
      unreadable.push({ kind: 'discovery', path: it.path, code: it.code, message: it.message })
    }
  }

  result.cases.total = disc.cases.length
  let annAnchors = 0
  let annQk = 0
  let annDec = 0
  let annCasesAnchors = 0
  let annCasesQk = 0
  let annCasesDec = 0
  let annCaseDecTotal = 0
  let annCaseDecQk = 0
  let annCaseDecOpt = 0
  let annCaseDecAlt = 0
  let annCaseDecInf = 0

  for (const rec of disc.cases) {
    const loaded = loadCase(rec, {
      libraryDir: libAbs,
      registry: regForCases,
      annotations: annRaw,
      discovered: disc,
      includeInferred: true,
      validateAnchors: true,
    })
    if (!loaded.found) {
      unreadable.push({ kind: 'case', ref: rec.ref ?? rec.case_id, path: rec.legacy_ref ?? rec.rel ?? rec.case_id, code: 'E_NOT_FOUND', message: '发现后加载失败' })
      continue
    }
    const tier = loaded.trust?.tier ?? loaded.tier
    if (tier in result.trust) result.trust[tier] += 1

    // 声明字段（文件里的决定；sidecar 不并入 declared）
    const dlist = loaded.decisions ?? []
    let anyDec = false
    let anyStructured = false
    let anyCaseAnchors = false
    let anyCaseQk = false
    let anyCaseOptions = false
    let anyCaseAlts = false
    let anyCaseInf = false
    let anyCaseOutcome = false
    const allowUrl = loaded.source_kind !== 'legacy' && String(loaded.snapshot?.verifiability ?? '').trim() === 'linked'
    for (const d of dlist) {
      anyDec = true
      result.decisions.case.total += 1
      const declared = {
        question_key: d.declared?.question_key ?? null,
        options: d.declared?.options ?? null,
        alternatives: d.declared?.alternatives ?? null,
        influences: d.declared?.influences ?? null,
        choice: d.choice ?? null,
        why: d.why ?? null,
        decided_at: d.decided_at ?? null,
        outcome: d.outcome ?? null,
        review: d.review ?? null,
      }
      const dAnchorsOk = anchorsPass(d.anchors, loaded.root, { allowUrl })
      const a = analyzeDecision(declared, { anchorsPass: dAnchorsOk })
      for (const f of DECISION_FIELDS_CASE) if (a[f]) caseDecl[f] += 1
      if (a.options) anyCaseOptions = true
      if (a.alternatives) anyCaseAlts = true
      if (a.influences) anyCaseInf = true
      if (a.outcome) anyCaseOutcome = true
      if (a.question_key) anyCaseQk = true
      if (d.has_id === true && a.question_key && a.choice && a.why) anyStructured = true
    }
    // 案例级 anchors：只算声明（includeInferred 的 sidecar 锚点 inferred:true 不计 declared）
    for (const a of loaded.anchors ?? []) {
      if (!isPlainObject(a) || a.inferred === true) continue
      if (a.resolved === true && a.fragment_found !== false) {
        anyCaseAnchors = true
        break
      }
    }
    if (anyDec) casesDecl.decisions += 1
    if (anyStructured) casesDecl.structured_decision += 1
    if (anyCaseAnchors) casesDecl.anchors += 1
    if (anyCaseQk) casesDecl.question_keys += 1
    if (anyCaseOptions) casesDecl.options += 1
    if (anyCaseAlts) casesDecl.alternatives += 1
    if (anyCaseInf) casesDecl.influences += 1
    if (loaded.snapshot != null) casesDecl.snapshot += 1
    if (anyCaseOutcome) casesDecl.outcome += 1

    // annotated 栏（sidecar；只用于旧式）
    const entry = rec.source === 'legacy' ? sidecarEntryFor(annRaw, rec.legacy_ref, rec.case_id) : null
    if (entry) {
      const anchors = Array.isArray(entry.anchors) ? entry.anchors.length : 0
      const qks = Array.isArray(entry.question_keys) ? entry.question_keys.length : 0
      const decs = Array.isArray(entry.decisions) ? entry.decisions : []
      annAnchors += anchors
      annQk += qks
      annDec += decs.length
      if (anchors) annCasesAnchors += 1
      if (qks) annCasesQk += 1
      if (decs.length) annCasesDec += 1
      for (const sd of decs) {
        if (!isPlainObject(sd)) continue
        annCaseDecTotal += 1
        if (nonEmpty(sd.question_key)) annCaseDecQk += 1
        if (validOptions(sd.options)) annCaseDecOpt += 1
        if (Array.isArray(sd.alternatives) && sd.alternatives.some((alt) => isPlainObject(alt) && nonEmpty(alt.option))) annCaseDecAlt += 1
        if (Array.isArray(sd.influences) && sd.influences.some((x) => isPlainObject(x) && (typeof x.evidence === 'string' ? nonEmpty(x.evidence) : Array.isArray(x.evidence) && x.evidence.length > 0))) {
          annCaseDecInf += 1
        }
      }
    }
  }

  // annotated 分栏：有 sidecar（且可读）才填；无 sidecar 保持 {}
  const annPresent = Boolean(annRaw && !(annRead && !annRead.ok))
  if (annPresent) {
    result.cases.annotated = {
      decisions: annCasesDec,
      anchors: annCasesAnchors,
      question_keys: annCasesQk,
      decision_entries: annDec,
      anchor_entries: annAnchors,
      question_key_entries: annQk,
    }
    result.decisions.case.annotated = {
      total: annCaseDecTotal,
      question_key: annCaseDecQk,
      options: annCaseDecOpt,
      alternatives: annCaseDecAlt,
      influences: annCaseDecInf,
    }
  }

  // 理论
  if (packsExists) {
    const ts = theorySummary(libAbs)
    for (const u of ts.unreadable ?? []) unreadable.push(u)
    result.theory = { packs: ts.packs.length, nodes: ts.nodes, digest_ok: ts.digest_ok, with_url: ts.with_url }
  }

  return result
}
