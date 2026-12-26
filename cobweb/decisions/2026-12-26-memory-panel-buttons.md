---
type: Decision
title: 记忆面板按键：在现有面板加第 6 页「记忆」与专用 /okf/net/memory 子集，只拨 11 个 WIRED
description: （已弃用；2026-12-26 页面位置由“两页 UI（蛛网/设置）与按需条目 HTML 页”取代；/okf/net/memory 子集与 11 个 WIRED 控件仍有效）在现有网络面板加第 6 页「记忆」，用面板专用 GET/POST /okf/net/memory 提供总闸/5 预设/11 个 WIRED/会话模式/候选通过-忽略/只读状态；未接线 partial（31）与 design（17）只读无按钮，32 个 implemented 未接线无开关；不新增模型工具/批准入口，不做通用 HTTP/RPC/91 项全量设置页。
status: deprecated
superseded_by: /decisions/2026-12-26-two-page-web-ui.md
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T09:30:47.747Z" }
paths: [ src/memory/panel.js, src/net/api.js, client.js, index.js, src/memory/service.js, src/memory/implemented.js, docs/plans/15-memory-panel.md, test/memory-panel.test.js, test/client-wiring.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/memory-module.md" ]
tags: [ decision, memory, panel, switches, no-fake-switches ]
question_key: memory.panel_buttons
options: [ 在现有网络面板加第 6 页「记忆」+ 面板专用 /okf/net/memory，只提供总闸/5 预设/11 个 WIRED/会话模式/候选确认/只读状态, 继续只用 /memory 命令，不做面板入口, 做完整 91/80 设置页 + 通用记忆 HTTP/RPC 管理 API, 让模型通过工具或命令代操作开关与批准，不加人的面板入口 ]
choice: 在现有网络面板加第 6 页「记忆」+ 面板专用 /okf/net/memory，只提供总闸/5 预设/11 个 WIRED/会话模式/候选确认/只读状态
why: 首期运行时已经有 11 个可单独拨的 WIRED 方法、5 个预设与候选/人确认，但入口只有 `/memory` 命令：开关、当前值、未接线与 design 的缺口只能靠敲命令和读 `status` 才能看见，人确认也容易与模型行为混在一起。设置既然是功能的可选化，就需要一个能直接看到「现在是什么、能拨什么、拨了有什么后果、哪些还不能拨」的界面。把面板做成第 6 页并走专用 `/okf/net/memory`，可以复用 service 的写门/人确认/审计/notices，不另建一套；只有 11 个 WIRED 有控件、其余只读，才能避免把 32 个未接线 implemented、31 个未接线 partial 和 17 个 design 做成假开关。通用 HTTP/RPC 与 91/80 项全量设置页还要处理多用户/远程鉴权/CSRF 和大量不可拨项，首期不铺开；模型工具没有 `verified`/`status`/actor，批准仍只由人发生，不新增模型入口。
decided_at: "2026-12-26T16:20:00+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", role: constraint, effect: 面板要展示基线/预设/可拨项与当前值，让设置作为功能可选化可见、可点；未实现/高风险不假开, evidence: 该决定要求能力开关、可选项、预设、自定义四层，未实现项不显示为可开；首期已有 5 预设与 11 个可拨项，但只有 /memory 命令入口 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", role: constraint, effect: 面板控件只渲染 11 个 WIRED；未接线/design 只读无按钮；WRT-01/INJ-06/LIF-01 在面板侧补校且不绕写门, evidence: "该约束限定可拨=WIRED 11、未接线 set 拒绝、预设差异进 pending:unwired；面板不能把行为存在写成开关可开" }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", role: framing, effect: 复用首期运行时、service 写门、人确认、审计与 notices；面板只补入口与展示，不另建第二套写门, evidence: 该决定已落 91 项注册表、6 个 memory_*、/memory、候选→人确认与默认关的注入/捕获，并明确把面板/HTTP 留待后续 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", role: constraint, effect: 只做面板专用子集；不做通用记忆 HTTP/RPC、91/80 全量设置页；不设验收，未实现/未接线如实只读展示, evidence: 该约束要求设计不等于实现、未实现不显示为可开、不设验收；记忆多数 M/O、完整设置页与通用 API 仍是设计 } ]
alternatives: [ { option: 继续只用 /memory 命令，不做面板入口, rejected_because: 11 个可拨项、当前值与 31 个未接线 partial / 17 个 design 的缺口不可见，人确认也只能手敲；但保留命令为另一入口。 }, { option: 做完整 91/80 设置页 + 通用记忆 HTTP/RPC 管理 API, rejected_because: 91 项中 32 个 implemented 未接线、31 个 partial 未接线、17 个 design 不能真拨，全量页必然出现假控件；通用 API 还缺多用户/远程鉴权/CSRF，首期不铺开。 }, { option: 让模型通过工具或命令代操作开关与批准，不加人的面板入口, rejected_because: 模型工具没有 verified/status/actor，批准只能人；开关若由模型代操作，人难以看见当前值与后果。不新增模型入口。 }, { option: 把 OKF 原开关并入记忆页, rejected_because: OKF 原开关（cobwebRecall/cobwebTokens/map/subagentHints/库 recall）独立生效、CORE-10 不属于记忆清单；并入会扩大范围并混淆两套开关。 } ]
outcome: { observed: 第 6 页「记忆」与面板专用 GET/POST /okf/net/memory 已落地；11 个 WIRED 有控件，31 未接线 partial + 17 design 只读逐项，32 implemented 未接线只计数；独立复核无 blocker；S2 假 diff 已修（INJ-06 只比较有效两键），N1/N2/N5 已修；3081 干净启动走查可逆并恢复默认；3080 旧进程未重启。未做：面板组件执行测试入库、S1 值域收紧、真实候选通过/忽略、多用户/CSRF。, numbers: { methods: "91", wired_switches: "11", implemented: "39", partial: "35", design: "17", implemented_unwired: "32", partial_unwired: "31", test_files: "89", tests: "783" }, evidence: docs/plans/15-memory-panel.md §5；src/memory/panel.js、src/memory/config.js、src/memory/implemented.js、client.js；test/memory-panel.test.js（14 项）、test/client-wiring.test.js（21 项）；node --test test/*.test.js（89 文件/783 项）；3081 干净启动浏览器走查与 /okf/net/memory GET/POST；独立复核 task-38 无 blocker, at: "2026-12-26T17:00:00+08:00" }
---

> **后续变更（2026-12-26）**：本决定中「在现有面板（原五页）加第 6 页『记忆』」的**页面位置**已被 [两页 UI（蛛网/设置）与按需条目 HTML 页](2026-12-26-two-page-web-ui.md) 取代——面板现在是蛛网（默认）/设置两页，`MemoryPage` 作为**设置页默认子区**挂载。`/okf/net/memory` 子集、11 个 WIRED 控件、人确认与写门、未接线/design 只读等仍然有效；下文「第 6 页」「原五页」与 `why`/`outcome` 是 2026-12-26 当时的状态记录，不改写。本次变更只改入口与导航，不改其后端与权限边界。

## 决定

在现有网络面板（原五页）加**第 6 页「记忆」**，并新增**面板专用** `GET/POST /okf/net/memory`：

1. **入口**：`client.js` 的 `PAGES` 加 `memory`，导航顺序在「关系」之后；中英字典补 `page.memory`、`memory.*`、`memory.field.*`；`makeNetApi` 增加 `memory()`/`memoryAct(payload)`，请求带 `session` 与当前项目根 `cwd`。
2. **后端**：`src/memory/panel.js` 负责入参校验、控件描述、动作分派与响应拼装；`src/net/api.js` 注册 `/okf/net/memory` 并传 `memoryService`/`userName`；`index.js` 的 `createNetHandler` 传 getter。写门/值域/状态机/审计仍走 `service`，不另写一套。
3. **只做子集**：总闸开/关（关前确认）、5 预设、11 个 WIRED 方法控件、本会话 `auto/write-only/off`、候选通过/忽略、只读状态/notices/pending/冲突/过期/issues。31 个未接线 partial 与 17 个 design 只读折叠、无按钮；32 个 implemented 未接线无开关；不展示 91/80 全量设置。
4. **权限与边界**：`x-scribe: 1` + 16KB + 字段白名单；actor 由服务端固定 `human:<userName>`，请求体不得带 `actor/verified/status`；`approve/dismiss` 复用 service 人确认；不新增模型工具/批准入口。`WRT-01` 只开受支持选项、`risky` 只读保留；历史/配置不支持值须先改选支持值；`INJ-06` 需两数字键；`LIF-01` 需恰好 `{enabled,halfLifeDays,floor}`。
5. **不改 CORE-10**：`cobweb_*`、`/cobweb`、库/案例与原五页不变；`POST /okf/net/memory` 只经 service 写 `$STATE/memory` 设置/候选/人确认，不写项目/库/案例/overlay/basis。版本仍 `0.3.1`，未发版。

## 为什么

- 首期运行时已有 11 个可拨开关、5 个预设与候选/人确认，但只有 `/memory` 命令入口；开关、当前值、未接线与 design 的缺口不直观，人确认也容易和模型行为混在一起。设置既然是功能的可选化，就应有能直接看到「现在是什么、能拨什么、拨了有什么后果、哪些还不能拨」的界面。
- 复用现有面板壳与专用接口，比另起一套页面/通用 API 小得多；同时能把「可拨只有 11、其余只读」做成可见的诚实边界，而不是把 32 个未接线 implemented、31 个未接线 partial、17 个 design 做成假控件。
- 批准仍只由人发生：面板 actor 服务端固定为 `human:<userName>`，请求体不能伪造；不新增模型工具，不把面板变成第二条写门。
- 通用 HTTP/RPC 与 91/80 全量设置页牵涉多用户/远程鉴权/CSRF 与大量不可拨项，首期不做；OKF 原开关独立生效，不并入。

## 代价与后果

- 面板只覆盖记忆控制面的一小部分：条目编辑/健康/成本/活动/图谱/Ask/备份恢复/迁移都没有 UI，仍需 `/memory` 命令或工具；`CTL-04/05/10` 只到 partial。
- 31 个未接线 partial 与 17 个 design 在只读区逐项折叠列出；32 个 implemented 未接线只有计数/查法，不逐项列出（逐项 note 仍要 `/memory status --json` 或 `implemented.js`）；页面不列 91 项全量设置。
- `WRT-01` 的历史/配置不支持值（如 `explicit=ask`）不会在面板里被自动修正，须先选受支持值再保存；`LIF-01` 历史缺数字须补齐；`INJ-06` 必须是两个数字。这是首期有意的「不静默改值」。
- 面板仅验证 `x-scribe: 1` + 本机部署边界；多用户、远程鉴权、CSRF 令牌未做；真实 3080 需重启 `dsh-web` 才加载 `/okf/net/memory`（干净启动的 3081 已走查）。
- 真实条目未在 3080/3081 写入；候选通过/忽略只由临时 dataDir 的测试覆盖（真实 pending 全为 design）。

## 后续

- 独立复核已完成（无 blocker）；S2/N1/N2/N5 已修，S1/S3 作为已知口径/测试边界记录在 15；`docs/plans/15-memory-panel.md` 已收尾；3080 是否重启如实标注（当前仍为旧进程，干净启动的 3081 已用新后端走查）。
- 若后续要让更多方法可拨：先改 `implemented.js` 的 WIRED 与运行时真读，再在面板加控件；不能只加按钮。
- 条目编辑、健康/成本/活动/图谱、备份恢复 UI、通用记忆 API、多用户/远程鉴权：按「覆盖→开关」逐项另拍板。
- `WRT-01` 开放更多组合、`LIF-01`/`INJ-06` 历史值迁移策略、`WRT-01.risky` 是否可视化：等真实使用回看后再定。

## 相关

* [两页 UI（蛛网/设置）与按需条目 HTML 页](2026-12-26-two-page-web-ui.md)（取代本决定的页面位置）
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [记忆子系统](../elements/memory-module.md)
* [WIRED 约束](../constraints/memory-wired-switches-2026-12-26.md)
* [记忆运行时边界约束](../constraints/memory-runtime-boundaries-2026-12-26.md)
* [设置是功能的可选化](2026-12-24-settings-as-optionality.md)
* [记忆开关首期决定](2026-12-26-memory-runtime-first-slice.md)
* [功能套件边界约束](../constraints/feature-suite-boundaries-2026-12-23.md)
