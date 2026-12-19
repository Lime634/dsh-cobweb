// 用户级状态目录：registry / bindings / overlay 目录 / activity.jsonl（P1 §2.4、P3 §1.3/§4）。
//
// 状态目录优先级：$DSH_COBWEB_STATE_DIR → $XDG_STATE_HOME/dsh-cobweb → ~/.local/state/dsh-cobweb。
// 这里的东西不随项目/库走：registry、bindings 是可删可重建的本地缓存；activity 只记「查阅」，
// 没有任何代码路径把它变成 influences（查阅≠采纳）。状态目录允许绝对路径，但绝不把绝对路径写进 ID/refs。
//
// 读函数只读、不建目录；写函数原子写（tmp + rename，0600 best-effort）；坏 JSON 返回结构化 issues 不抛。

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

import {
  isPlainObject,
  isProjectId,
  isCaseId,
  isTheoryRel,
  isRfc3339,
} from './ids.js'
import { withBundleLock } from '../lock.js'

export const PROJECTS_SCHEMA = 'dsh-cobweb/projects@1'
export const CASES_SCHEMA = 'dsh-cobweb/cases@1'
export const BINDINGS_SCHEMA = 'dsh-cobweb/bindings@1'

export const ACTIVITY_KINDS = ['find', 'open', 'search']
export const ACTIVITY_SCOPES = ['project', 'case', 'theory', 'all']
export const ACTIVITY_SOURCES = ['tool', 'panel', 'command']
export const ACTIVITY_REF_LIMIT = 20
export const ACTIVITY_ROLL_BYTES = 2 * 1024 * 1024 // 2 MiB：滚动一次，只留一份旧档

function expandHome(p) {
  const s = String(p ?? '').trim()
  if (!s) return ''
  if (s === '~') return os.homedir()
  if (s.startsWith('~/') || s.startsWith('~\\')) return path.join(os.homedir(), s.slice(2))
  return s
}

// 每次调用现算：测试可以临时改 DSH_COBWEB_STATE_DIR，不能缓存。
export function stateDir() {
  // 新名优先；旧名 DSH_SCRIBE_STATE_DIR 保留一版兼容（用户已有脚本/测试）。
  const env = expandHome(process.env.DSH_COBWEB_STATE_DIR || process.env.DSH_SCRIBE_STATE_DIR)
  if (env) return path.resolve(env)
  const xdg = expandHome(process.env.XDG_STATE_HOME)
  if (xdg) return path.join(path.resolve(xdg), 'dsh-cobweb')
  const home = os.homedir()
  const current = path.join(home, '.local', 'state', 'dsh-cobweb')
  const legacy = path.join(home, '.local', 'state', 'dsh-scribe')
  if (!fs.existsSync(current) && fs.existsSync(legacy)) return legacy
  return current
}

export function registryPath() {
  return path.join(stateDir(), 'projects.json')
}

export function bindingsPath() {
  return path.join(stateDir(), 'bindings.json')
}

export function casesRegistryPath() {
  return path.join(stateDir(), 'cases.json')
}

export function overlayDirPath() {
  return path.join(stateDir(), 'overlay')
}

export function activityPath() {
  return path.join(stateDir(), 'activity.jsonl')
}

export function activityArchivePath() {
  return path.join(stateDir(), 'activity.1.jsonl')
}

// 状态锁：所有状态文件（registry/bindings/cases.json/overlay）共用 stateDir() 一把锁。
// 锁序固定「项目/案例锁 → 状态锁」；状态锁内绝不再取项目/案例锁（P4 §4）。
export function withStateLock(task, opts) {
  return withBundleLock(stateDir(), task, opts)
}

function makeIssue(code, file, message) {
  return { level: String(code).startsWith('W_') ? 'WARN' : 'FAIL', code, path: file, message }
}

function emptyRegistry() {
  return { schema: PROJECTS_SCHEMA, projects: [] }
}

function emptyCasesRegistry() {
  return { schema: CASES_SCHEMA, cases: [] }
}

function emptyBindings() {
  return { schema: BINDINGS_SCHEMA, sessions: {}, default: null }
}

function atomicWriteJson(file, value) {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const tmp = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  try {
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 })
    fs.renameSync(tmp, file)
  } catch (e) {
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* 清理失败不掩盖原始错误 */
    }
    throw e
  }
}

// 读 JSON 文件：不存在不算错误；坏 JSON / 读失败返回结构化 issues。
function readJsonFile(file, { jsonCode, fileName }) {
  let text
  let present = true
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, present: false, value: null, issues: [], error: null }
    return {
      ok: false,
      present: false,
      value: null,
      issues: [makeIssue(jsonCode, fileName, `读不到 ${fileName}：${e?.message ?? e}`)],
      error: e,
    }
  }
  try {
    return { ok: true, present, value: JSON.parse(text), issues: [], error: null }
  } catch (e) {
    return {
      ok: false,
      present: true,
      value: null,
      issues: [makeIssue(jsonCode, fileName, `${fileName} 不是合法 JSON：${e?.message ?? e}`)],
      error: e,
    }
  }
}

// ── 项目 registry（projects.json） ────────────────────────────────────

export function validateRegistry(registry) {
  const issues = []
  const add = (code, message) => issues.push(makeIssue(code, 'projects.json', message))
  if (!isPlainObject(registry)) {
    add('E_STATE_SCHEMA', 'projects.json 必须是对象')
    return { ok: false, issues }
  }
  if (registry.schema !== PROJECTS_SCHEMA) add('E_STATE_SCHEMA', `schema 应为 ${PROJECTS_SCHEMA}，实际是 '${registry.schema}'`)
  if (!Array.isArray(registry.projects)) {
    add('E_STATE_SCHEMA', 'projects 必须是数组')
    return { ok: false, issues }
  }
  const seen = new Set()
  registry.projects.forEach((p, i) => {
    if (!isPlainObject(p)) return add('E_STATE_SCHEMA', `projects[${i}] 不是对象`)
    if (!isProjectId(p.project_id)) return add('E_STATE_SCHEMA', `projects[${i}].project_id 非法：'${p.project_id}'`)
    if (seen.has(p.project_id)) add('E_STATE_SCHEMA', `projects[${i}].project_id 重复：${p.project_id}`)
    seen.add(p.project_id)
    if (typeof p.name !== 'string' || !p.name.trim()) add('E_STATE_SCHEMA', `projects[${i}].name 必须是非空字符串`)
    if (!Array.isArray(p.roots) || p.roots.length === 0) {
      add('E_STATE_SCHEMA', `projects[${i}].roots 必须是非空数组`)
    } else {
      p.roots.forEach((r, j) => {
        if (typeof r !== 'string' || !path.isAbsolute(r)) add('E_STATE_SCHEMA', `projects[${i}].roots[${j}] 必须是绝对路径`)
      })
    }
    if (p.created_at != null && !isRfc3339(p.created_at)) add('E_STATE_SCHEMA', `projects[${i}].created_at 不是 RFC3339`)
    if (p.last_used_at != null && !isRfc3339(p.last_used_at)) add('E_STATE_SCHEMA', `projects[${i}].last_used_at 不是 RFC3339`)
  })
  return { ok: issues.length === 0, issues }
}

export function readRegistry() {
  const file = registryPath()
  const r = readJsonFile(file, { jsonCode: 'E_STATE_JSON', fileName: 'projects.json' })
  if (!r.ok) return { ok: false, present: r.present, registry: emptyRegistry(), issues: r.issues, path: file }
  if (r.value == null) {
    return { ok: true, present: false, registry: emptyRegistry(), issues: [], path: file }
  }
  const v = validateRegistry(r.value)
  return {
    ok: v.ok,
    present: true,
    registry: v.ok ? r.value : emptyRegistry(),
    issues: v.issues,
    path: file,
  }
}

export function writeRegistry(registry) {
  const value = Array.isArray(registry) ? { schema: PROJECTS_SCHEMA, projects: registry } : registry
  const v = validateRegistry(value)
  if (!v.ok) {
    const e = new Error(`E_STATE_SCHEMA projects.json 校验失败：${v.issues[0]?.message ?? ''}`)
    e.code = 'E_STATE_SCHEMA'
    e.issues = v.issues
    throw e
  }
  const file = registryPath()
  atomicWriteJson(file, value)
  return { ok: true, path: file, registry: value }
}

// ── 案例 registry（cases.json；只登记外部案例与缓存） ──────────────────

export function validateCasesRegistry(registry) {
  const issues = []
  const add = (code, message) => issues.push(makeIssue(code, 'cases.json', message))
  if (!isPlainObject(registry)) {
    add('E_CASE_REGISTRY', 'cases.json 必须是对象')
    return { ok: false, issues }
  }
  if (registry.schema !== CASES_SCHEMA) add('E_CASE_REGISTRY', `schema 应为 ${CASES_SCHEMA}，实际是 '${registry.schema}'`)
  if (!Array.isArray(registry.cases)) {
    add('E_CASE_REGISTRY', 'cases 必须是数组')
    return { ok: false, issues }
  }
  const seen = new Set()
  registry.cases.forEach((c, i) => {
    if (!isPlainObject(c)) return add('E_CASE_REGISTRY', `cases[${i}] 不是对象`)
    if (!isCaseId(c.case_id)) return add('E_CASE_REGISTRY', `cases[${i}].case_id 非法：'${c.case_id}'`)
    if (seen.has(c.case_id)) add('E_CASE_REGISTRY', `cases[${i}].case_id 重复：${c.case_id}`)
    seen.add(c.case_id)
    if (c.root != null && (typeof c.root !== 'string' || !path.isAbsolute(c.root))) {
      add('E_CASE_REGISTRY', `cases[${i}].root 必须是绝对路径或 null`)
    }
    if (c.legacy_ref != null) {
      if (typeof c.legacy_ref !== 'string') add('E_CASE_REGISTRY', `cases[${i}].legacy_ref 必须是字符串或 null`)
      else {
        const slash = c.legacy_ref.indexOf('/')
        const pack = slash > 0 ? c.legacy_ref.slice(0, slash) : ''
        const rel = slash > 0 ? c.legacy_ref.slice(slash + 1) : ''
        if (!pack || !isTheoryRel(rel)) add('E_CASE_REGISTRY', `cases[${i}].legacy_ref 非法：'${c.legacy_ref}'`)
      }
    }
    if (c.title != null && typeof c.title !== 'string') add('E_CASE_REGISTRY', `cases[${i}].title 必须是字符串`)
    if (c.registered_at != null && !isRfc3339(c.registered_at)) add('E_CASE_REGISTRY', `cases[${i}].registered_at 不是 RFC3339`)
  })
  return { ok: issues.length === 0, issues }
}

export function readCasesRegistry() {
  const file = casesRegistryPath()
  const r = readJsonFile(file, { jsonCode: 'E_CASE_REGISTRY', fileName: 'cases.json' })
  if (!r.ok) return { ok: false, present: r.present, registry: emptyCasesRegistry(), issues: r.issues, path: file }
  if (r.value == null) return { ok: true, present: false, registry: emptyCasesRegistry(), issues: [], path: file }
  const v = validateCasesRegistry(r.value)
  return {
    ok: v.ok,
    present: true,
    registry: v.ok ? r.value : emptyCasesRegistry(),
    issues: v.issues,
    path: file,
  }
}

export function writeCasesRegistry(registry) {
  const value = Array.isArray(registry) ? { schema: CASES_SCHEMA, cases: registry } : registry
  const v = validateCasesRegistry(value)
  if (!v.ok) {
    const e = new Error(`E_CASE_REGISTRY cases.json 校验失败：${v.issues[0]?.message ?? ''}`)
    e.code = 'E_CASE_REGISTRY'
    e.issues = v.issues
    throw e
  }
  const file = casesRegistryPath()
  atomicWriteJson(file, value)
  return { ok: true, path: file, registry: value }
}

// ── bindings.json（会话→项目、default；必须存 root） ───────────────────

const BINDING_FIELDS = ['project_id', 'root', 'at']

function bindingEntryIssues(entry, label) {
  const issues = []
  const add = (message) => issues.push(makeIssue('E_STATE_SCHEMA', 'bindings.json', message))
  if (!isPlainObject(entry)) {
    add(`${label} 必须是对象`)
    return issues
  }
  if (!isProjectId(entry.project_id)) add(`${label}.project_id 非法：'${entry.project_id}'`)
  if (typeof entry.root !== 'string' || !path.isAbsolute(entry.root)) add(`${label}.root 必须是绝对路径（同 ID 可多副本，绑定必须记 root）`)
  if (!isRfc3339(entry.at)) add(`${label}.at 不是 RFC3339`)
  for (const k of Object.keys(entry)) {
    if (!BINDING_FIELDS.includes(k)) continue // 未知字段保留
  }
  return issues
}

export function validateBindings(bindings) {
  const issues = []
  const add = (message) => issues.push(makeIssue('E_STATE_SCHEMA', 'bindings.json', message))
  if (!isPlainObject(bindings)) {
    add('bindings.json 必须是对象')
    return { ok: false, issues }
  }
  if (bindings.schema !== BINDINGS_SCHEMA) add(`schema 应为 ${BINDINGS_SCHEMA}，实际是 '${bindings.schema}'`)
  if (!isPlainObject(bindings.sessions)) {
    add('sessions 必须是对象（键为 session id）')
  } else {
    for (const [sid, entry] of Object.entries(bindings.sessions)) {
      if (!sid.trim()) add('sessions 的键不能为空')
      issues.push(...bindingEntryIssues(entry, `sessions['${sid}']`))
    }
  }
  if (bindings.default != null) issues.push(...bindingEntryIssues(bindings.default, 'default'))
  else if (bindings.default === undefined) add('缺少 default（可为 null）')
  return { ok: issues.length === 0, issues }
}

export function readBindings() {
  const file = bindingsPath()
  const r = readJsonFile(file, { jsonCode: 'E_STATE_JSON', fileName: 'bindings.json' })
  if (!r.ok) return { ok: false, present: r.present, bindings: emptyBindings(), issues: r.issues, path: file }
  if (r.value == null) return { ok: true, present: false, bindings: emptyBindings(), issues: [], path: file }
  const v = validateBindings(r.value)
  return {
    ok: v.ok,
    present: true,
    bindings: v.ok ? r.value : emptyBindings(),
    issues: v.issues,
    path: file,
  }
}

export function writeBindings(bindings) {
  const value = bindings
  const v = validateBindings(value)
  if (!v.ok) {
    const e = new Error(`E_STATE_SCHEMA bindings.json 校验失败：${v.issues[0]?.message ?? ''}`)
    e.code = 'E_STATE_SCHEMA'
    e.issues = v.issues
    throw e
  }
  const file = bindingsPath()
  atomicWriteJson(file, value)
  return { ok: true, path: file, bindings: value }
}

// ── activity.jsonl（只记查阅；append-only；滚动 2 MiB） ────────────────

function looksAbsolutePath(s) {
  return typeof s === 'string' && (s.startsWith('/') || s.startsWith('~') || /^[A-Za-z]:[\\/]/.test(s))
}

/**
 * 归一化一条 activity 记录；非法返回 null（appendActivity 返回 false，不抛）。
 * refs 只接受 node/anchor/read 引用字符串：丢弃绝对路径、去重、≤20 个；不含正文。
 */
export function normalizeActivityEntry(entry, now = new Date()) {
  if (!isPlainObject(entry)) return null
  const kind = String(entry.kind ?? '').trim()
  const scope = String(entry.scope ?? '').trim()
  const source = String(entry.source ?? '').trim()
  if (!ACTIVITY_KINDS.includes(kind)) return null
  if (!ACTIVITY_SCOPES.includes(scope)) return null
  if (!ACTIVITY_SOURCES.includes(source)) return null
  const out = {
    ts: isRfc3339(entry.ts) ? entry.ts.trim() : (now instanceof Date ? now : new Date(now)).toISOString(),
    kind,
    scope,
    source,
  }
  if (entry.project_id != null) {
    if (!isProjectId(entry.project_id)) return null
    out.project_id = entry.project_id
  }
  if (entry.case_id != null) {
    if (!isCaseId(entry.case_id)) return null
    out.case_id = entry.case_id
  }
  if (entry.query != null) {
    if (typeof entry.query !== 'string') return null
    if (entry.query.trim()) out.query = entry.query
  }
  if (entry.refs != null) {
    if (!Array.isArray(entry.refs)) return null
    const refs = []
    const seen = new Set()
    for (const r of entry.refs) {
      if (typeof r !== 'string') continue
      const t = r.trim()
      if (!t || looksAbsolutePath(t) || seen.has(t)) continue
      seen.add(t)
      refs.push(t)
      if (refs.length >= ACTIVITY_REF_LIMIT) break
    }
    if (refs.length) out.refs = refs
  }
  return out
}

// 追加一条 activity：单行一次写；写前若当前文件 ≥2 MiB，把旧档改名 activity.1.jsonl（只留 1 份旧档）。
// best-effort：任何失败返回 false，不抛；并发滚动最坏丢旧档，不丢新行。
export function appendActivity(entry, { now = new Date() } = {}) {
  const row = normalizeActivityEntry(entry, now)
  if (!row) return false
  try {
    const file = activityPath()
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
    try {
      const st = fs.statSync(file)
      if (st.size >= ACTIVITY_ROLL_BYTES) {
        const archive = activityArchivePath()
        try {
          fs.rmSync(archive, { force: true })
        } catch {
          /* 旧档删不掉也尝试改名覆盖 */
        }
        try {
          fs.renameSync(file, archive)
        } catch (e) {
          // 别的进程刚滚动过：文件不在了就继续写新行，不丢这一行。
          if (e?.code !== 'ENOENT') return false
        }
      }
    } catch (e) {
      if (e?.code !== 'ENOENT') return false
    }
    fs.appendFileSync(file, JSON.stringify(row) + '\n', { mode: 0o600 })
    return true
  } catch {
    return false
  }
}

function validStoredActivity(row) {
  return (
    isPlainObject(row) &&
    isRfc3339(row.ts) &&
    ACTIVITY_KINDS.includes(row.kind) &&
    ACTIVITY_SCOPES.includes(row.scope) &&
    ACTIVITY_SOURCES.includes(row.source)
  )
}

/**
 * 读 activity（只读当前文件；旧档 activity.1.jsonl 不自动合入）。坏行跳过不崩。
 * 返回 { rows, total }；rows 按文件顺序（旧→新）；limit 取最近 N 条（total 仍是过滤后总数）。
 */
export function readActivity({ limit = 0, projectId, since, kind, scope } = {}) {
  const file = activityPath()
  let text = ''
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return { rows: [], total: 0 }
  }
  const sinceMs = since != null ? new Date(since).getTime() : null
  const rows = []
  for (const line of text.split('\n')) {
    const s = line.trim()
    if (!s) continue
    let row
    try {
      row = JSON.parse(s)
    } catch {
      continue
    }
    if (!validStoredActivity(row)) continue
    if (projectId && row.project_id !== projectId) continue
    if (kind && row.kind !== kind) continue
    if (scope && row.scope !== scope) continue
    if (sinceMs != null && !(new Date(row.ts).getTime() >= sinceMs)) continue
    rows.push(row)
  }
  const total = rows.length
  const n = Number(limit) > 0 ? Math.floor(Number(limit)) : 0
  return { rows: n ? rows.slice(-n) : rows, total }
}

/**
 * 汇总查阅痕迹（consultation）：只读 activity，不并进 adoption/证据。
 * 返回 { byRef:{ref:{count,last_ts,kinds,sources}}, byKind:{find,open,search}, bySource, total }。
 * 无 refs 的记录仍计入 total/byKind/bySource，不进 byRef。
 */
export function summarizeActivity({ projectId, since } = {}) {
  const { rows, total } = readActivity({ projectId, since })
  const byRef = {}
  const byKind = { find: 0, open: 0, search: 0 }
  const bySource = { tool: 0, panel: 0, command: 0 }
  const later = (a, b) => {
    const ta = Date.parse(a)
    const tb = Date.parse(b)
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) return ta >= tb
    return String(a) >= String(b)
  }
  for (const row of rows) {
    byKind[row.kind] = (byKind[row.kind] ?? 0) + 1
    bySource[row.source] = (bySource[row.source] ?? 0) + 1
    for (const ref of Array.isArray(row.refs) ? row.refs : []) {
      if (typeof ref !== 'string' || !ref) continue
      const slot = (byRef[ref] ??= { count: 0, last_ts: null, kinds: {}, sources: {} })
      slot.count += 1
      if (!slot.last_ts || later(row.ts, slot.last_ts)) slot.last_ts = row.ts
      slot.kinds[row.kind] = (slot.kinds[row.kind] ?? 0) + 1
      slot.sources[row.source] = (slot.sources[row.source] ?? 0) + 1
    }
  }
  return { byRef, byKind, bySource, total }
}
