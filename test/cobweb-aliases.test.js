// 别名一版（P4 §3）：scribe_ask → find（library）、scribe_show → show（ref 直通 + 旧 {slug,file}）。
// 替代已删除的 test/cobweb-tools.test.js（旧工具退役）。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createCobwebTools } from '../src/cobweb/index.js'
import { setupEnv, cleanupEnv, readActivityRows, readJson } from './cobweb-env.mjs'

const execAt = (cwd, sessionId = 'sess-alias') => ({ agent: { session: { id: sessionId, header: { cwd } } } })
const makeTools = (env) => Object.fromEntries(createCobwebTools({ getLib: () => env.lib }).map((t) => [t.name, t]))

test('scribe_ask：只查库（case+theory）、默认 top 20、夹 30、E_EMPTY_QUERY、与 find 同形、activity 记 find/all', async () => {
  const env = setupEnv()
  try {
    const t = makeTools(env)
    const exec = execAt(env.root)
    const ask = (args) => t.scribe_ask.execute(args, exec)
    const r = await ask({ query: '做法甲' })
    assert.equal(r.ok, true)
    assert.equal(r.scope, 'library')
    assert.deepEqual(r.hits.project, [])
    assert.ok(r.hits.theory.length >= 1)
    assert.ok(r.totals.total >= 1)
    assert.equal(Array.isArray(r.inferred), true)
    assert.ok(r.notes.some((n) => /cobweb_find/.test(n)), 'notes 提示迁移')
    assert.equal(typeof r.hits.theory[0].ref, 'string')
    assert.equal(typeof r.hits.theory[0].read, 'string')

    // 案例也能命中（旧式/新式），与 find 同形。
    const c = await ask({ query: '案例' })
    assert.ok(c.hits.case.length >= 1)
    assert.equal(c.hits.case.every((h) => h.kind === 'case'), true)

    // 空 query / 缺 query → E_EMPTY_QUERY / E_ARGS。
    await assert.rejects(() => ask({ query: '   ' }), (e) => e.code === 'E_EMPTY_QUERY')
    await assert.rejects(() => ask({}), (e) => e.code === 'E_EMPTY_QUERY')
    await assert.rejects(() => ask({ query: 'x', scope: 'project' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => ask({ query: 'x', top: 1, nope: 1 }), (e) => e.code === 'E_ARGS')

    // activity：kind=find、source=tool、scope 归一化为 all（不是 library），且只一条。
    const before = readActivityRows(env.state).length
    await ask({ query: '做法甲', top: 2 })
    const rows = readActivityRows(env.state)
    assert.equal(rows.length, before + 1)
    const last = rows.at(-1)
    assert.equal(last.kind, 'find')
    assert.equal(last.source, 'tool')
    assert.equal(last.scope, 'all')
    assert.equal(last.query, '做法甲')
    assert.ok(Array.isArray(last.refs) && last.refs.length >= 1 && last.refs.length <= 2)
    // 默认 top 20：找不到 20 条时就是全部；传 1000 夹到 30。
    const many = await ask({ query: '甲', top: 1000 })
    assert.ok(many.hits.case.length <= 30 && many.hits.theory.length <= 30)
  } finally {
    cleanupEnv(env)
  }
})

test('scribe_show：{ref} 直通；{slug,file} 理论/旧案例；{slug} 报 E_ARGS 给替代；单次 activity；notes 提示迁移', async () => {
  const env = setupEnv()
  try {
    const t = makeTools(env)
    const exec = execAt(env.root)
    const show = (args) => t.scribe_show.execute(args, exec)

    // 先写一条项目概念，供 {ref} 直通。
    await t.cobweb_write.execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '演示', body: '正文。' }, exec)
    const pid = readJson(path.join(env.webDir, 'basis.json')).project_id

    const before = readActivityRows(env.state).length
    const byRef = await show({ ref: `project:${pid}/overview.md` })
    assert.equal(byRef.kind, 'project_concept')
    assert.equal(byRef.title, 'Demo')
    assert.ok(byRef.notes.some((n) => /cobweb_show/.test(n)), 'notes 提示迁移')
    assert.equal(readActivityRows(env.state).length, before + 1, '单次 activity')
    assert.equal(readActivityRows(env.state).at(-1).kind, 'open')

    // 旧 {slug,file}：理论包内路径 → theory ref。
    const th = await show({ slug: 'demo', file: 'procedures/foo.md' })
    assert.equal(th.kind, 'theory')
    assert.equal(th.resolved, true)
    assert.match(th.ref, /^theory:demo@sha256:[0-9a-f]{64}\/procedures\/foo\.md$/)
    assert.match(th.content.text, /校验放进工具/)
    // 旧 {slug,file}：cases/<x>.md → 旧案例（legacy_ref → case:<id>）。
    const oldCase = await show({ slug: 'demo', file: 'cases/old-a.md' })
    assert.equal(oldCase.kind, 'case')
    assert.equal(oldCase.ref, 'case:c-ad91074f78')
    assert.equal(oldCase.read, 'demo/cases/old-a.md')
    assert.equal(oldCase.content.readonly, true)
    // family 仅兼容收参不生效。
    const withFam = await show({ ref: 'case:c-ad91074f78', family: 'whatever' })
    assert.equal(withFam.kind, 'case')
    // 新式案例 read 兜底：cases/<id>/case.md。
    const newCase = await show({ ref: 'cases/c-aaaaaaaaaa/case.md' })
    assert.equal(newCase.kind, 'case')
    assert.equal(newCase.ref, 'case:c-aaaaaaaaaa')

    // {slug} 包摘要不再支持 → E_ARGS 指向替代；两者都不给 → E_ARGS。
    await assert.rejects(() => show({ slug: 'demo' }), (e) => e.code === 'E_ARGS' && /cobweb_find|scribe case list|scribe lib list/.test(e.message))
    await assert.rejects(() => show({}), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => show({ ref: 'cobweb/overview.md', slug: 'demo', file: 'procedures/foo.md' }), (e) => e.code === 'E_ARGS')
    await assert.rejects(() => show({ ref: 'case:c-ffffffffff' }), (e) => e.code === 'E_NOT_FOUND')
    // 别名不能写：没有 write/check 类参数。
    await assert.rejects(() => show({ ref: 'cobweb/overview.md', remove: true }), (e) => e.code === 'E_ARGS')
  } finally {
    cleanupEnv(env)
  }
})

test('别名仍在注册集里（4 正名 + 2 别名），但描述标注过渡；核心函数本身不记账', async () => {
  const env = setupEnv()
  try {
    const list = createCobwebTools({ getLib: () => env.lib })
    assert.deepEqual(list.map((t) => t.name), ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check', 'scribe_ask', 'scribe_show'])
    assert.match(list.find((t) => t.name === 'scribe_ask').description, /别名/)
    assert.match(list.find((t) => t.name === 'scribe_show').description, /别名/)
    // 直接调核心（不经工具）不写 activity。
    const { findConcepts, showNode } = await import('../src/cobweb/index.js')
    findConcepts({ projectRoot: env.root, libraryDir: env.lib, query: '做法甲' })
    showNode({ ref: 'case:c-aaaaaaaaaa', root: env.root, libraryDir: env.lib })
    assert.equal(readActivityRows(env.state).length, 0, '核心函数不记 activity')
  } finally {
    cleanupEnv(env)
  }
})
