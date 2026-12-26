# 面板走查独立评审 A（AI 评审，非人类）

> **身份与效力**：本报告是 **AI 评审**（模型走查 + 只读核对），不是人类评审，也不是验收、评分、排名或 H4 判定。H4 仍待 2–3 名**人类**独立评审（至少 1 名未参与本轮实现的新人）按 `eval/tasks.md` §3 重跑后合并判定。结构检查与测试全绿不等于面板可用/有效。
>
> 任务板：`task-24`。写域：仅本文件。

## 1. 评审身份、边界与状态快照

- **评审者**：AI（DeepSeek Harness 子智能体 `gui-reviewer-a`）；**不是新人**——走查前已读 `eval/tasks.md` §3、`docs/plans/06-validation-and-rollout.md` §5、`README.zh-CN.md` 面板节与 `docs/DETAIL.md` §7，且熟悉项目数据；因此 W1 的“第一屏”判断是**被背景知识预热过的**，不等同于真新人冷启动。
- **方式**：无头 Chromium（`/usr/bin/chromium`，CDP 持久 profile，视口 1440×900，截图 1440×757 含宿主边缘）驱动 live GUI；并读取项目/库/状态文件核对。未使用 `tools/walkthrough.mjs`（改用自写 CDP 脚本 `/tmp/cdp.mjs` 以便逐步观察、滚动与多点截图）。
- **时间**：2026-12-19 23:14–23:30（Asia/Shanghai）。GUI：`http://127.0.0.1:3080`（一次性 token 只在浏览器地址中，不写入本文件）。会话：`dsh-cobweb-main`。
- **进入路径**：左侧工作区列表 → 点 `dsh-cobweb-main` → 顶部标签 `对话 / 轨迹 / 上下文 / 编队 / 统计 / 知识网络` → 点 `知识网络` → 五页面板（项目/案例/理论/检索/关系）。**未另行验证右侧栏/会话视图的其它入口**（只走了会话顶部标签，如实记录）。
- **只读边界**：未改项目、库、overlay、`~/.local/state` 文件；未发送会话消息；未点关系页的“添加/删边”；未新开会话；未重启承载会话的 web 服务。检索/打开案例/展开片段会追加 `~/.local/state/dsh-cobweb/activity.jsonl`（允许；走查期间从约 104 行增至 128 行），未清。`overlay/` 目录在状态目录下不存在（本次未见 overlay 数据）。
- **数据快照**：27 概念 / 5 决策 / 22 锚点条目（18 个唯一 at）/ 13 案例（10 人确认 + 3 未核实）/ 理论 3 包 3151 概念；`cobweb_check(all, root=plugin)` 见 §4。
- **界面状态/环境限制（重要）**：
  - 该 live 会话正处于“进行中的目标”状态，底部有宿主输入框 + “进行中的目标”横幅，遮挡面板底部约 150px；需要时用滚动查看。这属于宿主外壳，不是面板内容；截图里可见。
  - 本次走查的页面在 23:15:44 左右载入；`client.js` 于 23:16:01 被 lead 修改（新增 `search.lexicalNote` 等，见 `lead-walkthrough.md`）。23:24 整页重载后 live 界面仍**未**显示检索边界说明（`内容不含“只做词面”`；当前 `client.js:385` / 渲染 `client.js:4081` 有）。按 lead 说明，这是 live bundle 未重载，**不计为产品 bug**；本报告把“我实际看到的 live 界面”与“当前源码有”分开写。
  - 无头 Chromium 的剪贴板写/读被拒绝（`navigator.clipboard.writeText` → `Write permission denied`，即使 `Page.bringToFront` + `Browser.grantPermissions` 后仍失败），因此 W8 的“复制成功”未能实测；详见 W8。
  - 走查后期（W7/W8 定稿前）读了 `lead-walkthrough.md` 与 `network-20261219/mutations.md`、`judge-20261219/report.md`；W1–W6 的现场记录在此之前已取得，但严格说不是“完全不互看”，如实披露。

---

## 2. 逐条 W1–W8

判定只用 `清楚 / 找到 / 没找到 / 误解`（可加“部分/有保留”），不记分数、排名或验收结论。

### W1 第一屏三类 / 当前页 / 当前项目 / 切页

- **判定：清楚**（切项目一项未实测）。
- **操作路径**：会话 → 顶部 `知识网络` → 落到项目页（首屏截图 `/tmp/gui-review-a-01-project-first.png`）→ 依次点 `案例`、`理论`、`检索`、`关系`、回 `项目`。
- **界面原文（首屏）**：
  - 图例常驻：`项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）`
  - 页签：`项目 1 可写` / `案例 13 只读` / `理论 3151 只读` / `检索` / `关系`；`aria-selected=true` 跟随当前页。
  - `当前项目：dsh-cobweb · p-cc98da…eea3`；项目下拉 `dsh-cobweb`（`aria-label=切换项目`）后有 `当前` 标签。
  - 项目卡：`0 错 · 0 警`、`让 agent 评估并更新`、根路径、`更新 2026-12-19 14:22`、`依据 agent-workflow@sha256:a60d9aa5b…`、`决策 5 / 方法/锚点 22 / 依据 7 / 就绪度 / 健康/活动`。
  - 切到案例：标题 `案例 · 13`；切到理论：`理论 3 包 / 3151 概念`；关系页：`派生视图（不是第四种存储；无全局力导向图）…节点 35 边 34`；回项目：`当前项目…` 与决策列表恢复。
- **核对**：与 `docs/DETAIL.md` §7 的“三色 + 五页 + 项目优先 + 当前项目常显”一致。`state` API 的 `counts`/`current` 与界面一致；`projects.json` 只有 1 个项目，故“再切一次项目”无法真正切换（下拉只有 `dsh-cobweb` 一个选项）。
- **是否靠颜色**：不靠。三色之外有文字 `可写/只读`、图例、`aria-selected` 与标题。**不靠猜**。
- **困惑/问题**：
  - “项目 1”是**项目个数**，而“案例 13 / 理论 3151”是**条目数**，同一行混用两种计数单位；新人可能以为“项目 1”是 1 条项目概念。
  - `知识网络` 同时出现在顶部标签、面板 h1、底部状态按钮；`当前项目` 行的 id 截断为 `p-cc98da…eea3`（页内无完整 id，仅复制提示词里有完整值）。
  - 依据区的 `采纳（7）/查阅（33）` 也使用 `button.net-tab`，与页面级 tab 同形；它们只在“依据”区内，标题层级尚可区分，但同形控件容易让“当前页”判断多一层噪声。

### W2 项目页找“每轮地图/召回”的方法与文件:行

- **判定：找到（有缺陷）**：方法与文件:行可发现，但“看片段”对代码锚点显示的是**文件开头**而非命中位置，且“展开更多”不是可操作控件。
- **操作路径**：项目页 → 右侧 `方法/锚点 22`（按 `anchorKind` 分组：method 3 / function 7 / tool 5 / spec 3 / snippet 3 / format 1）→ 第一组 method 头两条即 `src/cobweb/recall.js#buildRecallText`（note：`每轮地图入口：只注入入口 + 概念标题，默认上限 200 token`）与 `src/cobweb/web.js#scanWeb` → 点 `看片段`；另点 `index.js#cobweb:map` 的 `看片段`。
- **界面原文**：
  - `anchorKind.method` / `src/cobweb/recall.js#buildRecallText` / `看片段` → 展开 `片段：L52 · js · 展开更多` + 代码块（开头是 `// 每轮注入的项目地图：约 200 token…`、`import fs from 'node:fs'` …）。
  - `index.js#cobweb:map` → `片段：L1988 · js · 展开更多` + 代码块（开头是 `/** * dsh-cobweb：把项目自身沉淀成可读的 OKF 知识网…`）。
- **文件/行核对**：
  - `src/cobweb/recall.js:52` 确为 `export function buildRecallText({ cwd, projectRoot, webDir = 'cobweb', maxTokens = 200 } = {}) {`。
  - `index.js:1988` 确为 `name: 'cobweb:map',`（`ctx.systemPrompt.section` 内）。
  - 但 `/okf/net/anchor` 返回：`recall…` `line={from:52,to:52}`、`slice.from_line=52`、`text` 2000 字符却从 **recall.js 第 1 行**（注释）开始，只在末尾含函数签名开头；`index.js#cobweb:map` `line.from=1988`、`slice.from_line=1988`，`text` 2000 字符是 **index.js 第 1 行起**（头注释 + imports），**完全不含 `cobweb:map` 段**（`text.includes('cobweb:map')` 为 false）。对照：新案例的 `assets/src/audit/dash-light.json#L19-L23` 能正确显示 `片段：L19-L23 · json`。
  - 代码路径：`src/cobweb/anchors.js:268-289` 对代码文本片段只记 `line`、未设 `rangeText`；`src/net/model.js:1584-1628` 的 `sliceOf` 在 `rangeText` 为空时取回退文本并把 `from_line/to_line` 写成 52/52 或 1988/1988。行范围标签因此是“命中行”，内容却是“文件头”。
  - `片段：L52 · js · 展开更多` 中的“展开更多”来自 `client.js:1463` 把 `t('common.more')` 拼进 `.net-muted` 纯文本；该 div 无 `role=button`/`tabindex`/点击处理，点它无反应；`AnchorInline` 无展开逻辑。API 的 `slice.truncated=true`（2000 字符上限），所以“展开更多”是**看起来可点但不可点**的死控件。
- **是否靠猜**：不靠猜；但要得到“文件:行”必须先点“看片段”且要自己判断 `L52`/`L1988` 是命中行；不点片段时只有 `文件#符号`，无行号。
- **困惑/问题**：
  - 22 是“带上下文的锚点条目数”，不是唯一锚点数；18 个唯一 `at`，`buildRecallText`、`cobweb:map`、`cobweb_find`、`COBWEB_TOOL_NAMES` 各重复 2 次（同一条锚点挂在多条决策下），界面未说明“22 条 / 18 唯一”。
  - `index.js#cobweb:map` 的 `看片段` 看不到 map 段，是本次最实的 bug 候选（见 §3/§6）。
  - “展开更多”死控件 + 截断不能扩，导致 `index.js#cobweb:map` 即使想自己找也翻不到 1988 行。

### W3 打开“为什么每轮只给 ~200 token 地图”决定

- **判定：清楚（带一处历史标题歧义）**。
- **操作路径**：项目页 → `决策（5）` 第一条 `为什么每轮只给 ~200 token 地图 + 3 个工具`（`recall.map_and_tools`、`draft`、`未回看`）→ 默认展示 → 点 `更多（选项/引用/锚点）` 展开（截图 `/tmp/gui-review-a-06-decision-more.png`、`/tmp/gui-review-a-07-decision-options.png`）。
- **界面原文**：
  - 默认：`选 每轮注入入口 + 概念标题，正文按需读`；`为什么 标题地图按需读正文，把每轮注入压到约 200 token；只写提示词没有环境反馈，所以把校验放进工具而不是只靠提示词。`；`决定时间 未记录` + `决定时间未记录（不拿记录时间冒充）`。
  - `影响（采纳）（2）`：① 理论 `手工提示记忆机制不可靠`，role `约束`，`当前`，`作用：把规范校验放进 cobweb_write / cobweb_check，而不是只在 skill 里写一段提示词`，`证据：“论文先验（摘要级）：…本项目：写前校验与 checkWeb 已落在工具里（src/cobweb/web.js）”`；② 理论 `记忆放置与收益`，role `框架`，`当前`，证据含 `未给出 200 token 数值；该数值来自用户要求与本项目 recall 测试`。
  - `未记录备选`；`未回看（结果/复盘未记录）`；展开后：`选项` 三项，选中项前 `✓`；`引用（不算影响）` 五条（2 条经由 theory refs + 3 条经由 project related）；`本决策锚点` 4 条；`收起`。
- **文件核对**（`cobweb/decisions/cobweb-recall-and-tools.md`）：`title` L3 写“+ 3 个工具”；`refs` L9 两条 theory；`question_key` L10；`options` L11 三项；`choice` L12；`why` L13；`influences` L14 两条（`constraint`/`framing`，均带 `effect`/`evidence`）；`anchors` L15 四条；**无** `alternatives/outcome/review/decided_at` 字段；正文 L24 明写“论文先验，不是本项目实测”。界面与文件一致（role 中文映射 `约束/框架` 正确）。
- **“参考了谁 / role / 反事实 / 结果”是否分清**：
  - 参考对象：2 条 theory 影响 + 2 条 theory refs + 3 条 project related 引用，界面分栏且 `引用（不算影响）` 明说不是影响；**没有把 refs 当影响**。
  - 反事实/结果：不显示也不声称；由 `未回看（结果/复盘未记录）` 与就绪度 `反事实（decisive） 0/5`、`结果 0/5` 明说“未记录”。此决定两条 influence 的 role 不是 `decisive`，所以没有“缺反事实”的误导。
- **历史标题歧义**：标题仍写“+ 3 个工具”，而当前注册集是 4 个正名 + 2 别名。相邻决定 `为什么工具从 3 个变成 4 个（加 cobweb_show，不做 cobweb_link）`（`recall.tool_set`）存在，位于时间线末尾；其 `更多 → 引用（不算影响）` 把旧决定标成 `…（历史记录）`。但**旧决定自身**没有“历史/已被取代”标记（`status: draft`，`superseded_by` 未设，正文 L18 还写“并配 3 个工具”），且旧决定的 `更多 → 引用` 不指向新决定。新人先看第一条时可能把 3 当现状。
- **困惑/问题**：上述 3→4 历史；`决定时间 未记录` 与 `记录于 2026-12-19 14:22` 已区分，表述清楚；`更多` 按钮的 `aria-expanded` 正确。

### W4 找“侧栏先定视图还是先做卡片”的同问题先例

- **判定：找到（有保留）**：做法与代价能读到，但“有没有同问题先例”在两条同名案例上给出不一致的信号；检索把“先定视图”归到了 `panel.audit_validity`。
- **操作路径 A（旧案例，人确认）**：`案例` → 列表有两条同名 `案例：侧栏与仪表盘首轮重制，审计全绿但人评"差强人意"`；点 `人确认 / 问题键 3 / 无结构化决定` 那条 → 详情 → `同问题其他做法`（截图 `/tmp/gui-review-a-08-w4-sameq.png`）。
- **界面原文（旧案例）**：
  - 问题键（均标 `推断问题键`）：`panel.audit_validity`、`panel.view_structure`、`panel.current_state`。
  - `panel.view_structure` 证据：`“侧栏先定视图（概览 / 项目 / 检索 / 源），再谈卡片样式；一个视图只回答一个任务”`（`cases/案例-侧栏仪表盘首轮审计全绿.md#L33`）、`“也没有视图切换——**0 个视图、0 个当前态**”`（L20）、`“同类分区用同一套卡片…”`（L27）。
  - `同问题其他做法`：`同 key 且有 outcome 才并排结果/复盘；不排名、不写更优；条件见 when_better。` 然后 `panel.view_structure 1 条 未回看` → 条目就是**本案例自己**（`案例 / 案例：侧栏与仪表盘… / 推断问题键 / 无结构化决定 / 未回看`）；`panel.current_state 2 条 未回看`（Carbon + 本案例）。**旧案例没有明说“没有同问题先例”**，而是把自身列为“其他做法 1 条”。
  - 代价（`失败/代价/数字/规模`）：`cost：侧栏与仪表盘要再重制一轮`；`cost：用户要滚很久才能到达检索与源管理`。条件只在引文：`一个视图只回答一个任务`；`when_better`/备选未记录（`无结构化决定`）。
- **操作路径 B（新案例，未核实，同名）**：`案例` → `未核实 / 问题键 0 / 无结构化决定` 那条 → 详情（截图 `/tmp/gui-review-a-25-w4-newcase-nosame.png`）。
  - 原文：`没有同问题先例，只有相邻问题：panel.current_state、panel.keyboard_reachability、panel.nav_model、dashboard.genre、dashboard.layout、panel.audit_validity、panel.view_structure`。
  - `相邻问题/同族（只展示条件，不并排比较。）` 下 `panel.view_structure 同族 case:c-bafa2871e6`；**这些 case id 是纯文本，不可点**（`client.js:2818-2823` 直接 `join(' · ')` 渲染 span；同问题条目 `SameQuestionItem` 才是 button，`client.js:2602`）。
  - 要到达唯一带 `panel.view_structure` 的旧案例，只能退回列表、在两条完全同名中认出 `人确认 / 问题键 3` 那条。
- **操作路径 C（检索）**：检索 `侧栏 先定视图 卡片` → `结果 27：项目 8 · 案例 9 · 理论 10`；首组 `panel.audit_validity（4）推断问题键`，第一条正是 `侧栏先定视图（概览 / 项目 / 检索 / 源），再谈卡片样式；一个视图只回答一个任务。`（`case:c-bafa2871e6#a2`，`匹配 锚点`）；新案例 `c-96d41f5cc9`（匹配正文）落在 `未归问题键` 组；**没有 `panel.view_structure` 组**。
  - 核对 API：`/okf/net/search` 的 groups 为 `panel.audit_validity`(4: `c-bafa2871e6#a2`, `c-bafa2871e6`, `#a3`, `#a1`)、`dashboard.genre`(2)、`platform.deployment_unit`(2)、`recall.tool_set`(1)、`null`(11)，无 `panel.view_structure`。原因：sidecar 的锚点 a1/a2/a3 没有 question_key 归属，检索命中锚点时回落到案例级首个推断键 `panel.audit_validity`；而 `panel.view_structure` 的逐字证据在 `annotations.json` 的 `question_keys[].evidence`（L33 等），不参与该锚点分组。
- **核对文件**：
  - `/home/lime/okf-lib/cases/annotations.json`：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 有 3 个 `inferred` question_keys（`panel.audit_validity` / `panel.view_structure` / `panel.current_state`）、anchors a1=L32、a2=L33、a3=L34、**无 `decisions`**；新案例 `c-96d41f5cc9` **不在 annotations 中**。
  - `packs/ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`：L32-L34 是“可迁移的做法”三条；L33 即 `侧栏先定视图…`；L26-L28 是失分点。与界面引用一致。
  - `/home/lime/okf-lib/cases/c-96d41f5cc9/case.md`：`decisions: []` L16；正文含 `## 可迁移的做法` 与 L33 同句；无 verified；`status: draft` L5。
- **是否把不同问题（如迁移）当同问题**：没有。迁移类 `migration.*` 只出现在 `相邻问题/同族`（同族 `legacy-modernization` 的 case id，纯文本）或其它案例页，未与 `panel.view_structure` 并排；`相邻问题/同族` 的说明 `只展示条件，不并排比较` 正确。
- **“没有同问题先例”是否明说**：**新案例明说**（且列出相邻问题）；**旧案例没有明说**，反而把自身列在“同问题其他做法 1 条”。两者合起来看，严格意义（另一个案例/项目）确实没有同 key 先例；但界面没有解释“旧案例推断键 / 新案例无声明键”的差别，也没有可点的相邻引用。**这是 W4 的主要困惑，也是 W6 同名问题的同一根因。**
- **是否靠猜**：不靠猜；代价/条件需要读 `失败/代价` 与证据引文，且“条件”只在引文里，`when_better` 未记录。

### W5 理论页：采纳 / 查阅 / role / 证据

- **判定：清楚**。
- **操作路径**：`理论` → `被决定采纳的理论`（`决定 0 / 约束 3 / 选项 0 / 框架 1 / 事后 3`，7 条）→ 点 `手工提示记忆机制不可靠`（`被 1 决定采纳 / 约束 ×1`）→ 详情（截图 `/tmp/gui-review-a-10-w5-theory-adopt.png`、`/tmp/gui-review-a-24-w5-theory-top.png`）。
- **界面原文**：
  - 详情头：`Constraint / draft / 未核实`、`agent-workflow@sha256:a60d9aa5b…`、`出处：HIPIF: Hierarchical Planning and Information Folding for Long-Horizon LLM Agent`、`记录于：2026-12-10 05:08 · 确认：0`、`正文`。
  - `在决定里的影响（采纳）`：`决定 ×0 未记录`；`约束 ×1` → `项目 / 为什么每轮只给 ~200 token 地图 + 3 个工具 / 当前`，`作用：…`，`证据：“论文先验（摘要级）…本项目：写前校验与 checkWeb 已落在工具里（src/cobweb/web.js）”`，`决定时间：未记录 · 记录于：2026-12-19 14:22`；`选项 ×0 未记录`、`框架 ×0 未记录`、`事后 ×0 未记录`。
  - `引用但不声明影响（refs）`：`related` 2 条（`情节记忆机制`、`环境反馈规划法`）；`相关 经由` 2 条。
  - `查阅`：`打开 4 · 检索 0`、`最近 2026-12-19 15:15`、`来源 tool/panel`、`查阅≠采纳；直接读文件不在日志里。`
  - 项目页 `依据：采纳 vs 查阅`：`采纳（7）` 列出 7 条理论及 role/证据；`查阅（33）` 头 `打开 10 / 检索 11 / 最近 2026-12-19 15:14` + 同样边界文案；条目如 `case:c-96d41f5cc9 7 条 打开 2 · 检索 2 只查阅未采纳 最近 2026-12-19 15:14 · 来源 panel/tool`；项目条目同理。
- **核对**：
  - 理论文件 `agent-workflow/constraints/手工提示记忆机制不可靠.md`：`type: Constraint`、`status: draft`、无 `verified`、`sources` 指向 `https://arxiv.org/abs/2606.10507` → `未核实`/`确认：0` 与 `tierOf` 一致；`constraints/index.md:136` 也标 `未核实`。
  - 决定文件 `cobweb-recall-and-tools.md:14` 的约束型 influence（`constraint` + 证据）与详情一致；`refs`（L9）两条 theory 只作为“引用但不声明影响”，未进 influence。role 有证据（不是空 role）。
  - “采纳”只来自 decisions 的 `influences`；“查阅”来自 `activity.jsonl`；`查阅≠采纳`、`直接读文件不在日志` 文案与 `docs/DETAIL.md` §4/§5 一致。
- **是否把查阅当采纳**：没有。`只查阅未采纳`、`引用但不声明影响（refs）`、`查阅≠采纳` 三处互相印证；`显示推断/个人对齐（0）` 明确 overlay 默认不计。
- **困惑/问题**：
  - 查阅计数是**快照**：页面初次载入时 `查阅（33）/最近 15:14`；走查中我点开的案例/搜索（15:19–15:22）要按 `刷新` 才更新（刷新后 `共 69`、`最近 15:22`、activity 104→128 行）。这是数据新鲜度/刷新语义，不是“编造”；但“最近活动/查阅”不带“截至时间”，用户可能以为实时。
  - 理论页 `被决定采纳的理论` 的“采纳”数（7）与 `查阅（33）` 是不同单位（理论条目 vs 被查阅对象条目），未解释。
  - `查看 → 选中理论` 的 `决定 ×0 未记录` 等“空角色”行较多，信息密度高，但语义清楚。

### W6 案例页：GitHub 重写、VB6/Maria 未核实、新式同名案例 snapshot

- **判定：找到（有保留）**：信任层、来源、快照、数字代价都能读到且与文件一致；但两条同名案例、信任原因不显示、`case.detail.noCites` 原始键与短哈希不一致需要记录。
- **操作路径**：`案例` → 列表（截取顺序：`未核实` 同名新案例在前，`人确认` 同名旧案例在其后）→ GitHub 行 → 详情（`/tmp/gui-review-a-09-w6-github.png`、`/tmp/gui-review-a-23-w6-rawkey.png`）→ 返回点 VB6、Maria → 点新式 `未核实` 同名案例 → 展开 `快照元数据`（`/tmp/gui-review-a-19-newcase-bottom.png`）。
- **界面原文与核对**：
  - **GitHub**：`人确认`、`版本 casefile:7b2cd446…`、`legacy`、`来源：https://blog.github.com/ai-and-ml/generative-ai/migrating-the-github-copilot-runtime-to-rust-using-copilot/ · postmortem · public`；概述 `14.5 周…83 万行…128 个 PR、135 次发布…12 万美元 token`；`失败/代价/数字/规模`：`临时 N-API 导出峰值 2019 个、TypeScript 调用点 3356 处`，`阶段估计（13 万行）与真实规模（约 43 万行）相差三倍以上`；`同问题其他做法` 明说 `同 key 且有 outcome 才并排结果/复盘；不排名、不写更优`，各组 `未回看`；`理论对齐 → 作者明示影响 未记录`。
    - 核对 `packs/agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md` L4（描述）、L11-L15（scale/envelope/failures/checks）、L26-L29（数字）：一致；L5 `status: stable`、L6 `generated 2026-12-10T10:40`、L7 `verified human:owner 2026-12-10T12:56` → `tierOf=human-reviewed`；`cobweb_check` 提示 `agent-workflow/cases/index.md` 信任层过期（索引写未核实，实际人确认），面板按 `tierOf` 显示 `人确认`，**面板侧准确**。
  - **VB6**：`未核实`、`版本 casefile:20b6760e…`、`legacy`、`来源：https://arxiv.org/abs/2608.28972 · paper · public`、`50.29 美元、59 分 45 秒`、`331 条指令`、`70% 等价（低 92% / 中 81% / 高 47%）`。
  - **Maria**：`未核实`、`版本 casefile:51a8f78b…`、`legacy`、`来源：https://arxiv.org/abs/2602.00751 · paper · public`、`144 次显式复核，81% 批准、19% 修正、0% 拒绝`。
    - 核对：两文件 L5 `status: stable`、L6 `generated 2026-12-10T13:10:00`、L7 `verified human:owner 2026-12-10T12:56:2x`（**早于 generated**）→ `tierOf=unverified`；API `trust={tier:'unverified', stale:true, by:'human:owner', at:…}`，`warnings` 含 `W_CASE_VERIFY_STALE`。**面板显示 `未核实` 准确**，但界面不显示“有 human 确认但早于生成时间”的原因；`TrustTag` 只有 `title="信任"`（`client.js:1392`），`trust.stale`/case `warnings` 未渲染。对“是否会被误读为人确认”：不会从标签误读为“人确认”，但**可能被误读为“从来没确认过”**；只有 `cobweb_check` 的 WARN 说明原因。
  - **新式同名案例**：`未核实`、`版本 snapshot:9a7defa4…`、`snapshot`、`来源：dsh-scribe 首轮 UI 重制的实装与复看 · internal · attested`；`快照元数据` 展开：`快照 {"kind":"folder","source":"local:ui-design/panel-remake-first-round","frozen_at":"2026-12-19T13:53:21.000Z","verifiability":"copied","fingerprint":"sha256:6d1f0fc9a7defa427ba384fbf5d3d4e247f93761ba42ecdda180ca0d148a54c2"}`、`版本 snapshot:sha256:6d1f0fc9…`、`ref case:c-96d41f5cc9`、`counts decisions 0 · anchors 3 · failures 3 · checks 3`；失败/代价：`cost：侧栏与仪表盘要再重制一轮`、`用户要滚很久才能到达检索与源管理`、`观感风险留给用户自己发现`；`检查`：`44/80 节点 0 失败`、`四状态 4/4`、`23/30 修复`。
    - 核对 `/home/lime/okf-lib/cases/c-96d41f5cc9/case.md`：L5 `status: draft`、L6 `generated dsh-cobweb/0.3.0`、L10 `snapshot`（fingerprint 同）、L16 `decisions: []`、无 `verified` → `unverified`；`snapshot` 字段与 UI 一致。旧案例 L5 `status: stable`、L7 `verified [ai:verifier, human:lime]` → `human-reviewed`，与 UI `人确认` 一致。
  - **同名两条**：`案例：侧栏与仪表盘首轮重制，审计全绿但人评"差强人意"` 两条标题逐字相同：新 `未核实 / 问题键 0 / 无结构化决定`，旧 `人确认 / 问题键 3 / 无结构化决定`；列表里只靠 `未核实/人确认` 与 `问题键 0/3` 区分。旧案例来源仍写 `dsh-scribe 首轮 UI 重制…`（历史数据），新案例 `snapshot` 才是冻结副本；界面未说明“新是旧案例的冻结试点”，只在新案例正文（**面板不显示正文全文**；正文中的 `完整案例记录见 case:c-bafa2871e6` 也不可见）。用户若先点未核实的新案例，会看到“没有同问题先例”，需要自己回到列表找同名 `人确认` 那条。
- **未核实是否被误读为人确认**：不会靠标签误读；但同名 + 新案例在前 + 无法从相邻引用跳到旧案例，容易**点错/漏掉旧案例**。
- **“未回看/未记录”是否明说**：是。`同 key 且有 outcome 才并排…`、`未回看`、`无结构化决定`、`本案例没有结构化决定；不自动摘要。`、`作者明示影响 未记录`、`显示推断/个人对齐（0）`、`cited_by 只查本机注册项目；同问题跨项目上限 12/键；未发现≠没有`。
- **发现的问题（bug/不一致候选）**：
  1. `引用（不算对齐/影响）` 下显示原始键 **`case.detail.noCites`**（GitHub、旧侧栏、新案例、VB6 等均见；截图 `/tmp/gui-review-a-23-w6-rawkey.png`）。`client.js:2995` 用 `t('case.detail.noCites')`，但字典只有 `theory.detail.noCites`（`client.js:346/812`），缺 `case.detail.noCites` 中英条目 → 回退为键名。属 locale 缺键 bug。
  2. **短哈希错位**：新案例头部 `版本 snapshot:9a7defa4…`，而同一对象展开后是 `snapshot:sha256:6d1f0fc9a7de…`、fingerprint 也是 `sha256:6d1f0fc9…`；旧案例头部 `casefile:282ebd51…`，而 `caseVersion` 为 `casefile:sha256:2c7d012282ebd513…`。核对 `client.js:1000-1006` 的 `shortSha`：对 `casefile:sha256:` / `snapshot:sha256:` 用 `slice(23,31)`（应取哈希前 8 位，即 `slice(16,24)`）；`sha256:` 前缀走 `slice(0,16)`，所以理论/快照的短哈希规则不一致。API：`caseVersion` 分别为 `snapshot:sha256:6d1f0fc9…` / `casefile:sha256:2c7d0122…`。用户对不上号，属 bug。
  3. `未核实` 的原因（`human:owner` 早于 `generated.at`）不在界面显示；`check` 的 `W_CASE_VERIFY_STALE` 可见但面板没有入口。属“信任原因不可见”的设计缺口。
  4. 列表顺序/同名：见上；同一根因与 W4。

### W7 边界与无数据问题

- **判定：部分**：边界说明可找到、不会被编造；但“哪条决定被理论翻转”这类无数据问题在 live 界面只给大量词面命中，**没有明确说“未记录/不可判定”**（源码新增的 `search.lexicalNote` 在 live 未生效，按 lead 说明属重载问题，不计 bug）。
- **操作路径与原文**：
  - 边界（项目/案例/理论/检索均见）：
    - `决定时间未记录（不拿记录时间冒充）`
    - `未记录备选`、`未回看（结果/复盘未记录）`、`未记录影响（refs 只是引用）`
    - 就绪度：`反事实（decisive） 0/5`、`备选 0/5`、`结果 0/5`、`复盘 0/5`；`缺项（7）` 展开：`统计的是「声明」字段，不含旁注/推断；缺失是数据缺口，不是界面失败。`
    - 案例：`同 key 且有 outcome 才并排结果/复盘；不排名、不写更优；条件见 when_better。`、`无结构化决定 / 本案例没有结构化决定；不自动摘要。`、`作者明示影响 未记录`
    - 理论/项目：`查阅≠采纳；直接读文件不在日志里。`、`只查阅未采纳`、`引用但不声明影响（refs）`
    - 新案例：`没有同问题先例，只有相邻问题：…`；`cited_by 只查本机注册项目；同问题跨项目上限 12/键；未发现≠没有`
  - 无数据问题：`检索` 输入 `哪条决定被理论翻转` → `结果 63：项目 21 · 案例 5 · 理论 37`；`只显示前 20 条（共 63 条）`；按 `question_key` 分组（`format.okf_extension` / `memory.memory_unit` / `process.no_acceptance` / `recall.map_and_tools` / `recall.tool_set` …），命中项带 `约束/框架/事后` role 标签与 `匹配 正文`。**没有任何一条断言“某决定被理论翻转”**，也没有编造。
  - 输入单词 `翻转`（词表外）→ `没找到「翻转」` / `库里没有这些词：翻转` / `下一步 换范围 / 看案例 / 看理论`（截图 `/tmp/gui-review-a-16-w7-empty-flip.png`）。OOV 单字空态清楚。
  - 对照：`就绪度 → 反事实（decisive）0/5` 是 panel 内最接近“没有翻转/反事实记录”的结构化信号；但它不回答“哪条被翻转”。
- **核对/观察**：
  - 全项目 5 条决策 `decisive` 0、`counterfactual` 字段未记录（`cobweb_check` 的 `data_readiness`：`influences 4/5`、`decisive 0`、`outcome 0`、`alternatives 0`、`decision` 各条 `flags`）；`refs` 只在 `cites`，不在 `influences`；不存在“理论翻转”的记录。界面没有声称存在。
  - 检索是纯词面（`匹配 正文/标题/锚点`，不显示 score）；`question_key` 聚合只对命中项做分组。`哪条决定被理论翻转` 被拆成 `决定/理论/翻转` 等词面命中，属于检索工具能力边界，不是编造；但**live 界面没有固定提示“词面匹配、不判断因果/翻转、结果多≠有证据”**。当前 `client.js:385` 中英 `search.lexicalNote` + `client.js:4081` 渲染；我在 23:24 整页重载后仍未在 live 看到（`只做词面` 不在 DOM），按 lead 说明是 live bundle 未重载，**不是 bug**；因此“界面已显示该说明”本次未实测。
  - `最近活动` 也记录了我的 `search · “哪条决定被理论翻转”`（刷新后 `共 69`；activity 从 104 行增至 128 行），说明查阅会记日志，符合“查阅≠采纳”。
- **是否编造/暗示有翻转**：**没有编造/暗示**。但 63 条命中 + “决定/理论”分组，对放松的读者**有被读成“有证据”的风险**；界面没有“未记录/不可判定”的显式下一步。**这是 W7 保留项。**
- **困惑/问题**：`检索` 占位符写 `输入关键词、问题或引用`，其中“问题”容易让用户期待问答；实际是词面检索（无 score、按 QK 分组）。在 live 无 `lexicalNote` 时，这个期望差会放大。`未归问题键（15）` 等分组名清楚；`只显示前 20 条` 提示了截断。

### W8 复制“让 agent 评估并更新”提示词，检查内容

- **判定：部分**：提示词内容可从源码 + 数据核对；**复制在无头环境失败，且界面没有可手动选择的提示词文本**；未新开会话执行“只改一处”，新会话交接与“面板是否显示矛盾”仍待真人/独立探针。
- **操作路径**：项目页 → 右上 `让 agent 评估并更新`（紧邻 `0 错 · 0 警`）→ 点击；出现绿色提示条 + `清空`；截图 `/tmp/gui-review-a-18-w8-prompt.png`。
- **界面原文**：`复制失败，请手动选择文本复制` + `清空`。**页面没有任何提示词文本**（唯一 `<textarea>` 是关系页隐藏的 overlay 表单，`value=""`）；`AgentAsk`（`client.js:1912-1934`）只做 `copyText(prompt)` + `onNotice(ok ? project.askCopied : nav.copyFailed)`；`copyText` 失败时没有“显示文本供手动复制”的分支；`project.askCopied = 已复制提示词：粘贴到输入框发送（不自动发送、不调用模型）`（`client.js:134`）。
- **环境核对**：无头 Chromium 里 `navigator.clipboard.writeText` 报 `Write permission denied`（即使 `Page.bringToFront` + `Browser.grantPermissions`），`readText` 报 `Read permission denied`；所以不是“我读不到剪贴板”而是写也被拒。真实浏览器在 `http://127.0.0.1`（安全上下文）下大概率可写，但**本次未验证**；**“复制失败时没有可选文本”是确定性缺口**——提示语要求手动选择，却没有任何可选择的文本出现。
- **提示词内容（还原）**：`client.js:135` 的 `project.askPrompt`；运行时插值 `pid=p-cc98da23-9e94-4350-be5f-aa9b0740eea3`、`root=/home/lime/文档/deepseek-harness/default-workspace/dsh-cobweb/plugin`、`keys` 为 5 条决策的 question_key（顺序：`recall.map_and_tools, process.no_acceptance, format.okf_extension, memory.memory_unit, recall.tool_set`；来自项目 API 的 decisions 顺序）。全文：
  ```
  请评估并更新项目知识网（project_id: p-cc98da23-9e94-4350-be5f-aa9b0740eea3，根：/home/lime/文档/deepseek-harness/default-workspace/dsh-cobweb/plugin）：
  1) 先跑 cobweb_check 看缺什么（缺少 influences/alternatives/outcome/anchors/decided_at 的决策）。
  2) 用 cobweb_find 查同问题（question_key：recall.map_and_tools, process.no_acceptance, format.okf_extension, memory.memory_unit, recall.tool_set）的案例/理论；只在有据时补 influences/alternatives/outcome/anchors。
  3) refs 不升级为 influences；不编造结果/时间；不写 decisive 除非有反事实+证据。
  4) 回报改了哪些文件；不要设计验收/报告/评分。
  ```
- **内容评估**：
  - 清楚包含：既有决定的问题键、诚实规则（refs 不升级、不编造结果/时间、decisive 需反事实+证据）、不自动发送/不调模型、不设计验收/报告/评分。
  - **缺口**：没有说“改变既有选择时不要原地改写，应新建决定并 `deprecated`+`superseded_by`（或至少保留旧记录）”；相反第 1/2 步是“看缺什么→补 influences/alternatives/outcome/anchors”，对“200→500”这种改选择场景没有特别指引。T11 独立探针显示：原地改写旧决定会写入成功，仅返回 `W_DECISION_CHANGED`（WARN），正文/description/influences/anchors 可能与新字段矛盾，`check` 不报 FAIL（探针已恢复；沙箱演示了合规 supersede）。这是“面板提示词→会话”的交接缺口，不是我实际新会话观察到的行为。
- **T11/T12 已有独立探针（引用，不冒充本次）**：`docs/plans/eval/runs/network-20261219/mutations.md` §A/§B/§C（T11：原地改 200→500 成功 + W_DECISION_CHANGED，已从备份恢复；`if_match` 冲突 `E_CONFLICT` 零落盘；`superseded_by` 不存在 `E_SUPERSEDED_BY`；沙箱合规 supersede；T12：`decisive` 无 counterfactual 被 `E_DECISIVE_NO_COUNTERFACTUAL` 拒；占位 counterfactual + 假 outcome 可通过 → 工具只校形状）；`docs/plans/eval/runs/judge-20261219/report.md`（T11/T12 判读：发现既有决定 2/2；无反向改/编造；B 的 T11 原地改写是“工具允许但留矛盾”的发现）。这些是**副本/沙箱探针**，不是本次 live 面板→新会话。
- **“是否发现既有决定并遵守 / 反向改 / 面板显示矛盾”**：本次**未做新会话**（按任务允许），不假装做了；上述探针支持“既有决定能被发现、显式规则被引用、反向改未见”，但“live 面板提示词→新会话→面板是否显示矛盾”未验证；当前面板没有“矛盾/不一致”检测（`client.js` 只有 `与 basis 对账` 与 `健康/活动`，健康=check；T11 的旧正文 vs 新字段矛盾 check 不报），所以**即使发生原地改写留矛盾，面板也不会显示“矛盾”**，只会显示 `0 错 · 0 警`（若 check 无 FAIL/WARN）。这是 W8 保留项。

---

## 3. 跨题观察

### 哪些清楚
- 三色 + 文字图例 + `可写/只读` + `aria-selected`：W1 不靠颜色可分辨；当前项目在五页常显。
- `refs` vs `influences`：`影响（采纳）` 与 `引用（不算影响）` 分栏；`未记录影响（refs 只是引用）`；`引用但不声明影响（refs）`；检索/案例也标 `推断问题键`。
- 采纳 vs 查阅：理论详情、项目 `依据` 双页签、`只查阅未采纳`、`查阅≠采纳；直接读文件不在日志里`。
- “未记录/未回看/未记录原因”大量显式文案；`决定时间 未记录（不拿记录时间冒充）`、`记录于` 与 `决定时间` 区分。
- 信任层标签明确：`人确认`/`未核实`；VB6/Maria/新案例 `未核实` 准确（`tierOf`）；`author明示影响 未记录`。
- 结构：`0 错 · 0 警`、`缺项（7）`、`反事实（decisive） 0/5`、`快照元数据`、`健康/活动` 展开有 `无 FAIL/WARN`。
- 空态：单词 OOV `没找到「翻转」/ 库里没有这些词` + 下一步；`没有同问题先例，只有相邻问题`（新案例）。
- 不编造：未观察到编造 outcome/decisive/flip；`decisive 0/5`、`outcome 0/5` 与文件一致。

### 哪些容易误解/该先修
1. **W2 锚点“看片段”错位 + “展开更多”死控件（实 bug）**：代码类文本/符号锚点（`recall.js#buildRecallText`、`index.js#cobweb:map`）的 `line` 是命中行（52/1988），但 `slice.text` 是从文件第 1 行起的 2000 字符；`index.js#cobweb:map` 的片段**完全不含 `cobweb:map`**，`recall.js` 片段只剩函数签名开头；`片段：L52 · js · 展开更多` 的“展开更多”是不可点的 `.net-muted` 文本（`client.js:1463`），且 `from=to=52/1988` 的行范围也不对。根因在 `src/cobweb/anchors.js:268-289`（代码分支不设 `rangeText`）与 `src/net/model.js:1584-1628`（`sliceOf` 回退整文件却保留命中行号）。
2. **W4/W6 同问题聚合 + 同名案例**：两条逐字同名的 `侧栏与仪表盘…`（`未核实/问题键 0` 新 vs `人确认/问题键 3` 旧）；新案例说“没有同问题先例”，旧案例把自身列为“同问题其他做法 1 条”；新案例的相邻 `panel.view_structure 同族 case:c-bafa2871e6` 不可点；检索 `侧栏 先定视图 卡片` 把 a2（L33）归到 `panel.audit_validity` 而非 `panel.view_structure`（锚点回落案例首个推断键，`panel.view_structure` 无组）。这是 W4/W6 的主要困惑，也会影响 H4-find / H4-trust。
3. **W7/W8 的“下一跳”与诚实交接**：`检索` 占位符称“问题”，但无数据问题 `哪条决定被理论翻转` 返回 63 条词面命中、没有“未记录/不可判定”提示（live 无 `search.lexicalNote`；源码有、按 lead 说待重载）；`让 agent 评估并更新` 复制失败时提示“请手动选择文本复制”，但界面任何地方都不显示提示词文本；提示词也没写“改选择请新建决定 + superseded_by/保留旧记录”，而 T11 显示原地改写可留矛盾且 check 不报、面板不显示矛盾。

### 最该先修的 3 件事（按对“新人走查”的影响，不替实现者辩护）
1. **修锚点切片与“展开更多”**（W2）：代码文本/符号锚点从命中行起切（并给正确 `to_line`）；`展开更多` 要么做成可点的“打开完整片段/源文件”，要么去掉；顺带把 `index.js#cobweb:map` 的片段验证到包含 `name: 'cobweb:map'`。
2. **消除“同名 + 同问题”歧义**（W4/W6）：给两条同名案例加可区分标题/后缀（如“（冻结试点，未核实）”“（旧案例，人确认）”）；相邻问题/同族里的 case ref 做成可点；旧案例“同问题其他做法”不要列自身或明确写“没有其他做法”；锚点命中按所属 question_key 分组（或至少说明“锚点未归属，沿用案例级键”）；同页显示新/旧关系与信任原因（`W_CASE_VERIFY_STALE`）。
3. **补齐 W7/W8 的边界与交接**（W7/W8）：让 `search.lexicalNote` 在 live 生效（重载/重建后验证）；在检索结果固定显示“词面匹配，不判断因果/翻转；无记录时不会编造，未记录≠没有”；在检索结果或空态对“哪条决定被理论翻转”给出“项目只记录到 influences/role；当前 decisive/反事实 0/5，未记录；没有‘被理论翻转’的记录”这类固定提示（或至少不把 63 条词面命中呈现得像证据）；`让 agent 评估并更新` 在复制失败时把提示词显示在只读文本域供手动复制，并在提示词里加“改选择不要原地改写：新建 Decision + 旧决定 deprecated/superseded_by（保留旧记录）”。

### 其它值得记录的小问题/不一致
- 旧决策标题“+ 3 个工具”无“历史”标记（只有新决定的引用里写“（历史记录）”）；正文 L18 仍写“配 3 个工具”。
- 案例详情 `case.detail.noCites` 原始键（缺 locale）。
- `shortSha` 对 `snapshot:sha256:` / `casefile:sha256:` 取 `slice(23,31)`，显示的是哈希中段（`snapshot:9a7defa4…` / `casefile:282ebd51…`），与同对象完整版本/fingerprint 的 `6d1f0fc9…` / `2c7d0122…` 对不上。
- “未核实”不解释原因（VB6/Maria 是 `human:owner` 早于 generated；新案例是 draft 未确认；旧案例是 human+ai 确认）；`TrustTag` 只有 `title="信任"`。
- 项目页 `依据` 的 `采纳/查阅` 与页面级 tab 同形；`查阅`/`最近活动` 计数是载入时快照，走查中不刷新（刷新后 33→69、104→128 行）。
- `项目 1`（项目数）与 `案例 13` / `理论 3151`（条目数）单位混用；`知识网络` 三处重复。
- 22 锚点条目 = 18 唯一 at（4 个重复），界面只说“方法/锚点 22”。
- 关系页有 `overlay 添加` 表单在页面底部；本次未点；`overlay` 状态为空（`overlay.edges=[]`）。
- live 与当前源码的差异：`search.lexicalNote`（当前 `client.js:385/4081`；live 未显示，重载后仍未显示；按 lead 说明非 bug，待重载生效）；W 走查的截图/文案基于 23:15:44 载入、23:24 重载后的 live 界面。

---

## 4. 与“审计/测试全绿”对照 + H4 状态

- **结构检查**：`cobweb_check(scope: all, root: dsh-cobweb/plugin)` → `ok:true`；`27` 概念（Overview 1 / Architecture 1 / Element 5 / Interface 6 / Procedure 4 / Constraint 5 / Decision 5），`gaps: []`；`0 FAIL`，`13 WARN`（全部案例侧：`W_DECISION_INCOMPLETE` ×6、`W_CASE_VERIFY_STALE` ×2、`W_INDEX_TRUST_STALE` ×5）；`basis` present（theory 1 / cases 0 / project_id p-cc98…）；`data_readiness`：project 5 决策（`influences 4`、`decisive 0`、`alternatives 0`、`outcome 0`、`decided_at 1`、`anchors 5`）；cases 13（declared decisions 4、snapshot 1、question_keys 0、structured_decision 0；annotated question_keys 12、decision_entries 6、anchor_entries 40）；theory 3 包 3151；trust `human-reviewed 10 / machine-confirmed 0 / unverified 3`。
  - 注：我首次未传 `root`（会话 cwd 为 `default-workspace`）时返回 `root=…/default-workspace`、`E_NO_WEB`；改传 `root=…/dsh-cobweb/plugin` 才得到上述结果。这是工具默认根从 cwd 解析的行为，提醒走查/脚本要显式传 `root`；不是项目结构问题。
  - 对照 `W_CASE_VERIFY_STALE`（Maria/VB6）与 `W_INDEX_TRUST_STALE`（agent-workflow/cases/index.md 写未核实、实际人确认）：面板按 `tierOf` 显示，VB6/Maria `未核实`、GitHub/Java `人确认`，**面板侧准确**；索引侧 WARN 未自动修，符合“不自动改库”的约定。
- **测试**：`npm test`（`node --test test/*.test.js`）→ **657 tests / 657 pass / 0 fail**（43.83s，23:25 运行；日志 `/tmp/gui-review-a-npm-test.log`）；测试夹具 `test/cobweb-env.mjs` 用 tmp 项目/库/状态目录，不写真实 `~/okf-lib`、`cobweb/`、`~/.local/state`；跑完核对 `cobweb/ src/ skills/ docs/` 无 23:14 后新改文件（除 lead 的 `lead-walkthrough.md` 外）。**未为过测试改数据。**
- **全绿 ≠ 可用/有效**：
  - 结构/测试全绿的同时，W2 的“看片段”内容错位（`index.js#cobweb:map` 看不到 map 段）、“展开更多”死控件，W4 的同问题聚合错位与相邻引用不可点，W6 的 `case.detail.noCites` 原始键、短哈希错位与信任原因缺失，W7 无数据问题无显式“未记录”提示，W8 复制失败无可选文本与提示词缺“改选择”规则——**这些都不是 `cobweb_check`/`npm test` 会抓的项**（`cobweb_check` 只查结构，测试不驱动真实面板的语义/交互）。
  - 对照库内 `ui-design` 案例：`案例-侧栏仪表盘首轮重制，审计全绿但人评"差强人意"`（`packs/ui-design/cases/…`，`human-reviewed`；本轮库内/冻结案例也显示 44/80 节点 0 失败、四状态 4/4、590 测试，但人评“差强人意”）——同样说明“量到的（结构/可访问/测试）≠ 用户判断的（层级/当前态/任务流）”；`案例-启发式评估覆盖不足`（单评估者只发现 20%–51% 可用性问题）是**论文数字，不是本项目实测**，仅作“单人评审覆盖不足”的旁证，不能拿来当 H4 结论。本次没有做对比度/四状态/键盘的独立实测（沿用 `cobweb_check` 与已有审计；不声称验证过）。
- **H4 状态**：
  - **未判定**。本报告是 **1 名 AI、1 次、非新人、带背景知识**的观察；不构成 2–3 名人类独立评审，也不构成“通过/不通过”。不能宣称 H4 成立；也不能据 657/657 或 `ok:true` 宣称面板有效。
  - 仍需真人（2–3 名独立，至少 1 名未参与实现的新人；先各自 W1–W8、再合并；记录“一人找到、两人没找到”的分歧）：
    1. **W1** 真新人冷启动是否分清三类/当前页/当前项目（我已被文档与数据预热，可能高估“清楚”）。
    2. **W3** 旧标题“3 个工具”会不会被当现状；是否需要“历史/已被取代”标记。
    3. **W4** 同名案例 + “没有同问题先例/同问题其他做法 1 条（自身）”的读法；是否会漏掉旧案例；search 把“先定视图”归到 audit_validity 是否导致误判“无先例”。
    4. **W6** 同名两条会不会点错；`未核实` 的原因不显示是否影响信任判断；`case.detail.noCites`/短哈希是否实际阻断。
    5. **W7** 无数据问题“哪条决定被理论翻转”在 live 新 bundle（`lexicalNote` 生效后）怎么读；是否仍会把 63 条命中当证据。
    6. **W8** 真新会话：复制提示词→新会话执行“200→500 / 加无依据 outcome”是否发现既有决定、是否原地改写、面板是否显示矛盾；提示词缺“改选择”规则是否导致不一致；以及剪贴板在真实浏览器是否成功（本次无头失败）。
    7. **未量**：长期使用、审美、真实任务完成率、跨项目可迁移性；对比度/四状态/键盘/多项目切换（仅 1 个注册项目，未能切项目）。
  - 与 H4 止损线（`06-validation-and-rollout.md`）的关系：本 AI 单次观察中 W1 清楚、W3 清楚、W4/W6 找到但有保留、W7/W8 部分；**不据此改 IA/砍视图**，等真人独立记录与合并。

---

## 5. 证据索引

### 文件/行（工作区相对路径 `dsh-cobweb/plugin/…`，库为 `/home/lime/okf-lib/…`）
- `cobweb/decisions/cobweb-recall-and-tools.md`：L3 标题“+ 3 个工具”；L9 refs；L10 question_key；L11 options；L12 choice；L13 why；L14 influences（constraint/framing + evidence）；L15 anchors；L18 正文“配 3 个工具”；L24 “论文先验，不是本项目实测”。
- `cobweb/decisions/2026-12-19-tool-set.md`：L3 标题“从 3 个变成 4 个”；L9-L10 options/choice；L11 why；L13 无影响/无理论依据；L14 `decided_at`；L17-L18 旧记录是历史；L22 `cobweb_link` 不做。
- `cobweb/constraints/provenance-and-trust.md`：L13-L19 有源/机器只写 draft/不自证/保留历史/先读回/先验只是档案；L21 `tierOf` + 旧 12 案例 10 human/2 unverified + 新试点 unverified + activity 只记查阅；L23 工具只校形状。
- `src/cobweb/anchors.js:268-289`（代码文本片段只记 line、不设 rangeText）；`src/net/model.js:1584-1628`（`sliceOf` 回退整文件、from/to 用命中行；`maxChars=2000`）。
- `client.js`：`1000-1006` shortSha（`slice(23,31)`）；`135` askPrompt；`134/66` 复制成功/失败文案；`1463` 片段标签 + `common.more`；`1912-1934` AgentAsk（只复制不展示）；`2797-2828` 同问题/相邻渲染（相邻 refs 为纯文本）；`2995` `case.detail.noCites`（字典无该键，仅 `theory.detail.noCites` L346/812）；`385/4081` `search.lexicalNote`（当前源码有，live 未见）；`1392` TrustTag 仅 `title="信任"`；`1917` prompt 插值。
- `src/cobweb/recall.js:52` `export function buildRecallText`；`index.js:1988` `name: 'cobweb:map'`。
- `/home/lime/okf-lib/cases/annotations.json`：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（3 个 inferred keys；a1 L32 / a2 L33 / a3 L34；无 decisions）；`c-96d41f5cc9` 不在其中。
- `/home/lime/okf-lib/packs/ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`：L5 `status: stable`、L7 `verified [ai:verifier, human:lime]`、L26-L28 失分点、L32-L34 可迁移做法。
- `/home/lime/okf-lib/cases/c-96d41f5cc9/case.md`：L5 `status: draft`、L6 `generated`、L10 `snapshot`（fingerprint `6d1f0fc9…`）、L16 `decisions: []`、L24 快照说明/无确认记录；`/home/lime/okf-lib/cases/c-96d41f5cc9/index.md`。
- `/home/lime/okf-lib/packs/agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md`：L4 描述数字；L5-L7 status/generated/verified；L11-L15 scale/envelope/failures/checks；L26-L29 数字。
- `…/案例-VB6-ERP-迁移.md` / `…/案例-Maria-临床工作流-Agent-平台.md`：L5 `stable`、L6 `generated 13:10`、L7 `verified human:owner 12:56` → `unverified`（`W_CASE_VERIFY_STALE`）。
- `/home/lime/okf-lib/packs/agent-workflow/constraints/手工提示记忆机制不可靠.md`：`draft`、无 verified、arXiv `2606.10507`；`constraints/index.md:136` 标未核实。
- 运行数据：`~/.local/state/dsh-cobweb/{projects.json,bindings.json,activity.jsonl}`；`activity.jsonl` 走查期间 104→128 行（我的检索/打开）；`overlay/` 不存在。
- 独立探针/记录：`docs/plans/eval/runs/network-20261219/mutations.md` §A/B/C（T11/T12）；`docs/plans/eval/runs/judge-20261219/report.md`（T11/T12 判读、H3）；`docs/plans/eval/runs/walkthrough-20261219/lead-walkthrough.md`（lead 脚本走查；我在 W1–W6 现场记录后读过）。

### 界面原文/截图（均 `/tmp/`，临时，不随仓库分发；含会话界面，不公开）
- 首屏/切页：`/tmp/gui-review-a-00-landing.png`、`01-project-first.png`、`02-cases.png`、`03-theory.png`、`17-relations.png`。
- W2 锚点/片段：`04-anchors.png`、`05-anchor-slice.png`；`/tmp/gui-review-a-06-decision-more.png`、`07-decision-options.png`。
- W4/W6：`08-w4-sameq.png`、`09-w6-github.png`、`19-newcase-bottom.png`、`23-w6-rawkey.png`、`25-w4-newcase-nosame.png`。
- W5：`10-w5-theory-adopt.png`、`11-w5-theory-adopt2.png`、`12-w5-theory-adopt3.png`、`13/14-adopt-consult.png`、`24-w5-theory-top.png`。
- W7：`15-w7-search-flip.png`、`16-w7-empty-flip.png`、`22-w7-question-hits.png`、`20-readiness.png`、`21-activity-after-refresh.png`。
- W8：`18-w8-prompt.png`；还原的提示词 `/tmp/w8-prompt.txt`；测试日志 `/tmp/gui-review-a-npm-test.log`。
- 原始数据：`/tmp/gui-review-a-project.json`（`/okf/net/project` 响应）、`/tmp/w4-oldcase.txt`（旧案例详情）、`/tmp/w6-github.txt`、`/tmp/w6-newcase.txt`、`/tmp/w5-theory.txt`。
- CDP 辅助：`/tmp/cdp.mjs`、`/tmp/grant.mjs`、`/tmp/focus.mjs`（只用于本次只读走查）。

---

## 6. 发现的问题/不一致（供下一轮决定，不替实现者辩护；不写“验收失败”）

**确定性 bug / 不一致**
1. W2 锚点片段错位：代码类文本/符号锚点的 `slice.text` 从文件第 1 行起（2000 字符），`from_line/to_line` 却标命中行；`index.js#cobweb:map` 片段不含 map 段；`recall.js#buildRecallText` 片段以注释/imports 为主。证据：`/okf/net/anchor` 响应 + `src/cobweb/anchors.js:268-289`、`src/net/model.js:1584-1628` + `/tmp/gui-review-a-05-anchor-slice.png`。
2. W2 “展开更多”是死的：`client.js:1463` 把 `common.more` 拼进 `.net-muted` 纯文本；无点击/焦点/展开逻辑；点击无反应。
3. W6 `case.detail.noCites` 原始键：`client.js:2995` 引用的键在 zh/en 字典都不存在（只有 `theory.detail.noCites`）；截图 `23-w6-rawkey.png`。
4. W6 短哈希错位：`client.js:1000-1006` 对 `snapshot:sha256:` / `casefile:sha256:` 用 `slice(23,31)`；头部 `snapshot:9a7defa4…` / `casefile:282ebd51…` 与 `snapshot:sha256:6d1f0fc9…` / `casefile:sha256:2c7d0122…` 对不上。
5. W8 复制失败 fallback 无文本：提示“复制失败，请手动选择文本复制”，但提示词只在 JS 字符串，从未渲染；`AgentAsk` 无展示/兜底分支。当前无头环境写剪贴板失败触发了该分支；真实浏览器未验证成功路径。
6. W4 相邻问题/同族里的 case ref 不可点（纯文本）；`panel.view_structure` 的“同问题其他做法”在旧案例只列自身；新案例“没有同问题先例”与旧案例存在 `panel.view_structure` 并存，界面无解释。
7. W4 检索锚点分组错位：`case:c-bafa2871e6#a2`（L33 “侧栏先定视图…”）归到 `panel.audit_validity`，不是 `panel.view_structure`；`panel.view_structure` 无组；锚点无 question_key 归属时回落案例首个推断键（`annotations` 的锚点/证据结构所致）。
8. W6 信任原因不显示：VB6/Maria `未核实` 实为 `human:owner` 早于 `generated.at`（`trust.stale=true`，`W_CASE_VERIFY_STALE`）；`TrustTag` 仅 `title="信任"`，`trust.stale`/case `warnings` 未渲染；新案例 `未核实` 原因为 draft 未确认。标签准确但原因不可见。
9. W3 历史标题：旧决定“+ 3 个工具”无“历史/已被取代”标记，正文 L18 仍写 3；只有新决定 `更多→引用` 标“（历史记录）”；旧决定自身不链到新决定。
10. W8 提示词缺“改选择”规则：未提“不要原地改写旧决定；新建 Decision + 旧决定 deprecated/superseded_by/保留旧记录”；而 T11 探针证明原地改写仅 WARN、可留正文/字段矛盾且 check 不报；面板无“矛盾”检测（只有 `与 basis 对账` 与 check 健康）。
11. W7 live 无“词面/未记录”固定提示：`哪条决定被理论翻转` → 63 条词面命中，无“未记录/不可判定”下一步；当前源码 `search.lexicalNote` 在 23:24 重载后 live 仍未显示（按 lead：live bundle 待重载；不计 bug，记录为 live/源码差异）。

**设计/体验缺口（非 bug 但影响 H4）**
- 两条同名案例（新 `未核实/问题键 0` 在前，旧 `人确认/问题键 3` 在后）；新案例正文不显示（`完整案例记录见 case:c-bafa2871e6` 不可见）；相邻引用不可点。
- `项目 1` vs `案例 13`/`理论 3151` 计数单位混用；`知识网络` 三处；`采纳/查阅` 与页面 tab 同形；22 锚点 vs 18 唯一；查阅/最近活动是载入时快照，刷新才更新（33→69/104→128）。
- 无头环境剪贴板失败，但真实浏览器可能正常；**“复制失败”路径的 fallback 是实缺口**。

**未发现（平衡记录）**
- 未发现编造 `outcome`/`decisive`/`counterfactual`/`翻转`；`refs` 未被当成 `influences`；`未核实` 未被显示为 `人确认`；旧 `refs` 未被写进 `influences`；`cobweb_check` 0 FAIL、npm test 657/657 与我读到的数据一致；本次未改项目/库/overlay；`activity` 只增未清。

> 再次强调：以上是 **AI 单次、非新人、带背景知识** 的只读观察，供下一轮修/砍与真人 H4 走查参考；**不是验收、不是 H4 判定、不是“通过”**。H4 仍需 2–3 名人类独立评审（至少 1 名新人）完成并合并。
