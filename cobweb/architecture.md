---
type: Architecture
title: 架构：层与数据流
description: 项目知识网、OKF 知识库核心、网络读模型、集成层与展示层的分工及主要数据流（0.3.0）。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:28:31.358Z" }
tags: [ architecture ]
paths: [ index.js, client.js, src/cobweb/index.js, src/cobweb/web.js, src/cobweb/basis.js, src/cobweb/cases.js, src/net/api.js, src/net/model.js, src/library.js, src/ingest.js, src/apply.js, src/lock.js ]
---

# 层

| 层 | 位置 | 职责 |
|---|---|---|
| 项目知识网核心 | `src/cobweb/`（`web` `tools` `read` `search` `ids` `anchors` `basis` `cases` `state` `projects` `overlay` `readiness` `recall` `root`）+ `skills/cobweb.md` | 读写 `<项目根>/cobweb/`：格式/校验/事务/索引日志、`basis.json`、Decision/影响/锚点、检索与切片、overlay/activity、项目注册与绑定、每轮地图；4 个工具 + 2 别名 |
| OKF 知识库核心 | `src/bundle.js` `src/yaml.js` `src/lint.js` `src/search.js` `src/library.js` `src/libraries.js` `src/ingest.js` `src/apply.js` `src/influence.js` `src/lock.js` 等 | 包的读写/校验/检索/导入闸门；文档入库与确定性落盘；信任层；锁与旧影响账本 |
| 网络读模型 | `src/net/{core,model,graph,api}.js` | 把项目/案例/理论/检索/关系聚合成 `/okf/net` 的只读响应 + overlay POST；不写项目/案例/理论 |
| 集成层 | `index.js` | 接 DSH 服务：配置、命令、系统提示词、工具注册（4+2）、HTTP 路由（`/okf/net`、`/okf/lib`、`/okf/viz`、`/okf/dash`、`/okf/sample`、`/okf/tokens.css`）、skill、多库 AsyncLocalStorage、预算 |
| 展示与 CLI | `client.js`、`viewer/`、`tools/`、`src/tools/`（遗留） | 原生 React 五页面板（项目/案例/理论/检索/关系，三色 + 中英 locale）；`tools/ask.mjs` 翻库 CLI；`tools/blueprint/lint.mjs`（`/blueprint lint` 一版）；`src/tools/*` 保留但未注册 |

# 主要数据流

- **每轮注入**：`cobweb:map`（order 880）→ `findProjectRoot` → `buildRecallText`（入口 + 标题，默认 200 token）；没有 `cobweb/index.md` 但有项目标记时改为 `buildBootstrapText`。另有 `scribe:library`（900）与 `scribe:library-map`（899）；子 agent 命中定向提示时替换全库地图。
- **写项目知识**：agent → `cobweb_write` → 项目锁内：读回磁盘当前概念 → 合并 → 校验（类型/字段/`paths`/`refs`/`influences`/锚点/Decision）→ 预计算概念/索引/日志 → `if_match` → 批量落盘（失败回滚）→ `initBasis` 全量扫描并入 `basis.json`（只增/补空）→ 重建根/目录索引 → 追加 `log.md` → post-check → best-effort 绑会话+默认项目（`bindProject`；失败只进 `notes`，不改写结果）。WARN 随结果返回，只有 FAIL 抛错且零落盘。
- **写知识库**：`/cobweb ingest` → 读文件/抓网页/转二进制 → 按标题切段 → 模型抽断言 → `validateClaims` + `checkClaims`（逐字引用、覆盖、自足、价值）→ 判重/决策 → `applyOps`（draft、generated、prior、相关链接）→ 重建索引/日志/ops 记录；冷层变化后投影到 `notes/`。
- **读/查**：`cobweb_find`（`findConcepts`；项目/案例/理论三桶，卡片只给 ref/read/信任/版本）与 `cobweb_show`（`showNode`；切片、边、inferred）→ 记 `activity`（`find`/`open`）；`/cobweb ask`、`tools/ask.mjs`、`/okf/lib/ask` 走 `src/search.js` 与库账本；面板走 `/okf/net`（`state`/`project`/`case`/`theory`/`search`/`graph`/`anchor`，详情读记 `open`/`search`，`source:'panel'`）；直接读文件不进日志。
- **项目身份/依据**：`initBasis` / `cobweb_write` 自动建/更 `cobweb/basis.json`；`/cobweb project init|status|list|use` 与 `projects.js`/`state.js` 管 registry/bindings；`checkBasis` 对账 theory pin/案例 pin/未注册项目；`W_BASIS_STALE` 按引用里记录的版本算；包更新只报 `W_THEORY_VERSION_STALE`（旧 pin 保留）。
- **人确认**：`/cobweb verify <包内路径>` → 追加 `human:<userName>` 到 `verified` → `draft` 转 `stable` → 重建索引并写日志。
- **看图/看板**：`/cobweb viz [包名|cobweb]` 用 `buildGraph` 把包或项目知识网渲染成自包含 HTML；`/okf/viz`、`/okf/sample` 照旧；`/okf/dash` 保留一版（旧书签；代码注释标 deprecated，新面板不引用）；面板关系页是派生视图（分层列表 + 简化 SVG + 边清单 + 路径 + overlay 加删边），不做全局力导向。
- **overlay/activity**：面板 `POST /okf/net/overlay` 与 `/cobweb link|note|pin|unpin` 在状态锁内写 `$STATE/overlay/<scope>.json`；`activity.jsonl` 追加查阅行（≥2 MiB 滚动一份旧档）；两者都不进项目/证据/basis。

# 已知遗留

`runOnce`、`reportCore`、`reportHttp`、`createAutoRunner`、`writeOffice`、`src/pipeline.js`、`src/tools/{read-tools,write-tools,policy}.js`、`tools/blueprint/` 的验收链/导出脚本仍在代码里，但当前命令/路由/工具注册不再调用；`/okf/dash` 与 `viewer/dash.*` 保留一版；`cobweb_link`、`/cobweb case freeze|add`、`derived_from` 边、真实 GUI 走查未做。见 `constraints/stale-docs-and-dead-code.md`。

## 相关

* [dsh-cobweb 项目知识网](overview.md)
* [项目知识网模块（src/cobweb）](elements/cobweb-module.md)
* [OKF 包读写、校验与检索核心](elements/okf-core.md)
* [看图、看板与命令行工具](elements/views-and-cli.md)
