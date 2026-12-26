// 开关“真的接线”测试：只有 WIRED 方法可 /memory set；CAP-01/STO-02/INJ-01 trigger/INJ-04/
// INJ-05 形态/INJ-08 工具拉取真改变运行；未接线项拒绝且预设差异进 pending:unwired；
// 审计/备份/trash 的 reason/label 也脱敏。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { apply } from '../index.js'
import { createMemoryService } from '../src/memory/service.js'
import { createMemoryCommand } from '../src/memory/command.js'
import { createMemoryTools } from '../src/memory/tools.js'
import { WIRED_METHODS } from '../src/memory/implemented.js'
import { resolveMemoryConfig } from '../src/memory/config.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

const agentFor = (root, id = 'sess-wire2') => ({ session: { id, header: { cwd: root, delegationDepth: 0 }, snapshotEvents: () => [] } })

function local(env, baseConfig = {}) {
  const dataDir = path.join(env.state, 'memory')
  const svc = createMemoryService({ dataDir, baseConfig, userName: 'lime' })
  const cmd = createMemoryCommand({ service: svc, userName: 'lime' })
  const agent = agentFor(env.root)
  const run = (raw) => cmd.handler({ agent, rawInput: raw })
  return { svc, cmd, run, agent, dataDir, ctx: { cwd: env.root, sessionId: 'sess-wire2' } }
}

function fakeCtx() {
  const tools = new Map()
  const cmds = []
  const sections = []
  const listeners = new Map()
  const ctx = {
    tools: { register: (t) => { tools.set(t.name, t); return () => tools.delete(t.name) } },
    effect: (fn) => fn(),
    commands: { register: (d) => { cmds.push(d); return () => {} } },
    systemPrompt: { section: (d) => { sections.push(d); return () => {} } },
    llm: { async *stream() { yield { type: 'finish', reason: { kind: 'stop' } } } },
    on: (name, fn) => { const set = listeners.get(name) ?? new Set(); set.add(fn); listeners.set(name, set); return () => set.delete(fn) },
  }
  return { ctx, tools, cmds, count: (n) => listeners.get(n)?.size ?? 0 }
}

test('只有 WIRED 方法能 /memory set；未接线/接口/不变量/design 明确拒绝', async () => {
  const env = setupEnv()
  try {
    const { run, svc } = local(env)
    // WIRED 集合：11 项；每项都可以 set（用 baseline 值或合法值，验证不报“未接线”）。
    assert.deepEqual(WIRED_METHODS.sort(), ['CAP-01', 'CAP-02', 'INJ-01', 'INJ-04', 'INJ-05', 'INJ-06', 'INJ-08', 'LIF-01', 'STO-01', 'STO-02', 'WRT-01'].sort())
    for (const [id, value] of [
      ['STO-01', 'single-md'],
      ['STO-02', '["session","project","user"]'],
      ['INJ-05', 'map+snippet'],
      ['INJ-06', '{"maxTokensPerTurn":700,"maxEntries":5}'],
      ['LIF-01', '{"enabled":false,"halfLifeDays":30,"floor":0.5}'],
      ['WRT-01', '{"explicit":"direct","auto":"candidate","risky":"ask"}'],
    ]) {
      const r = await run(`set ${id} '${value}'`)
      assert.equal(r.kind, 'success', `${id}: ${r.text}`)
    }
    // 未接线（行为存在但开关不读）：拒绝，不保存成假开关。
    for (const id of ['LIF-04', 'LIF-06', 'OBS-01', 'IMP-03', 'PRJ-01', 'DEC-01', 'RET-04', 'RET-07', 'INJ-02', 'LIF-02', 'LIF-07', 'WRT-07', 'STO-08', 'STO-04', 'CTL-03', 'INJ-10', 'CAP-05']) {
      const r = await run(`set ${id} off`)
      assert.equal(r.kind, 'error', `${id} 应拒绝：${r.text}`)
      assert.match(r.text, /未接线|未实现|E_MEMORY_NOT_IMPLEMENTED/, `${id}: ${r.text}`)
      assert.equal(svc.resolveFor('sess-wire2').methods[id]?.pending ?? null, null, `${id} 不应被 set 写入`)
    }
    // design / I / X 各自的错误。
    assert.match((await run('set LIF-05 off')).text, /首期未实现|E_MEMORY_NOT_IMPLEMENTED/)
    assert.match((await run('set LIF-09 on')).text, /首期未实现|E_MEMORY_NOT_IMPLEMENTED/)
    assert.match((await run('set KNW-01 off')).text, /E_MEMORY_INVARIANT/)
    assert.match((await run('set WRT-06 off')).text, /E_MEMORY_INVARIANT/)
    assert.match((await run('set CTL-04 off')).text, /E_MEMORY_INTERFACE/)
    assert.match((await run('set CTL-01 off')).text, /\/memory tools|E_MEMORY_INTERFACE/)
    // INJ-06 首期上限：超出 60–2000 / 1–20 直接拒绝，不出现“显示 5000 实际 2000”。
    assert.match((await run('set INJ-06 \'{"maxTokensPerTurn":5000,"maxEntries":50}\'')).text, /60–2000|1–20|E_MEMORY_VALUE/)
    assert.equal((await run('set INJ-06 \'{"maxTokensPerTurn":5000,"maxEntries":50}\'')).kind, 'error')
    // 配置里覆盖未接线项也启动拒绝（不静默忽略）。
    assert.throws(() => resolveMemoryConfig({ base: { methods: { 'LIF-04': false } }, runtime: null }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    assert.throws(() => resolveMemoryConfig({ base: { options: { 'RET-04': { decay: true } } }, runtime: null }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    // 不在 WIRED 的 implemented 项（如 OBS-01）不因“行为存在”而变成可拨。
    assert.equal(WIRED_METHODS.includes('OBS-01'), false)
  } finally {
    cleanupEnv(env)
  }
})

test('预设差异：未接线项改值进 pending:unwired，不静默当已生效；manual 只有 design 基线项', () => {
  const base = { base: {}, runtime: null }
  const manual = resolveMemoryConfig(base)
  assert.equal(manual.pending.every((p) => p.reason === 'design'), true)
  assert.equal(manual.pending.some((p) => p.id === 'LIF-04' || p.id === 'OBS-01'), false, '基线恒开的未接线项不逐个 pending')
  const balanced = resolveMemoryConfig({ base: {}, runtime: { preset: 'balanced' } })
  for (const id of ['RET-04', 'INJ-02', 'LIF-02', 'LIF-07']) {
    const p = balanced.pending.find((x) => x.id === id)
    assert.ok(p, `balanced 应列出 ${id} 未生效`)
    assert.equal(p.reason, 'unwired')
  }
  // 未接线项被预设改成不同值，但状态里明确 pending；不是假开。
  assert.equal(balanced.methods['RET-04'].pending, 'unwired')
  // wired 的 balanced delta 不 pending（STO-01/INJ-01/INJ-05/INJ-06/LIF-01/CAP-02 等）。
  for (const id of ['STO-01', 'INJ-01', 'INJ-05', 'INJ-06', 'LIF-01', 'CAP-02']) {
    assert.equal(balanced.pending.some((x) => x.id === id), false, `${id} 不应 pending`)
  }
  const okf = resolveMemoryConfig({ base: {}, runtime: { preset: 'okf' } })
  assert.ok(okf.pending.some((x) => x.id === 'STO-01' && x.reason === 'value'))
  assert.ok(okf.pending.some((x) => x.id === 'STO-02' && x.reason === 'value'))
  const full = resolveMemoryConfig({ base: {}, runtime: { preset: 'full' } })
  assert.ok(full.pending.some((x) => x.id === 'INJ-05' && x.reason === 'value'))
})

test('CAP-01：关显式写入后 write 拒绝；自动捕获（CAP-02 开）仍可产候选；打开恢复', async () => {
  const env = setupEnv()
  try {
    const { svc, run, ctx } = local(env, { preset: 'balanced' })
    assert.equal((await svc.write({ ...ctx, kind: 'fact', title: '可写', body: 'x', actor: 'model' })).ok, true)
    await run('set CAP-01 off')
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: '不可写', body: 'x', actor: 'model' }), (e) => e.code === 'E_MEMORY_WRITE_OFF')
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: '候选也拒', body: 'x', mode: 'candidate', actor: 'model' }), (e) => e.code === 'E_MEMORY_WRITE_OFF')
    // 自动捕获不依赖 CAP-01（用 auto）；只产候选。
    const auto = await svc.write({ ...ctx, kind: 'note', title: '自动摘录测试', body: '用户：自动捕获正文。\n\n助手：已记下。', scope: 'project', mode: 'candidate', actor: 'capture', auto: true })
    assert.equal(auto.candidate, true)
    assert.equal(auto.status, 'candidate')
    await run('set CAP-01 on')
    assert.equal((await svc.write({ ...ctx, kind: 'fact', title: '恢复可写', body: 'x', actor: 'model' })).ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('STO-02：值真正限制作用域；设成仅 user 后 project/session 写入被拒，auto 落 user', async () => {
  const env = setupEnv()
  try {
    const { run, svc, ctx } = local(env)
    await run('set STO-02 \'["session","project","user"]\'')
    const p = await svc.write({ ...ctx, kind: 'fact', title: '项目轨', body: 'x', scope: 'project', actor: 'model' })
    assert.equal(p.scope, 'project')
    await run('set STO-02 \'["user"]\'')
    const r = svc.resolveFor('sess-wire2')
    assert.equal(r.scopes.project, false)
    assert.equal(r.scopes.session, false)
    assert.equal(r.scopes.user, true)
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: 'x', body: 'x', scope: 'project', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: 'x', body: 'x', scope: 'session', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
    // 关作用域后按 id 更新已有 project 条目也拒绝（不能绕过 STO-02/scopes 继续写）；读取仍可显式 scope。
    await assert.rejects(() => svc.write({ ...ctx, id: p.id, title: '试图更新', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
    assert.equal((await svc.read({ ...ctx, ref: p.id, scope: 'project' })).entry.title, '项目轨')
    // 关闭 user 时，既有 user 条目也不能按 id 更新。
    await run('set STO-02 \'["user"]\'')
    const u2 = await svc.write({ ...ctx, kind: 'fact', title: '用户条目', body: 'x', scope: 'user', actor: 'model' })
    await run('set STO-02 \'[]\'')
    await assert.rejects(() => svc.write({ ...ctx, id: u2.id, body: '试图更新', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
    await run('set STO-02 \'["user"]\'')
    const u = await svc.write({ ...ctx, kind: 'fact', title: '自动落用户', body: 'x', scope: 'auto', actor: 'model' })
    assert.equal(u.scope, 'user')
  } finally {
    cleanupEnv(env)
  }
})

test('INJ-01 trigger 与 INJ-04/INJ-05：compat 不每轮命中；压缩重注入；okf 地图无片段', async () => {
  const env = setupEnv()
  try {
    const { svc, run, ctx } = local(env, { preset: 'compat' })
    const baseTrigger = svc.resolveFor(ctx.sessionId).methods['INJ-01'].value.trigger
    assert.deepEqual(baseTrigger, ['session-start', 'compaction'])
    const a = await svc.write({ ...ctx, kind: 'fact', title: '兼容事实甲', body: '甲内容', actor: 'model' })
    const first = svc.buildInjection({ ...ctx, query: '兼容事实甲' })
    assert.match(first.text, /记忆地图/)
    assert.match(first.text, /兼容事实甲/)
    // compat 没有 turn：后续新 query 不新增命中（复用已有地图，不每轮注入）。
    await svc.write({ ...ctx, kind: 'fact', title: '兼容事实乙', body: '乙内容', actor: 'model' })
    const later = svc.buildInjection({ ...ctx, query: '兼容事实乙' })
    assert.equal(later.cached, true)
    assert.equal(later.text.includes('兼容事实乙'), false)
    // 压缩后：允许 compaction 触发，地图+命中重来（INJ-04 默认开？compat 未改 => baseline off；先开）。
    await run('set INJ-04 on')
    await run('set INJ-05 map+snippet')
    svc.markCompaction(ctx.sessionId)
    const after = svc.buildInjection({ ...ctx, query: '兼容事实乙' })
    assert.equal(after.cached, undefined)
    assert.match(after.text, /记忆地图/)
    assert.match(after.text, /兼容事实乙/)
    // INJ-04 关：markCompaction 不清已见；同 query 命中不重来。
    await run('set INJ-04 off')
    const s2 = { ...ctx, sessionId: 'sess-inj04-off' }
    await svc.write({ ...s2, kind: 'fact', title: '不重注入事实', body: '内容', actor: 'model' })
    const i1 = svc.buildInjection({ ...s2, query: '不重注入事实' })
    assert.ok(i1.ids.length >= 1)
    svc.markCompaction(s2.sessionId)
    const i2 = svc.buildInjection({ ...s2, query: '不重注入事实' })
    assert.equal(i2.cached, true, 'INJ-04 关时压缩标记不生效')
    assert.equal(i2.ids.includes(i1.ids[0]), true)

    // okf：INJ-05=map+summary → 只有地图，没有命中片段。
    const env2 = setupEnv()
    try {
      const x = local(env2, { preset: 'okf' })
      await x.svc.write({ ...x.ctx, kind: 'fact', title: 'OKF 地图事实', body: '地图内容', actor: 'model' })
      const inj = x.svc.buildInjection({ ...x.ctx, query: 'OKF 地图事实' })
      assert.match(inj.text, /记忆地图/)
      assert.match(inj.text, /OKF 地图事实/)
      assert.equal(inj.text.includes('命中片段'), false)
      assert.deepEqual(inj.ids, [])
      // 后续换 query：地图型仍保留地图，不清空成空串（回归）。
      const inj2 = x.svc.buildInjection({ ...x.ctx, query: '另一个完全不相关的查询' })
      assert.match(inj2.text, /记忆地图/)
      assert.equal(inj2.text.includes('OKF 地图事实'), true)
      assert.deepEqual(inj2.ids, [])
      // pending 里有 okf 不支持的 STO-01/STO-02。
      const st = await x.svc.status(x.ctx)
      assert.ok(st.memory.pending.some((p) => p.id === 'STO-01' && p.reason === 'value'))
    } finally {
      cleanupEnv(env2)
    }
    void a
  } finally {
    cleanupEnv(env)
  }
})

test('INJ-08：关工具拉取后不注册 memory_*，命令仍可用；恢复后重新注册', async () => {
  const env = setupEnv()
  try {
    const h = fakeCtx()
    apply(h.ctx, { bundleDir: path.join(env.state, 'bundle'), libraryDir: env.lib, userName: 'lime' })
    const cmd = h.cmds.find((c) => c.name === 'memory')
    const agent = agentFor(env.root)
    const memNames = () => [...h.tools.keys()].filter((n) => n.startsWith('memory_')).sort()
    assert.equal(memNames().length, 6)
    let r = await cmd.handler({ agent, rawInput: 'set INJ-08 off' })
    assert.equal(r.kind, 'success', r.text)
    assert.equal(memNames().length, 0, 'INJ-08 关：不注册 memory_*')
    assert.ok([...h.tools.keys()].includes('cobweb_find'), 'cobweb_* 仍在')
    r = await cmd.handler({ agent, rawInput: 'status' })
    assert.equal(r.kind, 'success')
    r = await cmd.handler({ agent, rawInput: 'set INJ-08 on' })
    assert.equal(r.kind, 'success', r.text)
    assert.equal(memNames().length, 6)
  } finally {
    cleanupEnv(env)
  }
})

test('custom 预设：config/readRuntimeSettings/setPreset 一致；切换清空运行时覆盖有提示；不毒化设置', async () => {
  const env = setupEnv()
  try {
    // config 接受 custom；resolve 走基线 + 显式覆盖。
    assert.equal(resolveMemoryConfig({ base: { preset: 'custom' }, runtime: null }).preset, 'custom')
    const { svc, run, ctx, dataDir } = local(env)
    assert.equal((await run('set INJ-01 on')).kind, 'success')
    assert.equal((await run('set LIF-01 \'{"enabled":true,"halfLifeDays":14,"floor":0.4}\'')).kind, 'success')
    const r = await run('preset custom')
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /已清空运行时自定义覆盖/)
    assert.equal(svc.resolveFor('sess-wire2').preset, 'custom')
    // 关键：settings 里 preset=custom 仍能读回，不报损坏。
    assert.equal(svc.settingsIssues().length, 0, JSON.stringify(svc.settingsIssues()))
    const st = await svc.status({ cwd: env.root, sessionId: 'sess-wire2' })
    assert.equal(st.memory.preset, 'custom')
    assert.equal(st.memory.settingsIssues.length, 0)
    // 后续写设置仍可用。
    assert.equal((await run('set INJ-01 on')).kind, 'success')
    assert.equal((await run('preset manual')).kind, 'success')
    assert.equal((await run('mode off')).kind, 'success')
    assert.equal((await run('on')).kind, 'success')
    assert.ok(fs.existsSync(path.join(dataDir, 'settings.json')))
  } finally {
    cleanupEnv(env)
  }
})

test('手改 settings.json 非法/未接线：不静默应用，状态报 settingsIssues；reset 可恢复', async () => {
  const env = setupEnv()
  try {
    const { svc, run, dataDir } = local(env)
    fs.mkdirSync(dataDir, { recursive: true })
    fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify({ preset: 'bogus', methods: { 'LIF-04': false } }, null, 2))
    svc.reload({ notify: false })
    const st = await svc.status({ cwd: env.root, sessionId: 'sess-wire2' })
    assert.ok(st.memory.settingsIssues.length >= 1, JSON.stringify(st.memory.settingsIssues))
    assert.equal(st.memory.preset, 'manual', '坏设置不应用，退回 config 默认')
    assert.equal((await run('set INJ-01 on')).kind, 'error', '坏设置下写入被拒，先 reset')
    const rs = await run('reset')
    assert.equal(rs.kind, 'success', rs.text)
    assert.equal(svc.settingsIssues().length, 0)
    assert.equal((await run('set INJ-01 on')).kind, 'success')
  } finally {
    cleanupEnv(env)
  }
})

test('未接线项仍可用命令行为，但不受开关控制；审计/备份/trash 的 reason/label 也脱敏', async () => {
  const env = setupEnv()
  try {
    const { svc, run, ctx, dataDir } = local(env)
    const secret = 'sk-abcdefghijklmnopqrstuvwxyz123456'
    const w = await svc.write({ ...ctx, kind: 'fact', title: '敏感原因测试', body: '正文', actor: 'model' })
    // LIF-04 开关未接线：set 拒绝；归档命令仍可用（恒开行为）。
    assert.equal((await run('set LIF-04 off')).kind, 'error')
    const f = await run(`forget ${w.id} --reason "原因 ${secret}"`)
    assert.equal(f.kind, 'success', f.text)
    const audit = fs.readFileSync(path.join(dataDir, 'audit.jsonl'), 'utf8')
    assert.equal(audit.includes(secret), false, '审计 reason 脱敏')
    // 备份 label 脱敏（名字与 manifest 都不含密钥原文）。
    const b = await svc.backup({ label: `label-${secret}`, actor: 'human:lime' })
    assert.equal(b.name.includes(secret), false)
    const manifest = fs.readFileSync(path.join(b.dir, 'manifest.json'), 'utf8')
    assert.equal(manifest.includes(secret), false)
    // 硬删 trash 的 reason 脱敏。
    const p = await svc.purge({ ...ctx, id: w.id, actor: 'human:lime', yes: true, reason: `清理 ${secret}` })
    const trash = fs.readFileSync(path.join(dataDir, 'trash', `${w.id}.json`), 'utf8')
    assert.equal(trash.includes(secret), false, 'trash reason 脱敏')
    assert.equal(trash.includes('已脱敏'), true)
    void p
  } finally {
    cleanupEnv(env)
  }
})
