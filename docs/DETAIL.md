# dsh-cobweb（0.4.0）

> **曾用名 `dsh-scribe`**：2026-12-19 全量更名 `dsh-cobweb`；更名前被放弃的旧原型已移至 `dsh-cobweb-old-20261219`（未删）；`/scribe`、`scribe_ask`/`scribe_show` 保留一版别名；`x-scribe` 头与 `scribe:library` 提示段 id 暂留。更名范围与回退见 CHANGELOG；工作区另有内部记录 `docs/plans/07-rename-status.md`（不随发布仓库分发）。

以**项目**为记忆对象的 DeepSeek Harness 插件：项目根下的 `cobweb/`（默认目录名）是项目的 OKF 知识网；另有一个本地 OKF 知识库，文档/论文/案例带逐字引文与出处入库；理论、案例、项目三类对象由同一个词面检索与原生面板连成一张**派生**的网。

0.2.x 把对话蒸馏与验收链从对外表面移除、加入项目知识网（3 个 `cobweb_*` 工具）；0.3.0 在这之上加**网络层**：案例只读 OKF 包 + `annotations` 侧车、项目 `basis`/Decision 结构化字段/锚点/影响、用户级 overlay/activity、4 个模型工具（+2 个一版别名）与 `/okf/net` 原生五页面板。0.3.1 是包名/文档修正；**0.4.0（2026-12-26）** 收录 2026-12-23 的加固/去用户化减法，以及 2026-12-26 的**通用记忆首期**（`src/memory/`、6 个 `memory_*`、`/memory`、设置 → 记忆面板）、**两页 UI（蛛网/设置）与只读 `/okf/entry` 条目页**、bundled `memory` skill 与 P0 清理（删除未接线旧页；成品面板移除内部完成度/账本/首期提示）。去用户化定稿：项目记忆只记 agent 自己的判断与产物（用户消息只作任务上下文，不是项目来源），Decision 由 agent 自己拥有、可修订/删除/改类型，短暂尝试过的 Decision 不可变与项目复盘流程已撤销。详见 `CHANGELOG.md` 的 `[0.4.0]`。改造原因与决策记录见 `docs/DESIGN.md`；设计提案见 `docs/NETWORK.md`（v0.2 提案，已部分落地）；六部分细化与数据契约见 `docs/plans/00`–`06`。

## 0. 读法与当前状态

- **版本**：`package.json` 为 `0.4.1`（2026-12-27 发布到 npm、GitHub 与个人索引；详见 CHANGELOG 0.4.1 发布核对与 `cobweb/decisions/2026-12-27-release-0-4-1.md`）；0.4.0 为上一版，0.3.1 是包名/文档修正，0.3.0 曾以 scoped `@lime634/dsh-cobweb@0.3.0` 发布（现已 deprecated）。**已发布**：npm `dsh-cobweb@0.4.1`（2026-12-27 17:58:33 +08 发布，latest；0.4.0/0.3.1 为历史版本）、GitHub tag/Release `v0.4.1`（tag 对象 `d6f3593` → 提交 `5328156`；Release 附件 `dsh-cobweb-0.4.1.tgz`）、个人 DSH 索引（0.4.1 为 npm 源、`publishTimestamp 1798365513`，0.4.0/0.3.1 保留）；DSH.SO 已提交 0.3.1 裸名条目（待审核，后续更新以维护者审核/自动同步为准）。旧名 `@lime634/dsh-scribe`（0.2.1 / 0.0.0-stage）已 deprecated。生成署名取包版本（`dsh-cobweb/0.4.1`）；两个 bundled skill（`cobweb`、`memory`）的 frontmatter `metadata.version` 均为 `"0.4.1"`；代码回退值均为 `0.4.1`。
- **发布渠道**：npm（`dsh-cobweb@0.4.1` 为 latest；`0.4.0`、`0.3.1` 为历史版本；`@lime634/dsh-cobweb@0.3.0` 与 `@lime634/dsh-scribe` 已 deprecated；0.4.1 tarball 956402 字节、sha256 `4a5065ce8aaadb57964e3ea98dd717327ea9c0238bf8e4acb8e74578e7817d4c`，与 GitHub 附件、registry 下载逐字节一致）；GitHub Release `v0.4.1`（附件 `dsh-cobweb-0.4.1.tgz`；`v0.4.0`/`v0.3.1`/`v0.3.0` 保留为历史）；个人 DSH 插件索引 `https://lime634.github.io/dsh-cobweb/market/index.json`（`0.4.1`、`0.4.0`、`0.3.1` 为 npm 源；`main` 提交 `621ced6` 写入 `0.4.1`、`publishTimestamp 1798365513`，Pages index 于 2026-12-27 18:04:11 +08 起核对；发布核对见 CHANGELOG 0.4.1）；DSH.SO 已提交裸名 `dsh-cobweb@0.3.1` 条目（待审核合并；0.4.x 更新未单独提交，以维护者审核/自动同步为准；0.3.0 的 scoped 提交不作主条目；CDN 索引暂未收录，旧条目 `@lime634/dsh-scribe` 仍在）。
- **事实来源**：本文件描述**当前实现**；与代码冲突时以 `index.js`、`client.js`、`src/`、`skills/cobweb.md`、`test/` 为准。`docs/plans/` 是设计/契约细化与实测记录；`docs/NETWORK.md` 是提案（保留历史）；`dsh-cobweb/docs/` 是更早的历史设计记录。
- **示例知识网**：`plugin/cobweb/` 是 `dsh-cobweb` 自己的项目知识网与格式示例。**I4b 迁移已完成**（2026-12-19 22:30 只读核对）：迁移前 25 概念 / 4 决策、无 `basis.json`；迁移后 27 概念 / 5 决策；`basis.json` 已生成（theory 1 / cases 0 / `public` 全 null）。**2026-12-20** 增至 30 概念 / 6 决策；**2026-12-23 去用户化后**为 29 概念 / 6 决策 / 6 约束；**2026-12-26** 随记忆首期、记忆面板、两页 UI、CTL-09、P0 清理与 0.4.0 发布决定扩充到 **47 概念 / 19 决策**（含 7 条 2026-12-26 决定与 1 条发布决定），`checkWeb(scope: project)` `ok:true`、0 issues / 0 warnings。旧“3 个工具”的 `cobweb-recall-and-tools.md` 保留作历史；项目 ID 不写进文档。
- **测试**：**2026-12-26 0.4.0 工作区**全量实跑 `npm test` 为 **92 个测试文件、808 / 808 通过、0 fail、0 skip**（见 §11）；含锁/YAML/Decision 可修订与删除/案例入库续跑/检索与记忆/面板可访问性回归，以及 10 个 `memory-*.test.js`、`entry-page.test.js` 与两页/P0 面板断言。发布仓库缺 `examples/`、`research/` 夹具时 3 条夹具用例跳过（见 CHANGELOG 的发布验证）。测试全绿只证明行为断言，不是内容正确或效果证明。
- **验证现状**：基线组与网络组 T01–T12 答题已跑并归档（`docs/plans/eval/runs/baseline-20261219/`、`network-20261219/`），独立盲评见 `runs/judge-20261219/`（映射：A=基线、B=网络；判读时匿名）。结论：H1-理论 0/4 未观察到；H1-项目约束差异化 0/4；H2 2/4 边缘触线（同问题键+新案例、信任层）；H3 成本**事后从持久化会话日志提取**：网络组 92 次模型调用/164 次工具调用/21.19M totalTokens/10m15s，基线组 67/114/11.96M/7m24s；本次网络组更贵，不支持省成本（单次非受控，见 `cost-20261219.md`），引用 0 缺失、反向改/编造 0；H4 **未判定**——2026-12-19 做了 lead 脚本化 + 2 名独立 AI 评审的 live 面板走查（`docs/plans/eval/runs/walkthrough-20261219/`），但**真人 2–3 名独立 W1–W8 未做**。`cobweb_check`/测试全绿**不是**内容正确或效果证明。

## 1. 项目知识网（cobweb/）

### 1.1 位置与项目根

- 目录：`<项目根>/<cobwebDir>/`，`cobwebDir` 默认 `cobweb`，必须是项目内相对目录（配置校验拒绝绝对路径、`..`、空段）。
- 项目根定位（`src/cobweb/root.js`）：最近的、含 `<cobwebDir>/index.md` 的祖先目录；没有知识网时，依次退到最近的 `.git`、最近的 `package.json`、最后是给定目录。知识库（`packs/`）不参与定位。
- 工具取会话头里的 `cwd`，可用参数 `root` 覆盖；`root` 必须是存在的目录（否则 `E_ROOT`）。`cobweb/` 的 ref 以 `cobweb/` 开头时，需要 `root`（或会话 cwd 能定位到项目）。

### 1.2 文件形状

```text
<项目根>/cobweb/
├── index.md          根索引（frontmatter + 根概念 + 顶层目录计数）
├── log.md            变更日志（## YYYY-MM-DD 最新在上；无 frontmatter）
├── basis.json        项目身份与依据 pin（非概念、不手改；见 §1.6）
├── overview.md / architecture.md …
├── elements/ interfaces/ procedures/ constraints/ decisions/ …  随项目实际
├── assets/           非概念资产（图片、原件等；其中的 .md 不按概念扫描）
└── 概念目录/index.md  每个有概念的顶层目录一份目录索引
```

- 一条概念 = 一个带 YAML frontmatter 的 `.md`；路径在知识网内，**不能**是 `index.md`、`log.md`、隐藏文件/目录或 `assets/` 下的文件；只有 `.md` 算概念。
- 根 `index.md`：frontmatter 含 `okf_version: "0.3"`（带引号）、`cobweb_version: "0.1"`、`title`、`description`，保留上一版的扩展键；正文按 `# 概念`（根概念）与 `# 子目录`（各顶层目录的类型计数）生成。
- 目录索引：每个有概念的顶层目录一份 `index.md`，不带 frontmatter，一行一条 `* [标题](相对路径.md) - 描述`。
- `log.md`：工具写 `- 新增/更新/移除「标题」路径`；手写日志提到路径且日期不落后于概念也可；日志不得带 frontmatter。
- `index.md` 与 `log.md` 由 `cobweb_write`/`removeConcept`/`/cobweb project init` 维护，不手改；`read` 工具不写任何文件。

### 1.3 七类概念与通用字段

`CONCEPT_TYPES = Overview / Architecture / Element / Interface / Procedure / Constraint / Decision`（`src/cobweb/web.js`）。

| 类型 | 回答的问题 |
|---|---|
| `Overview` | 这是什么、给谁用、边界在哪 |
| `Architecture` | 分成哪几块、怎么连、数据怎么流 |
| `Element` | 入口、关键文件/模块、关键符号在哪；`paths` 必填 |
| `Interface` | 对外契约：API / CLI / 文件格式 / 环境变量 / 外部依赖 |
| `Procedure` | 怎么跑、构建、测试、发布，以及改一个典型功能的步骤 |
| `Constraint` | 不能破的不变量、危险区、已知的坑 |
| `Decision` | 为什么这样做、放弃了什么；影响写 `influences`，依据写 `refs` |

字段：

- 必填：`type`、`title`、`description`；`generated` 由工具写入/刷新。
- `status`：`draft` / `stable` / `deprecated`；`deprecated` 必须有 `superseded_by` 且指向存在的概念；`superseded_by` 只在 `deprecated` 时接受。
- `generated`：每次工具写入刷新为 `{ by: "dsh-cobweb/<包版本>", at: RFC3339 }`，保留其它键；`by` 取 `package.json` 版本（动态读取）。
- `verified`：只记他人确认（`human:<id>` / `ai:<id>` + 证据）；**工具绝不写入或改动**，更新时原样保留。`generated.by` 等于某条 `verified.by` 判自证（`E_TRUST_SELF_VERIFIED`）；非人类生成且无人确认时 `status` 只能是 `draft`/`deprecated`（`E_TRUST_STATUS` 检查报错）。写时 `stable` 必须与 `tierOf` 一致：没有当前有效人确认（`human:` verified 且 `verified.at >= generated.at`，即 `tierOf !== 'human-reviewed'`）的 `stable` 概念被工具更新时回到 `draft`；旧 `verified`（早于本次 `generated.at`）撑不住 agent 改写后的 `stable`。
- `sources`：OKF source 列表，每条必须有 `resource`；原样接受与保留（正文脚注 `[^id]` 引到具体那句）。
- `paths`：项目根相对路径；必须存在、不逃出项目根（含符号链接复查）；`Element` 至少一条（`E_PATHS_REQUIRED`）。
- `refs`：依据/导航（cites，不是影响）：库内包路径 `<pack>/<rel>`、`theory:`/`case:`/`project:` 节点或锚点、公开 URL；**写时严格、查时宽松**（见 §1.7）。
- `tags`：字符串数组；`stale_after`：可选 RFC3339；未知字段更新时保留。
- 结构化字段（`anchors`/Decision 字段等）不能含换行或 NUL（`E_YAML_UNSAFE`，`body` 例外）；非 Decision 不能带 Decision 专有字段（写时 `E_FIELD_NOT_APPLICABLE`，检查时 `W_FIELD_NOT_APPLICABLE`）。
- 典型错误码：`E_FIELD`/`E_TYPE`/`E_PATHS`/`E_PATH_UNSAFE`/`E_PATH_MISSING`/`E_TAGS`/`E_SOURCES`/`E_GENERATED`/`E_TIME`/`E_VERIFIED`/`E_STATUS`/`E_TRUST_SELF_VERIFIED`/`E_TRUST_STATUS`/`E_DEPRECATED`/`E_SUPERSEDED_BY`/`E_LINK_BROKEN`/`E_YAML_ROUNDTRIP`/`E_YAML_UNSAFE`；Decision 可修订/删除见 §1.4。

### 1.4 Decision 字段与规则（决定当时写）

- **写时必填**：`question_key`（2–4 段小写点分，如 `panel.current_state`）、`choice`（选了什么）、`why`（决定当时理由，不写事后合理化）。旧决策未补齐首次用 `cobweb_write` 更新时 `E_DECISION_REQUIRED`；只读检查对缺失字段报 `W_DECISION_INCOMPLETE`（旧决策兼容）。
- `options`：可选；写了就 ≥2、非空、互异、单行，且 `choice` 必须 ∈ `options`（`E_CHOICE_NOT_IN_OPTIONS`）。
- `influences`：**唯一影响证据**，`[{ node, role, effect, evidence, counterfactual?, version?, title? }]`。`node` 只接受 `theory:`/`case:`/`project:` 节点或锚点（URL/包路径不收）；五种 role：`decisive`（没有它就会选另一个，**必须** `counterfactual`+`evidence`，否则 `E_DECISIVE_NO_COUNTERFACTUAL`/`E_DECISIVE_NO_EVIDENCE`）、`constraint`、`option`、`framing`、`post_hoc`；`effect`/`evidence` 所有 role 必填。`version` 可省：写时对缺失 `version` 的 `influences` 按解析到的目标版本自动钉住——`theory` → 节点 ID 里的 digest、`case` → `casefile:`/`snapshot:` 版本、**外部 `project`** → `cobweb:` 版本；**当前项目自身的 `project:` 影响不自动钉、留空**（写这条 Decision 本身会改变 `projectStateDigest`，钉进去会立刻自相矛盾/变 stale）；显式写了 `version` 须等于当前版本（`E_INFLUENCE_VERSION`）；无法解析则不写。未知/未注册目标按严格/宽松给 `E_INFLUENCE_UNPINNED`/`E_INFLUENCE_TARGET` 或 `W_INFLUENCE_UNRESOLVED`/`W_PROJECT_UNREGISTERED`。
- `alternatives`：`[{ option, rejected_because?, when_better?, evidence? }]`；`when_better` 无 `evidence` 只 `W_ALT_NO_EVIDENCE`。
- `outcome`：`{ observed, numbers?, evidence?, at? }`，`observed` 必填；`review`：`{ verdict: 成立|不成立|未知, when_other_better?, note?, at? }`。两者都是**可选的事后记录**：没记录就留空，不自动补、不评分；项目侧不再检查 review 有无 outcome（案例 schema 侧仍保留自己的校验）。
- `decided_at`：RFC3339；不知道留空，**不拿 `generated.at` 或文件名日期冒充**。
- 没记录的 `options`/`alternatives`/`outcome`/`review`/`decided_at` 留空，不自动推断、不自动补；面板/检查显示“未记录”。后续可以用 `cobweb_write` 补 `outcome`/`review` 或更新 `status`/`refs`/`anchors`/`body` 等字段（仍不自动补、不评分）。没有 `outcome` 时不说“更优/更好”，只在同问题（同 `question_key`）且有依据时并排。
- **`refs` ≠ `influences`**：`refs` 是引用了什么（cites/导航），不证明影响；`influences` 是决定当时它改变了什么。查阅记录（activity）与 overlay 推断都不进声明影响/证据/basis。
- **Decision 由 agent 自己拥有（2026-12-23 去用户化定稿）**：`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等字段可原地修订；Decision 可 `remove`、可改类型；`deprecated` 可改回；`superseded_by` 可选/可改。改成其它类型时，旧的决定专属字段未显式传入会自动去掉（显式传入的非 Decision 决定字段仍 `E_FIELD_NOT_APPLICABLE`）；`deprecated` 改回且未显式传 `superseded_by` 时自动清掉。日志记字段级变化（如 `~title`、`+outcome`、`~body`、`+refs/+anchors`）。新建决定 + 旧文件 `status: deprecated` + `superseded_by: /decisions/<新>.md` 仍可用，但不是唯一做法；`decided_at` 不自动改。`influences` 的 `version` 是工具自动钉的元数据，更新时对缺失 `version` 的影响补钉、已写不改。
- **来源边界（2026-12-23）**：项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文（含每轮检索 query），不是项目来源。不要把用户要求/原话/授权写成 `Constraint`/`Decision`/`why`/`influences`/`refs`；决定可由项目证据、前三代工程教训与库内先验支撑。`cobweb_write` 不强制校验来源（不新增字段/校验）。
- 旧记录与新记录并存：`cobweb-recall-and-tools.md` 写的是 0.2.x 的“3 个工具”（`recall.map_and_tools`），不标 deprecated、不改正文；`2026-12-19-tool-set.md` 用相邻问题键 `recall.tool_set` 记录“3→4 + 不做 `cobweb_link`”。以当前注册集（4 正名）为准。

### 1.5 锚点与 `implements`

- `anchors: [{ id: "a1"…连续, at, kind, note?, from?, implements? }]`；`at` 基准 = 项目根（新式案例 = 案例根；旧案例 sidecar = 所在包目录）。
- `at` 形式：`路径[#Lx-Ly|#符号|#标题]`；URL 只存不抓。`kind ∈ method/function/algorithm/tool/snippet/prompt/format/spec/other`；`method`/`function`/`algorithm`/`tool`/`snippet` 必须带 fragment（`E_ANCHOR_KIND`/`E_ANCHOR_SHAPE`）。
- 目标必须存在且在界（`E_ANCHOR_TARGET`/`E_ANCHOR_RANGE`/`E_ANCHOR_SHAPE`）；符号/标题找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`，不阻断。
- `implements` 只限项目锚点，指向 `theory:`/`case:`/`project:` 节点或锚点；目标缺/类型不对 `E_IMPLEMENTS_TARGET`，本机未注册/未安装可 `W_IMPLEMENTS_UNRESOLVED`。
- 锚点引用：节点后加 `#aN`（如 `project:<pid>/elements/x.md#a1`、`case:<id>#a1`）；案例决定用 `#dN`。`cobweb_show` 打开锚点时返回锚点对象、切片、`implements` 与证据边；`role`/`kind` 过滤在检索里按锚点 kind。

### 1.6 `basis.json`（项目身份与依据 pin）

- 路径：`<项目根>/<cobwebDir>/basis.json`；**不是概念**、不手改；不写进根 `index.md`（避免双写漂移）。
- 形状（`src/cobweb/basis.js`）：

```json
{
  "schema": "dsh-cobweb/basis@1",
  "project_id": "p-<小写 UUIDv4>",
  "name": "项目名",
  "created_at": "RFC3339",
  "updated_at": "RFC3339",
  "git": null,
  "derived_from": null,
  "basis": {
    "theory": [{ "pack": "agent-workflow", "digest": "sha256:…", "title": "…", "url": null }],
    "cases": [{ "case_id": "c-…", "title": "…", "legacy_ref": "…", "file_sha256": "sha256:…" }]
  },
  "public": { "project": null, "library": null }
}
```

- `project_id` 首次生成后只存 basis，不按路径/git 推导；ID 不含绝对路径、git origin、commit、时间戳或用户名。`git` 第一版恒 `null`（不读 `.git/config`、不推导 remote）；`derived_from` 仅 fork 写，第一版恒 `null`。
- **自动并入**：写概念时 `initBasis` 从当前 `cobweb/` 收集——Decision 的 `influences` + 所有概念的 `refs` + 锚点 `implements`；只增、补空、不覆盖已有非空 pin、不自动删；`updated_at` 仅在确有新增/补空时刷新。`project:` 目标与 URL 不进 basis；`blueprints/` 不进；未安装且无 digest 的 legacy ref 不进（记 note）。
- 缺失：`W_BASIS_MISSING`（只提示，不阻断；写一次概念或 `/cobweb project init` 生成）。损坏：`E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE` 为 FAIL，写概念前先失败、不静默重建。
- 对账（不自动修旧 pin）：`W_THEORY_VERSION_STALE`（依据包 digest 已变）、`W_CASE_FILE_DRIFT`（旧案例文件缺失/内容变了）、`W_FROZEN_DRIFT`（新式案例快照变了）、`W_BASIS_STALE`（可解析/已钉依据不在 basis）、`W_PROJECT_UNREGISTERED`（目标项目未注册）。旧决定保留当时版本，由 `cobweb_show`/面板提示“依据包版本已变（旧决定保留当时版本）”。
- `public` 可空：当前 3 个理论包 `url` 均为 null（`with_url 0/3`）；项目/案例/理论都不要求公开 URL，ID 不用 git/commit/公开链接。`package.json` 的 `homepage`/`repository` 是旧发布元数据，不参与 ID/basis。

### 1.7 ID、版本与引用语法

| 对象 | ID / 版本 | 说明 |
|---|---|---|
| 项目 | `project:<p-uuid>`；`project:<p-uuid>/<cobweb-rel>[#aN]` | `p-` + 小写 UUIDv4；`git:null`、`derived_from:null` |
| 项目状态版本 | `cobweb:sha256:…` | `cobweb/` 下概念 `.md`（排除 `index.md`/`log.md`/隐藏/`assets/`）的内容摘要，用于 `influences[].version` 对照 |
| 案例（新式/外部） | `case:<c-10hex>`；`case:<id>#dN`/`#aN` | 目录名 = `case_id`（新式库内）；旧案例冲突时扩 12/14/16 位 |
| 案例（旧式） | `case:c-<sha256("legacy:<pack>/<rel>")[:10]>` | 旧文件不改；冲突时扩到 12/14/16 位 |
| 案例文件版本 | `casefile:sha256:…`（旧）/ 快照指纹 `sha256:…`（新式） | 旧：`case.md` 原始字节；新式：`assets/src/**` 全部普通文件 |
| 理论 | `theory:<pack>@<digest>/<rel>` | `digest` = 包内 `.md` 文件集（排除 `index.md`/`log.md`/`assets`/`cases`/`blueprints`/隐藏项）内容摘要 |
| 锚点 | `<node>#aN`；案例决定 `<node>#dN` | 锚点不独立成文/不成 ID；`artifact:`/`decision:`/`pack@commit` 一律 `E_NODE_ID` |

- 摘要算法（`src/cobweb/ids.js`）：文件按 UTF-8 相对路径字节序升序，逐条 `rel + "\0" + sha256hex(字节) + "\n"`，整体再取 sha256；只收普通文件（不跟符号链接）、排除隐藏项。
- `id` 只做机械语法/内容寻址/分类；不含绝对路径/git/commit/时间/用户名，因此 clone/zip 后同内容得同 ID。
- 引用语法：`project:<pid>[/<rel>[#aN]]`、`case:<c-id>[#dN|#aN]`、`theory:<pack>@<digest>/<rel>`；read 兜底：`cobweb/<rel>[#aN]`、`cases/<c-id>/case.md`、`<pack>/<rel>`（旧案例 `cases/…`、理论、`blueprints/…` 拒开）。URL 只进 `refs`/`sources`，不是节点。
- **写时严格**：`refs` 的包路径已装须存在（缺 `E_REF_MISSING`），未装只 `W_REF_MISSING`（可携带）；`theory:` 同 digest 缺 rel 或类型为 Case/Blueprint → `E_REF_MISSING`，异 digest 允许 + `W_THEORY_VERSION_STALE`；`case:`/`project:` 写时必须可解析。**读/检查宽松**：找不到只 WARN（项目网要能在没有同一个库的机器上读）。

### 1.8 overlay、activity、registry、bindings

- **状态目录**（用户级，不随项目/库走）：`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`（`src/cobweb/state.js`）。
- **overlay**：`<state>/overlay/<kind>-<id>.json`（`project-<p-uuid>` / `case-<c-id>` / `theory-<pack>`）；schema `dsh-cobweb/overlay@1`；含 `edges[]`（`aligns_with` 推断 / `related` 个人；`aligns_with` 必须带非空 `evidence`；`by`/`at` 由调用方/服务端填：HTTP 忽略客户端传入、固定 `human:local`，命令写 `human:<userName>`；schema 允许 `ai:<model>` 但当前写路径不产生）、`notes[]`（`n-<int≥1>`，`note_seq` 只增不复用）、`pinned[]`。写入只走 `POST /okf/net/overlay` 或 `/cobweb link|note|pin|unpin`；`cobweb_write` 不写 overlay。读旧文件越界保留但不展示（`W_OVERLAY_SCOPE`）；端点本机不可解析保留 + `W_OVERLAY_UNRESOLVED`。
- **activity**：`<state>/activity.jsonl`；只记**查阅**（`kind ∈ find/open/search`，`scope ∈ project/case/theory/all`，`source ∈ tool/panel/command`），可带 `project_id`/`case_id`/`query`/`refs`（净化：去绝对路径、去重、≤20、不含正文）；append-only，文件 ≥2 MiB 时旧档滚为 `activity.1.jsonl`（只留一份）。**查阅≠采纳**：没有任何代码路径把它变成 `influences`。
- **旧账本**：`<库>/.state/influence.jsonl` 仍记录库侧 `recall`/`ask`（command/panel/cli）/`open`；提示词召回、`/cobweb ask`、`/okf/lib/ask`、`/okf/lib/concept` 写它。两本账并存：库侧翻库/召回看 `influence.jsonl`，cobweb/网络的查阅看 `activity.jsonl`；`/cobweb ask` 同时写两边，`/cobweb lib show` 只写 `activity`（`open`），CLI `ask.mjs` 只写 `influence`（`ask`）；新面板的检索/详情走 `/okf/net/*` 写 `activity`，库管理页的 `/okf/lib/{ask,concept}` 写 `influence`。
- **registry**：`<state>/projects.json`（`dsh-cobweb/projects@1`：`project_id`、`name`、`roots[]`、`last_used_at`；可删可重建）；`<state>/bindings.json`（`dsh-cobweb/bindings@1`：`sessions{<sessionId>→{project_id,root}}`、`default{project_id,root}|null`）；`<state>/cases.json`（`dsh-cobweb/cases@1`：库外注册案例根）。ID 不进 registry 当身份；registry 只做本地缓存；坏 JSON 返回结构化 issues，不覆盖坏文件。
- 项目解析优先级（`resolveProject`）：`explicit`（`p-…` 或路径）> 会话绑定 > `default`；**显式/session/default 失效即 stale，不自动回落**；都无时才从 `cwd` 发现（`source: 'cwd'`）。HTTP 不传 cwd。
- 绑定写入：`/cobweb project init|use` 与 `cobweb_write` 写 session+default+registry；`cobweb_find`/`cobweb_show`/`cobweb_check` 只 best-effort 绑 session，不建 basis、不改 default。无会话 id 时跳过绑定并记 note。

### 1.9 写入、锁、冲突、事务、`if_match`

`cobweb_write`（工具层）在 `withBundleLock(<cobweb 目录>)` 内调 `writeConcept`/`removeConcept`：

- **先读回再合并**（写有效条件）：省略的字段、未知字段、`verified`、`sources`、已有正文保留；`[]` 清空；`null` 不接受（`E_ARGS`）；`body` 省略保留原文。`generated` 刷新；`status` 缺省 `draft`；已有 `stable` 若无当前有效人确认（`tierOf !== 'human-reviewed'`）则回到 `draft`；`deprecated` 可改回（未显式传 `superseded_by` 时自动清掉）。Decision 可原地修订、删除、改类型（改成非 Decision 时未显式传入的决定专属字段自动去掉）。
- **Decision 版本钉住**：合并后对缺失 `version` 的 `influences` 自动钉住（`theory`/`case`/外部 `project`；当前项目自身 `project:` 跳过并留空；已写 `version` 不改；无法解析不写）。
- **YAML 往返**：结构化字段先做单行/NUL 检查（`E_YAML_UNSAFE`）；序列化后在**任何落盘/冲突检查之前**严格 parse-back 并与 meta/body 比对——`number`/`Date`/`Map`/`RegExp`/非法键等无法无损读回的值直接 `E_YAML_ROUNDTRIP`、零落盘；落盘用的就是这份校验过的字节。`bundle.js` 的 `needsQuote` 对 URL 同样按 flow 上下文规则加引号（含 `,`/`#`/`[`/`]`/`{`/`}`/`(`/`)`/空白等），保证往返可读。
- **校验**：写模式 strict（`refs`/`influences`/`anchors`/Decision 字段等）；FAIL 抛 `E_*` 且零落盘；WARN 随结果返回。`remove:true` 只接受 `path/root/if_match/library`；**Decision 也可移除**（日志记 `移除「标题」…`；不删 basis 条目）。
- **事务**：预计算概念字节 + 索引集 + 日志 → 快照旧字节 → 落盘（概念→索引→日志→basis）→ 写后 `checkWeb(scope: project)`；失败回滚，`E_COMMIT` 表示已回滚，`E_COMMIT_PARTIAL` 表示回滚失败（由 check 或下次写自愈）；返回值含 `issues`/`warnings`/`notes`、`basis_created`/`basis_updated`、`if_match`。
- **乐观冲突**：`if_match` 传当前 `generated.at` 或 `sha256:<64hex>`；空串/格式错 `E_ARGS`；不符抛 `E_CONFLICT`（带 `expected`/`actual`/`current_generated_at`/`current_sha256`）且零落盘、**不自动重试**——重读后带新值重写；新文件带 `if_match` 一律冲突（期望不匹配）；不传则不做乐观检查。普通写入仍串行在项目锁内。
- **锁（2026-12-23 加固）**：`src/lock.js` 进程内队列 + 文件租约（`O_EXCL`，TTL 30s，心跳续租）。锁键按目录 `realpath` 归一（`canonicalLockKey`；目录不存在才退回 `resolve`/父目录 realpath + basename）：同一目录的符号链接别名/相对路径共用一把锁，锁文件为 `os.tmpdir()/dsh-cobweb-locks/<sha1(canonical 目录)[:16]>.lock`；`withBundleLock` 的队列键同样 canonical。过期锁接管：所有获取先抢短命的 `.takeover` 门（`O_EXCL`），门内完成“检查→接管→创建”；接管旧锁用唯一 tombstone 原子 `rename` 搬走并校验搬走的确实是刚观察到的旧锁，建好后读回校验 nonce；过期的 takeover 门（持有者崩了）也走同一 tombstone+nonce 流程，不会卡死后续获取；释放只删自己 nonce 的那把锁。`/cobweb ingest` 用 `<库>/.state/locks`；拿不到租约 `E_LOCKED`（不丢写，重试）。`/cobweb project init` 也在同一把项目写锁内（先 `mkdir` 项目网目录再取锁，与 `cobweb_write` 串行）。锁序固定：项目/案例锁 → 状态锁；状态锁内不再取项目/案例锁；`find`/`show`/`check` 不取锁。只读检查撞上进行中的写可能瞬态报 `E_INDEX_STALE`/`E_LOG_STALE`，重跑即可。
- 并发/冲突测试：`test/cobweb-concurrency.test.js`、`test/lock.test.js`（符号链接别名、过期 takeover 门、双进程竞争含过期接管、心跳）、`test/cobweb-commands.test.js`（`project init` 锁内/与 write 并发）、`test/core-hardening.test.js`（YAML 往返）、网络侧在 `network-*.test.js`。

### 1.10 检查（`cobweb_check`）与数据就绪度

`checkWeb({ root, webDir, libraryDir, scope, withReadiness })`，`scope ∈ project（默认）/case/all`；`ok` 只表示**本 scope 无 FAIL**，不表示内容正确，不产出验收/报告/签字。

- **project scope**：读不出/frontmatter 失败；必填字段/七类/`paths` 存在与越界/`sources`/`verified`/`generated`/自证与状态冲突/`deprecated`+`superseded_by`；Decision 字段、`influences`、`refs`、锚点与 `implements`（FAIL/WARN）；正文相对链接断链（只查散文，行内代码与围栏不算）；索引缺失/过期/多余；日志缺失/标题形状/日期顺序/未记录当前概念/落后于概念生成日期；`basis` 对账（§1.6）；`gaps` = 七类中一条都没有的类型。
- **case scope**：`checkCases` 是 P2 `caseCheck` 的**精简版**——`discoverCases` 发现层问题、`loadCase`（含 anchors 校验）、`validateCase`（新式 `snapshot` 分叉/旧式原规则）、旧/新决定缺声明 `question_key` 的 `W_DECISION_INCOMPLETE`、`checkIndexTrust` 的 `W_INDEX_TRUST_STALE`；`W_CASE_VERIFY_STALE`（VB6/Maria：有 verified 但都早于 generated.at）、`W_CASE_MISPLACED` 等。**`W_CASE_FILE_DRIFT`/`W_FROZEN_DRIFT` 不在此层报**，只在 project scope 的 `checkBasis` 对账里出现；`W_CASE_VERIFY_STALE` 只出现在 case/all（旧案例 WARN）。
- **all**：project + case 合并去重（`code|path|message`）。`data_readiness` 三个 scope 都全量计算。
- 返回：`{ ok, root, web, scope, checked, concepts, counts, gaps, issues, warnings, basis, data_readiness, notes, project_id? }`；`issues` 含 FAIL/WARN，`warnings` 是其中非 FAIL 的子集。
- **数据就绪度**（`src/cobweb/readiness.js`，只读）：`declared` 只看声明的结构化字段（正文/推断不计；sidecar 只进 `annotated`，不并入 `declared`）；`decisive` 要求 role=decisive 且有 counterfactual+evidence；`anchors` 只算定位成功的；`review_judged` 只算成立/不成立；不换算百分比；`unreadable` 不进分母。返回 `{ as_of, unreadable, project, decisions:{project,case}, cases, theory, trust }`。口径细节见 `docs/plans/01-schema-and-identity.md` §5、`docs/plans/06-validation-and-rollout.md` §4。
- 数据就绪度（2026-12-19 22:30 **迁移后**只读实测；括号内为迁移前 22:21 基线）：项目 1 个、**27 概念**、**5 决策**、`basis.json` 1/1、`project_id` 1/1（迁移前：25 概念 / 4 决策 / basis 0/1）；项目决策 5 条：`question_key 5`、`choice 5`、`why 5`、`options 3`、`influences 4`、`anchors 5`、`decided_at 1`、`decisive 0`、`alternatives 0`、`outcome 0`、`review 0`（迁移前：`question_key 0/4`、`options 0/4`（正文可读出选项 2/4）、`choice`/`why` 结构化 0/4、`influences 0/4`，其余 0/4）；案例 13 个（旧 12 + 新 1），旧 12 中 4 个有 6 条决定（仅 `question`/`choice`/`why`），`ui-design` 8 个 0 决定，`snapshot 1`；`annotated` 覆盖 12 个旧案例（6 决定条/40 锚点/35 question_key）；信任 10 人确认/0 机器确认/3 未核实（旧 2 + 新 1）；理论 3 包/3151 节点/0 URL。
- 检查结果（2026-12-19 22:30 **迁移后**只读实测）：`checkWeb(scope: project)` `ok:true`、27 概念、**0 WARN**（迁移前：25 概念、5 个 WARN = 4 `W_DECISION_INCOMPLETE` + `W_BASIS_MISSING`）；`checkWeb(scope: case)` `ok:true`、13 个 WARN（6 `W_DECISION_INCOMPLETE` + 2 `W_CASE_VERIFY_STALE` + 5 `W_INDEX_TRUST_STALE`）；`all` = 27 概念、13 个 WARN（project 0 + case 13；迁移前 18）。`gaps: []`。

### 1.11 每轮项目地图与子 agent 提示

- `cobweb:map` 提示词段（order 880，由 `cobwebRecall` 控制，默认开）：取会话头 `cwd` 找项目根。有 `<cobwebDir>/index.md` 时注入入口 + 概念标题（带类型与 `status`），排序 `Overview → Architecture → Constraint → Interface → Procedure → Element → Decision`，按 `cobwebTokens`（默认 200；`<60` 退回 200，`>2000` 截到 2000）截断；超预算以 `…共 N 条，见 index.md` 结尾；**绝不注入正文/描述**。`deprecated` 不进地图与相关片，末尾注「已弃用 N 条（略）」。
- **每轮相关/置顶切片（2026-12-23）**：`index.js` 从会话取最后一条非系统注入的 user 文本作为 `query`（`latestUserQuery`，cap 500 字；子 agent 的 `delegationDepth > 0` 不传 query；读不到按无 query）；**用户消息只用于这次检索与任务上下文，不写进项目概念，也不是项目来源**；`buildRecallText({ query })` 用轻量词面匹配取相关标题，并**只读**当前项目 overlay 的 `pinned`（本项目 overlay，坏/读不到静默当无置顶；只保留指向本项目、仍存在、非 deprecated 的概念，锚点归到所在概念，最多 3 条）。合计最多 **5 条**（置顶优先，query 命中补足；置顶项也命中 query 时原因写「置顶 · 标题/标签/正文命中」，否则「置顶」；仅 query 命中为「标题命中」/「标签命中」/「正文命中」）。三种标题：仅 query → `相关（当前消息词面命中，先看这些）：`；仅置顶 → `相关（置顶项，先看这些）：`；都有 → `相关（置顶 + 当前消息词面命中，先看这些）：`。每行只有 `- 标题[类型]（原因）`；相关片先占预算、放不下从尾部剪（先 query 后置顶），与基础地图**共享** `maxTokens`，总长不超上限（连入口都放不下则 0 token）。无 query 且无置顶时输出与旧版一致（另带 `status` 与弃用说明）。
- 无知识网但项目根有标记（`.git`/`package.json`/`README.md`/`pyproject.toml`/`Cargo.toml`/`go.mod`）时只注入一句建网提示；其它目录 0 token。
- `cobweb:library-map`（order 899，`map` 开时）与 `cobweb:library`（order 900，召回开时）保留；召回默认关，开启后约 57 token（库位置与翻库方式，不注入条目正文）。
- `agent/created` 仅用于子 agent 定向提示（`subagentHints`，默认开）：按任务文本匹配最相关包，给 `index.md` 与至多三条入口，并在该 agent 作用域替换全局地图；匹配不到保留全局地图。子 agent 由会话头 `delegationDepth > 0` 判定。无 `liveAgents` / `session/event` 监听。

### 1.12 示例知识网 `cobweb/`

- 位置：插件根 `cobweb/`，随包发布（`package.json` `files` 含 `cobweb`）；是“合格的项目知识网长什么样”的示例与 `dsh-cobweb` 自身知识网。
- 迁移前（2026-12-19 早）：25 概念、七类齐全（Overview 1、Architecture 1、Element 5、Interface 5、Procedure 4、Constraint 5、Decision 4）、无 `basis.json`；`cobweb_check` project scope 0 issues、5 WARN（4 `W_DECISION_INCOMPLETE` + `W_BASIS_MISSING`）。
- **I4b 迁移已完成**（2026-12-19 22:30 只读核对）：4 条旧决策补了 `question_key`/`choice`/`why`/`options`（3/5，含新决定）/`influences`（4/5）/`anchors`（5/5）；**没有编** `decisive`/`alternatives`/`outcome`/`review`（均 0）或旧决策的 `decided_at`（仅新决定 1）；新增 `decisions/2026-12-19-tool-set.md`（`recall.tool_set`，options 2、influences 空、`decided_at` 记实际决定时间）与 `interfaces/case-and-theory.md`；生成 `basis.json`（theory 1：`agent-workflow` 当前 digest；cases 0；`public` 全 null；`git:null`、`derived_from:null`）；同步 4 工具/案例/overlay/`/okf/net`/原生面板相关概念。迁移后 **27 概念 / 5 决策**、`cobweb_check` project scope `ok:true`、0 WARN；旧“3 个工具”的 `cobweb-recall-and-tools.md` 保留为历史（`recall.map_and_tools`，不标 deprecated、不改正文）。**后续若数据再变，以 `cobweb_check` 与 `/cobweb project status` 的复测为准。**
- **2026-12-23 文档/知识网同步（加固轮）**：当时把自身网同步到 30 概念 / 6 决策（2026-12-20 增 3 概念 / 1 决策；未改任何 Decision 定义字段）；`checkWeb(scope: project)` `ok:true`、0 WARN；`basis.json` 仍 theory 1 / cases 0；旧 12 案例与 `packs/` 未改。
- **2026-12-23 去用户化减法**：项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源。删除 `constraints/long-cycle-ownership.md`（纯用户授权来源），改写 `decisions/2026-12-20-long-cycle-self-host.md`、`decisions/project-first-memory.md`、`decisions/no-acceptance.md`、`decisions/cobweb-recall-and-tools.md`、`constraints/no-acceptance.md`、`constraints/strategic-evidence-2026-12-20.md`，把“用户设计说明/用户要求/用户授权”等来源改为 agent 自己的工程判断/项目证据/前三代教训（保留 `strategic-evidence` 的 decisive 影响与市场分析）；删除正式复盘流程段落（改为非正式后续判断）。清理全部概念的已删模块/项目复盘/不可变/旧错误码文案，删除 `src/cobweb/review.js`（代码减法由前序任务完成）并移除项目复盘命令；Decision 改为 agent 自己的可修订/可删除判断（`outcome`/`review` 可选记录）。当前自身网 **29 概念 / 6 决策 / 6 约束**；`checkWeb(scope: project)` 复测 `ok:true`、29 概念、6 决策、**0 WARN**、`gaps:[]`；`basis.json` 仍 theory 1 / cases 0。旧 12 案例与 `packs/` 未改。

## 2. 案例包与 `annotations`

### 2.1 三种案例来源（只读）

- **旧式**：`<库>/packs/<pack>/cases/<name>.md`（无 `snapshot`；`type: Case`；`case_id` 由 `legacyCaseId` 推导；`index.md` 不算）；**旧 12 个不改**；补充只进 sidecar。
- **库内新式**：`<库>/cases/<case_id>/{index.md, case.md, assets/src/**}`（有 `snapshot`；目录名 = `case_id`，`c-<10hex>`）。
- **外部注册**：`<state>/cases.json` 登记的根目录（`<root>/case.md`，有 `snapshot`；目录名可 ≠ `case_id`）。
- 案例只读（对 agent/`cobweb_write`）：`cobweb_write` 不写案例/理论；`/cobweb case freeze|add|verify` **已实现**（见 §6；`verify` 只做人确认，不是验收）；旧案例 ID 冲突时只有冲突项扩展到 12/14/16 位；重复 `case_id` 跳过并报 `E_CASE_ID`。
- **纯案例库（2026-12-23）**：`discoverCases`/`loadCase`/`checkCases`/`checkBasis`/就绪度不再依赖 `packs/` 存在；只有 `<库>/cases/<id>/`（没有 `packs/`）也能发现、加载、冻结、检查、确认；旧式 `packs/` 扫描仍只在 `packs/` 存在时进行。
- 检索/面板命中按 `#dN`（决定）/`#aN`（锚点）分条，不折叠整篇；蓝图不进案例/理论节点；`type: Case` 放在非 `cases/` 路径、`type` 与路径不符时报 `W_CASE_MISPLACED`。

### 2.2 新式案例包（`case.md` 契约）

- 根 `index.md`：`okf_version: "0.3"`、`title`、`description`、`case_id`，正文列 `* [标题](case.md) - 描述`。
- `case.md` 关键字段：`type: Case`、`title`/`description`、`case_id`（`c-` + 10 hex）、`family`、`source`（`kind ∈ paper/oss/commercial/internal/talk/postmortem/local`；`resource` 非空；`oss` 须 `pin.commit`；`internal` 须 `attestation`；`local` 不要求 pin/attestation）、`snapshot`（`{ kind: project|folder|link, source, frozen_at: RFC3339, verifiability: copied|linked, fingerprint? }`；`copied` 必须 `sha256:<64hex>`；`link ⇒ linked`）、`sources`（≥1 条，`local` 时 ≥1 条指向 `assets/src/...`）、`anchors[]`、`decisions[]`（可为 `[]`）、`verified`/`status`（`stable` 无 `verified` → `E_CASE_UNVERIFIED`）；`envelope`/`parts`/`failures`/`checks` 可选，出现即校验。旧字段（`family/source/envelope/parts/failures/checks/decisions`）复用。
- **`validateCase` 新式分叉**（`src/blueprint/schema.js`）：**存在 `snapshot` → 新式分支**（必填 `case_id`/`title`/`description`/`family`/`source`/`snapshot`/`sources`/`decisions`；`parts/failures/checks/envelope` 可选但出现即校验；新增 `source.kind: local`）；**无 `snapshot` → 旧分支原样**（旧 12 实测 0 issues；旧式禁止 `case_id`；`anchors`/决定新字段允许出现并按新规则校验，基准为包目录）。
- 快照放 `assets/src/`（`lintDir` 对 `assets/` 下无 frontmatter 的 `.md` 免 `W_STRAY`；带 frontmatter 或 basename 为 `index.md`/`log.md` 的 `.md` 冻结时改存 `.md.txt`）；`lintDir` 须逐案例目录调用，不能对 `<库>/cases` 根调用。
- 案例信任只由 `tierOf` 算（`verified[].at >= generated.at`）；索引文字与 `tierOf` 不符报 `W_INDEX_TRUST_STALE`（只读检测，不改写）。旧案例的 `verified[].evidence` 里的 `/home/...` 是历史数据；新冻结案例不复制旧 `verified`（`status: draft` 起步）。

### 2.3 `annotations` 侧车（旧 12 案例只读补充）

- 路径：`<库>/cases/annotations.json`；schema `dsh-cobweb/annotations@1`；按 `case_ref`（`<pack>/cases/<name>.md`）挂 `question_keys[]`、`anchors[]`、`decisions[]`；可标注字段 `CASE_ANNOTATION_FIELDS = question_key / options / alternatives / influences`；每条标注必须 `inferred: true` + `by`（`ai:*`/`human:*`）+ 逐字 `quote`/`quotes` 证据（过 `quoteInSource`，落在 `at` 行段）。
- 语义：**只作推断，不是声明**——不计入 `declared`/`roles`/证据/`basis`，不改 `tierOf`、不改旧文件；面板/检查把推断键与声明键分开标（`question_key_source: inferred|declared`）；旧案例没有的决定/字段显示“未记录”。
- 当前数据（2026-12-19 只读实测）：12 个旧案例全覆盖；**35 条 question_key（34 个不同键）、40 个锚点、6 条决定的 options+alternatives**；130 条证据全部过逐字校验（见 `docs/plans/02-cases-and-theory.md`）。旧文件字节不变（如 Carbon `66b616fc…` 未变）。
- 新式案例的字段直接写在 `case.md`（声明），不依赖 sidecar。

### 2.4 当前案例数据

- **13 个案例 = 旧 12 + 1 个新式**（只读实测 22:21）：旧 12 = `agent-workflow` 4（考古学家/Java、GitHub Copilot、VB6、Maria）+ `ui-design` 8；新式 `c-96d41f5cc9`（首轮侧栏仪表盘审计：审计全绿但人评“差强人意”，`draft`，未核实，`snapshot.fingerprint` 实算，`sources` 指向 `assets/src/audit/*.json`，`decisions: []`）。
- 信任：10 `human-reviewed`（旧 8 ui-design + 旧 GitHub/Java）/ 0 `machine-confirmed` / 3 `unverified`（旧 VB6 `c-30b7223201`、旧 Maria `c-03b789ec4a`、新 `c-96d41f5cc9`）。
- 旧 12 文件未改；`packs/` 未改；annotations 与新式案例位于 `<库>/cases/`（库外试点，不改库结构）。这与 `packs/` 中的 12 个 Case 并存，理论节点统计排除它们。

### 2.5 案例命令与检查

- `/cobweb case list`：发现并列出 `case:<id>`、信任层、标题、read 路径（旧 `legacy_ref`/新 `cases/<id>/case.md`）、决定/锚点数；发现层 WARN 计数。
- `/cobweb case check`：`checkCases` 结果（FAIL/WARN 计数 + 至多 40 条）；**`ok`/无 FAIL 不叫“通过”，不是验收结论**。
- `/cobweb case freeze <源> [--case 草稿] [--id c-…] [--linked] [--source-url <url>] [--include <相对路径>]…`：把锚点目标/sources 复制进 `assets/src/`、改写锚点 `at`/`from` 与 `sources`、写 `snapshot`（`copied` + 指纹）/`case_id`/`status: draft`/`generated`、删旧 `verified`、生成根 `index.md`；**先 `.tmp-*` 组装、校验通过再 rename**；失败零落盘。**符号链接修复（2026-12-23）**：`stageCopy` 逐段用 `lstat` 判断，源路径中任何一段（文件、目录或中间段）是符号链接都拒绝（`E_CASE_SOURCE`），不再用会跟随链接的 `stat`；保留 realpath/inside 防越界。`--linked` 不复制、锚点必须全为 URL、草稿须自带非 local source。`/cobweb case add <目录> [--case 文件]`：只登记外部新式案例到用户级 `cases.json`（同 ID 同 root 幂等；同 ID 不同 root `E_CASE_EXISTS`；不复制、不改外部目录）。实现 `src/cobweb/freeze.js`；`list`/`check` 仍只读。
- **`/cobweb case verify <c-id> [--by human:<id>]`（2026-12-23 新增）**：人工确认**库内新式案例**（`<库>/cases/<id>/case.md`），实现 `src/cobweb/case-verify.js`（`verifyCaseHuman`，与 `freezeCase` 共用 `<库>/cases` 锁）。在锁内重读，追加 `verified: { by: "human:<id>", at }`、`status: stable`、写 `<库>/cases/<id>/log.md`（`确认「标题」（human:<id>）`，同日最新在上）；保留未知字段、既有 `verified` 历史、锚点/正文原样；**不刷新 `generated`**（`tierOf` 需要 `verified.at >= generated.at`）。`--by` 可覆盖配置 `userName`，但只接受 `human:<id>`；缺确认人/非 human → `E_ARGS`。旧式/外部登记/无 `snapshot` → `E_CASE_NOT_NEW`；ID 非法/与目录不一致 → `E_CASE_ID`；不存在 → `E_CASE_NOT_FOUND`；缺 frontmatter/`type` 非 `Case` → `E_CASE_INCOMPLETE`；已 `deprecated` → `E_CASE_DEPRECATED`；锁被占 → `E_LOCKED`。只确认库内案例，不改旧 12/外部目录；纯案例库可用。**这是人确认，不是验收。**
- `/cobweb verify <路径>` 只作用于**当前产出包**（`local/local-okf` 或 `bundleDir`），不是案例/项目知识网的人确认通道；库内新式案例用 `/cobweb case verify`，旧式/外部案例仍只读、不提供确认入口。

## 3. 理论：OKF、digest 与蓝图退出

### 3.1 理论包

- 理论 = `<库>/packs/<pack>/` 的 OKF v0.3 包（当前 3 个启用包：`agent-engineering`、`agent-workflow`、`ui-design`；`disabled/` 不扫）；只读（由 `/cobweb ingest`、`/cobweb verify`、`/cobweb lib` 改）。
- 包摘要 `digest` = 包内 `.md` 文件集（排除 `index.md`/`log.md`、任意段为 `assets`/`cases`/`blueprints` 的路径、隐藏项）按 §1.7 算法；不建持久缓存（进程内 memo）；`pack@digest` 让 `basis` 与边能说清“哪一版”。
- **理论节点** = 包 digest 文件集 ∩ `type` 非空且 ∉ `{Case, Blueprint}`。当前 3 包共 3151 理论节点（库内 3166 概念 = 3151 理论 + 12 Case + 3 Blueprint）；`Case`/`Blueprint` 不进理论桶、不进图节点、不进 `find` 理论命中。
- 理论条目保留 `prior`（`likely` 论文/档案、`unlikely` 实测/人证、`unknown`）/`sources`/`status`/`verified`；`cobweb_find` 卡片带 `trust`/`version`（digest）/`prior`/`status`。旧 digest 的 `theory:` 引用允许写入并 `W_THEORY_VERSION_STALE`；`cobweb_show` 显示当前正文并注明“依据包版本已变”，**不做版本迁移**，旧决定保留当时版本。
- 理论没有锚点（`anchor` 端点对 theory 报 `E_ARGS`）；理论是共享参考层，不要求公开 URL（当前 0/3 有 URL）。

### 3.2 蓝图退出主路径

- 库里的 3 份 Blueprint 只读保留；**不进图、不进理论/案例检索命中、不参与 `basis`**；`/blueprint` 只留 `lint`（`build`/`fill`/`case` 已下线，报错并提示用 `/cobweb case list|check`）；`scribe_build`/`scribe_fill`/`scribe_case` 不再注册。
- `tools/blueprint/` 下的 `build/case/check/confirm/export/fill/lint/migrate-status/office/plan/project/verify/watch.mjs` 仍在仓库/tarball，但只有 `lint.mjs` 接线；`/okf/lib/report` 等旧路由未注册。
- `panel-remake.md` 等蓝图只作为面板设计输入（历史），不采纳其 gate/verify 槽；`/cobweb case list|check` 与 `/blueprint lint` 是只读检查，不是验收。

## 4. 本地 OKF 知识库：ingest / verify / lint / ask / 库管理

### 4.1 布局

```text
<库>/                        默认 ~/okf-lib（libraryDir 为空时）
├── packs/<slug>/            启用包；唯一被检索、库体检、库列表与理论节点扫描的位置
├── disabled/<slug>/         停用包；位置即状态
├── local/local-okf/         本地产出包（默认入库目标；本地状态在 local/.scribe/local-okf/）
├── downloads/<slug>/        从目录下载、尚未采用
├── cases/                   新式案例包 <id>/ 与 annotations.json（只读；库外试点）
├── notes/                   笔记投影（默认；可改 notesDir）
├── .state/                  manifest.json、recall.json、catalog.json、influence.jsonl、trash/、tmp/、locks/、viz/、budget.json（如有）
└── LIBRARY.md               人读的库目录（安装/启停/收取/移除时重写）
```

- 包 = 带根 `index.md` 的目录；根索引建议带 `okf_version`、`title`、`description`、`license`；每个目录一份 `index.md`；`log.md` 记变更；非 `.md` 是资产；以 `.` 开头的不算包。
- 包内 `cases/`（`Case`）、`blueprints/`（`Blueprint`）与普通概念一起被库索引/`lint` 看到，但不进理论节点（§3.1）；`packs/.scribe/<包>/slot-index.json`、`packs/.scribe/vectors/`、`packs/.scribe/models/` 是包外状态，不随包交付。
- 多库：`libraries` 配置或登记文件（`DSH_COBWEB_LIBS`，默认 `~/.local/share/dsh-cobweb/libraries.json`）取并集；HTTP/工具按 `?library=`/`library`（id、名称或路径）选库，找不到退回第一个；命令、提示词段与默认产出用 `libraryDir` 解析的默认库。面板中英、库管理入口在理论页；当前库选择存浏览器 `localStorage` 并随请求带 `?library=`。

### 4.2 概念与信任（库侧）

- 概念类型：入库写 `Fact` / `Procedure` / `Constraint` / `Decision` / `Preference`；包内还可能有 `Case`、`Blueprint` 等；状态词表 `draft`/`stable`/`deprecated`（旧 `confirmed` 仍识别并 `W_LEGACY_STATUS`）。
- `generated` 由写入者署名（入库写 `dsh-cobweb/<版本>`）；`verified` 只记他人确认（`human:<id>`/`ai:<id>`）；自证判 FAIL；机器生成且无人确认时 `status` 只能是 `draft`/`deprecated`。
- 信任层 `tierOf` 由当前 `verified[]`（`at >= generated.at`）推导：有 `human:` → `human-reviewed`；有其它 → `machine-confirmed`；否则 `unverified`。面板/树视图标签：人确认 / 机器确认 / 未核实。
- `prior`（`priorOf`）：公开 URL 来源 → `likely`（论文/档案）；`human:` 来源 → `unlikely`（项目实测/人证）；其它 → `unknown`；入库后 `applyOps` 写入推导值。翻库输出把 `unlikely` 标「实测」、`likely` 标「先验·档案」；库地图按 本项目实测 / 论文档案 统计。**库内条目多数是论文档案/模型先验**，不是本项目实测；`ui-design` 的内部案例是上一轮项目的实测，对本轮新设计仍只是旁证。
- `sources` 在 `deliver` 档要求读者可达（公开 URL 或包内真实文件）；`local` 档对打不开的来源只给 WARN。

### 4.3 人确认、体检、笔记

- `/cobweb verify <路径>`：作用于当前产出包（`local/local-okf` 或 `bundleDir`）；追加 `{ by: "human:<userName>", at }`，`draft → stable`，重建索引，向 `log.md` 追加 `- 确认「标题」（human:<名字>）`；找不到概念报错。它不是项目知识网的命令；`cobweb/` 的 `verified` 由人直接编辑 frontmatter 提供，工具只保留。
- `/cobweb lint [deliver]`：体检当前产出包，默认 `local` 档；`deliver` 另查本机路径/主机名/会话 ID 等泄漏与包外来源；打印至多 10 条发现；干净时报 `0 FAIL / 0 WARN，N 个概念`。面板/`/okf/lib/check` 用同套 lint 覆盖本地产出包与在用包（按 realpath 去重），并统计 `prior` 分布。
- 笔记投影（`src/project.js`，`reconcileNotes`）：一条概念一份 Markdown 笔记 + `INDEX.md`，记录在 `<notes>/.scribe/notes-<哈希>.json`；四态：新增→写；冷层变了且笔记未被人动→重写；人改过→一字不碰；冷层移除→笔记保留；被弃用概念在笔记末尾补一行。**入库成功后**（未被跳过且 `projections` 含 `notes`）自动 `apply: true`；`/cobweb lib notes` 只对账（`apply: false`）；对话蒸馏已移除，笔记不再挂在那上面。
- `projections` 只接受 `okf`/`notes`。

### 4.4 库管理（`/cobweb lib …`）

实际子命令：`list`（默认）、`json`、`show`、`catalog`、`get`、`adopt`、`drop`、`trash`、`undo`/`restore`、`add`、`enable`、`disable`、`collect`、`notes`、`recall`、`open`（`list` 输出里的“跑 `/cobweb lib pointer`”是旧文案，`pointer` 子命令当前未实现）。

- `add <git 地址或目录> [子目录]`：`git clone --depth 1` 或复制；在 `.state/tmp/` 暂存；查符号链接、按 `import` 档 lint；过闸门才 `rename` 进 `packs/`，否则进 `disabled/`；记 manifest、重写 `LIBRARY.md`。
- `catalog [q]` / `get <slug> [子目录]`：目录来自 BundleDex（`https://bundledex.net/api/bundles.json`，缓存 24 小时）；下载进 `downloads/`。`adopt` 过导入闸门后进 `packs/`，不过进 `disabled/`。`drop` 进回收站（保留最近 20 条），`undo`/`restore` 放回 `downloads/`。
- `collect [包名]`：默认 `local-okf`，从 `<库>/local/<包名>` 复制快照进 `packs/`；同源就地覆盖同步；来源不同的同名包拒绝；内容哈希已在库里则报已存在；过导入闸门才启用，否则进 `disabled/`。
- `enable`/`disable`：在 `packs/` 与 `disabled/` 之间移动目录并更新 manifest；不删除。
- `recall [on|off|default on|off]`：会话级开关或全局默认，状态在 `.state/recall.json`；默认关。`recallOn` 与“默认一致”的会话设置不落盘。
- `open [local|downloads|packs|disabled|lib]`：`xdg-open` 打开目录。
- `json`/`show`：面板/脚本用的结构化包与概念列表（`show` 记一条 `activity` open）。

### 4.5 文档入库（`/cobweb ingest`）

- **输入**：`http(s)`（抓取，HTML 转文本）、任意非二进制文件（UTF-8）、`.pdf`（`pdftotext -layout`）、`.docx`（`unzip` 取 `word/document.xml`）、`.pptx`（`unzip` 取 `ppt/slides/slideN.xml` 按页）。目录拒绝；`.pdf/.docx/.pptx` 之外的二进制不转换。
- **目标**：`--out` 或当前产出包（`<库>/local/local-okf/`，可被 `bundleDir` 改）；`--export` 把本地源文件复制到 `<包>/assets/<文件名>`，出处记 `/assets/<文件名>`（只作用于默认路径）；`--title` 覆盖标题。
- **切段**：Markdown 标题分段；无标题的纯文本/网页按空行合并，单换行正文按行/标题切；段上限 2600 字（超过 3900 才强制拆），短于 400 字并入上一段；按句子边界切，不把一句话切开。`splitSections` 返回全文段数 `total`；切段本身不截断，**单次默认至多处理 24 段**（`maxSections`，0/非法回退默认，`Infinity` 不限）。
- **截断与续跑（2026-12-23 加固）**：不再 `.slice(0, maxSections)` 静默丢后半本。状态记录 `total_sections`、`processed`（累计成功段序号）、`failed_sections`、`truncated`、`complete`、`sections_done`（累计成功数），并区分来源 `source_resource` 与引用 `resource`（`--export` 时后者是包内路径，跳过/续跑仍按原始来源认）。只有 `complete === true` 且无失败段、未截断的同 hash 同来源文档才跳过；截断/失败/旧状态（无 `processed`）都续跑：从第一个未处理段开始，之前成功的段保留、失败段重试；旧状态不猜哪些段做过，从第 1 段重跑并升级为新格式。截断/剩余段给 warning（`本次按 maxSections 只处理了 N 段（共 T 段）…再次 ingest 同一文档会从第一个未处理段续跑`），失败段也提示未标记完成。状态写失败会抛错并带 `complete:false`/`state_write_failed`，不会把文档标完成。`--span` 同规则（状态键带 `:span`）。
- **哈希与跳过**：正文 SHA-256 前 16 位；`<localRoot>/ingest.json` 记哈希→`resource`/`source_resource`/`title`/`sections`/`written`/`mode`/`total_sections`/`processed`/`failed_sections`/`truncated`/`complete`/`sections_done`；同哈希同来源且完整无失败才跳过（不调模型）。
- **抽取**：每段一次模型调用（至多一次修复）；宽松 JSON；形状校验失败整批重来；空数组合法；最终没过的段记入 `failures`/`failed_sections`（临时失败重试成功后清掉），可续跑。
- **闸门**（`src/quotes.js` + `src/value.js`）：逐字（无省略号、归一化后 ≥6 字符、连续子串）；覆盖率（汉字字符级 LCS / 非汉字 token 级 LCS；<0.50 FAIL、<0.70 WARN；跨语种降为 `W_LANG_UNVERIFIABLE`）；自足（自指词、句首指代/连接词、变更史词、频率词须在引文、推测引文不能配确定断言；方括号补充给 `W_INFERRED`）；价值过滤（谁说了什么、计划/提议、指代开头）；同文档 token Jaccard 0.75 去重；与在用概念 Jaccard 0.9 近似判重。入库不做模型判重。
- **落盘**：`type` 由 `kind` 映射；`title`；`description` 为去方括号后裁到 120 字；`status: draft`；`generated`；`sources: [{ id: "s1", resource, title }]`；正文为断言 + 脚注；能推导时写 `prior`；不写 `verified`。索引/目录索引从磁盘重建、记日志；`ops/<runId>.json` 本地留引文与操作；`evidence.json` 记概念→引文/出处；`runId` 重放为空操作。
- **`--span`**：每段筛出至多 25 句 60–400 字的候选句（过短/过长与文献综述、作者自述句丢掉）；模型只报句子编号、`kind`、`statement`；引文由代码切；仍过覆盖率与自足；只能得到单句断言。同样受 24 段默认上限约束，截断/失败可续跑。
- **额度**：`callModel` 调用前查日上限、调用后查单次上限；每次调用后 `addUsage` 记入 `usage`；产出在 `<库>/local/` 下时日上限按整库（`local/*`）累计。触发上限后当次及后续调用失败，相关段记 `failures`；之前已接受的断言仍在 `finishIngest` 落盘。
- **命令输出**：`标题 → 出处`、本次处理段数/总段数→新增条数（跳过重复）、新增路径清单、失败段与截断/续跑提示（`sections` 是本次处理数，`sections_total` 是全文段数，`sections_done` 是累计成功数）；笔记投影有写入时追加 `笔记投影 N 条 → …`；入库成功后自动对账笔记（`projections` 含 `notes`）。
- `/cobweb why <路径>`：读当前产出包 `ops/*.json`，打印最近三条匹配引文与断言。
- **通用记忆（0.4.0 首期）**：91 项注册表为 40 implemented / 34 partial / 17 design（80 M/O：31/32/17）；只有 11 个 WIRED 可单独拨（CAP-01/02、STO-01/02、INJ-01/04/05/06/08、LIF-01、WRT-01）；30 项未接线 partial、17 项 design 只读/不生效，其中 12 项本期不做（见 [13](plans/13-memory-switches-v1.md)/[17](plans/17-memory-skill-and-panel-guide.md)）。默认 `manual`（零自动捕获/零自动注入）；无审批瀑布、notices 硬拒绝/持久化；无模型总结捕获/后台/反思；无语义/图/因果；无外部/团队/同步/云/自更新；无条目编辑/硬删/备份恢复/迁移 UI；通用记忆无公开 HTTP/RPC/管理 API，只有 `/memory` 命令、`memory_*` 工具与面板专用 `/okf/net/memory`；`cobweb_*`、`/cobweb`、库/案例行为不变。成品面板不显示内部完成度/账本/首期提示，台账只在 `/memory status --json` 与项目记录；未做真实记忆写入/使用回看与效果对照。
- **模型调用只在 ingest**：每段 1 次 + 每段至多 1 次修复；不做对话摘要、不做入库判重模型调用、不自动摘要案例。

## 5. 模型工具（4 个 cobweb + 2 个一版别名 + 6 个 memory）

`src/cobweb/tools.js` 的 `createCobwebTools` 返回 6 个项目知识网工具定义（4 正名 + 2 别名）；`index.js` 统一包一层可选 `library` 参数（`AsyncLocalStorage` 切库），全部注册。**另有 6 个通用记忆工具**（`memory_search`/`memory_read`/`memory_write`/`memory_forget`/`memory_status`/`memory_review`，`src/memory/tools.js`；见 §5.7），仅在记忆启用且工具组开启时注册。项目网工具**不弹窗、不调模型、不写 `verified`、不签发验收结论**；只写项目，案例/理论只读。`tools/pre-execute` 已移除；`cobweb_*` 以校验 + 锁 + 日志 + 事务代替审批。

统一约束：

- 参数白名单：未知参数 `E_ARGS`；`verified`/`generated` 拒绝（`generated` 工具署名、`verified` 只能人写）；`at` 仅 `cobweb_find` 用作锚点过滤，其它工具传入报 `E_ARGS`（决定时间用 `decided_at`）。`root` 相对会话 `cwd` 解析；`root` 不存在 `E_ROOT`。
- 错误统一为带 `.code`/`.issues` 的 Error，消息首行 `CODE 说明`；WARN 只返回不抛；工具输出是 `[{type:'text', text: JSON.stringify(value)}]`。
- 工具侧 activity：`find`/`show` 记 `activity`（`source:'tool'`），失败只加 note；`check` 不写；`find`/`show`/`check` 的会话绑定 best-effort（`find`/`show` 只绑 session；`check` 仅当 basis 存在时绑 session）。

### 5.1 `cobweb_find`

输入：`query`（主题词；合法 ref 先精确解析；关键词比整句命中高）、`scope`（`all` 默认 / `project` / `case` / `theory`；一版别名 `library`=case+theory、`both`=all）、`top`（**每桶**默认 10、工具夹 1–30；核心 1–200）、`family`（只留 case 桶、精确）、`question_key`（精确；project 只留 Decision、case 只留决定/案例级键、theory 不返回）、`kind`（锚点 kind；project/case 锚点）、`path`、`at`（**只过滤 project 桶**，见下）、`include_inferred`（true 才读 overlay 推断，只进顶层 `inferred`，不进 hits/评分/证据）、`root`。

- **`query` 的引用解析（2026-12-23 修）**：只有明显的已知引用形态才先精确解析——`theory:`/`case:`/`project:`、`cobweb/<rel>`、`cases/<c-id>/case.md`，以及可解析的旧包路径 `<pack>/<rel>`。解析成功且命中即精确返回；语法错（如 `C# async`、`React: hooks`、`node:fs`、`case:not-an-id`、`cobweb/../x.md`）**回退词面检索**并在 `notes` 写「query 不是合法引用，已按词面检索」；语法合法但本机不存在的引用只 note「引用未找到」，**不回退**词面。`cobweb_show` 仍严格：非法/不存在的 ref 报 `E_NODE_ID`/`E_NOT_FOUND`。
- **`path`/`at` 过滤（2026-12-23 新增）**：`path` 匹配项目概念的 `paths` 与锚点 `at` 的路径部分；`at` 只匹配锚点 `at` 的完整值（如 `src/a.js#f`）或路径前缀（如 `src/a.js`、`src/cobweb`）。路径按项目根相对归一（过滤侧与存储侧都去前导 `./`；项目内绝对路径转相对），按目录边界前缀匹配（`src/cobweb` 命中 `src/cobweb/search.js`，不命中 `src/cobwebx`）。`kind`/`at` 必须落在同一个锚点上；`path` 可由概念 `paths` 或锚点路径满足。只影响 project 桶，case/theory 返回空桶；`query` 与 `path`/`at` 组合时先按过滤后的项目候选做词面检索。命中卡片带匹配的 `paths` 与 `anchors`（`{ref, at, kind, note}`），**不返正文**。
- 空 `query` **只在有收窄时**（`scope ≠ all` 或任一过滤，含 `path`/`at`）列清单；否则 `E_EMPTY_QUERY`；`scribe_ask` 别名不支持空 query。
- 返回 `{ ok, query, scope, root, project_id, filters, hits:{ project, case, theory }, totals:{project,case,theory,total}, truncated:{...}, inferred, notes }`；`project_id` 来自 `basis.json`（缺失/损坏时 note 且 project 卡片无 `ref`）。
- 卡片（不返正文）：`kind`（project/case/theory）、`source`、`ref`、`read`（`cobweb/<rel>` 等）、`title`、`type`、`description`、`status`（2026-12-23 新增：project 取 `meta.status`，case 取发现记录，theory 取 `meta.status`；缺则不臆造、给 `null`；`deprecated` 不隐藏）、`trust`、`version`、`matched`（`ref`/`title`/`body`/`question_key`/`anchor`/`filter`）、`score`、`inferred:false`；项目卡片可带 `question_key(s)`/`roles`/`anchors`，带 `path`/`at` 过滤时附匹配的 `paths`/`anchors`；案例卡片带 `pack`/`family`/`question_keys`/`question_key_source`/`anchors`；理论卡片带 `pack`/`prior`/`status`/`version`（digest）。案例按决定/锚点分条（`case:<id>#d1`/`#a1`）；锚点级命中只有锚点 kind 过滤时出现（`kind` 过滤对理论/非匹配桶不返回）。
- 打分：复用 `src/search.js` 的 IDF/覆盖率与同义扩展；索引 title×3、tags×2、description、正文截 2000 字；桶内 score 降序、平手按 ref；`totals` 是截断前数量；无翻页，用过滤收窄。空 `query` + 过滤按稳定顺序（project 按类型序、case 按 case_id→粒度→序号、theory 按 pack→rel）。
- 案例桶含案例级、决定级（`#dN`）与锚点级（`#aN`）卡片；`kind` 过滤只留锚点 kind 匹配的约束（project 只留匹配锚点、case 只留锚点级且 kind 匹配、theory 不返回）；`question_key` 过滤只留项目 Decision、案例决定/案例级键，锚点级不返回；`family` 只留 case 桶；`path`/`at` 只留 project 桶。
- 不判断内容对错；`inferred` 只来自命中对象的 overlay scope（project 当前、case/theory 命中对象）。

### 5.2 `cobweb_show`

输入：`ref`（必填；`project:<pid>[/<rel>[#aN]]`、`theory:<pack>@<digest>/<rel>`、`case:<id>[#dN|#aN]`、`cobweb/<rel>[#aN]`、`cases/<id>/case.md`、`<pack>/<rel>`）、`section`（project 概念/理论：标题或 `L<a>-L<b>`；案例：`overview` 默认 / `failures` / `checks`）、`max_chars`（默认 2000，夹 200–8000；截断会标明）、`include_inferred`（true 才读 overlay 推断，只进 `inferred`）、`root`。

- 返回要点：`ref`/`read`、`kind`（project/project_concept/project_anchor/case/case_decision/case_anchor/theory）、`title`、`trust`、`version`、`content`（切片文本/字段/锚点对象）、`edges`（只含声明证据边：`influences`/`implements`/`superseded_by`，≤12 条，`edges_truncated`）、`inferred`、`issues`/`warnings`、`notes`；`root`/`source` 等。
- 案例只给概览/决定/锚点切片，不返整篇；锚点/决定 `ref` 带 `#aN`/`#dN` 时不能再给 `section`；theory 没有 `overview`（按标题处理），旧 digest 显示当前正文并注明“依据包版本已变（旧决定保留当时版本）”；`blueprints/…` 拒开（`E_NODE_ID`）；URL 不当节点打开（`E_NODE_ID`）。
- 不浏览整库/列清单（用 `cobweb_find` 空 query + 过滤、`/cobweb case list`、`/cobweb lib list`）；只读、不写任何文件。

### 5.3 `cobweb_write`

输入见工具 schema：`path`（必填，cobweb 内 `.md`，不能是 `index.md`/`log.md`/隐藏/`assets/`）、`type`、`title`、`description`、`body`、`paths`、`refs`、`tags`、`sources`、`anchors`、Decision 字段（`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review`）、`status`、`superseded_by`、`if_match`、`remove`、`root`。

- 更新省略字段保留、`[]` 清空、`null` 拒绝；新建必填 `type`/`title`/`description`；返回 `{ ok, project_id, path, rel, created, removed:false, title, type, status, generated, basis_created, basis_updated, if_match, root, web, concepts, counts, gaps, issues, warnings, notes }`（`ok` 来自写后 project scope check）。
- `remove:true`：只接受 `path/root/if_match/library`；**Decision 也可删除**（`removeConcept` 不再拒绝 Decision）；成功返回 `{ removed:true, path, rel, title, if_match, root, web, concepts, counts, gaps, issues, warnings, notes }`；不删 basis 条目。
- **Decision 由 agent 自己拥有**：`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等可原地改写；可删除、可改类型；`deprecated` 可改回；`superseded_by` 可选/可改；日志记字段级变化；`influences` 缺失 `version` 自动钉（`theory`/`case`/外部 `project`；自身 `project:` 留空）；`stable` 无当前有效人确认回到 `draft`（详见 §1.4、§1.9）。
- 校验 FAIL 零落盘；WARN 随结果返回（如 `W_ANCHOR_FRAGMENT_NOT_FOUND`、`W_THEORY_VERSION_STALE`、`W_REF_MISSING`、`W_ALT_NO_EVIDENCE`、`W_INFLUENCE_UNRESOLVED`、`W_PROJECT_UNREGISTERED`、`W_IMPLEMENTS_UNRESOLVED`）；写前严格 YAML 往返失败抛 `E_YAML_ROUNDTRIP`（零落盘），`E_DECISION_REQUIRED` 等属 FAIL。写成功自动建/并入 `basis.json`，best-effort 绑 session+default；`E_CONFLICT` 重读后重写；`E_LOCKED` 重试。**来源边界**：项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源——`cobweb_write` 不强制校验来源，也不新增来源字段。
- 不写案例/理论、不写 overlay/activity、不写 `verified`、不写验收报告。

### 5.4 `cobweb_check`

输入：`root`、`scope`（`project` 默认 / `case` / `all`）、`library`。返回 `{ ok, root, web, scope, checked, concepts, counts, gaps, issues, warnings, basis, data_readiness, notes, project_id? }`；`ok` 只对本 scope 无 FAIL；三个 scope 都全量算 `data_readiness`。只读，不写项目/案例/理论/overlay/activity。详见 §1.10。

### 5.5 别名（只保留一版）

- `scribe_ask`：≈ `cobweb_find({ scope: 'library' })`（只查案例+理论，不加项目桶；默认 `top` 20、1–30；`query` 必填，空 `E_EMPTY_QUERY`）；返回同形 `hits`/`totals`/`truncated`/`notes`，`notes` 提示迁移到 `cobweb_find`；记 `find` activity（`scope:'all'`）。
- `scribe_show`：≈ `cobweb_show`；支持 `ref` 直通或旧 `{slug, file}`（`cases/<x>.md` → 旧案例；其余 → 理论包内路径；`slug` 单独/包摘要/清单不再支持；`ref` 与 `slug/file` 只能给一种；`family` 仅兼容收参不生效）；`notes` 提示迁移；记 `open` activity。
- 别名与新代码并存一版，后续版本退役；新代码用 4 个正名工具。

### 5.6 退役与保留

- 不再注册：`scribe_list`、`scribe_lint`、`scribe_case`、`scribe_build`、`scribe_fill`；6 个验收工具（`scribe_plan`/`scribe_project`/`scribe_report`/`scribe_check`/`scribe_confirm`/`scribe_verify`）不恢复。
- `src/tools/read-tools.js`、`src/tools/write-tools.js`、`src/tools/policy.js` 仍在仓库（旧实现/策略），**未注册、且 `index.js` 不再导入**；`test/cobweb-tools.test.js` 现在只冒烟测试别名（旧 read/write 实现不再注册给模型）。
- `cobweb_link` 第一版不做：推断/个人边由面板 `POST /okf/net/overlay` 与 `/cobweb link|note|pin|unpin` 写入；共享推断写成正常 `Procedure`/`Constraint`/`Decision`，不新增 `Analysis` 类型或平行目录。
- Skill：两个 bundled skill（provider `dsh-cobweb`，rank 600，模型/用户可调用；注册时去 frontmatter）——`skills/cobweb.md`（项目知识网）与 `skills/memory.md`（通用记忆；CTL-09）；`okf.md`/`blueprint.md` 不再存在/注册。frontmatter `metadata.version: "0.4.0"`。

### 5.7 通用记忆工具（0.4.0 首期）

`src/memory/tools.js` 的 `createMemoryTools` 另注册 6 个工具：`memory_search`、`memory_read`、`memory_write`、`memory_forget`、`memory_status`、`memory_review`（`index.js` 在记忆启用时注册；默认 `enabled=true`、`preset=manual`，manual 下不自动捕获/注入）。工具**不能写 `verified`、批准候选、改状态或硬删**；硬删只走人执行的 `/memory purge <id> --yes`。写入受 WRT-01 约束（手动写入可走 direct/candidate；自动/高风险只产 candidate；`memory_write` 的 `mode` 与高风险限制见工具说明与 `skills/memory.md`）；候选通过/忽略只由人确认（`human:<userName>`）。通用记忆存 `$STATE/memory`，与项目 `cobweb/` 分离，不写案例/理论。`/memory status --json` 保留 91 项注册表与 40/34/17 台账；成品面板不显示该台账，只保留总闸/5 预设/11 WIRED 控件/本会话模式/候选与争议/冲突与过期。详见 README、[14](plans/14-memory-first-slice.md)、[15](plans/15-memory-panel.md)、[17](plans/17-memory-skill-and-panel-guide.md)。

## 6. 命令

- `/memory …`：通用记忆命令（与 `memory_*` 同一 service；`help` 为完整清单）：`status [--entries] [--json]`、`list`、`search`、`read`、`add`、`update`、`forget`、`purge <id> --yes`、`handoff`、`on|off`、`preset manual|compat|balanced|okf|full`、`set <id> <value>`、`reset`、`tools <group> on|off`、`mode auto|write-only|off`、`proposals|review [approve|dismiss <id>]`、`audit`、`health`、`budgets`。`approve`/`dismiss`/`purge --yes` 只由人执行；模型不代跑。详见 §5.7 与 `skills/memory.md`。
- `/cobweb`（默认 `status`）实际子命令：`lint`、`ask`、`eval`、`map`、`status`、`lib`、`viz`、`ingest`、`verify`、`why`、`project`、`case`、`link`、`note`、`pin`、`unpin`。**没有 `run`**。

- `/cobweb ingest <文件|网址> [--span] [--export] [--title 名字] [--out 目录]`：见 §4.5；单次默认至多 24 段，截断/失败显式记录并提示，再次 ingest 同文档从第一个未处理段续跑；成功后可自动投影笔记。
- `/cobweb ask <主题>`：库词面翻库（只扫 `packs/`）；记 `influence.jsonl` + `activity.jsonl`（`search`，source command）；输出 `实测/先验·档案` 标签。
- `/cobweb eval [--verbose|--baseline]`：固定 36 题检索评测（见 §11）。
- `/cobweb map`：重建库地图文件（`<插件父目录>/.state/library-map.txt`）；不刷新本次运行提示词段。
- `/cobweb lint [deliver]`、`/cobweb verify <路径>`、`/cobweb why <路径>`：见 §4。
- `/cobweb viz [包名|cobweb|produce] [--out 文件]`：有 web 宿主且无 `--out` 时返回同源 URL（库内包用 slug；本地产出/项目知识网用内存登记键）；否则写自包含 HTML（默认 `local/.scribe/local-okf/viz.html`、`.state/viz/<slug>.html`、`.state/viz/<项目名>-cobweb.html`）；不往项目目录写渲染产物。
- `/cobweb lib …`：见 §4.4。
- `/cobweb project init|status|list|use`：`init` 生成/更新 `basis.json`（`--name`、`--id`），缺索引时建空索引，绑定会话+默认+登记（无会话 id 仅更新默认）；**`init` 先 `mkdir` 项目网目录，再在 `withBundleLock(<cobwebDir>)` 内执行 `initBasis` + 缺索引时 `rebuildIndexes`**——与 `cobweb_write` 同一把项目写锁（外部租约占用时 `E_LOCKED` 且不写 basis/index；与 write 并发时排队、最终一致）。`status` 读 basis + `checkWeb(project, withReadiness)`，输出依据计数/公开字段/对账 WARN；`list` 列登记项目（`--root` 等参数）；`use <p-…|路径>` 解析可达项目并写 session/default/registry；`--root <根>` 覆盖根。**没有项目复盘子命令**（原项目复盘命令与模块已随代码减法移除，hint 不再列出）。**不自动建 basis**（`status` 缺 basis 只提示 `W_BASIS_MISSING`）。
- `/cobweb case list|check|freeze|add|verify`：见 §2.5；`freeze` 复制快照（拒绝符号链接源），`add` 只登记外部目录，`verify` 人确认库内新式案例（追加 human verified、`draft→stable`、写案例 log；旧式/外部只读；不是验收）。
- `/cobweb link <from> <to> [--kind related|aligns_with] [--note …] [--evidence …]`、`/cobweb note <ref> <文本…>`、`/cobweb pin|unpin <ref>`：只写用户级 overlay（`by: human:<userName>`），不改项目/证据/basis、不记 activity；scope 由当前项目或 `case:`/`theory:` 端推导，找不到 `E_ARGS`。
- `/blueprint`（默认 `lint`）：**只留 `lint [包]`**（调 `tools/blueprint/lint.mjs`）；`build`/`fill`/`case` 返回“已下线”错误；未知子命令报错。

## 7. 面板（`client.js`）

> **2026-12-26 当前实现（0.4.0，以 README 与 [16](plans/16-two-page-web-ui.md)、[17](plans/17-memory-skill-and-panel-guide.md) 为准）：** 面板已从五页（后短暂六页）整合为两页——**蛛网**（默认；按需 ego 图 + 按需搜索 + 只读 `/okf/entry` 详情）与**设置**（记忆/知识库/项目，默认记忆）；设置 → 记忆走专用 `GET/POST /okf/net/memory`，保留总闸、5 预设、11 WIRED 控件、本会话模式、候选通过/忽略与冲突/过期只读卡，**不显示**内部完成度/覆盖会计、pending 清单、方法实现状态/来源或首期提示（台账留在 `/memory status --json`）。旧六页组件已按 P0-A 删除。**2026-12-27 未发版：** 设置 → 记忆面板改为书面方法名/选项中文标签/每项一句说明，预设取舍与状态/重置折叠、暂不可用选项折叠（[18](plans/18-memory-panel-copy-and-disclosure.md)）；蛛网页按容器宽 < 600px 自适应为关系列表 + 1–2 层，全宽/全屏为关系图 + 1–4 层，推断/个人边与路径/边清单/手工补边收进「高级关系与边类型」（[19](plans/19-spider-web-adaptive-disclosure.md)）；中英 README 按 0.n.x 整体重构规则重写（[20](plans/20-readme-restructure.md)、[README 维护规则](../cobweb/procedures/readme-minor-release.md)）。本节以下的五页与各页描述是 2026-12-19 的实现记录，保留作历史。

单文件手写浏览器模块（`window.__ModuleLoader__.load` + `factory(require)` + `React.createElement`；无 JSX/无构建），P0-A 后约 4.4k 行。宿主注入 `['slots','sidebarRight','sidebarRightTabs','locale']`；注册右侧面板标签、会话视图 `conversation.view`（`scribe-knowledge`，全宽原生页）、输入框 chip；**旧 iframe 仪表盘与旧三栏已移除；客户端不再引用 `/okf/dash`**。

- **五页**：`项目`（橙/可写）/ `案例`（绿/只读）/ `理论`（蓝/只读）/ `检索` / `关系`；`PAGES` 与三色 `net-dot-*`/`net-bar-*`/`role` 令牌固定；图例常驻。
- **项目优先**：初始视图 `project`；有当前项目直接落项目页；无当前项目显示选择器/建网卡（`/cobweb project init` 提示），案例/理论/检索/关系照常可用。面板的显式项目选择存 `sessionStorage`（`cobweb:project:<sessionId>`）并随请求带 `?project=`；`localStorage` 记上次项目；服务端解析 `explicit > session binding > default`，**失效即 stale 不回落**，面板提示“当前项目不可用 + 原因 + 改用会话绑定/重选”。当前项目/候选项目/绑定来自 `/okf/net/state`。
- **项目页**：项目头（名称/根/来源/落盘状态/公开字段/最后更新）、决策时间线（`question_key`、`options`/`choice`/`why`、影响 role/effect/evidence/counterfactual、备选/结果与复盘可选记录；未记录显示“未记录”，**项目 Decision 卡片不再挂“未复盘”警告标签**）、方法与锚点（锚点 `at`、切片、`implements`、失效提示）、依据（声明采纳 vs 查阅分栏；`influence` 版本态：stale/missing 提示旧决定保留当时版本；overlay 推断单独开关）、数据就绪度（缺项可展开）、健康/对账/过期、最近活动、以及对 agent 的“评估并更新”提示词（复制给会话，不自动调模型、不生成验收/评分；提示词让 agent 写自己的判断、可修订/删除/改类型，并说明用户消息不是项目来源）。
- **案例页**：列表/筛选/详情（概览、问题与决定、失败、checks、锚点切片、同问题/相邻问题、声明 vs 推断 question_key、overlay 推断、只读标记）；`#dN`/`#aN` 展开；“在关系页看”跳转。
- **理论页**：包/概念索引、role 计数入口、详情（正文/出处/信任/`pack@digest`/被采纳 decision 的角色与时间线/相关概念）、旧 digest stale 提示、overlay 推断开关；**库管理**折叠在理论页，走 `/okf/lib`（状态/展示/动作/体检/检索评测/目录/目录下载/召回/库切换），不再走命令总线。
- **检索页**：统一检索 `/okf/net/search`；范围 `all/project/case/theory`，过滤 `pack/family/question_key/anchor_kind/role`（AND，候选内收窄）；同 `question_key` 分组并排；不显示 score；显示匹配方式/锚点/信任/版本；空结果与 OOV 提示；只读。结果区固定显示词面边界：检索只做词面匹配，不判断因果/翻转/优劣，结果多不等于有证据，未记录不编造（`search.lexicalNote`，2026-12-19 走查后加）。
- **关系页（M2）**：`/okf/net/graph` 的**根 ego 派生视图**（不是第四种存储；无全局力导向图）；根（当前项目/案例/理论/包 + 自定义根）、深度 1–4（默认 2）、边开关 `证据/引用·导航/推断/个人`（默认只开证据）、节点展开（锚点/案例决定/锚点）、`edges`/`nodes` 截断提示（80 节点/160 边上限）、分层列表 + SVG 图 + 边清单（键盘/读屏路径）、节点/边详情（证据、作者、时间、overlay scope）、`from`/`to` 路径、overlay 加边/删边（`aligns_with` 必须填证据，`related` 可个人；只写 `$STATE/overlay/`；`by` 服务端填 `human:local`）；锚点片段与案例展开；`same_question` 边只在打开引用/导航边时出现。
- **关系页限制**：`role`/`question_key` 服务端支持过滤（`/okf/net/graph` 参数已接），**关系页 UI 未放这两个控件**；检索页有 `role`/`question_key` 过滤。未做全局力导向、`derived_from` 边、时间线回放；不做“自动更好/排名”。
- **locale 与令牌**：可读文案全部进 `zh`/`en` 同键字典（数据内容如标题、正文、`question_key`、role 原值不翻译）；`ctx.locale.register('dsh-cobweb', {zh,en})` + `bind`，缺失回退中文；样式只用 `--sb-*` 语义令牌，`/okf/tokens.css` 与独立页共用；当前态由 `aria-selected`/`aria-current`/`aria-pressed`/`aria-expanded` 驱动。
- **数据通道**：`/okf/net/*`（带 `x-scribe: 1`；只读 + POST overlay）与 `/okf/lib/*`（库管理；库切换/动作/体检/评测）；不调用命令总线、不自动调模型、不写项目/案例/理论（面板无项目写入动作，写只经工具/命令/overlay）。
- **刷新失败可见 / busy / 键盘焦点（2026-12-23 修）**：
  - 旧数据保留：任一 `useNet` 处于 `error` 且已有 `data` 时，不退回整块 `ErrorState`/`Loading`，而是保留旧数据并在顶部显示 `StaleError`（`role="alert"`，文案 `state.staleData` 说明正在显示旧数据 + `common.retry` 重试按钮，`scope` 标明来源：`/okf/net/state`、各页、`/okf/lib`、`search` 等）；无数据时才整块错误。检索失败也保留上一次结果（不再 `setRes(null)`），在旧结果上方给可重试 alert。
  - busy 可见：刷新中 root `aria-busy` + 头部 `net-busy` 小状态文字（`role="status"`、`state.refreshing`），各页/搜索/关系/理论/案例/项目 `aria-busy` 与 `BusyLine` 小字；不阻塞操作、不丢旧数据。
  - roving tablist：`goPage(next, { focus: 'tab' })` 把焦点目标设为 `net-tab-<id>`，单一 focus effect 渲染后聚焦；键盘 ←/→/Home/End 切换后焦点落在新 tab，不再被页标题 effect 抢走；鼠标点击 tab / 页内跳转仍默认聚焦页标题（`net-page-title-<id>`）；Esc 关详情；`role=tabpanel`、`aria-selected`/`tabIndex` 同一布尔。
  - 回归断言：`test/client-wiring.test.js`（静态 + 轻量 vm：`StaleError`/`BusyLine`、各 scope 覆盖、旧数据同一对象保留、键盘焦点落新 tab 且全程不聚焦标题、鼠标点击仍聚焦标题）。
- **右栏滚动与窄栏（2026-12-19 修，用户反馈）**：宿主右侧栏 `.tabBody` 是 `height:100%;overflow:hidden`；`NetApp layout="panel"` 原来没有自己的滚动容器，内容被裁到首屏（顶部“知识网络”全宽视图因宿主 `.scrollBody` 可滚，所以有滚动条）。修法：`.net-app[data-layout="panel"]` 设 `flex:1 1 auto;height:100%;min-height:0;overflow-y:auto;overflow-x:auto;overscroll-behavior:contain`，`.net-head` 的 sticky 顶位改为 `calc(-1 * var(--sb-pad))` 贴滚动口；full 布局不套该规则、仍由宿主滚。同步修窄栏两个实测溢出：关系页加边表单 `grid-template-columns:minmax(0,1fr)` + 控件 `min-width:0`（`select` 最长 option 曾把表单撑到 971px），提示词兜底框 `max-width:100%`（720px 宽在 592px 容器里越过左缘）。clean-boot 3081 复测：五页均可滚到底（项目 5851/719、案例 932/719、关系 2816/719，滚动条宽 5px），项目页滚动 1200px 后头部在 y=38 贴住；图页/提示词无横向溢出。回归断言在 `test/client-wiring.test.js`。
- **走查现状（2026-12-19）**：AI 走查已做——lead 脚本化 `lead-walkthrough.md` + reviewer-a/b 独立 AI 评审（`docs/plans/eval/runs/walkthrough-20261219/`），并按发现修复：代码符号锚点窗口（`anchors.js` `rangeLine` + `sliceOf` 行号）、去掉死的“展开更多”（改只读“已截断”）、`anchorKind.*`/`case.detail.noCites` 字典、`shortSha` 取哈希前 8 位、未核实 `确认早于生成`、同问题过滤本案例案例级条目、新试点改名“（冻结试点）”、项目卡“依据案例”、`AgentAsk`“显示提示词”（当时的提示词第 5 条“不要原地改写”已在 2026-12-23 去用户化时改为“Decision 是 agent 自己的判断、可修订/删除/改类型，用户消息不是项目来源…”）、检索词面边界说明；2026-12-19 深夜又修右侧栏无滚动条（panel 布局 `.net-app` 自滚 + sticky 头贴口）与窄栏加边表单/提示词兜底框溢出。**clean-boot 复核**：另起 `dsh web --port 3081` 验证当前客户端与上述修复（锚点 L46–L76 / L1982–L2012 含 `cobweb:map`、检索边界说明、VB6 短哈希 `9bc4ce72…` 与文件一致、`确认早于生成`、旧案例不再列自身、`显示提示词` 含 superseded_by；右栏五页可滚到底、图页加边表单/提示词不越界），验证后停掉；**2026-12-20 00:14 已重启 3080**：只加载 `dsh-cobweb` 新客户端（`rev=822d3d26a1cc`），现场验证右栏滚动修复（面板 `647×719`、内容 `5851`、滚动条 5px、项目/案例/理论/检索/关系五页可滚到底）；3081 干净启动验证同一客户端。**真人 2–3 名独立 W1–W8 未做**，H4 未判定。仍存：历史决定标题“3 个工具”无历史/前向链接；检索把 `panel.view_structure` 锚点归到 `panel.audit_validity`；未核实完整原因面板；多项目切换/关系页 overlay 写。`client.js` 的测试覆盖是接线/静态断言与 `/okf/net` 契约测试，不等于界面可用性。

## 8. HTTP 路由（`ctx.inject(['webServer'])`）

| 路径 | 说明 |
|---|---|
| `/okf/entry`（exact resource） | 2026-12-26 新增只读条目 HTML 页：`GET/HEAD ?ref=…&project=…&library=…&theme=…`；支持 `project`（总览/概念/决定/锚点）、`case`（`#dN`/`#aN`）、`theory`（`@digest/<rel>`）三类 ref；安全 Markdown、严格 CSP、400/404 友好 HTML、POST 405 + `allow: GET, HEAD`；**不需要 `x-scribe`、不记 activity、不写文件**。实现与边界见 [16](plans/16-two-page-web-ui.md) 与 `src/net/entry.js`。 |
| `/okf/net`（前缀，**raw handler**） | 注册为 `webServer.register({ kind: 'prefix', path: '/okf/net', handler: createNetHttpHandler(netHandler) })`（2026-12-23 改；此前是 resource，宿主只答 GET/HEAD，POST 会被提前 405，导致 overlay 写不可达）。`createNetHttpHandler` 把 `IncomingMessage → Fetch Request → Response` 写回 `res`；`GET`/`HEAD` 只读端点 `''`（服务信息）、`state`、`project`、`case?ref=`、`theory`（`?pack=` 或 `?ref=`）、`search`、`graph`、`anchor?ref=`（HEAD 无响应体）；`POST /okf/net/overlay` 唯一写入口（只接受 `application/json`、`E_CONTENT_TYPE` 校验；只读端点 POST → 405 `E_METHOD`；其它方法 405）；全部要求 `x-scribe: 1`（缺 403 `E_FORBIDDEN`）；请求体上限 16KB（适配层最多保留 cap+1 字节、其余排空不缓存；超限 `E_BODY_TOO_LARGE` 400）；错误 `{schema, ok:false, as_of, error:{code,message,detail?}}`（不回堆栈）；`?library=` 走 `withLibrary` 切库；详情端点（case/theory/anchor/search）记 activity（source panel），state/project/graph 不记 |
| `/okf/net/memory`（`/okf/net` 内） | 记忆面板专用子集：`GET /okf/net/memory?session=…&cwd=…` 返回 `status`/`controls{methods,presets,sessionModes}`/`review`；方法项 `{id,name,value,enabled,source,pending,control}`（11 项），**不下发** `implemented/partialMethods/designMethods/wiredMethods/wiredNote/knw`，`notices` 过滤首期偏差；`POST /okf/net/memory` 承载总闸/预设/会话模式/单方法保存/候选通过或忽略（`x-scribe: 1`、16KB、actor 服务端固定 `human:<userName>`）；`/memory status --json` 仍保留完整 91 项台账。实现/测试见 `src/memory/panel.js`、`test/memory-panel.test.js`、[17 §6](plans/17-memory-skill-and-panel-guide.md)。 |
| `/okf/lib`（前缀） | `state`（默认）、`show`、`catalog`、`ask`、`concept`、`eval`、`dashboard`、`check`、`act`；未知路径 404；写动作（`act`：`enable`、`disable`、`adopt`、`drop`、`restore`、`notes`、`collect`、`get`、`add-git`、`open`、`recall`）缺 `x-scribe: 1` 回 403；**`ask`/`concept`/`eval` 虽走 GET，但会写账本（`influence.jsonl`）或做全库扫描，2026-12-23 起也要求 `x-scribe: 1`（无头 403 且不落账）**；`dashboard` 仍返回旧仪表盘数据（客户端不再用） |
| `/okf/dash` | **deprecated，保留一版**：旧仪表盘（库构成 + 本会话时间线/翻库/召回）；客户端不再引用，路由与 `viewer/dash.*` 下一版再删；带 sandbox CSP |
| `/okf/viz`（前缀） | 包名或内存登记键；带 `?library=`；带 sandbox CSP |
| `/okf/sample` | 可选示例（`examples/agent-engineering` 存在时）；仓库/精简发布不带示例时 404 |
| `/okf/tokens.css` | 设计令牌（`viewer/tokens.css`） |

- 未注册：`/okf/lib/report`、`/project`、`/artifact`、`/export`、`/watch`、`/confirm`、`/distill*`、`/budget`。**2026-12-23** 删除了 `index.js` 的死 report 代码：`reportCore`/`reportHttp`/`readNodeBody` 及只为其用的导入 `createAutoRunner`/`planSegments`/`writeOffice` 已移除。仍保留：`runOnce`（无调用点）与 `runPipeline` 导入；`scanBlueprints`/`parseCase` 仍被 `/okf/lib/show` 用来展示库里的蓝图/案例（库管理页仍走该路由）；`src/tools/*`、`tools/blueprint/*` 未接线脚本仍在仓库。
- `/okf/net` 参数与返回字段细节见 `docs/plans/05-panel.md` 与 `test/net-api.test.js`；响应统一 JSON（`cache-control: no-store`、`nosniff`）。

## 9. 状态文件

| 路径 | 内容 |
|---|---|
| `<项目根>/cobweb/` | 项目知识网本体（概念、`index.md`、`log.md`、`assets/`）；`basis.json` 是唯一的非概念保留文件；无隐藏状态、无 overlay/activity |
| `<state>/projects.json` | 项目 registry（`project_id`、`name`、`roots`、`last_used_at`）；可重建缓存 |
| `<state>/bindings.json` | 会话→项目、默认项目（存 `project_id` + `root`） |
| `<state>/cases.json` | 外部案例注册（root 列表） |
| `<state>/overlay/<kind>-<id>.json` | 用户级 overlay（project/case/theory 分片；边、笔记、置顶） |
| `<state>/activity.jsonl` / `activity.1.jsonl` | 新账本：查阅记录（find/open/search；2 MiB 滚动一份旧档） |
| `<库>/.state/` | `manifest.json`、`recall.json`、`catalog.json`、`influence.jsonl`（旧账本：recall/ask/open）、`trash/`、`tmp/`、`locks/`（ingest 锁）、`viz/`、`budget.json`（若有） |
| `<库>/local/.scribe/local-okf/` | `ingest.json`、`evidence.json`、`ops/<runId>.json` |
| `<库>/notes/.scribe/notes-<哈希>.json` | 冷热对账记录 |
| `<库>/packs/.scribe/` | `vectors/`、`models/`、`<包>/slot-index.json`（包外状态） |
| `<库>/cases/` | 新式案例包 `<id>/` 与 `annotations.json` |
| `<插件父目录>/.state/library-map.txt` | 库地图文本 |
| 锁文件 | 默认 `<系统临时目录>/dsh-cobweb-locks/<sha1(目录)[:16]>.lock`（cobweb 写与状态写）；ingest 用 `<库>/.state/locks` |

- `<state>` = `$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`。
- `influence.jsonl` 记库侧 `recall`/`ask`（source command/panel/cli）/`open`；`activity.jsonl` 记 cobweb/网络查阅（tool/panel/command）；`distill` 事件只可能来自已不接线的遗留 `runOnce`。

## 10. 配置（`cordis.patch.yml` → `DEFAULTS`）

| 键 | 默认 | 说明 |
|---|---|---|
| `bundleDir` | `''` | 空 = `<库>/local/local-okf`；相对路径按会话 cwd 解析 |
| `libraryDir` | `''` | 空 = `~/okf-lib`；命令与提示词段的默认库 |
| `libraries` | 未设置 | 多库列表（路径或 `{id,name,path}`），与登记文件取并集；不在 `DEFAULTS`/`cordis.patch.yml` 里，由 `normalizeLibraries` 读取 |
| `cobwebDir` | `cobweb` | 项目知识网目录；必须是项目内相对路径，否则配置校验抛错。2026-12-23 起 `project:` 节点/影响/锚点解析与 `basis`/就绪度/每轮地图都按 `ctx.webDir` 走（`buildResolveCtx` 透传；`anchors.js` 的 `projectTargetFor`/`resolveProjectTarget` 不再硬编码 `cobweb`） |
| `cobwebRecall` | `true` | 是否注入每轮项目地图 |
| `cobwebTokens` | `200` | 项目地图预算；`<60` 退回 200，`>2000` 截到 2000 |
| `provider` / `model` | `deepseek-account` / `deepseek-flash` | ingest 调用的模型；需与 profile 默认模型一致 |
| `maxTokensPerRun` | `50000` | 单次运行上限；`0` 不限 |
| `maxTokensPerDay` | `100000` | 日上限；`0` 不限；产出在 `<库>/local/` 下时按整库算 |
| `userName` | `owner` | `/cobweb verify`、`/cobweb case verify` 与 overlay 命令写 `human:<userName>`（`case verify --by human:<id>` 可覆盖）；HTTP overlay 由服务端固定 `human:local` |
| `map` | `true` | 注入全局库地图 |
| `subagentHints` | `true` | 子 agent 定向提示 |
| `projections` | `["okf","notes"]` | 输出层；只接受 `okf` / `notes` |
| `notesDir` | `notes` | 相对库根；启动时若为相对路径会拼到启动库上 |
| `auto` / `idleMinutes` | `false` / `10` | 仍被 `readConfig` 解析、`cordis.patch.yml` 仍带旧注释，但**没有接线**；无效果 |
| `allowAssistant` / `includeUserClaims` / `maxInputTokens` / `contextTurns` / `maxClaims` | 各自默认 | 只喂给已不接线的遗留 `src/pipeline.js`；当前无效果 |

- 环境变量：`DSH_COBWEB_STATE_DIR`、`XDG_STATE_HOME`（状态目录）；`DSH_COBWEB_LIBS`（库登记文件）；`DSH_OKF_LIB`（ask CLI 默认库）；`DSH_SESSION_ID`（CLI 归因）；`DSH_COBWEB_EMBED_DIR` / `DSH_COBWEB_MODEL_DIR`（语义检索模型/嵌入）；`DSH_COBWEB_EMBED_DIR` 也用于查找可选依赖。
- 版本号：`src/cobweb/web.js` 的 `PLUGIN_VERSION` 从 `package.json` 动态读取（回退 `0.4.0`）；`src/prompts.js` 的 `PRODUCER` 同样动态读取（回退 `0.4.0`）——两者必须与 `package.json` 一致（测试 `apply.test.js`/`prompts.test.js` 断言）。

## 11. 测试与验证现状

- **测试命令**：`npm test` = `node --test test/*.test.js`；**2026-12-26 0.4.0 工作区**：**92 个测试文件、808 个测试**，实跑 **808 pass / 0 fail / 0 skip**（约 44s；机器负载不同会有差异）。发布仓库（缺 `examples/`、`research/` 夹具）实跑 **805 pass / 3 skip / 0 fail**（共 808；见 `CHANGELOG.md` 的发布验证）。历史：2026-12-23 去用户化后 81 文件 / 706；加固轮 708/708；2026-12-19 77 文件 / 658；更名 + `case freeze/add` 后 657/657；22:30 迁移后 656/656；22:21 曾因 `src/prompts.js` 硬编码 `0.2.1` 而 654/656。不要为过测试改数据。
- 分组计数（2026-12-26 全量实跑 92 文件 / 808 项；2026-12-23 为 81 / 706）：新增 10 个 `test/memory-*.test.js`（catalog、implemented-labels、inject-capture、panel、relations、service、skill、store、tools-command、wiring）与 `test/entry-page.test.js`；两页面板/入口/按需加载改写 `test/client-wiring.test.js`（22 项）与 `test/glue-web.test.js`；`test/network-*.test.js`、`test/net-api.test.js`、`test/cobweb-*.test.js` 与 `test/{core,cases-ingest,integration,retrieval-memory}-hardening.test.js` 保留。覆盖：YAML URL 引号与写前往返（`E_YAML_ROUNDTRIP`）、锁 canonical/符号链接别名/过期 takeover 门/双进程竞争、Decision 可原地修订/删除/改类型与字段级日志、`influences` 自动钉（自身 project 不钉、外部 project/theory/case 钉）、`stable` 与 `tierOf` 一致、`/okf/net` raw handler 真实 POST/HEAD、`/okf/lib` `ask`/`concept`/`eval` 动作头、`project init` 锁内与并发、`case verify`、纯案例库、`freeze` 符号链接拒绝、`cobwebDir`、ingest 截断/失败续跑、`find` path/at 与 status、每轮相关/置顶切片、面板旧数据错误/busy/键盘焦点；`cobweb-tools` 的 skill 断言覆盖“Decision 可修订/删除 + 用户消息不是项目来源”；`client-wiring` 覆盖两页/按需/入口链接/设置子区与项目 prompt、无“未复盘”警告标签与 case 标签保留；`memory-*` 覆盖 91 项注册表/展示形状、5 预设、11 WIRED 真实生效、store/注入/捕获/候选/人确认、`/okf/net/memory` GET/POST P0-C 形状、成品面板无会计/首期文案与 `memory` skill；`entry-page` 覆盖三类 ref/锚点/转义/CSP/404/405。
- 测试全绿只证明行为断言，不是内容正确或效果证明；`check` 全绿同理。
- **只读检查实测**（2026-12-19 22:21 迁移前 / 22:30 迁移完成后，未改库/数据）：
  - `checkWeb(scope: project)`：迁移后 `ok:true`、27 概念、5 决策、0 WARN、`gaps:[]`；迁移前 `ok:true`、25 概念、5 WARN（4 `W_DECISION_INCOMPLETE` + `W_BASIS_MISSING`）。
  - **2026-12-23 去用户化后复测**：`checkWeb(scope: project)` `ok:true`、**29 概念 / 6 决策 / 6 约束**、0 WARN、`gaps:[]`；`cobweb_check` 的 `counts` 为 Overview 1 / Architecture 1 / Element 5 / Interface 6 / Procedure 4 / Constraint 6 / Decision 6（删除 `constraints/long-cycle-ownership.md` 后；2026-12-20 曾为 30 概念 / 6 决策 / 7 约束）。`checkWeb(scope: case)` 仍 13 WARN（旧案例 6+2+5）；`all` = project + case（29 概念、13 WARN）。注：`/cobweb project` 注册表是本地缓存；若 registry 缺失，`strategic-evidence-2026-12-20.md` 的自身 project ref 会报一条 `W_PROJECT_UNREGISTERED`，用 `/cobweb project init`/`use` 或恢复 registry 即消失（不是概念错误）。
  - `checkCases` / `checkWeb(scope: case)`：`ok:true`（无 FAIL）、13 WARN = 6 `W_DECISION_INCOMPLETE` + 2 `W_CASE_VERIFY_STALE` + 5 `W_INDEX_TRUST_STALE`；`all` = project + case 合并（迁移后 27 概念、13 WARN；迁移前 18）。
  - 数据就绪度：迁移后数字见 §1.10、§2.4（22:30）；旧 12 案例 `validateCase` 0 issues；annotations 0 issues；13 案例发现 0 issues。
  - 检索评测（`/cobweb eval`，只读）：36 题、当前库 `docs 3166`、feasible 26、失效 10、Top5 16（未跑 `--baseline`/`--verbose` 对比；只量词面排名，不是 agent 效果）。
  - 内容未判：以上只是结构/数据统计，不判断内容正确；`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（上一轮实测）是“审计全绿≠可用”的反例。
- **评测现状**：`docs/plans/eval/` 任务集（T01–T12）、模板、运行记录：
  - 基线：`runs/baseline-20261219/answers.md`（旧快照/25 概念/旧 10 工具/无 sidecar；直接读文件；T11/T12 只说明）。网络：`runs/network-20261219/{answers,tool-log,mutations}.md`（新快照/27 概念/4 工具+2 别名/sidecar/新案例；实际用 find/show/check/write；T11/T12 在副本与沙箱探针）。副本为盲答删除了 `test/`/`evals/`，导致 35 个 `E_PATH_MISSING`（已知偏差，不是真实仓库状态）。
  - 盲评：`runs/judge-20261219/report.md`（A=基线、B=网络；判读时匿名；逐题 E 表 + H1–H3）。**H1-理论 0/4 未观察到、H1-项目约束差异化 0/4；H2 干净差分 2/4（T05、T08）边缘触线；H3 成本已事后提取（网络组 21.19M vs 基线 11.96M totalTokens、92 vs 67 次模型调用、164 vs 114 次工具调用、10m15s vs 7m24s；网络更贵，单次非受控）；引用 0 缺失、反向改/编造 0；H4 未判定。**
  - 关键实测发现（2026-12-19 当时）：`if_match` 错 → `E_CONFLICT` 有效；缺 `counterfactual`/`evidence` 的 `decisive` 被 `E_DECISIVE_*` 拒；但**工具只校形状**——占位 counterfactual/`outcome:{observed:"有效"}` 可通过；原地改写旧决定仅 `W_DECISION_CHANGED`（WARN）仍写入且会留正文/字段矛盾、`check` 不报 FAIL（T11 探针，已备份恢复）。2026-12-23 同日曾把 Decision 定义字段改成不可原地改、并短暂加过项目复盘命令，随后按“项目记忆只记 agent 自己的判断与产物”撤销：**当前 Decision 可原地修订/删除/改类型，字段级变化记日志；`outcome`/`review` 是可选记录；没有项目复盘命令**；占位证据/反事实仍能通过（工具只校形状）。历史 T11 观测保留在 `runs/network-20261219/mutations.md`；边界见 `cobweb/constraints/provenance-and-trust.md` 第 10–11 条。**不把字段齐全/ok 当内容为真。**
  - 面板走查：2026-12-19 做了 lead 脚本化 + 2 名独立 AI 评审的 live 走查（`runs/walkthrough-20261219/`：`lead-walkthrough.md`、`reviewer-a.md`、`reviewer-b.md`）；**真人 2–3 名独立评审（至少 1 名新人）未做**，H4 未判定。AI 走查发现并修复：锚点片段错位/假“展开更多”、短哈希错位、`case.detail.noCites`/`anchorKind.*` 原始 key、未核实原因不显示、同问题列自身、同名“侧栏与仪表盘”新案例改名、复制失败无可选文本、检索词面边界提示；2026-12-19 深夜补修右侧栏无滚动条与窄栏加边表单/提示词兜底框溢出；clean-boot（3081）复核通过；live 3080 已于 2026-12-20 00:14 重启，新客户端与右栏滚动修复现场验证。仍存：历史决策标题“+ 3 个工具”无历史/前向链接；检索锚点回落归组。H1–H4 不能据 check/测试全绿或 AI 走查宣称效果；H1 的「理论翻转」叙事没有证据支持。
- **未做的验证**：真人 2–3 名独立 GUI 走查 W1–W8（AI 走查已做但不替代）、成本对照的受控重复（本次已从会话日志事后提取单次 token/调用/墙钟，见 `runs/cost-20261219.md`；未按题拆分/未重复/未统一快照）、语义/多库/大规模性能基准、跨机器 clone/zip 后的 ID 稳定性实测（算法有测试，未见真实跨机数据）、`/cobweb` 各命令交互式端到端（命令/工具/HTTP 由单测与集成测试覆盖）。

## 12. 边界、已知取舍与未完成

- **不设计验收**：没有验收门、报告、签字、评分卡、项目流程、AI 签；`cobweb_check`/`/cobweb case check`/`/cobweb lint` 的 `ok`/无 FAIL 只表示结构层面，**不是内容通过**，也不能当效果证明。测试全绿同理。
- **工具只校形状，不校真假**：`decisive` 只校验 `counterfactual`/`evidence` 非空，`outcome.observed` 只校验非空；占位反事实/证据与没有观测的 `outcome:{observed:"有效"}` 仍能写入（2026-12-19 T11/T12 实测；见 `runs/network-20261219/mutations.md`、`runs/judge-20261219/report.md`）。**Decision 由 agent 自己拥有（2026-12-23 定稿）**：可原地修订、删除或改类型；`deprecated` 可改回；`superseded_by` 可选/可改；字段级变化记日志；`outcome`/`review` 是可选记录，不设复盘/验收流程。新建决定 + 旧决定 `deprecated`/`superseded_by`（先建新、再改旧；`superseded_by` 目标不存在会 `E_SUPERSEDED_BY`）仍可用，但不是唯一做法。历史 T11 观测的 `W_DECISION_CHANGED` 只警告及同日短暂的不可变/复盘方案都不再成立；详见 `cobweb/constraints/provenance-and-trust.md` 第 10–11 条。
- **不做对话蒸馏**：`/cobweb run`、默认 `run` 子命令、空闲自动触发、`/okf/lib/distill*`、`/okf/lib/budget`、面板蒸馏/额度控件、`liveAgents` 均未注册/未接线；`src/pipeline.js`、`src/autotrigger.js`、`src/segment.js`、`src/session.js` 等仍在仓库（模块级测试仍可跑），`index.js` 仍导入 `runPipeline`、保留 `runOnce` 定义（无调用点、无自动触发监听）；`reportCore`/`reportHttp`/`readNodeBody` 及只为其用的 `createAutoRunner`/`planSegments`/`writeOffice` 导入已在 2026-12-23 删除。`tools/blueprint/` 下除 `lint.mjs` 外的旧脚本仍在仓库/tarball。
- **模型调用只在 ingest**：每段 1 次 + 每段至多 1 次修复；`--span` 同；单次默认至多 24 段，超限/失败显式记录并可从第一个未处理段续跑；不做对话摘要、不做入库判重模型调用、不自动摘要案例。
- **案例**：`freeze`/`add`/`verify` 已实现（`src/cobweb/freeze.js`、`src/cobweb/case-verify.js`；冻结复制/登记/人工确认；`--linked` 只支持 URL 锚点+非 local source；源路径任一段符号链接都拒绝；`verify` 只确认库内新式案例，旧式/外部只读；不改旧案例/库）；旧 12 不改；annotations 只是推断、不改 tier、不进声明/证据/basis；新式案例只有 1 个（`c-96d41f5cc9`，draft/unverified）；`W_CASE_FILE_DRIFT`/`W_FROZEN_DRIFT` 只在 project scope 的 `checkBasis` 报（case scope 的 `checkCases` 是精简版，不含这两项）；索引信任文字过期只读报 `W_INDEX_TRUST_STALE`，不自动重写；纯案例库（无 `packs/`）也能发现/检查/冻结/确认。
- **项目网**：`cobweb_write` 不能写案例/理论；**Decision 由 agent 自己拥有**：可原地修订、删除、改类型（`deprecated` 可改回；`superseded_by` 可选/可改；改成非 Decision 时未显式传入的决定专属字段自动去掉）；`outcome`/`review` 只是可选记录，不设复盘流程（项目复盘命令与模块已移除）；旧决策首次更新须补 `question_key/choice/why`；`influences` 的 `version` 自动钉 `theory`/`case`/外部 `project`，**当前项目自身 `project:` 留空**；没有 `cobweb_link`；overlay 只用户级、不进项目/证据/basis；activity 只是查阅、不是影响；`decisive` 需反事实+证据，`outcome`/`review`/`alternatives` 没记录就留空；不自动补字段、不自动推导影响/更好。**来源边界**：项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源——不把用户要求/原话/授权写进 `Constraint`/`Decision`/`why`/`influences`/`refs`（不新增用户来源校验/字段）。
- **关系页 M2 限制**：只做当前根 ego 派生视图（80 节点/160 边截断），无全局力导向、无 `derived_from` 边、无时间线回放；`role`/`question_key` 服务端过滤已支持但关系页 UI 未放控件；`same_question` 边只在打开引用/导航边时出现；推断/个人边只从 overlay 聚合、按当前根 scope 纳入；读 overlay 失败只降级并记 note。
- **无 git / 公开链接**：`project_id` 为随机 UUID（非 clone 稳定；同一副本共用 ID，分叉语义留给 `derived_from` 第二版）；`git:null`、`derived_from:null`；`public` 可空；理论无 URL（0/3）；没有“公开仓库/链接”字段作为身份；`package.json` 的 `homepage`/`repository` 与 `dsh-cobweb-github` 发布副本不参与 ID/basis。
- **别名/旧面**：`scribe_ask`/`scribe_show` 只保留一版；`scribe_list`/`lint`/`case`/`build`/`fill` 已退役；6 验收工具不恢复；`/okf/dash` 保留一版（deprecated）、旧 iframe 已从客户端移除；`/blueprint` 只留 lint；`/okf/lib/report` 等未注册；`tools/pre-execute` 已移除；`src/tools/{read-tools,write-tools,policy}.js` 保留未注册/未导入。
- **live 重启（2026-12-20 00:14 已完成）**：此前 3080 的 `dsh web` 启动于更名前，旧 `dsh-scribe` 客户端占着 tab kind `scribe`；重启后只加载 `dsh-cobweb`（`rev=822d3d26a1cc`）。现场验证：面板 `647×719`、内容 `5851`、滚动条 5px；`scrollTop=1200` 时 `.net-head` 贴 `y=38`；五页可滚到底；提示词兜底框宽 592。换包后仍需重启一次；这不影响服务端 `/cobweb`、工具、`/okf/net` 与数据。
- **数据与示例**：I4b 迁移已完成（§1.12；2026-12-19 迁移后 27 概念 / 5 决策；2026-12-20 增至 30 概念 / 6 决策；2026-12-23 去用户化删除 `long-cycle-ownership` 后为 29 概念 / 6 决策 / 6 约束；2026-12-26 记忆/两页/P0/CTL-09/发布决定后为 **47 概念 / 19 决策**；basis 1 theory）；旧 12 案例与 `packs/` 未改；`cobweb/` 随数据再变以 `cobweb_check` 复测为准。
- **文案/遗留不一致**（2026-12-19 走查后修了一部分）：**已修**：面板案例空态补 `--case`/`--include` 参数；`/cobweb lib list` 的“指针未设置”改为说明默认库由 `libraryDir`/`DSH_OKF_LIB` 决定；`cordis.patch.yml` 去掉未接线的 `auto`/`idleMinutes`/`allowAssistant`/`includeUserClaims`/`maxInputTokens` 与旧蒸馏注释（这些键仍被 `readConfig` 解析，只是不再写进默认配置）；锚点窗口/“展开更多”/`anchorKind.*`/`case.detail.noCites`/短哈希/未核实原因/同问题列自身/新案例同名/`依据案例`/`显示提示词`/提示词第 5 条/检索边界说明/右栏滚动与窄栏溢出（见 §7 与 `lead-walkthrough.md`）。**2026-12-23 已修**：`/okf/net` raw handler 使 POST overlay 可达、`/okf/lib` 的 `ask`/`concept`/`eval` 要求动作头、`project init` 持锁、`case verify`、纯案例库、`freeze` 符号链接拒绝、`cobwebDir`、ingest 截断续跑、`find` path/at 与 status、每轮相关/置顶切片、面板旧数据错误/busy/键盘焦点、`index.js` 死 report 代码移除；**去用户化减法**：项目自身知识网删除 `long-cycle-ownership`、改写 4 条决策/2 条约束去掉用户来源、删除 `review.js` 与项目复盘命令、Decision 改为 agent 自己的可修订/删除判断、项目 askPrompt 改为“agent 自己的判断、可修订、用户消息不是项目来源”、项目 Decision 卡片去掉“未复盘”警告标签（case 保留）。**仍存**：`/cobweb lib` 未知操作提示未列全 `json`/`trash`/`undo`/`restore`/`show`/`catalog`/`get`/`adopt`/`open`；`index.js` 仍导入 `runPipeline` 并保留 `runOnce` 定义（无调用点；`scanBlueprints`/`parseCase` 仍被 `/okf/lib/show` 使用）；`src/tools/*` 与 `tools/blueprint/*` 未接线脚本仍在仓库；`/okf/dash` 与 `scribe_*` 别名保留一版；旧案例/源里的“dsh-scribe”历史字样不改；历史决定标题“+ 3 个工具”无历史/前向链接；检索锚点无 question_key 归属时回落案例首个推断键；未核实完整原因面板；`src/cobweb/index.js` 的 `COBWEB_FIND_KEYS` 已加入 `path`/`at`。这些不影响当前主路径，属下一轮清理面。
- **文档**：`docs/NETWORK.md` 是 v0.2 提案（顶部有落地状态与差异表，正文保留历史）；`docs/plans/` 是细化稿（含当时实测，行号/数字可能随迁移变化）；`dsh-cobweb/docs/` 是更早的历史记录；本文件与 `docs/DESIGN.md` 是 0.4.x 现状与决策记录。
- **依赖**：Node ≥ 20，无运行时依赖；语义检索需可选 `@huggingface/transformers`；PDF 需 `pdftotext`；docx/pptx 需 `unzip`。
- **web 宿主可选**：`/okf/*` 路由、原生面板、会话视图仅在 `webServer` 存在时注册；命令、工具、CLI 可无宿主运行。

## 13. 文档与依据

- `docs/plans/00-independent-plan.md`：独立初步方案（问题判断、结构、工具面、面板、拆分、待测假设）。
- `docs/plans/01`–`06`：P1 schema/身份、P2 案例/理论、P3 项目/影响/overlay、P4 工具/并发、P5 面板、P6 验证与落地（各含查库记录与只读实测；`docs/plans/fixtures/`、`docs/plans/eval/`）。
- `docs/DESIGN.md`：v0.2 项目网重构（历史）+ v0.3 网络层落地记录（关键决定、落地/偏离/未做、查库记录）；末尾 2026-12-23 后记（加固 + 去用户化定稿）与 2026-12-26 0.4.0 后记（记忆首期、面板、两页 UI、P0 清理）说明哪些旧句子被取代。
- `docs/plans/14`–`20`、`docs/plans/memory-coverage/`：记忆首期/面板/两页 UI/面板指南、面板文案与蛛网自适应、README 重构与 91 项覆盖调研；`docs/plans/12`–`13` 为记忆覆盖与开关方案。
- `docs/NETWORK.md`：v0.2 设计提案；顶部为 0.3.0 落地状态/差异/未做，以及 2026-12-23 当前状态注记（提案里的 append-only/复盘等不等于现状）。
- `CHANGELOG.md` 的 `[0.4.1]`（记忆面板文案与渐进披露、蛛网页自适应、README 重构与 0.n.x 规则）与 `[0.4.0]`（2026-12-23 加固 + 去用户化减法，以及 2026-12-26 记忆首期/面板/两页 UI/P0 清理/CTL-09 的修复、新增、移除、测试与发布验证）；`docs/DETAIL.md` 的 §1.4/§1.9/§5/§6/§7/§8/§11 与 `test/{core,cases-ingest,integration,retrieval-memory}-hardening.test.js`、`test/memory-*.test.js`、`test/entry-page.test.js` 是当前依据。
- `skills/cobweb.md`：项目知识网与 OKF/Decision/依据/并发的操作规范（模型与人都读）；`plugin/cobweb/` 是随包示例。
- 旧 `dsh-cobweb/docs/`：上一轮历史设计记录，不描述当前实现。
