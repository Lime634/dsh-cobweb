// 记忆存储：single-md/multi-md 真源、迁移、备份恢复、损坏可见、导出导入、purge/trash。
// 用独立 tmp 状态目录（test/cobweb-env.mjs），不写真实 ~/.local/state、库或 cobweb/。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createMemoryService } from '../src/memory/service.js'
import { readStore, storeDir, ENTRY_MARK } from '../src/memory/store.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

function makeService(env, baseConfig = {}) {
  const dataDir = path.join(env.state, 'memory')
  const svc = createMemoryService({ dataDir, baseConfig, userName: 'lime' })
  return { svc, dataDir, ctx: { cwd: env.root, sessionId: 'sess-mem' } }
}

async function seed(svc, ctx) {
  const a = await svc.write({ ...ctx, kind: 'fact', title: '项目使用 ESM', body: '这个项目是 ESM（type: module）。', actor: 'model' })
  const b = await svc.write({ ...ctx, kind: 'preference', title: '回答偏好', body: '先给结论，再给理由。', actor: 'model' })
  return { a, b }
}

test('STO-01：manual=single-md 真源；切 balanced 迁移 multi-md；切回不丢条目', async () => {
  const env = setupEnv()
  try {
    const { svc, dataDir, ctx } = makeService(env, {}) // 默认 manual
    const { a, b } = await seed(svc, ctx)
    const dir = storeDir(dataDir, 'project', svc.ctxOf(ctx).projectKey)
    let st = readStore(dir)
    assert.equal(st.format, 'single-md')
    assert.equal(st.entries.length, 2)
    assert.equal(fs.existsSync(path.join(dir, 'MEMORY.md')), true)
    assert.equal(fs.readdirSync(dir).includes('entries'), false, 'single-md 不写 entries/')
    const md = fs.readFileSync(path.join(dir, 'MEMORY.md'), 'utf8')
    assert.equal(md.split(ENTRY_MARK).length - 1, 2, '两条条目各一个分隔标记')
    assert.match(md, /项目使用 ESM/)

    const r = await svc.setPreset('balanced', { ...ctx, actor: 'human:lime' })
    assert.equal(r.preset, 'balanced')
    assert.equal(r.migration.converted, 1)
    assert.ok(r.migration.backup, '迁移前有备份')
    st = readStore(dir)
    assert.equal(st.format, 'multi-md')
    assert.equal(st.entries.length, 2)
    const index = fs.readFileSync(path.join(dir, 'MEMORY.md'), 'utf8')
    assert.match(index, /派生索引/)
    assert.equal(index.split(ENTRY_MARK).length - 1, 0, 'multi-md 的 MEMORY.md 是索引，不是真源')
    assert.equal(fs.readdirSync(path.join(dir, 'entries')).filter((f) => f.endsWith('.md')).length, 2)

    const rd = await svc.read({ ...ctx, ref: a.id })
    assert.equal(rd.entry.title, '项目使用 ESM')
    assert.equal(rd.entry.body, '这个项目是 ESM（type: module）。')

    const r2 = await svc.setPreset('manual', { ...ctx, actor: 'human:lime' })
    assert.equal(r2.migration.converted, 1)
    st = readStore(dir)
    assert.equal(st.format, 'single-md')
    assert.equal(st.entries.length, 2, '切回后条目仍在')
    const md2 = fs.readFileSync(path.join(dir, 'MEMORY.md'), 'utf8')
    assert.equal(md2.split(ENTRY_MARK).length - 1, 2)
    const rd2 = await svc.read({ ...ctx, ref: b.id })
    assert.equal(rd2.entry.body, '先给结论，再给理由。')
  } finally {
    cleanupEnv(env)
  }
})

test('损坏条目可见且写门失败关闭；修复后恢复', async () => {
  const env = setupEnv()
  try {
    const { svc, dataDir, ctx } = makeService(env, { preset: 'balanced' }) // multi-md
    const { a } = await seed(svc, ctx)
    const dir = storeDir(dataDir, 'project', svc.ctxOf(ctx).projectKey)
    fs.writeFileSync(path.join(dir, 'entries', 'm-broken.md'), '---\nnot: [valid\n---\n坏\n')
    const h = await svc.health(ctx)
    assert.equal(h.ok, false)
    assert.ok(h.issues.some((i) => /坏|解析|YAML|frontmatter/.test(i.message)), JSON.stringify(h.issues))
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: '新写入', body: '不应落盘', actor: 'model' }), (e) => e.code === 'E_MEMORY_CORRUPT')
    // reindex 也不能在损坏时静默丢条目：失败并保留坏文件。
    const rx = await svc.reindex({ actor: 'human:lime' })
    assert.equal(rx.ok, false)
    assert.equal(rx.failures.length, 1)
    assert.equal(fs.existsSync(path.join(dir, 'entries', 'm-broken.md')), true, '损坏条目不能被 reindex 静默删掉')
    // 坏文件没有阻止条目读取（读只跳过坏条目并报 warning）；写必须显式修复。
    const rd = await svc.read({ ...ctx, ref: a.id })
    assert.equal(rd.entry.title, '项目使用 ESM')
    fs.rmSync(path.join(dir, 'entries', 'm-broken.md'))
    const h2 = await svc.health(ctx)
    assert.equal(h2.ok, true)
    const w = await svc.write({ ...ctx, kind: 'fact', title: '修复后写入', body: '可以落盘', actor: 'model' })
    assert.equal(w.ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('本地 backup/restore：恢复前自动再备份；条目回到备份时点；审计有记录', async () => {
  const env = setupEnv()
  try {
    const { svc, usrCtx, ctx } = (() => {
      const x = makeService(env, {})
      return { ...x, usrCtx: { ...x.ctx } }
    })()
    const first = await svc.write({ ...ctx, kind: 'fact', title: '备份前的事', body: 'v1', actor: 'model' })
    const bk = await svc.backup({ label: 'test', actor: 'human:lime' })
    assert.equal(bk.ok, true)
    assert.match(bk.name, /test/)
    const second = await svc.write({ ...ctx, kind: 'fact', title: '备份后的事', body: 'v2', actor: 'model' })
    const r = await svc.restore({ name: bk.name, actor: 'human:lime' })
    assert.equal(r.ok, true)
    assert.ok(r.safety, '恢复前自动备份')
    const list = await svc.search({ ...ctx, query: '备份' })
    assert.equal(list.hits.some((h) => h.id === first.id), true)
    assert.equal(list.hits.some((h) => h.id === second.id), false, '备份后的条目被恢复掉')
    assert.ok(svc.backups().some((b) => b.name === r.safety), '恢复前备份在列表里')
    const audit = await svc.auditLog({ limit: 10 })
    assert.ok(audit.audit.some((a) => a.action === 'restore'))
    assert.equal(audit.audit.some((a) => a.id === second.id), false, '恢复备份后，备份后的写入审计也被还原掉（只留 restore 一条）')
    void usrCtx
  } finally {
    cleanupEnv(env)
  }
})

test('导出/导入：JSON 与 Markdown 可读回；导入只进候选；不自动生效', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = makeService(env, {})
    await seed(svc, ctx)
    const j = svc.exportData({ format: 'json' })
    const parsed = JSON.parse(j.text)
    assert.equal(parsed.schema, 'dsh-cobweb/memory-export@1')
    assert.equal(parsed.entries.length, 2)
    assert.equal(j.text.includes('sk-'), false)
    const md = svc.exportData({ format: 'md' })
    assert.equal(md.text.split(ENTRY_MARK).length - 1, 2)

    const imp = await svc.importData({ ...ctx, text: j.text, filename: 'memory.json', actor: 'human:lime' })
    assert.equal(imp.ok, true)
    assert.equal(imp.total, 2)
    assert.equal(imp.created, 2)
    const rv = await svc.review({ ...ctx })
    assert.equal(rv.pendingCount, 2, '导入只进候选')
    // 导入不会覆盖已有 active；搜索默认仍只看到原来的 2 条。
    const active = await svc.search({ ...ctx, query: '' })
    assert.equal(active.count, 2)
    // 人工确认导入候选。
    const one = rv.pending[0]
    const ap = await svc.approve({ ...ctx, id: one.id, actor: 'human:lime' })
    assert.equal(ap.status, 'active')
    assert.equal(ap.trust, 'verified')
    // Markdown 导入也进候选（用独立目录避免 dedupe 干扰）。
    const env2 = setupEnv()
    try {
      const x = makeService(env2, {})
      const r = await x.svc.importData({ ...x.ctx, text: md.text, filename: 'memory.md', actor: 'human:lime' })
      assert.equal(r.ok, true)
      assert.equal(r.created, 2)
      const rv2 = await x.svc.review({ ...x.ctx })
      assert.equal(rv2.pendingCount, 2)
    } finally {
      cleanupEnv(env2)
    }
  } finally {
    cleanupEnv(env)
  }
})

test('手改条目 id 含路径分隔/..：读时列为损坏、写门 fail-closed；不越界写', async () => {
  const env = setupEnv()
  try {
    const { svc, dataDir, ctx } = makeService(env, { preset: 'balanced' }) // multi-md
    await seed(svc, ctx)
    const dir = storeDir(dataDir, 'project', svc.ctxOf(ctx).projectKey)
    const evil = path.join(dir, 'entries', 'bad-id.md')
    fs.writeFileSync(evil, '---\nid: "../../escape"\ntitle: 越界\nkind: fact\nstatus: active\n---\n\n正文\n')
    const h = await svc.health(ctx)
    assert.equal(h.ok, false)
    assert.ok(h.issues.some((i) => /不安全|BAD_ID/.test(i.code + ' ' + i.message)), JSON.stringify(h.issues))
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: '新写', body: 'x', actor: 'model' }), (e) => e.code === 'E_MEMORY_CORRUPT')
    assert.equal(fs.existsSync(path.join(dataDir, 'escape.md')), false, '不能写到 dataDir 外')
    assert.equal(fs.existsSync(path.join(dataDir, 'projects', 'escape.md')), false)
    // 直接写 store 也拒绝不安全 id。
    await assert.rejects(async () => {
      const { writeStore } = await import('../src/memory/store.js')
      writeStore(dir, { format: 'multi-md', entries: [{ id: '../../escape', kind: 'fact', title: 'x', body: 'x', status: 'active', trust: 'explicit' }], scope: 'project', key: svc.ctxOf(ctx).projectKey })
    })
  } finally {
    cleanupEnv(env)
  }
})

test('purge：必须显式确认；进 trash；不再出现在搜索；trash 可查', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = makeService(env, {})
    const w = await svc.write({ ...ctx, kind: 'fact', title: '要硬删的', body: '正文', actor: 'model' })
    await assert.rejects(() => svc.purge({ ...ctx, id: w.id, actor: 'human:lime', yes: false }), (e) => e.code === 'E_MEMORY_CONFIRM')
    await assert.rejects(() => svc.purge({ ...ctx, id: w.id, actor: 'model', yes: true }), (e) => e.code === 'E_MEMORY_HUMAN_ONLY')
    const p = await svc.purge({ ...ctx, id: w.id, actor: 'human:lime', yes: true, reason: '测试' })
    assert.equal(p.purged, true)
    await assert.rejects(() => svc.read({ ...ctx, ref: w.id }), (e) => e.code === 'E_MEMORY_NOT_FOUND')
    const trash = svc.trashList()
    assert.equal(trash.length, 1)
    assert.equal(trash[0].id, w.id)
    assert.equal(trash[0].reason, '测试')
    assert.equal(fs.existsSync(path.join(svc.dataDir, 'trash', `${w.id}.json`)), true)
    const audit = await svc.auditLog({ limit: 5 })
    assert.ok(audit.audit.some((a) => a.action === 'purge'))
  } finally {
    cleanupEnv(env)
  }
})
