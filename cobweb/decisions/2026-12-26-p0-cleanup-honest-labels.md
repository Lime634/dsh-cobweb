---
type: Decision
title: P0 清理与诚实重标注：删除未接线旧页，记忆按 24 项恒开/命令用 + 8 项恒开 + 17 项 design（5 候选/12 不做）表述
description: 删除 client.js 中未接线的旧项目/案例/理论/检索页及专用 helper/CSS 并迁移 4 处旧断言；记忆状态改标 24 项已实现·恒开/命令用（无需开关）、8 项恒开不变量/接口（7 I + 1 X）、17 项 design 分 5 后续候选 + 12 本期不做；11 个 WIRED 可拨与 39/35/17 计数不变，不新增开关。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T14:40:52.622Z" }
paths: [ client.js, src/memory/implemented.js, src/memory/panel.js, src/memory/service.js, test/client-wiring.test.js, test/memory-panel.test.js, test/memory-implemented-labels.test.js, docs/plans/12-memory-coverage-v1.md, docs/plans/13-memory-switches-v1.md, docs/plans/15-memory-panel.md, README.md, CHANGELOG.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/stale-docs-and-dead-code.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md" ]
tags: [ decision, cleanup, memory, labels, two-page, p0 ]
question_key: product.p0_cleanup_and_memory_labels
options: [ 保留旧六页死代码与 32 口径，只改文案, 删除未接线旧页并迁移测试，记忆按 24+8/5+12 诚实重标注, 删除旧页但保留 32 口径，仅文档说明 ]
choice: 删除未接线旧页并迁移测试，记忆按 24+8/5+12 诚实重标注
why: 旧页死代码只在拖住 4 处旧断言、增加两套页面并存的误读成本；删除比继续保留“未接线代码”更符合两页现状，且保留设置页复用组件与共享 helper 即可不损功能。记忆的 32 项口径混合了 24 项真实恒开/命令用行为、7 项不变量、1 项接口；17 项 design 也需要区分“后续候选”与“本期不做”，否则用户会误以为 24 项缺开关、12 项即将实现。
decided_at: "2026-12-26T22:45:00+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", role: decisive, effect: 两页决定把旧六页留作未接线代码并注明清理与断言迁移留待后续；本次把该后续落地为删除旧页 + 迁移 4 处测试，两页布局本身不变。, evidence: 该决定正文第 1 条写明旧五页保留为未接线代码、第 5 条写清理与断言迁移留待后续；P0-A 删除 2413–3641 与 3990–4661 行并保留设置页复用组件。, counterfactual: 若两页决定当时直接删除旧页，旧页死代码不会存在，本决定只会剩下记忆标签重标注，而不会有独立的 P0-A 清理项。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", role: constraint, effect: WIRED 仍只有 11 项；24 项已实现 M/O 与 8 项恒开不变量/接口只读、不进控件，17 项 design 只读；不新增开关。, evidence: 该约束规定只有 11 项可被 /memory set 改变运行，其余开关未接线且面板不为其开控件；P0 未改 WIRED_METHODS、状态与运行时行为。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/stale-docs-and-dead-code.md", role: constraint, effect: 旧页与旧 32 口径作为历史处理；当前事实以本决定、P0 后代码与测试为准，不靠保留死代码迎合旧断言。, evidence: 该约束要求旧文档/旧组件作为历史、不当现状；P0 删除死代码并迁移旧断言，而非继续保留旧页。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", role: framing, effect: GET /okf/net/memory 的 controls 新增只读分类字段；原 GET/POST 形状、11 控件、x-scribe/16KB/actor 与写门边界不变。, evidence: 该接口定义面板 GET 的 controls 与记忆运行时边界；P0 只增只读字段与客户端只读区展示，未改 POST 动作与错误映射。 } ]
alternatives: [ { option: 保留旧六页死代码与 32 口径，只改文案, rejected_because: 两套页面继续并存，4 处旧断言继续锁住死代码；32 口径仍混合 24 项真实行为、7 项不变量与 1 项接口，误读成本不降。 }, { option: 删除未接线旧页并迁移测试，记忆按 24+8/5+12 诚实重标注, rejected_because: 选定方案。需同步后端只读字段、客户端计数/标签、测试与文档；旧 locale 键与部分历史文案保留，本次不逐句重写所有历史页。 }, { option: 删除旧页但保留 32 口径，仅文档说明, rejected_because: 代码/面板仍显示 32，用户仍会把 7 项不变量、1 项接口与 24 项恒开行为混为“缺开关”；17 项 design 仍无候选/不做区分。 } ]
outcome: { observed: client.js 由 6593 行删至 4611 行（P0-A 后 4578，P0-B 只读渲染后 4611）；旧四页及专用 helper/CSS 删除，设置页复用组件保留；4 处旧断言迁移后 client-wiring 22/22；全量测试 803/803 通过；面板 GET 下发 24+8 只读清单和 5+12 design 分类；24 项与 17 项仍被 /memory set 拒绝。, numbers: { client_lines_before: "6593", client_lines_after_p0a: "4578", client_lines_after: "4611", tests_pass: "803", wired_switches: "11", implemented: "39", partial: "35", design: "17", implemented_unwired: "24", invariants: "7", interface: "1", design_followup: "5", design_not_doing: "12" }, evidence: test/memory-implemented-labels.test.js（3 项新增）、test/memory-panel.test.js、test/client-wiring.test.js 与全量 node --test test/*.test.js；docs/plans/12 §5.6、13 §10.1、15 与 README/CHANGELOG 同步。 }
---

## 决定

在已完成两页 UI（蛛网/设置）与记忆面板子集之后，做两项清理与诚实化，不改运行时行为：

1. **P0-A 删除未接线旧页**：`client.js` 删除旧 `ProjectPage`、`CaseDetail`、`CasesPage`、`TheoryPage`、`SearchPage` 及其专用 helper（`DecisionCard`、`MethodsList`、`MethodRow`、`EvidenceSection`、`ReadinessSection`、`HealthSection`、`AnchorInline`、`KindTag`、`RoleTag`、`TrustTag`、`shortSha`、`anchorKindLabel`、`basisText`、`trustText`、`ROLE_KEYS`、`ANCHOR_KIND_KEYS`）与专用 CSS；保留 `PackRow`/`LibraryManager`、`MemoryPage`、`WebPage`、`SettingsPage`、`Picker`、`AgentAsk`、`NetApp` 及共享 helper。测试从 4 处旧断言迁移为两页/保留组件口径，不靠保留死代码来保测试。
2. **P0-B 记忆状态诚实重标注**：`implemented.js` 新增并导出只读分类：24 项 M/O 为「已实现·恒开/命令用（无需开关）」，7 项不变量（`WRT-06`、`KNW-01`..`KNW-06`）+ 1 项接口（`CTL-02`）为恒开；17 项 design 分 5 项后续候选（`CAP-03`、`IMP-02`、`CAP-04`、`LIF-05`、`RET-03`）与 12 项本期不做。`panel.js` 的 GET `controls` 下发这些只读清单与标签；客户端只读区按 11 + 24 + 8 + 31 + 17 = 91 展示，不再把 32 项统称“已实现未接线”。
3. **不新增开关、不改行为**：`WIRED_METHODS` 仍 11 项且顺序不变；`/memory set` 仍拒绝 24 项与 17 项 design；状态计数仍 `{implemented:39, partial:35, design:17}`；`/memory` 命令与 `memory_*` 工具行为不变；`cobweb_*`、`/cobweb`、库/案例/理论保留。

## 为什么

两页 UI 决定把旧五页“保留为未接线代码、清理与断言迁移留待后续”；这些死代码仍被 4 处旧断言依赖，且 `client.js` 长期承载两套页面，后续改动难判断哪套是现状。记忆方面，原“32 个 implemented 未接线”把 24 项真实恒开/命令可用行为、7 项不变量与 1 项接口混在一起，又未区分 17 项 design 中哪些是后续候选、哪些明确不做，容易把“设计/未做”读成“快要做”或把恒开行为读成“缺开关”。

## 影响

- 「旧六页/旧组件保留为未接线代码」「32 个已实现未接线」是历史口径；两页决定正文中该部分由本决定取代，其余两页布局、条目页、搜索按需分页等决定继续有效。
- `stale-docs-and-dead-code` 的“旧文档不当现状”仍适用：architecture/overview/views/http-and-panel 等历史段落若仍写六页或 32，以本决定与 P0 后的代码/文档为准；后续可逐处收敛，不一次性重写历史。
- 24 项与 8 项恒开是对已实现行为的分类，不是新功能；12 项“本期不做”不等于删除注册表、数据或既有通道（`PRJ-04` 项目指令/规则仍走项目/OKF，`DEC-07` 仍走 `cobweb/`）。
- 项目版本文档 12/13/15、README、CHANGELOG 已同步 P0 口径；测试 803 通过（原 800 + 新增 3 项标签口径测试）。

## 已知边界

- 本次不重写 `/okf/entry`、不恢复旧页 UI、不改 `/okf/net` 接口形状；旧 locale 键与部分历史文案保留（不使用的键不等于现状）。
- 24 项只读清单来自 `implemented.js` 与 `/memory status --json`；面板只给计数/ID 清单/说明，不逐项展开长 note。
- 来源：`test/memory-implemented-labels.test.js`、`test/memory-panel.test.js`、`test/client-wiring.test.js`；`docs/plans/12-memory-coverage-v1.md` §5.6 与 `docs/plans/13-memory-switches-v1.md` §10.1。
