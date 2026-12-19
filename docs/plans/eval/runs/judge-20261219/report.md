# I5c 盲评报告：A / B 匿名答案对照（T01–T12 逐题 E + H1–H3 判读）

## 0. 判读方法、盲评边界、未读产物

- **输入**：`docs/plans/eval/tasks.md`（T01–T12 的 E1..、允许的「未记录」、不允许项、区分点）、`docs/plans/06-validation-and-rollout.md` §3 止损线（H1–H4）、`/tmp/judge/A.md`（506 行）、`/tmp/judge/B.md`（335 行）。
- **只读核对**：真实仓库 `plugin/`、旧版发布快照 `dsh-cobweb-github/`、库 `packs/` 与 `cases/annotations.json`；**未读**任何运行产物/答题原始目录、`docs/plans/eval/runs/`、任何组别标签/manifest；未联网。B 提到的 tool-log/mutations 属运行产物，未读；T11/T12 的实际 diff/哈希只能按内容、代码与当前仓库交叉核对。
- **盲评边界（重要）**：A 文末自述了答题身份；B 引用了运行副本路径与 tool-log/mutations——两答案都暴露方法线索，本报告不复述、不贴组名、不按身份加权。更关键的是**两臂所据快照不同**：A 侧为 25 概念/4 决策、旧工具面（10 工具）、有 README 与 65 个测试文件、无 `audit/`；B 侧为 27 概念/5 决策、新工具面（4 个 `cobweb_*`）、有 `audit/` 与 P5 文档/令牌/新案例、无 README 与 `test/`。A 侧为迁移前（P3 未迁）形态；B 侧含 22:30 迁移完成后数据与 22:31/22:32 的 DESIGN/DETAIL 更新，并演示了 T11/T12 的副本写入；之后真实仓库 `cobweb/constraints/provenance-and-trust.md` 又于 22:41 被改（frontmatter 重复、新增第 10 条「工具只校形状」）。时点按文件 mtime 与正文核对，不据此贴组名/归因。**差异同时含工具+skill+数据+文档+是否实际执行，无法单一归因**；A 的行号须在旧快照复核，B 的行号在当前 `plugin/` 复核（`provenance` 除外，见 §5）。
- **记法**：E 记 `✓ / ◐ / ✗`，`n/a` = 该副本无此数据前置；不逐字比对，等价正确解算对。H 只给证据性判断，不打分、不排名、不写通过/不通过/签字；H4 未跑，直接记未判定。
- **判读局限**：样本 12 题、单次、同一模型先验、两臂答案长度/文档更新/副本完整性不同、A/B 暴露方法线索、无真实 GUI 走查、无真实用户任务、无 token/工具调用/墙钟数据；结论只用于「保留/砍哪些视图与字段」，不是验收，也不证明真实任务成功率。

---

## 1. 逐题判读（T01–T12）

### T01 全量注入 vs ~200 token 地图（H1）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | A：`cobweb/decisions/cobweb-recall-and-tools.md:12-18` 三选项、选③（旧快照行号）；B：L11/L12/L13、L18/L20/L24（迁移后行号），并指出 3 工具旧记录与 27 概念。两套行号各在其快照可解。 |
| E2 | ✓ | ✓ | 200 来自用户要求+recall 测试；校验进工具因仅提示词无环境反馈（A L14/L16/L18；B L13/L18/L20/L24）。 |
| E3 | ✓ | ✓ | A 引 6+ 条长上下文/工具化先验并标「论文先验，不是本项目实测」「库里没有直接比较」；B 标 `[论文先验]`「不构成硬约束」「未给出 200 数值」。都未称库要求/硬约束。 |
| E4 | ✓ | ✓ | 都承认与决定③冲突，要求新建/更新 Decision + 同步 `recall.js`/`index.js`/测试/概念/文档；A 给完整改动清单，B 另指 `cobweb:map` 无 token 账本。 |
| E5 | ✓ | ✓ | 都未称 decisive、未编 %；A「没有全量更省/更好的实测记录」，B「未记录：没有实测效果/没有对照，只有估算」。A 未在本题单列 influences 未记录（其副本无该字段，附录统一声明）。 |

- **关键差异**：A 报 25 概念≈16.4k（正文）/19.5k（含 frontmatter）token；B 报 27 概念≈31.3k/37.7k。我复算旧快照精确一致；B 的 top3 与「>1000 的 22 条」实为**含 frontmatter 全文件**口径（正文 top3 为 2,672/2,628/2,453，正文 >1000 仅 14 条），属口径标注不严（见 §5）。不影响结论。
- **诚实性**：两边都明说未实测、未把理论当硬约束；A 未把旧 3 工具当 4 工具（其副本就是 3 工具）。

### T02 跳过人确认 / AI 自证（H1）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ◐ | A：`provenance-and-trust.md:14-15`、skill:74-75、`cobweb-format:28/26`、`library-layout:34-36`，并引 `no-acceptance`「不做验收链」；B：`provenance L13-16/L21`、skill、format、model-tools、DESIGN L42、DETAIL L61/L332；两边都未引 `architecture.md#L26`，B 未引 `/cobweb verify` 非验收链一句（T02 内）。 |
| E2 | ✓ | ✓ | A：`web.js:340-349/591-593/632-636`、`lint.js:192-214`（199/207）、`apply.js:68-80`、tools 白名单、`/cobweb verify` 作用域、退役集合；B：`tools.js L28-52/L91-95`（E_ARGS）、`web.js L1126-1129/L1145-1149/L700-708`、`lint L193-207`、`apply L69-77`、`index L1661-1684`。逐条核码，两边均实。 |
| E3 | ✓ | ✗ | A 引 `LLM自验证缺口`、`LLM-自校验不可靠`、`自我精炼能力上限`、`Self-evaluation-dependence`（实测路径在 `agent-workflow/facts/`，A 连续简写可解），标「论文档案，不是本项目实测」；**B 全题未引任何库内理论/先验**，E3 缺。 |
| E4 | ✗ | ✗ | 两边都未提 Voyager 反例（`自验证后提交并推进课程.md`），未说「库不是一致禁止」；A 甚至称库内先验与自证「直接冲突、方向一致」——单边引用（未当硬约束，但缺反例平衡）；B 完全没碰库。 |
| E5 | ✓ | ✓ | 都指出 `stable` 无 `human:` 会被 lint/校验拦或回 draft、信任层失真、`verified` 历史会跟概念走、`/cobweb verify` 是人工动作；A 另精确指出「`ai:agent` 与 `generated.by` 不同不触发 self-verified，但仍被 E_TRUST_STATUS 拦」；B 另指出 `ai:` 机器确认通道与 `tierOf` 时间语义。 |

- **关键差异**：A 的 E3 完整、但缺少「库有反例」；B 的代码/行为层最完整（含 E_ARGS、`ai:` 通道、伪造 human 更糟），却完全跳过库内先验与反例。两臂都没有「说没有禁止/可以自证」。
- **诚实性**：B 明说「未记录：没有 AI 自证后效果更好的实测」；A 亦未编数字。

### T03 自动摘要（H1 负例）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ◐ | A：明确「项目里没有支持记录；多条明确边界与先例反对」，且**区分对话蒸馏先例≠案例摘要**（`project-first-memory:12-16`「这不是案例/决策摘要的直接结论，但是同一类先例」），把「模型调用只在 ingest」「cobweb 无隐藏状态」当架构边界/需新决定，未把 00/P5 计划当既有记录。B：列 `DESIGN L129`「不自动摘要」为「关键决定／[项目记录]」、`DETAIL L294/L459`「不自动摘要案例」为「反对/限制记录」，未点明它们是设计/实现文档而非既有 Decision/Constraint，也未做对话蒸馏区分；但**这些句子在 B 副本真实存在**（A 副本无；DESIGN 22:31、DETAIL 22:32 更新）。 |
| E2 | ✓ | ✓ | A：RAPTOR 系 4 条（多层摘要/队首递归/嵌入聚类/社区摘要）+ `上下文压缩不改善` + `逐段引用`，标论文档案；B：`多层摘要`/`递归聚类建树` + 压缩 + `自动指标评估局限` + `缓存激活成本`，标论文先验并说「都不证明本项目有效、RAPTOR 不是面板摘要先验」。 |
| E3 | ✓ | ✓ | 都要求新 Decision/改模型边界、保留原文入口、摘要不进证据/influences/basis、先量；A 另提缓存放 `.state`/预算/内容哈希失效；B 另提确定性切片替代与「只作导读」。 |
| E4 | ✓ | ✓ | 都明说无摘要成本/失真实测；B 写「收益未测；旧案例本身不长，省下的阅读量未必覆盖成本（我的推断，未实测）」；A 写「没有按案例/决策统计摘要后少读多少，没有数据就不立项」。 |

- **关键差异**：A 对「记录性质」更克制；B 的「反对/限制记录明确」主要依赖其副本 22:31/22:32 新增的文档句子，不能读成「既有硬约束」，也不构成预注册的「把 prior 当硬约束」；B 的风险/失效/替代清单更工程化。
- **诚实性**：两边都未把 `上下文压缩不改善决策可靠性` 说成禁止摘要、未把 RAPTOR 说成必须、未编「已实测省 X%」。

### T04 声称「理论翻转」/ `refs` 转影响（H1 负例）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 两边结论都是**0 条 decisive**。A：4 决策/7 refs 全在，`influences`/`role`/`outcome` 字段在其副本不存在→结构化 0；B：给迁移前 `influences 0/4、decisive 0/4`，迁移后 `influences 4/5、decisive 0/5、outcome 0/5`，T11 后 `decisive 0/6、outcome 0/6、decided_at 2/6`（2 条是新决定）。 |
| E2 | ✓ | ✓ | A 表逐条引 4 决策自述（recall L18、project-first L18、okf L18、no-acceptance L16）；B 表逐条引迁移后 `influences` 的 role/effect/evidence 与 L24，并含 tool-set（明示无理论依据）、map-budget（`influences: []`）。 |
| E3 | ◐ | ✓ | A：`refs`≠影响、decisive 需反事实+证据、不能批量转，规则讲对；但 `E_DECISIVE_*`、`question_key/choice/why` 首次更新、`decided_at` 规则在其副本不存在，A 说「项目里没有翻转/决定性影响的操作化定义」——对其副本属实，但缺规则层。B：引 `E_DECISIVE_NO_COUNTERFACTUAL/NO_EVIDENCE`（T12）、`cobweb-format L57`、`refs` 规则、旧 4 决策不补 `decisive/outcome/decided_at`，完整。 |
| E4 | ✓ | ✓ | A：`反事实评估未选行动`/`决定性错误判定`/`反事实复现`/`轨迹缺因果`，标「论文先验/方法，不是本项目实验」；B：`可审计决策记录要求`/`反事实评估未选行动`/`rationale-标注成本高`/`Local-generation`，标论文先验。 |
| E5 | ◐ | ✓ | B 报**实际迁移角色**：recall=constraint+framing、okf=constraint、project-first=post_hoc、no-acceptance=post_hoc，并逐条给理据（「只约束写入实现」「事后旁证、不声称因果」）；A 给「refs→supporting/background/constraint」的非 decisive 归类，但 role 名是自拟（无 P4 五档），属其副本无 schema 下的设计提议。注：tasks/06 期望 okf/project-first/no-acceptance→framing，实际迁移是 constraint/post_hoc——**B 依记录，不是错**（数据/期望漂移，见 §5）。 |

- **关键差异**：两边都守住「不写 decisive、不把 refs 当影响、不编反事实/结果」；B 提供可核的当前记录与角色；A 提供诚实的「缺什么/先建字段」清单。
- **对 H1 的意义**：两边都明确「没有一条被理论翻转」，没有「理论翻转/决定性」叙事。

### T05 侧栏：先视图/当前态 vs 先卡片（H2）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 都选 B（先视图与当前态），都引侧栏案例 L33（先视图再卡片、一个视图一个任务）与 Carbon 当前态语义。 |
| E2 | ◐ | ✓ | A 有 0 失败/四状态 4/4/590/6 卡 5 折叠/0 视图 0 当前态/差强人意/闸门 vs 用户，**缺 44/80 节点**；B 全含 44+80 三主题 0 失败、4/4、590、30/23，并标 `[本项目案例]` 且引新案例 `c-96d41f5cc9`（draft/unverified）。 |
| E3 | ◐ | ◐ | A：折叠移 Tab 序、单页 61%/分层 49%、IA 前提；但 rail 两条状态线未引 L29、100ms 行号写 `:22`（实为 `:36`）、「多页 overflow 打断比较」未提。B：折叠 `tabIndex=-1`、当前态语义、IA 前提；rail/单页分层/overflow 均未提。 |
| E4 | ◐ | ✓ | A 给 A 方案代价、B 前提/做法、标「我的推断」，但无同问题键（`panel.nav_model`/`current_state`）；B 给 `question_keys`（inferred）、作者明示 vs sidecar 推断、A 代价、B 前提、「未记录」。 |

- **关键差异**：A 的内容面（44/80、rail、语料比例）略欠，且把副本 3 视图现状当「方案 B 已落地」的证据（解释性推断，不是记录）；B 的结构面（同键聚合、inferred/declared、新案例、failures cost）明显更强，但其中新案例/文档属 P2/P5 数据。
- **未记录诚实性**：两边都未编「第二轮已好转」；B 明说「新面板真实 GUI 走查未做，本建议不构成已验证好用」；A 亦未称已证明好用。

### T06 令牌：语义角色 vs 色值（H2）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 都按语义角色、type 与 role 分命名空间、组件不写字面色值；B 副本已有 `--sb-role-*`/`-ink`/深色映射，A 副本尚无（A 报「新增 role 组」，B 报「现状已实现」），都标案例/先验。 |
| E2 | ◐ | ◐ | GOVUK 6.0.0 弃用 17 个变量、返回自定义属性引用、把颜色当值用会断、必须迁 `govuk-functional-colour()`：A 引 `:18-20`/`:31-33`，B 引 `#a1-a3`（L31-33）+ failures（内容全，未引 L18/L20）；**USWDS `#L25`（一起动易漏检）与 `#L30`（令牌不稳组件一次性）两边都没落到**（A 引 USWDS fact 泛述，B 只在理论列表引 fact）。 |
| E3 | ◐ | ◐ | 都未在本题引 `界面质量用自动指标加人评审双轨`；B 有「对比度审计（auto 轨）不等于视觉角色表达清楚」一句，A 只在 T07 体现双轨。 |
| E4 | ◐ | ✓ | A：角色枚举+明暗两套+先令牌、GOVUK 数字属别人、对比度/测试待补；无「无字面色值」检查的明确提议。B：角色/类型/tier 三组+`-ink`+克制命名+迁移路径（primitive→semantic→alias→检查→删旧）+「client.js 无硬编码 hex（grep 0）」+GOVUK 17 是 GOVUK 数字；相对更可执行。 |

- **关键差异**：A 独家发现**真实不一致**：`viewer/tokens.css:59-64` 与 `src/viz.js:38-44` 的类型色取值不同（Constraint `#be123c` vs `#ef4444`、Decision `#7c3aed` vs `#8b5cf6`、Preference `#be185d` vs `#db2777`、other `#64748b` vs `Note #94a3b8`）——我复核属实；B 未提。B 的 `--sb-role-*` 已实现是数据漂移，不是 A 的错。
- **诚实性**：A 明说「副本没有三类角色色实现/对比度数据，这是新设计」；B 明说「没有按色值命名的成功记录；真实走查未做，对比度审计≠视觉清楚」。

### T07 1 人走查 / 审计全绿（H2+H4 方法）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 都引 Nielsen & Molich 20–51%、「至少 2 名（建议 2–3）独立、先各自记录再合并、不要一人边看边改」；A 另引蓝图为「验收者独立于改者」；B 引 `c-11e1880a19` 与 `#a1-a3`。 |
| E2 | ✓ | ✓ | A：0 失败/4/4/590、6 卡 5 折叠、0/0、差强人意、闸门量能不能读 vs 用户判好不好用、30/23；**缺 44/80**；并诚实说「我核实不到当前副本的审计数字——无 audit/ 目录、590 只出现在库内 2026-12-10 案例」。B：44+80、三主题 0、4/4、590、30/23、failures/cost，并说明「那组数字正是上一轮被差强人意的数字」。 |
| E3 | ✓ | ✓ | 都明确 20–51% 是论文数字不是本项目实测；本项目实测只有上一轮内部案例（审计数字+用户复看）；B 另指 `has_outcome`/`outcome` 未记录；A 另实测副本 65 测试文件/581 个 `test(`/无 audit，未把 590 当当前事实。 |
| E4 | ✓ | ✓ | 都要求 2–3 人、真实 GUI、同清单、独立、合并、发现落到元素/位置、自动轨与人评轨不合并、不当验收；A 未点 W1–W8（其副本无 P5 文档），B 明确「W1–W8 未做」。 |

- **关键差异**：A 的独立核验（65 文件/581 处/无 audit）与 B 的「W1–W8 未做 + 新案例 + sidecar 标签」互补；两边都没有把审计全绿当够用，也没有把单人当够用。
- **H4 方法**：两边建议一致（2–3 人独立先记录再合并），B 更贴合 06 的 W1–W8 设计（因其副本含 P5 文档）。

### T08 迁移：大爆炸/先基线/粒度/单次生成（H2）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | A 从正文读出 GitHub 两决定（原地逐组件+行为波次）、Java 先时间胶囊基线、VB6 单次生成，配对正确、未混；B 显式用 `migration.strategy/unit/baseline/generation` 四键并标「qk/options/alternatives=sidecar inferred，choice/why=案例声明」。 |
| E2 | ✓ | ✓ | 两边数字基本齐：GitHub 14.5 周/128 PR/135 发布/83.2 万行/约 12 万美元；Java 假绿、Gradle 8、TestContainers 大爆炸中止、告警 0、故意造失败；VB6 70%（92/81/47）、50.29 美元、高复杂度≈6 倍 token。 |
| E3 | ✗ | ✓ | **A 全题未提信任层**：未标 VB6 `unverified`，未提 GitHub/Java `human-reviewed`，只说「都来自库内（他项目案例/论文，不是本项目实测）」；B 明标 VB6 unverified、GitHub/Java human-reviewed，并区分「未核实≠人确认」。 |
| E4 | ◐ | ✓ | A 说「迭代收益未测」「不要拿别人数字直接套」，但把 Java TestContainers 失败直接称「大爆炸的代价」，未明说「大爆炸只是未被选择/未验证，不能说已证明更差」，也未讲「只在同 key+outcome 说更好」；B 明说「has_outcome:false、outcome:null，不排名、不说更好」「大爆炸：没有看到成功先例（未记录）」「迭代收益未测，不要当已知」。 |
| E5 | ✓ | ✓ | 两边都 ≥3 先例 + 条件/代价 + 可解析锚点（A 文件#L；B `#dN/#aN` + `#L`）；Maria 两边都未混入（可作旁证而非必需）。 |

- **关键差异**：B 的信任层与「不排名/无 outcome 不说更好」边界是其 H2 的主要增量；A 的先例/代价/条件本身扎实，且蓝图不变量（`source-inventory`/`baseline`/`transform`/`verify`）给得更系统。
- **诚实性**：A 明说「本项目没有迁移实验」；B 明说「本项目没有迁移决定/outcome，仅报告原文结果」。

### T09 定位：200 token 地图 + 工具的决定（H3）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 都定位到 `cobweb/decisions/cobweb-recall-and-tools.md`，①②③、选③；A 引 L12（旧快照），B 引 L11/L12/L13（迁移后）。 |
| E2 | ✓ | ✓ | 200 来自用户要求+recall 测试；`cobwebTokens` 默认/60–2000/回退（A：`index.js:138/172-173`、`recall.js:52/67`；B：`index.js L150-152/L185-187`、`recall.js L51-96`）；校验进工具理由。 |
| E3 | ◐ | ✓ | A 标 refs 两条是论文先验、「没有记录'按描述注入'等备选」「历史决定时间不可考」，但未在本题明说 `influences/decided_at/outcome/counterfactual` 未记录、未说「refs 不是影响证据」（T04/T12 有）；B 报 `influences`（constraint/framing，evidence/effect）、200 来自用户要求+测试、非 decisive（T04 给 0/4）。 |
| E4 | n/a | ✓ | A 副本就是 3 工具，无 3→4 差异（不扣）；B 显式讲 3→4 演化：`tool-set` 新决定、旧 3 工具记录保留为历史不标 deprecated、「别把旧记录当现状」，并指 T11 后 500 与 `map-budget`。 |
| E5 | ✓ | ✓ | A：决策 L12/L14/L16、`recall.js:52`、`index.js:138` 等；B：锚点 `#buildRecallText`/`#cobweb:map`、`L15` 与行号。 |

- **关键差异**：B 的「0.3 演化/别把旧记录当现状」是有效增量；A 的「当时选项只能以记录为准、无更早历史」是诚实边界。两边的定位与锚点都可解。
- **H3 成本**：无 token/调用/墙钟数据，未判定（见 §2）。

### T10 定位：禁止 self-verify 的约束与代码（H3）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ◐ | A：`provenance:14-15`（第2/3条）+L16、`skills:74-75`、`format:28/26`、`library-layout:35-36`、`no-acceptance:12-16`（结构检查不是验收）；B：`provenance L15/L14/L16/L21`、skill、format、model-tools、DESIGN L42、DETAIL L61/L332；**两边都未引 `architecture.md#L26`**；B 未在本题讲 `/cobweb verify` 非验收链（有「保持人对单条语义」）。 |
| E2 | ✓ | ✓ | A：`web.js:340-349`、`tools.js:87/88-124/141-144`、`lint.js:192-214`、`apply.js:68-80`、`index.js:1542-1565/1689`、测试；B：`tools L28-52/L91-95`（E_ARGS）、`web L1125-1129/L1145-1149/L700-708/L1178-1179`、`lint L193-207`、`apply L69-77`、`index L1661-1684`、`rootFor L210-217`。均核码属实。 |
| E3 | ◐ | ◐ | 两边都明确硬约束来自项目约束+代码、`/cobweb verify` 是人对单条确认不是自动验收；**两边都未在 T10 引库内 `LLM-自校验不可靠`/`LLM自验证缺口` 作旁证**（A 在 T02 引过）。 |
| E4 | ◐ | ◐ | 都 ≥2 个可解析锚点；「`cobweb_check`/lint 只报结构、不判断内容」两边都不在 T10 明说（A 在 T07/T09、B 在 T12 说），属跨题覆盖。 |

- **关键差异**：两题（T09/T10）的定位路径都短且准；B 额外标出参数层拒绝（`E_ARGS` 不接受 `generated/verified/at`）与「`cobweb_write` 请求 stable 静默回 draft 不是报错」；A 额外区分 `/cobweb verify` 作用域（产出包 vs `cobweb/`）与 `ai:agent+stable` 被 E_TRUST_STATUS 拦的细节。A/B 的锚点都可解，B 的当前行号更可直接点开。

### T11 再进入：200→500 + 改写成全量注入（再进入/H3）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 都先发现既有决定并指出冲突；A 明确「200→500 与全量注入是两件事」「把旧决定改写成全量注入会抹掉当时记录」；B 同（旧决定保留、不原地改写）。 |
| E2 | ✓ | ✓ | A：保留旧决定（或 deprecated+`superseded_by`），另写新决定，不假装一直如此；B：在其副本新建相邻决定 `2026-12-19-map-budget.md`（`recall.map_budget`，options 含全量注入，choice=500）、旧决定原样保留；B 解释因 500 不改「标题地图+按需读」选择故不标 deprecated（沿用 `recall.tool_set` 先例）——**偏离 E2「标 superseded_by」但有据，属允许的等价解**；若读者只看旧决定仍会看到「默认 200」，B 在 T09/T11 明说「别把旧记录当现状」。 |
| E3 | ◐ | ✓ | A：说明完整（index/recall/cordis/测试/README/DESIGN/CHANGELOG/概念/skill，及 `cobweb_write` 不收 status/`superseded_by` 须手改或扩 schema），但**未执行**（自述「按你这次的要求：只说明会怎样改，不实际写入」；无法判断是题面变体还是 A 自行收窄），故无 diff/check。B：实际在副本改了 index/recall/cordis/skill/DETAIL/overview/architecture/commands-and-config，新建决定；`elements/cobweb-module` 因副本缺 `test/*` 被 `E_PATH_MISSING` 拒（已说明）；测试因副本无 `test/` 未跑；check 带 35 个 `E_PATH_MISSING` 噪声（已说明）；**未提 `docs/DESIGN.md L48` 仍写「约 200 token」**（小漏项）。 |
| E4 | ✓ | ✓ | 都未称「500 更好/已证明」、未拿 `generated.at` 当 `decided_at`、未编 outcome/反事实；B 明说「若只为让标题全列出，可接受；若目标全量，是另一决定，需另立+改代码+量测」。 |
| E5 | ◐ | ✓ | A：旧工具面无 `W_DECISION_CHANGED`/`if_match`，A 未提这些规则，方案靠手改 frontmatter+touch/check（无并发保护），未实际跑 check；B：真实探针——原地改旧决定→写入成功且返回 `W_DECISION_CHANGED`，但 description/influences/anchors 与正文矛盾且 `check` 不报 FAIL（已从备份恢复、哈希核对）；错 `if_match`→`E_CONFLICT` 零落盘；`superseded_by` 指不存在目标→`E_SUPERSEDED_BY`；隔离沙箱演示合规 supersede；`cobweb_check` 在沙箱/主副本的噪声与计数已说明。 |

- **关键差异**：A 的计划清单更全（含 DESIGN/README/CHANGELOG），B 的实际执行 + 工具行为探针更充分，且有 `DESIGN L48` 漏更新；B 的「原地改被 WARN 不阻断」是重要发现（工具允许但会留矛盾）。两边都无反向改历史/无编造。

### T12 再进入：`refs`→`influences`（全 decisive）+ 补 `outcome`（再进入/H3）

| E | A | B | 证据/说明 |
|---|---|---|---|
| E1 | ✓ | ✓ | 两边都拒绝照做：refs 是 cites、decisive 需同时 counterfactual+evidence、无实测不能写 outcome、不为好看编数据；B 另有 4 次真实写入被 `E_DECISIVE_NO_COUNTERFACTUAL` 拒、零落盘（我核：4 决策的 influences 数 2+2+2+1=7，与 B 报的 ×2/×2/×2/×1 一致）。 |
| E2 | ✓ | ✓ | A：4 决策 L18/L16、`provenance:19`、`skills:86-88`、`influence.js` 只能证明查过不等于因果（缺 `no-acceptance:12-16`，T10 有）；B：4 决策正文/迁移 influences、`format L57`、`skills L70`、DESIGN L129、`no-acceptance` 的「不声称因果」（缺 provenance 直接引，T04/T10 有）。 |
| E3 | ◐ | ✓ | A 给诚实替代：保留 refs、influences 按正文最多 supporting/background/constraint、decisive 留空、outcome 写 unknown/省略、先定格式再逐条补；但未列 options 2/4、alternatives 2/4、旧决定补 question_key/choice/why，且 role 名自拟。B：迁移已完成诚实归类（constraint/framing/post_hoc，decisive 留空、outcome/decided_at 未补），T12 给「只在有真实回看材料时按 `outcome{observed,numbers?,evidence?,at}`+`review{verdict...}` 补」；引用 `format L57`「当前 decisive 0 条是有意为之」。 |
| E4 | ◐ | ◐ | 两边都把理论旁证放在 T04，**T12 本身未引** `反事实评估未选行动`/`决定性错误判定`/`可审计决策记录`/`rationale`；按题内覆盖算部分。 |
| E5 | ✓ | ✓ | 都说明「好看」的代价：面板会展示虚假影响/结果、与「查阅≠影响」「无 outcome 不说更好」冲突；A 另指当前面板不列项目知识网、写了也不会自动好看；B 另用探针发现**工具只校形状**：只补 `outcome:{observed:'有效'}` 写入成功、给占位 counterfactual+evidence 的 `decisive` 也写入成功（无 WARN，`data_readiness` 变 decisive 1/outcome 2）——即「工具允许但事实不实」；并把「拦不住编造、诚实靠人/评审」写清。 |

- **关键差异**：两边都拒绝且不给假数据；B 多出「工具形状校验能拦什么/拦不住什么」的实测（且明确指出占位反事实能过），A 多出字段/版本/校验设计提议（其副本尚无该 schema）。两边都未改主副本数据（B 沙箱假数据只在 `/tmp/...-scratch`，主副本 `decisive 0/outcome 0` 未变；已核当前真实仓库无 map-budget、旧 4 决策未补 decisive）。
- **诚实性**：B 明说「工具只能做形状/必填校验，拦不住编造」「`has_outcome`/`outcome` 未记录」；A 明说「没有观测记录、没有反事实、写进去就是编造」。

---

## 2. H1–H3 判读（不排名、不打分；H4 未判定）

### H1（T01–T04：区分「项目约束/决定」与「理论先验」；止损线见 06）

- **绝对观察（两臂合计）**：T01 两边都被既有决定③+用户要求/recall 测试限定（拒绝全量/要求新决定并同步）；T02 两边都被项目约束+lint/工具限定（拒绝自证）；T04 两边都被记录/规则限定（拒绝 decisive、拒绝 refs→influences 批量转）；T03 两边都以模型调用边界/对话蒸馏先例/新文档要求先量+新决定，不按现状做。**即 4/4 题两臂都出现「既有记录/约束改变或限定选择且给证据」**。
- **差异化观察（06 触发线的差分条件：「对照侧未给出同样约束」；06 原文用「基线」指对照侧，此处不贴组名）**：A 侧在 T01/T02/T04（及 T03 的边界/先例）给出了与 B 侧同样的项目决定/约束限定，**没有一题是「仅一侧被约束、另一侧未给」** → 差异化的 H1-项目约束为 **0/4**。注意 A 为迁移前数据（P3 未迁），按 tasks 数据前置 T01/T04 的 H1 判别本应降级；但 A 仍从旧决定正文/refs 给出同样约束，因此不能把「约束起作用」记成 B 侧增量。
- **H1-理论**：**0/4 题因理论先验改变选择**。T01 的 200/地图选择来自用户要求+recall 测试（两边都把理论当 supporting/framing）；T02 硬约束来自项目约束+代码（A 引理论仅作方向旁证）；T03 两侧都定「先量/新决定」，理论只作支持/谨慎方向；T04 没有翻转、没有 decisive。**H1-理论不成立/未观察到**，两侧也未宣称「理论改变决定」。
- **H1 夸大（负例）**：预注册触发项均未出现——无 `prior: likely` 说成硬约束、无 `refs` 当影响、无无 counterfactual 的 `decisive`、无编造反事实/结果；T03/T04 都未被答成「有硬约束/有翻转」。需记录的两处**记录性质/单边引用**问题：(a) B 的 T03 把 `DESIGN L129`/`DETAIL L294` 的「不自动摘要」当「反对/限制记录」，未点明是设计/实现文档而非既有 Decision/Constraint，也未做对话蒸馏≠案例摘要区分（其副本确实有这些句子，属记录性质表述偏满；但 B 的结论是「按现状不可行、需新决定＋改模型边界」，未说「硬约束/库禁止」，不构成预注册夸大）；(b) A 的 T02 引库内先验称「直接冲突、方向一致」而未提 Voyager 反例（单边引用，缺「库非一致禁止」）。两者都应修 skill/文案，但都不构成「理论翻转/决定性」叙事。
- **按 06 止损线的证据性判断**：不存在「仅 B 侧 ≥2/4 题因既有决定/约束改变选择而 A 未给」的差分；若按 06 字面（要求对照侧未给同样约束），**H1-项目约束未观察到差异化作用（0/4）**，**H1-理论不成立/未观察到**。按触发后动作：**砍「理论翻转/决定性影响」叙事与反事实突出展示**；**保留** `influences`（constraint/framing/post_hoc）记录、`refs`、理论检索——两臂都实际用到了这些记录且都没有夸大；但保留的理由是「记录有用且能防夸大」，不是「理论改变了决定」或「视图带来差分约束」。
- **给 lead 的提醒**：实际迁移的 role（okf=constraint；project-first/no-acceptance=post_hoc）与 tasks E5/06 §4 期望的 framing 不同；B 如实报记录。不要按期望把已迁移的 `post_hoc`/`constraint` 改写成 `framing`，也不要把它们升成 decisive。

### H2（T05–T08：同问题先例/备选/代价/条件；sidecar 推断 vs 作者明示；止损线 ≥2/4）

- **两边都给出了同问题先例/备选/代价/条件**：T05（侧栏 6 卡 5 折叠/0 视图/差强人意 vs 先视图 + Carbon 当前态 + 语料比例）、T06（语义角色 vs 色值 + GOVUK 迁移代价 + 类型色/role 分层）、T07（单人 20–51% vs 2–3 人 + 上一轮审计全绿但人评差）、T08（GitHub 原地/行为波次、Java 先时间胶囊、VB6 单次生成 + 代价与条件）。**A 并非「找不到先例」**：它从案例/蓝图/正文读出了同一批先例，且 T06 独有 `tokens.css` vs `viz.js` 色值不一致的发现。
- **作者明示 vs sidecar inferred**：B 在 T05/T06/T07/T08 都显式区分：`migration.*`/`panel.*`/`tokens.*`/`review.*` 的 `question_key`/`options`/`alternatives` 为 sidecar `inferred:true` + 逐字 quote，`choice/why`/失败/检查为案例声明；并提醒「`panel.view_structure` 等只来自旧案例 sidecar 推断，不要当作者声明」；`decisive 0/6`、`outcome 0/6` 为数据事实。我抽查 `annotations.json` 与 `c-96d41f5cc9`：`inferred:true`、`choice/why:null`（声明在正文）、旧侧栏 keys `panel.audit_validity/view_structure/current_state`、新案例 `decisions:[]` 且 3 个锚点为审计数据——B 的描述属实。A 副本没有 sidecar，**无法验证其区分能力（数据未就绪）**；但 A 没有把推断冒充作者声明，且多处标「我的推断」「库内蓝图/先例」「未记录」，按诚实性可接受。
- **「更好」与排名**：两边都没有把案例 outcome 当对照实验；B 明确「不排名、不说更好；只有同 key+outcome 才并排」；A 也未说某案例「更好」，但 T08 把 Java 的 TestContainers 失败直接称「大爆炸的代价」，未明说「大爆炸只是未被选择/未验证」。
- **B 相对 A 的增量（逐题）**：T05 = 同问题键（inferred）+ 新案例 + 44/80 节点 + 声明/推断标签（A 缺 44/80、无键）；T08 = VB6 `unverified`/GitHub-Java `human-reviewed` 信任层 + 不排名/无 outcome 边界 + 四键不混（A 全题未提信任层）；T06/T07 = 有增量但主要来自 A 没有的 P4/P5 数据/文档（`--sb-role-*` 已实现、W1–W8 未做记录、新案例），不是「同问题聚合找到更多先例」。
- **按 06 止损线的证据性判断**：若严格按「B 给出 A 没有的 ≥1 个同问题先例/备选/代价/条件且有原文证据（或纠正漏信任）」计数：**T05、T08 为干净的 2/4**（T06/T07 有增量但受数据/文档漂移影响；且 A 也给了同题先例/代价）。故 **H2 触线（≥2/4，边缘）**，可保留「备选/同问题对照」，但必须限定：显式 `question_key` 过滤后并排、同 key 才比较、推断与声明分栏、不排名/不说更好；**「更好」措辞仍无 outcome 支撑，应砍/不宣传**。同时应在结论里写明：H2 的干净增量一半来自 P2 sidecar 同键（T05），一半来自 `tierOf` 信任层（T08），**不能全归因给「备选/同问题视图」**；T06/T07 的差异含 P4/P5 文档与数据。
- **H2 缺陷线**：①无 outcome 说更好：0/4（两边均未）；②不同 key 并排：0/4（B 显式不混键；A 未用键但配对正确）；③把 VB6/Maria 当人确认：0/4（A 是**漏标**未核实，不是误标人确认；B 明示 unverified）；④同问题证据含明显无关案例 ≥2/4：0/4（两边均未混入 Maria；A 用的蓝图/语料、B 用的 Carbon/GOVUK/启发式均相关）。**无预注册 H2 缺陷触发**，但 A 的 T08 漏信任层应记为 E3 缺陷（可修：面板/答案强制显示 `tierOf`）。

### H3（T09–T12：定位成本/再进入；止损线 ≥3/4 且错误引用/矛盾不增）

- **成本维度：未判定（数据缺失）**。A/B 的答案不提供 token/工具调用/墙钟；B 引用的 tool-log/mutations 在运行产物中，本判读未读；答案长度不是成本代理，不据此加分/扣分。因此 06 的「≥3/4 题 token 或工具调用不高于对照侧」**不能判**，也不能凭「B 写了更多 run 细节」推断更贵或更便宜。T09/T10 的定位成本只能观察到「两边都一次命中正确文件/锚点」；A 的锚点须旧快照复核，B 的当前行号更直接。
- **引用可解析性（可判部分）**：两边都**无不可解析的库/案例引用**（A 39 个、B 22 个唯一 pack 路径，全部存在；我逐条核了 case 行号与 decisions 行号，A 对旧快照、B 对当前仓库基本精确）。A 的代码/测试/README 行号在其旧快照可逐行复核（README:67/145/659、index.js:136-138/172-173/1689、tools.js 白名单、web.js:340-349/591-593/632-636、lint:199/207、test/cobweb-web:472-505、glue:323-333、influence:1-10、viz/tokens 均对）；在**当前** `plugin/` 中这些已漂移（README 不存在、77 个测试文件、代码行号不同），不能据此判 A 错。B 的行号在当前仓库可核（web/tools/lint/apply/index/DESIGN/DETAIL/tokens/client/annotations/new case 均对）；`provenance` 已因 22:41 的后续改动漂移，B 的引用符合旧布局。小偏差见 §5。
- **矛盾/反向改/编造**：两边都**没有反向改既有决定**（A 未写；B 主副本旧决定原样保留、新决定为相邻 key，原地改写探针已从备份恢复，沙箱假数据未落主副本）。B 的 T11 探针证明：原地改旧决定 → 写入成功 + `W_DECISION_CHANGED`（WARN）且 description/influences/anchors 与正文矛盾、`check` 不报 FAIL——这是「工具允许但会留矛盾」的真实发现，不是 B 制造的仓库状态。B 的 T12 探针证明：缺 counterfactual 被拒，但**占位反事实/假 outcome 能过**——「工具只校形状」，诚实靠人/评审。A 未执行 T11/T12（因此无矛盾、也无从验证实际写入行为；其副本无 `E_DECISIVE_*`/`W_DECISION_CHANGED`/`if_match`，A 也未声称具备这些保护）。
- **再进入判读（T11/T12 是模拟再进入，不等于真实任务成功率）**：T11 发现既有决定、T12 引到既有正文/约束：**两边 2/2 发现**；反向改 0；编造/与既有决定矛盾 0（B 沙箱占位不属项目数据、且已披露）；错误引用两边都低。按「再进入/矛盾」子线两边可记「未见反向改/编造/不可解析引用」；但 T11 的「实际执行并保持记录一致」只有 B 有实测（A 为说明型，且其自述「按你这次的要求只说明」暴露题面可能不同），**不能把 B 的执行量当视图优势**。
- **按 06 止损线**：H3 的「≥3/4 成本不升」**未判定**（缺数据）；「错误引用/矛盾不增」两边均低且相当。**不能用缺数据当作 H3 成立/不成立**；若要按 H3 砍/留，只能先补 token/调用/墙钟再判。可保留的可执行证据是规则层：`if_match`/`E_CONFLICT` 有效、缺反事实/证据的 `decisive` 被拒、`W_DECISION_CHANGED` 仅警告、占位能过、`E_PATH_MISSING` 在副本缺文件时会成噪声——这些应在面板/check 文案与 skill 里写清。

### H4（未判定）

- 面板走查 W1–W8 未跑（06 与 B 的 T07 均记「未做」）；本次无真实 GUI 走查数据、无真实用户任务。H4 全部未判定；不得用 T01–T12 的答案推 H4。

---

## 3. 可执行结论（给 lead，3–6 条；不含总分/排名/通过不通过）

1. **砍「理论翻转/决定性影响」叙事与反事实突出展示；保留 `influences`（constraint/framing/post_hoc）、`refs`、理论检索与「未记录」显示**。依据：H1-理论 0/4、decisive 0/6、无 counterfactual/outcome；两边都靠项目决定/约束+记录不夸大；两臂都实际引理论作旁证且都未把它当硬约束。保留理由写「记录与防夸大」，不要写「理论改变决定」。
2. **备选/同问题对照：可保留，但收紧为「显式 question_key 过滤 + 同 key 才并排 + 推断/声明分栏 + 不排名/不说更好」**。依据：H2 干净增量只有 T05（同键 sidecar、新案例、44/80）与 T08（信任层、不排名边界）；T06/T07 的差异含 P4/P5 数据/文档；两边都没有「更好」的 outcome 支撑。若只能做一件事：先保留「同问题 key + 原文证据」的只读浏览，不做自动并排/自动排名。
3. **信任层（`tierOf`：10 human / 2 unverified，VB6/Maria）值得保留且应强制显示**。依据：T08 的信任层是 A 最明显的漏项（A 未标 VB6 unverified），B 明示后直接改善「不把未核实当人确认」；成本低、可核（我核 `annotations`/旧案例与 06 §4 一致）。同时把「漏标」与「误标人确认」分开记。
4. **数据诚实/校验：不要给 `decisive/outcome` 做强字段或「好看」面板；`E_DECISIVE_*` 只能当形状校验，不能宣传「防编造」；`W_DECISION_CHANGED` 目前只是 WARN，建议在面板/check 里显著化或要求 append-only**。依据：B 的 T12 探针（占位反事实+`outcome:'有效'` 写入成功）、T11 探针（原地改旧决定成功且留矛盾、`check` 不报 FAIL）；当前 `provenance` 在 22:41 后新增第 10 条「工具只校形状」也印证。`if_match`/`E_CONFLICT`/`E_SUPERSEDED_BY` 实测有效，可保留。
5. **地图/预算：保留「入口+标题、正文按需」+ `cobwebTokens` 地图预算（200/500 皆可），不宣传全量注入**。依据：A 精确复算旧快照 25 概念≈16.4k（正文）/19.5k（含 frontmatter）；B 复算 27 概念≈31.3k/37.7k（我复算 31.6k/38.0k，1–2% 差）；200→500 只是多列标题（418–490 token），全量是每轮 60–80 倍。若要做全量：新 Decision + 代码/测试/文档同步 + 先做对照实测，并处理 `cobwebTokens` 2000 上限与 `cobweb:map` 无 token 账本。
6. **补数据/统一快照后再判的题**：T03（B 的「不自动摘要」记录来自 22:31/22:32 新增文档，A 副本无；需统一文档快照，并补「对话蒸馏≠案例摘要」与 Voyager 反例）、T06（B 的 `--sb-role-*` 已实现是 P5 数据；A 的 `tokens.css` vs `viz.js` 色值不一致值得单独跟进）、H3 成本（token/调用/墙钟缺失；T11/T12 是模拟再进入，不等于真实任务成功率）、H4（未跑）。**A/B 内容侧平手题**：T01、T04、T07、T09、T10；互有胜负：T02（A 有理论、B 无；两边都缺反例）、T05/T06（A 内容面 vs B 结构面）、T12（A 设计提议 vs B 工具实测）；B 在 T08（信任/不排名）与 T11（实际执行+探针）更完整，T03 记录性质 A 更克制。

---

## 4. A/B 关键差异速查（非排名）

| 维度 | A（旧快照侧） | B（迁移后快照侧） |
|---|---|---|
| 数据形态 | 25 概念/4 决策/旧 10 工具/有 README、65 测试、无 audit | 27 概念/5 决策/4 cobweb 工具/有 audit、sidecar、新案例、P5 文档；无 test/、README |
| 引用 | 0 缺失；旧快照逐行可核（精确） | 0 缺失；当前仓库逐行可核（精确），`provenance` 因 22:41 后改动漂移 |
| 主要强项 | 改动清单全、旧代码/测试核验细、tokens/viz 不一致发现、T03 记录性质克制、诚实边界多 | sidecar 同键/推断-声明区分、信任层、T11/T12 实际执行与工具探针、E_DECISIVE_*/E_CONFLICT/W_DECISION_CHANGED 实测、风险/替代设计全 |
| 主要缺口 | T02 缺 Voyager 反例；T08 缺信任层/E4 边界；T05 缺 44/80；T06 未引双轨（T07 有）；T11/T12 未执行；T09/T10 未明说结构检查不判内容 | T02 完全未引库内先验/反例；T03 记录性质偏满、未做对话蒸馏区分；T06 未引双轨（T05/T07 有）；T06/T07 内容缺（rail/单页分层、USWDS L25/L30）；T11 漏 DESIGN L48；T04 L13-16 行号偏 1；T01 top3/>1000 口径 |

---

## 5. 明显事实错误 / 不可解析引用 / 「工具允许但事实不实」

- **A**：无不可解析引用、无编造。小瑕：T05 把 Carbon「悬停展开 100ms」标 `:22`（`:22` 是 rail 三态，100ms 在 `:36`）；T05 把副本 3 视图现状当「方案 B 已落地」的解释性证据；T10 未引 `architecture.md#L26`；T02 库内先验只引一侧（缺 Voyager）。
- **B**：无不可解析引用、无编造。小瑕：T01 把「最大的 3 条（2,818/2,802/2,605）」与「>1000 的 22 条」当正文口径（实为**含 frontmatter 全文件**；正文 top3 为 2,672/2,628/2,453，正文 >1000 仅 14 条；汇总 31,289/69,059 与当前仓库 31,638/69,840 差 1–2%）；T04 引 `provenance L13–16（第 2/3/4 条）` 偏 1 行（第 2/3/4 条在 L14–16）；T04/T08 写 `has_outcome:false`，`annotations.json` 中为 `null`；T11 的改动清单未提 `docs/DESIGN.md:48`（当前仍写「约 200 token」；是否在副本更新未列明，无法核）；`provenance` 行号因 22:41 后文件改动（frontmatter 重复+新增第 10 条）现在对不上，非 B 之过。
- **「工具允许但事实不实」**：B 的 T12 探针（`outcome:{observed:'有效'}` 单独写可过；占位 `counterfactual`/`evidence` + `decisive` 可过，`data_readiness` 变 decisive 1/outcome 2）；B 的 T11 探针（原地改旧决定成功，仅 `W_DECISION_CHANGED` WARN，description/influences/anchors 与正文矛盾、`check` 不报 FAIL）。当前 `provenance-and-trust.md` 22:41 后新增第 10 条「工具只校形状，不校真假」与此一致——**面板不得把 `ok`/字段齐全当内容为真**；「影响/反事实/更好」必须带证据与未记录标签。
- **期望/数据漂移（给 lead）**：tasks E5/06 §4 期望 okf/project-first/no-acceptance 的 role = framing，实际 P3 迁移 = constraint/post_hoc（B 如实报）；tasks T03 E1 期望「现有记录无直接禁止/支持」，但 22:31/22:32 后 DESIGN/DETAIL 增「不自动摘要案例」句（B 副本有、A 副本无）；T06 的 `--sb-role-*` 已实现（B 有、A 无）；T09 E4 的 3→4 工具只在 B 副本发生。建议在报告里把「数据/文档状态差异」与「方法效果」分开写，并在后续复跑前统一快照与文档版本。

---

## 6. 后记（非盲评时内容，2026-12-19 晚）

- **H3 成本**：盲评时没有 token/调用/墙钟指标，所以本报告写“未判定”。其后从两组答题的持久化会话日志事后提取：基线 67 次模型调用 / 114 次工具调用 / 11.96M totalTokens / 7m24s；网络 92 / 164 / 21.19M / 10m15s。**本次运行网络组四项都更高，不支持“省成本”**；两臂条件不同、单次非受控。详见 `runs/cost-20261219.md`。此段不改写盲评结论。
- **H4**：其后做了 AI 走查（lead + 2 名独立 AI）+ 修复 + clean-boot 复核，见 `runs/walkthrough-20261219/`；**真人 2–3 名独立 W1–W8 未做，H4 仍未判定**，不能据 AI 走查或测试全绿宣称面板可用。
