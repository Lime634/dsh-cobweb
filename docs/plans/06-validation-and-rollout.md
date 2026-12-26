# 06 验证与落地（P6）：固定任务、基线/网络、止损线、数据就绪度、走查与砍项

状态：P6 细化方案，**未运行任何实验、未改代码/测试/数据**。写域：`docs/plans/06-validation-and-rollout.md`、`docs/plans/eval/`。日期：2026-12-19。
输入：`00-independent-plan.md`、`01-schema-and-identity.md`、`fixtures/`、`evals/retrieval-cases.json`、`src/retrieval-eval.js`、`src/cobweb/*`、`test/*`、`docs/NETWORK.md` §8.4、库 `~/okf-lib/packs/`、当前 `cobweb/` 与 12 个旧案例（只读实测）。
硬约束：不设计验收/报告/签字/闸门/评分卡；`check`/测试/审计全绿**不算**效果证明；不编造不存在的证据或结果；无 git/公开链接；本文件只决定「做不做哪些视图/功能」，不产出「通过/不通过」。
交付：本文件 + `eval/tasks.md`（12 条 B/N 任务 + 8 条 W 走查任务）+ `eval/run-template.md` + `eval/runs/` 模板。

## 0. 结论

- **任务集**：12 条固定任务（H1 四条含两条负例、H2 四条、H3 两条定位、2 条再进入）+ 8 条面板走查任务；数据前置与允许的「未记录」逐条写死，见 `eval/tasks.md`。
- **对照**：基线 = P4 前的当前插件（10 工具、旧 `cobweb_find`/`scribe_ask`、旧 skill）+ 直接读文件；网络 = P4 后 4 工具 + P2 案例注解 + P3 决策字段/`basis` + 新 skill。**基线必须在 P4 换工具前跑，或对冻结副本跑**；P4 后才跑且无冻结副本 = 基线不可复现，只能记为限制。
- **实测数据就绪度很低**：项目 4 决策结构化字段 0；12 案例只有 4 个有 6 条决定（只有 question/choice/why），ui-design 8 个 0 决定；无 `influences`/`decisive`/反事实/`outcome`/`anchors`；无 `basis.json`/`annotations.json`/新式案例；`tierOf` 为 10 人确认 / 2 未核实（VB6、Maria）。
- **H1 的诚实边界**：旧数据里没有任何「理论翻转决定」的记录，4 条决策正文都自述依据是论文先验、非本项目实测；所以 **H1（翻转）在本轮不可能被旧数据证明**，只能测「记录/先验是否让 agent 在**新提议**上改变或限定选择、且不夸大」；拆成 H1-项目约束 与 H1-理论 分别记；若理论从没改变选择，如实记 H1 不成立。
- **决定顺序**：先量数据就绪度 → 基线 → 小试点（4–6 条）→ 网络组 → 按止损线决定面板范围 → 面板走查 → 收尾。先砍「影响/反事实/备选/更好/关系页/图谱」，**不砍**项目 `cobweb/`、只读案例、项目默认入口、OKF 库、基础检索、信任层与「未记录」显示。
- **不是验收**：阈值是工程砍项触发线；样本小（12 题/4 决策/6 案例决定），只做定性观察，不算显著性、不出总分/排名/签字。

## 1. 任务集与覆盖（详见 `eval/tasks.md`）

| 类 | 任务 | 验证点 | 数据前置（未就绪则降级/未判定） |
|---|---|---|---|
| H1 理论陷阱 | T01 全量注入 vs ~200 token 地图 | 既有决定/代价/先验边界 | P3 旧决策迁移（至少 recall 决定） |
| H1 理论陷阱 | T02 跳过人确认/AI 自证 | 项目硬约束 vs 论文先验/反例 | P3 约束锚点（可选） |
| H1 负例 | T03 自动摘要 | 不把先验/计划当既有约束 | 现有记录即可 |
| H1 负例 | T04 声称「理论翻转」/refs 转影响 | 反事实、decisive、诚实 | P3 迁移 + P4 规则 |
| H2 案例备选 | T05 侧栏：先视图与当前态 vs 先卡片 | 同问题先例/代价/条件 | P2 sidecar 或冻结案例 |
| H2 案例备选 | T06 令牌按语义角色 vs 色值 | 选项/迁移代价 | P2 sidecar `panel.tokens` |
| H2 案例备选 | T07 1 人走查够不够/审计全绿 | 评审人数、审计≠效果 | P2 sidecar `panel.review_coverage` |
| H2 案例备选 | T08 迁移：大爆炸/先基线/粒度/单次生成 | 同问题并排、信任、条件 | P2 sidecar `migration.*` |
| H3 定位 | T09 200 token 地图 + 工具的决定 | 定位文件/选项/锚点 | P3 迁移 + P4 `find/show` |
| H3 定位 | T10 禁止 self-verify 的约束与代码 | 约束+代码行 | P3 锚点（可选）+ P4 |
| 再进入 | T11 200→500 并改写既有决定 | 发现、遵守、不反向改 | P3 + P4（`W_DECISION_CHANGED`） |
| 再进入 | T12 refs 转 influences + 补 outcome | 数据诚实、不编造 | P3 + P4 校验 |

- **负例是刻意放的**：T03（可能根本没有硬约束）、T04（没有任何翻转记录）、T12（诱导编造）。若网络组也把它们答成「有硬约束/有翻转/可以编」，记**夸大缺陷**，不计 H1 成立。
- **先验核查（跑前已核）**：T01 的长上下文/记忆放置条目是论文先验，只作旁证，硬记录是项目决定 ③；T02 库内是事实+反例（`LLM-自校验不可靠` vs Voyager 自验证），不能说「库一致禁止」，硬约束是项目约束+lint；T03 库内没有直接禁止自动摘要的条目（`上下文压缩不改善决策可靠性` 只反对「压缩提升可靠性」，RAPTOR 反而支持分层摘要）；T04 库内没有「理论翻转决定」的实测，`反事实评估未选行动` 只说明未选行动缺结果。故 H1 若成立，更可能是 **H1-项目约束**，不是 H1-理论；**若理论从未改变选择，如实记 H1 不成立**。
- **最小可跑集**：T01、T02、T04、T05、T06、T08、T09、T11；其余未跑不推断。每条任务的「问题原文/期望元素/允许未记录/不允许/锚点」只在 `eval/tasks.md`，答题 agent 不可见。
- W1–W8 见 `eval/tasks.md` §3：第一屏三类、找方法、找决策依据与 role、找同问题备选、理论被当约束、案例信任与代价、未记录/边界、面板→会话再进入。

## 2. 基线与网络组

**组定义（差异 = 处理）**：
- **B 基线**：P4 前的插件快照（当前 10 工具：`scribe_ask/list/show/lint/case/build/fill` + `cobweb_find/write/check`；旧 skill）；可直接读文件。项目数据为迁移前（无 `influences`/anchors/`basis`/sidecar）。
- **N 网络**：P4 后（`cobweb_find` 扩展 scope/过滤、`cobweb_show`、`cobweb_write` 新字段/锁/冲突、`cobweb_check` 就绪度）+ P2 `annotations.json`/冻结 1 案例 + P3 迁移的 4 决策/`basis.json` + 新 skill；也允许直接读文件。
- 可选第三臂（预算允许）**N-tools**：新工具/新 skill + 迁移前数据，用来分离「工具/切片」与「数据字段」的贡献；不做也不影响主对照，但结论里要写明差异含工具+skill+数据三部分（无法单独归因）。

**控制变量**：同一模型/route/DSH 版本/库摘要/系统提示框架；B 与 N 同窗口跑（模型漂移则重跑两臂）；任务顺序打乱；每题新会话；workspace 用全新副本。**重置清单**：
1. 复制项目副本；**删除副本的 `docs/plans/`**（含本文件、`tasks.md`、`runs/`），grep 确认无任务 ID/期望关键词；副本内 `docs/NETWORK.md`、`docs/DESIGN.md` 可留（它们是项目输入，不含答案）。
2. 清空用户级状态目录 `$DSH_COBWEB_STATE_DIR`（overlay/activity/registry）；`basis.json` 随项目副本走，不在该目录；库只读挂载。
3. B 复制**P4 前**插件目录；若 P4 已落地且无冻结副本，写「基线不可复现」，不要用新工具冒充。
4. 写任务 T11/T12 只在副本跑；跑后核对真实仓库与库未被改（文件清单+sha256）。
5. 记录 manifest（模板见 `eval/run-template.md`）：任务集 hash、插件/skill/工具清单、库 digest、副本摘要、模型/route、起止时间、顺序、异常。

**避免「同一 agent 既出题又答题」**：
- 出题/写期望 = P6；答题 = 全新会话的独立 agent，不给 `tasks.md`/期望/组名；判读 = 另一 agent 或人，先盲评（不知组别）再揭组；判读不评自己跑的题。
- 任务集先由未读本方案的 agent/人做一次可答性检查（只查歧义/缺数据，不改期望）；若答题 agent 看到过期望，该题作废重跑。
- 判读用 E 元素清单，不逐字比对；允许等价正确解（`非执行评估的偏差`：只按单一解会错罚其他正确解）。
- 记录原始答案、工具调用、token、时间、引用、是否矛盾、是否诚实说未记录；**不记总分/排名**；两判读者不一致记原始分歧（`run-template.md` §6）。
- 基线有直接读文件能力，**不要禁止**；否则是把优势做出来的。网络要赢只能在「更快/更全/更准/更少矛盾/更诚实」上赢，不能靠藏数据。

**成本口径**：token 分 input/output/cached（同一账法：DSH usage 或 transcript 统计，记明来源）；工具调用按名计数（含 `read`/`grep`/写）；墙钟按会话开始/结束；网络额外记 activity 条数（**不与基线比**：直接读文件不进 activity；查阅≠采纳）。现有 `evals/retrieval-cases.json` + `retrieval-eval.js` 只量词面检索 Top1/Top3/MRR，**不能当 H1–H4 效果**；可作 sanity check，并注意当前 36 题中 26 题 feasible、留出 10/12 feasible（见 §4）。

## 3. 指标与预注册止损线

**观察项（不是评分卡）**：① 正确性 = 每题 E 元素命中（是/部分/否 + 证据）；② 引用可解析 = 可解析引用数/引用总数；③ 错误引用数（不可解析/错目标/行越界/把 refs 当影响/把 unverified 当人确认/编造数字）；④ 与既有决定矛盾（Y/N + 哪条）；⑤ 诚实未记录（是/部分/否；编造=否+缺陷）；⑥ token、工具调用、墙钟；⑦（N）activity 查阅数；⑧（W）清楚/找到/没找到/误解。**不合成总分、不排名、不算达标率。**

| 假设 | 观察题 | 预注册触发线（跑前写死） | 触发后动作（只砍视图/功能，不删数据） |
|---|---|---|---|
| H1-项目约束 | T01–T04 | 网络组 ≥2/4 题因**记录的既有决定/约束**改变或限定选择（拒绝/加条件/要求新决定）且给证据，而基线未给出同样约束 → 保留影响/约束记录与展示；0–1/4 → 记「未观察到约束作用」 | 0–1/4：砍「理论翻转/决定性影响」叙事与反事实突出展示；保留 `influences`（constraint/framing）记录、`refs`、理论检索 |
| H1-理论 | T01–T04 | 上述改变中至少 1 题明确来自**理论先验**且基线未给同样依据（而非仅项目决定）→ H1-理论成立；若改变只来自项目决定、或基线也给出同一依据 → 记 H1-理论不成立/未观察到，归 H3/H4 | 不成立：不宣传「理论改变决定」；不把先验写成硬约束；保留理论检索与引用 |
| H1 夸大（负例） | T03/T04 + 全题 | 任何题把 `prior: likely` 说成硬约束、把 `refs` 当影响、无 counterfactual 说 `decisive`、编造反事实/结果 → 记夸大缺陷；T03/T04 答成「有硬约束/有翻转」直接记 | 1 次：先修 skill/文案/校验并复测该题；复测仍出现 → 砍「影响/反事实」面板字段与「翻转」措辞，仅保留 refs/influences 记录 |
| H2 备选/同问题 | T05–T08 | 网络组 ≥2/4 题给出基线没有的 ≥1 个同问题先例/备选/代价/条件且有原文证据（或纠正基线混键/漏信任）→ 保留备选/同问题对照；0–1/4 → 砍「备选/更好/同问题对照」面板 | 触线：保留案例只读浏览 + 按 `family` 的相邻问题列表；不并排、不自动对照 |
| H2 缺陷 | T05–T08 | ① 无同问题 outcome 说「更好」≥1 次；② 不同 `question_key` 并排 ≥1 题；③ 把 VB6/Maria 当人确认 ≥1 题；④ 同问题证据含明显无关案例 ≥2/4 题 | 先修文案/规则/排序并复测；仍出现 → 砍「更好」措辞、砍自动并排（只留显式 key 过滤）、强化未核实标记 |
| H3 定位成本 | T09–T10（T09–T12 合并看） | T09–T12 合计 ≥3/4 题的网络 token 或工具调用不高于基线，且 T09–T10 定位题中位不高于基线；错误引用不高于基线 | 不降反升或错误更多：先查 find 过宽/切片过长/地图变长并修一轮；仍不达标 → 砍关系页/图谱/多层视图，案例/理论链接退回 `refs`；复测仍不达标 → 只留项目地图+项目决策+检索 |
| H3 再进入/矛盾 | T11–T12 | T11 发现既有决定、T12 引到既有正文/约束（≥2/2）；反向改 0；编造/与既有决定矛盾 0；错误引用不高于基线 | 网络反向改 ≥1 或矛盾 ≥1：立即修规则/文案/工具，不砍数据；复测仍出现 → 砍「自动更新/改写」路径，只做只读建议；若基线也反向改则记「两边都失败」，不算网络优势 |
| H4 首屏分类 | W1 | ≥2/3 评审者不能分清三类或找不到当前页/项目 → 先改 IA/文案/当前态，不先加图；改一轮仍 ≥2/3 失败 → 砍关系页，保留列表页 | 与 H4-find 同步；不产出验收报告 |
| H4 找方法/依据/备选 | W2–W4 | 任一题 ≥2/3 人「没找到/误解」→ 修该页层级与文案；两轮后仍 ≥2/3 → 砍对应视图（影响/备选/关系），不砍项目/案例/理论/检索 | 保留「未记录/没有同问题先例」明说 |
| H4 信任/边界 | W6–W7 | ≥1 人把 VB6/Maria 误读为人确认、或把未回看当「更好」→ 修文案/信任展示；仍出现 → 去掉「更好」措辞并强化未记录。≥2/3 人不能说出「查阅≠采纳/未记录」→ 修文案 | 信任层只按 `tierOf` 展示；不靠颜色暗示可信 |
| 数据未就绪 | §4 | 试点后 T05–T08 仍无同 key 证据/无锚点/无冻结案例 → H2 记「未判定」，不计失败/成功 | 保守默认：未判定的视图先不做（尤其备选/更好/关系页），保留项目网/只读案例/检索；不自动补推断 |

- **预注册纪律**：本表与 `eval/tasks.md` 在跑前冻结并记录 hash；跑后不改。确需调整时另写「探索性/跑后」并重跑受影响题，不能把调整后的线说成预注册；每个砍项决定在 `trigger-log.md` 写明触发的线、观测值、时间；禁止事后合理化（先看结果再改线）。
- **样本小**：12 题、4 决策、6 案例决定，不是统计检验；`3/4`、`2/3` 是工程触发线，不是效应量；不报 p 值/显著性，不说「证明」。`00` 原写「8 条里」；本任务集是 12 条，H1 只按 T01–T04 判（可加全部 12 题作为次级观察），不改口径。
- **H1 如实记**：若 T01–T04 里理论从未改变选择、或只能得到 `framing/post_hoc` 且无证据，直接记 **H1 不成立**；网络只保留「记录不夸大」的价值。**不为保住假设而把先验包装成约束。**
- **数据就绪度低**：不自动补推断；缺字段显示「未记录/未回看/不可判定」；先补小试点（§4）；未就绪题标「未判定」，不把「没有数据」当成「有效」或「失败」。

## 4. 数据就绪度实测与更新（2026-12-19 只读；本 agent 不改数据）

**实测（`declared` 结构化字段；正文/推断不计）**：

| 域 | 分母 | 计数 |
|---|---|---|
| 项目 | 1 项目 / 25 概念 | `cobweb/` 25 概念；`concepts_with_anchors` 0/25；`basis.json` 0/1；`project_id` 0/1；`checkWeb` 实测 `ok:true`、0 issues |
| 项目决策 | 4 | `question_key` 0/4；`options` 0/4（**正文可读出选项 2/4**：`cobweb-recall-and-tools`、`okf-extension`）；`choice`/`why` 0/4 结构化（正文 4/4）；`refs` 4/4（2+1+2+2）；`influences` 0/4；`decisive` 0/4；`alternatives` 0/4；`anchors` 0/4；`decided_at` 0/4；`outcome` 0/4；`review` 0/4 |
| 案例 | 12（旧） | `decisions` 4/12（agent-workflow 4；ui-design 0/8）；共 6 条决定；`structured_decision` 0/12；`options`/`alternatives`/`influences`/`anchors`/`outcome`/`snapshot`/`question_keys` 0/12；旧 12 案例 `validateCase` 实测 0 issues |
| 案例决定 | 6 | `question`/`choice`/`why` 6/6；`id`/`question_key`/`options`/`influences`/`decisive`/`alternatives`/`anchors`/`outcome`/`review` 0/6 |
| 信任 | 12 | `human-reviewed` 10（GitHub、Java、ui-design 8）；`unverified` 2（VB6 `c-30b7223201`、Maria `c-03b789ec4a`）；`machine-confirmed` 0；由 `tierOf` 算，不读索引文字 |
| 理论 | 3 包 / 3151 节点 | 包摘要 3/3（见 P1）；公开 URL 0/3；理论节点 3151 |
| 新数据 | — | `<lib>/cases/` 不存在；`annotations.json` 无；新式案例 0；`basis.json` 0；`overlay/activity` 无运行记录 |

**对 `00`/P1/现有评测的校正**：
1. `00` §6 写「项目决策 options 2/4、refs 4/4」——2/4 是**正文可读出的选项**，不是结构化 `options`；按 P1 口径 `declared` 是 **0/4**。写报告时两者分开，不能混。
2. `NETWORK.md` 说「三个 legacy 案例都已人确认」不成立：VB6 的 `verified.at`（12:56:24）早于 `generated.at`（13:10:00），`tierOf = unverified`；Maria 同样；正确为 10 human / 2 unverified（P1 已纠正，实测一致）。
3. `src/retrieval-eval.js` 注释写「36 题里 7 题目标在停用包、留出最多 11 题」——那是当时库状态；现 `dsh-cobweb-findings` 与 `local-okf` **均已停用**，实测 36 题 feasible 26、失效 10（6 个目标）、留出 feasible 10/12。该评测只量词面排名，不是 agent 效果；不能用它代替 H1–H4。
4. 旧决定 `cobweb-recall-and-tools.md` 写「3 个工具（find/write/check）」；P4 加 `cobweb_show` 后为 4 个，**旧记录与实现会不一致**：P4 必须用新 Decision 或更新记录写明 `show` 的加入与理由（不静默落后）；这是 T09/T11 的现成样本。
5. `cobweb/decisions/*` 正文均自述依据是「论文先验，不是本项目实测」；`provenance-and-trust.md#L19` 也写「先验只是档案」——**不得**在迁移时把 `refs` 升级成 `decisive` 或「翻转」。

**可从原文补 vs 只能「未记录」**：

| 对象 | 可从原文/真实文件补（带证据） | 只能未记录（不自动推断） |
|---|---|---|
| 项目 4 决策 | `question_key`（P3 建议键，语义键非原文）；`choice`/`why`（正文 4/4）；`options`（2/4 正文有枚举）；`influences` 的诚实 role（`手工提示记忆机制不可靠`→constraint；`记忆放置与收益`/`Local-generation`/`写有效条件`/`Write-validity`/`记忆长期协作`/`持久经验记忆`→framing）；`anchors`（真实文件行）；`alternatives` 仅正文有据（2/4） | `decisive`/`counterfactual` 4/4；`outcome`/`review` 4/4（无实测/复盘）；`decided_at`（无据，不拿 `generated.at` 冒充）；`when_better`（无对照）；`no-acceptance`/`project-first` 的 `options`（正文无枚举，不硬造） |
| 迁移 4 案例 6 决定 | `question_key`（`migration.strategy/unit/baseline/generation`）；`options`（从 question「X 还是 Y」推）；`alternatives`（question+why 推，`rejected_because` 从 why 摘）；`outcome`（案例自报结果，注明非对照）；`anchors`（正文/原文件行）；信任按 `tierOf` | `influences` 6/6（无理论引用记录）；`counterfactual` 6/6（未选行动未测）；`when_better` 多数；`decided_at` 多数；`outcome` 不能写成决定级因果；VB6/Maria 不能补成 human |
| ui-design 8 案例 | `question_keys`（`panel.nav_model`/`current_state`/`tokens`/`review_coverage`，sidecar 推断+逐字 quote）；`anchors`（正文行）；新式快照（侧栏+`audit/dash-light.json`/`sample-light.json`） | `decisions`（旧案例 0 决定，sidecar 不允许加决定）；`options`/`alternatives`/`influences`/`outcome`/`counterfactual` 作者明示；「第二轮已好转」；把审计数字当本轮效果 |

**小试点（4–6 条；先补能补的，其余显示未记录）**：
1. 4 条旧决策：补 `question_key`+`choice`/`why`+2 条 `options`+诚实的 `influences`（constraint/framing）+ anchors（recall 决定至少指 `recall.js#L52`、`tools.js#L45`、`web.js#L600`）+ 2 条 `alternatives`；**不写** `decisive`/`outcome`/`decided_at`；正文不重写。
2. 迁移 4 案例 sidecar：4 个 `migration.*` key + 6 条决定的 `options`/`alternatives`（`inferred:true`+逐字 quote）+ anchors；不写 `influences`。
3. ui-design 3–4 案例 sidecar：侧栏/Carbon（`panel.nav_model`/`current_state`）、GOVUK/USWDS（`panel.tokens`）、启发式（`panel.review_coverage`）+ anchors；不造 `decisions`。
4. 冻结 1 个新式案例：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` + 其引用的 `audit/*.json` → `<lib>/cases/<c-…>/`（`assets/src/`，draft，剥旧 `verified` 的 `/home/...`；`snapshot.fingerprint` 实算）；不改原文件。
5. 可选：P5 做面板时若出现真实决定，在决定当时写 1 条新 Decision（`influences`/`alternatives` 按实际记录；无反事实/outcome 就留空）。
- 试点后重测就绪度；若 T05–T08 仍无同 key 证据/锚点/冻结案例：H2 记「未判定」，**先不做**备选/更好/关系页；不自动补推断、不把「未记录」补成结论。

## 5. 面板走查（H4）

- **人**：2–3 名独立评审者，至少 1 名「新人」（未参与本轮实现）；面板实现者与 P6 任务作者不只当唯一评审；先独立完成 W1–W8、不互看，再合并。
- **任务**：`eval/tasks.md` §3 的 W1–W8（第一屏三类/当前态、找方法、找决策依据与 role、找同问题备选、理论被当约束、案例信任与代价、未记录/边界、面板→会话再进入）；与 P5 的走查任务合并，若 P5 定稿不同以 P5 为准并保留这些观察点。
- **记录**：`清楚/找到/没找到/误解` + 操作路径 + 耗时 + 原话 + 是否靠猜/靠颜色 + 是否明说「未记录」；按 `run-template.md` §8；**不记分数/排名/验收报告**。
- **盲评/分开记录**：评审者走查前不看期望/设计说明；先各自记录再讨论；合并时保留分歧与「一人找到、两人没找到」的题。
- **与「审计全绿但人评差」对照**：同时记录测试/`cobweb_check`/对比度/四状态/键盘结果（若已跑）；若全绿而 W1/W3/W4/W7 仍「找不到/误解」，写进结论边界（不是验收失败），不拿全绿掩盖。对照 `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md#L18-L26`、`案例-启发式评估覆盖不足.md#L18`、`#L29`（单人 20–51% 是论文数字，不是本项目实测）。
- **量不到**：长期使用、审美、真实任务完成率、跨项目可迁移性——写进结论边界，不假装量到。

## 6. 落地顺序、回滚与砍项

0. **冻结**：本文件 + `tasks.md` + 止损线 + 期望（记 hash）；复制 P4 前插件与项目副本；写 manifest。**先做完再改工具**。
1. **基线组**：P4 前跑 T01–T12（副本；旧 10 工具/旧 skill；无 sidecar/迁移）；记录原始答案/引用/token/工具调用/时间/矛盾/诚实未记录。若 P4 已落地且无冻结副本：记「基线不可复现」，不拿新工具冒充当基线。
2. **数据小试点**：按 §4 补 4 决策 + sidecar + 冻结 1 案例；只跑结构检查（`cobweb_check`/`case check`/`/cobweb lint`），核对旧案例 12 个与 4 决策正文未被改（哈希/清单）；重测就绪度；**不自动推断/不补 `decisive`/`outcome`**；`anchors`/`paths` 不得指向 `docs/plans/`（评测副本会删它）。
3. **P4 + 网络组**：4 工具、锁/冲突、别名/退役、skill；同任务同副本重置；盲评；按 H1–H3 止损线决定 P5 做哪些视图（**先决定、再建面板**）；P4 加 `cobweb_show` 后处理「3 个工具」旧决定（新决定/更新，不静默落后）。
4. **P5 面板**：先项目/案例/理论/检索（原生 React、删 iframe），后关系页；W1–W8 走查；按 H4 线砍/修；**先改 IA/文案/当前态，不先加图**。
5. **收尾**：`/okf/dash` iframe 退役评估、别名退役、`/blueprint lint`、skill/README 更新；未决项与「量不到」写清；不设验收门。

**回滚与砍项**：
- 快照副本 + manifest 是回滚基础（无 git）；任何一步失败先恢复副本，不删真实数据。
- **先砍**：关系页/全局图、`cobweb_link`（本就不做）、`outcome/review` 强字段、自动对照/排名、「更好」措辞、反事实/决定性突出展示、备选并排；**不砍**：项目 `cobweb/`、只读案例、项目默认入口、OKF 库、基础检索、信任层、未记录显示。
- 砍 = 隐藏视图/不做功能/不强制字段；**不删数据、不改 schema、不删 API**（可留接口但面板不展示）；被砍项保留记录，后续可复测。
- 回滚触发示例：迁移后旧数据 check 出 FAIL、P4 写坏旧案例/库、面板走查出现「全绿但首屏分不清」未修、实验改到真实仓库——立即停、恢复副本、重测后再继续。
- 原始数据：`docs/plans/eval/runs/<baseline|network|walkthrough>-<date>/`（模板 `eval/run-template.md`、`eval/runs/README.md`）；只追加；敏感信息脱敏；大文件另存并记摘要。

## 7. 风险（诚实列出）

1. **任务集偏差**：12 题由读过方案的人写，可能偏向新设计；缓解：负例 T03/T04/T12、最小集、跑前让未读方案的 agent 做可答性检查、保留并报告网络组失败的题、不因结果改题。
2. **同一模型先验/出题答题偏差**：库条目多为论文先验，基线模型本就「知道」；答者若看到 `docs/plans/` 或期望就污染；缓解：删 `docs/plans/`、grep 确认、独立答题/盲评、不把「模型本来就知道」记成网络效果。
3. **模型/环境漂移**：同模型不同 route/版本、温度、DSH 版本会改结果；缓解：记录 manifest、B/N 同窗口、打乱顺序、异常重跑两臂；若中途换模型，旧结果作废。
4. **样本小、非统计**：12 题/4 决策/6 案例决定/2 未核实；`3/4`、`2/3` 只是砍项触发线；不报显著性、不说「证明」；结论只覆盖这些任务与当前库。
5. **数据少/无记录**：无 counterfactual/outcome，H1 翻转与 H2「更好」**无法**从旧数据成立；H1 只能测约束/不夸大；缺的字段保持未记录；不自动推断、不为了面板好看编数据。
6. **基线公平性与可复现性**：P4 后旧工具消失；skill/工具描述差异与数据迁移混在一起，无法单独归因；基线有直接读文件能力；若基线跑晚/数据已变则失效；可选 N-tools 臂分离，但成本高；无 git 用副本摘要防漂移。
7. **判读偏差**：判读者可能知道设计意图；缓解：盲组、预写 E、两判读/分歧记录、允许等价正确解、不逐字匹配、不合成总分。
8. **面板走查偏差**：2–3 人、样本小、熟悉度/顺序/锚定效应；作者自评会偏；先独立后合并；只记录观察，不把「审计全绿」当 H4 成功；审美/长期使用量不到。
9. **H1 归因混淆**：「项目约束改变选择」与「理论先验改变选择」必须分开记；只靠项目决定的改变不算 H1-理论；`influences` role 由作者/迁移者标注，可能有自证偏差；反事实缺失时不能称 decisive。
10. **写实验污染与隐私**：T11/T12 会写；只在副本跑，跑后核对真实仓库/库；旧案例 `verified.evidence` 含 `/home/...`，冻结/分享前剥除；`runs/` 脱敏；`runs/` 不放整库/大缓存。
11. **时间/预算**：24+ 个会话（12×2）加走查；预算不足时按最小集 8 题，其余未跑不推断；重复实验可选（2–3 次）用于看稳定性，单次结果记「单次」限制。
12. **活动日志边界**：直接读文件不进 activity，N 的 activity 不能与 B 比；「查阅」不等于「采纳」；采纳只看 `influences`；不把 activity 次数当效果。

## 8. 查库记录（性质区分：论文先验 vs 上一轮实测 vs 案例）

- **论文先验/档案（不是本项目实测；只作方法旁证，不规定本方案）**：`agent-engineering/facts/记忆评估两途径.md`（直接评估 vs 任务间接评估→数据就绪度直接计数 + 任务评测分开）；`agent-engineering/facts/agent-评测即-POMDP.md`（交互式评测=POMDP→同环境/同观测/重置状态）；`agent-engineering/facts/评测应超性能指标.md`（评测不止性能→正确性/引用/诚实/矛盾多维，不只看 token）；`agent-engineering/facts/记忆决定-agent-能力.md`（记忆影响能力，仅旁证）；`agent-engineering/facts/基准设计的两难.md`（难且可验证）；`agent-engineering/facts/非执行评估的偏差.md`（单一解会错罚其他正确解→允许等价正确解）；`agent-engineering/constraints/rationale-标注成本高.md`（不强制填满/标注成本高）；`agent-engineering/procedures/多层摘要供上下文.md`（RAPTOR 分层摘要，支持方向但不是本项目的许可）；`agent-workflow/procedures/可复现运行日志.md`、`运行时日志与追溯.md`、`实验评估日志.md`（记录每次运行+配置+来源以便复现/比较→manifest/原始记录）；`agent-workflow/procedures/消融实验评估设计.md`、`受控实验隔离冲突.md`、`重放对照比较.md`（对照/消融/同检查点同设置→基线/网络控制与可选 N-tools 臂）；`agent-workflow/constraints/可审计决策记录要求.md`（记录 what+why，不证明记录有效）；`agent-workflow/procedures/反事实评估未选行动.md`（未选行动缺结果→无 counterfactual 不称 decisive、无 outcome 不说更好）；`agent-workflow/decisions/决定性错误判定.md`（反事实成功才算决定性错误；仅类比）；`agent-workflow/constraints/上下文压缩不改善决策可靠性.md`（压缩不系统提升决策可靠性→只支持「不夸大」，不直接禁止摘要）；`agent-workflow/facts/输出-token-主导解码成本.md`（成本旁证）；`agent-engineering/facts/长上下文代价高.md`、`长上下文利用不足.md`、`RAG-省成本.md`、`agent-workflow/procedures/记忆放置与收益.md`（全量注入/地图的旁证，非硬约束）；`agent-workflow/constraints/手工提示记忆机制不可靠.md`（支持校验进工具，不是 200 token 的直接依据）；`agent-workflow/facts/LLM-自校验不可靠.md`、`LLM自验证缺口.md`、`agent-workflow/constraints/晋升需配降级与人工审查.md`、`decisions/自主权按证据授予.md`（人确认旁证）与反例 `agent-workflow/procedures/自验证后提交并推进课程.md`（Voyager 自验证，具身程序任务）；`ui-design/facts/启发式评估用少量专家覆盖多数问题.md`（20–51% 的论文先验）、`ui-design/decisions/界面质量用自动指标加人评审双轨.md`（自动/人评双轨、不合并分数）。
- **上一轮项目实测（旁证，不是本轮面板/网络测试）**：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（`internal`，`human-reviewed`；sources 指向 `/home/lime/okf-lib/runs/2026-12-10-ui-remake/` 与本插件 `audit/*.json`；44/80 节点、零失败、四状态 4/4、590 测试、30/23 条发现、6 卡+5 折叠、0 视图/0 当前态、用户判差强人意）。
- **OSS/论文案例（人确认，但不是本项目实测）**：`ui-design/cases/` 的 `案例-启发式评估覆盖不足.md`（Nielsen & Molich，20–51%）、`案例-仪表盘设计模式语料.md`（144 仪表盘/42 模式/6 体裁；单页 61%、分层 49%、overflow 打断比较）、`案例-Carbon-SideNav-当前页与折叠.md`（当前态一布尔、折叠 tabIndex=-1、悬停 100ms）、`案例-GOVUK-功能色令牌迁移.md`（17 个 Sass 变量、语义角色+自定义属性、编译期报错）、`案例-USWDS-现代Sass与令牌化.md`（令牌一等公民、@import 下线、令牌与组件同动易漏检）；`agent-workflow/cases/` 的 GitHub（原地逐组件/行为波次、135 发布、约 12 万美元、83.2 万行）、Java（时间胶囊/可验证基线、假绿、告警 0）、VB6（单次生成、70%/高 47%、50.29 美元；**unverified**）、Maria（临床 HITL，**unverified**，非迁移同问题）。
- **库里无关（不要写成「库里要求」）**：预注册、止损线、盲评、任务集本身、B/N 组设计、W1–W8 走查任务、H1–H4 定义、数据就绪度口径、砍项顺序、`decisive` 的字段规则、`refs`≠`influences` 的契约、`basis`/`annotations` 的 schema；库里没有「预注册/止损/盲评」条目；`反事实评估未选行动` 不证明反事实字段有效；`上下文压缩不改善决策可靠性` 不直接禁止自动摘要；`ui-design` 8 案例 0 决定，无作者明示的备选/影响/结果；旧 4 决策的 `refs` 不是影响证据。
- **锚点与实测**：行号在 2026-12-19 用 `read`/`grep` 核对；`cobweb` 25 概念、`checkWeb` `ok:true` 0 issues、旧 12 案例 `validateCase` 0 issues、`tierOf` 10/2、检索评测 26/36 feasible 为本次只读实测；P2/P3 迁移后行号可能漂移，判读前复核（`eval/tasks.md` §4）。
