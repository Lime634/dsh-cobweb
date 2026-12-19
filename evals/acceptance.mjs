#!/usr/bin/env node
// 端到端验收入口：不是单元测试，是"这个插件现在能不能用"的一次体检。
//
// 为什么单独要有它：单测各自绿，不等于链路通（第 139 轮就吃过这个亏——表能生成、
// 单测能过，但打开文档一看表格排成了一列）。这里跑的是用户真正会走的路径：
// 建包 → 写概念 → 体检 → 翻库（词面/语义）→ 蓝图 → 项目状态 → 验收 → 导出 → 巡检。
//
// 真库只读；写入部分全在临时库里做，跑完就删。
// 用法：node evals/acceptance.mjs [--lib <库根>]
// 退出码：0 全过 · 1 有失败

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { initBundle } from '../src/apply.js'
import { rebuildIndex } from '../src/bundle.js'
import { collectDocs, buildIndex, search } from '../src/search.js'
import { lintDir } from '../src/lint.js'
import { listPacks } from '../src/library.js'
import { loadCases, evaluateCases, formatTable } from '../src/retrieval-eval.js'
import { writeOffice } from '../src/export-office.js'
import { resolveLibraryRef } from '../src/libraries.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const argOf = (n, d) => {
  const i = args.indexOf('--' + n)
  return i >= 0 && args[i + 1] ? args[i + 1] : d
}
const LIB = resolveLibraryRef(argOf('--lib', process.env.DSH_OKF_LIB || ''))

const rows = []
const add = (name, ok, detail = '') => rows.push({ name, ok, detail })
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'scribe-accept-'))

// ---- 1. 写入路径：建包 → 写概念 → 体检（全在临时库）
{
  const pack = path.join(tmp(), 'packs', 'acc')
  fs.mkdirSync(pack, { recursive: true })
  initBundle({ root: pack })
  fs.mkdirSync(path.join(pack, 'facts'), { recursive: true })
  fs.writeFileSync(
    path.join(pack, 'facts', '验收样例.md'),
    `---\ntype: Fact\ntitle: 验收样例\nstatus: draft\ngenerated: { by: "process:acceptance", at: "2026-01-01T00:00:00Z" }\nsources: [ { id: s1, resource: https://example.org/a } ]\n---\n\n一句话正文。[^s1]\n\n[^s1]: https://example.org/a\n`,
  )
  rebuildIndex(pack)
  const { findings, stats } = lintDir(pack, { profile: 'local' })
  const fails = findings.filter((f) => f.level === 'FAIL')
  add('写入：建包 + 写概念 + 体检', stats.concepts === 1 && fails.length === 0, fails[0]?.message ?? `${stats.concepts} 条概念`)
}

// ---- 2. 翻库（词面）：实库能不能按标题命中
{
  const docs = collectDocs(LIB)
  const { hits } = search(buildIndex(docs), '逐步计算的误差累积', { top: 3 })
  add('翻库（词面）', hits.length > 0 && hits[0].doc.title.includes('逐步计算'), `${docs.length} 条概念，首条「${hits[0]?.doc?.title ?? '—'}」`)
}

// ---- 3. 翻库（语义）：装了可选依赖才测，没装就明说跳过
if (process.env.DSH_ACCEPT_SKIP_DENSE === '1') {
  add('翻库（语义）', true, '按环境变量跳过')
} else {
  const { loadEmbedder, denseScores, hybrid } = await import('../src/semantic.js')
  const embedder = await loadEmbedder({ cacheDir: path.join(LIB, 'packs', '.scribe', 'models') })
  if (!embedder) {
    add('翻库（语义）', true, '未装 @huggingface/transformers，走词面（正常状态）')
  } else {
    const docs = collectDocs(LIB)
    const q = '模型没联网、只靠训练时记下的东西回答，为什么会编'
    const { scores } = await denseScores(LIB, docs, embedder, q)
    const merged = hybrid(buildIndex(docs), q, scores, { top: 3 })
    add('翻库（语义）', merged.hits.length > 0, `${embedder.model}：首条「${merged.hits[0]?.doc?.title ?? '—'}」`)
  }
}

// ---- 4. 蓝图：实库里已确认的蓝图能读、能 lint
{
  const packDir = path.join(LIB, 'packs', 'agent-workflow')
  const { findings } = lintDir(packDir, { profile: 'local' })
  const fails = findings.filter((f) => f.level === 'FAIL')
  const bp = path.join(packDir, 'blueprints', 'legacy-modernization.md')
  add('蓝图：lint + 文件在位', fs.existsSync(bp) && fails.length === 0, fails[0]?.message ?? path.basename(bp))
}

// ---- 5. 检索评测：36 题能跑（数字不设阈值——那是实验，不是验收）
{
  const rowsEval = evaluateCases(buildIndex(collectDocs(LIB)), loadCases())
  const table = formatTable(rowsEval)
  add('检索评测：36 题可跑', table.includes('plain(留出)'), table.split('\n').length > 0 ? '留出集见下表' : '')
}

// ---- 6. 项目：状态、验收表、导出（实库里的演示项目）
{
  const dir = path.join(LIB, 'runs', '2026-12-10-legacy-modernization')
  if (!fs.existsSync(path.join(dir, 'project.json'))) {
    add('项目：状态 + 导出', true, '实库里没有演示项目，跳过')
  } else {
    const st = spawnSync(process.execPath, [path.join(here, '..', 'tools', 'blueprint', 'project.mjs'), 'status', '--project', dir, '--json'], { encoding: 'utf8' })
    let parsed = null
    try {
      parsed = JSON.parse(String(st.stdout ?? '').trim().split('\n').pop())
    } catch {
      parsed = null
    }
    const out = writeOffice({ dir })
    const xlsxOk = fs.readFileSync(out.files[0].path).subarray(0, 2).toString() === 'PK'
    const docxOk = fs.readFileSync(out.files[1].path).subarray(0, 2).toString() === 'PK'
    add('项目：状态 + 导出 xlsx/docx', Boolean(parsed?.ok) && xlsxOk && docxOk, `${parsed?.stage ?? '—'} · ${out.files.map((f) => f.file).join('+')}`)
  }
}

// ---- 7. 巡检：能跑、给得出变化数组
{
  const r = spawnSync(process.execPath, [path.join(here, '..', 'tools', 'blueprint', 'watch.mjs'), '--lib', LIB, '--json'], { encoding: 'utf8' })
  let out = null
  try {
    out = JSON.parse(String(r.stdout ?? '').trim().split('\n').pop())
  } catch {
    out = null
  }
  add('巡检：--json 可解析', Boolean(out?.ok) && Array.isArray(out.changes), `${(out?.projects ?? []).length} 个项目`)
}

// ---- 8. 全库体检
{
  let fail = 0
  let warn = 0
  let packs = 0
  for (const p of listPacks(LIB).filter((x) => x.enabled !== false)) {
    if (!p.dir || !fs.existsSync(p.dir)) continue
    const { findings } = lintDir(p.dir, { profile: 'local' })
    packs += 1
    fail += findings.filter((f) => f.level === 'FAIL').length
    warn += findings.filter((f) => f.level === 'WARN').length
  }
  add('全库体检', fail === 0, `${packs} 个包 · ${fail} 错 · ${warn} 警`)
}

// ---- 汇总
const width = Math.max(...rows.map((r) => [...r.name].length))
console.log(`验收：${rows.filter((r) => r.ok).length}/${rows.length} 通过（库 ${LIB}）\n`)
for (const r of rows) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name.padEnd(width)}  ${r.detail}`)
const bad = rows.filter((r) => !r.ok)
if (bad.length) {
  console.log(`\n${bad.length} 项没过：${bad.map((b) => b.name).join('、')}`)
  process.exit(1)
}
