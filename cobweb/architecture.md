---
type: Architecture
title: 架构：层与数据流
description: 项目知识网、OKF 知识库核心、记忆运行时与设置页「记忆」子区（两页：蛛网/设置；旧项目/案例/理论/检索页已移除）、网络读模型、集成层与展示层的分工及主要数据流（0.3.1 + 2026-12-26 记忆首期、面板子集、P0 清理与诚实重标注、CTL-09 memory skill/指南；旧六页/32 表述以 P0 与两页决定为准）。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:11:19.913Z" }
tags: [ architecture, memory ]
paths: [ index.js, client.js, src/cobweb/index.js, src/cobweb/web.js, src/cobweb/basis.js, src/cobweb/cases.js, src/net/api.js, src/net/model.js, src/library.js, src/ingest.js, src/apply.js, src/lock.js, src/cobweb/case-verify.js, src/cobweb/freeze.js, src/search.js, src/memory/index.js, src/memory/relations.js, src/memory/service.js, src/memory/store.js, src/memory/command.js, src/memory/panel.js, test/core-hardening.test.js, test/memory-service.test.js, test/memory-inject-capture.test.js, test/memory-relations.test.js, test/memory-panel.test.js, docs/plans/15-memory-panel.md, skills/memory.md, test/memory-skill.test.js, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/memory-module.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md" ]
---

# 层

| 层 | 位置 | 职责 |
|---|---|---|
| 项目知识网核心 | `src/cobweb/`（`web` `tools` `read` `search` `ids` `anchors` `basis` `cases` `state` `projects` `overlay` `readiness` `recall` `root` `case-verify` `freeze`）+ `skills/cobweb.md` | 读写 `<项目根>/cobweb/`：格式/校验/事务/索引日志、`basis.json`、Decision/影响/锚点、检索与切片、overlay/activity、项目注册与绑定、每轮地图、案例人工确认；4 个工具 + 2 别名 |
| OKF 知识库核心 | `src/bundle.js` `src/yaml.js` `src/lint.js` `src/search.js` `src/library.js` `src/libraries.js` `src/ingest.js` `src/apply.js` `src/influence.js` `src/lock.js` 等 | 包的读写/校验/检索/导入闸门；文档入库与确定性落盘；信任层；锁与旧影响账本 |
| 记忆运行时（2026-12-26 首期 + 面板子集） | `src/memory/`（`catalog` `implemented` `config` `relations` `context` `store` `service` `tools` `command` `panel` `util`） + 根 `index.js` 传 `memoryService`/`userName` | 91 项注册表/预设、`$STATE/memory` 作用域存储（single-md/multi-md）、6 个 `memory_*`、`/memory` 命令、候选→人确认、默认关的注入与轮末摘录、非阻塞依赖/冲突/首期偏差 notices、审计/备份/导入导出；面板专用 `GET/POST /okf/net/memory` 只做总闸/5 预设/11 个 WIRED/会话模式/候选确认/只读状态；不写 `cobweb/`/库/案例 |
| 网络读模型 | `src/net/{core,model,graph,api}.js` | 把项目/案例/理论/检索/关系聚合成 `/okf/net` 的只读响应 + overlay POST；不写项目/案例/理论；记忆状态走独立的 `/okf/net/memory`（`panel.js`），不混入读模型 |
| 集成层 | `index.js` | 接 DSH 服务：配置、命令、系统提示词、工具注册（4+2+6）、HTTP 路由（`/okf/net` 含 `overlay`/`memory`、`/okf/lib`、`/okf/viz`、`/okf/dash`、`/okf/sample`、`/okf/tokens.css`、`/okf/entry`）、skill（两个 bundled：`cobweb`、`memory`）、多库 AsyncLocalStorage、预算；记忆工具/监听热同步 |
| 展示与 CLI | `client.js`、`viewer/`、`tools/`、`src/tools/`（遗留） | 原生 React 两页面板（蛛网/设置；设置页含记忆/知识库/项目子区；旧项目/案例/理论/检索页已删），条目详情走只读 `/okf/entry`；记忆子区仅 11 个 WIRED 控件，其余只读；`tools/ask.mjs` 翻库 CLI；`tools/blueprint/lint.mjs`（`/blueprint lint` 一版）；`src/tools/*` 保留但未注册 |

# 主要数据流

- **每轮注入**：`cobweb:map`（order 880）→ `findProjectRoot` → `buildRecallText`（入口 + 标题/status，默认 200 token；有当前用户消息或项目 overlay 置顶时附相关/置顶切片，最多 3 条置顶 + query 合计 ≤5，只给标题与原因，共享预算）；没有 `cobweb/index.md` 但有项目标记时改为 `buildBootstrapText`。另有 `scribe:library`（900）与 `scribe:library-map`（899）；子 agent 命中定向提示时替换全库地图。
- **记忆注入**：`memory:recall`（order 885）→ service `buildInjection`；仅当 `memory.enabled`、`INJ-01` 开、会话非 off/write-only、非子 agent；只取 `active` 且未过期；地图+命中片段（`INJ-06` 800/6 候选、会话去重、同 query 缓存、`compaction/end` 后重注入）；写 `injections.jsonl`；失败 fail-open 返回空串。默认 manual 下不贡献；CORE-10 地图不受影响。
- **来源边界**：项目知识网只记 agent 自己的判断与产物；用户消息只作任务上下文/检索 query，不作 Constraint/Decision/why/influences/refs 的来源。通用记忆可以存显式“记住”的偏好/事实，但自动捕获只产候选、不写 `cobweb/`。
- **写项目知识**：agent → `cobweb_write` → 项目锁内：读回磁盘当前概念 → 合并（Decision 可原地修订/删除/改类型；改类型时旧的决定专属字段自动清理）→ 缺失 `version` 的 `influences` 自动钉（`theory`/`case`/外部 `project`；自身 `project:` 留空）→ 刷新 `generated`/判 `status`（`stable` 需 `tierOf === 'human-reviewed'`）→ YAML 单行检查 → 序列化 → 严格 parse-back（`E_YAML_ROUNDTRIP`）→ 校验（类型/字段/`paths`/`refs`/`influences`/锚点/Decision）→ `if_match` → 预计算概念/索引/日志（更新记字段级变化）→ 批量落盘（概念→索引→日志→basis；失败回滚）→ `initBasis` 并入 `basis.json`（只增/补空）→ post-check → best-effort 绑会话+默认项目（`bindProject`；失败只进 `notes`，不改写结果）。WARN 随结果返回，只有 FAIL 抛错且零落盘。
- **写/读通用记忆**：`memory_write` / `/memory add|update` → service `write` → 作用域（auto：有项目→project，否则 user）→ 锁内 readStore → 候选/直写（WRT-01）→ 去重/supersedes/valid_until/版本 → 脱敏 → writeStore → 审计（失败回滚）→ `configVersion++`。`memory_read` 累加 `read_count`；`memory_forget` 归档/争议/恢复；`/memory purge --yes` 进 trash。人确认：`/memory proposals|review approve|dismiss` 或设置页「记忆」 `POST /okf/net/memory`（actor 服务端固定 `human:<userName>`）→ 校验 → 候选 active+verified 或 rejected。
- **配置提示**：`resolveMemoryConfig`/`resolveFor` → `deriveNotices`（`relations.js`）→ `notices`；`/memory status`/`preset`/`set`/`status --json`、`memory_status` 完整展示；成品面板只展示依赖/冲突并过滤首期偏差（P0-C）；不改解析值、不阻塞保存、不进 `pending`；只覆盖 11 个 WIRED 组合，13 §9 全表未落。
- **轮末捕获**：`session/event` 监听按需挂/撤（manual 不挂）；`turn/end` 且 `completed` → 本轮人类 user + 助手文本 → 确定性摘录 → `candidate`/`auto`/`turn-end`；不直接生效、不自动注入、不写 `cobweb/`；`compaction/end` 无错 → 清注入已见标记。
- **写知识库**：`/cobweb ingest` → 读文件/抓网页/转二进制 → 按标题切段（默认单次至多 24 段；超限/失败显式记录并可续跑）→ 模型抽断言 → `validateClaims` + `checkClaims`（逐字引用、覆盖、自足、价值）→ 判重/决策 → `applyOps`（draft、generated、prior、相关链接）→ 重建索引/日志/ops 记录；冷层变化后投影到 `notes/`。
- **读/查**：`cobweb_find`（`findConcepts`；项目/案例/理论三桶，卡片带 status/ref/read/信任/版本，可 `path`/`at` 过滤；非法引用查询回退词面）与 `cobweb_show`（`showNode`；切片、边、inferred）→ 记 `activity`（`find`/`open`）；`/cobweb ask`、`tools/ask.mjs`、`/okf/lib/ask` 走 `src/search.js` 与库账本；面板走 `/okf/net`（`state`/`project`/`case`/`theory`/`search`/`graph`/`anchor`，详情读记 `open`/`search`，`source:'panel'`）；直接读文件不进日志。
- **项目身份/依据**：`initBasis` / `cobweb_write` 自动建/更 `cobweb/basis.json`；`/cobweb project init|status|list|use` 与 `projects.js`/`state.js` 管 registry/bindings；`/cobweb case verify` 做人确认（不是验收）；`checkBasis` 对账 theory pin/案例 pin/未注册项目；`W_BASIS_STALE` 按引用里记录的版本算；包更新只报 `W_THEORY_VERSION_STALE`（旧 pin 保留）。
- **人确认**：`/cobweb verify <包内路径>` → 追加 `human:<userName>` 到 `verified` → `draft` 转 `stable` → 重建索引并写日志；案例侧 `/cobweb case verify <c-id>` 对库内新式案例追加 `human:` verified、`draft→stable`、写案例 `log.md`（不刷新 `generated`）；记忆侧 `/memory proposals|review approve|dismiss` 或设置页「记忆」通过/忽略走 `human:<userName>`（模型无入口；面板 actor 服务端固定、请求体不能自带）。
- **看图/看板**：`/cobweb viz [包名|cobweb]` 用 `buildGraph` 把包或项目知识网渲染成自包含 HTML；`/okf/viz`、`/okf/sample` 照旧；`/okf/dash` 保留一版（旧书签；代码注释标 deprecated，新面板不引用）；面板关系页是派生视图（分层列表 + 简化 SVG + 边清单 + 路径 + overlay 加删边），不做全局力导向。
- **overlay/activity**：面板 `POST /okf/net/overlay` 与 `/cobweb link|note|pin|unpin` 在状态锁内写 `$STATE/overlay/<scope>.json`；`activity.jsonl` 追加查阅行（≥2 MiB 滚动一份旧档）；两者都不进项目/证据/basis。记忆的 `audit.jsonl`/`injections.jsonl` 同样不进项目/证据/basis。

# 已知遗留

`runOnce`、`runPipeline`、`src/pipeline.js`、`src/tools/{read-tools,write-tools,policy}.js`、`tools/blueprint/` 的验收链/导出脚本仍在代码里，但当前命令/路由/工具注册不再调用（`reportCore`/`reportHttp`/`readNodeBody` 及 `createAutoRunner`/`planSegments`/`writeOffice` 导入已于 2026-12-23 删除）；`/okf/dash` 与 `viewer/dash.*` 保留一版；`cobweb_link`、`derived_from` 边、真人 GUI 走查未做；`case freeze/add/verify` 已实现。见 `constraints/stale-docs-and-dead-code.md`。

2026-12-26 记忆首期与面板子集仍未做：通用记忆 HTTP/RPC/管理 API、91/80 全量设置页、审批瀑布、模型总结捕获/后台/反思、语义/图/因果、外部/团队/同步/云/自更新、OKF 原开关并入 `/memory`；`memory_admin`/`memory_causal` 不注册；依赖/冲突只有 13 个非阻塞 notices（不改值、不进 pending），13 §9 全表/硬拒绝未落；24 项 M/O 恒开/命令用、9 项恒开不变量/接口（7 I + 2 X：CTL-02、CTL-09）与 30 未接线 partial、17 design 只读；P0-C 后成品面板不展示这些完成度/清单/实现标签，台账留在 `/memory status --json` 与项目记录。CTL-09 的 `memory` skill/README/17 指南只是文档，不新增接口/开关；`CTL-09` 已升 implemented（X 接口）。design/partial 清单见 `src/memory/implemented.js`、[14](../docs/plans/14-memory-first-slice.md)、[15](../docs/plans/15-memory-panel.md) 与 [17](../docs/plans/17-memory-skill-and-panel-guide.md)。

## 相关

* [dsh-cobweb 项目知识网](overview.md)
* [项目知识网模块（src/cobweb）](elements/cobweb-module.md)
* [记忆子系统（src/memory）](elements/memory-module.md)
* [记忆运行时接口](interfaces/memory-runtime.md)
* [记忆开关首期决定](decisions/2026-12-26-memory-runtime-first-slice.md)
* [首期依赖/冲突提示决定](decisions/2026-12-26-memory-first-slice-notices.md)
* [记忆面板按键决定](decisions/2026-12-26-memory-panel-buttons.md)
* [15 记忆面板首期](../docs/plans/15-memory-panel.md)
* [OKF 包读写、校验与检索核心](elements/okf-core.md)
* [看图、看板与命令行工具](elements/views-and-cli.md)

* [16 两页 UI 与按需条目 HTML 页](../docs/plans/16-two-page-web-ui.md)
* [17 记忆 skill 与面板指南](../docs/plans/17-memory-skill-and-panel-guide.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](decisions/2026-12-26-memory-skill-ctl09.md)
