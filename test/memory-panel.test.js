// 记忆面板后端（/okf/net/memory）接口测试：GET 形状/控件/无副作用；POST 各 action 与错误映射；
// actor 不可伪造、cwd 校验、16KB 上限；以及 index.js 真实装配后的 HTTP 行为。
// 全部用临时 dataDir/状态目录（setupEnv），不写真实状态、不写项目或 cobweb/。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

import { apply } from '../index.js'
import { createMemoryService } from '../src/memory/service.js'
import { createNetHandler } from '../src/net/api.js'
import { PRESET_IDS, validateMethodValue } from '../src/memory/config.js'
import {
  DESIGN_FOLLOWUP_METHODS,
  DESIGN_NOT_DOING_METHODS,
  IMPLEMENTED_INTERFACE_METHODS,
  IMPLEMENTED_INVARIANT_METHODS,
  IMPLEMENTED_UNWIRED_LABEL,
  IMPLEMENTED_UNWIRED_METHODS,
  WIRED_METHODS,
  implementedOf,
} from '../src/memory/implemented.js'
import { SCHEMA as NET_SCHEMA } from '../src/net/model.js'
import { cleanupEnv, setupEnv } from './cobweb-env.mjs'

const MEMORY_SCHEMA = 'dsh-cobweb/memory@1'

// 与 src/memory/panel.js 里的控件描述互相核对（防止两处漂移）。
const CAP02_TRIGGERS = [
  { id: 'turn-end', supported: true },
  { id: 'decision', supported: false },
  { id: 'event', supported: false },
  { id: 'turn-start', supported: false },
  { id: 'compaction', supported: false },
  { id: 'per-turn', supported: false },
]
const INJ01_TRIGGERS = [
  { id: 'session-start', supported: true },
  { id: 'turn', supported: true },
  { id: 'step', supported: true },
  { id: 'compaction', supported: true },
  { id: 'explicit', supported: true },
  { id: 'pre-action', supported: false },
  { id: 'failure', supported: false },
]

// ── 夹具/工具 ────────────────────────────────────────────────────────────────

async function withEnv(fn) {
  const env = setupEnv()
  try {
    return await fn(env)
  } finally {
    cleanupEnv(env)
  }
}

function makeService(env, { baseConfig = {}, userName = 'lime' } = {}) {
  return createMemoryService({ dataDir: path.join(env.state, 'memory'), baseConfig, userName, webDir: 'cobweb' })
}

function makeHandler(svc, { userName = 'lime', ...rest } = {}) {
  return createNetHandler({ memoryService: () => svc, userName: () => userName, pluginVersion: 'test', ...rest })
}

// 直接调用 Fetch 式 netHandler；session/cwd 只进 query string。
async function memCall(handler, { session, cwd, method = 'GET', body, headers = {}, contentType, extra = '', scribe = true } = {}) {
  const qs = new URLSearchParams()
  if (session !== undefined) qs.set('session', session)
  if (cwd !== undefined) qs.set('cwd', cwd)
  const parts = [qs.toString(), extra].filter(Boolean)
  const url = `http://127.0.0.1/okf/net/memory${parts.length ? `?${parts.join('&')}` : ''}`
  const h = { ...headers }
  if (scribe && !Object.keys(h).some((k) => k.toLowerCase() === 'x-scribe')) h['x-scribe'] = '1'
  let payload
  if (body !== undefined) {
    payload = typeof body === 'string' ? body : JSON.stringify(body)
    if (!Object.keys(h).some((k) => k.toLowerCase() === 'content-type')) h['content-type'] = contentType ?? 'application/json'
  }
  const res = await handler(new Request(url, { method, headers: h, ...(payload !== undefined ? { body: payload } : {}) }))
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { res, status: res.status, json, text, headers: res.headers }
}

async function rawCall(handler, pathname, { method = 'GET', body, headers = {} } = {}) {
  const h = { 'x-scribe': '1', ...headers }
  let payload
  if (body !== undefined) {
    payload = typeof body === 'string' ? body : JSON.stringify(body)
    if (!Object.keys(h).some((k) => k.toLowerCase() === 'content-type')) h['content-type'] = 'application/json'
  }
  const res = await handler(new Request(`http://127.0.0.1${pathname}`, { method, headers: h, ...(payload !== undefined ? { body: payload } : {}) }))
  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return { res, status: res.status, json, text }
}

function okBody(r) {
  assert.equal(r.status, 200, `期望 200，实际 ${r.status}：${r.text}`)
  assert.equal(r.json?.schema, MEMORY_SCHEMA, '成功响应必须是 memory schema')
  assert.equal(r.json?.ok, true)
  assert.ok(Number.isFinite(Date.parse(r.json?.as_of)), 'as_of 应是可解析时间')
  assert.ok(r.json?.state && typeof r.json.state === 'object', 'POST 成功响应应带 state')
  return r.json
}

function getOk(r) {
  assert.equal(r.status, 200, `期望 200，实际 ${r.status}：${r.text}`)
  assert.equal(r.json?.schema, MEMORY_SCHEMA, '成功响应必须是 memory schema')
  assert.equal(r.json?.ok, true)
  assert.ok(Number.isFinite(Date.parse(r.json?.as_of)), 'as_of 应是可解析时间')
  return r.json
}

function errBody(r, status, code) {
  assert.equal(r.status, status, `期望 ${status}，实际 ${r.status}：${r.text}`)
  assert.equal(r.json?.schema, MEMORY_SCHEMA, '错误响应也必须是 memory schema')
  assert.equal(r.json?.ok, false)
  assert.equal(r.json?.error?.code, code)
  assert.equal(typeof r.json.error.message, 'string')
  assert.ok(r.json.error.message.length > 0, '错误 message 不能为空')
  assert.equal('stack' in r.json.error, false, '错误体不能带堆栈')
  return r.json.error
}

// 读目录树（文件内容一起），用于断言“GET 无副作用”。
function readTree(dir) {
  const out = {}
  if (!fs.existsSync(dir)) return out
  const walk = (d, rel) => {
    const entries = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const ent of entries) {
      const r = rel ? `${rel}/${ent.name}` : ent.name
      const full = path.join(d, ent.name)
      if (ent.isDirectory()) {
        out[`${r}/`] = ''
        walk(full, r)
      } else {
        out[r] = fs.readFileSync(full, 'utf8')
      }
    }
  }
  walk(dir, '')
  return out
}

function auditRows(env) {
  const file = path.join(env.state, 'memory', 'audit.jsonl')
  if (!fs.existsSync(file)) return []
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
}

function panelMethod(state, id) {
  return state.controls.methods.find((m) => m.id === id)
}

// 与 test/glue-web.test.js 等价的最小宿主（只测 /okf/net 路由装配，不测渲染）。
function makeCtx() {
  const commands = []
  const routes = []
  const tools = []
  const listeners = new Map()
  const child = {
    effect: (fn) => {
      fn()
    },
    webServer: {
      register: (route) => {
        routes.push(route)
        return () => {}
      },
      getOrigin: () => 'http://127.0.0.1:3080',
    },
    skills: {
      registerProvider: (create) => {
        create({ signal: new AbortController().signal, invalidate: () => {} })
        return () => {}
      },
    },
  }
  const ctx = {
    effect: (fn) => {
      fn()
    },
    on: (name, fn) => {
      const list = listeners.get(name) ?? []
      list.push(fn)
      listeners.set(name, list)
      return () => listeners.set(name, (listeners.get(name) ?? []).filter((f) => f !== fn))
    },
    emit: (name, payload) => (listeners.get(name) ?? []).forEach((fn) => fn(payload)),
    commands: {
      register: (d) => {
        commands.push(d)
        return () => {}
      },
    },
    tools: {
      register: (tool) => {
        tools.push(tool)
        return () => {}
      },
    },
    systemPrompt: { section: () => () => {} },
    llm: {
      async *stream() {
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
    inject: (deps, cb) => cb(child),
  }
  return { ctx, commands, routes, tools }
}

// 把 route.handler 挂到真实 node:http 服务：验证“POST 真的到处理器”。
async function mountRaw(route) {
  assert.equal(typeof route.handler, 'function', 'route 应提供 raw handler')
  const server = http.createServer((req, res) => {
    Promise.resolve(route.handler(req, res)).catch(() => {
      try {
        res.destroy()
      } catch {
        /* ignore */
      }
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`
  return {
    base,
    request: (p, init) => fetch(base + p, init),
    async close() {
      const done = new Promise((resolve) => server.close(resolve))
      server.closeAllConnections?.()
      await done
    },
  }
}

// ── GET：形状、11 项控件、预设/会话模式/review、无副作用 ────────────────────────

test('GET /okf/net/memory：形状、11 项已接线方法与 control、预设/会话模式、review，且不写状态目录', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const memDir = path.join(env.state, 'memory')
    const before = readTree(memDir)

    const r1 = await memCall(handler, { session: 'sess-get', cwd: env.root })
    const b = getOk(r1)
    assert.match(r1.headers.get('content-type'), /application\/json/)
    assert.equal(r1.headers.get('cache-control'), 'no-store')

    // status 原样（service.status 形状）
    assert.equal(b.status.ok, true)
    const m = b.status.memory
    assert.equal(m.enabled, true)
    assert.equal(m.preset, 'manual')
    assert.equal(m.requestedPreset, 'manual')
    assert.equal(m.sessionMode, 'auto')
    assert.equal(m.sessionId, 'sess-get')
    assert.equal(m.projectKnown, true)
    assert.ok(typeof m.projectKey === 'string' && m.projectKey.length > 0)
    assert.equal(m.dataDir, memDir)
    assert.equal(m.settings, path.join(memDir, 'settings.json'))
    // P0-C：产品面板 GET 不下发完成度/覆盖台账；完整台账仍在 service.status（/memory status --json）。
    for (const key of ['implemented', 'partialMethods', 'designMethods', 'wiredMethods', 'wiredNote', 'knw']) {
      assert.equal(key in m, false, `panel status 不应含 ${key}`)
    }
    const full = await svc.status({ sessionId: 'sess-get', cwd: env.root })
    assert.deepEqual(full.memory.wiredMethods, WIRED_METHODS)
    assert.equal(full.memory.wiredMethods.length, 11)
    assert.equal(typeof full.memory.wiredNote, 'string')
    assert.equal(full.memory.implemented.implemented, 40)
    assert.equal(full.memory.implemented.partial, 34)
    assert.equal(full.memory.implemented.design, 17)
    assert.ok(Array.isArray(full.memory.partialMethods) && full.memory.partialMethods.length > 0)
    assert.ok(Array.isArray(full.memory.designMethods) && full.memory.designMethods.length > 0)
    for (const key of ['counts', 'pending', 'stores', 'budgets', 'lastInjection', 'recentAudit', 'issues']) {
      assert.ok(key in b.status, `status 缺 ${key}`)
    }
    assert.equal(b.status.pending.proposals, 0)
    assert.deepEqual(b.status.pending.ids, [])
    assert.ok(Array.isArray(b.status.recentAudit))
    assert.ok(Array.isArray(b.status.stores))
    assert.ok(Array.isArray(b.status.issues))

    // 运行时 pending 保留（面板不渲染）；首期偏差 notices 不进面板
    assert.ok(Array.isArray(m.pending))
    assert.ok(m.pending.length > 0)
    assert.equal(m.notices.some((n) => n && n.kind === 'first-slice'), false, 'panel notices 不应含 first-slice')
    assert.ok(Array.isArray(full.memory.notices), 'service 仍保留完整 notices 供 /memory status')

    // controls：只有 11 项控件、预设、会话模式；完成度/只读清单字段不再下发
    const ctl = b.controls
    assert.deepEqual(Object.keys(ctl).sort(), ['methods', 'presets', 'sessionModes'])
    for (const key of ['wiredNote', 'implementedUnwiredMethods', 'implementedUnwiredLabel', 'implementedInvariantMethods', 'implementedInterfaceMethods', 'designFollowupMethods', 'designNotDoingMethods']) {
      assert.equal(key in ctl, false, `controls 不应含 ${key}`)
    }
    assert.deepEqual(ctl.methods.map((x) => x.id), WIRED_METHODS)
    for (const meth of ctl.methods) {
      for (const k of ['id', 'name', 'value', 'enabled', 'source', 'pending', 'control']) {
        assert.ok(k in meth, `${meth.id} 缺字段 ${k}`)
      }
      for (const k of ['domain', 'type', 'status', 'note', 'wired']) {
        assert.equal(k in meth, false, `${meth.id} 产品面板不应含 ${k}`)
      }
      assert.ok(meth.control && typeof meth.control.kind === 'string', `${meth.id} 缺 control.kind`)
      assert.ok(meth.source === 'baseline' || /^(preset|methods|options)/.test(meth.source), `${meth.id} source=${meth.source}`)
    }
    const byId = Object.fromEntries(ctl.methods.map((x) => [x.id, x]))

    // 布尔型
    for (const id of ['CAP-01', 'INJ-04', 'INJ-08']) assert.deepEqual(byId[id].control, { kind: 'boolean' }, id)
    // 触发点：完整列表 + supported 标记（未实现的保留在列表里但 supported:false）
    assert.deepEqual(byId['CAP-02'].control, { kind: 'triggers', triggers: CAP02_TRIGGERS })
    assert.deepEqual(byId['INJ-01'].control, { kind: 'triggers', triggers: INJ01_TRIGGERS })
    // 枚举/多选
    assert.deepEqual(byId['STO-01'].control, {
      kind: 'enum',
      options: [
        { id: 'single-md', supported: true },
        { id: 'multi-md', supported: true },
        { id: 'okf', supported: false },
      ],
    })
    assert.deepEqual(byId['STO-02'].control, {
      kind: 'multi',
      options: [
        { id: 'session', supported: true },
        { id: 'project', supported: true },
        { id: 'user', supported: true },
        { id: 'global', supported: false },
      ],
    })
    assert.deepEqual(byId['INJ-05'].control, {
      kind: 'enum',
      options: [
        { id: 'map+snippet', supported: true },
        { id: 'summary+index+few-snippets', supported: true },
        { id: 'map+summary+snippet', supported: true },
        { id: 'map+summary', supported: true },
        { id: 'full-or-near-full', supported: false },
      ],
    })
    // 数字：范围/步长
    assert.deepEqual(byId['INJ-06'].control, {
      kind: 'numbers',
      fields: [
        { key: 'maxTokensPerTurn', min: 60, max: 2000, step: 50 },
        { key: 'maxEntries', min: 1, max: 20, step: 1 },
      ],
    })
    // LIF-01：对象 + 开关 + 数值
    assert.deepEqual(byId['LIF-01'].control, {
      kind: 'object',
      toggle: true,
      fields: [
        { key: 'halfLifeDays', min: 1, step: 1 },
        { key: 'floor', min: 0, max: 1, step: 0.05 },
      ],
    })
    // WRT-01：两个下拉；risky 只读（不在 fields 里，单独 readonly 提示）
    const wrt = byId['WRT-01'].control
    assert.equal(wrt.kind, 'selects')
    assert.deepEqual(wrt.fields, [
      {
        key: 'explicit',
        options: [
          { id: 'direct', supported: true },
          { id: 'candidate', supported: true },
          { id: 'off', supported: true },
        ],
      },
      {
        key: 'auto',
        options: [
          { id: 'candidate', supported: true },
          { id: 'off', supported: true },
        ],
      },
    ])
    assert.deepEqual(wrt.readonly, ['risky'])
    assert.match(wrt.note, /risky/)
    assert.match(wrt.note, /高风险写审批/)
    assert.doesNotMatch(wrt.note, /首期|审批瀑布/)
    assert.equal(wrt.fields.some((f) => f.key === 'risky'), false, 'risky 不放可编辑字段')
    assert.equal(byId['WRT-01'].value.risky, 'ask')

    // 预设：5 个、当前项唯一
    assert.deepEqual(ctl.presets.map((p) => p.id), PRESET_IDS)
    for (const p of ctl.presets) {
      for (const k of ['id', 'name', 'summary', 'suitable', 'givesUp', 'cost', 'default', 'recommended', 'note', 'current']) {
        assert.ok(k in p, `preset ${p.id} 缺 ${k}`)
      }
      assert.equal(typeof p.current, 'boolean')
    }
    assert.deepEqual(ctl.presets.filter((p) => p.current).map((p) => p.id), ['manual'])
    // 会话模式：三个 + 名称 + current
    assert.deepEqual(ctl.sessionModes, [
      { id: 'auto', name: '自动', current: true },
      { id: 'write-only', name: '只写', current: false },
      { id: 'off', name: '关', current: false },
    ])

    // review：无候选时为空数组；结构齐全
    for (const k of ['ok', 'action', 'pending', 'pendingCount', 'conflicts', 'expired', 'issues', 'notes']) {
      assert.ok(k in b.review, `review 缺 ${k}`)
    }
    assert.equal(b.review.ok, true)
    assert.equal(b.review.action, 'list')
    assert.deepEqual(b.review.pending, [])
    assert.equal(b.review.pendingCount, 0)
    assert.deepEqual(b.review.conflicts, [])
    assert.deepEqual(b.review.expired, [])
    assert.ok(Array.isArray(b.review.notes) && b.review.notes.length > 0)

    // GET 无副作用：状态目录没多出 settings/audit/store 文件；再 GET 一次仍不变
    assert.deepEqual(readTree(memDir), before)
    assert.equal(fs.existsSync(path.join(memDir, 'settings.json')), false)
    assert.equal(fs.existsSync(path.join(memDir, 'audit.jsonl')), false)
    assert.deepEqual(auditRows(env), [])

    const r2 = await memCall(handler, { cwd: env.root })
    const b2 = getOk(r2)
    assert.equal(b2.status.memory.sessionId, 'default')
    const r3 = await memCall(handler, { cwd: env.root, session: '' })
    assert.equal(getOk(r3).status.memory.sessionId, 'default')
    assert.deepEqual(readTree(memDir), before)
  })
})

test('控件与 service 值域/触发点对齐（防 control 与 config 漂移）', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const b = getOk(await memCall(handler, { cwd: env.root, session: 'sess-drift' }))
    const byId = Object.fromEntries(b.controls.methods.map((m) => [m.id, m]))

    // 触发点：control 列出的 token 必须都被 service 接受；未知 token 被拒
    for (const [id, triggers] of [
      ['CAP-02', CAP02_TRIGGERS],
      ['INJ-01', INJ01_TRIGGERS],
    ]) {
      assert.deepEqual(byId[id].control.triggers, triggers)
      const tokens = triggers.map((t) => t.id)
      assert.doesNotThrow(() => validateMethodValue(id, { enabled: true, trigger: tokens }), `${id} 应接受 control 列出的全部触发点`)
      for (const t of tokens) assert.doesNotThrow(() => validateMethodValue(id, { enabled: true, trigger: [t] }), `${id} 应接受 ${t}`)
      assert.throws(() => validateMethodValue(id, { enabled: true, trigger: ['bogus-token'] }), /不支持 bogus-token/)
    }

    // 布尔
    for (const id of ['CAP-01', 'INJ-04', 'INJ-08']) {
      assert.doesNotThrow(() => validateMethodValue(id, true))
      assert.doesNotThrow(() => validateMethodValue(id, false))
      assert.throws(() => validateMethodValue(id, 'true'), /需要布尔值/)
    }

    // STO-01：supported 的两个值可设；okf 未实现
    for (const opt of byId['STO-01'].control.options) {
      if (opt.supported) assert.doesNotThrow(() => validateMethodValue('STO-01', opt.id), opt.id)
      else assert.throws(() => validateMethodValue('STO-01', opt.id), /E_MEMORY_NOT_IMPLEMENTED|不支持/)
    }
    // STO-02：supported 选项组合可设；含 global 的组合未实现
    const sto02Supported = byId['STO-02'].control.options.filter((o) => o.supported).map((o) => o.id)
    const sto02Unsupported = byId['STO-02'].control.options.filter((o) => !o.supported).map((o) => o.id)
    assert.doesNotThrow(() => validateMethodValue('STO-02', sto02Supported))
    assert.deepEqual(sto02Unsupported, ['global'])
    assert.throws(() => validateMethodValue('STO-02', [...sto02Supported, 'global']), /E_MEMORY_NOT_IMPLEMENTED|不支持/)
    // INJ-05
    for (const opt of byId['INJ-05'].control.options) {
      if (opt.supported) assert.doesNotThrow(() => validateMethodValue('INJ-05', opt.id), opt.id)
      else assert.throws(() => validateMethodValue('INJ-05', opt.id), /E_MEMORY_NOT_IMPLEMENTED|不支持/)
    }
    // INJ-06：范围边界 + extra 键
    assert.doesNotThrow(() => validateMethodValue('INJ-06', { maxTokensPerTurn: 60, maxEntries: 1 }))
    assert.doesNotThrow(() => validateMethodValue('INJ-06', { maxTokensPerTurn: 2000, maxEntries: 20 }))
    assert.throws(() => validateMethodValue('INJ-06', { maxTokensPerTurn: 59 }), /60–2000/)
    assert.throws(() => validateMethodValue('INJ-06', { maxTokensPerTurn: 2001 }), /60–2000/)
    assert.throws(() => validateMethodValue('INJ-06', { maxEntries: 0 }), /1–20/)
    assert.throws(() => validateMethodValue('INJ-06', { maxEntries: 21 }), /1–20/)
    assert.throws(() => validateMethodValue('INJ-06', { maxTokensPerTurn: 500, maxEntries: 3, dedupe: true }), /不读取|NOT_IMPLEMENTED/)
    // LIF-01：数值范围
    assert.doesNotThrow(() => validateMethodValue('LIF-01', { enabled: false, halfLifeDays: 30, floor: 0.5 }))
    assert.doesNotThrow(() => validateMethodValue('LIF-01', { enabled: true, halfLifeDays: 1, floor: 0 }))
    assert.doesNotThrow(() => validateMethodValue('LIF-01', { enabled: true, floor: 1 }))
    assert.throws(() => validateMethodValue('LIF-01', { enabled: true, halfLifeDays: 0 }), /正数/)
    assert.throws(() => validateMethodValue('LIF-01', { enabled: true, floor: 1.2 }), /0\.\.1/)
    // WRT-01：control 给出的 explicit/auto 选项都是 service 接受的值；ask 是审批值不提供；
    // risky 只读但仍由 service 接受（保留原值）
    const wrt = byId['WRT-01']
    const explicitOpts = wrt.control.fields.find((f) => f.key === 'explicit').options.map((o) => o.id)
    const autoOpts = wrt.control.fields.find((f) => f.key === 'auto').options.map((o) => o.id)
    assert.deepEqual(explicitOpts, ['direct', 'candidate', 'off'])
    assert.deepEqual(autoOpts, ['candidate', 'off'])
    assert.equal(explicitOpts.includes('ask'), false)
    assert.equal(autoOpts.includes('direct'), false)
    assert.doesNotThrow(() => validateMethodValue('WRT-01', { explicit: 'off', auto: 'off', risky: 'ask' }))
    assert.doesNotThrow(() => validateMethodValue('WRT-01', { explicit: 'candidate', auto: 'candidate', risky: 'ask' }))

    // sort 一下防止顺序依赖：三条不变量 pending 记录是 baseline 就有的 design
    assert.deepEqual(
      b.status.memory.pending.map((p) => `${p.id}:${p.reason}`).sort(),
      ['CTL-06:design', 'IMP-02:design', 'LIF-05:design', 'PRJ-04:design'],
    )
  })
})

// ── GET 查询参数：cwd 校验、session、项目轨隔离、?library= 不切库 ─────────────

test('GET 查询参数：cwd 校验、session 默认/隔离、项目轨按 cwd 定位、?library= 不走 withLibrary', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root

    // session 默认值
    assert.equal(getOk(await memCall(handler, { cwd: root })).status.memory.sessionId, 'default')
    assert.equal(getOk(await memCall(handler, { cwd: root, session: '' })).status.memory.sessionId, 'default')
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.sessionId, 'sess-a')

    // cwd 校验：空/相对/不存在/文件/NUL/过长 → 400 E_ARGS（memory schema，不落状态）
    const tooLong = `/${'a'.repeat(4200)}`
    const badCwds = [
      ['', /非空/],
      ['   ', /绝对路径/],
      ['relative/path', /绝对路径/],
      [path.join(root, 'nope'), /不存在|不可访问/],
      [path.join(root, 'README.md'), /不是目录/],
      [`${root}\0x`, /NUL/],
      [tooLong, /过长/],
    ]
    for (const [cwd, re] of badCwds) {
      const err = errBody(await memCall(handler, { cwd, session: 'sess-a' }), 400, 'E_ARGS')
      assert.match(err.message, re, `cwd=${JSON.stringify(cwd.slice(0, 40))} 的报错应匹配 ${re}`)
    }
    // 尾部斜杠仍合法（service 内部 path.resolve/trim 处理）
    assert.equal(getOk(await memCall(handler, { cwd: `${root}/`, session: 'sess-a' })).status.memory.projectKnown, true)

    // POST 的无效 cwd 同样 400 且不产生任何写
    const auditBefore = auditRows(env).length
    errBody(
      await memCall(handler, {
        method: 'POST',
        cwd: path.join(root, 'nope'),
        session: 'sess-a',
        body: { action: 'enabled', enabled: false },
      }),
      400,
      'E_ARGS',
    )
    assert.equal(auditRows(env).length, auditBefore)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, true)

    // 造一条 project 轨候选：只有带对应 cwd 的 GET 能看到；别的项目/不带 cwd 看不到
    const w = await svc.write({
      cwd: root,
      sessionId: 'sess-a',
      kind: 'fact',
      title: '项目约定甲',
      body: '项目轨候选正文。',
      mode: 'candidate',
      actor: 'model',
    })
    assert.equal(w.candidate, true)
    assert.equal(w.scope, 'project')
    assert.equal(w.ref, `memory:project:${w.id}`)

    const memDir = path.join(env.state, 'memory')
    const snap = readTree(memDir)
    const withRoot = getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.equal(withRoot.review.pendingCount, 1)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).review.pendingCount, 1)
    assert.deepEqual(readTree(memDir), snap, 'GET 即使有候选也不改状态目录')

    const other = path.join(env.state, 'other-proj')
    fs.mkdirSync(path.join(other, '.git'), { recursive: true })
    assert.equal(getOk(await memCall(handler, { cwd: other, session: 'sess-a' })).review.pendingCount, 0)
    assert.equal(getOk(await memCall(handler, { session: 'sess-a' })).review.pendingCount, 0, '不带 cwd 不猜项目')

    // ?library= 不影响记忆面板：memory 不走 withLibrary；普通 /okf/net/* 仍走
    const guarded = createNetHandler({
      memoryService: () => svc,
      userName: () => 'lime',
      withLibrary: () => {
        throw Object.assign(new Error('withLibrary 不应被 memory 调用'), { code: 'E_FORBIDDEN', status: 403 })
      },
    })
    const libGet = getOk(await memCall(guarded, { cwd: root, session: 'sess-a', extra: 'library=demo' }))
    assert.equal(libGet.review.pendingCount, 1)
    const libPost = okBody(
      await memCall(guarded, {
        method: 'POST',
        cwd: root,
        session: 'sess-a',
        extra: 'library=demo',
        body: { action: 'enabled', enabled: true },
      }),
    )
    assert.equal(libPost.state.status.memory.enabled, true)
    const netState = await rawCall(guarded, '/okf/net/state?library=demo')
    assert.equal(netState.status, 403, '普通 /okf/net/* 仍应调用 withLibrary')
    assert.equal(netState.json.error.code, 'E_FORBIDDEN')
    assert.equal(netState.json.schema, NET_SCHEMA)
  })
})

// ── POST：总闸 enabled / reset ──────────────────────────────────────────────

test('POST enabled：开/关生效并写审计；类型错 400；重置回 config 默认', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const memDir = path.join(env.state, 'memory')
    const call = (body, opts = {}) => memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body, ...opts })

    // 初始开
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, true)

    // 关：生效 + 审计 actor=human:lime
    const off = okBody(await call({ action: 'enabled', enabled: false }))
    assert.deepEqual(off.result, { ok: true, enabled: false })
    assert.equal(off.state.status.memory.enabled, false)
    assert.equal(off.state.status.memory.preset, 'manual')
    assert.equal(off.state.review.pendingCount, 0)
    let audit = auditRows(env)
    assert.equal(audit.length, 1)
    assert.equal(audit[0].action, 'off')
    assert.equal(audit[0].actor, 'human:lime')
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, false)

    // 开
    const on = okBody(await call({ action: 'enabled', enabled: true }))
    assert.deepEqual(on.result, { ok: true, enabled: true })
    assert.equal(on.state.status.memory.enabled, true)
    audit = auditRows(env)
    assert.equal(audit.length, 2)
    assert.equal(audit[1].action, 'on')
    assert.equal(audit[1].actor, 'human:lime')

    // 类型错/缺字段/未知键：400 E_ARGS，不改状态、不写审计
    const n0 = auditRows(env).length
    for (const body of [
      { action: 'enabled' },
      { action: 'enabled', enabled: 'false' },
      { action: 'enabled', enabled: 0 },
      { action: 'enabled', enabled: null },
      { action: 'enabled', enabled: false, actor: 'human:admin' },
      { action: 'enabled', enabled: false, verified: { by: 'human:lime' } },
      { action: 'enabled', enabled: false, status: 'active' },
    ]) {
      errBody(await call(body), 400, 'E_ARGS')
    }
    assert.equal(auditRows(env).length, n0)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, true)

    // 有覆盖后 reset：清 settings.json，回 manual/auto/基线
    okBody(await call({ action: 'preset', preset: 'balanced' }))
    okBody(await call({ action: 'mode', mode: 'off' }))
    okBody(await call({ action: 'set', id: 'CAP-01', value: false }))
    assert.equal(fs.existsSync(path.join(memDir, 'settings.json')), true)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, true)

    const reset = okBody(await call({ action: 'reset' }))
    assert.deepEqual(reset.result, { ok: true })
    assert.equal(reset.state.status.memory.enabled, true)
    assert.equal(reset.state.status.memory.preset, 'manual')
    assert.equal(reset.state.status.memory.sessionMode, 'auto')
    assert.equal(panelMethod(reset.state, 'CAP-01').value, true)
    assert.equal(panelMethod(reset.state, 'STO-01').value, 'single-md')
    assert.equal(panelMethod(reset.state, 'WRT-01').value.risky, 'ask')
    assert.equal(reset.state.status.memory.overrides.methods['CAP-01'], undefined)
    assert.deepEqual(reset.state.status.memory.diff, [])
    const resetAudit = auditRows(env).at(-1)
    assert.equal(resetAudit.action, 'reset')
    assert.equal(resetAudit.actor, 'human:lime')
    assert.equal(fs.existsSync(path.join(memDir, 'settings.json')), false)

    // reset 后状态确实回默认（新 GET）
    const after = getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.equal(after.status.memory.preset, 'manual')
    assert.equal(after.status.memory.sessionMode, 'auto')
    assert.equal(panelMethod(after, 'CAP-01').value, true)

    // reset 不吃额外字段
    errBody(await call({ action: 'reset', force: true }), 400, 'E_ARGS')
    assert.equal(auditRows(env).at(-1).action, 'reset')
  })
})

// ── POST：预设 ──────────────────────────────────────────────────────────────

test('POST preset：5 个预设生效、未实现值回退并标 pending:value、切预设清覆盖、非法 400', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const call = (body, opts = {}) => memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body, ...opts })
    const pendingNonDesign = (state) => state.status.memory.pending.filter((p) => p.reason !== 'design')

    // balanced：触发点/数值/来源都变；value pending 为空
    const bal = okBody(await call({ action: 'preset', preset: 'balanced' }))
    assert.equal(bal.result.ok, true)
    assert.equal(bal.result.preset, 'balanced')
    assert.equal(bal.result.before, 'manual')
    assert.equal(bal.result.cleared.methods, 0)
    assert.equal(bal.state.status.memory.preset, 'balanced')
    assert.equal(bal.state.status.memory.requestedPreset, 'balanced')
    assert.deepEqual(bal.state.controls.presets.filter((p) => p.current).map((p) => p.id), ['balanced'])
    assert.deepEqual(panelMethod(bal.state, 'CAP-02').value, { enabled: true, trigger: ['turn-end'] })
    assert.deepEqual(panelMethod(bal.state, 'INJ-01').value, {
      enabled: true,
      trigger: ['session-start', 'turn', 'step', 'compaction', 'explicit'],
    })
    assert.deepEqual(panelMethod(bal.state, 'INJ-06').value, {
      maxTokensPerTurn: 800,
      maxEntries: 6,
      dedupe: true,
      repeatWindow: null,
      priority: 'source',
      overflow: 'truncate',
    })
    assert.equal(panelMethod(bal.state, 'CAP-02').source, 'preset:balanced')
    assert.equal(panelMethod(bal.state, 'INJ-01').enabled, true)
    assert.equal(panelMethod(bal.state, 'CAP-02').pending, null)
    assert.equal(panelMethod(bal.state, 'INJ-05').value, 'map+summary+snippet')
    assert.equal(bal.state.status.memory.pending.filter((p) => p.reason === 'value').length, 0)
    assert.ok(pendingNonDesign(bal.state).length > 0, 'balanced 有未接线/design 的只读 pending 提示')

    // compat：单 MD + 轻量触发点
    const compat = okBody(await call({ action: 'preset', preset: 'compat' }))
    assert.equal(compat.state.status.memory.preset, 'compat')
    assert.deepEqual(panelMethod(compat.state, 'CAP-02').value, { enabled: true, trigger: ['turn-end'] })
    assert.deepEqual(panelMethod(compat.state, 'INJ-01').value, { enabled: true, trigger: ['session-start', 'compaction'] })
    assert.deepEqual(compat.state.status.memory.pending.filter((p) => p.reason === 'value'), [])

    // okf：STO-01=okf / STO-02 含 global 未实现 → 值回退基线 + pending:value；CAP-02 未支持触发点保留
    const okf = okBody(await call({ action: 'preset', preset: 'okf' }))
    assert.equal(okf.state.status.memory.preset, 'okf')
    const okfPending = okf.state.status.memory.pending
    assert.deepEqual(okfPending.filter((p) => p.reason === 'value').map((p) => p.id).sort(), ['STO-01', 'STO-02'])
    const sto01 = panelMethod(okf.state, 'STO-01')
    assert.equal(sto01.value, 'single-md', '未实现值不能假装生效：回退基线')
    assert.equal(sto01.pending, 'value')
    assert.equal(sto01.source, 'preset:okf')
    const sto02 = panelMethod(okf.state, 'STO-02')
    assert.deepEqual(sto02.value, ['session', 'project', 'user'])
    assert.equal(sto02.pending, 'value')
    assert.equal(sto02.source, 'preset:okf')
    assert.deepEqual(panelMethod(okf.state, 'CAP-02').value, { enabled: true, trigger: ['turn-end', 'decision', 'event'] })
    assert.deepEqual(panelMethod(okf.state, 'INJ-01').value, { enabled: true, trigger: ['session-start', 'compaction', 'explicit'] })

    // full：INJ-05 全量未实现 → 回退 map+snippet + pending:value
    const full = okBody(await call({ action: 'preset', preset: 'full' }))
    assert.equal(full.state.status.memory.preset, 'full')
    assert.deepEqual(full.state.status.memory.pending.filter((p) => p.reason === 'value').map((p) => p.id), ['INJ-05'])
    const inj05 = panelMethod(full.state, 'INJ-05')
    assert.equal(inj05.value, 'map+snippet')
    assert.equal(inj05.pending, 'value')
    assert.equal(inj05.source, 'preset:full')
    assert.deepEqual(panelMethod(full.state, 'CAP-02').value, { enabled: true, trigger: ['turn-end'] })
    assert.deepEqual(panelMethod(full.state, 'INJ-06').value, {
      maxTokensPerTurn: 2000,
      maxEntries: 12,
      dedupe: true,
      repeatWindow: null,
      priority: 'none',
      overflow: 'summary-or-map',
    })

    // 预设下再 set：留覆盖、预设名不变、diff 可见；切回 manual 清覆盖并回基线
    const tweaked = okBody(await call({ action: 'set', id: 'CAP-01', value: false }))
    assert.equal(tweaked.state.status.memory.preset, 'full')
    assert.equal(tweaked.state.status.memory.requestedPreset, 'full')
    assert.equal(panelMethod(tweaked.state, 'CAP-01').value, false)
    assert.equal(panelMethod(tweaked.state, 'CAP-01').source, 'methods')
    assert.deepEqual(tweaked.state.status.memory.diff, [{ id: 'CAP-01', from: true, to: false, source: 'methods' }])
    assert.deepEqual(tweaked.state.controls.presets.filter((p) => p.current).map((p) => p.id), ['full'])

    const manual = okBody(await call({ action: 'preset', preset: 'manual' }))
    assert.equal(manual.result.preset, 'manual')
    assert.equal(manual.result.before, 'full')
    assert.deepEqual(manual.result.cleared, { methods: 1, options: 0 })
    assert.equal(manual.state.status.memory.preset, 'manual')
    assert.equal(panelMethod(manual.state, 'CAP-01').value, true)
    assert.equal(panelMethod(manual.state, 'CAP-01').source, 'baseline')
    assert.equal(panelMethod(manual.state, 'INJ-05').value, 'map+snippet')
    assert.equal(panelMethod(manual.state, 'INJ-05').pending, null)
    assert.deepEqual(manual.state.status.memory.pending.filter((p) => p.reason !== 'design'), [])
    assert.deepEqual(manual.state.status.memory.diff, [])
    const lastPresetAudit = auditRows(env).filter((r) => r.action === 'preset').at(-1)
    assert.equal(lastPresetAudit.actor, 'human:lime')
    assert.equal(lastPresetAudit.preset, 'manual')
    assert.equal(lastPresetAudit.from, 'full')
    assert.deepEqual(lastPresetAudit.cleared, { methods: 1, options: 0 })

    // 非法预设：custom / 未知 / 缺 / 非字符串 → 400 E_ARGS，不改状态、不写审计
    const n0 = auditRows(env).length
    for (const body of [
      { action: 'preset' },
      { action: 'preset', preset: 'custom' },
      { action: 'preset', preset: 'nope' },
      { action: 'preset', preset: ['manual'] },
      { action: 'preset', preset: 1 },
      { action: 'preset', preset: 'manual', force: true },
    ]) {
      errBody(await call(body), 400, 'E_ARGS')
    }
    assert.equal(auditRows(env).length, n0)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.preset, 'manual')

    // INJ-06 预设带首期不读取的字段（dedupe/priority/...）；只保存有效两键且值未变，不产生假 diff。
    const balanced = okBody(await call({ action: 'preset', preset: 'balanced' }))
    assert.equal(balanced.state.status.memory.preset, 'balanced')
    const sameInj = okBody(await call({ action: 'set', id: 'INJ-06', value: { maxTokensPerTurn: 800, maxEntries: 6 } }))
    assert.deepEqual(sameInj.state.status.memory.diff.filter((d) => d.id === 'INJ-06'), [], '保存未改动的 INJ-06 不应产生差异')
    assert.deepEqual(panelMethod(sameInj.state, 'INJ-06').value, { maxTokensPerTurn: 800, maxEntries: 6 })
    const bumped = okBody(await call({ action: 'set', id: 'INJ-06', value: { maxTokensPerTurn: 900, maxEntries: 6 } }))
    assert.ok(bumped.state.status.memory.diff.some((d) => d.id === 'INJ-06'), '有效两键变化应产生差异')
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.preset, 'balanced')
  })
})

// ── POST：set（11 项已接线方法） ─────────────────────────────────────────────

test('POST set：布尔/触发点/枚举/多选/数字/对象生效；未实现值、未接线、未知方法 400 且保持原码', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const call = (id, value, opts = {}) =>
      memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id, value }, ...opts })
    const get = async () => getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))

    // 布尔 CAP-01
    const cap = okBody(await call('CAP-01', false))
    assert.equal(cap.result.id, 'CAP-01')
    assert.equal(cap.result.value, false)
    assert.equal(cap.result.type, 'M')
    assert.deepEqual(cap.result.pending, [])
    assert.equal(panelMethod(cap.state, 'CAP-01').value, false)
    assert.equal(panelMethod(cap.state, 'CAP-01').enabled, false)
    assert.equal(panelMethod(cap.state, 'CAP-01').source, 'methods')
    assert.equal(cap.state.status.memory.overrides.methods['CAP-01'], false)
    let audit = auditRows(env).at(-1)
    assert.equal(audit.action, 'set')
    assert.equal(audit.actor, 'human:lime')
    assert.equal(audit.id, 'CAP-01')
    assert.equal(audit.type, 'M')
    assert.equal(audit.value, false)
    okBody(await call('CAP-01', true))
    assert.equal(panelMethod((await get()), 'CAP-01').enabled, true)

    // 值类型错：service 原码 E_MEMORY_VALUE，message 剥掉 "CODE " 前缀
    const beforeCount = auditRows(env).length
    const badBool = errBody(await call('CAP-01', 'yes'), 400, 'E_MEMORY_VALUE')
    assert.equal(badBool.message.startsWith('E_MEMORY_VALUE '), false)
    assert.match(badBool.message, /布尔/)
    assert.equal(auditRows(env).length, beforeCount)
    assert.equal(panelMethod(await get(), 'CAP-01').enabled, true)

    // 触发点：未实现 token 保留在值里（不生效但不丢），已验证 token 生效
    const inj01 = okBody(await call('INJ-01', { enabled: true, trigger: ['session-start', 'pre-action'] }))
    assert.deepEqual(inj01.result.value, { enabled: true, trigger: ['session-start', 'pre-action'] })
    assert.equal(panelMethod(inj01.state, 'INJ-01').enabled, true)
    assert.equal(panelMethod(inj01.state, 'INJ-01').pending, null)
    assert.equal(panelMethod(inj01.state, 'INJ-01').source, 'methods')
    const cap02 = okBody(await call('CAP-02', { enabled: true, trigger: ['turn-end', 'decision', 'event'] }))
    assert.deepEqual(panelMethod(cap02.state, 'CAP-02').value, { enabled: true, trigger: ['turn-end', 'decision', 'event'] })
    assert.equal(panelMethod(cap02.state, 'CAP-02').enabled, true)
    assert.equal(panelMethod(cap02.state, 'CAP-02').pending, null)
    // 不支持的 token / 额外键 → E_MEMORY_VALUE
    errBody(await call('INJ-01', { enabled: true, trigger: ['pre-action', 'bogus'] }), 400, 'E_MEMORY_VALUE')
    errBody(await call('INJ-01', { enabled: true, trigger: [], foo: 1 }), 400, 'E_MEMORY_VALUE')
    assert.deepEqual(panelMethod(await get(), 'INJ-01').value, { enabled: true, trigger: ['session-start', 'pre-action'] })

    // STO-01
    const sto01 = okBody(await call('STO-01', 'multi-md'))
    assert.equal(sto01.result.type, 'O')
    assert.equal(sto01.result.value, 'multi-md')
    assert.equal(panelMethod(sto01.state, 'STO-01').value, 'multi-md')
    assert.equal(panelMethod(sto01.state, 'STO-01').source, 'options')
    assert.equal(sto01.state.status.memory.overrides.options['STO-01'], 'multi-md')
    assert.equal(sto01.state.status.memory.overrides.methods['STO-01'], undefined)
    const sto01Bad = errBody(await call('STO-01', 'okf'), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    assert.match(sto01Bad.message, /okf/)
    assert.equal(panelMethod(await get(), 'STO-01').value, 'multi-md')

    // STO-02：三轨生效；含 global / 非数组都算“未实现值”（valueSupported 先于类型检查）
    const sto02 = okBody(await call('STO-02', ['session', 'user']))
    assert.deepEqual(sto02.result.value, ['session', 'user'])
    assert.deepEqual(panelMethod(sto02.state, 'STO-02').value, ['session', 'user'])
    assert.deepEqual(sto02.state.status.stores.map((s) => s.scope).sort(), ['session', 'user'], '关掉 project 轨后 stores 不应再列 project')
    errBody(await call('STO-02', ['session', 'global']), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    const sto02Bad = errBody(await call('STO-02', 'session'), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    assert.match(sto02Bad.message, /首期实现不支持值/)
    assert.deepEqual(panelMethod(await get(), 'STO-02').value, ['session', 'user'])

    // INJ-05
    okBody(await call('INJ-05', 'map+summary'))
    assert.equal(panelMethod(await get(), 'INJ-05').value, 'map+summary')
    const inj05Bad = errBody(await call('INJ-05', 'full-or-near-full'), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    assert.match(inj05Bad.message, /full-or-near-full/)
    assert.equal(panelMethod(await get(), 'INJ-05').value, 'map+summary')

    // INJ-06：合法值精确落盘；越界/extra 键拒绝
    const inj06 = okBody(await call('INJ-06', { maxTokensPerTurn: 500, maxEntries: 3 }))
    assert.deepEqual(inj06.result.value, { maxTokensPerTurn: 500, maxEntries: 3 })
    assert.deepEqual(panelMethod(inj06.state, 'INJ-06').value, { maxTokensPerTurn: 500, maxEntries: 3 })
    assert.equal(panelMethod(inj06.state, 'INJ-06').pending, null)
    for (const [val, code, re] of [
      [{ maxTokensPerTurn: 59, maxEntries: 3 }, 'E_MEMORY_VALUE', /60–2000/],
      [{ maxTokensPerTurn: 500, maxEntries: 21 }, 'E_MEMORY_VALUE', /1–20/],
      [{ maxTokensPerTurn: 500, maxEntries: 3, dedupe: true }, 'E_MEMORY_NOT_IMPLEMENTED', /不读取/],
      [500, 'E_MEMORY_VALUE', /需要/],
      // 面板侧补校：缺键/字符串数字不静默丢值或被 Number() 强转
      [{ maxTokensPerTurn: 500 }, 'E_MEMORY_VALUE', /同时提供/],
      [{ maxEntries: 3 }, 'E_MEMORY_VALUE', /同时提供/],
      [{ maxTokensPerTurn: '500', maxEntries: 3 }, 'E_MEMORY_VALUE', /必须是数字/],
      [{ maxTokensPerTurn: 500, maxEntries: null }, 'E_MEMORY_VALUE', /必须是数字/],
    ]) {
      const err = errBody(await call('INJ-06', val), 400, code)
      assert.match(err.message, re)
    }
    assert.deepEqual(panelMethod(await get(), 'INJ-06').value, { maxTokensPerTurn: 500, maxEntries: 3 })

    // LIF-01：对象含 enabled；数值范围/非对象拒绝
    const lif = okBody(await call('LIF-01', { enabled: true, halfLifeDays: 7, floor: 0.25 }))
    assert.deepEqual(lif.result.value, { enabled: true, halfLifeDays: 7, floor: 0.25 })
    assert.deepEqual(panelMethod(lif.state, 'LIF-01').value, { enabled: true, halfLifeDays: 7, floor: 0.25 })
    assert.equal(panelMethod(lif.state, 'LIF-01').enabled, true)
    assert.equal(panelMethod(lif.state, 'LIF-01').pending, null)
    for (const [val, re] of [
      // 面板侧补校：enabled 必须显式布尔、三个键齐全、不接受 extra 键（service 原本会静默接受）
      [{ halfLifeDays: 7, floor: 0.5 }, /enabled 必须是布尔值/],
      [{ enabled: 'true', halfLifeDays: 7, floor: 0.5 }, /enabled 必须是布尔值/],
      [{ enabled: true, halfLifeDays: 7 }, /floor 必须是数字/],
      [{ enabled: true, floor: 0.5 }, /halfLifeDays 必须是数字/],
      [{ enabled: true, halfLifeDays: '7', floor: 0.5 }, /halfLifeDays 必须是数字/],
      [{ enabled: false, halfLifeDays: 7, floor: 0.5, foo: 1 }, /只接受 enabled/],
      // 范围仍由 service 校验
      [{ enabled: true, halfLifeDays: 0, floor: 0.5 }, /正数/],
      [{ enabled: true, halfLifeDays: 7, floor: 1.5 }, /0\.\.1/],
      ['on', /布尔值|enabled/],
    ]) {
      const err = errBody(await call('LIF-01', val), 400, 'E_MEMORY_VALUE')
      assert.match(err.message, re)
    }
    assert.deepEqual(panelMethod(await get(), 'LIF-01').value, { enabled: true, halfLifeDays: 7, floor: 0.25 })

    // 其余布尔项
    assert.equal(panelMethod(okBody(await call('INJ-04', false)).state, 'INJ-04').enabled, false)
    assert.equal(panelMethod(okBody(await call('INJ-08', false)).state, 'INJ-08').enabled, false)

    // 非 WIRED：design / 未接线 → E_MEMORY_NOT_IMPLEMENTED；未知 → E_MEMORY_UNKNOWN_METHOD；接口面 → E_MEMORY_INTERFACE
    const design = errBody(await call('CAP-03', true), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    assert.equal(design.message.startsWith('E_MEMORY_NOT_IMPLEMENTED '), false)
    assert.match(design.message, /首期未实现/)
    const unwired = errBody(await call('CAP-05', true), 400, 'E_MEMORY_NOT_IMPLEMENTED')
    assert.match(unwired.message, /未接线/)
    const unknown = errBody(await call('NOPE-01', true), 400, 'E_MEMORY_UNKNOWN_METHOD')
    assert.match(unknown.message, /NOPE-01/)
    const iface = errBody(await call('CTL-01', true), 400, 'E_MEMORY_INTERFACE')
    assert.match(iface.message, /CTL-01/)

    // id / value 入参错误
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 123, value: true } }), 400, 'E_ARGS')
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: '   ', value: true } }), 400, 'E_ARGS')
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 'CAP-01' } }), 400, 'E_ARGS')
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 'CAP-01', value: null } }), 400, 'E_MEMORY_VALUE')
    // id 前后空白被 trim
    const trimmed = okBody(
      await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: '  CAP-01  ', value: true } }),
    )
    assert.equal(trimmed.result.id, 'CAP-01')

    // 全部审计 actor 都是服务端固定的 human:lime
    audit = auditRows(env)
    assert.ok(audit.length > 0)
    assert.ok(audit.every((r) => r.actor === 'human:lime'), '审计 actor 应全是 human:lime')
    assert.ok(audit.every((r) => typeof r.at === 'string'))
  })
})

// ── POST：WRT-01（risky 只读保留；explicit/auto 可改；真实影响写门） ───────────

test('POST set WRT-01：explicit/auto 生效，risky 只读保留原值（拒绝篡改/ask/direct 越界），并影响真实写门', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const call = (value) =>
      memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 'WRT-01', value } })
    const current = async () => panelMethod(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })), 'WRT-01').value

    assert.deepEqual(await current(), { explicit: 'direct', auto: 'candidate', risky: 'ask' })

    // 不带 risky：补回原值，不截断
    const r1 = okBody(await call({ explicit: 'candidate', auto: 'off' }))
    assert.deepEqual(r1.result.value, { explicit: 'candidate', auto: 'off', risky: 'ask' })
    assert.deepEqual(await current(), { explicit: 'candidate', auto: 'off', risky: 'ask' })
    assert.equal(panelMethod(r1.state, 'WRT-01').pending, null)
    assert.equal(panelMethod(r1.state, 'WRT-01').enabled, true)

    // 带原值 risky 也接受
    const r2 = okBody(await call({ explicit: 'candidate', auto: 'candidate', risky: 'ask' }))
    assert.deepEqual(r2.result.value, { explicit: 'candidate', auto: 'candidate', risky: 'ask' })

    // 改 risky → 400 E_ARGS（不静默改值、不落审计）
    const n0 = auditRows(env).length
    for (const risky of ['direct', 'candidate', 'off', 'ask2', null]) {
      const err = errBody(await call({ explicit: 'candidate', auto: 'off', risky }), 400, 'E_ARGS')
      assert.match(err.message, /risky/)
      assert.match(err.message, /只读|保留/)
    }
    // explicit 只开放 direct/candidate/off（ask 是审批瀑布值，面板不提供）；auto 只开放 candidate/off
    for (const value of [
      { explicit: 'ask', auto: 'candidate' },
      { explicit: 'candidate', auto: 'direct' },
      { explicit: 'candidate' },
      { auto: 'off' },
      { explicit: 'candidate', auto: 'off', foo: 'bar' },
    ]) {
      errBody(await call(value), 400, 'E_ARGS')
    }
    // 非对象
    for (const value of ['off', true, null, ['candidate', 'off']]) {
      errBody(await call(value), 400, 'E_ARGS')
    }
    assert.equal(auditRows(env).length, n0, '被拒绝的 WRT-01 提交不应写审计')
    assert.deepEqual(await current(), { explicit: 'candidate', auto: 'candidate', risky: 'ask' })

    // explicit=off 真实生效：显式写被拒（E_MEMORY_WRITE_OFF），读仍可用
    const off = okBody(await call({ explicit: 'off', auto: 'off', risky: 'ask' }))
    assert.deepEqual(off.result.value, { explicit: 'off', auto: 'off', risky: 'ask' })
    assert.deepEqual(await current(), { explicit: 'off', auto: 'off', risky: 'ask' })
    await assert.rejects(
      () => svc.write({ cwd: root, sessionId: 'sess-a', kind: 'fact', title: '应被拒', body: '显式写关了', mode: 'direct', actor: 'model' }),
      (e) => e.code === 'E_MEMORY_WRITE_OFF',
    )
    // 面板审计只应来自成功的 set（此前共 3 次：r1、r2、off）
    const audit = auditRows(env)
    assert.equal(audit.length, 3)
    assert.ok(audit.every((r) => r.action === 'set' && r.id === 'WRT-01' && r.actor === 'human:lime'))
    assert.deepEqual(audit[2].value, { explicit: 'off', auto: 'off', risky: 'ask' })

    // 改回 direct 后显式写恢复
    okBody(await call({ explicit: 'direct', auto: 'candidate', risky: 'ask' }))
    const w = await svc.write({ cwd: root, sessionId: 'sess-a', kind: 'fact', title: '恢复写入', body: '写门已开', mode: 'direct', actor: 'model' })
    assert.equal(w.ok, true)
    assert.equal(w.status, 'active')
  })
})

// ── POST：会话模式 ──────────────────────────────────────────────────────────

test('POST mode：只影响当前 session；auto 清除覆盖；非法值 400；审计带 session', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const call = (body, opts = {}) => memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body, ...opts })
    const get = async (session) => getOk(await memCall(handler, { cwd: root, ...(session === undefined ? {} : { session }) }))

    // 初始 auto
    assert.equal((await get('sess-a')).status.memory.sessionMode, 'auto')
    assert.deepEqual((await get('sess-a')).controls.sessionModes.filter((m) => m.current).map((m) => m.id), ['auto'])

    // sess-a → off
    const off = okBody(await call({ action: 'mode', mode: 'off' }))
    assert.deepEqual(off.result, { ok: true, session: 'sess-a', mode: 'off' })
    assert.equal(off.state.status.memory.sessionMode, 'off')
    assert.deepEqual(off.state.controls.sessionModes, [
      { id: 'auto', name: '自动', current: false },
      { id: 'write-only', name: '只写', current: false },
      { id: 'off', name: '关', current: true },
    ])
    let audit = auditRows(env).at(-1)
    assert.equal(audit.action, 'mode')
    assert.equal(audit.actor, 'human:lime')
    assert.equal(audit.session, 'sess-a')
    assert.equal(audit.mode, 'off')

    // 其他会话/默认仍是 auto（会话隔离）
    assert.equal((await get('sess-b')).status.memory.sessionMode, 'auto')
    assert.equal((await get()).status.memory.sessionMode, 'auto')
    assert.equal((await get('sess-a')).status.memory.sessionMode, 'off')

    // write-only
    const wo = okBody(await call({ action: 'mode', mode: 'write-only' }))
    assert.equal(wo.state.status.memory.sessionMode, 'write-only')
    assert.deepEqual(wo.state.controls.sessionModes.filter((m) => m.current).map((m) => m.id), ['write-only'])
    assert.equal((await get('sess-b')).status.memory.sessionMode, 'auto')

    // auto：清掉该会话覆盖
    const auto = okBody(await call({ action: 'mode', mode: 'auto' }))
    assert.equal(auto.state.status.memory.sessionMode, 'auto')
    assert.deepEqual(auto.state.controls.sessionModes.filter((m) => m.current).map((m) => m.id), ['auto'])
    const settings = JSON.parse(fs.readFileSync(path.join(env.state, 'memory', 'settings.json'), 'utf8'))
    assert.equal(settings.sessionOverrides?.['sess-a'], undefined, 'auto 应删掉该会话的 sessionOverrides 覆盖')

    // 不带 cwd 也可设（模式只按 session）
    const noCwd = okBody(
      await memCall(handler, { method: 'POST', session: 'sess-x', body: { action: 'mode', mode: 'off' } }),
    )
    assert.equal(noCwd.state.status.memory.sessionId, 'sess-x')
    assert.equal(noCwd.state.status.memory.sessionMode, 'off')
    assert.deepEqual(noCwd.state.controls.sessionModes.filter((m) => m.current).map((m) => m.id), ['off'])

    // 非法值/缺字段/未知键 → 400 E_ARGS，不改状态、不写审计
    const n0 = auditRows(env).length
    for (const body of [
      { action: 'mode' },
      { action: 'mode', mode: 'bogus' },
      { action: 'mode', mode: true },
      { action: 'mode', mode: 1 },
      { action: 'mode', mode: ['off'] },
      { action: 'mode', mode: 'off', session: 'x' },
      { action: 'mode', mode: 'off', cwd: root },
      { action: 'mode', mode: 'off', actor: 'human:admin' },
    ]) {
      errBody(await call(body), 400, 'E_ARGS')
    }
    assert.equal(auditRows(env).length, n0)
    assert.equal((await get('sess-a')).status.memory.sessionMode, 'auto')
    assert.equal((await get('sess-x')).status.memory.sessionMode, 'off')
  })
})

// ── POST：人确认 approve / dismiss ──────────────────────────────────────────

test('POST approve/dismiss：候选列表→人确认/否定→state 刷新；cwd 定位；重复/未知 409/404；actor 固定', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root

    const w1 = await svc.write({ cwd: root, sessionId: 'sess-a', kind: 'fact', title: '候选甲', body: '候选正文甲：需要人确认。', mode: 'candidate', actor: 'model' })
    const w2 = await svc.write({ cwd: root, sessionId: 'sess-a', kind: 'decision', title: '候选乙', body: '候选正文乙：拟否定。', mode: 'candidate', actor: 'model' })
    assert.equal(w1.candidate, true)
    assert.equal(w1.scope, 'project')
    assert.equal(w2.candidate, true)
    assert.equal(w2.scope, 'project')

    const memDir = path.join(env.state, 'memory')
    const snap = readTree(memDir)

    // 带 cwd 的 GET 看到 2 条候选，review 卡片字段齐全
    const b1 = getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.equal(b1.review.pendingCount, 2)
    assert.equal(b1.review.pending.length, 2)
    assert.equal(b1.status.pending.proposals, 2)
    assert.deepEqual([...b1.status.pending.ids].sort(), [w1.ref, w2.ref].sort())
    const card = b1.review.pending.find((c) => c.id === w1.id)
    for (const k of ['id', 'ref', 'kind', 'title', 'status', 'trust', 'scope', 'snippet']) {
      assert.ok(k in card, `review 卡片缺 ${k}`)
    }
    assert.equal(card.ref, w1.ref)
    assert.equal(card.kind, 'fact')
    assert.equal(card.title, '候选甲')
    assert.equal(card.status, 'candidate')
    assert.equal(card.trust, 'explicit')
    assert.equal(card.scope, 'project')
    assert.match(card.snippet, /候选正文甲/)
    assert.equal(card.supersedes, null)
    assert.equal(typeof card.updated_at, 'string')

    // GET 无副作用（有候选时也不改状态目录）
    getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.deepEqual(readTree(memDir), snap)

    // 不带 cwd / 别的项目：看不到候选，approve 也找不到（404），不能靠默认路径猜项目
    assert.equal(getOk(await memCall(handler, { session: 'sess-a' })).review.pendingCount, 0)
    const other = path.join(env.state, 'other-proj')
    fs.mkdirSync(path.join(other, '.git'), { recursive: true })
    assert.equal(getOk(await memCall(handler, { cwd: other, session: 'sess-a' })).review.pendingCount, 0)
    errBody(await memCall(handler, { method: 'POST', session: 'sess-a', body: { action: 'approve', id: w1.id } }), 404, 'E_MEMORY_NOT_FOUND')
    errBody(await memCall(handler, { method: 'POST', cwd: other, session: 'sess-a', body: { action: 'approve', id: w1.id } }), 404, 'E_MEMORY_NOT_FOUND')
    assert.deepEqual(readTree(memDir), snap, '失败的 approve 不应改状态')

    // approve 甲：candidate → active + verified（by=human:lime），state 刷新为最新 review
    // 客户端发的是卡片上的 ref（memory:project:<id>），不是裸 id；两种都接受，这里走 ref 路径。
    const a1 = okBody(
      await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'approve', id: card.ref, note: '同意入库' } }),
    )
    assert.equal(a1.result.ok, true)
    assert.equal(a1.result.id, w1.id)
    assert.equal(a1.result.status, 'active')
    assert.equal(a1.result.trust, 'verified')
    assert.equal(a1.result.verified.by, 'human:lime')
    assert.ok(Number.isFinite(Date.parse(a1.result.verified.at)))
    assert.equal(a1.result.superseded, null)
    assert.equal(a1.result.entry.id, w1.id)
    assert.equal(a1.result.entry.status, 'active')
    assert.equal(a1.result.entry.trust, 'verified')
    assert.equal(a1.state.review.pendingCount, 1)
    assert.equal(a1.state.review.pending[0].id, w2.id)
    assert.equal(a1.state.status.counts.byStatus.active, 1)
    assert.equal(a1.state.status.counts.byStatus.candidate, 1)
    assert.equal(a1.state.status.pending.proposals, 1)
    let audit = auditRows(env)
    const approveRow = audit.find((r) => r.action === 'approve')
    assert.equal(approveRow.actor, 'human:lime')
    assert.equal(approveRow.id, w1.id)
    assert.equal(approveRow.note, '同意入库')
    // GET 与 POST 返回的 state 一致（同一份最新状态）
    const g1 = getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.equal(g1.review.pendingCount, 1)
    assert.equal(g1.status.counts.byStatus.active, 1)

    // 已 active 再 approve → 409 E_MEMORY_STATUS（service 原码；message 不重复前缀）
    const a2err = errBody(
      await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'approve', id: w1.id } }),
      409,
      'E_MEMORY_STATUS',
    )
    assert.equal(a2err.message.startsWith('E_MEMORY_STATUS '), false)
    assert.match(a2err.message, /确认|candidate|active/)
    assert.deepEqual(auditRows(env).filter((r) => r.action === 'approve').length, 1, '失败的重试不应再写 approve 审计')

    // dismiss 乙：candidate → rejected，reason 记录；state 刷新（同样走卡片 ref）
    const w2Card = b1.review.pending.find((c) => c.id === w2.id)
    const d1 = okBody(
      await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'dismiss', id: w2Card.ref, reason: '与既有决定重复' } }),
    )
    assert.equal(d1.result.ok, true)
    assert.equal(d1.result.id, w2.id)
    assert.equal(d1.result.status, 'rejected')
    assert.equal(d1.result.reason, '与既有决定重复')
    assert.deepEqual(d1.state.review.pending, [])
    assert.equal(d1.state.review.pendingCount, 0)
    assert.equal(d1.state.status.pending.proposals, 0)
    assert.equal(d1.state.status.counts.byStatus.active, 1)
    assert.equal(d1.state.status.counts.byStatus.rejected, 1)
    assert.equal(d1.state.status.counts.byStatus.candidate ?? 0, 0)
    audit = auditRows(env)
    const dismissRow = audit.find((r) => r.action === 'dismiss')
    assert.equal(dismissRow.actor, 'human:lime')
    assert.equal(dismissRow.id, w2.id)
    assert.equal(dismissRow.reason, '与既有决定重复')

    // 再 dismiss → 409 E_MEMORY_STATUS
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'dismiss', id: w2.id } }), 409, 'E_MEMORY_STATUS')

    // 未知 id → 404 E_MEMORY_NOT_FOUND
    for (const action of ['approve', 'dismiss']) {
      errBody(
        await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action, id: 'm-000000000000' } }),
        404,
        'E_MEMORY_NOT_FOUND',
      )
    }

    // note/reason 类型错、id 缺失/空 → 400 E_ARGS，且不落审计
    const n0 = auditRows(env).length
    for (const body of [
      { action: 'approve', id: w1.id, note: 123 },
      { action: 'approve', id: w1.id, note: { a: 1 } },
      { action: 'dismiss', id: w2.id, reason: {} },
      { action: 'dismiss', id: w2.id, reason: 7 },
      { action: 'approve', id: '' },
      { action: 'approve', id: '   ' },
      { action: 'approve', id: 123 },
      { action: 'dismiss', id: null },
      { action: 'approve', id: w1.id, verified: { by: 'human:lime' } },
      { action: 'dismiss', id: w2.id, status: 'active' },
    ]) {
      errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body }), 400, 'E_ARGS')
    }
    assert.equal(auditRows(env).length, n0)

    // approve/dismiss 没带 note/reason 时传空串（service 审计里省略）
    assert.equal(auditRows(env).filter((r) => r.action === 'approve').length, 1)

    // 审计里所有人类动作 actor 都是 human:lime；propose 是 model
    audit = auditRows(env)
    const humans = audit.filter((r) => ['approve', 'dismiss'].includes(r.action))
    assert.ok(humans.every((r) => r.actor === 'human:lime'))
    assert.ok(audit.filter((r) => r.action === 'propose').every((r) => r.actor === 'model'))
  })
})

// ── 协议/安全：403、405、content-type、坏 JSON、16KB、未知键/action、伪造 actor ──

test('协议与安全：x-scribe 403、方法 405、content-type/坏 JSON/16KB、未知 action/键、伪造 actor/verified/status 拒绝', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const handler = makeHandler(svc)
    const root = env.root
    const post = (body, opts = {}) => memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body, ...opts })

    // 403：缺/错 x-scribe（GET/POST 都拦），memory schema，且不写状态
    errBody(await memCall(handler, { cwd: root, scribe: false }), 403, 'E_FORBIDDEN')
    errBody(await memCall(handler, { cwd: root, scribe: false, headers: { 'x-scribe': '0' } }), 403, 'E_FORBIDDEN')
    errBody(await memCall(handler, { method: 'POST', cwd: root, scribe: false, body: { action: 'enabled', enabled: false } }), 403, 'E_FORBIDDEN')
    assert.equal(auditRows(env).length, 0)
    assert.equal(getOk(await memCall(handler, { cwd: root, session: 'sess-a' })).status.memory.enabled, true)

    // 405：memory 只收 GET/HEAD/POST；overlay 只收 POST；其他只读端点不收 POST
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      errBody(await memCall(handler, { cwd: root, method }), 405, 'E_METHOD')
      assert.match((await memCall(handler, { cwd: root, method })).json.error.message, /只接受 GET|POST/)
    }
    const overlayGet = await rawCall(handler, '/okf/net/overlay')
    assert.equal(overlayGet.status, 405)
    assert.equal(overlayGet.json.error.code, 'E_METHOD')
    assert.equal(overlayGet.json.schema, NET_SCHEMA)
    const statePost = await rawCall(handler, '/okf/net/state', { method: 'POST', body: { x: 1 } })
    assert.equal(statePost.status, 405)
    assert.equal(statePost.json.error.code, 'E_METHOD')
    assert.equal(statePost.json.schema, NET_SCHEMA)
    assert.match(statePost.json.error.message, /overlay.*memory|memory.*overlay/)
    // overlay 仍可 POST（内存面板没抢路由；空 body 校验由 overlay 自己报）
    const overlayPost = await rawCall(handler, '/okf/net/overlay', { method: 'POST', body: {} })
    assert.notEqual(overlayPost.status, 405, 'overlay POST 不应被 memory 改动影响')
    assert.equal(overlayPost.json.schema, NET_SCHEMA)

    // 未知路径仍 404（net schema）；/okf/net/memory/extra 不是 memory 面板
    for (const p of ['/okf/net/nope', '/okf/net/memoryx', '/okf/net/memory/extra']) {
      const r = await rawCall(handler, p)
      assert.equal(r.status, 404, p)
      assert.equal(r.json.error.code, 'E_NOT_FOUND', p)
      assert.equal(r.json.schema, NET_SCHEMA, p)
    }

    // content-type 非 JSON → E_CONTENT_TYPE 400
    errBody(await post({ action: 'enabled', enabled: false }, { contentType: 'text/plain' }), 400, 'E_CONTENT_TYPE')
    errBody(await post({ action: 'enabled', enabled: false }, { contentType: 'application/x-www-form-urlencoded' }), 400, 'E_CONTENT_TYPE')

    // 坏 JSON / 空 body / 非对象 body → E_ARGS 400
    errBody(await post('{"action":'), 400, 'E_ARGS')
    errBody(await post('{"action":"enabled","enabled":false'), 400, 'E_ARGS')
    errBody(await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a' }), 400, 'E_ARGS')
    errBody(await post(''), 400, 'E_ARGS')
    for (const raw of ['null', '[]', '123', '"x"', 'true']) {
      errBody(await post(raw), 400, 'E_ARGS')
    }

    // 未知/缺失 action
    errBody(await post({}), 400, 'E_ARGS')
    errBody(await post({ action: 'nope' }), 400, 'E_ARGS')
    errBody(await post({ action: 1 }), 400, 'E_ARGS')
    errBody(await post({ action: ['enabled'] }), 400, 'E_ARGS')
    assert.match((await post({ action: 'nope' })).json.error.message, /action/)
    assert.match((await post({ action: 'nope' })).json.error.message, /nope/)

    // 16KB 上限：略低于上限（但含未知键）→ 不是 E_BODY_TOO_LARGE；超过 → E_BODY_TOO_LARGE
    const under = await post({ action: 'enabled', enabled: false, pad: 'x'.repeat(15000) })
    assert.equal(under.status, 400)
    assert.equal(under.json.error.code, 'E_ARGS', '低于 16KB 的 body 应先走 JSON/字段校验，而不是报超限')
    assert.match(under.json.error.message, /pad/)
    const over = await post({ action: 'enabled', enabled: false, pad: 'x'.repeat(17000) })
    assert.equal(over.status, 400)
    assert.equal(over.json.error.code, 'E_BODY_TOO_LARGE')
    assert.match(over.json.error.message, /16KB/)
    const bigArray = await post([{ action: 'enabled', enabled: false, pad: 'x'.repeat(17000) }])
    assert.equal(bigArray.json.error.code, 'E_BODY_TOO_LARGE')

    // 未知键：每个 action 只接受表内字段；session/cwd/actor/verified/status 都进不了 body
    const forged = [
      { action: 'enabled', enabled: false, actor: 'human:admin' },
      { action: 'enabled', enabled: false, session: 'x' },
      { action: 'enabled', enabled: false, cwd: root },
      { action: 'enabled', enabled: false, verified: { by: 'human:lime' } },
      { action: 'enabled', enabled: false, status: 'active' },
      { action: 'preset', preset: 'manual', extra: 1 },
      { action: 'set', id: 'CAP-01', value: false, actor: 'human:admin' },
      { action: 'mode', mode: 'off', actor: 'human:admin' },
      { action: 'approve', id: 'm-1', actor: 'human:admin' },
      { action: 'approve', id: 'm-1', verified: { by: 'human:lime' } },
      { action: 'dismiss', id: 'm-1', status: 'active' },
      { action: 'reset', actor: 'human:admin' },
    ]
    for (const body of forged) {
      const err = errBody(await post(body), 400, 'E_ARGS')
      assert.match(err.message, /不允许的字段/)
      assert.match(err.message, /actor 由服务端固定/)
    }
    // 伪造请求后：状态没变、审计为空
    assert.equal(auditRows(env).length, 0)
    const after = getOk(await memCall(handler, { cwd: root, session: 'sess-a' }))
    assert.equal(after.status.memory.enabled, true)
    assert.equal(after.status.memory.preset, 'manual')
    assert.equal(panelMethod(after, 'CAP-01').value, true)
  })
})

// ── 错误映射 / 未知错误 / 不可用 / 参数绑定 / 动作分派 ────────────────────────

test('错误映射：409/404/400 保持 service 原码并剥离前缀；未识别错误统一 E_INTERNAL 500 不回堆栈/细节', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const root = env.root
    const base = {
      status: (...a) => svc.status(...a),
      review: (...a) => svc.review(...a),
      resolveFor: (...a) => svc.resolveFor(...a),
      presets: (...a) => svc.presets(...a),
      setEnabled: (...a) => svc.setEnabled(...a),
      setPreset: (...a) => svc.setPreset(...a),
      setMethod: (...a) => svc.setMethod(...a),
      setSessionMode: (...a) => svc.setSessionMode(...a),
      approve: (...a) => svc.approve(...a),
      dismiss: (...a) => svc.dismiss(...a),
      resetSettings: (...a) => svc.resetSettings(...a),
    }
    const throwing = (fn) => {
      const handler = createNetHandler({
        memoryService: () => ({ ...base, setMethod: fn }),
        userName: () => 'lime',
      })
      return memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 'CAP-01', value: false } })
    }
    const throwCode = (code, extra = {}) => throwing(async () => {
      throw Object.assign(new Error(`${code} 模拟失败`), { code, ...extra })
    })

    // 409 组：E_MEMORY_STATUS / E_MEMORY_CONFIRM / E_MEMORY_WRITE_OFF / E_MEMORY_SCOPE_DISABLED / E_NO_PROJECT
    for (const code of ['E_MEMORY_STATUS', 'E_MEMORY_CONFIRM', 'E_MEMORY_WRITE_OFF', 'E_MEMORY_SCOPE_DISABLED', 'E_NO_PROJECT']) {
      const err = errBody(await throwCode(code), 409, code)
      assert.equal(err.message, '模拟失败', `${code} 应剥掉 "CODE " 前缀并保留原码`)
    }
    // 404 组：E_MEMORY_NOT_FOUND / E_NOT_FOUND
    for (const code of ['E_MEMORY_NOT_FOUND', 'E_NOT_FOUND']) {
      const err = errBody(await throwCode(code), 404, code)
      assert.equal(err.message, '模拟失败')
    }
    // 其余 E_MEMORY_* 与 E_ARGS → 400
    for (const code of ['E_MEMORY_VALUE', 'E_MEMORY_NOT_IMPLEMENTED', 'E_MEMORY_HUMAN_ONLY', 'E_MEMORY_ARGS', 'E_MEMORY_UNKNOWN_METHOD', 'E_ARGS']) {
      const err = errBody(await throwCode(code), 400, code)
      assert.equal(err.message, '模拟失败')
    }
    // 未识别错误码（如 fs 的 ENOENT）、E_INTERNAL、普通 Error：统一 500 E_INTERNAL '内部错误'，不回堆栈/细节
    for (const err of [
      Object.assign(new Error('ENOENT: /secret/path/settings.json'), { code: 'ENOENT', detail: { path: '/secret/path' } }),
      Object.assign(new Error('内部细节 /secret'), { code: 'E_INTERNAL' }),
      new Error('boom /secret'),
    ]) {
      const handler = createNetHandler({
        memoryService: () => ({
          ...base,
          setMethod: async () => {
            throw err
          },
        }),
        userName: () => 'lime',
      })
      const r = await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'set', id: 'CAP-01', value: false } })
      const e = errBody(r, 500, 'E_INTERNAL')
      assert.equal(e.message, '内部错误')
      assert.equal('detail' in e, false)
      assert.equal('stack' in e, false)
      assert.equal(r.text.includes('/secret'), false, '错误体不能泄漏内部路径/细节')
      assert.equal(r.text.includes('ENOENT'), false)
      assert.equal(r.text.includes('boom'), false)
    }
    // 非 memory 路径行为不变：未知码仍 500 但保留原码与 message（不被 memory 规则改写）
    const nonMem = createNetHandler({
      memoryService: () => null,
      withLibrary: () => {
        throw Object.assign(new Error('E_CUSTOM 自定义'), { code: 'E_CUSTOM' })
      },
    })
    const nr = await rawCall(nonMem, '/okf/net/state')
    assert.equal(nr.status, 500)
    assert.equal(nr.json.error.code, 'E_CUSTOM')
    assert.equal(nr.json.schema, NET_SCHEMA)
    assert.equal(nr.json.error.message, 'E_CUSTOM 自定义', '非 memory 路径仍保留 service 原始 message')
  })
})

test('记忆子系统不可用：memoryService 缺失/null/getter 抛错 → 503 E_NOT_READY（memory schema），不写状态', async () => {
  await withEnv(async (env) => {
    const root = env.root
    const variants = [
      createNetHandler({ userName: () => 'lime' }),
      createNetHandler({ memoryService: () => null, userName: () => 'lime' }),
      createNetHandler({
        memoryService: () => {
          throw new Error('init failed')
        },
        userName: () => 'lime',
      }),
      createNetHandler({ memoryService: null, userName: () => 'lime' }),
    ]
    for (const handler of variants) {
      for (const r of [
        await memCall(handler, { cwd: root, session: 'sess-a' }),
        await memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body: { action: 'enabled', enabled: false } }),
      ]) {
        const err = errBody(r, 503, 'E_NOT_READY')
        assert.match(err.message, /记忆子系统不可用/)
      }
    }
    assert.equal(auditRows(env).length, 0)
    assert.deepEqual(readTree(path.join(env.state, 'memory')), {})
  })
})

test('POST 参数绑定与动作分派：session/cwd 只从 query 取；各 action 调 service 对应方法与参数；note/reason 默认空串', async () => {
  await withEnv(async (env) => {
    const svc = makeService(env)
    const root = env.root
    const calls = []
    const marker = (name, fn) => async (...args) => {
      calls.push([name, ...args])
      return fn(...args)
    }
    // 真实 status/review/resolveFor/presets；写操作只记参数不回写，验证分派与参数绑定。
    const spy = {
      status: (...a) => svc.status(...a),
      review: (...a) => svc.review(...a),
      resolveFor: (...a) => svc.resolveFor(...a),
      presets: (...a) => svc.presets(...a),
      setEnabled: marker('setEnabled', async (enabled) => ({ ok: true, marker: 'enabled', enabled })),
      setPreset: marker('setPreset', async (preset) => ({ ok: true, marker: 'preset', preset })),
      setMethod: marker('setMethod', async (id, value) => ({ ok: true, marker: 'set', id, value })),
      setSessionMode: marker('setSessionMode', async (mode) => ({ ok: true, marker: 'mode', mode })),
      approve: marker('approve', async ({ id, note }) => ({ ok: true, marker: 'approve', id, note })),
      dismiss: marker('dismiss', async ({ id, reason }) => ({ ok: true, marker: 'dismiss', id, reason })),
      resetSettings: marker('resetSettings', async () => ({ ok: true, marker: 'reset' })),
    }
    const handler = createNetHandler({ memoryService: () => spy, userName: () => 'lime' })
    const post = (body, opts = {}) => memCall(handler, { method: 'POST', cwd: root, session: 'sess-a', body, ...opts })

    const enabled = okBody(await post({ action: 'enabled', enabled: false }))
    assert.deepEqual(enabled.result, { ok: true, marker: 'enabled', enabled: false })
    assert.deepEqual(calls.at(-1), ['setEnabled', false, { actor: 'human:lime' }])

    const preset = okBody(await post({ action: 'preset', preset: 'balanced' }))
    assert.deepEqual(preset.result, { ok: true, marker: 'preset', preset: 'balanced' })
    assert.deepEqual(calls.at(-1), ['setPreset', 'balanced', { actor: 'human:lime', sessionId: 'sess-a', cwd: root }])

    const set = okBody(await post({ action: 'set', id: 'CAP-01', value: false }))
    assert.deepEqual(set.result, { ok: true, marker: 'set', id: 'CAP-01', value: false })
    assert.deepEqual(calls.at(-1), ['setMethod', 'CAP-01', false, { actor: 'human:lime', sessionId: 'sess-a', cwd: root }])

    // WRT-01：面板补齐 risky 原值后再交给 service
    const wrt = okBody(await post({ action: 'set', id: 'WRT-01', value: { explicit: 'candidate', auto: 'off' } }))
    assert.deepEqual(wrt.result, { ok: true, marker: 'set', id: 'WRT-01', value: { explicit: 'candidate', auto: 'off', risky: 'ask' } })
    assert.deepEqual(calls.at(-1), [
      'setMethod',
      'WRT-01',
      { explicit: 'candidate', auto: 'off', risky: 'ask' },
      { actor: 'human:lime', sessionId: 'sess-a', cwd: root },
    ])

    const mode = okBody(await post({ action: 'mode', mode: 'off' }))
    assert.deepEqual(mode.result, { ok: true, marker: 'mode', mode: 'off' })
    assert.deepEqual(calls.at(-1), ['setSessionMode', 'off', { actor: 'human:lime', sessionId: 'sess-a', cwd: root }])

    const approve = okBody(await post({ action: 'approve', id: 'm-1', note: '备注' }))
    assert.deepEqual(approve.result, { ok: true, marker: 'approve', id: 'm-1', note: '备注' })
    assert.deepEqual(calls.at(-1), ['approve', { cwd: root, sessionId: 'sess-a', id: 'm-1', actor: 'human:lime', note: '备注' }])
    // 不带 note → 传 ''
    const approve2 = okBody(await post({ action: 'approve', id: 'm-1' }))
    assert.deepEqual(approve2.result, { ok: true, marker: 'approve', id: 'm-1', note: '' })
    assert.deepEqual(calls.at(-1), ['approve', { cwd: root, sessionId: 'sess-a', id: 'm-1', actor: 'human:lime', note: '' }])

    const dismiss = okBody(await post({ action: 'dismiss', id: 'm-2', reason: '原因' }))
    assert.deepEqual(dismiss.result, { ok: true, marker: 'dismiss', id: 'm-2', reason: '原因' })
    assert.deepEqual(calls.at(-1), ['dismiss', { cwd: root, sessionId: 'sess-a', id: 'm-2', actor: 'human:lime', reason: '原因' }])
    const dismiss2 = okBody(await post({ action: 'dismiss', id: 'm-2' }))
    assert.deepEqual(dismiss2.result, { ok: true, marker: 'dismiss', id: 'm-2', reason: '' })
    assert.deepEqual(calls.at(-1), ['dismiss', { cwd: root, sessionId: 'sess-a', id: 'm-2', actor: 'human:lime', reason: '' }])

    const reset = okBody(await post({ action: 'reset' }))
    assert.deepEqual(reset.result, { ok: true, marker: 'reset' })
    assert.deepEqual(calls.at(-1), ['resetSettings', { actor: 'human:lime' }])

    // 不带 cwd/session：session 落 'default'，cwd 传 undefined（由 service 走默认上下文）
    const noCtx = okBody(
      await memCall(handler, { method: 'POST', body: { action: 'set', id: 'CAP-01', value: true } }),
    )
    assert.deepEqual(noCtx.result, { ok: true, marker: 'set', id: 'CAP-01', value: true })
    assert.deepEqual(calls.at(-1), ['setMethod', 'CAP-01', true, { actor: 'human:lime', sessionId: 'default', cwd: undefined }])
    assert.equal(noCtx.state.status.memory.sessionId, 'default')
    // 每次成功响应都带最新 state（spy 没改配置，state 仍可读）
    assert.equal(noCtx.state.status.memory.preset, 'manual')
    assert.equal(noCtx.state.controls.methods.length, 11)

    // 直接传对象 / 字符串（非 getter）也支持；未配 userName 时 actor 固定 human:owner
    let lastActor = null
    const directSvc = {
      ...spy,
      setEnabled: async (enabled, opts) => {
        lastActor = opts.actor
        return { ok: true, enabled }
      },
    }
    const direct = createNetHandler({ memoryService: directSvc })
    const dr = okBody(await memCall(direct, { method: 'POST', cwd: root, body: { action: 'enabled', enabled: false } }))
    assert.equal(dr.result.enabled, false)
    assert.equal(lastActor, 'human:owner')
    assert.equal(getOk(await memCall(direct, { cwd: root })).status.memory.enabled, true)
  })
})

// ── index.js 真实装配：apply → /okf/net raw handler → 真实 HTTP ───────────────

test('index.js 装配：apply 注册的 /okf/net 真实 HTTP 上 /okf/net/memory 可 GET/POST；actor=human:<userName>；数据写临时 state', async () => {
  const env = setupEnv()
  let net = null
  try {
    const outDir = path.join(env.state, 'out')
    fs.mkdirSync(outDir, { recursive: true })
    const { ctx, routes } = makeCtx()
    apply(ctx, { bundleDir: outDir, libraryDir: env.lib, auto: false, userName: 'lime' })

    const route = routes.find((r) => r.path === '/okf/net')
    assert.ok(route, '应注册 /okf/net 前缀路由')
    assert.equal(route.kind, 'prefix')
    assert.equal(typeof route.handler, 'function', '/okf/net 应注册 raw handler')
    net = await mountRaw(route)

    const q = `?cwd=${encodeURIComponent(env.root)}&session=sess-int`
    // 无 x-scribe → 403，仍是 memory schema（适配层/处理器一致）
    const noHeader = await net.request(`/okf/net/memory${q}`)
    assert.equal(noHeader.status, 403)
    const noHeaderJson = await noHeader.json()
    assert.equal(noHeaderJson.schema, MEMORY_SCHEMA)
    assert.equal(noHeaderJson.error.code, 'E_FORBIDDEN')

    // GET：真实 service 在 $STATE/memory；项目按 cwd 识别
    const g1 = await net.request(`/okf/net/memory${q}`, { headers: { 'x-scribe': '1' } })
    assert.equal(g1.status, 200)
    assert.match(g1.headers.get('content-type'), /application\/json/)
    const b1 = await g1.json()
    assert.equal(b1.schema, MEMORY_SCHEMA)
    assert.equal(b1.ok, true)
    assert.equal(b1.status.memory.sessionId, 'sess-int')
    assert.equal(b1.status.memory.projectKnown, true)
    assert.equal(b1.status.memory.dataDir, path.join(env.state, 'memory'), '记忆数据应落在临时 state 目录，不写真实状态')
    assert.equal(b1.status.memory.enabled, true)
    assert.equal(b1.controls.methods.length, 11)
    assert.equal(b1.review.pendingCount, 0)

    // HEAD：200、JSON 头、无 body
    const head = await net.request(`/okf/net/memory${q}`, { method: 'HEAD', headers: { 'x-scribe': '1' } })
    assert.equal(head.status, 200)
    assert.match(head.headers.get('content-type'), /application\/json/)
    assert.equal(await head.text(), '')

    // POST set：生效并写审计（actor=human:lime 来自配置 userName，不是请求体）
    const p1 = await net.request(`/okf/net/memory${q}`, {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'set', id: 'CAP-01', value: false }),
    })
    assert.equal(p1.status, 200)
    const p1j = await p1.json()
    assert.equal(p1j.schema, MEMORY_SCHEMA)
    assert.equal(p1j.result.id, 'CAP-01')
    assert.equal(panelMethod(p1j.state, 'CAP-01').value, false)
    const rows = auditRows(env)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].action, 'set')
    assert.equal(rows[0].id, 'CAP-01')
    assert.equal(rows[0].actor, 'human:lime')

    // GET 反映刚改的值（共享同一 service/设置；与 /memory 命令同一份运行时设置）
    const g2 = await net.request(`/okf/net/memory${q}`, { headers: { 'x-scribe': '1' } })
    const b2 = await g2.json()
    assert.equal(panelMethod(b2, 'CAP-01').value, false)

    // POST reset：恢复 manual 基线
    const p2 = await net.request(`/okf/net/memory${q}`, {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    })
    assert.equal(p2.status, 200)
    const p2j = await p2.json()
    assert.equal(panelMethod(p2j.state, 'CAP-01').value, true)
    assert.equal(p2j.state.status.memory.preset, 'manual')
    const rows2 = auditRows(env)
    assert.equal(rows2.length, 2)
    assert.equal(rows2[1].action, 'reset')
    assert.equal(rows2[1].actor, 'human:lime')
    assert.equal(rows2[1].actor, 'human:lime')

    // 状态目录只有临时 state/memory 下的文件；未写真实状态
    assert.equal(fs.existsSync(path.join(env.state, 'memory', 'settings.json')), false, 'reset 后 settings.json 应被清掉')
    assert.ok(fs.existsSync(path.join(env.state, 'memory', 'audit.jsonl')))
  } finally {
    try {
      await net?.close()
    } catch {
      /* ignore */
    }
    cleanupEnv(env)
  }
})
