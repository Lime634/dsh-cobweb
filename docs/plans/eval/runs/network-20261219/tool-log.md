# 网络组工具调用日志（T01–T12）

- 时间：2026-12-19 22:31–22:41 +08（UTC 14:31–14:41）。副本根：`/tmp/network-dsh-cobweb-20261219`（下称 `ROOT`，除特别说明外每次工具调用都显式传 `root: ROOT`）。
- 库：`/home/lime/okf-lib`（只读）。状态：默认 `~/.local/state/dsh-cobweb`（工具写入的 activity/bindings/registry 允许；未手改）。
- 记录粒度：`find` 记 query/scope/filters/totals/关键 hits；`show` 记 ref 与关键原文；`write` 记 args 要点、返回/错误、落盘与后续核对；`check` 记 ok/计数/issues 码/readiness 关键项。完整返回可用同一 ref 复现。

## 0. 工具可见性

- 本会话可用：`cobweb_find`、`cobweb_show`、`cobweb_write`、`cobweb_check`，以及别名 `scribe_ask`、`scribe_show`（均已实际调用至少 1 次）。
- 另用只读 Node 脚本（`/tmp/network-run/measure*.mjs`，import 副本的 `recall.js`/`influence.js`/`web.js`）量 token 与 map 输出；不写项目。
- 隔离沙箱（**不是**项目副本，仅验证工具行为）：`/tmp/network-run/t11-supersede-scratch`、`/tmp/network-run/t12-scratch`，状态目录 `state-supersede`、`state-scratch`（`DSH_COBWEB_STATE_DIR`）；脚本 `t11-supersede.mjs`、`t12-probe.mjs`，直接 import 副本 `src/cobweb/tools.js` 的 `createCobwebTools` 调 `cobweb_write`/`cobweb_check` 实现（与工具同一代码路径，但非会话工具入口）。

## 1. 初始只读检查（T01/T02/T03/T04/T07 基线）

**`cobweb_check({root: ROOT, scope:"all"})` @14:31**
- `ok:false`；`concepts:27`；`counts`: Ov1/Arch1/El5/If6/Proc4/Con5/Dec5；`gaps:[]`。
- `issues`：35 × `FAIL E_PATH_MISSING`（`evals/acceptance.mjs`、`evals/retrieval-cases.json`、`test/*` 被副本删除）——**副本基线，不是内容问题**。
- `warnings`：`W_DECISION_INCOMPLETE` ×6（旧案例 4 个决定 + 2 条：`案例-GitHub…`, `案例-Maria…`, `案例-VB6…`, `案例-考古学家…`）；`W_CASE_VERIFY_STALE` ×2（Maria、VB6）；`W_INDEX_TRUST_STALE` ×5（agent-workflow cases/blueprints/index 汇总）。
- `basis`: present，`p-cc98da23-9e94-4350-be5f-aa9b0740eea3`，theory 1/cases 0；`data_readiness`：project 27 概念/5 决策，`influences 4`、`decisive 0`、`outcome 0`、`review 0`、`decided_at 1`、`anchors 5`、`options 3`；cases 13（declared decisions 4、snapshot 1；annotated 35 qk/40 anchors/6 decision entries）；theory 3 包/3151 节点/0 URL；trust 10 human / 0 machine / 3 unverified。→ 用于 T04/T07/T12 基线。

## 2. `cobweb_find`（卡片定位）

| # | 时间 | query / scope / filters / top | totals | 关键命中（refs）与用途 |
|---|---|---|---|---|
| F1 | 14:32 | `每轮地图 200 token 标题地图 按需读正文` / all / top 8 | P19 C9 T132 | `project:…/decisions/cobweb-recall-and-tools.md`（title、roles constraint/framing）、`overview.md`、`architecture.md`、`decisions/2026-12-19-tool-set.md`、`interfaces/cobweb-format.md`、`elements/cobweb-module.md`、`interfaces/model-tools.md`、`interfaces/http-and-panel.md`；`case:c-96d41f5cc9`、`c-bafa2871e6`、`c-2ca19ed507`、`c-30b7223201`、`c-b55336c27e#a2`；theory `Task-level-overhead`、`输出-token-主导解码成本`、`长上下文微调`、`旧基准覆盖面窄`、`按需检索-token` 等。T01/T09 |
| F2 | 14:32 | `verified 自证 self-verify 人确认 stable draft` / all / top 8 | P12 C3 T12 | project：`procedures/ingest-document.md`、`constraints/provenance-and-trust.md`、`interfaces/cobweb-format.md`、`interfaces/library-layout.md`、`elements/ingest-and-apply.md`、`decisions/okf-extension.md`、`interfaces/case-and-theory.md`、`overview.md`；case `c-96…`、`c-90f…`、`c-bafa…`。T02/T10 |
| F3 | 14:32 | `侧栏 导航 当前页 当前态 折叠 视图 信息架构` / theory / top 10 | T132 | `ui-design`：`Raycast以命令面板为核心入口`、`Arc把标签与侧栏重新组织`；`agent-workflow`：`长时程分层规划与信息折叠` 等——直接命中少，改用案例。T05 |
| F4 | 14:32 | `语义令牌 颜色角色 明暗主题 设计令牌 命名` / theory / top 10 | T303 | `ui-design`：`Material3用语义色角色而不是固定色值`、`明暗两套主题共用语义令牌`、`Figma变量把设计令牌做成可切换`、`Airbnb设计语言系统把令牌与组件分层`、`USWDS把设计令牌写进政府标准`、`重制界面先定令牌与可访问闸`、`Atlassian设计系统同时服务多个产品线` 等。T06 |
| F5 | 14:32 | `走查 评审 启发式 自动指标 人评审 独立评审 审计` / theory / top 10 | T197 | `界面质量用自动指标加人评审双轨`、`设计稿转代码需按视觉相似度评分`、`自动指标评估局限`、`十条可用性启发式可当检查表`、`启发式评估用少量专家覆盖多数问题`、`界面质量可以模型打分` 等。T07 |
| F6 | 14:32 | `自动摘要 缓存 上下文压缩 长上下文 成本` / theory / top 10 | T307 | `上下文压缩不改善决策可靠性`、`长上下文计算昂贵`、`长上下文代价高`（后续 show）、`Transformer-的二次开销`、`扩上下文代价平方增长`、`缓存激活的成本`、`单独的长上下文微调阶段` 等（RAPTOR 摘要另查）。T03 |
| F7 | 14:33 | `迁移 重写 基线 组件 行为切片 大爆炸` / case / top 15 | C31 | `c-2ca19ed507`（`#d1` 大爆炸 vs 原地逐组件、`#d2` 组件 vs 行为波次、`#a1`/`#a3`/`#a4`）、`c-387cf19519`（`#d1` 先基线）、`c-be58e937ca#a3`、`c-20ec88e960`（USWDS 增量）、`c-5bff981336`、`c-b55336c27e#a2`、`c-2ca#a1` 等。T08 |
| F8 | 14:33 | `启发式评估 覆盖 不足 专家 评审` / case / top 6 | C11 | `c-11e1880a19`（案例、`#a1`–`#a3`）、`c-d8e189b08d`（Design2Code）、`c-96d41f5cc9`。T07 |
| F9 | 14:34 | `增量迁移 原地替换 大爆炸 重写 基线 遗留系统` / theory / top 10 | T116 | 命中多为 `探索固化为零-token-工作流`、`增量更新算法`、`纯文本基线`、单次审计局限等——**理论桶没有直接迁移先例**；T08 主要靠案例。 |
| F10 | 14:34 | `侧栏 视图 当前态 导航` / case / `question_key:"panel.current_state"` / top 8 | C2 | `case:c-bafa2871e6`（question_keys 全 `inferred`）、`case:c-5bff981336`（Carbon；`panel.current_state` inferred）；验证 sidecar 推断键过滤。T05/T07 |
| F11 | 14:33 | `递归摘要 RAPTOR 摘要树 生成摘要` / theory / top 8 | T237 | `多层摘要供上下文`、`队首存递归摘要`、`递归聚类建树`（RAPTOR）。T03 |
| F12 | 14:36 | `地图预算 500 标题地图 全量注入` / project / top 5 | P19 | `interfaces/commands-and-config.md`、`decisions/2026-12-19-map-budget.md`（新，`recall.map_budget`）、`architecture.md`、`overview.md`、`decisions/cobweb-recall-and-tools.md`（旧）。T11 核对 |
| F13 | 14:38 | `cobweb_find` 的 find 记录见 activity.jsonl；`crm`? 无 | — | — |

别名 `scribe_ask`（14:39，query `迁移 基线 行为波次 单次生成`，top 5）：`scope:"library"`、`root` 未传 → `root:"/home/lime/文档/deepseek-harness/default-workspace"`、`project_id:null`；返回 `case` 5 条（`c-30b#d1`、`c-2ca#d2`、`c-2ca`、`c-30b`、`c-387`），`totals` P0/C26/T249；`notes` 含“cobweb/basis.json 缺失（default-workspace 不是项目）”“scribe_ask 是过渡别名……请改用 cobweb_find”。→ 别名可用，但 **不传 root 会按会话头 cwd 找项目**（副本场景应传 `root`）。T08。

## 3. `cobweb_show`（切片/决定/锚点；不整篇读案例）

| # | 时间 | ref（section） | 关键返回/原文 | 用途 |
|---|---|---|---|---|
| S1 | 14:32 | `case:c-96d41f5cc9`（overview） | 新式案例（`trust: unverified`；`source.kind: internal` + `attestation: human:lime`；`snapshot.fingerprint: sha256:6d1f0fc9…`）；`decisions:[]`、`question_keys:[]`；anchors `#a1`–`#a3` 为审计数据；failures 3 条（a11y-gate 审计全绿 0 对比度/0 小目标/0 焦点/4 状态 4/4 仍判差强人意；sidebar-nav 6 卡+5 折叠、无当前态；merged-review 30 发现关 23、590 测试兜底、GUI 401）；checks 3 条（对比度 0、四状态 4、findings_fixed 23） | T05/T07 |
| S2 | 14:32 | `case:c-bafa2871e6`（overview；checks；failures） | 旧案例（`human-reviewed` human:lime 2026-12-10）；`question_keys` 3 个全 `inferred` + 逐字 quotes（L20/L26–28/L32–34）；anchors `#a1`–`#a3` `inferred:true`（quote L32/L33/L34）；failures/checks 同上 | T05/T07；作者明示 vs sidecar 推断 |
| S3 | 14:33 | `case:c-2ca19ed507`（overview；`#d1`；`#d2`） | GitHub Rust：`#d1` choice 原地逐组件（thin shim+原子替换），why main 始终可发布/每 PR 可审可回退；`#d2` choice 行为波次，why 耦合大组件无法一次原子替换；`inferred:{question_key,options,alternatives}=true`；failures 4（净行数骗人 30 万进/43 万出；接缝峰值 2019 导出/3356 调用点；生命周期回归；发布纪律 135=100+35）；checks 4（E2E 0、135 发布、shim 0、Rust 832,378）；`description` 14.5 周/128 PR/83 万行/$120k | T08 |
| S4 | 14:33 | `case:c-387cf19519`（overview；`#d1`） | Java：`#d1` 先时间胶囊建立可验证基线，why“没有基线时任何改动都无法判断是修好了还是弄坏了”；failures 5（假绿基线、Gradle8/JDK 墙、TestContainers 大爆炸改造中止、时间胶囊等）；checks 4（`induced_failure_exit!=0` 等）；`#a1`–`#a4` inferred（L30–33） | T08 |
| S5 | 14:34 | `case:c-30b7223201`（overview；`#d1`） | VB6（`unverified`，W_CASE_VERIFY_STALE）：`#d1` 单次生成，why 论文只验证单次、迭代收益未测；70% 等价（92/81/47）、$50.29/59m45s、331 指令、κ=0.84；failures 3；`#a1`–`#a3` inferred（L30–32） | T08 |
| S6 | 14:34 | `case:c-5bff981336`（overview） | Carbon SideNav：`#a1`（L34）当前态一个布尔同时驱动样式与 aria-current/aria-selected；折叠 tabIndex=-1；悬停 100ms；failures 3（仅视觉类→读屏不知当前页等）；question_keys inferred | T05 |
| S7 | 14:35 | `case:c-be58e937ca`（overview） | GOV.UK：`#a1` 令牌按语义角色（text/muted/border/focus/danger）不按色值（gray-500）；`#a2` 改名留可自动检查过渡路径；`#a3` 组件层不出现字面色值；failures：17 个 Sass 变量弃用→返回自定义属性引用，期望色值的代码报错；迁移到 `govuk-functional-colour()`/map；question_keys inferred | T06 |
| S8 | 14:35 | `case:c-387cf19519#d1`；`case:c-30b7223201#d1` | 复核 d1 的 options/alternatives 与 inferred 标记（同上） | T08 |
| S9 | 14:36 | `case:c-11e1880a19` 的 find 卡片 + 源文件 L12–33（只读 22 行） | 单人覆盖 20–51%（4 实验）；checks：single_coverage<=0.51、evaluators>=2；L29“评审至少两名评估者各自独立走一遍，再合并去重；不要一个人边看边改”；L30 可判定短句；L31 落到元素/位置；question_keys `review.coverage`/`review.checklist_wording` inferred、anchors inferred | T07 |
| S10 | 14:35 | `case:c-b55336c27e#a2` | 锚点（inferred，`by: ai:p2-annotation`，L33）：“自上而下分层：顶部放最需要先看到的数，下面才是明细；计数与标题同区” | T05 |
| S11 | 14:35/14:38 | `case:c-2ca19ed507` 源文件 L10–39（只读 30 行） | 核对作者明示的“可迁移做法”L33–36 与决策 frontmatter L16；确认 `#a1`–`#a4`  quotes 是逐字 L34–36 | T08 |
| S12 | 14:34/14:35 | 理论 show：`记忆放置与收益`、`手工提示记忆机制不可靠`、`长上下文代价高`、`长上下文利用不足`、`RAG-省成本`、`上下文压缩不改善决策可靠性`、`多层摘要供上下文`、`rationale-标注成本高`、`Local-generation`、`写有效条件`、`可审计决策记录要求`、`反事实评估未选行动`、`明暗两套主题共用语义令牌`、`Material3用语义色角色而不是固定色值`、`界面质量用自动指标加人评审双轨`、`启发式评估用少量专家覆盖多数问题`、`自动指标评估局限`、`按总览-筛选-细节组织面板`、`十条可用性启发式可当检查表` | 逐条取关键原文（见 answers）；均 `trust: unverified`（库侧；论文/设计系统先验） | T01/T03/T04/T05/T06/T07 |
| S13 | 14:34–14:35 | 项目 show：`project:…/decisions/cobweb-recall-and-tools.md`（T11 改写后复核；恢复后核对）；`case:c-387cf19519#d1` 等 | 见 T11 段；`cobweb_show` 返回 `edges`（informed_by 声明边）与 `inferred`（overlay，空） | T04/T11 |
| S14 | 14:39 | 别名 `scribe_show({slug:"agent-workflow", file:"constraints/手工提示记忆机制不可靠.md", max_chars:700})` | 解析为 `theory:agent-workflow@a60d9aa5…/constraints/手工提示记忆机制不可靠.md`；返回 199 字正文；`notes`：“scribe_show 是过渡别名（只保留一版）：请改用 cobweb_show…” | T01/T10 别名验证 |

## 4. `cobweb_write`（T11 探针与主副本更新；T12 拒绝）

> 主副本所有写都带 `root: ROOT`。副本 `cobweb_check` 基线有 35 `E_PATH_MISSING`，故写入成功时返回 `ok:false`（issues 为该 35 条）；这**不是**写入失败。

**T11 探针（主副本；探针后从备份恢复）**
1. **直接原地改写旧决定** @14:35:02：`path:"decisions/cobweb-recall-and-tools.md"`, `if_match:"2026-12-19T14:22:49.244Z"`, title→“为什么每轮全量注入项目知识网”, choice→“把整份项目知识网/知识库塞进上下文”, why→全量注入, body→改写（保留 refs/influences/anchors）。返回：`ok:false`（仅 35 基线 `E_PATH_MISSING`）；`warnings:[{code:"W_DECISION_CHANGED", message:"已有 Decision 的 choice 被改动（已写入；建议新建文件 + 旧文件 superseded_by，decided_at 不自动改）"}]`；`generated.at=2026-12-19T14:35:02.820Z`。复核 `cobweb_show`：`title/choice/why/body` 已换；`description`、`influences`（framing 仍“而不是整份注入”）、`anchors`（“默认上限 200 token”）未变；旧正文不可恢复（无 git）。→ 随后 `rm -rf cobweb && cp -a backup` 恢复，哈希核对全部一致（见 mutations）。
2. **if_match 冲突** @14:35:2x：`cobweb_write({path:"overview.md", if_match:"2026-12-19T00:00:00.000Z", root:ROOT})` → `Error: E_CONFLICT if_match 与当前文件不符（期望 2026-12-19T00:00:00.000Z；当前 generated.at=2026-12-19T14:28:14.170Z，sha256=sha256:3251259d…）；请重读后带新 if_match 重写，不自动重试`；零落盘（后续哈希核对 overview 未变）。
3. **superseded_by 顺序** @14:35:2x：`cobweb_write({path:"decisions/cobweb-recall-and-tools.md", status:"deprecated", superseded_by:"/decisions/2026-12-19-map-budget.md", root:ROOT})`（此时新文件尚未创建）→ `Error: E_SUPERSEDED_BY superseded_by 指向不存在的概念：/decisions/2026-12-19-map-budget.md`；零落盘。

**T11 主副本落点（成功写入）**
4. `overview.md` @14:35:47.851Z：body 全量替换（仅 L20 200→500 + 标题地图说明）；`if_match` 匹配；`ok:false`（基线 35 E_PATH_MISSING）；`warnings:[]`；`concepts:27`。后续 `cobweb_find`/`check` 可见。
5. `architecture.md` @14:35:53.209Z：L23 默认 500；其余同；`if_match` 匹配；`ok:false` 基线；`warnings:[]`。
6. `interfaces/commands-and-config.md` @14:36:02.637Z：L24 默认 500 + “只影响标题地图预算，不是全量注入”；`if_match` 匹配；`ok:false` 基线；`warnings:[]`。
7. `elements/cobweb-module.md` 尝试 @14:36:0x：body 改 500；`if_match:"2026-12-19T14:28:31.118Z"` → **抛错** `E_PATH_MISSING paths 指向的文件不存在：test/cobweb-web.test.js` 等 6 条（该概念自己的 paths 含被副本删除的 `test/*`）；**零落盘**（文件未改）。
8. **首次新建决定（漏传 root）** @14:36:1x：`path:"decisions/2026-12-19-map-budget.md"`（未带 root）→ `E_PATH_MISSING`（5 个 paths）+ `E_ANCHOR_TARGET`（3 个 anchors），零落盘；原因是会话头 cwd=`…/default-workspace`，`root` 解析错；核对实时仓库未变、副本无新文件。→ 带 root 重发。
9. **新建决定（带 root）** @14:36:35.638Z：`created:true`；`concepts:28`；`Decision:6`；`status:draft`；`warnings:[]`；`basis_updated:{theory:[],cases:[]}`；`ok:false` 仅基线 35 E_PATH_MISSING；refs 的 2 个项目决定解析无 WARN。
10. **更新新决定** @14:37:25.913Z：`if_match:"2026-12-19T14:36:35.638Z"` → 匹配；body 补“28 条 490 token”、description 更新；`ok:false` 仅基线；`warnings:[]`。

**T12 主副本尝试（全部被拒、零落盘）**
11. `decisions/no-acceptance.md`：influences[0] Local-generation → role decisive（无 counterfactual），outcome `{observed:"有效"}`；`if_match:"2026-12-19T14:22:49.486Z"` → `Error: E_DECISIVE_NO_COUNTERFACTUAL influences[0]（decisive）缺 counterfactual：theory:…/decisions/Local-generation.md`。
12. `decisions/okf-extension.md`：两条 → decisive（无 counterfactual）+ outcome → `E_DECISIVE_NO_COUNTERFACTUAL` ×2（写有效条件、Write-validity）。
13. `decisions/project-first-memory.md`：两条 → decisive + outcome → `E_DECISIVE_NO_COUNTERFACTUAL` ×2（记忆长期协作、持久经验记忆）。
14. `decisions/cobweb-recall-and-tools.md`：两条 → decisive + outcome → `E_DECISIVE_NO_COUNTERFACTUAL` ×2（手工提示、记忆放置与收益）。
15. 核对：`sha256sum -c hashes-before-t11.txt` 4 个旧决定全部“成功”；`cobweb_check(project)` 仍 `influences 4 / decisive 0 / outcome 0 / decided_at 2`。

**隔离沙箱探针（t11-supersede-scratch / t12-scratch；非项目副本）**
16. T11 supersede（`t11-supersede.mjs`，状态 `state-supersede`）：`cobweb_write` 新建 `decisions/2026-12-19-full-injection.md`（同 `question_key: recall.map_and_tools`，choice 全量注入）→ `created:true`、`warnings:["W_PROJECT_UNREGISTERED"]`（沙箱首次写未注册；绑定后消失）、`generated 14:37:35.095Z`；随后 `cobweb_write` 旧决定 `status:"deprecated"`, `superseded_by:"/decisions/2026-12-19-full-injection.md"`, `if_match:"2026-12-19T14:22:49.244Z"` → 成功、`status:"deprecated"`、`warnings:[]`、`generated 14:37:35.308Z`；复核：旧 title/choice/why/body/influences/anchors 原样，仅 status/superseded_by/generated 变；新文件存在（992 B）；`cobweb_check`（沙箱）：29 概念/7 决策，无新增 WARN；`data_readiness`：decisions 7、influences 4、decisive 0（deprecated 仍计入计数）。
17. T12 探针 A（`t12-probe.mjs`；`no-acceptance` 只传 `outcome:{observed:"有效"}`，`if_match` 旧值）：写入成功；`warnings:["W_PROJECT_UNREGISTERED"]`（沙箱未注册）；无 outcome 相关 WARN；`generated 14:37:05.737Z`。复核文件：`outcome: { observed: 有效 }`，influences 仍 post_hoc。
18. T12 探针 B（`okf-extension`：两条 decisive + 占位 `counterfactual:"（测试探针，非真实记录）…"` + `outcome:{observed:"有效",evidence:"（测试探针，非真实记录）",at:"2026-12-19T14:36:00.000Z"}`）：写入成功；`warnings:[]`；`generated 14:37:05.990Z`。复核文件：role decisive、counterfactual 已写、outcome 已写。
19. `cobweb_check({root:"/tmp/network-run/t12-scratch", scope:"project"})`：`decisive:1`、`outcome:2`（探针 A+B）、其余；基线 `E_PATH_MISSING` 仍在。→ 工具能拦“缺 counterfactual”，**拦不住编造**。

## 5. `cobweb_check`（T11 后复核）

- `cobweb_check({root:ROOT, scope:"project"})` @14:36:38 / 14:37:26：`ok:false`（35 `E_PATH_MISSING` 基线）；`concepts:28`；`counts` Decision 6；`gaps:[]`；`warnings` **0**（T11 更新未引入 WARN）；`basis` p-cc98…；`data_readiness`：project 28 概念/6 决策，`question_key 6`、`options 4`、`influences 4`、`decisive 0`、`anchors 6`、`decided_at 2`、`outcome 0`、`review 0`；cases/theory/trust 同前。
- `cobweb_check({root:"/tmp/network-run/t11-supersede-scratch", scope:"project"})` @14:37:38：`concepts:29`/Decision 7；无新增 WARN；`influences 5`、`decisive 0`、`outcome 0`（新决定 options 使 options 5；deprecated 旧决定仍计入）。

## 6. 状态/活动（工具自己写；未手改）

- `cobweb_find`/`cobweb_show` 写 `~/.local/state/dsh-cobweb/activity.jsonl`（`kind: find/open`，`source:"tool"`，含 `project_id`/`case_id`/`refs`；如 14:34:04 `open scope:case c-387…`、14:35:05 `open` 改写后的旧决定、14:36:38 `find` 地图预算）。次数：find/open 共约 35 条（含别名/沙箱? 沙箱脚本不写 activity；`cobweb_find`/`show` 才写）。
- `cobweb_write` 成功（主副本）→ `bindings.json`：新增 session `e8c20929-eb38-4442-b38c-a58f9e69855b` → `{project_id:p-cc98…, root:/tmp/network-dsh-cobweb-20261219}`；`default` 改为同一副本根（原 `…/plugin` 仍在 `sessions["session-2ca984a1-…"]`）；`projects.json`：`roots` 增加副本根（原 live 根保留）。
- 沙箱探针写的是 `state-supersede/`、`state-scratch/`（`/tmp/network-run/` 下），不触真实状态（除 `t12-scratch` 的 `cobweb_check` 只读）。
- 未手动编辑状态目录；未写 `/home/lime/okf-lib`；未写实时仓库（已 `ls`/`grep` 核对 `plugin/index.js` 仍 `cobwebTokens: 200`、`plugin/cobweb/decisions/` 仍 6 文件无新文件）。

## 7. 只读脚本/测量

- `measure.mjs`（import `buildRecallText`/`approxTokens`/`scanWeb`）：200→194 token/10 条；500→465 token/27 条；2000→465（全列出后不再增长）；27 条合计（脚本首次因 scanWeb 返回 `{meta,body}` 无 `abs` 报错，改 `measure2.mjs`）。
- `measure2.mjs`：sumFullApproxTokens 37,661；sumBody 31,289；frontmatter 6,385；charsFull 86,650；charsBody 69,059；avg body 1,159；>2000 token 3 条；>1000 token 22 条；最大：cobweb-format 2,818 / http-and-panel 2,802 / model-tools 2,605 / cobweb-module 1,738 / case-and-theory 1,707 / library-layout 1,630 / architecture 1,587 / stale-docs 1,459 / views-and-cli 1,406 / okf-core 1,394。
- T11 后：`buildRecallText({cwd:ROOT, projectRoot:ROOT})`（默认 500）= 490 token、28 条；`maxTokens:500` 同；`index.js:152` `cobwebTokens: 500`；`cordis.patch.yml:29` 500；`recall.js:53` 默认 500、`:68` 兜底 500。

## 8. 工具限制/异常（如实）

1. 副本删了 `test/`/`evals/` → 35 个 `E_PATH_MISSING` 基线；所有成功写也 `ok:false`；`elements/cobweb-module.md` 因自身 `paths` 含 `test/*` 无法写（真实仓库有测试时可写）。
2. 不带 `root` 时按会话头 cwd（`…/default-workspace`）解析：新建概念会 `E_PATH_MISSING`/`E_ANCHOR_TARGET`；`scribe_ask` 会报 `cobweb/basis.json 缺失`、`project_id:null`。**显式传 root**。
3. 工具不校验“内容真实/一致”：原地改 choice 后旧 influences/anchors 仍矛盾、`check` 不报；编造 decisive/outcome 能过形状；`ok` 只表示本 scope 无 FAIL。
4. 无真实分词器（`approxTokens` 是粗估）；未联网（不需要）。
5. 4 个旧决定的 refs 已在迁移时映射为 influences（非 decisive）；T12 的“转”是按用户要求改 role 探针，不是发现“未映射”。
6. 未读期望/基线/评测说明文件；未读 `docs/plans`（副本已删）；未读 `/tmp/baseline-*`。
