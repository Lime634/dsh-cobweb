import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  listProjects,
  resolveProject,
  loadProject,
  queryInfluences,
  bindProject,
  bindSession,
  overlayFor,
  readActivity,
  summarizeActivity,
} from '../src/cobweb/projects.js'
import { computeReadiness, analyzeDecision, validOptions, validInfluenceItem } from '../src/cobweb/readiness.js'
import { readBasis, initBasis } from '../src/cobweb/basis.js'
import { packDigest, buildTheoryId, legacyCaseId, snapshotFingerprint, caseFileSha256 } from '../src/cobweb/ids.js'
import { readRegistry } from '../src/cobweb/state.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const REAL_LIB = '/home/lime/okf-lib'
const REAL_PACKS = path.join(REAL_LIB, 'packs')
const PID = 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'
const PID2 = 'p-44444444-4444-4444-8444-444444444444'

const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function tmp(prefix = 'net-proj-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function withState(fn) {
  return async () => {
    const oldEnv = process.env.DSH_COBWEB_STATE_DIR
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'net-proj-state-'))
    process.env.DSH_COBWEB_STATE_DIR = dir
    try {
      await fn(dir)
    } finally {
      if (oldEnv === undefined) delete process.env.DSH_COBWEB_STATE_DIR
      else process.env.DSH_COBWEB_STATE_DIR = oldEnv
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
}

const NEW_ID = 'c-7a3f9c2e1b'
const EXT_ID = 'c-aaaaaaaaaa'
const OLD_ID = legacyCaseId('demo', 'cases/old.md')

function buildEnv({ extraDecisions = '', withExternal = true } = {}) {
  const tmpDir = tmp()
  const root = path.join(tmpDir, 'proj')
  const lib = path.join(tmpDir, 'lib')
  const extDir = path.join(tmpDir, 'ext-case')
  const digest = (() => {
    w(path.join(lib, 'packs/demo/index.md'), '---\nokf_version: "0.3"\ntitle: 演示包\ndescription: d\n---\n')
    w(path.join(lib, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: 事实甲\ndescription: 一个事实\n---\n')
    w(path.join(lib, 'packs/demo/facts/no-type.md'), '---\ntitle: 没有 type\n---\n')
    w(path.join(lib, 'packs/demo/facts/misplaced.md'), '---\ntype: Case\ntitle: 放错目录的案例\ndescription: d\n---\n')
    w(path.join(lib, 'packs/demo/cases/index.md'), '# 案例\n')
    const oldText = [
      '---',
      'type: Case',
      'title: 旧案例',
      'description: 旧案例描述',
      'status: stable',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T10:00:00.000Z" }',
      'verified: [ { by: "human:owner", at: "2026-12-19T10:05:00.000Z" } ]',
      'family: demo-family',
      'source: { kind: paper, resource: "https://example.com/x", verifiability: public }',
      'envelope: { wall_clock: 1h }',
      'parts: [ { id: p, role: source } ]',
      'failures: [ { where: codegen, symptom: bad, cause: c, detection: d, cost: e } ]',
      'checks: [ { claim: c, criterion: ">= 1" } ]',
      'sources: [ { id: s1, resource: "https://example.com/x" } ]',
      'decisions: [ { question: 先建基线还是先重构？, choice: 先建基线, why: 没有基线无法判断改动 } ]',
      '---',
      '',
      '旧案例正文：没有基线时任何改动都无法判断是修好了还是弄坏了。',
      '',
    ].join('\n')
    w(path.join(lib, 'packs/demo/cases/old.md'), oldText)
    const caseDir = path.join(lib, 'cases', NEW_ID)
    fs.mkdirSync(caseDir, { recursive: true })
    fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(caseDir, 'case.md'))
    fs.cpSync(path.join(FIXTURES, 'assets'), path.join(caseDir, 'assets'), { recursive: true })
    return packDigest(path.join(lib, 'packs/demo'))
  })()

  // sidecar：旧案例一条锚点、一个案例级问题键、一个决定（options+alternatives）
  const oldLine = envOldLine()
  function envOldLine() {
    try {
      const oldText = fs.readFileSync(path.join(lib, 'packs/demo/cases/old.md'), 'utf8')
      return oldText.split('\n').findIndex((l) => l.includes('没有基线时任何改动')) + 1
    } catch {
      return 1
    }
  }
  const quote = '没有基线时任何改动都无法判断是修好了还是弄坏了'
  const ann = {
    schema: 'dsh-cobweb/annotations@1',
    generated_at: '2026-12-19T12:30:00.000Z',
    cases: [
      {
        case_ref: 'demo/cases/old.md',
        anchors: [{ id: 'a1', at: `cases/old.md#L${oldLine}`, kind: 'spec', note: '基线优先', inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' }],
        question_keys: [{ key: 'demo.baseline', evidence: [{ at: `cases/old.md#L${oldLine}`, quote }], inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' }],
        decisions: [
          {
            decision: 'd1',
            question_key: 'demo.baseline',
            options: ['先重构', '先建基线'],
            alternatives: [{ option: '先重构', evidence: [{ at: `cases/old.md#L${oldLine}`, quote }] }],
            inferred: true,
            by: 'ai:test',
            annotated_at: '2026-12-19T12:30:00.000Z',
            evidence: [{ at: `cases/old.md#L${oldLine}`, quote }],
          },
        ],
      },
    ],
  }
  w(path.join(lib, 'cases/annotations.json'), JSON.stringify(ann, null, 2))

  // 外部案例（目录名 ≠ case_id；0 决定）
  let casesRegistry = null
  if (withExternal) {
    w(path.join(extDir, 'assets/src/a.txt'), 'external asset\n')
    const fp = snapshotFingerprint(extDir)
    w(
      path.join(extDir, 'case.md'),
      [
        '---',
        'type: Case',
        `case_id: ${EXT_ID}`,
        'title: 外部案例',
        'description: 外部案例描述',
        'status: draft',
        'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }',
        'family: ext-family',
        'source: { kind: local, resource: "local:ext", verifiability: none }',
        `snapshot: { kind: folder, source: "local:ext", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: copied, fingerprint: "${fp}" }`,
        'sources: [ { id: s1, resource: "assets/src/a.txt" } ]',
        'decisions: []',
        '---',
        '',
        '外部案例正文。',
        '',
      ].join('\n'),
    )
    casesRegistry = { schema: 'dsh-cobweb/cases@1', cases: [{ case_id: EXT_ID, root: extDir, legacy_ref: null, title: '外部案例', registered_at: '2026-12-19T12:00:00.000Z' }] }
  }

  // 项目概念
  const theoryNode = buildTheoryId({ pack: 'demo', digest, rel: 'facts/a.md' })
  w(path.join(root, 'cobweb/basis.json'), JSON.stringify({
    schema: 'dsh-cobweb/basis@1',
    project_id: PID,
    name: '演示项目',
    created_at: '2026-12-19T11:30:00.000Z',
    updated_at: '2026-12-19T12:15:00.000Z',
    git: null,
    derived_from: null,
    basis: {
      theory: [{ pack: 'demo', digest, title: '演示包', url: null }],
      cases: [
        { case_id: NEW_ID, title: '案例：面板当前态用单一布尔驱动样式与 aria 属性', fingerprint: 'sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99', file_sha256: null, legacy_ref: null, url: null },
        { case_id: OLD_ID, title: '旧案例', fingerprint: null, file_sha256: caseFileSha256(path.join(lib, 'packs/demo/cases/old.md')), legacy_ref: 'demo/cases/old.md', url: null },
      ],
    },
    public: { project: null, library: null },
  }, null, 2))
  w(path.join(root, 'cobweb/overview.md'), '---\ntype: Overview\ntitle: 概览\ndescription: 项目概览\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }\n---\n\n正文。\n')
  w(
    path.join(root, 'cobweb/elements/x.md'),
    [
      '---',
      'type: Element',
      'title: 元素甲',
      'description: 元素描述',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }',
      'paths: [src/x.js]',
      `refs: ["case:${NEW_ID}"]`,
      'anchors:',
      '  - { id: a1, at: "src/x.js#foo", kind: function, note: 入口 }',
      '---',
      '',
      '元素正文。',
      '',
    ].join('\n'),
  )
  w(path.join(root, 'src/x.js'), 'function foo() {}\n')
  w(path.join(root, 'docs/spec.md'), '# 标题\n\n## 小节\n\n正文内容。\n')
  w(path.join(root, 'package.json'), JSON.stringify({ name: 'demo-proj' }))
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
      'options: [选甲, 选乙]',
      'choice: 选甲',
      'why: 因为甲',
      'decided_at: "2026-12-19T11:50:00.000Z"',
      `refs: ["demo/facts/a.md", "case:${NEW_ID}", "https://example.com/ref"]`,
      'influences:',
      `  - { node: "${theoryNode}", role: constraint, effect: 约束实现, evidence: 论文先验 }`,
      `  - { node: "case:${NEW_ID}#a1", role: post_hoc, effect: 事后旁证, evidence: 案例原文 }`,
      'alternatives:',
      '  - { option: 选乙, when_better: 若甲不可用, evidence: 原文 }',
      'outcome: { observed: 观测到甲有效 }',
      'review: { verdict: 成立 }',
      'anchors:',
      `  - { id: a1, at: "src/x.js#foo", kind: function, implements: "case:${NEW_ID}#a1" }`,
      '  - { id: a2, at: "docs/spec.md#标题", kind: spec }',
      '---',
      '',
      '决定正文。',
      '',
    ].join('\n'),
  )
  w(
    path.join(root, 'cobweb/decisions/d2.md'),
    '---\ntype: Decision\ntitle: 旧决定\ndescription: 缺 question_key\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }\nchoice: 旧选择\nwhy: 旧理由\n---\n\n旧正文。\n',
  )
  w(
    path.join(root, 'cobweb/decisions/d3.md'),
    [
      '---',
      'type: Decision',
      'title: 第三个决定',
      'description: 无 decided_at',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }',
      'question_key: demo.old',
      'choice: 选丙',
      'why: 因为丙',
      'influences:',
      `  - { node: "${theoryNode}", role: framing, effect: 框架, evidence: 依据 }`,
      '---',
      '',
      '正文。',
      '',
    ].join('\n'),
  )
  if (extraDecisions) w(path.join(root, 'cobweb/decisions/extra.md'), extraDecisions)
  return {
    tmp: tmpDir,
    root,
    lib,
    extDir,
    digest,
    theoryNode,
    newId: NEW_ID,
    extId: EXT_ID,
    oldId: OLD_ID,
    ann,
    casesRegistry,
    projects: [{ project_id: PID, name: '演示项目', roots: [root], created_at: '2026-12-19T11:30:00.000Z', last_used_at: '2026-12-19T12:00:00.000Z' }],
  }
}

test('readiness 小工具：analyzeDecision 口径（question_key/options/influences/decisive/…）', () => {
  const d = {
    question_key: 'demo.choice',
    options: ['甲', '乙'],
    choice: '甲',
    why: '因为甲',
    decided_at: '2026-12-19T11:50:00.000Z',
    outcome: { observed: '有效' },
    review: { verdict: '成立' },
    alternatives: [{ option: '乙' }],
    influences: [{ node: 'case:c-5bff981336#a1', role: 'decisive', effect: 'e', evidence: 'ev', counterfactual: '否则会选乙' }],
  }
  const a = analyzeDecision(d, { anchorsPass: true })
  assert.deepEqual(a, {
    question_key: true, options: true, choice: true, why: true, influences: true, decisive: true,
    alternatives: true, anchors: true, decided_at: true, outcome: true, review: true, review_judged: true,
  })
  // decisive 缺 counterfactual：不算 decisive，但 influences 仍算
  const d2 = { ...d, influences: [{ node: 'case:c-5bff981336#a1', role: 'decisive', effect: 'e', evidence: 'ev' }] }
  const a2 = analyzeDecision(d2)
  assert.equal(a2.influences, true)
  assert.equal(a2.decisive, false)
  // 无效 node / 空 evidence / 非法 role 不算 influences
  for (const bad of [
    { node: 'artifact:x', role: 'constraint', effect: 'e', evidence: 'ev' },
    { node: 'case:c-5bff981336#a1', role: 'nope', effect: 'e', evidence: 'ev' },
    { node: 'case:c-5bff981336#a1', role: 'constraint', effect: 'e', evidence: '' },
    { node: 'https://example.com/x', role: 'constraint', effect: 'e', evidence: 'ev' },
  ]) {
    assert.equal(validInfluenceItem(bad), false)
    assert.equal(analyzeDecision({ ...d, influences: [bad] }).influences, false)
  }
  assert.equal(validOptions(['a', 'a']), false)
  assert.equal(validOptions(['a']), false)
  assert.equal(validOptions(['a', 'b']), true)
  // 旧案例决定（无 id/key）只计 choice/why
  const old = analyzeDecision({ question: 'q', choice: 'c', why: 'w' })
  assert.equal(old.choice && old.why, true)
  assert.equal(old.question_key || old.options || old.influences || old.outcome, false)
})

test('computeReadiness：声明/annotated 分栏、理论排除、信任、unreadable/去重/缺坏 basis', () => {
  const env = buildEnv()
  const r = computeReadiness({
    projectRoot: env.root,
    libraryDir: env.lib,
    registry: null,
    casesRegistry: env.casesRegistry,
    annotations: env.ann,
    now: '2026-12-19T12:30:00.000Z',
  })
  assert.equal(r.as_of, '2026-12-19T12:30:00.000Z')
  assert.deepEqual(r.unreadable, [])
  assert.deepEqual(r.project, { total: 1, with_basis: 1, with_project_id: 1, concepts: 5, concepts_with_anchors: 2, decisions: 3 })
  const pd = r.decisions.project.declared
  assert.equal(r.decisions.project.total, 3)
  assert.deepEqual(pd, {
    question_key: 2, options: 1, choice: 3, why: 3, influences: 2, decisive: 0, alternatives: 1,
    anchors: 1, decided_at: 1, outcome: 1, review: 1, review_judged: 1,
  })
  assert.deepEqual(r.decisions.project.annotated, {})
  // 案例与案例决定
  assert.equal(r.cases.total, 3)
  assert.equal(r.decisions.case.total, 3)
  assert.deepEqual(r.decisions.case.declared, {
    question_key: 2, options: 2, choice: 3, why: 3, influences: 2, decisive: 1, alternatives: 2,
    anchors: 0, outcome: 1, review: 1, review_judged: 1,
  })
  assert.deepEqual(r.cases.declared, {
    decisions: 2, structured_decision: 1, anchors: 1, question_keys: 1, options: 1, alternatives: 1,
    influences: 1, snapshot: 2, outcome: 1,
  })
  // annotated 分栏：只来自 sidecar，不并入 declared
  assert.deepEqual(r.decisions.case.annotated, { total: 1, question_key: 1, options: 1, alternatives: 1, influences: 0 })
  assert.deepEqual(r.cases.annotated, {
    decisions: 1, anchors: 1, question_keys: 1, decision_entries: 1, anchor_entries: 1, question_key_entries: 1,
  })
  // 信任只按 tierOf
  assert.deepEqual(r.trust, { 'human-reviewed': 1, 'machine-confirmed': 0, unverified: 2 })
  // 理论：1 包 / 1 节点；misplaced Case、无 type、cases/ 均不计节点；digest 文件集 3
  assert.deepEqual(r.theory, { packs: 1, nodes: 1, digest_ok: 1, with_url: 0 })

  // 不传 annotations：annotated 保持 {}（declared 不变）
  const rNoAnn = computeReadiness({ projectRoot: env.root, libraryDir: env.lib, casesRegistry: env.casesRegistry, annotations: null, now: '2026-12-19T12:30:00.000Z' })
  assert.deepEqual(rNoAnn.cases.annotated, {})
  assert.deepEqual(rNoAnn.decisions.case.annotated, {})
  assert.deepEqual(rNoAnn.cases.declared, r.cases.declared)
  assert.deepEqual(rNoAnn.decisions.case.declared, r.decisions.case.declared)

  // registry 模式 + 重复 root / 同项目只算一次
  const rReg = computeReadiness({
    libraryDir: env.lib,
    registry: { schema: 'dsh-cobweb/projects@1', projects: [{ ...env.projects[0], roots: [env.root, env.root] }, { ...env.projects[0] }] },
    casesRegistry: env.casesRegistry,
    annotations: env.ann,
  })
  assert.equal(rReg.project.total, 1)
  assert.equal(rReg.project.concepts, 5)

  // 缺 basis：项目仍计 1，with_basis 0 / with_project_id 0
  fs.renameSync(path.join(env.root, 'cobweb/basis.json'), path.join(env.root, 'cobweb/basis.bak'))
  const rMiss = computeReadiness({ projectRoot: env.root, libraryDir: env.lib, casesRegistry: env.casesRegistry, annotations: env.ann })
  assert.equal(rMiss.project.total, 1)
  assert.equal(rMiss.project.with_basis, 0)
  assert.equal(rMiss.project.with_project_id, 0)
  // 坏 basis：对象进 unreadable、不进分母
  w(path.join(env.root, 'cobweb/basis.json'), '{broken')
  const rBad = computeReadiness({ projectRoot: env.root, libraryDir: env.lib, casesRegistry: env.casesRegistry, annotations: env.ann })
  assert.equal(rBad.project.total, 0)
  assert.equal(rBad.project.concepts, 0)
  assert.equal(rBad.unreadable.some((u) => u.kind === 'project' && u.code === 'E_BASIS_JSON'), true)
  // 坏 annotations：unreadable 记录，annotated {}，不崩
  fs.renameSync(path.join(env.root, 'cobweb/basis.bak'), path.join(env.root, 'cobweb/basis.json'))
  fs.writeFileSync(path.join(env.lib, 'cases/annotations.json'), '{bad')
  const rBadAnn = computeReadiness({ projectRoot: env.root, libraryDir: env.lib, casesRegistry: env.casesRegistry })
  assert.equal(rBadAnn.unreadable.some((u) => u.kind === 'annotations'), true)
  assert.deepEqual(rBadAnn.cases.annotated, {})
  assert.equal(rBadAnn.cases.total, 3)
  // 坏案例文件：进 unreadable，不进 cases 分母
  fs.writeFileSync(path.join(env.lib, 'cases/annotations.json'), JSON.stringify(env.ann))
  w(path.join(env.lib, 'cases/c-dddddddddd/case.md'), '---\ntype: Case\ncase_id: c-eeeeeeeeee\ndescription: d\nfamily: f\nsnapshot: { kind: folder, source: "local:x", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: linked }\n---\n')
  const rBadCase = computeReadiness({ projectRoot: env.root, libraryDir: env.lib, casesRegistry: env.casesRegistry })
  assert.equal(rBadCase.cases.total, 3)
  assert.equal(rBadCase.unreadable.some((u) => u.code === 'E_CASE_ID'), true)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('resolveProject / bindProject / listProjects：显式>session>default、stale 不回落、cwd 发现、注册表/绑定', withState(async () => {
  const env = buildEnv()
  const root = env.root
  const pid = PID
  // 无绑定：none；cwd 发现（扩展）→ 从 src/ 向上找到 package.json 根
  assert.deepEqual(resolveProject({ session: 's1', projectsRegistry: null }), { project: null, source: 'none', stale: false, reason: null })
  const cwdRes = resolveProject({ session: 's1', cwd: path.join(root, 'src'), projectsRegistry: null })
  assert.equal(cwdRes.source, 'cwd')
  assert.equal(cwdRes.project.root, root)
  assert.equal(cwdRes.project.project_id, pid)
  assert.equal(cwdRes.stale, false)

  // bindProject：写 registry + bindings（session+default）
  const b = await bindProject({ session: 's1', projectId: pid, root, now: '2026-12-19T12:30:00.000Z' })
  assert.equal(b.ok, true)
  assert.equal(b.project_id, pid)
  assert.equal(b.registry_updated, true)
  const reg = readRegistry()
  assert.equal(reg.ok, true)
  assert.equal(reg.registry.projects.length, 1)
  assert.deepEqual(reg.registry.projects[0].roots, [root])
  assert.equal(reg.registry.projects[0].last_used_at, '2026-12-19T12:30:00.000Z')

  // session / default / explicit
  const rs = resolveProject({ session: 's1' })
  assert.equal(rs.source, 'session')
  assert.equal(rs.project.project_id, pid)
  assert.equal(rs.stale, false)
  const rd = resolveProject({ session: 'other' })
  assert.equal(rd.source, 'default')
  assert.equal(rd.project.project_id, pid)
  const rex = resolveProject({ session: 'other', explicit: pid })
  assert.equal(rex.source, 'explicit')
  assert.equal(rex.project.root, root)
  const rex2 = resolveProject({ explicit: root })
  assert.equal(rex2.source, 'explicit')
  assert.equal(rex2.project.project_id, pid)

  // 显式无效：stale，不回落 session/default
  const rBad = resolveProject({ session: 's1', explicit: 'p-00000000-0000-4000-8000-000000000000' })
  assert.deepEqual(rBad, { project: null, source: 'explicit', stale: true, reason: 'unregistered' })
  const rBadPath = resolveProject({ session: 's1', explicit: path.join(env.tmp, 'gone') })
  assert.equal(rBadPath.stale, true)
  assert.equal(rBadPath.reason, 'missing_root')
  // 路径存在但 basis 缺失/坏 → basis_invalid
  const noBasis = path.join(env.tmp, 'nobasis')
  w(path.join(noBasis, 'cobweb/index.md'), '# x\n')
  assert.equal(resolveProject({ explicit: noBasis }).reason, 'basis_invalid')
  w(path.join(noBasis, 'cobweb/basis.json'), '{bad')
  assert.equal(resolveProject({ explicit: noBasis }).reason, 'basis_invalid')

  // session 绑定无效（root 不存在 / basis 坏）→ stale，不回落 default
  const b2 = JSON.parse(JSON.stringify(readBindingsRaw()))
  b2.sessions['s-bad'] = { project_id: pid, root: path.join(env.tmp, 'gone'), at: '2026-12-19T12:00:00.000Z' }
  fs.writeFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'bindings.json'), JSON.stringify(b2))
  const rSessBad = resolveProject({ session: 's-bad' })
  assert.deepEqual(rSessBad, { project: null, source: 'session', stale: true, reason: 'missing_root' })
  // default 无效 → stale
  const b3 = JSON.parse(JSON.stringify(b2))
  b3.sessions = {}
  b3.default = { project_id: pid, root: noBasis, at: '2026-12-19T12:00:00.000Z' }
  fs.writeFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'bindings.json'), JSON.stringify(b3))
  const rDefBad = resolveProject({ session: 'x' })
  assert.deepEqual(rDefBad, { project: null, source: 'default', stale: true, reason: 'basis_invalid' })

  // 恢复绑定；bindSession 只更 session、不改 default、不写 registry
  await bindProject({ session: 's2', projectId: pid, root, now: '2026-12-19T12:40:00.000Z' })
  const beforeDefault = JSON.parse(fs.readFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'bindings.json'), 'utf8')).default
  const bs = await bindSession({ session: 's3', projectId: pid, root, now: '2026-12-19T12:41:00.000Z' })
  assert.equal(bs.ok, true)
  const bindingsNow = JSON.parse(fs.readFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'bindings.json'), 'utf8'))
  assert.equal(bindingsNow.sessions['s3'].project_id, pid)
  assert.deepEqual(bindingsNow.default, beforeDefault)
  assert.equal((await bindSession({ projectId: pid, root })).skipped, true)

  // bindProject 失败：projectId 与 basis 不一致 / root 缺 basis
  await assert.rejects(bindProject({ projectId: PID2, root }), (e) => e.code === 'E_PROJECT_ID_CONFLICT')
  const noBasis2 = path.join(env.tmp, 'nobasis2')
  w(path.join(noBasis2, 'cobweb/index.md'), '# x\n')
  await assert.rejects(bindProject({ projectId: pid, root: noBasis2 }), (e) => e.code === 'E_BASIS_MISSING')
  await assert.rejects(bindProject({ projectId: pid, root: noBasis }), (e) => e.code === 'E_BASIS_JSON')

  // listProjects：标注 reachable/current/counts；missing root 标 missing；无 registry 给提示
  const list = listProjects({ session: 's1', withCounts: true })
  assert.equal(list.projects.length, 1)
  const p0 = list.projects[0]
  assert.equal(p0.project_id, pid)
  assert.equal(p0.root, root)
  assert.equal(p0.reachable, true)
  assert.equal(p0.missing, false)
  assert.equal(p0.current, true)
  assert.equal(p0.concept_count, 5)
  assert.equal(p0.decision_count, 3)
  assert.equal(typeof p0.issue_count.fail, 'number')
  assert.equal(p0.issue_count.fail, 0)
  assert.equal(p0.issue_count.warn, 1) // d2 缺 question_key
  // 另一 session 用 default → 仍 current
  assert.equal(listProjects({ session: 'zzz' }).projects[0].current, true)
  // 注册表加一个不存在的 root → missing
  const reg2 = readRegistry().registry
  reg2.projects.push({ project_id: PID2, name: '丢失项目', roots: [path.join(env.tmp, 'gone')], created_at: '2026-12-19T12:00:00.000Z', last_used_at: '2026-12-19T12:00:00.000Z' })
  fs.writeFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'projects.json'), JSON.stringify(reg2))
  const list2 = listProjects({ projectsRegistry: undefined })
  assert.equal(list2.projects.length, 2)
  const missing = list2.projects.find((p) => p.project_id === PID2)
  assert.equal(missing.missing, true)
  assert.equal(missing.reachable, false)
  assert.equal(missing.roots_info[0].exists, false)
  // 无 registry 提示
  const empty = listProjects({ projectsRegistry: null })
  assert.equal(empty.projects.length, 0)
  assert.match(empty.note, /project init/)
  // 坏 registry：issues、不抛
  fs.writeFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'projects.json'), '{bad')
  const badList = listProjects({})
  assert.equal(badList.ok, false)
  assert.equal(badList.issues[0].code, 'E_STATE_JSON')

  fs.rmSync(env.tmp, { recursive: true, force: true })
}))

function readBindingsRaw() {
  return JSON.parse(fs.readFileSync(path.join(process.env.DSH_COBWEB_STATE_DIR, 'bindings.json'), 'utf8'))
}

test('loadProject：概念/决策/锚点/引用/影响/implements/check/readiness；缺坏 basis 抛错；influence 校验与旧版', () => {
  const env = buildEnv()
  const opts = { libraryDir: env.lib, projectsRegistry: env.projects, casesRegistry: env.casesRegistry, now: '2026-12-19T12:30:00.000Z' }
  const p = loadProject(env.root, opts)
  assert.equal(p.ok, true)
  assert.equal(p.project.project_id, PID)
  assert.equal(p.project.name, '演示项目')
  assert.equal(p.root, env.root)
  assert.equal(p.basis.project_id, PID)
  assert.equal(p.concepts.length, 5)
  assert.equal(p.decisions.length, 3)
  const d1 = p.decisions.find((d) => d.title === '演示决定')
  assert.equal(d1.ref, `project:${PID}/decisions/d1.md`)
  assert.equal(d1.question_key, 'demo.choice')
  assert.equal(d1.decided_at, '2026-12-19T11:50:00.000Z')
  assert.equal(d1.influences.length, 2)
  const infT = d1.influences.find((i) => i.target_kind === 'theory')
  assert.equal(infT.resolved, true)
  assert.equal(infT.version_state, 'current')
  assert.equal(infT.title, '事实甲')
  const infC = d1.influences.find((i) => i.target_kind === 'case')
  assert.equal(infC.resolved, true)
  assert.equal(infC.version_state, 'current')
  assert.equal(infC.counterfactual, null)

  // 项目锚点：位置/片段/行界 + implements 解析
  const anchors = p.anchors
  assert.equal(anchors.length, 3)
  const a1 = anchors.find((a) => a.concept_rel === 'elements/x.md')
  assert.equal(a1.at, 'src/x.js#foo')
  assert.equal(a1.resolved, true)
  assert.equal(a1.fragment_found, true)
  const d1a1 = anchors.find((a) => a.concept_rel === 'decisions/d1.md' && a.id === 'a1')
  assert.equal(d1a1.implements, `case:${NEW_ID}#a1`)
  assert.equal(d1a1.resolved, true)
  const d1a2 = anchors.find((a) => a.concept_rel === 'decisions/d1.md' && a.id === 'a2')
  assert.deepEqual(d1a2.line, { from: 1, to: 5 }) // 标题“标题”到文末（无同级/更高级标题）
  assert.equal(p.implements.length, 1)
  assert.equal(p.implements[0].from, `project:${PID}/decisions/d1.md#a1`)
  assert.equal(p.implements[0].resolved, true)
  assert.equal(p.implements[0].target_kind, 'case')

  // cites：refs（legacy/案例/URL）+ 正文未写 ## 相关
  const cites = p.cites.filter((c) => c.from === `project:${PID}/decisions/d1.md` && c.via === 'refs')
  assert.deepEqual(cites.map((c) => [c.kind, c.resolved]), [['theory', true], ['case', true], ['url', true]])
  const eCites = p.cites.filter((c) => c.from === `project:${PID}/elements/x.md` && c.via === 'refs')
  assert.equal(eCites[0].kind, 'case')
  assert.equal(eCites[0].resolved, true)

  // 决策列表里的 influences（adoption）与 d1 方向一致；排序 decided_at 降序、null 在后
  assert.equal(p.influences.length, 3)
  assert.equal(p.influences[0].rel, 'decisions/d1.md')
  assert.equal(p.influences.at(-1).rel, 'decisions/d3.md')
  assert.equal(p.influences.at(-1).decided_at, null)
  assert.equal(p.influences.at(-1).question_key, 'demo.old')

  // check：d2 缺 question_key → W_DECISION_INCOMPLETE；ok=true（W 不改 ok）；basis 干净
  assert.equal(p.check.ok, true)
  assert.equal(p.check.fail, 0)
  assert.ok(p.check.issues.some((i) => i.code === 'W_DECISION_INCOMPLETE' && i.path === 'cobweb/decisions/d2.md'))
  assert.equal(p.check.issues.some((i) => i.code === 'W_BASIS_STALE'), false)
  // check 可注入覆盖
  const injected = { ok: false, fail: 1, warn: 0, issues: [{ level: 'FAIL', code: 'E_X', path: 'x', message: 'm' }], warnings: [] }
  assert.equal(loadProject(env.root, { ...opts, check: injected, withReadiness: false }).check, injected)
  // readiness 随 loadProject 返回；withReadiness=false 时为 null
  assert.equal(p.readiness.project.total, 1)
  assert.equal(p.readiness.project.decisions, 3)
  assert.equal(loadProject(env.root, { ...opts, withReadiness: false }).readiness, null)

  // 按 projectId / registry 解析
  const p2 = loadProject(PID, { ...opts, root: null })
  assert.equal(p2.root, env.root)
  assert.equal(p2.project.project_id, PID)

  // 错误：未知 pid / 缺根 / 缺 basis / 坏 basis
  assert.throws(() => loadProject(PID2, { ...opts }), (e) => e.code === 'E_NOT_FOUND')
  assert.throws(() => loadProject(path.join(env.tmp, 'gone'), opts), (e) => e.code === 'E_ROOT' && e.reason === 'missing_root')
  const noBasis = path.join(env.tmp, 'nobasis')
  w(path.join(noBasis, 'cobweb/index.md'), '# x\n')
  assert.throws(() => loadProject(noBasis, opts), (e) => e.code === 'E_BASIS_MISSING' && e.reason === 'basis_invalid')
  w(path.join(noBasis, 'cobweb/basis.json'), '{bad')
  assert.throws(() => loadProject(noBasis, opts), (e) => e.code === 'E_BASIS_JSON' && e.reason === 'basis_invalid')

  // 坏 Decision：decisive 缺反事实 / choice 不在 options / 旧版 influence / 坏 ref
  const badRoot = path.join(env.tmp, 'badproj')
  fs.cpSync(env.root, badRoot, { recursive: true })
  w(
    path.join(badRoot, 'cobweb/decisions/bad.md'),
    [
      '---',
      'type: Decision',
      'title: 坏决定',
      'description: 坏',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:00:00.000Z" }',
      'question_key: bad.key',
      'options: [甲, 乙]',
      'choice: 丙',
      'why: 理由',
      `refs: ["artifact:x", "case:c-0000000000", "demo/facts/gone.md"]`,
      'influences:',
      `  - { node: "case:${NEW_ID}#a9", role: decisive, effect: e, evidence: ev }`,
      '  - { node: "theory:demo@sha256:' + '0'.repeat(64) + '/facts/a.md", role: framing, effect: e2, evidence: ev2 }',
      '---',
    ].join('\n'),
  )
  const bad = loadProject(badRoot, opts)
  const bIssues = bad.check.issues
  assert.equal(has(bIssues, 'E_CHOICE_NOT_IN_OPTIONS', 'FAIL'), true)
  assert.equal(has(bIssues, 'E_DECISIVE_NO_COUNTERFACTUAL', 'FAIL'), true)
  assert.equal(has(bIssues, 'E_NODE_ID', 'FAIL'), true) // artifact:x ref
  assert.equal(has(bIssues, 'W_REF_MISSING', 'WARN'), true) // 未知 case、缺 legacy
  assert.equal(has(bIssues, 'W_INFLUENCE_TARGET', 'WARN'), true) // 已知案例缺锚点 a9
  assert.equal(has(bIssues, 'W_THEORY_VERSION_STALE', 'WARN'), true) // 旧 digest
  assert.equal(bad.check.ok, false)
  // 旧 digest 的 influence：version_state=stale，title 仍可显示
  const badDec = bad.decisions.find((d) => d.title === '坏决定')
  const oldInf = badDec.influences.find((i) => i.evidence === 'ev2')
  assert.equal(oldInf.version_state, 'stale')
  assert.equal(oldInf.target_kind, 'theory')
  assert.equal(oldInf.title, '事实甲')
  fs.rmSync(badRoot, { recursive: true, force: true })
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('queryInfluences：只汇总声明 influences；过滤 target/role/pack/caseId/projectId；排序；不掺 activity', withState(async () => {
  const env = buildEnv()
  const d1Rows = queryInfluences({ root: env.root, projectId: PID })
  assert.equal(d1Rows.rows.length, 3)
  assert.equal(d1Rows.totals.total, 3)
  assert.deepEqual(d1Rows.totals.byRole, { decisive: 0, constraint: 1, option: 0, framing: 1, post_hoc: 1 })
  assert.equal(d1Rows.rows[0].rel, 'decisions/d1.md')
  assert.equal(d1Rows.rows[0].decided_at, '2026-12-19T11:50:00.000Z')
  assert.equal(d1Rows.rows.at(-1).decided_at, null)
  assert.equal(d1Rows.rows[0].project_id, PID)
  assert.equal(d1Rows.rows[0].decision, `project:${PID}/decisions/d1.md`)

  // role
  assert.equal(queryInfluences({ root: env.root, role: 'post_hoc' }).rows.length, 1)
  assert.equal(queryInfluences({ root: env.root, role: 'decisive' }).rows.length, 0)
  assert.deepEqual(queryInfluences({ root: env.root, role: 'nope' }).rows, [])
  // target：精确 node；target 为节点时匹配其锚点
  assert.equal(queryInfluences({ root: env.root, target: env.theoryNode }).rows.length, 2)
  assert.equal(queryInfluences({ root: env.root, target: `case:${NEW_ID}#a1` }).rows.length, 1)
  assert.equal(queryInfluences({ root: env.root, target: `case:${NEW_ID}` }).rows.length, 1)
  assert.equal(queryInfluences({ root: env.root, target: 'case:c-0000000000' }).rows.length, 0)
  // pack：只匹配 theory 目标
  assert.equal(queryInfluences({ root: env.root, pack: 'demo' }).rows.length, 2)
  assert.equal(queryInfluences({ root: env.root, pack: 'other' }).rows.length, 0)
  // caseId：匹配 case 节点/锚点/决定
  assert.equal(queryInfluences({ root: env.root, caseId: NEW_ID }).rows.length, 1)
  assert.equal(queryInfluences({ root: env.root, caseId: 'c-0000000000' }).rows.length, 0)

  // 第二个项目 + registry 汇总；projectId 过滤；重复 roots 去重
  const root2 = path.join(env.tmp, 'proj2')
  fs.cpSync(env.root, root2, { recursive: true })
  const b2 = readBasis(root2).basis
  b2.project_id = PID2
  b2.name = '项目二'
  w(path.join(root2, 'cobweb/basis.json'), JSON.stringify(b2, null, 2))
  const projects = [...env.projects, { project_id: PID2, name: '项目二', roots: [root2] }]
  const all = queryInfluences({ projects })
  assert.equal(all.rows.length, 6)
  assert.equal(all.rows.filter((r) => r.project_id === PID).length, 3)
  assert.equal(all.rows.filter((r) => r.project_id === PID2).length, 3)
  assert.deepEqual(all.totals.byRole, { decisive: 0, constraint: 2, option: 0, framing: 2, post_hoc: 2 })
  assert.equal(queryInfluences({ projects, projectId: PID2 }).rows.length, 3)
  assert.equal(queryInfluences({ projects, projectId: PID2 }).rows.every((r) => r.project_id === PID2), true)
  assert.equal(queryInfluences({ projects: [...projects, { project_id: PID2, roots: [root2] }] }).rows.length, 6) // 重复 root 去重
  // 未注册 projectId → 空 + note；不读 activity/overlay
  const unreg = queryInfluences({ projects, projectId: 'p-00000000-0000-4000-8000-000000000000' })
  assert.equal(unreg.rows.length, 0)
  assert.match(unreg.notes[0] ?? '', /未注册/)
  assert.equal(readActivity().total, 0)
  fs.rmSync(env.tmp, { recursive: true, force: true })
}))

test('真实数据只读核对：库 12 旧案例 + 64 插件案例 + 试点 / 3 包 3151 节点 / 信任 10+2+新案例；真实项目就绪度；只读不改字节', { skip: !fs.existsSync(REAL_PACKS) }, () => {
  const pluginRoot = REPO
  const lib = REAL_LIB
  const oldFiles = []
  for (const pack of ['agent-workflow', 'ui-design']) {
    const dir = path.join(REAL_PACKS, pack, 'cases')
    for (const n of fs.readdirSync(dir)) {
      if (n.endsWith('.md') && n !== 'index.md') oldFiles.push(path.join(dir, n))
    }
  }
  assert.equal(oldFiles.length, 12)
  const before = new Map(oldFiles.map((f) => [f, caseFileSha256(f)]))
  const packBefore = ['agent-engineering', 'agent-workflow', 'ui-design'].map((p) => packDigest(path.join(REAL_PACKS, p)))

  const r = computeReadiness({
    projectRoot: pluginRoot,
    libraryDir: lib,
    registry: null,
    casesRegistry: null,
    annotations: null,
    now: '2026-12-19T12:00:00.000Z',
  })
  // 库侧（只读、稳定事实）：旧 12 个案例 + 可能存在的 <lib>/cases 新式试点。
  // 旧 12 是稳定基线；新式试点由 I4 数据步骤加入，不把总数硬编码成 12，避免数据一加就误判回归。
  const extraCases = r.cases.total - 12
  assert.equal(extraCases, 67) // 64 个新式插件案例 + 1 个试点 + 2 个 dsh-cobweb 自身设计案例（2026-12-27 新增，draft/unverified）；旧 12 是稳定基线
  assert.equal(r.decisions.case.total, 358) // 旧 6 条 + 新式 352 条
  assert.equal(r.cases.declared.decisions, 68) // 旧 4 个案例有决定 + 64 个新式案例有决定
  assert.equal(r.cases.declared.question_keys, 64) // 新式 64 个案例各声明 question_key；旧案例只在 annotated
  assert.equal(r.cases.declared.snapshot, 67) // 64 个新式案例 + 试点 + 2 个 dsh-cobweb 自身设计案例有 snapshot；旧 12 没有
  assert.equal(r.cases.declared.anchors, 65) // 声明 anchors 按“有锚点的案例数”计；旧 12 为 0（dsh-cobweb 自身设计案例不声明 anchors）
  assert.equal(r.decisions.case.declared.question_key, 352) // 旧 6 条没有声明 question_key；新式 352 条有
  assert.equal(r.decisions.case.declared.choice, 358)
  assert.equal(r.decisions.case.declared.why, 358)
  assert.deepEqual(r.trust, { 'human-reviewed': 10, 'machine-confirmed': 0, unverified: 2 + extraCases })
  assert.deepEqual(r.theory, { packs: 3, nodes: 3151, digest_ok: 3, with_url: 0 })
  // 项目侧（迁移前/后都应成立的最小断言；迁移会改 with_basis/决策字段，不做基线 0 的硬断言）
  assert.equal(r.project.total, 1)
  assert.ok(r.project.concepts >= 25)
  assert.equal(r.project.decisions, r.decisions.project.total)
  assert.ok(r.project.decisions >= 4)
  assert.equal(r.project.with_basis, readBasis(pluginRoot).present ? 1 : 0)
  assert.equal(r.project.with_project_id, r.project.with_basis)
  assert.equal(r.unreadable.length, 0)
  // 理论节点排除 Case/Blueprint：实际 3151 = 881+2195+75
  const packs = ['agent-engineering', 'agent-workflow', 'ui-design']
  const digests = packs.map((p) => packDigest(path.join(REAL_PACKS, p)))
  assert.deepEqual(digests, packBefore)
  assert.deepEqual(digests, [
    'sha256:1331bf60010169aa70ead5e692f0fedeff1dd973487dfe4617202a05a7f9024a',
    'sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e',
    'sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b',
  ])
  // 只读：旧 12 案例字节未变
  for (const [f, h] of before) assert.equal(caseFileSha256(f), h, `旧案例被改：${f}`)
  // 真实项目缺 basis 时 loadProject 抛 E_BASIS_MISSING（只读，不建 basis）
  if (!readBasis(pluginRoot).present) {
    assert.throws(() => loadProject(pluginRoot, { libraryDir: lib, projectsRegistry: null, casesRegistry: null }), (e) => e.code === 'E_BASIS_MISSING')
    assert.equal(readBasis(pluginRoot).present, false)
  }
})
