// 用**插件自己的**语义实现（src/semantic.js）重跑 36 题，确认 exp-dense.mjs 的量法没走偏。
import path from 'node:path'
import { collectDocs, buildIndex } from '../src/search.js'
import { loadEmbedder, denseScores, hybrid, DEFAULT_ALPHA, DEFAULT_MODEL } from '../src/semantic.js'
import { loadCases, metrics } from '../src/retrieval-eval.js'

const LIB = process.env.DSH_OKF_LIB || path.join(process.env.HOME || '/home', 'okf-lib')
const docs = collectDocs(LIB)
const index = buildIndex(docs)
const cases = loadCases()
const have = new Set(docs.map((d) => d.key))

const embedder = await loadEmbedder({ model: DEFAULT_MODEL, cacheDir: path.join(LIB, 'packs', '.scribe', 'models') })
if (!embedder) {
  console.log('可选依赖没装上：这条验证只能在装了 @huggingface/transformers 的环境跑')
  process.exit(1)
}
const rows = []
for (const c of cases) {
  if (!have.has(c.target)) {
    rows.push({ ...c, feasible: false, rank: null })
    continue
  }
  const { scores } = await denseScores(LIB, docs, embedder, c.q)
  const merged = hybrid(index, c.q, scores, { alpha: DEFAULT_ALPHA, top: Infinity })
  const at = merged.hits.findIndex((h) => h.doc.key === c.target)
  rows.push({ ...c, feasible: true, rank: at < 0 ? null : at + 1 })
}
const pct = (a, b) => `${a}/${b} ${((a / Math.max(b, 1)) * 100).toFixed(1)}%`
const g = (fn) => metrics(rows.filter(fn))
const j = g((r) => r.phrasing === 'jargon')
const p = g((r) => r.phrasing === 'plain')
const pt = g((r) => r.phrasing === 'plain' && !r.holdout)
const ph = g((r) => r.phrasing === 'plain' && r.holdout)
console.log(`模型 ${embedder.model}，α=${DEFAULT_ALPHA}，有效 ${rows.filter((r) => r.feasible).length}/${rows.length} 题`)
console.log(`| jargon | ${pct(j.top1, j.n)} |\n| plain | ${pct(p.top1, p.n)} |\n| plain(调参) | ${pct(pt.top1, pt.n)} |\n| plain(留出) | Top1 ${pct(ph.top1, ph.n)} · Top5 ${pct(ph.top5, ph.n)} · MRR ${ph.mrr.toFixed(3)} |`)
