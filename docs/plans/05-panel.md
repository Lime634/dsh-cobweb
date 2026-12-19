# 05 面板与渲染（P5）
状态：P5 细化方案，未改代码；写域仅本文件。日期：2026-12-19。
输入：`00`、`01`、P3 已确认的绑定/overlay/loader 形状、现有 `client.js`/`viewer/`/`index.js` 路由/`test/`、DSH `ui-plugin.md`/`practices.md`/`slots.md`/`dsh-client-locale`/`dsh-client-modules`、`ui-design` 包。P2/P4 文档尚未定稿，接口按 `01` 语义对齐，边界见 §4 末与 §9。

## 0. 结论与对 00/01 的修正
- **一个壳、五页、三类不混**：顶部常驻**三色导航条**（项目橙 / 案例绿 / 理论蓝）兼图例兼入口，右接 `检索`、`关系`，合起来是唯一的 5 项 `tablist`，不另起第二层导航。每段 = 4px 色条 + 名称 + 计数 + 角色词（可写/只读/只读）；下一行常驻图例「项目=我们现在承诺什么（可写）· 案例=别人怎么做（只读）· 理论=为什么（只读）」；窄栏缩成「项目 可写 · 案例 只读 · 理论 只读」。颜色只做辅助：每处同时有名称/字形，状态用文字。
- **项目是默认入口，不是门槛**：解析到当前项目（规则见 §3）→ 打开面板落项目页；解析不到 → 项目页显示选择器/建网卡（已注册项目 + `/cobweb project init` 提示 + 「项目是当前上下文，案例/理论是参考」），三色条与案例/理论/检索/关系照常可用；不先给百科首页。
- **五页各答一个任务**：项目=我们现在承诺什么/凭什么/还有什么做法；案例=别人怎么做/代价/与理论关系；理论=哪些决定引用了它/role/何时/版本；检索=跨三类找一条（按问题键聚合）；关系=谁连谁（派生视图，先列表后图）。库管理（源/启用停用/入库/看图/体检/召回）整块折进理论页「库管理」。能答边界：影响只有 role+effect+evidence（`decisive` 另有反事实），无数值；"更好"只并排同 `question_key` 且有 `outcome` 的结果，不排名；"何时"=`decided_at`+版本；查阅（activity）与采纳（`influences`）分栏；推断/个人边默认隐藏且标「推断·非事实」；"未记录"是正常输出。
- **对 00 的修正**：① 00 把"三类条"与"五页"写成两层；P5 合成一个 5 项 `tablist`（前三项带三色），图例由同一排 + 一行说明承担，符合"一层视图切换"。② 00 项目页顺序"方法→决策"；P5 改为 **决策→方法→依据→就绪度→健康**：首屏回答"承诺了什么、依据与 role、还有什么做法"（走查最难的任务），方法/锚点用页内跳转一键到达。③ "样式与 `aria-selected`/`aria-current` 同布尔"细化为：五页=`aria-selected`（tablist），页内当前区=`aria-current="location"`，同一元素不同时挂两个；样式选择器只读 aria 属性，不另设当前 class。④ 关系页第一版**不做力导向**、不做全局图；窄栏用分层列表，宽版用分层列 + SVG 连线。⑤ 00 说"预填输入框"：面板侧拿不到 composer 的 `inputActions`，只能复制提示词；只有全宽会话视图尝试 `captureInsertion()+insertText()`，失败即复制，**任何情况不自动发送/不调模型**。
- **对 01 的补充/修正**：① 01 边表没有"包含"边；图需要项目→概念/决策、案例→决定/锚点、概念→锚点，P5 加**派生 `contains` 边**（由 ID/锚点归属计算，不落盘、不算证据、不受开关影响；不新增存储边）。② 01 的 `projects.json` 无 session→project 绑定；按 P3 的 `bindings.json`（`sessions`+`default`，`resolveProject` 顺序：显式 > session > default > 无；失败 `stale` 不回落）。③ 01 fixture 的 `client.js#L1200-L1222` 等行号锚点在 P5 重写 `client.js` 后会漂移：实现时同步改锚点（优先 `#symbol` 或新行号），`W_ANCHOR_FRAGMENT_NOT_FOUND` 不能当通过。④ 面板详情端点会写 activity（`open`/`search`，`source:'panel'`），但不写项目/案例/理论；"只读"指后者。

## 1. 壳、五页职责与线框
```text
┌─ 知识网络 ─────────────────────── [库 okf-lib ▾] [↻] ┐  sticky
│ ▍项目 4 可写  ▍案例 12 只读  ▍理论 3 只读  │检索│关系│   ← 三色导航条（图例=入口），唯一 tablist
│ 项目=我们现在承诺什么 · 案例=别人怎么做 · 理论=为什么
│ 当前项目：dsh-cobweb · p-3f2a… · 本会话绑定 ▾   [切换项目]  ← 无项目时本行=选择器/建网卡
└──────────────────────────────────────────────────────┘
[notice / 错误条(role=alert) / 局部降级条：overlay 读不到、activity 不可用]
<当前页：role=tabpanel，hidden 切页；页内跳转 chips 用 aria-current="location">
```

| 页 | 回答 | 主（首屏常显） | 次（紧接） | 折叠/开关 |
|---|---|---|---|---|
| 项目 | 现在承诺什么、凭什么、还有什么做法 | 决策卡（选/为什么/影响 role/备选/结果/复盘） | 方法/锚点、依据（采纳\|查阅）、就绪度 | 健康/活动、basis 原始路径、公开链接 |
| 案例 | 别人怎么做、代价、与理论关系 | 问题与决定、同问题其他做法、失败/代价/数字 | 理论对齐（作者明示）、方法/锚点、被哪些项目引用 | 推断/个人对齐（默认关）、checks 全表、相邻问题、快照元数据 |
| 理论 | 哪些决定引用了它、role/何时/版本 | 影响（按 role 分组：决定/时间/版本/证据） | 正文、被引用（cites）、查阅 | 包元数据/digest、相关、推断对齐、整块库管理 |
| 检索 | 跨三类找一条 | 搜索框 + 结果（按问题键） | 范围 chips、过滤、facets、匹配原因 | 更多结果、hint |
| 关系 | 谁连谁（派生） | 图/分层列表 + 边清单 | 边开关、根/深度、路径 | 节点/边详情、回源、添加推断/个人边 |

- 面板（280–600px）：单列；列表→详情（带「← 返回」，记住来源页）；一次只展开一条正文；计数在 <320px 隐藏；不横向滚（`<pre>` 内部除外）。
- 全宽（`conversation.view`，同组件 `layout="full"`）：内容 max 1040；项目页 ≥760px 两列（决策 | 方法+依据）；案例/理论 ≥860px 列表 280 + 详情；关系页 ≥640px 分层列 + SVG，否则分层列表；其余同面板。
- 一层一任务：列表/详情、索引/详情、采纳/查阅 tab 是二级视图，不叠第三层；页内跳转不是层级。
- **旧 `概览/检索/源` 动作可达**：概览 KPI/在用/停用/库体检/检索自检/召回 → 理论页「库管理」；检索 AskBox → 检索页（`/okf/net/search`；旧 `/okf/lib/ask` 留给 `/cobweb ask`）；源：本地产出/待采用/在用/停用/筛选/看图/对账/采用/删除/停用/启用/收进库/添加源（目录下载、git 装入）/看示例/打开目录 → 理论页「库管理」（旧 `PackRow` 只读蓝图/案例列表保留，`/okf/viz/<slug>` 照旧）；会话视图 iframe → 原生全宽网络页。
## 2. 页面线框与内容
线框里的值由 P1 `fixtures` 与真实项目数据混排示意；真实旧数据多数是「未记录」，有数据的样子以试点夹具为准。
### 2.1 项目页（有项目时的默认页）
```text
[项目] dsh-cobweb  p-3f2a…  ⚠3 警 · 0 错        [让 agent 评估并更新]
根路径（可复制）· 更新 12-19 20:40 · 依据 ui-design@ad7f…（当前）· 案例 2 · 公开：未公开
跳转：[决策 4] [方法/锚点 6] [依据 4] [就绪度] [健康/活动]   ← aria-current="location"
── 决策（4）──────────────────────────────────────────────
panel.current_state · 面板当前态由单一布尔驱动            [未回看]
  选：单一布尔同时驱动样式与 aria 属性 · 问题：当前页高亮由谁驱动？· 决定时间 12-19 11:50 · 为什么：…
  影响（采纳）2：
    [案例] Carbon SideNav… role=决定 effect=… 证据：“…” [看锚点] ↳ 若没有它：…（反事实；缺→「声称决定但缺反事实/证据」）· 版本：当前
    [理论] 焦点必须可见… role=约束 effect=… 证据：“…” · 版本：依据包已变（旧决定保留当时版本）
  备选：… · 放弃因为：… · 何时更合适：… · 证据：…      （无→「未记录」）
  结果/复盘：结果=… 数字=… 复盘=成立 条件=…           （无→「未回看」）
── 方法/锚点（6；按 kind 分组）────────────────────────────
  snippet client.js#L47-L50 “当前态样式只经 aria-selected 选择器” 所属：面板当前态 [看片段]
    implements → 案例 Carbon #a1；案例 c-7a3f… #a2   （无→「未记录锚点」；失效→「片段未找到」仍显示 at）
── 依据：采纳 vs 查阅（[采纳][查阅] 同布尔驱动 aria-selected）──────
  采纳：influences 按理论/案例汇总 + basis 对账（当前/版本已变/未注册/仅本地）
  查阅：打开 3 · 检索 1 · 最近 12-19 · 来源 panel/tool；标「只查阅未采纳」；「直接读文件不在日志里」
── 就绪度 ── 4 条：问题键 4 · 选项 2 · 影响 2 · 反事实 0 · 备选 1 · 结果 0 · 锚点 2（缺项可展开）
── 健康/活动（折叠）── 0 FAIL/3 WARN（code+路径）· 未注册/摘要已变 · 最近写入/查阅 ≤10
```

- 无当前项目：本页即**选择器/建网卡**——已注册项目（name、短 ID、根路径短写、最近使用、警示数；不可达项禁用并注「根目录不存在，不自动重定位」）+ `/cobweb project init` 提示；无任何项目时说明「项目知识网是当前上下文；案例/理论是只读参考」并保留下方入口。`stale`（未注册/根缺失/basis 坏）显示原因 + 重选，不静默跳别处。
- 空/缺：无决策→「还没有结构化决策」+ 让 agent 写的说明；无锚点→「未记录锚点」；无 influences→「未记录影响（refs 只是引用）」；无 outcome→「未回看」；缺 `decided_at`→「未记录」，不拿 `generated.at` 冒充。
- **让 agent 评估并更新**：提示词按 `project_id`/根/问题键拼出（先 `cobweb_check` 看缺什么 → `cobweb_find` 查同问题案例/理论 → 只在有据时补 `influences/alternatives/outcome/anchors`，`refs` 不升级为 `influences`，不编造结果/时间，不写 `decisive` 除非有反事实+证据 → 回报改了哪些文件）。面板：复制 + 提示「粘贴到输入框发送」；全宽：尝试预填 composer，失败同面板。**不自动发送、不调模型。**

### 2.2 案例页（只读）
```text
案例 · 12                                    [搜标题/问题键] [家族 ▾] [只看有决定]
  ▍Carbon SideNav 当前页与折叠   panel-remake · 人确认 · 问题键 1（推断）· 被引 1
  ▍面板当前态用单一布尔驱动样式与 aria 属性   panel-remake · 人确认 · 问题键 2 · 被引 1
── 详情（「← 案例」；跨页进入记住来源页）────────────────────────
案例：面板当前态… [只读]  family panel-remake · 人确认 · 本地快照 copied sha256:b396… · 来源 project:p-3f2a… · 回源路径（复制）
问题与决定（按 question_key）：
  panel.current_state · d1 当前页的高亮状态由谁驱动？ 选：单一布尔… 为什么：…（决定时间 12-19 11:50）
    选项 A/B · 备选：… · 结果：3 视图同一布尔（复盘 成立）· 作者明示影响：Carbon #a1 role=决定（含反事实）· 理论 焦点必须可见 role=约束
  panel.keyboard_reachability · d2 折叠项要不要留 Tab 序？ 选：移出并保留展开入口 · 影响：Carbon #a2 role=约束（无决定→「无结构化决定」；不自动摘要）
同问题其他做法（panel.current_state）：
  [项目] dsh-cobweb / 面板当前态由单一布尔驱动 选：… 结果：…（复盘 成立）
  [案例] 本案例 #d1 选：… 结果：…（复盘 成立）→ 同 key 且有 outcome 才并排结果/复盘；不排名、不写「更优」；条件见 when_better
  （无同 key→「没有同问题先例，只有相邻问题：panel.keyboard_reachability」）
失败/代价/数字/规模：failures（where/symptom/cause/cost）· checks（claim/criterion/value）· envelope（无→「未记录」，新式可省）
方法/锚点：a1 assets/src/snippets/current-state.js#currentState kind function [看快照片段]；a2 …（无→未记录）
理论对齐：作者明示（案例决定 influences）：Carbon #a1 role=决定；理论 焦点必须可见 role=约束 证据 …；refs 只进「引用」不算对齐；[开关：显示推断/个人对齐（1）] ← 默认关，开：标「推断·非事实·不进证据」+ overlay/by/at
被哪些项目引用（只查本机注册项目）：dsh-cobweb 决策… role=决定/约束；方法锚点 implements…；basis 引用（空→「本机未发现」；注册表为空→「本机没有已注册项目，不代表没有」）
相邻问题/同族：panel.keyboard_reachability（d2）· Carbon（同族；case 级推断 key，无决定）…（只展示条件，不并排比较）
```

### 2.3 理论页
```text
理论 · 3 包 / 3151 概念                     [找理论 → 检索页（scope=理论）]
── 被决定采纳的理论（influences；按 role 计数，不排序分数）──────────
  决定 0 · 约束 2 · 选项 0 · 框架 0 · 事后 0（计数可点→检索页 role 过滤）；[理论] 焦点必须可见且键盘可达 ui-design · 未核实 · 约束×2 · 被 1 项目/1 案例引用 [查看]
  （空→「还没有决定把理论列为影响；只有 refs/查阅不算采纳」）
── 库与包 ── ui-design 75 概念 · sha256:ad7f…（当前）[看图][展开概念]；agent-workflow 2195 概念 [看图][停用]；本地产出 0 · 待采用 0 · 停用 0
  ▸ 库管理：概览计数 · 库体检/检索自检 · 召回开关 · 本地产出/待采用/在用/停用 · 添加源（目录/git）· 看示例/打开目录 · PackRow 只读蓝图/案例（动作与旧面板同；`/okf/viz/<slug>` 照旧）
── 详情（「← 理论」）──────────────────────────────────────
[Constraint] 焦点必须可见且键盘可达 [只读]  ui-design @ sha256:ad7f…（当前版本）· 未核实 · prior likely · 正文（≤4000 字，截断给「展开」）· 出处 · 相关
在决定里的影响（采纳）：按 role 分组（决定 0/约束 2/选项 0/框架 0/事后 0；缺→未记录）
  约束 ×2：· dsh-cobweb / 面板当前态由单一布尔驱动 · “要求折叠态保留可达入口、当前项可被读屏感知” · 证据 “焦点环不能被抹掉…” · 决定时间 12-19 11:50（无→未记录）· 版本 当前/旧版（旧决定保留当时 digest）
            · 案例 c-7a3f… #d1 / 当前页的高亮状态由谁驱动？ · role=约束 · 证据 “…” · 决定时间 未记录
引用但不声明影响（cites/refs）：… · 查阅（日志；全部项目+无项目）：打开 3 · 检索 1 · 最近 12-19 · 来源 panel/tool · [开关：推断对齐（overlay，默认关，标「推断·非事实」）] · 库管理（包级动作同上）
```

"何时影响"= 决定 `decided_at`（缺→未记录；`generated_at` 只标「记录于」）+ influence 版本状态（`current`/`stale` 旧版保留/`missing` 包未安装/`unpinned`）；文案用「依据包版本已变（旧决定保留当时版本）」，不说"被引概念内容已变"。"多大程度"= role + effect + evidence +（decisive）反事实；无数值。

### 2.4 检索页
```text
检索 [输入关键词、问题或 case:… / theory:… / project:…            ] [搜索]
范围：[全部] [项目] [案例] [理论]（按钮组 aria-pressed，同一布尔驱动样式）  过滤：[家族 ▾] [包 ▾] [问题键 ▾] [锚点 kind ▾] [role ▾] [已选 2 项 ×] [清空]
── 结果 12：项目 2 · 案例 3 · 理论 7（facets：家族/包/问题键/role/锚点 kind 计数）──
按问题键：
  panel.current_state（3）
    [项目] 面板当前态由单一布尔驱动 · 匹配：问题键+正文 · 锚点 a1: client.js#L47-L50 · 选：… · 结果：…
    [案例] 面板当前态…（fixture）#d1 · 匹配：问题键 · 选：… · 结果：…  [案例] Carbon SideNav… · 匹配：锚点 a2 at cases/…#L34 · 问题键（推断）· [看片段]
  未归问题键（9）  [理论] 焦点必须可见且键盘可达 · 匹配：正文 · role=约束×2
空命中：没找到「…」；库里没有这些词：…（词面提示）→ [换范围] [清空过滤] [看案例/理论]
过滤清零：共 12 条，当前过滤后 0 条 → [清空 2 项过滤]
```

- 空 query 只在带过滤/引用时发请求；直接输入 node/锚点引用→定位一条（`matched:"ref"`），非法引用给提示。
- 每张卡都有**匹配原因**（标题/正文/锚点/问题键/引用）；不显示 score（检索分不是质量分）；锚点命中带 at + [看片段]（`/okf/net/anchor`，就地展开一条）。
- 聚合：命中归入**主** `question_key`（决定的 key；案例级 sidecar key 标「推断」；理论无 key→未归组），`groups` 是划分不是重复；同 key 才并排。点标题进案例/理论页并记住来源=检索；返回时检索词与结果仍在（检索页保持挂载）。空结果 vs 被过滤空分开写；词面 OOV 提示沿用现有 `hint`；无结果给下一步而不是只报 0。

### 2.5 关系页（派生视图；M2，先列表后图）
```text
关系 · 派生视图（不是第四种存储；无全局力导向图）
根：[项目 dsh-cobweb ▾]  深度 [2 ▾]  边：[✓证据] [引用/导航] [推断] [个人]   [找路径]   节点 14/14 · 边 18/18 · 截断：无（>80 用过滤/展开，不画毛球）
┌ 第0层 ────┐   ┌ 第1层 决策/锚点 ──────┐   ┌ 第2层 理论/案例 ──────┐
│ ● 项目     │──▶ ◆ 面板当前态          │──▶ ▲ 理论 焦点必须可见…（约束）
│ dsh-cobweb │──▶ ◆ 为什么每轮只给 200…  │──▶ ■ 案例 Carbon（选项）
│            │──▶ ◇ 锚点/方法（展开后）   │
└────────────┘   └──────────────────────┘   └───────────────────────┘
  实线=证据；细线=引用/导航；虚线=推断；点线=个人；形状+文字：●项目 ◆决定 ◇锚点 ■案例 ▲理论；颜色=来源（橙/绿/蓝）+名称；SVG 连线 aria-hidden
── 边清单（键盘/读屏走这里）── [证据] 面板当前态 ─informed_by(role=决定)→ Carbon #a1 [看证据/反事实/版本/回源]；[推断] 案例 c-… #a2 ┄aligns_with┄ 理论 …（推断·非事实）[删除]
── 路径 ── 从 [理论 焦点必须可见… ▾] 到 [项目 dsh-cobweb ▾] → 焦点必须可见 ← 面板当前态 ← 项目（2 步）；（无→「在当前边开关下没有路径；打开引用/导航/推断边再试」；不写「无关」）
── 节点/边详情（就地展开）── 标题/类型/来源路径:行/回源（复制）/去项目·案例·理论页/证据·作者·时间·版本
── 添加推断/个人边（写 overlay；唯一写入口 POST /okf/net/overlay）── 从 [当前节点] 到 [节点 ▾] kind [对齐 aligns_with|个人 related] note evidence（对齐必填） [添加]
```

- 默认根=当前项目、深度 2；`root=case:…|theory:…` 仅作案例/理论页「在关系页看」的次级入口；不提供全库根。`contains` 常开；证据边（`informed_by/implements/based_on/derived_from/superseded_by`）默认开；引用/导航（`cites/related/same_question`）、推断（overlay `aligns_with`）、个人（overlay `related`）默认关。
- 锚点按需展开：点可展开节点（项目概念/决定、案例）→ `expand` 重取，出现 `#aN` 与 `implements` 边（「项目方法参考/实现了哪个案例方法」）；`based_on` 只连 `basis.cases`（不造 `theorypack:` 节点；理论影响走决定 `informed_by`）。窄栏（<640）不画 SVG：同一数据渲染为缩进分层列表（层标题→节点行→边标注），边清单仍在下方；宽版图 + 边清单都在（键盘/读屏走清单）。节点/边详情就地展开，不新开页。
- 路径：`from`/`to` 取当前图中节点，按当前边开关无向 BFS（展示保留方向）；不可达说"当前开关下没有路径"，提示可展开/开边；不推断"无关"。无项目→选择器；无边→「还没有声明边：让 agent 写决策 influences；或打开引用/推断边；或看案例/理论页」；overlay 读不到→仅降级推断/个人边并提示，不拖垮证据图。

### 2.6 四态（每页通用）
| 状态 | 触发 | 界面 | 下一步 |
|---|---|---|---|
| 加载 | 首次取数 | 页头 + 「读取中…」（`role=status`/`aria-busy`），保留导航；不闪空态 | 可切页；刷新保留旧数据 + 局部 busy |
| 空 | 成功但无对象（无项目/决策/案例/理论/锚点/边） | 一句现状 + 一个主动作；"未记录"不是空态 | 选项目 / 让 agent 写 / 看案例·理论 / 清过滤 |
| 无结果 | 检索 0 命中或过滤清零 | 区分"没找到"与"被过滤掉"；给 OOV 词、已选过滤 | 换范围 / 清过滤 / 看相邻问题键 / 看案例·理论 |
| 错误 | HTTP/解析/局部失败 | 第一行可读原因 + 影响范围 + 重试；局部失败（overlay/activity）只降级该块 | 重试 / 切项目·库 / 看列表页 / `/cobweb lib check` |
| 选择（专态） | 无 current 或 stale | 选择器/建网卡；stale 写原因，不静默换项目 | 选一个 / `/cobweb project use` / `/cobweb project init` |

## 3. 当前项目绑定（HTTP 无 cwd；按 P3 `resolveProject`）
- 解析顺序：`?project=p-…`（面板显式选择，tab 级）> `bindings.json.sessions[sessionId]` > `bindings.json.default` > 无。**不读 cwd、不按目录名猜、不扫盘**；`?project=` 无效 / 根不可达 / basis 坏 → `stale:true`，不回落，显示原因 + 重选；无绑定 → `current:null` 走选择器。`?project=` 只传 `p-…`，root 取绑定/registry（同 ID 多 root 取绑定 root，否则 registry 第一个可达 root）。
- 绑定写入归 P3/P4，面板不写服务端：`cobweb_write` 更 session+default；`find/show/check` 仅在 basis 已存在时更 session（不建 basis、不改 default）；`/cobweb project use|init` 更 session+default。面板选择只写 `sessionStorage['cobweb:project:<sid>']`（显式覆盖）与 `localStorage['cobweb:project:last']`（只作选择器"上次"提示，**不自动打开**）；**不调额外写端点**（`POST /okf/net/overlay` 只写 overlay，`bindings.json` 只由 P3 的命令/工具写）——P3 03 §1.3 的「面板切项目=显式绑定」在 P5 落为 tab 级显式 `?project=`，不改服务端绑定；跨会话共享面板选择留到 v2。
- 页头显示「当前项目：name · p-…短码 · 来源（面板选择/本会话绑定/默认项目）▾ [切换]」；显式与 session 绑定不同→一行提示「本会话绑定 X · 当前看 Y [改用会话绑定]」，`改用` 清 tab 选择后重新 `state`（不带 `?project=`）。
- 多项目：列表来自 registry；切换即以 `?project=` 重取并回项目页；复制副本同 ID 时显示 root 短路径 +「同 ID=同 lineage，不等于同一份内容」。多库：沿用 `?library=` + `localStorage['cobweb:library']`，仅多库显示切换；切库后案例/理论/依据重新解析，失效引用标「当前库未安装/未注册」；项目不随库变。
- 会话/全宽两处由 slot props 注入 `sessionId`；缺 `session` 时无绑定→选择器，不拿 `root` 猜。`/okf/net/project|graph` 无 current→409 `E_NO_PROJECT`（客户端先看 `state`，直接显示选择器）；`state/case/theory/search/anchor` 不要求项目（案例/理论/检索无项目可用）。

## 4. 接口契约（P5 的 `src/net/{model,api}.js`；`/okf/net` 前缀；只读 + overlay）
通用：`index.js` 注册 prefix `/okf/net`（单处理器分派 GET/POST；只读端点不写项目/案例/理论/basis/overlay，详情读只记 activity）；所有 `/okf/net/*` 要求 `x-scribe: 1`（403 `E_FORBIDDEN`，防跨站触写/刷日志；客户端 `getJson` 已带）；GET 只读，仅 `POST /okf/net/overlay` 写；`?library=` 走 `withLibrary`，`?session=` 读绑定，`?project=` 显式。响应 `{schema:"dsh-cobweb/net@1", ok:true, as_of, ...}`（JSON 只列关键字段，`…`/`同 …` 为省略或复用前文形状）；错误 `{ok:false, error:{code, message, detail?}}`（400/403/404/409/500/503，不回堆栈、不读项目外文件）。日志：`search`→`search`；`case?ref=`、`theory?ref=`、`anchor?ref=`→`open`（`source:'panel'`，带当前 `project_id`；无项目缺省；best-effort 不使请求失败）；`state/project/列表/索引/graph` **不记**；项目页一次显示多条决策不记查阅。**查阅计数是下限**（直接读文件、页面浏览不算）。客户端 `getJson` 读 `error.message`（兼容旧 `text`）。`target_kind/version_state/resolved/has_outcome/question_key_source/flags/cites` 等是 P5 派生显示字段，不回写文件。

**`GET /okf/net/state`**（bootstrap；不记日志）
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…","library":{"id":"okf-lib","name":"…","libraries":[{"id":"okf-lib","name":"…","current":true}]},
 "projects":[{"project_id":"p-3f2a…","name":"dsh-cobweb","root":"/…/plugin","last_used_at":"…","reachable":true,"concept_count":25,"decision_count":4,"issue_count":{"fail":0,"warn":3}}],
 "resolution":{"source":"explicit|session|default|none","stale":false,"reason":null},"current":{"project_id":"p-…","name":"…","root":"/…","source":"explicit|session|default"}|null,
 "binding":{"session":"s-…","project_id":"p-…","root":"/…","at":"…"}|null,"default":{"project_id":"p-…","root":"/…","at":"…"}|null,"stale":{"source":"explicit|session|default","project_id":"p-…","reason":"unregistered|missing_root|basis_invalid"}|null,
 "counts":{"projects":1,"cases":12,"case_decisions":6,"theories":3151,"packs":3},"readiness":{"project":{"decisions":4,"influences":0,"alternatives":0,"outcome":0},"cases":{"total":12,"decisions":4,"question_keys":0,"anchors":0}},"sample":true}
```

**`GET /okf/net/project?project=&session=`**（无 current→409 `E_NO_PROJECT`）
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…","project":{"project_id":"p-…","name":"dsh-cobweb","root":"/…","created_at":"…","updated_at":"…","git":null,"derived_from":null,"public":{"project":null,"library":null}},
 "basis":{"theory":[{"pack":"ui-design","digest":"sha256:ad7f…","title":"界面设计","url":null,"current_digest":"sha256:ad7f…","state":"current|stale|missing"}],"cases":[{"case_id":"c-5bff981336","title":"…","fingerprint":null,"file_sha256":"sha256:66b6…","legacy_ref":"ui-design/cases/…md","url":null,"resolved":true,"trust":"human-reviewed","state":"current|stale|missing"}]},
 "methods":[{"concept":"project:p-…/elements/cobweb-module.md","title":"…","type":"Element","anchors":[{"ref":"…#a1","at":"src/cobweb/search.js#findConcepts","kind":"function","note":"…","resolved":true,"fragment_ok":true,"implements":[{"ref":"case:c-…","title":"…","resolved":true}]}]}],
 "decisions":[{"ref":"project:p-…/decisions/panel-current-state.md","title":"…","question_key":"panel.current_state","question":"…","options":["…"],"choice":"…","why":"…","decided_at":"…"|null,"status":"draft","superseded_by":null,
   "influences":[{"node":"…","title":"…","target_kind":"theory|case|project","role":"decisive|constraint|option|framing|post_hoc","effect":"…","evidence":"…","counterfactual":"…"|null,"version":"…","resolved":true,"version_state":"current|stale|missing|unpinned"}],
   "alternatives":[{"option":"…","rejected_because":"…","when_better":"…","evidence":"…"}],"outcome":{"observed":"…","numbers":"…","at":"…"}|null,"review":{"verdict":"成立|不成立|未知","when_other_better":"…","note":"…","at":"…"}|null,"cites":[{"ref":"…","title":"…","resolved":true}],"anchors":[{"ref":"…#a1","at":"…","kind":"…","note":"…","resolved":true}],"flags":{"influences":true,"alternatives":false,"outcome":false,"decided_at":false}}],
 "adoption":{"rows":[{"ref":"case:c-5bff981336","kind":"case","title":"…","roles":{"decisive":1},"decisions":["project:p-…/decisions/…"]}]},"consultation":{"byRef":{"case:c-5bff981336":{"count":3,"last_ts":"…","kinds":{"open":2,"search":1}}},"total":5},
 "readiness":{"decisions":{"total":4,"declared":{"question_key":4,"options":2,"choice":4,"why":4,"influences":2,"decisive":0,"alternatives":1,"outcome":0,"review":0,"anchors":2,"decided_at":1}},"concepts":{"total":25,"with_anchors":6}},
 "health":{"check":{"ok":true,"fail":0,"warn":3,"issues":[{"level":"WARN","code":"W_DECISION_INCOMPLETE","path":"…","message":"…"}]},"anchor_issues":[],"unregistered":[],"basis_stale":[]},
 "activity":{"recent":[{"ts":"…","kind":"open|search|find","source":"panel|tool|command","refs":["…"],"query":null}],"total":12,"truncated":true},"overlay":{"scope":{"kind":"project","id":"p-…"},"edges":[],"notes":[],"pinned":[],"issues":[]}}
```
`version_state`：`current` 一致；`stale` 旧 pin 保留（「依据版本已变」）；`missing` 本机缺包/未知案例/未注册项目；`unpinned` 无版本。`adoption` 来自 `influences`，`consultation` 来自 activity，永不混算。

**`GET /okf/net/case?ref=case:<id>[#dN]`**（`#aN` 走 `/anchor`；日志 `open`）
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…",
 "case":{"ref":"case:c-5bff981336","id":"c-5bff981336","title":"…","description":"…","family":"panel-remake","legacy_ref":"ui-design/cases/…md","status":"stable","readonly":true,
   "source":{"kind":"oss","resource":"https://…","verifiability":"public"},"snapshot":null,"trust":{"tier":"human-reviewed","label":"人确认","by":"human:lime","at":"…"},"question_keys":[{"key":"panel.current_state","source":"declared|inferred","evidence":[{"at":"cases/…#L34","quote":"…"}]}],
   "decisions":[{"ref":"case:c-…#d1","id":"d1","question":"…","question_key":"panel.current_state"|null,"question_key_source":"declared|inferred|none","options":["…"],"choice":"…","why":"…","decided_at":null,"influences":["同 project.influences"],"alternatives":[…],"outcome":{…}|null,"review":{…}|null}],
   "failures":[{"where":"…","symptom":"…","cause":"…","detection":"…","cost":"…"}],"checks":[{"claim":"…","criterion":"…","how":"…","value":"…"}],"envelope":{"…":"…"},"anchors":[{"ref":"case:…#a1","at":"cases/…#L34","kind":"spec","note":"…","resolved":true,"inferred":true,"fragment_ok":true}],
   "alignments":{"declared":[{"node":"theory:…","title":"…","role":"constraint","effect":"…","evidence":"…","version":"…","via":"decision:#d1"}],"inferred":[{"node":"…","note":"…","evidence":["…"],"by":"ai:…","at":"…"}]},"adjacent_questions":[{"question_key":"panel.tokens","refs":["case:…#d3"]}],
   "same_question":[{"question_key":"panel.current_state","items":[{"ref":"project:p-…/decisions/…md","kind":"project","title":"…","choice":"…","has_outcome":true,"outcome":{"observed":"…"},"review":{"verdict":"成立"},"when_better":"…"},{"ref":"case:c-7a3f…#d1","kind":"case","title":"…","choice":"…","has_outcome":true,"outcome":{…},"review":{…}}]}],
   "cited_by":[{"ref":"project:p-…/decisions/…md","kind":"project","title":"…","via":"influences|implements|basis","role":"option","effect":"…","evidence":"…"}],"cites":[{"ref":"theory:…","title":"…","resolved":true}]},
 "overlay":{"scope":{"kind":"case","id":"c-5bff981336"},"edges":[],"notes":[],"pinned":[],"issues":[]},"notes":["cited_by 只查本机注册项目；同问题跨项目上限 12/键；未发现≠没有"]}
```
`#dN` 时返回同形状并带 `focus:"d1"`（客户端展开该决定）。`same_question` 按 P2 §2.2：同 key（精确字符串）= 同问题先例并排（跨族、跨项目 + 全部案例决定/case 级 sidecar key）；`has_outcome` 决定是否允许并排结果；不排名、不计算相似度。`adjacent_questions`=同 `family` 不同 key（同族相邻）或不同 family 但 key 首段相同（跨族同域，标 `cross_family:true`），只列条件；其余不展示。`alignments.declared` 只取案例决定 `influences`（作者明示）；sidecar/overlay 一律 `inferred`，默认关。案例只有 case 级 sidecar key（无决定，如 Carbon）时，同问题只列他处同 key 决定并标「问题键推断 / 本案例无结构化决定」，不把推断 key 当作者明示。

**`GET /okf/net/theory[?ref=|?pack=]`**（`ref` 详情记 `open`；索引/包列表不记）
- 索引：`{packs:[{pack,title,digest,current_digest,concepts,tiers,url,state:"current|stale|missing"}], adopted_top:[{ref,title,pack,role_counts:{decisive,constraint,option,framing,post_hoc},decision_count}], role_totals:{…}, sample:true}`；`?pack=ui-design` 追加 `concepts:[{ref,rel,title,type,prior,status,role_counts,influence_count}]`（按被采纳数、标题排序，前 50，`truncated`；完整浏览走检索 `pack` 过滤）。
- 详情：`{theory:{ref,pack,digest,rel,title,description,type,status,prior,trust:{tier,label},generated,verified,body,body_truncated,sources,related:[{ref,title,resolved}],pack_state:{digest_used,current_digest,state:"current|stale|missing"},role_counts:{…},influences:{roles:[{role,count,decisions:[{ref,kind:"project|case",title,project_id?,case_id?,decision_id?,effect,evidence,counterfactual,version,version_state,decided_at,generated_at,trust}]}]},cites:[{ref,kind,title,via:"refs|related"}],consultation:{count,last_ts,kinds,sources}}}, overlay:{…}, notes:[…]}`。项目侧取 P3 `queryInfluences({pack|target})`；案例侧取 P2 loader 遍历（或 P2 `queryCaseInfluences`）；`decided_at` 缺失即未记录、排序放最后。

**`GET /okf/net/search?q=&scope=all|project|case|theory&pack=&family=&question_key=&anchor_kind=&role=&top=20&project=`**
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…","query":"…","scope":"all","filters":{"pack":null,"family":null,"question_key":null,"anchor_kind":null,"role":null},"counts":{"project":2,"case":3,"theory":7,"total":12,"shown":12,"candidates":40,"truncated_candidates":false},
 "facets":{"kind":{"project":2,"case":3,"theory":7},"pack":{"ui-design":5},"family":{"panel-remake":3},"question_key":{"panel.current_state":2},"anchor_kind":{"spec":1,"snippet":1},"role":{"decisive":1,"constraint":2}},
 "hits":[{"ref":"case:c-7a3f…#d1","kind":"case","title":"…","type":"决定","description":"…","matched":"question_key|title|body|anchor|ref","snippet":"…","question_key":"panel.current_state","question_keys":["panel.current_state"],"question_key_source":"declared|inferred|none","anchors":[{"ref":"…#a2","at":"…","kind":"spec","note":"…"}],"role":null,"trust":"human-reviewed","version":"…","inferred":false,"read":"/okf/net/case?ref=case:c-7a3f…#d1"}],
 "groups":[{"key":"panel.current_state","question_key":"panel.current_state","hits":["case:c-7a3f…#d1","project:p-…/decisions/…"]},{"key":"__unkeyed__","question_key":null,"hits":["theory:…"]}],
 "hint":{"code":"NO_OVERLAP","text":"…","oov":["…"],"oovCount":2}|null,"notes":["同 question_key 才并排；role/anchor_kind 在候选内收窄（候选上限 200）；不显示 score"]}
```
空 query 且无过滤/引用→400 `E_EMPTY_QUERY`；`project` scope 无项目时 200 + `counts.project:0` + note。`groups` 按主 key 划分；`question_key_source:"inferred"` 在 UI 标「推断问题键」。`role`/`anchor_kind` 由 P5 在 net model 收窄；候选被截断标 `truncated_candidates:true` 并提示收窄查询。

**`GET /okf/net/graph?root=&depth=2&edges=evidence&expand=&role=&question_key=&from=&to=&limit=80`**
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…","root":"project:p-…","controls":{"depth":2,"edges":["evidence"],"expand":[],"role":null,"question_key":null,"limit":80},
 "nodes":[{"ref":"project:p-…/decisions/panel-current-state.md","kind":"project_decision","layer":1,"title":"…","subtitle":"panel.current_state","role_color":"project","shape":"diamond","expandable":true,"expanded":false,"unresolved":false,"source":{"path":"cobweb/decisions/…md","at":null}}],
 "edges":[{"id":"e3","from":"project:p-…/decisions/…md","to":"case:c-5bff981336#a1","kind":"informed_by","group":"evidence","role":"decisive","label":"决定","effect":"…","evidence":"…","counterfactual":"…","version":"…","version_state":"current","inferred":false,"by":null,"at":null,"source":"declared"}],
 "layers":[{"layer":0,"label":"项目","nodes":["project:p-…"]},{"layer":1,"label":"决策/方法","nodes":["…"]},{"layer":2,"label":"理论/案例","nodes":["…"]}],
 "path":{"from":"theory:…","to":"project:p-…","found":true,"nodes":["theory:…","project:p-…/decisions/…md","project:p-…"],"edges":["e3","e2"],"note":null}|null,"limits":{"nodes":14,"edges":18,"node_cap":80,"edge_cap":160,"truncated":false,"omitted_nodes":0,"omitted_edges":0},"notes":["不做力导向/全局图；只返回当前根 ego 派生"]}
```
边组：结构 `contains`（常开）；证据 `informed_by/implements/based_on/derived_from/superseded_by`（默认）；引用/导航 `cites/related/same_question`；推断 `aligns_with`（overlay，虚线）；个人 `overlay_related`（overlay，点线）。`expand` 列可展开节点 ref（项目概念/决定、案例）：加 `#aN` 与 `implements` 边；`role`/`question_key` 过滤决定及其影响边/端点（根保留）；`from/to` 在当前图内无向 BFS，找不到给原因；`unresolved` 节点照显示（title 兜底 + 未解析徽标）；overlay 边只纳入至少一端在当前节点集的（另一端补叶节点）；overlay 按当前项目 scope + 图内节点推导出的 case/theory scope 逐个 `overlayFor` 聚合（节点 ref→scope：`case:<id>`→case/id、`theory:<pack>`→theory/pack；不扫全部 scope），读不到只降级；超 80 节点/160 边按 层→类型→ref 稳定截断并标 `truncated`。`root` 缺省=当前项目，`root=case:…|theory:…` 允许；无 current→409 `E_NO_PROJECT`。

**`GET /okf/net/anchor?ref=<node>#aN`**（日志 `open`；`#dN` 走 case，theory 无锚点）
```json
{"schema":"dsh-cobweb/net@1","ok":true,"as_of":"…","anchor":{"ref":"project:p-…/elements/cobweb-module.md#a1","node":"project:p-…/elements/cobweb-module.md","node_title":"…","node_kind":"project|case","at":"src/cobweb/search.js#findConcepts","path":"src/cobweb/search.js","line":{"from":null,"to":null},"kind":"function","note":"…","from":null,"resolved":true,"fragment_ok":true,"issue":null,
   "slice":{"kind":"file|snapshot|legacy_case","text":"…","from_line":null,"to_line":null,"truncated":true,"max_chars":2000,"language":"js","found_symbol":"findConcepts","found_heading":null},"implements":[{"ref":"case:c-…#a1","title":"…","resolved":true}],"edges":[{"kind":"informed_by|implements","from":"…","to":"…","role":"…","effect":"…","evidence":"…","version":"…","version_state":"current"}],
   "source":{"kind":"project_file|snapshot|legacy_case","path":"src/cobweb/search.js","root":"/…/plugin","url":null}},"inferred":[]}
```
`#Lx-Ly` 给 `line`；`#heading`/`#symbol` 找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`（`issue` 非空，切片仍给整文件/附近）；URL 锚点只回 `source.url` 不抓取；`edges` 声明边 ≤12；`include_inferred=1` 追加 overlay 边到 `inferred`。非法/非锚点 ref→400；不存在→404。

**`POST /okf/net/overlay`**（`x-scribe:1` + `content-type: application/json`；只写 `$STATE/overlay/`）
```json
{"scope":{"kind":"case","id":"c-5bff981336"},"op":"add_edge","edge":{"from":"case:c-5bff981336#a2","to":"theory:ui-design@sha256:…/facts/x.md","kind":"aligns_with","note":"…","evidence":["cases/…#L34"]}}
```
- `op`：`add_edge | remove_edge | add_note | remove_note | pin | unpin`（字段按 P1/P3：edge、note、`remove_note` 按 `id`（`n-<int>`）、`pin/unpin` 用 node；`remove_edge` 以 `(from,to,kind)` 定位；`add_edge` 同键再写=更新 note/evidence）；`scope` = 当前页根对象的 scope（关系页=根对象；至少一端在 scope 内）。**客户端不传 `by`/`at`**：服务端填 `by:"human:<user>"`（拿不到用户则 `human:local`，永不接受 `ai:`）、`at`、`note_seq`；按 scope 文件 `withBundleLock` 串行。
- 校验：`aligns_with` 的 `evidence` 非空；至少一端在 scope 内（否则 400 `E_OVERLAY_EDGE`；P1 的 `W_OVERLAY_SCOPE` 保留给读入旧文件）；scope 目标须可解析（否则 404）；端点语法按 01（400 `E_OVERLAY_EDGE`）；端点本机不可解析允许写但回 `warnings:[{code:"W_OVERLAY_UNRESOLVED"}]`；body ≤16KB、note ≤500 字；锁冲突 409 `E_LOCKED`。
- 响应 `{ok:true, scope, overlay:{…P1 完整形状 + updated_at}, warnings:[]}`；**不写**项目/案例/理论/basis/`influences`/activity。

**边界（P2/P3/P4 ↔ P5）**：P2 提供 `discoverCases({libraryDir,registry})`、`loadCase(ref)`（新旧式、快照、信任、sidecar、锚点、决定、失败、检查）、`readAnnotations/validateAnnotations`、`collectCaseDocs`、`collectTheoryDocs(lib)`、`packDigest`；案例侧影响由 P5 遍历 `discoverCases`+`loadCase` 聚合（12+ 案例，跨项目同问题也用它），理论侧用 `collectTheoryDocs`+`packDigest`（不另写扫描/摘要）。P3 提供 §3 与 `listProjects/resolveProject/loadProject/queryInfluences/readActivity/summarizeActivity/overlayFor/appendOverlayOp` + `bindings.json`；不写 `src/net/*` 与路由（已确认）。P4 提供纯函数 `findConcepts` 扩展（或 `searchCandidates({q,scope,kind,family,top})`；不记日志，避免与工具双记）、`cobweb_check` 结果（经 `loadProject`）、锚点解析/片段读取（复用 01 `ids/anchors`）；`cobweb_find` 的 facets/groups/pack/anchor_kind/role 收窄由 P5 做，`matched/score` 由 P4 给。P5 拥有 `src/net/{model,api}.js`、`client.js`、`test/net-api.test.js`、`test/client-wiring.test.js`；不写项目/案例/理论/overlay 文件（overlay 只调 P3 原子写），不改 P2/P3/P4 loader。

## 5. 组件、实现与迁移
- **单文件约束（代码依据）**：DSH `dsh-client-modules` 的同步 `require` 只认平台表/已注册 bundle，手写 `client.js` 不经 tsdown，不能同步 `require('./x.js')`；因此**不拆新文件、不加构建**，保持 `window.__ModuleLoader__.load({id:'dsh-cobweb',factory(require){…}})` + `require('react')` + `React.createElement`，组件在 `client.js` 内按区段拆分（将来要拆文件必须先上构建，不在本方案）。
- **组件拆分**（同文件，约 2300–2600 行；删旧约 450 行、新增约 1500 行）：`NET_CSS`/`S`（按角色）· `makeNetApi`（net + 旧库动作）· `useNet`（status/loading/ready/error、keepPrevious、Abort/seq 防竞态）· 壳 `NetShell/TypeBar/Header/Switcher/Picker/Notice` · 通用 `RoleTag/TrustTag/Field/NotRecorded/EvidenceLine/EmptyState/ErrorState/Loading` · 项目 `ProjectPage/ProjectHeader/MethodAnchors/DecisionCard/InfluenceList/Alternatives/OutcomeReview/EvidenceTabs/Readiness/HealthActivity` · 案例 `CasePage/CaseList/CaseDetail/SameQuestion/FailuresChecks/Alignments/CitedBy` · 理论 `TheoryPage/TheoryIndex/AdoptedTop/PackList/LibraryManager/TheoryDetail/InfluenceByRole` · 检索 `SearchPage/Filters/FacetRow/HitCard/GroupList/SearchHint` · 关系 `GraphPage/GraphControls/GraphLayers/GraphList/EdgeList/PathBar/OverlayForm` · `AgentAsk`（复制/预填）· `api.dashboard`、`KnowledgeView` iframe、`themeOf`、旧 `AskBox/HealthBar/Overview/Search/Sources` 布局删除（`PackRow` 只读列表并入 `LibraryManager`）。
- **状态与取数**：无全局 store；`view`（5 页）、`resolution`、`projectChoice`（sessionStorage）、`caseRef/theoryRef`（+来源页）、`graph` 参数、`search` 参数各自在页内；切换项目/库以 `key` 重挂页；检索页保持挂载以保留结果；不写 URL/History（面板内嵌；全宽也不改路由）；不轮询（手动刷新 + 操作后重取）。错误分层：`state/project` 失败=整页错误；`overlay/activity/graph` 失败=局部降级条。
- **locale**：`client.js` 的 `inject` 加 `'locale'`（并在 `package.json` `dsh.client.inject` 加 `@deepseek-ai/dsh-client-locale` 排序，实际以 GUI 验证为准）；`ctx.effect(() => ctx.locale.register('dsh-cobweb', {zh, en}), 'dsh-cobweb: locale')`；三处 slot 注册带 `locale:'dsh-cobweb'`（组件收 `t`）；`sidebarRightTabs` 的 `title/guide` 用 `ctx.locale.bind('dsh-cobweb')`。全部可读文案进字典（导航、角色/信任/四态/按钮/提示/能答不能答说明），中英同键；数据内容（标题、正文、`question_key`、`role` 原值）不翻译；`locale/{zh,en}.json` 只更新插件包元数据；测试用 vm + 假 `ctx` 抓 `locale.register` 校验 zh/en 键集相同。
- **令牌**（`viewer/tokens.css`；沿用 `--sb-* ← --dsw-alias-*` 宿主映射与 `body[data-theme="dark"]` 兜底，角色色明暗两套；组件不写字面色值）：新增语义角色色 `--sb-role-{project,case,theory}`（条/点/图例；浅 `#d97706/#059669/#2563eb`，深 `#f59e0b/#10b981/#60a5fa`）、`--sb-role-*-soft`（浅 `rgba(…,.14)`、深 `.16`）、`--sb-role-*-ink`（文字：浅 `#92400e/#065f46/#1e40af`，深 `#fbbf24/#34d399/#93c5fd`，对白/深底 ≥4.5:1，soft 底上仍 ≥5）。信任/状态沿用 `--sb-tier-*`/`--sb-ok|warn|danger|info`；影响 target 的来源色用角色色，role 标签（决定/约束/选项/框架/事后）用中性 chip + 文字，`decisive` 加粗 + 反事实，不用颜色暗示优劣；推断/个人边虚线/点线 + 文字标签。测试断言 `client.js` 无 `#hex`/`rgb`/`hsl` 字面色。
- **当前态**：每处只有一个布尔（`view`、`activeSection`、`caseRef`、`expanded`、`edgeOn`）；样式选择器只读 `[aria-selected="true"]`/`[aria-current="location"]`/`[aria-pressed="true"]`/`[aria-expanded="true"]`，不另设当前 class；`tabIndex` 与 `aria-selected` 同一布尔；五页恰一个 `aria-selected`；`aria-current` 只用于页内跳转/当前区；不把两个 aria 叠在同一元素。页签 `role=tablist`、←/→/Home/End roving；`tabpanel` 带 `aria-labelledby`；切页/进详情把焦点移到页标题/详情标题（`tabindex="-1"`），返回还原到触发行；`Esc` 从详情回列表/关详情（输入框内先清输入）；行用原生 `button`，展开项 `aria-expanded`+`aria-controls`，一次只展开一条；错误 `role=alert`，结果计数 `aria-live="polite"`，加载 `role=status`；目标 ≥24px、焦点环来自令牌；动效只解释状态变化，尊重 `prefers-reduced-motion`。
- **迁移**：① `conversation.view`：`KnowledgeView`→`NetworkView`（`<NetApp layout="full">`），删 iframe/15s nonce/`themeOf`/`api.dashboard`；② `/okf/dash` 路由**保留一版**（旧书签/链接可开；`renderDashboardHtml` 不变，代码注释标 deprecated）；`src/dash.js`、`viewer/dash.*`、`audit/dash-*` 同版保留，下一版与路由、`/okf/lib/dashboard`、`glue-web` 的 dash 断言一起删；③ `/okf/lib` 全部保留（理论页库管理用 `state/show/catalog/act/check/eval`；`ask/concept/dashboard` 留兼容，新页不调）；④ `/okf/sample`、`/okf/viz`、`/cobweb viz` 保留（离线分享不替代关系页）；`/okf/tokens.css` 保留；⑤ 旧硬编码中文全部迁入字典，旧 `概览/检索/源` 标签消失；⑥ 锚点漂移：重写 `client.js` 后同步更新 fixtures/真实决策里指向 `client.js` 的行号锚点（优先 `#symbol`），`test` 与 `cobweb_check` 必须重跑。
- **测试改造**：`test/client-wiring.test.js` 重写——静态断言（模块形状、`inject` 含 locale、5 页、`/okf/net/*`、无 iframe/`/okf/dash?embed`、无字面色、当前态选择器、旧库动作仍在、`x-scribe` 头）+ vm 跑 `factory`/`apply`（假 React/ctx/window）断言 `locale.register` zh/en 键集、slot 的 `locale`/标题、`conversation.view` 不是 iframe；删除 PackRow/AskBox/HealthBar/`VIEWS overview/search/sources` 断言；保留多库、三 slot、`x-scribe`。`test/glue-web.test.js`：路由表加 `/okf/net`；`/okf/lib` 断言保留；`/okf/dash` 断言保留一版（下一版删）；新增 client 不再引用 `/okf/dash`。新增 `test/net-api.test.js`（假 webServer + 临时 state 目录/项目/库/fixtures）：state 解析（explicit/session/default/none/stale）、project 形状与 adoption/consultation 分离、case 作者明示 vs 推断、theory role/时间/版本、search facets/锚点/匹配原因/聚合、graph 默认证据边/开关/contains/截断/path、anchor 切片与越界、overlay 403/校验/只写 overlay/锁、activity（search/open 记、state/project 不记）、重复 GET 不改项目/案例/理论文件。`test/cobweb-*.test.js` 不动（P4 主导）。

## 6. 走查与止损（2–3 名独立评审者；不是验收）
依据：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（本项目上一轮**实测**：审计 0 对比失败、44+80 文字节点、四态 4/4，用户复看仍判「差强人意」；6 卡 + 5 折叠、0 当前态；GUI 根路径 401，侧栏根本没被审计）；`ui-design/cases/案例-启发式评估覆盖不足.md`（单人只发现 20–51%，须多人独立合并）；`ui-design/decisions/界面质量用自动指标加人评审双轨.md`（自动与人评不合成一个分数）。

- **设置**：真实登录 GUI（上一轮证明无头审不到侧栏；若评审者进不了真实 GUI，如实记为未走查，不拿代码走读替代）。夹具用 P1 `fixtures` 装入临时项目/库（`p-3f2a…`、`c-7a3f…`、Carbon `c-5bff…` + sidecar + 含 decisive/constraint/alternatives/outcome 的 `panel-current-state`），再跑一遍旧数据（4 决策多「未记录」）。**数据未记录→记数据缺口，不算 UI 失败**。
- **任务（同一份，独立做，不互相看）**：① 冷启动：凭第一屏说出三块是什么、哪块可写、当前项目是谁。② 找项目方法：项目里有哪些可复用方法/锚点？"当前态样式只经 aria-selected 选择器"在哪个文件/行？它 implements 了哪个案例锚点？③ 找决策依据与 role：为什么选"单一布尔"？哪条是决定（反事实是什么）、哪条是约束？何时决定、版本是当前还是旧版？④ 同问题备选与"更好"：`panel.current_state` 还有哪些做法？哪个更好/在什么条件下更合适？⑤ 理论被当约束：哪条理论被当约束、在哪些决定里、role/时间/版本？打开它算不算影响？⑥ 诚实性：旧决策没有 influences/outcome 时，界面有没有编造或把 `refs` 当影响？"未记录"是否清楚？
- **记录**：每人每题一行 `{结果: 清楚|找到|没找到|误解, 第一眼在哪, 走的入口, 原话, 卡点}`；"清楚"=能复述正确；"找到"=找到了但绕；"误解"=说错（把查阅当采纳、把推断当事实、把无结果说成更优、把相邻当同问题）。不评分、不签字、不产出验收报告/评分卡。
- **判读与止损（诊断，不是闸门）**：合并 2–3 人记录。≥2 人说错"更好/查阅/推断/三类"→先改文案与 IA，不加图；≥2 人找不到方法/依据→改首屏顺序、跳转或检索；仅 1 人没找到→记录为已知代价；同一任务 2–3 人仍分不清三类或找不到方法与依据→砍关系页、保留列表/决策/检索（00 H4）；2–3 人仍覆盖不全，未发现的不等于不存在。**不把"测试全绿/审计全绿/走查没记问题"写成面板可用**；量不到的（视觉层次、信息密度、首次理解）与没走查到的（进不了 GUI）写进结论边界。
- **自动审计的边界**：`tools/audit-ui.mjs`/`a11y-gate.mjs` 只审独立页（`/okf/dash`、`/okf/sample`、`/okf/viz`），审不到登录后的侧栏/会话视图；本方案不新增面板自动审计；自动只做静态接线 + 服务端契约（+ 可选对 `/okf/sample` 回归）。结构指标（当前态唯一、主任务首屏、四态、无字面色、旧动作可达）靠静态断言 + 走查，不靠闸门。

## 7. 落地顺序与可砍项
- **M1（可独立上线，覆盖全部核心问答）**：`/okf/net/{state,project,case,theory,search,anchor}` + overlay POST + activity；角色令牌 + 字典；壳（三色条/五页/选择器/项目切换）；项目页（决策/方法/依据/就绪度/健康 + 让 agent）；案例页；理论页（含库管理）；检索页；`conversation.view` 换原生全宽页（删 iframe）；`/okf/dash` 保留；`test/net-api`/`client-wiring`/`glue-web` 更新；走查任务 ①②③④⑥。**先做原生列表/决策/证据，不做图。**
- **M2**：`/okf/net/graph` + 关系页（项目 ego/分层、证据边默认、引用/推断/个人开关、锚点展开、路径、边清单、overlay 添加/删除边）；走查补 ⑤ 与图相关项。**前提：M1 走查中 ①②③④⑥ 未出现 ≥2 人误解/找不到**；否则先修 M1。
- **M3**：`/okf/dash` 保留期满 → 删路由 + `src/dash.js` + `viewer/dash.*` + `audit/dash-*` + dash 断言 + `/okf/lib/dashboard`（确认无调用后）；`/okf/lib/ask|concept` 去留看旧命令；README/DETAIL 更新（docs owner）。
- **可砍（按先后，均不伤项目网）**：力导向（不做）→ 锚点展开/路径（可砍，边清单仍在）→ **关系页整块**（派生视图；M1 已能答核心问题；`/cobweb viz` 仍可离线看结构）→ overlay 写 UI（`/cobweb link|note` 仍可写，读开关保留）→ 跨项目同问题并排（降级为单项目 + 案例侧，写"只查本机；不完整"）→ `related/same_question` 边（延后）。**不砍**：项目默认 + 三色 + 选择器；项目页决策/影响 role/备选/结果/依据/查阅；案例只读（决定/失败/锚点/对齐明示 vs 推断）；理论被引/role/时间/版本；检索 facet/锚点/匹配原因/问题键聚合；四态/键盘/当前态/令牌/locale；查阅≠采纳与"未记录"文案。
- **避免"审计全绿但人评差"**：走查先于图；首屏只放主任务（决策），管理/健康/就绪度折叠；一层视图，不堆 6 卡 5 折叠；当前态唯一且与 aria 同布尔；先用真实（多「未记录」）数据走一遍，再用夹具看"有数据"的样子；自动化只证明接线/结构；结论写清没量到的部分。

## 8. 库依据（性质与用途）
- `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（**本项目上一轮实测**、人确认）：审计全绿但人评"差强人意"、6 卡+5 折叠、0 当前态、11px/12px 层级差、GUI 401 侧栏未被审计 → 一层视图、决策优先、当前态、走查为主、不拿审计当证明；不照抄其"6 卡"结构。
- `ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`（OSS 案例、人确认）：`isActive` 同布尔驱动视觉类与 `aria-current`；折叠/rail 的 tabIndex=-1 与 100ms 悬停 → 只取"当前态同布尔"；不照搬折叠态移出 Tab 序（面板页签始终可达）。
- `ui-design/cases/案例-GOVUK-功能色令牌迁移.md`（OSS 案例）：功能色角色 + CSS 变量、组件不写字面色 → `--sb-role-*` 语义令牌（明暗两套），组件只引用令牌。
- `ui-design/cases/案例-启发式评估覆盖不足.md`（论文案例）：单人 20–51%、多人独立合并 → 2–3 人独立走查、合并记录，不凭单人下结论。
- `ui-design/cases/案例-仪表盘设计模式语料.md`（论文案例）：单页 61%、分层 49%、导航 76%、overflow 打断对比 → 单页分层、首屏主任务、同问题并排同屏（不跨页对照）。
- `ui-design/blueprints/panel-remake.md`（人确认蓝图、旧项目产物，**只作输入**）：nav 当前态唯一、一层视图、三档层级、四态、色值只从令牌、原动作可达 → 当结构检查清单；**不采纳**其 gate/verify 槽与"双轨验收"；`procedures/按总览-筛选-细节组织面板.md`、`空状态与错误状态给下一步.md`、`视觉编码按感知精度排序.md`（先验）→ 总览→筛选→细节、空/错给下一步、位置/长度优先与颜色只分类（角色色只做条/点/底、不显示 score）；`constraints/焦点必须可见且键盘可达.md`、`decisions/明暗两套主题共用语义令牌.md`、`decisions/界面质量用自动指标加人评审双轨.md` → 焦点环/原生控件/24px、语义令牌明暗共用、自动+人评不合成单一分数；`facts/启发式评估用少量专家覆盖多数问题.md` 仅作多人评审旁证。
- `agent-workflow/facts/纯文本解释的可视化上下文缺失.md`、`decisions/设计空间可视化引导.md`（论文档案/先验）：文本缺执行流/决策点、显式可视化设计空间有助理解 → 支持关系/边证据可视化的方向，但**不证明**本图布局有效；只作"先列表后图"的旁证，不替代走查。
- **库里无关/不采用**：五页/三色/接口 JSON/字段与错误码/走查任务/止损线来自用户要求、00/01 与代码事实；`ui-design` 其余 70+ 条未用于本页；`panel-remake` 的 gate/verify 不采纳。

## 9. 未决（≤3，给默认）
1. **P4 接口定稿与 `src/net/*` 归属**：03 已确认导出 loader 且 `src/net/model.js` + `/okf/net/*` 归 P5；02 已定稿，P5 已按 P2 的 `discoverCases/loadCase/collectTheoryDocs/packDigest` 对齐；P4 未定稿。→ **默认**：P5 写 `src/net/{model,api}.js` 只调 P2/P3/P4 的 loader/纯函数；P4 若只暴露工具 handler，P5 调其内部纯函数（`log:false`）避免双记；P2 无案例影响查询函数，P5 遍历 `discoverCases`+`loadCase` 聚合（12+ 案例可接受）；P2 的 `collectTheoryDocs` 在 2195 条包上每次建索引较慢，实测若 >300ms 再加内存缓存（不建持久索引）；若 lead 把装配并入 P3/P4，则 P5 只保留响应形状与测试。
2. **关系页是否进第一版**：→ **默认** M1 不上（M1 已答核心问答）；M2 在 M1 走查未出现 ≥2 人误解/找不到后上；走查失败先修 IA；关系页可整块砍，不影响项目网。
3. **全宽视图预填 composer**：`conversation.view` 是否稳定收到 `inputActions`、composer 是否处于 plain 模式（`captureInsertion()+insertText()` 才生效）未在真实 GUI 验证；面板侧确定拿不到。→ **默认**：全宽尝试预填，返回 false/抛错/拿不到即退回复制提示词 + notice；面板只复制 + 提示"粘贴到输入框"；**任何情况不自动发送、不调模型**；若不可用，按钮统一为"复制给 agent 的提示词"。
