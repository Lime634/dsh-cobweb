import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import * as state from '../src/cobweb/state.js'
import * as overlay from '../src/cobweb/overlay.js'
import { acquireFileLock, releaseFileLock } from '../src/lock.js'
import { legacyCaseId, packDigest } from '../src/cobweb/ids.js'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURES = path.join(REPO, 'docs/plans/fixtures')
const PID = 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c'
const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))

function w(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function withState(fn) {
  return async () => {
    const oldEnv = process.env.DSH_COBWEB_STATE_DIR
    const oldXdg = process.env.XDG_STATE_HOME
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'net-state-'))
    process.env.DSH_COBWEB_STATE_DIR = dir
    try {
      await fn(dir)
    } finally {
      if (oldEnv === undefined) delete process.env.DSH_COBWEB_STATE_DIR
      else process.env.DSH_COBWEB_STATE_DIR = oldEnv
      if (oldXdg === undefined) delete process.env.XDG_STATE_HOME
      else process.env.XDG_STATE_HOME = oldXdg
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
}

test('stateDir：$DSH_COBWEB_STATE_DIR → $XDG_STATE_HOME/dsh-cobweb → ~/.local/state/dsh-cobweb', () => {
  const saved = { a: process.env.DSH_COBWEB_STATE_DIR, b: process.env.XDG_STATE_HOME }
  try {
    process.env.DSH_COBWEB_STATE_DIR = '/tmp/x-state'
    process.env.XDG_STATE_HOME = '/tmp/xdg'
    assert.equal(state.stateDir(), path.resolve('/tmp/x-state'))
    delete process.env.DSH_COBWEB_STATE_DIR
    assert.equal(state.stateDir(), path.join(path.resolve('/tmp/xdg'), 'dsh-cobweb'))
    delete process.env.XDG_STATE_HOME
    assert.equal(state.stateDir(), path.join(os.homedir(), '.local', 'state', 'dsh-cobweb'))
    assert.equal(state.activityPath(), path.join(state.stateDir(), 'activity.jsonl'))
    assert.equal(state.activityArchivePath(), path.join(state.stateDir(), 'activity.1.jsonl'))
    assert.equal(state.overlayDirPath(), path.join(state.stateDir(), 'overlay'))
    assert.equal(state.registryPath(), path.join(state.stateDir(), 'projects.json'))
    assert.equal(state.casesRegistryPath(), path.join(state.stateDir(), 'cases.json'))
  } finally {
    if (saved.a === undefined) delete process.env.DSH_COBWEB_STATE_DIR
    else process.env.DSH_COBWEB_STATE_DIR = saved.a
    if (saved.b === undefined) delete process.env.XDG_STATE_HOME
    else process.env.XDG_STATE_HOME = saved.b
  }
})

test('registry / bindings / cases registry：读写、缺失、损坏、形状校验；读不建目录', withState(async (dir) => {
  // 缺失：不建目录、不报错
  const r0 = state.readRegistry()
  assert.equal(r0.ok, true)
  assert.equal(r0.present, false)
  assert.deepEqual(r0.registry.projects, [])
  assert.equal(fs.existsSync(state.registryPath()), false)
  const b0 = state.readBindings()
  assert.equal(b0.present, false)
  assert.deepEqual(b0.bindings, { schema: state.BINDINGS_SCHEMA, sessions: {}, default: null })
  const c0 = state.readCasesRegistry()
  assert.equal(c0.present, false)

  // 写 → 读
  const reg = {
    schema: state.PROJECTS_SCHEMA,
    projects: [{ project_id: PID, name: 'dsh-cobweb', roots: ['/tmp/a', '/tmp/b'], created_at: '2026-12-19T11:00:00.000Z', last_used_at: '2026-12-19T12:00:00.000Z' }],
  }
  state.writeRegistry(reg)
  assert.equal(state.readRegistry().ok, true)
  assert.deepEqual(state.readRegistry().registry, reg)
  // 数组也接受（自动包 schema）
  state.writeRegistry(reg.projects)
  assert.equal(state.readRegistry().registry.schema, state.PROJECTS_SCHEMA)
  // 非法形状：写抛错、读返回 E_STATE_SCHEMA
  assert.throws(() => state.writeRegistry({ schema: 'wrong', projects: [] }), (e) => e.code === 'E_STATE_SCHEMA' && Array.isArray(e.issues))
  assert.throws(() => state.writeRegistry({ schema: state.PROJECTS_SCHEMA, projects: [{ project_id: 'p-bad', name: 'x', roots: ['/tmp/a'] }] }), /E_STATE_SCHEMA/)
  w(state.registryPath(), JSON.stringify({ schema: state.PROJECTS_SCHEMA, projects: [{ project_id: PID, name: 'x', roots: ['relative/path'] }] }))
  const rBad = state.readRegistry()
  assert.equal(rBad.ok, false)
  assert.equal(rBad.issues[0].code, 'E_STATE_SCHEMA')
  // 坏 JSON
  w(state.registryPath(), '{bad')
  const rJson = state.readRegistry()
  assert.equal(rJson.ok, false)
  assert.equal(rJson.present, true)
  assert.equal(rJson.issues[0].code, 'E_STATE_JSON')
  assert.deepEqual(rJson.registry.projects, [])

  // bindings
  const b = {
    schema: state.BINDINGS_SCHEMA,
    sessions: { 's-1': { project_id: PID, root: '/tmp/a', at: '2026-12-19T12:00:00.000Z' }, 's-2': { project_id: PID, root: '/tmp/b', at: '2026-12-19T12:01:00.000Z' } },
    default: { project_id: PID, root: '/tmp/a', at: '2026-12-19T12:00:00.000Z' },
  }
  state.writeBindings(b)
  assert.deepEqual(state.readBindings().bindings, b)
  assert.throws(() => state.writeBindings({ schema: state.BINDINGS_SCHEMA, sessions: { s: { project_id: PID, root: 'relative', at: '2026-12-19T12:00:00.000Z' } }, default: null }), /E_STATE_SCHEMA/)
  // 未知字段保留（前向兼容）
  state.writeBindings({ schema: state.BINDINGS_SCHEMA, sessions: {}, default: null, extra: 1 })
  assert.equal(state.readBindings().ok, true)
  assert.throws(() => state.writeBindings({ schema: state.BINDINGS_SCHEMA, sessions: { s: { project_id: PID, root: '/tmp/a', at: 'not-time' } }, default: null }), /E_STATE_SCHEMA/)
  w(state.bindingsPath(), JSON.stringify({ schema: state.BINDINGS_SCHEMA, sessions: {}, default: { project_id: 'bad', root: '/tmp/a', at: '2026-12-19T12:00:00.000Z' } }))
  const bBad = state.readBindings()
  assert.equal(bBad.ok, false)
  assert.equal(bBad.issues.some((i) => i.code === 'E_STATE_SCHEMA'), true)
  w(state.bindingsPath(), 'not-json')
  assert.equal(state.readBindings().issues[0].code, 'E_STATE_JSON')

  // cases registry
  const cr = { schema: state.CASES_SCHEMA, cases: [{ case_id: 'c-aaaaaaaaaa', root: '/tmp/ext', legacy_ref: null, title: '外部', registered_at: '2026-12-19T12:00:00.000Z' }] }
  state.writeCasesRegistry(cr)
  assert.deepEqual(state.readCasesRegistry().registry, cr)
  assert.throws(() => state.writeCasesRegistry({ schema: state.CASES_SCHEMA, cases: [{ case_id: 'bad', root: null }] }), (e) => e.code === 'E_CASE_REGISTRY')
  w(state.casesRegistryPath(), '{"schema":"dsh-cobweb/cases@1","cases":[]')
  const crBad = state.readCasesRegistry()
  assert.equal(crBad.ok, false)
  assert.equal(crBad.issues[0].code, 'E_CASE_REGISTRY')
}))

test('activity：append/read/summarize、refs 净化、坏行容忍、2MiB 滚动一次', withState(async () => {
  assert.equal(state.readActivity().total, 0)
  assert.deepEqual(state.readActivity(), { rows: [], total: 0 })

  // 非法入口 → false，不写
  assert.equal(state.appendActivity({ kind: 'write', scope: 'all', source: 'tool' }), false)
  assert.equal(state.appendActivity({ kind: 'find', scope: 'nope', source: 'tool' }), false)
  assert.equal(state.appendActivity({ kind: 'find', scope: 'all', source: 'cron' }), false)
  assert.equal(state.appendActivity({ kind: 'find', scope: 'all', source: 'tool', project_id: 'p-bad' }), false)
  assert.equal(state.appendActivity(null), false)
  assert.equal(fs.existsSync(state.activityPath()), false)

  const t1 = '2026-12-19T12:00:00.000Z'
  const t2 = '2026-12-19T12:01:00.000Z'
  const t3 = '2026-12-19T12:02:00.000Z'
  assert.equal(
    state.appendActivity(
      { kind: 'find', scope: 'all', source: 'tool', ts: t1, query: '当前态', refs: ['case:c-5bff981336#a1', '/abs/path', 'case:c-5bff981336#a1', 'theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md'] },
      { now: new Date('2026-12-19T13:00:00.000Z') },
    ),
    true,
  )
  state.appendActivity({ kind: 'open', scope: 'case', source: 'panel', ts: t2, project_id: PID, case_id: 'c-5bff981336', refs: ['case:c-5bff981336#a1'] })
  state.appendActivity({ kind: 'search', scope: 'project', source: 'command', ts: t3, project_id: PID, query: '基线' }) // 无 refs

  const all = state.readActivity()
  assert.equal(all.total, 3)
  assert.deepEqual(all.rows.map((r) => r.kind), ['find', 'open', 'search'])
  assert.deepEqual(all.rows[0].refs, ['case:c-5bff981336#a1', 'theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md']) // 绝对路径被丢弃、去重
  assert.equal('project_id' in all.rows[0], false)
  assert.equal(all.rows[1].case_id, 'c-5bff981336')
  // limit 取最近 N 条；total 仍是过滤后总数
  const lim = state.readActivity({ limit: 2 })
  assert.equal(lim.total, 3)
  assert.deepEqual(lim.rows.map((r) => r.kind), ['open', 'search'])
  // projectId / since 过滤
  assert.deepEqual(state.readActivity({ projectId: PID }).rows.map((r) => r.kind), ['open', 'search'])
  assert.equal(state.readActivity({ projectId: PID, limit: 1 }).rows[0].kind, 'search')
  assert.deepEqual(state.readActivity({ since: t2 }).rows.map((r) => r.kind), ['open', 'search'])
  assert.equal(state.readActivity({ projectId: 'p-00000000-0000-4000-8000-000000000000' }).total, 0)

  // 坏行跳过不崩（半截 JSON、缺字段行）
  fs.appendFileSync(state.activityPath(), '{half line\n{"ts":"bad"}\n')
  assert.equal(state.readActivity().total, 3)

  // summarize：byRef count/last_ts/kinds/sources；byKind；total；无 refs 的不进 byRef
  const s = state.summarizeActivity({})
  assert.equal(s.total, 3)
  assert.deepEqual(s.byKind, { find: 1, open: 1, search: 1 })
  assert.deepEqual(s.bySource, { tool: 1, panel: 1, command: 1 })
  const refSlot = s.byRef['case:c-5bff981336#a1']
  assert.equal(refSlot.count, 2)
  assert.equal(refSlot.last_ts, t2)
  assert.deepEqual(refSlot.kinds, { find: 1, open: 1 })
  assert.deepEqual(refSlot.sources, { tool: 1, panel: 1 })
  assert.equal(s.byRef['theory:ui-design@sha256:' + 'a'.repeat(64) + '/x.md'].count, 1)
  assert.equal(Object.keys(s.byRef).length, 2)
  const sp = state.summarizeActivity({ projectId: PID })
  assert.equal(sp.total, 2)
  assert.equal(sp.byRef['case:c-5bff981336#a1'].count, 1) // 只算面板那条

  // 2 MiB 滚动：旧档 → activity.1.jsonl（只留 1 份），新文件重开；不丢新行
  const big = []
  const pad = 'x'.repeat(220)
  for (let i = 0; i < 11000; i++) {
    big.push(JSON.stringify({ ts: t3, kind: 'find', scope: 'all', source: 'tool', query: pad, refs: ['case:c-5bff981336#a1'] }))
  }
  fs.writeFileSync(state.activityPath(), big.join('\n') + '\n')
  const before = fs.statSync(state.activityPath()).size
  assert.ok(before >= 2 * 1024 * 1024, `预置文件应 ≥2MiB（实际 ${before}）`)
  assert.equal(state.appendActivity({ kind: 'open', scope: 'all', source: 'tool', ts: t3, query: 'after-roll' }), true)
  assert.equal(fs.existsSync(state.activityArchivePath()), true)
  assert.equal(fs.statSync(state.activityArchivePath()).size, before)
  assert.equal(state.readActivity().total, 1)
  assert.equal(state.readActivity().rows[0].query, 'after-roll')
  // 再滚一次：仍只有一份旧档，新档是上一轮的 activity
  fs.writeFileSync(state.activityPath(), big.join('\n') + '\n')
  assert.equal(state.appendActivity({ kind: 'find', scope: 'all', source: 'tool', ts: t3, query: 'after-roll-2' }), true)
  assert.equal(state.readActivity().total, 1)
  assert.equal(state.readActivity().rows[0].query, 'after-roll-2')
  assert.ok(fs.existsSync(state.activityArchivePath()))
}))

test('overlay：路径/校验（fixture 正例 + 反例 + W_OVERLAY_SCOPE/W_OVERLAY_UNRESOLVED）/overlayFor 过滤', withState(async (dir) => {
  const scope = { kind: 'project', id: PID }
  assert.equal(overlay.overlayPath(scope), path.join(dir, 'overlay', `project-${PID}.json`))
  assert.equal(overlay.overlayPath(`project:${PID}`), path.join(dir, 'overlay', `project-${PID}.json`))
  assert.throws(() => overlay.overlayPath({ kind: 'project', id: 'p-bad' }), (e) => e.code === 'E_OVERLAY_SHAPE')
  assert.throws(() => overlay.overlayPath({ kind: 'case', id: 'nope' }), (e) => e.code === 'E_OVERLAY_SHAPE')
  assert.equal(overlay.overlayPath({ kind: 'case', id: 'c-5bff981336' }), path.join(dir, 'overlay', 'case-c-5bff981336.json'))
  assert.equal(overlay.overlayPath({ kind: 'theory', id: 'ui-design' }), path.join(dir, 'overlay', 'theory-ui-design.json'))

  const fixture = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'overlay.json'), 'utf8'))
  const v = overlay.validateOverlay(fixture)
  assert.equal(v.ok, true, JSON.stringify(v.issues))
  assert.deepEqual(v.issues, [])

  const clone = () => JSON.parse(JSON.stringify(fixture))
  const check = (mutate, code, level = 'FAIL', opts = {}) => {
    const o = clone()
    mutate(o)
    const r = overlay.validateOverlay(o, opts)
    assert.equal(has(r.issues, code, level), true, `${code} 期望；实际 ${JSON.stringify(r.issues.map((i) => [i.level, i.code, i.message.slice(0, 40)]))}`)
    if (level === 'FAIL') assert.equal(r.ok, false)
    return r
  }
  const has = (issues, code, level) => issues.some((i) => i.code === code && (!level || i.level === level))

  // 顶层形状
  check((o) => (o.schema = 'x'), 'E_OVERLAY_SHAPE')
  check((o) => (o.scope = { kind: 'project', id: 'p-bad' }), 'E_OVERLAY_SHAPE')
  check((o) => (o.updated_at = 'not-time'), 'E_OVERLAY_SHAPE')
  check((o) => (o.note_seq = -1), 'E_OVERLAY_SHAPE')
  check((o) => (o.edges = {}), 'E_OVERLAY_SHAPE')
  // 边：对齐必须带非空 evidence；related 可无；by/at 必填；端点语法；scope 至少一端
  check((o) => delete o.edges[0].evidence, 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].evidence = []), 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].evidence = ['  ']), 'E_OVERLAY_EDGE')
  // related 无 evidence 合法
  {
    const o = clone()
    delete o.edges[1].evidence
    assert.equal(overlay.validateOverlay(o).ok, true)
  }
  check((o) => delete o.edges[0].by, 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].by = 'owner'), 'E_OVERLAY_EDGE')
  check((o) => delete o.edges[0].at, 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].from = 'https://example.com/x'), 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].from = 'artifact:x'), 'E_OVERLAY_EDGE')
  check((o) => (o.edges[0].kind = 'other'), 'E_OVERLAY_EDGE')
  // 笔记：id 格式/重复/超过 note_seq、node、text、at
  check((o) => (o.notes[0].id = 'note-1'), 'E_OVERLAY_EDGE')
  check((o) => (o.notes[1].id = 'n-1'), 'E_OVERLAY_EDGE')
  check((o) => (o.note_seq = 1), 'E_OVERLAY_EDGE') // n-2 > note_seq
  check((o) => (o.notes[0].node = 'not a ref'), 'E_OVERLAY_EDGE')
  check((o) => (o.notes[0].text = ''), 'E_OVERLAY_EDGE')
  check((o) => (o.notes[0].at = 'x'), 'E_OVERLAY_EDGE')
  check((o) => (o.notes[0].by = 'human'), 'E_OVERLAY_EDGE')
  // 置顶
  check((o) => (o.pinned[0] = 'https://example.com/x'), 'E_OVERLAY_EDGE')

  // W_OVERLAY_SCOPE：旧文件里边两端都不在 scope → 只 WARN
  const outScope = clone()
  outScope.edges.push({
    from: 'case:c-5bff981336#a1',
    to: 'theory:ui-design@sha256:' + 'a'.repeat(64) + '/facts/x.md',
    kind: 'related',
    by: 'human:owner',
    at: '2026-12-19T12:25:00.000Z',
  })
  const ws = overlay.validateOverlay(outScope, { scope })
  assert.equal(ws.ok, true)
  assert.equal(has(ws.issues, 'W_OVERLAY_SCOPE', 'WARN'), true)

  // W_OVERLAY_UNRESOLVED：给了 ctx 但节点本机不可解析 → WARN，保留
  const unres = overlay.validateOverlay(fixture, { scope, ctx: { projects: [], casesRegistry: null, libraryDir: '' } })
  assert.equal(unres.ok, true)
  assert.ok(unres.issues.filter((i) => i.code === 'W_OVERLAY_UNRESOLVED').length >= 3)
  assert.equal(unres.issues.every((i) => i.level === 'WARN'), true)

  // overlayFor：缺失 → 空 overlay；越界边保留在磁盘但不展示；坏文件 → E_OVERLAY_SHAPE
  const empty = overlay.overlayFor(scope)
  assert.deepEqual(empty.overlay.edges, [])
  assert.deepEqual(empty.overlay.notes, [])
  assert.equal(empty.overlay.note_seq, 0)
  assert.equal(empty.issues.length, 0)
  w(overlay.overlayPath(scope), JSON.stringify(outScope, null, 2))
  const got = overlay.overlayFor(scope)
  assert.equal(got.overlay.edges.length, 2) // 越界边不展示
  assert.equal(got.overlay.notes.length, 2)
  assert.equal(got.overlay.pinned.length, 2)
  assert.equal(has(got.issues, 'W_OVERLAY_SCOPE', 'WARN'), true)
  w(overlay.overlayPath(scope), '{bad')
  const bad = overlay.overlayFor(scope)
  assert.equal(has(bad.issues, 'E_OVERLAY_SHAPE', 'FAIL'), true)
  assert.deepEqual(bad.overlay.edges, [])
}))

test('appendOverlayOp：add/remove 边与笔记、pin/unpin、note_seq 不复用、scope 校验、E_NOT_FOUND、越界拒绝、E_LOCKED、坏文件不覆盖', withState(async (dir) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'net-ov-env-'))
  const root = path.join(tmp, 'proj')
  const lib = path.join(tmp, 'lib')
  w(
    path.join(root, 'cobweb/basis.json'),
    JSON.stringify({
      schema: 'dsh-cobweb/basis@1',
      project_id: PID,
      name: 'proj',
      created_at: '2026-12-19T12:00:00.000Z',
      updated_at: '2026-12-19T12:00:00.000Z',
      git: null,
      derived_from: null,
      basis: { theory: [], cases: [] },
      public: { project: null, library: null },
    }),
  )
  w(path.join(root, 'cobweb/decisions/x.md'), '---\ntype: Decision\ntitle: X\ndescription: d\nquestion_key: a.b\nchoice: c\nwhy: w\nanchors:\n  - { id: a1, at: "src/x.js#foo", kind: function }\n---\n\nbody\n')
  w(path.join(root, 'src/x.js'), 'function foo() {}\n')
  // 理论包 + 库内新式案例（fixture）
  w(path.join(lib, 'packs/demo/index.md'), '---\ntitle: Demo\ndescription: d\n---\n')
  w(path.join(lib, 'packs/demo/facts/a.md'), '---\ntype: Fact\ntitle: A\ndescription: d\n---\n')
  const digest = packDigest(path.join(lib, 'packs/demo'))
  const theoryRef = `theory:demo@${digest}/facts/a.md`
  const caseId = 'c-7a3f9c2e1b'
  const caseDir = path.join(lib, 'cases', caseId)
  fs.mkdirSync(caseDir, { recursive: true })
  fs.copyFileSync(path.join(FIXTURES, 'case.md'), path.join(caseDir, 'case.md'))
  fs.cpSync(path.join(FIXTURES, 'assets'), path.join(caseDir, 'assets'), { recursive: true })
  const ctx = { project: { project_id: PID, root }, projects: [{ project_id: PID, roots: [root] }], libraryDir: lib, casesRegistry: null }
  const pScope = { kind: 'project', id: PID }
  const pAnchor = `project:${PID}/decisions/x.md#a1`
  const pNode = `project:${PID}/decisions/x.md`
  const cAnchor = `case:${caseId}#a1`

  // add_edge：scope 内一端即可（project 锚点 → case 锚点）
  const r1 = await overlay.appendOverlayOp({
    scope: pScope,
    op: 'add_edge',
    edge: { from: pAnchor, to: cAnchor, kind: 'aligns_with', note: '对齐', evidence: ['case 原文 L34', 'client 片段'] },
    by: 'human:owner',
    ctx,
    now: '2026-12-19T12:30:00.000Z',
  })
  assert.equal(r1.changed, true)
  assert.equal(r1.overlay.edges.length, 1)
  assert.equal(r1.overlay.edges[0].by, 'human:owner')
  assert.equal(r1.overlay.edges[0].at, '2026-12-19T12:30:00.000Z')
  assert.deepEqual(r1.overlay.edges[0].evidence, ['case 原文 L34', 'client 片段'])
  assert.deepEqual(r1.warnings, [])

  // 同键再写 = 更新 note/evidence/at/by（不重复加边）
  const r2 = await overlay.appendOverlayOp({
    scope: pScope,
    op: 'add_edge',
    edge: { from: pAnchor, to: cAnchor, kind: 'aligns_with', note: '更新', evidence: ['新证据'] },
    by: 'human:owner',
    ctx,
    now: '2026-12-19T12:31:00.000Z',
  })
  assert.equal(r2.changed, true)
  assert.equal(r2.overlay.edges.length, 1)
  assert.equal(r2.overlay.edges[0].note, '更新')
  assert.deepEqual(r2.overlay.edges[0].evidence, ['新证据'])
  assert.equal(r2.overlay.edges[0].at, '2026-12-19T12:31:00.000Z')

  // related 可无 evidence；端点不可解析 → 保留 + W_OVERLAY_UNRESOLVED
  const r3 = await overlay.appendOverlayOp({
    scope: pScope,
    op: 'add_edge',
    edge: { from: pNode, to: 'case:c-0000000000#a1', kind: 'related' },
    by: 'human:owner',
    ctx,
    now: '2026-12-19T12:32:00.000Z',
  })
  assert.equal(r3.changed, true)
  assert.equal(r3.overlay.edges.length, 2)
  assert.equal(has(r3.warnings, 'W_OVERLAY_UNRESOLVED', 'WARN'), true)

  // 拒绝：aligns_with 无 evidence / 两端都不在 scope / by 缺失或非法 / 端点语法错
  await assert.rejects(
    overlay.appendOverlayOp({ scope: pScope, op: 'add_edge', edge: { from: pNode, to: cAnchor, kind: 'aligns_with' }, by: 'human:owner', ctx }),
    (e) => e.code === 'E_OVERLAY_EDGE',
  )
  await assert.rejects(
    overlay.appendOverlayOp({ scope: pScope, op: 'add_edge', edge: { from: cAnchor, to: theoryRef, kind: 'related' }, by: 'human:owner', ctx }),
    (e) => e.code === 'E_OVERLAY_EDGE',
  )
  await assert.rejects(
    overlay.appendOverlayOp({ scope: pScope, op: 'add_edge', edge: { from: pAnchor, to: cAnchor, kind: 'related' }, ctx }),
    (e) => e.code === 'E_OVERLAY_EDGE',
  )
  await assert.rejects(
    overlay.appendOverlayOp({ scope: pScope, op: 'add_edge', edge: { from: 'https://example.com/x', to: cAnchor, kind: 'related' }, by: 'human:owner', ctx }),
    (e) => e.code === 'E_OVERLAY_EDGE',
  )

  // add_note / note_seq 只增不复用
  const n1 = await overlay.appendOverlayOp({ scope: pScope, op: 'add_note', node: cAnchor, text: '第一条', by: 'human:owner', ctx, now: '2026-12-19T12:33:00.000Z' })
  assert.equal(n1.overlay.note_seq, 1)
  assert.equal(n1.overlay.notes[0].id, 'n-1')
  assert.equal(n1.overlay.notes[0].by, 'human:owner')
  const n2 = await overlay.appendOverlayOp({ scope: pScope, op: 'add_note', note: { node: pAnchor, text: '第二条' }, by: 'human:owner', ctx, now: '2026-12-19T12:34:00.000Z' })
  assert.equal(n2.overlay.note_seq, 2)
  assert.equal(n2.overlay.notes[1].id, 'n-2')
  const rn = await overlay.appendOverlayOp({ scope: pScope, op: 'remove_note', id: 'n-1', by: 'human:owner', ctx })
  assert.equal(rn.changed, true)
  assert.deepEqual(rn.overlay.notes.map((n) => n.id), ['n-2'])
  assert.equal(rn.overlay.note_seq, 2) // 不回落
  const n3 = await overlay.appendOverlayOp({ scope: pScope, op: 'add_note', node: cAnchor, text: '第三条', by: 'human:owner', ctx })
  assert.equal(n3.overlay.notes.at(-1).id, 'n-3') // 不复用 n-1
  assert.equal(n3.overlay.note_seq, 3)
  const rnMiss = await overlay.appendOverlayOp({ scope: pScope, op: 'remove_note', id: 'n-9', ctx })
  assert.equal(rnMiss.changed, false)
  await assert.rejects(overlay.appendOverlayOp({ scope: pScope, op: 'remove_note', id: 'bad', ctx }), (e) => e.code === 'E_OVERLAY_EDGE')

  // pin / unpin（去重；重复 pin changed=false）
  const p1 = await overlay.appendOverlayOp({ scope: pScope, op: 'pin', node: cAnchor, by: 'human:owner', ctx })
  assert.equal(p1.changed, true)
  assert.deepEqual(p1.overlay.pinned, [cAnchor])
  const p2 = await overlay.appendOverlayOp({ scope: pScope, op: 'pin', node: cAnchor, by: 'human:owner', ctx })
  assert.equal(p2.changed, false)
  const p3 = await overlay.appendOverlayOp({ scope: pScope, op: 'unpin', node: cAnchor, by: 'human:owner', ctx })
  assert.equal(p3.changed, true)
  assert.deepEqual(p3.overlay.pinned, [])

  // remove_edge：两端都不在 scope → 拒绝；scope 内 → 删除
  await assert.rejects(
    overlay.appendOverlayOp({ scope: pScope, op: 'remove_edge', from: cAnchor, to: theoryRef, kind: 'related', by: 'human:owner', ctx }),
    (e) => e.code === 'E_OVERLAY_EDGE',
  )
  const re = await overlay.appendOverlayOp({ scope: pScope, op: 'remove_edge', from: pAnchor, to: cAnchor, kind: 'aligns_with', by: 'human:owner', ctx })
  assert.equal(re.changed, true)
  assert.equal(re.overlay.edges.some((e) => e.kind === 'aligns_with'), false)
  const reMiss = await overlay.appendOverlayOp({ scope: pScope, op: 'remove_edge', from: pAnchor, to: cAnchor, kind: 'aligns_with', by: 'human:owner', ctx })
  assert.equal(reMiss.changed, false)

  // 未知 op → E_OVERLAY_EDGE
  await assert.rejects(overlay.appendOverlayOp({ scope: pScope, op: 'nope', by: 'human:owner', ctx }), (e) => e.code === 'E_OVERLAY_EDGE')

  // scope 对象本机不可解析 → E_NOT_FOUND（project 未注册 / case 不存在 / theory 未安装 / 缺 ctx）
  await assert.rejects(
    overlay.appendOverlayOp({ scope: { kind: 'project', id: 'p-22222222-2222-4222-8222-222222222222' }, op: 'pin', node: cAnchor, by: 'human:owner', ctx }),
    (e) => e.code === 'E_NOT_FOUND',
  )
  await assert.rejects(
    overlay.appendOverlayOp({ scope: { kind: 'case', id: 'c-0000000000' }, op: 'pin', node: pAnchor, by: 'human:owner', ctx }),
    (e) => e.code === 'E_NOT_FOUND',
  )
  await assert.rejects(
    overlay.appendOverlayOp({ scope: { kind: 'theory', id: 'ghost' }, op: 'pin', node: pAnchor, by: 'human:owner', ctx }),
    (e) => e.code === 'E_NOT_FOUND',
  )
  await assert.rejects(overlay.appendOverlayOp({ scope: pScope, op: 'pin', node: pAnchor, by: 'human:owner' }), (e) => e.code === 'E_NOT_FOUND')

  // case scope / theory scope：各自文件、边至少一端在 scope
  const cs = await overlay.appendOverlayOp({ scope: { kind: 'case', id: caseId }, op: 'add_edge', edge: { from: cAnchor, to: theoryRef, kind: 'related' }, by: 'human:owner', ctx })
  assert.equal(cs.changed, true)
  assert.equal(fs.existsSync(path.join(dir, 'overlay', `case-${caseId}.json`)), true)
  const ts = await overlay.appendOverlayOp({ scope: { kind: 'theory', id: 'demo' }, op: 'add_edge', edge: { from: theoryRef, to: pNode, kind: 'related' }, by: 'human:owner', ctx })
  assert.equal(ts.changed, true)
  assert.equal(fs.existsSync(path.join(dir, 'overlay', 'theory-demo.json')), true)
  const tsFor = overlay.overlayFor({ kind: 'theory', id: 'demo' }, ctx)
  assert.equal(tsFor.overlay.edges.length, 1)
  assert.equal(tsFor.overlay.scope.kind, 'theory')

  // 坏文件：不覆盖、不修
  const badPath = overlay.overlayPath(pScope)
  const backup = fs.readFileSync(badPath, 'utf8')
  fs.writeFileSync(badPath, '{broken')
  await assert.rejects(overlay.appendOverlayOp({ scope: pScope, op: 'pin', node: cAnchor, by: 'human:owner', ctx }), (e) => e.code === 'E_OVERLAY_SHAPE')
  assert.equal(fs.readFileSync(badPath, 'utf8'), '{broken')
  fs.writeFileSync(badPath, backup)

  // E_LOCKED：外部持状态锁 → 抛 E_LOCKED，不丢写、不改文件
  const before = fs.readFileSync(badPath, 'utf8')
  const lock = acquireFileLock(state.stateDir())
  assert.ok(lock)
  try {
    await assert.rejects(
      overlay.appendOverlayOp({ scope: pScope, op: 'pin', node: pAnchor, by: 'human:owner', ctx }),
      (e) => e.code === 'E_LOCKED',
    )
  } finally {
    releaseFileLock(lock)
  }
  assert.equal(fs.readFileSync(badPath, 'utf8'), before)

  // listOverlayScopes 只读列出已存在 scope
  const scopes = overlay.listOverlayScopes().map((s) => `${s.kind}:${s.id}`).sort()
  assert.deepEqual(scopes, [`case:${caseId}`, `project:${PID}`, 'theory:demo'].sort())

  fs.rmSync(tmp, { recursive: true, force: true })
}))
