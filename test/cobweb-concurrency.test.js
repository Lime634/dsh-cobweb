// 并发/锁/冲突/事务（P4 §4、§7）：同进程排队、跨进程 E_LOCKED、if_match 竞写、移除与更新串行、
// overlay 并发追加、写失败回滚（回滚细节见 cobweb-web.test.js）。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createCobwebTools, appendOverlayOp, overlayFor } from '../src/cobweb/index.js'
import { acquireFileLock, releaseFileLock } from '../src/lock.js'
import { setupEnv, cleanupEnv, tmp, readJson, readActivityRows } from './cobweb-env.mjs'

const execAt = (cwd, sessionId = 'sess-c') => ({ agent: { session: { id: sessionId, header: { cwd } } } })
const makeTools = (env, extra = {}) => Object.fromEntries(createCobwebTools({ getLib: () => env.lib, ...extra }).map((t) => [t.name, t]))

test('同进程并发写不同概念：都落盘、日志 2 行、索引与 basis 一致；读仍可用', async () => {
  const env = setupEnv()
  try {
    const t = makeTools(env)
    const exec = execAt(env.root)
    const [a, b] = await Promise.all([
      t.cobweb_write.execute({ path: 'constraints/a.md', type: 'Constraint', title: '约束甲', description: '约束甲', refs: ['demo/procedures/foo.md'] }, exec),
      t.cobweb_write.execute({ path: 'constraints/b.md', type: 'Constraint', title: '约束乙', description: '约束乙', refs: ['case:c-aaaaaaaaaa#a1'] }, exec),
    ])
    assert.equal(a.ok, true, JSON.stringify(a.issues))
    assert.equal(b.ok, true, JSON.stringify(b.issues))
    assert.equal(a.project_id, b.project_id)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'a.md')), true)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'b.md')), true)
    assert.match(fs.readFileSync(path.join(env.webDir, 'constraints', 'index.md'), 'utf8'), /约束甲/)
    assert.match(fs.readFileSync(path.join(env.webDir, 'constraints', 'index.md'), 'utf8'), /约束乙/)
    const log = fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8')
    assert.equal((log.match(/^- 新增「约束[甲乙]」constraints\/[ab]\.md$/gm) ?? []).length, 2)
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis.basis.theory.some((x) => x.pack === 'demo'), true)
    assert.equal(basis.basis.cases.some((x) => x.case_id === 'c-aaaaaaaaaa'), true)

    const chk = await t.cobweb_check.execute({}, exec)
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.equal(chk.concepts, 2)
    const found = await t.cobweb_find.execute({ query: '约束乙', scope: 'project' }, exec)
    assert.ok(found.hits.project.length >= 1)
    assert.equal(found.hits.project[0].ref.endsWith('/constraints/b.md'), true, '更贴题的那条排前')
  } finally {
    cleanupEnv(env)
  }
})

test('同决策/同概念 if_match 竞写：1 成功 1 E_CONFLICT，零落盘；remove 与 update 串行不丢日志/索引', async () => {
  const env = setupEnv()
  try {
    const t = makeTools(env)
    const exec = execAt(env.root)
    const first = await t.cobweb_write.execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '第一版' }, exec)
    const stale = first.generated.at
    // 两个并发写都带同一个旧 if_match：锁内串行 → 先到者成功，后到者读回新文件 → E_CONFLICT。
    const [r1, r2] = await Promise.allSettled([
      t.cobweb_write.execute({ path: 'overview.md', description: 'A 写', if_match: stale }, exec),
      t.cobweb_write.execute({ path: 'overview.md', description: 'B 写', if_match: stale }, exec),
    ])
    const okOnes = [r1, r2].filter((r) => r.status === 'fulfilled')
    const conflicts = [r1, r2].filter((r) => r.status === 'rejected')
    assert.equal(okOnes.length, 1)
    assert.equal(conflicts.length, 1)
    assert.equal(conflicts[0].reason.code, 'E_CONFLICT')
    const file = fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8')
    assert.match(file, /A 写|B 写/)
    assert.equal((file.match(/A 写|B 写/g) ?? []).length, 1, '只写入成功的那一版')
    assert.equal((await t.cobweb_check.execute({}, exec)).ok, true)

    // remove 与 update 串行：不丢日志/索引。
    await t.cobweb_write.execute({ path: 'constraints/r.md', type: 'Constraint', title: '待移除', description: '待移除' }, exec)
    await t.cobweb_write.execute({ path: 'constraints/u.md', type: 'Constraint', title: '待更新', description: '待更新' }, exec)
    const [rm, up] = await Promise.allSettled([
      t.cobweb_write.execute({ path: 'constraints/r.md', remove: true }, exec),
      t.cobweb_write.execute({ path: 'constraints/u.md', description: '已更新' }, exec),
    ])
    assert.equal(rm.status, 'fulfilled', rm.reason?.message)
    assert.equal(up.status, 'fulfilled', up.reason?.message)
    assert.equal(rm.value.removed, true)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'r.md')), false)
    assert.match(fs.readFileSync(path.join(env.webDir, 'constraints', 'u.md'), 'utf8'), /已更新/)
    const log = fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8')
    assert.match(log, /- 移除「待移除」constraints\/r\.md/)
    assert.match(log, /- 更新「待更新」constraints\/u\.md/)
    assert.equal((await t.cobweb_check.execute({}, exec)).ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('E_LOCKED：外部进程持租约时写不落盘、读仍可用；释放后可写', async () => {
  const env = setupEnv()
  try {
    const lockRoot = tmp('cobweb-locks-')
    const t = makeTools(env, { lockRoot })
    const exec = execAt(env.root)
    const seed = await t.cobweb_write.execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '第一版' }, exec)
    assert.equal(seed.ok, true)

    // 模拟另一个进程持有 webDir 锁。
    const held = acquireFileLock(env.webDir, { lockRoot })
    assert.ok(held, '外部租约应拿到')
    try {
      const before = fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8')
      await assert.rejects(
        () => t.cobweb_write.execute({ path: 'overview.md', description: '不该写进去' }, exec),
        (e) => e.code === 'E_LOCKED' && /E_LOCKED/.test(e.message),
      )
      assert.equal(fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8'), before)
      assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'locked.md')), false)
      // 读不取锁：find/show/check 仍可用。
      const found = await t.cobweb_find.execute({ query: 'Demo', scope: 'project' }, exec)
      assert.equal(found.hits.project.length, 1)
      const shown = await t.cobweb_show.execute({ ref: `project:${seed.project_id}/overview.md` }, exec)
      assert.equal(shown.kind, 'project_concept')
      const chk = await t.cobweb_check.execute({}, exec)
      assert.equal(chk.ok, true)
      // remove 同样受项目锁保护。
      await assert.rejects(() => t.cobweb_write.execute({ path: 'overview.md', remove: true }, exec), (e) => e.code === 'E_LOCKED')
    } finally {
      releaseFileLock(held)
    }
    // 释放后可写。
    const after = await t.cobweb_write.execute({ path: 'overview.md', description: '释放后写入' }, exec)
    assert.equal(after.ok, true)
    assert.match(fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8'), /释放后写入/)
  } finally {
    cleanupEnv(env)
  }
})

test('overlay 并发追加：边都在、note id 唯一；by 服务端确定、只写 overlay 不碰项目', async () => {
  const env = setupEnv()
  try {
    const t = makeTools(env)
    const exec = execAt(env.root)
    const w = await t.cobweb_write.execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '演示' }, exec)
    const pid = w.project_id
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    const digest = basis.basis.theory?.[0]?.digest ?? 'sha256:' + '0'.repeat(64)
    // 先写一个带 refs 的决定，让 basis 里有 demo 的 pin。
    await t.cobweb_write.execute(
      { path: 'decisions/d.md', type: 'Decision', title: '用甲', description: '用甲', question_key: 'demo.use_a', choice: '甲', why: '因为', refs: ['demo/procedures/foo.md'] },
      exec,
    )
    const pin = readJson(path.join(env.webDir, 'basis.json')).basis.theory[0].digest
    const projectRef = `project:${pid}/overview.md`
    const theoryRef = `theory:demo@${pin}/procedures/foo.md`
    const ctx = { libraryDir: env.lib, project: { project_id: pid, root: env.root } }
    const by = 'human:lime'
    const projectBytes = () => [
      fs.readFileSync(path.join(env.webDir, 'overview.md'), 'utf8'),
      fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8'),
      fs.readFileSync(path.join(env.webDir, 'basis.json'), 'utf8'),
    ].join('\u0000')
    const before = projectBytes()
    const stateBefore = readActivityRows(env.state).length

    const [e1, e2] = await Promise.all([
      appendOverlayOp({ scope: { kind: 'project', id: pid }, op: 'add_edge', from: projectRef, to: theoryRef, kind: 'related', note: '甲', by, ctx }),
      appendOverlayOp({ scope: { kind: 'project', id: pid }, op: 'add_edge', from: projectRef, to: 'case:c-aaaaaaaaaa', kind: 'aligns_with', evidence: ['案例锚点 a1'], by, ctx }),
    ])
    assert.equal(e1.changed, true)
    assert.equal(e2.changed, true)
    const [n1, n2] = await Promise.all([
      appendOverlayOp({ scope: { kind: 'project', id: pid }, op: 'add_note', node: projectRef, text: '第一条笔记', by, ctx }),
      appendOverlayOp({ scope: { kind: 'project', id: pid }, op: 'add_note', node: projectRef, text: '第二条笔记', by, ctx }),
    ])
    assert.equal(n1.changed, true)
    assert.equal(n2.changed, true)
    const { overlay, issues } = overlayFor({ kind: 'project', id: pid }, ctx)
    assert.deepEqual(issues.filter((i) => i.level === 'FAIL'), [])
    assert.equal(overlay.edges.length, 2)
    assert.equal(overlay.edges.every((e) => e.by === by), true, 'by 由服务端确定')
    const ids = overlay.notes.map((n) => n.id)
    assert.equal(ids.length, 2)
    assert.equal(new Set(ids).size, 2, 'note id 唯一')
    assert.deepEqual(ids.sort(), ['n-1', 'n-2'])
    assert.equal(overlay.note_seq, 2)
    // 只写 overlay：项目文件与 activity 都没动。
    assert.equal(projectBytes(), before)
    assert.equal(readActivityRows(env.state).length, stateBefore)
    // 越界边（两端都不在 scope）→ E_OVERLAY_EDGE，不写。
    await assert.rejects(
      () => appendOverlayOp({ scope: { kind: 'project', id: pid }, op: 'add_edge', from: 'case:c-aaaaaaaaaa', to: theoryRef, kind: 'related', by, ctx }),
      (e) => e.code === 'E_OVERLAY_EDGE',
    )
    // scope 对象不可解析 → E_NOT_FOUND。
    await assert.rejects(
      () => appendOverlayOp({ scope: { kind: 'case', id: 'c-ffffffffff' }, op: 'add_note', node: 'case:c-ffffffffff', text: 'x', by, ctx }),
      (e) => e.code === 'E_NOT_FOUND',
    )
  } finally {
    cleanupEnv(env)
  }
})
