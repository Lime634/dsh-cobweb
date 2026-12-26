// 四个模型工具 + 一版别名（P4 §2、§3）：
//   cobweb_find / cobweb_show / cobweb_write / cobweb_check
//   scribe_ask → find（library、旧返回可改、notes 提示迁移）、scribe_show → show（兼容 {slug,file}）
// 工具只做参数白名单、activity、会话绑定与错误包装；核心在 search/read/web。
// 不弹窗、不调模型、不签发验收结论；只写项目（案例/理论只读）。
//
// 错误统一为带 .code/.issues 的 Error，消息首行 `CODE 说明`；WARN 只返回不抛。
// execute(args, exec)：root 相对 exec.agent.session.header.cwd 解析（缺省 findProjectRoot）。

import fs from 'node:fs'
import path from 'node:path'
import { CONCEPT_TYPES, checkWeb, writeConcept, removeConcept, buildResolveCtx } from './web.js'
import { findConcepts } from './search.js'
import { showNode } from './read.js'
import { findProjectRoot, resolveWebDir } from './root.js'
import { appendActivity } from './state.js'
import { bindProject, bindSession } from './projects.js'
import { withBundleLock } from '../lock.js'
import { parseRef, isPlainObject } from './ids.js'
import { discoverCases } from './cases.js'

const text = (value) => [{ type: 'text', text: JSON.stringify(value) }]
const OUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) => text(value),
}

const WRITE_FIELDS = [
  'type',
  'title',
  'description',
  'body',
  'paths',
  'refs',
  'tags',
  'sources',
  'anchors',
  'question_key',
  'options',
  'choice',
  'why',
  'decided_at',
  'influences',
  'alternatives',
  'outcome',
  'review',
  'status',
  'superseded_by',
]
// 与 find 工具 schema 一致的白名单（path/at 是项目路径/锚点过滤；index.js 另注入 library）。
export const COBWEB_FIND_KEYS = [
  'query',
  'scope',
  'top',
  'family',
  'question_key',
  'kind',
  'path',
  'at',
  'include_inferred',
  'root',
  'library',
]
const SHOW_KEYS = ['ref', 'section', 'max_chars', 'include_inferred', 'root', 'library']
const WRITE_KEYS = ['path', ...WRITE_FIELDS, 'if_match', 'remove', 'root', 'library']
const CHECK_KEYS = ['root', 'scope', 'library']
const ASK_KEYS = ['query', 'top', 'root', 'library']
const ALIAS_SHOW_KEYS = ['ref', 'slug', 'file', 'family', 'section', 'max_chars', 'root', 'library']

function toolError(code, message, issues = null, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = issues ?? [{ level: 'FAIL', code, path: '', message }]
  Object.assign(e, extra)
  return e
}

// 把任意底层错误归一成带 code/issues、消息首行 CODE 的 Error（不吞掉原 code）。
function normalizeError(e) {
  if (e && typeof e === 'object' && typeof e.code === 'string' && /^[EW]_[A-Z0-9_]+$/.test(e.code)) {
    if (!Array.isArray(e.issues)) e.issues = [{ level: e.code.startsWith('W_') ? 'WARN' : 'FAIL', code: e.code, path: '', message: String(e.message ?? '') }]
    if (!String(e.message ?? '').startsWith(`${e.code} `)) {
      e.message = `${e.code} ${e.message ?? ''}`.trim()
    }
    return e
  }
  const msg = String(e?.message ?? e ?? '未知错误')
  const m = /^((?:E|W)_[A-Z0-9_]+)\b/.exec(msg)
  const code = m ? m[1] : 'E_FAIL'
  const err = new Error(m ? msg : `${code} ${msg}`)
  err.code = code
  err.issues = [{ level: code.startsWith('W_') ? 'WARN' : 'FAIL', code, path: '', message: msg }]
  if (e?.cause) err.cause = e.cause
  return err
}

function cwdOf(exec) {
  const fromHeader = exec?.agent?.session?.header?.cwd
  return typeof fromHeader === 'string' && fromHeader.trim() ? fromHeader : process.cwd()
}

function checkArgs(name, args, allowed) {
  const a = args == null ? {} : args
  if (!isPlainObject(a)) throw toolError('E_ARGS', `${name} 的参数必须是对象`)
  for (const k of Object.keys(a)) {
    if (k === 'verified' || k === 'generated') {
      throw toolError('E_ARGS', `不接受参数 ${k}：generated 由工具署名、verified 只能由人写、决定时间用 decided_at（顶层 at 已取消）`)
    }
    // 顶层 at 仍是写/查工具禁止的决定时间参数；只有 cobweb_find 把它当 anchors.at 过滤。
    if (k === 'at' && !allowed.includes('at')) {
      throw toolError('E_ARGS', `不接受参数 at：generated 由工具署名、verified 只能由人写、决定时间用 decided_at（顶层 at 已取消；只有 cobweb_find 用 at 过滤锚点）`)
    }
    if (!allowed.includes(k)) {
      throw toolError('E_ARGS', `未知参数 ${k}（${name} 只接受：${allowed.join(' / ')}）`)
    }
  }
  return a
}

function sessionOf(exec) {
  const s = exec?.agent?.session
  if (isPlainObject(s)) {
    if (typeof s.id === 'string' && s.id.trim()) return s
    if (isPlainObject(s.header) && typeof s.header.id === 'string' && s.header.id.trim()) return s
    if (isPlainObject(s.session) && typeof s.session.id === 'string' && s.session.id.trim()) return s
  }
  return null
}

function caseIdFromRef(ref) {
  const m = /^case:(c-[0-9a-f]+)/.exec(String(ref ?? ''))
  return m ? m[1] : null
}

function projectIdFromRef(ref) {
  const m = /^project:(p-[0-9a-f-]+)/.exec(String(ref ?? ''))
  return m ? m[1] : null
}

function scopeOfShowKind(kind) {
  if (kind === 'case' || kind === 'case_decision' || kind === 'case_anchor') return 'case'
  if (kind === 'theory') return 'theory'
  return 'project'
}

export function createCobwebTools({ getLib, pluginVersion, webDir: webDirOpt = 'cobweb', lockRoot, lockTtlMs, write: writeFn, now } = {}) {
  const webDir = webDirOpt
  const libOf = () => {
    const v = typeof getLib === 'function' ? getLib() : ''
    return typeof v === 'string' ? v.trim() : ''
  }
  const rootFor = (args, exec) => {
    const cwd = cwdOf(exec)
    const given = typeof args?.root === 'string' ? args.root.trim() : ''
    if (given) {
      const root = path.resolve(cwd, given)
      let st = null
      try {
        st = fs.statSync(root)
      } catch {
        st = null
      }
      if (!st || !st.isDirectory()) throw toolError('E_ROOT', `root 不是存在的目录：${given}`)
      return root
    }
    return findProjectRoot(cwd, webDir)
  }
  const lockOpts = { ...(lockRoot ? { lockRoot } : {}), ...(lockTtlMs ? { ttlMs: lockTtlMs } : {}) }
  const nowMs = () => (typeof now === 'function' ? now() : typeof now === 'number' ? now : Date.now())

  function recordFind(result, { scope, project_id, query, refs }, notes) {
    const ok = appendActivity({
      kind: 'find',
      source: 'tool',
      scope,
      ...(project_id ? { project_id } : {}),
      ...(typeof query === 'string' && query.trim() ? { query } : {}),
      refs: (refs ?? []).filter(Boolean).slice(0, 20),
    })
    if (!ok) notes.push('activity 写入失败（不影响本次检索结果）')
  }

  function recordOpen(result, { refs }, notes) {
    const scope = scopeOfShowKind(result.kind)
    const pid = projectIdFromRef(result.ref) ?? (scope === 'project' ? result.project_id ?? null : null)
    const cid = scope === 'case' ? caseIdFromRef(result.ref) : null
    const ok = appendActivity({
      kind: 'open',
      source: 'tool',
      scope,
      ...(pid ? { project_id: pid } : {}),
      ...(cid ? { case_id: cid } : {}),
      refs: (refs ?? []).filter(Boolean).slice(0, 20),
    })
    if (!ok) notes.push('activity 写入失败（不影响本次读取结果）')
  }

  // 只更 session（不建 basis、不改 default）；无会话 id 或失败只记 note。
  async function bindSessionBestEffort({ exec, projectId, root, notes }) {
    if (!projectId || !root) return
    const session = sessionOf(exec)
    if (!session) return
    try {
      const r = await bindSession({ session, projectId, root })
      if (r && r.ok === false && r.reason && r.reason !== 'no_session') {
        notes.push(`会话绑定未更新（${r.reason}；不影响本次结果）`)
      }
    } catch (e) {
      notes.push(`会话绑定失败（${e?.message ?? e}；不影响本次结果）`)
    }
  }

  const findTool = {
    name: 'cobweb_find',
    description:
      '在项目自己的 cobweb 知识网和本地知识库（案例/理论）里按词面检索，返回命中卡片（标题、路径、ref、status、信任层、版本、命中方式），不返回整篇正文。项目里已有的直接用项目概念；需要“别人怎么做过”的案例或“知识包里怎么说”的理论时再查库；案例按决定/锚点分条。不用于读正文（拿到 ref 后用 cobweb_show 按切片读）、不判断内容对错、不调用模型。输入：query 写本次主题词（关键词比整句命中高；query 是合法节点/锚点/read 引用时先精确解析；像 "C# async"、"React: hooks"、"node:fs" 这类不是合法引用的查询回退词面检索并在 notes 说明）；scope 选 all/project/case/theory（别名 library=case+theory、both=all）；可用 family / question_key / kind 收窄；path / at 只按项目路径与锚点过滤（path 匹配概念的 paths 与 anchors.at 的路径部分；at 匹配 anchors.at 的完整值或路径前缀；只影响 project 桶，卡片带匹配的 paths/anchors，不返正文）；top 每桶上限默认 10（工具夹 1–30）；空 query 仅在 scope≠all 或任一过滤（含 path/at）时列清单。deprecated 不隐藏、卡片带 status（记录缺则 null）。只读；返回要点：hits.project/case/theory 卡片、totals、truncated、inferred、notes。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '主题词（关键词比整句命中高）；合法节点/锚点/read 引用先精确解析；解析失败回退词面检索并在 notes 说明；空则需收窄' },
        scope: {
          type: 'string',
          enum: ['all', 'project', 'case', 'theory', 'library', 'both'],
          description: '查哪里：all（默认）/project/case/theory；library=case+theory、both=all 为一版别名',
        },
        top: { type: 'number', description: '每桶最多返回几条，默认 10，上限 30' },
        family: { type: 'string', description: '按案例 family 精确过滤（只留 case 桶）' },
        question_key: { type: 'string', description: '按 question_key 精确过滤（项目 Decision / 案例决定 / 案例级键；如 panel.current_state）' },
        kind: { type: 'string', description: '按锚点 kind 过滤（method/function/algorithm/tool/snippet/prompt/format/spec/other）' },
        path: {
          type: 'string',
          description: '按项目路径过滤（仅 project 桶）：匹配概念的 paths 与 anchors.at 的路径部分；项目根相对、去前导 ./、按目录边界前缀匹配（如 src/cobweb）；可与空 query 合用列清单',
        },
        at: {
          type: 'string',
          description: '按锚点 at 过滤（仅 project 桶）：完整 at（如 src/a.js#f）或路径前缀（如 src/a.js、src/cobweb）；卡片带匹配 anchors（含 kind/note，不返正文）',
        },
        include_inferred: { type: 'boolean', description: 'true 时才读 overlay 推断（只进顶层 inferred，不进 hits/证据）' },
        root: { type: 'string', description: '项目根目录；不传就从当前会话目录向上找' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('cobweb_find', args, COBWEB_FIND_KEYS)
        const explicitRoot = typeof a.root === 'string' && a.root.trim() ? path.resolve(cwdOf(exec), a.root.trim()) : null
        const root = rootFor(a, exec)
        const lib = libOf()
        const rawScope = typeof a.scope === 'string' && a.scope.trim() ? a.scope.trim() : 'all'
        const top = Math.min(Math.max(Number(a.top) || 10, 1), 30)
        const result = findConcepts({
          projectRoot: root,
          webDir,
          libraryDir: lib,
          query: typeof a.query === 'string' ? a.query : '',
          scope: rawScope,
          top,
          family: a.family,
          question_key: a.question_key,
          kind: a.kind,
          path: a.path,
          at: a.at,
          include_inferred: a.include_inferred === true,
        })
        const notes = result.notes ?? (result.notes = [])
        const refs = ['project', 'case', 'theory'].flatMap((b) => (result.hits[b] ?? []).map((h) => h.ref)).filter(Boolean)
        const normScope = rawScope === 'library' || rawScope === 'both' ? 'all' : rawScope
        recordFind(result, { scope: normScope, project_id: result.project_id, query: result.query, refs }, notes)
        if (!explicitRoot && result.project_id) {
          await bindSessionBestEffort({ exec, projectId: result.project_id, root, notes })
        }
        return result
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const showTool = {
    name: 'cobweb_show',
    description:
      '打开一个节点/锚点并返回按切片的内容（不返整篇）：项目概念/锚点、案例概览与决定/锚点、理论条目；ref 用 find 返回的 ref 或 read。不用于浏览整库/列清单（用 cobweb_find 空 query + 过滤）、不判断内容对错、不写任何文件、不调用模型。输入：ref 必填（如 project:<pid>/elements/x.md、project:<pid>/…/decisions/y.md#a1、theory:<pack>@<digest>/<rel>、case:<id>、case:<id>#d1、case:<id>#a1、cobweb/<rel>）；section 可选（project 概念/理论：标题或 L<a>-L<b>；案例：overview/failures/checks）；max_chars 默认 2000（200–8000）；include_inferred 才读 overlay 推断。案例只给概览/决定/锚点；理论旧 digest 显示当前正文并注明“依据包版本已变”；返回要点：content、fields、trust、version、edges、inferred、issues/warnings、notes。只读。',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string', description: '节点/锚点/read：project:<pid>[/<rel>[#aN]]、theory:<pack>@<digest>/<rel>、case:<id>[#dN|#aN]、cobweb/<rel>、<pack>/<rel>、cases/<id>/case.md' },
        section: { type: 'string', description: '切片：project 概念/理论用标题或 L<a>-L<b>；案例用 overview/failures/checks（默认 overview）' },
        max_chars: { type: 'number', description: '正文最大字符数，默认 2000，夹到 200–8000；截断会标明' },
        include_inferred: { type: 'boolean', description: 'true 时才读 overlay 推断（只进 inferred）' },
        root: { type: 'string', description: '项目根目录（project 节点必需；不传从会话目录向上找）' },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('cobweb_show', args, SHOW_KEYS)
        if (typeof a.ref !== 'string' || !a.ref.trim()) throw toolError('E_ARGS', '缺少必填参数 ref（节点/锚点/read）')
        const explicitRoot = typeof a.root === 'string' && a.root.trim() ? path.resolve(cwdOf(exec), a.root.trim()) : null
        const root = a.root != null || explicitRoot ? rootFor(a, exec) : null
        const rootUse = root ?? findProjectRoot(cwdOf(exec), webDir)
        const lib = libOf()
        const result = showNode({
          ref: a.ref,
          section: a.section,
          max_chars: a.max_chars,
          include_inferred: a.include_inferred === true,
          root: rootUse,
          webDir,
          libraryDir: lib,
        })
        const notes = result.notes ?? (result.notes = [])
        const refs = [result.ref ?? result.read ?? (typeof a.ref === 'string' ? a.ref.trim() : '')].filter(Boolean)
        recordOpen(result, { refs }, notes)
        if (!explicitRoot) {
          let pid = projectIdFromRef(result.ref)
          if (!pid && result.kind.startsWith('project') && rootUse) {
            try {
              pid = JSON.parse(fs.readFileSync(path.join(resolveWebDir(rootUse, webDir), 'basis.json'), 'utf8')).project_id ?? null
            } catch {
              pid = null
            }
          }
          if (pid) await bindSessionBestEffort({ exec, projectId: pid, root: rootUse, notes })
        }
        return result
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const writeTool = {
    name: 'cobweb_write',
    description:
      '新建、更新或移除项目 cobweb 知识网里的一条概念（OKF Markdown + frontmatter）：校验类型/必填字段/paths/refs/anchors/Decision/影响/依据，重建索引与日志，自动并入 basis，返回写后结构检查。只写项目；案例与理论只读；不用于写验收报告/签字/给内容背书（工具只把 generated 署成 dsh-cobweb/<版本>，不写 verified）。输入：path 是 cobweb 内路径（如 overview.md、elements/x.md、decisions/<写入日>-<slug>.md）；其余字段来自本次要记录的项目事实，更新时省略的字段保留原值、[] 清空、null 不接受。决定当时写：Decision 必填 question_key/choice/why；influences 写声明影响（role + effect + evidence，decisive 另需 counterfactual）；没记录的 options/alternatives/outcome/review/decided_at 留空。写前乐观锁：并发热点传 if_match（当前 generated.at 或 sha256:<hex>），不符抛 E_CONFLICT 且不写，不自动重试——重读后重写；E_LOCKED 时重试；校验 FAIL 零落盘、WARN 随结果返回。Decision 可由 agent 原地修订、删除或改类型：question_key/options/choice/why/decided_at/influences/alternatives/outcome/review 等字段可随时改写（日志记字段级变化）；status 可从 deprecated 改回（改回时默认清掉仅 deprecated 才接受的 superseded_by），superseded_by 可改；Decision 改成其他类型时，旧的决定专属字段未显式传入会自动去掉，显式传入的非 Decision 决定字段仍按 E_FIELD_NOT_APPLICABLE 拒绝。也可以新建决定文件并用旧文件 status:deprecated + superseded_by 指向新文件，但不再是唯一做法。Decision 写前仍校验普通字段形状与 influences 目标/版本；influences 的 version 可省（自动钉：theory / case / 外部 project；当前项目自身的 project: 影响不钉、留空，避免写自身决定后摘要自引用变 stale），写了须等于当前版本。返回要点：ok、path、created、status、generated、if_match、basis_created/basis_updated、issues/warnings/notes。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'cobweb 内的路径，如 overview.md、elements/x.md、decisions/<写入日>-<slug>.md；不能是 index.md/log.md/隐藏文件/assets/' },
        type: { type: 'string', enum: CONCEPT_TYPES, description: '概念类型：Overview / Architecture / Element / Interface / Procedure / Constraint / Decision；新建必填' },
        title: { type: 'string', description: '标题；新建必填，更新时省略则保留原值' },
        description: { type: 'string', description: '一句话说明；新建必填，更新时省略则保留原值' },
        body: { type: 'string', description: '正文 Markdown（唯一可多行的字段）；更新时省略则保留原文' },
        paths: { type: 'array', items: { type: 'string' }, description: '项目根相对路径（必须真实存在、不越界）；Element 必填' },
        refs: {
          type: 'array',
          items: { type: 'string' },
          description: '依据/导航（cites，不是影响）：库内包路径 <pack>/<rel>、theory:/case:/project: 节点或锚点、公开 URL；写时严格、查时宽松',
        },
        tags: { type: 'array', items: { type: 'string' }, description: '可选标签' },
        sources: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'OKF source 列表，原样保留；更新时省略则保留原值' },
        anchors: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
          description: '代码/文档锚点：{id:aN 连续, at: 路径[#Lx-Ly|#符号|#标题], kind, note?, from?, implements?}；at 基准=项目根；目标存在且在界，符号找不到只 WARN',
        },
        question_key: { type: 'string', description: '仅 Decision：问题键（2–4 段小写点分，如 panel.current_state）；同 key 才并排' },
        options: { type: 'array', items: { type: 'string' }, description: '仅 Decision：≥2 项、非空、互异、单行；没记录就留空' },
        choice: { type: 'string', description: '仅 Decision：选了什么（有 options 时须 ∈ options）' },
        why: { type: 'string', description: '仅 Decision：决定当时的理由（不写事后合理化）' },
        decided_at: { type: 'string', description: '仅 Decision：决定发生时间 RFC3339；不知道留空，不拿 generated.at 冒充' },
        influences: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
          description: '仅 Decision：声明影响 [{node, role: decisive|constraint|option|framing|post_hoc, effect, evidence, counterfactual?, version?, title?}]；decisive 必须 counterfactual+evidence；version 可省（自动钉：theory / case / 外部 project；当前项目自身的 project: 影响不钉、留空，避免写自身决定后摘要自引用变 stale），写了须等于当前版本',
        },
        alternatives: {
          type: 'array',
          items: { type: 'object', additionalProperties: true },
          description: '仅 Decision：备选 [{option, rejected_because?, when_better?, evidence?}]；when_better 无 evidence 只 WARN',
        },
        outcome: { type: 'object', additionalProperties: true, description: '仅 Decision：实际结果 {observed, numbers?, evidence?, at?}；没回看就留空；可后续更新' },
        review: { type: 'object', additionalProperties: true, description: '仅 Decision：复盘 {verdict: 成立|不成立|未知, when_other_better?, note?, at?}；只校验形状，不要求必须写；可后续更新' },
        status: { type: 'string', enum: ['draft', 'stable', 'deprecated'], description: 'draft（默认）/stable/deprecated；stable 无 human verified 仍落 draft；deprecated 必须有 superseded_by；可后续更新（deprecated 可改回，改回时默认清掉 superseded_by）' },
        superseded_by: { type: 'string', description: '仅 status=deprecated：指向取代它的概念（cobweb 内路径或相对链接）；须已存在；可改/清空；非 deprecated 时带值会 E_FIELD_NOT_APPLICABLE' },
        if_match: { type: 'string', description: '乐观锁：现有文件的 generated.at 精确串或 sha256:<64hex>；不符 E_CONFLICT 不写；新文件带它一律冲突' },
        remove: { type: 'boolean', description: 'true 时删除这条概念（不可恢复；Decision 也可删）；此时只接受 path/root/if_match/library' },
        root: { type: 'string', description: '项目根目录；不传就从当前会话目录向上找' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('cobweb_write', args, WRITE_KEYS)
        if (typeof a.path !== 'string' || !a.path.trim()) throw toolError('E_ARGS', '缺少必填参数 path（cobweb 内 .md 路径）')
        const root = rootFor(a, exec)
        const lib = libOf()
        const web = resolveWebDir(root, webDir)
        const rel = typeof a.path === 'string' ? a.path : ''
        const session = sessionOf(exec)
        const baseOpts = { webDir: web, projectRoot: root, libraryDir: lib, now: nowMs(), ...(writeFn ? { write: writeFn } : {}) }

        if (a.remove === true) {
          const extra = Object.keys(a).filter((k) => !['path', 'root', 'library', 'remove', 'if_match'].includes(k))
          if (extra.length) throw toolError('E_ARGS', `remove:true 时只接受 path/root/if_match/library，不接受：${extra.join('/')}`)
          const out = await withBundleLock(
            web,
            async () => {
              const r = removeConcept({ ...baseOpts, rel, ifMatch: a.if_match })
              return r
            },
            lockOpts,
          )
          const notes = out.notes ?? (out.notes = [])
          if (!session) notes.push('未提供会话 id：跳过会话绑定（不影响移除结果）')
          return out
        }

        const meta = {}
        for (const key of WRITE_FIELDS) {
          if (key === 'body') continue
          if (a[key] !== undefined) meta[key] = a[key]
        }
        const out = await withBundleLock(
          web,
          async () => {
            const r = writeConcept({ ...baseOpts, rel, meta, body: a.body, ifMatch: a.if_match })
            const notes = r.notes ?? (r.notes = [])
            // 成功后在项目锁内 best-effort 绑 session+default（失败只 notes，不改写结果）。
            if (r.project_id) {
              try {
                await bindProject({ session, projectId: r.project_id, root, now: nowMs() })
              } catch (e) {
                notes.push(`会话/默认绑定失败（不改变写入结果）：${e?.message ?? e}`)
              }
            }
            return r
          },
          lockOpts,
        )
        return out
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const checkTool = {
    name: 'cobweb_check',
    description:
      '检查项目知识网的结构：必填字段/类型/paths/正文链接/锚点/Decision 字段/refs/influences/basis 对账/索引/日志/空类；scope=case|all 才含旧案例 WARN（如 W_INDEX_TRUST_STALE）；data_readiness 始终全量。不用于判断内容对错、不产出“通过/报告/签字/验收”。输入：root 可选（不传从会话目录向上找）；scope=project（默认）/case/all。返回要点：ok（只对本 scope 无 FAIL）、concepts、counts、gaps、issues/warnings、basis、data_readiness、notes。只读，不写项目/案例/理论/overlay/activity。',
    parameters: {
      type: 'object',
      properties: {
        root: { type: 'string', description: '项目根目录；不传就从当前会话目录向上找' },
        scope: { type: 'string', enum: ['project', 'case', 'all'], description: '检查范围：project（默认，项目概念/basis）/case（案例侧）/all（两者）' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('cobweb_check', args, CHECK_KEYS)
        const explicitRoot = typeof a.root === 'string' && a.root.trim() ? path.resolve(cwdOf(exec), a.root.trim()) : null
        const root = rootFor(a, exec)
        const lib = libOf()
        const scope = typeof a.scope === 'string' && a.scope.trim() ? a.scope.trim() : 'project'
        if (!['project', 'case', 'all'].includes(scope)) throw toolError('E_ARGS', `scope 非法：'${scope}'（project/case/all）`)
        const result = checkWeb({ root, webDir, libraryDir: lib, scope })
        const notes = result.notes ?? (result.notes = [])
        if (!explicitRoot && result.basis?.present && result.basis?.project_id) {
          await bindSessionBestEffort({ exec, projectId: result.basis.project_id, root, notes })
        }
        return result
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  // ── 别名（一版；notes 提示迁移） ───────────────────────────────────

  const askTool = {
    name: 'scribe_ask',
    description:
      '【别名一版，请改用 cobweb_find】在本地知识库（案例+理论）里按词面检索并返回与 cobweb_find 同形的卡片；不加项目桶。不用于读正文（用 cobweb_show）、不判断内容对错、不调用模型。输入：query 必填（关键词）；top 默认 20（夹 1–30）；root/library 可选。返回：hits/totals/truncated/notes（同 cobweb_find），notes 会提示迁移到 cobweb_find。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '主题词（关键词比整句命中高）' },
        top: { type: 'number', description: '最多返回几条，默认 20，上限 30' },
        root: { type: 'string', description: '项目根目录（可选；别名不查项目桶，仅用于解析/记录）' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('scribe_ask', args, ASK_KEYS)
        const q = typeof a.query === 'string' ? a.query.trim() : ''
        if (!q) throw toolError('E_EMPTY_QUERY', 'query 不能为空（别名不做空 query 列清单；列理论清单用 cobweb_find({scope:"theory"})）')
        const root = rootFor(a, exec)
        const lib = libOf()
        const top = Math.min(Math.max(Number(a.top) || 20, 1), 30)
        const result = findConcepts({ projectRoot: root, webDir, libraryDir: lib, query: q, scope: 'library', top })
        const notes = result.notes ?? (result.notes = [])
        notes.push('scribe_ask 是过渡别名（只保留一版）：请改用 cobweb_find（scope 用 all/project/case/theory；library 别名同义）')
        const refs = ['case', 'theory'].flatMap((b) => (result.hits[b] ?? []).map((h) => h.ref)).filter(Boolean)
        recordFind(result, { scope: 'all', project_id: result.project_id, query: q, refs }, notes)
        return result
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const aliasShowTool = {
    name: 'scribe_show',
    description:
      '【别名一版，请改用 cobweb_show】打开一个节点/锚点并返回切片内容；支持 ref 直通，也兼容旧 {slug, file}（cases/<x>.md → 旧案例；其余 → 理论包内路径）。不用于列包摘要/清单（用 cobweb_find 空 query + scope、或 /cobweb case list、/cobweb lib list）、不写文件、不调用模型。输入：ref 或 {slug, file}（两者必居其一）；section/max_chars 可选；family 仅兼容收参不生效。返回同 cobweb_show，notes 提示迁移。',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string', description: '节点/锚点/read（同 cobweb_show 的 ref）' },
        slug: { type: 'string', description: '旧参数：包名（需与 file 同给）' },
        file: { type: 'string', description: '旧参数：包内路径，如 procedures/x.md 或 cases/x.md' },
        family: { type: 'string', description: '旧参数：仅兼容收参，不生效' },
        section: { type: 'string', description: '切片（同 cobweb_show）' },
        max_chars: { type: 'number', description: '正文最大字符数（默认 2000）' },
        root: { type: 'string', description: '项目根目录（可选）' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('scribe_show', args, ALIAS_SHOW_KEYS)
        const rootForShow = () => {
          try {
            return typeof a.root === 'string' && a.root.trim() ? path.resolve(cwdOf(exec), a.root.trim()) : findProjectRoot(cwdOf(exec), webDir)
          } catch {
            return null
          }
        }
        let ref = typeof a.ref === 'string' ? a.ref.trim() : ''
        if (!ref) {
          const slug = typeof a.slug === 'string' ? a.slug.trim() : ''
          const file = typeof a.file === 'string' ? a.file.trim() : ''
          if (slug && file) {
            ref = `${slug}/${file.replace(/^\/+/, '')}`
          } else {
            throw toolError(
              'E_ARGS',
              'scribe_show 需要 ref，或 {slug, file}；包摘要/清单不再支持：用 cobweb_find({scope:"theory", family}) 或 cobweb_find 空 query 过滤；案例清单用 /cobweb case list；库清单用 /cobweb lib list',
            )
          }
        }
        if (typeof a.ref === 'string' && a.ref.trim() && a.slug != null) {
          throw toolError('E_ARGS', 'ref 与 slug/file 只能给一种')
        }
        const rootUse = rootForShow()
        const lib = libOf()
        const result = showNode({ ref, section: a.section, max_chars: a.max_chars, root: rootUse, webDir, libraryDir: lib })
        const notes = result.notes ?? (result.notes = [])
        notes.push('scribe_show 是过渡别名（只保留一版）：请改用 cobweb_show（ref 直接传；旧 slug/file 映射为 case:/theory: ref）')
        const refs = [result.ref ?? result.read ?? ref].filter(Boolean)
        recordOpen(result, { refs }, notes)
        return result
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  return [findTool, showTool, writeTool, checkTool, askTool, aliasShowTool]
}

// 别名与正名的映射（index.js 与测试共用；不另设别名文件）。
export const COBWEB_TOOL_NAMES = ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check']
export const COBWEB_ALIAS_NAMES = ['scribe_ask', 'scribe_show']
