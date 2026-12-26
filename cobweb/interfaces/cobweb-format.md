---
type: Interface
title: cobweb/ 格式与工具契约
description: 项目知识网的目录、frontmatter、锚点/Decision/影响字段、Decision 可修订与版本钉边界、basis.json、节点 ID、检查项与旧数据兼容。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:28:01.851Z" }
tags: [ interface, cobweb, okf ]
paths: [ skills/cobweb.md, src/cobweb/web.js, src/cobweb/basis.js, src/cobweb/ids.js, src/cobweb/anchors.js, src/cobweb/tools.js, src/cobweb/cases.js, test/cobweb-web.test.js, test/network-basis.test.js, test/network-ids.test.js, test/core-hardening.test.js ]
---

# 位置与形状

- 目录：`<项目根>/cobweb/`；概念是 cobweb 内的 `.md`（不能是 `index.md`/`log.md`、不能在 `assets/` 或隐藏目录）。`basis.json` 是非 `.md` 的唯一身份/依据文件，不是概念、不进七类/索引/日志/搜索/viz。
- 根 `index.md`：frontmatter 含 `okf_version: "0.3"`、`cobweb_version: "0.1"`、`title`、`description`；正文列根概念与子目录。
- 目录索引：`elements/index.md`、`interfaces/index.md`、`procedures/index.md`、`constraints/index.md`、`decisions/index.md`；一行一条 `* [标题](相对路径.md) - 描述`，无 frontmatter。
- `log.md`：`## YYYY-MM-DD` 最新在上；工具写 `- 新增/更新/移除「标题」路径`；手写日志只要提到路径且日期不落后也算数。
- `assets/` 放图片/原件等非概念资产；`cobweb/` 内没有 frontmatter 的 `.md` 会被 `checkWeb` 当结构错误（assets 除外）。
- 概念之间用 `## 相关` 互引（1–3 个相对链接）；`/cobweb viz cobweb` 据 `linksOf` 画边，只连真实存在的概念。

# 概念字段

| 字段 | 说明 |
|---|---|
| `type` | 必填；7 类：`Overview`/`Architecture`/`Element`/`Interface`/`Procedure`/`Constraint`/`Decision`；`Case`/`Blueprint` 不能放 `cobweb/` |
| `title` / `description` | 必填非空；索引与每轮地图用 |
| `status` | `draft`/`stable`/`deprecated`；新建默认 `draft`；`stable` 必须与 `tierOf` 一致（`human:` verified 且 `verified.at >= generated.at`），否则被工具更新回到 `draft`；`deprecated` 须有 `superseded_by` |
| `generated` | 每次写入刷新为 `{ by: "dsh-cobweb/<版本>", at: RFC3339 }`；不是决定时间 |
| `verified` | 只记别人给的确认；工具不写，拒绝自证 |
| `sources` | OKF source 列表；原样保留 |
| `paths` | 项目根相对路径数组，必须真实存在且不逃出项目根；`Element` 必填 |
| `refs` | 依据/导航（cites，不是影响）：legacy 包路径 `<pack>/<rel>`、URL、node/anchor-ref；写 strict/查 lenient（见 `model-tools.md`） |
| `tags` | 字符串数组，参与检索加权 |
| `anchors` | 可选；见下 |
| Decision 专属字段 | 仅 `type: Decision` 可写；见下 |
| 未知字段 | 保留 |

# 锚点 `anchors[]`

`[{ id: a1..aN 连续, at: "<项目根相对路径>[#Lx-Ly|#符号|#标题]", kind, note?, from?, implements? }]`；`at` 基准=项目根（不是概念文件相对）；`kind ∈ {method, function, algorithm, tool, snippet, prompt, format, spec, other}`；`method/function/algorithm/tool/snippet` 必须带 fragment。`#Lx-Ly` 1-based 闭区间，越界 `E_ANCHOR_RANGE`；标题/符号找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`；目标缺失/越界 `E_ANCHOR_TARGET`。`implements` 仅项目锚点，目标 `case:<id>#aN|#dN`、`project:<pid>/<rel>#aN`、`theory:<pack>@<digest>/<rel>`。

# Decision 字段

| 字段 | 写入 | 检查 | 规则 |
|---|---|---|---|
| `question_key` | 必填（合并后） | 缺 → `W_DECISION_INCOMPLETE` | 2–4 段小写点分 `^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*){1,3}$`，≤64；同 key 才并排 |
| `options` | 可选 | 缺只计就绪度 | 有则 ≥2、非空、互异、单行；`choice` 必须 ∈ options（`E_CHOICE_NOT_IN_OPTIONS`） |
| `choice` | 必填 | 缺 → WARN | 单行；选了什么 |
| `why` | 必填 | 缺 → WARN | 单行；决定当时的理由，不写事后合理化 |
| `decided_at` | 可选 | 缺只计就绪度 | RFC3339；不知道留空，不拿 `generated.at`/文件名日期冒充 |
| `influences` | 可选 | 结构错 FAIL | `[{node, role, effect, evidence, counterfactual?, version?, title?}]`；五 role（见下）；`decisive` 须 `counterfactual`+`evidence` |
| `alternatives` | 可选 | 结构错 FAIL | `[{option 必填, rejected_because?, when_better?, evidence?}]`；`when_better` 无 evidence 只 `W_ALT_NO_EVIDENCE`；不排名 |
| `outcome` | 可选 | 结构错 FAIL | `{observed 必填, numbers?, evidence?, at?}`；没记录留空（可选记录，不是流程要求） |
| `review` | 可选 | 结构错 FAIL | `{verdict: 成立\|不成立\|未知 必填, when_other_better?, note?, at?}`；没记录留空（可选记录，不是流程要求） |
| `anchors` | 可选 | 同锚点 | 项目根基准；`implements` 可用 |
| `status` / `superseded_by` | 可选 | 沿用 | `deprecated` 必须有 `superseded_by`（`/decisions/<新>.md`）；`superseded_by` 只在 deprecated 时接受；`deprecated` 可改回（未显式传 `superseded_by` 时自动清掉），`superseded_by` 可改；Decision 可改类型，改类型时旧的决定专属字段未显式传入会自动去掉 |

**五 role**：`decisive`（没有它就会选另一个；必须 `evidence`+`counterfactual` 双证据）、`constraint`（限定可行域/必须满足）、`option`（提供被采用或认真考虑的候选）、`framing`（提供看问题的框架/方向，未排除其他选项）、`post_hoc`（决定后引用作解释/旁证，不声称因果）。所有 role 的 `effect`/`evidence` 必填、单行；`node` 只收 node ID；`refs` 不自动转 `influences`；当前 `decisive` 0 条（没有可诚实写反事实的旧依据）。

**行内/单行约束**：所有结构化字段（含数组元素、嵌套 map 字符串）不得含 `\r`/`\n`/`\0`（`E_YAML_UNSAFE`）；`body` 是唯一可多行字段。YAML 只支持现有子集（块/行内映射与序列、引号、注释；无块标量 `|`/`>`）；未知字段保留。**2026-12-23**：URL 在 flow 上下文按需加引号（含 `,`/`#`/`[`/`]`/`{`/`}`/`(`/`)`/空白等）；写前严格 YAML 往返（`E_YAML_ROUNDTRIP`，不能无损读回的值不写）。

**Decision 由 agent 自己拥有（2026-12-23）**：`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等字段可原地修订；Decision 可删除、可改类型；`deprecated` 可改回；`superseded_by` 可改/清空。字段改写记入 `log.md`（`+outcome`/`~body` 等）；`outcome`/`review` 只是可选的事后记录，不设复盘/验收流程。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**——不要把用户要求/原话写成 `Constraint`/`Decision`/`why`/`influences`/`refs`。`influences[].version` 可省：`theory`/`case`/外部 `project` 自动钉住；**当前项目自身 `project:` 影响不自动钉、留空**；已写 `version` 不改，显式写了须等于当前版本（`E_INFLUENCE_VERSION`）。

**兼容与历史**：旧 4 决策的正文与标题不改（含“3 个工具”）；只增量补字段。旧 `decisions/cobweb-recall-and-tools.md` 仍是 `recall.map_and_tools`（相邻问题）；3→4 的新决定是 `decisions/2026-12-19-tool-set.md`（`recall.tool_set`）。旧 `decisions/okf-extension.md` 正文描述的是 0.2 时的最小扩展（7 类 + `paths`/`refs`/`tags`）；0.3 新增的字段/锚点/basis/案例见本页与 `case-and-theory.md`。旧决策的 `## 相关` 链接文字保留历史标题。

# 节点与 ID

```text
pack        = [a-z0-9][a-z0-9-]*
project_id  = p- + 小写 UUIDv4
case_id     = c-[0-9a-f]{10}（旧案例 c- + 10~16 hex，由 pack/rel 推导）
digest      = sha256:<64hex>
node        = theory:<pack>@<digest>/<rel>
            | case:<case_id>
            | project:<project_id>
            | project:<project_id>/<cobweb-rel>
anchor-ref  = <node>#aN | case:<case_id>#dN
```

- `theory` 节点 ID 内嵌包 digest（包内理论概念文件集合的 sha256，排除 index/log/隐藏/assets/cases/blueprints）；旧决定保留旧 digest（`W_THEORY_VERSION_STALE`），不自动改 pin。当前 `agent-workflow` = `sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e`（title `Agent Workflow & Planning`），也是 `basis.json` 里唯一的 theory pin。
- `refs` 扩为 node ID：`theory:`/`case:`/`project:` + `#aN`/`#dN`；legacy 包路径与 URL 仍收；`artifact:`/`decision:`/`pack@commit` 一律 `E_NODE_ID`。`#aN` 挂 theory、`#dN` 挂非 case → `E_NODE_ID`。
- `anchors` 不独立成文；`#dN`/`#aN` 1-based、按数组位置；`implements` 裸 `case:`/`project:` 缺锚点 → `E_NODE_ID`。
- 旧数据兼容：旧 12 案例走旧式分支（无 `snapshot`、无 `case_id`），`anchors`/`#dN` 来自 sidecar 时标推断；旧 25 概念（现 27）新字段全可选；`basis.json` 非 `.md`，扫描/索引/搜索/viz 天然忽略。

# basis.json

`<root>/cobweb/basis.json`：`{schema: "dsh-cobweb/basis@1", project_id: "p-…", name, created_at, updated_at, git: null, derived_from: null, basis: {theory: [{pack, digest, title, url}], cases: [{case_id, title, fingerprint, file_sha256, legacy_ref, url}]}, public: {project: null, library: null}}`。

- `project_id` 只写一次（`initBasis`/`project init`/首次 `cobweb_write` 自动建）；`git`/`derived_from` 当前恒 null；`public.*` 可空（未公开/仅本地），有值须 `http(s)://`。**不写公开 URL、不按路径/git 推导 ID**。
- 自动并入：声明 `influences` + 所有概念 `refs` + 锚点 `implements`（只增/补空/不删；`project:` 与 URL 不进）；`basis_updated` 只列本次新增/补全。
- 对账：`W_BASIS_MISSING`（缺，写一次或 `project init`；只读入口不建）/ `W_BASIS_STALE`（按引用里记录的版本，当前引用不在 basis）/ `W_THEORY_VERSION_STALE`（basis pin 与当前包 digest 不同；旧 pin 保留）/ `W_CASE_FILE_DRIFT`/`W_FROZEN_DRIFT`（案例 pin 与文件/快照不符）/ `W_PROJECT_UNREGISTERED`。`E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE` 阻断写、不静默重建。
- 当前 dsh-cobweb：`project_id: p-cc98da23-9e94-4350-be5f-aa9b0740eea3`，`name: dsh-cobweb`，`git: null`，theory 1 条（agent-workflow@a60d…，title `Agent Workflow & Planning`，url null），cases 0，`public` null。

# 检查项与边界

`checkWeb` 报：缺必填/坏类型、`paths` 不存在/越界、正文链接断、索引缺失/过期/多余、日志缺失/乱序/落后、`verified`/`generated`/`sources` 形状与信任、`deprecated` 缺 `superseded_by`、锚点/Decision/影响/refs、basis 对账、空类型类（`gaps`）。`scope=project` 只收项目侧（旧案例 WARN 在 `case|all`）；`data_readiness` 三 scope 全量。`ok` 只表示本 scope 无 FAIL，不判断内容对错，不产出报告/签字。

## 相关

* [注册给模型的工具（4 个 cobweb_* + 2 别名）](model-tools.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md)
* [为什么保留 OKF v0.3 并扩展项目知识网](../decisions/okf-extension.md)
