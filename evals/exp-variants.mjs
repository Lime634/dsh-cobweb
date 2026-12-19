#!/usr/bin/env node
// 检索打分的对照实验台（不是评测本身，评测是 src/retrieval-eval.js）。
// 为什么单独放一份：改 search.js 之前要先知道"到底哪一版更好"，而且要看留出集，
// 不能只看调参集。这里一次跑多个变体、同一份 36 题，把数字摆出来再决定改什么。
//
// 用法：node evals/exp-variants.mjs [--lib <库根>]

import fs from 'node:fs'
import path from 'node:path'
import { loadBundle } from '../src/bundle.js'
import { tokens } from '../src/text.js'
import { loadCases, metrics } from '../src/retrieval-eval.js'
import { expandQuery, collectDocs, buildIndex as buildLiveIndex, search as searchLive } from '../src/search.js'

const args = process.argv.slice(2)
const arg = (n, d) => {
  const i = args.indexOf('--' + n)
  return i >= 0 && args[i + 1] ? args[i + 1] : d
}
const LIB = path.resolve(arg('lib', process.env.DSH_OKF_LIB || path.join(process.env.HOME || '/home', 'okf-lib')))

function collect(lib) {
  const packsDir = path.join(lib, 'packs')
  const docs = []
  for (const slug of fs.readdirSync(packsDir)) {
    const dir = path.join(packsDir, slug)
    if (!fs.existsSync(path.join(dir, 'index.md'))) continue
    let bundle
    try {
      bundle = loadBundle(dir)
    } catch {
      continue
    }
    for (const [rel, { meta, body }] of bundle.concepts) {
      docs.push({
        slug,
        rel,
        key: `${slug}/${rel}`,
        title: String(meta.title ?? ''),
        desc: String(meta.description ?? ''),
        tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
        body: String(body ?? ''),
      })
    }
  }
  return docs
}

// 字段加权：把标题重复 wTitle 遍再分词，等价于"标题里出现一次算 wTitle 次"。
// 长度归一化用的 n 不数加权后的 token（标题重复 5 遍会把短标题算成巨长、反而压分），
// 按原始字段长度算。
function fieldTokens(d, { wTitle, wDesc, wTags, wBody }) {
  const parts = []
  for (let i = 0; i < wTitle; i++) parts.push(d.title)
  for (let i = 0; i < wTags; i++) parts.push(d.tags.join(' '))
  for (let i = 0; i < wDesc; i++) parts.push(d.desc)
  for (let i = 0; i < wBody; i++) parts.push(d.body)
  return tokens(parts.join(' ').toLowerCase())
}

function buildIndex(docs, opts) {
  const tfs = docs.map((d) => {
    const m = new Map()
    for (const w of fieldTokens(d, opts)) m.set(w, (m.get(w) ?? 0) + 1)
    let n = 0
    for (const w of fieldTokens(d, { wTitle: 1, wTags: 1, wDesc: 1, wBody: opts.wBody > 0 ? 1 : 0 })) n++
    return { m, n }
  })
  const df = new Map()
  for (const { m } of tfs) for (const w of m.keys()) df.set(w, (df.get(w) ?? 0) + 1)
  const N = docs.length || 1
  const avgdl = tfs.reduce((s, t) => s + t.n, 0) / (tfs.length || 1)
  return { docs, tfs, df, N, avgdl, idf: (w) => Math.log(1 + N / (1 + (df.get(w) ?? 0))) }
}

function score(index, query, { formula = 'bm25', k1 = 1.2, b = 0.75, coverage = true, terms = null, pruneDf = 0 } = {}) {
  const base = [...new Set(tokens(String(query ?? '').toLowerCase()))]
  let qs = terms ?? expandQuery(base)
  // 中文二元组里满是"让模/型的/么判"这类到处都有的碎片。它们也算"命中"，
  // 于是覆盖率被碎片撑满，真正的实词反而不起作用。pruneDf>0 时按库内 df 剪掉过宽的词。
  if (pruneDf > 0) {
    const keep = qs.filter((w) => (index.df.get(w) ?? 0) <= index.N * pruneDf)
    if (keep.length >= 2) qs = keep
  }
  const qIdf = qs.map((w) => ({ w, idf: index.idf(w) }))
  const total = qIdf.reduce((s, x) => s + x.idf, 0) || 1
  return index.docs
    .map((d, i) => {
      const { m, n } = index.tfs[i]
      let s = 0
      let matched = 0
      for (const { w, idf } of qIdf) {
        const tf = m.get(w)
        if (!tf) continue
        if (formula === 'live') {
          s += idf
          matched += 1
        } else {
          matched += idf
          s += (idf * (tf * (k1 + 1))) / (tf + k1 * (1 - b + (b * n) / index.avgdl))
        }
      }
      const cov = formula === 'live' ? matched / qs.length : matched / total
      return { doc: d, score: formula === 'live' ? (s * cov) / Math.sqrt(n || 1) : s * cov }
    })
    .sort((a, b2) => b2.score - a.score)
}

// 伪相关反馈（Rocchio/RM3 的简化版）：词面匹配的毛病是"查询用的词库里没有"，
// 但只要查询里**有一个**词能碰到对的条目，就能把那一篇的词借过来当桥梁。
// 这里不再需要外部模型，代价是多打一遍分。
function withPrf(index, query, { k = 3, w = 0.5 } = {}) {
  const first = score(index, query)
  const extra = new Map()
  for (const [i, { doc }] of first.slice(0, k).entries()) {
    const weight = w / (i + 1)
    for (const t of new Set(expandQuery(tokens(`${doc.title} ${doc.title} ${doc.desc}`.toLowerCase())))) {
      extra.set(t, Math.max(extra.get(t) ?? 0, weight))
    }
  }
  const base = expandQuery([...new Set(tokens(String(query).toLowerCase()))])
  const baseSet = new Set(base)
  const q = [...baseSet, ...[...extra.keys()].filter((t) => !baseSet.has(t))]
  return { q, weights: extra }
}

function run(index, cases, opts) {
  const have = new Set(index.docs.map((d) => d.key))
  const rows = cases.map((c) => {
    if (!have.has(c.target)) return { ...c, feasible: false, rank: null }
    let terms = null
    if (opts?.prf) terms = withPrf(index, c.q, opts.prf).q
    const ranked = score(index, c.q, { ...opts, terms })
    const at = ranked.findIndex((x) => x.doc.key === c.target)
    return { ...c, rank: at < 0 ? null : at + 1 }
  })
  const pick = (fn) => rows.filter(fn)
  const out = {}
  for (const [name, list] of [
    ['jargon', pick((r) => r.phrasing === 'jargon')],
    ['plain', pick((r) => r.phrasing === 'plain')],
    ['pt', pick((r) => r.phrasing === 'plain' && !r.holdout)],
    ['ph', pick((r) => r.phrasing === 'plain' && r.holdout)],
  ]) {
    const m = metrics(list)
    out[name] = { n: m.n, top1: m.top1, top3: m.top3, top5: m.top5, mrr: m.mrr }
  }
  return out
}

const docs = collect(LIB)
const cases = loadCases()
const OUT_DOCS = collectDocs(LIB)
const OUT_INDEX = buildLiveIndex(OUT_DOCS)

const VARIANTS = []
const idxCfg = { wTitle: 3, wTags: 2, wDesc: 1, wBody: 0 }
const idxBody = { wTitle: 3, wTags: 2, wDesc: 1, wBody: 1 }
for (const [name, index, scoreCfg] of [
  ['无正文 live', idxCfg, { formula: 'live' }],
  ['无正文 live 剪宽词.2', idxCfg, { formula: 'live', pruneDf: 0.2 }],
  ['无正文 live 剪宽词.05', idxCfg, { formula: 'live', pruneDf: 0.05 }],
  ['无正文 live 剪宽词.2+PRF3', idxCfg, { formula: 'live', pruneDf: 0.2, prf: { k: 3, w: 0.5 } }],
  ['+正文 live 剪宽词.2', idxBody, { formula: 'live', pruneDf: 0.2 }],
  ['+正文 live 剪宽词.2+PRF3', idxBody, { formula: 'live', pruneDf: 0.2, prf: { k: 3, w: 0.5 } }],
  ['无正文 bm25 剪宽词.2', idxCfg, { formula: 'bm25', pruneDf: 0.2 }],
]) VARIANTS.push([name, { index, score: scoreCfg }])

const pct = (a, b) => `${a}/${b} ${((a / Math.max(b, 1)) * 100).toFixed(1)}%`
const head = ['变体', 'jargon Top1', 'plain Top1', 'plain(调参) Top1', 'plain(留出) Top1', '留出 Top5', '留出 MRR']
console.log(`库 ${LIB}：${docs.length} 条概念，用例 ${cases.length} 题\n`)
console.log('| ' + head.join(' | ') + ' |')
console.log('|' + head.map(() => '---').join('|') + '|')

{
  const haveLive = new Set(OUT_INDEX.docs.map((d) => d.key))
  const rows = cases.map((c) => {
    if (!haveLive.has(c.target)) return { ...c, feasible: false, rank: null }
    const { hits } = searchLive(OUT_INDEX, c.q, { all: true })
    const at = hits.findIndex((x) => x.doc.key === c.target)
    return { ...c, rank: at < 0 ? null : at + 1 }
  })
  const g = (fn) => metrics(rows.filter(fn))
  const j = g((r) => r.phrasing === 'jargon')
  const p = g((r) => r.phrasing === 'plain')
  const pt = g((r) => r.phrasing === 'plain' && !r.holdout)
  const ph = g((r) => r.phrasing === 'plain' && r.holdout)
  console.log(
    `| 现役(search.js) | ${pct(j.top1, j.n)} | ${pct(p.top1, p.n)} | ${pct(pt.top1, pt.n)} | ${pct(ph.top1, ph.n)} | ${pct(ph.top5, ph.n)} | ${ph.mrr.toFixed(3)} |`
  )
}

for (const [name, cfg] of VARIANTS) {
  const index = buildIndex(docs, cfg.index)
  const out = run(index, cases, cfg.score)
  console.log(
    `| ${name} | ${pct(out.jargon.top1, out.jargon.n)} | ${pct(out.plain.top1, out.plain.n)} | ${pct(out.pt.top1, out.pt.n)} | ${pct(out.ph.top1, out.ph.n)} | ${pct(out.ph.top5, out.ph.n)} | ${out.ph.mrr.toFixed(3)} |`
  )
}
