# 01 Schema 与身份契约（P1）

状态：P1 最终契约，可直接实现；未改代码、未改数据。写域：`docs/plans/01-schema-and-identity.md`、`docs/plans/fixtures/`。日期：2026-12-19。
输入：`docs/plans/00-independent-plan.md`、`docs/NETWORK.md`（仅参考）、现有 `src/cobweb/*`、`src/blueprint/schema.js`、`src/yaml.js`、`src/lint.js`、`src/bundle.js`、`cobweb/` 25 概念/4 决策、库 12 案例，以及库内条目（均为论文先验，见 §8）。
硬约束：无 git/公开仓库链接；不设计验收/报告/签字/闸门；保留 OKF 库；项目优先；`check` 只报结构/一致性问题，`ok` 只表示无 FAIL，不出现“通过/签字/验收”。fixtures 是**合成示例**，不是 dsh-cobweb 的真实决策或案例记录。
本契约与 `00-independent-plan.md` 不同处集中列在 §7；fixtures 与校验结果见 `fixtures/README.md`。

## 0. 结论（最终决定）

1. **ID 全部本地化、内容寻址**：`theory:<pack>@sha256:<64hex>/<rel>`；`case:c-<10hex>`（新随机、旧由 `pack/rel` 推导）；`project:p-<uuid>`；锚点 `<node>#aN`、案例决定 `<case>#dN`。**取消 `artifact:`**，也拒绝 `decision:`、`pack@commit`。
2. **理论 digest = 包内“理论概念文件”集合的 sha256**：排除 `index.md`、`log.md`、隐藏项、`assets/`、`cases/`、`blueprints/`；`Case`/`Blueprint` 不是理论节点；包摘要随任意理论概念变化，旧决定保留旧摘要（§1.2）。
3. **项目身份**：`project_id = p-` + 小写 UUIDv4，生成一次，只存 `cobweb/basis.json`，不写进 `index.md`、不按路径/git 推导。复制目录=同一 lineage 同 ID；要独立演化用 `project fork`（新 ID + `derived_from`）。公开链接全部可空；`git` 只是可选元数据。
4. **锚点不独立成文**：`anchors[]` 是 frontmatter 字段；`a1..aN` 必须位置连续；项目锚点 `at` 以项目根为基准，案例锚点以案例目录为基准，旧案例 sidecar 以所在包目录为基准。`#Lx-Ly` 越界是 FAIL；标题/符号找不到只 WARN。
5. **边分三类**：决策 `influences`（唯一影响证据；`role` 五档；`decisive` 必须同时有 `counterfactual`+`evidence`）→ `informed_by`；项目锚点 `implements` → `implements`；`refs`/`## 相关`/`sources` 只是 `cites`/`related`/出处，**不算影响**。`same_question` 由 `question_key` 派生，不落盘。推断/个人边只在用户级 overlay。
6. **四份契约**：`case.md`（新式以 `snapshot` 为判据，旧式分支原样保留）；项目 Decision 概念（`question_key/options/choice/why/influences/alternatives/outcome/review/decided_at/anchors`）；`cobweb/basis.json`；用户 overlay + activity。旧案例不改文件，补充信息放 `<lib>/cases/annotations.json`（`inferred:true` + 逐字 `evidence`）。
7. **Decision 写入硬规则**：`cobweb_write` 新建/更新 Decision 必须同时给 `question_key`+`choice`+`why`；`options` 可缺（显示“未记录”并计入就绪度）；`choice` 必须在 `options` 里；决策不提供 `remove`（append-only，用 `superseded_by`）。旧 4 条在未迁移时 `check` 只报 `W_DECISION_INCOMPLETE`，不 FAIL；首次用工具更新即须补齐。
8. **`cobweb_write` 会自动建/更 `basis`**；`refs`/`influences`/`implements` 中能钉住的目标并入，只增；写入严格（已安装包/已知案例/已注册项目必须存在），检查宽松（换机器缺库只 WARN）。`basis.json` 不是概念，不破坏七类、索引、日志、扫描。
9. **信任一律由 `tierOf` 计算**，不读索引文字：旧 12 案例里 GitHub、Java 为 `human-reviewed`，**VB6、Maria 为 `unverified`**（`verified.at < generated.at`）；ui-design 8 个为 `human-reviewed`。`agent-workflow` 的索引把 4 个都写成“未核实”，已过期，记 `W_INDEX_TRUST_STALE`。
10. **数据就绪度只读、按对象与字段计数**，声明值与 sidecar 推断值分栏、不合并、不换算百分比；`refs`≠`influences`、正文≠结构化字段、推断≠作者明示。当前基线见 §5。

## 1. ID、节点、锚点、边

### 1.1 语法与不变量

```text
pack        = [a-z0-9][a-z0-9-]*
project_id  = p- + 小写 UUIDv4（8-4-4-4-12）
case_id     = c-[0-9a-f]{10}
digest      = sha256:[0-9a-f]{64}
rel         = 包内 posix 路径，以 .md 结尾，无前导 /、无 ..、无隐藏段
cobweb-rel  = cobweb 内 posix 路径，以 .md 结尾，不是 index.md/log.md，不在 assets/ 或隐藏目录
node        = theory:<pack>@<digest>/<rel>
            | case:<case_id>
            | project:<project_id>
            | project:<project_id>/<cobweb-rel>
anchor-ref  = <node>#a<N>          # N>=1；theory 不允许锚点
            | case:<case_id>#d<N>  # N>=1；仅案例决定
```

- **解析顺序**：含 `#` 先按第一个 `#` 切（`at` 不走此规则）；以 `theory:`/`case:`/`project:` 开头按 node 解析；否则是 legacy pack 路径或 URL。任何不符合上表的（含 `artifact:`、`decision:`、`pack@commit`、`#dN` 挂在非 case 上、`#aN` 挂在 theory 上）→ `E_NODE_ID`。
- **不变量**：ID 不含绝对路径、git origin、commit、时间戳、用户名；不随注册表/根路径变化；`case_id` 一旦分配不改；旧案例 ID 只在 `pack/rel` 改名/移动时改变（视作新案例，sidecar 要重挂）。
- **`#dN` / `#aN` 一律 1-based、按数组位置**：新式 `case.md` 的 `decisions[i].id` 必须等于 `d{i+1}`、`anchors[i].id` 必须等于 `a{i+1}`；旧案例 `decisions` 无 `id` 时位置即 `d1..`；旧案例锚点由 sidecar 的 `anchors` 按位置提供 `a1..`。不接受任意可读 id（避免改名破坏引用）。
- **`refs` 可写**：legacy pack 路径、URL（`scheme://`、`doi:`、`arxiv:`、`urn:`）、node/anchor-ref；`sources` 只作出处，不进图。`refs` 与 `## 相关` 都不算影响。
- **`implements`**（只允许出现在项目概念锚点上）：`case:<id>#aN`、`case:<id>#dN`、`project:<pid>/<rel>#aN`、`theory:<pack>@<digest>/<rel>`（理论不带锚点）；裸 `case:`/`project:` 不允许。案例锚点上的 `implements` 记 `W_FIELD_NOT_APPLICABLE` 并忽略。

### 1.2 digest / fingerprint / 各类 ID 的精确定义

统一算法：`sha256hex` = 小写十六进制；文件集按 **UTF-8 字节序**升序（`Buffer.compare`），每条 = `rel + "\0" + sha256hex(文件字节) + "\n"`（UTF-8），摘要 = `sha256:` + `sha256hex(全部条目的拼接)`。只收普通文件（不跟符号链接）；排除隐藏（`.` 开头）文件/目录。

| 对象 | 文件集与排除 | 结果/现状（2026-12-19 实测） |
|---|---|---|
| 理论包 `pack@digest` | `<lib>/packs/<pack>/` 下 `.md`；排除 basename 为 `index.md`/`log.md` 的文件、任意段为 `assets`/`cases`/`blueprints` 的路径、隐藏项 | `agent-engineering` 881 文件 `sha256:1331bf60…9024a`；`agent-workflow` 2195 文件 `sha256:a60d9aa5…ed9e`；`ui-design` 75 文件 `sha256:ad7f95c1…cc5b`（完整值见 fixtures）。理论节点 3151 = 881+2195+75 |
| 新式案例 `snapshot.fingerprint` | `<case>/assets/src/**` 全部普通文件；`rel` 相对案例根（以 `assets/src/` 开头） | fixture：`sha256:b3967386…3b99`（2 文件） |
| 旧案例 `casefile` 版本 | 旧 `case.md` 原始字节的 sha256 | `casefile:sha256:<hex>`；fixture Carbon：`66b616fc…ef93` |
| 项目状态 `cobweb:sha256` | `<root>/cobweb/` 下 `.md`；排除 `index.md`、`log.md`、隐藏项、`assets/` | 用于 `influences` 指向 `project:` 目标的 `version` |
| 旧案例 ID | `c-` + `sha256hex("legacy:" + pack + "/" + rel)` 前 10 位；`rel` 含 `cases/` | 12 个见下表；若前 10 位与已注册 ID 冲突，依次扩到 12/14/16 位（只对冲突项，确定性） |
| 新案例 ID | 5 随机字节的 10 位 hex；冻结时若与已注册/旧案例冲突就重抽 | `c-[0-9a-f]{10}`；`<lib>/cases/<case_id>/case.md` 的目录名必须等于 `case_id`（外部注册案例除外） |

- **为什么 digest 排除 `cases/`/`blueprints/`**：`Case`/`Blueprint` 不是理论节点；旧案例有自己的 `casefile` 哈希，蓝图不进图。若把案例算进包摘要，新增/确认一个案例就会让所有理论 pin 变“旧版”。代价：`Case`/`Blueprint` 误放理论目录时仍计入 digest 但不作理论节点——`check` 报 `W_CASE_MISPLACED`。
- **为什么是包级 digest**：`00` 的 `pack@digest` 语义是“哪一版包”；任何理论概念变化都换版本。旧决定保留旧 digest 是特性，不是漂移；面板措辞用“依据包版本已变（旧决定保留当时版本）”，不能说成“被引概念内容已变”（§9-2）。
- **旧案例 ID 表**（P2/P3 直接用；`sha1` → `sha256` 的理由见 §7-1）：

| ID | 旧案例 `pack/rel` | `tierOf` |
|---|---|---|
| `c-2ca19ed507` | `agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md` | human-reviewed |
| `c-03b789ec4a` | `agent-workflow/cases/案例-Maria-临床工作流-Agent-平台.md` | **unverified** |
| `c-30b7223201` | `agent-workflow/cases/案例-VB6-ERP-迁移.md` | **unverified** |
| `c-387cf19519` | `agent-workflow/cases/案例-考古学家副驾驶-Java遗留系统修复.md` | human-reviewed |
| `c-5bff981336` | `ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md` | human-reviewed |
| `c-d8e189b08d` / `c-be58e937ca` / `c-20ec88e960` / `c-90f6c765f0` / `c-b55336c27e` / `c-bafa2871e6` / `c-11e1880a19` | `ui-design/cases/` 其余 7 个（Design2Code / GOVUK / USWDS / 万站暗模式 / 仪表盘语料 / 侧栏仪表盘首轮审计 / 启发式评估覆盖不足） | 均 human-reviewed |

- **旧案例 `casefile` 版本**由 `cobweb_write`/`cobweb_check` 在引用时按当前文件字节算；写进 `influence.version` 与 `basis.cases[].file_sha256`。`basis.cases[].fingerprint` 对旧案例为 `null`。
- **`project_id` 生成/存放/复制/分叉**：
  - 生成：`/cobweb project init` 或首次 `cobweb_write` 发现无 basis 时，`crypto.randomUUID().toLowerCase()` 加 `p-`；`created_at` 同刻；仅存 `cobweb/basis.json`，`index.md`/`overview.md` 不参与。
  - 复制：整目录复制/解压保留 `project_id`（同一 lineage；registry 的 `roots` 可有多项）。**要独立演化必须 `fork`**：用户先复制目录，再 `/cobweb project fork <新根>` —— 换新 UUID、写 `derived_from: { project: "project:<旧>", at }`，旧决定里的 `project:<旧>` 引用保留（历史），新根内节点用新 ID。
  - `project_id` 永不按路径/git 重算；以后有 git 只补 `basis.git = { origin, commit }`，不改 ID、不改节点 ID。
  - `basis.derived_from` 只记直接父；链式 fork 不回溯全部祖先（需要时看旧项目的 basis）。

### 1.3 锚点 `anchors[]`

```yaml
anchors:
  - { id: a1, at: "client.js#L1200-L1222", kind: snippet, note: "tab 的 aria-selected 与 tabIndex 都由 view 布尔派生" }
  - { id: a2, at: "src/cobweb/tools.js#cobweb_find", kind: method, note: "统一检索入口", implements: "case:c-5bff981336#a1" }
```

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 必须等于 `a{i+1}`；位置连续、不重复 |
| `at` | string | 是 | `<相对路径>[#<fragment>]`；基准见表下；不允许绝对路径/`..`/跳出基准 |
| `kind` | enum | 是 | `method | function | algorithm | tool | snippet | prompt | format | spec | other` |
| `note` | string | 否 | 单行说明；UI/检索展示 |
| `from` | string | 否 | 原位置（如 `src/panel/current-state.js#currentState`）；快照改名后仍可回指 |
| `implements` | string | 否 | 仅项目概念锚点；语法见 §1.1 |

- **`at` 基准**：项目概念 = **项目根**（与 `paths` 同基准，如 `client.js`、`src/x.js`；**不是**概念文件相对）；`case.md` = **案例根**（如 `assets/src/...`）；旧案例 sidecar `annotations.json` = **所在包目录**（如 `cases/案例-X.md#L34`）。
- **fragment**：`#L<a>` / `#L<a>-L<b>`（1-based、闭区间；行数 = 按 `/\r?\n/` 切分并去掉末尾换行产生的空段；`1 ≤ a ≤ b ≤ 行数`）；或标题/符号文本（`.md` 先与 `#` 标题文本精确比对，再去空白后字面查；代码文件按词边界查字面；找不到只 WARN）。`at` 无 fragment = 整文件（`method/function/algorithm/tool/snippet` 必须带 fragment；其余可省）。
- **URL 锚点**：只允许出现在 `linked` 快照的 `case.md` 与旧案例 sidecar；项目概念、`copied` 快照不允许；只存不抓、不校验可达。写前目标校验在项目根/案例目录内完成；越界或不存在 → `E_ANCHOR_TARGET`；行界错 → `E_ANCHOR_RANGE`；标题/符号找不到 → `W_ANCHOR_FRAGMENT_NOT_FOUND`。
- **定位**：`case:<id>#aN` 在新式案例取 `case.md.anchors`，旧案例取 sidecar 同 case 的 `anchors`（无 sidecar 即无锚点）；`#dN` 取 `decisions[dN-1]`。**锚点被边引用时仍必须能定位**。

### 1.4 边总表

| 边 | 存储 | 方向/语法 | 证据与规则 |
|---|---|---|---|
| `informed_by` | Decision `influences`（项目 Decision 与 `case.md` 决定） | 决策 → `theory/case/project` 节点或锚点 | `role ∈ {decisive, constraint, option, framing, post_hoc}`；`effect`、`evidence` 必填；`decisive` 另需 `counterfactual`；`version` 规则见 §2.2。**唯一的影响证据** |
| `implements` | 项目概念锚点 `implements` | 项目锚点 → 案例/项目锚点、案例决定、理论节点 | 声明“方法参考/实现了哪个”；不算影响 |
| `cites` | `refs` | 概念 → 理论/案例/项目/URL | 只导航；`refs` 不升级为 influence |
| `related` | 正文 `## 相关` 链接 + overlay 个人边 | 概念 ↔ 概念/节点 | 正文链接是声明导航；overlay `related` 是个人导航 |
| `based_on` | `basis.theory` / `basis.cases` | 项目 → 理论包/案例 | 由写入自动并入；对账用 |
| `derived_from` | `basis.derived_from` | 项目 → `project:<pid>` | 仅 fork |
| `superseded_by` | 现有字段（`deprecated` 概念） | 旧概念 → 新概念 | 沿用现有校验；决策不覆盖历史，用新 Decision + 旧 `superseded_by` |
| `same_question` | 不存储（计算） | 同 `question_key` 的决策并排 | 只在同 key 时；不同 key 只算相邻问题 |
| `aligns_with` | overlay | 节点/锚点 ↔ 节点/锚点 | `inferred`：**必须**带 `evidence`；永不进入决策证据 |
| overlay `related` | overlay | 节点/锚点 ↔ 节点/锚点 | 个人联想：`evidence` 可选；只影响导航 |

`sources` 是出处，不是边；`question_key` 不建全局枚举、不存 `same_question` 边；不自动实体对齐/合并。

### 1.5 `artifact:` 正式取消

`artifact:<scope>:<id>` 不再作为节点/边/引用的任何一部分。用户要的“方法/函数/算法/工具/代码段/提示词/格式/规范”由两种方式承载：① **锚点**（可寻址、可连边、可展开成图节点，不落单独 md）；② 值得单独叙述的写成 `Element`/`Procedure`/`Constraint` 概念并用锚点指回文件。出现 `artifact:` 一律 `E_NODE_ID`；不保留“提升”流程与 `cobweb/artifacts/`。

## 2. 四份 schema 与 fixtures

> 所有结构化字段都是**单行字符串/数组/映射**；不含多行块标量（现有 `parseYaml` 不支持 `|`/`>`）；正文承载多行叙述。时间一律 RFC3339（带时区）；`by` 用 `human:<id>` / `ai:<model>`。

### 2.1 `case.md`（新式 + 旧式兼容）

**新式判据 = 存在 `snapshot`**（此时必须有 `case_id`）；无 `snapshot` 走旧式分支（现有 `validateCase` 规则不变，禁止 `case_id`；`anchors` 与决定新字段**允许出现并校验**，基准为包目录，便于将来原地补字段；但 P2 不改旧文件，补充放 sidecar）。旧 12 个在现行 `validateCase` 下 0 issues（实测）；新式 fixture 在现行 `validateCase` 下报 5 条（`source.kind local`、缺 `envelope/parts/failures/checks`），这是 P2 要改的分支，不是数据错误。

目录（新式）：`<lib>/cases/<case_id>/` 下 `index.md`（OKF 根索引：`okf_version: "0.3"`、`title`、`description`、`case_id`；无 `type`；正文列出 `case.md`）+ `case.md` + `assets/src/**`（冻结文件）+ 可选 `assets/links.md`（linked 快照的链接/哈希）。**不要根级 `links.md`**（`lintDir` 会当无 frontmatter 杂项报 `W_STRAY`）。`assets/` 下 `.md` 必须无 frontmatter；冻结时若源 `.md` 带 frontmatter、或 basename 为 `index.md`/`log.md`，改存为 `<name>.md.txt` 并在锚点写 `from`（理由见 §7-4）。`assets/src/**` 不保证纯文本；案例默认 `profile: local`（fixture 在 local 与 deliver 下均 0 findings）；`deliver` 只用于公开交付，快照/旧 `verified` 里的本机路径、或“本项目/改成”等写作措辞会触发 `E_LEAK_*`/`E_SELF_REF`/`E_HISTORY`，公开前须另洗文案与快照。

| 字段 | 类型 | 新式必填 | 说明/校验 |
|---|---|---|---|
| `type` / `title` / `description` | string | 是 | `type: Case` |
| `case_id` | `c-[0-9a-f]{10}` | 是 | 必须等于目录名（`<lib>/cases/<id>/`）；外部注册案例可不等；不合 → `E_CASE_ID` |
| `family` | string | 是 | 领域分组，不是同问题；同问题用 `question_key` |
| `status` / `generated` / `verified` | 沿用 OKF | 是 | 冻结写 `draft` + `generated.by: dsh-cobweb/<ver>`；`stable` 须有 `human:` verified 且 `at >= generated.at`（`E_CASE_UNVERIFIED`/`tierOf`） |
| `source` | map | 是 | `kind ∈ {paper, oss, commercial, internal, talk, postmortem, local}`（**新增 `local`**）；`resource` 非空（`local` 用 `project:p-…` 或 `local:<label>`）；`oss` 仍须 `pin.commit`；`internal` 仍须 `attestation`；`verifiability` 沿用旧枚举 |
| `snapshot` | map | 是 | 见下；`copied` 必须有 `fingerprint` 且 `assets/src/` 至少 1 文件（`E_SNAPSHOT_EMPTY`）；`linked` 可无 fingerprint，推荐写 `assets/links.md`；`kind: link` ⇒ `verifiability: linked` |
| `sources` | OKF source[] | 是 | 至少 1 条 `resource` 非空；`local` 用快照内真实文件（如 `assets/src/...`）或 URL；外部 kind 沿用旧规则 |
| `decisions` | array | 是（可空） | 新式每项见下；旧式 `{question,choice,why}` + 可选新字段；`question/choice/why` 缺 → `E_DECISION_REQUIRED`；旧 6 条决定都齐 |
| `anchors` | array | 否 | 见 §1.3；空不报结构错，只计入就绪度 |
| `envelope` / `parts` / `failures` / `checks` / `scale` | 旧形状 | 否（新式） | 出现即按旧规则校验；缺席不报错（`parts` 仍须 id/role，`failures` 五字段，`checks` claim/criterion） |
| `tags` | string[] | 否 | 检索加权 |

`snapshot`：`{ kind: project|folder|link, source: string, frozen_at: RFC3339, verifiability: copied|linked, fingerprint?: "sha256:…" }`。`source` 写可携带标识（`project:p-…`、`local:<label>`、URL），**不写本机绝对路径**（会触发 `deliver` 的 `E_LEAK_HOME`/`E_LEAK_USERS`）；新案例不复制旧 `verified`（旧案例的 `evidence: /home/...` 是历史数据，冻结时应剥掉或保持 `linked`）。`W_FROZEN_DRIFT`：`assets/src/**` 现算指纹 ≠ `snapshot.fingerprint`，或 `basis.cases[].fingerprint` ≠ 实际；不自动修。

新式 `decisions[i]`：`id`（必填，`d{i+1}`，否则 `E_CASE_DECISION_ID`）、`question`（必填）、`question_key`（新式必填、严格模式；检查模式缺只 WARN，见 §3）、`options`（可选；有则 ≥2 且互异）、`choice`、`why`、`influences`、`alternatives`、`outcome`、`review`、`decided_at`（均可选，规则同 §2.2）。旧式决定可带同样新字段（`id` 可省，写了须等于 `d{i+1}`），不写则无。

### 2.2 项目 Decision 概念（frontmatter + 正文）

文件 `cobweb/decisions/<name>.md`，`type: Decision`，一文件一决策。**正文保留叙事**（选项、决定、为什么、相关链接）；**结构化字段是检索/图/对账的真相源**，工具不自动从正文推断，正文与字段冲突时不自动改写，以字段为准并在面板并列展示。旧 4 条首次用 `cobweb_write` 更新时必须补 `question_key`+`choice`+`why`（`E_DECISION_REQUIRED`）；只读 `check` 对缺失只报 `W_DECISION_INCOMPLETE`。

| 字段 | 类型 | 写入 | 检查 | 规则 |
|---|---|---|---|---|
| `question_key` | string | 必填 | 缺 → WARN | `^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*){1,3}$`，≤64 字符；2–4 段小写点分；不建全局枚举，同 key 才并排 |
| `options` | string[] | 可选 | 缺只计就绪度 | 有则 ≥2、非空、互异、单行；建议 2–8 项 |
| `choice` | string | 必填 | 缺 → WARN | 单行；若 `options` 存在必须是其一（`E_CHOICE_NOT_IN_OPTIONS`） |
| `why` | string | 必填 | 缺 → WARN | 单行；决定当时的理由，不写事后合理化 |
| `decided_at` | RFC3339 | 可选 | 缺只计就绪度 | 决定发生时间；不知道就缺省显示“未记录”，**不要**拿 `generated.at` 冒充；旧 4 条只在有据（作者确认或原记录时间）时补 |
| `influences` | array | 可选 | 结构错误 FAIL | 每项见下；`decisive` 缺 `counterfactual`/`evidence` → FAIL；**`refs` 不自动变 influences** |
| `alternatives` | array | 可选 | 结构错误 FAIL | 每项 `{ option(必填), rejected_because?, when_better?, evidence? }`；`when_better` 非空而无 `evidence` → `W_ALT_NO_EVIDENCE` |
| `outcome` | map | 可选 | 结构错误 FAIL | `{ observed(必填非空), numbers?, evidence?, at? }`；没有就显示“未回看” |
| `review` | map | 可选 | 结构错误 FAIL | `{ verdict: 成立|不成立|未知(必填), when_other_better?, note?, at? }`；`verdict≠未知` 且无 `outcome` → `W_REVIEW_NO_OUTCOME` |
| `anchors` | array | 可选 | 同 §1.3 | 项目根基准；`implements` 可用 |
| `paths/refs/tags/sources/status/generated/verified/superseded_by` | 沿用 | — | 沿用校验 | 未知字段保留；`refs` 只是 cites |

**`influences[i]`**：`{ node(必填), role(必填), effect(必填, 单行, 取用了什么/改变了什么), evidence(必填, 单行, 原文/锚点/依据), counterfactual?(role=decisive 必填), version?(见下), title?(目标不可解析时兜底显示) }`。

| 目标 scheme | 解析/版本 | 写入（strict） | 检查（lenient） |
|---|---|---|---|
| `theory:<pack>@<digest>/<rel>` | 版本在 ID 里；`version` 可省，写了必须等于 digest；包不在本机 → 不可解析但已钉 | 包在且 digest 相同：`rel` 必须存在且类型不是 Case/Blueprint，否则 `E_INFLUENCE_TARGET`；digest 不同 → 允许，`W_THEORY_VERSION_STALE`；包缺失 → `W_INFLUENCE_UNRESOLVED`（不要求 title） | 同上缺失/异版 → WARN；同版缺 rel 或类型错 → `W_INFLUENCE_TARGET` |
| `case:<id>[#aN|#dN]` | 新式：`version = snapshot:sha256:<fingerprint>`；旧式：`casefile:sha256:<filehash>`；写时能解析且未给 version 自动填 | 已知案例：节点/锚点必须存在（旧案例锚点来自 sidecar），version 给了必须等于当前目标版本，否则 `E_INFLUENCE_TARGET`/`E_INFLUENCE_VERSION`；未知案例：须有 `title` 或 `version`，否则 `E_INFLUENCE_UNPINNED`，有则 `W_INFLUENCE_UNRESOLVED` | 未知 → `W_INFLUENCE_UNRESOLVED`；已知缺锚点 → `W_INFLUENCE_TARGET`；version 不符 → `W_INFLUENCE_VERSION_STALE` |
| `project:<pid>[/<rel>][#aN]` | `version = cobweb:sha256:<项目状态摘要>`；可省、写时自动填 | 已注册：节点/锚点存在，version 一致；未注册：须 `title`，否则 `E_INFLUENCE_UNPINNED`，并 `W_PROJECT_UNREGISTERED`+`W_INFLUENCE_UNRESOLVED` | 未注册 → WARN；known 缺节点 → `W_INFLUENCE_TARGET`；version 不符 → `W_INFLUENCE_VERSION_STALE` |

**`implements` 目标**（项目锚点）：`case:<id>#aN|#dN`、`project:<pid>/<rel>#aN`、`theory:<pack>@<digest>/<rel>`；写入 strict：已知目标缺节点/锚点 → `E_IMPLEMENTS_TARGET`；未知 → WARN `W_IMPLEMENTS_UNRESOLVED`；检查一律 WARN。`effect/evidence` 里的 `#aN`/`#dN` 只是文本提示，不做机器解析（机器只解析 `node`/`implements`）。

**写入行为（`cobweb_write` 写 Decision 时）**：新建/更新合并后校验；`if_match`（接受当前文件 `generated.at` 或 `sha256:<整文件字节>`）不符 → `E_CONFLICT` 不落盘；`remove` 指向 Decision → `E_DECISION_REMOVE`（用 `status: deprecated` + `superseded_by` 或新文件）；已有 Decision 的 `choice/options/question_key` 被改 → 写入成功但返回 `W_DECISION_CHANGED`（建议新建 + `superseded_by`，`decided_at` 不自动改，`generated.at` 刷新）。失败不写概念/索引/日志/basis。

### 2.3 `cobweb/basis.json`（项目唯一身份/依据文件）

位置 `<root>/cobweb/basis.json`；**不是概念**（非 `.md`，不参与七类、索引、日志、搜索、viz）；`cobweb_write` 自动建/更，`project init` 建；`cobweb_check` 只读、不自动建。缺失只 `W_BASIS_MISSING`；损坏 `E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE` 阻断 `cobweb_write`（不静默重建）。`name` 是显示名，不是身份；`updated_at` 每次增改刷新。

```json
{ "schema": "dsh-cobweb/basis@1", "project_id": "p-…", "name": "dsh-cobweb",
  "created_at": "…", "updated_at": "…", "git": null, "derived_from": null,
  "basis": { "theory": [ { "pack": "ui-design", "digest": "sha256:…", "title": "…", "url": null } ],
             "cases":  [ { "case_id": "c-…", "title": "…", "fingerprint": null, "file_sha256": "sha256:…", "legacy_ref": "ui-design/cases/…md", "url": null } ] },
  "public": { "project": null, "library": null } }
```

- `git`：`null` 或 `{ origin: string|null, commit: string|null }`；只增元数据，不影响 ID。
- `derived_from`：`null` 或 `{ project: "project:p-…", at: RFC3339 }`；仅 fork 写。
- `basis.theory[]`：`pack`+`digest`+`title` 必填；`url` 可空；键 = `(pack,digest)`，同一包可有多个历史 digest（不同决策引用不同版本）。`title` 优先取包 `index.md.title`（缺库时仍可显示）。
- `basis.cases[]`：`case_id`+`title` 必填；`fingerprint`（新式快照）、`file_sha256`（旧式文件）、`legacy_ref`、`url` 可空；键 = `case_id`；`legacy_ref` 非空时必须等于该 ID 的推导来源；`fingerprint` 非空时必须是 `sha256:…`；三者可全空（仅知 ID 与标题的未解析引用）。
- `public.project` / `public.library`：URL 或 `null`；**不要求非空**；本地私有库 `library: null`，显示“未公开/仅本地”；单个理论/案例的公开链接用条目里的 `url`。有值必须是 `http(s)://`，否则 `E_BASIS_SHAPE`。
- **自动并入（只增）**：来源 = Decision 的 `influences` + 所有概念的 `refs` + 锚点 `implements`。理论：装库用当前 digest，或 node ID 里的 digest（含未安装包，title 取 `influence.title` 否则 rel）；案例：已知/已钉的写 `fingerprint`/`file_sha256`/`legacy_ref`，未知但有 title 的写 `{case_id,title,...null}`；项目目标不进 basis。同一键已存在只补空字段，不改已有非空 pin；不自动删除。返回 `basis_updated: { theory: ["pack@digest",…], cases: ["c-…",…] }`（只列本次新增/补全的）。
- **对账**：`W_BASIS_STALE` = 当前可解析/已钉的依据不在 basis；`W_THEORY_VERSION_STALE`/`W_FROZEN_DRIFT`/`W_CASE_FILE_DRIFT` = basis/引用版本与当前包/案例/文件不一致；“依据版本已变”由这些 warning 驱动，不自动改旧决定。

### 2.4 用户 overlay 与 activity（用户级，不随项目/库走）

状态目录：`$DSH_COBWEB_STATE_DIR` 优先；否则 `$XDG_STATE_HOME/dsh-cobweb`；否则 `~/.local/state/dsh-cobweb`。不写进项目根或库（库里的 `.scribe` 已被 lint 判 `E_STATE_IN_BUNDLE`）。registry（`projects.json`/`cases.json`）也在这里，只是本地缓存：允许绝对路径；**绝不把绝对路径写进 ID、basis、case.md、overlay 的节点引用**。

`overlay/project-<project_id>.json`、`overlay/case-<case_id>.json`、`overlay/theory-<pack>.json`。**overlay 永不进入决策证据/`basis`/`influences`；默认不显示，需显式开关**；`aligns_with` 是推断，`related` 是个人联想。不设 `cobweb_link` 工具；由面板/`/cobweb link|note` 写；共享推断写成项目里的正常概念（`Procedure`/`Constraint`/`Decision`，正文写证据），不新增类型。

`overlay` 字段：`schema: "dsh-cobweb/overlay@1"`、`scope: {kind: project|case|theory, id}`（project→`p-…`，case→`c-…`，theory→pack）、`updated_at?`、`edges[]`、`notes[]`、`pinned[]`。`edges[i]`：`{ from, to, kind: aligns_with|related, note?, evidence?: string[], by: human:|ai:, at: RFC3339 }`；`from`/`to` 是 node/anchor-ref；**至少一端在 scope 内**（否则 `W_OVERLAY_SCOPE`，仍保留但不在该 scope 展示）；`aligns_with` 的 `evidence` 必须非空（锚点或原文摘录）；`related` 可无；`by` 必填。`notes[i]`：`{ id: "n-<int≥1>"（唯一、递增、不复用）, node, text, at, by? }`。`pinned[]`：node/anchor-ref 数组。overlay 校验不在 `cobweb_check` 里（项目只读）；写前/面板加载时校验：`E_OVERLAY_SHAPE`（JSON/字段）、`E_OVERLAY_EDGE`（边/笔记/置顶项）、`W_OVERLAY_UNRESOLVED`（节点/锚点在本机不可解析）、`W_OVERLAY_SCOPE`。

`activity.jsonl`：每行一个 JSON `{ ts: RFC3339, kind: "find"|"open"|"search", scope: "project"|"case"|"theory"|"all", project_id?, case_id?, query?, refs?: string[], source: "tool"|"panel"|"command" }`；append-only；追加前若 ≥2 MiB 把旧文件改名为 `activity.1.jsonl`（只留 1 份旧档），新文件重开；单行一次写。`find`/`show`/`search` 调用即记（含面板/命令）；`write` 只记项目 `log.md`，不进 activity。**查阅≠影响**：没有任何代码路径把 activity 变成 `influences`；直接读文件（未走工具/面板/命令）不在日志里，面板必须写明这条边界。

`projects.json`（registry）：`{ "schema": "dsh-cobweb/projects@1", "projects": [ { "project_id": "p-…", "name": "…", "roots": ["/abs/…"], "created_at": "…", "last_used_at": "…" } ] }`；同一 ID 可多 roots（复制副本）；`/cobweb project use` 更新 last_used；HTTP 无 cwd 时靠显式绑定/当前选择，不猜。`cases.json`：`{ "schema": "dsh-cobweb/cases@1", "cases": [ { "case_id": "c-…", "root": "/abs/…"|null, "legacy_ref": "pack/rel"|null, "title": "…", "registered_at": "…" } ] }`；只登记外部案例与缓存；`<lib>/cases/<id>/` 可自动发现；旧案例可由扫描 + 推导 ID 得到，registry 仅加速。两个文件可删可重建。

### 2.5 旧案例 sidecar：`<lib>/cases/annotations.json`

只用于**旧式案例**（`packs/*/cases/*.md`，无 snapshot）；新式案例的字段必须写在 `case.md`。append-only 目录 `cases/` 可新建；sidecar 不改旧文件、不改 `tierOf`（信任仍按旧文件算）。`inferred: true` **必填**（sidecar 一律推断；作者明示只能写进案例文件）；`by`、`annotated_at` 必填；每项至少一条 `evidence`：`{ at: "<包内相对路径>#Lx-Ly|#标题", quote: "<逐字引用>" }`，`at` 必须在包内、`quote` 必须通过现有 `quoteInSource`（同一“逐字引用”判据；省略号拼接不算）且落在该 `at` 行段/文件内；不满足 → `E_ANNOTATION_EVIDENCE`。

```json
{ "schema": "dsh-cobweb/annotations@1", "generated_at": "…",
  "cases": [ {
    "case_ref": "ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md",
    "anchors": [ { "id": "a1", "at": "cases/案例-Carbon-SideNav-当前页与折叠.md#L34", "kind": "spec", "note": "…", "inferred": true, "by": "ai:…", "annotated_at": "…" } ],
    "question_keys": [ { "key": "panel.current_state", "evidence": [ { "at": "cases/…#L34", "quote": "…" } ], "inferred": true, "by": "ai:…", "annotated_at": "…" } ],
    "decisions": [ { "decision": "d1", "question_key": "migration.strategy", "options": ["…","…"], "alternatives": [...], "inferred": true, "by": "ai:…", "annotated_at": "…", "evidence": [ { "at": "cases/…#L16", "quote": "…" } ] } ]
  } ] }
```

- `anchors` 位置连续 `a1..`，追加到旧案例的锚点命名空间；旧文件若已带 `anchors`，以文件为准，sidecar 不得再加 `anchors`（否则 `E_ANNOTATION_TARGET`）。`at` 基准 = 包目录；允许 URL（只存不抓）与 `kind` 同 §1.3。
- `decisions[].decision` 为 `d1..`，必须对应旧案例已有的决定；旧案例 0 决定（ui-design 8 个）不能加决定，只能加 `question_keys`/`anchors`。`question_keys` 是案例级话题键，用于“同问题先例”索引；每项有 `key`+`evidence`。
- 校验：`E_ANNOTATION_SHAPE`（结构/`inferred`/`by`）、`E_ANNOTATION_TARGET`（`case_ref`/`decision`/锚点越界或不存在）、`E_ANNOTATION_EVIDENCE`。sidecar 不参与“声明就绪度”，只计 `annotated` 栏。

### 2.6 fixtures

全部在 `docs/plans/fixtures/`（安装映射与验证命令见 `fixtures/README.md`）：`case.md` + `assets/src/{snippets/current-state.js,audit/panel-audit.json}`（新式案例与快照）、`decision.md`（项目 Decision）、`basis.json`、`overlay.json`、`annotations.json`（旧案例 sidecar，Carbon + GitHub）。已验证：两份 md 的 frontmatter 过现有 `parseYaml`，且 `serializeFrontmatter` 往返/幂等一致；`case.md` 在临时复制成 `<case>/` + 生成 `index.md` 后过 `lintDir(profile: local)` 与 `deliver` 均 0 findings；`decision.md` 的 `paths`/锚点指向本仓库真实 `client.js`，`refs`/`influences` 指向真实 `ui-design` 包与旧案例（`case:c-5bff981336#a1` 依赖 `annotations.json` 已安装）；`annotations.json` 每条 quote 均通过 `quoteInSource`；`overlay.json` 节点全部可解析；`basis.json` 与实测 digest/文件哈希一致。

## 3. 校验码与边界

`issue = { level: FAIL|WARN, code, path, message }`（沿用 `checkWeb` 形状；`E_*`=FAIL、`W_*`=WARN）。`ok = 没有 FAIL`；WARN 不改变 `ok`；`data_readiness` 与 `check` 结果都不含“通过/验收/签字/评分”。**写（`cobweb_write`/freeze 的 strict）**失败即抛 `Error`（带 `code`/`issues`）不落盘；**检查（`cobweb_check`/case check 的 lenient）**把目标不可解析降为 WARN。

| 组 | 新增码（级别） | 触发 |
|---|---|---|
| ID/锚点 | `E_NODE_ID`(F) | 节点/锚点引用语法错、非法 scheme（含 `artifact:`）、`#dN` 挂非 case、`implements` 缺锚点 |
| | `E_ANCHOR_SHAPE`(F) / `E_ANCHOR_KIND`(F) | `anchors` 非数组/项缺字段/id 不连续；kind 不在枚举 |
| | `E_ANCHOR_TARGET`(F) / `E_ANCHOR_RANGE`(F) | 路径不存在/越界/不允许 URL；`#Lx-Ly` 非法或越界 |
| | `W_ANCHOR_FRAGMENT_NOT_FOUND`(W) | 标题/符号找不到（不阻断） |
| | `E_IMPLEMENTS_TARGET`(F) / `W_IMPLEMENTS_UNRESOLVED`(W) | `implements` 已知目标缺节点/锚点（写）；目标本机不可解析（写/查） |
| | `E_FIELD_NOT_APPLICABLE`(F 写) / `W_FIELD_NOT_APPLICABLE`(W 查) | 非 Decision 写 Decision 专属字段；案例锚点写 `implements` |
| Decision | `E_DECISION_REQUIRED`(F) | 写：缺 `question_key/choice/why`；案例决定缺 `question/choice/why`（新旧均查）；新式严格模式缺 `question_key` |
| | `W_DECISION_INCOMPLETE`(W) | 查：项目 Decision 缺 `question_key/choice/why`（旧 4 条兼容）；案例决定缺 `question_key`（含新式宽松模式） |
| | `E_DECISION_SHAPE`(F) | 类型/语法/单行约束/options/alternatives/outcome/review/decided_at 形状错；`influences` 项缺 `node`/`effect`/`evidence` |
| | `E_CHOICE_NOT_IN_OPTIONS`(F) | `choice` 不在 `options` |
| | `E_INFLUENCE_ROLE`(F) | `role` 缺/非法 |
| | `E_DECISIVE_NO_COUNTERFACTUAL`(F) / `E_DECISIVE_NO_EVIDENCE`(F) | `role: decisive` 缺反事实/缺证据 |
| | `E_INFLUENCE_UNPINNED`(F 写) | 未解析的 case/project 目标既无 `title` 也无 `version`（theory 的 digest 已在 ID） |
| | `E_INFLUENCE_TARGET`(F 写) / `W_INFLUENCE_TARGET`(W 查) | 已知目标缺节点/锚点；同版理论缺 `rel` 或类型为 Case/Blueprint |
| | `E_INFLUENCE_VERSION`(F 写) / `W_INFLUENCE_VERSION_STALE`(W 查) | version 语法错/与已知目标当前版本不符 |
| | `W_INFLUENCE_UNRESOLVED`(W) | 目标本机不可解析（缺包/未知案例/未注册项目） |
| | `W_ALT_NO_EVIDENCE`(W) / `W_REVIEW_NO_OUTCOME`(W) | `when_better` 无 evidence；`verdict≠未知` 无 outcome |
| | `E_DECISION_REMOVE`(F) / `E_CONFLICT`(F) / `W_DECISION_CHANGED`(W) | remove 决策；`if_match` 冲突；已有决策 choice/options/question_key 被改 |
| 案例 | `E_CASE_ID`(F) / `E_SNAPSHOT_SHAPE`(F) / `E_SNAPSHOT_EMPTY`(F) / `E_CASE_DECISION_ID`(F) | `case_id` 格式/与目录不符/旧式带 `case_id`；snapshot 形状/组合；copied 无快照文件；decision id ≠ dN |
| | `W_CASE_VERIFY_STALE`(W) | 有 `verified` 但无一条 `at >= generated.at`（`tierOf` 为 unverified；VB6/Maria） |
| | `W_FROZEN_DRIFT`(W) / `W_CASE_FILE_DRIFT`(W) | 快照现算≠fingerprint / 旧文件哈希≠basis pin |
| | `W_INDEX_TRUST_STALE`(W) | 库索引里的（未核实/人已确认/机器确认）与 `tierOf` 不符（agent-workflow 2 条） |
| | `W_CASE_MISPLACED`(W) | `Case`/`Blueprint` 不在 `cases/`/`blueprints/` 目录（计入 digest 但不作理论/案例节点） |
| annotations | `E_ANNOTATION_SHAPE`(F) / `E_ANNOTATION_TARGET`(F) / `E_ANNOTATION_EVIDENCE`(F) | 见 §2.5 |
| basis | `W_BASIS_MISSING`(W)；`E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE`(F)；`W_BASIS_STALE`(W)；`W_PROJECT_UNREGISTERED`(W)；`W_THEORY_VERSION_STALE`(W) | §2.3；项目目标/`derived_from` 未注册；理论 pin 与当前包不同 |
| overlay | `E_OVERLAY_SHAPE`(F) / `E_OVERLAY_EDGE`(F)；`W_OVERLAY_UNRESOLVED`(W) / `W_OVERLAY_SCOPE`(W) | §2.4；overlay 不参与 `cobweb_check` |

沿用现有码（不重复造）：`E_FIELD/E_TYPE/E_PATHS/E_PATH_MISSING/E_PATH_UNSAFE/E_PATHS_REQUIRED/E_REFS/E_REF_MISSING/W_REF_MISSING/E_TAGS/E_SOURCES/E_GENERATED/E_TIME/E_VERIFIED/E_STATUS/E_TRUST_SELF_VERIFIED/E_TRUST_STATUS/E_DEPRECATED/E_SUPERSEDED_BY/E_LINK_BROKEN/E_INDEX_*/E_LOG_*/E_NO_WEB/E_CASE_INCOMPLETE/E_CASE_UNVERIFIED/E_CASE_UNPINNED/E_CASE_NO_ATTESTATION/E_CASE_CORRUPT/W_LEGACY_STATUS/E_LOCKED/E_NOT_FOUND/E_EMPTY_QUERY/E_ROOT`。

**`refs` 解析（写 strict / 查 lenient）**：URL 永远收（不抓）；legacy 路径：包已安装→必须存在，缺→`E_REF_MISSING`（查 `W_REF_MISSING`）；包未安装→WARN `W_REF_MISSING`（可携带）；`theory:` ID：包缺→WARN；同 digest 缺 rel/类型错→`E_REF_MISSING`（查 WARN）；异 digest→允许，`W_THEORY_VERSION_STALE`；`case:`/`project:` 引用（含锚点）：写时必须可解析（锚点存在），否则 `E_REF_MISSING`；查时不可解析→`W_REF_MISSING`。语法错一律 `E_NODE_ID`。

## 4. 旧数据兼容（不改旧文件；只读实测 2026-12-19）

- **旧 12 案例**：`packs/*/cases/*.md` 不改；走旧式分支，现有 `validateCase` 实测 0 issues；`check` 预期 0 FAIL、WARN = 6×`W_DECISION_INCOMPLETE`（6 条决定缺 `question_key`）+ 2×`W_CASE_VERIFY_STALE`（VB6/Maria）+ `W_INDEX_TRUST_STALE`（agent-workflow 的 GitHub/Java：`cases/index.md` 与包根 `index.md` 各一处，去重按实现；ui-design 无）。补充只写 sidecar：`question_key`/`alternatives`/`influences` 只从原文有据处推断，`inferred:true`+逐字 quote；旧案例 0 决定的 8 个只加 `question_keys`/`anchors`。`ui-design` 8 个索引写“人已确认”与 `tierOf` 一致；agent-workflow 索引/根索引写“未核实 4”，实际 GitHub/Java 为 `human-reviewed`——**信任只认 `tierOf`**，索引文字过期报 `W_INDEX_TRUST_STALE`，由索引重建修。旧案例的 `verified[].evidence` 是 `/home/...` 绝对路径，属历史数据；冻结新案例不复制旧 `verified`（`status: draft` 起步），否则 `deliver` 会报 `E_LEAK_HOME`。
- **旧 4 决策**（`cobweb/decisions/*.md`）：先只读跑 `check`：0 FAIL；WARN = 4×`W_DECISION_INCOMPLETE` + `W_BASIS_MISSING`，`ok:true`。增量迁移（P3）：先建 `basis.json`（`project_id` + `git:null` + `public:null`）；再按正文诚实补 `question_key`（建议：`recall.map_and_tools`、`process.no_acceptance`、`format.okf_extension`、`memory.memory_unit`，P3 定稿）、`choice`/`why`（从正文抄，不改写正文）、`options`（仅 `cobweb-recall-and-tools`、`okf-extension` 正文有 ①②/①②③，其余缺省）、`anchors`（指真实文件，如 `src/cobweb/recall.js#buildRecallText`、`src/cobweb/tools.js#cobweb_find`、`src/cobweb/web.js#writeConcept`）；`influences` 只写诚实角色：`手工提示记忆机制不可靠`→`constraint`（把校验放进工具）、`记忆放置与收益`→`framing`、`Local-generation`→`framing`（不声称 decisive）、`写有效条件/Write-validity`→`framing`（只约束写入实现，不决定 OKF 格式选择）；`refs` 保留原样不转影响力；`decided_at` 无据就留空；`outcome/review` 不编；`influences` 不硬写 `decisive`。首次 `cobweb_write` 更新时必须同时带 `question_key/choice/why`。
- **旧 25 概念**：新字段全部可选；`basis.json` 非 `.md`，`scanWeb`/`loadBundle`/`lintDir`/`viz`/`search` 天然忽略；`rebuildIndexes` 只写/删 `index.md`，不动 `basis.json`；`validateConcept` 仍只收 7 类，`Case`/`Blueprint` 不能进 `cobweb/`。原 25 条 + 4 决策在当前 `checkWeb` 为 `ok:true`、0 issues；新增规则后仍 0 FAIL（仅上述 WARN）。
- **七类/`Case`/`Blueprint` 判定**：理论节点 = 包内“digest 文件集”中 `type` 非空且 ∉ `{Case, Blueprint}`（共 3151）；案例 = `type: Case` 的旧 `packs/*/cases/*.md` + 新 `<lib>/cases/*/case.md` + registry 外部根（共 12）；`Blueprint`（3 个）只读保留、不进图、不进 case/theory 命中；`cobweb_find` 的 `scope=theory` 不返 Case/Blueprint，`scope=case` 只返 Case；旧 `/cobweb ask` 可保留旧行为，但新 `cobweb_find` 按此过滤。`Case`/`Blueprint` 放错目录 → `W_CASE_MISPLACED`。
- **旧 `cobweb` 七类不被破坏**：`cobweb/` 下只有 `.md` 概念 + `index.md`/`log.md` + `assets/` + 新增 `basis.json`；overlay/activity/registry 在用户状态目录；`annotations.json` 在库 `cases/`，都不进 `cobweb/` 或 pack。`cobweb/` 仍过 `lintDir(profile: local)`。

## 5. 数据就绪度口径（只读，不改数据）

**分母**：项目 = registry（或显式 root）中可读且有 `cobweb/` 的项目数；项目决策 = 可读 `cobweb/**/*.md` 中 `type: Decision` 的条数；案例 = 可读 `Case` 节点数（旧 + 新 + 注册外部）；案例决定 = 这些案例 `decisions[]` 条数之和；理论 = `packs/*` 包数与理论节点数。解析失败/坏 JSON 的对象列入 `unreadable`，**不进分母**（不把解析错误伪装成“缺字段”）；重复对象只算一次。

**“有”的判据**（声明的结构化字段；正文/prose 不算；sidecar 只进 `annotated`，不并入 `declared`）：`question_key` 语法合法；`options` 数组 ≥2、非空、互异；`choice`/`why` 非空字符串；`influences` ≥1 条结构合法（node 可解析、role 合法、effect/evidence 非空）；`decisive` ≥1 条 `role=decisive` 且 `counterfactual`+`evidence` 非空；`alternatives` ≥1 条 option 非空；`anchors` ≥1 条通过定位校验；`decided_at` 合法 RFC3339；`outcome` = `observed` 非空；`review` = verdict 合法（`成立/不成立/未知`）；`review_judged` = verdict 为 `成立/不成立`；案例级 `question_keys` = 任一决定有 `question_key`（或 sidecar 案例级 key）；`structured_decision` = 任一决定同时有 `id`（新式）+`question_key`+`choice`+`why`；`snapshot` = 新式快照存在；`with_basis`/`with_project_id` 看 `basis.json` 是否存在且 `project_id` 合法。`refs` 不计入 `influences`；`## 相关` 不计入 `anchors`；`sources` 不计入边。

**基线（只读实测，2026-12-19；`declared`；P2/P3 迁移前）**：

| 域 | 分母 | 字段计数 |
|---|---|---|
| 项目 | 1 个有 `cobweb/` 的项目 | `with_basis` 0/1；`with_project_id` 0/1；概念 25；`concepts_with_anchors` 0/25；决策 4 |
| 项目决策 | 4 | `question_key` 0/4；`options` 0/4（正文有选项 2/4：`cobweb-recall-and-tools`、`okf-extension`）；`choice` 0/4（正文 4/4）；`why` 0/4（正文 4/4）；`influences` 0/4（`refs` 4/4）；`decisive` 0/4；`alternatives` 0/4；`anchors` 0/4；`decided_at` 0/4；`outcome` 0/4；`review` 0/4 |
| 案例 | 12 | `decisions` 4/12（agent-workflow 4；ui-design 0/8）；`structured_decision` 0/12；`anchors` 0/12；`question_keys` 0/12；`options` 0/12；`alternatives` 0/12；`influences` 0/12；`snapshot` 0/12；`outcome` 0/12 |
| 案例决定 | 6 | `question` 6/6；`choice` 6/6；`why` 6/6；`id` 0/6；`question_key` 0/6；`options` 0/6；`influences` 0/6；`decisive` 0/6；`alternatives` 0/6；`anchors` 0/6；`outcome` 0/6；`review` 0/6 |
| 理论 | 3 包 / 3151 节点 | 包 digest 3/3；带公开 URL 0/3；`prior: likely` 等属性沿用 OKF |
| 信任 | 12 案例 | `human-reviewed` 10（GitHub、Java、ui-design 8）；`unverified` 2（VB6、Maria）；`machine-confirmed` 0 |
| annotated | sidecar 就绪后另计 | fixture 含 Carbon 2 keys + 2 anchors、GitHub 2 decisions 的推断；**不计入 declared** |

输出形状（`cobweb_check` 返回 `data_readiness`；`/cobweb case check` 共用 `cases`/`decisions.case` 段；**只读**：不建 basis、不写 registry/activity/annotations、不改 verified）：

```json
{ "as_of": "RFC3339", "unreadable": [],
  "project": { "total": 1, "with_basis": 0, "with_project_id": 0, "concepts": 25, "concepts_with_anchors": 0, "decisions": 4 },
  "decisions": { "project": { "total": 4, "declared": { "question_key": 0, "options": 0, "choice": 0, "why": 0, "influences": 0, "decisive": 0, "alternatives": 0, "anchors": 0, "decided_at": 0, "outcome": 0, "review": 0 } },
                 "case": { "total": 6, "declared": { "question_key": 0, "options": 0, "choice": 6, "why": 6, "influences": 0, "decisive": 0, "alternatives": 0, "anchors": 0, "outcome": 0, "review": 0 }, "annotated": {} } },
  "cases": { "total": 12, "declared": { "decisions": 4, "structured_decision": 0, "anchors": 0, "question_keys": 0, "options": 0, "alternatives": 0, "influences": 0, "snapshot": 0, "outcome": 0 }, "annotated": {} } }
```

就绪度低不是错误：低就只显示“未记录”，不自动补推断、不阻止使用；不把就绪度当效果证明。

## 6. 实现影响与接口（给 P2–P6）

**现有代码/契约冲突与最终决定**：

| 冲突点 | 事实 | 最终决定 |
|---|---|---|
| `validateCase` 必填 | 现要求 `family/source/envelope/parts/failures/checks`，`CASE_KINDS` 无 `local`；新式 fixture 报 5 FAIL | P2 加分叉：`snapshot` 存在走新式（`case_id/title/description/family/source/snapshot/sources/decisions` 必填；`parts/failures/checks/envelope` 可选但出现即校验；加 `source.kind: local`）；无 snapshot 走旧分支原样；旧 12 实测 0 issues |
| `lintDir` 与 `assets/` | 非 `.md` 是 asset；`assets/` 下无 frontmatter 的 `.md` 才免 `W_STRAY`；**带 frontmatter（无论有无 type）会成概念/W_STRAY**；`index.md`/`log.md` basename 会被当索引/日志校验；`deliver` 对 assets 也跑泄漏/自足/变更史 | 快照只放 `assets/src/`；冻结把带 frontmatter 或 basename 为 `index.md`/`log.md` 的 `.md` 改存 `.md.txt`（锚点 `at` 指新路径，`from` 记原路径）；links 放 `assets/links.md`；案例默认 `local`、`deliver` 只给公开交付；`case.md` 的 `sources` 指向快照文件（fixture 在 local/deliver 均 0 findings，已实测） |
| `cobweb` 概念类型 | `validateConcept` 只收 7 类；`Case`/`Blueprint` 不能放 `cobweb/` | 保持；案例在 `<lib>/cases/` 与 packs；`basis.json` 非 `.md` 被忽略；`checkWeb` 新增 basis/锚点/影响/就绪度检查，不改七类 |
| `refs` 严格校验与可携带 | 现 `strictRefs=true` 对任何缺失都 FAIL；`refExists` 只认 pack 路径/URL | 按 §3 分级：已安装/已知严格；未安装/未知的 theory 只 WARN；`refs` 扩展 node ID；`validateConcept` 的 refs 解析抽成共享 resolver（项目/库/registry/annotations 可注入） |
| `parseYaml` 能力 | 支持块映射/块序列/行内映射/行内序列/嵌套/引号/注释；**不支持块标量 `|`/`>`、多行 flow、锚点/别名、YAML tag**；数字仍是字符串；`unquote` 不解转义 | 新字段全部单行；fixtures 已实测可解析+序列化往返。**P4 修两个 bug**：`scalar` 需转义 `\` 与 `"`，`unquote` 对双引号值解 `\\`/`\"`（否则 `a: "x: y=\"z\""` 类值往返坏）；`cobweb_write` 拒绝结构化字段含换行（`E_DECISION_SHAPE` 等）。无需块标量 |
| 写无锁/无冲突 | `cobweb_write` 未用 `withBundleLock`；无 `if_match` | P4：`execute` 内 `await withBundleLock(cobwebDir, ...)` + 读回合并 + 原子写 + 锁内重建索引/日志/basis；`if_match` 不符 `E_CONFLICT`；决策 remove 拒绝 |
| `cobweb_check` 语义 | 现 `ok:true` 仅结构；`issues` 形状保持 | 新增检查全部按 §3；`ok` 仍只表示无 FAIL；加 `basis`、`data_readiness`；不生成报告/签字；旧项目迁移前 `ok` 仍 true |
| 检索范围 | `collectDocs` 只扫 `packs/`；`cobweb_find` scope 是 `project/library/both`；案例/蓝图都在 library 命中 | P2/P4：theory 过滤掉 `Case`/`Blueprint`；case 扫描旧 `packs/*/cases/` + `<lib>/cases/` + registry 外部；`scope: project|case|theory|all`（旧 `library`→case+theory、`both`→all 别名一版）；`question_key`/`family`/`kind`/`include_inferred` 过滤；空 query 仅带过滤时允许 |
| 信任/索引 | 索引文字可过期（agent-workflow 4 个案例写“未核实”，实际 2 个 human） | 信任只由 `tierOf` 计算；索引重建时按 `tierOf` 重写；`W_INDEX_TRUST_STALE` 由 case/lib check 报 |
| `influence.js` | 现有 `appendInfluence` 记录 ask/open/recall；`cobweb_find` 不记 | 保留库侧账本不动；新增用户级 `activity.jsonl`（§2.4）；二者都不等于影响；`influences` 只来自决策声明 |

**模块/接口建议（命名可调，职责与数据形状按本文）**：
- `src/cobweb/ids.js`：`parseNodeId`/`parseAnchorRef`/`buildTheoryId`/`buildCaseId`/`legacyCaseId`/`buildProjectId`/`anchorOf`；`packDigest(packDir)`、`snapshotFingerprint(caseDir)`、`caseFileSha256(file)`、`projectStateDigest(root)`；所有函数返回上述精确格式。
- `src/cobweb/anchors.js`：`validateAnchors(list, baseDir, {allowUrl})`（位置/kind/定位/行界）；`resolveAnchorRef(ref, ctx)`。
- `src/cobweb/basis.js`：`readBasis`/`validateBasis`/`initBasis`/`mergeBasisOnWrite`/`checkBasis`；`basis_updated`。
- `src/cobweb/cases.js`（P2）：`discoverCases({libraryDir, registry})`、`loadCase(ref)`、`caseIdOf`、`validateCaseFile(id, {strict})`、`readAnnotations`/`validateAnnotations`、`freezeCase`/`addCase`；`W_INDEX_TRUST_STALE`、`W_FROZEN_DRIFT`、`W_CASE_FILE_DRIFT`。
- `src/cobweb/overlay.js`：`overlayPath(scope)`、`readOverlay`、`validateOverlay`、`appendActivity`（滚动 2 MiB）。
- `src/cobweb/readiness.js`：`computeReadiness({projectRoot, libraryDir, registry})`（只读）。
- `src/cobweb/web.js`：`validateConcept` 增 `anchors`/Decision/影响/`implements`/`W_FIELD_NOT_APPLICABLE`；`checkWeb` 增 `basis`/`W_DECISION_INCOMPLETE`/`data_readiness`；`writeConcept` 增字段合并、`if_match`、决策规则、basis 自动更新；`scanWeb`/`expectedIndexes`/`rebuildIndexes` 不改语义（basis 自动免疫）。
- `src/cobweb/search.js`：`scope`/过滤/排除；`src/cobweb/tools.js`：4 工具（`cobweb_find`/`show`/`write`/`check`），写走锁与 activity；`index.js`：别名/退役、`/cobweb project init|list|status|use|fork`、`/cobweb case freeze|add|list|check`、`/cobweb link|note|pin`（可选）、registry/state 目录、skill 更新。
- `src/blueprint/schema.js`（P2）：`validateCase` 分叉 + `CASE_KINDS` 加 `local`；`validateFillReport` 等不动；`/blueprint build|fill` 下线、`lint` 留一版只读（P4）。
- `src/yaml.js`（P4）：转义修复 + 测试；`src/lint.js`：无需改规则；`src/bundle.js`：`serializeFrontmatter` 转义修复（与 yaml 同步）。
- 测试（P4 主导，P2/P3 补夹具）：`test/cobweb-*.test.js`、`test/blueprint.test.js`（新式/旧式）、`test/lint.test.js`（assets/case 目录）、`test/yaml.test.js`（转义）、`test/glue*.test.js`、`test/cobweb-tools.test.js`；新增网络夹具（临时项目 + 库 + fixtures/）。

**不做**：新数据库/SQLite/FTS/图库/全文索引服务；新概念类型（`Analysis`/`Artifact`）；`cobweb_link` 工具；自动实体对齐/合并；自动摘要/自动抽选项/自动把 `refs` 变 `influences`；面板（P5）；验收/报告/签字/闸门；P1 不写业务代码、不改测试、不改旧数据。

## 7. 与 `00-independent-plan.md`、`NETWORK.md` 及现有代码的不同决定

1. **ID**：旧案例 ID 改 `sha256("legacy:<pack>/<rel>")[:10]`（`00` 用 `sha1("library:…")`；统一 sha256 与域分隔，无已实现依赖）；`#dN`/`#aN` 是 1-based 位置，`decisions[].id`/`anchors[].id` 必须与位置一致，sidecar 用 `decision: "d1"`（不是零基 `index`）。
2. **`theory` digest 排除 `index.md`（及 `cases/`/`blueprints/`/`assets/`/隐藏项）**，不是“只排除 `log.md`”：索引是生成物、案例/蓝图不是理论节点；包级 digest 的“噪声”保留并在 §9-2 给默认。
3. **`links.md` 放 `assets/links.md`**；快照 `.md` 只要带 frontmatter 或 basename 是 `index.md`/`log.md` 就改名 `.md.txt`（不止“带 type 的”）；案例 lint 默认 `local`；`sources` 对新式 `local` 要求 ≥1 快照来源（`00` 未提，实测否则 local lint 报 `W_NO_SOURCE`）。
4. **`basis` 条目补 `title`/`url`/`legacy_ref`/`file_sha256`；`git` 为 `object|null`；加 `derived_from`；`implements` 也并入 basis**；未安装包且无 pin 的 legacy `refs` 不强行进 basis；`project` 目标可作 `influences`/`refs` 目标（`00` 保留），用 `cobweb:sha256` 版本，但不并入 basis；`derived_from` 只认 `project:` 节点。
5. **`refs` 允许 node ID（`theory:`/`case:`/`project:`）**，仍只是 cites；分级更细：未知 case/project 的 `refs` 写时 FAIL（改走 `influences` 带 title）；未安装理论路径或带 digest 的 `theory:` 写时只 WARN；旧 digest 允许并报 `W_THEORY_VERSION_STALE`。
6. **锚点错误分级**：行界/路径/越界是 FAIL（可精确判定）；标题/符号找不到才是 `W_ANCHOR_FRAGMENT_NOT_FOUND`（原 `W_ANCHOR_SYMBOL_NOT_FOUND`）；`implements` 目标语法与解析单独定；项目锚点 `at` 以**项目根**为基准（与 `paths` 同），不是概念目录。
7. **Decision 加 `decided_at`；写入核心是 `question_key/choice/why`（不是把全部字段写满）；检查缺失只 WARN**；新增 `E_CHOICE_NOT_IN_OPTIONS`、`W_ALT_NO_EVIDENCE`、`W_REVIEW_NO_OUTCOME`、`E_DECISION_REMOVE`、`W_DECISION_CHANGED`；`options` 可缺（就绪度显示）；`influences` 的 `version` 按目标 scheme 定（theory 在 ID 里；旧案例 `casefile:`；项目 `cobweb:`）。
8. **旧 4 决策的 `question_key` 建议与 `influences` 诚实归类**（§4）是 P3 的默认输入；不把 `refs` 自动升级、不写 `decisive`；旧 4 的正文/`generated` 由工具写入时刷新，正文不改。
9. **案例**：`source.kind: local`；新式要求 `decisions` 字段（可为空数组）与 `anchors` 可选，不把“0 决定”判 FAIL（旧 ui-design 8 个就是 0 决定）；`snapshot` 与新式必填清单见 §2.1。
10. **overlay/activity**：文件命名 `project-<id>`/`case-<id>`/`theory-<pack>`；`scope.id` 不带前缀；新增 `annotated_at`/`by`/`inferred`；overlay 边至少一端在 scope；`activity` 的 `source` 加 `command`、`kind` 用 `open`（对应 `cobweb_show`）。
11. **信任**：`agent-workflow` 索引与根索引写“未核实 4”过期（实际 2 个人确认，`NETWORK` 只点了 VB6、`00` 点了 VB6/Maria；两者对 Git/Java 的正确判断不能引用索引文字）；`W_CASE_VERIFY_STALE`/`W_INDEX_TRUST_STALE` 明确化。

## 8. 查库记录（性质：论文先验 vs 本项目实测）

- `agent-workflow/constraints/可审计决策记录要求.md`（**论文档案/先验**，arXiv 2606.20669）：自动化决策要记录“决定了什么 + 为什么”。→ 支持 Decision 的 `choice`/`why`/`evidence` 与正文保留叙事；**不证明**记录字段能提高决策质量，也不决定 schema。库内无 schema/ID 结论。
- `agent-workflow/procedures/反事实评估未选行动.md`（论文档案/先验，2609.07984）：记录日志里未选行动缺结果。→ 支持 `alternatives` 可缺、`outcome` 不强求、无 `outcome` 不说“更优”、`decisive` 必须有 `counterfactual`（否则只是声明）；不提供“反事实字段有效”的实测。
- `agent-workflow/constraints/写有效条件.md`、`agent-workflow/constraints/Write-validity.md`（论文档案/先验，2605.20563）：写入有效的前提是目标与读依赖未被改。→ 支持读回合并、`if_match`、写时锚点/目标存在性校验、`basis` 版本漂移提示；不涉及 ID 语法或摘要算法。
- `agent-engineering/facts/记忆评估两途径.md`（论文档案/先验，2404.13501）：直接评估 vs 任务间接评估。→ 支持把数据就绪度做成直接计数、不拿“check 全绿”当效果；不决定字段。
- `agent-engineering/facts/知识会过期.md`（论文档案/先验，2401.18059/RAPTOR）与 `agent-workflow/facts/过期事实识别.md`（论文档案/先验，2610.32578）：事实会过期；agent 难以发现过期。→ 支持 `pack@digest`/`fingerprint`/`file_sha256` 与漂移 WARN、保留旧 pin 不自动改写；不规定 pack 级摘要的具体算法；本项目“旧索引信任过期”是**实测**（§4），不是库条目。
- `agent-engineering/constraints/rationale-标注成本高.md`（论文档案/先验，2201.11903）：高质量自然语言 rationale 标注成本高。→ 旁证：不强制每条决策写满字段、`influences/alternatives/outcome` 可缺、显示“未记录”；是类比，**不是**对决策字段成本的实测。
- `agent-workflow/procedures/记忆放置与收益.md`（论文档案/先验，LEGOMem）：高层用概览/地图、细粒度检索留给子任务。→ 支持案例按 `#dN`/`#aN` 切片展示、项目决策进地图标题；已在 `cobweb/decisions/cobweb-recall-and-tools.md` 使用。
- `agent-workflow/procedures/跨域复用经验.md`、`agent-workflow/procedures/失败模式知识.md`（论文档案/先验）：可复用做法/失败模式。→ 支持案例保留 `decisions`/`failures`/锚点的方向；不决定本 schema。
- `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（**本项目实测**、内部案例、`human-reviewed`）：审计零失败但用户判“差强人意”。→ 支持“结构检查/就绪度 ≠ 有效性”（P6/面板文案）；与 P1 的字段选择无直接关系。
- `ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`（oss 案例、`human-reviewed`）：被 fixture 引用为 `case:c-5bff981336`，其“当前态一个布尔”与 `#L20` Tab 序是该案例**原文**；`ui-design/constraints/焦点必须可见且键盘可达.md`（`prior: likely`，论文/设计系统先验）被 fixture 引用为理论约束。二者是 fixture 例子，不是本项目实测。
- **库里无关**：节点/锚点/边 ID 语法；`pack@digest`、`snapshot.fingerprint`、`casefile`、`cobweb:` 摘要算法；`project_id` 生成/复制/fork；`case.md`/`basis.json`/`overlay.json`/`activity.jsonl`/`annotations.json` 字段；`question_key` 语法；错误码；数据就绪度定义。这些来自用户约束（无 git/公开链接、项目优先、不设计验收）、现有代码事实与 `00` 方案，不是库内结论，也不应写成“库里要求”。

## 9. 未决（最多 3 个，给默认）

1. **同一 `project_id` 的多个根（复制副本）分歧**：默认 v1 registry 只列 `roots`，不跨根检测分歧；`cobweb_check` 只查当前根；独立演化必须先 `project fork`；v2 再考虑 registry 记录各根 `cobweb` 摘要并提示分歧。风险：两个副本同时演化会共享节点 ID 却内容不同；文档与面板需明说“同 ID=同 lineage，不等于同一份内容”。
2. **pack 级 digest 的噪声**：任一理论概念更新都让整包旧 pin 变“旧版”。默认保留 `pack@digest`；措辞用“依据包版本已变”，不声称被引概念内容已变；若试验显示误导，v2 在 `influences` 加可选 `concept_sha256`（不改 ID/不破坏旧数据）。
3. **旧 4 决策的 `options`/`decided_at` 回填**：默认只填正文有据的选项（2/4）与有据时间；`decided_at` 无据就留空显示“未记录”；不为了把就绪度做高而编造时间/选项/影响。P3 若从正文能逐字引到选项/时间，按 `evidence` 写进 P3 的迁移表。
