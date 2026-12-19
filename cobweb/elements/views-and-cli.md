---
type: Element
title: 面板、网络层、可视化与命令行工具
description: 0.3.0 原生五页面板与 src/net 网络层、保留的 viz/dash/viewer、tools/ask.mjs 与蓝图遗留脚本。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T15:49:41.714Z" }
tags: [ element, viz, cli, panel ]
paths: [ client.js, src/net/api.js, src/net/model.js, src/net/graph.js, src/net/core.js, src/viz.js, src/dash.js, viewer/viz.js, viewer/dash.js, viewer/markdown.js, viewer/tokens.css, tools/ask.mjs, tools/blueprint/lint.mjs, tools/blueprint/case.mjs, tools/blueprint/build.mjs, tools/blueprint/fill.mjs, src/export-office.js, tools/blueprint/office.mjs ]
---

## 原生面板与网络层（0.3.0）

- `client.js`：浏览器侧手写模块（`window.__ModuleLoader__.load`，React 经 `require('react')`，无 JSX、无构建；约 4.7k 行单文件）。一个壳、五页：项目（橙，可写）/ 案例（绿，只读）/ 理论（蓝，只读）/ 检索 / 关系；三色导航条兼图例；`conversation.view` 是全宽网络页（`NetApp layout="full"`），右侧栏是 `NetApp layout="panel"`；旧「知识库」iframe 与旧三栏概览/检索/源已移除。中英 locale（`ctx.locale.register('dsh-cobweb', {zh,en})`）、角色/信任令牌（`viewer/tokens.css`）、四态与当前态（aria 选择器 + 单一布尔）、键盘走查。
- 右侧栏滚动（2026-12-19 修）：宿主 `.tabBody` 是 `height:100%;overflow:hidden`，所以 `layout="panel"` 的 `.net-app` 自己承担纵向滚动（`flex:1 1 auto;height:100%;min-height:0;overflow:auto`），sticky `.net-head` 用 `top:calc(-1 * var(--sb-pad))` 贴滚动口；全宽视图仍由宿主 `.scrollBody` 滚，不套 panel 规则。窄栏适配：关系页加边表单 `grid-template-columns:minmax(0,1fr)` + 控件 `min-width:0`（否则 `select` 最长 option 撑到约 971px），提示词兜底框 `max-width:100%`；回归断言在 `test/client-wiring.test.js`。
- `src/net/`：`core.js`（读模型公共：解析库/项目/当前选择、缓存、咨询计数、activity 记录、错误）；`model.js`（`buildState`/`buildProject`/`buildCase`/`buildTheory`/`buildSearch`/`buildAnchor`/`applyOverlay`）；`graph.js`（`buildGraph`：ego 派生图、边组、路径、overlay 聚合、截断）；`api.js`（`createNetHandler`：`/okf/net/*` 单处理器分派、`x-scribe: 1` 校验、GET 只读 + `POST /overlay`、错误码映射）。只读端点不写项目/案例/理论/basis/overlay；详情读记 activity；`POST /okf/net/overlay` 只写 `$STATE/overlay/`。
- 关系页 M2 基础版：分层列表/分层列 + 简化 SVG + 边清单 + 路径 + overlay 加删边；锚点/案例按需展开；`role`/`question_key` 过滤服务端支持、UI 未放控件；**不做全局力导向/全库根**；`derived_from` 边未画；超 80 节点/160 边按层→类型→ref 稳定截断。
- 旧 `PackRow` 只读蓝图/案例列表并入理论页“库管理”；`/okf/dash` 保留一版（代码注释标 deprecated，新面板不引用）——`src/dash.js`/`viewer/dash.*` 同版保留，下一版删。

## 可视化与看板（保留）

- `src/viz.js`：`buildGraph(root)` 把包或项目知识网里的概念读成节点（类型着色、信任层、过期标记、标签），正文相对链接（含 `## 相关` 互链）变边（只连真实存在的概念）；`renderHtml` 用 `viewer/viz.template.html` + `viewer/viz.js` 生成自包含 HTML，Cytoscape/marked 打进文件、不走 CDN。项目知识网用 `/cobweb viz cobweb`（或 `project`）走同一套：有 web 宿主返回 `/okf/viz/<哈希>`，否则落 `<库>/.state/viz/`；面板用 `/okf/viz/<slug>` 看包图。
- `src/dash.js`：`buildDashboardData(lib)` 汇总在用包、类型/标签构成、蓝图缺口、近 7 天影响记录、今日 KPI 与会话时间线；`renderDashboardHtml` 输出独立页面；`/okf/dash` 保留一版，不再被会话/面板嵌入。
- `viewer/markdown.js` 换掉 marked 的 renderer（原始 HTML 当文字、链接白名单协议、图片不加载）；`viewer/tokens.css` 是面板与独立页共用的设计令牌（含 `--sb-role-*` 三色）。

## 命令行工具

- `tools/ask.mjs`：翻库 CLI，和 `/cobweb ask`/面板同一实现。常用：`node tools/ask.mjs "主题" --top 20`、`--all`、`--full`、`--pack <包>`、`--lib <库>`、`--slot <族>/<槽>`、`--family <族>`、`--lexical`、`--baseline`、`--json`。
- `tools/blueprint/`：接命令的只有 `lint.mjs`（`/blueprint lint`）；`case.mjs`/`build.mjs`/`fill.mjs` 不再接命令（`/blueprint case|build|fill` 报错）；同目录 `confirm`/`verify`/`check`/`plan`/`project`/`office`/`watch`/`export`/`migrate-status` 是验收链/项目流程/导出遗留，当前命令与工具都不调用；`src/export-office.js` 只被 `office.mjs` 使用。
- 退役保留：`src/tools/{read-tools,write-tools,policy}.js` 未导入/未注册；`tools/pre-execute` 钩子已移除；`/cobweb case freeze|add` 已实现。
- 未做/边界：真人 2–3 名独立 W1–W8 未做（AI 走查 2026-12-19 已做，见 `docs/plans/eval/runs/walkthrough-20261219/`；H4 未判定）；关系页 M2 简化；`cobweb_link` 未做；`derived_from` 边未画。

## 相关

* [HTTP 端点、/okf/net 与五页原生面板](../interfaces/http-and-panel.md)
* [集成层：index.js 与面板入口](integration-shell.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
