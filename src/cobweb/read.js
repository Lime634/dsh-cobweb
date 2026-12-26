// 读侧核心（P4 §2.2）：showNode / readAnchorSlice / queryEvidenceEdges。
//
// 只读：不写 activity/overlay/basis（activity 由工具 handler 记）；案例/理论只读，不返整篇正文。
// 复用 I1 的 loader：cases.loadCase / discoverCases、projects.queryInfluences、anchors.inspectAt。
// 切片基准（P1 §1.3）：项目概念锚点 = 项目根；新式案例 = 案例根；旧案例 sidecar = 所在包目录；URL 只存不抓。

import fs from 'node:fs'
import path from 'node:path'

import {
  isPlainObject,
  parseRef,
  parseLegacyRef,
  isCobwebRel,
  isCaseId,
  isPackName,
  packDigest,
  buildTheoryId,
  projectStateVersion,
  legacyCaseId,
} from './ids.js'
import { inspectAt, inspectAnchor, resolveAnchorRef } from './anchors.js'
import { trustOf, discoverCases, loadCase, packMetaOf } from './cases.js'
import { readBasis } from './basis.js'
import { queryInfluences, resolveProject } from './projects.js'
import { overlayFor } from './overlay.js'
import { tierOf } from '../bundle.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'
import { resolveWebDir, findProjectRoot } from './root.js'

const MAX_EDGES = 12
const DEFAULT_MAX_CHARS = 2000
const MIN_MAX_CHARS = 200
const MAX_MAX_CHARS = 8000

function readError(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = [{ level: 'FAIL', code, path: extra.path ?? '', message }]
  Object.assign(e, extra)
  return e
}

const asString = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0

function withinRoot(web, rel) {
  const n = String(rel ?? '').replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (!n || n.split('/').some((s) => s === '..' || s.startsWith('.'))) return null
  const abs = path.resolve(web, n)
  const relCheck = path.relative(path.resolve(web), abs)
  if (relCheck === '' || relCheck.startsWith('..') || path.isAbsolute(relCheck)) return null
  return { rel: n, abs }
}

function readMetaFile(abs) {
  try {
    const { frontmatter, body, hasFrontmatter } = splitDocument(fs.readFileSync(abs, 'utf8'))
    if (!hasFrontmatter) return null
    const meta = parseYaml(frontmatter)
    return isPlainObject(meta) ? { meta, body } : null
  } catch {
    return null
  }
}

// 把请求的 ref 归一化成节点/锚点；支持 find 的 read 兜底（P4 §2.2）。
function normalizeRef(rawRef, { root, webDir, libraryDir, rctx }) {
  const raw = asString(rawRef).trim()
  if (!raw) throw readError('E_NODE_ID', 'ref 不能为空')
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) || /^(?:doi|arxiv|urn):/i.test(raw)) {
    throw readError('E_NODE_ID', `show 不接受 URL；网页/论文请用 refs 引用，不要当节点打开：${raw}`)
  }
  // read 兜底：project 的 read 形如 cobweb/<rel>（可带 #aN 锚点）。
  if (raw === 'cobweb' || raw.startsWith('cobweb/')) {
    const hash = raw.indexOf('#')
    const pathPart = hash < 0 ? raw : raw.slice(0, hash)
    const frag = hash < 0 ? '' : raw.slice(hash + 1)
    const rel = pathPart === 'cobweb' ? '' : pathPart.slice('cobweb/'.length)
    if (rel && !isCobwebRel(rel)) throw readError('E_NODE_ID', `cobweb 内路径非法：${rel}`)
    if (frag && (!rel || !/^a[1-9]\d*$/.test(frag))) throw readError('E_NODE_ID', `cobweb/ 路径只支持 #aN 锚点：'#${frag}'`)
    const rootAbs = root ? path.resolve(String(root)) : null
    if (!rootAbs) throw readError('E_NODE_ID', `ref 是 cobweb/ 路径时需要 root：${raw}`)
    if (!rel) return { legacy: true, kind: 'project', project_id: null, root: rootAbs, rel: null }
    const rb = readBasis(rootAbs, { webDir })
    const pid = rb.ok && rb.present && rb.basis ? rb.basis.project_id : null
    const ref = pid ? `project:${pid}/${rel}${frag ? `#${frag}` : ''}` : null
    if (!pid) return { legacy: true, kind: 'project', project_id: null, root: rootAbs, rel, anchor: frag || null }
    return { ref, parsed: parseRef(ref), root: rootAbs }
  }
  // 新式案例 read：cases/<id>/case.md
  const inLib = /^cases\/(c-[0-9a-f]{10})\/case\.md$/.exec(raw)
  if (inLib) return { ref: `case:${inLib[1]}`, parsed: parseRef(`case:${inLib[1]}`) }
  // 旧案例/理论 read：<pack>/<rel>
  const legacy = parseLegacyRef(raw)
  if (legacy && !raw.startsWith('theory:') && !raw.startsWith('case:') && !raw.startsWith('project:')) {
    if (legacy.rel.startsWith('cases/')) {
      const libAbs = libraryDir ? path.resolve(libraryDir) : ''
      let cid = null
      // 纯案例库没有 packs/：案例发现只要 packs/ 或 cases/ 任一存在即可。
      if (libAbs && (fs.existsSync(path.join(libAbs, 'packs')) || fs.existsSync(path.join(libAbs, 'cases')))) {
        try {
          const disc = discoverCases({ libraryDir: libAbs, casesRegistry: rctx?.casesRegistry, annotations: rctx?.annotations, scanMisplaced: false })
          const hit = disc.cases.find((c) => c.legacy_ref === raw)
          if (hit) cid = hit.case_id
        } catch {
          /* 找不到就按 10 位推导 ID */
        }
      }
      cid = cid ?? legacyCaseId(legacy.pack, legacy.rel)
      return { ref: `case:${cid}`, parsed: parseRef(`case:${cid}`) }
    }
    if (legacy.rel.startsWith('blueprints/')) {
      throw readError('E_NODE_ID', `蓝图不是可打开节点（只读保留，不进图/检索）：${raw}`)
    }
    // 理论 read：<pack>/<rel>；包不在本机时无法定 digest → resolved:false + WARN。
    const libAbs = libraryDir ? path.resolve(libraryDir) : ''
    const packDir = libAbs ? path.join(libAbs, 'packs', legacy.pack) : ''
    let digest = null
    if (packDir && fs.existsSync(path.join(packDir, 'index.md'))) {
      try {
        digest = packDigest(packDir)
      } catch {
        digest = null
      }
    }
    if (!digest) {
      return { legacy: true, kind: 'theory', pack: legacy.pack, rel: legacy.rel, digest: null }
    }
    return { ref: buildTheoryId(legacy.pack, digest, legacy.rel), parsed: parseRef(buildTheoryId(legacy.pack, digest, legacy.rel)) }
  }
  const parsed = parseRef(raw)
  if (!parsed.ok) throw readError('E_NODE_ID', parsed.message)
  if (parsed.type === 'url' || parsed.type === 'legacy') throw readError('E_NODE_ID', `ref 不是合法节点/锚点：${raw}`)
  return { ref: raw, parsed }
}

function resolveProjectRoot({ root, webDir, libraryDir }) {
  if (root) {
    const abs = path.resolve(String(root))
    try {
      if (fs.statSync(abs).isDirectory()) return abs
    } catch {
      /* fallthrough */
    }
  }
  try {
    return findProjectRoot(process.cwd(), webDir)
  } catch {
    return null
  }
}

function projectRootForPid(pid, { root, webDir }) {
  if (root) {
    const rb = readBasis(root, { webDir })
    if (rb.ok && rb.present && rb.basis?.project_id === pid) return path.resolve(String(root))
  }
  try {
    const res = resolveProject({ explicit: pid, cwd: root ?? null })
    if (res.project?.root) return path.resolve(res.project.root)
  } catch {
    /* ignore */
  }
  return null
}

// 解析 project:<pid> 的 root：显式 root 必须 basis.project_id 匹配该 pid，否则去 registry/bindings 找；
// 找不到 → E_NOT_FOUND（不拿一个不匹配的 root 冒充该 pid）。
function requireProjectRoot(pid, { root, webDir, label }) {
  if (!pid) {
    if (!root) throw readError('E_NOT_FOUND', `找不到项目根（先 /cobweb project use 或传 root）`, { path: label })
    return path.resolve(String(root))
  }
  const found = projectRootForPid(pid, { root, webDir })
  if (!found) throw readError('E_NOT_FOUND', `找不到项目 ${pid} 的可达 root（basis 不存在/不匹配，或未注册；先 /cobweb project use 或 /cobweb project init）`, { path: label })
  return found
}

function versionOfTheory(pack, digest, libraryDir) {
  const libAbs = libraryDir ? path.resolve(libraryDir) : ''
  const packDir = libAbs ? path.join(libAbs, 'packs', pack) : ''
  let current = null
  if (packDir && fs.existsSync(path.join(packDir, 'index.md'))) {
    try {
      current = packDigest(packDir)
    } catch {
      current = null
    }
  }
  const used = digest
  const state = !current ? 'missing' : current === used ? 'current' : 'stale'
  return { kind: 'theory', pack, value: used, digest_used: used, current_digest: current, state }
}

function versionOfCase(loaded) {
  return { kind: 'case', value: loaded.version ?? null, state: 'current' }
}

function versionOfProject(root, webDir) {
  const v = root ? projectStateVersion(root, { webDir }) : null
  return { kind: 'cobweb', value: v, state: v ? 'current' : 'missing' }
}

function sliceText(text, maxChars) {
  const raw = asString(text)
  const chars = [...raw]
  const total = chars.length
  if (total <= maxChars) return { text: raw, shown_chars: total, total_chars: total, truncated: false, max_chars: maxChars }
  const shown = chars.slice(0, maxChars).join('')
  return {
    text: `${shown}\n…（已截断：显示 ${maxChars}/${total} 字符；用 section 或 max_chars 取更多）`,
    shown_chars: maxChars,
    total_chars: total,
    truncated: true,
    max_chars: maxChars,
  }
}

function clampMaxChars(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_MAX_CHARS
  return Math.min(Math.max(Math.trunc(n), MIN_MAX_CHARS), MAX_MAX_CHARS)
}

// 标题切片：取该标题至下一个同级/更高级标题；找不到返回 null。
function headingSection(text, title) {
  const want = title.replace(/^#+\s*/, '').trim()
  if (!want) return null
  const lines = text.split(/\r?\n/)
  let start = -1
  let level = 0
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(lines[i])
    if (m && m[2].trim() === want) {
      start = i
      level = m[1].length
      break
    }
  }
  if (start < 0) return null
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    const m = /^\s{0,3}(#{1,6})\s+/.exec(lines[i])
    if (m && m[1].length <= level) {
      end = i
      break
    }
  }
  return lines.slice(start, end).join('\n')
}

// section → 截取文本；返回 { text, issue? }。issue 是 WARN（W_SECTION_NOT_FOUND）时回退整篇。
function applySection(text, section, { lineAllowed = true } = {}) {
  const sec = asString(section).trim()
  if (!sec) return { text, issue: null }
  if (!lineAllowed) return { text, error: 'E_ARGS' }
  const m = /^L(\d+)(?:-L(\d+))?$/.exec(sec)
  if (m) {
    const lines = text.split(/\r?\n/)
    const from = Number(m[1])
    const to = m[2] != null ? Number(m[2]) : from
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > lines.length) {
      return { text, error: 'E_ARGS', message: `section 行段越界：${sec}（文件共 ${lines.length} 行，1 ≤ a ≤ b ≤ 行数）` }
    }
    return { text: lines.slice(from - 1, to).join('\n'), issue: null }
  }
  const hit = headingSection(text, sec)
  if (hit == null) {
    return {
      text,
      issue: { level: 'WARN', code: 'W_SECTION_NOT_FOUND', path: '', message: `section 标题没找到：'${sec}'；已回退整篇` },
    }
  }
  return { text: hit, issue: null }
}

// 锚点切片（P4 §2.2）：新式=案例根；旧 sidecar=包目录；URL=只存不抓。
export function readAnchorSlice(anchor, { baseDir, allowUrl = false, maxChars = DEFAULT_MAX_CHARS } = {}) {
  const a = isPlainObject(anchor) ? anchor : {}
  const insp = inspectAt(a.at, baseDir, { allowUrl })
  const out = {
    anchor: { ref: a.ref ?? null, id: a.id ?? null, at: a.at ?? null, kind: a.kind ?? null, note: a.note ?? null, from: a.from ?? null },
    slice: null,
    source: null,
    target_found: insp.targetFound,
    fragment_found: insp.fragmentFound,
    resolved: false,
    line: insp.line ?? null,
    issues: [...insp.issues],
  }
  if (insp.isUrl) {
    out.source = { kind: 'url', url: insp.url }
    // URL 只存不抓：只有 allowUrl 才收；否则按 E_ANCHOR_TARGET 处理（resolved:false，slice:null）。
    out.resolved = Boolean(allowUrl)
    out.fragment_found = Boolean(allowUrl)
    return out
  }
  if (insp.targetFound) {
    out.source = { kind: 'file', path: insp.path, root: path.resolve(String(baseDir ?? '')) }
    const fatal = insp.issues.some((i) => i.level === 'FAIL')
    out.resolved = insp.ok && !fatal && insp.fragmentFound !== false
    // 目标缺失/行界越界（FAIL）→ slice:null；标题/符号找不到（WARN）→ 回退整文件切片。
    if (!fatal) {
      const raw = insp.fragmentFound === true && insp.rangeText != null ? insp.rangeText : insp.text ?? ''
      out.slice = sliceText(raw, clampMaxChars(maxChars))
    }
  }
  return out
}

// ── 证据边（只含声明边：influences / implements / superseded_by；不含 cites/related/推断） ──

function hitTarget(node, target, targetIsNode) {
  if (node === target) return true
  if (!targetIsNode) return false
  return node.startsWith(`${target}#`)
}

function pushEdge(edges, edge) {
  const key = `${edge.kind}|${edge.direction}|${edge.from}|${edge.to}`
  if (edges.some((e) => `${e.kind}|${e.direction}|${e.from}|${e.to}` === key)) return
  edges.push(edge)
}

function incomingInfluenceEdges({ target, targetIsNode, root, webDir, libraryDir, rctx }) {
  const edges = []
  // 项目侧（当前 root；不给 root 时扫 registry 里可达项目）。
  try {
    const q = queryInfluences({ target, root: root ?? undefined, libraryDir })
    for (const row of q.rows) {
      pushEdge(edges, {
        kind: 'informed_by',
        from: row.decision,
        to: row.node,
        ...(row.role ? { role: row.role } : {}),
        ...(row.effect ? { effect: row.effect } : {}),
        ...(row.evidence ? { evidence: row.evidence } : {}),
        ...(row.counterfactual ? { counterfactual: row.counterfactual } : {}),
        ...(row.version ? { version: row.version } : {}),
        direction: 'in',
        source: 'project',
      })
    }
  } catch {
    /* 项目侧读不到不影响 */
  }
  // 案例侧声明 influences（sidecar 推断不计）。
  const libAbs = libraryDir ? path.resolve(libraryDir) : ''
  // 案例侧 influences：纯案例库没有 packs/，只要 cases/ 存在就发现。
  if (libAbs && (fs.existsSync(path.join(libAbs, 'packs')) || fs.existsSync(path.join(libAbs, 'cases')))) {
    try {
      const disc = discoverCases({ libraryDir: libAbs, casesRegistry: rctx?.casesRegistry, annotations: rctx?.annotations, scanMisplaced: false })
      for (const rec of disc.cases) {
        const loaded = loadCase(rec, {
          libraryDir: libAbs,
          registry: rctx?.casesRegistry,
          discovered: disc,
          annotations: rctx?.annotations,
          includeInferred: false,
          validateAnchors: false,
        })
        if (!loaded.found || !loaded.case_id) continue
        for (const d of loaded.decisions ?? []) {
          const list = Array.isArray(d.declared?.influences) ? d.declared.influences : []
          for (const inf of list) {
            if (!isPlainObject(inf) || typeof inf.node !== 'string') continue
            if (!hitTarget(inf.node, target, targetIsNode)) continue
            pushEdge(edges, {
              kind: 'informed_by',
              from: `case:${loaded.case_id}#${d.id}`,
              to: inf.node,
              ...(inf.role ? { role: inf.role } : {}),
              ...(inf.effect ? { effect: inf.effect } : {}),
              ...(inf.evidence ? { evidence: inf.evidence } : {}),
              ...(inf.counterfactual ? { counterfactual: inf.counterfactual } : {}),
              ...(inf.version ? { version: inf.version } : {}),
              direction: 'in',
              source: 'case',
            })
          }
        }
      }
    } catch {
      /* 案例侧读不到不影响 */
    }
  }
  return edges
}

function outgoingInfluenceEdges(ref, influences, source) {
  const edges = []
  for (const inf of Array.isArray(influences) ? influences : []) {
    if (!isPlainObject(inf) || typeof inf.node !== 'string') continue
    pushEdge(edges, {
      kind: 'informed_by',
      from: ref,
      to: inf.node,
      ...(inf.role ? { role: inf.role } : {}),
      ...(inf.effect ? { effect: inf.effect } : {}),
      ...(inf.evidence ? { evidence: inf.evidence } : {}),
      ...(inf.counterfactual ? { counterfactual: inf.counterfactual } : {}),
      ...(inf.version ? { version: inf.version } : {}),
      direction: 'out',
      source,
    })
  }
  return edges
}

function truncateEdges(edges, limit = MAX_EDGES) {
  const out = edges.slice(0, limit)
  return { edges: out, edges_truncated: edges.length > limit }
}

function inferredFor(scope, refs) {
  const list = (Array.isArray(refs) ? refs : [refs]).filter((r) => typeof r === 'string' && r)
  if (!scope || !list.length) return []
  try {
    const { overlay } = overlayFor(scope)
    const touch = (r) => typeof r === 'string' && list.some((ref) => r === ref || r.startsWith(`${ref}#`) || ref.startsWith(`${r}#`))
    const edges = (overlay.edges ?? []).filter((e) => touch(e.from) || touch(e.to))
    const notes = (overlay.notes ?? []).filter((n) => touch(n.node))
    const pinned = (overlay.pinned ?? []).filter((r) => touch(r))
    if (!edges.length && !notes.length && !pinned.length) return []
    return [{ scope: { kind: scope.kind, id: scope.id }, edges, notes, pinned }]
  } catch {
    return []
  }
}

// 证据边查询（P4 §2.2；供 show 与 P5 复用）：返回 { edges, edges_truncated }。
export function queryEvidenceEdges({
  ref,
  root,
  webDir = 'cobweb',
  libraryDir = '',
  targetIsNode = true,
  outgoing = [],
  incoming = true,
  rctx = null,
} = {}) {
  const edges = []
  if (outgoing.length) {
    for (const e of outgoing) pushEdge(edges, e)
  }
  if (incoming) {
    for (const e of incomingInfluenceEdges({ target: ref, targetIsNode, root, webDir, libraryDir, rctx })) pushEdge(edges, e)
  }
  return truncateEdges(edges)
}

// ── 7 种 kind 的 show ─────────────────────────────────────────────────

function baseResult({ ref, kind, title, description, read, source, trust, version, content, fields, issues, warnings, notes, edges, edges_truncated, inferred, resolved }) {
  const allIssues = [...(issues ?? [])]
  const ok = !allIssues.some((i) => i.level === 'FAIL')
  return {
    ok,
    resolved: resolved !== false,
    ref: ref ?? null,
    kind,
    title: title ?? '',
    ...(description !== undefined ? { description } : {}),
    ...(read !== undefined ? { read } : {}),
    source: source ?? null,
    trust: trust ?? null,
    version: version ?? null,
    content: content ?? null,
    ...(fields !== undefined ? { fields } : {}),
    edges: edges ?? [],
    edges_truncated: Boolean(edges_truncated),
    inferred: inferred ?? [],
    issues: allIssues,
    warnings: allIssues.filter((i) => i.level === 'WARN'),
    notes: notes ?? [],
  }
}

function contextFor({ root, webDir, libraryDir }) {
  const libAbs = libraryDir ? path.resolve(libraryDir) : ''
  const cr = (() => {
    try {
      // 只读：不用 state 写；casesRegistry 由 discoverCases 自读。
      return undefined
    } catch {
      return undefined
    }
  })()
  return {
    libraryDir: libAbs,
    packDigest: libAbs ? (pack) => packDigest(path.join(libAbs, 'packs', pack)) : () => null,
    casesRegistry: cr,
    annotations: undefined,
  }
}

// 理论：旧 digest 显示当前正文 + note；缺包/缺 rel/类型错 → resolved:false + WARN（不抛）。
function showTheory({ pack, rel, digest }, ctx) {
  const { libraryDir, root, webDir, maxChars, section, includeInferred } = ctx
  const libAbs = libraryDir ? path.resolve(libraryDir) : ''
  const packDir = libAbs ? path.join(libAbs, 'packs', pack) : ''
  const version = versionOfTheory(pack, digest, libraryDir)
  const issues = []
  const notes = []
  const packExists = Boolean(packDir) && fs.existsSync(path.join(packDir, 'index.md'))
  let content = null
  let fields = undefined
  let title = ''
  let description = ''
  let source = { kind: 'theory', root: libAbs || null }
  let resolved = false
  let read = `${pack}/${rel}`
  if (!packExists) {
    issues.push({ level: 'WARN', code: 'W_THEORY_UNRESOLVED', path: read, message: `理论包未安装：${pack}（保留依据 ID，不崩）` })
  } else {
    const target = withinRoot(packDir, rel)
    const mf = target ? readMetaFile(target.abs) : null
    if (!target || !mf) {
      issues.push({ level: 'WARN', code: 'W_THEORY_UNRESOLVED', path: read, message: `包内路径不存在或读不出：${rel}` })
    } else {
      const type = asString(mf.meta.type).trim()
      if (!type || type === 'Case' || type === 'Blueprint') {
        issues.push({ level: 'WARN', code: 'W_THEORY_UNRESOLVED', path: read, message: `目标类型为 ${type || '空'}（理论节点不含 Case/Blueprint）：${rel}` })
      } else {
        resolved = true
        title = asString(mf.meta.title).trim() || rel
        description = asString(mf.meta.description).trim()
        source = { kind: 'file', path: read, root: libAbs }
        const sec = applySection(mf.body, section)
        if (sec.error) throw readError('E_ARGS', sec.message ?? 'section 非法')
        if (sec.issue) {
          sec.issue.path = read
          issues.push(sec.issue)
          notes.push(`section 标题未找到，已回退整篇：${section}`)
        }
        const slice = sliceText(sec.text, maxChars)
        content = { text: slice.text, slice }
        fields = {
          type,
          status: asString(mf.meta.status).trim() || null,
          prior: mf.meta.prior ?? null,
          sources: Array.isArray(mf.meta.sources) ? mf.meta.sources : [],
          generated: mf.meta.generated ?? null,
          verified: Array.isArray(mf.meta.verified) ? mf.meta.verified : [],
        }
        if (version.state === 'stale') {
          notes.push('依据包版本已变（旧决定保留当时版本）：显示当前包正文，digest 仍按引用里记录的旧版本')
        }
      }
    }
  }
  // 缺包时没有 digest（read 兜底 <pack>/<rel> 且包未安装）：不造 ID，ref:null、resolved:false + WARN。
  const ref = digest ? buildTheoryId(pack, digest, rel) : null
  const trust = resolved ? trustOf({ generated: fields?.generated, verified: fields?.verified }) : null
  const edges = ref ? queryEvidenceEdges({ ref, root, webDir, libraryDir, targetIsNode: true, rctx: ctx.rctx }) : { edges: [], edges_truncated: false }
  const inferred = includeInferred && ref ? inferredFor({ kind: 'theory', id: pack }, [ref]) : []
  return baseResult({
    ref,
    kind: 'theory',
    title,
    description,
    read,
    source,
    trust,
    version,
    content,
    fields,
    issues,
    notes,
    edges: edges.edges,
    edges_truncated: edges.edges_truncated,
    inferred,
    resolved,
  })
}

function showProject({ pid, root, webDir, libraryDir, includeInferred, ctx }) {
  const rootAbs = requireProjectRoot(pid, { root, webDir, label: `project:${pid}` })
  const web = resolveWebDir(rootAbs, webDir)
  const rb = readBasis(rootAbs, { webDir })
  const basis = rb.ok && rb.present ? rb.basis : null
  const counts = { concepts: 0, decisions: 0, anchors: 0 }
  const decisions = []
  if (fs.existsSync(web)) {
    let entries = []
    try {
      entries = fs.readdirSync(web, { withFileTypes: true })
    } catch {
      entries = []
    }
    const walk = (dir, base = '') => {
      for (const d of entries.length ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
        if (d.name.startsWith('.') || d.name === 'assets') continue
        const full = path.join(dir, d.name)
        const rel = base ? `${base}/${d.name}` : d.name
        if (d.isDirectory()) {
          walk(full, rel)
        } else if (d.name.endsWith('.md') && d.name !== 'index.md' && d.name !== 'log.md') {
          const mf = readMetaFile(full)
          if (!mf) continue
          counts.concepts++
          if (asString(mf.meta.type).trim() === 'Decision') {
            counts.decisions++
            decisions.push({
              ref: `project:${pid}/${rel}`,
              title: asString(mf.meta.title).trim(),
              question_key: mf.meta.question_key ?? null,
              choice: mf.meta.choice ?? null,
              has_outcome: mf.meta.outcome != null,
            })
          }
          counts.anchors += Array.isArray(mf.meta.anchors) ? mf.meta.anchors.length : 0
        }
      }
    }
    try {
      walk(web)
    } catch {
      /* 目录读不了按空 */
    }
  }
  const version = versionOfProject(rootAbs, webDir)
  const ref = `project:${pid}`
  return baseResult({
    ref,
    kind: 'project',
    title: basis?.name ?? path.basename(rootAbs),
    content: { basis, counts, decisions },
    read: undefined,
    source: { kind: 'project', path: path.relative(rootAbs, web).split(path.sep).join('/') || 'cobweb', root: rootAbs },
    trust: null,
    version,
    issues: rb.ok ? [] : rb.issues,
    edges: [],
    edges_truncated: false,
    inferred: includeInferred ? inferredFor({ kind: 'project', id: pid }, [ref]) : [],
    resolved: true,
  })
}

function showProjectConcept({ pid, rel, root, webDir, libraryDir, maxChars, section, includeInferred, ctx, legacyNoBasis }) {
  const rootAbs = requireProjectRoot(pid, { root, webDir, label: `project:${pid}/${rel}` })
  const web = resolveWebDir(rootAbs, webDir)
  const target = withinRoot(web, rel)
  if (!target || !isCobwebRel(rel)) throw readError('E_NOT_FOUND', `项目概念不存在：${rel}`, { path: `project:${pid}/${rel}` })
  const mf = readMetaFile(target.abs)
  if (!mf) throw readError('E_NOT_FOUND', `项目概念不存在或读不出：${rel}`, { path: `project:${pid}/${rel}` })
  const rb = readBasis(rootAbs, { webDir })
  const hasBasis = rb.ok && rb.present && rb.basis
  const realPid = hasBasis ? rb.basis.project_id : null
  const ref = realPid ? `project:${realPid}/${rel}` : null
  const read = `cobweb/${rel}`
  const issues = []
  const notes = []
  const sec = applySection(mf.body, section)
  if (sec.error) throw readError('E_ARGS', sec.message ?? 'section 非法')
  if (sec.issue) {
    sec.issue.path = read
    issues.push(sec.issue)
    notes.push(`section 标题未找到，已回退整篇：${section}`)
  }
  const slice = sliceText(sec.text, maxChars)
  const fields = { ...mf.meta }
  const anchors = Array.isArray(mf.meta.anchors) ? mf.meta.anchors : []
  const outgoing = []
  if (Array.isArray(mf.meta.influences)) {
    outgoing.push(...outgoingInfluenceEdges(ref ?? `project:${pid}/${rel}`, mf.meta.influences, 'project'))
  }
  anchors.forEach((a, i) => {
    if (isPlainObject(a) && typeof a.implements === 'string') {
      outgoing.push({
        kind: 'implements',
        from: `${ref ?? `project:${pid}/${rel}`}#a${i + 1}`,
        to: a.implements,
        direction: 'out',
        source: 'project',
      })
    }
  })
  if (nonEmpty(mf.meta.superseded_by)) {
    const t = asString(mf.meta.superseded_by).trim().replace(/^\//, '')
    outgoing.push({
      kind: 'superseded_by',
      from: ref ?? `project:${pid}/${rel}`,
      to: realPid ? `project:${realPid}/${t}` : t,
      direction: 'out',
      source: 'project',
    })
  }
  // 当前项目/案例里指向它的 informed_by（无 basis 时不查，避免把未知项目当目标）。
  const edgeRes = queryEvidenceEdges({
    ref: ref ?? `project:${pid}/${rel}`,
    root: rootAbs,
    webDir,
    libraryDir,
    targetIsNode: true,
    outgoing,
    incoming: Boolean(ref),
    rctx: ctx.rctx,
  })
  const trust = trustOf(mf.meta)
  return baseResult({
    ref,
    kind: 'project_concept',
    title: asString(mf.meta.title).trim() || rel,
    description: asString(mf.meta.description).trim(),
    read,
    source: { kind: 'project', path: read, root: rootAbs },
    trust,
    version: versionOfProject(rootAbs, webDir),
    content: { text: slice.text, slice },
    fields,
    issues,
    notes,
    edges: edgeRes.edges,
    edges_truncated: edgeRes.edges_truncated,
    inferred: includeInferred && ref ? inferredFor({ kind: 'project', id: realPid }, [ref, ...anchors.map((_, i) => `${ref}#a${i + 1}`)]) : [],
  })
}

function showProjectAnchor({ pid, rel, n, root, webDir, libraryDir, maxChars, includeInferred, ctx }) {
  const rootAbs = requireProjectRoot(pid, { root, webDir, label: `project:${pid}/${rel}#a${n}` })
  const web = resolveWebDir(rootAbs, webDir)
  const target = withinRoot(web, rel)
  const mf = target && isCobwebRel(rel) ? readMetaFile(target.abs) : null
  if (!mf) throw readError('E_NOT_FOUND', `项目概念不存在：${rel}`, { path: `project:${pid}/${rel}#a${n}` })
  const anchors = Array.isArray(mf.meta.anchors) ? mf.meta.anchors : []
  if (n < 1 || n > anchors.length) throw readError('E_NOT_FOUND', `项目锚点不存在：${rel}#a${n}（共 ${anchors.length} 个）`, { path: `project:${pid}/${rel}#a${n}` })
  const rb = readBasis(rootAbs, { webDir })
  const realPid = rb.ok && rb.present && rb.basis ? rb.basis.project_id : null
  const ref = realPid ? `project:${realPid}/${rel}#a${n}` : null
  const raw = anchors[n - 1]
  const insp = inspectAnchor(isPlainObject(raw) ? { ...raw, implements: null } : {}, rootAbs, { allowUrl: false, allowImplements: false, path: `anchors[${n - 1}]` })
  const sliceRes = readAnchorSlice({ ...raw, id: `a${n}`, ref }, { baseDir: rootAbs, allowUrl: false, maxChars })
  const issues = [...sliceRes.issues]
  if (!insp.resolved && insp.targetFound === false) {
    // 缺目标/越界：数据仍返回，ok:false（E_ANCHOR_TARGET/E_ANCHOR_RANGE 已在 issues）。
  }
  const baseRef = `project:${realPid ?? pid}/${rel}`
  const impl = isPlainObject(raw) && nonEmpty(raw.implements) ? resolveAnchorRef(raw.implements, ctx.rctx ?? { ...ctx, project: { project_id: realPid, root: rootAbs }, root: rootAbs }) : null
  const implementsOut = impl
    ? [{ ref: raw.implements, title: impl.title ?? impl.rel ?? null, resolved: Boolean(impl.resolved && impl.anchor_found !== false) }]
    : []
  const outgoing = []
  if (isPlainObject(raw) && nonEmpty(raw.implements)) {
    outgoing.push({ kind: 'implements', from: `${baseRef}#a${n}`, to: raw.implements, direction: 'out', source: 'project' })
  }
  const edgeRes = queryEvidenceEdges({
    ref: ref ?? `${baseRef}#a${n}`,
    root: rootAbs,
    webDir,
    libraryDir,
    targetIsNode: false,
    outgoing,
    incoming: Boolean(ref),
    rctx: ctx.rctx,
  })
  const anchorObj = {
    ref,
    at: raw?.at ?? null,
    kind: raw?.kind ?? null,
    note: raw?.note ?? null,
    from: raw?.from ?? null,
    implements: raw?.implements ?? null,
    resolved: sliceRes.resolved,
    target_found: sliceRes.target_found,
    fragment_found: sliceRes.fragment_found,
    ...(sliceRes.issues[0] ? { issue: sliceRes.issues[0].code } : {}),
  }
  return baseResult({
    ref,
    kind: 'project_anchor',
    title: asString(mf.meta.title).trim() || rel,
    description: asString(mf.meta.description).trim(),
    read: `cobweb/${rel}`,
    source: { kind: 'project', path: `cobweb/${rel}`, root: rootAbs },
    trust: trustOf(mf.meta),
    version: versionOfProject(rootAbs, webDir),
    content: { anchor: anchorObj, slice: sliceRes.slice, implements: implementsOut },
    issues,
    edges: edgeRes.edges,
    edges_truncated: edgeRes.edges_truncated,
    inferred: includeInferred && ref ? inferredFor({ kind: 'project', id: realPid }, [ref, baseRef]) : [],
    resolved: true,
  })
}

function loadCaseForShow(caseId, { libraryDir, rctx }) {
  const libAbs = libraryDir ? path.resolve(libraryDir) : ''
  const loaded = loadCase(`case:${caseId}`, {
    libraryDir: libAbs,
    registry: rctx?.casesRegistry,
    annotations: rctx?.annotations,
    includeInferred: true,
    validateAnchors: true,
  })
  if (!loaded.found) throw readError('E_NOT_FOUND', `案例不存在：case:${caseId}`, { path: `case:${caseId}` })
  return loaded
}

function caseReadOf(loaded) {
  return loaded.legacy_ref ?? (loaded.source_kind === 'in-lib' ? `cases/${loaded.case_id}/case.md` : loaded.rel || 'case.md')
}

function showCase({ caseId, section, maxChars, root, webDir, libraryDir, includeInferred, ctx }) {
  const loaded = loadCaseForShow(caseId, { libraryDir, ctx })
  const read = caseReadOf(loaded)
  const sec = asString(section).trim() || 'overview'
  let content
  if (sec === 'overview') {
    content = {
      snapshot: loaded.snapshot ?? null,
      source: loaded.source ?? null,
      trust: loaded.trust ?? null,
      version: loaded.version ?? null,
      question_keys: (loaded.question_keys ?? []).map((q) => ({ key: q.key, source: q.source, ...(Array.isArray(q.evidence) && q.evidence.length ? { evidence: q.evidence } : {}) })),
      decisions: (loaded.decisions ?? []).map((d) => ({
        ref: d.ref,
        id: d.id,
        question: d.question,
        question_key: d.question_key,
        question_key_source: d.question_key_source,
        choice: d.choice,
        has_outcome: d.outcome != null,
        influence_count: Array.isArray(d.influences) ? d.influences.length : 0,
        alternatives_count: Array.isArray(d.alternatives) ? d.alternatives.length : 0,
      })),
      anchors: (loaded.anchors ?? []).filter(isPlainObject).map((a) => ({
        ref: a.ref ?? null,
        id: a.id ?? null,
        at: a.at ?? null,
        kind: a.kind ?? null,
        note: a.note ?? null,
        inferred: a.inferred === true,
        resolved: a.resolved !== false,
      })),
      failures: loaded.failures ?? [],
      checks: loaded.checks ?? [],
      counts: loaded.counts ?? { decisions: 0, anchors: 0, failures: 0, checks: 0 },
      readonly: true,
    }
  } else if (sec === 'failures') {
    content = { failures: loaded.failures ?? [] }
  } else if (sec === 'checks') {
    content = { checks: loaded.checks ?? [] }
  } else {
    throw readError('E_ARGS', `case 的 section 只能是 overview/failures/checks（现为 ${sec}）`)
  }
  // edges：各决定声明 influences 并集 + 项目反向引用
  const outgoing = []
  for (const d of loaded.decisions ?? []) {
    const list = Array.isArray(d.declared?.influences) ? d.declared.influences : []
    outgoing.push(...outgoingInfluenceEdges(d.ref ?? `case:${caseId}#${d.id}`, list, 'case'))
  }
  const edgeRes = queryEvidenceEdges({
    ref: `case:${caseId}`,
    root,
    webDir,
    libraryDir,
    targetIsNode: true,
    outgoing,
    incoming: true,
    rctx: ctx.rctx,
  })
  return baseResult({
    ref: `case:${caseId}`,
    kind: 'case',
    title: loaded.title,
    description: loaded.description,
    read,
    source: { kind: loaded.source_kind === 'legacy' ? 'legacy' : 'case', path: read, root: loaded.root ?? null },
    trust: loaded.trust ?? null,
    version: versionOfCase(loaded),
    content,
    issues: loaded.issues ?? [],
    edges: edgeRes.edges,
    edges_truncated: edgeRes.edges_truncated,
    inferred: includeInferred ? inferredFor({ kind: 'case', id: caseId }, [`case:${caseId}`]) : [],
    resolved: Boolean(loaded.resolved),
  })
}

function showCaseDecision({ caseId, n, root, webDir, libraryDir, includeInferred, ctx }) {
  const loaded = loadCaseForShow(caseId, { libraryDir, ctx })
  const decisions = loaded.decisions ?? []
  if (n < 1 || n > decisions.length) {
    throw readError('E_NOT_FOUND', `案例决定不存在：case:${caseId}#d${n}（共 ${decisions.length} 个决定）`, { path: `case:${caseId}#d${n}` })
  }
  const d = decisions[n - 1]
  const ref = d.ref ?? `case:${caseId}#d${n}`
  const declared = d.declared ?? {}
  const inferred = d.inferred ?? {}
  const raw = loaded.meta?.decisions?.[n - 1] ?? {}
  const content = {
    id: d.id,
    question: d.question ?? null,
    question_key: d.question_key ?? null,
    question_key_source: d.question_key_source ?? 'none',
    options: d.options ?? null,
    choice: d.choice ?? null,
    why: d.why ?? null,
    decided_at: d.decided_at ?? null,
    influences: Array.isArray(d.influences) ? d.influences : null,
    alternatives: d.alternatives ?? null,
    outcome: d.outcome ?? null,
    review: d.review ?? null,
    anchors: d.anchors ?? null,
    sources: d.sources ?? null,
    inferred: Object.keys(inferred).length ? inferred : {},
    unrecorded: [],
  }
  for (const k of ['question_key', 'options', 'choice', 'why', 'decided_at', 'influences', 'alternatives', 'outcome', 'review']) {
    if (content[k] == null) content.unrecorded.push(k)
  }
  const outgoing = outgoingInfluenceEdges(ref, Array.isArray(declared.influences) ? declared.influences : [], 'case')
  const edgeRes = queryEvidenceEdges({
    ref,
    root,
    webDir,
    libraryDir,
    targetIsNode: false,
    outgoing,
    incoming: true,
    rctx: ctx.rctx,
  })
  return baseResult({
    ref,
    kind: 'case_decision',
    title: loaded.title,
    description: d.choice ?? d.question ?? '',
    read: caseReadOf(loaded),
    source: { kind: loaded.source_kind === 'legacy' ? 'legacy' : 'case', path: caseReadOf(loaded), root: loaded.root ?? null },
    trust: loaded.trust ?? null,
    version: versionOfCase(loaded),
    content,
    issues: (loaded.issues ?? []).filter((i) => i.code !== 'W_DECISION_INCOMPLETE'),
    edges: edgeRes.edges,
    edges_truncated: edgeRes.edges_truncated,
    inferred: includeInferred ? inferredFor({ kind: 'case', id: caseId }, [ref, `case:${caseId}`]) : [],
    resolved: Boolean(loaded.resolved),
  })
}

function showCaseAnchor({ caseId, n, root, webDir, libraryDir, maxChars, includeInferred, ctx }) {
  const loaded = loadCaseForShow(caseId, { libraryDir, ctx })
  const anchors = loaded.anchors ?? []
  if (n < 1 || n > anchors.length) {
    throw readError('E_NOT_FOUND', `案例锚点不存在：case:${caseId}#a${n}（共 ${anchors.length} 个）`, { path: `case:${caseId}#a${n}` })
  }
  const a = anchors[n - 1]
  const ref = a.ref ?? `case:${caseId}#a${n}`
  const baseDir = loaded.legacy_ref ? loaded.root : loaded.dir
  const allowUrl = loaded.source_kind !== 'legacy' && String(loaded.snapshot?.verifiability ?? '').trim() === 'linked'
  const sliceRes = readAnchorSlice({ ...a, id: a.id ?? `a${n}`, ref }, { baseDir, allowUrl, maxChars })
  const issues = [...sliceRes.issues]
  const anchorObj = {
    ref,
    id: a.id ?? `a${n}`,
    at: a.at ?? null,
    kind: a.kind ?? null,
    note: a.note ?? null,
    from: a.from ?? null,
    inferred: a.inferred === true,
    ...(a.by != null ? { by: a.by } : {}),
    ...(a.annotated_at != null ? { annotated_at: a.annotated_at } : {}),
    resolved: sliceRes.resolved,
    target_found: sliceRes.target_found,
    fragment_found: sliceRes.fragment_found,
    ...(sliceRes.issues[0] ? { issue: sliceRes.issues[0].code } : {}),
  }
  const edgeRes = queryEvidenceEdges({
    ref,
    root,
    webDir,
    libraryDir,
    targetIsNode: false,
    outgoing: [],
    incoming: true,
    rctx: ctx.rctx,
  })
  return baseResult({
    ref,
    kind: 'case_anchor',
    title: loaded.title,
    description: a.note ?? `${a.kind ?? ''} · ${a.at ?? ''}`.trim(),
    read: caseReadOf(loaded),
    source: sliceRes.source ?? { kind: loaded.source_kind === 'legacy' ? 'legacy' : 'case', path: caseReadOf(loaded), root: loaded.root ?? null },
    trust: loaded.trust ?? null,
    version: versionOfCase(loaded),
    content: { anchor: anchorObj, slice: sliceRes.slice, implements: [] },
    issues,
    edges: edgeRes.edges,
    edges_truncated: edgeRes.edges_truncated,
    inferred: includeInferred ? inferredFor({ kind: 'case', id: caseId }, [ref, `case:${caseId}`]) : [],
    resolved: Boolean(loaded.resolved),
  })
}

/**
 * 打开一个节点/锚点（P4 §2.2）。同步、只读；不记 activity、不写 overlay。
 * 参数：{ ref, section?, max_chars?=2000, include_inferred?=false, root?, webDir?='cobweb', libraryDir?='' }
 * 抛错带 .code/.issues：E_NODE_ID / E_NOT_FOUND / E_ARGS；理论包缺/缺 rel 不抛（resolved:false + WARN）。
 */
export function showNode({
  ref: rawRef,
  section,
  max_chars,
  include_inferred = false,
  root,
  projectRoot,
  webDir = 'cobweb',
  libraryDir = '',
} = {}) {
  const rootArg = root ?? projectRoot ?? null
  const lib = String(libraryDir ?? '').trim()
  const rootForCtx = rootArg ? path.resolve(String(rootArg)) : null
  const rctx = contextFor({ root: rootForCtx, webDir, libraryDir: lib })
  rctx.rctx = (() => {
    // 延迟构造完整解析上下文（用到 cases/projects 时才读）
    try {
      return buildShowResolveCtx({ root: rootForCtx, webDir, libraryDir: lib })
    } catch {
      return null
    }
  })()
  const norm = normalizeRef(rawRef, { root: rootForCtx, webDir, libraryDir: lib, rctx })
  const maxChars = clampMaxChars(max_chars)
  const sectionArg = asString(section).trim()
  const ctx = {
    root: rootForCtx,
    webDir,
    libraryDir: lib,
    maxChars,
    section: sectionArg,
    includeInferred: include_inferred === true,
    rctx: rctx.rctx,
  }
  const incoming = ctx.rctx ? ctx : { ...ctx, rctx: { libraryDir: lib } }

  // 无 basis 的 project 读兜底（project:<pid>/<rel> 或 cobweb/<rel> 但 basis 缺失）
  if (norm.legacy && norm.kind === 'project') {
    if (norm.rel == null) throw readError('E_NODE_ID', 'project 节点需要 project:<pid>（cobweb/ 只用于概念路径）')
    if (norm.anchor) {
      if (sectionArg) throw readError('E_ARGS', 'project 锚点不接受 section')
      return showProjectAnchor({
        pid: null,
        rel: norm.rel,
        n: Number(norm.anchor.slice(1)),
        root: norm.root,
        webDir,
        libraryDir: lib,
        maxChars,
        includeInferred: ctx.includeInferred,
        ctx: incoming,
      })
    }
    return showProjectConcept({ pid: null, rel: norm.rel, root: norm.root, webDir, libraryDir: lib, maxChars, section: sectionArg, includeInferred: ctx.includeInferred, ctx: incoming, legacyNoBasis: true })
  }
  if (norm.legacy && norm.kind === 'theory') {
    return showTheory({ pack: norm.pack, rel: norm.rel, digest: norm.digest }, { ...ctx, rctx: incoming.rctx })
  }
  const p = norm.parsed
  if (p.kind === 'theory') {
    if (sectionArg && sectionArg === 'overview') {
      /* 理论没有 overview；按标题处理 */
    }
    return showTheory({ pack: p.pack, rel: p.rel, digest: p.digest }, { ...ctx, rctx: incoming.rctx })
  }
  if (p.kind === 'case') {
    const caseId = p.case_id
    if (sectionArg && sectionArg !== 'overview' && sectionArg !== 'failures' && sectionArg !== 'checks') {
      throw readError('E_ARGS', `case 的 section 只能是 overview/failures/checks（现为 ${sectionArg}）`)
    }
    if (p.type === 'anchor') {
      if (sectionArg) throw readError('E_ARGS', 'ref 已带 #dN/#aN 时不能再给 section（案例锚点/决定按切片打开）')
      if (p.anchor.type === 'd') return showCaseDecision({ caseId, n: p.anchor.n, ...incoming, root: rootForCtx, ctx: incoming })
      return showCaseAnchor({ caseId, n: p.anchor.n, ...incoming, root: rootForCtx, ctx: incoming })
    }
    return showCase({ caseId, section: sectionArg, ...incoming, root: rootForCtx, ctx: incoming })
  }
  // project
  if (p.type === 'anchor') {
    if (sectionArg) throw readError('E_ARGS', 'project 锚点不接受 section')
    return showProjectAnchor({ pid: p.project_id, rel: p.rel, n: p.anchor.n, root: rootForCtx, webDir, libraryDir: lib, maxChars, includeInferred: ctx.includeInferred, ctx: incoming })
  }
  if (!p.rel) {
    if (sectionArg) throw readError('E_ARGS', 'project 节点不接受 section')
    return showProject({ pid: p.project_id, root: rootForCtx, webDir, libraryDir: lib, includeInferred: ctx.includeInferred, ctx: incoming })
  }
  return showProjectConcept({ pid: p.project_id, rel: p.rel, root: rootForCtx, webDir, libraryDir: lib, maxChars, section: sectionArg, includeInferred: ctx.includeInferred, ctx: incoming })
}

// 完整解析上下文（buildResolveCtx 在 web.js；此处用静态 import 会与 web.js 形成环？read→web 不环）。
import { buildResolveCtx as buildShowResolveCtx } from './web.js'
