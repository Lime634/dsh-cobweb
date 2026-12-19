// 语义层的排序变体实验：更大模型在这台设备上跑不动，所以先榨干"有模型之后怎么排"。
//
// 量的是三种组合方式，而不是换模型：
// - 线性混合（现役，α=0.9）
// - RRF（倒数名次融合，k=60）：不依赖两边分数尺度，通常比线性加权稳
// - 语义伪相关反馈（dense-PRF）：用语义前几名的标题词把查询改写一遍再检索
//
// 用法（需要装可选依赖，见 exp-dense.mjs 文件头）：
//   NODE_USE_ENV_PROXY=1 node evals/exp-rerank.mjs

import path from 'node:path'
import { collectDocs, buildIndex, search } from '../src/search.js'
import { loadEmbedder, ensureVectors, DEFAULT_MODEL, docText } from '../src/semantic.js'
import { loadCases, metrics } from '../src/retrieval-eval.js'
import { tokens } from '../src/text.js'

const LIB = process.env.DSH_OKF_LIB || path.join(process.env.HOME || '/home', 'okf-lib')
const docs = collectDocs(LIB)
const index = buildIndex(docs)
const cases = loadCases()
const have = new Set(docs.map((d) => d.key))

const embedder = await loadEmbedder({ model: DEFAULT_MODEL, cacheDir: path.join(LIB, 'packs', '.scribe', 'models') })
if (!embedder) {
  console.log('可选依赖没装上：先按 exp-dense.mjs 文件头装 @huggingface/transformers')
  process.exit(1)
}
const { vectors } = await ensureVectors(LIB, docs, embedder)
const keys = vectors.map((v) => v.key)
const byKey = new Map(vectors.map((v) => [v.key, v.vec]))

const cos = (a, b) => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}
const order = (scored) => [...scored.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)

// 每题把词面名次和语义名次先算一遍，后面所有变体都复用
const prep = []
for (const c of cases) {
  if (!have.has(c.target)) {
    prep.push({ ...c, feasible: false })
    continue
  }
  const lex = search(index, c.q, { all: true }).hits.map((h) => ({ key: h.doc.key, score: h.score }))
  const [qv] = await embedder.embed([c.q])
  const dense = new Map(docs.map((d) => [d.key, cos(qv, byKey.get(d.key))]))
  prep.push({ ...c, feasible: true, lex, dense })
}

const rankOf = (list, target) => {
  const i = list.indexOf(target)
  return i < 0 ? null : i + 1
}

function linear(q, alpha) {
  const maxLex = Math.max(0, ...q.lex.map((x) => x.score)) || 1
  const maxDense = Math.max(0, ...q.dense.values()) || 1
  const m = new Map()
  for (const x of q.lex) m.set(x.key, (1 - alpha) * (x.score / maxLex))
  for (const [k, v] of q.dense) m.set(k, (m.get(k) ?? 0) + alpha * Math.max(0, v / maxDense))
  return order(m)
}

function rrf(q, k = 60, wDense = 0.7) {
  const lex = q.lex.map((x) => x.key)
  const dense = order(q.dense)
  const m = new Map()
  const bump = (arr, w) => arr.forEach((key, i) => m.set(key, (m.get(key) ?? 0) + w / (k + i + 1)))
  bump(lex, 1 - wDense)
  bump(dense, wDense)
  return order(m)
}

// 语义伪相关反馈：拿语义前 K 篇的标题 + 描述前 60 字，拼进查询再检一次
async function densePrf(q, { k = 3, w = 0.5 } = {}) {
  const top = order(q.dense).slice(0, k).map((key) => docs.find((d) => d.key === key))
  const extra = new Set()
  for (const d of top) for (const t of tokens(`${d.title} ${d.desc.slice(0, 60)}`.toLowerCase())) extra.add(t)
  const [qv] = await embedder.embed([`${q.q} ${[...extra].join(' ')}`])
  const dense2 = new Map(docs.map((d) => [d.key, cos(qv, byKey.get(d.key))]))
  const merged = { ...q, dense: dense2 }
  // 改写后的查询同时喂词面：两边都往"库里怎么说"靠
  const lex2 = search(index, `${q.q} ${[...extra].join(' ')}`, { all: true }).hits.map((h) => ({ key: h.doc.key, score: h.score }))
  return linear({ ...merged, lex: lex2 }, 0.9)
}

const pct = (a, b) => `${a}/${b} ${((a / Math.max(b, 1)) * 100).toFixed(1)}%`
const table = []
const rowsOf = (rankFn) =>
  prep.map((q) => (q.feasible ? { ...q, rank: rankOf(rankFn(q), q.target) } : { ...q, rank: null }))

function report(name, rankFn) {
  const rows = rowsOf(rankFn)
  const g = (fn) => metrics(rows.filter(fn))
  const j = g((r) => r.phrasing === 'jargon')
  const p = g((r) => r.phrasing === 'plain')
  const pt = g((r) => r.phrasing === 'plain' && !r.holdout)
  const ph = g((r) => r.phrasing === 'plain' && r.holdout)
  table.push(
    `| ${name} | ${pct(j.top1, j.n)} | ${pct(p.top1, p.n)} | ${pct(pt.top1, pt.n)} | ${pct(ph.top1, ph.n)} | ${pct(ph.top5, ph.n)} | ${ph.mrr.toFixed(3)} |`
  )
}

const head = ['变体', 'jargon Top1', 'plain Top1', 'plain(调参) Top1', 'plain(留出) Top1', '留出 Top5', '留出 MRR']
console.log(`库 ${LIB}：${docs.length} 条；有效 ${prep.filter((q) => q.feasible).length}/${prep.length} 题；模型 ${embedder.model}\n`)
console.log('| ' + head.join(' | ') + ' |')
console.log('|' + head.map(() => '---').join('|') + '|')

report('词面（α=0）', (q) => linear(q, 0))
report('线性 α=.9（现役）', (q) => linear(q, 0.9))
report('线性 α=1（纯语义）', (q) => linear(q, 1))
for (const k of [10, 30, 60, 100]) report(`RRF k=${k}（语义权重 .7）`, (q) => rrf(q, k, 0.7))
for (const w of [0.5, 0.9]) report(`RRF k=60（语义权重 ${w}）`, (q) => rrf(q, 60, w))
for (const [k, w] of [[2, 0.4], [3, 0.5], [5, 0.6]]) {
  const cache = new Map()
  const fn = async (q) => {
    if (!cache.has(q.q)) cache.set(q.q, await densePrf(q, { k, w }))
    return cache.get(q.q)
  }
  // 异步变体：先全算一遍，再按同步方式报
  for (const q of prep) if (q.feasible) await fn(q)
  report(`语义 PRF（前 ${k} 篇，权重 ${w}）`, (q) => cache.get(q.q))
}
console.log(table.join('\n'))
