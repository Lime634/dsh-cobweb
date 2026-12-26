import test from 'node:test'
import assert from 'node:assert/strict'
import { parseYaml } from '../src/yaml.js'

test('标量、引号、行内映射', () => {
  const out = parseYaml(`
type: Preference
title: "Python 依赖用 uv 管理"
description: 用 uv，不用 poetry。
status: stable
generated: { by: human:lime, at: 2026-12-05T10:12:00Z }
okf_version: "0.3"
license: CC-BY-4.0
`)
  assert.equal(out.type, 'Preference')
  assert.equal(out.title, 'Python 依赖用 uv 管理')
  assert.equal(out.generated.by, 'human:lime')
  assert.equal(out.generated.at, '2026-12-05T10:12:00Z')
  assert.equal(out.okf_version, '0.3')
})

test('block 序列 + 每项是映射', () => {
  const out = parseYaml(`
type: Procedure
sources:
  - id: s1
    resource: https://example.com/spec
    title: 规范
  - id: s2
    resource: docs/a.md
`)
  assert.equal(out.sources.length, 2)
  assert.equal(out.sources[0].resource, 'https://example.com/spec')
  assert.equal(out.sources[1].id, 's2')
})

test('行内序列里放映射', () => {
  const out = parseYaml(`
verified: [{ by: human:lime, at: 2026-12-07T18:00:00Z }]
`)
  assert.equal(out.verified.length, 1)
  assert.equal(out.verified[0].by, 'human:lime')
})

test('注释被剥掉，URL 里的 # 保留', () => {
  const out = parseYaml(`
title: 甲  # 这是注释
resource: https://example.com/a#frag
`)
  assert.equal(out.title, '甲')
  assert.equal(out.resource, 'https://example.com/a#frag')
})

test('不认识的写法要抛错，不能猜', () => {
  assert.throws(() => parseYaml('title: 甲\n  缩进不对: 乙'), /多余的缩进或内容/)
})

test('空输入返回空映射', () => {
  assert.deepEqual(parseYaml(''), {})
})

// ── P4 §5：转义、引号、flow 内引号/冒号、注释扫描、往返 ─────────────────

import { serializeFrontmatter, serializeConcept } from '../src/bundle.js'
import { splitDocument } from '../src/text.js'

const fm = (text) => splitDocument(text).frontmatter

test('反斜杠与双引号往返：写入后读回原值（旧写法会把 \\ 和 " 写坏）', () => {
  const cases = [
    'a: b\\',
    'x: y="z"',
    'C:\\Users\\lime\\x',
    '引号 " 与反斜杠 \\ 混在一起',
    '尾巴反斜杠\\',
    '只有"引号"',
    'a\\"b',
  ]
  for (const value of cases) {
    const meta = { type: 'Fact', title: value, description: '往返', 'odd key': value }
    const text = serializeFrontmatter(meta)
    const back = parseYaml(fm(text))
    assert.equal(back.title, value, `title 往返失败：${JSON.stringify(value)} ↔ ${JSON.stringify(back.title)}`)
    assert.equal(back.description, '往返')
    assert.equal(back['odd key'], value, `带引号/空格的键也要能往返：${JSON.stringify(back)}`)
  }
})

test('行内序列/映射里的引号、逗号、冒号、反斜杠不吞项', () => {
  const meta = {
    tags: ['a"b', 'c,d', 'e\\f', 'x: y'],
    sources: [
      { id: 's1', resource: 'https://example.com/a#frag', title: 'x: y="z" 与 \\ 反斜杠' },
      { id: 's2', resource: 'docs/a.md', title: '它叫 "Mind" 的论文' },
    ],
    generated: { by: 'human:lime', at: '2026-12-05T10:12:00Z' },
  }
  const text = serializeFrontmatter(meta)
  const back = parseYaml(fm(text))
  assert.deepEqual(back.tags, ['a"b', 'c,d', 'e\\f', 'x: y'])
  assert.equal(back.sources.length, 2)
  assert.equal(back.sources[0].title, 'x: y="z" 与 \\ 反斜杠')
  assert.equal(back.sources[1].title, '它叫 "Mind" 的论文')
  assert.equal(back.sources[0].resource, 'https://example.com/a#frag')
})

test('手写引号/注释：撇号不开引号；引号里的 # 不剥；URL 的 # 保留', () => {
  const out = parseYaml(`
title: it's a # b
description: "值 # 不是注释"  # 这才是注释
resource: https://example.com/a#frag
quote: '它''s 单引号里的 # 也不是注释'
`)
  assert.equal(out.title, "it's a")
  assert.equal(out.description, '值 # 不是注释')
  assert.equal(out.resource, 'https://example.com/a#frag')
  assert.equal(out.quote, "它's 单引号里的 # 也不是注释")
})

test('转义后的引号不结束引号：\\" 与 \\\\" 按奇偶判断', () => {
  const out = parseYaml('title: "a \\"b\\" c"  # 尾注释\nnext: "x \\\\"  # 两个反斜杠后引号才闭合\n')
  assert.equal(out.title, 'a "b" c')
  assert.equal(out.next, 'x \\')
})

test('未知转义 fail closed：抛 YamlError，不猜', () => {
  assert.throws(() => parseYaml('title: "a \\n b"'), /未知转义/)
  assert.throws(() => parseYaml('title: "a \\t b"'), /未知转义/)
  assert.throws(() => parseYaml('title: "悬空转义\\"'), /悬空转义|未闭合/)
  assert.throws(() => parseYaml('title: [ "a\\q" ]'), /未知转义/)
})

test('旧库样本：CAMEL 6 反斜杠 + 引号读成 3 个反斜杠 + 字面引号；带 \\" 的 description/checks 读回引号', () => {
  const camel = parseYaml(
    'sources: [ { id: s1, resource: https://arxiv.org/abs/2303.17760, title: "CAMEL: Communicative Agents for \\\\\\\\\\\\"Mind\\\\\\\\\\\\\\" Exploration of Large Language Model Socie" } ]\n',
  )
  assert.equal(camel.sources.length, 1)
  assert.equal(camel.sources[0].resource, 'https://arxiv.org/abs/2303.17760')
  assert.equal(camel.sources[0].title, 'CAMEL: Communicative Agents for \\\\\\"Mind\\\\\\" Exploration of Large Language Model Socie')

  const desc = parseYaml('description: "面板把 \\"当前视图\\" 当成一个布尔"\n')
  assert.equal(desc.description, '面板把 "当前视图" 当成一个布尔')

  const checks = parseYaml('checks: [ { claim: x, criterion: "n >= 1", how: "人工复核 \\"0.84\\"" } ]\n')
  assert.equal(checks.checks[0].how, '人工复核 "0.84"')
})

test('serializeConcept 往返：正文不被 YAML 修复影响', () => {
  const meta = { type: 'Fact', title: '带"引号"和\\反斜杠', description: '说明', status: 'draft', generated: { by: 'dsh-cobweb/0.2.1', at: '2026-12-19T09:00:00.000Z' } }
  const text = serializeConcept(meta, '正文 "x" 与 \\ 保留。\n')
  const back = parseYaml(fm(text))
  assert.equal(back.title, meta.title)
  assert.equal(back.generated.by, 'dsh-cobweb/0.2.1')
  assert.match(text, /正文 "x" 与 \\ 保留。/)
})

test('URL 不能绕过 flow 上下文检查：含逗号/#/方括号/花括号/括号/空白的 URL 一律加引号且往返可读', () => {
  const urls = [
    'https://example.com/a,b',
    'https://example.com/a#frag',
    'https://example.com/a# frag',
    'https://example.com/a b',
    'https://example.com/a[1]',
    'https://example.com/a{b}',
    'https://en.wikipedia.org/wiki/Foo_(bar)',
    'https://example.com/a(b',
    'https://example.com/a?x=1,2#y',
  ]
  for (const url of urls) {
    const meta = { type: 'Fact', title: 'URL 往返', description: 'URL 往返', tags: [url], sources: [{ id: 's1', resource: url, title: 'src' }] }
    const text = serializeFrontmatter(meta)
    assert.match(text, /"/, `危险 URL 必须加引号：${url}`)
    const back = parseYaml(fm(text))
    assert.deepEqual(back.tags, [url], `tags 往返失败：${url}`)
    assert.equal(back.sources[0].resource, url, `resource 往返失败：${url}`)
  }
  // 块映射里也要加引号（不能因为含冒号又像 URL 就跳过 flow 字符检查）。
  const block = serializeFrontmatter({ resource: 'https://example.com/a,b#c' })
  assert.match(block, /resource: "https:\/\/example\.com\/a,b#c"/)
  assert.equal(parseYaml(fm(block)).resource, 'https://example.com/a,b#c')
  // 普通 URL 仍不加引号（保持可读）。
  const plain = serializeFrontmatter({ resource: 'https://example.com/spec' })
  assert.match(plain, /resource: https:\/\/example\.com\/spec\n/)
  assert.equal(parseYaml(fm(plain)).resource, 'https://example.com/spec')
})
