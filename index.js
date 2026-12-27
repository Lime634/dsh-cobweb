/**
 * dsh-cobweb：把项目自身沉淀成可读的 OKF 知识网（<项目根>/cobweb/），并维护本地 OKF 知识库。
 *
 * 记忆对象是项目，不是对话：不再总结对话；文档/论文/案例仍可批量入库。
 * 改工程的 agent 用 cobweb_find / cobweb_show / cobweb_write / cobweb_check 维护项目知识网
 * （scribe_ask/scribe_show 是一版别名）；知识库继续提供 ingest、检索、可视化、体检与人确认。不设计任何验收。
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 可选示例包：examples/agent-engineering（如仓库里带了这份数据）。
// 装了就直接静态渲染（不花 token）；精简发布不带示例，面板会隐藏「看示例」。
// 仓库里 examples/ 在包根旁边；本地开发时插件在 plugin/ 子目录，得往上一层找。
function samplePackDir() {
  const pkg = fileURLToPath(new URL('.', import.meta.url))
  const candidates = [
    path.join(pkg, 'examples', 'agent-engineering'),
    path.join(pkg, '..', 'examples', 'agent-engineering'),
  ]
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.md'))) return dir
  }
  return null
}
import { runPipeline } from './src/pipeline.js'
import { buildGraph, renderHtml, createVizRegistry } from './src/viz.js'
import { buildDashboardData, renderDashboardHtml } from './src/dash.js'
import { scanBlueprints } from './src/blueprints.js'
import { parseCase } from './src/blueprint/schema.js'
import {
  createCobwebTools,
  findProjectRoot,
  hasProjectMarker,
  buildRecallText as buildCobwebRecall,
  buildBootstrapText as buildCobwebBootstrap,
  PLUGIN_VERSION,
  initBasis,
  readBasis,
  listProjects,
  resolveProject,
  bindProject,
  bindSession,
  discoverCases,
  loadCase,
  checkCases,
  checkWeb,
  rebuildIndexes,
  resolveWebDir,
  appendOverlayOp,
  appendActivity,
  parseRef,
  stateDir,
} from './src/cobweb/index.js'
import { createMemoryService, createMemoryTools, createMemoryCommand, normalizeMemoryConfig, MEMORY_BASE_TOOL_NAMES } from './src/memory/index.js'
import { createNetHandler, createNetHttpHandler } from './src/net/api.js'
import { createEntryHandler } from './src/net/entry.js'
import { freezeCase, addCase } from './src/cobweb/freeze.js'
import { verifyCaseHuman } from './src/cobweb/case-verify.js'
import { appendInfluence, hitBrief, approxTokens } from './src/influence.js'
import { capsOf, perCallOf, planOf, estimateRun, readOverride, writeOverride } from './src/budget.js'
import { ingestDocument, ingestSpan } from './src/ingest.js'
import { loadCatalog, searchCatalog, findCatalogEntry } from './src/catalog.js'
import { spawn, spawnSync } from 'node:child_process'
import { withBundleLock } from './src/lock.js'
import { turnsFromSession } from './src/session.js'
import { buildSubagentHint } from './src/hint.js'
import { rebuildIndex } from './src/bundle.js'
import { lintDir, tierOf } from './src/lint.js'
import { loadBundle, serializeConcept, writeAtomic, appendLog } from './src/bundle.js'
import { readState, cursorOf, localRoot, readProgress, pending } from './src/journal.js'
import { readUsage, addUsage, sumUsage, tokensOf, humanTokens } from './src/usage.js'
import { normalizeProjections, DEFAULT_PROJECTIONS, reconcileNotes } from './src/project.js'
import { listQuarantine } from './src/quarantine.js'
import { collectDocs, buildIndex, search, diagnose, askHint } from './src/search.js'
import { normalizeLibraries, pickLibrary, readRegistry, writeRegistry } from './src/libraries.js'
import { AsyncLocalStorage } from 'node:async_hooks'
import { loadEmbedder, denseScores, hybrid, DEFAULT_ALPHA, DEFAULT_MODEL } from './src/semantic.js'
import { loadCases, evaluateCases, formatTable, grouped as groupedRows, metrics as metricsOf } from './src/retrieval-eval.js'
import { buildMapText, writeMap, libraryMapFile } from './src/map.js'
import { buildIndex as buildSimilarIndex, search as searchSimilar } from './src/similar.js'
import {
  resolveLibraryDir,
  localDirOf,
  localSlugOf,
  libraryPaths,
  listPacks,
  installPack,
  setEnabled,
  collectPack,
  listLocal,
  listDownloads,
  downloadPack,
  adoptDownload,
  removeDownload,
  listTrash,
  restoreTrash,
  writeLibraryIndex,
  readManifest,
  setRecall,
  setRecallDefault,
  readRecall,
  recallOn,
  recallText,
} from './src/library.js'

export const inject = ['commands', 'llm', 'systemPrompt', 'tools']

const DEFAULTS = {
  // 空 = 产出放在 <库>/local/local-okf/（每个库一个）。给出路径则按会话 cwd 解析（老行为）。
  bundleDir: '',
  // 空闲自动蒸馏：默认关。
  // 它以前是"死代码"（订阅错了事件名），所以"默认开"从来没有实际效果；
  // 现在真的会跑，也就真的会花钱（账本实测：一次 9 次调用的运行花掉 124k token，
  // 约 13.8k/次——含推理输出）。后台静默花钱这件事必须由用户显式打开，
  // 而不是升级后突然开始扣费。
  auto: false,
  idleMinutes: 10,
  // 必须与 profile 里 agent-default-model 的 provider 一致（web profile 默认 deepseek-account）
  provider: 'deepseek-account',
  model: 'deepseek-flash',
  // 收不收助手来源的条目（必须带真的公开 URL）。
  allowAssistant: true,
  // 用户自己的观点/事实：默认不收（Agent 的知识库）。用户明确说"记进知识库"的条目才例外。
  includeUserClaims: false,
  // 子 agent 的定向知识提示：拿任务文本匹配最相关的包，替掉那份全库地图。
  // 默认开——它比全库地图短（约 100 vs 330 token），且只作用于子 agent。
  subagentHints: true,
  maxInputTokens: 4000,
  contextTurns: 2,
  maxClaims: 12,
  // 一次提炼，两层召回：okf 是冷层（交付），notes 是热层（自己翻）。记忆不做。
  projections: [...DEFAULT_PROJECTIONS],
  notesDir: 'notes',
  // 0 = 不限。usage 在每次模型调用后到账，所以上限在"下一次调用之前"生效。
  //
  // 这两个数是**刹车，不是目标**：按实测 13.8k/次（含推理输出），50000 只够 3 次调用，
  // 一次 6 段的运行要 96k。所以额度用完是常态，处理方式是"跑完的部分照常落盘、
  // 游标推进、面板一键放宽"（见 src/budget.js 与面板的蒸馏卡片），而不是整次作废。
  // 日上限是真正的刹车：它是库级的，换工作区不会重置。
  maxTokensPerRun: 50000,
  maxTokensPerDay: 100000,
  userName: 'owner',
  // 常驻"库地图"：让 agent 知道库在哪、有什么、怎么翻。默认开；
  // 它注入的是固定的几十字摘要，不是检索结果，也不是记忆。
  map: true,
  // 知识库：多个包住在这里。空 = ~/okf-lib（顶层，不藏着）。
  // 扫描范围只有 <库>/packs/；弃用是挪进 <库>/disabled/，不是开关。
  libraryDir: '',
  // 项目知识网目录名（项目根下）。记忆对象是项目，不再是对话。
  cobwebDir: 'cobweb',
  // 每轮注入项目地图（入口 + 概念标题，约 cobwebTokens token）。关掉就是 0 token。
  cobwebRecall: true,
  cobwebTokens: 200,
}

function readConfig(raw) {
  const cfg = { ...DEFAULTS, ...(raw ?? {}) }
  // bundleDir 允许为空：空 = 产出放进 <库>/local/local-okf/
  if (typeof cfg.bundleDir !== 'string') throw new Error('config.bundleDir 必须是字符串')
  for (const key of ['provider', 'model']) {
    if (typeof cfg[key] !== 'string' || !cfg[key].trim()) throw new Error(`config.${key} 必须是非空字符串`)
  }
  cfg.maxInputTokens = Number(cfg.maxInputTokens) || DEFAULTS.maxInputTokens
  cfg.allowAssistant = cfg.allowAssistant !== false
  cfg.includeUserClaims = cfg.includeUserClaims === true
  for (const k of ['maxTokensPerRun', 'maxTokensPerDay']) {
    const v = Number(cfg[k])
    cfg[k] = Number.isFinite(v) && v >= 0 ? v : DEFAULTS[k]
  }
  cfg.idleMinutes = Number(cfg.idleMinutes)
  if (!Number.isFinite(cfg.idleMinutes) || cfg.idleMinutes <= 0) cfg.idleMinutes = DEFAULTS.idleMinutes
  cfg.auto = cfg.auto !== false
  cfg.map = cfg.map !== false
  cfg.subagentHints = cfg.subagentHints !== false
  cfg.projections = normalizeProjections(cfg.projections)
  if (typeof cfg.notesDir !== 'string' || !cfg.notesDir.trim()) cfg.notesDir = DEFAULTS.notesDir
  // 项目知识网目录：只能是项目内的相对目录，不允许绝对路径或 ..
  cfg.cobwebDir = String(cfg.cobwebDir ?? DEFAULTS.cobwebDir)
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/\/+$/, '')
  if (!cfg.cobwebDir || path.isAbsolute(cfg.cobwebDir) || cfg.cobwebDir.split('/').some((seg) => seg === '..' || seg === '')) {
    throw new Error('config.cobwebDir 必须是项目内的相对目录（不能是绝对路径或含 ..）')
  }
  cfg.cobwebRecall = cfg.cobwebRecall !== false
  const cobwebTokens = Number(cfg.cobwebTokens)
  cfg.cobwebTokens = Number.isFinite(cobwebTokens) && cobwebTokens >= 60 ? Math.min(Math.floor(cobwebTokens), 2000) : DEFAULTS.cobwebTokens
  // 记忆子系统：默认 manual（仅手动）；非法配置在启动时拒绝，不静默回退。
  cfg.memory = normalizeMemoryConfig(raw?.memory)
  return cfg
}

// DSH 的 finish.reason 是 { kind: 'stop' | 'tool-calls' | 'max-tokens' | 'aborted' | 'error' }，
// 不是字符串。以前拿它跟 'stop' 直接比，任何正常结束都会被当成异常——报错还是 [object Object]。
export function finishKindOf(reason) {
  if (typeof reason === 'string') return reason
  if (reason && typeof reason === 'object' && typeof reason.kind === 'string') return reason.kind
  return null
}

// 每轮项目地图的“当前用户消息”：取会话里最后一条 user 文本（turnsFromSession 已过滤掉
// 系统注入的 user 角色），cap 长度后传给 buildRecallText({ query })。子 agent 不传 query
// （它们的任务在子会话里，不该把父会话的提问带进地图）；没有消息或读不出来时返回空串。
export const RECALL_QUERY_LIMIT = 500

export function latestUserQuery(agent, limit = RECALL_QUERY_LIMIT) {
  try {
    const depth = Number(agent?.session?.header?.delegationDepth ?? agent?.session?.delegationDepth ?? 0) || 0
    if (depth > 0) return ''
    const turns = turnsFromSession(agent?.session)
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i]?.role !== 'user') continue
      const text = String(turns[i].text ?? '').trim()
      if (!text) continue
      const cap = Math.max(1, Math.floor(Number(limit) || RECALL_QUERY_LIMIT))
      return text.length > cap ? text.slice(0, cap) : text
    }
  } catch {
    /* 会话读不出来：当作没有 query，地图退回无 query 行为 */
  }
  return ''
}

export function apply(ctx, rawConfig) {
  const cfg = readConfig(rawConfig)

  // 记忆子系统：所有作用域的本地状态都在 $STATE/memory（不写项目/库）。
  // 开关热更新：/memory 命令写运行时设置 → service.reload() → syncMemoryTools() 重新注册/撤下工具。
  // 默认 manual（仅手动）：不自动捕获、不自动注入；工具与命令立即可用。
  let memoryService = null
  let memoryToolDisposers = []
  let memoryListenerOff = null
  let syncMemoryTools = () => {}
  let syncMemoryRuntime = () => {}
  const syncMemoryToolsSafe = () => {
    try {
      syncMemoryTools()
    } catch (e) {
      console.warn('[dsh-cobweb] 同步记忆工具失败：', String(e?.message ?? e))
    }
  }
  // 只在需要时订阅 session/event：manual 基线（CAP-02 关、INJ-01 关）不挂监听，
  // 和“自动触发默认关闭”一致；/memory set/preset 触发 onChange 时再挂/撤。
  const syncMemoryListener = () => {
    if (!memoryService || typeof ctx.on !== 'function') return
    const resolved = memoryService.resolveFor(null)
    const want = resolved.enabled && (memoryService.isOn(resolved, 'CAP-02') || memoryService.isOn(resolved, 'INJ-01'))
    if (want && !memoryListenerOff) {
      memoryListenerOff = ctx.on('session/event', (session, event) => {
        if (!event || (event.type !== 'turn/end' && event.type !== 'compaction/end')) return
        try {
          const p = memoryService.onSessionEvent(session, event)
          if (p && typeof p.catch === 'function') {
            p.catch((e) => console.warn('[dsh-cobweb] 记忆事件处理失败：', String(e?.message ?? e)))
          }
        } catch (e) {
          console.warn('[dsh-cobweb] 记忆事件处理失败：', String(e?.message ?? e))
        }
      })
    } else if (!want && memoryListenerOff) {
      try {
        memoryListenerOff()
      } catch {
        /* 已经撤过 */
      }
      memoryListenerOff = null
    }
  }
  const syncMemoryRuntimeSafe = () => {
    try {
      syncMemoryRuntime()
    } catch (e) {
      console.warn('[dsh-cobweb] 同步记忆运行时失败：', String(e?.message ?? e))
    }
  }
  try {
    memoryService = createMemoryService({
      dataDir: path.join(stateDir(), 'memory'),
      baseConfig: cfg.memory,
      userName: cfg.userName,
      webDir: cfg.cobwebDir,
      onChange: syncMemoryRuntimeSafe,
    })
  } catch (e) {
    // 记忆初始化失败不该拖垮知识网/库：命令会明确报不可用。
    console.warn('[dsh-cobweb] 初始化记忆子系统失败：', String(e?.message ?? e))
  }
  syncMemoryRuntime = () => {
    syncMemoryToolsSafe()
    syncMemoryListener()
  }

  // 包目录按**会话 cwd** 解析，而不是进程 cwd。
  // 进程 cwd 是服务启动目录（例如 /home/<用户>），
  // 拿它去解析相对路径会把知识写到跟工作区无关的地方。
  // 本地产出统一放在 <库>/local/local-okf/：所有产出在一个文件夹里，
  // 但每个工作区是独立的 OKF 包。显式配 bundleDir 可以指到别处，或多个会话共用一个包。
  //
  // 迁移只在真写包的那几条路上做（run / ingest）：以前每个命令都顺手搬，
  // 于是 /cobweb status 这种只读命令也可能把工作区里一个同名的 okf/ 目录搬走。
  const rootFor = (agent, { migrate = false } = {}) => {
    const cwd = agent?.session?.header?.cwd
    const base = typeof cwd === 'string' && cwd ? cwd : process.cwd()
    if (cfg.bundleDir && cfg.bundleDir.trim()) return path.resolve(base, cfg.bundleDir)
    const dir = localDirOf(currentLib(), base)
    if (migrate) migrateProduce(base, dir)
    return dir
  }

  // 老位置 <工作区>/okf → 新位置 local/local-okf。只在目标不存在时搬一次。
  const migrateProduce = (base, target) => {
    try {
      const old = path.join(base, 'okf')
      if (fs.existsSync(target) || !fs.existsSync(old) || !fs.statSync(old).isDirectory()) return
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.renameSync(old, target)
    } catch {
      // 搬不动就算了：下一次要么手动搬，要么还在老位置产出（lint 会说清）
    }
  }

  // 本次运行的用量（一次 run 内累加；runOnce 结束时写进 usage.json）
  let runUsage = { calls: 0, inputTokens: 0, outputTokens: 0 }
  // 当前这次运行落在哪个包目录——callModel 也要按它记账
  let activeRoot = null

  // 可视化：哪几个目录可以被浏览器打开。
  // 只认这里登记过的绝对路径——路由参数是 12 位哈希，不是路径，
  // 所以 URL 里塞不进 ..，也读不到登记之外的任何目录。
  // 在文件管理器里打开一个目录。
  // 只包 try/catch 是不够的：ENOENT 是 spawn 之后才以 'error' 事件抛出来的，
  // 没有监听器时 Node 会把它当未捕获错误，直接带走整个 DSH 进程。
  const openInFileManager = (dir) =>
    new Promise((resolve) => {
      let child
      try {
        child = spawn('xdg-open', [dir], { detached: true, stdio: 'ignore' })
      } catch (e) {
        resolve({ ok: false, error: String(e?.message ?? e) })
        return
      }
      child.on('error', (e) => resolve({ ok: false, error: String(e?.message ?? e) }))
      child.on('spawn', () => {
        child.unref()
        resolve({ ok: true })
      })
    })

  const vizRoots = createVizRegistry()
  let webOrigin = null
  // 包名只用来"查表"，不用来拼路径：表里没有就是 404，所以中文包名也能打开看，
  // 而 URL 里塞什么都指不到表外的目录。
  const packDir = (slug) => {
    const lib = currentLib()
    try {
      const row = [...listPacks(lib), ...listLocal(lib), ...listDownloads(lib)].find((r) => r.slug === slug)
      return row ? row.dir : null
    } catch {
      // 库还没建好、或者权限不对：路由回答 404，不要把异常抛给浏览器
      return null
    }
  }

  const vizResponse = (dir, name) => {
    const graph = buildGraph(dir)
    const html = renderHtml(graph, name)
    return new Response(html, {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        // 这个页面和 GUI 同源（127.0.0.1:3080），而图里的正文来自可以导入的第三方包。
        // sandbox 给它一个不透明源：渲染照常，但页面里跑起来的脚本拿不到同源 API。
        'content-security-policy':
          "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:",
      },
    })
  }

  // 面板的数据通道：走 HTTP，不走命令总线。
  // 命令是对 agent 说的，每执行一次都会在对话里留下一条（/cobweb …），
  // 侧边栏点一下就在左边刷一屏——那是把"UI 的操作"当成"用户说了话"。
  // 当前库：一次请求/一次调用一个值，默认回落到配置。用 AsyncLocalStorage 而不是
  // 改 cfg.libraryDir，是因为后者在并发请求下会互相踩（面板同时开两个库的视图就乱了）。
  const libStore = new AsyncLocalStorage()
  const libraries = () => normalizeLibraries(cfg)
  const currentLib = () => libStore.getStore()?.dir ?? resolveLibraryDir(cfg.libraryDir)
  const withLibrary = (ref, fn) => {
    const entry = pickLibrary(libraries(), ref)
    const dir = entry?.path ?? resolveLibraryDir(cfg.libraryDir)
    return libStore.run({ ref: String(ref ?? ''), entry, dir }, fn)
  }

  // 面板/CLI 都能带 ?library=<id>：一次请求一个库，互不影响。
  const libApi = (request) => {
    const url = new URL(request.url)
    return withLibrary(url.searchParams.get('library'), () => libApiInner(request))
  }
  const libApiInner = async (request) => {
    const url = new URL(request.url)
    const op = url.pathname.replace(/^\/okf\/lib\/?/, '').replace(/\/+$/, '')
    const q = url.searchParams
    const sessionId = String(q.get('session') ?? '')
    const lib = currentLib()
    const send = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      })
    const brief = (r) => ({
      slug: r.slug,
      title: r.title ?? null,
      version: r.version ?? null,
      description: r.description ?? null,
      concepts: r.concepts ?? 0,
      tiers: r.tiers ?? {},
    })
    const findAny = (slug) => [...listPacks(lib), ...listLocal(lib), ...listDownloads(lib)].find((r) => r.slug === slug) ?? null
    // ask/concept/eval 虽走 GET，但会写账本（influence.jsonl）或做全库扫描：
    // 统一要求动作头，防跨站触发；面板客户端 getJson 已带 x-scribe: 1。
    const ACTION_GUARDED = new Set(['ask', 'concept', 'eval'])
    const hasActionHeader = request.headers?.get?.('x-scribe') === '1'

    try {
      if (ACTION_GUARDED.has(op) && !hasActionHeader) return send({ ok: false, text: '缺少动作头' }, 403)
      if (op === '' || op === 'state') {
        const recall = readRecall(lib)
        // 侧栏只服务"操作库"：库、来源、召回。蓝图/策划是只读视图，归仪表盘自己算，
        // 不从这里顺带扫——没人用的重活不该让每次开面板都跑一遍。
        return send({
          library: lib,
          // 库列表给前端切换器用：id 是切换时传的 `?library=`，path 只做显示与排错
          libraries: libraries().map((r) => ({ id: r.id, name: r.name, path: r.path, current: r.path === lib })),
          recall: { on: recallOn(lib, sessionId), default: recall.default },
          local: listLocal(lib).filter((r) => r.concepts > 0).map(brief),
          downloads: listDownloads(lib).map(brief),
          packs: listPacks(lib).map((r) => ({ ...brief(r), enabled: r.enabled })),
        })
      }

      if (op === 'show') {
        const row = findAny(String(q.get('slug') ?? ''))
        if (!row) return send({ ok: false, text: '没有这个包' }, 404)
        const { concepts } = loadBundle(row.dir)
        // 蓝图属于包：展开包时按包过滤出来，用来分辨"这是哪个库下的骨架"
        const bp = scanBlueprints(lib)
        // 案例也属于包：确认状态要看得见，否则"人确认"只能靠改 frontmatter。
        const casesDir = path.join(row.dir, 'cases')
        const cases = []
        try {
          for (const name of fs.readdirSync(casesDir).filter((n) => n.endsWith('.md') && n !== 'index.md').sort()) {
            const parsed = parseCase(fs.readFileSync(path.join(casesDir, name), 'utf8'), `cases/${name}`)
            if (!parsed.doc) {
              cases.push({ name, file: `cases/${name}`, title: name, status: 'broken', family: '' })
              continue
            }
            cases.push({
              name,
              file: `cases/${name}`,
              title: String(parsed.doc.title ?? name),
              family: String(parsed.doc.family ?? ''),
              status: String(parsed.doc.status ?? 'draft'),
            })
          }
        } catch {
          /* 没有 cases/ 就是没有案例 */
        }
        return send({
          slug: row.slug,
          dir: row.dir,
          blueprints: bp.families.filter((f) => f.pack === row.slug),
          cases,
          concepts: [...concepts].map(([id, { meta }]) => ({
            id,
            title: String(meta.title ?? id),
            type: String(meta.type ?? ''),
            status: String(meta.status ?? 'stable'),
            tier: tierOf(meta),
          })),
        })
      }

      if (op === 'catalog') {
        const cat = await loadCatalog({ root: lib })
        return send({
          total: cat.total,
          fromCache: cat.fromCache,
          rows: searchCatalog(cat.bundles, String(q.get('q') ?? ''), 12),
        })
      }

      // 翻库：面板里的搜索框打这个（不用记命令、不用手打 /cobweb ask）
      if (op === 'ask') {
        const query = String(q.get('q') ?? '').trim()
        const top = Math.min(Math.max(Number(q.get('top')) || 20, 1), 100)
        if (!query) return send({ ok: true, q: '', total: 0, rows: [] })
        const docs = collectDocs(lib)
        const index = buildIndex(docs)
        // 语义层可选：装了就用（混合 α=0.9），`?lexical=1` 强制词面。
        // 面板里第一次查询会等模型加载（约 1–3s，之后常驻），换来的是白话问法能捞到条目。
        let hits = null
        let dense = null
        if (String(q.get('lexical') ?? '') !== '1') {
          const embedder = await loadEmbedder({
            model: String(q.get('model') ?? DEFAULT_MODEL),
            cacheDir: path.join(lib, 'packs', '.scribe', 'models'),
            extraDir: process.env.DSH_COBWEB_EMBED_DIR,
          })
          if (embedder) {
            try {
              const { scores, stats } = await denseScores(lib, docs, embedder, query)
              const merged = hybrid(index, query, scores, { alpha: DEFAULT_ALPHA, top })
              hits = merged.hits
              dense = { model: embedder.model, alpha: DEFAULT_ALPHA, reused: stats.reused, computed: stats.computed }
            } catch {
              hits = null
            }
          }
        }
        if (!hits) {
          const r = search(index, query, { top })
          hits = r.hits
        }
        // 翻库是"知识真的被查"的地方：查了什么、命中了哪几条，都记下来（正文不记）
        appendInfluence(lib, { kind: 'ask', source: 'panel', q: query, session: String(q.get('session') ?? ''), hits: hits.map((h) => hitBrief(h.doc)) })
        // 词面对不上时要说出来。以前只给 20 条"看起来像"的结果，人和 agent 都会以为
        // "库里有但是排得不好"——实际是查询的词库里没有（第 134 轮：留出集 5/11 题交集为 0）。
        const hint = askHint(diagnose(index, query, hits), { dense: !!dense })
        return send({
          ok: true,
          q: query,
          total: docs.length,
          hits: hits.length,
          dense,
          hint,
          rows: hits.map(({ doc, score }) => ({
            key: doc.key,
            slug: doc.slug,
            rel: doc.rel,
            title: doc.title,
            type: doc.type,
            prior: doc.prior,
            desc: doc.desc,
            score,
          })),
        })
      }

      // 单条正文：搜索结果点开就地展开，不用跳文件管理器
      if (op === 'concept') {
        const key = String(q.get('key') ?? '')
        const cut = key.indexOf('/')
        if (cut < 0) return send({ ok: false, text: 'key 要写成 <包>/<路径>' }, 400)
        const dir = packDir(key.slice(0, cut))
        if (!dir) return send({ ok: false, text: '没有这个包' }, 404)
        const rel = key.slice(cut + 1)
        const { concepts } = loadBundle(dir)
        const row = concepts.get(rel)
        if (!row) return send({ ok: false, text: '没有这条概念' }, 404)
        const title = String(row.meta.title ?? rel)
        const body = String(row.body ?? '').trim()
        // 读过哪条：和召回、翻库并列成一条时间线
        appendInfluence(lib, { kind: 'open', key, title: title.slice(0, 120), slug: key.slice(0, cut), session: sessionId })
        // 相关条目：BM25 候选，只给排序不给阈值——"像不像"由人看，不在这里裁决
        let related = []
        try {
          const others = collectDocs(lib).filter((d) => d.key !== key)
          const byId = new Map(others.map((d) => [d.key, d]))
          const idx = buildSimilarIndex(
            others.map((d) => ({ id: d.key, text: `${d.title} ${d.title} ${d.desc} ${d.tags.join(' ')}` })),
          )
          related = searchSimilar(idx, `${title} ${body.slice(0, 240)}`, 8)
            .slice(0, 4)
            .map((c) => byId.get(c.id))
            .filter(Boolean)
            .map((d) => ({ key: d.key, title: d.title, prior: d.prior }))
        } catch {
          related = []
        }
        return send({
          ok: true,
          key,
          title,
          type: String(row.meta.type ?? ''),
          prior: String(row.meta.prior ?? ''),
          status: String(row.meta.status ?? ''),
          body,
          related,
        })
      }

      // 检索质量：36 题固定用例。改打分前后点一下就知道涨没涨（留出集防自欺）。
      if (op === 'eval') {
        const baseline = q.get('baseline') === '1'
        const cases = loadCases()
        const docs = collectDocs(lib)
        const rows = evaluateCases(buildIndex(docs), cases, { baseline })
        const groups = {}
        for (const [name, list] of groupedRows(rows)) {
          // 失效组的成员本来就不进指标（metrics 会把它们滤掉），这里报条数，
          // 别报成 n:0 那种"看着像零题"的东西。
          if (name.startsWith('失效')) {
            groups[name] = { n: list.length, dead: true }
            continue
          }
          const m = metricsOf(list)
          groups[name] = { n: m.n, top1: m.top1, top3: m.top3, top5: m.top5, mrr: Number(m.mrr.toFixed(4)) }
        }
        // 失效题要单独摆出来：它们不进指标，但"用例指向的条目没了"这件事本身要看得见，
        // 否则停用一个包之后，检索数字会莫名其妙地永久偏低。
        const dead = rows.filter((r) => r.feasible === false).map((r) => ({ target: r.target, q: r.q, phrasing: r.phrasing, holdout: !!r.holdout }))
        return send({ ok: true, total: docs.length, cases: cases.length, feasible: cases.length - dead.length, baseline, groups, dead })
      }

      // 体检：lint 结果 + 来源分布，面板上一行就能看出库里有没有坏东西
      if (op === 'dashboard') {
        // 仪表盘数据。会话视图的标签页按需再收窄（事件里带 session），
        // 服务端不做过滤：切"本会话/全部"不该再打一次请求。
        return send({
          ok: true,
          ...buildDashboardData(lib, { session: String(q.get('session') ?? '') }),
          // 示例包可能没随包安装（精简发布），面板据此决定要不要显示「看示例」
          sample: Boolean(samplePackDir()),
        })
      }
      if (op === 'check') {
        const profile = q.get('profile') === 'deliver' ? 'deliver' : 'local'
        const rows = []
        // 只查"在用"的包：停用的包在 disabled/ 下，体检它们只会平白报一堆无所谓的错
        // 同一个目录只查一次：`local/local-okf` 与 `packs/local-okf` 并存时，
        // 两边各列一行会让体检行数、概念数都翻倍（面板上看着像多了一个包）。
        const seen = new Set()
        for (const r of [...listLocal(lib), ...listPacks(lib).filter((x) => x.enabled !== false)]) {
          if (!r.dir || !fs.existsSync(r.dir)) continue
          const realDir = fs.realpathSync(r.dir)
          if (seen.has(realDir)) continue
          seen.add(realDir)
          const { findings, stats } = lintDir(r.dir, { profile })
          rows.push({
            slug: r.slug,
            concepts: stats.concepts,
            fail: findings.filter((f) => f.level === 'FAIL').length,
            warn: findings.filter((f) => f.level === 'WARN').length,
            first: findings.find((f) => f.level === 'FAIL')?.message ?? null,
          })
        }
        const docs = collectDocs(lib)
        return send({
          ok: true,
          profile,
          packs: rows,
          fail: rows.reduce((a, b) => a + b.fail, 0),
          warn: rows.reduce((a, b) => a + b.warn, 0),
          concepts: docs.length,
          prior: {
            likely: docs.filter((d) => d.prior === 'likely').length,
            unlikely: docs.filter((d) => d.prior === 'unlikely').length,
            unknown: docs.filter((d) => !d.prior).length,
          },
        })
      }

      if (op === 'act') {
        // 动作必须带这个头：跨站请求设不了自定义头（会被预检挡住），
        // 所以一个 <img src=...> 或链接没法替你点"停用"。
        if (!hasActionHeader) return send({ ok: false, text: '缺少动作头' }, 403)
        const action = String(q.get('op2') ?? '')
        const slug = String(q.get('slug') ?? '')
        let text = ''
        if (action === 'enable' || action === 'disable') {
          const r = setEnabled(lib, slug, action === 'enable')
          text = `${r.slug} 已${r.enabled ? '启用（packs/）' : '停用（disabled/）'}`
        } else if (action === 'adopt') {
          const r = adoptDownload({ root: lib, slug })
          text = r.ok ? `${r.slug} 已采用，进入扫描范围` : `${r.slug} 没过导入闸门，放进 disabled/`
        } else if (action === 'drop') {
          const r = removeDownload({ root: lib, slug })
          return send({ ok: true, text: r.text, undo: { id: r.trash, label: `撤销删除 ${r.slug}` } })
        } else if (action === 'restore') {
          const id = String(q.get('id') ?? '')
          const r = restoreTrash({ root: lib, id })
          text = `${r.slug} 已放回下载区`
        } else if (action === 'notes') {
          const row = findAny(slug)
          if (!row) return send({ ok: false, text: `没有这个包：${slug}` }, 404)
          const r = reconcileNotes({ root: row.dir, notesDir: cfg.notesDir, apply: false })
          return send({ ok: true, text: describeNotes(r) })
        } else if (action === 'collect') {
          const r = collectPack({ root: lib, srcDir: path.join(libraryPaths(lib).local, slug), slug })
          text = r.deduped ? `${r.slug} 已经在库里` : `已收进库：${r.slug}`
        } else if (action === 'get') {
          const cat = await loadCatalog({ root: lib })
          const entry = findCatalogEntry(cat.bundles, slug)
          if (!entry) return send({ ok: false, text: `目录里没有：${slug}` }, 404)
          const r = await downloadPack({ root: lib, slug: entry.slug, source: entry.repo })
          text = r.ok ? `已下载 ${r.slug}，在「待采用」里` : `${r.slug} 下载了，但导入检查没过（采用时会被拦下）`
        } else if (action === 'add-git') {
          const url = String(q.get('url') ?? '').trim()
          if (!url) return send({ ok: false, text: '缺少仓库地址' }, 400)
          const r = installPack({ root: lib, source: url })
          text = r.ok ? `已装入 ${r.slug}（在用）` : `装入 ${r.slug} 但没过导入闸门，放进 disabled/`
        } else if (action === 'open') {
          const which = String(q.get('which') ?? 'lib')
          const paths = libraryPaths(lib)
          let dir = { lib: paths.root, local: paths.local, downloads: paths.downloads, packs: paths.packs, disabled: paths.disabled }[which]
          if (!dir) return send({ ok: false, text: '未知目录' }, 400)
          const opened = await openInFileManager(dir)
          text = opened.ok ? `已打开 ${dir}` : `打不开文件管理器：${opened.error}（目录：${dir}）`
        } else if (action === 'recall') {
          const on = q.get('on') === '1'
          if (!sessionId) return send({ ok: false, text: '缺少会话 id' }, 400)
          setRecall(lib, sessionId, on)
          text = on ? '召回：开（每次请求多约 57 token）' : '召回：关（0 token）'
        } else {
          return send({ ok: false, text: `未知动作：${action}` }, 400)
        }
        return send({ ok: true, text })
      }

      return send({ ok: false, text: `未知路径：${op}` }, 404)
    } catch (e) {
      return send({ ok: false, text: String(e?.message ?? e) }, 500)
    }
  }

  // 没有 web 宿主（纯 CLI）时这段就不存在：ctx.inject 是可选依赖的标准写法，
  // 服务缺席不会拦住插件加载。测试里的假 ctx 没有这个方法，所以判一下。
  ctx.inject?.(['webServer'], (webCtx) => {
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/viz',
        resource: async (request) => {
          const url = new URL(request.url)
          const key = url.pathname.replace(/^\/okf\/viz\/?/, '').replace(/\/+$/, '')
          // 两种寻址：库里的包用包名（slug 是 kebab-case，拼不出 ..），
          // 对话产出用登记过的哈希——它没有名字，也不该让 URL 带路径。
          // 多库时地址要带 `?library=`，否则看的是另一个库里的同名包。
          return withLibrary(url.searchParams.get('library'), () => {
            const dir = vizRoots.get(key) ?? packDir(key)
            if (!dir) {
              return new Response('这个目录没有登记过可视化', {
                status: 404,
                headers: { 'content-type': 'text/plain; charset=utf-8' },
              })
            }
            return vizResponse(dir, path.basename(dir))
          })
        },
      }),
    )
    // 示例包：装完就能看的那份，不经过库、不花 token。
    // 单独一条路由而不是塞进 /okf/viz/<slug>：slug 是库里的包名，用户完全可能
    // 就叫 demo；把保留名塞进同一个命名空间，等于替用户占了一个名字。
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/sample',
        resource: async () => {
          const dir = samplePackDir()
          if (!dir) {
            return new Response('没有随包安装的示例知识库', {
              status: 404,
              headers: { 'content-type': 'text/plain; charset=utf-8' },
            })
          }
          return vizResponse(dir, 'Agent Engineering 示例')
        },
      }),
    )
    // 仪表盘：库的构成 + "知识被用过"的记录。和示例页一样是独立页面：
    // 侧边栏那一条窄栏放不下这些，也不该把面板挤成信息墙。
    // DEPRECATED（P5）：新面板已原生化（项目/案例/理论/检索/关系），不再引用此页；
    // 路由与 viewer/dash.* 保留一版兼容旧书签，下一版再随测试一起删。
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/dash',
        resource: async (request) => {
          const lib = currentLib()
          const session = String(new URL(request.url).searchParams.get('session') ?? '')
          const html = renderDashboardHtml(buildDashboardData(lib, { session }))
          return new Response(html, {
            headers: {
              'content-type': 'text/html; charset=utf-8',
              'cache-control': 'no-store',
              'x-content-type-options': 'nosniff',
              'content-security-policy':
                "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:",
            },
          })
        },
      }),
    )
    // 设计令牌：GUI 里的面板与独立页面共用同一份变量表，免得三套皮肤各走各的。
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/tokens.css',
        resource: async () =>
          new Response(fs.readFileSync(path.join(fileURLToPath(new URL('./viewer', import.meta.url)), 'tokens.css'), 'utf8'), {
            headers: {
              'content-type': 'text/css; charset=utf-8',
              'cache-control': 'no-store',
            },
          }),
      }),
    )
    // 面板的数据/动作通道（见 libApi）：写操作要带 x-scribe 头
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/lib',
        resource: libApi,
      }),
    )
    // 网络面板 API（P5）：单个处理器分派 GET/POST，只有前缀注册归 index.js；
    // 传入 withLibrary/getLibraries 让 ?library= 走同一套 AsyncLocalStorage 切库。
    // 必须注册为 raw handler（不是 resource）：DSH resource 路由只答 GET/HEAD，
    // POST 会在到达 netHandler 之前被宿主 405 掉，POST /okf/net/overlay 将永远不可达。
    // createNetHttpHandler 把 node req/res 适配成 Fetch Request/Response，分派逻辑不变。
    const netHandler = createNetHandler({
      getLib: currentLib,
      withLibrary: (ref, fn) => withLibrary(ref, fn),
      getLibraries: () => libraries(),
      getConfig: () => cfg,
      pluginVersion: PLUGIN_VERSION,
      // 记忆面板（/okf/net/memory）：service 已在 apply 开头初始化；用 getter 传，初始化失败时得到 null → 503。
      // actor 由 handler 按配置 userName 固定为 human:<userName>；请求体不能自带。
      memoryService: () => memoryService,
      userName: () => cfg.userName,
    })
    const netHttpHandler = createNetHttpHandler(netHandler)
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/net',
        handler: netHttpHandler,
      }),
    )
    // 蛛网页条目页（P6，只读）：GET/HEAD /okf/entry?ref=…&project=…&library=…。
    // 只渲染 HTML：不写文件、不记 activity、不要求 x-scribe；渲染逻辑在 src/net/entry.js。
    const entryHandler = createEntryHandler({
      getLib: currentLib,
      withLibrary: (ref, fn) => withLibrary(ref, fn),
      getConfig: () => cfg,
    })
    webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix',
        path: '/okf/entry',
        resource: async (request) => entryHandler(request),
      }),
    )
    try {
      webOrigin = webCtx.webServer.getOrigin()
    } catch {
      webOrigin = null
    }
  })

  // 今日额度的口径：库级，不是包级。
  // 账本按产出目录记（每个工作区一份），但"今天花了多少"要把库里所有产出目录加起来——
  // 否则换个工作区就又能花满一份，上限等于没有。
  const insideOf = (child, parent) => {
    const rel = path.relative(path.resolve(parent), path.resolve(child))
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
  }
  // 产出目录在库里的 local/ 下 → 今日额度按整库算；在库外（bundleDir 指到别处）→ 只算它自己。
  // 后一种情况是测试和"产出放在任意目录"的用法，不该被用户库的历史用量牵连。
  const ledgerRoots = (extra) => {
    const lib = currentLib()
    if (!extra || !insideOf(extra, libraryPaths(lib).local)) return extra ? [extra] : []
    const local = libraryPaths(lib).local
    const out = []
    try {
      for (const e of fs.readdirSync(local, { withFileTypes: true })) {
        if (e.isDirectory() && !e.name.startsWith('.')) out.push(path.join(local, e.name))
      }
    } catch {
      // 库还没建：没有账本，也就没有已用量
    }
    if (!out.includes(extra)) out.push(extra)
    return out
  }
  const dayLedger = (extra) => sumUsage(ledgerRoots(extra))
  // 放宽过的上限存在 <库>/.state/budget.json：用户的配置文件不该被插件改。
  // 只有产出在库里时才读它——库外的产出（测试、临时目录）读的是另一套库，串味没道理。
  const overridePath = (lib) => libraryPaths(lib).state
  const capsFor = (bundleDir) => {
    const lib = currentLib()
    // 库是显式配的，或者产出就在这个库里 → 认这个库的放宽记录。
    // 两者都不是（测试、临时目录）→ 不读，免得把真实用户库的额度串进来。
    const explicit = typeof cfg.libraryDir === 'string' && cfg.libraryDir.trim() !== ''
    const inside = insideOf(bundleDir, libraryPaths(lib).root)
    return capsOf(cfg, explicit || inside ? readOverride(overridePath(lib)) : {})
  }

  // 预算错误要带"哪个额度、用了多少、上限多少"。
  // 以前只抛一句"预算已用完"，面板只能说"预算用完，这次停下了"——
  // 用户既不知道是哪条上限，也不知道差多少、该放宽到多少。
  const budgetError = ({ scope, used, cap, hint }) => {
    const e = new Error(hint)
    e.code = 'E_BUDGET'
    e.scope = scope
    e.used = used
    e.cap = cap
    return e
  }

  const callModel = async (prompt) => {
    const caps = capsFor(activeRoot)
    const today = dayLedger(activeRoot)
    const usedToday = tokensOf(today)
    if (caps.day > 0 && usedToday >= caps.day) {
      // E_BUDGET：调用方据此"整次运行停下"，而不是当成这一段有毒去重试。
      throw budgetError({
        scope: 'day',
        used: usedToday,
        cap: caps.day,
        hint: `今日额度已用完（${humanTokens(usedToday)}/${humanTokens(caps.day)}，${today.date} 内不再调用模型）`,
      })
    }

    let text = ''
    let usage = null
    let finishKind = null
    for await (const chunk of ctx.llm.stream({
      provider: cfg.provider,
      model: cfg.model,
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
    })) {
      if (chunk?.type === 'text-delta') text += chunk.text ?? ''
      else if (chunk?.type === 'usage' && chunk.usage) usage = chunk.usage
      else if (chunk?.type === 'finish') {
        finishKind = finishKindOf(chunk.reason)
        if (finishKind === 'error' || finishKind === 'aborted') {
          const f = chunk.reason?.failure
          const detail = f ? `（${f.code ?? ''} ${f.message ?? ''}）` : ''
          throw new Error(`模型调用结束于 ${finishKind}${detail}`)
        }
      }
    }

    // 没有 usage 块也要计数：至少知道这一次运行调了几次模型
    runUsage.calls++
    if (usage) {
      runUsage.inputTokens += Number(usage.inputTokens ?? 0)
      runUsage.outputTokens += Number(usage.outputTokens ?? 0)
    }
    if (caps.run > 0 && tokensOf(runUsage) > caps.run) {
      throw budgetError({
        scope: 'run',
        used: tokensOf(runUsage),
        cap: caps.run,
        hint: `单次运行额度用完（${humanTokens(tokensOf(runUsage))}/${humanTokens(caps.run)}）`,
      })
    }
    if (!text.trim()) throw new Error(`模型没有返回文本${finishKind ? `（结束于 ${finishKind}）` : ''}`)
    return text
  }

  // 命令与自动触发共用同一条路，唯一区别是"结果给谁看"
  const sessionIdOf = (agent) => String(agent?.session?.id ?? agent?.sessionId ?? 'default')

  // 子代理也会触发 agent/created，它们的讨论不该进包。
  // 权威位置是会话头里的 delegationDepth（持久化过，重启/恢复后仍是子代理），
  // 不是 session.delegationDepth——那个字段不存在，以前读它等于永远判断成"不是子代理"。
  const delegationDepthOf = (agent) =>
    Number(agent?.session?.header?.delegationDepth ?? agent?.session?.delegationDepth ?? 0) || 0

  const isSubagent = (agent) => delegationDepthOf(agent) > 0

  // 子 agent 的定向提示：DSH 允许按 agent 作用域注册提示词段（同名会遮蔽全局段），
  // 所以每个子 agent 看到的库入口可以不一样，而不用改 DSH 本身。
  //
  // 为什么在 agent/created 里注册：那一刻能拿到 agent.ctx，且注册会随 agent 销毁一起撤掉。
  // 为什么匹配要缓存：系统提示词是稳定前缀，内容每步都变会把前缀缓存全废掉。
  ctx.effect(() => {
    // 关掉这个功能时连监听都不挂：订阅本身也是成本（每个 agent 创建都要过一遍回调）
    if (cfg.subagentHints === false) return () => {}
    const off = ctx.on?.('agent/created', ({ agent } = {}) => {
      if (!agent || !isSubagent(agent)) return
      const actx = agent.ctx
      if (!actx?.systemPrompt?.section || typeof actx.effect !== 'function') return
      let hintText = null
      let attempts = 0
      const text = () => {
        if (hintText) return hintText
        // 头几次组装时任务消息可能还没落进会话：试几次，之后认命用全局地图
        if (attempts >= 5) return ''
        attempts += 1
        try {
          const turns = turnsFromSession(agent.session)
          const task = turns.find((x) => x.role === 'user')?.text ?? ''
          const lib = currentLib()
          const askPath = path.join(fileURLToPath(new URL('./tools/ask.mjs', import.meta.url)))
          const hint = buildSubagentHint({ lib, task, askPath })
          if (hint) hintText = hint.text
        } catch {
          // 匹配失败就当没有：宁可回退到全局地图，也不要给子 agent 一段错的入口
        }
        return hintText ?? ''
      }
      actx.effect(() => {
        const offHint = actx.systemPrompt.section({
          name: 'scribe:library',
          order: 900,
          interpolate: false,
          text,
        })
        // 命中之后全库地图就是重复信息：330 token 换一句"库有哪些包"不值。
        // 没命中时保持原样（返回 mapText），子 agent 至少还知道库在哪。
        const offMap = actx.systemPrompt.section({
          name: 'scribe:library-map',
          order: 899,
          interpolate: false,
          text: () => (hintText ? '' : mapText),
        })
        return () => {
          try { offHint?.() } catch { /* 已经撤过 */ }
          try { offMap?.() } catch { /* 已经撤过 */ }
        }
      })
    })
    return () => off?.()
  })

  // 锁文件跟着库走：配置同一个库的两个进程，锁也在同一个地方。
  const lockRootOf = () => path.join(libraryPaths(currentLib()).state, 'locks')

  const notesHint = (r) => {
    const notes = r.projection?.ok?.find((p) => p.name === 'notes')?.detail
    if (!notes) return ''
    const more = []
    if (notes.updated) more.push(`${notes.updated} 条冷层变了（笔记没被动过，已更新）`)
    if (notes.edited) more.push(`${notes.edited} 条你改过（没动）`)
    if (notes.gone) more.push(`${notes.gone} 条冷层已移除（笔记保留）`)
    return `\n笔记 ${notes.written} 条新写、${notes.kept} 条保留原样 → ${notes.dir}${more.length ? `\n${more.join('；')}` : ''}`
  }

  // 冷热对账的说人话版本。命令和面板共用一份，避免两处口径不一样。
  const LABELS = [
    ['written', '待补', '笔记里还没有，下次运行补上'],
    ['updated', '冷层变了', '笔记没被动过，下次运行更新'],
    ['edited', '你改过', '内容和记录不一致，程序不碰'],
    ['gone', '冷层已移除', '笔记保留，删不删你定'],
    ['claimed', '认领', '内容正好是我们会写的，收进记录'],
  ]
  const describeNotes = (r) => {
    const head = '笔记对账（只看不写）'
    const lines = []
    for (const [key, label, why] of LABELS) {
      const list = r.states?.[key] ?? []
      if (!list.length) continue
      lines.push(`${label} ${list.length} 条（${why}）`)
      for (const rel of list.slice(0, 8)) lines.push(`  · ${rel}`)
      if (list.length > 8) lines.push(`  · …还有 ${list.length - 8} 条`)
    }
    if (!lines.length) lines.push('冷层和笔记一致，没有要处理的。')
    return `${head}\n${lines.join('\n')}\n目录：${r.dir}`
  }

  const runOnce = async (agent, { maxSegments = 0 } = {}) => {
    if (isSubagent(agent)) return { ok: false, reason: 'subagent' }
    const root = rootFor(agent, { migrate: true })
    const turns = turnsFromSession(agent?.session)
    if (!turns.length) return { ok: false, reason: 'no-messages' }
    runUsage = { calls: 0, inputTokens: 0, outputTokens: 0 }
    activeRoot = root
    try {
      const result = await runPipeline({
        events: turns,
        bundleDir: root,
        callModel,
        sessionId: sessionIdOf(agent),
        runId: `run-${Date.now()}`,
        config: { ...cfg, bundleTitle: path.basename(root), maxSegments },
        // 锁放在库的状态目录里：同一台机器上的两个 dsh 进程看的是同一个地方
        lockRoot: lockRootOf(),
      })
      // 成果记录：这次蒸馏从本会话里产出了哪几条。
      // 召回是"花掉的钱"，这里是"做出来的东西"——标签页默认只给人看后者。
      if (result?.ok && !result.skipped) {
        const written = Array.isArray(result.applied?.written) ? result.applied.written : []
        appendInfluence(currentLib(), {
          kind: 'distill',
          session: sessionIdOf(agent),
          segments: result.segments ?? 0,
          partial: Boolean(result.partial),
          written: written.map((p) => String(p).replace(/\.md$/, '')).slice(0, 60),
        })
      }
      return result
    } finally {
      // 失败了也要记账：钱已经花了
      if (runUsage.calls) addUsage(root, runUsage)
    }
  }

  // ── 命令辅助（P3/P4 新子命令） ─────────────────────────────────────
  const bindableSession = (agent) => {
    const s = agent?.session
    if (!s || typeof s !== 'object') return null
    if (typeof s.id === 'string' && s.id.trim()) return s
    if (s.header && typeof s.header.id === 'string' && s.header.id.trim()) return s
    if (s.session && typeof s.session.id === 'string' && s.session.id.trim()) return s
    return null
  }
  const cmdCwd = (agent) => {
    const c = agent?.session?.header?.cwd
    return typeof c === 'string' && c ? c : process.cwd()
  }
  const cmdRoot = (agent, rootArg) => {
    const cwd = cmdCwd(agent)
    if (rootArg) return path.resolve(cwd, rootArg)
    return findProjectRoot(cwd, cfg.cobwebDir)
  }
  const cmdValue = (args, name) => {
    const i = args.indexOf(name)
    return i >= 0 ? String(args[i + 1] ?? '') : ''
  }
  const cmdPositionals = (args) => {
    const out = []
    const valueFlags = ['--root', '--name', '--id', '--kind', '--note', '--evidence', '--scope', '--case', '--source-url', '--include', '--by']
    for (let i = 0; i < args.length; i++) {
      const a = args[i]
      if (a.startsWith('--')) {
        if (valueFlags.includes(a)) i++
        continue
      }
      out.push(a)
    }
    return out
  }
  // overlay 的 scope：优先当前项目端；否则取命令所指端（case/theory/project）；都无返回 null。
  const overlayScopeFor = (refs, agent) => {
    const cwd = cmdCwd(agent)
    const session = bindableSession(agent)
    let cur = null
    try {
      cur = resolveProject({ session, cwd })
    } catch {
      cur = null
    }
    const parsed = refs
      .filter(Boolean)
      .map((raw) => ({ raw, p: parseRef(raw) }))
      .filter((x) => x.p.ok && x.p.type !== 'url' && x.p.type !== 'legacy')
    const curPid = cur?.project?.project_id ?? null
    const mk = (kind, id, project) => ({ kind, id, project: project ?? cur?.project ?? null })
    if (curPid && parsed.some((x) => x.p.kind === 'project' && x.p.project_id === curPid)) return mk('project', curPid, cur.project)
    for (const x of parsed) {
      if (x.p.kind === 'case') return mk('case', x.p.case_id)
      if (x.p.kind === 'theory') return mk('theory', x.p.pack)
    }
    const proj = parsed.find((x) => x.p.kind === 'project')
    if (proj) {
      let res = null
      try {
        res = resolveProject({ explicit: proj.p.project_id, session, cwd })
      } catch {
        res = null
      }
      return mk('project', proj.p.project_id, res?.project ?? null)
    }
    if (curPid) return mk('project', curPid, cur.project)
    return null
  }
  const overlayCtxFor = (scopeInfo) => ({
    libraryDir: currentLib(),
    ...(scopeInfo?.project?.root ? { project: { project_id: scopeInfo.project.project_id, root: scopeInfo.project.root } } : {}),
  })
  const overlayPin = async (agent, ref, op) => {
    const scopeInfo = overlayScopeFor([ref], agent)
    if (!scopeInfo) return { kind: 'error', text: 'E_ARGS 找不到可挂 overlay 的对象：先 /cobweb project use 或在项目根执行，或指向 case:/theory: 引用' }
    try {
      const r = await appendOverlayOp({ scope: { kind: scopeInfo.kind, id: scopeInfo.id }, op, node: ref, by: `human:${cfg.userName}`, ctx: overlayCtxFor(scopeInfo) })
      return { kind: 'success', text: `overlay(${scopeInfo.kind}:${scopeInfo.id}) ${op} ${ref}：${r.changed ? '已写入' : '无变化'}\n只写 overlay，不改项目/证据/basis。` }
    } catch (e) {
      return { kind: 'error', text: `${e?.code ?? 'E_OVERLAY'} ${e?.message ?? e}` }
    }
  }

  const commands = {
    lint(agent, rest) {
      const root = rootFor(agent)
      const profile = String(rest ?? '').trim() === 'deliver' ? 'deliver' : 'local'
      const { findings, stats } = lintDir(root, { profile })
      if (!findings.length) return { kind: 'success', text: `0 FAIL / 0 WARN，${stats.concepts} 个概念。` }
      const lines = findings.slice(0, 10).map((f) => `[${f.level}] ${f.file}: ${f.message}`)
      return { kind: findings.some((f) => f.level === 'FAIL') ? 'error' : 'success', text: lines.join('\n') }
    },

    // 翻库：agent/人都不用记路径。实现在 src/search.js，与 tools/ask.mjs、评测同一份。
    ask(agent, rest) {
      const q = String(rest ?? '').trim()
      if (!q) return { kind: 'error', text: '用法：/cobweb ask <主题或问题>' }
      const docs = collectDocs(libDir)
      if (!docs.length) return { kind: 'error', text: `库里没有概念：${libDir}/packs` }
      const { hits } = search(buildIndex(docs), q, { top: 20 })
      // 命令路径也记一笔：面板、CLI、命令三条入口都要进同一本账，
      // 否则"翻库次数"只反映其中一条路，看板会长期偏低。
      appendInfluence(libDir, { kind: 'ask', source: 'command', session: sessionIdOf(agent), q, hits: hits.map((h) => hitBrief(h.doc)) })
      // 新账本只记一行 search（source=command；不调 cobweb_find，避免双记）。
      appendActivity({ kind: 'search', source: 'command', scope: 'all', query: q, refs: hits.map((h) => h.doc.key).filter(Boolean).slice(0, 20) })
      if (!hits.length) return { kind: 'success', text: `「${q}」没有命中。库里 ${docs.length} 条，换个更具体的词（方法名、任务名、约束名）。` }
      const lines = hits.map(({ doc }) => {
        const tag = doc.prior === 'unlikely' ? '实测 ' : doc.prior === 'likely' ? '先验·档案 ' : ''
        return `· ${tag}[${doc.type}] ${doc.title}  —  ${doc.key}`
      })
      return { kind: 'success', text: `「${q}」→ 命中 ${hits.length}/${docs.length} 条\n${lines.join('\n')}` }
    },

    // 检索质量：固定 36 题，改打分后跑这个就能看出涨跌，留出集防自欺。
    eval(agent, rest) {
      const verbose = String(rest ?? '').includes('--verbose')
      const baseline = String(rest ?? '').includes('--baseline')
      const cases = loadCases()
      const index = buildIndex(collectDocs(libDir))
      const rows = evaluateCases(index, cases, { baseline })
      const table = formatTable(rows)
      const dead = rows.filter((r) => r.feasible === false)
      const missed = verbose ? rows.filter((r) => r.feasible !== false && (!r.rank || r.rank > 5)) : []
      return {
        kind: 'success',
        text:
          `检索评测：${cases.length - dead.length}/${cases.length} 题有效 / ${index.docs.length} 条概念${baseline ? '（旧公式）' : ''}\n${table}` +
          (dead.length ? `\n\n失效用例（目标已不在库里，不计入指标；包里改过名或停用过就重写这几题）：\n` + dead.map((r) => `- ${r.target}  ←「${r.q}」`).join('\n') : '') +
          (missed.length ? `\n\n未进 Top5：${missed.length} 题\n` + missed.map((r) => `- rank=${r.rank ?? 'MISS'} ${r.q}`).join('\n') : ''),
      }
    },

    // 重建库地图（加了包、改了条目之后；插件启动时也会自动重建一次）
    map() {
      const r = writeMap({ lib: libDir, askPath, file: mapFile })
      return { kind: 'success', text: `库地图已重建（${r.text.length} 字符）→ ${r.file}\n${r.text.split('\n')[2] ?? ''}` }
    },

    status(agent) {
      const root = rootFor(agent)
      const { concepts } = loadBundle(root)
      const u = dayLedger(root)
      const caps = capsFor(root)
      const cap = (n) => (n > 0 ? humanTokens(n) : '不限')
      return {
        kind: 'success',
        text: [
          `${concepts.size} 个概念`,
          `今日 token ${humanTokens(tokensOf(u))}（上限 ${cap(caps.day)}）· 单次上限 ${cap(caps.run)} · 模型 ${cfg.provider}/${cfg.model}`,
          `包目录：${root}`,
          `召回：${recallOn(libDir, sessionIdOf(agent)) ? '开（每请求约 57 token）' : '关（0 token）'}`,
          `本地状态：${localRoot(root)}（不在包里，不随包交付）`,
        ]
          .filter(Boolean)
          .join('\n'),
      }
    },

    // 知识库：装包、弃用、把本地产出收进库。
    // 这里不解释"怎么用"——用是 agent 自己读 packs/ 里的事实，不该经过这个命令。
    async lib(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      const [op = 'list', ...args] = parts
      const lib = currentLib()
      const root = rootFor(agent)

      if (op === 'list') {
        const rows = listPacks(lib)
        const pointer = readManifest(lib).pointer
        if (!rows.length) {
          return { kind: 'success', text: `库是空的：${lib}\n/cobweb lib add <git 地址> [仓库内子目录] 装一个。` }
        }
        const line = (r) => {
          const mark = r.enabled ? '✔' : '✘'
          const ver = r.version ? `v${r.version}` : '未声明版本'
          const t = Object.entries(r.tiers)
            .filter(([, n]) => n > 0)
            .map(([k, n]) => `${k} ${n}`)
            .join(' / ')
          return `${mark} ${r.slug}  ${ver}  ${r.concepts} 条  ${t || '空包'}${r.mismatch ? '  [账本与位置不一致]' : ''}`
        }
        return {
          kind: 'success',
          text: [
            `库：${lib}`,
            ...rows.map(line),
            '',
            `扫描范围只有 ${path.join(lib, 'packs')}；弃用的在 disabled/，物理上读不到。`,
            pointer ? `指针：${pointer}` : '指针：未设置（默认库由 libraryDir / DSH_OKF_LIB 决定，可在 profile 或 cordis 配置）',
          ].join('\n'),
        }
      }

      if (op === 'add') {
        const [source, subpath] = args
        if (!source) return { kind: 'error', text: '用法：/cobweb lib add <git 地址或本地目录> [仓库内子目录]' }
        const r = installPack({ root: lib, source, subpath: subpath ?? '' })
        if (r.ok) return { kind: 'success', text: `已装入 ${r.slug} → ${r.dir}\n它已经在扫描范围里，agent 读得到。` }
        const first = r.findings.slice(0, 3).map((f) => `[${f.level}] ${f.file}: ${f.message}`)
        return {
          kind: 'error',
          text: `装入 ${r.slug} 但没过导入闸门，已放进 disabled/（不会被扫到）：\n${first.join('\n')}`,
        }
      }

      if (op === 'enable' || op === 'disable') {
        const [slug] = args
        if (!slug) return { kind: 'error', text: `用法：/cobweb lib ${op} <包名>` }
        const r = setEnabled(lib, slug, op === 'enable')
        const where = r.enabled ? 'packs/（扫描范围）' : 'disabled/（物理隔离）'
        return { kind: 'success', text: `${r.slug} 现在在 ${where}${r.changed ? '' : '（本来就在那儿）'}` }
      }

      if (op === 'collect') {
        // 收的是本地产线那一份（<库>/local/local-okf），不是当前工作区。
        // 以前默认 cwd 的 basename，于是包里出现了一条"工作区名"的条目。
        const slug = args[0] ?? localSlugOf()
        const r = collectPack({ root: lib, srcDir: path.join(libraryPaths(lib).local, slug), slug })
        if (r.deduped) return { kind: 'success', text: `这个包已经在库里了：${r.slug}` }
        if (r.ok) return { kind: 'success', text: `已收进库：${r.slug} → ${r.dir}` }
        const first = r.findings[0]
        return {
          kind: 'error',
          text: `收进库没过导入闸门，已放进 disabled/：${first ? `${first.file}: ${first.message}` : ''}`,
        }
      }

      // 冷热对账：只报告。要真补，跑一次 /cobweb run（投影本来就是那次运行的一部分）。
      if (op === 'notes') {
        const r = reconcileNotes({ root, notesDir: cfg.notesDir, apply: false })
        return { kind: 'success', text: `${describeNotes(r)}\n\n这里只对账，不改笔记；入库成功后会自动把冷层投影到笔记。` }
      }

      if (op === 'json') {
        // 面板用的结构化视图。和 list 同源，只是给人以外的读者。
        const rows = listPacks(lib)
        const st = readRecall(lib)
        const sid = sessionIdOf(agent)
        const produced = loadBundle(root)
        const stt = readState(root)
        return {
          kind: 'success',
          text: JSON.stringify({
            library: lib,
            recall: { on: recallOn(lib, sid), default: st.default, sessions: st.sessions },
            produce: {
              path: root,
              concepts: produced.concepts.size,
              runs: stt.runs,
              updatedAt: stt.updatedAt,
            },
            packs: rows.map((r) => ({
              slug: r.slug,
              version: r.version,
              concepts: r.concepts,
              tiers: r.tiers,
              enabled: r.enabled,
              description: r.description ?? null,
              title: r.title ?? null,
            })),
            local: listLocal(lib).map((r) => ({
              slug: r.slug,
              version: r.version,
              concepts: r.concepts,
              tiers: r.tiers,
              description: r.description ?? null,
              title: r.title ?? null,
            })),
            downloads: listDownloads(lib).map((r) => ({
              slug: r.slug,
              version: r.version,
              concepts: r.concepts,
              tiers: r.tiers,
              description: r.description ?? null,
              title: r.title ?? null,
            })),
          }),
        }
      }

      if (op === 'recall') {
        const sid = sessionIdOf(agent)
        const arg = String(args[0] ?? '').toLowerCase()
        if (arg === 'default') {
          const v = String(args[1] ?? '').toLowerCase()
          if (v !== 'on' && v !== 'off') return { kind: 'error', text: '用法：/cobweb lib recall default on|off' }
          setRecallDefault(lib, v === 'on')
          return { kind: 'success', text: `全局默认召回：${v === 'on' ? '开' : '关'}（新会话按这个走）` }
        }
        if (arg === 'on' || arg === 'off') {
          setRecall(lib, sid, arg === 'on')
          return {
            kind: 'success',
            text:
              arg === 'on'
                ? '召回：开。之后每次请求多约 57 token（缓存命中），模型能看到库的位置。'
                : '召回：关。这一段不再进上下文，本会话 0 token。',
          }
        }
        const st = readRecall(lib)
        return {
          kind: 'success',
          text: `本会话召回：${recallOn(lib, sid) ? '开' : '关'}（全局默认 ${st.default ? '开' : '关'}）\n用法：/cobweb lib recall on|off · /cobweb lib recall default on|off`,
        }
      }

      // ---- 目录：发现 → 下载 → 采用，三个显式动作 ----
      if (op === 'catalog') {
        const q = args.join(' ')
        const cat = await loadCatalog({ root: lib })
        const rows = searchCatalog(cat.bundles, q, 12)
        return {
          kind: 'success',
          text: JSON.stringify({
            total: cat.total,
            cachedAt: cat.at,
            fromCache: cat.fromCache,
            query: q,
            rows: rows.map((b) => ({
              slug: b.slug,
              name: b.name,
              description: b.description,
              stars: b.stars,
              version: b.version,
              license: b.license,
              conformant: b.conformant,
              repo: b.repo,
            })),
          }),
        }
      }

      if (op === 'get') {
        const [slug, subpath] = args
        if (!slug) return { kind: 'error', text: '用法：/cobweb lib get <目录里的 slug> [仓库内子目录]' }
        const cat = await loadCatalog({ root: lib })
        const entry = findCatalogEntry(cat.bundles, slug)
        if (!entry) return { kind: 'error', text: `目录里没有：${slug}` }
        try {
          const r = downloadPack({ root: lib, slug: entry.slug, source: entry.repo, subpath: subpath ?? '' })
          const msg = [
            `已下载 ${r.slug} → downloads/（还没启用）`,
            `${r.concepts ?? ''}${r.findings?.length ? `，导入检查有 ${r.findings.length} 条提示` : ''}`,
          ]
            .filter(Boolean)
            .join('')
          return { kind: r.ok ? 'success' : 'error', text: msg }
        } catch (e) {
          return { kind: 'error', text: `下载失败：${String(e?.message ?? e)}（有些仓库的包在子目录里，用 /cobweb lib get ${slug} <子目录> 再试）` }
        }
      }

      if (op === 'adopt') {
        const [slug] = args
        if (!slug) return { kind: 'error', text: '用法：/cobweb lib adopt <下载区里的包名>' }
        const r = adoptDownload({ root: lib, slug })
        return {
          kind: r.ok ? 'success' : 'error',
          text: r.ok
            ? `${r.slug} 已启用（packs/），在扫描范围里了`
            : `${r.slug} 没过导入闸门，放进 disabled/：${r.fails?.[0]?.message ?? ''}`,
        }
      }

      if (op === 'drop') {
        const [slug] = args
        if (!slug) return { kind: 'error', text: '用法：/cobweb lib drop <下载区里的包名>' }
        const r = removeDownload({ root: lib, slug })
        return { kind: 'success', text: `${r.text}；撤销：/cobweb lib undo ${r.trash}` }
      }

      // 删除进回收站，撤销是一次移动。列出来是为了"手滑之后还找得到那个 id"。
      if (op === 'trash') {
        const rows = listTrash({ root: lib })
        if (!rows.length) return { kind: 'success', text: '回收站是空的' }
        const lines = rows.map((r) => `- ${r.id}（${r.slug}，删于 ${r.at.slice(0, 16).replace('T', ' ')}）`)
        return { kind: 'success', text: `回收站里 ${rows.length} 项：\n${lines.join('\n')}\n\n放回去：/cobweb lib undo <id>` }
      }

      if (op === 'undo' || op === 'restore') {
        const [id] = args
        if (!id) return { kind: 'error', text: '用法：/cobweb lib undo <回收站里的 id>（用 /cobweb lib trash 看 id）' }
        const r = restoreTrash({ root: lib, id })
        return { kind: 'success', text: `${r.slug} 已放回下载区，点「采用」才会进扫描范围` }
      }

      // 展开一个包看细节：概念清单 + 信任层。面板的"详情"用它，避免一次传整个库。
      if (op === 'show') {
        const [slug] = args
        if (!slug) return { kind: 'error', text: '用法：/cobweb lib show <包名>' }
        const all = [...listPacks(lib), ...listLocal(lib), ...listDownloads(lib)]
        const row = all.find((r) => r.slug === slug)
        if (!row) return { kind: 'error', text: `没有这个包：${slug}` }
        appendActivity({ kind: 'open', source: 'command', scope: 'all', refs: [`${row.slug}/index.md`] })
        const loaded = loadBundle(row.dir)
        const concepts = [...loaded.concepts].map(([id, { meta }]) => ({
          id,
          title: String(meta.title ?? id),
          type: String(meta.type ?? ''),
          status: String(meta.status ?? 'stable'),
          tier: tierOf(meta),
          description: String(meta.description ?? ''),
        }))
        return {
          kind: 'success',
          text: JSON.stringify({
            slug: row.slug,
            dir: row.dir,
            folder: row.folder ?? 'packs',
            version: row.version,
            title: row.title ?? null,
            description: row.description ?? null,
            concepts,
          }),
        }
      }

      // 在文件管理器里打开：用户想自己往里扔文件
      if (op === 'open') {
        const which = String(args[0] ?? 'packs')
        const p = libraryPaths(lib)
        const dir = { local: p.local, downloads: p.downloads, packs: p.packs, disabled: p.disabled, lib: p.root }[which]
        if (!dir) return { kind: 'error', text: `用法：/cobweb lib open [local|downloads|packs|disabled|lib]` }
        const opened = await openInFileManager(dir)
        return opened.ok
          ? { kind: 'success', text: `已打开：${dir}` }
          : { kind: 'error', text: `打不开文件管理器：${opened.error}（目录：${dir}）` }
      }

      return { kind: 'error', text: `未知操作：${op}（可用：list / json / show / catalog / get / adopt / drop / open / add / enable / disable / collect / recall）` }
    },

    // 可视化：把一个包渲染成一张图（图 + 详情 + 反向链接 + 搜索）。
    // 有 web 宿主时给一个同源 URL，面板点一下就在浏览器里开一页；
    // 没有宿主（CLI）或者显式要文件时，落一个自包含的 HTML——离线能开，能直接发人。
    viz(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      let out = ''
      const target = []
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === '--out') out = parts[++i] ?? ''
        else target.push(parts[i])
      }
      const name = target.join(' ')
      const produce = !name || name === 'produce'
      // cobweb 是项目知识网（OKF 扩展），也能用同一套图来看；其余名字是库里的包。
      const project = name === 'cobweb' || name === 'project'
      const lib = currentLib()
      let dir
      let outPath
      let label
      if (produce) {
        dir = rootFor(agent)
        label = '本地产出'
        outPath = out || path.join(localRoot(dir), 'viz.html')
      } else if (project) {
        const cwd = agent?.session?.header?.cwd
        if (typeof cwd !== 'string' || !cwd) return { kind: 'error', text: '需要会话工作目录才能找项目知识网。' }
        const root = findProjectRoot(cwd, cfg.cobwebDir)
        dir = path.resolve(root, cfg.cobwebDir)
        if (!fs.existsSync(path.join(dir, 'index.md'))) {
          return { kind: 'error', text: `这个项目还没有 ${cfg.cobwebDir}/index.md；先用 cobweb_write 建网。` }
        }
        label = '项目知识网'
        // 不往项目目录里写渲染产物：放库的隐藏状态目录。
        const safe = String(path.basename(root) || 'project').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_')
        outPath = out || path.join(lib, '.state', 'viz', `${safe}-cobweb.html`)
      } else {
        const row = [...listPacks(lib), ...listLocal(lib), ...listDownloads(lib)].find((r) => r.slug === name)
        if (!row) return { kind: 'error', text: `库里没有这个包：${name}（/cobweb lib list 看现有包）` }
        dir = row.dir
        label = row.slug
        outPath = out || path.join(lib, '.state', 'viz', `${row.slug}.html`)
      }
      if (!fs.existsSync(dir)) return { kind: 'error', text: `目录不存在：${dir}` }
      const graph = buildGraph(dir)
      if (!graph.nodes.length) {
        return { kind: 'error', text: `${label} 里还没有概念，先把内容写进去。` }
      }

      if (out || !webOrigin) {
        fs.mkdirSync(path.dirname(outPath), { recursive: true })
        fs.writeFileSync(outPath, renderHtml(graph, label), 'utf8')
        return { kind: 'success', text: outPath }
      }
      // 库里的包直接按包名寻址，URL 可读、能分享给同一台机器上的自己；
      // 对话产出没有名字，登记一个哈希。
      if (!produce && !project) return { kind: 'success', text: `${webOrigin}/okf/viz/${name}` }
      return { kind: 'success', text: `${webOrigin}/okf/viz/${vizRoots.register(dir)}` }
    },

    // 文档 → 包。这是除会话之外的第二个来源：
    //   /cobweb ingest <文件或网址> [--export] [--title 名字] [--out 目录]
    // 默认只引用、不复制：包里写的是这份文档的路径或 URL，文件留在原地。
    async ingest(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      let exportAsset = false
      let span = false
      let title = null
      let out = ''
      const input = []
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        if (p === '--export') exportAsset = true
        else if (p === '--span') span = true
        else if (p === '--title') title = parts[++i] ?? null
        else if (p === '--out') out = parts[++i] ?? ''
        else input.push(p)
      }
      const source = input.join(' ')
      if (!source) {
        return { kind: 'error', text: '用法：/cobweb ingest <文件或网址> [--span] [--export] [--title 名字] [--out 目录]' }
      }
      const root = out ? path.resolve(out) : rootFor(agent, { migrate: true })
      activeRoot = root
      // 抽取文档同样要记账：以前这里不重置、也不写回 usage，
      // 于是 ingest 的调用不计入日预算，还会把上一次运行的计数接着往上加。
      runUsage = { calls: 0, inputTokens: 0, outputTokens: 0 }
      let r
      try {
        r = span
          ? await ingestSpan({ root, input: source, callModel, title })
          : await ingestDocument({ root, input: source, callModel, title, exportAsset })
      } finally {
        if (runUsage.calls) addUsage(root, runUsage)
      }
      const line = r.skipped
        ? `${r.resource}\n内容没变，之前抽过（${r.hash}），这次没有调用模型。`
        : [
            `${r.title} → ${r.resource}`,
            `${r.sections} 段 → 新增 ${r.written.length} 条${r.duplicates ? `，跳过重复 ${r.duplicates} 条` : ''}${span ? '（抽取式：引文由代码切）' : ''}`,
            r.written.length ? r.written.map((w) => `  ${w}`).join('\n') : '  这一段没有值得留下的知识（空数组是合法答案）',
          ].join('\n')
      // ingest 的进度/失败必须显式说出来：截断或失败都不算完成，再次运行会续跑/重试。
      // 不只依赖 r.failures（那份只留最近一次失败详情）；这里把 sections_total/sections_done/
      // truncated/warnings/failed_sections 全部呈现，避免"跑了一半却像成功"。
      const warnings = Array.isArray(r.warnings)
        ? r.warnings.map((w) => String(w)).filter(Boolean)
        : r.warnings
          ? [String(r.warnings)]
          : []
      const failedSections = Array.isArray(r.failed_sections)
        ? r.failed_sections.map((n) => Number(n)).filter((n) => Number.isInteger(n))
        : []
      const totalSections = Number.isFinite(Number(r.sections_total)) ? Number(r.sections_total) : Number(r.sections) || 0
      const doneSections = Number.isFinite(Number(r.sections_done)) ? Number(r.sections_done) : Number(r.sections) || 0
      const progress = []
      if (r.truncated || warnings.length) {
        progress.push(`本次只处理了 ${doneSections}/${totalSections} 段，未完成；再次运行会从下一段继续。`)
        for (const w of warnings) progress.push(`warning：${w}`)
      }
      if (failedSections.length) {
        progress.push(`失败段：${failedSections.join('、')}（未完成；再次运行会重试这些段）。`)
      }
      const progressNote = progress.length ? `\n${progress.join('\n')}` : ''
      const failNote = r.failures?.length ? `\n有 ${r.failures.length} 段没过闸：${r.failures[0].code} ${r.failures[0].message}` : ''
      // 冷层变了就顺手投影一遍热层（笔记）：以前这一步只挂在对话蒸馏上，
      // 对话蒸馏移除后由 ingest 负责，笔记层才不会停在旧数据。
      let noteLine = ''
      if (!r.skipped && cfg.projections.includes('notes')) {
        try {
          const projected = reconcileNotes({ root, notesDir: cfg.notesDir, apply: true })
          const n = projected.written.length + projected.updated.length
          if (n) noteLine = `\n笔记投影 ${n} 条 → ${cfg.notesDir}`
        } catch {
          /* 笔记投影失败不影响入库；下次入库会重试 */
        }
      }
      return { kind: 'success', text: line + progressNote + failNote + noteLine }
    },

    verify(agent, rest) {
      const root = rootFor(agent)
      const rel = String(rest ?? '').trim()
      if (!rel) return { kind: 'error', text: '用法：/cobweb verify <包内路径>' }
      const { concepts } = loadBundle(root)
      const found = concepts.get(rel)
      if (!found) return { kind: 'error', text: `包里没有这个概念：${rel}` }
      const at = new Date().toISOString()
      const verified = Array.isArray(found.meta.verified) ? [...found.meta.verified] : []
      verified.push({ by: `human:${cfg.userName}`, at })
      const meta = { ...found.meta, verified }
      if (String(meta.status ?? '') === 'draft') meta.status = 'stable'
      writeAtomic(path.join(root, rel), serializeConcept(meta, found.body))
      rebuildIndex(root)

      // 人的确认要留痕：日志是"这个包发生过什么"的唯一地方。
      // 只改 frontmatter 的话，读者得逐条打开文件才知道谁确认过。
      const logPath = path.join(root, 'log.md')
      const prevLog = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : ''
      const day = at.slice(0, 10)
      writeAtomic(logPath, appendLog(prevLog, day, [`确认「${found.meta.title ?? rel}」（human:${cfg.userName}）`]))

      return { kind: 'success', text: `已由 human:${cfg.userName} 确认：${rel}\n索引里这条会标成「人已确认」。` }
    },

    why(agent, rest) {
      const root = rootFor(agent)
      const rel = String(rest ?? '').trim()
      if (!rel) return { kind: 'error', text: '用法：/cobweb why <包内路径>' }
      const dir = path.join(localRoot(root), 'ops')
      if (!fs.existsSync(dir)) return { kind: 'error', text: `还没有运行记录：${dir}` }
      const hits = []
      for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
        try {
          const rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
          for (const op of rec.ops ?? []) {
            if (op.path === rel && op.quote) hits.push(`${rec.at} ${rec.runId}\n原文：${op.quote}\n断言：${op.meta?.title ?? ''} ${op.meta?.description ?? ''}`)
          }
        } catch {
          // 坏记录跳过，不影响别的
        }
      }
      if (!hits.length) return { kind: 'success', text: `${rel} 没有引用记录（可能是人写的，或来自更早的运行）。` }
      return { kind: 'success', text: hits.slice(-3).join('\n\n') }
    },

    // 项目注册/绑定/状态（P3）：只写 basis/registry/bindings；不写概念/overlay/activity。
    async project(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      const [op = 'status', ...args] = parts
      const rootArg = cmdValue(args, '--root')
      const root = cmdRoot(agent, rootArg)
      const lib = currentLib()
      const session = bindableSession(agent)
      const webDir = cfg.cobwebDir
      if (op === 'init') {
        let st = null
        try {
          st = fs.statSync(root)
        } catch {
          st = null
        }
        if (!st || !st.isDirectory()) return { kind: 'error', text: `E_ROOT 项目根不存在：${root}` }
        try {
          const name = cmdValue(args, '--name') || undefined
          const id = cmdValue(args, '--id') || undefined
          // 锁键与 cobweb_write 一致：项目知识网目录（web）。先 mkdir 再取锁，
          // 这样 realpath 规范化（含符号链接别名）后与写入方是同一把锁。
          const web = resolveWebDir(root, webDir)
          fs.mkdirSync(web, { recursive: true })
          const r = await withBundleLock(web, async () => {
            const out = initBasis(root, { name, id, libraryDir: lib, webDir })
            if (!fs.existsSync(path.join(web, 'index.md'))) {
              rebuildIndexes({ webDir: web, projectRoot: root })
            }
            return out
          })
          let bindNote = '未绑定（无会话 id）'
          try {
            const b = await bindProject({ session, projectId: r.basis.project_id, root, updateDefault: true, updateRegistry: true })
            bindNote = b.ok ? `已绑定${b.session ? `会话 ${b.session}` : ''}与默认项目` : '绑定未更新'
          } catch (e) {
            bindNote = `绑定失败（不影响 basis）：${e?.code ?? ''} ${e?.message ?? e}`.trim()
          }
          const upd = r.basis_updated ?? { theory: [], cases: [] }
          return {
            kind: 'success',
            text: `项目 ${r.basis.project_id}（${r.basis.name}）${r.created ? '已初始化' : r.changed ? '已更新' : '无变化'}\n根：${root}\n依据：theory 新增 ${upd.theory.length} · cases 新增 ${upd.cases.length}\n${bindNote}`,
          }
        } catch (e) {
          return { kind: 'error', text: `${e?.code ?? 'E_BASIS'} ${e?.message ?? e}` }
        }
      }
      if (op === 'status') {
        const rb = readBasis(root, { webDir })
        if (!rb.present) {
          return { kind: 'success', text: `W_BASIS_MISSING 还没有 basis.json：${root}\n用 /cobweb project init 生成（不自动建）；cobweb_check 只提示，不阻断。` }
        }
        if (!rb.ok || !rb.basis) return { kind: 'error', text: `${rb.issues[0]?.code ?? 'E_BASIS'} ${rb.issues[0]?.message ?? 'basis 损坏'}` }
        const b = rb.basis
        const check = checkWeb({ root, webDir, libraryDir: lib, scope: 'project', withReadiness: true })
        const warns = check.warnings
          .filter((w) => w.code.startsWith('W_BASIS') || w.code.startsWith('W_THEORY') || w.code === 'W_PROJECT_UNREGISTERED')
          .map((w) => `  [WARN] ${w.code} ${w.message}`)
        return {
          kind: 'success',
          text: [
            `项目 ${b.project_id}（${b.name}）`,
            `根：${root}`,
            `创建 ${b.created_at} · 最近更新 ${b.updated_at}`,
            `依据：theory ${b.basis.theory.length} 条 · cases ${b.basis.cases.length} 条`,
            `概念 ${check.concepts} 条（决策 ${check.counts.Decision ?? 0}）；公开：${b.public?.project || b.public?.library ? JSON.stringify(b.public) : '未公开/仅本地'}`,
            ...(warns.length ? warns : ['对账：无 WARN']),
          ].join('\n'),
        }
      }
      if (op === 'list') {
        const r = listProjects({ session, withCounts: false })
        if (!r.projects.length) return { kind: 'success', text: '还没有登记过项目：在项目根用 /cobweb project init，或 /cobweb project use <p-…|路径>。' }
        const lines = r.projects.map((p) => {
          const roots = (p.roots ?? [])
            .map((x) => {
              const rp = typeof x === 'string' ? x : x?.path ?? ''
              const dead = typeof x === 'object' && x != null && (x.reachable === false || x.exists === false)
              return dead ? `${rp}（不可达）` : rp
            })
            .join(' ; ')
          return `· ${p.project_id} ${p.name}${p.current ? '（当前）' : ''}  ${roots}`
        })
        return { kind: 'success', text: `项目 ${r.projects.length} 个\n${lines.join('\n')}` }
      }
      if (op === 'use') {
        const target = cmdPositionals(args)[0]
        if (!target) return { kind: 'error', text: '用法：/cobweb project use <p-…|项目根路径> [--root <根>]' }
        const explicit = target.startsWith('p-') ? target : path.resolve(cmdCwd(agent), target)
        const resolved = resolveProject({ explicit, session, cwd: rootArg ? root : null })
        if (!resolved.project) {
          return { kind: 'error', text: `E_NOT_FOUND 找不到可达项目：${target}（${resolved.reason ?? 'unregistered'}）；先在项目根 /cobweb project init 建 basis` }
        }
        try {
          const b = await bindProject({ session, projectId: resolved.project.project_id, root: resolved.project.root, updateDefault: true, updateRegistry: true })
          return {
            kind: 'success',
            text: `已切到项目 ${b.project_id}（${resolved.project.root}）\n${b.session ? `会话 ${b.session} 已绑定；` : '无会话 id，仅更新默认；'}默认项目已更新。`,
          }
        } catch (e) {
          return { kind: 'error', text: `${e?.code ?? 'E_STATE'} ${e?.message ?? e}` }
        }
      }
      return { kind: 'error', text: `未知子命令：project ${op}（可用：init / status / list / use）` }
    },

    // 案例侧（P2）：list/check 只读；freeze/add 已实现（复制/登记；见 src/cobweb/freeze.js）。
    async case(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      const [op = 'list', ...args] = parts
      const lib = currentLib()
      if (op === 'list') {
        const disc = discoverCases({ libraryDir: lib })
        const lines = []
        for (const rec of disc.cases) {
          const lc = loadCase(rec, { libraryDir: lib, discovered: disc })
          if (!lc.found) continue
          const read = lc.legacy_ref ?? (lc.source_kind === 'in-lib' ? `cases/${lc.case_id}/case.md` : lc.rel || 'case.md')
          lines.push(`· ${lc.case_id} [${lc.tier}] ${lc.title} — ${read}（决定 ${lc.counts?.decisions ?? 0} · 锚点 ${lc.counts?.anchors ?? 0}）`)
        }
        const warn = disc.issues.filter((i) => i.level === 'WARN').length
        return { kind: 'success', text: `案例 ${disc.cases.length} 个${warn ? `（发现层 WARN ${warn}）` : ''}\n${lines.join('\n') || '（没有案例）'}` }
      }
      if (op === 'check') {
        const r = checkCases({ libraryDir: lib })
        const fails = r.issues.filter((i) => i.level === 'FAIL')
        const warns = r.issues.filter((i) => i.level !== 'FAIL')
        const lines = [...fails, ...warns].slice(0, 40).map((i) => `[${i.level}] ${i.code} ${i.path ?? i.file ?? ''} ${i.message}`)
        return {
          kind: fails.length ? 'error' : 'success',
          text: `案例检查：FAIL ${fails.length} · WARN ${warns.length}${r.notes.length ? `\n${r.notes.join('\n')}` : ''}${lines.length ? `\n${lines.join('\n')}` : ''}\n（只报结构/证据；ok 不叫“通过”，不是验收结论）`,
        }
      }
      if (op === 'freeze') {
        const pos = cmdPositionals(args)
        const sourceArg = pos[0]
        if (!sourceArg) {
          return { kind: 'error', text: '用法：/cobweb case freeze <项目根|文件夹> [--case 草稿.md] [--id c-xxxxxxxxxx] [--linked] [--source-url <url>] [--include <相对路径>]…\n冻结后状态为 draft；人确认用 /cobweb case verify <c-id> [--by human:<id>]（不是验收）。' }
        }
        const includes = []
        for (let i = 0; i < args.length; i++) if (args[i] === '--include') includes.push(args[i + 1])
        try {
          const r = await freezeCase({
            sourceRoot: path.resolve(cmdCwd(agent), sourceArg),
            draftPath: cmdValue(args, '--case'),
            libraryDir: lib,
            id: cmdValue(args, '--id'),
            linked: args.includes('--linked'),
            sourceUrl: cmdValue(args, '--source-url'),
            includes: includes.filter(Boolean),
            now: Date.now(),
            pluginVersion: PLUGIN_VERSION,
          })
          return {
            kind: 'success',
            text: `已冻结案例 ${r.case_id} → ${r.target}\n快照：${r.snapshot.verifiability}${r.snapshot.fingerprint ? ` · ${r.snapshot.fingerprint}` : ''} · ${r.copied.length} 个文件${Object.keys(r.renamed).length ? `（${Object.keys(r.renamed).length} 个 .md 改名 .md.txt）` : ''}\n锚点 ${r.anchors.length} · sources ${r.sources.length}${r.warnings.length ? ` · WARN ${r.warnings.length}` : ''}\n只读快照已生成；状态 draft；要 stable 走 /cobweb case verify ${r.case_id} [--by human:<id>]（人确认，不是验收）。`,
          }
        } catch (e) {
          return { kind: 'error', text: `${e?.code ?? 'E_CASE_SOURCE'} ${e?.message ?? e}` }
        }
      }
      if (op === 'add') {
        const pos = cmdPositionals(args)
        const dirArg = pos[0]
        if (!dirArg) return { kind: 'error', text: '用法：/cobweb case add <案例目录> [--case case.md]' }
        try {
          const r = await addCase({ dir: path.resolve(cmdCwd(agent), dirArg), caseFile: cmdValue(args, '--case') || 'case.md', libraryDir: lib, now: Date.now() })
          return { kind: 'success', text: r.registered ? `已登记外部案例 ${r.case_id}（${r.root}）` : `案例 ${r.case_id} 已登记（同一目录，幂等）` }
        } catch (e) {
          return { kind: 'error', text: `${e?.code ?? 'E_CASE_SOURCE'} ${e?.message ?? e}` }
        }
      }
      if (op === 'verify') {
        // 人工确认只对库内新式案例；旧式/外部案例只读（verifyCaseHuman 会报 E_CASE_NOT_NEW）。
        const pos = cmdPositionals(args)
        const cid = pos[0]
        if (!cid) {
          return {
            kind: 'error',
            text: '用法：/cobweb case verify <c-id> [--by human:<id>]\n只确认库内新式案例（<库>/cases/<id>/case.md）：追加 human 确认、draft→stable、写案例 log.md；不是验收。\n错误码：E_ARGS（缺确认人或 --by 非 human:<id>）/ E_CASE_ID / E_CASE_NOT_FOUND / E_CASE_NOT_NEW（旧式、外部登记或缺 snapshot）/ E_CASE_INCOMPLETE / E_CASE_DEPRECATED / E_LOCKED（重试即可）',
          }
        }
        try {
          const byFlag = args.includes('--by')
          const byValue = cmdValue(args, '--by')
          if (byFlag && !byValue) {
            return { kind: 'error', text: '用法：/cobweb case verify <c-id> [--by human:<id>]（--by 需要一个 human:<id>）' }
          }
          const r = await verifyCaseHuman({
            libraryDir: lib,
            caseId: cid,
            userName: cfg.userName,
            by: byValue || undefined,
            now: Date.now(),
          })
          return {
            kind: 'success',
            text: `已由 ${r.by} 确认案例 ${r.case_id}「${r.title}」→ ${r.status}\n记录：${r.path}\n日志：${r.log}${r.created_log ? '（新建）' : '（已追加）'}\n保留未知字段、既有 verified 与正文原样；这是人确认，不是验收。`,
          }
        } catch (e) {
          const msg = String(e?.message ?? e)
          const code = e?.code ?? 'E_CASE_VERIFY'
          return { kind: 'error', text: msg.startsWith(`${code} `) ? msg : `${code} ${msg}` }
        }
      }
      return { kind: 'error', text: `未知子命令：case ${op}（可用：list / check / freeze / add / verify）` }
    },

    // overlay 薄包装（P4 §3）：只写 $STATE/overlay/，by=human:<userName>；不写项目/证据/basis，不记 activity。
    async link(agent, rest) {
      const args = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      const pos = cmdPositionals(args)
      const from = pos[0]
      const to = pos[1]
      if (!from || !to) return { kind: 'error', text: '用法：/cobweb link <from-ref> <to-ref> [--kind related|aligns_with] [--note 说明] [--evidence 证据]' }
      const kind = cmdValue(args, '--kind') || 'related'
      const note = cmdValue(args, '--note')
      const evidence = cmdValue(args, '--evidence')
      const scopeInfo = overlayScopeFor([from, to], agent)
      if (!scopeInfo) return { kind: 'error', text: 'E_ARGS 找不到可挂 overlay 的对象：先 /cobweb project use 或在项目根执行，或让边的一端是 case:/theory: 引用' }
      try {
        const payload = { scope: { kind: scopeInfo.kind, id: scopeInfo.id }, op: 'add_edge', from, to, kind, by: `human:${cfg.userName}`, ctx: overlayCtxFor(scopeInfo) }
        if (note) payload.note = note
        if (evidence) payload.evidence = evidence
        const r = await appendOverlayOp(payload)
        return {
          kind: 'success',
          text: `overlay(${scopeInfo.kind}:${scopeInfo.id}) add_edge ${from} → ${to}（${kind}）：${r.changed ? '已写入' : '无变化'}${r.warnings?.length ? `；WARN ${r.warnings.map((w) => w.code).join(',')}` : ''}\n只写 overlay，不改项目/证据/basis。`,
        }
      } catch (e) {
        return { kind: 'error', text: `${e?.code ?? 'E_OVERLAY'} ${e?.message ?? e}` }
      }
    },

    async note(agent, rest) {
      const parts = String(rest ?? '').trim().split(/\s+/).filter(Boolean)
      const ref = parts[0]
      const text = parts.slice(1).join(' ')
      if (!ref || !text) return { kind: 'error', text: '用法：/cobweb note <ref> <文本…>' }
      const scopeInfo = overlayScopeFor([ref], agent)
      if (!scopeInfo) return { kind: 'error', text: 'E_ARGS 找不到可挂 overlay 的对象：先 /cobweb project use 或在项目根执行，或指向 case:/theory: 引用' }
      try {
        const r = await appendOverlayOp({ scope: { kind: scopeInfo.kind, id: scopeInfo.id }, op: 'add_note', node: ref, text, by: `human:${cfg.userName}`, ctx: overlayCtxFor(scopeInfo) })
        return { kind: 'success', text: `overlay(${scopeInfo.kind}:${scopeInfo.id}) 笔记已写入：${r.overlay.notes.at(-1)?.id ?? '?'}\n只写 overlay，不改项目/证据/basis。` }
      } catch (e) {
        return { kind: 'error', text: `${e?.code ?? 'E_OVERLAY'} ${e?.message ?? e}` }
      }
    },

    async pin(agent, rest) {
      const ref = cmdPositionals(String(rest ?? '').trim().split(/\s+/).filter(Boolean))[0]
      if (!ref) return { kind: 'error', text: '用法：/cobweb pin <ref>' }
      return overlayPin(agent, ref, 'pin')
    },

    async unpin(agent, rest) {
      const ref = cmdPositionals(String(rest ?? '').trim().split(/\s+/).filter(Boolean))[0]
      if (!ref) return { kind: 'error', text: '用法：/cobweb unpin <ref>' }
      return overlayPin(agent, ref, 'unpin')
    },
  }

  // 召回：一段常驻文字，按会话开关。
  // 关着返回空串——DSH 的约定是"空文本不贡献"，所以关就是真的 0。
  // 位置在提示词里，是稳定前缀：内容不随库变化，缓存不会被它冲掉。
  const libDir = currentLib()
  // 笔记是热层，放库根下（不是产出目录的兄弟）：否则每个工作区的产出旁边都会多一个 notes/，
  // 而且它会被当成一个"没有 index.md 的包"出现在面板里。
  if (!path.isAbsolute(cfg.notesDir)) cfg.notesDir = path.join(libDir, cfg.notesDir)
  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: 'scribe:library',
      order: 900,
      interpolate: false,
      // 每注入一次就记一条：这就是"知识有没有被喂进去"的原始证据。
      // 估算 token 而不是报"约 57"：库变了这句话也可能变，写死会骗人。
      text: (context) => {
        const sid = sessionIdOf(context?.agent)
        if (!recallOn(libDir, sid)) return ''
        const text = recallText(libDir)
        appendInfluence(libDir, { kind: 'recall', session: sid, tokens: approxTokens(text) })
        return text
      },
    }),
  )

  // 库地图：固定前缀，不随会话变化（缓存不会被冲掉）。
  // 为什么自动而不是 /ask：用户不该为了"让 agent 想起有库"多打一条命令。
  // 这里只放"库在哪、有什么、怎么翻"，不塞任何条目内容——那是翻库时的事。
  const pluginDir = fileURLToPath(new URL('.', import.meta.url))
  const mapFile = libraryMapFile(pluginDir)
  const askPath = path.join(pluginDir, 'tools', 'ask.mjs')
  // 插件装到哪，地图里那条命令就指到哪：以前靠工作区脚本生成，换目录就 ENOENT（第 56 轮）
  let mapText = ''
  try {
    mapText = buildMapText({ lib: libDir, askPath })
    writeMap({ lib: libDir, askPath, file: mapFile })
  } catch (e) {
    console.warn('[dsh-cobweb] 生成库地图失败：', String(e?.message ?? e))
    try {
      mapText = fs.readFileSync(mapFile, 'utf8').trim()
    } catch {
      mapText = ''
    }
  }
  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: 'scribe:library-map',
      order: 899,
      interpolate: false,
      text: () => (cfg.map === false ? '' : mapText),
    }),
  )

  // 项目知识网：每轮注入约 cobwebTokens token 的项目地图（入口 + 概念标题，不含正文）。
  // 没建网但项目有标记时只给一句"先读项目、用工具建网"；不是项目就 0 token。
  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: 'cobweb:map',
      order: 880,
      interpolate: false,
      text: (context) => {
        if (cfg.cobwebRecall === false) return ''
        const cwd = context?.agent?.session?.header?.cwd
        if (typeof cwd !== 'string' || !cwd) return ''
        try {
          const root = findProjectRoot(cwd, cfg.cobwebDir)
          // 当前用户消息作为 query 传给检索：相关标题优先，仍受 maxTokens 预算约束；
          // 子 agent/无消息时为空串（与无 query 行为一致）。
          const query = latestUserQuery(context?.agent)
          const map = buildCobwebRecall({
            cwd,
            projectRoot: root,
            webDir: cfg.cobwebDir,
            maxTokens: cfg.cobwebTokens,
            query,
          })
          if (map) return map
          if (hasProjectMarker(root)) {
            return buildCobwebBootstrap({ cwd, projectRoot: root, webDir: cfg.cobwebDir })
          }
        } catch {
          /* 取不到项目根或目录读不了：不注入任何东西 */
        }
        return ''
      },
    }),
  )

  // 记忆注入：默认关（manual 基线 INJ-01=false）；balanced 等开启后才生效。
  // 与 cobweb:map 同一管线，但独立开关；CORE-10 的项目地图/库地图不受记忆总闸影响。
  // 只在 systemPrompt 层注入（INJ-02 首期只实现这一通道）；内容只含条目标题/片段/来源与预算说明。
  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: 'memory:recall',
      order: 885,
      interpolate: false,
      text: (context) => {
        if (!memoryService) return ''
        try {
          const agent = context?.agent
          const cwd = agent?.session?.header?.cwd
          const sid = agent?.session?.id ?? agent?.session?.header?.id ?? 'default'
          const query = latestUserQuery(agent)
          const r = memoryService.buildInjection({ agent, query, sessionId: sid, cwd, trigger: 'prompt' })
          return r.text || ''
        } catch (e) {
          // 注入失败 fail-open：不阻断当前请求；错误只在本地日志。
          console.warn('[dsh-cobweb] 记忆注入失败：', String(e?.message ?? e))
          return ''
        }
      },
    }),
  )

  // 轮末捕获（CAP-02，默认关）与压缩后重注入标记（INJ-04）的监听由 syncMemoryListener 按需挂/撤；
  // 这里只负责插件卸载时收尾。
  ctx.effect(() => {
    syncMemoryListener()
    return () => {
      try {
        memoryListenerOff?.()
      } catch {
        /* 已经撤过 */
      }
      memoryListenerOff = null
    }
  })

  // 模型能调的工具：4 个 cobweb_* + 一版别名 scribe_ask/scribe_show（P4 §3）。
  // 一动词一工具；旧 scribe_* 工具（ask/list/show/lint/case/build/fill）与验收链已退役，
  // 只剩这 6 个注册；cobweb_* 不弹窗：校验 + 锁 + 日志 + 事务替代。
  if (ctx.tools?.register) {
    try {
      const getLib = () => currentLib()
      // 每个工具都加一个可选 `library`：不传就是当前库，传了按 id 切。
      // 在这里统一包一层，而不是改每个工具定义——改一处、语义一致、不会漏。
      const withLibParam = (tool) => ({
        ...tool,
        parameters: {
          ...tool.parameters,
          properties: {
            ...(tool.parameters?.properties ?? {}),
            library: {
              type: 'string',
              description: '可选：库的 id（多库时用，见 /cobweb lib list 或面板库切换器）。不传就是当前库',
            },
          },
        },
        execute: (args, exec) => withLibrary(args?.library, () => tool.execute(args, exec)),
      })
      for (const tool of createCobwebTools({ getLib, pluginVersion: PLUGIN_VERSION, webDir: cfg.cobwebDir })) {
        try {
          ctx.tools.register(withLibParam(tool))
        } catch (e) {
          // 单工具注册失败不拖垮其余 cobweb_*：已有记忆工具的 per-tool 隔离同理。
          console.warn(`[dsh-cobweb] 注册工具 ${tool?.name ?? '(unknown)'} 失败：`, String(e?.message ?? e))
        }
      }
    } catch (e) {
      // 工具注册失败不该拖垮插件：面板、命令、蒸馏都不依赖它
      console.warn('[dsh-cobweb] 注册工具失败：', String(e?.message ?? e))
    }

    // 记忆工具（首期 6 个）：随 memory.enabled / toolGroups 动态注册；admin/causal 不注册。
    // /memory on|off|tools 会触发 syncMemoryToolsSafe()，不靠重启进程。
    syncMemoryTools = () => {
      for (const off of memoryToolDisposers) {
        try {
          off?.()
        } catch {
          /* 已经撤过 */
        }
      }
      memoryToolDisposers = []
      if (!memoryService) return
      const resolved = memoryService.resolveFor(null)
      if (!resolved.enabled) return
      if (!memoryService.isOn(resolved, 'INJ-08')) return // 关工具拉取：不注册 memory_*；命令仍可用
      const want = new Set(MEMORY_BASE_TOOL_NAMES)
      if (resolved.toolGroups.memory_review?.enabled) want.add('memory_review')
      for (const tool of createMemoryTools({ service: memoryService, version: PLUGIN_VERSION })) {
        if (!want.has(tool.name)) continue
        try {
          const off = ctx.tools.register(tool)
          if (typeof off === 'function') memoryToolDisposers.push(off)
        } catch (e) {
          console.warn(`[dsh-cobweb] 注册记忆工具 ${tool.name} 失败：`, String(e?.message ?? e))
        }
      }
    }
  }

  // 两个 skill，两条路共用同一份写法：人/agent 手写，或者读图。
  // 常驻成本只有目录里那一行描述；正文等模型真要用时才进上下文。
  // 官方 okf-generate / okf-consume 是给别人的工具写的，这里只留 DSH 里会踩到的部分，
  // 校验也从他们的 validate.py（要 Python + PyYAML）换成本插件自己的 lint。
  ctx.inject?.(['skills'], (skillCtx) => {
    const skill = (name, description, file) => ({
      name,
      description,
      invocation: { modelInvocable: true, userInvocable: true },
      provider: 'dsh-cobweb',
      source: 'bundled',
      rank: 600,
      locator: fileURLToPath(new URL(`./skills/${file}`, import.meta.url)),
    })
    // 两个 skill：项目知识网规范（含 OKF 读写硬规则）+ 通用记忆的用法/候选确认/面板指南。
    // 常驻成本只有目录里那两行描述；正文按需加载。
    const candidates = [
      skill(
        'cobweb',
        '维护项目时先读：项目自己的 cobweb/ 知识网（概览、架构、元素、接口、做法、约束、决定），以及 OKF 概念与 Decision/影响/依据的读写硬规则；改工程前后用 cobweb_find / cobweb_show / cobweb_write / cobweb_check 读、写、查它，需要别处的案例或知识包时查本地知识库。通用记忆用 memory_* 与 /memory（默认 manual；候选需人确认；不写 cobweb/）。',
        'cobweb.md',
      ),
      skill(
        'memory',
        '通用记忆（memory_* 与 /memory）：何时读写、怎么选条目/候选、人工确认与「设置 → 记忆」面板入口、当前限制与边界；不写 cobweb/。',
        'memory.md',
      ),
    ]
    const provider = {
      name: 'dsh-cobweb',
      list: async () => candidates.map((c) => ({ ...c })),
      get: async (candidate) => {
        const c = candidate ?? candidates[0]
        return {
          ...c,
          // 文件里带 frontmatter 是为了能直接拷进 ~/.dsh/skills/<name>/SKILL.md 用；
          // 程序注册时那一段不该混进正文。
          content: fs.readFileSync(c.locator, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, ''),
        }
      },
    }
    return skillCtx.effect(() => skillCtx.skills.registerProvider(() => provider))
  })

  const cobwebCommandHandler = async ({ agent, rawInput }) => {
    const [sub = 'status', ...rest] = String(rawInput ?? '').trim().split(/\s+/).filter(Boolean)
    const fn = commands[sub]
    if (!fn) return { kind: 'error', text: `未知子命令：${sub}（可用：${Object.keys(commands).join(' / ')}）` }
    try {
      return await fn(agent, rest.join(' '))
    } catch (e) {
      return { kind: 'error', text: `cobweb 出错：${String(e?.message ?? e)}` }
    }
  }

  const cobwebCommandMeta = {
    description: '维护 OKF 知识库（文档入库、翻库、体检、可视化）+ 项目注册/案例检查/overlay 笔记；项目知识网用 cobweb_find/show/write/check 工具',
    input: { hint: 'ingest <文件|网址> [--span] | ask <主题> | eval [--verbose|--baseline] | map | lint | status | viz [包名|cobweb] | lib list|add|enable|disable|collect|drop|trash|undo|notes | verify <路径> | why <路径> | project init|status|list|use | case list|check|freeze|add|verify | link <from> <to> [--kind related|aligns_with] [--note ..] [--evidence ..] | note <ref> <文本> | pin|unpin <ref>' },
  }
  ctx.effect(() => ctx.commands.register({ name: 'cobweb', ...cobwebCommandMeta, handler: cobwebCommandHandler }))
  // 旧名别名一版：/scribe 与 /cobweb 等价，下一版退役。
  ctx.effect(() =>
    ctx.commands.register({
      name: 'scribe',
      description: '旧名别名（一版，等价 /cobweb）：' + cobwebCommandMeta.description,
      input: cobwebCommandMeta.input,
      handler: cobwebCommandHandler,
    }),
  )

  // 记忆命令：/memory。总闸/预设/自定义、显式读写、候选与人确认、审计/健康/导入导出/备份。
  // 人确认（approve/dismiss）只在命令侧以 human:<userName> 发生；模型工具没有批准入口。
  if (memoryService) {
    const memoryCommand = createMemoryCommand({ service: memoryService, userName: cfg.userName, version: PLUGIN_VERSION })
    ctx.effect(() => ctx.commands.register(memoryCommand))
  } else {
    ctx.effect(() =>
      ctx.commands.register({
        name: 'memory',
        description: '记忆子系统（初始化失败；看启动日志）',
        input: { hint: 'status' },
        async handler() {
          return { kind: 'error', text: '记忆子系统初始化失败（看启动日志中的 [dsh-cobweb] 记忆子系统提示）；cobweb_* 与 /cobweb 不受影响' }
        },
      }),
    )
  }

  // 蓝图层：只读保留，`/blueprint` 只留 lint 一版（build/fill/case 已下线；案例看 /cobweb case，蓝图只读）。
  ctx.effect(() =>
    ctx.commands.register({
      name: 'blueprint',
      description: '只读检查库里的案例/蓝图（保留一版）：/blueprint 只留 lint；build/fill/case 已下线，案例用 /cobweb case list|check',
      input: { hint: 'lint [包]' },
      async handler({ agent, rawInput }) {
        const [sub = 'lint', ...rest] = String(rawInput ?? '').trim().split(/\s+/).filter(Boolean)
        if (sub !== 'lint') {
          if (['build', 'fill', 'case'].includes(sub)) {
            return {
              kind: 'error',
              text: `/blueprint ${sub} 已下线：/blueprint 只留 lint；案例用 /cobweb case list|check（freeze/add 已接）；蓝图只读保留，不再 build/fill`,
            }
          }
          return { kind: 'error', text: `未知子命令：${sub}（/blueprint 可用：lint）` }
        }
        const lib = currentLib()
        const argv = rest.length ? [...rest] : [lib]
        const file = fileURLToPath(new URL(`./tools/blueprint/lint.mjs`, import.meta.url))
        const r = spawnSync(process.execPath, [file, ...argv], { encoding: 'utf8' })
        const out = [r.stdout, r.stderr].filter(Boolean).join('\n').trim()
        return { kind: r.status === 0 ? 'success' : 'error', text: out || `退出码 ${r.status}` }
      },
    }),
  )

  // 首启同步一次：默认 manual 时只注册 memory_* 工具（不挂 session/event 监听）；
  // preset/set/on/off 之后的同步由 onChange 触发。
  syncMemoryRuntimeSafe()
}

export { readConfig }
