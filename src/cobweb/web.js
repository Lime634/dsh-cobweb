// 项目知识网（cobweb/）的文件层：读、写、校验、索引、日志。
//
// 一条概念 = 一个带 OKF v0.3 frontmatter 的 .md：
//   type / title / description（必填）
//   status（默认 draft；stable 只有 human verified 撑着才保留）
//   generated（每次写入都由工具署名 dsh-cobweb/<版本> + RFC3339 时间）
//   verified / sources（原样保留，工具绝不自己写 verified）
//   paths（项目根相对路径，必须真实存在） / refs（知识库概念路径或 URL） / tags
//
// 索引与日志由程序维护：写概念时重建根 index.md、顶层目录 index.md，并追加 log.md。
// 读、写都不调用模型。这里只判断结构与出处，不判断内容对不对，也不签发任何验收结论。
//
// 2026-12-19 用到的设计依据（库内条目，均为论文先验、非本项目实测）：
//   - agent-workflow/constraints/写有效条件.md：写入有效的前提是“目标文件与依赖在你上次观察后没被改过”。
//     所以更新时先从磁盘读回当前概念再合并，索引/日志也按磁盘现状重算，不靠调用方传整份旧状态。
//   - agent-workflow/decisions/Local-generation.md：生成内容只依赖模型看过的局部上下文，不等于全项目状态。
//     所以工具只校验结构/路径/链接，内容对不对由人判断；refs 找不到只记 warning，不假装项目因此不可读。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseYaml } from '../yaml.js'
import {
  serializeConcept,
  serializeFrontmatter,
  encodePath,
  decodePath,
  writeAtomic,
  appendLog,
  tierOf,
} from '../bundle.js'
import { splitDocument, parseTimestamp, proseOnly } from '../text.js'
import { resolveWebDir } from './root.js'
import {
  isPlainObject as isObj,
  isQuestionKey,
  isRfc3339,
  isCaseId,
  isUrlRef,
  parseRef,
  sha256hex,
  createPackDigestCache,
  projectStateVersion,
} from './ids.js'
import { validateAnchors, resolveAnchorRef, validateAnchorRef } from './anchors.js'
import { readBasis, checkBasis, initBasis, basisPath } from './basis.js'
import { discoverCases, loadCase, readAnnotations } from './cases.js'
import { readRegistry, readCasesRegistry } from './state.js'
import { scanProjectConcepts } from './basis.js'
import { computeReadiness } from './readiness.js'
import { parseCase, validateCase } from '../blueprint/schema.js'

export const WEB_VERSION = '0.1'

// 七类概念 = 一个项目的“景观”：身份、结构、元素、契约、做法、约束、决定。
export const CONCEPT_TYPES = ['Overview', 'Architecture', 'Element', 'Interface', 'Procedure', 'Constraint', 'Decision']

// 概念里认识的状态。与 src/lint.js 的 STATUS 保持一致。
export const CONCEPT_STATUS = ['draft', 'stable', 'deprecated']

// Decision 专属字段（非 Decision 带上 → E_FIELD_NOT_APPLICABLE）。
export const DECISION_ONLY_FIELDS = [
  'question_key',
  'options',
  'choice',
  'why',
  'decided_at',
  'influences',
  'alternatives',
  'outcome',
  'review',
]
export const INFLUENCE_ROLES = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
const REVIEW_VERDICTS = ['成立', '不成立', '未知']

// 目录名 → 索引标题。没列出的目录用目录名本身。
export const DIR_LABEL = {
  elements: '元素（Element）',
  interfaces: '接口（Interface）',
  procedures: '做法（Procedure）',
  constraints: '约束（Constraint）',
  decisions: '决定（Decision）',
  architecture: '架构（Architecture）',
}

const DEFAULT_PLUGIN_VERSION = '0.4.0'

function readPackageVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8'))
    if (pkg && typeof pkg.version === 'string' && pkg.version.trim()) return pkg.version.trim()
  } catch {
    /* 读不到包版本就用兜底值，不能让写概念失败 */
  }
  return DEFAULT_PLUGIN_VERSION
}

export const PLUGIN_VERSION = readPackageVersion()

// generated.by 的写法：dsh-cobweb/<包版本>。也容忍调用方直接传 "dsh-cobweb/x"。
export function producerOf(pluginVersion) {
  const raw = String(pluginVersion ?? '').trim()
  if (!raw) return `dsh-cobweb/${PLUGIN_VERSION}`
  return raw.startsWith('dsh-cobweb/') ? raw : `dsh-cobweb/${raw}`
}

function asString(v) {
  return typeof v === 'string' ? v : v == null ? '' : String(v)
}

function isPlainObject(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

function isInside(parent, child) {
  const rel = path.relative(parent, child)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

export function normalizeRel(rel) {
  return String(rel ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/^\/+/, '')
    .split('/')
    .filter((s) => s && s !== '.')
    .join('/')
}

// 概念路径：cobweb 内的 .md；不能是保留名、隐藏文件/目录，也不能在 assets/ 下
// （assets/ 放原件、图片等非概念资产，与 OKF lint 的 assets 约定一致）。
export function isConceptRel(rel) {
  const r = normalizeRel(rel)
  if (!r || !r.endsWith('.md')) return false
  const segs = r.split('/')
  if (segs.some((s) => s === '..' || s.startsWith('.') || s === 'assets')) return false
  const base = segs.at(-1)
  if (base === 'index.md' || base === 'log.md') return false
  return true
}

function walkMd(dir, base = '') {
  const out = []
  if (!fs.existsSync(dir)) return out
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  for (const d of entries) {
    const rel = base ? `${base}/${d.name}` : d.name
    const full = path.join(dir, d.name)
    if (d.isDirectory()) {
      if (d.name.startsWith('.') || d.name === 'node_modules') continue
      out.push(...walkMd(full, rel))
    } else if (d.name.endsWith('.md')) {
      out.push({ rel, full })
    }
  }
  return out
}

// 读出 web 里的概念。errors 收集“看起来是概念但读不出来”的文件，交给 check 报出来。
// 只读 frontmatter 能解析的 .md；没有 frontmatter 的 .md（assets 除外）是结构错误。
export function scanWeb(webDir) {
  const concepts = new Map()
  const errors = []
  for (const { rel, full } of walkMd(webDir)) {
    const base = path.posix.basename(rel)
    if (base === 'index.md' || base === 'log.md') continue
    if (!isConceptRel(rel)) continue
    let content
    try {
      content = fs.readFileSync(full, 'utf8')
    } catch (e) {
      errors.push({ code: 'E_READ', path: rel, message: String(e?.message ?? e) })
      continue
    }
    const { frontmatter, body, hasFrontmatter } = splitDocument(content)
    if (!hasFrontmatter) {
      errors.push({ code: 'E_NO_FRONTMATTER', path: rel, message: '概念必须以 --- frontmatter 开头' })
      continue
    }
    let meta
    try {
      meta = parseYaml(frontmatter)
    } catch (e) {
      errors.push({ code: 'E_BAD_FRONTMATTER', path: rel, message: String(e?.message ?? e) })
      continue
    }
    if (!isPlainObject(meta)) {
      errors.push({ code: 'E_BAD_FRONTMATTER', path: rel, message: 'frontmatter 必须是一个映射' })
      continue
    }
    concepts.set(rel, { meta, body })
  }
  return { concepts, errors }
}

// refs 指向的知识库概念：`<pack>/<路径>.md`（必须在 <库>/packs/ 下真实存在）或公开 URL。
// 不要求 pack 的 index.md——ref 只是一条路径证据，存在即可；找不到由 check 记 warning。
export function refExists(libraryDir, ref) {
  const r = String(ref ?? '').trim()
  if (!r) return false
  // 与 ids.isUrlRef 同一把尺：只认 http(s)/doi/arxiv/urn，file/ftp/dsh 等不算公开 URL。
  if (isUrlRef(r)) return true
  const lib = String(libraryDir ?? '').trim()
  if (!lib) return false
  const norm = r.replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (norm.startsWith('/')) return false
  const parts = norm.split('/')
  if (parts.some((s) => !s || s === '..' || s.startsWith('.'))) return false
  if (parts.length < 2 || !norm.endsWith('.md')) return false
  const packsDir = path.join(lib, 'packs')
  const abs = path.join(packsDir, ...parts)
  if (!isInside(packsDir, abs)) return false
  try {
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return false
    // 符号链接也不能把“库内路径”指到库外
    return isInside(fs.realpathSync(packsDir), fs.realpathSync(abs))
  } catch {
    return false
  }
}

// ── 引用解析上下文 / 写校验辅助（P4 §2.3、§2.5） ─────────────────────

/**
 * 构造 anchors.js / validateAnchorRef 用的解析上下文（只读）：
 * libraryDir（包摘要缓存 + 案例发现 + sidecar）、projects registry、当前项目 {project_id, root}。
 * 不写任何文件；不存在的库/state 返回空集合。
 */
export function buildResolveCtx({ root, webDir = 'cobweb', libraryDir = '', projectId = null, cases: casesIn, annotations, casesRegistry, projects } = {}) {
  const lib = String(libraryDir ?? '').trim()
  const libAbs = lib ? path.resolve(lib) : ''
  const rootAbs = root ? path.resolve(root) : null
  // 知识网目录原样交给 anchors.js：绝对路径直接用，相对路径保留相对（由解析方按项目根拼）。
  const webDirNorm = path.isAbsolute(String(webDir)) ? path.normalize(String(webDir)) : String(webDir || 'cobweb')
  let annRaw = annotations
  let disc = null
  // 纯案例库（只有 <lib>/cases、没有 <lib>/packs）也要能发现案例；packs 只在存在时扫。
  const hasPacks = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'packs'))
  const hasCases = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'cases'))
  if (libAbs && (hasPacks || hasCases)) {
    if (annRaw === undefined) {
      const ar = readAnnotations(libAbs)
      annRaw = ar.ok ? ar.annotations : null
    }
    try {
      disc = discoverCases({ libraryDir: libAbs, registry: casesRegistry, annotations: annRaw, scanMisplaced: false })
    } catch {
      disc = null
    }
  }
  let projs = projects
  if (projs === undefined) {
    const rr = readRegistry()
    projs = rr.ok ? rr.registry.projects : []
  }
  const rb = rootAbs ? readBasis(rootAbs, { webDir: webDirNorm }) : { ok: true, present: false, basis: null }
  const pid = projectId ?? (rb.ok && rb.present ? rb.basis?.project_id ?? null : null)
  return {
    webDir: webDirNorm,
    libraryDir: libAbs,
    packDigest: libAbs ? createPackDigestCache(libAbs) : () => null,
    annotations: disc ? annRaw : undefined,
    cases: disc?.cases ?? [],
    casesRegistry,
    projects: projs,
    project: rootAbs ? { project_id: pid, root: rootAbs } : null,
    root: rootAbs,
    projectRoot: rootAbs,
    project_id: pid,
  }
}

// 传给 resolver 的 webDir：绝对路径若在项目根内，转成"相对项目根"。
// 这样 anchors 对**外部** project 目标会按目标根拼同一相对目录（如 <rootB>/cobweb），
// 而不是拿当前项目的绝对路径去套别人的根；当前项目自身仍等价于 rootAbs + rel。
// buildResolveCtx 对外返回的 webDir 仍按调用方传入的形态（绝对 normalize / 相对保留）。
function resolverWebDir(rootAbs, webAbs) {
  const w = String(webAbs ?? '').trim()
  if (!w) return 'cobweb'
  if (!path.isAbsolute(w)) return w
  const norm = path.normalize(w)
  if (!rootAbs) return norm
  const rel = path.relative(rootAbs, norm)
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return rel.split(path.sep).join('/')
  return norm
}

function codeError(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  Object.assign(e, extra)
  return e
}

function failError(issues, extra = {}) {
  const fails = issues.filter((i) => i.level === 'FAIL')
  const first = fails[0] ?? issues[0]
  const e = new Error(issues.map((i) => `${i.code} ${i.message}`).join('\n'))
  e.code = first?.code ?? 'E_FAIL'
  e.issues = issues
  Object.assign(e, extra)
  return e
}

function dedupeIssues(list) {
  const out = []
  const seen = new Set()
  for (const it of list) {
    if (!it) continue
    const k = `${it.code}|${it.path ?? ''}|${it.message ?? ''}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(it)
  }
  return out
}

// 结构化字段里出现换行/NUL：写 YAML 前拒绝（body 例外）。
export function findUnsafeString(value, trail = '') {
  if (typeof value === 'string') return /[\r\n\0]/.test(value) ? trail || 'value' : null
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findUnsafeString(value[i], trail ? `${trail}[${i}]` : `[${i}]`)
      if (hit) return hit
    }
    return null
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      const hit = findUnsafeString(v, trail ? `${trail}.${k}` : k)
      if (hit) return hit
    }
  }
  return null
}

const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0
const oneLine = (v) => typeof v === 'string' && !/[\r\n\0]/.test(v)

function validOptions(v) {
  if (!Array.isArray(v) || v.length < 2) return false
  if (!v.every((o) => nonEmpty(o) && oneLine(o))) return false
  return new Set(v.map((s) => s.trim())).size === v.length
}

// 校验 refs（写 strict / 查 lenient；P4 §2.5）。
function validateRefsValue(refs, { rctx, strict, rel, at }) {
  if (!Array.isArray(refs)) {
    at('E_REFS', 'refs 必须是字符串数组')
    return
  }
  for (const ref of refs) {
    const raw = asString(ref).trim()
    if (!raw) {
      at('E_REFS', 'refs 里有空项')
      continue
    }
    const p = parseRef(raw)
    if (!p.ok) {
      at('E_NODE_ID', `refs 语法非法：${p.message}`)
      continue
    }
    if (p.type === 'url') continue
    if (p.type === 'legacy') {
      const lib = String(rctx?.libraryDir ?? '').trim()
      const packDir = lib ? path.join(lib, 'packs', p.pack) : ''
      const installed = Boolean(packDir) && fs.existsSync(path.join(packDir, 'index.md'))
      if (!installed) {
        at('W_REF_MISSING', `refs 指向的包未安装（可携带；当前库找不到）：${raw}`)
        continue
      }
      const file = path.join(packDir, ...p.rel.split('/'))
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        at(strict ? 'E_REF_MISSING' : 'W_REF_MISSING', `refs 指向的知识库概念在当前库里找不到：${raw}`)
      }
      continue
    }
    const res = resolveAnchorRef(raw, rctx)
    if (!res.syntax_ok) {
      at('E_NODE_ID', `refs 语法非法：${res.issues?.[0]?.message ?? raw}`)
      continue
    }
    if (res.kind === 'theory') {
      if (res.stale) at('W_THEORY_VERSION_STALE', `依据包版本已变（refs pin ${String(res.digest).slice(0, 19)}…；当前 ${String(res.current_digest).slice(0, 19)}…）`)
      if (!res.pack_found) {
        at('W_REF_MISSING', `refs 指向的理论包未安装（可携带）：${raw}`)
      } else if (!res.resolved || (res.stale && !res.target_found)) {
        at(strict ? 'E_REF_MISSING' : 'W_REF_MISSING', `refs 指向的知识库概念在当前库里找不到：${raw}（${res.reason ?? 'missing'}）`)
      }
      continue
    }
    // case / project：写时必须可解析（未知/缺节点都 E_REF_MISSING）；查时 WARN。
    if (!res.resolved || res.anchor_found === false) {
      at(strict ? 'E_REF_MISSING' : 'W_REF_MISSING', `refs 目标本机不可解析：${raw}（${res.reason ?? 'missing'}）`)
    }
  }
}

// 校验 Decision 字段（写 strict / 查 lenient；P4 §2.3、P3 §2）。
function validateDecisionFields(m, { rctx, strict, at }) {
  const missing = ['question_key', 'choice', 'why'].filter((k) => !nonEmpty(m[k]))
  if (strict) {
    if (missing.length) at('E_DECISION_REQUIRED', `Decision 缺少必填字段：${missing.join('/')}（决定当时写；旧决策首次更新须补 question_key/choice/why）`)
  } else if (missing.length) {
    at('W_DECISION_INCOMPLETE', `Decision 缺 ${missing.join('/')}（旧决策兼容；首次 cobweb_write 更新须补齐）`)
  }
  if (m.question_key != null && !isQuestionKey(asString(m.question_key).trim())) {
    at('E_DECISION_SHAPE', `question_key 语法非法：'${m.question_key}'（2–4 段小写点分，如 panel.current_state）`)
  }
  if (m.choice != null && !oneLine(asString(m.choice))) at('E_DECISION_SHAPE', 'choice 必须是单行字符串')
  if (m.why != null && !oneLine(asString(m.why))) at('E_DECISION_SHAPE', 'why 必须是单行字符串')
  if (m.decided_at != null && !isRfc3339(asString(m.decided_at).trim())) {
    at('E_DECISION_SHAPE', `decided_at 不是 RFC3339：'${m.decided_at}'（不知道就留空，不拿 generated.at 冒充）`)
  }
  if (m.options != null) {
    if (!validOptions(m.options)) at('E_DECISION_SHAPE', 'options 有则必须 ≥2 项、非空、单行、互异')
    else if (nonEmpty(m.choice) && !m.options.map((s) => s.trim()).includes(String(m.choice).trim())) {
      at('E_CHOICE_NOT_IN_OPTIONS', `choice '${m.choice}' 不在 options 里`)
    }
  }
  if (m.alternatives != null) {
    if (!Array.isArray(m.alternatives)) at('E_DECISION_SHAPE', 'alternatives 必须是数组')
    else {
      m.alternatives.forEach((alt, i) => {
        if (!isPlainObject(alt)) return at('E_DECISION_SHAPE', `alternatives[${i}] 必须是映射`)
        if (!nonEmpty(alt.option)) at('E_DECISION_SHAPE', `alternatives[${i}].option 必填且非空`)
        for (const k of ['rejected_because', 'when_better', 'evidence']) {
          if (alt[k] != null && !oneLine(asString(alt[k]))) at('E_DECISION_SHAPE', `alternatives[${i}].${k} 必须是单行字符串`)
        }
        if (nonEmpty(alt.when_better) && !nonEmpty(alt.evidence)) {
          at('W_ALT_NO_EVIDENCE', `alternatives[${i}].when_better 有值但无 evidence（不自动补）`)
        }
      })
    }
  }
  if (m.outcome != null) {
    if (!isPlainObject(m.outcome) || !nonEmpty(m.outcome.observed)) {
      at('E_DECISION_SHAPE', 'outcome 有则必须是对象且含非空 observed（没有就留空，不自动补）')
    } else {
      for (const k of ['numbers', 'evidence']) {
        if (m.outcome[k] != null && !oneLine(asString(m.outcome[k]))) at('E_DECISION_SHAPE', `outcome.${k} 必须是单行字符串`)
      }
      if (m.outcome.at != null && !isRfc3339(asString(m.outcome.at).trim())) at('E_DECISION_SHAPE', `outcome.at 不是 RFC3339：'${m.outcome.at}'`)
    }
  }
  if (m.review != null) {
    const verdict = isPlainObject(m.review) ? asString(m.review.verdict).trim() : ''
    if (!isPlainObject(m.review) || !REVIEW_VERDICTS.includes(verdict)) {
      at('E_DECISION_SHAPE', `review 有则必须含 verdict（${REVIEW_VERDICTS.join('/')}）`)
    } else {
      for (const k of ['when_other_better', 'note']) {
        if (m.review[k] != null && !oneLine(asString(m.review[k]))) at('E_DECISION_SHAPE', `review.${k} 必须是单行字符串`)
      }
      if (m.review.at != null && !isRfc3339(asString(m.review.at).trim())) at('E_DECISION_SHAPE', `review.at 不是 RFC3339：'${m.review.at}'`)
    }
  }
  if (m.influences != null) {
    if (!Array.isArray(m.influences)) {
      at('E_DECISION_SHAPE', 'influences 必须是数组')
    } else {
      m.influences.forEach((inf, i) => {
        if (!isPlainObject(inf)) return at('E_DECISION_SHAPE', `influences[${i}] 必须是映射`)
        if (typeof inf.node !== 'string' || !inf.node.trim()) {
          at('E_DECISION_SHAPE', `influences[${i}] 缺 node`)
          return
        }
        if (!INFLUENCE_ROLES.includes(inf.role)) {
          at('E_INFLUENCE_ROLE', `influences[${i}].role 非法：'${inf.role}'（${INFLUENCE_ROLES.join(' / ')}）`)
        }
        if (!nonEmpty(inf.effect) || !oneLine(asString(inf.effect))) at('E_DECISION_SHAPE', `influences[${i}].effect 必填且单行`)
        if (!nonEmpty(inf.evidence) || !oneLine(asString(inf.evidence))) at('E_DECISION_SHAPE', `influences[${i}].evidence 必填且单行`)
        if (inf.counterfactual != null && !oneLine(asString(inf.counterfactual))) at('E_DECISION_SHAPE', `influences[${i}].counterfactual 必须单行`)
        if (inf.title != null && !oneLine(asString(inf.title))) at('E_DECISION_SHAPE', `influences[${i}].title 必须单行`)
        if (inf.role === 'decisive' && !nonEmpty(inf.counterfactual)) {
          at('E_DECISIVE_NO_COUNTERFACTUAL', `influences[${i}]（decisive）缺 counterfactual：${inf.node}`)
        }
        if (inf.role === 'decisive' && !nonEmpty(inf.evidence)) {
          at('E_DECISIVE_NO_EVIDENCE', `influences[${i}]（decisive）缺 evidence：${inf.node}`)
        }

        // 目标解析（写 strict：已知缺节点/未钉/版本不符 FAIL；未知/未装包 WARN）。
        const raw = inf.node.trim()
        const p = parseRef(raw)
        if (!p.ok || p.type === 'url' || p.type === 'legacy') {
          at('E_NODE_ID', `influences[${i}].node 只接受 theory:/case:/project: 节点或锚点（URL/包路径不收）：${raw}`)
          return
        }
        const res = resolveAnchorRef(raw, rctx)
        if (!res.syntax_ok) {
          at('E_NODE_ID', `influences[${i}].node 语法非法：${res.issues?.[0]?.message ?? raw}`)
          return
        }
        const title = nonEmpty(inf.title) ? inf.title.trim() : null
        const recVer = typeof inf.version === 'string' && inf.version.trim() ? inf.version.trim() : null
        if (inf.version != null && (typeof inf.version !== 'string' || !inf.version.trim())) {
          at(inf.version === '' ? 'E_INFLUENCE_VERSION' : 'E_DECISION_SHAPE', `influences[${i}].version 必须是非空字符串`)
        }
        if (res.kind === 'theory') {
          if (res.stale) at('W_THEORY_VERSION_STALE', `依据包版本已变（influences pin ${String(res.digest).slice(0, 19)}…；当前 ${String(res.current_digest).slice(0, 19)}…）`)
          if (!res.pack_found) {
            at('W_INFLUENCE_UNRESOLVED', `influences 目标本机不可解析（包未安装，已用 ID 里的 digest 钉住）：${raw}`)
          } else if (!res.resolved) {
            // 同 digest 但缺 rel / 类型为 Case/Blueprint
            at(strict ? 'E_INFLUENCE_TARGET' : 'W_INFLUENCE_TARGET', `influences 目标缺节点/类型不对：${raw}（${res.reason ?? 'missing'}）`)
          }
          if (recVer != null && recVer !== res.digest) {
            at(strict ? 'E_INFLUENCE_VERSION' : 'W_INFLUENCE_VERSION_STALE', `influences[${i}].version 必须等于 theory digest：${res.digest}`)
          }
        } else if (res.kind === 'case') {
          if (!res.resolved || res.anchor_found === false) {
            if (res.reason === 'missing_case') {
              if (strict && !title && !recVer) {
                at('E_INFLUENCE_UNPINNED', `influences[${i}] 指向未知案例，须有 title 或 version：${raw}`)
              }
              at('W_INFLUENCE_UNRESOLVED', `influences 目标本机不可解析（未知案例）：${raw}`)
            } else {
              at(strict ? 'E_INFLUENCE_TARGET' : 'W_INFLUENCE_TARGET', `influences 目标缺节点/锚点/决定：${raw}（${res.reason ?? 'missing'}）`)
            }
          }
          const expected = res.version ?? null
          if (recVer != null && expected && recVer !== expected) {
            at(strict ? 'E_INFLUENCE_VERSION' : 'W_INFLUENCE_VERSION_STALE', `influences[${i}].version 与案例当前版本不符：记录 ${recVer}，当前 ${expected}`)
          }
        } else {
          // project
          if (!res.resolved) {
            const unregistered = res.registered === false
            if (unregistered) {
              if (strict && !title) at('E_INFLUENCE_UNPINNED', `influences[${i}] 指向未注册项目，须有 title：${raw}`)
              at('W_PROJECT_UNREGISTERED', `项目目标未注册：${raw}（不影响已写内容）`)
              at('W_INFLUENCE_UNRESOLVED', `influences 目标本机不可解析（未注册项目）：${raw}`)
            } else if (res.anchor_found === false || res.reason === 'missing_anchor') {
              at(strict ? 'E_INFLUENCE_TARGET' : 'W_INFLUENCE_TARGET', `influences 目标缺节点/锚点：${raw}（${res.reason ?? 'missing'}）`)
            } else if (!res.registered && res.reason !== 'unregistered') {
              // 没有 registry 但根可读：当作不可解析 WARN（写时不算已知缺失）
              at('W_INFLUENCE_UNRESOLVED', `influences 目标本机不可解析：${raw}（${res.reason ?? 'unresolved'}）`)
            } else {
              at(strict ? 'E_INFLUENCE_TARGET' : 'W_INFLUENCE_TARGET', `influences 目标缺节点/锚点：${raw}（${res.reason ?? 'missing'}）`)
            }
          }
          if (recVer != null && res.version && recVer !== res.version) {
            at(strict ? 'E_INFLUENCE_VERSION' : 'W_INFLUENCE_VERSION_STALE', `influences[${i}].version 与项目当前版本不符：记录 ${recVer}，当前 ${res.version}`)
          }
        }
      })
    }
  }
}

function levelOf(code) {
  return String(code).startsWith('W_') ? 'WARN' : 'FAIL'
}

function issue(code, rel, message) {
  return { level: levelOf(code), code, path: rel, message }
}

// 校验一条概念：纯结构 + 可解析性，不判断内容对不对。
// strictRefs=true 用于写入：refs 必须能在当前知识库里找到，防止编造出处。
// strictRefs=false 用于检查：换一台机器/没有同一个库时，找不到的 refs 只记 warning；
// 项目知识网本身仍然可读（借来的结论已经写在正文里）。
export function validateConcept({
  rel,
  meta,
  body,
  root,
  webDir,
  libraryDir = '',
  strictRefs = true,
  ctx = null,
  mode = null,
} = {}) {
  const issues = []
  const at = (code, message) => issues.push(issue(code, rel, message))
  const m = isPlainObject(meta) ? meta : {}
  // 写用 strict（缺 Decision 三字段/已知目标缺失 FAIL）；查用 lenient（旧数据只 WARN）。
  const writeMode = mode ? mode === 'write' : strictRefs
  // 直接调用时 root/webDir 可能是相对路径：先归一化，否则 isInside 会拿相对 root 和绝对 abs 比。
  const rootAbs = path.resolve(root ?? process.cwd())
  const webAbs = webDir
    ? path.isAbsolute(String(webDir))
      ? path.normalize(String(webDir))
      : path.resolve(rootAbs, String(webDir))
    : path.resolve(rootAbs, 'cobweb')
  let rctx = ctx
  const getCtx = () => {
    if (!rctx) rctx = buildResolveCtx({ root: rootAbs, webDir: resolverWebDir(rootAbs, webAbs), libraryDir })
    return rctx
  }

  const type = asString(m.type).trim()
  if (!type) at('E_FIELD', '缺少 type')
  else if (!CONCEPT_TYPES.includes(type)) at('E_TYPE', `type 必须是 ${CONCEPT_TYPES.join(' / ')} 之一（现为 ${type}）`)

  for (const key of ['title', 'description']) {
    if (typeof m[key] !== 'string' || !m[key].trim()) at('E_FIELD', `缺少 ${key}（必填的非空字符串）`)
  }

  // paths：项目根相对路径，必须存在且不能逃出项目根。
  if (m.paths !== undefined) {
    if (!Array.isArray(m.paths)) {
      at('E_PATHS', 'paths 必须是字符串数组')
    } else {
      for (const p of m.paths) {
        const raw = asString(p).trim()
        if (!raw) {
          at('E_PATHS', 'paths 里有空路径')
          continue
        }
        if (raw.includes('\0')) {
          at('E_PATH_UNSAFE', `paths 里有非法字符：${raw}`)
          continue
        }
        const norm = raw.replace(/\\/g, '/')
        const segs = norm.split('/')
        if (norm.startsWith('/') || /^[A-Za-z]:\//.test(norm) || path.isAbsolute(raw) || segs.includes('..')) {
          at('E_PATH_UNSAFE', `paths 必须是项目根相对路径：${raw}`)
          continue
        }
        const abs = path.resolve(rootAbs, norm)
        if (!isInside(rootAbs, abs)) {
          at('E_PATH_UNSAFE', `paths 逃出了项目根：${raw}`)
          continue
        }
        if (!fs.existsSync(abs)) {
          at('E_PATH_MISSING', `paths 指向的文件不存在：${raw}`)
          continue
        }
        try {
          if (!isInside(fs.realpathSync(rootAbs), fs.realpathSync(abs))) {
            at('E_PATH_UNSAFE', `paths 经符号链接逃出了项目根：${raw}`)
          }
        } catch {
          /* 读不到 realpath 时用上面的存在性判断兜底 */
        }
      }
    }
  }
  if (type === 'Element' && (!Array.isArray(m.paths) || m.paths.length === 0)) {
    at('E_PATHS_REQUIRED', 'Element 必须用 paths 指到真实文件或目录')
  }

  // anchors：项目根基准；写 strict（目标缺失/越界/行界错 FAIL；符号/标题找不到只 WARN）。
  if (m.anchors !== undefined) {
    issues.push(...validateAnchors(m.anchors, rootAbs, { allowUrl: false, allowImplements: true, ctx: getCtx(), strict: writeMode, rel }))
  }

  // refs：URL / 包路径 / node ID（写 strict / 查 lenient；P4 §2.5）。
  if (m.refs !== undefined) {
    validateRefsValue(m.refs, { rctx: getCtx(), strict: strictRefs, rel, at })
  }

  if (m.tags !== undefined && !Array.isArray(m.tags)) at('E_TAGS', 'tags 必须是字符串数组')

  // sources：OKF source 列表，原样接受并保留；这里只校验它是不是 OKF 的形状。
  if (m.sources !== undefined) {
    if (!Array.isArray(m.sources)) {
      at('E_SOURCES', 'sources 必须是 OKF source 列表（数组）')
    } else {
      for (const [i, s] of m.sources.entries()) {
        if (!isPlainObject(s)) {
          at('E_SOURCES', `sources[${i}] 不是映射`)
          continue
        }
        if (!asString(s.resource).trim()) at('E_SOURCES', `sources[${i}] 缺 resource（v0.3 必填）`)
      }
    }
  }

  // Decision 专属字段（P3 §2.1）：只允许 Decision；写 strict 必填三字段，查 lenient 缺只 WARN。
  if (type !== 'Decision') {
    const present = DECISION_ONLY_FIELDS.filter((k) => m[k] !== undefined && m[k] !== null)
    if (present.length) {
      at(writeMode ? 'E_FIELD_NOT_APPLICABLE' : 'W_FIELD_NOT_APPLICABLE', `非 Decision 不能带决定字段：${present.join('/')}`)
    }
  } else {
    validateDecisionFields(m, { rctx: getCtx(), strict: writeMode, at })
  }

  // generated / verified / status：与 src/lint.js 的 local 档对齐，让工具写出的 web 能过 lint。
  const gen = m.generated
  if (!isPlainObject(gen)) {
    at('E_GENERATED', '缺少 generated（by/at）')
  } else {
    if (!asString(gen.by).trim()) at('E_GENERATED', '缺少 generated.by')
    if (gen.at != null && !parseTimestamp(asString(gen.at))) {
      at('E_TIME', `generated.at 不是 RFC3339：'${asString(gen.at)}'`)
    }
  }
  if (m.stale_after != null && !parseTimestamp(asString(m.stale_after))) {
    at('E_TIME', `stale_after 不是 RFC3339：'${asString(m.stale_after)}'`)
  }

  if (m.verified !== undefined && m.verified !== null) {
    if (!Array.isArray(m.verified)) {
      at('E_VERIFIED', 'verified 必须是映射数组')
    } else {
      for (const [i, v] of m.verified.entries()) {
        if (!isPlainObject(v)) {
          at('E_VERIFIED', `verified[${i}] 不是映射`)
          continue
        }
        if (!asString(v.by).trim()) at('E_VERIFIED', `verified[${i}] 缺 by`)
        if (!parseTimestamp(asString(v.at))) at('E_VERIFIED', `verified[${i}].at 不是 RFC3339：'${asString(v.at)}'`)
      }
    }
  }

  const status = 'status' in m ? asString(m.status) : 'stable'
  if ('status' in m && !CONCEPT_STATUS.includes(status)) {
    at('E_STATUS', `未知 status: '${status}'（只允许 ${CONCEPT_STATUS.join('/')}）`)
  }

  const by = isPlainObject(gen) ? asString(gen.by).trim() : ''
  const verified = Array.isArray(m.verified) ? m.verified : []
  if (by && !by.startsWith('human:')) {
    if (verified.some((v) => asString(v?.by).trim() === by)) {
      at('E_TRUST_SELF_VERIFIED', `生成者（${by}）给自己写了 verified：机器不能自证`)
    }
    const humanSigned = verified.some((v) => asString(v?.by).trim().startsWith('human:'))
    if (!humanSigned && status !== 'draft' && status !== 'deprecated') {
      at('E_TRUST_STATUS', `非人类生成（${by}）且没有人确认，status 只能是 draft 或 deprecated（现为 ${status}）`)
    }
  }

  const superseded = asString(m.superseded_by).trim()
  if (status === 'deprecated') {
    if (!superseded) at('E_DEPRECATED', 'status 为 deprecated 但没有 superseded_by')
  } else if (m.superseded_by != null && superseded) {
    // superseded_by 只在 deprecated 时接受（P4 §2.3）；查旧数据只 WARN。
    at(writeMode ? 'E_FIELD_NOT_APPLICABLE' : 'W_FIELD_NOT_APPLICABLE', 'superseded_by 只在 status=deprecated 时接受')
  }
  if (m.superseded_by != null && superseded) {
    const target = resolveFieldTarget(superseded, rel, webAbs)
    if (!target || target === rel || !isConceptRel(target) || !fs.existsSync(path.join(webAbs, target))) {
      at('E_SUPERSEDED_BY', `superseded_by 指向不存在的概念：${superseded}`)
    }
  }

  // 正文里的相对链接必须能点开。代码块/行内代码里的链接不算（它们是在引用语法，不是在链接）。
  const dir = path.dirname(path.join(webAbs, rel))
  for (const match of proseOnly(body).matchAll(/\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+"[^"]*")?\s*\)/g)) {
    let target = match[1].trim().replace(/^<|>$/g, '')
    if (!target || target.startsWith('#')) continue
    if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue
    target = target.split('#')[0].split('?')[0]
    if (!target) continue
    const decoded = decodePath(target)
    const abs = decoded.startsWith('/') ? path.join(webAbs, decoded.replace(/^\/+/, '')) : path.resolve(dir, decoded)
    let broken = !isInside(rootAbs, abs) || !fs.existsSync(abs)
    if (!broken) {
      try {
        broken = !isInside(fs.realpathSync(rootAbs), fs.realpathSync(abs))
      } catch {
        /* 存在性已查过 */
      }
    }
    if (broken) at('E_LINK_BROKEN', `正文链接指向不存在的文件：${target}`)
  }

  return issues
}

// OKF §6 的字段解析：以 / 开头从 web 根算；其余从概念所在目录算。
function resolveFieldTarget(value, rel, webDir) {
  const raw = decodePath(asString(value).trim())
  if (!raw) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null
  const dir = path.posix.dirname(rel)
  const joined = raw.startsWith('/')
    ? path.posix.normalize(raw.slice(1))
    : path.posix.normalize(path.posix.join(dir === '.' ? '' : dir, raw))
  if (!joined || joined.startsWith('..')) return null
  return joined
}

function byRel(a, b) {
  return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0
}

function typeOrder(type) {
  const i = CONCEPT_TYPES.indexOf(type)
  return i < 0 ? 99 : i
}

function byTypeRel(a, b) {
  return typeOrder(a.type) - typeOrder(b.type) || byRel(a, b)
}

function cleanTitle(s) {
  // index 条目形状被 lint 的正则约束：标题里不能有未转义的 ]，空白压成一个空格。
  return (
    asString(s)
      .replace(/[[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || '未命名'
  )
}

function cleanDesc(s) {
  return asString(s).replace(/\s+/g, ' ').trim()
}

function firstLine(body) {
  const line = asString(body)
    .split('\n')
    .map((s) => s.trim())
    .find((s) => s && !s.startsWith('#') && !s.startsWith('>'))
  return (line ?? '').slice(0, 80)
}

function entryOf(rel, meta, body) {
  const title = asString(meta?.title).trim() || path.posix.basename(rel, '.md')
  const desc = cleanDesc(meta?.description) || cleanDesc(firstLine(body)) || '（无描述）'
  return { rel, type: asString(meta?.type).trim(), title, desc }
}

function entryLine(rel, title, desc) {
  return `* [${cleanTitle(title)}](${encodePath(rel)}) - ${cleanDesc(desc) || '（无描述）'}\n`
}

function dirLabel(key) {
  return DIR_LABEL[key] ?? key
}

function readRootMeta(web) {
  const p = path.join(web, 'index.md')
  if (!fs.existsSync(p)) return {}
  try {
    const { frontmatter, hasFrontmatter } = splitDocument(fs.readFileSync(p, 'utf8'))
    if (!hasFrontmatter) return {}
    const meta = parseYaml(frontmatter)
    return isPlainObject(meta) ? meta : {}
  } catch {
    return {}
  }
}

function resolveBase({ projectRoot, root, webDir } = {}) {
  const explicit = projectRoot ?? root
  if (webDir && path.isAbsolute(String(webDir))) {
    const web = path.normalize(String(webDir))
    const project = explicit ? path.resolve(explicit) : path.dirname(web)
    return { project, web }
  }
  const project = explicit ? path.resolve(explicit) : process.cwd()
  return { project, web: resolveWebDir(project, webDir ?? 'cobweb') }
}

// 生成应有的索引文件：根 index.md + 每个顶层目录一份 index.md。
// 根索引的 title/description 优先跟 Overview 走；上一版根 frontmatter 里的扩展键保留。
// 和实际文件不一致，就是“索引过期”（check 会报）。
function buildExpectedIndexes(entries, prev, project) {
  const rootEntries = []
  const dirs = new Map()
  for (const e of entries) {
    const dir = path.posix.dirname(e.rel)
    if (dir === '.' || dir === '') {
      rootEntries.push(e)
      continue
    }
    const key = dir.split('/')[0]
    if (!dirs.has(key)) dirs.set(key, [])
    dirs.get(key).push(e)
  }

  const expected = new Map()
  const overview = entries.filter((e) => e.type === 'Overview').sort(byRel)[0]
  const overviewTitle = overview ? cleanDesc(overview.title) : ''
  const overviewDesc = overview ? cleanDesc(overview.desc) : ''
  const prevTitle = cleanDesc(prev.title)
  const prevDesc = cleanDesc(prev.description)
  const title = overviewTitle || prevTitle || path.basename(project) || '项目知识网'
  const description = overviewDesc || prevDesc || '项目知识网：让 Agent 和人像读知识库一样读这个项目。'

  // 根 frontmatter：okf_version 必须是带引号的字符串 "0.3"，否则 YAML 会读成浮点数。
  const front = { ...prev, okf_version: '0.3', cobweb_version: WEB_VERSION, title, description }
  let rootMd = serializeFrontmatter(front)
  if (rootEntries.length) {
    rootMd += '\n# 概念\n'
    for (const e of [...rootEntries].sort(byTypeRel)) rootMd += entryLine(e.rel, e.title, e.desc)
  }
  if (dirs.size) {
    rootMd += '\n# 子目录\n'
    for (const key of [...dirs.keys()].sort()) {
      const list = dirs.get(key)
      const counts = new Map()
      for (const e of list) counts.set(e.type || '?', (counts.get(e.type || '?') ?? 0) + 1)
      const detail = [...counts.entries()]
        .sort((a, b) => typeOrder(a[0]) - typeOrder(b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
        .map(([t, n]) => `${t} ${n}`)
        .join(' · ')
      rootMd += `* [${cleanTitle(dirLabel(key))}](${encodePath(`${key}/index.md`)}) - ${list.length} 条（${detail}）\n`
    }
  }
  if (!rootEntries.length && !dirs.size) rootMd += '\n（还没有概念。）\n'
  expected.set('index.md', rootMd)

  for (const [key, list] of [...dirs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    let md = `# ${dirLabel(key)}\n\n`
    for (const e of [...list].sort(byRel)) md += entryLine(path.posix.relative(key, e.rel), e.title, e.desc)
    expected.set(`${key}/index.md`, md)
  }
  return expected
}

// 读盘版（check/rebuildIndexes 用）；write 事务用 buildExpectedIndexes 在内存里把新概念也算进去。
export function expectedIndexes({ webDir, projectRoot, root } = {}) {
  const { project, web } = resolveBase({ projectRoot, root, webDir })
  const { concepts } = scanWeb(web)
  const entries = [...concepts.entries()].map(([rel, { meta, body }]) => entryOf(rel, meta, body))
  return buildExpectedIndexes(entries, readRootMeta(web), project)
}

export function rebuildIndexes({ webDir, projectRoot, root } = {}) {
  const { project, web } = resolveBase({ projectRoot, root, webDir })
  fs.mkdirSync(web, { recursive: true })
  const expected = expectedIndexes({ webDir: web, projectRoot: project })
  for (const [rel, content] of expected) writeAtomic(path.join(web, rel), content)

  // 顶层目录里已经没有概念时，旧的目录索引不该留着（否则它指向已删除的概念，lint 会 FAIL）。
  // assets/ 是资产区，不归工具管，不删。
  for (const { rel, full } of walkMd(web)) {
    if (path.posix.basename(rel) !== 'index.md' || rel === 'index.md') continue
    if (expected.has(rel) || rel.split('/').includes('assets')) continue
    try {
      fs.unlinkSync(full)
    } catch {
      /* 删不掉不影响写盘；check 会报多余的索引 */
    }
  }
  return [...expected.keys()]
}

export function dateString(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10)
}

// 把“今天”的日志行并进已有日志。正常路径直接用 bundle.js 的 appendLog；
// 只有写入日期比日志最新一节还早（时钟回拨/补写旧日期）时，appendLog 的“永远置顶”
// 会破坏“最新在上”，这里按日期降序插回正确位置。
function mergeLogDay(existing, today, lines) {
  const sections = new Map()
  let current = null
  for (const raw of asString(existing).split(/\r?\n/)) {
    const m = raw.match(/^## (\d{4}-\d{2}-\d{2})$/)
    if (m) {
      current = m[1]
      if (!sections.has(current)) sections.set(current, [])
      continue
    }
    if (!current) continue
    if (raw.trim()) sections.get(current).push(raw.trimEnd())
  }
  const cur = sections.get(today) ?? []
  sections.set(today, [...lines.map((l) => `- ${l}`), ...cur])
  return (
    [...sections.keys()]
      .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
      .map((d) => `## ${d}\n${sections.get(d).join('\n')}`)
      .join('\n\n') + '\n'
  )
}

function appendLogFile(web, today, lines) {
  const p = path.join(web, 'log.md')
  const prev = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''
  const dates = [...prev.matchAll(/^## (\d{4}-\d{2}-\d{2})$/gm)].map((m) => m[1])
  const content = dates.length && today < dates[0] ? mergeLogDay(prev, today, lines) : appendLog(prev, today, lines)
  writeAtomic(p, content)
}

// stable 的信任必须与索引/检查用的 tierOf 同一把尺：只有 generated.at 之后的人确认才算 human-reviewed。
// 旧 verified（早于本次 generated.at）不能让 agent 改写后的 stable 继续 stable。
function hasHumanVerified(meta) {
  return tierOf(meta) === 'human-reviewed'
}

// ── 写事务 / 冲突 / 日志（P4 §4） ─────────────────────────────────────

function snapshotOf(files) {
  return files.map((file) => ({ file, prev: fs.existsSync(file) ? fs.readFileSync(file) : null }))
}

// 按逆序恢复旧字节 / 删除本次新建的文件；返回 { ok, partial }。
function restoreSnapshot(snaps, writeFn) {
  let ok = true
  const partial = []
  for (const s of [...snaps].reverse()) {
    try {
      if (s.prev == null) {
        if (fs.existsSync(s.file)) fs.unlinkSync(s.file)
      } else writeFn(s.file, s.prev)
    } catch {
      ok = false
      partial.push(s.file)
    }
  }
  return { ok, partial }
}

function commitFailure(e, restore) {
  const err = new Error(
    restore.ok
      ? `E_COMMIT 写入失败，已回滚到写前状态：${e?.message ?? e}`
      : `E_COMMIT_PARTIAL 写入失败且回滚失败（由 check 或下次写自愈）：${e?.message ?? e}`,
  )
  err.code = restore.ok ? 'E_COMMIT' : 'E_COMMIT_PARTIAL'
  if (!restore.ok) err.partial = restore.partial
  err.cause = e
  return err
}

function applyOps(ops, writeFn) {
  for (const op of ops) {
    if (op.delete) {
      if (fs.existsSync(op.file)) fs.unlinkSync(op.file)
    } else writeFn(op.file, op.content)
  }
}

// 冲突检查（P4 §2.3）：空串/格式错 E_ARGS；不符 E_CONFLICT（带当前 generated.at 与 sha256）；不写任何文件。
function checkIfMatch(ifMatch, { full, existing, prevMeta, rel }) {
  if (ifMatch === undefined || ifMatch === null) return 'omitted'
  const expected = typeof ifMatch === 'string' ? ifMatch.trim() : ''
  if (!expected) throw codeError('E_ARGS', 'if_match 不能为空串；不传表示不做乐观冲突检查')
  const isSha = /^sha256:[0-9a-f]{64}$/.test(expected)
  if (!isSha && !parseTimestamp(expected)) {
    throw codeError('E_ARGS', `if_match 只接受现有文件的 generated.at 或 sha256:<64hex>：${expected}`)
  }
  const raw = existing ? fs.readFileSync(full) : null
  const actual = raw ? `sha256:${sha256hex(raw)}` : null
  const curAt = existing ? asString(prevMeta?.generated?.at) : null
  const matched = Boolean(existing) && (isSha ? expected === actual : expected === curAt)
  if (!matched) {
    const issues = [
      {
        level: 'FAIL',
        code: 'E_CONFLICT',
        path: rel,
        message: `if_match 与当前文件不符（期望 ${expected}；当前 generated.at=${curAt ?? 'null'}，sha256=${actual ?? 'null'}）；请重读后带新 if_match 重写，不自动重试`,
      },
    ]
    throw failError(issues, {
      code: 'E_CONFLICT',
      path: rel,
      expected,
      actual,
      current_generated_at: curAt,
      current_sha256: actual,
    })
  }
  return 'matched'
}

function nextLogContent(web, today, lines) {
  const p = path.join(web, 'log.md')
  const prev = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''
  const dates = [...prev.matchAll(/^## (\d{4}-\d{2}-\d{2})$/gm)].map((m) => m[1])
  return dates.length && today < dates[0] ? mergeLogDay(prev, today, lines) : appendLog(prev, today, lines)
}

// 索引操作：期望索引写入 + 多余目录索引删除（assets/ 不归工具管）。
function indexOps(web, concepts, project) {
  const entries = [...concepts.entries()].map(([rel, { meta, body }]) => entryOf(rel, meta, body))
  const expected = buildExpectedIndexes(entries, readRootMeta(web), project)
  const ops = []
  for (const [rel, content] of expected) ops.push({ file: path.join(web, rel), content })
  for (const { rel, full } of walkMd(web)) {
    if (path.posix.basename(rel) !== 'index.md' || rel === 'index.md') continue
    if (expected.has(rel) || rel.split('/').includes('assets')) continue
    ops.push({ file: full, delete: true })
  }
  return ops
}

// ── 写前加固：influence 版本钉住 / YAML 往返 / 日志字段级变化 ──

const LOG_FIELD_ORDER = [
  'type', 'title', 'description', 'status', 'superseded_by', 'sources', 'paths', 'refs', 'tags', 'anchors',
  'question_key', 'options', 'choice', 'why', 'decided_at', 'influences', 'alternatives', 'outcome', 'review',
]

function isEmptyFieldValue(v) {
  if (v == null) return true
  if (typeof v === 'string') return v.trim() === ''
  if (Array.isArray(v)) return v.length === 0
  return false
}

// 键顺序无关的深度比较；直接 JSON.stringify 会因对象键顺序不同误判。
function canonicalValue(v) {
  if (Array.isArray(v)) return v.map(canonicalValue)
  if (isPlainObject(v)) {
    const out = {}
    for (const k of Object.keys(v).sort()) out[k] = canonicalValue(v[k])
    return out
  }
  return v
}

function sameValue(a, b) {
  return JSON.stringify(canonicalValue(a)) === JSON.stringify(canonicalValue(b))
}

// 对缺失 version 的 influences，按 resolveAnchorRef 解析出的目标版本写回：
// theory → 节点 ID 里的 digest；case → casefile:/snapshot: 版本；project → cobweb: 版本。
// 已写 version（含不合法的空串，交给校验报 E_INFLUENCE_VERSION）不改；无法解析则不写。
// 当前项目自身（project 且 project_id === 当前项目）跳过自动钉：project 版本是整份 cobweb 的摘要，
// 写这条 Decision 本身就会让它变化，钉进去会立刻自引用成"陈旧"；留空，等需要时由写者显式钉。
// 外部 project、theory、case 仍照常自动钉。
function pinInfluenceVersions(meta, rctx) {
  if (!Array.isArray(meta.influences)) return
  meta.influences = meta.influences.map((inf) => {
    if (!isPlainObject(inf)) return inf
    if (inf.version !== undefined && inf.version !== null) return inf
    const node = asString(inf.node).trim()
    if (!node) return inf
    const p = parseRef(node)
    if (!p.ok || p.type === 'url' || p.type === 'legacy') return inf
    const res = resolveAnchorRef(node, rctx)
    if (!res.syntax_ok || !res.resolved) return inf
    const selfProject = res.kind === 'project' && rctx?.project_id != null && res.project_id === rctx.project_id
    if (selfProject) return inf
    const version = res.kind === 'theory' ? res.digest ?? null : res.version ?? null
    if (!version) return inf
    return { ...inf, version }
  })
}

// 序列化结果的期望视图：与 bundle.js 写出规则逐条对应（顶层 null/空数组省略；对象里的 null 省略；
// 数组里的 null/undefined 写成 null；标量保留字符串/布尔/null——number 会被读成字符串，必须报错而不是静默丢类型）。
function yamlExpected(v) {
  if (v == null) return null
  if (Array.isArray(v)) return v.map(yamlExpected)
  if (isPlainObject(v)) {
    const out = {}
    for (const [k, val] of Object.entries(v)) {
      if (val == null) continue
      out[k] = yamlExpected(val)
    }
    return out
  }
  return v
}

function yamlRoundTripExpected(meta) {
  const out = {}
  for (const [k, v] of Object.entries(meta ?? {})) {
    if (v == null) continue
    if (Array.isArray(v) && v.length === 0) continue
    out[k] = yamlExpected(v)
  }
  return out
}

// Date/Map/RegExp 等非普通对象会被 flowMap 写成 {}（类型静默丢失）：严格往返前先点名。
function findNonPlainObject(value, trail = '') {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findNonPlainObject(value[i], trail ? `${trail}[${i}]` : `[${i}]`)
      if (hit) return hit
    }
    return null
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) return trail || 'value'
    for (const [k, v] of Object.entries(value)) {
      const hit = findNonPlainObject(v, trail ? `${trail}.${k}` : k)
      if (hit) return hit
    }
  }
  return null
}

// 序列化后、落盘前：严格 parse-back 并与 meta/body 比对；失败 E_YAML_ROUNDTRIP，零落盘。
function assertYamlRoundTrip(rel, meta, body, serialized) {
  const nonPlain = findNonPlainObject(meta)
  if (nonPlain) {
    const message = `结构化字段 ${nonPlain} 不是普通对象/数组/标量（Date/Map/RegExp 等会被 YAML 写成 {}，无法无损往返）；请转成字符串或普通对象（写前拒绝，未落盘）`
    throw codeError('E_YAML_ROUNDTRIP', message, {
      path: rel,
      issues: [{ level: 'FAIL', code: 'E_YAML_ROUNDTRIP', path: rel, message }],
    })
  }
  const expectedBody = String(body ?? '').replace(/^\n+/, '').trimEnd() + '\n'
  let parsed
  let backBody
  try {
    const doc = splitDocument(serialized)
    if (!doc.hasFrontmatter) throw new Error('序列化结果没有 frontmatter')
    parsed = parseYaml(doc.frontmatter)
    backBody = doc.body
  } catch (e) {
    const message = `序列化结果无法严格读回：${e?.message ?? e}（写前拒绝，未落盘）`
    throw codeError('E_YAML_ROUNDTRIP', message, {
      path: rel,
      issues: [{ level: 'FAIL', code: 'E_YAML_ROUNDTRIP', path: rel, message }],
    })
  }
  const expected = yamlRoundTripExpected(meta)
  const metaOk = isPlainObject(parsed) && sameValue(expected, parsed)
  // splitDocument 在闭合 --- 后保留一个换行：读回正文 = '\n' + 序列化正文。
  const bodyOk = backBody === `\n${expectedBody}`
  if (!metaOk || !bodyOk) {
    const parts = []
    if (!metaOk) {
      const expKeys = Object.keys(expected)
      const gotKeys = isPlainObject(parsed) ? Object.keys(parsed) : []
      parts.push(
        `meta 不能无损往返（写入字段 ${expKeys.join(',') || '无'}；读回字段 ${gotKeys.join(',') || '无'}；number/特殊键名等会被 YAML 读成别的类型或结构，请改成字符串）`,
      )
    }
    if (!bodyOk) parts.push('正文不能无损往返')
    const message = `${parts.join('；')}（写前拒绝，未落盘）`
    throw codeError('E_YAML_ROUNDTRIP', message, {
      path: rel,
      issues: [{ level: 'FAIL', code: 'E_YAML_ROUNDTRIP', path: rel, message }],
    })
  }
}

// 更新时给 log.md 的字段级变化：+新增 / -清空 / ~修改；generated 不算内容变化。
function logFieldChanges(prevMeta, meta, prevBody, nextBody) {
  const tokens = []
  const keys = new Set([...Object.keys(prevMeta ?? {}), ...Object.keys(meta ?? {})])
  const ordered = [
    ...LOG_FIELD_ORDER.filter((k) => keys.has(k)),
    ...[...keys].filter((k) => !LOG_FIELD_ORDER.includes(k)).sort(),
  ]
  for (const k of ordered) {
    if (k === 'generated') continue
    const a = prevMeta?.[k]
    const b = meta?.[k]
    if (isEmptyFieldValue(a) && isEmptyFieldValue(b)) continue
    if (sameValue(a, b)) continue
    if (isEmptyFieldValue(a)) tokens.push(`+${k}`)
    else if (isEmptyFieldValue(b)) tokens.push(`-${k}`)
    else tokens.push(`~${k}`)
  }
  const aBody = String(prevBody ?? '').replace(/^\n+/, '').trimEnd()
  const bBody = String(nextBody ?? '').replace(/^\n+/, '').trimEnd()
  if (aBody !== bBody) tokens.push(!aBody ? '+body' : !bBody ? '-body' : '~body')
  return tokens
}

// 写一条概念（新建或更新）——同步核心；工具层在 withBundleLock 内调用（P4 §2.3）。
//
// 更新时：省略的字段保留原值；unknown 字段、verified、sources 原样保留；
// generated 每次刷新 by/at；status 缺省时写 draft；已有的 stable 只有在 tierOf 仍为
// human-reviewed（generated.at 之后的 human: verified）时才保留，否则 agent 改写后回到 draft。
// Decision 可由 agent 原地修订/删除/改类型（不再有定义字段不可变检查）；influences 缺 version 时自动按目标钉住；
// 类型/状态切换后不再适用的旧字段（决定专属字段、superseded_by）未显式传入时默认去掉，显式传入仍走形状校验。
// 序列化后先严格 parse-back（失败 E_YAML_ROUNDTRIP，零落盘）再校验；校验只对 FAIL 抛、WARN 随结果返回。
// 全部落盘（概念→索引→日志→basis）在失败时回滚。
export function writeConcept({
  webDir,
  projectRoot,
  root: rootArg,
  rel,
  meta: inputMeta = {},
  body,
  now = Date.now(),
  libraryDir = '',
  pluginVersion,
  ifMatch,
  write: writeFn = writeAtomic,
  skipBasis = false,
} = {}) {
  const { project, web } = resolveBase({ projectRoot: projectRoot ?? rootArg, webDir })
  const r = normalizeRel(rel)
  if (!isConceptRel(r)) {
    throw codeError('E_ARGS', `概念路径必须是 cobweb 内的 .md（不能是 index.md/log.md、隐藏文件或 assets/）：${rel}`)
  }
  const rawInput = {
    type: 'type',
    title: 'title',
    description: 'description',
    paths: 'paths',
    refs: 'refs',
    tags: 'tags',
    sources: 'sources',
    anchors: 'anchors',
    question_key: 'question_key',
    options: 'options',
    choice: 'choice',
    why: 'why',
    decided_at: 'decided_at',
    influences: 'influences',
    alternatives: 'alternatives',
    outcome: 'outcome',
    review: 'review',
    status: 'status',
    superseded_by: 'superseded_by',
  }
  const given = isPlainObject(inputMeta) ? inputMeta : {}
  for (const key of Object.keys(given)) {
    if (given[key] === undefined) continue
    if (given[key] === null) {
      throw codeError('E_ARGS', `字段 ${key} 不能传 null；不写即保留原值，数组传 [] 表示清空（outcome/review/decided_at 只能改写新值）`)
    }
  }

  // basis 损坏 → E_BASIS_* 先失败（不写概念/索引/日志）；缺失允许，写后自动建。
  const basisPre = readBasis(project, { webDir: web })
  if (basisPre.present && !basisPre.ok) {
    const first = basisPre.issues[0]
    throw failError(basisPre.issues, { code: first?.code ?? 'E_BASIS_JSON' })
  }

  const { concepts } = scanWeb(web)
  const existing = concepts.get(r)
  const prevMeta = existing?.meta ?? {}

  // 以磁盘当前内容为底合并：只覆盖调用方明确给出的字段（写有效条件：先读回再写）。
  const meta = { ...prevMeta }
  for (const [k, v] of Object.entries(given)) {
    if (v !== undefined) meta[k] = v
  }
  meta.type = asString(meta.type).trim()
  meta.title = asString(meta.title).trim()
  meta.description = asString(meta.description).trim()
  for (const key of ['paths', 'refs', 'tags']) {
    if (Array.isArray(meta[key])) meta[key] = meta[key].map((x) => asString(x).trim())
  }
  for (const key of ['question_key', 'choice', 'why', 'decided_at', 'superseded_by']) {
    if (typeof meta[key] === 'string') meta[key] = meta[key].trim()
  }

  // 类型/状态切换后不再适用的旧字段默认去掉（调用方显式传入的仍交给 validateConcept 形状校验）：
  // - Decision → 非 Decision：旧的决定专属字段不再保留，避免改类型被 E_FIELD_NOT_APPLICABLE 卡住；
  // - deprecated → 非 deprecated：superseded_by 只在 deprecated 时接受，默认清掉以便直接改回。
  if (asString(prevMeta.type).trim() === 'Decision' && meta.type !== 'Decision') {
    for (const k of DECISION_ONLY_FIELDS) {
      if (given[k] === undefined) delete meta[k]
    }
  }
  if (
    asString(prevMeta.status).trim() === 'deprecated' &&
    asString(meta.status).trim() !== 'deprecated' &&
    given.superseded_by === undefined
  ) {
    delete meta.superseded_by
  }

  // 解析上下文：校验与 influence 版本钉住共用。
  const rctx = buildResolveCtx({ root: project, webDir: resolverWebDir(project, web), libraryDir })

  // influence 版本自动钉住（只对 Decision；只补缺失的 version）。
  if (meta.type === 'Decision') pinInfluenceVersions(meta, rctx)

  // generated：总是由本工具署名；保留 generated 里其它未知键。
  // 先刷新 generated 再判 stable：hasHumanVerified 用 tierOf，需要本次 generated.at。
  const prevGen = isPlainObject(prevMeta.generated) ? prevMeta.generated : {}
  meta.generated = { ...prevGen, by: producerOf(pluginVersion), at: new Date(now).toISOString() }

  // status：没写就 draft；stable 若无本轮仍有效的人确认（tierOf === human-reviewed）则回到 draft。
  const rawStatus = asString(meta.status).trim()
  if (!rawStatus) meta.status = 'draft'
  else if (rawStatus === 'stable' && !hasHumanVerified(meta)) meta.status = 'draft'
  else meta.status = rawStatus

  const nextBody = body === undefined ? (existing?.body ?? '') : asString(body ?? '')

  // 结构化字段单行约束（body 例外）：写 YAML 前拦住（P4 §5）。
  const unsafe = findUnsafeString(meta)
  if (unsafe) {
    throw codeError('E_YAML_UNSAFE', `结构化字段 ${unsafe} 含换行或 NUL；只有 body 可以多行（写前拒绝，未落盘）`, {
      issues: [{ level: 'FAIL', code: 'E_YAML_UNSAFE', path: r, message: `字段 ${unsafe} 含换行或 NUL` }],
    })
  }

  // 序列化后、落盘前严格 parse-back：不能无损读回的值写不进去（E_YAML_ROUNDTRIP，零落盘）。
  // 必须在任何写/冲突检查之前；落盘用的就是这里校验过的同一份序列化字节。
  const serialized = serializeConcept(meta, nextBody)
  assertYamlRoundTrip(r, meta, nextBody, serialized)

  // 校验（写 strict）：FAIL 抛、WARN 收集；refs/influences/implements/anchors 走 anchors.js resolver。
  const issues = validateConcept({
    rel: r,
    meta,
    body: nextBody,
    root: project,
    webDir: web,
    libraryDir,
    strictRefs: true,
    ctx: rctx,
    mode: 'write',
  })
  const fails = issues.filter((i) => i.level === 'FAIL')
  if (fails.length) throw failError(issues)
  const warnings = issues.filter((i) => i.level !== 'FAIL')

  // 冲突检查：锁内、写前；不符零落盘。
  const fullPath = path.join(web, r)
  const ifMatchState = checkIfMatch(ifMatch, { full: fullPath, existing, prevMeta, rel: r })

  // 日志：更新时记录字段级变化（+outcome/+review、-refs、~body 等）；新增行保持原格式。
  const logTokens = existing ? logFieldChanges(prevMeta, meta, existing.body, nextBody) : []
  const logLine = `${existing ? '更新' : '新增'}「${meta.title}」${r}${logTokens.length ? `（字段 ${logTokens.join('/')}）` : ''}`

  // 预计算 next-state：概念字节、索引集、日志；basis 由 initBasis 在概念落盘后按盘上扫描并入。
  const nextConcepts = new Map(concepts)
  nextConcepts.set(r, { meta, body: nextBody })
  const ops = [
    { file: fullPath, content: serialized },
    ...indexOps(web, nextConcepts, project),
    { file: path.join(web, 'log.md'), content: nextLogContent(web, dateString(now), [logLine]) },
  ]
  const basisFile = basisPath(project, { webDir: web })
  const snaps = snapshotOf(ops.map((o) => o.file).concat([basisFile]))
  let basisInfo = null
  try {
    applyOps(ops, writeFn)
    if (!skipBasis) basisInfo = initBasis(project, { libraryDir, webDir: web, now })
  } catch (e) {
    if (e?.code === 'E_COMMIT' || e?.code === 'E_COMMIT_PARTIAL') throw e
    throw commitFailure(e, restoreSnapshot(snaps, writeFn))
  }

  // 写后 check（project scope；不重算 readiness 以免每次写都扫库）。
  const check = checkWeb({ root: project, webDir: web, libraryDir, scope: 'project', withReadiness: false })
  const pid = basisInfo?.basis?.project_id ?? check.basis?.project_id ?? null
  const writeWarnings = warnings
  const allWarnings = dedupeIssues([...writeWarnings, ...check.warnings])
  return {
    ok: check.ok,
    project_id: pid,
    path: r,
    rel: r,
    created: !existing,
    removed: false,
    title: meta.title,
    type: meta.type,
    status: meta.status,
    generated: meta.generated,
    basis_created: Boolean(basisInfo?.created),
    basis_updated: basisInfo?.basis_updated ?? { theory: [], cases: [] },
    if_match: ifMatchState,
    root: project,
    web: path.relative(project, web).split(path.sep).join('/') || '.',
    concepts: check.concepts,
    counts: check.counts,
    gaps: check.gaps,
    issues: check.issues,
    warnings: allWarnings,
    notes: [],
  }
}

// 移除一条概念（P4 §2.3/§4）：Decision 也可移除；事务覆盖 概念→索引→日志；basis 不删条目。
export function removeConcept({
  webDir,
  projectRoot,
  root: rootArg,
  rel,
  now = Date.now(),
  ifMatch,
  write: writeFn = writeAtomic,
} = {}) {
  const { project, web } = resolveBase({ projectRoot: projectRoot ?? rootArg, webDir })
  const r = normalizeRel(rel)
  if (!isConceptRel(r)) {
    throw codeError('E_ARGS', `概念路径必须是 cobweb 内的 .md（不能是 index.md/log.md、隐藏文件或 assets/）：${rel}`)
  }
  const { concepts } = scanWeb(web)
  const full = path.join(web, r)
  const existing = concepts.get(r)
  if (!isInside(web, full) || !existing || !fs.existsSync(full)) {
    throw codeError('E_NOT_FOUND', `要移除的概念不存在：${rel}`)
  }
  const prevMeta = existing.meta ?? {}
  const title = asString(prevMeta.title).trim() || path.posix.basename(r, '.md')
  const ifMatchState = checkIfMatch(ifMatch, { full, existing, prevMeta, rel: r })

  const nextConcepts = new Map(concepts)
  nextConcepts.delete(r)
  const ops = [
    { file: full, delete: true },
    ...indexOps(web, nextConcepts, project),
    { file: path.join(web, 'log.md'), content: nextLogContent(web, dateString(now), [`移除「${title}」${r}`]) },
  ]
  const snaps = snapshotOf(ops.map((o) => o.file))
  try {
    applyOps(ops, writeFn)
  } catch (e) {
    throw commitFailure(e, restoreSnapshot(snaps, writeFn))
  }

  const check = checkWeb({ root: project, webDir: web, scope: 'project', withReadiness: false })
  return {
    ok: check.ok,
    removed: true,
    path: r,
    rel: r,
    title,
    if_match: ifMatchState,
    root: project,
    web: path.relative(project, web).split(path.sep).join('/') || '.',
    concepts: check.concepts,
    counts: check.counts,
    gaps: check.gaps,
    issues: check.issues,
    warnings: [...check.warnings],
    notes: [],
  }
}

// ── 案例侧检查（scope=case/all；P2 的 caseCheck 精简版，I2 落地） ────────

function readMetaFile(file) {
  try {
    const { frontmatter, hasFrontmatter } = splitDocument(fs.readFileSync(file, 'utf8'))
    if (!hasFrontmatter) return null
    const m = parseYaml(frontmatter)
    return isPlainObject(m) ? m : null
  } catch {
    return null
  }
}

const TRUST_LABEL_ZH = { 'human-reviewed': '人已确认', 'machine-confirmed': '机器确认', unverified: '未核实' }

function dirTrustSummary(dir) {
  let names = []
  try {
    names = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith('.md') && d.name !== 'index.md' && !d.name.startsWith('.'))
      .map((d) => d.name)
  } catch {
    return null
  }
  let live = 0
  let dep = 0
  const tier = { human: 0, machine: 0, unverified: 0 }
  for (const n of names) {
    const m = readMetaFile(path.join(dir, n))
    if (!m) continue
    if (String(m.status ?? '').trim() === 'deprecated') {
      dep++
      continue
    }
    live++
    const t = tierOf(m)
    if (t === 'human-reviewed') tier.human++
    else if (t === 'machine-confirmed') tier.machine++
    else tier.unverified++
  }
  const parts = [`${live} 条`]
  if (tier.human) parts.push(`人确认 ${tier.human}`)
  if (tier.machine) parts.push(`机器确认 ${tier.machine}`)
  if (tier.unverified) parts.push(`未核实 ${tier.unverified}`)
  if (dep) parts.push(`已弃用 ${dep}`)
  return parts.join(' · ')
}

// 索引信任层过期（P2 §0.1：实测 5 处/3 文件）：索引文字（人已确认/机器确认/未核实）与 tierOf 不符。
// 只读：按文字 vs tierOf 检测，不改写任何库文件。
export function checkIndexTrust(libraryDir) {
  const lib = String(libraryDir ?? '').trim()
  const issues = []
  if (!lib) return issues
  const packsDir = path.join(path.resolve(lib), 'packs')
  let packs = []
  try {
    packs = fs
      .readdirSync(packsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.isSymbolicLink())
      .map((d) => d.name)
      .sort()
  } catch {
    return issues
  }
  for (const pack of packs) {
    const packDir = path.join(packsDir, pack)
    if (!fs.existsSync(path.join(packDir, 'index.md'))) continue
    for (const sub of ['cases', 'blueprints']) {
      const dir = path.join(packDir, sub)
      const idx = path.join(dir, 'index.md')
      if (!fs.existsSync(idx)) continue
      let text = ''
      try {
        text = fs.readFileSync(idx, 'utf8')
      } catch {
        continue
      }
      for (const line of text.split(/\r?\n/)) {
        const m = /^\* \[[^\]]*\]\(([^)]+)\) - .*（(人已确认|机器确认|未核实)）\s*$/.exec(line)
        if (!m) continue
        const target = decodePath(m[1].split('#')[0])
        if (target.includes('/') || !target.endsWith('.md')) continue
        const meta = readMetaFile(path.join(dir, target))
        if (!meta) continue
        const actual = TRUST_LABEL_ZH[tierOf(meta)] ?? '未核实'
        if (actual !== m[2]) {
          issues.push({
            level: 'WARN',
            code: 'W_INDEX_TRUST_STALE',
            path: `${pack}/${sub}/index.md`,
            message: `索引信任层过期：${m[1]} 标「${m[2]}」，实际 tierOf=${actual}（不自动改；重建索引会改库字节，先核对）`,
          })
        }
      }
    }
    let rootText = ''
    try {
      rootText = fs.readFileSync(path.join(packDir, 'index.md'), 'utf8')
    } catch {
      continue
    }
    for (const line of rootText.split(/\r?\n/)) {
      const m = /^\* \[[^\]]*\]\((cases|blueprints)\/index\.md\) - (.+)$/.exec(line)
      if (!m) continue
      const actual = dirTrustSummary(path.join(packDir, m[1]))
      if (actual != null && actual !== m[2].trim()) {
        issues.push({
          level: 'WARN',
          code: 'W_INDEX_TRUST_STALE',
          path: `${pack}/index.md`,
          message: `索引汇总过期：${m[1]} 写「${m[2].trim()}」，实际「${actual}」（不自动改）`,
        })
      }
    }
  }
  return issues
}

// 案例侧检查（scope=case/all）：发现层 + loadCase + validateCase + 旧决定 W_DECISION_INCOMPLETE + 索引信任。
// 只读；不做 freeze/add；不写 activity/overlay；ok 只表示无 FAIL。
export function checkCases({ libraryDir = '', casesRegistry, annotations } = {}) {
  const lib = String(libraryDir ?? '').trim()
  const libAbs = lib ? path.resolve(lib) : ''
  const issues = []
  const notes = []
  // 纯案例库（只有 cases/、没有 packs/）也要检查；packs 与 cases 都不存在才跳过。
  const hasPacks = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'packs'))
  const hasCases = Boolean(libAbs) && fs.existsSync(path.join(libAbs, 'cases'))
  if (!libAbs || (!hasPacks && !hasCases)) {
    if (libAbs) notes.push('库目录不存在或没有 packs/cases（只读，不创建）')
    else notes.push('未配置库目录：跳过案例检查')
    return { issues, notes }
  }
  const cr = casesRegistry !== undefined ? casesRegistry : (() => { const r = readCasesRegistry(); return r.ok ? (r.present ? r.registry : null) : null })()
  const disc = discoverCases({ libraryDir: libAbs, registry: cr, annotations, scanMisplaced: true })
  issues.push(...disc.issues)
  for (const u of disc.unreadable ?? []) {
    if (!issues.some((i) => i.code === u.code && i.path === u.path)) {
      issues.push({ level: 'FAIL', code: u.code, path: u.path ?? u.ref ?? u.kind, message: u.message })
    }
  }
  for (const rec of disc.cases) {
    const loaded = loadCase(rec, { libraryDir: libAbs, registry: cr, discovered: disc, includeInferred: true, validateAnchors: true })
    if (!loaded.found) {
      issues.push({ level: 'FAIL', code: 'E_CASE_INCOMPLETE', path: rec.legacy_ref ?? `cases/${rec.case_id}`, message: '案例发现后加载失败' })
      continue
    }
    const disp = loaded.legacy_ref ?? (loaded.source_kind === 'in-lib' ? `cases/${loaded.case_id}/case.md` : loaded.rel || 'case.md')
    issues.push(...loaded.issues)
    // 旧/新决定缺声明 question_key：只 WARN（sidecar 推断不计声明）；旧 12 实测 6 条。
    for (const d of loaded.decisions ?? []) {
      if (!nonEmpty(d.declared?.question_key)) {
        issues.push({
          level: 'WARN',
          code: 'W_DECISION_INCOMPLETE',
          path: disp,
          message: `案例决定 ${d.id} 缺声明的 question_key（旧案例兼容；sidecar 推断不计声明）`,
        })
      }
    }
    // 旧式/新式结构校验（schema.js validateCase 分叉）：旧 12 应 0 issues。
    try {
      const raw = fs.readFileSync(loaded.file, 'utf8')
      const parsed = parseCase(raw, disp)
      const ctx = { caseDir: loaded.legacy_ref ? loaded.root : loaded.dir, strict: false }
      issues.push(...validateCase(parsed, disp, ctx))
    } catch (e) {
      notes.push(`validateCase(${disp}) 失败：${e?.message ?? e}`)
    }
  }
  issues.push(...checkIndexTrust(libAbs))
  return { issues: dedupeIssues(issues), notes }
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// 宽松地看“这条日志行有没有提到某个概念路径”：既认工具写的 `- 新增「标题」路径`，
// 也认带字段级变化的 `- 更新「标题」路径（字段 +outcome/+review）` 以及手写的 `- 新增 路径` / `- 路径`
// （日志行格式不是规范强制，只有日期标题是）。
function lineMentions(line, rel) {
  const re = new RegExp(`(?:^|[\\s「」\`'\"（(\\[《])${escapeRegExp(rel)}(?:$|[\\s」\`'\"（）)\\]》，。；;])`)
  return re.test(line)
}

function validateLog(content, conceptEntries) {
  const out = []
  const { hasFrontmatter, body } = splitDocument(content)
  if (hasFrontmatter) out.push(issue('E_LOG_FRONTMATTER', 'log.md', 'log.md 不得带 frontmatter'))
  const dates = []
  const mentioned = new Set()
  const lines = []
  for (const raw of body.split(/\r?\n/)) {
    const t = raw.trim()
    if (t.startsWith('##')) {
      const m = t.match(/^## (\d{4}-\d{2}-\d{2})$/)
      if (!m) {
        out.push(issue('E_LOG_SHAPE', 'log.md', `日志标题应为 '## YYYY-MM-DD'：${t.slice(0, 30)}`))
        continue
      }
      dates.push(m[1])
      continue
    }
    const m = t.match(/^- (?:新增|更新|移除)「.*」(.+)$/)
    if (m) mentioned.add(m[1].trim())
    if (t.startsWith('- ')) lines.push(t)
  }
  for (let i = 1; i < dates.length; i++) {
    if (dates[i] >= dates[i - 1]) {
      out.push(issue('E_LOG_ORDER', 'log.md', `日志必须最新在上：${dates[i - 1]} 之后出现 ${dates[i]}`))
      break
    }
  }
  for (const { rel, at } of conceptEntries) {
    if (!mentioned.has(rel) && !lines.some((line) => lineMentions(line, rel))) {
      out.push(issue('E_LOG_STALE', 'log.md', `日志没有记录当前概念：${rel}（用 cobweb_write 写一次即可补上）`))
      continue
    }
    // 概念的 generated.at 比日志最新一节还新：日志落后了（例如手写了概念但没记日志）。
    const genAt = parseTimestamp(asString(at))
    if (genAt && dates.length && genAt.toISOString().slice(0, 10) > dates[0]) {
      out.push(
        issue(
          'E_LOG_STALE',
          'log.md',
          `日志最新日期 ${dates[0]} 早于概念 ${rel} 的生成日期 ${genAt.toISOString().slice(0, 10)}（用 cobweb_write 写一次即可补上）`,
        ),
      )
    }
  }
  return out
}

// 体检：只报结构问题与空类，不判断内容对错，不产出可签字的验收记录。
// 'ok' 只表示“本 scope 没有结构错误”，不是内容通过了验收。
// scope=project（默认）只含项目概念/锚点/Decision/refs/basis；case/all 才含旧案例 WARN；data_readiness 始终全量。
export function checkWeb({ root, webDir, libraryDir = '', scope = 'project', withReadiness = true } = {}) {
  const { project, web } = resolveBase({ projectRoot: root, webDir: webDir ?? 'cobweb' })
  const webRel = path.relative(project, web).split(path.sep).join('/') || '.'
  const scopeNorm = ['project', 'case', 'all'].includes(scope) ? scope : 'project'
  const checked = { project: scopeNorm !== 'case', cases: scopeNorm !== 'project' }
  const notes = []
  let issues = []
  const counts = {}
  for (const t of CONCEPT_TYPES) counts[t] = 0
  const gapsAll = () => CONCEPT_TYPES.filter((t) => counts[t] === 0)
  const webExists = fs.existsSync(web)
  let conceptCount = 0
  const lib = String(libraryDir ?? '').trim()
  const cr = readCasesRegistry()
  const casesReg = cr.ok ? (cr.present ? cr.registry : null) : null
  let basisInfo = { present: false, project_id: null, updated_at: null, counts: { theory: 0, cases: 0 }, stale: { theory: [], cases: [] } }
  let projectId = null
  const rctx = buildResolveCtx({ root: project, webDir: resolverWebDir(project, web), libraryDir: lib, casesRegistry: casesReg })

  if (checked.project) {
    if (!webExists) {
      issues.push({ level: 'FAIL', code: 'E_NO_WEB', path: webRel, message: '还没有项目知识网；先写一条 overview.md（用 cobweb_write）' })
    } else {
      const { concepts, errors } = scanWeb(web)
      conceptCount = concepts.size
      issues.push(...errors.map((e) => ({ level: 'FAIL', ...e })))

      for (const [rel, { meta, body }] of concepts) {
        const type = asString(meta?.type).trim()
        if (CONCEPT_TYPES.includes(type)) counts[type] += 1
        else if (type) counts[type] = (counts[type] ?? 0) + 1
        issues.push(...validateConcept({ rel, meta, body, root: project, webDir: web, libraryDir: lib, strictRefs: false, ctx: rctx }))
      }

      // 索引：缺 / 过期 / 多余
      const expected = expectedIndexes({ projectRoot: project, webDir: web })
      for (const [rel, content] of expected) {
        const p = path.join(web, rel)
        if (!fs.existsSync(p)) {
          issues.push({ level: 'FAIL', code: 'E_INDEX_MISSING', path: rel, message: '索引文件缺失（用 cobweb_write 写一次即可重建）' })
        } else if (fs.readFileSync(p, 'utf8') !== content) {
          issues.push({ level: 'FAIL', code: 'E_INDEX_STALE', path: rel, message: '索引不是最新的（用 cobweb_write 写一次即可重建）' })
        }
      }
      for (const { rel } of walkMd(web)) {
        if (path.posix.basename(rel) !== 'index.md' || rel === 'index.md') continue
        if (expected.has(rel) || rel.split('/').includes('assets')) continue
        issues.push({
          level: 'FAIL',
          code: 'E_INDEX_STALE',
          path: rel,
          message: '多余的目录索引：该目录已没有概念（用 cobweb_write 写一次即可清理）',
        })
      }

      // 日志：缺 / 形状 / 顺序 / 落后于当前概念
      const logPath = path.join(web, 'log.md')
      if (fs.existsSync(logPath)) {
        const conceptEntries = [...concepts.entries()]
          .map(([rel, { meta }]) => ({ rel, at: asString(meta?.generated?.at) }))
          .sort((a, b) => (a.rel < b.rel ? -1 : 1))
        issues.push(...validateLog(fs.readFileSync(logPath, 'utf8'), conceptEntries))
      } else if (concepts.size > 0) {
        issues.push({ level: 'FAIL', code: 'E_LOG_MISSING', path: 'log.md', message: '有概念但没有 log.md（用 cobweb_write 写一次即可重建）' })
      }
    }

    // basis 对账（缺失只 WARN；损坏 E_BASIS_* FAIL；引用按记录版本对账）。
    const bcheck = checkBasis(project, { libraryDir: lib, registry: casesReg, projectsRegistry: rctx.projects, webDir: web })
    issues.push(...bcheck.issues)
    basisInfo = {
      present: bcheck.present,
      project_id: bcheck.project_id ?? null,
      updated_at: bcheck.updated_at ?? null,
      counts: bcheck.counts ?? { theory: 0, cases: 0 },
      stale: bcheck.stale ?? { theory: [], cases: [] },
    }
    projectId = bcheck.project_id ?? null
  }

  if (checked.cases) {
    const caseRes = checkCases({ libraryDir: lib, casesRegistry: casesReg, annotations: rctx.annotations })
    issues.push(...caseRes.issues)
    notes.push(...caseRes.notes)
  }

  let dataReadiness = null
  if (withReadiness) {
    try {
      dataReadiness = computeReadiness({
        projectRoot: checked.project ? project : null,
        libraryDir: lib,
        casesRegistry: casesReg,
        registry: rctx.projects,
        annotations: rctx.annotations,
      })
    } catch (e) {
      notes.push(`data_readiness 计算失败：${e?.message ?? e}`)
    }
  }

  issues = dedupeIssues(issues)
  const warnings = issues.filter((i) => i.level !== 'FAIL')
  const out = {
    ok: !issues.some((i) => i.level === 'FAIL'),
    root: project,
    web: webRel,
    scope: scopeNorm,
    checked,
    concepts: conceptCount,
    counts,
    gaps: gapsAll(),
    issues,
    warnings,
    basis: basisInfo,
    data_readiness: dataReadiness,
    notes,
  }
  if (projectId) out.project_id = projectId
  return out
}
