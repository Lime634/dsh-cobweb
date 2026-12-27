// 记忆面板后端（/okf/net/memory）：GET 状态/控件/待确认；POST 开关/预设/方法/会话模式/人确认/重置。
// 契约见 docs/plans/15-memory-panel.md §3。
//
// 职责边界：
// - 本模块只做 HTTP 入参校验、控件描述（control）、动作分派与响应拼装；
//   开关/预设/值域/写策略/状态机/审计仍由 service 与 config/catalog 决定，不另写一套写门。
// - actor 由调用方（net/api.js）按配置 userName 固定为 human:<userName>；请求体不得自带。
// - 每个 action 只接受白名单字段；未知键（含 actor/verified/status）一律 E_ARGS。
// - 未实现/未接线的值不伪造效果：控件里 supported:false；提交时由 service 拒绝
//   （如 STO-01=okf、STO-02=global、INJ-05=full-or-near-full），或保留原值
//   （CAP-02/INJ-01 的未支持 trigger、WRT-01.risky）。
// - 对象型控件（INJ-06/LIF-01/WRT-01）在面板侧补一层形状校验：缺键、字符串数字、
//   缺 enabled、WRT-01 改 risky 一律 400，避免 service 的宽松通过导致字段被静默丢弃；
//   范围与未实现值仍由 service 报原码（E_MEMORY_VALUE / E_MEMORY_NOT_IMPLEMENTED）。
// - 响应 schema 固定 dsh-cobweb/memory@1；错误形状 {schema, ok:false, as_of, error:{code,message}}。

import fs from 'node:fs'
import path from 'node:path'

import { PRESET_IDS, SESSION_MODES } from './config.js'
import { WIRED_METHODS } from './implemented.js'
import { clip, nowIso } from './util.js'

export const MEMORY_PANEL_SCHEMA = 'dsh-cobweb/memory@1'
export const MEMORY_PANEL_ACTIONS = ['enabled', 'preset', 'set', 'mode', 'approve', 'dismiss', 'reset']

const MAX_CWD_CHARS = 4096
const REVIEW_LIMIT = 20

const SESSION_MODE_NAMES = { auto: '自动', 'write-only': '只写', off: '关' }

// 面板只列出能单独改并改变运行的 11 项（WIRED）；顺序固定，和 /memory status 的 wiredMethods 一致。
// 完成度/覆盖台账（implemented/partial/design、计数、首期未实现提示）属于项目记录与
// /memory status --json，不进产品面板的 GET 响应，也不渲染。
// 控件描述（§3.3）。前端按 kind 渲染，不自行猜测可选值；所有选项统一 {id, supported}。
// triggers 列表与 config.js 的 TRIGGER_TOKENS 对齐（该表未导出，这里显式列出；测试会逐项验证
// service 仍接受这些 token，避免两处漂移）：
//   CAP-02：turn-end / decision / event / turn-start / compaction / per-turn
//   INJ-01：session-start / turn / step / compaction / explicit / pre-action / failure
const TRIGGER_TOKENS = {
  // 首期只处理轮末（turn/end）；decision/event 等未实现，保留在值里但不生效。
  'CAP-02': [
    { id: 'turn-end', supported: true },
    { id: 'decision', supported: false },
    { id: 'event', supported: false },
    { id: 'turn-start', supported: false },
    { id: 'compaction', supported: false },
    { id: 'per-turn', supported: false },
  ],
  // session-start/turn/step/compaction/explicit 参与注入门控；pre-action/failure 未实现。
  'INJ-01': [
    { id: 'session-start', supported: true },
    { id: 'turn', supported: true },
    { id: 'step', supported: true },
    { id: 'compaction', supported: true },
    { id: 'explicit', supported: true },
    { id: 'pre-action', supported: false },
    { id: 'failure', supported: false },
  ],
}

// [id, supported] → [{id, supported}]；没列出的选项在 supported 集合外即 false。
function options(list, supported) {
  const ok = new Set(supported)
  return list.map((id) => ({ id, supported: ok.has(id) }))
}

const CONTROL_TEMPLATES = {
  'CAP-01': { kind: 'boolean' },
  'INJ-04': { kind: 'boolean' },
  'INJ-08': { kind: 'boolean' },
  'CAP-02': { kind: 'triggers', triggers: TRIGGER_TOKENS['CAP-02'] },
  'INJ-01': { kind: 'triggers', triggers: TRIGGER_TOKENS['INJ-01'] },
  // 单 MD / 多 MD 已实现；okf 首期未实现（预设 okf 会进 pending:value，值回退基线）。
  'STO-01': { kind: 'enum', options: options(['single-md', 'multi-md', 'okf'], ['single-md', 'multi-md']) },
  // 三轨已实现；global 未实现（预设 okf 会进 pending:value，值回退基线）。
  'STO-02': { kind: 'multi', options: options(['session', 'project', 'user', 'global'], ['session', 'project', 'user']) },
  // 前四种已实现；full-or-near-full 未实现（预设 full 会进 pending:value，值回退基线）。
  'INJ-05': {
    kind: 'enum',
    options: options(
      ['map+snippet', 'summary+index+few-snippets', 'map+summary+snippet', 'map+summary', 'full-or-near-full'],
      ['map+snippet', 'summary+index+few-snippets', 'map+summary+snippet', 'map+summary'],
    ),
  },
  // 只接受 maxTokensPerTurn / maxEntries；dedupe/priority/overflow 等由预设携带，set 不带 extra 键。
  'INJ-06': {
    kind: 'numbers',
    fields: [
      { key: 'maxTokensPerTurn', min: 60, max: 2000, step: 50 },
      { key: 'maxEntries', min: 1, max: 20, step: 1 },
    ],
  },
  // enabled 可开关；halfLifeDays / floor 为数值。
  'LIF-01': {
    kind: 'object',
    toggle: true,
    fields: [
      { key: 'halfLifeDays', min: 1, step: 1 },
      { key: 'floor', min: 0, max: 1, step: 0.05 },
    ],
  },
  // explicit: direct/candidate/off；auto: candidate/off；risky 只读、保留原值（首期审批瀑布未实现）。
  'WRT-01': {
    kind: 'selects',
    fields: [
      { key: 'explicit', options: options(['direct', 'candidate', 'off'], ['direct', 'candidate', 'off']) },
      { key: 'auto', options: options(['candidate', 'off'], ['candidate', 'off']) },
    ],
    readonly: ['risky'],
    note: 'risky 字段保留原值；高风险写审批当前不支持在面板中修改，显示为只读。',
  },
}

const WRT_FIELDS = {
  explicit: ['direct', 'candidate', 'off'],
  auto: ['candidate', 'off'],
}

const ACTION_FIELDS = {
  enabled: ['action', 'enabled'],
  preset: ['action', 'preset'],
  set: ['action', 'id', 'value'],
  mode: ['action', 'mode'],
  approve: ['action', 'id', 'note'],
  dismiss: ['action', 'id', 'reason'],
  reset: ['action'],
}

function panelError(code, message, detail) {
  const e = new Error(message)
  e.code = code
  if (detail !== undefined) e.detail = detail
  return e
}

function isPlainObj(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v))
}

function requireService(service) {
  if (!service || typeof service.status !== 'function' || typeof service.review !== 'function' || typeof service.resolveFor !== 'function') {
    throw panelError('E_NOT_READY', '记忆子系统不可用（初始化失败或未装配）；请检查启动日志')
  }
  return service
}

function requireActor(actor) {
  if (typeof actor !== 'string' || !/^human:.+$/.test(actor)) {
    throw panelError('E_INTERNAL', '记忆面板的 actor 必须由服务端固定为 human:<userName>')
  }
  return actor
}

// ── 查询参数（GET 与 POST 共用：session / cwd 都在 query string，不在请求体） ──────────────

export function validatePanelCwd(raw) {
  if (raw === undefined) return undefined
  if (typeof raw !== 'string' || raw.length === 0) throw panelError('E_ARGS', 'cwd 必须是非空字符串路径')
  if (raw.includes('\0')) throw panelError('E_ARGS', 'cwd 不能包含 NUL 字符')
  if (raw.length > MAX_CWD_CHARS) throw panelError('E_ARGS', `cwd 过长（上限 ${MAX_CWD_CHARS} 字符）`)
  if (!path.isAbsolute(raw)) throw panelError('E_ARGS', `cwd 必须是绝对路径：${clip(raw, 120)}`)
  let stat
  try {
    stat = fs.statSync(raw)
  } catch {
    throw panelError('E_ARGS', `cwd 不存在或不可访问：${clip(raw, 120)}`)
  }
  if (!stat.isDirectory()) throw panelError('E_ARGS', `cwd 不是目录：${clip(raw, 120)}`)
  return raw
}

export function parseMemoryPanelQuery(searchParams) {
  const q = searchParams && typeof searchParams.get === 'function' ? searchParams : new URLSearchParams('')
  const rawSession = q.get('session')
  const sessionId = rawSession == null || rawSession === '' ? 'default' : rawSession
  const hasCwd = typeof q.has === 'function' ? q.has('cwd') : q.get('cwd') != null
  // 不带 cwd → undefined，由 service 走默认上下文；带了就严格校验（?cwd= 空串也算不合法）。
  const cwd = hasCwd ? validatePanelCwd(q.get('cwd')) : undefined
  return { sessionId, cwd }
}

// ── 控件/状态拼装 ─────────────────────────────────────────────────────────────────────────

export function panelControlFor(id) {
  const t = CONTROL_TEMPLATES[id]
  if (!t) throw panelError('E_INTERNAL', `内部错误：${id} 没有控件描述`)
  return clone(t)
}

function buildPanelMethods(resolved) {
  const methods = resolved?.methods ?? {}
  return WIRED_METHODS.map((id) => {
    const entry = methods[id]
    if (!entry || typeof entry !== 'object') throw panelError('E_INTERNAL', `内部错误：解析结果缺少已接线方法 ${id}`)
    return {
      id,
      name: entry.name,
      value: entry.value,
      enabled: entry.enabled,
      source: entry.source,
      pending: entry.pending ?? null,
      control: panelControlFor(id),
    }
  })
}

function buildPresets(service, resolved) {
  const current = resolved?.preset ?? null
  return service.presets().map((p) => ({ ...p, current: p.id === current }))
}

function buildSessionModes(resolved) {
  const current = resolved?.sessionMode ?? 'auto'
  return SESSION_MODES.map((id) => ({ id, name: SESSION_MODE_NAMES[id] ?? id, current: id === current }))
}

// 产品面板不展示实现账本：去掉完成度/只读清单/首期偏差提示；运行时 pending 与候选/争议留用。
// 完整状态与台账仍由 /memory status --json（service.status）提供，项目记录见 cobweb/ 与计划 17。
function panelStatus(status) {
  const memory = status && status.memory && typeof status.memory === 'object' ? status.memory : null
  if (!memory) return status
  const lean = { ...memory }
  for (const key of ['implemented', 'partialMethods', 'designMethods', 'wiredMethods', 'wiredNote', 'knw']) delete lean[key]
  if (Array.isArray(lean.notices)) lean.notices = lean.notices.filter((n) => n && n.kind !== 'first-slice')
  return { ...status, memory: lean }
}

export async function buildMemoryPanelState(service, { sessionId = 'default', cwd } = {}) {
  const svc = requireService(service)
  const sid = sessionId == null || sessionId === '' ? 'default' : String(sessionId)
  const resolved = svc.resolveFor(sid)
  const status = panelStatus(await svc.status({ sessionId: sid, cwd }))
  const review = await svc.review({ action: 'list', cwd, sessionId: sid, limit: REVIEW_LIMIT })
  const controls = {
    methods: buildPanelMethods(resolved),
    presets: buildPresets(svc, resolved),
    sessionModes: buildSessionModes(resolved),
  }
  return { status, controls, review }
}

export async function handleMemoryGet({ service, sessionId = 'default', cwd } = {}) {
  const svc = requireService(service)
  const sid = sessionId == null || sessionId === '' ? 'default' : String(sessionId)
  const safeCwd = validatePanelCwd(cwd)
  const panel = await buildMemoryPanelState(svc, { sessionId: sid, cwd: safeCwd })
  const as_of = nowIso()
  return { schema: MEMORY_PANEL_SCHEMA, ok: true, as_of, ...panel }
}

// ── POST 动作 ────────────────────────────────────────────────────────────────────────────

function checkAction(body) {
  if (!isPlainObj(body)) throw panelError('E_ARGS', '请求体必须是 JSON 对象，如 {"action":"enabled","enabled":true}')
  const action = body.action
  if (typeof action !== 'string' || !MEMORY_PANEL_ACTIONS.includes(action)) {
    const got = action === undefined ? '（未提供）' : clip(String(action), 60)
    throw panelError('E_ARGS', `action 缺失或未知：${got}（可用：${MEMORY_PANEL_ACTIONS.join(' / ')}）`)
  }
  const allowed = ACTION_FIELDS[action]
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k))
  if (unknown.length) {
    throw panelError(
      'E_ARGS',
      `不允许的字段：${unknown.map((k) => clip(k, 40)).join('、')}（${action} 只接受 ${allowed.join(' / ')}；actor 由服务端固定为 human:<userName>，请求体不能自带 actor/verified/status）`,
    )
  }
  return action
}

function requireBool(body, key) {
  if (typeof body[key] !== 'boolean') throw panelError('E_ARGS', `${key} 必须是布尔值 true / false`)
  return body[key]
}

function requireId(body) {
  const v = body.id
  if (typeof v !== 'string' || !v.trim()) throw panelError('E_ARGS', 'id 必须是非空字符串（条目 id 或 memory:scope:id）')
  return v.trim()
}

function optionalText(body, key) {
  if (body[key] === undefined) return ''
  if (typeof body[key] !== 'string') throw panelError('E_ARGS', `${key} 必须是字符串`)
  return body[key]
}

function requirePreset(body) {
  if (typeof body.preset !== 'string' || !PRESET_IDS.includes(body.preset)) {
    throw panelError('E_ARGS', `preset 只能是 ${PRESET_IDS.join(' / ')}`)
  }
  return body.preset
}

function requireMode(body) {
  if (typeof body.mode !== 'string' || !SESSION_MODES.includes(body.mode)) {
    throw panelError('E_ARGS', `mode 只能是 ${SESSION_MODES.join(' / ')}`)
  }
  return body.mode
}

function requireSetValue(body) {
  if (!Object.prototype.hasOwnProperty.call(body, 'value')) throw panelError('E_ARGS', 'set 需要 value（要设置的值）')
  return body.value
}

// WRT-01 首期只开放 explicit/auto 两个下拉；risky 只读、保留原值（审批瀑布未实现）。
// 提交了不同的 risky 就明确拒绝，不静默改值；没带 risky 时补回当前原值，避免值被截断。
// 这是面板控件契约的一层窄校验；范围与未实现值仍由 service.setMethod 负责。
function validateWrtValue(service, sessionId, raw) {
  if (!isPlainObj(raw)) throw panelError('E_ARGS', 'WRT-01 需要对象 { explicit, auto, risky }')
  const unknown = Object.keys(raw).filter((k) => !['explicit', 'auto', 'risky'].includes(k))
  if (unknown.length) {
    throw panelError('E_ARGS', `WRT-01 不接受字段：${unknown.map((k) => clip(k, 40)).join('、')}（只接受 explicit / auto / risky）`)
  }
  const cur = service.resolveFor(sessionId)?.methods?.['WRT-01']?.value
  const curRisky = isPlainObj(cur) && cur.risky !== undefined ? cur.risky : 'ask'
  for (const [key, allowed] of Object.entries(WRT_FIELDS)) {
    if (!allowed.includes(raw[key])) {
      const extra = key === 'explicit' ? '（ask 为高风险写审批值，当前不可选）' : ''
      throw panelError('E_ARGS', `WRT-01.${key} 当前只能是 ${allowed.join(' / ')}${extra}`)
    }
  }
  if (raw.risky !== undefined && raw.risky !== curRisky) {
    throw panelError('E_ARGS', `WRT-01.risky 当前只读，保留原值 ${JSON.stringify(curRisky)}；不能改为 ${JSON.stringify(raw.risky)}（高风险写审批当前不支持在面板修改）`)
  }
  return { explicit: raw.explicit, auto: raw.auto, risky: curRisky }
}

// INJ-06 值应为 {maxTokensPerTurn, maxEntries}（不带 extra 键；步长只是 UI 提示）。
// service 允许缺一个键（会静默丢另一个维度）、也允许字符串数字（Number() 强转后通过范围校验），
// 面板侧补：两个键必须齐全且为有限数字；extra 键仍交给 service 报 E_MEMORY_NOT_IMPLEMENTED。
function validateInj06Value(raw) {
  if (!isPlainObj(raw)) return raw // 非对象由 service 报 E_MEMORY_VALUE（如 500）
  const keys = ['maxTokensPerTurn', 'maxEntries']
  const missing = keys.filter((k) => !Object.prototype.hasOwnProperty.call(raw, k))
  if (missing.length) {
    throw panelError('E_MEMORY_VALUE', `INJ-06 需要同时提供 ${keys.join(' / ')}（值应为 {maxTokensPerTurn, maxEntries}）`)
  }
  for (const k of keys) {
    if (typeof raw[k] !== 'number' || !Number.isFinite(raw[k])) {
      throw panelError('E_MEMORY_VALUE', `INJ-06.${k} 必须是数字（范围由 service 校验）`)
    }
  }
  return raw
}

// LIF-01 值应为 {enabled, halfLifeDays, floor}（控件 toggle + 两个数值字段）。
// service 不校验 enabled 是否缺失/布尔、也不拒绝 extra 键；缺失会让 enabledOf() 静默变 false。
// 面板侧补：恰好三个键，enabled 为布尔、两个数值为有限数字；范围仍由 service 报 E_MEMORY_VALUE。
function validateLif01Value(raw) {
  if (!isPlainObj(raw)) return raw // 非对象由 service 报 E_MEMORY_VALUE
  const allowed = ['enabled', 'halfLifeDays', 'floor']
  const unknown = Object.keys(raw).filter((k) => !allowed.includes(k))
  if (unknown.length) {
    throw panelError('E_MEMORY_VALUE', `LIF-01 只接受 enabled / halfLifeDays / floor（不接受 ${unknown.map((k) => clip(k, 40)).join('、')}）`)
  }
  if (typeof raw.enabled !== 'boolean') {
    throw panelError('E_MEMORY_VALUE', 'LIF-01.enabled 必须是布尔值（值应为 {enabled, halfLifeDays, floor}）')
  }
  for (const k of ['halfLifeDays', 'floor']) {
    if (!Object.prototype.hasOwnProperty.call(raw, k) || typeof raw[k] !== 'number' || !Number.isFinite(raw[k])) {
      throw panelError('E_MEMORY_VALUE', `LIF-01.${k} 必须是数字（值应为 {enabled, halfLifeDays, floor}）`)
    }
  }
  return { enabled: raw.enabled, halfLifeDays: raw.halfLifeDays, floor: raw.floor }
}

function normalizeSetValue(id, raw) {
  if (id === 'INJ-06') return validateInj06Value(raw)
  if (id === 'LIF-01') return validateLif01Value(raw)
  return raw
}

export async function handleMemoryPost({ service, actor, sessionId = 'default', cwd, body } = {}) {
  const svc = requireService(service)
  const who = requireActor(actor)
  const sid = sessionId == null || sessionId === '' ? 'default' : String(sessionId)
  const safeCwd = validatePanelCwd(cwd)
  const action = checkAction(body)

  let result
  switch (action) {
    case 'enabled': {
      const enabled = requireBool(body, 'enabled')
      result = await svc.setEnabled(enabled, { actor: who })
      break
    }
    case 'preset': {
      const preset = requirePreset(body)
      result = await svc.setPreset(preset, { actor: who, sessionId: sid, cwd: safeCwd })
      break
    }
    case 'set': {
      const id = requireId(body)
      let value = requireSetValue(body)
      if (id === 'WRT-01') value = validateWrtValue(svc, sid, value)
      else value = normalizeSetValue(id, value)
      result = await svc.setMethod(id, value, { actor: who, sessionId: sid, cwd: safeCwd })
      break
    }
    case 'mode': {
      const mode = requireMode(body)
      result = await svc.setSessionMode(mode, { actor: who, sessionId: sid, cwd: safeCwd })
      break
    }
    case 'approve': {
      const id = requireId(body)
      const note = optionalText(body, 'note')
      result = await svc.approve({ cwd: safeCwd, sessionId: sid, id, actor: who, note })
      break
    }
    case 'dismiss': {
      const id = requireId(body)
      const reason = optionalText(body, 'reason')
      result = await svc.dismiss({ cwd: safeCwd, sessionId: sid, id, actor: who, reason })
      break
    }
    case 'reset': {
      result = await svc.resetSettings({ actor: who })
      break
    }
    default:
      // checkAction 已拦截；留个兜底避免以后加 action 时静默成功。
      throw panelError('E_ARGS', `不支持的 action：${action}`)
  }

  // state = 动作完成后的完整 GET 形状（含最新 review），前端可直接整体替换本地 state。
  const panel = await buildMemoryPanelState(svc, { sessionId: sid, cwd: safeCwd })
  const as_of = nowIso()
  const state = { schema: MEMORY_PANEL_SCHEMA, ok: true, as_of, ...panel }
  return { schema: MEMORY_PANEL_SCHEMA, ok: true, as_of, result, state }
}
