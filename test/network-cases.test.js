import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  annotationsPath,
  readAnnotations,
  validateAnnotations,
  discoverCases,
  loadCase,
  caseIdOf,
  listLegacyCases,
  collectCaseDocs,
  collectTheoryDocs,
  theorySummary,
} from '../src/cobweb/cases.js'
import { legacyCaseId, legacyHex } from '../src/cobweb/ids.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const REAL_LIB = '/home/lime/okf-lib'

const codes = (issues) => issues.map((i) => i.code)
const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function oldCase({ title, family, decision = null, verifiedBefore = false, anchors = null }) {
  const lines = ['---', 'type: Case', `title: ${title}`, `description: ${title} 的描述`, 'status: stable']
  lines.push('generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T10:00:00.000Z" }')
  lines.push(
    verifiedBefore
      ? 'verified: [ { by: "human:owner", at: "2026-12-19T09:00:00.000Z" } ]'
      : 'verified: [ { by: "human:owner", at: "2026-12-19T10:05:00.000Z" } ]',
  )
  lines.push(`family: ${family}`)
  lines.push('source: { kind: paper, resource: "https://example.com/a", verifiability: public }')
  lines.push('envelope: { wall_clock: 1h }')
  lines.push('parts: [ { id: p, role: source } ]')
  lines.push('failures: [ { where: codegen, symptom: bad, cause: implicit, detection: check, cost: high } ]')
  lines.push('checks: [ { claim: 等价率, criterion: ">= 0.7" } ]')
  lines.push('sources: [ { id: s1, resource: "https://example.com/a" } ]')
  if (anchors) lines.push(`anchors: ${JSON.stringify(anchors).replace(/"/g, '"')}`)
  if (decision) lines.push(`decisions: [ { question: ${decision.q}, choice: ${decision.c}, why: ${decision.w} } ]`)
  lines.push('tags: [ case ]', '---', '')
  lines.push(`# ${title}`, '旧案例正文第一行。', decision ? '先建基线：没有基线时任何改动都无法判断是修好了还是弄坏了。' : '这个案例没有结构化决定。', '正文最后一行。')
  return lines.join('\n') + '\n'
}

function buildEnv() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'net-cases-'))
  const lib = path.join(tmp, 'lib')
  const ext = path.join(tmp, 'ext-case')
  const state = path.join(tmp, 'state')
  // 旧式 pack p1：理论概念 + 两个旧案例 + 蓝图 + 错放
  w(path.join(lib, 'packs/p1/index.md'), '---\nokf_version: "0.3"\ntitle: 演示包\ndescription: d\n---\n')
  w(path.join(lib, 'packs/p1/facts/a.md'), '---\ntype: Fact\ntitle: 事实甲\ndescription: 一个事实\n---\n\n正文。\n')
  w(path.join(lib, 'packs/p1/facts/no-type.md'), '---\ntitle: 没有 type\n---\n')
  w(path.join(lib, 'packs/p1/blueprints/bp.md'), '---\ntype: Blueprint\ntitle: 蓝图甲\ndescription: d\n---\n')
  w(path.join(lib, 'packs/p1/facts/misplaced.md'), '---\ntype: Case\ntitle: 放错目录的案例\ndescription: d\n---\n')
  w(path.join(lib, 'packs/p1/cases/bp-misplaced.md'), '---\ntype: Blueprint\ntitle: 放错目录的蓝图\ndescription: d\n---\n')
  const old1Text = oldCase({
    title: '旧案例甲',
    family: 'demo-family',
    decision: { q: '先建基线还是先重构？', c: '先建基线', w: '没有基线无法判断改动' },
  })
  w(path.join(lib, 'packs/p1/cases/old1.md'), old1Text)
  const old2Text = oldCase({ title: '旧案例乙', family: 'demo-family', verifiedBefore: true })
  w(path.join(lib, 'packs/p1/cases/old2.md'), old2Text)
  w(path.join(lib, 'packs/p1/cases/index.md'), '# 案例\n\n* [旧案例甲](old1.md) - x\n')

  function lineOf(text, needle) {
    return text.split('\n').findIndex((l) => l.includes(needle)) + 1
  }
  const quoteLine = lineOf(old1Text, '没有基线时任何改动')
  const quote = '没有基线时任何改动都无法判断是修好了还是弄坏了'
  const otherLine = lineOf(old1Text, '旧案例正文第一行')

  // 库内新式案例（fixture）
  const newId = 'c-7a3f9c2e1b'
  const newDir = path.join(lib, 'cases', newId)
  fs.mkdirSync(newDir, { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(newDir, 'case.md'))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(newDir, 'assets'), { recursive: true })

  // 外部案例（目录名 ≠ case_id）
  const extId = 'c-aaaaaaaaaa'
  fs.mkdirSync(ext, { recursive: true })
  fs.writeFileSync(path.join(ext, 'case.md'), fs.readFileSync(path.join(FIXTURES, 'case.md'), 'utf8').replace('case_id: c-7a3f9c2e1b', `case_id: ${extId}`))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(ext, 'assets'), { recursive: true })

  const ann = {
    schema: 'dsh-cobweb/annotations@1',
    generated_at: '2026-12-19T12:30:00.000Z',
    cases: [
      {
        case_ref: 'p1/cases/old1.md',
        anchors: [
          { id: 'a1', at: `cases/old1.md#L${quoteLine}`, kind: 'spec', note: '基线优先', inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' },
          { id: 'a2', at: 'cases/old1.md#旧案例甲', kind: 'spec', note: '按标题', inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' },
        ],
        question_keys: [
          {
            key: 'demo.baseline',
            evidence: [{ at: `cases/old1.md#L${quoteLine}`, quote }],
            inferred: true,
            by: 'ai:test',
            annotated_at: '2026-12-19T12:30:00.000Z',
          },
        ],
        decisions: [
          {
            decision: 'd1',
            question_key: 'demo.baseline',
            options: ['先重构', '先建基线'],
            alternatives: [{ option: '先重构', rejected_because: '未记录', evidence: [{ at: `cases/old1.md#L${quoteLine}`, quote }] }],
            inferred: true,
            by: 'ai:test',
            annotated_at: '2026-12-19T12:30:00.000Z',
            evidence: [{ at: `cases/old1.md#L${quoteLine}`, quote }],
          },
        ],
      },
      {
        case_ref: 'p1/cases/old2.md',
        anchors: [{ id: 'a1', at: 'cases/old2.md#旧案例乙', kind: 'spec', inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' }],
        question_keys: [
          {
            key: 'demo.no_decision',
            evidence: [{ at: `cases/old2.md#L${lineOf(old2Text, '没有结构化决定')}`, quote: '这个案例没有结构化决定' }],
            inferred: true,
            by: 'ai:test',
            annotated_at: '2026-12-19T12:30:00.000Z',
          },
        ],
      },
    ],
  }
  w(path.join(lib, 'cases/annotations.json'), JSON.stringify(ann, null, 2))
  const casesRegistry = {
    schema: 'dsh-cobweb/cases@1',
    cases: [{ case_id: extId, root: ext, legacy_ref: null, title: '外部案例', registered_at: '2026-12-19T12:00:00.000Z' }],
  }
  return { tmp, lib, ext, state, ann, old1Text, old2Text, old1Id: legacyCaseId('p1', 'cases/old1.md'), old2Id: legacyCaseId('p1', 'cases/old2.md'), newId, extId, casesRegistry, quote, quoteLine, otherLine }
}

test('annotations：路径/读取/缺失/坏 JSON/schema', () => {
  const env = buildEnv()
  assert.equal(annotationsPath(env.lib), path.join(env.lib, 'cases/annotations.json'))
  const r = readAnnotations(env.lib)
  assert.equal(r.ok, true)
  assert.equal(r.present, true)
  assert.equal(r.annotations.cases.length, 2)

  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'net-ann-empty-'))
  const miss = readAnnotations(empty)
  assert.equal(miss.ok, true)
  assert.equal(miss.present, false)
  assert.equal(miss.annotations, null)
  assert.deepEqual(miss.issues, [])

  w(path.join(empty, 'cases/annotations.json'), '{not json')
  const bad = readAnnotations(empty)
  assert.equal(bad.ok, false)
  assert.equal(bad.present, true)
  assert.equal(codes(bad.issues)[0], 'E_ANNOTATION_SHAPE')

  w(path.join(empty, 'cases/annotations.json'), JSON.stringify({ schema: 'other', cases: [] }))
  const wrong = readAnnotations(empty)
  assert.equal(wrong.ok, false)
  assert.equal(has(wrong.issues, 'E_ANNOTATION_SHAPE', 'FAIL'), true)

  fs.rmSync(env.tmp, { recursive: true, force: true })
  fs.rmSync(empty, { recursive: true, force: true })
})

test('validateAnnotations：正例（含真实库 + fixture sidecar）与各类反例', () => {
  const env = buildEnv()
  const ok = validateAnnotations(env.lib, { annotations: env.ann })
  assert.equal(ok.ok, true, JSON.stringify(ok.issues))
  assert.deepEqual(ok.issues, [])

  // 直接读盘（不传 annotations）
  assert.equal(validateAnnotations(env.lib).ok, true)

  // 真实库 + fixture sidecar：130 条证据全部过 quoteInSource 与行段
  if (fs.existsSync(path.join(REAL_LIB, 'packs'))) {
    const fixtureAnn = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'annotations.json'), 'utf8'))
    const real = validateAnnotations(REAL_LIB, { annotations: fixtureAnn })
    assert.equal(real.ok, true, JSON.stringify(real.issues.slice(0, 3)))
    assert.deepEqual(real.issues, [])
  }

  const clone = () => JSON.parse(JSON.stringify(env.ann))
  const check = (mutate, code, level = 'FAIL') => {
    const ann = clone()
    mutate(ann)
    const r = validateAnnotations(env.lib, { annotations: ann })
    assert.equal(r.ok, false, `应失败：${code}`)
    assert.equal(has(r.issues, code, level), true, `期望 ${code}；实际 ${JSON.stringify(r.issues.map((i) => [i.code, i.message.slice(0, 50)]))}`)
    return r
  }

  // 证据：缺失/不是原文/省略号/太短/行段外/越界
  check((a) => delete a.cases[0].question_keys[0].evidence, 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].quote = '完全不是原文的一句话'), 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].quote = '没有基线时任何改动……修好了还是弄坏了'), 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].quote = '先建基线'), 'E_ANNOTATION_EVIDENCE') // 归一化后 4 字符 < 6
  // 行段外：at 指第一行，quote 来自另一行
  check((a) => (a.cases[0].question_keys[0].evidence[0].at = `cases/old1.md#L${env.otherLine}`), 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].at = 'cases/old1.md#L999'), 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].at = '../outside.md#L1'), 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].question_keys[0].evidence[0].at = 'cases/old1.md#不存在的标题'), 'E_ANNOTATION_EVIDENCE')
  // 结构：inferred / by / annotated_at
  check((a) => (a.cases[0].question_keys[0].inferred = false), 'E_ANNOTATION_SHAPE')
  check((a) => delete a.cases[0].anchors[0].inferred, 'E_ANNOTATION_SHAPE')
  check((a) => (a.cases[0].anchors[0].by = 'someone'), 'E_ANNOTATION_SHAPE')
  check((a) => delete a.cases[0].anchors[0].annotated_at, 'E_ANNOTATION_SHAPE')
  check((a) => (a.cases[0].question_keys[0].key = 'Bad Key'), 'E_ANNOTATION_SHAPE')
  // 目标：case_ref 不存在 / 0 决定加决定 / dN 越界 / 案例已有 anchors 又加 / 锚点越界
  check((a) => (a.cases[0].case_ref = 'p1/cases/nope.md'), 'E_ANNOTATION_TARGET')
  check((a) => (a.cases[1].decisions = [{ ...a.cases[0].decisions[0] }]), 'E_ANNOTATION_TARGET')
  check((a) => (a.cases[0].decisions[0].decision = 'd2'), 'E_ANNOTATION_TARGET')
  check((a) => (a.cases[0].anchors[0].at = 'cases/old1.md#L999'), 'E_ANNOTATION_TARGET')
  check((a) => (a.cases[0].anchors[1].id = 'a3'), 'E_ANNOTATION_SHAPE') // 位置连续
  // 选项/备选/证据
  check((a) => (a.cases[0].decisions[0].options = ['只有一个']), 'E_ANNOTATION_SHAPE')
  check((a) => (a.cases[0].decisions[0].options = ['同名', '同名']), 'E_ANNOTATION_SHAPE')
  check((a) => delete a.cases[0].decisions[0].evidence, 'E_ANNOTATION_EVIDENCE')
  check((a) => delete a.cases[0].decisions[0].alternatives[0].evidence, 'E_ANNOTATION_EVIDENCE')
  check((a) => (a.cases[0].decisions[0].influences = [{ node: 'artifact:x', role: 'decisive', effect: 'e', evidence: 'q' }]), 'E_ANNOTATION_SHAPE')

  // 旧案例文件已带 anchors：sidecar 不得再加
  const withAnchors = path.join(env.lib, 'packs/p1/cases/with-anchors.md')
  w(withAnchors, oldCase({ title: '自带锚点', family: 'demo-family', anchors: [{ id: 'a1', at: 'cases/with-anchors.md#L1', kind: 'spec' }] }))
  const ann2 = clone()
  ann2.cases.push({ case_ref: 'p1/cases/with-anchors.md', anchors: [{ id: 'a1', at: 'cases/with-anchors.md#L1', kind: 'spec', inferred: true, by: 'ai:test', annotated_at: '2026-12-19T12:30:00.000Z' }] })
  const r2 = validateAnnotations(env.lib, { annotations: ann2 })
  assert.equal(has(r2.issues, 'E_ANNOTATION_TARGET', 'FAIL'), true)
  assert.match(r2.issues.find((i) => i.code === 'E_ANNOTATION_TARGET').message, /已带 anchors/)

  // 0 决定案例（old2）加决定 → E_ANNOTATION_TARGET；fixture sidecar 的 option 不套 choice∈options
  const old2c = clone()
  old2c.cases[0].decisions[0].options = ['大爆炸重写', '原地逐组件替换']
  assert.equal(validateAnnotations(env.lib, { annotations: old2c }).ok, true)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('discoverCases：三源合并/顺序/annotations 摘要/外部 registry/冲突/坏 registry/错放', () => {
  const env = buildEnv()
  const d = discoverCases({ libraryDir: env.lib, registry: env.casesRegistry, scanMisplaced: true })
  assert.equal(d.cases.length, 4)
  assert.deepEqual(
    d.cases.map((c) => [c.source, c.case_id]),
    [
      ['legacy', env.old1Id],
      ['legacy', env.old2Id],
      ['in-lib', env.newId],
      ['external', env.extId],
    ],
  )
  assert.equal(d.unreadable.length, 0)
  assert.equal(d.annotations.present, true)
  assert.deepEqual(
    { cases: d.annotations.cases, question_keys: d.annotations.question_keys, anchors: d.annotations.anchors, decisions: d.annotations.decisions },
    { cases: 2, question_keys: 2, anchors: 3, decisions: 1 },
  )
  const old1 = d.cases[0]
  assert.equal(old1.legacy_ref, 'p1/cases/old1.md')
  assert.equal(old1.pack, 'p1')
  assert.match(old1.version, /^casefile:sha256:[0-9a-f]{64}$/)
  assert.deepEqual(old1.annotated, { question_keys: 1, anchors: 2, decisions: 1 })
  const ext = d.cases[3]
  assert.equal(ext.version, 'snapshot:sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99')
  assert.equal(d.cases[2].version, ext.version)
  assert.equal(ext.root, env.ext)
  assert.equal(ext.rel, 'case.md')
  assert.equal(ext.title, '案例：面板当前态用单一布尔驱动样式与 aria 属性')

  // 错放：Case 在 facts/、Blueprint 在 cases/ → W_CASE_MISPLACED（仍计入 digest，不进节点）
  const misplaced = d.issues.filter((i) => i.code === 'W_CASE_MISPLACED').map((i) => i.path)
  assert.ok(misplaced.includes('p1/facts/misplaced.md'), JSON.stringify(d.issues))
  assert.ok(misplaced.includes('p1/cases/bp-misplaced.md'))
  assert.ok(d.issues.every((i) => i.level === 'WARN' || i.code === 'E_CASE_ID' || i.code === 'W_CASE_UNRESOLVED'))

  // 外部案例与库内冲突 → E_CASE_ID，外部跳过，不生成节点
  const conflictReg = {
    schema: 'dsh-cobweb/cases@1',
    cases: [
      { case_id: env.newId, root: env.ext, legacy_ref: null, title: '冲突外部', registered_at: '2026-12-19T12:00:00.000Z' },
      { case_id: env.extId, root: env.ext, legacy_ref: null, title: '外部案例', registered_at: '2026-12-19T12:00:00.000Z' },
    ],
  }
  const c = discoverCases({ libraryDir: env.lib, registry: conflictReg, scanMisplaced: false })
  assert.equal(c.cases.some((x) => x.case_id === env.newId && x.source === 'external'), false)
  assert.equal(has(c.issues, 'E_CASE_ID', 'FAIL'), true)
  assert.equal(c.cases.length, 4) // old1, old2, in-lib newId, external extId

  // registry root 读不到 → W_CASE_UNRESOLVED（空集合继续）
  const badRoot = { schema: 'dsh-cobweb/cases@1', cases: [{ case_id: 'c-cccccccccc', root: path.join(env.tmp, 'gone'), legacy_ref: null, title: 'x', registered_at: '2026-12-19T12:00:00.000Z' }] }
  const br = discoverCases({ libraryDir: env.lib, registry: badRoot, scanMisplaced: false })
  assert.equal(has(br.issues, 'W_CASE_UNRESOLVED', 'WARN'), true)
  assert.equal(br.cases.length, 3)

  // 坏 registry 文件（状态目录）→ W_CASE_UNRESOLVED，不崩、不建目录
  const oldEnv = process.env.DSH_COBWEB_STATE_DIR
  process.env.DSH_COBWEB_STATE_DIR = env.state
  fs.mkdirSync(env.state, { recursive: true })
  fs.writeFileSync(path.join(env.state, 'cases.json'), '{bad json')
  const badReg = discoverCases({ libraryDir: env.lib, scanMisplaced: false })
  if (oldEnv === undefined) delete process.env.DSH_COBWEB_STATE_DIR
  else process.env.DSH_COBWEB_STATE_DIR = oldEnv
  assert.equal(has(badReg.issues, 'W_CASE_UNRESOLVED', 'WARN'), true)
  assert.equal(badReg.cases.length, 3)

  // 库不存在：空集合 + note，不创建目录
  const missingLib = path.join(env.tmp, 'no-lib')
  const ml = discoverCases({ libraryDir: missingLib, registry: null })
  assert.equal(ml.cases.length, 0)
  assert.match(ml.note ?? '', /库目录不存在/)
  assert.equal(fs.existsSync(missingLib), false)

  // 库内目录名 ≠ case_id / 缺 snapshot → E_CASE_ID / E_CASE_INCOMPLETE，不生成节点
  const lib2 = path.join(env.tmp, 'lib2')
  w(path.join(lib2, 'packs/p/cases/ok.md'), oldCase({ title: 'ok', family: 'f' }))
  w(path.join(lib2, 'cases/c-dddddddddd/case.md'), fs.readFileSync(path.join(FIXTURES, 'case.md'), 'utf8').replace('case_id: c-7a3f9c2e1b', 'case_id: c-eeeeeeeeee'))
  w(path.join(lib2, 'cases/c-ffffffffff/case.md'), '---\ntype: Case\ntitle: 无快照\ncase_id: c-ffffffffff\ndescription: d\nfamily: f\n---\n')
  const d2 = discoverCases({ libraryDir: lib2, registry: null, scanMisplaced: false })
  assert.equal(d2.cases.length, 1)
  assert.equal(d2.cases[0].source, 'legacy')
  assert.equal(has(d2.issues, 'E_CASE_ID', 'FAIL'), true)
  assert.equal(has(d2.issues, 'E_CASE_INCOMPLETE', 'FAIL'), true)
  assert.equal(d2.unreadable.length, 2)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('loadCase：旧式合并 sidecar（inferred）/声明优先/includeInferred=false；新式/外部；漂移与信任', () => {
  const env = buildEnv()
  const ctx = { libraryDir: env.lib, registry: env.casesRegistry, annotations: env.ann }
  const old1 = loadCase(`case:${env.old1Id}`, ctx)
  assert.equal(old1.ok, true)
  assert.equal(old1.resolved, true)
  assert.equal(old1.source_kind, 'legacy')
  assert.equal(old1.legacy_ref, 'p1/cases/old1.md')
  assert.equal(old1.ref, `case:${env.old1Id}`)
  assert.equal(old1.tier, 'human-reviewed')
  assert.equal(old1.trust.stale, false)
  assert.match(old1.version, /^casefile:sha256:[0-9a-f]{64}$/)
  assert.equal(old1.decisions.length, 1)
  const d1 = old1.decisions[0]
  assert.equal(d1.id, 'd1')
  assert.equal(d1.ref, `case:${env.old1Id}#d1`)
  assert.equal(d1.has_id, false)
  assert.equal(d1.question, '先建基线还是先重构？')
  assert.equal(d1.declared.question_key, null)
  assert.equal(d1.question_key, 'demo.baseline')
  assert.equal(d1.question_key_source, 'inferred')
  assert.deepEqual(d1.inferred_fields, ['question_key', 'options', 'alternatives'])
  assert.deepEqual(d1.options, ['先重构', '先建基线'])
  assert.deepEqual(d1.inferred, { question_key: true, options: true, alternatives: true })
  assert.equal(d1.annotation.decision, 'd1')
  // 锚点来自 sidecar：inferred:true，已通过定位校验
  assert.equal(old1.anchors.length, 2)
  assert.equal(old1.anchors[0].id, 'a1')
  assert.equal(old1.anchors[0].inferred, true)
  assert.equal(old1.anchors[0].resolved, true)
  assert.equal(old1.anchors[0].fragment_found, true)
  assert.equal(old1.anchors[1].resolved, true) // #旧案例甲 标题
  // 案例级 question_keys：推断
  assert.deepEqual(old1.question_keys.map((q) => [q.key, q.source, q.decision]), [['demo.baseline', 'inferred', null]])
  assert.deepEqual(old1.annotated, { question_keys: 1, anchors: 2, decisions: 1 })

  // includeInferred=false：不合并 sidecar（readiness declared 用）
  const decl = loadCase(`case:${env.old1Id}`, { ...ctx, includeInferred: false })
  assert.equal(decl.decisions[0].question_key, null)
  assert.equal(decl.decisions[0].question_key_source, 'none')
  assert.deepEqual(decl.decisions[0].inferred_fields, [])
  assert.equal(decl.anchors.length, 0)
  assert.equal(decl.question_keys.length, 0)
  assert.equal(decl.annotations, null)

  // 0 决定 + verified 早于 generated → unverified + stale + W_CASE_VERIFY_STALE
  const old2 = loadCase(`case:${env.old2Id}`, ctx)
  assert.equal(old2.decisions.length, 0)
  assert.equal(old2.tier, 'unverified')
  assert.equal(old2.trust.stale, true)
  assert.equal(has(old2.issues, 'W_CASE_VERIFY_STALE', 'WARN'), true)
  assert.equal(old2.question_keys.map((q) => q.key).includes('demo.no_decision'), true)

  // legacy_ref 直接作为 refOrId
  const byLegacy = loadCase('p1/cases/old1.md', ctx)
  assert.equal(byLegacy.case_id, env.old1Id)

  // 新式库内（fixture）：声明字段 + 版本 + 锚点定位
  const newC = loadCase(`case:${env.newId}`, ctx)
  assert.equal(newC.ok, true, JSON.stringify(newC.issues))
  assert.equal(newC.source_kind, 'in-lib')
  assert.equal(newC.legacy_ref, null)
  assert.equal(newC.rel, `cases/${env.newId}/case.md`)
  assert.equal(newC.version, 'snapshot:sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99')
  assert.equal(newC.trust.tier, 'unverified')
  assert.equal(newC.anchors.length, 3)
  assert.deepEqual(newC.anchors.map((a) => [a.id, a.resolved, a.fragment_found]), [['a1', true, true], ['a2', true, true], ['a3', true, true]])
  assert.equal(newC.decisions.length, 2)
  assert.equal(newC.decisions[0].id, 'd1')
  assert.equal(newC.decisions[0].has_id, true)
  assert.equal(newC.decisions[0].question_key, 'panel.current_state')
  assert.equal(newC.decisions[0].question_key_source, 'declared')
  assert.equal(newC.decisions[0].inferred_fields.length, 0)
  assert.equal(newC.decisions[1].id, 'd2')
  assert.equal(newC.decisions[1].ref, `case:${env.newId}#d2`)
  assert.deepEqual(newC.question_keys.map((q) => [q.key, q.source]), [['panel.current_state', 'declared'], ['panel.keyboard_reachability', 'declared']])
  assert.equal(
    Boolean(newC.decisions[0].has_id && newC.decisions[0].question_key && newC.decisions[0].choice && newC.decisions[0].why),
    true,
  )
  assert.equal(newC.paths.includes('assets/src/snippets/current-state.js'), true)

  // 外部（registry 外部根；目录名≠case_id）
  const extC = loadCase(`case:${env.extId}`, ctx)
  assert.equal(extC.ok, true)
  assert.equal(extC.source_kind, 'external')
  assert.equal(extC.dir, env.ext)
  assert.equal(extC.case_id, env.extId)

  // 找不到 / 语法错
  const missing = loadCase('case:c-0000000000', ctx)
  assert.equal(missing.found, false)
  assert.equal(missing.resolved, false)
  assert.equal(has(missing.issues, 'E_NOT_FOUND', 'FAIL'), true)
  const badRef = loadCase('artifact:x', ctx)
  assert.equal(has(badRef.issues, 'E_NODE_ID', 'FAIL'), true)
  const badRef2 = loadCase('theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md', ctx)
  assert.equal(has(badRef2.issues, 'E_NODE_ID', 'FAIL'), true)

  // 快照漂移：改 assets/src 文件 → W_FROZEN_DRIFT（不自动修）
  fs.appendFileSync(path.join(env.lib, 'cases', env.newId, 'assets/src/audit/panel-audit.json'), '\n')
  const drifted = loadCase(`case:${env.newId}`, ctx)
  assert.equal(has(drifted.issues, 'W_FROZEN_DRIFT', 'WARN'), true)
  assert.equal(drifted.version, 'snapshot:sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99') // 版本仍用声明 pin
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('caseIdOf / listLegacyCases / collectCaseDocs / collectTheoryDocs / theorySummary', () => {
  const env = buildEnv()
  assert.equal(caseIdOf(env.newId), env.newId)
  assert.equal(caseIdOf(`case:${env.newId}`), env.newId)
  assert.equal(caseIdOf(`case:${env.newId}#d1`), env.newId)
  assert.equal(caseIdOf('p1/cases/old1.md'), env.old1Id)
  assert.equal(caseIdOf(`/tmp/x/packs/p1/cases/old1.md`), env.old1Id)
  assert.equal(caseIdOf(`cases/${env.newId}/case.md`), env.newId)
  assert.equal(caseIdOf({ case_id: env.newId }), env.newId)
  assert.equal(caseIdOf({ legacy_ref: 'p1/cases/old1.md' }), env.old1Id)
  assert.equal(caseIdOf('theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md'), null)
  assert.equal(caseIdOf(''), null)

  const legacy = listLegacyCases(env.lib)
  assert.deepEqual(legacy.cases.map((c) => c.case_id), [env.old1Id, env.old2Id])
  assert.equal(legacy.cases[0].source, 'legacy')
  assert.equal(legacy.cases[0].file, path.join(env.lib, 'packs/p1/cases/old1.md'))
  assert.equal(listLegacyCases(path.join(env.tmp, 'none')).cases.length, 0)

  // 案例文档：case 级 + 决定级 + 锚点级；推断问题键标 inferred
  const docs = collectCaseDocs({ libraryDir: env.lib, registry: env.casesRegistry, annotations: env.ann })
  const refs = docs.map((d) => [d.ref, d.granularity])
  assert.ok(refs.some(([r, g]) => r === `case:${env.old1Id}` && g === 'case'))
  assert.ok(refs.some(([r, g]) => r === `case:${env.old1Id}#d1` && g === 'decision'))
  assert.ok(refs.some(([r, g]) => r === `case:${env.old1Id}#a1` && g === 'anchor'))
  assert.ok(refs.some(([r, g]) => r === `case:${env.newId}#d1` && g === 'decision'))
  assert.ok(refs.some(([r, g]) => r === `case:${env.newId}#a2` && g === 'anchor'))
  assert.ok(refs.some(([r, g]) => r === `case:${env.extId}` && g === 'case'))
  const oldDecDoc = docs.find((d) => d.ref === `case:${env.old1Id}#d1`)
  assert.equal(oldDecDoc.question_key, 'demo.baseline')
  assert.equal(oldDecDoc.question_key_source, 'inferred')
  assert.match(oldDecDoc.body, /没有基线时任何改动/)
  assert.equal(oldDecDoc.question_keys[0].inferred, true)
  const newDecDoc = docs.find((d) => d.ref === `case:${env.newId}#d1`)
  assert.equal(newDecDoc.question_key, 'panel.current_state')
  assert.equal(newDecDoc.question_key_source, 'declared')
  const anchorDoc = docs.find((d) => d.ref === `case:${env.old1Id}#a1`)
  assert.equal(anchorDoc.inferred, true)
  assert.equal(anchorDoc.anchor_kind, 'spec')
  // 蓝图/放错目录的 Case 不进案例文档
  assert.equal(docs.some((d) => /bp-misplaced|misplaced|bp\.md/.test(String(d.ref || ''))), false)

  // 理论节点：digest 文件集 ∩ type 非空 ∉ {Case, Blueprint}
  const theory = collectTheoryDocs(env.lib)
  assert.deepEqual(theory.map((d) => d.rel), ['facts/a.md'])
  assert.match(theory[0].ref, /^theory:p1@sha256:[0-9a-f]{64}\/facts\/a\.md$/)
  assert.equal(theory[0].read, 'p1/facts/a.md')
  assert.equal(theory[0].title, '事实甲')
  assert.equal(theory[0].type, 'Fact')
  assert.equal(theory[0].pack, 'p1')
  assert.equal(theory.some((d) => d.type === 'Case'), false)
  assert.equal(theory.some((d) => d.type === 'Blueprint'), false)

  const ts = theorySummary(env.lib)
  assert.equal(ts.packs.length, 1)
  assert.equal(ts.packs[0].pack, 'p1')
  assert.equal(ts.packs[0].title, '演示包')
  assert.equal(ts.packs[0].nodes, 1)
  // digest 文件集：facts/a.md、facts/no-type.md、facts/misplaced.md（Case 误放但计入 digest）；cases/blueprints/assets 排除
  assert.equal(ts.packs[0].files, 3)
  assert.equal(ts.nodes, 1)
  assert.equal(ts.digest_ok, 1)
  assert.equal(ts.with_url, 0)
  assert.equal(has(ts.unreadable, 'E_CASE_INCOMPLETE'), false)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})
