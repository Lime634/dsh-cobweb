// 项目身份 / 依据：`<root>/cobweb/basis.json`（P1 §2.3、P3 §1）。
//
// 硬规则：
//   - `project_id = p-<小写 UUIDv4>`，生成一次，只存 basis；不按路径/git 推导、不写进 index.md；
//   - `git: null`（不读 .git/config、不从 remote 推导）；`derived_from` 仅 fork 写（v1 恒 null）；
//   - 自动并入只增 + 补空 + 不覆盖已有非空 pin；不自动删；`updated_at` 仅确有新增/补空时刷新；
//   - 损坏 FAIL（E_BASIS_JSON / E_BASIS_SCHEMA / E_BASIS_SHAPE），不静默重建；缺失只 W_BASIS_MISSING；
//   - `initBasis` 只写 basis.json（不写概念/索引）；缺省不读/改 git 和用户数据；
//   - 对账：`W_BASIS_STALE` 按引用里记录的版本（theory ID 内嵌 digest；legacy ref 记当前 digest）；
//     包更新只 `W_THEORY_VERSION_STALE`；案例 pin 漂移 → `W_CASE_FILE_DRIFT` / `W_FROZEN_DRIFT`；
//     项目目标/derived_from 未注册 → `W_PROJECT_UNREGISTERED`。
//
// 只读入口不建 basis；写入口（initBasis / mergeBasisOnWrite 的调用方 cobweb_write）负责落盘。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

import {
  isPlainObject,
  isProjectId,
  isRfc3339,
  isDigest,
  isHttpUrl,
  isPackName,
  isCaseId,
  parseRef,
  parseLegacyRef,
  legacyCaseId,
  buildProjectId,
  legacyHex,
  caseFileSha256,
  snapshotFingerprint,
  packDigest,
  createPackDigestCache,
  isCobwebRel,
} from './ids.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'
import { discoverCases, packMetaOf } from './cases.js'
import { readRegistry } from './state.js'

export const BASIS_SCHEMA = 'dsh-cobweb/basis@1'
const BASIS_FILE = 'cobweb/basis.json'
const HASH_FIELD = /^sha256:[0-9a-f]{64}$/

const E = (code, message, pathValue = BASIS_FILE) => ({ level: 'FAIL', code, path: pathValue, message })
const W = (code, message, pathValue = BASIS_FILE) => ({ level: 'WARN', code, path: pathValue, message })
const fail = (issues, code, message) => issues.push(E(code, message))

function basisError(code, message, issues = []) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = issues
  return e
}

function nowIso(now) {
  if (typeof now === 'string' && isRfc3339(now)) return now.trim()
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString()
  return new Date().toISOString()
}

export function basisPath(root, { webDir = 'cobweb' } = {}) {
  const base = path.resolve(String(root ?? ''))
  const w = path.isAbsolute(String(webDir ?? '')) ? String(webDir) : path.join(base, String(webDir ?? 'cobweb'))
  return path.join(w, 'basis.json')
}

// ── 校验 ──────────────────────────────────────────────────────────────

function legacyIdAllowed(caseId, legacyRef) {
  const pr = parseLegacyRef(legacyRef)
  if (!pr) return false
  const full = legacyHex(pr.pack, pr.rel)
  for (const len of [10, 12, 14, 16]) {
    if (caseId === `c-${full.slice(0, len)}`) return true
  }
  return false
}

/**
 * 校验 basis 对象的形状（P1 §2.3）。返回 { ok, issues }；所有 issue 都是 FAIL：
 * E_BASIS_SCHEMA（schema 不对）、E_BASIS_SHAPE（字段/形状不对）。
 */
export function validateBasis(basis) {
  const issues = []
  const add = (code, message) => fail(issues, code, message)
  if (!isPlainObject(basis)) {
    add('E_BASIS_SHAPE', 'basis.json 必须是对象')
    return { ok: false, issues }
  }
  if (basis.schema !== BASIS_SCHEMA) add('E_BASIS_SCHEMA', `schema 应为 ${BASIS_SCHEMA}，实际是 '${basis.schema}'`)
  if (!isProjectId(basis.project_id)) add('E_BASIS_SHAPE', `project_id 必须是 p-<小写 UUIDv4>，实际是 '${basis.project_id}'`)
  if (typeof basis.name !== 'string' || !basis.name.trim()) add('E_BASIS_SHAPE', 'name 必须是非空字符串（显示名，不是身份）')
  if (!isRfc3339(basis.created_at)) add('E_BASIS_SHAPE', `created_at 必须是 RFC3339，实际是 '${basis.created_at}'`)
  if (!isRfc3339(basis.updated_at)) add('E_BASIS_SHAPE', `updated_at 必须是 RFC3339，实际是 '${basis.updated_at}'`)

  if (!hasOwn(basis, 'git')) add('E_BASIS_SHAPE', '缺少 git（v1 为 null，或 {origin, commit} 元数据）')
  else if (basis.git != null) {
    if (!isPlainObject(basis.git)) add('E_BASIS_SHAPE', 'git 必须是 null 或 {origin, commit}')
    else {
      if (basis.git.origin != null && typeof basis.git.origin !== 'string') add('E_BASIS_SHAPE', 'git.origin 必须是字符串或 null')
      if (basis.git.commit != null && typeof basis.git.commit !== 'string') add('E_BASIS_SHAPE', 'git.commit 必须是字符串或 null')
    }
  }

  if (!hasOwn(basis, 'derived_from')) add('E_BASIS_SHAPE', '缺少 derived_from（未 fork 为 null）')
  else if (basis.derived_from != null) {
    if (!isPlainObject(basis.derived_from)) add('E_BASIS_SHAPE', 'derived_from 必须是 null 或 {project, at}')
    else {
      const r = parseRef(basis.derived_from.project)
      if (!r.ok || r.type !== 'node' || r.kind !== 'project' || r.rel) {
        add('E_BASIS_SHAPE', `derived_from.project 必须是 project:<p-uuid>，实际是 '${basis.derived_from.project}'`)
      }
      if (!isRfc3339(basis.derived_from.at)) add('E_BASIS_SHAPE', 'derived_from.at 必须是 RFC3339')
    }
  }

  if (!isPlainObject(basis.basis)) {
    add('E_BASIS_SHAPE', 'basis 必须是 {theory:[], cases:[]}')
  } else {
    const theory = basis.basis.theory
    const cases = basis.basis.cases
    if (!Array.isArray(theory)) add('E_BASIS_SHAPE', 'basis.theory 必须是数组')
    else {
      const seen = new Set()
      theory.forEach((t, i) => {
        const p = `basis.theory[${i}]`
        if (!isPlainObject(t)) return add('E_BASIS_SHAPE', `${p} 必须是对象`)
        if (!isPackName(t.pack)) add('E_BASIS_SHAPE', `${p}.pack 非法：'${t.pack}'`)
        if (!isDigest(t.digest)) add('E_BASIS_SHAPE', `${p}.digest 非法：'${t.digest}'`)
        if (typeof t.title !== 'string' || !t.title.trim()) add('E_BASIS_SHAPE', `${p}.title 必须是非空字符串`)
        if (t.url != null && !isHttpUrl(t.url)) add('E_BASIS_SHAPE', `${p}.url 有值必须是 http(s)://，实际是 '${t.url}'`)
        if (isPackName(t.pack) && isDigest(t.digest)) {
          const key = `${t.pack}@${t.digest}`
          if (seen.has(key)) add('E_BASIS_SHAPE', `${p} 重复的 (pack,digest)：${key}`)
          seen.add(key)
        }
      })
    }
    if (!Array.isArray(cases)) add('E_BASIS_SHAPE', 'basis.cases 必须是数组')
    else {
      const seen = new Set()
      cases.forEach((c, i) => {
        const p = `basis.cases[${i}]`
        if (!isPlainObject(c)) return add('E_BASIS_SHAPE', `${p} 必须是对象`)
        if (!isCaseId(c.case_id)) add('E_BASIS_SHAPE', `${p}.case_id 非法：'${c.case_id}'`)
        if (typeof c.title !== 'string' || !c.title.trim()) add('E_BASIS_SHAPE', `${p}.title 必须是非空字符串`)
        if (c.fingerprint != null && !isDigest(c.fingerprint)) add('E_BASIS_SHAPE', `${p}.fingerprint 有值必须是 sha256:<64hex>，实际是 '${c.fingerprint}'`)
        if (c.file_sha256 != null && !HASH_FIELD.test(String(c.file_sha256))) {
          add('E_BASIS_SHAPE', `${p}.file_sha256 有值必须是 sha256:<64hex>，实际是 '${c.file_sha256}'`)
        }
        if (c.url != null && !isHttpUrl(c.url)) add('E_BASIS_SHAPE', `${p}.url 有值必须是 http(s)://，实际是 '${c.url}'`)
        if (c.legacy_ref != null) {
          if (typeof c.legacy_ref !== 'string' || !parseLegacyRef(c.legacy_ref)) {
            add('E_BASIS_SHAPE', `${p}.legacy_ref 非法：'${c.legacy_ref}'`)
          } else if (isCaseId(c.case_id) && !legacyIdAllowed(c.case_id, c.legacy_ref)) {
            add('E_BASIS_SHAPE', `${p}.legacy_ref '${c.legacy_ref}' 与 case_id '${c.case_id}' 不一致（旧 ID 必须由 pack/rel 推导）`)
          }
        }
        if (isCaseId(c.case_id)) {
          if (seen.has(c.case_id)) add('E_BASIS_SHAPE', `${p} 重复的 case_id：${c.case_id}`)
          seen.add(c.case_id)
        }
      })
    }
  }

  if (!isPlainObject(basis.public)) {
    add('E_BASIS_SHAPE', 'public 必须是 {project: URL|null, library: URL|null}')
  } else {
    for (const k of ['project', 'library']) {
      if (!hasOwn(basis.public, k)) add('E_BASIS_SHAPE', `public.${k} 必须存在（可为 null）`)
      else if (basis.public[k] != null && !isHttpUrl(basis.public[k])) add('E_BASIS_SHAPE', `public.${k} 有值必须是 http(s)://，实际是 '${basis.public[k]}'`)
    }
  }
  return { ok: issues.length === 0, issues }
}

function hasOwn(o, k) {
  return Object.prototype.hasOwnProperty.call(o ?? {}, k)
}

/**
 * 读 basis（只读、不创建）。返回 { ok, present, basis, issues, path }：
 *   - 缺失：ok:true、present:false、issues=[W_BASIS_MISSING]；
 *   - 坏 JSON：ok:false、issues=[E_BASIS_JSON]；schema/形状错：E_BASIS_SCHEMA/E_BASIS_SHAPE；
 *   - 合法：ok:true、present:true、basis。
 */
export function readBasis(root, { webDir = 'cobweb' } = {}) {
  const file = basisPath(root, { webDir })
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    if (e?.code === 'ENOENT') {
      return { ok: true, present: false, basis: null, issues: [W('W_BASIS_MISSING', '缺少 cobweb/basis.json：写一次或 /cobweb project init 会生成（check 只提示，不自动建）')], path: file }
    }
    return {
      ok: false,
      present: false,
      basis: null,
      issues: [E('E_BASIS_JSON', `读不到 basis.json：${e?.message ?? e}`)],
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
      basis: null,
      issues: [E('E_BASIS_JSON', `basis.json 不是合法 JSON：${e?.message ?? e}`)],
      path: file,
    }
  }
  const v = validateBasis(raw)
  return {
    ok: v.ok,
    present: true,
    basis: v.ok ? raw : null,
    issues: v.issues,
    path: file,
  }
}

// ── 合并（只增 + 补空 + 不覆盖已有非空 pin） ─────────────────────────

function normTheoryInput(t, i) {
  if (!isPlainObject(t)) throw basisError('E_BASIS_SHAPE', `theory[${i}] 必须是对象`, [E('E_BASIS_SHAPE', `theory[${i}] 必须是对象`)])
  if (!isPackName(t.pack)) throw basisError('E_BASIS_SHAPE', `theory[${i}].pack 非法：'${t.pack}'`)
  if (!isDigest(t.digest)) throw basisError('E_BASIS_SHAPE', `theory[${i}].digest 非法：'${t.digest}'`)
  const title = typeof t.title === 'string' && t.title.trim() ? t.title.trim() : t.pack
  if (t.url != null && !isHttpUrl(t.url)) throw basisError('E_BASIS_SHAPE', `theory[${i}].url 有值必须是 http(s)://：'${t.url}'`)
  return { pack: t.pack, digest: t.digest, title, url: t.url ?? null }
}

function normCaseInput(c, i) {
  if (!isPlainObject(c)) throw basisError('E_BASIS_SHAPE', `cases[${i}] 必须是对象`, [E('E_BASIS_SHAPE', `cases[${i}] 必须是对象`)])
  if (!isCaseId(c.case_id)) throw basisError('E_BASIS_SHAPE', `cases[${i}].case_id 非法：'${c.case_id}'`)
  const title = typeof c.title === 'string' && c.title.trim() ? c.title.trim() : c.case_id
  if (c.fingerprint != null && !isDigest(c.fingerprint)) throw basisError('E_BASIS_SHAPE', `cases[${i}].fingerprint 非法：'${c.fingerprint}'`)
  if (c.file_sha256 != null && !HASH_FIELD.test(String(c.file_sha256))) throw basisError('E_BASIS_SHAPE', `cases[${i}].file_sha256 非法：'${c.file_sha256}'`)
  if (c.url != null && !isHttpUrl(c.url)) throw basisError('E_BASIS_SHAPE', `cases[${i}].url 有值必须是 http(s)://：'${c.url}'`)
  if (c.legacy_ref != null) {
    if (typeof c.legacy_ref !== 'string' || !parseLegacyRef(c.legacy_ref)) throw basisError('E_BASIS_SHAPE', `cases[${i}].legacy_ref 非法：'${c.legacy_ref}'`)
    if (!legacyIdAllowed(c.case_id, c.legacy_ref)) throw basisError('E_BASIS_SHAPE', `cases[${i}].legacy_ref 与 case_id 不一致：${c.case_id} ← ${c.legacy_ref}`)
  }
  return {
    case_id: c.case_id,
    title,
    fingerprint: c.fingerprint ?? null,
    file_sha256: c.file_sha256 ?? null,
    legacy_ref: c.legacy_ref ?? null,
    url: c.url ?? null,
  }
}

/**
 * 把本次写入收集到的 theory/cases 并入 basis（P1 §2.3、P3 §1.1）：
 *   - 只增：新键 push；补空：已有条目只补空字段；不覆盖已有非空 pin（title/url/fingerprint/file_sha256/legacy_ref）；
 *   - theory 键 = (pack, digest)（同一包可保留多个历史 digest）；cases 键 = case_id；
 *   - 有新增/补空时刷新 updated_at（now）；无变化不刷新、不改写；
 *   - 返回 { basis, changed, basis_updated:{theory:["pack@digest"], cases:["c-…"]} }（basis 为新对象，不改入参）。
 */
export function mergeBasisOnWrite(basis, { theory = [], cases = [], now } = {}) {
  if (!isPlainObject(basis) || !isPlainObject(basis.basis)) {
    throw basisError('E_BASIS_SHAPE', 'mergeBasisOnWrite 需要合法的 basis 对象')
  }
  const out = JSON.parse(JSON.stringify(basis))
  if (!Array.isArray(out.basis.theory)) out.basis.theory = []
  if (!Array.isArray(out.basis.cases)) out.basis.cases = []
  const updated = { theory: [], cases: [] }
  const changed = { value: false }

  const incomingTheory = []
  ;(Array.isArray(theory) ? theory : []).forEach((t, i) => incomingTheory.push(normTheoryInput(t, i)))
  for (const inc of incomingTheory) {
    const key = `${inc.pack}@${inc.digest}`
    const existing = out.basis.theory.find((x) => isPlainObject(x) && x.pack === inc.pack && x.digest === inc.digest)
    if (!existing) {
      out.basis.theory.push({ pack: inc.pack, digest: inc.digest, title: inc.title, url: inc.url })
      if (!updated.theory.includes(key)) updated.theory.push(key)
      changed.value = true
      continue
    }
    let touched = false
    if ((typeof existing.title !== 'string' || !existing.title.trim()) && inc.title) {
      existing.title = inc.title
      touched = true
    }
    if (existing.url == null && inc.url != null) {
      existing.url = inc.url
      touched = true
    }
    if (touched) {
      if (!updated.theory.includes(key)) updated.theory.push(key)
      changed.value = true
    }
  }

  const incomingCases = []
  ;(Array.isArray(cases) ? cases : []).forEach((c, i) => incomingCases.push(normCaseInput(c, i)))
  for (const inc of incomingCases) {
    const existing = out.basis.cases.find((x) => isPlainObject(x) && x.case_id === inc.case_id)
    if (!existing) {
      out.basis.cases.push({ ...inc })
      if (!updated.cases.includes(inc.case_id)) updated.cases.push(inc.case_id)
      changed.value = true
      continue
    }
    let touched = false
    if ((typeof existing.title !== 'string' || !existing.title.trim()) && inc.title) {
      existing.title = inc.title
      touched = true
    }
    for (const k of ['fingerprint', 'file_sha256', 'legacy_ref', 'url']) {
      if (existing[k] == null && inc[k] != null) {
        existing[k] = inc[k]
        touched = true
      }
    }
    if (touched) {
      if (!updated.cases.includes(inc.case_id)) updated.cases.push(inc.case_id)
      changed.value = true
    }
  }

  if (changed.value) out.updated_at = nowIso(now)
  return { basis: out, changed: changed.value, basis_updated: updated }
}

// ── 项目概念扫描 / 依据需求收集 ───────────────────────────────────────

function walkConcepts(webDir, dir = webDir, base = '') {
  const out = []
  let ents
  try {
    ents = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const d of ents) {
    if (d.name.startsWith('.') || d.isSymbolicLink()) continue
    const rel = base ? `${base}/${d.name}` : d.name
    if (d.isDirectory()) {
      if (d.name === 'assets' || d.name === 'node_modules') continue
      out.push(...walkConcepts(webDir, path.join(dir, d.name), rel))
    } else if (d.isFile() && d.name.endsWith('.md')) {
      if (d.name === 'index.md' || d.name === 'log.md') continue
      if (!isCobwebRel(rel)) continue
      out.push({ rel, abs: path.join(dir, d.name) })
    }
  }
  return out
}

/**
 * 扫项目概念（`<root>/cobweb/` 下 .md，排除 index/log/assets/隐藏；只读）。
 * 返回 { concepts:[{rel, meta, body, text}], errors:[{rel, code, message}] }。
 */
export function scanProjectConcepts(root, { webDir = 'cobweb' } = {}) {
  const base = path.resolve(String(root ?? ''))
  const web = path.isAbsolute(String(webDir ?? '')) ? String(webDir) : path.join(base, String(webDir ?? 'cobweb'))
  const concepts = []
  const errors = []
  if (!fs.existsSync(web)) return { concepts, errors }
  for (const f of walkConcepts(web)) {
    let text
    try {
      text = fs.readFileSync(f.abs, 'utf8')
    } catch (e) {
      errors.push({ rel: f.rel, code: 'E_READ', message: `读不到：${e?.message ?? e}` })
      continue
    }
    const { frontmatter, body, hasFrontmatter } = splitDocument(text)
    if (!hasFrontmatter) {
      errors.push({ rel: f.rel, code: 'E_NO_FRONTMATTER', message: '概念必须以 --- frontmatter 开头' })
      continue
    }
    let meta
    try {
      meta = parseYaml(frontmatter)
    } catch (e) {
      errors.push({ rel: f.rel, code: 'E_BAD_FRONTMATTER', message: String(e?.message ?? e) })
      continue
    }
    if (!isPlainObject(meta)) {
      errors.push({ rel: f.rel, code: 'E_BAD_FRONTMATTER', message: 'frontmatter 必须是一个映射' })
      continue
    }
    concepts.push({ rel: f.rel, meta, body, text })
  }
  return { concepts, errors }
}

function resolveDigestFn(libraryDir, ctx = {}) {
  if (typeof ctx.digestOf === 'function') return ctx.digestOf
  const lib = libraryDir ? path.resolve(String(libraryDir)) : ''
  if (!lib) return () => null
  return createPackDigestCache(lib)
}

function addTheoryNeed(out, keySet, item) {
  const key = `${item.pack}@${item.digest}`
  if (keySet.has(key)) return
  keySet.add(key)
  out.theory.push(item)
}

function addCaseNeed(out, keySet, item) {
  if (keySet.has(item.case_id)) return
  keySet.add(item.case_id)
  out.cases.push(item)
}

function addProjectNeed(out, keySet, item) {
  if (keySet.has(item.project_id)) return
  keySet.add(item.project_id)
  out.projects.push(item)
}

/**
 * 从当前项目概念收集「依据需求」（只读）：Decision influences + 所有概念 refs + 锚点 implements。
 * 返回 { theory:[{pack,digest,rel,via,titleHint,fromLegacy}], cases:[{case_id,via,titleHint}], projects:[{project_id,via}], unparsed:[] }。
 * - theory ID：记录 ID 里的 digest（旧 pin 保留）；
 * - legacy ref：记录写时当前包 digest（未安装且无 pin 的 legacy ref 不强行进 basis，记入 unparsed）；
 * - project: 目标不进 basis，只用于 W_PROJECT_UNREGISTERED 对账。
 */
export function scanBasisNeeds(root, { libraryDir = '', webDir = 'cobweb', digests = null, digestOf = null } = {}) {
  const out = { theory: [], cases: [], projects: [], unparsed: [] }
  const theoryKeys = new Set()
  const caseKeys = new Set()
  const projectKeys = new Set()
  const lib = libraryDir ? path.resolve(String(libraryDir)) : ''
  const getDigest = resolveDigestFn(lib, { digestOf: digestOf ?? (typeof digests === 'function' ? digests : null) })
  const { concepts } = scanProjectConcepts(root, { webDir })

  const digestFor = (pack) => {
    if (digests && typeof digests === 'object') {
      const v = digests instanceof Map ? (digests.get(pack) ?? digests.get(path.join(lib, 'packs', pack))) : (digests[pack] ?? digests[path.join(lib, 'packs', pack)])
      if (v !== undefined) return v
    }
    return getDigest(pack)
  }

  const takeRef = (rawRef, via, { titleHint, fromInfluence = false } = {}) => {
    if (typeof rawRef !== 'string' || !rawRef.trim()) return
    const r = parseRef(rawRef)
    if (!r.ok) {
      out.unparsed.push({ ref: rawRef, via, message: r.message })
      return
    }
    if (r.type === 'url') return
    if (r.type === 'legacy') {
      if (fromInfluence) return // influences 只接受 node ID；legacy 路径由 resolver 报错
      // legacy 包路径按实际节点类型归类：cases/ → 旧案例（file_sha256 + legacy_ref）；blueprints/ 不进 basis；其余 → 理论。
      if (r.rel.startsWith('cases/')) {
        addCaseNeed(out, caseKeys, { case_id: legacyCaseId(r.pack, r.rel), via, titleHint: null, legacy_ref: r.legacy_ref })
        return
      }
      if (r.rel.startsWith('blueprints/')) return
      const d = digestFor(r.pack)
      if (d) addTheoryNeed(out, theoryKeys, { pack: r.pack, digest: d, rel: r.rel, via, titleHint: null, fromLegacy: true })
      else out.unparsed.push({ ref: rawRef, via, message: '未安装包且无 digest 的 legacy ref 不进 basis' })
      return
    }
    if (r.kind === 'theory') {
      addTheoryNeed(out, theoryKeys, { pack: r.pack, digest: r.digest, rel: r.rel, via, titleHint: titleHint ?? null, fromLegacy: false })
      return
    }
    if (r.kind === 'case') {
      addCaseNeed(out, caseKeys, { case_id: r.case_id, via, titleHint: titleHint ?? null })
      return
    }
    if (r.kind === 'project') {
      addProjectNeed(out, projectKeys, { project_id: r.project_id, via })
    }
  }

  for (const { rel, meta } of concepts) {
    // 1) Decision influences（唯一影响证据；也并入依据）
    if (Array.isArray(meta.influences)) {
      for (const inf of meta.influences) {
        if (!isPlainObject(inf) || typeof inf.node !== 'string') continue
        const titleHint = typeof inf.title === 'string' && inf.title.trim() ? inf.title.trim() : null
        takeRef(inf.node, rel, { titleHint, fromInfluence: true })
      }
    }
    // 2) 所有概念 refs（cites；也并入依据）
    if (Array.isArray(meta.refs)) {
      for (const ref of meta.refs) takeRef(ref, rel)
    }
    // 3) 锚点 implements（只允许项目锚点；理论/案例/项目目标）
    if (Array.isArray(meta.anchors)) {
      for (const a of meta.anchors) {
        if (isPlainObject(a) && typeof a.implements === 'string') takeRef(a.implements, rel)
      }
    }
  }
  return out
}

/**
 * 生成并入 basis 的 theory/cases 条目（initBasis 与 cobweb_write 的「全量扫描」共用；只读）：
 *   - theory：装库按当前 pack digest；theory ID 用 ID 里的 digest；title 取包 index.md.title，否则 influence.title/rel/pack；url 取包 index.md.url 或 null；
 *   - cases：已知案例写 title + fingerprint（新式快照）/file_sha256（旧式文件）/legacy_ref；未知但有 title 的写 {case_id,title,...null}；无 title 的未知案例跳过；
 *   - 未安装且无 digest 的 legacy ref 不进 basis；project 目标不进 basis。
 * 返回 { theory:[...], cases:[...], notes:[...] }（可直接传给 mergeBasisOnWrite）。
 */
export function collectBasisInputs(root, { libraryDir = '', registry, webDir = 'cobweb', digests = null, digestOf = null, theory = [], cases = [] } = {}) {
  const lib = libraryDir ? path.resolve(String(libraryDir)) : ''
  const notes = []
  const needs = scanBasisNeeds(root, { libraryDir: lib, webDir, digests, digestOf })
  const getDigest = resolveDigestFn(lib, { digestOf })
  const theoryOut = []
  const seenTheory = new Set()

  const pushTheory = (t) => {
    const key = `${t.pack}@${t.digest}`
    if (seenTheory.has(key)) return
    seenTheory.add(key)
    theoryOut.push(t)
  }
  for (const need of needs.theory) {
    const meta = lib ? packMetaOf(lib, need.pack) : null
    const title = (meta?.title || need.titleHint || need.rel || need.pack || '').trim() || need.pack
    pushTheory({ pack: need.pack, digest: need.digest, title, url: meta?.url ?? null })
  }
  for (const t of Array.isArray(theory) ? theory : []) {
    if (!isPlainObject(t)) continue
    if (!isPackName(t.pack) || !isDigest(t.digest)) continue
    const meta = lib ? packMetaOf(lib, t.pack) : null
    pushTheory({
      pack: t.pack,
      digest: t.digest,
      title: (typeof t.title === 'string' && t.title.trim() ? t.title.trim() : meta?.title || t.rel || t.pack).trim() || t.pack,
      url: t.url ?? meta?.url ?? null,
    })
  }

  // 案例：先发现，再为需求补全元数据。
  let discovered = []
  if (lib) {
    try {
      discovered = discoverCases({ libraryDir: lib, registry, scanMisplaced: false }).cases
    } catch {
      discovered = []
    }
  }
  const byId = new Map(discovered.map((c) => [c.case_id, c]))
  const caseOut = []
  const seenCase = new Set()
  const pushCase = (c) => {
    if (seenCase.has(c.case_id)) return
    seenCase.add(c.case_id)
    caseOut.push(c)
  }
  for (const need of needs.cases) {
    const rec = byId.get(need.case_id) ?? (need.legacy_ref ? discovered.find((c) => c.legacy_ref === need.legacy_ref) : null)
    if (rec) {
      const title = (rec.title || need.titleHint || rec.case_id).trim()
      if (rec.source === 'legacy') {
        pushCase({
          case_id: rec.case_id,
          title,
          fingerprint: null,
          file_sha256: caseFileSha256(rec.file),
          legacy_ref: rec.legacy_ref,
          url: null,
        })
      } else {
        const fp = isDigest(rec.meta?.snapshot?.fingerprint) ? rec.meta.snapshot.fingerprint : snapshotFingerprint(rec.dir)
        pushCase({ case_id: rec.case_id, title, fingerprint: fp, file_sha256: null, legacy_ref: null, url: null })
      }
    } else if (need.titleHint) {
      pushCase({ case_id: need.case_id, title: need.titleHint, fingerprint: null, file_sha256: null, legacy_ref: need.legacy_ref ?? null, url: null })
      notes.push(`未知案例 ${need.case_id} 仅按 title 钉住（来自 ${need.via}）`)
    } else {
      notes.push(`未知案例 ${need.case_id} 无 title/version，未并入 basis（来自 ${need.via}）`)
    }
  }
  for (const c of Array.isArray(cases) ? cases : []) {
    if (!isPlainObject(c)) continue
    if (!isCaseId(c.case_id)) continue
    if (c.fingerprint != null || c.file_sha256 != null || c.legacy_ref != null || c.title) {
      pushCase({
        case_id: c.case_id,
        title: (typeof c.title === 'string' && c.title.trim() ? c.title.trim() : c.case_id).trim(),
        fingerprint: c.fingerprint ?? null,
        file_sha256: c.file_sha256 ?? null,
        legacy_ref: c.legacy_ref ?? null,
        url: c.url ?? null,
      })
    }
  }
  return { theory: theoryOut, cases: caseOut, notes }
}

// ── initBasis ─────────────────────────────────────────────────────────

function writeBasisFile(root, basis, { webDir = 'cobweb' } = {}) {
  const file = basisPath(root, { webDir })
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  try {
    fs.writeFileSync(tmp, JSON.stringify(basis, null, 2) + '\n', { mode: 0o600 })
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

function defaultName(root) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(path.resolve(root), 'package.json'), 'utf8'))
    if (pkg && typeof pkg.name === 'string' && pkg.name.trim()) return pkg.name.trim()
  } catch {
    /* 没有 package.json 就用目录名 */
  }
  return path.basename(path.resolve(root)) || 'project'
}

/**
 * 建/幂等更新 basis（只写 `cobweb/basis.json`；不写概念/索引；不读/改 git）：
 *   - 无 basis：生成 project_id（或使用合法 `id`）、name（opts.name → package.json.name → 目录名）、
 *     created_at=updated_at=now、git:null、derived_from:null、public:{project:null,library:null}；
 *     扫描现有概念（+ 显式 theory/cases）只增补空并入；
 *   - 已有合法 basis：不改 ID/name/created_at；`id` 与已有不同 → 抛 E_PROJECT_ID_CONFLICT（绝不覆盖）；
 *     按现有概念只增补空；无变化不写、updated_at 不变（幂等）；
 *   - 已有损坏 basis：抛 E_BASIS_JSON/E_BASIS_SCHEMA/E_BASIS_SHAPE（不静默重建）。
 *
 * 返回 { ok:true, created, changed, basis, basis_updated:{theory,cases}, path }。
 */
export function initBasis(root, { name, id, now, webDir = 'cobweb', libraryDir = '', registry, casesRegistry, digests = null, digestOf = null, theory = [], cases = [] } = {}) {
  // registry / casesRegistry 均可传 cases.json（或 null=无外部案例）；未传时 discoverCases 读状态目录。
  const casesReg = registry !== undefined ? registry : casesRegistry
  const rootAbs = path.resolve(String(root ?? ''))
  let st
  try {
    st = fs.statSync(rootAbs)
  } catch {
    throw basisError('E_ROOT', `项目根不存在：${rootAbs}`)
  }
  if (!st.isDirectory()) throw basisError('E_ROOT', `项目根不是目录：${rootAbs}`)
  const existing = readBasis(rootAbs, { webDir })
  if (!existing.ok) {
    const first = existing.issues[0]
    throw basisError(first?.code ?? 'E_BASIS_JSON', `已有 basis 损坏，不静默重建：${first?.message ?? ''}`, existing.issues)
  }
  const scan = collectBasisInputs(rootAbs, {
    libraryDir,
    registry: casesReg,
    webDir,
    digests,
    digestOf,
    theory: Array.isArray(theory) ? theory : [],
    cases: Array.isArray(cases) ? cases : [],
  })

  if (existing.present) {
    const cur = existing.basis
    if (id != null && String(id).trim() !== cur.project_id) {
      const issues = [E('E_PROJECT_ID_CONFLICT', `已有项目 ID 是 ${cur.project_id}，与 --id ${id} 不同；绝不覆盖`)]
      throw basisError('E_PROJECT_ID_CONFLICT', `已有项目 ID 是 ${cur.project_id}，与 --id ${id} 不同`, issues)
    }
    const merged = mergeBasisOnWrite(cur, { theory: scan.theory, cases: scan.cases, now: now ?? new Date() })
    if (merged.changed) writeBasisFile(rootAbs, merged.basis, { webDir })
    return {
      ok: true,
      created: false,
      changed: merged.changed,
      basis: merged.basis,
      basis_updated: merged.basis_updated,
      notes: scan.notes,
      path: basisPath(rootAbs, { webDir }),
    }
  }

  // 新建
  let pid
  if (id != null) {
    const s = String(id).trim()
    if (!isProjectId(s)) {
      const issues = [E('E_BASIS_SHAPE', `--id 必须是 p-<小写 UUIDv4>，实际是 '${s}'`)]
      throw basisError('E_BASIS_SHAPE', `--id 非法：'${s}'`, issues)
    }
    pid = s
  } else {
    pid = buildProjectId()
  }
  const at = nowIso(now)
  const displayName = typeof name === 'string' && name.trim() ? name.trim() : defaultName(rootAbs)
  const seed = {
    schema: BASIS_SCHEMA,
    project_id: pid,
    name: displayName,
    created_at: at,
    updated_at: at,
    git: null,
    derived_from: null,
    basis: { theory: [], cases: [] },
    public: { project: null, library: null },
  }
  const merged = mergeBasisOnWrite(seed, { theory: scan.theory, cases: scan.cases, now: at })
  const out = merged.basis
  out.created_at = at
  out.updated_at = at
  const v = validateBasis(out)
  if (!v.ok) throw basisError(v.issues[0].code, v.issues[0].message, v.issues)
  writeBasisFile(rootAbs, out, { webDir })
  return {
    ok: true,
    created: true,
    changed: true,
    basis: out,
    basis_updated: merged.basis_updated,
    notes: scan.notes,
    path: basisPath(rootAbs, { webDir }),
  }
}

// ── 对账（checkBasis） ────────────────────────────────────────────────

function projectsListFor(ctx = {}) {
  if (Array.isArray(ctx.projects)) return ctx.projects
  const r = ctx.projectsRegistry ?? ctx.projectRegistry ?? null
  if (r !== null && r !== undefined) {
    if (Array.isArray(r)) return r
    if (Array.isArray(r.projects)) return r.projects
  }
  const reg = ctx.registry
  if (reg === null) return []
  if (reg && Array.isArray(reg.projects)) return reg.projects
  if (reg && isPlainObject(reg.registry) && Array.isArray(reg.registry.projects)) return reg.registry.projects
  const rr = readRegistry()
  return rr.ok ? rr.registry.projects : []
}

/**
 * basis 对账（只读；P3 §0.1/§1.4 口径）：
 *   - basis 缺失 → W_BASIS_MISSING；损坏 → E_BASIS_*（ok:false）；
 *   - `W_BASIS_STALE`：当前概念引用里记录的 version（theory ID 内嵌 digest；legacy ref 记当前 digest）不在 basis；
 *   - `W_THEORY_VERSION_STALE`：basis.theory 的 pin 与当前包 digest 不一致（不自动改旧 pin）；
 *   - `W_CASE_FILE_DRIFT` / `W_FROZEN_DRIFT`：basis.cases 的 pin 与当前文件/快照不一致；
 *   - `W_PROJECT_UNREGISTERED`：influences/refs/implements 的 project 目标或 derived_from 未注册。
 *
 * ctx：{ libraryDir, registry (cases.json), projectsRegistry / projects / projects:null, digestOf / digests, webDir }
 * 返回 { ok, present, basis, project_id, updated_at, counts:{theory,cases}, stale:{theory:[],cases:[]}, issues, notes }
 */
export function checkBasis(root, ctx = {}) {
  const lib = ctx.libraryDir ?? ctx.lib ?? ''
  const libAbs = lib ? path.resolve(String(lib)) : ''
  const read = readBasis(root, { webDir: ctx.webDir ?? 'cobweb' })
  const notes = []
  if (!read.present || !read.basis) {
    return {
      ok: read.ok,
      present: read.present,
      basis: null,
      project_id: null,
      updated_at: null,
      counts: { theory: 0, cases: 0 },
      stale: { theory: [], cases: [] },
      issues: read.issues,
      notes,
    }
  }
  const basis = read.basis
  const issues = []
  const stale = { theory: [], cases: [] }
  const getDigest = resolveDigestFn(libAbs, { digestOf: ctx.digestOf, digests: ctx.digests })
  const digestFor = (pack) => {
    if (ctx.digests) {
      const v = ctx.digests instanceof Map ? (ctx.digests.get(pack) ?? ctx.digests.get(path.join(libAbs, 'packs', pack))) : (ctx.digests[pack] ?? ctx.digests[path.join(libAbs, 'packs', pack)])
      if (v !== undefined) return v
    }
    return getDigest(pack)
  }

  // 1) 引用（按记录版本）是否都在 basis
  const needs = scanBasisNeeds(root, { libraryDir: libAbs, webDir: ctx.webDir ?? 'cobweb', digests: ctx.digests ?? null, digestOf: ctx.digestOf ?? null })
  const basisTheoryKeys = new Set(basis.basis.theory.map((t) => `${t.pack}@${t.digest}`))
  const basisTheoryPacks = new Set(basis.basis.theory.map((t) => t.pack))
  const basisCaseIds = new Set(basis.basis.cases.map((c) => c.case_id))
  const basisLegacyRefs = new Set(basis.basis.cases.map((c) => c.legacy_ref).filter(Boolean))
  for (const t of needs.theory) {
    const key = `${t.pack}@${t.digest}`
    // 按引用里记录的版本对账：
    //   - theory ID 内嵌 digest → 必须精确在 basis（旧 pin 保留即算在）；
    //   - legacy 路径不记录版本 → 只要该包在 basis 有任一 pin 即算在；包更新只报 W_THEORY_VERSION_STALE（P3 §0.1）。
    const covered = t.fromLegacy ? basisTheoryPacks.has(t.pack) : basisTheoryKeys.has(key)
    if (!covered) {
      issues.push(W('W_BASIS_STALE', `依据不在 basis：${key}（来自 ${t.via}，写时自动补；旧 pin 不自动删）`, `cobweb/${t.via}`))
      stale.theory.push({ pack: t.pack, digest: t.digest, via: t.via, reason: 'missing' })
    }
  }
  for (const c of needs.cases) {
    const covered = basisCaseIds.has(c.case_id) || (c.legacy_ref && basisLegacyRefs.has(c.legacy_ref))
    if (!covered) {
      issues.push(W('W_BASIS_STALE', `依据不在 basis：${c.legacy_ref ?? `case:${c.case_id}`}（来自 ${c.via}，写时自动补）`, `cobweb/${c.via}`))
      stale.cases.push({ case_id: c.case_id, legacy_ref: c.legacy_ref ?? null, via: c.via, reason: 'missing' })
    }
  }

  // 2) 理论 pin 与当前包 digest
  for (const t of basis.basis.theory) {
    const cur = digestFor(t.pack)
    if (cur && cur !== t.digest) {
      issues.push(
        W(
          'W_THEORY_VERSION_STALE',
          `依据包版本已变（旧决定保留当时版本）：${t.pack} pin ${String(t.digest).slice(0, 19)}…，当前 ${String(cur).slice(0, 19)}…；不自动改旧 pin`,
          BASIS_FILE,
        ),
      )
      stale.theory.push({ pack: t.pack, digest: t.digest, current_digest: cur, reason: 'stale' })
    }
  }

  // 3) 案例 pin 漂移（库在时才算；缺库只 WARN 由引用解析负责）。纯案例库没有 packs/，只要 cases/ 在也算。
  if (libAbs && (fs.existsSync(path.join(libAbs, 'packs')) || fs.existsSync(path.join(libAbs, 'cases')))) {
    let discovered = []
    try {
      discovered = discoverCases({ libraryDir: libAbs, registry: ctx.registry, annotations: ctx.annotations, scanMisplaced: false }).cases
    } catch {
      discovered = []
    }
    const byId = new Map(discovered.map((c) => [c.case_id, c]))
    for (const c of basis.basis.cases) {
      if (c.legacy_ref) {
        const pr = parseLegacyRef(c.legacy_ref)
        if (!pr) continue
        const file = path.join(libAbs, 'packs', ...c.legacy_ref.split('/'))
        const cur = caseFileSha256(file)
        if (!cur) {
          issues.push(W('W_CASE_FILE_DRIFT', `旧案例文件不存在：${c.legacy_ref}（basis pin 保留；不自动修）`, BASIS_FILE))
          stale.cases.push({ case_id: c.case_id, legacy_ref: c.legacy_ref, reason: 'file_drift' })
        } else if (c.file_sha256 && cur !== c.file_sha256) {
          issues.push(
            W(
              'W_CASE_FILE_DRIFT',
              `旧案例文件已变：${c.legacy_ref}（pin ${String(c.file_sha256).slice(0, 19)}…，当前 ${String(cur).slice(0, 19)}…；不自动修）`,
              BASIS_FILE,
            ),
          )
          stale.cases.push({ case_id: c.case_id, legacy_ref: c.legacy_ref, current_digest: cur, reason: 'file_drift' })
        }
      }
      if (c.fingerprint) {
        const rec = byId.get(c.case_id)
        if (rec) {
          const cur = snapshotFingerprint(rec.dir)
          if (cur && cur !== c.fingerprint) {
            issues.push(
              W(
                'W_FROZEN_DRIFT',
                `新式案例快照已变：case:${c.case_id}（pin ${String(c.fingerprint).slice(0, 19)}…，当前 ${String(cur).slice(0, 19)}…；不自动修）`,
                BASIS_FILE,
              ),
            )
            stale.cases.push({ case_id: c.case_id, current_digest: cur, reason: 'snapshot_drift' })
          }
        }
      }
    }
  }

  // 4) 项目目标 / derived_from 未注册
  const registered = new Set((projectsListFor(ctx) ?? []).filter(isPlainObject).map((p) => p.project_id))
  for (const p of needs.projects) {
    if (!registered.has(p.project_id)) {
      issues.push(W('W_PROJECT_UNREGISTERED', `项目目标未注册：project:${p.project_id}（来自 ${p.via}；不影响已写内容）`, `cobweb/${p.via}`))
    }
  }
  if (basis.derived_from && isPlainObject(basis.derived_from)) {
    const r = parseRef(basis.derived_from.project)
    if (r.ok && r.kind === 'project' && !registered.has(r.project_id)) {
      issues.push(W('W_PROJECT_UNREGISTERED', `derived_from 的父项目未注册：${basis.derived_from.project}`, BASIS_FILE))
    }
  }

  return {
    ok: !issues.some((i) => i.level === 'FAIL'),
    present: true,
    basis,
    project_id: basis.project_id,
    updated_at: basis.updated_at,
    counts: { theory: basis.basis.theory.length, cases: basis.basis.cases.length },
    stale,
    issues,
    notes,
  }
}
