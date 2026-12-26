// /okf/entry 只读条目页契约测试（task-42）。
//
// 直接测 createEntryHandler（不依赖 index.js 路由），全部用临时项目/库/状态目录：
//   - 项目：cobweb/ 概念 + 决策 + anchors + basis + registry（含一个缺失 root 的项目）；
//   - 库：demo 包（理论概念 + 相对链接）、旧式案例 old-a（sidecar 推断 question_keys 证据对象）、
//     新式案例 c-aaaaaaaaaa（决定 d1 + 锚点 a1）；
//   - 覆盖：项目/案例/理论各种 ref、链接保留与解析、[object Object] 回归、XSS、400/404/405/HEAD、
//     安全头、无 x-scribe、只读/不记 activity/不泄露路径与堆栈。
//
// 不写真实 ~/okf-lib、cobweb/、~/.local/state；测试之间共享只读 fixture（所有请求只读）。

import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { setupEnv, cleanupEnv, readActivityRows } from './cobweb-env.mjs'
import { writeRegistry, writeBindings } from '../src/cobweb/state.js'
import { legacyCaseId, packDigest } from '../src/cobweb/ids.js'
import { createEntryHandler } from '../src/net/entry.js'

const PID = 'p-11111111-1111-4111-8111-111111111111'
const MISSING_PID = 'p-22222222-2222-4222-8222-222222222222'
const LIB_ID = 'demo-lib'
const NEW_CASE = 'c-aaaaaaaaaa'
const LEGACY_ID = legacyCaseId('demo', 'cases/old-a.md')
const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

const env = setupEnv()
let handler
let digest
let legacyLine
let legacyQuote = '旧式案例正文：用于验证证据对象和问题键的渲染。'

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function hashTree(dir) {
  const out = {}
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue
      const abs = path.join(d, ent.name)
      if (ent.isDirectory()) walk(abs)
      else if (ent.isFile()) out[path.relative(dir, abs)] = fs.readFileSync(abs).toString('base64')
    }
  }
  if (fs.existsSync(dir)) walk(dir)
  return out
}

// 带上下文的条目地址；href 属性里 & 转义成 &amp;，与页面输出一致。
function hrefOf(ref, { project = PID, library = LIB_ID, theme = 'dark' } = {}) {
  const q = new URLSearchParams()
  q.set('ref', ref)
  if (project) q.set('project', project)
  if (library) q.set('library', library)
  if (theme) q.set('theme', theme)
  return `/okf/entry?${q.toString()}`.replace(/&/g, '&amp;')
}

function queryOf(ref, { project = PID, library = LIB_ID, theme = 'dark' } = {}) {
  const q = new URLSearchParams()
  if (ref != null) q.set('ref', ref)
  if (project) q.set('project', project)
  if (library) q.set('library', library)
  if (theme) q.set('theme', theme)
  return `/okf/entry?${q.toString()}`
}

async function get(url, method = 'GET') {
  const res = await handler({ method, url })
  const html = method === 'HEAD' ? '' : await res.text()
  return { res, html, status: res.status }
}

before(() => {
  // 旧式案例：加一段正文作为 sidecar 证据引文，并写 annotations（question_keys 证据是对象数组）。
  const oldFile = path.join(env.packDir, 'cases', 'old-a.md')
  fs.appendFileSync(oldFile, `\n${legacyQuote}\n`)
  legacyLine = fs.readFileSync(oldFile, 'utf8').split('\n').indexOf(legacyQuote) + 1
  assert.ok(legacyLine > 0)
  w(
    path.join(env.lib, 'cases', 'annotations.json'),
    JSON.stringify(
      {
        schema: 'dsh-cobweb/annotations@1',
        generated_at: '2026-12-19T12:30:00.000Z',
        cases: [
          {
            case_ref: 'demo/cases/old-a.md',
            question_keys: [
              {
                key: 'demo.legacy_evidence',
                evidence: [{ at: `cases/old-a.md#L${legacyLine}`, quote: legacyQuote }],
                inferred: true,
                by: 'ai:fixture',
                annotated_at: '2026-12-19T12:30:00.000Z',
              },
            ],
          },
        ],
      },
      null,
      2,
    ) + '\n',
  )

  // 理论包：加一条 Fact 概念，并在 procedures/foo.md 里放可解析/不可解析的相对链接；摘要最后算。
  w(
    path.join(env.packDir, 'facts', 'note.md'),
    [
      '---',
      'type: Fact',
      'title: 事实注记',
      'description: 理论侧的另一个概念。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T09:00:00.000Z" }',
      '---',
      '',
      '这是事实注记。',
      '',
    ].join('\n'),
  )
  w(
    path.join(env.packDir, 'procedures', 'foo.md'),
    [
      '---',
      'type: Procedure',
      'title: 做法甲',
      'description: 演示知识库里的做法。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }',
      '---',
      '',
      '把校验放进工具：手工提示记忆机制不可靠。**加粗**。',
      '',
      '相关：[事实](../facts/note.md)，[未解析](missing.md)。',
      '',
    ].join('\n'),
  )
  digest = packDigest(env.packDir)
  assert.match(digest, /^sha256:[0-9a-f]{64}$/)

  // 项目根：basis + 概念（含锚点、相对链接、外链）+ 决策 + XSS 概念。
  w(
    path.join(env.root, 'cobweb', 'basis.json'),
    JSON.stringify(
      {
        schema: 'dsh-cobweb/basis@1',
        project_id: PID,
        name: 'entry-demo',
        created_at: '2026-12-26T09:00:00.000Z',
        updated_at: '2026-12-26T10:00:00.000Z',
        git: null,
        derived_from: null,
        basis: {
          theory: [{ pack: 'demo', digest, title: 'Demo pack', url: null }],
          cases: [],
        },
        public: { project: null, library: null },
      },
      null,
      2,
    ) + '\n',
  )
  w(
    path.join(env.root, 'cobweb', 'elements', 'entry.md'),
    [
      '---',
      'type: Element',
      'title: 入口组件',
      'description: 条目页 fixture 的项目入口。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T10:00:00.000Z" }',
      'paths:',
      '  - src/a.js',
      'refs:',
      `  - "theory:demo@${digest}/procedures/foo.md"`,
      '  - "case:c-aaaaaaaaaa#a1"',
      'anchors:',
      '  - id: a1',
      '    at: "src/a.js#f"',
      '    kind: function',
      '    note: 入口函数 f',
      '---',
      '',
      '入口正文 **加粗**，相对链接到[决定](../decisions/use-entry.md)，未解析[坏链](../missing.md)，外链[示例](https://example.com/x)。',
      '',
    ].join('\n'),
  )
  w(
    path.join(env.root, 'cobweb', 'decisions', 'use-entry.md'),
    [
      '---',
      'type: Decision',
      'title: 条目页保留相对链接',
      'description: 条目页正文的相对链接能解析到本库条目才可点。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T10:00:00.000Z" }',
      'question_key: entry.markdown.links',
      'options:',
      '  - 保留相对链接',
      '  - 全部纯文本',
      'choice: 保留相对链接',
      'why: 让条目页之间可以点着走',
      'decided_at: "2026-12-26T09:30:00.000Z"',
      'influences:',
      `  - node: "theory:demo@${digest}/procedures/foo.md"`,
      '    role: constraint',
      '    effect: 要求正文链接能解析到库内条目才可点',
      '    evidence: 把校验放进工具：手工提示记忆机制不可靠。',
      `    version: "${digest}"`,
      '  - node: "case:c-aaaaaaaaaa#a1"',
      '    role: option',
      '    effect: 参照案例锚点保留可追溯证据',
      '    evidence: 锚点指向 assets/src/a.js#f',
      'alternatives:',
      '  - option: 全部纯文本',
      '    rejected_because: 条目之间无法点着走',
      '    when_better: 目标条目不在本库时',
      'outcome:',
      '  observed: 条目内相对链接解析为 /okf/entry',
      '  numbers: 可解析相对链接 1 条',
      '---',
      '',
      '条目页之间用相对链接互引；解析不到时保留文字。',
      '',
    ].join('\n'),
  )
  w(
    path.join(env.root, 'cobweb', 'elements', 'xss.md'),
    [
      '---',
      'type: Element',
      "title: '<img src=x onerror=alert(1)>'",
      'description: 用于验证标题与正文转义。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T10:00:00.000Z" }',
      'paths:',
      '  - src/a.js',
      '---',
      '',
      '<script>window.__xss=1</script>',
      '',
      '[点我](javascript:alert(1))',
      '',
    ].join('\n'),
  )

  writeRegistry({
    schema: 'dsh-cobweb/projects@1',
    projects: [
      { project_id: PID, name: 'entry-demo', roots: [env.root], last_used_at: '2026-12-26T10:00:00.000Z' },
      { project_id: MISSING_PID, name: 'missing-root', roots: [path.join(env.state, 'no-such-root')], created_at: '2026-12-26T09:00:00.000Z' },
    ],
  })
  writeBindings({
    schema: 'dsh-cobweb/bindings@1',
    sessions: {},
    default: { project_id: PID, root: env.root, at: '2026-12-26T09:00:00.000Z' },
  })

  handler = createEntryHandler({
    getLib: () => env.lib,
    getConfig: () => ({ libraryDir: env.lib }),
    withLibrary: (ref, fn) => fn(),
  })
})

after(() => cleanupEnv(env))

test('案例概览：返回只读 HTML，含标题、决定、锚点与上下文链接', async () => {
  const { res, html, status } = await get(queryOf(`case:${NEW_CASE}`))
  assert.equal(status, 200)
  assert.match(res.headers.get('content-type'), /^text\/html; charset=utf-8/)
  assert.ok(html.includes('案例乙'))
  assert.ok(html.includes('用甲还是乙？'))
  assert.ok(html.includes('demo.use_a'))
  assert.ok(html.includes(hrefOf(`case:${NEW_CASE}#d1`)))
  assert.ok(html.includes(hrefOf(`case:${NEW_CASE}#a1`)))
  assert.ok(!html.includes('[object Object]'))
})

test('案例决定焦点 #d1：显示决定字段与选项', async () => {
  const { html, status } = await get(queryOf(`case:${NEW_CASE}#d1`))
  assert.equal(status, 200)
  assert.ok(html.includes('demo.use_a'))
  assert.ok(html.includes('用甲还是乙？'))
  assert.ok(html.includes('甲更稳'))
  assert.ok(html.includes('甲'))
  assert.ok(html.includes('决定 #d1') || html.includes('d1'))
  assert.ok(!html.includes('[object Object]'))
})

test('案例锚点 #a1：显示锚点说明与目标', async () => {
  const { html, status } = await get(queryOf(`case:${NEW_CASE}#a1`))
  assert.equal(status, 200)
  assert.ok(html.includes('a1'))
  assert.ok(html.includes('f 函数'))
  assert.ok(html.includes('assets/src/a.js'))
  assert.ok(!html.includes('[object Object]'))
})

test('旧式案例 + sidecar 推断问题键：证据对象数组不渲染成 [object Object]', async () => {
  const { html, status } = await get(queryOf(`case:${LEGACY_ID}`))
  assert.equal(status, 200)
  assert.ok(html.includes('案例甲'))
  assert.ok(html.includes('demo.legacy_evidence'))
  assert.ok(html.includes('键为推断'))
  assert.ok(html.includes(legacyQuote), '证据引文应渲染为文本')
  assert.ok(!html.includes('[object Object]'))
})

test('项目概览：KPI、决策、概念与条目链接都渲染', async () => {
  const { html, status } = await get(queryOf(`project:${PID}`))
  assert.equal(status, 200)
  assert.ok(html.includes('entry-demo'))
  assert.ok(html.includes('入口组件'))
  assert.ok(html.includes('条目页保留相对链接'))
  assert.ok(html.includes('项目总量') || html.includes('概念'))
  assert.ok(html.includes(hrefOf(`project:${PID}/elements/entry.md`)))
  assert.ok(html.includes(hrefOf(`project:${PID}/decisions/use-entry.md`)))
  assert.ok(!html.includes('[object Object]'))
  // 标题为 XSS 的概念也不能变成真实标签。
  assert.ok(!/<img\b/i.test(html))
})

test('项目概念：安全 Markdown、锚点、相对链接解析与未解析降级', async () => {
  const { html, status } = await get(queryOf(`project:${PID}/elements/entry.md`))
  assert.equal(status, 200)
  assert.ok(html.includes('入口组件'))
  assert.ok(html.includes('<strong>加粗</strong>'))
  assert.ok(html.includes('入口函数 f'))
  // 已解析：../decisions/use-entry.md → 项目决策条目页，并保留 project/library/theme。
  assert.ok(html.includes(hrefOf(`project:${PID}/decisions/use-entry.md`)))
  // 未解析：保留文字，不造坏链接。
  assert.ok(html.includes('<span class="plain-link">坏链</span>'))
  assert.ok(!html.includes('href="../missing.md"'))
  // 外链：SafeMarkdown 只放行 http(s)，带 rel="noopener noreferrer"。
  assert.match(html, /<a href="https:\/\/example\.com\/x" rel="noopener noreferrer">示例<\/a>/)
  assert.ok(!html.includes('[object Object]'))
})

test('项目决策：结构化字段、影响证据、备选与结果', async () => {
  const { html, status } = await get(queryOf(`project:${PID}/decisions/use-entry.md`))
  assert.equal(status, 200)
  assert.ok(html.includes('条目页保留相对链接'))
  assert.ok(html.includes('entry.markdown.links'))
  assert.ok(html.includes('保留相对链接'))
  assert.ok(html.includes('全部纯文本'))
  assert.ok(html.includes('让条目页之间可以点着走'))
  assert.ok(html.includes('做法甲'))
  assert.ok(html.includes('把校验放进工具：手工提示记忆机制不可靠。'))
  assert.ok(html.includes('案例乙') || html.includes(`case:${NEW_CASE}#a1`))
  assert.ok(html.includes('条目内相对链接解析为 /okf/entry'))
  assert.ok(html.includes('可解析相对链接 1 条'))
  assert.ok(!html.includes('[object Object]'))
})

test('项目锚点：project:<pid>/<概念路径>#a1 可独立打开', async () => {
  const { html, status } = await get(queryOf(`project:${PID}/elements/entry.md#a1`))
  assert.equal(status, 200)
  assert.ok(html.includes('入口函数 f'))
  assert.ok(html.includes('src/a.js'))
  assert.ok(html.includes('a1'))
  assert.ok(!html.includes('[object Object]'))
})

test('理论包页：列出包内概念并保留上下文', async () => {
  const { html, status } = await get(queryOf('theory:demo'))
  assert.equal(status, 200)
  assert.ok(html.includes('Demo pack') || html.includes('demo'))
  assert.ok(html.includes('做法甲'))
  assert.ok(html.includes('事实注记'))
  assert.ok(html.includes(hrefOf(`theory:demo@${digest}/procedures/foo.md`)))
  assert.ok(html.includes(hrefOf(`theory:demo@${digest}/facts/note.md`)))
  assert.ok(!html.includes('[object Object]'))
})

test('理论概念：Markdown、相对链接解析、未解析降级与标题', async () => {
  const { html, status } = await get(queryOf(`theory:demo@${digest}/procedures/foo.md`))
  assert.equal(status, 200)
  assert.ok(html.includes('做法甲'))
  assert.ok(html.includes('把校验放进工具：手工提示记忆机制不可靠。'))
  assert.ok(html.includes('<strong>加粗</strong>'))
  // 已解析：../facts/note.md → theory 条目页。
  assert.ok(html.includes(hrefOf(`theory:demo@${digest}/facts/note.md`)))
  // 未解析：纯文本。
  assert.ok(html.includes('<span class="plain-link">未解析</span>'))
  assert.ok(!html.includes('href="missing.md"'))
  assert.ok(!html.includes('[object Object]'))
})

test('XSS：标题与正文原始 HTML 一律转义，javascript: 链接不生成 href', async () => {
  const { html, status } = await get(queryOf(`project:${PID}/elements/xss.md`))
  assert.equal(status, 200)
  assert.ok(!/<img\b/i.test(html), '标题里的 <img> 不能成为真实标签')
  assert.ok(!html.includes('<script>window.__xss'), '正文原始 <script> 不能成为真实标签')
  assert.ok(!/href="javascript:/i.test(html), 'javascript: 链接不能有 href')
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;') || html.includes('&lt;img src=x'), '标题应显示为转义文本')
  assert.ok(html.includes('点我'), '不合格链接应只保留文字')
  assert.ok(!html.includes('[object Object]'))
})

test('错误页：缺少/非法/不存在引用给 400/404 友好 HTML', async () => {
  const missing = await get('/okf/entry')
  assert.equal(missing.status, 400)
  assert.match(missing.html, /缺少条目引用|400/)
  assert.ok(missing.html.includes('class="error-page"'))

  const bad = await get(queryOf('wat:foo'))
  assert.equal(bad.status, 400)
  assert.match(bad.html, /400|不合法|不支持/)

  const unknownCase = await get(queryOf('case:c-0000000000'))
  assert.equal(unknownCase.status, 404)
  assert.match(unknownCase.html, /404|不存在/)

  const anchorNoPath = await get(queryOf(`project:${PID}#a1`))
  assert.equal(anchorNoPath.status, 400)

  const unknownProject = await get(queryOf('project:p-33333333-3333-4333-8333-333333333333'))
  assert.equal(unknownProject.status, 404)

  for (const r of [missing, bad, unknownCase, anchorNoPath, unknownProject]) {
    assert.ok(r.html.includes('class="error-page"'))
    assert.ok(!r.html.includes('[object Object]'))
  }
})

test('方法：POST 405 带 allow，HEAD 200 空响应体', async () => {
  const post = await get(queryOf(`case:${NEW_CASE}`), 'POST')
  assert.equal(post.status, 405)
  assert.equal(post.res.headers.get('allow'), 'GET, HEAD')
  assert.equal(post.res.headers.get('content-type'), 'text/html; charset=utf-8')
  assert.ok(post.html.includes('405'))

  const head = await get(queryOf(`case:${NEW_CASE}`), 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.res.headers.get('content-type'), 'text/html; charset=utf-8')
  assert.equal(head.res.headers.get('content-security-policy'), CSP)
  assert.equal(await head.res.text(), '')
})

test('安全头：成功与错误响应都有严格 CSP / nosniff / no-referrer / no-store', async () => {
  for (const url of [queryOf(`case:${NEW_CASE}`), queryOf('wat:foo'), '/okf/entry']) {
    const { res } = await get(url)
    assert.equal(res.headers.get('content-security-policy'), CSP)
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8')
    assert.ok(!/https?:/i.test(res.headers.get('content-security-policy')), 'CSP 不应允许外域')
  }
})

test('只读：不写项目/库/状态文件、不记 activity、不要求 x-scribe', async () => {
  const rootBefore = hashTree(env.root)
  const libBefore = hashTree(env.lib)
  const actBefore = readActivityRows(env.state)
  const stateBefore = hashTree(env.state)
  assert.deepEqual(actBefore, [], 'fixture 起始不应有 activity')

  for (const url of [
    queryOf(`case:${NEW_CASE}`),
    queryOf(`case:${NEW_CASE}#d1`),
    queryOf(`case:${NEW_CASE}#a1`),
    queryOf(`case:${LEGACY_ID}`),
    queryOf(`project:${PID}`),
    queryOf(`project:${PID}/elements/entry.md`),
    queryOf(`project:${PID}/decisions/use-entry.md`),
    queryOf(`project:${PID}/elements/entry.md#a1`),
    queryOf('theory:demo'),
    queryOf(`theory:demo@${digest}/procedures/foo.md`),
    queryOf('wat:foo'),
  ]) {
    const { status } = await get(url)
    assert.ok(status === 200 || status === 400)
  }

  assert.deepEqual(hashTree(env.root), rootBefore, '项目根文件不应被修改')
  assert.deepEqual(hashTree(env.lib), libBefore, '库文件不应被修改')
  assert.deepEqual(readActivityRows(env.state), actBefore, '不应新增 activity 行')
  assert.deepEqual(hashTree(env.state), stateBefore, '状态目录（registry/bindings/activity 等）不应被修改')
})

test('错误页不泄露绝对路径/堆栈/内部细节', async () => {
  // 缺失 root 的项目：loadProject 失败，应给 404 通用文案，而非堆栈或临时目录路径。
  const r = await get(queryOf(`project:${MISSING_PID}`))
  assert.equal(r.status, 404)
  assert.ok(!r.html.includes(env.root), '不应包含项目根绝对路径')
  assert.ok(!r.html.includes(env.lib), '不应包含库绝对路径')
  assert.ok(!r.html.includes(env.state), '不应包含状态目录绝对路径')
  assert.ok(!r.html.includes('/tmp/'), '不应包含临时目录路径')
  assert.ok(!/\n\s+at\s+/.test(r.html), '不应输出调用栈')
  assert.ok(!r.html.includes('stack'), '不应输出 stack')
  assert.ok(r.html.includes('404'))
})
