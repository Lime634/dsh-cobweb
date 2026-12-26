// 案例发现 / 加载 / 旧案例 sidecar 标注 / 理论节点（P1 §2.1/§2.5、P2）。
//
// 三种案例来源（P2 §1.1）：
//   - 旧式：`<lib>/packs/<pack>/cases/<name>.md`（无 snapshot；type: Case；ID = c-+sha256("legacy:<pack>/<rel>")[:10]）；
//   - 库内新式：`<lib>/cases/<id>/{case.md,assets/src/**}`（snapshot 存在；目录名 = case_id）；
//   - 外部注册：registry `cases.json` 的 root（`<root>/case.md`，有 snapshot；目录名可 ≠ case_id）。
// 理论节点 = 包 digest 文件集 ∩ `type` 非空且 ∉ {Case, Blueprint}；Case/Blueprint 不进 theory。
// 旧 12 案例文件与库只读；annotations 只读、只作 inferred，不改 tierOf、不进 declared。
//
// 只读函数不调用 ensureLibrary/listPacks、不建目录；坏文件返回结构化 issues，不崩。

import fs from 'node:fs'
import path from 'node:path'

import {
  isPlainObject,
  isCaseId,
  isNewCaseId,
  isDigest,
  isRfc3339,
  isQuestionKey,
  parseRef,
  parseLegacyRef,
  legacyCaseEntries,
  legacyCaseId,
  caseFileSha256,
  caseFileVersion,
  snapshotFingerprint,
  snapshotEntries,
  digestEntries,
  buildTheoryId,
  isTheoryRel,
  isPackName,
  isHttpUrl,
} from './ids.js'
import { validateAnchors, inspectAnchor, inspectAt, resolveAnchorRef } from './anchors.js'
import { quoteInSource, splitDocument } from '../text.js'
import { MIN_QUOTE_CHARS } from '../quotes.js'
import { parseYaml } from '../yaml.js'
import { tierOf, TRUST_LABEL } from '../bundle.js'
import { readCasesRegistry } from './state.js'

export const ANNOTATIONS_SCHEMA = 'dsh-cobweb/annotations@1'
export const ANNOTATIONS_REL = 'cases/annotations.json'
export const CASE_ROLES = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
export const CASE_ANNOTATION_FIELDS = ['question_key', 'options', 'alternatives', 'influences']
const VALID_BY = /^(?:human|ai):.+$/

const E = (code, pathValue, message) => ({ level: String(code).startsWith('W_') ? 'WARN' : 'FAIL', code, path: pathValue, message })
const fail = (issues, code, p, message) => issues.push(E(code, p, message))
const err = (issues) => issues.some((i) => i.level === 'FAIL')
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o ?? {}, k)
const oneLine = (v) => typeof v === 'string' && !/[\r\n]/.test(v)

function isSymlink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink()
  } catch {
    return false
  }
}

// 安全解析包内文件：不跟符号链接、不越界、必须是普通文件；失败返回 null。
function safeUnder(baseDir, rel) {
  const base = path.resolve(String(baseDir ?? ''))
  const raw = String(rel ?? '').trim()
  if (!raw || raw.startsWith('/') || raw.includes('\\')) return null
  const segs = []
  for (const s of raw.split('/')) {
    if (s === '' || s === '.') continue
    if (s === '..') return null
    segs.push(s)
  }
  if (!segs.length) return null
  let cur = base
  for (let i = 0; i < segs.length; i++) {
    cur = path.join(cur, segs[i])
    let st
    try {
      st = fs.lstatSync(cur)
    } catch {
      return null
    }
    if (st.isSymbolicLink()) return null
    if (i < segs.length - 1) {
      if (!st.isDirectory()) return null
    } else if (!st.isFile()) return null
  }
  const relCheck = path.relative(base, cur)
  if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) return null
  return cur
}

function readFrontmatter(file) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    return { ok: false, error: `读不到：${e?.message ?? e}`, code: 'E_READ' }
  }
  const { frontmatter, body, hasFrontmatter } = splitDocument(text)
  if (!hasFrontmatter) return { ok: false, error: '缺少 --- frontmatter', code: 'E_CASE_INCOMPLETE', text, body }
  let meta
  try {
    meta = parseYaml(frontmatter)
  } catch (e) {
    return { ok: false, error: `frontmatter 解析失败：${e?.message ?? e}`, code: 'E_CASE_INCOMPLETE', text, body }
  }
  if (!isPlainObject(meta)) return { ok: false, error: 'frontmatter 必须是映射', code: 'E_CASE_INCOMPLETE', text, body }
  return { ok: true, meta, body, text }
}

// 信任只由 tierOf 计算（P1 §0-9）；stale = 有 verified 但都早于 generated.at。
export function trustOf(meta) {
  const tier = tierOf(meta)
  const verified = (Array.isArray(meta?.verified) ? meta.verified : []).filter(isPlainObject)
  const genMs = Date.parse(String(meta?.generated?.at ?? ''))
  const cur = verified.filter((v) => {
    const t = Date.parse(String(v?.at ?? ''))
    return !Number.isNaN(t) && !Number.isNaN(genMs) && t >= genMs
  })
  const pick = cur.length
    ? cur.reduce((a, b) => (Date.parse(String(b.at)) >= Date.parse(String(a.at)) ? b : a))
    : verified.length
      ? verified[verified.length - 1]
      : null
  const out = { tier, label: TRUST_LABEL[tier] ?? tier }
  if (pick) {
    if (pick.by != null) out.by = String(pick.by)
    if (pick.at != null) out.at = String(pick.at)
  }
  out.stale = verified.length > 0 && cur.length === 0
  return out
}

// ── 旧案例 annotations sidecar（只读；只用于旧式案例） ─────────────────

export function annotationsPath(lib) {
  return path.join(path.resolve(String(lib ?? '')), 'cases', 'annotations.json')
}

/**
 * 读 `<lib>/cases/annotations.json`（只做 JSON + 顶层形状检查；逐项校验交给 validateAnnotations）。
 * 返回 { ok, present, annotations, issues, path }；缺失不是错误。
 */
export function readAnnotations(lib) {
  const file = annotationsPath(lib)
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, present: false, annotations: null, issues: [], path: file }
    return {
      ok: false,
      present: false,
      annotations: null,
      issues: [E('E_ANNOTATION_SHAPE', ANNOTATIONS_REL, `读不到 annotations.json：${e?.message ?? e}`)],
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
      annotations: null,
      issues: [E('E_ANNOTATION_SHAPE', ANNOTATIONS_REL, `annotations.json 不是合法 JSON：${e?.message ?? e}`)],
      path: file,
    }
  }
  const issues = []
  if (!isPlainObject(raw)) fail(issues, 'E_ANNOTATION_SHAPE', ANNOTATIONS_REL, 'annotations.json 必须是对象')
  else {
    if (raw.schema !== ANNOTATIONS_SCHEMA) {
      fail(issues, 'E_ANNOTATION_SHAPE', ANNOTATIONS_REL, `schema 应为 ${ANNOTATIONS_SCHEMA}，实际是 '${raw.schema}'`)
    }
    if (!Array.isArray(raw.cases)) fail(issues, 'E_ANNOTATION_SHAPE', ANNOTATIONS_REL, 'cases 必须是数组')
  }
  return {
    ok: issues.length === 0,
    present: true,
    annotations: issues.length === 0 ? raw : null,
    issues,
    path: file,
  }
}

function annotationRaw(ctx, libAbs) {
  if (ctx && ctx.annotations !== undefined) {
    const a = ctx.annotations
    if (a == null) return null
    if (isPlainObject(a) && Array.isArray(a.cases)) return a
    if (isPlainObject(a) && isPlainObject(a.annotations) && Array.isArray(a.annotations.cases)) return a.annotations
    return null
  }
  if (!libAbs) return null
  const r = readAnnotations(libAbs)
  return r.ok ? r.annotations : null
}

function annotationForLegacy(sidecar, legacyRef, caseId) {
  if (!sidecar || !Array.isArray(sidecar.cases)) return null
  return sidecar.cases.find((c) => isPlainObject(c) && (c.case_ref === legacyRef || (caseId && c.case_id === caseId))) ?? null
}

function annotationCounts(entry) {
  if (!isPlainObject(entry)) return { question_keys: 0, anchors: 0, decisions: 0 }
  return {
    question_keys: Array.isArray(entry.question_keys) ? entry.question_keys.length : 0,
    anchors: Array.isArray(entry.anchors) ? entry.anchors.length : 0,
    decisions: Array.isArray(entry.decisions) ? entry.decisions.length : 0,
  }
}

// 证据：at 必须在包内且行界/标题可定位；quote 同时通过整篇与 at 行段/章节的 quoteInSource。
function checkEvidence(ev, packDir, add, label) {
  if (!isPlainObject(ev)) {
    add('E_ANNOTATION_EVIDENCE', `${label} 必须是 {at, quote} 对象`)
    return
  }
  if (typeof ev.at !== 'string' || !ev.at.trim()) return add('E_ANNOTATION_EVIDENCE', `${label}.at 缺失`)
  if (typeof ev.quote !== 'string' || !ev.quote.trim()) return add('E_ANNOTATION_EVIDENCE', `${label}.quote 缺失`)
  const insp = inspectAt(ev.at, packDir, { allowUrl: false, path: label })
  const failIssue = insp.issues.find((i) => i.level === 'FAIL')
  if (failIssue) return add('E_ANNOTATION_EVIDENCE', `${label}.at 非法：${failIssue.message}`)
  if (insp.fragmentKind === 'text') {
    // 证据 at 只允许 #Lx-Ly 或 #标题（.md 标题）；代码符号不用于证据定位。
    if (!insp.headingFound) return add('E_ANNOTATION_EVIDENCE', `${label}.at 的标题在原文里找不到：'${ev.at}'`)
  }
  const full = insp.text ?? ''
  if (!quoteInSource(ev.quote, full)) {
    return add(
      'E_ANNOTATION_EVIDENCE',
      `${label}.quote 不是原文连续子串（或含省略号、归一化后不足 ${MIN_QUOTE_CHARS} 字符）：'${String(ev.quote).slice(0, 40)}…'`,
    )
  }
  const rangeText = insp.rangeText ?? full
  if (!quoteInSource(ev.quote, rangeText)) {
    return add('E_ANNOTATION_EVIDENCE', `${label}.quote 不落在 evidence.at 指定的行段/章节内：'${ev.at}'`)
  }
}

function checkEvidenceList(list, packDir, add, label, { required = true } = {}) {
  if (!Array.isArray(list)) {
    if (required) add('E_ANNOTATION_EVIDENCE', `${label} 必须是 evidence 数组（至少 1 条）`)
    return
  }
  if (required && list.length === 0) {
    add('E_ANNOTATION_EVIDENCE', `${label} 至少需要 1 条 evidence`)
    return
  }
  list.forEach((ev, i) => checkEvidence(ev, packDir, add, `${label}[${i}]`))
}

function checkAnnotationMeta(item, add, label) {
  if (item.inferred !== true) add('E_ANNOTATION_SHAPE', `${label}.inferred 必填且必须为 true（sidecar 一律推断；作者明示只写进案例文件）`)
  if (typeof item.by !== 'string' || !VALID_BY.test(item.by.trim())) add('E_ANNOTATION_SHAPE', `${label}.by 必填且须为 human:<id> 或 ai:<model>`)
  if (!isRfc3339(item.annotated_at)) add('E_ANNOTATION_SHAPE', `${label}.annotated_at 必填且须为 RFC3339`)
}

/**
 * 校验 annotations sidecar（P1 §2.5、P2 §2.1）。
 * 返回 { ok, issues, present }；issue 码：E_ANNOTATION_SHAPE / E_ANNOTATION_TARGET / E_ANNOTATION_EVIDENCE
 * （锚点片段找不到保留 W_ANCHOR_FRAGMENT_NOT_FOUND；案例锚点 implements 保留 W_FIELD_NOT_APPLICABLE）。
 */
export function validateAnnotations(lib, { annotations, ctx = null } = {}) {
  const libAbs = path.resolve(String(lib ?? ''))
  const issues = []
  const add = (code, message) => issues.push(E(code, ANNOTATIONS_REL, message))
  let raw
  let present = false
  if (annotations !== undefined) {
    if (annotations == null) return { ok: true, issues: [], present: false }
    raw = annotations
    present = true
  } else {
    const r = readAnnotations(libAbs)
    if (!r.ok) return { ok: false, issues: r.issues, present: r.present }
    if (!r.present) return { ok: true, issues: [], present: false }
    raw = r.annotations
    present = true
  }
  if (!isPlainObject(raw)) {
    add('E_ANNOTATION_SHAPE', 'annotations 必须是对象')
    return { ok: false, issues, present }
  }
  if (raw.schema !== ANNOTATIONS_SCHEMA) add('E_ANNOTATION_SHAPE', `schema 应为 ${ANNOTATIONS_SCHEMA}，实际是 '${raw.schema}'`)
  if (!isRfc3339(raw.generated_at)) add('E_ANNOTATION_SHAPE', 'generated_at 必填且须为 RFC3339')
  if (!Array.isArray(raw.cases)) {
    add('E_ANNOTATION_SHAPE', 'cases 必须是数组')
    return { ok: false, issues, present }
  }
  const seenRefs = new Set()
  raw.cases.forEach((entry, ci) => {
    const label0 = `cases[${ci}]`
    if (!isPlainObject(entry)) return add('E_ANNOTATION_SHAPE', `${label0} 必须是对象`)
    const caseRef = typeof entry.case_ref === 'string' ? entry.case_ref.trim() : ''
    const label = caseRef || label0
    const parsed = parseLegacyRef(caseRef)
    if (!parsed || !parsed.rel.startsWith('cases/')) {
      add('E_ANNOTATION_TARGET', `[${label}] case_ref 必须是旧案例 <pack>/cases/<name>.md，实际是 '${caseRef}'`)
      return
    }
    if (seenRefs.has(caseRef)) add('E_ANNOTATION_TARGET', `[${label}] case_ref 重复`)
    seenRefs.add(caseRef)
    if (!isPackName(parsed.pack)) return add('E_ANNOTATION_TARGET', `[${label}] pack 名非法：'${parsed.pack}'`)
    const packDir = path.join(libAbs, 'packs', parsed.pack)
    const fullFile = path.join(libAbs, 'packs', parsed.pack, ...parsed.rel.split('/'))
    const caseFile = safeUnder(packDir, parsed.rel)
    if (!caseFile || !fs.existsSync(fullFile)) return add('E_ANNOTATION_TARGET', `[${label}] 旧案例文件不存在或在包外：${caseRef}`)
    const parsedFile = readFrontmatter(caseFile)
    if (!parsedFile.ok) return add('E_ANNOTATION_TARGET', `[${label}] 读不出旧案例：${parsedFile.error}`)
    const meta = parsedFile.meta
    if (String(meta.type ?? '').trim() !== 'Case') return add('E_ANNOTATION_TARGET', `[${label}] 不是 type: Case 的案例`)
    if (meta.snapshot != null) return add('E_ANNOTATION_TARGET', `[${label}] sidecar 只用于旧式案例（该案例有 snapshot）`)
    const fileDecisions = Array.isArray(meta.decisions) ? meta.decisions : []
    const fileHasAnchors = hasOwn(meta, 'anchors') && meta.anchors != null

    // anchors
    if (hasOwn(entry, 'anchors') && entry.anchors != null) {
      if (!Array.isArray(entry.anchors)) {
        add('E_ANNOTATION_SHAPE', `[${label}] anchors 必须是数组`)
      } else {
        if (fileHasAnchors) {
          add('E_ANNOTATION_TARGET', `[${label}] 旧案例文件已带 anchors，sidecar 不得再加 anchors`)
        } else {
          entry.anchors.forEach((a, ai) => {
            const al = `${label} anchors[${ai}]`
            if (!isPlainObject(a)) return add('E_ANNOTATION_SHAPE', `${al} 必须是对象`)
            checkAnnotationMeta(a, (code, m) => add(code, `${al}: ${m}`), al)
          })
          const anchorIssues = validateAnchors(entry.anchors, packDir, {
            allowUrl: true,
            allowImplements: false,
            rel: ANNOTATIONS_REL,
          })
          for (const it of anchorIssues) {
            if (it.level === 'FAIL' && (it.code === 'E_ANCHOR_SHAPE' || it.code === 'E_ANCHOR_KIND')) {
              add('E_ANNOTATION_SHAPE', `[${label}] anchors: ${it.message}`)
            } else if (it.level === 'FAIL') {
              add('E_ANNOTATION_TARGET', `[${label}] anchors: ${it.message}`)
            } else {
              issues.push({ ...it, path: ANNOTATIONS_REL, message: `[${label}] anchors: ${it.message}` })
            }
          }
        }
      }
    }

    // question_keys（案例级话题键）
    if (hasOwn(entry, 'question_keys') && entry.question_keys != null) {
      if (!Array.isArray(entry.question_keys)) {
        add('E_ANNOTATION_SHAPE', `[${label}] question_keys 必须是数组`)
      } else {
        entry.question_keys.forEach((qk, qi) => {
          const ql = `${label} question_keys[${qi}]`
          if (!isPlainObject(qk)) return add('E_ANNOTATION_SHAPE', `${ql} 必须是对象`)
          checkAnnotationMeta(qk, (code, m) => add(code, `${ql}: ${m}`), ql)
          if (!isQuestionKey(qk.key)) add('E_ANNOTATION_SHAPE', `${ql}.key 非法：'${qk.key}'（2–4 段小写点分，≤64）`)
          checkEvidenceList(qk.evidence, packDir, (code, m) => add(code, `[${ql}] ${m}`), 'evidence')
        })
      }
    }

    // decisions（决定级推断字段；只能挂在已有决定上）
    if (hasOwn(entry, 'decisions') && entry.decisions != null) {
      if (!Array.isArray(entry.decisions)) {
        add('E_ANNOTATION_SHAPE', `[${label}] decisions 必须是数组`)
      } else {
        entry.decisions.forEach((d, di) => {
          const dl = `${label} decisions[${di}]`
          if (!isPlainObject(d)) return add('E_ANNOTATION_SHAPE', `${dl} 必须是对象`)
          checkAnnotationMeta(d, (code, m) => add(code, `${dl}: ${m}`), dl)
          const m = /^d([1-9]\d*)$/.exec(String(d.decision ?? '').trim())
          if (!m) {
            add('E_ANNOTATION_SHAPE', `${dl}.decision 必须是 d1..dN，实际是 '${d.decision}'`)
          } else {
            const n = Number(m[1])
            if (n > fileDecisions.length) {
              add('E_ANNOTATION_TARGET', `${dl}.decision=${d.decision} 不存在：该案例只有 ${fileDecisions.length} 条决定（0 决定的案例不能加决定）`)
            }
          }
          if (!isQuestionKey(d.question_key)) add('E_ANNOTATION_SHAPE', `${dl}.question_key 必填且须合法：'${d.question_key}'`)
          if (d.options != null) {
            if (!Array.isArray(d.options) || d.options.length < 2) {
              add('E_ANNOTATION_SHAPE', `${dl}.options 有则必须是 ≥2 项数组`)
            } else {
              const seen = new Set()
              d.options.forEach((o, oi) => {
                if (typeof o !== 'string' || !o.trim() || !oneLine(o)) add('E_ANNOTATION_SHAPE', `${dl}.options[${oi}] 必须是非空单行字符串`)
                else if (seen.has(o.trim())) add('E_ANNOTATION_SHAPE', `${dl}.options[${oi}] 重复：'${o}'`)
                else seen.add(o.trim())
              })
            }
          }
          if (d.alternatives != null) {
            if (!Array.isArray(d.alternatives)) add('E_ANNOTATION_SHAPE', `${dl}.alternatives 必须是数组`)
            else {
              d.alternatives.forEach((alt, ai) => {
                const al = `${dl}.alternatives[${ai}]`
                if (!isPlainObject(alt)) return add('E_ANNOTATION_SHAPE', `${al} 必须是对象`)
                if (typeof alt.option !== 'string' || !alt.option.trim() || !oneLine(alt.option)) {
                  add('E_ANNOTATION_SHAPE', `${al}.option 必须是非空单行字符串`)
                }
                for (const k of ['rejected_because', 'when_better']) {
                  if (alt[k] != null && (typeof alt[k] !== 'string' || !oneLine(alt[k]))) {
                    add('E_ANNOTATION_SHAPE', `${al}.${k} 必须是单行字符串`)
                  }
                }
                checkEvidenceList(alt.evidence, packDir, (code, m) => add(code, `[${al}] ${m}`), 'evidence')
              })
            }
          }
          if (d.influences != null) {
            if (!Array.isArray(d.influences)) add('E_ANNOTATION_SHAPE', `${dl}.influences 必须是数组`)
            else {
              d.influences.forEach((inf, ii) => {
                const il = `${dl}.influences[${ii}]`
                if (!isPlainObject(inf)) return add('E_ANNOTATION_SHAPE', `${il} 必须是对象`)
                const ref = parseRef(inf.node)
                if (!ref.ok || ref.type === 'url' || ref.type === 'legacy') {
                  add('E_ANNOTATION_SHAPE', `${il}.node 必须是节点/锚点引用（不接受 URL/legacy）：'${inf.node}'`)
                } else if (ctx) {
                  // 仅在给了解析上下文时校验可解析；换机器缺库时不在 sidecar 校验里判死。
                  const r = resolveRefForAnnotation(inf.node, ctx)
                  if (!r) add('E_ANNOTATION_TARGET', `${il}.node 不可解析：'${inf.node}'`)
                }
                if (!CASE_ROLES.includes(inf.role)) add('E_ANNOTATION_SHAPE', `${il}.role 非法：'${inf.role}'（${CASE_ROLES.join(' / ')}）`)
                if (typeof inf.effect !== 'string' || !inf.effect.trim() || !oneLine(inf.effect)) {
                  add('E_ANNOTATION_SHAPE', `${il}.effect 必须是非空单行字符串`)
                }
                if (inf.inferred != null && inf.inferred !== true) add('E_ANNOTATION_SHAPE', `${il}.inferred 写了就必须为 true`)
                if (typeof inf.evidence === 'string') {
                  if (!oneLine(inf.evidence) || !inf.evidence.trim()) add('E_ANNOTATION_SHAPE', `${il}.evidence 必须是非空单行字符串或 evidence 数组`)
                } else {
                  checkEvidenceList(inf.evidence, packDir, (code, m) => add(code, `[${il}] ${m}`), 'evidence')
                }
              })
            }
          }
          checkEvidenceList(d.evidence, packDir, (code, m) => add(code, `[${dl}] ${m}`), 'evidence')
        })
      }
    }
  })
  return { ok: !err(issues), issues, present }
}

function resolveRefForAnnotation(ref, ctx) {
  try {
    const r = resolveAnchorRef(ref, ctx)
    return Boolean(r?.resolved)
  } catch {
    return false
  }
}

// ── 发现 ──────────────────────────────────────────────────────────────

function emptyDiscovery(libAbs, note, issues = [], unreadable = []) {
  return {
    cases: [],
    issues,
    unreadable,
    annotations: { present: false, cases: 0, question_keys: 0, anchors: 0, decisions: 0 },
    library: libAbs || null,
    note: note ?? null,
  }
}

function rawAnnotationsArg(x) {
  if (x == null) return null
  if (isPlainObject(x) && Array.isArray(x.cases)) return x
  if (isPlainObject(x) && isPlainObject(x.annotations) && Array.isArray(x.annotations.cases)) return x.annotations
  return null
}

function annotationSummaryOf(libAbs, annotations) {
  let raw = rawAnnotationsArg(annotations)
  let issues = []
  if (annotations === undefined) {
    const r = readAnnotations(libAbs)
    raw = r.ok ? r.annotations : null
    issues = r.issues
  }
  const out = { present: Boolean(raw), cases: 0, question_keys: 0, anchors: 0, decisions: 0 }
  if (raw) {
    out.cases = raw.cases.length
    for (const c of raw.cases) {
      const n = annotationCounts(c)
      out.question_keys += n.question_keys
      out.anchors += n.anchors
      out.decisions += n.decisions
    }
  }
  return { summary: out, issues }
}

function inLibCaseDirIds(libAbs) {
  const ids = new Set()
  try {
    for (const d of fs.readdirSync(path.join(libAbs, 'cases'), { withFileTypes: true })) {
      if (d.name.startsWith('.') || d.isSymbolicLink() || !d.isDirectory()) continue
      if (isCaseId(d.name)) ids.add(d.name)
    }
  } catch {
    /* 没有 cases 目录 */
  }
  return ids
}

/**
 * 旧式案例（`<lib>/packs/<pack>/cases/*.md`，type: Case；不含 index.md）。
 * 返回 { cases, issues, note? }；只读、不创建目录。
 */
export function listLegacyCases(libraryDir, { reserved = [] } = {}) {
  const lib = String(libraryDir ?? '').trim()
  if (!lib) return { cases: [], issues: [], note: '库目录为空' }
  const libAbs = path.resolve(lib)
  if (!fs.existsSync(path.join(libAbs, 'packs'))) return { cases: [], issues: [], note: '库目录不存在或没有 packs/（只读，不创建）' }
  const issues = []
  const cases = []
  const entries = legacyCaseEntries(libAbs, { reserved })
  for (const e of entries) {
    const parsed = readFrontmatter(e.file)
    if (!parsed.ok) {
      fail(issues, parsed.code ?? 'E_CASE_INCOMPLETE', e.legacy_ref, `旧案例读不出：${parsed.error}`)
      continue
    }
    const meta = parsed.meta
    const type = String(meta.type ?? '').trim()
    if (type !== 'Case') continue // cases/ 下的非 Case 不是案例节点
    if (meta.case_id != null) {
      fail(issues, 'E_CASE_ID', e.legacy_ref, `旧式案例禁止 case_id（旧 ID 由 pack/rel 推导）；实际是 '${meta.case_id}'`)
      continue
    }
    if (e.case_id === undefined) continue
    cases.push({
      case_id: e.case_id,
      source: 'legacy',
      ref: `case:${e.case_id}`,
      legacy_ref: e.legacy_ref,
      pack: e.pack,
      rel: e.rel,
      root: e.dir,
      dir: e.dir,
      file: e.file,
      title: String(meta.title ?? '').trim(),
      description: String(meta.description ?? '').trim(),
      family: String(meta.family ?? '').trim(),
      tier: tierOf(meta),
      status: String(meta.status ?? '').trim(),
      snapshot: meta.snapshot ?? null,
      version: meta.snapshot == null ? (caseFileVersion(e.file) ?? null) : (isDigest(meta.snapshot?.fingerprint) ? `snapshot:${meta.snapshot.fingerprint}` : null),
      legacy: true,
      meta,
    })
  }
  return { cases, issues }
}

/**
 * 发现全部案例（P2 §1.3）：① 旧 packs/* / cases/*.md → ② <lib>/cases/<id>/case.md → ③ registry 外部根。
 * 按 case_id 去重，冲突报 E_CASE_ID（旧 ID 与库内优先，外部跳过）；registry 损坏/root 读不到只 W_CASE_UNRESOLVED。
 * 只读：库不存在返回空集合 + note，不创建目录；不调用 ensureLibrary/listPacks。
 *
 * 返回 { cases, issues, unreadable, annotations:{present,cases,question_keys,anchors,decisions}, library, note }。
 * 每条 case 记录含：case_id/source/ref/legacy_ref/pack/rel/root/dir/file/title/description/family/tier/status/snapshot/meta/annotated。
 */
export function discoverCases({ libraryDir = '', registry, annotations, scanMisplaced = true } = {}) {
  const lib = String(libraryDir ?? '').trim()
  const libAbs = lib ? path.resolve(lib) : ''
  // 纯案例库（只有 cases/<id>/case.md，没有 packs/）也要能发现案例：
  // 发现案例只看库目录；旧的 packs 扫描（旧案例/错放检查）仍只在 packs/ 存在时进行。
  const libDirExists = Boolean(libAbs) && fs.existsSync(libAbs)
  const packsExists = libDirExists && fs.existsSync(path.join(libAbs, 'packs'))
  const issues = []
  const unreadable = []
  const cases = []
  const byId = new Map()
  const seenExternalRoots = new Map()

  // 库不存在：只读不建；仍可读 registry 外部案例。
  let note = null
  if (!libDirExists) note = lib ? '库目录不存在或没有 packs/（只读，不创建）' : '库目录为空'

  // registry（cases.json）：未传时读状态目录；null 表示明确没有。
  let reg = null
  let regCorrupt = false
  if (registry === undefined) {
    if (lib) {
      const r = readCasesRegistry()
      if (r.ok) reg = r.present ? r.registry : null
      else regCorrupt = true
    }
  } else if (registry === null) {
    reg = null
  } else if (Array.isArray(registry)) {
    reg = { schema: 'dsh-cobweb/cases@1', cases: registry }
  } else if (isPlainObject(registry) && Array.isArray(registry.cases)) {
    reg = registry
  } else if (isPlainObject(registry) && isPlainObject(registry.registry) && Array.isArray(registry.registry.cases)) {
    reg = registry.registry
  } else {
    regCorrupt = true
  }
  if (regCorrupt) {
    fail(issues, 'W_CASE_UNRESOLVED', 'cases.json', '案例 registry 损坏/读不到：跳过外部案例（空集合继续）')
  }
  const regCases = Array.isArray(reg?.cases) ? reg.cases.filter(isPlainObject) : []

  // ① 旧式（只在 packs/ 存在时扫描）
  const inLibIds = libDirExists ? inLibCaseDirIds(libAbs) : new Set()
  if (packsExists) {
    const legacy = listLegacyCases(libAbs, { reserved: [...inLibIds] })
    for (const it of legacy.issues) {
      // listLegacyCases 只返回 conflicts/read errors；读不出的进入 unreadable。
      issues.push(it)
      if (it.level === 'FAIL') unreadable.push({ kind: 'case', ref: it.path, path: it.path, code: it.code, message: it.message })
    }
    for (const c of legacy.cases) {
      if (byId.has(c.case_id)) {
        fail(issues, 'E_CASE_ID', c.legacy_ref, `旧案例 ID 冲突：${c.case_id} 已被占用，跳过 ${c.legacy_ref}`)
        unreadable.push({ kind: 'case', ref: c.legacy_ref, path: c.legacy_ref, code: 'E_CASE_ID', message: '旧案例 ID 冲突' })
        continue
      }
      byId.set(c.case_id, c)
      cases.push(c)
    }
  }

  // ② 库内新式 `<lib>/cases/<id>/case.md`（目录名必须 = case_id）；不依赖 packs/
  if (libDirExists) {
    let dirs = []
    try {
      dirs = fs
        .readdirSync(path.join(libAbs, 'cases'), { withFileTypes: true })
        .filter((d) => !d.name.startsWith('.') && d.isDirectory() && !d.isSymbolicLink())
        .map((d) => d.name)
        .sort()
    } catch {
      dirs = []
    }
    for (const name of dirs) {
      const dir = path.join(libAbs, 'cases', name)
      const file = path.join(dir, 'case.md')
      if (!fs.existsSync(file)) {
        if (isCaseId(name)) {
          fail(issues, 'E_CASE_INCOMPLETE', `cases/${name}`, '缺少 case.md；不生成案例节点')
          unreadable.push({ kind: 'case', ref: `cases/${name}`, path: `cases/${name}`, code: 'E_CASE_INCOMPLETE', message: '缺少 case.md' })
        }
        continue
      }
      const parsed = readFrontmatter(file)
      if (!parsed.ok) {
        fail(issues, 'E_CASE_INCOMPLETE', `cases/${name}/case.md`, `读不出 or 坏 frontmatter：${parsed.error}`)
        unreadable.push({ kind: 'case', ref: `cases/${name}/case.md`, path: `cases/${name}/case.md`, code: parsed.code ?? 'E_CASE_INCOMPLETE', message: parsed.error })
        continue
      }
      const meta = parsed.meta
      const metaId = String(meta.case_id ?? '').trim()
      if (meta.snapshot == null) {
        fail(issues, 'E_CASE_INCOMPLETE', `cases/${name}/case.md`, '库内新式案例缺少 snapshot；不生成节点')
        unreadable.push({ kind: 'case', ref: `cases/${name}/case.md`, path: `cases/${name}/case.md`, code: 'E_CASE_INCOMPLETE', message: '缺少 snapshot' })
        continue
      }
      if (!isNewCaseId(metaId)) {
        fail(issues, 'E_CASE_ID', `cases/${name}/case.md`, `case_id 非法或缺失：'${metaId}'（新式案例必须是 c-<10hex>）；不生成节点`)
        unreadable.push({ kind: 'case', ref: `cases/${name}/case.md`, path: `cases/${name}/case.md`, code: 'E_CASE_ID', message: 'case_id 非法' })
        continue
      }
      if (name !== metaId) {
        fail(issues, 'E_CASE_ID', `cases/${name}/case.md`, `目录名 '${name}' 必须等于 case_id '${metaId}'；不生成节点`)
        unreadable.push({ kind: 'case', ref: `cases/${name}/case.md`, path: `cases/${name}/case.md`, code: 'E_CASE_ID', message: '目录名与 case_id 不一致' })
        continue
      }
      if (byId.has(metaId)) {
        fail(issues, 'E_CASE_ID', `cases/${name}/case.md`, `case_id '${metaId}' 与已发现案例冲突（旧 ID 与库内优先）；不生成节点`)
        unreadable.push({ kind: 'case', ref: `cases/${name}/case.md`, path: `cases/${name}/case.md`, code: 'E_CASE_ID', message: 'case_id 冲突' })
        continue
      }
      const rec = {
        case_id: metaId,
        source: 'in-lib',
        ref: `case:${metaId}`,
        legacy_ref: null,
        pack: null,
        rel: `cases/${metaId}/case.md`,
        root: dir,
        dir,
        file,
        title: String(meta.title ?? '').trim(),
        description: String(meta.description ?? '').trim(),
        family: String(meta.family ?? '').trim(),
        tier: tierOf(meta),
        status: String(meta.status ?? '').trim(),
        snapshot: meta.snapshot,
        version: (() => {
          const fp = isDigest(meta.snapshot?.fingerprint) ? meta.snapshot.fingerprint : snapshotFingerprint(dir)
          return fp ? `snapshot:${fp}` : null
        })(),
        legacy: false,
        meta,
      }
      byId.set(metaId, rec)
      cases.push(rec)
    }
  }

  // ③ registry 外部
  const ext = regCases
    .filter((c) => c.case_id && c.root)
    .sort((a, b) => (a.case_id < b.case_id ? -1 : a.case_id > b.case_id ? 1 : 0))
  for (const entry of ext) {
    const cid = String(entry.case_id ?? '').trim()
    const rootRaw = String(entry.root ?? '').trim()
    if (!isCaseId(cid) || !rootRaw) continue
    const root = path.resolve(rootRaw)
    const file = path.join(root, 'case.md')
    if (!fs.existsSync(root) || !fs.existsSync(file)) {
      fail(issues, 'W_CASE_UNRESOLVED', rootRaw, `外部案例 root 读不到：${cid}（${rootRaw}）；跳过`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'W_CASE_UNRESOLVED', message: '外部案例 root 读不到' })
      continue
    }
    if (byId.has(cid)) {
      const existing = byId.get(cid)
      const sameRoot = existing.source === 'in-lib' && path.resolve(existing.root) === root
      if (sameRoot) {
        // registry 缓存了库内案例：去重，不算冲突。
        seenExternalRoots.set(cid, root)
        continue
      }
      fail(issues, 'E_CASE_ID', rootRaw, `外部案例 ${cid} 与已发现案例冲突（旧 ID 与库内优先，外部跳过）：${rootRaw}`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'E_CASE_ID', message: '外部案例 ID 冲突' })
      continue
    }
    const parsed = readFrontmatter(file)
    if (!parsed.ok) {
      fail(issues, 'W_CASE_UNRESOLVED', rootRaw, `外部案例读不出：${cid}（${parsed.error}）`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'W_CASE_UNRESOLVED', message: parsed.error })
      continue
    }
    const meta = parsed.meta
    const metaId = String(meta.case_id ?? '').trim()
    if (meta.snapshot == null) {
      fail(issues, 'E_CASE_INCOMPLETE', `case:${cid}`, `外部案例缺少 snapshot；不生成节点（${rootRaw}）`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'E_CASE_INCOMPLETE', message: '缺少 snapshot' })
      continue
    }
    if (!isNewCaseId(metaId) || metaId !== cid) {
      fail(issues, 'E_CASE_ID', `case:${cid}`, `外部案例文件 case_id '${metaId}' 与 registry 登记 '${cid}' 不一致（新式案例必须是 c-<10hex>）；不生成节点`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'E_CASE_ID', message: 'case_id 不一致' })
      continue
    }
    if (String(meta.type ?? '').trim() !== 'Case') {
      fail(issues, 'E_CASE_INCOMPLETE', `case:${cid}`, `外部案例 type 不是 Case；不生成节点`)
      unreadable.push({ kind: 'case', ref: `case:${cid}`, path: rootRaw, code: 'E_CASE_INCOMPLETE', message: 'type 不是 Case' })
      continue
    }
    const rec = {
      case_id: cid,
      source: 'external',
      ref: `case:${cid}`,
      legacy_ref: null,
      pack: null,
      rel: 'case.md',
      root,
      dir: root,
      file,
      title: String(meta.title ?? entry.title ?? '').trim(),
      description: String(meta.description ?? '').trim(),
      family: String(meta.family ?? '').trim(),
      tier: tierOf(meta),
      status: String(meta.status ?? '').trim(),
      snapshot: meta.snapshot,
      version: (() => {
        const fp = isDigest(meta.snapshot?.fingerprint) ? meta.snapshot.fingerprint : snapshotFingerprint(root)
        return fp ? `snapshot:${fp}` : null
      })(),
      legacy: false,
      meta,
    }
    byId.set(cid, rec)
    cases.push(rec)
  }

  // 错放检查（只扫 packs/）：Case 只应在 cases/，Blueprint 只应在 blueprints/；放错 → W_CASE_MISPLACED（仍计入 digest、不作理论/案例节点）。
  if (packsExists && scanMisplaced) {
    const packsDir = path.join(libAbs, 'packs')
    let packs = []
    try {
      packs = fs.readdirSync(packsDir, { withFileTypes: true }).filter((d) => !d.name.startsWith('.') && d.isDirectory() && !d.isSymbolicLink())
    } catch {
      packs = []
    }
    packs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    const walk = (dir, base, packName) => {
      let ents
      try {
        ents = fs.readdirSync(dir, { withFileTypes: true })
      } catch {
        return
      }
      for (const d of ents) {
        if (d.name.startsWith('.') || d.isSymbolicLink()) continue
        const rel = base ? `${base}/${d.name}` : d.name
        if (d.isDirectory()) {
          if (d.name === 'assets') continue
          walk(path.join(dir, d.name), rel, packName)
        } else if (d.isFile() && d.name.endsWith('.md') && d.name !== 'index.md' && d.name !== 'log.md') {
          let text
          try {
            text = fs.readFileSync(path.join(dir, d.name), 'utf8')
          } catch {
            continue
          }
          // 快速预筛：只有出现 type: Case / Blueprint 才解析 frontmatter。
          if (!/^\s*type:\s*["']?(?:Case|Blueprint)["']?\s*$/m.test(text)) continue
          const { frontmatter, hasFrontmatter } = splitDocument(text)
          if (!hasFrontmatter) continue
          let meta
          try {
            meta = parseYaml(frontmatter)
          } catch {
            continue
          }
          const type = String(meta?.type ?? '').trim()
          if (type !== 'Case' && type !== 'Blueprint') continue
          const top = rel.split('/')[0]
          const allowed = type === 'Case' ? 'cases' : 'blueprints'
          if (top !== allowed) {
            fail(issues, 'W_CASE_MISPLACED', `${packName}/${rel}`, `type: ${type} 放在 '${top || '.'}/'（应在 ${allowed}/）；计入包 digest 但不作${type === 'Case' ? '案例' : '理论'}节点`)
          }
        }
      }
    }
    for (const p of packs) walk(path.join(packsDir, p.name), '', p.name)
  }

  // annotations 摘要（只读；不参与 declared）
  const ann = annotationSummaryOf(libAbs, annotations)
  issues.push(...ann.issues)
  if (ann.summary.present) {
    const sidecarAll = rawAnnotationsArg(annotations) ?? readAnnotations(libAbs).annotations
    for (const c of cases) {
      if (c.source !== 'legacy') continue
      const entry = annotationForLegacy(sidecarAll, c.legacy_ref, c.case_id)
      c.annotated = annotationCounts(entry)
    }
  }
  for (const c of cases) {
    if (!c.annotated) c.annotated = { question_keys: 0, anchors: 0, decisions: 0 }
  }

  return { cases, issues, unreadable, annotations: ann.summary, library: libAbs || null, note }
}

// ── caseIdOf ──────────────────────────────────────────────────────────

/**
 * 从任意形态取 case_id：case 对象、`case:<id>`、`c-…`、`cases/<id>/case.md`、
 * 旧案例 legacy_ref（`<pack>/cases/<name>.md`，含绝对路径前缀）等；取不到返回 null。
 * 注意：旧案例 ID 的冲突扩展只发生在 discoverCases；这里返回基础 10 位推导值。
 */
export function caseIdOf(x) {
  if (x == null) return null
  if (isPlainObject(x)) {
    if (isCaseId(x.case_id)) return x.case_id
    if (isCaseId(x.id)) return x.id
    if (typeof x.ref === 'string') return caseIdOf(x.ref)
    if (typeof x.legacy_ref === 'string') return caseIdOf(x.legacy_ref)
    if (typeof x.file === 'string') return caseIdOf(x.file)
    return null
  }
  const s = String(x).trim()
  if (!s) return null
  if (isCaseId(s)) return s
  if (s.startsWith('case:')) {
    const p = parseRef(s)
    return p.ok && p.kind === 'case' ? p.case_id : null
  }
  if (s.startsWith('theory:') || s.startsWith('project:')) return null
  const norm = s.replace(/\\/g, '/')
  let m = /^(?:.*\/)?packs\/([a-z0-9][a-z0-9-]*)\/(cases\/[^/]+\.md)$/.exec(norm)
  if (m) return legacyCaseId(m[1], m[2])
  m = /^([a-z0-9][a-z0-9-]*)\/(cases\/[^/]+\.md)$/.exec(norm)
  if (m) return legacyCaseId(m[1], m[2])
  m = /^(?:.*\/)?cases\/(c-[0-9a-f]{10})\/case\.md$/.exec(norm)
  if (m) return m[1]
  m = /^(?:.*\/)?(c-[0-9a-f]{10})\/case\.md$/.exec(norm)
  if (m) return m[1]
  return null
}

// ── 加载 ──────────────────────────────────────────────────────────────

function notFoundCase(ref, caseId, message) {
  return {
    ok: false,
    found: false,
    resolved: false,
    case_id: caseId ?? null,
    id: caseId ?? null,
    ref: caseId ? `case:${caseId}` : (typeof ref === 'string' ? ref : null),
    legacy_ref: null,
    source_kind: null,
    issues: [E('E_NOT_FOUND', typeof ref === 'string' ? ref : 'case', message ?? `案例不存在：${ref}`)],
    warnings: [],
  }
}

function badRefCase(ref, message) {
  return {
    ok: false,
    found: false,
    resolved: false,
    case_id: null,
    id: null,
    ref: typeof ref === 'string' ? ref : null,
    legacy_ref: null,
    source_kind: null,
    issues: [E('E_NODE_ID', typeof ref === 'string' ? ref : 'case', message)],
    warnings: [],
  }
}

function recFromObject(x) {
  if (!isPlainObject(x)) return null
  const cid = x.case_id ?? x.id
  const file = x.file
  if (!file || !cid) return null
  return {
    case_id: cid,
    source: x.source_kind ?? x.source ?? (x.legacy_ref ? 'legacy' : 'external'),
    file,
    dir: x.dir ?? x.root ?? path.dirname(file),
    root: x.root ?? x.dir ?? path.dirname(file),
    legacy_ref: x.legacy_ref ?? null,
    pack: x.pack ?? null,
    meta: isPlainObject(x.meta) ? x.meta : null,
    title: x.title ?? null,
    snapshot: x.snapshot ?? null,
  }
}

// 由 ref 找出（未读元数据的）案例记录。
function locateCase(refOrId, ctx = {}) {
  const lib = ctx.libraryDir ?? ctx.lib ?? ''
  const libAbs = lib ? path.resolve(lib) : ''
  if (isPlainObject(refOrId)) {
    const rec = recFromObject(refOrId)
    if (rec) return { rec }
    return { invalid: '对象里没有 file/case_id，无法加载案例' }
  }
  const s = typeof refOrId === 'string' ? refOrId.trim() : ''
  if (!s) return { invalid: 'ref 为空', ref: '' }
  // 明确的非 case scheme：不是案例引用（E_NODE_ID），不要当成路径/legacy 查找。
  if (s.startsWith('theory:') || s.startsWith('project:')) return { invalid: `不是案例引用：'${s}'`, ref: s }
  if (s.startsWith('case:')) {
    const p = parseRef(s)
    if (!p.ok) return { invalid: p.message, ref: s }
    return locateCase(p.case_id, { ...ctx, __byId: true })
  }

  // 直接给文件路径（绝对或存在的工作目录相对路径）；不存在的 .md 也可能是 legacy_ref，交给后面查。
  let looksPath = s.endsWith('.md') || s.includes(path.sep)
  if (looksPath) {
    const cand = path.resolve(s)
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      if (libAbs && cand.startsWith(path.join(libAbs, 'cases') + path.sep)) {
        const dir = path.dirname(cand)
        const name = path.basename(dir)
        return { rec: { case_id: isCaseId(name) ? name : null, source: 'in-lib', file: cand, dir, root: dir, legacy_ref: null, pack: null } }
      }
      if (libAbs && cand.startsWith(path.join(libAbs, 'packs') + path.sep)) {
        const relP = path.relative(path.join(libAbs, 'packs'), cand).split(path.sep).join('/')
        const slash = relP.indexOf('/')
        const pack = slash > 0 ? relP.slice(0, slash) : ''
        const rel = slash > 0 ? relP.slice(slash + 1) : ''
        if (isPackName(pack) && rel.startsWith('cases/') && rel.endsWith('.md')) {
          const entries = legacyCaseEntries(libAbs, { reserved: [...inLibCaseDirIds(libAbs)] })
          const e = entries.find((x) => x.legacy_ref === `${pack}/${rel}`)
          if (e) return { rec: { case_id: e.case_id, source: 'legacy', file: e.file, dir: e.dir, root: e.dir, legacy_ref: e.legacy_ref, pack: e.pack } }
        }
      }
      const dir = path.dirname(cand)
      return { rec: { case_id: null, source: 'external', file: cand, dir, root: dir, legacy_ref: null, pack: null } }
    }
    const pr = parseLegacyRef(s)
    if (!(pr && pr.rel.startsWith('cases/'))) return { missing: true, ref: s, case_id: null }
    // 是旧案例 legacy_ref：直接按库定位（discover 可能不可用/慢）。
    if (libAbs) {
      const entries = legacyCaseEntries(libAbs, { reserved: [...inLibCaseDirIds(libAbs)] })
      const e = entries.find((x) => x.legacy_ref === s)
      if (e) return { rec: { case_id: e.case_id, source: 'legacy', file: e.file, dir: e.dir, root: e.dir, legacy_ref: e.legacy_ref, pack: e.pack } }
    }
    return { missing: true, ref: s, case_id: null }
  }

  // case:<id> / c-<id> / legacy_ref
  let wantId = null
  if (isCaseId(s)) wantId = s
  else {
    const p = parseRef(s)
    if (!p.ok) return { invalid: p.message, ref: s }
    if (p.kind !== 'case') return { invalid: `不是案例引用：'${s}'`, ref: s }
    wantId = p.case_id
  }

  // 已发现集合（可注入，供 readiness 等复用；否则现发现一次，不扫错放）
  let discovered = null
  if (ctx.discovered && Array.isArray(ctx.discovered.cases)) discovered = ctx.discovered.cases
  else if (Array.isArray(ctx.cases)) discovered = ctx.cases
  else discovered = discoverCases({ libraryDir: libAbs, registry: ctx.registry, annotations: ctx.annotations, scanMisplaced: false }).cases
  let rec = discovered.find((c) => c.case_id === wantId)
  if (!rec && s.includes('/')) {
    // 也允许 legacy_ref 直接作为 refOrId
    const pr = parseLegacyRef(s)
    if (pr && pr.rel.startsWith('cases/')) {
      rec = discovered.find((c) => c.legacy_ref === s)
      if (!rec) {
        // 只给了 legacy_ref 但 discover 未覆盖（如库路径缺失）——尝试按文件读
        const libForLegacy = libAbs
        if (libForLegacy) {
          const packDir = path.join(libForLegacy, 'packs', pr.pack)
          const file = safeUnder(packDir, pr.rel)
          if (file) {
            const entries = legacyCaseEntries(libForLegacy, { reserved: [...inLibCaseDirIds(libForLegacy)] })
            const e = entries.find((x) => x.legacy_ref === s)
            if (e) return { rec: { case_id: e.case_id, source: 'legacy', file: e.file, dir: e.dir, root: e.dir, legacy_ref: e.legacy_ref, pack: e.pack } }
          }
        }
      }
    }
  }
  if (!rec) return { missing: true, ref: `case:${wantId}`, case_id: wantId }
  return { rec }
}

/**
 * 加载一个案例（旧式 / 库内新式 / 外部注册），返回面板/show/检索共用的统一形状。
 *
 * refOrId：`case:<id>`、`c-<10hex>`、legacy_ref（`<pack>/cases/<name>.md`）、case.md 路径、
 *          discoverCases 记录或已加载对象。
 * ctx：{ libraryDir, registry (cases.json；undefined=读状态目录，null=无), annotations, includeInferred=true,
 *        validateAnchors=true, discovered, cases }
 *
 * 返回（resolved=false 表示找不到/不生成节点）：
 *   { ok, found, resolved, case_id, id, ref, source_kind, legacy_ref, pack, rel, root, dir, file,
 *     title, description, family, status, generated, verified, source, snapshot, envelope, parts, failures,
 *     checks, scale, sources, tags, refs, decisions[], anchors[], question_keys[], trust:{tier,label,by?,at?,stale?},
 *     tier, version, annotations, annotated, paths, body, counts, issues, warnings, readonly:true, meta }
 * - 旧式 `#aN` 来自 `<lib>/cases/annotations.json`（`inferred:true`）；文件已带 anchors 时以文件为准；
 * - 旧式决定合并 sidecar 推断字段（question_key/options/alternatives/influences），逐项标 inferred/来源；声明字段优先；
 * - includeInferred=false 时不合并 sidecar（readiness 统计 declared 用）；
 * - W_FROZEN_DRIFT / W_CASE_VERIFY_STALE / E_SNAPSHOT_EMPTY 等由本函数按盘上现状计算（只读）。
 */
export function loadCase(refOrId, ctx = {}) {
  const lib = ctx.libraryDir ?? ctx.lib ?? ''
  const libAbs = lib ? path.resolve(lib) : ''
  const located = locateCase(refOrId, ctx)
  if (located.invalid) return badRefCase(refOrId, located.invalid)
  if (located.missing) return notFoundCase(located.ref ?? refOrId, located.case_id, `案例不存在：${located.ref ?? refOrId}`)
  const rec = located.rec

  const parsed = readFrontmatter(rec.file)
  if (!parsed.ok) {
    return {
      ok: false,
      found: true,
      resolved: false,
      case_id: rec.case_id ?? null,
      id: rec.case_id ?? null,
      ref: rec.case_id ? `case:${rec.case_id}` : null,
      legacy_ref: rec.legacy_ref ?? null,
      source_kind: rec.source,
      issues: [E(parsed.code ?? 'E_CASE_INCOMPLETE', rec.legacy_ref ?? rec.file, parsed.error)],
      warnings: [],
      readonly: true,
    }
  }
  const meta = parsed.meta
  const body = parsed.body
  const issues = []
  const legacy = rec.source === 'legacy'
  const hasSnapshot = meta.snapshot != null
  const inLib = rec.source === 'in-lib'
  const dir = rec.dir ?? path.dirname(rec.file)
  const packDir = legacy ? (rec.dir ?? path.dirname(path.dirname(rec.file))) : dir
  const baseDir = legacy ? packDir : dir
  const relDisplay = legacy ? rec.legacy_ref : inLib ? `cases/${rec.case_id}/case.md` : 'case.md'

  const metaId = String(meta.case_id ?? '').trim()
  let caseId = rec.case_id
  if (!caseId && isCaseId(metaId)) caseId = metaId
  let nodeValid = Boolean(caseId) && isCaseId(caseId)

  // ① 类型 / 形态 / case_id 规则
  const type = String(meta.type ?? '').trim()
  if (type !== 'Case') fail(issues, 'E_TYPE', relDisplay, `type 应为 Case，实际是 '${type}'`)
  if (legacy) {
    if (meta.case_id != null) {
      fail(issues, 'E_CASE_ID', relDisplay, `旧式案例禁止 case_id（旧 ID 由 pack/rel 推导）；实际是 '${meta.case_id}'`)
      nodeValid = false
    }
  } else {
    if (!hasSnapshot) {
      fail(issues, 'E_CASE_INCOMPLETE', relDisplay, '库内/外部新式案例缺少 snapshot；不生成节点')
      nodeValid = false
    }
    if (!isNewCaseId(metaId)) {
      fail(issues, 'E_CASE_ID', relDisplay, `case_id 非法或缺失：'${metaId}'（新式案例必须是 c-<10hex>）`)
      nodeValid = false
    } else if (inLib && metaId !== rec.case_id) {
      fail(issues, 'E_CASE_ID', relDisplay, `case_id '${metaId}' 必须等于目录名 '${rec.case_id}'`)
      nodeValid = false
    } else if (!inLib && rec.case_id && metaId !== rec.case_id) {
      fail(issues, 'E_CASE_ID', relDisplay, `外部案例文件 case_id '${metaId}' 与 registry 登记 '${rec.case_id}' 不一致`)
      nodeValid = false
    }
    if (isNewCaseId(metaId)) caseId = metaId
  }
  if (legacy && !caseId) nodeValid = false

  // ② 信任 / 版本 / 快照漂移
  const trust = trustOf(meta)
  if (trust.stale) fail(issues, 'W_CASE_VERIFY_STALE', relDisplay, '有 verified 但都早于 generated.at：tierOf 为 unverified（不自动改）')
  let version = null
  let snapshot = hasSnapshot ? meta.snapshot : null
  if (hasSnapshot) {
    if (!isPlainObject(meta.snapshot)) {
      fail(issues, 'E_SNAPSHOT_SHAPE', relDisplay, 'snapshot 必须是映射')
      snapshot = null
    } else {
      const snap = meta.snapshot
      const declaredFp = snap.fingerprint
      if (declaredFp != null && !isDigest(declaredFp)) fail(issues, 'E_SNAPSHOT_SHAPE', relDisplay, `snapshot.fingerprint 非法：'${declaredFp}'`)
      const entries = snapshotEntries(dir)
      if (String(snap.verifiability ?? '').trim() === 'copied' && entries.files.length === 0) {
        fail(issues, 'E_SNAPSHOT_EMPTY', relDisplay, 'copied 快照要求 assets/src/ 至少 1 个普通文件（当前 0 个）')
      }
      if (isDigest(declaredFp) && entries.digest && declaredFp !== entries.digest) {
        fail(issues, 'W_FROZEN_DRIFT', relDisplay, `assets/src/** 现算指纹 ${entries.digest} ≠ snapshot.fingerprint ${declaredFp}（不自动修）`)
      }
      const fp = isDigest(declaredFp) ? declaredFp : entries.digest
      version = fp ? `snapshot:${fp}` : null
    }
  } else {
    const fileSha = caseFileSha256(rec.file)
    version = fileSha ? `casefile:${fileSha}` : null
  }

  // ③ annotations（只用于旧式；只作 inferred）
  const includeInferred = ctx.includeInferred !== false
  const sidecarAll = legacy ? annotationRaw(ctx, libAbs) : null
  const sidecar = legacy ? annotationForLegacy(sidecarAll, rec.legacy_ref, caseId) : null
  const annotations = includeInferred && sidecar ? JSON.parse(JSON.stringify(sidecar)) : null

  // ④ anchors：文件为准；旧式无文件 anchors 时取 sidecar（inferred）；case 锚点 implements 不适用（W）。
  let declaredAnchors = null
  if (hasOwn(meta, 'anchors') && meta.anchors != null) declaredAnchors = meta.anchors
  let sourceAnchors = []
  let sidecarAnchorsUsed = false
  if (declaredAnchors != null) {
    if (Array.isArray(declaredAnchors)) sourceAnchors = declaredAnchors
    else fail(issues, 'E_ANCHOR_SHAPE', relDisplay, 'anchors 必须是数组')
  } else if (legacy && includeInferred && sidecar && Array.isArray(sidecar.anchors)) {
    sourceAnchors = sidecar.anchors
    sidecarAnchorsUsed = true
  }
  const allowUrl = sidecarAnchorsUsed || (hasSnapshot && String(meta.snapshot?.verifiability ?? '').trim() === 'linked')
  const anchors = []
  if (Array.isArray(sourceAnchors)) {
    sourceAnchors.forEach((a, i) => {
      const ref = caseId && isCaseId(caseId) ? `case:${caseId}#a${i + 1}` : null
      if (!isPlainObject(a)) {
        anchors.push({ raw: a, id: `a${i + 1}`, ref, inferred: false })
        return
      }
      // 文件里的 anchors 一律是声明（inferred:false）；sidecar 锚点一律推断（inferred:true）。
      const inferred = sidecarAnchorsUsed ? true : false
      anchors.push({ ...a, id: a.id ?? `a${i + 1}`, ref, inferred })
    })
  }
  const anchorIssues = []
  if (Array.isArray(sourceAnchors) && (sourceAnchors.length || declaredAnchors != null) && ctx.validateAnchors !== false) {
    const vi = validateAnchors(sourceAnchors, baseDir, { allowUrl, allowImplements: false, rel: relDisplay })
    anchorIssues.push(...vi)
    issues.push(...vi)
  }
  // 每个锚点的定位状态（供面板 / readiness 用：reached = 目标存在且片段定位成功）
  if (ctx.validateAnchors !== false) {
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i]
      if (!isPlainObject(a) || typeof a.at !== 'string') continue
      const insp = inspectAnchor(a, baseDir, { allowUrl, allowImplements: false, path: `anchors[${i}]` })
      a.target_found = insp.targetFound
      a.fragment_found = insp.fragmentFound
      a.resolved = insp.resolved
      a.line = insp.line
      if (insp.url) a.url = insp.url
    }
  }

  // ⑤ decisions：文件声明 + 旧式合并 sidecar 推断字段（逐项标 inferred）
  let rawDecisions = []
  if (Array.isArray(meta.decisions)) rawDecisions = meta.decisions
  else if (meta.decisions != null) fail(issues, 'E_DECISION_SHAPE', relDisplay, 'decisions 必须是数组')
  const sidecarDecisions = legacy && includeInferred && sidecar && Array.isArray(sidecar.decisions) ? sidecar.decisions : []
  const decisions = []
  rawDecisions.forEach((rd, i) => {
    const n = i + 1
    const id = `d${n}`
    const raw = isPlainObject(rd) ? rd : {}
    const declaredId = raw.id
    let hasId = false
    if (declaredId != null) {
      hasId = true
      if (declaredId !== id) {
        fail(issues, 'E_CASE_DECISION_ID', relDisplay, `decisions[${i}].id 必须等于 ${id}（1-based 位置），实际是 '${declaredId}'`)
      }
    }
    const d = {
      id,
      decision: id,
      ref: caseId && isCaseId(caseId) ? `case:${caseId}#${id}` : null,
      question: raw.question ?? null,
      question_key: raw.question_key ?? null,
      question_key_source: typeof raw.question_key === 'string' && raw.question_key.trim() ? 'declared' : 'none',
      options: raw.options ?? null,
      choice: raw.choice ?? null,
      why: raw.why ?? null,
      decided_at: raw.decided_at ?? null,
      influences: raw.influences ?? null,
      alternatives: raw.alternatives ?? null,
      outcome: raw.outcome ?? null,
      review: raw.review ?? null,
      anchors: raw.anchors ?? null,
      sources: raw.sources ?? null,
      has_id: hasId,
      id_declared: hasId,
      inferred_fields: [],
      inferred: {},
      annotation: null,
      declared: {
        question_key: raw.question_key ?? null,
        options: raw.options ?? null,
        alternatives: raw.alternatives ?? null,
        influences: raw.influences ?? null,
      },
    }
    if (legacy && includeInferred && sidecarDecisions.length) {
      const sd = sidecarDecisions.find((x) => isPlainObject(x) && String(x.decision ?? '').trim() === id)
      if (sd) {
        d.annotation = JSON.parse(JSON.stringify(sd))
        for (const field of CASE_ANNOTATION_FIELDS) {
          if (d[field] == null && sd[field] != null) {
            d[field] = sd[field]
            d.inferred_fields.push(field)
            d.inferred[field] = true
            if (field === 'question_key') d.question_key_source = 'inferred'
          }
                }
      }
    }
    decisions.push(d)
  })

  // ⑥ 案例级 question_keys：声明（决定里的 question_key）+ sidecar 案例级键 + sidecar 决定级键（推断）
  const questionKeys = []
  const seenKeys = new Set()
  const pushKey = (item) => {
    if (!item || typeof item.key !== 'string' || !item.key.trim()) return
    if (seenKeys.has(item.key)) return
    seenKeys.add(item.key)
    questionKeys.push(item)
  }
  for (const d of decisions) {
    if (typeof d.declared.question_key === 'string' && d.declared.question_key.trim()) {
      pushKey({ key: d.declared.question_key, source: 'declared', decision: d.id })
    }
  }
  if (legacy && includeInferred && sidecar) {
    if (Array.isArray(sidecar.question_keys)) {
      for (const qk of sidecar.question_keys) {
        if (!isPlainObject(qk) || typeof qk.key !== 'string') continue
        pushKey({
          key: qk.key,
          source: 'inferred',
          decision: null,
          evidence: Array.isArray(qk.evidence) ? qk.evidence : [],
          inferred: true,
          by: qk.by,
          annotated_at: qk.annotated_at,
        })
      }
    }
    for (const sd of sidecarDecisions) {
      if (!isPlainObject(sd) || typeof sd.question_key !== 'string' || !sd.question_key.trim()) continue
      pushKey({
        key: sd.question_key,
        source: 'inferred',
        decision: String(sd.decision ?? '').trim() || null,
        evidence: Array.isArray(sd.evidence) ? sd.evidence : [],
        inferred: true,
        by: sd.by,
        annotated_at: sd.annotated_at,
      })
    }
  }

  // ⑦ 展示字段 / 路径
  const anchorPaths = []
  for (const a of anchors) {
    if (!isPlainObject(a) || typeof a.at !== 'string') continue
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(a.at) || /^(?:doi|arxiv|urn):/i.test(a.at)) continue
    const p = a.at.split('#')[0]
    if (p && !anchorPaths.includes(p)) anchorPaths.push(p)
  }
  const paths = Array.isArray(meta.paths) ? meta.paths.map(String) : anchorPaths
  const failures = Array.isArray(meta.failures) ? meta.failures : []
  const checks = Array.isArray(meta.checks) ? meta.checks : []
  const annotated = annotationCounts(sidecar)

  const ref = caseId && isCaseId(caseId) ? `case:${caseId}` : null
  const ok = !err(issues)
  const resolved = Boolean(nodeValid && type === 'Case' && (legacy || hasSnapshot) && ok)
  return {
    ok,
    found: true,
    resolved,
    case_id: caseId ?? null,
    id: caseId ?? null,
    ref,
    source_kind: rec.source,
    legacy_ref: legacy ? rec.legacy_ref : null,
    pack: legacy ? (rec.pack ?? rec.legacy_ref?.split('/')[0] ?? null) : null,
    rel: relDisplay,
    root: baseDir,
    dir,
    file: rec.file,
    title: String(meta.title ?? rec.title ?? '').trim(),
    description: String(meta.description ?? '').trim(),
    family: String(meta.family ?? '').trim(),
    status: String(meta.status ?? '').trim(),
    generated: meta.generated ?? null,
    verified: Array.isArray(meta.verified) ? meta.verified : [],
    source: meta.source ?? null,
    snapshot,
    envelope: meta.envelope ?? null,
    parts: meta.parts ?? null,
    failures,
    checks,
    scale: meta.scale ?? null,
    sources: Array.isArray(meta.sources) ? meta.sources : [],
    tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
    refs: Array.isArray(meta.refs) ? meta.refs : [],
    decisions,
    anchors,
    question_keys: questionKeys,
    trust,
    tier: trust.tier,
    version,
    annotations,
    annotated,
    paths,
    body,
    counts: { decisions: decisions.length, anchors: anchors.length, failures: failures.length, checks: checks.length },
    issues,
    warnings: issues.filter((i) => i.level === 'WARN'),
    readonly: true,
    meta,
  }
}

// ── 检索用文档集合（P2 §3；P4 find 复用） ─────────────────────────────

function caseDocBase(c) {
  const read = c.legacy_ref ?? (c.source_kind === 'in-lib' ? `cases/${c.case_id}/case.md` : c.rel)
  return {
    kind: 'case',
    source: 'case',
    slug: c.pack ?? c.case_id,
    pack: c.pack ?? null,
    case_id: c.case_id,
    legacy_ref: c.legacy_ref ?? null,
    read,
    family: c.family || '',
    type: 'Case',
    trust: c.tier,
    version: c.version ?? null,
    prior: '',
  }
}

function textOfInfluences(list) {
  if (!Array.isArray(list)) return ''
  return list
    .map((x) => (isPlainObject(x) ? [x.node, x.role, x.effect, x.evidence, x.counterfactual].filter((v) => typeof v === 'string').join(' ') : ''))
    .filter(Boolean)
    .join('\n')
}

/**
 * 案例检索文档（按决定/锚点切片；P4 find 用）：
 *   - case 级：ref=case:<id>，正文 + sidecar 案例级键/证据；
 *   - 决定级：ref=case:<id>#dN，question/options/choice/why/alternatives/influences/推断证据；
 *   - 锚点级：ref=case:<id>#aN，note/at/from + 推断标记。
 * 返回文档数组；发现的错误由 discoverCases 暴露，这里跳过读不出的。
 */
export function collectCaseDocs({ libraryDir = '', registry, cases, annotations } = {}) {
  const libAbs = libraryDir ? path.resolve(String(libraryDir)) : ''
  const discovered = Array.isArray(cases)
    ? cases
    : discoverCases({ libraryDir: libAbs, registry, annotations, scanMisplaced: false }).cases
  const annRaw = annotations !== undefined ? annotations : annotationRaw(null, libAbs)
  const docs = []
  for (const rec of discovered) {
    const c = loadCase(rec, { libraryDir: libAbs, annotations: annRaw, discovered, validateAnchors: false, includeInferred: true })
    if (!c.found || !c.ok) continue
    const base = caseDocBase(c)
    const keyTexts = c.question_keys.map((q) => `${q.key}${q.decision ? ` ${q.decision}` : ''}`).join(' ')
    const evidenceText = (c.question_keys ?? [])
      .flatMap((q) => (Array.isArray(q.evidence) ? q.evidence : []))
      .map((e) => (isPlainObject(e) ? [e.at, e.quote].filter(Boolean).join(' ') : ''))
      .join('\n')
    // case 级（整篇正文 + 问题键 + 证据）
    docs.push({
      ...base,
      ref: c.ref ?? `case:${c.case_id}`,
      key: c.ref ?? `case:${c.case_id}`,
      granularity: 'case',
      title: c.title,
      desc: c.description,
      description: c.description,
      tags: [...c.tags],
      question_key: null,
      question_keys: c.question_keys,
      question_key_source: null,
      body: [c.body, keyTexts, evidenceText].filter(Boolean).join('\n'),
    })
    // 决定级
    for (const d of c.decisions ?? []) {
      const qk = d.question_key ?? null
      const altText = Array.isArray(d.alternatives)
        ? d.alternatives.map((a) => (isPlainObject(a) ? [a.option, a.rejected_because, a.when_better].filter(Boolean).join(' ') : '')).join('\n')
        : ''
      const infText = textOfInfluences(d.influences)
      const annEv = Array.isArray(d.annotation?.evidence)
        ? d.annotation.evidence.map((e) => (isPlainObject(e) ? [e.at, e.quote].filter(Boolean).join(' ') : '')).join('\n')
        : ''
      const decisionBody = [
        d.question,
        Array.isArray(d.options) ? d.options.join(' / ') : '',
        d.choice,
        d.why,
        altText,
        infText,
        d.outcome?.observed,
        d.review?.note,
        annEv,
      ]
        .filter((v) => typeof v === 'string' && v.trim())
        .join('\n')
      docs.push({
        ...base,
        ref: d.ref,
        key: d.ref,
        granularity: 'decision',
        decision_id: d.id,
        title: d.question || c.title,
        desc: d.choice || d.why || '',
        description: d.choice || d.why || '',
        tags: [...c.tags, ...(qk ? [qk] : [])],
        question_key: qk,
        question_keys: qk
          ? [{ key: qk, source: d.question_key_source, ...(d.question_key_source === 'inferred' ? { inferred: true } : {}) }]
          : c.question_keys,
        question_key_source: d.question_key_source,
        body: decisionBody,
      })
    }
    // 锚点级
    for (const a of c.anchors ?? []) {
      if (!isPlainObject(a)) continue
      docs.push({
        ...base,
        ref: a.ref ?? (c.case_id ? `case:${c.case_id}#${a.id}` : null),
        key: a.ref ?? (c.case_id ? `case:${c.case_id}#${a.id}` : null),
        granularity: 'anchor',
        anchor_id: a.id,
        anchor_kind: a.kind,
        kind: 'case',
        title: a.note || a.at || a.id,
        desc: `${a.kind ?? ''} · ${a.at ?? ''}`.trim(),
        description: `${a.kind ?? ''} · ${a.at ?? ''}`.trim(),
        tags: [...c.tags],
        question_key: null,
        question_keys: c.question_keys,
        question_key_source: a.inferred === true ? 'inferred' : null,
        inferred: a.inferred === true,
        body: [a.note, a.at, a.from].filter((v) => typeof v === 'string').join('\n'),
      })
    }
  }
  return docs
}

// ── 理论节点：digest 文件集 ∩ type ∉ {Case, Blueprint} ────────────────

function enabledPacks(libAbs) {
  const packsDir = path.join(libAbs, 'packs')
  let ents
  try {
    ents = fs.readdirSync(packsDir, { withFileTypes: true })
  } catch {
    return []
  }
  return ents
    .filter((d) => !d.name.startsWith('.') && d.isDirectory() && !d.isSymbolicLink() && isPackName(d.name))
    .map((d) => d.name)
    .filter((name) => {
      try {
        return fs.statSync(path.join(packsDir, name, 'index.md')).isFile()
      } catch {
        return false
      }
    })
    .sort()
}

function packTitleAndUrl(packDir, pack) {
  let title = pack
  let url = null
  try {
    const parsed = readFrontmatter(path.join(packDir, 'index.md'))
    if (parsed.ok) {
      if (typeof parsed.meta.title === 'string' && parsed.meta.title.trim()) title = parsed.meta.title.trim()
      if (isHttpUrl(parsed.meta.url)) url = parsed.meta.url.trim()
    }
  } catch {
    /* 索引读不到用包名 */
  }
  return { title, url }
}

/**
 * 理论节点文档（P2 §3）：逐包按 digest 文件集 ∩ `type` 非空且 ∉ {Case, Blueprint}。
 * 文档字段：{slug, pack, rel, key:'pack/rel', ref:'theory:<pack>@<digest>/<rel>', read:'pack/rel',
 *           title, desc, description, tags, type, prior, status, digest, trust, pack_title, body}
 * 不读 Case/Blueprint 进理论检索；不建持久缓存（一次调用内算一次 digest）。includeBody=false 时不带正文（readiness 计数用）。
 */
export function collectTheoryDocs(libraryDir, { includeBody = true } = {}) {
  const lib = String(libraryDir ?? '').trim()
  if (!lib) return []
  const libAbs = path.resolve(lib)
  if (!fs.existsSync(path.join(libAbs, 'packs'))) return []
  const docs = []
  for (const pack of enabledPacks(libAbs)) {
    const packDir = path.join(libAbs, 'packs', pack)
    let entries
    try {
      entries = digestEntries(packDir, { content: true })
    } catch {
      continue
    }
    if (!entries) continue
    const digest = entries.digest
    const { title: packTitle } = packTitleAndUrl(packDir, pack)
    for (const f of entries.files) {
      if (!f.rel.endsWith('.md')) continue
      const { frontmatter, body, hasFrontmatter } = splitDocument(f.content ?? '')
      if (!hasFrontmatter) continue
      let meta
      try {
        meta = parseYaml(frontmatter)
      } catch {
        continue
      }
      if (!isPlainObject(meta)) continue
      const type = String(meta.type ?? '').trim()
      if (!type || type === 'Case' || type === 'Blueprint') continue
      docs.push({
        kind: 'theory',
        source: 'theory',
        slug: pack,
        pack,
        rel: f.rel,
        key: `${pack}/${f.rel}`,
        read: `${pack}/${f.rel}`,
        ref: buildTheoryId({ pack, digest, rel: f.rel }),
        title: String(meta.title ?? '').trim(),
        desc: String(meta.description ?? '').trim(),
        description: String(meta.description ?? '').trim(),
        tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
        type,
        prior: String(meta.prior ?? ''),
        status: String(meta.status ?? '').trim(),
        digest,
        trust: tierOf(meta),
        pack_title: packTitle,
        body: includeBody ? body : '',
      })
    }
  }
  return docs
}

/**
 * 理论侧摘要（readiness 用；只读）：逐包 digest、理论节点数、unreadable 文件、公开 URL 数。
 * 返回 { packs:[{pack,title,digest,url,nodes,files}], nodes, digest_ok, with_url, unreadable }。
 */
export function theorySummary(libraryDir) {
  const lib = String(libraryDir ?? '').trim()
  const out = { packs: [], nodes: 0, digest_ok: 0, with_url: 0, unreadable: [], note: null }
  if (!lib) {
    out.note = '库目录为空'
    return out
  }
  const libAbs = path.resolve(lib)
  if (!fs.existsSync(path.join(libAbs, 'packs'))) {
    out.note = '库目录不存在或没有 packs/（只读，不创建）'
    return out
  }
  for (const pack of enabledPacks(libAbs)) {
    const packDir = path.join(libAbs, 'packs', pack)
    let entries
    try {
      entries = digestEntries(packDir, { content: true })
    } catch (e) {
      out.unreadable.push({ kind: 'theory_pack', pack, path: `packs/${pack}`, code: e?.code ?? 'E_READ', message: String(e?.message ?? e) })
      continue
    }
    if (!entries) continue
    const { title, url } = packTitleAndUrl(packDir, pack)
    let nodes = 0
    for (const f of entries.files) {
      if (!f.rel.endsWith('.md')) continue
      const { frontmatter, hasFrontmatter } = splitDocument(f.content ?? '')
      if (!hasFrontmatter) {
        out.unreadable.push({ kind: 'theory_concept', pack, path: `${pack}/${f.rel}`, code: 'E_CASE_INCOMPLETE', message: '理论概念缺少 frontmatter（不计理论节点）' })
        continue
      }
      let meta
      try {
        meta = parseYaml(frontmatter)
      } catch (e) {
        out.unreadable.push({ kind: 'theory_concept', pack, path: `${pack}/${f.rel}`, code: 'E_CASE_INCOMPLETE', message: `frontmatter 解析失败：${e?.message ?? e}` })
        continue
      }
      if (!isPlainObject(meta)) continue
      const type = String(meta.type ?? '').trim()
      if (!type || type === 'Case' || type === 'Blueprint') continue
      nodes += 1
    }
    out.packs.push({ pack, title, digest: entries.digest, url, nodes, files: entries.files.length })
    out.nodes += nodes
    if (entries.digest) out.digest_ok += 1
    if (url) out.with_url += 1
  }
  return out
}

// 供其它模块（readiness/basis）复用：从 meta 与文件路径取公开标题/包标题。
export function packMetaOf(libraryDir, pack) {
  const lib = String(libraryDir ?? '').trim()
  if (!lib || !isPackName(pack)) return null
  const libAbs = path.resolve(lib)
  const packDir = path.join(libAbs, 'packs', pack)
  if (!fs.existsSync(path.join(packDir, 'index.md'))) return null
  const { title, url } = packTitleAndUrl(packDir, pack)
  return { pack, title, url, dir: packDir }
}

