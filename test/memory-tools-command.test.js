// 记忆工具/命令与 DSH 接线：6 个 memory_* 的封闭参数与边界；/memory 命令面；
// 总闸/工具组/预设热更新；session/event 按需订阅；注入段开关；配置拒绝非法值。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { apply, readConfig } from '../index.js'
import { createMemoryService } from '../src/memory/service.js'
import { createMemoryCommand } from '../src/memory/command.js'
import { createMemoryTools } from '../src/memory/tools.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

function ctxWith() {
  const tools = new Map()
  const registered = []
  const sections = []
  const listeners = new Map()
  const ctx = {
    tools: {
      register: (t) => {
        tools.set(t.name, t)
        return () => tools.delete(t.name)
      },
    },
    effect: (fn) => fn(),
    commands: {
      register: (def) => {
        registered.push(def)
        return () => {}
      },
    },
    systemPrompt: {
      section: (def) => {
        sections.push(def)
        return () => {}
      },
    },
    llm: {
      async *stream() {
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
    on: (name, fn) => {
      const set = listeners.get(name) ?? new Set()
      set.add(fn)
      listeners.set(name, set)
      return () => set.delete(fn)
    },
  }
  const count = (name) => listeners.get(name)?.size ?? 0
  return { ctx, tools, registered, sections, count }
}

const agentFor = (root, id = 'sess-wire') => ({ session: { id, header: { cwd: root, delegationDepth: 0 }, snapshotEvents: () => [] } })

test('接线：默认 manual 注册 4+2+6 个工具与 /memory；manual 不订阅 session/event；memory:recall 空', () => {
  const env = setupEnv()
  try {
    const { ctx, tools, registered, sections, count } = ctxWith()
    apply(ctx, { bundleDir: path.join(env.state, 'bundle'), libraryDir: env.lib, userName: 'lime' })
    const names = [...tools.keys()].sort()
    assert.equal(names.filter((n) => n.startsWith('memory_')).length, 6)
    assert.ok(names.includes('cobweb_find'))
    assert.ok(registered.some((c) => c.name === 'memory'))
    assert.equal(count('session/event'), 0, 'manual 不挂监听')
    assert.equal(count('agent/created'), 1)
    const section = sections.find((s) => s.name === 'memory:recall')
    assert.ok(section, '注册 memory:recall 段')
    assert.equal(section.text({ agent: agentFor(env.root) }), '')
  } finally {
    cleanupEnv(env)
  }
})

test('总闸/工具组/预设热更新：工具注册随开关变；session/event 只在需要时挂；注入段随开关/模式变', async () => {
  const env = setupEnv()
  try {
    const { ctx, tools, registered, sections, count } = ctxWith()
    apply(ctx, { bundleDir: path.join(env.state, 'bundle'), libraryDir: env.lib, userName: 'lime' })
    const cmd = registered.find((c) => c.name === 'memory')
    const agent = agentFor(env.root)
    const run = (raw) => cmd.handler({ agent, rawInput: raw })
    const memNames = () => [...tools.keys()].filter((n) => n.startsWith('memory_')).sort()

    assert.equal(memNames().length, 6)
    let r = await run('off')
    assert.equal(r.kind, 'success', r.text)
    assert.equal(memNames().length, 0, 'off 撤下记忆工具')
    assert.ok([...tools.keys()].includes('cobweb_find'), 'cobweb_* 不受记忆总闸影响')
    r = await run('on')
    assert.equal(r.kind, 'success')
    assert.equal(memNames().length, 6)

    r = await run('tools review off')
    assert.equal(r.kind, 'success')
    assert.equal(memNames().length, 5)
    assert.equal(memNames().includes('memory_review'), false)
    await run('tools review on')
    assert.equal(memNames().length, 6)

    // 开关 INJ-01：挂 session/event 监听；注入段有内容（先写一条）。
    await run('add --kind fact --title "注入用事实" --body "记忆注入内容"')
    assert.equal(count('session/event'), 0, '只开 INJ-01 也会挂（压缩重注入需要）')
    await run('set INJ-01 on')
    assert.equal(count('session/event'), 1)
    const section = sections.find((s) => s.name === 'memory:recall')
    const t1 = section.text({ agent })
    assert.match(t1, /memory-context/)
    assert.match(t1, /注入用事实/)

    // 会话模式 off / write-only：不注入；恢复 auto。
    await run('mode off')
    assert.equal(section.text({ agent }), '')
    await run('mode write-only')
    assert.equal(section.text({ agent }), '')
    await run('mode auto')
    assert.match(section.text({ agent }), /memory-context/)

    // 预设 balanced：CAP-02 + INJ-01 开 → 监听在；切回 manual → 监听撤、注入停。
    await run('preset balanced')
    assert.equal(count('session/event'), 1)
    assert.match(section.text({ agent }), /memory-context/)
    await run('preset manual')
    assert.equal(count('session/event'), 0)
    assert.equal(section.text({ agent }), '')

    // 总闸关：监听撤；开回后按当前设置恢复。
    await run('set INJ-01 on')
    assert.equal(count('session/event'), 1)
    await run('off')
    assert.equal(count('session/event'), 0)
    await run('on')
    assert.equal(count('session/event'), 1)

    // reset：清运行时覆盖，回到 config 默认（manual + INJ-01 关）→ 监听撤。
    await run('reset')
    assert.equal(count('session/event'), 0)
    assert.equal(run && (await run('status')).kind, 'success')
  } finally {
    cleanupEnv(env)
  }
})

test('配置：非法值启动拒绝；admin/causal 开组进 pending 且不注册；review 可配关；enabled:false 无记忆工具', async () => {
  const env = setupEnv()
  try {
    const { ctx, tools, registered, count } = ctxWith()
    apply(ctx, { bundleDir: path.join(env.state, 'bundle'), libraryDir: env.lib, userName: 'lime', memory: { enabled: false } })
    assert.equal([...tools.keys()].filter((n) => n.startsWith('memory_')).length, 0)
    assert.equal(count('session/event'), 0)
    const cmd = registered.find((c) => c.name === 'memory')
    // 关闭时状态可读；/memory on 后工具热注册。
    let r = await cmd.handler({ agent: agentFor(env.root), rawInput: 'status' })
    assert.equal(r.kind, 'success')
    assert.match(r.text, /记忆：关闭/)
    await cmd.handler({ agent: agentFor(env.root), rawInput: 'on' })
    assert.equal([...tools.keys()].filter((n) => n.startsWith('memory_')).length, 6)

    // 另一个 profile：review 关；admin 开（未实现 → 不注册 + pending）。
    const env2 = setupEnv()
    try {
      const h = ctxWith()
      apply(h.ctx, {
        bundleDir: path.join(env2.state, 'bundle'),
        libraryDir: env2.lib,
        userName: 'lime',
        memory: { toolGroups: { memory_review: { enabled: false }, memory_admin: { enabled: true } } },
      })
      const names = [...h.tools.keys()].filter((n) => n.startsWith('memory_'))
      assert.equal(names.length, 5)
      assert.equal(names.includes('memory_review'), false)
      assert.equal(names.includes('memory_admin'), false)
      const c2 = h.registered.find((c) => c.name === 'memory')
      const st = await c2.handler({ agent: agentFor(env2.root), rawInput: 'status --json' })
      const data = JSON.parse(st.text)
      assert.ok(data.memory.pending.some((p) => p.reason === 'tool-group-unimplemented'))
      assert.equal(data.memory.toolGroups.memory_admin.enabled, false)
      assert.equal(data.memory.toolGroups.memory_admin.requested, true)
    } finally {
      cleanupEnv(env2)
    }

    // 非法值：启动拒绝（不静默回退）。
    assert.throws(() => readConfig({ memory: { preset: 'nope' } }), (e) => e.code === 'E_MEMORY_PRESET')
    assert.throws(() => readConfig({ memory: { scopes: { team: true } } }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    assert.throws(() => readConfig({ memory: { methods: { 'KNW-01': false } } }), (e) => e.code === 'E_MEMORY_INVARIANT')
    assert.throws(() => readConfig({ memory: { methods: { 'CAP-01': 'yes' } } }), (e) => e.code === 'E_MEMORY_VALUE')
    assert.throws(() => readConfig({ memory: { bogus: 1 } }), (e) => e.code === 'E_MEMORY_CONFIG')
    // 默认值：manual；不启用自动捕获/注入。
    const d = readConfig({})
    assert.equal(d.memory.preset, 'manual')
    assert.equal(d.memory.enabled, true)
  } finally {
    cleanupEnv(env)
  }
})

test('memory_* 工具：封闭参数/自证拒绝/候选只人确认/硬删与批准不在工具面', async () => {
  const env = setupEnv()
  try {
    const dataDir = path.join(env.state, 'memory')
    const svc = createMemoryService({ dataDir, baseConfig: {}, userName: 'lime' })
    const tools = Object.fromEntries(createMemoryTools({ service: svc }).map((t) => [t.name, t]))
    const exec = { agent: agentFor(env.root) }
    const call = (name, args) => tools[name].execute(args, exec)

    const w = await call('memory_write', { kind: 'fact', title: '工具写事实', body: '工具正文' })
    assert.equal(w.ok, true)
    assert.equal(w.status, 'active')
    const s = await call('memory_search', { query: '工具写事实' })
    assert.equal(s.count, 1)
    const rd = await call('memory_read', { ref: w.id })
    assert.equal(rd.entry.title, '工具写事实')
    assert.equal(rd.entry.read_count, 1)
    const st = await call('memory_status', {})
    assert.equal(st.memory.preset, 'manual')
    assert.equal(st.counts.total, 1)

    // 自证/改状态/批准参数：拒绝。
    await assert.rejects(() => call('memory_write', { title: 'x', body: 'y', verified: true }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => call('memory_write', { title: 'x', body: 'y', status: 'active' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => call('memory_write', { title: 'x', body: 'y', approved: true }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => call('memory_write', { title: 'x', body: 'y', kind: 'bogus' }), (e) => e.code === 'E_MEMORY_KIND')
    await assert.rejects(() => call('memory_search', { mode: 'semantic' }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    await assert.rejects(() => call('memory_forget', { ref: w.id, action: 'purge' }), (e) => e.code === 'E_MEMORY_ARGS')

    // 候选：工具可写候选；review 只能看/查；不能批。
    const c = await call('memory_write', { kind: 'preference', title: '候选偏好', body: '先结论', mode: 'candidate' })
    assert.equal(c.candidate, true)
    const rv = await call('memory_review', { action: 'list' })
    assert.equal(rv.pendingCount, 1)
    const insp = await call('memory_review', { action: 'inspect', ref: c.id })
    assert.equal(insp.entry.status, 'candidate')
    await assert.rejects(() => call('memory_review', { action: 'approve', ref: c.id }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    // 候选不能通过 memory_write 改成 active。
    const cUpd = await call('memory_write', { id: c.id, body: '先结论，再理由' })
    assert.equal(cUpd.status, 'candidate')
    assert.equal((await call('memory_search', { query: '候选偏好' })).count, 0)

    // 命令侧人确认；工具读取生效。
    const cmd = createMemoryCommand({ service: svc, userName: 'lime' })
    const run = (raw) => cmd.handler({ agent: exec.agent, rawInput: raw })
    const ap = await run(`proposals approve ${c.id}`)
    assert.equal(ap.kind, 'success', ap.text)
    assert.equal((await call('memory_search', { query: '候选偏好' })).count, 1)
    assert.equal((await call('memory_read', { ref: c.id })).entry.trust, 'verified')
    // 工具不能批准；已生效不能 dismiss。
    await assert.rejects(() => svc.dismiss({ cwd: env.root, sessionId: 'sess-wire', id: c.id, actor: 'model' }), (e) => e.code === 'E_MEMORY_HUMAN_ONLY')
    // 归档/恢复/争议
    const f = await call('memory_forget', { ref: w.id, action: 'archive', reason: '测试归档' })
    assert.equal(f.status, 'archived')
    assert.equal((await call('memory_search', { query: '工具写事实' })).count, 0)
    const rs = await call('memory_forget', { ref: w.id, action: 'restore' })
    assert.equal(rs.status, 'active')
  } finally {
    cleanupEnv(env)
  }
})

test('/memory 命令面：增改查/确认/否定/导出导入/备份恢复/健康/审计/门禁', async () => {
  const env = setupEnv()
  try {
    const dataDir = path.join(env.state, 'memory')
    const svc = createMemoryService({ dataDir, baseConfig: {}, userName: 'lime' })
    const cmd = createMemoryCommand({ service: svc, userName: 'lime' })
    const agent = agentFor(env.root)
    const run = (raw) => cmd.handler({ agent, rawInput: raw })
    const idOf = (text) => {
      const m = /(m-[a-z0-9]+-[0-9a-f]+)/.exec(text)
      assert.ok(m, `找不到 id：${text}`)
      return m[1]
    }

    let r = await run('status')
    assert.equal(r.kind, 'success')
    assert.match(r.text, /记忆：开启/)
    assert.match(r.text, /预设=manual/)

    r = await run('add --kind fact --title "命令写事实" --body "命令正文" --tags alpha,beta')
    assert.equal(r.kind, 'success', r.text)
    const id = idOf(r.text)
    r = await run(`read ${id}`)
    assert.match(r.text, /命令写事实/)
    assert.match(r.text, /tags: alpha, beta/)
    r = await run('list')
    assert.match(r.text, /命令写事实/)
    r = await run('search 命令')
    assert.match(r.text, /命令写事实/)

    // 更新/去重；非法值报错。
    r = await run(`update ${id} --body "命令正文 v2"`)
    assert.equal(r.kind, 'success', r.text)
    r = await run(`read ${id}`)
    assert.match(r.text, /命令正文 v2/)
    assert.equal((await run('set RET-03 on')).kind, 'error')
    assert.match((await run('set RET-03 on')).text, /E_MEMORY_NOT_IMPLEMENTED|未实现/)
    assert.equal((await run('set KNW-01 off')).kind, 'error')
    assert.equal((await run('set CTL-04 off')).kind, 'error')
    r = await run('set INJ-01 on')
    assert.equal(r.kind, 'success', r.text)
    r = await run('set INJ-01 off')
    assert.equal(r.kind, 'success', r.text)
    r = await run('set INJ-06 \'{"maxTokensPerTurn":300,"maxEntries":2}\'')
    assert.equal(r.kind, 'success', r.text)
    r = await run('reset')
    assert.equal(r.kind, 'success', r.text)

    // 候选 + 人确认 + 否定。
    r = await run('add --kind preference --title "命令候选" --body "简洁" --candidate')
    const cid = idOf(r.text)
    r = await run('proposals')
    assert.match(r.text, /命令候选/)
    const listJson = await run('proposals --json')
    assert.equal(listJson.kind, 'success')
    assert.equal(JSON.parse(listJson.text).pending.some((x) => x.id === cid), true)
    r = await run(`proposals approve ${cid}`)
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /trust=verified/)
    r = await run('add --kind preference --title "待否定" --body "不准确" --candidate')
    const did = idOf(r.text)
    r = await run(`review dismiss ${did} --reason 不准确`)
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /rejected/)
    r = await run(`unforget ${did}`)
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /candidate/)
    r = await run('review')
    assert.match(r.text, /待否定/)
    assert.match(r.text, /人工确认/)

    // 归档/恢复/硬删/trash。
    r = await run(`forget ${id}`)
    assert.equal(r.kind, 'success')
    r = await run(`unforget ${id}`)
    assert.equal(r.kind, 'success')
    assert.equal((await run(`purge ${id}`)).kind, 'error', 'purge 需要 --yes')
    r = await run(`purge ${id} --yes --reason 清理`)
    assert.equal(r.kind, 'success', r.text)
    assert.equal((await run(`read ${id}`)).kind, 'error')
    r = await run('trash')
    assert.match(r.text, /命令写事实/)

    // handoff/审计/健康/预算/reindex。
    r = await run('handoff --title "交接摘要" --body "下一步：跑测试"')
    assert.equal(r.kind, 'success', r.text)
    r = await run('handoff')
    assert.match(r.text, /交接摘要/)
    r = await run('audit --limit 50 --injections')
    assert.match(r.text, /审计/)
    assert.match(r.text, /approve/)
    r = await run('health')
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /健康/)
    r = await run('budgets')
    assert.match(r.text, /注入预算/)
    r = await run('reindex')
    assert.equal(r.kind, 'success', r.text)

    // 迁移主形态（先备份）。
    r = await run('migrate multi-md')
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /迁移到 multi-md/)
    r = await run('migrate single-md')
    assert.equal(r.kind, 'success', r.text)

    // 导出 → 导入（只进候选）→ 备份 → 恢复 → 备份列表。
    const out = path.join(env.root, 'memory-export.json')
    r = await run(`export --format json --out ${out}`)
    assert.equal(r.kind, 'success', r.text)
    assert.equal(fs.existsSync(out), true)
    r = await run(`import ${out}`)
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /候选/)
    r = await run('backup --label cmd')
    assert.equal(r.kind, 'success', r.text)
    const bkName = (/备份：(\S+)/.exec(r.text) ?? [])[1]
    assert.ok(bkName, r.text)
    r = await run('backups')
    assert.match(r.text, new RegExp(bkName))
    r = await run(`restore ${bkName}`)
    assert.equal(r.kind, 'success', r.text)
    assert.match(r.text, /恢复前已自动备份/)

    // adapters / home / help / 未知子命令。
    assert.match((await run('adapters')).text, /未实现/)
    assert.match((await run('home')).text, /记忆数据目录/)
    assert.match((await run('help')).text, /\/memory <子命令>/)
    assert.equal((await run('nope')).kind, 'error')
  } finally {
    cleanupEnv(env)
  }
})
