// 面板接线测试（P5 §5）：静态断言 + vm 跑 factory/apply（假 React/ctx/window）。
//
// 守的是「原生五页 + /okf/net + 三色 + 当前态 + 令牌 + 字典 + 旧库动作可达 + 无 iframe/旧三栏」；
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
  // W2/W6 走查修复：代码片段/短哈希/原始 key/假控件
  assert.match(src, /t\('common\.truncated', \{ n: a\.slice\.max_chars \}\)/)
  assert.match(src, /casefile:\$\{raw\.slice\(16, 24\)\}/)
  assert.match(src, /snapshot:\$\{raw\.slice\(16, 24\)\}/)
  assert.match(src, /project\.askShow/)
  assert.match(src, /superseded_by/)
})

test('五页：PAGES 五项（项目/案例/理论/检索/关系）；唯一 tablist；tabpanel+aria-labelledby；aria-selected 与 tabIndex 同布尔', () => {
  const pagesBlock = src.slice(src.indexOf('const PAGES = ['), src.indexOf('const ANCHOR_KIND_KEYS'))
  for (const id of ['project', 'cases', 'theory', 'search', 'graph']) assert.match(pagesBlock, new RegExp(`id: '${id}'`))
  assert.match(pagesBlock, /role: 'project'/)
  assert.match(pagesBlock, /role: 'case'/)
  assert.match(pagesBlock, /role: 'theory'/)
  // 唯一 tablist（主壳 + 页内二级 tablist 用不同 aria-label；主壳 role="tablist"）
  assert.match(src, /role: 'tablist', 'aria-label': t\('nav\.title'\)/)
  assert.match(src, /role: 'tabpanel'/)
  assert.match(src, /'aria-labelledby': 'net-tab-' \+ p\.id/)
  // 当前态：一个布尔 selected 同时驱动 aria-selected 与 tabIndex；样式只读 aria 属性
  assert.match(src, /'aria-selected': selected \? 'true' : 'false'/)
  assert.match(src, /tabIndex: selected \? 0 : -1/)
  assert.match(src, /\.net-tab\[aria-selected="true"\]/)
  assert.match(src, /\.net-chip\[aria-current="location"\]/)
  assert.match(src, /\.net-row\[aria-current="location"\]/)
  assert.match(src, /\.net-btn\[aria-pressed="true"\]/)
  assert.match(src, /\.net-btn\[aria-expanded="true"\]/)
  // 不另设当前 class
  assert.doesNotMatch(src, /className:[^,\n]*['"][^'"]*\b(?:is-active|is-current|active)\b/)
  assert.doesNotMatch(src, /\.(?:is-active|is-current)\b/)
  // 页内跳转/当前区只用 aria-current="location"；行/页签不混用两个 aria
  assert.match(src, /'aria-current': activeSection === sec\.id \? 'location' : undefined/)
  assert.match(src, /role: 'tab'/)
})

test('当前态与键盘：roving tablist（←/→/Home/End）、Esc 关详情、焦点移到标题、四态/提示语义', () => {
  assert.match(src, /e\.key === 'ArrowRight'/)
  assert.match(src, /e\.key === 'ArrowLeft'/)
  assert.match(src, /e\.key === 'Home'/)
  assert.match(src, /e\.key === 'End'/)
  assert.match(src, /e\.key === 'Escape'/)
  assert.match(src, /setFocusTarget\('net-page-title-' \+ id\)/)
  assert.match(src, /setFocusTarget\('net-case-detail-title'\)/)
  assert.match(src, /setFocusTarget\('net-theory-detail-title'\)/)
  assert.match(src, /tabIndex: -1/)
  // 四态与提示
  assert.match(src, /role: 'status', 'aria-busy': 'true'/)
  assert.match(src, /role: 'alert'/)
  assert.match(src, /'aria-live': 'polite'/)
  assert.match(src, /role: 'tabpanel'/)
})

test('三色与令牌：项目橙/案例绿/理论蓝（条/点/图例）+ 角色词；组件无字面色；tokens.css 明暗两套角色色', () => {
  assert.match(src, /\.net-bar-project\{background:var\(--sb-role-project\)\}/)
  assert.match(src, /\.net-bar-case\{background:var\(--sb-role-case\)\}/)
  assert.match(src, /\.net-bar-theory\{background:var\(--sb-role-theory\)\}/)
  assert.match(src, /'role\.writable': '可写'/)
  assert.match(src, /'role\.readonly': '只读'/)
  // 每处颜色都同时有名称/字形：tab 有 label 文本，tag 有文字
  assert.match(src, /p\.role \? h\('span', \{ className: `net-bar net-bar-\$\{p\.role\}`/)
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

test('/okf/net：七只读端点 + overlay POST；x-scribe 头；library/session/project 参数；错误读 error.message', () => {
  for (const ep of ['state', 'project', 'case', 'theory', 'search', 'graph', 'anchor']) {
    assert.match(src, new RegExp(`\\b${ep}: \\(`), `缺 /okf/net/${ep}`)
  }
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

test('项目优先：有当前项目落项目页；无当前项目给选择器/建网卡且案例/理论/检索/关系仍可用', () => {
  assert.match(src, /const \[view, setView\] = React\.useState\('project'\)/)
  assert.match(src, /function Picker\(/)
  assert.match(src, /project\.picker\.empty/)
  assert.match(src, /project\.picker\.initHint/)
  assert.match(src, /staleReason|verReason\(t, reason\)/)
  assert.match(src, /\/cobweb project init/)
  assert.match(src, /'nav\.legend': '项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）'/)
  // 项目页：决策/方法/依据/就绪度/健康 + 让 agent（复制提示词，不自动发送/不调模型）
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
  // 关系：分层/边清单/路径/开关/overlay 表单/无全局力导向
  assert.match(src, /graph\.edgeList/)
  assert.match(src, /graph\.noEdges/)
  assert.match(src, /graph\.findPath/)
  assert.match(src, /graph\.addEdge/)
  assert.match(src, /graph\.noPath/)
  assert.match(src, /graph\.inferredTag/)
  assert.match(src, /'aria-pressed': edgesOn\[k\] \? 'true' : 'false'/)
  assert.match(src, /function GraphPage\(/)
  assert.match(src, /api\.overlay\(/)
  assert.match(src, /op: 'remove_edge'/)
  // 无全局力导向
  assert.doesNotMatch(src, /forceSimulation|forceLayout|\bd3\.|\bd3\b/)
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

function loadModule() {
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
