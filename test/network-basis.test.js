import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  basisPath,
  readBasis,
  validateBasis,
  initBasis,
  mergeBasisOnWrite,
  checkBasis,
  collectBasisInputs,
  scanBasisNeeds,
  scanProjectConcepts,
} from '../src/cobweb/basis.js'
import { packDigest, legacyCaseId, legacyHex, buildTheoryId, caseFileSha256 } from '../src/cobweb/ids.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const REAL_PACKS = '/home/lime/okf-lib/packs'
const PID = 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'
const OTHER_PID = 'p-22222222-2222-4222-8222-222222222222'

const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))
const codes = (issues) => issues.map((i) => i.code)

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function tmp(prefix = 'net-basis-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function fixtureBasis() {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES, 'basis.json'), 'utf8'))
}

// 合成项目 + 合成库：Decision 同时含 influences / refs / implements；库里有理论包、新式案例、旧案例。
function buildEnv({ withLegacy = false, withProjectRef = false } = {}) {
  const tmpDir = tmp()
  const root = path.join(tmpDir, 'proj')
  const lib = path.join(tmpDir, 'lib')
  const oldId = legacyCaseId('demo', 'cases/old.md')
  const newId = 'c-7a3f9c2e1b'
  w(path.join(lib, 'packs/demo/index.md'), '---\nokf_version: "0.3"\ntitle: 演示包\ndescription: d\n---\n')
  w(path.join(lib, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: 事实甲\ndescription: d\n---\n')
  if (withLegacy) {
    w(
      path.join(lib, 'packs/demo/cases/old.md'),
      [
        '---',
        'type: Case',
        'title: 旧案例',
        'description: d',
        'status: stable',
        'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T10:00:00.000Z" }',
        'verified: [ { by: "human:owner", at: "2026-12-19T10:05:00.000Z" } ]',
        'family: demo',
        'source: { kind: paper, resource: "https://example.com/x", verifiability: public }',
        'envelope: { wall_clock: 1h }',
        'parts: [ { id: p, role: source } ]',
        'failures: [ { where: a, symptom: b, cause: c, detection: d, cost: e } ]',
        'checks: [ { claim: c, criterion: ">= 1" } ]',
        'sources: [ { id: s1, resource: "https://example.com/x" } ]',
        '---',
        '',
        '旧案例正文。',
        '',
      ].join('\n'),
    )
  }
  const caseDir = path.join(lib, 'cases', newId)
  fs.mkdirSync(caseDir, { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(caseDir, 'case.md'))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(caseDir, 'assets'), { recursive: true })
  const digest = packDigest(path.join(lib, 'packs/demo'))
  const theoryNode = buildTheoryId({ pack: 'demo', digest, rel: 'facts/a.md' })
  const caseAnchor = `case:${newId}#a1`
  const refs = ['demo/facts/a.md', `case:${newId}`, 'https://example.com/ref']
  if (withLegacy) refs.push('demo/cases/old.md')
  if (withProjectRef) refs.push(`project:${OTHER_PID}`)
  w(
    path.join(root, 'cobweb/decisions/d1.md'),
    [
      '---',
      'type: Decision',
      'title: 演示决定',
      'description: 决定描述',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }',
      'question_key: demo.choice',
      'choice: 选甲',
      'why: 因为甲',
      'refs: [' + refs.map((r) => JSON.stringify(r)).join(', ') + ']',
      'influences:',
      `  - { node: "${theoryNode}", role: constraint, effect: 约束实现, evidence: 论文先验 }`,
      `  - { node: "${caseAnchor}", role: post_hoc, effect: 事后旁证, evidence: 案例原文 }`,
      'anchors:',
      `  - { id: a1, at: "src/x.js#foo", kind: function, implements: "${caseAnchor}" }`,
      '---',
      '',
      '正文。',
      '',
    ].join('\n'),
  )
  w(path.join(root, 'src/x.js'), 'function foo() {}\n')
  w(
    path.join(root, 'cobweb/overview.md'),
    '---\ntype: Overview\ntitle: 概览\ndescription: d\n---\n\n正文。\n',
  )
  return { tmp: tmpDir, root, lib, digest, theoryNode, newId, oldId, caseAnchor, caseDir, projects: [{ project_id: PID, name: 'demo', roots: [root] }] }
}

test('readBasis / validateBasis：缺失 W、坏 JSON E_BASIS_JSON、schema/形状错、fixture 合法', () => {
  const root = tmp()
  // 缺失：W_BASIS_MISSING，不建文件
  const m = readBasis(root)
  assert.equal(m.ok, true)
  assert.equal(m.present, false)
  assert.equal(m.basis, null)
  assert.deepEqual(codes(m.issues), ['W_BASIS_MISSING'])
  assert.equal(fs.existsSync(basisPath(root)), false)
  assert.equal(basisPath(root), path.join(root, 'cobweb', 'basis.json'))

  // fixture 合法
  assert.equal(validateBasis(fixtureBasis()).ok, true)
  fs.mkdirSync(path.join(root, 'cobweb'), { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'basis.json'), basisPath(root))
  const ok = readBasis(root)
  assert.equal(ok.ok, true)
  assert.equal(ok.present, true)
  assert.equal(ok.basis.project_id, PID)
  assert.deepEqual(ok.issues, [])

  // 坏 JSON
  w(basisPath(root), '{bad json')
  const j = readBasis(root)
  assert.equal(j.ok, false)
  assert.equal(j.present, true)
  assert.equal(j.basis, null)
  assert.deepEqual(codes(j.issues), ['E_BASIS_JSON'])

  // schema 错
  const badSchema = fixtureBasis()
  badSchema.schema = 'dsh-cobweb/basis@2'
  assert.equal(has(validateBasis(badSchema).issues, 'E_BASIS_SCHEMA', 'FAIL'), true)

  // 形状错：逐项
  const cases = [
    [(b) => (b.project_id = 'p-bad'), 'project_id'],
    [(b) => (b.project_id = 'p-3f2a1b9c-0d4e-0f5a-9b6c-7d8e9f0a1b2c'), 'project_id 非 v4'],
    [(b) => (b.name = ''), 'name'],
    [(b) => (b.created_at = 'yesterday'), 'created_at'],
    [(b) => (b.updated_at = '2026-12-19'), 'updated_at'],
    [(b) => (b.git = 'origin'), 'git'],
    [(b) => (b.git = { origin: 1 }), 'git.origin'],
    [(b) => (b.derived_from = { project: `project:${OTHER_PID}`, at: 'x' }), 'derived_from.at'],
    [(b) => (b.derived_from = { project: `case:c-5bff981336`, at: '2026-12-19T12:00:00.000Z' }), 'derived_from.project'],
    [(b) => (b.basis.theory[0].digest = 'sha256:nope'), 'theory digest'],
    [(b) => (b.basis.theory[0].title = ''), 'theory title'],
    [(b) => (b.basis.theory[0].url = 'ftp://example.com'), 'theory url'],
    [(b) => b.basis.theory.push({ ...b.basis.theory[0] }), 'theory 重复'],
    [(b) => (b.basis.cases[0].case_id = 'c-123'), 'case_id'],
    [(b) => (b.basis.cases[0].fingerprint = 'sha256:abc'), 'fingerprint'],
    [(b) => (b.basis.cases[0].file_sha256 = 'md5:abc'), 'file_sha256'],
    [(b) => (b.basis.cases[0].url = 'not a url'), 'case url'],
    [(b) => (b.basis.cases[0].legacy_ref = 'ui-design/cases/别.md'), 'legacy_ref 与 ID 不一致'],
    [(b) => b.basis.cases.push({ ...b.basis.cases[0] }), 'cases 重复'],
    [(b) => (b.public.project = 'ftp://x'), 'public.project'],
    [(b) => (delete b.public.library), 'public.library 缺失'],
    [(b) => (delete b.derived_from), 'derived_from 缺失'],
  ]
  for (const [mutate, label] of cases) {
    const b = fixtureBasis()
    mutate(b)
    const v = validateBasis(b)
    assert.equal(v.ok, false, `应失败：${label}`)
    assert.equal(has(v.issues, 'E_BASIS_SHAPE', 'FAIL'), true, `期望 E_BASIS_SHAPE：${label}`)
  }
  // 合法变体：git / derived_from / http(s) url / 旧案例扩展 ID（12 位）允许
  const good = fixtureBasis()
  good.git = { origin: 'https://example.com/repo.git', commit: 'abc123' }
  good.derived_from = { project: `project:${OTHER_PID}`, at: '2026-12-19T12:00:00.000Z' }
  good.public = { project: 'https://example.com/p', library: 'https://example.com/l' }
  good.basis.theory[0].url = 'https://example.com/pack'
  good.basis.cases[0].url = 'https://example.com/case'
  assert.equal(validateBasis(good).ok, true, JSON.stringify(validateBasis(good).issues))
  // 旧案例 ID 冲突扩展（12 位）：case_id 改成 c-<前12位>、legacy_ref 不变 → 允许
  const fullHex = legacyHex('ui-design', 'cases/案例-Carbon-SideNav-当前页与折叠.md')
  const ext = fixtureBasis()
  ext.basis.cases[0].case_id = `c-${fullHex.slice(0, 12)}`
  assert.notEqual(ext.basis.cases[0].case_id, legacyCaseId('ui-design', 'cases/案例-Carbon-SideNav-当前页与折叠.md'))
  ext.basis.cases[0].file_sha256 = null
  assert.equal(validateBasis(ext).ok, true, JSON.stringify(validateBasis(ext).issues))
  fs.rmSync(root, { recursive: true, force: true })
})

test('mergeBasisOnWrite：只增/补空/不覆盖非空 pin/不删/幂等/不改入参/非法输入', () => {
  const oldAt = '2026-12-19T12:15:00.000Z'
  const now = '2026-12-19T13:00:00.000Z'
  const base = fixtureBasis()
  const snapshot = JSON.stringify(base)
  const digestB = `sha256:${'b'.repeat(64)}`

  // 1) 新增 theory（新 pack@digest）与补空（url）
  const r1 = mergeBasisOnWrite(
    base,
    {
      theory: [{ pack: 'ui-design', digest: base.basis.theory[0].digest, title: '不应覆盖', url: 'https://example.com/ui' }],
      cases: [{ case_id: base.basis.cases[0].case_id, title: '不应覆盖', fingerprint: `sha256:${'c'.repeat(64)}`, file_sha256: 'sha256:' + 'd'.repeat(64), legacy_ref: 'ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md', url: 'https://example.com/case' }],
      now,
    },
  )
  assert.equal(r1.changed, true)
  assert.equal(r1.basis.updated_at, now)
  assert.equal(r1.basis.created_at, base.created_at) // 不改
  assert.equal(r1.basis.name, base.name)
  // 同键：title 非空不覆盖；url 空→补
  const t = r1.basis.basis.theory[0]
  assert.equal(t.title, '界面设计（UI / UX）')
  assert.equal(t.url, 'https://example.com/ui')
  assert.deepEqual(r1.basis_updated.theory, ['ui-design@' + base.basis.theory[0].digest])
  // 已有非空 pin 不覆盖：file_sha256/legacy_ref 保留；空 fingerprint 补上；url 补上；title 不覆盖
  const c = r1.basis.basis.cases[0]
  assert.equal(c.title, '案例：Carbon SideNav 用当前页与折叠态约束侧边导航')
  assert.equal(c.file_sha256, 'sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93')
  assert.equal(c.legacy_ref, 'ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md')
  assert.equal(c.fingerprint, `sha256:${'c'.repeat(64)}`)
  assert.equal(c.url, 'https://example.com/case')
  assert.deepEqual(r1.basis_updated.cases, [c.case_id])
  assert.equal(JSON.stringify(base), snapshot) // 不改入参
  assert.equal(base.updated_at, oldAt)
  assert.equal(base.basis.theory[0].url, null)

  // 2) 再合并（相同输入）：只补空已补完 → changed=false，updated_at 不变
  const r2 = mergeBasisOnWrite(r1.basis, { theory: [{ pack: 'ui-design', digest: t.digest, title: 'x', url: 'https://example.com/other' }], cases: [], now: '2026-12-20T00:00:00.000Z' })
  assert.equal(r2.changed, false)
  assert.equal(r2.basis.updated_at, now)
  assert.equal(r2.basis.basis.theory[0].url, 'https://example.com/ui') // 非空不覆盖
  assert.deepEqual(r2.basis_updated, { theory: [], cases: [] })

  // 3) 新增第二个 theory（同包历史 digest 保留）+ 未知案例（仅 case_id+title）
  const r3 = mergeBasisOnWrite(r2.basis, {
    theory: [{ pack: 'ui-design', digest: digestB, title: '界面设计旧版', url: null }],
    cases: [{ case_id: 'c-0000000001', title: '未知案例' }],
    now: '2026-12-21T00:00:00.000Z',
  })
  assert.equal(r3.changed, true)
  assert.equal(r3.basis.basis.theory.length, 2)
  assert.equal(r3.basis.basis.theory[1].digest, digestB)
  assert.deepEqual(r3.basis_updated.theory, [`ui-design@${digestB}`])
  const uc = r3.basis.basis.cases.find((x) => x.case_id === 'c-0000000001')
  assert.deepEqual(uc, { case_id: 'c-0000000001', title: '未知案例', fingerprint: null, file_sha256: null, legacy_ref: null, url: null })

  // 4) 非法输入抛 E_BASIS_SHAPE
  assert.throws(() => mergeBasisOnWrite(base, { theory: [{ pack: 'Bad', digest: digestB, title: 'x' }] }), (e) => e.code === 'E_BASIS_SHAPE')
  assert.throws(() => mergeBasisOnWrite(base, { cases: [{ case_id: 'c-bad', title: 'x' }] }), (e) => e.code === 'E_BASIS_SHAPE')
  assert.throws(
    () => mergeBasisOnWrite(base, { cases: [{ case_id: 'c-0000000001', title: 'x', legacy_ref: 'ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md' }] }),
    (e) => e.code === 'E_BASIS_SHAPE',
  )
  assert.throws(() => mergeBasisOnWrite(null, {}), (e) => e.code === 'E_BASIS_SHAPE')
})

test('initBasis：新建（扫描现有概念）/幂等/ID 冲突/坏 basis 不重建/不写概念索引/git:null', () => {
  const env = buildEnv({ withLegacy: true })
  // 不建 cobweb/index.md 时 init 只写 basis.json
  const r1 = initBasis(env.root, { name: '演示项目', libraryDir: env.lib, registry: null, now: '2026-12-19T12:00:00.000Z' })
  assert.equal(r1.ok, true)
  assert.equal(r1.created, true)
  assert.equal(r1.changed, true)
  const b = r1.basis
  assert.equal(b.schema, 'dsh-cobweb/basis@1')
  assert.match(b.project_id, /^p-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(b.name, '演示项目')
  assert.equal(b.created_at, '2026-12-19T12:00:00.000Z')
  assert.equal(b.updated_at, '2026-12-19T12:00:00.000Z')
  assert.equal(b.git, null)
  assert.equal(b.derived_from, null)
  assert.deepEqual(b.public, { project: null, library: null })
  // 理论：demo 当前 digest（来自 influence/refs/implements）
  assert.equal(b.basis.theory.length, 1)
  assert.deepEqual(b.basis.theory[0], { pack: 'demo', digest: env.digest, title: '演示包', url: null })
  // 案例：新式（fixture 指纹）+ 旧式（file_sha256 + legacy_ref）
  const newC = b.basis.cases.find((c) => c.case_id === env.newId)
  assert.equal(newC.title, '案例：面板当前态用单一布尔驱动样式与 aria 属性')
  assert.equal(newC.fingerprint, 'sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99')
  assert.equal(newC.file_sha256, null)
  assert.equal(newC.legacy_ref, null)
  const oldC = b.basis.cases.find((c) => c.case_id === env.oldId)
  assert.equal(oldC.title, '旧案例')
  assert.equal(oldC.fingerprint, null)
  assert.equal(oldC.file_sha256, caseFileSha256(path.join(env.lib, 'packs/demo/cases/old.md')))
  assert.equal(oldC.legacy_ref, 'demo/cases/old.md')
  // 只写 basis.json，不写概念/索引（cobweb 下没有 index.md，概念文件不变）
  assert.equal(fs.existsSync(path.join(env.root, 'cobweb/index.md')), false)
  assert.equal(fs.existsSync(path.join(env.root, 'cobweb/log.md')), false)
  assert.equal(fs.existsSync(basisPath(env.root)), true)
  assert.deepEqual(fs.readdirSync(path.join(env.root, 'cobweb')).sort(), ['basis.json', 'decisions', 'overview.md'])

  // 幂等：再 init 同参数 → changed=false，ID/created/updated 不变
  const r2 = initBasis(env.root, { name: '别的名字', libraryDir: env.lib, registry: null, now: '2026-12-20T00:00:00.000Z' })
  assert.equal(r2.created, false)
  assert.equal(r2.changed, false)
  assert.equal(r2.basis.project_id, b.project_id)
  assert.equal(r2.basis.name, '演示项目') // 不改 name
  assert.equal(r2.basis.updated_at, b.updated_at)
  assert.equal(r2.basis.created_at, b.created_at)

  // --id 与已有不同 → E_PROJECT_ID_CONFLICT，绝不覆盖
  const before = fs.readFileSync(basisPath(env.root), 'utf8')
  assert.throws(
    () => initBasis(env.root, { id: OTHER_PID, libraryDir: env.lib, registry: null }),
    (e) => e.code === 'E_PROJECT_ID_CONFLICT',
  )
  assert.equal(fs.readFileSync(basisPath(env.root), 'utf8'), before)
  // 相同 id 允许（幂等）
  const r3 = initBasis(env.root, { id: b.project_id, libraryDir: env.lib, registry: null, now: '2026-12-21T00:00:00.000Z' })
  assert.equal(r3.changed, false)
  assert.equal(r3.basis.project_id, b.project_id)

  // 显式 id 新建
  const root2 = tmp()
  w(path.join(root2, 'cobweb/overview.md'), '---\ntype: Overview\ntitle: O\ndescription: d\n---\n')
  w(path.join(root2, 'package.json'), JSON.stringify({ name: 'pkg-name' }))
  const r4 = initBasis(root2, { id: OTHER_PID, libraryDir: '', registry: null, now: '2026-12-19T12:00:00.000Z' })
  assert.equal(r4.created, true)
  assert.equal(r4.basis.project_id, OTHER_PID)
  assert.equal(r4.basis.name, 'pkg-name') // 无 --name → package.json.name
  assert.deepEqual(r4.basis.basis, { theory: [], cases: [] })
  // 非法 id → E_BASIS_SHAPE
  const root3 = tmp()
  assert.throws(() => initBasis(root3, { id: 'p-bad' }), (e) => e.code === 'E_BASIS_SHAPE')
  // 根不存在 → E_ROOT
  assert.throws(() => initBasis(path.join(root3, 'nope')), (e) => e.code === 'E_ROOT')

  // 损坏 basis：不静默重建，文件不变
  w(basisPath(root2), '{broken')
  assert.throws(() => initBasis(root2, { libraryDir: '', registry: null }), (e) => e.code === 'E_BASIS_JSON' && Array.isArray(e.issues))
  assert.equal(fs.readFileSync(basisPath(root2), 'utf8'), '{broken')
  const badSchema = { schema: 'x', project_id: OTHER_PID }
  w(basisPath(root2), JSON.stringify(badSchema))
  assert.throws(() => initBasis(root2, { libraryDir: '', registry: null }), (e) => e.code === 'E_BASIS_SCHEMA')

  fs.rmSync(env.tmp, { recursive: true, force: true })
  fs.rmSync(root2, { recursive: true, force: true })
  fs.rmSync(root3, { recursive: true, force: true })
})

test('collectBasisInputs / scanBasisNeeds：三处来源（influences/refs/implements）、未安装 legacy 不进 basis、未知案例仅 title 钉住', () => {
  const env = buildEnv({ withProjectRef: true })
  const needs = scanBasisNeeds(env.root, { libraryDir: env.lib, digests: null, digestOf: null })
  assert.deepEqual(needs.theory.map((t) => `${t.pack}@${t.digest}`), [`demo@${env.digest}`])
  assert.deepEqual(needs.cases.map((c) => c.case_id), [env.newId])
  assert.deepEqual(needs.projects.map((p) => p.project_id), [OTHER_PID])
  assert.equal(needs.unparsed.length, 0)

  const inputs = collectBasisInputs(env.root, { libraryDir: env.lib, registry: null })
  assert.equal(inputs.theory[0].title, '演示包')
  assert.equal(inputs.cases[0].case_id, env.newId)
  assert.equal(inputs.cases[0].fingerprint, 'sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99')

  // 显式额外 theory/cases 并入
  const extra = collectBasisInputs(env.root, {
    libraryDir: env.lib,
    registry: null,
    theory: [{ pack: 'ghost', digest: `sha256:${'e'.repeat(64)}`, rel: 'facts/g.md', title: '外部理论' }],
    cases: [{ case_id: 'c-0000000002', title: '未知案例' }],
  })
  assert.ok(extra.theory.some((t) => t.pack === 'ghost' && t.title === '外部理论'))
  assert.ok(extra.cases.some((c) => c.case_id === 'c-0000000002' && c.title === '未知案例'))

  // 未安装且无 digest 的 legacy ref 不进 basis，记 notes/unparsed
  const root2 = tmp()
  w(
    path.join(root2, 'cobweb/decisions/d.md'),
    '---\ntype: Decision\ntitle: D\ndescription: d\nquestion_key: a.b\nchoice: c\nwhy: w\nrefs: [ghost/procedures/x.md]\n---\n',
  )
  const needs2 = scanBasisNeeds(root2, { libraryDir: '', digestOf: () => null })
  assert.equal(needs2.theory.length, 0)
  assert.equal(needs2.unparsed.length, 1)
  assert.match(needs2.unparsed[0].message, /未安装包且无 digest/)
  fs.rmSync(root2, { recursive: true, force: true })
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('checkBasis：干净项目 ok；缺/坏 basis；W_BASIS_STALE（按记录版本）；W_THEORY_VERSION_STALE；文件/快照漂移；W_PROJECT_UNREGISTERED', () => {
  const env = buildEnv({ withLegacy: true, withProjectRef: true })
  const init = initBasis(env.root, { name: 'demo', libraryDir: env.lib, registry: null, projectsRegistry: null, now: '2026-12-19T12:00:00.000Z' })
  assert.equal(init.ok, true)
  const b = init.basis
  const root = env.root
  const lib = env.lib
  const ctxBase = { libraryDir: lib, registry: null, projects: env.projects }
  // 干净：唯一 W 是未注册的 project 目标（withProjectRef）；注册后应全清
  const c0 = checkBasis(root, ctxBase)
  assert.equal(c0.ok, true)
  assert.equal(c0.present, true)
  assert.equal(c0.project_id, b.project_id)
  assert.deepEqual(c0.counts, { theory: 1, cases: 2 })
  assert.deepEqual(c0.stale, { theory: [], cases: [] })
  assert.deepEqual(codes(c0.issues), ['W_PROJECT_UNREGISTERED'])
  const cReg = checkBasis(root, { ...ctxBase, projects: [...env.projects, { project_id: OTHER_PID, name: 'other', roots: ['/tmp/other'] }] })
  assert.deepEqual(cReg.issues, [])
  assert.equal(cReg.ok, true)

  // 缺 basis：W_BASIS_MISSING（不建）
  const root2 = tmp()
  const cMiss = checkBasis(root2, ctxBase)
  assert.equal(cMiss.ok, true)
  assert.equal(cMiss.present, false)
  assert.deepEqual(codes(cMiss.issues), ['W_BASIS_MISSING'])
  assert.equal(fs.existsSync(basisPath(root2)), false)
  // 坏 basis：E_BASIS_JSON，ok:false
  w(basisPath(root2), '{oops')
  const cBad = checkBasis(root2, ctxBase)
  assert.equal(cBad.ok, false)
  assert.equal(cBad.present, true)
  assert.equal(has(cBad.issues, 'E_BASIS_JSON', 'FAIL'), true)

  // 1) 去掉 theory 条目 → W_BASIS_STALE（theory ID 与 legacy ref 都缺）
  const noTheory = JSON.parse(JSON.stringify(b))
  noTheory.basis.theory = []
  w(basisPath(root), JSON.stringify(noTheory, null, 2))
  const cStaleT = checkBasis(root, ctxBase)
  assert.equal(has(cStaleT.issues, 'W_BASIS_STALE', 'WARN'), true)
  assert.equal(has(cStaleT.issues, 'W_THEORY_VERSION_STALE'), false) // 没有 pin 可谈“旧版”
  assert.equal(cStaleT.stale.theory.some((s) => s.pack === 'demo' && s.reason === 'missing'), true)

  // 2) 包已更新：旧 pin 保留 + 引用记录旧 digest（theory ID 旧版）→ 只 W_THEORY_VERSION_STALE，不报 W_BASIS_STALE
  const oldDigest = `sha256:${'0'.repeat(64)}`
  const oldRefBasis = JSON.parse(JSON.stringify(b))
  oldRefBasis.basis.theory[0].digest = oldDigest
  w(basisPath(root), JSON.stringify(oldRefBasis, null, 2))
  // 决策里的 theory influence 也改成旧 digest（模拟旧决定保留旧 pin）
  const dPath = path.join(root, 'cobweb/decisions/d1.md')
  const dOrig = fs.readFileSync(dPath, 'utf8')
  fs.writeFileSync(dPath, dOrig.replace(env.digest, oldDigest))
  const cOld = checkBasis(root, ctxBase)
  assert.equal(has(cOld.issues, 'W_THEORY_VERSION_STALE', 'WARN'), true)
  assert.equal(has(cOld.issues, 'W_BASIS_STALE'), false, JSON.stringify(cOld.issues))
  assert.equal(cOld.stale.theory.some((s) => s.reason === 'stale' && s.current_digest === env.digest), true)
  // 决策写当前 digest 而 basis 只有旧 pin → 记录版本不在 basis → W_BASIS_STALE + W_THEORY_VERSION_STALE
  fs.writeFileSync(dPath, dOrig)
  const cOld2 = checkBasis(root, ctxBase)
  assert.equal(has(cOld2.issues, 'W_BASIS_STALE', 'WARN'), true)
  assert.equal(has(cOld2.issues, 'W_THEORY_VERSION_STALE', 'WARN'), true)
  fs.writeFileSync(dPath, dOrig)

  // 3) 旧案例文件变 → W_CASE_FILE_DRIFT；basis 缺 case → W_BASIS_STALE
  const oldCasePath = path.join(lib, 'packs/demo/cases/old.md')
  fs.appendFileSync(oldCasePath, '\n追加一行\n')
  const cFile = checkBasis(root, ctxBase)
  assert.equal(has(cFile.issues, 'W_CASE_FILE_DRIFT', 'WARN'), true)
  assert.equal(cFile.stale.cases.some((s) => s.reason === 'file_drift' && s.case_id === env.oldId), true)
  // 改回去，改成 basis 里删掉 case 条目
  fs.writeFileSync(oldCasePath, fs.readFileSync(oldCasePath, 'utf8').replace(/\n追加一行\n$/, ''))
  const noCase = JSON.parse(JSON.stringify(b))
  noCase.basis.cases = noCase.basis.cases.filter((c) => c.case_id !== env.oldId)
  w(basisPath(root), JSON.stringify(noCase, null, 2))
  const cStaleC = checkBasis(root, ctxBase)
  assert.equal(cStaleC.stale.cases.some((s) => s.case_id === env.oldId && s.reason === 'missing'), true)
  assert.ok(cStaleC.issues.some((i) => i.code === 'W_BASIS_STALE' && i.message.includes('demo/cases/old.md')))

  // 4) 新式快照被改 → W_FROZEN_DRIFT
  w(basisPath(root), JSON.stringify(b, null, 2))
  const asset = path.join(env.caseDir, 'assets/src/audit/panel-audit.json')
  fs.appendFileSync(asset, '\n')
  const cFrozen = checkBasis(root, ctxBase)
  assert.equal(has(cFrozen.issues, 'W_FROZEN_DRIFT', 'WARN'), true)
  assert.equal(cFrozen.stale.cases.some((s) => s.reason === 'snapshot_drift' && s.case_id === env.newId), true)

  // 5) derived_from 未注册 → W_PROJECT_UNREGISTERED；注册父项目后不再报
  const derived = JSON.parse(JSON.stringify(b))
  derived.derived_from = { project: `project:${OTHER_PID}`, at: '2026-12-19T12:30:00.000Z' }
  w(basisPath(root), JSON.stringify(derived, null, 2))
  const cDer = checkBasis(root, ctxBase)
  assert.equal(cDer.issues.filter((i) => i.code === 'W_PROJECT_UNREGISTERED' && /derived_from/.test(i.message)).length, 1)
  const cDer2 = checkBasis(root, { ...ctxBase, projects: [...env.projects, { project_id: OTHER_PID, name: 'other', roots: ['/tmp/other'] }] })
  assert.equal(cDer2.issues.some((i) => i.code === 'W_PROJECT_UNREGISTERED'), false)

  fs.rmSync(root2, { recursive: true, force: true })
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('fixture 环境对账：fixture basis + fixture decision + 真实 ui-design/旧案例/sidecar → 0 issues（库存在时）', { skip: !fs.existsSync(REAL_PACKS) }, () => {
  const tmpDir = tmp('net-basis-fixture-')
  const root = path.join(tmpDir, 'proj')
  const lib = path.join(tmpDir, 'lib')
  w(path.join(root, 'cobweb/decisions/panel-current-state.md'), fs.readFileSync(path.join(FIXTURES, 'decision.md'), 'utf8'))
  fs.copyFileSync(path.join(FIXTURES, 'basis.json'), path.join(root, 'cobweb/basis.json'))
  fs.cpSync(path.join(REAL_PACKS, 'ui-design'), path.join(lib, 'packs/ui-design'), { recursive: true })
  for (const rel of ['ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md', 'agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md']) {
    w(path.join(lib, 'packs', rel), fs.readFileSync(path.join(REAL_PACKS, rel), 'utf8'))
  }
  w(path.join(lib, 'cases/annotations.json'), fs.readFileSync(path.join(FIXTURES, 'annotations.json'), 'utf8'))
  const c = checkBasis(root, { libraryDir: lib, registry: null, projects: [{ project_id: PID, name: 'dsh-cobweb', roots: [root] }] })
  assert.equal(c.ok, true)
  assert.equal(c.present, true)
  assert.equal(c.project_id, PID)
  assert.deepEqual(c.counts, { theory: 1, cases: 1 })
  assert.deepEqual(c.issues, [])
  assert.deepEqual(c.stale, { theory: [], cases: [] })
  // scanProjectConcepts 只读：能读出 fixture Decision 与 anchors
  const scanned = scanProjectConcepts(root)
  assert.equal(scanned.errors.length, 0)
  assert.equal(scanned.concepts.length, 1)
  assert.equal(scanned.concepts[0].meta.question_key, 'panel.current_state')
  fs.rmSync(tmpDir, { recursive: true, force: true })
})
