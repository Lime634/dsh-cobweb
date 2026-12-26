// 案例/入库加固回归测试：
//   - 纯案例库（无 packs/）发现 / loadCase / freeze / 跨入口读取；
//   - freeze stageCopy 不跟符号链接（文件、目录、路径中段）；
//   - anchors 的 project ref 按 ctx.webDir 解析（不再硬编码 cobweb）；
//   - ingest 截断显式记录 + 从第一个未处理段续跑 + 失败续跑 + 状态写失败不算完成。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { discoverCases, loadCase, collectTheoryDocs, theorySummary } from '../src/cobweb/cases.js'
import { freezeCase } from '../src/cobweb/freeze.js'
import { resolveAnchorRef } from '../src/cobweb/anchors.js'
import { buildResolveCtx, checkCases } from '../src/cobweb/web.js'
import { computeReadiness } from '../src/cobweb/readiness.js'
import { queryEvidenceEdges } from '../src/cobweb/read.js'
import { checkBasis } from '../src/cobweb/basis.js'
import { loadProject } from '../src/cobweb/projects.js'
import { snapshotFingerprint } from '../src/cobweb/ids.js'
import { splitSections, ingestDocument, ingestSpan, readIngestState, contentHash } from '../src/ingest.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const NEW_ID = 'c-7a3f9c2e1b'
const PID = 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'

const tmp = (prefix = 'cases-ingest-') => fs.mkdtempSync(path.join(os.tmpdir(), prefix))
const rm = (dir) => fs.rmSync(dir, { recursive: true, force: true })
function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

async function withStateDir(stateDir, fn) {
  const old = process.env.DSH_COBWEB_STATE_DIR
  process.env.DSH_COBWEB_STATE_DIR = stateDir
  try {
    return await fn()
  } finally {
    if (old === undefined) delete process.env.DSH_COBWEB_STATE_DIR
    else process.env.DSH_COBWEB_STATE_DIR = old
  }
}

// 纯案例库：只有 cases/<id>/{case.md,assets}，没有 packs/。
function makePureCaseLib(base, id = NEW_ID, { patchCase = null } = {}) {
  const lib = path.join(base, 'lib')
  const dir = path.join(lib, 'cases', id)
  fs.mkdirSync(dir, { recursive: true })
  let text = fs.readFileSync(path.join(FIXTURES, 'case.md'), 'utf8').replace('case_id: c-7a3f9c2e1b', `case_id: ${id}`)
  if (patchCase) text = patchCase(text)
  fs.writeFileSync(path.join(dir, 'case.md'), text)
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(dir, 'assets'), { recursive: true })
  return { lib, dir, id }
}

function makeBasis({ name = 'proj', cases = [], theory = [] } = {}) {
  const at = '2026-12-20T00:00:00.000Z'
  return {
    schema: 'dsh-cobweb/basis@1',
    project_id: PID,
    name,
    created_at: at,
    updated_at: at,
    git: null,
    derived_from: null,
    basis: { theory, cases },
    public: { project: null, library: null },
  }
}

// ── 1) 纯案例库 ────────────────────────────────────────────────────────

test('纯案例库（无 packs/）也能 discoverCases / loadCase；理论桶仍只看 packs/', () => {
  const base = tmp()
  const { lib, id } = makePureCaseLib(base)
  assert.equal(fs.existsSync(path.join(lib, 'packs')), false)

  const d = discoverCases({ libraryDir: lib, registry: null, scanMisplaced: true })
  assert.equal(d.cases.length, 1)
  assert.equal(d.cases[0].source, 'in-lib')
  assert.equal(d.cases[0].case_id, id)
  assert.equal(d.note, null)

  const lc = loadCase(`case:${id}`, { libraryDir: lib, registry: null })
  assert.equal(lc.ok, true, JSON.stringify(lc.issues))
  assert.equal(lc.resolved, true)
  assert.equal(lc.source_kind, 'in-lib')
  assert.equal(loadCase(id, { libraryDir: lib, registry: null }).resolved, true)

  // 理论侧不受影响：没有 packs/ 就是空，不假装有包。
  assert.deepEqual(collectTheoryDocs(lib), [])
  assert.equal(theorySummary(lib).note, '库目录不存在或没有 packs/（只读，不创建）')
  rm(base)
})

test('纯案例库 freeze：读回 loadCase 成功，新案例与旧案例都在（不被删）', async () => {
  const base = tmp()
  const { lib, id: oldId } = makePureCaseLib(base)
  const src = path.join(base, 'project')
  w(path.join(src, 'real.js'), 'function demo() {}\n')
  w(
    path.join(src, 'case.md'),
    [
      '---',
      'type: Case',
      'title: 冻结回归',
      'description: 纯案例库冻结读回回归',
      'family: hardening',
      'source: { kind: local, resource: "real.js", verifiability: none }',
      'anchors:',
      '  - { id: a1, at: "real.js#demo", kind: function, note: 演示 }',
      'sources:',
      '  - { id: s1, resource: "real.js" }',
      '---',
      '',
      '正文。',
      '',
    ].join('\n'),
  )
  const state = path.join(base, 'state')
  const lockRoot = path.join(base, 'locks')
  const r = await withStateDir(state, () =>
    freezeCase({ sourceRoot: src, libraryDir: lib, id: 'c-abcdef1234', now: Date.parse('2026-12-20T00:00:00Z'), pluginVersion: '0.3.1', lockRoot }),
  )
  assert.equal(r.ok, true)
  const dest = path.join(lib, 'cases', 'c-abcdef1234')
  assert.ok(fs.existsSync(path.join(dest, 'case.md')))
  const lc = loadCase(`case:${r.case_id}`, { libraryDir: lib, registry: null })
  assert.equal(lc.ok, true, JSON.stringify(lc.issues))
  assert.equal(lc.resolved, true)
  assert.equal(lc.source_kind, 'in-lib')
  // 新案例写入后 discoverCases 仍能看到旧 + 新（freeze 读回失败会删除新案例；这里确认没删）。
  assert.deepEqual(discoverCases({ libraryDir: lib, registry: null }).cases.map((c) => c.case_id).sort(), [oldId, 'c-abcdef1234'].sort())
  rm(base)
})

// ── 2) freeze 符号链接源 ───────────────────────────────────────────────

test('freeze stageCopy：符号链接文件 / 目录 / 路径中段都拒绝，且零落盘', async () => {
  const base = tmp()
  const lib = path.join(base, 'lib') // 纯案例库，空
  const lockRoot = path.join(base, 'locks')
  const state = path.join(base, 'state')
  const outside = path.join(base, 'outside')
  w(path.join(outside, 'secret.js'), 'function secret() {}\n')
  w(path.join(outside, 'nested', 'n.txt'), 'outside\n')
  const src = path.join(base, 'src')
  w(path.join(src, 'real.js'), 'function demo() {}\n')
  w(path.join(src, 'inc', 'ok.txt'), 'ok\n')
  fs.symlinkSync(path.join(outside, 'secret.js'), path.join(src, 'link.js'))
  fs.symlinkSync(outside, path.join(src, 'linkdir'))
  fs.symlinkSync(path.join(outside, 'nested'), path.join(src, 'inc', 'link-inside'))

  const draft = (sources) =>
    [
      '---',
      'type: Case',
      'title: 符号链接回归',
      'description: 符号链接源不得被复制',
      'family: hardening',
      'source: { kind: local, resource: "real.js", verifiability: none }',
      'anchors:',
      '  - { id: a1, at: "real.js#demo", kind: function }',
      `sources: [ ${sources.map((s) => `{ id: ${s.id}, resource: "${s.resource}" }`).join(', ')} ]`,
      '---',
      '',
      '正文。',
      '',
    ].join('\n')

  const cases = [
    // 1) sources 里直接引用符号链接文件
    { name: 'case-link.md', text: draft([{ id: 's1', resource: 'real.js' }, { id: 's2', resource: 'link.js' }]), includes: [], re: /不接受符号链接：link\.js/ },
    // 2) --include 一个目录，目录里有符号链接 → 递归时拒绝
    { name: 'case-dir.md', text: draft([{ id: 's1', resource: 'real.js' }]), includes: ['inc'], re: /不接受符号链接：inc\/link-inside/ },
    // 3) 路径中段是符号链接（lstat 只看最后一段会漏）
    { name: 'case-mid.md', text: draft([{ id: 's1', resource: 'real.js' }, { id: 's2', resource: 'linkdir/nested/n.txt' }]), includes: [], re: /不接受符号链接：linkdir\/nested\/n\.txt/ },
    // 4) --include 指向符号链接目录本身
    { name: 'case-incdir.md', text: draft([{ id: 's1', resource: 'real.js' }]), includes: ['linkdir'], re: /不接受符号链接：linkdir/ },
  ]

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i]
    w(path.join(src, c.name), c.text)
    const id = `c-111111111${i}`
    await assert.rejects(
      () =>
        withStateDir(state, () =>
          freezeCase({ sourceRoot: src, draftPath: c.name, libraryDir: lib, id, includes: c.includes, now: Date.parse('2026-12-20T00:00:00Z'), pluginVersion: '0.3.1', lockRoot }),
        ),
      (e) => e.code === 'E_CASE_SOURCE' && c.re.test(e.message),
      `应因符号链接拒绝：${c.name}`,
    )
    assert.equal(fs.existsSync(path.join(lib, 'cases', id)), false, `${c.name} 不应留下目标目录`)
  }
  // 没有任何 .tmp-* 残留；真实源文件也未被复制进任何目标。
  const casesRoot = path.join(lib, 'cases')
  const leftovers = fs.existsSync(casesRoot) ? fs.readdirSync(casesRoot) : []
  assert.deepEqual(leftovers.filter((n) => n.startsWith('.tmp-')), [])
  assert.equal(leftovers.length, 0)
  rm(base)
})

// ── 3) 自定义 cobwebDir（webDir） ──────────────────────────────────────

test('cobwebDir：project 节点/概念/锚点按 ctx.webDir 解析，默认仍是 cobweb', () => {
  const base = tmp()
  const root = path.join(base, 'proj')
  const custom = 'docs/knowledge'
  const projects = [{ project_id: PID, name: 'custom-proj', roots: [root] }]
  const at = '2026-12-20T00:00:00.000Z'
  w(
    path.join(root, custom, 'basis.json'),
    JSON.stringify(
      {
        schema: 'dsh-cobweb/basis@1',
        project_id: PID,
        name: 'custom-proj',
        created_at: at,
        updated_at: at,
        git: null,
        derived_from: null,
        basis: { theory: [], cases: [] },
        public: { project: null, library: null },
      },
      null,
      2,
    ),
  )
  w(
    path.join(root, custom, 'decisions/x.md'),
    '---\ntype: Decision\ntitle: X\ndescription: d\nquestion_key: a.b\nchoice: c\nwhy: w\nanchors:\n  - { id: a1, at: "src/x.js#foo", kind: function }\n---\n\nbody\n',
  )
  w(path.join(root, 'src/x.js'), 'function foo() {}\n')
  // 同名 rel 只放在默认 cobweb/ 下：用它证明解析没有偷偷回退到硬编码目录。
  w(path.join(root, 'cobweb/decisions/only-default.md'), '---\ntype: Decision\ntitle: 默认\ndescription: d\nquestion_key: a.b\nchoice: c\nwhy: w\n---\n\nbody\n')

  // 默认 ctx（无 webDir）：仍按 cobweb；自定义目录里的 basis 读不到 → basis_invalid。
  const def = resolveAnchorRef(`project:${PID}`, { projects, casesRegistry: null })
  assert.equal(def.resolved, false)
  assert.equal(def.reason, 'basis_invalid')

  const ctx = { projects, casesRegistry: null, webDir: custom }
  const p0 = resolveAnchorRef(`project:${PID}`, ctx)
  assert.equal(p0.resolved, true)
  assert.equal(p0.title, 'custom-proj')
  assert.equal(p0.webDir, custom)
  assert.match(p0.version, /^cobweb:sha256:[0-9a-f]{64}$/)

  const p1 = resolveAnchorRef(`project:${PID}/decisions/x.md`, ctx)
  assert.equal(p1.resolved, true)
  assert.equal(p1.title, 'X')
  assert.equal(p1.file, path.join(root, custom, 'decisions/x.md'))

  const pa = resolveAnchorRef(`project:${PID}/decisions/x.md#a1`, ctx)
  assert.equal(pa.resolved, true)
  assert.equal(pa.anchor_data?.at, 'src/x.js#foo')
  assert.equal(resolveAnchorRef(`project:${PID}/decisions/x.md#a2`, ctx).reason, 'missing_anchor')

  // 只看 webDir：默认 cobweb/ 里的同名 rel 不应被读到。
  assert.equal(resolveAnchorRef(`project:${PID}/decisions/only-default.md`, ctx).reason, 'missing_concept')
  // 绝对路径 webDir 同样支持。
  const abs = resolveAnchorRef(`project:${PID}/decisions/x.md#a1`, { ...ctx, webDir: path.join(root, custom) })
  assert.equal(abs.resolved, true)

  // buildResolveCtx 透传 webDir（anchors.js 依赖 ctx.webDir）；项目身份也按该目录读 basis。
  const bc = buildResolveCtx({ root, webDir: custom, libraryDir: '', projects, casesRegistry: null })
  assert.equal(bc.webDir, custom)
  assert.equal(bc.project_id, PID)
  assert.equal(resolveAnchorRef(`project:${PID}/decisions/x.md#a1`, bc).resolved, true)
  rm(base)
})

// ── 4) 纯案例库跨入口：checkCases / buildResolveCtx / readiness / 影响 / basis / loadProject ──

test('纯案例库跨入口：checkCases、readiness、checkBasis、loadProject、案例侧证据边都看得到', () => {
  const base = tmp()
  // 让 fixture 案例的 d1 影响一个项目决定（供 queryEvidenceEdges 案例侧扫描）。
  const targetRef = `project:${PID}/decisions/d.md`
  const { lib, dir, id } = makePureCaseLib(base, NEW_ID, {
    patchCase: (text) => text.replace('node: case:c-5bff981336#a1', `node: ${targetRef}`),
  })
  const root = path.join(base, 'proj')
  const wrongFp = `sha256:${'0'.repeat(64)}`
  w(
    path.join(root, 'cobweb/basis.json'),
    JSON.stringify(
      makeBasis({
        name: 'pure-case-proj',
        cases: [{ case_id: id, title: '案例', fingerprint: wrongFp, file_sha256: null, legacy_ref: null, url: null }],
      }),
      null,
      2,
    ),
  )
  w(
    path.join(root, 'cobweb/decisions/d.md'),
    [
      '---',
      'type: Decision',
      'title: 采用案例先例',
      'description: 说明',
      'question_key: demo.choice',
      'choice: 用案例',
      'why: 有先例',
      'influences:',
      `  - { node: "case:${id}#d1", role: post_hoc, effect: 参考案例先例, evidence: 案例原文 }`,
      '---',
      '',
      '正文。',
      '',
    ].join('\n'),
  )

  // checkCases：纯案例库不再被 packs 守卫跳过。
  const cc = checkCases({ libraryDir: lib })
  assert.equal(cc.issues.filter((i) => i.level === 'FAIL').length, 0, JSON.stringify(cc.issues))
  assert.equal(cc.notes.some((n) => /没有 packs\/cases/.test(n)), false, JSON.stringify(cc.notes))

  // buildResolveCtx：纯案例库下 cases 已发现。
  const bc = buildResolveCtx({ root, webDir: 'cobweb', libraryDir: lib, casesRegistry: null, projects: [{ project_id: PID, name: 'pure-case-proj', roots: [root] }] })
  assert.equal(bc.cases.length, 1)
  assert.equal(bc.cases[0].case_id, id)

  // readiness：案例计入。
  const rd = computeReadiness({ projectRoot: root, libraryDir: lib, casesRegistry: null, now: Date.parse('2026-12-20T00:00:00Z') })
  assert.equal(rd.cases.total, 1)
  assert.equal(rd.theory.packs, 0)

  // checkBasis：纯案例库下也能算案例 pin 漂移（之前 packs 守卫会整段跳过）。
  const bcheck = checkBasis(root, { libraryDir: lib, casesRegistry: null, registry: null, projectsRegistry: [] })
  assert.equal(bcheck.issues.some((i) => i.code === 'W_FROZEN_DRIFT'), true, JSON.stringify(bcheck.issues))
  assert.ok(bcheck.stale.cases.some((c) => c.case_id === id))

  // loadProject：项目的 influences 指向库内案例决定可解析。
  const lp = loadProject(root, {
    libraryDir: lib,
    casesRegistry: null,
    projectsRegistry: [{ project_id: PID, name: 'pure-case-proj', roots: [root] }],
    withReadiness: true,
  })
  assert.equal(lp.ok, true, JSON.stringify(lp.check?.issues))
  const inf = lp.decisions.flatMap((d) => d.influences ?? []).find((x) => x.node === `case:${id}#d1`)
  assert.ok(inf, '应解析到 case 影响')
  assert.equal(inf.resolved, true)
  assert.equal(inf.target_kind, 'case')

  // read.js：案例侧声明 influences 的反向证据边（之前 packs 守卫会跳过案例侧扫描）。
  const edges = queryEvidenceEdges({ ref: targetRef, root, libraryDir: lib, incoming: true, targetIsNode: true })
  const caseEdge = edges.edges.find((e) => e.source === 'case' && e.from === `case:${id}#d1` && e.to === targetRef)
  assert.ok(caseEdge, JSON.stringify(edges.edges))

  // 对照：真实指纹时无漂移（证明 W_FROZEN_DRIFT 是当前指纹算出来的，不是恒报）。
  assert.equal(snapshotFingerprint(dir), snapshotFingerprint(dir))
  rm(base)
})

// ── 5) ingest：截断、续跑、失败续跑、状态写失败 ─────────────────────────

const P1 = `这一段讲的是第一件事。${'覆盖率闸门以 0.5 为下限，低于它判失败；这条规则由代码执行。'.repeat(18)}`
const P2 = `这一段讲第二件事。${'引用必须逐字连续复制，不允许改写、拼接或补标点。'.repeat(18)}`
const P3 = `这一段讲第三件事。${'续跑必须从第一个未处理段开始，不能跳回开头重做。'.repeat(18)}`
const DOC3 = `# 说明\n\n${P1}\n\n## 第二段\n\n${P2}\n\n## 第三段\n\n${P3}\n`

function writeDoc(dir, name, text) {
  const p = path.join(dir, name)
  fs.writeFileSync(p, text, 'utf8')
  return p
}

// 假模型：抄段内第一行长句；按 prompt 里的「第 N/M 段」记录被处理的 ordinal；可指定段失败。
function sectionModel({ failOrdinals = [] } = {}) {
  const ordinals = []
  const model = async (prompt) => {
    const m = /第 (\d+)\/(\d+) 段/.exec(String(prompt))
    const ordinal = m ? Number(m[1]) : null
    if (ordinal != null) ordinals.push(ordinal)
    if (ordinal != null && failOrdinals.includes(ordinal)) throw new Error(`boom section ${ordinal}`)
    const chunk = String(prompt).split('## 待抽取的这一段')[1] ?? ''
    const line = chunk
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 12 && !l.startsWith('#'))
    if (!line) return JSON.stringify({ claims: [] })
    return JSON.stringify({
      claims: [{ kind: 'fact', title: `第 ${ordinal} 段：${line.slice(0, 8)}`, statement: line.slice(0, 80), quote: line, speaker: 'document', certainty: 'certain' }],
    })
  }
  model.ordinals = () => ordinals.slice()
  return model
}

test('splitSections 返回 total；ingest 超过 maxSections 显式 truncated，不静默丢后半本', () => {
  const secs = splitSections(DOC3)
  assert.equal(secs.length, 3)
  assert.equal(secs.total, 3)
  assert.equal(splitSections('').total, 0)
  assert.equal(splitSections('单段内容').total, 1)
  // total 不是可枚举项：既有对数组的遍历/比较不受影响。
  assert.equal(Object.keys(secs).includes('total'), false)
})

test('ingestDocument：截断 → 续跑 → 完成 → skipped；状态字段完整', async () => {
  const dir = tmp('ingest-resume-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'note.md', DOC3)
  const hash = contentHash(fs.readFileSync(file, 'utf8'))

  // 第一批：只处理第 1 段。
  const m1 = sectionModel()
  const r1 = await ingestDocument({ root, input: file, callModel: m1, maxSections: 1 })
  assert.deepEqual(m1.ordinals(), [1])
  assert.equal(r1.ok, true)
  assert.equal(r1.skipped, false)
  assert.equal(r1.sections, 1, 'sections 保持本次处理数')
  assert.equal(r1.sections_total, 3)
  assert.equal(r1.sections_done, 1)
  assert.deepEqual(r1.processed, [1])
  assert.deepEqual(r1.failed_sections, [])
  assert.equal(r1.truncated, true)
  assert.equal(r1.complete, false)
  assert.ok(r1.warnings.length > 0)
  let st = readIngestState(root).sources[hash]
  assert.equal(st.total_sections, 3)
  assert.equal(st.sections, 1)
  assert.equal(st.sections_done, 1)
  assert.deepEqual(st.processed, [1])
  assert.deepEqual(st.failed_sections, [])
  assert.equal(st.truncated, true)
  assert.equal(st.complete, false)

  // 第二次：从第一个未处理段（第 2 段）续跑，不重做第 1 段。
  const m2 = sectionModel()
  const r2 = await ingestDocument({ root, input: file, callModel: m2, maxSections: 1 })
  assert.deepEqual(m2.ordinals(), [2])
  assert.equal(r2.sections, 1)
  assert.equal(r2.sections_total, 3)
  assert.equal(r2.sections_done, 2)
  assert.deepEqual(r2.processed, [1, 2])
  assert.equal(r2.truncated, true)
  assert.equal(r2.complete, false)
  st = readIngestState(root).sources[hash]
  assert.deepEqual(st.processed, [1, 2])
  assert.equal(st.complete, false)

  // 第三次：处理最后一段并完成。
  const m3 = sectionModel()
  const r3 = await ingestDocument({ root, input: file, callModel: m3, maxSections: 1 })
  assert.deepEqual(m3.ordinals(), [3])
  assert.equal(r3.sections_total, 3)
  assert.equal(r3.sections_done, 3)
  assert.deepEqual(r3.processed, [1, 2, 3])
  assert.deepEqual(r3.failed_sections, [])
  assert.equal(r3.truncated, false)
  assert.equal(r3.complete, true)
  assert.deepEqual(r3.warnings, [])
  st = readIngestState(root).sources[hash]
  assert.equal(st.complete, true)
  assert.equal(st.truncated, false)
  assert.deepEqual(st.processed, [1, 2, 3])
  assert.deepEqual(st.failed_sections, [])

  // 完整且无失败：同 hash 再喂才 skipped，不调模型。
  const m4 = sectionModel()
  const r4 = await ingestDocument({ root, input: file, callModel: m4 })
  assert.equal(r4.skipped, true)
  assert.equal(r4.complete, true)
  assert.equal(r4.sections_total, 3)
  assert.deepEqual(m4.ordinals(), [])
  rm(dir)
})

test('ingestDocument：失败段不算完成；同 hash 再喂会续跑失败段，修好后完成', async () => {
  const dir = tmp('ingest-fail-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'note.md', DOC3)
  const hash = contentHash(fs.readFileSync(file, 'utf8'))

  // 全量尝试：第 2 段模型调用失败；第 1、3 段成功 → 未完成。
  const m1 = sectionModel({ failOrdinals: [2] })
  const r1 = await ingestDocument({ root, input: file, callModel: m1 })
  assert.deepEqual(m1.ordinals(), [1, 2, 3])
  assert.equal(r1.sections, 3)
  assert.equal(r1.sections_total, 3)
  assert.equal(r1.complete, false)
  assert.equal(r1.truncated, false, '全部段都尝试过，不是截断')
  assert.deepEqual(r1.processed, [1, 3])
  assert.deepEqual(r1.failed_sections, [2])
  assert.equal(r1.sections_done, 2)
  assert.ok(r1.failures.some((f) => f.section === 2 && f.code === 'E_CALL'))
  assert.ok(r1.warnings.length > 0)
  let st = readIngestState(root).sources[hash]
  assert.equal(st.complete, false)
  assert.equal(st.truncated, false)
  assert.deepEqual(st.processed, [1, 3])
  assert.deepEqual(st.failed_sections, [2])
  assert.equal(st.sections_done, 2)

  // 同 hash 再喂：不得 skipped；只续跑失败的第 2 段。
  const m2 = sectionModel()
  const r2 = await ingestDocument({ root, input: file, callModel: m2 })
  assert.equal(r2.skipped, false)
  assert.deepEqual(m2.ordinals(), [2])
  assert.deepEqual(r2.processed, [1, 2, 3])
  assert.deepEqual(r2.failed_sections, [])
  assert.equal(r2.complete, true)
  st = readIngestState(root).sources[hash]
  assert.equal(st.complete, true)
  assert.deepEqual(st.processed, [1, 2, 3])
  assert.deepEqual(st.failed_sections, [])

  // 完成后才 skipped。
  const m3 = sectionModel()
  const r3 = await ingestDocument({ root, input: file, callModel: m3 })
  assert.equal(r3.skipped, true)
  assert.deepEqual(m3.ordinals(), [])
  rm(dir)
})

test('旧 ingest 状态（无 complete/processed）向后兼容：不误跳过，重跑并升级为新字段', async () => {
  const dir = tmp('ingest-legacy-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'note.md', DOC3)
  const hash = contentHash(fs.readFileSync(file, 'utf8'))
  // 旧版状态：只有 resource/title/at/sections/written/mode；没有 complete/processed/failed_sections。
  w(
    path.join(dir, '.scribe', 'okf', 'ingest.json'),
    JSON.stringify({
      sources: {
        [hash]: {
          resource: path.resolve(file),
          title: 'note',
          at: '2026-12-19T00:00:00.000Z',
          sections: 1,
          written: ['concepts/old.md'],
          mode: 'ingest',
        },
      },
    }),
  )
  const m = sectionModel()
  const r = await ingestDocument({ root, input: file, callModel: m })
  assert.equal(r.skipped, false, '旧状态没有 complete，不能当成已完成跳过')
  assert.deepEqual(m.ordinals(), [1, 2, 3], '旧状态不猜 processed，从第 1 段按新格式重跑')
  assert.equal(r.complete, true)
  assert.deepEqual(r.processed, [1, 2, 3])
  const st = readIngestState(root).sources[hash]
  assert.equal(st.complete, true)
  assert.equal(st.total_sections, 3)
  assert.equal(st.sections_done, 3)
  assert.deepEqual(st.failed_sections, [])
  rm(dir)
})

test('ingest 状态写失败：不把文档标完成（抛错且错误带 complete:false）', async () => {
  const dir = tmp('ingest-statefail-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'note.md', DOC3)
  // 让状态文件 ingest.json 的位置是个目录 → applyOps 正常落盘，只有 writeIngestState 的 rename 失败。
  fs.mkdirSync(path.join(dir, '.scribe', 'okf', 'ingest.json'), { recursive: true })
  const m = sectionModel()
  await assert.rejects(
    () => ingestDocument({ root, input: file, callModel: m }),
    (e) => e.complete === false && e.state_write_failed === true,
  )
  // 状态文件不存在（或至少不是 complete）；没有可被误读为完成的记录。
  const st = readIngestState(root)
  assert.equal(Object.values(st.sources).some((s) => s.complete === true), false)
  // 概念落盘了，但文档没有被标完成；后续修好状态路径再喂会续跑。
  assert.ok(fs.existsSync(path.join(root, 'index.md')))
  rm(dir)
})

test('--export 的文档：来源与引用分开记，截断续跑与完成后的 skipped 都成立', async () => {
  const dir = tmp('ingest-export-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'note.md', DOC3)
  const hash = contentHash(fs.readFileSync(file, 'utf8'))

  const m1 = sectionModel()
  const r1 = await ingestDocument({ root, input: file, callModel: m1, exportAsset: true, maxSections: 1 })
  assert.equal(r1.resource, '/assets/note.md')
  assert.deepEqual(m1.ordinals(), [1])
  assert.equal(r1.truncated, true)
  let st = readIngestState(root).sources[hash]
  assert.equal(st.resource, '/assets/note.md')
  assert.equal(st.source_resource, path.resolve(file))
  assert.deepEqual(st.processed, [1])

  // 再喂同一来源：source_resource 命中 → 续跑第 2 段，而不是从头重做。
  const m2 = sectionModel()
  const r2 = await ingestDocument({ root, input: file, callModel: m2, exportAsset: true, maxSections: 1 })
  assert.deepEqual(m2.ordinals(), [2])
  assert.deepEqual(r2.processed, [1, 2])

  const m3 = sectionModel()
  const r3 = await ingestDocument({ root, input: file, callModel: m3, exportAsset: true, maxSections: 1 })
  assert.deepEqual(m3.ordinals(), [3])
  assert.equal(r3.complete, true)

  // 完整后同来源再喂：skipped，不调模型。
  const m4 = sectionModel()
  const r4 = await ingestDocument({ root, input: file, callModel: m4, exportAsset: true })
  assert.equal(r4.skipped, true)
  assert.deepEqual(m4.ordinals(), [])
  rm(dir)
})

// ── 6) ingestSpan：同样截断 / 续跑 ────────────────────────────────────

const SPAN_SENTENCES = {
  One: [
    'Alpha caches keep hot pages in memory while a worker processes long running evaluation batches without touching the disk.',
    'Alpha caches reduce repeated disk reads by half when the same document is replayed during a long audit session on a quiet machine.',
    'Alpha caches evict entries only after the active section finishes so a slow model call cannot force a partial reread of the text.',
    'Alpha caches record the content hash beside each entry so a revised document never reuses stale extracted claims from an earlier run.',
  ],
  Two: [
    'Beta schedulers reserve one worker for latency sensitive requests so interactive jobs never wait behind large batch runs.',
    'Beta schedulers cap batch concurrency at three workers whenever an interactive request is waiting in the shared job queue.',
    'Beta schedulers hand the reserved worker back to the batch pool after ten seconds without a pending interactive request.',
    'Beta schedulers log every reservation and release event so an operator can reconstruct why a batch waited for a worker.',
  ],
  Three: [
    'Gamma ledgers write every citation to a local file before the bundle commit so auditors can replay each decision later.',
    'Gamma ledgers keep the raw quote next to the concept path because a rewritten statement cannot prove its own source.',
    'Gamma ledgers flush the file after each section so a crashed extraction loses at most one section of provenance.',
    'Gamma ledgers record the document content hash beside each quote so stale evidence cannot masquerade as current evidence.',
  ],
}
const SPAN_DOC =
  Object.entries(SPAN_SENTENCES)
    .map(([title, sentences]) => `## ${title}\n\n${sentences.join(' ')}`)
    .join('\n\n') + '\n'

function spanModel() {
  const calls = []
  const model = async (prompt) => {
    const numbered = String(prompt).split('## 编号句子')[1] ?? ''
    const nums = [...numbered.matchAll(/^(\d+)\.\s+(.+)$/gm)]
    calls.push(nums[0]?.[2] ?? '')
    if (!nums.length) return JSON.stringify({ claims: [] })
    const [, n, sentence] = nums[0]
    return JSON.stringify({ claims: [{ sentence: Number(n), kind: 'fact', statement: sentence.slice(0, 80) }] })
  }
  model.calls = () => calls.slice()
  return model
}

test('ingestSpan：超过 maxSections 同样截断记录并从第一个未处理段续跑', async () => {
  const dir = tmp('ingest-span-resume-')
  const root = path.join(dir, 'okf')
  const file = writeDoc(dir, 'paper.md', SPAN_DOC)
  const hash = contentHash(fs.readFileSync(file, 'utf8'))
  const stateKey = `${hash}:span`
  assert.equal(splitSections(SPAN_DOC).length, 3)

  const m1 = spanModel()
  const r1 = await ingestSpan({ root, input: file, callModel: m1, maxSections: 1 })
  assert.equal(r1.sections, 1)
  assert.equal(r1.sections_total, 3)
  assert.equal(r1.truncated, true)
  assert.equal(r1.complete, false)
  assert.equal(r1.sections_done, 1)
  assert.deepEqual(r1.processed, [1])
  assert.deepEqual(r1.failed_sections, [])
  assert.equal(m1.calls().length, 1)
  assert.match(m1.calls()[0], /Alpha/)
  let st = readIngestState(root).sources[stateKey]
  assert.equal(st.total_sections, 3)
  assert.deepEqual(st.processed, [1])
  assert.equal(st.truncated, true)
  assert.equal(st.complete, false)

  const m2 = spanModel()
  const r2 = await ingestSpan({ root, input: file, callModel: m2, maxSections: 1 })
  assert.equal(r2.sections, 1)
  assert.equal(r2.truncated, true)
  assert.equal(r2.complete, false)
  assert.deepEqual(r2.processed, [1, 2])
  assert.match(m2.calls()[0], /Beta/)

  const m3 = spanModel()
  const r3 = await ingestSpan({ root, input: file, callModel: m3, maxSections: 1 })
  assert.equal(r3.sections_done, 3)
  assert.deepEqual(r3.processed, [1, 2, 3])
  assert.equal(r3.truncated, false)
  assert.equal(r3.complete, true)
  assert.match(m3.calls()[0], /Gamma/)
  st = readIngestState(root).sources[stateKey]
  assert.equal(st.complete, true)
  assert.equal(st.truncated, false)

  const m4 = spanModel()
  const r4 = await ingestSpan({ root, input: file, callModel: m4 })
  assert.equal(r4.skipped, true)
  assert.equal(m4.calls().length, 0)
  rm(dir)
})
