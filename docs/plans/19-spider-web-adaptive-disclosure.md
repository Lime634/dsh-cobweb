# 蛛网页自适应与渐进披露（2026-12-27，随 0.4.1 发布）

> 状态：**已实施（随 0.4.1 发布）**。蛛网页（默认页）按面板宽度自适应层数，把推断/个人边与路径、边清单、手工补边收进「高级关系与边类型」，主栏只保留关系中心、层数、证据/引用边与计数；不改 `/okf/net/graph` 契约、默认深度 2、`limit 80`、默认只开证据边或全局无持久图。不设验收/签字。
> 依据：[两页 UI（蛛网/设置）与按需条目 HTML 页](../../cobweb/decisions/2026-12-26-two-page-web-ui.md)、[决定：蛛网页自适应与渐进披露](../../cobweb/decisions/2026-12-27-spider-web-adaptive-disclosure.md)；理论包 `ui-design` 的 [选择越多，反应时间按对数增长](../../../../../../../okf-lib/packs/ui-design/facts/选择越多反应越慢呈对数关系.md) 与 [一次呈现的选项受短时记忆容量限制](../../../../../../../okf-lib/packs/ui-design/facts/一次呈现的选项受短时记忆容量限制.md)（`unverified` 先验，只作设计参考）。本页是实现记录，不是验收报告。

## 1. 问题与目标

- 窄右栏里关系图被挤成横向多列；层数选择与四个边开关固定显示，不随宽度变化；高级关系工具（路径/边清单/手工补边）与基础浏览混在一起，理解成本高，不够渐进。
- 目标：窄栏保持可读的关系列表与较少层数；全宽/全屏再看图与更多层数；主栏只保留定位与最常用筛选；高级内容一次点开、分组清楚；文案书面易懂。

## 2. 实现

### 2.1 宽度判定

- `NetApp` 在 `.net-wrap` 上挂 `ResizeObserver`（`typeof ResizeObserver === 'undefined'` 时跳过），`clientWidth > 0 && < 600` 判为窄栏；与 CSS `@container (min-width: 600px)` 同阈值。窄栏状态经 `pageProps` 传入 `WebPage`。
- 窄栏：CSS 显示关系列表、隐藏分层关系图；`web.narrowHint` 说明「层数最多 2 层；全屏或拉宽可看图与 1–4 层」。
- 全宽/全屏（`layout: 'full'`）：显示分层关系图与 1–4 层。

### 2.2 层数自适应

- `depthOpts = narrow ? ['1', '2'] : ['1', '2', '3', '4']`；`depthShown` 在超限时降回 `'2'`，`api.graph` 与 select 同用 `depthShown`，避免窄栏出现 3/4 层横向溢出。
- 选项显示为「1 层 / 2 层 / 3 层 / 4 层」（`graph.depthOption`）；`graph.depth` 标签改「层数」。
- 默认仍为 2 层；`limit 80`、`root` 归一、`expand`、路径查询参数不变。

### 2.3 主栏与高级关系

- 主栏（图卡片）：关系中心（`graph.root` 改「关系中心」）、层数、`证据`/`引用` 两个边开关、节点/边计数、派生视图说明。
- 若推断或个人边已开启，主栏显示「已开启推断或个人边（见高级关系）」按钮，点击展开高级区，避免开关状态被藏起来。
- 高级关系（按钮展开）：
  1. **更多边类型**：推断、个人两个开关与说明（默认关闭；打开后参与关系图、路径查询与边清单）；
  2. **路径查询**：起点/终点选择、查找路径、清除、结果；
  3. **边清单**：键盘/读屏可用，逐边展开详情、复制与删除 overlay 边；
  4. **添加推断或个人边**：写 overlay 的说明、起终点/类型/说明/证据与提交。
- `graph.edgeList`、`graph.noEdges`、`graph.noRoot`、`graph.addEdge`、`graph.addEdgeNote`、`graph.noPath` 等文案改为书面易懂；`graph.from`/`graph.to` 改「起点/终点」；`graph.kind.*` 改中文标签；`graph.edgeKind.*` 改为中文（依据/实现/基于/取代/引用/相关/同问题/对齐/包含），边清单与窄栏列表不再显示原始 kind；`graph.by`/`graph.at` 改「记录者/时间」；`web.lead`、`web.graphHint`、`web.advanced`、`web.advancedClose` 同步。

### 2.4 不改的部分

- `/okf/net/graph` 请求/响应形状、`depth` 1–4 服务端支持、`limit 80`、默认 `evidence`、根归一与 `/okf/entry` 新标签打开。
- 不新增持久图索引、全局力导向、虚拟滚动、缓存；搜索分页与窄栏列表行为保持。
- 不写项目/案例/理论；手工边仍只写 `$STATE/overlay/`，作者由服务端固定 `human:local`。

## 3. 验证

- 定向：`node --test test/client-wiring.test.js` → **24/24 通过**（新增「蛛网页窄栏适配与渐进披露」1 项）；既有 23 项全部通过。
- 全量：工作区 `node --test test/*.test.js` → **815 项，812 通过，3 失败**（3 项为既有语义层环境断言）；release 副本 → **815 项，812 通过，3 跳过，0 失败**，详见 §3.1。
- 在线生效：`client.js` 为客户端改动，刷新页面加载新客户端后生效；`/okf/net/graph` 契约未变，无需重启服务端。未做真实浏览器逐屏走查。

### 3.1 全量测试实测

- 2026-12-27 工作区全量（Area 1+2 代码与新增测试完成后）：**815 项，812 通过，3 失败，0 跳过**；3 项均为既有语义层环境断言：`test/glue-web.test.js` 2 项（环境存在可选语义层，`dense` 非 null，按“未装可选依赖”编写的断言失败）与 `test/semantic.test.js` 1 项「没有可选依赖时 loadEmbedder 返回 null」（同一语义层可被发现）。真实数据基线测试随库内新增 2 个自设计案例更新为 67 后 6/6 通过；release 副本 **815 项 / 812 通过 / 3 跳过 / 0 失败**。
- 定向：`test/client-wiring.test.js` 24/24 通过（含新增「蛛网页窄栏适配与渐进披露」1 项）。

## 4. 未做与边界

- 未做真实浏览器 600px 阈值逐屏实测、键盘/读屏逐项走查、移动端/触控专项；未测量用户理解成本或效果数字。
- 已同步 `docs/plans/16-two-page-web-ui.md` 后记（修正深度与高级区表述）；README 由 Area 3 整体重写（见 20）；16 正文保留当时实现记录。
- 未改边默认值（仍只开 `evidence`）、未改默认层数（2）、未改图上限（80 节点/160 边）。
- 未实现缓存、虚拟滚动、全局力导向图或跨根并排比较。

## 相关

* [两页 UI（蛛网/设置）与按需条目 HTML 页](../../cobweb/decisions/2026-12-26-two-page-web-ui.md)
* [决定：蛛网页自适应与渐进披露](../../cobweb/decisions/2026-12-27-spider-web-adaptive-disclosure.md)
* [16 两页 UI](./16-two-page-web-ui.md)
* [18 记忆面板文案与渐进披露](./18-memory-panel-copy-and-disclosure.md)
