import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, inject, readConfig } from '../index.js'
import { setupEnv, cleanupEnv, useTempState } from './cobweb-env.mjs'

// 这一层不测蒸馏质量，只测"接线接上了没有"：注册一次、子命令分发、错误不外抛。
function fakeCtx({ text = '{"claims":[]}', withTools = false } = {}) {
  const registered = []
  const tools = []
  const sections = []
  const ctx = {
    ...(withTools ? { tools: { register: (t) => tools.push(t) } } : {}),
    effect: (fn) => {
      fn()
    },
    commands: {
      register: (def) => {
        registered.push(def)
        return () => {}
      },
    },
    // 假的提示词服务：记录注册了哪些段，便于断言"关着就不贡献"
    systemPrompt: {
      section: (def) => {
        sections.push(def)
        return () => {}
      },
    },
    llm: {
      async *stream() {
        yield { type: 'text-delta', index: 0, text }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
  }
  return { ctx, registered, tools, sections }
}

test('声明依赖的命令与模型服务', () => {
  // tools 是后加的：模型要能发现和调用只读工具组（docs/tool-contracts.md）
  assert.deepEqual(inject, ['commands', 'llm', 'systemPrompt', 'tools'])
})

test('注册 12 个工具：4 个 cobweb_* + 2 个别名 + 首期 6 个 memory_*；旧 scribe_* 工具退役', () => {
  const { ctx, tools } = fakeCtx({ withTools: true })
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    'cobweb_check',
    'cobweb_find',
    'cobweb_show',
    'cobweb_write',
    'memory_forget',
    'memory_read',
    'memory_review',
    'memory_search',
    'memory_status',
    'memory_write',
    'scribe_ask',
    'scribe_show',
  ])
  for (const t of tools) {
    assert.equal(t.parameters.type, 'object')
    assert.equal(t.parameters.additionalProperties, false)
    assert.equal(typeof t.execute, 'function')
    assert.equal(typeof t.output.render, 'function')
    // 只有 cobweb/scribe 工具追加 library 参数（多库切换）；memory_* 是状态目录里的通用记忆，不按库切。
    if (t.name.startsWith('cobweb_') || t.name.startsWith('scribe_')) {
      assert.equal(t.parameters.properties.library?.type, 'string')
    } else {
      assert.equal(t.parameters.properties.library, undefined)
    }
  }
  // memory_admin / memory_causal 首期未实现：不注册假工具。
  assert.equal(tools.some((t) => t.name === 'memory_admin' || t.name === 'memory_causal'), false)
  // 旧工具（list/lint/case/build/fill 与验收 6 个）不再注册。
  for (const retired of ['scribe_list', 'scribe_lint', 'scribe_case', 'scribe_build', 'scribe_fill', 'scribe_verify', 'scribe_check', 'scribe_confirm', 'scribe_plan', 'scribe_project', 'scribe_report']) {
    assert.equal(tools.some((t) => t.name === retired), false, `${retired} 不应再注册`)
  }
})

test('注册四个命令：cobweb 主名 + scribe 旧名别名 + memory + blueprint', () => {
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  assert.deepEqual(
    registered.map((r) => r.name),
    ['cobweb', 'scribe', 'memory', 'blueprint'],
  )
  const h = (n) => registered.find((r) => r.name === n)?.handler
  assert.equal(h('cobweb'), h('scribe'))
  assert.equal(typeof h('memory'), 'function')
})

test('blueprint 命令：只留 lint（只读）；build/fill/case 报错并指向 /cobweb case', async () => {
  const env = setupEnv()
  try {
    const { ctx, registered } = fakeCtx()
    apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')), libraryDir: env.lib })
    const bp = registered.find((r) => r.name === 'blueprint')
    const bad = await bp.handler({ agent: {}, rawInput: 'nonsense' })
    assert.equal(bad.kind, 'error')
    const ok = await bp.handler({ agent: {}, rawInput: 'lint' })
    assert.equal(ok.kind, 'success', ok.text)
    assert.match(ok.text, /通过|0 FAIL/)
    for (const sub of ['build --family x', 'fill --family x', 'case x.md']) {
      const r = await bp.handler({ agent: {}, rawInput: sub })
      assert.equal(r.kind, 'error', sub)
      assert.match(r.text, /已下线|只留 lint|\/cobweb case/)
    }
    const help = await bp.handler({ agent: {}, rawInput: 'nonsense' })
    assert.match(help.text, /未知子命令/)
  } finally {
    cleanupEnv(env)
  }
})

test('未知子命令给错误，不抛', async () => {
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  const r = await registered[0].handler({ agent: {}, rawInput: 'nonsense' })
  assert.equal(r.kind, 'error')
  assert.match(r.text, /未知子命令/)
})

test('status 在空包上也能回答', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-'))
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: dir })
  const r = await registered[0].handler({ agent: {}, rawInput: 'status' })
  assert.equal(r.kind, 'success')
  assert.match(r.text, /0 个概念/)
})

test('对话蒸馏已移除：/cobweb run 不再是子命令', async () => {
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  const r = await registered[0].handler({ agent: { session: { events: [] } }, rawInput: 'run' })
  assert.equal(r.kind, 'error')
  assert.match(r.text, /未知子命令/)
})

test('verify 要求给出路径', async () => {
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  const r = await registered[0].handler({ agent: {}, rawInput: 'verify' })
  assert.equal(r.kind, 'error')
  assert.match(r.text, /用法/)
})

test('配置校验：bundleDir 可以为空（空 = 库里的 local/<工作区>）；预算能设 0（不限）', () => {
  assert.equal(readConfig({ bundleDir: '' }).bundleDir, '')
  assert.equal(readConfig({}).bundleDir, '')
  const d = readConfig({})
  assert.equal(d.provider, 'deepseek-account', '必须与 profile 的 agent-default-model 一致')
  assert.equal(d.maxTokensPerRun, 50000)
  assert.equal(readConfig({ maxTokensPerDay: 0 }).maxTokensPerDay, 0, '0 表示不限')
  assert.equal(readConfig({ maxTokensPerDay: 'abc' }).maxTokensPerDay, 100000, '非法值回到默认')
})

test('投影默认是「包 + 笔记」，记忆不在里面', () => {
  const d = readConfig({})
  assert.deepEqual(d.projections, ['okf', 'notes'])
  assert.equal(d.notesDir, 'notes')
  assert.equal(readConfig({ projections: ['okf'] }).projections.length, 1)
  assert.throws(() => readConfig({ projections: ['memory'] }), /未知投影/)
})

function ctxWithAgents() {
  const listeners = new Map()
  const ctx = {
    on: (name, fn) => {
      const arr = listeners.get(name) ?? []
      arr.push(fn)
      listeners.set(name, arr)
      return () => {}
    },
    effect: (fn) => fn(),
    commands: { register: () => () => {} },
    systemPrompt: { section: () => () => {} },
    llm: { async *stream() { yield { type: 'finish', reason: { kind: 'stop' } } } },
  }
  const emit = (name, ...args) => (listeners.get(name) ?? []).forEach((f) => f(...args))
  return { ctx, emit, count: (n) => (listeners.get(n) ?? []).length }
}

// 宿主真实的载荷形状：agent/created 给 { agent, source }，turn/end 是 session/event 里的一种。
const fakeAgent = (over = {}) => ({
  session: { id: 's1', header: { cwd: os.tmpdir(), delegationDepth: 0 }, snapshotEvents: () => [], ...over.session },
  ...over,
})

const flush = async (n = 20) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r))
}

test('自动触发默认关闭：不订阅会话事件（agent/created 只留给子 agent 提示）', () => {
  useTempState() // 不读真实运行时 settings（用户可能已切到 balanced；那会挂 CAP-02 监听）
  const { ctx, count } = ctxWithAgents()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  // turn/end 只在 session/event 里出现：这一条为零，才说明自动触发真的没挂上
  assert.equal(count('session/event'), 0)
  // agent/created 上有且仅有「子 agent 定向提示」那一个监听（第 94 轮新增，默认开）
  assert.equal(count('agent/created'), 1)
})

test('关掉子 agent 提示后，agent/created 也不再订阅', () => {
  useTempState()
  const { ctx, count } = ctxWithAgents()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')), subagentHints: false })
  assert.equal(count('agent/created'), 0)
})

test('自动蒸馏已移除：即使配置 auto: true 也不订阅 session/event', () => {
  useTempState()
  const { ctx, count, emit } = ctxWithAgents()
  apply(ctx, { auto: true, bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  assert.equal(count('agent/created'), 1, '只剩子 agent 定向提示那个监听')
  assert.equal(count('session/event'), 0, '不再挂自动蒸馏')
  emit('agent/created', { agent: fakeAgent(), source: 'test' }) // 不应抛
})

test('关掉自动触发就不订阅 session/event', () => {
  useTempState()
  const { ctx, count } = ctxWithAgents()
  apply(ctx, { auto: false, bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  assert.equal(count('session/event'), 0)
  assert.equal(count('agent/created'), 1, '只留子 agent 提示那个监听')
})

test('没有 on 的环境也不炸（退化成只有命令）', () => {
  const ctx = {
    effect: (fn) => fn(),
    commands: { register: () => () => {} },
    systemPrompt: { section: () => () => {} },
    llm: { async *stream() { yield { type: 'finish', reason: { kind: 'stop' } } } },
  }
  assert.doesNotThrow(() => apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) }))
})

test('idleMinutes 非数字时回落到默认值', () => {
  assert.equal(readConfig({ idleMinutes: 'abc' }).idleMinutes, 10)
  assert.equal(readConfig({ idleMinutes: 0 }).idleMinutes, 10)
  assert.equal(readConfig({ idleMinutes: 0.5 }).idleMinutes, 0.5)
})

test('verify 之后：frontmatter 有人确认，索引标出可信层，日志留痕', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-'))
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: dir, userName: 'lime' })
  await registered[0].handler({ agent: {}, rawInput: 'verify decisions/x.md' })
  // 包是空的，命令该报错而不是崩
  assert.equal(fs.existsSync(path.join(dir, 'decisions/x.md')), false)

  // 手写一条，再确认
  fs.mkdirSync(path.join(dir, 'decisions'), { recursive: true })
  fs.writeFileSync(
    path.join(dir, 'decisions/x.md'),
    '---\ntype: Decision\ntitle: 甲\ndescription: 甲这件事。\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.2, at: 2026-12-07T10:00:00Z }\nsources: [ { id: s1, resource: human:lime } ]\n---\n正文。\n',
  )
  const r = await registered[0].handler({ agent: {}, rawInput: 'verify decisions/x.md' })
  assert.equal(r.kind, 'success')
  const text = fs.readFileSync(path.join(dir, 'decisions/x.md'), 'utf8')
  assert.match(text, /human:lime/)
  assert.match(text, /status: stable/)

  // 确认立刻反映在索引上：读者打开目录索引就看得到谁确认过
  const index = fs.readFileSync(path.join(dir, 'decisions/index.md'), 'utf8')
  assert.match(index, /甲.*（人已确认）/)
  const log = fs.readFileSync(path.join(dir, 'log.md'), 'utf8')
  assert.match(log, /确认「甲」（human:lime）/)
})

// ---- 成本可见：status 报用量；预算用完就不调模型 ----
test('status 报今日 token 与上限', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-'))
  const { addUsage } = await import('../src/usage.js')
  addUsage(dir, { calls: 2, inputTokens: 1200, outputTokens: 300 })
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: dir, libraryDir: dir, maxTokensPerDay: 5000 })
  const r = await registered[0].handler({ agent: {}, rawInput: 'status' })
  assert.match(r.text, /今日 token 1\.5k（上限 5\.0k）/)
  assert.match(r.text, /deepseek-account\/deepseek-flash/)
})

test('scribe 命令 hint 提示 4 工具与 project/case/link/note/pin；旧退役项不再出现', () => {
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  const scribe = registered.find((r) => r.name === 'scribe')
  const hint = String(scribe.input?.hint ?? '')
  assert.match(hint, /project init\|status\|list\|use \|/)
  assert.equal(hint.includes('review'), false, 'hint 不该再列出已移除的 project review 子命令')
  assert.match(hint, /case list\|check\|freeze\|add\|verify/)
  assert.match(hint, /link <from> <to>/)
  assert.match(hint, /note <ref>/)
  assert.match(hint, /pin\|unpin/)
  assert.match(hint, /lib list/)
  assert.match(hint, /ask <主题>/)
  assert.match(scribe.description, /cobweb_find\/show\/write\/check|cobweb_find/)
  for (const gone of ['case <文件>', 'build --family', 'fill --family', '--family 族']) {
    assert.equal(hint.includes(gone), false, `hint 不该再列退役项 ${gone}`)
  }
})

test('没有 tools/pre-execute 许可钩子（cobweb_* 不弹窗，校验/锁/事务替代）', () => {
  const { ctx, count } = ctxWithAgents()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')) })
  assert.equal(count('tools/pre-execute'), 0)
})

// ---- 项目知识网接入：工具拿到 exec cwd、写读查链路、每轮项目地图 ----

test('cobweb 配置：默认目录与 token 上限，非法目录直接拒绝', () => {
  const d = readConfig({})
  assert.equal(d.cobwebDir, 'cobweb')
  assert.equal(d.cobwebRecall, true)
  assert.equal(d.cobwebTokens, 200)
  assert.throws(() => readConfig({ cobwebDir: '../x' }), /相对目录/)
  assert.throws(() => readConfig({ cobwebDir: '/abs/x' }), /相对目录/)
  assert.equal(readConfig({ cobwebTokens: 5 }).cobwebTokens, 200, '低于 60 回到默认')
  assert.equal(readConfig({ cobwebTokens: 9999 }).cobwebTokens, 2000, '高于 2000 封顶')
  assert.equal(readConfig({ cobwebRecall: false }).cobwebRecall, false)
})

test('cobweb 工具：用 exec.agent 的 cwd 写/查/开项目知识网（4 工具 + 别名），并每轮注入项目地图', async () => {
  const env = setupEnv()
  try {
    const { ctx, tools, sections } = fakeCtx({ withTools: true })
    apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')), libraryDir: env.lib })
    const byName = new Map(tools.map((t) => [t.name, t]))
    const exec = { agent: { session: { id: 'glue-sess', header: { id: 'glue-sess', cwd: env.root } } } }

    const w = await byName.get('cobweb_write').execute(
      {
        path: 'overview.md',
        type: 'Overview',
        title: '演示项目',
        description: '最小演示项目。',
        body: '入口见 [app.js](../src/a.js)。',
      },
      exec,
    )
    assert.equal(w.ok, true)
    assert.equal(w.created, true)
    assert.match(w.generated.by, /^dsh-cobweb\//)
    assert.equal(fs.existsSync(path.join(env.root, 'cobweb', 'index.md')), true)
    assert.match(fs.readFileSync(path.join(env.root, 'cobweb', 'index.md'), 'utf8'), /okf_version: "0\.3"/)
    assert.equal(fs.existsSync(path.join(env.root, 'cobweb', 'basis.json')), true)

    const el = await byName.get('cobweb_write').execute(
      { path: 'elements/app.md', type: 'Element', title: '入口 app.js', description: '项目入口。', body: '启动入口。', paths: ['src/a.js'] },
      exec,
    )
    assert.equal(el.ok, true)
    const found = await byName.get('cobweb_find').execute({ query: '入口', scope: 'project' }, exec)
    assert.ok(found.hits.project.length >= 1)
    assert.equal(found.hits.project[0].read, 'cobweb/elements/app.md')

    // show：拿 find 的 ref 打开（按切片；project 概念）
    const shown = await byName.get('cobweb_show').execute({ ref: found.hits.project[0].ref }, exec)
    assert.equal(shown.kind, 'project_concept')
    assert.match(shown.content.text, /启动入口/)

    // 别名窗口：scribe_ask → find（library）；scribe_show → show。
    const asked = await byName.get('scribe_ask').execute({ query: '做法甲' }, exec)
    assert.equal(asked.scope, 'library')
    assert.ok(asked.hits.theory.length >= 1)
    assert.ok(asked.notes.some((n) => /cobweb_find/.test(n)))
    const aliasShown = await byName.get('scribe_show').execute({ ref: 'cobweb/overview.md' }, exec)
    assert.equal(aliasShown.kind, 'project_concept')
    assert.ok(aliasShown.notes.some((n) => /cobweb_show/.test(n)))

    const chk = await byName.get('cobweb_check').execute({}, exec)
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.ok(chk.counts.Overview >= 1)
    assert.ok(chk.gaps.includes('Architecture'))
    assert.equal(chk.scope, 'project')
    assert.ok(chk.data_readiness)

    // 每轮注入：项目地图不带正文，只带概念标题
    const mapSection = sections.find((s) => s.name === 'cobweb:map')
    assert.ok(mapSection, '应注册 cobweb:map 提示词段')
    const map = mapSection.text({ agent: { session: { header: { cwd: env.root } } } })
    assert.match(map, /演示项目/)
    assert.doesNotMatch(map, /启动入口。/)
  } finally {
    cleanupEnv(env)
  }
})

test('每轮项目地图把最后一条当前用户消息当 query 传给 buildRecallText；无消息/子 agent 不传', async () => {
  const env = setupEnv()
  try {
    const { ctx, tools, sections } = fakeCtx({ withTools: true })
    apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')), libraryDir: env.lib, cobwebTokens: 600 })
    const byName = new Map(tools.map((t) => [t.name, t]))
    const exec = { agent: { session: { id: 'glue-q', header: { cwd: env.root } } } }
    const w1 = await byName.get('cobweb_write').execute(
      { path: 'procedures/cache.md', type: 'Procedure', title: '缓存一致性方案', description: '缓存怎么保持一致。', body: '缓存失效后再读。' },
      exec,
    )
    assert.equal(w1.ok, true, JSON.stringify(w1.issues ?? []))
    const w2 = await byName.get('cobweb_write').execute(
      { path: 'procedures/rollback.md', type: 'Procedure', title: '发布回滚流程', description: '发布失败时怎么回滚。', body: '回滚前先冻结发布。' },
      exec,
    )
    assert.equal(w2.ok, true, JSON.stringify(w2.issues ?? []))

    const mapSection = sections.find((s) => s.name === 'cobweb:map')
    assert.ok(mapSection, '应注册 cobweb:map 提示词段')
    const sessionOf = (events, { depth = 0 } = {}) => ({
      header: { cwd: env.root, delegationDepth: depth },
      snapshotEvents: () => events,
    })
    const userEvent = (seq, text) => ({ type: 'user/message', seq, data: { content: [{ type: 'text', text }] } })

    // 最后一条用户消息命中“发布回滚流程”；更早一条命中“缓存一致性方案”，不应抢走 query
    const withQuery = mapSection.text({
      agent: { session: sessionOf([userEvent(1, '缓存一致性怎么处理？'), userEvent(2, '发布回滚先做什么')]) },
    })
    assert.match(withQuery, /相关（当前消息词面命中，先看这些）：/)
    assert.match(withQuery, /- 发布回滚流程\[Procedure\]（标题命中）/)
    assert.doesNotMatch(withQuery, /- 缓存一致性方案\[Procedure\]（标题命中）/, '应使用最后一条用户消息，而不是更早的')

    // 没有用户消息 → 不出现相关片（与旧行为一致）
    const noMsg = mapSection.text({ agent: { session: sessionOf([]) } })
    assert.match(noMsg, /发布回滚流程/)
    assert.doesNotMatch(noMsg, /相关（当前消息词面命中/)

    // 子 agent：会话里即使有 user 消息也不传 query
    const sub = mapSection.text({ agent: { session: sessionOf([userEvent(1, '发布回滚先做什么')], { depth: 1 }) } })
    assert.doesNotMatch(sub, /相关（当前消息词面命中/)

    // 系统注入的 user 角色（source.kind 非 user）不算“当前用户消息”
    const systemUser = {
      type: 'user/message',
      seq: 3,
      data: { source: { kind: 'time-context' }, content: [{ type: 'text', text: '发布回滚先做什么' }] },
    }
    const sysOnly = mapSection.text({ agent: { session: sessionOf([systemUser]) } })
    assert.doesNotMatch(sysOnly, /相关（当前消息词面命中/)
  } finally {
    cleanupEnv(env)
  }
})

test('/cobweb viz cobweb：把项目自己的知识网渲染成图，渲染产物不进项目目录', async () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-proj-viz-'))
  const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-lib-viz-'))
  fs.writeFileSync(path.join(project, 'package.json'), '{}\n')
  const { ctx, registered } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-glue-')), libraryDir: lib })
  const cmd = registered.find((r) => r.name === 'scribe')
  const agent = { session: { header: { cwd: project } } }
  // 用模块直接建一条 cobweb 概念（避免依赖 ingest 的模型调用）
  const { writeConcept } = await import('../src/cobweb/index.js')
  writeConcept({
    webDir: path.join(project, 'cobweb'),
    projectRoot: project,
    rel: 'overview.md',
    meta: { type: 'Overview', title: '演示项目', description: '最小演示。' },
    body: '最小演示。',
    libraryDir: lib,
  })
  const r = await cmd.handler({ agent, rawInput: 'viz cobweb' })
  assert.equal(r.kind, 'success', r.text)
  assert.equal(fs.existsSync(r.text), true)
  assert.equal(r.text.startsWith(project), false, '渲染产物不写进项目')
  assert.match(fs.readFileSync(r.text, 'utf8'), /演示项目/)
})
