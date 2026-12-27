# dsh-cobweb 重构记录（v0.2 项目知识网 → v0.3 网络层）

> **曾用名**：本项目原名 `dsh-scribe`；2026-12-19 全量更名为 `dsh-cobweb`（`/scribe`、`scribe_ask`/`scribe_show` 保留一版别名；`x-scribe` 头与 `scribe:library` 提示段 id 保留）。更名前被放弃的原型已移至 `dsh-cobweb-old-20261219`（未删）。下文 v0.2 历史记录中的 `dsh-cobweb` 均指更名前的 `dsh-scribe`；`cobweb/` 目录名与 `cobweb_*` 工具名未变。

**当前实现见 [`DETAIL.md`](./DETAIL.md)；本文件是决策记录**：记为什么这样改、保留/拿掉/未做了什么、当时查过哪些库。实现细节、命令/字段清单与当前状态不在这里重复。`docs/NETWORK.md` 是 v0.2 设计提案（顶部有落地状态）；`docs/plans/00`–`06` 是本轮六部分细化与数据契约。

两轮记录：

- **v0.2（历史）**：把 dsh-scribe（现 dsh-cobweb）从“对话蒸馏 + 验收链”改成“项目优先 + `cobweb/`”，记忆对象从对话换成项目。当时是 3 个 `cobweb_*` 工具，仍保留 `scribe_*` 知识库工具与蓝图链，面板仍是库面板 + iframe。
- **v0.3（本轮）**：在项目网之上加网络层——只读案例包 + `annotations` 侧车、项目 `basis` + Decision 字段 + 锚点 + 影响、用户级 overlay/activity、4 个模型工具（+2 个别名）、`/okf/net` 与原生五页面板。**不是推翻 v0.2，而是把“项目里只记了什么”连到“别人怎么做（案例）”和“为什么（理论）”。**

## v0.2（历史记录）：项目知识网重构

> 以下为 v0.2 当时的记录（写于更名前），保留作历史；文中 `dsh-cobweb` 指当时的 `dsh-scribe`。其中“三个 `cobweb_*` 工具”“保留 `scribe_case`/`build`/`fill`”“案例/蓝图作为知识”“面板三视图 + iframe”等已被 v0.3 取代；当前以 `DETAIL.md` 与下文 v0.3 为准。

### 一句话

在 **dsh-cobweb 原地**加一层"项目知识网"：`<项目根>/cobweb/` 是这个项目的 OKF v0.3 扩展，
由维护项目的 leader agent 直接读项目后写成概念；任何改工程的 agent 用三个
`cobweb_*` 工具读/写/查它。原来的 OKF 知识库、文档/论文/案例入库、检索、可视化、
面板、出处与确认层全部保留。对话蒸馏和蓝图→项目→验收的成交通道从对外表面上移除。

### 保留的原有设计

- OKF 知识库（`packs/` / `local/` / `downloads/` / `disabled/`）与包管理 `/cobweb lib ...`。
- 批量入库：`/cobweb ingest <文件|网址>`，论文、案例、PDF/docx/pptx/URL，仍由模型批量总结，
  抽取步骤与预算账本都保留。
- 检索：`/cobweb ask`、`/okf/lib/ask`、语义混合检索、`/cobweb eval`。
- 可视化与浏览：`/okf/viz`、`/okf/dash`、桌面/右键面板（概览、检索、源）、`/cobweb viz`。
- OKF 的信任与出处：`generated`、`sources`、`verified`、`status`、`prior`、
  `/cobweb lint`、人确认 `/cobweb verify <路径>`。
- 冷热层对账：`/cobweb lib notes`（冷层 → 笔记的投影现在挂在 `ingest` 成功后）。
- 案例/蓝图作为知识：`scribe_case`、`scribe_build`、`scribe_fill` 与 `/blueprint case|build|lint|fill`。
- 子 agent 定向知识提示、多库切换、预算与用量记账（`ingest` 仍用）。

### 加上的东西

- `src/cobweb/`：项目知识网文件层、根定位、词面检索、每轮地图、工具工厂。
- `<项目根>/cobweb/`：OKF v0.3 扩展。七类概念：
  `Overview` / `Architecture` / `Element` / `Interface` / `Procedure` / `Constraint` / `Decision`。
  `type` / `title` / `description` 必填；`paths`（项目根相对路径，必须真实存在）、
  `refs`（知识库概念路径或 URL）、`tags`、`sources` 可选。工具写入时刷新
  `generated: { by: dsh-cobweb/<版本>, at }`，`status` 缺省 `draft`，保留 `verified`、
  未知字段与省略的字段；工具不写 `verified`，也不允许自证。
- 三个模型工具：`cobweb_find`（项目知识网 + 本地知识库词面检索）、`cobweb_write`
  （新建/更新/移除概念，校验 paths/refs/链接，重建索引与日志）、`cobweb_check`
  （只报结构问题与七类空类；`refs` 在当前库找不到只记 warning）。**没有验收/报告/签字语义。**
- 唯一 skill：`skills/cobweb.md`。把 `okf.md` 的读写硬规则与 `blueprint.md` 的项目规范诉求
  收拢到一个"合格的项目知识网长什么样"的 skill 里；`okf.md` / `blueprint.md` 不再注册。
- 每轮项目地图：`cobweb:map` 提示词段，入口 + 概念标题（约 200 token，可配
  `cobwebTokens`，`cobwebRecall: false` 关闭）；有项目标记但还没有知识网时只注入一句
  建立提示。注入走会话头里的 `cwd`，在项目外是 0 token。

### 从表面拿掉的

- **对话蒸馏**：`/cobweb run` 与默认子命令、空闲自动触发、面板"蒸馏本会话"卡片/预览/额度、
  `/okf/lib/distill*`、`/okf/lib/budget`、`liveAgents`。模型不再抽样总结对话。
  `src/pipeline.js` 等实现文件暂时留在仓库里（模块级测试仍绿），但不再注册为命令/路由/监听。
- **验收链**：`scribe_plan` / `scribe_project` / `scribe_report` / `scribe_check` /
  `scribe_confirm` / `scribe_verify` 六个工具不再注册；`/blueprint` 去掉
  `plan|check|confirm|verify|project`；HTTP `/okf/lib/{report,project,artifact,export,watch,confirm}`
  与 `/okf/lib/report` exact handler 删除；Office 导出、`runs/` 项目流、面板/仪表盘的
  项目、报告、验收、AI 签、确认、巡检界面一并移除。知识库体检 `/okf/lib/check` 与
  人确认 `/cobweb verify <路径>` 保留——它们不是项目验收。

### 查库记录（v0.2）

用 `tools/ask.mjs` 查过 `~/okf-lib/packs/`，读过的条目：

- `agent-workflow/procedures/记忆长期协作.md`（论文先验）：记忆靠跨轮记录、摘要与维护——
  支持"项目知识网做跨会话协作基础"，不决定格式。
- `agent-workflow/procedures/持久经验记忆.md`（论文先验）：跨运行的经验记忆——
  支持长期保存项目知识；效果未在本项目实测。
- `agent-workflow/procedures/规划前规范修订.md`（论文先验）：规划前先修订规范——
  支持"规范先于执行"的 skill 定位；不涉及本插件的具体类型表。
- `agent-workflow/constraints/手工提示记忆机制不可靠.md`（论文先验）：仅靠提示、没有环境反馈的
  记忆不可靠——支持把校验放进 `cobweb_write` / `cobweb_check` 工具，而不是只写进 skill 文本。
- `agent-workflow/constraints/写有效条件.md`、`agent-workflow/constraints/Write-validity.md`（论文先验）：
  写入有效需目标在上次观察后未变——`cobweb_write` 先读回磁盘、合并后写，索引与日志从磁盘重算。
- `agent-workflow/decisions/Local-generation.md`（论文先验）：生成内容只依赖局部上下文——
  `cobweb_check` 只检查结构，不判断内容对错。
- 背景阅读：`agent-workflow/procedures/技能改进与记忆复用.md`、`agent-workflow/facts/显式领域描述防记忆.md`。

库里没有的项目外结论（视为"库里无关"）：七类概念的具体划分、`cobweb/` 与 dsh-cobweb 的
接入方式、OKF 扩展字段 `paths`/`refs` 的选择、面板与路由的删改范围。这些来自用户说明与本项目代码，
不是库里的论文结论。以上库条目都是论文档案，没有一条是本项目的实测。

### 已知取舍（v0.2）

- 先做最小风险版本：对话流水线、验收工具的实现文件与测试保留在仓库里，只从注册面移除；
  后续可以再做代码清理。
- `cobweb/` 是 OKF v0.3 的扩展（`cobweb_version`、`paths`、`refs`），不是另一套格式；
  它能被 `/cobweb lint`、`/cobweb viz` 和现有搜索当 OKF 包读。
- 项目知识网可写可改（项目在演化），与知识库包的"只增不删"不同；改动记在 `cobweb/log.md`。
- 不做验收：`cobweb_check` 的 `ok` 只表示没有结构错误，不是内容通过，也不生成可签字记录。
- 不改包名、不改已安装的 profile 链接；`dsh-scribe`（现 `dsh-cobweb`）原地升级。

## v0.3（2026-12-19）：网络层落地记录

### 为什么从“只做 cobweb/ 项目网”走到“理论/案例/项目网络”

v0.2 把项目本身做成了知识网，但三张网没有连起来（独立方案 `docs/plans/00-independent-plan.md` §1.1 的代码事实）：

1. **两张网没连起来**：项目 `cobweb/` 与库 `packs/` 都能被 `cobweb_find` 搜到，但只按 `project`/`library` 两堆返回；`refs` 只接受 `<pack>/<rel>.md` 或 URL；案例 `#dN`/`#aN`、别的项目、锚点进不了 `refs`；案例文件夹与库外对象搜不到。
2. **决策不可检索**：项目决策是散文，只有 Case 的 `decisions` 是结构化且只有 `question`/`choice`/`why`；没有 `options`/`alternatives`/反事实/`outcome`/`review`/`influences` 角色，答不了“凭什么选这个、还有哪些做法、何时更好”。4 条旧决策的 `refs` 只证明“引用过理论”，不证明“理论影响过决定”。
3. **面板仍是库面板**：`client.js` 是“概览/检索/源”三视图 + 会话 iframe 嵌 `/okf/dash`；没有项目/案例/理论/关系页，硬编码中文，只有库的类型色，没有项目/案例/理论角色色。上一轮 UI 重制案例（`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`，人确认）已证明审计全绿 ≠ 可用（6 卡 + 5 折叠、0 当前态、0 视图）。
4. **身份/版本缺位**：没有 `project_id`/`basis`/`digest`/registry/overlay/anchors；项目目录不是 git 仓库；`dsh-cobweb-github` 只是发布副本。无 git 必须本地优先。
5. **写入与查阅**：`writeConcept` 读回合并、原子写、重建索引/日志，但没有锁；`cobweb_find` 不记查阅；`refs` 严格校验库内存在，与“项目可独立携带”冲突。
6. **案例数据就绪度很低**：12 个旧案例里只有 4 个有 6 条决定（且只有 question/choice/why）；ui-design 8 个 0 决定；没有 `options`/`alternatives`/`influences`/`counterfactual`/`outcome`/`anchors`；按 `tierOf` 实际是 10 人确认 / 2 未核实（VB6、Maria），不是“三个 legacy 案例都人确认”。
7. **工具面重叠**：10 个工具 = 7 个 `scribe_*` + 3 个 `cobweb_*`；`scribe_ask` 与 `cobweb_find(library)` 同源，`scribe_list/show` 与 find/show 重叠，`scribe_case/build/fill` 是蓝图链，`scribe_lint` 与 `/cobweb lint` 重叠。

因此 v0.3 的目标：**不造新格式**（案例=只读 OKF 包、理论=OKF 包、项目=`cobweb/`+basis），把关系做成**声明数据 + 派生视图**；先证明有用（固定任务、基线对照、数据就绪度），再做面板；**不设计验收**。

### 流程：独立方案 → 六部分细化 → 实现

1. **独立方案**（`docs/plans/00-independent-plan.md`）：一个独立 agent 只读现状、用户四假设与约束（无 git/公开链接、不设计验收、保留 OKF、项目优先、工具少），判断问题、结构、工具面、面板与待测假设；把 `NETWORK.md` 当输入而不是权威。
2. **六部分独立细化**（并行/按依赖）：
   - P1 `01-schema-and-identity.md`：节点/锚点/边/ID/case/basis/decision/overlay 的 schema、校验/错误码、旧数据兼容、就绪度口径；`docs/plans/fixtures/`。
   - P2 `02-cases-and-theory.md`：新式案例包/旧案例只读/annotations sidecar/`question_key` 首批映射/理论 digest/蓝图退出/`freeze` 语义。
   - P3 `03-project-and-influence.md`：basis 生成与对账、项目注册/绑定、Decision 字段与影响角色、overlay/activity、旧 `cobweb/` 迁移映射与就绪度预期。
   - P4 `04-tools-and-concurrency.md`：4 工具签名/返回/错误码、别名与退役表、锁/乐观冲突/事务、skill 重写、测试矩阵。
   - P5 `05-panel.md`：五页 IA、三色、项目默认、接口 JSON、组件/四态/键盘/令牌/locale/iframe 迁移与走查任务。
   - P6 `06-validation-and-rollout.md`：T01–T12 固定任务、基线 vs 网络组、指标与止损线、数据就绪度、走查、落地/砍项；`docs/plans/eval/`。
3. **实现**：I1 数据模块（`src/cobweb/{ids,anchors,basis,state,projects,cases,overlay,readiness}.js` + `network-*.test.js`）→ I2 集成（`src/cobweb/{web,search,tools,read}.js`、4 工具+2 别名、命令、skill、yaml/bundle 引号修复、`validateCase` 新式分叉）→ I3 面板（`src/net/{model,api,graph}.js`、`client.js` 五页原生、locale/令牌、`/okf/net`、移除 iframe）→ I4a 数据试点（annotations + 新式案例）/ I4b 项目迁移（自身 `cobweb/`）→ I5 基线+网络组 T01–T12 答题与独立盲评（H1–H3；H4 未跑）→ I6 文档同步（本文件、`DETAIL.md`、`NETWORK.md`）。

### 关键决定（及理由）

- **4 个工具，不是 5 个**：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`。`find` 只给命中卡片（指路），`show` 按切片打开（读证据/锚点）；`cobweb_link` 第一版不做（推断/个人边由面板/命令写 overlay；共享推断写成正常 `Procedure`/`Constraint`/`Decision`，不建 `Analysis` 或新类型、不新增平行目录）。理由：一动词一工具、封闭参数、查找与读取分工；库内“工具契约/误用代价/简单接口”只作论文先验，不证明 4 是最优数。旧 `scribe_ask`/`scribe_show` 保留一版别名；`scribe_list`/`lint`/`case`/`build`/`fill` 退役，6 个验收工具不恢复；旧 `src/tools/*` 保留在仓库但未注册/未导入。
- **案例 = 只读 OKF 包 + annotations 侧车**：新式 `<库>/cases/<case_id>/{index.md,case.md,assets/src/**}`；旧 12 不改，补充只进 `<库>/cases/annotations.json`（`inferred:true` + 逐字 quote，不进声明/证据/basis/tier）；`validateCase` 按 `snapshot` 存在与否分叉；`freeze`/`add` 随后补上（`src/cobweb/freeze.js`；复制/登记；`--linked` 限制见 DETAIL §2.5）。理由：复用 OKF/加载器/lint/搜索，不另造平行格式；旧数据只读、推断可追溯。
- **basis 用 UUID + 内容摘要，不用 git/公开链接**：`project_id = p-<uuid>`（生成一次）、`git:null`、`derived_from:null`；理论 `theory:<pack>@<digest>/<rel>`；案例 `case:c-<10hex>`（旧 `legacy:<pack>/<rel>` 推导）；`basis.json` 是唯一依据 pin（**非概念**、不写根索引、只增/补空/不删/不自动改旧 pin）；`public` 可空。理由：项目/库/案例都无 git 与公开 URL；内容寻址可跨 clone/zip；漂移用 WARN 提示而不改写历史决定。
- **不设计验收、不自动摘要、不自动推断**：`check` 只报结构，`ok` = 本 scope 无 FAIL，不是内容通过/效果证明；`cobweb_write` 不写 `verified`；`data_readiness` 分 `declared`/`annotated` 直接计数、不算百分比；`influences` 是唯一影响证据，`refs`/activity/overlay 都不算；`decisive` 必须 `counterfactual`+`evidence`；`outcome`/`review`/`alternatives`/`decided_at` 没记录就留空，不拿 `generated.at`/文件名日期冒充；旧决定迁移不补 `decisive`/`outcome`/`decided_at`。理由：用户约束 + `ui-design` 上一轮实测（审计全绿 ≠ 可用）+ 库内“未选行动缺结果/标注成本高”先验。
- **查阅 ≠ 影响**：`activity.jsonl` 只记 `find`/`open`/`search`（用户级、2 MiB 滚动）；overlay 只写用户级 `$STATE/overlay/`；项目/证据/basis 只收声明数据。理由：防止“被查过”被当成“被采纳”，也避免把个人推断写进共享项目。
- **蓝图退出主路径**：3 份 Blueprint 只读保留、不进图/理论/案例检索/basis；`/blueprint` 只留 `lint`；`scribe_build`/`fill`/`case` 退役。理由：蓝图把条件抽掉后只剩骨架，跨案例抽象不再作为知识层；保留只读是为了不丢历史输入。
- **面板：五页原生、项目默认、三色、中英、令牌**：项目（橙/可写）/案例（绿/只读）/理论（蓝/只读）/检索/关系；有当前项目直接落项目页，无则选择器/建网卡；库管理折进理论页；移除 iframe 与旧三栏；`/okf/dash` 保留一版（客户端不再引用）；可读文案全进 `zh`/`en` 字典；只用 `--sb-*` 令牌、`aria-*` 驱动当前态；关系页先做根 ego 派生视图（分层列表 + SVG + 边清单 + 证据/推断/个人开关 + 锚点/案例展开 + 路径 + overlay 加删边），不做全局力导向。理由：上一轮案例的“0 当前态/0 视图/卡片堆叠”教训；`ui-design` 的 Carbon/GOVUK/启发式覆盖案例提供结构约束；Safari/审计全绿不替代走查。
- **数据迁移诚实**：自身 `cobweb/` 用 `cobweb_write`/`initBasis` 增量迁移；4 条旧决策补可证字段（`question_key`/`choice`/`why`/`options`/`influences`/`anchors`），不编 `decisive`/`outcome`/`decided_at`/`alternatives`；新增 `recall.tool_set`（4 工具 vs 5、无 `cobweb_link`）并保留旧“3 个工具”记录作历史（相邻问题、不同 `question_key`，不标 deprecated）。**I4b 迁移已完成**（2026-12-19 22:30 只读核对）：迁移前 25 概念 / 4 决策 / 无 `basis.json`；迁移后 **27 概念 / 5 决策**、`basis.json` 已生成（theory 1 / cases 0 / `public` 全 null）、`cobweb_check` project scope `ok:true`、0 WARN；旧 12 案例与 `packs/` 未改。

### 实际落地、偏离与未做

已落地（2026-12-19 写本文时）：

- I1 数据模块 + `network-*.test.js`；I2 集成（4 工具 + 2 别名、`cobweb_show`、Decision/锚点/影响/依据校验、`if_match`/事务/锁、`/cobweb project|case|link|note|pin`、`yaml`/`bundle` 引号修复、`validateCase` 新式分叉、skill 重写、`/blueprint` 仅 `lint`）；I3 原生五页面板 + `/okf/net` 七只读端点 + POST overlay + 三色/locale/令牌 + 移除 iframe/旧三栏；I4a `annotations.json`（35/40/6）+ 新式案例 `c-96d41f5cc9`；I4b 迁移完成（22:30：27 概念 / 5 决策 / `basis.json` theory 1、cases 0 / project scope 0 WARN）；I6 文档同步（本文件、`DETAIL.md`、`NETWORK.md`）。
- 数据：13 案例（旧 12 + 新 1）；旧 12 未改（Carbon 哈希与计划记录一致；`packs/` 未改）；信任 10 人确认 / 0 机器确认 / 3 未核实（VB6、Maria、新案例）；理论 3 包 / 3151 节点 / 0 公开 URL；36 题检索评测当前 feasible 26；自身 `cobweb/` 迁移完成：27 概念 / 5 决策（`Interface` 6 含新增 `case-and-theory`；`Decision` 5 含 `recall.tool_set`）/ `basis.json` 1 theory 0 cases / `checkWeb(project)` 0 WARN。

偏离提案/方案（按实际实现）：

| 项 | 提案/方案 | 实际 |
|---|---|---|
| 工具数 | NETWORK v0.2 目标 5 个（含 `cobweb_link`） | **4 个 + 2 别名**；`cobweb_link` 不做（00 方案已改；P4 定稿） |
| 案例格式 | “只读 OKF 案例包” | 落地为 `<库>/cases/<id>/` 新式包 + 旧 12 只读 + `annotations.json` 侧车；`freeze`/`add` 已实现 |
| 边/图 | NETWORK 有 `same_question`/`derived_from`、图可在面板探索 | `same_question` 不存储、只在打开引用/导航边时计算；`derived_from` 不画；关系页是根 ego 派生视图（80 节点/160 边截断），无全局力导向；`role`/`question_key` 服务端已支持、关系页 UI 未放控件 |
| 索引 | NETWORK 提过 `<库>/.state/graph/` 或 SQLite/FTS5 派生索引 | 不建持久索引：图与检索按请求从文件派生，理论 digest/加载用进程内 memo |
| `basis` 位置 | NETWORK 曾提写进根索引 | 只写 `cobweb/basis.json`（不写根 `index.md`，避免双写漂移） |
| 案例 ID | NETWORK 提 `source@commit`/快照摘要 | 新式 `case_id` 由冻结时确定（10 hex）；旧案例 `c-+sha256("legacy:<pack>/<rel>")[:10]`；项目 `p-uuid`；无 git/commit |
| `artifact:` 节点 | NETWORK 有 artifact 节点/提升 | 取消独立 ID：用锚点 `<node>#aN` 可寻址；`artifact:` 报 `E_NODE_ID` |
| 角色权限表 | NETWORK 提多 agent 角色权限 | 改为工具边界 + 锁 + 事务/回滚 + 字段级日志，不设角色表（Decision 当时按不可变设计；2026-12-23 后已改为 agent 可修订/删除，见后记） |
| 案例侧检查 | P2 完整 `caseCheck` | I2 落地为**精简版** `checkCases`：发现层 + 加载 + `validateCase` + `W_DECISION_INCOMPLETE` + `W_INDEX_TRUST_STALE`；`W_CASE_FILE_DRIFT`/`W_FROZEN_DRIFT` 只在 project scope 的 `checkBasis` 报 |
| 旧工具/旧路由 | 迁移表说旧名保留一版后删 | `cobweb` 侧别名保留一版；`/okf/dash` 保留一版（deprecated）；`/okf/lib` 与旧 `reportCore`/`runOnce` 等遗留实现仍在仓库未清理 |
| 数据迁移 | 计划迁移 4 决策 + 新增 1 决策 + 概念同步 | 已完成（22:30 只读核对）：27 概念 / 5 决策；4 旧决策补 `question_key`/`choice`/`why`/`options`（3）/`influences`（4）/`anchors`（5），`decisive`/`alternatives`/`outcome`/`review` 保持 0；`decided_at` 仅新决定 1 条；`basis.json` theory 1/cases 0；`checkWeb(project)` 0 WARN；旧 12 案例未改 |

未做 / 待下一轮：

- **`cobweb_link`**（决定不做）；**全局力导向图/`derived_from` 边/时间线回放**；**公开链接**（`public` 可空；无 git/公开 URL 作身份）；**旧 `src/tools/*` 与 `tools/blueprint/*` 清理**；**`/okf/dash` 与旧 `reportCore`/`runOnce` 清理**；**别名退役**。
- **评测已跑、结论谨慎**：基线/网络 T01–T12 答案与独立盲评已归档在 `docs/plans/eval/runs/{baseline-20261219,network-20261219,judge-20261219}/`（判读时 A/B 匿名；映射 A=基线、B=网络）；成本另见 `runs/cost-20261219.md`。H1-理论 0/4 未观察到、H1-项目约束差异化 0/4；H2 干净差分 2/4（T05 同问题键/新案例、T08 信任层）边缘触线；H3 成本**事后从持久化会话日志提取**：网络组 92 次模型调用/164 次工具调用/21.19M totalTokens/10m15s，基线组 67/114/11.96M/7m24s；**本次网络组四项都更高，不支持省成本**；单次非受控（快照/写入探针/副本缺失不同），见 `runs/cost-20261219.md`；引用 0 缺失/反向改 0；H4 **未判定**。**AI 走查已做**（2026-12-19：lead 脚本化 + reviewer-a/b 独立 AI 评审，见 `docs/plans/eval/runs/walkthrough-20261219/`；发现并修：锚点片段错位、假“展开更多”、原始 i18n key、短哈希错位、未核实原因、同问题列自身、同名新案例、复制失败无可选文本、检索词面边界；另起 clean-boot 3081 复核），但**真人 2–3 名独立评审（W1–W8，至少 1 名新人）未做**；H1–H4 仍是待测假设，不能据 check/测试全绿或本次单次答题/走查宣称“网络层有效”“理论改变决定”或“H4 通过”。**live 3080 仍是旧 `dsh-scribe` 客户端**（进程启动于更名前；新客户端因 tab kind `scribe` 已注册未激活），需重启 `dsh-web` 才显示新客户端；服务端/工具/数据已是新。
- 走查后修复（2026-12-19）：代码符号锚点窗口 + slice 行号、去死的“展开更多”（改只读“已截断”）、`anchorKind.*`/`case.detail.noCites` 字典、`shortSha` 哈希前 8 位、未核实“确认早于生成”、同问题过滤本案例案例级条目、新试点改名“（冻结试点）”、`依据案例`、`AgentAsk`“显示提示词”+提示词第 5 条“不要原地改写”、检索词面边界说明。**仍存**：历史决定标题“3 个工具”无历史/前向链接；检索锚点回落归组；未核实完整原因面板；`/cobweb lib` 未知操作提示未列全、`index.js` 未接线导入、旧 `src/tools/*`/`tools/blueprint/*` 脚本与一版别名；详见 `DETAIL.md` §12。
- 数据迁移后只读核对（22:30）：27 概念 / 5 决策、`basis.json` theory 1/cases 0、project scope 0 WARN、case/all 13 WARN；旧 12 案例与 `packs/` 未改。后续若数据再变，以 `cobweb_check` / `/cobweb project status` 复测为准。

### 查库记录（P1–P6 汇总：论文先验 vs 项目实测）

说明：本轮文档同步没有重新逐条翻库；以下按 `docs/plans/00` 与 P1–P6 各自的“查库记录”汇总（正文见各 plan 的“查库记录/库依据”节）。**除标注外，库条目都是论文档案/模型先验，不是本项目实测；`ui-design` 的内部案例是上一轮项目的实测，对本轮新设计仍只是旁证。**

| 部分 | 库条目 | 性质 | 用来支持什么（不证明什么） |
|---|---|---|---|
| P1 身份/schema | `agent-workflow/constraints/可审计决策记录要求.md`、`procedures/反事实评估未选行动.md` | 论文先验 | `choice`/`why`/`evidence`、`alternatives` 可缺、`outcome` 不强求、无 outcome 不说更好、`decisive` 需反事实；不证明字段有效/不决定 schema |
| P1 | `agent-workflow/constraints/写有效条件.md`、`Write-validity.md` | 论文先验 | 读回合并、`if_match`、目标存在性校验、basis 漂移提示；不涉及 ID 语法/摘要算法 |
| P1 | `agent-engineering/facts/记忆评估两途径.md`、`facts/知识会过期.md`、`agent-workflow/facts/过期事实识别.md` | 论文先验 | 就绪度直接计数、不拿 check 全绿当效果；`pack@digest`/指纹/漂移 WARN 保留旧 pin；不规定摘要算法 |
| P1 | `agent-engineering/constraints/rationale-标注成本高.md` | 论文先验 | 字段可缺、显示“未记录”、不强制写满（类比，非本项目成本实测） |
| P1 | `agent-workflow/procedures/记忆放置与收益.md` | 论文先验 | 标题地图 + 按需切片；不决定 200 token 数值 |
| P1 | `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` | **上一轮项目实测**（`human-reviewed`） | 结构检查/就绪度 ≠ 有效性（面板/验证的边界）；不证明新字段选择 |
| P2 案例/理论 | `agent-workflow/procedures/Hook按案例而非路径推理.md`、`失败模式知识.md`、`跨域复用经验.md`、`推理阶段经验检索.md` | 论文先验 | 按问题/切片取案例、保留 failures/锚点、同问题并排；不决定 key 语法/sidecar 结构/词面检索足够 |
| P2 | `agent-engineering/facts/分块提升检索精度.md`、`procedures/检索做分层定位.md` | 论文先验（prior likely） | 案例 `#dN`/`#aN` 切片、理论按节点召回、先过滤再取切片；仅方向旁证 |
| P2 | `ui-design/cases/` 的 Carbon/GOVUK/侧栏审计/启发式覆盖；`ui-design/blueprints/panel-remake.md` | 他项目/上一轮实测案例、蓝图 | 既是入库证据，也是面板输入（当前态、令牌、审计全绿≠可用）；不是本设计的验证 |
| P3 项目/影响 | `agent-workflow/constraints/可审计决策记录要求.md`、`procedures/反事实评估未选行动.md`、`facts/上下文丢失导致决策矛盾.md` | 论文先验 | 决定持久记录、`question_key` 对齐、`choice`/`why`/反事实；不决定字段 |
| P3 | `agent-workflow/constraints/写有效条件.md`、`Write-validity.md`、`procedures/写时冲突控制.md`、`拒绝过期写入.md`、`facts/知识会过期.md` | 论文先验 | 锁/乐观冲突/读回合并/漂移；不涉及 ID/basis |
| P3 | `agent-workflow/procedures/记忆长期协作.md`、`持久经验记忆.md`、`失败归因操作.md`、`失败经验复用.md`、`运行时日志与追溯.md`、`实验评估日志.md`、`评估路径与结果.md`、`反思与精炼.md`、`多智能体反思精炼.md`；`agent-engineering/facts/记忆评估两途径.md`、`constraints/rationale-标注成本高.md` | 论文先验 | 记忆/追溯/结果与路径分开/复盘等方向旁证；不定义字段、不支持把 activity 当影响 |
| P4 工具/并发 | `agent-workflow/constraints/写有效条件.md`、`Write-validity.md`、`procedures/写时冲突控制.md`、`拒绝过期写入.md`、`Conflict-reject.md`、`decisions/写时一致性检测.md` | 论文先验（arXiv 2605.20563） | 读回合并、`if_match`、`E_CONFLICT` 带当前状态、锁内读改写；不证明文件锁/回滚足够、不规定 if_match 格式 |
| P4 | `agent-workflow/constraints/手工提示记忆机制不可靠.md`；`constraints/节点工具契约.md`、`agent-engineering/facts/工具误用代价.md`、`procedures/简单接口工具学习.md`；`procedures/记忆放置与收益.md`、`agent-engineering/facts/RAG-省成本.md`；`procedures/Saga-补偿事务机制.md`、`constraints/分支合并代价.md` | 论文先验 | 校验/冲突/锁放进工具；一动词一工具/封闭参数/精确错误码/上限；find 只给卡片、show 切片；本地小事务+回滚类比；不证明 4 个最优、阈值或文件级原子性 |
| P4 | `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` | 上一轮实测 | check 只报结构、ok 不叫“通过”、测试全绿不作效果证明 |
| P5 面板 | `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（上一轮实测）、`案例-Carbon-SideNav-当前页与折叠.md`、`案例-GOVUK-功能色令牌迁移.md`、`案例-启发式评估覆盖不足.md`、`案例-仪表盘设计模式语料.md`、`案例-USWDS-现代Sass与令牌化.md`；`ui-design/blueprints/panel-remake.md`（只作输入，不采纳 gate/verify） | 上一轮实测 / OSS 案例 / 蓝图 | 一层视图、当前态同布尔、令牌按角色、多人独立走查、单页分层/同问题并排；不照抄“6 卡”，不把审计当证明 |
| P5 | `ui-design/procedures/按总览-筛选-细节组织面板.md`、`空状态与错误状态给下一步.md`、`视觉编码按感知精度排序.md`、`constraints/焦点必须可见且键盘可达.md`、`decisions/明暗两套主题共用语义令牌.md`、`decisions/界面质量用自动指标加人评审双轨.md`；`agent-workflow/facts/纯文本解释的可视化上下文缺失.md`、`decisions/设计空间可视化引导.md` | 论文/设计系统先验 | 总览→筛选→细节、空/错给下一步、颜色只分类、焦点环/原生控件/令牌、自动+人评不合并；只作“先列表后图”的旁证，不证明本图布局有效 |
| P6 验证 | `agent-engineering/facts/记忆评估两途径.md`、`agent-评测即-POMDP.md`、`评测应超性能指标.md`、`基准设计的两难.md`、`非执行评估的偏差.md`、`记忆决定-agent-能力.md`、`长上下文代价高.md`、`长上下文利用不足.md`、`RAG-省成本.md`；`agent-workflow/procedures/可复现运行日志.md`、`运行时日志与追溯.md`、`实验评估日志.md`、`消融实验评估设计.md`、`受控实验隔离冲突.md`、`重放对照比较.md`、`记忆放置与收益.md`；`constraints/手工提示记忆机制不可靠.md`、`上下文压缩不改善决策可靠性.md`；`facts/LLM-自校验不可靠.md`、`constraints/晋升需配降级与人工审查.md`、`decisions/自主权按证据授予.md`、反例 `procedures/自验证后提交并推进课程.md`（Voyager） | 论文先验 | 直接+任务评估分开、POMDP 同环境/同观测/重置、多维指标、对照/消融/日志、不夸大压缩/自证；**不提供**预注册/止损/盲评条目，不直接禁止自动摘要，不证明反事实字段有效 |
| P6 | `ui-design/cases/` 的侧栏审计（上一轮实测）与 Carbon/GOVUK/启发式/仪表盘语料/USWDS；`agent-workflow/cases/` 的 GitHub/Java/VB6/Maria | 上一轮实测 / OSS+论文案例（VB6、Maria 未核实） | 任务集/面板输入/案例证据；VB6/Maria 不可补成 human；数字来自原文，不是本插件实测 |
| 00 方案 | 见 `docs/plans/00-independent-plan.md`“查库记录”：记忆/决策/写入/检索/评估/版本方向旁证，`ui-design` 内部案例与 Carbon/GOVUK/启发式 | 论文先验 + 上一轮实测 | 只作方向旁证，不决定格式；同一批条目在 P1–P6 按需重引 |

**库里无关**（不要写成“库里要求”）：节点/锚点/边 ID 语法、`pack@digest`/`snapshot.fingerprint`/`casefile`/`cobweb:` 摘要算法、`project_id` 生成/复制/fork、`case.md`/`basis.json`/`overlay.json`/`activity.jsonl`/`annotations.json` 字段、`question_key` 语法与首批映射、role 五档、`decisive` 双证据、错误码、数据就绪度定义、工具签名/返回/错误码、`if_match` 格式、锁键/TTL/回滚顺序、4 工具数量、五页/三色/接口 JSON/走查任务/止损线/预注册、砍项顺序、旧库 27 个含转义 frontmatter/3266 可解析、`recall.tool_set` 等——均来自用户约束、现有代码事实与 `00`/P1 推导，不是库内结论。

**本轮没有做的新库实测**：库条目多为论文先验；`ui-design` 的内部案例是上一轮实测；本轮基线+网络各跑了一次 T01–T12（单次、12 题、同一模型先验，两臂快照/文档/副本完整性不同；成本事后从持久化会话日志提取：网络组 21.19M vs 基线 11.96M totalTokens、92 vs 67 次模型调用、164 vs 114 次工具调用、10m15s vs 7m24s，本次更贵、不支持省成本；AI GUI 走查已做、真人未做），盲评结论是 H1-理论未观察到、H2 边缘、H3 本次更贵（单次非受控）、H4 未判定。因此不能声称“网络层已被证明有效”或“理论改变了决定”；能说的只是：既有决定/约束确实在限制选择，`refs`/`influences` 的诚实记录能防止夸大，同问题键+信任层+推断/声明分栏有边际价值，`if_match`/`E_CONFLICT`/`E_DECISIVE_*` 有效但工具只校形状、诚实仍靠人。

### 下一轮（建议，不构成承诺）

1. I4b 迁移已完成（22:30 核对：27 概念 / 5 决策 / project 0 WARN），`DETAIL.md` §1.10/§1.12/§11 已按迁移后实测写入；若后续再改数据，复测 `cobweb_check`/`/cobweb project status`/`data_readiness` 并更新。
2. 补成本对照（token/工具调用/墙钟；本次未采集），统一两臂快照/文档/副本完整性后复跑；做 2–3 人 W1–W8 GUI 走查；按本次盲评证据收紧展示：砍「理论翻转/决定性」叙事与反事实突出展示、砍无 outcome 的「更好」/自动并排；保留 `influences`/`refs`/理论检索/「未记录」、信任层、同 `question_key` 显式过滤、推断/声明分栏；~~`W_DECISION_CHANGED` 在面板/check 里显著化~~（2026-12-23 短暂改为阻断定义字段原地改，随后按去用户化撤销：Decision 可修订/删除/改类型，见文末后记），不宣传工具能防编造。
3. 按证据决定：`cobweb_link` 是否加、关系页是否加 `role`/`question_key` 控件、是否补全局图；没有证据前不扩。
4. 清理旧面（`src/tools/*`、`tools/blueprint/*` 未接线脚本、`reportCore`/`runOnce`、`/okf/dash`、别名与旧文案）；`case freeze/add` 已补（`src/cobweb/freeze.js`），可再补 `case new` 起草与批量导入。**（2026-12-23 后记：`reportCore`/`reportHttp`/`createAutoRunner`/`writeOffice` 已删；`runOnce`/`src/tools/*`/`tools/blueprint/*`、`/okf/dash`、别名仍在；`case verify` 已补，`case new` 与批量导入仍未做。）**
5. 处理已知文案不一致（面板 `freeze` 空态、`/cobweb lib pointer`、`cordis.patch.yml` 旧注释）。
6. 若将来能提供公开链接/git，再评估 `public` 字段与 `basis.git` 的写入；ID 仍不依赖它们。

### 后记：2026-12-23 加固 + 去用户化（0.4.0 收录）

这一轮当时未改版本号；0.4.0 发布时与 2026-12-26 的记忆/两页 UI/P0 工作一起收录。不改 4 工具/网络层/不设计验收等既有决定；做了两件事：修实现缺陷/收紧边界，以及一次**去用户化减法**——项目记忆只记 agent 自己的判断与产物，用户消息只作任务上下文、不是项目来源。具体事实以 `DETAIL.md` 与 `CHANGELOG.md` 的 `[0.4.0]` 为准。本文件前面若干“当时记录”因此过时，保留原文作历史，以下为取代关系：

- **Decision 由 agent 自己拥有（同日最终定稿）**：当天曾把 Decision 定义字段改成不可原地改、并短暂加过项目复盘命令/模块；随后撤销。理由：项目记忆只记 agent 自己的判断与产物，agent 应能修订/删除自己的决定并保留字段级日志；`outcome`/`review` 只是可选的事后记录，不是复盘/验收流程。当前 Decision 可原地修订、删除或改类型（`deprecated` 可改回、`superseded_by` 可选/可改）；新建决定 + 旧文件 `deprecated`/`superseded_by` 仍可用，但不是唯一做法。`docs/plans/eval/runs/network-20261219/` 的 T11 观测与 v0.3 的“原地改只给 WARN/不可变”都保留为历史，不再描述当前行为。
- **来源边界（去用户化）**：项目自身的 `constraints/long-cycle-ownership.md`（纯用户授权来源）已删除；`decisions/2026-12-20-long-cycle-self-host.md` 改为 agent 自己基于项目证据/竞争与资源分析的战略判断；`project-first-memory`、`no-acceptance`、`cobweb-recall-and-tools`、`constraints/no-acceptance`、`strategic-evidence-2026-12-20` 中“用户设计说明/用户要求/用户授权”等来源改为 agent 自己的工程判断/项目证据/前三代教训；正式“复盘触发与判据”段落改为非正式后续判断。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**——不把用户要求/原话/授权写进 `Constraint`/`Decision`/`why`/`influences`/`refs`；不新增用户来源校验/字段，case verify/人确认/信任层不变。
- **`influences` 版本自动钉的边界**：`theory`/`case`/外部 `project` 仍按解析到的当前版本钉住；**当前项目自身的 `project:` 影响不自动钉、留空**——写这条 Decision 本身会改变 `projectStateDigest`，钉进去会立刻自指成 stale。
- **`stable` 与 `tierOf` 同一把尺**：只有 `human:` verified 且 `verified.at >= generated.at` 才能撑住 `stable`；旧 `verified` 不再让 agent 改写后的 `stable` 继续 stable。这是对“不给自己发确认”的落实，不是新信任层。
- **`/okf/net` 改 raw handler**：`POST /okf/net/overlay` 真正可达（此前 resource 只答 GET/HEAD，POST 被宿主提前 405）；`/okf/lib` 的 `ask`/`concept`/`eval` 也要求 `x-scribe: 1`（会写账本/全库扫描）。
- **锁与 YAML**：锁键按 `realpath` 归一（符号链接别名共用一把锁）、过期接管走 takeover 门 + tombstone + nonce；写前严格 YAML 往返（`E_YAML_ROUNDTRIP`）与 URL 引号修复。
- **其余**：`case verify`（人确认库内新式案例）、纯案例库、`freeze` 符号链接修复、`cobwebDir` 全链路、ingest 24 段截断/失败续跑、`cobweb_find` 的 `path`/`at` 与卡片 `status`、每轮相关/置顶切片（最多 3 条置顶 + query 合计 ≤5，用户消息只作检索 query）、面板旧数据错误可见/busy/键盘焦点、`index.js` 死 report 代码移除、项目 askPrompt 改为“agent 自己的判断、可修订、用户消息不是项目来源”、项目 Decision 卡片去掉“未复盘”警告标签（case 保留）。项目复盘命令与模块已移除。

### 后记：2026-12-26 0.4.0（记忆首期、记忆面板、两页 UI、P0 清理）

2026-12-26 的工作分四条线，均已收录进 0.4.0：

- **通用记忆首期**：`src/memory/`（`store`/`service`/`catalog`/`inject`/`relations`/`tools`/`command`/`panel`/`implemented`）落地；默认 `manual`，5 预设、11 个 WIRED 控件、6 个 `memory_*`、`/memory`、`/okf/net/memory` 面板接口与「设置 → 记忆」；91 项注册表 40 implemented / 34 partial / 17 design，30 项未接线 partial 与 17 项 design 不生效，12 项本期不做；无自动捕获/注入（除非用户选预设）、无审批瀑布、无语义/图/因果、无外部/团队/同步/云/自更新。见 [14](plans/14-memory-first-slice.md)/[15](plans/15-memory-panel.md)/[17](plans/17-memory-skill-and-panel-guide.md)。
- **两页 UI 与条目页**：六页整合为蛛网/设置两页，详情移到只读 `/okf/entry`；按需加载、搜索 20→100 分页；旧 `ProjectPage`/`CaseDetail`/`CasesPage`/`TheoryPage`/`SearchPage` 组件在 P0-A 删除。见 [16](plans/16-two-page-web-ui.md)。
- **P0 清理**：P0-A 删旧页；P0-B 曾临时保留面板内部完成度/覆盖会计；P0-C 按“成品面板不展示内部会计”清掉台账卡、pending 清单、方法状态/来源/首期用语，状态留在 `/memory status --json` 与项目记录；不可用项改“暂不可用”。见 [17 §6](plans/17-memory-skill-and-panel-guide.md)。
- **CTL-09 与发布**：`skills/memory.md` 与 `cobweb` skill 更新，`CTL-09` 由 partial 升 implemented（X 接口）；0.4.0 发布并同步 npm、GitHub、个人索引、文档与知识网；npm `latest` 为 0.4.0（发布初期旧 token 失效受阻，2026-12-27 补发成功；索引 0.4.0 改为 npm 源；发布决定与结果见 `cobweb/decisions/2026-12-26-release-0-4-0.md`）。

**仍然成立**：工具只校形状、不校真假（占位反事实/证据、无观测的 `outcome` 仍能通过）；H1–H4 仍是待测假设，不能据 `cobweb_check`/测试全绿或 2026-12-19 的单次 AI 走查宣称效果；不设计验收/排名。本轮没有新建 Decision：以上是已确认边界的实现收紧、缺陷修复与一次去用户化减法，不构成新的架构取舍；若将来需要把这些取舍作为可回看决定记录，再以新的 `question_key` 新建。

**当前自身知识网**：**47 概念 / 19 决策**（2026-12-19 迁移后 27/5；2026-12-20 至 30/6；2026-12-23 去用户化后 29/6；2026-12-26 记忆/两页/P0/CTL-09/发布决定后 47/19），`checkWeb(scope: project)` `ok:true`、0 issues / 0 warnings；旧 12 案例与 `packs/` 未改；测试 92 文件 / 808 通过（工作区）。

### 后记：2026-12-27 0.4.1（记忆面板文案、蛛网自适应、README 重构）

0.4.1 收录三条改进：设置 → 记忆面板的书面方法名/选项中文标签/每项一句说明与渐进披露（[18](plans/18-memory-panel-copy-and-disclosure.md)）；蛛网页按容器宽自适应层数与高级关系分组（[19](plans/19-spider-web-adaptive-disclosure.md)）；中英 README 整体重构与 `0.n.x` 维护规则（[20](plans/20-readme-restructure.md)）。不改 11 个可单独调整的方法、5 个预设、默认值、运行时行为、`/okf/net/memory` 与 `/okf/net/graph` 契约；不设验收、不宣称效果。项目知识网在 0.4.1 发布决定后为 **52 概念 / 23 决策**，以 `cobweb_check` 为准。
