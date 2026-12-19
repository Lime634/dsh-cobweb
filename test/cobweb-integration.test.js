// 端到端纵切：临时项目 + 临时库（旧式案例 + P1 fixture 新式案例 + 理论包）+ 临时状态目录；
// 不写真实库/真实状态。覆盖：4 工具 + 别名、Decision/anchors/basis、案例/理论检索与 show、check scope。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createCobwebTools, checkWeb, checkCases, findConcepts, showNode } from '../src/cobweb/index.js'
import { packDigest } from '../src/cobweb/ids.js'
import { setupEnv, cleanupEnv, tmp, readJson, readActivityRows, FIXTURES_DIR } from './cobweb-env.mjs'

const execAt = (cwd, sid = 'sess-int') => ({ agent: { session: { id: sid, header: { cwd } } } })

test('端到端：写项目决策（影响理论+案例）→ find/show/check 三桶 → 案例 fixture 新式可 check/load', async () => {
  const env = setupEnv()
  try {
    // P1 fixture 新式案例（有 snapshot，copied + fingerprint）拷进临时库 cases/<id>/。
    const fixtureId = 'c-7a3f9c2e1b'
    const fdir = path.join(env.lib, 'cases', fixtureId)
    fs.mkdirSync(path.join(fdir, 'assets', 'src', 'audit'), { recursive: true })
    fs.mkdirSync(path.join(fdir, 'assets', 'src', 'snippets'), { recursive: true })
    fs.copyFileSync(path.join(FIXTURES_DIR, 'case.md'), path.join(fdir, 'case.md'))
    fs.copyFileSync(path.join(FIXTURES_DIR, 'assets', 'src', 'audit', 'panel-audit.json'), path.join(fdir, 'assets', 'src', 'audit', 'panel-audit.json'))
    fs.copyFileSync(path.join(FIXTURES_DIR, 'assets', 'src', 'snippets', 'current-state.js'), path.join(fdir, 'assets', 'src', 'snippets', 'current-state.js'))
    fs.writeFileSync(
      path.join(fdir, 'index.md'),
      '---\nokf_version: "0.3"\ntitle: 案例：面板当前态\ndescription: 新式案例 fixture\ncase_id: c-7a3f9c2e1b\n---\n\n* [案例](case.md)\n',
    )

    const tools = Object.fromEntries(createCobwebTools({ getLib: () => env.lib }).map((t) => [t.name, t]))
    const exec = execAt(env.root)
    const write = (args) => tools.cobweb_write.execute(args, exec)
    const find = (args) => tools.cobweb_find.execute(args, exec)
    const show = (args) => tools.cobweb_show.execute(args, exec)
    const check = (args) => tools.cobweb_check.execute(args, exec)

    const digest = packDigest(env.packDir)
    const theoryRef = `theory:demo@${digest}/procedures/foo.md`
    const fixtureCaseRef = `case:${fixtureId}`
    const fixtureAnchorRef = `case:${fixtureId}#a1`

    // 1) 写项目：Overview + Element(锚点) + Decision（引用理论 + 案例锚点，decisive 双证据）。
    const ov = await write({ path: 'overview.md', type: 'Overview', title: '演示项目', description: '端到端演示', body: '入口见 [a.js](../src/a.js)。' })
    assert.equal(ov.ok, true, JSON.stringify(ov.issues))
    const pid = ov.project_id
    const el = await write({
      path: 'elements/a.md',
      type: 'Element',
      title: '入口 a.js',
      description: '启动入口',
      paths: ['src/a.js'],
      anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', note: 'f 函数', implements: fixtureAnchorRef }],
      body: '启动入口，见 [概览](../overview.md)。',
    })
    assert.equal(el.ok, true, JSON.stringify(el.issues))
    assert.equal(el.basis_updated.cases.includes(fixtureId), true, '锚点 implements 自动并入案例 pin')
    const dec = await write({
      path: 'decisions/use-a.md',
      type: 'Decision',
      title: '当前态用单一布尔',
      description: '面板当前态由单一布尔驱动',
      question_key: 'panel.current_state',
      options: ['各视图各自维护', '单一布尔驱动'],
      choice: '单一布尔驱动',
      why: '视觉与语义只有一处真相',
      decided_at: '2026-12-19T11:50:00.000Z',
      influences: [
        { node: fixtureAnchorRef, role: 'decisive', effect: '用单一布尔替代各视图各写一份', evidence: 'fixture 面板锚点 a1', counterfactual: '没有它就会各视图分别维护高亮' },
        { node: theoryRef, role: 'constraint', effect: '把校验放进工具', evidence: 'demo 做法甲正文' },
      ],
      alternatives: [{ option: '各视图各自维护', rejected_because: '样式与 aria 容易漂移', when_better: '视图很少且无读屏要求时', evidence: 'fixture 失分点' }],
      outcome: { observed: '3 个视图共用同一布尔', numbers: '独立高亮 0 处', at: '2026-12-19T12:00:00.000Z' },
      review: { verdict: '成立', note: '回看仍成立', at: '2026-12-19T12:00:00.000Z' },
    })
    assert.equal(dec.ok, true, JSON.stringify(dec.issues))
    assert.equal(dec.warnings.length, 0, JSON.stringify(dec.warnings))
    assert.equal(dec.basis_updated.theory.includes(`demo@${digest}`), true)
    assert.equal(dec.basis_updated.cases.length, 0, '案例已由元素 implements 并入；只增不重复')
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis.project_id, pid)
    assert.equal(basis.basis.cases.some((c) => c.case_id === fixtureId && c.fingerprint), true, '新式案例 pin 有 fingerprint')

    // 2) find：三桶 + question_key 并把项目/案例同 key 并排 + 引用精确解析。
    const sameQ = await find({ query: '', question_key: 'panel.current_state' })
    assert.equal(sameQ.hits.project.length, 1)
    assert.equal(sameQ.hits.project[0].question_key, 'panel.current_state')
    assert.equal(sameQ.hits.case.some((h) => h.ref === `case:${fixtureId}#d1`), true)
    assert.equal(sameQ.hits.case.some((h) => h.question_key === 'panel.current_state'), true)
    assert.deepEqual(sameQ.hits.theory, [])
    const refHit = await find({ query: fixtureAnchorRef })
    assert.equal(refHit.hits.case.length, 1)
    assert.equal(refHit.hits.case[0].matched, 'ref')
    const projRefHit = await find({ query: `project:${pid}/decisions/use-a.md` })
    assert.equal(projRefHit.hits.project.length, 1)
    assert.equal(projRefHit.hits.project[0].matched, 'ref')
    assert.ok(Array.isArray(projRefHit.hits.project[0].roles))
    assert.deepEqual(projRefHit.hits.project[0].roles.sort(), ['constraint', 'decisive'])

    // 3) show：fixture 新式案例概览/决定/锚点；项目锚点 implements 反向 edges；理论反向 edges。
    const cshow = await show({ ref: fixtureCaseRef })
    assert.equal(cshow.kind, 'case')
    assert.equal(cshow.ok, true, JSON.stringify(cshow.issues))
    assert.equal(cshow.read, `cases/${fixtureId}/case.md`)
    assert.equal(cshow.content.decisions.length, 2)
    assert.equal(cshow.content.decisions[0].question_key, 'panel.current_state')
    assert.equal(cshow.content.anchors.length, 3)
    const dshow = await show({ ref: `case:${fixtureId}#d1` })
    assert.equal(dshow.kind, 'case_decision')
    assert.equal(dshow.content.choice, '单一布尔同时驱动样式与 aria 属性')
    assert.equal(dshow.content.inferred && Object.keys(dshow.content.inferred).length, 0)
    assert.equal(dshow.ok, true, JSON.stringify(dshow.issues))
    const ashow = await show({ ref: fixtureAnchorRef })
    assert.equal(ashow.kind, 'case_anchor')
    assert.equal(ashow.content.anchor.resolved, true)
    assert.equal(typeof ashow.content.slice.text, 'string')
    assert.equal(ashow.ok, true, JSON.stringify(ashow.issues))

    const pshow = await show({ ref: `project:${pid}/decisions/use-a.md` })
    assert.equal(pshow.kind, 'project_concept')
    assert.equal(pshow.ok, true, JSON.stringify(pshow.issues))
    assert.equal(pshow.edges.some((e) => e.kind === 'informed_by' && e.direction === 'out' && e.to === fixtureAnchorRef && e.role === 'decisive'), true)
    assert.equal(pshow.edges.some((e) => e.kind === 'informed_by' && e.direction === 'out' && e.to === theoryRef && e.role === 'constraint'), true)
    const pAnchor = await show({ ref: `project:${pid}/elements/a.md#a1` })
    assert.equal(pAnchor.ok, true)
    assert.equal(pAnchor.content.implements[0].ref, fixtureAnchorRef)
    assert.equal(pAnchor.content.implements[0].resolved, true)
    const tshow = await show({ ref: theoryRef })
    assert.equal(tshow.kind, 'theory')
    assert.equal(tshow.edges.some((e) => e.kind === 'informed_by' && e.direction === 'in' && e.from === `project:${pid}/decisions/use-a.md`), true)
    // 案例锚点反向边：项目决策指向 fixture 锚点。
    assert.equal(ashow.edges.some((e) => e.kind === 'informed_by' && e.direction === 'in' && e.from === `project:${pid}/decisions/use-a.md`), true)

    // 4) check：project 0 FAIL；case 只含旧案例 WARN（W_DECISION_INCOMPLETE + W_INDEX_TRUST_STALE），fixture 新式 0 FAIL；
    //    all 合并；data_readiness 全量，项目决策字段已计入 declared。
    const pc = await check({})
    assert.equal(pc.ok, true, JSON.stringify(pc.issues))
    assert.equal(pc.concepts, 3)
    assert.equal(pc.basis.present, true)
    assert.equal(pc.issues.filter((i) => i.level === 'FAIL').length, 0)
    assert.equal(pc.data_readiness.decisions.project.declared.question_key, 1)
    assert.equal(pc.data_readiness.decisions.project.declared.options, 1)
    assert.equal(pc.data_readiness.decisions.project.declared.influences, 1)
    assert.equal(pc.data_readiness.decisions.project.declared.decisive, 1)
    assert.equal(pc.data_readiness.decisions.project.declared.outcome, 1)
    assert.equal(pc.data_readiness.decisions.project.declared.review, 1)

    const cc = await check({ scope: 'case' })
    assert.equal(cc.ok, true, JSON.stringify(cc.issues))
    assert.equal(cc.issues.filter((i) => i.level === 'FAIL').length, 0)
    assert.equal(cc.issues.some((i) => i.code === 'W_INDEX_TRUST_STALE'), true)
    assert.equal(cc.issues.some((i) => i.code === 'W_DECISION_INCOMPLETE'), true)
    // fixture 新式案例的 2 个决定都有声明 question_key → 不产生该案例的 W_DECISION_INCOMPLETE。
    assert.equal(cc.issues.filter((i) => i.code === 'W_DECISION_INCOMPLETE' && /c-7a3f9c2e1b/.test(i.path ?? '')).length, 0)

    const all = await check({ scope: 'all' })
    assert.equal(all.ok, true)
    assert.equal(all.checked.project && all.checked.cases, true)
    assert.equal(all.issues.some((i) => i.code === 'W_INDEX_TRUST_STALE'), true)

    // 5) activity：find/open 都记（tool），检查不记；不改项目文件（check 前后 index/log/basis 字节一致）。
    const rows = readActivityRows(env.state)
    assert.ok(rows.some((r) => r.kind === 'find' && r.source === 'tool'))
    assert.ok(rows.some((r) => r.kind === 'open' && r.source === 'tool' && r.case_id === fixtureId))
    const snap = ['index.md', 'log.md', 'basis.json', 'decisions/use-a.md'].map((f) => fs.readFileSync(path.join(env.webDir, f), 'utf8')).join('\u0000')
    await check({ scope: 'all' })
    assert.equal(['index.md', 'log.md', 'basis.json', 'decisions/use-a.md'].map((f) => fs.readFileSync(path.join(env.webDir, f), 'utf8')).join('\u0000'), snap)

    // 6) 核心函数与工具一致（P5 直接用核心）：findConcepts 不记 activity；showNode 不记 activity。
    const beforeCore = readActivityRows(env.state).length
    const coreFind = findConcepts({ projectRoot: env.root, libraryDir: env.lib, query: '当前态', scope: 'case' })
    assert.equal(coreFind.hits.case.length >= 1, true)
    showNode({ ref: fixtureAnchorRef, root: env.root, libraryDir: env.lib })
    assert.equal(readActivityRows(env.state).length, beforeCore, '核心函数不记 activity')
    // 直接调 checkWeb / checkCases 与工具结果一致。
    assert.equal(checkCases({ libraryDir: env.lib }).issues.filter((i) => i.level === 'FAIL').length, 0)
    assert.equal(checkWeb({ root: env.root, webDir: 'cobweb', libraryDir: env.lib, scope: 'project' }).ok, true)
  } finally {
    cleanupEnv(env)
  }
})
