---
type: Decision
title: 蛛网页自适应与渐进披露：窄栏列表与 1–2 层，推断/个人边与关系工具收进高级关系
description: 蛛网页按面板宽度（<600px）自适应：窄栏显示关系列表且层数最多 2 层，全宽/全屏显示关系图与 1–4 层；主栏只留关系中心、层数、证据/引用边与计数，推断/个人边、路径查询、边清单与手工补边收进「高级关系与边类型」；契约与默认不变。
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-27T09:31:04.338Z" }
paths: [ docs/plans/19-spider-web-adaptive-disclosure.md, client.js, test/client-wiring.test.js ]
refs: [ ui-design/facts/选择越多反应越慢呈对数关系.md, ui-design/facts/一次呈现的选项受短时记忆容量限制.md, ui-design/index.md ]
tags: [ decision, panel, web, graph, disclosure ]
anchors: [ { id: a1, at: "client.js#WebPage", kind: function, note: 层数自适应、主栏/高级关系分组与边开关 }, { id: a2, at: "client.js#NetApp", kind: function, note: 容器宽度观察与 narrow 传入 } ]
question_key: panel.web_adaptive_disclosure
options: [ 保持固定 3 层与 4 个边开关，仅改文案, 窄栏隐藏控件且不提供替代入口, 按容器宽度自适应层数，并把推断/个人边与关系工具折叠到高级关系 ]
choice: 按容器宽度自适应层数，并把推断/个人边与关系工具折叠到高级关系
why: 窄右栏里 3–4 层关系图会横向溢出，四个边开关与路径/边清单/手工补边同时暴露也抬高了理解成本。用与 CSS 同阈值的宽度判定让窄栏只展示关系列表与 1–2 层，全宽/全屏再看关系图与 1–4 层；主栏保留关系中心、层数、证据/引用边与计数，其余收进高级关系，既适配可用空间又保持所有能力可达。
decided_at: "2026-12-27T17:30:52+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", role: constraint, effect: 保留当前项目 ego 图（默认深度 2、limit 80、默认只开 evidence）、根归一与节点/结果经 /okf/entry 新标签打开，不新增全局图或预载整表, evidence: 该决定：蛛网默认只加载当前项目根的状态与 ego 图（深度 2、上限 80），边默认 evidence；节点与搜索结果统一在新标签打开只读 HTML 页；无持久图索引、全局力导向图。 }, { node: "theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/facts/选择越多反应越慢呈对数关系.md", role: framing, effect: 把常用动作从同级选项里拎出并分组，而不是把四个边开关与关系工具都铺在首屏, evidence: Fact：Hick 定律下反应时间随选项数对数增长；对界面设计的含义是把常用动作从一堆同级选项里拎出来（分组、默认值、命令面板）比都摆出来快得多。, version: "sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b" }, { node: "theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/facts/一次呈现的选项受短时记忆容量限制.md", role: framing, effect: 首屏并发控件压到少数几个，推断/个人边与关系工具由高级区承载, evidence: Fact：短时记忆一次约保持 7±2 个组块，超出需要外部结构承载；对界面设计的含义是筛选器、菜单、分组不要一口气平铺几十项，用分组与渐进披露把并发选项压到个位数。, version: "sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b" } ]
alternatives: [ { option: 保持固定 3 层与 4 个边开关，仅改文案, rejected_because: 窄栏仍会横向溢出，且四个边开关与高级工具仍同时暴露在首屏。 }, { option: 窄栏隐藏控件且不提供替代入口, rejected_because: 会丢失层数与边筛选能力；窄栏用户无法进入路径/边清单等既有能力。 }, { option: 窄栏只显示列表、完全移除关系图入口, rejected_because: 窄栏用户仍有看图需求；保留全屏/拉宽后可看关系图与 1–4 层更完整。 } ]
---

## 决定

**蛛网页按面板宽度自适应，并按渐进披露分层信息**：

1. **宽度判定**：`NetApp` 在 `.net-wrap` 上用 `ResizeObserver` 判定 `clientWidth > 0 && < 600` 为窄栏，与 CSS `@container (min-width: 600px)` 同阈值；状态经 `pageProps` 传给 `WebPage`。
2. **层数自适应**：窄栏层数选项 1–2 层（默认 2，超限降回 2），全宽/全屏 1–4 层；`api.graph` 与下拉都使用 `depthShown`，避免窄栏 3/4 层横向溢出。显示为「1 层 / 2 层 / 3 层 / 4 层」。
3. **主栏只留定位与最常用筛选**：关系中心、层数、证据与引用两个边开关、节点/边计数、派生视图说明。
4. **高级关系与边类型**（按钮展开，一次分组）：
   - 更多边类型：推断、个人开关（默认关闭；打开后参与关系图、路径查询、边清单）；
   - 路径查询：起点/终点、查找、清除、结果；
   - 边清单：逐边展开详情、复制、删除 overlay 边；
   - 添加推断或个人边：起终点、类型、说明、证据，写 `$STATE/overlay/`。
5. **状态可见**：若推断或个人边已开启，主栏显示「已开启推断或个人边（见高级关系）」按钮并可直接展开高级区。
6. **文案书面化**：层数、关系中心、起点/终点、关系类型、记录者/时间、高级关系与边类型等改为书面易懂；`graph.noEdges`、`graph.noRoot`、`graph.noPath` 等去掉对旧页面（案例/理论页）的引用，指向当前搜索与新标签条目页。
7. **不变**：`/okf/net/graph` 契约、服务端 1–4 层支持、默认层数 2、`limit 80`、默认只开 `evidence`、根归一、`expand`、节点/结果经 `/okf/entry` 新标签打开；不新增持久图索引、全局力导向、缓存或虚拟滚动。

## 为什么

- 窄右栏（约 600px 内容宽）里 3–4 层、每列 200px 的关系图会横向溢出；而层数与四个边开关固定显示，不论宽度，既挤占首屏又不随可用空间调整。
- 四个边开关、路径/边清单/手工补边与基础浏览同时暴露，初次使用者需要先理解“派生视图、evidence/refs/inferred/personal、overlay、node/edge”等工程结构；把推断/个人边与关系工具收进一个高级区后，首屏只剩定位、层数、两种主边与计数。
- 库内 UI 先验支持减少同级选项与推迟细节：Hick 结论把常用动作从同级选项里拎出（分组、默认值）比全部铺开更快；短时记忆容量结论要求筛选器、菜单、分组不要一口气平铺几十项，用渐进披露把并发选项压到个位数。两条均为 `unverified` 的纸面先验，只作设计参考，不是本项目实测。

## 边界与不做

- 不改服务端图算法、端点形状、层数/截断上限与默认边；不写项目/案例/理论，手工边仍只写 overlay。
- 未做真实浏览器逐屏走查、触控专项、读屏逐项核查或效果数字；测试只证明结构与文案断言。
- 未改 README 与 16 号计划中的旧「深度 1–3」描述（README 全量重构归入后续版本；16 保留为当时记录）。
- 未实现缓存、虚拟滚动、全局力导向图或跨根并排比较。

## 相关

* [两页 UI（蛛网/设置）与按需条目 HTML 页](2026-12-26-two-page-web-ui.md)
* [记忆面板文案与渐进披露](2026-12-27-memory-panel-copy-disclosure.md)
* [记忆运行时边界](../constraints/memory-runtime-boundaries-2026-12-26.md)
