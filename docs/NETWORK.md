# 理论、案例、项目：一张用于决策的网（设计提案 v0.2）

> **曾用名**：本文写于更名前，文中 `dsh-cobweb` 指当时的 `dsh-scribe`（2026-12-19 更名）；更名前被放弃的旧原型已移至 `dsh-cobweb-old-20261219`（未删）。

状态：**提案 v0.2；0.3.0 已部分落地、未全部实现**。日期：2026-12-19（v0.3 落地状态同日更新）。v0.2 经独立评审后修订（见文末"修订记录"）。先在 dsh-cobweb 上试点。

> **当前实现以 [`DETAIL.md`](./DETAIL.md) 与 `docs/plans/` 为准；本文正文保留 v0.2 提案原貌（历史），不随实现逐条改写。**
> 落地状态、与提案的差异、未做项见下方「落地状态（0.3.0）」；正文中与实现冲突处（如“5 个模型工具”）已就地标为历史/已改。

> **2026-12-23 当前状态注记（别把本文/0.3.0 快照当现状）**：Decision 由 agent 自己拥有、可修订/删除/改类型——本文与 0.3.0 快照里的不可变/复盘设计均已撤销；没有项目复盘命令；项目记忆只记 agent 自己的判断与产物，用户消息只作任务上下文、不是项目来源；项目自身 `cobweb/` 当前为 29 概念 / 6 决策 / 6 约束（`checkWeb(project)` 0 WARN）。当前实现、命令、字段与计数以 `DETAIL.md` 与 `CHANGELOG.md` `[Unreleased]` 为准。

这份文档回答两件事：在 agent 协作中，理论、案例、工具、项目架构怎么协同；面板至少要让人看懂什么。

## 落地状态（0.3.0，2026-12-19；历史快照）

**已落地（有代码/测试；细节见 `DETAIL.md`）**：

- **4 个模型工具 + 2 个别名**：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`；`scribe_ask`/`scribe_show` 一版别名；`scribe_list`/`lint`/`case`/`build`/`fill` 退役、6 个验收工具不恢复。
- **只读案例**：`<库>/cases/<id>/` 新式 OKF 案例包 + 旧 12 案例只读 + `<库>/cases/annotations.json` 侧车（推断 + 逐字 quote）；`validateCase` 按 `snapshot` 分叉；旧 12 未改；1 个新式案例 `c-96d41f5cc9`（draft/unverified）；共 13 案例。
- **项目**：`cobweb/basis.json`（`p-uuid`、`git:null`、`derived_from:null`、theory pin、cases pin、`public` 可空）、Decision 字段（`question_key`/`options`/`choice`/`why`/`influences`/`alternatives`/`outcome`/`review`/`decided_at`）、锚点/`implements`、`refs`/`influences` 严格写/宽松查、`if_match`/锁/事务/回滚。
- **查阅与个人层**：用户级 `overlay/<kind>-<id>.json`（`aligns_with`/`related`、笔记、置顶）与 `activity.jsonl`（`find`/`open`/`search`；2 MiB 滚动）；`/cobweb link|note|pin|unpin`；`activity` 不进影响/证据/basis。
- **面板**：`client.js` 原生五页（项目/案例/理论/检索/关系）、三色、项目默认、中英 locale、`--sb-*` 令牌；旧会话 iframe 与旧三栏移除；`/okf/dash` 保留一版（deprecated，客户端不再引用）；关系页为根 ego 派生视图（M2）。
- **`/okf/net`**：7 个只读端点（`state`/`project`/`case`/`theory`/`search`/`graph`/`anchor`，另有根路径服务信息）+ 唯一写入口 `POST /okf/net/overlay`；全部要求 `x-scribe: 1`。
- **命令**：`/cobweb project init|status|list|use`、`/cobweb case list|check`、`/cobweb link|note|pin|unpin`；`/blueprint` 只留 `lint`；`/cobweb` 无 `run`。
- **数据与验证**：annotations 35 question_key（34 个不同键）/40 锚点/6 决定；理论 3 包/3151 节点/0 公开 URL；项目自身 `cobweb/` 迁移（I4b）已完成（22:30 只读核对：27 概念 / 5 决策、`basis.json` theory 1/cases 0、`cobweb_check` project scope 0 WARN、case/all 13 WARN；旧 12 案例未改）。基线/网络 T01–T12 与独立盲评已归档 `docs/plans/eval/runs/`（A=基线、B=网络；判读时匿名）：H1-理论 0/4 未观察到、H1-项目约束差异化 0/4；H2 2/4 边缘（同问题键+新案例、信任层）；H3 成本**未判定**（缺 token/调用/墙钟）、引用 0 缺失/反向改 0；H4 **未判定**（真实 GUI 走查未做）。**「理论翻转/决定性」叙事没有证据支持，面板/文档不应宣传；工具只校形状，不校真假（T12 探针）。**
- **测试**：`npm test` 当前 658/658（2026-12-19 右栏滚动/窄栏修复后；22:30 迁移完成后为 656/656）；网络+面板四组 97/97（新增右栏用例前）。

**与提案的差异**：

| 提案 v0.2 | 实际（0.3.0） |
|---|---|
| 目标 5 个模型工具（含 `cobweb_link`） | **4 个**：`cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`；**`cobweb_link` 第一版不做**（推断/个人边走 `POST /okf/net/overlay` 与 `/cobweb link`、`note`、`pin`、`unpin`；共享推断写成正常 `Procedure`/`Constraint`/`Decision`，不建 `Analysis`/平行目录） |
| 案例 = 只读 OKF 案例包（根 `index.md` + `case.md` + 源文件/链接） | 同方向；但旧 12 不改，补充放 `annotations.json`（`inferred:true` + 逐字 quote，不进声明/证据/basis/tier）；新式 `<lib>/cases/<id>/`（`case.md` + `assets/src/**`）；`/cobweb case freeze`/`add` **已实现**（`src/cobweb/freeze.js`；`--linked` 限制见 DETAIL）；蓝图只读、不进图/检索/basis |
| 项目 ID = 规范化 git origin + 子路径；无 origin 用 UUID | **始终 `p-uuid`**（`git:null`、`derived_from:null`）；无 git/公开链接；`public` 可空；理论 `pack@digest`；案例 `c-10hex`（旧案例由 `legacy:<pack>/<rel>` 推导）；`artifact:` 节点取消（用 `<node>#aN` 锚点）；`pack@commit` 拒绝 |
| `basis` 写进 `cobweb/basis.json` 和根索引 | **只写 `cobweb/basis.json`**（非概念；不写根 `index.md`，避免双写漂移）；自动并入只增/补空/不删/不自动改旧 pin；漂移只 WARN |
| 派生索引（`<库>/.state/graph/` 或 SQLite/FTS5） | **不建持久索引**：图/检索按请求从文件派生，digest/加载用进程内 memo；词面检索复用 `src/search.js` |
| 边/图含 `same_question`/`derived_from`、层聚合、路径、时间线回放 | `same_question` 不存储，只在打开引用/导航边时计算；`derived_from` 不画；关系页是当前根的 ego 派生视图（80 节点/160 边截断），**无全局力导向**；支持路径、边开关、锚点/案例展开、overlay 加删边；`role`/`question_key` 服务端支持、**关系页 UI 未放控件**（检索页有） |
| 多 agent 写入协议（角色权限表 + 锁 + 乐观冲突 + append-only） | 不设角色权限表；改为工具边界 + 项目/状态锁 + `if_match`/`E_CONFLICT` + 事务/回滚 + 字段级日志；`E_LOCKED` 重试。**2026-12-23 起 Decision 改为可由 agent 修订/删除/改类型**（原 append-only 设计已撤） |
| 面板五页、项目默认、三色、原生 React、中英、令牌、移除 iframe | 已落地；库管理折进理论页；`/okf/dash` 路由保留一版（deprecated）；走查未做 |
| 先证明网络有用再决定面板做哪些视图（§8.4）；没过线就砍“影响/更好”展示 | I3 面板先于网络组评测落地；基线答题已跑、**网络组未跑**、H1–H4 未判定；未按止损线砍项，也未宣称有效；关系页按 M2 基础实现 |
| 案例冻结走显式命令 `/cobweb case freeze`/`add` | 已实现（`src/cobweb/freeze.js`）：`freeze` 复制/改写快照到 `<lib>/cases/<id>/`；`add` 只登记 `cases.json`；`new`（从零起草）未做，草稿由作者写；`--linked` 限制见 DETAIL |
| 旧工具迁移：旧名保留一版后删 | 一版别名仅 `scribe_ask`/`scribe_show`；`src/tools/*` 与 `tools/blueprint/*` 未接线脚本、`reportCore`/`runOnce` 等旧实现仍在仓库；`/okf/dash` 保留一版；清理留待下一轮 |
| 不设计验收/报告/签字 | 保持；`check` 只报结构，`ok` = 本 scope 无 FAIL；测试/check 全绿不作内容正确或效果证明 |

**未做 / 未验证**：`cobweb_link`；全局力导向图、`derived_from` 边、时间线回放；公开链接/git 身份（`public` 可空）；网络组 T01–T12；真实 GUI 走查（W1–W8）；H1–H4 判定；旧面清理与已知文案不一致（详见 `DETAIL.md` §12）。项目自身 `cobweb/` 迁移已完成（22:30 核对：27 概念 / 5 决策 / project 0 WARN），后续数据变化以 `cobweb_check` 复测为准。

## 0. 结论

- **理论优先、案例优先、项目优先不是三种架构，而是同一张图的三个入口**；网状结构是底。先看哪一层，取决于现在缺的是"为什么"、"别人怎么做"还是"我们现在是什么"。**项目是默认入口和必需上下文**；案例/理论是参考层，可以从项目进入，也可以单独探索。
- **理论 = OKF 包**（只读、共享、不复制）；**案例 = 冻结的项目或外部复盘**（只读的 OKF 案例包：根 `index.md` + `case.md` + 源文件/链接）；**项目 = 活的工作区 + `cobweb/`**（可写）。
- **节点只给有决策意义、可复用、被引用的东西**；其余是锚点（`path#symbol`、`path#Lx-Ly`、标题）。所有方法/函数/提示词/规范都要"可寻址、可被边连接"，但不都默认成为独立文档。
- **边不是神秘的"力"**：分声明边、推断边、个人边；每条带证据、作者、时间、作用域。**声明边随项目/案例共享；推断边和个人边默认进用户级 overlay**；推断边要共享，必须提升为项目里的分析文件并提交。
- **蓝图退出主路径**：保留案例里的具体决策、失败、代价和数字；跨案例抽象不再作为知识层。
- **OKF 存文档，索引存位置，图存关系，决策记录存理由**。四件事分开，才不会被 OKF 卡住；也不为案例另造一套和 OKF 平行的格式。
- **防白板重构不能靠"相同理论 → 相同决策"**；靠 fork 随项目带走的 `cobweb/`、`project_id`、`basis`（内容摘要）和决策记录。目标是让 fork 带着理由，不是禁止 fork。
- **先证明网络对 agent 有用，再做面板**：固定任务、基线对照、数据就绪度；没证据就不做"影响/更好"这一类展示。

## 1. 四种假设：各自解决什么、在哪里失效

| 假设 | 它实际是 | 强项 | 失效点 | 在本设计中的位置 |
|---|---|---|---|---|
| 理论优先 | OKF 把论文/材料压成可影响决策的条目，合适时召回 | 可复用、能跨项目；有时确实能翻转决策 | 论文摘要不等于决策依据；抽掉条件后只剩口号；强制召回会挤占上下文；蓝图把"抽象能力不足"放大成正式流程 | 理论是约束、反例、选项来源；OKF 保留，不改成模板 |
| 案例优先 | 从已完成的项目/复盘里找先例，再对齐理论 | 具体、有代价和失败、有真实选择；能回答"还有什么做法" | 把案例再总结成 blueprint/OKF 就退回理论优先；整篇案例塞不进上下文；关键词命中多个案例不等于相关 | 案例保留原文 + 锚点；理论对齐是带证据的推断边，不是重写案例 |
| 项目优先 | `<项目根>/cobweb/` 记项目自述和决定 | 当前约束清楚；fork 能带走理由；agent 不用从零理解项目 | "同理论 → 同决策"不成立；每项目复制一套大库浪费；靠 cwd 猜项目会错；单个 web 越写越大 | 项目 web + `basis` 固定理论摘要 + 决策记录；理论/案例只引用，不复制 |
| 网状结构 | 理论、案例、项目中的节点 + 边 | 能跨层找依据、看影响链、比较选择 | 万物皆节点会变成毛球；推断边被当成事实；个人联想和公共证据混在一起 | 图是**派生层**：声明边 + 推断边 + 个人边分开；节点与锚点分开 |

一句话：理论回答"为什么/不能怎样"，案例回答"别人怎么做/代价"，项目回答"我们现在承诺了什么"，工具负责"找到、打开、记下、校验"，网络把这些关系摆出来。四者不是谁优先，而是不同问题走不同入口。

## 2. 三层 + 用户 overlay，三种时间

| 层 | 载体 | 写权限 | 时间形态 | 共享方式 |
|---|---|---|---|---|
| 理论 | `<库>/packs/`，OKF v0.3 | 只读（由入库/人确认更新） | 版本化：`pack@digest`（内容摘要） | 共享；项目只写链接和 refs，不复制内容；有公开 URL 时写进 `basis` |
| 案例 | OKF 案例包：根 `index.md` + `case.md` + `src/`/链接 | 只读（冻结后插件不改） | 快照：`snapshot`（来源、commit/日期、摘要） | 可注册在任意目录；可公开链接；旧库 `packs/*/cases` 也是同一 `Case` 类型 |
| 项目 | 项目根 + `cobweb/` + 代码 | 可写（agent/人） | 工作区 + `project@commit` | 跟 git 走；fork 自然带走 |
| 用户 overlay | 用户级目录，不随库/项目走 | 可写（本地） | 真正动态 | 默认不共享；按 `project/case/theory` ID 分片；可导出为"建议" |

"动态"不是另一种存储，而是静态快照的时间序列：项目在某个 commit 是静态的，演化是 diff；案例是冻住的快照；理论有内容摘要。决策记录带 `at` 和 `commit`，边带 `at` 或来源版本，就能回答"何时"。

**overlay 的边界**：`inferred` 边和 `personal` 边默认都放用户级 overlay（如 `$XDG_STATE_HOME/dsh-cobweb/overlay/`，按 ID 分片；不放在某个库 `.state` 里，因为案例可以注册在库外，也可能同时用多个库）。推断边如果要成为团队共享分析，由 leader 提升成项目里的一条分析概念（如 `cobweb/analyses/…`，标 `inferred`、带证据）并提交；案例只读，不在案例里写。工具默认只返回声明边；推断/个人边要显式打开。

## 3. 节点、锚点、边

### 3.1 节点、锚点与 ID

顶层按**来源**分三类，颜色和图标固定：理论（蓝）、案例（绿）、项目（橙）。节点再分：

- `theory`：OKF 概念（文档级）。
- `case`：案例本身；`concept`：案例里的决策/方法/失败条目；`artifact`：案例中的方法、函数、算法、工具、提示词、格式、规范、代码片段。
- `project`：项目本身；`concept`：`cobweb/` 的七类概念；`decision`：项目决策；`artifact`：项目中的方法、函数、算法、工具、提示词、格式、规范、代码片段。

**锚点**是源里的位置：`path#symbol`、`path#Lx-Ly`、`path#heading`、URL#fragment。锚点不是独立文档，但可以出现在边的一端（`nodeId#anchor`）。被反复引用、需要单独叙述时，才"提升"为 artifact 节点。

这条区分是必要的：一个方法、一个函数、一段提示词都应当**能被定位、被引用、被连边**；但全部落成独立文件、全部默认画上图，会得到一张没人维护得动的毛球。锚点保证不丢，提升保证可读。

**ID 规则（确定性、可跨 clone/zip）**：

```text
project:<project_id>                 # 规范化 git origin + 仓内子路径；无 origin 的非 git 项目用 UUID
case:<case_id>                       # 快照摘要（case.md + 锚定文件哈希）或规范化 source@commit
theory:<pack>@<digest>/<relpath>     # digest = 包文件集内容摘要
decision:<project|case>:<id>         # 项目决策 id 用时间序；案例决策 id 在 case.md 里
artifact:<scope>:<id>                # 由锚点提升；id 稳定、可读
```

- `project_id` 写进 `cobweb/basis.json` 和根索引；同一仓库的两个 clone、zip 解压后得到同一个 ID。无 git 的项目初始化时生成 UUID 写进 basis，之后随项目走。
- `case_id` 写在案例根 `index.md` 和 `case.md`；冻结时计算并保存。只有 URL 没有复制锚定文件/哈希的案例，标 `snapshot.verifiability: linked`，不算可验证快照。
- `theory` 的 digest 是本项目新增的工程约定（库目前没有 git、也没有版本字段）；`pack@digest` 让 `basis` 和边能说清"哪一版"。旧版本能否回看取决于库是否保留快照；不能回看时，决策记录里保留引用原句/结论，别只留路径。
- **注册表只做本地缓存**：ID → 根路径、来源、最近使用；不把绝对路径写进 ID。

### 3.2 三种边

| 类型 | 存在哪 | 例子 | 规则 |
|---|---|---|---|
| 声明边 | 源文件：frontmatter、`refs`、`## 相关`、决策记录、`case.md`、`basis` | `decision informed_by theory`、`artifact implements case artifact`、`case derived_from project@commit` | 随项目/案例提交；由写文件的 agent/人负责；`cobweb_write` 统一写 |
| 推断边 | 用户级 overlay（`inferred`）；共享时提升为项目分析概念 | "这个案例的做法与这条理论一致"、"两个决定在问同一个问题" | 必须带证据（引用/锚点）和 `inferred` 标记；默认不随项目提交 |
| 个人边 | 用户级 overlay（`personal`） | "这条让我想到那个"、阅读频次、权重 | 只影响导航；默认不共享；不进入决策证据 |

每条边至少记：`from`、`to`、`kind`、`scope`、`evidence`、`by`、`at`；影响类边再加 `role` 和 `effect`。建议的边类型（保持少）：

- `cites`：概念/决定引用理论；作者明示或项目决定记录。
- `informed`：决定 ← 理论/案例；带 `role: decisive | constraint | option | framing | post_hoc`、`effect`、`evidence`；**`decisive` 必须同时有 `counterfactual` 和 `evidence`**，否则只能记 `constraint`/`option`/`framing`。
- `implements`：项目 artifact/决定 ← 案例 artifact/方法。
- `derived_from`：案例 ← 项目快照 / 外部来源 / 论文；项目 ← 理论包（由 `basis` 投影）。**论文来源走 `derived_from`，不算"理论影响决策"**。
- `challenges` / `supersedes`：理论/决定之间冲突或替代。
- `related` / `same_question`：推断或个人；不是事实断言。`same_question` 只在 `question_key` 相同或人工确认时使用。

### 3.3 影响、备选、"更好"

- **被查阅 ≠ 有影响**。工具调用日志能证明"读过"；"影响了决定"只能由决策记录声明，并注明证据。面板分开显示"查阅"和"采纳"。
- **影响分级**用粗粒度：`decisive`（没有它选择会不同，必须附反事实）、`constraint`（排除/强制了某个选项）、`option`（提供了一个选项）、`framing`（改变了看问题的方式）、`post_hoc`（事后引用，不声称因果）。不搞百分比、不搞伪精确分数。
- **"更好"不是全局属性**。只有同一 `question_key` 的决策才并排；不同 `family`/不同问题只展示为"相邻决策"，不排名。面板只做"其他做法 / 在什么条件下更好 / 证据是什么"：来自决策的 `alternatives`、同族案例的 `same_question`/`question_key` 比较，以及 `failures`、`envelope`、`checks`。没有条件就只说"另一个做法"，不说"更好"。
- **"更好"最终要靠结果，不靠选项表**。项目决策在事后补 `outcome`（实际发生了什么、量到了什么）和 `review`（回看：原判断对不对、在什么条件下另一个选项会更好）；没有结果的决策最多说"备选"，不说"更优"。案例的 `checks`/`failures`/`envelope` 就是它的结果。复盘是记录，不是验收；写进 `cobweb` 或 `log`，不设门。
- **数据可能没有**。现有案例的 `decisions` 只有 `question/choice/why`，没有 `options`/`alternatives`/反事实/理论；现有项目决策大多也没有 `outcome`。面板要显示"未记录"，不自动补推断；先统计"数据就绪度"（多少决策有 options/why/anchors/alternatives/counterfactual），再决定哪些视图值得做。
- 已发布案例的理论影响基本只能是 `post_hoc`：作者往往没写依据，我们只能从文本/代码/决定里推断，标 `inferred`。自己项目的决定要在**决定当时**记，否则事后同样只能推断。

## 4. 案例：冻结的项目，不再造蓝图

### 4.1 案例 = 只读的 OKF 案例包

案例不另造第二套格式；它是**一个 OKF 包**：

```text
<案例目录>/
├── index.md      # 根索引，冻结时生成（OKF 根元数据 + case_id + 子项）
├── case.md       # 唯一的解读入口，type: Case
├── src/ ...      # 原始文件（只读）；或放链接/哈希
└── assets/ ...
```

- 复用现有 `loadBundle` / `lintDir` / 搜索；`Case` 是同一个节点类型；案例文件夹和现有 `packs/*/cases/*.md` 走同一个适配器。**理论节点集排除 `Case` 和 `Blueprint`**，避免同一案例在"理论"里重复出现；`Blueprint` 只读保留，不进图。
- `case.md` 沿用库里已有 Case 的字段（这些字段在现有案例上已经好用）：`type: Case`、`title`、`description`、`source`、`family`、`scale`、`envelope`、`parts`、`failures`、`checks`、`decisions`；再补：
  - `snapshot`：来源、commit/日期、摘要、抓取时间、`verifiability`（copied / linked）；
  - `anchors`：`id → path#symbol/Lx-Ly/标题/URL`，每条带 `kind`（method/function/algorithm/tool/prompt/schema/spec/snippet）和一句说明；
  - `decisions[]`：每条加 `id`、`question_key`、`options`、`why`、可选 `alternatives`（`{option, rejected_because, when_better, evidence}`）、`outcome`/`review`；`theory` 只放**作者明示**的引用；推断的放 overlay，不写进只读案例；
  - `theory`：作者明示的理论引用；论文来源写 `sources`/`derived_from`，不算影响。
- **特殊索引文件就是 `case.md`**。插件不自动"理解"一个任意文件夹；它读取、校验、索引这份解读；根 `index.md` 是冻结时生成的 OKF 入口。原始文件不动；案例冻结后只读。项目可以冻结成案例：取 commit、写 `case.md`、复制锚定文件（或记录哈希/commit），从此只读——**项目和案例同构，案例是冻住的项目**。
- 冻结动作：先用命令 `/cobweb case freeze <项目> --id <id>`（第一期手动，不自动摘要）；批量导入/第三方案例放后续。只有链接、没有复制锚定文件或哈希的案例，标 `linked`，面板/工具要提示它不可验证。

### 4.2 蓝图的位置：降级

现有蓝图把多个案例抽成"槽 + 值 + 失败 + 实现件 + 不变量/验收"，看起来整齐，但把**条件和问题本身**抽掉了。库里三个 `legacy-modernization` 案例正好说明：它们不是同一个问题，不能直接排优；能对照的是条件、代价和失败。注意信任层：按 `tierOf`（`verified.at >= generated.at`），GitHub 与 Java 案例为人确认；VB6 与 Maria 的 `verified` 早于 `generated`，当前显示未核实（0.3.0 实测：10 人确认 / 2 旧案例未核实 + 1 新案例 draft 未核实）。

| 案例 | question_key（示例） | 决策问题 | 选择 | 条件/代价 |
|---|---|---|---|---|
| GitHub Copilot 运行时重写 Rust | `migration.strategy`、`migration.unit` | 大爆炸重写还是原地逐组件替换？每个 PR 取组件还是行为切片？ | 原地逐组件、thin shim + 原子替换；按行为波次推进 | main 始终可发布、每个 PR 可回退；14.5 周、128 个 PR、135 次发布、约 12 万美元 |
| VB6 ERP 迁移 | `migration.generation` | 单次生成还是迭代生成？ | 单次生成 | 论文只验证单次生成，迭代收益未测；高复杂度等价率 0.47、总等价率 0.70；59 分 45 秒、50.29 美元 |
| 考古学家副驾驶（Java 大泥球） | `migration.baseline` | 先重构还是先建立基线？ | 先时间胶囊、可验证基线 | 遗留测试吞异常（假绿）、构建工具链两堵墙；50 条告警清零、100×10 并发压测 |

- 这三组问题不同（`strategy` / `generation` / `baseline`）；**不要从"骨架"里合成一个最佳做法**。`family` 是领域分组，不是"同问题"；同问题要用 `question_key` 对齐。没有同问题先例时，面板显示"没有同问题的先例"，只展示相邻决策，不伪造比较。
- 蓝图退出主路径，最多是按需的一次性比较产物。案例层保留 `family`、决策问题、`why`、`failures`、`envelope`、`checks`，就足以做"同问题/相邻问题"的比较。
- 案例优先的典型动作：项目遇到"迁移怎么切"→ 查 `question_key=migration.strategy` / `family=legacy-modernization` → 读 `decisions` + `failures` 锚点 → 对照本项目约束（发布节奏、测试、耦合、预算）→ 写自己的 `decision`（选项、选择、理由、引用）→ 项目方法 `implements` 到案例方法。全程不读整篇案例，也不生成 blueprint。

## 5. 项目：`cobweb/` + `basis` + 决策记录

- 保留七类概念、`index.md`/`log.md` 由工具维护、OKF 的 `generated`/`sources`/`verified`/`status` 规则。`cobweb/` 是项目自述，不是论文仓库。
- **`basis`（建议新增保留文件 `cobweb/basis.json`，不是概念，不扩七类）**：记录 `project_id`、理论包 `{pack, digest, origin?, url?}`、案例 `{case_id, snapshot}`。每个项目至少记录一个理论包；对外公开/分享的项目至少有一个理论包的公开 URL；本地私有库可只有 digest/origin，面板标"依据未公开"。同时在 `overview.md` 正文放可见链接。不复制理论正文；`refs` 仍指向概念路径或 URL；借来的结论写进正文，让没有该库的读者也读得懂。`cobweb_check` 对失效链接/摘要不一致只报 warning，不阻断。这样不破坏现有七类枚举、`cobweb_write` 字段和"所有非资产 `.md` 都是概念"的规则。
- **决策记录**：`decisions/` 是网络的核心。建议在现有 `选项/决定/为什么/refs` 上增加结构化字段（或稳定表格，便于索引和面板解析）：`id`、`question_key`、`question`、`options`、`choice`、`why`、`influences`（node + role + effect + counterfactual? + evidence）、`alternatives`、`at`/commit、`status`；事后补 `outcome`（实际结果、数字）与 `review`（回看判断、什么条件下另一选项更好）。现有四条决策已经接近这个形态，先补 `question_key`、锚点和 `influences`，不重写全部。
- **多条决策与被替代**：每条决策尽量一个独立文件（append-only），ID 用时间序（如 `20261219T201900-...`）避免重名；过时用 `superseded_by`，不覆盖历史。合并/回滚靠 git。
- **方法与锚点**：概念增加可选 `anchors`（`path#symbol`/`path#Lx-Ly` + kind + 一句说明）。项目里有什么方法，从锚点和 `Element`/`Procedure`/`Interface` 汇总，不必一个函数一个文件。
- **项目身份**：ID 规则见 §3.1；注册表记录 id、根路径、origin、commit、最近使用；会话显式绑定项目，不靠 cwd 往上猜（workspace 可以装多个项目）。`cobweb/` 跟仓库走。
- **fork 与白板**：同理论不保证同决定；理论欠定，约束、案例、agent 判断都会让选择不同。能保证的是：fork 带走 `cobweb/`，里面的 `project_id`、`basis` 和决策记录让新 agent 看到"为什么是现在这样"。改架构前先读相关决定，是 skill 规则，不是验收门。看到的忽略，也是可见的选择。

### 5.1 多 agent 写入协议（初版）

| 角色 | 可以写 | 不可以写 |
|---|---|---|
| leader / 项目 owner | `basis`、`overview`、`architecture`、地图相关概念；汇总/提升分析 | 替实现 agent 编造决定 |
| 实现 agent | 自己负责的概念、决策文件、锚点；声明边 | 别人的决定、`basis`、案例/理论 |
| reviewer | 用户 overlay 或项目里的分析建议（标 `inferred`，带证据） | 直接改实现决定（可提建议，由实现/leader 采纳） |
| 案例维护者 | 冻结案例、写 `case.md`（冻结前） | 冻结后改案例；改理论包 |
| 理论维护者 | 入库、人确认、发布理论包 | 以个人推断冒充理论确认 |

- 决定 append-only；`basis`/地图只由 leader 写；实现 agent 写自己的概念/决定；reviewer 只写 overlay/建议；共享推断由 leader 提升为项目分析概念。把这些写进 `cobweb` skill 和 `cobweb_check` 的提示里，不只靠 git。
- 并发：同一项目用写锁（如 `cobweb/.lock` / 原子 `mkdir` 锁）包住"写概念 + 重建索引 + 追加日志"；决策文件创建用独占创建；索引/日志可重建，日志在锁内追加。写工具做乐观版本检查（先读回 `generated.at`/内容摘要，变了就报冲突）；输出冲突清单，不静默丢日志。没有锁时宁可报错，不假装成功。
- 共享写最终靠 git 收敛；冲突时以决策文件为最小冲突单元；概念冲突人工/leader 合并。个人 overlay 不提交。

## 6. 理论：保留 OKF，补的是连接而不是格式

- OKF v0.3、packs、入库、人确认、lint、检索全部保留。理论节点今天已经够用；**不要为了网络再造一套理论格式**。
- **版本用内容摘要**：库目前没有 git、包也没有版本字段；`pack@digest`（文件集哈希）由插件计算，`basis` 记录；`LIBRARY.md`/包索引可加摘要列。公开 URL 由发布时填（GitHub/静态站点/release），不是本地库的必需项；**项目至少有一个公开知识库链接**是对外分享时的要求，本地私有库可只有 digest/origin。
- 理论要能"翻转决策"，靠的是被当成**约束、反例、选项**用，而不是被复述。现有 `Fact/Constraint/Decision/Procedure` 类型足够承载；适用条件写进决策的 `when/context` 和 `influence.effect`，不一定要给 OKF 加字段。如果以后发现缺"适用条件/失效条件"，再考虑加 `applies_when`/`fails_when`，先别加。
- 换机器没有该库时，`refs` 变 warning，正文仍可读；`basis` 的 digest/URL 让你知道缺的是哪一版。
- **"理论何时影响案例"**：自己项目在决策时记 `at`/commit；已发布案例只能事后对齐并标 `inferred`。**"多大程度"**：`role` + 证据 + 反事实；没有反事实就不要说"翻转"。**"查阅"**看日志（工具调用），**"采纳"**看决策记录；两者分开。

## 7. 一个决策环（协同的最小闭环）

1. **读项目**：`cobweb:map`（约 200 token）+ `basis` + 相关决策。
2. **判断缺什么**：缺"为什么"→ 理论优先；缺"别人怎么做/代价"→ 案例优先；缺"我们现在承诺了什么"→ 项目优先；冲突/取舍 → 网络。
3. **查**：`find` 返回候选节点/锚点卡片（标题、类型、一句描述、`path#anchor`、匹配原因、可信状态）；不返回整篇案例。
4. **开**：`show` 打开锚点/片段（案例只读取相关段；代码取行范围；理论取概念或段落）+ 出处 + 相关边。
5. **选**：对照项目约束，写决定：问题、选项、选择、为什么、理论/案例、影响角色、反事实、证据；把未选方案也写下。
6. **连**：项目 artifact → 案例方法/理论；声明边写进项目文件；推断边/个人边写 overlay；更新项目 web；`check` 只报结构/锚点问题。
7. **回看**：有了结果补 `outcome`/`review`；必要时 `superseded_by` 新决定；把可复用的项目冻结成案例。
8. **下一次/下一个 agent**：读地图和决定；需要时沿边找到理论/案例。案例影响理论的事后对齐，进 overlay，标 `post_hoc/inferred`。

工具不是第四种知识，但工具的返回形态决定 agent 会不会用：**工具只"指路 + 切片"，不替 agent 总结**。工具一旦把案例/理论重新摘要一遍，就制造了第二套理论层。

## 8. 实现

### 8.1 存储与索引

- **真相源**：理论包 `.md`；案例 OKF 包（`index.md` + `case.md` + 源文件/链接）；项目 + `cobweb/` + 代码 + git；用户 overlay。
- **一个加载器**：理论、案例、项目都走现有 OKF 解析/检索；案例适配器读 `case.md` 与 `src/` 锚点；理论节点排除 `Case`/`Blueprint`；`Blueprint` 只读不图。不新建第二套解析。
- **派生索引**（可重建、不提交）：`<库>/.state/graph/` 或用户级目录放 SQLite/FTS5（或先用 JSON，接口不变）；节点、边、锚点、别名、来源版本、使用记录。启动/变更时按 hash/mtime 增量更新。overlay 独立于库。
- **锚点解析**：Markdown 用标题/行；代码用 `path#Lx-Ly` 起步，能上 tree-sitter/ctags 再解析符号；外部用 URL#fragment。代码会变，失效只 warn；`check` 不阻断。不要为了"万物皆节点"去索引整个仓库：只索引被 `case.md` / `cobweb` 引用或提升的片段；其余按需 `rg`/读文件。
- **检索**：FTS + 可选语义；返回卡片和锚点，限制 top；单关键词命中过多时要求加 scope/kind/family，或返回按来源聚合，不把十个案例塞给 agent。**不整篇召回案例**。
- **不做自动实体对齐/自动合并**：跨项目"同一方法"靠 `kind`/标签 + agent/人显式连边，工具校验锚点。自动匹配错会把决策带偏；边是导航，不是事实。

### 8.2 工具（目标：5 个模型工具 + 命令；给迁移表）

> **历史/已改（0.3.0）**：下面是 v0.2 提案的 5 工具目标与迁移表，保留原貌。实际落地为 **4 个模型工具**（`cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`）+ 别名 `scribe_ask`/`scribe_show`；**`cobweb_link` 不做**；`scribe_list`/`lint`/`case`/`build`/`fill` 已退役；`scribe_ask`/`scribe_show` 只保留一版。差异表见顶部「落地状态（0.3.0）」。

| 现状 | 新 | 处理 |
|---|---|---|
| `cobweb_find`（project/library/both） | `cobweb_find`（project/case/theory/all） | 保留；旧 `library`/`both` 在一个版本内做别名映射；返回节点/锚点卡片；记录查阅日志 |
| `cobweb_write` | `cobweb_write` | 保留；写项目概念/决策/锚点/`influences`/声明边（`refs`、`## 相关`）；不能写案例/理论；并发锁 + 乐观冲突 |
| `cobweb_check` | `cobweb_check` | 保留；加锚点、`basis`、索引、失效边、数据就绪度提示；只报问题，不判内容，不产出验收 |
| — | `cobweb_show` | 新增；按节点/锚点打开片段；返回出处、可信状态、相关边；案例/理论只读 |
| — | `cobweb_link` | 新增；只写 overlay（`inferred`/`personal`）的边；证据必填；共享推断由 leader 提升为项目分析概念，不用它直接改项目声明边。**（0.3.0：不做；改由面板/`/cobweb link` 写 overlay）** |
| `scribe_ask` | 折叠进 `cobweb_find` | 先保留别名一版；`library`/`both` 语义不变 |
| `scribe_list` / `scribe_show` | 折叠进 `cobweb_find` / `cobweb_show` | 先保留别名一版；库的包/条目浏览由 find/show 返回 |
| `scribe_lint` | 命令 `/cobweb lint` + `cobweb_check` | 不再作为模型工具；库体检是命令/后台能力 |
| `scribe_case` | 命令 `/cobweb case freeze` / `add` | 不再作为模型工具；案例冻结是显式命令（第一期手动）。**（0.3.0：`list`/`check`/`freeze`/`add` 已实现；`new` 未做）** |
| `scribe_build` / `scribe_fill` | 退役 | `/blueprint build`/`fill` 同步下线；3 份 blueprint 只读保留，不进图节点 |
| `scribe_verify` | 命令 `/cobweb verify` | 人确认是命令，不是模型自证工具；保留 |
| 已退役的 6 个验收工具 | 不恢复 | 不设计验收 |

- ~~目标 5 个模型工具：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_link` / `cobweb_check`~~ **（历史；0.3.0 已改为 4 个：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`，`cobweb_link` 不做）**；库的 ingest/lint/verify 留在命令与后台。迁移不是一天完成：旧名保留一版（`scribe_ask`/`scribe_show`），客户端/skill/测试同步更新，再删。
- 声明边统一由 `cobweb_write` 负责；`cobweb_link` 只处理 overlay。这样不会出现两个工具抢同一件事。**（0.3.0：`cobweb_link` 不做；overlay 由面板 `POST /okf/net/overlay` 与 `/cobweb link|note|pin|unpin` 写。）**

### 8.3 面板

> **历史提案（0.3.0 实际落地见顶部「落地状态」与 `DETAIL.md` §7）**：五页/三色/项目默认/原生/中英/令牌/移除 iframe 已落地；库管理折进理论页；`/okf/dash` 保留一版（deprecated）；关系页为 M2 根 ego 派生视图；真实走查未做。

**项目是默认入口和必需上下文**；案例/理论是参考层。顶层仍有三个清晰颜色/图标/名称和固定图例，让新用户一眼分清：**项目（我们现在是什么，可写）/ 案例（别人怎么做，只读）/ 理论（为什么，只读）**；另有检索、图谱。首屏：

- 没有绑定项目：显示"绑定/新建项目"的三入口卡片 + 一句解释（项目是当前上下文，案例/理论是参考）；不先给一个百科首页。
- 已绑定项目：直接进项目页；顶部项目切换器 + 三色面包屑；从项目的 `basis`/决策边进入案例/理论；独立的案例/理论/探索页只作次级入口。这样既满足"分类让人看懂"，也不违背"先有 project，再找案例和知识包"。

**项目页**：头（名称、根、来源、commit、`basis`/公开库链接、参考案例数、健康/过期、最后更新、「让 agent 评估并更新」发起会话）；**方法与节点**（Element/Interface/Procedure 汇总的 artifact + 锚点，可跳源码）；**决策时间线**（问题、选项、选择、为什么；影响的角色；被放弃的方案；其结果/复盘，没有结果就标"未回看"）；**依据**（被引用的案例/理论 + 是否实际用于决定 + 被查阅/被采纳分开）；**地图**（七类覆盖、关系图、`cobweb:map` 原文与 token 数）；**活动**（注入/查询/打开/写入/确认；失效锚点、stale paths；只提示）；**数据就绪度**（有多少决策有 options/anchors/alternatives/outcome；缺的标"未记录"）。

**案例页**：头（来源、日期、snapshot、family、可信状态、只读）；**问题与决定**（`question_key`、问题/选项/选择/为什么/备选）；**失败**（症状/原因/发现/代价）；**代价与规模**（envelope、scale）；**带数字的验证**（checks）；**方法与产物**（artifact + 锚点，可跳源）；**理论对齐**（作者明示 vs 事后推断，role + 证据）；**被哪些项目引用/复用**；**同问题/相邻问题的其他做法**（同 `question_key` 才并排；不同 key 只列条件，不排名）。

**理论页**：概念正文、出处、可信/状态、`pack@digest`；被哪些案例（明示/推断）和项目/决策引用；影响角色与时间线；"在哪些决定里被当作约束/反例/选项"；相关概念；可跳转图谱。

**检索**：统一搜索，facets（项目/案例/理论、kind、family、question_key、可信、时间）；结果卡片显示锚点与匹配原因；点开片段。**图谱**：节点按来源着色；默认只显示声明边（证据），推断边/个人边开关；按层聚合、展开到锚点；边点开看证据、作者、时间；支持"两点路径"（如 theory → decision → project artifact）；图是发现和导航，每个节点都能回到源文件。时间线按 commit/at 回放是加分项，不是第一版必需。

**实现与迁移约束**：DSH 原生 React slot 组件，宿主主题 token、locale（中/英）；**不用 iframe 仪表盘**（现 `/okf/dash` 的 iframe 是旧债）。先做项目页 + 检索（列表/决策视图），再做图。数据走本插件 JSON 接口或 DSH projection；面板只读，写通过 agent/工具；案例/理论只读；"让 agent 更新"是发起会话/提示，不由面板自动调模型总结。现有 `client.js` 的"概览/检索/源"与硬编码中文逐步迁到项目页/检索 + locale 键；`/okf/dash` 保留一版兼容后退役；旧库路由保持可用。

### 8.4 落地顺序（先证明，再做面板）

0. **假设**：理论能翻转决策；案例能提供更好的选项；网络能减少找依据/走弯路。现在都不是已验证事实，是待测假设。
1. **Schema + 数据就绪度 + 试点**：定 `case.md`/案例包、`basis.json`、决策字段、锚点、ID；在 dsh-cobweb 的 25 条概念和 4 条决策、库里 3 个 legacy 案例上试填（信任状态按 `tierOf`）。先量：多少决策有 `options`/`why`/`anchors`/`alternatives`/`counterfactual`/`outcome`；现有决策多数 `influences` 可能只能标 `framing`/`post_hoc`——如实记录。门槛是"结构可用 + 数据就绪度可解释"，不是"能手工拼一条"。
2. **最小 `find`/`show` + 固定任务评测（先于 UI）**：对 dsh-cobweb 和 3 个案例准备 8–12 个问题/决策任务，做两组：基线（只读文件/OKF）vs 网络（find/show/锚点/边）。量：答对/决策正确、命中锚点、错误引用、token、时间、工具调用；事先定通过/失败线。**没过线就砍掉"影响/更好"面板**，别用 UI 掩盖没有效果。**（0.3.0 实际：任务集 T01–T12 与模板已建立；基线答题已跑、网络组未跑；面板先于网络组落地，未按此顺序判读。）**
3. **工具与索引**：统一加载器、案例适配器、`find/show/write/link/check`、overlay、锁/冲突、skill 更新；蓝图退出主路径；旧工具别名与迁移表。**（0.3.0 实际：`find/show/write/check` 4 个；`link` 不做；不建持久索引；`scribe_*` 退役、`cobweb` 旧别名一版见顶部差异表。）**
4. **面板**：项目优先的项目页/案例页/理论页/检索/图谱；地图预览、影响、备选、结果回看；原生 React；替换 iframe。**（0.3.0 实际：五页原生已落地；项目页含决策/方法锚点/依据/就绪度/健康/活动，“地图预览”未单独做、图由关系页承担；走查未做。）**
5. **规模与效果**：代码符号锚点、可选语义、使用统计、固定任务复测、案例冻结/导入、公共理论库链接、overlay 导出。

顺序理由：先定数据模型和真实决策链，再测有没有用，再做 UI；否则面板会被迫围绕错的 schema 和虚构的"影响"长。

## 9. 不做什么、风险

**不做**：不把每个函数/文件都做成独立文档；不自动理解任意案例文件夹；不自动摘要案例；不自动判定"更好"；不强制引用理论；不做验收/报告/签字；不把推断边当事实；不整篇召回案例；不造一个全局共享的个人图谱；不替代 git；不为案例另造一套与 OKF 平行的格式；不为 `basis` 扩七类或破坏现有概念校验。

**风险**：图变毛球（用锚点/按需展开/默认只显示声明边）；锚点过期（warn + 重解析）；ID/注册表漂移（确定性 ID + 本地映射）；案例版权/隐私（只存链接或标注许可）；维护成本（只提升值得的节点）；推断被误读（scope/evidence 必填，面板区分）；"影响"自证偏差（role + 反事实 + 查阅日志分开）；人的负担（先只要求决策时写；不要求每次提交写报告）；数据缺失被 UI 掩盖（显示"未记录" + 数据就绪度）；并发写丢日志（锁 + 乐观冲突 + 可重建索引）。

**待定**（给默认值，不阻塞试点）：

- 案例库放哪：新 `<库>/cases/` 或注册的任意目录；现有 `packs/*/cases/*.md` 不改，按 `type: Case` 读；案例包根 `index.md` 由冻结工具生成。
- `basis`：`cobweb/basis.json`（保留文件、非概念）；`overview` 里放人可见的公开链接。
- overlay：用户级目录（`$XDG_STATE_HOME/dsh-cobweb/overlay/`），按 ID 分片；不随项目/库提交。
- 代码符号索引：第二版；第一版用行锚点。
- 案例冻结：命令，第一期手动；不自动摘要、不自动入库。

## 查库记录

翻过 `~/okf-lib/packs/`，读过并用于本提案的条目：

- `agent-workflow/procedures/记忆长期协作.md`、`持久经验库.md`、`推理阶段经验检索.md`（论文先验）：记忆/经验复用支持长期协作和按需检索；不决定格式与协议。
- `agent-workflow/constraints/可审计决策记录要求.md`（论文先验）：记录"What + Why"，支持决策记录字段和 `influences`；它不证明"记录就有效"。
- `agent-workflow/procedures/反事实评估未选行动.md`（论文先验）：未选行动缺少结果，支持"没有反事实就不声称翻转/更好"的保守标注。
- `agent-workflow/procedures/失败模式知识.md`（论文先验）：失败有可分类的模式，支持把案例的 `failures` 作为一等条目。
- `agent-engineering/procedures/两阶段图索引.md`、`图结构进入索引与检索.md`（论文先验）：图可以进入索引/检索；只作方向旁证，不证明本设计的节点/边划分。
- `agent-workflow/facts/纯文本解释的可视化上下文缺失.md`、`decisions/设计空间可视化引导.md`（论文先验）：决策/执行上下文需要可视化，支持面板的决策链和图；不决定具体布局。
- `agent-engineering/facts/记忆评估两途径.md`（论文先验）：直接评估与任务评估，支持第 8.4 的使用统计 + 固定任务评测。
- `agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md`、`案例-VB6-ERP-迁移.md`、`案例-考古学家副驾驶-Java遗留系统修复.md`：用作"同族不同问题/条件"的实例；数字来自原文，不是本插件实测。按 `tierOf`：GitHub 与 Java 为人确认；VB6 与 Maria 的 `verified` 早于 `generated`，当前显示未核实。**旧文件没有 `options`/`alternatives`/`counterfactual`/`influences` 字段**；0.3.0 用 `annotations.json` 侧车为其中 6 条决定补了推断的 `options`/`alternatives`（`inferred:true` + 逐字 quote，不进声明/证据/basis）；`counterfactual`/`outcome`/`influences` 等仍显示"未记录"。

**库里无关**：节点/锚点语法、节点 ID、`case.md`/`basis.json` schema、边类型、面板信息架构、overlay、并发协议、项目注册表、内容摘要——这些来自用户讨论与本项目工程判断，不是库里的论文结论。库目前没有 git、包没有版本字段、`LIBRARY.md` 没有 digest；`pack@digest` 是本项目新增约定。以上库条目除这些案例外都是论文档案/模型先验，没有一条是本插件新设计的实测。

## 修订记录（v0.2，独立评审后）

1. `basis` 从"`pack@commit` + 公开 URL"改为 `cobweb/basis.json` + `pack@digest`；公开 URL 只在分享时要求；不扩七类。
2. `decisive` 统一要求 `counterfactual` + `evidence`；新增 `question_key`、`alternatives`、`outcome`/`review`；无结果不称"更好"；无同问题先例不并排。
3. 案例改成只读 OKF 案例包（根 `index.md` + `case.md` + 源文件），复用加载器/lint/搜索；理论节点排除 `Case`/`Blueprint`；旧库案例同类型读取，不迁移；只有链接的案例标 `linked`。
4. overlay 改用户级，按 ID 分片，不绑定库；推断边共享需提升为项目分析概念；声明边/推断边/个人边分开。
5. 补工具迁移表：声明边由 `write` 管、`link` 只写 overlay；`show` 新增；库工具折叠为 find/show 或命令；蓝图下线；旧名保留一版；案例冻结走命令。
6. 补确定性 ID：项目用 origin+子路径/UUID，案例用快照摘要/source@commit，理论用 pack@digest；注册表只做缓存；测试 clone/zip。
7. 补多 agent 写入协议：角色权限、append-only 决策、锁、乐观冲突、日志/索引重建。
8. 面板改为项目默认入口 + 三色参考层；补旧 client/dash iframe 迁移；先项目页+检索，后图。
9. 评测提前到 UI 之前：固定任务、基线对照、数据就绪度；没效果就砍"影响/更好"面板；明确当前"理论翻转/案例找更好选项/网络降成本"是待测假设。
