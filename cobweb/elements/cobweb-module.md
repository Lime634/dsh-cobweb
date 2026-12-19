---
type: Element
title: 项目知识网模块（src/cobweb）
description: cobweb/ 的文件层、检索/切片、项目身份与依据、案例/overlay 状态、工具与每轮地图的实现位置（0.3.0）。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:28:31.118Z" }
tags: [ element, cobweb ]
paths: [ src/cobweb/index.js, src/cobweb/web.js, src/cobweb/tools.js, src/cobweb/read.js, src/cobweb/search.js, src/cobweb/ids.js, src/cobweb/anchors.js, src/cobweb/basis.js, src/cobweb/cases.js, src/cobweb/state.js, src/cobweb/projects.js, src/cobweb/overlay.js, src/cobweb/readiness.js, src/cobweb/recall.js, src/cobweb/root.js, skills/cobweb.md, test/cobweb-web.test.js, test/cobweb-tools.test.js, test/cobweb-show.test.js, test/network-basis.test.js, test/network-cases.test.js, test/network-state-overlay.test.js ]
---

项目知识网的整个实现都在 `src/cobweb/`，对外入口是 `src/cobweb/index.js`（barrel；导出 `createCobwebTools`/`COBWEB_TOOL_NAMES`/`COBWEB_ALIAS_NAMES`/`findConcepts`/`showNode`/`readAnchorSlice`/`queryEvidenceEdges` 以及 basis/cases/projects/overlay/state/readiness/anchors 等）。

- `web.js`：格式与文件层。`WEB_VERSION = "0.1"`、7 类 `CONCEPT_TYPES`；`scanWeb` 读概念，`validateConcept` 校验字段/`paths`/`refs`/链接/锚点/Decision/影响/信任结构，`writeConcept`（事务：读回→合并→校验→预计算→`if_match`→落盘→basis→索引/日志→post-check，失败回滚）与 `removeConcept`（Decision 拒绝），`expectedIndexes`/`rebuildIndexes`，`checkWeb`（`scope: project|case|all`、basis 对账、`data_readiness`），`checkCases`（精简版：`W_INDEX_TRUST_STALE` 5 处/3 文件、`W_DECISION_INCOMPLETE`/`W_CASE_VERIFY_STALE` 等）。
- `ids.js` / `anchors.js`：节点/锚点 ID 语法与解析（`theory:<pack>@<digest>/<rel>`、`case:c-…`、`project:p-…`、`#dN`/`#aN`；无 `artifact:`）；包 digest、快照指纹、旧案例 ID/`casefile` 哈希、项目状态摘要；`validateAnchors`/`inspectAt`（行段/标题/符号/URL 规则）。
- `basis.js`：`readBasis`/`validateBasis`/`initBasis`（自动建；`project_id = p-<uuid>`；只增/补空/不删）/`mergeBasisOnWrite`/`scanBasisNeeds`/`collectBasisInputs`/`checkBasis`（`W_BASIS_STALE` 按记录版本、`W_THEORY_VERSION_STALE`、案例漂移、未注册项目）。
- `cases.js`：`discoverCases`/`loadCase`/`collectCaseDocs`/`collectTheoryDocs`/`theorySummary`/`packMetaOf`/`readAnnotations`/`validateAnnotations`/`trustOf`；旧 12 案例走旧式分支、不改文件；`<lib>/cases/annotations.json` 只给旧式案例且一律 `inferred:true`；新式 `<lib>/cases/<id>/`（`case.md` + `snapshot`）；理论节点排除 `Case`/`Blueprint`；`freeze/add` 已实现（P2 计划，`/cobweb case freeze|add` 报错）。
- `state.js`：用户状态目录（`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`）：`projects.json`/`bindings.json`/`cases.json`、`overlay/`、`activity.jsonl`（≥2 MiB 滚动一份旧档）；`withStateLock`；`appendActivity`/`readActivity`/`summarizeActivity`。
- `projects.js`：`listProjects`/`resolveProject`（显式 > session > default > 无；失效 `stale` 不回落）/`loadProject`/`initProject`/`useProject`/`projectStatus`/`bindProject`/`bindSession`/`queryInfluences`；复用 overlay 原语。
- `overlay.js`：`overlayFor`/`validateOverlay`/`appendOverlayOp`（add/remove edge、add/remove note、pin/unpin；`aligns_with` 须非空 `evidence`；至少一端在 scope 内；`note_seq` 不复用）/`listOverlayScopes`；写 `$STATE/overlay/`，不进项目/证据/basis。
- `readiness.js`：`computeReadiness`（declared 与 annotated 分栏；`refs`≠`influences`；正文不算字段；分母与 unreadable 口径）、`analyzeDecision`。
- `search.js`：`findConcepts` 四 scope（`all`/`project`/`case`/`theory`，别名 `library`/`both`）+ `family`/`question_key`/`kind` 过滤 + 空 query 清单 + ref 精确解析；案例按决定/锚点分条；理论排除 Case/Blueprint；项目侧含正文。
- `read.js`：`showNode`/`readAnchorSlice`/`queryEvidenceEdges`（project/概念/锚点、case/决定/锚点、theory 切片；`max_chars` 200–8000；`#dN` 合并 sidecar 推断并标 `inferred`）。
- `tools.js`：`createCobwebTools({ getLib, pluginVersion, webDir, lockRoot, lockTtlMs })` 产出 4 个工具 `cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`（`COBWEB_TOOL_NAMES`）与 2 个别名 `scribe_ask`/`scribe_show`（`COBWEB_ALIAS_NAMES`）；`cobweb_write` 是 async，在 `withBundleLock` 内完成写事务；`find`/`show` 记 activity 并 best-effort 更 session，`write` 成功后 best-effort 绑会话+默认项目（`bindProject`）；`cobweb_link` 未做。
- `root.js`：`findProjectRoot(cwd, webDir)` 先找祖先 `<webDir>/index.md`，再退回最近 `.git`/`package.json`，最后会话目录；`resolveWebDir`/`relativeWebDir`。`recall.js`：`hasProjectMarker`/`buildRecallText`（入口 + 标题，默认 200 token）/`buildBootstrapText`。

## 规则与边界

- 概念必须有 `type`/`title`/`description`；`Element` 必须有 `paths`。`paths` 是项目根相对路径且必须真实存在；`refs` 支持 `theory:`/`case:`/`project:` 节点、包路径、URL（写 strict/查 lenient）；正文相对链接必须能点开。
- 写入由工具署名 `generated: { by: "dsh-cobweb/<版本>", at: RFC3339 }`，默认 `status: draft`；保留已有 `verified`/`sources`/未知字段；工具不写 `verified`，也拒绝自证。`basis.json` 不是概念、不手改；`index.md`/`log.md` 由工具维护。
- `checkWeb` 的 `ok` 只表示本 scope 无 FAIL，不判断内容对错、不是验收结论；`data_readiness` 只计数，不合成分数。
- 测试：`test/cobweb-{web,tools,show,aliases,commands,concurrency,integration,realdata}.test.js` 与 `test/network-*.test.js`（`node --test test/network-*.test.js`）；`test/cobweb-realdata.test.js` 只读核对真实库/项目（不写真实文件）。

## 相关

* [cobweb/ 格式与工具契约](../interfaces/cobweb-format.md)
* [维护项目知识网的工作流](../procedures/cobweb-workflow.md)
* [OKF 包读写、校验与检索核心](okf-core.md)
