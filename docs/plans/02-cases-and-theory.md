# 02 案例与理论侧（P2）

状态：P2 可实施设计，未改代码/数据/旧案例。写域：`docs/plans/02-cases-and-theory.md`。日期：2026-12-19。
输入：`00-independent-plan.md`、`01-schema-and-identity.md`（下称 P1）、`fixtures/`、现有代码（`src/blueprint/schema.js`、`src/bundle.js`、`src/lint.js`、`src/search.js`、`src/cobweb/{search,web,tools}.js`、`src/tools/*`、`index.js`、`tools/blueprint/*`）、`test/*`、库 12 案例/3 蓝图/3 理论包，以及库内条目（性质见 §7）。
硬约束：无 git/公开链接；不设计验收/报告/签字/闸门；保留 OKF；旧 12 案例文件不改（首批补充只进 sidecar）；`check` 只报结构与证据，`ok` 只表示无 FAIL。本文件不产出验收结论。

## 0. 结论

- **两式并存，旧的不动**：新式 `<lib>/cases/<case_id>/{index.md,case.md,assets/src/**}`；旧式 `packs/<pack>/cases/*.md` 原样。`loadBundle(caseDir)` 现成可用（实测只出 `case.md` 一个概念）；`lintDir` 必须逐案例目录调用（对 `<lib>/cases` 根调用实测 1 FAIL `E_INDEX_FRONTMATTER`）；`collectDocs` 只扫 `packs/`，新式案例由新 `src/cobweb/cases.js` 发现。
- **新式判据 = `snapshot` 存在**：`validateCase` 分叉；`CASE_KINDS` 加 `local`，旧分支仍用 6 种（`LEGACY_CASE_KINDS`）保持旧 12 的 0 issues；`W_CASE_VERIFY_STALE`/漂移/索引信任不进 `validateCase`，放 `case check` 层。
- **理论节点** = 包 digest 文件集中 `type` 非空且 ∉ `{Case, Blueprint}`；3 包 3151 节点 = 881+2195+75；Case 12、Blueprint 3、概念总数 3166。digest 全 3 包实测 42 ms、`loadBundle` 65 ms → 不建持久缓存，进程内 memo。
- **旧案例补充只进 `<lib>/cases/annotations.json`**：`inferred:true` + 逐字 quote。首批 **35 条 question_key（34 个不同 key）、40 个锚点、6 个决定的 options+alternatives**；130 条证据实测全部过 `quoteInSource` 且落在 `at` 行段；旧文件字节不变（Carbon `66b616fc…`）。
- **命令**：`/cobweb case freeze|add|list|check`；`/blueprint` 只留 `lint`（一版只读），`build|fill|case` 下线；3 份蓝图只读、不进图、不进 `cobweb_find`。
- **数据就绪度仍低**：声明值 options/alternatives/influences/outcome/anchors/question_keys 全 0；sidecar 只进 `annotated` 栏；不自动补 outcome/review/influences，不把正文做法说成作者决定。
- **不做**：不改旧案例；不自动摘要/抽选项/补反事实；不建 `question_key` 全局枚举；不写验收/报告/签字；不把 `cobweb_find` 的案例命中做成整篇召回。

### 0.1 与 P1/00 的差异（实测，已纠正）

| 项 | 原说法 | 实测/本文件决定 |
|---|---|---|
| 索引信任过期 | P1 §4 写 `W_INDEX_TRUST_STALE` 2 条（GitHub/Java） | 实测 **5 处/3 文件**：`cases/index.md` 2 条（考古学家、GitHub）、`blueprints/index.md` 1 条（legacy-modernization）、`index.md` 两行汇总（案例、蓝图）；后者 `tierOf=human-reviewed`，索引写未核实 |
| sidecar 的 `influences` | P1 §2.5 未列字段、§4 说可推断 | P2 定为可选 `decisions[].influences`：只在原文点名可解析 node 时写，`inferred:true`+evidence，永不进声明边；首批 **0/6** |
| fixture 的 options | fixture 的 GitHub d1/d2 写“原地逐组件替换/按行为切片”，不含旧 `choice` 逐字 | sidecar `options` 是推断标签，只校验形状（≥2/非空/互异/单行），**不套** `E_CHOICE_NOT_IN_OPTIONS`；推荐选中项=旧 `choice` 逐字；fixture 缩略写法仍合法 |
| `local` 作用域 | P1 说 `CASE_KINDS` 加 `local` 且旧式规则不变 | 若共用枚举，旧式 `local` 会放行；P2 分 `CASE_KINDS`（7 种，新式）与 `LEGACY_CASE_KINDS`（6 种，旧式） |
| 问题键示例 | 00 举例 `panel.review_coverage`/`panel.tokens` | 拆为 `review.coverage`+`panel.audit_validity`、`tokens.naming/deprecation/foundation`+`design.entry_modularity`；`panel.nav_model` 保留；共 8 个前缀 35 条（§2.2/§2.3） |
| 短引文 | — | `quoteInSource` 要求归一化后 ≥6 字符：`单次生成` 单独不能作 quote，要写成 `choice: 单次生成` |

## 1. 案例包与加载

### 1.1 三种来源与目录

| 来源 | 位置 | 判定 | ID | 写入 |
|---|---|---|---|---|
| 旧式案例 | `packs/<pack>/cases/<name>.md`（12 个；`index.md` 不算） | 无 `snapshot`；`type: Case` | `c-`+sha256(`legacy:<pack>/<rel>`)[:10]（P1 §1.2；实测 12 个与 P1 表一致） | 不改；补 sidecar |
| 库内新式 | `<lib>/cases/<case_id>/{index.md,case.md,assets/src/**}`，可选 `assets/links.md` | 有 `snapshot` 且 `case_id` 格式合法；目录名=case_id | `case_id` | 仅 `freeze` 新建 |
| 外部注册 | 任意目录（`case.md`+可选 `assets/src/**`），登记在 `$STATE/cases.json` | 有 `snapshot`；目录名可≠case_id | 文件内 `case_id` | `add` 只写 registry，不写案例目录 |

- 旧案例 12：agent-workflow 4（legacy-modernization 3 + clinical-agent-platform 1）、ui-design 8（panel-remake 3 + ui-remake 5）；`tierOf` = human 10 / unverified 2（VB6、Maria）/ machine 0。
- 新式 `index.md` 形状按 P1 fixture（根索引带 frontmatter `okf_version: "0.3"`/`title`/`description`/`case_id`，正文只列 `case.md`）；`assets/` 不建索引；`assets/links.md` 无 frontmatter。
- 旧案例 ID 冲突时按 P1 扩到 12/14/16 位；新式/外部 `case_id` 与旧案例、库内、registry 中不同 root 冲突 → `E_CASE_ID`/`E_CASE_EXISTS`，不生成节点。

### 1.2 节点集精确判定（理论 / 案例 / 蓝图）

```text
theoryNode(rel, meta, packDir) = rel ∈ digestFileSet(packDir) ∧ meta.type 非空 ∧ meta.type ∉ {Case, Blueprint}
digestFileSet(packDir)         = <pack> 下 .md；排除 basename ∈ {index.md, log.md}、任一段 ∈ {assets, cases, blueprints}、隐藏项
caseNode                      = 旧 packs/*/cases/*.md(type=Case)
                              ∪ <lib>/cases/<id>/case.md(type=Case ∧ snapshot ∧ case_id===id)
                              ∪ registry 外部根（type=Case ∧ snapshot）
blueprintNode                 = 无（packs/*/blueprints/*.md 与 <lib>/blueprints/** 只读保留，不进图/不进命中）
```

- 目录与类型不必一致：`type: Case` 放在 `packs/<pack>/facts/` 会计入 digest、不是 theory 节点、也不是 case 节点 → `W_CASE_MISPLACED`；`type: Fact` 放在 `cases/` 既不在 digest（路径排除）也不是 case 节点。实测 0 处错放。
- `<lib>/cases/<id>/case.md` 缺 `snapshot` 或缺 `case_id`/目录≠case_id → `E_CASE_INCOMPLETE`/`E_CASE_ID`，**不生成节点**（`<lib>/cases/` 是 case_id 命名空间）；外部案例允许目录名≠case_id。
- `annotations.json` 不是 `.md`：不进 `collectDocs`/`loadBundle`/`lintDir`/`viz`；由 `cases.js` 读。`assets/` 下非 `.md` 是 asset；`.md` 必须无 frontmatter 且 basename 不是 `index.md`/`log.md`（§1.4）。
- 搜索集合：`theory` = theoryNode；`case` = caseNode；`Blueprint` 不进任何命中；旧 `/cobweb ask`、`ask.mjs`、`evals/` 继续用 `collectDocs`（含 cases/blueprints），P4 的 `cobweb_find` 走新集合（P1 §4 允许的过渡）。

### 1.3 加载与校验：复用面与要改的函数

| 现有/新增 | 事实与改动 |
|---|---|
| `loadBundle(root)`（`src/bundle.js:129`） | **不用改**。实测 `loadBundle(<caseDir>)` → `concepts=[case.md]`、`raw=[case.md,index.md]`；`assets/` 下非 md 不进 raw，`assets/links.md` 只进 raw（无 type 不入 concepts）；前提是带 frontmatter 的 `.md` 已改 `.md.txt` |
| `lintDir(root,{profile})`（`src/lint.js:438`） | **不用改规则**。逐案例目录调用：fixture 实测 local/deliver 均 0 findings；**不能**对 `<lib>/cases` 根调用（实测 `<id>/index.md` 因带 frontmatter 报 `E_INDEX_FRONTMATTER` 1 FAIL）；`sources` 指向 `assets/src/...` 时 local 不报 `E_SOURCE_MISSING`；案例默认 `local`，`deliver` 仅公开交付 |
| `loadBundle(pack)` + `collectDocs(lib)`（`src/search.js:37`） | 不改 `collectDocs`；新增 `isTheoryRel`/`collectTheoryDocs(lib)`（按 §1.2，digest 文件集 + 类型过滤；一次性算 digest 供卡片 `ref` 用） |
| `src/cobweb/search.js:59-63,108-143` | `libraryDocs` 现为 `collectDocs`；`findConcepts` scope 增 `case\|theory\|all`（旧 `library`→case+theory、`both`→all 别名一版），`library` 命中拆 `case`/`theory` 两桶；过滤 `question_key`/`family`/`kind`/`include_inferred`（P4 接工具面） |
| `src/cobweb/cases.js`（新，P2） | `discoverCases({libraryDir, registry})`、`loadCase(ref)`、`caseIdOf`、`validateCaseFile(id,{strict,dir})`、`caseCheck({id,libraryDir,registry})`、`freezeCase`、`addCase`、`readAnnotations`/`validateAnnotations`、`checkIndexTrust`、`collectCaseDocs`；**只读函数与写命令分离** |
| `src/cobweb/ids.js`、`src/cobweb/anchors.js`（P1 §6） | P2 先落最小版：`legacyCaseId`/`snapshotFingerprint`/`caseFileSha256`/`packDigest`；`validateAnchors(list, baseDir,{allowUrl})`/`resolveAnchorRef`。P4 在同一文件扩展，避免两套哈希 |
| 旧读取点 | `src/tools/read-tools.js:44-59` `casesOf` 只扫 `packs/*/cases`；`index.js:459-498`（`/okf/lib?op=show`）、`index.js:1380-1410`（`/cobweb lib show`）同；P2 的 `case list/check` 用 `discoverCases`；这些旧读取点保留一版或由 P4/P5 切到 `discoverCases`，不得另写扫描 |

`discoverCases` 顺序：① 旧 `packs/*/cases/*.md` → ② `<lib>/cases/*/case.md` → ③ registry 外部；按 `case_id` 去重，冲突报 `E_CASE_ID`（旧 ID 与库内优先，外部跳过）；registry 损坏/root 读不到只 `W_CASE_UNRESOLVED`（空集合继续）。只读命令**不调用** `ensureLibrary`/`listPacks`（`src/library.js:83-90,193` 会 mkdir/读账本）；库目录不存在时返回空集合+note，不创建目录。

### 1.4 `validateCase` 新式分叉（`src/blueprint/schema.js:160-290`）

签名：`validateCase(parsed, file = parsed.file ?? '', { strict = false, caseDir = null } = {})`。判据 = `doc.snapshot != null`（新式）否则旧式。

- **旧式分支**：保留现行代码路径与 `LEGACY_CASE_KINDS = ['paper','oss','commercial','internal','talk','postmortem']`；旧 12 实测仍 0 issues；`case_id` 出现在旧式 → `E_CASE_ID`。旧式若出现 `anchors`/决定新字段（`question_key`/`options`/`alternatives`/`influences`/`outcome`/`review`/`decided_at`）按 P1 §1.3/§2.2 校验（基准=包目录），旧 12 没有这些字段，结果不变。
- **新式必填**：`type: Case`；`title`/`description` 非空；`case_id` 匹配 `c-[0-9a-f]{10}`；`family`；`source`（`kind ∈ CASE_KINDS` 7 种；`resource` 非空；`verifiability` 枚举；`oss` 须 `pin.commit`；`internal` 须 `attestation`；`local` 不要求 pin/attestation）；`snapshot`：`{kind ∈ project|folder|link, source 非空, frozen_at RFC3339, verifiability ∈ copied|linked, fingerprint?}`，`kind: link ⇒ verifiability: linked`，`copied` 必须 `fingerprint: sha256:[0-9a-f]{64}`（`E_SNAPSHOT_SHAPE`）；`sources` 至少 1 条 `resource` 非空，且 `source.kind=local` 时至少 1 条指向 `assets/src/...`（否则 `E_CASE_INCOMPLETE`，对应 local lint 的 `W_NO_SOURCE` 实测）；`decisions` 必须是数组（可为 `[]`，不判 FAIL）；`anchors` 可选；`status`/`verified` 沿用（`stable` 无 `verified` → `E_CASE_UNVERIFIED`）。
- **新式决策**：每项 `id` 必须 `d{i+1}`（`E_CASE_DECISION_ID`）；`question`/`choice`/`why` 缺 → `E_DECISION_REQUIRED`；`question_key` 缺：`strict` 时 `E_DECISION_REQUIRED`、否则 `W_DECISION_INCOMPLETE`（`freeze` 用 strict；`case check`/`cobweb_check` 用 lenient）；`options` 有则 ≥2、非空、互异，且 `choice ∈ options`（`E_CHOICE_NOT_IN_OPTIONS`）；`influences`/`alternatives`/`outcome`/`review`/`decided_at` 形状按 P1 §2.2（`decisive` 缺反事实/证据 → FAIL；`W_ALT_NO_EVIDENCE`/`W_REVIEW_NO_OUTCOME`）。
- **旧块可选但出现即校验**：`envelope`、`parts`、`failures`、`checks`、`scale` 复用现有校验（parts 的 id/role/implements/contract/swap；failures 五字段；checks claim/criterion）；缺省不报错；`commercial` 新式无 failures 只 `W_CASE_MARKETING`（W，不拦）。
- **`caseDir` 才做的盘上检查**（进 `validateCaseFile`，不进纯 `validateCase`）：`case_id === basename(caseDir)`（外部案例跳过，`E_CASE_ID`）；`copied` 时 `assets/src/` 至少 1 个普通文件（`E_SNAPSHOT_EMPTY`）；`sources` 本地路径存在且不越界；`index.md` 存在且列出 `case.md`；`snapshot.fingerprint` 与实算不符 → `W_FROZEN_DRIFT`；`verified` 存在但 `at < generated.at` → `W_CASE_VERIFY_STALE`。`W_CASE_MISPLACED` 需要看包内位置，由 `discoverCases`/`caseCheck` 扫 `loadBundle(pack)` 的概念类型与目录得出，不是单文件校验。
- **不进 `validateCase`**：`W_CASE_VERIFY_STALE`（旧 12 的 VB6/Maria 会因此新增 issue，破坏“旧 12=0 issues”）、`W_FROZEN_DRIFT`/`W_CASE_FILE_DRIFT`、`W_INDEX_TRUST_STALE`、`W_CASE_MISPLACED`；它们需要磁盘/索引/快照，统一在 `caseCheck` 层。

### 1.5 冻结时 `.md` 源码与 `assets/`（代码依据）

实测（临时目录，不改库）：`assets/src/plan.md`（带 frontmatter+type）→ `W_NO_SOURCE` + `E_INDEX_MISSING`（FAIL，被当概念）；`assets/src/index.md` → `E_INDEX_SHAPE` + `W_INDEX_EMPTY`（FAIL，被当目录索引）；`assets/src/notes.md`（无 frontmatter）→ 0 findings。故冻结规则按 P1 §7-4：

- 复制集合 = `anchors[].at` 指向的本地文件 ∪ 本地 `sources[].resource` ∪ `--include <rel>`；只收 `source` 根内普通文件；隐藏项、符号链接、越界路径拒绝（`E_CASE_SOURCE`）。
- 目标路径 `assets/src/<源相对路径>`；若源 `.md` 带 frontmatter，或 basename 为 `index.md`/`log.md` → 改存 `<原路径>.txt`（如 `notes/plan.md`→`assets/src/notes/plan.md.txt`、`docs/index.md`→`assets/src/docs/index.md.txt`）；无 frontmatter 且非索引名的 `.md` 保留 `.md`。锚点 `at` 改指新路径并保留 fragment，`from` 记原 `rel[#fragment]`；本地 `sources[].resource` 同步改写。
- 正文不改写（不自动把正文相对链接改成 `assets/src/...`）；新式 `case.md` 正文链接不被 `lint`/`validateCase` 校验，作者直接写 `assets/src/...` 或 `case:<id>`。`assets/links.md` 只存链接/哈希（linked 用），不建索引。
- `deliver` 失败点（实测把首轮旧案例原样拷成新式）：local 4×`W_SOURCE_UNCHECKABLE`；deliver 7 FAIL（`E_LEAK_HOME`、`E_SELF_REF`“上次”、`E_HISTORY`“仍然”、4×`E_SOURCE_MISSING`）。所以冻结必须剥旧 `verified`、改写来源；正文措辞不自动改（local 可过；公开交付前按 P1 另洗）。

## 2. 旧案例 sidecar、问题键与 6 个决定

### 2.1 sidecar 结构、位置与证据要求（落地 P1 §2.5）

位置 `<lib>/cases/annotations.json`（`schema: "dsh-cobweb/annotations@1"`、`generated_at`、`cases[]`）。只用于**旧式**案例；新式字段一律写 `case.md`。只读旧文件、不改 `tierOf`；只进 `annotated` 栏，不进 `declared`。

- `case_ref` = `<pack>/<rel>`（如 `ui-design/cases/案例-Carbon-…md`）；`at` 基准 = **所在包目录**（如 `cases/案例-Carbon-…md#L34`）；旧案例文件现有 `anchors`=0/12，sidecar 锚点按位置提供 `a1..aN`、连续不重复；`kind` 用 P1 枚举（本批用 `spec`/`snippet`）；`note` 单行。
- `question_keys[]`：`{ key, evidence:[{at, quote}], inferred:true, by, annotated_at }`；案例级话题键，12 案例都可有。`decisions[]`：`{ decision:"d1", question_key, options?, alternatives?, influences?, inferred:true, by, annotated_at, evidence:[…] }`；`decision` 必须对应旧案例已有的 `dN`；ui-design 8 个 0 决定**不得**加决定，只加 `question_keys`/`anchors`。
- `evidence`：每条 `{at, quote}`；`at` 必须在包内且行界正确；`quote` 必须同时通过 `quoteInSource(quote, 整个旧文件)` 与 `quoteInSource(quote, at 行段)`（归一化后 ≥6 字符；省略号拼接不算，沿用 `src/text.js:12`）。本批 P2 草案集 130 条 evidence（含备选/补充证据；§2.3 展示其中 101 条主证据）实测全部通过、`at` 全部在界内；落盘按 §2.3/§2.4 重建即可，每条键 ≥1 条、每个决定/备选 ≥1 条。短标签须带上下文（`choice: 单次生成`）。
- 字段不混用：锚点/证据的位置叫 `at`，批注时间叫 `annotated_at`；`inferred:true`、`by`、`annotated_at` 必填。`options` 只校验形状（≥2/非空/互异/单行）；**不改写**旧 `choice`；`choice ∈ options` 不强制（fixture 的缩略写法合法），推荐选中项=旧 `choice` 逐字，另一项取 `question` 点名的另一选项。
- `influences`：只有作者明示的才写 `case.md`（旧 12 声明 0/6）；sidecar 推断项仅当原文点名了可解析 node（`theory:`/`case:`/`project:`）时允许，必须 `inferred:true`+`evidence`、永不进声明边、不进 `basis`；本批 0 条（旧案例 `sources` 是外部 URL；`## 相关` 链接按 P1 只是 `related`，不升级）。`outcome`/`review`/`decided_at` 不进 sidecar，保持“未记录”。
- 校验码：`E_ANNOTATION_SHAPE`（结构/`inferred`/`by`/options 形状）、`E_ANNOTATION_TARGET`（`case_ref`/`decision`/锚点越界、旧案例已有 `anchors` 又加、0 决定案例加决定）、`E_ANNOTATION_EVIDENCE`（quote 不过 `quoteInSource` 或不落在 `at` 行段、quote <6 归一化字符、省略号）。sidecar 追加只增不改既有 `aN`/`dN` 映射（`aN` 由位置决定，重排会改引用）；要移除就整文件重写并重挂引用。
- “不改旧案例”的约束：落 sidecar 前后 12 个旧 `case.md` 原始字节哈希不变（Carbon `sha256:66b616…ef93`；其余 11 个按 P1 §1.2 现算为各自文件字节 sha256，实测落 sidecar 前后一致；`basis.cases[].file_sha256` 在 P3 记录）。

### 2.2 `question_key` 命名约定与同族/相邻展示规则

- 语法按 P1：`^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*){1,3}$`、≤64 字符、2–4 段小写点分；**不建全局枚举**，不做别名/模糊匹配/相似键推荐。
- 第一段 = 领域前缀；首批实测 8 个：`migration`（迁移/重写 11）、`platform`（agent 平台 5）、`panel`（面板/侧栏 5 个不同、6 条）、`review`（评估/审计 5）、`tokens`（令牌 3）、`dashboard`（仪表盘 2）、`ui`（界面诚实/布局 2）、`design`（样式交付 1）；合计 34 个不同 key / 35 条。后段 = 问题/主题（`strategy`、`current_state`、`coverage`、`naming`…），尽量名词化；`*_first` 这类可读动作键保留。
- 同问题/相邻展示（工具、面板、`cobweb_check` 共用）：① **同 key（精确字符串）** = 同问题先例并排（案例/项目决策，可跨族）；② **同 `family` 不同 key** = 同族相邻问题；③ **不同 family 但同第一段前缀** = 同域相邻（标“跨族”）；④ 其余不展示。不排名、不计算相似度、不把同族当同问题；`same_question` 由 key 计算、不落盘；没有 outcome 时只说“另一个做法/在什么条件下更合适”，不说“更优”。
- 新 key 直接写；`case check`/`cobweb_check` 只列出当前已用 key 供人对照，不阻断。首批的“同问题”仅 `panel.current_state`（Carbon + 首轮；fixture 项目决策 `panel.current_state` 与之同 key）；其余 33 个 key 各属 1 个案例。`legacy-modernization` 3 案例 12 key、`ui-remake` 5 案例 10 key、`panel-remake` 3 案例 8 key（7 个不同，Carbon/首轮共用 `panel.current_state`）、`clinical-agent-platform` 1 案例 5 key（同族无相邻、无同前缀跨族 → 不展示相邻）。

### 2.3 首批映射（35 条标注 / 34 个不同 key；`L` 均指 `cases/<案例文件名>#Ln`，即 sidecar `at`）

> 下面「…」内为逐字引文（101 条全为对应行原文子串，已实测过 `quoteInSource` 与行段）；每条键给 1–3 条主证据，其余行号可作补充证据。案例文件名：`案例-考古学家副驾驶-Java遗留系统修复.md` 等，与库内一致。

**legacy-modernization（3 案例 12 key；同族相邻演示）**

- **考古学家** `c-387cf19519`（human-reviewed；锚点 `a1←L30`、`a2←L31`、`a3←L32`、`a4←L33`）：`migration.audit_first` ← L20「先取证审计，再做环境隔离（Docker 时间胶囊 + 网络别名 + 卷挂载路径伪装），最后才动构建与代码」、L30「问模型“为什么跑不起来”而不是“怎么跑”」；`migration.baseline` ← L16「先重构还是先建立可运行基线？」「先时间胶囊，建立可验证基线」「没有基线时任何改动都无法判断是修好了还是弄坏了」、L14「假绿基线，任何后续改动都没有保护」；`migration.toolchain` ← L16「用最新 Gradle 8.5 还是可用的最老版本？」「Gradle 8 需要 Java 17，而 Java 17 编不了 1.5 源码」、L14「最终钉在 Apple Silicon → Java 8 → Gradle 7.6 → 1.5 源码这条链上」。
- **GitHub** `c-2ca19ed507`（human-reviewed；锚点沿用 fixture `a1←L34`、`a2←L33`，追加 `a3←L35`、`a4←L36`）：`migration.strategy` ← L16「大爆炸重写还是原地逐组件替换？」「原地逐组件（thin shim + 原子替换）」「main 始终可发布，每个 PR 可单独审阅与回退」、L34「每个 PR 用一个薄壳把旧实现替换为新实现并删旧代码，main 始终可发布，回退就是一个 revert」；`migration.unit` ← L16「每个 PR 的粒度取组件还是取行为切片？」「取行为波次（纯逻辑→状态归属→编排→删兜底→简化）」「耦合大的组件无法一次原子替换」；`migration.pilot_first` ← L33「两个 PR 建工作区/工具链/lint/CI/编码指令，再用无 I/O 的纯逻辑原语跑通端到端流程」、L22「真正可迁移的不是模型能力，而是三件事：把组件拆到能独立替换、让每一次合入都能被全量测试判定、把临时互操作层当成必须清零的债」；`migration.seam_debt` ← L35「临时导出与调用点画成曲线，峰值之后必须归零」、L29「临时互操作峰值 2019 个内部 N-API 导出、3356 个 TypeScript 调用点，完工时双零」、L14「每个 PR 都要额外维护与删除胶水代码，接缝不清零就不算完成」；`migration.progress_metric` ← L36「进度看 churn 不看净行数」「净行数在迁移期会骗人（进出抵消）」、L14「统计 churn 而不是净行数」「进度看起来停滞：TypeScript 行数几乎不降」。
- **VB6** `c-30b7223201`（**unverified**；锚点 `a1←L30`、`a2←L31`、`a3←L32`）：`migration.generation` ← L16「单次生成还是迭代生成？」「choice: 单次生成」「论文只验证单次生成，迭代生成的收益未测」、L20「采用单次生成策略（single-generation）」；`migration.implicit_rules` ← L30「迁移前把隐式约束写成显式清单，别让 agent 去猜」、L25「隐式规则：动态配置、可选查询参数、界面级条件这类“不说就默认”的约束最容易被跳过；agent 偏向显式实现」、L14「隐式规则被跳过（动态配置、可选查询参数、界面级条件）」；`migration.equivalence_metric` ← L31「用“指令条数”而不是“功能个数”做等价性度量，逐条对账」、L15「331 条指令逐条对账」、L20「覆盖 331 条可核对指令（160 条业务规则 + 171 条数据库操作）」；`review.independent_review` ← L32「人工复核要独立：第二名工程师复核 160 条规则，149/160 与第一人一致（Cohen's κ = 0.84）」、L14「两名复核人对 11 条规则的判断不一致」、L15「160 条规则由 2 名工程师独立复核」。

**clinical-agent-platform（1 案例 5 key；与 review.* 相邻但前缀不同，不并排）**

- **Maria** `c-03b789ec4a`（**unverified**；锚点 `a1←L23`、`a2←L24`、`a3←L25`、`a4←L26`）：`platform.deployment_unit` ← L15「以 agent 还是以模型为部署与治理单元？」「每个 agent 各自持有 prompt、schema、策略与模型 ID，可以独立发布」、L19「以 agent 而非模型作为模块化、部署与治理单元」；`platform.architecture_boundary` ← L23「先定稳定的 Use Case/Policy 内核，再让 LLM 供应商、数据库、消息系统以适配器接入；换模型不碰核心逻辑」、L19「系统用 Clean Architecture 保护临床领域逻辑（替换 LLM 供应商只是基础设施层改动）」；`platform.agent_pipeline` ← L24「每个 agent 一条独立流水线：共享 prompt 测试框架会制造隐性耦合，改动一个 agent 可能弄坏另一个」、L19「每个 agent 各自持有 prompt、schema、策略与模型 ID，并有独立的 CI/CD 生命周期」；`platform.audit_events` ← L25「事件即审计日志——agent 动作与人工动作都发布不可变事件，可重放一条决策的完整生命周期」、L19「用事件驱动（EventBridge/SNS）做异步编排」；`platform.hitl_eval` ← L26「把 HITL 的修正率（19%）当评测数据生产机制，而不是失败指标；0% 拒绝说明上游护栏在生成前就挡住了灾难性错误」、L19「修正样本进入离线评测的 golden set」、L13「修正样本要回灌评测集」。

**panel-remake（3 案例 8 条 / 7 key；`panel.current_state` 为同问题）**

- **Carbon** `c-5bff981336`（human-reviewed；锚点沿用 fixture `a1←L34`、`a2←L20`，追加 `a3←L22`、`a4←L36`）：`panel.current_state` ← L34「当前态用一个布尔同时驱动样式与 `aria-current` / `aria-selected`，不许两处各写一份」、L30「视觉当前类与 `aria-current` 由同一个布尔驱动；一旦有代码直接写样式类绕过 `isActive`，语义就丢了」；`panel.keyboard_reachability` ← L20「`SideNavLink` 的 `tabIndex` 在折叠且非 rail 时取 `-1`，展开或 rail 时为 `0`」、L35「折叠后要么保留一条可达路径（展开按钮本身在 Tab 序里），要么明确把子项移出 Tab 序，不要留在中间态」、L28「折叠态把导航项整体移出 Tab 序：可见性收缩换来的是键盘多一步」；`panel.nav_model` ← L22「`SideNav` 自身有展开、折叠、rail 三态：`defaultExpanded` 默认 `false`，`isPersistent` 默认 `true`，`isFixedNav` 单独控制固定宽度」、L29「rail 悬停展开与受控 expanded 是两条状态线」、L36「悬停展开给一个小延迟（100ms 量级），避免快速划过时菜单闪烁」。
- **侧栏首轮** `c-bafa2871e6`（human-reviewed；锚点 `a1←L32`、`a2←L33`、`a3←L34`）：`panel.audit_validity` ← L26「闸门量的是"能不能读"，用户判的是"好不好用"」、L20「差别不在数字，在**数字没覆盖的地方**」、L34「量不到的地方要写进结论的边界，不能因为"测试全过"就当成验证过」；`panel.view_structure` ← L33「侧栏先定视图（概览 / 项目 / 检索 / 源），再谈卡片样式；一个视图只回答一个任务」、L20「也没有视图切换——**0 个视图、0 个当前态**」、L27「同类分区用同一套卡片，等于把"主任务"和"管理动作"摆成同等重要」；`panel.current_state` ← L20「也没有视图切换——**0 个视图、0 个当前态**」、L28「没有当前态就没有"我在哪"：用户切换或滚动后无法确认位置，回到面板也不知道上次停在哪」。
- **仪表盘语料** `c-b55336c27e`（human-reviewed；锚点 `a1←L32`、`a2←L33`、`a3←L34`）：`dashboard.genre` ← L22「把杂志式的叙事排版搬进分析型仪表盘，密度与阅读路径会同时失衡」、L27「把模式当独立积木：42 个模式是组合使用的结果，换体裁就换前提」、L32「先定体裁与主任务（分析 / 浏览 / 叙事），再选布局」；`dashboard.layout` ← L33「自上而下分层：顶部放最需要先看到的数，下面才是明细；计数与标题同区」、L26「overflow + 多页适合浏览大量条目，不适合并排比较两个数」、L34「能用单页 + 少量交互解决，就不要拆多页」。

**ui-remake（5 案例 10 key；`tokens.*`/`review.*`/`ui.*` 同域相邻）**

- **启发式评估** `c-11e1880a19`（human-reviewed；锚点 `a1←L29`、`a2←L30`、`a3←L31`）：`review.coverage` ← L18「四组实验里，单个评估者只发现 20%–51% 的可用性问题」、L29「评审至少两名评估者各自独立走一遍，再合并去重；不要一个人边看边改」、L24「单人评审看起来"过了一遍"，实际只覆盖了不到一半」；`review.checklist_wording` ← L30「清单条目写成可判定的短句」、L31「合并后的清单要能落到元素与位置，否则改不动」、L25「清单条目写得含糊时，各人理解不同，合并也合不出东西」。
- **GOVUK** `c-be58e937ca`（human-reviewed；锚点 `a1←L31`、`a2←L32`、`a3←L33`）：`tokens.naming` ← L31「令牌按**语义角色**命名（text / muted / border / focus / danger），不按色值命名（gray-500）」、L18「按角色命名的颜色：页面背景、正文、链接、焦点、错误」、L33「组件层不许出现字面色值；颜色只从令牌取」；`tokens.deprecation` ← L32「改名要留一条可自动检查的过渡路径（返回引用、弃用告警），让不兼容点在构建期暴露」、L20「这些变量没有立刻删，而是**改成返回自定义属性的引用**」、L26「令牌层从"色值"变"角色引用"时，凡是把颜色当值去做运算、拼接、函数参数的代码都会断」。
- **USWDS** `c-20ec88e960`（human-reviewed；锚点 `a1←L29`、`a2←L30`、`a3←L31`）：`tokens.foundation` ← L20「令牌（design tokens）与组件、模式并列为三大块，令牌是一等公民：颜色、间距、字体先钉成标准，再谈组件长什么样」、L30「令牌与组件同时是交付物：令牌不稳，组件就是一次性的」、L31「升级路径写成"改哪几行"，而不是"重写一遍"」；`design.entry_modularity` ← L18「3.0 用现代 Sass 模块语法重写样式表，按组件拆包，项目只引入真正用到的组件」、L29「样式入口按组件拆分，项目只引入用到的部分；构建门检查"没有 @import 残留"」、L24「整包引入（@import）的写法在模块语法下不再成立」。
- **万站暗模式** `c-90f6c765f0`（human-reviewed；锚点 `a1←L29`、`a2←L30`、`a3←L31`）：`review.scale_audit` ← L18「用自动抓取筛出候选、再让专家复核确认」、L24「这类问题单看一个页面很难判定，必须**规模化看**才显出模式；单点检查会漏」、L30「审计要落成"站点:元素:类型"的可定位条目，而不是一段形容词」；`ui.honesty` ← L29「重制前先做一次界面审计，把"把我们推向某个选择"的写法列成清单，逐条决定删/留」、L31「诚实本身就是差异化：用户已经能识别套路」、L18「把界面里那些把用户推向特定选择的写法（默认勾选、隐藏取消入口、误导性文案）当成可审计的对象」。
- **Design2Code** `c-d8e189b08d`（human-reviewed；锚点 `a1←L29`、`a2←L30`、`a3←L31`）：`review.dual_track_eval` ← L18「评价不是"看起来像"，而是自动指标（视觉相似度、文本相似度、布局）加人工评审两条线」、L30「重制验收用两条线：自动指标先筛，人工评审负责排序与判断」、L25「单看整体相似度会掩盖"少了一个区块"这种硬伤；分解到元素与布局才看得出来」；`ui.layout_before_code` ← L24「模型最常犯的错是**漏掉输入页里的视觉元素**，其次是**布局生成错误**——两者都不是配色或文案问题，而是结构没被显式化」、L31「把布局结构抽成显式描述（区块、层级、间距），再生成代码——直接截图→代码会漏元素」。

### 2.4 6 个决定的 options / alternatives（只从原文能逐字撑住的地方补）

| 决定（旧 `case.md` `decisions[N]`） | `question_key` | `options`（推断；含旧 `choice` 逐字） | 未选项 → `alternatives`（`when_better` 全为“未记录”） | 依据（`at` 行） |
|---|---|---|---|---|
| 考古学家 d1：先重构还是先建立可运行基线？ | `migration.baseline` | `先重构` / `先时间胶囊，建立可验证基线` | `先重构` → `rejected_because`：未记录（why 只说明先建基线理由） | L16 问/选/why |
| 考古学家 d2：最新 Gradle 8.5 还是最老版本？ | `migration.toolchain` | `最新 Gradle 8.5` / `Gradle 7.6 + Java 8` | `最新 Gradle 8.5` → `Gradle 8 需要 Java 17，而 Java 17 编不了 1.5 源码`（why 逐字） | L16 问/选/why |
| GitHub d1：大爆炸重写还是原地逐组件替换？ | `migration.strategy` | `大爆炸重写` / `原地逐组件（thin shim + 原子替换）` | `大爆炸重写` → 未记录（why 只说明选原地逐组件的理由） | L16 问/选/why、L34 |
| GitHub d2：按组件切还是按行为切片？ | `migration.unit` | `按组件切` / `取行为波次（纯逻辑→状态归属→编排→删兜底→简化）` | `按组件切` → `耦合大的组件无法一次原子替换`（why 逐字） | L16 问/选/why |
| VB6 d1：单次生成还是迭代生成？ | `migration.generation` | `单次生成` / `迭代生成` | `迭代生成` → 未记录（why 只说明论文只验证单次生成、迭代收益未测，不是否定迭代） | L16 问/选/why、L20 |
| Maria d1：以 agent 还是以模型为部署与治理单元？ | `platform.deployment_unit` | `agent` / `模型` | `模型` → 未记录（why 只说明以 agent 为单位的原因） | L15 问/选/why、L19 |

- 能补：`options` 6/6（选中项用旧 `choice` 逐字，`question` 里点名过它；另一项取 `question` 点名的另一选项；`alternatives` 的 `option` 取另一项，与 `options` 一一对应）；`rejected_because` 2/6 可逐字取自 `why`（考古 d2、GitHub d2），4/6 只能写“未记录（why 只说明所选理由…）”并附 why 证据。
- 只能“未记录”：`when_better` 6/6（原文没有任何“另一选项何时更合适”）；`outcome`/`review`/`decided_at` 6/6（旧文件无时间/回看；不拿 `generated.at` 冒充）；`influences` 6/6（作者未写；见 §2.1）；决定级 `anchors` 0/6（旧文件无；案例级锚点见 §2.3）。`## 相关`（Maria→VB6/工作流分类、VB6→Maria/代码合成分析）是导航，不是影响。

## 3. 理论节点与 digest

- **文件集与计数（实测）**：`agent-engineering` 881 文件/881 节点/881 概念；`agent-workflow` 2195 文件/2195 节点/2200 概念（4 Case + 1 Blueprint 被排除）；`ui-design` 75 文件/75 节点/85 概念（8 Case + 2 Blueprint 被排除）；合计 3151 理论节点、12 案例、3 蓝图、3166 概念。`Case`/`Blueprint` 实测全部位于 `cases/`/`blueprints/`（0 错放）。
- **digest**：按 P1 §1.2 算法（UTF-8 字节序、`rel\0sha256hex\n`、整体 sha256、只收普通文件、排除隐藏）。实测：`agent-engineering` `sha256:1331bf60010169aa70ead5e692f0fedeff1dd973487dfe4617202a05a7f9024a`；`agent-workflow` `sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e`；`ui-design` `sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b`——与 P1 一致。`index.md`/`log.md`/`cases/`/`blueprints/`/`assets/`/隐藏项都不进 digest：重建索引、新增旧案例/蓝图、`<lib>/cases/` 新增案例都不改包摘要；改任一理论概念才改。
- **缓存**：全 3 包 digest 实测 16+25+1=42 ms；`loadBundle` 24+38+3=65 ms。**不建持久缓存**：`case check`/`cobweb_check` 每次重算一遍即可；`cobweb_find` 单次调用内算一次 digest 并复用。若将来某包 >1 s，再加 `$STATE/cache/theory-digests.json`：键=包绝对路径+`{rel,size,mtimeMs}` 列表，签名不符即重算；digest 永远是真相源，缓存可删可重建，不写进库/项目。
- **版本失效**：`influences` 的 `theory:` node 内嵌 digest；`basis.theory[].digest` 是写时 pin；`W_THEORY_VERSION_STALE` = 当前包 digest ≠ 引用的 pin；旧决定保留旧 pin、不自动改。`cobweb_show` 打开 `theory:<pack>@<old>/<rel>`：包在且 `rel` 在 → 显示**当前**正文 + 一行“依据包版本已变（引用 pin `<old前12>`；当前 `<new前12>`）”，不说“该概念内容变了”（P1 §1.2）；`rel` 不在 → 按 `W_INFLUENCE_TARGET`/未解析处理只给 rel+title；包不在 → “包未安装（仅 pin）”，不报错崩。`index.md` 被排除，故重建索引不触发陈旧；`Case`/`Blueprint` 误放理论目录会计入 digest 但报 `W_CASE_MISPLACED`（见 §1.2）。
- **公开 URL 缺失展示**：`basis.public.project`/`public.library` 为 `null` → 显示“未公开/仅本地”；`basis.theory[].url` 为 `null` → 理论包卡“未公开（仅本地，digest 前 12 位）”；案例 `url: null` 同理；`url` 有值仅接受 `http(s)://`。不因缺 URL 报错；概念 `sources` 里的论文/仓库链接是内容出处，不等同于包公开地址，不互相顶替、不编造。`git: null` 同理只作元数据。
- **理论读取**：`collectTheoryDocs(lib)`：逐包 `loadBundle`，按 `digestFileSet`+类型过滤；文档字段 `{slug, rel, key: pack/rel, title, desc, tags, type, prior}`；卡片带 `ref: theory:<pack>@<digest>/<rel>`、`read: <pack>/<rel>`、`prior`（`prior: likely` 等属性原样带出，标注“论文先验/模型先验”，不冒充本项目实测）。不读案例/蓝图正文进理论检索；案例检索读 `case.md` + sidecar 标注（§1.3）。

## 4. 命令与蓝图退出

### 4.1 `/cobweb case`（加在 `index.js:1079` 的 `commands` 对象；更新 `index.js:1756` 的 hint）

统一解析：`/cobweb case <op> ...`，`op ∈ list|check|freeze|add`；`--json` 输出单行 JSON（命令文本仍是人读摘要）。**list/check 只读**：不调 `ensureLibrary`/`listPacks`、不建目录、不写 registry/activity/annotations/basis、不改 `verified`；`freeze`/`add` 只做各自那一次写。

| 子命令 | 输入 | 行为与输出 | 拒绝/只读 |
|---|---|---|---|
| `list [--json]` | 当前库（`getLib`）+ 用户级 registry | 三源合并：`cases[]` 含 `case_id/source(legacy\|in-lib\|external)/pack/legacy_ref/title/family/tier`、新式含 `snapshot.{verifiability,fingerprint}`、`decisions` 数、`annotated:{question_keys,anchors,decisions}`；`annotations:{present,cases,question_keys,anchors,decisions}`；库不存在 → 空集合+note，不建目录 | 不写任何文件；registry root 缺失 → `W_CASE_UNRESOLVED` |
| `check [<id>\|<legacy_ref>] [--json]` | 单个对象或全部（旧 12 + 库内新式 + 外部） | 对每个对象跑：`validateCase`（旧）/`validateCaseFile`（新，含盘上检查）/`lintDir(caseDir,{profile:'local'})`（新式；逐案例目录）/`tierOf`/指纹或 `casefile` 漂移/`W_CASE_VERIFY_STALE`/`W_CASE_MISPLACED`/`W_INDEX_TRUST_STALE`（`checkIndexTrust` 扫旧包索引）/`validateAnnotations`；输出 `{ok, as_of, checked, issues, cases:[{case_id,tier,issues,drift,annotated}], annotations, data_readiness}`，`ok = 无 FAIL`；`WARN` 不改 `ok`；指定 id 不存在 → `E_CASE_NOT_FOUND` | 不写；`W_INDEX_TRUST_STALE` 只报 5 处，修复走既有索引重建（`rebuildIndex`，库维护动作），不在 check 里自动改 |
| `freeze <project\|dir> [--case <草稿.md>] [--id c-xxxxxxxxxx] [--linked] [--source-url <url>] [--include <rel>]…` | 源根（含 `cobweb/basis.json` → `kind: project`，否则 `folder`）+ 草稿（默认 `<source>/case.md`） | 校验草稿（type/Case、anchors 以 source 为基准、锚点目标在源内且为普通文件）；`--id` 须匹配 `c-[0-9a-f]{10}` 且不撞旧 ID/库内/registry；`<lib>/cases/<id>/` 不存在；在 `<lib>/cases/.tmp-<id>/` 组装后 rename（`withBundleLock(<lib>/cases)`，`src/lock.js:131`）；复制集见 §1.5；改写 `anchors[].at`/`from`、本地 `sources`；写 `snapshot`（`source` 只写 `project:<pid>`/`local:<label>`/URL，不写本机绝对路径；`frozen_at` 当前时间；`fingerprint`=`snapshotFingerprint` 按 §1.5 文件集）；`case_id`、`generated:{by: producerOf(), at}`、`status: draft`；**丢弃**草稿 `verified`；写 `index.md`；`--linked` 时不复制、`verifiability: linked`、锚点只能是 URL（本地锚点 → `E_CASE_SOURCE`）、可写 `assets/links.md`；返回 `{ok,case_id,target,snapshot,copied,renamed,anchors,sources,warnings}` | 目标已存在/ID 冲突 → `E_CASE_EXISTS`（无 `--force`）；源/锚点/`--include` 越界或绝对路径 → `E_CASE_SOURCE`；`copied` 且复制集为空 → `E_SNAPSHOT_EMPTY`；`local` 源且无快照来源 → `E_CASE_INCOMPLETE` |
| `add <dir> [--case <file>]` | 外部案例目录（含 `case.md` 或指定文件） | 要求新式（`snapshot`+`case_id`），`validateCaseFile` 通过；`case_id` 不撞旧 ID/库内/已注册其他 root；写 `$STATE/cases.json`（`withBundleLock(stateDir)`，原子写，保留其他行）；不复制任何文件、不改外部目录；返回 `{ok,case_id,root,registered:true\|false}` | 不是新式 → `E_CASE_NOT_NEW`；同 id 不同 root → `E_CASE_EXISTS`；同 id 同 root → 幂等成功 `registered:false`；registry 损坏 → `E_CASE_REGISTRY`（不覆盖旧文件） |

- P2 新增命令错误码：`E_CASE_EXISTS`、`E_CASE_NOT_FOUND`、`E_CASE_SOURCE`、`E_CASE_NOT_NEW`、`E_CASE_REGISTRY`、`W_CASE_UNRESOLVED`；检查类问题沿用 P1 码（`E_SNAPSHOT_SHAPE`/`E_SNAPSHOT_EMPTY`/`E_CASE_ID`/`E_CASE_DECISION_ID`/`E_DECISION_*`/`E_ANNOTATION_*`/`W_FROZEN_DRIFT`/`W_CASE_VERIFY_STALE`/`W_INDEX_TRUST_STALE`/`W_CASE_MISPLACED`）。命令有 FAIL 时返回 `{kind:'error'}` 且不落盘；WARN 仍 `success`。
- `freeze` 的 `source` 默认 `{kind: local, resource: 'project:<pid>' | 'local:<label>', verifiability: none}`；草稿已有合法 `source` 且非 local 时保留（如首轮保留 `internal`+`attestation`）；`snapshot.kind` = `project|folder`（`--linked` 且 `--source-url` 时可 `link`）。`${STATE}` 按 P1 §2.4（`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`）。
- 只读/拒绝覆盖保证：`list`/`check` 前后库与旧案例字节不变（测试断言 mtime/哈希）；`freeze` 不覆盖已有 `case_id`，失败清理 `.tmp-*`；`add` 不写外部目录；四个命令都不改 `annotations.json`（sidecar 由维护者手写/审阅，`check` 只校验）。
- 回滚：删新命令分支与 `case` 映射即可；数据侧只需删 `<lib>/cases/<id>/`、registry 行、`annotations.json`；旧 12 与 3 蓝图未动。

### 4.2 蓝图退出主路径

- `/blueprint`（`index.js:1774-1842`）：`tools` 映射只留 `{ lint: 'lint.mjs' }`；`build|fill|case` → `{kind:'error', text:'未知子命令：…（可用：lint）；案例改用 /cobweb case check|freeze|list|add'}`；删掉只为 build/fill 服务的 `packForFamily`/`needsPack` 分支（`index.js:1797-1835`）。
- `/blueprint lint` 留一版只读：`tools/blueprint/lint.mjs` 不改校验规则，继续只管 `packs/*/cases`+`packs/*/blueprints`；实测真库 `0 FAIL · 1 WARN（W_SINGLE_CASE_INVARIANT ui-design/blueprints/panel-remake.md 槽 verify）· 12 案例 · 3 蓝图`，退出码 0；**不扫** `<lib>/cases/`（新式案例归 `/cobweb case check`；对 `<lib>/cases` 调用 `packsUnder` 会把案例目录误当包）。
- 3 份蓝图（`ui-design/blueprints/{panel-remake,ui-remake}.md`、`agent-workflow/blueprints/legacy-modernization.md`）只读保留、不改文件（`validateBlueprint` 实测 0 FAIL/1 WARN）；`scanBlueprints`（`src/blueprints.js:62`）只读保留，供库档案展示；蓝图**不进** theory/case 节点、不进 `cobweb_find` 命中、不进图与 `basis`；`type: Blueprint` 出现在 `blueprints/` 外才 `W_CASE_MISPLACED`。
- 工具与脚本：`scribe_case`/`scribe_build`/`scribe_fill`/`scribe_list`/`scribe_lint` 按 P4 退役（`index.js:1688-1697`、`src/tools/policy.js` 同步）；`tools/blueprint/{build,fill,case,confirm,verify,plan,project,check,watch,export,office,migrate-status}.mjs` 不删、不再有命令/工具入口（`/cobweb verify` 的人确认是 `index.js` 内联，不依赖 `confirm.mjs`）；`fill-merge.test.js`/`plan.test.js`/`confirm.test.js`/`verify-sign.test.js`/`project-pipeline.test.js` 可原样保留一版，若 P4 决定删脚本则同步删这些测试。`/blueprint lint` 与 `scanBlueprints` 不算入口退场项。
- 测试命令迁移：`test/glue.test.js:68-90,252-300` 的“注册两个命令”保留（`scribe`/`blueprint`）；“未知子命令/lint 能跑”保留；`build --family legacy` 用例改为 `/cobweb case list|check` 用例（或删除并迁到 `test/cases.test.js`）；工具集断言（`glue.test.js:46-65`、`scribe-tools.test.js:88-99`）与退役/别名归 P4。

## 5. 数据就绪度实测（只读，2026-12-19；`declared` 与 `annotated` 分栏）

| 字段 | `declared`（旧文件现状） | `annotated`（sidecar 落盘后；不计入 declared） |
|---|---|---|
| 案例 | 12（旧 12；新式 0；外部 0） | 12/12 有 `question_keys`；12/12 有 `anchors` |
| 决定 | 6（4/12 案例：agent-workflow 4 案例 6 条；ui-design 8 个 0 条） | 6/6 有 `question_key`；options 6/6；alternatives 6/6 |
| question/choice/why | 6/6 | 6/6 |
| options / alternatives | 0/6 / 0/6 | 6/6 / 6/6（各 1 条；`rejected_because` 2/6 有据、4/6 未记录；`when_better` 0/6） |
| influences / decisive | 0/6 / 0/6 | 0/6（推断也 0；无 node 可指） |
| outcome / review / decided_at | 0/6 / 0/6 / 0/6 | 0/6（sidecar 不承载，保持未记录） |
| anchors | 0/12 案例（0 个） | 40 个（12/12 案例；含 fixture 的 Carbon a1/a2、GitHub a1/a2） |
| question_keys | 0/12 | 35 条 / 34 个不同 key；`panel.current_state` 被 Carbon+首轮共用 |
| snapshot / structured_decision | 0/12 / 0/12 | 0/12（待 freeze 试点） |
| 理论 | 3 包 / 3151 节点；digest 3/3；带公开 URL 0/3 | —（不适用） |
| 信任 | human 10（GitHub、考古学家、ui-design 8）；unverified 2（VB6、Maria）；machine 0 | 不变（sidecar 不改 tierOf） |
| 索引信任 | 实测 **5 处陈旧/3 文件**：`agent-workflow/cases/index.md` L5/L6（考古学家、GitHub）、`agent-workflow/blueprints/index.md` L3（legacy-modernization）、`agent-workflow/index.md` L9/L10（案例汇总、蓝图汇总） | — |

实测与 P1 一致性：12 个旧案例 `validateCase` 0 issues；3 蓝图 `validateBlueprint` 0 FAIL/1 WARN；`/blueprint lint` 真库 `0 FAIL · 1 WARN · 12 案例 · 3 蓝图`；fixture `case.md` 现行 `validateCase` 报 5 条（`local` 非法、缺 envelope/parts/failures/checks）→ 新式分支后应为 0；fixture 逐案例 `lintDir` local/deliver 0/0；12 旧 ID、Carbon `file_sha256`、3 包 digest、理论节点数、信任层全部与 P1 一致。唯二差异：`W_INDEX_TRUST_STALE` 5 处（P1 说 2 条，漏蓝图）；sidecar `influences` 字段 P1 未列（§0.1）。另：`<lib>/cases` 根 `lintDir` 1 FAIL；`quoteInSource` 短引文限制；首轮原样拷贝 deliver 7 FAIL（§1.5）。

**试点应补 / 保持未记录**：

1. 落 `<lib>/cases/annotations.json`：按 §2.3/§2.4 写 35 条 `question_keys`、40 个锚点、6 个决定的 `question_key/options/alternatives`；全部 `inferred:true`、`by`、`annotated_at`、逐字 `evidence`。这是唯一“补”的动作；旧 12 文件不改（哈希不变），不写 `case.md` 新字段。
2. 冻结 1 个新式案例做试点：把首轮旧案例改写为草稿（`sources` 改成 `assets/src/audit/{dash-light,sample-light}.json`，`source` 保留 `internal`+`attestation`，删 `verified`，正文“上次”→“上一次”、“仍然”→“仍”，`sources` 的 run 文件改在正文以 `case:c-bafa2871e6` 指向旧案例；正文脚注 `[^s1]`–`[^s4]` 含 `/home` 路径，也须改成 `assets/src/audit/...`/`case:c-bafa2871e6` 或删除，否则 deliver 仍 `E_LEAK_HOME`），复制两个审计 JSON 到 `assets/src/audit/`，`freeze --case 草稿`；`status: draft`；旧案例不动。naive 原样拷贝会 local 4 WARN/deliver 7 FAIL（§1.5），所以“草稿先洗”是试点的一部分。
3. **保持“未记录”**：outcome/review/decided_at/influences（案例与决定）/`when_better`/4 条 `rejected_because`/决定级 anchors；不拿 generated 时间或正文推断冒充；不把 `annotated` 合并进 `declared`；不因就绪度低阻止使用。

## 6. 实现影响与测试

| 模块/入口 | 改动 | 阶段 |
|---|---|---|
| `src/blueprint/schema.js` | `CASE_KINDS`(7)/`LEGACY_CASE_KINDS`(6)；`validateCase` 新式分叉+`{strict,caseDir}`；旧分支零行为变化；复用旧块校验；`E_CASE_ID`/`E_SNAPSHOT_SHAPE`/`E_CASE_DECISION_ID`/`E_DECISION_REQUIRED`/`E_CHOICE_NOT_IN_OPTIONS`；`validateBlueprint`/`validateFamily`/`validateFillReport` 不动 | P2 |
| `src/cobweb/ids.js`、`src/cobweb/anchors.js` | 最小版：`legacyCaseId`/`packDigest`/`snapshotFingerprint`/`caseFileSha256`；`validateAnchors`/`resolveAnchorRef`（sidecar 与 case 共用） | P2 先落，P4 扩展 |
| `src/cobweb/cases.js`（新） | §1.3 全部函数；`discoverCases`/`loadCase`/`validateCaseFile`/`caseCheck`/`freezeCase`/`addCase`/`readAnnotations`/`validateAnnotations`/`checkIndexTrust`/`collectCaseDocs`；只读/写分离 | P2 |
| `src/search.js` | 加 `isTheoryRel`/`collectTheoryDocs`；`collectDocs` 不动（旧 ask/评测） | P2 |
| `src/cobweb/search.js` | `findConcepts` scope `case\|theory\|all`、旧别名、`library` 拆桶、过滤 `family/question_key/kind`、案例命中到 `#dN`/`#aN`、蓝图排除 | P4（P2 给数据函数） |
| `index.js` | `commands.case`（list/check/freeze/add）+ hint；`/blueprint` 仅 `lint`；`/cobweb lib show`/`/okf/lib?op=show` 可切 `discoverCases`（P5 前保留一版） | P2（命令）/P5（面板） |
| `src/tools/{read-tools,write-tools,policy}.js` | `scribe_list/show/lint/case/build/fill` 退役；`scribe_ask/show` 别名一版；`cobweb_find` 新 shape；`cobweb_show` 用 `loadCase` | P4 |
| `test/blueprint.test.js` | 新增新式用例（fixture 0 FAIL；缺 case_id/snapshot/决策字段/`dN`；strict/lenient question_key；choice∉options；旧式 local 拒绝；旧式带 case_id 拒绝）；旧式回归不变 | P2 |
| `test/cases.test.js`（新） | 临时库合成夹具（旧包 2 案例、`<lib>/cases/<id>/`+fixture、annotations、registry 外部）：`discoverCases` 三源/冲突/坏 registry；`validateAnnotations` 正反例（quote 缺失/省略号/<6 字符/行段外/越界/0 决定加决定/锚点重号）；`caseCheck`（`W_CASE_VERIFY_STALE`、`W_INDEX_TRUST_STALE`、`W_FROZEN_DRIFT` 篡改、`W_CASE_MISPLACED`）；`freeze`（`.md`→`.md.txt`、`from`、sources 改写、指纹、index、拒绝覆盖、非法源/符号链接/绝对路径）；`add`（外部、冲突、幂等、坏 registry）；list/check 只读断言（无新文件、mtime/哈希不变） | P2 |
| `test/lint.test.js` | 加案例目录：逐案例 local/deliver 0；assets 带 frontmatter `.md`→`E_INDEX_MISSING`、`assets/src/index.md`→`E_INDEX_SHAPE`（护住改名规则）；`lintDir(<lib>/cases)` 的 `E_INDEX_FRONTMATTER` 作为反例 | P2 |
| `test/glue.test.js` | `/blueprint` 仅 lint、未知子命令可用列表、原 build 用例迁 `/cobweb case`；工具集断言归 P4 | P2/P4 |
| `test/cobweb-tools.test.js` | `cobweb_find` 新 scope、`case`/`theory` 分桶、旧 `library`/`both` 别名、蓝图排除、案例按 `question_key` 命中；现断言（`library` 桶含 case/blueprint）需改写 | P4 |
| 保留/归 P4 | `test/fill-merge/plan/confirm/verify-sign/project-pipeline` 保留一版（脚本不删时）；`test/family-collision` 保留（`lint.mjs`/`scanBlueprints` 常驻）；`test/cobweb-tools`、`test/write-tools`、`test/client-wiring`（P5）随退役/面板迁移 | P4/P5 |

先后：P2 可先做 schema 分叉、`ids/anchors/cases`、annotations 校验、theory 过滤、`case` 命令、lint 测试（不依赖 P3/P4/P5）；freeze 的锁用现有 `withBundleLock`；`basis` 对账（`W_CASE_FILE_DRIFT`、basis 自动并入）等 P3；工具面/别名/`cobweb_find` 等 P4；面板案例/理论页、`/okf/net/case|theory`、旧 iframe 等 P5。P2 的 `check` 只报结构/证据与就绪度，不折成效果证明、不产出验收/报告/签字。

## 7. 库依据（性质：论文先验 / 他项目案例 / 本项目实测）

- `agent-workflow/procedures/Hook按案例而非路径推理.md`（**论文先验**，arXiv 2606.27188）：用案例而非执行路径推理 → 支持“案例按问题/切片取用、按 `question_key` 找先例”；不决定 key 语法或 sidecar 结构。
- `agent-workflow/procedures/失败模式知识.md`（**论文先验**，2603.05941）：失败可分类、可解释 → 支持保留 `failures`/失分点锚点；不证明 sidecar 标注有效。
- `agent-workflow/procedures/跨域复用经验.md`（**论文先验**，2605.06957）：跨域复用程序性模式 → 支持“同问题并排、同族相邻”的查找方向；不决定展示规则。
- `agent-workflow/procedures/推理阶段经验检索.md`（**论文先验**，2505.23187）：推理时按相似+奖励选经验 → 支持按 `question_key`/锚点切片的检索方向；不证明词面检索够用（词面边界见 `src/search.js` 注释）。
- `agent-engineering/facts/分块提升检索精度.md`（**论文先验**，`prior: likely`，LightRAG 2410.05779）：分块提升检索精度 → 支持案例 `#dN`/`#aN` 切片、理论按概念节点而非整包召回；仅方向旁证，不决定切分粒度。
- `agent-engineering/procedures/检索做分层定位.md`（**论文先验**，`prior: likely`，Agentless 2407.01489）：分层定位 → 支持先 `family`/`question_key` 过滤再取正文切片；不决定过滤参数。
- `ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`、`案例-侧栏仪表盘首轮审计全绿.md`、`案例-启发式评估覆盖不足.md`、`案例-GOVUK-功能色令牌迁移.md`（**他项目/本项目实测案例，human-reviewed**）：既是入库对象（§2.3 证据来源），也是面板/评审设计输入（当前态同一布尔、审计全绿≠可用、单人 20–51%、令牌按角色）；不是本设计（sidecar/loader/命令）的验证。
- `ui-design/blueprints/panel-remake.md`（**本项目蓝图，human-reviewed**）：只读保留、作为输入，不作验收；其 `W_SINGLE_CASE_INVARIANT` 说明旧蓝图本身也只是“单案例支撑”，进一步支持不让蓝图进图/不做“更优”结论。
- **库内无关**：`question_key` 语法与首批映射、sidecar 结构/证据规则、案例 ID/digest/指纹算法、`freeze/add/list/check` 语义、`assets .md` 改名、节点排除判定、缓存与版本失效、命令迁移——均来自用户约束（无 git/公开链接、旧案例只读、工具少、不设计验收）、P1 与代码实测，不是库内结论。

## 8. 未决（最多 3 个，给默认）

1. **sidecar 的共享与漂移**：无 git；默认 `annotations.json` 随库目录整体拷贝/备份，不合并、不自动同步；旧案例改名/移动 → ID 变 → sidecar 需重挂（`E_ANNOTATION_TARGET` 会报），不做自动迁移。风险：两个副本各自编辑 sidecar 会分叉；不设冲突检测，`check` 只照当前库文件报。
2. **新式正文链接与 `linked` 快照**：默认正文不改写、`case check` 不校验正文链接；`--linked` 只允许 URL 锚点、`assets/links.md` 存来源/哈希；若试点出现正文链接断或 linked 案例无法定位，v2 再加 `W_CASE_BODY_LINK` + 冻结时改写正文相对链接（会扩大冻结写面）。
3. **蓝图脚本去留**：默认不删脚本（`build/fill/case/confirm/verify/plan/project/check/watch/export/office/migrate-status` 留文件、无命令/工具入口，对应测试保留）；`/blueprint lint`、`scanBlueprints`、`lint.mjs` 永久保留。若 P4 决定删脚本，则同步删 `fill-merge/plan/confirm/verify-sign/project-pipeline` 测试；不改 3 份蓝图与旧 12 案例。
