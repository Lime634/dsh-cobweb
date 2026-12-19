// 真实数据只读核对（库缺失时 skip）：不写任何真实文件；状态目录指到临时目录。
// 覆盖：全库+cobweb frontmatter 可解析；旧 12 案例只读（0 FAIL）；checkCases 13 条 WARN（6+2+5）；
// 旧 27 个含转义串读回预期；project 25 概念无 FAIL；只读前后库字节不变。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

import { checkCases, checkWeb, checkIndexTrust, discoverCases, loadCase } from '../src/cobweb/index.js'
import { parseYaml } from '../src/yaml.js'
import { splitDocument } from '../src/text.js'
import { PLUGIN_DIR, tmp, useTempState } from './cobweb-env.mjs'

const LIB = '/home/lime/okf-lib'
const hasLib = fs.existsSync(path.join(LIB, 'packs'))

function walkMd(dir, out = []) {
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const d of entries) {
    // 只跳过 .git / node_modules：packs/.scribe 是库内本地状态（含 71 个 .md），P4 基线 3266 包含它。
    if (d.name === '.git' || d.name === 'node_modules') continue
    const full = path.join(dir, d.name)
    if (d.isDirectory()) walkMd(full, out)
    else if (d.name.endsWith('.md')) out.push(full)
  }
  return out
}

function libraryFingerprint() {
  // 只覆盖启用包 + 库内 cases（disabled/ 是停用区，不归 check/find 管；也一起核对更稳）。
  const files = [...walkMd(path.join(LIB, 'packs')), ...walkMd(path.join(LIB, 'cases'))]
  return crypto.createHash('sha256').update(files.sort().map((f) => `${path.relative(LIB, f)}\u0000${fs.readFileSync(f, 'utf8')}`).join('\u0001')).digest('hex')
}

function projectFingerprint() {
  return crypto
    .createHash('sha256')
    .update(walkMd(path.join(PLUGIN_DIR, 'cobweb')).sort().map((f) => `${path.relative(PLUGIN_DIR, f)}\u0000${fs.readFileSync(f, 'utf8')}`).join('\u0001'))
    .digest('hex')
}

test('真实库/cobweb 只读核对', { skip: !hasLib ? '~/okf-lib 不存在：跳过真实数据只读核对' : false }, () => {
  const prevState = process.env.DSH_COBWEB_STATE_DIR
  const tmpState = useTempState()
  try {
    const libBefore = libraryFingerprint()
    const cobwebBefore = projectFingerprint()

    // 1) 全库 + cobweb frontmatter 全部可解析；cobweb 无含反斜杠的 frontmatter；旧库 27 个含转义。
    const libFiles = walkMd(path.join(LIB, 'packs'))
    const cobwebFiles = walkMd(path.join(PLUGIN_DIR, 'cobweb'))
    let total = 0
    let bad = 0
    let backslashPacks = 0
    let backslashCobweb = 0
    for (const f of libFiles) {
      const text = fs.readFileSync(f, 'utf8')
      const { frontmatter, hasFrontmatter } = splitDocument(text)
      if (!hasFrontmatter) continue
      total++
      if (frontmatter.includes('\\')) backslashPacks++
      try {
        const m = parseYaml(frontmatter)
        assert.ok(m && typeof m === 'object' && !Array.isArray(m))
      } catch {
        bad++
      }
    }
    for (const f of cobwebFiles) {
      const text = fs.readFileSync(f, 'utf8')
      const { frontmatter, hasFrontmatter } = splitDocument(text)
      if (!hasFrontmatter) continue
      total++
      if (frontmatter.includes('\\')) backslashCobweb++
      try {
        parseYaml(frontmatter)
      } catch {
        bad++
      }
    }
    assert.equal(bad, 0, 'frontmatter 应全部可解析')
    // 基线 3266 = 库 3241 + 项目 25（P4 只读实测）；I4 迁移会新增项目概念（tool-set、case-and-theory），
    // 因此用“不少于基线”的断言，避免数据一旦增补就误判为回归；库侧 27 反斜杠与旧 12 案例字节仍有硬断言。
    assert.ok(total >= 3266, `全库 packs + cobweb frontmatter 应不少于基线 3266，实际 ${total}`)
    assert.equal(backslashCobweb, 0, 'cobweb/ 不含反斜杠转义')
    assert.equal(backslashPacks, 27, '旧库 27 个含反斜杠 frontmatter（实测基线）')

    // 2) 旧 12 案例 + 库内新式：只读；旧 12 在 checkCases 里 0 FAIL。
    const disc = discoverCases({ libraryDir: LIB })
    const legacy = disc.cases.filter((c) => c.source === 'legacy')
    assert.equal(legacy.length, 12, '旧式案例 12 个')
    assert.ok(disc.cases.length >= 13, '库内新式案例存在（含 c-96d41f5cc9）')
    const legacyBytes = new Map(legacy.map((c) => [c.legacy_ref, crypto.createHash('sha256').update(fs.readFileSync(c.file)).digest('hex')]))
    for (const c of legacy) {
      const lc = loadCase(c, { libraryDir: LIB, discovered: disc, includeInferred: true })
      assert.equal(lc.found, true)
      assert.equal(lc.issues.filter((i) => i.level === 'FAIL').length, 0, `${c.legacy_ref} 不应有 FAIL`)
    }

    // 3) checkCases：旧 12 预期 13 条 WARN = 6×W_DECISION_INCOMPLETE + 2×W_CASE_VERIFY_STALE + 5×W_INDEX_TRUST_STALE；0 FAIL。
    const cc = checkCases({ libraryDir: LIB })
    assert.equal(cc.issues.filter((i) => i.level === 'FAIL').length, 0, JSON.stringify(cc.issues.filter((i) => i.level === 'FAIL')))
    const counts = {}
    for (const i of cc.issues) counts[i.code] = (counts[i.code] ?? 0) + 1
    assert.deepEqual(counts, { W_DECISION_INCOMPLETE: 6, W_CASE_VERIFY_STALE: 2, W_INDEX_TRUST_STALE: 5 })
    assert.equal(cc.issues.length, 13)
    // 索引信任单独：5 处 / 3 文件。
    const trust = checkIndexTrust(LIB)
    assert.equal(trust.length, 5)
    assert.deepEqual([...new Set(trust.map((i) => i.path))].sort(), ['agent-workflow/blueprints/index.md', 'agent-workflow/cases/index.md', 'agent-workflow/index.md'])
    // 旧库没有被读操作改写。
    assert.equal(libraryFingerprint(), libBefore, '只读核对前后库字节不变')

    // 4) 项目 cobweb：结构检查 0 FAIL；旧决策（若尚未迁移）只 W_DECISION_INCOMPLETE；不写文件。
    const pc = checkWeb({ root: PLUGIN_DIR, webDir: 'cobweb', libraryDir: LIB, scope: 'project', withReadiness: false })
    assert.equal(pc.ok, true, JSON.stringify(pc.issues.filter((i) => i.level === 'FAIL')))
    assert.ok(pc.concepts >= 25, `项目概念 ${pc.concepts}`)
    assert.ok(pc.counts.Decision >= 4)
    const fails = pc.issues.filter((i) => i.level === 'FAIL')
    assert.deepEqual(fails, [])
    assert.equal(pc.issues.some((i) => i.code === 'W_INDEX_TRUST_STALE'), false, 'project scope 不含案例侧 WARN')
    for (const w of pc.warnings) {
      assert.ok(
        ['W_DECISION_INCOMPLETE', 'W_BASIS_MISSING', 'W_BASIS_STALE', 'W_THEORY_VERSION_STALE', 'W_REF_MISSING', 'W_PROJECT_UNREGISTERED', 'W_ANCHOR_FRAGMENT_NOT_FOUND'].includes(w.code),
        `未预期的项目 WARN：${w.code} ${w.path}`,
      )
    }
    assert.equal(projectFingerprint(), cobwebBefore, '只读核对前后项目 cobweb/ 字节不变')
    // 真实库字节仍不变（checkWeb 只读）。
    assert.equal(libraryFingerprint(), libBefore)
  } finally {
    if (prevState === undefined) delete process.env.DSH_COBWEB_STATE_DIR
    else process.env.DSH_COBWEB_STATE_DIR = prevState
    try {
      fs.rmSync(tmpState, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
})

test('旧转义串读法：CAMEL sources title 6→3 反斜杠 + 字面引号；ui-design description 与 VB6 checks 读回引号', { skip: !hasLib ? '~/okf-lib 不存在' : false }, () => {
  const fm = (rel) => splitDocument(fs.readFileSync(path.join(LIB, 'packs', rel), 'utf8')).frontmatter
  const camel = parseYaml(fm('agent-workflow/facts/RLHF与IFT对齐用户意图.md'))
  assert.equal(camel.sources.length, 1)
  assert.equal(camel.sources[0].resource, 'https://arxiv.org/abs/2303.17760')
  assert.equal(camel.sources[0].title, 'CAMEL: Communicative Agents for \\\\\\"Mind\\\\\\" Exploration of Large Language Model Socie')

  // ui-design/facts 的 description（旧 \" 引号）读回字面引号。
  const m = parseYaml(fm('ui-design/facts/任务与数据类型构成二维分类.md'))
  assert.equal(m.description, '信息可视化按"任务 × 数据类型"分类，常见路径是先给总览、再缩放与过滤、最后按需看细节。')
  assert.equal(m.description.includes('\\"'), false, 'description 不再残留 \\"')
  // VB6 checks[].how 里的 \"0.84\" 读回字面引号。
  const vb6 = parseYaml(fm('agent-workflow/cases/案例-VB6-ERP-迁移.md'))
  const hows = (vb6.checks ?? []).map((c) => String(c.how ?? '')).join(' | ')
  assert.match(hows, /"0\.84"/)
  assert.equal(hows.includes('\\"'), false)
})
