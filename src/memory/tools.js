// 6 个记忆模型工具（首期默认面）：
//   memory_search / memory_read / memory_write / memory_forget / memory_status / memory_review
// memory_admin / memory_causal 首期未实现：不注册假工具（默认封印）。
// 工具只做参数白名单与错误归一；写门/候选/人确认/锁/审计都在 service。
// 工具不能批准提案、不能写 verified、不能硬删；这些只走 /memory 命令（human actor）。

import { ENTRY_KINDS, ENTRY_STATUSES, MEMORY_TOOL_NAMES } from './service.js'
import { isPlainObject } from '../cobweb/ids.js'

const text = (value) => [{ type: 'text', text: JSON.stringify(value) }]
const OUT = { schema: { type: 'object', additionalProperties: true }, render: (_args, value) => text(value) }

function toolError(code, message) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  e.issues = [{ level: 'FAIL', code, path: '', message }]
  return e
}

function normalizeError(e) {
  if (e && typeof e === 'object' && typeof e.code === 'string' && /^E_[A-Z0-9_]+$/.test(e.code)) {
    if (!String(e.message ?? '').startsWith(`${e.code} `)) e.message = `${e.code} ${e.message ?? ''}`.trim()
    return e
  }
  const msg = String(e?.message ?? e ?? '未知错误')
  const m = /^(E_[A-Z0-9_]+)\b/.exec(msg)
  const code = m ? m[1] : 'E_MEMORY_FAIL'
  const err = new Error(m ? msg : `${code} ${msg}`)
  err.code = code
  err.issues = [{ level: 'FAIL', code, path: '', message: msg }]
  return err
}

function checkArgs(name, args, allowed) {
  const a = args == null ? {} : args
  if (!isPlainObject(a)) throw toolError('E_ARGS', `${name} 的参数必须是对象`)
  for (const k of Object.keys(a)) {
    if (['verified', 'status', 'generated', 'approved', 'review'].includes(k)) {
      throw toolError('E_ARGS', `不接受参数 ${k}：verified/状态/人裁决只能由人走 /memory proposals|review；generated 由工具署名`)
    }
    if (!allowed.includes(k)) throw toolError('E_ARGS', `未知参数 ${k}（${name} 只接受：${allowed.join(' / ')}）`)
  }
  return a
}

function execCtx(exec) {
  const s = exec?.agent?.session
  return {
    agent: exec?.agent ?? null,
    sessionId: s?.id ?? s?.header?.id ?? 'default',
    cwd: s?.header?.cwd,
  }
}

const SEARCH_KEYS = ['query', 'scope', 'kind', 'tags', 'limit', 'include', 'include_expired', 'mode']
const READ_KEYS = ['ref', 'scope', 'include_body']
const WRITE_KEYS = ['id', 'kind', 'title', 'body', 'scope', 'tags', 'importance', 'valid_until', 'supersedes', 'mode']
const FORGET_KEYS = ['ref', 'action', 'reason']
const STATUS_KEYS = ['include_entries', 'limit']
const REVIEW_KEYS = ['action', 'ref', 'limit']

export function createMemoryTools({ service, version = '0.4.0' } = {}) {
  if (!service) throw new Error('createMemoryTools 需要 service')
  const withCtx = (fn) => async (args, exec) => fn(args, execCtx(exec))

  const searchTool = {
    name: 'memory_search',
    description:
      '检索本地通用记忆（user/project/session 三轨），返回带 ref、kind、scope、status、trust 的命中卡片与片段；默认只返回 active 且未过期条目，disputed/superseded/candidate/archived 需显式 include。不用于读完整条目（用 memory_read）、不写、不读 cobweb/ 项目知识网（项目概念/决策/证据用 cobweb_find/cobweb_show）、不判断内容对错、不调用模型。输入：query 关键词（空=列出）；scope 默认 auto（user+project+session）；kind/tags 过滤；limit 默认 8；include 可加 candidate/disputed/superseded/archived/rejected/all；include_expired=true 才看过期；mode 首期只支持 lexical（语义/图/因果未实现）。返回要点：hits、count、totalMatched、issues、notes。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: '检索词；空则列出当前作用域的 active 条目' },
        scope: { type: 'string', enum: ['auto', 'user', 'project', 'session', 'all'], description: '默认 auto（当前会话可用的三轨）；all 同 auto' },
        kind: { type: 'string', enum: ENTRY_KINDS, description: '按 kind 过滤' },
        tags: { type: 'array', items: { type: 'string' }, description: '按标签过滤（须全部命中）' },
        limit: { type: 'number', description: '最多返回几条，默认 8，夹到 1–20' },
        include: { type: 'array', items: { type: 'string', enum: [...ENTRY_STATUSES, 'all'] }, description: '额外包含的状态；默认只 active。显式查询/审计才加 disputed/superseded/candidate' },
        include_expired: { type: 'boolean', description: 'true 时才返回已过期条目（自动注入永不包含）' },
        mode: { type: 'string', enum: ['lexical'], description: '首期只支持 lexical；semantic/hybrid/graph/causal 未实现' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_search', args, SEARCH_KEYS)
        const c = execCtx(exec)
        return await service.search({
          ...c,
          query: typeof a.query === 'string' ? a.query : '',
          scope: a.scope ?? 'auto',
          kind: a.kind ?? '',
          tags: a.tags ?? [],
          limit: a.limit ?? 8,
          include: a.include ?? [],
          includeExpired: a.include_expired === true,
          mode: a.mode ?? 'lexical',
        })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const readTool = {
    name: 'memory_read',
    description:
      '按 id 或 ref（memory:<scope>:<id> / memory:<id>）读一条本地记忆的完整内容与元数据；读会计 read_count（不改变内容）。不用于搜索列表（用 memory_search）、不写、不读 cobweb/ 项目概念（用 cobweb_show）。输入：ref 必填；scope 可选（限 user/project/session，省略则按当前三轨找）；include_body=false 可只看元数据。返回要点：entry（含 body）、ref、scope；找不到报 E_MEMORY_NOT_FOUND。',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string', description: '记忆 id 或 memory:<scope>:<id>（如 m-xxx 或 memory:project:m-xxx）' },
        scope: { type: 'string', enum: ['user', 'project', 'session'], description: '限定作用域；省略则自动查找' },
        include_body: { type: 'boolean', description: '默认 true；false 只返回元数据' },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_read', args, READ_KEYS)
        if (typeof a.ref !== 'string' || !a.ref.trim()) throw toolError('E_ARGS', '缺少必填参数 ref')
        return await service.read({ ...execCtx(exec), ref: a.ref, scope: a.scope ?? null, includeBody: a.include_body !== false })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const writeTool = {
    name: 'memory_write',
    description:
      '显式写入/更新一条本地通用记忆（fact/preference/decision/lesson/handoff/project/procedure/note/summary）。写门按 WRT-01：显式写默认 direct，可传 mode=candidate 进候选；自动/高风险/策略要求时只产 candidate，不自动生效。不能写 verified、不能改 status、不能批准候选、不能硬删；不代写 cobweb/（项目决策/证据只走 cobweb_write）。输入：新建给 kind/title/body（scope 默认 auto：项目内→project，否则 user）；更新给 id 并只传要改的字段；supersedes 指向同作用域旧条目；valid_until 用 ISO 时间；标签/来源/版本由写门维护。返回要点：id、ref、action、candidate、status、dedupe、warnings、redacted。',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: '更新已有条目时给 id；省略=新建' },
        kind: { type: 'string', enum: ENTRY_KINDS, description: '条目类型，默认 note' },
        title: { type: 'string', description: '一行标题（<=160 字）；新建必填' },
        body: { type: 'string', description: 'Markdown 正文；新建必填，更新可选；<=20000 字' },
        scope: { type: 'string', enum: ['auto', 'user', 'project', 'session'], description: '默认 auto；显式 project 需要项目上下文，scope 被配置关闭时拒绝' },
        tags: { type: 'array', items: { type: 'string' }, description: '标签（<=12 个，每个 <=32 字）' },
        importance: { type: 'number', description: '0..1；默认 0.5；只影响排序/注入预算' },
        valid_until: { type: 'string', description: 'ISO 时间；过期后默认检索/自动注入排除，可显式 include_expired' },
        supersedes: { type: 'string', description: '要取代的旧条目 id（同作用域）；候选在人工确认时才真正取代旧条目' },
        mode: { type: 'string', enum: ['direct', 'candidate'], description: '默认 direct（受 WRT-01 约束）；candidate=进候选，需 /memory proposals|review 人确认' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_write', args, WRITE_KEYS)
        return await service.write({
          ...execCtx(exec),
          id: a.id ?? null,
          kind: a.kind ?? (a.id ? undefined : 'note'),
          title: a.title ?? '',
          body: a.body ?? '',
          scope: a.scope ?? 'auto',
          tags: a.tags ?? [],
          importance: a.importance,
          valid_until: a.valid_until,
          supersedes: a.supersedes ?? null,
          mode: a.mode ?? 'direct',
          actor: 'model',
        })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const forgetTool = {
    name: 'memory_forget',
    description:
      '归档/标争议/恢复一条本地记忆（默认 archive 软删；不删除真源外的数据）。不用于硬删（硬删只走 /memory purge <id> --yes，会进 trash）、不用于取代（取代用 memory_write({supersedes})）、不用于修改内容（用 memory_write）、不批准候选/不写 verified。输入：ref 必填；action=archive|dispute|restore，默认 archive；reason 可选（记审计）。返回要点：id、action、status。',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string', description: '记忆 id 或 memory:<scope>:<id>' },
        action: { type: 'string', enum: ['archive', 'dispute', 'restore'], description: '默认 archive；dispute 标争议（不自动注入）；restore 恢复 archived/rejected/disputed' },
        reason: { type: 'string', description: '可选原因，只记审计（不写正文）' },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_forget', args, FORGET_KEYS)
        if (typeof a.ref !== 'string' || !a.ref.trim()) throw toolError('E_ARGS', '缺少必填参数 ref')
        const c = execCtx(exec)
        return await service.forget({ ...c, id: a.ref, action: a.action ?? 'archive', reason: a.reason ?? '', actor: 'model' })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const statusTool = {
    name: 'memory_status',
    description:
      '只读查看记忆开关/模式/预设、各作用域条目计数、待人工确认数量、注入预算、最近注入与最近审计；不返回整库正文，不把“注入次数”当效果，不验收。不用于搜索条目（用 memory_search）、不用于改开关（/memory on|off|preset|set）。输入：include_entries 可选列最近条目卡片；limit 控制条数。返回要点：memory（enabled/preset/toolGroups/pending/implemented/knw）、counts、pending、stores、budgets、lastInjection、recentAudit、issues。',
    parameters: {
      type: 'object',
      properties: {
        include_entries: { type: 'boolean', description: 'true 时附最近条目卡片（默认 false）' },
        limit: { type: 'number', description: 'include_entries 时最多几条；默认 20，夹到 1–100' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_status', args, STATUS_KEYS)
        return await service.status({ ...execCtx(exec), includeEntries: a.include_entries === true, limit: a.limit })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  const reviewTool = {
    name: 'memory_review',
    description:
      '只读查看待人工确认的候选/争议、同标题冲突与过期条目；inspect 可读一条候选/争议的完整内容。写/裁决（批准候选、否定、resolve conflict）不在这里：通用记忆的 verified/提案批准/最终裁决只能人走 /memory proposals|review（或面板）；模型可用 memory_write 在 WRT-01 下写候选，但不能自证。不用于批准、不用于改状态、不替代 cobweb 的 /cobweb verify|case verify。输入：action=list|inspect，默认 list；inspect 需 ref；limit 默认 20。',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'inspect'], description: '默认 list；inspect 查看单条候选/争议' },
        ref: { type: 'string', description: 'inspect 时的记忆 id 或 memory:<scope>:<id>' },
        limit: { type: 'number', description: 'list 最多几条，默认 20，夹到 1–50' },
      },
      additionalProperties: false,
    },
    output: OUT,
    async execute(args, exec) {
      try {
        const a = checkArgs('memory_review', args, REVIEW_KEYS)
        return await service.review({ ...execCtx(exec), action: a.action ?? 'list', id: a.ref ?? null, limit: a.limit ?? 20, actor: 'model' })
      } catch (e) {
        throw normalizeError(e)
      }
    },
  }

  return [searchTool, readTool, writeTool, forgetTool, statusTool, reviewTool]
}

export { MEMORY_TOOL_NAMES }
