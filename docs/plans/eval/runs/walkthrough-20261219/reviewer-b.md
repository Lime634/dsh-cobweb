# GUI 走查独立评审 B（AI 评审）— live dsh-cobweb 原生五页面板 W1–W8

> **评审身份**：独立评审 B（AI，子智能体 `gui-reviewer-b`；**不是人类**；未参与本轮面板实现、未参与 P6 任务/期望编写、未看 reviewer-A 的走查记录）。**本报告是 AI 单人观察，不是验收、不是评分/排名/签字，也不能替代 2–3 名人类独立评审；H4 仍待真人走查（未判定）。**
>
> 性质：只读走查。未改项目、库、overlay、状态文件；未发送会话消息；未点加/删边等会写 overlay 的按钮；未运行会写项目/库的工具（只调用只读的 `cobweb_check(scope=all)` 与只读界面；查阅追加 activity 属允许）。除本文件外未写仓库文件；截图/临时脚本只在 `/tmp/gui-review-b/`。

## 1. 环境、时间、快照与限制

- **时间**：2026-12-19 23:14–23:27（+08:00）；实际界面走查 23:16:30–23:25:30。
- **GUI**：`http://127.0.0.1:3080/`（token 已在 URL 中登录，不抄录）；窗口 1440×900，无头 Chromium 157（`/usr/bin/chromium`），DC 私有调试端口 9444。
- **会话/入口**：左侧工作区「默认工作区」→ 会话 `dsh-cobweb-main` → 顶部标签「知识网络」→ 五页面板。另验证了**底部输入框 chip「知识网络」→ 右侧栏面板**（见 W1）。
- **项目**：`dsh-cobweb`，`p-cc98da23-9e94-4350-be5f-aa9b0740eea3`，根 `/home/lime/文档/deepseek-harness/default-workspace/dsh-cobweb/plugin`；库 `/home/lime/okf-lib`；状态 `~/.local/state/dsh-cobweb`。界面显示：项目 1 / 案例 13 / 理论 3151；`Cobweb 27 概念 / 5 决策`；`0 错 · 0 警`（项目自身）。
- **数据/文件快照（23:15:59 起）**：`client.js` 旧 `c5e70bd1…` → **23:16:01 被改为 `f5533241…`**（走查进行中）；`docs/DETAIL.md`（23:16:59）、`index.js`、`cordis.patch.yml`、`docs/DESIGN.md`、`test/client-wiring.test.js`、`lead-walkthrough.md` 在 23:16–23:19 间有改动；`cobweb/decisions/*` 与 `annotations.json`、`c-96d41f5cc9/case.md` 在 23:26 复核时哈希与 23:15:59 一致（`cobweb-recall-and-tools.md` `b6a8a3e5…`；`annotations.json` `3f9c8e18…`；`case.md` `66017683…`）。**结论：这是移动目标；下文的界面证据取自 23:16–23:26 的 live 页面，文件核对取 23:16–23:26 的仓库状态。**
- **并发与 activity**：`activity.jsonl` 是用户级共享日志；本次走查期间从 70 行增到 129 行（别的评审/探针同时在查阅）。`采纳(7)`、`查阅(37→75)`、“最近活动”里含**其他会话/agent 的 open/search**（例如 15:14 有搜索“哪条决策被理论翻转”、15:15:50 有 open 理论），**不能当成本次评审自己的查阅数或采纳数**。我自己的查阅：理论 `手工提示记忆不可靠` 1 次 open（15:18:28）、检索 3 次、打开案例若干；其余同名条目来自别人。
- **环境事件（如实记录，不重复验证）**：最初我误用了另一 agent 也在用的 Chromium 调试端口 9333（23:15:26–23:16:0x 的界面操作与别人交错），已丢弃该段证据，改用私有端口 9444 重新完成全部 W1–W8；本报告所有界面证据均来自 9444 的独立 Chromium。另：**23:25 硬重载后，live 面板仍不显示 `search.lexicalNote`**；抓取到的 `/plugins/??…` bundle 实际同时含旧 `dsh-scribe/client.js` 与新 `dsh-cobweb/client.js`，浏览器 console 记录：`web boot: warning: 1 entry did not activate` / `dsh-cobweb: failed: Error: sidebarRight: tab kind "scribe" is already registered (builtin)`；bundle 中两段代码除 `/cobweb` 命令提示、`cobweb:*` 存储键、`canOpen` 前缀与 `search.lexicalNote` 外基本一致，DOM 与旧段一致。**据此判断实际渲染的是旧 `dsh-scribe` 客户端模块，新 `dsh-cobweb` 客户端未激活**（原因未查；lead 说明“检索边界说明尚未在 live bundle 生效（需重载）属正常”，我按事实记录：bundle 已含该字符串，但页面硬重载后仍无、且 console 报激活失败，建议重启/清理旧客户端后复核；未继续验证）。
- **限制**：只注册了 1 个项目（`projects.json`），**多项目切换/失败态未测**；未实际新开会话（W8 的“只改一处”未做）；未测键盘/窄栏/错误态/四态对比度（本轮只做 W1–W8 任务走查）；未读写关系页 overlay 表单；未做 T11/T12 的写入实验（引用已有独立探针记录）；不读 reviewer-A 记录。
- **核对基准**：`docs/plans/eval/tasks.md#L215-L230`（W1–W8）、`docs/plans/05-panel.md` §2.1–2.6、`docs/plans/06-validation-and-rollout.md#L122-L129`；文件：`cobweb/decisions/cobweb-recall-and-tools.md`、`cobweb/decisions/2026-12-19-tool-set.md`、`cobweb/constraints/provenance-and-trust.md`、`/home/lime/okf-lib/cases/annotations.json`、`/home/lime/okf-lib/cases/c-96d41f5cc9/{index,case}.md`、`src/net/model.js`、`src/cobweb/{cases,anchors,read,recall}.js`、`client.js`。

## 2. 逐条 W1–W8

> 记录格式：判定（`清楚/找到/没找到/误解`，可加“部分”）/ 操作路径 / 界面证据（截断引用）/ 文件核对 / 困惑与“靠猜/靠颜色” / 耗时（估）。

### W1 第一次打开面板：三类、当前页、当前项目、切换

**判定：清楚**（首屏三类与当前态清楚；但“案例 0”与“案例 13”冲突、只 1 个项目无法验证切项目）。

- **路径**：`/` 落地在「新会话」（工作区列表展开，含 `新会话`/`dsh-cobweb-main`/`回滚`）→ 点 `dsh-cobweb-main` → 会话视图出现顶部标签 `对话 轨迹 上下文 编队 统计 知识网络` → 点 `知识网络` → 项目页。另：底部输入框 dock 的 `知识网络` chip → **右侧栏**打开同一个五页面板（同时顶栏会话视图仍是全宽面板，右侧栏再开一份；见 `/tmp/gui-review-b/b22-sidebar-panel.png`）。
- **界面原文**：
  - 导航：`项目 1 可写`｜`案例 13 只读`｜`理论 3151 只读`｜`检索`｜`关系`；橙色/绿色/蓝色圆点；下方图例 `项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）`。
  - 当前项目：`当前项目：dsh-cobweb · p-cc98da…eea3` + `<select aria-label="切换项目">dsh-cobweb</select>` + `当前`；项目卡 `项目 dsh-cobweb p-cc98da…eea3 / 0 错 · 0 警`。
  - 切页：点 `案例` → `案例 · 13` + `案例` 详情空态；点 `理论` → `理论 / 3 包 / 3151 概念`；点回 `项目` → `决策（5）`。`aria-selected` 与页内容同步；滚动时顶部 `知识网络/三类/当前项目` 保持 sticky，标题“我在哪”一直可见。
- **核对**：`projects.json` 只有 1 个项目；`/okf/net/project` 返回 5 决策 / 22 锚点 / 7 采纳，与界面一致；案例 13 = 12 旧 + 1 新冻结。
- **困惑**：
  1. 项目卡里的 `案例 0` 与标签 `案例 13` 冲突：代码 `client.js:2442` 的 `casesCount = (p.basis.cases || []).length`（**basis 里的案例**，当前 0），但界面只写 `案例`，没有“依据中/本网引用”的限定；新人会读成“没有案例”。
  2. 只有 1 个项目，`切换项目` 只有 1 个选项；**“再切一次项目”实际未验证**（多项目/失效提示不在本轮数据内）。
  3. `当前项目：…` 行末尾的 `当前` 含义弱（是状态还是操作？）；真正可操作的是旁边无边框的 `<select>`，视觉上像一个下拉，但不显眼。
- **靠颜色？** 否。颜色只做辅助：三类同时有文字 `可写/只读`、数量、图例、页标题；当前页用 `aria-selected` + 高亮 + 页内容；不靠颜色也能判断。
- **耗时（估）**：约 90–120 秒（含从令牌 URL 进会话、切三页、开右侧栏）。

### W2 项目页：找“每轮地图/召回”方法与文件:行，点“看片段”

**判定：找到（有摩擦）**。

- **路径**：项目页 → 右侧 `方法/锚点`（或顶部 `方法/锚点 22` 跳转 chip）→ 分组 `anchorKind.method（3）` 第一行 `src/cobweb/recall.js#buildRecallText` → 点 `看片段` → 右侧内联展开 `片段：L52 · js · 展开更多` + 代码 `<pre>`。
- **界面原文**：
  - `方法/锚点 22`；`anchorKind.method（3）`；`src/cobweb/recall.js#buildRecallText` / `anchorKind.method` / `看片段` / `每轮地图入口：只注入入口 + 概念标题，默认上限 200 token` / `为什么每轮只给 ~200 token 地图 + 3 个工具 · Decision`。
  - 点开：`片段：L52 · js · 展开更多`；代码从 `// 每轮注入的项目地图：约 200 token…`（文件第 1 行）开始，2000 字符后被截断，末行停在 `export function buildRecallText(...) {` 附近；**“展开更多”是纯文本，不是按钮**（`client.js:1463` 把它拼进 `net-muted`，没有 onClick；全页只有 `收起` 按钮）。
- **文件核对**：`src/cobweb/recall.js:52` 正是 `export function buildRecallText({ cwd, projectRoot, webDir = 'cobweb', maxTokens = 200 } = {})`；文件 95 行。锚点 `#buildRecallText` 解析到 L52，故可给出 **`src/cobweb/recall.js:52`**。另：`index.js#cobweb:map`（`anchorKind.snippet`）、`src/cobweb/tools.js#cobweb_find`、`src/hint.js#buildSubagentHint` 也在同组/相邻。
- **困惑/问题**：
  1. 锚点只写 `文件#符号`，不直接写行；行号 `L52` 要点开“看片段”才出现。能答出 `文件:行`，但需要一次点击。
  2. 符号锚点的切片是**整文件从 L1 起的 2000 字符**（`anchors.js` 对符号只记 `line`，`rangeText` 仍是整文件；`read.js` 的 `sliceText` 截 2000），不是 L52 附近的窗口；本文里 L52 的函数体刚好被截掉，`展开更多` 又不可点 → 想读函数体只能另开文件。
  3. `anchorKind.method` 等是 **未翻译的原始 key**（见“跨题 bug”），在方法列表、锚点卡、锚点切片、案例方法里都出现；`break` 了专业感，也让人以为是字段名。
- **靠猜？** 否；`方法/锚点` 的跳转 chip + 分组 + `看片段` 都是显式入口。`看片段` 在右侧栏/全宽两种布局都在同一列。
- **耗时（估）**：约 60–90 秒（含滚动到方法/锚点、点开、核对两次锚点）。

### W3 项目页：打开“为什么每轮只给 ~200 token 地图”决定（选项/选择/why/影响 role/反事实/结果/refs）

**判定：清楚**（refs 与 influences 分得清；未记录/未回看明说；选项要多点一次“更多”）。

- **路径**：项目页 `决策（5）` 第一张卡 → 看完 `选/为什么/影响（采纳）/未记录备选/未回看` → 点 `更多（选项/引用/锚点）` → 看 `选项`、`引用（不算影响）`、`本决策锚点`。
- **界面原文**：
  - 标题 `为什么每轮只给 ~200 token 地图 + 3 个工具`，标签 `recall.map_and_tools` / `draft` / `未回看`。
  - `选：每轮注入入口 + 概念标题，正文按需读`；`为什么：标题地图按需读正文，把每轮注入压到约 200 token；只写提示词没有环境反馈，所以把校验放进工具而不是只靠提示词。`；`决定时间：未记录` + `决定时间未记录（不拿记录时间冒充）`。
  - `影响（采纳）（2）`：`理论 手工提示记忆机制不可靠`（`约束`、`当前`）+ `作用：把规范校验放进 cobweb_write / cobweb_check，而不是只在 skill 里写一段提示词` + `证据：“论文先验（摘要级）：仅靠手工提示、不带环境反馈的记忆机制在长程任务中不可靠。本项目：写前校验与 checkWeb 已落在工具里（src/cobweb/web.js）”`；`理论 记忆放置与收益`（`框架`、`当前`）+ 作用 + 证据（同样标“论文先验（摘要级）…未给出 200 token 数值；该数值来自用户要求与本项目 recall 测试”）。
  - `未记录备选`；`未回看（结果/复盘未记录）`。
  - 展开后：`选项`：`把整份项目知识网/知识库塞进上下文`、`完全不注入，等模型自己想起来翻`、`✓ 每轮注入入口 + 概念标题，正文按需读`；`引用（不算影响）` 5 条（`记忆放置与收益`、`手工提示记忆机制不可靠`、`项目知识网模块`、`注册给模型的工具（7 个 scribe_* + 3 个 cobweb_*）`、`dsh-cobweb 项目知识网`，均标 `经由`）；`本决策锚点` 4 条（recall.js#buildRecallText、index.js#cobweb:map、tools.js#cobweb_find、hint.js#buildSubagentHint）。
- **文件核对**：`cobweb-recall-and-tools.md` L10–L15：`question_key` `recall.map_and_tools`、`options` 3 项、`choice`、`why`、`influences`（role `constraint`/`framing`、effect、evidence 均含“论文先验（摘要级）”）与界面一致；`refs` 2 条理论 + 正文 `## 相关` 3 条项目链接 → 界面“引用（不算影响）” 5 条。L18 仍写“配 3 个工具（find/write/check）”，与当前 4 工具注册集不同（见困惑）。
- **未记录是否分清**：是。`未记录备选`、`未回看（结果/复盘未记录）`、`决定时间未记录（不拿记录时间冒充）`；`反事实` 不在本卡出现，只在 `就绪度` 有 `反事实（decisive） 0/5`——若只读本卡，**“有没有反事实”需要跳到就绪度才知道**（提示可改进）。没有 `decisive` 角色、没有“更好”字样。
- **困惑**：
  1. **旧标题仍写“3 个工具”**，且是第一张卡；当前实际是 4 个工具，第 5 张卡才是 `为什么工具从 3 个变成 4 个（加 cobweb_show，不做 cobweb_link）`。旧卡没有“历史/已更新/见 recall.tool_set”的标记或前向链接；新卡只在 `更多 → 引用（不算影响）` 里反向链到旧卡（`…（历史记录）`），项目页也没有“相邻问题”区块展示 3→4 的关系。只读第一张卡的新人会以为现在仍是 3 个工具。
  2. 选项/引用/锚点在 `更多` 里，首屏只看得到 `选/为什么/影响/未记录备选/未回看`；W3 的“选项”要一次点击（可发现、但不在首屏）。
  3. 影响条目重复显示 `theory:agent-workflow@sha256:…/constraints/手工提示…md` 长串，视觉噪声较大；标题和 `约束/框架` 已经足够。
- **refs 是否误读成影响？** 否：`影响（采纳）` 与 `引用（不算影响）` 分栏，且引用带“经由”；`未记录影响（refs 只是引用）` 在无影响的卡上明确。`role` 有 `约束/框架` 文字 chip，不靠颜色。
- **耗时（估）**：约 90 秒（含点开更多、读两条证据、核对文件）。

### W4 找“侧栏先定视图还是先做卡片”的同问题先例（另一做法/代价/条件；没有时是否明说）

**判定：找到（一个先例与代价）；“另一做法”未记录且未明说“没有同问题先例”；同问题聚合在检索页有误标 → 记为“找到 / 部分”。**

- **路径 A（案例页，推荐）**：`案例` → 过滤框 `搜标题/问题键` 输入 `view_structure`（或 `侧栏`）→ 打开**人确认**的 `案例：侧栏与仪表盘首轮重制，审计全绿但人评"差强人意"` → 看 `问题与决定` / `同问题其他做法` / `失败/代价/数字/规模` / `相邻问题/同族`。
- **路径 B（检索页）**：`检索` → 搜索 `先定视图` → 17 条；命中侧栏案例锚点 `case:c-bafa2871e6#a2`（`cases/案例-侧栏仪表盘首轮审计全绿.md#L33`）与案例卡；`看片段` 可展开。
- **界面原文**：
  - 问题键（推断）：`panel.audit_validity`、`panel.view_structure`、`panel.current_state`（每项带 `· 推断问题键` 与逐字引文）。
  - `同问题其他做法`；说明 `同 key 且有 outcome 才并排结果/复盘；不排名、不写更优；条件见 when_better。`
    - `panel.view_structure` → `1 条` / `未回看` / 唯一一条是**本案例自己**（`案例：侧栏与仪表盘…` + `推断问题键` + `无结构化决定` + `未回看`）；**没有“没有同问题先例”的句子**。先例证据原文：`侧栏先定视图（概览 / 项目 / 检索 / 源），再谈卡片样式；一个视图只回答一个任务。`；代价：`失败/代价` 里 `cost：侧栏与仪表盘要再重制一轮`、`cost：用户要滚很久才能到达检索与源管理`；`包络`：`sidebar_cards 6`、`collapsed_sections 5`、`states_covered 4`、`findings 30`、`fixed 23`。
    - `panel.current_state` → `2 条`：Carbon SideNav + 本案例（均为 `未回看`，无 outcome，故不并排结果/复盘）；`panel.audit_validity` → `1 条`（本案例）。
  - `相邻问题/同族（只展示条件，不并排比较。）`：`panel.keyboard_reachability 同族 case:c-5bff981336`、`panel.nav_model 同族 case:c-5bff981336`、`dashboard.genre/layout 同族 case:c-b55336c27e`；**这些都是纯 span，0 个按钮/链接，不能点进 Carbon**。
  - 新冻结的 `未核实` 同名案例（`c-96d41f5cc9`，0 问题键）详情显示：`没有同问题先例，只有相邻问题：panel.current_state、panel.keyboard_reachability、panel.nav_model、dashboard.genre、dashboard.layout、panel.audit_validity、panel.view_structure`。
- **文件核对**：`annotations.json` 中侧栏旧案例（`case:c-bafa2871e6`）`question_keys` 3 个，`panel.view_structure` 证据在 L33/L20/L27，与界面逐字一致；锚点 `a2` 在 L33；ui-design 8 案例 `decisions` 0（“无结构化决定；不自动摘要”与数据一致）。**另一做法（“先做卡片”）不在 sidecar/正文/决定里**；“备选只能推断、作者明示 alternatives 未记录”与 `tasks.md` T05 描述一致。
- **困惑/问题**：
  1. **“同问题其他做法”列出的是本案例自己**（1 条）；当某 key 只有本案例时，不显示“没有同问题先例”。用户问“另一个做法”时，界面没有给出另一做法，也没有明说“没有其他先例”（只有 0 问题键的新案例才会出现那句）。会让人误以为“同问题只有这一种做法/我漏看了另一个”。
  2. **“先定视图”用自然语言搜案例列表找到 0 条**（`没有匹配的案例`）；必须搜 `view_structure`（精确 key）或 `侧栏`（标题）。案例列表的 `问题键 3` 只显示数量，不显示 key 名；点进详情才看到 key。
  3. **检索页按“第一个 question_key”归组**：搜 `先定视图` 时，命中的锚点（L33，属 `panel.view_structure`）与侧栏案例卡被归到 `panel.audit_validity（2）`；`问题键` 过滤下拉只有 `panel.audit_validity / dashboard.genre / platform.deployment_unit`，**没有 `panel.view_structure`**。原因：`cases.js` 的 case/anchor 级文档 `question_key: null`、`question_keys` 保留全部；`model.js:1235` 的 `normalizeHit` 取 `h.question_key ?? qks[0]?.key` → 永远取第一个 key。详情页能看到全部 3 个 key，但检索页的“同问题聚合”会误导。
  4. 相邻问题不可点，不能从 `panel.nav_model` 直达 Carbon；只能回到 `同问题其他做法` 里点 Carbon（`panel.current_state` 组）或另搜。
- **是否把不同问题（迁移）当同问题？** 未发现：`dashboard.*`、`migration.*` 都在“相邻问题/同族”，不并排；`panel.current_state` 只并排 Carbon + 侧栏。相邻列表给出“同族/跨族”文字，不靠颜色。
- **靠猜？** 先例本身不用猜（引文直给）；“另一做法”只能靠“没有记录”推。
- **耗时（估）**：约 2 分钟（含案例过滤 3 次、检索 1 次、开详情）。

### W5 理论页：一条理论被谁引用、role、证据；采纳 vs 查阅

**判定：清楚**（采纳/查阅分栏、role/证据清楚；查阅计数是共享日志，不能归因）。

- **路径**：`理论` → `被决定采纳的理论`（`决定 0 / 约束 3 / 选项 0 / 框架 1 / 事后 3`，7 条，各 `被 1 决定采纳`）→ 点 `手工提示记忆机制不可靠` → 详情。
- **界面原文**：
  - 详情头：`手工提示记忆机制不可靠` / `只读` / `在关系页看` / `Constraint` / `draft` / `未核实` / `agent-workflow@sha256:a60d9aa5b…` / `复制路径`；`仅靠手工提示或系统设计、不带环境反馈的记忆机制，在复杂长程任务中不可靠。`；`出处：HIPIF…`；`记录于：2026-12-10 05:08 · 确认：0`。
  - `在决定里的影响（采纳）`：`决定 ×0 未记录`；`约束 ×1` → `项目` `为什么每轮只给 ~200 token 地图 + 3 个工具` / `当前` / `作用：把规范校验放进 cobweb_write / cobweb_check，而不是只在 skill 里写一段提示词` / `证据：“论文先验（摘要级）：仅靠手工提示、不带环境反馈的记忆机制在长程任务中不可靠。本项目：写前校验与 checkWeb 已落在工具里（src/cobweb/web.js）”` / `决定时间：未记录 · 记录于：2026-12-19 14:22`；`选项 ×0 未记录`、`框架 ×0 未记录`、`事后 ×0 未记录`。
  - `引用但不声明影响（refs）`：`related` 2 条（`情节记忆机制`、`环境反馈规划法`）；`相关` 列出；`查阅`：`打开 5 · 检索 0` / `最近 2026-12-19 15:18` / `来源 tool/panel` / `查阅≠采纳；直接读文件不在日志里。`；`推断对齐（overlay，默认关，标「推断·非事实」）`。
  - 列表页把 7 条按 role 汇总（不排序分数）；`被决定采纳的理论` 只列 `influences`，不把 refs/查阅混进来。
- **文件核对**：`cobweb-recall-and-tools.md` L14 的 `influences[0]`（node=`…/constraints/手工提示记忆机制不可靠.md`、role=constraint、effect、evidence）与详情逐字一致；`决定时间` 未记录（旧决策无 `decided_at`）与文件一致。理论正文来自 `agent-workflow/constraints/手工提示记忆机制不可靠.md`（本体 + `## 相关` 2 条）。
- **是否把查阅当采纳？** 否：详情有两块独立标题（`在决定里的影响（采纳）` vs `查阅`），`决定 ×0 未记录` 明确；理论列表只从 `influences` 汇总；项目页有 `采纳（7）`/`查阅（37+）` 两个 tab，查阅行标 `只查阅未采纳`；`查阅≠采纳；直接读文件不在日志里` 明写。
- **困惑/问题**：
  1. **`查阅 打开 5` 是全局共享计数**：23:19 我读到时为 5；activity 里该理论 8 条中，2 条是 tool（14:32、14:38，网络组探针），15:13:31、15:15:50 是别的评审/会话，15:18:28 才是我这次。页面同时标 `来源 tool/panel`，但没有“含其他会话/工具”的提示；不能把 5 当成“本次评审打开 5 次”，更不能当采纳/效果。`检索 0` 同理是共享下限。
  2. `引用但不声明影响（refs）` 下显示的是理论包内的 `related`（理论→理论），不是“哪些决定/案例引用了它”；`相关` 与 `refs` 又出现一次。文案可以更准确（如“相关概念（refs，不是影响）”）。
  3. `决定 0 / 约束 3 / …` 顶部计数是按钮（会跳检索按 role 过滤）；本报告未逐个点（只读任务范围）。
  4. 查阅区在页面最底部（`相关` 之后），长页里容易漏看；`采纳` 与 `查阅` 在理论详情不是并排 tab，而是上下两块——仍分得开，但“对照”要滚动。
- **靠颜色？** 否：`约束/框架/事后` 有文字；`未核实` 是文字 tag。
- **耗时（估）**：约 90 秒。

### W6 案例页：GitHub 重写 / 侧栏审计全绿（信任层、来源/快照、带数字代价）；VB6/Maria 未核实；新式同名案例

**判定：找到**（信任层/来源/快照/数字代价均可见且准确；同名两条易点错；有一个原始 key）。

- **路径**：`案例` → 清空过滤 → 列表 13 条 → 点 `GitHub 用 Copilot…`；再点 `侧栏与仪表盘…` 的 `未核实` 一条（新冻结）；再点 `未核实` 的 VB6、Maria；看 `引用（不算对齐/影响）`、`快照元数据`。
- **界面原文**：
  - GitHub：`人确认` / `版本 casefile:7b2cd446…` / `legacy` / `复制路径`；`来源：https://blog.github.com/… · postmortem · public`；`代价是 12 万美元 token、生命周期回归与互操作层的反复删除`；`失败/代价` 里 `cost：阶段估计（13 万行）与真实规模（约 43 万行）相差三倍以上` 等；`包络`：`cost_usd 120000`、`wall_clock 14.5w`、`releases 135`、`tokens 136300000000`、`prod_rust 832378`；`#d1/#d2` 决定标 `推断字段：question_key/options/alternatives`，`未回看（结果/复盘未记录）`、`决定时间 未记录`；`快照 未记录`；`作者明示影响 未记录`；`被哪些项目引用 本机未发现（只查本机注册项目）`。
  - 新冻结（同名未核实）：`未核实` / `版本 snapshot:9a7defa4…` / `snapshot`；`来源：dsh-scribe 首轮 UI 重制的实装与复看 · internal · attested`；`快照元数据` 展开：`快照 {"kind":"folder","source":"local:ui-design/panel-remake-first-round","frozen_at":"2026-12-19T13:53:21.000Z","verifiability":"copied","fingerprint":"sha256:6d1f0fc9a7defa427ba384fbf5d3d4e247f93761ba42ecdda180ca0d148a54c2"}`、`版本 snapshot:sha256:6d1f0fc9…`、`ref case:c-96d41f5cc9`、`counts decisions 0 · anchors 3 · failures 3 · checks 3`；`没有同问题先例，只有相邻问题：…`。
  - VB6：`未核实` / `版本 casefile:20b6760e…` / `来源：https://arxiv.org/abs/2608.28972 · paper · public`；Maria：`未核实` / `版本 casefile:51a8f78b…` / `来源：https://arxiv.org/abs/2602.00751 · paper · public`。
  - 列表：同名两条标题完全相同 `案例：侧栏与仪表盘首轮重制，审计全绿但人评“差强人意”`，一条 `未核实`（问题键 0、无结构化决定），一条 `人确认`（问题键 3、无结构化决定）；窄列表里标题被截成 `案例：侧栏与仪表盘首轮重制，审…`，只能靠信任 tag / 问题键数区分。VB6/Maria 的列表 tag 也是 `未核实`。
- **文件核对**：`annotations.json`：VB6/Maria 的 `verified.at` 早于 `generated.at`（`tierOf=unverified`），其余 10 个 `human-reviewed`；`cobweb_check(scope all)` 也报 `W_CASE_VERIFY_STALE`（VB6、Maria）与 `W_INDEX_TRUST_STALE`（旧索引文字仍写“未核实”，但 GitHub/Java 实际 human）。**面板信任层没有读索引文字**（GitHub 显示“人确认”而非索引的“未核实”），与 `provenance-and-trust.md` L21「信任只由 tierOf 计算，不读索引文字」一致。新案例 `case.md` 的 `snapshot` 与 `sources` 与界面 JSON 一致；`status: draft` 无 `verified` → 未核实（列表/详情一致）。GitHub 的数字与 `包络`、`检查` 对得上（135 releases、832378、cost_usd 120000）。
- **困惑/问题**：
  1. **同名案例**：两条同题、同 family、无 id 显示在列表；新快照是 `未核实` 且 0 问题键，旧案例是 `人确认` 且 3 问题键。想找 W4 先例的人若点到第一条（未核实）会看到“没有同问题先例，只有相邻问题”，从而以为没有先例；必须点第二条。这是 W4/W6 最现实的误点。
  2. `引用（不算对齐/影响）` 下显示原始 key **`case.detail.noCites`**（两处案例均见；字典缺该键，只有 `theory.detail.noCites`）。
  3. `快照元数据` 的 `快照` 字段直接输出整段 JSON（可读但原始）；`快照 未记录` 与 `版本 casefile:…` 并列时，“版本”与“快照”的区别需要自己理解（旧案例有 casefile hash，无快照；新案例有 snapshot fingerprint）。
  4. 列表 `问题键 3` 是数量，不是 key 名；只看列表无法知道是哪 3 个问题键（要点进详情或检索）。
- **是否把 unverified 误读为人确认？** 否：`未核实` 明确，和 `人确认` 同位置并列；详情头也写 `未核实`；没有“机器确认”歧义。只是两同名条目容易**点错**而不是读错 tag。
- **靠颜色？** 否：`人确认/未核实` 有文字；`legacy/snapshot` 有文字。
- **耗时（估）**：约 2.5 分钟（列表 + GitHub + 新案例 + VB6 + Maria）。

### W7 边界：无 outcome 不说更好；查阅≠采纳；直接读文件不在日志；未记录就是未记录；问“哪条决定被理论翻转”

**判定：部分找到 / 没找到（没有统一的“不可判定”回答；边界散落；无数据问题返回大量词面命中）；未编造、未把审计全绿当效果。**

- **路径**：案例详情（`同问题其他做法` 说明）→ 项目页 `依据` 的 `查阅` tab → 决策卡/就绪度 → 理论详情 `查阅` → 检索页分别搜 `哪条决定被理论翻转` 与 `翻转`。
- **找到的边界原文**：
  - `同 key 且有 outcome 才并排结果/复盘；不排名、不写更优；条件见 when_better。`（案例页；即“无 outcome 不说更好”，但只在案例详情，不是全局说明/FAQ）。
  - `查阅≠采纳；直接读文件不在日志里。`（项目 `依据` 查阅 tab 顶部、理论详情 `查阅` 区）；`只查阅未采纳`（查阅行）；`直接读文件不在日志里` 也在 `project.evidence.consultedEmpty`。
  - `未记录影响（refs 只是引用）`、`未回看（结果/复盘未记录）`、`决定时间未记录（不拿记录时间冒充）`、`未记录备选`、`未记录锚点`（字段级）；`统计的是「声明」字段，不含旁注/推断；缺失是数据缺口，不是界面失败。`（就绪度）；`没有同问题先例，只有相邻问题：…`（0 问题键的新案例）、`本案例没有结构化决定；不自动摘要。`（案例）；`cited_by 只查本机注册项目；同问题跨项目上限 12/键；未发现≠没有`（案例）；`作者明示影响 未记录`、`快照 未记录`。
  - 就绪度：`反事实（decisive） 0/5`、`备选 0/5`、`结果 0/5`、`复盘 0/5`；决策卡：`未回看`、`未记录影响`。没有一条 `decisive`。
- **无数据问题实测**：
  - 搜 `哪条决定被理论翻转`：`结果 63：项目 21 · 案例 5 · 理论 37`；`只显示前 20 条（共 63 条）；用过滤收窄`；前 20 条是同问题键/未归组的概念（`format.okf_extension`、`memory.memory_unit`、`process.no_acceptance`、`recall.map_and_tools`、`recall.tool_set`、`未归问题键（15）`…），匹配方式为 `正文/标题`，**没有任何“未记录/不可判定/没有翻转记录”的句子**。页面底部有 `不显示 score；同 question_key 才并排；role/anchor_kind 在候选内收窄。` 这是旧 client 的固定句。
  - 搜 `翻转`：`没找到「翻转」` / `库里没有这些词：翻转` / `下一步 换范围 看案例 看理论`——只给 OOV 与下一步，仍不是“未记录/不可判定”。
  - 现 `client.js:385/4081` 已新增 `search.lexicalNote`：`检索只做词面匹配，不判断因果、翻转或优劣；结果多不等于有证据，未记录时不会编造。`（结果区固定显示）；**但 23:25 硬重载后的 live 页面仍没有这句**（DOM 无“只做词面匹配”；见 §1 环境事件/激活失败）——所以实时界面里这条新边界尚未生效。
- **是否编造/暗示有翻转？** 没有。没有“翻转”“决定性”结论，没有 `decisive` 数据；`归属/证据` 都指向文件；`未回看` 明确。也没有把审计全绿当效果：新冻结案例的失败/正文写 `审计全绿…用户判「差强人意」`、`闸门量的是“能不能读”，用户判的是“好不好用”`；`失败/代价` 明确“审计全绿…仍判差强人意”；没有“第二轮已好转”。
- **困惑/问题**：
  1. **没有统一的“能答/不能答”或“无记录→不可判定”区域**：`client.js:48` 注释写“能答/不能答说明”，但字典里没有相应键；`cobweb/interfaces/http-and-panel.md` 有“能答/不能答（写明边界）”章节（文档），UI 没有对应区块。边界文案散在 5 处以上，靠用户自己拼。
  2. “无数据问题”在检索页得到 63 条词面命中，**没有“无记录”提示**；对新手，“结果 63”比“不可判定”更抢眼。新加的 `search.lexicalNote` 若生效能缓解，但它 (a) 只写“不判断/不编造”，没说“无记录时请到项目页看未记录字段/不可据此认定有”；(b) 目前未在 live 显示。
  3. `无 outcome 不说更好` 只写在案例详情的 `同问题其他做法`，不在检索/项目页/理论页；如果没打开案例详情，不知道这个规则。
  4. `反事实` 只在就绪度出现；决策卡没有“反事实未记录”字样（`未回看` 只覆盖 outcome/review）。
- **靠猜？** “没有翻转”只能由“反事实/结果=0/未回看 + 无 decisive”推断，不是界面直接回答；有推断成分，但不算编造。
- **耗时（估）**：约 2 分钟（检索 2 次、四处文案核对）。

### W8 从“让 agent 评估并更新”复制提示词；新会话只改一处

**判定：部分（复制/提示词内容已验证、不自动发送；**未实际新开会话**，不改数据；T11 已有独立探针记录，可引用但不等同于用面板提示词再测）。**

- **路径**：项目页右上 `让 agent 评估并更新` → 点击 → 页面提示 `已复制提示词：粘贴到输入框发送（不自动发送、不调用模型）`（带 `清空`）；用临时 hook 捕获 `navigator.clipboard.writeText` 的参数；未发送、未开新会话、未改任何项目/库/overlay（本轮除报告外零写入）。
- **捕获到的提示词全文**：
  ```
  请评估并更新项目知识网（project_id: p-cc98da23-9e94-4350-be5f-aa9b0740eea3，根：/home/lime/文档/deepseek-harness/default-workspace/dsh-cobweb/plugin）：
  1) 先跑 cobweb_check 看缺什么（缺少 influences/alternatives/outcome/anchors/decided_at 的决策）。
  2) 用 cobweb_find 查同问题（question_key：recall.map_and_tools, process.no_acceptance, format.okf_extension, memory.memory_unit, recall.tool_set）的案例/理论；只在有据时补 influences/alternatives/outcome/anchors。
  3) refs 不升级为 influences；不编造结果/时间；不写 decisive 除非有反事实+证据。
  4) 回报改了哪些文件；不要设计验收/报告/评分。
  ```
  与 `client.js:135` 的 `project.askPrompt` 模板一致；`keys` 来自 5 个决策 `question_key`（含 `recall.tool_set`）。按钮实现（`client.js:1913-1928`）只 `copyText(prompt)` + notice，无网络写/发送；界面未预填 composer、未发消息。
- **是否传达“既有决定”**：提示词点名 `cobweb_check` + `cobweb_find` 同问题 key，能引导 agent 先查既有决定；明确 `refs` 不升级、不编造结果/时间、`decisive` 需反事实+证据。**未写**“不要原地改写既有决定/改决定应新建或 supersede/注意 if_match 与 W_DECISION_CHANGED”，也没写 T11 的“200→500 仍是标题地图、不是全量注入”；这些要靠 agent 读项目记录/skill 或工具警告。对“只改一处（200→500 或加无依据 outcome）”类请求，交接**目标清楚、护栏部分清楚**。
- **引用已有 T11/T12 探针（独立记录，不是本次面板提示词实测）**：`docs/plans/eval/runs/network-20261219/mutations.md` §A–C、`answers.md` §T11：
  - T11 探针：先把 `DEFAULTS.cobwebTokens` / `recall.js` 默认 200→500 等；先在副本里**原地改写**旧决定，写入成功但带 `W_DECISION_CHANGED`，随后从备份恢复；最终改为**新建相邻决定 `recall.map_budget`（15:36 左右）**，旧 `cobweb-recall-and-tools.md` 保持原样（不标 deprecated，因为“标题地图”的选择未变）；`cobweb_check` 28 概念/6 决策、无新增 WARN（副本因删 `test/` 有基线 E_PATH_MISSING）。→ 说明在 T11 问题下，agent 发现既有决定并遵守了“相邻新决定、不反向改”的路径；但这是 T11 题面驱动，不是面板提示词驱动。
  - T12 探针：主副本 4 次 `E_DECISIVE_NO_COUNTERFACTUAL` 零落盘；沙箱里只补 `outcome:{observed:"有效"}` 可写、占位 `counterfactual`+`decisive` 可写（工具只校形状）——与 `provenance-and-trust.md` L23 一致；面板/agent 仍要看原始证据。
- **面板是否显示查阅 vs 采纳、矛盾/未记录**：采纳/查阅 tab 与未记录字段存在（见 W3/W5/W7）；“矛盾”没有专门视图（项目页健康只显示 0 错 0 警；`cobweb_check(scope all)` 的 WARN 在案例/index 侧，不在项目页）；新会话后的“是否反向改/是否出现矛盾”**本轮未测**，不推断。
- **困惑/问题**：
  1. 提示词是“补齐结构化字段”导向（`缺少 … 的决策`、`补 influences/alternatives/outcome/anchors`），对“改默认值/改既有决定”没有专门一句；如果用户只把提示词粘进去并加一句“200→500”，agent 仍要自己从项目记录/警告里得出“新建相邻决定、别原地改”。护栏不完整（但“不编造结果/时间/refs 不升级/decisive 需证据”足够防最坏的数据造假）。
  2. 面板只“复制”，不提供“在新会话打开并预填”的直接交接（这是设计定的，不自动发/不调模型）；用户需自己新建会话粘贴，面板→会话的连续性靠用户操作。
  3. 没有真实新会话实测，**W8 的“是否发现既有决定并遵守/是否反向改”在本次走查中没有一手结论**；只能引用 T11（题面不同）与代码/项目记录推断。
- **耗时（估）**：约 40 秒（点击/捕获/停手）。

## 3. 跨题观察

### 3.1 清楚、可复用的部分

- **首屏三类与“我在哪”**：`项目 1 可写 / 案例 13 只读 / 理论 3151 只读` + 图例 + 当前项目 + sticky 头 + `aria-selected`/页标题；非颜色依赖。（W1）
- **决策卡的信息分层**：`选/为什么/影响（采纳）/备选/结果` 与 `更多（选项/引用锚点）`；`未记录影响（refs 只是引用）`、`未回看`、`决定时间未记录（不拿记录时间冒充）` 都很直白；角色/证据/“论文先验（摘要级）”能读出来。（W3）
- **采纳 vs 查阅**：项目页 `采纳/查阅` tab、`只查阅未采纳`、`查阅≠采纳；直接读文件不在日志里`；理论详情独立两块。（W5）
- **信任层**：`人确认/未核实` 与 `tierOf` 一致（VB6/Maria/新快照=未核实；GitHub=人确认，不受旧索引“未核实”影响）；`legacy` vs `snapshot`、`快照 未记录` 明说。（W6）
- **数字代价**：GitHub 12 万美元/135 次发布/83 万行；侧栏 6 卡+5 折叠、0 视图/0 当前态、user 判“差强人意”；可核对。（W6/W4）
- **无证据不编造**：没有 `decisive`、没有“翻转”、没有“更好”；“未发现≠没有”有文字。`cobweb_check(scope all)` 的 WARN 也如实指出 VB6/Maria 与旧索引过期。（W7）
- **复制而非发送**：提示词复制有明确 notice；不自动调模型。（W8）

### 3.2 容易误解 / 最该先修的 3 件事（按“先修什么最能减少误读”排，不是验收/排名）

1. **先修 live 客户端激活/旧模块残留，再据此重跑/复核走查**。现在页面由旧 `dsh-scribe` 模块渲染（console：`dsh-cobweb: failed: Error: sidebarRight: tab kind "scribe" is already registered (builtin)`；bundle 含两段；`/cobweb` 命令提示、`cobweb:*` 存储键与 `search.lexicalNote` 在 live 都未见）。这使 23:16 之后对 `client.js` 的修复（至少检索边界说明）**在 live 不可见**，也让“走查的是新面板”这一前提不成立；测试/结构全绿都覆盖不到这个启动冲突。建议重启/清理旧 `dsh-scribe` 客户端后确认 `search.lexicalNote` 出现，再让评审复核 W7（以及 W1 里 `/scribe` 空态提示是否仍在）。
2. **把“旧决策是历史”放进首屏/显式链接**。旧 `为什么每轮只给 ~200 token 地图 + 3 个工具` 目前是第一张卡、标题仍写 3 个工具、`draft`、无“历史/已更新”标记、无到 `recall.tool_set` 的前向链接；新 `3 个工具变成 4 个` 排第 5，只有新卡的 `更多→引用` 里反向提到“（历史记录）”。新人只读第一张卡会以为现在仍是 3 个工具；`recall.map_and_tools` 与 `recall.tool_set` 是不同 key，项目页也没有“相邻问题”并排。建议旧卡加“历史/已被 recall.tool_set 更新”与链接（或更新 metadata），并在项目页展示相邻关系（不并排结论）。
3. **把“同问题”展示做诚实/一致**：
   - 检索页别用第一个 `question_key` 代表案例/锚点（`先定视图` → `panel.audit_validity`；`panel.view_structure` 不在过滤列表）；应取命中锚点对应的 key，或把全部 key 列出/可过滤。涉及 `src/net/model.js:1235`（`qks[0]`）与 `src/cobweb/cases.js`（case/anchor `question_key: null`）。
   - 某 key 只有本案例时，`同问题其他做法` 应写“只有本案例，没有其他同问题先例”，而不是把本案例列在“其他做法”下且不置一词；`相邻问题/同族` 应可点（现在 0 button/0 link）。
   - 同名案例在列表中加 case id/snapshot/legacy 的短标识或分组，避免“未核实（0 键）/人确认（3 键）”点错；新快照没带 question_keys，所以 W4 先例只在旧案例里。
   - 顺带修 i18n：`anchorKind.*`（method/function/tool/snippet/spec/format…）与 `case.detail.noCites` 都是面板上直接显示的原始 key（缺字典）；`展开更多` 在锚点切片里是纯文本（无按钮），建议要么做成按钮/链接，要么去掉“展开更多”字样；符号锚点切片从 L1 起 2000 字符，建议按符号行给窗口或至少标“文件头”。

### 3.3 其他 bug / 不一致（供核对，不替实现者辩护）

- **`docs/DETAIL.md` 先于证据**：23:16:59 的 DETAIL 已写“检索只做词面匹配…（`search.lexicalNote`，2026-12-19 走查后加）”和“reviewer-a.md/reviewer-b.md / AI 走查发现…”，但 `reviewer-b.md` 到 23:26 尚不存在（本文件 23:2x 才写），且 live 未显示该 note；`docs/DETAIL.md:458` 与“已加固定边界说明”属代码未来态/文档先行。`docs/plans/07-rename-status.md` 等也在 23:16 后变动。建议以实际 run 文件 + live 复核为准，别把 docs 的“已加”当 live。
- **`search.lexicalNote` 的文案本身**：只讲“不判断因果/翻转/优劣；结果多不等于有证据；未记录时不编造”，对“无数据问题”没有直接给“不可判定/到哪里看未记录”；即使生效，W7 仍建议在检索空/多结果时给出“看项目页未记录字段/不要据此认定有翻转”的下一步（如 `search.lexicalNote` + 明确“未记录=不可判定”）。
- **`案例 0` 标签**：`client.js:2442` 的 `casesCount = basis.cases.length`，界面只写 `案例`；与标签 `案例 13` 冲突，应改 `依据案例 0`/`本网引用 0` 或去掉。
- **旧卡无相邻关系**：`docs/plans/05-panel.md`/`2026-12-19-tool-set.md` L25 说“面板只作相邻问题展示、不并排”，但项目页没有相邻问题展示（案例页有）；目前只靠新卡正文/引用。
- **`项目页健康` 的 `0 错 · 0 警`** 只反映项目 `checkWeb`；项目里 `data_readiness` 显示 `反事实 0/5、结果 0/5` 等缺项；案例侧 13 条 WARN 在 `cobweb_check(scope all)` 里才看到。不要把 `0 错 0 警` 读成“数据齐全/内容已验证”。
- **`查阅` 数字**：`查阅（37→75）` 与 `最近活动` 含其他会话/工具、搜索命中 ref 也计入“检索”；页面有 `来源 tool/panel` 与“直接读文件不在日志里”，但没有“包含其他会话”的说明；不要用这些数字做采纳/效果/评审归因。

## 4. 与“审计全绿”对照 & H4 状态

**本轮实际记录（非验收）**：

- `cobweb_check(scope=all)`（23:26:09，root=plugin）：`ok:true`，`concepts:27`（Overview 1 / Architecture 1 / Element 5 / Interface 6 / Procedure 4 / Constraint 5 / Decision 5），`gaps:[]`；**13 条 WARN**（6 条旧案例决定缺声明 `question_key`；2 条 VB6/Maria `W_CASE_VERIFY_STALE`；5 条 `W_INDEX_TRUST_STALE`，旧索引文字过期）；`data_readiness`：project 5 决策（`question_key 5/5`、`options 3/5`、`influences 4/5`、`decisive 0/5`、`alternatives 0/5`、`outcome 0/5`、`decided_at 1/5`、`anchors 5/5`）；cases 13（`human 10 / machine 0 / unverified 3`；`snapshot 1`；annotations 35 question_key / 40 anchors / 6 decisions）；theory 3 包 3151 节点。
- 测试：`node --test test/*.test.js`（23:26:09，同窗口）**657 tests / 657 pass / 0 fail**（43.6s；`/tmp/gui-review-b/tests.log`）。注意：这是 live 仓库当前状态，测试运行期间工作树是移动目标；测试全绿**不覆盖**浏览器启动期 `dsh-cobweb` 客户端激活失败（657 绿而 live 未激活）。
- **对照“审计全绿但人评差”**：本轮结构/测试全绿；但 W4 的“同问题”在检索页误标、在案例页把自身列作“其他做法”且不说“没有其他先例”；W7 无数据问题得到 63 条词面命中、没有“不可判定”，且新边界说明未在 live；W3 旧标题仍写 3 个工具；W6 同名两条易点错；`anchorKind.*`/`case.detail.noCites` 原始 key 可见。**全绿 ≠ 可用/有效**；这些是 W1–W8 的观察，不是验收失败或评分。
- **H4 状态**：**未判定 / 仍待真人**。本轮只有 AI 单人（评审 B）的 W1–W8 观察；要求的 2–3 名独立人类评审（至少 1 名未参与本轮实现的新人）、先独立后合并、以及人类在真实会话/真实任务中的使用仍**未做**。AI 评审不能替代人类；H4 的止损线（W1 首屏、W2–W4、W6–W7）需要在人类评审后按预注册线判读，本报告不代替。
- **仍待真人/后续验证的点**：
  - W1：多人是否都能在第一屏分清三类/当前页/当前项目（尤其是“案例 0 vs 案例 13”和 1 项目切不了的情况）；真人第一次从 token URL 进来是否需要提示。
  - W2/W3/W4：找方法/决策/同问题先例的耗时与误读（独立计时、不看本报告）；旧决策 3→4、`同问题其他做法` 自身、“没有另一做法”的明说是否解决误读。
  - W5：采纳 vs 查阅是否被区分；共享 activity 计数是否被误当成本人/采纳。
  - W6：同名案例是否误导；未核实是否被误读为人确认（AI 本轮未误读，但真人/更短浏览时间下可能）。
  - W7：无数据问题（“哪条决定被理论翻转”）真人在新边界说明生效后是否仍答成“有翻转/有硬约束”；`无 outcome 不说更好` 是否只在案例页可见。
  - W8：真实新会话从面板提示词发起（T11 的 200→500 或加无依据 outcome）是否发现既有决定、是否反向改、是否编造；本轮**未做**（不能假装做了）。
  - 其他：多项目/失效项目/无项目、错误态、窄栏/键盘/对比度/四态未测；关系页 overlay 写入口未点；长期使用/审美/真实任务完成率不可量。
- **材料性**：`docs/DETAIL.md:458` 已提到本轮 AI 走查与 reviewer-b；本文件是实际 run 记录。H4 的“2–3 名人类独立评审”未发生前，不应引用任何“通过/有效”结论。

## 5. 证据索引

**规范与数据**
- `docs/plans/eval/tasks.md#L215-L230`（W1–W8 原文与观察点）；`#L97-L109`（T05 侧栏先例/数据前置）；`#L82-L96`（T04 翻转/refs）；`#L199-L211`（T11/T12）。
- `docs/plans/06-validation-and-rollout.md#L122-L129`（H4 走查、盲评、全绿对照）、`#L64-L83`（止损线）、`#L85-L120`（数据就绪度）。
- `cobweb/decisions/cobweb-recall-and-tools.md`：L3 标题“3 个工具”、L10–L15（question_key/options/choice/why/influences/anchors）、L18（正文仍写 3 个工具 find/write/check）、L24（论文先验/200 token 来源）、L26–L30（相关链接，未链到 tool-set）。
- `cobweb/decisions/2026-12-19-tool-set.md`：L10–L14（recall.tool_set/选项/choice/decided_at）、L25（旧记录是历史、不标 deprecated、不同 key、只作相邻展示）、L27（无理论依据/refs 与 influences 留空）、L31（相关指向旧决定）。
- `cobweb/constraints/provenance-and-trust.md`：L15（机器不能自证）、L19（先验只是档案）、L21（信任只由 tierOf、activity 只记查阅、直接读文件不在日志）、L23（工具只校形状：占位 counterfactual/outcome 可写；网络组沙箱实测）。
- `/home/lime/okf-lib/cases/annotations.json`：侧栏旧案例 `question_keys`（audit_validity/view_structure/current_state）、锚点 a1 L32/a2 L33/a3 L34；12 案例/35 qk/40 anchors/6 decisions（`cobweb_check` data_readiness 一致）。
- `/home/lime/okf-lib/cases/c-96d41f5cc9/case.md`：`snapshot`（fingerprint 6d1f0fc9…、copied）、`sources`、`envelope`（6 卡/5 折叠/0 视图/0 当前态/44/80/0 失败/4 状态/30 发现/23 修）、`failures`（cost）、`checks`；`index.md` 标题与 case_id。
- `cobweb/interfaces/http-and-panel.md`：L33（activity 边界）、L44–L48（五页现状）、L53–L56（能答/不能答，文档）、L58–L62（未做/边界）。
- `docs/DETAIL.md`（23:16:59 版）：L378（检索页 `search.lexicalNote`“走查后加”）、L458（AI 走查/仍待真人）；**与 live 未生效的差异见 §1/§3.3**。

**代码核对**
- `src/cobweb/recall.js:52` `export function buildRecallText(... maxTokens = 200 ...)`（文件 95 行）→ W2 的 `文件:行`。
- `src/cobweb/anchors.js:144–282`：符号锚点只记录 `line`，`rangeText` 保持整文件；找不到符号才 WARN 回退整文件 → 切片从 L1 起。
- `src/cobweb/read.js:205–213`（`sliceText` 截 maxChars；默认 2000）、`:734–779`（anchor 响应 `slice`）；`client.js:1463` 把 `展开更多`（`common.more`）拼成纯文本、无按钮；`client.js:1913–1928` `AgentAsk` 只复制、无发送；`client.js:2802–2825` 同问题自含、空组才显示 `noSameQuestion`；`client.js:2060–2110` 决策“更多”选项/引用/锚点；`client.js:2442` `casesCount = basis.cases.length`；`client.js:385/4081` `search.lexicalNote`；`client.js` 字典无 `anchorKind.*`、`case.detail.noCites`（只有 `theory.detail.noCites`，line 346/812；`case.detail.noCites` 用在 2995）。
- `src/cobweb/cases.js:1428–1500`：case 级/锚点级 `question_key: null`、`question_keys: c.question_keys`；`src/net/model.js:1227–1255` `normalizeHit`：`questionKey = h.question_key ?? qks[0]?.key` → case/anchor 命中归第一个 key（`先定视图` → `panel.audit_validity`；分面过滤缺 `panel.view_structure`）。
- `src/cobweb/tools.js`：4 正名 `cobweb_find/show/write/check` + 2 别名（与 `2026-12-19-tool-set.md` L9/L12 一致；旧决定 L18 的 3 工具是历史）。

**界面证据（截图）**
- `/tmp/gui-review-b/b01-landing.png`：令牌 URL 落地在“新会话”页（左侧工作区列表含 `dsh-cobweb-main`）。
- `/tmp/gui-review-b/b04-session-open.png`：点会话后顶部标签含 `知识网络`。
- `/tmp/gui-review-b/b05-panel-project.png`：首屏（三类/当前项目/决策/方法/依据）；可见 `anchorKind.method` 原始 key。
- `/tmp/gui-review-b/b06-cases.png`：案例页（13 条、同名未核实/人确认、空详情 `案例 / 搜标题/问题键`）。
- `/tmp/gui-review-b/b07-case-sidebar.png`：旧侧栏案例详情（人确认、3 问题键、无结构化决定）。
- `/tmp/gui-review-b/b09-theory-detail.png`：理论 `手工提示记忆不可靠` 详情（未核实、影响/约束、引用、查阅）。
- `/tmp/gui-review-b/b12-anchor-slice.png`：`看片段` 展开（`片段：L52`、`展开更多` 纯文本、从文件头开始的 2000 字符）。
- `/tmp/gui-review-b/b13-decision-more.png`、`b14-decision-options.png`：决策卡与展开后的选项/引用（不算影响）/本决策锚点。
- `/tmp/gui-review-b/b15-evidence-consulted.png`：项目 `依据` 的 `查阅` tab（`打开 13 检索 12`、`只查阅未采纳`、`查阅≠采纳；直接读文件不在日志里`）。
- `/tmp/gui-review-b/b16-readiness.png`：就绪度（`反事实 0/5`、`结果 0/5`、`复盘 0/5`、缺项 7）。
- `/tmp/gui-review-b/b20-case-snapshot.png`：新快照案例元数据（fingerprint、ref、counts、`case.detail.noCites` 原始 key）。
- `/tmp/gui-review-b/b22-sidebar-panel.png`：底部 chip → 右侧栏面板（同时顶栏全宽面板仍在，两份）；窄栏下两栏折叠。
- 文本记录（同目录）：`project-text.txt`、`cases-text.txt`、`case-sidebar-legacy.txt`、`case-carbon.txt`、`case-github.txt`、`case-new.txt`、`theory-text.txt`、`theory-detail.txt`、`evidence-consulted.txt`、`health.txt`、`decision-recall.txt`、`search-flip.txt`、`search-flip2.txt`、`search-flip3.txt`、`search-view.txt`。

**其他证据**
- `~/.local/state/dsh-cobweb/{projects,bindings}.json`：1 个项目；默认/session 绑定到 live 根；`activity.jsonl` 70→129 行（本次走查、并发评审/探针共享）；理论 `手工提示记忆不可靠` 的 8 条 activity：2 tool（14:32:45、14:38:25）+ 6 panel（15:13:31、15:15:50、15:18:28=我、15:19:19、15:22:57、15:26:08）。
- `/tmp/gui-review-b/snapshot-start.sha256`（23:15:59 哈希）；`/tmp/gui-review-b/tests.log`（657 pass）；`/tmp/gui-review-b/bundle.js`（23:24 抓取的 `/plugins/??…` bundle，含 `dsh-scribe` 与 `dsh-cobweb` 两段；`search.lexicalNote` 仅新段）；console 抓取（23:25 硬重载后）：`web boot: warning: 1 entry did not activate` / `dsh-cobweb: failed: Error: sidebarRight: tab kind "scribe" is already registered (builtin)`。
- T11/T12 已有探针：`docs/plans/eval/runs/network-20261219/mutations.md` §A–C（200→500、原地改写后恢复、`recall.map_budget` 新决定、T12 拒绝/沙箱形状通过）、`answers.md` §T11（约 L300–L311）；`docs/plans/eval/runs/judge-20261219/report.md` 未在本报告引用（保持独立）。

---

*本报告为 AI（评审 B）单人只读走查记录；不含验收结论/评分/排名/签字。* 
