// 项目级 loader 与影响查询（P3 §1.3/§4；供 P4 工具与 P5 面板）。
//
// 解析顺序（只读）：显式 > session > default；显式/session/default 无效 → stale:true 不回落；
// 都无时（且给了 cwd）才从 findProjectRoot(cwd) + basis 发现（source:'cwd'，扩展；HTTP 不传 cwd）。
// `bindProject`/`bindSession` 是唯一写绑定/registry 的原语（状态锁内）；find/show/check 只读不写。
//
// `queryInfluences` 只汇总**声明的** `influences`（adoption）；`implements`/refs 的边在 `loadProject`
// 的 `implements`/`cites` 里（只导航/声明，不算影响）。查阅（activity）另由 readActivity/summarizeActivity 提供。

import fs from 'node:fs'
import path from 'node:path'

import {
  isPlainObject,
  isProjectId,
  isRfc3339,
  isQuestionKey,
  isCobwebRel,
  isHttpUrl,
  parseRef,
  createPackDigestCache,
} from './ids.js'
import { resolveAnchorRef, inspectAnchor, validateAnchors, validateAnchorRef } from './anchors.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'
import { readBasis, checkBasis, scanProjectConcepts } from './basis.js'
import { discoverCases, readAnnotations } from './cases.js'
import {
  readRegistry,
  readBindings,
  writeRegistry,
  writeBindings,
  withStateLock,
  activityPath,
  appendActivity,
  readActivity,
  summarizeActivity,
} from './state.js'
import { overlayFor, appendOverlayOp } from './overlay.js'
import { findProjectRoot } from './root.js'
import { computeReadiness } from './readiness.js'

export { overlayFor, appendOverlayOp, readActivity, summarizeActivity, appendActivity, activityPath }

export const INFLUENCE_ROLES = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0
const emptyByRole = () => ({ decisive: 0, constraint: 0, option: 0, framing: 0, post_hoc: 0 })

function nowIso(now) {
  if (typeof now === 'string' && isRfc3339(now)) return now.trim()
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString()
  return new Date().toISOString()
}

function apiError(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  Object.assign(e, extra)
  return e
}

function sessionIdOf(session) {
  if (typeof session === 'string') return session.trim() || null
  if (isPlainObject(session)) {
    if (typeof session.id === 'string' && session.id.trim()) return session.id.trim()
    if (typeof session.sessionId === 'string' && session.sessionId.trim()) return session.sessionId.trim()
    if (isPlainObject(session.header) && typeof session.header.id === 'string') return session.header.id.trim() || null
    if (isPlainObject(session.session) && typeof session.session.id === 'string') return session.session.id.trim() || null
  }
  return null
}

// 读项目 registry（projects.json）；支持注入数组/对象/wrapper；null 表示明确为空。
function readProjects(opts = {}) {
  if (Array.isArray(opts.projects)) return { projects: opts.projects, issues: [] }
  // 显式注入（undefined 视为未注入；null 表示明确没有 registry）
  if (opts.projectsRegistry !== undefined || opts.projectRegistry !== undefined) {
    const r = opts.projectsRegistry !== undefined ? opts.projectsRegistry : opts.projectRegistry
    if (r === null) return { projects: [], issues: [] }
    if (Array.isArray(r)) return { projects: r, issues: [] }
    if (isPlainObject(r) && Array.isArray(r.projects)) return { projects: r.projects, issues: [] }
    if (isPlainObject(r) && isPlainObject(r.registry) && Array.isArray(r.registry.projects)) return { projects: r.registry.projects, issues: [] }
    return { projects: [], issues: [] }
  }
  const reg = opts.registry
  if (reg === null) return { projects: [], issues: [] }
  if (reg && isPlainObject(reg) && Array.isArray(reg.projects)) return { projects: reg.projects, issues: [] }
  if (reg && isPlainObject(reg) && isPlainObject(reg.registry) && Array.isArray(reg.registry.projects)) return { projects: reg.registry.projects, issues: [] }
  const rr = readRegistry()
  return { projects: rr.ok ? rr.registry.projects : [], issues: rr.issues }
}

function readCasesReg(opts = {}) {
  if (opts.casesRegistry !== undefined) return opts.casesRegistry
  if (opts.registry && isPlainObject(opts.registry) && Array.isArray(opts.registry.cases)) return opts.registry
  if (opts.registry && isPlainObject(opts.registry) && isPlainObject(opts.registry.registry) && Array.isArray(opts.registry.registry.cases)) return opts.registry.registry
  return undefined
}

// ── listProjects ──────────────────────────────────────────────────────

/**
 * 列出 registry 里的项目（只读）：ID/name/roots（逐个标 exists/reachable）/last_used/是否当前；
 * 无 registry 给初始化提示；registry 损坏返回 issues（不抛）；不写任何文件。
 * withCounts=true 时对可达 root 追加 concept_count / decision_count / issue_count（basis 对账级）。
 */
export function listProjects({ session = null, withCounts = false, projectsRegistry, registry, projects: injected } = {}) {
  const rp = readProjects({ projectsRegistry, registry, projects: injected })
  const out = {
    ok: rp.issues.every((i) => i.level !== 'FAIL'),
    projects: [],
    current_project_id: null,
    issues: [...rp.issues],
    note: null,
  }
  const rb = readBindings()
  let binding = null
  if (rb.ok) {
    const sid = sessionIdOf(session)
    if (sid && rb.bindings.sessions[sid]) binding = rb.bindings.sessions[sid]
    else if (rb.bindings.default) binding = rb.bindings.default
  } else {
    out.issues.push(...rb.issues)
  }
  out.current_project_id = binding?.project_id ?? null

  if (!rp.projects.length && !rp.issues.length) {
    out.note = '还没有项目 registry（projects.json）：/cobweb project init 或 /cobweb project use 会登记；首次 cobweb_write 也会建 basis 并登记'
    return out
  }

  for (const p of rp.projects) {
    if (!isPlainObject(p) || !isProjectId(p.project_id)) continue
    const roots = Array.isArray(p.roots) ? p.roots.filter((r) => typeof r === 'string') : []
    const rootsInfo = roots.map((root) => {
      const abs = path.resolve(root)
      let exists = false
      try {
        exists = fs.statSync(abs).isDirectory()
      } catch {
        exists = false
      }
      let reachable = false
      let basisProjectId = null
      let name = null
      let basisError = null
      if (exists) {
        const rbasis = readBasis(abs)
        if (rbasis.ok && rbasis.present && rbasis.basis) {
          basisProjectId = rbasis.basis.project_id
          name = rbasis.basis.name
          reachable = basisProjectId === p.project_id
          if (!reachable) basisError = 'basis.project_id 与 registry 不一致'
        } else if (!rbasis.present) {
          basisError = 'W_BASIS_MISSING'
        } else {
          basisError = rbasis.issues[0]?.code ?? 'E_BASIS_JSON'
        }
      }
      return { root: abs, exists, reachable, basis_project_id: basisProjectId, name, error: basisError }
    })
    const reachableRoots = rootsInfo.filter((r) => r.reachable)
    const reachable = reachableRoots.length > 0
    const item = {
      project_id: p.project_id,
      name: p.name ?? reachableRoots[0]?.name ?? '',
      roots,
      roots_info: rootsInfo,
      root: reachableRoots[0]?.root ?? rootsInfo[0]?.root ?? null,
      reachable,
      missing: !reachable,
      last_used_at: p.last_used_at ?? null,
      created_at: p.created_at ?? null,
      current: Boolean(binding && binding.project_id === p.project_id && (roots.includes(binding.root) || reachableRoots.some((r) => r.root === binding.root))),
    }
    if (withCounts && reachable) {
      const root = item.root
      try {
        const { concepts } = scanProjectConcepts(root)
        const decs = concepts.filter((c) => String(c.meta.type ?? '').trim() === 'Decision')
        const bcheck = checkBasis(root, {
          libraryDir: '',
          registry: readCasesReg({ registry, casesRegistry: undefined }),
          projectsRegistry: rp.projects,
        })
        // 轻量计数：basis 对账 + 旧决策缺 question_key/choice/why 的 W（完整项目 check 走 loadProject().check）。
        let incomplete = 0
        for (const c of decs) {
          if (!nonEmpty(c.meta.question_key) || !nonEmpty(c.meta.choice) || !nonEmpty(c.meta.why)) incomplete += 1
        }
        item.concept_count = concepts.length
        item.decision_count = decs.length
        item.issue_count = {
          fail: bcheck.issues.filter((i) => i.level === 'FAIL').length,
          warn: bcheck.issues.filter((i) => i.level === 'WARN').length + incomplete,
        }
      } catch {
        /* 计数失败不影响列表 */
      }
    }
    out.projects.push(item)
  }
  return out
}

// ── resolveProject ────────────────────────────────────────────────────

function inspectBindingEntry(entry) {
  if (!isPlainObject(entry)) return { ok: false, reason: 'unregistered' }
  if (!isProjectId(entry.project_id) || typeof entry.root !== 'string' || !path.isAbsolute(entry.root)) {
    return { ok: false, reason: 'unregistered' }
  }
  const root = path.resolve(entry.root)
  let st
  try {
    st = fs.statSync(root)
  } catch {
    return { ok: false, reason: 'missing_root' }
  }
  if (!st.isDirectory()) return { ok: false, reason: 'missing_root' }
  const rb = readBasis(root)
  if (!rb.present) return { ok: false, reason: 'basis_invalid' }
  if (!rb.ok || !rb.basis) return { ok: false, reason: 'basis_invalid' }
  if (rb.basis.project_id !== entry.project_id) return { ok: false, reason: 'basis_invalid' }
  return { ok: true, project: { project_id: entry.project_id, name: rb.basis.name || '', root } }
}

function resolveRootCandidate(root, pid) {
  const abs = path.resolve(root)
  let st
  try {
    st = fs.statSync(abs)
  } catch {
    return { ok: false, reason: 'missing_root' }
  }
  if (!st.isDirectory()) return { ok: false, reason: 'missing_root' }
  const rb = readBasis(abs)
  if (!rb.present || !rb.ok || !rb.basis) return { ok: false, reason: 'basis_invalid' }
  if (pid && rb.basis.project_id !== pid) return { ok: false, reason: 'basis_invalid' }
  return { ok: true, project: { project_id: rb.basis.project_id, name: rb.basis.name || '', root: abs }, basis: rb.basis }
}

/**
 * 解析当前项目（只读；P3 §1.3）→ { project:{project_id,name,root}|null, source, stale, reason }。
 *   explicit（p-<uuid> 或路径/根）> session > default；显式/session/default 无效 → stale:true 不回落；
 *   都无时若给了 cwd（且 discoverFromCwd !== false）从 findProjectRoot(cwd)+basis 发现，source:'cwd'。
 * reason: 'unregistered' | 'missing_root' | 'basis_invalid' | null。
 */
export function resolveProject({ session = null, explicit = null, cwd = null, discoverFromCwd = cwd != null, projectsRegistry, registry, projects } = {}) {
  const rp = readProjects({ projectsRegistry, registry, projects })
  const rb = readBindings()
  const bindings = rb.ok ? rb.bindings : { sessions: {}, default: null }
  const sid = sessionIdOf(session)

  // 1) 显式
  if (explicit != null && explicit !== '') {
    let pid = null
    let explicitRoot = null
    if (isPlainObject(explicit)) {
      if (typeof explicit.root === 'string') explicitRoot = explicit.root
      if (isProjectId(explicit.project_id)) pid = explicit.project_id
    } else if (typeof explicit === 'string') {
      const s = explicit.trim()
      if (isProjectId(s)) pid = s
      else if (s.startsWith('p-')) return { project: null, source: 'explicit', stale: true, reason: 'unregistered' }
      else explicitRoot = s
    }
    if (explicitRoot != null) {
      const res = resolveRootCandidate(explicitRoot, pid)
      if (res.ok) return { project: res.project, source: 'explicit', stale: false, reason: null }
      return { project: null, source: 'explicit', stale: true, reason: res.reason }
    }
    if (pid) {
      const roots = []
      const add = (r) => {
        if (typeof r === 'string' && r && !roots.includes(r)) roots.push(r)
      }
      const sEntry = sid ? bindings.sessions[sid] : null
      if (sEntry && sEntry.project_id === pid) add(sEntry.root)
      if (bindings.default && bindings.default.project_id === pid) add(bindings.default.root)
      const regEntry = (rp.projects ?? []).find((p) => isPlainObject(p) && p.project_id === pid)
      for (const r of Array.isArray(regEntry?.roots) ? regEntry.roots : []) add(r)
      if (cwd) {
        try {
          const cr = findProjectRoot(cwd)
          const cb = readBasis(cr)
          if (cb.ok && cb.present && cb.basis?.project_id === pid) add(cr)
        } catch {
          /* cwd 发现失败不影响显式规则 */
        }
      }
      if (!roots.length) return { project: null, source: 'explicit', stale: true, reason: 'unregistered' }
      let sawBasisInvalid = false
      let sawMissingRoot = false
      for (const r of roots) {
        const res = resolveRootCandidate(r, pid)
        if (res.ok) return { project: res.project, source: 'explicit', stale: false, reason: null }
        if (res.reason === 'basis_invalid') sawBasisInvalid = true
        else sawMissingRoot = true
      }
      return { project: null, source: 'explicit', stale: true, reason: sawBasisInvalid ? 'basis_invalid' : sawMissingRoot ? 'missing_root' : 'unregistered' }
    }
    return { project: null, source: 'explicit', stale: true, reason: 'unregistered' }
  }

  // 2) session（绑定在则必须有效；无效 stale 不回落）
  if (sid && bindings.sessions[sid]) {
    const res = inspectBindingEntry(bindings.sessions[sid])
    if (res.ok) return { project: res.project, source: 'session', stale: false, reason: null }
    return { project: null, source: 'session', stale: true, reason: res.reason }
  }

  // 3) default
  if (bindings.default) {
    const res = inspectBindingEntry(bindings.default)
    if (res.ok) return { project: res.project, source: 'default', stale: false, reason: null }
    return { project: null, source: 'default', stale: true, reason: res.reason }
  }

  // 4) cwd 发现（扩展；HTTP 不传 cwd）
  if (discoverFromCwd && cwd) {
    let root
    try {
      root = findProjectRoot(cwd)
    } catch {
      root = null
    }
    if (root) {
      const res = resolveRootCandidate(root, null)
      if (res.ok) return { project: res.project, source: 'cwd', stale: false, reason: null }
      if (res.reason === 'basis_invalid') {
        // 找到项目根但 basis 缺失/损坏：不猜，返回 stale。
        return { project: null, source: 'cwd', stale: true, reason: res.reason }
      }
    }
  }

  return { project: null, source: 'none', stale: false, reason: null }
}

// ── 绑定写入（I2 命令 / cobweb_write 用；状态锁内） ───────────────────

/**
 * 绑定 session/default（并登记/更新 registry）。状态锁内读改写；不写项目/overlay/activity。
 *   - root 必须存在且 basis 合法、project_id 与参数一致（或由 basis 推导 project_id）；
 *   - updateDefault=true：同时写 default（/cobweb project use|init、cobweb_write）；find/show/check 用 false；
 *   - updateRegistry=true：登记/保留 roots、更新 last_used_at（只增 root，不删）。
 * registry/bindings 损坏时抛带 .code 的 Error（不静默覆盖坏文件；先备份/删除即可重建）。
 */
export async function bindProject({ session = null, projectId = null, root = null, now, updateDefault = true, updateRegistry = true } = {}) {
  let rootAbs = root != null ? path.resolve(String(root)) : null
  let pid = projectId
  if (!rootAbs && pid) {
    const resolved = resolveProject({ explicit: pid, session, projectsRegistry: null })
    if (!resolved.project) throw apiError('E_NOT_FOUND', `找不到项目 ${pid} 的可达 root（${resolved.reason ?? 'unregistered'}）`)
    rootAbs = resolved.project.root
  }
  if (!rootAbs) throw apiError('E_ARGS', 'bindProject 需要 root 或 projectId')
  const rb = readBasis(rootAbs)
  if (!rb.present) throw apiError('E_BASIS_MISSING', `项目根缺少 cobweb/basis.json：${rootAbs}`, { reason: 'basis_invalid', issues: rb.issues })
  if (!rb.ok || !rb.basis) {
    const first = rb.issues[0]
    throw apiError(first?.code ?? 'E_BASIS_JSON', `basis 损坏：${first?.message ?? ''}`, { reason: 'basis_invalid', issues: rb.issues })
  }
  if (pid && pid !== rb.basis.project_id) {
    throw apiError('E_PROJECT_ID_CONFLICT', `basis.project_id=${rb.basis.project_id} 与请求的 ${pid} 不一致`, { issues: [rb.issues[0] ?? { code: 'E_PROJECT_ID_CONFLICT', message: 'ID 不一致' }] })
  }
  pid = rb.basis.project_id
  const at = nowIso(now)
  const sid = sessionIdOf(session)
  const entry = { project_id: pid, root: rootAbs, at }

  return withStateLock(async () => {
    const bindingsRead = readBindings()
    if (!bindingsRead.ok) {
      const first = bindingsRead.issues[0]
      throw apiError(first?.code ?? 'E_STATE_JSON', `bindings.json 损坏，拒绝覆盖：${first?.message ?? ''}`, { issues: bindingsRead.issues })
    }
    const bindings = JSON.parse(JSON.stringify(bindingsRead.bindings))
    let bindingsChanged = false
    if (sid) {
      bindings.sessions[sid] = entry
      bindingsChanged = true
    }
    if (updateDefault) {
      bindings.default = entry
      bindingsChanged = true
    }
    if (bindingsChanged) writeBindings(bindings)

    let registryUpdated = false
    if (updateRegistry) {
      const regRead = readRegistry()
      if (!regRead.ok) {
        const first = regRead.issues[0]
        throw apiError(first?.code ?? 'E_STATE_JSON', `projects.json 损坏，拒绝覆盖：${first?.message ?? ''}`, { issues: regRead.issues })
      }
      const reg = JSON.parse(JSON.stringify(regRead.registry))
      const existing = reg.projects.find((p) => isPlainObject(p) && p.project_id === pid)
      if (existing) {
        if (!Array.isArray(existing.roots)) existing.roots = []
        if (!existing.roots.includes(rootAbs)) {
          existing.roots.push(rootAbs)
          registryUpdated = true
        }
        if (existing.name !== rb.basis.name && nonEmpty(rb.basis.name)) {
          // 显示名以 basis 为准（只更新显示名，不改 ID/roots 顺序）
          existing.name = rb.basis.name
          registryUpdated = true
        }
        existing.last_used_at = at
        registryUpdated = true
      } else {
        reg.projects.push({
          project_id: pid,
          name: rb.basis.name || path.basename(rootAbs),
          roots: [rootAbs],
          created_at: rb.basis.created_at ?? at,
          last_used_at: at,
        })
        registryUpdated = true
      }
      if (registryUpdated) writeRegistry(reg)
    }
    return {
      ok: true,
      project_id: pid,
      root: rootAbs,
      session: sid,
      default_updated: Boolean(updateDefault),
      registry_updated: registryUpdated,
      bindings_path: bindingsRead.path,
    }
  })
}

// 只更 session 绑定（find/show/check 用；不改 default、不写 registry）。
export async function bindSession({ session, projectId, root, now } = {}) {
  const sid = sessionIdOf(session)
  if (!sid) return { ok: false, skipped: true, reason: 'no_session' }
  return bindProject({ session: sid, projectId, root, now, updateDefault: false, updateRegistry: false })
}

// ── 影响查询 / cites / implements ─────────────────────────────────────

const nodeBase = (ref) => {
  const p = parseRef(ref)
  if (!p.ok) return null
  if (p.type === 'anchor') return p.node
  if (p.type === 'node') return p.node
  return null
}

function influenceRowsFromConcept(pid, root, rel, meta) {
  const rows = []
  const title = String(meta.title ?? '').trim() || rel
  const decidedAt = isRfc3339(meta.decided_at) ? meta.decided_at : null
  const generatedAt = isRfc3339(meta.generated?.at) ? meta.generated.at : null
  const inf = Array.isArray(meta.influences) ? meta.influences : []
  for (const item of inf) {
    if (!isPlainObject(item)) continue
    if (typeof item.node !== 'string') continue
    const ref = parseRef(item.node)
    if (!ref.ok || (ref.type !== 'node' && ref.type !== 'anchor')) continue
    if (!INFLUENCE_ROLES.includes(item.role)) continue
    if (!nonEmpty(item.effect) || !nonEmpty(item.evidence)) continue
    rows.push({
      project_id: pid ?? null,
      project_root: root,
      decision: pid ? `project:${pid}/${rel}` : rel,
      rel,
      title,
      question_key: typeof meta.question_key === 'string' && meta.question_key.trim() ? meta.question_key : null,
      role: item.role,
      effect: item.effect,
      evidence: item.evidence,
      counterfactual: nonEmpty(item.counterfactual) ? item.counterfactual : null,
      node: item.node,
      version: item.version ?? null,
      decided_at: decidedAt,
      generated_at: generatedAt,
    })
  }
  return rows
}

function matchesInfluence(row, { target, role, pack, caseId } = {}) {
  if (role && row.role !== role) return false
  if (target) {
    const t = String(target).trim()
    if (t.includes('#')) {
      if (row.node !== t) return false
    } else if (row.node !== t && nodeBase(row.node) !== t) {
      return false
    }
  }
  if (pack) {
    const p = parseRef(row.node)
    if (!p.ok || p.kind !== 'theory' || p.pack !== pack) return false
  }
  if (caseId) {
    const p = parseRef(row.node)
    if (!p.ok || p.case_id !== caseId) return false
  }
  return true
}

function compareInfluenceRows(a, b) {
  const ta = a.decided_at ? Date.parse(a.decided_at) : null
  const tb = b.decided_at ? Date.parse(b.decided_at) : null
  if (ta != null && tb != null && ta !== tb) return tb - ta
  if (ta != null && tb == null) return -1
  if (ta == null && tb != null) return 1
  // 没有 decided_at 的按 project/rel/node 稳定排序（不拿 generated_at 冒充决定时间）
  for (const k of ['project_id', 'rel', 'node', 'role']) {
    const x = String(a[k] ?? '')
    const y = String(b[k] ?? '')
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

function rootsForInfluences({ root, roots, projectId, projectsRegistry, registry, projects } = {}) {
  const notes = []
  const out = []
  const seen = new Set()
  const add = (r) => {
    if (typeof r !== 'string' || !r.trim()) return
    const abs = path.resolve(r)
    if (seen.has(abs)) return
    seen.add(abs)
    out.push(abs)
  }
  if (root) add(root)
  if (Array.isArray(roots)) for (const r of roots) add(r)
  if (out.length) return { roots: out, notes }
  const rp = readProjects({ projectsRegistry, registry, projects })
  for (const it of rp.issues) notes.push(`${it.code}: ${it.message}`)
  if (projectId) {
    const entry = (rp.projects ?? []).find((p) => isPlainObject(p) && p.project_id === projectId)
    if (!entry) {
      notes.push(`项目未注册：${projectId}`)
      return { roots: [], notes }
    }
    for (const r of Array.isArray(entry.roots) ? entry.roots : []) add(r)
    return { roots: out, notes }
  }
  for (const p of rp.projects ?? []) {
    if (!isPlainObject(p)) continue
    for (const r of Array.isArray(p.roots) ? p.roots : []) add(r)
  }
  return { roots: out, notes }
}

/**
 * 汇总**声明的** `influences`（adoption；只读；不含 refs/implements/overlay/activity）。
 * 参数：{ target?, projectId?, role?, pack?, caseId?, root?, roots?, projectsRegistry?, registry?, projects? }
 *   - target：精确匹配 node；若 target 是节点（无 #），也匹配它的锚点（nodeBase === target）；
 *   - pack：只匹配 theory 目标且 pack 相同；caseId：匹配 case 节点及其锚点/决定；
 *   - 不给 projectId/root 时遍历 registry 里所有可达项目（root 必须能读到 basis）。
 * 返回 { rows:[{project_id,project_root,decision,rel,title,question_key,role,effect,evidence,counterfactual,node,version,decided_at,generated_at}], totals:{byRole,total}, notes }。
 * 排序：decided_at 降序、null 在后（不用 generated_at 冒充决定时间），再按 project_id/rel/node/role 稳定排序。
 */
export function queryInfluences({ target, projectId, role, pack, caseId, root, roots, projectsRegistry, registry, projects } = {}) {
  if (role && !INFLUENCE_ROLES.includes(role)) {
    return { rows: [], totals: { byRole: emptyByRole(), total: 0 }, notes: [`role 非法：${role}`] }
  }
  const { roots: rootList, notes } = rootsForInfluences({ root, roots, projectId, projectsRegistry, registry, projects })
  const rows = []
  for (const r of rootList) {
    let pid = null
    let rootPid = null
    const rb = readBasis(r)
    if (rb.ok && rb.present && rb.basis) {
      pid = rb.basis.project_id
      rootPid = pid
    }
    if (projectId && rootPid !== projectId) {
      // 显式 root 与 projectId 不一致：跳过（root 可能不是该项目的副本）
      if (root || roots) continue
    }
    const { concepts } = scanProjectConcepts(r)
    for (const c of concepts) {
      if (String(c.meta.type ?? '').trim() !== 'Decision') continue
      for (const row of influenceRowsFromConcept(pid, r, c.rel, c.meta)) {
        if (matchesInfluence(row, { target, role, pack, caseId })) rows.push(row)
      }
    }
  }
  rows.sort(compareInfluenceRows)
  const byRole = emptyByRole()
  for (const r of rows) byRole[r.role] = (byRole[r.role] ?? 0) + 1
  return { rows, totals: { byRole, total: rows.length }, notes }
}

function validOptionList(v) {
  if (!Array.isArray(v) || v.length < 2) return false
  if (!v.every((o) => typeof o === 'string' && o.trim() && !/[\r\n]/.test(o))) return false
  return new Set(v.map((s) => s.trim())).size === v.length
}

function hasVersionMismatch(r, recorded) {
  // 旧 pin 保留是历史（WARN）；写了与新版本不一致的更接近数据不一致，仍归 W 类（不把旧记录判死）。
  return false
}

function resolveCite(ref, ctx, libAbs) {
  const raw = String(ref ?? '').trim()
  const p = parseRef(raw)
  if (!p.ok) return { ref: raw, kind: 'invalid', resolved: false, title: null }
  if (p.type === 'url') return { ref: raw, kind: 'url', resolved: true, title: null }
  if (p.type === 'legacy') {
    const pack = p.pack
    const rel = p.rel
    const file = libAbs ? path.join(libAbs, 'packs', ...raw.split('/')) : null
    let exists = false
    let title = null
    let kind = 'theory'
    if (file) {
      try {
        const st = fs.lstatSync(file)
        if (st.isFile() && !st.isSymbolicLink()) {
          exists = true
          const text = fs.readFileSync(file, 'utf8')
          const { frontmatter, hasFrontmatter } = splitDocument(text)
          if (hasFrontmatter) {
            try {
              const meta = parseYaml(frontmatter)
              if (isPlainObject(meta)) {
                if (nonEmpty(meta.title)) title = String(meta.title).trim()
                const t = String(meta.type ?? '').trim()
                if (t === 'Case') kind = 'case'
                else if (t === 'Blueprint') kind = 'blueprint'
              }
            } catch {
              /* 标题读不到不影响 resolved */
            }
          }
        }
      } catch {
        exists = false
      }
    }
    return { ref: raw, kind, pack, rel, resolved: exists, title: title ?? (exists ? rel : null), reason: exists ? null : 'missing' }
  }
  const res = resolveAnchorRef(raw, ctx)
  const resolved = Boolean(res.resolved && res.anchor_found !== false)
  return {
    ref: raw,
    kind: res.kind ?? null,
    target_kind: res.kind ?? null,
    resolved,
    title: res.title ?? res.rel ?? null,
    anchor: res.anchor ?? null,
    version: res.version ?? null,
    reason: resolved ? null : res.reason ?? 'unresolved',
  }
}

function relatedLinksOf(rel, body) {
  const out = []
  let inRel = false
  for (const line of String(body ?? '').split(/\r?\n/)) {
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
    if (h) {
      inRel = h[2].trim() === '相关'
      continue
    }
    if (!inRel) continue
    const m = /^\s*[*-]\s+\[([^\]]*)\]\(([^)]+)\)/.exec(line)
    if (m) out.push({ text: m[1].trim(), target: m[2].trim() })
  }
  return out
}

function resolveRelated(pid, rel, body, rootAbs, ctx) {
  const out = []
  const web = path.join(rootAbs, 'cobweb')
  for (const { text, target } of relatedLinksOf(rel, body)) {
    let raw = target
    if (raw.startsWith('<') && raw.endsWith('>')) raw = raw.slice(1, -1)
    if (isHttpUrl(raw) || /^(?:mailto|doi|arxiv|urn):/i.test(raw)) {
      out.push({ from: pid ? `project:${pid}/${rel}` : rel, ref: raw, kind: 'url', via: 'related', resolved: true, title: text || null })
      continue
    }
    if (raw.startsWith('theory:') || raw.startsWith('case:') || raw.startsWith('project:')) {
      const c = resolveCite(raw, ctx, ctx.libraryDir ?? '')
      out.push({ ...c, from: pid ? `project:${pid}/${rel}` : rel, via: 'related', title: c.title ?? text ?? null })
      continue
    }
    // cobweb 内相对链接
    let norm = path.posix.normalize(path.posix.join(path.posix.dirname(rel), raw.split('#')[0]))
    norm = norm.replace(/^\.\//, '').replace(/^\/+/, '')
    if (norm.startsWith('cobweb/')) norm = norm.slice('cobweb/'.length)
    const exists = isCobwebRel(norm) && fs.existsSync(path.join(web, ...norm.split('/')))
    out.push({
      from: pid ? `project:${pid}/${rel}` : rel,
      ref: isCobwebRel(norm) ? (pid ? `project:${pid}/${norm}` : norm) : raw,
      kind: 'project',
      via: 'related',
      resolved: Boolean(exists),
      title: text || null,
    })
  }
  return out
}

// ── loadProject ───────────────────────────────────────────────────────

/**
 * 读取一个项目给面板/show/graph（只读）：项目 + basis + 概念 + 决策 + 锚点 + 引用 + 影响 + check + readiness。
 *
 * 用法：loadProject(root) 或 loadProject(projectId, {root}) 或 loadProject({project_id, root}, opts)。
 * opts：{ root, libraryDir, projectsRegistry, casesRegistry, registry?, withReadiness=true, check?, now? }
 * 失败抛带 .code 的 Error（P5 转 stale/400）：根不存在 E_ROOT（reason='missing_root'）；
 * 缺 basis E_BASIS_MISSING、损坏 E_BASIS_*（reason='basis_invalid'）；projectId 找不到 E_NOT_FOUND。
 *
 * 返回：{ ok, project:{project_id,name,root,created_at,updated_at,git,derived_from,public}, project_id, name, root,
 *         basis, basis_check, concepts[], decisions[], anchors[], influences[], implements[], cites[],
 *         check:{ok,fail,warn,issues,warnings}, readiness, notes }
 *   - decisions[].influences 是解析后的决策影响（含 target_kind/resolved/version_state/title）；
 *   - 顶层 influences 是扁平 adoption 行（与 queryInfluences 同形，按 decided_at 降序、null 在后）；
 *   - implements 来自项目锚点 implements；cites 来自 refs 与正文 `## 相关`（via:'refs'|'related'）；均不算影响。
 */
export function loadProject(rootOrPid, opts = {}) {
  const notes = []
  const lib = String(opts.libraryDir ?? '').trim()
  const libAbs = lib ? path.resolve(lib) : ''
  const casesRegIn = readCasesReg({ registry: opts.registry, casesRegistry: opts.casesRegistry })
  const rp = readProjects({ projectsRegistry: opts.projectsRegistry, registry: opts.registry, projects: opts.projects })
  const projectList = rp.projects ?? []

  // 1) 定位 root / projectId
  let pidWanted = null
  let rootAbs = null
  if (typeof rootOrPid === 'string') {
    const s = rootOrPid.trim()
    if (isProjectId(s) || s.startsWith('p-')) pidWanted = s
    else if (s) rootAbs = path.resolve(s)
  } else if (isPlainObject(rootOrPid)) {
    if (typeof rootOrPid.root === 'string') rootAbs = path.resolve(rootOrPid.root)
    if (isProjectId(rootOrPid.project_id)) pidWanted = rootOrPid.project_id
  }
  if (!rootAbs && opts.root != null) rootAbs = path.resolve(String(opts.root))
  if (!rootAbs && pidWanted) {
    const entry = projectList.find((p) => isPlainObject(p) && p.project_id === pidWanted)
    if (!entry) throw apiError('E_NOT_FOUND', `未注册的项目：${pidWanted}`, { reason: 'unregistered' })
    for (const r of Array.isArray(entry.roots) ? entry.roots : []) {
      const abs = path.resolve(r)
      const rb = readBasis(abs)
      if (rb.ok && rb.present && rb.basis?.project_id === pidWanted) {
        rootAbs = abs
        break
      }
      if (!rootAbs) rootAbs = abs
    }
    if (!rootAbs) throw apiError('E_NOT_FOUND', `项目 ${pidWanted} 没有可达 root`, { reason: 'missing_root' })
  }
  if (!rootAbs) throw apiError('E_ARGS', 'loadProject 需要 root 或 projectId')
  let st
  try {
    st = fs.statSync(rootAbs)
  } catch {
    throw apiError('E_ROOT', `项目根不存在：${rootAbs}`, { reason: 'missing_root' })
  }
  if (!st.isDirectory()) throw apiError('E_ROOT', `项目根不是目录：${rootAbs}`, { reason: 'missing_root' })

  // 2) basis（缺/坏 → 抛错；不自动建）
  const read = readBasis(rootAbs)
  if (!read.present) throw apiError('E_BASIS_MISSING', `缺少 cobweb/basis.json：${rootAbs}`, { reason: 'basis_invalid', issues: read.issues })
  if (!read.ok || !read.basis) {
    const first = read.issues[0]
    throw apiError(first?.code ?? 'E_BASIS_JSON', `basis 损坏：${first?.message ?? ''}`, { reason: 'basis_invalid', issues: read.issues })
  }
  const basis = read.basis
  const pid = basis.project_id
  if (pidWanted && pid !== pidWanted) {
    throw apiError('E_NOT_FOUND', `根 ${rootAbs} 的 basis.project_id=${pid} 与请求的 ${pidWanted} 不一致`, { reason: 'basis_invalid' })
  }

  // 3) 解析上下文（复用摘要缓存、已发现案例、registry、sidecar）
  const packDigestOf = libAbs ? createPackDigestCache(libAbs) : () => null
  let disc = null
  let annRead = { ok: true, present: false, annotations: null, issues: [] }
  if (libAbs && fs.existsSync(path.join(libAbs, 'packs'))) {
    annRead = readAnnotations(libAbs)
    const annRaw = annRead.ok ? annRead.annotations : null
    if (!annRead.ok) notes.push(`annotations.json 读不出：${annRead.issues[0]?.message ?? ''}`)
    disc = discoverCases({ libraryDir: libAbs, registry: casesRegIn, annotations: annRaw, scanMisplaced: false })
  }
  const projectsForResolve = projectList
  const resolveCtx = {
    libraryDir: libAbs,
    packDigest: packDigestOf,
    annotations: disc ? (annRead.ok ? annRead.annotations : null) : null,
    cases: disc?.cases ?? [],
    casesRegistry: casesRegIn,
    projects: projectsForResolve,
    project: { project_id: pid, root: rootAbs },
    project_id: pid,
    root: rootAbs,
  }

  // 4) 概念 / 锚点 / 决策
  const { concepts, errors } = scanProjectConcepts(rootAbs)
  const issues = []
  for (const e of errors) issues.push({ level: 'FAIL', code: e.code, path: `cobweb/${e.rel}`, message: e.message })
  const conceptsOut = []
  const decisions = []
  const anchorsOut = []
  const implementsOut = []
  const cites = []

  for (const c of concepts) {
    const meta = c.meta
    const type = String(meta.type ?? '').trim()
    const cid = `project:${pid}/${c.rel}`
    const conceptAnchors = []
    const rawAnchors = Array.isArray(meta.anchors) ? meta.anchors : (meta.anchors != null ? meta.anchors : [])
    if (rawAnchors != null) {
      issues.push(...validateAnchors(rawAnchors, rootAbs, { allowUrl: false, allowImplements: true, ctx: resolveCtx, strict: false, rel: `cobweb/${c.rel}` }))
    }
    if (Array.isArray(rawAnchors)) {
      rawAnchors.forEach((a, i) => {
        if (!isPlainObject(a)) return
        const aref = `${cid}#a${i + 1}`
        const insp = inspectAnchor(a, rootAbs, { allowUrl: false, allowImplements: true, ctx: resolveCtx, path: `anchors[${i}]` })
        let impl = null
        if (typeof a.implements === 'string') {
          const r = resolveAnchorRef(a.implements, resolveCtx)
          impl = { ref: a.implements, resolved: Boolean(r.resolved), target_kind: r.kind ?? null, title: r.title ?? null, reason: r.resolved ? null : r.reason ?? 'unresolved' }
          implementsOut.push({ from: aref, concept: cid, concept_rel: c.rel, ...impl })
        }
        const entry = {
          ref: aref,
          concept: cid,
          concept_rel: c.rel,
          concept_title: String(meta.title ?? '').trim() || c.rel,
          concept_type: type,
          id: a.id ?? `a${i + 1}`,
          at: a.at,
          kind: a.kind,
          note: a.note ?? null,
          from: a.from ?? null,
          implements: a.implements ?? null,
          target_found: insp.targetFound,
          fragment_found: insp.fragmentFound,
          resolved: insp.resolved,
          line: insp.line,
          url: insp.url ?? null,
        }
        conceptAnchors.push(entry)
        anchorsOut.push(entry)
      })
    }
    // 引用（refs = cites；正文 ## 相关 = related）
    if (Array.isArray(meta.refs)) {
      for (const rawRef of meta.refs) {
        if (typeof rawRef !== 'string') continue
        const cite = resolveCite(rawRef, resolveCtx, libAbs)
        cites.push({ from: cid, via: 'refs', ...cite })
        // refs 只导航：写 strict / 查 lenient；查时缺目标只 WARN（URL 永远收；未安装包可携带）。
        const p = parseRef(rawRef)
        if (!p.ok) {
          issues.push({ level: 'FAIL', code: 'E_NODE_ID', path: `cobweb/${c.rel}`, message: `refs 语法错：${p.message}` })
        } else if (p.type === 'url') {
          /* URL 永远收，不抓 */
        } else if (p.type === 'legacy') {
          if (!cite.resolved) issues.push({ level: 'WARN', code: 'W_REF_MISSING', path: `cobweb/${c.rel}`, message: `refs 目标找不到（未安装包可携带）：${rawRef}` })
        } else {
          issues.push(...validateAnchorRef(rawRef, resolveCtx, { target: 'ref', strict: false, path: `cobweb/${c.rel}` }))
        }
      }
    }
    cites.push(...resolveRelated(pid, c.rel, c.body, rootAbs, resolveCtx))

    const conceptOut = {
      rel: c.rel,
      ref: cid,
      title: String(meta.title ?? '').trim(),
      description: String(meta.description ?? '').trim(),
      type,
      status: String(meta.status ?? '').trim(),
      paths: Array.isArray(meta.paths) ? meta.paths.map(String) : [],
      refs: Array.isArray(meta.refs) ? meta.refs : [],
      tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
      anchors: conceptAnchors,
      generated_at: isRfc3339(meta.generated?.at) ? meta.generated.at : null,
      generated: meta.generated ?? null,
      verified: Array.isArray(meta.verified) ? meta.verified : [],
      superseded_by: meta.superseded_by ?? null,
      body: c.body,
    }
    conceptsOut.push(conceptOut)

    if (type === 'Decision') {
      // 12 号旧决策：缺 question_key/choice/why 只 WARN（W_DECISION_INCOMPLETE）；首次写才强制。
      const missing = []
      if (!nonEmpty(meta.question_key)) missing.push('question_key')
      if (!nonEmpty(meta.choice)) missing.push('choice')
      if (!nonEmpty(meta.why)) missing.push('why')
      if (missing.length) {
        issues.push({ level: 'WARN', code: 'W_DECISION_INCOMPLETE', path: `cobweb/${c.rel}`, message: `Decision 缺 ${missing.join('/')}（旧决策兼容；首次 cobweb_write 更新须补齐）` })
      }
      // Decision 字段结构检查（查 lenient；写 strict 由 cobweb_write 负责）。
      const iPath = `cobweb/${c.rel}`
      if (meta.question_key != null && !isQuestionKey(meta.question_key)) {
        issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: `question_key 语法非法：'${meta.question_key}'` })
      }
      if (meta.options != null && !validOptionList(meta.options)) {
        issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: 'options 有则必须 ≥2 项、非空、互异、单行' })
      }
      if (Array.isArray(meta.options) && nonEmpty(meta.choice) && !meta.options.includes(meta.choice)) {
        issues.push({ level: 'FAIL', code: 'E_CHOICE_NOT_IN_OPTIONS', path: iPath, message: `choice '${meta.choice}' 不在 options 里` })
      }
      if (meta.decided_at != null && !isRfc3339(meta.decided_at)) {
        issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: `decided_at 不是 RFC3339：'${meta.decided_at}'` })
      }
      if (meta.outcome != null && !(isPlainObject(meta.outcome) && nonEmpty(meta.outcome.observed))) {
        issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: 'outcome 有则必须含非空 observed' })
      }
      if (meta.review != null && !(isPlainObject(meta.review) && ['成立', '不成立', '未知'].includes(String(meta.review.verdict ?? '').trim()))) {
        issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: 'review.verdict 必须是 成立/不成立/未知' })
      }
      if (meta.review != null && isPlainObject(meta.review) && String(meta.review.verdict ?? '').trim() !== '未知' && meta.outcome == null) {
        issues.push({ level: 'WARN', code: 'W_REVIEW_NO_OUTCOME', path: iPath, message: 'review.verdict≠未知 但没有 outcome（不自动补）' })
      }
      if (Array.isArray(meta.alternatives)) {
        meta.alternatives.forEach((alt, ai) => {
          if (isPlainObject(alt) && nonEmpty(alt.when_better) && !nonEmpty(alt.evidence)) {
            issues.push({ level: 'WARN', code: 'W_ALT_NO_EVIDENCE', path: iPath, message: `alternatives[${ai}].when_better 有值但无 evidence` })
          }
        })
      }
      const influences = []
      for (const item of Array.isArray(meta.influences) ? meta.influences : []) {
        if (!isPlainObject(item) || typeof item.node !== 'string') {
          issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: 'influences 项必须是对象且含 node' })
          continue
        }
        if (!INFLUENCE_ROLES.includes(item.role)) {
          issues.push({ level: 'FAIL', code: 'E_INFLUENCE_ROLE', path: iPath, message: `influences role 非法：'${item.role}'（${INFLUENCE_ROLES.join(' / ')}）` })
        }
        if (!nonEmpty(item.effect) || !nonEmpty(item.evidence)) {
          issues.push({ level: 'FAIL', code: 'E_DECISION_SHAPE', path: iPath, message: 'influences 项缺 effect/evidence（两者必填）' })
        }
        if (item.role === 'decisive' && !nonEmpty(item.counterfactual)) {
          issues.push({ level: 'FAIL', code: 'E_DECISIVE_NO_COUNTERFACTUAL', path: iPath, message: `decisive 缺 counterfactual：${item.node}` })
        }
        if (item.role === 'decisive' && !nonEmpty(item.evidence)) {
          issues.push({ level: 'FAIL', code: 'E_DECISIVE_NO_EVIDENCE', path: iPath, message: `decisive 缺 evidence：${item.node}` })
        }
        issues.push(...validateAnchorRef(item.node, resolveCtx, { target: 'influence', strict: false, path: iPath }))
        const r = resolveAnchorRef(item.node, resolveCtx)
        const recorded = typeof item.version === 'string' && item.version.trim() ? item.version.trim() : null
        const expected = r.kind === 'theory' ? (r.digest ?? null) : (r.version ?? null)
        if (item.version != null) {
          if (!recorded || (expected && recorded !== expected)) {
            issues.push({
              level: hasVersionMismatch(r, recorded)
                ? 'FAIL'
                : 'WARN',
              code: 'W_INFLUENCE_VERSION_STALE',
              path: iPath,
              message: `influences version 与目标当前版本不符：${item.node}（记录 ${recorded ?? String(item.version)}，当前 ${expected ?? '不可解析'}；旧版本保留、不自动改）`,
            })
          }
        }
        let state
        if (!r.resolved || (r.type === 'anchor' && r.anchor_found === false)) state = expected || recorded ? 'missing' : 'unpinned'
        else if (r.kind === 'theory') state = (recorded && recorded !== r.digest) || r.stale ? 'stale' : 'current'
        else state = recorded && expected && recorded !== expected ? 'stale' : 'current'
        influences.push({
          node: item.node,
          role: item.role ?? null,
          effect: item.effect ?? null,
          evidence: item.evidence ?? null,
          counterfactual: nonEmpty(item.counterfactual) ? item.counterfactual : null,
          version: recorded ?? expected,
          title: nonEmpty(item.title) ? item.title : r.title ?? r.rel ?? null,
          target_kind: r.kind ?? null,
          resolved: Boolean(r.resolved && r.anchor_found !== false),
          version_state: state,
          current_version: expected,
          reason: r.resolved ? null : r.reason ?? 'unresolved',
        })
      }
      decisions.push({
        ref: cid,
        rel: c.rel,
        title: String(meta.title ?? '').trim(),
        description: String(meta.description ?? '').trim(),
        status: String(meta.status ?? '').trim(),
        question_key: meta.question_key ?? null,
        options: meta.options ?? null,
        choice: meta.choice ?? null,
        why: meta.why ?? null,
        decided_at: isRfc3339(meta.decided_at) ? meta.decided_at : null,
        influences,
        alternatives: meta.alternatives ?? null,
        outcome: meta.outcome ?? null,
        review: meta.review ?? null,
        anchors: conceptAnchors,
        superseded_by: meta.superseded_by ?? null,
        refs: Array.isArray(meta.refs) ? meta.refs : [],
        paths: Array.isArray(meta.paths) ? meta.paths.map(String) : [],
        generated_at: isRfc3339(meta.generated?.at) ? meta.generated.at : null,
      })
    }
  }

  // 5) basis 对账 + 项目 check
  const bcheck = checkBasis(rootAbs, {
    libraryDir: libAbs,
    registry: casesRegIn,
    projectsRegistry: projectList,
    digestOf: packDigestOf,
  })
  issues.push(...bcheck.issues)
  const uniq = []
  const seenIssue = new Set()
  for (const it of issues) {
    const k = `${it.code}|${it.path}|${it.message}`
    if (seenIssue.has(k)) continue
    seenIssue.add(k)
    uniq.push(it)
  }
  const check = {
    ok: !uniq.some((i) => i.level === 'FAIL'),
    fail: uniq.filter((i) => i.level === 'FAIL').length,
    warn: uniq.filter((i) => i.level === 'WARN').length,
    issues: uniq,
    warnings: uniq.filter((i) => i.level === 'WARN'),
  }

  // 6) adoption（声明 influences，本项目的行）与 readiness
  const influenceRows = []
  for (const c of concepts) {
    if (String(c.meta.type ?? '').trim() !== 'Decision') continue
    influenceRows.push(...influenceRowsFromConcept(pid, rootAbs, c.rel, c.meta))
  }
  influenceRows.sort(compareInfluenceRows)

  let readiness = null
  if (opts.withReadiness !== false) {
    try {
      readiness = computeReadiness({
        projectRoot: rootAbs,
        libraryDir: libAbs,
        casesRegistry: casesRegIn,
        now: opts.now,
      })
    } catch (e) {
      notes.push(`readiness 计算失败：${e?.message ?? e}`)
    }
  }

  const project = {
    project_id: pid,
    name: basis.name,
    root: rootAbs,
    created_at: basis.created_at,
    updated_at: basis.updated_at,
    git: basis.git ?? null,
    derived_from: basis.derived_from ?? null,
    public: basis.public ?? { project: null, library: null },
  }
  return {
    ok: true,
    project,
    project_id: pid,
    name: basis.name,
    root: rootAbs,
    basis,
    basis_check: bcheck,
    concepts: conceptsOut,
    decisions,
    anchors: anchorsOut,
    influences: influenceRows,
    implements: implementsOut,
    cites,
    check: opts.check ?? check,
    readiness,
    notes,
  }
}
