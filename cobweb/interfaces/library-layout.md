---
type: Interface
title: 本地知识库布局与信任层
description: 库目录（packs/cases/annotations）、OKF 包含义、状态/信任/先验字段、lint 三档与导入闸门；13 案例与信任现状 + 人工确认/纯案例库。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:53.993Z" }
tags: [ interface, library, okf ]
paths: [ src/library.js, src/libraries.js, src/lint.js, src/bundle.js, src/portable.js, src/prior.js, src/blueprints.js, src/cobweb/cases.js, src/cobweb/state.js, evals/retrieval-cases.json, src/cobweb/case-verify.js, test/cases-ingest-hardening.test.js ]
---

# 目录（位置即状态）

```text
<库>/                        默认 ~/okf-lib
├── packs/<slug>/           在用包，唯一的检索/扫描范围（含旧案例 packs/*/cases/ 与蓝图 blueprints/）
├── cases/                  P2：新式案例包 <case_id>/（index.md + case.md + assets/src/）与旧案例 sidecar annotations.json；只读
├── disabled/<slug>/        停用包（物理隔离，读不到）
├── local/<名>/             本地产出（默认按工作区）
├── downloads/<slug>/       从目录下载、还没采用
├── notes/                  热层笔记（默认，可改）
└── .state/                 manifest.json、trash/、locks/、influence.jsonl、budget.json
```

- `cases/` 只读（对 agent；人用 `/cobweb case freeze|add|verify` 写入/登记/确认）：`annotations.json` 只给旧式案例（`inferred:true`，不改旧文件/`tierOf`）；`<case_id>/` 是新式案例包（`case.md` 带 `snapshot` 与 `case_id`，`assets/src/**` 冻结快照）；`packs/*/cases/*.md` 旧 12 个不改。纯案例库（只有 `cases/`、没有 `packs/`）也能发现/冻结/确认。详见 `case-and-theory.md`。
- 用户级状态（registry/bindings/overlay/activity）**不在库里**：`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`（`src/cobweb/state.js`）；`projects.json`/`bindings.json`/`cases.json`/`overlay/`/`activity.jsonl` 可删可重建，不进项目/包/交付物。
- 蓝图层与检索缓存另放 `packs/.scribe/<包>/slot-index.json`、`packs/.scribe/vectors/`、`packs/.scribe/models/`；这些都不随包交付。

# 包与概念

- 包 = 带根 `index.md` 的目录；根索引 frontmatter 有 `okf_version: "0.3"`、`title`、`description`（可带 `license` 与扩展键）；每个目录一份 `index.md`（`* [标题](文件.md) - 描述`）；`log.md` 记变更。
- 概念 = 有 frontmatter 且 `type` 非空的 `.md`；`index.md`、`log.md` 是保留名；非 `.md` 是资产（`assets/` 放原件）；以 `.` 开头的不属于包。
- 知识库常用类型：`Fact`、`Procedure`、`Constraint`、`Decision`、`Preference`，以及案例 `Case` 与蓝图 `Blueprint`（`cases/`、`blueprints/`）；项目知识网用另一套 7 类（见 `interfaces/cobweb-format.md`）。
- **理论节点** = 包 digest 文件集里 `type` 非空且 ∉ `{Case, Blueprint}` 的概念；`Case`/`Blueprint` 不进 theory、不进图；放错目录记 `W_CASE_MISPLACED`（仍计入包 digest 但不作理论节点）。当前 3 包 3166 条（理论 3151、旧案例 12、蓝图 3）+ `<库>/cases/` 新式试点 1 个。
- 状态：`draft` / `stable` / `deprecated`（弃用必须有 `superseded_by`）。`deprecated` 概念留在索引的弃用区，检索仍可命中但可区分。

# 信任层

- `generated.by` 写生产工具/人（当前入库与项目写都写 `dsh-cobweb/<版本>`，现为 `0.3.1`；既有 0.3.0 概念不重写）；`generated.at` 是 RFC3339。案例人工确认 `/cobweb case verify` 追加 `verified: { by: "human:<id>", at }` 并 `draft→stable`，不刷新 `generated`。
- `verified` 只记别人给的确认（人：`human:<id>`；对账：`ai:<id>` + 证据）；`generated.by === verified.by` 会被 lint 判自证。机器生成且无人确认时 `status` 只能是 `draft` / `deprecated`。
- 展示/索引里的三档：`human-reviewed`（人确认）/ `machine-confirmed`（机器确认）/ `unverified`（未核实）；`stable` 没有 `human:` verified 撑着的概念不应由机器写成。**信任只由 `tierOf` 计算，不读索引文字**：旧 12 案例 10 human（GitHub、Java、ui-design 8 个）/ 2 unverified（VB6、Maria）；试点 `c-96d41f5cc9` 为 `draft` → unverified（合计 human 10 / unverified 3 / machine 0）。`agent-workflow` 索引写“未核实 4”已过期，报 `W_INDEX_TRUST_STALE`（5 处/3 文件）。
- `prior`：`paper`/`likely` 表示模型先验（论文档案，参考价值），`unlikely` 表示现场/实测类，空为未知；`/cobweb ask` 与看板会标出。旧决定引用库条目时注明“论文先验（摘要级）”，不冒充本项目实测。
- `sources`：OKF source 列表；`deliver` 档要求公开 URL 或包内真实文件，`local` 档对打不开的来源只给 WARN；`human:` / `conversation transcript` 只有用户本人能用。
- 旧案例 sidecar 推断（`annotated`）与 overlay（个人/推断）永不进 `declared`/`roles`/证据/basis；`activity` 只记查阅，不是采纳。

# 导入与 lint

- `installPack` 在 `<库>/.state/tmp/` 暂存、复制后复查符号链接、过 `lintDir(profile: import)`（结构问题只算 WARN），通过才原子 rename 进 `packs/`，否则进 `disabled/`。
- `lintDir` 三档：`import` 只看结构；`local` 允许出处留在本机；`deliver` 另查本机路径/主机名/会话 id 泄漏、自足、变更史与包外来源。`cobweb/` 仍直接过 `lintDir(profile: "local")`。
- `/cobweb eval` 用 `evals/retrieval-cases.json`（36 题，含留出组）量检索 Top1/Top3/Top5/MRR；改打分前后跑它，0 题或失效题会单独报；只量词面排名，不是 agent 效果。

## 相关

* [OKF 包读写、校验与检索核心](../elements/okf-core.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md)
* [出处、署名与确认的不变量](../constraints/provenance-and-trust.md)
