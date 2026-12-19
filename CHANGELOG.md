# 变更记录

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [SemVer](https://semver.org/lang/zh-CN/)。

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

- 0.3.0 以 `@lime634/dsh-cobweb@0.3.0` 发布；0.3.1 起改为裸名 `dsh-cobweb`。当前渠道见 [0.3.1](#031--2026-12-20)。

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
