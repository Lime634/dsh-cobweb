#!/usr/bin/env node
// 可访问闸：把审计结果按蓝图 ui-remake 的 gate 判据过一遍，给出 pass/fail。
//
// 为什么单独一个脚本：审计负责"量"，闸负责"判"。两者混在一起时，
// 阈值会跟着量法偷偷变（今天量 4.5、明天量 4.0 都能自圆其说）。
//
// 判据（与 blueprints/ui-remake.md 的 gate 槽一致）：
//   contrast_failures == 0   正文 4.5:1 / 大字 3:1（WCAG 2.2 AA 1.4.3）
//   focus_missing == 0       键盘 Tab 到每个控件都要有可见焦点（2.4.7）
//   small_targets == 0       可点区域 ≥24×24（2.5.8 AA，行内与跳过链接按例外处理）
//
// 用法：
//   node tools/a11y-gate.mjs --audit demo/audit/after.json [--compare demo/audit/before.json] [--json]
//
// 退出码：0 全过 · 1 有一项不过 · 2 用法错误

import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const auditFile = argOf('--audit', '')
const compareFile = argOf('--compare', '')
const json = args.includes('--json')

if (!auditFile) {
  console.error('用法：node tools/a11y-gate.mjs --audit <审计.json> [--compare <基线.json>] [--json]')
  process.exit(2)
}
if (!fs.existsSync(auditFile)) {
  console.error(`审计结果不存在：${auditFile}`)
  process.exit(2)
}

const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8'))
const compare = compareFile && fs.existsSync(compareFile) ? JSON.parse(fs.readFileSync(compareFile, 'utf8')) : null

// 三条判据：值取自审计，阈值来自蓝图（不是随手写的数）
const criteria = [
  { id: 'contrast_failures', value: audit.contrast?.failure_count ?? null, pass: (v) => v === 0, rule: '== 0', why: '正文 4.5:1、大字 3:1（WCAG 2.2 AA 1.4.3）' },
  { id: 'focus_missing', value: audit.focus?.missing_count ?? null, pass: (v) => v === 0, rule: '== 0', why: '键盘走到每个控件都有可见焦点（2.4.7）' },
  { id: 'small_targets', value: audit.targets?.small_count ?? null, pass: (v) => v === 0, rule: '== 0', why: '可点区域 ≥24×24（2.5.8 AA）' },
]

const results = criteria.map((c) => ({
  id: c.id,
  value: c.value,
  rule: c.rule,
  state: c.value == null ? 'unknown' : c.pass(c.value) ? 'pass' : 'fail',
  why: c.why,
}))
const skip = audit.focus?.skip_link
if (skip) {
  results.push({
    id: 'skip_link',
    value: skip.ok ? 1 : 0,
    rule: '== 1',
    state: skip.ok ? 'pass' : 'fail',
    why: `跳到内容区的链接聚焦后是 ${skip.w}×${skip.h}`,
  })
}

const ok = results.every((r) => r.state === 'pass')
const payload = {
  ok,
  audit: path.relative(process.cwd(), auditFile),
  theme: audit.theme,
  viewport: audit.viewport,
  results,
  counts: {
    pass: results.filter((r) => r.state === 'pass').length,
    fail: results.filter((r) => r.state === 'fail').length,
    unknown: results.filter((r) => r.state === 'unknown').length,
  },
}

if (compare) {
  payload.compare = {
    audit: path.relative(process.cwd(), compareFile),
    contrast_failures: [compare.contrast?.failure_count ?? null, audit.contrast?.failure_count ?? null],
    focus_missing: [compare.focus?.missing_count ?? null, audit.focus?.missing_count ?? null],
    small_targets: [compare.targets?.small_count ?? null, audit.targets?.small_count ?? null],
    hardcoded_colours: [compare.source?.hardcoded_colours ?? null, audit.source?.hardcoded_colours ?? null],
    states_covered: [compare.states_covered ?? null, audit.states_covered ?? null],
  }
}

if (json) {
  console.log(JSON.stringify(payload))
} else {
  console.log(`可访问闸：${payload.audit}（${payload.theme ?? 'light'} · ${payload.viewport}）`)
  for (const r of results) console.log(`  ${r.state === 'pass' ? '✓' : '✗'} ${r.id} ${r.rule}：实际 ${r.value}（${r.why}）`)
  if (payload.compare) {
    const c = payload.compare
    console.log('  对照：')
    for (const key of ['contrast_failures', 'focus_missing', 'small_targets', 'hardcoded_colours', 'states_covered']) {
      console.log(`    ${key}: ${c[key][0]} → ${c[key][1]}`)
    }
  }
  console.log(`  ${ok ? '通过' : '未通过'}（${payload.counts.pass} 通过 · ${payload.counts.fail} 失败 · ${payload.counts.unknown} 未定）`)
}

process.exit(ok ? 0 : 1)
