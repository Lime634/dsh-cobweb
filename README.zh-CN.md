<p align="center" dir="ltr">
  <a href="README.md">English</a> ·
  <b>简体中文</b>
</p>

<p align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-cobweb">
</p>

<h1 align="center">dsh-cobweb</h1>

<p align="center">
  理论、案例、项目决策 → <strong>一张派生网络</strong><br>
  <sub>DeepSeek Harness 插件 · 项目优先记忆 · 只读案例与理论 · 4 个 cobweb + 6 个 memory 工具 · 原生两页面板（蛛网 + 设置）</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb 是 DeepSeek Harness（DSH）的**项目优先记忆**插件。项目根下的 `<项目根>/cobweb/` 是 OKF v0.3 扩展，由维护项目的 agent 在改工程时读取和维护。围绕它，插件还维护本地 OKF 知识库（理论包）、只读案例语料和用户级笔记，并用**声明数据 + 派生视图**把三者连起来：

- **理论**（`~/okf-lib/packs/`，只读）：按内容摘要固定版本的 OKF 概念包。
- **案例**（`~/okf-lib/cases/`，只读）：包内旧案例 + 新式 OKF 案例包格式，配有逐字引文的 `annotations` 侧车。
- **项目**（`<项目根>/cobweb/`，可写）：七类概念、结构化 `Decision` 字段、锚点、`basis.json`，以及引用理论与案例的 `influences`。

这张网不是另一份图存储。边由声明（`influences`、`implements`、`superseded_by`、`anchors`、相同 `question_key`）和用户级 overlay 笔记派生；不自动排名，没有记录证据时不说“更好”。

> **0.4.0 已发布到 GitHub 与个人索引** —— GitHub tag [`v0.4.0`](https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.0)（附件 `dsh-cobweb-0.4.0.tgz`）与 [个人 DSH 插件索引](https://lime634.github.io/dsh-cobweb/market/)（0.4.0 为钉住 git commit 的条目；npm 0.3.1 条目保留为回退）。DSH.SO 条目仍在待审核队列。**npm：** `dsh-cobweb@0.4.0` **尚未上 npm** —— 本机 `npm publish` 返回 E404、`npm whoami` 返回 E401（本地 token 无发布权限），npm `latest` 仍为 [`dsh-cobweb@0.3.1`](https://www.npmjs.com/package/dsh-cobweb)。有发布权限的维护者在发布副本跑 `npm publish` 即可补齐该渠道。0.4.0 新增**通用记忆首期**（11 个 WIRED 控件、5 预设、6 个 `memory_*`、`/memory`、可选召回/注入与轮末捕获）、**记忆面板**（设置 → 记忆，专用 `/okf/net/memory`）、**两页 Web/设置 UI** 与只读 `/okf/entry` 页、bundled **`memory` skill**，以及 **P0 清理**（删除未接线旧页；成品面板移除内部完成度会计，台账留在 `/memory status --json` 与项目记录）；同时收录 2026-12-23 的加固/去用户化整改。旧 scoped [`@lime634/dsh-cobweb@0.3.0`](https://www.npmjs.com/package/@lime634/dsh-cobweb) 与旧名 [`@lime634/dsh-scribe`](https://www.npmjs.com/package/@lime634/dsh-scribe)（0.2.1 / 0.0.0-stage）均已 deprecated —— 请用 `dsh-cobweb`（npm 现为 0.3.1；0.4.0 经 GitHub/索引安装）。已知边界：记忆运行时仍是首期切片（只有 11 个可单独拨的方法；12 项 design 不做；无审批瀑布、模型总结捕获、语义/图/因果召回、外部/团队/同步/云/自更新）；不设验收/排名。见[安装](#安装)与 [CHANGELOG.md](CHANGELOG.md)。

## 曾用名 dsh-scribe

2026-12-19，项目由 `dsh-scribe` 全量更名为 `dsh-cobweb`。更名前被放弃的旧 `dsh-cobweb` 原型已移至 `dsh-cobweb-old-20261219`，不在本代码库中。为兼容仍依赖旧名的会话/客户端，保留一版旧名入口：

| 表面 | 0.4.0 |
|---|---|
| 包 | `dsh-cobweb`（0.3.1 起裸名）；`@lime634/dsh-cobweb@0.3.0` 与旧名 `@lime634/dsh-scribe` 均已 deprecated |
| 命令 | `/cobweb` 为主；`/scribe` 保留一版，指向同一 handler |
| 工具 | `cobweb_find`、`cobweb_show`、`cobweb_write`、`cobweb_check`；`scribe_ask` / `scribe_show` 保留一版别名 |
| 状态目录 | `~/.local/state/dsh-cobweb`（旧 `dsh-scribe` 只作回退读取） |
| 环境变量 | `DSH_COBWEB_*` 为主；旧 `DSH_SCRIBE_*` 只作回退读取 |
| 生成署名 | `dsh-cobweb/<版本>` |
| HTTP 头 | `x-scribe: 1` 保留；提示词段 id `scribe:library`、`scribe:library-map` 保留 |
| 已移除 | `/scribe run`、`scribe_list`、`scribe_lint`、`scribe_case`、`scribe_build`、`scribe_fill` 与 6 个验收工具不再注册 |

`/blueprint` 只保留 `lint`。完整变更见 [CHANGELOG.md](CHANGELOG.md)（0.3.1 仅包名/文档修正；0.4.0 收录 2026-12-23 的加固/去用户化整改与 2026-12-26 的记忆、两页 UI、面板工作）。

## 目录

- [功能](#功能)
- [三类对象如何协同](#三类对象如何协同)
- [项目知识网](#项目知识网)
- [案例](#案例)
- [理论](#理论)
- [检索与模型工具](#检索与模型工具)
- [面板](#面板)
- [命令](#命令)
- [HTTP 接口](#http-接口)
- [安装](#安装)
- [配置与状态](#配置与状态)
- [验证现状](#验证现状)
- [边界](#边界)
- [文档](#文档)
- [许可](#许可)

## 功能

- **项目网。** `<项目根>/cobweb/` 记录项目是什么、怎么搭起来、有哪些契约和做法、什么不能破，以及*为什么*做某个决定。agent 通过 4 个 `cobweb_*` 工具读写。
- **每轮项目地图。** 提示词段只注入项目网入口和概念标题（默认约 200 token），不注入正文；有当前用户消息或项目 overlay 置顶时，另带最多 5 条相关/置顶切片（置顶最多 3 条，其余为当前消息词面命中；只给标题[类型]与命中原因，与地图共享预算）。项目有标记但还没有项目网时，只给一句建网提示。
- **只读案例。** 包内 12 个旧案例之外，新增 `<库>/cases/<id>/` 的 OKF 案例包格式（`assets/src/` 下是快照源文件、锚点指向源文件、`case.md` 带结构化决定）。`annotations.json` 提供推断的 `question_key`、锚点与备选，附逐字引文；它不覆盖案例，也不改信任层。只读案例库（只有 `cases/`、没有 `packs/`）也能被发现、冻结与确认。
- **案例人工确认。** `/cobweb case verify <c-id> [--by human:<id>]` 只确认库内新式案例：追加 `human:` verified、`draft → stable`、写案例 `log.md`；旧式与外部案例只读。这是人确认，不是验收。
- **Decision 由 agent 自己拥有。** 决定可原地修订、删除或改类型（定义字段可改写；`deprecated` 可改回；`superseded_by` 可选/可改）；`outcome`/`review` 只是可选的事后记录，不设复盘流程。项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源。
- **带摘要的理论。** 本地 OKF 包保留概念、出处与信任层。决定按实际用过的理论版本（`pack@digest`）固定；版本过期或缺失会显示出来，不静默改写历史决定。
- **一套词面检索。** 项目概念、案例决定/锚点、理论节点共用同一实现，分三桶返回。`cobweb_find` 给命中卡片（含 `status`；可按 `path`/`at` 找项目文件与锚点），`cobweb_show` 按切片打开。
- **入库可续跑。** `/cobweb ingest` 单次默认至多 24 段；超过或失败段会显式记录并提示，再次入库同一文档从第一个未处理段续跑。只有完整且无失败的同 hash 文档才跳过。
- **原生面板（两页）。** 右侧面板整合为两页：**蛛网**（关系视图，默认）与**设置**（记忆、知识库、项目；默认记忆）。蛛网默认只加载当前项目的状态与 ego 图（根=当前项目、深度 2、上限 80），搜索按需（先 20 条，每次“加载更多”+20，上限 100；空查询需先选范围），点节点/结果在新标签打开只读 `/okf/entry` HTML 页；设置页只挂载当前子区。旧六页组件（`ProjectPage`、`CaseDetail`、`CasesPage`、`TheoryPage`、`SearchPage`）已按 P0 决定删除，不是当前 UI。
- **不做验收、不自动下判断。** 没有报告、门、签字、评分卡或项目流程。`cobweb_check` 只校结构，不校真假；没有功能会自动挑“最佳选项”或把案例排名成“更好”。

### 两页面板与条目 HTML 页（2026-12-26，0.4.0）

面板从六页整合为**两页——蛛网与设置**，条目详情移出面板、改为只读服务端 HTML 页：

- **蛛网（默认）**：默认只拉当前项目的一根 ego 图（`depth 2`、`limit 80`、默认只开 `evidence` 边），可切深度 1–3 与边开关；节点 `+`/`−` 展开内部决定/锚点；高级关系工具（路径、边清单、复制、overlay 加删边）；搜索按需。**不预载**项目/案例/理论整表。
- **搜索按需**：提交后 `top=20`；“再看 20 条”重发 `min(100, top + 20)`；空查询只在选定范围（项目/案例/理论）时浏览；没有 offset/cursor。点结果打开条目页，或“以此为中心”把图根切到该条目所在的项目/案例/理论包。
- **设置**：三个子区——**记忆**（默认；总闸、5 预设、11 个 WIRED 控件、本会话模式、候选/争议通过或忽略、依赖/冲突提示；成品面板不显示内部完成度/覆盖会计、pending 清单与只读方法台账，状态留在 `/memory status --json` 与项目记录）、**知识库**（`/okf/lib` 上的库管理动作）、**项目**（当前项目卡、打开项目页、AgentAsk、项目选择器）。只挂载当前子区；不是 91/80 项全量设置页。
- **条目页（`GET /okf/entry?ref=<ref>&project=<pid>&library=<lib>`）**：只读服务端 HTML，支持 `project:<pid>`（总览）与项目概念/决定/锚点、`case:<id>` 及 `#dN`/`#aN`、`theory:<pack>` 与 `@digest/<rel>`。安全 Markdown、结构化字段、关系列表、可复制 ref；内部链接保留 `ref` + `project` + `library`（+ `theme`）；严格 CSP、无外部资源；400/404 为友好 HTML。**不要求 `x-scribe`、不记 activity、不写文件**；不调用 `buildSearch`/`buildGraph`/`buildProject`，复用 `buildCase`/`buildTheory`/`buildAnchor` 与 `loadProjectCached`（仅项目总览取 readiness）。
- **已知边界**：不做缓存（2）与虚拟滚动（3）；搜索上限 100 且无 offset；图 80 节点/160 边；`/okf/entry` 只读（不能编辑/评论/审批）；旧六页组件已按 P0 决定删除（旧边界断言已更新）。`/okf/entry` 是新服务端路由，运行中的 `dsh-web` 需重启才生效；仅客户端页面改动刷新即可。见 [16 两页 UI](docs/plans/16-two-page-web-ui.md)。

### 通用记忆（2026-12-26 首期，0.4.0）

除项目知识网外，插件新增了一套**通用记忆**（`src/memory/`），按 [12 覆盖](docs/plans/12-memory-coverage-v1.md) → [13 开关](docs/plans/13-memory-switches-v1.md) → [14 首期实现记录](docs/plans/14-memory-first-slice.md) 落地首期切片：

- **默认 manual**：`memory.enabled` 默认开、`preset=manual`；不自动捕获、不自动注入、不订阅 `session/event`、不后台/不联网。`balanced` 只是推荐高亮，用户选了才生效（`/memory preset balanced`）。
- **91 项注册表 / 5 预设**：40 implemented / 34 partial / 17 design（80 个可配置 M/O 中 31/32/17；`CTL-04/05/10` 因面板/HTTP 子集改为 partial；`CTL-09` 随 bundled memory skill/指南升为 implemented）；**只有 11 个 WIRED 方法能由 `/memory set` 单独改并改变运行**（CAP-01/02、STO-01/02、INJ-01/04/05/06/08、LIF-01、WRT-01）。其余 implemented 为恒开/命令可用但开关未接线，partial 是子集可用但开关未接线（4 项已接线在可拨区），design 是未实现；`set` 拒绝、配置覆盖启动拒绝；预设改成不同值时进 `pending:unwired`。未实现/不支持的值（如 `STO-01=okf`、`INJ-05=full-or-near-full`）与未实现工具组（`memory_admin`/`memory_causal`）进 `pending`，不注册假工具。
- **依赖/冲突用非阻塞 notices（13 个 code，首期偏差提示留在 `/memory status`）**：`src/memory/relations.js` 的 13 个 code 覆盖 11 个 WIRED 组合（如 `INJ-04` 开而 `INJ-01` 关、`INJ-01` 开而 `INJ-08` 关、CAP-02 同步首期无 LIF-07 队列、`INJ-05` 摘要值只给地图/片段、写策略关闭、作用域全关）。在 `/memory status`、`preset`、`set`、`status --json`（`memory.notices`）与 `memory_status` 展示；**不改解析值、不阻塞保存、不进 `pending`**；`pending` 仍只表示未实现/未接线/值不支持。13 §9 完整依赖/冲突表与硬拒绝/自动禁用未做。
- **6 个模型工具**：`memory_search` / `memory_read` / `memory_write` / `memory_forget` / `memory_status` / `memory_review`；不能写 `verified`、不能批准候选、不能硬删。
- **两个 bundled skill**：保留 `cobweb`（项目网/OKF/决定规则 + 与通用记忆的分工，并指向 memory skill）；新增 `memory`（CTL-09：何时读写、6 个工具、direct/candidate、人工确认、设置 → 记忆面板指南、当前限制；不写 `cobweb/`）。记忆 skill 面向 agent；面向人的面板/用法指南见本节与 [17](docs/plans/17-memory-skill-and-panel-guide.md)。
- **`/memory` 命令**：总闸/预设/自定义/工具组/会话模式、显式读写、候选→人确认、审计/健康/预算、导出导入/备份/迁移/trash/help；人确认（approve/dismiss）只以 `human:<userName>` 发生。
- **本地存储**：`$STATE/memory/{user,projects/<key>,sessions/<key>}`；single-md / multi-md 两种主形态（每作用域一个真源）；`backup/restore`、`migrate`、`export/import`；密钥形态写前脱敏；不写 `cobweb/`/库/案例。
- **注入与轮末捕获**：默认关；开后 `memory:recall` 只注入 `active` 且未过期条目（地图+命中、预算 800/6 候选、去重、压缩后重注入）；`turn/end` 的 `completed` 做确定性摘录→候选（不是模型总结）。候选/争议/被取代/过期/归档永不自动注入。
- **面板按键（设置 → 记忆子区，成品视图）**：右侧面板「知识网络」的设置页默认「记忆」子区，可点总闸开/关、5 个预设、11 个 WIRED 方法控件、本会话 `auto/write-only/off`、候选/争议通过（行内确认）/忽略；notices（只留依赖/冲突，首期偏差过滤）、冲突、过期只读展示，notices 为空时不渲染卡片。成品面板**不显示**内部完成度计数、只读常量/未接线/design 台账、pending 清单、方法实现状态/来源与首期用语；这些状态在 `/memory status --json` 与项目记录里。不是 91/80 项全量设置页；按钮走同一 service 写门/人确认，只是 `/memory` 的另一个入口；专用接口 `GET/POST /okf/net/memory`（`x-scribe: 1`、16KB、actor 服务端固定 `human:<userName>`），不新增通用 HTTP/RPC API；面板 GET 不下发完成度台账，`controls={methods,presets,sessionModes}`。WRT-01 只开 `explicit=direct/candidate/off`、`auto=candidate/off`；`risky` 只读保留；若当前值来自历史/配置（如 `explicit=ask`），面板要求先选可用值再保存，不会静默改值。见 [15 记忆面板首期](docs/plans/15-memory-panel.md)、[17 §6](docs/plans/17-memory-skill-and-panel-guide.md)。
- **未做**：91/80 项全量设置页、通用 memory HTTP/RPC/管理 API 与面板之外的客户端、审批瀑布、模型总结捕获/后台/反思、语义/图/因果、外部/团队/同步/云/自更新、条目编辑/硬删/备份恢复/迁移 UI；OKF 原有开关（`cobwebRecall`/`cobwebTokens`/`map`/`subagentHints`/库 recall）继续独立，不并入 `/memory`。`cobweb_*`、`/cobweb` 保持不变；面板是上面的两页 UI，旧六页组件已按 P0 决定删除。

## 三类对象如何协同

| 对象 | 存在哪里 | 谁写 | 身份 |
|---|---|---|---|
| 理论 | `<库>/packs/**`（OKF） | 库入库与人确认；项目网络只读 | `theory:<pack>@sha256:<digest>/<rel>` |
| 案例 | `<库>/packs/*/cases/*.md`（旧）或 `<库>/cases/<id>/`（新） | 对 agent 只读；人用 `/cobweb case freeze\|add` 冻结/登记、`/cobweb case verify` 确认库内新式案例 | `case:c-<10hex>`，另有 `#dN` / `#aN` 锚点 |
| 项目 | `<项目根>/cobweb/` | `cobweb_write` 与 `/cobweb project …`；`basis.json` 存 pin | `project:p-<uuid>`，锚点 `#aN` |

**声明链接。** 项目 `Decision` 带 `question_key`、`options`、`choice`、`why`、`influences[]`，可选 `alternatives`、`outcome`、`review`、`decided_at`。每条影响写明节点（`theory:` / `case:` / 项目概念）、角色（`decisive` / `constraint` / `option` / `framing` / `post_hoc`）、作用与证据；`decisive` 还必须给反事实与证据。锚点（`at: path#Lx-Ly` 或符号）把概念/决定绑到真实代码或文档，`implements` 把概念连到锚点。

**什么算影响。** 只有 `influences` 算。`refs` 引用、搜索命中、打开页面都不算。`activity.jsonl` 只记读过/搜过什么；overlay 笔记与边在用户状态目录，绝不写进项目、证据或 `basis.json`。

**网络派生什么。** 关系页与 `/okf/net/graph` 围绕根（当前项目、案例、理论或包）构建 1–4 层 ego 视图。边分为证据（`influences`、`implements`、`superseded_by`）、引用/导航、推断、个人 overlay。`same_question` 边只在打开引用/导航边时计算；没有持久图索引、全局力导向图，本版也不画 `derived_from` 边。

**一轮典型循环。** 改架构前，agent 先搜（`cobweb_find`）、打开相关决定和案例（`cobweb_show`）、查约束。做选择时写一条 `Decision`：问题键、实际考虑过的选项、选择，以及约束或框定它的理论/案例/项目节点——不知道的字段留空。做完后更新受影响的概念与锚点；决定变化可以直接修订/删除，也可以新建决定并把旧决定标 `deprecated` + `superseded_by`。人可以把工作冻结成新案例，再用 `/cobweb case verify <c-id>` 确认它入案例库。

## 项目知识网

`<项目根>/cobweb/` 是 OKF v0.3 扩展（`okf_version: "0.3"`、`cobweb_version: "0.1"`），有七类概念：

| 类型 | 回答什么 |
|---|---|
| `Overview` | 这个项目是什么，从哪里开始？ |
| `Architecture` | 主要部分是什么，怎么组合？ |
| `Element` | 某个具体组件、目录或数据对象是什么？ |
| `Interface` | 某部分对外提供或消费什么契约？ |
| `Procedure` | 某类重复任务怎么做？ |
| `Constraint` | 什么不能破，为什么？ |
| `Decision` | 选了什么、还考虑过什么、受什么影响？ |

概念都有 `type`、`title`、`description`、`generated: { by, at }`，可选 `paths`、`refs`、`sources`、`tags`、`status`、`verified`、`anchors`。`paths` 必须存在于项目内；`refs` 可指向库内包、理论/案例/项目节点或 URL。写入会重建根与目录 `index.md` 并追加 `log.md`；`cobweb_write` 先校验路径、锚点、引用、Decision 字段与 `influences`，校验失败零落盘。

`cobweb/basis.json` 是唯一保留的非概念文件：项目身份、名称、理论 pin 与可选公开字段。没有 git 仓库和公开链接时，身份用随机 `project_id` 加内容摘要；`git`、`public` 为 null。项目可登记到用户状态、绑定会话，并用 `/cobweb project init|status|list|use` 查看与切换。

写入按项目串行、读回合并，乐观锁 `if_match` 拒绝过期更新（`E_CONFLICT`）；锁键按目录 `realpath` 归一，符号链接别名共用一把锁，过期锁接管走 takeover 门 + tombstone + nonce 校验。写前还会做严格 YAML 往返检查，不能无损读回的值直接 `E_YAML_ROUNDTRIP`、零落盘。

`Decision` 是 agent 自己的判断，可原地修订、删除或改类型（`cobweb_write` 的 `remove:true` 也适用于 Decision；`deprecated` 可改回；`superseded_by` 可选/可改）。字段改写记入 `log.md` 的字段级变化（如 `+outcome`、`~body`）；也可以新建决定并把旧决定标 `deprecated` + `superseded_by`（先建新、再改旧），但那不是唯一做法；`decided_at` 不自动改。`outcome`/`review` 只是可选的事后记录，不设复盘流程。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**——不把用户要求/原话写进 `Constraint`/`Decision`/`why`/`influences`/`refs`。`influences` 的 `version` 可省：`theory`/`case`/外部 `project` 自动钉住；当前项目自身的 `project:` 影响留空（写这条决定本身会改变项目摘要）。`if_match`、`E_CONFLICT` 与 `decisive` 字段校验有效；但工具只校形状，不校真假。

## 案例

两代只读案例并存：

- **旧案例**原样留在 `<库>/packs/*/cases/*.md`（12 个；4 个共 6 条决定，ui-design 8 个 0 决定）。ID 由 `legacy:<pack>/<rel>` 推导。
- **新式案例包**在 `<库>/cases/<id>/`，含 `index.md`、`case.md`、`assets/src/**`。`case.md` 有 `case_id`、frontmatter 决定、失败、checks、锚点、`sources` 与 `snapshot`（复制的文件 + 指纹）。锚点指向复制后的源文件，库移动后证据仍在。

`<库>/cases/annotations.json` 是旧 12 案例的推断侧车：35 条 `question_key`、40 个锚点、6 条决定的 options/alternatives，每条都有逐字引文与 `inferred: true`。它不进声明证据、`basis.json` 或信任层；面板把声明与推断分栏显示。

人用以下命令创建案例：

```text
/cobweb case freeze <源> [--case 草稿.md] [--id c-…] [--linked] [--source-url <url>] [--include <相对路径>]…
/cobweb case add <外部目录> [--case 文件]
/cobweb case verify <c-id> [--by human:<id>]
/cobweb case list
/cobweb case check
```

`freeze` 把锚点/source 目标复制进 `assets/src/`、改写路径、计算快照指纹、写 `status: draft`、删旧 `verified`，先在临时目录组装并校验，通过后再 rename 就位；源路径中任何一段是符号链接都会拒绝（`E_CASE_SOURCE`，零落盘）。`--linked` 不复制：锚点必须全为 URL，草稿须自带非 local source。`add` 只把已建好的外部案例目录登记到用户状态。`verify` 只确认库内新式案例（`<库>/cases/<id>/case.md`）：追加 `human:<id>` verified、`draft → stable`、写案例 `log.md`，保留未知字段、既有 `verified` 与正文原样，不刷新 `generated`；旧式与外部登记案例只读（`E_CASE_NOT_NEW`）。`list`、`check` 只读。这是人确认，不是验收。`case new`（从零起草）与批量导入未实现。

## 理论

理论是本地 OKF 知识库（默认 `~/okf-lib`，支持多库）：`packs/` 下每个包有概念、各级 `index.md`、`log.md`、`sources`、`generated` 与可选的人确认 `verified`。入库概念从 `draft` 开始，只有人确认才升为 `stable`；信任层由当前确认记录推导。检索是词面的，与项目网共用；安装 `@huggingface/transformers` 时可融合可选的语义层。

决定按 `pack@sha256:<digest>/<rel>` 固定理论节点。包变化不会改写旧决定；面板与 `check` 会报版本过期或缺失，`cobweb_show` 仍显示当前正文并注明固定版本已变。蓝图不再作为知识层：3 份已有蓝图只读保留，不进图、不进检索桶、不进 `basis`，`/blueprint` 只保留 `lint`。

## 检索与模型工具

注册给模型的有 **4 个 `cobweb_*` + 2 个一版别名 + 6 个 `memory_*`**（共 12 个）。`cobweb_*`/`scribe_*` 接受可选 `library` 与 `root`；`memory_*` 是 `$STATE/memory` 里的通用记忆，不按库切。未知参数报 `E_ARGS`；不能传 `generated`、`verified`；`at` 只由 `cobweb_find` 作锚点过滤，其它工具传 `at` 报 `E_ARGS`。工具不调模型、不弹确认框、不写签字。

| 工具 | 用途 |
|---|---|
| `cobweb_find` | 搜项目、案例、理论三桶；返回命中卡片（标题、ref/read、status、信任、版本、命中方式、匹配的 paths/anchors），不返正文。`scope` = `all`（默认）/`project`/`case`/`theory`；过滤 `family`、`question_key`、`kind`、`path`、`at`；`include_inferred`；`top` 每桶默认 10、上限 30。`path`/`at` 只过滤 project 桶（`path` 匹配概念 `paths` 与锚点 `at` 的路径部分，`at` 匹配锚点完整值或路径前缀，前导 `./` 归一化、目录边界前缀匹配）。空 `query` 只在有收窄过滤或 scope 时列清单；不是合法引用的查询回退词面检索并在 `notes` 说明；合法但不存在的引用只记「引用未找到」，不回退。 |
| `cobweb_show` | 打开一个节点或切片：项目概念、项目锚点、案例概览/failures/checks、案例决定 `#dN`、案例锚点 `#aN`、理论节点。`section` 可给标题或 `L<a>-L<b>`；`max_chars` 默认 2000（200–8000）。返回声明边、警告和明确的截断提示。 |
| `cobweb_write` | 新建/更新/移除项目概念；校验字段、维护索引/日志/`basis.json`，返回写后结构检查。省略字段保留、`[]` 清空、`null` 拒绝。`if_match` 提供乐观并发；`remove:true` 也适用于 Decision；Decision 可原地修订、删除或改类型（`deprecated` 可改回、`superseded_by` 可改，日志记字段级变化）；写前有严格 YAML 往返检查（`E_YAML_ROUNDTRIP`）。 |
| `cobweb_check` | 只读结构检查，`scope` 为 `project`（默认）/`case`/`all`，并给数据就绪度计数与缺口。`ok: true` 只表示本 scope 无 `FAIL`，不表示内容为真或有价值。 |
| `scribe_ask` | 一版别名：只查案例+理论的 `cobweb_find`。 |
| `scribe_show` | 一版别名：`cobweb_show`，另兼容旧 `{slug, file}` 形式。 |

`cobweb_find`/`cobweb_show` 记用户级 `activity`（查阅/搜索，不是影响）；`cobweb_check` 不写。`find` 与 `/cobweb ask` 共用 IDF/覆盖打分，按标题、标签、描述、正文加权；不跨桶排名，也不判断内容。`deprecated` 不隐藏，卡片带 `status`（记录缺则 `null`）；每轮地图则排除 `deprecated` 并注明「已弃用 N 条（略）」。

**记忆工具（首期 6 个）：**

| 工具 | 用途 |
|---|---|
| `memory_search` | 词法检索 user/project/session；默认只返回 `active` 且未过期；`include` 可加 candidate/disputed/superseded/archived/rejected/all；`include_expired`；`mode` 首期只 lexical。 |
| `memory_read` | 按 id/ref 读全文与元数据；累加 `read_count`。 |
| `memory_write` | 显式写/更新；`mode=direct|candidate`；受 WRT-01；`supersedes`/`valid_until`；不能写 `verified`/`status`；不能写 `cobweb/`。 |
| `memory_forget` | 归档/标争议/恢复；硬删只 `/memory purge <id> --yes`。 |
| `memory_status` | 只读：开关/预设/实现计数/计数/待确认/依赖与冲突提示/预算/最近注入/审计/issues；`--json` 无。 |
| `memory_review` | 只读：候选/争议/冲突/过期列表或 inspect；不能 approve/dismiss。 |

`memory_admin`/`memory_causal` 首期未实现，不注册。

插件注册两个随包 skill：`cobweb`（项目网格式、决定规则、4 个 cobweb 工具、OKF 出处规则、通用记忆分工与明确不做的事）与 `memory`（CTL-09：通用记忆用法、候选/人确认、设置 → 记忆面板指南与当前限制；不写 `cobweb/`）。

## 面板

原生面板是单个手写浏览器模块（无构建步骤）。它注册右侧标签页、全宽会话视图与输入框 chip；不再内嵌 `/okf/dash`，也不再是旧三栏库面板。面板有**两页：蛛网与设置**（`web` 默认；页面首次访问才挂载，未激活页隐藏）。可读文案进 `zh`/`en` 字典，数据值不翻译；样式只用共享 `--sb-*` 语义令牌，当前态由 `aria-*` 驱动。

- **蛛网（默认），关系图**：默认拉当前项目的 `/okf/net/graph` 一根 ego 图（深度 2、`limit 80`、只开证据边），可切深度 1–3 与证据/引用·导航/推断/个人边；节点 `+`/`−` 展开内部决定/锚点；节点列表、分层列表、SVG 与边清单覆盖键盘/读屏；高级卡有路径、边清单/复制与 overlay 加删边（`aligns_with` 需证据，`related` 可个人）。限制：80 节点/160 边，无全局力导向、无时间线回放；`role`/`question_key` 过滤仍在服务端，不是蛛网控件。
- **蛛网，搜索**：按需。表单提交 `top=20`，“再看 20 条”重发 `min(100, top + 20)`；空查询 + 范围 `all` 在页内拒绝，选范围才浏览。结果显示范围计数、类型、标题、`question_key`、片段、短 ref；打开结果走 `/okf/entry`，“以此为中心”把图根切到该条目（项目/案例/理论）。无 score，显示词面检索说明。
- **蛛网，条目链接**：节点点击、搜索结果“打开”与项目卡“打开项目页”都在新标签打开 `/okf/entry?ref=…&project=…`（多库时带 `library`），带 `noopener`；图本身没有内嵌详情面板。
- **设置**：三个子区——**记忆**（默认；总闸含行内确认、5 预设、11 个 WIRED 方法、本会话模式、候选/争议、只读依赖/冲突 notices；不显示完成度/只读台账/pending 清单）、**知识库**（状态、show、catalog、act、check、eval、下载、召回、切库，走 `/okf/lib/*`）、**项目**（当前项目卡含打开项目页/去蛛网、AgentAsk 提示词复制、项目选择器）。只挂载当前子区。
- **条目 HTML 页**：`/okf/entry` 只读服务端 HTML（项目总览/概念/决定/锚点、案例/决定/锚点、理论包/节点），安全 Markdown、结构化字段、关系列表、可复制 ref、内部链接保留 `ref`/`project`/`library`/`theme`；400/404 友好 HTML；严格 CSP、无外部资源、无 `x-scribe`、无 activity、不写文件；关掉客户端 JS 也能读。
- **不是当前 UI**：旧 `ProjectPage`、`CaseDetail`、`CasesPage`、`TheoryPage`、`SearchPage` 组件已按 P0 决定从 `client.js` 删除（旧边界断言已更新）。`/okf/net/project|case|theory` 仍是公开只读接口，但蛛网页不调用它们。

面板只写用户 overlay；项目、案例、理论写入走工具或命令，`/okf/entry` 页从不写。刷新失败但已有旧数据时，页面保留旧数据并在顶部显示可重试提示（说明正在显示旧数据）；刷新中 root 与各页有 `aria-busy` 和小状态文字，不阻塞操作。两页 tablist 的键盘 ←/→/Home/End 把焦点落在新 tab（不被页标题抢走）；鼠标点击仍聚焦页标题。

## 命令

`/cobweb`（默认 `status`）；`/scribe` 一版内指向同一 handler。`/blueprint` 只保留 `lint`。`/memory` 是通用记忆与开关/人确认入口（默认 `status`；`/memory help` 看子命令）。

| 命令 | 作用 |
|---|---|
| `/cobweb ingest <文件\|网址> [--span] [--export] [--title 名字] [--out 目录]` | 把文档/网址抽进库（唯一会调模型的路径）；单次默认至多 24 段，超限/失败显式记录，再次入库从第一个未处理段续跑 |
| `/cobweb ask <主题>` | 库词面翻库；记库侧 `influence.jsonl` + `activity.jsonl` |
| `/cobweb eval [--verbose\|--baseline]` | 固定 36 题检索评测 |
| `/cobweb map` | 重建库地图文件 |
| `/cobweb lint [deliver]`、`/cobweb verify <路径>`、`/cobweb why <路径>` | 库产出包检查与人确认 |
| `/cobweb viz [包名\|cobweb\|produce] [--out 文件]` | 渲染或返回树视图；渲染产物不写进项目目录 |
| `/cobweb lib …` | 库管理（show/catalog/check/act/notes/eval 等） |
| `/cobweb project init\|status\|list\|use` | 生成/更新 `basis.json`（持项目写锁）、看就绪度与依据、列登记项目、绑定当前会话/默认项目 |
| `/cobweb case list\|check\|freeze\|add\|verify` | 案例发现/检查、冻结/登记与人确认（见[案例](#案例)）；`verify` 只确认库内新式案例 |
| `/cobweb link\|note\|pin\|unpin …` | 只写用户级 overlay（`human:<userName>`）；不改项目/证据/`basis` |
| `/blueprint lint [包]` | 旧只读 lint；`build`/`fill`/`case` 报已下线 |
| `/memory status\|on\|off\|preset\|set\|tools\|mode\|reset` | 记忆总闸/预设/自定义/工具组/会话模式；默认 manual |
| `/memory add\|update\|forget\|unforget\|handoff\|list\|search\|read` | 显式记忆读写/归档/恢复/交接 |
| `/memory proposals\|review [approve\|dismiss <id>]` | 人工确认/否定候选与争议（只以 `human:<userName>`；模型不能批准） |
| `/memory audit\|health\|budgets\|reindex\|migrate\|export\|import\|backup\|backups\|restore\|trash\|purge` | 审计/结构健康/预算/索引/迁移/导出导入/本地备份/硬删/trash |

## HTTP 接口

仅在存在 DSH web 宿主时注册。`/okf/net` 注册为 prefix **raw handler**（不是只答 GET/HEAD 的 resource），因此 `POST /okf/net/overlay` 与 `POST /okf/net/memory` 真正可达；`GET`/`HEAD` 只读（HEAD 无响应体），`POST` 接受 overlay 与 memory；请求体上限 16KB（超限 `E_BODY_TOO_LARGE`）；错误统一 JSON、不回堆栈。`/okf/net/*` 要求 `x-scribe: 1`，缺头回 403。`/okf/net/memory` 是面板专用子集：`GET ?session=&cwd=` 返回状态/控件/复核，`POST` 只接受 `enabled/preset/set/mode/approve/dismiss/reset` 白名单与表内字段，拒绝 `actor/verified/status` 等；actor 由服务端固定为 `human:<userName>`；`E_NOT_READY` → 503，其余错误映射见 [15](docs/plans/15-memory-panel.md)。

| 路由 | 作用 |
|---|---|
| `GET /okf/net` | 服务信息 |
| `GET /okf/net/state` | 当前项目/候选/绑定、库与案例摘要 |
| `GET /okf/net/project` | 项目头、决定、锚点、依据、就绪度、健康、活动 |
| `GET /okf/net/case?ref=` | 案例概览/决定/锚点（记 activity） |
| `GET /okf/net/theory?pack=\|ref=` | 理论包/节点详情（记 activity） |
| `GET /okf/net/search` | 三桶统一检索与过滤（记 activity） |
| `GET /okf/net/graph` | 根的 ego 图、深度、边开关、截断上限 |
| `GET /okf/net/anchor?ref=` | 锚点切片 |
| `GET /okf/net/memory?session=&cwd=` | 记忆面板状态：总闸/预设/11 个 WIRED 控件/会话模式/候选复核、只留依赖/冲突 notices（只读，无副作用；不含完成度台账、pending 清单、方法实现状态；完整状态用 `/memory status --json`） |
| `POST /okf/net/memory?session=&cwd=` | 记忆面板动作：`enabled/preset/set/mode/approve/dismiss/reset`；16KB、字段白名单、actor 固定；成功返回完整最新 state |
| `GET /okf/entry?ref=&project=&library=` | 只读条目 HTML 页：项目总览/概念/决定/锚点、案例/决定/锚点、理论包/节点（不需要 `x-scribe`、无 activity、不写文件；400/404 友好 HTML） |
| `POST /okf/net/overlay` | 加/删 overlay 边、笔记、置顶（raw handler 真实可达；16 KB 体上限，超限 400 `E_BODY_TOO_LARGE`；服务端写 `human:local`） |

`/okf/entry` 是独立只读路由（**不是** `/okf/net` 的子路径，不需要 `x-scribe`，不记 activity、不写文件、不接受 POST）：`GET/HEAD /okf/entry?ref=…&project=…&library=…` 返回服务端渲染的条目 HTML；400/404 为友好 HTML；POST 回 405 并带 `allow: GET, HEAD`。其它 `x-scribe` 规则不变。

`/okf/lib/*` 服务库管理（state、show、catalog、ask、concept、eval、dashboard、check、act）。写动作要求 `x-scribe: 1`；`ask`/`concept`/`eval` 虽走 GET，但会写账本或做全库扫描，也统一要求 `x-scribe: 1`（无头 403 且不落账）。`/okf/dash` 保留一版为 deprecated 旧仪表盘，客户端不再引用。保留 `/okf/viz/*`、`/okf/sample`、`/okf/tokens.css`。报告、项目、成果、导出、巡检、确认、蒸馏、额度等旧路由未注册。

## 安装

在 DSH 里打开 **插件 → 安装**，使用下列地址。仓库根就是插件包。

| 方式 | 地址 | 说明 |
|---|---|---|
| npm | `dsh-cobweb@0.3.1` | npm `latest`；**0.4.0 尚未上 npm**（本机 `npm publish` → E404/E401，本地 token 无发布权限）。维护者：在发布副本用有发布权限的 token 跑 `npm publish`。旧 `@lime634/dsh-cobweb@0.3.0` 与 `@lime634/dsh-scribe` 已 deprecated |
| 个人 DSH 索引 | `https://lime634.github.io/dsh-cobweb/market/index.json` | 插件 → 发现 → 添加索引源；[market 页](https://lime634.github.io/dsh-cobweb/market/)；索引含 `0.4.0`（git 源，钉住 `v0.4.0` 提交）与 `0.3.1`（npm） |
| DSH.SO 市场 | `https://dsh.so/` | 已提交条目（待审核合并）；收录后搜 `dsh-cobweb` |
| Release tarball | `file:/绝对路径/dsh-cobweb-0.4.0.tgz` | 在本仓库跑 `npm pack`；适合离线/内网 |
| 本地目录 | `link:/绝对路径/dsh-cobweb` | 改源码时用 |
| Git tag/commit | `github:Lime634/dsh-cobweb#v0.4.0` | 仓库 `Lime634/dsh-cobweb`；npm 0.4.0 待发布期间，0.4.0 经此安装；旧 `Lime634/dsh-scribe` 链接由 GitHub 重定向 |

> **在运行中的 profile 里替换 `dsh-scribe` 或 scoped 旧包：** 换包后重启 DSH web（或重载插件）。两个客户端都注册 sidebar tab kind `scribe`；旧进程未重启前，界面仍是旧客户端，新客户端激活失败。本机已于 2026-12-20 00:14 重启并验证新客户端（右侧栏滚动修复生效）；干净启动（3081）也验证过。0.3.0 曾以 `@lime634/dsh-cobweb` 发布；0.3.1 起包名为 `dsh-cobweb`，不要同时安装两个包名。

`npm pack` 只含运行文件：`index.js`、`client.js`、`src/`、`skills/`、`cobweb/`（本项目自己的网，47 概念/19 决策）、`tools/`、`viewer/`、`locale/`、`evals/retrieval-cases.json`、`cordis.patch.yml`、`icon.svg`、中英 README、LICENSE、CHANGELOG 与 `docs/{DETAIL,DESIGN,NETWORK}.md`。测试、plans 与 fixtures 留在仓库里。

## 配置与状态

`cordis.patch.yml` 带默认值，其余键用 `index.js` 的 `DEFAULTS`；每个键也可在 DSH profile 里设置。

| 键 | 默认 | 含义 |
|---|---|---|
| `libraryDir` | `''` → `~/okf-lib` | 命令与提示词段的默认库 |
| `libraries` | 未设置 | 多库列表（路径或 `{id,name,path}`），与登记文件取并集 |
| `cobwebDir` | `cobweb` | 项目网目录；必须是项目内相对路径 |
| `cobwebRecall` / `cobwebTokens` | `true` / `200` | 注入每轮项目地图；预算（60–2000） |
| `map` / `subagentHints` | `true` / `true` | 全局库地图；子 agent 定向提示 |
| `provider` / `model` | `deepseek-account` / `deepseek-flash` | `/cobweb ingest` 使用的模型 |
| `maxTokensPerRun` / `maxTokensPerDay` | `50000` / `100000` | 入库额度；`0` 不限 |
| `userName` | `owner` | `/cobweb verify`、`/cobweb case verify`、overlay 命令与 `/memory approve` 写 `human:<名字>`（`case verify --by human:<id>` 可覆盖） |
| `memory` | 见下 | 记忆首期配置对象：`enabled/preset/toolGroups/methods/options/scopes/sessionOverrides/capture`；默认 `manual`、`memory_review` 开、`memory_admin`/`memory_causal` 关 |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | 输出层与笔记目录 |
| `auto`、`idleMinutes`、`allowAssistant`、`includeUserClaims`、`maxInputTokens`、`contextTurns`、`maxClaims` | — | 为兼容而解析；未接线 |

状态在 `~/.local/state/dsh-cobweb`（可用 `DSH_COBWEB_STATE_DIR` 或 `XDG_STATE_HOME` 覆盖）：`projects.json`、`bindings.json`、`cases.json`、`overlay/`、`activity.jsonl`；记忆首期在 `memory/`（`user/`、`projects/`、`sessions/`、`settings.json`、`audit.jsonl`、`injections.jsonl`、`backups/`、`trash/`）。库状态在 `<库>/.state/` 与 `<库>/local/.scribe/local-okf/`；案例与 annotations 在 `<库>/cases/`。锁文件默认在系统临时目录的 `dsh-cobweb-locks/`；ingest 用 `<库>/.state/locks/`。旧 `DSH_SCRIBE_*` 环境变量与旧 `dsh-scribe` 状态目录只作回退读取。

## 验证现状

- **测试：** 工作区 `npm test`（Node 内置 runner）92 个测试文件，**808 / 808 通过**（2026-12-26 实跑，0 fail、0 skip；含 lock/YAML/Decision 可修订与删除/案例入库续跑/检索与记忆/面板可访问性、记忆首期 catalog/store/service/tools-command/inject-capture/wiring/relations 与记忆面板 `memory-panel` 回归、两页面板接线断言与 16 项 `entry-page` 契约测试；下面记忆面板条目的 89 文件/783 项是当时快照）。发布仓库没有工作区的 `examples/` 与 `research/` 夹具时，依赖夹具的 3 条用例会按 skip 处理；CI 在 Node 20/22/24 上跑同一套测试并检查 `npm pack --dry-run`。测试全绿只证明行为断言，不是内容正确或效果证明。
- **检索评测：** 固定 36 题词面评测。Top-5 不能读作 agent 效果。
- **网络评测：** 12 个固定任务（T01–T12）分别在基线快照与网络快照上作答，再做独立盲评。结论：理论翻转假设 0/4（未观察到）；项目约束差异化 0/4；干净差分 2/4（T05 同问题键+新案例；T08 信任层/不排名），边缘触线；引用 0 缺失、反向改/编造 0；面板可用性（H4）未判定。两臂快照不止一个变量不同，网络组副本还缺 `test/`/`evals/`（35 个 `E_PATH_MISSING`），因此只是方向性观察，不是受控证明。
- **成本（事后提取，2026-12-19）：** 盲评后从持久化的答题会话日志提取。网络组：92 次模型调用、164 次工具调用、21.19M totalTokens、10 分 15 秒；基线组：67 次模型调用、114 次工具调用、11.96M totalTokens、7 分 24 秒。**本次运行网络组四项成本都更高**，不支持“省成本”假设；两臂快照/工具/写入探针不同，属单次、非受控。详见 `docs/plans/eval/runs/cost-20261219.md`。
- **GUI 走查（AI，2026-12-19 记录；3080 之后已重启并加载 `dsh-cobweb`，当前重启状态见下方 2026-12-26 记忆面板条）：** lead 的脚本化无头 Chromium W1–W8 走查 + 2 名独立 AI 评审已归档在 `docs/plans/eval/runs/walkthrough-20261219/`（lead 与两名评审都是 AI，不是人类）。主路径可发现，边界文案存在（角色标签、信任层、“未记录”、采纳 vs 查阅、不排名）。走查发现并已修：代码符号锚点片段只显示文件头而不是命中符号；不可点的“展开更多”；缺 `anchorKind.*` 与 `case.detail.noCites` 字典；`casefile:sha256:`/`snapshot:sha256:` 短哈希错位；未核实原因不显示；案例把自己列为同问题先例；两条同名“侧栏与仪表盘…”案例（新试点改名为“（冻结试点）”；旧 12 案例未改）；复制失败时没有可选提示词文本（加 `显示提示词` 只读文本域；当时的“不要原地改写既有决定”提示词规则在 2026-12-23 去用户化时改为“Decision 是 agent 自己的判断、可修订/删除/改类型，用户消息不是项目来源”）；2026-12-19 深夜补修右侧栏面板没有滚动条（宿主 `.tabBody` 是 `overflow:hidden`，`layout=panel` 的 `.net-app` 原先未自滚；现由 `.net-app` 自滚、sticky 头贴滚动口），以及窄栏关系页加边表单被 `select` 最长 option 撑宽、提示词兜底框越界。clean-boot 3081 复测五页可滚到底、无横向溢出（当时为五页；随后短暂为六页（记忆页）；当前为两页 UI，见 [16](docs/plans/16-two-page-web-ui.md)）。无数据问题“哪条决定被理论翻转”仍只给词面命中，现固定显示检索词面边界与“未记录”上下文；检索不判断因果。**live 3080 注意：** 该 DSH web 进程启动于更名前，仍挂着旧 `dsh-scribe` 客户端模块；两个客户端都注册 tab kind `scribe`（`sidebarRight: tab kind "scribe" is already registered`），新客户端无法激活。用干净启动（`dsh web --port 3081`）验证了当前客户端与修复（含右栏滚动）；请方便时重启一次 `dsh-web`，让新客户端在 3080 生效。**这不是 H4。**
- **记忆首期（2026-12-26）：** 新增 `test/memory-*.test.js` 7 个文件（含专测 13 个 notices 的 `memory-relations.test.js`）+ `test/glue.test.js` 更新（12 工具/4 命令/默认 manual 不订阅 session/event）；notices 增量之前做过独立代码审查（无阻断；当时 762/762）。15:48 重启后的 3080 会话已成功只读调用 `memory_status`/`memory_search`/`memory_review`，说明首期构建已加载；notices 补丁在该次重启后写入，待下次重启加载。未做记忆写入/捕获走查与真实使用回看。测试全绿不等于召回有效或预设好用。
- **记忆面板按键（2026-12-26，首期子集）：** 新增第 6 页「记忆」（现为设置页「记忆」子区）与 `/okf/net/memory`（`src/memory/panel.js`、`src/net/api.js` 路由、`client.js` MemoryPage、`test/memory-panel.test.js` 14 项）；全量 89 文件 783 项通过。在干净启动的 3081 上做浏览器走查：六页可切、记忆页加载真实状态、总闸/预设/`CAP-01`/会话模式/WRT-01 保存/重置可逆操作成功并恢复（设置回 config 默认、`manual`、`auto`），本地范围拦截、刷新丢弃草稿、窄栏 420px 无横向溢出、键盘 roving 均实看；真实记忆条目未写、候选通过/忽略只由临时 dataDir 测试覆盖（真实 pending 全为 design，未造候选）。交付时 3080 仍是旧进程：新 `client.js` 可被新会话加载，但 `/okf/net/memory` 需重启 `dsh-web` 才可用；旧五页行为保留。交付后已安排一次延迟重启并自检接口（日志 `/tmp/dsh-web-panel-restart.log`）；触发后刷新页面即可（同 profile 的登录 cookie 跨重启仍有效，只有浏览器没有 cookie 时才需重新取 token）。独立复核（无 blocker；S2/N1/N2/N5 已修，S1/S3 已记录）见 [15](docs/plans/15-memory-panel.md)。
- **两页面板与条目页（2026-12-26）：** 新增 `test/entry-page.test.js` 16 项；`test/client-wiring.test.js` 重写为 22 项；`test/glue-web.test.js` 路由清单加入 `/okf/entry`（33 项）；全量 **90 文件 / 800 项通过**。3080 实测：从设置页新标签打开项目条目页返回 200（137,674 字节、标题 `项目 dsh-cobweb · 蛛网页`、`[object Object]` 0 处），页内链接带 `ref` + `project`。无头 Chromium 1400×900：默认右栏内容 600px 显示分层图列（无横向溢出，`scrollWidth == clientWidth == 624`）；窗口 800×900（面板内容 314px）显示关系列表 + 窄栏提示、无溢出（338/338）；设置三子区可切、记忆默认挂载并加载真实状态、项目选择器显示 `· 43 概念`、AgentAsk 左对齐。断点是 `.net-app` 内容宽的容器查询（600px）：默认 600px 面板显示图，320–350px 显示列表。以上是 lead 走查，不是独立评审/验收，也不是 H4；详见 [16](docs/plans/16-two-page-web-ui.md)。
- **未做：** **人类** 2–3 名独立评审的真实 GUI 走查（W1–W8，至少 1 名新人）；受控/重复的成本对照（单次事后提取见 `docs/plans/eval/runs/cost-20261219.md`）；跨机器 clone/zip 的 ID 稳定性；每条命令的交互式端到端。`cobweb_check` 全绿与测试全绿都不是内容或效果证据。
- **已知工具边界：** `if_match` / `E_CONFLICT`、`E_DECISIVE_*` 有效，但占位反事实/证据仍可以通过——工具只校形状，不校真假；出处是否诚实仍取决于写的人。Decision 可原地修订、删除或改类型，字段改写记入日志；`outcome`/`review` 是可选记录，不设复盘流程。2026-12-19 评测及之后短暂尝试过的“原地改只警告/不可变阻断”都属于历史，不再描述当前行为；细节见 `docs/plans/eval/runs/judge-20261219/report.md` 与本项目自己的 `cobweb/constraints/provenance-and-trust.md`。

## 边界

- **不设计验收链。** 没有门、报告、签字、评分卡、项目流程或 AI 签。结构 `ok` 不等于“通过”。
- **项目记忆只记 agent 自己的判断与产物。** 用户消息只作任务上下文，不是项目来源；不把用户要求/原话/授权写进 `Constraint`/`Decision`/`why`/`influences`/`refs`。Decision 由 agent 自己拥有，可修订/删除/改类型；`outcome`/`review` 是可选记录，不是复盘/验收流程。通用记忆可存显式“记住”的偏好/事实，但自动捕获只产候选、不写 `cobweb/`。
- **记忆首期不是全量。** 91 项中 40 implemented / 34 partial / 17 design（`CTL-04/05/10` 因面板/HTTP 子集改 partial；`CTL-09` 随 memory skill/指南升 implemented）；可单独拨的只有 11 个 WIRED（其余 implemented 行为恒开/命令可用但开关未接线；partial 为子集可用、未接线；design 未实现）；记忆面板只做了设置页的「记忆」子集（不是 91/80 项全量设置页，没有通用 HTTP API；成品面板不展示完成度台账/pending 清单），`memory_admin`/`memory_causal`、审批瀑布、语义/图/因果、外部/团队/同步/云/自更新、模型总结捕获/后台/反思未做；`balanced` 是部分实现；`okf`/`full` 的某些值进 `pending`。依赖/冲突/首期偏差只有 13 个非阻塞 notices，不是 13 §9 全表，也没有硬拒绝。不要按 12/13 目标声称这些已存在；见 [14](docs/plans/14-memory-first-slice.md)、[15](docs/plans/15-memory-panel.md)。
- **两页 UI 与条目页是切片，不是全量设置/条目系统。** 不做缓存与虚拟滚动；图上限 80 节点/160 边；搜索止于 100 且无 offset/cursor（加载更多是扩大 `top` 重查）；`/okf/entry` 是只读服务端 HTML（不能编辑/评论/审批，也不做客户端数据加载），新路由需重启 `dsh-web` 才加载；旧六页组件已按 P0 决定删除（旧边界断言已更新），`/okf/net/project|case|theory` 仍是公开只读端点但蛛网页不再调用；设置只有记忆/知识库/项目三子区，不是 91/80 项全量设置页。见 [16](docs/plans/16-two-page-web-ui.md)。
- **不做对话蒸馏。** `/scribe run` 与空闲自动触发已移除；`auto`/`idleMinutes` 无效。唯一会调模型的是 `/cobweb ingest`（每段 1 次，每段至多 1 次修复；`--span` 为抽取式）；单次默认至多 24 段，超限或失败显式记录，不静默丢后半本；再次入库同一文档从第一个未处理段续跑。
- **不自动摘要案例，不把自动推断写进共享数据。** 推断 annotations 与 overlay 分开并标注；activity 不是影响。
- **不排名“更好”。** 关系页与检索显示声明和同问题分组，不替人选项。`outcome`/`review` 未知时留空，面板显示“未记录”。
- **案例与理论对 agent 只读。** `cobweb_write` 只写项目网。
- **无 git/公开链接身份。** `project_id` 是本地 UUID；理论按内容寻址；案例 ID 是本地 ID；`basis.git`、`basis.public` 为 null。复制项目会共用同一 `project_id`；分叉语义留给后续版本。
- **Node.js ≥ 20**，无运行时依赖。可选语义检索需 `@huggingface/transformers` 并下载模型；PDF 入库需 `pdftotext`；docx/pptx 抽取需 `unzip`。
- **web 宿主可选。** 命令、工具、CLI 无宿主也能用；`/okf/net`、原生面板与 `/okf/viz` 需要 DSH web 宿主。
- **旧文件仍在。** `src/tools/`、`tools/blueprint/` 未注册；`/okf/dash`、`/blueprint` 其他子命令与 `scribe_*` 别名保留一版。

## 文档

- [docs/DETAIL.md](docs/DETAIL.md) — 当前实现：schema、ID、工具、命令、路由、状态、测试与已知缺口。
- [docs/DESIGN.md](docs/DESIGN.md) — v0.3 网络层与更早项目网重构的决策记录，含查库记录与明确未做的事。
- [docs/NETWORK.md](docs/NETWORK.md) — v0.2 设计提案（保留历史，顶部有落地状态）。
- `docs/plans/` — 独立方案、六部分细化、评测任务/运行记录与夹具。
- 仓库自己的 [`cobweb/`](cobweb/) 是格式示例：七类共 47 概念、19 条决定，带 `basis.json` 与指向本代码的锚点。
- [docs/plans/14-memory-first-slice.md](docs/plans/14-memory-first-slice.md) — 记忆首期实现记录（已做/未做、开关实际表现、测试与限制）。
- [docs/plans/16-two-page-web-ui.md](docs/plans/16-two-page-web-ui.md) — 两页 UI（蛛网/设置）与按需条目 HTML 页的设计、实现、测试与实测。

## 许可

[MIT](https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE)
