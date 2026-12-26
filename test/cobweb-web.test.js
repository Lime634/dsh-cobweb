import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

import {
  WEB_VERSION,
  CONCEPT_TYPES,
  writeConcept,
  removeConcept,
  checkWeb,
  loadProject,
  scanWeb,
  expectedIndexes,
  findProjectRoot,
  hasProjectMarker,
  buildRecallText,
  buildBootstrapText,
  PLUGIN_VERSION,
  tierOf,
} from '../src/cobweb/index.js'
import { writeAtomic } from '../src/bundle.js'
import { packDigest } from '../src/cobweb/ids.js'
import { lintDir } from '../src/lint.js'
import { approxTokens } from '../src/influence.js'
import { setupEnv, cleanupEnv, tmp, readJson, PLUGIN_DIR } from './cobweb-env.mjs'

const pkg = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, 'package.json'), 'utf8'))

function write(env, rel, meta, body, extra = {}) {
  return writeConcept({
    webDir: env.webDir,
    projectRoot: env.root,
    rel,
    meta,
    body,
    libraryDir: env.lib,
    ...extra,
  })
}

const DEC = (over = {}) => ({
  type: 'Decision',
  title: '用甲',
  description: '为什么用甲',
  question_key: 'demo.use_a',
  choice: '甲',
  why: '甲更稳',
  ...over,
})

function failCount(dir) {
  return lintDir(dir, { profile: 'local' }).findings.filter((f) => f.level === 'FAIL')
}

test('写概念会建根索引、目录索引与日志，check 通过，且 lintDir local 无 FAIL', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo 项目', description: '演示项目是什么' }, '这是 Demo。')
    write(
      env,
      'elements/entry.md',
      { type: 'Element', title: '入口', description: '入口文件', paths: ['src/a.js'] },
      '见 [概览](../overview.md)。',
    )
    write(env, 'decisions/use-foo.md', DEC({ refs: ['demo/procedures/foo.md'] }), '借了库里的做法甲。')

    // 根索引：okf_version 必须是带引号的字符串；title/description 跟 Overview 走。
    const rootIndex = fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8')
    assert.match(rootIndex, /^---\n/)
    assert.match(rootIndex, /okf_version: "0\.3"/)
    assert.match(rootIndex, /cobweb_version: "0\.1"/)
    assert.match(rootIndex, /title: Demo 项目/)
    assert.match(rootIndex, /description: 演示项目是什么/)
    assert.match(rootIndex, /# 概念\n\* \[Demo 项目\]\(overview\.md\) - 演示项目是什么/)
    assert.match(rootIndex, /elements\/index\.md/)
    assert.match(rootIndex, /decisions\/index\.md/)

    // 目录索引：一行一条 `* [标题](相对路径) - 描述`，无 frontmatter。
    const dirIndex = fs.readFileSync(path.join(env.webDir, 'elements', 'index.md'), 'utf8')
    assert.equal(dirIndex.startsWith('# '), true)
    assert.match(dirIndex, /\* \[入口\]\(entry\.md\) - 入口文件/)
    assert.doesNotMatch(dirIndex, /^---/m)

    // 日志：`## YYYY-MM-DD` 最新在上，记了新增。
    const log = fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8')
    assert.match(log, /^## \d{4}-\d{2}-\d{2}$/m)
    assert.match(log, /- 新增「Demo 项目」overview\.md/)
    assert.match(log, /- 新增「入口」elements\/entry\.md/)
    assert.match(log, /- 新增「用甲」decisions\/use-foo\.md/)

    const checked = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(checked.ok, true, JSON.stringify(checked.issues))
    assert.equal(checked.concepts, 3)
    assert.equal(checked.counts.Overview, 1)
    assert.equal(checked.counts.Element, 1)
    assert.equal(checked.counts.Decision, 1)
    assert.ok(checked.gaps.includes('Architecture'))
    assert.equal(checked.web, 'cobweb')
    assert.equal(checked.basis.present, true)
    assert.equal(checked.issues.filter((i) => i.level === 'FAIL').length, 0)

    assert.deepEqual(failCount(env.webDir), [])
  } finally {
    cleanupEnv(env)
  }
})

test('generated 每次写入署名 dsh-cobweb/<版本> + RFC3339，status 默认 draft，绝不写 verified', () => {
  const env = setupEnv()
  try {
    const r = write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '演示' }, '正文。')
    const { meta } = scanWeb(env.webDir).concepts.get('overview.md')
    assert.equal(r.status, 'draft')
    assert.equal(meta.status, 'draft')
    assert.equal(meta.generated.by, `dsh-cobweb/${pkg.version}`)
    assert.equal(r.generated.by, `dsh-cobweb/${pkg.version}`)
    assert.match(meta.generated.at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    assert.equal('verified' in meta, false)

    const r2 = write(env, 'decisions/a.md', DEC(), '正文。', { pluginVersion: '9.9.9' })
    assert.equal(r2.generated.by, 'dsh-cobweb/9.9.9')
    const r3 = write(env, 'constraints/a.md', { type: 'Constraint', title: '约束甲', description: '不能破的约束' }, '正文。', { pluginVersion: 'dsh-cobweb/9.9.9' })
    assert.equal(r3.generated.by, 'dsh-cobweb/9.9.9')
    assert.equal(PLUGIN_VERSION, pkg.version)
  } finally {
    cleanupEnv(env)
  }
})

test('Element 必须带真实 paths；缺 paths、指向不存在、越界与符号链接逃逸都不写盘', () => {
  const env = setupEnv()
  try {
    const outside = tmp('cobweb-outside-')
    fs.writeFileSync(path.join(outside, 'secret.txt'), 'x')
    fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(env.root, 'src', 'link.txt'))

    assert.throws(() => write(env, 'elements/x.md', { type: 'Element', title: 'X', description: 'x' }), /E_PATHS_REQUIRED/)
    assert.equal(fs.existsSync(path.join(env.webDir, 'elements', 'x.md')), false)
    assert.throws(() => write(env, 'elements/y.md', { type: 'Element', title: 'Y', description: 'y', paths: ['src/nope.js'] }), /E_PATH_MISSING/)
    assert.equal(fs.existsSync(path.join(env.webDir, 'elements', 'y.md')), false)
    for (const unsafe of ['../outside.txt', '/etc/passwd', 'src/../../etc/passwd', 'C:\\Windows\\x']) {
      assert.throws(() => write(env, 'elements/z.md', { type: 'Element', title: 'Z', description: 'z', paths: [unsafe] }), /E_PATH_UNSAFE/, unsafe)
    }
    assert.throws(() => write(env, 'elements/link.md', { type: 'Element', title: '链接', description: '链接', paths: ['src/link.txt'] }), /E_PATH_UNSAFE/)
    assert.equal(fs.existsSync(path.join(env.webDir, 'elements', 'link.md')), false)
    const ok = write(env, 'elements/dir.md', { type: 'Element', title: '目录', description: '目录', paths: ['src', 'README.md'] })
    assert.equal(ok.created, true)
  } finally {
    cleanupEnv(env)
  }
})

test('refs：包路径/URL/node ID（写 strict / 查 lenient）；未装包只 WARN；语法错 E_NODE_ID', () => {
  const env = setupEnv()
  try {
    const digest = packDigest(env.packDir)
    const theoryRef = `theory:demo@${digest}/procedures/foo.md`
    write(env, 'decisions/a.md', DEC({ refs: ['demo/procedures/foo.md'] }), '依据[^s1]', {})
    assert.throws(
      () => write(env, 'decisions/b.md', DEC({ title: '用乙', refs: ['demo/procedures/missing.md'] })),
      /E_REF_MISSING/,
    )
    assert.throws(
      () => write(env, 'decisions/c.md', DEC({ title: '越界引用', refs: ['../packs/demo/procedures/foo.md'] })),
      /E_NODE_ID/,
    )
    // URL 不需要在库里；node ID 写 strict：已知 case 的节点/锚点、同 digest theory 可解析。
    const okUrl = write(env, 'decisions/d.md', DEC({ title: '引用外部', refs: ['https://example.com/spec'] }))
    assert.equal(okUrl.created, true)
    const okNodes = write(env, 'decisions/e.md', DEC({ title: '引用节点', refs: [theoryRef, 'case:c-aaaaaaaaaa', 'case:c-aaaaaaaaaa#a1'] }))
    assert.equal(okNodes.ok, true, JSON.stringify(okNodes.issues))
    // 未知 case / 同 digest 缺 rel / 异 digest：写 strict 规则。
    assert.throws(() => write(env, 'decisions/f.md', DEC({ title: '未知案例', refs: ['case:c-ffffffffff'] })), /E_REF_MISSING/)
    assert.throws(
      () => write(env, 'decisions/g.md', DEC({ title: '缺 rel', refs: [`theory:demo@${digest}/procedures/nope.md`] })),
      /E_REF_MISSING/,
    )
    // 旧 digest（异 digest）：允许 + W_THEORY_VERSION_STALE（旧 pin 保留）。
    const oldDigest = 'sha256:' + '0'.repeat(64)
    const oldPin = write(env, 'decisions/h.md', DEC({ title: '旧版本', refs: [`theory:demo@${oldDigest}/procedures/foo.md`] }))
    assert.equal(oldPin.ok, true)
    assert.ok(oldPin.warnings.some((w) => w.code === 'W_THEORY_VERSION_STALE'))
    // 包未装：可携带，只 WARN（写不拦）。
    const uninstalled = write(env, 'decisions/i.md', DEC({ title: '未装包', refs: ['other-pack/procedures/x.md'] }))
    assert.equal(uninstalled.ok, true)
    assert.ok(uninstalled.warnings.some((w) => w.code === 'W_REF_MISSING'))

    // 同一个 web 换一个没有这个库的 libraryDir：ok 仍为 true，只是多一条 WARN。
    const otherLib = tmp('cobweb-empty-lib-')
    const checked = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: otherLib })
    assert.equal(checked.ok, true, JSON.stringify(checked.issues))
    assert.equal(checked.issues.filter((i) => i.level === 'FAIL').length, 0)
    const warns = checked.issues.filter((i) => i.level === 'WARN')
    assert.ok(warns.some((w) => w.code === 'W_REF_MISSING' && w.path === 'decisions/a.md'))
    assert.equal(warns.some((w) => w.code === 'W_REF_MISSING' && w.path === 'decisions/i.md'), true)
    assert.equal(warns.every((w) => w.code === 'W_REF_MISSING'), true)
  } finally {
    cleanupEnv(env)
  }
})

test('正文链接断了会被拦下；代码里的链接不算链接，合法相对链接可点开', () => {
  const env = setupEnv()
  try {
    assert.throws(() => write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: 'demo' }, '见 [不存在](nope.md)。'), /E_LINK_BROKEN/)
    assert.equal(fs.existsSync(path.join(env.webDir, 'overview.md')), false)
    write(env, 'elements/entry.md', { type: 'Element', title: '入口', description: '入口', paths: ['src/a.js'] }, '入口。')
    const ok = write(
      env,
      'overview.md',
      { type: 'Overview', title: 'Demo', description: 'demo' },
      ['正文见 [入口](elements/entry.md) 与 [源码](../src/a.js)。', '', '行内代码不算：`[假的](nope.md)`。', '', '```md', '[代码块里的也不查](also-nope.md)', '```'].join('\n'),
    )
    assert.equal(ok.created, true)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('更新保留省略字段、verified/sources/未知字段与正文；刷新 generated；stable 只认 tierOf 当前的人确认', () => {
  const env = setupEnv()
  try {
    // generated.at 与 verified.at 同一时刻：tierOf 判 human-reviewed，stable 成立。
    const first = write(
      env,
      'overview.md',
      {
        type: 'Overview',
        title: 'Demo',
        description: '第一版',
        tags: ['a', 'b'],
        sources: [{ id: 's1', resource: 'https://example.com/spec', title: 'Spec' }],
        verified: [{ by: 'human:alice', at: '2026-12-19T10:00:00.000Z' }],
        custom: { keep: 'me' },
        status: 'stable',
      },
      '第一版正文。',
      { now: Date.parse('2026-12-19T10:00:00.000Z') },
    )
    assert.equal(first.status, 'stable')
    assert.equal(tierOf(scanWeb(env.webDir).concepts.get('overview.md').meta), 'human-reviewed')

    // agent 改写：省略字段保留，generated 前进到 11:00；旧 verified（10:00）早于 generated.at，
    // tierOf 变成 unverified → stable 必须回到 draft（旧 verified 不能继续撑 stable）。
    const second = write(env, 'overview.md', { description: '第二版' }, undefined, { now: Date.parse('2026-12-19T11:00:00.000Z') })
    assert.equal(second.created, false)
    const { meta, body } = scanWeb(env.webDir).concepts.get('overview.md')
    assert.equal(meta.type, 'Overview')
    assert.equal(meta.title, 'Demo')
    assert.equal(meta.description, '第二版')
    assert.equal(meta.status, 'draft')
    assert.equal(tierOf(meta), 'unverified')
    assert.deepEqual(meta.tags, ['a', 'b'])
    assert.deepEqual(meta.sources, [{ id: 's1', resource: 'https://example.com/spec', title: 'Spec' }])
    assert.deepEqual(meta.verified, [{ by: 'human:alice', at: '2026-12-19T10:00:00.000Z' }])
    assert.deepEqual(meta.custom, { keep: 'me' })
    assert.equal(meta.generated.at, '2026-12-19T11:00:00.000Z')
    assert.match(body, /第一版正文/)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)
    assert.deepEqual(failCount(env.webDir), [])

    // 带本轮仍有效的人确认（at >= 本次 generated.at）并显式要 stable：可以保住 stable；旧 verified 仍保留。
    const kept = write(
      env,
      'overview.md',
      {
        status: 'stable',
        verified: [
          { by: 'human:alice', at: '2026-12-19T10:00:00.000Z' },
          { by: 'human:bob', at: '2026-12-19T11:05:00.000Z' },
        ],
      },
      undefined,
      { now: Date.parse('2026-12-19T11:05:00.000Z') },
    )
    assert.equal(kept.status, 'stable')
    const { meta: keptMeta } = scanWeb(env.webDir).concepts.get('overview.md')
    assert.equal(tierOf(keptMeta), 'human-reviewed')
    assert.equal(keptMeta.verified.length, 2, '旧 verified 历史原样保留')
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)

    // stable 没有 human verified 撑着：agent 改写后回到 draft。
    const downgraded = write(env, 'decisions/stable-no-verified.md', DEC({ title: '无人确认', status: 'stable' }), '正文。')
    assert.equal(downgraded.status, 'draft')

    // 只有旧 verified（时间早于本次 generated.at）的 stable：仍然回 draft（与 tierOf 一致）。
    const oldVerifiedOnly = write(
      env,
      'decisions/stable-old-verified.md',
      DEC({ title: '旧确认', status: 'stable', verified: [{ by: 'human:alice', at: '2026-12-19T09:00:00.000Z' }] }),
      '正文。',
      { now: Date.parse('2026-12-19T10:00:00.000Z') },
    )
    assert.equal(oldVerifiedOnly.status, 'draft')
    assert.equal(tierOf(scanWeb(env.webDir).concepts.get('decisions/stable-old-verified.md').meta), 'unverified')

    // 自证：verified.by 等于 generated.by 会被拒绝。
    assert.throws(
      () => write(env, 'decisions/self.md', DEC({ title: '自证', verified: [{ by: `dsh-cobweb/${pkg.version}`, at: '2026-12-19T09:00:00.000Z' }] })),
      /E_TRUST_SELF_VERIFIED/,
    )
  } finally {
    cleanupEnv(env)
  }
})

test('Decision 契约：必填/形状/influences 校验、版本钉住、可原地修订/删除/改类型、字段级日志', () => {
  const env = setupEnv()
  try {
    const digest = packDigest(env.packDir)
    const theoryRef = `theory:demo@${digest}/procedures/foo.md`

    // 三字段缺任一 → E_DECISION_REQUIRED（零落盘）。
    for (const missing of ['question_key', 'choice', 'why']) {
      const meta = DEC()
      delete meta[missing]
      assert.throws(() => write(env, `decisions/missing-${missing}.md`, meta), /E_DECISION_REQUIRED/)
      assert.equal(fs.existsSync(path.join(env.webDir, `decisions/missing-${missing}.md`)), false)
    }
    // 非 Decision 带决定字段 → E_FIELD_NOT_APPLICABLE。
    assert.throws(() => write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: 'x', question_key: 'demo.x' }), (e) => e.code === 'E_FIELD_NOT_APPLICABLE')
    // 语法/形状。
    assert.throws(() => write(env, 'decisions/bad-qk.md', DEC({ question_key: 'Bad Key' })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/bad-opts.md', DEC({ options: ['只有一个'] })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/not-in-opts.md', DEC({ options: ['甲', '乙'], choice: '丙' })), (e) => e.code === 'E_CHOICE_NOT_IN_OPTIONS')
    assert.throws(() => write(env, 'decisions/bad-at.md', DEC({ decided_at: '2026-12-19' })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/bad-outcome.md', DEC({ outcome: { numbers: '1' } })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/bad-review.md', DEC({ review: { verdict: '还行' } })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/bad-alt.md', DEC({ alternatives: [{ rejected_because: 'x' }] })), (e) => e.code === 'E_DECISION_SHAPE')
    // influences：形状/role/decisive 双证据；URL/包路径 → E_NODE_ID；版本不符 → E_INFLUENCE_VERSION；未知 case 未钉 → E_INFLUENCE_UNPINNED。
    const inf = (over = {}) => ({ node: theoryRef, role: 'constraint', effect: '把校验放进工具', evidence: '原文说手工提示不可靠', ...over })
    assert.throws(() => write(env, 'decisions/inf-role.md', DEC({ influences: [inf({ role: 'nope' })] })), (e) => e.code === 'E_INFLUENCE_ROLE')
    assert.throws(() => write(env, 'decisions/inf-no-ev.md', DEC({ influences: [inf({ evidence: '' })] })), (e) => e.code === 'E_DECISION_SHAPE')
    assert.throws(() => write(env, 'decisions/inf-dec-cf.md', DEC({ influences: [inf({ role: 'decisive' })] })), (e) => e.code === 'E_DECISIVE_NO_COUNTERFACTUAL')
    assert.throws(() => write(env, 'decisions/inf-dec-ev.md', DEC({ influences: [inf({ role: 'decisive', counterfactual: '没有它就会选乙', evidence: '' })] })), /E_DECISION_SHAPE|E_DECISIVE_NO_EVIDENCE/)
    assert.throws(() => write(env, 'decisions/inf-url.md', DEC({ influences: [inf({ node: 'https://example.com/x' })] })), (e) => e.code === 'E_NODE_ID')
    assert.throws(() => write(env, 'decisions/inf-legacy.md', DEC({ influences: [inf({ node: 'demo/procedures/foo.md' })] })), (e) => e.code === 'E_NODE_ID')
    assert.throws(() => write(env, 'decisions/inf-ver.md', DEC({ influences: [inf({ node: `theory:demo@sha256:${'0'.repeat(64)}/procedures/foo.md`, version: digest })] })), /E_INFLUENCE_VERSION|E_DECISION_SHAPE/)
    assert.throws(() => write(env, 'decisions/inf-target.md', DEC({ influences: [inf({ node: `theory:demo@${digest}/procedures/nope.md` })] })), (e) => e.code === 'E_INFLUENCE_TARGET')
    assert.throws(() => write(env, 'decisions/inf-unpinned.md', DEC({ influences: [inf({ node: 'case:c-ffffffffff' })] })), (e) => e.code === 'E_INFLUENCE_UNPINNED')

    // 合法 Decision：decisive 双证据 + 备选缺 evidence → W_ALT_NO_EVIDENCE（不抛）。
    const good = write(
      env,
      'decisions/d-good.md',
      DEC({
        title: '用甲',
        options: ['甲', '乙'],
        choice: '甲',
        why: '甲更稳',
        decided_at: '2026-12-19T10:00:00.000Z',
        influences: [
          inf({ role: 'decisive', counterfactual: '没有它就会选乙' }),
          { node: 'case:c-aaaaaaaaaa#a1', role: 'option', effect: '参考了单一布尔驱动', evidence: '案例锚点 a1' },
        ],
        alternatives: [{ option: '乙', rejected_because: '不稳', when_better: '乙更简单时' }],
      }),
      '正文。',
    )
    assert.equal(good.ok, true, JSON.stringify(good.issues))
    assert.ok(good.warnings.some((w) => w.code === 'W_ALT_NO_EVIDENCE'))
    assert.equal(good.status, 'draft')
    // 影响自动并入 basis（theory digest + case pin）。
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis.basis.theory.some((t) => t.pack === 'demo' && t.digest === digest), true)
    assert.equal(basis.basis.cases.some((c) => c.case_id === 'c-aaaaaaaaaa'), true)

    // influence 版本自动钉住并真实落盘：theory → digest；case → 案例当前版本（snapshot:/casefile:）。
    const goodPath = path.join(env.webDir, 'decisions', 'd-good.md')
    const goodMeta = scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta
    assert.equal(goodMeta.influences.length, 2)
    assert.equal(goodMeta.influences[0].version, digest)
    assert.match(goodMeta.influences[1].version, /^(?:snapshot|casefile):sha256:[0-9a-f]{64}$/)
    const goodRaw = fs.readFileSync(goodPath, 'utf8')
    assert.match(goodRaw, /version: "sha256:[0-9a-f]{64}"/)
    assert.match(goodRaw, /version: "(?:snapshot|casefile):sha256:[0-9a-f]{64}"/)
    assert.equal(good.warnings.some((w) => /W_INFLUENCE_VERSION/.test(w.code)), false)

    // 项目侧复盘/outcome 流程已移除：只写 review.verdict=成立 且无 outcome 不再 W_REVIEW_NO_OUTCOME（写入与 check 都不提示）。
    const reviewOnly = write(
      env,
      'decisions/review-only.md',
      DEC({ title: '只写复盘', question_key: 'demo.review_only', choice: '甲', why: '先记决定', review: { verdict: '成立', note: '回看仍成立' } }),
    )
    assert.equal(reviewOnly.ok, true, JSON.stringify(reviewOnly.issues))
    assert.equal(reviewOnly.warnings.some((w) => w.code === 'W_REVIEW_NO_OUTCOME'), false)
    const reviewCheck = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib, scope: 'project' })
    assert.equal(reviewCheck.ok, true, JSON.stringify(reviewCheck.issues))
    assert.equal(reviewCheck.warnings.some((w) => w.code === 'W_REVIEW_NO_OUTCOME'), false, '项目侧不再提示 W_REVIEW_NO_OUTCOME')
    // 面板/网络读模型（projects.js 的 loadProject check）同样不再提示 W_REVIEW_NO_OUTCOME。
    const projectView = loadProject(env.root, { libraryDir: env.lib, withReadiness: false })
    assert.equal(projectView.check.ok, true, JSON.stringify(projectView.check.issues))
    assert.equal(projectView.check.warnings.some((w) => w.code === 'W_REVIEW_NO_OUTCOME'), false, 'loadProject check 不再提示 W_REVIEW_NO_OUTCOME')

    // 改 title 等可变字段：允许；日志记录字段级变化。
    const retitled = write(env, 'decisions/d-good.md', { title: '用甲（改标题）' })
    assert.equal(retitled.ok, true)
    assert.equal(retitled.warnings.some((w) => w.code === 'W_DECISION_CHANGED'), false)
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~title）/)

    // 原地修订：定义字段（question_key/options/choice/why/decided_at/influences/alternatives）可改，不再有 E_DECISION_IMMUTABLE。
    const revised = write(
      env,
      'decisions/d-good.md',
      {
        question_key: 'demo.use_b',
        options: ['甲', '乙', '丙'],
        choice: '乙',
        why: '乙更稳（改）',
        decided_at: '2026-12-19T11:00:00.000Z',
        influences: [inf({ role: 'decisive', counterfactual: '没有它就会选丙', effect: '改过的影响', evidence: '改过的证据' })],
        alternatives: [{ option: '丙', rejected_because: '换一个' }],
      },
      '正文第二版。',
    )
    assert.equal(revised.ok, true, JSON.stringify(revised.issues))
    const revisedMeta = scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta
    assert.equal(revisedMeta.question_key, 'demo.use_b')
    assert.deepEqual(revisedMeta.options, ['甲', '乙', '丙'])
    assert.equal(revisedMeta.choice, '乙')
    assert.equal(revisedMeta.why, '乙更稳（改）')
    assert.equal(revisedMeta.decided_at, '2026-12-19T11:00:00.000Z')
    assert.equal(revisedMeta.influences.length, 1)
    assert.equal(revisedMeta.influences[0].effect, '改过的影响')
    assert.equal(revisedMeta.influences[0].version, digest, '修订后的 influence 仍自动钉版本')
    assert.deepEqual(revisedMeta.alternatives, [{ option: '丙', rejected_because: '换一个' }])
    assert.match(
      fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'),
      /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~question_key\/~options\/~choice\/~why\/~decided_at\/~influences\/~alternatives\/~body）/,
    )
    // 在已有非空 influences 上追加一条：允许（不再是 append-only 阻断）。
    const appended = write(env, 'decisions/d-good.md', {
      influences: [...revisedMeta.influences, { node: 'case:c-aaaaaaaaaa#a1', role: 'option', effect: '参考了单一布尔驱动', evidence: '案例锚点 a1' }],
    })
    assert.equal(appended.ok, true, JSON.stringify(appended.issues))
    const appendedMeta = scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta
    assert.equal(appendedMeta.influences.length, 2)
    assert.equal(appendedMeta.influences[0].version, digest)
    assert.match(appendedMeta.influences[1].version, /^(?:snapshot|casefile):sha256:[0-9a-f]{64}$/)
    // 重发同样的 influences（省略 version / 键顺序不同）：仍自动钉回同一版本；outcome/review/refs/anchors 可后续补写。
    const resent = write(
      env,
      'decisions/d-good.md',
      {
        influences: [
          { evidence: '改过的证据', effect: '改过的影响', role: 'decisive', node: theoryRef, counterfactual: '没有它就会选丙' },
          { evidence: '案例锚点 a1', effect: '参考了单一布尔驱动', role: 'option', node: 'case:c-aaaaaaaaaa#a1' },
        ],
        outcome: { observed: '回看：甲仍成立', numbers: '1/1' },
        review: { verdict: '成立', note: '回看仍成立', at: '2026-12-20T10:00:00.000Z' },
        refs: ['demo/procedures/foo.md'],
        anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', note: 'f 函数' }],
      },
      '正文第二版。',
    )
    assert.equal(resent.ok, true, JSON.stringify(resent.issues))
    const resentMeta = scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta
    assert.equal(resentMeta.influences[0].version, digest, '重发缺 version 的同一影响：自动钉回')
    assert.equal(resentMeta.influences[1].version, appendedMeta.influences[1].version)
    assert.deepEqual(resentMeta.outcome, { observed: '回看：甲仍成立', numbers: '1/1' })
    assert.equal(resentMeta.review.verdict, '成立')
    assert.deepEqual(resentMeta.refs, ['demo/procedures/foo.md'])
    assert.equal(resentMeta.anchors.length, 1)
    assert.match(fs.readFileSync(goodPath, 'utf8'), /正文第二版。/)
    // 日志字段级变化：refs/anchors 从缺到有（+），outcome/review 从缺到有（+），body 未改。
    const logAfter = fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8')
    assert.match(logAfter, /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 \+refs\/\+anchors\/\+outcome\/\+review）/)
    let chk = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(chk.ok, true, JSON.stringify(chk.issues))

    // 新文件取代旧文件仍是可选做法：deprecated + superseded_by（目标须已存在）；superseded_by 只在 deprecated 时接受。
    write(env, 'decisions/d-new.md', DEC({ title: '用乙', question_key: 'demo.use_b2', choice: '乙', why: '乙更合适' }), '新决定。')
    assert.throws(() => write(env, 'decisions/d-good.md', { superseded_by: '/decisions/d-new.md' }), (e) => e.code === 'E_FIELD_NOT_APPLICABLE')
    const dep = write(env, 'decisions/d-good.md', { status: 'deprecated', superseded_by: '/decisions/d-new.md' })
    assert.equal(dep.status, 'deprecated')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~status\/\+superseded_by）/)
    assert.throws(() => write(env, 'decisions/d-old.md', DEC({ title: '空指向', status: 'deprecated' })), (e) => e.code === 'E_DEPRECATED')
    assert.throws(() => write(env, 'decisions/d-old.md', DEC({ title: '坏指向', status: 'deprecated', superseded_by: '/decisions/nope.md' })), (e) => e.code === 'E_SUPERSEDED_BY')

    // superseded_by 可改（仍是 deprecated）；deprecated 之后定义字段也可改。
    write(env, 'decisions/d-new2.md', DEC({ title: '用丙', question_key: 'demo.use_c', choice: '丙', why: '丙更合适' }), '另一个新决定。')
    const retargeted = write(env, 'decisions/d-good.md', { superseded_by: '/decisions/d-new2.md' })
    assert.equal(retargeted.status, 'deprecated')
    assert.equal(scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta.superseded_by, '/decisions/d-new2.md')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~superseded_by）/)
    const editedWhileDeprecated = write(env, 'decisions/d-good.md', { why: '事后改理由' })
    assert.equal(editedWhileDeprecated.ok, true, JSON.stringify(editedWhileDeprecated.issues))
    assert.equal(scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta.why, '事后改理由')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~why）/)

    // deprecated 可改回：只传 status 时自动清掉 superseded_by；显式把 superseded_by 与 status:draft 一起写仍是形状错误。
    assert.throws(
      () => write(env, 'decisions/d-good.md', { status: 'draft', superseded_by: '/decisions/d-new.md' }),
      (e) => e.code === 'E_FIELD_NOT_APPLICABLE',
    )
    const reverted = write(env, 'decisions/d-good.md', { status: 'draft' })
    assert.equal(reverted.status, 'draft')
    const revertedMeta = scanWeb(env.webDir).concepts.get('decisions/d-good.md').meta
    assert.equal('superseded_by' in revertedMeta, false, '改回非 deprecated 后不再保留 superseded_by')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「用甲（改标题）」decisions\/d-good\.md（字段 ~status\/-superseded_by）/)

    // Decision 可删除（不再 E_DECISION_REMOVE）：概念/索引/日志同步更新。
    write(env, 'decisions/d-remove.md', DEC({ title: '待删决定', question_key: 'demo.remove', choice: '甲', why: '将被删除' }), '待删。')
    const removedDecision = removeConcept({ webDir: env.webDir, projectRoot: env.root, rel: 'decisions/d-remove.md' })
    assert.equal(removedDecision.removed, true)
    assert.equal(removedDecision.ok, true, JSON.stringify(removedDecision.issues))
    assert.equal(fs.existsSync(path.join(env.webDir, 'decisions/d-remove.md')), false)
    assert.doesNotMatch(fs.readFileSync(path.join(env.webDir, 'decisions/index.md'), 'utf8'), /待删决定/)
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 移除「待删决定」decisions\/d-remove\.md/)

    // Decision 可改类型：改成 Procedure 时旧的决定专属字段自动去掉；显式传入决定字段仍是形状错误。
    write(env, 'decisions/d-type.md', DEC({ title: '改类型', question_key: 'demo.retype', choice: '甲', why: '先记决定' }), '原决定。')
    assert.throws(
      () => write(env, 'decisions/d-type.md', { type: 'Procedure', question_key: 'demo.retype' }),
      (e) => e.code === 'E_FIELD_NOT_APPLICABLE',
    )
    const typeChanged = write(env, 'decisions/d-type.md', { type: 'Procedure' })
    assert.equal(typeChanged.ok, true, JSON.stringify(typeChanged.issues))
    assert.equal(typeChanged.type, 'Procedure')
    const typeMeta = scanWeb(env.webDir).concepts.get('decisions/d-type.md').meta
    assert.equal(typeMeta.title, '改类型')
    for (const k of ['question_key', 'options', 'choice', 'why', 'decided_at', 'influences', 'alternatives', 'outcome', 'review']) {
      assert.equal(k in typeMeta, false, `改类型后不应保留决定专属字段 ${k}`)
    }
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「改类型」decisions\/d-type\.md（字段 ~type\/-question_key\/-choice\/-why）/)

    // 旧决策（缺三字段）只读 check 只 WARN；首次写仍须补齐 question_key/choice/why（形状校验保留）。
    const oldPath = path.join(env.webDir, 'decisions', 'legacy.md')
    fs.writeFileSync(
      oldPath,
      '---\ntype: Decision\ntitle: 旧决定\ndescription: 旧决策\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\n---\n\n旧正文。\n',
    )
    // 手写文件不在索引/日志里，check 会额外报 E_INDEX_STALE；这里只看 W_DECISION_INCOMPLETE。
    const c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.ok(c.warnings.some((w) => w.code === 'W_DECISION_INCOMPLETE' && w.path === 'decisions/legacy.md'))
    assert.throws(() => write(env, 'decisions/legacy.md', { title: '旧决定（改）' }), /E_DECISION_REQUIRED/)
    const migrated = write(env, 'decisions/legacy.md', { question_key: 'demo.legacy', choice: '保持', why: '兼容旧记录' })
    assert.equal(migrated.ok, true, JSON.stringify(migrated.issues))
    assert.equal(migrated.warnings.some((w) => w.code === 'W_DECISION_CHANGED'), false, '旧 W_DECISION_CHANGED 已移除，不再产生')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「旧决定」decisions\/legacy\.md（字段 \+question_key\/\+choice\/\+why）/)
    // 已有 choice/why 的旧决策：可补 question_key；已有 choice 也可原地改（不再 immutable）。
    const legacy2Path = path.join(env.webDir, 'decisions', 'legacy2.md')
    fs.writeFileSync(
      legacy2Path,
      '---\ntype: Decision\ntitle: 旧决定二\ndescription: 已有 choice/why\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\nchoice: 旧选择\nwhy: 旧理由\n---\n\n旧正文二。\n',
    )
    const legacy2 = write(env, 'decisions/legacy2.md', { question_key: 'demo.legacy2' })
    assert.equal(legacy2.ok, true, JSON.stringify(legacy2.issues))
    const legacy2Changed = write(env, 'decisions/legacy2.md', { choice: '新选择' })
    assert.equal(legacy2Changed.ok, true, JSON.stringify(legacy2Changed.issues))
    assert.equal(scanWeb(env.webDir).concepts.get('decisions/legacy2.md').meta.choice, '新选择')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 更新「旧决定二」decisions\/legacy2\.md（字段 ~choice）/)
    const finalCheck = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(finalCheck.ok, true, JSON.stringify(finalCheck.issues))
  } finally {
    cleanupEnv(env)
  }
})

test('anchors：合法写入；符号找不到只 WARN；目标缺失/行界错/kind 错 FAIL；implements 走 resolver', () => {
  const env = setupEnv()
  try {
    const good = write(
      env,
      'elements/entry.md',
      { type: 'Element', title: '入口', description: '入口', paths: ['src/a.js'], anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', note: 'f 函数' }, { id: 'a2', at: 'src/a.js#L1-L2', kind: 'snippet', note: '前两行' }] },
      '入口。',
    )
    assert.equal(good.ok, true, JSON.stringify(good.issues))
    assert.equal(good.warnings.some((w) => w.code.startsWith('W_ANCHOR')), false)

    // 符号找不到：只 WARN 不抛（仍写入）。
    const miss = write(env, 'procedures/p.md', { type: 'Procedure', title: '步骤', description: '步骤', anchors: [{ id: 'a1', at: 'src/a.js#nopeSymbol', kind: 'function', note: '找不到' }] }, '正文。')
    assert.equal(miss.ok, true)
    assert.ok(miss.warnings.some((w) => w.code === 'W_ANCHOR_FRAGMENT_NOT_FOUND'))
    // 目标缺失 / 行界越界 / kind 非法 / id 不连续 → FAIL 零落盘。
    assert.throws(() => write(env, 'procedures/bad1.md', { type: 'Procedure', title: '坏1', description: '坏1', anchors: [{ id: 'a1', at: 'src/nope.js#f', kind: 'function' }] }), (e) => e.code === 'E_ANCHOR_TARGET')
    assert.throws(() => write(env, 'procedures/bad2.md', { type: 'Procedure', title: '坏2', description: '坏2', anchors: [{ id: 'a1', at: 'src/a.js#L99-L100', kind: 'snippet' }] }), (e) => e.code === 'E_ANCHOR_RANGE')
    assert.throws(() => write(env, 'procedures/bad3.md', { type: 'Procedure', title: '坏3', description: '坏3', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'weird' }] }), (e) => e.code === 'E_ANCHOR_KIND')
    assert.throws(() => write(env, 'procedures/bad4.md', { type: 'Procedure', title: '坏4', description: '坏4', anchors: [{ id: 'a2', at: 'src/a.js#f', kind: 'function' }] }), (e) => e.code === 'E_ANCHOR_SHAPE')
    assert.throws(() => write(env, 'procedures/bad5.md', { type: 'Procedure', title: '坏5', description: '坏5', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', implements: 'case:c-aaaaaaaaaa' }] }), (e) => e.code === 'E_NODE_ID')
    for (const p of ['bad1', 'bad2', 'bad3', 'bad4', 'bad5']) assert.equal(fs.existsSync(path.join(env.webDir, 'procedures', `${p}.md`)), false)
    // implements：已知 case 锚点可解析；未知/缺节点只 WARN（写 strict 已知缺节点 → E_IMPLEMENTS_TARGET）。
    const impl = write(env, 'procedures/impl.md', { type: 'Procedure', title: '实现', description: '实现', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', implements: 'case:c-aaaaaaaaaa#a1' }] }, '正文。')
    assert.equal(impl.ok, true, JSON.stringify(impl.issues))
    const warnImpl = write(env, 'procedures/impl-warn.md', { type: 'Procedure', title: '实现2', description: '实现2', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', implements: 'case:c-ffffffffff#a1' }] }, '正文。')
    assert.equal(warnImpl.ok, true)
    assert.ok(warnImpl.warnings.some((w) => w.code === 'W_IMPLEMENTS_UNRESOLVED'))
    assert.throws(
      () => write(env, 'procedures/impl-bad.md', { type: 'Procedure', title: '实现3', description: '实现3', anchors: [{ id: 'a1', at: 'src/a.js#f', kind: 'function', implements: 'case:c-aaaaaaaaaa#a9' }] }),
      (e) => e.code === 'E_IMPLEMENTS_TARGET',
    )
  } finally {
    cleanupEnv(env)
  }
})

test('冲突与事务：if_match 不符零落盘；注入写失败回滚到写前；二次失败 E_COMMIT_PARTIAL；E_YAML_UNSAFE', () => {
  const env = setupEnv()
  try {
    const first = write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '第一版' }, '正文。')
    const logBefore = fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8')
    const indexBefore = fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8')

    // if_match 冲突：概念/索引/日志/basis 都零改动。
    const basisBefore = fs.readFileSync(path.join(env.webDir, 'basis.json'), 'utf8')
    const conflict = assert.throws(
      () => write(env, 'overview.md', { description: '不该写' }, undefined, { ifMatch: '2020-01-01T00:00:00.000Z' }),
      (e) => {
        assert.equal(e.code, 'E_CONFLICT')
        assert.equal(e.current_generated_at, first.generated.at)
        assert.equal(e.current_sha256, 'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(path.join(env.webDir, 'overview.md'))).digest('hex'))
        return true
      },
    )
    void conflict
    assert.equal(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), logBefore)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8'), indexBefore)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'basis.json'), 'utf8'), basisBefore)

    // 注入：第 2 次写失败 → 回滚（概念、索引、日志、basis 恢复写前）；E_COMMIT。
    let n = 0
    const failingWrite = (file, content) => {
      n++
      if (n === 2) throw new Error('磁盘满了（注入）')
      return writeAtomic(file, content)
    }
    assert.throws(
      () => write(env, 'constraints/c1.md', { type: 'Constraint', title: '约束一', description: '约束一' }, '正文。', { write: failingWrite }),
      (e) => e.code === 'E_COMMIT' && /已回滚/.test(e.message),
    )
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'c1.md')), false)
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'index.md')), false)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8'), indexBefore)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), logBefore)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'basis.json'), 'utf8'), basisBefore)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)

    // 注入：写失败且回滚也失败 → E_COMMIT_PARTIAL（带 partial）。
    let m = 0
    const brokenWrite = (file, content) => {
      m++
      if (m >= 2) throw new Error('写不了（注入）')
      return writeAtomic(file, content)
    }
    assert.throws(
      () => write(env, 'constraints/c2.md', { type: 'Constraint', title: '约束二', description: '约束二' }, '正文。', { write: brokenWrite }),
      (e) => e.code === 'E_COMMIT_PARTIAL' && Array.isArray(e.partial) && e.partial.length >= 1,
    )
    // check 仍能看出自愈点；下一次正常写入恢复一致。
    write(env, 'constraints/c2.md', { type: 'Constraint', title: '约束二', description: '约束二' }, '正文。')
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true, JSON.stringify(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).issues))

    // E_YAML_UNSAFE：结构化字段含换行/ NUL（body 例外）；零落盘。
    assert.throws(() => write(env, 'constraints/bad.md', { type: 'Constraint', title: '带\n换行', description: 'x' }), (e) => e.code === 'E_YAML_UNSAFE')
    assert.throws(() => write(env, 'constraints/bad.md', { type: 'Constraint', title: 'x', description: 'x', tags: ['a\nb'] }), (e) => e.code === 'E_YAML_UNSAFE')
    assert.throws(() => write(env, 'constraints/bad.md', { type: 'Constraint', title: 'x', description: 'x', sources: [{ id: 's1', resource: 'https://e.com', title: 'a\nb' }] }), (e) => e.code === 'E_YAML_UNSAFE')
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'bad.md')), false)
    const withBody = write(env, 'constraints/body.md', { type: 'Constraint', title: '多行正文', description: 'x' }, '第一行\n第二行\n')
    assert.equal(withBody.ok, true)
    assert.match(fs.readFileSync(path.join(env.webDir, 'constraints', 'body.md'), 'utf8'), /第一行\n第二行/)
  } finally {
    cleanupEnv(env)
  }
})

test('basis：首次写自动建；损坏 basis 阻断写（零落盘）；W_BASIS_MISSING 只 WARN；remove 不删 basis 条目', () => {
  const env = setupEnv()
  try {
    write(env, 'decisions/a.md', DEC({ refs: ['demo/procedures/foo.md', 'case:c-aaaaaaaaaa#a1'] }), '正文。')
    const basis = readJson(path.join(env.webDir, 'basis.json'))
    assert.equal(basis.schema, 'dsh-cobweb/basis@1')
    assert.match(basis.project_id, /^p-[0-9a-f-]{36}$/)
    assert.equal(basis.basis.theory.some((t) => t.pack === 'demo'), true)
    assert.equal(basis.basis.cases.some((c) => c.case_id === 'c-aaaaaaaaaa'), true)

    // remove 概念：basis 不删条目。
    write(env, 'constraints/c.md', { type: 'Constraint', title: '约束', description: '约束' })
    removeConcept({ webDir: env.webDir, projectRoot: env.root, rel: 'constraints/c.md' })
    assert.equal(fs.existsSync(path.join(env.webDir, 'basis.json')), true)
    assert.equal(readJson(path.join(env.webDir, 'basis.json')).basis.cases.length, basis.basis.cases.length)

    // 损坏 basis：写前失败（E_BASIS_*），不写概念/索引/日志。
    const before = fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8')
    fs.writeFileSync(path.join(env.webDir, 'basis.json'), '{ not json')
    assert.throws(() => write(env, 'constraints/d.md', { type: 'Constraint', title: '约束D', description: '约束D' }), (e) => e.code === 'E_BASIS_JSON')
    assert.equal(fs.existsSync(path.join(env.webDir, 'constraints', 'd.md')), false)
    assert.equal(fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8'), before)
    const c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(c.ok, false)
    assert.ok(c.issues.some((i) => i.code === 'E_BASIS_JSON' && i.level === 'FAIL'))
    fs.writeFileSync(path.join(env.webDir, 'basis.json'), JSON.stringify(basis, null, 2) + '\n')

    // 无 basis 的项目：check 只 W_BASIS_MISSING；不自动创建。
    const alt = setupEnv()
    try {
      writeConcept({
        webDir: alt.webDir,
        projectRoot: alt.root,
        rel: 'elements/e.md',
        meta: { type: 'Element', title: '手写', description: '手写概念', paths: ['src/a.js'] },
        body: '手写。',
        libraryDir: alt.lib,
      })
      fs.unlinkSync(path.join(alt.webDir, 'basis.json'))
      const noBasis = checkWeb({ root: alt.root, webDir: alt.webDir, libraryDir: alt.lib })
      assert.equal(noBasis.ok, true, JSON.stringify(noBasis.issues))
      assert.equal(noBasis.basis.present, false)
      assert.deepEqual(noBasis.issues.map((i) => i.code), ['W_BASIS_MISSING'])
      assert.equal(fs.existsSync(path.join(alt.webDir, 'basis.json')), false, 'check 不自动建 basis')
    } finally {
      cleanupEnv(alt)
    }
  } finally {
    cleanupEnv(env)
  }
})

test('索引过期、日志落后/缺失/乱序都能被 check 抓到，写一次即可重建', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: '第一版' }, '正文。', { now: Date.parse('2026-12-19T10:00:00.000Z') })

    // 手改根索引 → E_INDEX_STALE
    fs.appendFileSync(path.join(env.webDir, 'index.md'), '\n手改了一行\n')
    let c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(c.ok, false)
    assert.ok(c.issues.some((i) => i.code === 'E_INDEX_STALE' && i.path === 'index.md'))
    write(env, 'overview.md', { description: '第二版' }, undefined, { now: Date.parse('2026-12-19T10:05:00.000Z') })
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)

    // 绕过工具手写一条概念 → 索引与日志都落后
    fs.mkdirSync(path.join(env.webDir, 'elements'), { recursive: true })
    fs.writeFileSync(
      path.join(env.webDir, 'elements', 'hand.md'),
      '---\ntype: Element\ntitle: 手写\ndescription: 手写概念\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T10:00:00.000Z" }\npaths: [ src/a.js ]\n---\n\n手写。\n',
    )
    c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(c.ok, false)
    assert.ok(c.issues.some((i) => i.code === 'E_INDEX_STALE'))
    assert.ok(c.issues.some((i) => i.code === 'E_LOG_STALE'))
    write(env, 'elements/hand.md', { title: '手写' }, undefined, { now: Date.parse('2026-12-19T10:10:00.000Z') })
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)

    // 目录索引缺失
    fs.unlinkSync(path.join(env.webDir, 'elements', 'index.md'))
    c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.ok(c.issues.some((i) => i.code === 'E_INDEX_MISSING' && i.path === 'elements/index.md'))
    write(env, 'elements/hand.md', { title: '手写' }, undefined, { now: Date.parse('2026-12-19T10:15:00.000Z') })
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)

    // 日志缺失
    const logPath = path.join(env.webDir, 'log.md')
    const savedLog = fs.readFileSync(logPath, 'utf8')
    fs.unlinkSync(logPath)
    c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.ok(c.issues.some((i) => i.code === 'E_LOG_MISSING'))
    // 日志乱序
    fs.writeFileSync(logPath, '## 2026-12-18\n- 新增「Demo」overview.md\n\n## 2026-12-19\n- 新增「手写」elements/hand.md\n')
    c = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.ok(c.issues.some((i) => i.code === 'E_LOG_ORDER'))
    fs.writeFileSync(logPath, savedLog)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)
  } finally {
    cleanupEnv(env)
  }
})

test('移除概念重建索引与日志；删空目录会清掉目录索引；index/log 不能当概念写', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: 'demo' }, '正文。')
    write(env, 'elements/entry.md', { type: 'Element', title: '入口', description: '入口', paths: ['src/a.js'] }, '入口。')
    assert.throws(() => write(env, 'index.md', { type: 'Overview', title: 'x', description: 'x' }), /概念路径必须是/)
    assert.throws(() => removeConcept({ webDir: env.webDir, projectRoot: env.root, rel: 'log.md' }), /概念路径必须是/)
    assert.throws(() => removeConcept({ webDir: env.webDir, projectRoot: env.root, rel: 'elements/nope.md' }), /E_NOT_FOUND/)
    const r = removeConcept({ webDir: env.webDir, projectRoot: env.root, rel: 'elements/entry.md', now: Date.parse('2026-12-19T10:30:00.000Z') })
    assert.equal(r.removed, true)
    assert.equal(r.title, '入口')
    assert.match(fs.readFileSync(path.join(env.webDir, 'log.md'), 'utf8'), /- 移除「入口」elements\/entry\.md/)
    assert.equal(fs.existsSync(path.join(env.webDir, 'elements', 'index.md')), false)
    const checked = checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib })
    assert.equal(checked.ok, true, JSON.stringify(checked.issues))
    assert.equal(checked.concepts, 1)
    assert.ok(checked.gaps.includes('Element'))
    assert.deepEqual(failCount(env.webDir), [])
  } finally {
    cleanupEnv(env)
  }
})

test('根索引 title/description 跟随 Overview，之前的扩展键保留', () => {
  const env = setupEnv()
  try {
    fs.mkdirSync(env.webDir, { recursive: true })
    fs.writeFileSync(
      path.join(env.webDir, 'index.md'),
      '---\ntitle: 旧标题\ndescription: 旧描述\nokf_version: "0.3"\ncobweb_version: "0.1"\ncustom_root: keep\n---\n\n（还没有概念。）\n',
    )
    write(env, 'overview.md', { type: 'Overview', title: '新标题', description: '新描述' }, '正文。')
    const index = fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8')
    assert.match(index, /title: 新标题/)
    assert.match(index, /description: 新描述/)
    assert.match(index, /custom_root: keep/)
    assert.equal(checkWeb({ root: env.root, webDir: env.webDir, libraryDir: env.lib }).ok, true)
    write(env, 'overview.md', { title: '更新后的标题' })
    assert.match(fs.readFileSync(path.join(env.webDir, 'index.md'), 'utf8'), /title: 更新后的标题/)
  } finally {
    cleanupEnv(env)
  }
})

test('项目根：最近的知识网优先；没有知识网退回最近 .git / package.json；再退回会话目录', () => {
  const env = setupEnv()
  try {
    write(env, 'overview.md', { type: 'Overview', title: 'Demo', description: 'demo' })
    assert.equal(findProjectRoot(path.join(env.root, 'src'), 'cobweb'), env.root)
    const gitRoot = tmp('cobweb-git-')
    fs.mkdirSync(path.join(gitRoot, '.git'))
    fs.mkdirSync(path.join(gitRoot, 'sub'), { recursive: true })
    assert.equal(findProjectRoot(path.join(gitRoot, 'sub'), 'cobweb'), gitRoot)
    const pkgRoot = tmp('cobweb-pkg-')
    fs.writeFileSync(path.join(pkgRoot, 'package.json'), '{}')
    fs.mkdirSync(path.join(pkgRoot, 'sub'), { recursive: true })
    assert.equal(findProjectRoot(path.join(pkgRoot, 'sub'), 'cobweb'), pkgRoot)
    const plain = tmp('cobweb-plain-')
    fs.mkdirSync(path.join(plain, 'sub'), { recursive: true })
    assert.equal(findProjectRoot(path.join(plain, 'sub'), 'cobweb'), path.join(plain, 'sub'))
    fs.writeFileSync(path.join(gitRoot, 'package.json'), '{}')
    assert.equal(findProjectRoot(path.join(gitRoot, 'sub'), 'cobweb'), gitRoot)
  } finally {
    cleanupEnv(env)
  }
})

test('每轮召回只列入口和概念标题，不含正文，token 有上限；有标记无网时给建网提示', () => {
  const env = setupEnv()
  try {
    assert.equal(hasProjectMarker(env.root), true)
    assert.equal(buildRecallText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb' }), '')
    const nudge = buildBootstrapText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb' })
    assert.match(nudge, /cobweb\/index\.md/)
    assert.match(nudge, /cobweb_write/)
    assert.match(nudge, /评估/)
    const empty = tmp('cobweb-empty-')
    assert.equal(hasProjectMarker(empty), false)
    write(env, 'overview.md', { type: 'Overview', title: 'Demo 项目', description: '演示' }, 'SECRET_BODY_SHOULD_NOT_APPEAR 正文。')
    for (let i = 0; i < 40; i++) {
      write(env, `elements/e${i}.md`, { type: 'Element', title: `很长的元素名字 ${i}`, description: '一个元素', paths: ['src/a.js'] })
    }
    const text = buildRecallText({ cwd: env.root, projectRoot: env.root, webDir: 'cobweb', maxTokens: 200 })
    assert.match(text, /cobweb\/index\.md/)
    assert.match(text, /Demo 项目\[Overview\]/)
    assert.doesNotMatch(text, /SECRET_BODY_SHOULD_NOT_APPEAR/)
    assert.match(text, /共 41 条/)
    assert.ok(approxTokens(text) <= 200, `召回 ${approxTokens(text)} token`)
    assert.ok(approxTokens(text) <= 300)
    const sub = buildRecallText({ cwd: path.join(env.root, 'src'), projectRoot: env.root, webDir: 'cobweb' })
    assert.match(sub, /\.\.\/cobweb\/index\.md/)

    const only = setupEnv()
    try {
      fs.mkdirSync(only.webDir, { recursive: true })
      fs.writeFileSync(
        path.join(only.webDir, 'index.md'),
        '---\ntitle: 空项目\ndescription: 还没有概念\nokf_version: "0.3"\ncobweb_version: "0.1"\n---\n\n（还没有概念。）\n',
      )
      const emptyRecall = buildRecallText({ cwd: only.root, projectRoot: only.root, webDir: 'cobweb' })
      assert.match(emptyRecall, /还没有概念，先写一条 overview\.md/)
      assert.equal(checkWeb({ root: only.root, webDir: only.webDir, libraryDir: only.lib }).ok, true)
    } finally {
      cleanupEnv(only)
    }
  } finally {
    cleanupEnv(env)
  }
})
