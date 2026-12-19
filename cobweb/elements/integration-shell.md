---
type: Element
title: 集成层：index.js 与面板入口
description: DSH 服务接线、工具/命令/提示词/路由注册、客户端面板与配置入口（0.3.0）。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:26:39.503Z" }
tags: [ element, integration ]
paths: [ index.js, client.js, cordis.patch.yml, package.json, skills/cobweb.md, src/cobweb/tools.js, src/net/api.js, src/cobweb/state.js ]
---

`index.js` 是唯一把能力接到 DSH 上的地方，按块读最清楚：

- 顶部：`DEFAULTS` 与 `readConfig`（`cobwebDir`/`cobwebTokens`/`cobwebRecall`/`libraryDir`/`libraries`/预算/`provider`/`model` 等）；`inject = [commands, llm, systemPrompt, tools]`；顶部注释已是 0.3.0 口径（4 工具、不设计验收）。
- 中段：`libApi`（`/okf/lib` 的数据与动作通道）、`reportCore`/`reportHttp`（验收遗留，当前未挂路由）、`ctx.inject([webServer])` 注册 `/okf/viz`、`/okf/sample`、`/okf/dash`（保留一版，注释 deprecated）、`/okf/tokens.css`、`/okf/lib`、`/okf/net`（`createNetHandler`，单处理器分派）。
- 预算与模型：`callModel` 在调用前后检查单次/当日额度，产出 `E_BUDGET`；`runUsage` 记录本次运行。
- 提示词：`scribe:library`（900）、`scribe:library-map`（899）、`cobweb:map`（880）；子 agent 定向提示在 `agent/created` 里按 agent 作用域注册。
- 工具：只注册 `createCobwebTools` 的 4 个正名 + 2 个别名（`cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`、`scribe_ask`/`scribe_show`）；统一包一层可选 `library` 参数与 `withLibrary`；`src/tools/*` 不再导入/注册，`retired` 集合与 `tools/pre-execute` 钩子已移除。`cobweb_write` 是 async（锁+事务）。
- skill：只注册 `cobweb`（0.3.0，正文从 `skills/cobweb.md` 读，去掉 frontmatter）。
- 命令：`/cobweb`（含 `project`/`case`/`link`/`note`/`pin`/`unpin`；`case freeze|add` 已实现）与 `/blueprint`（只 `lint`）；`/cobweb ask` 记 `activity(search, command)`、`lib show` 记 `open`。

`client.js` 是浏览器侧手写模块（`window.__ModuleLoader__.load`）：原生 React 五页（项目/案例/理论/检索/关系）+ 三色 + 中英 locale + 角色 token；会话全宽视图注册 `conversation.view`（不是 iframe）；右侧面板同一组件 `layout="panel"`；旧「知识库」iframe/旧三栏已删除；`/okf/dash` 保留一版供旧书签。

`cordis.patch.yml` 给默认配置；`package.json`（`0.3.0`）定义 `exports`/`files`（含 `cobweb`）/`test` 脚本与 DSH bundle/client 声明（`dsh.client.inject` 含 locale）。`index.js` 仍保留 `runOnce`/`reportCore`/`reportHttp`/`createAutoRunner`/`writeOffice` 等遗留定义（未被当前命令/路由使用）；`docs/DETAIL.md` 等文档面的旧口径见 `constraints/stale-docs-and-dead-code.md`。

## 相关

* [命令、配置与 skill](../interfaces/commands-and-config.md)
* [HTTP 端点、/okf/net 与五页原生面板](../interfaces/http-and-panel.md)
* [看图、看板与命令行工具](views-and-cli.md)
