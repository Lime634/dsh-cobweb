// 集成层加固的模块级回归：verifyCaseHuman（人工确认）、latestUserQuery（每轮地图 query 提取）。
// 命令面/路由面分别见 cobweb-commands.test.js 与 glue-web.test.js / net-api.test.js。
// 项目侧只读复盘视图（reviewCandidates / `/cobweb project review`）已随减法移除，移除回归见 cobweb-commands.test.js。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { latestUserQuery, RECALL_QUERY_LIMIT } from '../index.js'
import { verifyCaseHuman } from '../src/cobweb/case-verify.js'
import { loadCase } from '../src/cobweb/cases.js'
import { splitDocument } from '../src/text.js'
import { parseYaml } from '../src/yaml.js'

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

// ── verifyCaseHuman：直接调用（不经过命令） ───────────────────────────

const CASE_MD = (id = 'c-eeeeeeeeee', extra = '') => `---
type: Case
case_id: ${id}
title: 人工确认演示
description: 验证保留未知字段/正文/verified 历史。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T12:10:00.000Z" }
verified: [ { by: "ai:prior", at: "2026-12-19T12:20:00.000Z" } ]
custom_block: { keep: "yes", n: 3 }
sources: [ { id: s1, resource: "assets/src/a.js", title: "快照" } ]
family: demo-family
source: { kind: local, resource: "project:p-00000000-0000-4000-8000-000000000000", verifiability: none }
snapshot: { kind: folder, source: "src/", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: copied }
anchors:
  - { id: a1, at: "assets/src/a.js#x", kind: function, note: "x 函数" }
decisions: []
${extra}---

正文第一行。
第二行保留。

`

function pureCaseLib(id = 'c-eeeeeeeeee', extra = '') {
  const lib = tmp('case-verify-lib-')
  const dir = path.join(lib, 'cases', id)
  write(path.join(dir, 'assets/src/a.js'), 'export const x = 1\n')
  write(path.join(dir, 'case.md'), CASE_MD(id, extra))
  return { lib, dir, file: path.join(dir, 'case.md') }
}

test('verifyCaseHuman：追加 human verified、draft→stable、保留未知字段/正文/既有 verified、写 log、不刷新 generated', async () => {
  const { lib, dir, file } = pureCaseLib()
  try {
    const beforeText = fs.readFileSync(file, 'utf8')
    const beforeBody = splitDocument(beforeText).body
    const now = Date.parse('2026-12-20T08:30:00.000Z')
    const r = await verifyCaseHuman({ libraryDir: lib, caseId: 'c-eeeeeeeeee', userName: 'alice', now })
    assert.equal(r.ok, true)
    assert.equal(r.case_id, 'c-eeeeeeeeee')
    assert.equal(r.title, '人工确认演示')
    assert.equal(r.status, 'stable')
    assert.equal(r.by, 'human:alice')
    assert.equal(r.at, '2026-12-20T08:30:00.000Z')
    assert.equal(r.path, file)
    assert.equal(r.log, path.join(dir, 'log.md'))
    assert.equal(r.created_log, true)
    assert.deepEqual(r.verified.map((v) => v.by), ['ai:prior', 'human:alice'])

    const afterText = fs.readFileSync(file, 'utf8')
    const parsed = splitDocument(afterText)
    assert.equal(parsed.body, beforeBody, '正文逐字节保留')
    assert.match(parsed.frontmatter, /status: stable/)
    // 未知字段按值保留（序列化可能改变引号/顺序，不要求逐字一致）
    assert.deepEqual(parseYaml(parsed.frontmatter).custom_block, { keep: 'yes', n: '3' })
    assert.match(parsed.frontmatter, /by: "human:alice"/)
    assert.match(parsed.frontmatter, /by: "ai:prior"/, '既有 verified 保留')
    assert.match(parsed.frontmatter, /generated: \{ by: dsh-cobweb\/0\.3\.0, at: "2026-12-19T12:10:00\.000Z" \}/, 'generated 不刷新')
    assert.match(parsed.frontmatter, /at: "assets\/src\/a\.js#x"/)

    const log = fs.readFileSync(path.join(dir, 'log.md'), 'utf8')
    assert.match(log, /^## 2026-12-20\n- 确认「人工确认演示」（human:alice）\n$/)

    const lc = loadCase('case:c-eeeeeeeeee', { libraryDir: lib })
    assert.equal(lc.found, true)
    assert.equal(lc.tier, 'human-reviewed')
    assert.equal(lc.issues.some((i) => i.level === 'FAIL'), false, JSON.stringify(lc.issues))

    // 再确认一次：追加历史、日志最新在上（同日）；now 也接受 ISO 字符串
    const r2 = await verifyCaseHuman({ libraryDir: lib, caseId: 'c-eeeeeeeeee', by: 'human:bob', now: '2026-12-20T08:31:00.000Z' })
    assert.equal(r2.by, 'human:bob')
    assert.equal(r2.at, '2026-12-20T08:31:00.000Z')
    assert.deepEqual(loadCase('case:c-eeeeeeeeee', { libraryDir: lib }).meta.verified.map((v) => v.by), ['ai:prior', 'human:alice', 'human:bob'])
    const log2 = fs.readFileSync(path.join(dir, 'log.md'), 'utf8')
    assert.ok(
      log2.startsWith('## 2026-12-20\n- 确认「人工确认演示」（human:bob）\n- 确认「人工确认演示」（human:alice）'),
      '同日日志最新在上',
    )
  } finally {
    fs.rmSync(lib, { recursive: true, force: true })
  }
})

test('verifyCaseHuman：错误码——非法 ID、不存在、缺 snapshot、case_id 不一致、deprecated、非 human 确认人', async () => {
  const { lib, dir, file } = pureCaseLib()
  try {
    await assert.rejects(() => verifyCaseHuman({ libraryDir: lib, caseId: 'nope', userName: 'alice' }), (e) => e.code === 'E_CASE_ID')
    await assert.rejects(
      () => verifyCaseHuman({ libraryDir: lib, caseId: 'c-0000000000', userName: 'alice' }),
      (e) => e.code === 'E_CASE_NOT_FOUND',
    )
    await assert.rejects(
      () => verifyCaseHuman({ libraryDir: lib, caseId: 'c-eeeeeeeeee', by: 'ai:bot' }),
      (e) => e.code === 'E_ARGS',
    )
    await assert.rejects(() => verifyCaseHuman({ libraryDir: lib, caseId: 'c-eeeeeeeeee' }), (e) => e.code === 'E_ARGS')

    // case_id 与目录不一致
    const mismatch = pureCaseLib('c-ffffffffff', '')
    try {
      fs.writeFileSync(mismatch.file, CASE_MD('c-eeeeeeeeee'))
      await assert.rejects(
        () => verifyCaseHuman({ libraryDir: mismatch.lib, caseId: 'c-ffffffffff', userName: 'alice' }),
        (e) => e.code === 'E_CASE_ID',
      )
    } finally {
      fs.rmSync(mismatch.lib, { recursive: true, force: true })
    }

    // 缺 snapshot：不是新式案例
    const oldStyle = pureCaseLib()
    try {
      fs.writeFileSync(oldStyle.file, CASE_MD('c-eeeeeeeeee').replace(/^snapshot: .*\n/m, ''))
      await assert.rejects(
        () => verifyCaseHuman({ libraryDir: oldStyle.lib, caseId: 'c-eeeeeeeeee', userName: 'alice' }),
        (e) => e.code === 'E_CASE_NOT_NEW',
      )
    } finally {
      fs.rmSync(oldStyle.lib, { recursive: true, force: true })
    }

    // deprecated：不再接受人工确认（也不改回 stable）
    const oldText = fs.readFileSync(file, 'utf8')
    fs.writeFileSync(file, oldText.replace('status: draft', 'status: deprecated'))
    await assert.rejects(
      () => verifyCaseHuman({ libraryDir: lib, caseId: 'c-eeeeeeeeee', userName: 'alice' }),
      (e) => e.code === 'E_CASE_DEPRECATED',
    )
    assert.match(fs.readFileSync(file, 'utf8'), /status: deprecated/)
    assert.equal(fs.existsSync(path.join(dir, 'log.md')), false, '失败不得写日志')
  } finally {
    fs.rmSync(lib, { recursive: true, force: true })
  }
})

// ── latestUserQuery：每轮地图 query 提取 ───────────────────────────────

test('latestUserQuery：取最后一条 user 文本；cap 500 字；子 agent/无消息/系统注入 user 返回空', () => {
  const ev = (seq, text, source) => ({
    type: 'user/message',
    seq,
    data: { ...(source ? { source: { kind: source } } : {}), content: [{ type: 'text', text }] },
  })
  const assistant = { type: 'assistant/message', seq: 2, data: { content: [{ type: 'text', text: '回复' }] } }
  const session = (events, depth = 0) => ({ header: { delegationDepth: depth }, snapshotEvents: () => events })

  // 最后一条用户消息胜出（忽略 assistant 与更早的 user）
  assert.equal(
    latestUserQuery({ session: session([ev(1, '第一条'), assistant, ev(3, '  最后一条  ')]) }),
    '最后一条',
  )
  // cap 500 字
  const long = '字'.repeat(RECALL_QUERY_LIMIT + 250)
  assert.equal(latestUserQuery({ session: session([ev(1, long)]) }).length, RECALL_QUERY_LIMIT)
  // 子 agent：不传父/子会话的提问
  assert.equal(latestUserQuery({ session: session([ev(1, '子任务')], 1) }), '')
  // 无消息 / 无 session / 畸形输入
  assert.equal(latestUserQuery({ session: session([]) }), '')
  assert.equal(latestUserQuery({}), '')
  assert.equal(latestUserQuery(null), '')
  // 系统注入的 user 角色（source.kind 非 user）不算
  assert.equal(latestUserQuery({ session: session([ev(1, '系统时间', 'time-context')]) }), '')
  assert.equal(latestUserQuery({ session: session([ev(1, '人说的'), ev(2, '技能目录', 'skill-catalog')]) }), '人说的')
})
