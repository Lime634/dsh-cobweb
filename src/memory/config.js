// 记忆开关：预设/覆盖/运行时设置解析。
//
// 分辨率（低 → 高）：注册表 baseline → 预设 delta → config.memory.methods/options →
// 运行时设置（/memory 命令写的 $STATE/memory/settings.json）→ 会话 mode（只影响自动面）。
// 预设只应用“已实现/部分实现”的方法；design 方法进 pending，不静默当已开。
// 单个选项值若超出首期实现（如 STO-01=okf），同样进 pending 并退回可用值。
// 解析结果另带 notices：首期 WIRED 组合的依赖/冲突/偏差提示（见 relations.js；不阻塞保存）。

import fs from 'node:fs'
import path from 'node:path'

import { MEMORY_METHODS, MEMORY_PRESETS, MEMORY_TOOL_GROUPS, methodById, presetById } from './catalog.js'
import { implementedOf, implementedCounts, isWired } from './implemented.js'
import { deriveNotices } from './relations.js'
import { writeAtomic } from '../bundle.js'
import { withBundleLock } from '../lock.js'
import { nowIso } from './util.js'

export const SETTINGS_SCHEMA = 'dsh-cobweb/memory-settings@1'
export const PRESET_IDS = ['manual', 'compat', 'balanced', 'okf', 'full']
export const SESSION_MODES = ['auto', 'write-only', 'off']

export const DEFAULT_MEMORY_CONFIG = {
  enabled: true,
  preset: 'manual',
  toolGroups: {
    memory_review: { enabled: true },
    memory_admin: { enabled: false },
    memory_causal: { enabled: false },
  },
  methods: {},
  options: {},
  scopes: { session: true, project: true, user: true, team: false },
  sessionOverrides: {},
  capture: { scope: 'project', maxChars: 2400, minChars: 20, minAssistantChars: 10 },
}

function err(code, message) {
  return Object.assign(new Error(`${code} ${message}`), { code })
}

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v)

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v))
}

// 运行时允许出现的设置键；未知键拒绝，防止拼错后“保存成功但没生效”。
const SETTINGS_KEYS = new Set(['schema', 'enabled', 'preset', 'toolGroups', 'methods', 'options', 'scopes', 'sessionOverrides', 'updated_at'])

function isM(value) {
  return typeof value === 'boolean' || (isObj(value) && typeof value.enabled === 'boolean')
}

export function enabledOf(value) {
  return typeof value === 'boolean' ? value : Boolean(value?.enabled)
}

// 首期真正支持的值；其它值算“未实现值”，不能假装生效。
const SUPPORTED_VALUES = {
  'STO-01': ['single-md', 'multi-md'],
  'STO-05': ['local'],
  'INJ-05': ['map+snippet', 'summary+index+few-snippets', 'map+summary+snippet', 'map+summary'],
  'INJ-10': ['available', 'local', 'auto', 'write-only', 'off'],
  'RET-03': ['off'],
  'STO-08': ['native'],
}

function supportedSto02(value) {
  if (!Array.isArray(value)) return false
  return value.every((v) => ['session', 'project', 'user'].includes(v))
}

export function valueSupported(id, value) {
  if (id === 'STO-02') return supportedSto02(value)
  if (id === 'WRT-07' && isObj(value)) return value.redact !== false && value.encrypt !== true && value.privateEgress !== true
  const allowed = SUPPORTED_VALUES[id]
  if (!allowed) return true
  if (id === 'STO-05') {
    if (isObj(value)) return value.location === 'local' && (value.backend == null || value.backend === 'markdown') && (value.provider == null || value.provider === 'native')
    return allowed.includes(value)
  }
  if (id === 'STO-08') {
    // 允许对象形态：{strategy:'native', ...}；只有非 native 或开启第三方/增强才算未实现。
    if (isObj(value)) {
      if (value.strategy !== 'native' && value.strategy != null) return false
      if (value.thirdParty === true || value.enhanced === true || (value.topology && value.topology !== 'off')) return false
      return true
    }
    return allowed.includes(value)
  }
  return allowed.includes(value)
}

const TRIGGER_TOKENS = {
  'CAP-02': ['turn-end', 'decision', 'event', 'turn-start', 'compaction', 'per-turn'],
  'INJ-01': ['session-start', 'turn', 'step', 'compaction', 'explicit', 'pre-action', 'failure'],
}

export function validateMethodValue(id, value, { allowUnsupported = false } = {}) {
  const m = methodById(id)
  if (!m) throw err('E_MEMORY_UNKNOWN_METHOD', `未知方法 ID：${id}`)
  if (m.type === 'I') throw err('E_MEMORY_INVARIANT', `${id} 是不变量（I），不可单独开关`)
  if (m.type === 'X') throw err('E_MEMORY_INTERFACE', `${id} 是接口面（X），由方法与工具组决定，不单独设开关`)
  if (m.type === 'M') {
    if (!isM(value)) throw err('E_MEMORY_VALUE', `${id} 需要布尔值或 { enabled: boolean }`)
    if (isObj(value)) {
      for (const k of Object.keys(value)) {
        if (k !== 'enabled' && k !== 'trigger') throw err('E_MEMORY_VALUE', `${id} 只接受 enabled / trigger`)
      }
      if (value.trigger !== undefined) {
        if (!Array.isArray(value.trigger)) throw err('E_MEMORY_VALUE', `${id}.trigger 必须是数组`)
        const allowedTriggers = TRIGGER_TOKENS[id]
        if (allowedTriggers) {
          for (const t of value.trigger) if (!allowedTriggers.includes(t)) throw err('E_MEMORY_VALUE', `${id}.trigger 不支持 ${t}（可用：${allowedTriggers.join(' / ')}）`)
        }
      }
    }
    return true
  }
  // O：首期只做少量结构校验；其余值原样保留。
  if (value === undefined) throw err('E_MEMORY_VALUE', `${id} 缺少值`)
  if (!allowUnsupported && !valueSupported(id, value)) {
    throw err('E_MEMORY_NOT_IMPLEMENTED', `${id} 的首期实现不支持值 ${JSON.stringify(value)}（支持：${SUPPORTED_VALUES[id]?.join(' / ') ?? '见文档'}）`)
  }
  if (id === 'INJ-06') {
    if (!isObj(value)) throw err('E_MEMORY_VALUE', 'INJ-06 需要 { maxTokensPerTurn, maxEntries }')
    for (const k of Object.keys(value)) {
      if (!['maxTokensPerTurn', 'maxEntries'].includes(k)) throw err('E_MEMORY_NOT_IMPLEMENTED', `INJ-06.${k} 首期不读取（只支持 maxTokensPerTurn / maxEntries）；预设里的 dedupe/priority/overflow 见 partial note`)
    }
    if (value.maxTokensPerTurn !== undefined && (!Number.isFinite(Number(value.maxTokensPerTurn)) || Number(value.maxTokensPerTurn) < 60 || Number(value.maxTokensPerTurn) > 2000)) {
      throw err('E_MEMORY_VALUE', 'INJ-06.maxTokensPerTurn 必须在 60–2000 之间（首期实现上限）')
    }
    if (value.maxEntries !== undefined && (!Number.isFinite(Number(value.maxEntries)) || Number(value.maxEntries) < 1 || Number(value.maxEntries) > 20)) {
      throw err('E_MEMORY_VALUE', 'INJ-06.maxEntries 必须在 1–20 之间（首期实现上限）')
    }
  }
  if (id === 'LIF-01') {
    if (!isObj(value)) throw err('E_MEMORY_VALUE', 'LIF-01 需要 { enabled, halfLifeDays, floor }')
    if (value.halfLifeDays !== undefined && (!Number.isFinite(Number(value.halfLifeDays)) || Number(value.halfLifeDays) <= 0)) {
      throw err('E_MEMORY_VALUE', 'LIF-01.halfLifeDays 必须是正数')
    }
    if (value.floor !== undefined && (!Number.isFinite(Number(value.floor)) || Number(value.floor) < 0 || Number(value.floor) > 1)) {
      throw err('E_MEMORY_VALUE', 'LIF-01.floor 必须在 0..1')
    }
  }
  if (id === 'WRT-01' && isObj(value)) {
    for (const k of ['explicit', 'auto', 'risky']) {
      if (value[k] !== undefined && !['direct', 'candidate', 'ask', 'off'].includes(value[k])) {
        throw err('E_MEMORY_VALUE', `WRT-01.${k} 只能是 direct / candidate / ask / off`)
      }
    }
  }
  if (id === 'STO-02' && !Array.isArray(value)) throw err('E_MEMORY_VALUE', 'STO-02 需要数组，如 ["session","project","user"]')
  return true
}

function normalizeOverridesMap(raw, field, { allowUnsupported = false } = {}) {
  if (raw == null) return {}
  if (!isObj(raw)) throw err('E_MEMORY_CONFIG', `memory.${field} 必须是对象`)
  const out = {}
  for (const [id, value] of Object.entries(raw)) {
    validateMethodValue(id, value, { allowUnsupported })
    if (!isWired(id)) {
      throw err('E_MEMORY_NOT_IMPLEMENTED', `${id} 首期开关未接线（行为恒开/命令可用），不能通过 ${field} 单独覆盖；预设差异见 pending:unwired`)
    }
    out[id] = clone(value)
  }
  return out
}

export function normalizeMemoryConfig(raw) {
  if (raw == null) return clone(DEFAULT_MEMORY_CONFIG)
  if (!isObj(raw)) throw err('E_MEMORY_CONFIG', 'memory 必须是对象')
  const allowed = new Set(['enabled', 'preset', 'toolGroups', 'methods', 'options', 'scopes', 'sessionOverrides', 'capture'])
  for (const k of Object.keys(raw)) {
    if (!allowed.has(k)) throw err('E_MEMORY_CONFIG', `未知配置键 memory.${k}（可用：${[...allowed].join(' / ')}）`)
  }
  const out = clone(DEFAULT_MEMORY_CONFIG)
  if (raw.enabled !== undefined) {
    if (typeof raw.enabled !== 'boolean') throw err('E_MEMORY_CONFIG', 'memory.enabled 必须是布尔值')
    out.enabled = raw.enabled
  }
  if (raw.preset !== undefined) out.preset = normalizePreset(raw.preset)
  if (raw.methods !== undefined) out.methods = normalizeOverridesMap(raw.methods, 'methods', { allowUnsupported: true })
  if (raw.options !== undefined) out.options = normalizeOverridesMap(raw.options, 'options', { allowUnsupported: true })
  if (raw.toolGroups !== undefined) {
    if (!isObj(raw.toolGroups)) throw err('E_MEMORY_CONFIG', 'memory.toolGroups 必须是对象')
    const known = new Set(['memory_review', 'memory_admin', 'memory_causal'])
    for (const [g, v] of Object.entries(raw.toolGroups)) {
      if (!known.has(g)) throw err('E_MEMORY_CONFIG', `未知工具组 memory.toolGroups.${g}`)
      if (!isObj(v) || typeof v.enabled !== 'boolean') throw err('E_MEMORY_CONFIG', `memory.toolGroups.${g}.enabled 必须是布尔值`)
      out.toolGroups[g] = { ...out.toolGroups[g], ...v }
    }
  }
  if (raw.scopes !== undefined) {
    if (!isObj(raw.scopes)) throw err('E_MEMORY_CONFIG', 'memory.scopes 必须是对象')
    for (const k of ['session', 'project', 'user', 'team']) {
      if (raw.scopes[k] !== undefined) {
        if (typeof raw.scopes[k] !== 'boolean') throw err('E_MEMORY_CONFIG', `memory.scopes.${k} 必须是布尔值`)
        out.scopes[k] = raw.scopes[k]
      }
    }
    if (out.scopes.team) throw err('E_MEMORY_NOT_IMPLEMENTED', 'memory.scopes.team 首期未实现，不能开启')
  }
  if (raw.sessionOverrides !== undefined) {
    if (!isObj(raw.sessionOverrides)) throw err('E_MEMORY_CONFIG', 'memory.sessionOverrides 必须是对象')
    for (const [sid, v] of Object.entries(raw.sessionOverrides)) {
      if (!isObj(v) || !SESSION_MODES.includes(v.mode)) throw err('E_MEMORY_CONFIG', `sessionOverrides.${sid}.mode 只能是 ${SESSION_MODES.join(' / ')}`)
      out.sessionOverrides[sid] = { ...v }
    }
  }
  if (raw.capture !== undefined) {
    if (!isObj(raw.capture)) throw err('E_MEMORY_CONFIG', 'memory.capture 必须是对象')
    for (const k of Object.keys(raw.capture)) {
      if (!['scope', 'maxChars', 'minChars', 'minAssistantChars'].includes(k)) throw err('E_MEMORY_CONFIG', `未知配置键 memory.capture.${k}`)
    }
    Object.assign(out.capture, raw.capture)
    if (!['project', 'user', 'session'].includes(out.capture.scope)) throw err('E_MEMORY_CONFIG', 'memory.capture.scope 只能是 project / user / session')
    for (const k of ['maxChars', 'minChars', 'minAssistantChars']) {
      if (!Number.isFinite(Number(out.capture[k])) || Number(out.capture[k]) < 0) throw err('E_MEMORY_CONFIG', `memory.capture.${k} 必须是非负数字`)
      out.capture[k] = Number(out.capture[k])
    }
  }
  if (out.preset !== 'custom' && !PRESET_IDS.includes(out.preset)) throw err('E_MEMORY_CONFIG', `未知预设 ${out.preset}`)
  return out
}

export function normalizePreset(name) {
  const p = String(name ?? '').trim()
  if (p === 'custom') return 'custom'
  if (!PRESET_IDS.includes(p)) throw err('E_MEMORY_PRESET', `未知预设 ${name}（可用：${PRESET_IDS.join(' / ')} / custom）`)
  return p
}

// 运行时设置：/memory 命令写；只覆盖用户显式改过的键。
export function settingsPath(dataDir) {
  return path.join(dataDir, 'settings.json')
}

export function readRuntimeSettings(dataDir) {
  const file = settingsPath(dataDir)
  let raw
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, present: false, value: null, issues: [] }
    return { ok: false, present: false, value: null, issues: [`读不到 ${file}：${e?.message ?? e}`] }
  }
  let value
  try {
    value = JSON.parse(raw)
  } catch (e) {
    return { ok: false, present: true, value: null, issues: [`${file} 不是合法 JSON：${e?.message ?? e}`] }
  }
  if (!isObj(value)) return { ok: false, present: true, value: null, issues: [`${file} 必须是对象`] }
  try {
    // 手改 settings.json 也走同一套校验；坏/未接线的设置不静默应用。
    const { schema: _schema, updated_at: _updated, ...rest } = value
    normalizeMemoryConfig(rest)
  } catch (e) {
    return { ok: false, present: true, value: null, issues: [`${file} 不合法：${e?.message ?? e}`] }
  }
  return { ok: true, present: true, value }
}

export async function updateRuntimeSettings(dataDir, mutator) {
  fs.mkdirSync(dataDir, { recursive: true })
  return withBundleLock(dataDir, async () => {
    const cur = readRuntimeSettings(dataDir)
    if (!cur.ok) throw err('E_MEMORY_SETTINGS', `运行时设置损坏：${cur.issues[0]}（可删除 ${settingsPath(dataDir)} 重置）`)
    const base = cur.value ? clone(cur.value) : {}
    const next = await mutator(base)
    if (!isObj(next)) throw err('E_MEMORY_SETTINGS', '运行时设置变更必须返回对象')
    for (const k of Object.keys(next)) if (!SETTINGS_KEYS.has(k)) throw err('E_MEMORY_SETTINGS', `未知运行时设置键 ${k}`)
    next.schema = SETTINGS_SCHEMA
    next.updated_at = nowIso()
    if (next.preset !== undefined) next.preset = normalizePreset(next.preset)
    if (next.enabled !== undefined && typeof next.enabled !== 'boolean') throw err('E_MEMORY_SETTINGS', 'enabled 必须是布尔值')
    if (next.methods !== undefined) next.methods = normalizeOverridesMap(next.methods, 'methods')
    if (next.options !== undefined) next.options = normalizeOverridesMap(next.options, 'options')
    if (next.toolGroups !== undefined) {
      if (!isObj(next.toolGroups)) throw err('E_MEMORY_SETTINGS', 'toolGroups 必须是对象')
      for (const [g, v] of Object.entries(next.toolGroups)) {
        if (!['memory_review', 'memory_admin', 'memory_causal'].includes(g)) throw err('E_MEMORY_SETTINGS', `未知工具组 ${g}`)
        if (!isObj(v) || typeof v.enabled !== 'boolean') throw err('E_MEMORY_SETTINGS', `toolGroups.${g}.enabled 必须是布尔值`)
      }
    }
    if (next.sessionOverrides !== undefined) {
      if (!isObj(next.sessionOverrides)) throw err('E_MEMORY_SETTINGS', 'sessionOverrides 必须是对象')
      for (const [sid, v] of Object.entries(next.sessionOverrides)) {
        if (!isObj(v) || !SESSION_MODES.includes(v.mode)) throw err('E_MEMORY_SETTINGS', `sessionOverrides.${sid}.mode 只能是 ${SESSION_MODES.join(' / ')}`)
      }
    }
    writeAtomic(settingsPath(dataDir), JSON.stringify(next, null, 2) + '\n')
    return next
  })
}

function baseToolGroups(config) {
  const out = {}
  for (const meta of MEMORY_TOOL_GROUPS ?? []) {
    const key = meta.configKey ?? meta.id
    out[key] = { enabled: Boolean(meta.defaultEnabled), notImplemented: Boolean(meta.notImplemented), group: meta.id, sealed: Boolean(meta.sealed) }
  }
  for (const [g, v] of Object.entries(config.toolGroups ?? {})) {
    const target = out[g] ? g : Object.keys(out).find((k) => out[k].group === g)
    if (target) out[target] = { ...out[target], enabled: Boolean(v?.enabled) }
  }
  return out
}

// 解析最终生效值。runtime 可以是读到的 settings.value（或 null）；不写文件。
export function resolveMemoryConfig({ base, runtime = null, sessionId = null } = {}) {
  const b = normalizeMemoryConfig(base)
  const r = runtime && isObj(runtime) ? runtime : {}
  const enabled = r.enabled !== undefined ? r.enabled === true : b.enabled
  const requestedPreset = r.preset !== undefined ? normalizePreset(r.preset) : b.preset
  const chosenPreset = requestedPreset === 'custom' ? 'custom' : requestedPreset
  const toolGroups = baseToolGroups({ toolGroups: { ...b.toolGroups, ...(r.toolGroups ?? {}) } })
  const pending = []
  // 工具组：admin/causal 首期未实现，即使配置 enabled 也不注册；状态里明确标出。
  for (const meta of MEMORY_TOOL_GROUPS ?? []) {
    if (!meta?.notImplemented) continue
    const g = meta.configKey ?? meta.id
    if (!toolGroups[g]) continue
    const requested = toolGroups[g].enabled
    toolGroups[g].requested = requested
    toolGroups[g].enabled = false
    if (requested) pending.push({ id: 'CTL-01', type: 'O', reason: 'tool-group-unimplemented', value: g, source: 'toolGroups' })
  }
  const sessionOverrides = { ...(b.sessionOverrides ?? {}), ...(r.sessionOverrides ?? {}) }
  const sessionMode = sessionId && sessionOverrides[sessionId]?.mode ? sessionOverrides[sessionId].mode : 'auto'
  const scopes = { ...b.scopes }
  const overrides = {
    methods: { ...(b.methods ?? {}), ...(r.methods ?? {}) },
    options: { ...(b.options ?? {}), ...(r.options ?? {}) },
  }
  const methods = {}
  for (const m of MEMORY_METHODS) {
    if (m.type === 'I' || m.type === 'X') continue
    const impl = implementedOf(m.id)
    let value = clone(m.baseline)
    let source = 'baseline'
    const presetDelta = chosenPreset !== 'manual' && chosenPreset !== 'custom' ? m.presets?.[chosenPreset] : undefined
    if (presetDelta !== undefined) {
      value = clone(presetDelta)
      source = `preset:${chosenPreset}`
    }
    if (Object.prototype.hasOwnProperty.call(overrides.methods, m.id)) {
      value = clone(overrides.methods[m.id])
      source = 'methods'
    } else if (Object.prototype.hasOwnProperty.call(overrides.options, m.id)) {
      value = clone(overrides.options[m.id])
      source = 'options'
    }
    const entry = {
      id: m.id,
      domain: m.domain,
      name: m.name,
      type: m.type,
      value,
      enabled: m.type === 'M' ? enabledOf(value) : true,
      status: impl.status,
      note: impl.note,
      source,
      pending: null,
    }
    if (impl.status === 'design') {
      // design 方法：保留解析值用于展示，但不生效。
      entry.enabled = false
      entry.pending = 'design'
      // 只把“本来会被打开/改了值”的 design 方法列进 pending；默认关的不打扰。
      const wanted = m.type === 'M' ? enabledOf(value) : JSON.stringify(value) !== JSON.stringify(m.baseline)
      if (wanted) pending.push({ id: m.id, type: m.type, reason: 'design', value, source })
    } else if (!isWired(m.id) && JSON.stringify(value) !== JSON.stringify(m.baseline)) {
      // 行为存在但开关未接线：预设/基线把它改成不同值时，明确标为未生效（不假装已开）。
      entry.pending = 'unwired'
      pending.push({ id: m.id, type: m.type, reason: 'unwired', value, source })
    } else if (m.type === 'O' && !valueSupported(m.id, value)) {
      const fallback = clone(m.baseline)
      entry.value = fallback
      entry.pending = 'value'
      pending.push({ id: m.id, type: m.type, reason: 'value', value, source })
    } else if (m.type === 'M' && isObj(value) && !valueSupported(m.id, value)) {
      entry.enabled = false
      entry.pending = 'value'
      pending.push({ id: m.id, type: m.type, reason: 'value', value, source })
    }
    methods[m.id] = entry
  }
  // 工具组未实现的方法：明确标成 pending，不算已开。
  if (toolGroups.memory_admin?.enabled) pending.push({ id: 'CTL-01', type: 'O', reason: 'tool-group-admin', value: 'memory_admin', source: 'toolGroups' })
  if (toolGroups.memory_causal?.enabled) pending.push({ id: 'CTL-01', type: 'O', reason: 'tool-group-causal', value: 'memory_causal', source: 'toolGroups' })
  // STO-02 作用域值真正生效：与 memory.scopes 取交集（两边都允许才启用）。
  const sto02 = methods['STO-02']?.value
  if (Array.isArray(sto02)) {
    const allowed = new Set(sto02)
    for (const k of ['session', 'project', 'user']) scopes[k] = Boolean(scopes[k] && allowed.has(k))
  }
  const counts = implementedCounts()
  const out = {
    enabled,
    requestedPreset,
    preset: chosenPreset,
    toolGroups,
    methods,
    pending,
    overrides,
    scopes,
    sessionOverrides,
    sessionMode,
    capture: { ...b.capture, ...(isObj(r.capture) ? r.capture : {}) },
    counts,
    kAllowed: true,
    knwRetained: true,
  }
  out.notices = deriveNotices(out)
  return out
}

export function isOn(resolved, id) {
  return Boolean(resolved?.methods?.[id]?.enabled)
}

export function valueOf(resolved, id, fallback = undefined) {
  const m = resolved?.methods?.[id]
  return m ? m.value : fallback
}

// 当前与预设/基线的差异（给 /memory status 用）：只列被显式改过或来源不是 preset 的。
// INJ-06 的预设/基线带 dedupe/repeatWindow/priority/overflow 等首期不读取的字段；运行时只读
// maxTokensPerTurn/maxEntries，所以差异也只比这两项，避免「保存未改动」产生假差异。
function diffComparable(id, value) {
  if (id === 'INJ-06' && value && typeof value === 'object') {
    return { maxTokensPerTurn: value.maxTokensPerTurn, maxEntries: value.maxEntries }
  }
  return value
}

export function diffFromPreset(resolved, presetId = resolved?.requestedPreset) {
  if (!presetId || presetId === 'custom') return []
  const p = presetById(presetId)
  const out = []
  for (const m of MEMORY_METHODS) {
    if (m.type === 'I' || m.type === 'X') continue
    const effective = resolved?.methods?.[m.id]
    if (!effective) continue
    if (!['methods', 'options'].includes(effective.source)) continue
    let baseVal = clone(m.baseline)
    if (presetId !== 'manual') {
      const d = m.presets?.[presetId]
      if (d !== undefined) baseVal = clone(d)
    }
    if (JSON.stringify(diffComparable(m.id, effective.value)) !== JSON.stringify(diffComparable(m.id, baseVal))) {
      out.push({ id: m.id, from: baseVal, to: effective.value, source: effective.source })
    }
  }
  return out
}

export function presetList() {
  return MEMORY_PRESETS.map((p) => ({ ...p }))
}

export { implementedOf, implementedCounts }
