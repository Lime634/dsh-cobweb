import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  sha256hex,
  packDigest,
  digestEntries,
  snapshotFingerprint,
  snapshotEntries,
  caseFileSha256,
  caseFileVersion,
  projectStateDigest,
  projectStateVersion,
  parseNodeId,
  parseAnchorRef,
  parseRef,
  buildTheoryId,
  buildCaseId,
  legacyCaseId,
  legacyCaseEntries,
  buildProjectId,
  anchorOf,
  isQuestionKey,
  isRfc3339,
  isProjectId,
  isCaseId,
  isLegacyRef,
  isCobwebRel,
  isTheoryRel,
  isUrlRef,
  legacyHex,
} from '../src/cobweb/ids.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REAL_LIB = '/home/lime/okf-lib'
const REAL_PACKS = path.join(REAL_LIB, 'packs')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')

function tmp(prefix = 'net-ids-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

// 按 P1 §1.2 独立重算一遍摘要，避免测试只是照抄实现。
function computeDigest(baseDir, rels) {
  const sorted = [...rels].sort((a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8')))
  const joined = sorted.map((rel) => `${rel}\0${sha256hex(fs.readFileSync(path.join(baseDir, rel)))}\n`).join('')
  return `sha256:${sha256hex(Buffer.from(joined, 'utf8'))}`
}

test('sha256hex / 基础语法判定', () => {
  assert.equal(sha256hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.equal(sha256hex(Buffer.from('abc')), sha256hex('abc'))
  assert.equal(isProjectId('p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'), true)
  assert.equal(isProjectId('p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'.toUpperCase()), false)
  assert.equal(isProjectId('p-3f2a1b9c-0d4e-0f5a-9b6c-7d8e9f0a1b2c'), false) // 非 UUIDv4
  assert.equal(isCaseId('c-5bff981336'), true)
  assert.equal(isCaseId('c-5BFF981336'), false)
  assert.equal(isCaseId('c-5bff98133'), false)
  assert.equal(isQuestionKey('panel.current_state'), true)
  assert.equal(isQuestionKey('a.b.c.d'), true)
  assert.equal(isQuestionKey('single'), false)
  assert.equal(isQuestionKey('a.b.c.d.e'), false)
  assert.equal(isQuestionKey('Panel.current_state'), false)
  assert.equal(isQuestionKey('a.' + 'b'.repeat(63)), false)
  assert.equal(isRfc3339('2026-12-19T12:00:00.000Z'), true)
  assert.equal(isRfc3339('2026-12-19T12:00:00+08:00'), true)
  assert.equal(isRfc3339('2026-12-19T12:00:00'), false)
  assert.equal(isRfc3339('2026-12-19'), false)
  assert.equal(isRfc3339('not-a-date'), false)
  assert.equal(isTheoryRel('procedures/x.md'), true)
  assert.equal(isTheoryRel('cases/x.md'), true)
  assert.equal(isTheoryRel('/abs/x.md'), false)
  assert.equal(isTheoryRel('a/../b.md'), false)
  assert.equal(isTheoryRel('.hidden/x.md'), false)
  assert.equal(isTheoryRel('x.txt'), false)
  assert.equal(isCobwebRel('decisions/x.md'), true)
  assert.equal(isCobwebRel('assets/x.md'), false)
  assert.equal(isCobwebRel('index.md'), false)
  assert.equal(isCobwebRel('log.md'), false)
  assert.equal(isCobwebRel('.git/x.md'), false)
  assert.equal(isLegacyRef('agent-workflow/cases/案例-VB6-ERP-迁移.md'), true)
  assert.equal(isLegacyRef('agent-workflow@abc123/procedures/x.md'), false)
  assert.equal(isLegacyRef('https://example.com/x.md'), false)
})

test('parseNodeId：theory/case/project 语法与拒绝项', () => {
  const digest = `sha256:${'a'.repeat(64)}`
  const t = parseNodeId(`theory:ui-design@${digest}/constraints/焦点.md`)
  assert.equal(t.ok, true)
  assert.equal(t.kind, 'theory')
  assert.equal(t.pack, 'ui-design')
  assert.equal(t.digest, digest)
  assert.equal(t.rel, 'constraints/焦点.md')

  const c = parseNodeId('case:c-5bff981336')
  assert.equal(c.ok, true)
  assert.equal(c.kind, 'case')
  assert.equal(c.case_id, 'c-5bff981336')

  const p = parseNodeId('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c')
  assert.equal(p.ok, true)
  assert.equal(p.kind, 'project')
  assert.equal(p.rel, null)
  const p2 = parseNodeId('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/panel-current-state.md')
  assert.equal(p2.ok, true)
  assert.equal(p2.rel, 'decisions/panel-current-state.md')

  for (const bad of [
    '',
    'artifact:panel:current-state',
    'decision:d1',
    'agent-workflow@abc123/cases/x.md',
    `theory:agent-workflow@abc123/cases/x.md`,
    `theory:agent-workflow@${digest}`,
    `theory:Agent@${digest}/x.md`,
    `theory:ui-design@${digest}/../x.md`,
    `theory:ui-design@${digest}/.hidden/x.md`,
    `theory:ui-design@${digest}/x.txt`,
    'case:c-5BFF981336',
    'case:5bff981336',
    'project:p-3f2a1b9c-0d4e-0f5a-9b6c-7d8e9f0a1b2c',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/index.md',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/assets/x.md',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/../x.md',
    'random/path.md',
    'https://example.com/x',
    'case:c-5bff981336#a1',
  ]) {
    const r = parseNodeId(bad)
    assert.equal(r.ok, false, `应拒绝：${bad}`)
    assert.equal(r.code, 'E_NODE_ID')
  }
})

test('parseAnchorRef / parseRef：锚点 1-based、#dN 只挂 case、#aN 不挂 theory、URL/legacy 分类', () => {
  const a = parseAnchorRef('case:c-5bff981336#a1')
  assert.equal(a.ok, true)
  assert.equal(a.kind, 'case')
  assert.equal(a.anchor.type, 'a')
  assert.equal(a.anchor.n, 1)
  const d = parseAnchorRef('case:c-5bff981336#d2')
  assert.equal(d.ok, true)
  assert.equal(d.anchor.type, 'd')
  assert.equal(d.anchor.n, 2)
  const pa = parseAnchorRef('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/x.md#a1')
  assert.equal(pa.ok, true)
  assert.equal(pa.anchor.type, 'a')

  for (const bad of [
    'case:c-5bff981336',
    'case:c-5bff981336#a0',
    'case:c-5bff981336#a01',
    'case:c-5bff981336#d0',
    'case:c-5bff981336#x1',
    'case:c-5bff981336#L1-L2',
    'case:c-5bff981336#a1#a2',
    `theory:ui-design@sha256:${'a'.repeat(64)}/x.md#a1`,
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c#d1',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c#a0',
    'artifact:x#a1',
    'decision:d1#a1',
  ]) {
    const r = parseAnchorRef(bad)
    assert.equal(r.ok, false, `应拒绝：${bad}`)
    assert.equal(r.code, 'E_NODE_ID')
  }

  assert.equal(parseRef('https://example.com/a#frag').type, 'url')
  assert.equal(parseRef('doi:10.1234/foo').type, 'url')
  assert.equal(parseRef('arxiv:2401.18059').type, 'url')
  assert.equal(parseRef('agent-workflow/procedures/记忆放置与收益.md').type, 'legacy')
  assert.equal(parseRef('agent-workflow/cases/案例-VB6-ERP-迁移.md').type, 'legacy')
  assert.equal(parseRef('case:c-5bff981336').type, 'node')
  assert.equal(parseRef('case:c-5bff981336#a1').type, 'anchor')
  for (const bad of ['artifact:panel:x', 'decision:d1', 'agent-workflow@commit/x.md', 'just-a-name', 'a/b/c', '/abs/x.md', 'agent-workflow/procedures/x.txt', 'agent-workflow/../x.md']) {
    const r = parseRef(bad)
    assert.equal(r.ok, false, `应拒绝：${bad}`)
    assert.equal(r.code, 'E_NODE_ID')
  }
})

test('isUrlRef：只接受 http/https/doi/arxiv/urn，拒绝 file/ftp/dsh 等；parseRef 保持 URL 行为', () => {
  for (const ok of [
    'https://example.com/x',
    'http://example.com/x',
    'HTTPS://Example.com/x',
    'https://example.com/a#frag',
    'doi:10.1234/foo',
    'arxiv:2401.18059',
    'urn:isbn:0451450523',
  ]) {
    assert.equal(isUrlRef(ok), true, `应接受公开 URL：${ok}`)
  }
  for (const bad of [
    'file:///etc/passwd',
    'ftp://example.com/x',
    'dsh://session/abc',
    'javascript:alert(1)',
    'data:text/plain,hi',
    'mailto:a@b.c',
    'https://example.com/a b',
    'doi:',
    'arxiv:',
    'urn:',
    '',
    '   ',
    'example.com/x',
    'demo/procedures/foo.md',
    null,
    42,
  ]) {
    assert.equal(isUrlRef(bad), false, `应拒绝：${String(bad)}`)
  }

  // parseRef：白名单 URL 仍按 URL 处理（#fragment 不拆成节点锚点）；其它 scheme → E_NODE_ID。
  const u = parseRef('https://example.com/a#frag')
  assert.equal(u.type, 'url')
  assert.equal(u.url, 'https://example.com/a#frag')
  assert.equal(parseRef('urn:isbn:0451450523').type, 'url')
  assert.equal(parseRef('HTTP://example.com/x').type, 'url')
  for (const bad of ['file:///etc/passwd', 'ftp://example.com/x', 'dsh://session/abc', 'javascript:alert(1)', 'mailto:a@b.c']) {
    const r = parseRef(bad)
    assert.equal(r.ok, false, `parseRef 应拒绝非白名单 scheme：${bad}`)
    assert.equal(r.code, 'E_NODE_ID')
  }
})

test('构造器：buildTheoryId / buildCaseId / buildProjectId / legacyCaseId / anchorOf', () => {
  const digest = `sha256:${'b'.repeat(64)}`
  assert.equal(buildTheoryId('ui-design', digest, 'a/b.md'), `theory:ui-design@${digest}/a/b.md`)
  assert.equal(buildTheoryId({ pack: 'ui-design', digest, rel: 'a/b.md' }), `theory:ui-design@${digest}/a/b.md`)
  assert.throws(() => buildTheoryId('UI', digest, 'a.md'), /E_NODE_ID/)
  assert.throws(() => buildTheoryId('ui-design', 'sha256:xyz', 'a.md'), /E_NODE_ID/)
  assert.throws(() => buildTheoryId('ui-design', digest, '../a.md'), /E_NODE_ID/)

  const used = new Set()
  for (let i = 0; i < 20; i++) {
    const id = buildCaseId(used)
    assert.match(id, /^c-[0-9a-f]{10}$/)
    assert.equal(used.has(id), false)
    used.add(id)
  }

  const pid = buildProjectId()
  assert.match(pid, /^p-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(isProjectId(pid), true)

  // 旧案例 ID 推导：sha256("legacy:<pack>/<rel>")[:10]
  const expected = `c-${sha256hex('legacy:demo/cases/one.md').slice(0, 10)}`
  assert.equal(legacyCaseId('demo', 'cases/one.md'), expected)
  assert.equal(legacyCaseId('demo/cases/one.md'), expected)
  assert.equal(legacyCaseId({ pack: 'demo', rel: 'cases/one.md' }), expected)
  // 冲突时确定性扩到 12/14/16 位
  const full = sha256hex('legacy:demo/cases/one.md')
  assert.equal(legacyCaseId('demo', 'cases/one.md', { used: [expected] }), `c-${full.slice(0, 12)}`)
  assert.equal(legacyCaseId('demo', 'cases/one.md', { used: [expected, `c-${full.slice(0, 12)}`] }), `c-${full.slice(0, 14)}`)
  assert.equal(
    legacyCaseId('demo', 'cases/one.md', { used: [expected, `c-${full.slice(0, 12)}`, `c-${full.slice(0, 14)}`] }),
    `c-${full.slice(0, 16)}`,
  )

  assert.equal(anchorOf('case:c-5bff981336', 2), 'case:c-5bff981336#a2')
  assert.equal(anchorOf('case:c-5bff981336', 2, 'd'), 'case:c-5bff981336#d2')
  assert.equal(anchorOf('case:c-5bff981336', 'd1'), 'case:c-5bff981336#d1')
  assert.equal(anchorOf('case:c-5bff981336#a9', 1), 'case:c-5bff981336#a1')
  assert.equal(anchorOf('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/x.md', 1), 'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/x.md#a1')
  assert.throws(() => anchorOf('theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md', 1), /E_NODE_ID/)
  assert.throws(() => anchorOf('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c', 1, 'd'), /E_NODE_ID/)
  assert.throws(() => anchorOf('artifact:x', 1), /E_NODE_ID/)
  assert.throws(() => anchorOf('case:c-5bff981336', 0), /E_NODE_ID/)
})

test('packDigest：文件集/排除/排序/不跟符号链接/改理论文件才变', () => {
  const lib = tmp()
  const pack = path.join(lib, 'packs', 'demo')
  write(path.join(pack, 'index.md'), '---\ntitle: Demo\n---\n')
  write(path.join(pack, 'log.md'), '# log\n')
  write(path.join(pack, 'overview.md'), '---\ntype: Overview\ntitle: O\ndescription: d\n---\n\nbody\n')
  write(path.join(pack, 'facts', 'a.md'), '---\ntype: Fact\ntitle: A\ndescription: d\n---\n\nx\n')
  write(path.join(pack, 'cases', 'c.md'), '---\ntype: Case\ntitle: C\ndescription: d\n---\n')
  write(path.join(pack, 'blueprints', 'b.md'), '---\ntype: Blueprint\ntitle: B\ndescription: d\n---\n')
  write(path.join(pack, 'assets', 'a.md'), '---\ntype: Fact\ntitle: hidden by assets\n---\n')
  write(path.join(pack, 'facts', '.hidden.md'), '---\ntype: Fact\ntitle: hidden\n---\n')
  write(path.join(pack, '.hidden', 'x.md'), '---\ntype: Fact\ntitle: hidden dir\n---\n')
  write(path.join(pack, 'facts', 'no-type.md'), '---\ntitle: 无 type 也进摘要\n---\n')
  // 符号链接不进摘要（不跟符号链接）
  try {
    fs.symlinkSync(path.join(pack, 'overview.md'), path.join(pack, 'facts', 'link.md'))
  } catch {
    /* 平台不支持符号链接就跳过这条 */
  }

  const files = ['overview.md', 'facts/a.md', 'facts/no-type.md']
  const expected = computeDigest(pack, files)
  assert.equal(packDigest(pack), expected)
  assert.equal(digestEntries(pack).files.length, 3)
  assert.ok(!digestEntries(pack).files.some((f) => f.rel === 'facts/link.md'))

  // 排除项变化不改摘要
  write(path.join(pack, 'index.md'), '---\ntitle: Demo 2\n---\n')
  write(path.join(pack, 'cases', 'c2.md'), '---\ntype: Case\ntitle: C2\n---\n')
  write(path.join(pack, 'blueprints', 'b2.md'), '---\ntype: Blueprint\ntitle: B2\n---\n')
  write(path.join(pack, 'assets', 'a2.md'), '---\ntype: Fact\ntitle: x\n---\n')
  write(path.join(pack, 'log.md'), '# log 2\n')
  assert.equal(packDigest(pack), expected)
  // 理论概念变化 → 摘要变
  write(path.join(pack, 'facts', 'a.md'), '---\ntype: Fact\ntitle: A2\ndescription: d\n---\n\nchanged\n')
  assert.notEqual(packDigest(pack), expected)
  // 目录不存在 → null
  assert.equal(packDigest(path.join(lib, 'packs', 'nope')), null)
  fs.rmSync(lib, { recursive: true, force: true })
})

test('snapshotFingerprint：assets/src/** 全部普通文件；隐藏/符号链接不计；fixture 实测值', () => {
  const tmpDir = tmp()
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(tmpDir, 'assets'), { recursive: true })
  assert.equal(
    snapshotFingerprint(tmpDir),
    'sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99',
  )
  const entries = snapshotEntries(tmpDir)
  assert.deepEqual(entries.files.map((f) => f.rel), ['assets/src/audit/panel-audit.json', 'assets/src/snippets/current-state.js'])
  assert.equal(entries.files[0].sha256, 'd8d329d3d4eefa7f69710f29003a4ad33f0898b6586d8cc9c7fcc09af68790ac')
  assert.equal(entries.files[1].sha256, 'ccd5f35b951793ed9959f472401479e86c609b8fc85923e17d9a7fb847456512')

  // 非 md 文件也算；隐藏与符号链接不算
  write(path.join(tmpDir, 'assets/src/data.bin'), 'xx')
  write(path.join(tmpDir, 'assets/src/.hidden'), 'yy')
  write(path.join(tmpDir, 'assets/src/.dir/z.js'), 'zz')
  write(path.join(tmpDir, 'other.txt'), 'not in snapshot')
  try {
    fs.symlinkSync(path.join(tmpDir, 'other.txt'), path.join(tmpDir, 'assets/src/link.txt'))
  } catch {
    /* ignore */
  }
  const fp2 = snapshotFingerprint(tmpDir)
  assert.notEqual(fp2, 'sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99')
  assert.equal(snapshotEntries(tmpDir).files.length, 3)
  assert.ok(!snapshotEntries(tmpDir).files.some((f) => f.rel.includes('.hidden') || f.rel.includes('link.txt')))

  // assets/src 不存在 → null；空目录 → 空集摘要（copied 的 E_SNAPSHOT_EMPTY 由校验另判）
  const empty = tmp()
  assert.equal(snapshotFingerprint(empty), null)
  write(path.join(empty, 'assets/src/.keep'), '')
  assert.equal(snapshotEntries(empty).files.length, 0)
  assert.match(snapshotFingerprint(empty), /^sha256:[0-9a-f]{64}$/)
  fs.rmSync(tmpDir, { recursive: true, force: true })
  fs.rmSync(empty, { recursive: true, force: true })
})

test('caseFileSha256 / projectStateDigest：旧文件版本与项目状态摘要（排除 index/log/assets/隐藏）', () => {
  const root = tmp()
  write(path.join(root, 'cobweb/overview.md'), '---\ntype: Overview\ntitle: O\n---\n')
  write(path.join(root, 'cobweb/decisions/a.md'), '---\ntype: Decision\ntitle: D\n---\n')
  write(path.join(root, 'cobweb/index.md'), '# index\n')
  write(path.join(root, 'cobweb/log.md'), '# log\n')
  write(path.join(root, 'cobweb/assets/x.md'), '---\ntype: Fact\n---\n')
  write(path.join(root, 'cobweb/.hidden.md'), '---\ntype: Fact\n---\n')
  write(path.join(root, 'cobweb/.x/y.md'), '---\ntype: Fact\n---\n')
  const expected = computeDigest(path.join(root, 'cobweb'), ['overview.md', 'decisions/a.md'])
  assert.equal(projectStateDigest(root), expected)
  assert.equal(projectStateVersion(root), `cobweb:${expected}`)

  write(path.join(root, 'cobweb/index.md'), '# index changed\n')
  write(path.join(root, 'cobweb/log.md'), '# log changed\n')
  write(path.join(root, 'cobweb/assets/x.md'), '---\ntype: Fact\nchanged\n---\n')
  assert.equal(projectStateDigest(root), expected)
  write(path.join(root, 'cobweb/overview.md'), '---\ntype: Overview\ntitle: O2\n---\n')
  assert.notEqual(projectStateDigest(root), expected)
  assert.equal(projectStateDigest(path.join(root, 'nope')), null)

  const old = path.join(root, 'old-case.md')
  write(old, '---\ntype: Case\ntitle: X\n---\n')
  assert.equal(caseFileSha256(old), `sha256:${sha256hex(fs.readFileSync(old))}`)
  assert.equal(caseFileVersion(old), `casefile:sha256:${sha256hex(fs.readFileSync(old))}`)
  assert.equal(caseFileSha256(path.join(root, 'missing.md')), null)
  assert.equal(caseFileVersion(path.join(root, 'missing.md')), null)
  fs.rmSync(root, { recursive: true, force: true })
})

test('legacyCaseEntries：顺序、保留集冲突扩展、确定性', () => {
  const lib = tmp()
  write(path.join(lib, 'packs/p1/cases/b.md'), '---\ntype: Case\ntitle: b\n---\n')
  write(path.join(lib, 'packs/p1/cases/a.md'), '---\ntype: Case\ntitle: a\n---\n')
  write(path.join(lib, 'packs/p1/cases/index.md'), '# idx\n')
  write(path.join(lib, 'packs/p2/cases/c.md'), '---\ntype: Case\ntitle: c\n---\n')
  const base = legacyCaseId('p1', 'cases/a.md')
  const entries = legacyCaseEntries(lib, { reserved: [base] })
  assert.deepEqual(entries.map((e) => e.legacy_ref), ['p1/cases/a.md', 'p1/cases/b.md', 'p2/cases/c.md'])
  assert.equal(entries[0].case_id, `c-${legacyHex('p1', 'cases/a.md').slice(0, 12)}`)
  assert.equal(entries[1].case_id, legacyCaseId('p1', 'cases/b.md'))
  assert.deepEqual(legacyCaseEntries(lib), legacyCaseEntries(lib))
  fs.rmSync(lib, { recursive: true, force: true })
})

test('真实库实测：12 个旧 ID / 3 包 digest / Carbon 文件哈希', { skip: !fs.existsSync(REAL_PACKS) }, () => {
  const expected = {
    'agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md': 'c-2ca19ed507',
    'agent-workflow/cases/案例-Maria-临床工作流-Agent-平台.md': 'c-03b789ec4a',
    'agent-workflow/cases/案例-VB6-ERP-迁移.md': 'c-30b7223201',
    'agent-workflow/cases/案例-考古学家副驾驶-Java遗留系统修复.md': 'c-387cf19519',
    'ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md': 'c-5bff981336',
    'ui-design/cases/案例-Design2Code-截图重制网页.md': 'c-d8e189b08d',
    'ui-design/cases/案例-GOVUK-功能色令牌迁移.md': 'c-be58e937ca',
    'ui-design/cases/案例-USWDS-现代Sass与令牌化.md': 'c-20ec88e960',
    'ui-design/cases/案例-万站暗模式抓取.md': 'c-90f6c765f0',
    'ui-design/cases/案例-仪表盘设计模式语料.md': 'c-b55336c27e',
    'ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md': 'c-bafa2871e6',
    'ui-design/cases/案例-启发式评估覆盖不足.md': 'c-11e1880a19',
  }
  const got = new Map(legacyCaseEntries(REAL_LIB).map((e) => [e.legacy_ref, e.case_id]))
  assert.equal(got.size, 12)
  for (const [ref, id] of Object.entries(expected)) {
    assert.equal(got.get(ref), id, `旧 ID 不一致：${ref}`)
    assert.equal(legacyCaseId(ref), id)
  }
  assert.equal(
    packDigest(path.join(REAL_PACKS, 'agent-workflow')),
    'sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e',
  )
  assert.equal(
    packDigest(path.join(REAL_PACKS, 'ui-design')),
    'sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b',
  )
  assert.equal(
    packDigest(path.join(REAL_PACKS, 'agent-engineering')),
    'sha256:1331bf60010169aa70ead5e692f0fedeff1dd973487dfe4617202a05a7f9024a',
  )
  // Carbon 旧文件哈希（P1 fixture 实测值）
  assert.equal(
    caseFileSha256(path.join(REAL_PACKS, 'ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md')),
    'sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93',
  )
})
