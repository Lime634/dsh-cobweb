# 两页 UI（蛛网/设置）与按需条目 HTML 页：设计与实现记录（2026-12-26，已随 0.4.0 发布）

> 状态：**两页壳、蛛网按需加载/搜索与只读条目页 `/okf/entry` 已落地**（随 `0.4.0` 发布；0.4.0 于 2026-12-26 发布到 GitHub 与个人索引、2026-12-27 补发 npm）。面板从六页整合为「蛛网」「设置」两页：蛛网默认只加载当前项目根的状态与 ego 图（深度 2、上限 80），搜索按需（20 起、每次 +20、上限 100）；节点与搜索结果统一在新标签打开只读服务端 HTML 页 `/okf/entry`；设置页分「记忆 / 知识库 / 项目」三子区，默认记忆，只挂载当前子区。**2026-12-27 未发版更新：** 记忆面板文案与渐进披露见 [18](./18-memory-panel-copy-and-disclosure.md)；蛛网页按容器宽自适应（窄栏列表 + 1–2 层，全宽/全屏图 + 1–4 层；推断/个人边与路径/边清单/手工补边收进「高级关系与边类型」）见 [19](./19-spider-web-adaptive-disclosure.md)。
> 依据：[15 记忆面板首期](./15-memory-panel.md) 已把 `/memory` 设置/候选确认接进面板；本次只做已确认的范围——两页壳、条目详情出面板、搜索按需分页（范围 1/4/5）；**缓存（2）与虚拟滚动（3）未做**。`/okf/entry` 是 `index.js` 新注册的独立只读路由，不走 `/okf/net/*`，也不改 `/okf/net`、`/okf/lib` 的既有契约。
> 历史：[14](./14-memory-first-slice.md)、[15](./15-memory-panel.md) 与 `CHANGELOG.md` 旧条目保留原文；其中「六页」「第 6 页『记忆』」「原五页」是当时状态，当前页面结构以本文与 [cobweb/](../../cobweb/) 为准。旧六页的组件（`ProjectPage`、`CaseDetail`、`CasesPage`、`TheoryPage`、`SearchPage` 等）仍留在 `client.js` 里，但已不挂到导航；2026-12-26 的面板切片决定（[记忆面板按键](../../cobweb/decisions/2026-12-26-memory-panel-buttons.md)）已标 superseded，`/okf/net/memory` 子集与 11 个 WIRED 控件本身仍有效。
> 运行状态：`/okf/entry` 需要 3080 后端重启后才会加载（client-only 的蛛网/设置改动刷新页面即可）；重启与实测结果见 §4，未实测到的不写成已验证。本页是**实现记录**，不是验收/签字，也不证明内容正确或用户好用。

## 1. 范围

| 块 | 本次做 | 不做 / 边界 |
|---|---|---|
| 面板结构 | 两页：`web`（蛛网，默认）与 `settings`（设置）；保留 roving tablist（←/→/Home/End）、访问过才挂载、面板 `hidden` 切换、标题焦点 | 不再是六页；不保留旧页面的导航入口；旧组件不删除 |
| 蛛网页 | 当前项目根 ego 图（深度 2、limit 80、边默认 `evidence`）；节点 `+`/`−` 展开决定/锚点；高级关系与边类型（推断/个人边、路径、边清单、复制、删/加 overlay 边）；搜索按需分页；点节点/结果/「以此为中心」 | 不预载 project/case/theory 整表；无全局力导向/全库根；缓存、虚拟滚动未做；搜索无 offset/cursor |
| 设置页 | 记忆 / 知识库 / 项目三子区，默认记忆；只渲染当前子区；记忆仍是 `MemoryPage` 原有的 11 个 WIRED 控件等能力；知识库仍是 `LibraryManager`；项目含当前项目卡、打开项目页、AgentAsk、Picker | 不是 91/80 全量设置页；不新增写入入口/模型工具；知识库/项目行为沿用原组件 |
| 条目页 | `GET /okf/entry`：项目总览/项目概念/决定/锚点、案例/决定/锚点、理论包/节点；只读服务端 HTML；安全 Markdown、结构化字段、关系区；内部链接保留 `ref`/`project`/`library`；400/404 友好错误页；严格 CSP、无外部资源；不记 activity、不写文件、不要求 `x-scribe` | 不做编辑/评论/审批/收藏；不替代 `cobweb_*`、`/cobweb` 或面板；无客户端数据加载（关掉 JS 也能读） |
| 搜索分页 | 提交/浏览时 `top=20`；「再看 20 条」重发 `top+20`，上限 100；空查询 + `all` 不发请求并提示；按范围浏览 | `/okf/net/search` 无 offset；加载更多是扩大 `top` 重查，不是稳定游标分页 |
| 旧组件 | 保留未接线代码与 `test/client-wiring.test.js` 的旧边界断言 | 不可从 UI 进入；清理/删除留待后续，删前先处理对应断言 |

## 2. 背景与取舍

- **六页的成本**：旧面板一个壳里六个 tab，项目/案例/理论三页各自请求 `/okf/net/project|case|theory` 的整表；当前本机库有 77 个案例、3151 个理论节点（项目网 43 概念/15 决策，2026-12-26 `cobweb_check` 实测）。打开面板、切换 tab 都可能拉整表；而三页里大量内容只是「看关系」或「改设置」。用户实际要看的是**关系**与**设置**两件事。
- **蛛网以关系为中心**：只保留一张按根展开的图（默认当前项目、深度 2、上限 80、边默认证据）；不同的根（项目/案例/理论包）通过搜索「以此为中心」或根选择进入；案例/理论/项目的详情不再塞回面板，而是新标签打开只读 HTML 页。这样详情可链接、可刷新、可前进/后退，也不占面板状态。
- **设置归设置**：记忆（设置与候选确认）、知识库（库管理动作）、项目（当前项目、切换、AgentAsk）都是设置性/管理性内容，收进设置页三个子区；默认记忆，保留 15 的入口直达与能力不变。
- **搜索按需**：默认从 20 条起；只有点「再看 20 条」才扩大 `top`。不预载 77 案例/3151 理论节点；空查询只在选择范围时浏览。
- **明确不做 2/3**：缓存与虚拟滚动不在批准范围；用「默认只加载当前项目图 + limit 80 + 搜索上限 100 + 只挂当前子区」控制成本。图/列表更大时仍会截断，超限提示 `graph.truncated`。
- **旧组件留作未接线代码**：本轮不删旧六页组件，因为旧边界断言（案例只读/同问题不排名/未记录/无 score 等）与部分行为仍被 `test/client-wiring.test.js` 静态断言；它们不是当前 UI，也不应再被文档/cobweb 说成现状。清理或迁移断言是后续工作。
- **面板切片决定不再当前**：[记忆面板按键](../../cobweb/decisions/2026-12-26-memory-panel-buttons.md) 中「加第 6 页」的页面位置已被 [两页 UI 决定](../../cobweb/decisions/2026-12-26-two-page-web-ui.md) 取代；`/okf/net/memory` GET/POST、11 个 WIRED 控件、人确认与写门边界都保留，只是 `MemoryPage` 现在挂在设置页默认子区。

## 3. 实现

### 3.1 两页壳（`client.js` 的 `NetApp`）

- `PAGES` 只有两项：`{ id: 'web', labelKey: 'page.web' }` 与 `{ id: 'settings', labelKey: 'page.settings' }`；`view` 默认 `'web'`，`visited` 初始 `{ web: true }`。切到设置才挂载 `SettingsPage`；面板为 `net-panel-<id>`，只在当前页去 `hidden`；tab 为 `net-tab-<id>`，页标题为 `net-page-title-<id>`。
- roving tablist 保留：←/→/Home/End 在两项间切换，`focusTarget` 在新 tab 渲染后落焦点；鼠标点击 tab 仍聚焦新页标题。
- `entryHref(ref, projectId)` 生成 `/okf/entry?ref=…&project=…`；`openEntry(ref, projectId)` 只接受 `project:`/`case:`/`theory:` 前缀，非法 ref 只给 `web.openFailed` 提示、不打开窗口；项目 ref 的 pid 优先取 ref 自身，否则用传入 `projectId`/当前项目；`window.open(libParam(entryHref(value, pid)), '_blank', 'noopener')`，多库的 `library` 参数由 `libParam` 保留。
- 入口接线：蛛网节点 `onOpenEntry(n.ref)`、搜索结果 `onOpenEntry(hit.ref)`、设置页项目卡的「打开项目页」`onOpenEntry('project:' + pid)`；设置页项目卡还有「去蛛网」`onGoto('web')`。
- 无当前项目：蛛网页仍显示搜索与 Picker（选择/无项目提示），不加载图；设置页项目子区显示无当前项目卡与 Picker。

### 3.2 蛛网页（`WebPage`）

- **默认图**：`api.graph({ root: rootSel || undefined, depth: depth || '2', edges: edgeKey || 'evidence', expand, from, to, limit: 80 })`；`enabled = rootSel || current`。`edgesOn` 初始 `{ evidence: true, refs: false, inferred: false, personal: false }`；深度 1–4 可选（2026-12-27 未发版后：窄栏 1–2 层，全宽/全屏 1–4 层；见 19）。根：当前项目（默认）、搜索「以此为中心」归一后的 `case:<id>` / `theory:<pack>` / `project:<pid>`；`extraRoot` 与根选择器承接非当前根。
- **图交互**：节点点击 → 新标签条目页；节点 `+`/`−` 展开/收起内部决定/锚点（`expand` 参数）；窄屏分层列表不重复画 `contains` 边（结构已由层级表达；SVG 与高级边清单仍保留）；分层列 + 简化 SVG 沿用。**不做**全局力导向/全库根。
- **窄面板**：`.net-app` 是 inline-size 容器；内容宽 < 600px 时隐藏图列、显示关系列表与「窄面板显示关系列表；点右上角「全屏」或拉宽面板可看关系图。」提示；≥ 600px 时显示分层列与简化 SVG。右栏默认 600px 内容宽，故默认即显示图（内容宽按 padding 内计算：`.net-app` 624px − 左右 12px = 600px）；320–350px 窄栏走列表。
- **高级关系工具**（`advOpen` 折叠）：路径（from/to → `graph.path`，未找到给 `graph.noPath`）、边清单（分组标签、推断标、选中看详情、复制 `from -> to`、推断 overlay 边可删、`op: 'remove_edge'`）、手工补边（`aligns_with` 必填证据、`related` 可选；`POST /okf/net/overlay`）。失败在 `role="alert"` 的 notice 显示；推断/个人边默认关闭，打开时仍带「推断·非事实·不进证据」提示。
- **搜索**：提交时 `runSearch(20, false)`；空查询 + `all` 不发请求，显示 `web.emptyQuery`；只选范围（空查询 + project/case/theory）按范围浏览；`api.search({ q, scope, top })` 结果只列条目（类型、标题、`question_key`、片段、引用缩写）；结果行「打开」走 `openEntry`；有 `case:`/`theory:`/`project:` 根时提供「以此为中心」，先把条目 ref 归一成根（去掉 `#…`、理论 digest/路径、项目相对路径）再居中；加载更多 `runSearch(Math.min(100, sTop + 20), true, …)`，追加期间保留旧结果，失败保留旧结果并可重试；到 100 或已全部显示时给出对应提示；不显示 score。
- **旧数据/刷新**：图失败但有旧数据时显示可重试 `StaleError`；`aria-busy` 与 `net-busy` 小字；`limits.truncated` 时显示省略计数；overlay 相关 notes 以 `role="status"` 展示。

### 3.3 设置页（`SettingsPage`）

- `section` 默认 `'memory'`；三个子区按钮用 `aria-pressed`（`memory` / `library` / `project`），容器 `role="group"`、`aria-label` 为「设置」；只渲染当前子区 `body`，其余子区组件不挂载、不发请求。
- 记忆：直接挂 `MemoryPage`（原第 6 页能力：总闸开/关（关前行内确认）、5 预设、11 个 WIRED 方法控件、本会话 `auto/write-only/off`、候选通过（行内确认）/忽略、只读 notices/pending/冲突/过期/issues；未接线/design 只读无按钮；`GET/POST /okf/net/memory`、`session`+`cwd`、失败保留旧状态、actor 服务端固定等全部沿用）。
- 知识库：`settings.libraryLead` + `LibraryManager`（原理论页「库管理」动作：state/show/catalog/act/check/eval 等，经 `/okf/lib`）。
- 项目：当前项目卡（名称、pid、root、「打开项目页」新标签、「去蛛网」）；`AgentAsk` 只复制提示词、不自动发送/不调模型；`Picker` 切换/清除项目；无当前项目时给提示卡。

### 3.4 条目页 `/okf/entry`（`src/net/entry.js` + `index.js`）

- **路由**：`index.js` 在 `ctx.inject([webServer])` 内注册 prefix `/okf/entry`（resource GET），与 `/okf/viz` 一样经 `withLibrary` 切库。`GET /okf/entry?ref=<URL 编码 ref>&project=<pid>&library=<lib id>`；不需要 `x-scribe`；不记 activity、不写项目/库/状态/overlay；不调用 `buildSearch`/`buildGraph`/`buildProject`。
- **ref 范围**：`project:<pid>`（项目总览）、`project:<pid>/<rel>`（项目概念/决定）、`project:<pid>#aN`（项目锚点）、`case:<id>`、`case:<id>#dN`（决定聚焦）、`case:<id>#aN`、`theory:<pack>@<digest>/<rel>`、`theory:<pack>`（包概览）。未知/未解析 ref 只显示纯文本，不造坏链；缺失/非法参数给 400，找不到给 404；错误页是简短 HTML，不泄露堆栈/内部路径/notes，500 只给通用文案。
- **内容**：标题、角色/类型、正文（`viewer/markdown.js` 的 `SafeMarkdown`，原始 HTML 当文字、链接协议白名单；不引入新的不安全 HTML 拼接；所有动态文本转义）、结构化字段（决定的选择/为什么/备选/影响/结果/复盘等；案例/理论/项目各自字段）、关系区（声明影响、引用、同问题、对齐、被引用等，链到对应条目页；外链仅 http(s) 且新窗口 `noopener noreferrer`）。
- **链接与级联**：内部链接保留 `ref` + 当前 `project` + `library`（及 `theme`），从条目页点进点出不丢当前项目/库/主题；不支持的锚点类型/未解析目标降级为纯文本 + 标记，不造坏链。
- **加载**：项目概念/决定/锚点用 `loadProjectCached`（`withReadiness:false`，避免每次约 2s）；仅项目总览带 readiness（约 1s）；案例/理论复用 `buildCase`/`buildTheory`/`buildAnchor`（传 `noActivity:true`），与 `/okf/net` 的版本对账、推断标记一致，不另写一套扫描/解析。
- **安全**：严格 CSP、无外部资源（样式与主题引导内联，字体用系统字体）；无外部脚本/图片/字体/统计；`Entry` 页不依赖客户端脚本渲染，关掉 JS 仍可读；返回/复制为渐进增强。

### 3.5 旧组件与兼容面

- `ProjectPage`、`CaseDetail`、`CasesPage`、`TheoryPage`、`SearchPage` 等旧六页组件仍在 `client.js`，但 `PAGES` 不再引用；`MemoryPage` 被 `SettingsPage` 复用。`/okf/lib` 仍由知识库子区使用；`/okf/net/project|case|theory`、`/okf/net/search`、`/okf/net/graph`、`/okf/net/anchor` 等只读端点与 `/okf/net/overlay` 契约不变；`/okf/net/memory` 契约不变。
- `/okf/entry` 只新增读路径，不改变 `/okf/net`、`/okf/lib`、`/okf/viz`、`/okf/dash`（保留一版）等的路由与行为。

## 4. 测试与实测

- **测试（2026-12-26 本机实跑）**：
  - 新增 `test/entry-page.test.js` 16 项（直接测 `createEntryHandler`，临时项目/库/状态目录）：案例概览/决定焦点/锚点、旧式案例 sidecar 推断 `question_keys` 证据对象、项目概览/概念/决定/锚点、理论包/概念、相对链接解析与未解析降级、外链、XSS、缺 ref/坏 ref 400、未知条目 404、POST 405 + `allow: GET, HEAD`、HEAD 空体、CSP/安全头、只读（项目/库/状态哈希不变、activity 不增）、错误页不泄露绝对路径/堆栈。
  - `test/client-wiring.test.js` 22 项（两页壳、按需加载、条目链接、设置子区、窄栏断言）；`test/glue.test.js` 24 项（自动触发用例改用 `useTempState`，避免真实 `balanced` 预设泄漏）；`test/glue-web.test.js` 33 项（路由清单加入 `/okf/entry`）。
  - 全量 `node --test test/*.test.js`：**90 个测试文件、800 / 800 通过**（0 fail、0 skip）。
  - `cobweb_check`（project 范围）：`ok: true`，43 概念 / 15 决策，0 issues / 0 warnings；`cobweb/` 变更见 [overview](../../cobweb/overview.md)、[architecture](../../cobweb/architecture.md) 与 2026-12-26 两页 UI 决定。
- **3080 实测（2026-12-26 18:xx，lead 无头 Chromium；服务已加载 `/okf/entry`，仅 `client.js` 改动时重新加载页面即取到新 bundle `rev=4f9df241648c`）**：
  - 条目页：设置页「打开项目页（新标签）」打开 `/okf/entry?ref=project%3A…&project=…` → 200、137,674 字节、标题 `项目 dsh-cobweb · 蛛网页`、`[object Object]` 0 处；页面内条目链接带 `ref` + `project`。HEAD 空体、POST 405 + `allow: GET, HEAD`、缺/坏 ref 400、未知条目 404、CSP/安全头、只读不记 activity 由 `entry-page.test.js` 固化，17:48/17:50 重启后的真实库探针也得相同结果。
  - 蛛网页默认（1400×900，右栏内容 600px）：`.net-graphcols` 显示、`.net-graphlist` 与窄栏提示隐藏；`scrollWidth == clientWidth = 624`，无横向溢出；截图 `/tmp/live-04.png`。
  - 窄栏（窗口 800×900，面板内容 314px）：显示关系列表 + 窄栏提示，图列隐藏；`scrollWidth == clientWidth = 338`，无横向溢出；截图 `/tmp/live-05.png`。
  - 设置页（1400×900）：三子区可切、默认记忆并加载真实状态；切项目后选择器显示 `· 43 概念`（无空括号）、AgentAsk 左对齐（`align-items: flex-start`）；截图 `/tmp/live-06.png`、`/tmp/live-07.png`。
- **未做**：独立 AI/人工走查、逐屏键盘/读屏/中英/主题全量核查；上面只说明这些实测点，不是验收，也不证明内容正确或用户好用。

## 5. 已知边界与未做

- **缓存与虚拟滚动未做**：没有新增面板缓存层或虚拟列表；控制成本靠默认根/深度/limit 80、搜索上限 100、只挂当前子区。大数据量下仍可能截断；`graph.truncated` 只报省略数，不提供「加载更多节点」。
- **搜索分页不是游标**：`/okf/net/search` 没有 offset/cursor；「加载更多」是扩大 `top` 重发同一查询，结果集按当前词面排序重新取前 N 条；极限 100 条；不保证跨请求稳定快照。
- **`/okf/entry` 只读**：没有编辑、评论、审批、收藏、分享按钮（复制链接可用）；不替代 `cobweb_*`/`/cobweb`/面板；不做客户端数据加载（关 JS 可读，但没有折叠/过滤等交互）。
- **旧六页组件是死代码**：`ProjectPage`/`CaseDetail`/`CasesPage`/`TheoryPage`/`SearchPage` 不可从 UI 进入；保留是因为旧断言与实现仍被引用，不是当前行为；清理留待后续。
- **重复/兼容端点仍在**：`/okf/net/project|case|theory` 不再被蛛网页调用，但仍是公开只读端点/测试对象；`/okf/lib` 仍供知识库子区使用；没有删除旧接口。
- **重启依赖**：`/okf/entry` 是服务端新路由，正在运行的 3080 进程在重启前不会提供；client-only 改动刷新页面即可。实测状态见 §4。
- **走查范围有限**：已做 lead 的无头 Chromium 走查（默认宽/窄栏/设置/条目页，见 §4），但没有独立 AI 或人工评审，也没有逐屏键盘/读屏/中英/主题的完整走查；测试全绿与截图只证明这些点，不是验收结论。
- **未做的范围 2/3**：缓存与虚拟滚动没有实现，也没有替代方案（如增量图加载、列表分页虚拟化）；留待真实使用中观测到成本后再定。

## 6. 后续

- 若真实数据下默认图/搜索/设置加载仍慢：先评估缓存（2）或虚拟滚动（3）的收益与失效语义，再决定是否立项；本轮不预埋假接口。
- 若搜索结果需要超过 100 条或稳定翻页：再考虑 `/okf/net/search` 的 offset/cursor，本轮不动该 API。
- 清理旧六页组件与对应静态断言；把仍有效的旧边界断言迁到新组件/条目页测试后再删代码。
- 补做独立/完整的浏览器走查（键盘、读屏、中英、主题、复制链接、刷新/失败态）；本轮已做 lead 的窄栏/默认宽/设置/条目页实测（§4），但不替代独立走查。

## 相关

* [15 记忆面板首期](./15-memory-panel.md)
* [14 记忆开关首期实现记录](./14-memory-first-slice.md)
* [13 记忆方法开关](./13-memory-switches-v1.md)
* [两页 UI 与按需条目页决定](../../cobweb/decisions/2026-12-26-two-page-web-ui.md)
* [HTTP 端点、/okf/net 与两页原生面板](../../cobweb/interfaces/http-and-panel.md)
* [面板、网络层、可视化与命令行工具](../../cobweb/elements/views-and-cli.md)
