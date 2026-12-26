---
type: Element
title: 集成层：index.js 与面板入口
description: DSH 服务接线、工具/命令/提示词/路由注册、两个 bundled skill（cobweb、memory）、两页面板（蛛网/设置；旧项目/案例/理论/检索页已移除）与设置页「记忆」子区（0.3.1 + 2026-12-23 加固 + 2026-12-26 记忆运行时/面板子集/P0 清理/CTL-09 skill）。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:13.680Z" }
tags: [ element, integration ]
paths: [ index.js, client.js, cordis.patch.yml, package.json, skills/cobweb.md, src/cobweb/tools.js, src/net/api.js, src/memory/panel.js, src/memory/index.js, src/cobweb/state.js, src/cobweb/case-verify.js, test/integration-hardening.test.js, test/core-hardening.test.js, test/memory-panel.test.js, test/client-wiring.test.js, docs/plans/15-memory-panel.md, skills/memory.md, test/memory-skill.test.js, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md" ]
---

`index.js` 是唯一把能力接到 DSH 上的地方，按块读最清楚：

- 顶部：`DEFAULTS` 与 `readConfig`（`cobwebDir`/`cobwebTokens`/`cobwebRecall`/`libraryDir`/`libraries`/预算/`provider`/`model` 等）；`inject = [commands, llm, systemPrompt, tools]`；顶部注释已是 0.3.0 口径（4 工具、不设计验收）。
- 中段：`libApi`（`/okf/lib` 的数据与动作通道；写动作与 `ask`/`concept`/`eval` 要求 `x-scribe: 1`）；`reportCore`/`reportHttp`/`readNodeBody` 及 `createAutoRunner`/`planSegments`/`writeOffice` 导入已于 2026-12-23 删除；`ctx.inject([webServer])` 注册 `/okf/viz`、`/okf/sample`、`/okf/dash`（保留一版，注释 deprecated）、`/okf/tokens.css`、`/okf/lib`、`/okf/net`（`createNetHandler` 由 `createNetHttpHandler` 适配为 prefix raw handler；2026-12-23 起 `POST /okf/net/overlay` 真正可达；2026-12-26 起 `GET/POST /okf/net/memory` 可达，`createNetHandler` 传入 `memoryService`/`userName` getter；HEAD 无 body、16KB 上限）。
- 预算与模型：`callModel` 在调用前后检查单次/当日额度，产出 `E_BUDGET`；`runUsage` 记录本次运行。
- 提示词：`scribe:library`（900）、`scribe:library-map`（899）、`cobweb:map`（880）、`memory:recall`（885，默认 manual 不贡献）；子 agent 定向提示在 `agent/created` 里按 agent 作用域注册。
- 工具：只注册 `createCobwebTools` 的 4 个正名 + 2 个别名（`cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`、`scribe_ask`/`scribe_show`）+ 6 个 `memory_*`（`memory_search`/`memory_read`/`memory_write`/`memory_forget`/`memory_status`/`memory_review`；受总闸/`INJ-08`/工具组热同步）；`cobweb_*` 统一包一层可选 `library` 参数与 `withLibrary`；`memory_admin`/`memory_causal` 不注册；`src/tools/*` 不再导入/注册，`retired` 集合与 `tools/pre-execute` 钩子已移除。`cobweb_write` 是 async（锁+事务）。
- skill：注册两个 bundled skill：`cobweb`（`0.4.0`，`skills/cobweb.md`，项目网规范 + 4 工具 + 记忆边界指引）与 `memory`（CTL-09，`skills/memory.md`，通用记忆用法/候选/面板指南/限制）；均去 frontmatter 注入，rank 600。
- 命令：`/cobweb`（含 `project init|status|list|use`、`case list|check|freeze|add|verify`、`link`/`note`/`pin`/`unpin`；`project init` 与 `cobweb_write` 同锁；`case verify` 2026-12-23 新增）、`/blueprint`（只 `lint`）与 `/memory`（2026-12-26 首期；总闸/预设/自定义/读写/候选与审查/审计/健康/导入导出/备份/迁移/trash/help）；`/cobweb ask` 记 `activity(search, command)`、`lib show` 记 `open`。

`client.js` 是浏览器侧手写模块（`window.__ModuleLoader__.load`）：原生 React 两页（蛛网/设置）+ 三色 + 中英 locale + 角色 token；设置页含记忆/知识库/项目三子区；会话全宽视图注册 `conversation.view`（不是 iframe）；右侧面板同一组件 `layout="panel"`；旧项目/案例/理论/检索页与旧「知识库」iframe/旧三栏已按 P0 删除；条目详情走只读 `/okf/entry`；`/okf/dash` 保留一版供旧书签。2026-12-23 起刷新失败保留旧数据并显示可重试提示、刷新中 `aria-busy`/小状态文字，键盘切 tab 焦点落新 tab（鼠标点击仍聚焦页标题）。2026-12-26 起设置页「记忆」子区走 `makeNetApi().memory()` / `memoryAct(payload)` 调 `/okf/net/memory`，只渲染服务端给的 11 个 WIRED 控件；P0-C 后不展示 24+9 无开关项与 30 未接线 partial/17 design 的清单/完成度（台账在 `/memory status --json`），也不为它们开按钮；刷新丢弃草稿、本地范围校验、错误 `role=alert`、成功状态保留；窄栏 420px 无横向溢出。

`cordis.patch.yml` 给默认配置（含 `memory.*`，默认 `manual`）；`package.json`（`0.4.0`）定义 `exports`/`files`（含 `cobweb`）/`test` 脚本与 DSH bundle/client 声明（`dsh.client.inject` 含 locale）。`index.js` 仍保留 `runOnce` 定义与 `runPipeline` 导入（无调用点/未接线）；`reportCore`/`reportHttp`/`readNodeBody`/`createAutoRunner`/`writeOffice` 已于 2026-12-23 删除；`syncMemoryRuntime`/`syncMemoryTools`/`syncMemoryListener` 在总闸/预设/工具组变更后热同步；`docs/DETAIL.md` 等文档面已同步，旧口径见 `constraints/stale-docs-and-dead-code.md`。

## 相关

* [命令、配置与 skill](../interfaces/commands-and-config.md)
* [HTTP 端点、/okf/net 与两页原生面板](../interfaces/http-and-panel.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [16 两页 UI 与按需条目 HTML 页](../../docs/plans/16-two-page-web-ui.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [看图、看板与命令行工具](views-and-cli.md)
