// 面板接线测试（P5 §5）：静态断言 + vm 跑 factory/apply（假 React/ctx/window）。
//
// 守的是「原生六页（新增记忆页）+ /okf/net + 三色 + 当前态 + 令牌 + 字典 + 旧库动作可达 + 无 iframe/旧三栏」；
// 不渲染 DOM（没有浏览器），视觉与可读性靠走查（见 P5 §6），不把静态全绿当面板可用。

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.join(here, '..')
const src = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8')
const tokensCss = fs.readFileSync(path.join(ROOT, 'viewer', 'tokens.css'), 'utf8')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const zhMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', 'zh.json'), 'utf8'))
const enMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', 'en.json'), 'utf8'))

// ── 静态：模块形状与三处 slot/locale ─────────────────────────────────

test('模块形状：window.__ModuleLoader__.load + factory(require) + React.createElement；inject 含 locale', () => {
  assert.match(src, /window\.__ModuleLoader__\.load\(\{/)
  assert.match(src, /id: 'dsh-cobweb'/)
  assert.match(src, /factory\(require\) \{/)
  assert.match(src, /const React = require\('react'\)/)
  assert.match(src, /const h = React\.createElement/)
  assert.match(src, /inject: \['slots', 'sidebarRight', 'sidebarRightTabs', 'locale'\]/)
  // 无 JSX / 无构建 / 不引宿主内部包
  assert.doesNotMatch(src, /require\('@deepseek-ai\//)
  assert.doesNotMatch(src, /from ['"]react['"]/)
  assert.doesNotMatch(src, /require\('react-dom/)
})

test('locale：注册 zh/en 同键字典；三处 slot 带 locale；title/guide/label 用 bind 后的 t', () => {
  assert.match(src, /const NS = 'dsh-cobweb'/)
  assert.match(src, /ctx\.effect\(\(\) => ctx\.locale\.register\('dsh-cobweb', \{ zh, en \}\), 'dsh-cobweb: locale'\)/)
  assert.match(src, /ctx\.locale\.bind\('dsh-cobweb'\)/)
  assert.match(src, /title: \(\) => t\('nav\.title'\)/)
  assert.match(src, /title: \(\) => t\('nav\.guideTitle'\)/)
  assert.match(src, /description: \(\) => t\('nav\.guideDesc'\)/)
  assert.match(src, /label: \(\) => t\('nav\.title'\)/)
  const slotRegs = src.match(/locale: 'dsh-cobweb'/g) || []
  assert.equal(slotRegs.length, 3, '三处 slot 注册都要带 locale')
  // 中英同键：所有可读文案进字典——关键键存在
  for (const key of [
    'nav.title',
    'nav.legend',
    'page.project',
    'page.cases',
    'page.theory',
    'page.search',
    'page.graph',
    'page.memory',
    'memory.title',
    'memory.lead',
    'memory.status.title',
    'memory.switch.title',
    'memory.presets.title',
    'memory.methods.title',
    'memory.session.title',
    'memory.sessionMode.auto',
    'memory.notices.title',
    'memory.notices.hint',
    'memory.review.title',
    'memory.review.hint',
    'memory.review.approve',
    'memory.review.dismiss',
    'memory.conflicts.title',
    'memory.expired.title',
    'memory.unsupported',
    'memory.unsupportedTitle',
    'memory.triggers.hint',
    'memory.selects.needSupported',
    'memory.wrt.riskyNote',
    'memory.readonlyField',
    'memory.done.saved',
    'memory.actionFailed',
    'role.writable',
    'role.readonly',
    'role.decisive',
    'role.constraint',
    'trust.human-reviewed',
    'trust.unverified',
    'anchorKind.method',
    'anchorKind.function',
    'anchorKind.snippet',
    'anchorKind.other',
    'common.truncated',
    'state.loading',
    'state.error',
    'state.refreshing',
    'state.staleData',
    'common.notRecorded',
    'common.notReviewed',
    'common.notInfluence',
    'project.askAgent',
    'project.askCopied',
    'project.askShow',
    'project.askManual',
    'project.evidence.consultedNote',
    'case.detail.sameQuestionNote',
    'case.detail.inferredTag',
    'case.detail.citedByNoProjects',
    'case.detail.noCites',
    'case.detail.trustStale',
    'case.detail.trustStaleTag',
    'theory.detail.consultationNote',
    'search.oov',
    'search.empty',
    'search.lexicalNote',
    'search.next.clearFilters',
    'graph.noEdges',
    'graph.path',
    'graph.addEdge',
    'library.title',
    'library.check',
    'library.eval',
    'library.recall',
  ]) {
    assert.match(src, new RegExp(`'${key.replace(/\./g, '\\.')}':`), `缺字典键 ${key}`)
  }
  // 检索结果固定显示词面边界（W7 走查发现：词面命中易被读成证据）
  assert.match(src, /t\('search\.lexicalNote'\)/)
  // 旧详情页移除后：截断/短哈希 helper 不再使用；字典键仍保留（/okf/entry 与后续可复用）。
  assert.match(src, /'common\.truncated': '已截断（前 \{n\} 字）'/)
  assert.match(src, /'common\.notReviewed': '未回看'/)
  assert.match(src, /project\.askShow/)
  assert.match(src, /superseded_by/)
})

test('两页：PAGES 两项（蛛网/设置）；唯一主 tablist；tabpanel+aria-labelledby；aria-selected 与 tabIndex 同布尔', () => {
  const pagesBlock = src.slice(src.indexOf('const PAGES = ['), src.indexOf('const ROLE_LABEL_KEYS'))
  assert.deepEqual([...pagesBlock.matchAll(/id: '(\w+)'/g)].map((m) => m[1]), ['web', 'settings'])
  assert.match(pagesBlock, /id: 'web', labelKey: 'page\.web'/)
  assert.match(pagesBlock, /id: 'settings', labelKey: 'page\.settings'/)
  // 三色角色不再占主 tab；设置页内子区用 aria-pressed，不另起 tablist。
  assert.doesNotMatch(pagesBlock, /role: 'project'|role: 'case'|role: 'theory'/)
  assert.match(src, /role: 'tablist', 'aria-label': t\('nav\.title'\)/)
  assert.match(src, /role: 'tabpanel'/)
  assert.match(src, /'aria-labelledby': 'net-tab-' \+ p\.id/)
  assert.match(src, /'aria-controls': 'net-panel-' \+ p\.id/)
  // 当前态：一个布尔 selected 同时驱动 aria-selected 与 tabIndex；设置子区用 aria-pressed。
  assert.match(src, /'aria-selected': selected \? 'true' : 'false'/)
  assert.match(src, /tabIndex: selected \? 0 : -1/)
  assert.match(src, /\.net-tab\[aria-selected="true"\]/)
  assert.match(src, /\.net-btn\[aria-pressed="true"\]/)
  assert.match(src, /\.net-btn\[aria-expanded="true"\]/)
  assert.match(src, /'aria-pressed': section === s\.id \? 'true' : 'false'/)
  assert.match(src, /role: 'group', 'aria-label': t\('page\.settings'\)/)
  assert.match(src, /role: 'tab'/)
  assert.doesNotMatch(src, /className:[^,\n]*['"][^'"]*\b(?:is-active|is-current|active)\b/)
  assert.doesNotMatch(src, /\.(?:is-active|is-current)\b/)
})

test('当前态与键盘：roving tablist（←/→/Home/End）、焦点移到页标题、四态/提示语义', () => {
  assert.match(src, /e\.key === 'ArrowRight'/)
  assert.match(src, /e\.key === 'ArrowLeft'/)
  assert.match(src, /e\.key === 'Home'/)
  assert.match(src, /e\.key === 'End'/)
  // 输入框内 Esc 仍清空输入（不再有旧详情页关闭键）。
  assert.match(src, /e\.key === 'Escape'/)
  assert.match(src, /setFocusTarget\('net-page-title-' \+ id\)/)
  assert.match(src, /setFocusTarget\('net-page-title-web'\)/)
  assert.match(src, /tabIndex: -1/)
  // 四态与提示
  assert.match(src, /role: 'status', 'aria-busy': 'true'/)
  assert.match(src, /role: 'alert'/)
  assert.match(src, /'aria-live': 'polite'/)
  assert.match(src, /role: 'tabpanel'/)
})

test('刷新失败/刷新中可见：旧数据保留 + 可重试 alert；root 与各页有 busy 语义', () => {
  // 共用组件：error+data → 可重试 alert（说明在显示旧数据）；busy → 小状态文字 + aria-busy。
  assert.match(src, /function StaleError\(\{ t, message, onRetry, scope \}\)/)
  assert.match(src, /t\('state\.staleData'\)/)
  assert.match(src, /onClick: onRetry[\s\S]*?t\('common\.retry'\)/)
  assert.match(src, /function BusyLine\(\{ t \}\) \{\s*return h\('div', \{ className: 'net-busy', role: 'status', 'aria-busy': 'true' \}, t\('state\.refreshing'\)\)/)
  assert.match(src, /\.net-busy\{color:var\(--sb-muted\)/)
  // /okf/net/state：有旧数据时只加 stale alert，不换成整块 ErrorState；无数据才整块错误。
  assert.match(src, /st\.status === 'error' && data \? h\(StaleError, \{ t, message: st\.error, onRetry: reloadSt, scope: '\/okf\/net\/state' \}\)/)
  assert.match(src, /st\.status === 'error' && !data \? h\(ErrorState, \{ t, message: st\.error, onRetry: reloadSt, scope: '\/okf\/net\/state' \}\)/)
  // 每个 useNet 的 error+data 都有可重试 StaleError；scope 可定位（/okf/net/state + 各页 + 搜索）。
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const scope of ['/okf/net/state', '/okf/lib', 'graph', '/okf/net/memory']) {
    assert.match(src, new RegExp(`h\\(StaleError, \\{[^\\n]*onRetry:[^\\n]*scope: '${escapeRe(scope)}'`), `缺 error+data 的可重试 alert：${scope}`)
  }
  // busy 不删旧数据、不禁用操作：root aria-busy + 头部小状态文字，各页 aria-busy / BusyLine。
  assert.match(src, /'data-page-key': pageKey, 'aria-busy': st\.busy \? 'true' : undefined/)
  assert.match(src, /st\.busy && data \? h\('span', \{ className: 'net-busy', role: 'status', 'aria-busy': 'true' \}, t\('state\.refreshing'\)\)/)
  const busyLines = src.match(/h\(BusyLine, \{ t \}\)/g) || []
  assert.ok(busyLines.length >= 4, `保留的 useNet/搜索 busy 小字不足：${busyLines.length}`)
  for (const attr of [
    "'aria-busy': ls.busy ? 'true' : undefined",
    "'aria-busy': g.busy ? 'true' : undefined",
    "'aria-busy': sres.busy ? 'true' : undefined",
    "'aria-busy': s.busy || isBusy ? 'true' : undefined",
  ]) {
    assert.ok(src.includes(attr), `缺页面 aria-busy：${attr}`)
  }
  // 蛛网页检索失败：行内 alert + 重试按钮；busy 置于旧结果上方（旧 SearchPage 的 StaleError/topAlert 已移除）。
  assert.match(src, /sres\.error \? h\('div', \{ className: 'net-alert', role: 'alert' \}, sres\.error\)/)
  assert.match(src, /sres\.error && sres\.q !== undefined/)
})

test('roving tablist：键盘切换焦点落新 tab、不被页标题 effect 抢走；鼠标点击仍聚焦页标题', () => {
  // 键盘路径：goPage(next, { focus: 'tab' }) → focusTarget 是 net-tab-<id>；不再即时聚焦旧 DOM 的 tab。
  assert.match(src, /goPage\(next, \{ focus: 'tab' \}\)/)
  assert.match(src, /if \(opts\.focus === 'tab'\) \{\s*setFocusTarget\('net-tab-' \+ id\)\s*return\s*\}/)
  assert.doesNotMatch(src, /getElementById\('net-tab-' \+ next\)/)
  // 鼠标点击 tab / 页内跳转默认仍聚焦页标题（保留原行为）。
  assert.match(src, /onClick: \(\) => goPage\(p\.id\)/)
  assert.match(src, /setFocusTarget\('net-page-title-' \+ id\)/)
  // 一个 focus effect 在渲染后按 focusTarget 聚焦（net-tab-* 与标题共用），没有第二条抢焦点路径。
  assert.match(src, /const el = document\.getElementById\(focusTarget\)/)
})

test('三色与令牌：项目橙/案例绿/理论蓝（条/点/图例）+ 角色词；组件无字面色；tokens.css 明暗两套角色色', () => {
  assert.match(src, /\.net-bar-project\{background:var\(--sb-role-project\)\}/)
  assert.match(src, /\.net-bar-case\{background:var\(--sb-role-case\)\}/)
  assert.match(src, /\.net-bar-theory\{background:var\(--sb-role-theory\)\}/)
  assert.match(src, /'role\.writable': '可写'/)
  assert.match(src, /'role\.readonly': '只读'/)
  // 每处颜色都同时有名称/字形：图节点=点+字形+标题；tag=文字；设置页不再用主 tab 色条。
  assert.match(src, /\.net-dot-project\{background:var\(--sb-role-project\)\}/)
  assert.match(src, /\.net-dot-case\{background:var\(--sb-role-case\)\}/)
  assert.match(src, /\.net-dot-theory\{background:var\(--sb-role-theory\)\}/)
  assert.match(src, /net-tag-project/)
  assert.match(src, /net-tag-case/)
  assert.match(src, /net-tag-theory/)
  assert.match(src, /net-dot-\$\{n\.role_color/)
  // 无字面色：client.js 里不得出现 hex/rgb/hsl 字面色
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(src, /\brgba?\(/)
  assert.doesNotMatch(src, /\bhsla?\(/)
  // 只用 --sb-* 令牌（至少 NET_CSS 里可见）
  assert.match(src, /var\(--sb-role-project\)/)
  assert.match(src, /var\(--sb-surface\)/)
  // tokens.css：明暗两套角色色 + ink/soft
  for (const name of ['project', 'case', 'theory']) {
    for (const suffix of ['', '-soft', '-ink']) {
      const tok = `--sb-role-${name}${suffix}`
      const count = tokensCss.split(tok).length - 1
      assert.ok(count >= 2, `${tok} 应在明暗两套里都定义`)
    }
  }
  assert.match(tokensCss, /body\[data-theme="dark"\],\s*body\[data-ds-dark-theme\]/)
  // 角色色取值（浅/深）与对比度：ink 对白/深底 ≥ 4.5，soft 底上 ≥ 4.5
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const lum = (rgb) => {
    const c = rgb.map((v) => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const blend = (fg, bg, a) => fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)))
  const ratio = (a, b) => {
    const la = lum(a)
    const lb = lum(b)
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
  }
  const vars = (block) => Object.fromEntries([...block.matchAll(/--sb-role-(\w+?)(-soft|-ink)?:\s*(rgba?\([^)]*\)|#[0-9a-fA-F]{6})/g)].map((m) => [m[1] + (m[2] || ''), m[3]]))
  const lightBlock = tokensCss.slice(tokensCss.indexOf('--sb-role-project:'), tokensCss.indexOf('body[data-theme="dark"]'))
  const darkBlock = tokensCss.slice(tokensCss.indexOf('body[data-theme="dark"]'), tokensCss.indexOf('/* ---------- 组件层'))
  const light = vars(lightBlock)
  const dark = vars(darkBlock)
  const parse = (v) => {
    if (v.startsWith('#')) return { rgb: hex(v), a: 1 }
    const m = /rgba?\(([^)]+)\)/.exec(v)
    const parts = m[1].split(',').map((x) => Number(x.trim()))
    return { rgb: parts.slice(0, 3), a: parts[3] ?? 1 }
  }
  for (const tone of ['light', 'dark']) {
    const set = tone === 'light' ? light : dark
    const bg = hex(tone === 'light' ? '#ffffff' : '#232324')
    for (const name of ['project', 'case', 'theory']) {
      const ink = parse(set[name + '-ink'])
      const soft = parse(set[name + '-soft'])
      assert.ok(ink.a === 1)
      const rBg = ratio(ink.rgb, bg)
      assert.ok(rBg >= 4.5, `${tone} ${name} ink 对底色 ${rBg.toFixed(2)} < 4.5`)
      const softBg = blend(soft.rgb, bg, soft.a)
      const rSoft = ratio(ink.rgb, softBg)
      assert.ok(rSoft >= 4.5, `${tone} ${name} ink 对 soft 底 ${rSoft.toFixed(2)} < 4.5`)
    }
  }
})

test('右侧栏滚动：panel 布局的 net-app 自己滚；full 仍由会话滚动；头部贴住滚动口', () => {
  // 宿主 P3OORG_tabBody 是 height:100% + overflow:hidden；不自己滚的内容会被裁掉
  // （2026-12-19 用户反馈：右侧栏无滚动条，顶部知识网络全宽页有）。
  assert.match(src, /\.net-app\[data-layout="panel"\]\{[^}]*height:100%[^}]*min-height:0[^}]*overflow-y:auto[^}]*overflow-x:auto/)
  assert.match(src, /\.net-app\[data-layout="panel"\]\{[^}]*overscroll-behavior:contain/)
  // 滚动容器带 12px 上内边距；sticky top:0 会停在 50px 留一条空带，改为顶到滚动口。
  assert.match(src, /\.net-app\[data-layout="panel"\] \.net-head\{top:calc\(-1 \* var\(--sb-pad\)\)\}/)
  assert.match(src, /'data-layout': layout \|\| 'panel'/)
  // 全宽页仍由宿主 .scrollBody 滚，不给基础 .net-app 加滚动（避免双滚动条）。
  assert.doesNotMatch(src, /\.net-app\{[^}]*overflow-y:auto/)
  assert.doesNotMatch(src, /^\.net-full\{[^}]*overflow-y:auto/m)
  // 窄侧栏的关系页“加边”表单：1fr 会被 select 的最长 option 撑破（实测 971px），
  // 需 minmax(0,1fr) + 控件收窄；否则宽内容被 648px 面板裁掉。
  assert.match(src, /\.net-overlayform\{[^}]*grid-template-columns:minmax\(0,1fr\)/)
  assert.match(src, /\.net-overlayform label\{[^}]*min-width:0/)
  assert.match(src, /\.net-overlayform \.net-select,\.net-overlayform \.net-input\{width:100%;box-sizing:border-box\}/)
  // 提示词兜底框按视口算 76vw；窄侧栏里会越过容器左缘被裁（实测 720px > 592px）。
  assert.match(src, /\.net-ask-fallback\{[^}]*width:min\(720px,76vw\);max-width:100%/)
})

test('迁移：无 iframe / 不再引用 /okf/dash / 无旧三栏（概览/源 标签）无旧面板组件', () => {
  assert.doesNotMatch(src, /iframe/i)
  assert.doesNotMatch(src, /\/okf\/dash/)
  assert.doesNotMatch(src, /themeOf/)
  assert.doesNotMatch(src, /api\.dashboard/)
  assert.doesNotMatch(src, /\bAskBox\b/)
  assert.doesNotMatch(src, /\bHealthBar\b/)
  assert.doesNotMatch(src, /\bDistillAction\b/)
  assert.doesNotMatch(src, /\bVIEWS\b/)
  assert.doesNotMatch(src, /id: 'overview'/)
  assert.doesNotMatch(src, /id: 'sources'/)
  assert.doesNotMatch(src, /概览/)
  assert.doesNotMatch(src, /label: '源'/)
  // 旧仪表盘/蒸馏/验收/报告/导出端点不再拼
  assert.doesNotMatch(src, /\/okf\/lib\/(report|project|artifact|export|watch|confirm|distill|budget|dashboard)\b/)
  assert.doesNotMatch(src, /\/okf\/lib\/(ask|dashboard|distill|budget)\b/)
  // 不调模型、不发命令：客户端只走 HTTP 接口
  assert.doesNotMatch(src, /\/api\/|chat\/completion|model\/generate/)
  assert.doesNotMatch(src, /ctx\.commands\.|ctx\.tools\./)
  // 无旧确认/签字/门状态
  assert.doesNotMatch(src, /onConfirm:|onAiSign:|AI 签|待确认|已确认/)
})

test('/okf/net：七只读端点 + memory GET/POST + overlay POST；x-scribe 头；library/session/project 参数；错误读 error.message', () => {
  for (const ep of ['state', 'project', 'case', 'theory', 'search', 'graph', 'anchor']) {
    assert.match(src, new RegExp(`\\b${ep}: \\(`), `缺 /okf/net/${ep}`)
  }
  // 记忆页：GET 读状态/控件/待确认；POST 同址写设置/人确认（都走 /okf/net/memory，不是新 API 路径）
  assert.match(src, /memory: \(\) => getJson\(memoryBase\(\)\)/)
  assert.match(src, /memoryAct: \(payload\) => postOverlay\(memoryBase\(\), payload\)/)
  assert.match(src, /libParam\(`\/okf\/net\/memory\$\{q \? '\?' \+ q : ''\}`\)/)
  assert.match(src, /if \(cwd\) sp\.set\('cwd', String\(cwd\)\)/)
  assert.match(src, /postOverlay\(libParam\('\/okf\/net\/overlay'\), payload\)/)
  assert.match(src, /\/okf\/net\/overlay/)
  // GET 全部带 x-scribe:1
  assert.match(src, /fetch\(path, \{ headers: \{ 'x-scribe': '1' \}, cache: 'no-store' \}\)/)
  // POST overlay：x-scribe + content-type application/json
  assert.match(src, /method: 'POST',\s*headers: \{ 'x-scribe': '1', 'content-type': 'application\/json' \}/)
  // 参数：session / project / library
  assert.match(src, /if \(sessionId\) sp\.set\('session', String\(sessionId\)\)/)
  assert.match(src, /sp\.set\('project'/)
  assert.match(src, /const libParam = \(p\) =>/)
  assert.match(src, /localStorage.*cobweb:library|ACTIVE_LIB_KEY = 'cobweb:library'/)
  // 错误读 error.message（兼容 text）
  assert.match(src, /body\.error\.message/)
  assert.match(src, /body\.text/)
  // state 解析来源：显式覆盖写 sessionStorage，localStorage 只作提示；不改服务端绑定
  assert.match(src, /cobweb:project:\$\{sessionId \?\? ''\}/)
  assert.match(src, /'cobweb:project:last'/)
  assert.doesNotMatch(src, /\/okf\/net\/project\/bind|bindProject|bindSession/)
})

test('记忆页：只接 /okf/net/memory（session+cwd）；11 项按 control.kind 渲染；未支持禁用；未接线只读；通过/忽略不传 actor', () => {
  const memBlock = src.slice(src.indexOf('function MemoryPage'), src.indexOf('旧库管理里的只读包列表'))
  assert.ok(memBlock.length > 8000, 'MemoryPage 区块应存在')
  // 设置在「设置」页的记忆子区里渲染（默认子区）；MemoryPage 仍自带标题 id（供聚焦/锚点）。
  assert.match(src, /if \(section === 'memory'\) \{\s*body = h\(MemoryPage, \{ api, state, t \}\)/)
  assert.match(src, /let body = null\s*if \(section === 'memory'\)/)
  assert.ok((memBlock.match(/id: 'net-page-title-memory'/g) || []).length >= 4, '加载/错误/坏结构/正常四个分支都要有标题 id')
  // 取数：GET /okf/net/memory；cwd = 当前项目 root（无当前项目就不传）；POST 同址
  assert.match(src, /function memCwdOf\(state\) \{\s*return state && state\.current && state\.current\.root \? String\(state\.current\.root\) : ''/)
  assert.match(memBlock, /useNet\(\(\) => api\.memory\(\), \[api, cwd\]\)/)
  assert.match(src, /const currentRoot = current && current\.root/)
  assert.match(src, /cwdRef\.current = currentRoot/)
  assert.match(src, /makeNetApi\(sessionId \?\? '', \(\) => projectChoice, \(\) => cwdRef\.current\)/)
  assert.match(src, /if \(cwd\) sp\.set\('cwd', String\(cwd\)\)/)
  // 11 项来自服务端 controls.methods；前端不写死方法 ID/值（按 control.kind 渲染），未知 kind 只读
  assert.match(memBlock, /const methods = controls && Array\.isArray\(controls\.methods\) \? controls\.methods : \[\]/)
  assert.doesNotMatch(memBlock, /\bCAP-0[12]\b|\bSTO-0[12]\b|\bINJ-0[14568]\b|\bLIF-01\b|\bWRT-01\b/, '前端不得写死 11 项 ID/值')
  for (const kind of ['boolean', 'triggers', 'enum', 'multi', 'numbers', 'object', 'selects']) {
    assert.match(memBlock, new RegExp(`kind === '${kind}'`), `缺 control.kind=${kind} 分支`)
  }
  assert.match(memBlock, /memory\.method\.controlUnsupported/)
  // 未支持选项：disabled + 「暂不可用」；不支持触发点保留原值、可显式移除；risky 只读保留原值
  assert.match(memBlock, /const supportedIds = trgs\.filter\(memOptOk\)\.map\(memOptId\)\.filter\(Boolean\)/)
  assert.match(memBlock, /const unsupportedCur = cur\.filter\(\(x\) => !supportedIds\.includes\(x\)\)/)
  assert.match(memBlock, /trigger: nextTrig/)
  assert.match(memBlock, /cur\.filter\(\(x\) => supportedIds\.includes\(x\)\)/)
  assert.match(memBlock, /disabled: blocked \|\| !sup/)
  assert.match(memBlock, /title: sup \? undefined : t\('memory\.unsupportedTitle'\)/)
  assert.match(memBlock, /t\('memory\.unsupported'\)/)
  assert.match(memBlock, /disabled: blocked \|\| !sup \|\| selected/)
  assert.match(memBlock, /const roKeys = Array\.isArray\(ctrl\.readonly\) \? ctrl\.readonly : \[\]/)
  assert.match(memBlock, /for \(const k of roKeys\) \{\s*if \(value && Object\.prototype\.hasOwnProperty\.call\(value, k\)\) out\[k\] = value\[k\]/)
  assert.match(memBlock, /ctrl\.note \? String\(ctrl\.note\) : t\('memory\.wrt\.riskyNote'\)/)
  // 下拉当前值不在可用选项内（如历史 explicit=ask / auto=direct）：标暂不可用、禁用保存，先选可用值（避免必然 400）
  assert.match(memBlock, /const curOf = \(f\) =>/)
  assert.match(memBlock, /const o0 = opts\.find\(memOptOk\) \|\| opts\[0\]/)
  assert.match(memBlock, /const selInfo = \(f\) =>/)
  assert.match(memBlock, /const staleSelect = fields\.some\(\(f\) => selInfo\(f\)\.stale\)/)
  assert.match(memBlock, /if \(blocked \|\| staleSelect\) return/)
  assert.match(memBlock, /disabled: blocked \|\| staleSelect/)
  assert.match(memBlock, /memory\.selects\.needSupported/)
  // 数字显式保存（INJ-06/LIF-01）：number 输入 + 保存按钮 + 本地范围校验（未提交不发 POST）；LIF-01 开关保留当前数字
  assert.match(memBlock, /type: 'number'/)
  assert.match(memBlock, /const saveNumbers = \(\) =>/)
  assert.match(memBlock, /runAction\(id \+ ':save', \{ action: 'set', id, value: out \}\)/)
  assert.match(memBlock, /runAction\(id \+ ':save', \{ action: 'set', id, value: \{ enabled: on, \.\.\.out \} \}\)/)
  assert.match(memBlock, /setActErr\(\{ local: true, message: msg \}\)/)
  assert.match(memBlock, /memory\.localInvalid/)
  assert.match(memBlock, /const curNums = \(\) =>/)
  assert.match(memBlock, /dirtyBadge/)
  // P0-C：产品面板不再渲染完成度/只读台账/pending 清单/首期偏差；状态与台账留在 /memory status --json 与项目记录
  assert.doesNotMatch(memBlock, /partialMethods|designMethods|implementedUnwired|implCounts|readOnlyCard|pendingCard|roRow/, 'MemoryPage 不应含完成度/只读区/待处理清单实现')
  assert.doesNotMatch(memBlock, /controls\.wiredNote|mem\.wiredNote/, 'MemoryPage 不应读取服务端完成度说明')
  assert.doesNotMatch(memBlock, /m\.status|m\.pending|m\.source|m\.note|memory\.method\.status|memory\.method\.unwired|memory\.method\.source|memory\.method\.pending/, '方法卡不应展示实现状态/来源/pending/缺口说明')
  assert.doesNotMatch(memBlock, /memory\.readonly\.|memory\.pending\./, '不应再引用只读台账/pending 清单的文案键')
  // notices：仍保留依赖/冲突提示（只提示、不改值），首期偏差在前后端都过滤；列表为空时不渲染卡片
  assert.match(memBlock, /const notices = \(mem && Array\.isArray\(mem\.notices\) \? mem\.notices : \[\]\)\.filter\(\(n\) => n && n\.kind !== 'first-slice'\)/)
  assert.match(memBlock, /const noticesCard = notices\.length \? h\(/)
  assert.match(memBlock, /memory\.notices\.kind\./)
  assert.doesNotMatch(memBlock, /memory\.notices\.empty|memory\.notices\.kind\.first-slice|first-slice gap/i)
  // 产品文案不再用首期/已实现/部分实现/未接线描述面板
  assert.doesNotMatch(memBlock, /首期未实现|已实现|部分实现|未接线|首期偏差/, '产品记忆面板文案不应出现内部完成度用语')
  // 候选/争议仍保留（通过需确认、忽略立即、不传 actor），冲突/过期只读
  assert.match(memBlock, /memory\.review\.title/)
  assert.match(memBlock, /memory\.conflicts\.title/)
  assert.match(memBlock, /memory\.expired\.title/)
  assert.match(memBlock, /const reviewPending = review && Array\.isArray\(review\.pending\)/)
  // 动作：enabled/preset/set/mode/approve/dismiss/reset；approve/dismiss 用卡片 ref 作 id；不带 actor
  for (const re of [
    /\{ action: 'enabled', enabled: true \}/,
    /\{ action: 'enabled', enabled: false \}/,
    /\{ action: 'preset', preset: p\.id \}/,
    /\{ action: 'mode', mode: m\.id \}/,
    /\{ action: 'set', id, value: /,
    /\{ action: 'approve', id: sendId \}/,
    /\{ action: 'dismiss', id: sendId \}/,
    /\{ action: 'reset' \}/,
  ]) assert.match(memBlock, re, `缺动作载荷 ${re}`)
  assert.match(memBlock, /const sendId = card\.ref \? String\(card\.ref\) : card\.id !== undefined/)
  assert.doesNotMatch(memBlock, /actor\s*:/, '前端不得发送 actor')
  assert.doesNotMatch(memBlock, /verified\s*:/, '前端不得发送 verified')
  assert.doesNotMatch(memBlock, /action: '[a-z]+',\s*(?:[^}]*,\s*)?(?:actor|verified|status)\s*:/, '动作载荷不得带 actor/verified/status')
  // 确认节制：总闸关/通过/重置各一次内联确认；忽略/预设/拨动/模式立即提交
  assert.match(memBlock, /confirmRow\('off', '', t\('memory\.switch\.offConfirm'\), t\('memory\.confirm\.off'\)/)
  assert.match(memBlock, /confirmRow\('reset', '', t\('memory\.reset\.confirm'\), t\('memory\.confirm\.reset'\)/)
  assert.match(memBlock, /confirmRow\('approve', sendId, t\('memory\.review\.approveConfirm', \{ title \}\), t\('memory\.confirm\.approve'\)/)
  assert.match(memBlock, /setConfirm\(\{ kind: 'off' \}\)/)
  assert.match(memBlock, /setConfirm\(\{ kind: 'reset' \}\)/)
  assert.match(memBlock, /setConfirm\(\{ kind: 'approve', id: sendId \}\)/)
  // 成功用返回 state 整体替换 + 成功反馈；失败保留旧状态 + role=alert；忙时防重复
  assert.match(memBlock, /if \(res && res\.state && \(res\.state\.status \|\| res\.state\.memory\)\) setLive\(res\.state\)/)
  assert.match(memBlock, /setActOk\(doneText\(payload\)\)/)
  assert.match(memBlock, /catch \(e\) \{\s*setActErr\(String\(\(e && e\.message\) \|\| e\)\)/)
  assert.match(memBlock, /const busyRef = React\.useRef\(false\)/)
  assert.match(memBlock, /if \(busyRef\.current \|\| s\.busy\) return false/)
  // 刷新：忙时同样拒绝；清空未保存草稿与反馈，以服务端状态为准（失败则旧数据 + StaleError）
  assert.match(memBlock, /const refresh = \(\) => \{\s*if \(busyRef\.current \|\| s\.busy\) return\b/)
  assert.match(memBlock, /setDrafts\(\{\}\) \/\/ 刷新 = 丢弃未保存输入/)
  assert.match(memBlock, /const blocked = s\.busy \|\| isBusy/)
  assert.match(memBlock, /disabled: blocked/)
  assert.match(memBlock, /s\.busy \|\| isBusy/)
  // 四态/可访问性：ErrorState/StaleError/BusyLine/Loading 复用；role=status/alert；按钮 type=button；aria-pressed；非仅颜色
  assert.match(memBlock, /h\(ErrorState, \{ t, message: s\.error, onRetry: reload, scope: '\/okf\/net\/memory' \}\)/)
  assert.match(memBlock, /h\(StaleError, \{ t, message: s\.error, onRetry: reload, scope: '\/okf\/net\/memory' \}\)/)
  assert.match(memBlock, /h\(BusyLine, \{ t \}\)/)
  assert.match(memBlock, /h\(Loading, \{ t \}\)/)
  assert.match(memBlock, /actOk \? h\('div', \{ className: 'net-notice', role: 'status', 'aria-live': 'polite' \}, actOk\)/)
  assert.match(memBlock, /actErr \? h\('div', \{ className: 'net-alert', role: 'alert' \}/)
  assert.match(memBlock, /role: 'status', 'aria-live': 'polite'/)
  assert.ok((memBlock.match(/type: 'button'/g) || []).length >= 15, '交互控件都应是 type=button')
  assert.match(memBlock, /'aria-pressed':/)
  assert.match(memBlock, /role: 'group'/)
  assert.match(memBlock, /disabled:/)
  assert.match(memBlock, /t\('memory\.lead'\)/)
  // 三色只表角色（项目/案例/理论），记忆页不借用；候选=warn、争议=danger 且都有文字标签（非仅颜色）
  assert.doesNotMatch(memBlock, /net-tag-(?:project|case|theory)/)
  assert.match(memBlock, /st === 'disputed' \? 'net-tag-danger' : 'net-tag-warn'/)
  // 无效果数字/验收口吻
  assert.doesNotMatch(memBlock, /\d+\s*%|验收|通过率|效果提升|acceptance|sign-?off/i)
})

test('记忆页文案边界：产品文案只描述可做的操作（总闸/预设/方法/会话/候选与争议），不出现内部完成度与首期用语；无效果承诺', () => {
  assert.match(src, /'memory\.lead': '管理通用记忆：总闸、预设、本会话模式、可单独调整的方法，以及候选与争议的确认。提示只说明依赖或冲突；本页不发模型调用，不写 cobweb\/。'/)
  assert.match(src, /'memory\.lead': 'Manage general memory: master switch, presets, session mode, individually adjustable methods, and candidate\/dispute review\. Notices only flag dependencies or conflicts; this page makes no model calls and never writes cobweb\/\.'/)
  assert.match(src, /'memory\.notices\.hint': '[^']*只说明已生效配置的依赖或冲突[^']*不改值[^']*不阻塞保存/)
  assert.match(src, /'memory\.review\.hint': '[^']*actor 服务端固定[^']*本页不传/)
  assert.match(src, /'memory\.switch\.offConfirm': '[^']*不删数据/)
  assert.match(src, /'memory\.reset\.confirm': '[^']*config 默认/)
  // 失败文案：明确服务端状态未变（不冒充成功；未保存输入留在表单，可修正或刷新丢弃）
  assert.match(src, /'memory\.actionFailed': '操作失败：\{message\}；服务端状态未变/)
  assert.match(src, /'memory\.actionFailed': 'Action failed: \{message\}; the server state is unchanged/)
  // 记忆页组件整块不出现内部完成度/首期用语、效果数字/验收/签字口吻
  const m0 = src.indexOf('function MemoryPage')
  const m1 = src.indexOf('旧库管理里的只读包列表')
  const area = src.slice(m0, m1)
  assert.doesNotMatch(area, /首期|已实现|部分实现|未接线|首期偏差|验收|签字|通过率|效果提升|acceptance|sign-?off|\d+\s*%/)
})

test('记忆面板文案与渐进披露：中文选项标签、每项说明、预设短描述、折叠取舍与状态；不删预设或方法', () => {
  const memBlock = src.slice(src.indexOf('function MemoryPage'), src.indexOf('旧库管理里的只读包列表'))
  // 11 项方法说明与常用选项中文标签进中英字典（前端按 id 查表，不在 MemoryPage 写死方法 ID）
  for (const id of ['CAP-01', 'CAP-02', 'STO-01', 'STO-02', 'INJ-01', 'INJ-04', 'INJ-05', 'INJ-06', 'INJ-08', 'LIF-01', 'WRT-01']) {
    assert.match(src, new RegExp(`'memory\\.hint\\.${id}':`), `缺 ${id} 的方法说明`)
  }
  for (const oid of ['single-md', 'multi-md', 'okf', 'session', 'project', 'user', 'global', 'turn-end', 'map+snippet', 'direct', 'candidate', 'off', 'ask']) {
    assert.match(src, new RegExp(`'memory\\.opt\\.${oid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}':`), `缺选项中文标签 ${oid}`)
  }
  assert.match(memBlock, /const descKey = 'memory\.preset\.desc\.' \+ String\(p\.id\)/)
  assert.match(memBlock, /t\('memory\.presets\.more'\)/)
  assert.match(memBlock, /memOptLabel\(t, oid\)/)
  // 暂不可用的选项默认收进可展开二级列表；当前不支持的触发时机仍可显式移除
  assert.match(memBlock, /const trgUnsupported = trgs\.filter\(\(o\) => !memOptOk\(o\)\)/)
  assert.match(memBlock, /const unsupOpts = opts\.filter\(\(o\) => !memOptOk\(o\)\)/)
  assert.match(memBlock, /t\('memory\.unsupportedMore', \{ n: trgUnsupported\.length \}\)/)
  assert.match(memBlock, /t\('memory\.removeUnsupported', \{ n: unsupportedCur\.length \}\)/)
  // 预设卡不直接铺默认/推荐标签；取舍细节与状态/重置折叠
  assert.doesNotMatch(memBlock, /p\.default \? h\('span'/)
  assert.doesNotMatch(memBlock, /p\.recommended \? h\('span'/)
  assert.match(memBlock, /'details',\s*\{ className: 'net-mem-details' \},\s*h\('summary', null, t\('memory\.presets\.more'\)\)/)
  assert.match(memBlock, /const statusCard = h\(\s*'details',\s*\{ className: 'net-mem-details' \},\s*h\('summary', \{ id: 'net-mem-status-title' \}/)
  // 主操作在前：总闸/预设/会话/方法 → 状态与重置 → 提示/候选
  assert.match(memBlock, /switchCard,\s+presetsCard,\s+sessionCard,\s+methodsCard,\s+statusCard,\s+noticesCard,/)
  // 默认不删方法/预设：仍按服务端数组渲染 11 项与 5 预设
  assert.match(memBlock, /const methods = controls && Array\.isArray\(controls\.methods\) \? controls\.methods : \[\]/)
  assert.match(memBlock, /const presets = controls && Array\.isArray\(controls\.presets\) \? controls\.presets : \[\]/)
})

test('蛛网优先：默认两页（web/settings）；无当前项目给选择器/建网卡；搜索与图仍可用；旧项目/案例/理论页面已移除', () => {
  assert.match(src, /const \[view, setView\] = React\.useState\('web'\)/)
  assert.match(src, /function WebPage\(/)
  assert.match(src, /function SettingsPage\(/)
  assert.match(src, /function Picker\(/)
  assert.match(src, /project\.picker\.empty/)
  assert.match(src, /project\.picker\.initHint/)
  assert.match(src, /staleReason|verReason\(t, reason\)/)
  assert.match(src, /\/cobweb project init/)
  assert.match(src, /'nav\.legend': '项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）'/)
  // 设置页「项目」子区仍有 AgentAsk（只复制提示词）；未加载决策时不误报“未记录”，提示先读 decisions。
  assert.match(src, /current \? h\(AgentAsk, \{ t, project: current, onNotice \}\) : null/)
  assert.match(src, /'project\.askKeysUnknown'/)
  // 旧项目页：决策/方法/依据/就绪度/健康 + 让 agent（复制提示词，不自动发送/不调模型）
  assert.match(src, /project\.decisions\.influences/)
  assert.match(src, /project\.decisions\.counterfactual/)
  assert.match(src, /project\.decisions\.noInfluence/)
  assert.match(src, /project\.decisions\.noOutcome/)
  assert.match(src, /project\.decisions\.noDecidedAt/)
  assert.match(src, /project\.evidence\.adopted/)
  assert.match(src, /project\.evidence\.consulted/)
  assert.match(src, /project\.evidence\.onlyConsulted/)
  assert.match(src, /project\.evidence\.consultedNote/)
  assert.match(src, /function AgentAsk\(/)
  assert.match(src, /copyText\(prompt\)/)
  assert.match(src, /project\.askCopied/)
  // 只复制，不自动发送、不调模型
  assert.match(src, /'project\.askPrompt'/)
  assert.doesNotMatch(src, /submitMessage|sendMessage|followup\(|composer\.insert|insertText/)
  // 项目 askPrompt：agent 自己的判断、可修订、用户消息不是项目来源；不再要求“补齐检查清单”或“不要原地改写”。
  assert.match(src, /用户消息只是任务上下文，不是项目来源/)
  assert.match(src, /Decision 是你自己的判断，可原地修订、删除或改类型/)
  assert.match(src, /User messages are only task context, not a project source/)
  assert.match(src, /a Decision is your own judgment and can be revised, deleted, or retyped in place/)
  assert.doesNotMatch(src, /不要原地改写旧决定|Do not rewrite an existing choice in place/)
  assert.doesNotMatch(src, /缺少 influences\/alternatives\/outcome\/anchors\/decided_at 的决策|decisions lacking influences\/alternatives\/outcome\/anchors\/decided_at/)
  // 项目 Decision 卡片不再挂“未复盘”警告标签（case 侧保留 common.notReviewed）；outcome/review 是可选项。
  assert.doesNotMatch(src, /!f\.outcome \|\| !f\.review/)
  assert.doesNotMatch(src, /const f = d\.flags \|\| \{\}/)
  assert.match(src, /'project\.decisions\.noOutcome': '未记录（结果\/复盘可选）'/)
  assert.match(src, /'project\.decisions\.review': '复盘（可选）'/)
  assert.match(src, /'project\.decisions\.noOutcome': 'Not recorded \(outcome\/review optional\)'/)
  assert.match(src, /'project\.decisions\.review': 'Review \(optional\)'/)
  // 旧案例详情页已移除：未回看标签的字典键保留，但不再有渲染断言。
  assert.doesNotMatch(src, /it\.has_outcome \? .*common\.notReviewed/)
})

test('两页接线：蛛网按需加载图/搜索，节点与结果走 /okf/entry 新标签；设置子区按需渲染', () => {
  // 蛛网：默认只加载 graph（state 之外）；搜索按需，不预载整表。
  assert.match(src, /const \[g, reloadG\] = useNet\(/)
  assert.match(src, /api\.graph\(\{/)
  assert.match(src, /api\.search\(\{ q, scope: sc, top: String\(top\) \}\)/)
  assert.match(src, /const canMore = Boolean\(sdata\) && hits\.length < stotal && sTop > 0 && sTop < 100/)
  assert.match(src, /runSearch\(Math\.min\(100, sTop \+ 20\), true, sres\.q, sres\.scope\)/)
  assert.match(src, /web\.emptyQuery/)
  assert.match(src, /web\.browseEmpty/)
  // 图根归一：case/theory/project 条目 ref → 图根；否则理论节点 ref 不能直接当根。
  assert.match(src, /base = 'theory:' \+ base\.slice\(7\)\.split\('@'\)\[0\]\.split\('\/'\)\[0\]/)
  assert.match(src, /base = 'case:' \+ base\.slice\(5\)\.split\(/)
  // 节点/搜索结果/项目页入口：统一 openEntry → /okf/entry?ref=…&project=…（新标签，不在此页内嵌详情）。
  assert.match(src, /const entryHref = \(ref, projectId\) => \{/)
  assert.match(src, /return '\/okf\/entry\?' \+ sp\.toString\(\)/)
  assert.match(src, /window\.open\(libParam\(entryHref\(value, pid\)\), '_blank', 'noopener'\)/)
  assert.match(src, /onClick: \(\) => onOpenEntry\(n\.ref\)/)
  assert.match(src, /onClick: \(\) => onOpenEntry\(hit\.ref\)/)
  assert.match(src, /onClick: \(\) => onOpenEntry\('project:' \+ pid\)/)
  // 设置：三段子区 + 按需渲染；默认记忆；库/项目各自的组件只在对应分支出现。
  assert.match(src, /const \[section, setSection\] = React\.useState\('memory'\)/)
  assert.match(src, /if \(section === 'memory'\) \{\s*body = h\(MemoryPage, \{ api, state, t \}\)/)
  assert.match(src, /else if \(section === 'library'\) \{\s*body = h\([\s\S]*?LibraryManager, \{ api, t, onNotice \}/)
  assert.match(src, /settings\.tab\.memory/)
  assert.match(src, /settings\.tab\.library/)
  assert.match(src, /settings\.tab\.project/)
  // 不预载旧整表端点（state 之外无 project/case/theory 列表请求）。
  assert.doesNotMatch(src.slice(src.indexOf('function WebPage('), src.indexOf('function SettingsPage(')), /api\.project\(|api\.cases\(|api\.theory\(/)
})

test('案例/理论/检索/关系页与能答边界：只读、同问题不排名、推断默认关、未记录、无 score', () => {
  // 案例只读 + 作者明示 vs 推断 + 同问题/相邻/被引用
  assert.match(src, /'case\.detail\.readonly': '只读'/)
  assert.match(src, /case\.detail\.sameQuestionNote/)
  assert.match(src, /case\.detail\.inferredSwitch/)
  assert.match(src, /case\.detail\.inferredTag/)
  assert.match(src, /case\.detail\.citedByNoProjects/)
  assert.match(src, /case\.detail\.declaredAlign/)
  assert.match(src, /case\.detail\.noDecision/)
  // 理论：role/时间/版本/查阅≠采纳/推断开关/库管理
  assert.match(src, /theory\.detail\.influences/)
  assert.match(src, /theory\.detail\.consultationNote/)
  assert.match(src, /theory\.detail\.inferredSwitch/)
  assert.match(src, /theory\.detail\.packVersionStale/)
  assert.match(src, /theory\.detail\.noInfluence/)
  // 检索：facets/过滤/匹配原因/锚点/聚合/无 score
  assert.match(src, /search\.match\.question_key/)
  assert.match(src, /search\.match\.anchor/)
  assert.match(src, /search\.anchorOpen/)
  assert.match(src, /search\.unkeyed/)
  assert.match(src, /search\.filteredEmpty/)
  assert.match(src, /search\.oov/)
  assert.match(src, /search\.next\.clearFilters/)
  assert.doesNotMatch(src, /\.score\b|hit\.score|score:/)
  // 关系（蛛网）：分层/边清单/路径/开关/overlay 表单/无全局力导向；不预载案例/理论整表。
  assert.match(src, /function WebPage\(/)
  assert.match(src, /api\.graph\(/)
  assert.match(src, /api\.search\(/)
  assert.match(src, /web\.center/)
  assert.match(src, /web\.more/)
  assert.match(src, /web\.openFailed/)
  assert.match(src, /web\.emptyQuery/)
  assert.match(src, /graph\.edgeList/)
  assert.match(src, /graph\.noEdges/)
  assert.match(src, /graph\.findPath/)
  assert.match(src, /graph\.addEdge/)
  assert.match(src, /graph\.noPath/)
  assert.match(src, /graph\.inferredTag/)
  assert.match(src, /'aria-pressed': edgesOn\[k\] \? 'true' : 'false'/)
  assert.match(src, /api\.overlay\(/)
  assert.match(src, /op: 'remove_edge'/)
  // 无全局力导向
  assert.doesNotMatch(src, /forceSimulation|forceLayout|\bd3\.|\bd3\b/)
})

test('蛛网页窄栏适配与渐进披露：窄栏最多 2 层、全宽 4 层；主栏只放证据/引用边，推断/个人边与路径/边清单/补边收在高级关系', () => {
  const webBlock = src.slice(src.indexOf('function WebPage('), src.indexOf('function SettingsPage('))
  // 面板容器宽 < 600px 判为窄栏（与 CSS container query 同阈值）
  assert.match(src, /const \[narrow, setNarrow\] = React\.useState\(false\)/)
  assert.match(src, /const wrapRef = React\.useRef\(null\)/)
  assert.match(src, /typeof ResizeObserver === 'undefined'/)
  assert.match(src, /el\.clientWidth > 0 && el\.clientWidth < 600/)
  assert.match(src, /className: 'net-wrap', ref: wrapRef/)
  assert.match(src, /current,\s+narrow,\s*\}\s*const pages = PAGES\.map/)
  // 层数自适应：窄栏 1–2 层，全宽/全屏 1–4 层；超限降回 2 层且取数同用 depthShown
  assert.match(webBlock, /const depthOpts = narrow \? \['1', '2'\] : \['1', '2', '3', '4'\]/)
  assert.match(webBlock, /const depthShown = depthOpts\.includes\(depth\) \? depth : '2'/)
  assert.match(webBlock, /depth: depthShown/)
  assert.match(webBlock, /depthOpts\.map\(\(d\) => h\('option'/)
  // 主栏：根/层数 + 证据/引用边；推断/个人边收进高级关系
  assert.match(webBlock, /const edgeToggle = \(k\) => h\(/)
  assert.match(webBlock, /\['evidence', 'refs'\]\.map\(edgeToggle\)/)
  assert.match(webBlock, /\['inferred', 'personal'\]\.map\(edgeToggle\)/)
  assert.match(webBlock, /web\.extraEdgesOn/)
  assert.match(src, /'graph\.edgeKind\.informed_by': '依据'/)
  assert.match(src, /'graph\.edgeKind\.superseded_by': '取代'/)
  const mainFilter = webBlock.slice(webBlock.indexOf("className: 'net-filterrow'"), webBlock.indexOf("t('graph.note')"))
  assert.doesNotMatch(mainFilter, /\['inferred', 'personal'\]/)
  // 高级关系：更多边类型 + 路径 + 边清单 + 手工补边
  const advIdx = webBlock.indexOf("id: 'net-web-advanced'")
  assert.ok(advIdx > 0)
  const adv = webBlock.slice(advIdx)
  assert.match(adv, /graph\.moreEdges/)
  assert.match(adv, /graph\.path/)
  assert.match(adv, /edgeListEl/)
  assert.match(adv, /addForm/)
})

test('旧库动作在理论页库管理里可达：查看库/源/体检/自检/召回/看图/收进库/采用/删除/对账/停用/启用/添加源/看示例/打开目录', () => {
  // /okf/lib 动作与方法
  assert.match(src, /lib: \{/)
  assert.match(src, /state: \(\) => getJson\(libParam\(`\/okf\/lib\?session=/)
  assert.match(src, /show: \(slug\) => getJson\(libParam\(`\/okf\/lib\/show\?slug=/)
  assert.match(src, /catalog: \(q\) => getJson\(libParam\(`\/okf\/lib\/catalog\?q=/)
  assert.match(src, /act: \(op, extra = ''\) => getJson\(libParam\(`\/okf\/lib\/act\?op2=/)
  assert.match(src, /recall: \(on\) => getJson\(libParam\(`\/okf\/lib\/act\?op2=recall&on=/)
  assert.match(src, /check: \(\) => getJson\(libParam\('\/okf\/lib\/check'\)\)/)
  assert.match(src, /evalRetrieval: \(baseline\) => getJson\(libParam\(`\/okf\/lib\/eval/)
  // 动作
  for (const op of ['collect', 'adopt', 'drop', 'restore', 'notes', 'disable', 'enable', 'get', 'add-git', 'open', 'recall']) {
    assert.match(src, new RegExp(`act\\('${op.replace('-', '\\-')}'`), `缺旧库动作 ${op}`)
  }
  assert.match(src, /function LibraryManager\(/)
  assert.match(src, /library\.title/)
  assert.match(src, /library\.check/)
  assert.match(src, /library\.eval/)
  assert.match(src, /library\.recall/)
  assert.match(src, /library\.sample/)
  assert.match(src, /library\.openDir/)
  assert.match(src, /library\.addSource/)
  assert.match(src, /function PackRow\(/)
  assert.match(src, /const openViz = \(slug\) =>/)
  assert.match(src, /\/okf\/viz\/\$\{encodeURIComponent\(slug\)\}/)
  assert.match(src, /window\.open\('\/okf\/sample'/)
  // PackRow 只读蓝图/案例：保留标题/槽/缺口/案例正文；无确认/签字/门状态
  assert.match(src, /detail\.blueprints/)
  assert.match(src, /detail\.cases/)
  assert.match(src, /const \[openCase, setOpenCase\] = React\.useState\(null\)/)
  assert.match(src, /api\.lib\.concept\(`\$\{row\.slug\}\/\$\{c\.file\}`\)/)
  assert.match(src, /b\.slots/)
  assert.match(src, /b\.gaps/)
  assert.doesNotMatch(src, /onConfirm|onAiSign|AI 签|待确认|已确认/)
})

test('令牌/元数据：tokens.css 沿用宿主映射 + 角色色；package.json inject 加 locale；locale 元数据更新', () => {
  assert.match(tokensCss, /--sb-bg: var\(--dsw-alias-bg-base/)
  assert.match(tokensCss, /--sb-text: var\(--dsw-alias-label-primary/)
  assert.match(tokensCss, /--sb-role-project: #d97706/)
  assert.match(tokensCss, /--sb-role-case: #059669/)
  assert.match(tokensCss, /--sb-role-theory: #2563eb/)
  assert.match(tokensCss, /--sb-role-project: #f59e0b/)
  assert.match(tokensCss, /--sb-role-case: #10b981/)
  assert.match(tokensCss, /--sb-role-theory: #60a5fa/)
  // 目标尺寸/焦点环仍在
  assert.match(tokensCss, /--sb-target: 24px/)
  assert.match(tokensCss, /--sb-focus: 2px solid var\(--sb-ring\)/)
  assert.match(tokensCss, /:focus-visible/)
  // package.json：inject 加 @deepseek-ai/dsh-client-locale
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'))
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar-right'))
  // locale meta 更新（只更新元数据；字典在 client.js）
  assert.match(zhMeta.meta.description, /原生面板|知识网络|项目|案例|理论/)
  assert.match(enMeta.meta.description, /native panel|Knowledge Network|project|cases|theory/i)
  assert.ok(zhMeta.meta.title && enMeta.meta.title)
})

// ── vm：跑 factory / apply（假 React、假 ctx、假 window） ─────────────

function loadModule(overrides = {}) {
  let captured = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(mod) {
          captured = mod
        },
      },
      localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
      sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    },
    document: undefined,
    navigator: undefined,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    console,
  }
  sandbox.globalThis = sandbox
  // 可选注入：document（聚焦记录）、fetch（可控响应）；现有测试不传，行为不变。
  Object.assign(sandbox, overrides)
  vm.runInNewContext(src, sandbox, { filename: 'client.js' })
  assert.ok(captured, '应调用 window.__ModuleLoader__.load')
  assert.equal(captured.id, 'dsh-cobweb')
  assert.equal(typeof captured.factory, 'function')
  return captured
}

test('vm：factory 返回 inject/apply；不触发 fetch/document；组件是函数', () => {
  const captured = loadModule()
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: () => [undefined, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    useCallback: (fn) => fn,
    Fragment: 'Fragment',
  }
  const mod = captured.factory((id) => {
    assert.equal(id, 'react')
    return fakeReact
  })
  assert.deepEqual([...mod.inject], ['slots', 'sidebarRight', 'sidebarRightTabs', 'locale'])
  assert.equal(typeof mod.apply, 'function')
})

test('vm apply：locale.register 中英同键；slot locale/title；conversation.view 是原生组件不是 iframe；Chip open 打开面板', () => {
  const captured = loadModule()
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    useState: () => [undefined, () => {}],
    useEffect: () => {},
    useMemo: (fn) => fn(),
    useRef: (v) => ({ current: v }),
    useCallback: (fn) => fn,
    Fragment: 'Fragment',
  }
  const mod = captured.factory(() => fakeReact)
  const effects = []
  const registered = []
  const tabs = []
  const slots = []
  const opens = []
  const ctx = {
    effect: (fn, label) => {
      const out = fn()
      effects.push({ label, out })
      return () => {}
    },
    locale: {
      register: (ns, dicts) => {
        registered.push({ ns, dicts })
        return () => {}
      },
      bind: (ns) => (key, params) => {
        const dict = registered.find((r) => r.ns === ns)
        let s = dict ? dict.dicts.zh[key] ?? key : key
        if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v))
        return s
      },
    },
    sidebarRightTabs: {
      register: (def) => {
        tabs.push(def)
        return () => {}
      },
    },
    slots: {
      inject: (owner, cb) => {
        cb()
        return () => {}
      },
      register: (opts, comp) => {
        slots.push({ opts, comp })
        return () => {}
      },
    },
    sidebarRight: {
      openResource: (uri) => opens.push(uri),
    },
  }
  mod.apply(ctx)

  // 1) 字典：zh/en 同键、非空；关键值可读
  assert.equal(registered.length, 1)
  assert.equal(registered[0].ns, 'dsh-cobweb')
  const { zh, en } = registered[0].dicts
  const zk = [...Object.keys(zh)].sort()
  const ek = [...Object.keys(en)].sort()
  assert.deepEqual(zk, ek, 'zh/en 必须同键')
  assert.ok(zk.length >= 150)
  assert.equal(zh['nav.title'], '知识网络')
  assert.equal(en['nav.title'], 'Knowledge Network')
  assert.equal(zh['page.graph'], '关系')
  assert.equal(en['page.graph'], 'Relations')
  assert.equal(zh['page.memory'], '记忆')
  assert.equal(en['page.memory'], 'Memory')
  // 记忆页字典成组进 zh/en（第 6 页；同键由上面 deepEqual 守）
  const memKeys = zk.filter((k) => k.startsWith('memory.'))
  assert.ok(memKeys.length >= 100, `记忆页字典键不足：${memKeys.length}`)
  assert.ok(memKeys.includes('memory.title') && memKeys.includes('memory.actionFailed') && memKeys.includes('memory.review.approveConfirm'))
  for (const k of zk) {
    assert.equal(typeof zh[k], 'string', `zh[${k}] 应为字符串`)
    assert.ok(zh[k].length > 0, `zh[${k}] 不应为空`)
    assert.equal(typeof en[k], 'string', `en[${k}] 应为字符串`)
    assert.ok(en[k].length > 0, `en[${k}] 不应为空`)
    // 占位符一致：{x} 集合相同（翻译不能丢占位符）
    const ph = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
    assert.deepEqual(ph(zh[k]), ph(en[k]), `占位符不一致：${k}`)
  }
  // 中文字符串里出现拉丁直引号是允许的；但不应残留未翻译的 key 形式
  assert.ok(Object.entries(zh).filter(([k, v]) => v === k).length === 0, 'zh 字典不应有值等于键的占位')
  assert.ok(Object.entries(en).filter(([k, v]) => v === k).length === 0, 'en 字典不应有值等于键的占位')

  // 2) sidebarRightTabs：title/guide 走字典；canOpen 只认面板 URI
  assert.equal(tabs.length, 1)
  const tab = tabs[0]
  assert.equal(tab.id, 'dsh-cobweb')
  assert.equal(tab.kind, 'scribe')
  assert.equal(tab.title(), '知识网络')
  assert.equal(tab.guide.length, 1)
  assert.equal(tab.guide[0].title(), '知识网络')
  assert.match(tab.guide[0].description(), /项目|案例|理论/)
  assert.equal(tab.canOpen('dsh-resource://cobweb/panel'), true)
  assert.equal(tab.canOpen('dsh-resource://other/x'), false)
  assert.equal(tab.canOpen('https://example.com'), false)
  const iconEl = tab.icon(16)
  assert.equal(typeof iconEl.type, 'function', 'icon 返回宿主可渲染的组件元素（不依赖宿主内部图标）')
  assert.equal(iconEl.props.size, 16)
  const svgEl = iconEl.type({ size: 16 })
  assert.equal(svgEl.type, 'svg')
  assert.equal(svgEl.props.width, 16)

  // 3) 三处 slot 注册：都带 locale: 'dsh-cobweb'，组件都是函数
  assert.equal(slots.length, 3)
  const byName = Object.fromEntries(slots.map((s) => [s.opts.name, s]))
  assert.ok(byName['sidebar.right.pane.tab'])
  assert.ok(byName['conversation.view'])
  assert.ok(byName['conversation.composer.dock'])
  for (const s of slots) {
    assert.equal(s.opts.locale, 'dsh-cobweb', `${s.opts.name} 应带 locale`)
    assert.equal(typeof s.comp, 'function', `${s.opts.name} 组件应为函数`)
  }
  // 面板与全宽注入 sessionId；dock 注入 open
  assert.equal(byName['sidebar.right.pane.tab'].opts.key, 'dsh-cobweb')
  const panelInjected = byName['sidebar.right.pane.tab'].opts.inject('s-1')
  assert.equal(panelInjected.sessionId, 's-1')
  const viewOpts = byName['conversation.view'].opts
  assert.equal(viewOpts.name, 'conversation.view')
  assert.equal(viewOpts.id, 'scribe-knowledge')
  assert.equal(viewOpts.label(), '知识网络')
  const viewInjected = viewOpts.inject('s-1')
  assert.equal(viewInjected.sessionId, 's-1')
  // conversation.view 组件返回原生 NetApp（layout=full），不是 iframe / 不是字符串 URL
  const viewEl = byName['conversation.view'].comp({ sessionId: 's-1', t: (k, p) => {
    const v = zh[k] ?? k
    return p ? Object.entries(p).reduce((acc, [kk, vv]) => acc.split(`{${kk}}`).join(String(vv)), v) : v
  } })
  assert.equal(viewEl.type.name, 'NetApp')
  assert.equal(viewEl.props.layout, 'full')
  assert.equal(viewEl.props.sessionId, 's-1')
  assert.equal(typeof viewEl.props.t, 'function')
  // Panel 同组件，layout=panel
  const panelEl = byName['sidebar.right.pane.tab'].comp({ sessionId: 's-2', t: (k) => zh[k] ?? k })
  assert.equal(panelEl.type.name, 'NetApp')
  assert.equal(panelEl.props.layout, 'panel')
  // Chip：渲染按钮；点击调用 open() → sidebarRight.openResource(PANEL_URI)
  const dock = byName['conversation.composer.dock'].opts
  const injected = dock.inject('s-1')
  assert.equal(injected.sessionId, 's-1')
  assert.equal(typeof injected.open, 'function')
  const chipEl = byName['conversation.composer.dock'].comp({ sessionId: 's-1', open: injected.open, t: (k) => zh[k] ?? k })
  assert.equal(chipEl.type, 'button')
  chipEl.props.onClick()
  assert.deepEqual(opens, ['dsh-resource://cobweb/panel'])
  // 重开一次 chip 的 open 也不抛（侧栏没开时静默失败）
  const chipEl2 = byName['conversation.composer.dock'].comp({ sessionId: 's-1', open: () => { throw new Error('nope') }, t: (k) => zh[k] ?? k })
  assert.doesNotThrow(() => chipEl2.props.onClick())
})

// ── vm 轻量渲染 harness：只驱动 NetApp 自身 hooks（子组件保持元素对象，不展开） ──
// 用来断言键盘/点击后的焦点落点、刷新失败/刷新中的可见状态；不是浏览器渲染测试。
function treeAll(node, out = []) {
  if (Array.isArray(node)) {
    for (const n of node) treeAll(n, out)
    return out
  }
  if (!node || typeof node !== 'object') return out
  out.push(node)
  if (node.children) for (const c of node.children) treeAll(c, out)
  return out
}
const textOf = (node) => (typeof node === 'string' ? node : Array.isArray(node) ? node.map(textOf).join(' ') : node && node.children ? node.children.map(textOf).join(' ') : '')
const tickOnce = () => new Promise((resolve) => setTimeout(resolve, 0))

function mountNetApp({ fetchImpl } = {}) {
  const focused = []
  // document 桩：任何 id 都返回可聚焦对象并记录；ensureTokens/ensureCss 因 getElementById 为真直接返回。
  const doc = { getElementById: (id) => ({ id, focus: () => focused.push(id) }) }
  const captured = loadModule({ document: doc, fetch: fetchImpl || (() => new Promise(() => {})) })
  let hookIndex = 0
  const hooks = []
  let scheduled = []
  let pending = false
  const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Fragment: 'Fragment',
    useState(init) {
      const i = hookIndex++
      if (!(i in hooks)) hooks[i] = { value: typeof init === 'function' ? init() : init }
      const cell = hooks[i]
      const set = (next) => {
        const value = typeof next === 'function' ? next(cell.value) : next
        if (Object.is(value, cell.value)) return
        cell.value = value
        pending = true
      }
      return [cell.value, set]
    },
    useRef(init) {
      const i = hookIndex++
      if (!(i in hooks)) hooks[i] = { current: init }
      return hooks[i]
    },
    useMemo(fn, deps) {
      const i = hookIndex++
      if (!(i in hooks) || !sameDeps(hooks[i].deps, deps)) hooks[i] = { deps, value: fn() }
      return hooks[i].value
    },
    useCallback(fn, deps) {
      const i = hookIndex++
      if (!(i in hooks) || !sameDeps(hooks[i].deps, deps)) hooks[i] = { deps, value: fn }
      return hooks[i].value
    },
    useEffect(fn, deps) {
      const i = hookIndex++
      const prev = hooks[i]
      if (prev && sameDeps(prev.deps, deps)) return
      hooks[i] = { deps, fn, cleanup: prev ? prev.cleanup : undefined }
      scheduled.push(i)
    },
  }
  const mod = captured.factory(() => react)
  const registered = []
  const slots = []
  const ctx = {
    effect: (fn) => {
      fn()
      return () => {}
    },
    locale: {
      register: (ns, dicts) => {
        registered.push({ ns, dicts })
        return () => {}
      },
      bind: (ns) => (key, params) => {
        const dict = registered.find((r) => r.ns === ns)
        let s = dict ? dict.dicts.zh[key] ?? key : key
        if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v))
        return s
      },
    },
    sidebarRightTabs: { register: () => () => {} },
    slots: {
      inject: (owner, cb) => {
        cb()
        return () => {}
      },
      register: (opts, comp) => {
        slots.push({ opts, comp })
        return () => {}
      },
    },
    sidebarRight: { openResource: () => {} },
  }
  mod.apply(ctx)
  const zh = registered[0].dicts.zh
  const t = (key, params) => {
    let s = zh[key] ?? key
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v))
    return s
  }
  const viewComp = slots.find((s) => s.opts.name === 'conversation.view').comp
  const viewEl = viewComp({ sessionId: 's-1', t })
  const NetApp = viewEl.type
  let tree = null
  const render = () => {
    hookIndex = 0
    scheduled = []
    return NetApp(viewEl.props)
  }
  // 跑一轮 render + 已调度的 effects，直到没有新的 state/effect。
  const flush = () => {
    pending = false
    tree = render()
    for (let guard = 0; guard < 40; guard++) {
      if (!scheduled.length && !pending) break
      const list = scheduled
      scheduled = []
      for (const i of list) {
        const e = hooks[i]
        if (e.cleanup) e.cleanup()
        const cleanup = e.fn()
        e.cleanup = typeof cleanup === 'function' ? cleanup : undefined
      }
      if (pending) {
        pending = false
        tree = render()
      }
    }
    return tree
  }
  return { flush, focused, t, zh, getTree: () => tree }
}

test('vm：roving tablist 键盘切换焦点落在新 tab；鼠标点击仍聚焦页标题；设置页默认记忆子区', () => {
  const { flush, focused } = mountNetApp()
  let tree = flush()
  const all = () => treeAll(tree)
  const tablist = () => all().find((el) => el.props && el.props.role === 'tablist')
  const tab = (id) => all().find((el) => el.props && el.props.id === 'net-tab-' + id)
  const press = (key) => {
    let prevented = false
    tablist().props.onKeyDown({ key, preventDefault: () => { prevented = true } })
    tree = flush()
    return prevented
  }
  // 初始：蛛网 tab 选中且可 Tab 进入；未聚焦任何元素
  assert.equal(tab('web').props['aria-selected'], 'true')
  assert.equal(tab('web').props.tabIndex, 0)
  assert.equal(tab('settings').props.tabIndex, -1)
  assert.deepEqual(focused, [])
  // →：焦点落新 tab（net-tab-settings）；设置页默认渲染记忆子区（MemoryPage 拿到 api.memory/memoryAct 与 state）。
  assert.equal(press('ArrowRight'), true)
  assert.equal(focused.at(-1), 'net-tab-settings')
  assert.equal(tab('settings').props['aria-selected'], 'true')
  assert.equal(tab('settings').props.tabIndex, 0)
  assert.equal(tab('web').props.tabIndex, -1)
  const setPanel = all().find((el) => el.props && el.props.id === 'net-panel-settings')
  assert.ok(setPanel, '→ 后应出现设置页 tabpanel')
  assert.equal(setPanel.props.role, 'tabpanel')
  assert.equal(setPanel.props['aria-labelledby'], 'net-tab-settings')
  assert.equal(setPanel.props.hidden, false)
  const settingsEl = all().find((el) => typeof el.type === 'function' && el.type.name === 'SettingsPage')
  assert.ok(settingsEl, '→ 后应渲染 SettingsPage 元素')
  assert.equal(typeof settingsEl.props.api.memory, 'function')
  assert.equal(typeof settingsEl.props.api.memoryAct, 'function')
  assert.ok(Object.prototype.hasOwnProperty.call(settingsEl.props, 'state'))
  // 记忆子区默认由 SettingsPage 的 useState('memory') + section 分支渲染（静态测试守；轻量 harness 不展开子组件）。
  assert.match(src, /const \[section, setSection\] = React\.useState\('memory'\)/)
  // ← 回蛛网；End/Home 在两端往返
  press('ArrowLeft')
  assert.equal(focused.at(-1), 'net-tab-web')
  assert.equal(tab('web').props['aria-selected'], 'true')
  press('End')
  assert.equal(focused.at(-1), 'net-tab-settings')
  press('Home')
  assert.equal(focused.at(-1), 'net-tab-web')
  // 键盘切换全程不得出现页标题焦点（旧 bug：goPage 的标题 effect 在渲染后抢走焦点）
  assert.ok(!focused.some((id) => id.startsWith('net-page-title-')), `键盘切 tab 不应聚焦页标题：${focused.join(',')}`)
  // 鼠标点击 tab：保留原行为 → 聚焦页标题（WebPage 的标题 id 真实存在）
  tab('settings').props.onClick()
  tree = flush()
  assert.equal(focused.at(-1), 'net-page-title-settings')
  assert.equal(tab('settings').props['aria-selected'], 'true')
  assert.equal(tab('settings').props.tabIndex, 0)
  tab('web').props.onClick()
  tree = flush()
  assert.equal(focused.at(-1), 'net-page-title-web')
  assert.equal(tab('web').props['aria-selected'], 'true')
  // 无关按键不切页、不 preventDefault、不移动焦点
  const before = focused.length
  assert.equal(press('a'), false)
  assert.equal(focused.length, before)
})

test('vm：state 刷新失败保留旧数据 + 可重试 stale alert；刷新中 root aria-busy 与小字可见', async () => {
  let calls = 0
  const fetchImpl = async () => {
    calls += 1
    if (calls === 1) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          current: null,
          projects: [],
          resolution: { source: 'none', stale: false, reason: null },
          library: { id: 'default', libraries: [{ id: 'default', name: 'default' }] },
          counts: { projects: 0, cases: 0, theories: 0 },
        }),
      }
    }
    throw new Error('state down')
  }
  const { flush, t, zh } = mountNetApp({ fetchImpl })
  let tree = flush()
  await tickOnce()
  await tickOnce()
  tree = flush()
  const all = () => treeAll(tree)
  const appEl = () => all().find((el) => el.props && String(el.props.className || '').startsWith('net-app'))
  const pageEl = () => all().find((el) => typeof el.type === 'function' && el.type.name === 'WebPage')
  const staleEl = () => all().find((el) => typeof el.type === 'function' && el.type.name === 'StaleError')
  // 正常：数据到达，无 stale alert、无整块 Loading/ErrorState，root 不 busy
  assert.ok(pageEl(), '正常加载后应渲染蛛网页元素')
  const oldData = pageEl().props.state
  assert.ok(oldData)
  assert.equal(appEl().props['aria-busy'], undefined)
  assert.equal(staleEl(), undefined)
  assert.ok(!all().some((el) => typeof el.type === 'function' && el.type.name === 'Loading'))
  // 点刷新：请求未回 → root aria-busy + 头部小字“正在刷新…”，旧数据仍在且不阻塞
  const refreshBtn = all().find((el) => el.type === 'button' && el.props.title === t('nav.refresh'))
  assert.ok(refreshBtn, '应有刷新按钮')
  refreshBtn.props.onClick()
  tree = flush()
  assert.equal(appEl().props['aria-busy'], 'true')
  assert.ok(
    all().some((el) => el.type === 'span' && el.props.className === 'net-busy' && el.props.role === 'status' && el.props['aria-busy'] === 'true' && textOf(el.children) === t('state.refreshing')),
    '刷新中应有 aria-busy 小状态文字',
  )
  assert.equal(pageEl().props.state, oldData, '刷新中旧数据仍传给页面')
  assert.equal(staleEl(), undefined, '刷新中先清掉旧错误')
  // 失败：root 不再 busy；旧数据仍是同一对象；顶部 StaleError 可重试且文案说明在显示旧数据
  await tickOnce()
  await tickOnce()
  tree = flush()
  assert.equal(appEl().props['aria-busy'], undefined)
  assert.equal(pageEl().props.state, oldData, '刷新失败后旧数据仍在（同一 data 对象）')
  const stale = staleEl()
  assert.ok(stale, '刷新失败应出现 StaleError')
  assert.equal(stale.props.message, 'state down')
  assert.equal(stale.props.scope, '/okf/net/state')
  assert.equal(typeof stale.props.onRetry, 'function')
  const staleTree = stale.type(stale.props)
  const staleText = textOf(staleTree)
  assert.match(staleText, /读取失败：state down/)
  assert.ok(staleText.includes(zh['state.staleData']), 'stale alert 应说明正在显示旧数据')
  const retryBtn = treeAll(staleTree).find((el) => el.type === 'button' && textOf(el.children) === t('common.retry'))
  assert.ok(retryBtn, 'stale alert 应带重试按钮')
  // 旧数据保留：不退回整块 ErrorState/Loading；alert 位于内容区之前
  assert.ok(!all().some((el) => typeof el.type === 'function' && (el.type.name === 'ErrorState' || el.type.name === 'Loading')))
  const wrapEl = all().find((el) => el.props && el.props.className === 'net-wrap')
  assert.ok(wrapEl.children.indexOf(stale) >= 0 && wrapEl.children.findIndex((c) => c && c.props && c.props.id === 'net-content') > wrapEl.children.indexOf(stale), 'stale alert 应在数据区顶部（内容之前）')
  // 重试：再次进入 busy（旧数据仍在），再次失败后仍回到可重试 stale alert
  retryBtn.props.onClick()
  tree = flush()
  assert.equal(appEl().props['aria-busy'], 'true')
  assert.equal(pageEl().props.state, oldData)
  assert.equal(staleEl(), undefined)
  await tickOnce()
  await tickOnce()
  tree = flush()
  assert.ok(staleEl(), '重试失败后 stale alert 应再次出现')
  assert.equal(pageEl().props.state, oldData)
  assert.equal(calls, 3)
})

test('vm：旧库管理动作不经过命令/模型；面板组件闭包不引用 /okf/dash 或 iframe', () => {
  const captured = loadModule()
  // 在源码层面：apply 里只注册 locale/tab/三个 slot；不发起任何网络请求
  const applyBlock = src.slice(src.indexOf('apply(ctx) {'))
  assert.doesNotMatch(applyBlock, /fetch\(/)
  assert.doesNotMatch(applyBlock, /createElement\('iframe'|h\('iframe'|\biframe\b/i)
  assert.doesNotMatch(applyBlock, /\/okf\/dash/)
  assert.doesNotMatch(applyBlock, /commands\.|tools\.execute/)
  // 所有 fetch 目标只允许 /okf/net/* 与 /okf/lib/*
  const fetches = [...src.matchAll(/fetch\(([^\n]*)/g)].map((m) => m[1])
  assert.ok(fetches.length >= 2)
  for (const f of fetches) {
    assert.match(f, /^(path|libParam\()/, `fetch 目标应走 /okf/net 或 /okf/lib：${f.slice(0, 60)}`)
  }
  assert.match(src, /const getJson = async \(path\) => \{\s*const r = await fetch\(path, \{ headers: \{ 'x-scribe': '1' \}/)
})
