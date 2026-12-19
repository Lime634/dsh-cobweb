// /cobweb 新子命令（project/case/link/note/pin/unpin）+ cobweb_check scope（P2/P3/P4 §3）。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { apply } from '../index.js'
import { overlayFor, readBasis } from '../src/cobweb/index.js'
import { setupEnv, cleanupEnv, readJson, readActivityRows, FIXTURES_DIR } from './cobweb-env.mjs'

function fakeCtx() {
  const registered = []
  const tools = []
  const sections = []
  const ctx = {
    tools: { register: (t) => tools.push(t) },
    effect: (fn) => fn(),
    commands: {
      register: (def) => {
        registered.push(def)
        return () => {}
      },
    },
    systemPrompt: {
      section: (def) => {
        sections.push(def)
        return () => {}
      },
    },
    llm: {
      async *stream() {
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    },
  }
  return { ctx, registered, tools, sections }
}

function boot(env) {
  const { ctx, registered, tools } = fakeCtx()
  apply(ctx, { bundleDir: fs.mkdtempSync(path.join(os.tmpdir(), 'cobweb-b-')), libraryDir: env.lib, userName: 'lime' })
  const scribe = registered.find((r) => r.name === 'scribe')
  const byName = new Map(tools.map((t) => [t.name, t]))
  const agent = { session: { id: 'sess-cmd', header: { cwd: env.root } } }
  const run = async (rawInput) => scribe.handler({ agent, rawInput })
  return { run, byName, scribe, agent }
}

test('/cobweb project init|status|list|use：写 basis/index/registry/bindings，不建概念、不记 activity', async () => {
  const env = setupEnv()
  try {
    const { run } = boot(env)
    const init = await run('project init --name 演示项目')
    assert.equal(init.kind, 'success', init.text)
    assert.match(init.text, /已初始化|已更新|无变化/)
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.match(basis.project_id, /^p-[0-9a-f-]{36}$/)
    assert.equal(basis.name, '演示项目')
    assert.equal(fs.existsSync(path.join(env.webDir, 'index.md')), true, '空根索引建好，避免 check 立刻 E_INDEX_MISSING')
    // registry + bindings（session + default）
    const reg = readJson(path.join(env.state, 'projects.json'))
    assert.equal(reg.projects.some((p) => p.project_id === basis.project_id && p.roots.includes(env.root)), true)
    const bindings = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(bindings.default.project_id, basis.project_id)
    assert.equal(bindings.sessions['sess-cmd'].project_id, basis.project_id)
    assert.equal(readActivityRows(env.state).length, 0, 'project 命令不记 activity')
    assert.equal(fs.existsSync(path.join(env.webDir, 'overview.md')), false, 'init 不建概念')

    // 幂等：再 init 不改 ID/name/created_at。
    const again = await run('project init --name 别的名字')
    assert.equal(again.kind, 'success')
    const basis2 = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis2.project_id, basis.project_id)
    assert.equal(basis2.name, '演示项目')
    assert.equal(basis2.created_at, basis.created_at)

    const status = await run('project status')
    assert.equal(status.kind, 'success')
    assert.match(status.text, new RegExp(basis.project_id))
    assert.match(status.text, /演示项目/)
    assert.match(status.text, /依据：theory 0 条 · cases 0 条/)
    assert.match(status.text, /未公开\/仅本地/)

    const list = await run('project list')
    assert.equal(list.kind, 'success')
    assert.match(list.text, new RegExp(basis.project_id))
    assert.match(list.text, /当前/)

    // use：切到另一个项目（显式路径）→ session+default 更新。
    const other = setupEnv()
    process.env.DSH_COBWEB_STATE_DIR = env.state
    try {
      fs.mkdirSync(path.join(other.root, 'src'), { recursive: true })
      fs.writeFileSync(path.join(other.root, 'src', 'b.js'), 'export const b = 1\n')
      const initOther = await run(`project init --root ${other.root}`)
      assert.equal(initOther.kind, 'success', initOther.text)
      const otherBasis = readJson(path.join(other.root, 'cobweb', 'basis.json'))
      assert.notEqual(otherBasis.project_id, basis.project_id)
      const use = await run(`project use ${other.root}`)
      assert.equal(use.kind, 'success', use.text)
      const b2 = readJson(path.join(env.state, 'bindings.json'))
      assert.equal(b2.default.project_id, otherBasis.project_id)
      assert.equal(b2.sessions['sess-cmd'].project_id, otherBasis.project_id)
      const useId = await run(`project use ${basis.project_id}`)
      assert.equal(useId.kind, 'success', useId.text)
      assert.equal(readJson(path.join(env.state, 'bindings.json')).default.project_id, basis.project_id)
      // 未知子命令 / 不存在的目标。
      assert.equal((await run('project nope')).kind, 'error')
      const bad = await run('project use p-00000000-0000-4000-8000-000000000000')
      assert.equal(bad.kind, 'error')
      assert.match(bad.text, /E_NOT_FOUND|找不到/)
    } finally {
      cleanupEnv(other)
    }
  } finally {
    cleanupEnv(env)
  }
})

test('/cobweb case list|check：旧案例只读；FAIL 0 / WARN 2（W_DECISION_INCOMPLETE + W_INDEX_TRUST_STALE）；freeze/add 已接（坏参报 E_CASE_*）', async () => {
  const env = setupEnv()
  try {
    const { run } = boot(env)
    const list = await run('case list')
    assert.equal(list.kind, 'success', list.text)
    assert.match(list.text, /案例 2 个/)
    assert.match(list.text, /案例甲/)
    assert.match(list.text, /案例乙/)
    assert.match(list.text, /c-aaaaaaaaaa/)
    const check = await run('case check')
    assert.equal(check.kind, 'success', check.text)
    assert.match(check.text, /FAIL 0 · WARN 2/)
    assert.match(check.text, /W_DECISION_INCOMPLETE/)
    assert.match(check.text, /W_INDEX_TRUST_STALE/)
    assert.match(check.text, /不是验收结论/)
    for (const sub of ['freeze', 'add']) {
      const r = await run(`case ${sub} x`)
      assert.equal(r.kind, 'error')
      assert.match(r.text, /E_CASE_|E_ROOT|不是存在|找不到/)
    }
    assert.equal((await run('case nope')).kind, 'error')
  } finally {
    cleanupEnv(env)
  }
})

test('/cobweb case freeze|add：把源+草稿冻结成只读案例（锚点/sources 改写、快照指纹），登记外部新式案例', async () => {
  const env = setupEnv()
  try {
    const { run } = boot(env)
    // 草稿放在项目根；source=internal 保留；锚点/来源都是源内相对路径。
    fs.writeFileSync(
      path.join(env.root, 'case.md'),
      [
        '---',
        'type: Case',
        'title: 冻结演示',
        'description: 把项目里的入口函数冻结成只读案例',
        'family: demo-family',
        'source: { kind: internal, resource: demo, attestation: human:lime, verifiability: none }',
        'sources: [ { id: s1, resource: src/a.js, title: 入口源码 } ]',
        'anchors:',
        '  - { id: a1, at: "src/a.js#f", kind: function, note: 入口函数 }',
        'decisions: []',
        '---',
        '',
        '冻结演示正文。[^s1]',
        '',
      ].join('\n'),
    )
    const frozen = await run('case freeze . --id c-bbbbbbbbbb')
    assert.equal(frozen.kind, 'success', frozen.text)
    const caseDir = path.join(env.lib, 'cases', 'c-bbbbbbbbbb')
    assert.ok(fs.existsSync(path.join(caseDir, 'case.md')), '应生成 case.md')
    assert.ok(fs.existsSync(path.join(caseDir, 'index.md')), '应生成根 index.md')
    assert.ok(fs.existsSync(path.join(caseDir, 'assets/src/src/a.js')), '锚点目标应复制进 assets/src')
    const md = fs.readFileSync(path.join(caseDir, 'case.md'), 'utf8')
    assert.match(md, /at: "assets\/src\/src\/a\.js#f"/)
    assert.match(md, /resource: assets\/src\/src\/a\.js/)
    assert.match(md, /snapshot: \{ kind: folder, source: "local:\.\/|snapshot: \{ kind: folder, source: "local:/)
    assert.match(md, /status: draft/)
    assert.doesNotMatch(md, /verified:/)
    const lc = (await import('../src/cobweb/cases.js')).loadCase('case:c-bbbbbbbbbb', { libraryDir: env.lib })
    assert.equal(lc.found, true)
    assert.equal(lc.issues.some((i) => i.level === 'FAIL'), false, JSON.stringify(lc.issues))

    // add：外部新式案例（用 fixture 改一个不冲突的 ID），只登记 cases.json，不复制、不改外部目录。
    const ext = path.join(env.root, 'external-case')
    fs.mkdirSync(ext, { recursive: true })
    const fixture = path.join(FIXTURES_DIR, 'case.md')
    fs.writeFileSync(path.join(ext, 'case.md'), fs.readFileSync(fixture, 'utf8').replaceAll('c-7a3f9c2e1b', 'c-cccccccccc'))
    fs.cpSync(path.join(FIXTURES_DIR, 'assets'), path.join(ext, 'assets'), { recursive: true })
    const before = fs.readFileSync(path.join(ext, 'case.md'), 'utf8')
    const added = await run(`case add ${ext}`)
    assert.equal(added.kind, 'success', added.text)
    assert.match(added.text, /已登记外部案例 c-cccccccccc/)
    const reg = JSON.parse(fs.readFileSync(path.join(env.state, 'cases.json'), 'utf8'))
    assert.ok(reg.cases.some((c) => c.case_id === 'c-cccccccccc' && c.root === ext))
    const again = await run(`case add ${ext}`)
    assert.equal(again.kind, 'success', again.text)
    assert.match(again.text, /幂等/)
    assert.equal(fs.readFileSync(path.join(ext, 'case.md'), 'utf8'), before, 'add 不得改外部案例')
    // 同 ID 换目录 → 冲突
    const ext2 = path.join(env.root, 'external-case-2')
    fs.cpSync(ext, ext2, { recursive: true })
    const conflict = await run(`case add ${ext2}`)
    assert.equal(conflict.kind, 'error')
    assert.match(conflict.text, /E_CASE_EXISTS/)
  } finally {
    cleanupEnv(env)
  }
})

test('/cobweb link|note|pin|unpin：只写 overlay、by=human:lime、不碰项目/activity/basis；越界拒绝', async () => {
  const env = setupEnv()
  try {
    const { run, byName } = boot(env)
    assert.equal((await run('project init')).kind, 'success')
    const w = await byName.get('cobweb_write').execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '演示', body: '正文。' }, { agent: { session: { id: 'sess-cmd', header: { cwd: env.root } } } })
    assert.equal(w.ok, true)
    const pid = w.project_id
    const projectBytes = () => [path.join(env.webDir, 'overview.md'), path.join(env.webDir, 'index.md'), path.join(env.webDir, 'basis.json'), path.join(env.webDir, 'log.md')].map((f) => fs.readFileSync(f, 'utf8')).join('\u0000')
    const before = projectBytes()
    const activityBefore = readActivityRows(env.state).length

    const link = await run('link project:' + pid + '/overview.md case:c-aaaaaaaaaa --kind related --note 先例')
    assert.equal(link.kind, 'success', link.text)
    assert.match(link.text, /只写 overlay/)
    const note = await run('note project:' + pid + '/overview.md 这条要再核对')
    assert.equal(note.kind, 'success', note.text)
    assert.match(note.text, /n-1/)
    const pin = await run('pin case:c-aaaaaaaaaa#a1')
    assert.equal(pin.kind, 'success', pin.text)
    const unpin = await run('unpin case:c-aaaaaaaaaa#a1')
    assert.equal(unpin.kind, 'success', unpin.text)

    // case scope overlay（pin/unpin 指向案例 → 挂到 case scope）。
    const caseOv = overlayFor({ kind: 'case', id: 'c-aaaaaaaaaa' }, { libraryDir: env.lib })
    assert.equal(caseOv.overlay.pinned.length, 0)
    // project scope overlay：边 + 笔记。
    const { overlay } = overlayFor({ kind: 'project', id: pid }, { libraryDir: env.lib, project: { project_id: pid, root: env.root } })
    assert.equal(overlay.edges.length, 1)
    assert.equal(overlay.edges[0].from, `project:${pid}/overview.md`)
    assert.equal(overlay.edges[0].to, 'case:c-aaaaaaaaaa')
    assert.equal(overlay.edges[0].kind, 'related')
    assert.equal(overlay.edges[0].by, 'human:lime')
    assert.equal(overlay.notes.length, 1)
    assert.equal(overlay.notes[0].id, 'n-1')
    assert.equal(overlay.notes[0].node, `project:${pid}/overview.md`)
    assert.equal(overlay.notes[0].text, '这条要再核对')
    assert.equal(overlay.notes[0].by, 'human:lime')

    assert.equal(projectBytes(), before, 'link/note/pin/unpin 不碰项目/索引/basis/日志')
    assert.equal(readActivityRows(env.state).length, activityBefore, 'overlay 命令不记 activity')

    // 非法 ref → E_OVERLAY_EDGE（overlay 不接受非节点/锚点）；缺参数 → 用法错误。
    const bad = await run('link not-a-ref case:c-aaaaaaaaaa')
    assert.equal(bad.kind, 'error')
    assert.match(bad.text, /E_OVERLAY_EDGE/)
    assert.equal((await run('link')).kind, 'error')
    assert.equal((await run('note')).kind, 'error')
    assert.equal((await run('pin')).kind, 'error')
  } finally {
    cleanupEnv(env)
  }
})

test('/cobweb ask 记 activity(search/command) + 旧 influence 账本各 1；不调 cobweb_find；lib show 记 open/command', async () => {
  const env = setupEnv()
  try {
    const { run } = boot(env)
    const before = readActivityRows(env.state).length
    const ask = await run('ask 做法甲')
    assert.equal(ask.kind, 'success', ask.text)
    assert.match(ask.text, /做法甲/)
    const rows = readActivityRows(env.state).slice(before)
    assert.equal(rows.length, 1, '只记一行 search（不双记）')
    assert.equal(rows[0].kind, 'search')
    assert.equal(rows[0].source, 'command')
    assert.equal(rows[0].scope, 'all')
    assert.equal(rows[0].query, '做法甲')
    assert.ok(Array.isArray(rows[0].refs) && rows[0].refs.length >= 1)
    // 旧账本：库 .state/influence.jsonl
    const ledger = path.join(env.lib, '.state', 'influence.jsonl')
    assert.equal(fs.existsSync(ledger), true)
    const lines = fs.readFileSync(ledger, 'utf8').trim().split('\n').filter(Boolean)
    assert.equal(lines.length, 1)
    assert.equal(JSON.parse(lines[0]).kind, 'ask')

    const show = await run('lib show demo')
    assert.equal(show.kind, 'success', show.text)
    const rows2 = readActivityRows(env.state).slice(before + 1)
    assert.equal(rows2.length, 1)
    assert.equal(rows2[0].kind, 'open')
    assert.equal(rows2[0].source, 'command')
    assert.deepEqual(rows2[0].refs, ['demo/index.md'])
  } finally {
    cleanupEnv(env)
  }
})

test('cobweb_check / session 绑定边界：find/show/check 只在未显式传 root 且有合法 basis 时更 session；显式 root 不重绑', async () => {
  const env = setupEnv()
  try {
    const { run, byName } = boot(env)
    assert.equal((await run('project init')).kind, 'success')
    // 用另一个会话 id，未绑定：find 带合法 basis → 更 session（不改 default）。
    const otherExec = { agent: { session: { id: 'sess-other', header: { cwd: env.root } } } }
    const w = await byName.get('cobweb_write').execute({ path: 'overview.md', type: 'Overview', title: 'Demo', description: '演示', body: '正文。' }, otherExec)
    assert.equal(w.ok, true)
    const pid = w.project_id
    const defaultBefore = readJson(path.join(env.state, 'bindings.json')).default
    // 换一个没绑定过的会话：显式 root → 不重绑。
    const third = { agent: { session: { id: 'sess-third', header: { cwd: os.tmpdir() } } } }
    await byName.get('cobweb_find').execute({ query: 'Demo', scope: 'project', root: env.root }, third)
    let b = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(b.sessions['sess-third'], undefined, '显式 root 不重绑 session')
    assert.equal(b.default.project_id, defaultBefore.project_id)
    // 未显式 root（cwd 在项目里）→ find/check 更 session（不建 basis、不改 default）。
    await byName.get('cobweb_find').execute({ query: 'Demo', scope: 'project' }, { agent: { session: { id: 'sess-third', header: { cwd: env.root } } } })
    b = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(b.sessions['sess-third'].project_id, pid)
    assert.equal(b.default.project_id, defaultBefore.project_id, 'find 不改 default')
    // show 同理（换第四会话）。
    await byName.get('cobweb_show').execute({ ref: `project:${pid}/overview.md` }, { agent: { session: { id: 'sess-fourth', header: { cwd: env.root } } } })
    b = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(b.sessions['sess-fourth'].project_id, pid)
    assert.equal(b.default.project_id, defaultBefore.project_id)
    // check 同理（换第五会话）；无 basis 的目录不建 basis、不绑。
    await byName.get('cobweb_check').execute({}, { agent: { session: { id: 'sess-fifth', header: { cwd: env.root } } } })
    b = readJson(path.join(env.state, 'bindings.json'))
    assert.equal(b.sessions['sess-fifth'].project_id, pid)
    const bare = { agent: { session: { id: 'sess-bare', header: { cwd: os.tmpdir() } } } }
    const alt = setupEnv()
    process.env.DSH_COBWEB_STATE_DIR = env.state
    try {
      // alt 的 state 会临时切走；直接检查 alt 里没有 basis 时不生成 basis。
      await byName.get('cobweb_check').execute({ root: alt.root }, alt ? { agent: { session: { id: 'sess-bare2', header: { cwd: alt.root } } } } : bare)
      assert.equal(fs.existsSync(path.join(alt.root, 'cobweb', 'basis.json')), false)
    } finally {
      cleanupEnv(alt)
    }
  } finally {
    cleanupEnv(env)
  }
})
