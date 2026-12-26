// 案例冻结/注册（P2 §1.6 的最小实现）：
//   freeze：把一个项目/文件夹 + 一份 case.md 草稿复制成只读的 OKF 案例包（<lib>/cases/<id>/）。
//   add：把一个库外的新式案例目录登记进用户级 cases.json（不复制、不改外部目录）。
//
// 这里只做“把来源与证据收拢成可核对快照”的机械动作：不总结、不推断、不改正文语义。
// 校验失败零落盘；freeze 先在同目录 .tmp-* 组装，校验通过后再 rename。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

import { withBundleLock } from '../lock.js'
import { serializeFrontmatter, encodePath } from '../bundle.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'
import { parseCase, validateCase } from '../blueprint/schema.js'
import { validateAnchors } from './anchors.js'
import { buildCaseId, isNewCaseId, snapshotFingerprint } from './ids.js'
import { discoverCases, loadCase } from './cases.js'
import { readBasis } from './basis.js'
import { producerOf } from './web.js'
import { readCasesRegistry, writeCasesRegistry, stateDir } from './state.js'

function fail(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  Object.assign(e, extra)
  return e
}

function isMap(v) {
  return v && typeof v === 'object' && !Array.isArray(v)
}

function isRemote(v) {
  return /^[a-z][a-z0-9+.-]*:/i.test(String(v ?? '')) || String(v ?? '').startsWith('//')
}

function inside(child, parent) {
  const rel = path.relative(path.resolve(parent), path.resolve(child))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function safeRel(value, label = '路径') {
  const raw = String(value ?? '').trim()
  if (!raw) throw fail('E_CASE_SOURCE', `${label}为空`)
  if (path.isAbsolute(raw)) throw fail('E_CASE_SOURCE', `${label}不能是绝对路径（不把本机路径写进案例）：${raw}`)
  const norm = path.posix.normalize(raw.replaceAll('\\', '/')).replace(/^\.\//, '')
  if (norm === '.' || norm.startsWith('../') || norm === '..' || norm.includes('/../')) {
    throw fail('E_CASE_SOURCE', `${label}越出源目录：${raw}`)
  }
  return norm
}

function splitAt(at) {
  const s = String(at ?? '')
  const i = s.indexOf('#')
  return i < 0 ? { rel: s, frag: '' } : { rel: s.slice(0, i), frag: s.slice(i) }
}

function destRelOf(rel, { hasFrontmatter = false, text = '' } = {}) {
  const inAssets = rel.startsWith('assets/src/')
  let dest = inAssets ? rel : `assets/src/${rel}`
  // lintDir 会把带 frontmatter / 名为 index.md|log.md 的 .md 当概念/索引；冻结时改名，锚点与来源跟着改。
  if (dest.endsWith('.md')) {
    const base = path.posix.basename(dest)
    const fm = hasFrontmatter || text.includes('---') || base === 'index.md' || base === 'log.md'
    if (fm) dest = `${dest}.txt`
  }
  return dest
}

function walkFiles(root, rel = '') {
  const abs = rel ? path.join(root, rel) : root
  const out = []
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name.startsWith('.dsh-')) continue
    const r = rel ? `${rel}/${ent.name}` : ent.name
    const a = path.join(root, r)
    if (ent.isSymbolicLink()) throw fail('E_CASE_SOURCE', `不接受符号链接：${r}`)
    if (ent.isDirectory()) out.push(...walkFiles(root, r))
    else if (ent.isFile()) out.push(r)
  }
  return out
}

function readRelText(abs) {
  try {
    return fs.readFileSync(abs, 'utf8')
  } catch {
    return ''
  }
}

function makeIndex({ title, description, caseId }) {
  const front = serializeFrontmatter({ okf_version: '0.3', title, description, case_id: caseId })
  const body = `\n# 概念\n\n* [${title}](${encodePath('case.md')}) - ${description}\n`
  return front + body
}

function collisionIds(libraryDir) {
  const disc = discoverCases({ libraryDir })
  const ids = new Set(disc.cases.map((c) => c.case_id))
  try {
    const reg = readCasesRegistry()
    for (const c of reg.registry?.cases ?? []) if (c.case_id) ids.add(c.case_id)
  } catch {
    // registry 坏了不影响 freeze 的库内冲突检查；写 registry 的 add 会单独报错
  }
  return ids
}

/**
 * 冻结一个项目/文件夹为只读案例。
 * @param {object} opts
 * @param {string} opts.sourceRoot 项目根或普通文件夹
 * @param {string} [opts.draftPath] 草稿 case.md（默认 <sourceRoot>/case.md）
 * @param {string} opts.libraryDir 本地库根
 * @param {string} [opts.id] 指定 c-xxxxxxxxxx；不给则随机
 * @param {boolean} [opts.linked] 只登记链接、不复制文件（锚点只能是 URL）
 * @param {string} [opts.sourceUrl] --linked 时可作为 snapshot.source
 * @param {string[]} [opts.includes] 额外复制进 assets/src 的源内路径（文件或目录）
 * @param {number} [opts.now] 毫秒时间戳
 * @param {string} [opts.pluginVersion] 生成者版本
 */
export async function freezeCase({
  sourceRoot,
  draftPath = '',
  libraryDir,
  id = '',
  linked = false,
  sourceUrl = '',
  includes = [],
  now = Date.now(),
  pluginVersion = '',
  lockRoot,
  lockTtlMs,
} = {}) {
  const source = path.resolve(String(sourceRoot ?? ''))
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) throw fail('E_CASE_SOURCE', `source 不是存在的目录：${sourceRoot}`)
  const lib = path.resolve(String(libraryDir ?? ''))
  const casesRoot = path.join(lib, 'cases')
  const draftAbs = path.resolve(source, draftPath || 'case.md')
  if (!fs.existsSync(draftAbs) || !fs.statSync(draftAbs).isFile()) throw fail('E_CASE_SOURCE', `找不到草稿：${draftPath || 'case.md'}`)
  if (!inside(draftAbs, source) && draftPath) {
    // 允许草稿在源外（如 /tmp 的草稿），但锚点仍以 source 为基准；不放宽锚点越界。
  }

  const raw = fs.readFileSync(draftAbs, 'utf8')
  const { frontmatter, body, hasFrontmatter } = splitDocument(raw)
  if (!hasFrontmatter) throw fail('E_CASE_INCOMPLETE', '草稿缺少 frontmatter')
  let draft
  try {
    draft = parseYaml(frontmatter)
  } catch (e) {
    throw fail('E_CASE_INCOMPLETE', `草稿 frontmatter 无法解析：${e?.message ?? e}`)
  }
  if (!isMap(draft)) throw fail('E_CASE_INCOMPLETE', '草稿 frontmatter 不是映射')
  if (String(draft.type ?? '').trim() !== 'Case') throw fail('E_CASE_INCOMPLETE', '草稿 type 必须是 Case')
  if (!String(draft.title ?? '').trim()) throw fail('E_CASE_INCOMPLETE', '草稿缺少 title')
  if (!String(draft.description ?? '').trim()) throw fail('E_CASE_INCOMPLETE', '草稿缺少 description')
  if (!String(draft.family ?? '').trim()) throw fail('E_CASE_INCOMPLETE', '草稿缺少 family')

  const existing = collisionIds(lib)
  let caseId = String(id ?? '').trim()
  if (caseId) {
    if (!isNewCaseId(caseId)) throw fail('E_CASE_ID', `--id 必须是 c-<10hex>：${caseId}`)
    if (existing.has(caseId)) throw fail('E_CASE_EXISTS', `案例 ID 已存在：${caseId}`)
  } else {
    for (let i = 0; i < 20; i++) {
      const c = buildCaseId()
      if (!existing.has(c)) {
        caseId = c
        break
      }
    }
    if (!caseId) throw fail('E_CASE_EXISTS', '无法生成不冲突的案例 ID')
  }
  const dest = path.join(casesRoot, caseId)
  if (fs.existsSync(dest)) throw fail('E_CASE_EXISTS', `目标已存在：${dest}`)

  const sourceHasBasis = (() => {
    try {
      const b = readBasis(source)
      return b.ok && b.present && b.basis?.project_id ? b.basis : null
    } catch {
      return null
    }
  })()
  const projectId = sourceHasBasis?.project_id ?? ''
  const snapshotSource = projectId ? `project:${projectId}` : `local:${path.basename(source)}`
  const frozenAt = new Date(now).toISOString()
  const genBy = producerOf(pluginVersion || undefined)

  const copied = new Map() // original rel -> dest rel
  const renamed = {}
  const warnings = []

  // realpath 基准：既防路径越界，也防中间的符号链接把读取带出源目录。
  const realSource = (() => {
    try {
      return fs.realpathSync(source)
    } catch {
      return source
    }
  })()

  // 逐段 lstat：路径中间或末尾是符号链接都拒绝。
  // 不能用 statSync 再 isSymbolicLink —— stat 会跟链接，对符号链接永远返回 false。
  function statInside(relRaw, label) {
    const rel = safeRel(relRaw, label)
    const srcAbs = path.join(source, rel)
    if (!inside(srcAbs, source)) throw fail('E_CASE_SOURCE', `${label}越出源目录：${relRaw}`)
    let cur = source
    let st = null
    const segs = rel.split('/')
    for (let i = 0; i < segs.length; i++) {
      cur = path.join(cur, segs[i])
      try {
        st = fs.lstatSync(cur)
      } catch {
        throw fail('E_CASE_SOURCE', `${label}目标不存在：${relRaw}`)
      }
      if (st.isSymbolicLink()) throw fail('E_CASE_SOURCE', `不接受符号链接：${relRaw}`)
      if (i < segs.length - 1 && !st.isDirectory()) throw fail('E_CASE_SOURCE', `${label}路径中段不是目录：${relRaw}`)
    }
    let realTarget
    try {
      realTarget = fs.realpathSync(srcAbs)
    } catch {
      throw fail('E_CASE_SOURCE', `${label}目标不存在：${relRaw}`)
    }
    if (!inside(realTarget, realSource) && !inside(realTarget, source)) {
      throw fail('E_CASE_SOURCE', `${label}越出源目录：${relRaw}`)
    }
    return { rel, srcAbs, st }
  }

  function stageCopy(relRaw, label = '锚点/来源') {
    const { rel, srcAbs, st } = statInside(relRaw, label)
    if (st.isDirectory()) {
      for (const r of walkFiles(source, rel)) stageCopy(r, label)
      return
    }
    if (!st.isFile()) throw fail('E_CASE_SOURCE', `${label}不是普通文件：${relRaw}`)
    if (copied.has(rel)) return copied.get(rel)
    const text = rel.endsWith('.md') ? readRelText(srcAbs) : ''
    const destRel = destRelOf(rel, { hasFrontmatter: text.startsWith('---'), text })
    copied.set(rel, destRel)
    if (destRel !== rel) renamed[rel] = destRel
    return destRel
  }

  const draftAnchors = Array.isArray(draft.anchors) ? draft.anchors : []
  // 先按源基准校验锚点（只允许源内相对路径；linked 才允许 URL）
  const anchorIssues = validateAnchors(draftAnchors, source, {
    allowUrl: linked,
    allowImplements: false,
    strict: true,
    rel: 'case.md',
  })
  const anchorFails = anchorIssues.filter((i) => i.level === 'FAIL')
  if (anchorFails.length) throw fail('E_CASE_SOURCE', `草稿锚点不合法（${anchorFails[0].code}）：${anchorFails[0].message}`, { issues: anchorIssues })
  warnings.push(...anchorIssues.filter((i) => i.level !== 'FAIL'))

  if (linked) {
    if (includes.length) throw fail('E_CASE_SOURCE', '--linked 不复制文件，不能同时用 --include')
    const localAnchors = draftAnchors.filter((a) => !isRemote(a?.at))
    if (localAnchors.length) throw fail('E_CASE_SOURCE', '--linked 的锚点必须全部是 URL（本地锚点请用复制模式）')
    if (!String(draft.source?.kind ?? '').trim() || String(draft.source.kind).trim() === 'local') {
      throw fail('E_CASE_SOURCE', '--linked 需要草稿自带非 local 的 source（如 paper/oss/internal 等）；local 来源没有快照文件')
    }
  }

  const nextAnchors = []
  for (const a of draftAnchors) {
    if (!isMap(a)) continue
    const at = String(a.at ?? '')
    if (isRemote(at)) {
      nextAnchors.push({ ...a })
      continue
    }
    const { rel, frag } = splitAt(at)
    const destRel = stageCopy(rel, '锚点')
    nextAnchors.push({ ...a, at: `${destRel}${frag}`, from: a.from ?? at })
  }
  for (const inc of includes ?? []) stageCopy(inc, '--include')

  const nextSources = []
  for (const s of Array.isArray(draft.sources) ? draft.sources : []) {
    if (!isMap(s)) {
      nextSources.push(s)
      continue
    }
    const res = String(s.resource ?? '').trim()
    if (!res) {
      nextSources.push({ ...s })
      continue
    }
    if (isRemote(res)) {
      nextSources.push({ ...s })
      continue
    }
    if (path.isAbsolute(res)) throw fail('E_CASE_SOURCE', `sources.resource 不能是绝对路径：${res}`)
    const destRel = stageCopy(res.split('#')[0], 'sources')
    const frag = res.includes('#') ? `#${res.split('#').slice(1).join('#')}` : ''
    nextSources.push({ ...s, resource: `${destRel}${frag}` })
  }

  // 复制集为空：copied 必须至少有一个快照文件；linked 不需要。
  if (!linked && copied.size === 0) throw fail('E_SNAPSHOT_EMPTY', '没有可复制的快照文件：草稿里没有本地锚点/sources，也没有 --include')

  const caseSource = (() => {
    const s = isMap(draft.source) ? { ...draft.source } : {}
    if (String(s.kind ?? '').trim() && String(s.kind).trim() !== 'local') return s
    return { ...s, kind: 'local', resource: String(s.resource ?? '').trim() || snapshotSource, verifiability: s.verifiability ?? 'none' }
  })()

  const meta = {
    ...draft,
    type: 'Case',
    case_id: caseId,
    status: 'draft',
    generated: { by: genBy, at: frozenAt },
    source: caseSource,
    snapshot: {
      kind: linked && sourceUrl ? 'link' : projectId ? 'project' : 'folder',
      source: linked && sourceUrl ? String(sourceUrl) : snapshotSource,
      frozen_at: frozenAt,
      verifiability: linked ? 'linked' : 'copied',
    },
    anchors: nextAnchors,
    sources: nextSources,
    decisions: Array.isArray(draft.decisions) ? draft.decisions : [],
  }
  delete meta.verified
  if (!linked) meta.snapshot.fingerprint = null // 组装后回填；不先写假值

  fs.mkdirSync(casesRoot, { recursive: true })
  const tmp = path.join(casesRoot, `.tmp-${caseId}-${process.pid}-${crypto.randomBytes(3).toString('hex')}`)
  const lockOpts = {}
  if (lockRoot) lockOpts.lockRoot = lockRoot
  if (lockTtlMs) lockOpts.ttlMs = lockTtlMs
  try {
    await withBundleLock(casesRoot, async () => {
      if (fs.existsSync(dest)) throw fail('E_CASE_EXISTS', `目标已存在：${dest}`)
      fs.mkdirSync(tmp, { recursive: true })
      for (const [rel, destRel] of copied) {
        const to = path.join(tmp, destRel)
        fs.mkdirSync(path.dirname(to), { recursive: true })
        fs.copyFileSync(path.join(source, rel), to)
      }
      // copied 快照指纹：对 assets/src/** 现算
      let fingerprint = null
      if (!linked) {
        fingerprint = snapshotFingerprint(tmp)
        meta.snapshot.fingerprint = fingerprint
      }
      let md = serializeFrontmatter(meta)
      const bodyText = body.startsWith('\n') ? body : `\n${body}`
      md += bodyText
      fs.writeFileSync(path.join(tmp, 'case.md'), md, 'utf8')
      fs.writeFileSync(path.join(tmp, 'index.md'), makeIndex({ title: meta.title, description: meta.description, caseId }), 'utf8')

      // 校验：case 结构 + 锚点（以组装后的案例根为基准）+ 新式要求。
      const parsed = parseCase(md, 'case.md')
      const issues = validateCase(parsed, 'case.md', { strict: true })
      const finalAnchorIssues = validateAnchors(meta.anchors, tmp, { allowUrl: linked, allowImplements: false, strict: true, rel: 'case.md' })
      issues.push(...finalAnchorIssues.filter((i) => i.level === 'FAIL'))
      const fails = issues.filter((i) => i.level === 'FAIL')
      if (fails.length) {
        const e = fail('E_CASE_INCOMPLETE', `冻结校验失败（${fails[0].code}）：${fails[0].message}`, { issues })
        throw e
      }
      fs.renameSync(tmp, dest)
      return dest
    }, lockOpts)
  } catch (e) {
    try {
      fs.rmSync(tmp, { recursive: true, force: true })
    } catch {
      // best effort
    }
    if (e?.code === 'E_CASE_EXISTS' || e?.code === 'E_CASE_INCOMPLETE' || e?.code === 'E_SNAPSHOT_EMPTY' || e?.code === 'E_LOCKED' || e?.code === 'E_CASE_SOURCE') throw e
    if (e?.code === 'E_LOCKED') throw e
    const wrapped = fail(e?.code || 'E_CASE_SOURCE', String(e?.message ?? e))
    throw wrapped
  }

  // 读回：确认 loadCase 能加载、0 FAIL（loadCase 会做索引/锚点/来源等检查）。
  const lc = loadCase(`case:${caseId}`, { libraryDir: lib, includeInferred: false })
  if (!lc.found || lc.issues?.some((i) => i.level === 'FAIL')) {
    try {
      fs.rmSync(dest, { recursive: true, force: true })
    } catch {
      // best effort
    }
    throw fail('E_CASE_INCOMPLETE', `冻结后 loadCase 校验失败：${lc.issues?.find((i) => i.level === 'FAIL')?.message ?? '无法加载'}`, { issues: lc.issues })
  }
  for (const i of lc.issues ?? []) if (i.level !== 'FAIL') warnings.push(i)

  return {
    ok: true,
    case_id: caseId,
    target: dest,
    snapshot: { ...meta.snapshot, fingerprint: meta.snapshot.fingerprint ?? null },
    copied: [...copied.values()],
    renamed,
    anchors: meta.anchors,
    sources: meta.sources,
    warnings,
  }
}

/**
 * 登记一个库外新式案例（只写用户级 cases.json；不复制、不改外部目录）。
 */
export async function addCase({ dir, caseFile = 'case.md', libraryDir, now = Date.now(), lockRoot, lockTtlMs } = {}) {
  const root = path.resolve(String(dir ?? ''))
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw fail('E_CASE_SOURCE', `不是存在的目录：${dir}`)
  const file = path.resolve(root, caseFile || 'case.md')
  if (!inside(file, root)) throw fail('E_CASE_SOURCE', `案例文件越出目录：${caseFile}`)
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw fail('E_CASE_SOURCE', `找不到案例文件：${caseFile}`)
  const text = fs.readFileSync(file, 'utf8')
  const parsed = parseCase(text, file)
  const draft = parsed.doc
  if (!isMap(draft) || draft.snapshot == null) throw fail('E_CASE_NOT_NEW', 'add 只登记新式案例（必须有 snapshot + case_id）；旧式案例由库扫描发现')
  if (!isNewCaseId(String(draft.case_id ?? '').trim())) throw fail('E_CASE_ID', `case_id 非法：${draft.case_id}`)
  const issues = validateCase(parsed, file, { strict: true })
  // 锚点以案例根为基准；外部案例不复制，锚点目标应在其目录内（URL 仅 linked 允许）。
  const isLinked = String(draft.snapshot?.verifiability ?? '') === 'linked'
  const anchorIssues = validateAnchors(Array.isArray(draft.anchors) ? draft.anchors : [], root, {
    allowUrl: isLinked,
    allowImplements: false,
    strict: true,
    rel: 'case.md',
  })
  issues.push(...anchorIssues)
  const fails = issues.filter((i) => i.level === 'FAIL')
  if (fails.length) {
    if (fails.some((i) => /E_CASE_ID|E_SNAPSHOT|E_CASE_INCOMPLETE/.test(i.code))) throw fail('E_CASE_INCOMPLETE', `案例校验失败（${fails[0].code}）：${fails[0].message}`, { issues })
    throw fail('E_CASE_INCOMPLETE', `案例校验失败（${fails[0].code}）：${fails[0].message}`, { issues })
  }
  const caseId = String(draft.case_id).trim()
  const lib = path.resolve(String(libraryDir ?? ''))
  // 库内/旧案例冲突：同 ID 已在内库或旧案例 → E_CASE_EXISTS；同 ID 同 root 幂等。
  const disc = discoverCases({ libraryDir: lib })
  for (const c of disc.cases) {
    if (c.case_id !== caseId) continue
    const existingRoot = c.root ?? (c.source === 'in-lib' ? path.join(lib, 'cases', caseId) : null)
    if (c.source === 'legacy') throw fail('E_CASE_EXISTS', `案例 ID 与旧案例冲突：${caseId}`)
    if (existingRoot && path.resolve(existingRoot) === root) return { ok: true, case_id: caseId, root, registered: false }
    if (c.source === 'in-lib') throw fail('E_CASE_EXISTS', `案例 ID 已存在于 <lib>/cases：${caseId}`)
  }
  const lockOpts = {}
  if (lockRoot) lockOpts.lockRoot = lockRoot
  if (lockTtlMs) lockOpts.ttlMs = lockTtlMs
  fs.mkdirSync(stateDir(), { recursive: true })
  return withBundleLock(stateDir(), async () => {
    const reg = readCasesRegistry()
    if (!reg.ok) throw fail('E_CASE_REGISTRY', 'cases.json 损坏：先修复/备份，不会覆盖旧文件', { issues: reg.issues })
    const rows = Array.isArray(reg.registry.cases) ? reg.registry.cases.slice() : []
    const hit = rows.find((c) => c.case_id === caseId)
    if (hit) {
      if (hit.root && path.resolve(hit.root) === root) return { ok: true, case_id: caseId, root, registered: false }
      throw fail('E_CASE_EXISTS', `案例 ID 已登记在另一个目录：${hit.root}`)
    }
    rows.push({ case_id: caseId, root, legacy_ref: null, title: String(draft.title ?? '').trim(), registered_at: new Date(now).toISOString() })
    writeCasesRegistry({ schema: 'dsh-cobweb/cases@1', cases: rows })
    return { ok: true, case_id: caseId, root, registered: true }
  }, lockOpts)
}
