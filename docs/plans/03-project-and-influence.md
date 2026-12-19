# 03 项目、basis 与影响记录（P3）

状态：P3 细化稿，可直接实现；只读实测 + 内存 YAML 往返，**未改代码/测试/现有 `cobweb/`/库数据**。写域：`docs/plans/03-project-and-influence.md`。日期：2026-12-19。
输入：`00-independent-plan.md`、`01-schema-and-identity.md`、`fixtures/`、现有 `src/cobweb/{web,tools,search}.js`、`src/lock.js`、`src/influence.js`、`index.js`、`cobweb/` 25 概念/4 决策、`skills/cobweb.md`、`test/cobweb-*`、`test/glue*`，以及库条目（§8）。
硬约束：无 git/公开链接；不设计验收/报告/签字；保留 OKF；项目优先；案例/理论只读；`check` 只报结构与一致性。fixture 是合成示例，不是 dsh-cobweb 的真实记录。

## 0. 结论

1. **项目身份只认 `cobweb/basis.json`**：`project_id = p-<小写 UUIDv4>`，生成一次；不写 `index.md`、不由路径/git 推导。`cobweb_write` 自动建/更 basis（只增 + 补空 + 每次全量扫）；`cobweb_check`/`find`/`show`/`project status|list|use` 只读不建；命令与面板共用同一套 `basis.js`/`projects.js`。
2. **根 `index.md`/`log.md` 不写 basis**：`index.md` 是 `expectedIndexes` 的派生物，`log.md` 只记概念；basis 是非 `.md` 的唯一真相源，不进七类/索引/日志/搜索/viz。
3. **HTTP 没有 cwd，不猜**：用户级 `bindings.json` 存「会话→项目」与 `default`（含 `root`）；解析顺序：显式 `?project=` > session > default > 无；显式无效返回 `stale:true` **不回落**；`last_used_at` 只排序，不参与解析。
4. **Decision 写入核心是 `question_key/choice/why`**；其余字段可选、只计就绪度；`refs` 只算 cites，代码不把 `refs` 自动变 `influences`；`decisive` 必须同时有 `evidence`+`counterfactual`；无 `outcome` 不显示“更优”；`decided_at` 不用 `generated.at`/文件名日期冒充。
5. **旧 4 决策增量迁移**：4 个 `question_key`、7 条 `influences`（constraint 3 / framing 1 / post_hoc 3）、16 个锚点、4 个 `choice`/`why`、2 个 `options`；**不补** `decided_at/alternatives/outcome/review/decisive`。`非 post_hoc` 影响只有 2/4 决策——这是诚实结果，不为好看硬写。
6. **overlay/activity 在用户级状态目录**：按 scope ID 分片；面板/命令写 overlay，模型工具不写；第一版无 `cobweb_link`；共享推断写成正常项目概念，不新增类型/平行目录。**查阅（activity）≠ 采纳（`influences`）**，没有任何代码路径把前者变后者。
7. **并发复用 `withBundleLock`**：在 `cobweb_write` 工具层取一次锁（`withBundleLock(webDir)`，默认 tmp 租约；不用库的 `lockRootOf`）；锁内读回→合并→校验→写概念→basis→索引→日志；决策 append-only（新文件、不 remove、取代用 `superseded_by: /decisions/…`）；`if_match` 不符 `E_CONFLICT` 不落盘；改旧决策关键字段给 `W_DECISION_CHANGED`。
8. **就绪度**：现状 25 概念/4 决策：`question_key 0/4`、`influences 0/4`、`anchors 0/25`、`refs 4/4`、正文有 options 2/4；12 案例 / 6 条决定均 0 结构化字段。迁移只改项目侧（§6）；`check` 全绿不是效果，`data_readiness` 只计数。

### 0.1 与 00/P1 的差异与纠正（P1 §7-8 授权 P3 定稿旧决策映射）

| 点 | 00/P1 默认 | P3 定稿 | 理由 |
|---|---|---|---|
| `project-first-memory` 两条 refs | P1 §4 未给 role（漏列） | `记忆长期协作`、`持久经验记忆` → `post_hoc` | 正文自述“只提供一般旁证，没有决定对象”；P1 实际有 7 条 refs，§4 只覆盖 4 条 |
| `Local-generation` | P1：`framing` | `post_hoc` | 正文自述“只支持…不直接推出不做验收”，决定来自用户设计说明；归 post_hoc 不声称因果 |
| `写有效条件`/`Write-validity` | P1：`framing`（不决定格式） | `constraint`（约束写入实现） | role 是“限制可行域/必须满足”；它们约束 decision 内的写入规则，不决定主选项，正是 constraint |
| `W_BASIS_STALE` | P1 §2.3：“当前可解析/已钉的依据不在 basis” | 按**引用里记录的版本**对账；包更新只报 `W_THEORY_VERSION_STALE` | 否则一次包更新同时报两个 WARN，且把“旧决定保留旧 pin”说成 basis 缺项 |
| `cobweb_check` 默认范围 | P1 §4 把旧 12 案例的 6+2+`W_INDEX_TRUST_STALE`（1–2）个 WARN 与项目检查混写 | 默认 `scope=project` 只查项目+basis 对账；案例自身 WARN 走 `scope=case\|all`/`/cobweb case check`；`data_readiness` 仍全量 | 否则 dsh-cobweb 永远背着旧案例 WARN；P1 §5 本就分 `cases`/`decisions.case` 段（P2/P4 对齐） |
| `00` “案例 decisions 4/12” | 易读成 4 条决定 | 4/12 是**有 decisions 的案例数**，决定条数是 **6**（2+2+1+1） | 实测口径；P1 §5 已分列 |
| `00` §8 “给 25 概念补锚点” | 与 basis/决策同批 | 本批只补 4 决策的 16 个锚点；25 概念锚点另批（可选） | 锚点服务方法/产物定位，不是 4 决策迁移前置；避免 25 文件大改 |

## 1. basis 与项目身份

### 1.1 何时生成/更新（`src/cobweb/basis.js`）

- **生成**：`/cobweb project init`（无 basis 时）；或 `cobweb_write` 发现缺 basis 时自动建。`project_id = "p-" + crypto.randomUUID().toLowerCase()`；`created_at = now`。只读入口（`check`/`find`/`show`/`status`/`list`/`use`）**不建**。
- **更新**：每次成功 `cobweb_write` 在锁内**全量扫描**当前 `cobweb/` 概念，从三处收集：Decision `influences`、所有概念 `refs`、锚点 `implements`。只增 + 补空 + 不覆盖已有非空 pin；`updated_at` 仅在确有新增/补空时刷新；返回 `basis_updated:{theory:[…],cases:[…]}`（只列本次变化）。全量扫意味着手改概念或上次写失败遗留会在下一次成功写入时补齐。
- **目标映射**：theory——装库按当前 `pack` digest；`theory:<pack>@<digest>/<rel>` 用 ID 里的 digest（包不在本机也收，`title` 取 `influence.title` 否则 rel）；未安装且无 digest 的 legacy `refs` 不收；同一包可有多条历史 digest（键 `(pack,digest)`，旧 pin 保留）。case——已知/已钉写 `fingerprint`/`file_sha256`/`legacy_ref`；只有 `case_id`+`title` 的其余 null。`project:` 目标与 URL 不进 basis。
- **删除/过期**：basis **只增、不自动删**。删概念/决策不删 basis 条目（历史 pin；面板可标“当前无引用”）；当前引用（按记录版本）不在 basis → `W_BASIS_STALE`，下次写自补。`basis.json` 被删 → 下次写生成新 UUID（新 lineage，旧 `project:` 引用失效）；保 ID 先备份或 `init --id`。损坏 → `E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE`（FAIL），阻断写、不静默重建。v1 无 prune/remove；确要清理只能手改（先备份，只删全项目无引用条目）。
- **写入顺序（锁内）**：先完成全部校验与 next-state 计算（basis 坏先失败，不写概念）→ 写概念 → 写 basis → 重建索引 → 追加日志 → 登记绑定（best-effort）。校验失败不落任何文件；I/O 中途失败不回滚，返回错误，下次写/`check` 补齐。

```json
// cobweb/basis.json（dsh-cobweb 迁移后的真实形状；不是 fixture）
{ "schema": "dsh-cobweb/basis@1", "project_id": "p-<迁移时生成>", "name": "dsh-cobweb",
  "created_at": "<迁移时刻>", "updated_at": "<迁移时刻>", "git": null, "derived_from": null,
  "basis": { "theory": [ { "pack": "agent-workflow", "digest": "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e", "title": "Agent Workflow & Planning", "url": null } ], "cases": [] },
  "public": { "project": null, "library": null } }
```

- `name`：`--name` 优先；否则 `package.json.name`（dsh-cobweb），再否则根目录 basename。`git`/`derived_from` v1 恒 null（不读 `.git/config`、不从 remote 推导）；`public.*` 可空、不自动填。`cases: []` 因为 4 决策只引理论。fixture 的 `p-3f2a…`+`ui-design`+Carbon 是合成的，**不要**拷进本仓库。

### 1.2 身份、复制、分叉

- `project_id` 只存 basis；不写进 `index.md`、`package.json`、目录名。复制/解压整目录 = 同 ID 同 lineage；registry `roots` 可多项；`bindings` 记录当前读哪个 root。同 ID 不代表内容相同；v1 不跨根检测分歧，`check` 只查当前 root；独立演化用 v2 `project fork`（新 UUID + `derived_from:{project:"project:<旧>",at}`；旧决定里的 `project:<旧>` 留作历史）；`derived_from` 字段 v1 预留不写。
- 无 git：`git:null`；将来有 git 只补 `{origin,commit}` 元数据，不改 ID/节点 ID；`origin` 不进任何 ID。

### 1.3 命令与本地绑定（`src/cobweb/projects.js`、`state.js`）

- **不要用 `rootFor(agent)`**：它解析知识库产出目录（`local/<工作区>` 或 `bundleDir`），不是项目根。`/cobweb project *` 用 `agent.session.header.cwd` → `findProjectRoot(cwd, cfg.cobwebDir)`；`--root <路径>` 显式覆盖；`agent.session.id` 作绑定键（缺省 `default`）。

| 命令 | 写? | 语义 |
|---|---|---|
| `init [--root] [--name] [--id p-…]` | basis/空 index/registry/bindings | 无 basis：建 basis（扫描现有概念并入）+ 若无 `cobweb/index.md` 用 `rebuildIndexes` 建空根索引（避免 check 立刻 `E_INDEX_MISSING`）；已有 basis：不改 ID/name/created_at，按现有概念只增补空后幂等打印；`--id` 与已有 ID 不同 → `E_PROJECT_ID_CONFLICT`，绝不覆盖；不建任何概念 |
| `status [--root] [--json]` | 否 | 根、basis 摘要（ID/name/created/updated、theory/cases 条数、`public` 或「未公开/仅本地」）、对账 WARN、决策计数；缺 basis 报 `W_BASIS_MISSING` 文案，不建 |
| `list [--json]` | 否 | `projects.json` 各项目 ID/name/roots（标 missing）/last_used/是否当前；无 registry 给初始化提示 |
| `use <p-…\|路径> [--root]` | registry + bindings | 路径：`cobweb/basis.json` 必须存在可读；ID：查 registry（多 root 用 `--root` 或绑定 root；默认第一个存在 root）；登记/保留 roots、更新 `last_used_at`、写 `sessions[sid]` 与 `default`；`use` 不建 basis；含空格路径先 `cd` 再 `use .`（`/cobweb` 按空白拆分） |

- 状态目录 `stateDir()`：`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`。文件：`projects.json`（P1 形状）、`bindings.json`、`overlay/`、`activity.jsonl`（+`activity.1.jsonl`）。registry/bindings 是可删缓存。`bindings.json`：`{schema:"dsh-cobweb/bindings@1", sessions:{"<sid>":{project_id,root,at}}, default:{project_id,root,at}|null}`；**必须存 root**（同 ID 多副本、HTTP 无 cwd）。
- `resolveProject({session, explicit})`（只读）→ `{project:{project_id,name,root}|null, source:'explicit'|'session'|'default'|'none', stale:boolean, reason?:'unregistered'|'missing_root'|'basis_invalid'}`：explicit（`p-…`）→ 优先该 ID 的 session/default 绑定 root，否则 registry 里第一个存在且 `basis.project_id` 相同的 root；无效 → `{project:null,source:'explicit',stale:true,reason}`（不回落）；session → 无效同样 `stale:true`（不静默换项目）；default → 无效 `stale`；都无 → `{project:null,source:'none',stale:false}`。`last_used_at`/mtime 不参与解析。`project use`/`init` 写 session+default；`cobweb_write` 写 session+default；`cobweb_find/show/check` 仅在已读到 basis 时写 session（不建 basis、不改 default）。面板切项目 = 显式绑定（带 `x-scribe:1` 的动作；端点由 P5 定），不猜 cwd。

### 1.4 提示口径（只 warning；缺数据不是错误）

| 情况 | 码/级别 | 动作/文案 |
|---|---|---|
| basis 缺失 | `W_BASIS_MISSING`(W) | check 提示；写一次或 `project init`；不自动建 |
| basis 损坏 | `E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE`(F) | 阻断写；不静默重建 |
| 引用（按记录版本）未进 basis | `W_BASIS_STALE`(W) | 手改/写失败遗留；下次写自动补 |
| 理论包摘要变了 | `W_THEORY_VERSION_STALE`(W) | 「依据包版本已变（旧决定保留当时版本）」；不自动改旧决定、不自动加新 digest |
| 旧案例文件变/新式快照变 | `W_CASE_FILE_DRIFT`/`W_FROZEN_DRIFT`(W) | basis/引用 pin 与现文件不符；不自动修 |
| 目标不可解析/项目未注册 | `W_INFLUENCE_UNRESOLVED`/`W_PROJECT_UNREGISTERED`(W) | 缺包/未知案例/未注册项目；写时仅已知目标缺失/未钉才 FAIL（`E_INFLUENCE_TARGET`/`E_INFLUENCE_UNPINNED`/`E_INFLUENCE_VERSION`）；未安装/未知允许写但须 `title`/`version` |
| case/project 版本变了 | `W_INFLUENCE_VERSION_STALE`(W) | 旧版本保留，不自动改 |
| 未公开 | 无码（信息） | `public.*`/条目 `url` 为 null →「未公开/仅本地」；有值须 `http(s)://` |
| 复制副本 | 无码（信息） | `list` 标 roots；「同 ID=同 lineage，不等于同一份内容」 |

- **修正（实现陷阱）**：当前 `writeConcept` 对 `issues.length` 就抛错（`src/cobweb/web.js` L644-650）。P4 必须改成只对 FAIL 抛、WARN 随结果返回（合并进 `warnings`），否则 `W_ANCHOR_FRAGMENT_NOT_FOUND`/`W_THEORY_VERSION_STALE`/`W_ALT_NO_EVIDENCE` 会把写拦死。

## 2. Decision 契约与示例

### 2.1 字段（写 strict / 查 lenient；P1 §2.2 落地）

| 字段 | 写 | 查 | 语义与校验 |
|---|---|---|---|
| `question_key` | 必填 | 缺/空 → `W_DECISION_INCOMPLETE` | `^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*){1,3}$`、≤64；2–4 段小写点分；**同 key 才并排**；不建全局枚举/本体 |
| `options` | 可选 | 缺只计就绪度 | ≥2、非空、互异、单行；建议 2–8；不要求穷尽 |
| `choice` | 必填 | 缺/空 → `W_DECISION_INCOMPLETE` | 单行；有 `options` 时必须 ∈ options（`E_CHOICE_NOT_IN_OPTIONS`） |
| `why` | 必填 | 缺/空 → `W_DECISION_INCOMPLETE` | 单行；决定当时的理由；不写事后合理化；与 `outcome`/`review` 分开 |
| `decided_at` | 可选 | 缺只计就绪度 | RFC3339；决定发生时间；不知道留空；**不得用 `generated.at`/文件名日期冒充** |
| `influences` | 可选 | 结构错 FAIL | 见 §2.2；唯一影响证据；`refs` 不自动转；`decisive` 缺反事实/证据 FAIL |
| `alternatives` | 可选 | 结构错 FAIL | `{option 必填, rejected_because?, when_better?, evidence?}`；`when_better` 非空无 `evidence` → `W_ALT_NO_EVIDENCE`；不排名 |
| `outcome` | 可选 | 结构错 FAIL | `{observed 必填非空, numbers?, evidence?, at?}`；没有=「未回看」；`numbers` 自由文本，不解析成百分比/分数 |
| `review` | 可选 | 结构错 FAIL | `{verdict: 成立\|不成立\|未知 必填, when_other_better?, note?, at?}`；`verdict≠未知` 且无 `outcome` → `W_REVIEW_NO_OUTCOME`；`未知` 可无 outcome |
| `anchors` | 可选 | 同 P1 §1.3 | 项目根基准；`implements` 可用；`a1..aN` 连续 |
| `paths/refs/tags/sources/status/generated/verified/superseded_by` | 沿用 | 沿用 | 未知字段保留；`refs` 只是 cites/导航 |

### 2.2 `influences` 与五种 role

形状：`{node, role, effect, evidence, counterfactual?, version?, title?}`；`node` 是 node/anchor-ref（P1 §1.1）；`effect`（取用了什么/改变了什么）、`evidence`（原文/锚点/库条目+性质）**所有 role 必填**；`decisive` 另需 `counterfactual`。`refs`/`## 相关` 只在 cites；**代码与迁移都不自动从 `refs` 生成 `influences`**；`post_hoc` 不声称因果。

| role | 判定（什么时候用） | 例 | 不要用 |
|---|---|---|---|
| `decisive` | 没有它就会选另一个选项；必须 `evidence`+`counterfactual` 双证据 | 仅 `fixtures/decision.md` 的 Carbon `#a1`（合成例：没有它就会各视图各自维护高亮） | 旧 4 决策的 7 条 refs 都不满足；不能拿“它很有道理/refs 里有”当证据，也不能拿“原文提到…”当反事实 |
| `constraint` | 限定可行域/必须满足的条件；不声称决定主选项 | 旧 `cobweb-recall-and-tools` 的 `手工提示记忆机制不可靠`（校验进工具）；旧 `okf-extension` 的 `写有效条件`/`Write-validity`（写前读回合并） | 只提供背景方向 → 不是 constraint |
| `option` | 提供被采用或认真考虑的候选做法 | 合成例：案例提供 `thin shim + 按行为波次切 PR` 并被采用 | 只是提到方法名词、未进候选 → 不是 option；现有 7 条旧 refs 没有一条够 option |
| `framing` | 提供看问题的框架/方向，未排除其他选项 | 旧 `cobweb-recall-and-tools` 的 `记忆放置与收益`（高层地图+按需检索） | 决定来自用户要求/工程教训 → 只是事后旁证 → `post_hoc` |
| `post_hoc` | 决定后引用作解释/旁证，不声称因果 | 旧 `no-acceptance` 的 `Local-generation`；旧 `project-first-memory` 的 `记忆长期协作`/`持久经验记忆` | 决定当时确实用了它 → 选真实 role |

- **decisive 双证据**：`evidence`（它确实存在且说了什么）+ `counterfactual`（没有它选择会怎样）；缺一 FAIL（`E_DECISIVE_NO_COUNTERFACTUAL`/`E_DECISIVE_NO_EVIDENCE`）。`evidence` 所有 role 都必填；`decisive` 额外再要 `counterfactual`，不能拿“它很有道理”顶 `evidence`，也不能拿“原文提到…”顶 `counterfactual`。
- **并排与“更好”**：同 `question_key` 才并排；不同 key 只展示「相邻问题」。不排名、不打分、不百分比、不算“更好”；没有 `outcome` 只说「另一个做法/在什么条件下更合适」；同 key 且有 `outcome` 才可并列结果（仍不排名）。`alternatives` 的 `when_better` 是条件句，不是“更优”打分。
- **未记录语义**：缺 `options`/`influences`/`alternatives`/`decided_at`/`outcome`/`review` 不报错、不推断；面板分别显示「未记录」「未回看」「未记录复盘」；`outcome` 只来自实际观察/数字/证据，不来自 `cobweb_check` 全绿。
- **旧决策兼容**：`W_DECISION_INCOMPLETE` 每个 Decision 一条（缺/空 `question_key|choice|why` 任一；消息列缺项；有值但类型/语法错走 `E_DECISION_SHAPE` FAIL）；不报缺 options/influences/alternatives/anchors/decided_at/outcome/review。旧 4 条只读只 WARN；首次 `cobweb_write` 更新须带齐三者（`E_DECISION_REQUIRED`）。`remove` Decision → `E_DECISION_REMOVE`；改已有 `choice/options/question_key` → 成功但 `W_DECISION_CHANGED`（建议新建 + `superseded_by`，`decided_at` 不自动改）。
- **示例**：全字段形状见 `fixtures/decision.md`（合成：`decisive`+`counterfactual`+`outcome`+`review` 全齐）。真实旧决策只补「当时知道的」：值见 §3，不写 `outcome/review`。

## 3. 旧 4 条决策迁移（映射表；本 agent 不改数据）

**公共前缀**：`AW = theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e`（2026-12-19 实测当前包 digest；迁移时若包已变，重算并用新值，记入迁移记录）。`agent-workflow` 标题 = `Agent Workflow & Planning`。7 条 refs 在本机全部可解析（已核对）。**只加字段**：`title/description/paths/refs/tags/正文` 不动；`index.md` 内容不变；`log.md` 由工具写 4 条「更新」；`generated.at` 由工具刷新。写入前用当前 `generated.at` 作 `if_match`：

| 文件 | 当前 `generated.at`（`if_match`） |
|---|---|
| `decisions/cobweb-recall-and-tools.md` | `2026-12-19T11:20:18.764Z` |
| `decisions/no-acceptance.md` | `2026-12-19T11:20:18.768Z` |
| `decisions/okf-extension.md` | `2026-12-19T11:20:18.770Z` |
| `decisions/project-first-memory.md` | `2026-12-19T11:20:18.773Z` |

| 文件 | question_key | options / choice / why（从正文抄） | anchors（a1..a4） | 不补 |
|---|---|---|---|---|
| `cobweb-recall-and-tools.md` | `recall.map_and_tools` | 选项：① 把整份项目知识网/知识库塞进上下文 ② 完全不注入，等模型自己想起来翻 ③ 每轮注入入口 + 概念标题，正文按需读。`choice`=③；`why`=「标题地图按需读正文、把每轮注入压到约 200 token；只写提示词没有环境反馈，把校验放进工具」 | `src/cobweb/recall.js#buildRecallText`(method)；`index.js#cobweb:map`(snippet)；`src/cobweb/tools.js#cobweb_find`(tool)；`src/hint.js#buildSubagentHint`(function) | ①/② 只进 options，不写成 alternatives（正文未逐条给 rejected_because/证据）；不补其他 |
| `no-acceptance.md` | `process.no_acceptance` | 无 options；`choice`=「不设计验收链」；`why`=「个人项目不总需要验收标准；结构问题用工具顺手检查就够，判断类的事留给人看代码/读概念」 | `index.js#retired`(snippet)；`src/cobweb/web.js#checkWeb`(function)；`src/cobweb/tools.js#cobweb_check`(tool)；`src/tools/policy.js#WRITE_TOOLS`(spec) | options/alternatives/decided_at/outcome/review/decisive |
| `okf-extension.md` | `format.okf_extension` | 选项：① 另起一套项目知识网格式（上一版独立插件 dsh-cobweb 的做法） ② 继续用 OKF，在概念上做一个小扩展。`choice`=②；`why`=「上一版独立 dsh-cobweb 丢掉了旧设计的 OKF 出处、知识库与可视化；做成 OKF 扩展能直接复用 bundle/lint/search」 | `src/cobweb/web.js#CONCEPT_TYPES`(format)；`src/cobweb/web.js#writeConcept`(function)；`src/lint.js#lintDir`(function)；`src/search.js#search`(function) | alternatives（①已是 option，正文没有“何时更合适”的条件+证据）；decided_at/outcome/review/decisive |
| `project-first-memory.md` | `memory.memory_unit`（沿用 P1） | 无 options；`choice`=「记忆对象是项目本身，不是对话」；`why`=「对话抽样总结贵、产出少；项目自述才是跨会话协作的共识（用户设计说明与前三代插件教训）」 | `src/cobweb/web.js#scanWeb`(method)；`index.js#cobweb:map`(snippet)；`src/cobweb/tools.js#cobweb_write`(tool)；`src/cobweb/recall.js#buildRecallText`(method) | options/alternatives/decided_at/outcome/review/decisive |

**7 条 `influences` 的精确值**（`node` = `AW/<rel>`；`effect`/`evidence` 单行；`version` 省，digest 在 node 里）：

| 决策 | node | role | effect | evidence |
|---|---|---|---|---|
| recall | `AW/constraints/手工提示记忆机制不可靠.md` | constraint | 把规范校验放进 `cobweb_write` / `cobweb_check`，而不是只在 skill 里写一段提示词 | 论文先验（摘要级）：仅靠手工提示、不带环境反馈的记忆机制在长程任务中不可靠。本项目：写前校验与 `checkWeb` 已落在工具里（`src/cobweb/web.js`） |
| recall | `AW/procedures/记忆放置与收益.md` | framing | 采用每轮只注入入口+标题地图、正文按需检索的分工，而不是整份注入 | 论文先验（摘要级）：编排者记忆用于高层规划/委派，细粒度检索留给更小的 agent。未给出 200 token 数值；该数值来自用户要求与本项目 recall 测试 |
| no-acceptance | `AW/decisions/Local-generation.md` | post_hoc | 事后用来解释「验收表/签字不能证明内容正确」；不决定「不做验收」本身 | 论文先验（摘要级）：一次写入只依赖模型看过的局部上下文，不等于全项目状态。决定本身来自用户设计说明与移除验收链的记录；本条不声称因果 |
| okf-extension | `AW/constraints/写有效条件.md` | constraint | 约束写入实现：更新前先读回当前概念再合并，索引/日志按磁盘现状重算 | 论文先验（摘要级）：写入有效的前提是目标与读依赖自上次观察后未被修改。只约束写入实现，不决定用 OKF 格式 |
| okf-extension | `AW/constraints/Write-validity.md` | constraint | 约束写入实现：写前校验本地视图与当前工作区一致，避免基于旧状态覆盖 | 论文先验（摘要级）：写有效当且仅当 agent 本地状态仍与当前工作区一致 |
| project-first-memory | `AW/procedures/记忆长期协作.md` | post_hoc | 事后旁证「记忆有利于长期协作」；不决定记忆对象是项目还是对话 | 论文先验（摘要级）：记忆通过记录、总结、维护关键信息改善多轮长期协作。决定来自用户设计说明与前三代插件教训 |
| project-first-memory | `AW/procedures/持久经验记忆.md` | post_hoc | 事后旁证「跨运行持久经验支持持续学习」；不决定记忆对象 | 论文先验（摘要级）：跨运行持久经验记忆支持持续学习。未比较项目与对话两种记忆对象 |

- 汇总：`constraint` 3、`framing` 1、`post_hoc` 3；**非 post_hoc = 4 条 / 2 决策**（recall、okf-extension）。迁移**不是**自动把 refs 变 influences：逐条人工判定，7 条 `refs` 原样保留作 cites；若评审认为 `post_hoc` 不该进 `influences`，删 3 条即可（influences 2/4，其余不变）。`alternatives` 0/4：正文只有 options 枚举；若 P6 试点坚持补，最多 `okf-extension` 的 ① 有正文依据（`rejected_because` 从“为什么”段摘，`when_better` 留空）；recall 的 ①② 缺逐条否定理由，不补；与 P6“2 条 alternatives”的差异交 lead 定。
- 锚点：16/16 已按 P1 §1.3 核对（文件存在；`#symbol` 按词边界命中；`a1..a4` 连续；`kind` 合法；`note` 可选；无行号锚点，P4 改行号不影响）。与 `06` §4 的示例行号对应：`recall.js#L52`=`buildRecallText`、`tools.js#L45`=`cobweb_find`、`web.js#L600`=`writeConcept`；用符号锚点是为免 P4 改行号后漂移。`index.js#cobweb:map`、`index.js#retired` 依赖 P4 不改这两个符号名；P4 落地后重跑 `cobweb_check`，miss 只 `W_ANCHOR_FRAGMENT_NOT_FOUND`，按新符号改 `at` 即可。
- **与 P4 的已知不一致（旧记录写“3 个工具”）**：旧 `cobweb-recall-and-tools` 正文/`choice` 写 3 个工具；P4 加 `cobweb_show` 后旧记录会落后。迁移**不改旧正文**；默认由 P4 在加 `show` 的同一次改动里**新建**一条 Decision（新文件、`question_key` 如 `recall.tool_set`，与原 `recall.map_and_tools` 不同 key 只作相邻问题；正文写为什么加 `show`、`## 相关` 链回旧决定；`influences` 只记真实依据；无反事实/outcome 就留空），旧记录保留为历史（不标 deprecated，因为地图部分仍有效）；不在迁移时预写（应等 P4 落地后决定当时写）。
- YAML：上述字段已用现有 `parseYaml`/`serializeFrontmatter` 做**内存往返**，4 份 frontmatter 全部 OK（未落盘）；写盘由 `cobweb_write` 负责引号/单行校验。表内反引号是 Markdown 排版，写入取纯文本（反引号带不带都合法，但不进语义）。
- `decided_at`：无据（正文无日期、`generated.at` 是生成时间），4/4 留空；`alternatives`：正文只列 options，无逐条 rejected/when_better 证据，4/4 留空；`outcome`/`review`：无回看记录，4/4 留空；`decisive`：0 条——没有一条能诚实写出反事实。**不写 `W_DECISION_INCOMPLETE` 的假象**：迁移后 4 条均齐 `question_key/choice/why`，该 WARN 归零。
- 迁移步骤（P4 后执行）：① 预建/确认 `cobweb/basis.json`（固定 UUID，记入迁移记录；`theory` 可先填 `agent-workflow@a60d…` 或留空）；② 逐条 `cobweb_write({path, question_key, choice, why, options?, influences, anchors, if_match:<上表>})`，省略 body/title/description/paths/refs/tags；③ `cobweb_check` + 只读就绪度核对 §6；④ `git` 不可用，记录 UUID/迁移时间在迁移说明即可。`fixtures/basis.json` 的 ID/digest/Carbon 是合成示例，不拷入。

## 4. overlay / activity（用户级，不随项目/库走）

- **文件**：`$STATE/overlay/project-<pid>.json`、`overlay/case-<cid>.json`、`overlay/theory-<pack>.json`；一 scope 一文件、原子写；不提交（无 git；将来有 git 也在项目外）；目录/文件权限 best-effort 0700/0600（含个人笔记）。overlay/activity 不写 basis、不进 `cobweb_check`、不随项目复制。
- **overlay JSON**（P1 §2.4 + P3 可选 `note_seq`）：`{schema:"dsh-cobweb/overlay@1", scope:{kind,id}, updated_at, note_seq?, edges:[{from,to,kind:"aligns_with"|"related",note?,evidence?:string[],by:"human:<id>"|"ai:<model>",at}], notes:[{id:"n-<int>",node,text,at,by?}], pinned:[node-ref]}`；`scope.id` 不带前缀（`p-…`/`c-…`/pack）。`note_seq` 记录已发出的最大 note 号，支持 `remove_note` 后 `n-<int>` 不复用（P1 字段全保留，仅此附加）。
- **原语**（`src/cobweb/overlay.js`；P5 直接调）：`overlayFor(scope)`（=P1 的 `readOverlay`，只读，不抛；缺失返回空 overlay）→ `{overlay, issues}`；`validateOverlay(overlay,{scope})` → `{ok, issues}`；`appendOverlayOp({scope, op, …payload, by, now})`；`appendActivity(event)` → boolean。op：`add_edge`（key=`(from,to,kind)`，重复写=更新 note/evidence/at/by）、`remove_edge`（按 key）、`add_note`（`n-<note_seq+1>`）、`remove_note`（按 id）、`pin`/`unpin`（去重）。服务端填 `at`；`by` 服务端定；`add_edge` 至少一端在 scope 内（否则 `E_OVERLAY_EDGE`）；`aligns_with` 必须非空 `evidence`；节点不可解析 → `W_OVERLAY_UNRESOLVED`（保留，不丢）；码：`E_OVERLAY_SHAPE`/`E_OVERLAY_EDGE`/`W_OVERLAY_UNRESOLVED`/`W_OVERLAY_SCOPE`。边只落一个 scope 文件（`add_edge` 的 scope 由调用方给：面板当前页；命令含当前项目端 → project，否则 from 端）；`overlayFor(scope)` 只读该 scope 文件、不跨文件聚合（P5 要跨页可见可遍历可选 `listOverlayScopes()`）。按 scope 文件用 `withBundleLock` 串行（同进程排队、跨进程租约；锁不到返回 `E_LOCKED`，不丢写）。
- **谁写**：模型工具——`find/show` 默认不读 overlay（`include_inferred:true` 才把个人边/笔记放单独 `inferred`，不进 hits/证据、不参与打分）；`write/check` 不碰 overlay；**无 `cobweb_link`**。面板——唯一 UI 写者（`POST /okf/net/overlay`，`x-scribe:1`；`by` 只接受 `human:<userName>`（拿不到用户名用 `human:local`），由服务端写入，不信客户端传的 by）；打开/检索调 `appendActivity({source:'panel'})`，页面加载不记。命令（可选）——`/cobweb link|note|pin` 复用同一 `appendOverlayOp`，`by:"human:"+cfg.userName`，scope 按上条推断；不另写实现。`project use/init` 与 `cobweb_write` 只写 registry/bindings，不写 overlay/activity。
- **共享推断**：overlay 是个人推断/笔记/置顶，永不进 `influences`/basis/证据、默认不显示。要共享：由 agent/人用 `cobweb_write` 写成项目里一条正常 `Procedure`/`Constraint`/`Decision`（正文写对齐+证据；`refs` 指双方；只有确实影响决定才写 `influences`）；**不新增 `Analysis` 类型、不建 `cobweb/analyses/`、不改案例/理论文件**。`cobweb_link` 第一版不做；实验证明高频需要再加。
- **activity**：`$STATE/activity.jsonl`；每行 `{ts, kind:"find"|"open"|"search", scope, project_id?, case_id?, query?, refs?, source:"tool"|"panel"|"command"}`（P1 字段，不加 session）。调用即记：`cobweb_find`→find(tool)、`cobweb_show`→open(tool)、面板检索/打开→panel、`/cobweb ask`→search(command；库侧 `.state/influence.jsonl` 照旧保留)；`write` 不进 activity（只进 `cobweb/log.md`）；`check` 不记。append-only、单行一次写、best-effort 不抛；≥2 MiB 前把旧档改名 `activity.1.jsonl`（只留 1 份旧档）；并发滚动最坏丢旧档、不丢新行；写失败在结果 `notes` 提示，不静默。`refs` 用 node/anchor ID（`find` 卡片的 `ref`；`/cobweb ask` 用 `theory:<pack>@<当前digest>/<rel>`），≤20 个、不记正文。
- **查阅 vs 采纳**：采纳 = `influences`（声明）；查阅 = activity（+库 `.state/influence.jsonl` 旧账本）；`refs` = cites。无代码路径从 activity/refs 生成 influences；直接读文件（未走工具/面板/命令）不在日志里；面板分栏并写明边界。`readActivity({since?,limit?,projectId?})` → `{rows,total}`；`summarizeActivity({projectId?})` → `{byRef:{ref:{count,last_ts,kinds}}, byKind, total}`（consultation 用；不并入 adoption）。
- **给 P5 的 loader（barrel 导出；`src/net/model.js` 与 `/okf/net/*` 归 P5，P3 不写路由/响应形状）**：`listProjects()`；`resolveProject({session,explicit})`；`loadProject(pid,{root}={})` → `{project_id,name,root,basis,decisions:[{rel,title,description,status,question_key,options,choice,why,decided_at,influences,alternatives,outcome,review,anchors,superseded_by,refs,generated_at}],concepts,anchors,check,readiness}`（root/basis 缺失抛带 `code` 的 Error，P5 转 stale/400）；`queryInfluences({target?,projectId?,role?,pack?,caseId?})` → `{rows:[{project_id,decision,title,role,effect,evidence,counterfactual?,node,version?,decided_at?,generated_at}],totals:{byRole}}`（只读声明 influences；`target` 精确匹配 node，或 `pack`/`caseId` 过滤；按 `decided_at` 降序、null 在后，**不用 `generated_at` 冒充决定时间**；无 `decided_at` 时 `decided_at:null`，显示「未记录」）；`overlayFor(scope)`；`readActivity`；`summarizeActivity`；可选 `listOverlayScopes()`。

## 5. 多 agent 写入与并发

- **复用 `withBundleLock`**：`src/lock.js` 是通用目录锁（按 `path.resolve(dir)` 哈希；进程内队列 + `O_EXCL` 文件租约、30s 心跳、崩溃可接管；拿不到抛 `E_LOCKED`）。`cobweb_write` 的 `execute` 改 async，**工具层**取一次 `await withBundleLock(web, task)`；`writeConcept`/`mergeBasisOnWrite`/`rebuildIndexes`/`appendLogFile` 不重复取锁（同 key 内层排队等外层→死锁）。**不要用** `index.js` 的 `lockRootOf()`（库 `.state/locks`；项目写不该依赖库）；用 `withBundleLock` 默认锁根（`os.tmpdir()/dsh-cobweb-locks`），同机同路径即同锁。`remove` 同锁；`check`/`find`/`show` 不取锁（只读；可能撞见写到一半的临时 `E_INDEX_STALE`，重查即可，不损坏数据）。
- **锁内顺序 & 不丢日志**：读回当前文件→合并→校验（basis/锚点/影响/Decision）→写概念→合并写 basis→`rebuildIndexes`→`appendLogFile`（读最新 `log.md` 再写）→登记绑定。当前 `appendLogFile` 在锁外，两个写者各读旧 log 会互相覆盖——**放进锁内是硬要求**。校验失败不落盘；I/O 中途失败不回滚，返回错误，下次写自愈（`check` 报落后）。
- **决策 append-only / 一文件一决策 / 时间序**：新 Decision 写新文件 `cobweb/decisions/<YYYY-MM-DD>-<slug>.md`（slug 小写连字符；文件名日期=写入日，**不冒充 `decided_at`**）；目标路径已存在当 update 处理，不静默覆盖；同日同 slug 撞名换 slug/加 `-2`。旧 4 个文件名不改。修订：新建同 `question_key` 文件，旧文件用 `cobweb_write` 设 `status: deprecated` + `superseded_by: /decisions/<新>.md`（OKF 约定根绝对路径；相对会解析成 `decisions/decisions/…`），并把旧文件 `question_key/choice/why` 补齐；`superseded_by` 只在 deprecated 时写（否则 lint `W_SUPERSEDED_BY`）；不 remove Decision。
- **`if_match` 与冲突**：`cobweb_write` 接受 `if_match` = 当前文件 `generated.at` 或 `sha256:<文件字节>`；锁内、写前比较；不符 → 抛 `E_CONFLICT`（`{code,path,expected,actual,current_generated_at,current_sha256}`，不落盘）；新文件带 `if_match` 视作不符。省略 = 读回字段合并（省略字段保留；同字段后写覆盖；Decision 关键字段被改给 `W_DECISION_CHANGED`）。`E_LOCKED`（另一进程持有）不静默跳过写，返回/抛出并提示重试。skill 要求：更新前先读；改 Decision/并发热点带 `if_match`；`E_CONFLICT` 后重读再写。
- **案例冻结独占**：P2 的 `freezeCase` 对 `<lib>/cases/<id>/` 独占创建 + `withBundleLock`（或 rename）拒绝覆盖已有 ID；`cobweb_write` 不写案例/理论，只读它们算 pin；`basis.cases` 只在项目锁内更新。两把锁对象不同，项目锁内只读案例、不取案例锁，无交叉死锁。
- **无 git 收敛**：单机单文件系统 + 锁是唯一收敛机制；复制副本同 ID 各自演化，v1 不检测/合并分歧；registry 可多 root，binding 决定读哪个；合只能人工（拷决策文件 + `cobweb_check`）；`project fork` v2；不靠 commit/PR/自动合并。
- **写进 skill 的规则（P4 改 `skills/cobweb.md`）**：① 先读 `cobweb/index.md`/`cobweb_find` 再改；改完同一次改动里同步概念。② 决定当时写 Decision：`question_key`+`choice`+`why` 必填；`options` 有就列；`influences` 只写真的用到的 role/effect/evidence；`decisive` 只在“没有它就会选别的”时写且带 `counterfactual`；否则留空/`post_hoc`。③ `refs` 是引用不是影响；不把 `refs` 抄成 `influences`；`outcome/review/alternatives/decided_at` 没记录留空，工具显示「未记录/未回看」，不编。④ 更新先读回，可带 `if_match`；`E_CONFLICT` 重读再写；不 remove Decision，用新文件 + `superseded_by: /decisions/…`；改旧决策先补 `question_key/choice/why`。⑤ 案例与理论只读；个人推断/笔记不写项目、不进证据（overlay 只由面板/命令写）；要共享写成正常 `Procedure`/`Constraint`/`Decision`，不建 `Analysis` 或平行目录。⑥ 同 `question_key` 才并排；不排名/不百分比；不拿 `check` 全绿当效果证明。⑦ 项目身份/依据只在 `cobweb/basis.json`；不手改 `index.md`/`log.md`；`project_id` 不随路径/git 变。

## 6. 数据就绪度：实测与迁移后预期（只读）

口径按 P1 §5；2026-12-19 本机只读脚本 + 人工核对，**未改数据**：

| 域 | 分母 | 现状（declared；P1 口径） |
|---|---|---|
| 项目 | 1 | `with_basis` 0/1；`with_project_id` 0/1；概念 25；`concepts_with_anchors` 0/25；25/25 有 `paths`（194 条）；4/25 有 `refs`（7 条，全在 4 决策）；决策 4 |
| 项目决策 | 4 | `question_key` 0/4；`options` 0/4（**正文有 2/4**）；`choice` 0/4（正文 4/4）；`why` 0/4（正文 4/4）；`refs` 4/4（7 条，仅 cites）；`influences` 0/4；`decisive`/`counterfactual` 0/4；`alternatives` 0/4；`anchors` 0/4；`decided_at` 0/4；`outcome` 0/4；`review` 0/4 |
| 案例 | 12 | `decisions` 4/12（共 6 条）；`structured_decision` 0/12；`anchors`/`question_keys`/`options`/`alternatives`/`influences`/`outcome` 0/12；`snapshot` 0/12 |
| 案例决定 | 6 | `question` 6/6；`choice` 6/6；`why` 6/6；`id`/`question_key`/`options`/`influences`/`decisive`/`alternatives`/`anchors`/`outcome`/`review` 0/6 |
| 理论 | 3 包/3151 节点 | digest 3/3；公开 url 0/3 |
| 信任 | 12 案例 | human-reviewed 10；unverified 2（VB6、Maria）；machine-confirmed 0 |
| annotated | — | 0：`<lib>/cases/` 尚不存在、无 `annotations.json`（P2 后另计，不计 declared） |

- 现状 `checkWeb`：`ok:true`、0 issues（实测）；按 P1 新规则预期 = 0 FAIL + 4×`W_DECISION_INCOMPLETE` + `W_BASIS_MISSING`（旧 4 决策只读只 WARN；`ok` 仍 true）。
- **迁移后预期**（同口径；项目侧只变这些；案例/理论/信任/annotated 不变）：

| 字段 | 迁移后 | 说明 |
|---|---|---|
| `with_basis` / `with_project_id` | 1/1；1/1 | basis：theory 1（agent-workflow@a60d…），cases 0，`public` null |
| `question_key` | 4/4 | `recall.map_and_tools`、`process.no_acceptance`、`format.okf_extension`、`memory.memory_unit` |
| `options` | 2/4 | 仅 recall(3)、okf-extension(2)；另两条正文无选项，不编 |
| `choice` / `why` | 4/4 | 从正文抄；正文不改 |
| `influences` | 4/4（7 条） | constraint 3 / framing 1 / post_hoc 3；`refs` 仍 7 条 cites |
| 非 post_hoc 影响 | 2/4 决策（4 条） | 诚实值；不把 post_hoc 当实质影响 |
| `decisive` | 0/4 | 没有一条同时具备 `counterfactual`+`evidence` 的旧依据 |
| `alternatives` / `decided_at` / `outcome` / `review` | 0/4 | 无据不编；面板显示「未记录/未回看」 |
| `anchors` | 4/4（16 个） | 均指向真实文件；符号/词边界锚点，非行号 |
| `concepts_with_anchors` | 0/25 | 25 概念锚点另批（§0.1） |

- 迁移后 `cobweb_check({root: dsh-cobweb})` 预期 `ok:true`、0 FAIL、0 WARN（项目 scope；旧案例 WARN 归 case check）。`data_readiness` 随迁移更新；`check` 全绿只证明结构/一致，不是效果（内部实测反例 `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`；库先验见 §8）。

## 7. 实现影响、测试与数据先行

**新增/改动（模块名可调；职责与数据形状按本文）**：

- 新增：`src/cobweb/state.js`（`stateDir()`/各路径/JSON 原子读写）；`src/cobweb/projects.js`（`listProjects`/`resolveProject`/`loadProject`/`initProject`/`useProject`/`projectStatus`/`bindSession`）；`src/cobweb/basis.js`（`readBasis`/`validateBasis`/`initBasis`/`mergeBasisOnWrite`/`checkBasis`）；`src/cobweb/overlay.js`（overlay + `appendActivity`/`readActivity`/`summarizeActivity`）；`src/cobweb/query.js`（`queryInfluences`）；`src/cobweb/readiness.js`；`ids.js`/`anchors.js`（P1 已列）。
- `web.js`：`writeConcept` 增 Decision 字段合并/`if_match`/锚点/`W_DECISION_CHANGED`/`E_DECISION_REMOVE`/WARN 不抛/basis 自动合并；`validateConcept` 增 Decision/锚点/影响/refs 的 node resolver；`checkWeb` 增 `scope`、`W_DECISION_INCOMPLETE`、basis 对账、`data_readiness`、`project_id`；`removeConcept` 拒 Decision；`expectedIndexes`/`rebuildIndexes` 语义不变（basis 天然免疫）。
- `tools.js`：4 工具（+`cobweb_show`）；`cobweb_write` 变 async + 锁 + 新参数 + `basis_updated`/`warnings`；`cobweb_find` scope/过滤 + activity；`cobweb_show` 切片/边/activity；`cobweb_check` scope/readiness；`createCobwebTools` 返回 4。`search.js`：`scope: project|case|theory|all`、排除 Case/Blueprint 出 theory、`question_key`/`family`/`kind`、空 query 仅带过滤时列清单、卡片 `ref` 用 node ID（case loader 由 P2 提供）。
- `index.js`：注册 4 个 cobweb 工具（保持 `withLibParam` 包装）；`/cobweb project init|status|list|use`、`/cobweb link|note|pin`（可选）、`/cobweb ask` 记 activity、命令 hint、skill 更新；`cobweb_*` 不进 `WRITE_TOOLS`（现状如此）；`project *` 不用 `rootFor`；P3 不改 `/okf/lib` 路由（只读数据由 P5 的 `/okf/net/*` 提供）。`src/cobweb/index.js` barrel 导出 P5 loader。**不变**：`src/cobweb/recall.js`（地图仍只注入入口+标题；不把 influences/outcome 塞进每轮注入）、`src/lock.js`（直接复用）、`src/influence.js`（库账本不动）、`src/tools/*` 退役/别名（P4 另算）、案例/理论数据、`client.js`（P5）。
- **测试**：必改——`test/cobweb-tools.test.js`（3→4 工具；`execute` 变 async，现有同步调用要 `await`；Decision 写必须带 `question_key/choice/why`；`cobweb_check` 的 `deepEqual(ok.issues,[])`/`issues.length===1`/`warnings.length===1` 需保证 basis 已建并按 code 断言）；`test/cobweb-web.test.js`（test 1 的 Decision 补三字段；写后 `cobweb/` 多 `basis.json`；手写/手动重建场景会多 `W_BASIS_MISSING`（WARN，`ok` 仍 true）；`checkWeb` 新 WARN/readiness）；`test/glue.test.js`（注册 10→4 工具；`scribe` 子命令）；`test/glue-web.test.js`（`/okf/lib` 不动；`/okf/net` 归 P5）；`test/client-wiring.test.js`（P5）。新增——`test/cobweb-project.test.js`（init/status/list/use/bindings/stale/复制/`--id` 冲突）；`test/cobweb-basis.test.js`（自动建/只增/补空/旧 pin/摘要变/`W_BASIS_STALE`/损坏）；`test/cobweb-decision.test.js`（必填/role/decisive/refs 不转/`W_DECISION_INCOMPLETE`/`if_match`/`W_DECISION_CHANGED`/`superseded_by`）；`test/cobweb-overlay.test.js`（ops/evidence/scope/note_seq/activity 滚动/查阅≠采纳）；`test/cobweb-concurrency.test.js`（两会话同写、冲突、日志/决策不丢）；`test/cobweb-influence-query.test.js`（adoption/consultation 分离）。夹具直接用 `docs/plans/fixtures/`。
- **可先做 / 依赖**：①`state/projects/overlay/basis/ids/anchors` 可先落（不依赖 P2）；②`queryInfluences`/`readiness` 可在现有数据上跑（旧决策缺字段只计 0）；③Decision 校验可先落，案例目标解析、`find` case scope、`show` 案例切片依赖 P2；`/okf/net` 依赖 P5；`project use`/绑定独立于 P2。
- **数据先行（不改代码可做；本 agent 未执行）**：D0 生成 `cobweb/basis.json`（UUID 记入迁移记录；`theory` 可先填 `agent-workflow@a60d…` 或留空等首次写补；旧代码只扫 `.md`，basis 被忽略，`cobweb/` 仍 `check` 0 issues）。D1 4 决策：推荐等 P4 落地后用 `cobweb_write` 逐条写（`if_match=<上表>`，带 §3 字段，省略 body/title 等），工具自动验 anchors/basis/日志/锁；若必须无代码先补，可按 §3 手写 YAML（已内存往返验证），但 `generated.at` 不刷新、索引不变、日志不加行（旧 check 仍 0 issues），之后仍要用 P4 的 `check` 复核；**不要双轨**（先手写再工具重写会多一轮 `generated.at`/log）。D2 可选：25 概念锚点分批补（Element/Procedure/Constraint 优先）。
- **fixture 对照**：`fixtures/basis.json`（`p-3f2a…`+`ui-design`+Carbon）与 `fixtures/decision.md`（`decisive/outcome/review/decided_at` 全齐）是**合成样例**，只演示形状/校验；真实迁移不拷其 ID/摘要/Carbon，不把 `outcome/review` 写成旧决策的真实记录。`fixtures/overlay.json` 的 `ai:p1-fixture` 只演示 `by` 形状；面板实际写 `human:*`。

## 8. 库依据（均为论文档案/模型先验，除注明外非本项目实测）

- `agent-workflow/constraints/可审计决策记录要求.md`（先验）：自动化决策须记“决定了什么+为什么” → 支持 `choice`/`why`/`evidence` 与正文叙事；**不证明**字段能提高决策质量，不决定 schema。
- `agent-workflow/procedures/反事实评估未选行动.md`（先验）：日志里未选行动缺结果 → 支持 `alternatives` 可缺、`outcome` 不强求、无 outcome 不说“更优”、`decisive` 必须有 `counterfactual`。
- `agent-workflow/constraints/写有效条件.md`、`Write-validity.md`、`procedures/写时冲突控制.md`、`procedures/拒绝过期写入.md`（先验）：写入有效前提是目标/依赖未变；过期写被拒并带新基线重试 → 支持读回合并、`if_match`、锁、`E_CONFLICT` 重读重试；不涉及 ID/basis。
- `agent-workflow/facts/上下文丢失导致决策矛盾.md`（先验）：上下文丢失导致前后矛盾决策 → 支持把决定持久记录、按 `question_key` 对齐；不决定字段。
- `agent-workflow/procedures/记忆长期协作.md`、`持久经验记忆.md`（先验）：记忆有利长期协作/跨运行学习 → 仅一般旁证；`project-first-memory` 引它们并归 `post_hoc`；未比较项目 vs 对话。
- `agent-engineering/facts/记忆评估两途径.md`（先验）：直接评估 vs 任务间接评估 → 支持就绪度做直接计数、不拿 check 全绿当效果；不决定字段。
- `agent-engineering/constraints/rationale-标注成本高.md`（先验）：高质量 rationale 标注成本高 → 旁证：字段可缺、显示“未记录”、不强制写满；是类比，不是对本项目字段成本的实测。
- `agent-workflow/procedures/跨域复用经验.md`（先验）：复用已解决问题的做法模式 → 支持案例/决策可复用方向；不决定 schema。
- `agent-engineering/facts/知识会过期.md`（先验）：事实会过期 → 支持 `pack@digest`/pin/漂移 WARN、保留旧 pin。
- `agent-workflow/procedures/失败归因操作.md`、`失败经验复用.md`（先验）：失败归因；复用失败经验要“找出要改的决定并测试具体备选” → 弱支持 `review`+`alternatives`+`superseded_by`；无字段形状。
- `agent-workflow/procedures/运行时日志与追溯.md`、`实验评估日志.md`（先验）：完整运行日志/评估日志用于复现与追溯 → 支持 activity 作查阅痕迹；不等于“查阅=影响”。
- `agent-workflow/procedures/评估路径与结果.md`、`反思与精炼.md`、`agent-workflow/procedures/多智能体反思精炼.md`（先验）：同时看结果与路径、反思精炼 → 弱支持 outcome 与 review 分开；不定义复盘字段。
- 本项目实测（非库）：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（内部案例、human-reviewed）——审计零失败但人评差 → `check`/就绪度全绿不是效果；`agent-workflow` 索引信任文字过期（P1 §4）是项目实测。
- **库里无关**：`basis`/`bindings`/`overlay`/`activity` 字段与路径、`project_id`/fork、`question_key` 语法、role 五档、`decisive` 双证据、锁与并发方案、`W_BASIS_STALE` 口径、复盘/结果字段形状；无条目直接定义决策结果/复盘 schema，也不讨论用户级 overlay。

## 9. 未决（3 个，给默认，不阻塞）

1. **同 ID 多 root 的分歧**：默认 v1 不跨根检测/合并；binding 的 root 为准，`list` 标 missing，`check` 只查当前根；独立演化等 v2 `project fork`。风险：同 ID 不同内容；面板文案写「同 lineage，不保证同内容」。
2. **`post_hoc`/`alternatives` 与 P6 试点的差异**：默认 7 条全进（3 post_hoc），同时报「非 post_hoc 2/4」；`alternatives` 0/4（本任务要求不编）。P6 §4 写“6 条 framing、2 条 alternatives”——若要采用 P6 口径，改 §3 两表即可（改 role 标签/补 okf-extension ① 的 alternatives），字段、校验、代码不变；默认按本表（更保守：post_hoc 不冒充 framing，alternatives 不硬凑）。
3. **`check` 的 scope 与“可解析”口径**：默认 `project` scope 不报旧案例自身 WARN（由 `scope=case|all`/`/cobweb case check`）；`influences` 就绪度按本机可解析算，换机器缺库只 WARN、已填字段不丢；`W_BASIS_STALE` 按记录版本（§0.1）。P2/P4 对齐后若需统一可调整，但不得把缺库当“字段没填”。
