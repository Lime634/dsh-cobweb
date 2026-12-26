// 记忆服务语义：显式写/读/搜索/更新/去重、候选→人确认、自证禁止、降级、取代/失效、
// 归档/恢复、脱敏、审计、作用域与冲突提示。全部走临时状态目录。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { createMemoryService } from '../src/memory/service.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

function make(env, baseConfig = {}) {
  const dataDir = path.join(env.state, 'memory')
  const svc = createMemoryService({ dataDir, baseConfig, userName: 'lime' })
  return { svc, dataDir, ctx: { cwd: env.root, sessionId: 'sess-mem' } }
}

test('显式写入/搜索/读取/更新/去重；read_count 递增；verified 内容变更降级', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = make(env)
    const w = await svc.write({ ...ctx, kind: 'fact', title: '项目使用 ESM', body: '这个项目 type: module。', tags: ['stack'], actor: 'model' })
    assert.equal(w.action, 'created')
    assert.equal(w.status, 'active')
    assert.equal(w.trust, 'explicit')
    assert.equal(w.scope, 'project')
    assert.equal(w.candidate, false)

    const s = await svc.search({ ...ctx, query: 'ESM' })
    assert.equal(s.count, 1)
    assert.equal(s.hits[0].id, w.id)
    assert.equal(s.hits[0].trust, 'explicit')

    const r1 = await svc.read({ ...ctx, ref: w.id })
    assert.equal(r1.entry.read_count, 1)
    const r2 = await svc.read({ ...ctx, ref: w.ref })
    assert.equal(r2.entry.read_count, 2)

    // 更新：版本递增；内容变化；不新增条目。
    const u = await svc.write({ ...ctx, id: w.id, body: '这个项目是 ESM（type: module），Node >= 20。', actor: 'model' })
    assert.equal(u.action, 'updated')
    assert.equal(u.version, 2)
    assert.equal(u.dedupe, true)
    assert.equal((await svc.search({ ...ctx, query: 'ESM' })).count, 1)

    // 同标题同 kind 的 active：直写按去重更新（不是新建）。
    const d = await svc.write({ ...ctx, kind: 'fact', title: '项目使用 ESM', body: '这个项目是 ESM（type: module），Node >= 20；pnpm。', actor: 'model' })
    assert.equal(d.dedupe, true)
    assert.equal(d.action, 'updated')
    assert.equal(d.id, w.id)
    assert.equal((await svc.search({ ...ctx, query: 'ESM' })).totalMatched, 1)

    // 候选 → 人确认 → verified；模型更新内容后降级，不保留 human verified。
    const c = await svc.write({ ...ctx, kind: 'preference', title: '回答偏好', body: '先给结论。', mode: 'candidate', actor: 'model' })
    await svc.approve({ ...ctx, id: c.id, actor: 'human:lime' })
    let rd = await svc.read({ ...ctx, ref: c.id })
    assert.equal(rd.entry.trust, 'verified')
    assert.equal(rd.entry.verified.by, 'human:lime')
    const changed = await svc.write({ ...ctx, id: c.id, body: '先给结论，再给理由。', actor: 'model' })
    assert.equal(changed.entry.trust, 'explicit')
    assert.equal(changed.entry.verified, undefined)
    assert.ok(changed.warnings.some((x) => /verified/.test(x)))

    // 人重新确认 active 未核实条目（内容变更降级后的再确认入口）。
    const re = await svc.approve({ ...ctx, id: c.id, actor: 'human:lime' })
    assert.equal(re.status, 'active')
    assert.equal(re.trust, 'verified')
    assert.equal(re.verified.by, 'human:lime')

    // 绕过尝试：verified → dispute → 模型改正文 → restore，不能把 verified 保留到新内容上。
    const c2 = await svc.write({ ...ctx, kind: 'fact', title: '已核实事实', body: '原内容', mode: 'candidate', actor: 'model' })
    await svc.approve({ ...ctx, id: c2.id, actor: 'human:lime' })
    await svc.forget({ ...ctx, id: c2.id, action: 'dispute', reason: '先争议', actor: 'model' })
    const tampered = await svc.write({ ...ctx, id: c2.id, body: '模型改写后的内容', actor: 'model' })
    assert.equal(tampered.entry.trust, 'explicit', '非 active 状态改内容也要降级 verified')
    assert.equal(tampered.entry.verified, undefined)
    const restored = await svc.forget({ ...ctx, id: c2.id, action: 'restore', actor: 'model' })
    assert.equal(restored.status, 'active')
    assert.equal(restored.trust, 'explicit')
    assert.equal(restored.entry.verified, undefined)
    assert.equal(restored.entry.body, '模型改写后的内容')
  } finally {
    cleanupEnv(env)
  }
})

test('候选：默认搜索/注入不可见；只有人能 approve/dismiss；verified 只能人写', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = make(env)
    const c = await svc.write({ ...ctx, kind: 'preference', title: '回答偏好', body: '先给结论。', mode: 'candidate', actor: 'model' })
    assert.equal(c.status, 'candidate')
    assert.equal((await svc.search({ ...ctx, query: '回答' })).count, 0)
    assert.equal((await svc.search({ ...ctx, query: '回答', include: ['candidate'] })).count, 1)

    // 候选里不能自带 verified/status；服务层的写入参数也没有这些入口。
    const rv = await svc.review({ ...ctx })
    assert.equal(rv.pendingCount, 1)
    assert.equal(rv.pending[0].status, 'candidate')
    await assert.rejects(() => svc.approve({ ...ctx, id: c.id, actor: 'model' }), (e) => e.code === 'E_MEMORY_HUMAN_ONLY')
    await assert.rejects(() => svc.dismiss({ ...ctx, id: c.id, actor: 'model' }), (e) => e.code === 'E_MEMORY_HUMAN_ONLY')

    const ap = await svc.approve({ ...ctx, id: c.id, actor: 'human:lime' })
    assert.equal(ap.status, 'active')
    assert.equal(ap.trust, 'verified')
    assert.equal(ap.verified.by, 'human:lime')
    assert.equal((await svc.search({ ...ctx, query: '回答' })).count, 1)

    // 已生效条目不能当候选再 dismiss。
    await assert.rejects(() => svc.dismiss({ ...ctx, id: c.id, actor: 'human:lime' }), (e) => e.code === 'E_MEMORY_STATUS')

    // 候选 dismiss → rejected → restore 回 candidate（不是直接 active）。
    const c2 = await svc.write({ ...ctx, kind: 'fact', title: '待否定', body: '内容', mode: 'candidate', actor: 'model' })
    const di = await svc.dismiss({ ...ctx, id: c2.id, actor: 'human:lime', reason: '不准确' })
    assert.equal(di.status, 'rejected')
    assert.equal((await svc.search({ ...ctx, query: '待否定' })).count, 0)
    const rs = await svc.forget({ ...ctx, id: c2.id, action: 'restore', actor: 'model' })
    assert.equal(rs.status, 'candidate')
    const di2 = await svc.dismiss({ ...ctx, id: c2.id, actor: 'human:lime' })
    assert.equal(di2.status, 'rejected')
    await assert.rejects(() => svc.dismiss({ ...ctx, id: c2.id, actor: 'human:lime' }), (e) => e.code === 'E_MEMORY_STATUS') // 已 rejected 不可再 dismiss
  } finally {
    cleanupEnv(env)
  }
})

test('supersedes：直写立即取代；候选只在人确认后取代；冲突/过期只提示不自动裁决', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = make(env)
    const old = await svc.write({ ...ctx, kind: 'fact', title: '旧方案', body: '用 A。', actor: 'model' })
    const cand = await svc.write({ ...ctx, kind: 'fact', title: '新方案', body: '用 B。', supersedes: old.id, mode: 'candidate', actor: 'model' })
    // 候选还没批准：旧条目仍 active；候选不进自动面。
    assert.equal((await svc.read({ ...ctx, ref: old.id })).entry.status, 'active')
    assert.equal(cand.candidate, true)
    const ap = await svc.approve({ ...ctx, id: cand.id, actor: 'human:lime' })
    assert.equal(ap.superseded, old.id)
    assert.equal((await svc.read({ ...ctx, ref: old.id })).entry.status, 'superseded')

    // 直写取代：立即生效。
    const old2 = await svc.write({ ...ctx, kind: 'fact', title: '旧决定', body: '决定 A。', actor: 'model' })
    const nw = await svc.write({ ...ctx, kind: 'fact', title: '新决定', body: '决定 B。', supersedes: old2.id, actor: 'model' })
    assert.equal(nw.superseded, old2.id)
    assert.equal((await svc.read({ ...ctx, ref: old2.id })).entry.status, 'superseded')
    // 默认检索排除 superseded；显式 include 可查。
    assert.equal((await svc.search({ ...ctx, query: '旧决定' })).hits.some((h) => h.id === old2.id), false)
    assert.equal((await svc.search({ ...ctx, query: '旧决定', include: ['superseded'] })).hits.some((h) => h.id === old2.id), true)
    // 只能取代同作用域存在的条目。
    await assert.rejects(() => svc.write({ ...ctx, kind: 'fact', title: '无目标', body: 'x', supersedes: 'm-none' }), (e) => e.code === 'E_MEMORY_NOT_FOUND')

    // 过期：默认搜索排除；include_expired 可查；不自动注入（注入在另一文件测）。
    const exp = await svc.write({ ...ctx, kind: 'fact', title: '过期约定', body: '到 2020 年。', valid_until: '2020-01-01T00:00:00Z', actor: 'model' })
    assert.equal(exp.ok, true)
    assert.equal((await svc.search({ ...ctx, query: '过期约定' })).count, 0)
    const se = await svc.search({ ...ctx, query: '过期约定', includeExpired: true })
    assert.equal(se.count, 1)
    assert.equal(se.hits[0].expired, true)
    const rv = await svc.review({ ...ctx })
    assert.ok(rv.expired.some((x) => x.id === exp.id))

    // 冲突只提示：把另一条 active 更新成同标题，形成同作用域同 kind 同标题两条。
    const a = await svc.write({ ...ctx, kind: 'fact', title: '冲突甲', body: '甲内容。', actor: 'model' })
    const b = await svc.write({ ...ctx, kind: 'fact', title: '冲突乙', body: '乙内容。', actor: 'model' })
    await svc.write({ ...ctx, id: b.id, title: '冲突甲', actor: 'model' })
    const rv2 = await svc.review({ ...ctx })
    const conf = rv2.conflicts.find((x) => x.title === '冲突甲')
    assert.ok(conf, JSON.stringify(rv2.conflicts))
    assert.deepEqual(conf.ids.sort(), [a.id, b.id].sort())
    assert.equal((await svc.search({ ...ctx, query: '冲突甲' })).count, 2, '不自动裁决/删除')
  } finally {
    cleanupEnv(env)
  }
})

test('归档/恢复/争议；脱敏与审计不落密钥；模型不能硬删', async () => {
  const env = setupEnv()
  try {
    const { svc, dataDir, ctx } = make(env)
    const w = await svc.write({ ...ctx, kind: 'fact', title: '归档测试', body: '正文', actor: 'model' })
    await svc.forget({ ...ctx, id: w.id, action: 'archive', reason: '旧了', actor: 'model' })
    assert.equal((await svc.search({ ...ctx, query: '归档测试' })).count, 0)
    const rs = await svc.forget({ ...ctx, id: w.id, action: 'restore', actor: 'model' })
    assert.equal(rs.status, 'active')
    const dp = await svc.forget({ ...ctx, id: w.id, action: 'dispute', reason: '有争议', actor: 'model' })
    assert.equal(dp.status, 'disputed')
    assert.equal((await svc.search({ ...ctx, query: '归档测试' })).count, 0)
    const rv = await svc.review({ ...ctx })
    assert.ok(rv.pending.some((x) => x.id === w.id && x.status === 'disputed'))
    await svc.forget({ ...ctx, id: w.id, action: 'restore', actor: 'model' })

    const secret = 'sk-abcdefghijklmnopqrstuvwxyz123456'
    const s = await svc.write({ ...ctx, kind: 'fact', title: `密钥 ${secret}`, body: `token=${secret} 必须脱敏`, actor: 'model' })
    assert.ok(s.redacted.includes('openai-key'))
    assert.equal(s.entry.body.includes(secret), false)
    assert.equal(s.entry.title.includes(secret), false)
    assert.match(s.entry.body, /已脱敏/)
    const raw = fs.readFileSync(path.join(dataDir, 'audit.jsonl'), 'utf8') + fs.readFileSync(path.join(dataDir, 'projects', svc.ctxOf(ctx).projectKey, 'MEMORY.md'), 'utf8')
    assert.equal(raw.includes(secret), false, '密钥不进存储/审计')
    const audit = await svc.auditLog({ limit: 20 })
    assert.ok(audit.audit.some((a) => a.action === 'write' && a.id === s.id))
    assert.equal(JSON.stringify(audit).includes(secret), false)

    await assert.rejects(() => svc.purge({ ...ctx, id: w.id, actor: 'model', yes: true }), (e) => e.code === 'E_MEMORY_HUMAN_ONLY')
    await assert.rejects(() => svc.purge({ ...ctx, id: w.id, actor: 'human:lime', yes: false }), (e) => e.code === 'E_MEMORY_CONFIRM')
  } finally {
    cleanupEnv(env)
  }
})

test('作用域：project/user/session；auto 落项目；无项目落 user；关闭作用域拒绝；模式/搜索限制', async () => {
  const env = setupEnv()
  try {
    const { svc, ctx } = make(env)
    const p = await svc.write({ ...ctx, kind: 'fact', title: '项目事实', body: '项目内。', scope: 'auto', actor: 'model' })
    const u = await svc.write({ ...ctx, kind: 'fact', title: '用户事实', body: '用户级。', scope: 'user', actor: 'model' })
    const s = await svc.write({ ...ctx, kind: 'fact', title: '会话事实', body: '会话级。', scope: 'session', actor: 'model' })
    assert.equal(p.scope, 'project')
    assert.equal(u.scope, 'user')
    assert.equal(s.scope, 'session')
    assert.equal((await svc.read({ ...ctx, ref: u.ref })).entry.title, '用户事实')
    assert.equal((await svc.search({ ...ctx, query: '事实' })).count, 3)
    assert.equal((await svc.search({ ...ctx, query: '事实', scope: 'user' })).count, 1)
    assert.equal((await svc.search({ ...ctx, query: '事实', kind: 'fact' })).count, 3)

    // 非项目目录：auto 落 user；显式 project 拒绝。
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'mem-plain-'))
    try {
      const ctx2 = { cwd: plain, sessionId: 'sess-plain' }
      const w = await svc.write({ ...ctx2, kind: 'fact', title: '普通目录', body: '无项目标记。', scope: 'auto', actor: 'model' })
      assert.equal(w.scope, 'user')
      await assert.rejects(() => svc.write({ ...ctx2, kind: 'fact', title: 'x', body: 'x', scope: 'project', actor: 'model' }), (e) => e.code === 'E_MEMORY_NO_PROJECT')
      const sp = await svc.search({ ...ctx2, query: '', scope: 'project' })
      assert.equal(sp.count, 0)
      assert.ok(sp.notes?.some((n) => /项目/.test(n)))
    } finally {
      fs.rmSync(plain, { recursive: true, force: true })
    }

    // scope 关闭后：写被拒绝；读作用域/搜索只覆盖开启的轨。新起一个只开 user 的 service。
    const env2 = setupEnv()
    try {
      const x = make(env2, { scopes: { project: false, session: false, user: true } })
      const w = await x.svc.write({ ...x.ctx, kind: 'fact', title: '只用户', body: 'x', scope: 'auto', actor: 'model' })
      assert.equal(w.scope, 'user')
      await assert.rejects(() => x.svc.write({ ...x.ctx, kind: 'fact', title: 'x', body: 'x', scope: 'project', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
      await assert.rejects(() => x.svc.write({ ...x.ctx, kind: 'fact', title: 'x', body: 'x', scope: 'session', actor: 'model' }), (e) => e.code === 'E_MEMORY_SCOPE_DISABLED')
    } finally {
      cleanupEnv(env2)
    }

    // 语义检索/未知状态明确拒绝。
    await assert.rejects(() => svc.search({ ...ctx, query: 'x', mode: 'semantic' }), (e) => e.code === 'E_MEMORY_NOT_IMPLEMENTED')
    await assert.rejects(() => svc.search({ ...ctx, query: 'x', include: ['bogus'] }), (e) => e.code === 'E_MEMORY_STATUS')
  } finally {
    cleanupEnv(env)
  }
})
