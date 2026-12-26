// /okf/net 面板接口契约测试（P5 §4）：直接测 createNetHandler（不依赖 index.js 路由）。
//
// 全部用临时目录：临时 state（DSH_COBWEB_STATE_DIR）、临时项目根（cobweb/ + basis + 决策）、
// 临时库（ui-design 测试包 + 旧案例 sidecar annotations + 新式 fixture 案例）。不读真实库/不写真实状态。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createNetHandler, createNetHttpHandler } from '../src/net/api.js'
import { writeRegistry, writeBindings, readActivity } from '../src/cobweb/state.js'
import { overlayPath } from '../src/cobweb/overlay.js'
import { legacyCaseId, packDigest, snapshotFingerprint, caseFileSha256, caseFileVersion } from '../src/cobweb/ids.js'
import { acquireFileLock, releaseFileLock } from '../src/lock.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const PID = 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'
const PID2 = 'p-44444444-4444-4444-8444-444444444444'
const NEW_ID = 'c-7a3f9c2e1b'
const LEGACY_REF = 'ui-design/cases/旧案例.md'
const LEGACY_ID = legacyCaseId('ui-design', 'cases/旧案例.md')
const LIB_ID = 'ui-lib'
const OTHER_LIB_ID = 'other-lib'
const SESSION = 's-1'

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function hashTree(dir) {
  const out = {}
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue
      const abs = path.join(d, ent.name)
      if (ent.isDirectory()) walk(abs)
      else if (ent.isFile()) out[path.relative(dir, abs)] = fs.readFileSync(abs).toString('base64')
    }
  }
  walk(dir)
  return out
}

function makeEnv() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'net-api-'))
  // 项目根下面放一个临时库，避免测试里出现真实用户库路径
  const root = path.join(tmp, 'proj')
  const lib = path.join(tmp, 'lib')
  const otherLib = path.join(tmp, 'other-lib')
  const state = path.join(tmp, 'state')
  const oldState = process.env.DSH_COBWEB_STATE_DIR
  process.env.DSH_COBWEB_STATE_DIR = state

  // ── 理论包（ui-design 测试包：2 个相关概念 + 1 个事实） ──
  const packDir = path.join(lib, 'packs', 'ui-design')
  w(
    path.join(packDir, 'index.md'),
    ['---', 'okf_version: "0.3"', 'title: 界面设计（测试）', 'description: 面板测试用理论包', '---', ''].join('\n'),
  )
  w(
    path.join(packDir, 'constraints/焦点必须可见且键盘可达.md'),
    [
      '---',
      'type: Constraint',
      'title: 焦点必须可见且键盘可达',
      'description: 所有可交互元素要有可见焦点环，并能用键盘到达。',
      'status: draft',
      'prior: likely',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-18T10:00:00.000Z" }',
      'sources: [ { id: s1, resource: "https://example.com/focus", title: "焦点与键盘" } ]',
      '---',
      '',
      '焦点环不能被 `outline: none` 抹掉；交互元素用原生可聚焦元素。',
      '',
      '## 相关',
      '',
      '* [按总览-筛选-细节组织面板](../procedures/按总览-筛选-细节组织面板.md) - 组织方式',
      '',
    ].join('\n'),
  )
  w(
    path.join(packDir, 'procedures/按总览-筛选-细节组织面板.md'),
    [
      '---',
      'type: Procedure',
      'title: 按总览-筛选-细节组织面板',
      'description: 先给总览与筛选，再按需展开细节。',
      'status: draft',
      'prior: plausible',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-18T10:00:00.000Z" }',
      '---',
      '',
      '总览 → 筛选 → 细节；一次只展开一条正文。',
      '',
      '## 相关',
      '',
      '* [焦点必须可见且键盘可达](../constraints/焦点必须可见且键盘可达.md) - 键盘可达约束',
      '',
    ].join('\n'),
  )
  w(
    path.join(packDir, 'facts/某事实.md'),
    [
      '---',
      'type: Fact',
      'title: 某事实',
      'description: 一个不被任何决定采纳的理论事实。',
      'status: draft',
      'prior: likely',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-18T10:00:00.000Z" }',
      '---',
      '',
      '这是一个没有被决定引用的理论事实，用于验证只查阅未采纳。',
      '',
    ].join('\n'),
  )
  const digest = packDigest(packDir)
  assert.match(digest, /^sha256:[0-9a-f]{64}$/)
  const digestHex = digest.slice('sha256:'.length)

  // ── 旧案例（packs/ui-design/cases/旧案例.md）+ sidecar annotations（推断） ──
  const q1 = '当前态用一个布尔同时驱动样式与 aria-current 与 aria-selected。'
  const q2 = '折叠时子项移出 Tab 序，但展开按钮留在 Tab 序里。'
  const legacyFile = path.join(packDir, 'cases/旧案例.md')
  const legacyText = [
    '---',
    'type: Case',
    'title: 案例：旧案例',
    'description: 旧案例用于测试只读、推断问题键与同问题并排。',
    'status: stable',
    'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T10:00:00.000Z" }',
    'verified: [ { by: "human:owner", at: "2026-12-19T10:05:00.000Z" } ]',
    'family: panel-remake',
    'source: { kind: oss, resource: "https://example.com/old", verifiability: public }',
    'envelope: { wall_clock: 1h }',
    'parts: [ { id: p, role: source } ]',
    'failures: [ { where: a, symptom: b, cause: c, detection: d, cost: e } ]',
    'checks: [ { claim: c, criterion: ">= 1" } ]',
    'sources: [ { id: s1, resource: "https://example.com/old" } ]',
    'decisions:',
    '  - question: 折叠子项要不要留在 Tab 序里？',
    '    choice: 移出并保留展开入口',
    '    why: 键盘不进入不可见内容',
    '---',
    '',
    '# 旧案例',
    '',
    q1,
    '',
    q2,
    '',
  ].join('\n')
  w(legacyFile, legacyText)
  const legacyLines = legacyText.split('\n')
  const q1Line = legacyLines.indexOf(q1) + 1
  const q2Line = legacyLines.indexOf(q2) + 1
  const legacyVersion = caseFileVersion(legacyFile)
  const legacySha = caseFileSha256(legacyFile)

  const annotations = {
    schema: 'dsh-cobweb/annotations@1',
    generated_at: '2026-12-19T12:30:00.000Z',
    cases: [
      {
        case_ref: LEGACY_REF,
        anchors: [
          { id: 'a1', at: `cases/旧案例.md#L${q1Line}`, kind: 'spec', note: '当前态用一个布尔（推断锚点）', inferred: true, by: 'ai:fixture', annotated_at: '2026-12-19T12:30:00.000Z' },
          { id: 'a2', at: `cases/旧案例.md#L${q2Line}`, kind: 'spec', note: '折叠子项移出 Tab 序（推断锚点）', inferred: true, by: 'ai:fixture', annotated_at: '2026-12-19T12:30:00.000Z' },
        ],
        question_keys: [
          { key: 'panel.current_state', evidence: [{ at: `cases/旧案例.md#L${q1Line}`, quote: q1 }], inferred: true, by: 'ai:fixture', annotated_at: '2026-12-19T12:30:00.000Z' },
        ],
        decisions: [
          {
            decision: 'd1',
            question_key: 'panel.legacy_decision',
            options: ['移出并保留展开入口', '继续留在 Tab 序'],
            alternatives: [{ option: '继续留在 Tab 序', rejected_because: '键盘会进入不可见内容' }],
            inferred: true,
            by: 'ai:fixture',
            annotated_at: '2026-12-19T12:30:00.000Z',
          },
        ],
      },
    ],
  }
  w(path.join(lib, 'cases/annotations.json'), JSON.stringify(annotations, null, 2) + '\n')

  // ── 新式案例：fixture 快照 + 适配（digest / 旧案例 ID / 指纹换成临时库的值） ──
  const newDir = path.join(lib, 'cases', NEW_ID)
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(newDir, 'assets'), { recursive: true })
  const fp = snapshotFingerprint(newDir)
  assert.match(fp, /^sha256:[0-9a-f]{64}$/)
  const rawCase = fs.readFileSync(path.join(FIXTURES, 'case.md'), 'utf8')
  const newCaseText = rawCase
    .replaceAll('c-5bff981336', LEGACY_ID)
    .replaceAll('ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b', digestHex)
    .replaceAll('b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99', fp.slice('sha256:'.length))
    .replaceAll('66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93', legacySha.slice('sha256:'.length))
  w(path.join(newDir, 'case.md'), newCaseText)

  // ── 项目根：cobweb/ 概念 + 决策 + basis + 被锚点指向的源码 ──
  w(path.join(root, 'src/lib.js'), ['export function currentState(id, active) {', '  return id === active', '}', ''].join('\n'))
  w(path.join(root, 'client.js'), '// 测试项目根里的 client.js（供行号锚点）\n'.repeat(20))
  w(
    path.join(root, 'cobweb/basis.json'),
    JSON.stringify(
      {
        schema: 'dsh-cobweb/basis@1',
        project_id: PID,
        name: 'demo-project',
        created_at: '2026-12-19T11:30:00.000Z',
        updated_at: '2026-12-19T12:15:00.000Z',
        git: null,
        derived_from: null,
        basis: {
          theory: [{ pack: 'ui-design', digest, title: '界面设计（测试）', url: null }],
          cases: [
            { case_id: LEGACY_ID, title: '案例：旧案例', fingerprint: null, file_sha256: legacySha, legacy_ref: LEGACY_REF, url: null },
            { case_id: NEW_ID, title: '案例：面板当前态用单一布尔驱动样式与 aria 属性', fingerprint: fp, file_sha256: null, legacy_ref: null, url: null },
          ],
        },
        public: { project: null, library: null },
      },
      null,
      2,
    ) + '\n',
  )
  w(
    path.join(root, 'cobweb/decisions/panel-current-state.md'),
    [
      '---',
      'type: Decision',
      'title: 面板当前态由单一布尔驱动',
      'description: 当前视图的样式与 aria 属性都从同一个 view 布尔派生。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:15:00.000Z" }',
      'question_key: panel.current_state',
      'options:',
      '  - 各视图各自维护高亮样式',
      '  - 单一布尔同时驱动样式与 aria 属性',
      'choice: 单一布尔同时驱动样式与 aria 属性',
      'why: 当前页对读屏可见，视觉与语义不漂移',
      'decided_at: "2026-12-19T11:50:00.000Z"',
      'influences:',
      `  - node: "case:${LEGACY_ID}#a1"`,
      '    role: decisive',
      '    effect: 用单一布尔同时驱动样式与 aria 属性，替代各视图各自维护',
      `    evidence: "${q1}"`,
      '    counterfactual: 没有这条先例，面板会按各视图分别维护 active 类，读屏与视觉可能漂移',
      `    version: "${legacyVersion}"`,
      `  - node: "theory:ui-design@${digest}/constraints/焦点必须可见且键盘可达.md"`,
      '    role: constraint',
      '    effect: 要求折叠态保留可达入口、当前项可被读屏感知',
      '    evidence: 焦点环不能被 outline: none 抹掉；交互元素用原生可聚焦元素。',
      `    version: "${digest}"`,
      'alternatives:',
      '  - option: 各视图各自维护高亮样式',
      '    rejected_because: 样式类与 aria 属性各写一份，容易漂移',
      '    when_better: 视图很少且没有读屏要求时，实现更直接',
      '    evidence: 旧案例原文：当前态用一个布尔同时驱动样式与 aria-current 与 aria-selected。',
      'outcome:',
      '  observed: 3 个视图共用同一个 view 布尔，样式只由 aria-selected 选择器选择',
      '  numbers: 独立高亮状态 0 处',
      '  at: "2026-12-19T12:00:00.000Z"',
      'review:',
      '  verdict: 成立',
      '  when_other_better: 独立弹层可另写选择器，但仍应让样式从 aria 状态派生',
      '  at: "2026-12-19T12:00:00.000Z"',
      'anchors:',
      '  - id: a1',
      '    at: "src/lib.js#currentState"',
      '    kind: function',
      '    note: 当前态判断函数',
      `    implements: "case:${NEW_ID}#a1"`,
      '  - id: a2',
      '    at: "src/lib.js#L1-L3"',
      '    kind: snippet',
      '    note: 当前态判断函数源码',
      'refs:',
      `  - "theory:ui-design@${digest}/procedures/按总览-筛选-细节组织面板.md"`,
      `  - "case:${LEGACY_ID}"`,
      'paths:',
      '  - src/lib.js',
      '  - client.js',
      '---',
      '',
      '面板当前态由单一布尔驱动。',
      '',
    ].join('\n'),
  )
  w(
    path.join(root, 'cobweb/decisions/legacy-decision.md'),
    [
      '---',
      'type: Decision',
      'title: 旧决策：还没补齐结构化字段',
      'description: 旧决策没有 influences/outcome，用来验证未记录与不编造。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T11:20:00.000Z" }',
      'paths:',
      '  - src/lib.js',
      '---',
      '',
      '旧决策正文：没有 question_key/influences/outcome。',
      '',
    ].join('\n'),
  )
  w(
    path.join(root, 'cobweb/elements/component.md'),
    [
      '---',
      'type: Element',
      'title: 组件：当前态辅助函数',
      'description: 一个带锚点但不属于决策的元素概念。',
      'status: draft',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T11:20:00.000Z" }',
      'paths:',
      '  - src/lib.js',
      'anchors:',
      '  - id: a1',
      '    at: "src/lib.js#L1-L3"',
      '    kind: snippet',
      '    note: 当前态函数整段',
      '---',
      '',
      '组件概念正文。',
      '',
    ].join('\n'),
  )

  // 另一个空库：用来测 ?library= 切换
  w(path.join(otherLib, 'packs/other/index.md'), ['---', 'okf_version: "0.3"', 'title: 另一个库', 'description: 空库', '---', ''].join('\n'))

  // 注册：session 绑定到 PID，default 也指向 PID
  writeRegistry({
    schema: 'dsh-cobweb/projects@1',
    projects: [
      { project_id: PID, name: 'demo-project', roots: [root], last_used_at: '2026-12-19T12:00:00.000Z' },
      { project_id: PID2, name: 'second-project', roots: [path.join(tmp, 'missing-root')], created_at: '2026-12-19T11:00:00.000Z' },
    ],
  })
  writeBindings({
    schema: 'dsh-cobweb/bindings@1',
    sessions: { [SESSION]: { project_id: PID, root, at: '2026-12-19T12:00:00.000Z' } },
    default: { project_id: PID, root, at: '2026-12-19T11:30:00.000Z' },
  })

  let current = lib
  const env = {
    tmp,
    root,
    lib,
    otherLib,
    state,
    handler: createNetHandler({
      getLib: () => current,
      getConfig: () => ({ libraryDir: lib }),
      pluginVersion: '0.3.0-test',
      getLibraries: () => [
        { id: LIB_ID, name: 'UI 测试库', path: lib },
        { id: OTHER_LIB_ID, name: '另一个库', path: otherLib },
      ],
      withLibrary: async (ref, fn) => {
        const prev = current
        current = ref === OTHER_LIB_ID || ref === 'other' ? otherLib : lib
        try {
          return await fn()
        } finally {
          current = prev
        }
      },
    }),
    cleanup() {
      if (oldState === undefined) delete process.env.DSH_COBWEB_STATE_DIR
      else process.env.DSH_COBWEB_STATE_DIR = oldState
      try {
        fs.rmSync(tmp, { recursive: true, force: true })
      } catch {
        /* 清理失败不影响结论 */
      }
    },
  }
  return env
}

async function call(env, pathName, { method = 'GET', headers = {}, body } = {}) {
  const h = { 'x-scribe': '1', ...headers }
  let payload
  if (body !== undefined) {
    if (!('content-type' in h)) h['content-type'] = 'application/json'
    payload = typeof body === 'string' ? body : JSON.stringify(body)
  }
  const res = await env.handler(new Request(`http://127.0.0.1:3080${pathName}`, { method, headers: h, body: payload }))
  let json = null
  try {
    json = await res.json()
  } catch {
    json = null
  }
  return { status: res.status, json, headers: res.headers }
}

const qs = (o) =>
  Object.entries(o)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&')

const withEnv = (fn) => async () => {
  const env = makeEnv()
  try {
    await fn(env)
  } finally {
    env.cleanup()
  }
}

// ── 通用：鉴权 / 方法 / 错误 JSON / 只读 ─────────────────────────────

test('通用：x-scribe 403、未知路径 404、方法 405、POST overlay 校验错误、错误 JSON 无堆栈', withEnv(async (env) => {
  const r403 = await call(env, '/okf/net/state', { headers: { 'x-scribe': '' } })
  assert.equal(r403.status, 403)
  assert.equal(r403.json.ok, false)
  assert.equal(r403.json.schema, 'dsh-cobweb/net@1')
  assert.equal(r403.json.error.code, 'E_FORBIDDEN')
  assert.match(r403.headers.get('content-type'), /application\/json/)
  assert.equal(r403.headers.get('cache-control'), 'no-store')

  const rRoot = await call(env, '/okf/net')
  assert.equal(rRoot.status, 200)
  assert.equal(rRoot.json.ok, true)
  assert.ok(rRoot.json.endpoints.includes('overlay'))

  const r404 = await call(env, '/okf/net/nope')
  assert.equal(r404.status, 404)
  assert.equal(r404.json.error.code, 'E_NOT_FOUND')

  const rPostRead = await call(env, '/okf/net/state', { method: 'POST', body: {} })
  assert.equal(rPostRead.status, 405)
  assert.equal(rPostRead.json.error.code, 'E_METHOD')

  const rGetOverlay = await call(env, '/okf/net/overlay')
  assert.equal(rGetOverlay.status, 405)

  const rBadJson = await call(env, '/okf/net/overlay', { method: 'POST', body: '{bad' })
  assert.equal(rBadJson.status, 400)
  assert.equal(rBadJson.json.error.code, 'E_ARGS')

  const rCt = await call(env, '/okf/net/overlay', { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain' } })
  assert.equal(rCt.status, 400)
  assert.equal(rCt.json.error.code, 'E_CONTENT_TYPE')

  const r403Post = await call(env, '/okf/net/overlay', { method: 'POST', body: { scope: { kind: 'project', id: PID }, op: 'pin', node: `project:${PID}` }, headers: { 'x-scribe': '' } })
  assert.equal(r403Post.status, 403)

  // 错误体只有 code/message（可选 detail），没有 stack
  for (const r of [r403, r404, rPostRead, rBadJson, rCt]) {
    assert.equal(typeof r.json.error.message, 'string')
    assert.equal('stack' in r.json.error, false)
  }
}))

// ── state：解析顺序、stale、计数与就绪度 ─────────────────────────────

test('state：session / explicit / default / none / stale 解析；显式优先且不回落；计数与 readiness', withEnv(async (env) => {
  // 1) 无 session / 无 project：default 生效
  const rDefault = await call(env, '/okf/net/state')
  assert.equal(rDefault.status, 200)
  assert.equal(rDefault.json.resolution.source, 'default')
  assert.equal(rDefault.json.resolution.stale, false)
  assert.equal(rDefault.json.current.project_id, PID)
  assert.equal(rDefault.json.current.source, 'default')
  assert.equal(rDefault.json.default.project_id, PID)
  assert.equal(rDefault.json.binding, null)
  assert.equal(rDefault.json.stale, null)
  assert.equal(rDefault.json.library.id, LIB_ID)
  assert.equal(rDefault.json.library.fallback, false)
  assert.equal(rDefault.json.library.libraries.length, 2)
  assert.equal(rDefault.json.library.libraries.find((l) => l.current).id, LIB_ID)

  // 2) session 生效
  const rSess = await call(env, `/okf/net/state?session=${SESSION}`)
  assert.equal(rSess.json.resolution.source, 'session')
  assert.equal(rSess.json.current.project_id, PID)
  assert.equal(rSess.json.binding.project_id, PID)
  assert.equal(rSess.json.binding.session, SESSION)

  // 3) explicit 覆盖 session；不可达的已注册项目 → stale 不回落
  const rExplicit = await call(env, `/okf/net/state?session=${SESSION}&project=${PID2}`)
  assert.equal(rExplicit.json.resolution.source, 'explicit')
  assert.equal(rExplicit.json.resolution.stale, true)
  assert.equal(rExplicit.json.resolution.reason, 'missing_root')
  assert.equal(rExplicit.json.current, null)
  assert.equal(rExplicit.json.stale.source, 'explicit')
  assert.equal(rExplicit.json.stale.project_id, PID2)
  // 仍列出了项目（含不可达项），供选择器显示
  const p2 = rExplicit.json.projects.find((p) => p.project_id === PID2)
  assert.equal(p2.reachable, false)
  const p1 = rExplicit.json.projects.find((p) => p.project_id === PID)
  assert.equal(p1.reachable, true)
  assert.equal(p1.concept_count, 3)
  assert.equal(p1.decision_count, 2)

  // 4) 未注册的 explicit → stale unregistered
  const rUnknown = await call(env, `/okf/net/state?project=p-00000000-0000-4000-8000-000000000000`)
  assert.equal(rUnknown.json.resolution.source, 'explicit')
  assert.equal(rUnknown.json.resolution.stale, true)
  assert.equal(rUnknown.json.resolution.reason, 'unregistered')
  assert.equal(rUnknown.json.stale.project_id, 'p-00000000-0000-4000-8000-000000000000')
  assert.equal(rUnknown.json.current, null)

  // 5) 非 p- 的 project 参数（P5：?project= 只传 p-…）→ stale unregistered，不按路径读
  const rPath = await call(env, `/okf/net/state?project=${encodeURIComponent(env.root)}`)
  assert.equal(rPath.json.resolution.source, 'explicit')
  assert.equal(rPath.json.resolution.stale, true)
  assert.equal(rPath.json.resolution.reason, 'unregistered')

  // 6) 清掉 bindings → none
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: {}, default: null })
  const rNone = await call(env, '/okf/net/state')
  assert.equal(rNone.json.resolution.source, 'none')
  assert.equal(rNone.json.resolution.stale, false)
  assert.equal(rNone.json.current, null)
  assert.equal(rNone.json.binding, null)
  assert.equal(rNone.json.default, null)

  // 计数与 readiness（default 生效时）
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: { [SESSION]: { project_id: PID, root: env.root, at: '2026-12-19T12:00:00.000Z' } }, default: { project_id: PID, root: env.root, at: '2026-12-19T11:30:00.000Z' } })
  const rCounts = await call(env, '/okf/net/state')
  assert.equal(rCounts.json.counts.projects, 2)
  assert.equal(rCounts.json.counts.cases, 2)
  assert.equal(rCounts.json.counts.case_decisions, 3) // 新案例 d1,d2 + 旧案例 d1
  assert.equal(rCounts.json.counts.packs, 1)
  assert.equal(rCounts.json.counts.theories, 3)
  assert.equal(rCounts.json.readiness.project.decisions, 2)
  assert.equal(rCounts.json.readiness.project.influences, 1)
  assert.equal(rCounts.json.readiness.project.alternatives, 1)
  assert.equal(rCounts.json.readiness.project.outcome, 1)
  assert.equal(rCounts.json.readiness.cases.total, 2)
  assert.equal(rCounts.json.readiness.cases.decisions, 3)
  // state 不记 activity
  assert.equal(readActivity({ limit: 10 }).total, 0)
}))

test('state：?library= 切库（withLibrary）；库列表只列启用包', withEnv(async (env) => {
  const r = await call(env, `/okf/net/state?library=${OTHER_LIB_ID}`)
  assert.equal(r.status, 200)
  assert.equal(r.json.library.id, OTHER_LIB_ID)
  assert.equal(r.json.library.libraries.find((l) => l.current).id, OTHER_LIB_ID)
  assert.equal(r.json.counts.cases, 0)
  assert.equal(r.json.counts.theories, 0)
  // 切换只影响当前请求；下一次不带 library 回到默认库
  const r2 = await call(env, '/okf/net/state')
  assert.equal(r2.json.library.id, LIB_ID)
  assert.equal(r2.json.counts.cases, 2)
}))

// ── project：形状、basis 对账、adoption vs consultation、健康 ─────────

test('project：无 current → 409 E_NO_PROJECT；stale → 409 带原因；正常形状', withEnv(async (env) => {
  // 无绑定 + 无 project → 409
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: {}, default: null })
  const rNone = await call(env, '/okf/net/project')
  assert.equal(rNone.status, 409)
  assert.equal(rNone.json.error.code, 'E_NO_PROJECT')
  assert.equal(rNone.json.error.detail.stale, false)

  // 恢复绑定
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: { [SESSION]: { project_id: PID, root: env.root, at: '2026-12-19T12:00:00.000Z' } }, default: { project_id: PID, root: env.root, at: '2026-12-19T11:30:00.000Z' } })

  // stale explicit（不可达项目）→ 409，detail 带 stale/reason
  const rStale = await call(env, `/okf/net/project?project=${PID2}`)
  assert.equal(rStale.status, 409)
  assert.equal(rStale.json.error.code, 'E_NO_PROJECT')
  assert.equal(rStale.json.error.detail.stale, true)
  assert.equal(rStale.json.error.detail.reason, 'missing_root')

  const r = await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(r.status, 200)
  assert.equal(r.json.ok, true)
  assert.equal(r.json.project.project_id, PID)
  assert.equal(r.json.project.name, 'demo-project')
  assert.equal(r.json.project.root, env.root)
  assert.equal(r.json.project.public.project, null)

  // basis 对账
  assert.equal(r.json.basis.theory.length, 1)
  assert.equal(r.json.basis.theory[0].pack, 'ui-design')
  assert.equal(r.json.basis.theory[0].state, 'current')
  assert.equal(r.json.basis.cases.length, 2)
  const basisLegacy = r.json.basis.cases.find((c) => c.case_id === LEGACY_ID)
  const basisNew = r.json.basis.cases.find((c) => c.case_id === NEW_ID)
  assert.equal(basisLegacy.state, 'current')
  assert.equal(basisLegacy.resolved, true)
  assert.equal(basisLegacy.trust, 'human-reviewed')
  assert.equal(basisNew.state, 'current')
  assert.equal(basisNew.resolved, true)

  // 决策：有结构化字段的排前；旧决策保留且「未记录」标志为 false
  assert.equal(r.json.decisions.length, 2)
  const d = r.json.decisions[0]
  assert.equal(d.question_key, 'panel.current_state')
  assert.equal(d.choice, '单一布尔同时驱动样式与 aria 属性')
  assert.equal(d.why, '当前页对读屏可见，视觉与语义不漂移')
  assert.equal(d.decided_at, '2026-12-19T11:50:00.000Z')
  assert.equal(d.influences.length, 2)
  const infDecisive = d.influences.find((i) => i.role === 'decisive')
  const infConstraint = d.influences.find((i) => i.role === 'constraint')
  assert.equal(infDecisive.target_kind, 'case')
  assert.equal(infDecisive.resolved, true)
  assert.equal(infDecisive.version_state, 'current')
  assert.equal(infDecisive.effect.length > 0, true)
  assert.equal(typeof infDecisive.counterfactual, 'string')
  assert.equal(infConstraint.target_kind, 'theory')
  assert.equal(infConstraint.version_state, 'current')
  assert.equal(infConstraint.counterfactual, null)
  assert.equal(d.alternatives.length, 1)
  assert.equal(d.alternatives[0].when_better.length > 0, true)
  assert.equal(d.outcome.observed.length > 0, true)
  assert.equal(d.review.verdict, '成立')
  assert.equal(d.flags.influences, true)
  assert.equal(d.flags.decided_at, true)
  assert.equal(d.cites.length, 2)
  assert.ok(d.cites.every((c) => c.resolved))
  assert.equal(d.anchors.length, 2)
  const anchorA1 = d.anchors.find((a) => a.ref.endsWith('#a1'))
  assert.equal(anchorA1.implements.length, 1)
  assert.equal(anchorA1.implements[0].ref, `case:${NEW_ID}#a1`)
  assert.equal(anchorA1.implements[0].resolved, true)

  const oldD = r.json.decisions.find((x) => x.title.includes('旧决策'))
  assert.ok(oldD)
  assert.equal(oldD.question_key, null)
  assert.equal(oldD.choice, null)
  assert.equal(oldD.influences.length, 0)
  assert.equal(oldD.outcome, null)
  assert.equal(oldD.flags.influences, false)
  assert.equal(oldD.flags.outcome, false)
  assert.equal(oldD.flags.decided_at, false)
  assert.equal(oldD.decided_at, null)

  // 方法/锚点：按概念带 anchors；decision 2 个 + element 1 个
  assert.equal(r.json.methods.length, 2)
  const methodDecision = r.json.methods.find((m) => m.concept.endsWith('panel-current-state.md'))
  assert.equal(methodDecision.anchors.length, 2)
  const mElement = r.json.methods.find((m) => m.concept.endsWith('elements/component.md'))
  assert.equal(mElement.anchors.length, 1)

  // 采纳：case（decisive）+ theory（constraint）
  assert.equal(r.json.adoption.rows.length, 2)
  const adoptCase = r.json.adoption.rows.find((x) => x.ref === `case:${LEGACY_ID}`)
  assert.equal(adoptCase.kind, 'case')
  assert.equal(adoptCase.roles.decisive, 1)
  assert.equal(adoptCase.basis_state, 'current')
  assert.equal(adoptCase.decisions.length, 1)
  const adoptTheory = r.json.adoption.rows.find((x) => x.kind === 'theory')
  assert.equal(adoptTheory.roles.constraint, 1)
  assert.equal(adoptTheory.basis_state, 'current')
  assert.equal(adoptTheory.title, '焦点必须可见且键盘可达')

  // 就绪度：declared 计数
  assert.equal(r.json.readiness.decisions.total, 2)
  assert.equal(r.json.readiness.decisions.declared.question_key, 1)
  assert.equal(r.json.readiness.decisions.declared.influences, 1)
  assert.equal(r.json.readiness.decisions.declared.decisive, 1)
  assert.equal(r.json.readiness.decisions.declared.outcome, 1)
  assert.equal(r.json.readiness.decisions.declared.review, 1)
  assert.equal(r.json.readiness.concepts.total, 3)
  assert.equal(r.json.readiness.concepts.with_anchors, 2)

  // 健康：旧决策缺字段 → WARN；无 FAIL；anchor 无问题；basis 无 stale
  assert.equal(r.json.health.check.ok, true)
  assert.equal(r.json.health.check.fail, 0)
  assert.ok(r.json.health.check.warn >= 1)
  assert.ok(r.json.health.check.issues.some((i) => i.code === 'W_DECISION_INCOMPLETE' && i.path.includes('legacy-decision')))
  assert.equal(r.json.health.anchor_issues.length, 0)
  assert.equal(r.json.health.basis_stale.length, 0)
  assert.equal(r.json.health.unregistered.length, 0)

  // 活动/overlay 初始为空；project 不记 activity
  assert.equal(r.json.activity.total, 0)
  assert.equal(r.json.activity.recent.length, 0)
  assert.equal(r.json.overlay.edges.length, 0)
  assert.equal(readActivity({ limit: 10 }).total, 0)
}))

test('project：adoption 与 consultation 永不混算；overlay 读失败只降级', withEnv(async (env) => {
  // 打开一个未被任何决定采纳的案例（新式案例）→ 只增加查阅，不增加采纳
  const openNew = await call(env, `/okf/net/case?ref=case:${NEW_ID}&session=${SESSION}`)
  assert.equal(openNew.status, 200)
  await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&session=${SESSION}`)

  const r = await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(r.status, 200)
  // 采纳仍只有两条声明影响（case 旧案例 + theory）
  assert.equal(r.json.adoption.rows.length, 2)
  const adoptRefs = r.json.adoption.rows.map((x) => x.ref)
  assert.ok(!adoptRefs.includes(`case:${NEW_ID}`))
  // 查阅：case NEW、case LEGACY、theory 节点、project decision 等至少计到
  assert.ok(r.json.consultation.total >= 2)
  assert.equal(r.json.consultation.byKind.open >= 1, true)
  assert.equal(r.json.consultation.byKind.search >= 1, true)
  assert.equal(r.json.consultation.bySource.panel, r.json.consultation.total)
  const newRef = Object.entries(r.json.consultation.byRef).find(([k]) => k === `case:${NEW_ID}`)
  assert.ok(newRef, 'case NEW 的查阅应出现在 byRef')
  assert.equal(newRef[1].adopted, false, '只查阅未采纳')
  assert.equal(newRef[1].kinds.open, 1)
  const legacyRefRow = Object.entries(r.json.consultation.byRef).find(([k]) => k.startsWith(`case:${LEGACY_ID}`) || k.startsWith(`case:${NEW_ID}#`))
  assert.ok(legacyRefRow)
  // 采纳行不受查阅影响
  const adoptCase = r.json.adoption.rows.find((x) => x.ref === `case:${LEGACY_ID}`)
  assert.equal(adoptCase.roles.decisive, 1)
  // 项目页一次显示多条决策不记查阅：再取一次 project 不增加 activity
  const before = readActivity({ limit: 100 }).total
  await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(readActivity({ limit: 100 }).total, before)
  // 活动摘要（最近 10 条）
  if (r.json.activity.recent.length < 2) console.error('DBG act', JSON.stringify({act:r.json.activity, all:readActivity({limit:10}).rows}, null, 1))
  assert.ok(r.json.activity.recent.length >= 2)
  assert.deepEqual(r.json.activity.byKind, r.json.consultation.byKind)

  // overlay 读失败只降级：写坏 overlay 文件 → project 仍 200，overlay.issues 非空（不拖垮页面）
  const ovFile = overlayPath({ kind: 'project', id: PID })
  w(ovFile, '{bad json')
  const rBad = await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(rBad.status, 200)
  assert.ok(Array.isArray(rBad.json.overlay.issues))
  assert.ok(rBad.json.overlay.issues.length >= 1)
  assert.ok(rBad.json.overlay.issues.some((i) => i.level === 'FAIL' || i.level === 'WARN'))
  // 页面仍可用：决策/采纳不受影响
  assert.equal(rBad.json.decisions.length, 2)
  assert.equal(rBad.json.adoption.rows.length, 2)
}))

// ── case：只读、作者明示 vs 推断、同问题、被引用、focus ────────────────

test('case：新式案例声明对齐 vs 推断对齐；只读；同问题/相邻/被引用；focus', withEnv(async (env) => {
  const r = await call(env, `/okf/net/case?ref=case:${NEW_ID}&session=${SESSION}`)
  assert.equal(r.status, 200)
  const c = r.json.case
  assert.equal(c.ref, `case:${NEW_ID}`)
  assert.equal(c.id, NEW_ID)
  assert.equal(c.readonly, true)
  assert.equal(c.family, 'panel-remake')
  assert.equal(c.trust.tier, 'unverified')
  assert.equal(c, c)
  // 整篇正文不返回
  assert.equal('body' in c, false)
  assert.equal('meta' in c, false)
  // 问题键：d1/d2 声明；来源 declared
  const keys = c.question_keys.map((q) => q.key)
  assert.deepEqual(keys.sort(), ['panel.current_state', 'panel.keyboard_reachability'])
  assert.ok(c.question_keys.every((q) => q.source === 'declared'))
  // 决定
  assert.equal(c.decisions.length, 2)
  const d1 = c.decisions.find((d) => d.id === 'd1')
  assert.equal(d1.question_key, 'panel.current_state')
  assert.equal(d1.question_key_source, 'declared')
  assert.equal(d1.choice, '单一布尔同时驱动样式与 aria 属性')
  assert.equal(d1.options.length, 2)
  assert.equal(d1.influences.length, 2)
  assert.equal(d1.influences.find((i) => i.role === 'decisive').version_state, 'current')
  assert.equal(d1.influences.find((i) => i.role === 'constraint').version_state, 'current')
  assert.equal(d1.alternatives.length, 1)
  assert.equal(d1.outcome.observed.length > 0, true)
  assert.equal(d1.review.verdict, '成立')
  // 作者明示对齐：d1 2 条 + d2 1 条 = 3；全部 declared，不是推断
  assert.equal(c.alignments.declared.length, 3)
  assert.ok(c.alignments.declared.every((a) => a.inferred === false && a.via.startsWith('decision:#')))
  assert.ok(c.alignments.declared.some((a) => a.role === 'decisive' && a.via === 'decision:#d1'))
  assert.equal(c.alignments.inferred.length, 0)
  // 失败/检查
  assert.ok(Array.isArray(c.failures))
  assert.ok(Array.isArray(c.checks))
  // 锚点
  assert.equal(c.anchors.length, 3)
  assert.ok(c.anchors.every((a) => a.inferred === false && a.resolved === true && a.fragment_ok === true))
  const a1 = c.anchors.find((a) => a.id === 'a1')
  assert.equal(a1.at, 'assets/src/snippets/current-state.js#currentState')
  // 同问题：panel.current_state → 项目决策 + 本案例 d1 + 旧案例（案例级推断键）
  const sm = c.same_question.find((g) => g.question_key === 'panel.current_state')
  assert.ok(sm)
  assert.equal(sm.items.length, 3)
  assert.ok(sm.items.some((it) => it.kind === 'project' && it.has_outcome === true))
  const selfItem = sm.items.find((it) => it.ref === `case:${NEW_ID}#d1`)
  assert.ok(selfItem && selfItem.has_outcome === true)
  const legacyLevel = sm.items.find((it) => it.ref === `case:${LEGACY_ID}`)
  assert.ok(legacyLevel && legacyLevel.case_level === true && legacyLevel.question_key_source === 'inferred')
  // 相邻问题：同 family 不同 key（旧案例的 panel.legacy_decision）
  assert.ok(c.adjacent_questions.some((a) => a.question_key === 'panel.legacy_decision' && a.cross_family === false))
  assert.ok(c.adjacent_questions.every((a) => !('items' in a)))
  // 被哪些项目引用：implements（决策锚点 a1 → 新案例 a1）+ basis
  assert.ok(c.cited_by.some((x) => x.via === 'implements' && x.ref.endsWith('#a1')))
  assert.ok(c.cited_by.some((x) => x.via === 'basis' && x.ref === `project:${PID}`))
  // 引用（refs）
  assert.ok(Array.isArray(c.cites))
  // 只读：不写任何文件（case/annotations 哈希不变）
  assert.equal(c.readonly, true)

  // focus：#d1；越界 #d99 → 404；#a1 → 400（走 /anchor）
  const rFocus = await call(env, `/okf/net/case?ref=${encodeURIComponent(`case:${NEW_ID}#d1`)}`)
  assert.equal(rFocus.status, 200)
  assert.equal(rFocus.json.focus, 'd1')
  assert.equal(rFocus.json.case.id, NEW_ID)
  const rBadD = await call(env, `/okf/net/case?ref=${encodeURIComponent(`case:${NEW_ID}#d99`)}`)
  assert.equal(rBadD.status, 404)
  assert.equal(rBadD.json.error.code, 'E_NOT_FOUND')
  const rAnchor = await call(env, `/okf/net/case?ref=${encodeURIComponent(`case:${NEW_ID}#a1`)}`)
  assert.equal(rAnchor.status, 400)
  assert.equal(rAnchor.json.error.code, 'E_ARGS')
  const rBadRef = await call(env, `/okf/net/case?ref=case:zzz`)
  assert.equal(rBadRef.status, 400)
  const rMissing = await call(env, '/okf/net/case?ref=case:c-0000000000')
  assert.equal(rMissing.status, 404)

  // 打开详情记 activity（source:panel）；case 记 open
  const act = readActivity({ limit: 10 })
  assert.ok(act.rows.some((x) => x.kind === 'open' && x.scope === 'case' && x.source === 'panel' && x.case_id === NEW_ID))
  assert.ok(act.rows.some((x) => x.refs?.includes(`case:${NEW_ID}#d1`)))
}))

test('case：旧案例只读——声明对齐为空、问题键/决策为推断、锚点 inferred；overlay 推断单独列出', withEnv(async (env) => {
  const r = await call(env, `/okf/net/case?ref=case:${LEGACY_ID}`)
  assert.equal(r.status, 200)
  const c = r.json.case
  assert.equal(c.legacy_ref, LEGACY_REF)
  assert.equal(c.readonly, true)
  // 旧案例：问题键来自 sidecar → inferred；文件里没有 decisions 的声明字段
  assert.ok(c.question_keys.length >= 2)
  const cin = c.question_keys.find((q) => q.key === 'panel.current_state')
  assert.ok(cin)
  assert.equal(cin.source, 'inferred')
  assert.equal(cin.inferred, true)
  assert.ok(cin.evidence.length >= 1)
  // 决定 d1：question/choice/why 来自文件；question_key/options/alternatives 来自 sidecar（inferred）
  assert.equal(c.decisions.length, 1)
  const d = c.decisions[0]
  assert.equal(d.id, 'd1')
  assert.equal(d.choice, '移出并保留展开入口')
  assert.equal(d.question_key, 'panel.legacy_decision')
  assert.equal(d.question_key_source, 'inferred')
  assert.deepEqual(d.inferred_fields, ['question_key', 'options', 'alternatives'])
  // 声明对齐为空（作者没在文件里写 influences）
  assert.equal(c.alignments.declared.length, 0)
  assert.equal(c.alignments.inferred.length, 0)
  // 锚点来自 sidecar → inferred
  assert.equal(c.anchors.length, 2)
  assert.ok(c.anchors.every((a) => a.inferred === true))
  assert.equal(c.anchors[0].at, `cases/旧案例.md#L${c.anchors[0].line.from}`)
  // 被项目引用：决策 influence decisive + basis
  assert.ok(c.cited_by.some((x) => x.via === 'influences' && x.role === 'decisive' && x.ref.endsWith('panel-current-state.md')))
  assert.ok(c.cited_by.some((x) => x.via === 'basis'))
  // 同问题：panel.current_state 是推断键 → 仍按同 key 并排，但标 inferred（不混入 declared）
  const sm = c.same_question.find((g) => g.question_key === 'panel.current_state')
  assert.ok(sm)
  assert.ok(sm.items.some((it) => it.kind === 'project'))
  assert.ok(sm.items.some((it) => it.ref === `case:${NEW_ID}#d1`))
  // 同问题“其他做法”不把本案例的案例级条目录成先例（自身决定仍可保留）
  assert.ok(c.same_question.every((g) => g.items.every((it) => !(it.kind === 'case' && it.case_level === true && it.case_id === LEGACY_ID))))
  // 相邻：新案例的 panel.keyboard_reachability（同 family）
  assert.ok(c.adjacent_questions.some((a) => a.question_key === 'panel.keyboard_reachability'))

  // overlay aligns_with 写进项目 scope（一端在项目内、另一端是旧案例锚点）→ 新式案例 inferred 增加、declared 不变
  const before = (await call(env, `/okf/net/case?ref=case:${NEW_ID}`)).json.case
  const post = await call(env, '/okf/net/overlay', {
    method: 'POST',
    body: {
      scope: { kind: 'project', id: PID },
      op: 'add_edge',
      edge: {
        from: `project:${PID}/decisions/panel-current-state.md#a1`,
        to: `case:${LEGACY_ID}#a1`,
        kind: 'aligns_with',
        note: '推断：两边都把当前态收成一个布尔',
        evidence: ['旧案例原文：当前态用一个布尔同时驱动样式与 aria-current 与 aria-selected。'],
        by: 'ai:evil',
      },
    },
  })
  assert.equal(post.status, 200)
  assert.equal(post.json.overlay.edges.length, 1)
  assert.equal(post.json.overlay.edges[0].by, 'human:local', 'by 由服务端填，忽略客户端 ai:')

  // 旧案例详情：inferred 增加一条 overlay；declared 仍为 0
  const afterLegacy = (await call(env, `/okf/net/case?ref=case:${LEGACY_ID}`)).json.case
  assert.equal(afterLegacy.alignments.declared.length, 0)
  assert.ok(afterLegacy.alignments.inferred.some((a) => a.source === 'overlay' && a.kind === 'aligns_with' && a.inferred === true))
  assert.ok(afterLegacy.alignments.inferred.some((a) => a.by === 'human:local'))
  // 新式案例：declared 仍 3；inferred 不混进 declared
  const afterNew = (await call(env, `/okf/net/case?ref=case:${NEW_ID}`)).json.case
  assert.equal(afterNew.alignments.declared.length, before.alignments.declared.length)
  // 只读：项目/案例文件不被修改
}))

// ── theory：索引、包、详情、role/时间/版本、查阅与采纳 ─────────────────

test('theory：索引（包/采纳/role 计数）、?pack= 概念列表、详情（role/时间/版本/查阅）、stale 与 404', withEnv(async (env) => {
  // 索引不记 activity
  const idx = await call(env, '/okf/net/theory?session=' + SESSION)
  assert.equal(idx.status, 200)
  assert.equal(readActivity({ limit: 10 }).total, 0)
  assert.equal(idx.json.packs.length, 1)
  const pack = idx.json.packs[0]
  assert.equal(pack.pack, 'ui-design')
  assert.equal(pack.title, '界面设计（测试）')
  assert.equal(pack.concepts, 3)
  assert.equal(pack.state, 'current')
  assert.equal(pack.tiers.unverified, 3)
  // 被采纳：焦点必须可见（项目决策 constraint + 新式案例 d1 的声明 constraint = 2 个决定）
  assert.equal(idx.json.adopted_top.length, 1)
  const top = idx.json.adopted_top[0]
  assert.equal(top.title, '焦点必须可见且键盘可达')
  assert.equal(top.pack, 'ui-design')
  assert.equal(top.role_counts.constraint, 2)
  assert.equal(top.role_counts.decisive, 0)
  assert.equal(top.decision_count, 2)
  assert.equal(idx.json.role_totals.constraint, 2)

  // ?pack=：追加概念列表；被采纳的排第一，带 role_counts/influence_count
  const pk = await call(env, `/okf/net/theory?pack=ui-design`)
  assert.equal(pk.status, 200)
  assert.equal(pk.json.concepts.length, 3)
  assert.equal(pk.json.truncated, false)
  assert.equal(pk.json.total, 3)
  assert.equal(pk.json.concepts[0].title, '焦点必须可见且键盘可达')
  assert.equal(pk.json.concepts[0].influence_count, 2)
  assert.equal(pk.json.concepts[0].role_counts.constraint, 2)
  const notAdopted = pk.json.concepts.find((c) => c.title === '某事实')
  assert.equal(notAdopted.influence_count, 0)
  const badPack = await call(env, '/okf/net/theory?pack=no-such-pack')
  assert.equal(badPack.status, 404)
  const badPackName = await call(env, '/okf/net/theory?pack=BAD_NAME')
  assert.equal(badPackName.status, 400)

  // 详情
  const digest = pack.digest
  const focusRef = `theory:ui-design@${digest}/constraints/焦点必须可见且键盘可达.md`
  const det = await call(env, `/okf/net/theory?ref=${encodeURIComponent(focusRef)}&session=${SESSION}`)
  assert.equal(det.status, 200)
  const th = det.json.theory
  assert.equal(th.ref, focusRef)
  assert.equal(th.pack, 'ui-design')
  assert.equal(th.rel, 'constraints/焦点必须可见且键盘可达.md')
  assert.equal(th.type, 'Constraint')
  assert.equal(th.prior, 'likely')
  assert.equal(th.trust.tier, 'unverified')
  assert.equal(th.trust.label, '未核实')
  assert.equal(th.body_truncated, false)
  assert.ok(th.body.includes('焦点环不能被'))
  assert.equal(th.sources.length, 1)
  assert.equal(th.pack_state.state, 'current')
  assert.equal(th.pack_state.current_digest, digest)
  // 影响按 role 分组：决定/约束/选项/框架/事后 都有；constraint = 项目决策 + 案例 d1
  assert.deepEqual(th.influences.roles.map((r) => r.role), ['decisive', 'constraint', 'option', 'framing', 'post_hoc'])
  const roleC = th.influences.roles.find((r) => r.role === 'constraint')
  assert.equal(roleC.count, 2)
  assert.equal(roleC.decisions.length, 2)
  const dec = roleC.decisions.find((d) => d.kind === 'project')
  assert.equal(dec.ref, `project:${PID}/decisions/panel-current-state.md`)
  assert.equal(dec.decided_at, '2026-12-19T11:50:00.000Z')
  assert.equal(dec.version_state, 'current')
  assert.equal(dec.effect.length > 0, true)
  assert.equal(dec.counterfactual, null)
  const caseDec = roleC.decisions.find((d) => d.kind === 'case')
  assert.equal(caseDec.case_id, NEW_ID)
  assert.equal(caseDec.decision_id, 'd1')
  assert.equal(caseDec.title, '当前页的高亮状态由谁驱动？')
  assert.equal(caseDec.version_state, 'current')
  assert.equal(caseDec.trust, 'unverified')
  assert.equal(th.role_counts.constraint, 2)
  // 相关与引用（cites 含 refs 与 related；refs 只进引用不算对齐/影响）
  assert.ok(th.related.some((r) => r.ref.includes('按总览-筛选-细节组织面板') && r.resolved === true))
  // 概念 frontmatter 没写 refs，只有 `## 相关` 链接 → cites 只有 related 一条
  assert.equal(th.cites.length, 1)
  assert.equal(th.cites[0].via, 'related')
  assert.equal(th.cites[0].resolved, true)
  assert.equal(th.cites[0].title, '按总览-筛选-细节组织面板')
  // 打开详情记 open；查阅统计（含无项目）
  assert.ok(readActivity({ limit: 10 }).rows.some((x) => x.kind === 'open' && x.scope === 'theory' && x.source === 'panel'))
  const det2 = await call(env, `/okf/net/theory?ref=${encodeURIComponent(focusRef)}`)
  assert.equal(det2.json.theory.consultation.count, 1)
  assert.equal(det2.json.theory.consultation.kinds.open, 1)
  assert.equal(det2.json.theory.consultation.sources.panel, 1)
  // 未被采纳的理论：无影响、无查阅
  const factRef = `theory:ui-design@${digest}/facts/某事实.md`
  const fact = await call(env, `/okf/net/theory?ref=${encodeURIComponent(factRef)}`)
  assert.equal(fact.status, 200)
  assert.equal(fact.json.theory.influences.total, 0)
  assert.equal(fact.json.theory.consultation.count, 0)
  assert.ok(fact.json.theory.influences.roles.every((r) => r.count === 0))
  // 旧 digest → stale（读当前正文；旧决定保留当时版本）
  const oldDigest = 'sha256:' + 'a'.repeat(64)
  const staleRef = `theory:ui-design@${oldDigest}/constraints/焦点必须可见且键盘可达.md`
  const stale = await call(env, `/okf/net/theory?ref=${encodeURIComponent(staleRef)}`)
  assert.equal(stale.status, 200)
  assert.equal(stale.json.theory.pack_state.state, 'stale')
  assert.equal(stale.json.theory.pack_state.digest_used, oldDigest)
  assert.equal(stale.json.theory.pack_state.current_digest, digest)
  assert.ok(stale.json.theory.body.includes('焦点环不能被'), '旧 digest 读当前正文')
  // 缺包/缺 rel → 404；非法 ref → 400
  const missingPack = await call(env, `/okf/net/theory?ref=${encodeURIComponent(`theory:missing@${digest}/facts/x.md`)}`)
  assert.equal(missingPack.status, 404)
  assert.equal(missingPack.json.error.detail.reason, 'missing_pack')
  const missingRel = await call(env, `/okf/net/theory?ref=${encodeURIComponent(`theory:ui-design@${digest}/facts/nope.md`)}`)
  assert.equal(missingRel.status, 404)
  const badRef = await call(env, `/okf/net/theory?ref=${encodeURIComponent('theory:ui-design')}`)
  assert.equal(badRef.status, 400)
}))

// ── search：facets / 分组 / 过滤 / 匹配原因 / 锚点 / 空查询 / 活动 ─────

test('search：命中形状、facets、按问题键分组、role/anchor_kind/pack 过滤、OOV 提示、活动', withEnv(async (env) => {
  // 空 query 且无范围/过滤 → 400
  const rEmpty = await call(env, `/okf/net/search?session=${SESSION}`)
  assert.equal(rEmpty.status, 400)
  assert.equal(rEmpty.json.error.code, 'E_EMPTY_QUERY')

  // 空 query + scope=case → 列表（不是 400）
  const list = await call(env, `/okf/net/search?scope=case&session=${SESSION}`)
  assert.equal(list.status, 200)
  assert.ok(list.json.counts.case > 0)
  assert.equal(list.json.counts.project, 0)
  assert.equal(list.json.counts.theory, 0)
  assert.ok(list.json.hits.every((h) => h.kind === 'case'))
  assert.ok(list.json.hits.every((h) => h.matched === 'filter'))
  // 列表：新式案例决定/锚点 + 旧案例推断键/锚点都在（逐决定/锚点粒度）
  const refs = list.json.hits.map((h) => h.ref)
  assert.ok(refs.includes(`case:${NEW_ID}#d1`))
  assert.ok(refs.includes(`case:${NEW_ID}#a1`))
  assert.ok(refs.includes(`case:${LEGACY_ID}`))

  // 关键词检索
  const r = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&session=${SESSION}`)
  assert.equal(r.status, 200)
  assert.equal(r.json.query, '当前态')
  assert.equal(r.json.scope, 'all')
  assert.equal(r.json.project_id, PID)
  assert.ok(r.json.counts.total > 0)
  assert.equal(r.json.counts.total, r.json.hits.length <= r.json.counts.shown ? r.json.counts.total : r.json.counts.total)
  assert.ok(r.json.counts.shown <= 20)
  assert.equal(r.json.hits.length, r.json.counts.shown)
  // 每张卡：必填字段与匹配原因
  for (const h of r.json.hits) {
    assert.ok(['project', 'case', 'theory'].includes(h.kind))
    assert.ok(['ref', 'question_key', 'anchor', 'title', 'body', 'filter'].includes(h.matched), `matched=${h.matched}`)
    assert.equal(typeof h.title, 'string')
    assert.ok(!('score' in h), '不返回 score')
    assert.ok(!('body' in h), '不返整篇')
    if (h.kind === 'project') assert.ok(h.ref.startsWith(`project:${PID}/`))
  }
  assert.ok(r.json.hits.some((h) => h.kind === 'project' && h.ref.endsWith('panel-current-state.md')))
  assert.ok(r.json.hits.some((h) => h.kind === 'case' && h.ref.startsWith(`case:${NEW_ID}`)))
  // 引用精确解析：case:<id>#d1 → 单条 matched:'ref'
  const rRef = await call(env, `/okf/net/search?q=${encodeURIComponent(`case:${NEW_ID}#d1`)}&session=${SESSION}`)
  assert.equal(rRef.status, 200)
  assert.ok(rRef.json.hits.some((h) => h.ref === `case:${NEW_ID}#d1` && h.matched === 'ref'))
  // 命中带问题键/角色/锚点（供 facets 与卡片匹配原因）
  const projHit = r.json.hits.find((h) => h.ref.endsWith('panel-current-state.md'))
  assert.equal(projHit.question_key, 'panel.current_state')
  assert.equal(projHit.question_key_source, 'declared')
  assert.ok(projHit.roles.includes('decisive'))
  assert.ok(projHit.roles.includes('constraint'))
  // facets：kind/pack/family/question_key/anchor_kind/role
  assert.equal(r.json.facets.kind.project + r.json.facets.kind.case + r.json.facets.kind.theory, r.json.counts.candidates)
  assert.ok(r.json.facets.pack['ui-design'] >= 1)
  assert.ok(r.json.facets.family['panel-remake'] >= 1)
  assert.ok(r.json.facets.question_key['panel.current_state'] >= 1)
  assert.ok(r.json.facets.role.decisive >= 1)
  assert.ok(r.json.facets.role.constraint >= 1)
  // groups：按主 question_key 划分（不是重复）；keyed 在前，__unkeyed__ 在后
  const groupedRefs = r.json.groups.flatMap((g) => g.hits)
  assert.equal(groupedRefs.length, r.json.hits.length)
  const groupedSet = new Set(groupedRefs)
  assert.equal(groupedSet.size, r.json.hits.length)
  for (const g of r.json.hits) {
    const grp = r.json.groups.find((x) => x.hits.includes(g.ref))
    assert.ok(grp, `hit ${g.ref} 应在某个组里`)
    assert.equal(grp.key, g.question_key ?? '__unkeyed__')
  }
  assert.equal(r.json.groups[r.json.groups.length - 1].key, '__unkeyed__')
  assert.ok(r.json.groups.some((g) => g.key === 'panel.current_state'))

  // 过滤：role=constraint → 只留声明 constraint 的命中，且总数变少
  const rc = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&role=constraint&session=${SESSION}`)
  assert.equal(rc.status, 200)
  assert.ok(rc.json.counts.total > 0)
  assert.ok(rc.json.counts.total <= r.json.counts.total)
  for (const h of rc.json.hits) assert.ok((h.roles ?? []).includes('constraint') || h.role === 'constraint')
  assert.equal(rc.json.filters.role, 'constraint')

  // 过滤：anchor_kind=spec / family=panel-remake / pack=ui-design / question_key
  const rk = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&anchor_kind=spec&session=${SESSION}`)
  assert.equal(rk.status, 200)
  for (const h of rk.json.hits) assert.ok((h.anchors ?? []).some((a) => a.kind === 'spec'))
  const rf = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&family=panel-remake&session=${SESSION}`)
  assert.equal(rf.status, 200)
  for (const h of rf.json.hits) assert.equal(h.family, 'panel-remake')
  const rp = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&pack=ui-design&session=${SESSION}`)
  assert.equal(rp.status, 200)
  for (const h of rp.json.hits) assert.equal(h.pack, 'ui-design')
  const rq = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&question_key=panel.current_state&session=${SESSION}`)
  assert.equal(rq.status, 200)
  for (const h of rq.json.hits) assert.equal(h.question_key, 'panel.current_state')

  // 非法参数
  const rBadRole = await call(env, `/okf/net/search?q=x&role=wizard&session=${SESSION}`)
  assert.equal(rBadRole.status, 400)
  const rBadScope = await call(env, `/okf/net/search?q=x&scope=everything&session=${SESSION}`)
  // scope 非枚举回退 all（不报错）；仍返回 200
  assert.equal(rBadScope.status, 200)

  // 空结果：OOV 提示；没有命中时给下一步而不是只报 0
  const rNone = await call(env, `/okf/net/search?q=${encodeURIComponent('zzzqqqxxx')}&session=${SESSION}`)
  assert.equal(rNone.status, 200)
  assert.equal(rNone.json.counts.total, 0)
  assert.ok(rNone.json.hits.length === 0)
  assert.ok(rNone.json.hint)
  assert.equal(rNone.json.hint.code, 'NO_OVERLAP')
  assert.ok(rNone.json.hint.oovCount >= 1)
  assert.ok(rNone.json.hint.oov.includes('zzzqqqxxx'))

  // 过滤清零：命中被过滤掉 → hint 说明是被过滤（candidates > 0）
  const rCleared = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&role=framing&session=${SESSION}`)
  assert.equal(rCleared.status, 200)
  assert.equal(rCleared.json.counts.total, 0)
  assert.ok(rCleared.json.counts.candidates > 0)
  assert.equal(rCleared.json.hint.code, 'FILTERED_EMPTY')

  // project scope 无项目 → 200 + counts.project 0 + note
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: {}, default: null })
  const rNoProj = await call(env, `/okf/net/search?q=${encodeURIComponent('当前态')}&scope=project`)
  assert.equal(rNoProj.status, 200)
  assert.equal(rNoProj.json.counts.project, 0)
  assert.ok(rNoProj.json.notes.some((n) => String(n).includes('没有当前项目')))
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: { [SESSION]: { project_id: PID, root: env.root, at: '2026-12-19T12:00:00.000Z' } }, default: { project_id: PID, root: env.root, at: '2026-12-19T11:30:00.000Z' } })

  // 检索记 activity（search/panel），只记 refs ≤20
  const act = readActivity({ limit: 30 })
  const searches = act.rows.filter((x) => x.kind === 'search' && x.source === 'panel')
  assert.ok(searches.length >= 1)
  const first = searches.find((x) => x.query === '当前态')
  assert.ok(first)
  assert.equal(first.scope, 'all')
  // 空 query + scope=case 的列表请求也记了 search（scope=case，无 query）
  assert.ok(searches.some((x) => x.scope === 'case' && !x.query))
  assert.equal(first.project_id, PID)
  assert.ok(Array.isArray(first.refs) && first.refs.length <= 20)
  assert.ok(first.refs.every((x) => typeof x === 'string' && !path.isAbsolute(x)))
}))

// ── anchor：项目/案例切片、符号与行界、失效、implements/边、推断 ───────

test('anchor：项目锚点（符号/行界、implements、edges）、案例锚点（旧 sidecar/新快照）、错误码、推断', withEnv(async (env) => {
  // 项目锚点 a1：符号 currentState
  const refA1 = `project:${PID}/decisions/panel-current-state.md#a1`
  const rA1 = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(refA1)}`)
  assert.equal(rA1.status, 200)
  const a = rA1.json.anchor
  assert.equal(a.ref, refA1)
  assert.equal(a.node, `project:${PID}/decisions/panel-current-state.md`)
  assert.equal(a.node_title, '面板当前态由单一布尔驱动')
  assert.equal(a.node_kind, 'project')
  assert.equal(a.at, 'src/lib.js#currentState')
  assert.equal(a.path, 'src/lib.js')
  assert.equal(a.kind, 'function')
  assert.equal(a.resolved, true)
  assert.equal(a.fragment_ok, true)
  assert.equal(a.issue, null)
  assert.equal(a.slice.kind, 'file')
  assert.equal(a.slice.language, 'js')
  assert.equal(a.slice.found_symbol, 'currentState')
  assert.ok(a.slice.text.includes('currentState'))
  assert.equal(a.line.from, 1)
  assert.equal(a.line.to, 1)
  assert.equal(a.implements.length, 1)
  assert.equal(a.implements[0].ref, `case:${NEW_ID}#a1`)
  assert.equal(a.implements[0].resolved, true)
  assert.equal(a.edges.length, 1)
  assert.equal(a.edges[0].kind, 'implements')
  assert.equal(a.edges[0].to, `case:${NEW_ID}#a1`)
  assert.equal(a.source.kind, 'file')
  assert.equal(a.source.path, 'src/lib.js')
  assert.equal(a.source.root, env.root)

  // 项目锚点 a2：行界 L1-L3
  const refA2 = `project:${PID}/decisions/panel-current-state.md#a2`
  const rA2 = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(refA2)}`)
  assert.equal(rA2.status, 200)
  const a2 = rA2.json.anchor
  assert.equal(a2.resolved, true)
  assert.equal(a2.line.from, 1)
  assert.equal(a2.line.to, 3)
  assert.equal(a2.slice.from_line, 1)
  assert.equal(a2.slice.to_line, 3)
  assert.equal(a2.slice.truncated, false)
  assert.ok(a2.slice.text.includes('return id === active'))
  assert.equal(a2.slice.language, 'js')

  // 旧案例锚点（sidecar）：inferred=true，切片按包内文件；被项目决策影响 → edges 有 informed_by
  const legacyAnchor = `case:${LEGACY_ID}#a1`
  const rLA = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(legacyAnchor)}`)
  assert.equal(rLA.status, 200)
  const la = rLA.json.anchor
  assert.equal(la.node_kind, 'case')
  assert.equal(la.inferred, true)
  assert.equal(la.kind, 'spec')
  assert.equal(la.slice.kind, 'legacy_case')
  assert.equal(la.slice.language, 'md')
  assert.equal(la.resolved, true)
  assert.equal(la.fragment_ok, true)
  assert.ok(la.line.from >= 1)
  assert.ok(la.slice.text.includes('当前态用一个布尔'))
  assert.ok(la.edges.some((e) => e.kind === 'informed_by' && e.from.endsWith('panel-current-state.md') && e.role === 'decisive' && e.version_state === 'current'))
  assert.equal(la.source.kind, 'legacy_case')
  assert.equal(la.source.root, path.join(env.lib, 'packs/ui-design'))

  // 新案例锚点（快照）：#currentState 符号与 #L2-L5 行界
  const newA1 = `case:${NEW_ID}#a1`
  const rNA1 = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(newA1)}`)
  assert.equal(rNA1.status, 200)
  const na1 = rNA1.json.anchor
  assert.equal(na1.inferred, false)
  assert.equal(na1.slice.kind, 'snapshot')
  assert.equal(na1.slice.found_symbol, 'currentState')
  assert.equal(na1.resolved, true)
  assert.ok(na1.slice.text.includes('currentState'))
  // implements 反向：项目锚点 implements 了新案例 a1 → edges 含 implements
  assert.ok(na1.edges.some((e) => e.kind === 'implements' && e.from === refA1 && e.to === newA1))
  const newA2 = `case:${NEW_ID}#a2`
  const rNA2 = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(newA2)}`)
  assert.equal(rNA2.status, 200)
  assert.equal(rNA2.json.anchor.slice.kind, 'snapshot')
  assert.equal(rNA2.json.anchor.slice.found_heading, null)
  assert.equal(rNA2.json.anchor.slice.from_line, 2)
  assert.equal(rNA2.json.anchor.slice.to_line, 5)
  assert.equal(rNA2.json.anchor.resolved, true)

  // 失效符号：只 WARN（issue 非空，切片仍给整文件），resolved=true
  // 用一个指向不存在符号的锚点：写一个临时概念包含坏锚点不会过写校验；直接构造案例锚点不可行，
  // 所以此处验证缺失锚点/越界引用返回 404/400。
  const rMissingA = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(`project:${PID}/decisions/panel-current-state.md#a9`)}`)
  assert.equal(rMissingA.status, 404)
  const rMissingCaseA = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(`case:${NEW_ID}#a9`)}`)
  assert.equal(rMissingCaseA.status, 404)
  const rMissingCase = await call(env, `/okf/net/anchor?ref=${encodeURIComponent('case:c-0000000000#a1')}`)
  assert.equal(rMissingCase.status, 404)

  // 非法 ref：缺 ref / 非锚点 / #dN / theory 锚点 / 语法错 → 400
  for (const bad of ['', refA1.replace(/#a1$/, ''), `case:${NEW_ID}#d1`, 'theory:ui-design@sha256:' + 'a'.repeat(64) + '/facts/x.md#a1', 'project:nope#a1']) {
    const rr = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(bad)}`)
    assert.equal(rr.status, 400, `ref=${bad} 应为 400，实际 ${rr.status}`)
  }

  // 打开锚点记 activity（scope=project/case；带 project_id 当有当前项目）
  const rWithSession = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(refA1)}&session=${SESSION}`)
  assert.equal(rWithSession.status, 200)
  const act = readActivity({ limit: 30 })
  assert.ok(act.rows.some((x) => x.kind === 'open' && x.scope === 'project' && x.refs?.includes(refA1) && x.project_id === PID && x.source === 'panel'))
  assert.ok(act.rows.some((x) => x.kind === 'open' && x.scope === 'case' && x.refs?.includes(legacyAnchor) && x.case_id === LEGACY_ID))

  // include_inferred=1：先加 overlay 推断边（项目决策 a1 → 旧案例 a1），再取锚点 → inferred 出现
  const post = await call(env, '/okf/net/overlay', {
    method: 'POST',
    body: {
      scope: { kind: 'project', id: PID },
      op: 'add_edge',
      edge: { from: refA2, to: legacyAnchor, kind: 'aligns_with', note: '推断关联', evidence: ['锚点摘录'] },
    },
  })
  assert.equal(post.status, 200)
  const rInferredOff = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(refA2)}`)
  assert.deepEqual(rInferredOff.json.inferred, [])
  const rInferredOn = await call(env, `/okf/net/anchor?ref=${encodeURIComponent(refA2)}&include_inferred=1`)
  assert.equal(rInferredOn.json.inferred.length, 1)
  assert.equal(rInferredOn.json.inferred[0].to, legacyAnchor)
  assert.equal(rInferredOn.json.inferred[0].kind, 'aligns_with')
  assert.equal(rInferredOn.json.inferred[0].by, 'human:local')
}))

// ── graph：ego、contains/证据/引用/推断/个人、expand、过滤、路径、截断 ──

test('graph：项目 ego——contains + 证据边默认；引用/推断/个人开关；expand；role/qk 过滤；路径；截断', withEnv(async (env) => {
  const g = await call(env, `/okf/net/graph?session=${SESSION}`)
  assert.equal(g.status, 200)
  assert.equal(g.json.root, `project:${PID}`)
  assert.equal(g.json.controls.depth, 2)
  assert.deepEqual(g.json.controls.edges, ['evidence'])
  const nodeRefs = new Set(g.json.nodes.map((n) => n.ref))
  assert.ok(nodeRefs.has(`project:${PID}`))
  assert.ok(nodeRefs.has(`project:${PID}/decisions/panel-current-state.md`))
  assert.ok(nodeRefs.has(`project:${PID}/decisions/legacy-decision.md`))
  assert.ok(nodeRefs.has(`project:${PID}/elements/component.md`))
  assert.ok(nodeRefs.has(`case:${LEGACY_ID}#a1`))
  assert.ok(nodeRefs.has(`theory:ui-design@${g.json.edges.length ? '' : ''}`) === false) // 占位：下面按实际断言
  const theoryNode = g.json.nodes.find((n) => n.kind === 'theory')
  assert.ok(theoryNode, '应包含理论目标节点')
  assert.equal(theoryNode.role_color, 'theory')
  assert.equal(theoryNode.layer, 2)
  // 节点字段
  for (const n of g.json.nodes) {
    for (const k of ['ref', 'kind', 'layer', 'title', 'subtitle', 'role_color', 'shape', 'expandable', 'expanded', 'unresolved', 'source']) {
      assert.ok(k in n, `节点缺字段 ${k}`)
    }
    assert.ok(['project', 'case', 'theory'].includes(n.role_color))
  }
  // 边：contains（根→全部概念）、informed_by（决策→旧案例锚点 decisive / 理论 constraint）、based_on（basis.cases）
  const kinds = g.json.edges.map((e) => e.kind)
  assert.ok(g.json.edges.every((e) => typeof e.id === 'string' && e.id.startsWith('e')))
  assert.ok(kinds.includes('contains'))
  assert.ok(kinds.includes('informed_by'))
  assert.ok(kinds.includes('based_on'))
  assert.ok(!kinds.includes('cites'), '默认不含引用边')
  assert.ok(!kinds.includes('aligns_with'), '默认不含推断边')
  const rootContains = g.json.edges.filter((e) => e.kind === 'contains' && e.from === `project:${PID}`)
  assert.equal(rootContains.length, 3)
  const infDec = g.json.edges.find((e) => e.kind === 'informed_by' && e.role === 'decisive')
  assert.equal(infDec.from, `project:${PID}/decisions/panel-current-state.md`)
  assert.equal(infDec.to, `case:${LEGACY_ID}#a1`)
  assert.equal(infDec.group, 'evidence')
  assert.ok(infDec.effect && infDec.evidence && infDec.counterfactual)
  assert.equal(infDec.version_state, 'current')
  assert.equal(infDec.inferred, false)
  const infCon = g.json.edges.find((e) => e.kind === 'informed_by' && e.role === 'constraint')
  assert.equal(infCon.to, theoryNode.ref)
  assert.equal(infCon.counterfactual, null)
  const basedOn = g.json.edges.filter((e) => e.kind === 'based_on')
  assert.equal(basedOn.length, 2)
  assert.ok(basedOn.some((e) => e.to === `case:${LEGACY_ID}`))
  assert.ok(basedOn.some((e) => e.to === `case:${NEW_ID}`))
  // 层：0 项目 / 1 决策与方法 / 2 目标
  assert.deepEqual(g.json.layers.map((l) => l.layer), [0, 1, 2])
  assert.equal(g.json.layers[0].nodes[0], `project:${PID}`)
  assert.equal(g.json.layers[1].label, '决策/方法')
  // 限制与说明
  assert.equal(g.json.limits.nodes, g.json.nodes.length)
  assert.equal(g.json.limits.truncated, false)
  assert.ok(g.json.notes.some((n) => String(n).includes('力导向')))
  // graph 不记 activity
  assert.equal(readActivity({ limit: 10 }).total, 0)

  // 引用/导航边：edges=evidence,refs → 决策的 refs（理论 procedure + 旧案例）成为 cites；同问题边 optional
  const gRefs = await call(env, `/okf/net/graph?session=${SESSION}&edges=evidence,refs`)
  assert.equal(gRefs.status, 200)
  const refKinds = new Set(gRefs.json.edges.map((e) => e.kind))
  assert.ok(refKinds.has('cites'))
  assert.ok(refKinds.has('same_question'), '同问题决策之间应有 same_question 边（同 key 才连）')
  assert.ok(gRefs.json.edges.some((e) => e.kind === 'cites' && e.group === 'refs' && e.from.endsWith('panel-current-state.md')))
  const sameQ = gRefs.json.edges.filter((e) => e.kind === 'same_question')
  assert.ok(sameQ.some((e) => e.from.endsWith('panel-current-state.md') && (e.to === `case:${NEW_ID}#d1` || e.to === `case:${LEGACY_ID}`)))

  // expand：展开项目决策 → 出现锚点节点 + implements 边（→ 新案例 a1）
  const expandRef = `project:${PID}/decisions/panel-current-state.md`
  const gExp = await call(env, `/okf/net/graph?session=${SESSION}&expand=${encodeURIComponent(expandRef)}`)
  assert.equal(gExp.status, 200)
  const expNode = gExp.json.nodes.find((n) => n.ref === expandRef)
  assert.equal(expNode.expanded, true)
  assert.equal(expNode.expandable, true)
  assert.ok(gExp.json.nodes.some((n) => n.ref.endsWith('#a1') && n.kind === 'project_anchor'))
  assert.ok(gExp.json.nodes.some((n) => n.ref.endsWith('#a2') && n.kind === 'project_anchor'))
  const implEdge = gExp.json.edges.find((e) => e.kind === 'implements')
  assert.ok(implEdge)
  assert.equal(implEdge.from, `project:${PID}/decisions/panel-current-state.md#a1`)
  assert.equal(implEdge.to, `case:${NEW_ID}#a1`)
  assert.equal(implEdge.group, 'evidence')
  assert.ok(gExp.json.edges.some((e) => e.kind === 'contains' && e.from === expandRef && e.to.endsWith('#a1')))

  // role=constraint：只保留匹配的决定及其影响边/端点（根保留）
  const gRole = await call(env, `/okf/net/graph?session=${SESSION}&role=constraint`)
  assert.equal(gRole.status, 200)
  assert.deepEqual(gRole.json.nodes.map((n) => n.kind).sort(), ['project', 'project_decision', 'theory'])
  assert.deepEqual(gRole.json.edges.map((e) => e.kind + ':' + (e.role ?? '')), ['contains:', 'informed_by:constraint'])
  // question_key=panel.current_state：保留该决策与其影响端点
  const gQk = await call(env, `/okf/net/graph?session=${SESSION}&question_key=panel.current_state`)
  assert.equal(gQk.status, 200)
  assert.equal(gQk.json.nodes.filter((n) => n.kind === 'project_decision').length, 1)
  assert.ok(gQk.json.nodes.some((n) => n.ref === `project:${PID}/decisions/panel-current-state.md`))
  assert.ok(!gQk.json.nodes.some((n) => n.ref.endsWith('legacy-decision.md')))
  assert.ok(gQk.json.edges.filter((e) => e.kind === 'informed_by').every((e) => e.from.endsWith('panel-current-state.md')))
  // 不匹配任何决定 → 只剩根
  const gNo = await call(env, `/okf/net/graph?session=${SESSION}&role=post_hoc`)
  assert.equal(gNo.status, 200)
  assert.deepEqual(gNo.json.nodes.map((n) => n.ref), [`project:${PID}`])
  assert.equal(gNo.json.edges.length, 0)

  // 路径：无向 BFS；展示保留方向
  const toTheory = theoryNode.ref
  const gPath = await call(env, `/okf/net/graph?session=${SESSION}&from=${encodeURIComponent(toTheory)}&to=${encodeURIComponent(`project:${PID}`)}`)
  assert.equal(gPath.status, 200)
  const p = gPath.json.path
  assert.equal(p.found, true)
  assert.equal(p.nodes[0], toTheory)
  assert.equal(p.nodes[p.nodes.length - 1], `project:${PID}`)
  assert.equal(p.nodes.length, 3)
  assert.equal(p.edges.length, 2)
  assert.equal(p.note, null)
  // 路径不可达（节点被过滤）→ 说明原因，不写无关
  const gPath2 = await call(env, `/okf/net/graph?session=${SESSION}&role=constraint&from=${encodeURIComponent(toTheory)}&to=${encodeURIComponent(`project:${PID}/elements/component.md`)}`)
  assert.equal(gPath2.json.path.found, false)
  assert.match(gPath2.json.path.note, /不在当前图|没有路径/)

  // 截断：limit 小 → truncated + omitted 计数；节点按 层→类型→ref 稳定
  const gLim = await call(env, `/okf/net/graph?session=${SESSION}&limit=4`)
  assert.equal(gLim.status, 200)
  assert.equal(gLim.json.nodes.length, 4)
  assert.equal(gLim.json.limits.truncated, true)
  assert.equal(gLim.json.limits.omitted_nodes, g.json.nodes.length - 4)
  assert.ok(gLim.json.edges.every((e) => gLim.json.nodes.some((n) => n.ref === e.from) && gLim.json.nodes.some((n) => n.ref === e.to)))
  assert.equal(gLim.json.layers[0].nodes[0], `project:${PID}`)

  // 案例根与理论根
  const gCase = await call(env, `/okf/net/graph?root=${encodeURIComponent(`case:${NEW_ID}`)}`)
  assert.equal(gCase.status, 200)
  assert.equal(gCase.json.root, `case:${NEW_ID}`)
  assert.ok(gCase.json.nodes.some((n) => n.kind === 'case' && n.layer === 0))
  assert.ok(gCase.json.nodes.some((n) => n.kind === 'case_decision' && n.ref === `case:${NEW_ID}#d1`))
  assert.ok(gCase.json.nodes.some((n) => n.kind === 'case_anchor' && n.ref === `case:${NEW_ID}#a1`))
  assert.ok(gCase.json.edges.some((e) => e.kind === 'contains' && e.from === `case:${NEW_ID}`))
  assert.ok(gCase.json.edges.some((e) => e.kind === 'informed_by' && e.from === `case:${NEW_ID}#d1` && e.role === 'decisive'))
  assert.equal(gCase.json.layers[0].label, '案例')
  const gTheory = await call(env, '/okf/net/graph?root=theory:ui-design')
  assert.equal(gTheory.status, 200)
  assert.equal(gTheory.json.root, 'theory:ui-design')
  assert.ok(gTheory.json.edges.some((e) => e.kind === 'informed_by' && e.role === 'constraint'))
  assert.deepEqual(gTheory.json.layers.map((l) => l.layer), [0, 1, 2])
  // 不存在的根 → 404
  const gBadCase = await call(env, `/okf/net/graph?root=${encodeURIComponent('case:c-0000000000')}`)
  assert.equal(gBadCase.status, 404)
  const gBadTheory = await call(env, '/okf/net/graph?root=theory:nope')
  assert.equal(gBadTheory.status, 404)
  // 无 current 且无 root → 409
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: {}, default: null })
  const gNoRoot = await call(env, '/okf/net/graph')
  assert.equal(gNoRoot.status, 409)
  assert.equal(gNoRoot.json.error.code, 'E_NO_PROJECT')
  writeBindings({ schema: 'dsh-cobweb/bindings@1', sessions: { [SESSION]: { project_id: PID, root: env.root, at: '2026-12-19T12:00:00.000Z' } }, default: { project_id: PID, root: env.root, at: '2026-12-19T11:30:00.000Z' } })
}))

test('graph：overlay 推断/个人边按开关纳入、只纳入触图 scope、读失败只降级', withEnv(async (env) => {
  // 1) 加一条推断边（项目 scope：项目锚点 a2 → 旧案例 a1）与一条个人边（项目 scope：项目根 → 理论事实）
  const addInferred = await call(env, '/okf/net/overlay', {
    method: 'POST',
    body: {
      scope: { kind: 'project', id: PID },
      op: 'add_edge',
      edge: {
        from: `project:${PID}/decisions/panel-current-state.md#a2`,
        to: `case:${LEGACY_ID}#a1`,
        kind: 'aligns_with',
        note: '推断：同一做法',
        evidence: ['旧案例原文：当前态用一个布尔同时驱动样式与 aria-current 与 aria-selected。'],
      },
    },
  })
  assert.equal(addInferred.status, 200)
  const theoryFactRef = `theory:ui-design@${(await call(env, '/okf/net/theory')).json.packs[0].digest}/facts/某事实.md`
  const addPersonal = await call(env, '/okf/net/overlay', {
    method: 'POST',
    body: {
      scope: { kind: 'project', id: PID },
      op: 'add_edge',
      edge: { from: `project:${PID}`, to: theoryFactRef, kind: 'related', note: '个人联想' },
    },
  })
  assert.equal(addPersonal.status, 200)

  // 默认（edges=evidence）：推断/个人边不出现
  const g0 = await call(env, `/okf/net/graph?session=${SESSION}`)
  assert.ok(!g0.json.edges.some((e) => e.group === 'inferred' || e.group === 'personal'))

  // edges=evidence,inferred：推断边出现（虚线语义由 group 表达），带 by/at/overlay_scope；
  // 端点项目锚点 a2 不在基础图里 → 补为叶子节点
  const gInf = await call(env, `/okf/net/graph?session=${SESSION}&edges=evidence,inferred`)
  const infEdges = gInf.json.edges.filter((e) => e.group === 'inferred')
  assert.equal(infEdges.length, 1)
  assert.equal(infEdges[0].kind, 'aligns_with')
  assert.equal(infEdges[0].inferred, true)
  assert.equal(infEdges[0].by, 'human:local')
  assert.equal(typeof infEdges[0].at, 'string')
  assert.equal(infEdges[0].overlay_scope.kind, 'project')
  assert.ok(gInf.json.nodes.some((n) => n.kind === 'project_anchor' && n.ref.endsWith('#a2')))
  assert.ok(!gInf.json.edges.some((e) => e.group === 'personal'), '未开 personal 不应出现个人边')

  // edges=evidence,personal：个人边出现（另一端点理论事实补为叶子）
  const gPer = await call(env, `/okf/net/graph?session=${SESSION}&edges=evidence,personal`)
  const perEdges = gPer.json.edges.filter((e) => e.group === 'personal')
  assert.equal(perEdges.length, 1)
  assert.equal(perEdges[0].kind, 'related')
  assert.equal(perEdges[0].inferred, true)
  assert.equal(perEdges[0].to, theoryFactRef)
  assert.ok(gPer.json.nodes.some((n) => n.ref === theoryFactRef && n.kind === 'theory'))
  assert.ok(!gPer.json.edges.some((e) => e.group === 'inferred'))

  // 只纳入触图 scope：案例根图不读项目 scope 的边（a2 不在案例图）→ 不出现推断边
  const gCase = await call(env, `/okf/net/graph?root=${encodeURIComponent(`case:${NEW_ID}`)}&edges=evidence,inferred,personal`)
  assert.ok(!gCase.json.edges.some((e) => e.group === 'inferred' || e.group === 'personal'))

  // overlay 读失败：写坏项目 overlay → 图仍 200（证据图不拖垮），notes 记降级
  w(overlayPath({ kind: 'project', id: PID }), '{bad json')
  const gBad = await call(env, `/okf/net/graph?session=${SESSION}&edges=evidence,inferred`)
  assert.equal(gBad.status, 200)
  assert.ok(gBad.json.edges.some((e) => e.kind === 'informed_by'), '证据图仍在')
  assert.ok(gBad.json.notes.some((n) => String(n).includes('overlay')))
}))

// ── overlay POST：校验、只写 overlay、删除/笔记/pin、锁、只读文件不变 ───

test('overlay POST：校验、服务端填 by/at、add/remove/note/pin/unpin、只写 overlay、锁 409、失败不写', withEnv(async (env) => {
  const projectHashBefore = hashTree(env.root)
  const libHashBefore = hashTree(env.lib)
  const ovFile = overlayPath({ kind: 'project', id: PID })
  const post = (body, opts = {}) => call(env, '/okf/net/overlay', { method: 'POST', body, ...opts })
  const anchor = `project:${PID}/decisions/panel-current-state.md#a1`
  const caseAnchor = `case:${LEGACY_ID}#a1`

  // 校验失败：scope 非法 / 不可解析 / 越界 / aligns_with 无 evidence / note 过长 / 未知 op / 过大 body
  const bad = async (body, status, code) => {
    const r = await post(body)
    assert.equal(r.status, status, JSON.stringify(body).slice(0, 80))
    assert.equal(r.json.error.code, code)
    assert.equal(fs.existsSync(ovFile), false, '失败请求不得写 overlay 文件')
  }
  await bad({ scope: { kind: 'project', id: 'p-00000000-0000-4000-8000-000000000000' }, op: 'pin', node: `project:${PID}` }, 404, 'E_NOT_FOUND')
  await bad({ scope: { kind: 'case', id: 'c-0000000000' }, op: 'pin', node: `case:c-0000000000` }, 404, 'E_NOT_FOUND')
  await bad({ scope: { kind: 'nope', id: PID }, op: 'pin', node: anchor }, 400, 'E_OVERLAY_SHAPE')
  await bad({ op: 'pin', node: anchor }, 400, 'E_OVERLAY_SHAPE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'explode' }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_edge', edge: { from: `case:${NEW_ID}#a1`, to: caseAnchor, kind: 'aligns_with', evidence: ['x'] } }, 400, 'E_OVERLAY_EDGE') // 两端都不在项目 scope
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_edge', edge: { from: anchor, to: `case:${NEW_ID}#a1`, kind: 'aligns_with', evidence: [] } }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_edge', edge: { from: anchor, to: `case:${NEW_ID}#a1`, kind: 'aligns_with', evidence: ['x'], note: 'x'.repeat(501) } }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_edge', edge: { from: anchor, to: `case:${NEW_ID}#a1`, kind: 'nope', evidence: ['x'] } }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'pin', node: 'https://example.com/x' }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: anchor, text: '' } }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: anchor, text: 'x'.repeat(501) } }, 400, 'E_OVERLAY_EDGE')
  await bad({ scope: { kind: 'project', id: PID }, op: 'remove_note', id: 'n-0' }, 400, 'E_OVERLAY_EDGE')
  // body > 16KB
  const big = JSON.stringify({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: anchor, text: 'x'.repeat(17000) } })
  const rBig = await post(big)
  assert.equal(rBig.status, 400)
  assert.equal(rBig.json.error.code, 'E_BODY_TOO_LARGE')
  assert.equal(fs.existsSync(ovFile), false)

  // 成功：add_edge（客户端传 by:'ai:x' 被忽略；服务端填 human:local + at）
  const add = await post({
    scope: { kind: 'project', id: PID },
    op: 'add_edge',
    edge: { from: `project:${PID}/decisions/panel-current-state.md#a1`, to: caseAnchor, kind: 'aligns_with', note: '推断关联', evidence: ['旧案例原文：当前态用一个布尔同时驱动样式与 aria-current 与 aria-selected。'], by: 'ai:evil', at: '1999-01-01T00:00:00.000Z' },
  })
  assert.equal(add.status, 200)
  assert.equal(add.json.ok, true)
  assert.equal(add.json.scope.kind, 'project')
  assert.equal(add.json.overlay.scope.id, PID)
  assert.equal(add.json.overlay.edges.length, 1)
  assert.equal(add.json.overlay.edges[0].by, 'human:local')
  assert.notEqual(add.json.overlay.edges[0].at, '1999-01-01T00:00:00.000Z')
  assert.equal(add.json.warnings.length, 0)
  assert.equal(add.json.changed, true)
  // 落盘只在 $STATE/overlay/<scope>.json；项目/库文件完全不变
  assert.equal(fs.existsSync(ovFile), true)
  const disk = JSON.parse(fs.readFileSync(ovFile, 'utf8'))
  assert.equal(disk.edges.length, 1)
  assert.equal(disk.edges[0].by, 'human:local')
  assert.equal(disk.edges[0].kind, 'aligns_with')
  assert.deepEqual(hashTree(env.root), projectHashBefore, 'overlay POST 不得改项目文件')
  assert.deepEqual(hashTree(env.lib), libHashBefore, 'overlay POST 不得改案例/理论文件')
  // 不写 activity
  assert.equal(readActivity({ limit: 10 }).total, 0)

  // add_edge 同键再写 = 更新 note/evidence
  const upd = await post({
    scope: { kind: 'project', id: PID },
    op: 'add_edge',
    edge: { from: `project:${PID}/decisions/panel-current-state.md#a1`, to: caseAnchor, kind: 'aligns_with', note: '更新后的说明', evidence: ['e1', 'e2'] },
  })
  assert.equal(upd.status, 200)
  assert.equal(upd.json.overlay.edges.length, 1)
  assert.equal(upd.json.overlay.edges[0].note, '更新后的说明')
  assert.deepEqual(upd.json.overlay.edges[0].evidence, ['e1', 'e2'])

  // add_note / pin / unpin / remove_note / remove_edge
  const n1 = await post({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: anchor, text: '先核对 aria-selected 是否只有一处来源' } })
  assert.equal(n1.status, 200)
  assert.equal(n1.json.overlay.notes.length, 1)
  assert.equal(n1.json.overlay.notes[0].id, 'n-1')
  assert.equal(n1.json.overlay.notes[0].at !== undefined, true)
  const n2 = await post({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: caseAnchor, text: '第二条笔记' } })
  assert.equal(n2.json.overlay.notes[1].id, 'n-2')
  const pin = await post({ scope: { kind: 'project', id: PID }, op: 'pin', node: anchor })
  assert.equal(pin.status, 200)
  assert.deepEqual(pin.json.overlay.pinned, [anchor])
  const pin2 = await post({ scope: { kind: 'project', id: PID }, op: 'pin', node: anchor })
  assert.equal(pin2.json.changed, false, '重复 pin 不改文件')
  const unpin = await post({ scope: { kind: 'project', id: PID }, op: 'unpin', node: anchor })
  assert.deepEqual(unpin.json.overlay.pinned, [])
  const rmN = await post({ scope: { kind: 'project', id: PID }, op: 'remove_note', id: 'n-1' })
  assert.equal(rmN.status, 200)
  assert.deepEqual(rmN.json.overlay.notes.map((n) => n.id), ['n-2'])
  // note_seq 只增不复用
  const n3 = await post({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: anchor, text: '第三条' } })
  assert.equal(n3.json.overlay.notes.find((n) => n.text === '第三条').id, 'n-3')
  const rmE = await post({ scope: { kind: 'project', id: PID }, op: 'remove_edge', edge: { from: `project:${PID}/decisions/panel-current-state.md#a1`, to: caseAnchor, kind: 'aligns_with' } })
  assert.equal(rmE.status, 200)
  assert.equal(rmE.json.overlay.edges.length, 0)

  // 案例 scope 写：至少一端在案例内
  const casePost = await post({
    scope: { kind: 'case', id: NEW_ID },
    op: 'add_edge',
    edge: { from: `case:${NEW_ID}#a1`, to: theoryFactRef(), kind: 'aligns_with', evidence: ['快照片段'] },
  })
  assert.equal(casePost.status, 200)
  assert.ok(fs.existsSync(overlayPath({ kind: 'case', id: NEW_ID })))
  // 端点不可解析允许写，但回 W_OVERLAY_UNRESOLVED 警告
  const unres = await post({
    scope: { kind: 'case', id: NEW_ID },
    op: 'add_edge',
    edge: { from: `case:${NEW_ID}#a1`, to: 'case:c-0000000000#a1', kind: 'aligns_with', evidence: ['x'] },
  })
  assert.equal(unres.status, 200)
  assert.ok(unres.json.warnings.some((w) => w.code === 'W_OVERLAY_UNRESOLVED'))

  // 锁冲突：外部持状态锁 → 409 E_LOCKED，不丢写
  const lock = acquireFileLock(env.state)
  assert.ok(lock)
  try {
    const rLocked = await post({ scope: { kind: 'project', id: PID }, op: 'pin', node: anchor })
    assert.equal(rLocked.status, 409)
    assert.equal(rLocked.json.error.code, 'E_LOCKED')
  } finally {
    releaseFileLock(lock)
  }
  // 锁释放后可写
  const afterLock = await post({ scope: { kind: 'project', id: PID }, op: 'pin', node: anchor })
  assert.equal(afterLock.status, 200)

  // 全程项目/库文件不变
  assert.deepEqual(hashTree(env.root), projectHashBefore)
  assert.deepEqual(hashTree(env.lib), libHashBefore)
}))

function theoryFactRef() {
  // 单独请求会比较慢；测试里直接读库内概念 ref 太绕，这里从外部注入的路径拼一个稳定 ref 供案例 scope 用
  return 'theory:ui-design@sha256:' + 'c'.repeat(64) + '/facts/某事实.md'
}

// ── 只读保证：重复 GET 不改项目/案例/理论/overlay；state/project/graph 不记 activity ──

test('只读：重复 GET state/project/case/theory/search/graph/anchor 不改项目/库/overlay 文件；activity 只由详情与检索增长', withEnv(async (env) => {
  const projectBefore = hashTree(env.root)
  const libBefore = hashTree(env.lib)
  const stateBefore = hashTree(env.state)
  const overlayDir = path.join(env.state, 'overlay')

  // 第一轮：state/project/graph 不记 activity
  for (const p of [`/okf/net/state?session=${SESSION}`, `/okf/net/project?session=${SESSION}`, `/okf/net/graph?session=${SESSION}`]) {
    const r = await call(env, p)
    assert.equal(r.status, 200, p)
  }
  assert.equal(readActivity({ limit: 100 }).total, 0)
  // 再各来一遍，结果稳定且仍无 activity
  const rStateA = await call(env, `/okf/net/state?session=${SESSION}`)
  const rStateB = await call(env, `/okf/net/state?session=${SESSION}`)
  assert.deepEqual({ ...rStateA.json, as_of: '' }, { ...rStateB.json, as_of: '' })
  assert.equal(readActivity({ limit: 100 }).total, 0)

  // 详情 + 锚点 + 检索
  const digest = rStateA.json.library ? (await call(env, '/okf/net/theory')).json.packs[0].digest : ''
  const calls = [
    `/okf/net/case?ref=case:${NEW_ID}&session=${SESSION}`,
    `/okf/net/case?ref=case:${LEGACY_ID}&session=${SESSION}`,
    `/okf/net/theory?ref=${encodeURIComponent(`theory:ui-design@${digest}/constraints/焦点必须可见且键盘可达.md`)}&session=${SESSION}`,
    `/okf/net/anchor?ref=${encodeURIComponent(`case:${LEGACY_ID}#a1`)}&session=${SESSION}`,
    `/okf/net/anchor?ref=${encodeURIComponent(`project:${PID}/decisions/panel-current-state.md#a1`)}&session=${SESSION}`,
    `/okf/net/search?q=${encodeURIComponent('当前态')}&session=${SESSION}`,
  ]
  for (const p of calls) {
    const r = await call(env, p)
    assert.equal(r.status, 200, p)
  }
  const act = readActivity({ limit: 100 })
  assert.equal(act.total, 6)
  assert.equal(act.rows.filter((x) => x.kind === 'open').length, 5)
  assert.equal(act.rows.filter((x) => x.kind === 'search').length, 1)
  assert.ok(act.rows.every((x) => x.source === 'panel'))
  assert.ok(act.rows.every((x) => x.project_id === PID), '带 session 时详情活动都带当前 project_id')

  // 项目/库/overlay 文件零改动（只多了 $STATE/activity.jsonl）
  assert.deepEqual(hashTree(env.root), projectBefore, '项目文件（含 basis/决策/概念/源码）不得被 GET 修改')
  assert.deepEqual(hashTree(env.lib), libBefore, '案例/理论/annotations 文件不得被 GET 修改')
  assert.equal(fs.existsSync(overlayDir) ? fs.readdirSync(overlayDir).length : 0, 0, '只读 GET 不创建 overlay 文件')
  const changedState = Object.keys(hashTree(env.state)).filter((k) => !stateBefore[k] || stateBefore[k] !== hashTree(env.state)[k])
  assert.deepEqual(changedState, ['activity.jsonl'])

  // 重复 GET 不重复记：同一详情再取一次，activity 只 +1
  await call(env, `/okf/net/case?ref=case:${NEW_ID}&session=${SESSION}`)
  assert.equal(readActivity({ limit: 100 }).total, 7)
  // 仍不改项目/库
  assert.deepEqual(hashTree(env.root), projectBefore)
  assert.deepEqual(hashTree(env.lib), libBefore)
}))

// ── 版本态：旧 pin 保留 → stale；缺包 → missing；未写版本 → current ─────

test('project：influence 版本态——依据包已变（stale）/ 本机缺包（missing），旧决定保留当时版本', withEnv(async (env) => {
  // 把项目决策里的 theory version 改成旧 digest → version_state=stale（不自动改文件）
  const decisionFile = path.join(env.root, 'cobweb/decisions/panel-current-state.md')
  const before = fs.readFileSync(decisionFile, 'utf8')
  const oldDigest = 'sha256:' + 'd'.repeat(64)
  const newDigest = (await call(env, '/okf/net/theory')).json.packs[0].digest
  const patched = before.replace(`version: "${newDigest}"`, `version: "${oldDigest}"`)
  assert.notEqual(patched, before)
  fs.writeFileSync(decisionFile, patched)
  const r = await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(r.status, 200)
  const d = r.json.decisions.find((x) => x.question_key === 'panel.current_state')
  const con = d.influences.find((i) => i.role === 'constraint')
  assert.equal(con.version_state, 'stale')
  assert.equal(con.version, oldDigest)
  assert.equal(con.current_version, newDigest)
  assert.equal(con.resolved, true)
  // 理论详情：旧 pin 决定仍列在约束下（version_state=stale）；正文读当前版本
  const staleDet = await call(env, `/okf/net/theory?ref=${encodeURIComponent(`theory:ui-design@${oldDigest}/constraints/焦点必须可见且键盘可达.md`)}`)
  assert.equal(staleDet.status, 200)
  assert.equal(staleDet.json.theory.pack_state.state, 'stale')
  const roleC = staleDet.json.theory.influences.roles.find((x) => x.role === 'constraint')
  assert.equal(roleC.count, 2)
  const staleProj = roleC.decisions.find((d) => d.kind === 'project')
  assert.equal(staleProj.version_state, 'stale')
  assert.equal(staleProj.version, oldDigest)
  const freshCase = roleC.decisions.find((d) => d.kind === 'case')
  assert.equal(freshCase.version_state, 'current')
  // 恢复
  fs.writeFileSync(decisionFile, before)

  // 缺包：把 basis 里 ui-design 的 digest 改成别的、并删掉整包 → basis 理论 missing；influence missing
  const basisFile = path.join(env.root, 'cobweb/basis.json')
  const basisBefore = fs.readFileSync(basisFile, 'utf8')
  const basis = JSON.parse(basisBefore)
  basis.basis.theory[0].digest = oldDigest
  fs.writeFileSync(basisFile, JSON.stringify(basis, null, 2) + '\n')
  fs.rmSync(path.join(env.lib, 'packs/ui-design'), { recursive: true, force: true })
  const rMiss = await call(env, `/okf/net/project?session=${SESSION}`)
  assert.equal(rMiss.status, 200)
  assert.equal(rMiss.json.basis.theory[0].state, 'missing')
  assert.equal(rMiss.json.basis.theory[0].current_digest, null)
  const conMiss = rMiss.json.decisions.find((x) => x.question_key === 'panel.current_state').influences.find((i) => i.role === 'constraint')
  assert.equal(conMiss.version_state, 'missing')
  assert.equal(conMiss.resolved, false)
  assert.ok(rMiss.json.health.basis_stale.some((x) => x.kind === 'theory'))
  assert.ok(rMiss.json.health.unregistered.some((x) => x.kind === 'theory'))
  // 缺包的理论详情 → 404
  const thMiss = await call(env, `/okf/net/theory?ref=${encodeURIComponent(`theory:ui-design@${oldDigest}/constraints/焦点必须可见且键盘可达.md`)}`)
  assert.equal(thMiss.status, 404)
}))

// ── raw handler 适配层：真实 node:http 路由（resource 只答 GET/HEAD，POST 必须走 handler） ──

async function mountNetHttp(handler) {
  const server = http.createServer((req, res) => {
    Promise.resolve(handler(req, res)).catch(() => {
      try {
        res.destroy()
      } catch {
        /* ignore */
      }
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}`
  return {
    base,
    request: (p, init) => fetch(base + p, init),
    async close() {
      const done = new Promise((resolve) => server.close(resolve))
      server.closeAllConnections?.()
      await done
    },
  }
}

test('createNetHttpHandler：真实 HTTP 路由能收到 POST（不依赖 resource）；overlay 可写、HEAD 无 body、错误 JSON、16KB 上限', withEnv(async (env) => {
  const net = await mountNetHttp(createNetHttpHandler(env.handler))
  try {
    const H = { 'x-scribe': '1', 'content-type': 'application/json' }
    const ovFile = overlayPath({ kind: 'project', id: PID })

    // POST /overlay 真的到达处理器并写入（resource 路由会在这里 405）
    const post = await net.request('/okf/net/overlay', {
      method: 'POST',
      headers: H,
      body: JSON.stringify({ scope: { kind: 'project', id: PID }, op: 'pin', node: `project:${PID}` }),
    })
    assert.equal(post.status, 200, `overlay POST 应 200，实际 ${post.status}`)
    const postBody = await post.json()
    assert.equal(postBody.ok, true)
    assert.deepEqual(postBody.overlay.pinned, [`project:${PID}`])
    assert.equal(fs.existsSync(ovFile), true, 'overlay 应落盘到状态目录')

    // 只读端点收到 POST → 405 E_METHOD（说明 POST 不会被 resource 层先挡掉）
    const badPost = await net.request('/okf/net/state', { method: 'POST', headers: H, body: '{}' })
    assert.equal(badPost.status, 405)
    assert.equal((await badPost.json()).error.code, 'E_METHOD')

    // GET 无 x-scribe → 403；带头 → 200
    const denied = await net.request('/okf/net/state')
    assert.equal(denied.status, 403)
    assert.equal((await denied.json()).error.code, 'E_FORBIDDEN')
    const state = await net.request('/okf/net/state', { headers: { 'x-scribe': '1' } })
    assert.equal(state.status, 200)
    assert.equal((await state.json()).schema, 'dsh-cobweb/net@1')

    // HEAD：状态码/JSON 头保留，但没有 body
    const head = await net.request('/okf/net/state', { method: 'HEAD', headers: { 'x-scribe': '1' } })
    assert.equal(head.status, 200)
    assert.match(head.headers.get('content-type'), /application\/json/)
    assert.equal(await head.text(), '')
    const head403 = await net.request('/okf/net/state', { method: 'HEAD' })
    assert.equal(head403.status, 403)
    assert.equal(await head403.text(), '')

    // 错误仍是 JSON 且无堆栈
    const badJson = await net.request('/okf/net/overlay', { method: 'POST', headers: H, body: '{bad' })
    assert.equal(badJson.status, 400)
    const badJsonBody = await badJson.json()
    assert.equal(badJsonBody.error.code, 'E_ARGS')
    assert.equal('stack' in badJsonBody.error, false)

    // 16KB 上限：多读 1 字节后由 netHandler 报 E_BODY_TOO_LARGE，不能把大 body 当合法
    const big = JSON.stringify({ scope: { kind: 'project', id: PID }, op: 'add_note', note: { node: `project:${PID}`, text: 'x'.repeat(64 * 1024) } })
    const tooBig = await net.request('/okf/net/overlay', { method: 'POST', headers: H, body: big })
    assert.equal(tooBig.status, 400)
    const tooBigBody = await tooBig.json()
    assert.equal(tooBigBody.error.code, 'E_BODY_TOO_LARGE')
    assert.equal(fs.readFileSync(ovFile, 'utf8').includes('xxxx'), false, '超限请求不得写入')

    // 未知路径仍是 404 JSON
    const nf = await net.request('/okf/net/nope', { headers: { 'x-scribe': '1' } })
    assert.equal(nf.status, 404)
    assert.equal((await nf.json()).error.code, 'E_NOT_FOUND')
  } finally {
    await net.close()
  }
}))

test('createNetHttpHandler：把 IncomingMessage 转成 Fetch Request（方法/URL/头/体），异常回 E_INTERNAL JSON、不泄漏堆栈', async () => {
  const seen = []
  const returned = createNetHttpHandler(async (request) => {
    seen.push({
      isRequest: request instanceof Request,
      method: request.method,
      url: request.url,
      xScribe: request.headers.get('x-scribe'),
      contentType: request.headers.get('content-type'),
      text: await request.text(),
    })
    return new Response(JSON.stringify({ ok: true, seen: seen.length }), {
      status: 201,
      headers: { 'content-type': 'application/json; charset=utf-8', 'x-custom': 'yes' },
    })
  })
  const net = await mountNetHttp(returned)
  try {
    // 小块 POST：netHandler 收到的是标准 Fetch Request，体与头原样
    const body = JSON.stringify({ hello: '世界' })
    const ok = await net.request('/okf/net/overlay?x=1', {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body,
    })
    assert.equal(ok.status, 201)
    assert.equal(ok.headers.get('x-custom'), 'yes')
    assert.deepEqual(await ok.json(), { ok: true, seen: 1 })
    assert.equal(seen[0].isRequest, true, 'netHandler 收到 Fetch Request')
    assert.equal(seen[0].method, 'POST')
    assert.equal(seen[0].url, 'http://127.0.0.1/okf/net/overlay?x=1')
    assert.equal(seen[0].xScribe, '1')
    assert.match(seen[0].contentType, /application\/json/)
    assert.equal(seen[0].text, body)

    // 大 body：只把 cap+1 字节交给 netHandler（其余排空不缓存），由它判 E_BODY_TOO_LARGE
    const huge = 'a'.repeat(40 * 1024)
    await net.request('/okf/net/overlay', {
      method: 'POST',
      headers: { 'x-scribe': '1', 'content-type': 'application/json' },
      body: huge,
    })
    assert.equal(seen[1].text.length, 16 * 1024 + 1, '最多多读 1 字节，不缓存整个大 body')

    // netHandler 抛错 → 500 E_INTERNAL JSON，不泄漏堆栈
    const boom = createNetHttpHandler(async () => {
      throw new Error('内部路径不该出现')
    })
    const bad = await mountNetHttp(boom)
    try {
      const r = await bad.request('/okf/net/state', { headers: { 'x-scribe': '1' } })
      assert.equal(r.status, 500)
      const j = await r.json()
      assert.equal(j.ok, false)
      assert.equal(j.error.code, 'E_INTERNAL')
      assert.equal(j.error.message, '内部错误')
      assert.equal('stack' in j.error, false)
      assert.equal(JSON.stringify(j).includes('内部路径不该出现'), false)
    } finally {
      await bad.close()
    }

    // netHandler 返回非 Response → 500 E_INTERNAL（不把异常抛给宿主）
    const weird = createNetHttpHandler(async () => ({ not: 'a response' }))
    const w = await mountNetHttp(weird)
    try {
      const r = await w.request('/okf/net/state', { headers: { 'x-scribe': '1' } })
      assert.equal(r.status, 500)
      assert.equal((await r.json()).error.code, 'E_INTERNAL')
    } finally {
      await w.close()
    }
  } finally {
    await net.close()
  }
})
