---
type: Interface
title: 案例与理论：只读 OKF 包与 sidecar 推断
description: 本地知识库里的案例/理论只读视图：旧 12 案例、annotations 推断、新式案例包、人工确认 verify、纯案例库、信任与 13 案例现状。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:53.518Z" }
paths: [ src/cobweb/cases.js, src/cobweb/readiness.js, src/cobweb/ids.js, src/cobweb/web.js, src/net/model.js, test/network-cases.test.js, test/cobweb-realdata.test.js, src/cobweb/case-verify.js, src/cobweb/freeze.js, test/cases-ingest-hardening.test.js, test/integration-hardening.test.js ]
tags: [ interface, case, theory, okf ]
---

# 两个只读来源

- **理论**：`<库>/packs/<pack>/` 里的 OKF 概念。理论节点 = 包的 digest 文件集（`.md`，排除 `index.md`/`log.md`、隐藏项、`assets/`、`cases/`、`blueprints/`）中 `type` 非空且不属于 `{Case, Blueprint}` 的概念；`Case`/`Blueprint` 不是理论节点。当前 3 包 3166 条概念，其中理论节点 3151（agent-engineering 881 / agent-workflow 2195 / ui-design 75），另有旧案例 12 与蓝图 3；蓝图只读保留、不进图。
- **案例**：两类，均只读：
  - 旧式 `packs/*/cases/*.md`（`type: Case`，无 `snapshot`）：12 个，**不改文件**；补充信息只放 `<库>/cases/annotations.json`。
  - 新式 `<库>/cases/<case_id>/`：`index.md`（OKF 根索引，带 `case_id`）+ `case.md`（带 `snapshot` 与 `case_id`）+ `assets/src/**`（冻结快照）；目录名必须等于 `case_id`（`c-<10hex>`）。当前 1 个试点 `c-96d41f5cc9`（首轮侧栏/仪表盘审计全绿，`status: draft`，`family: panel-remake`，0 决定、3 锚点、3 failures、3 checks；`source.kind: internal` + `attestation: human:lime`，`snapshot: {kind: folder, source: "local:ui-design/panel-remake-first-round", verifiability: copied, fingerprint: "sha256:6d1f0f…"}`，`generated.by: dsh-cobweb/0.3.0`；既有文件不重写）。
  - **纯案例库（2026-12-23）**：只有 `<库>/cases/<id>/`、没有 `packs/` 时仍能发现/加载/检查/冻结/确认；旧式 `packs/` 扫描只在 `packs/` 存在时进行。

新式判据 = 存在 `snapshot`（此时必有 `case_id`）；`source.kind` 新增 `local`（`resource` 用 `project:p-…` 或 `local:<label>`）；`copied` 快照须有 `fingerprint` 且 `assets/src/` 至少 1 个文件；`linked` 可无 fingerprint。旧式带 `case_id` 判错；旧式分支原样保留。

# 13 个案例与信任

| 来源 | 数量 | 说明 |
|---|---|---|
| `agent-workflow/cases/` 旧式 | 4 | GitHub（2 决定，4 锚点）、Java（2 决定，4 锚点）、VB6（1 决定，3 锚点）、Maria（1 决定，4 锚点） |
| `ui-design/cases/` 旧式 | 8 | 0 决定；锚点/问题键来自 sidecar |
| `<库>/cases/` 新式试点 | 1 | `c-96d41f5cc9`，0 决定、3 锚点 |

- 信任只由 `tierOf` 计算，不读索引文字：`human-reviewed` 10（GitHub、Java、ui-design 8 个旧案例）、`unverified` 3（VB6 `c-30b7223201`、Maria `c-03b789ec4a`、试点 `c-96d41f5cc9` 为 `draft` 无 human 确认）、`machine-confirmed` 0。
- 旧 12 案例中 4 个有决定，共 6 条；旧决定只有 `question`/`choice`/`why`，缺 `question_key` → case scope 报 6 条 `W_DECISION_INCOMPLETE`；VB6/Maria 的 `verified.at < generated.at` → 2 条 `W_CASE_VERIFY_STALE`。
- `W_INDEX_TRUST_STALE` 5 处 / 3 文件：`agent-workflow/cases/index.md` 2、`agent-workflow/blueprints/index.md` 1、`agent-workflow/index.md` 2（索引把 GitHub/Java 写成“未核实”，实际 `human-reviewed`；索引重建才会修）。`W_CASE_FILE_DRIFT` 只在 basis/项目对账（`checkBasis`）报，未进 `scope=case`。

# annotations.json（只用于旧式案例）

- 位置：`<库>/cases/annotations.json`（schema `dsh-cobweb/annotations@1`），与 `packs/` 并列，不写进包；旧 12 文件字节不变。
- 一律推断：每项 `inferred: true` 必填，`by`、`annotated_at` 必填；每项至少一条 `evidence: {at: "<包内相对路径>#Lx-Ly|#标题", quote: "<逐字引用>"}`；`at` 在包内，`quote` 过 `quoteInSource` 且落在该行段。
- 只做三件事：`anchors`（追加旧案例锚点 `a1..`，`at` 基准=包目录）、`question_keys`（案例级话题键）、`decisions[].{options, alternatives, question_key, influences}`（只对应旧案例已有决定 `d1..`；0 决定的 ui-design 8 个不能加决定）。旧文件若已带 `anchors`，sidecar 不得再加。
- 当前数据：35 条案例级 question_keys、40 个锚点、6 条决定的 options+alternatives（`influences` 0 条——原文没有理论引用记录，不编）。
- `annotated` 只进就绪度的 `annotated` 栏，**不并入 declared**、不算 `roles`、不进证据/basis；`tierOf` 仍按旧文件算。

# 决定字段与检索

- 旧案例 `#dN` 取文件决定并合并 sidecar 推断字段，逐项标 `inferred: true`；缺失项列 `unrecorded`。新式决定可带 `id: dN`、`question_key`（新式严格）、`options`、`alternatives`、`influences`、`outcome`、`review`、`decided_at`。
- `cobweb_find({ scope: "case"|"theory", family, question_key, kind })`：案例按决定/锚点分条（`case:<id>#dN`、`case:<id>#aN`、案例级 `case:<id>`）；理论卡片 `theory:<pack>@<digest>/<rel>`；`scope=theory` 不返 Case/Blueprint。`cobweb_show`：案例只给概览/决定/锚点切片（`overview`/`failures`/`checks`），不返整篇；理论给正文切片 + 版本状态，旧 digest 显示当前正文并注明「依据包版本已变（旧决定保留当时版本）」。
- 理论旧 digest 不自动迁移；`version` 不一致是 `W_THEORY_VERSION_STALE`，不等于被引概念内容变了。
- `/cobweb case list` 列 13 个（ID、信任、标题、路径、决定/锚点数）；`/cobweb case check` 是精简版：只报结构/证据，旧 12 共 13 条 WARN、0 FAIL；`ok` 不叫“通过”，不是验收。**`/cobweb case freeze` / `add` / `verify` 已实现**（`src/cobweb/freeze.js`、`src/cobweb/case-verify.js`）：`freeze <源> [--case 草稿] [--id c-…] [--linked] [--source-url …] [--include …]` 把锚点目标/sources 复制进 `assets/src/`、改写相对路径、写 `snapshot`（`copied` + fingerprint）/`case_id`/`status: draft`/`generated`、去掉旧 `verified`、生成根 `index.md`，校验通过后 rename；源路径任一段是符号链接都拒绝（`E_CASE_SOURCE`，零落盘）。`add <外部目录>` 只写用户级 `cases.json`（同 ID 同 root 幂等；同 ID 不同 root → `E_CASE_EXISTS`）。`--linked` 不复制文件，锚点必须全为 URL 且草稿自带非 local source。**`verify <c-id> [--by human:<id>]`** 只确认库内新式案例：追加 `human:` verified、`draft→stable`、写案例 `log.md`，保留未知字段/既有 verified/正文，不刷新 `generated`；旧式/外部 → `E_CASE_NOT_NEW`；缺确认人/非 human → `E_ARGS`；锁被占 → `E_LOCKED`；不是验收。

## 相关

* [cobweb/ 格式与工具契约](cobweb-format.md)
* [本地知识库布局与信任层](library-layout.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](model-tools.md)
