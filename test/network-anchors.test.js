import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  validateAnchors,
  validateAnchorRef,
  resolveAnchorRef,
  inspectAnchor,
  inspectAt,
  parseImplementsTarget,
  ANCHOR_KINDS,
} from '../src/cobweb/anchors.js'
import crypto from 'node:crypto'
import { packDigest, buildTheoryId, legacyCaseId } from '../src/cobweb/ids.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')

// 一个小环境：tmp/proj（项目根）+ tmp/lib（知识库根）。
function buildCaseEnv() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'net-anchors-'))
  const root = path.join(tmp, 'proj')
  const lib = path.join(tmp, 'lib')
  fs.mkdirSync(path.join(root, 'cobweb'), { recursive: true })
  fs.mkdirSync(path.join(lib, 'packs'), { recursive: true })
  return { tmp, root, lib }
}

const codes = (issues) => issues.map((i) => i.code)
const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))

test('parseImplementsTarget：四种合法目标与拒绝项', () => {
  const digest = `sha256:${'a'.repeat(64)}`
  assert.equal(parseImplementsTarget('case:c-5bff981336#a1').form, 'case_anchor')
  assert.equal(parseImplementsTarget('case:c-5bff981336#d1').form, 'case_decision')
  assert.equal(parseImplementsTarget('project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/x.md#a1').form, 'project_anchor')
  assert.equal(parseImplementsTarget(`theory:ui-design@${digest}/constraints/x.md`).form, 'theory')
  for (const bad of [
    'case:c-5bff981336',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c#a1',
    'project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c/decisions/x.md',
    'case:c-5bff981336#d1#a1',
    `theory:ui-design@${digest}/x.md#a1`,
    'https://example.com/x',
    'ui-design/constraints/x.md',
    'artifact:x#a1',
    'decision:d1#a1',
  ]) {
    const r = parseImplementsTarget(bad)
    assert.equal(r.ok, false, `应拒绝：${bad}`)
    assert.equal(r.code, 'E_NODE_ID')
  }
})

test('inspectAt：行界/标题/符号/URL/越界/符号链接', () => {
  const env = buildCaseEnv()
  const panel = path.join(env.root, 'src/panel.js')
  fs.mkdirSync(path.dirname(panel), { recursive: true })
  fs.writeFileSync(panel, 'function currentState(id) {\n  return id\n}\nconst current = 1\n')
  const spec = path.join(env.root, 'docs/spec.md')
  fs.mkdirSync(path.dirname(spec), { recursive: true })
  fs.writeFileSync(spec, '# 总览\n\n## 当前态\n\n当前态用一个布尔。\n\n## 其它\n\n无关。\n')

  // 行界：文件 4 行（末尾换行不产生空段）；1-based 闭区间
  const r1 = inspectAt('src/panel.js#L2-L3', env.root)
  assert.equal(r1.ok, true)
  assert.equal(r1.line.from, 2)
  assert.equal(r1.line.to, 3)
  assert.equal(r1.rangeText, '  return id\n}')
  assert.equal(r1.fragmentFound, true)
  assert.equal(has(r1.issues, 'E_ANCHOR_RANGE'), false)

  // 越界 → E_ANCHOR_RANGE；L0 / L3-L2 / L2-3 / L 均范围错
  for (const at of ['src/panel.js#L5', 'src/panel.js#L0', 'src/panel.js#L3-L2', 'src/panel.js#L2-3', 'src/panel.js#L1-L9']) {
    const r = inspectAt(at, env.root)
    assert.equal(r.ok, false, at)
    assert.equal(has(r.issues, 'E_ANCHOR_RANGE', 'FAIL'), true, at)
    assert.equal(r.fragmentKind, 'range', at)
  }

  // 代码符号：词边界命中 / 未命中只 WARN（不 FAIL）
  const sym = inspectAt('src/panel.js#currentState', env.root)
  assert.equal(sym.fragmentFound, true)
  assert.equal(sym.line.from, 1)
  assert.equal(sym.issues.length, 0)
  // 长文件里的符号：line 仍是命中行，rangeText 是命中行附近的窗口（不是文件头）
  const long = path.join(env.root, 'src/long.js')
  const longLines = Array.from({ length: 80 }, (_, i) => `// filler ${i + 1}`)
  longLines[51] = 'export function targetFn() {'
  fs.writeFileSync(long, longLines.join('\n') + '\n')
  const longSym = inspectAt('src/long.js#targetFn', env.root)
  assert.equal(longSym.fragmentFound, true)
  assert.deepEqual(longSym.line, { from: 52, to: 52 })
  assert.deepEqual(longSym.rangeLine, { from: 46, to: 76 })
  assert.match(longSym.rangeText, /export function targetFn/)
  assert.doesNotMatch(longSym.rangeText, /filler 1\n/)
  const symMiss = inspectAt('src/panel.js#missingSym', env.root)
  assert.equal(symMiss.ok, true)
  assert.equal(symMiss.fragmentFound, false)
  assert.equal(has(symMiss.issues, 'W_ANCHOR_FRAGMENT_NOT_FOUND', 'WARN'), true)
  assert.equal(has(symMiss.issues, 'E_ANCHOR_TARGET'), false)

  // .md 标题：精确命中返回章节区段；找不到 → 去空白字面查；都没有只 WARN
  const h = inspectAt('docs/spec.md#当前态', env.root)
  assert.equal(h.headingFound, true)
  assert.deepEqual(h.line, { from: 3, to: 6 }) // 到下一个同级标题（第 7 行）之前
  assert.match(h.rangeText, /当前态用一个布尔/)
  assert.doesNotMatch(h.rangeText, /无关/)
  // 章节标题在正文里的字面命中：不报错（去空白后字面查）
  const lit = inspectAt('docs/spec.md#一个布尔', env.root)
  assert.equal(lit.ok, true)
  assert.equal(lit.fragmentFound, true)
  const miss = inspectAt('docs/spec.md#不存在标题', env.root)
  assert.equal(miss.ok, true)
  assert.equal(miss.fragmentFound, false)
  assert.equal(has(miss.issues, 'W_ANCHOR_FRAGMENT_NOT_FOUND', 'WARN'), true)
  assert.equal(miss.rangeText, fs.readFileSync(spec, 'utf8'))

  // 目标不存在 / 绝对路径 / .. 越界 / 符号链接 → E_ANCHOR_TARGET
  fs.symlinkSync(panel, path.join(env.root, 'link.js'))
  for (const at of ['src/nope.js#L1', '/etc/passwd#L1', '../outside.md#L1', 'src/../src/panel.js#L1', 'link.js#L1']) {
    const r = inspectAt(at, env.root)
    assert.equal(r.ok, false, at)
    assert.equal(has(r.issues, 'E_ANCHOR_TARGET', 'FAIL'), true, at)
    assert.equal(r.targetFound, false, at)
  }

  // URL：默认不允许；allowUrl 只存不抓
  const u1 = inspectAt('https://example.com/x#L1', env.root)
  assert.equal(u1.ok, false)
  assert.equal(has(u1.issues, 'E_ANCHOR_TARGET', 'FAIL'), true)
  const u2 = inspectAt('https://example.com/x#L1', env.root, { allowUrl: true })
  assert.equal(u2.ok, true)
  assert.equal(u2.isUrl, true)
  assert.equal(u2.targetFound, true)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('validateAnchors：位置/kind/必填 fragment/implements/返回 issue 数组', () => {
  const env = buildCaseEnv()
  fs.mkdirSync(path.join(env.root, 'src'), { recursive: true })
  fs.writeFileSync(path.join(env.root, 'src/panel.js'), 'function currentState(id) {\n  return id\n}\n')
  const ok = validateAnchors(
    [
      { id: 'a1', at: 'src/panel.js#currentState', kind: 'function', note: '当前态' },
      { id: 'a2', at: 'src/panel.js#L1-L2', kind: 'snippet' },
      { id: 'a3', at: 'src/panel.js', kind: 'spec', note: '整文件可省 fragment' },
      { id: 'a4', at: 'src/panel.js#currentState', kind: 'method', implements: 'case:c-5bff981336#a1' },
    ],
    env.root,
  )
  assert.deepEqual(ok, [])
  assert.equal(has(validateAnchors([], env.root), 'E_ANCHOR_SHAPE'), false)
  assert.equal(has(validateAnchors(null, env.root), 'E_ANCHOR_SHAPE', 'FAIL'), true)

  const bad = validateAnchors(
    [
      { id: 'a2', at: 'src/panel.js#L1', kind: 'snippet' }, // id 不连续
      'not-an-object',
      { id: 'a3', at: 'src/panel.js#L1', kind: 'nope' },
      { id: 'a4', at: 'src/panel.js', kind: 'snippet' }, // 必须带 fragment
      { id: 'a5', at: 'src/panel.js#L1', kind: 'snippet', note: '两行\nnote' },
      { id: 'a6', at: 'src/missing.js#L1', kind: 'snippet' },
      { id: 'a7', at: 'src/panel.js#L99', kind: 'snippet' },
      { id: 'a8', at: 'src/panel.js#L1', kind: 'snippet', implements: 'case:c-5bff981336' },
      { id: 'a9', at: 'src/panel.js#L1', kind: 'snippet', implements: 'artifact:x' },
    ],
    env.root,
  )
  // 每个问题独立成条
  assert.equal(has(bad, 'E_ANCHOR_SHAPE', 'FAIL'), true)
  assert.equal(has(bad, 'E_ANCHOR_KIND', 'FAIL'), true)
  assert.equal(has(bad, 'E_ANCHOR_TARGET', 'FAIL'), true)
  assert.equal(has(bad, 'E_ANCHOR_RANGE', 'FAIL'), true)
  assert.ok(bad.filter((i) => i.code === 'E_NODE_ID').length >= 2)
  const a5 = bad.find((i) => i.code === 'E_ANCHOR_SHAPE' && /note/.test(i.message))
  assert.ok(a5)

  // 符号找不到只 WARN，不算 FAIL
  const warnOnly = validateAnchors([{ id: 'a1', at: 'src/panel.js#doesNotExist', kind: 'function' }], env.root)
  assert.equal(warnOnly.every((i) => i.level === 'WARN'), true)
  assert.equal(has(warnOnly, 'W_ANCHOR_FRAGMENT_NOT_FOUND', 'WARN'), true)

  // URL 锚点：项目概念默认不允许；allowUrl 放行
  assert.equal(has(validateAnchors([{ id: 'a1', at: 'https://example.com/x', kind: 'spec' }], env.root), 'E_ANCHOR_TARGET', 'FAIL'), true)
  assert.deepEqual(validateAnchors([{ id: 'a1', at: 'https://example.com/x', kind: 'spec' }], env.root, { allowUrl: true }), [])

  // 案例锚点上的 implements：W_FIELD_NOT_APPLICABLE 并忽略（不报 E_NODE_ID）
  const caseImpl = validateAnchors(
    [{ id: 'a1', at: 'src/panel.js#L1', kind: 'snippet', implements: 'artifact:x' }],
    env.root,
    { allowImplements: false },
  )
  assert.equal(has(caseImpl, 'W_FIELD_NOT_APPLICABLE', 'WARN'), true)
  assert.equal(has(caseImpl, 'E_NODE_ID'), false)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('validateAnchors：implements 目标解析（strict 已知缺失 E_IMPLEMENTS_TARGET；未知 W；旧 digest W）', () => {
  const env = buildCaseEnv()
  const lib = env.lib
  fs.mkdirSync(path.join(lib, 'packs/demo/facts'), { recursive: true })
  fs.writeFileSync(path.join(lib, 'packs/demo/index.md'), '---\ntitle: Demo\ndescription: d\n---\n')
  fs.writeFileSync(path.join(lib, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: A\ndescription: d\n---\n')
  fs.mkdirSync(path.join(env.root, 'src'), { recursive: true })
  fs.writeFileSync(path.join(env.root, 'src/x.js'), 'function foo() {}\n')
  const digest = packDigest(path.join(lib, 'packs/demo'))
  const oldDigest = `sha256:${'0'.repeat(64)}`
  const a = (implementsValue) => [{ id: 'a1', at: 'src/x.js#foo', kind: 'function', implements: implementsValue }]
  const ctx = { libraryDir: lib, casesRegistry: null }

  // 同版存在 → 无 issue
  assert.deepEqual(
    validateAnchors(a(buildTheoryId({ pack: 'demo', digest, rel: 'facts/a.md' })), env.root, { ctx, strict: true }),
    [],
  )
  // 同版缺 rel → strict E_IMPLEMENTS_TARGET / 检查 W
  const missingRel = buildTheoryId({ pack: 'demo', digest, rel: 'facts/missing.md' })
  assert.equal(has(validateAnchors(a(missingRel), env.root, { ctx, strict: true }), 'E_IMPLEMENTS_TARGET', 'FAIL'), true)
  assert.equal(has(validateAnchors(a(missingRel), env.root, { ctx, strict: false }), 'W_IMPLEMENTS_UNRESOLVED', 'WARN'), true)
  // 异 digest → 允许 + W_THEORY_VERSION_STALE
  const old = buildTheoryId({ pack: 'demo', digest: oldDigest, rel: 'facts/a.md' })
  const oldIssues = validateAnchors(a(old), env.root, { ctx, strict: true })
  assert.equal(has(oldIssues, 'W_THEORY_VERSION_STALE', 'WARN'), true)
  assert.equal(has(oldIssues, 'E_IMPLEMENTS_TARGET'), false)
  // 包未安装 → W_IMPLEMENTS_UNRESOLVED
  const gone = buildTheoryId({ pack: 'ghost', digest, rel: 'x.md' })
  assert.equal(has(validateAnchors(a(gone), env.root, { ctx, strict: true }), 'W_IMPLEMENTS_UNRESOLVED', 'WARN'), true)

  // 案例目标：已知缺锚点 → strict E_IMPLEMENTS_TARGET；锚点在 sidecar 里 → 解析成功
  const ghId = legacyCaseId('agent-workflow', 'cases/案例-GitHub-Copilot-Runtime-Rust-重写.md')
  const sidecar = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'annotations.json'), 'utf8'))
  fs.mkdirSync(path.join(lib, 'cases'), { recursive: true })
  fs.cpSync(path.join(FIXTURES, 'annotations.json'), path.join(lib, 'cases/annotations.json'))
  // 复制 annotations 里用到的两份旧案例（内容原样，引用校验才过）
  for (const rel of ['ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md', 'agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md']) {
    const src = path.join('/home/lime/okf-lib/packs', rel)
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(path.join(lib, 'packs', rel)), { recursive: true })
      fs.copyFileSync(src, path.join(lib, 'packs', rel))
    }
  }
  if (!fs.existsSync(path.join(lib, 'packs/ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md'))) {
    fs.rmSync(env.tmp, { recursive: true, force: true })
    return // 真实库不在时跳过案例 implements 解析
  }
  const caseCtx = { libraryDir: lib, annotations: sidecar, casesRegistry: null }
  assert.deepEqual(validateAnchors(a(`case:${ghId}#a1`), env.root, { ctx: caseCtx, strict: true }), [])
  const missingA = validateAnchors(a(`case:${ghId}#a9`), env.root, { ctx: caseCtx, strict: true })
  assert.equal(has(missingA, 'E_IMPLEMENTS_TARGET', 'FAIL'), true)
  const unknownCase = validateAnchors(a('case:c-0000000000#a1'), env.root, { ctx: caseCtx, strict: true })
  assert.equal(has(unknownCase, 'W_IMPLEMENTS_UNRESOLVED', 'WARN'), true)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('resolveAnchorRef：theory 当前/旧版/缺包/缺 rel/类型错', () => {
  const lib = fs.mkdtempSync(path.join(os.tmpdir(), 'net-anchors-lib-'))
  fs.mkdirSync(path.join(lib, 'packs/demo/facts'), { recursive: true })
  fs.mkdirSync(path.join(lib, 'packs/demo/cases'), { recursive: true })
  fs.writeFileSync(path.join(lib, 'packs/demo/index.md'), '---\ntitle: Demo\ndescription: d\n---\n')
  fs.writeFileSync(path.join(lib, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: A\ndescription: d\n---\n')
  fs.writeFileSync(path.join(lib, 'packs/demo/cases/c.md'), '---\ntype: Case\ntitle: C\ndescription: d\n---\n')
  const digest = packDigest(path.join(lib, 'packs/demo'))
  const old = `sha256:${'f'.repeat(64)}`
  const ctx = { libraryDir: lib }
  const cur = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest, rel: 'facts/a.md' }), ctx)
  assert.equal(cur.ok, true)
  assert.equal(cur.kind, 'theory')
  assert.equal(cur.resolved, true)
  assert.equal(cur.stale, false)
  assert.equal(cur.target_found, true)
  assert.equal(cur.title, 'A')
  assert.equal(cur.current_digest, digest)

  const stale = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest: old, rel: 'facts/a.md' }), ctx)
  assert.equal(stale.resolved, true)
  assert.equal(stale.stale, true)
  assert.equal(stale.target_found, true)

  // 旧 digest + rel 已不在当前包：允许（resolved）但 target_found=false（供 show 提示）
  const staleMissing = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest: old, rel: 'facts/gone.md' }), ctx)
  assert.equal(staleMissing.resolved, true)
  assert.equal(staleMissing.stale, true)
  assert.equal(staleMissing.target_found, false)
  assert.equal(staleMissing.reason, 'missing_rel')

  const missingRel = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest, rel: 'facts/gone.md' }), ctx)
  assert.equal(missingRel.resolved, false)
  assert.equal(missingRel.reason, 'missing_rel')
  const wrongType = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest, rel: 'cases/c.md' }), ctx)
  assert.equal(wrongType.resolved, false)
  assert.equal(wrongType.reason, 'wrong_type')
  const missingPack = resolveAnchorRef(buildTheoryId({ pack: 'ghost', digest, rel: 'x.md' }), ctx)
  assert.equal(missingPack.resolved, false)
  assert.equal(missingPack.reason, 'missing_pack')
  // 旧 digest 且类型错：按旧 pin 允许（不查类型）
  const oldWrong = resolveAnchorRef(buildTheoryId({ pack: 'demo', digest: old, rel: 'cases/c.md' }), ctx)
  assert.equal(oldWrong.resolved, true)
  assert.equal(oldWrong.target_found, false)
  fs.rmSync(lib, { recursive: true, force: true })
})

test('resolveAnchorRef：case 旧式 sidecar/决定/缺锚点/未知；新式 in-lib；外部 registry', () => {
  const env = buildCaseEnv()
  const lib = env.lib
  // 旧式两案例（复制真实库文件；库不在时用合成且带 sidecar 的最小案例）
  const realLib = '/home/lime/okf-lib/packs'
  const sidecar = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'annotations.json'), 'utf8'))
  let haveReal = false
  for (const rel of ['ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md', 'agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md']) {
    const src = path.join(realLib, rel)
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(path.join(lib, 'packs', rel)), { recursive: true })
      fs.copyFileSync(src, path.join(lib, 'packs', rel))
      haveReal = true
    }
  }
  if (!haveReal) {
    // 合成旧案例 + 指向它的 sidecar 锚点（不依赖真实库）
    fs.mkdirSync(path.join(lib, 'packs/demo/cases'), { recursive: true })
    fs.writeFileSync(path.join(lib, 'packs/demo/cases/old.md'), '---\ntype: Case\ntitle: Old\ndescription: d\n---\n\n正文行。\n')
    const id = legacyCaseId('demo', 'cases/old.md')
    const ann = {
      schema: 'dsh-cobweb/annotations@1',
      generated_at: '2026-12-19T12:00:00.000Z',
      cases: [{ case_ref: 'demo/cases/old.md', anchors: [{ id: 'a1', at: 'cases/old.md#L5', kind: 'snippet', inferred: true, by: 'ai:x', annotated_at: '2026-12-19T12:00:00.000Z' }] }],
    }
    fs.mkdirSync(path.join(lib, 'cases'), { recursive: true })
    fs.writeFileSync(path.join(lib, 'cases/annotations.json'), JSON.stringify(ann))
    const ctx = { libraryDir: lib, annotations: ann, casesRegistry: null }
    const a1 = resolveAnchorRef(`case:${id}#a1`, ctx)
    assert.equal(a1.resolved, true)
    assert.equal(a1.anchor_data?.at, 'cases/old.md#L5')
    const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(lib, 'packs/demo/cases/old.md'))).digest('hex')
    assert.equal(a1.version, `casefile:sha256:${sha}`)
    fs.rmSync(env.tmp, { recursive: true, force: true })
    return
  }
  fs.mkdirSync(path.join(lib, 'cases'), { recursive: true })
  fs.writeFileSync(path.join(lib, 'cases/annotations.json'), JSON.stringify(sidecar))
  const ctx = { libraryDir: lib, annotations: sidecar, casesRegistry: null }
  const carbon = resolveAnchorRef('case:c-5bff981336#a1', ctx)
  assert.equal(carbon.resolved, true)
  assert.equal(carbon.kind, 'case')
  assert.equal(carbon.anchor_data?.at, 'cases/案例-Carbon-SideNav-当前页与折叠.md#L34')
  assert.equal(carbon.anchors.length, 2)
  assert.match(carbon.version, /^casefile:sha256:[0-9a-f]{64}$/)
  const carbonTitle = carbon.title
  assert.match(carbonTitle, /Carbon/)
  // #dN：GitHub 有 2 条决定
  const gi = legacyCaseId('agent-workflow', 'cases/案例-GitHub-Copilot-Runtime-Rust-重写.md')
  const d1 = resolveAnchorRef(`case:${gi}#d1`, ctx)
  assert.equal(d1.resolved, true)
  assert.equal(d1.anchor_data?.question, '大爆炸重写还是原地逐组件替换？')
  // 缺锚点/缺决定/未知 case
  const noAnchor = resolveAnchorRef('case:c-5bff981336#a9', ctx)
  assert.equal(noAnchor.resolved, false)
  assert.equal(noAnchor.reason, 'missing_anchor')
  const noDec = resolveAnchorRef('case:c-5bff981336#d1', ctx)
  assert.equal(noDec.resolved, false)
  assert.equal(noDec.reason, 'missing_decision')
  const unknown = resolveAnchorRef('case:c-0000000000', ctx)
  assert.equal(unknown.resolved, false)
  assert.equal(unknown.reason, 'missing_case')
  // 无 sidecar：旧案例无锚点（#a1 不存在），但决定仍在
  const noSide = resolveAnchorRef('case:c-5bff981336#a1', { libraryDir: lib, annotations: null, casesRegistry: null })
  assert.equal(noSide.resolved, false)
  assert.equal(noSide.reason, 'missing_anchor')

  // 新式 in-lib 案例（fixture）
  const caseDir = path.join(lib, 'cases/c-7a3f9c2e1b')
  fs.mkdirSync(caseDir, { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(caseDir, 'case.md'))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(caseDir, 'assets'), { recursive: true })
  const newCtx = { libraryDir: lib, annotations: sidecar, casesRegistry: null }
  const na = resolveAnchorRef('case:c-7a3f9c2e1b#a2', newCtx)
  assert.equal(na.resolved, true)
  assert.equal(na.anchor_data?.at, 'assets/src/audit/panel-audit.json#L2-L5')
  assert.match(na.version, /^snapshot:sha256:[0-9a-f]{64}$/)
  const nd = resolveAnchorRef('case:c-7a3f9c2e1b#d1', newCtx)
  assert.equal(nd.resolved, true)
  assert.equal(nd.decisions.length, 2)
  assert.equal(resolveAnchorRef('case:c-7a3f9c2e1b#d9', newCtx).reason, 'missing_decision')

  // 外部注册案例（目录名可 ≠ case_id；registry 外部根）
  const extDir = path.join(env.tmp, 'ext-case')
  fs.mkdirSync(extDir, { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(extDir, 'case.md'))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(extDir, 'assets'), { recursive: true })
  const extReg = { schema: 'dsh-cobweb/cases@1', cases: [{ case_id: 'c-7a3f9c2e1b', root: extDir, legacy_ref: null, title: '外部', registered_at: '2026-12-19T12:00:00.000Z' }] }
  // 注意：同一 case_id 已存在于库内；这里用一个新 case_id 改文件副本
  fs.writeFileSync(path.join(extDir, 'case.md'), fs.readFileSync(path.join(FIXTURES, 'case.md'), 'utf8').replace('case_id: c-7a3f9c2e1b', 'case_id: c-aaaaaaaaaa'))
  const extReg2 = { schema: 'dsh-cobweb/cases@1', cases: [{ case_id: 'c-aaaaaaaaaa', root: extDir, legacy_ref: null, title: '外部', registered_at: '2026-12-19T12:00:00.000Z' }] }
  const ext = resolveAnchorRef('case:c-aaaaaaaaaa#a1', { libraryDir: lib, annotations: sidecar, casesRegistry: extReg2 })
  assert.equal(ext.resolved, true)
  assert.equal(ext.dir, extDir)
  fs.rmSync(env.tmp, { recursive: true, force: true })
})

test('resolveAnchorRef：project 节点/概念/锚点/未注册/缺根/basis 坏；validateAnchorRef 码映射', () => {
  const env = buildCaseEnv()
  const pid = 'p-11111111-1111-4111-8111-111111111111'
  const root = path.join(env.tmp, 'proj')
  fs.mkdirSync(path.join(root, 'cobweb/decisions'), { recursive: true })
  fs.writeFileSync(
    path.join(root, 'cobweb/basis.json'),
    JSON.stringify(
      {
        schema: 'dsh-cobweb/basis@1',
        project_id: pid,
        name: 'proj',
        created_at: '2026-12-19T12:00:00.000Z',
        updated_at: '2026-12-19T12:00:00.000Z',
        git: null,
        derived_from: null,
        basis: { theory: [], cases: [] },
        public: { project: null, library: null },
      },
      null,
      2,
    ),
  )
  fs.writeFileSync(
    path.join(root, 'cobweb/decisions/x.md'),
    '---\ntype: Decision\ntitle: X\ndescription: d\nquestion_key: a.b\nchoice: c\nwhy: w\nanchors:\n  - { id: a1, at: "src/x.js#foo", kind: function }\n---\n\nbody\n',
  )
  fs.mkdirSync(path.join(root, 'src'), { recursive: true })
  fs.writeFileSync(path.join(root, 'src/x.js'), 'function foo() {}\n')
  const ctx = { project: { project_id: pid, root }, projects: [{ project_id: pid, roots: [root] }], casesRegistry: null }

  const p0 = resolveAnchorRef(`project:${pid}`, ctx)
  assert.equal(p0.resolved, true)
  assert.equal(p0.title, 'proj')
  assert.match(p0.version, /^cobweb:sha256:[0-9a-f]{64}$/)
  const p1 = resolveAnchorRef(`project:${pid}/decisions/x.md`, ctx)
  assert.equal(p1.resolved, true)
  assert.equal(p1.title, 'X')
  const pa = resolveAnchorRef(`project:${pid}/decisions/x.md#a1`, ctx)
  assert.equal(pa.resolved, true)
  assert.equal(pa.anchor_data?.at, 'src/x.js#foo')
  assert.equal(resolveAnchorRef(`project:${pid}/decisions/x.md#a2`, ctx).reason, 'missing_anchor')
  assert.equal(resolveAnchorRef(`project:${pid}/decisions/nope.md`, ctx).reason, 'missing_concept')

  // 未注册 / 缺根 / basis 坏
  const unreg = resolveAnchorRef('project:p-22222222-2222-4222-8222-222222222222', { projects: [], casesRegistry: null })
  assert.equal(unreg.resolved, false)
  assert.equal(unreg.reason, 'unregistered')
  const missingRoot = resolveAnchorRef('project:p-22222222-2222-4222-8222-222222222222', {
    projects: [{ project_id: 'p-22222222-2222-4222-8222-222222222222', roots: ['/nonexistent/xyz'] }],
    casesRegistry: null,
  })
  assert.equal(missingRoot.reason, 'missing_root')
  const otherRoot = path.join(env.tmp, 'badbasis')
  fs.mkdirSync(path.join(otherRoot, 'cobweb'), { recursive: true })
  fs.writeFileSync(path.join(otherRoot, 'cobweb/basis.json'), '{not json')
  const badBasis = resolveAnchorRef('project:p-22222222-2222-4222-8222-222222222222', {
    projects: [{ project_id: 'p-22222222-2222-4222-8222-222222222222', roots: [otherRoot] }],
    casesRegistry: null,
  })
  assert.equal(badBasis.reason, 'basis_invalid')

  // 语法错：resolve 返回 E_NODE_ID；URL 不是锚点引用
  const syn = resolveAnchorRef('artifact:x', ctx)
  assert.equal(syn.ok, false)
  assert.equal(syn.syntax_ok, false)
  assert.equal(syn.issues[0].code, 'E_NODE_ID')
  assert.equal(resolveAnchorRef('https://example.com/x', ctx).syntax_ok, false)

  // validateAnchorRef 码映射（influence / implements / overlay / ref）
  const vUnknown = validateAnchorRef('case:c-0000000000#a1', { casesRegistry: null }, { target: 'influence' })
  assert.deepEqual(codes(vUnknown), ['W_INFLUENCE_UNRESOLVED'])
  const ghId = legacyCaseId('agent-workflow', 'cases/案例-GitHub-Copilot-Runtime-Rust-重写.md')
  // 用已知旧案例（库不在时跳过该分支）
  if (fs.existsSync('/home/lime/okf-lib/packs/agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md')) {
    fs.mkdirSync(path.join(env.lib, 'packs/agent-workflow/cases'), { recursive: true })
    fs.copyFileSync(
      '/home/lime/okf-lib/packs/agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md',
      path.join(env.lib, 'packs/agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md'),
    )
    const cctx = { libraryDir: env.lib, annotations: null, casesRegistry: null }
    const knowMiss = validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'influence', strict: false })
    assert.deepEqual(codes(knowMiss), ['W_INFLUENCE_TARGET'])
    const knowMissStrict = validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'influence', strict: true })
    assert.deepEqual(codes(knowMissStrict), ['E_INFLUENCE_TARGET'])
    assert.deepEqual(codes(validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'overlay' })), ['W_OVERLAY_UNRESOLVED'])
    assert.deepEqual(codes(validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'ref', strict: true })), ['E_REF_MISSING'])
    assert.deepEqual(codes(validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'implements', strict: true })), ['E_IMPLEMENTS_TARGET'])
    assert.deepEqual(codes(validateAnchorRef(`case:${ghId}#a9`, cctx, { target: 'ref', strict: false })), ['W_REF_MISSING'])
  }
  // 旧包 digest → W_THEORY_VERSION_STALE（不阻断）
  const lib2 = env.lib
  fs.mkdirSync(path.join(lib2, 'packs/demo/facts'), { recursive: true })
  fs.writeFileSync(path.join(lib2, 'packs/demo/index.md'), '---\ntitle: Demo\n---\n')
  fs.writeFileSync(path.join(lib2, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: A\ndescription: d\n---\n')
  const old = `sha256:${'0'.repeat(64)}`
  const staleRef = buildTheoryId({ pack: 'demo', digest: old, rel: 'facts/a.md' })
  assert.deepEqual(codes(validateAnchorRef(staleRef, { libraryDir: lib2 }, { target: 'influence' })), ['W_THEORY_VERSION_STALE'])
  fs.rmSync(env.tmp, { recursive: true, force: true })
})
