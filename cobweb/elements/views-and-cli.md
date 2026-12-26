---
type: Element
title: 面板、网络层、可视化与命令行工具
description: 两页原生面板（蛛网/设置；设置页「记忆」子区，旧六页已删）、只读 /okf/entry、src/net 网络层（含 raw handler/面板错误与焦点、面板专用 /okf/net/memory）、保留的 viz/dash/viewer、tools/ask.mjs 与蓝图遗留脚本。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:33.828Z" }
tags: [ element, viz, cli, panel ]
paths: [ client.js, src/net/api.js, src/net/model.js, src/net/graph.js, src/net/core.js, src/memory/panel.js, src/viz.js, src/dash.js, viewer/viz.js, viewer/dash.js, viewer/markdown.js, viewer/tokens.css, tools/ask.mjs, tools/blueprint/lint.mjs, tools/blueprint/case.mjs, tools/blueprint/build.mjs, tools/blueprint/fill.mjs, src/export-office.js, tools/blueprint/office.mjs, src/cobweb/case-verify.js, test/integration-hardening.test.js, test/retrieval-memory-hardening.test.js, test/memory-panel.test.js, test/client-wiring.test.js, docs/plans/15-memory-panel.md, skills/memory.md, test/memory-skill.test.js, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md" ]
---

## 原生面板与网络层（0.3.0）

- `client.js`：浏览器侧手写模块（`window.__ModuleLoader__.load`，React 经 `require('react')`，无 JSX、无构建；约 4.6k 行单文件）。2026-12-23 起：刷新失败保留旧数据并显示可重试 `StaleError`（说明正在显示旧数据）；刷新中 root 与各页 `aria-busy` + 小状态文字；键盘 ←/→/Home/End 切 tab 焦点落新 tab（鼠标点击仍聚焦页标题）；检索失败保留旧结果。回归在 `test/client-wiring.test.js`。两页：蛛网（默认；项目 ego 图/关系列表 + 按需搜索 + 高级工具）与设置（记忆/知识库/项目三子区）；旧项目/案例/理论/检索/关系页与旧「知识库」iframe/旧三栏已按 P0 删除；条目详情走只读 `/okf/entry`；三色仍作角色/图例；`conversation.view` 是全宽网络页（`NetApp layout="full"`），右侧栏是 `NetApp layout="panel"`。中英 locale（`ctx.locale.register('dsh-cobweb', {zh,en})`）、角色/信任令牌（`viewer/tokens.css`）、四态与当前态（aria 选择器 + 单一布尔）、键盘走查。
- 设置页「记忆」子区（2026-12-26，面板子集；`MemoryPage`，P0-C 后）：展示阻断/降级状态、总闸开/关（关有行内确认）、5 预设（当前禁用）、11 个 WIRED 方法控件（按 `kind` 渲染 boolean/triggers/enum/multi/numbers/object/selects；`supported:false` 选项禁用并标「暂不可用」）、本会话 `auto/write-only/off`、候选/争议通过（需确认）/忽略（直接提交）、只读依赖/冲突 notices/确认/冲突/过期/issue；成品面板不展示完成度/覆盖台账、pending 清单、方法实现状态/来源或首期用语（P0-C），notices 为空不渲染；请求失败保留旧状态 + `role=alert`，成功用返回 `state` 替换，刷新丢弃草稿；本地数字范围拦截不发 POST。不展示 91/80 全量设置。回归在 `test/client-wiring.test.js`（静态/VM）与 `test/memory-panel.test.js`（后端/契约）。
- 右侧栏滚动（2026-12-19 修）：宿主 `.tabBody` 是 `height:100%;overflow:hidden`，所以 `layout="panel"` 的 `.net-app` 自己承担纵向滚动（`flex:1 1 auto;height:100%;min-height:0;overflow:auto`），sticky `.net-head` 用 `top:calc(-1 * var(--sb-pad))` 贴滚动口；全宽视图仍由宿主 `.scrollBody` 滚，不套 panel 规则。窄栏适配：蛛网加边表单 `grid-template-columns:minmax(0,1fr)` + 控件 `min-width:0`（否则 `select` 最长 option 撑到约 971px），提示词兜底框 `max-width:100%`；记忆子区 420px 窄栏无横向溢出（控件/只读行折行、`min-width:0`）；回归断言在 `test/client-wiring.test.js`。
- `src/net/`：`core.js`（读模型公共：解析库/项目/当前选择、缓存、咨询计数、activity 记录、错误）；`model.js`（`buildState`/`buildProject`/`buildCase`/`buildTheory`/`buildSearch`/`buildAnchor`/`applyOverlay`）；`graph.js`（`buildGraph`：ego 派生图、边组、路径、overlay 聚合、截断）；`api.js`（`createNetHandler`：`/okf/net/*` 单处理器分派、`x-scribe: 1` 校验、GET/HEAD 只读 + `POST /overlay` + 面板专用 `GET/POST /memory`、错误码映射；`createNetHttpHandler` 把 node req/res 适配成 Fetch 请求/响应，2026-12-23 起以 prefix raw handler 注册，使 POST overlay 可达；2026-12-26 起 `/memory` 经 `memoryService`/`userName` 接入 `src/memory/panel.js`，`?library=` 忽略；HEAD 无 body、16KB 体上限）。只读端点不写项目/案例/理论/basis/overlay；详情读记 activity；`POST /okf/net/overlay` 只写 `$STATE/overlay/`；`POST /okf/net/memory` 只经 service 写 `$STATE/memory` 设置/候选/人确认，不写项目/库/案例。
- 蛛网关系视图（M2 基础版）：分层列表/分层列 + 简化 SVG + 边清单 + 路径 + overlay 加删边；锚点/案例按需展开；`role`/`question_key` 过滤服务端支持、UI 未放控件；**不做全局力导向/全库根**；`derived_from` 边未画；超 80 节点/160 边按层→类型→ref 稳定截断。
- 库管理并入设置页「知识库」；旧 `PackRow` 只读蓝图/案例列表随理论页删除；`/okf/dash` 保留一版（代码注释标 deprecated，新面板不引用）——`src/dash.js`/`viewer/dash.*` 同版保留，下一版删。

## 可视化与看板（保留）

- `src/viz.js`：`buildGraph(root)` 把包或项目知识网里的概念读成节点（类型着色、信任层、过期标记、标签），正文相对链接（含 `## 相关` 互链）变边（只连真实存在的概念）；`renderHtml` 用 `viewer/viz.template.html` + `viewer/viz.js` 生成自包含 HTML，Cytoscape/marked 打进文件、不走 CDN。项目知识网用 `/cobweb viz cobweb`（或 `project`）走同一套：有 web 宿主返回 `/okf/viz/<哈希>`，否则落 `<库>/.state/viz/`；面板用 `/okf/viz/<slug>` 看包图。
- `src/dash.js`：`buildDashboardData(lib)` 汇总在用包、类型/标签构成、蓝图缺口、近 7 天影响记录、今日 KPI 与会话时间线；`renderDashboardHtml` 输出独立页面；`/okf/dash` 保留一版，不再被会话/面板嵌入。
- `viewer/markdown.js` 换掉 marked 的 renderer（原始 HTML 当文字、链接白名单协议、图片不加载）；`viewer/tokens.css` 是面板与独立页共用的设计令牌（含 `--sb-role-*` 三色）。

## 命令行工具

- `tools/ask.mjs`：翻库 CLI，和 `/cobweb ask`/面板同一实现。常用：`node tools/ask.mjs "主题" --top 20`、`--all`、`--full`、`--pack <包>`、`--lib <库>`、`--slot <族>/<槽>`、`--family <族>`、`--lexical`、`--baseline`、`--json`。
- `tools/blueprint/`：接命令的只有 `lint.mjs`（`/blueprint lint`）；`case.mjs`/`build.mjs`/`fill.mjs` 不再接命令（`/blueprint case|build|fill` 报错）；同目录 `confirm`/`verify`/`check`/`plan`/`project`/`office`/`watch`/`export`/`migrate-status` 是验收链/项目流程/导出遗留，当前命令与工具都不调用；`src/export-office.js` 只被 `office.mjs` 使用。
- 退役保留：`src/tools/{read-tools,write-tools,policy}.js` 未导入/未注册；`tools/pre-execute` 钩子已移除；`/cobweb case freeze|add|verify` 已实现（`verify` 只确认库内新式案例，是人确认不是验收）。
- 未做/边界：真人 2–3 名独立 W1–W8 未做（AI 走查 2026-12-19 已做，见 `docs/plans/eval/runs/walkthrough-20261219/`；H4 未判定）；`cobweb_link` 未做；`derived_from` 边未画；`/okf/net` 的 POST overlay 可达性与 `/okf/lib` 动作头、面板旧数据错误/busy/键盘焦点已于 2026-12-23 修（见 `interfaces/http-and-panel.md`）。设置页「记忆」子区只做面板子集（总闸/5 预设/11 个 WIRED/会话模式/候选确认/只读状态）；通用 HTTP/RPC、91/80 全量设置页、条目编辑/健康/成本/活动/图谱/Ask/备份恢复 UI 未做；真实条目未在当前 3080 写入，候选通过/忽略只由临时 dataDir 测试覆盖；CTL-09 的 `memory` skill/README/17 只是指南，不新增 UI/接口。

## 相关

* [HTTP 端点、/okf/net 与两页原生面板](../interfaces/http-and-panel.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [16 两页 UI 与按需条目 HTML 页](../../docs/plans/16-two-page-web-ui.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [集成层：index.js 与面板入口](integration-shell.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
