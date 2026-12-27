---
type: Overview
title: dsh-cobweb 项目知识网
description: dsh-cobweb 是什么、现在做什么与不做什么：当前版本 0.4.1（2026-12-27 发布到 npm、GitHub 与个人索引）；项目知识网 + 本地 OKF 知识库（理论/案例只读）+ 两页面板（蛛网/设置）+ 通用记忆首期（默认 manual、6 个 memory_*、/memory、11 个可单独调整的方法、5 预设、候选需人确认）；蛛网窄栏列表与 1–2 层、全宽/全屏图与 1–4 层；记忆面板书面文案与渐进披露；中英 README 按 0.n.x 整体重构；不设验收/排名。
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-27T09:50:14.240Z" }
tags: [ overview, dsh-cobweb, feature-suite, memory-coverage, memory-runtime ]
paths: [ package.json, index.js, cordis.patch.yml, skills/cobweb.md, src/cobweb/index.js, client.js, src/net/api.js, src/cobweb/case-verify.js, src/cobweb/recall.js, src/cobweb/web.js, src/memory/index.js, src/memory/catalog.js, src/memory/implemented.js, src/memory/relations.js, src/memory/service.js, src/memory/panel.js, test/client-wiring.test.js, test/memory-panel.test.js, test/entry-page.test.js, skills/memory.md, test/memory-skill.test.js, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md, docs/plans/18-memory-panel-copy-and-disclosure.md, docs/plans/19-spider-web-adaptive-disclosure.md, docs/plans/20-readme-restructure.md, README.md, README.zh-CN.md, cobweb/decisions/2026-12-27-release-0-4-1.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/memory-module.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-runtime-boundaries-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md" ]
---

# 这是什么

dsh-cobweb 是 DeepSeek Harness（DSH）插件，当前版本 **0.4.1**（2026-12-27 发布到 npm、GitHub 与个人索引；0.4.0 为上一版，含 2026-12-23 加固/去用户化与 2026-12-26 记忆首期、两页 UI、CTL-09、P0 清理）。它把**项目本身**写成一份可维护的 OKF 知识网，维护本地 OKF 知识库（理论/案例只读），并用声明数据把理论、案例与项目决策连成派生关系网；同时提供默认保守的通用记忆。

- **项目知识网（可写）**：`<项目根>/cobweb/`（`cobwebDir` 可配）是 OKF v0.3 扩展；七类概念与结构化 `Decision`/`influences`/锚点/`basis.json`。4 个工具：`cobweb_find`（卡片指路）、`cobweb_show`（切片）、`cobweb_write`（锁+事务+`if_match`，Decision 可修订/删除/改类型）、`cobweb_check`（结构体检）。`scribe_ask`/`scribe_show` 为一版别名；`cobweb_link` 未做。项目身份为本地 `project_id`（无 git/公开链接时 `basis.git`/`public` 为空）。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源。**
- **本地知识库（只读）**：`<库>/packs/` 的理论包与旧案例、`<库>/cases/` 的新式案例包与 `annotations.json` 推断侧车；`/cobweb ingest` 入库（唯一调模型的路径）、`/cobweb ask` 翻库、`case freeze|add|verify` 由人冻结/登记/确认；`cobweb_write` 只写项目，不写案例/理论。
- **关系与面板（两页）**：**蛛网**（默认）按当前项目/案例/理论构建 ego 关系（默认 2 层、80 节点上限、只开证据边）；容器宽 < 600px 显示关系列表且最多 2 层，全宽/全屏显示关系图与 1–4 层；主栏只有关系中心、层数、证据/引用边与计数，推断/个人边、路径、边清单、手工补边在「高级关系与边类型」。搜索按需 20→100，节点/结果在新标签打开只读 `/okf/entry`。**设置**分记忆（默认）/知识库/项目三子区，只挂载当前子区。
- **通用记忆（首期）**：`$STATE/memory/{user,projects,sessions}`，默认 `manual`；6 个 `memory_*` 与 `/memory`；5 预设（manual/compat/balanced/okf/full）；只有 11 个方法可单独调整（手动写入、自动记录对话、存储形态、生效范围、自动带入记忆、压缩后恢复记忆、带入内容形式、每轮带入上限、主动检索记忆、时效衰减、写入规则与审批）；候选需人确认（`human:<userName>`）；成品面板以书面方法名、选项中文标签、每项说明呈现，预设取舍与状态折叠、暂不可用选项折叠，不展示内部完成度/台账；完整状态在 `/memory status --json` 与项目记录。`memory_admin`/`memory_causal` 不注册；不是 91/80 全量设置页。
- **每轮项目地图**：`cobweb:map` 只注入入口与概念标题（默认约 200 token）；有当前消息或 overlay 置顶时另带最多 5 条标题与原因；正文按需用 `cobweb_show`。记忆注入是独立的 `memory:recall`（默认 manual 不贡献）。

# 方向与依据

- **功能套件与设置可选化**：单插件功能清单；能力开关 + 可选项 + 多个默认预设 + 自定义（[功能套件决定](decisions/2026-12-23-feature-suite-direction.md)、[设置决定](decisions/2026-12-24-settings-as-optionality.md)）。
- **记忆先覆盖后开关**：91 项注册表/5 预设；首期只接线 11 个 WIRED 方法（[覆盖决定](decisions/2026-12-24-memory-coverage-order.md)、[12](../docs/plans/12-memory-coverage-v1.md)、[13](../docs/plans/13-memory-switches-v1.md)）。
- **首期落地**：`src/memory/`、6 个 `memory_*`、`/memory`、候选→人确认、默认关的注入与轮末确定性摘录；面板专用 `/okf/net/memory`；CTL-09 补 `memory` skill（[首期决定](decisions/2026-12-26-memory-runtime-first-slice.md)、[CTL-09](decisions/2026-12-26-memory-skill-ctl09.md)、[14](../docs/plans/14-memory-first-slice.md)、[15](../docs/plans/15-memory-panel.md)、[17](../docs/plans/17-memory-skill-and-panel-guide.md)）。
- **两页 UI 与条目页**：六页整合为蛛网/设置，详情走只读 `/okf/entry`（[16](../docs/plans/16-two-page-web-ui.md)）。
- **0.4.1 改进**：记忆面板文案与渐进披露（[18](../docs/plans/18-memory-panel-copy-and-disclosure.md)）、蛛网自适应与高级关系分组（[19](../docs/plans/19-spider-web-adaptive-disclosure.md)）、README 整体重构与 `0.n.x` 规则（[20](../docs/plans/20-readme-restructure.md)、[README 维护规则](procedures/readme-minor-release.md)）。发布决定与结果见 [0.4.1 发布决定](decisions/2026-12-27-release-0-4-1.md) 与 [0.4.0 发布决定](decisions/2026-12-26-release-0-4-0.md)。

# 边界

- **不设验收**：没有门、报告、签字、评分卡或项目流程；`cobweb_check` 只报结构，`ok` 只表示该范围无 FAIL；测试/检查全绿不是内容正确或效果证明。真人 2–3 名独立走查未做。
- **不排名**：检索与关系只显示声明、命中与同问题分组，不替人选择；`outcome`/`review` 是可选记录，不设复盘流程。
- **不做对话蒸馏**：`/cobweb` 默认 `status`，无 `run`；唯一调模型的是 `/cobweb ingest`；轮末捕获是确定性摘录→候选。
- **工具只校形状，不校真假**：`if_match`/`E_CONFLICT`/`E_DECISIVE_*` 有效，但占位证据/无观测 outcome 仍能通过；记忆 `verified` 只表示人确认过。
- **记忆首期非全量**：11 个可调 + 其余未接线/未实现不提供假开关；未做审批瀑布、模型总结捕获、后台反思、语义/图/因果、外部/团队同步、云备份、条目编辑/硬删/备份恢复 UI；`memory_admin`/`memory_causal` 不注册。依赖/冲突只作非阻塞 notices，不改值/不阻塞保存。
- **面板/图切片**：无缓存/虚拟滚动/全局力导向/时间线；图上限 80 节点/160 边；搜索上限 100 无 offset；`/okf/entry` 只读；旧六页组件已删除。
- **重启与在线状态**：0.4.1 的服务端文案（方法名/提示）需重启 DSH web 后生效；客户端文案与自适应刷新页面后生效；0.4.1 未做重启后真实浏览器逐屏复验。
- **不执行项目代码、不接 CI**：`/cobweb ingest` 会调用模型；旧文档/遗留脚本仍在仓库，判断现状以 `index.js`、测试与本知识网为准。

## 相关

* [架构：层与数据流](architecture.md)
* [HTTP 端点与两页原生面板](interfaces/http-and-panel.md)
* [记忆运行时接口](interfaces/memory-runtime.md)
* [记忆子系统](elements/memory-module.md)
* [记忆运行时边界](constraints/memory-runtime-boundaries-2026-12-26.md)
* [WIRED 约束](constraints/memory-wired-switches-2026-12-26.md)
* [0.4.1 发布决定](decisions/2026-12-27-release-0-4-1.md)
* [0.4.0 发布决定](decisions/2026-12-26-release-0-4-0.md)
