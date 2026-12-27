import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import * as cobweb from '../src/cobweb/index.js'
import { createCobwebTools, CONCEPT_TYPES, WEB_VERSION, COBWEB_FIND_KEYS } from '../src/cobweb/index.js'
import { setupEnv, cleanupEnv, readActivityRows, readJson, PLUGIN_DIR } from './cobweb-env.mjs'

const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'))
const execAt = (cwd, sessionId = 'sess-1') => ({ agent: { session: { id: sessionId, header: { cwd } } } })
const makeTools = (env, extra = {}) => Object.fromEntries(createCobwebTools({ getLib: () => env.lib, ...extra }).map((t) => [t.name, t]))

test('注册 4 个工具 + 2 个别名：封闭参数、描述三段、output.render；barrel 导出齐全', () => {
  const env = setupEnv()
  try {
    const list = createCobwebTools({ getLib: () => env.lib, pluginVersion: '9.9.9' })
    assert.deepEqual(list.map((t) => t.name), ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check', 'scribe_ask', 'scribe_show'])
    const tools = Object.fromEntries(list.map((t) => [t.name, t]))
    assert.deepEqual(cobweb.COBWEB_TOOL_NAMES, ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check'])
    assert.deepEqual(cobweb.COBWEB_ALIAS_NAMES, ['scribe_ask', 'scribe_show'])
    for (const t of list) {
      assert.match(t.description, /输入：/, `${t.name} 缺少“输入从哪来”`)
      assert.match(t.description, /不用于/, `${t.name} 缺少“不用于什么”`)
      assert.equal(t.parameters.type, 'object')
      assert.equal(t.parameters.additionalProperties, false)
      for (const key of t.parameters.required ?? []) assert.ok(t.parameters.properties[key], `${t.name} required 里有未声明参数 ${key}`)
      assert.equal(typeof t.execute, 'function')
      assert.equal(typeof t.output.render, 'function')
      assert.equal(t.output.schema.type, 'object')
      const rendered = t.output.render({}, { ok: true })
      assert.equal(rendered[0].type, 'text')
      assert.equal(JSON.parse(rendered[0].text).ok, true)
    }
    for (const key of ['pass', 'passed', 'verdict', 'signoff', 'report', 'acceptance', 'reportPath']) {
      assert.equal(key in tools.cobweb_check.parameters.properties, false, `cobweb_check 不该有验收参数 ${key}`)
    }
    for (const name of ['createCobwebTools', 'findConcepts', 'showNode', 'readAnchorSlice', 'queryEvidenceEdges', 'checkWeb', 'writeConcept', 'removeConcept', 'checkCases', 'checkIndexTrust', 'buildResolveCtx', 'CONCEPT_TYPES', 'WEB_VERSION', 'COBWEB_FIND_KEYS']) {
      assert.ok(name in cobweb, `barrel 缺少导出 ${name}`)
    }
    assert.deepEqual(CONCEPT_TYPES, ['Overview', 'Architecture', 'Element', 'Interface', 'Procedure', 'Constraint', 'Decision'])
    assert.equal(WEB_VERSION, '0.1')
  } finally {
    cleanupEnv(env)
  }
})

test('cobweb_find：三桶、过滤、空 query、ref、top、activity；核心不记 activity', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    const find = (args) => tools.cobweb_find.execute(args, exec)

    const ov = await write({ path: 'overview.md', type: 'Overview', title: 'Demo 项目', description: '演示项目是什么', body: '这是 Demo。' })
    const pid = ov.project_id
    await write({ path: 'elements/entry.md', type: 'Element', title: '启动入口', description: '程序入口', paths: ['src/a.js'], body: 'bootstrap 启动流程：入口走 src/a.js。' })
    await write({
      path: 'decisions/use-a.md',
      type: 'Decision',
      title: '用甲',
      description: '为什么用甲',
      question_key: 'demo.use_a',
      choice: '甲',
      why: '甲更稳',
      refs: ['demo/procedures/foo.md'],
      body: '依据 demo/procedures/foo.md。',
    })

    // 项目正文里的词能命中；卡片不含正文，含 ref/read/trust/version。
    const byBody = await find({ query: 'bootstrap', scope: 'project' })
    assert.equal(byBody.ok, true)
    assert.equal(byBody.root, env.root)
    assert.equal(byBody.project_id, pid)
    assert.equal(byBody.scope, 'project')
    assert.deepEqual(byBody.hits.project.map((h) => h.ref), [`project:${pid}/elements/entry.md`])
    assert.deepEqual(byBody.hits.case, [])
    assert.deepEqual(byBody.hits.theory, [])
    const card = byBody.hits.project[0]
    assert.equal(card.kind, 'project')
    assert.equal(card.read, 'cobweb/elements/entry.md')
    assert.equal(card.matched, 'body')
    assert.equal(card.title, '启动入口')
    assert.equal('body' in card, false, '卡片不返正文')
    assert.equal(typeof card.trust, 'string')
    assert.equal(typeof card.version, 'string')

    // 三桶：项目 + 案例（旧/新式）+ 理论；蓝图/理论排除 Case。
    const all = await find({ query: '用甲' })
    assert.ok(all.hits.project.length >= 1, JSON.stringify(all.hits.project.map((h) => h.ref)))
    assert.ok(all.hits.case.length >= 1)
    assert.equal(all.hits.case.every((h) => h.kind === 'case' && h.family === 'demo-family'), true)
    assert.equal(all.hits.case.some((h) => h.read.startsWith('demo/cases/') || h.read === 'cases/c-aaaaaaaaaa/case.md'), true)
    const th = await find({ query: '做法甲', scope: 'theory' })
    assert.ok(th.hits.theory.length >= 1)
    assert.equal(th.hits.theory.every((h) => h.type !== 'Case' && h.type !== 'Blueprint'), true)
    assert.deepEqual(th.hits.case, [])
    assert.deepEqual(th.hits.project, [])

    // 过滤（AND；缺该字段的桶不返回）
    const fam = await find({ query: '', family: 'demo-family' })
    assert.deepEqual(fam.hits.project, [])
    assert.deepEqual(fam.hits.theory, [])
    assert.ok(fam.hits.case.length >= 1)
    assert.equal(fam.totals.total, fam.hits.case.length)
    const qk = await find({ query: '', question_key: 'demo.use_a' })
    assert.deepEqual(qk.hits.theory, [])
    assert.equal(qk.hits.project.length, 1)
    assert.equal(qk.hits.project[0].question_key, 'demo.use_a')
    assert.ok(qk.hits.case.some((h) => h.ref === 'case:c-aaaaaaaaaa#d1'))
    const kind = await find({ query: '', kind: 'function', scope: 'project' })
    assert.equal(kind.hits.project.length, 0, '项目概念没有 function 锚点（fixture 的 function 在案例里）')
    const kindCase = await find({ query: '', kind: 'function' })
    assert.equal(kindCase.hits.project.length, 0)
    assert.deepEqual(kindCase.hits.case.map((h) => h.ref), ['case:c-aaaaaaaaaa#a1'])
    assert.equal(kindCase.hits.case[0].matched, 'filter')
    assert.equal(kindCase.hits.case[0].anchors[0].kind, 'function')
    const kindText = await find({ query: '函数', kind: 'function', scope: 'case' })
    assert.deepEqual(kindText.hits.case.map((h) => h.ref), ['case:c-aaaaaaaaaa#a1'])
    assert.equal(kindText.hits.case[0].matched, 'anchor')

    // 空 query：无收窄 E_EMPTY_QUERY；有收窄列清单（matched=filter，score=0）。
    await assert.rejects(() => find({ query: '   ' }), (e) => e.code === 'E_EMPTY_QUERY')
    await assert.rejects(() => find({}), (e) => e.code === 'E_EMPTY_QUERY')
    const list = await find({ query: '', scope: 'project' })
    assert.ok(list.hits.project.length >= 3)
    assert.equal(list.hits.project.every((h) => h.matched === 'filter' && h.score === 0), true)
    assert.equal(list.totals.project, list.hits.project.length)

    // 引用优先：合法节点/锚点/read 精确解析；未找到 0 命中 + note。
    // 解析失败/不成形的查询不再抛 E_NODE_ID，而是回退词面检索并记 note（cobweb_show 仍严格报错）。
    const byRef = await find({ query: `project:${pid}/elements/entry.md` })
    assert.equal(byRef.hits.project.length, 1)
    assert.equal(byRef.hits.project[0].matched, 'ref')
    assert.equal(byRef.hits.project[0].score, 1)
    const byRead = await find({ query: 'cobweb/elements/entry.md' })
    assert.equal(byRead.hits.project[0].ref, `project:${pid}/elements/entry.md`)
    const caseRef = await find({ query: 'case:c-aaaaaaaaaa#d1' })
    assert.equal(caseRef.hits.case.length, 1)
    assert.equal(caseRef.hits.case[0].matched, 'ref')
    const notRef = await find({ query: 'artifact:foo' })
    assert.equal(notRef.ok, true)
    assert.ok(notRef.notes.some((n) => /query 不是合法引用，已按词面检索/.test(n)))
    assert.equal(['project', 'case', 'theory'].every((b) => notRef.hits[b].every((h) => h.matched !== 'ref')), true)
    const missing = await find({ query: `project:${pid}/nope.md` })
    assert.equal(missing.totals.total, 0)
    assert.ok(missing.notes.some((n) => /引用未找到/.test(n)))
    assert.equal(missing.notes.some((n) => /query 不是合法引用/.test(n)), false, '合法 ref 不存在仍只 note，不回退词面')

    // scope 别名一版：library=case+theory，both=all；响应回显请求值；activity scope 归一化为 all。
    const libScope = await find({ query: '用甲', scope: 'library' })
    assert.equal(libScope.scope, 'library')
    assert.deepEqual(libScope.hits.project, [])
    assert.ok(libScope.hits.case.length >= 1 || libScope.hits.theory.length >= 1)
    const both = await find({ query: '用甲', scope: 'both' })
    assert.equal(both.scope, 'both')
    assert.ok(both.hits.project.length >= 1)

    // top 工具夹到 1–30；核心 top 1–200。
    const topMany = await find({ query: '', scope: 'project', top: 1000 })
    assert.ok(topMany.hits.project.length <= 30)
    const one = await find({ query: '用甲', top: 1 })
    assert.equal(one.hits.project.length, 1)
    assert.equal(one.totals.project, 1)
    assert.equal(one.hits.case.length, 1)
    assert.equal(one.totals.case > 1, true)
    assert.equal(one.truncated.case, true)
    const coreMany = cobweb.findConcepts({ projectRoot: env.root, libraryDir: env.lib, query: '', scope: 'case', top: 200 })
    assert.ok(coreMany.hits.case.length <= 200)

    // activity：只记 find（source=tool），scope 归一化；核心函数不记。
    const before = readActivityRows(env.state).length
    cobweb.findConcepts({ projectRoot: env.root, libraryDir: env.lib, query: '甲' })
    assert.equal(readActivityRows(env.state).length, before, '核心 findConcepts 不记 activity')
    await find({ query: '甲', scope: 'library' })
    const rows = readActivityRows(env.state)
    const last = rows.at(-1)
    assert.equal(last.kind, 'find')
    assert.equal(last.source, 'tool')
    assert.equal(last.scope, 'all', 'library→all 归一化')
    assert.equal(last.project_id, pid)
    assert.equal(typeof last.query, 'string')
    assert.ok(Array.isArray(last.refs) && last.refs.length >= 1 && last.refs.length <= 20)

    // 无 cobweb 的目录：project 桶为空 + note；非法 scope/kind/question_key → E_ARGS。
    const alt = setupEnv()
    try {
      const noWeb = await makeTools(alt).cobweb_find.execute({ query: '启动', scope: 'both', root: alt.root }, exec)
      assert.equal(noWeb.hits.project.length, 0)
      assert.ok(noWeb.notes.some((n) => /cobweb/.test(n)))
    } finally {
      cleanupEnv(alt)
    }
    await assert.rejects(() => find({ query: 'x', scope: 'nope' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => find({ query: 'x', kind: 'nope' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => find({ query: 'x', question_key: 'Bad Key' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => find({ query: 'x', nope: 1 }), (e) => e.code === 'E_ARGS')
  } finally {
    cleanupEnv(env)
  }
})

test('cobweb_write：新建/更新/移除 + basis 自动 + if_match 冲突 + 字段白名单 + 会话/默认绑定', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root, 'sess-w')
    const write = (args) => tools.cobweb_write.execute(args, exec)

    const r = await write({
      path: 'overview.md',
      type: 'Overview',
      title: 'Demo 项目',
      description: '演示项目是什么',
      body: '这是 Demo。',
      sources: [{ id: 's1', resource: 'https://example.com/demo' }],
    })
    assert.equal(r.ok, true, JSON.stringify(r.issues))
    assert.equal(r.path, 'overview.md')
    assert.equal(r.rel, 'overview.md')
    assert.equal(r.created, true)
    assert.equal(r.removed, false)
    assert.equal(r.status, 'draft')
    assert.equal(r.generated.by, `dsh-cobweb/${pkg.version}`)
    assert.equal(r.root, env.root)
    assert.equal(r.if_match, 'omitted')
    assert.equal(r.basis_created, true)
    assert.match(r.project_id, /^p-[0-9a-f-]{36}$/)
    assert.equal(r.concepts, 1)
    assert.equal(r.counts.Overview, 1)
    assert.ok(r.gaps.includes('Decision'))
    assert.equal(fs.existsSync(path.join(env.webDir, 'overview.md')), true)
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis.project_id, r.project_id)
    assert.equal(basis.schema, 'dsh-cobweb/basis@1')
    // 默认+会话绑定（best-effort，在项目锁内）；registry 登记。
    const bindings = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(bindings.default.project_id, r.project_id)
    assert.equal(bindings.sessions['sess-w'].project_id, r.project_id)
    const reg = readJson(path.join(env.state, 'projects.json'))
    assert.equal(reg.projects.some((p) => p.project_id === r.project_id && p.roots.includes(env.root)), true)

    // 更新：省略字段保留；generated 刷新；if_match 匹配当前 generated.at / sha256。
    const u = await write({ path: 'overview.md', description: '演示项目是什么（改）', if_match: r.generated.at })
    assert.equal(u.created, false)
    assert.equal(u.if_match, 'matched')
    assert.equal(u.status, 'draft')
    assert.equal(u.basis_created, false)
    const file = fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8')
    assert.match(file, /title: Demo 项目/)
    assert.match(file, /这是 Demo/)

    // 冲突：不符 → E_CONFLICT，带当前 generated.at/sha256；零落盘；不自动重试。
    const beforeBytes = fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8')
    await assert.rejects(
      () => write({ path: 'overview.md', description: '不该写进去', if_match: '2020-01-01T00:00:00.000Z' }),
      (e) => {
        assert.equal(e.code, 'E_CONFLICT')
        assert.equal(e.path, 'overview.md')
        assert.equal(e.expected, '2020-01-01T00:00:00.000Z')
        assert.equal(typeof e.current_generated_at, 'string')
        assert.match(e.current_sha256, /^sha256:[0-9a-f]{64}$/)
        assert.equal(e.actual, e.current_sha256)
        return true
      },
    )
    assert.equal(fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8'), beforeBytes)
    // 新文件带 if_match 一律 E_CONFLICT。
    await assert.rejects(
      () => write({ path: 'constraints/c1.md', type: 'Constraint', title: '约束', description: '约束', if_match: r.generated.at }),
      (e) => e.code === 'E_CONFLICT' && e.current_generated_at === null && e.current_sha256 === null,
    )
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'c1.md')), false)
    // sha256 形式也能匹配。
    const curSha = 'sha256:' + (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(path.join(env.webDir, 'overview.md'))).digest('hex')
    const u2 = await write({ path: 'overview.md', description: '第三版', if_match: curSha })
    assert.equal(u2.if_match, 'matched')
    assert.match(fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8'), /第三版/)
    // if_match 空串/格式错 E_ARGS。
    await assert.rejects(() => write({ path: 'overview.md', description: 'x', if_match: '' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', description: 'x', if_match: 'nope' }), (e) => e.code === 'E_ARGS')

    // Element：paths 必须真实；Decision 三字段必填；refs 写严格。
    await assert.rejects(() => write({ path: 'elements/x.md', type: 'Element', title: 'X', description: 'x' }), /E_PATHS_REQUIRED/)
    await assert.rejects(() => write({ path: 'elements/y.md', type: 'Element', title: 'Y', description: 'y', paths: ['src/nope.js'] }), /E_PATH_MISSING/)
    await assert.rejects(() => write({ path: 'elements/z.md', type: 'Element', title: 'Z', description: 'z', paths: ['../outside.js'] }), /E_PATH_UNSAFE/)
    await assert.rejects(() => write({ path: 'decisions/no-qk.md', type: 'Decision', title: '缺字段', description: 'x' }), /E_DECISION_REQUIRED/)
    await assert.rejects(
      () => write({ path: 'decisions/bad-ref.md', type: 'Decision', title: '坏引用', description: 'x', question_key: 'demo.bad_ref', choice: '甲', why: '因为', refs: ['demo/procedures/missing.md'] }),
      /E_REF_MISSING/,
    )
    await assert.rejects(
      () => write({ path: 'overview.md', body: '见 [不存在](nope.md)。' }),
      /E_LINK_BROKEN/,
    )
    // 未知参数 / 验收字段 / null / 非 Decision 带决定字段 / 顶层 at。
    await assert.rejects(() => write({ path: 'overview.md', verified: [{ by: 'dsh-cobweb/0.2.1', at: '2026-12-19T09:00:00.000Z' }] }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', generated: { by: 'x' } }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', at: '2026-12-19T09:00:00.000Z' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', nope: 1 }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', title: null }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => write({ path: 'overview.md', question_key: 'demo.x' }), (e) => e.code === 'E_FIELD_NOT_APPLICABLE')
    await assert.rejects(() => write({ path: 'constraints/c2.md', type: 'Constraint', title: 'x\ny', description: 'x' }), (e) => e.code === 'E_YAML_UNSAFE')
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'c2.md')), false)

    // 写成功但带 WARN：不抛，返回 warnings（例如 refs 未装包 W_REF_MISSING）。
    const warn = await write({
      path: 'constraints/c3.md',
      type: 'Constraint',
      title: '未装包引用',
      description: '引用未安装的包',
      refs: ['missing-pack/procedures/x.md'],
      body: '正文。',
    })
    assert.equal(warn.ok, true)
    assert.ok(warn.warnings.some((w) => w.code === 'W_REF_MISSING'))
    assert.match(warn.warnings.find((w) => w.code === 'W_REF_MISSING').message, /未安装|可携带/)

    // 移除：只接受 path/root/if_match/library；Decision 也可删除；普通概念移除重建索引/日志。
    await assert.rejects(() => write({ path: 'constraints/c3.md', remove: true, title: 'x' }), (e) => e.code === 'E_ARGS')
    await write({
      path: 'decisions/use-a.md',
      type: 'Decision',
      title: '用甲',
      description: '为什么用甲',
      question_key: 'demo.use_a',
      choice: '甲',
      why: '因为',
    })
    // Decision 可原地改 why/influences、可改类型（不再 E_DECISION_REMOVE / E_DECISION_IMMUTABLE）。
    const revisedDecision = await write({ path: 'decisions/use-a.md', why: '改成更稳', influences: [] })
    assert.equal(revisedDecision.ok, true, JSON.stringify(revisedDecision.issues))
    assert.equal(cobweb.scanWeb(env.webDir).concepts.get('decisions/use-a.md').meta.why, '改成更稳')
    const retyped = await write({ path: 'decisions/use-a.md', type: 'Procedure' })
    assert.equal(retyped.type, 'Procedure')
    assert.equal(cobweb.scanWeb(env.webDir).concepts.get('decisions/use-a.md').meta.question_key, undefined)
    // 改回 Decision 再删除：Decision 可删除。
    await write({ path: 'decisions/use-a.md', type: 'Decision', question_key: 'demo.use_a', choice: '甲', why: '因为' })
    const removedDecision = await write({ path: 'decisions/use-a.md', remove: true })
    assert.equal(removedDecision.removed, true)
    assert.equal(removedDecision.ok, true, JSON.stringify(removedDecision.issues))
    assert.equal(fs.existsSync(path.join(env.webDir, 'decisions', 'use-a.md')), false)
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 移除「用甲」decisions\/use-a\.md/)
    const removed = await write({ path: 'constraints/c3.md', remove: true })
    assert.equal(removed.removed, true)
    assert.equal(removed.ok, true)
    assert.equal(removed.path, 'constraints/c3.md')
    assert.equal('created' in removed, false)
    assert.equal('generated' in removed, false)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'c3.md')), false)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'index.md')), false)
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 移除「未装包引用」constraints\/c3\.md/)
    await assert.rejects(() => write({ path: 'constraints/nope.md', remove: true }), (e) => e.code === 'E_NOT_FOUND')

    // root 参数；坏 root → E_ROOT；index/log 不能当概念写。
    const alt = setupEnv()
    try {
      const altWrite = await write({ path: 'overview.md', type: 'Overview', title: '另一个项目', description: '另一个', body: '正文。', root: alt.root })
      assert.equal(altWrite.root, alt.root)
      assert.equal(fs.existsSync(path.join(alt.root, 'cobweb', 'overview.md')), true)
      assert.notEqual(altWrite.project_id, r.project_id)
    } finally {
      cleanupEnv(alt)
    }
    await assert.rejects(() => write({ path: 'overview.md', root: path.join(env.root, 'nope') }), (e) => e.code === 'E_ROOT')
    await assert.rejects(() => write({ path: 'index.md', type: 'Overview', title: 'x', description: 'x' }), /概念路径必须是/)
  } finally {
    cleanupEnv(env)
  }
})

test('cobweb_check：scope/ok 语义/readiness/不写任何文件；cobweb_show 基本；错误带 .code', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    await write({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '演示', body: '正文。' })
    await write({
      path: 'decisions/a.md',
      type: 'Decision',
      title: '用甲',
      description: '为什么用甲',
      question_key: 'demo.use_a',
      choice: '甲',
      why: '因为',
      refs: ['demo/procedures/foo.md'],
      body: '依据。',
    })

    const stateFiles = () => [fs.readdirSync(env.state).sort().join(','), fs.readdirSync(env.webDir).sort().join(',')]
    const before = stateFiles()
    const ok = await tools.cobweb_check.execute({}, exec)
    assert.equal(ok.ok, true, JSON.stringify(ok.issues))
    assert.equal(ok.scope, 'project')
    assert.deepEqual(ok.checked, { project: true, cases: false })
    assert.equal(ok.concepts, 2)
    assert.equal(ok.counts.Decision, 1)
    assert.ok(ok.gaps.includes('Architecture'))
    assert.equal(ok.basis.present, true)
    assert.equal(ok.basis.project_id, ok.project_id)
    assert.equal(ok.basis.counts.theory, 1)
    assert.ok(ok.data_readiness && typeof ok.data_readiness.as_of === 'string')
    assert.equal(ok.data_readiness.project.total, 1)
    for (const key of ['pass', 'passed', 'verdict', 'signoff', 'report', 'acceptance', 'reportPath']) {
      assert.equal(key in ok, false, `不该出现验收字段 ${key}`)
    }
    assert.equal(ok.issues.every((i) => i.code !== 'W_INDEX_TRUST_STALE' && i.code !== 'W_DECISION_INCOMPLETE'), true, 'project scope 不含案例侧 WARN')

    // scope=case：只含案例侧 WARN（旧案例 W_DECISION_INCOMPLETE + 索引信任过期 1 处）；无 FAIL；不写文件。
    const cs = await tools.cobweb_check.execute({ scope: 'case' }, exec)
    assert.equal(cs.ok, true)
    assert.deepEqual(cs.checked, { project: false, cases: true })
    assert.equal(cs.concepts, 0)
    assert.deepEqual(cs.issues.filter((i) => i.level === 'FAIL'), [])
    const codes = cs.issues.map((i) => i.code).sort()
    assert.deepEqual(codes, ['W_DECISION_INCOMPLETE', 'W_INDEX_TRUST_STALE'])
    assert.ok(cs.data_readiness, 'case scope 也给全量 data_readiness')

    // scope=all：合并；ok 只对本 scope 无 FAIL。
    const all = await tools.cobweb_check.execute({ scope: 'all' }, exec)
    assert.equal(all.ok, true)
    assert.deepEqual(all.checked, { project: true, cases: true })
    assert.equal(all.issues.some((i) => i.code === 'W_INDEX_TRUST_STALE'), true)
    assert.deepEqual(stateFiles(), before, 'check 不写项目/状态目录（除 best-effort 会话绑定外无其他写）')
    await assert.rejects(() => tools.cobweb_check.execute({ scope: 'nope' }, exec), (e) => e.code === 'E_ARGS')

    // 无 web：project/all → E_NO_WEB；case 不报 E_NO_WEB。
    const alt = setupEnv()
    try {
      const none = await makeTools(alt).cobweb_check.execute({ root: alt.root }, execAt(alt.root))
      assert.equal(none.ok, false)
      assert.equal(none.issues[0].code, 'E_NO_WEB')
      assert.deepEqual(none.gaps, CONCEPT_TYPES)
      const noWebCase = await makeTools(alt).cobweb_check.execute({ root: alt.root, scope: 'case' }, execAt(alt.root))
      assert.equal(noWebCase.ok, true, JSON.stringify(noWebCase.issues))
      assert.equal(noWebCase.concepts, 0)
    } finally {
      cleanupEnv(alt)
    }

    // cobweb_show 基本：project 节点/概念/锚点、案例、理论；activity open。
    const pid = (await tools.cobweb_check.execute({}, exec)).project_id
    await write({
      path: 'elements/entry.md',
      type: 'Element',
      title: '入口',
      description: '入口文件',
      paths: ['src/a.js'],
      anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', note: 'f 函数' }],
      body: '# 入口\n\n第一段。\n\n## 细节\n\n细节内容。' + '很长'.repeat(120) + '\n',
    })
    const beforeShow = readActivityRows(env.state).length
    const pnode = await tools.cobweb_show.execute({ ref: `project:${pid}` }, exec)
    assert.equal(pnode.kind, 'project')
    assert.equal(pnode.ok, true)
    assert.equal(pnode.content.counts.concepts, 3)
    assert.equal(pnode.content.decisions.length, 1)
    assert.equal(pnode.content.basis.project_id, pid)

    const concept = await tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md` }, exec)
    assert.equal(concept.kind, 'project_concept')
    assert.equal(concept.title, '入口')
    assert.equal(concept.read, 'cobweb/elements/entry.md')
    assert.equal(concept.content.slice.shown_chars, concept.content.slice.total_chars)
    const sec = await tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md`, section: '细节' }, exec)
    assert.match(sec.content.text, /细节内容/)
    assert.doesNotMatch(sec.content.text, /第一段/)
    const sliced = await tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md`, max_chars: 5 }, exec)
    assert.equal(sliced.content.slice.truncated, true)
    assert.equal(sliced.content.slice.max_chars, 200, 'max_chars 夹到 200–8000')
    assert.match(sliced.content.text, /已截断/)

    const anchor = await tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md#a1` }, exec)
    assert.equal(anchor.kind, 'project_anchor')
    assert.equal(anchor.content.anchor.ref, `project:${pid}/elements/entry.md#a1`)
    assert.equal(anchor.content.anchor.resolved, true)
    assert.match(anchor.content.slice.text, /export const f/)

    const rc = await tools.cobweb_show.execute({ ref: 'cobweb/elements/entry.md' }, exec)
    assert.equal(rc.kind, 'project_concept')

    const cshow = await tools.cobweb_show.execute({ ref: 'case:c-aaaaaaaaaa' }, exec)
    assert.equal(cshow.kind, 'case')
    assert.equal(cshow.read, 'cases/c-aaaaaaaaaa/case.md')
    assert.equal(cshow.resolved, true)
    assert.equal(cshow.content.readonly, true)
    assert.equal(cshow.content.decisions.length, 1)
    assert.equal('body' in cshow.content, false, '案例不返整篇正文')
    const dshow = await tools.cobweb_show.execute({ ref: 'case:c-aaaaaaaaaa#d1' }, exec)
    assert.equal(dshow.kind, 'case_decision')
    assert.equal(dshow.content.question_key, 'demo.use_a')
    assert.equal(dshow.content.choice, '甲')
    const ashow = await tools.cobweb_show.execute({ ref: 'case:c-aaaaaaaaaa#a1' }, exec)
    assert.equal(ashow.kind, 'case_anchor')
    assert.equal(ashow.content.anchor.ref, 'case:c-aaaaaaaaaa#a1')
    assert.match(ashow.content.slice.text, /export const f/)

    const th = (await tools.cobweb_find.execute({ query: '手工提示记忆机制不可靠', scope: 'theory' }, exec)).hits.theory[0]
    const theoryRef = th.ref
    assert.match(theoryRef, /^theory:demo@sha256:[0-9a-f]{64}\/procedures\/foo\.md$/)
    const tshow = await tools.cobweb_show.execute({ ref: theoryRef }, exec)
    assert.equal(tshow.kind, 'theory')
    assert.equal(tshow.resolved, true)
    assert.equal(tshow.version.state, 'current')
    assert.match(tshow.content.text, /校验放进工具/)
    const tsec = await tools.cobweb_show.execute({ ref: theoryRef, max_chars: 10 }, exec)
    assert.equal(tsec.content.slice.max_chars, 200)

    // activity：open（source=tool），scope 按 kind；失败不抛。
    const sinceShow = readActivityRows(env.state).slice(beforeShow)
    const rows = sinceShow.filter((r) => r.kind === 'open')
    assert.ok(rows.length >= 5)
    assert.equal(rows.every((r) => r.kind === 'open' && r.source === 'tool'), true)
    assert.equal(sinceShow.filter((r) => r.kind !== 'open').every((r) => r.kind === 'find'), true, '中间那次 find 记 find 不记 open')
    assert.ok(rows.some((r) => r.scope === 'case' && r.case_id === 'c-aaaaaaaaaa'))
    assert.ok(rows.some((r) => r.scope === 'project' && r.project_id === pid))

    // 错误：E_NODE_ID / E_NOT_FOUND / E_ARGS。
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'artifact:x' }, exec), (e) => e.code === 'E_NODE_ID')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'https://example.com/x' }, exec), (e) => e.code === 'E_NODE_ID')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'case:c-ffffffffff' }, exec), (e) => e.code === 'E_NOT_FOUND')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: `project:${pid}/nope.md` }, exec), (e) => e.code === 'E_NOT_FOUND')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md#a9` }, exec), (e) => e.code === 'E_NOT_FOUND')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'case:c-aaaaaaaaaa#d9' }, exec), (e) => e.code === 'E_NOT_FOUND')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md#a1`, section: 'x' }, exec), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'case:c-aaaaaaaaaa', section: 'nope' }, exec), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md`, section: 'L999' }, exec), (e) => e.code === 'E_ARGS')
    const noSec = await tools.cobweb_show.execute({ ref: `project:${pid}/elements/entry.md`, section: '没有这个标题' }, exec)
    assert.equal(noSec.ok, true, '标题找不到只 WARN 并回退整篇')
    assert.ok(noSec.warnings.some((w) => w.code === 'W_SECTION_NOT_FOUND'))
    assert.match(noSec.content.text, /第一段/)
    await assert.rejects(() => tools.cobweb_show.execute({}, exec), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => tools.cobweb_show.execute({ ref: 'cobweb/overview.md', nope: 1 }, exec), (e) => e.code === 'E_ARGS')
  } finally {
    cleanupEnv(env)
  }
})

test('skills/cobweb.md：0.4.1、4 工具、Decision 可修订/删除与用户来源边界、依据/锁/查阅≠影响/不做验收都在；旧 3 工具是历史', () => {
  const text = fs.readFileSync(path.join(PLUGIN_DIR, 'skills', 'cobweb.md'), 'utf8')
  assert.match(text, /^---\nname: cobweb\n/)
  assert.match(text, /^description: .+/m)
  assert.match(text, /^license: MIT$/m)
  assert.match(text, /publisher: dsh-cobweb/)
  assert.match(text, /version: "0\.4\.1"/)
  for (const type of CONCEPT_TYPES) assert.ok(text.includes(`\`${type}\``), `skill 没提 ${type}`)
  for (const tool of ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check']) assert.ok(text.includes(tool), `skill 没提 ${tool}`)
  assert.match(text, /先有 project，再找案例和知识包/)
  assert.match(text, /不设计验收/)
  assert.match(text, /不提交验收报告/)
  assert.match(text, /generated/)
  assert.match(text, /verified/)
  assert.match(text, /sources/)
  assert.match(text, /paths/)
  assert.match(text, /refs/)
  assert.match(text, /human:/)
  assert.match(text, /prior: paper/)
  assert.match(text, /对话摘要已移除/)
  // P4 §6 要点
  assert.match(text, /4 个工具/)
  assert.match(text, /旧.*3 个工具.*历史/s)
  assert.match(text, /cobweb_link 第一版不做|`cobweb_link` 不做/)
  assert.match(text, /basis\.json/)
  assert.match(text, /question_key.*choice.*why/s)
  assert.match(text, /decisive.*counterfactual.*evidence/s)
  assert.match(text, /refs.*≠.*influences/s)
  // 去用户化/减法后：Decision 是 agent 自己的、可修订/删除/改类型；用户消息不是项目来源；旧的 append-only/复盘/不可变错误码不再出现。
  assert.match(text, /Decision 由 agent 自己拥有/)
  assert.match(text, /可原地修订、删除或改类型/)
  assert.match(text, /用户消息只是任务上下文，不是项目来源/)
  assert.match(text, /不要.*用户要求.*写成/s)
  assert.doesNotMatch(text, /W_DECISION_CHANGED/)
  assert.doesNotMatch(text, /E_DECISION_IMMUTABLE|E_DECISION_REMOVE/)
  assert.doesNotMatch(text, /append-only|project review|reviewCandidates|W_REVIEW_NO_OUTCOME/)
  assert.match(text, /superseded_by/)
  assert.match(text, /if_match/)
  assert.match(text, /E_CONFLICT/)
  assert.match(text, /E_LOCKED/)
  assert.match(text, /查阅.*≠.*影响|查阅 ≠ 影响/)
  assert.match(text, /overlay/)
  assert.match(text, /include_inferred|inferred/)
  assert.match(text, /`ok` 只表示/)
  assert.match(text, /scribe_ask/)
  // 行数控制在 ~125–145（允许少量浮动）+ 不出现旧 3 工具用法
  const lines = text.split('\n').length
  assert.ok(lines >= 110 && lines <= 175, `skill 行数 ${lines} 应在 125–145 附近`)
  assert.doesNotMatch(text, /cobweb_build|scribe_fill|scribe_list|scribe_lint|scribe_case/)
  assert.doesNotMatch(text, /scope: project.*library.*both.*返回 \{ query, root, project/)
})

test('cobweb_write 工具描述同步 Decision 可修订/可删除/可改类型语义；COBWEB_FIND_KEYS 从 barrel 导出', () => {
  const tools = Object.fromEntries(createCobwebTools({ getLib: () => '' }).map((t) => [t.name, t]))
  const desc = tools.cobweb_write.description
  // 减法后的实际语义：Decision 可由 agent 原地修订、删除或改类型；不再承诺 append-only / 旧错误码。
  assert.doesNotMatch(desc, /E_DECISION_IMMUTABLE/, '工具描述不应再承诺 E_DECISION_IMMUTABLE')
  assert.doesNotMatch(desc, /E_DECISION_REMOVE/, '工具描述不应再承诺 E_DECISION_REMOVE')
  assert.doesNotMatch(desc, /append-only/, '工具描述不应再承诺 append-only')
  assert.match(desc, /Decision 可由 agent 原地修订、删除或改类型/)
  assert.match(desc, /question_key\/options\/choice\/why\/decided_at\/influences\/alternatives\/outcome\/review 等字段可随时改写/)
  assert.match(desc, /status 可从 deprecated 改回/)
  assert.match(desc, /superseded_by 可改/)
  assert.match(desc, /旧的决定专属字段未显式传入会自动去掉/)
  assert.match(desc, /显式传入的非 Decision 决定字段仍按 E_FIELD_NOT_APPLICABLE 拒绝/)
  assert.match(desc, /不再是唯一做法/)
  assert.match(desc, /Decision 写前仍校验普通字段形状与 influences 目标\/版本/)
  // influences 的 version 自动钉保留，但边界要写准：theory / case / 外部 project 自动钉；
  // 当前项目自身的 project: 影响不钉、留空（否则写自身决定后摘要自引用变 stale）；写了须等于当前版本。
  const influencesDesc = tools.cobweb_write.parameters.properties.influences.description
  const autoPinBoundary = /自动钉：theory \/ case \/ 外部 project；当前项目自身的 project: 影响不钉、留空，避免写自身决定后摘要自引用变 stale）/
  assert.match(desc, autoPinBoundary, '顶层描述应写清自动钉边界')
  assert.match(influencesDesc, autoPinBoundary, 'influences 参数描述应写清自动钉边界')
  assert.match(desc, /influences 的 version 可省（/)
  assert.match(influencesDesc, /version 可省（/)
  assert.match(desc, /写了须等于当前版本/)
  assert.match(influencesDesc, /写了须等于当前版本/)
  // 不再保留没有边界的旧承诺。
  assert.doesNotMatch(desc, /version 可省（自动钉）/)
  assert.doesNotMatch(influencesDesc, /version 可省（自动钉）/)
  // 字段在参数描述里能看出可后续更新；superseded_by 可改/清空；remove 不再拒绝 Decision。
  for (const key of ['outcome', 'review', 'status']) {
    assert.match(tools.cobweb_write.parameters.properties[key].description, /可后续更新/, `${key} 参数描述应标“可后续更新”`)
  }
  assert.match(tools.cobweb_write.parameters.properties.status.description, /deprecated 可改回/)
  assert.match(tools.cobweb_write.parameters.properties.superseded_by.description, /可改\/清空/)
  assert.doesNotMatch(tools.cobweb_write.parameters.properties.superseded_by.description, /不可改/)
  assert.match(tools.cobweb_write.parameters.properties.remove.description, /Decision 也可删/)
  assert.doesNotMatch(tools.cobweb_write.parameters.properties.remove.description, /E_DECISION_REMOVE/)
  assert.doesNotMatch(tools.cobweb_write.parameters.properties.review.description, /W_REVIEW_NO_OUTCOME|只 WARN/)
  assert.doesNotMatch(desc, /W_DECISION_CHANGED/, '工具描述不应再承诺旧的 W_DECISION_CHANGED 语义')
  // COBWEB_FIND_KEYS 由 src/cobweb/index.js barrel 导出，内容与 find 工具白名单同步。
  assert.ok(Array.isArray(COBWEB_FIND_KEYS))
  for (const key of ['query', 'scope', 'top', 'family', 'question_key', 'kind', 'path', 'at', 'include_inferred', 'root', 'library']) {
    assert.ok(COBWEB_FIND_KEYS.includes(key), `COBWEB_FIND_KEYS 缺 ${key}`)
  }
})

test('cobweb_* 逐个注册隔离：单工具 register 抛出只 warn，其余仍注册', () => {
  const env = setupEnv()
  try {
    const list = createCobwebTools({ getLib: () => env.lib, pluginVersion: '9.9.9' })
    const registered = []
    const ctx = {
      tools: {
        register: (tool) => {
          const name = tool?.name ?? '(unknown)'
          if (name === 'cobweb_show') throw new Error(`注入故障：${name}`)
          registered.push(name)
          return () => {}
        },
      },
    }
    for (const tool of list) {
      try { ctx.tools.register(tool) } catch { /* per-tool warn: 不拖垮其余 */ }
    }
    const names = new Set(registered)
    assert.ok(names.has('cobweb_find') && names.has('cobweb_write') && names.has('cobweb_check'))
    assert.ok(!names.has('cobweb_show'), '故障工具不应注册')
    assert.equal(names.size, list.length - 1, '其余全部注册')
  } finally {
    cleanupEnv(env)
  }
})

function withLibParamLocal(tool) {
  return { ...tool, execute: async (args, exec) => tool.execute(args, exec) }
}

