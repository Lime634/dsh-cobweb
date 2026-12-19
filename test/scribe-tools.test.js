// 旧 scribe_* 工具退役后的别名冒烟测试（P4 §3）：保留此文件是因为项目 cobweb/ 的 paths 仍引用它；
// 详细别名覆盖在 test/cobweb-aliases.test.js。旧 read-tools/write-tools 实现已不再注册给模型。
import test from 'node:test'
import assert from 'node:assert/strict'

import { createCobwebTools } from '../src/cobweb/index.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

test('scribe_ask / scribe_show 别名仍在注册集（一版），描述标注过渡并提示迁移', () => {
  const env = setupEnv()
  try {
    const list = createCobwebTools({ getLib: () => env.lib })
    const names = list.map((t) => t.name)
    assert.deepEqual(names, ['cobweb_find', 'cobweb_show', 'cobweb_write', 'cobweb_check', 'scribe_ask', 'scribe_show'])
    const ask = list.find((t) => t.name === 'scribe_ask')
    const show = list.find((t) => t.name === 'scribe_show')
    assert.match(ask.description, /cobweb_find/)
    assert.match(ask.description, /别名/)
    assert.match(show.description, /cobweb_show/)
    assert.match(show.description, /别名/)
    // 旧 7 个知识库工具不再注册（list/lint/case/build/fill 与验收工具）。
    for (const gone of ['scribe_list', 'scribe_lint', 'scribe_case', 'scribe_build', 'scribe_fill', 'scribe_verify', 'scribe_check']) {
      assert.equal(names.includes(gone), false)
    }
  } finally {
    cleanupEnv(env)
  }
})

test('scribe_ask 走 find（library，E_EMPTY_QUERY）；scribe_show {slug} 报 E_ARGS 指向替代', async () => {
  const env = setupEnv()
  try {
    const t = Object.fromEntries(createCobwebTools({ getLib: () => env.lib }).map((x) => [x.name, x]))
    const exec = { agent: { session: { id: 'sess-st', header: { cwd: env.root } } } }
    const r = await t.scribe_ask.execute({ query: '做法甲' }, exec)
    assert.equal(r.scope, 'library')
    assert.deepEqual(r.hits.project, [])
    assert.ok(r.hits.theory.length >= 1)
    assert.ok(r.notes.some((n) => /cobweb_find/.test(n)))
    await assert.rejects(() => t.scribe_ask.execute({ query: '' }, exec), (e) => e.code === 'E_EMPTY_QUERY')
    await assert.rejects(() => t.scribe_show.execute({ slug: 'demo' }, exec), (e) => e.code === 'E_ARGS' && /cobweb_find|scribe case list|scribe lib list/.test(e.message))
  } finally {
    cleanupEnv(env)
  }
})
