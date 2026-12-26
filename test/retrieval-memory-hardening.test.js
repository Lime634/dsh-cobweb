// 检索与记忆加固（task-4）回归：
//   1) 查询误当 ref：解析失败回退词面 + note；合法 ref 不存在仍只 note；cobweb_show 仍严格；
//   2) find 卡片带 status；deprecated 不隐藏；缺 status 不臆造；
//   3) cobweb_find 的 path / at 过滤（只 project 桶；前导 ./、目录前缀、无命中、case/theory 排除）；
//   4) buildRecallText 的 query 相关片（标题/标签/正文命中，3–5 条，deprecated 排除，共享 token 上限）；
//   5) 纯案例库（只有 cases/，无 packs/）也能在 case 桶被找到。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createCobwebTools, buildRecallText, COBWEB_FIND_KEYS } from '../src/cobweb/index.js'
import { approxTokens } from '../src/influence.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

const execAt = (cwd, sessionId = 'sess-retrieval') => ({ agent: { session: { id: sessionId, header: { cwd } } } })
const makeTools = (env, extra = {}) => Object.fromEntries(createCobwebTools({ getLib: () => env.lib, ...extra }).map((t) => [t.name, t]))

function putFile(root, rel, content) {
  const abs = path.join(root, rel)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(abs, content)
}

const HIT_METHODS = ['标题命中', '标签命中', '正文命中']

// ── 1) 查询误当 ref ────────────────────────────────────────────────────

test('cobweb_find：误判查询回退词面并 note；合法 ref 不存在仍只 note；cobweb_show 仍严格', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    const find = (args) => tools.cobweb_find.execute(args, exec)

    putFile(env.root, 'src/cobweb/search.js', 'export function findConcepts() {}\nexport function refAttempt() {}\n')
    putFile(env.root, 'src/cobweb/recall.js', 'export function buildRecallText() {}\n')
    putFile(env.root, 'src/panel/ui.js', 'export function render() {}\n')

    const ov = await write({ path: 'overview.md', type: 'Overview', title: '检索改进', description: '检索与记忆改进演示', body: '这是 Demo。' })
    const pid = ov.project_id
    await write({
      path: 'elements/csharp.md',
      type: 'Element',
      title: 'C# async 模式',
      description: '查询误判回退示例',
      paths: ['src/cobweb/search.js'],
      body: '把 C# async、React: hooks、node:fs 这类查询当主题词，按词面检索而不是抛引用错误。',
    })
    // 正文含 nope.md：如果“合法 ref 不存在”会回退词面，这条就会被命中。
    await write({
      path: 'elements/nope-md.md',
      type: 'Element',
      title: 'nope.md 说明',
      description: '只用于对照',
      paths: ['src/cobweb/search.js'],
      body: 'nope.md 出现在正文里。',
    })

    // “像引用但不是合法引用”的查询：不抛 E_NODE_ID，回退词面检索并给出 note。
    for (const query of ['C# async', 'React: hooks', 'node:fs']) {
      const r = await find({ query, scope: 'project' })
      assert.equal(r.ok, true, query)
      const hit = r.hits.project.find((h) => h.ref === `project:${pid}/elements/csharp.md`)
      assert.ok(hit, `${query} 应回退词面命中 csharp.md：${JSON.stringify(r.notes)}`)
      assert.notEqual(hit.matched, 'ref')
      assert.ok(r.notes.some((n) => n.includes('query 不是合法引用，已按词面检索')), `${query} 的 notes：${JSON.stringify(r.notes)}`)
    }

    // 已知前缀但语法/路径非法：同样回退词面（不抛 E_NODE_ID）。
    for (const query of ['case:not-an-id', 'cobweb/../x.md']) {
      const r = await find({ query, scope: 'project' })
      assert.equal(r.ok, true, query)
      assert.ok(r.notes.some((n) => n.includes('query 不是合法引用，已按词面检索')), `${query} 的 notes：${JSON.stringify(r.notes)}`)
    }

    // 合法 ref 但不存在：只 note「引用未找到」，不回退词面（nope-md 正文含 nope.md 也不该被命中）。
    const missing = await find({ query: `project:${pid}/nope.md`, scope: 'project' })
    assert.equal(missing.totals.total, 0, JSON.stringify(missing.hits))
    assert.ok(missing.notes.some((n) => /引用未找到/.test(n)))
    assert.equal(missing.notes.some((n) => /query 不是合法引用/.test(n)), false)

    // 合法旧包路径 read 仍是引用（保持“先精确解析”的旧语义）。
    const legacy = await find({ query: 'demo/procedures/foo.md' })
    assert.equal(legacy.hits.theory.length, 1)
    assert.equal(legacy.hits.theory[0].matched, 'ref')
    assert.equal(legacy.notes.some((n) => /query 不是合法引用/.test(n)), false)

    // cobweb_show 仍严格：同一批查询按引用解析报 E_NODE_ID。
    for (const ref of ['C# async', 'React: hooks', 'node:fs', 'artifact:foo']) {
      await assert.rejects(() => tools.cobweb_show.execute({ ref }, exec), (e) => e.code === 'E_NODE_ID', ref)
    }
  } finally {
    cleanupEnv(env)
  }
})

// ── 2) 卡片 status ─────────────────────────────────────────────────────

test('cobweb_find 卡片带 status：deprecated 不隐藏、缺 status 不臆造；case/theory 从记录透传', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    const find = (args) => tools.cobweb_find.execute(args, exec)

    const ov = await write({ path: 'overview.md', type: 'Overview', title: '状态演示', description: '状态演示', body: '正文。' })
    const pid = ov.project_id
    await write({
      path: 'decisions/old.md',
      type: 'Decision',
      title: '旧决定',
      description: '旧决定',
      question_key: 'demo.old',
      choice: '旧',
      why: '旧',
      body: '旧正文。',
    })
    await write({
      path: 'decisions/new.md',
      type: 'Decision',
      title: '新决定',
      description: '新决定',
      question_key: 'demo.new',
      choice: '新',
      why: '新',
      body: '新正文。',
    })
    const dep = await write({ path: 'decisions/old.md', status: 'deprecated', superseded_by: '/decisions/new.md' })
    assert.equal(dep.status, 'deprecated')

    // 手写概念缺 status：find 卡片应为 null（不臆造 draft）。
    putFile(
      env.webDir,
      'elements/no-status.md',
      '---\ntype: Element\ntitle: 无状态元素\ndescription: 手写且没有 status\npaths: [src/a.js]\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\n---\n\n正文。\n',
    )

    // 三桶的卡片都带 status 属性（缺则 null，不隐藏）。
    for (const scope of ['project', 'case', 'theory']) {
      const r = await find({ query: '', scope })
      assert.ok(r.hits[scope].length >= 1, `${scope} 应有命中`)
      assert.equal(
        r.hits[scope].every((h) => Object.prototype.hasOwnProperty.call(h, 'status')),
        true,
        `${scope} 每张卡片都应带 status`,
      )
    }

    // deprecated 不隐藏：旧决定仍能被查到，卡片上能看出 deprecated。
    const old = await find({ query: '旧决定', scope: 'project' })
    const oldCard = old.hits.project.find((h) => h.ref === `project:${pid}/decisions/old.md`)
    assert.ok(oldCard, 'deprecated 概念不应被隐藏')
    assert.equal(oldCard.status, 'deprecated')

    const fresh = await find({ query: '新决定', scope: 'project' })
    assert.equal(fresh.hits.project.find((h) => h.ref === `project:${pid}/decisions/new.md`).status, 'draft')

    const noStatus = await find({ query: '无状态元素', scope: 'project' })
    const nsCard = noStatus.hits.project.find((h) => h.ref === `project:${pid}/elements/no-status.md`)
    assert.ok(nsCard)
    assert.equal(nsCard.status, null, '缺 status 不臆造')
    assert.equal('status' in nsCard, true)

    // case：旧案例记录 status=stable，新案例 status=draft，按案例记录透传到每张卡片。
    const cases = await find({ query: '用甲', scope: 'case' })
    assert.ok(cases.hits.case.length >= 2)
    assert.equal(cases.hits.case.every((h) => typeof h.status === 'string'), true)
    const oldCaseHits = cases.hits.case.filter((h) => h.read === 'demo/cases/old-a.md')
    const newCaseHits = cases.hits.case.filter((h) => h.read === 'cases/c-aaaaaaaaaa/case.md')
    assert.ok(oldCaseHits.length >= 1 && newCaseHits.length >= 1)
    assert.equal(oldCaseHits.every((h) => h.status === 'stable'), true)
    assert.equal(newCaseHits.every((h) => h.status === 'draft'), true)

    // theory：从条目 status 透传。
    const theory = await find({ query: '做法甲', scope: 'theory' })
    assert.ok(theory.hits.theory.length >= 1)
    assert.equal(theory.hits.theory.every((h) => h.status === 'draft'), true)
  } finally {
    cleanupEnv(env)
  }
})

// ── 3) path / at 过滤 ──────────────────────────────────────────────────

test('cobweb_find：path/at 按文件找 Decision/Constraint/锚点；前导 ./、路径前缀、无命中、case/theory 排除', async () => {
  const env = setupEnv()
  try {
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    const find = (args) => tools.cobweb_find.execute(args, exec)

    putFile(env.root, 'src/cobweb/search.js', 'export function findConcepts() {}\nexport function refAttempt() {}\n')
    putFile(env.root, 'src/cobweb/recall.js', 'export function buildRecallText() {}\n')
    putFile(env.root, 'src/panel/ui.js', 'export function render() {}\n')

    const ov = await write({ path: 'overview.md', type: 'Overview', title: '演示项目', description: '演示', body: '正文。' })
    const pid = ov.project_id
    await write({
      path: 'elements/search.md',
      type: 'Element',
      title: '检索入口',
      description: '检索入口文件',
      paths: ['src/cobweb/search.js', 'src/cobweb/recall.js'],
      anchors: [
        { id: 'a1', at: 'src/cobweb/search.js#findConcepts', kind: 'function', note: '统一检索入口' },
        { id: 'a2', at: 'src/cobweb/recall.js#buildRecallText', kind: 'function', note: '每轮切片入口' },
      ],
      body: '词面检索。',
    })
    await write({
      path: 'decisions/use-search.md',
      type: 'Decision',
      title: '检索走词面',
      description: '为什么用词面',
      question_key: 'demo.retrieval',
      choice: '词面',
      why: '轻量',
      paths: ['src/cobweb/search.js'],
      anchors: [{ id: 'a1', at: 'src/cobweb/search.js#refAttempt', kind: 'function', note: '引用解析入口' }],
      body: '决定。',
    })
    await write({
      path: 'constraints/no-panic.md',
      type: 'Constraint',
      title: '查询不抛引用错误',
      description: '误判不抛错',
      paths: ['./src/panel/ui.js'], // 写入时保留前导 ./，过滤时归一化
      body: '约束。',
    })
    await write({
      path: 'constraints/slice-budget.md',
      type: 'Constraint',
      title: '相关片共享预算',
      description: '切片不超上限',
      paths: ['src/cobweb/recall.js'],
      anchors: [{ id: 'a1', at: 'src/cobweb/recall.js#buildRecallText', kind: 'function', note: '切片预算入口' }],
      body: '约束。',
    })

    // 按文件找：Element/Decision 的 paths 与锚点都能命中；空 query + path 可列清单。
    const byFile = await find({ path: 'src/cobweb/search.js' })
    assert.equal(byFile.ok, true)
    assert.equal(byFile.filters.path, 'src/cobweb/search.js')
    assert.deepEqual(byFile.hits.case, [])
    assert.deepEqual(byFile.hits.theory, [])
    // 空 query 列表按 score 平手后的 ref 字典序（既有行为）：decisions < elements。
    assert.deepEqual(byFile.hits.project.map((h) => h.ref), [
      `project:${pid}/decisions/use-search.md`,
      `project:${pid}/elements/search.md`,
    ])
    assert.equal(byFile.hits.project.every((h) => h.matched === 'filter' && h.score === 0), true)
    const el = byFile.hits.project.find((h) => h.ref === `project:${pid}/elements/search.md`)
    assert.deepEqual(el.paths, ['src/cobweb/search.js'], '卡片只带匹配的 path')
    assert.equal(el.anchors.length, 1, '只带该文件上的锚点')
    assert.deepEqual(el.anchors[0], {
      ref: `project:${pid}/elements/search.md#a1`,
      at: 'src/cobweb/search.js#findConcepts',
      kind: 'function',
      note: '统一检索入口',
    })
    assert.equal('body' in el, false, '不返正文')
    const dec = byFile.hits.project.find((h) => h.ref === `project:${pid}/decisions/use-search.md`)
    assert.equal(dec.type, 'Decision')
    assert.deepEqual(dec.paths, ['src/cobweb/search.js'])
    assert.equal(dec.anchors[0].at, 'src/cobweb/search.js#refAttempt')
    assert.equal(dec.anchors[0].kind, 'function')

    // query + path 组合：先按过滤后的项目候选做词面检索（不是空 query 的 filter 命中），
    // 卡片仍带匹配的 paths/anchors。
    const qp = await find({ query: '词面检索', path: 'src/cobweb/search.js', scope: 'project' })
    assert.deepEqual(
      qp.hits.project.map((h) => h.ref).sort(),
      [`project:${pid}/decisions/use-search.md`, `project:${pid}/elements/search.md`].sort(),
    )
    assert.equal(qp.hits.project.every((h) => h.matched === 'title' && (h.paths ?? []).includes('src/cobweb/search.js')), true)
    const qa = await find({ query: '约束', at: 'src/cobweb/recall.js' })
    assert.deepEqual(qa.hits.project.map((h) => h.ref), [`project:${pid}/constraints/slice-budget.md`])
    assert.equal(qa.hits.project[0].matched, 'body')
    assert.equal(qa.hits.project[0].anchors[0].at, 'src/cobweb/recall.js#buildRecallText')

    // 前导 ./：过滤侧 ./ 归一化；存储侧 ./ 也归一化。
    const dotFilter = await find({ path: './src/cobweb/search.js', scope: 'project' })
    assert.deepEqual(dotFilter.hits.project.map((h) => h.ref), byFile.hits.project.map((h) => h.ref))
    const dotStored = await find({ path: 'src/panel/ui.js', scope: 'project' })
    assert.deepEqual(dotStored.hits.project.map((h) => h.ref), [`project:${pid}/constraints/no-panic.md`])
    assert.deepEqual(dotStored.hits.project[0].paths, ['src/panel/ui.js'])
    assert.equal('anchors' in dotStored.hits.project[0], false, '没有锚点匹配时不给 anchors')

    // 路径前缀（目录边界）：src/cobweb 命中其下文件；src/cob 不是目录前缀，不命中。
    const dir = await find({ path: 'src/cobweb' })
    assert.deepEqual(dir.hits.project.map((h) => h.ref), [
      `project:${pid}/constraints/slice-budget.md`,
      `project:${pid}/decisions/use-search.md`,
      `project:${pid}/elements/search.md`,
    ])
    const dirEl = dir.hits.project.find((h) => h.ref === `project:${pid}/elements/search.md`)
    assert.deepEqual(dirEl.paths, ['src/cobweb/search.js', 'src/cobweb/recall.js'])
    assert.equal(dirEl.anchors.length, 2)
    const notDir = await find({ path: 'src/cob', scope: 'project' })
    assert.equal(notDir.totals.total, 0)

    // at：完整 at 精确匹配（卡片只带匹配锚点，不带 paths）。
    const atFull = await find({ at: 'src/cobweb/search.js#findConcepts' })
    assert.deepEqual(atFull.hits.project.map((h) => h.ref), [`project:${pid}/elements/search.md`])
    assert.equal(atFull.hits.project[0].anchors.length, 1)
    assert.equal(atFull.hits.project[0].anchors[0].note, '统一检索入口')
    assert.equal('paths' in atFull.hits.project[0], false)
    const atFullDot = await find({ at: './src/cobweb/search.js#refAttempt', scope: 'project' })
    assert.deepEqual(atFullDot.hits.project.map((h) => h.ref), [`project:${pid}/decisions/use-search.md`])
    // at 路径前缀：recall.js 命中该文件上的两个锚点所在概念。
    const atFile = await find({ at: 'src/cobweb/recall.js' })
    assert.deepEqual(atFile.hits.project.map((h) => h.ref), [
      `project:${pid}/constraints/slice-budget.md`,
      `project:${pid}/elements/search.md`,
    ])
    const atFileEl = atFile.hits.project.find((h) => h.ref === `project:${pid}/elements/search.md`)
    assert.equal(atFileEl.anchors.length, 1)
    assert.equal(atFileEl.anchors[0].at, 'src/cobweb/recall.js#buildRecallText')
    const atDir = await find({ at: 'src/cobweb', scope: 'project' })
    assert.deepEqual(atDir.hits.project.map((h) => h.ref), [
      `project:${pid}/constraints/slice-budget.md`,
      `project:${pid}/decisions/use-search.md`,
      `project:${pid}/elements/search.md`,
    ])
    assert.equal(atDir.hits.project.find((h) => h.ref === `project:${pid}/elements/search.md`).anchors.length, 2)
    // 完整 at 不存在 → 无命中。
    assert.equal((await find({ at: 'src/cobweb/search.js#nope', scope: 'project' })).totals.total, 0)
    // 无命中：path 指向不存在的文件。
    const miss = await find({ path: 'src/nope.js', scope: 'project' })
    assert.equal(miss.totals.total, 0)
    assert.deepEqual(miss.hits.case, [])

    // 只查 project 桶：即便 query 命中案例/理论，带 path/at 也不返回 case/theory。
    const onlyProject = await find({ query: '用甲', path: 'src/cobweb/search.js' })
    assert.deepEqual(onlyProject.hits.case, [])
    assert.deepEqual(onlyProject.hits.theory, [])
    assert.ok(onlyProject.notes.some((n) => /path\/at 只匹配项目概念/.test(n)))
    // 案例锚点的路径（assets/src/a.js#f）在 case 桶里存在，但 path 不查 case 桶。
    const casePath = await find({ path: 'assets/src/a.js' })
    assert.equal(casePath.totals.total, 0)
    assert.deepEqual(casePath.hits.case, [])

    // 空 query + at 也能列清单；无收窄仍 E_EMPTY_QUERY，且文案提到 path/at。
    const listByAt = await find({ at: 'src/cobweb/recall.js#buildRecallText' })
    assert.ok(listByAt.hits.project.length >= 2)
    assert.equal(listByAt.hits.project.every((h) => h.matched === 'filter'), true)
    await assert.rejects(
      () => find({}),
      (e) => e.code === 'E_EMPTY_QUERY' && /path/.test(e.message) && /at/.test(e.message),
    )

    // schema / 描述 / 白名单同步；顶层 at 仍只有 find 接受（write 仍拒绝）。
    assert.ok(tools.cobweb_find.parameters.properties.path, 'find schema 缺 path')
    assert.ok(tools.cobweb_find.parameters.properties.at, 'find schema 缺 at')
    assert.match(tools.cobweb_find.description, /path/)
    assert.match(tools.cobweb_find.description, /at/)
    assert.ok(COBWEB_FIND_KEYS.includes('path'))
    assert.ok(COBWEB_FIND_KEYS.includes('at'))
    await assert.rejects(() => write({ path: 'overview.md', at: 'src/cobweb/search.js' }), (e) => e.code === 'E_ARGS')
  } finally {
    cleanupEnv(env)
  }
})

// ── 4) 纯案例库 ────────────────────────────────────────────────────────

test('cobweb_find：纯案例库（只有 cases/、没有 packs/）仍能在 case 桶被找到；theory 桶仍只在 packs 存在时', async () => {
  const env = setupEnv()
  try {
    // 删掉 packs/，只留 <lib>/cases/<id>/case.md。
    fs.rmSync(path.join(env.lib, 'packs'), { recursive: true, force: true })
    const tools = makeTools(env)
    const exec = execAt(env.root)
    const find = (args) => tools.cobweb_find.execute(args, exec)

    const r = await find({ query: '案例乙', scope: 'case' })
    assert.equal(r.ok, true)
    assert.ok(r.hits.case.length >= 1, `纯案例库应有命中：${JSON.stringify(r.notes)}`)
    assert.equal(r.hits.case.some((h) => h.ref === 'case:c-aaaaaaaaaa' || h.ref.startsWith('case:c-aaaaaaaaaa#')), true)
    assert.equal(r.hits.case.every((h) => h.status === 'draft'), true)
    assert.equal(r.hits.case.every((h) => 'status' in h), true)
    assert.deepEqual(r.hits.theory, [])

    // scope=all：case 仍命中；没有 packs/ 的库 theory 桶为空。
    const all = await find({ query: '案例乙' })
    assert.ok(all.hits.case.length >= 1)
    assert.deepEqual(all.hits.theory, [])

    // 空 query + scope=case 能列清单（案例 + 决定 + 锚点分条）。
    const list = await find({ query: '', scope: 'case' })
    assert.ok(list.hits.case.length >= 3, `应列出案例/决定/锚点：${JSON.stringify(list.hits.case.map((h) => h.ref))}`)

    // theory 桶守卫不变：只有 packs 才 scan 理论；纯案例库查 theory 为空并给 note。
    const theory = await find({ query: '做法甲', scope: 'theory' })
    assert.deepEqual(theory.hits.theory, [])
    assert.ok(theory.notes.some((n) => /packs/.test(n)))
  } finally {
    cleanupEnv(env)
  }
})

// ── 5) buildRecallText：query 相关片 / 预算 / deprecated / 无 query ──────

function writeRecallIndex(env) {
  putFile(
    env.webDir,
    'index.md',
    '---\nokf_version: "0.3"\ntitle: 召回演示\ndescription: recall 测试\n---\n\n# 召回演示\n',
  )
}

function putRecallConcept(env, rel, { type, title, description = '', status, tags = [], body = '' }) {
  const lines = ['---', `type: ${type}`, `title: ${title}`, `description: ${description}`]
  if (status) lines.push(`status: ${status}`)
  if (tags.length) lines.push(`tags: [${tags.join(', ')}]`)
  lines.push('generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }', '---', '', body)
  putFile(env.webDir, rel, `${lines.join('\n')}\n`)
}

// 置顶相关测试的项目身份 / overlay（只读路径：buildRecallText 只读不写）。
const RECALL_PID = 'p-11111111-1111-4111-8111-111111111111'

function putRecallBasis(env, pid = RECALL_PID) {
  putFile(
    env.webDir,
    'basis.json',
    `${JSON.stringify(
      {
        schema: 'dsh-cobweb/basis@1',
        project_id: pid,
        name: '召回演示',
        created_at: '2026-12-19T09:00:00.000Z',
        updated_at: '2026-12-19T09:00:00.000Z',
        git: null,
        derived_from: null,
        basis: { theory: [], cases: [] },
        public: { project: null, library: null },
      },
      null,
      2,
    )}\n`,
  )
}

function putRecallPins(env, pinned, pid = RECALL_PID) {
  putFile(
    env.state,
    `overlay/project-${pid}.json`,
    `${JSON.stringify(
      {
        schema: 'dsh-cobweb/overlay@1',
        scope: { kind: 'project', id: pid },
        updated_at: '2026-12-19T12:00:00.000Z',
        note_seq: 0,
        edges: [],
        notes: [],
        pinned,
      },
      null,
      2,
    )}\n`,
  )
}

test('buildRecallText：无 query 行为不变（带 status/弃用说明）；有 query 给相关片（标题/标签/正文命中），只给标题与命中方式', () => {
  const env = setupEnv()
  try {
    writeRecallIndex(env)
    putRecallConcept(env, 'overview.md', { type: 'Overview', title: '演示项目', description: '项目概览', status: 'draft', body: '这是项目概览正文。' })
    putRecallConcept(env, 'elements/search.md', {
      type: 'Element',
      title: '检索入口',
      description: '词面检索入口',
      status: 'stable',
      tags: ['检索', '查询'],
      body: '按词面匹配项目概念，不返回正文。',
    })
    putRecallConcept(env, 'decisions/recall.md', {
      type: 'Decision',
      title: '每轮项目地图',
      description: '每轮注入入口与标题',
      status: 'draft',
      tags: ['召回', '记忆'],
      body: '相关切片按当前消息词面匹配。',
    })
    putRecallConcept(env, 'constraints/budget.md', {
      type: 'Constraint',
      title: '注入预算',
      description: '不超 token 上限',
      status: 'draft',
      tags: ['预算'],
      body: '地图与相关片共享 200 token 预算。',
    })
    putRecallConcept(env, 'elements/deprecated.md', {
      type: 'Element',
      title: '旧检索入口',
      description: '已弃用做法',
      status: 'deprecated',
      tags: ['检索'],
      body: '旧检索正文。',
    })

    const opts = { cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 200 }
    const base = buildRecallText(opts)
    // 旧行为：入口 + 标题[类型]；现在额外带 status，且 deprecated 排除并注明。
    assert.match(base, /cobweb\/index\.md/)
    assert.match(base, /演示项目\[Overview\] \(draft\)/)
    assert.match(base, /检索入口\[Element\] \(stable\)/)
    assert.match(base, /每轮项目地图\[Decision\] \(draft\)/)
    assert.match(base, /已弃用 1 条（略）/)
    assert.doesNotMatch(base, /旧检索入口/, 'deprecated 不进地图')
    assert.doesNotMatch(base, /相关（/, '无 query 不出现相关片')
    assert.doesNotMatch(base, /命中/)
    // 不注入正文/描述。
    assert.doesNotMatch(base, /按词面匹配项目概念|相关切片按当前消息|项目概览正文/)
    assert.ok(approxTokens(base) <= 200)

    // 无 query / 空串 / 空白：行为一致。
    assert.equal(buildRecallText({ ...opts, query: '' }), base)
    assert.equal(buildRecallText({ ...opts, query: '   ' }), base)

    // 标题命中：只给标题[类型] 与命中方式，不给正文；相关片在地图前。
    const byTitle = buildRecallText({ ...opts, query: '检索入口' })
    assert.match(byTitle, /相关（当前消息词面命中，先看这些）：/)
    assert.match(byTitle, /- 检索入口\[Element\]（标题命中）/)
    assert.doesNotMatch(byTitle, /旧检索入口/, 'deprecated 不因 query 命中而出现')
    assert.doesNotMatch(byTitle, /按词面匹配项目概念|不返回正文/)
    assert.ok(byTitle.indexOf('相关（') < byTitle.indexOf('概念：'), '相关片在地图前')
    assert.ok(approxTokens(byTitle) <= 200)

    // 标签命中：查询只在 tags 里（标题/描述/正文都没有“查询”）。
    const byTag = buildRecallText({ ...opts, query: '查询' })
    assert.match(byTag, /- 检索入口\[Element\]（标签命中）/)
    assert.ok(approxTokens(byTag) <= 200)

    // 正文命中：查询只在正文/描述里。
    const byBody = buildRecallText({ ...opts, query: '共享' })
    assert.match(byBody, /- 注入预算\[Constraint\]（正文命中）/)
    const byDesc = buildRecallText({ ...opts, query: '当前消息' })
    assert.match(byDesc, /- 每轮项目地图\[Decision\]（正文命中）/)

    // 相关片只可能给出这三种命中方式。
    for (const q of ['检索入口', '查询', '共享', '当前消息']) {
      const text = buildRecallText({ ...opts, query: q })
      for (const line of text.split('\n').filter((l) => l.startsWith('- '))) {
        assert.equal(HIT_METHODS.some((m) => line.includes(`（${m}）`)), true, `未知命中方式：${line}`)
      }
    }
  } finally {
    cleanupEnv(env)
  }
})

test('buildRecallText：相关片 3–5 条、与基础地图共享预算不超 maxTokens、query 截断到 500 字', () => {
  const env = setupEnv()
  try {
    writeRecallIndex(env)
    putRecallConcept(env, 'overview.md', { type: 'Overview', title: '演示项目', description: '概览', status: 'draft', body: '概览正文。' })
    for (let i = 0; i < 7; i++) {
      putRecallConcept(env, `elements/hit-${i}.md`, {
        type: 'Element',
        title: `检索命中条目 ${i}`,
        description: '相关条目',
        status: 'draft',
        tags: ['检索'],
        body: '检索相关正文。',
      })
    }
    putRecallConcept(env, 'elements/other.md', { type: 'Element', title: '无关条目', description: '无关', status: 'draft', body: '完全无关的内容。' })
    putRecallConcept(env, 'elements/old.md', {
      type: 'Element',
      title: '检索旧条目',
      description: '旧',
      status: 'deprecated',
      tags: ['检索'],
      body: '检索旧正文。',
    })

    const opts = { cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 200, query: '检索' }
    const text = buildRecallText(opts)
    const sliceLines = text.split('\n').filter((l) => l.startsWith('- '))
    assert.ok(sliceLines.length >= 3 && sliceLines.length <= 5, `相关片应为 3–5 条，实际 ${sliceLines.length}：${sliceLines.join(' | ')}`)
    assert.equal(sliceLines.length, 5, '有 7 条相关命中时取上限 5 条')
    assert.equal(sliceLines.every((l) => /（(标题|标签|正文)命中）$/.test(l)), true)
    assert.doesNotMatch(text, /检索旧条目/, 'deprecated 不进相关片')
    // 基础地图被相关片挤占后仍正确标出可见条目总数（9 条；弃用 1 条不算）。
    assert.match(text, /共 9 条/)
    assert.match(text, /已弃用 1 条（略）/)
    assert.ok(approxTokens(text) <= 200, `≈${approxTokens(text)} token 超出 200`)

    // 共享预算：从极小到正常预算，带不带 query 都不超 maxTokens（极小预算返回空串也不超）。
    for (const maxTokens of [20, 41, 42, 45, 60, 80, 120, 160, 200, 300]) {
      for (const query of ['', '检索', '完全无关的内容']) {
        const t = buildRecallText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens, query })
        assert.ok(approxTokens(t) <= maxTokens, `maxTokens=${maxTokens} query='${query}' 实际 ≈${approxTokens(t)} token`)
      }
    }
    assert.equal(buildRecallText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 20 }), '', '预算连入口都放不下时不注入')

    // query 截断到 500 字：500 字之后的关键词不参与匹配，也不拖垮预算。
    const longQuery = `${'占位'.repeat(300)}检索`
    const capped = buildRecallText({ ...opts, query: longQuery })
    assert.doesNotMatch(capped, /相关（/, '500 字之后的关键词不应命中')
    assert.ok(approxTokens(capped) <= 200)
  } finally {
    cleanupEnv(env)
  }
})

// ── 6) buildRecallText：置顶项（overlay pinned，只读） ──────────────────

test('buildRecallText：置顶项进相关片（无 query 也显示）；忽略 deprecated/不存在/外部 ref；最多 3 条；读失败静默当无置顶', () => {
  const env = setupEnv()
  try {
    writeRecallIndex(env)
    putRecallBasis(env)
    putRecallConcept(env, 'overview.md', { type: 'Overview', title: '演示项目', description: '概览', status: 'draft', body: '概览正文。' })
    putRecallConcept(env, 'elements/pinned-a.md', { type: 'Element', title: '甲条置顶项', description: '被置顶', status: 'stable', body: '甲正文。' })
    putRecallConcept(env, 'elements/pinned-b.md', { type: 'Element', title: '乙条置顶项', description: '被置顶', status: 'draft', body: '乙正文。' })
    putRecallConcept(env, 'elements/pinned-c.md', { type: 'Element', title: '丙条置顶项', description: '被置顶', status: 'draft', body: '丙正文。' })
    putRecallConcept(env, 'elements/pinned-d.md', { type: 'Element', title: '丁条置顶项', description: '第 4 条置顶', status: 'draft', body: '丁正文。' })
    putRecallConcept(env, 'elements/deprecated.md', { type: 'Element', title: '旧置顶项', description: '已弃用', status: 'deprecated', body: '旧正文。' })

    putRecallPins(env, [
      `project:${RECALL_PID}/elements/pinned-a.md`,
      `project:${RECALL_PID}/elements/pinned-b.md#a1`, // 锚点 ref 归到所在概念
      `project:${RECALL_PID}/elements/deprecated.md`, // 已弃用 → 忽略
      `project:${RECALL_PID}/elements/missing.md`, // 不存在 → 忽略
      'case:c-aaaaaaaaaa', // 外部 ref（案例）→ 忽略
      `project:p-00000000-0000-4000-8000-000000000000/elements/x.md`, // 别项目 → 忽略
      `theory:demo@sha256:${'a'.repeat(64)}/procedures/foo.md`, // 外部 ref（理论）→ 忽略
      `project:${RECALL_PID}/elements/pinned-c.md`,
      `project:${RECALL_PID}/elements/pinned-d.md`, // 第 4 条有效置顶 → 超过 3 条被截
    ])

    const opts = { cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 200 }
    const text = buildRecallText(opts)
    const slicePart = text.split('概念：')[0]
    assert.match(slicePart, /相关（置顶项，先看这些）：/)
    const lines = slicePart.split('\n').filter((l) => l.startsWith('- '))
    assert.deepEqual(lines, [
      '- 甲条置顶项[Element]（置顶）',
      '- 乙条置顶项[Element]（置顶）',
      '- 丙条置顶项[Element]（置顶）',
    ])
    assert.doesNotMatch(slicePart, /丁条置顶项/, '置顶最多 3 条')
    assert.doesNotMatch(text, /旧置顶项/, 'deprecated 不出现')
    assert.doesNotMatch(slicePart, /c-aaaaaaaaaa|procedures\/foo|missing/, '外部/不存在 ref 不进相关片')
    assert.doesNotMatch(text, /甲正文|乙正文|丙正文/, '只给标题与原因，不给正文')
    assert.match(text, /已弃用 1 条（略）/)
    assert.ok(approxTokens(text) <= 200, `≈${approxTokens(text)} token 超出 200`)

    // overlay 读取失败（坏 JSON）→ 静默当无置顶，不抛。
    putFile(env.state, `overlay/project-${RECALL_PID}.json`, '{ not json')
    const broken = buildRecallText(opts)
    assert.doesNotMatch(broken, /相关（/)
    assert.match(broken, /甲条置顶项/)

    // 置顶为空 / 没有 overlay：输出一致，回到旧行为（无相关片）。
    putRecallPins(env, [])
    const emptyPins = buildRecallText(opts)
    fs.rmSync(path.join(env.state, 'overlay', `project-${RECALL_PID}.json`))
    const noOverlay = buildRecallText(opts)
    assert.equal(emptyPins, noOverlay)
    assert.doesNotMatch(noOverlay, /相关（/)

    // 没有 basis → 取不到 project_id，即使 overlay 里还有 pinned 也静默无置顶。
    putRecallPins(env, [`project:${RECALL_PID}/elements/pinned-a.md`])
    fs.rmSync(path.join(env.webDir, 'basis.json'))
    assert.doesNotMatch(buildRecallText(opts), /相关（/)
  } finally {
    cleanupEnv(env)
  }
})

test('buildRecallText：置顶 + query 相关合计 ≤5；置顶同时命中 query 写“置顶 · 标题命中”；共享预算；无置顶回到旧行为', () => {
  const env = setupEnv()
  try {
    writeRecallIndex(env)
    putRecallBasis(env)
    putRecallConcept(env, 'overview.md', { type: 'Overview', title: '演示项目', description: '概览', status: 'draft', body: '概览正文。' })
    putRecallConcept(env, 'elements/pin-1.md', { type: 'Element', title: '甲条置顶项', description: '置顶', status: 'draft', body: '固定内容。' })
    putRecallConcept(env, 'elements/pin-2.md', { type: 'Element', title: '乙条置顶项', description: '置顶', status: 'draft', body: '固定内容。' })
    putRecallConcept(env, 'elements/pin-3.md', { type: 'Element', title: '丙条置顶项', description: '置顶', status: 'draft', body: '固定内容。' })
    putRecallConcept(env, 'elements/pin-q.md', { type: 'Element', title: '检索置顶项', description: '置顶且命中', status: 'draft', body: '检索正文。' })
    for (let i = 0; i < 6; i++) {
      putRecallConcept(env, `elements/hit-${i}.md`, { type: 'Element', title: `检索命中条目 ${i}`, description: '相关', status: 'draft', body: '检索正文。' })
    }
    putRecallPins(env, [
      `project:${RECALL_PID}/elements/pin-1.md`,
      `project:${RECALL_PID}/elements/pin-q.md`, // 置顶且命中 query
      `project:${RECALL_PID}/elements/pin-2.md`,
      `project:${RECALL_PID}/elements/pin-3.md`, // 第 4 条有效置顶被截
    ])

    const opts = { cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 200, query: '检索' }
    const text = buildRecallText(opts)
    const slicePart = text.split('概念：')[0]
    assert.match(slicePart, /相关（置顶 \+ 当前消息词面命中，先看这些）：/)
    const lines = slicePart.split('\n').filter((l) => l.startsWith('- '))
    assert.equal(lines.length, 5, `3 置顶 + 2 query 应为 5 条：${lines.join(' | ')}`)
    assert.equal(lines[0], '- 甲条置顶项[Element]（置顶）')
    assert.equal(lines[1], '- 检索置顶项[Element]（置顶 · 标题命中）')
    assert.equal(lines[2], '- 乙条置顶项[Element]（置顶）')
    assert.equal(lines[3], '- 检索命中条目 0[Element]（标题命中）')
    assert.equal(lines[4], '- 检索命中条目 1[Element]（标题命中）')
    assert.doesNotMatch(slicePart, /丙条置顶项/, '第 4 条有效置顶被截')
    assert.ok(approxTokens(text) <= 200, `≈${approxTokens(text)} token 超出 200`)

    // 共享预算：带置顶 + query 在极小到正常预算下都不超 maxTokens。
    for (const maxTokens of [20, 42, 60, 80, 120, 200]) {
      for (const query of ['', '检索', '甲条']) {
        const t = buildRecallText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens, query })
        assert.ok(approxTokens(t) <= maxTokens, `maxTokens=${maxTokens} query='${query}' 实际 ≈${approxTokens(t)} token`)
      }
    }

    // 无置顶：query 相关片回到旧行为（最多 5 条 query 相关，不出现置顶原因）。
    fs.rmSync(path.join(env.state, 'overlay', `project-${RECALL_PID}.json`))
    const noPins = buildRecallText(opts)
    const noPinSlice = noPins.split('概念：')[0]
    assert.match(noPinSlice, /相关（当前消息词面命中，先看这些）：/)
    assert.doesNotMatch(noPinSlice, /（置顶/, '无置顶时相关片不应出现置顶原因')
    assert.equal(noPinSlice.split('\n').filter((l) => l.startsWith('- ')).length, 5)
    assert.ok(approxTokens(noPins) <= 200)
  } finally {
    cleanupEnv(env)
  }
})
