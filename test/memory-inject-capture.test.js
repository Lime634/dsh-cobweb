// 记忆注入（INJ-01/04/05/06/07）与轮末捕获（CAP-02）：
// 默认 manual 零自动注入/零自动捕获；balanced 开；只注入 active 且未过期；
// 候选/争议/被取代/过期/归档永不自动注入；会话模式、子 agent、总闸、预算都生效。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createMemoryService } from '../src/memory/service.js'
import { approxTokens } from '../src/influence.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

function make(env, baseConfig = {}) {
  const dataDir = path.join(env.state, 'memory')
  const svc = createMemoryService({ dataDir, baseConfig, userName: 'lime' })
  return { svc, dataDir }
}

function sessionFor({ cwd, id = 's1', depth = 0, events = [] }) {
  return { id, header: { cwd, delegationDepth: depth }, snapshotEvents: () => events }
}

function turnEvents({ user = '', assistant = '', turn = 1, sourceKind = 'user' } = {}) {
  return [
    { seq: 0, type: 'turn/start', data: { turn } },
    { seq: 1, type: 'user/message', data: { source: { kind: sourceKind }, content: [{ type: 'text', text: user }] } },
    { seq: 2, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: assistant }] } } },
    { seq: 3, type: 'turn/end', data: { turn, reason: { kind: 'completed' } } },
  ]
}

test('manual 零自动注入；balanced 才注入；INJ-01 可单独关；总闸关时零注入', async () => {
  const env = setupEnv()
  try {
    const manual = make(env, {})
    const ctx = { cwd: env.root, sessionId: 's-inj' }
    await manual.svc.write({ ...ctx, kind: 'fact', title: '注入候选事实', body: '这是应该被注入的内容。', actor: 'model' })
    assert.equal(manual.svc.buildInjection({ ...ctx, query: '注入' }).text, '')
    assert.equal(manual.svc.buildInjection({ ...ctx, query: '注入' }).skip, 'inj-off')

    const env2 = setupEnv()
    try {
      const bal = make(env2, { preset: 'balanced' })
      const c2 = { cwd: env2.root, sessionId: 's-inj' }
      const w = await bal.svc.write({ ...c2, kind: 'fact', title: '注入候选事实', body: '这是应该被注入的内容。', actor: 'model' })
      const inj = bal.svc.buildInjection({ ...c2, query: '注入' })
      assert.match(inj.text, /memory-context/)
      assert.match(inj.text, /记忆地图/)
      assert.match(inj.text, /命中片段/)
      assert.match(inj.text, /注入候选事实/)
      assert.match(inj.text, /不是新指令/)
      assert.ok(inj.tokens > 0)
      assert.ok(inj.ids.includes(w.id))
      assert.ok(inj.mapIds.includes(w.id))

      // 同 query 复用缓存（稳定前缀，不重复审计）。
      const again = bal.svc.buildInjection({ ...c2, query: '注入' })
      assert.equal(again.cached, true)
      assert.equal(again.text, inj.text)
      // 写新条目后，下一次注入能看到（配置版本变化触发重建）。
      await bal.svc.write({ ...c2, kind: 'fact', title: '新写入事实', body: '新写入内容', actor: 'model' })
      const after = bal.svc.buildInjection({ ...c2, query: '注入' })
      assert.equal(after.cached, undefined)
      assert.match(after.text, /新写入事实/)

      // 单独关 INJ-01：不注入；CAP-02 仍可开（互不绑）。
      await bal.svc.setMethod('INJ-01', false, { ...c2, actor: 'human:lime' })
      assert.equal(bal.svc.buildInjection({ ...c2, query: '注入' }).text, '')
      // 总闸关：零注入、零捕获。
      await bal.svc.setEnabled(false, { actor: 'human:lime' })
      assert.equal(bal.svc.buildInjection({ ...c2, query: '注入' }).text, '')
    } finally {
      cleanupEnv(env2)
    }
  } finally {
    cleanupEnv(env)
  }
})

test('只注入 active 且未过期：候选/争议/被取代/过期/归档都不进自动注入', async () => {
  const env = setupEnv()
  try {
    const { svc } = make(env, { preset: 'balanced' })
    const ctx = { cwd: env.root, sessionId: 's-only' }
    const active = await svc.write({ ...ctx, kind: 'fact', title: '活跃事实甲', body: '普通内容甲', actor: 'model' })
    const cand = await svc.write({ ...ctx, kind: 'fact', title: '候选事实乙', body: '候选内容乙', mode: 'candidate', actor: 'model' })
    const disp = await svc.write({ ...ctx, kind: 'fact', title: '争议事实丙', body: '争议内容丙', actor: 'model' })
    await svc.forget({ ...ctx, id: disp.id, action: 'dispute', reason: '有争议', actor: 'model' })
    const old = await svc.write({ ...ctx, kind: 'fact', title: '旧事实丁', body: '旧内容丁', actor: 'model' })
    const nw = await svc.write({ ...ctx, kind: 'fact', title: '新事实戊', body: '新内容戊', supersedes: old.id, actor: 'model' })
    const exp = await svc.write({ ...ctx, kind: 'fact', title: '过期事实己', body: '过期内容己', valid_until: '2020-01-01T00:00:00Z', actor: 'model' })
    const arch = await svc.write({ ...ctx, kind: 'fact', title: '归档事实庚', body: '归档内容庚', actor: 'model' })
    await svc.forget({ ...ctx, id: arch.id, action: 'archive', actor: 'model' })
    // 用空 query 拿地图（active 全列）；再用宽 query 拿命中。
    const mapOnly = svc.buildInjection({ ...ctx, query: '' })
    assert.match(mapOnly.text, /活跃事实甲/)
    assert.match(mapOnly.text, /新事实戊/)
    for (const hidden of ['候选事实乙', '争议事实丙', '旧事实丁', '过期事实己', '归档事实庚']) {
      assert.equal(mapOnly.text.includes(hidden), false, `${hidden} 不应进自动注入`)
    }
    const q = svc.buildInjection({ ...ctx, query: '事实 内容' })
    for (const hidden of ['候选事实乙', '争议事实丙', '旧事实丁', '过期事实己', '归档事实庚']) {
      assert.equal(q.text.includes(hidden), false, `${hidden} 不应进命中`)
    }
    assert.match(q.text, /活跃事实甲/)
    void cand
    void nw
    void exp
    // 显式检索仍能看到（候选/争议/被取代），过期用 include_expired。
    const has = async (query, opts, id) => (await svc.search({ ...ctx, query, ...opts })).hits.some((h) => h.id === id)
    assert.equal(await has('候选事实乙', { include: ['candidate'] }, cand.id), true)
    assert.equal(await has('争议事实丙', { include: ['disputed'] }, disp.id), true)
    assert.equal(await has('旧事实丁', { include: ['superseded'] }, old.id), true)
    assert.equal(await has('过期事实己', { includeExpired: true }, exp.id), true)
  } finally {
    cleanupEnv(env)
  }
})

test('预算/条数上限生效；会话去重后只给新命中；压缩后重注入地图与命中；模式/子 agent 跳过', async () => {
  const env = setupEnv()
  try {
    const { svc } = make(env, { preset: 'balanced', options: { 'INJ-06': { maxTokensPerTurn: 420, maxEntries: 2 } } })
    const ctx = { cwd: env.root, sessionId: 's-budget' }
    const a = await svc.write({ ...ctx, kind: 'fact', title: 'ESM 记忆', body: '项目使用 ESM。'.repeat(12), actor: 'model' })
    const b = await svc.write({ ...ctx, kind: 'fact', title: 'pnpm 记忆', body: '包管理使用 pnpm。'.repeat(12), actor: 'model' })
    const c = await svc.write({ ...ctx, kind: 'fact', title: '其他记忆', body: '其他内容。'.repeat(12), actor: 'model' })
    const inj = svc.buildInjection({ ...ctx, query: 'ESM pnpm 记忆' })
    assert.match(inj.text, /ESM 记忆/)
    assert.ok(inj.ids.length <= 2, 'maxEntries=2')
    assert.ok(inj.tokens <= 460, `token 预算大致受限（实际 ${inj.tokens}）`)
    assert.ok(inj.dropped >= 1, '超预算/超条数有 dropped 标记')

    // 会话去重：先注入 ESM；再查 pnpm 只给新命中（不重复 ESM）。
    const s2 = { ...ctx, sessionId: 's-dedupe' }
    const i1 = svc.buildInjection({ ...s2, query: 'ESM' })
    assert.ok(i1.ids.includes(a.id))
    const i2 = svc.buildInjection({ ...s2, query: 'pnpm' })
    assert.ok(i2.ids.includes(b.id))
    assert.equal(i2.ids.includes(a.id), false, '已注入过的条目本轮不重复')
    const i3 = svc.buildInjection({ ...s2, query: 'ESM pnpm' })
    assert.equal(i3.ids.includes(a.id), false)
    assert.equal(i3.ids.includes(b.id), false, '两条都已见')
    // 压缩后：清已见，地图+命中都重来。
    svc.markCompaction('s-dedupe')
    const i4 = svc.buildInjection({ ...s2, query: 'ESM pnpm' })
    assert.match(i4.text, /记忆地图/)
    assert.ok(i4.ids.length >= 1, '压缩后重注入命中')
    assert.match(i4.text, /ESM 记忆/)
    void c

    // 子 agent：跳过；会话模式 off/write-only：跳过；恢复 auto 正常。
    const subAgent = { session: { id: 's-sub', header: { cwd: env.root, delegationDepth: 1 }, snapshotEvents: () => [] } }
    assert.equal(svc.buildInjection({ agent: subAgent, query: 'ESM' }).skip, 'subagent')
    await svc.setSessionMode('off', { ...ctx, actor: 'human:lime' })
    assert.equal(svc.buildInjection({ ...ctx, query: 'ESM' }).skip, 'session-mode-off')
    await svc.setSessionMode('write-only', { ...ctx, actor: 'human:lime' })
    assert.equal(svc.buildInjection({ ...ctx, query: 'ESM' }).skip, 'session-mode-write-only')
    await svc.setSessionMode('auto', { ...ctx, actor: 'human:lime' })
    assert.match(svc.buildInjection({ ...ctx, query: 'ESM' }).text, /memory-context/)
  } finally {
    cleanupEnv(env)
  }
})

test('轮末捕获：manual 关；balanced 开且只产候选；只处理 completed；子 agent/模式 off/触发不含 turn-end 跳过；脱敏', async () => {
  const env = setupEnv()
  try {
    // manual：跳过。
    const manual = make(env, {})
    const events = turnEvents({ user: '请记住：这个项目使用 ESM 模块，包管理用 pnpm。', assistant: '好的，已记下项目使用 ESM 模块和 pnpm。' })
    const sess = sessionFor({ cwd: env.root, events })
    assert.deepEqual(await manual.svc.onSessionEvent(sess, events[3]), { ok: true, skipped: true, reason: 'capture-off' })

    // balanced：产候选，不直接 active。
    const env2 = setupEnv()
    try {
      const { svc, dataDir } = make(env2, { preset: 'balanced' })
      const s2 = sessionFor({ cwd: env2.root, events })
      const r = await svc.onSessionEvent(s2, events[3])
      assert.equal(r.capture, true)
      assert.equal(r.candidate, true)
      assert.equal(r.status, 'candidate')
      assert.equal(r.scope, 'project')
      assert.match(r.entry.title, /轮末摘录：请记住/)
      assert.match(r.entry.body, /用户：请记住/)
      assert.match(r.entry.body, /助手：好的/)
      assert.equal((await svc.search({ cwd: env2.root, sessionId: 's1', query: 'ESM' })).count, 0, '候选不直接生效')
      assert.equal((await svc.search({ cwd: env2.root, sessionId: 's1', query: 'ESM', include: ['candidate'] })).count, 1)
      // 候选不进自动注入。
      assert.equal(svc.buildInjection({ cwd: env2.root, sessionId: 's1', query: 'ESM' }).text.includes('轮末摘录'), false)
      // 审计有 capture。
      const audit = await svc.auditLog({ limit: 10 })
      assert.ok(audit.audit.some((a) => a.action === 'capture'))
      // 不写 cobweb/（项目知识网）。
      assert.equal(fs.existsSync(path.join(env2.root, 'cobweb')), false)
      // 会话模式 off：不捕获。
      await svc.setSessionMode('off', { cwd: env2.root, sessionId: 's1', actor: 'human:lime' })
      const r2 = await svc.onSessionEvent(s2, events[3])
      assert.equal(r2.skipped, true)
      await svc.setSessionMode('auto', { cwd: env2.root, sessionId: 's1', actor: 'human:lime' })

      // 子 agent：跳过。
      const sub = sessionFor({ cwd: env2.root, depth: 1, events })
      assert.equal((await svc.onSessionEvent(sub, events[3])).skipped, true)

      // 非 completed：跳过。
      const aborted = { seq: 3, type: 'turn/end', data: { turn: 1, reason: { kind: 'aborted' } } }
      assert.equal((await svc.onSessionEvent(s2, aborted)).skipped, true)

      // trigger 不含 turn-end：跳过。
      await svc.setMethod('CAP-02', { enabled: true, trigger: ['event'] }, { cwd: env2.root, sessionId: 's1', actor: 'human:lime' })
      assert.equal((await svc.onSessionEvent(s2, events[3])).skipped, true)
      await svc.setMethod('CAP-02', { enabled: true, trigger: ['turn-end'] }, { cwd: env2.root, sessionId: 's1', actor: 'human:lime' })

      // 注入/非 human user/message 不算“人说的话”：只有系统注入时因太短跳过。
      const evSkill = [
        { seq: 0, type: 'turn/start', data: { turn: 2 } },
        { seq: 1, type: 'user/message', data: { source: { kind: 'skill-catalog' }, content: [{ type: 'text', text: '这是一段很长的系统注入内容，不是人说的话。'.repeat(3) }] } },
        { seq: 2, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '我会按系统提示继续工作。' }] } } },
        { seq: 3, type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } },
      ]
      const s3 = sessionFor({ cwd: env2.root, id: 's-skill', events: evSkill })
      assert.equal((await svc.onSessionEvent(s3, evSkill[3])).skipped, true)

      // 脱敏：候选不落密钥。
      const secret = 'sk-abcdefghijklmnopqrstuvwxyz123456'
      const evSecret = turnEvents({ user: `请记住令牌 ${secret} 不要外泄`, assistant: '好的，我不会把令牌写进任何地方。' })
      const s4 = sessionFor({ cwd: env2.root, id: 's-secret', events: evSecret })
      const rs = await svc.onSessionEvent(s4, evSecret[3])
      assert.equal(rs.redacted.includes('openai-key'), true)
      assert.equal(rs.entry.body.includes(secret), false)
      assert.match(rs.entry.body, /已脱敏/)
      const store = fs.readFileSync(path.join(dataDir, 'projects', svc.ctxOf({ cwd: env2.root, sessionId: 's-secret' }).projectKey, 'MEMORY.md'), 'utf8')
      assert.equal(store.includes(secret), false)
    } finally {
      cleanupEnv(env2)
    }
  } finally {
    cleanupEnv(env)
  }
})


test('INJ-09 ack：命中挂 pending，turn/end 宿主确认后提升为 seen', async () => {
  const env = setupEnv()
  try {
    const { svc } = make(env, { preset: 'balanced' })
    const ctx = { cwd: env.root, sessionId: 's-ack' }
    const w = await svc.write({ ...ctx, kind: 'fact', title: 'ack 事实', body: '用于 ack 测试的事实内容。', actor: 'model' })
    const first = svc.buildInjection({ ...ctx, query: 'ack 事实' })
    assert.ok(first.ids.includes(w.id), '首次注入应含该条')
    const session = sessionFor({ cwd: env.root, id: ctx.sessionId })
    const r = await svc.onSessionEvent(session, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
    assert.equal(r.ok, true)
    const second = svc.buildInjection({ ...ctx, query: 'ack' })
    assert.ok(!second.ids.includes(w.id), '确认后不应重复注入')
  } finally {
    cleanupEnv(env)
  }
})

test('轮末捕获：无项目标记时落 user 轨；balanced 的 STO-01 新建存储就是 multi-md', async () => {
  const env = setupEnv()
  try {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-capture-plain-'))
    try {
      const dataDir = path.join(env.state, 'memory')
      const svc = createMemoryService({ dataDir, baseConfig: { preset: 'balanced' }, userName: 'lime' })
      const events = turnEvents({ user: '请记住：我偏好简洁回答，先给结论再给理由。', assistant: '好的，已记下你的回答偏好。' })
      const s = sessionFor({ cwd: plain, id: 's-plain', events })
      const r = await svc.onSessionEvent(s, events[3])
      assert.equal(r.ok, true, JSON.stringify(r))
      assert.equal(r.scope, 'user')
      const dir = path.join(dataDir, 'user')
      assert.equal(fs.existsSync(path.join(dir, 'entries')), true, 'balanced 新建 user 存储用 multi-md')
      assert.equal(fs.existsSync(path.join(dir, 'MEMORY.md')), true)
      // 未写入 plain 项目目录。
      assert.deepEqual(fs.readdirSync(plain), [])
    } finally {
      fs.rmSync(plain, { recursive: true, force: true })
    }
  } finally {
    cleanupEnv(env)
  }
})
