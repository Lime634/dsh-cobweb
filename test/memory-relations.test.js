// 首期依赖/冲突/偏差提示：notices 与 pending 分开；覆盖 INJ-04/INJ-01、INJ-01/INJ-08、
// CAP-02/LIF-07/写策略/触发点/作用域、INJ-05 摘要值，以及 status/preset/set 的展示。

import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'

import { createMemoryService } from '../src/memory/service.js'
import { createMemoryCommand } from '../src/memory/command.js'
import { resolveMemoryConfig } from '../src/memory/config.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

const agentFor = (root, id = 'sess-relations') => ({ session: { id, header: { cwd: root, delegationDepth: 0 }, snapshotEvents: () => [] } })

function local(env, baseConfig = {}) {
  const dataDir = path.join(env.state, 'memory')
  const svc = createMemoryService({ dataDir, baseConfig, userName: 'lime' })
  const cmd = createMemoryCommand({ service: svc, userName: 'lime' })
  const agent = agentFor(env.root)
  const run = (raw) => cmd.handler({ agent, rawInput: raw })
  return { svc, run }
}

test('notices 是独立提示：manual 无；balanced/okf 如实给出首期偏差；不混入 pending', () => {
  const manual = resolveMemoryConfig({ base: {}, runtime: null })
  assert.deepEqual(manual.notices, [])

  const balanced = resolveMemoryConfig({ base: {}, runtime: { preset: 'balanced' } })
  assert.deepEqual(balanced.notices.map((n) => n.code), ['CAP-02_SYNC_FIRST_SLICE', 'INJ-05_SUMMARY_NOT_IMPLEMENTED'])
  assert.equal(balanced.notices.every((n) => n.severity === 'info'), true)
  // pending 仍是“要求了但没生效”，不被 notices 污染。
  assert.equal(balanced.pending.some((p) => p.id === 'LIF-07' && p.reason === 'unwired'), true)
  assert.equal(balanced.pending.some((p) => p.id === 'CAP-02' || p.id === 'INJ-05'), false)

  const okf = resolveMemoryConfig({ base: {}, runtime: { preset: 'okf' } })
  const extras = okf.notices.find((n) => n.code === 'CAP-02_TRIGGER_EXTRAS')
  assert.ok(extras, 'okf 的 CAP-02 trigger 含 decision/event，首期只处理 turn-end')
  assert.match(extras.message, /decision、event/)
  assert.ok(okf.notices.some((n) => n.code === 'INJ-05_SUMMARY_NOT_IMPLEMENTED' && /只注入地图/.test(n.message)))

  // full 的 INJ-05 请求值未实现 → pending:value；有效值退回 map+snippet，因此不出现“摘要”提示。
  const full = resolveMemoryConfig({ base: {}, runtime: { preset: 'full' } })
  assert.equal(full.pending.some((p) => p.id === 'INJ-05' && p.reason === 'value'), true)
  assert.equal(full.notices.some((n) => n.code === 'INJ-05_SUMMARY_NOT_IMPLEMENTED'), false)

  // 总闸关：配置提示不再展示。
  const off = resolveMemoryConfig({ base: { enabled: false, methods: { 'INJ-04': true } }, runtime: null })
  assert.equal(off.enabled, false)
  assert.deepEqual(off.notices, [])
})

test('INJ-04 依赖 INJ-01：set/status 提示，补上 INJ-01 后消失；INJ-08 关只关工具不假关注入', async () => {
  const env = setupEnv()
  try {
    const { svc, run } = local(env)
    let r = await run('set INJ-04 on')
    assert.equal(r.kind, 'success')
    assert.match(r.text, /依赖\/冲突\/首期偏差提示：1 条/)
    assert.match(r.text, /INJ-04 压缩边界依赖 INJ-01/)
    assert.equal(svc.resolveFor('sess-relations').methods['INJ-04'].enabled, true, '提示不阻塞保存')
    assert.equal(svc.resolveFor('sess-relations').notices.find((n) => n.code === 'INJ-04_REQUIRES_INJ-01').severity, 'warn')

    assert.match((await run('status')).text, /INJ-04 压缩边界依赖 INJ-01/)
    const st = JSON.parse((await run('status --json')).text)
    assert.equal(st.memory.notices.length, 1)

    r = await run('set INJ-01 on')
    assert.equal(r.kind, 'success')
    assert.equal(svc.resolveFor('sess-relations').notices.some((n) => n.code === 'INJ-04_REQUIRES_INJ-01'), false)

    r = await run('set INJ-08 off')
    assert.equal(r.kind, 'success')
    assert.match(r.text, /关工具≠关记忆/)
    const n = svc.resolveFor('sess-relations').notices.find((x) => x.code === 'INJ-01_WITHOUT_INJ-08')
    assert.ok(n)
    assert.equal(n.severity, 'info')
    assert.equal(svc.resolveFor('sess-relations').methods['INJ-01'].enabled, true, 'INJ-08 关不把 INJ-01 改成关')
  } finally {
    cleanupEnv(env)
  }
})

test('CAP-02：同步首期、trigger 无 turn-end、写策略 auto=off、作用域全关都会提示', async () => {
  const env = setupEnv()
  try {
    const { svc, run } = local(env)
    let r = await run('set CAP-02 on')
    assert.match(r.text, /CAP-02 首期是同步轮末摘录/)
    assert.equal(svc.resolveFor('sess-relations').notices.some((n) => n.code === 'CAP-02_SYNC_FIRST_SLICE'), true)

    r = await run(`set CAP-02 '{"enabled":true,"trigger":["event"]}'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /不含 turn-end/)
    assert.equal(svc.resolveFor('sess-relations').notices.find((n) => n.code === 'CAP-02_TRIGGER_NO_TURN_END').severity, 'warn')

    r = await run(`set WRT-01 '{"explicit":"direct","auto":"off","risky":"ask"}'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /WRT-01\.auto=off/)
    assert.equal(svc.resolveFor('sess-relations').notices.find((n) => n.code === 'CAP-02_WRITE_POLICY_OFF').severity, 'warn')

    // capture.scope 默认 project；只开 user 时，捕获会回退（提示，不阻止保存）。
    r = await run('set STO-02 \'["user"]\'')
    assert.equal(r.kind, 'success')
    assert.match(r.text, /capture\.scope=project/)
    assert.ok(svc.resolveFor('sess-relations').notices.some((n) => n.code === 'CAPTURE_SCOPE_FALLBACK'))

    r = await run('set STO-02 \'[]\'')
    assert.equal(r.kind, 'success')
    const noScope = svc.resolveFor('sess-relations').notices.find((n) => n.code === 'NO_SCOPE_ENABLED')
    assert.ok(noScope)
    assert.match(noScope.message, /自动捕获没有可写作用域/)
    assert.match((await run('status')).text, /作用域全关/)
  } finally {
    cleanupEnv(env)
  }
})

test('写策略/触发点/INJ-05 组合：显式写被关、只有 compaction、摘要值都给出实际后果', async () => {
  const env = setupEnv()
  try {
    const { svc, run } = local(env)
    // CAP-01 仍开，但 WRT-01.explicit=off：显式写会被拒。
    let r = await run(`set WRT-01 '{"explicit":"off","auto":"candidate","risky":"ask"}'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /WRT-01\.explicit=off/)
    assert.equal(svc.resolveFor('sess-relations').notices.find((n) => n.code === 'CAP-01_WRITE_POLICY_OFF').severity, 'warn')
    await run(`set WRT-01 '{"explicit":"direct","auto":"candidate","risky":"ask"}'`)
    assert.equal(svc.resolveFor('sess-relations').notices.some((n) => n.code === 'CAP-01_WRITE_POLICY_OFF'), false)

    // INJ-01 只留 compaction，且 INJ-04 关：首轮/后续不注入，压缩后也不重注入 → 实际不会注入。
    r = await run(`set INJ-01 '{"enabled":true,"trigger":["compaction"]}'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /INJ-01 实际不会注入/)
    let n = svc.resolveFor('sess-relations').notices.find((x) => x.code === 'INJ-01_TRIGGER_COMPACTION_ONLY')
    assert.equal(n.severity, 'warn')

    // 打开 INJ-04 后，只在压缩后重注入；仍是需要知道的偏差。
    await run('set INJ-04 on')
    n = svc.resolveFor('sess-relations').notices.find((x) => x.code === 'INJ-01_TRIGGER_COMPACTION_ONLY')
    assert.equal(n.severity, 'info')
    assert.match(n.message, /只有压缩后会重新构建/)

    // 恢复普通触发；INJ-05=map+summary 首期实际只给地图。
    await run(`set INJ-01 '{"enabled":true,"trigger":["session-start","turn"]}'`)
    r = await run(`set INJ-05 'map+summary'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /实际只注入地图/)
    n = svc.resolveFor('sess-relations').notices.find((x) => x.code === 'INJ-05_SUMMARY_NOT_IMPLEMENTED')
    assert.ok(n)
    assert.match(n.message, /不给命中片段/)

    // INJ-01 trigger 只含首期未实现的 pre-action：自动注入不会发生。
    r = await run(`set INJ-01 '{"enabled":true,"trigger":["pre-action"]}'`)
    assert.equal(r.kind, 'success')
    assert.match(r.text, /自动注入不会发生/)
    assert.equal(svc.resolveFor('sess-relations').notices.find((x) => x.code === 'INJ-01_TRIGGER_UNSUPPORTED').severity, 'warn')
  } finally {
    cleanupEnv(env)
  }
})

test('preset/status 展示 balanced 的提示；提示不改变 preset/pending/方法值', async () => {
  const env = setupEnv()
  try {
    const { svc, run } = local(env)
    const r = await run('preset balanced')
    assert.equal(r.kind, 'success')
    assert.match(r.text, /依赖\/冲突\/首期偏差提示：2 条/)
    assert.match(r.text, /CAP-02 首期是同步轮末摘录/)
    assert.match(r.text, /INJ-05=map\+summary\+snippet/)
    assert.equal(svc.resolveFor('sess-relations').preset, 'balanced')
    assert.equal(svc.resolveFor('sess-relations').methods['CAP-02'].enabled, true)
    assert.equal(svc.resolveFor('sess-relations').methods['INJ-05'].value, 'map+summary+snippet')

    const st = await run('status')
    assert.match(st.text, /依赖\/冲突\/首期偏差提示：2 条/)
    const j = JSON.parse((await run('status --json')).text)
    assert.equal(j.memory.preset, 'balanced')
    assert.equal(j.memory.notices.length, 2)
    assert.equal(j.memory.notices.every((n) => typeof n.code === 'string' && typeof n.message === 'string'), true)
    // 停用后提示消失，但设置值仍在。
    await run('off')
    assert.equal(JSON.parse((await run('status --json')).text).memory.notices.length, 0)
    assert.equal(svc.resolveFor('sess-relations').preset, 'balanced')
  } finally {
    cleanupEnv(env)
  }
})
