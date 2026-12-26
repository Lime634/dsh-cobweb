// 节点 / 锚点 / 案例 / 项目 ID 与内容摘要（P1 §1.1、§1.2 的唯一实现）。
//
// 这里只做机械的语法、内容寻址与分类，不读知识库语义、不判断内容对错：
//   - 所有 ID 本地化、内容寻址：theory:<pack>@<digest>/<rel>、case:c-<10hex>、project:p-<uuid>；
//   - 摘要统一算法：文件按 UTF-8 字节序升序，逐条 `rel + "\0" + sha256hex(字节) + "\n"`，
//     整体再取 sha256；只收普通文件（不跟符号链接）、排除隐藏项；
//   - `artifact:` / `decision:` / `pack@commit` 一律 E_NODE_ID（P1 §1.5）。
//
// 不变量（见 P1 §1.1）：ID 不含绝对路径、git origin、commit、时间戳、用户名；不随注册表/根路径变化。

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const PACK_RE = /^[a-z0-9][a-z0-9-]*$/
// 新案例/外部案例 ID 一律 10 位；旧案例遇冲突时按 P1 §1.2 扩到 12/14/16 位，所以引用层接受四种长度。
export const NEW_CASE_ID_RE = /^c-[0-9a-f]{10}$/
export const CASE_ID_RE = /^c-(?:[0-9a-f]{10}|[0-9a-f]{12}|[0-9a-f]{14}|[0-9a-f]{16})$/
export const PROJECT_ID_RE = /^p-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const DIGEST_RE = /^sha256:[0-9a-f]{64}$/
export const HASH_RE = /^[0-9a-f]{64}$/

const PACK_EXCLUDED_SEGMENTS = new Set(['assets', 'cases', 'blueprints'])
const COBWEB_EXCLUDED_SEGMENTS = new Set(['assets'])

export function isPlainObject(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

function idError(message, code = 'E_NODE_ID') {
  const e = new Error(`${code} ${message}`)
  e.code = code
  return e
}

// ── 基础语法判定 ──────────────────────────────────────────────────────

export function isPackName(v) {
  return typeof v === 'string' && PACK_RE.test(v)
}

// 已分配的案例 ID（含旧案例冲突扩展后的 12/14/16 位）。
export function isCaseId(v) {
  return typeof v === 'string' && CASE_ID_RE.test(v)
}

// 新式/外部案例的 case_id 必须是 10 位（P1 §1.2；12/14/16 位只属于旧案例冲突扩展）。
export function isNewCaseId(v) {
  return typeof v === 'string' && NEW_CASE_ID_RE.test(v)
}

export function isProjectId(v) {
  return typeof v === 'string' && PROJECT_ID_RE.test(v)
}

export function isDigest(v) {
  return typeof v === 'string' && DIGEST_RE.test(v)
}

// 包内 posix 相对路径：以 .md 结尾，无前导 /、无 ..、无隐藏段、无空段。
export function isTheoryRel(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 1024) return false
  if (!rel.endsWith('.md') || rel.startsWith('/') || rel.includes('\\')) return false
  const segs = rel.split('/')
  return segs.every((s) => s && s !== '.' && s !== '..' && !s.startsWith('.'))
}

// cobweb 内 posix 相对路径：以 .md 结尾，不是 index.md/log.md，不在 assets/ 或隐藏目录。
export function isCobwebRel(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 1024) return false
  if (!rel.endsWith('.md') || rel.startsWith('/') || rel.includes('\\')) return false
  const segs = rel.split('/')
  if (!segs.every((s) => s && s !== '.' && s !== '..' && !s.startsWith('.'))) return false
  if (segs.some((s) => COBWEB_EXCLUDED_SEGMENTS.has(s))) return false
  const base = segs.at(-1)
  return base !== 'index.md' && base !== 'log.md'
}

// 公开 URL（refs/sources/basis.url 用）：只接受 http(s)://、doi:、arxiv:、urn:；只存不抓。
// 其它 scheme（file:/ftp:/dsh:/javascript: 等）不是公开出处：既不能被 refs 当 URL 收，
// 也不能被 anchors/basis 当外部依据；parseRef 对它们会落到「不支持的 scheme」E_NODE_ID。
export function isUrlRef(v) {
  if (typeof v !== 'string') return false
  const s = v.trim()
  if (!s || /\s/.test(s)) return false
  if (/^https?:\/\/\S+$/i.test(s)) return true
  return /^(?:doi|arxiv|urn):\S+$/i.test(s)
}

export function isHttpUrl(v) {
  return typeof v === 'string' && /^https?:\/\/[^\s/]+/i.test(v.trim())
}

// RFC3339（带时区）。P1 §2：时间一律 RFC3339（带时区）；解析不了就 false，绝不猜。
// question_key 语法（P1 §2.2）：2–4 段小写点分，段 `[a-z][a-z0-9_-]*`，总长 ≤64。
export const QUESTION_KEY_RE = /^[a-z][a-z0-9_-]*(?:\.[a-z][a-z0-9_-]*){1,3}$/
export function isQuestionKey(v) {
  return typeof v === 'string' && v.length <= 64 && QUESTION_KEY_RE.test(v)
}

export function isRfc3339(v) {
  if (typeof v !== 'string') return false
  const s = v.trim()
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s)) return false
  return !Number.isNaN(Date.parse(s))
}

// legacy 包路径：<pack>/<rel>（rel 以 .md 结尾，无 ..、无隐藏段）。`pack@commit` 不是。
export function parseLegacyRef(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw || raw.startsWith('/') || raw.includes('\\') || raw.includes('#')) return null
  const slash = raw.indexOf('/')
  if (slash <= 0) return null
  const pack = raw.slice(0, slash)
  const rel = raw.slice(slash + 1)
  if (!isPackName(pack) || !isTheoryRel(rel)) return null
  return { pack, rel, legacy_ref: raw }
}

export function isLegacyRef(value) {
  return parseLegacyRef(value) != null
}

// ── 节点 / 锚点语法解析（P1 §1.1） ─────────────────────────────────────

function failRef(raw, message) {
  return { ok: false, code: 'E_NODE_ID', message: message || `不是合法节点 ID：${raw}`, ref: raw }
}

/**
 * 解析节点 ID（不含锚点）。
 * 返回 { ok:true, kind:'theory'|'case'|'project', node, pack?, digest?, rel?, case_id?, project_id? }
 * 或 { ok:false, code:'E_NODE_ID', message, ref }。
 */
export function parseNodeId(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return failRef(raw, '节点 ID 为空')
  if (raw.includes('#')) return failRef(raw, '节点 ID 不应包含 # 锚点（锚点请用 parseAnchorRef）')

  if (raw.startsWith('theory:')) {
    const rest = raw.slice('theory:'.length)
    const at = rest.indexOf('@')
    if (at <= 0) return failRef(raw, 'theory ID 缺少 pack@digest')
    const pack = rest.slice(0, at)
    const after = rest.slice(at + 1)
    const slash = after.indexOf('/')
    if (slash <= 0) return failRef(raw, 'theory ID 缺少 digest 或包内路径')
    const digest = after.slice(0, slash)
    const rel = after.slice(slash + 1)
    if (!isPackName(pack)) return failRef(raw, `pack 名非法：'${pack}'（需 [a-z0-9][a-z0-9-]*）`)
    if (!isDigest(digest)) return failRef(raw, `digest 非法：'${digest}'（需 sha256:<64hex>）`)
    if (!isTheoryRel(rel)) return failRef(raw, `包内路径非法：'${rel}'（需 posix .md，无 .. 与隐藏段）`)
    return { ok: true, kind: 'theory', node: raw, pack, digest, rel }
  }

  if (raw.startsWith('case:')) {
    const caseId = raw.slice('case:'.length)
    if (!isCaseId(caseId)) return failRef(raw, `case ID 非法：'${caseId}'（需 c-<10hex>）`)
    return { ok: true, kind: 'case', node: raw, case_id: caseId }
  }

  if (raw.startsWith('project:')) {
    const rest = raw.slice('project:'.length)
    const slash = rest.indexOf('/')
    const pid = slash < 0 ? rest : rest.slice(0, slash)
    if (!isProjectId(pid)) return failRef(raw, `project ID 非法：'${pid}'（需 p-<小写 UUIDv4>）`)
    if (slash < 0) return { ok: true, kind: 'project', node: raw, project_id: pid, rel: null }
    const rel = rest.slice(slash + 1)
    if (!isCobwebRel(rel)) return failRef(raw, `cobweb 内路径非法：'${rel}'（需 .md，非 index/log，不在 assets/ 或隐藏目录）`)
    return { ok: true, kind: 'project', node: raw, project_id: pid, rel }
  }

  return failRef(raw, `不是合法节点 ID（仅支持 theory:/case:/project:，拒绝 artifact:/decision:/pack@commit）：${raw}`)
}

/**
 * 解析锚点引用：<node>#a<N>（theory 不允许）或 case:<case_id>#d<N>。
 * 返回 { ok:true, type:'anchor', kind, node, anchor:{type:'a'|'d', n, text}, ...节点字段 }
 * 或 { ok:false, code:'E_NODE_ID', message, ref }。
 */
export function parseAnchorRef(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return failRef(raw, '锚点引用为空')
  const hash = raw.indexOf('#')
  if (hash < 0) return failRef(raw, '锚点引用缺少 #aN/#dN')
  const nodeStr = raw.slice(0, hash)
  const frag = raw.slice(hash + 1)
  const m = /^([ad])([1-9]\d*)$/.exec(frag)
  if (!m) return failRef(raw, `锚点片段非法：'#${frag}'（需 #aN 或 #dN，N>=1，不补零）`)
  const node = parseNodeId(nodeStr)
  if (!node.ok) return failRef(raw, node.message)
  const anchorType = m[1]
  const n = Number(m[2])
  if (anchorType === 'd' && node.kind !== 'case') return failRef(raw, '#dN 只能指向 case 决定')
  if (anchorType === 'a' && node.kind === 'theory') return failRef(raw, 'theory 节点不支持锚点')
  return {
    ok: true,
    type: 'anchor',
    ref: raw,
    kind: node.kind,
    node: nodeStr,
    anchor: { type: anchorType, n, text: frag },
    pack: node.pack,
    digest: node.digest,
    rel: node.rel,
    case_id: node.case_id,
    project_id: node.project_id,
  }
}

/**
 * 解析一条 ref（P1 §1.1 的解析顺序）：含 # 先切（URL 除外）、theory:/case:/project: 按节点、
 * 否则 legacy 包路径或 URL；其余（artifact:/decision:/pack@commit/裸名字等）→ E_NODE_ID。
 * 返回 { ok:true, type:'node'|'anchor'|'url'|'legacy', ref, ... } 或 { ok:false, code:'E_NODE_ID', ... }。
 */
export function parseRef(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return failRef(raw, '引用为空')

  // URL 先认：https://…/x#frag 仍是 URL，不按锚点拆。
  if (isUrlRef(raw)) return { ok: true, type: 'url', ref: raw, url: raw }

  if (raw.includes('#')) {
    const left = raw.slice(0, raw.indexOf('#'))
    // 只有节点锚点允许带 #；legacy 路径带 # 不是合法 ref。
    if (left.startsWith('theory:') || left.startsWith('case:') || left.startsWith('project:')) {
      const a = parseAnchorRef(raw)
      return a.ok ? { ...a, type: 'anchor', ref: raw } : a
    }
    return failRef(raw, '含 # 的引用不是节点锚点（at 不按此规则解析）')
  }

  if (raw.startsWith('theory:') || raw.startsWith('case:') || raw.startsWith('project:')) {
    const n = parseNodeId(raw)
    return n.ok ? { ...n, type: 'node', ref: raw } : n
  }

  // 其余 scheme（artifact:/decision:/git: 等）一律拒绝；pack@commit 由 legacy 校验拒绝。
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(raw)) {
    return failRef(raw, `不支持的 scheme：'${raw.slice(0, raw.indexOf(':') + 1)}'（仅 theory:/case:/project: 与 URL；artifact:/decision: 已取消）`)
  }

  const legacy = parseLegacyRef(raw)
  if (legacy) return { ok: true, type: 'legacy', ref: raw, legacy_ref: raw, pack: legacy.pack, rel: legacy.rel }

  return failRef(raw, `无法识别的引用（既不是 theory:/case:/project: 节点/锚点，也不是 legacy 包路径或 URL）：${raw}`)
}

// ── ID 构造 ───────────────────────────────────────────────────────────

export function buildTheoryId(packOrObj, digest, rel) {
  let pack = packOrObj
  let dig = digest
  let r = rel
  if (isPlainObject(packOrObj)) ({ pack, digest: dig, rel: r } = packOrObj)
  if (!isPackName(pack)) throw idError(`pack 名非法：'${pack}'`)
  if (!isDigest(dig)) throw idError(`digest 非法：'${dig}'`)
  if (!isTheoryRel(r)) throw idError(`包内路径非法：'${r}'`)
  return `theory:${pack}@${dig}/${r}`
}

function asUsedSet(used) {
  if (!used) return new Set()
  if (used instanceof Set) return used
  if (typeof used === 'string') return new Set([used])
  if (Array.isArray(used)) return new Set(used)
  if (isPlainObject(used)) return new Set(Array.isArray(used.used) ? used.used : [])
  if (typeof used[Symbol.iterator] === 'function') return new Set(used)
  return new Set()
}

/**
 * 生成新案例 ID：`c-` + 5 随机字节的 10 位 hex；与 `used` 里的 ID 冲突就重抽（P1 §1.2）。
 */
export function buildCaseId(used = []) {
  const taken = asUsedSet(used)
  for (let i = 0; i < 1000; i++) {
    const id = `c-${crypto.randomBytes(5).toString('hex')}`
    if (!taken.has(id)) return id
  }
  // 极小概率撞满 1000 次：抛出而不是返回重复 ID。
  throw idError('无法生成不冲突的 case ID', 'E_CASE_ID')
}

// 旧案例 ID 的全长推导：sha256hex("legacy:" + pack + "/" + rel)。
export function legacyHex(pack, rel) {
  return sha256hex(`legacy:${pack}/${rel}`)
}

/**
 * 旧案例 ID：`c-` + sha256hex("legacy:<pack>/<rel>") 前 10 位；
 * 与 `used` 冲突时依次扩到 12/14/16 位（只对冲突项，确定性；P1 §1.2）。
 * 支持 legacyCaseId(pack, rel, {used}) 或 legacyCaseId('pack/rel', {used})。
 */
export function legacyCaseId(a, b, c) {
  let pack
  let rel
  let used = []
  if (typeof b === 'string') {
    pack = a
    rel = b
    used = Array.isArray(c) || c instanceof Set ? c : (c?.used ?? c?.taken ?? [])
  } else if (isPlainObject(a)) {
    pack = a.pack
    rel = a.rel
    used = b?.used ?? a.used ?? []
  } else {
    const raw = typeof a === 'string' ? a.trim() : ''
    const slash = raw.indexOf('/')
    if (slash <= 0) throw idError(`legacy 引用非法：'${raw}'（需 <pack>/<rel>）`)
    pack = raw.slice(0, slash)
    rel = raw.slice(slash + 1)
    used = b?.used ?? b ?? []
  }
  pack = String(pack ?? '').trim()
  rel = String(rel ?? '').trim()
  if (!isPackName(pack)) throw idError(`pack 名非法：'${pack}'`)
  if (!isTheoryRel(rel)) throw idError(`包内路径非法：'${rel}'`)
  const full = legacyHex(pack, rel)
  const taken = asUsedSet(used)
  for (const len of [10, 12, 14, 16]) {
    const cand = `c-${full.slice(0, len)}`
    if (!taken.has(cand)) return cand
  }
  throw idError(`旧案例 ID 冲突无法消解：${pack}/${rel}`, 'E_CASE_ID')
}

/**
 * 生成项目 ID：`p-` + 小写 UUIDv4。只在首次建 basis 时调用一次（P1 §1.2）。
 */
export function buildProjectId() {
  return `p-${crypto.randomUUID().toLowerCase()}`
}

// 旧案例文件（`<lib>/packs/<pack>/cases/*.md`，不含 index.md）的确定性 ID 分配（P1 §1.2）：
//   - 顺序：pack 名、文件名升序；
//   - 保留集（reserved）通常是 `<lib>/cases/<id>/` 的库内 ID 与已分配旧 ID；
//   - 与保留集或另一旧案例的 10 位 ID 冲突时，只用冲突项扩到 12/14/16 位；
//   - registry 外部案例不参与保留：冲突时外部跳过（P2「旧 ID 与库内优先」）。
export function legacyCaseEntries(libraryDir, { reserved = [] } = {}) {
  const lib = path.resolve(String(libraryDir ?? ''))
  const packsDir = path.join(lib, 'packs')
  const files = []
  let packs
  try {
    packs = fs.readdirSync(packsDir, { withFileTypes: true })
  } catch {
    return []
  }
  packs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const pd of packs) {
    if (pd.name.startsWith('.') || !pd.isDirectory() || pd.isSymbolicLink()) continue
    if (!isPackName(pd.name)) continue
    const casesDir = path.join(packsDir, pd.name, 'cases')
    let names
    try {
      names = fs.readdirSync(casesDir, { withFileTypes: true })
    } catch {
      continue
    }
    names.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    for (const d of names) {
      if (d.name.startsWith('.') || d.isSymbolicLink() || !d.isFile()) continue
      if (!d.name.endsWith('.md') || d.name === 'index.md' || d.name === 'log.md') continue
      const rel = `cases/${d.name}`
      files.push({
        pack: pd.name,
        rel,
        legacy_ref: `${pd.name}/${rel}`,
        file: path.join(casesDir, d.name),
        dir: path.join(packsDir, pd.name),
      })
    }
  }
  const rows = files.map((f) => ({ ...f, full: legacyHex(f.pack, f.rel) }))
  const baseCount = new Map()
  for (const r of rows) {
    const b = `c-${r.full.slice(0, 10)}`
    baseCount.set(b, (baseCount.get(b) ?? 0) + 1)
  }
  const taken = asUsedSet(reserved)
  const out = []
  for (const r of rows) {
    const base = `c-${r.full.slice(0, 10)}`
    let id = null
    if (baseCount.get(base) === 1 && !taken.has(base)) id = base
    else {
      for (const len of [12, 14, 16]) {
        const cand = `c-${r.full.slice(0, len)}`
        if (!taken.has(cand)) {
          id = cand
          break
        }
      }
      if (!id) id = `c-${r.full.slice(0, 16)}`
    }
    taken.add(id)
    out.push({ ...r, case_id: id })
  }
  return out
}

/**
 * 构造锚点引用：anchorOf(node, n, {type:'a'|'d'}) → `<node>#aN` / `case:<id>#dN`。
 * `n` 也可直接写 'a1'/'d1'；theory 节点不允许锚点；#dN 只允许 case。
 */
export function anchorOf(node, n, opts = {}) {
  let base
  let anchorText
  const nodeStr = typeof node === 'string' ? node.trim() : ''
  const parsed = parseRef(nodeStr)
  if (!parsed.ok) throw idError(parsed.message)
  if (parsed.type === 'anchor') base = parsed.node
  else if (parsed.type === 'node') base = parsed.node
  else throw idError(`锚点只能挂在节点上：${nodeStr}`)

  if (isPlainObject(n)) {
    const type = n.type === 'd' || n.type === 'decision' ? 'd' : 'a'
    const num = Number(n.n ?? n.index)
    if (!Number.isInteger(num) || num < 1) throw idError(`锚点序号非法：${n.n ?? n.index}`)
    anchorText = `${type}${num}`
  } else if (typeof n === 'string') {
    const s = n.trim()
    if (/^[ad][1-9]\d*$/.test(s)) anchorText = s
    else if (/^[1-9]\d*$/.test(s)) anchorText = `${opts?.type === 'd' ? 'd' : 'a'}${s}`
    else throw idError(`锚点序号非法：'${n}'`)
  } else {
    const num = Number(n)
    if (!Number.isInteger(num) || num < 1) throw idError(`锚点序号非法：${n}`)
    const type = typeof opts === 'string' ? opts : (opts?.type ?? 'a')
    anchorText = `${type === 'd' || type === 'decision' ? 'd' : 'a'}${num}`
  }

  const kind = parseNodeId(base).kind
  if (anchorText.startsWith('d') && kind !== 'case') throw idError('#dN 只能指向 case 决定')
  if (anchorText.startsWith('a') && kind === 'theory') throw idError('theory 节点不支持锚点')
  return `${base}#${anchorText}`
}

// ── 摘要（sha256 内容寻址） ───────────────────────────────────────────

export function sha256hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex')
}

function isHiddenName(name) {
  return name.startsWith('.')
}

// 递归收集普通文件；不跟符号链接、跳过隐藏项、跳过 excludedSegments。
function walkFiles(dir, base = '', { excludedSegments = new Set(), filter = () => true } = {}) {
  const out = []
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const d of entries) {
    if (isHiddenName(d.name)) continue
    if (d.isSymbolicLink()) continue // 不跟符号链接（P1 §1.2）
    const rel = base ? `${base}/${d.name}` : d.name
    if (d.isDirectory()) {
      if (excludedSegments.has(d.name)) continue
      out.push(...walkFiles(path.join(dir, d.name), rel, { excludedSegments, filter }))
    } else if (d.isFile()) {
      if (filter(rel, d.name)) out.push({ rel, abs: path.join(dir, d.name) })
    }
  }
  return out
}

function packDigestFilter(rel, base) {
  if (!rel.endsWith('.md')) return false
  if (base === 'index.md' || base === 'log.md') return false
  const segs = rel.split('/')
  // 任意段为 assets/cases/blueprints 的路径都不进理论包摘要。
  if (segs.some((s) => PACK_EXCLUDED_SEGMENTS.has(s))) return false
  return true
}

function cobwebDigestFilter(rel, base) {
  if (!rel.endsWith('.md')) return false
  if (base === 'index.md' || base === 'log.md') return false
  const segs = rel.split('/')
  if (segs.some((s) => COBWEB_EXCLUDED_SEGMENTS.has(s))) return false
  return true
}

export function sortFileRels(rels) {
  return [...rels].sort((a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8')))
}

/**
 * 计算一批文件的内容摘要（P1 §1.2 统一算法）。
 * files: [{rel, content?: Buffer|string, abs?: string}]；返回 { digest, files:[{rel, sha256, content?}] }。
 */
export function digestOfFiles(files) {
  const entries = []
  for (const f of files) {
    const rel = String(f.rel)
    const buf = f.content != null ? Buffer.from(f.content) : fs.readFileSync(f.abs)
    const hash = sha256hex(buf)
    entries.push({ rel, sha256: hash, content: f.content != null ? String(f.content) : undefined })
  }
  entries.sort((a, b) => Buffer.compare(Buffer.from(a.rel, 'utf8'), Buffer.from(b.rel, 'utf8')))
  const joined = entries.map((e) => `${e.rel}\0${e.sha256}\n`).join('')
  return { digest: `sha256:${sha256hex(Buffer.from(joined, 'utf8'))}`, files: entries }
}

function readDigestEntries(baseDir, kind, { content = false } = {}) {
  const root = path.resolve(String(baseDir ?? ''))
  let st
  try {
    st = fs.statSync(root)
  } catch {
    return null
  }
  if (!st.isDirectory()) return null
  let files
  if (kind === 'pack') {
    files = walkFiles(root, '', { excludedSegments: PACK_EXCLUDED_SEGMENTS, filter: packDigestFilter })
  } else if (kind === 'cobweb') {
    files = walkFiles(root, '', { excludedSegments: COBWEB_EXCLUDED_SEGMENTS, filter: cobwebDigestFilter })
  } else {
    return null
  }
  files = sortFileRels(files.map((f) => f.rel)).map((rel) => files.find((f) => f.rel === rel))
  const entries = []
  for (const f of files) {
    let buf
    try {
      buf = fs.readFileSync(f.abs)
    } catch (e) {
      const err = new Error(`E_READ 读不到 ${f.rel}：${e?.message ?? e}`)
      err.code = 'E_READ'
      err.path = f.rel
      throw err
    }
    const entry = { rel: f.rel, abs: f.abs, sha256: sha256hex(buf) }
    if (content) entry.content = buf.toString('utf8')
    entries.push(entry)
  }
  const joined = entries.map((e) => `${e.rel}\0${e.sha256}\n`).join('')
  return { digest: `sha256:${sha256hex(Buffer.from(joined, 'utf8'))}`, files: entries }
}

// 理论包摘要文件集（契约可测）：{pack, rel, abs, sha256, content?}[] + digest；目录不存在返回 null。
// content:true 时只读一次文件（摘要 + 正文一起拿，避免 collectTheoryDocs 再读一遍 2195 个文件）。
export function digestEntries(packDir, opts = {}) {
  return readDigestEntries(packDir, 'pack', opts)
}

/**
 * 理论包摘要：`<pack>/` 下 .md；排除 basename 为 index.md/log.md、任意段为 assets/cases/blueprints、隐藏项。
 * 返回 `sha256:<64hex>`；目录不存在/不可读返回 null。不建持久缓存（P2 §3）。
 */
export function packDigest(packDir) {
  return readDigestEntries(packDir, 'pack')?.digest ?? null
}

// 按需缓存包摘要（单次调用内复用；键 = 包目录绝对路径，不落盘）。
export function createPackDigestCache(libraryDir) {
  const cache = new Map()
  const lib = path.resolve(String(libraryDir ?? ''))
  return function digestOf(pack) {
    const key = path.join(lib, 'packs', String(pack))
    if (!cache.has(key)) cache.set(key, packDigest(key))
    return cache.get(key)
  }
}

function snapshotEntriesRaw(caseDir) {
  const root = path.resolve(String(caseDir ?? ''))
  const srcDir = path.join(root, 'assets', 'src')
  let st
  try {
    st = fs.statSync(srcDir)
  } catch {
    return { digest: null, files: [], srcDir }
  }
  if (!st.isDirectory()) return { digest: null, files: [], srcDir }
  const files = walkFiles(srcDir, 'assets/src', { excludedSegments: new Set(), filter: () => true })
  files.sort((a, b) => Buffer.compare(Buffer.from(a.rel, 'utf8'), Buffer.from(b.rel, 'utf8')))
  const entries = []
  for (const f of files) {
    let buf
    try {
      buf = fs.readFileSync(f.abs)
    } catch (e) {
      const err = new Error(`E_READ 读不到 ${f.rel}：${e?.message ?? e}`)
      err.code = 'E_READ'
      err.path = f.rel
      throw err
    }
    entries.push({ rel: f.rel, abs: f.abs, sha256: sha256hex(buf) })
  }
  const joined = entries.map((e) => `${e.rel}\0${e.sha256}\n`).join('')
  return { digest: `sha256:${sha256hex(Buffer.from(joined, 'utf8'))}`, files: entries, srcDir }
}

/**
 * 快照文件集（新式案例）：`<case>/assets/src/**` 全部普通文件，rel 相对案例根（以 assets/src/ 开头）。
 * 返回 { digest, files:[{rel, abs, sha256}], srcDir }；assets/src 不存在时 digest=null、files=[]。
 */
export function snapshotEntries(caseDir) {
  return snapshotEntriesRaw(caseDir)
}

/**
 * 新式案例快照指纹：assets/src/** 全部普通文件的内容摘要；assets/src 不存在返回 null。
 * 空目录也有确定摘要（空集）；copied 快照要求至少 1 个文件由 E_SNAPSHOT_EMPTY 单独判。
 */
export function snapshotFingerprint(caseDir) {
  return snapshotEntriesRaw(caseDir).digest
}

// 旧案例文件版本：`case.md` 原始字节的 sha256 → `sha256:<64hex>`；文件不存在/读不到返回 null。
export function caseFileSha256(file) {
  try {
    const buf = fs.readFileSync(path.resolve(String(file ?? '')))
    return `sha256:${sha256hex(buf)}`
  } catch {
    return null
  }
}

// 旧案例 casefile 版本（写进 influences.version 的形式）：`casefile:sha256:<hex>`。
export function caseFileVersion(file) {
  const h = caseFileSha256(file)
  return h ? `casefile:${h}` : null
}

/**
 * 项目状态摘要：`<root>/cobweb/` 下 .md；排除 index.md、log.md、隐藏项、assets/。
 * 用于 influences 指向 `project:` 目标的 version（`cobweb:sha256:…`）。cobweb 目录不存在返回 null。
 */
export function projectStateDigest(root, { webDir = 'cobweb' } = {}) {
  const web = path.isAbsolute(String(webDir)) ? webDir : path.join(path.resolve(String(root ?? '')), String(webDir))
  return readDigestEntries(web, 'cobweb')?.digest ?? null
}

export function projectStateVersion(root, opts = {}) {
  const d = projectStateDigest(root, opts)
  return d ? `cobweb:${d}` : null
}
