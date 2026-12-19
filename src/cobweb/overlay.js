// 用户级 overlay（P1 §2.4、P3 §4、P4 §1 冻结）：个人对齐/联想边、笔记、置顶。
//
// 边界（硬规则）：
//   - overlay 只落 `$STATE/overlay/<kind>-<id>.json`，不进项目/库/`basis`/`influences`/证据；
//   - `aligns_with` 是推断，必须带非空 `evidence`；`related` 是个人联想，可无 evidence；
//   - 写路径（appendOverlayOp / POST）越界 → E_OVERLAY_EDGE 拒绝；读旧文件越界 → W_OVERLAY_SCOPE 保留但不展示；
//   - `by` 由调用方（服务端/命令）确定（`human:<id>` / `ai:<model>`）；`at` 由服务端填；
//   - 所有写走状态锁 `withBundleLock(stateDir())`，读改写后原子写；同键 add_edge=更新 note/evidence/at/by；
//   - scope 对象本机不可解析 → E_NOT_FOUND；端点本机不可解析 → 保留 + W_OVERLAY_UNRESOLVED。
//
// 返回形状（P4 冻结）：
//   overlayFor(scope, ctx) → { overlay:{schema,scope,updated_at,note_seq,edges,notes,pinned}, issues }
//   validateOverlay(overlay, {scope, ctx}) → { ok, issues }
//   appendOverlayOp({scope, op, …payload, by, now, ctx}) → { overlay, changed, warnings }；失败抛带 .code 的 Error。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

import { isPlainObject, isCaseId, isProjectId, isPackName, isRfc3339, parseRef } from './ids.js'
import { resolveAnchorRef } from './anchors.js'
import { overlayDirPath, withStateLock, readRegistry, readCasesRegistry } from './state.js'

export const OVERLAY_SCHEMA = 'dsh-cobweb/overlay@1'
export const OVERLAY_EDGE_KINDS = ['aligns_with', 'related']
export const OVERLAY_OPS = ['add_edge', 'remove_edge', 'add_note', 'remove_note', 'pin', 'unpin']

const E = (code, pathValue, message) => ({ level: String(code).startsWith('W_') ? 'WARN' : 'FAIL', code, path: pathValue, message })
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k)

function overlayError(code, message, issues = []) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = issues
  return e
}

function scopeOf(scope) {
  if (typeof scope === 'string') {
    const s = scope.trim()
    if (s.startsWith('project:')) return { kind: 'project', id: s.slice('project:'.length) }
    if (s.startsWith('case:')) return { kind: 'case', id: s.slice('case:'.length) }
    if (s.startsWith('theory:')) return { kind: 'theory', id: s.slice('theory:'.length) }
    return null
  }
  if (!isPlainObject(scope)) return null
  return { kind: String(scope.kind ?? '').trim(), id: String(scope.id ?? '').trim() }
}

// scope 合法性：kind 三选一；id 按 kind 校验（project→p-uuid，case→c-10hex，theory→pack）。
export function validScope(scope) {
  const s = scopeOf(scope)
  if (!s) return null
  if (s.kind === 'project') return isProjectId(s.id) ? s : null
  if (s.kind === 'case') return isCaseId(s.id) ? s : null
  if (s.kind === 'theory') return isPackName(s.id) ? s : null
  return null
}

export function scopeKey(scope) {
  const s = validScope(scope)
  return s ? `${s.kind}:${s.id}` : null
}

function requireScope(scope) {
  const s = validScope(scope)
  if (s) return s
  const raw = scopeOf(scope)
  throw overlayError('E_OVERLAY_SHAPE', `scope 非法：${raw ? `${raw.kind}:${raw.id}` : JSON.stringify(scope)}（需 {kind:'project'|'case'|'theory', id}）`)
}

export function overlayPath(scope) {
  const s = requireScope(scope)
  return path.join(overlayDirPath(), `${s.kind}-${s.id}.json`)
}

export function emptyOverlay(scope) {
  const s = validScope(scope) ?? { kind: null, id: null }
  return { schema: OVERLAY_SCHEMA, scope: { kind: s.kind, id: s.id }, updated_at: null, note_seq: 0, edges: [], notes: [], pinned: [] }
}

// 一条 ref 是否落在 scope 内（节点归属；锚点/决定算所属节点）。
export function inScope(ref, scope) {
  const sc = validScope(scope)
  if (!sc) return false
  const p = parseRef(ref)
  if (!p.ok || p.type === 'url' || p.type === 'legacy') return false
  if (sc.kind === 'project') return p.project_id === sc.id
  if (sc.kind === 'case') return p.case_id === sc.id
  if (sc.kind === 'theory') return p.kind === 'theory' && p.pack === sc.id
  return false
}

function noteNumber(id) {
  const m = /^n-([1-9]\d*)$/.exec(String(id ?? ''))
  return m ? Number(m[1]) : null
}

function maxNoteNumber(notes) {
  let max = 0
  for (const n of Array.isArray(notes) ? notes : []) {
    const num = noteNumber(n?.id)
    if (num && num > max) max = num
  }
  return max
}

function normalizeOverlay(raw, scopeHint = null) {
  const r = isPlainObject(raw) ? raw : {}
  const sc = validScope(r.scope) ?? validScope(scopeHint) ?? { kind: null, id: null }
  const notes = Array.isArray(r.notes) ? r.notes : []
  const declaredSeq = Number.isInteger(r.note_seq) && r.note_seq >= 0 ? r.note_seq : 0
  const noteSeq = Math.max(declaredSeq, maxNoteNumber(notes))
  return {
    schema: OVERLAY_SCHEMA,
    scope: { kind: sc.kind, id: sc.id },
    updated_at: isRfc3339(r.updated_at) ? r.updated_at : null,
    note_seq: noteSeq,
    edges: Array.isArray(r.edges) ? r.edges : [],
    notes,
    pinned: Array.isArray(r.pinned) ? r.pinned : [],
  }
}

function validBy(v) {
  return typeof v === 'string' && /^(?:human|ai):.+$/.test(v.trim())
}

function validRefString(v) {
  const p = parseRef(v)
  return p.ok && (p.type === 'node' || p.type === 'anchor')
}

function evidenceIssues(v, pathValue, add, { required = false } = {}) {
  if (v === undefined || v === null) {
    if (required) add('E_OVERLAY_EDGE', pathValue, 'aligns_with 必须带非空 evidence（锚点或原文摘录）')
    return
  }
  if (!Array.isArray(v)) {
    add('E_OVERLAY_EDGE', pathValue, 'evidence 必须是字符串数组')
    return
  }
  if (required && v.length === 0) {
    add('E_OVERLAY_EDGE', pathValue, 'aligns_with 必须带非空 evidence（锚点或原文摘录）')
    return
  }
  v.forEach((s, i) => {
    if (typeof s !== 'string' || !s.trim()) add('E_OVERLAY_EDGE', `${pathValue}[${i}]`, 'evidence 项必须是非空字符串')
  })
}

function resolveWithCtx(ref, ctx) {
  try {
    return resolveAnchorRef(ref, ctx)
  } catch {
    return { resolved: false, reason: 'error' }
  }
}

/**
 * 校验 overlay 结构（P3 §4 形状）。
 * 返回 { ok, issues }。issue 码：E_OVERLAY_SHAPE（JSON/字段）、E_OVERLAY_EDGE（边/笔记/置顶项）、
 * W_OVERLAY_SCOPE（读旧文件边两端都不在 scope）、W_OVERLAY_UNRESOLVED（给了 ctx 时节点/锚点本机不可解析）。
 * 注意：写路径的「边至少一端在 scope 内」由 appendOverlayOp 直接拒绝（E_OVERLAY_EDGE）；这里对旧文件只 WARN。
 */
export function validateOverlay(overlay, { scope = null, ctx = null } = {}) {
  const issues = []
  const add = (code, p, message) => issues.push(E(code, p, message))
  if (!isPlainObject(overlay)) {
    add('E_OVERLAY_SHAPE', 'overlay', 'overlay 必须是 JSON 对象')
    return { ok: false, issues }
  }
  if (overlay.schema !== OVERLAY_SCHEMA) {
    add('E_OVERLAY_SHAPE', 'schema', `schema 应为 ${OVERLAY_SCHEMA}，实际是 '${overlay.schema}'`)
  }
  const declared = validScope(overlay.scope)
  if (!declared) add('E_OVERLAY_SHAPE', 'scope', "scope 非法：需 {kind:'project'|'case'|'theory', id} 且 id 合法")
  let want = null
  if (scope != null) {
    want = validScope(scope)
    if (!want) add('E_OVERLAY_SHAPE', 'scope', '调用方传入的 scope 非法')
  }
  if (declared && want && (declared.kind !== want.kind || declared.id !== want.id)) {
    add('E_OVERLAY_SHAPE', 'scope', `overlay.scope（${declared.kind}:${declared.id}）与当前 scope（${want.kind}:${want.id}）不一致`)
  }
  const effScope = want ?? declared ?? null

  if (overlay.updated_at != null && !isRfc3339(overlay.updated_at)) {
    add('E_OVERLAY_SHAPE', 'updated_at', 'updated_at 必须是 RFC3339 或 null')
  }
  if (overlay.note_seq != null && !(Number.isInteger(overlay.note_seq) && overlay.note_seq >= 0)) {
    add('E_OVERLAY_SHAPE', 'note_seq', 'note_seq 必须是非负整数')
  }

  // 边
  if (overlay.edges != null && !Array.isArray(overlay.edges)) {
    add('E_OVERLAY_SHAPE', 'edges', 'edges 必须是数组')
  }
  const edges = Array.isArray(overlay.edges) ? overlay.edges : []
  edges.forEach((e, i) => {
    const p = `edges[${i}]`
    if (!isPlainObject(e)) return add('E_OVERLAY_EDGE', p, '边必须是对象')
    for (const end of ['from', 'to']) {
      if (typeof e[end] !== 'string' || !validRefString(e[end])) {
        add('E_OVERLAY_EDGE', `${p}.${end}`, `${end} 必须是节点/锚点引用（node/anchor-ref；不接受 URL/legacy/artifact:）`)
      }
    }
    if (!OVERLAY_EDGE_KINDS.includes(e.kind)) {
      add('E_OVERLAY_EDGE', `${p}.kind`, `kind 非法：'${e.kind}'（${OVERLAY_EDGE_KINDS.join(' / ')}）`)
    }
    if (!validBy(e.by)) add('E_OVERLAY_EDGE', `${p}.by`, `by 必填且须为 human:<id> 或 ai:<model>，实际是 '${e.by}'`)
    if (!isRfc3339(e.at)) add('E_OVERLAY_EDGE', `${p}.at`, 'at 必填且须为 RFC3339')
    if (e.note != null && typeof e.note !== 'string') add('E_OVERLAY_EDGE', `${p}.note`, 'note 必须是字符串')
    evidenceIssues(e.evidence, `${p}.evidence`, add, { required: e.kind === 'aligns_with' })
    if (effScope && typeof e.from === 'string' && typeof e.to === 'string' && validRefString(e.from) && validRefString(e.to)) {
      if (!inScope(e.from, effScope) && !inScope(e.to, effScope)) {
        add('W_OVERLAY_SCOPE', p, `边两端都不在 scope（${effScope.kind}:${effScope.id}）内：保留但不在此 scope 展示`)
      }
    }
    if (ctx) {
      for (const end of ['from', 'to']) {
        if (typeof e[end] !== 'string' || !validRefString(e[end])) continue
        const r = resolveWithCtx(e[end], ctx)
        if (!r.resolved) add('W_OVERLAY_UNRESOLVED', `${p}.${end}`, `端点本机不可解析：${e[end]}（${r.reason ?? 'unresolved'}）；保留不丢`)
      }
    }
  })

  // 笔记
  if (overlay.notes != null && !Array.isArray(overlay.notes)) {
    add('E_OVERLAY_SHAPE', 'notes', 'notes 必须是数组')
  }
  const notes = Array.isArray(overlay.notes) ? overlay.notes : []
  const seenIds = new Set()
  const declaredSeq = Number.isInteger(overlay.note_seq) && overlay.note_seq >= 0 ? overlay.note_seq : null
  notes.forEach((n, i) => {
    const p = `notes[${i}]`
    if (!isPlainObject(n)) return add('E_OVERLAY_EDGE', p, '笔记必须是对象')
    const num = noteNumber(n.id)
    if (typeof n.id !== 'string' || !/^n-[1-9]\d*$/.test(n.id)) {
      add('E_OVERLAY_EDGE', `${p}.id`, `笔记 id 必须是 n-<int≥1>，实际是 '${n.id}'`)
    } else {
      if (seenIds.has(n.id)) add('E_OVERLAY_EDGE', `${p}.id`, `笔记 id 重复：${n.id}`)
      seenIds.add(n.id)
      if (declaredSeq != null && num > declaredSeq) {
        add('E_OVERLAY_EDGE', `${p}.id`, `笔记 id ${n.id} 超过 note_seq=${declaredSeq}（note_seq 只增、不复用）`)
      }
    }
    if (typeof n.node !== 'string' || !validRefString(n.node)) {
      add('E_OVERLAY_EDGE', `${p}.node`, 'node 必须是节点/锚点引用')
    }
    if (typeof n.text !== 'string' || !n.text.trim()) add('E_OVERLAY_EDGE', `${p}.text`, 'text 必须是非空字符串')
    if (!isRfc3339(n.at)) add('E_OVERLAY_EDGE', `${p}.at`, 'at 必填且须为 RFC3339')
    if (n.by != null && !validBy(n.by)) add('E_OVERLAY_EDGE', `${p}.by`, `by 须为 human:<id> 或 ai:<model>，实际是 '${n.by}'`)
    if (ctx && typeof n.node === 'string' && validRefString(n.node)) {
      const r = resolveWithCtx(n.node, ctx)
      if (!r.resolved) add('W_OVERLAY_UNRESOLVED', `${p}.node`, `笔记节点本机不可解析：${n.node}（${r.reason ?? 'unresolved'}）；保留不丢`)
    }
  })

  // 置顶
  if (overlay.pinned != null && !Array.isArray(overlay.pinned)) {
    add('E_OVERLAY_SHAPE', 'pinned', 'pinned 必须是数组')
  }
  const pinned = Array.isArray(overlay.pinned) ? overlay.pinned : []
  pinned.forEach((ref, i) => {
    const p = `pinned[${i}]`
    if (typeof ref !== 'string' || !validRefString(ref)) {
      add('E_OVERLAY_EDGE', p, 'pinned 项必须是节点/锚点引用')
      return
    }
    if (ctx) {
      const r = resolveWithCtx(ref, ctx)
      if (!r.resolved) add('W_OVERLAY_UNRESOLVED', p, `置顶项本机不可解析：${ref}（${r.reason ?? 'unresolved'}）；保留不丢`)
    }
  })

  return { ok: !issues.some((x) => x.level === 'FAIL'), issues }
}

/**
 * 读一个 scope 的 overlay 文件（只读，不抛）。
 * 返回 { ok, present, overlay, issues, path }；缺失 → 空 overlay、ok:true；坏 JSON/形状错 → ok:false + 结构化 issues。
 * 给了 ctx 时附加 W_OVERLAY_UNRESOLVED；旧文件越界边只 W_OVERLAY_SCOPE。
 */
export function readOverlay(scope, { ctx = null } = {}) {
  const sc = validScope(scope)
  if (!sc) {
    return {
      ok: false,
      present: false,
      overlay: null,
      issues: [E('E_OVERLAY_SHAPE', 'scope', 'overlay scope 非法')],
      path: null,
    }
  }
  const file = overlayPath(sc)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, present: false, overlay: emptyOverlay(sc), issues: [], path: file }
    return {
      ok: false,
      present: false,
      overlay: emptyOverlay(sc),
      issues: [E('E_OVERLAY_SHAPE', 'overlay', `读不到 overlay 文件：${e?.message ?? e}`)],
      path: file,
    }
  }
  let raw
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return {
      ok: false,
      present: true,
      overlay: emptyOverlay(sc),
      issues: [E('E_OVERLAY_SHAPE', 'overlay', `overlay 不是合法 JSON：${e?.message ?? e}`)],
      path: file,
    }
  }
  const v = validateOverlay(raw, { scope: sc, ctx })
  return {
    ok: v.ok,
    present: true,
    overlay: normalizeOverlay(raw, sc),
    issues: v.issues,
    path: file,
  }
}

/**
 * 面板/loader 用入口：读取并校验该 scope 的 overlay（不跨文件聚合、不抛）。
 * 返回 { overlay, issues }；`overlay` 为完整 P1 形状（+ note_seq）；不在 scope 内的旧边保留在磁盘、但此处不展示。
 */
export function overlayFor(scope, ctx = null) {
  const r = readOverlay(scope, { ctx })
  if (!r.overlay) return { overlay: emptyOverlay(scope), issues: r.issues }
  const sc = validScope(scope)
  const edges = sc ? r.overlay.edges.filter((e) => isPlainObject(e) && (inScope(e.from, sc) || inScope(e.to, sc))) : r.overlay.edges
  return { overlay: { ...r.overlay, edges }, issues: r.issues }
}

function writeOverlay(scope, overlay) {
  const file = overlayPath(scope)
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  try {
    fs.writeFileSync(tmp, JSON.stringify(overlay, null, 2) + '\n', { mode: 0o600 })
    fs.renameSync(tmp, file)
  } catch (e) {
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* ignore */
    }
    throw e
  }
}

// 给 appendOverlayOp 的 ctx 补上状态目录里的 registry（只读；调用方显式给的优先）。
function scopeCtx(rawCtx) {
  const ctx = { ...(rawCtx ?? {}) }
  if (!ctx.libraryDir && ctx.lib) ctx.libraryDir = ctx.lib
  const regIsCases = ctx.registry && isPlainObject(ctx.registry) && Array.isArray(ctx.registry.cases) && !Array.isArray(ctx.registry.projects)
  const regIsProjects = ctx.registry && isPlainObject(ctx.registry) && Array.isArray(ctx.registry.projects) && !Array.isArray(ctx.registry.cases)
  if (!ctx.project && !ctx.projects && !ctx.projectsRegistry && !ctx.projectRegistry && (ctx.registry == null || regIsCases)) {
    const rr = readRegistry()
    if (rr.ok && (rr.present || rr.registry.projects.length)) ctx.registry = rr.registry
  }
  if (ctx.casesRegistry == null && ctx.caseRegistry == null && (ctx.registry == null || regIsProjects)) {
    const cr = readCasesRegistry()
    if (cr.ok && cr.present) ctx.casesRegistry = cr.registry
  }
  return ctx
}

function scopeResolvable(sc, ctx) {
  if (sc.kind === 'theory') {
    const lib = ctx.libraryDir ?? ctx.lib ?? ''
    if (!lib) return false
    try {
      return fs.statSync(path.join(path.resolve(lib), 'packs', sc.id)).isDirectory()
    } catch {
      return false
    }
  }
  return Boolean(resolveAnchorRef(`${sc.kind}:${sc.id}`, ctx).resolved)
}

function nowIso(now) {
  if (typeof now === 'string' && isRfc3339(now)) return now.trim()
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString()
  return new Date().toISOString()
}

/**
 * 追加一个 overlay 操作（P4 §1 冻结形状）：
 *   { scope, op, …payload, by, now, ctx } → { overlay, changed, warnings }；失败抛带 .code 的 Error。
 * op：add_edge（key=(from,to,kind)，重复写=更新 note/evidence/at/by）、remove_edge（按 key）、
 *     add_note（n-<note_seq+1>，note_seq 只增不复用）、remove_note（按 id）、pin / unpin（去重）。
 * 失败码：E_OVERLAY_SHAPE / E_OVERLAY_EDGE / E_NOT_FOUND（scope 对象本机不可解析）/ E_LOCKED（状态锁被占）。
 * warnings：WARN issue 数组（W_OVERLAY_SCOPE / W_OVERLAY_UNRESOLVED）。
 */
export async function appendOverlayOp(params = {}) {
  if (!isPlainObject(params)) throw overlayError('E_OVERLAY_SHAPE', '参数必须是对象')
  const sc = requireScope(params.scope)
  const op = String(params.op ?? '').trim()
  if (!OVERLAY_OPS.includes(op)) {
    throw overlayError('E_OVERLAY_EDGE', `未知 op：'${op}'（可用：${OVERLAY_OPS.join(' / ')}）`)
  }
  const at = nowIso(params.now)
  const ctx = scopeCtx(params.ctx)
  // scope 对象本机不可解析 → E_NOT_FOUND（P4 §1 冻结；P5 转 404）。
  if (!scopeResolvable(sc, ctx)) {
    throw overlayError('E_NOT_FOUND', `overlay scope 对象本机不可解析：${sc.kind}:${sc.id}`)
  }

  return withStateLock(async () => {
    const read = readOverlay(sc)
    if (read.present && read.issues.some((i) => i.level === 'FAIL')) {
      const first = read.issues.find((i) => i.level === 'FAIL')
      throw overlayError(first.code, `现有 overlay 文件不合法，拒绝覆盖：${first.message}`, read.issues)
    }
    const cur = read.overlay
    const next = JSON.parse(JSON.stringify(cur))
    let changed = false

    const topBy = hasOwn(params, 'by') ? params.by : undefined
    const edgeSrc = op === 'add_edge' || op === 'remove_edge' ? (isPlainObject(params.edge) ? params.edge : params) : null

    if (op === 'add_edge') {
      const e = edgeSrc ?? {}
      const from = e.from
      const to = e.to
      for (const [name, val] of [
        ['from', from],
        ['to', to],
      ]) {
        if (typeof val !== 'string' || !validRefString(val)) {
          throw overlayError('E_OVERLAY_EDGE', `边的 ${name} 必须是节点/锚点引用（不接受 URL/legacy）：'${val}'`)
        }
      }
      if (!OVERLAY_EDGE_KINDS.includes(e.kind)) {
        throw overlayError('E_OVERLAY_EDGE', `边 kind 非法：'${e.kind}'（${OVERLAY_EDGE_KINDS.join(' / ')}）`)
      }
      if (!inScope(from, sc) && !inScope(to, sc)) {
        throw overlayError('E_OVERLAY_EDGE', `边至少一端必须在当前 scope（${sc.kind}:${sc.id}）内（写越界拒绝）`)
      }
      const idx = next.edges.findIndex((x) => isPlainObject(x) && x.from === from && x.to === to && x.kind === e.kind)
      const prev = idx >= 0 ? next.edges[idx] : null
      const by = topBy ?? e.by ?? prev?.by
      if (!validBy(by)) throw overlayError('E_OVERLAY_EDGE', `by 必填且须为 human:<id> 或 ai:<model>，实际是 '${by}'`)
      const noteVal = hasOwn(e, 'note') ? e.note : prev?.note
      if (noteVal != null && typeof noteVal !== 'string') throw overlayError('E_OVERLAY_EDGE', 'note 必须是字符串')
      const evVal = hasOwn(e, 'evidence') ? e.evidence : prev?.evidence
      const evIssues = []
      evidenceIssues(evVal, 'evidence', (code, p, message) => evIssues.push(E(code, p, message)), {
        required: e.kind === 'aligns_with',
      })
      if (evIssues.length) throw overlayError('E_OVERLAY_EDGE', evIssues[0].message, evIssues)
      const edge = { from, to, kind: e.kind }
      if (noteVal != null && noteVal !== '') edge.note = noteVal
      if (evVal !== undefined && evVal !== null) edge.evidence = evVal
      edge.by = by.trim()
      edge.at = at
      if (idx >= 0) next.edges[idx] = edge
      else next.edges.push(edge)
      changed = true
    } else if (op === 'remove_edge') {
      const e = edgeSrc ?? {}
      for (const [name, val] of [
        ['from', e.from],
        ['to', e.to],
      ]) {
        if (typeof val !== 'string' || !validRefString(val)) {
          throw overlayError('E_OVERLAY_EDGE', `remove_edge 的 ${name} 必须是节点/锚点引用`)
        }
      }
      if (!OVERLAY_EDGE_KINDS.includes(e.kind)) throw overlayError('E_OVERLAY_EDGE', `remove_edge 的 kind 非法：'${e.kind}'`)
      if (!inScope(e.from, sc) && !inScope(e.to, sc)) {
        throw overlayError('E_OVERLAY_EDGE', `remove_edge 的边至少一端必须在当前 scope（${sc.kind}:${sc.id}）内`)
      }
      const before = next.edges.length
      next.edges = next.edges.filter((x) => !(isPlainObject(x) && x.from === e.from && x.to === e.to && x.kind === e.kind))
      changed = next.edges.length !== before
    } else if (op === 'add_note') {
      const src = isPlainObject(params.note) ? params.note : params
      const node = src.node ?? params.node
      const text = src.text ?? params.text
      if (typeof node !== 'string' || !validRefString(node)) {
        throw overlayError('E_OVERLAY_EDGE', 'add_note 的 node 必须是节点/锚点引用')
      }
      if (typeof text !== 'string' || !text.trim()) throw overlayError('E_OVERLAY_EDGE', 'add_note 的 text 必须是非空字符串')
      const by = topBy ?? src.by
      if (by != null && !validBy(by)) throw overlayError('E_OVERLAY_EDGE', `by 须为 human:<id> 或 ai:<model>，实际是 '${by}'`)
      const seq = Math.max(Number(next.note_seq) || 0, maxNoteNumber(next.notes)) + 1
      const note = { id: `n-${seq}`, node, text, at }
      if (by != null) note.by = by.trim()
      next.note_seq = seq
      next.notes.push(note)
      changed = true
    } else if (op === 'remove_note') {
      const id = params.id ?? params.note_id ?? (isPlainObject(params.note) ? params.note.id : undefined)
      if (typeof id !== 'string' || !/^n-[1-9]\d*$/.test(id)) {
        throw overlayError('E_OVERLAY_EDGE', `remove_note 需要 id: n-<int≥1>，实际是 '${id}'`)
      }
      const before = next.notes.length
      next.notes = next.notes.filter((n) => n?.id !== id)
      changed = next.notes.length !== before
      // note_seq 只增不复用：不回落。
      next.note_seq = Math.max(Number(next.note_seq) || 0, maxNoteNumber(next.notes))
    } else if (op === 'pin' || op === 'unpin') {
      const ref = params.node ?? params.ref
      if (typeof ref !== 'string' || !validRefString(ref)) {
        throw overlayError('E_OVERLAY_EDGE', `${op} 需要 node（节点/锚点引用）`)
      }
      if (op === 'pin') {
        if (!next.pinned.includes(ref)) {
          next.pinned.push(ref)
          changed = true
        }
      } else {
        const before = next.pinned.length
        next.pinned = next.pinned.filter((x) => x !== ref)
        changed = next.pinned.length !== before
      }
    }

    if (changed) next.updated_at = at
    const v = validateOverlay(next, { scope: sc, ctx })
    const fails = v.issues.filter((i) => i.level === 'FAIL')
    if (fails.length) throw overlayError(fails[0].code, fails[0].message, v.issues)
    const warnings = v.issues.filter((i) => i.level === 'WARN')
    if (changed) {
      writeOverlay(sc, next)
      return { overlay: next, changed: true, warnings }
    }
    return { overlay: cur, changed: false, warnings }
  })
}

// 列出状态目录里已有的 overlay scope（只读；P3 可选，供 P5 跨页遍历）。
export function listOverlayScopes() {
  const dir = overlayDirPath()
  let names
  try {
    names = fs.readdirSync(dir)
  } catch {
    return []
  }
  const out = []
  for (const name of names.sort()) {
    const m = /^(project|case|theory)-(.+)\.json$/.exec(name)
    if (!m) continue
    const sc = validScope({ kind: m[1], id: m[2] })
    if (!sc) continue
    out.push({ kind: sc.kind, id: sc.id, path: path.join(dir, name) })
  }
  return out
}
