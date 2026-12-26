import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../index.js'

// 示例包可能没随包安装（精简发布），此时跳过这条用例
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const SAMPLE_INDEX = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'examples', 'agent-engineering', 'index.md')

// 接线测试：web 宿主和 skills 服务都是可选的，缺席时插件照常加载。
// 这里给它们假的实现，看注册出去的东西对不对——不测渲染细节（那个在 viz.test.js）。
function makeCtx({ text = '' } = {}) {
  const commands = []
  const routes = []
  const providers = []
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
        providers.push(create({ signal: new AbortController().signal, invalidate: () => {} }))
        return () => {}
      },
    },
  }
  const listeners = new Map()
  const ctx = {
    effect: (fn) => {
      fn()
    },
    // 会话事件：面板的蒸馏接口要按 session 找回活着的 agent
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
    systemPrompt: { section: () => () => {} },
    llm: {
      async *stream() {
        if (text) yield { type: 'text-delta', text }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
    inject: (deps, cb) => cb(child),
  }
  return { ctx, commands, routes, providers, emit: ctx.emit }
}

function tmpLibrary(packs = {}) {
  const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-web-'))
  for (const [slug, files] of Object.entries(packs)) {
    for (const [rel, content] of Object.entries(files)) {
      const full = path.join(lib, 'packs', slug, rel)
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(full, content, 'utf8')
    }
  }
  return lib
}

const CONCEPT = `---
type: Metric
title: 毛利率
description: 一句话。
generated:
  by: "process:test"
  at: "2026-12-01T00:00:00Z"
---

正文见 [另一条](../b.md)。
`

function setup(packs) {
  const lib = tmpLibrary(packs)
  const { ctx, commands, routes, providers } = makeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-')), libraryDir: lib, auto: false })
  return { lib, commands, routes, providers }
}

test('注册前缀路由：/okf/net 是 raw handler，其余是 resource；不再有 /okf/lib/report exact handler', () => {
  const { routes } = setup({})
  assert.deepEqual(routes.map((r) => r.path).sort(), [
    '/okf/dash',
    '/okf/entry',
    '/okf/lib',
    '/okf/net',
    '/okf/sample',
    '/okf/tokens.css',
    '/okf/viz',
  ])
  assert.ok(routes.every((r) => r.kind === 'prefix'))
  assert.equal(routes.some((r) => r.path === '/okf/lib/report'), false)
  // /okf/net 必须走 handler：DSH 的 resource 只答 GET/HEAD，POST /overlay 会到不了处理器。
  const net = routes.find((r) => r.path === '/okf/net')
  assert.equal(typeof net.handler, 'function', '/okf/net 应注册 raw handler')
  assert.equal(net.resource, undefined, '/okf/net 不能只给 resource')
  for (const r of routes.filter((x) => x.path !== '/okf/net')) {
    assert.equal(typeof r.resource, 'function', `${r.path} 仍走 resource`)
    assert.equal(r.handler, undefined, `${r.path} 不该注册 handler`)
  }
})

test('库里的包按包名取图：200 + HTML + 同源隔离头', async () => {
  const { routes } = setup({ demo: { 'a.md': CONCEPT, 'b.md': CONCEPT.replace('毛利率', '另一条') } })
  const res = await routes[0].resource(new Request('http://127.0.0.1:3080/okf/viz/demo'))
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type'), /text\/html/)
  const csp = res.headers.get('content-security-policy')
  assert.match(csp, /sandbox/)
  assert.doesNotMatch(csp, /allow-same-origin/)
  const html = await res.text()
  assert.match(html, /毛利率/)
})

test('示例包路由：随包安装，直接渲染，不花 token', async (t) => {
  if (!fs.existsSync(SAMPLE_INDEX)) return t.skip('没有随包安装的示例包')
  const { routes } = setup({})
  const route = routes.find((r) => r.path === '/okf/sample')
  assert.ok(route, '应注册 /okf/sample')
  const res = await route.resource(new Request('http://127.0.0.1:3080/okf/sample'))
  assert.equal(res.status, 200)
  assert.match(res.headers.get('content-type'), /text\/html/)
  const html = await res.text()
  assert.match(html, /Agent Engineering/)
  // 示例里那 881 条概念确实渲染出来了（抽一条标题核对，防的是"路由通了但读错目录"）
  assert.match(html, /HNSW/)
  // 和库里的图一样：不同源，脚本拿不到同源 API
  assert.match(res.headers.get('content-security-policy'), /sandbox/)
})

test('仪表盘：能打开，含包名；翻库会留下影响记录', async () => {
  // 仪表盘要扫库（collectDocs 只认带 index.md 的包），所以这份夹具比其他用例多一个索引
  const { lib, routes } = setup({
    demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'b.md': CONCEPT.replace('毛利率', '另一条') },
  })
  const dash = routes.find((r) => r.path === '/okf/dash')
  const res = await dash.resource(new Request('http://127.0.0.1:3080/okf/dash'))
  assert.equal(res.status, 200)
  const html = await res.text()
  assert.match(html, /<title>知识库/)
  assert.match(html, /demo/)
  // 页面里写清了边界：记录能证明"参与"，不能证明"因果"
  assert.match(html, /不能/)
  assert.match(res.headers.get('content-security-policy'), /sandbox/)
  assert.doesNotMatch(res.headers.get('content-security-policy'), /allow-same-origin/)

  const api = routes.find((r) => r.path === '/okf/lib')
  const ask = await api.resource(new Request('http://127.0.0.1:3080/okf/lib/ask?q=毛利率&top=5', { headers: { 'x-scribe': '1' } }))
  assert.equal(ask.status, 200)
  const log = fs.readFileSync(path.join(lib, '.state', 'influence.jsonl'), 'utf8')
  assert.match(log, /"kind":"ask"/)
  assert.match(log, /"q":"毛利率"/)
  // 命中的是标题与 key，不复制正文
  assert.match(log, /"key":"demo\/a.md"/)
  assert.doesNotMatch(log, /正文/)
})

test('仪表盘数据接口：给会话视图的标签页用，带包构成与停用区计数', async () => {
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT } })
  const api = routes.find((r) => r.path === '/okf/lib')
  const res = await api.resource(new Request('http://127.0.0.1:3080/okf/lib/dashboard'))
  assert.equal(res.status, 200)
  const data = await res.json()
  assert.equal(data.ok, true)
  assert.equal(data.packs.length, 1)
  assert.equal(data.packs[0].slug, 'demo')
  assert.deepEqual(data.packs[0].types, [{ type: 'Metric', count: 1 }])
  assert.ok(data.kpi && typeof data.kpi.todayRecall === 'number')
  assert.ok(Array.isArray(data.days) && data.days.length === 7)
})

test('子 agent 拿到定向入口；命中后全库地图让位，非子 agent 不受影响', async () => {
  const lib = tmpLibrary({ pkg: { 'index.md': '# pkg\n', 'a.md': CONCEPT.replace('毛利率', '函数调用') } })
  const { ctx, emit } = makeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-hint-out-')), libraryDir: lib, auto: false })

  const fakeAgentCtx = () => {
    const sections = {}
    return {
      sections,
      ctx: {
        effect: (fn) => {
          fn()
          return () => {}
        },
        systemPrompt: {
          section: (def) => {
            sections[def.name] = def
            return () => {
              delete sections[def.name]
            }
          },
        },
      },
    }
  }
  const sessionOf = (depth) => ({
    id: `s-${depth}`,
    header: { delegationDepth: depth },
    // seq 是必填的：turnsFromEvents 只认带序号的事件（真实日志里 seq 由宿主分配）
    snapshotEvents: () => [{ type: 'user/message', seq: 1, data: { content: [{ type: 'text', text: '函数调用怎么用' }] } }],
  })

  const child = fakeAgentCtx()
  emit('agent/created', { agent: { session: sessionOf(1), ctx: child.ctx } })
  assert.ok(child.sections['scribe:library'], '子 agent 应注册定向段')
  const text = child.sections['scribe:library'].text()
  assert.match(text, /pkg/)
  assert.match(text, /index\.md/)
  // 命中之后地图不再重复占上下文
  assert.equal(child.sections['scribe:library-map'].text(), '')

  // 主 agent 不进这条路：它走全局段
  const main = fakeAgentCtx()
  emit('agent/created', { agent: { session: sessionOf(0), ctx: main.ctx } })
  assert.equal(main.sections['scribe:library'], undefined)
})

test('没登记的名字一律 404，路径拼不进来', async () => {
  const { routes } = setup({ demo: { 'a.md': CONCEPT } })
  for (const p of ['/okf/viz/nope', '/okf/viz/', '/okf/viz/..%2f..%2fetc', '/okf/viz/..', '/okf/viz/%2e%2e']) {
    const res = await routes[0].resource(new Request(`http://127.0.0.1:3080${p}`))
    assert.equal(res.status, 404, p)
  }
})

test('停用的包也能看：图是读，不是召回', async () => {
  const lib = tmpLibrary({ demo: { 'a.md': CONCEPT } })
  // 挪进 disabled/
  fs.mkdirSync(path.join(lib, 'disabled'))
  fs.renameSync(path.join(lib, 'packs', 'demo'), path.join(lib, 'disabled', 'demo'))
  const { ctx, routes } = makeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-')), libraryDir: lib, auto: false })
  const res = await routes[0].resource(new Request('http://127.0.0.1:3080/okf/viz/demo'))
  assert.equal(res.status, 200)
})

test('/cobweb viz 回同源 URL；--out 回文件路径', async () => {
  const { commands } = setup({ demo: { 'a.md': CONCEPT } })
  const handler = commands[0].handler
  const r = await handler({ agent: {}, rawInput: 'viz demo' })
  assert.equal(r.kind, 'success')
  assert.equal(r.text, 'http://127.0.0.1:3080/okf/viz/demo')

  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'viz-out-')), 'x.html')
  const r2 = await handler({ agent: {}, rawInput: `viz demo --out ${out}` })
  assert.equal(r2.text, out)
  assert.ok(fs.existsSync(out))
})

test('viz 对不存在的包/空的产出给错误，不抛', async () => {
  const { commands } = setup({})
  const handler = commands[0].handler
  const r = await handler({ agent: {}, rawInput: 'viz 不存在的包' })
  assert.equal(r.kind, 'error')
  const r2 = await handler({ agent: {}, rawInput: 'viz' })
  assert.equal(r2.kind, 'error')
  assert.match(r2.text, /还没有概念/)
})

test('注册两个 skill：cobweb 与 memory，正文去掉 frontmatter', async () => {
  const { providers } = setup({})
  assert.equal(providers.length, 1)
  assert.equal(providers[0].name, 'dsh-cobweb')
  const list = await providers[0].list({})
  assert.deepEqual(
    list.map((c) => c.name),
    ['cobweb', 'memory'],
  )
  assert.equal(list[0].rank, 600)
  assert.equal(list[1].rank, 600)
  const c = await providers[0].get(list[0], {})
  assert.doesNotMatch(c.content, /^---/)
  assert.match(c.content, /项目知识网/)
  assert.match(c.content, /七类概念/)
  assert.match(c.content, /不设计验收/)

  const m = await providers[0].get(list[1], {})
  assert.equal(m.name, 'memory')
  assert.match(m.description, /通用记忆/)
  assert.match(m.description, /人工确认/)
  assert.match(m.description, /设置 → 记忆/)
  assert.doesNotMatch(m.content, /^---/)
  assert.match(m.content, /# 通用记忆（memory）/)
  for (const tool of ['memory_search', 'memory_read', 'memory_write', 'memory_forget', 'memory_status', 'memory_review']) {
    assert.match(m.content, new RegExp(tool))
  }
  assert.match(m.content, /先读后写/)
  assert.match(m.content, /candidate/)
  assert.match(m.content, /设置 → 记忆/)
  assert.match(m.content, /只由人执行/)
  assert.match(m.content, /不存凭据/)
  assert.match(m.content, /确定性摘录/)
  // 指南不把未实现/限制说成已完成，也不写验收口吻
  assert.match(m.content, /未接线/)
  assert.doesNotMatch(m.content, /验收|签字|通过率/)
})

test('/cobweb ingest 走通：读文件、写概念、说清楚写了几条', async () => {
  const lib = tmpLibrary({})
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-'))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-'))
  const doc = path.join(dir, 'note.md')
  const line = '覆盖率闸门以 0.5 为下限，低于它判失败，这条规则由代码执行。'
  fs.writeFileSync(doc, `# 说明\n\n${line}${'补充说明。'.repeat(80)}\n`, 'utf8')
  const claim = {
    kind: 'fact',
    title: '闸门下限',
    statement: line,
    quote: line,
    speaker: 'document',
    certainty: 'certain',
  }
  const { ctx, commands } = makeCtx({ text: JSON.stringify({ claims: [claim] }) })
  apply(ctx, { bundleDir: root, libraryDir: lib, auto: false })

  const r = await commands[0].handler({ agent: {}, rawInput: `ingest ${doc}` })
  assert.equal(r.kind, 'success', r.text)
  assert.match(r.text, /新增 1 条/)
  assert.ok(fs.existsSync(path.join(root, 'facts', '闸门下限.md')))
  assert.doesNotMatch(r.text, /本次只处理了|未完成|失败段|warning：/, '完整跑完不应报截断/失败')
})

test('/cobweb ingest 截断：成功文本显式报“本次只处理了 N/total 段，未完成；再次运行会从下一段继续”+ warning；再跑一次续完', async () => {
  const lib = tmpLibrary({})
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-'))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-'))
  const doc = path.join(dir, 'long.md')
  // 26 个 >400 字的小节：默认 maxSections=24 → 首次只处理 24 段，剩 2 段未处理（truncated）
  const longDoc = Array.from({ length: 26 }, (_, i) => `## 第 ${i + 1} 节\n\n${'这一段讲第三件事。'.repeat(60)}`).join('\n\n') + '\n'
  fs.writeFileSync(doc, longDoc, 'utf8')
  const { ctx, commands } = makeCtx({ text: '{"claims":[]}' })
  apply(ctx, { bundleDir: root, libraryDir: lib, auto: false })

  const r = await commands[0].handler({ agent: {}, rawInput: `ingest ${doc}` })
  assert.equal(r.kind, 'success', r.text)
  assert.match(r.text, /本次只处理了 24\/26 段，未完成；再次运行会从下一段继续/)
  assert.match(r.text, /warning：/)
  assert.match(r.text, /maxSections|未处理完|续跑/, 'ingest 自己的 warning 也要露出来')

  // 同一文档再喂：只续跑剩下 2 段；完成后不再报未完成
  const r2 = await commands[0].handler({ agent: {}, rawInput: `ingest ${doc}` })
  assert.equal(r2.kind, 'success', r2.text)
  assert.doesNotMatch(r2.text, /本次只处理了|未完成|warning：/)
  assert.match(r2.text, /2 段/, '第二次只处理剩下的 2 段')
})

test('/cobweb ingest 失败段：显式报失败段与“再次运行会重试”，不只藏在 r.failures 里', async () => {
  const lib = tmpLibrary({})
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-'))
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-'))
  const doc = path.join(dir, 'two.md')
  // 两段都 >400 字，不会被合并；第 2 段模型调用抛错 → failed_sections=[2]，truncated=false
  fs.writeFileSync(doc, `## 一\n\n${'甲'.repeat(450)}\n\n## 二\n\n${'乙'.repeat(450)}\n`, 'utf8')
  const { ctx, commands } = makeCtx({ text: '{"claims":[]}' })
  let calls = 0
  ctx.llm.stream = async function* () {
    calls += 1
    if (calls >= 2) throw new Error('模拟第 2 段调用失败')
    yield { type: 'text-delta', text: '{"claims":[]}' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
  apply(ctx, { bundleDir: root, libraryDir: lib, auto: false })

  const r = await commands[0].handler({ agent: {}, rawInput: `ingest ${doc}` })
  assert.equal(r.kind, 'success', r.text)
  assert.match(r.text, /本次只处理了 1\/2 段，未完成；再次运行会从下一段继续/)
  assert.match(r.text, /warning：/)
  assert.match(r.text, /失败段：2（未完成；再次运行会重试这些段）/)
  assert.match(r.text, /再次运行会重试/)
  // 旧的失败详情仍在（不是二选一）
  assert.match(r.text, /有 1 段没过闸：E_CALL 模拟第 2 段调用失败/)
})

// ---- 面板的数据通道：HTTP，不走命令总线（走命令会在对话里留记录）

function libRoute(packs = {}) {
  const lib = tmpLibrary(packs)
  const { ctx, routes } = makeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-')), libraryDir: lib, auto: false })
  const route = routes.find((r) => r.path === '/okf/lib')
  assert.ok(route, '应当注册 /okf/lib')
  const call = (path, headers = {}) => route.resource(new Request(`http://127.0.0.1:3080${path}`, { headers }))
  return { lib, route, call }
}

test('面板：state 一次给出四处结构', async () => {
  const { call } = libRoute({ demo: { 'a.md': CONCEPT, 'b.md': CONCEPT.replace('毛利率', '另一条') } })
  const res = await call('/okf/lib?session=abc')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(Array.isArray(body.local))
  assert.ok(Array.isArray(body.downloads))
  assert.equal(body.packs.length, 1)
  assert.equal(body.packs[0].enabled, true)
  assert.equal(body.recall.on, false)
})

test('面板：show 给概念清单，未知包 404', async () => {
  const { call } = libRoute({ demo: { 'a.md': CONCEPT } })
  const body = await (await call('/okf/lib/show?slug=demo')).json()
  assert.equal(body.concepts.length, 1)
  assert.equal(body.concepts[0].tier, 'unverified')
  const missing = await call('/okf/lib/show?slug=nope')
  assert.equal(missing.status, 404)
})

test('面板：写动作必须带 x-scribe 头（跨站请求设不了自定义头）', async () => {
  const { call } = libRoute({ demo: { 'a.md': CONCEPT } })
  const denied = await call('/okf/lib/act?op2=disable&slug=demo')
  assert.equal(denied.status, 403)
  const ok = await call('/okf/lib/act?op2=disable&slug=demo', { 'x-scribe': '1' })
  assert.equal(ok.status, 200)
  assert.equal((await ok.json()).ok, true)
})

test('面板：/okf/lib 的 ask/concept/eval 虽走 GET，但写账本/全库扫描，也要求 x-scribe:1（无头 403 且不落账）', async () => {
  const { lib, call } = libRoute({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT } })
  const paths = ['/okf/lib/ask?q=' + encodeURIComponent('毛利率') + '&top=5&lexical=1', '/okf/lib/concept?key=demo%2Fa.md', '/okf/lib/eval']
  for (const p of paths) {
    const denied = await call(p)
    assert.equal(denied.status, 403, `${p} 无头应 403`)
    const body = await denied.json()
    assert.equal(body.ok, false)
    assert.match(body.text, /动作头/)
  }
  assert.equal(fs.existsSync(path.join(lib, '.state', 'influence.jsonl')), false, '403 不得写账本')
  for (const p of paths) {
    const ok = await call(p, { 'x-scribe': '1' })
    assert.equal(ok.status, 200, `${p} 带头应 200`)
    assert.equal((await ok.json()).ok, true, p)
  }
  assert.equal(fs.existsSync(path.join(lib, '.state', 'influence.jsonl')), true, '带头后 ask/concept 记账本')
})

test('面板：停用/启用通过 HTTP 也是挪目录', async () => {
  const { lib, call } = libRoute({ demo: { 'a.md': CONCEPT } })
  await call('/okf/lib/act?op2=disable&slug=demo', { 'x-scribe': '1' })
  assert.ok(!fs.existsSync(path.join(lib, 'packs', 'demo')))
  assert.ok(fs.existsSync(path.join(lib, 'disabled', 'demo')))
  await call('/okf/lib/act?op2=enable&slug=demo', { 'x-scribe': '1' })
  assert.ok(fs.existsSync(path.join(lib, 'packs', 'demo')))
})

test('面板：目录搜索走缓存，不联网也能答', async () => {
  const { lib, call } = libRoute({})
  fs.mkdirSync(path.join(lib, '.state'), { recursive: true })
  fs.writeFileSync(
    path.join(lib, '.state', 'catalog.json'),
    JSON.stringify({ at: Date.now(), total: 1, bundles: [{ slug: 'demo', name: 'demo', description: '一句话', stars: 5, repo: 'https://github.com/x/demo', tags: [], version: '0.3', license: 'MIT' }] }),
  )
  const body = await (await call('/okf/lib/catalog?q=demo')).json()
  assert.equal(body.rows.length, 1)
  assert.equal(body.rows[0].slug, 'demo')
})

test('面板：删除返回回收站 id，撤销把它放回去', async () => {
  const { lib, call } = libRoute({ demo: { 'a.md': CONCEPT } })
  // 把包挪进下载区：面板只允许删下载区的东西
  fs.mkdirSync(path.join(lib, 'downloads'), { recursive: true })
  fs.renameSync(path.join(lib, 'packs', 'demo'), path.join(lib, 'downloads', 'demo'))

  const dropped = await (await call('/okf/lib/act?op2=drop&slug=demo', { 'x-scribe': '1' })).json()
  assert.equal(dropped.ok, true)
  assert.ok(dropped.undo?.id, '删除要带回撤销用的 id')
  assert.equal(fs.existsSync(path.join(lib, 'downloads', 'demo')), false)

  const back = await (await call(`/okf/lib/act?op2=restore&id=${encodeURIComponent(dropped.undo.id)}`, { 'x-scribe': '1' })).json()
  assert.equal(back.ok, true)
  assert.ok(fs.existsSync(path.join(lib, 'downloads', 'demo', 'a.md')))
})

test('面板：对账只看不写', async () => {
  const { lib, call } = libRoute({ demo: { 'a.md': CONCEPT } })
  // 让这个包在配置的笔记目录里有一条笔记
  const notes = path.join(lib, 'notes')
  fs.mkdirSync(path.join(notes, 'concepts'), { recursive: true })
  fs.writeFileSync(path.join(notes, 'a.md'), '# 我自己写的\n', 'utf8')

  const body = await (await call('/okf/lib/act?op2=notes&slug=demo', { 'x-scribe': '1' })).json()
  assert.equal(body.ok, true)
  assert.match(body.text, /笔记对账/)
  assert.match(body.text, /你改过/)
  assert.equal(fs.readFileSync(path.join(notes, 'a.md'), 'utf8'), '# 我自己写的\n', '对账不写文件')
})

// 蓝图夹具：两张槽、一组取值、一条失败记录。验收列必须是判据（不是一句愿望）。
const BLUEPRINT = `---
type: Blueprint
title: 测试族
family: demo-family
status: draft
roles: [a, b]
derived_from: [../cases/c1.md, ../cases/c2.md]
---

## 槽（骨架）

| 槽 | 类型 | 依赖 | 输入 | 输出 | 不变量 | 验收 | 变体 |
|---|---|---|---|---|---|---|---|
| a | artifact | — | 源码 | 清单 | 清单能落到代码位置 | unlocated_items == 0 | 必选 |
| b | role | a | 清单 | 结论 | 结论必须带数字 | stable_without_prerelease == 0 | 必选 |

## 取值（分叉记录）

| 槽 | 案例 | 值 |
|---|---|---|
| a | c1 | 清单 3 条 |

## 失败（事故记录）

| 槽 | 症状 | 原因 | 怎么发现 | 代价 |
|---|---|---|---|---|
| a | 假绿 | 吞异常 | 审计 | 返工 |
`

test('展开包就能看到它下面的蓝图：蓝图属于包，不单独占一块', async () => {
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'blueprints/f.md': BLUEPRINT } })
  const body = await (await routes.find((r) => r.path === '/okf/lib').resource(new Request('http://127.0.0.1:3080/okf/lib/show?slug=demo'))).json()
  assert.equal(body.blueprints.length, 1, '蓝图挂在这个包下')
  assert.equal(body.blueprints[0].family, 'demo-family')
  assert.equal(body.blueprints[0].slots.length, 2)
  // 没跑过填充：全算缺口，不编分数
  assert.deepEqual(body.blueprints[0].gaps, ['a', 'b'])
  assert.equal(body.blueprints[0].slots[0].fill, null)
})
test('仪表盘把蓝图收进包卡片：不再单独占一块，点开才看', async () => {
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'blueprints/f.md': BLUEPRINT } })
  const html = await (await routes.find((r) => r.path === '/okf/dash').resource(new Request('http://127.0.0.1:3080/okf/dash'))).text()
  // 卡片是浏览器侧画的，服务端只吐数据：核对数据里有这个包的蓝图
  assert.match(html, /"blueprints":\[/, '包数据里带上蓝图')
  assert.match(html, /测试族/, '展开区里有蓝图的标题')
  assert.doesNotMatch(html, /id="bp-card"/, '不再有独立的蓝图分区')
})
test('包展开带上材料与失败史：点开槽才看得到', async () => {
  const { lib, routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'blueprints/f.md': BLUEPRINT } })
  const stateDir = path.join(lib, 'packs', '.scribe', 'demo')
  fs.mkdirSync(stateDir, { recursive: true })
  // 材料路径要真的存在，否则会被当作"出处已不在"过滤掉
  fs.writeFileSync(path.join(lib, 'packs', 'x.md'), '# x\n')
  fs.writeFileSync(path.join(lib, 'packs', 'z.md'), '# z\n')
  fs.writeFileSync(
    path.join(stateDir, 'slot-index.json'),
    JSON.stringify({
      family: 'demo-family',
      slots: { 'demo-family/a': { top_score: 0.85, constraints: [{ title: '相关约束', path: 'x.md', score: 0.85 }], facts: [{ title: '噪声', path: 'z.md', score: 0.3 }] } },
    }),
  )
  const body = await (await routes.find((r) => r.path === '/okf/lib').resource(new Request('http://127.0.0.1:3080/okf/lib/show?slug=demo'))).json()
  const a = body.blueprints[0].slots[0]
  assert.equal(a.materials.length, 1)
  assert.equal(a.materials[0].title, '相关约束')
  assert.equal(a.weak, 1, '低分候选只报个数')
  assert.equal(a.failures.length, 1, '失败史按槽归位')
})
test('仪表盘时间线：本会话注入/翻库按时间排出来，别的会话不混进来', async () => {
  const { lib, routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT } })
  fs.mkdirSync(path.join(lib, '.state'), { recursive: true })
  const now = Date.now()
  fs.writeFileSync(
    path.join(lib, '.state', 'influence.jsonl'),
    [
      { ts: now - 60000, kind: 'recall', session: 'S', tokens: 57 },
      { ts: now, kind: 'ask', session: 'S', q: '蓝图', hits: [{ key: 'demo/a.md', title: '毛利率' }] },
      { ts: now, kind: 'ask', session: 'OTHER', q: '别人的', hits: [] },
    ].map((e) => JSON.stringify(e)).join('\n') + '\n',
  )
  const html = await (await routes.find((r) => r.path === '/okf/dash').resource(new Request('http://127.0.0.1:3080/okf/dash?session=S'))).text()
  assert.match(html, /本会话时间线/)
  assert.match(html, /系统提示词注入 · 1 次 · 约 57 token/)
  assert.match(html, /「蓝图」→ 命中 1/)
  assert.doesNotMatch(html, /「别人的」/)
})


// ── 项目接口：UI 上"新建 → 推进 → 看见停在哪儿"的数据通道 ──────────────
const CASE_X = (id) => `---
type: Case
title: 案例 ${id}
family: legacy
status: draft
source: { kind: paper, resource: https://example.org/${id}, verifiability: public }
envelope: { wall_clock: 1h }
parts:
  - id: ${id}
    role: source-inventory
    impl: { human: 1 }
failures:
  - { where: ${id}, symptom: 坏, cause: 因, detection: 怎么发现, cost: 代价 }
checks:
  - { claim: x, criterion: ">= 1" }
sources: [ { id: s1, resource: https://example.org/${id} } ]
---

正文[^s1]

[^s1]: https://example.org/${id}
`

const BP_X = `---
type: Blueprint
title: 存量系统改造
family: legacy
status: draft
derived_from: [../cases/c1.md, ../cases/c2.md]
evidence_mix: { paper: 2 }
roles: [source-inventory]
---

## 槽（骨架）

| 槽 | 类型 | 依赖 | 输入 | 输出 | 不变量 | 验收 | 变体 |
|---|---|---|---|---|---|---|---|
| source-inventory | artifact | — | 源码 | 清单 | 清单要能落到代码位置 | unlocated_items == 0 | 必选 |

## 实现（件）

| 槽 | 件 | 形态 | 位置 | 契约 | 替换 |
|---|---|---|---|---|---|
| source-inventory | 清单 | data | inventory/清单.md | 收 源码 → 给 清单 | 可替换: 人工 / 脚本 |

## 取值（分叉记录）

| 槽 | 案例 | 值 |
|---|---|---|
| source-inventory | c1 | 清单 3 条 |
| source-inventory | c2 | 清单 5 条 |

## 失败（事故记录）

| 槽 | 症状 | 原因 | 怎么发现 | 代价 |
|---|---|---|---|---|
| source-inventory | 清单没落点 | 只抄 README | 逐条对账 | 返工 |
`

function projectLib() {
  return setup({
    demo: {
      'index.md': '---\ntitle: demo\nokf_version: "0.3"\n---\n\n# demo\n',
      'cases/c1.md': CASE_X('c1'),
      'cases/c2.md': CASE_X('c2'),
      'blueprints/legacy.md': BP_X,
    },
  })
}

const projRoute = (routes) => routes.find((r) => r.path === '/okf/lib')

test('翻库：词面对不上时返回 hint，说得清"这不是排序问题"', async () => {
  // 包目录必须带 index.md，collectDocs 才认（和插件其它地方的启用判据一致）
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'b.md': CONCEPT.replace('毛利率', '另一条') } })
  const lib = routes.find((r) => r.path === '/okf/lib')
  const ask = async (query) => {
    // op 取自路径，不是 query（/okf/lib?op=ask 会被当成 state 首页）；ask 写账本，要求 x-scribe:1
    const res = await lib.resource(new Request(`http://127.0.0.1:3080/okf/lib/ask?q=${encodeURIComponent(query)}&top=5`, { headers: { 'x-scribe': '1' } }))
    return res.json()
  }
  // 命中得上的：不该提示
  const good = await ask('毛利率')
  assert.ok((good.rows ?? []).length > 0)
  assert.equal(good.hint, null)
  // 零重叠的一问：给 hint，并列出库里没有的词
  const bad = await ask('为什么把终端直接交给它敲命令会出事')
  assert.ok(bad.hint, '零重叠的查询应返回 hint')
  assert.ok(bad.hint.oovCount > 0)
  assert.match(bad.hint.text, /对不上/)
})

test('翻库：装了语义层就用混合，且 ?lexical=1 能退回词面', async () => {
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT, 'b.md': CONCEPT.replace('毛利率', '另一条') } })
  const lib = routes.find((r) => r.path === '/okf/lib')
  const ask = async (qs) => (await lib.resource(new Request(`http://127.0.0.1:3080/okf/lib/ask?${qs}`, { headers: { 'x-scribe': '1' } }))).json()
  // 测试环境没装可选依赖：dense 必须是 null，不能因为缺席就报错
  const plain = await ask('q=' + encodeURIComponent('毛利率'))
  assert.equal(plain.dense, null)
  assert.ok((plain.rows ?? []).length > 0)
  const forced = await ask('lexical=1&q=' + encodeURIComponent('毛利率'))
  assert.equal(forced.dense, null)
  assert.ok((forced.rows ?? []).length > 0)
})

test('多库：一个进程里按 ?library= 切库，互不影响', async () => {
  const libA = tmpLibrary({ demo: { 'index.md': '# a\n', 'a.md': CONCEPT } })
  const libB = tmpLibrary({ work: { 'index.md': '# b\n', 'b.md': CONCEPT.replace('毛利率', '周转率') } })
  const { ctx, routes } = makeCtx()
  apply(ctx, {
    bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-')),
    libraries: [
      { id: 'alpha', name: '甲库', path: libA },
      { id: 'beta', name: '乙库', path: libB },
    ],
    auto: false,
  })
  const route = routes.find((r) => r.path === '/okf/lib')
  const call = (qs) => route.resource(new Request(`http://127.0.0.1:3080/okf/lib${qs}`)).then((r) => r.json())

  const a = await call('?library=alpha')
  assert.equal(a.library, libA)
  assert.deepEqual(a.libraries.map((l) => l.id), ['alpha', 'beta'])
  assert.deepEqual(a.packs.map((p) => p.slug), ['demo'])
  assert.equal(a.libraries.find((l) => l.current).id, 'alpha')

  const b = await call('?library=beta')
  assert.equal(b.library, libB)
  assert.deepEqual(b.packs.map((p) => p.slug), ['work'])

  // 不带参数 = 第一个库；认不出的 id 也回第一个，不该整页报错
  const none = await call('')
  assert.equal(none.library, libA)
  const bogus = await call('?library=不存在')
  assert.equal(bogus.library, libA)
})


// ── P5：/okf/net 路由接线（处理器契约在 test/net-api.test.js；这里只守 index.js 接到与 dash 保留） ──

// 把 route.handler 挂到真实 node:http 服务上：验证“POST 真的到处理器”，而不是靠 resource 假答。
async function mountRaw(route) {
  assert.equal(typeof route.handler, 'function', 'route 应提供 raw handler')
  assert.equal(route.resource, undefined, 'raw handler 路由不应再挂 resource')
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

test('/okf/net：raw handler 收到真实 POST；无 x-scribe 403；有头可读 state；只读端点 POST 405；HEAD 无 body', async () => {
  // 用临时状态目录：state 的绑定/项目读的是 $DSH_COBWEB_STATE_DIR，不能依赖本机真实状态
  const oldState = process.env.DSH_COBWEB_STATE_DIR
  const stDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-net-state-'))
  process.env.DSH_COBWEB_STATE_DIR = stDir
  let net
  try {
    const { routes } = setup({})
    const route = routes.find((r) => r.path === '/okf/net')
    assert.ok(route, '应注册 /okf/net 前缀路由')
    assert.equal(route.kind, 'prefix')
    assert.equal(typeof route.handler, 'function', '应注册 raw handler')
    net = await mountRaw(route)

    // 无动作头 → 403 E_FORBIDDEN（防跨站刷 activity/读本地数据）
    const noHeader = await net.request('/okf/net/state')
    assert.equal(noHeader.status, 403)
    const noHeaderJson = await noHeader.json()
    assert.equal(noHeaderJson.ok, false)
    assert.equal(noHeaderJson.error.code, 'E_FORBIDDEN')

    // 带 x-scribe:1 → 200；即使没有库/项目也能 bootstrap（state 不记 activity、不写文件）
    const stateRes = await net.request('/okf/net/state', { headers: { 'x-scribe': '1' } })
    assert.equal(stateRes.status, 200)
    const state = await stateRes.json()
    assert.equal(state.schema, 'dsh-cobweb/net@1')
    assert.equal(state.ok, true)
    assert.equal(state.resolution.source, 'none')
    assert.equal(state.current, null)
    assert.ok(Array.isArray(state.projects))
    assert.ok(state.counts && typeof state.counts.cases === 'number')

    // HEAD 同状态码与 JSON 头，但正文必须为空
    const headRes = await net.request('/okf/net/state', { method: 'HEAD', headers: { 'x-scribe': '1' } })
    assert.equal(headRes.status, 200)
    assert.match(headRes.headers.get('content-type'), /application\/json/)
    assert.equal(await headRes.text(), '')

    // 只读端点 POST → 405（说明 POST 进到了处理器，而不是被宿主的 resource 层先 405）
    const badPost = await net.request('/okf/net/state', {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(badPost.status, 405)
    assert.equal((await badPost.json()).error.code, 'E_METHOD')

    // overlay POST 缺 x-scribe → 403；带 x-scribe 的 bad shape 到业务层 400（不是 405）
    const ov403 = await net.request('/okf/net/overlay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(ov403.status, 403)
    const ov400 = await net.request('/okf/net/overlay', {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body: '{}',
    })
    assert.equal(ov400.status, 400)
    const ov400Body = await ov400.json()
    assert.equal(ov400Body.ok, false)
    assert.notEqual(ov400Body.error.code, 'E_METHOD')

    const nf = await net.request('/okf/net/nope', { headers: { 'x-scribe': '1' } })
    assert.equal(nf.status, 404)
  } finally {
    try {
      await net?.close()
    } catch {
      /* ignore */
    }
    if (oldState === undefined) delete process.env.DSH_COBWEB_STATE_DIR
    else process.env.DSH_COBWEB_STATE_DIR = oldState
    try { fs.rmSync(stDir, { recursive: true, force: true }) } catch {}
  }
})

test('/okf/net：错误响应是 JSON（不回 HTML/堆栈）；x-scribe 头+路径前缀都归处理器', async () => {
  const { routes } = setup({})
  const route = routes.find((r) => r.path === '/okf/net')
  const net = await mountRaw(route)
  try {
    const res = await net.request('/okf/net/case?ref=case:c-0000000000', { headers: { 'x-scribe': '1' } })
    assert.equal(res.status, 404)
    assert.match(res.headers.get('content-type'), /application\/json/)
    const body = await res.json()
    assert.equal(body.ok, false)
    assert.equal(body.error.code, 'E_NOT_FOUND')
    assert.equal('stack' in body.error, false)
  } finally {
    await net.close()
  }
})

test('/okf/dash 保留一版（deprecated）：路由与 HTML 仍在；客户端不再引用 /okf/dash', async () => {
  const { routes } = setup({ demo: { 'index.md': '# demo\n', 'a.md': CONCEPT } })
  const dash = routes.find((r) => r.path === '/okf/dash')
  assert.ok(dash, '本版保留 /okf/dash 路由（书签/旧链接可开）')
  const res = await dash.resource(new Request('http://127.0.0.1:3080/okf/dash'))
  assert.equal(res.status, 200)
  assert.match(await res.text(), /<title>知识库/)
  // 客户端已原生五页：不再拼 /okf/dash、不再内嵌 iframe、不再调 dashboard 接口
  const client = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
  assert.doesNotMatch(client, /\/okf\/dash/)
  assert.doesNotMatch(client, /iframe/i)
  assert.doesNotMatch(client, /api\.dashboard|dashboard:/)
})

test('/okf/net：多库按 ?library= 切库（走 index.js 的 withLibrary）；state 的 library 列表与当前库随之变化', async () => {
  const oldState = process.env.DSH_COBWEB_STATE_DIR
  const stDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-net-state-'))
  process.env.DSH_COBWEB_STATE_DIR = stDir
  let net
  try {
    const libA = tmpLibrary({ alpha: { 'index.md': '# a\n', 'a.md': CONCEPT } })
    const libB = tmpLibrary({ beta: { 'index.md': '# b\n', 'b.md': CONCEPT.replace('毛利率', '周转率') } })
    const { ctx, routes } = makeCtx()
    apply(ctx, {
      bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-out-')),
      libraries: [
        { id: 'alpha', name: '甲库', path: libA },
        { id: 'beta', name: '乙库', path: libB },
      ],
      auto: false,
    })
    const route = routes.find((r) => r.path === '/okf/net')
    net = await mountRaw(route)
    const call = (qs) =>
      net.request(`/okf/net/state${qs}`, { headers: { 'x-scribe': '1' } }).then((r) => r.json())

    const a = await call('?library=alpha')
    assert.equal(a.ok, true)
    assert.equal(a.library.id, 'alpha')
    assert.equal(a.library.libraries.find((l) => l.current).id, 'alpha')
    assert.deepEqual(a.library.libraries.map((l) => l.id), ['alpha', 'beta'])

    const b = await call('?library=beta')
    assert.equal(b.library.id, 'beta')
    assert.equal(b.library.libraries.find((l) => l.current).id, 'beta')

    // 不带参数 = 默认取第一个库（与 /okf/lib 的 multi-lib 语义一致）
    const none = await call('')
    assert.equal(none.library.id, 'alpha')
  } finally {
    try {
      await net?.close()
    } catch {
      /* ignore */
    }
    if (oldState === undefined) delete process.env.DSH_COBWEB_STATE_DIR
    else process.env.DSH_COBWEB_STATE_DIR = oldState
    try {
      fs.rmSync(stDir, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
})
