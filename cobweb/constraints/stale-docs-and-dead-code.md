---
type: Constraint
title: 旧文档与遗留代码不是事实来源
description: 哪些旧文件/旧说法仍在（未注册工具、遗留脚本、历史观测、已撤销的不可变/复盘与用户来源；P0/CTL-09 后旧六页、旧 32 与旧计数不再是事实）；维护时以什么为准。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:12.799Z" }
tags: [ constraint, maintenance ]
paths: [ docs/DETAIL.md, docs/NETWORK.md, docs/plans/01-schema-and-identity.md, index.js, package.json, src/pipeline.js, src/autotrigger.js, src/tools/read-tools.js, src/tools/write-tools.js, src/tools/policy.js, evals/acceptance.mjs, tools/blueprint/confirm.mjs, tools/blueprint/plan.mjs, tools/blueprint/project.mjs, tools/blueprint/verify.mjs, tools/blueprint/check.mjs, tools/blueprint/office.mjs, client.js, src/cobweb/tools.js, cobweb/index.md, cobweb/interfaces/model-tools.md, cobweb/constraints/provenance-and-trust.md, cobweb/constraints/strategic-evidence-2026-12-20.md, cobweb/decisions/2026-12-20-long-cycle-self-host.md, test/cobweb-realdata.test.js, skills/memory.md, skills/cobweb.md, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md, test/memory-skill.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md" ]
---

这次改版是原地改写，旧口径没有全部清掉。维护时**以 `index.js` 的实际注册、测试和本知识网为准**；下面这些地方看到旧说法不要照做：

- **`src/tools/*` 保留但未注册**：`read-tools.js`、`write-tools.js`、`policy.js`（`WRITE_TOOLS`/`preExecuteDecision`）仍在仓库里，但 `index.js` 已不导入它们；`tools/pre-execute` 钩子已移除，`retired` 集合已删除；6 个验收链工具（`scribe_verify`/`check`/`confirm`/`plan`/`project`/`report`）的实现也仍在 `src/tools/read-tools.js`/`write-tools.js` 里（未删除、未导入、未注册）。看到旧注释/旧测试引用它们是历史，不要接回注册表。
- **`docs/plans/*`、`docs/NETWORK.md` 与 2026-12-19 实测是历史**：`docs/plans/0*.md` 是计划稿；`docs/plans/eval/runs/` 是 2026-12-19 的记录；`docs/NETWORK.md` 是 v0.2 提案（顶部有当前状态注记）。其中这些旧说法都已改变：Decision 曾按不可变设计、原地改定义字段曾只警告或短暂被阻断，**当前 Decision 可原地修订/删除/改类型**；`/okf/net` 曾是 resource 导致 POST overlay 不可达、`/okf/lib` 的 `ask`/`concept`/`eval` 不要求动作头、`project init` 不持锁、没有 `case verify`、ingest 静默截断 24 段——都已修。`docs/plans/fixtures/` 是合成示例，不是真实记录（真实项目 basis 用 `p-cc98da23-9e94-4350-be5f-aa9b0740eea3`）。
- **旧决策正文是历史**：`cobweb/decisions/cobweb-recall-and-tools.md` 标题仍写“3 个工具”（0.2.x，正文已加 0.3 起 4 工具的指针）；`cobweb/decisions/okf-extension.md` 正文仍写“扩展保持很小：7 类 + paths/refs/tags”（0.2 时）。旧决策保留为历史（不标 deprecated）；当前事实以 `interfaces/model-tools.md`/`interfaces/cobweb-format.md` 与 `decisions/2026-12-19-tool-set.md` 为准。2026-12-23 已把 4 条旧决策与 `no-acceptance` 中“用户设计说明/用户授权/用户要求”的来源改为 agent 自己的工程判断；`long-cycle-ownership.md` 已删除；旧决策的定义字段可按需修订。
- **`docs/` 与 `docs/plans/`**：2026-12-23 已同步 `DETAIL.md`、`DESIGN.md` 后记、`NETWORK.md` 状态注记、中英 README、`skills/cobweb.md` 与 `CHANGELOG.md` 的 `[Unreleased]`；`docs/plans/` 与 `docs/plans/eval/runs/` 是历史记录，不改写；“计划里写了”不等于“已实现”。
- **`index.js` 遗留**：`runOnce`、`runPipeline` 仍在（`runOnce` 无调用点、无自动触发监听）；`reportCore`/`reportHttp`/`readNodeBody` 及 `createAutoRunner`/`planSegments`/`writeOffice` 导入已于 2026-12-23 删除；`auto`/`idleMinutes` 会被 `readConfig` 解析但自动触发没有接线；`allowAssistant`/`includeUserClaims`/`maxInputTokens`/`contextTurns`/`maxClaims` 只喂给遗留 `src/pipeline.js` 路径；`scanBlueprints`/`parseCase` 仍被 `/okf/lib/show` 用来展示库里的蓝图/案例。
- **`package.json`**：`version` 仍是 `0.3.1`（2026-12-23 未改版本号）；`description` 是项目知识网口径；`files` 含 `cobweb`；`homepage`/`repository` 元数据仍是 GitHub 地址，但不是 `basis` 的公开链接（`basis.public` 为空、`git: null`）；没有发布脚本。
- **`tools/blueprint/`**：`lint.mjs` 仍接 `/blueprint lint`；`case/build/fill` 不再接线，仍留脚本（含 `confirm`/`verify`/`check`/`plan`/`project`/`office`/`watch`/`export`/`migrate-status`）；`evals/acceptance.mjs`、`src/watch.js`、`src/export-office.js` 同属遗留。
- **`skills/`**：两个 bundled skill：`cobweb.md`（0.3.1，项目网规则）与 `memory.md`（CTL-09，通用记忆用法/候选/面板指南）；`index.js` 同时注册两者；`okf.md`/`blueprint.md` 已移除。
- **`/okf/dash`**：路由与 `viewer/dash.*` 保留一版（代码注释已标 deprecated）；新面板 `client.js` 不再引用它；下一版再删。
- **`client.js`** 约 4.6k 行单文件（DSH 客户端模块不能同步 require 拆文件）；两页面板（蛛网/设置）、设置页三子区（记忆/知识库/项目）与只读 `/okf/entry`；旧项目/案例/理论/检索/关系页已按 [P0 决定](../decisions/2026-12-26-p0-cleanup-honest-labels.md) 删除；`/okf/lib` 保留（旧页与记忆子区只用其中库管理动作；`ask`/`concept`/`dashboard` 留兼容，且 `ask`/`concept`/`eval` 需动作头）。2026-12-26 记忆面板子集（设置页「记忆」子区与 `/okf/net/memory`）与 CTL-09 `memory` skill/指南；旧决定 `2026-12-26-memory-runtime-first-slice` 的“面板/HTTP 未做”与 notices 决定的“未做面板/HTTP 展示”都是 16:10 前状态，16:45 起由 [面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md) 与 [15](../../docs/plans/15-memory-panel.md) 补上面板子集（通用 API/全量设置页仍无）；首期 outcome 的 `39/33/19`、P0-B 的 `40/34/17` 是当时快照，现为 **40/34/17**（24+9+30；以 `src/memory/implemented.js` 与 `cobweb/index.md` 为准）。项目页的 prompt 已改为“agent 自己的判断、可修订、用户消息不作项目来源”；项目 Decision 卡片不挂复盘警告标签（case 侧保留）。
- **`cobweb/` 自身**：2026-12-23 去用户化后为 **29 概念 / 6 决策 / 6 约束**（删除 `constraints/long-cycle-ownership.md`；改写 4 条决策与 2 条约束；删除已删模块引用）；后续加入记忆子系统、面板子集、P0 清理与 CTL-09，当前（2026-12-26）为 **45 概念 / 17 决策**，以 `cobweb/index.md` 为准；`cobweb_check(project)` 0 WARN（case 侧旧案例 13 WARN 已知）；`constraints/strategic-evidence-2026-12-20.md` 保留为 2026-12-20 的证据快照（当时 5 条旧决策），与当前计数冲突时以新事实为准。项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不作项目来源。

做法：改这些面时优先删旧代码/旧文档或同步更新，而不是在旧口径上继续叠；新增能力先查 `index.js` 注册表、`test/` 与本知识网。

## 相关

* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
* [不设验收门、不产出验收报告](no-acceptance.md)
* [P0 清理与诚实重标注决定](../decisions/2026-12-26-p0-cleanup-honest-labels.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
