---
type: Interface
title: HTTP 端点、/okf/net 与五页原生面板
description: /okf/net 七只读端点 + overlay POST、/okf/lib 与 /okf/dash 保留一版；五页面板、三色、绑定、locale/令牌、能答边界与未做项。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T15:49:52.489Z" }
tags: [ interface, http, panel ]
paths: [ index.js, client.js, src/net/api.js, src/net/model.js, src/net/graph.js, src/net/core.js, src/cobweb/projects.js, src/cobweb/overlay.js, viewer/tokens.css, viewer/dash.js, locale/zh.json, locale/en.json, test/net-api.test.js, test/glue-web.test.js, test/client-wiring.test.js ]
---

# 路由（`index.js` 的 `ctx.inject([webServer])`）

| 路径 | 现状 |
|---|---|
| `/okf/net` | 网络面板 API（P5）：单处理器分派；`GET state|project|case|theory|search|graph|anchor`（只读）+ `POST overlay`（唯一写入口，只写 `$STATE/overlay/`）。所有 `/okf/net/*` 要求 `x-scribe: 1`（缺→403 `E_FORBIDDEN`）；`?library=` 走 `withLibrary`；`?session=`/`?project=` 解析当前项目。错误 `{schema, ok:false, error:{code,message,detail?}}`，状态码 400/403/404/405/409/500/503；不回堆栈。 |
| `/okf/lib` | 保留（理论页“库管理”仍用 `state`/`show`/`catalog`/`act`/`check`/`eval`；`ask`/`concept`/`dashboard` 留兼容，新五页不调）。写动作要求 `x-scribe: 1`；`?library=` 切库。 |
| `/okf/dash` | 保留一版兼容旧书签（代码注释已标 deprecated）；新面板不再引用、不再用 iframe；下一版与 `viewer/dash.*`、`/okf/lib/dashboard` 一起删。`sandbox` CSP。 |
| `/okf/viz/<key>` | 保留；`<key>` 是包名或登记哈希，不是路径。 |
| `/okf/sample` | 随包示例包静态图页；不走库、不花 token。 |
| `/okf/tokens.css` | 面板与独立页共用的设计令牌（角色色/信任/状态；明暗两套）。 |

# `/okf/net` 参数与行为

- `GET /okf/net/state`：bootstrap（不记日志）——库信息/库列表、已注册项目（可达/计数/警示数）、`resolution`（explicit/session/default/none、`stale`/`reason`）、`current`、`binding`/`default`、`counts`、`readiness` 摘要。
- `GET /okf/net/project?project=&session=`：当前项目详情（`project`/`basis`/`methods`/`decisions`/`adoption`/`consultation`/`readiness`/`health`/`activity`/`overlay`）；无 current → 409 `E_NO_PROJECT`。
- `GET /okf/net/case?ref=case:<id>[#dN]`：案例概览/决定/锚点/失败/检查/对齐/同问题/被引；`#aN` 走 `/anchor`；详情读记 `open`（`source:'panel'`）。
- `GET /okf/net/theory[?ref=|?pack=]`：索引（包/被采纳 top/role 计数）或详情（正文切片、版本状态、影响、cites、查阅）；`ref` 详情记 `open`。
- `GET /okf/net/search?q=&scope=all|project|case|theory&pack=&family=&question_key=&anchor_kind=&role=&top=&project=`：候选上限 200，`facets`/`groups`（按主 `question_key`）/`hint`；`role`/`anchor_kind` 在候选内收窄；空 query 且无过滤/引用 → 400 `E_EMPTY_QUERY`；记 `search`。
- `GET /okf/net/graph?root=&depth=2&edges=&expand=&role=&question_key=&from=&to=&limit=80`：ego 派生图（根=当前项目或 `case:…`/`theory:…`）；边组：结构 `contains`（常开）、证据（`informed_by`/`implements`/`based_on`/`superseded_by` 默认开）、引用/导航（`cites`/`related`/`same_question`）、推断（overlay `aligns_with`）、个人（overlay `related`）；`path` 做当前图内 BFS；节点/边上限 80/160 截断并标 `truncated`；**不做全局力导向、不扫全库**。
- `GET /okf/net/anchor?ref=<node>#aN`：锚点切片、`implements`、声明边；`#Lx-Ly` 给行段，符号/标题找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`；URL 锚点只回 `source.url` 不抓取；记 `open`。
- `POST /okf/net/overlay`：`op ∈ add_edge|remove_edge|add_note|remove_note|pin|unpin`；`scope` 是当前页根对象；`add_edge` 至少一端在 scope 内（否则 400 `E_OVERLAY_EDGE`），`aligns_with` 须非空 `evidence`；`by` 由服务端填 `human:<user>`（拿不到用 `human:local`，永不接受 `ai:`）；`at`/`note_seq` 服务端填；锁冲突 409 `E_LOCKED`；body ≤16KB；只写 overlay，不写项目/案例/理论/basis/`influences`/activity。

**activity 边界**：`search` 记 `search`，`case?ref=`、`theory?ref=`、`anchor?ref=` 记 `open`（`source:'panel'`）；`state`/`project`/列表/图谱不记。只记查阅、不是采纳（采纳只看 `influences`）；直接读文件不在日志里；计数是下限。

# 当前项目绑定（HTTP 无 cwd）

- 解析顺序：显式 `?project=p-…`（面板 tab 级选择，存 `sessionStorage`）> `bindings.json.sessions[<sid>]` > `bindings.json.default` > 无；`stale`（未注册/根缺失/basis 坏）不回落，显示原因 + 重选。
- 服务端绑定只由 `cobweb_write`（成功后 best-effort 更 session+default）、`/cobweb project use|init` 写；`find/show/check` 只在未显式传 `root` 且读到合法 basis 时更 session（不建 basis、不改 default）；面板**不写** bindings（`POST /okf/net/overlay` 只写 overlay）。`localStorage['cobweb:project:last']` 只作选择器“上次”提示，不自动打开。
- 多项目：列表来自 registry；复制副本同 ID 时显示 root 短路径 +「同 ID=同 lineage，不等于同一份内容」。多库：沿用 `?library=` + `localStorage['cobweb:library']`；项目不随库变。

# 面板（`client.js`，原生 React 五页）

- 一个壳、五页、三类不混：顶部三色导航条（**项目橙 / 案例绿 / 理论蓝**，可写/只读/只读）+ 检索 + 关系；同时是图例与唯一 `tablist`。项目是默认入口：解析到当前项目落项目页，解析不到显示选择器/建网卡。
- 项目页：决策卡（选/为什么/影响 role/反事实/备选/结果/复盘/未回看）、方法/锚点、依据（采纳 vs 查阅）、就绪度、健康/活动（折叠）；可复制“让 agent 评估并更新”提示词（不自动发送/不调模型）。
- 案例页：只读；问题与决定、同问题其他做法、失败/代价/检查、锚点、理论对齐（作者明示 vs 推断开关）、被哪些项目引用、相邻问题。
- 理论页：被决定采纳的理论（按 role 计数，不排序）、包与库管理（原概览/检索/源动作折入）、正文/影响/引用/查阅；推断对齐开关。
- 检索页：跨三类；范围 chips、过滤（`pack`/`family`/`question_key`/`anchor_kind`/`role`）、facets、按问题键分组、匹配原因、OOV 提示；不显示 score；不出现“更好”。
- 关系页（M2 基础版）：默认根=当前项目、深度 2；分层列表（窄栏）+ 分层列 + 简化 SVG（宽版）+ 边清单（键盘/读屏走这里）+ 路径 + 节点/边详情 + overlay 加删边表单；锚点/案例按需展开；超 80 节点/160 边截断；`derived_from` 边未画；不做全局力导向/全库根。
- 三色/令牌：`viewer/tokens.css` 的 `--sb-role-{project,case,theory}`（浅橙/绿/蓝，深色对应）与 `-soft`/`-ink`；信任层沿用 `--sb-tier-*`；role 用中性 chip + 文字（`decisive` 加粗 + 反事实），不用颜色暗示优劣；推断/个人边虚线/点线 + 文字标签。
- 中英 locale：`client.js` `inject` 含 `locale`，`ctx.locale.register('dsh-cobweb', {zh,en})`；三处 slot 带 `locale:'dsh-cobweb'`；可读文案进字典（导航/角色/信任/四态/按钮/提示/能答不能答），数据内容（标题/正文/`question_key`/`role` 原值）不翻译；`locale/{zh,en}.json` 是插件包元数据。
- 当前态：每处只有一个布尔（`view`/`activeSection`/`caseRef`/`expanded`/`edgeOn`）；样式选择器只读 `aria-selected`/`aria-current="location"`/`aria-pressed`/`aria-expanded`，不另设当前 class；`tabIndex` 与 `aria-selected` 同一布尔。
- 右侧栏滚动与窄栏（2026-12-19 修）：宿主 `.tabBody` 是 `height:100%;overflow:hidden`，`layout="panel"` 的 `.net-app` 自己承担纵向滚动（`flex:1 1 auto;height:100%;min-height:0;overflow:auto`），sticky `.net-head` 用 `top:calc(-1 * var(--sb-pad))` 贴滚动口；全宽页仍由宿主 `.scrollBody` 滚，不套 panel 规则。窄栏加边表单（`minmax(0,1fr)` + 控件 `min-width:0`）与提示词兜底框（`max-width:100%`）不再被 `select` 最长 option/视口宽度撑出面板。回归断言在 `test/client-wiring.test.js`；详见 [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)。

# 能答 / 不能答（写明边界）

- 能：项目现在承诺什么/凭什么/还有什么做法；案例别人怎么做/代价/同问题先例；理论为什么/被谁引用/role/版本；跨三类检索；谁连谁（派生）。
- 不能：影响只有 role+effect+evidence（`decisive` 另有反事实），**没有强度数值**；“更好”只在同 `question_key` 且有 `outcome` 时并排结果，不排名/不打分/不算百分比；`decided_at` 缺失显示「未记录」，不拿 `generated_at` 冒充；查阅（activity）≠ 采纳（`influences`）；推断/个人边默认隐藏并标「推断·非事实·不进证据」；“未发现”不等于“没有”（只查本机注册项目/本机库）。

# 未做 / 边界

- **真人 GUI 走查未做**（2026-12-19 已做 lead + 2 名独立 AI 的 W1–W8 走查，见 `docs/plans/eval/runs/walkthrough-20261219/`；真人 2–3 名、至少 1 名新人仍未做，H4 未判定；不能拿代码走读/审计全绿替代）。
- 关系页是 **M2 简化版**：分层列表 + 简化 SVG + 边清单 + 路径 + overlay 加删边；**无全局力导向/全库根**；`role`/`question_key` 过滤服务端支持、UI 未放控件；`derived_from` 边未画。
- 案例冻结 `freeze`/`add` 已实现；`cobweb_link` 未做；`/okf/dash` iframe 旧视图已从会话移除但路由保留一版。
- `client.js` 约 4.7k 行单文件（DSH 客户端模块不能同步 require 拆文件；拆要先上构建）。

## 相关

* [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)
* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md)
