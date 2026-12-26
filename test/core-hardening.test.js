// 核心存储加固（task-1）的跨文件回归：
//   1) 写路径严格 YAML 往返（E_YAML_ROUNDTRIP，零落盘、不先写后查）；
//   2) buildResolveCtx 透传 webDir，自定义知识网目录下 project 引用/影响按该目录解析；
//   3) 纯案例库（无 packs/）也能发现/检查案例，不按"没有 packs"跳过。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  writeConcept,
  scanWeb,
  checkWeb,
  checkCases,
  buildResolveCtx,
  resolveAnchorRef,
  writeRegistry,
} from '../src/cobweb/index.js'
import { packDigest, projectStateVersion } from '../src/cobweb/ids.js'
import { writeAtomic } from '../src/bundle.js'
import { setupEnv, cleanupEnv, tmp } from './cobweb-env.mjs'

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function snapshotTree(dir) {
  const out = {}
  const walk = (d, base = '') => {
    if (!fs.existsSync(d)) return
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const rel = base ? `${base}/${ent.name}` : ent.name
      const full = path.join(d, ent.name)
      if (ent.isDirectory()) walk(full, rel)
      else out[rel] = fs.readFileSync(full, 'utf8')
    }
  }
  walk(dir)
  return out
}

test('写路径严格 YAML 往返：number/坏键无法无损读回 → E_YAML_ROUNDTRIP，零落盘、写回调零调用', () => {
  const env = setupEnv()
  try {
    let writes = 0
    const countingWrite = (file, content) => {
      writes++
      return writeAtomic(file, content)
    }

    // 新建：number 会写成未加引号数字、读回变成字符串 → 拒绝（不能静默丢类型）。
    assert.throws(
      () =>
        writeConcept({
          webDir: env.webDir,
          projectRoot: env.root,
          rel: 'constraints/num.md',
          meta: { type: 'Constraint', title: '数字', description: 'x', priority: 3 },
          body: '正文。',
          libraryDir: env.lib,
          write: countingWrite,
        }),
      (e) => {
        assert.equal(e.code, 'E_YAML_ROUNDTRIP')
        assert.match(e.message, /meta 不能无损往返/)
        assert.equal(e.issues?.[0]?.code, 'E_YAML_ROUNDTRIP')
        return true
      },
    )
    // 非普通对象（Date 等）会被 YAML 写成 {}、类型静默丢失：同样写前拒绝。
    assert.throws(
      () =>
        writeConcept({
          webDir: env.webDir,
          projectRoot: env.root,
          rel: 'constraints/date.md',
          meta: { type: 'Constraint', title: '日期', description: 'x', when: new Date('2026-12-19T10:00:00.000Z') },
          body: '正文。',
          libraryDir: env.lib,
          write: countingWrite,
        }),
      (e) => e.code === 'E_YAML_ROUNDTRIP' && /不是普通对象/.test(e.message),
    )
    assert.equal(writes, 0, '往返校验必须在任何写之前')
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'num.md')), false)
    assert.equal(fs.existsSync(path.join(env.webDir, 'index.md')), false, '索引不能先写')
    assert.equal(fs.existsSync(path.join(env.webDir, 'log.md')), false, '日志不能先写')
    assert.deepEqual(snapshotTree(env.webDir), {})

    // 已有概念更新：特殊键名（含换行）把 frontmatter 写坏 → 拒绝；整个 web 目录字节不变。
    const ok = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'overview.md',
      meta: { type: 'Overview', title: 'Demo', description: 'demo' },
      body: '第一版。',
      libraryDir: env.lib,
    })
    assert.equal(ok.ok, true, JSON.stringify(ok.issues))
    const before = snapshotTree(env.webDir)
    writes = 0
    assert.throws(
      () =>
        writeConcept({
          webDir: env.webDir,
          projectRoot: env.root,
          rel: 'overview.md',
          meta: { ['bad\nkey']: 'v' },
          body: '第二版。',
          libraryDir: env.lib,
          write: countingWrite,
        }),
      (e) => e.code === 'E_YAML_ROUNDTRIP',
    )
    assert.equal(writes, 0, '失败路径不能调用写回调')
    assert.deepEqual(snapshotTree(env.webDir), before, '失败后概念/索引/日志/basis 一字节不变')

    // 合法 URL/转义/多行正文仍能无损往返并落盘（needsQuote 的流量上下文引号不破坏内容）。
    const specialUrl = 'https://example.com/a,b#c(d)'
    const ok2 = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'overview.md',
      meta: {
        title: 'Demo 2',
        tags: [specialUrl],
        sources: [{ id: 's1', resource: specialUrl, title: 'x: "y" \\ z' }],
      },
      body: '正文 "x" 与 \\ 保留。\n第二行。',
      libraryDir: env.lib,
    })
    assert.equal(ok2.ok, true, JSON.stringify(ok2.issues))
    const got = scanWeb(env.webDir).concepts.get('overview.md')
    assert.deepEqual(got.meta.tags, [specialUrl])
    assert.equal(got.meta.sources[0].resource, specialUrl)
    assert.equal(got.meta.sources[0].title, 'x: "y" \\ z')
    assert.match(got.body, /正文 "x" 与 \\ 保留。/)
    assert.match(got.body, /第二行/)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('buildResolveCtx 透传 webDir（相对/绝对/默认）；自定义目录下 project 引用与影响按该目录解析', () => {
  const env = setupEnv()
  try {
    const customRel = 'docs/knowledge'
    const customAbs = path.join(env.root, customRel)
    assert.equal(buildResolveCtx({ root: env.root, webDir: customRel, libraryDir: env.lib }).webDir, customRel, '相对 webDir 原样保留')
    assert.equal(buildResolveCtx({ root: env.root, webDir: customAbs, libraryDir: env.lib }).webDir, customAbs, '绝对 webDir 归一后原样')
    assert.equal(buildResolveCtx({ root: env.root, libraryDir: env.lib }).webDir, 'cobweb', '默认 cobweb')

    // 自定义目录里写 overview → 概念与 basis 都建在该目录。
    const overview = writeConcept({
      webDir: customRel,
      projectRoot: env.root,
      rel: 'overview.md',
      meta: { type: 'Overview', title: '自定义目录', description: '自定义 webDir' },
      body: '正文。',
      libraryDir: env.lib,
    })
    assert.equal(overview.ok, true, JSON.stringify(overview.issues))
    assert.equal(fs.existsSync(path.join(customAbs, 'overview.md')), true)
    assert.equal(fs.existsSync(path.join(customAbs, 'basis.json')), true)
    const pid = overview.project_id

    writeRegistry({ schema: 'dsh-cobweb/projects@1', projects: [{ project_id: pid, name: '自定义目录', roots: [env.root] }] })

    // 自定义目录下写 Decision：refs 与 influences 都指向同项目概念，必须经 ctx.webDir 解析 basis。
    // 指向当前项目自身的 project: 影响不自动钉 version（写这条 Decision 本身会改项目摘要，钉了会立刻自引用成陈旧）。
    const decision = writeConcept({
      webDir: customRel,
      projectRoot: env.root,
      rel: 'decisions/use-custom.md',
      meta: {
        type: 'Decision',
        title: '自定义目录引用',
        description: '引用同项目概念',
        question_key: 'demo.custom_dir',
        choice: '甲',
        why: '验证自定义 webDir',
        refs: [`project:${pid}/overview.md`],
        influences: [{ node: `project:${pid}/overview.md`, role: 'framing', effect: '按自定义目录解析项目节点', evidence: 'overview 在 docs/knowledge' }],
      },
      body: '正文。',
      libraryDir: env.lib,
    })
    assert.equal(decision.ok, true, JSON.stringify(decision.issues))
    assert.equal(decision.warnings.some((w) => w.code === 'W_PROJECT_UNREGISTERED'), false, '已注册项目不应报未注册')
    assert.equal(decision.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false, '自项目影响写后不应立刻报陈旧')
    const meta = scanWeb(customAbs).concepts.get('decisions/use-custom.md').meta
    assert.equal('version' in meta.influences[0], false, '当前项目自身的 project: 影响不自动钉 version')
    assert.equal(meta.influences[0].version, undefined)
    const chk = checkWeb({ root: env.root, webDir: customRel, libraryDir: env.lib })
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.equal(chk.warnings.some((w) => w.code === 'W_PROJECT_UNREGISTERED'), false)
    assert.equal(chk.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false, 'check 也不应立刻报陈旧')

    // 回归保护：ctx 缺 webDir 时会去默认 cobweb/ 找 basis，解析不到自定义目录里的概念。
    const noWebDir = buildResolveCtx({ root: env.root, libraryDir: env.lib, projects: [{ project_id: pid, name: '自定义目录', roots: [env.root] }] })
    assert.equal(resolveAnchorRef(`project:${pid}/overview.md`, noWebDir).resolved, false, '默认 cobweb/ 下没有 basis')
    const withWebDir = buildResolveCtx({ root: env.root, webDir: customRel, libraryDir: env.lib, projects: [{ project_id: pid, name: '自定义目录', roots: [env.root] }] })
    const resolved = resolveAnchorRef(`project:${pid}/overview.md`, withWebDir)
    assert.equal(resolved.resolved, true)
    assert.equal(resolved.file, path.join(customAbs, 'overview.md'))
  } finally {
    cleanupEnv(env)
  }
})

test('project: 影响钉版本：自项目跳过自动钉（无 version、写后不立刻 stale）；外部项目 / theory / case 仍钉', () => {
  const env = setupEnv()
  const rootB = tmp('ext-project-')
  try {
    // A = env.root（默认 cobweb）；B = 外部项目（默认 cobweb）。
    const aOverview = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'overview.md',
      meta: { type: 'Overview', title: 'A', description: '项目 A' },
      body: 'A。',
      libraryDir: env.lib,
    })
    const aElement = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'elements/a.md',
      meta: { type: 'Element', title: 'A 元素', description: 'A 的元素', paths: ['src/a.js'] },
      body: 'A 元素。',
      libraryDir: env.lib,
    })
    assert.equal(aOverview.ok && aElement.ok, true)

    const bWeb = path.join(rootB, 'cobweb')
    const bOverview = writeConcept({
      webDir: bWeb,
      projectRoot: rootB,
      rel: 'overview.md',
      meta: { type: 'Overview', title: 'B', description: '项目 B' },
      body: 'B。',
      libraryDir: env.lib,
    })
    assert.equal(bOverview.ok, true, JSON.stringify(bOverview.issues))
    const pidA = aOverview.project_id
    const pidB = bOverview.project_id
    assert.notEqual(pidA, pidB)
    writeRegistry({
      schema: 'dsh-cobweb/projects@1',
      projects: [
        { project_id: pidA, name: 'A', roots: [env.root] },
        { project_id: pidB, name: 'B', roots: [rootB] },
      ],
    })

    const digest = packDigest(env.packDir)
    const theoryRef = `theory:demo@${digest}/procedures/foo.md`

    // 同一条 Decision 里：自项目 project: + theory + case。自项目留空，theory/case 仍自动钉。
    const selfDec = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'decisions/self-project.md',
      meta: {
        type: 'Decision',
        title: '自项目影响',
        description: '指向当前项目自身',
        question_key: 'demo.self_project',
        choice: '甲',
        why: '验证自项目跳过钉版本',
        influences: [
          { node: `project:${pidA}/elements/a.md`, role: 'framing', effect: '按当前项目状态理解问题', evidence: 'elements/a.md 是当前项目元素' },
          { node: theoryRef, role: 'constraint', effect: '把校验放进工具', evidence: '原文说手工提示不可靠' },
          { node: 'case:c-aaaaaaaaaa#a1', role: 'option', effect: '参考单一布尔驱动', evidence: '案例锚点 a1' },
        ],
      },
      body: '正文。',
      libraryDir: env.lib,
    })
    assert.equal(selfDec.ok, true, JSON.stringify(selfDec.issues))
    assert.equal(selfDec.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false, '写后返回值不应立刻报 W_INFLUENCE_VERSION_STALE')
    const selfMeta = scanWeb(env.webDir).concepts.get('decisions/self-project.md').meta
    assert.equal(selfMeta.influences.length, 3)
    assert.equal('version' in selfMeta.influences[0], false, '自项目影响 version 不落盘')
    assert.equal(selfMeta.influences[0].version, undefined)
    assert.equal(selfMeta.influences[1].version, digest, 'theory 仍钉 digest')
    assert.match(selfMeta.influences[2].version, /^(?:snapshot|casefile):sha256:[0-9a-f]{64}$/, 'case 仍钉案例版本')
    const selfRaw = fs.readFileSync(path.join(env.webDir, 'decisions/self-project.md'), 'utf8')
    assert.doesNotMatch(selfRaw, /cobweb:sha256/, '自项目版本不应写进文件')
    let chk = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.equal(chk.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false, 'post-check 不应立刻报 W_INFLUENCE_VERSION_STALE')

    // 更新同一条自项目 Decision（可变字段）：仍不产生 version、不立刻 stale。
    const selfUpdated = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'decisions/self-project.md',
      meta: { outcome: { observed: '仍成立' }, review: { verdict: '成立' } },
      libraryDir: env.lib,
    })
    assert.equal(selfUpdated.ok, true, JSON.stringify(selfUpdated.issues))
    assert.equal(selfUpdated.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false)
    const selfMeta2 = scanWeb(env.webDir).concepts.get('decisions/self-project.md').meta
    assert.equal(selfMeta2.influences[0].version, undefined)
    chk = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(chk.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false)

    // 外部项目：仍按写入时解析出的项目状态摘要自动钉住，写后不 stale。
    const versionB = projectStateVersion(rootB)
    const extDec = writeConcept({
      webDir: env.webDir,
      projectRoot: env.root,
      rel: 'decisions/ext-project.md',
      meta: {
        type: 'Decision',
        title: '外部项目影响',
        description: '指向外部项目',
        question_key: 'demo.ext_project',
        choice: '甲',
        why: '验证外部项目仍钉',
        influences: [{ node: `project:${pidB}/overview.md`, role: 'framing', effect: '参考外部项目状态', evidence: 'B 的 overview' }],
      },
      body: '正文。',
      libraryDir: env.lib,
    })
    assert.equal(extDec.ok, true, JSON.stringify(extDec.issues))
    assert.equal(extDec.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false, '外部项目未变时不该 stale')
    const extMeta = scanWeb(env.webDir).concepts.get('decisions/ext-project.md').meta
    assert.equal(extMeta.influences[0].version, versionB, '外部 project 版本按写入时解析结果钉住')
    assert.match(extMeta.influences[0].version, /^cobweb:sha256:[0-9a-f]{64}$/)
    chk = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.equal(chk.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE'), false)

    // 外部项目后来变了：旧 pin 保留、不自动改，check 才报 W_INFLUENCE_VERSION_STALE（钉住有意义）。
    const bChanged = writeConcept({
      webDir: bWeb,
      projectRoot: rootB,
      rel: 'overview.md',
      meta: { description: '项目 B（已变更）' },
      libraryDir: env.lib,
    })
    assert.equal(bChanged.ok, true, JSON.stringify(bChanged.issues))
    assert.notEqual(projectStateVersion(rootB), versionB)
    chk = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))
    assert.ok(chk.warnings.some((w) => w.code === 'W_INFLUENCE_VERSION_STALE' && w.path === 'decisions/ext-project.md'), '外部项目变更后应报 stale')
    const extMeta2 = scanWeb(env.webDir).concepts.get('decisions/ext-project.md').meta
    assert.equal(extMeta2.influences[0].version, versionB, '旧 pin 保留、不自动迁移')
  } finally {
    cleanupEnv(env)
    fs.rmSync(rootB, { recursive: true, force: true })
  }
})

test('纯案例库（只有 cases/、没有 packs/）：checkCases 与 buildResolveCtx 仍发现/检查；两目录都没有才跳过', () => {
  const env = setupEnv()
  try {
    const lib = tmp('pure-cases-')
    const cid = 'c-bbbbbbbbbb'
    const cdir = path.join(lib, 'cases', cid)
    writeFile(path.join(cdir, 'assets', 'src', 'a.js'), 'export const f = () => 1\n')
    writeFile(
      path.join(cdir, 'case.md'),
      [
        '---',
        'type: Case',
        `case_id: ${cid}`,
        'title: 纯案例',
        'description: 没有 packs 的案例',
        'family: pure-family',
        'source: { kind: local, resource: "project:p-00000000-0000-4000-8000-000000000000", verifiability: none }',
        'status: draft',
        'generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T12:10:00.000Z" }',
        'snapshot: { kind: folder, source: "src/", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: linked }',
        'sources: [ { id: s1, resource: "assets/src/a.js" } ]',
        '---',
        '',
        '## 决定',
        '',
        '* 正文。',
        '',
      ].join('\n'),
    )
    writeFile(path.join(cdir, 'index.md'), '---\nokf_version: "0.3"\ntitle: 纯案例\n---\n\n* [纯案例](case.md)\n')

    const cc = checkCases({ libraryDir: lib })
    assert.equal(cc.issues.some((i) => i.level === 'FAIL'), false, JSON.stringify(cc.issues))
    assert.equal(cc.notes.some((n) => /packs/.test(n)), false, '有 cases/ 就不该按"没有 packs"跳过')
    const ctx = buildResolveCtx({ root: env.root, libraryDir: lib })
    assert.deepEqual(ctx.cases.map((c) => c.case_id), [cid], 'buildResolveCtx 发现纯案例库里的案例')
    const cw = checkWeb({ root: env.root, scope: 'case', libraryDir: lib })
    assert.equal(cw.ok, true, JSON.stringify(cw.issues))

    // 空库（packs/ 与 cases/ 都没有）：只读跳过，不报 FAIL。
    const empty = tmp('empty-lib-')
    const skipped = checkCases({ libraryDir: empty })
    assert.equal(skipped.issues.filter((i) => i.level === 'FAIL').length, 0)
    assert.ok(skipped.notes.some((n) => /packs\/cases/.test(n)))
  } finally {
    cleanupEnv(env)
  }
})
