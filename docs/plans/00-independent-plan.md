# 00 独立初步方案：理论·案例·项目决策网络

状态：初步方案，未实现、未改代码。写域：`dsh-cobweb/plugin/docs/plans/`。日期：2026-12-19。
输入：用户四假设与本轮约束（git/公开仓库链接暂不可用；不设计验收；保留 OKF；项目优先；工具少）、`docs/NETWORK.md`（输入，不是权威）、当前代码、知识库 `~/okf-lib/packs/`。
硬约束：本方案不依赖 git origin、commit、公开 URL；版本用内容摘要，项目身份用 UUID，发现用本地注册表；公开字段保留但可空。

## 0. 结论

- **项目是默认入口和必需上下文；理论和案例是只读参考层；网络是派生视图，不是第四种存储。** 三类入口常驻，新人一眼分清；先有 project，再找案例和理论。
- 理论继续用 OKF 包；案例是「文件夹 + 一份 `case.md` 解读 + 锚定快照」的只读 OKF 包；项目是 `cobweb/` + `basis.json`；个人推断/笔记/活动放用户级 overlay/activity，不进项目/库。
- **蓝图退出知识主路径。** 决策记录变成可索引字段（问题键、选项、影响角色、备选、结果），但只记当时真实知道的；没记录就显示「未记录」，不自动推断。
- **模型工具 10 → 4**：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`；库的 ingest/lint/verify、案例 freeze 都是命令；`cobweb_link` 第一版不做。
- 先用小规模固定任务验证有没有用，再决定「影响/备选/图谱」做不做；不设计验收、报告、签字、闸门。

## 1. 独立判断

### 1.1 当前插件与前几代的核心问题（代码事实）

1. **两张网没连起来**：项目 `cobweb/`（25 条概念、4 条决策）和库 `packs/`（3166 条概念、12 个案例、3 个蓝图）都能被 `cobweb_find` 搜到，但只按 `project`/`library` 分两堆返回。`refs` 只接受库内 `<pack>/<rel>.md` 或 URL（`refExists`，`src/cobweb/web.js`）；案例文件夹、别的项目、锚点进不了 `refs`；`collectDocs` 只扫 `<lib>/packs/`，库外案例搜不到。所谓「案例与项目的关系」目前不存在。
2. **决策不可检索**：项目决策是散文（`**选项**：… **决定选**…`）；只有 Case 的 `decisions` 是结构化，且只有 `question/choice/why`。没有选项、备选、反事实、结果、影响角色。4 条项目决策的 `refs` 只证明「引用过理论」，不证明「理论影响了决定」。面板答不了「多大程度、何时、还有哪些更好」。
3. **面板仍是库面板**：`client.js` 三个视图（概览/检索/源）+ 会话视图 iframe 嵌 `/okf/dash`；没有项目/案例/理论/关系页；硬编码中文；只有库的类型色，没有项目/案例/理论角色色。上一轮 UI 重制案例（`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`，人确认）已说明：审计全绿但 6 卡 + 5 折叠分区、0 当前态，用户仍判「差强人意」。
4. **身份/版本缺位**：代码里搜不到 `project_id`/`basis`/`digest`/`registry`/`overlay`/`anchors`。`dsh-cobweb/plugin` 不是 git 仓库，`dsh-cobweb-github` 只是发布副本；无 git 必须本地优先。
5. **写入与查阅**：`writeConcept` 读回磁盘、合并、原子写、重建索引/日志（`src/cobweb/web.js`），但**没加锁**（`src/lock.js`/`withBundleLock` 只用于库包）；两会话同写一条概念/日志会互相覆盖。`cobweb_find` 不记查阅（`appendInfluence` 只被库的 ask/open/recall 调用）。`cobweb_write` 的 `refs` 写入严格校验库内存在，换一台没有该库的机器就写不了同样的引用，与「项目可独立携带」冲突。
6. **案例数据就绪度很低**：12 个案例 = agent-workflow 4（3 个 legacy-modernization + Maria）+ ui-design 8。ui-design 8 个**都没有 `decisions`**，可复用做法在正文要点和 `parts[].implements` 里；agent-workflow 的 4 个只有 `question/choice/why`。全部案例都没有 `options/alternatives/influences/counterfactual/outcome/anchors`。按 `tierOf`（`verified.at >= generated.at`），Maria 与 VB6 的 `verified` 早于 `generated`，当前显示**未核实**；其余 agent-workflow 案例按 `tierOf` 为人确认。NETWORK 说「三个 legacy 案例都已人确认」与当前信任层不符，方案不能照抄。
7. **工具面重叠**：10 个 = 7 `scribe_*` + 3 `cobweb_*`。`scribe_ask` 与 `cobweb_find(library)` 同源；`scribe_list/show` 与 find/show 重叠；`scribe_case/build/fill` 是蓝图链；`scribe_lint` 与 `/cobweb lint` 重叠。两套工具在抢同一件事。

### 1.2 对四假设的判断

| 假设 | 判断 |
|---|---|
| 理论优先 | **保留为参考层，不做默认入口**。OKF 能提供约束/反例/选项；但库里 956 条是论文档案、多数 `prior: likely`，不是本项目实测（如 `agent-engineering/facts/RAG-省成本.md`）。强制召回挤上下文；蓝图把条件和问题抽掉，正是用户说的「骨架抽象不理想」。理论以 `influences` 的 role 进入决策。 |
| 案例优先 | **对「别人怎么做/代价」成立，但不造新格式**。具体失败、代价、数字比理论摘要更可行动；但再总结成 blueprint/OKF 就退回理论优先；整篇案例召回 token 太大；关键词命中多个案例不等于相关。案例保留文件夹 + `case.md` + 锚点，按 `question_key`/决策取切片；理论对齐写成边 + 证据，不改写案例。 |
| 项目优先 | **是默认入口和必需上下文**。`cobweb/` 记「我们现在承诺了什么」；理论/案例只引用不复制（digest/case_id），避免每项目一套大库。fork 不靠「同理论→同决定」，靠随项目带走的 `cobweb/`、`basis`、决策记录。无 git：UUID + 内容摘要 + 本地注册表。 |
| 网状 | **是派生层，不是第四种存储**。节点=文档节点+轻量锚点；边=声明/派生/推断-个人分开；「力线」不是事实。用户要的方法/函数/算法/工具/代码段/提示词/格式/规范都是节点——用**锚点节点**满足：可寻址、可连边、可展开成图节点，但不各自落一份 md。OKF 单独不够（跨源身份、影响角色、问题键、锚点到锚点），加一层薄索引/图派生；不造平行格式。个人动态网络在用户级 overlay/activity。 |

### 1.3 对 NETWORK.md：保留 / 改动 / 裁掉 / 遗漏

**保留**：项目默认入口 + 三色分类；理论=OKF、案例=只读案例包、项目=`cobweb`；用户级 overlay；声明/推断/个人边分离；锚点不独立成文；蓝图退出主路径；`role` 五档与「无证据/反事实不称翻转」；「更好」只在同问题 + 有结果时成立；工具只指路+切片；先验证再面板；不自动实体对齐；不设计验收；查阅≠影响。

**改动**（我会改的关键点）：
1. 模型工具 5→4：**砍 `cobweb_link`**（推断/个人边由面板或命令写；共享推断=写成项目里正常概念，不新增类型/文件）；保留 `cobweb_show`；`find` 支持 `scope: project|case|theory|all`、`family`、`question_key`、`kind`，空 query 仅在带过滤时允许（列清单）。
2. `basis` 只放 `cobweb/basis.json` 单一真相源，**不写进根 `index.md`**（根索引由 `rebuildIndexes` 生成，双写会漂）；由 `cobweb_write` 自动建/更；公开 URL 可空；不强制「至少一个理论包/公开链接」，缺只 warning。
3. 案例包按现有代码调整：冻结快照放 **`assets/src/`**（`lintDir` 会把 `.md` 当概念候选，只有 `assets/` 下无 frontmatter 的 `.md` 免 `W_STRAY`；放 `src/` 会把源码里的 `.md` 报成杂项）；`case.md` 新增 `case_id`/`snapshot`/`anchors`，现有 `family/source/envelope/parts/failures/checks/decisions` 复用；新增 `source.kind: local`，有 `snapshot` 的新式案例允许省略 `parts/failures/checks`；旧案例不改。
4. 决策字段收敛为**一个 Decision 契约**（`question_key/options/choice/why/influences/alternatives/outcome/review/anchors`），一文件一决策；`refs` 只算 `cites`，不算影响；`decisive` 必须同时有 `counterfactual`+`evidence`；不加百分比/排名。
5. ID 全部本地优先：`project_id = p-<uuid>`（始终；git origin 只作可选 `basis.git` 元数据，不进 ID）；理论=`theory:<pack>@<digest>/<rel>`，digest=非 `log.md` 的 `.md` 文件集 sha256；案例=`case:<case_id>`（新 `c-<10hex>`；旧库案例用 `pack/rel` 推导的稳定 ID）；`artifact:` 独立 ID 取消，锚点=节点 `#aN`。
6. 派生索引**不用 SQLite/FTS5/图库**：图按请求从文件派生，检索复用现有词面检索；理论只读被引用的包/概念；缓存仅在内存/小 JSON。
7. 面板：5 页（项目/案例/理论/检索/关系）；项目默认 + 常驻三色条；库管理折进理论页；会话视图换成同组件全宽原生页；**第一版就移除 `/okf/dash` iframe**（路由保留一版给旧链接）；图谱默认项目 ego/分层，不做全局力导向毛球；当前态一个布尔同时驱动样式与 `aria-selected`/`aria-current`。
8. 案例/影响数据：旧案例与 ui-design 8 个**不改文件**；`question_key`/锚点/备选先放 `<lib>/cases/annotations.json`（本地、标 inferred/证据）；只对新建/冻结案例写进 `case.md`。这修正 NETWORK「旧库案例同一类型直接读」的乐观假设。
9. 验证：两个小实验 + 数据就绪度；`check`/审计全绿不算效果证明（有 `ui-design` 案例为证）；失败先砍「影响/备选/更好/图谱」视图，不砍项目网。

**裁掉（过度设计）**：`cobweb_link` 与独立 `artifact` 节点/提升流程；`question_key` 全局本体/枚举（只用字符串，同 key 才并排）；存储的 `same_question` 边（由 key 计算）；把多 agent 角色权限表当协议（改为工具边界 + 锁 + append-only 决策，写进 skill）；`pack@commit`；自动实体对齐/合并；自动摘要案例；「每个决定都填满字段」；SQLite；全局力导向图；面板先做图谱。

**NETWORK 遗漏的**：现有两套工具重叠与 `scribe_*` 迁移；`refs` 语法连不了案例/项目、`cobweb_write` 严格 refs 的可携带性问题；cobweb 写无锁；find 不记查阅；DSH `execute` 返回 Promise（可 `await withBundleLock`）——锁可复用。旧案例信任时间戳、ui-design 8 案例无 `decisions`——就绪度要如实展示。面板的当前态/一层视图/四状态/键盘/令牌/「比较要在同一页」（`ui-design/blueprints/panel-remake.md` 的不变量可作输入、不当验收）；库管理入口保留；中英 locale。无 git 下「fork 共享 ID」语义（默认同 lineage 同 ID；要分叉用 `project fork` 生成新 ID + `derived_from`，第二版）。`question_key` 新键的相似键提醒。没有 outcome 时只说「另一个做法/在什么条件下更合适」。

## 2. 可实施结构：对象、存储、读写边界

### 2.1 对象与存储

| 对象 | 位置 | 写权限 | 身份/版本 |
|---|---|---|---|
| 理论 | `<lib>/packs/<pack>/` OKF v0.3 | 只读（`/cobweb ingest`/`verify`/`lib` 改） | `theory:<pack>@<digest>/<rel>`；digest=排除 `log.md`/隐藏文件的 `.md` 文件集 sha256；`Case`/`Blueprint` 不算理论节点 |
| 案例 | 新：`<lib>/cases/<case_id>/`；旧：`<lib>/packs/<pack>/cases/*.md` | 冻结后只读 | `case:<case_id>`；旧案例 `c-`+sha1(`library:<pack>/<rel>`)[:10]；`snapshot.fingerprint` |
| 项目 | `<root>/cobweb/` + `cobweb/basis.json` + 代码 | 可写（`cobweb_write`） | `project_id = p-<uuid>`；`project:<pid>/<cobweb-rel>`；`basis.json` 非概念保留文件 |
| 用户 overlay | `$XDG_STATE_HOME/dsh-cobweb/overlay/`（默认 `~/.local/state/dsh-cobweb/`） | 面板/命令 | `overlay/<project_id>.json`、`overlay/case-<id>.json`、`overlay/theory-<pack>.json`；不随项目/库走 |
| 活动/注册表 | 用户级：`activity.jsonl`、`projects.json`、`cases.json` | 工具/面板追加 | 只记 ID→路径/最近使用；不把绝对路径写进 ID；注册表只是缓存 |

**先做/不做**：先做文件 + 派生；不做新数据库/全文索引服务/图库；不自动索引整个仓库（只索引被 `case.md`/`cobweb` 引用或提升的锚点；其余按需读文件）。

### 2.2 节点、锚点、边（最小 schema）

**节点 ID**：`theory:<pack>@<digest>/<rel>`；`case:<case_id>`（`#dN`=decisions[N].id，`#aN`=anchors[N].id）；`project:<project_id>/<cobweb-rel>`（Decision 概念即决策节点；`#aN`=锚点）。锚点是「轻节点」：frontmatter 声明、可被边指向，只有被边引用或展开时才出现在图里；**不各自落 md**，不再有 `artifact:` 提升 ID。值得单独叙述的方法/提示词/规范就写一条 `Element`/`Procedure`/`Constraint` 概念并锚定它。

**锚点**（项目概念与 `case.md` 的可选字段）：
```yaml
anchors:
  - { id: a1, at: "src/cobweb/tools.js#cobweb_find", kind: method, note: "统一检索入口" }
  - { id: a2, at: "src/cobweb/web.js#L600-L665", kind: snippet, note: "写入合并与自证规则" }
```
- `kind`: `method | function | algorithm | tool | snippet | prompt | format | spec | other`（覆盖用户列的「方法/函数/算法/工具/代码段/提示词/格式/规范」）。
- `at` 校验：文件存在、不越界；`#Lx-Ly` 校验行界；`#heading` 查 md 标题；`#symbol` 第一版不接 tree-sitter——打开时在文件里做字面/词边界定位，找不到给 `W_ANCHOR_SYMBOL_NOT_FOUND`，不阻断；URL 只存不抓。

**边**（少而各有出处）：

| 类 | 存哪 | 形式 |
|---|---|---|
| 声明·影响 | Decision frontmatter `influences`（项目/案例） | `from=决策, to=theory/case/project`，`kind=informed_by`，带 `role/effect/evidence/counterfactual?/version?`；**唯一的影响证据** |
| 声明·实现 | 项目锚点 `implements: "case:<id>#aN"` | `project anchor → case anchor/theory`；「项目方法参考/实现了哪个案例方法」 |
| 声明·引用 | `refs`、`sources`、`## 相关` | `cites`/`related`（仅导航，不是影响） |
| 声明·来源/替代 | `basis.cases`、`derived_from`、`superseded_by` | `derived_from`、`supersedes` |
| 派生 | 计算 | `same_question`（同 `question_key`）；只在同 key 时并排，不落盘 |
| 推断/个人 | 用户 overlay | `aligns_with`/`related`/`note`；只影响导航，不进证据；默认不显示 |

**决策字段**（项目 `type: Decision` frontmatter；一文件一决策；叙事正文保留）：
```yaml
question_key: migration.strategy      # 小写点分字符串；不建全局枚举；同 key 才并排
options: [原地逐组件, 大爆炸重写]
choice: 原地逐组件
why: main 始终可发布，每个 PR 可单独回退
influences:
  - node: case:c-3f2a1b9c0d
    role: option                       # decisive | constraint | option | framing | post_hoc
    effect: 采用 thin shim + 按行为波次切 PR
    evidence: "case 原文：main 全程可发布…（#d1）"
    # counterfactual: 没有它会选大爆炸重写   # role=decisive 时必填
    version: "snapshot:sha256:…"       # 能解析时自动钉；不能解析的 node 必须有 version+title
alternatives:
  - { option: 大爆炸重写, rejected_because: "…", when_better: "…", evidence: "…" }
outcome: { observed: "…", numbers: "…", at: "…" }     # 可选；没有就显示「未回看」
review: { verdict: "成立|不成立|未知", when_other_better: "…", at: "…" }
anchors: [ … ]
```
- `role=decisive` 必须同时有 `counterfactual`+`evidence`，否则 `cobweb_check` 报结构 FAIL；其余 role 不强制。`post_hoc` 用于事后引用，不声称因果。没有 outcome 时，工具/面板不输出「更优/更好」。
- 旧 4 条决策先补 `question_key`、锚点与能按正文诚实归类的 `influences`（现有 `refs` 多数只能算 `framing`/`post_hoc`，不硬写 `decisive`）；正文不重写。
- 案例 `decisions[]` 用同一形状（`id`、`question_key`、`options`、`choice`、`why`、`alternatives`、`influences`、`outcome`、`review`）。`question_key` 示例：`migration.strategy`、`migration.unit`、`migration.generation`、`migration.baseline`、`panel.nav_model`、`panel.tokens`、`panel.review_coverage`。**同 key 才并排；不同问题只展示「相邻问题」。**

**案例文件夹（新式；`case.md` 是唯一解读入口）**：
```text
<lib>/cases/<case_id>/
├── index.md            # OKF 根索引（冻结时生成）
├── case.md             # type: Case + case_id + snapshot + family + decisions + anchors + failures/checks…
├── assets/src/…        # 冻结的锚定文件（复制；优先放 assets/，避免 lint/bundle 误判）
└── links.md            # 可选：只存链接/哈希、不复制文件（snapshot.verifiability: linked）
```
- `snapshot`: `{ kind: project|folder|link, source, frozen_at, verifiability: copied|linked, fingerprint }`；`fingerprint`=锚定文件集 sha256；冻结后漂移报 `W_FROZEN_DRIFT`，不自动修。只链接不复制 → `linked`，面板/工具明确提示「不可验证快照」。复制时把本机绝对路径改写成 `assets/src/...`（或保留原出处并标 `linked`）。
- 旧库案例（`packs/*/cases/*.md`）**保持原样**：用推导 ID 读；`question_key`/锚点/备选先放 `<lib>/cases/annotations.json`（`{case_ref, decisions:[{index, question_key, alternatives?, evidence}], anchors?}`，标 `inferred`+证据，不写成作者明示）。新冻结案例才写 `case.md`；`status` 默认 `draft`，要 `stable` 走 `/cobweb verify` 人确认。
- 冻结/注册：`/cobweb case freeze <project|dir> [--id]`（手动、不自动摘要；复制锚定文件；拒绝覆盖已有 ID）；`/cobweb case add <dir>` 注册库外案例；`/cobweb case check [id]`；`/cobweb case list`。`/blueprint build|fill` 下线；`/blueprint lint` 留一版只读检查旧案例/蓝图；3 个蓝图只读保留、不进图。

**`basis.json`**（项目唯一身份/依据文件；`cobweb_write` 自动建/更；缺失只 warning）：
```json
{ "schema": "dsh-cobweb/basis@1", "project_id": "p-<uuid>", "name": "dsh-cobweb", "created_at": "…", "updated_at": "…", "git": null,
  "basis": { "theory": [ { "pack": "agent-workflow", "digest": "sha256:…", "url": null } ], "cases": [ { "case_id": "c-…", "fingerprint": "sha256:…" } ] },
  "public": { "project": null, "library": null } }
```
- `project_id` 生成一次、随目录走；不按路径/远端推导；无 git 时 `git: null`；将来有 git 只增元数据，不改 ID。复制项目=同 lineage 同 ID；要独立分叉用第二版 `/cobweb project fork`（新 ID + `derived_from`）。
- `basis.theory`/`basis.cases` 由本次 `influences`/`refs` 引用的对象自动并入（只增）；面板把「当前决策引用」与 `basis` 对账，摘要变了显示「依据版本已变」（旧决定保留当时 digest）。
- 公开链接可空；本地私有库只有 digest；面板显示「未公开/仅本地」；**公开链接不是必需项**。缺 `basis`/摘要变了只 warning。

**overlay 与活动**：
```json
// overlay/<scope>.json
{ "schema": "dsh-cobweb/overlay@1", "scope": {"kind":"project","id":"p-…"},
  "edges": [ { "from":"case:c-…#a2", "to":"theory:agent-workflow@…/procedures/…md", "kind":"aligns_with", "note":"…", "evidence":["…"], "by":"human:owner", "at":"…" } ],
  "notes": [ { "id":"n-1", "node":"project:p-…/decisions/…md", "text":"…", "at":"…" } ], "pinned": ["…"] }
```
- `by` 写 `human:<userName>` 或 `ai:<model>`；推断/个人边**永不进入决策证据**；默认不显示，开关打开才显示；导出为建议是第二版。
- 活动日志 `activity.jsonl`：`{ts, kind:'find'|'open'|'search', scope, project_id?, case_id?, query?, refs:[…], source:'tool'|'panel'}`；2MB 滚动。**「采纳」只看决策里的 `influences`；直接读文件、未走工具/面板的阅读不在日志里**——面板写明边界。
- 共享推断：由 leader/作者写成项目里一条正常概念（通常 `Decision` 或 `Procedure`，正文写对齐+证据，`influences`/`refs` 指双方）；不新增 `Analysis` 类型、不加 `cobweb/analyses` 平行格式。

### 2.3 读写边界与多 agent

| 谁 | 能写 | 不能写 |
|---|---|---|
| 实现 agent（`cobweb_write`） | 项目概念、决策、锚点、`influences`/`implements`；自动更新 `basis` | 案例、理论、overlay、别人的决策 |
| leader/作者 | 同上 + 汇总；把共享推断写成项目概念 | 替实现 agent 编造决定 |
| reviewer/人（面板/命令） | 用户 overlay（推断/笔记/置顶） | 直接改案例/理论；写项目声明边（走 agent/`cobweb_write`） |
| 库维护（`/cobweb ingest`/`verify`/`lib`） | 理论包、人确认 | 把个人推断写成理论确认 |

- 不设正式「角色权限系统」；边界由工具与只读挂载保证，写进 skill。并发：`cobweb_write` 用 `withBundleLock(cobwebDir)`（`src/lock.js`；DSH tool `execute` 返回 Promise，可 `await`）+ 读回合并 + 原子写 + 锁内重建索引/日志；决策 append-only（新文件）；同概念更新可带 `if_match`（内容摘要或 `generated.at`）乐观检查，冲突返回清单不静默覆盖。案例冻结独占创建；overlay 面板侧串行/合并（`x-scribe:1` 头）。

## 3. 工具面

**目标：4 个模型工具 + 命令。** 一个动词一个工具，不再两套抢同一件事。

| 现 10 个 | 去向 | 说明 |
|---|---|---|
| `cobweb_find` | 保留+扩展 | `scope: project/case/theory/all`（默认 `all`）；旧 `library`→`case+theory`、`both`→`all` 一版；`family`/`question_key`/`kind`/`root`/`include_inferred`；空 query 仅在带过滤时列清单 |
| `cobweb_write` | 保留+扩展 | 新字段 `anchors`、`question_key`、`options`、`choice`、`why`、`influences`、`alternatives`、`outcome`、`review`、`at`、`if_match`；自动建/更 `basis.json`；锁+冲突；只写项目 |
| `cobweb_check` | 保留+扩展 | 结构+锚点+`influences` 结构+`basis`/摘要失效+数据就绪度；`ok` 只表示无结构 FAIL |
| `cobweb_show` | **新增** | 按节点/锚点打开切片 + 出处/信任/版本 + 相关声明边（可选推断）；案例不返整篇 |
| `cobweb_link` | **不做**（第一版） | overlay 由面板/命令写；共享推断=写项目概念；实验证明高频需要再加 |
| `scribe_ask` | 别名一版→退役 | 指向 `cobweb_find`（`scope: case+theory`）；保留 `/cobweb ask` 命令与面板 |
| `scribe_show` | 别名一版→退役 | 指向 `cobweb_show`；`/cobweb lib show`/面板正文保留 |
| `scribe_list` | 退役 | 库/包/案例列表：面板、`/cobweb lib list`、`/cobweb case list`、`cobweb_find({family/question_key})` |
| `scribe_lint` | 退役 | `/cobweb lint`（库）；`/cobweb case check`；`cobweb_check`（项目） |
| `scribe_case` | 退役 | `/cobweb case check/freeze/add`；模型不再生成案例骨架 |
| `scribe_build`/`scribe_fill` | 退役 | `/blueprint build/fill` 同步下线；蓝图只读保留、不进图 |
| `scribe_verify`（已退役） | 不恢复 | `/cobweb verify <路径>` 保留为人确认命令 |

**具体契约**：
- `cobweb_find({query?, scope='all', top=10, family?, question_key?, kind?, root?, include_inferred?})` → `{ query, root, project_id?, scope, hits: { project:[], case:[], theory:[] }, totals, notes? }`。卡片：`{source, ref, title, type, description, read?, anchors? (≤3), matched: title|body|anchor|question_key, score, trust?, version?}`；案例命中到 `case:<id>#dN` 或 `#aN`，不返整篇；同问题结果按 `question_key` 聚合；`top` 每源上限 30；过宽时提示加 `family/question_key/scope`。记录 activity。
- `cobweb_show({ref, section?, max_chars?=2000})`：`ref` 为节点/锚点（也接受 find 的 `read` 路径兜底）；项目返概念正文/锚点片段；案例默认返概览（快照/信任/问题键/决策清单），`#dN` 只返该决策，`#aN` 返锚点片段；理论返正文（或行/标题切片）；带 `read`、`trust`、`version`、`edges`（声明边 ≤12；`include_inferred` 才含 overlay）；记录 open。
- `cobweb_write`：`path` 只能是项目 `cobweb/` 内 `.md`；七类；更新省略字段保留；`Decision` 校验 `question_key`、`influences` 语法/角色/`decisive` 规则；`refs`/`influences` 解析：**已安装包的引用必须存在**（防错字/编造），**未安装的包/未注册案例允许写但 warning**，要求 `version`（digest/snapshot）或 `title`；锚点校验；失败不落盘；返回 `{ok, path, created, status, generated, warnings, basis_updated, ...check}`。不写 `verified`；无 `human:` verified 的 `stable` 更新后回 `draft`。
- `cobweb_check({root?, scope='project'|'case'|'all'})`：结构问题 + 锚点定位/越界 + `decisive` 缺反事实/证据 + `basis` 缺失/摘要变化/引用未注册 + 案例快照漂移 + `data_readiness`（多少决策有 options/why/anchors/influences/alternatives/counterfactual/outcome；多少案例有 decisions/anchors/alternatives/influences）；只报问题，不判断内容，不产出签字/报告。
- 命令：`/cobweb project init [--id]|status|list|use <path|id>`；`/cobweb case freeze|add|list|check`；`/cobweb link`/`/cobweb note` 可选（面板优先）；`/cobweb ask|ingest|lint|verify|viz|map|lib` 保留。`find`/`show` 记 activity；`write` 记项目 log；不写 overlay。
- 权限：`cobweb_*` 继续不进 `policy.js` 的 `WRITE_TOOLS`（当前如此；写有校验+锁+日志，不弹窗）；`scribe_*` 退役同步清理。面板 overlay 写入要求 `x-scribe: 1`。
- skill：只留 `cobweb`；补：决策在决定当时写（`influences`/角色/备选；事后 `post_hoc`；没记录留「未记录」）；先项目再案例/理论；`show` 取切片；`basis`/案例只读；查阅≠影响；共享推断写成项目概念；不设计验收。
- 测试迁移（已知会变）：`test/cobweb-tools.test.js`（10→4、find 形状/scope、show、write 字段/锁/警告）、`test/cobweb-web.test.js`（basis/锚点/`influences`/check）、`test/glue.test.js`（注册工具集合）、`test/cobweb-tools.test.js`（退役/别名）、`test/client-wiring.test.js`（iframe/注入/locale/5 视图）、`test/glue-web.test.js`（dash 保留/退役）；新增网络夹具（临时项目+案例+库）覆盖旧别名→退役。

## 4. 面板

**信息架构（同时满足「新人一眼分清」与「先有项目」）**：
- 顶部常驻**三类条**（固定色/图标/一句解释，既是图例也是入口）：**项目（橙，我们现在是什么/可写）· 案例（绿，别人怎么做/只读）· 理论（蓝，为什么/只读）**；当前页用同一布尔同时驱动样式与 `aria-selected`/`aria-current`（`ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`，人确认）。
- 打开面板：**有当前项目→直接进项目页**；没有→项目选择/建网卡（已注册项目列表 + `/cobweb project init` 提示 + 一句「项目是当前上下文，案例/理论是参考」），下方仍显示三类条与只读案例/理论入口；不先给百科首页。当前项目由 `/cobweb project use` 或 agent 写入时登记；HTTP 无 cwd，不靠猜；面板可切换已注册项目。
- 五页：**项目 / 案例 / 理论 / 检索 / 关系**（侧栏 280–600px 一层切换；会话视图「知识网络」用同组件全宽版）。库管理（源/启用停用/人确认/入库）收进理论页「库管理」，不另占一层；旧 `概览/检索/源` 的库动作仍可达。一个视图只回答一个任务；首屏先看到主任务，不靠滚动（`ui-design/blueprints/panel-remake.md` 的 nav/hierarchy 不变量作输入，不当验收）。

**各页内容**：
- **项目页**：头（名称、`project_id` 短码、根路径、`basis` 理论包@摘要/案例/公开链接或「未公开」、结构问题/warning 数、最后更新、项目切换、「让 agent 评估并更新」→ 预填输入框发起会话，不自动调模型）。**方法与产物**：按 `kind` 分组锚点（路径:行 + 说明 + 所属概念 + `implements` 的案例锚点；点开片段）；无锚点标「未记录」。**决策**：问题键、选项、选择、为什么、影响（理论/案例 + role + effect；`decisive` 显反事实）、备选（另一个做法/放弃原因/何时更合适/证据）、结果与复盘（没有→「未回看」）、被谁替代。**依据**：理论/案例 + 采纳（`influences`）与查阅（activity）分栏；「查阅未采纳」「依据未注册/未公开」「摘要已变」单独标。**数据就绪度**：计数 + 缺字段链接（如「5 条决策：4 有 options，2 有 influences，0 有反事实/结果」）。**健康与活动**：结构问题、失效锚点、未注册依据、最近查阅/写入；不叫「验收/通过」。
- **案例页**：头（标题、一句描述、family、来源/日期、`snapshot` 类型（copied/linked）+ 指纹短码、信任层（人确认/未核实/draft）、只读）。**问题与决定**（按 `question_key` 分组；选项/选择/为什么/备选/作者明示影响；无则「未记录」）；**同问题其他做法**（同 key 的案例/项目决策并排；没有就写「没有同问题先例，只有相邻问题」）；**失败、代价、带数字的检查、规模**；**方法与产物**（锚点按 kind 看/跳源码快照）；**理论对齐**（作者明示 vs 事后推断/overlay 分栏，role + 证据）；**被哪些项目引用**（本机注册项目查 `influences`/`basis`；没有写「本机未发现」）。
- **理论页**：正文、出处、状态/信任/`prior`、`pack@digest`；**在哪些项目/案例/决策里被引用**：按 role 分组（约束/反例/选项/框架/事后），带日期/版本/证据；采纳 vs 查阅分开；`## 相关`；可跳关系页。「何时影响」= 决策 `at` + 依据 `version`；没有记录就写「未记录」。
- **检索页**：统一搜索；范围 chips（全部/项目/案例/理论）+ 过滤（family、question_key、锚点 kind、role）；结果卡片带来源色、锚点、匹配原因；案例按问题键聚合、不整篇；可输入 `case:c-…`/`theory:…` 引用定位。
- **关系页**：默认**项目 ego/分层**（项目→决策→理论/案例；锚点按需展开），不做全局力导向毛球；节点按来源着色，锚点继承来源色+形状区分；默认只显示证据边（`informed_by`/`implements`/`derived_from`/`supersedes`），`cites`/`related`/`same_question`/`inferred` 开关；边点开看证据/作者/时间/版本；两点路径（BFS，如 `theory → decision → project anchor`）；每个节点回源文件；可按来源/角色/问题键过滤；节点 ≤80 时可切力导向（可选）。「力线连边」只表示关系，不是装饰或事实。

**能答 / 不能答（面板必须明说）**：
- 能答：谁引用了谁、以什么 role、什么证据、何时（`at`/版本）、哪个问题（`question_key`）、有哪些备选/放弃原因/条件、有无结果与复盘、被查阅几次、失效/未注册、数据缺什么。
- 不能答（显示「未记录/不可判定」）：影响百分比或「多大程度」的数值；没有 outcome 的「更优」；全局最佳方案；未记录的反事实；直接读文件（未走工具/面板）的阅读；「理论真的翻转了决定」（只有 `decisive`+反事实+证据的声明才算）；跨项目作者真实意图；未注册项目/案例的引用；事后推断当事实。
- 「更好」只在同 `question_key` 且有结果时出现；没有结果只说「另一个做法/在什么条件下更合适」；同族不同问题只展示条件，不排名。

**实现与迁移**：
- DSH 原生 React（`client.js` 的 `window.__ModuleLoader__.load` + `require('react')`）；不引入 iframe 仪表盘；不新增构建工具（保持单入口 `client.js` + 服务端 `/okf/net` 数据整形）；注入 `locale`，`ctx.locale.register('scribe', {zh, en})`，新文案双语（现有硬编码中文按页迁移）；主题只用 `--sb-*`/`--dsw-alias-*` 令牌，**新增** project/case/theory 角色色与 soft 底（明暗两套），组件不写字面色值（`ui-design/cases/案例-GOVUK-功能色令牌迁移.md`）。
- 新接口 `GET /okf/net/{state,project,case,theory,search,graph,anchor}`（`?session=` 解析当前项目；`?library=` 切库；只读）、`POST /okf/net/overlay`（`x-scribe:1`，只写用户 overlay）；现有 `/okf/lib` 继续服务库管理与旧面板动作；旧 `/okf/dash` 保留路由一版（旧链接可开），**会话视图 iframe 第一版就删**；`/cobweb viz` 继续做离线分享，不替代关系页；`viewer/dash.*`/`src/dash.js` 待面板稳定后退役。
- 四状态（有数据/空/无结果/错误）可读；状态用文字不只靠颜色；窄侧栏计数可隐藏；键盘可走完五页与筛选；`aria-selected` 每页恰一；「让 agent 更新」只预填输入；面板只读项目/案例/理论，写 overlay 是唯一例外。
- 面板不靠审计全绿证明：2–3 个独立评审者（单人只发现 20–51% 问题，`ui-design/cases/案例-启发式评估覆盖不足.md`）按同一任务走查（找项目方法、找一个决策的依据与 role、找同问题备选、找理论在哪些决定里被当约束、分清三类）；量「审计全绿但人评差」的边界；量不到的地方写进结论。

## 5. 拆分建议（6 个部分，可并行细化）

> 依赖：P1 → P2/P3/P5；P2/P3 → P4/P6；P5 可与 P2–P4 并行；P6 先做任务集/基线，工具就绪后跑网络组。若要 5 份，把 P1 并入 P4（schema 由工具作者兼），但 P1 的 fixtures 要先定。

- **P1 — schema 与身份（契约，先做）**：范围：节点/锚点/边/ID 规则；`case.md`/`basis.json`/Decision/overlay/activity 的最终 schema 与 fixtures；校验与错误/警告码；旧数据兼容（旧案例不改、旧 4 决策增量）；数据就绪度口径。不做：业务代码、测试改造、面板。读：`src/cobweb/{web,tools}.js`、`src/blueprint/schema.js`、`src/yaml.js`、`src/lint.js`、`cobweb/interfaces/cobweb-format.md`、`docs/NETWORK.md`；库：`agent-workflow/constraints/可审计决策记录要求.md`、`procedures/反事实评估未选行动.md`、`constraints/写有效条件.md`、`Write-validity.md`、`agent-engineering/constraints/rationale-标注成本高.md`、`facts/知识会过期.md`。交付：`docs/plans/01-schema-and-identity.md` + `docs/plans/fixtures/{case.md,basis.json,decision.md,overlay.json}`。依赖：无。
- **P2 — 案例与理论侧**：范围：案例文件夹规范与加载器（复用 `loadBundle`/`parseYaml`/`search`）；`<lib>/cases/` 扫描 + 外部注册；`freeze/add/check/list`；旧案例 sidecar 标注（question_key/锚点/备选，证据取自原文）；`question_key` 首批映射；理论 digest 与缓存、理论节点排除 `Case/Blueprint`；蓝图退出主路径。不做：不改已确认案例文件；不自动摘要/抽选项；不批量导入；不写项目/工具。读：`src/blueprint/{schema,table}.js`、`src/bundle.js`、`src/lint.js`、`src/cobweb/search.js`、`tools/blueprint/*.mjs`、`src/tools/read-tools.js`；案例 `agent-workflow/cases/*`、`ui-design/cases/*`、`agent-workflow/blueprints/legacy-modernization.md`、`ui-design/blueprints/panel-remake.md`；库：`Hook按案例而非路径推理.md`、`失败模式知识.md`、`跨域复用经验.md`、`推理阶段经验检索.md`、`agent-engineering/facts/分块提升检索精度.md`、`procedures/检索做分层定位.md`。交付：`docs/plans/02-cases-and-theory.md`（含 case 示例、loader/命令接口、旧案例标注表与证据、映射、迁移/回滚）+ 实现清单。依赖：P1。
- **P3 — 项目与影响记录**：范围：`basis.json` 生成/自动更新/对账；project ID/UUID、`project init|status|list|use`、注册表/绑定；Decision 字段与 `influences/alternatives/outcome/review`；项目锚点；overlay/activity 路径与读写；旧 `cobweb/` 25 概念+4 决策增量迁移；数据就绪度口径。不做：不写案例/理论；不做面板 UI；不自动推断影响/结果；不把 `refs` 自动变 `influences`。读：`src/cobweb/web.js`、`src/influence.js`、`src/lock.js`、`src/search.js`、`cobweb/` 25 概念与 4 决策、`cobweb/constraints/*`、`skills/cobweb.md`；库：`可审计决策记录要求.md`、`反事实评估未选行动.md`、`记忆长期协作.md`、`持久经验记忆.md`、`上下文丢失导致决策矛盾.md`、`写有效条件.md`、`记忆评估两途径.md`、`rationale-标注成本高.md`、`跨域复用经验.md`。交付：`docs/plans/03-project-and-influence.md`（含 basis/overlay/activity/迁移表、旧决策→新字段对照、就绪度预期与实测）+ 实现清单。依赖：P1。
- **P4 — 工具、并发与迁移**：范围：4 工具最终签名/返回/错误码；别名与退役表；锁/冲突/原子写；activity 记录；`refs`/`influences` 解析策略；`policy.js` 清理；`/cobweb` 命令与 `/blueprint` 下线；skill 重写；测试清单与夹具。不做：不改案例/理论内容；不做面板；不新增 `cobweb_link`；别名不保留两套实现。读：`src/cobweb/{tools,search,root,web}.js`、`src/tools/*`、`src/lock.js`、`src/influence.js`、`index.js`（工具/命令/skill/`libApi`）、`test/cobweb-*.test.js`、`test/cobweb-tools.test.js`、`test/glue.test.js`、`test/client-wiring.test.js`、`skills/cobweb.md`；库：`手工提示记忆机制不可靠.md`、`写有效条件.md`、`Write-validity.md`、`记忆放置与收益.md`、`agent-engineering/facts/RAG-省成本.md`。交付：`docs/plans/04-tools-and-concurrency.md`（参数/返回 JSON 样例、迁移表、锁时序、测试矩阵）+ 实现清单。依赖：P1、P2/P3 接口。
- **P5 — 面板与渲染**：范围：五页 IA、三色条、项目选择/绑定、各页信息与四状态、能答/不能答文案、`/okf/net/*` 契约、`/okf/dash` iframe 移除与路由保留、库管理折入、`client.js` 组件与 locale/tokens、关系页布局与路径、2–3 人走查任务。不做：不设计验收/签字/报告；不自动调模型；不做全局力导向毛球；不先做关系页；不改库管理后端逻辑。读：`client.js`、`viewer/{tokens.css,dash.js,viz.js}`、`src/{dash,viz}.js`、`index.js` 路由、`locale/*.json`、`audit/*`、`test/client-wiring.test.js`、`test/glue-web.test.js`；DSH `dsh-client-locale` README 与 slots 用法；库：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`、`案例-Carbon-SideNav-当前页与折叠.md`、`案例-GOVUK-功能色令牌迁移.md`、`案例-启发式评估覆盖不足.md`、`案例-144个仪表盘归纳出42个设计模式.md`、`ui-design/blueprints/panel-remake.md`、`ui-design/facts/启发式评估用少量专家覆盖多数问题.md`、`agent-workflow/facts/纯文本解释的可视化上下文缺失.md`、`decisions/设计空间可视化引导.md`。交付：`docs/plans/05-panel.md`（页面线框/信息分层/状态、接口 JSON、组件拆分、迁移步骤、走查任务）+ 实现清单。依赖：P1；可与 P2–P4 并行，实现在 P4 后。
- **P6 — 验证与落地**：范围：固定任务集（8–12 条：理论陷阱/案例备选/定位成本/再进入）；基线组与网络组；指标与预注册预期/止损线；数据就绪度实测；面板走查；落地顺序与砍项。不做：不设计验收/闸门/评分卡/签字；不把「check 通过/能走通/审计全绿」当效果；不测不存在的数据；不自动生成结论。读：`evals/retrieval-cases.json`、`src/retrieval-eval.js`、`test/`、`docs/NETWORK.md` §8.4；库：`agent-engineering/facts/记忆评估两途径.md`、`facts/agent-评测即-POMDP.md`、`facts/评测应超性能指标.md`、`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`、`案例-启发式评估覆盖不足.md`、`agent-workflow/facts/记忆决定-agent-能力.md`（先验，旁证）。交付：`docs/plans/06-validation-and-rollout.md` + 任务集/运行记录模板（人读，不是验收报告）。依赖：P2/P3 任务数据；P4 后跑网络组；P5 走查在数据/工具后。
- **并行建议**：P1 先定稿（半天量级）；P2、P3、P5 三人并行（P5 先定 IA/接口不写实现）；P4 在 P1 后启动、P2/P3 接口定稿后收口；P6 先备任务集与基线。P1 的 fixtures 是共同契约，避免各写各的。

## 6. 验证与落地顺序（待测假设，非验收）

**待测假设**（都不是已验证事实；库里的 `RAG 省成本`、`记忆评估两途径` 等是论文先验，只作旁证；`ui-design` 的内部案例是上一轮项目的实测，对新面板仍只是旁证）：
- H1 理论能翻转/约束决策：合适时召回理论，能否让 agent 避开它本来会选的方案（且指出证据/条件）？
- H2 案例能给更好选项：案例能否提供基线没有的备选/代价/条件，命中同问题而不是关键词噪音？
- H3 网络降成本：找依据/再进入的 token、工具调用、时间是否下降，且不增加不可解析引用/与既有决定矛盾？
- H4 面板：新人/评审者能否分清三类、找到方法、看懂「参考了谁/何时/多大程度/还有什么做法」？

**先量数据就绪度**（现有 25 概念 + 4 决策 + 12 案例，不改文件）：按现有文件，项目决策 options 2/4、refs 4/4、influences 0、alternatives 0、counterfactual 0、outcome 0、anchors 0；案例 decisions 4/12（仅 question/choice/why），options/alternatives/influences/anchors/outcome 0/12；ui-design 8 个无 `decisions`。实测后写进 `06`；结论不是「不做」，而是先补一个小试点集（例如 4–6 条决策/案例的 options+influences+alternatives；旧案例用 sidecar、冻结案例写 `case.md`），其余真实显示「未记录」。可观察：就绪度表；check 只报结构；不产生「通过」。

**固定任务与两组对照**（8–12 条，任务与判据事先写死；同一模型/环境；每次重置工作区；记录 token/工具调用/时间/答案/引用）：
- 任务类型：① 理论陷阱（有约束/反例理论的决策：如「是否把每轮项目地图改成全量注入」「是否跳过人确认」「是否给面板加自动摘要」——先核实库里的先验是否真构成约束；若理论从未改变选择，如实记 H1 不成立）；② 案例备选（面板：视图先于卡片/当前态语义/令牌按角色/评审人数；迁移：原子替换 vs 大爆炸/基线先行 vs 先重构）；③ 定位成本（「上次为什么把召回和工具做成 200 token 地图？」「哪条约束禁止 self-verify？」）；④ 再进入（新会话改一处：是否发现并遵守既有决定、不反向修改）。
- 基线组：当前插件（旧 `cobweb_find`、`/cobweb ask`）+ 直接读文件；网络组：P4 的 `find/show` + 案例标注 + `basis` + 项目决策字段。
- 观察：答案里是否出现正确选项/约束；是否引用可解析的 `ref`/锚点；错误/不可解析引用数；是否与既有决定矛盾；token/工具调用/时间；未找到时是否诚实说「未记录」；面板任务由 2–3 个评审者按同一任务走查（单人覆盖不足，`案例-启发式评估覆盖不足`），记录「清楚/找到/没找到/误解」。
- **预注册预期与止损线（只决定做不做哪些视图，不是验收）**：
  - H1：若 8 条里理论召回从未改变选择、或只能得到 `post_hoc/framing` 且无证据 → 砍「理论影响」与反事实要求（保留 `refs/influences` 记录与理论检索），不做「理论翻转」叙事。
  - H2：若案例切片未被检索、或被关键词噪音压过、或选出的「更好」没有 outcome 支撑 → 砍「备选/更好/同问题对照」面板；保留案例只读浏览与按 family 的相邻问题列表。
  - H3：若网络组 token/时间不降反升、或引用错误率更高 → 砍图谱与多层视图，只留项目地图+项目决策+检索；案例/理论链接退回 `refs`。
  - H4：若评审者不能在第一屏分清三类/找不到方法与依据 → 先改 IA/文案/当前态，不加图；若 2–3 人走查仍失败 → 砍关系页，保留列表页。
  - 数据就绪度低 → 不自动补推断；按「未记录」显示，不做「更好」结论。每个实验的可观察结果：任务答案与引用清单、token/工具调用/时间、activity 日志计数、数据就绪度表、评审走查记录；**不产出**验收报告/签字/闸门。

**落地顺序**：
0. P1 fixtures + P2/P3 在现有数据上跑通（只读/增量；旧案例不动）；观察：旧 25 概念/4 决策、旧案例过新 check；就绪度表出来。
1. 先定任务集与基线组（换工具前跑完），记录基线数字。
2. P4 最小 `find/show/write/check` + 案例标注/冻结 1 个案例（如把 `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 连同其引用的审计 JSON 复制成 `<lib>/cases/<id>/`，状态 draft 待人确认）+ dsh-cobweb 自身 `basis` 与 2–4 条结构化决策；跑网络组；按止损线决定视图。
3. P5 面板先做项目/案例/理论/检索（原生 React，替换 iframe），后做关系页；评审走查；按 H4 砍项。
4. 收尾：`/okf/dash` 退役评估、`/blueprint lint` 与旧别名退役、skill/README 更新；不设验收门。
- 失败先砍：关系页/全局图、`cobweb_link`、`outcome/review` 强字段、自动对照/排名；**不砍**：项目 `cobweb/`、只读案例、项目默认入口、OKF 库、基础检索。

## 7. 风险与未决（给默认决定，不阻塞）

1. **案例 schema 兼容**：现有 `validateCase` 要求 `family/source/envelope/parts/failures/checks`；`oss` 要 commit、`internal` 要 attestation；`lintDir` 把 `.md` 当概念候选（`assets/` 下无 frontmatter 的 `.md` 免 `W_STRAY`，带 `type` 的仍会被当概念）；`collectDocs` 只扫 `packs/`。→ **默认**：新式案例以 `snapshot` 存在为判据（`source.kind` 增 `local`；`parts/failures/checks` 可省）；快照放 `assets/src/`，冻结时排除/改名带 `type` 的源码 md；旧案例不改；外部案例用用户级 `cases.json` + `<lib>/cases/` 发现。
2. **无 git/公开链接的身份与共享**：→ **默认** `project_id = p-<uuid>` 随目录走，git 仅可选元数据；理论 digest/案例快照用内容摘要；公开字段可空；复制=同 lineage 同 ID；独立分叉第二版 `project fork`；注册表本地缓存。将来有 git 只做 enrichment，不迁移 ID。
3. **工具迁移冲击**：→ **默认** 4 工具立即生效；`scribe_ask`/`scribe_show` 保留一版别名指向同一实现；`scribe_list/lint/case/build/fill` 直接退役（面板与命令兜底）；同步改 skill、测试、`client.js`；`/blueprint build|fill` 下线、`lint` 一版。
4. **面板当前项目**：HTTP 没有 cwd，`/okf/lib` 只拿到 `session`。→ **默认** 工具写入/`find` 记录 `session → project`，`/cobweb project use` 显式绑定；面板有选中项目并持久化；取不到时显示项目选择器，不猜 cwd；成本高时第一版允许只展示已注册项目列表。
5. **个人推断/共享推断**：没有 `cobweb_link` 时，agent 发现的案例↔理论对齐只能写成项目概念。→ **默认** 推断留 overlay（面板/命令写），不进证据；要共享就写项目概念（`Decision`/`Procedure`/`Constraint`）；实验显示高频需要再加 `cobweb_link`。
6. **并发与数据缺失**：无 git 收敛，锁在 tmp（跨进程租约）；索引/日志可重建。→ **默认** `withBundleLock` + 读回合并 + append-only 决策 + `if_match` 可选；冲突返清单；缺字段显示「未记录」；`decisive` 硬规则；查阅与采纳分栏；不用颜色暗示「更好」；`post_hoc`/推断不参与并排排序。

## 8. 可立即开工（无 git/公开链接）

全部可开工，不依赖 git/公开 URL；顺序：
1. **P1**：定 schema/fixtures/ID/错误码（先用现有 `parseYaml` 验证可解析；旧案例/旧决策不迁移）。
2. **P3**：在 dsh-cobweb 自身生成 `basis.json`（UUID、`git:null`）、给 25 条概念补锚点、给 4 条决策补 `question_key`/能诚实归类的影响；跑只读数据就绪度；先不写 `outcome`（没有就是没有）。
3. **P2**：选 1–2 个案例做只读试点：把 `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 连同其本地审计 JSON 复制成 `<lib>/cases/<id>/`（`case.md` + `assets/src/`，状态 draft，不改原文件）；再给 legacy 案例做 sidecar 的 `question_key`/备选（只从原文有证据的）。验证「案例文件夹 + 注解」不依赖 git/URL。
4. **P4**：4 工具 + 锁 + 别名/退役 + skill + 测试；先让 `find/show` 与旧 `cobweb_find` 在同一夹具上对照。
5. **P6**：换工具前跑基线组；P4 后跑网络组；按止损线决定 P5 范围。**P5**：面板先做原生项目/案例/理论/检索页，删 iframe；关系页与 `/okf/dash` 退役最后。
- **现在就能做的第一件事**：P1 fixtures + P3 的 `basis.json`/旧决策字段；不改代码、不依赖 git/公开链接，且立刻暴露「数据就绪度」与「旧案例信任时间戳」问题。

## 查库记录

- 读过并用于本方案（除注明外均为论文档案/模型先验，非本项目实测）：
  - 决策/反事实/写入/记忆（均论文先验）：`agent-workflow/constraints/可审计决策记录要求.md`（记录 What+Why，不证明记录有效）；`procedures/反事实评估未选行动.md`（未选行动缺结果）；`constraints/写有效条件.md`、`Write-validity.md`（写入前目标未变）；`procedures/记忆长期协作.md`、`持久经验记忆.md`、`facts/上下文丢失导致决策矛盾.md`（跨轮记忆/上下文丢失）；`procedures/失败模式知识.md`、`推理阶段经验检索.md`、`Hook按案例而非路径推理.md`、`跨域复用经验.md`（失败/经验可复用）。只作方向旁证，不决定格式、不证明本设计。
  - 检索/评估/版本（均论文先验）：`agent-engineering/facts/分块提升检索精度.md`、`procedures/检索做分层定位.md`（返回切片而非整篇）；`facts/RAG-省成本.md`（按需检索与 token 预算，不证明本插件省成本）；`procedures/图结构进入索引与检索.md`、`两阶段图索引.md`（图可进检索，仅方向旁证）；`facts/记忆评估两途径.md`（直接+任务评估）；`facts/agent-评测即-POMDP.md`（交互式评测是部分可观测决策过程 → 任务含多步/再进入）；`facts/评测应超性能指标.md`；`constraints/rationale-标注成本高.md`（不强制填满）；`facts/知识会过期.md`（digest/快照）。
  - `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（**本项目内部实测、人确认**）：审计全绿≠可用，6 卡+5 折叠、0 当前态 → 面板先定视图/当前态/任务走查，不用审计全绿当效果；`ui-design/blueprints/panel-remake.md`、`案例-144个仪表盘归纳出42个设计模式.md`（人确认）：视图/当前态/层级/令牌不变量、模式与体裁绑定 → 作输入，**不当验收**。
  - `ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`、`案例-GOVUK-功能色令牌迁移.md`（OSS 案例，人确认）：当前态同一布尔驱动样式与 `aria-current`、折叠 Tab 序；令牌按语义角色、组件不写字面色 → 当前态与令牌约束；`案例-启发式评估覆盖不足.md`、`ui-design/facts/启发式评估用少量专家覆盖多数问题.md`：单人只发现 20–51% 问题 → 2–3 人独立走查。
  - 数据素材：`agent-workflow/cases/*`（4 个；按 `tierOf` 仅 Copilot、考古学家为人确认，Maria/VB6 为未核实）与 `ui-design/cases/*`（8 个，人确认）用于数据就绪度/任务。
- **库内无关**（来自用户讨论与本项目代码/工程判断）：节点/锚点/边语法、ID 规则、`case.md`/`basis.json`/overlay/activity schema、工具迁移表、锁/冲突、面板 IA 与 HTTP 接口、`question_key` 格式、案例冻结/注册表、无 git 策略。以上库条目没有一条是本项目对新设计的实测；`ui-design` 的内部案例是上一轮项目的实测，不是本方案的实测。
