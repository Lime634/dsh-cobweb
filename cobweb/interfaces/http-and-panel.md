---
type: Interface
title: HTTP 端点、/okf/net 与两页原生面板
description: HTTP 端点、/okf/net raw handler 与 overlay POST、面板专用 /okf/net/memory、/okf/lib 动作头、两页原生面板（蛛网/设置；设置页「记忆」子区，旧六页已删）、只读 /okf/entry、面板错误/busy/焦点、能答边界与未做项。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:33.526Z" }
tags: [ interface, http, panel ]
paths: [ index.js, client.js, src/net/api.js, src/net/model.js, src/net/graph.js, src/net/core.js, src/memory/panel.js, src/cobweb/projects.js, src/cobweb/overlay.js, viewer/tokens.css, viewer/dash.js, locale/zh.json, locale/en.json, test/net-api.test.js, test/glue-web.test.js, test/client-wiring.test.js, test/integration-hardening.test.js, test/retrieval-memory-hardening.test.js, test/memory-panel.test.js, docs/plans/15-memory-panel.md, skills/memory.md, test/memory-skill.test.js, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md" ]
---

# 路由（`index.js` 的 `ctx.inject([webServer])`）

| 路径 | 现状 |
|---|---|
| `/okf/net` | 网络面板 API（P5）：**注册为 prefix raw handler**（`webServer.register({kind:'prefix', path:'/okf/net', handler: createNetHttpHandler(netHandler)})`，2026-12-23 改；不是只答 GET/HEAD 的 resource，`POST /okf/net/overlay` 真正可达）。`GET`/`HEAD` 只读端点 `''`/`state`/`project`/`case`/`theory`/`search`/`graph`/`anchor`；`POST /okf/net/overlay` 只写 `$STATE/overlay/`；2026-12-26 新增面板专用 `GET/POST /okf/net/memory`（记忆状态与设置/候选确认，`?library=` 忽略，见下节）；其它方法 405。所有 `/okf/net/*` 要求 `x-scribe: 1`（缺→403 `E_FORBIDDEN`）；`?library=` 对网络端点走 `withLibrary`；`?session=`/`?project=` 解析当前项目。错误 `{schema, ok:false, error:{code,message,detail?}}`，状态码 400/403/404/405/409/500/503；不回堆栈；HEAD 无响应体。 |
| `/okf/lib` | 保留（设置页「知识库」仍用 `state`/`show`/`catalog`/`act`/`check`/`eval`；`ask`/`concept`/`dashboard` 留兼容，旧页/记忆子区不调）。写动作要求 `x-scribe: 1`；**`ask`/`concept`/`eval` 虽为 GET，但会写账本（`influence.jsonl`）或全库扫描，2026-12-23 起也要求 `x-scribe: 1`（无头 403 且不落账）**；`?library=` 切库。 |
| `/okf/dash` | 保留一版兼容旧书签（代码注释已标 deprecated）；新面板不再引用、不再用 iframe；下一版与 `viewer/dash.*`、`/okf/lib/dashboard` 一起删。`sandbox` CSP。 |
| `/okf/viz/<key>` | 保留；`<key>` 是包名或登记哈希，不是路径。 |
| `/okf/sample` | 随包示例包静态图页；不走库、不花 token。 |
| `/okf/tokens.css` | 面板与独立页共用的设计令牌（角色色/信任/状态；明暗两套）。 |

# `/okf/net` 参数与行为

- **传输层（2026-12-23）**：`createNetHandler`（Fetch 风格分派）外由 `createNetHttpHandler` 适配 node `IncomingMessage`→`Request`→`Response` 写回 `res`；保留错误统一 JSON、HEAD 无 body、`x-scribe` 语义与 POST 体 16KB 上限（适配层最多保留 cap+1 字节、其余排空不缓存，超限由处理器报 `E_BODY_TOO_LARGE` 400）；只读端点 POST → 405 `E_METHOD`；未知路径 404；无 `x-scribe` 403。
- `GET /okf/net/state`：bootstrap（不记日志）——库信息/库列表、已注册项目（可达/计数/警示数）、`resolution`（explicit/session/default/none、`stale`/`reason`）、`current`、`binding`/`default`、`counts`、`readiness` 摘要。
- `GET /okf/net/project?project=&session=`：当前项目详情（`project`/`basis`/`methods`/`decisions`/`adoption`/`consultation`/`readiness`/`health`/`activity`/`overlay`）；无 current → 409 `E_NO_PROJECT`。
- `GET /okf/net/case?ref=case:<id>[#dN]`：案例概览/决定/锚点/失败/检查/对齐/同问题/被引；`#aN` 走 `/anchor`；详情读记 `open`（`source:'panel'`）。
- `GET /okf/net/theory[?ref=|?pack=]`：索引（包/被采纳 top/role 计数）或详情（正文切片、版本状态、影响、cites、查阅）；`ref` 详情记 `open`。
- `GET /okf/net/search?q=&scope=all|project|case|theory&pack=&family=&question_key=&anchor_kind=&role=&top=&project=`：候选上限 200，`facets`/`groups`（按主 `question_key`）/`hint`；`role`/`anchor_kind` 在候选内收窄；空 query 且无过滤/引用 → 400 `E_EMPTY_QUERY`；记 `search`。
- `GET /okf/net/graph?root=&depth=2&edges=&expand=&role=&question_key=&from=&to=&limit=80`：ego 派生图（根=当前项目或 `case:…`/`theory:…`）；边组：结构 `contains`（常开）、证据（`informed_by`/`implements`/`based_on`/`superseded_by` 默认开）、引用/导航（`cites`/`related`/`same_question`）、推断（overlay `aligns_with`）、个人（overlay `related`）；`path` 做当前图内 BFS；节点/边上限 80/160 截断并标 `truncated`；**不做全局力导向、不扫全库**。
- `GET /okf/net/anchor?ref=<node>#aN`：锚点切片、`implements`、声明边；`#Lx-Ly` 给行段，符号/标题找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`；URL 锚点只回 `source.url` 不抓取；记 `open`。
- `POST /okf/net/overlay`：`op ∈ add_edge|remove_edge|add_note|remove_note|pin|unpin`；`scope` 是当前页根对象；`add_edge` 至少一端在 scope 内（否则 400 `E_OVERLAY_EDGE`），`aligns_with` 须非空 `evidence`；`by` 由服务端填 `human:<user>`（拿不到用 `human:local`，永不接受 `ai:`）；`at`/`note_seq` 服务端填；锁冲突 409 `E_LOCKED`；body ≤16KB（超限 400 `E_BODY_TOO_LARGE`；`content-type` 若非空须为 `application/json`，否则 400 `E_CONTENT_TYPE`）；只写 overlay，不写项目/案例/理论/basis/`influences`/activity。

- **`GET/POST /okf/net/memory`（面板专用子集，2026-12-26）**：`x-scribe: 1`、JSON、POST ≤16KB；`?session=&cwd=` 只在 query；`cwd` 须绝对/存在/目录/无 NUL/≤4096；`?library=` 忽略；actor 由服务端固定 `human:<userName>`，请求体不得带 `actor/verified/status`（未知键 400 `E_ARGS`）；schema `dsh-cobweb/memory@1`。GET 只读返回 `{schema,ok,as_of,status,controls,review}`；controls 只含 11 个 WIRED 方法 + 5 预设 + 会话模式；review pending 上限 20。POST `{action, ...}`：`enabled|preset|set|mode|approve|dismiss|reset`；成功 `{schema,ok,as_of,result,state}`（state 即动作后完整 GET 形状）；错误同形状 `{schema,ok:false,as_of,error}`，`E_NOT_READY` 503（service 未初始化）；`approve/dismiss` 复用 service 人确认；`set` 面板侧补校 `WRT-01`/`INJ-06`/`LIF-01`。不是通用记忆 API；详情与边界见 [记忆运行时接口](memory-runtime.md) 与 [15](../../docs/plans/15-memory-panel.md)。

**activity 边界**：`search` 记 `search`，`case?ref=`、`theory?ref=`、`anchor?ref=` 记 `open`（`source:'panel'`）；`state`/`project`/列表/图谱不记。只记查阅、不是采纳（采纳只看 `influences`）；直接读文件不在日志里；计数是下限。

# 当前项目绑定（HTTP 无 cwd）

- 解析顺序：显式 `?project=p-…`（面板 tab 级选择，存 `sessionStorage`）> `bindings.json.sessions[<sid>]` > `bindings.json.default` > 无；`stale`（未注册/根缺失/basis 坏）不回落，显示原因 + 重选。
- 服务端绑定只由 `cobweb_write`（成功后 best-effort 更 session+default）、`/cobweb project use|init` 写；`find/show/check` 只在未显式传 `root` 且读到合法 basis 时更 session（不建 basis、不改 default）；面板**不写** bindings（`POST /okf/net/overlay` 只写 overlay）。`localStorage['cobweb:project:last']` 只作选择器“上次”提示，不自动打开。
- 多项目：列表来自 registry；复制副本同 ID 时显示 root 短路径 +「同 ID=同 lineage，不等于同一份内容」。多库：沿用 `?library=` + `localStorage['cobweb:library']`；项目不随库变。

# 面板（`client.js`，原生 React 两页）

- 一个壳、两页：蛛网（默认；项目 ego 图/关系列表 + 按需搜索 + 高级工具）与设置（记忆/知识库/项目三子区）；旧项目/案例/理论/检索/关系页已按 P0 决定删除；条目详情走只读 `/okf/entry`。三色仍用于角色/图例（**项目橙 / 案例绿 / 理论蓝**），记忆子区为中性色、不占三色语义；导航是唯一 `tablist`。解析到当前项目落蛛网页，解析不到显示选择器/建网卡。





- 设置页「记忆」子区（默认；2026-12-26 面板子集，P0-C 后）：状态条（总闸/预设/会话模式/统计）、总闸开/关（关前出现行内确认）、5 预设（当前项禁用）、11 个 WIRED 方法控件（boolean/triggers/enum/multi/numbers/object/selects；`supported:false` 选项禁用并标「暂不可用」）、本会话 `auto/write-only/off`、候选/争议通过（需二次确认）/忽略（直接提交）、只读依赖/冲突 notices/确认/冲突/过期/issues；成品面板不展示完成度/覆盖台账（24+9+30+17 清单）、pending 清单、方法实现状态/来源或首期用语，notices 为空不渲染（台账在 `/memory status --json` 与项目记录）；不展示 91/80 全量设置。提交成功用返回 `state` 整体替换；失败保留旧状态 + `role="alert"`；刷新丢弃草稿；本地数字范围拦截不发 POST；`WRT-01` 只开受支持选项、`risky` 只读保留；窄栏 420px 无横向溢出。历史/配置里不受支持的值显示为禁用「当前值 · 暂不可用」，须先选可用值再保存，不静默改值。
- 设置页「知识库」与「项目」子区：库管理/状态与项目身份/选择入口；不再有独立项目/案例/理论/检索页。旧页的决策卡、案例/理论正文、跨三类检索与关系图说明属于 16 前历史；现读路径为蛛网 + 按需条目 `/okf/entry` + 设置子区（详见 [16](../../docs/plans/16-two-page-web-ui.md) 与 [P0 决定](../decisions/2026-12-26-p0-cleanup-honest-labels.md)）。
- 三色/令牌：`viewer/tokens.css` 的 `--sb-role-{project,case,theory}`（浅橙/绿/蓝，深色对应）与 `-soft`/`-ink`；信任层沿用 `--sb-tier-*`；role 用中性 chip + 文字（`decisive` 加粗 + 反事实），不用颜色暗示优劣；推断/个人边虚线/点线 + 文字标签。记忆子区不占角色色，状态/开关用文字 + 属性（`aria-checked`/`disabled`/`aria-expanded`），颜色不是唯一提示。
- 中英 locale：`client.js` `inject` 含 `locale`，`ctx.locale.register('dsh-cobweb', {zh,en})`；三处 slot 带 `locale:'dsh-cobweb'`；可读文案进字典（导航/角色/信任/四态/按钮/提示/能答不能答；记忆子区的字段名/状态/提示/确认也进字典），数据内容（标题/正文/`question_key`/`role`/方法 ID 原值）不翻译；`locale/{zh,en}.json` 是插件包元数据。
- 当前态：每处只有一个布尔（`view`/`activeSection`/`caseRef`/`expanded`/`edgeOn`；记忆子区开关/折叠/确认同理）；样式选择器只读 `aria-selected`/`aria-current="location"`/`aria-pressed`/`aria-expanded`/`aria-checked`，不另设当前 class；`tabIndex` 与 `aria-selected` 同一布尔。
- **刷新失败 / busy / 键盘焦点（2026-12-23 修；记忆子区 2026-12-26 同口径）**：任一 `useNet` 刷新失败且已有旧数据时保留旧数据，顶部显示可重试 `StaleError`（`role="alert"`，说明正在显示旧数据，带重试按钮，`scope` 标明来源）；无数据才整块错误；检索失败保留上一次结果。刷新中 root 与各页有 `aria-busy` 与 `net-busy` 小状态文字（`role="status"`），不阻塞操作、不丢旧数据。记忆子区独立维护状态：加载/刷新失败保留旧数据并可重试，提交失败保留当前草稿/旧状态并显示 `role="alert"` 错误，成功用返回 `state` 替换并清草稿；刷新中丢弃未提交草稿；`busy` 时禁用提交。roving tablist 键盘 ←/→/Home/End 切换（两页）时焦点落在新 tab（`net-tab-<id>`），不再被页标题 effect 抢走；鼠标点击仍聚焦页标题；Esc 关详情。回归在 `test/client-wiring.test.js`（静态 + 轻量 vm）。
- 右侧栏滚动与窄栏（2026-12-19 修）：宿主 `.tabBody` 是 `height:100%;overflow:hidden`，`layout="panel"` 的 `.net-app` 自己承担纵向滚动（`flex:1 1 auto;height:100%;min-height:0;overflow:auto`），sticky `.net-head` 用 `top:calc(-1 * var(--sb-pad))` 贴滚动口；全宽页仍由宿主 `.scrollBody` 滚，不套 panel 规则。窄栏加边表单（`minmax(0,1fr)` + 控件 `min-width:0`）与提示词兜底框（`max-width:100%`）不再被 `select` 最长 option/视口宽度撑出面板。回归断言在 `test/client-wiring.test.js`；详见 [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)。

# 能答 / 不能答（写明边界）

- 能：项目现在承诺什么/凭什么/还有什么做法；案例别人怎么做/代价/同问题先例；理论为什么/被谁引用/role/版本；跨三类检索；谁连谁（派生）。
- 不能：影响只有 role+effect+evidence（`decisive` 另有反事实），**没有强度数值**；“更好”只在同 `question_key` 且有 `outcome` 时并排结果，不排名/不打分/不算百分比；`decided_at` 缺失显示「未记录」，不拿 `generated_at` 冒充；查阅（activity）≠ 采纳（`influences`）；推断/个人边默认隐藏并标「推断·非事实·不进证据」；“未发现”不等于“没有”（只查本机注册项目/本机库）。

# 未做 / 边界

- **真人 GUI 走查未做**（2026-12-19 已做 lead + 2 名独立 AI 的 W1–W8 走查，见 `docs/plans/eval/runs/walkthrough-20261219/`；真人 2–3 名、至少 1 名新人仍未做，H4 未判定；不能拿代码走读/审计全绿替代）。
- 关系页是 **M2 简化版**：分层列表 + 简化 SVG + 边清单 + 路径 + overlay 加删边；**无全局力导向/全库根**；`role`/`question_key` 过滤服务端支持、UI 未放控件；`derived_from` 边未画。
- 案例冻结 `freeze`/`add`、人工确认 `verify` 已实现（`verify` 只确认库内新式案例；纯案例库可用）；`cobweb_link` 未做；`/okf/dash` iframe 旧视图已从会话移除但路由保留一版。
- 记忆子区只做面板子集；通用记忆 HTTP/RPC/管理 API、91/80 全量设置页、条目编辑/健康/成本/活动/图谱/Ask/备份恢复 UI 未做；条目/候选通过-忽略的真实 3080 走查未做（临时 dataDir 测试覆盖）；`WRT-01` 历史/配置不支持值须先改选支持值；`LIF-01` 历史缺数字须补齐；面板只验证了 `x-scribe: 1` + 本机部署边界，多用户/远程鉴权/CSRF 令牌未做。
- `client.js` 约 6.2k 行单文件（DSH 客户端模块不能同步 require 拆文件；拆要先上构建）。

## 相关

* [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)
* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md)
* [记忆运行时接口](memory-runtime.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
