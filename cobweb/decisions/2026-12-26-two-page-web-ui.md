---
type: Decision
title: 两页 UI（蛛网/设置）与按需条目 HTML 页：六页整合为两页，详情移出面板
description: 面板从六页整合为蛛网（默认）/设置两页：蛛网只加载当前项目 ego 图（深度 2、limit 80），不预载整表；搜索按需 20 起、每次 +20、上限 100；节点与搜索结果在新标签打开只读 SSR `/okf/entry`；设置分记忆/知识库/项目三子区（默认记忆）；旧五页组件与专用 helper/CSS 已在 P0-A 移除（原「保留为未接线代码」由 decisions/2026-12-26-p0-cleanup-honest-labels.md 取代）；缓存与虚拟滚动不做。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T14:38:37.947Z" }
paths: [ client.js, index.js, src/net/entry.js, docs/plans/16-two-page-web-ui.md, README.md, README.zh-CN.md, CHANGELOG.md, test/client-wiring.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/stale-docs-and-dead-code.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/http-and-panel.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/views-and-cli.md" ]
tags: [ decision, panel, two-page, entry-page, search, html ]
question_key: panel.page_structure
options: [ 维持六页导航，继续预载项目/案例/理论整表, 两页（蛛网/设置）+ 条目详情在新标签只读 HTML 页，搜索按需分页, 只做按需加载与缓存，保留六页，不合并、不出条目页 ]
choice: 两页（蛛网/设置）+ 条目详情在新标签只读 HTML 页，搜索按需分页
why: 六页面板把项目/案例/理论三张整表（当前本机 77 案例、3151 理论节点）拉进一个壳，打开与切换成本高，关系浏览和设置项混杂；蛛网以关系为中心、设置归设置，条目详情改到新标签只读 HTML 页后可链接/刷新/后退，也不占面板状态。范围只做已批准的两页壳、按需搜索分页与条目页；缓存与虚拟滚动不在批准范围，故不做。
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", role: option, effect: 记忆面板入口从独立第 6 页迁到设置页默认子区；/okf/net/memory 子集、11 个 WIRED 控件、人确认与写门全部保留，不改后端, evidence: 该决定落地 MemoryPage 与面板专用 GET/POST /okf/net/memory 的 11 WIRED 子集；两页整合只改导航与入口，未改其后端与权限边界 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/stale-docs-and-dead-code.md", role: constraint, effect: 旧六页与旧组件是历史/未接线代码，不再当现状；历史正文与旧断言保留不重写, evidence: 该约束要求旧页/旧决策保留为历史、不把旧文档当现状；本次保留旧组件与旧边界断言，并新增未接线说明与 plan 16 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/http-and-panel.md", role: framing, effect: 面板契约原以六页/三色/关系页描述；详情改为独立只读 HTML 路由，/okf/net 与 /okf/lib 契约保留, evidence: 该接口描述六页面板与 /okf/net、/okf/lib 边界；本次新增 /okf/entry 只读路由，保留 /okf/net 与 /okf/lib 行为 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", role: constraint, effect: 只落批准范围（两页壳、条目页、搜索按需分页）；缓存/虚拟滚动与全量设置页仍不做，未实现不假开, evidence: 该约束要求设计不等于实现、未实现不假开；本次只做已批准范围，未做项在 plan 16 §5 与边界中列明 } ]
alternatives: [ { option: 维持六页导航，继续预载项目/案例/理论整表, rejected_because: 六页把三张整表（77 案例、3151 理论节点）都拉进面板，打开/切换成本高；关系与设置混在六个 tab；详情塞回面板难以链接、刷新、后退。 }, { option: 只做按需加载与缓存，保留六页，不合并、不出条目页, rejected_because: 能减小首屏请求，但六个 tab 的关系/设置混杂与详情状态仍在；本轮批准范围明确包含两页壳与条目页。 }, { option: 把详情做成面板内抽屉/弹层，而非独立 HTML 页, rejected_because: 详情仍需客户端状态与数据请求，不能独立分享/刷新/后退；服务端 HTML 页可关 JS 读，且不依赖面板状态。 }, { option: 同时做缓存（2）与虚拟滚动（3）, rejected_because: 不在批准范围；先用默认根/深度/limit 80、搜索上限 100、只挂当前子区控制成本，避免未验证的失效语义。 } ]
---

## 决定

面板从旧六页整合为**两页**，并把条目详情移出面板：

1. **两页壳**：`client.js` 的 `PAGES` 只保留 `web`（蛛网，默认）与 `settings`（设置）；保留 roving tablist（←/→/Home/End）、访问过才挂载、`hidden` 切面板、页标题焦点；`visited` 初始 `{ web: true }`。旧 `ProjectPage`/`CaseDetail`/`CasesPage`/`TheoryPage`/`SearchPage` 不再挂到导航，保留为未接线代码；`MemoryPage` 迁入设置页记忆子区。
2. **蛛网**：默认只加载当前项目状态与 ego 图（根=当前项目、depth 2、limit 80、边默认 evidence），不预载 project/case/theory 整表；节点 `+`/`−` 展开决定/锚点；高级关系工具保留（路径、边清单/复制、overlay 加删边）；搜索按需（`top=20` 起，每次 +20，上限 100；空查询须选范围，选范围即浏览）；节点与搜索结果点开走 `/okf/entry` 新标签（`noopener`），结果可「以此为中心」把图根归一到 project/case/theory。
3. **设置**：记忆（默认；`MemoryPage` 原能力：总闸/5 预设/11 个 WIRED/会话模式/候选通过-忽略/只读状态）、知识库（`LibraryManager`，经 `/okf/lib`）、项目（当前项目卡、打开项目页、AgentAsk、Picker）三子区；只挂载当前子区，不是 91/80 全量设置页。
4. **条目页**：`GET /okf/entry?ref=<ref>&project=<pid>&library=<lib>` 只读服务端 HTML，支持项目总览/项目概念/决定/锚点、案例/决定/锚点、理论包/节点；安全 Markdown 与转义、结构化字段、关系区；内部链接保留 `ref`/`project`/`library`/`theme`；严格 CSP、无外部资源；400/404 友好 HTML；不记 activity、不写文件、不要求 `x-scribe`、不调用 `buildSearch`/`buildGraph`/`buildProject`；复用 `buildCase`/`buildTheory`/`buildAnchor` 与 `loadProjectCached`（仅项目总览带 readiness），与 `/okf/net` 口径一致。
5. **兼容面**：`/okf/net`、`/okf/net/memory`、`/okf/net/overlay`、`/okf/lib`、`/okf/viz` 等路由与行为不变；`/okf/net/project|case|theory` 仍是公开只读端点，但蛛网页不再调用。旧六页与旧决策保留为历史，不再作为当前 UI 描述；旧面板决定中「第 6 页」的页面位置由本决定取代，`/okf/net/memory` 与 11 个 WIRED 子集继续有效。

## 边界

- 不做缓存（范围 2）与虚拟滚动（范围 3）；成本控制靠默认根/深度/limit 80、搜索上限 100、只挂当前子区；超限只给省略/提示。
- 搜索无 offset/cursor；「加载更多」是扩大 `top` 重发，不是稳定游标分页。
- `/okf/entry` 只读，无编辑/评论/审批/客户端数据加载；是 `index.js` 新路由，运行中的 `dsh-web` 需重启才加载。
- 旧六页组件是死代码而非当前 UI；清理与断言迁移留待后续。
- 本轮未做真实浏览器走查；测试全绿只证明断言，不是验收。
