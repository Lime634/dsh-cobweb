// 稠密检索的对照实验（不属于默认安装，跑一次要自己装可选依赖）。
//
// 目的只有一个：给"上语义层到底能涨多少"一个数，而不是一句"应该会更好"。
//
// 准备（约 300MB，另加模型）：
//   mkdir -p /tmp/dense && cd /tmp/dense && npm init -y
//   npm i @huggingface/transformers
//   # onnxruntime-node 的 postinstall 会联网拉预编译二进制；本机需要能出网，
//   # 或设 ONNXRUNTIME_NODE_INSTALL_CUDA=skip 跳过（CPU 二进制已随包，CUDA 才要下）。
//   # Node 内置 fetch 不读 https_proxy，要 NODE_USE_ENV_PROXY=1。
// 然后：
//   node <本文件> [--model Xenova/bge-small-zh-v1.5] [--body] [--prefix "..."]
// 库路径取 DSH_OKF_LIB 或 ~/okf-lib。
import fs from 'node:fs'
import path from 'node:path'
import { pipeline, env } from '@huggingface/transformers'

const LIB = process.env.DSH_OKF_LIB || path.join(process.env.HOME || '/home', 'okf-lib')
const PLUGIN = path.resolve(import.meta.dirname, '..')
const args = process.argv.slice(2)
const arg = (n, d) => {
  const i = args.indexOf('--' + n)
  return i >= 0 && args[i + 1] ? args[i + 1] : d
}
const MODEL = arg('model', 'Xenova/bge-small-zh-v1.5')
const DTYPE = arg('dtype', 'q8')
const PREFIX = arg('prefix', '')

env.cacheDir = path.join(import.meta.dirname, '.hfcache')
env.allowLocalModels = true

const { collectDocs, buildIndex, search } = await import(path.join(PLUGIN, 'src/search.js'))
const { loadCases, metrics } = await import(path.join(PLUGIN, 'src/retrieval-eval.js'))

const docs = collectDocs(LIB)
const BODY = args.includes('--body')
if (BODY) {
  const { loadBundle } = await import(path.join(PLUGIN, 'src/bundle.js'))
  for (const d of docs) {
    try {
      const { concepts } = loadBundle(path.join(LIB, 'packs', d.slug))
      d.body = String(concepts.get(d.rel)?.body ?? '')
    } catch {
      d.body = ''
    }
  }
}
const cases = loadCases(path.join(PLUGIN, 'evals/retrieval-cases.json'))
const lexIndex = buildIndex(docs)
const have = new Set(docs.map((d) => d.key))

console.log(`模型 ${MODEL} dtype=${DTYPE}；库 ${docs.length} 条；有效用例 ${cases.filter((c) => have.has(c.target)).length}/${cases.length}`)
const t0 = Date.now()
const embed = await pipeline('feature-extraction', MODEL, { dtype: DTYPE, device: 'cpu' })
console.log(`模型就绪 ${((Date.now() - t0) / 1000).toFixed(1)}s`)

const textOf = (d) => (BODY ? `${d.title}。${d.desc}。${d.body ?? ''}`.slice(0, 600) : `${d.title}。${d.desc}`.slice(0, 300))
const t1 = Date.now()
const docVecs = []
for (let i = 0; i < docs.length; i += 32) {
  const batch = docs.slice(i, i + 32).map(textOf)
  const out = await embed(batch, { pooling: 'mean', normalize: true })
  const dim = out.dims[1]
  for (let j = 0; j < batch.length; j++) docVecs.push(Float32Array.from(out.data.slice(j * dim, (j + 1) * dim)))
  if (i % 320 === 0) process.stderr.write(`\r嵌入 ${i}/${docs.length}`)
}
process.stderr.write(`\r嵌入完成 ${((Date.now() - t1) / 1000).toFixed(1)}s（${((Date.now() - t1) / docs.length).toFixed(1)}ms/条）\n`)

const cos = (a, b) => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += a[i] * b[i]
  return s
}

const qvec = async (q) => {
  const out = await embed([PREFIX + q], { pooling: 'mean', normalize: true })
  return Float32Array.from(out.data)
}

const pct = (a, b) => `${a}/${b} ${((a / Math.max(b, 1)) * 100).toFixed(1)}%`
const head = ['alpha', 'jargon Top1', 'plain Top1', 'plain(调参) Top1', 'plain(留出) Top1', '留出 Top5', '留出 MRR']
console.log('\n| ' + head.join(' | ') + ' |')
console.log('|' + head.map(() => '---').join('|') + '|')

const cache = new Map()
for (const alpha of [1, 0.9, 0.7, 0.5, 0.3, 0]) {
  const rows = []
  for (const c of cases) {
    if (!have.has(c.target)) {
      rows.push({ ...c, feasible: false, rank: null })
      continue
    }
    if (!cache.has(c.q)) cache.set(c.q, await qvec(c.q))
    const qv = cache.get(c.q)
    const order = docs
      .map((d, i) => ({ key: d.key, d: cos(qv, docVecs[i]) }))
      .sort((x, y) => y.d - x.d)
    let keys
    if (alpha >= 1) keys = order.map((x) => x.key)
    else if (alpha <= 0) {
      const { hits } = search(lexIndex, c.q, { all: true })
      keys = hits.map((h) => h.doc.key)
    } else {
      const { hits } = search(lexIndex, c.q, { all: true })
      const lex = new Map(hits.map((h) => [h.doc.key, h.score]))
      const maxLex = Math.max(...lex.values(), 1e-9)
      const maxDense = Math.max(...order.map((x) => x.d), 1e-9)
      keys = order
        .map((x) => ({ key: x.key, s: alpha * (x.d / maxDense) + (1 - alpha) * ((lex.get(x.key) ?? 0) / maxLex) }))
        .sort((x, y) => y.s - x.s)
        .map((x) => x.key)
    }
    const at = keys.indexOf(c.target)
    rows.push({ ...c, feasible: true, rank: at < 0 ? null : at + 1 })
  }
  const g = (fn) => metrics(rows.filter(fn))
  const j = g((r) => r.phrasing === 'jargon')
  const p = g((r) => r.phrasing === 'plain')
  const pt = g((r) => r.phrasing === 'plain' && !r.holdout)
  const ph = g((r) => r.phrasing === 'plain' && r.holdout)
  console.log(
    `| ${alpha} | ${pct(j.top1, j.n)} | ${pct(p.top1, p.n)} | ${pct(pt.top1, pt.n)} | ${pct(ph.top1, ph.n)} | ${pct(ph.top5, ph.n)} | ${ph.mrr.toFixed(3)} |`
  )
  fs.writeFileSync(path.join(import.meta.dirname, `rows-${MODEL.replace('/', '_')}-${alpha}.json`), JSON.stringify(rows, null, 1))
}
