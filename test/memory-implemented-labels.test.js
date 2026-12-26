// P0-B 诚实重标注 + CTL-09 记忆 skill/面板指南：24 项已实现·恒开/命令用；17 项 design 分 5 后续候选 + 12 本期不做。
// CTL-09 由 partial 升 implemented（X 接口），WIRED 可拨清单/顺序不变、不新增开关。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DESIGN_FOLLOWUP_METHODS,
  DESIGN_NOT_DOING_METHODS,
  IMPLEMENTED,
  IMPLEMENTED_INTERFACE_METHODS,
  IMPLEMENTED_INVARIANT_METHODS,
  IMPLEMENTED_UNWIRED_LABEL,
  IMPLEMENTED_UNWIRED_METHODS,
  WIRED_METHODS,
  implementedCounts,
  implementedOf,
} from '../src/memory/implemented.js'

const idsOf = (status) => Object.keys(IMPLEMENTED).filter((id) => IMPLEMENTED[id][0] === status).sort()

test('状态计数与可拨清单：CTL-09 升 implemented 后 40/34/17；WIRED_METHODS 仍为原 11 项且顺序不变', () => {
  assert.deepEqual(implementedCounts(), { implemented: 40, partial: 34, design: 17 })
  assert.deepEqual(WIRED_METHODS, [
    'CAP-01', 'CAP-02', 'STO-01', 'STO-02', 'INJ-01', 'INJ-04', 'INJ-05',
    'INJ-06', 'INJ-08', 'LIF-01', 'WRT-01',
  ])
  assert.equal(WIRED_METHODS.length, 11)
})

test('24 项已实现·恒开/命令用：均为 implemented、均不可拨；与 7 I + 2 X 齐平 40', () => {
  assert.equal(IMPLEMENTED_UNWIRED_LABEL, '已实现·恒开/命令用（无需开关）')
  assert.equal(IMPLEMENTED_UNWIRED_METHODS.length, 24)
  assert.equal(new Set(IMPLEMENTED_UNWIRED_METHODS).size, 24)
  for (const id of IMPLEMENTED_UNWIRED_METHODS) {
    assert.equal(implementedOf(id).status, 'implemented', `${id} 应为 implemented`)
    assert.ok(!WIRED_METHODS.includes(id), `${id} 不应在可拨清单`)
  }
  // 40 implemented = 7 已接线 implemented + 24 恒开/命令用 + 7 不变量 + 2 接口（CTL-02、CTL-09）
  const wiredImplemented = WIRED_METHODS.filter((id) => implementedOf(id).status === 'implemented')
  assert.equal(wiredImplemented.length, 7)
  assert.equal(IMPLEMENTED_INVARIANT_METHODS.length, 7)
  assert.deepEqual(IMPLEMENTED_INTERFACE_METHODS, ['CTL-02', 'CTL-09'])
  assert.equal(wiredImplemented.length + 24 + 7 + 2, 40)
  const all = [...wiredImplemented, ...IMPLEMENTED_UNWIRED_METHODS, ...IMPLEMENTED_INVARIANT_METHODS, ...IMPLEMENTED_INTERFACE_METHODS]
  assert.equal(new Set(all).size, 40)
  assert.deepEqual(all.sort(), idsOf('implemented'))
})

test('CTL-09 的记忆 skill/指南已落盘，状态为 implemented 且不可拨', () => {
  assert.equal(implementedOf('CTL-09').status, 'implemented')
  assert.match(implementedOf('CTL-09').note, /memory skill/)
  assert.ok(IMPLEMENTED_INTERFACE_METHODS.includes('CTL-09'))
  assert.ok(!WIRED_METHODS.includes('CTL-09'))
})

test('17 项 design 分 5 后续候选 + 12 本期不做；互斥且并集等于全部 design', () => {
  assert.equal(DESIGN_FOLLOWUP_METHODS.length, 5)
  assert.equal(DESIGN_NOT_DOING_METHODS.length, 12)
  const union = [...DESIGN_FOLLOWUP_METHODS, ...DESIGN_NOT_DOING_METHODS]
  assert.equal(new Set(union).size, 17)
  for (const id of union) assert.equal(implementedOf(id).status, 'design', `${id} 应为 design`)
  assert.deepEqual(union.sort(), idsOf('design'))
  for (const id of DESIGN_FOLLOWUP_METHODS) assert.ok(!DESIGN_NOT_DOING_METHODS.includes(id))
})
