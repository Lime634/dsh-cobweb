// cobweb_show / showNode 的七种 kind 与边界（P4 §2.2）：项目（含无 basis）、案例（旧/新）、
// 决定/锚点、理论（旧 digest/缺包/缺 rel/类型错）、section/max_chars、存储问题放 issues 不抛。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { showNode, writeConcept, readAnchorSlice, queryEvidenceEdges } from '../src/cobweb/index.js'
import { packDigest } from '../src/cobweb/ids.js'
import { setupEnv, cleanupEnv, readJson } from './cobweb-env.mjs'

function write(env, rel, meta, body) {
  return writeConcept({ webDir: env.webDir, projectRoot: env.root, rel, meta, body, libraryDir: env.lib })
}

test('project 无 basis：概念/锚点仍可打开（ref/pid 为 null），project:<pid> 未注册 → E_NOT_FOUND', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '演示' }, '正文。')
    write(env, 'elements/entry.md', { type: 'Element', title: '入口', description: '入口', paths: ['src/a.js'], anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', note: 'f' }] }, '入口正文。')
    fs.unlinkSync(path.join(env.webDir, 'basis.json'))
    assert.equal(fs.existsSync(path.join(env.webDir, 'basis.json')), false)

    const r = showNode({ ref: 'cobweb/elements/entry.md', root: env.root, webDir: 'cobweb', libraryDir: env.lib })
    assert.equal(r.kind, 'project_concept')
    assert.equal(r.resolved, true)
    assert.equal(r.ref, null)
    assert.equal(r.read, 'cobweb/elements/entry.md')
    assert.equal(r.version.kind, 'cobweb')
    assert.equal(r.source.path, 'cobweb/elements/entry.md')

    const a = showNode({ ref: 'cobweb/elements/entry.md#a1', root: env.root, libraryDir: env.lib })
    assert.equal(a.kind, 'project_anchor')
    assert.equal(a.ref, null)
    assert.equal(a.content.anchor.resolved, true)
    assert.match(a.content.slice.text, /export const f/)

    // 无 basis 时 project:<pid> 未注册 → E_NOT_FOUND（不猜）。
    assert.throws(() => showNode({ ref: 'project:p-00000000-0000-4000-8000-000000000000', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NOT_FOUND')
    assert.throws(() => showNode({ ref: 'project:p-00000000-0000-4000-8000-000000000000/overview.md', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NOT_FOUND')
  } finally {
    cleanupEnv(env)
  }
})

test('project 锚点：缺失目标/越界是存储数据问题（issues 返回、ok:false、不抛）；implements 解析', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '演示' }, '正文。')
    write(env, 'procedures/impl.md', { type: 'Procedure', title: '实现', description: '实现', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', implements: 'case:c-aaaaaaaaaa#a1' }] }, '正文。')
    const pid = readJson(path.join(env.webDir, 'basis.json')).project_id
    const impl = showNode({ ref: `project:${pid}/procedures/impl.md#a1`, root: env.root, libraryDir: env.lib })
    assert.equal(impl.ok, true)
    assert.equal(impl.content.implements.length, 1)
    assert.equal(impl.content.implements[0].ref, 'case:c-aaaaaaaaaa#a1')
    assert.equal(impl.content.implements[0].resolved, true)
    assert.equal(impl.edges.some((e) => e.kind === 'implements' && e.direction === 'out'), true)

    // 绕过工具手写一条坏锚点：目标不存在 / 行界越界。
    fs.writeFileSync(
      path.join(env.webDir, 'procedures', 'broken.md'),
      '---\ntype: Procedure\ntitle: 坏锚点\ndescription: 坏锚点\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\nanchors: [ { id: a1, at: "src/nope.js#f", kind: function } ]\n---\n\n正文。\n',
    )
    const miss = showNode({ ref: `project:${pid}/procedures/broken.md#a1`, root: env.root, libraryDir: env.lib })
    assert.equal(miss.kind, 'project_anchor')
    assert.equal(miss.ok, false, '存储数据问题：ok:false 但数据仍返回')
    assert.equal(miss.resolved, true, 'ref 映射到对象')
    assert.ok(miss.issues.some((i) => i.code === 'E_ANCHOR_TARGET' && i.level === 'FAIL'))
    assert.equal(miss.content.anchor.target_found, false)
    assert.equal(miss.content.slice, null, '目标缺失 → slice:null')

    // 越界行段（手写）→ E_ANCHOR_RANGE。
    fs.writeFileSync(
      path.join(env.webDir, 'procedures', 'range.md'),
      '---\ntype: Procedure\ntitle: 越界\ndescription: 越界\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\nanchors: [ { id: a1, at: "src/a.js#L99-L100", kind: snippet } ]\n---\n\n正文。\n',
    )
    const range = showNode({ ref: `project:${pid}/procedures/range.md#a1`, root: env.root, libraryDir: env.lib })
    assert.equal(range.ok, false)
    assert.ok(range.issues.some((i) => i.code === 'E_ANCHOR_RANGE'))
    assert.equal(range.content.slice, null)
  } finally {
    cleanupEnv(env)
  }
})

test('case：概览/决定/锚点；旧案例 #dN 未记录字段显式 null + unrecorded；section 只认 overview/failures/checks', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '演示' }, '正文。')
    const pid = readJson(path.join(env.webDir, 'basis.json')).project_id
    // 新式案例：概览不返整篇正文；决定字段完整。
    const c = showNode({ ref: 'case:c-aaaaaaaaaa', root: env.root, libraryDir: env.lib })
    assert.equal(c.kind, 'case')
    assert.equal(c.ok, true)
    assert.equal(c.readonly ?? c.content.readonly, true)
    assert.equal(c.read, 'cases/c-aaaaaaaaaa/case.md')
    assert.equal(c.content.readonly, true)
    assert.equal(c.content.decisions.length, 1)
    assert.equal(c.content.decisions[0].ref, 'case:c-aaaaaaaaaa#d1')
    assert.equal(c.content.decisions[0].question_key_source, 'declared')
    assert.equal(c.content.anchors[0].ref, 'case:c-aaaaaaaaaa#a1')
    assert.equal(c.content.snapshot.frozen_at, '2026-12-19T12:00:00.000Z')
    assert.equal(c.trust.tier, 'unverified')
    assert.equal(c.version.kind, 'case')
    assert.match(c.version.value, /^snapshot:/)
    assert.equal('body' in c.content, false)

    const secF = showNode({ ref: 'case:c-aaaaaaaaaa', section: 'failures', root: env.root, libraryDir: env.lib })
    assert.deepEqual(secF.content, { failures: [] })
    const secC = showNode({ ref: 'case:c-aaaaaaaaaa', section: 'checks', root: env.root, libraryDir: env.lib })
    assert.deepEqual(secC.content, { checks: [] })
    assert.throws(() => showNode({ ref: 'case:c-aaaaaaaaaa', section: 'nope', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_ARGS')
    assert.throws(() => showNode({ ref: 'case:c-aaaaaaaaaa#d1', section: 'overview', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_ARGS')

    const d = showNode({ ref: 'case:c-aaaaaaaaaa#d1', root: env.root, libraryDir: env.lib })
    assert.equal(d.kind, 'case_decision')
    assert.deepEqual(d.content.options, ['甲', '乙'])
    assert.equal(d.content.choice, '甲')
    assert.equal(d.content.question_key_source, 'declared')
    assert.deepEqual(d.content.inferred, {})
    assert.equal(d.content.decided_at, '2026-12-19T11:00:00.000Z')

    // 旧案例：无 sidecar → 决定字段多未记录（显式 null + unrecorded），question_key_source='none'。
    const od = showNode({ ref: 'case:c-ad91074f78#d1', root: env.root, libraryDir: env.lib })
    assert.equal(od.kind, 'case_decision')
    assert.equal(od.read, 'demo/cases/old-a.md')
    assert.equal(od.content.question, '用甲还是乙？')
    assert.equal(od.content.choice, '甲')
    assert.equal(od.content.why, '因为甲更稳')
    assert.equal(od.content.question_key, null)
    assert.equal(od.content.question_key_source, 'none')
    assert.equal(od.content.options, null)
    assert.equal(od.content.influences, null)
    assert.equal(od.content.outcome, null)
    assert.ok(od.content.unrecorded.includes('question_key'))
    assert.ok(od.content.unrecorded.includes('options'))
    assert.ok(od.content.unrecorded.includes('influences'))
    assert.ok(od.content.unrecorded.includes('outcome'))
    assert.ok(od.content.unrecorded.includes('review'))

    const oc = showNode({ ref: 'case:c-ad91074f78', root: env.root, libraryDir: env.lib })
    assert.equal(oc.kind, 'case')
    assert.equal(oc.trust.tier, 'human-reviewed')
    assert.equal(oc.content.decisions[0].question_key_source, 'none')
    assert.equal(oc.read, 'demo/cases/old-a.md')

    // 案例锚点：旧案例 sidecar? 本夹具旧案例无锚点 → #a1 E_NOT_FOUND；新式 a1 切片。
    assert.throws(() => showNode({ ref: 'case:c-ad91074f78#a1', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NOT_FOUND')
    const a = showNode({ ref: 'case:c-aaaaaaaaaa#a1', root: env.root, libraryDir: env.lib })
    assert.equal(a.kind, 'case_anchor')
    assert.equal(a.content.anchor.inferred, false)
    assert.equal(a.content.anchor.resolved, true)
    assert.match(a.content.slice.text, /export const f/)
    assert.equal(a.source.kind, 'file')
  } finally {
    cleanupEnv(env)
  }
})

test('theory：当前/旧 digest/缺 rel/缺包/类型为 Case；section 行段与标题；只读不抓 URL', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '演示' }, '正文。')
    const digest = packDigest(env.packDir)
    const ref = `theory:demo@${digest}/procedures/foo.md`
    const t = showNode({ ref, root: env.root, libraryDir: env.lib })
    assert.equal(t.kind, 'theory')
    assert.equal(t.resolved, true)
    assert.equal(t.ok, true)
    assert.equal(t.version.state, 'current')
    assert.equal(t.version.digest_used, digest)
    assert.equal(t.version.current_digest, digest)
    assert.deepEqual(Object.keys(t.fields), ['type', 'status', 'prior', 'sources', 'generated', 'verified'])
    assert.equal(t.fields.type, 'Procedure')
    assert.match(t.content.text, /校验放进工具/)
    assert.equal(t.read, 'demo/procedures/foo.md')
    assert.equal(t.source.kind, 'file')

    // 旧 digest：显示当前正文 + note；version.state=stale；不抛。
    const oldDigest = 'sha256:' + 'a'.repeat(64)
    const old = showNode({ ref: `theory:demo@${oldDigest}/procedures/foo.md`, root: env.root, libraryDir: env.lib })
    assert.equal(old.resolved, true, '旧 digest 且包在 → resolved:true')
    assert.equal(old.ok, true)
    assert.equal(old.version.state, 'stale')
    assert.equal(old.version.digest_used, oldDigest)
    assert.equal(old.version.current_digest, digest)
    assert.match(old.content.text, /校验放进工具/, '显示当前正文')
    assert.ok(old.notes.some((n) => /依据包版本已变/.test(n)))
    assert.equal(old.ref, `theory:demo@${oldDigest}/procedures/foo.md`, 'ref 仍按旧 pin')

    // 同 digest 缺 rel / 类型为 Case → resolved:false + WARN，不抛。
    const missRel = showNode({ ref: `theory:demo@${digest}/procedures/nope.md`, root: env.root, libraryDir: env.lib })
    assert.equal(missRel.resolved, false)
    assert.equal(missRel.ok, true)
    assert.equal(missRel.content, null)
    assert.ok(missRel.issues.some((i) => i.level === 'WARN'))
    const wrongType = showNode({ ref: `theory:demo@${digest}/cases/old-a.md`, root: env.root, libraryDir: env.lib })
    assert.equal(wrongType.resolved, false)
    assert.equal(wrongType.ok, true)
    assert.ok(wrongType.issues.some((i) => i.level === 'WARN'))

    // 缺包：同 digest 无法校验，但 resolve 仍允许旧 pin → resolved:false + WARN；不崩。
    const noPack = showNode({ ref: 'theory:notinstalled@sha256:' + 'b'.repeat(64) + '/procedures/x.md', root: env.root, libraryDir: env.lib })
    assert.equal(noPack.resolved, false)
    assert.equal(noPack.ok, true)
    assert.equal(noPack.version.state, 'missing')
    assert.ok(noPack.issues.some((i) => i.level === 'WARN'))

    // section：行段（1-based 闭区间）与标题；越界/格式错 E_ARGS。
    const lines = showNode({ ref, section: 'L1-L2', root: env.root, libraryDir: env.lib })
    assert.equal(lines.content.text.split('\n').length, 2)
    const head = showNode({ ref, section: '做法甲', root: env.root, libraryDir: env.lib })
    assert.equal(head.ok, true)
    const noHead = showNode({ ref, section: '没有这个标题', root: env.root, libraryDir: env.lib })
    assert.equal(noHead.ok, true)
    assert.ok(noHead.warnings.some((w) => w.code === 'W_SECTION_NOT_FOUND'))
    assert.match(noHead.content.text, /校验放进工具/, '回退整篇')
    assert.throws(() => showNode({ ref, section: 'L0', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_ARGS')
    assert.throws(() => showNode({ ref, section: 'L9-L20', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_ARGS')
    assert.throws(() => showNode({ ref, section: 'L3-L1', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_ARGS')
    // max_chars 上界 8000、下界 200。
    const big = showNode({ ref, max_chars: 99999, root: env.root, libraryDir: env.lib })
    assert.equal(big.content.slice.max_chars, 8000)
    const small = showNode({ ref, max_chars: 1, root: env.root, libraryDir: env.lib })
    assert.equal(small.content.slice.max_chars, 200)

    // read 兜底：<pack>/<rel> 与 cobweb/<rel>；蓝图不是节点；URL/坏 scheme 拒绝。
    assert.equal(showNode({ ref: 'demo/procedures/foo.md', root: env.root, libraryDir: env.lib }).kind, 'theory')
    assert.equal(showNode({ ref: 'cobweb/overview.md', root: env.root, libraryDir: env.lib }).kind, 'project_concept')
    assert.throws(() => showNode({ ref: 'demo/blueprints/x.md', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NODE_ID')
    assert.throws(() => showNode({ ref: 'https://example.com/x', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NODE_ID')
    assert.throws(() => showNode({ ref: 'artifact:foo', root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NODE_ID')
    assert.throws(() => showNode({ ref: 'theory:demo@sha256:' + 'c'.repeat(64), root: env.root, libraryDir: env.lib }), (e) => e.code === 'E_NODE_ID')
  } finally {
    cleanupEnv(env)
  }
})

test('edges：声明 influences 出边 + 反向 informed_by（项目/案例）；sidecar/overlay 推断不计；≤12 截断', () => {
  const env = setupEnv()
  try {
    const digest = packDigest(env.packDir)
    const theoryRef = `theory:demo@${digest}/procedures/foo.md`
    write(
      env,
      'decisions/d.md',
      {
        type: 'Decision',
        title: '用甲',
        description: '用甲',
        question_key: 'demo.use_a',
        choice: '甲',
        why: '因为',
        influences: [
          { node: theoryRef, role: 'constraint', effect: '把校验放进工具', evidence: '原文' },
          { node: 'case:c-aaaaaaaaaa#a1', role: 'option', effect: '参考单一布尔', evidence: '锚点 a1' },
        ],
      },
      '正文。',
    )
    const pid = readJson(path.join(env.webDir, 'basis.json')).project_id
    // 决策出边：两条 informed_by（out）。
    const d = showNode({ ref: `project:${pid}/decisions/d.md`, root: env.root, libraryDir: env.lib })
    const outs = d.edges.filter((e) => e.kind === 'informed_by' && e.direction === 'out')
    assert.equal(outs.length, 2)
    assert.equal(outs.every((e) => e.source === 'project' && e.from === `project:${pid}/decisions/d.md`), true)
    assert.equal(outs.some((e) => e.to === theoryRef && e.role === 'constraint' && e.effect === '把校验放进工具'), true)

    // 理论反向边：项目决策指向它 → direction=in。
    const t = showNode({ ref: theoryRef, root: env.root, libraryDir: env.lib })
    const ins = t.edges.filter((e) => e.kind === 'informed_by' && e.direction === 'in')
    assert.equal(ins.length, 1)
    assert.equal(ins[0].from, `project:${pid}/decisions/d.md`)
    assert.equal(ins[0].to, theoryRef)
    assert.equal(ins[0].source, 'project')

    // 案例锚点反向边：项目决策指向 case:c-...#a1。
    const ca = showNode({ ref: 'case:c-aaaaaaaaaa#a1', root: env.root, libraryDir: env.lib })
    assert.equal(ca.edges.some((e) => e.kind === 'informed_by' && e.direction === 'in' && e.from === `project:${pid}/decisions/d.md`), true)
    // 案例概览出边：不含声明 influences（本例无）→ 空；案例决定未记录 influences → 空。
    const cd = showNode({ ref: 'case:c-aaaaaaaaaa#d1', root: env.root, libraryDir: env.lib })
    assert.equal(cd.edges.length, 0)

    // 核心 queryEvidenceEdges 同样只给声明边、≤12、可截断；不写 overlay/activity。
    const stateFiles = fs.readdirSync(env.state).filter((n) => n !== 'activity.jsonl').sort().join(',')
    const many = queryEvidenceEdges({ ref: theoryRef, root: env.root, libraryDir: env.lib, outgoing: [], incoming: true })
    assert.equal(many.edges.length <= 12, true)
    assert.equal(typeof many.edges_truncated, 'boolean')
    assert.equal(fs.readdirSync(env.state).filter((n) => n !== 'activity.jsonl').sort().join(','), stateFiles)

    // readAnchorSlice：URL 只存不抓（slice:null, source.kind=url）。
    const urlSlice = readAnchorSlice({ at: 'https://example.com/a#frag' }, { baseDir: env.root, allowUrl: true })
    assert.equal(urlSlice.slice, null)
    assert.equal(urlSlice.source.kind, 'url')
    assert.equal(urlSlice.resolved, true)
    const noUrl = readAnchorSlice({ at: 'https://example.com/a#frag' }, { baseDir: env.root, allowUrl: false })
    assert.equal(noUrl.resolved, false)
    assert.ok(noUrl.issues.some((i) => i.code === 'E_ANCHOR_TARGET'))
  } finally {
    cleanupEnv(env)
  }
})
