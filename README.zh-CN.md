<p align="center" dir="ltr">
  <a href="README.md">English</a> ·
  <b>简体中文</b>
</p>

<p align="center">
  <img src="icon.svg" width="72" height="72" alt="dsh-cobweb">
</p>

<h1 align="center">dsh-cobweb</h1>

<p align="center">
  项目优先记忆与知识网络<br>
  <sub>DeepSeek Harness 插件 · 项目知识网（cobweb/）· 通用记忆 · 只读案例与理论 · 4 个 cobweb + 6 个 memory 工具 · 原生两页面板（蛛网 / 设置）</sub>
</p>

<p align="center">
  <a href="https://github.com/Lime634/dsh-cobweb/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Lime634/dsh-cobweb/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Lime634/dsh-cobweb?style=flat-square"></a>
  <a href="package.json"><img alt="Node >= 20" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square"></a>
  <a href="https://www.deepseek.com/harness/"><img alt="DeepSeek Harness plugin" src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-4b6bfb?style=flat-square"></a>
</p>

dsh-cobweb 是 DeepSeek Harness（DSH）的插件。它把项目写成一份 agent 可维护的 OKF 知识网，并把**理论**（只读）、**案例**（只读）与**项目决策**连成一张派生关系网；同时提供一套通用记忆：默认保守，只有人确认后的候选才生效。

- **项目知识网**：`<项目根>/cobweb/`，七类概念、结构化 `Decision`、`influences`、锚点与 `basis.json`；agent 通过 4 个 `cobweb_*` 工具读写。
- **通用记忆**：`$STATE/memory`，默认 `manual`；6 个 `memory_*` 工具与 `/memory` 命令；自动记录与自动带入只生成候选或按配置运行，候选由人确认。
- **派生关系与只读条目页**：原生两页面板（蛛网 / 设置）与只读 HTML 条目页 `/okf/entry`；关系由声明数据实时推导，不是额外存储。
- **两个随包 skill**：`cobweb`（项目网格式与决定规则）与 `memory`（通用记忆用法、候选确认与面板入口）。

当前已发布 **0.4.1**；变更记录见 [CHANGELOG](CHANGELOG.md) 的 `[0.4.1]`。

## 目录

- [核心能力](#核心能力)
- [快速开始](#快速开始)
- [两个入口：工具 / 命令与面板](#两个入口工具--命令与面板)
- [数据与存储](#数据与存储)
- [配置](#配置)
- [当前版本与边界](#当前版本与边界)
- [开发与测试](#开发与测试)
- [文档与记录](#文档与记录)
- [许可](#许可)

## 核心能力

- **项目知识网。** `<项目根>/cobweb/` 记录项目是什么、如何组成、有哪些接口与做法、什么不能破，以及为什么做出某个决定。每轮只向模型注入项目网入口与概念标题（默认约 200 token），不注入正文；有当前消息或 overlay 置顶时，另带最多 5 条标题与命中原因。
- **决策与证据。** `Decision` 带 `question_key`、`options`、`choice`、`why`、`influences`，可选 `alternatives`、`outcome`、`review`、`decided_at`。`influences` 是唯一影响证据，写明角色（`decisive` / `constraint` / `option` / `framing` / `post_hoc`）、作用与证据；`decisive` 还需反事实。锚点把概念或决定绑到真实代码与文档，`implements` 把概念连到锚点。
- **只读案例与理论。** 本地 OKF 知识库（默认 `~/okf-lib`，支持多库）中的理论包与案例对 agent 只读；案例带 `annotations` 侧车推断（逐字引文、不计入声明证据）。人可冻结/登记/确认案例；确认不是验收。
- **通用记忆。** 保存跨会话可复用的偏好、事实、经验与交接，存 `$STATE/memory`，不写 `cobweb/`。默认 `manual`：不自动记录、不自动带入；手动读写与检索可用。面板可单独调整 11 项、切换 5 个预设、处理候选与争议。
- **关系视图。** 两页面板：**蛛网**（默认）按当前项目、案例或理论构建导出关系；**设置**收纳记忆、知识库与项目。窄栏显示关系列表且最多 2 层；全宽或全屏显示关系图与 1–4 层。推断边、个人边、路径查询、边清单与手工补边收在「高级关系与边类型」。
- **不自动下判断。** 没有验收、签字、评分卡或“更好”排名；`cobweb_check` 只校结构，不校真假；关系与检索显示声明与同问题分组，不替人选择。

## 快速开始

**环境**：DeepSeek Harness（使用面板时需要 web 宿主）；Node.js ≥ 20。插件无运行时依赖。可选能力需要对应环境：语义检索需安装 `@huggingface/transformers` 并下载模型；PDF 入库需 `pdftotext`；docx/pptx 抽取需 `unzip`。

在 DSH 中打开 **插件 → 安装**，使用下列地址之一：

| 方式 | 地址 | 说明 |
|---|---|---|
| npm | `dsh-cobweb@0.4.1` | 当前已发布版本；旧版本仍可用于固定安装 |
| 个人 DSH 索引 | `https://lime634.github.io/dsh-cobweb/market/index.json` | 插件 → 发现 → 添加索引源 |
| GitHub tag | `github:Lime634/dsh-cobweb#v0.4.1` | 对应 0.4.1 发布 |
| 本地目录（开发） | `link:/path/to/dsh-cobweb` | 修改源码时使用 |
| Release tarball | `file:/path/to/dsh-cobweb-0.4.1.tgz` | 离线或内网使用；由 `npm pack` 生成 |

替换旧包或更新包含服务端路由的版本后，重启 DSH web 或重载插件；仅客户端改动在刷新页面后生效。请勿同时安装旧包名与 `dsh-cobweb`。

最短使用路径：

1. 为当前项目建网：`/cobweb project init`，或让 agent 按 `cobweb` skill 建立 `cobweb/`。
2. 查依据：`cobweb_find` / `cobweb_show`；或 `/cobweb ask "主题"` 翻本地知识库。
3. 记录决定：让 agent 用 `cobweb_write` 写 `Decision` 与相关概念、锚点。
4. 打开面板：右侧「知识网络」→ **蛛网** / **设置**。
5. 使用通用记忆：`/memory status`、`/memory help`；默认 `manual`，无需先改配置。

## 两个入口：工具 / 命令与面板

### 模型工具

| 工具 | 作用 |
|---|---|
| `cobweb_find` | 词面检索项目、案例、理论三桶；返回命中卡片（标题、ref、状态、信任、命中方式、匹配路径/锚点），不返正文。支持 `scope`、`family`、`question_key`、`kind`、`path`、`at`、`include_inferred` 与每桶 `top`。 |
| `cobweb_show` | 打开项目概念/锚点、案例概览或决定/锚点、理论节点；按切片返回正文、声明边、版本状态与截断提示。 |
| `cobweb_write` | 新建/更新/移除项目概念或 `Decision`；校验字段、引用、锚点与 `influences`，维护索引、日志与 `basis.json`；支持 `if_match` 乐观锁。 |
| `cobweb_check` | 只读结构检查：`project`（默认）/`case`/`all`，并给数据就绪度；`ok:true` 只表示该范围无结构 FAIL。 |
| `memory_search` / `memory_read` | 在 user/project/session 三轨中词面检索或按 id 读取通用记忆；可含候选、争议、归档与过期；读取计 `read_count`。 |
| `memory_write` / `memory_forget` | 显式写入/更新（`direct` 或 `candidate`）或归档、标争议、恢复；不能写 `verified`、批准候选或硬删。 |
| `memory_status` / `memory_review` | 只读查看开关、预设、计数、待确认、提示与预算，以及候选/争议/冲突/过期列表；不能批准或忽略。 |

一版别名：`scribe_ask` ≈ `cobweb_find({ scope: "library" })`，`scribe_show` ≈ `cobweb_show`。`memory_admin` 与 `memory_causal` 未注册。工具不调用模型、不弹确认框、不写签字。

### 原生面板

右侧面板「知识网络」是单个手写浏览器模块（无构建步骤），注册右侧标签、全宽会话视图与输入框 chip；可读文案进中英字典，数据值不翻译。面板也有两页：

- **蛛网（默认）**：只加载当前项目或所选根的 ego 关系（默认 2 层、80 节点上限、默认只开证据边）。容器宽小于 600px 时显示关系列表且层数最多 2 层；全宽或全屏显示关系图与 1–4 层。主栏保留关系中心、层数、证据/引用边与计数；推断/个人边、路径查询、边清单与手工补边在「高级关系与边类型」。节点 `+`/`−` 展开内部决定与锚点；点击节点或搜索结果在新标签打开 `/okf/entry` 条目页。搜索按需：每次 20 条，可继续加载到 100 条，空查询仅在选定范围时浏览。
- **设置**：三个子区，只渲染当前子区。**记忆**（默认）提供总闸、5 个预设、11 个可单独调整的方法、本会话模式、候选与争议确认、只读提示与冲突/过期列表；**知识库**提供包的查看、体检、召回、采用、停用、添加源等管理动作；**项目**提供当前项目卡、打开项目页、让 agent 评估/更新的提示词复制与项目选择器。
- **记忆面板的呈现**：方法名与选项使用书面中文标签，每项有一句说明；预设卡只显示名称与一句说明，适用场景与取舍可展开；状态与重置折叠在方法区之后；暂不可用的选项收进可展开列表。面板不显示内部完成度、只读台账或待处理清单；完整状态在 `/memory status --json` 与项目记录。
- **条目页 `/okf/entry`**：只读服务端 HTML，支持项目总览/概念/决定/锚点、案例/决定/锚点、理论包/节点；安全 Markdown、结构化字段、关系列表、可复制 ref；严格 CSP、无外部资源；关闭客户端 JavaScript 也可阅读。条目页不写文件、不记查阅。

### 命令

| 命令 | 作用 |
|---|---|
| `/cobweb status`、`/cobweb project init\|status\|list\|use` | 查看状态；初始化项目网与 `basis.json`、查看就绪度与依据、列出或绑定项目 |
| `/cobweb ask <主题>`、`/cobweb eval [--baseline]` | 翻本地知识库；固定题集检索评测 |
| `/cobweb ingest <文件\|网址> [--span]` | 把文档/网址抽取进库；唯一会调用模型的路径；单次至多 24 段，可续跑 |
| `/cobweb case list\|check\|freeze\|add\|verify` | 案例发现、检查、冻结/登记与人确认 |
| `/cobweb lib …` | 库管理：查看、目录、体检、动作、对账、评测等 |
| `/cobweb link\|note\|pin\|unpin` | 只写用户级 overlay；不改项目、证据或 `basis` |
| `/cobweb viz [包名\|cobweb]`、`/cobweb lint` | 渲染关系视图；库产出包检查 |
| `/cobweb map`、`/cobweb verify <路径>`、`/cobweb why <路径>` | 重建库地图；库产出包人确认与原因查看 |
| `/memory status\|on\|off\|preset\|set\|tools\|mode\|reset` | 记忆总闸、预设、自定义方法、工具组、本会话模式与重置 |
| `/memory add\|update\|forget\|unforget\|handoff\|list\|search\|read` | 显式读写、归档/恢复与交接 |
| `/memory proposals\|review [approve\|dismiss <id>]` | 人确认或否定候选与争议（只记为人确认；模型不能批准） |
| `/memory audit\|health\|budgets\|reindex\|migrate\|export\|import\|backup\|backups\|restore\|trash\|purge\|adapters\|home` | 审计、健康、预算、索引、迁移、导入导出、备份与清理 |
| `/blueprint lint [包]`、`/scribe …` | 旧蓝图只读 lint；`/scribe` 一版内指向 `/cobweb` |

`/memory help` 给出完整子命令；`/cobweb status` 是 `/cobweb` 的默认子命令。

### HTTP 接口

仅在存在 DSH web 宿主时注册。细节、字段与错误码见 [docs/DETAIL.md](docs/DETAIL.md)。

| 路由 | 作用 |
|---|---|
| `GET/HEAD /okf/net/*` | 面板 API：状态、项目/案例/理论视图、检索、关系图、锚点；要求 `x-scribe: 1` |
| `POST /okf/net/overlay` | 同样要求 `x-scribe: 1`；加/删 overlay 边、笔记、置顶；只写 `$STATE/overlay/`，作者固定 `human:local` |
| `GET/POST /okf/net/memory` | 同样要求 `x-scribe: 1`；记忆面板专用子集：状态/控件/复核；动作白名单、16KB 上限、作者服务端固定 |
| `GET/HEAD /okf/entry` | 只读条目 HTML 页；不需要 `x-scribe`，不记查阅、不写文件 |
| `/okf/lib/*` | 库管理：状态、查看、目录、体检、动作、评测；写动作与全库扫描要求 `x-scribe: 1` |
| `/okf/viz/*`、`/okf/sample`、`/okf/tokens.css` | 知识库可视化、示例包图页与共享设计令牌 |

## 数据与存储

| 对象 | 位置 | 写入方 | 身份 |
|---|---|---|---|
| 项目 | `<项目根>/cobweb/` | `cobweb_write`、`/cobweb project …` | `project:p-<uuid>`，锚点 `#aN` |
| 理论 | `<库>/packs/**`（OKF） | 库入库与人确认；项目只读 | `theory:<pack>@sha256:<digest>/<rel>` |
| 案例 | `<库>/packs/*/cases/*.md`（旧）或 `<库>/cases/<id>/`（新） | 对 agent 只读；人用 `case freeze\|add\|verify` | `case:c-<10hex>`，决定/锚点 `#dN` / `#aN` |
| 通用记忆 | `$STATE/memory/{user,projects/<key>,sessions/<key>}` | `memory_write`、`/memory`、面板（同一写门） | `memory:<scope>:<id>` |
| 用户状态 | `~/.local/state/dsh-cobweb` | overlay 命令/面板、活动记录、项目与绑定 | overlay、`activity.jsonl`、`projects.json` 等 |

- **项目知识网**：OKF v0.3 扩展（`okf_version: "0.3"`、`cobweb_version: "0.1"`），七类概念为 `Overview`、`Architecture`、`Element`、`Interface`、`Procedure`、`Constraint`、`Decision`。`basis.json` 保存项目身份、理论 pin 与可选公开字段；没有 git 或公开链接时，身份为本地随机 `project_id`。写入按项目串行、读回合并；`if_match` 拒绝过期更新；严格 YAML 往返检查失败零落盘。`Decision` 由 agent 维护，可原地修订、删除或改类型；`outcome`/`review` 是可选记录。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源。**
- **案例**：旧案例保留在包内，新式案例包带快照源文件与结构化决定；`annotations.json` 只提供推断字段（逐字引文、`inferred: true`），不计入声明证据、`basis.json` 或信任层。`freeze` 先组装校验再就位，符号链接源拒绝；`verify` 只追加人确认并升 `stable`，不验收。
- **理论**：按 `pack@sha256:<digest>/<rel>` 固定所用版本；包变化不改写旧决定，只提示版本过期或缺失。蓝图作为旧只读数据保留，不进检索桶、图或 `basis`。
- **通用记忆**：状态含 `active`、`candidate`、`disputed`、`superseded`、`expired`、`archived`；候选确认前不是 `active`，也不是 `verified`。只有人（`human:<userName>`）能批准或忽略、硬删；模型不能自证。`$STATE/memory` 与 `cobweb/` 分离，不写库或案例。
- **状态与覆盖**：`$STATE` 默认 `~/.local/state/dsh-cobweb`，可用 `DSH_COBWEB_STATE_DIR` 或 `XDG_STATE_HOME` 覆盖；库状态在 `<库>/.state/`；锁文件在系统临时目录的 `dsh-cobweb-locks/`。旧 `DSH_SCRIBE_*` 环境变量与旧 `dsh-scribe` 状态目录仅作回退读取。
- **兼容旧名**：包名为 `dsh-cobweb`；`/scribe`、`scribe_ask`/`scribe_show`、`x-scribe: 1` 与 `DSH_SCRIBE_*` 保留一版兼容；旧 `@lime634/dsh-cobweb@0.3.0` 与 `@lime634/dsh-scribe` 已弃用。

## 配置

`cordis.patch.yml` 提供默认值，其余键见 `index.js` 的 `DEFAULTS`；每个键也可在 DSH profile 中设置。

| 键 | 默认 | 含义 |
|---|---|---|
| `libraryDir` | `""` → `~/okf-lib` | 默认知识库目录 |
| `libraries` | 未设置 | 多库列表（路径或 `{id,name,path}`），与登记文件取并集 |
| `cobwebDir` | `cobweb` | 项目知识网目录；项目内相对路径 |
| `cobwebRecall` / `cobwebTokens` | `true` / `200` | 每轮注入项目地图；预算 60–2000 token |
| `map` / `subagentHints` | `true` / `true` | 全局库地图；子 agent 定向提示 |
| `provider` / `model` | `deepseek-account` / `deepseek-flash` | `/cobweb ingest` 使用的模型 |
| `userName` | `owner` | 人确认与 overlay 命令记录的 `human:<name>` |
| `memory` | 见下 | 记忆配置对象：`enabled`、`preset`、`toolGroups`、`methods`、`options`、`scopes`、`sessionOverrides`、`capture`；默认 `manual` |
| `projections` / `notesDir` | `["okf","notes"]` / `notes` | 输出层与笔记目录 |

记忆预设共 5 个：`manual`（默认：仅手动）、`compat`（轻量：单文件 + 轮末总结）、`balanced`（日常折中：多文件 + 自动候选 + 自动带入）、`okf`（按主题组织，带入克制）、`full`（关键记忆少时尽量每轮带入）。预设、方法与作用域可经 `/memory preset|set` 或面板修改；`/memory status --json` 查看完整状态，修改会写审计。其余旧配置键为兼容保留，详见 [docs/DETAIL.md](docs/DETAIL.md)。

## 当前版本与边界

- **版本**：当前已发布 **0.4.1**（2026-12-27）。0.4.1 更新设置 → 记忆的文案与渐进披露、蛛网页按宽度自适应与高级关系分组，整体重构中英 README、建立 `0.n.x` README 维护规则，并收录 `/okf/net` 读取层短期缓存、记忆注入确认与 `cobweb_*` 逐工具注册隔离等加固；0.4.0 的通用记忆首期、两页 UI、`/okf/entry` 与 `memory` skill 保持。0.4.0 及更早变更见 [CHANGELOG](CHANGELOG.md)。
- **通用记忆是首期切片，不是全量设置页**：只有 11 个方法可单独调整（手动写入、自动记录对话、存储形态、生效范围、自动带入记忆、压缩后恢复记忆、带入内容形式、每轮带入上限、主动检索记忆、时效衰减、写入规则与审批）；其余方法或恒开、或仅子集可用，未接线与未实现的项在面板中不提供假开关。未做审批瀑布、模型总结捕获、后台反思、语义/图/因果检索、外部/团队同步、云备份、条目编辑/硬删/备份恢复 UI；`memory_admin`、`memory_causal` 未注册。
- **面板与关系视图是切片**：面板不做客户端缓存与虚拟滚动；`/okf/net` 读取层使用 5 秒 TTL 与文件 mtime 缓存，并在 overlay 写入后失效；关系图上限 80 节点/160 边，无全局力导向或时间线回放；搜索每次 20 条、上限 100，无 offset/cursor；`/okf/entry` 只读；`/okf/net/project|case|theory` 仍为公开只读端点但蛛网页不调用。
- **只读与不排名**：案例与理论对 agent 只读；`cobweb_write` 只写项目网。检索与关系按词面与声明展示，不排名“更好”，不自动摘要案例，不把推断写入共享数据；推断 annotations 与 overlay 分开标注，查阅记录不是影响。
- **不设验收**：没有门、报告、签字、评分卡、项目流程或 AI 签；结构 `ok` 与测试通过都不等于内容正确或效果好。工具只校形状，不校真假；出处是否诚实取决于写入者。
- **不做对话蒸馏**：`/cobweb ingest` 是唯一调用模型的路径；没有空闲自动触发。`outcome`/`review` 是可选记录，不设复盘流程。
- **身份**：没有 git 或公开链接时 `project_id` 为本地 UUID，`basis.git` 与 `basis.public` 为空；复制项目会共用同一 `project_id`，分叉语义留给后续版本。

## 开发与测试

```bash
npm test            # Node 内置 test runner；无运行时依赖
npm pack --dry-run  # 检查发布包内容
```

CI 在 Node.js 20/22/24 上运行同一套测试并检查发布包内容。测试只证明行为断言；检索评测与网络评测的定量记录在 [CHANGELOG](CHANGELOG.md) 与 [docs/plans/eval](docs/plans/eval/) 中，不作为效果或正确性的证明。发布包包含运行文件、`skills/`、项目自己的 `cobweb/` 示例与当前文档；测试、plans 与 fixtures 留在仓库。

## 文档与记录

- [CHANGELOG.md](CHANGELOG.md) — 每个版本的变更、测试与发布验证。
- [docs/DETAIL.md](docs/DETAIL.md) — 当前实现：schema、ID、工具、命令、路由、状态与已知缺口。
- [docs/DESIGN.md](docs/DESIGN.md)、[docs/NETWORK.md](docs/NETWORK.md) — 设计决策与历史提案。
- [docs/plans/](docs/plans/) — 记忆覆盖/首期、记忆面板、两页 UI 与面板指南、面板文案与自适应、README 重构等实现记录。
- [cobweb/](cobweb/) — 本项目自己的知识网（七类概念示例、决定与约束、`basis.json`）；[skills/](skills/) — 两个随包 skill。
- [CONTRIBUTING.md](https://github.com/Lime634/dsh-cobweb/blob/main/CONTRIBUTING.md) — 贡献与提交约定；[CODE_OF_CONDUCT.md](https://github.com/Lime634/dsh-cobweb/blob/main/CODE_OF_CONDUCT.md)。

**README 维护规则**：每个 `0.n.x` 小版本发布时，中英 README 都按当前能力整体重写，不逐条累积历史改动；实现记录、验证数据与历史决定分别保存在 `CHANGELOG.md`、`docs/plans/` 与本项目 `cobweb/`。README 只保留用户需要的事实；除配置项与必要运行环境外，不记录具体机器或环境数据。0.4.1 已提前按本规则整体重写一次；0.4.y 补丁只同步事实与链接，0.5.0 起每个 `0.n.x` 整体重写。步骤见 [README 维护规则](cobweb/procedures/readme-minor-release.md)。

## 许可

[MIT](https://github.com/Lime634/dsh-cobweb/blob/main/LICENSE) © Lime634
