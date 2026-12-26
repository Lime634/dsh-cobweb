// 记忆方法注册表测试（纯数据/契约；不启动引擎、不改项目/库、不记录用户消息）。
// 依据：docs/plans/12-memory-coverage-v1.md §4 与 docs/plans/13-memory-switches-v1.md §3/§4/§5/§7。
// 运行：node --test test/memory-catalog.test.js

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  MEMORY_CATALOG_SOURCES,
  METHOD_TYPES,
  CONFIGURABLE_TYPES,
  DEFAULT_MEMORY_PRESET,
  RECOMMENDED_MEMORY_PRESET,
  MEMORY_DOMAINS,
  MEMORY_PRESETS,
  MEMORY_METHODS,
  MEMORY_TOOL_GROUPS,
  methodById,
  listMethods,
  presetById,
  domainById,
  toolGroupById,
  isOn,
} from '../src/memory/catalog.js'

const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PRESET_IDS = ['manual', 'compat', 'balanced', 'okf', 'full']
const DELTA_PRESETS = ['compat', 'balanced', 'okf', 'full']
const DOMAIN_IDS = ['CAP', 'STO', 'RET', 'INJ', 'WRT', 'LIF', 'PRJ', 'DEC', 'OBS', 'IMP', 'CTL', 'KNW']
const DOMAIN_UNITS = {
  CAP: 'MEM-1', STO: 'MEM-2', RET: 'MEM-3', INJ: 'MEM-4', WRT: 'MEM-8', LIF: 'MEM-5',
  PRJ: 'MEM-6', DEC: 'MEM-7', OBS: 'MEM-9', IMP: 'MEM-10', CTL: 'MEM-11', KNW: 'CORE-10',
}
const DOMAIN_COUNTS = { CAP: 6, STO: 8, RET: 7, INJ: 10, WRT: 8, LIF: 9, PRJ: 7, DEC: 7, OBS: 5, IMP: 7, CTL: 11, KNW: 6 }
const TYPE_COUNTS = { M: 39, O: 41, X: 4, I: 7 }
const I_IDS = ['WRT-06', 'KNW-01', 'KNW-02', 'KNW-03', 'KNW-04', 'KNW-05', 'KNW-06']
const X_IDS = ['CTL-02', 'CTL-04', 'CTL-05', 'CTL-09']
// 注册表顺序下 I/X 的合并列表（12 §4：WRT-06 在前，CTL 在 KNW 之前）。
const IX_REGISTRY_ORDER = ['WRT-06', 'CTL-02', 'CTL-04', 'CTL-05', 'CTL-09', 'KNW-01', 'KNW-02', 'KNW-03', 'KNW-04', 'KNW-05', 'KNW-06']
// 只列相对基线的实际变化；与 13 §5 的“同基线/开/关（与基线相同）”不重复计入。
const EXPECTED_DELTAS = {
  compat: ['CAP-02', 'INJ-01', 'INJ-02', 'INJ-04', 'INJ-05', 'INJ-06', 'INJ-10', 'LIF-07'],
  balanced: ['CAP-02', 'STO-01', 'RET-04', 'INJ-01', 'INJ-02', 'INJ-04', 'INJ-05', 'INJ-06', 'LIF-01', 'LIF-02', 'LIF-07'],
  okf: ['CAP-02', 'STO-01', 'STO-02', 'RET-04', 'RET-07', 'INJ-01', 'INJ-02', 'INJ-03', 'INJ-04', 'INJ-05', 'INJ-06', 'LIF-01', 'LIF-02', 'LIF-07'],
  full: ['CAP-02', 'RET-04', 'RET-06', 'INJ-01', 'INJ-02', 'INJ-04', 'INJ-05', 'INJ-06', 'LIF-07'],
}
const CONFIGURABLE_COUNT = 80

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

function effective(id, preset) {
  const m = methodById(id)
  assert.ok(m, `未知方法 ${id}`)
  return Object.prototype.hasOwnProperty.call(m.presets, preset) ? m.presets[preset] : m.baseline
}

function deltaMethods(preset) {
  return MEMORY_METHODS.filter((m) => Object.prototype.hasOwnProperty.call(m.presets, preset))
}

// 解析 12 §4 方法表（`| ID | 方法 | 类型 | ...`），只读文档，用于对账。
function parseCoverageTable() {
  const file = path.join(PLUGIN_ROOT, 'docs/plans/12-memory-coverage-v1.md')
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  const rows = []
  let inSection = false
  let domain = null
  for (const line of lines) {
    if (/^## 4\./.test(line)) { inSection = true; continue }
    if (/^## 5\./.test(line)) { inSection = false; break }
    if (!inSection) continue
    const heading = line.match(/^### 4\.\d+ ([A-Z]{3}) /)
    if (heading) { domain = heading[1]; continue }
    const row = line.match(/^\| ([A-Z]{3}-\d{2}) \| ([^|]+?) \| ([MOIX]) \|/)
    if (row) rows.push({ id: row[1], name: row[2].trim(), type: row[3], domain })
  }
  return rows
}

test('目录来源：12/13 文档存在；覆盖 12 §4 与 13 §3/§4/§5/§7', () => {
  assert.ok(Array.isArray(MEMORY_CATALOG_SOURCES))
  const coverage = MEMORY_CATALOG_SOURCES.find((s) => s.id === 'coverage')
  const switches = MEMORY_CATALOG_SOURCES.find((s) => s.id === 'switches')
  assert.ok(coverage, '缺少 coverage 来源')
  assert.ok(switches, '缺少 switches 来源')
  for (const source of MEMORY_CATALOG_SOURCES) {
    assert.equal(typeof source.path, 'string')
    assert.ok(fs.existsSync(path.join(PLUGIN_ROOT, source.path)), `来源文档不存在：${source.path}`)
    assert.ok(Array.isArray(source.sections) && source.sections.length > 0)
  }
  assert.deepEqual(coverage.sections, ['§4'])
  assert.deepEqual(switches.sections, ['§3', '§4', '§5', '§7'])
})

test('12 个域：ID 唯一、顺序与 12 §4 一致、名称/unit 齐全；unit = MEM-1..11 + CORE-10', () => {
  assert.equal(MEMORY_DOMAINS.length, 12)
  assert.deepEqual(MEMORY_DOMAINS.map((d) => d.id), DOMAIN_IDS)
  assert.equal(new Set(MEMORY_DOMAINS.map((d) => d.id)).size, 12)
  assert.equal(new Set(MEMORY_DOMAINS.map((d) => d.unit)).size, 12)
  for (const d of MEMORY_DOMAINS) {
    assert.deepEqual(Object.keys(d).sort(), ['id', 'name', 'unit'])
    assert.equal(typeof d.name, 'string')
    assert.ok(d.name.trim().length > 0, d.id)
    assert.equal(typeof d.unit, 'string')
    assert.equal(d.unit, DOMAIN_UNITS[d.id], d.id)
  }
  assert.equal(domainById('KNW').unit, 'CORE-10')
  assert.equal(domainById('WRT').unit, 'MEM-8')
})

test('91 项：总数 91、类型计数 M=39 / O=41 / X=4 / I=7、可配置 M/O=80', () => {
  assert.equal(MEMORY_METHODS.length, 91)
  const counts = { M: 0, O: 0, X: 0, I: 0 }
  for (const m of MEMORY_METHODS) counts[m.type] += 1
  assert.deepEqual(counts, TYPE_COUNTS)
  assert.equal(counts.M + counts.O, CONFIGURABLE_COUNT)
  assert.equal(counts.M + counts.O + counts.X + counts.I, 91)
  assert.deepEqual(METHOD_TYPES, ['M', 'O', 'X', 'I'])
  assert.deepEqual(CONFIGURABLE_TYPES, ['M', 'O'])

  // 80 个可配置项都出现在 MEMORY_METHODS 中（M 39 + O 41），且只含 M/O。
  const configurable = listMethods({ configurable: true })
  assert.equal(configurable.length, 80)
  assert.equal(configurable.filter((m) => m.type === 'M').length, 39)
  assert.equal(configurable.filter((m) => m.type === 'O').length, 41)
  const byId = new Map(MEMORY_METHODS.map((m) => [m.id, m]))
  for (const m of configurable) {
    assert.equal(byId.get(m.id), m, `${m.id} 不在 MEMORY_METHODS 中`)
    assert.equal(methodById(m.id), m, m.id)
    assert.ok(CONFIGURABLE_TYPES.includes(m.type), m.id)
  }
  assert.equal(new Set(configurable.map((m) => m.id)).size, 80)
  // I/X 各自 7/4，不在可配置 80 项里。
  const nonConfigurable = listMethods({ configurable: false })
  assert.equal(nonConfigurable.length, 11)
  assert.equal(nonConfigurable.filter((m) => m.type === 'I').length, 7)
  assert.equal(nonConfigurable.filter((m) => m.type === 'X').length, 4)
  assert.ok(configurable.every((m) => !nonConfigurable.includes(m)))
})

test('91 项与 12 §4 方法表逐行对账：ID / 名称 / 类型 / 域完全一致', () => {
  const rows = parseCoverageTable()
  assert.equal(rows.length, 91, '12 §4 方法表应有 91 行')
  assert.deepEqual(rows.map((r) => r.id), MEMORY_METHODS.map((m) => m.id))
  assert.deepEqual(rows.map((r) => r.name), MEMORY_METHODS.map((m) => m.name))
  assert.deepEqual(rows.map((r) => r.type), MEMORY_METHODS.map((m) => m.type))
  assert.deepEqual(rows.map((r) => r.domain), MEMORY_METHODS.map((m) => m.domain))
})

test('方法：ID 唯一/格式合法/前缀=域/域存在；名称与 note 非空；每域方法数与 12 一致', () => {
  const ids = MEMORY_METHODS.map((m) => m.id)
  assert.equal(new Set(ids).size, 91)
  assert.equal(new Set(ids).size, MEMORY_METHODS.length)
  const allowedKeys = ['id', 'domain', 'name', 'type', 'baseline', 'presets', 'note']
  for (const m of MEMORY_METHODS) {
    assert.deepEqual(Object.keys(m).sort(), allowedKeys.slice().sort(), `${m.id} 字段集合不符`)
    assert.match(m.id, /^[A-Z]{3}-\d{2}$/)
    assert.equal(m.id.slice(0, 3), m.domain, m.id)
    assert.ok(DOMAIN_IDS.includes(m.domain), m.id)
    assert.ok(METHOD_TYPES.includes(m.type), m.id)
    assert.equal(typeof m.name, 'string')
    assert.ok(m.name.trim().length > 0, m.id)
    assert.equal(typeof m.note, 'string')
    assert.ok(m.note.trim().length > 0, m.id)
    assert.ok(isPlainObject(m.presets), `${m.id}.presets 应为普通对象`)
    assert.ok(!Object.prototype.hasOwnProperty.call(m.presets, 'manual'), `${m.id} 的 presets 不应含 manual`)
    for (const p of Object.keys(m.presets)) assert.ok(DELTA_PRESETS.includes(p), `${m.id} 有非法预设键 ${p}`)
  }
  const counts = Object.fromEntries(DOMAIN_IDS.map((d) => [d, MEMORY_METHODS.filter((m) => m.domain === d).length]))
  assert.deepEqual(counts, DOMAIN_COUNTS)
  assert.ok(DOMAIN_IDS.every((d) => counts[d] > 0), '每个域至少有 1 项')
})

test('baseline 形状：M 为 boolean 或 {enabled: boolean}；O 非 boolean；I/X 为 null', () => {
  for (const m of MEMORY_METHODS) {
    if (m.type === 'M') {
      const ok = typeof m.baseline === 'boolean' || (isPlainObject(m.baseline) && typeof m.baseline.enabled === 'boolean')
      assert.ok(ok, `${m.id} 的 M baseline 应为 boolean 或带 enabled 的对象`)
      if (isPlainObject(m.baseline)) {
        // M 的对象形态只用于带 trigger 的 CAP-02 / INJ-01（与引擎 isM/validateMethodValue 一致）。
        assert.deepEqual(Object.keys(m.baseline).sort(), ['enabled', 'trigger'], `${m.id} 的 M 对象 baseline 只应有 enabled/trigger`)
        assert.ok(Array.isArray(m.baseline.trigger), `${m.id}.baseline.trigger 应为数组`)
      }
    } else if (m.type === 'O') {
      assert.notEqual(typeof m.baseline, 'boolean', `${m.id} 的 O baseline 不应是 boolean（O 是取值型）`)
      assert.notEqual(m.baseline, null, m.id)
      assert.ok(typeof m.baseline === 'string' || isPlainObject(m.baseline) || Array.isArray(m.baseline), m.id)
    } else {
      assert.equal(m.baseline, null, `${m.id} 的 ${m.type} baseline 应为 null`)
    }
  }
  // 只有 CAP-02、INJ-01 的 M baseline 是对象（带 trigger）；其它 M 是 boolean。
  assert.deepEqual(
    MEMORY_METHODS.filter((m) => m.type === 'M' && isPlainObject(m.baseline)).map((m) => m.id),
    ['CAP-02', 'INJ-01'],
  )
})

test('I 恰为 WRT-06 + KNW-01..06；X 恰为 CTL-02/04/05/09；I/X 无预设 delta、baseline=null', () => {
  assert.deepEqual(MEMORY_METHODS.filter((m) => m.type === 'I').map((m) => m.id), I_IDS)
  assert.deepEqual(MEMORY_METHODS.filter((m) => m.type === 'X').map((m) => m.id), X_IDS)
  for (const id of [...I_IDS, ...X_IDS]) {
    const m = methodById(id)
    assert.ok(m, id)
    assert.equal(m.baseline, null, id)
    assert.deepEqual(m.presets, {}, `${id} 不应有预设 delta`)
    assert.ok(m.note.trim().length > 0, id)
  }
  assert.deepEqual(listMethods({ type: 'I' }).map((m) => m.id), I_IDS)
  assert.deepEqual(listMethods({ type: 'X' }).map((m) => m.id), X_IDS)
})

test('KNW 是 I：不在可配置 80 项、无预设 delta、baseline=null；listMethods({configurable:true}) 不含 KNW', () => {
  const knw = MEMORY_METHODS.filter((m) => m.domain === 'KNW')
  assert.equal(knw.length, 6)
  const configurable = listMethods({ configurable: true })
  assert.equal(configurable.length, 80)
  for (const m of knw) {
    assert.equal(m.type, 'I', m.id)
    assert.equal(m.baseline, null, m.id)
    assert.deepEqual(m.presets, {}, m.id)
    assert.ok(!configurable.some((c) => c.id === m.id), `${m.id} 不应出现在可配置 80 项`)
    assert.ok(!listMethods({ preset: 'manual' }).some((c) => c.id === m.id), m.id)
    for (const p of DELTA_PRESETS) assert.ok(!Object.prototype.hasOwnProperty.call(m.presets, p), `${m.id}@${p}`)
  }
  assert.equal(listMethods({ domain: 'KNW' }).length, 6)
  assert.ok(listMethods({ domain: 'KNW' }).every((m) => m.type === 'I'))
  // KNW 不出现在任何预设 delta。
  for (const p of DELTA_PRESETS) {
    assert.ok(!deltaMethods(p).some((m) => m.domain === 'KNW'), `${p} 不应含 KNW delta`)
  }
})

test('M 的开关语义：isOn 只读 enabled；M 的 delta 只用 boolean 或 {enabled, trigger}', () => {
  assert.equal(isOn(true), true)
  assert.equal(isOn(false), false)
  assert.equal(isOn({ enabled: true }), true)
  assert.equal(isOn({ enabled: false, trigger: ['turn-end'] }), false)
  assert.equal(isOn({ trigger: ['turn-end'] }), false)
  assert.equal(isOn({ enabled: 1 }), false)
  assert.equal(isOn(null), false)
  assert.equal(isOn(undefined), false)
  assert.equal(isOn('true'), false)
  assert.equal(isOn(1), false)
  assert.equal(isOn([]), false)
  assert.equal(isOn(methodById('CAP-02').baseline), false)
  assert.equal(isOn(effective('CAP-02', 'compat')), true)
  assert.equal(isOn(methodById('INJ-01').baseline), false)
  for (const p of DELTA_PRESETS) assert.equal(isOn(effective('INJ-01', p)), true, `INJ-01@${p}`)
  assert.equal(isOn(methodById('INJ-09').baseline), true)
  assert.equal(isOn(methodById('WRT-02').baseline), true)
  assert.equal(isOn(methodById('LIF-09').baseline), false)
  assert.equal(isOn(methodById('CTL-11').baseline), false)

  for (const m of MEMORY_METHODS.filter((m) => m.type === 'M')) {
    for (const [p, delta] of Object.entries(m.presets)) {
      const ok = typeof delta === 'boolean'
        || (isPlainObject(delta)
          && typeof delta.enabled === 'boolean'
          && Object.keys(delta).every((k) => k === 'enabled' || k === 'trigger')
          && (delta.trigger === undefined || Array.isArray(delta.trigger)))
      assert.ok(ok, `M delta ${m.id}@${p} 只能是 boolean 或 {enabled, trigger}: ${JSON.stringify(delta)}`)
    }
  }
})

test('O 的机器值：非 boolean；每个 O 都有 note 说明取值；所有方法都有 note', () => {
  for (const m of MEMORY_METHODS) {
    assert.equal(typeof m.note, 'string', m.id)
    assert.ok(m.note.trim().length > 0, m.id)
    if (m.type === 'O') {
      assert.notEqual(typeof m.baseline, 'boolean', m.id)
      assert.ok(m.note.length >= 12, `${m.id} 的 note 应写清 O 的取值含义`)
    }
  }
})

test('预设：ID 恰为 manual/compat/balanced/okf/full；字段齐全；唯一默认 manual、唯一推荐 balanced', () => {
  assert.deepEqual(MEMORY_PRESETS.map((p) => p.id), PRESET_IDS)
  assert.equal(new Set(MEMORY_PRESETS.map((p) => p.id)).size, 5)
  const allowedKeys = ['id', 'name', 'summary', 'suitable', 'givesUp', 'cost', 'default', 'recommended', 'note']
  for (const p of MEMORY_PRESETS) {
    assert.ok(Object.keys(p).every((k) => allowedKeys.includes(k)), `${p.id} 有未预期字段`)
    for (const key of ['name', 'summary', 'suitable', 'givesUp', 'cost']) {
      assert.equal(typeof p[key], 'string', `${p.id}.${key}`)
      assert.ok(p[key].trim().length > 0, `${p.id}.${key} 不应为空`)
    }
    assert.equal(typeof p.default, 'boolean', `${p.id}.default`)
    assert.equal(typeof p.recommended, 'boolean', `${p.id}.recommended`)
    // 5 个预设的“适合/放弃/代价”都要展示（13 §4.2）。
    assert.ok(p.suitable.length > 0 && p.givesUp.length > 0 && p.cost.length > 0, p.id)
  }
  assert.deepEqual(MEMORY_PRESETS.filter((p) => p.default).map((p) => p.id), ['manual'])
  assert.deepEqual(MEMORY_PRESETS.filter((p) => p.recommended).map((p) => p.id), ['balanced'])
  assert.equal(DEFAULT_MEMORY_PRESET, 'manual')
  assert.equal(RECOMMENDED_MEMORY_PRESET, 'balanced')
  assert.notEqual(DEFAULT_MEMORY_PRESET, 'balanced')
  assert.equal(presetById('manual').default, true)
  assert.equal(presetById('manual').recommended, false)
  assert.equal(presetById('balanced').default, false)
  assert.equal(presetById('balanced').recommended, true)
  assert.equal(presetById('nope'), undefined)
  // 首启默认 manual；balanced 是推荐高亮，不是首启默认。
  assert.match(presetById('balanced').note, /首启默认 manual/)
  assert.match(presetById('balanced').note, /推荐高亮/)
  assert.match(presetById('manual').note, /首启默认/)
  assert.match(presetById('manual').note, /暂不启用/)
  // 每个预设的适合场景与 13 §4.2 一致（转写，不是新结论）。
  assert.match(presetById('manual').givesUp, /自动/)
  assert.match(presetById('compat').suitable, /迁移/)
  assert.match(presetById('balanced').suitable, /日常/)
  assert.match(presetById('okf').suitable, /记忆多/)
  assert.match(presetById('full').suitable, /关键记忆/)
})

test('预设 delta：只出现在 compat/balanced/okf/full；manual 永不出现；ID 都存在且仅 M/O；计数 8/11/14/9', () => {
  for (const m of MEMORY_METHODS) {
    assert.ok(!Object.prototype.hasOwnProperty.call(m.presets, 'manual'), `${m.id} 不应有 manual delta`)
    for (const p of Object.keys(m.presets)) {
      assert.ok(DELTA_PRESETS.includes(p), `${m.id} 的 delta 键 ${p} 非法`)
      assert.ok(['M', 'O'].includes(m.type), `${m.id} 是 ${m.type}，不应有预设 delta`)
    }
  }
  const expectedCounts = { compat: 8, balanced: 11, okf: 14, full: 9 }
  let total = 0
  for (const p of DELTA_PRESETS) {
    const deltas = deltaMethods(p)
    assert.deepEqual(deltas.map((m) => m.id), EXPECTED_DELTAS[p], `${p} 的 delta 集合/顺序`)
    assert.equal(deltas.length, expectedCounts[p], `${p} 的 delta 数量`)
    total += deltas.length
    assert.deepEqual(listMethods({ preset: p }).map((m) => m.id), EXPECTED_DELTAS[p])
    for (const m of deltas) {
      assert.ok(methodById(m.id), `${m.id} 不存在`)
      assert.ok(['M', 'O'].includes(m.type), `${m.id} 类型 ${m.type} 不应该是 delta`)
      assert.ok(!I_IDS.includes(m.id) && !X_IDS.includes(m.id), `${m.id} 是 I/X，不应有 delta`)
    }
  }
  assert.equal(total, 42)
  assert.equal(listMethods({ preset: 'manual' }).length, 0)
  assert.equal(listMethods({ preset: 'nope' }).length, 0)
  // WRT/PRJ/DEC/OBS/IMP/CTL 在所有预设里都没有实际变化（13 §5 为“同基线/开/关与基线相同”）。
  const noDeltaDomains = ['WRT', 'PRJ', 'DEC', 'OBS', 'IMP', 'CTL']
  for (const p of DELTA_PRESETS) {
    for (const d of noDeltaDomains) {
      assert.equal(deltaMethods(p).filter((m) => m.domain === d).length, 0, `${p} 不应有 ${d} delta`)
    }
  }
})

test('delta 是完整替换值：对象 delta 覆盖 baseline 全部键（不深合并）；非对象 delta 与 baseline 同类', () => {
  for (const m of MEMORY_METHODS) {
    for (const p of DELTA_PRESETS) {
      if (!Object.prototype.hasOwnProperty.call(m.presets, p)) continue
      const b = m.baseline
      const d = m.presets[p]
      // “只记实际变化”：delta 不能只是 baseline 的拷贝。
      assert.notDeepEqual(d, b, `${m.id}@${p} 与基线相同，不应列 delta`)
      if (typeof b === 'boolean') {
        assert.equal(typeof d, 'boolean', `${m.id}@${p}`)
      } else if (typeof b === 'string') {
        assert.equal(typeof d, 'string', `${m.id}@${p}`)
      } else if (Array.isArray(b)) {
        assert.ok(Array.isArray(d), `${m.id}@${p}`)
      } else if (isPlainObject(b)) {
        assert.ok(isPlainObject(d), `${m.id}@${p}`)
        for (const key of Object.keys(b)) {
          assert.ok(Object.prototype.hasOwnProperty.call(d, key), `${m.id}@${p} 缺 baseline 键 ${key}（delta 必须完整替换，不能深合并）`)
        }
        for (const key of Object.keys(d)) {
          assert.ok(Object.prototype.hasOwnProperty.call(b, key) || ['trigger', 'optionalTrigger', 'overflow'].includes(key), `${m.id}@${p} 多出未声明键 ${key}`)
        }
      } else {
        assert.fail(`${m.id} baseline 类型异常`)
      }
    }
  }
})

test('关键 O 的机器值与键名（13 §7/任务约定）：STO-01/STO-02/STO-03/STO-08/INJ-05/INJ-06/INJ-10/LIF-01/RET-04/WRT-01/WRT-07/CTL-01', () => {
  // STO-01：single-md | multi-md | okf
  const sto01 = methodById('STO-01')
  assert.equal(sto01.baseline, 'single-md')
  for (const p of PRESET_IDS) {
    const v = effective('STO-01', p)
    assert.ok(['single-md', 'multi-md', 'okf'].includes(v), `STO-01@${p}=${v}`)
  }
  assert.equal(effective('STO-01', 'compat'), 'single-md')
  assert.equal(effective('STO-01', 'balanced'), 'multi-md')
  assert.equal(effective('STO-01', 'okf'), 'okf')
  assert.equal(effective('STO-01', 'full'), 'single-md')

  // STO-02：数组；baseline 会话/项目/用户；okf 增 global。
  const sto02 = methodById('STO-02')
  assert.ok(Array.isArray(sto02.baseline))
  assert.deepEqual(sto02.baseline, ['session', 'project', 'user'])
  assert.deepEqual(effective('STO-02', 'okf'), ['session', 'project', 'user', 'global'])
  assert.deepEqual(effective('STO-02', 'balanced'), ['session', 'project', 'user'])

  // STO-03：{snapshots, rawLog}
  const sto03 = methodById('STO-03')
  assert.deepEqual(Object.keys(sto03.baseline).sort(), ['rawLog', 'snapshots'])
  assert.deepEqual(sto03.baseline.snapshots, ['session', 'turn'])
  assert.equal(sto03.baseline.rawLog, false)
  for (const p of PRESET_IDS) assert.deepEqual(effective('STO-03', p), sto03.baseline, `STO-03@${p}`)

  // STO-08：{strategy:'native', enhanced:false, thirdParty:false, topology:'off'}
  const sto08 = methodById('STO-08')
  assert.deepEqual(sto08.baseline, { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' })
  for (const p of PRESET_IDS) assert.deepEqual(effective('STO-08', p), sto08.baseline, `STO-08@${p}`)
  assert.equal(effective('STO-08', 'full').thirdParty, false)
  assert.equal(effective('STO-08', 'full').enhanced, false)

  // INJ-05：字符串；基线 map+snippet；各预设形态。
  const inj05 = methodById('INJ-05')
  assert.equal(typeof inj05.baseline, 'string')
  assert.equal(inj05.baseline, 'map+snippet')
  for (const p of PRESET_IDS) assert.equal(typeof effective('INJ-05', p), 'string', `INJ-05@${p}`)
  assert.equal(effective('INJ-05', 'compat'), 'summary+index+few-snippets')
  assert.equal(effective('INJ-05', 'balanced'), 'map+summary+snippet')
  assert.equal(effective('INJ-05', 'okf'), 'map+summary')
  assert.equal(effective('INJ-05', 'full'), 'full-or-near-full')

  // INJ-06：{maxTokensPerTurn, maxEntries, ...}；800/6 为候选；balanced 来源优先级；full 超限退摘要/地图。
  const inj06 = methodById('INJ-06')
  assert.deepEqual(Object.keys(inj06.baseline).sort(), ['dedupe', 'maxEntries', 'maxTokensPerTurn', 'overflow', 'priority', 'repeatWindow'])
  assert.equal(inj06.baseline.maxTokensPerTurn, 800)
  assert.equal(inj06.baseline.maxEntries, 6)
  assert.equal(inj06.baseline.dedupe, true)
  assert.equal(inj06.baseline.priority, 'none')
  assert.equal(inj06.baseline.overflow, 'truncate')
  for (const p of PRESET_IDS) {
    const v = effective('INJ-06', p)
    assert.equal(typeof v.maxTokensPerTurn, 'number', `INJ-06@${p}`)
    assert.equal(typeof v.maxEntries, 'number', `INJ-06@${p}`)
    assert.ok(v.maxTokensPerTurn > 0 && v.maxEntries > 0, `INJ-06@${p}`)
    assert.equal(v.dedupe, true, `INJ-06@${p}`)
    assert.ok(['none', 'source'].includes(v.priority), `INJ-06@${p}`)
    assert.ok(['truncate', 'summary-or-map'].includes(v.overflow), `INJ-06@${p}`)
  }
  assert.equal(effective('INJ-06', 'compat').maxTokensPerTurn, 400)
  assert.equal(effective('INJ-06', 'okf').maxTokensPerTurn, 600)
  assert.equal(effective('INJ-06', 'full').maxTokensPerTurn, 2000)
  assert.equal(effective('INJ-06', 'balanced').priority, 'source')
  assert.equal(effective('INJ-06', 'balanced').maxTokensPerTurn, 800)
  assert.equal(effective('INJ-06', 'full').overflow, 'summary-or-map')

  // INJ-10：字符串；baseline available；compat local。
  const inj10 = methodById('INJ-10')
  assert.equal(typeof inj10.baseline, 'string')
  assert.equal(inj10.baseline, 'available')
  assert.equal(effective('INJ-10', 'compat'), 'local')
  assert.equal(effective('INJ-10', 'balanced'), 'available')
  assert.equal(effective('INJ-10', 'okf'), 'available')
  assert.equal(effective('INJ-10', 'full'), 'available')

  // LIF-01：{enabled, halfLifeDays, floor}；30/0.5 为候选。
  const lif01 = methodById('LIF-01')
  assert.deepEqual(Object.keys(lif01.baseline).sort(), ['enabled', 'floor', 'halfLifeDays'])
  assert.equal(lif01.baseline.enabled, false)
  assert.equal(lif01.baseline.halfLifeDays, 30)
  assert.equal(lif01.baseline.floor, 0.5)
  assert.equal(effective('LIF-01', 'compat').enabled, false)
  assert.equal(effective('LIF-01', 'balanced').enabled, true)
  assert.equal(effective('LIF-01', 'okf').enabled, true)
  assert.equal(effective('LIF-01', 'full').enabled, false)
  assert.equal(effective('LIF-01', 'balanced').halfLifeDays, 30)
  assert.equal(effective('LIF-01', 'balanced').floor, 0.5)
  assert.equal(effective('LIF-01', 'okf').halfLifeDays, 30)

  // RET-04：{evidenceGate, importance, decay}。
  const ret04 = methodById('RET-04')
  assert.deepEqual(Object.keys(ret04.baseline).sort(), ['decay', 'evidenceGate', 'importance'])
  assert.deepEqual(ret04.baseline, { evidenceGate: true, importance: true, decay: false })
  assert.deepEqual(effective('RET-04', 'compat'), { evidenceGate: true, importance: true, decay: false })
  assert.deepEqual(effective('RET-04', 'balanced'), { evidenceGate: true, importance: true, decay: true })
  assert.deepEqual(effective('RET-04', 'okf'), { evidenceGate: true, importance: true, decay: true })
  assert.deepEqual(effective('RET-04', 'full'), { evidenceGate: false, importance: true, decay: false })

  // WRT-01：三来源写策略；所有预设继承基线。
  const wrt01 = methodById('WRT-01')
  assert.deepEqual(wrt01.baseline, { explicit: 'direct', auto: 'candidate', risky: 'ask' })
  assert.deepEqual(wrt01.presets, {})
  for (const p of PRESET_IDS) assert.deepEqual(effective('WRT-01', p), wrt01.baseline, `WRT-01@${p}`)

  // WRT-07：redact/encrypt/privateEgress；所有预设继承基线。
  const wrt07 = methodById('WRT-07')
  assert.deepEqual(wrt07.baseline, { redact: true, encrypt: false, privateEgress: false })
  assert.deepEqual(wrt07.presets, {})
  for (const p of PRESET_IDS) assert.deepEqual(effective('WRT-07', p), wrt07.baseline, `WRT-07@${p}`)

  // CTL-01：{core, review, admin, causal}；所有预设继承基线。
  const ctl01 = methodById('CTL-01')
  assert.deepEqual(ctl01.baseline, { core: true, review: true, admin: false, causal: false })
  assert.deepEqual(ctl01.presets, {})
  for (const p of PRESET_IDS) assert.deepEqual(effective('CTL-01', p), ctl01.baseline, `CTL-01@${p}`)
})

test('安全基线（13 §3）：自动捕获/自动注入/后台/外部/团队/同步/自更新/因果/技能演化默认关', () => {
  // 自动捕获/自动注入/后台。
  assert.equal(isOn(effective('CAP-02', 'manual')), false)
  assert.deepEqual(effective('CAP-02', 'manual'), { enabled: false, trigger: [] })
  assert.equal(isOn(effective('CAP-03', 'manual')), false)
  assert.equal(isOn(effective('CAP-04', 'manual')), false)
  assert.equal(isOn(effective('INJ-01', 'manual')), false)
  assert.deepEqual(effective('INJ-01', 'manual'), { enabled: false, trigger: [] })
  assert.equal(isOn(effective('INJ-04', 'manual')), false)
  // 后台调度/后台整理。
  assert.equal(effective('LIF-07', 'manual').enabled, false)
  assert.equal(effective('LIF-07', 'manual').queue, 'none')
  assert.equal(effective('LIF-09', 'manual'), false)
  // 自更新/版本检查。
  assert.equal(isOn(effective('CTL-11', 'manual')), false)
  // 外部/团队/共享/同步。
  assert.equal(effective('WRT-05', 'manual').external, false)
  assert.equal(effective('WRT-05', 'manual').team, false)
  assert.equal(effective('PRJ-02', 'manual').repo, false)
  assert.equal(effective('PRJ-02', 'manual').team, false)
  assert.equal(effective('IMP-06', 'manual').enabled, false)
  // 前几轮/外部/团队/同步/因果/技能演化在全部预设默认关。
  for (const p of PRESET_IDS) {
    assert.equal(effective('WRT-05', p).external, false, `WRT-05@${p}`)
    assert.equal(effective('WRT-05', p).team, false, `WRT-05@${p}`)
    assert.equal(effective('IMP-06', p).enabled, false, `IMP-06@${p}`)
    assert.equal(effective('DEC-02', p).enabled, false, `DEC-02@${p}`)
    assert.equal(effective('DEC-03', p).enabled, false, `DEC-03@${p}`)
    assert.equal(effective('LIF-09', p), false, `LIF-09@${p}`)
    assert.equal(effective('CTL-11', p), false, `CTL-11@${p}`)
    assert.equal(effective('PRJ-02', p).repo, false, `PRJ-02@${p}`)
    assert.equal(effective('PRJ-02', p).team, false, `PRJ-02@${p}`)
  }
  // 语义/衰减/过期/个人偏好/看板/阈值默认关。
  assert.equal(effective('RET-03', 'manual').enabled, false)
  assert.equal(effective('RET-03', 'manual').provider, 'local')
  assert.equal(effective('LIF-01', 'manual').enabled, false)
  assert.equal(effective('LIF-02', 'manual').enabled, false)
  assert.equal(effective('PRJ-05', 'manual').board, false)
  assert.equal(effective('PRJ-05', 'manual').goals, false)
  assert.equal(effective('PRJ-05', 'manual').sessionLedger, false)
  assert.equal(effective('PRJ-05', 'manual').taskBridge, false)
  assert.equal(effective('PRJ-07', 'manual').enabled, false)
  // 增强策略/第三方 Provider/参与拓扑默认关；语义/衰减/过期在全部预设同基线或仅 balanced/okf 开。
  for (const p of PRESET_IDS) {
    assert.equal(effective('STO-08', p).enhanced, false, `STO-08@${p}`)
    assert.equal(effective('STO-08', p).thirdParty, false, `STO-08@${p}`)
    assert.equal(effective('STO-08', p).topology, 'off', `STO-08@${p}`)
    assert.equal(effective('RET-03', p).enabled, false, `RET-03@${p}`)
  }
})

test('安全基线不是“什么都不开”：显式/手动/读取/审计/本地备份/手动整理/项目记忆/决策读取/导入导出/工具面开', () => {
  const onInBaseline = [
    'CAP-01', 'STO-04', 'STO-06', 'INJ-08', 'INJ-09', 'WRT-02', 'WRT-04',
    'LIF-04', 'LIF-05', 'LIF-06', 'LIF-08',
    'PRJ-01', 'PRJ-03', 'PRJ-04', 'PRJ-06',
    'DEC-01', 'DEC-04', 'DEC-05', 'DEC-06',
    'OBS-01', 'OBS-02', 'OBS-03', 'OBS-04', 'OBS-05',
    'IMP-01', 'IMP-02', 'IMP-03', 'IMP-04', 'IMP-05',
    'CTL-06', 'CTL-08',
  ]
  for (const id of onInBaseline) assert.equal(isOn(effective(id, 'manual')), true, `${id} 基线应开`)
  // 读取/检索/写入治理/生命周期/控制面的基线开项（O 型）。
  assert.equal(effective('RET-01', 'manual').enabled, true)
  assert.equal(effective('RET-02', 'manual').enabled, true)
  assert.equal(isOn(effective('RET-05', 'manual')), true)
  assert.equal(effective('RET-07', 'manual').structured, true)
  assert.equal(effective('RET-07', 'manual').refs, true)
  assert.equal(effective('INJ-03', 'manual').enabled, true)
  assert.equal(effective('INJ-07', 'manual').sourceLabels, true)
  assert.equal(effective('INJ-07', 'manual').guide, true)
  assert.equal(effective('WRT-01', 'manual').explicit, 'direct')
  assert.equal(effective('WRT-03', 'manual').dailyQuota, 8)
  assert.equal(effective('WRT-07', 'manual').redact, true)
  assert.equal(effective('LIF-03', 'manual').importance, true)
  assert.equal(effective('CTL-01', 'manual').core, true)
  assert.equal(effective('CTL-01', 'manual').review, true)
  assert.equal(effective('CTL-03', 'manual').enabled, true)
  assert.equal(effective('CTL-07', 'manual').enabled, true)
  assert.equal(effective('CTL-10', 'manual').enabled, true)
  // I 恒开（不在 80 个可配置 M/O 内）。
  assert.equal(methodById('WRT-06').type, 'I')
  for (const id of I_IDS) assert.equal(methodById(id).baseline, null, id)
  // OBS 最低记录：即使 OBS 方法关闭也不删（编码在 note/不变量，不在这里改开关）。
  for (const id of ['OBS-01', 'OBS-02', 'OBS-03', 'OBS-04', 'OBS-05']) {
    assert.match(methodById(id).note, /最低记录恒开/)
  }
})

test('13 §5.1 兼容轻量：delta 与实际继承（STO/RET/WRT/PRJ/DEC/OBS/IMP/CTL 同基线）', () => {
  assert.deepEqual(deltaMethods('compat').map((m) => m.id), EXPECTED_DELTAS.compat)
  assert.deepEqual([...new Set(deltaMethods('compat').map((m) => m.domain))], ['CAP', 'INJ', 'LIF'])
  // CAP
  assert.deepEqual(effective('CAP-02', 'compat'), { enabled: true, trigger: ['turn-end'] })
  assert.equal(isOn(effective('CAP-02', 'compat')), true)
  assert.equal(isOn(effective('CAP-03', 'compat')), false)
  assert.equal(isOn(effective('CAP-04', 'compat')), false)
  // STO：同基线（单 MD/快照开/索引开/本地备份开/字段开/STO-08 同基线）。
  assert.equal(effective('STO-01', 'compat'), 'single-md')
  assert.deepEqual(effective('STO-02', 'compat'), ['session', 'project', 'user'])
  assert.deepEqual(effective('STO-03', 'compat'), { snapshots: ['session', 'turn'], rawLog: false })
  assert.equal(effective('STO-04', 'compat'), true)
  assert.equal(effective('STO-06', 'compat'), true)
  assert.equal(effective('STO-07', 'compat').version, true)
  assert.deepEqual(effective('STO-08', 'compat'), { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' })
  // RET：词法/重要度同基线；语义关；其余同基线。
  assert.equal(effective('RET-03', 'compat').enabled, false)
  assert.deepEqual(effective('RET-04', 'compat'), { evidenceGate: true, importance: true, decay: false })
  assert.equal(isOn(effective('RET-05', 'compat')), true)
  assert.equal(effective('RET-07', 'compat').graphProjection, false)
  // INJ
  assert.deepEqual(effective('INJ-01', 'compat'), { enabled: true, trigger: ['session-start', 'compaction'] })
  assert.deepEqual(effective('INJ-02', 'compat'), { systemPrompt: 'summary-or-entry', preStep: null, message: null, toolResult: true })
  assert.deepEqual(effective('INJ-03', 'compat'), { enabled: true, freezeAt: 'session-start' })
  assert.equal(effective('INJ-04', 'compat'), true)
  assert.equal(effective('INJ-05', 'compat'), 'summary+index+few-snippets')
  assert.deepEqual(effective('INJ-06', 'compat'), { maxTokensPerTurn: 400, maxEntries: 3, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'truncate' })
  assert.equal(effective('INJ-10', 'compat'), 'local')
  // WRT：同基线（自动→候选、脱敏开、写失败关闭）。
  assert.deepEqual(effective('WRT-01', 'compat'), { explicit: 'direct', auto: 'candidate', risky: 'ask' })
  assert.equal(effective('WRT-05', 'compat').external, false)
  assert.deepEqual(effective('WRT-07', 'compat'), { redact: true, encrypt: false, privateEgress: false })
  assert.equal(effective('WRT-08', 'compat').writeFailure, 'closed')
  // LIF：LIF-01/02 关；LIF-04/05 手动开；LIF-07 开（供轮末队列）；LIF-09 关。
  assert.equal(effective('LIF-01', 'compat').enabled, false)
  assert.equal(effective('LIF-02', 'compat').enabled, false)
  assert.equal(effective('LIF-04', 'compat'), true)
  assert.equal(effective('LIF-05', 'compat'), true)
  assert.deepEqual(effective('LIF-07', 'compat'), { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true })
  assert.equal(effective('LIF-09', 'compat'), false)
  // PRJ/DEC/OBS/IMP/CTL 无 delta，继承基线。
  assert.equal(effective('PRJ-01', 'compat'), true)
  assert.equal(effective('DEC-02', 'compat').enabled, false)
  assert.equal(effective('OBS-01', 'compat'), true)
  assert.equal(effective('IMP-01', 'compat'), true)
  assert.equal(effective('CTL-11', 'compat'), false)
})

test('13 §5.2 平衡：delta 与实际继承', () => {
  assert.deepEqual(deltaMethods('balanced').map((m) => m.id), EXPECTED_DELTAS.balanced)
  assert.deepEqual([...new Set(deltaMethods('balanced').map((m) => m.domain))], ['CAP', 'STO', 'RET', 'INJ', 'LIF'])
  // CAP
  assert.deepEqual(effective('CAP-02', 'balanced'), { enabled: true, trigger: ['turn-end'] })
  assert.match(methodById('CAP-02').note, /事件可开/)
  assert.equal(isOn(effective('CAP-03', 'balanced')), false)
  assert.equal(isOn(effective('CAP-04', 'balanced')), false)
  // STO：多 MD + MEMORY.md 索引；其余同基线。
  assert.equal(effective('STO-01', 'balanced'), 'multi-md')
  assert.deepEqual(effective('STO-02', 'balanced'), ['session', 'project', 'user'])
  assert.deepEqual(effective('STO-03', 'balanced'), { snapshots: ['session', 'turn'], rawLog: false })
  assert.equal(effective('STO-04', 'balanced'), true)
  assert.equal(effective('STO-06', 'balanced'), true)
  assert.deepEqual(effective('STO-08', 'balanced'), { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' })
  // RET：轻时效开；语义关（可选本地）；RET-05 开；图默认关。
  assert.equal(effective('RET-03', 'balanced').enabled, false)
  assert.deepEqual(effective('RET-04', 'balanced'), { evidenceGate: true, importance: true, decay: true })
  assert.equal(isOn(effective('RET-05', 'balanced')), true)
  assert.equal(effective('RET-07', 'balanced').graphProjection, false)
  assert.equal(effective('RET-07', 'balanced').graphSearch, false)
  // INJ
  assert.deepEqual(effective('INJ-01', 'balanced'), { enabled: true, trigger: ['session-start', 'turn', 'step', 'compaction', 'explicit'] })
  assert.match(methodById('INJ-01').note, /动作前可选/)
  assert.deepEqual(effective('INJ-02', 'balanced'), { systemPrompt: 'map', preStep: 'snippet', message: null, toolResult: true })
  assert.deepEqual(effective('INJ-03', 'balanced'), { enabled: true, freezeAt: 'session-start' })
  assert.equal(effective('INJ-04', 'balanced'), true)
  assert.equal(effective('INJ-05', 'balanced'), 'map+summary+snippet')
  assert.deepEqual(effective('INJ-06', 'balanced'), { maxTokensPerTurn: 800, maxEntries: 6, dedupe: true, repeatWindow: null, priority: 'source', overflow: 'truncate' })
  assert.equal(effective('INJ-10', 'balanced'), 'available')
  // WRT：同基线。
  assert.deepEqual(effective('WRT-01', 'balanced'), { explicit: 'direct', auto: 'candidate', risky: 'ask' })
  assert.equal(effective('WRT-05', 'balanced').external, false)
  assert.deepEqual(effective('WRT-07', 'balanced'), { redact: true, encrypt: false, privateEgress: false })
  // LIF：LIF-01/02 开（约 30 天/0.5 候选）；LIF-03 开；LIF-04/05/06/08 开；LIF-07 开；LIF-09 关。
  assert.deepEqual(effective('LIF-01', 'balanced'), { enabled: true, halfLifeDays: 30, floor: 0.5 })
  assert.deepEqual(effective('LIF-02', 'balanced'), { enabled: true, staleAfterDays: 30, asOf: false })
  assert.equal(effective('LIF-03', 'balanced').importance, true)
  assert.equal(effective('LIF-04', 'balanced'), true)
  assert.equal(effective('LIF-05', 'balanced'), true)
  assert.equal(effective('LIF-06', 'balanced'), true)
  assert.equal(effective('LIF-08', 'balanced'), true)
  assert.deepEqual(effective('LIF-07', 'balanced'), { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true })
  assert.equal(effective('LIF-09', 'balanced'), false)
  // PRJ/DEC/OBS/IMP/CTL 无 delta，继承基线。
  assert.equal(effective('PRJ-03', 'balanced'), true)
  assert.equal(effective('DEC-06', 'balanced'), true)
  assert.equal(effective('IMP-04', 'balanced'), true)
  assert.equal(effective('CTL-08', 'balanced'), true)
})

test('13 §5.3 OKF 按需：delta 与实际继承', () => {
  assert.deepEqual(deltaMethods('okf').map((m) => m.id), EXPECTED_DELTAS.okf)
  assert.deepEqual([...new Set(deltaMethods('okf').map((m) => m.domain))], ['CAP', 'STO', 'RET', 'INJ', 'LIF'])
  // CAP
  assert.deepEqual(effective('CAP-02', 'okf'), { enabled: true, trigger: ['turn-end', 'decision', 'event'] })
  assert.equal(isOn(effective('CAP-03', 'okf')), false)
  assert.equal(isOn(effective('CAP-04', 'okf')), false)
  // STO：OKF 形态；作用域增 global；快照开；索引/refs/notes 随 OKF 形态；其余同基线。
  assert.equal(effective('STO-01', 'okf'), 'okf')
  assert.deepEqual(effective('STO-02', 'okf'), ['session', 'project', 'user', 'global'])
  assert.deepEqual(effective('STO-03', 'okf'), { snapshots: ['session', 'turn'], rawLog: false })
  assert.equal(effective('STO-04', 'okf'), true)
  // STO-04 是 M：§5.3 的 refs/notes 投影按 STO-01=okf 形态，不单独编码为 delta；note 需说明。
  assert.equal(Object.prototype.hasOwnProperty.call(methodById('STO-04').presets, 'okf'), false)
  assert.match(methodById('STO-04').note, /refs\/notes/)
  assert.equal(effective('STO-06', 'okf'), true)
  assert.deepEqual(effective('STO-08', 'okf'), { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' })
  // RET：时效开；语义关（可选本地）；图/refs/related 开（投影+检索开）；因果关。
  assert.equal(effective('RET-03', 'okf').enabled, false)
  assert.deepEqual(effective('RET-04', 'okf'), { evidenceGate: true, importance: true, decay: true })
  assert.equal(isOn(effective('RET-05', 'okf')), true)
  assert.deepEqual(effective('RET-07', 'okf'), { structured: true, refs: true, graphTools: true, graphProjection: true, graphSearch: true, causal: false })
  // INJ
  assert.deepEqual(effective('INJ-01', 'okf'), { enabled: true, trigger: ['session-start', 'compaction', 'explicit'] })
  assert.equal(effective('INJ-01', 'okf').trigger.includes('message-hit'), false)
  assert.deepEqual(effective('INJ-02', 'okf'), { systemPrompt: 'map', preStep: null, message: null, toolResult: true })
  assert.deepEqual(effective('INJ-03', 'okf'), { enabled: true, freezeAt: 'turn' })
  assert.equal(effective('INJ-04', 'okf'), true)
  assert.equal(effective('INJ-05', 'okf'), 'map+summary')
  assert.deepEqual(effective('INJ-06', 'okf'), { maxTokensPerTurn: 600, maxEntries: 4, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'truncate' })
  assert.equal(effective('INJ-10', 'okf'), 'available')
  // WRT：同基线。
  assert.deepEqual(effective('WRT-01', 'okf'), { explicit: 'direct', auto: 'candidate', risky: 'ask' })
  assert.equal(effective('WRT-05', 'okf').external, false)
  assert.deepEqual(effective('WRT-07', 'okf'), { redact: true, encrypt: false, privateEgress: false })
  // LIF：LIF-01/02 开；LIF-04/05/06/08 开；LIF-07 开；LIF-09 关（“可选开”非默认）。
  assert.equal(effective('LIF-01', 'okf').enabled, true)
  assert.equal(effective('LIF-02', 'okf').enabled, true)
  assert.equal(effective('LIF-07', 'okf').enabled, true)
  assert.equal(effective('LIF-09', 'okf'), false)
  // DEC：DEC-01/04/05/06/07 同基线开；DEC-02/03 关（可选，非默认）。
  assert.equal(effective('DEC-01', 'okf'), true)
  assert.equal(effective('DEC-04', 'okf'), true)
  assert.equal(effective('DEC-05', 'okf'), true)
  assert.equal(effective('DEC-06', 'okf'), true)
  assert.equal(effective('DEC-02', 'okf').enabled, false)
  assert.equal(effective('DEC-03', 'okf').enabled, false)
  // PRJ/OBS/IMP/CTL 无 delta，继承基线。
  assert.equal(effective('PRJ-01', 'okf'), true)
  assert.equal(effective('OBS-05', 'okf'), true)
  assert.equal(effective('IMP-07', 'okf').origin, true)
  assert.equal(effective('CTL-01', 'okf').core, true)
})

test('13 §5.4 全量高召回：delta 与实际继承', () => {
  assert.deepEqual(deltaMethods('full').map((m) => m.id), EXPECTED_DELTAS.full)
  assert.deepEqual([...new Set(deltaMethods('full').map((m) => m.domain))], ['CAP', 'RET', 'INJ', 'LIF'])
  // CAP
  assert.deepEqual(effective('CAP-02', 'full'), { enabled: true, trigger: ['turn-end'] })
  assert.equal(isOn(effective('CAP-03', 'full')), false)
  assert.equal(isOn(effective('CAP-04', 'full')), false)
  // STO：同基线（单 MD/小库；快照开；其余同基线）。
  assert.equal(effective('STO-01', 'full'), 'single-md')
  assert.deepEqual(effective('STO-02', 'full'), ['session', 'project', 'user'])
  assert.deepEqual(effective('STO-03', 'full'), { snapshots: ['session', 'turn'], rawLog: false })
  assert.equal(effective('STO-06', 'full'), true)
  assert.deepEqual(effective('STO-08', 'full'), { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' })
  // RET：弱化证据门/时效；预算放大并保留超限回退；语义关；RET-05 开；图默认关。
  assert.equal(effective('RET-03', 'full').enabled, false)
  assert.deepEqual(effective('RET-04', 'full'), { evidenceGate: false, importance: true, decay: false })
  assert.equal(isOn(effective('RET-05', 'full')), true)
  assert.deepEqual(effective('RET-06', 'full'), { scope: 'local', budget: 'enlarged', fallback: 'summary-or-map', cache: 'lru' })
  assert.equal(effective('RET-07', 'full').graphProjection, false)
  // INJ
  assert.deepEqual(effective('INJ-01', 'full'), { enabled: true, trigger: ['session-start', 'turn', 'compaction', 'explicit'] })
  assert.deepEqual(effective('INJ-02', 'full'), { systemPrompt: 'full-or-near-full', preStep: null, message: 'full-or-near-full', toolResult: true })
  assert.deepEqual(effective('INJ-03', 'full'), { enabled: true, freezeAt: 'session-start' })
  assert.equal(effective('INJ-04', 'full'), true)
  assert.equal(effective('INJ-05', 'full'), 'full-or-near-full')
  assert.deepEqual(effective('INJ-06', 'full'), { maxTokensPerTurn: 2000, maxEntries: 12, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'summary-or-map' })
  assert.equal(effective('INJ-10', 'full'), 'available')
  // WRT：同基线。
  assert.deepEqual(effective('WRT-01', 'full'), { explicit: 'direct', auto: 'candidate', risky: 'ask' })
  assert.equal(effective('WRT-05', 'full').external, false)
  assert.deepEqual(effective('WRT-07', 'full'), { redact: true, encrypt: false, privateEgress: false })
  assert.equal(effective('WRT-08', 'full').writeFailure, 'closed')
  // LIF：LIF-01/02 关（保留优先）；LIF-04/05/06/08 开；LIF-07 开；LIF-09 关。
  assert.equal(effective('LIF-01', 'full').enabled, false)
  assert.equal(effective('LIF-02', 'full').enabled, false)
  assert.equal(effective('LIF-04', 'full'), true)
  assert.equal(effective('LIF-05', 'full'), true)
  assert.equal(effective('LIF-06', 'full'), true)
  assert.equal(effective('LIF-08', 'full'), true)
  assert.equal(effective('LIF-07', 'full').enabled, true)
  assert.equal(effective('LIF-09', 'full'), false)
  // PRJ/DEC/OBS/IMP/CTL 无 delta；不默认开因果/同步。
  assert.equal(effective('PRJ-01', 'full'), true)
  assert.equal(effective('DEC-02', 'full').enabled, false)
  assert.equal(effective('DEC-03', 'full').enabled, false)
  assert.equal(effective('IMP-06', 'full').enabled, false)
  assert.equal(effective('WRT-05', 'full').external, false)
  assert.equal(effective('CTL-11', 'full'), false)
})

test('所有预设共同底线：KNW/WRT-06 无 delta；第三方/增强关；因果/同步/自更新/技能演化关', () => {
  for (const p of PRESET_IDS) {
    // I 恒开，不随预设。
    for (const id of I_IDS) {
      assert.equal(methodById(id).type, 'I', id)
      assert.equal(methodById(id).baseline, null, id)
      assert.deepEqual(methodById(id).presets, {}, id)
      assert.equal(Object.prototype.hasOwnProperty.call(methodById(id).presets, p), false, `${id}@${p}`)
    }
    // 全预设共同默认关（13 §5 末注）。
    assert.equal(isOn(effective('LIF-09', p)), false, `LIF-09@${p}`)
    assert.equal(isOn(effective('CTL-11', p)), false, `CTL-11@${p}`)
    assert.equal(effective('WRT-05', p).external, false, `WRT-05@${p}`)
    assert.equal(effective('IMP-06', p).enabled, false, `IMP-06@${p}`)
    assert.equal(effective('DEC-02', p).enabled, false, `DEC-02@${p}`)
    assert.equal(effective('DEC-03', p).enabled, false, `DEC-03@${p}`)
    assert.equal(effective('STO-08', p).thirdParty, false, `STO-08@${p}`)
    assert.equal(effective('STO-08', p).enhanced, false, `STO-08@${p}`)
    // 写策略/脱敏/快照/备份/工具面不因预设被打开到高风险。
    assert.deepEqual(effective('WRT-01', p), { explicit: 'direct', auto: 'candidate', risky: 'ask' }, `WRT-01@${p}`)
    assert.deepEqual(effective('WRT-07', p), { redact: true, encrypt: false, privateEgress: false }, `WRT-07@${p}`)
    assert.deepEqual(effective('STO-03', p), { snapshots: ['session', 'turn'], rawLog: false }, `STO-03@${p}`)
    assert.equal(effective('STO-06', p), true, `STO-06@${p}`)
    assert.deepEqual(effective('CTL-01', p), { core: true, review: true, admin: false, causal: false }, `CTL-01@${p}`)
    // 自动捕获/自动注入/压缩后重注入/后台队列只在 4 个非 manual 预设都开（manual 基线关）。
    if (DELTA_PRESETS.includes(p)) {
      assert.equal(isOn(effective('CAP-02', p)), true, `CAP-02@${p}`)
      assert.equal(isOn(effective('INJ-01', p)), true, `INJ-01@${p}`)
      assert.equal(isOn(effective('INJ-04', p)), true, `INJ-04@${p}`)
      assert.equal(effective('LIF-07', p).enabled, true, `LIF-07@${p}`)
      assert.equal(effective('LIF-07', p).autoCleanup, false, `LIF-07.autoCleanup@${p}`)
    }
    // 捕获/后台整理与存量索引不开。
    assert.equal(isOn(effective('CAP-03', p)), false, `CAP-03@${p}`)
    assert.equal(isOn(effective('CAP-04', p)), false, `CAP-04@${p}`)
    // 语义默认关；PRJ/DEC/OBS/IMP/CTL 的开关项保持基线。
    assert.equal(effective('RET-03', p).enabled, false, `RET-03@${p}`)
    assert.equal(effective('PRJ-01', p), true, `PRJ-01@${p}`)
    assert.equal(effective('PRJ-04', p), true, `PRJ-04@${p}`)
    assert.equal(effective('DEC-06', p), true, `DEC-06@${p}`)
    assert.equal(effective('OBS-01', p), true, `OBS-01@${p}`)
    assert.equal(effective('IMP-01', p), true, `IMP-01@${p}`)
    assert.equal(effective('CTL-06', p), true, `CTL-06@${p}`)
    // KNW 不在任何预设 delta 中。
    assert.equal(listMethods({ preset: p, domain: 'KNW' }).length, 0, `KNW@${p}`)
  }
})

test('工具组：core/review/admin/causal；configKey 映射；core 5 工具 + 槽位 3 动作；admin/causal 默认封印且 notImplemented', () => {
  assert.deepEqual(MEMORY_TOOL_GROUPS.map((g) => g.id), ['core', 'review', 'admin', 'causal'])
  assert.equal(new Set(MEMORY_TOOL_GROUPS.map((g) => g.id)).size, 4)
  const allowedKeys = ['id', 'configKey', 'name', 'tools', 'slotActions', 'defaultEnabled', 'sealed', 'notImplemented', 'note']
  for (const g of MEMORY_TOOL_GROUPS) {
    assert.ok(Object.keys(g).every((k) => allowedKeys.includes(k)), `${g.id} 有未预期字段`)
    assert.equal(typeof g.name, 'string')
    assert.ok(g.name.trim().length > 0, g.id)
    assert.ok(Array.isArray(g.tools) && g.tools.length > 0, `${g.id}.tools`)
    assert.ok(g.tools.every((t) => typeof t === 'string' && t.startsWith('memory_')), `${g.id} 的 tools 应为 memory_*`)
    assert.equal(typeof g.defaultEnabled, 'boolean', `${g.id}.defaultEnabled`)
    assert.equal(typeof g.sealed, 'boolean', `${g.id}.sealed`)
    assert.equal(typeof g.note, 'string')
    assert.ok(g.note.trim().length > 0, g.id)
  }
  // configKey 映射（13 §7 toolGroups + 引擎约定）。
  assert.deepEqual(
    Object.fromEntries(MEMORY_TOOL_GROUPS.map((g) => [g.id, g.configKey])),
    { core: 'core', review: 'memory_review', admin: 'memory_admin', causal: 'memory_causal' },
  )
  // 默认面：core（5 核心工具 + 槽位 3 动作）+ review 开；admin/causal 封印。
  const core = toolGroupById('core')
  assert.deepEqual(core.tools, ['memory_search', 'memory_read', 'memory_write', 'memory_forget', 'memory_status'])
  assert.deepEqual(core.slotActions, ['memory_slot_write', 'memory_slot_read', 'memory_slot_close'])
  assert.equal(core.defaultEnabled, true)
  assert.equal(core.sealed, false)
  assert.equal(core.notImplemented, undefined, 'core 不标 notImplemented（实现状态由引擎给）')
  const review = toolGroupById('review')
  assert.deepEqual(review.tools, ['memory_review'])
  assert.equal(review.defaultEnabled, true)
  assert.equal(review.sealed, false)
  assert.equal(review.notImplemented, undefined, 'review 不标 notImplemented（实现状态由引擎给）')
  for (const id of ['admin', 'causal']) {
    const g = toolGroupById(id)
    assert.equal(g.defaultEnabled, false, `${id} 默认封印`)
    assert.equal(g.sealed, true, `${id} sealed`)
    assert.equal(g.notImplemented, true, `${id} notImplemented=true 供引擎读取`)
    assert.match(g.note, /notImplemented=true/)
  }
  assert.deepEqual(toolGroupById('admin').tools, ['memory_admin'])
  assert.deepEqual(toolGroupById('causal').tools, ['memory_causal'])
  assert.equal(toolGroupById('nope'), undefined)
  // 工具名全局唯一；cobweb_* 另计，不属本组。
  const toolNames = MEMORY_TOOL_GROUPS.flatMap((g) => g.tools)
  assert.equal(new Set(toolNames).size, toolNames.length)
  assert.ok(toolNames.every((t) => !t.startsWith('cobweb_')))
  assert.equal(toolNames.length, 8, 'memory_* 工具共 8 个（5 核心 + review + admin + causal）')
  // 与 CTL-01 基线对齐。
  const ctl01 = methodById('CTL-01').baseline
  for (const g of MEMORY_TOOL_GROUPS) {
    assert.equal(ctl01[g.id], g.defaultEnabled, `CTL-01.${g.id} 应与工具组 defaultEnabled 一致`)
  }
})

test('辅助函数：methodById / listMethods / presetById / domainById / toolGroupById / isOn', () => {
  assert.equal(methodById('CAP-02'), MEMORY_METHODS.find((m) => m.id === 'CAP-02'))
  assert.equal(methodById('NOPE-99'), undefined)
  assert.equal(methodById(undefined), undefined)

  const all = listMethods()
  assert.equal(all.length, 91)
  assert.notEqual(all, MEMORY_METHODS, 'listMethods 应返回新数组')
  all.pop()
  assert.equal(MEMORY_METHODS.length, 91, '修改返回数组不应影响注册表')
  assert.equal(listMethods('INJ').length, 10)
  assert.equal(listMethods({ domain: 'INJ', type: 'M' }).length, 4)
  assert.equal(listMethods({ type: 'O' }).length, 41)
  assert.equal(listMethods({ type: 'M' }).length, 39)
  assert.deepEqual(listMethods({ type: ['X', 'I'] }).map((m) => m.id), IX_REGISTRY_ORDER)
  assert.equal(listMethods({ configurable: true }).length, 80)
  assert.equal(listMethods({ configurable: false }).length, 11)
  assert.equal(listMethods({ preset: 'okf' }).length, 14)
  assert.equal(listMethods({ preset: 'manual' }).length, 0)
  assert.equal(listMethods({ preset: 'nope' }).length, 0)
  assert.equal(listMethods({ domain: 'nope' }).length, 0)
  assert.equal(listMethods({ domain: 'KNW' }).length, 6)
  assert.equal(listMethods({ domain: 'WRT', type: 'I' }).length, 1)
  assert.equal(listMethods({ domain: 'CTL', type: 'X' }).length, 4)
  assert.equal(listMethods({ domain: 'CAP', preset: 'compat' }).length, 1)
  assert.equal(listMethods({ domain: 'CAP', preset: 'full' }).length, 1)
  assert.equal(listMethods({ domain: 'STO', preset: 'compat' }).length, 0)
  assert.equal(listMethods(null).length, 91)

  assert.equal(presetById('okf').name, 'OKF 按需')
  assert.equal(presetById('balanced').recommended, true)
  assert.equal(presetById('nope'), undefined)
  assert.equal(domainById('KNW').unit, 'CORE-10')
  assert.equal(domainById('nope'), undefined)
  assert.equal(toolGroupById('admin').notImplemented, true)
  assert.equal(toolGroupById('nope'), undefined)
})

test('候选值标注：INJ-06/LIF-01/LIF-02/WRT-03 的 note 与 balanced/okf 摘要标“候选”；不出现编造的效果数字', () => {
  for (const id of ['INJ-06', 'LIF-01', 'LIF-02', 'WRT-03']) {
    assert.match(methodById(id).note, /候选/, `${id}.note 应标明候选值`)
  }
  // 候选数字都在 note 里说明来源/待定；不声称实测。
  assert.match(methodById('INJ-06').note, /800 来自 fish maxChars/)
  assert.match(methodById('INJ-06').note, /非 token/)
  assert.match(methodById('INJ-06').note, /候选档位/)
  assert.match(methodById('LIF-01').note, /30 天为候选/)
  assert.match(methodById('LIF-01').note, /0\.5 为候选/)
  assert.match(methodById('LIF-02').note, /30 候选/)
  assert.match(methodById('WRT-03').note, /fish 观察候选/)
  assert.match(presetById('balanced').summary, /候选/)
  assert.match(presetById('okf').summary, /候选/)
  // 不编造效果/命中率数字。
  const blob = JSON.stringify({ MEMORY_DOMAINS, MEMORY_PRESETS, MEMORY_METHODS, MEMORY_TOOL_GROUPS })
  assert.doesNotMatch(blob, /命中率|效果提升|实测证明|已实测|提升\s*\d+%/)
})

test('本目录不判定“已实现”、不设验收/签字、不记录用户消息/原话', () => {
  const blob = JSON.stringify({ MEMORY_DOMAINS, MEMORY_PRESETS, MEMORY_METHODS, MEMORY_TOOL_GROUPS })
  assert.doesNotMatch(blob, /已实现|已落地|已验收|已签字|通过验收|用户说|用户原话|聊天记录/)
  // 不出现记录用户消息/验收/实现状态的字段（notImplemented 是唯一允许的实现状态提示，且只在工具组）。
  assert.doesNotMatch(blob, /"(userMessage|userMessages|rawMessages|transcript|chatLog|messages|acceptance|signoff|signedBy|verified|implemented)"\s*:/)
  for (const m of MEMORY_METHODS) {
    assert.equal(Object.prototype.hasOwnProperty.call(m, 'notImplemented'), false, m.id)
    assert.equal(Object.prototype.hasOwnProperty.call(m, 'implemented'), false, m.id)
    assert.equal(Object.prototype.hasOwnProperty.call(m, 'verified'), false, m.id)
  }
  for (const p of MEMORY_PRESETS) {
    assert.equal(Object.prototype.hasOwnProperty.call(p, 'implemented'), false, p.id)
    assert.equal(Object.prototype.hasOwnProperty.call(p, 'verified'), false, p.id)
  }
  // 只有 admin/causal 两个工具组带 notImplemented:true。
  const notImpl = MEMORY_TOOL_GROUPS.filter((g) => g.notImplemented === true).map((g) => g.id)
  assert.deepEqual(notImpl, ['admin', 'causal'])
})

test('纯数据：可 JSON 往返 / structuredClone；无函数、无循环引用', () => {
  const data = { MEMORY_DOMAINS, MEMORY_PRESETS, MEMORY_METHODS, MEMORY_TOOL_GROUPS }
  function walk(value, where) {
    if (value === null) return
    const t = typeof value
    if (t === 'string' || t === 'number' || t === 'boolean') return
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${where}[${i}]`))
      return
    }
    if (t === 'object') {
      for (const [k, v] of Object.entries(value)) {
        assert.notEqual(typeof v, 'function', `${where}.${k} 应为纯数据（不应有函数）`)
        walk(v, `${where}.${k}`)
      }
      return
    }
    assert.fail(`${where} 含不支持的值类型 ${t}（catalog 应为纯数据）`)
  }
  walk(data, 'catalog')
  const roundTrip = JSON.parse(JSON.stringify(data))
  assert.deepEqual(roundTrip, data)
  assert.deepEqual(structuredClone(data), data)
})
