// 每轮注入的项目地图：约 200 token，只列入口和概念标题，不注入任何概念正文。
// 模型自己按需求词对上标题，再去读对应概念——不把整份知识网塞进上下文。
//
// 没有 cobweb 时：只有项目标记（.git / package.json / README 等）才提示“先评估项目、建知识网”；
// 普通目录（例如 home、临时目录）不注入，免得每轮都刷一条无意义提示。

import fs from 'node:fs'
import path from 'node:path'
import { approxTokens } from '../influence.js'
import { scanWeb } from './web.js'
import { findProjectRoot, relativeWebDir } from './root.js'

const PROJECT_MARKERS = ['.git', 'package.json', 'README.md', 'pyproject.toml', 'Cargo.toml', 'go.mod']

// 先读身份与约束，再读做法与元素；决定放最后，只在真需要“为什么”时翻。
const ORDER = ['Overview', 'Architecture', 'Constraint', 'Interface', 'Procedure', 'Element', 'Decision']

function sortKey(a, b) {
  const ai = ORDER.indexOf(a.type)
  const bi = ORDER.indexOf(b.type)
  if (ai !== bi) return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
  return a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0
}

function clip(s, n = 28) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n)}…` : t
}

export function hasProjectMarker(root) {
  if (!root) return false
  return PROJECT_MARKERS.some((name) => fs.existsSync(path.join(root, name)))
}

function baseOf({ cwd, projectRoot, webDir }) {
  const cwdAbs = path.resolve(cwd || process.cwd())
  const root = projectRoot ? path.resolve(projectRoot) : findProjectRoot(cwdAbs, webDir || 'cobweb')
  return { cwd: cwdAbs, root, webDir: webDir || 'cobweb' }
}

// 建网提示：项目有标记但还没有 cobweb/index.md 时，每轮只说一句“先读项目、用工具建网”。
export function buildBootstrapText({ cwd, projectRoot, webDir = 'cobweb' } = {}) {
  const { cwd: cwdAbs, root } = baseOf({ cwd, projectRoot, webDir })
  const rel = relativeWebDir(cwdAbs, root, webDir)
  return [
    '## 项目知识网（cobweb）',
    `这个项目还没有 \`${rel}/index.md\`。开始维护前，先评估并总结项目（README、CHANGELOG、入口和关键路径、接口、实现、架构、代码），再用 cobweb_write 建立知识网；规范见 cobweb skill。`,
  ].join('\n')
}

// 项目地图：入口 + 概念标题（含类型）。绝不带正文；按 maxTokens 截断并标出总条数。
export function buildRecallText({ cwd, projectRoot, webDir = 'cobweb', maxTokens = 200 } = {}) {
  const { cwd: cwdAbs, root } = baseOf({ cwd, projectRoot, webDir })
  const web = relativeWebDir(cwdAbs, root, webDir)
  const webAbs = path.resolve(root, webDir || 'cobweb')
  if (!fs.existsSync(path.join(webAbs, 'index.md'))) return ''

  const { concepts } = scanWeb(webAbs)
  const entries = [...concepts.entries()]
    .map(([rel, { meta }]) => ({
      rel,
      type: String(meta.type ?? '').trim() || '?',
      title: String(meta.title ?? '').trim() || path.posix.basename(rel, '.md'),
    }))
    .sort(sortKey)

  const budget = Number.isFinite(Number(maxTokens)) && Number(maxTokens) > 0 ? Math.floor(Number(maxTokens)) : 200
  const header = [
    '## 项目知识网（cobweb）',
    `\`${web}/index.md\`：维护前先读；改动后用 cobweb_write 同步，cobweb_check 查结构。`,
    '概念：',
  ].join('\n')

  if (!entries.length) return `${header}（还没有概念，先写一条 overview.md）`

  const pieces = entries.map((e) => `${clip(e.title)}[${e.type}]`)
  const suffixAll = ` …共 ${entries.length} 条，见 index.md`
  let text = header
  let used = 0
  for (let i = 0; i < pieces.length; i++) {
    const next = `${used ? ' · ' : ''}${pieces[i]}`
    const remaining = i < pieces.length - 1
    // 还没列完时后面会补一句“共 N 条”；把这句也算进预算，保证最终不超上限。
    const candidate = text + next + (remaining ? suffixAll : '')
    if (approxTokens(candidate) > budget) break
    text += next
    used += 1
  }
  if (!used) {
    // 连第一条都放不下：至少保留入口；预算只够入口时不再硬塞条目。
    return approxTokens(header + suffixAll) <= budget ? header + suffixAll : header
  }
  if (used < pieces.length) text += suffixAll
  return text
}
