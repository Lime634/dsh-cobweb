# 变更记录

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.4.1] — 2026-12-27

**0.4.1 是补丁版本：设置 → 记忆的文案与渐进披露、蛛网页按宽度自适应与高级关系分组、中英 README 整体重构与 `0.n.x` 维护规则。** 不改 11 个可单独调整的方法、5 个预设、默认值、运行时行为、`/okf/net/memory` GET/POST 形状与 `/okf/net/graph` 契约；详见 [18](docs/plans/18-memory-panel-copy-and-disclosure.md)、[19](docs/plans/19-spider-web-adaptive-disclosure.md)、[20](docs/plans/20-readme-restructure.md) 与 [发布 0.4.1 决定](cobweb/decisions/2026-12-27-release-0-4-1.md)。

### 记忆面板文案与渐进披露（2026-12-27）

**重写设置 → 记忆面板的文案与信息层级，不改 11 个 WIRED 方法、5 个预设、默认值、运行时行为与 `/okf/net/memory` 形状。** 依据 [18 记忆面板文案与渐进披露](docs/plans/18-memory-panel-copy-and-disclosure.md)、[决定：记忆面板文案与渐进披露](cobweb/decisions/2026-12-27-memory-panel-copy-disclosure.md)。

- **方法名**：`src/memory/catalog.js` 11 个方法名改为书面直白名称（手动写入、自动记录对话、存储形态、生效范围、自动带入记忆、压缩后恢复记忆、带入内容形式、每轮带入上限、主动检索记忆、时效衰减、写入规则与审批）；同步 `docs/plans/12-memory-coverage-v1.md` §4 逐行对账表。
- **选项中文标签**：`client.js` 增加 `memory.opt.*`，把 `single-md`/`multi-md`/`okf`、`session`/`project`/`user`/`global`、`map+snippet` 等原始值、触发时机与写入策略值显示为中文；未支持项仍带「暂不可用」，但默认收进可展开的「暂不可用的选项（n）」二级列表，主列表只显示可用选项。
- **每项一句说明**：`memory.hint.*` 按服务端方法 id 查字典，MemoryPage 不写死方法 ID；说明覆盖 11 项各自的作用。
- **预设与状态**：预设卡只显示名称、当前标记与一句说明（`memory.preset.desc.*`）；默认/推荐标签不直接显示；适用/放弃/代价/说明移入可展开的取舍详情。状态与重置折叠为详情块并移到方法区之后；布尔方法卡去掉重复的「点击切换」小字。
- **提示文案**：`src/memory/relations.js` 的依赖/冲突提示改为书面、易懂中文并使用新方法名；code、severity、ids 与触发条件不变；`panel.js` 的 WRT 只读说明改书面表达。
- **测试**：`test/client-wiring.test.js` 更新 `memory.lead` 精确断言；`test/memory-relations.test.js` 更新提示文案断言；`memory-catalog` 对账表同步后 26/26。定向：client-wiring 23/23（Area 2 后 24/24）、memory-catalog 26/26、memory-relations 5/5、5 个记忆测试文件合计 59/59。全量：工作区 815 项 / 812 通过 / 3 失败（3 项语义层环境断言，与本轮改动无关；`extraCases` 基线已随库内新增案例更新为 67）；release 副本 815 项 / 812 通过 / 3 跳过 / 0 失败；见 plan 18 §4.1。
- **边界**：未改控件数量/默认/运行时、未新增 HTTP 端点、未做用户实测；服务端改动需重启服务后在 `/okf/net/memory` 生效。

### 蛛网页自适应与渐进披露（2026-12-27）

**蛛网页按面板宽度自适应层数，并把推断/个人边与关系工具收进高级关系；不改 `/okf/net/graph` 契约、默认层数（2）、`limit 80`、默认只开证据边与无全局图边界。** 依据 [19 蛛网页自适应与渐进披露](docs/plans/19-spider-web-adaptive-disclosure.md)、[决定：蛛网页自适应与渐进披露](cobweb/decisions/2026-12-27-spider-web-adaptive-disclosure.md)。

- **宽度观测**：`NetApp` 在 `.net-wrap` 上使用 `ResizeObserver`（无该 API 时跳过），`clientWidth > 0 && < 600` 判为窄栏，与 CSS `@container (min-width: 600px)` 同阈值；`narrow` 经 `pageProps` 传入 `WebPage`。
- **层数自适应**：窄栏 1–2 层（默认 2，超限降回 2），全宽/全屏 1–4 层；`api.graph` 与下拉同用 `depthShown`；选项显示为「1 层 / 2 层 / 3 层 / 4 层」，`graph.depth` 改「层数」，`graph.root` 改「关系中心」。
- **主栏与高级关系**：主栏保留关系中心、层数、证据/引用边与计数；推断/个人边移入高级区的「更多边类型」，与路径查询、边清单、添加推断或个人边同组；推断/个人边开启时主栏显示「已开启推断或个人边（见高级关系）」按钮。边开关仍使用 `aria-pressed`，未支持/推断状态不只靠颜色。
- **文案**：`web.lead`、`web.graphHint`、`web.narrowHint`、`web.advanced`/`advancedClose`、`graph.noEdges`、`graph.noRoot`、`graph.noPath`、`graph.addEdge`、`graph.addEdgeNote`、`graph.kind.*`、`graph.edgeKind.*`（依据/实现/基于/取代/引用/相关/同问题/对齐/包含）、`graph.from/to`、`graph.by/at`、`graph.edgeList` 等改为书面易懂；去掉对旧案例/理论页的引用，指向当前搜索与新标签条目页。
- **测试**：新增 `test/client-wiring.test.js` 1 项（窄栏适配与渐进披露）；定向 `client-wiring` 24/24 通过；工作区全量 815/812/3（3 项语义层环境断言失败）；release 副本 815/812/3 跳过/0 失败（见 plan 19 §3.1）。
- **边界**：未改服务端图算法/端点/上限/默认边；未做真实浏览器逐屏走查；16 号计划加后记并修正深度/高级区表述，README 由下条整体重写。`client.js` 为客户端改动，刷新页面后生效。

### README 全量重构与 0.n.x 维护规则（2026-12-27）

**中英 README 按当前能力整体重写（各 204 行 / 约 21–24KB），移除累积的历史段落、内部覆盖计数与具体机器/环境数据；新增 0.n.x 整体重构规则与步骤。** 依据 [20 README 全量重构](docs/plans/20-readme-restructure.md)、[README 维护规则](cobweb/procedures/readme-minor-release.md)。

- **结构**：头部/徽章 → 简介（四条要点）→ 目录 → 核心能力 → 快速开始（环境、5 种安装、最短路径）→ 两个入口（工具/命令、面板、HTTP 简表）→ 数据与存储 → 配置（9 行核心键 + 5 预设）→ 当前版本与边界 → 开发与测试 → 文档与记录 → 许可；中英同结构、同链接、同事实。
- **迁移**：0.4.0 发布细节、逐次后记、旧六页/P0 过渡、91 项覆盖计数与 notices 明细迁回 `CHANGELOG.md`、`docs/plans/12`–`17` 与 `cobweb/`；具体机器/测试环境、端口、窗口尺寸与本地测试计数不再出现在 README；旧「深度 1–3」改为窄栏 1–2 层、全宽/全屏 1–4 层；旧面板文案改为当前书面标签与渐进披露。
- **其他描述性文件**：`docs/DETAIL.md` §7 当前口径补记 18/19/20 与 README 规则、文档列表扩到 14–20；`docs/plans/16` 加 2026-12-27 后记并修正深度/高级区表述；`docs/DESIGN.md`、`docs/NETWORK.md` 与旧 plans 保留历史标记，不回流 README。
- **记录**：新增 `cobweb/procedures/readme-minor-release.md`（何时做、输入、步骤、检查清单、不做）；`cobweb_check`（project）`ok:true`，51 概念 / 22 决策，0 issues / 0 warnings。
- **验证**：README 相对链接存在性核对通过（中英各 14 个，0 缺失）；工作区全量 815/812/3（3 项语义层环境断言失败，见 plan 20 §4.1）；release 副本 815/812/3 跳过/0 失败；未做外部高星仓库逐篇对照、真人审读/语言审校。

### 同批加固与性能修复（2026-12-27）

工作区在 0.4.0 之后、0.4.1 发布前还完成了以下与三组改进一并发布的修复：

- **`/okf/net` 读取层短期缓存**：`src/net/core.js` 的 `readBase` 增加进程级 TTL 5 秒 + 状态目录/`annotations.json` mtime 缓存（最多 8 条），`src/net/model.js` 的 `applyOverlay` 写入后调用 `invalidateNetCache()`；不改 `/okf/net` 契约与调用方；新增 `test/net-cache.test.js`（3 项）；决定见 `cobweb/decisions/2026-12-27-net-readbase-cache.md`（`net.readbase_cache`）。面板仍无客户端缓存/虚拟滚动。
- **记忆注入确认（INJ-09 partial）**：`src/memory/service.js` 把自动带入的命中先挂 `pending`，宿主 `turn/end` 确认后提升为 `seen`，未确认超过 5 分钟自动提升（避免无限重复带入）；`markCompaction` 清空 pending；`memory_status`/`/memory health` 的 `lastInjection` 带 `pending` 计数；`implemented.js` 的 INJ-09 说明与 `test/memory-inject-capture.test.js` 新增 ack 用例同步。未实现“未调用回退提示”，INJ-09 仍为 partial。
- **`cobweb_*` 逐工具注册隔离**：`index.js` 对每个 `cobweb_*` 工具注册单独 try/catch，单个注册失败只告警、不拖垮其余工具与插件。
- **真实数据基线同步**：库内新增 2 个 `dsh-cobweb` 自身设计案例（2026-12-27，draft/unverified）后，`test/network-projects-readiness.test.js` 的 `extraCases`/`snapshot` 基线由 66 更新为 67（旧 12 案例 + 64 插件案例 + 1 试点 + 2 自设计案例）。

### 0.4.1 发布渠道与验证

- **版本同步**：`package.json` = `0.4.1`；代码回退值 `src/prompts.js`、`src/cobweb/web.js`、`src/memory/tools.js`、`src/memory/command.js` = `0.4.1`；`skills/cobweb.md`、`skills/memory.md` 的 `metadata.version` = `"0.4.1"`；生成署名 `dsh-cobweb/0.4.1`；相关版本断言同步。
- **工作区测试**：`node --test test/*.test.js` 见下方实测（定向 `client-wiring` 24/24、`memory-catalog` 26/26、`memory-relations` 5/5；5 个记忆测试文件合计 59/59）。
- **release 副本测试**：`node --test test/*.test.js` → **815 项 / 812 通过 / 3 跳过 / 0 失败**（缺 `examples/`、`research/` 夹具的 3 项按 skip；不含 `.dense` 语义层，故语义相关断言通过）；`npm pack` 产出 184 文件 / 956402 字节 / sha256 `4a5065ce8aaadb57964e3ea98dd717327ea9c0238bf8e4acb8e74578e7817d4c`。
- **GitHub**：release 提交 `532815693be243561ac751cee43b6cd5e81e1e2a`（`release: 0.4.1 记忆面板文案/蛛网自适应/README 重构（同批缓存与注入确认加固）`）；annotated tag `v0.4.1` → tag 对象 `d6f3593e183e1d0d70db30ba197268152f16e7b3` → 上述提交；`main` 与 tag 已推送并核对 `git ls-remote`。Release `https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.1`（非 draft、非 prerelease）；附件 `dsh-cobweb-0.4.1.tgz` 956402 字节、sha256 同上。
- **npm**：`dsh-cobweb@0.4.1` 于 2026-12-27 17:58:33 +08 发布成功并成为 `latest`（registry `time["0.4.1"] = 2026-12-27T09:58:33.379Z`，`publishTimestamp 1798365513`；`shasum 3d1055153ab7179729d7ce8c969cb0337211ce6c`；`integrity sha512-mDpZ4MdG1aUcSpNEoQNTqbaqsmH9EySbzV4g57p8dS49XK1AXg9gsR2x5rFWDXHB4MpZn9CsSAcJri2AhCbD4g==`）。发布时 token 未开启 bypass 2FA，返回 EOTP；经已登录维护者浏览器一次性批准后，由后台轮询用一次性 token 以 `--otp` 完成发布（未把 token 写入仓库；临时 npmrc 与 OTP 文件在 `/tmp`，发布后清理）。从 registry 下载的 `dsh-cobweb-0.4.1.tgz` 与本地 `npm pack`、GitHub 附件逐字节一致（956402 字节、sha256 `4a5065…`）。0.4.0 与 0.3.1 保留为历史版本。
- **个人索引**：`docs/market/index.json` 加入 `0.4.1`（`source.type = npm`，`publishTimestamp 1798365513`），保留 `0.4.0`（1798303163）与 `0.3.1`（1797698820）；`docs/market/index.html` 更新为 0.4.1 安装与说明。`main` 追加发布核对提交 `621ced6b0064cbf30e52e63dd674e64319aa5f83`（`docs: 0.4.1 发布核对与 npm 源索引（0.4.1/0.4.0/0.3.1）`）；GitHub API 与 Pages index 于 2026-12-27 18:04:11 +08 起返回 `0.4.1:npm:1798365513`（另含 `0.4.0:npm:1798303163`、`0.3.1:npm:1797698820`），Pages market 页 200 且显示 0.4.1（`github:Lime634/dsh-cobweb#v0.4.1`、`dsh-cobweb@0.4.1`、`dsh-cobweb-0.4.1.tgz`）。
- **知识网**：`cobweb_check`（project）`ok:true`，**52 概念 / 23 决策**，0 issues / 0 warnings；新增 [0.4.1 发布决定](cobweb/decisions/2026-12-27-release-0-4-1.md)、更新 overview/README 维护规则/相关决定与 DESIGN/DETAIL。
- **未做/边界**：未做重启 3080 后的真实浏览器逐屏复验；H4 真人 2–3 名独立走查未做；不设验收/签字/效果数字；`/okf/net` 缓存与注入确认未做用户效果对照。

## [0.4.0] — 2026-12-26

**0.4.0 是功能版本：新增通用记忆首期（11 个 WIRED 可拨、5 预设、6 个 `memory_*`、`/memory`、可选注入与轮末捕获）、记忆面板（设置 → 记忆，专用 `/okf/net/memory`）、两页 UI（蛛网/设置）与只读 `/okf/entry` 条目页、bundled `memory` skill，并完成 P0 清理（删除未接线旧页；成品面板移除内部完成度/覆盖会计与首期提示，台账留在 `/memory status --json` 与项目记录）；同时收录 2026-12-23 的加固/去用户化整改。** 记忆运行时仍是首期切片（只有 11 个可单独拨的方法；30 项未接线 partial、17 项 design，其中 12 项本期不做；无审批瀑布、模型总结捕获、语义/图/因果、外部/团队/同步/云/自更新）；不设验收/排名，不自动摘要案例，不把推断写进共享数据；工具只校形状，不校真假。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源。Decision 由 agent 自己拥有，可原地修订、删除或改类型；`outcome`/`review` 只是可选的事后记录，不设复盘流程。** 发布渠道与验证见文末「0.4.0 发布渠道与验证」。

### P0 清理、诚实重标注与记忆 skill（2026-12-26，0.4.0）

**P0-A 删旧页；P0-B 暂留面板内部完成度/覆盖会计；P0-C 从成品面板清掉内部完成度/账本/首期提示；CTL-09 补 bundled `memory` skill 与面板指南。** 依据 [P0 决定](cobweb/decisions/2026-12-26-p0-cleanup-honest-labels.md)、[CTL-09 决定](cobweb/decisions/2026-12-26-memory-skill-ctl09.md)、[17](docs/plans/17-memory-skill-and-panel-guide.md)。不设验收。

- **P0-A 两页壳落地**：删除旧 `ProjectPage`/`CaseDetail`/`CasesPage`/`TheoryPage`/`SearchPage` 及 helper；`client.js` 约 4.6k 行；保留蛛网/设置两页、设置页记忆/知识库/项目三子区与只读 `/okf/entry`；`test/client-wiring.test.js` 重写为两页/按需/入口链接/设置子区 22 项；`test/glue-web.test.js` 路由清单含 `/okf/entry`；当时全量 90 文件/800 项。
- **P0-B 诚实重标注**：面板只读区标出 24 项已实现·恒开/命令用、恒开不变量/接口、未接线 partial 与 design；`CTL-04/05/10` 保持 partial；`memory.panel`/文案/测试同步；`cobweb_check` project 0 issues/0 warnings。**这些内部计数属于 P0 过渡状态，用户已定 P0-C 清理，不当作成品内容。** 见 [P0 决定](cobweb/decisions/2026-12-26-p0-cleanup-honest-labels.md)。
- **CTL-09**：`skills/memory.md`（75 行/约 4.4k 字符；何时读写、6 工具、direct/candidate、人确认、设置 → 记忆面板指南、限制、不写 `cobweb/`）；`skills/cobweb.md` 更新记忆分工与面板入口；`index.js` 注册两个 bundled skill（rank 600）；`CTL-09` 由 partial 升 implemented（X 接口，`IMPLEMENTED_INTERFACE_METHODS` 加 `CTL-09`）；计数 **40 implemented / 34 partial / 17 design**（80 M/O 仍 31/32/17；91 = 11 可拨 + 24 恒开/命令用 + 9 恒开不变量/接口（7 I + 2 X）+ 30 未接线 partial + 17 design）；WIRED 11 项、工具/命令/面板/预设/默认均不变；面向人的用法与面板指南在 README/README.zh-CN 与 [17](docs/plans/17-memory-skill-and-panel-guide.md)。新增 `test/memory-skill.test.js`（4 项）；全量 **92 文件 / 808 项通过**（0 fail、0 skip）。
- **P0-C 产品面板清理**：成品面板不再显示内部完成度/覆盖会计/首期提示——删除只读台账卡（`24+9+30+17` 会计与清单）、pending 清单卡、方法卡的实现状态/来源/pending/缺口标签、状态卡 pending/notices 计数、预设卡 pending 行；`/okf/net/memory` GET 不再下发 `implemented/partialMethods/designMethods/wiredMethods/wiredNote/knw`，`notices` 过滤首期偏差，`controls` 仅 `{methods, presets, sessionModes}`，方法只留 `{id,name,value,enabled,source,pending,control}`；`/memory status --json` 仍保留完整台账。保留总闸、5 预设、11 控件、会话模式、候选通过/忽略与冲突/过期只读卡；不可选项改“暂不可用”，WRT risky 改产品提示，预设说明去掉内部 § 引用。`test/memory-panel.test.js` / `test/client-wiring.test.js` / `test/memory-catalog.test.js` 同步；全量仍 **92 文件 / 808 项通过**。详见 [17 §6](docs/plans/17-memory-skill-and-panel-guide.md)。
- **记录与文档**：`cobweb/` 同步两页/P0/CTL-09/P0-C 口径（P0-C 后 **46 概念 / 18 决策**；含本发布决定后 **47 概念 / 19 决策**，`cobweb_check` project `ok:true`、0 issues/0 warnings）；README/README.zh-CN 计数、skill 与面板说明更新；12/13/14/15 加 CTL-09 后记；17 加 P0-C 记录。
- **在线状态**：2026-12-26 23:19:05 重启使 CTL-09 的 `memory` skill 与 40/34/17 口径在线生效（`/tmp/dsh-web-ctl09-restart.log`：`CTL09_CHECK PASS`）；23:31:01 再次重启（PID 2002646）使 P0-C 在线：`/tmp/dsh-web-p0c-restart.log` 为 `P0C_CHECK PASS`（GET 无完成度字段、controls 仅 methods/presets/sessionModes、11 控件、notices 无 first-slice、review 保留），23:36 复核 `/okf/net/memory` 200 且形状一致；无头 Chromium 打开 3080 设置 → 记忆实看：11 项控件、候选/争议/冲突/过期保留、无首期/已实现/部分实现/未接线/完成度字样。发布 0.4.0 后本机 3080 仍运行 P0-C 代码（版本号只改落盘/打包元数据，未重启）；npm/GitHub 发布与 release 仓库验证见文末。

### 两页面板与条目 HTML 页（2026-12-26，0.4.0；后经 P0-A/P0-B/CTL-09 更新，见上节）

**面板从六页整合为两页（蛛网/设置），条目详情移出面板到只读 `/okf/entry`。** 依据 [16 两页 UI](docs/plans/16-two-page-web-ui.md)；范围 1/4/5（搜索分页、默认折叠大列表、先索引后详情），**不做 2 缓存、3 虚拟滚动**。不设验收/签字。

- **两页壳**：`client.js` 的 `NetApp` 改为 `web`（蛛网，默认）与 `settings`（设置）两页；保留 roving tablist、访问过才挂载、`hidden` 切换、标题焦点；旧 `ProjectPage`/`CaseDetail`/`CasesPage`/`TheoryPage`/`SearchPage` 当时仍存但未接线，随后按 P0 决定在 P0-A 删除；`MemoryPage` 由设置页复用。
- **蛛网**：默认只加载当前项目 ego 图（`/okf/net/graph`，根=当前项目、depth 2、limit 80、只开 evidence 边），可选深度 1–3 与边开关；节点 `+`/`−` 展开决定/锚点；高级工具（路径、边清单/复制/删边、overlay 补边）保留；不预载 project/case/theory 整表。窄面板（`.net-app` 内容宽 < 600px）显示关系列表 + 提示；≥600px 显示分层列 + SVG；默认右栏 600px 内容宽即显示图。搜索按需：`top=20` 起，加载更多 `min(100, top+20)`，空查询只在选定范围时浏览，无 offset/cursor；点节点/结果在新标签打开 `/okf/entry`（搜索结果可「以此为中心」把根归一后居中）。
- **设置**：`记忆`（默认，原第 6 页能力：总闸/5 预设/11 WIRED 控件/本会话模式/候选通过/忽略/只读 notices）→ `知识库`（`/okf/lib` 管理动作）→ `项目`（当前项目卡、打开项目页、AgentAsk、Picker）；只挂载当前子区。
- **`/okf/entry`**（`src/net/entry.js` + `index.js` 独立 `resource`，不在 `/okf/net` 下）：`GET/HEAD` 只读 SSR HTML，支持 `project:<pid>`（总览/概念/决定/锚点）、`case:<id>`（`#dN`/`#aN`）、`theory:<pack>`（`@digest/<rel>`）；安全 Markdown（原始 HTML 转义、`javascript:` 不出 href）、结构化字段、关系列表、可复制 ref；内部链接保留 `ref`+`project`+`library`（+`theme`）；已解析相对链接改写为条目页，未解析降级为纯文本；严格 CSP（`default-src 'none'` 等）、nosniff、no-referrer、no-store、无外部资源；400/404 友好 HTML；POST 405 + `allow: GET, HEAD`；HEAD 空体；**不需要 `x-scribe`、不记 activity、不写文件**；不调用 `buildSearch`/`buildGraph`/`buildProject`，复用 `buildCase`/`buildTheory`/`buildAnchor`/`loadProjectCached`（仅项目总览取 readiness）。
- **测试**：新增 `test/entry-page.test.js`（16 项：三类条目、决定/锚点、旧式案例 sidecar 证据对象 → 无 `[object Object]`、相对链接解析/降级、XSS、400/404/405/HEAD、CSP/安全头、只读不写/无 activity、无绝对路径/堆栈泄露）；`test/client-wiring.test.js` 重写为两页/按需/入口链接/设置子区 22 项；`test/glue.test.js` 24 项（自动触发测试改用 `useTempState`）；`test/glue-web.test.js` 33 项（路由清单加 `/okf/entry`）；全量 **90 文件 / 800 项通过**（2026-12-26 本机，0 fail、0 skip）。
- **实测（3080，2026-12-26）**：服务已加载 `/okf/entry`；仅 `client.js` 改动时重载页面取新 bundle（`rev=4f9df241648c`）。从设置页新标签打开项目条目页 → 200、137,674 字节、标题正确、`[object Object]` 0；页内链接带 `ref`+`project`。无头 Chromium 1400×900：默认 600px 内容宽显示图列、无横向溢出（624/624）；800×900（内容 314px）显示列表+提示、无溢出（338/338）；设置三子区可切、记忆加载真实状态、Picker `· 43 概念`、AgentAsk 左对齐。此前 17:48/17:50 重启后探针：HEAD 空体、POST 405+`allow: GET, HEAD`、缺/坏 ref 400、未知条目 404、activity 计数不变。**不是独立走查/验收/H4。**
- **文档/知识网**：新增 [16](docs/plans/16-two-page-web-ui.md)；README/README.zh-CN/`docs/DETAIL.md` 加两页与 `/okf/entry` 说明与边界；`cobweb/` 更新 overview/architecture/元素/接口/约束/决定（新增「两页 UI 与条目 HTML 页」决定，旧「记忆面板按键」决定标 superseded；当时 43 概念/15 决策；P0/CTL-09 后为 45 概念/17 决策；0.4.0 发布后为 47 概念/19 决策，见上节；`cobweb_check` project `ok:true`）。
- **未做/边界**：缓存（2）、虚拟滚动（3）；搜索无 offset/cursor、上限 100；图 80 节点/160 边；`/okf/entry` 只读、不替代 `cobweb_*`/`/cobweb`/面板；旧六页组件在 P0-A 后已删；`/okf/net/project|case|theory` 保留为公开只读端点但蛛网页不调用；没有独立 AI/人工走查与逐屏键盘/读屏/中英/主题核查。

### 记忆开关首期（2026-12-26，0.4.0）

**首期切片，不是 91 项全量。** 依据 [12 覆盖](docs/plans/12-memory-coverage-v1.md) → [13 开关](docs/plans/13-memory-switches-v1.md) → [14 首期实现记录](docs/plans/14-memory-first-slice.md)；状态口径在 `src/memory/implemented.js`（本节记录时为 39 implemented / 33 partial / 19 design；80 个可配置 M/O 中 31/32/17；随后记忆面板子集把 `CTL-04/05/10` 改为 partial，当时为 39/35/17；CTL-09 后为 40/34/17，见上节与下节）。

- 新增 `src/memory/`：`catalog`（91 项/12 域/5 预设/工具组）、`implemented`、`config`（基线→预设→config→运行时→会话 mode；未实现/不支持值进 `pending`）、`relations`（纯函数 `deriveNotices`）、`context`、`store`（`$STATE/memory` 的 single-md/multi-md；锁/原子写/回滚/审计/备份/trash）、`service`（写门/候选/人确认/检索/注入/捕获/迁移/导入导出）、`tools`、`command`、`util`。
- 新增 6 个模型工具：`memory_search` / `memory_read` / `memory_write` / `memory_forget` / `memory_status` / `memory_review`；`memory_admin`/`memory_causal` 未实现、不注册；工具不能写 `verified`/批准候选/硬删。`cobweb_*` 与原五页面板不变（当时为五页；记忆页随后新增；面板后来整合为两页，见上节）。
- 新增 `/memory` 命令：`status/on/off/preset/set/tools/mode/reset`、`list/search/read/add/update/forget/unforget/handoff`、`proposals/review [approve|dismiss|inspect]`、`audit/health/budgets/reindex/migrate/export/import/adapters/backup/backups/restore/trash/purge/home/help`。人确认只以 `human:<userName>`；模型无批准入口。
- 新增 `memory:recall` 系统提示词段（order 885）：默认 manual 不注入；开后只注入 `active` 且未过期条目（地图+命中、`INJ-06` 800/6 候选预算、会话去重、同 query 缓存、`compaction/end` 后重注入）；候选/争议/被取代/过期/归档永不自动注入；子 agent/会话 off/write-only/总闸关跳过；失败 fail-open；写 `injections.jsonl`。
- 新增按需 `session/event` 监听与轮末捕获：manual 不挂；`CAP-02` 开且 trigger 含 `turn-end` 时，`turn/end` `completed` → 确定性摘录→`candidate`/`auto`/`turn-end`（不是模型总结；不直接生效、不写 `cobweb/`）；脱敏；`compaction/end` 清注入已见标记。
- 新增配置 `memory.*`（默认 `manual`、`memory_review` 开、`memory_admin`/`memory_causal` 关）；运行时设置 `$STATE/memory/settings.json`；`/memory on|off|preset|set|tools|mode|reset` 热同步工具注册与监听；非法配置启动拒绝。**只有 11 个 WIRED 方法可由 `/memory set` 单独改并改变运行**（CAP-01/02、STO-01/02、INJ-01/04/05/06/08、LIF-01、WRT-01）；其余行为恒开/命令可用但开关未接线，`set`/配置覆盖拒绝，预设改到不同值时进 `pending:unwired`。
- 复核后新增 **非阻塞 notices**（`src/memory/relations.js`；13 个 code，覆盖 11 个 WIRED 组合）：依赖失效（`INJ-04` 开而 `INJ-01` 关）、`INJ-01` 开而 `INJ-08` 关（工具撤下但注入/命令仍生效）、CAP-02 同步首期无 LIF-07 队列、未实现触发点、INJ-05 摘要值只给地图/片段、写策略关闭、作用域全关/回退等；在 `/memory status`、`preset`、`set`、`status --json` 的 `memory.notices` 与 `memory_status` 展示；**不改解析值、不阻塞保存、不进 `pending`**；`pending` 仍只表示未实现/未接线/值不支持。13 §9 全表与硬拒绝/自动禁用未做。
- 新增测试：`test/memory-catalog.test.js`、`test/memory-store.test.js`、`test/memory-service.test.js`、`test/memory-tools-command.test.js`、`test/memory-inject-capture.test.js`、`test/memory-wiring.test.js`、`test/memory-relations.test.js`（7 个 memory 测试文件）；更新 `test/glue.test.js`（12 工具/4 命令/默认 manual 不订阅 session/event）。全量 88 文件、767 项通过（2026-12-26 本机；当时快照；面板子集后为 89 文件、783 项）。
- 文档/知识网：新增 `docs/plans/14-memory-first-slice.md`；更新 12/13/08/10/11 状态注记、README/README.zh-CN、`skills/cobweb.md`、`cobweb/`（新增记忆子系统 Element、运行时 Interface、边界 Constraint、WIRED 约束、首期 Decision、notices Decision；更新 Overview/Architecture/功能套件约束；41 概念/13 决定）。
- **未做/边界**：记忆面板/HTTP 与 `memory_admin`/`memory_causal`、审批瀑布、语义/图/因果、外部/团队/同步/云/自更新、模型总结捕获/后台/反思/技能演化；`balanced` 是部分实现，`okf`/`full` 的某些值 `pending`；OKF 原开关未并入 `/memory`；13 §9 完整依赖/冲突表未逐条落；0.4.0 收录、未做记忆写入/真实使用回看。重启后的 3080 会话已成功做 `memory_status`/`memory_search`/`memory_review` 只读调用（15:48 构建）；notices 补丁在该次重启后写入、待下次重启加载。不设验收/签字。（记忆面板/HTTP 的**面板专用子集**随后在下节补上；仍不是通用 API/全量设置页。）

### 记忆面板按键（2026-12-26，0.4.0）

**首期子集，不是 91/80 项全量设置页。** 依据 [15 记忆面板首期](docs/plans/15-memory-panel.md)；在既有面板加第 6 页「记忆」（现为设置页「记忆」子区）与面板专用 `/okf/net/memory`，把 `/memory` 已有的设置/确认能力做成可点按键，未接线/未实现项只读（P0-C 后成品面板不再展示这些只读清单）。

- **第 6 页「记忆」**（现为设置页「记忆」子区）：`client.js` 新增 `MemoryPage`、zh/en 字典（`memory.*`，与服务端中文数据并存的已知限制）、`.net-mem-*` 样式（只用 `--sb-*`，窄栏 420px 无横向溢出）；总闸开/关（关前确认，说明不删数据）、5 个预设、**11 个 WIRED 方法**控件（boolean/triggers/enum/multi/numbers/object/selects；`supported:false` 选项禁用并注明「首期未实现」）、本会话 `auto/write-only/off`、候选通过（行内确认）/忽略；notices/pending/冲突/过期只读；未接线 partial（当时 31；CTL-09 后 30）与首期未实现 design（17，分 5 后续候选 + 12 本期不做）只读折叠展示，无按钮；24 项已实现·恒开/命令用（无需开关）与恒开不变量/接口（当时 8；CTL-09 后 9，7 I + 2 X）只读展示，不计入可拨；不做假按键。
- **面板专用 HTTP**：`src/memory/panel.js` + `src/net/api.js` 注册 `GET/POST /okf/net/memory`；`x-scribe: 1`、JSON、16KB、`?session=&cwd=` 在 query、`cwd` 校验（绝对/存在/目录/无 NUL/≤4096）、`?library=` 忽略；POST 仅 `enabled/preset/set/mode/approve/dismiss/reset` 白名单与表内字段，拒绝 `actor/verified/status` 等未知键；actor 服务端固定 `human:<userName>`；成功返回完整最新 state，失败保留旧状态；错误映射含 `E_NOT_READY` → 503；`WRT-01.risky` 只读原值保留，`INJ-06` 需两数字、`LIF-01` 需恰好 `{enabled,halfLifeDays,floor}`（面板侧补校）；历史/配置的越界 WRT 当前值（如 `explicit=ask`）须先选首期支持值再保存，不静默改值。实现状态改为 **39 implemented / 35 partial / 17 design**（`CTL-04/05/10` 改 partial；80 M/O 仍 31/32/17；CTL-09 后 40/34/17，见上节）；只有 11 个 WIRED 可单独拨。
- **测试**：新增 `test/memory-panel.test.js`（14 项：GET 形状、11 控件对齐、query/cwd、7 个 action、WRT/INJ-06/LIF-01、INJ-06 假 diff 回归、approve/dismiss 卡片 `ref` 路径、协议/鉴权、错误映射、503、绑定与 `index.js` 真实 HTTP 装配）；更新 `test/client-wiring.test.js`（六页、字典、API 路径、记忆页静态/VM 断言、roving `End` 落记忆页、保存按钮 `aria-label`、只读区 91 项会计）；全量 **89 文件 / 783 项通过**（2026-12-26 本机，0 fail）。
- **走查与复核**：干净启动 3081 上浏览器实看六页、真实状态、可逆总闸/预设/`CAP-01`/会话模式/WRT-01 保存/重置并恢复 config 默认；本地范围拦截、刷新丢弃草稿、420px 窄栏、键盘 roving 通过；真实条目未写、候选通过/忽略仅临时 dataDir 测试（真实 pending 全为 design）。独立复核（`task-38`）**无 blocker**；S2（INJ-06 保存未改动假 diff）已修，N1（32 implemented 未接线会计/文案）、N2（三个保存按钮同名）、N5（重复 WRT-06 键）已修；S1（面板值域比 service/config 窄）与 S3（仓库无 MemoryPage 组件执行测试，由 3081 浏览器走查与临时 VM E2E 覆盖）列为已知边界。评审/修复记录并入 [15](docs/plans/15-memory-panel.md)；交付时 3080 为旧进程，新 `client.js` 可被新会话加载，但 `/okf/net/memory` 需重启 `dsh-web`；交付后已安排一次延迟重启并自检（日志 `/tmp/dsh-web-panel-restart.log`，刷新即可，cookie 跨重启有效）。
- **文档/知识网**：新增 [15](docs/plans/15-memory-panel.md) 与本条；14 加前向注记；README/README.zh-CN、`cobweb/`（overview/architecture/元素/接口/约束/决定 + 新决定「记忆面板按键」）同步；历史 14/首期记录保留当时 33/19 快照并注明后续计数。
- **未做/边界**：91/80 项逐项可拨的全量设置页；未接线方法真正接线前不开控件；通用 memory HTTP/RPC/管理 API 与面板之外客户端；条目编辑/硬删/备份恢复/迁移 UI；审批瀑布/notices 硬拒绝/持久化；多用户/远程鉴权；OKF 开关并入统一设置页。`WRT-01` 仅 `explicit=direct/candidate/off`、`auto=candidate/off`；`risky` 只读。`cobweb_*`、`/cobweb`、库/案例行为保留；旧页已按 P0 删除（两页：蛛网/设置）；不设验收/签字。

### 新增

- `/cobweb case verify <c-id> [--by human:<id>]`：对库内新式案例追加 `human:` verified、`draft → stable`、写案例 `log.md`；保留未知字段、既有 `verified` 与正文；不刷新 `generated`；旧式/外部案例只读（`E_CASE_NOT_NEW`）；不是验收。
- `cobweb_find` 新增 `path` / `at` 过滤（仅 project 桶；匹配概念 `paths` 与锚点 `at`，前导 `./` 归一、目录边界前缀；卡片带匹配的 `paths`/`anchors`）；所有 `find` 卡片带 `status`（缺则 `null`，`deprecated` 不隐藏）；不是合法引用的查询回退词面检索并记 note（合法但不存在仍只 note、不回退；`cobweb_show` 仍严格）。
- 每轮项目地图的相关片：只读当前项目 overlay 置顶（最多 3 条，坏 overlay 静默当无置顶）+ 当前用户消息词面命中，合计 ≤5；只给 `标题[类型]（原因）`，原因含 `置顶`/`置顶 · 标题|标签|正文命中`/`标题|标签|正文命中`；三种标题；与基础地图共享 `maxTokens`；`deprecated` 排除并注「已弃用 N 条（略）」；用户消息只作检索 query。
- `/cobweb ingest` 截断续跑：默认单次至多 24 段；状态记录 `total_sections`/`processed`/`failed_sections`/`truncated`/`complete`/`sections_done` 与来源/引用分离；只有完整且无失败的同 hash 同来源文档才跳过；截断/失败/旧状态从第一个未处理段续跑；状态写失败不标完成；`--span` 同。
- 纯案例库（只有 `<库>/cases/`、没有 `packs/`）可发现、加载、检查、冻结、确认；`cobwebDir` 全链路按配置解析 project 引用/影响/basis/就绪度/每轮地图。
- 面板：刷新失败但已有旧数据时保留旧数据并显示可重试 `StaleError`（说明正在显示旧数据）；刷新中 root 与各页 `aria-busy` + 小状态文字；键盘 ←/→/Home/End 切 tab 后焦点落在新 tab（鼠标点击仍聚焦页标题）；检索失败保留旧结果；项目 Decision 卡片不再挂“未复盘”警告标签（case 侧保留）。
- 新增测试文件：`test/core-hardening.test.js`、`test/cases-ingest-hardening.test.js`、`test/integration-hardening.test.js`、`test/retrieval-memory-hardening.test.js`。

### 变更 / 修复

- **Decision 由 agent 自己拥有**：可原地修订、删除或改类型（定义字段可改写；`deprecated` 可改回；`superseded_by` 可选/可改；改成非 Decision 时未显式传入的决定专属字段自动去掉）；字段级变化记入 `log.md`；`outcome`/`review` 是可选记录。新建决定 + 旧文件 `deprecated`/`superseded_by` 仍可用，但不是唯一做法。
- **去用户化**：项目自身知识网删除 `constraints/long-cycle-ownership.md`（纯用户授权来源）；改写 `decisions/2026-12-20-long-cycle-self-host.md`、`decisions/project-first-memory.md`、`decisions/no-acceptance.md`、`decisions/cobweb-recall-and-tools.md`、`constraints/no-acceptance.md`、`constraints/strategic-evidence-2026-12-20.md`，把“用户设计说明/用户要求/用户授权”等来源改为 agent 自己的工程判断/项目证据/前三代教训；删除正式复盘流程段落（改为非正式后续判断）；不改动 case verify/人确认/信任层，不新增用户来源校验或字段。
- `influences` 版本自动钉住落地：`theory`/`case`/外部 `project` 按解析到的当前版本钉住；当前项目自身 `project:` 影响不自动钉、留空（避免写后立刻 stale）；已写 `version` 不改。
- `stable` 与 `tierOf` 一致：只有当前有效人确认（`human:` verified 且 `verified.at >= generated.at`）撑得住 `stable`；否则被工具更新时回到 `draft`。
- 写路径 YAML 加固：URL 在 flow 上下文按需加引号（含 `,`/`#`/`[]`/`{}`/`()`/空白等）；序列化后、落盘前严格 parse-back 比对，不能无损读回的值（number/Date/Map/RegExp/坏键等）抛 `E_YAML_ROUNDTRIP`、零落盘。
- 锁加固：锁键按目录 `realpath` 归一（符号链接别名共用一把锁）；过期锁接管用短命 `.takeover` 门 + 唯一 tombstone + nonce 校验；过期 takeover 门也能被安全搬走；`withBundleLock` 队列键同样 canonical；双进程竞争测试。
- `/okf/net` 改为 prefix raw handler（`createNetHttpHandler` 适配 node req/res）：`POST /okf/net/overlay` 真正可达；HEAD 无响应体；只读端点 POST 405；请求体 16KB 上限（`E_BODY_TOO_LARGE`）；错误统一 JSON、不回堆栈。
- `/okf/lib` 的 `ask`/`concept`/`eval` 虽为 GET 但会写账本/全库扫描，统一要求 `x-scribe: 1`（无头 403 且不落账）。
- `/cobweb project init` 在项目写锁内（先 `mkdir` 再取与 `cobweb_write` 同一把锁），外部租约占锁时 `E_LOCKED` 且不写 basis/index；与 `cobweb_write` 并发排队、最终一致。
- 案例：`freeze` 的 `stageCopy` 改用逐段 `lstat`，源路径中任何一段是符号链接都拒绝（`E_CASE_SOURCE`，零落盘）；`case verify` 与 `freeze` 共用 `<库>/cases` 锁。
- `index.js` 删除死 report 代码：`reportCore`/`reportHttp`/`readNodeBody` 及只为其用的 `createAutoRunner`/`planSegments`/`writeOffice` 导入；`runOnce`/`runPipeline` 仍保留（无调用点/未接线）。
- 面板项目 askPrompt（中英）改为“agent 自己的判断、可修订、用户消息不是项目来源”；去掉“补齐 influences/alternatives/outcome 检查清单”和“不要原地改写旧决定”的要求。
- 文档/技能同步：`skills/cobweb.md`、`README.md`、`README.zh-CN.md`、`docs/DETAIL.md`、`docs/DESIGN.md` 后记、`docs/NETWORK.md` 状态注记、`cobweb/` 概念（经 `withBundleLock` + `writeConcept`/`removeConcept` 更新与删除；29 概念 / 6 决策；`checkWeb(scope: project)` `ok:true`、0 WARN）；`skills/cobweb.md` 与 `cobweb_write` 工具描述不再承诺旧的不可变/复盘语义。

### 移除

- Decision append-only/不可变方案（定义字段不可原地改、删除/改类型拒绝及对应错误码）与项目复盘命令/模块（`/cobweb project review`、`reviewCandidates`、`src/cobweb/review.js`）——同日短暂尝试后按去用户化撤销；`outcome`/`review` 保留为可选记录。
- 项目自身 `cobweb/constraints/long-cycle-ownership.md`（纯用户授权来源）。

### 测试

- 工作区 `npm test`：**81 个测试文件、706 / 706 通过、0 fail、0 skip**（2026-12-23 实跑）；`node --test test/cobweb-tools.test.js` 6 / 6。发布仓库缺 `examples/`、`research/` 夹具时，依赖夹具的 3 条用例按 skip 处理。测试全绿只证明行为断言，不是内容正确或验收结论。

### 0.4.0 发布渠道与验证

- **版本与日期**：`package.json` `0.4.0`（2026-12-26；npm 0.4.0 于 2026-12-27 00:39 +08 补发为 `latest`）；`src/prompts.js`、`src/cobweb/web.js`、`src/memory/tools.js`、`src/memory/command.js` 的回退值、生成署名与两个 skill 的 `metadata.version` 均同步 `0.4.0`；旧 `0.3.1` 仅保留在历史记录/旧决定。
- **GitHub**：tag `v0.4.0`（指向发布提交 `c550e33`）、Release `v0.4.0`（附件 `dsh-cobweb-0.4.0.tgz`，npm 补发时替换为与 npm 0.4.0 相同的 tarball）、`main` 推送；`v0.3.1`/`v0.3.0` 保留为历史。发布提交、附件替换与远端核对见下方「发布后核对」。
- **个人 DSH 索引**：`https://lime634.github.io/dsh-cobweb/market/index.json`（及 `market/` 页）含 `0.4.0`（npm 补发后为 `source.type = npm`，`publishTimestamp 1798303163`；此前以 git 源钉住 `v0.4.0` 提交 `c550e33` 发布）与 `0.3.1`（`source.type = npm`，回退）；GitHub Pages 从 `docs/market` 发布（`docs/.nojekyll` 保留）；核对结果见「发布后核对」。DSH.SO 仍为 0.3.1 待审核条目（0.4.0 未单独提交，以维护者审核/自动同步为准）；旧 `@lime634/dsh-cobweb@0.3.0`、`@lime634/dsh-scribe` 已 deprecated。
- **npm：0.4.0 已补发**。旧本地 token 失效曾使 `npm publish` 报 `E404`、`npm whoami` 报 `E401`，npm `latest` 停在 `0.3.1`；维护者提供新 token（`lime634`，package write，2027-01-02 到期）后，`npm whoami` 通过，但首次 `npm publish ./dsh-cobweb-0.4.0.tgz --access public` 返回 `EOTP`（token 未开启 bypass 2FA），经浏览器一次性验证（npm web OTP：`authUrl`/`doneUrl` 流程）取得 OTP 后重试成功，npm `latest` 升为 `0.4.0`（2026-12-27 00:39:23 +08，详细核对见「发布后核对」）。`0.3.1` 保留为历史版本；索引 0.4.0 的 source 已改为 npm，README 安装表 npm 行改为 `dsh-cobweb@0.4.0`。
- **测试与体检**：工作区 `node --test test/*.test.js`：**92 文件 / 808 项，808 pass / 0 fail / 0 skip**（约 44s）；发布仓库（缺 `examples/`、`research/` 夹具）：**805 pass / 3 skip / 0 fail**（共 808）；`npm pack --dry-run`：发布仓库 179 文件、`dsh-cobweb-0.4.0.tgz`；`cobweb_check(scope: project)`：**47 概念 / 19 决策，0 issues / 0 warnings**；`checkCases` 旧案例 13 WARN、0 FAIL；检索评测 36 题中 26 有效、10 题目标已不在库（不计入指标，仅词面排名，不是效果）。测试/检查全绿只证明行为断言与结构，不是内容正确、验收或效果证明。
- **在线/走查**：P0-C 已于 2026-12-26 23:31 重启加载到 3080（PID 2002646；`/tmp/dsh-web-p0c-restart.log` `P0C_CHECK PASS`）；live `GET /okf/net/memory` 200 且不含完成度字段；无头 Chromium 设置 → 记忆实看 11 个 WIRED 控件、候选/争议/冲突/过期卡与“暂不可用”，无首期/已实现/部分实现/未接线/完成度文案；发布 0.4.0 只改落盘/打包元数据，未再重启 3080。**仍不是独立走查/H4。**
- **已知边界**：记忆首期（11 可拨/40 implemented/34 partial/17 design，其中 12 项本期不做；无审批瀑布、模型总结捕获、语义/图/因果、外部/团队/同步/云/自更新；无真实记忆写入/使用回看）；不设验收/排名；DSH.SO 状态不在本机可控范围内。详见 README、[17](docs/plans/17-memory-skill-and-panel-guide.md) 与 `docs/DETAIL.md` §12。
- **发布后核对（2026-12-26 23:49–23:52 +08；npm 0.4.0 补发核对 2026-12-27 00:30–00:46 +08）**：
  - 远端：`main` 含 `c550e33`（release 提交）、`17e0f4e`（索引修正/文档补记）与本次 npm 补发的索引/文档提交 `0c01291`（`docs: 补发 npm 0.4.0 并切换索引为 npm 源`）；annotated tag `v0.4.0`（tag 对象 `4490353`）→ `c550e33`；`git ls-remote origin refs/heads/main refs/tags/v0.4.0` 核对；未强推改写已发布 tag。
  - GitHub Release：`https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.0`，published `2026-12-26T15:48:12Z`，非 draft、非 prerelease；附件 `dsh-cobweb-0.4.0.tgz` 已用 `gh release upload --clobber` 替换为与 npm 0.4.0 相同的 tarball：**964304 字节，sha256 `c906cdf8ffaabf5ec306c889ee67651d268f39c1be5bf7687c3a68a3df8dfb22`**（发布时原附件 963361 字节、sha256 `bc7e1bdefc452b2ff11b50d9095dab667ee8077b118428d7479d8b3f2671ef01`，由 `c550e33` 构建）；`gh release download` 与本地 `npm pack`、npm 下载 tarball 的 sha256 一致。
  - npm：`npm view dsh-cobweb version dist-tags --prefer-online` = `0.4.0` / latest `0.4.0`；registry `time["0.4.0"] = 2026-12-26T16:39:23.886Z`（= 2026-12-27 00:39:23 +08，Unix `1798303163`），`modified 16:39:24.029Z`；版本列表 `0.0.0-stage`、`0.3.1`、`0.4.0`。tarball：`https://registry.npmjs.org/dsh-cobweb/-/dsh-cobweb-0.4.0.tgz`，964304 字节，`dist.shasum` SHA-1 `5d77ffcb8cda712adc2b385f98581254c37267e2`，`dist.integrity` `sha512-be62tkHNEeLpdyf3pu3uodF0jqqNLZgvhtw4sGzzfJJ1Svle4SFUDYBVtXpGvdhnpyJBAkxrH+blbFrKkC8Ufw==`，sha256 `c906cdf8ffaabf5ec306c889ee67651d268f39c1be5bf7687c3a68a3df8dfb22`；下载的 npm tarball 与本地 `npm pack`、GitHub 附件逐字节一致。补发后约 3 分钟内普通 `npm view` 仍返回 0.3.1（registry 处理中；发布输出“being processed and may take a few minutes”），`--prefer-online` 先看到 0.4.0，随后普通查询也返回 0.4.0。
  - 个人索引：GitHub API（`contents/docs/market/index.json?ref=main`）与 Pages `https://lime634.github.io/dsh-cobweb/market/index.json` 均返回 `0.4.0`（npm 源，`publishTimestamp 1798303163`）与 `0.3.1`（npm 回退）；Pages market 页 200，显示“0.4.0 已发布到 npm、GitHub 与个人索引 / npm latest 0.4.0 / 0.3.1 为上一版”，安装命令为 `dsh-cobweb@0.4.0`；Pages index 于 2026-12-27 00:44:24 +08 起返回 npm 源 + `1798303163`（此前短暂仍为 git 源 + `1798300064`），market 页 200 且显示“0.4.0 已发布到 npm、GitHub 与个人索引 / npm（0.4.0） / dsh-cobweb@0.4.0”；发布初期 git 源 `commit c550e33`、`publishTimestamp 1798300064` 的历史见上述旧核对与 `17e0f4e`。
  - 注：tag 提交 `c550e33` 的 `docs/market/index.json` 仍是发布前占位（`0.4.0` npm、timestamp 0）；`main` 的 `17e0f4e` 曾改为 git 源 + `0.3.1` npm，本次 npm 补发提交再改为 npm 源 + 真实 npm 时间；Pages 取 `main`；未强推改写已发布 tag。
## [0.3.1] — 2026-12-20

**包名改为裸名 `dsh-cobweb`（独占）；修正 npm 0.3.0 包内 README 的发布状态；补齐 DSH.SO 与个人索引渠道。功能与 0.3.0 相同，无代码逻辑变更。**

### 变更

- npm 包名 `@lime634/dsh-cobweb` → `dsh-cobweb`；`@lime634/dsh-cobweb@0.3.0` 与旧 `@lime634/dsh-scribe`（0.2.1 / 0.0.0-stage）均 deprecated，迁移提示指向 `dsh-cobweb@0.3.1`。
- `skills/cobweb.md` 的 `metadata.version` → `0.3.1`；`src/prompts.js` / `src/cobweb/web.js` 的版本回退值 → `0.3.1`；新写入的 `generated.by` 为 `dsh-cobweb/0.3.1`（既有 0.3.0 概念不改写）。
- npm 0.3.1 包内 README/CHANGELOG/DETAIL 修正为“已发布 + 全部渠道”；0.3.0 包内 README 的“npm 待 2FA”是发布时快照，不再更新。

### 发布渠道

- **npm**：`dsh-cobweb@0.3.1`（latest）；`@lime634/dsh-cobweb@0.3.0` 与 `@lime634/dsh-scribe`（0.2.1 / 0.0.0-stage）已 deprecated。
- **GitHub**：`Lime634/dsh-cobweb`，tag `v0.3.1`，Release 附 `lime634-dsh-cobweb-0.3.1.tgz`。
- **个人 DSH 插件索引**：`https://lime634.github.io/dsh-cobweb/market/index.json` 更新为 `dsh-cobweb@0.3.1`。
- **DSH.SO 市场**：提交裸名 `dsh-cobweb@0.3.1` 条目（待维护者审核合并）；0.3.0 的 scoped 提交不作主条目。
- **验证**：工作区 `npm test` 658/658；release 655 pass / 3 skip / 0 fail；`cobweb_check(all)` 项目 0 WARN、案例侧 13 条旧 WARN；无功能变更。

## [0.3.0] — 2026-12-19

**项目全量更名 `dsh-scribe` → `dsh-cobweb`；在项目知识网之上加入“理论 / 案例 / 项目”决策网络层；`case freeze|add` 落地。** 本版本最初以 `@lime634/dsh-cobweb@0.3.0` 发布（该 scoped 包现已 deprecated；0.3.1 起改为裸名 `dsh-cobweb`）；旧名 `@lime634/dsh-scribe`（0.2.1 / 0.0.0-stage）已 deprecated。本版本同时包含上一轮未发布的“项目知识网”重构。

### 更名

- 插件/包：`@lime634/dsh-scribe` → `@lime634/dsh-cobweb`；`generated.by` → `dsh-cobweb/<版本>`；skill provider、状态目录默认 `~/.local/state/dsh-cobweb`、环境变量 `DSH_COBWEB_*`、存储键 `cobweb:*`、发布仓库/remote 一并更名。
- 命令：`/cobweb` 为主名；`/scribe` 保留一版别名（同一 handler）。`/cobweb` 原为旧原型（已移至 `dsh-cobweb-old-20261219`）的名字，现归本插件所有。
- 工具：`cobweb_*` 不变；`scribe_ask` / `scribe_show` 保留一版别名；`scribe_list` / `scribe_lint` / `scribe_case` / `scribe_build` / `scribe_fill` 退役。
- 兼容保留：HTTP 头 `x-scribe: 1`、提示词段 id `scribe:library` / `scribe:library-map`、旧 `DSH_SCRIBE_*` 与旧状态目录的回退读取。
- 已有数据：`cobweb/basis.json` 与概念署名、`<库>/cases/annotations.json` 与新式案例、用户状态文件 schema 均按 `dsh-cobweb/*` 更新；旧 12 案例与 `packs/` 未改。

### 新增（网络层）

- **案例**：只读 OKF 案例包 `<库>/cases/<id>/{index.md,case.md,assets/src/**}`，带 `case_id`、`snapshot`（复制文件 + 指纹）、结构化决定/failures/checks/锚点；旧 12 案例只读保留；`annotations.json` 推断侧车（35 `question_key` / 40 锚点 / 6 条决定的 options+alternatives，逐字引文 + `inferred: true`）。
- **项目依据与决定**：`cobweb/basis.json`（`project_id`、理论 pin、可选公开字段）；`Decision` 结构化字段 `question_key` / `options` / `choice` / `why` / `alternatives` / `influences` / `outcome` / `review` / `decided_at`；`influences` 的 `decisive|constraint|option|framing|post_hoc` 角色、反事实与证据；锚点 `at` 与 `implements`；`refs` 支持 `theory:` / `case:` / `project:` 节点与 `#aN` / `#dN`；`if_match`、`E_CONFLICT`、append-only 决定与 `W_DECISION_CHANGED`。
- **身份**：`project:p-<uuid>`、`theory:<pack>@sha256:<digest>/<rel>`、`case:c-<10hex>`（旧案例由 `legacy:<pack>/<rel>` 推导）；无 git/公开链接时 `git:null`、`public:null`，理论用内容摘要定版。
- **用户级数据**：`$STATE/overlay/`（边、笔记、置顶；`human:<userName>`）与 `activity.jsonl`（find/open/search 查阅，2 MiB 滚动）；两者都不进项目/证据/basis。
- **4 个模型工具 + 2 个别名**：`cobweb_find`、`cobweb_show`、`cobweb_write`、`cobweb_check`；`scribe_ask`、`scribe_show`。`cobweb_find` 只给卡片（三桶、过滤、`include_inferred`），`cobweb_show` 按切片打开，`cobweb_write` 校验/锁/事务/写后检查，`cobweb_check` 只读结构检查 + 数据就绪度。
- **命令**：`/cobweb project init|status|list|use`、`/cobweb case list|check|freeze|add`、`/cobweb link|note|pin|unpin`；`/cobweb case freeze` 复制/改写/指纹/校验后落盘，`--linked` 只支持 URL 锚点 + 非 local source；`add` 只登记外部新式案例。
- **原生五页面板**：项目（橙/可写）、案例（绿/只读）、理论（蓝/只读）、检索、关系；项目优先、中英 locale、`--sb-*` 语义令牌、`aria-*` 当前态；库管理折进理论页；关系页为根的 ego 派生视图（深度 1–4、边开关、节点/边详情、overlay 加删边，80 节点/160 边）。
- **HTTP `/okf/net/*`**：`GET` 只读端点 `''`、`state`、`project`、`case`、`theory`、`search`、`graph`、`anchor`；`POST /okf/net/overlay` 为唯一写入口；全部要求 `x-scribe: 1`。
- **自身知识网迁移**：项目自己的 `cobweb/` 迁到 27 概念 / 5 决策（含 `recall.tool_set`、`interfaces/case-and-theory.md`），4 条旧决定补 `question_key`/`choice`/`why`/`options`/`influences`/`anchors`，不编 `decisive`/`outcome`/`decided_at`。
- **评测归档**：`docs/plans/eval/` 的 T01–T12 任务、基线/网络运行记录与盲评报告。

### 变更

- 记忆对象从会话改为项目；对话蒸馏与验收/项目流程从对外表面移除；唯一会调模型的路径是 `/cobweb ingest`。
- 模型工具从 10 个（7 `scribe_*` + 3 `cobweb_*`）收敛为 4 个 + 2 个别名；`cobweb_link` 第一版不做（推断/个人边写 overlay，共享推断写普通概念）。
- 面板从三视图库面板 + iframe 仪表盘改为五页原生面板；旧 iframe 与三栏移除；`/okf/dash` 仅保留一版为 deprecated。
- `/cobweb` 默认子命令为 `status`（无 `run`）；`/blueprint` 只保留 `lint`，`build`/`fill`/`case` 报已下线；3 份 Blueprint 只读保留、不进图/检索/basis。
- 每轮项目地图 `cobweb:map` 只注入入口与概念标题（默认约 200 token）；`cobwebDir`、`cobwebRecall`、`cobwebTokens` 配置。
- 唯一 skill `cobweb`（`skills/cobweb.md`）收拢项目网格式、Decision/影响/依据规则与 4 个工具；`skills/okf.md`、`skills/blueprint.md` 移除。
- README 重写为 0.3.0 的中英两版；移除过时的面板/仪表盘截图引用与旧三视图说明。

### 移除

- 对话蒸馏：`/cobweb run`、空闲自动触发、`/okf/lib/distill*`、`/okf/lib/budget`、面板蒸馏/额度控件、`liveAgents`；`auto`/`idleMinutes` 等键仍被解析但不再有效。
- 验收链：6 个验收工具（`scribe_plan`/`project`/`report`/`check`/`confirm`/`verify`）不注册；`/blueprint` 的 `plan`/`check`/`verify`/`confirm`/`project` 移除；`/okf/lib/{report,project,artifact,export,watch,confirm}` 不注册；无报告/签字/评分卡/项目流程/Office 导出。
- 旧工具：`scribe_list`、`scribe_lint`、`scribe_case`、`scribe_build`、`scribe_fill`；旧实现 `src/tools/*` 与 `tools/blueprint/*` 仍在仓库但未注册。
- 旧面板/仪表盘：四视图、项目行、报告/验收/确认按钮、巡检与蒸馏卡片；旧三栏面板实现。
- 旧 `docs/assets` 截图（早于本次面板重制，已过时）。

### 修复

- YAML 标量转义与双引号往返：反斜杠/引号不再写坏；未知转义 fail closed。
- Bundle/同步写入与锁：`withBundleLock`、原子写、失败回滚与 `E_COMMIT`/`E_COMMIT_PARTIAL`。
- `src/prompts.js` 与 `src/cobweb/web.js` 的版本/署名改为动态读 `package.json`，不再硬编码旧版本。
- 测试不再依赖本机 `~/okf-lib` 状态：默认库与 fixture 隔离；案例数/信任层断言随数据动态计算。
- 右侧栏面板无可视滚动条：`.net-app[data-layout="panel"]` 改为 `height:100%` + 自滚（宿主 `.tabBody` 为 `overflow:hidden`），`.net-head` sticky 贴住滚动口；顺带修窄栏关系页加边表单（`minmax(0,1fr)` + 控件 `min-width:0`）与提示词兜底框（`max-width:100%`）溢出；`client-wiring` 加回归断言。
- 更名后的存储键、命令别名、skill 名称与工具别名测试同步修正。

### 文档

- 重写 [`docs/DETAIL.md`](docs/DETAIL.md)（当前实现）、[`docs/DESIGN.md`](docs/DESIGN.md)（决策记录与查库记录）、[`docs/NETWORK.md`](docs/NETWORK.md)（v0.2 提案，保留历史并标落地状态）；新增 `docs/plans/00`–`07`、评测任务/运行/盲评与 fixtures。
- README 中英两版重写；`cobweb/` 作为 27 概念/5 决策的标准示例随包发布。

### 发布渠道（0.3.0 历史）

- 0.3.0 以 `@lime634/dsh-cobweb@0.3.0` 发布；0.3.1 起改为裸名 `dsh-cobweb`。当前渠道见 [0.4.0](#040--2026-12-26)。

### 验证与已知边界

- 工作区 `npm test`：77 文件、658/658 通过；本发布仓库（无 `examples/`、`research/` 夹具）655 通过 / 3 跳过 / 0 失败。`cobweb_check(scope: all)`：项目 0 WARN；案例 13 WARN（6 `W_DECISION_INCOMPLETE` + 2 `W_CASE_VERIFY_STALE` + 5 `W_INDEX_TRUST_STALE`）。
- GUI 走查（AI，2026-12-19）：lead 脚本化无头 Chromium + 2 名独立 AI 评审，对 live 五页面板做 W1–W8；记录在 `docs/plans/eval/runs/walkthrough-20261219/`（lead 与评审均为 AI，不是人类；H4 仍未判定）。主路径可发现、边界文案存在；发现并修：代码符号锚点片段只显示文件头（`anchors.js` 改为命中行窗口、slice 行号取窗口）、不可点的“展开更多”（改只读“已截断”提示）、`anchorKind.*`/`case.detail.noCites` 缺字典、`casefile:sha256:`/`snapshot:sha256:` 短哈希错位、未核实原因不显示（加 `确认早于生成` 与 title）、同问题列自身（过滤本案例案例级条目）、两条同名“侧栏与仪表盘”案例（新试点改名“冻结试点”）、项目卡“案例 0”改“依据案例”、复制失败无可选文本（加“显示提示词”只读 textarea）、提示词补“改选择不要原地改写，新建 Decision + superseded_by”、检索结果固定词面边界说明（`search.lexicalNote`）；2026-12-19 深夜补修右侧栏面板没有滚动条（宿主 `.tabBody` 为 `overflow:hidden`，`layout=panel` 的 `.net-app` 改为自滚、sticky 头贴滚动口），以及窄栏关系页加边表单被 `select` 最长 option 撑宽、提示词兜底框越界；clean-boot 3081 复测五页可滚到底、无横向溢出。案例空态补 `--case`/`--include`、`/cobweb lib list` 指针文案、`cordis.patch.yml` 去掉未接线键/旧注释也已修。
- **live 进程/重启**：3080 的 DSH web 于 2026-12-20 00:14 重启（旧 `dsh-scribe` 进程退出）；重启后只加载 `dsh-cobweb` 新客户端（`rev=822d3d26a1cc`），现场验证右侧栏滚动修复：面板 `647×719`、内容 `5851`、滚动条 5px、五页可滚到底。此前在干净启动（3081）也验证过同一客户端；换包后仍需重启一次 `dsh-web`，README 安装节已注明。
- 评测：H1-理论 0/4 未观察到；H1-项目约束差异化 0/4；H2 干净差分 2/4 边缘；H4（GUI 走查）未判定；引用 0 缺失、反向改/编造 0。两臂快照不止一个变量不同，不能据以宣称“网络层有效”或“理论改变决定”。
- 成本事后提取（盲评后，从持久化会话日志；`docs/plans/eval/runs/cost-20261219.md`）：基线组 67 次模型调用 / 114 次工具调用 / 11.96M totalTokens / 7 分 24 秒；网络组 92 次 / 164 次 / 21.19M / 10 分 15 秒。**本次运行网络组四项都更高，不支持省成本**；两臂条件不同，属单次非受控，不能推广。H3 由“未判定（无指标）”改为“本 run 已观察：更贵；是否在更干净场景更省未知”。
- 工具只校形状不校真假：占位反事实/`outcome` 可写入；原地改写旧决定只 WARN。详见 `cobweb/constraints/provenance-and-trust.md`。
- 未做：**人类** 2–3 名独立 W1–W8 走查（至少 1 名新人；AI 走查已做，不替代）、受控/重复的成本对照（单次事后提取见 `cost-20261219.md`）、`case new` 起草、批量导入、旧面清理（`src/tools/*`、`tools/blueprint/*` 未接线脚本、`reportCore`/`runOnce`、`/okf/dash`、别名退役）；发布：npm + GitHub Release + 个人 DSH 索引已上线，DSH.SO 已提交待审核；旧包 `@lime634/dsh-scribe` 已 deprecated。仍存 UX 缺口：历史决定标题“3 个工具”无历史/前向链接；检索把 `panel.view_structure` 锚点归到 `panel.audit_validity`；未核实完整原因面板；多项目切换/关系页 overlay 写未走查。

## [0.2.1] — 2026-12-11

侧栏面板与仪表盘重制；仓库收敛为只含插件本体；README 重写为英文与简体中文两个版本。

### 新增

- 面板重制为「概览 / 项目 / 检索 / 源」四个视图，标签页等宽填充，窄栏下按容器查询隐藏计数。
- 项目行操作收敛为「推进 / 已完成」+「打开」+「更多」三个入口；更多菜单放策划书、报告、验收、填结果、导出、删除。
- 案例标题可展开正文，直接在「源」里读案例，不再跳转文件。
- 仪表盘增加区块导航（概览 / 项目 / 库构成 / 成果 / 时间线 / 活动），滚动时高亮当前区块。
- 蓝图与案例的人签流程：13 个 `scribe_*` 工具与 `/blueprint` 命令共用 `tools/blueprint/*.mjs`。
- 面板支持键盘操作：标签页 roving tabindex，菜单 Esc 关闭，交互目标不小于 24×24。

### 变更

- 面板字号、边框、颜色统一走设计令牌；对比度按 WCAG AA 调整。
- 仪表盘与侧栏共用同一份渲染数据；计数口径按「在用包」计算。
- 发布面收敛：`package.json` 的 `files` 只列运行所需文件，测试与开发脚本不进 tarball。
- 「看示例」入口只在随包安装了示例库时显示。
- 版本号从 `0.1.0` 升到 `0.2.1`，抽取提示词的生产者标识同步。

### 修复

- 窄面板下操作按钮溢出：不再按宽度折行，固定最多 3 个可见入口。
- 「更多」菜单再点一次不收起；改为原生 `details` 开关，点外部或按 Esc 关闭。
- 面板渲染崩溃：修正跨组件引用导致的 `ReferenceError`。
- 仪表盘区块导航在长页面上高亮错位。
- 筛选行的标签、计数与输入框在窄栏下不齐。
- CI 上 `npm test` 失败：`/blueprint lint` 用例默认落到本机 `~/okf-lib`，在没有这个目录的环境里抛 `ENOENT`；改用临时库夹具，测试不再依赖本机状态。

### 移除

- 仓库不再包含 `demo/`、`market/`、`examples/`、`PAPERS.md`、`evals/` 开发脚本与 `cli.js`；`docs/` 只保留 README 截图（不随插件发布）。
- 不再提供 GitHub Pages 演示站与插件市场索引；安装走 git 提交、Release 附件或本地目录。
- 示例知识库不再随仓库分发；已安装示例的旧版本不受影响。

### 文档

- README 重写：按实际实现描述流水线、知识包结构、逐字闸门、判重、额度、锁、投影、检索、面板、仪表盘、树视图、蓝图层、命令、工具与配置。
- README 只保留 English（默认）与简体中文两个版本。
- `docs/assets/` 保留面板四视图、动作菜单、仪表盘明暗版与树视图截图；截图不随插件发布。

## [0.1.0] — 2026-12-09

首个版本：把会话与文档蒸馏成 OKF 知识包，并接进 DSH 的右侧面板与命令体系。

### 新增

- 会话增量蒸馏：只处理游标之后的新消息，按段推进，可停可续。
- 文档与网址入库：长文档切段，跨段引用同一条概念时去重。
- 逐字引文闸门：断言必须能在原文里找到连续子串；跨语言场景降级为警告。
- 概念不可变：新增 / 退休 / 无变化三种决策，写进 `log.md`。
- 预算前置：每次调用前估算 token，不够就停下并给出「放宽额度」或「只跑前 N 段」。
- 单一检索实现：CLI、命令、面板、评测共用同一套打分。
- 包级 lint：frontmatter 必填项、保留名、自指词与历史词、本机信息泄漏。
- 右侧面板：翻库搜索、库体检、检索自检、召回开关、包管理、成本预览。
- 树视图四层钻取（包 → 类型 → 主题 → 条目），纯内联 SVG。
- 影响记录：`influence.jsonl` 记召回、翻库与蒸馏产出。
- 随插件附 881 条概念的示例知识库（0.2.0 起不再随仓库分发）。

[0.3.0]: https://github.com/Lime634/dsh-cobweb/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/Lime634/dsh-cobweb/releases/tag/v0.2.1
[0.1.0]: https://github.com/Lime634/dsh-cobweb/releases/tag/v0.1.0
