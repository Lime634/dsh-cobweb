---
type: Element
title: 项目知识网模块（src/cobweb）
description: cobweb/ 的文件层、检索/切片、项目身份与依据、案例/overlay 状态、工具、每轮地图与加固（0.3.1 + 2026-12-23）的实现位置；Decision 可修订/删除。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:23:41.356Z" }
tags: [ element, cobweb ]
paths: [ src/cobweb/index.js, src/cobweb/web.js, src/cobweb/tools.js, src/cobweb/read.js, src/cobweb/search.js, src/cobweb/ids.js, src/cobweb/anchors.js, src/cobweb/basis.js, src/cobweb/cases.js, src/cobweb/state.js, src/cobweb/projects.js, src/cobweb/overlay.js, src/cobweb/readiness.js, src/cobweb/recall.js, src/cobweb/root.js, skills/cobweb.md, test/cobweb-web.test.js, test/cobweb-tools.test.js, test/cobweb-show.test.js, test/network-basis.test.js, test/network-cases.test.js, test/network-state-overlay.test.js, src/cobweb/case-verify.js, src/cobweb/freeze.js, src/lock.js, test/core-hardening.test.js, test/cases-ingest-hardening.test.js, test/integration-hardening.test.js, test/retrieval-memory-hardening.test.js ]
---

项目知识网的整个实现都在 `src/cobweb/`，对外入口是 `src/cobweb/index.js`（barrel；导出 `createCobwebTools`/`COBWEB_TOOL_NAMES`/`COBWEB_ALIAS_NAMES`/`COBWEB_FIND_KEYS`/`findConcepts`/`showNode`/`readAnchorSlice`/`queryEvidenceEdges` 以及 basis/cases/projects/overlay/state/readiness/anchors 等）。

- `web.js`：格式与文件层。`WEB_VERSION = "0.1"`、7 类 `CONCEPT_TYPES`；`scanWeb` 读概念，`validateConcept` 校验字段/`paths`/`refs`/链接/锚点/Decision/影响/信任结构；`writeConcept` 写事务：读回→合并（Decision 可原地修订；改成非 Decision 时未显式传入的决定专属字段自动去掉）→`influences` 缺失 `version` 自动钉（`theory`/`case`/外部 `project`；**当前项目自身 `project:` 跳过留空**）→`generated`/`status`（`stable` 仅当 `tierOf === 'human-reviewed'`；`deprecated` 可改回，未显式传 `superseded_by` 时自动清掉）→YAML 单行检查→序列化→严格 parse-back（`E_YAML_ROUNDTRIP`，失败零落盘）→写模式 strict 校验→`if_match`→预计算概念/索引/日志（更新记字段级变化）→落盘（失败回滚）→`initBasis`→post-check；`removeConcept`（Decision 也可移除）；`expectedIndexes`/`rebuildIndexes`；`checkWeb`（`scope: project|case|all`、basis 对账、`data_readiness`）；`checkCases`（精简版）。`hasHumanVerified` 统一用 `tierOf`。
- `ids.js` / `anchors.js`：节点/锚点 ID 语法与解析（`theory:<pack>@<digest>/<rel>`、`case:c-…`、`project:p-…`、`#dN`/`#aN`；无 `artifact:`）；包 digest、快照指纹、旧案例 ID/`casefile` 哈希、项目状态摘要；`validateAnchors`/`inspectAt`（行段/标题/符号/URL 规则）。2026-12-23 起 `projectTargetFor`/`resolveProjectTarget` 与 `basis`/锚点解析按 `ctx.webDir` 走（`buildResolveCtx` 透传；默认 `cobweb`），不再硬编码目录名。
- `basis.js`：`readBasis`/`validateBasis`/`initBasis`（自动建；`project_id = p-<uuid>`；只增/补空/不删）/`mergeBasisOnWrite`/`scanBasisNeeds`/`collectBasisInputs`/`checkBasis`（`W_BASIS_STALE` 按记录版本、`W_THEORY_VERSION_STALE`、案例漂移、未注册项目）；路径按 `webDir`。
- `cases.js`：`discoverCases`/`loadCase`/`collectCaseDocs`/`collectTheoryDocs`/`theorySummary`/`packMetaOf`/`readAnnotations`/`validateAnnotations`/`trustOf`；旧 12 案例走旧式分支、不改文件；`<lib>/cases/annotations.json` 只给旧式案例且一律 `inferred:true`；新式 `<lib>/cases/<id>/`（`case.md` + `snapshot`）；理论节点排除 `Case`/`Blueprint`。**纯案例库**（只有 `cases/`、没有 `packs/`）也能发现/加载/检查；旧式 `packs/` 扫描只在 `packs/` 存在时进行。
- `case-verify.js`（2026-12-23 新增）：`verifyCaseHuman({libraryDir, caseId, userName, by, now})` 只确认库内新式案例：`<库>/cases` 锁内重读，追加 `human:<id>` verified、`draft→stable`、写案例 `log.md`；保留未知字段/既有 `verified`/正文；不刷新 `generated`；错误码 `E_ARGS`/`E_CASE_ID`/`E_CASE_NOT_FOUND`/`E_CASE_NOT_NEW`/`E_CASE_INCOMPLETE`/`E_CASE_DEPRECATED`/`E_LOCKED`；旧式/外部只读。
- `freeze.js`：`freezeCase`/`addCase`；`freeze` 复制快照到 `<lib>/cases/<id>/`、改写锚点/sources、写 fingerprint/index；`stageCopy` 逐段 `lstat` 拒绝任何符号链接（`E_CASE_SOURCE`）；`--linked` 不复制；`add` 只登记外部新式案例；与 `verifyCaseHuman` 共用 `<lib>/cases` 锁。
- `state.js`：用户状态目录（`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`）：`projects.json`/`bindings.json`/`cases.json`、`overlay/`、`activity.jsonl`（≥2 MiB 滚动一份旧档）；`withStateLock`；`appendActivity`/`readActivity`/`summarizeActivity`。
- `projects.js`：`listProjects`/`resolveProject`（显式 > session > default > 无；失效 `stale` 不回落）/`loadProject`/`initProject`/`useProject`/`projectStatus`/`bindProject`/`bindSession`/`queryInfluences`；复用 overlay 原语。
- `overlay.js`：`overlayFor`/`validateOverlay`/`appendOverlayOp`（add/remove edge、add/remove note、pin/unpin；`aligns_with` 须非空 `evidence`；至少一端在 scope 内；`note_seq` 不复用）/`listOverlayScopes`；写 `$STATE/overlay/`，不进项目/证据/basis。`recall.js` 只读当前项目 overlay 的 `pinned`（坏 overlay 静默当无置顶）。
- `readiness.js`：`computeReadiness`（declared 与 annotated 分栏；`refs`≠`influences`；正文不算字段；分母与 unreadable 口径）、`analyzeDecision`。
- `search.js`：`findConcepts` 四 scope（`all`/`project`/`case`/`theory`，别名 `library`/`both`）+ `family`/`question_key`/`kind`/`path`/`at` 过滤 + 空 query 清单 + ref 精确解析；**`query` 只在明显已知引用形态时先解析，语法错回退词面并 note；合法但不存在只 note、不回退**；`path`/`at` 只过滤 project 桶（`paths` + 锚点 `at`；前导 `./` 归一、目录边界前缀；卡片带匹配 `paths`/`anchors`）；所有卡片带 `status`（缺 `null`）；案例按决定/锚点分条；理论排除 Case/Blueprint；项目侧含正文。
- `read.js`：`showNode`/`readAnchorSlice`/`queryEvidenceEdges`（project/概念/锚点、case/决定/锚点、theory 切片；`max_chars` 200–8000；`#dN` 合并 sidecar 推断并标 `inferred`）。
- `tools.js`：`createCobwebTools({ getLib, pluginVersion, webDir, lockRoot, lockTtlMs })` 产出 4 个工具 `cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check`（`COBWEB_TOOL_NAMES`）与 2 个别名 `scribe_ask`/`scribe_show`（`COBWEB_ALIAS_NAMES`）；`cobweb_find` 参数含 `path`/`at`；`cobweb_write` 是 async，在 `withBundleLock` 内完成写事务（Decision 可修订/删除/改类型）；`remove:true` 接受 `path/root/if_match/library`（Decision 也可删）；`find`/`show` 记 activity 并 best-effort 更 session，`write` 成功后 best-effort 绑会话+默认项目（`bindProject`）；`cobweb_link` 未做。
- `root.js`：`findProjectRoot(cwd, webDir)` 先找祖先 `<webDir>/index.md`，再退回最近 `.git`/`package.json`，最后会话目录；`resolveWebDir`/`relativeWebDir`。`recall.js`：`hasProjectMarker`/`buildRecallText`/`buildBootstrapText`；`buildRecallText({ query })` 输出入口+标题/status（默认 200 token；预算内），可选相关/置顶切片：只读当前项目 overlay 置顶（≤3）+ query 词面命中，合计 ≤5，只给 `标题[类型]（原因）`；三种标题；`deprecated` 排除并注「已弃用 N 条（略）」。
- `src/lock.js`（被 tools/web/commands 复用）：锁键按目录 `realpath` 归一（符号链接别名共用一把锁）；过期锁接管走短命 `.takeover` 门 + 唯一 tombstone + nonce 校验；`withBundleLock` 队列键 canonical；`project init` 与 `cobweb_write` 同锁。

## 规则与边界

- 概念必须有 `type`/`title`/`description`；`Element` 必须有 `paths`。`paths` 是项目根相对路径且必须真实存在；`refs` 支持 `theory:`/`case:`/`project:` 节点、包路径、URL（写 strict/查 lenient）；正文相对链接必须能点开。`cobwebDir` 可配置，project 引用/影响/basis/就绪度/每轮地图都按它解析。
- 写入由工具署名 `generated: { by: "dsh-cobweb/<版本>", at: RFC3339 }`，默认 `status: draft`；保留已有 `verified`/`sources`/未知字段；工具不写 `verified`，也拒绝自证；`stable` 没有当前有效 `human:` verified（`tierOf !== 'human-reviewed'`）会回到 `draft`。`basis.json` 不是概念、不手改；`index.md`/`log.md` 由工具维护。
- **Decision 由 agent 自己拥有**：`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等可原地改写；可删除、可改类型（改类型时旧的决定专属字段未显式传入会自动去掉）；`deprecated` 可改回；`superseded_by` 可选；日志记字段级变化（`+outcome`/`~body` 等）。`outcome`/`review` 只是可选记录，不设复盘/验收流程。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**——不把用户要求/原话写成 `Constraint`/`Decision`/`why`/`influences`/`refs`。
- `influences[].version` 可省：`theory`/`case`/外部 `project` 自动钉；当前项目自身 `project:` 留空；显式写了须等于当前版本（`E_INFLUENCE_VERSION`）。
- `checkWeb` 的 `ok` 只表示本 scope 无 FAIL，不判断内容对错、不是验收结论；`data_readiness` 只计数，不合成分数。
- 测试：`test/cobweb-{web,tools,show,aliases,commands,concurrency,integration,realdata}.test.js`、`test/network-*.test.js`、`test/{core,cases-ingest,integration,retrieval-memory}-hardening.test.js`、`test/lock.test.js`；`test/cobweb-realdata.test.js` 只读核对真实库/项目（不写真实文件）。

## 相关

* [cobweb/ 格式与工具契约](../interfaces/cobweb-format.md)
* [维护项目知识网的工作流](../procedures/cobweb-workflow.md)
* [OKF 包读写、校验与检索核心](okf-core.md)
