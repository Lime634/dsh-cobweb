---
type: Constraint
title: 旧文档与遗留代码不是事实来源
description: 哪些旧文件/旧说法仍在（未注册工具、遗留脚本、未实现项、历史旧决策正文）；维护时以什么为准。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:29:37.356Z" }
tags: [ constraint, maintenance ]
paths: [ docs/DETAIL.md, index.js, package.json, src/pipeline.js, src/autotrigger.js, src/tools/read-tools.js, src/tools/write-tools.js, src/tools/policy.js, evals/acceptance.mjs, tools/blueprint/confirm.mjs, tools/blueprint/plan.mjs, tools/blueprint/project.mjs, tools/blueprint/verify.mjs, tools/blueprint/check.mjs, tools/blueprint/office.mjs, client.js, src/cobweb/tools.js ]
---

这次改版是原地改写，旧口径没有全部清掉。维护时**以 `index.js` 的实际注册、测试和本知识网为准**；下面这些地方看到旧说法不要照做：

- **`src/tools/*` 保留但未注册**：`read-tools.js`、`write-tools.js`、`policy.js`（`WRITE_TOOLS`/`preExecuteDecision`）仍在仓库里，但 `index.js` 已不导入它们；`tools/pre-execute` 钩子已移除，`retired` 集合已删除；6 个验收链工具（`scribe_verify`/`check`/`confirm`/`plan`/`project`/`report`）的实现也仍在 `src/tools/read-tools.js`/`write-tools.js` 里（未删除、未导入、未注册）。看到旧注释/旧测试引用它们是历史，不要接回注册表。
- **未做/未实现项**：`cobweb_link` 第一版不做（推断/个人边走 overlay 面板与 `/cobweb link|note|pin|unpin`）；`/cobweb case freeze|add` 已实现（`src/cobweb/freeze.js`：freeze 复制到 `<lib>/cases/<id>/` 并写快照；add 只登记外部新式案例到用户级 `cases.json`）；`/blueprint build|fill|case` 报错（只留 `lint`）；`derived_from` 仅为 basis 预留、未写；关系页无全局力导向、`derived_from` 边未画；真实 GUI 走查未做。
- **旧决策正文是历史**：`cobweb/decisions/cobweb-recall-and-tools.md` 正文/标题仍写“3 个工具”（0.2.x）；`cobweb/decisions/no-acceptance.md` 正文仍写 `/blueprint` 保留 `case`/`build`/`lint`/`fill`（现只留 `lint`）；`cobweb/decisions/okf-extension.md` 正文仍写“扩展保持很小：7 类 + paths/refs/tags”（0.2 时）；旧 4 决策的 `## 相关` 链接文字仍可能写旧标题（如“7 个 scribe_* + 3 个 cobweb_*”）。按要求**不改旧正文**，当前事实以 `interfaces/model-tools.md`/`cobweb-format.md` 与 `decisions/2026-12-19-tool-set.md` 为准。旧决定保留为历史，不标 deprecated（地图/OKF 部分仍有效）；4 条旧决策只增量补了 `question_key/options/choice/why/influences/anchors`，未补 `alternatives/outcome/review/decided_at/decisive`。
- **`docs/` 与 `docs/plans/`**：`docs/DETAIL.md` 等文档面可能滞后（另由 docs-sync 更新）；`docs/plans/0*.md` 是计划稿（P1–P6 定稿与 I2/I3 实际实现的差异见本知识网），“计划里写了”不等于“已实现”；`docs/plans/fixtures/` 是合成示例，不是 dsh-cobweb 的真实记录（真实项目 basis 用 `p-cc98da23-9e94-4350-be5f-aa9b0740eea3`，不是 fixture 的 `p-3f2a…`）。
- **`index.js` 遗留**：`runOnce`、`reportCore`、`reportHttp`、`createAutoRunner`、`writeOffice` 的导入/定义未被当前命令/路由使用；`auto`/`idleMinutes` 会被 `readConfig` 解析但自动触发没有接线；`allowAssistant`/`includeUserClaims`/`maxInputTokens`/`contextTurns`/`maxClaims` 只喂给遗留 `src/pipeline.js` 路径；`docs/DETAIL.md` 可能仍在写旧流程/旧 `accept`（若未同步）。
- **`package.json`**：`description` 已更新为项目知识网口径；`files` 已含 `cobweb`；`homepage`/`repository` 元数据仍是 GitHub 地址，但不是 `basis` 的公开链接（`basis.public` 为空、`git: null`）；没有发布脚本。
- **`tools/blueprint/`**：`lint.mjs` 仍接 `/blueprint lint`；`case/build/fill` 不再接线，仍留脚本（含 `confirm`/`verify`/`check`/`plan`/`project`/`office`/`watch`/`export`/`migrate-status`）；`evals/acceptance.mjs`、`src/watch.js`、`src/export-office.js` 同属遗留。
- **`skills/`**：只有 `cobweb.md`（0.3.0）；`okf.md`/`blueprint.md` 已移除；`index.js` 只注册 `cobweb`。另一份发布仓库的 README/CHANGELOG 由文档同步处理，不在本知识网范围。
- **`/okf/dash`**：路由与 `viewer/dash.*` 保留一版（代码注释已标 deprecated）；新面板 `client.js` 不再引用它；下一版再删。
- **`client.js`** 约 4.7k 行单文件（DSH 客户端模块不能同步 require 拆文件）；`/okf/lib` 保留（新五页只用其中库管理动作；`ask`/`concept`/`dashboard` 留兼容）。

做法：改这些面时优先删旧代码/旧文档或同步更新，而不是在旧口径上继续叠；新增能力先查 `index.js` 注册表、`test/` 与本知识网。

## 相关

* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
* [不设验收门、不产出验收报告](no-acceptance.md)
