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
  <sub>DeepSeek Harness 插件 · 项目优先记忆 · 只读案例与理论 · 4 个工具 · 原生五页面板</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb 是 DeepSeek Harness（DSH）的**项目优先记忆**插件。项目根下的 `<项目根>/cobweb/` 是 OKF v0.3 扩展，由维护项目的 agent 在改工程时读取和维护。围绕它，插件还维护本地 OKF 知识库（理论包）、只读案例语料和用户级笔记，并用**声明数据 + 派生视图**把三者连起来：

- **理论**（`~/okf-lib/packs/`，只读）：按内容摘要固定版本的 OKF 概念包。
- **案例**（`~/okf-lib/cases/`，只读）：包内旧案例 + 新式 OKF 案例包格式，配有逐字引文的 `annotations` 侧车。
- **项目**（`<项目根>/cobweb/`，可写）：七类概念、结构化 `Decision` 字段、锚点、`basis.json`，以及引用理论与案例的 `influences`。

这张网不是另一份图存储。边由声明（`influences`、`implements`、`superseded_by`、`anchors`、相同 `question_key`）和用户级 overlay 笔记派生；不自动排名，没有记录证据时不说“更好”。

> **0.3.1 已发布** —— npm [`dsh-cobweb@0.3.1`](https://www.npmjs.com/package/dsh-cobweb)（裸名独占）、GitHub tag [`v0.3.1`](https://github.com/Lime634/dsh-cobweb/releases/tag/v0.3.1)、[个人 DSH 插件索引](https://lime634.github.io/dsh-cobweb/market/)（已上线）；DSH.SO 市场已提交（待审核合并）。旧 scoped 包 [`@lime634/dsh-cobweb@0.3.0`](https://www.npmjs.com/package/@lime634/dsh-cobweb) 与旧名 [`@lime634/dsh-scribe`](https://www.npmjs.com/package/@lime634/dsh-scribe)（0.2.1 / 0.0.0-stage）均已 deprecated；请用 `dsh-cobweb@0.3.1`。0.3.1 仅包名/文档修正，功能同 0.3.0。安装见[安装](#安装)。

## 曾用名 dsh-scribe

2026-12-19，项目由 `dsh-scribe` 全量更名为 `dsh-cobweb`。更名前被放弃的旧 `dsh-cobweb` 原型已移至 `dsh-cobweb-old-20261219`，不在本代码库中。为兼容仍依赖旧名的会话/客户端，保留一版旧名入口：

| 表面 | 0.3.1 |
|---|---|
| 包 | `dsh-cobweb`（0.3.1 起裸名）；`@lime634/dsh-cobweb@0.3.0` 与旧名 `@lime634/dsh-scribe` 均已 deprecated |
| 命令 | `/cobweb` 为主；`/scribe` 保留一版，指向同一 handler |
| 工具 | `cobweb_find`、`cobweb_show`、`cobweb_write`、`cobweb_check`；`scribe_ask` / `scribe_show` 保留一版别名 |
| 状态目录 | `~/.local/state/dsh-cobweb`（旧 `dsh-scribe` 只作回退读取） |
| 环境变量 | `DSH_COBWEB_*` 为主；旧 `DSH_SCRIBE_*` 只作回退读取 |
| 生成署名 | `dsh-cobweb/<版本>` |
| HTTP 头 | `x-scribe: 1` 保留；提示词段 id `scribe:library`、`scribe:library-map` 保留 |
| 已移除 | `/scribe run`、`scribe_list`、`scribe_lint`、`scribe_case`、`scribe_build`、`scribe_fill` 与 6 个验收工具不再注册 |

`/blueprint` 只保留 `lint`。完整 0.3.x 变更见 [CHANGELOG.md](CHANGELOG.md)（0.3.1 仅包名/文档修正）。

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
- **每轮项目地图。** 提示词段只注入项目网入口和概念标题（默认约 200 token），不注入正文。项目有标记但还没有项目网时，只给一句建网提示。
- **只读案例。** 包内 12 个旧案例之外，新增 `<库>/cases/<id>/` 的 OKF 案例包格式（`assets/src/` 下是快照源文件、锚点指向源文件、`case.md` 带结构化决定）。`annotations.json` 提供推断的 `question_key`、锚点与备选，附逐字引文；它不覆盖案例，也不改信任层。
- **带摘要的理论。** 本地 OKF 包保留概念、出处与信任层。决定按实际用过的理论版本（`pack@digest`）固定；版本过期或缺失会显示出来，不静默改写历史决定。
- **一套词面检索。** 项目概念、案例决定/锚点、理论节点共用同一实现，分三桶返回。`cobweb_find` 给命中卡片，`cobweb_show` 按切片打开。
- **原生面板。** 右侧面板五页——项目（橙/可写）、案例（绿/只读）、理论（蓝/只读）、检索、关系；有当前项目时直接落在项目页。
- **不做验收、不自动下判断。** 没有报告、门、签字、评分卡或项目流程。`cobweb_check` 只校结构，不校真假；没有功能会自动挑“最佳选项”或把案例排名成“更好”。

## 三类对象如何协同

| 对象 | 存在哪里 | 谁写 | 身份 |
|---|---|---|---|
| 理论 | `<库>/packs/**`（OKF） | 库入库与人确认；项目网络只读 | `theory:<pack>@sha256:<digest>/<rel>` |
| 案例 | `<库>/packs/*/cases/*.md`（旧）或 `<库>/cases/<id>/`（新） | 对 agent 只读；人用 `/cobweb case freeze\|add` 冻结/登记 | `case:c-<10hex>`，另有 `#dN` / `#aN` 锚点 |
| 项目 | `<项目根>/cobweb/` | `cobweb_write` 与 `/cobweb project …`；`basis.json` 存 pin | `project:p-<uuid>`，锚点 `#aN` |

**声明链接。** 项目 `Decision` 带 `question_key`、`options`、`choice`、`why`、`influences[]`，可选 `alternatives`、`outcome`、`review`、`decided_at`。每条影响写明节点（`theory:` / `case:` / 项目概念）、角色（`decisive` / `constraint` / `option` / `framing` / `post_hoc`）、作用与证据；`decisive` 还必须给反事实与证据。锚点（`at: path#Lx-Ly` 或符号）把概念/决定绑到真实代码或文档，`implements` 把概念连到锚点。

**什么算影响。** 只有 `influences` 算。`refs` 引用、搜索命中、打开页面都不算。`activity.jsonl` 只记读过/搜过什么；overlay 笔记与边在用户状态目录，绝不写进项目、证据或 `basis.json`。

**网络派生什么。** 关系页与 `/okf/net/graph` 围绕根（当前项目、案例、理论或包）构建 1–4 层 ego 视图。边分为证据（`influences`、`implements`、`superseded_by`）、引用/导航、推断、个人 overlay。`same_question` 边只在打开引用/导航边时计算；没有持久图索引、全局力导向图，本版也不画 `derived_from` 边。

**一轮典型循环。** 改架构前，agent 先搜（`cobweb_find`）、打开相关决定和案例（`cobweb_show`）、查约束。做选择时写一条 `Decision`：问题键、实际考虑过的选项、选择，以及约束或框定它的理论/案例/项目节点——不知道的字段留空。做完后更新受影响的概念与锚点。人可以据此冻结一个新案例并加入库。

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

写入按项目串行、读回合并，乐观锁 `if_match` 拒绝过期更新（`E_CONFLICT`）。`Decision` 是 append-only：`cobweb_write` 拒绝删除或改类型；更正应新建决定，并把旧决定标 `deprecated` + `superseded_by`。原地改写旧决定只给 `W_DECISION_CHANGED`，可能留下正文与字段矛盾。`if_match`、`E_CONFLICT` 与 `decisive` 字段校验有效；但工具只校形状，不校真假。

## 案例

两代只读案例并存：

- **旧案例**原样留在 `<库>/packs/*/cases/*.md`（12 个；4 个共 6 条决定，ui-design 8 个 0 决定）。ID 由 `legacy:<pack>/<rel>` 推导。
- **新式案例包**在 `<库>/cases/<id>/`，含 `index.md`、`case.md`、`assets/src/**`。`case.md` 有 `case_id`、frontmatter 决定、失败、checks、锚点、`sources` 与 `snapshot`（复制的文件 + 指纹）。锚点指向复制后的源文件，库移动后证据仍在。

`<库>/cases/annotations.json` 是旧 12 案例的推断侧车：35 条 `question_key`、40 个锚点、6 条决定的 options/alternatives，每条都有逐字引文与 `inferred: true`。它不进声明证据、`basis.json` 或信任层；面板把声明与推断分栏显示。

人用以下命令创建案例：

```text
/cobweb case freeze <源> [--case 草稿.md] [--id c-…] [--linked] [--source-url <url>] [--include <相对路径>]…
/cobweb case add <外部目录> [--case 文件]
/cobweb case list
/cobweb case check
```

`freeze` 把锚点/source 目标复制进 `assets/src/`、改写路径、计算快照指纹、写 `status: draft`、删旧 `verified`，先在临时目录组装并校验，通过后再 rename 就位。`--linked` 不复制：锚点必须全为 URL，草稿须自带非 local source。`add` 只把已建好的外部案例目录登记到用户状态。`list`、`check` 只读。`case new`（从零起草）与批量导入未实现。

## 理论

理论是本地 OKF 知识库（默认 `~/okf-lib`，支持多库）：`packs/` 下每个包有概念、各级 `index.md`、`log.md`、`sources`、`generated` 与可选的人确认 `verified`。入库概念从 `draft` 开始，只有人确认才升为 `stable`；信任层由当前确认记录推导。检索是词面的，与项目网共用；安装 `@huggingface/transformers` 时可融合可选的语义层。

决定按 `pack@sha256:<digest>/<rel>` 固定理论节点。包变化不会改写旧决定；面板与 `check` 会报版本过期或缺失，`cobweb_show` 仍显示当前正文并注明固定版本已变。蓝图不再作为知识层：3 份已有蓝图只读保留，不进图、不进检索桶、不进 `basis`，`/blueprint` 只保留 `lint`。

## 检索与模型工具

注册给模型的有 4 个工具，另保留 2 个一版别名。都接受可选 `library`；`cobweb_*` 接受可选 `root`。未知参数报 `E_ARGS`；不能传 `generated`、`verified`、`at`。工具不调模型、不弹确认框、不写签字。

| 工具 | 用途 |
|---|---|
| `cobweb_find` | 搜项目、案例、理论三桶；返回命中卡片（标题、ref、信任、版本、命中方式、锚点），不返正文。`scope` = `all`（默认）/`project`/`case`/`theory`；过滤 `family`、`question_key`、`kind`；`include_inferred`；`top` 每桶默认 10、上限 30。空 `query` 只在有收窄过滤或 scope 时列清单。 |
| `cobweb_show` | 打开一个节点或切片：项目概念、项目锚点、案例概览/failures/checks、案例决定 `#dN`、案例锚点 `#aN`、理论节点。`section` 可给标题或 `L<a>-L<b>`；`max_chars` 默认 2000（200–8000）。返回声明边、警告和明确的截断提示。 |
| `cobweb_write` | 新建/更新/移除项目概念；校验字段、维护索引/日志/`basis.json`，返回写后结构检查。省略字段保留、`[]` 清空、`null` 拒绝。`if_match` 提供乐观并发。 |
| `cobweb_check` | 只读结构检查，`scope` 为 `project`（默认）/`case`/`all`，并给数据就绪度计数与缺口。`ok: true` 只表示本 scope 无 `FAIL`，不表示内容为真或有价值。 |
| `scribe_ask` | 一版别名：只查案例+理论的 `cobweb_find`。 |
| `scribe_show` | 一版别名：`cobweb_show`，另兼容旧 `{slug, file}` 形式。 |

`cobweb_find`/`cobweb_show` 记用户级 `activity`（查阅/搜索，不是影响）；`cobweb_check` 不写。`find` 与 `/cobweb ask` 共用 IDF/覆盖打分，按标题、标签、描述、正文加权；不跨桶排名，也不判断内容。

插件注册唯一随包 skill `cobweb`，覆盖项目网格式、决定规则、4 个工具、OKF 出处规则与明确不做的事。

## 面板

原生面板是单个手写浏览器模块（无构建步骤）。它注册右侧标签页、全宽会话视图与输入框 chip；不再内嵌 `/okf/dash`，也不再是旧三栏库面板。

- **项目（橙/可写）**：项目头、决定时间线（options/choice/why、influences、alternatives、outcome、review；未记录显示“未记录”）、方法与锚点、声明依据 vs 查阅依据、数据就绪度、健康/漂移警告、最近活动，以及可复制的“评估并更新”提示词。提示词不自动调模型、不生成评分。
- **案例（绿/只读）**：列表与筛选、概览、决定、失败、checks、锚点切片、同问题/相邻问题分组、声明 vs 推断 `question_key`、overlay 笔记与跳转关系页。
- **理论（蓝/只读）**：包、概念索引、role 计数、详情（正文/出处/信任/`pack@digest`、哪些决定以什么角色采纳、旧 digest 提示、overlay 笔记），以及库管理（状态/动作/体检/检索评测/目录/下载/召回/切库，走 `/okf/lib/*`）。
- **检索**：一次查询三桶，支持范围与过滤；同 `question_key` 分组并排；不显示 score；显示命中方式、锚点、信任、版本；空结果与 OOV 给下一步。
- **关系**：`/okf/net/graph` 的 ego 派生视图，深度 1–4，证据/引用·导航/推断/个人边开关（默认只开证据），可展开锚点与案例决定，分层列表 + SVG + 边清单（键盘/读屏可用），节点/边详情（证据、作者、时间、路径），overlay 加删边。`aligns_with` 必须带证据，`related` 可个人。限制：80 节点/160 边，无全局力导向、无时间线回放；`role`/`question_key` 服务端与检索页有过滤，关系页 UI 未放控件。

可读文案进 `zh`/`en` 字典，数据值不翻译。样式只用共享 `--sb-*` 语义令牌，当前态由 `aria-*` 驱动。面板只写用户 overlay；项目/案例/理论写入走工具或命令。

## 命令

`/cobweb`（默认 `status`）；`/scribe` 一版内指向同一 handler。`/blueprint` 只保留 `lint`。

| 命令 | 作用 |
|---|---|
| `/cobweb ingest <文件\|网址> [--span] [--export] [--title 名字] [--out 目录]` | 把文档/网址抽进库（唯一会调模型的路径） |
| `/cobweb ask <主题>` | 库词面翻库；记库侧 `influence.jsonl` + `activity.jsonl` |
| `/cobweb eval [--verbose\|--baseline]` | 固定 36 题检索评测 |
| `/cobweb map` | 重建库地图文件 |
| `/cobweb lint [deliver]`、`/cobweb verify <路径>`、`/cobweb why <路径>` | 库产出包检查与人确认 |
| `/cobweb viz [包名\|cobweb\|produce] [--out 文件]` | 渲染或返回树视图；渲染产物不写进项目目录 |
| `/cobweb lib …` | 库管理（show/catalog/check/act/notes/eval 等） |
| `/cobweb project init\|status\|list\|use` | 生成/更新 `basis.json`、看就绪度与依据、列登记项目、绑定当前会话/默认项目 |
| `/cobweb case list\|check\|freeze\|add` | 案例发现/检查与冻结/登记（见[案例](#案例)） |
| `/cobweb link\|note\|pin\|unpin …` | 只写用户级 overlay（`human:<userName>`）；不改项目/证据/`basis` |
| `/blueprint lint [包]` | 旧只读 lint；`build`/`fill`/`case` 报已下线 |

## HTTP 接口

仅在存在 DSH web 宿主时注册。`/okf/net/*` 要求 `x-scribe: 1`，缺头回 403；`GET` 只读；`POST /okf/net/overlay` 是唯一写入口。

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
| `POST /okf/net/overlay` | 加/删 overlay 边、笔记、置顶（16 KB 体上限；服务端写 `human:local`） |

`/okf/lib/*` 服务库管理（state、show、catalog、ask、concept、eval、dashboard、check、act）。`/okf/dash` 保留一版为 deprecated 旧仪表盘，客户端不再引用。保留 `/okf/viz/*`、`/okf/sample`、`/okf/tokens.css`。报告、项目、成果、导出、巡检、确认、蒸馏、额度等旧路由未注册。

## 安装

在 DSH 里打开 **插件 → 安装**，使用下列地址。仓库根就是插件包。

| 方式 | 地址 | 说明 |
|---|---|---|
| npm | `dsh-cobweb@0.3.1` | 已发布（裸名独占）；旧 `@lime634/dsh-cobweb@0.3.0` 与 `@lime634/dsh-scribe` 已 deprecated |
| 个人 DSH 索引 | `https://lime634.github.io/dsh-cobweb/market/index.json` | 插件 → 发现 → 添加索引源；[market 页](https://lime634.github.io/dsh-cobweb/market/)；索引含 `0.3.1` |
| DSH.SO 市场 | `https://dsh.so/` | 已提交条目（待审核合并）；收录后搜 `dsh-cobweb` |
| Release tarball | `file:/绝对路径/lime634-dsh-cobweb-0.3.1.tgz` | 在本仓库跑 `npm pack`；适合离线/内网 |
| 本地目录 | `link:/绝对路径/dsh-cobweb` | 改源码时用 |
| Git commit | `github:Lime634/dsh-cobweb#v0.3.1` | 仓库 `Lime634/dsh-cobweb`；旧 `Lime634/dsh-scribe` 链接由 GitHub 重定向 |

> **在运行中的 profile 里替换 `dsh-scribe` 或 scoped 旧包：** 换包后重启 DSH web（或重载插件）。两个客户端都注册 sidebar tab kind `scribe`；旧进程未重启前，界面仍是旧客户端，新客户端激活失败。本机已于 2026-12-20 00:14 重启并验证新客户端（右侧栏滚动修复生效）；干净启动（3081）也验证过。0.3.0 曾以 `@lime634/dsh-cobweb` 发布；0.3.1 起包名为 `dsh-cobweb`，不要同时安装两个包名。

`npm pack` 只含运行文件：`index.js`、`client.js`、`src/`、`skills/`、`cobweb/`（本项目自己的网，27 概念/5 决策）、`tools/`、`viewer/`、`locale/`、`evals/retrieval-cases.json`、`cordis.patch.yml`、`icon.svg`、中英 README、LICENSE、CHANGELOG 与 `docs/{DETAIL,DESIGN,NETWORK}.md`。测试、plans 与 fixtures 留在仓库里。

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
| `userName` | `owner` | `/cobweb verify` 与 overlay 命令写 `human:<名字>` |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | 输出层与笔记目录 |
| `auto`、`idleMinutes`、`allowAssistant`、`includeUserClaims`、`maxInputTokens`、`contextTurns`、`maxClaims` | — | 为兼容而解析；未接线 |

状态在 `~/.local/state/dsh-cobweb`（可用 `DSH_COBWEB_STATE_DIR` 或 `XDG_STATE_HOME` 覆盖）：`projects.json`、`bindings.json`、`cases.json`、`overlay/`、`activity.jsonl`。库状态在 `<库>/.state/` 与 `<库>/local/.scribe/local-okf/`；案例与 annotations 在 `<库>/cases/`。锁文件默认在系统临时目录的 `dsh-cobweb-locks/`；ingest 用 `<库>/.state/locks/`。旧 `DSH_SCRIBE_*` 环境变量与旧 `dsh-scribe` 状态目录只作回退读取。

## 验证现状

- **测试：** 工作区 `npm test`（Node 内置 runner）77 个测试文件，**658 / 658 通过**（约 43s，更名 + `case freeze/add` + 右栏滚动修复后）。本发布仓库没有工作区的 `examples/` 与 `research/` 夹具，运行结果为 655 通过、3 跳过、0 失败；CI 在 Node 20/22/24 上跑同一套测试并检查 `npm pack --dry-run`。
- **检索评测：** 固定 36 题词面评测。Top-5 不能读作 agent 效果。
- **网络评测：** 12 个固定任务（T01–T12）分别在基线快照与网络快照上作答，再做独立盲评。结论：理论翻转假设 0/4（未观察到）；项目约束差异化 0/4；干净差分 2/4（T05 同问题键+新案例；T08 信任层/不排名），边缘触线；引用 0 缺失、反向改/编造 0；面板可用性（H4）未判定。两臂快照不止一个变量不同，网络组副本还缺 `test/`/`evals/`（35 个 `E_PATH_MISSING`），因此只是方向性观察，不是受控证明。
- **成本（事后提取，2026-12-19）：** 盲评后从持久化的答题会话日志提取。网络组：92 次模型调用、164 次工具调用、21.19M totalTokens、10 分 15 秒；基线组：67 次模型调用、114 次工具调用、11.96M totalTokens、7 分 24 秒。**本次运行网络组四项成本都更高**，不支持“省成本”假设；两臂快照/工具/写入探针不同，属单次、非受控。详见 `docs/plans/eval/runs/cost-20261219.md`。
- **GUI 走查（AI，2026-12-19）：** lead 的脚本化无头 Chromium W1–W8 走查 + 2 名独立 AI 评审已归档在 `docs/plans/eval/runs/walkthrough-20261219/`（lead 与两名评审都是 AI，不是人类）。主路径可发现，边界文案存在（角色标签、信任层、“未记录”、采纳 vs 查阅、不排名）。走查发现并已修：代码符号锚点片段只显示文件头而不是命中符号；不可点的“展开更多”；缺 `anchorKind.*` 与 `case.detail.noCites` 字典；`casefile:sha256:`/`snapshot:sha256:` 短哈希错位；未核实原因不显示；案例把自己列为同问题先例；两条同名“侧栏与仪表盘…”案例（新试点改名为“（冻结试点）”；旧 12 案例未改）；复制失败时没有可选提示词文本（加 `显示提示词` 只读文本域与“不要原地改写既有决定”的提示词规则）；2026-12-19 深夜补修右侧栏面板没有滚动条（宿主 `.tabBody` 是 `overflow:hidden`，`layout=panel` 的 `.net-app` 原先未自滚；现由 `.net-app` 自滚、sticky 头贴滚动口），以及窄栏关系页加边表单被 `select` 最长 option 撑宽、提示词兜底框越界。clean-boot 3081 复测五页可滚到底、无横向溢出。无数据问题“哪条决定被理论翻转”仍只给词面命中，现固定显示检索词面边界与“未记录”上下文；检索不判断因果。**live 3080 注意：** 该 DSH web 进程启动于更名前，仍挂着旧 `dsh-scribe` 客户端模块；两个客户端都注册 tab kind `scribe`（`sidebarRight: tab kind "scribe" is already registered`），新客户端无法激活。用干净启动（`dsh web --port 3081`）验证了当前客户端与修复（含右栏滚动）；请方便时重启一次 `dsh-web`，让新客户端在 3080 生效。**这不是 H4。**
- **未做：** **人类** 2–3 名独立评审的真实 GUI 走查（W1–W8，至少 1 名新人）；受控/重复的成本对照（单次事后提取见 `docs/plans/eval/runs/cost-20261219.md`）；跨机器 clone/zip 的 ID 稳定性；每条命令的交互式端到端。`cobweb_check` 全绿与测试全绿都不是内容或效果证据。
- **已知工具边界：** `if_match` / `E_CONFLICT`、`E_DECISIVE_*` 有效，但占位反事实/证据可以通过，原地改写旧决定只给 `W_DECISION_CHANGED`。出处是否诚实仍取决于写的人。细节见 `docs/plans/eval/runs/judge-20261219/report.md` 与本项目自己的 `cobweb/constraints/provenance-and-trust.md`。

## 边界

- **不设计验收链。** 没有门、报告、签字、评分卡、项目流程或 AI 签。结构 `ok` 不等于“通过”。
- **不做对话蒸馏。** `/scribe run` 与空闲自动触发已移除；`auto`/`idleMinutes` 无效。唯一会调模型的是 `/cobweb ingest`（每段 1 次，每段至多 1 次修复；`--span` 为抽取式）。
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
- 仓库自己的 [`cobweb/`](cobweb/) 是格式示例：七类共 27 概念、5 条决定，带 `basis.json` 与指向本代码的锚点。

## 许可

[MIT](LICENSE)
