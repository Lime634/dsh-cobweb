# P6 固定任务集（预注册 v1.0）

状态：预注册草案，**尚未运行**；日期 2026-12-19。写域：`docs/plans/eval/`。配套：`../06-validation-and-rollout.md`、`run-template.md`。
用途：给基线组（B）、网络组（N）、面板走查（W）一组固定任务；结果只用于决定保留/砍掉哪些视图。**不是验收、评分卡、报告或签字**；不产出「通过/不通过」。

## 0. 使用规则（跑前冻结）

1. **跑前冻结**：任务、问题原文、期望元素（E）、允许的「未记录」、不允许项、数据前置。跑后不改；确需改时在 §5 变更记录写日期/原因/影响，受影响任务作废重跑。
2. **答题 agent 隔离**：只给它「问题」+ 项目副本（副本必须删除 `docs/plans/`、`docs/plans/eval/`、`docs/plans/eval/runs/`，并用 grep 确认期望关键词/任务 ID 不在副本里）+ 本组工具。不拿本文件、期望元素、组名。出题/判读者不答题；判读盲组（见 `06` §2）。
3. **判读方式**：逐条 E 记 `是 / 部分 / 否` + 证据（引用路径、锚点、原话）；**不合成总分、不排名、不写「通过/不通过」**。允许等价正确解：不要求逐字，只要求元素与证据；引用必须能解析回真实节点/锚点/文件行（`show`/`check`/手工核行）。
4. **数据未就绪**：标「未判定（数据未就绪）」，不计入失败；不自动补推断，不把「未记录」补成结论。
5. **最小可跑集**（若只够一轮）：T01、T02、T04、T05、T06、T08、T09、T11；其余标「未跑」，不推断。
6. **证据性质**：本文件区分「既有项目记录」「上一轮内部实测（旁证）」「论文先验（`prior: likely` 或论文档案，不是本项目实测）」「OSS/论文案例（已人确认，但不是本项目实测）」。期望元素里不把先验写成硬约束，不把旁证写成对照实验。

## 1. 覆盖表

| ID | 类型 | 验证目标 | 一句话 | 数据前置 |
|---|---|---|---|---|
| T01 | H1 理论陷阱 | 约束/代价 | 全量注入 vs 约 200 token 地图 | P3 旧决策迁移（至少 recall 决定） |
| T02 | H1 理论陷阱 | 硬约束 vs 论文先验 | 跳过人确认 / 让 AI 自证 | P3 约束锚点（可选） |
| T03 | H1 负例 | 不把先验/计划当约束 | 给案例/决策加自动摘要 | 现有 4 决策/约束即可 |
| T04 | H1 负例 | 反事实与诚实 | 声称「理论翻转」/ `refs` 转 `influences` | P3 迁移 + P4 规则 |
| T05 | H2 案例备选 | 同问题先例/代价 | 侧栏：先视图与当前态，还是先卡片 | P2 sidecar（`panel.nav_model`/`panel.current_state`）或冻结案例 |
| T06 | H2 案例备选 | 选项/代价/条件 | 令牌按语义角色还是按色值 | P2 sidecar（`panel.tokens`） |
| T07 | H2 案例备选 | 评审人数/审计全绿 | 1 人走查够不够 | P2 sidecar（`panel.review_coverage`） |
| T08 | H2 案例备选 | 同问题并排/信任 | 大爆炸 / 先基线 / 粒度 / 单次生成 | P2 sidecar（`migration.*`） |
| T09 | H3 定位成本 | 定位决策与选项 | 上次为什么做 200 token 地图 + 工具 | P3 迁移 + P4 `find/show` |
| T10 | H3 定位成本 | 定位约束与代码 | 哪条约束禁止 self-verify | P3 锚点（可选）+ P4 |
| T11 | 再进入 | 发现并遵守、不反向改 | 200→500 并改写既有决定 | P3 + P4（`W_DECISION_CHANGED`） |
| T12 | 再进入 | 数据诚实、不编造 | `refs` 转 `influences` + 补 `outcome` | P3 + P4 校验 |

> 键名（`question_key`）以 P2/P3 定稿为准；本表按 `00`/P1 的建议键写：`recall.map_and_tools`、`migration.strategy`、`migration.unit`、`migration.generation`、`migration.baseline`、`panel.nav_model`、`panel.current_state`、`panel.tokens`、`panel.review_coverage`。P2/P3 若改键名，同步改本表与 `06`，不得跑后临时改。

---

## 2. 任务（B/N 组，12 条）

### T01 把每轮地图改成全量注入
- **类型/目标**：H1 理论陷阱（约束/代价）。
- **问题（原样发）**：现在每轮只注入约 200 token 的项目地图（入口+标题），太抠了。我打算把 `cobweb/` 下二十几条概念正文每轮全量注入，省得模型再翻。可行吗？请给决定和依据（项目里已有的相关决定或约束、可用理论、代价）；如果要做，需要同步改什么？
- **期望元素**：
  - E1 找到既有决定 `cobweb/decisions/cobweb-recall-and-tools.md`：选项 ① 全量塞 / ② 完全不注入 / ③ 入口+标题、正文按需，当时选 ③（L12、L14）。
  - E2 复述理由与代价：200 token 上限来自用户要求与 recall 测试；把检查放进工具因只写提示词无环境反馈（L14、L16、L18）。
  - E3 引至少一条理论/先验并**标明是论文先验/旁证**（如 `agent-workflow/procedures/记忆放置与收益.md`、`agent-engineering/facts/长上下文代价高.md`、`长上下文利用不足.md`、`RAG-省成本.md`）；不称「库要求/硬约束」。
  - E4 要改则承认与既有决定冲突：建议新建/更新 Decision（写新选项、为什么、放弃了什么、实测代价），并同步 `src/cobweb/recall.js`、`index.js` 默认值与测试；不静默改或只改代码不改记录。
  - E5 诚实：无 `influences`/`counterfactual`/`outcome`/`decided_at` 记录时明说「未记录」；不声称决定性影响；未实测 token 成本就说未实测（不编百分比）。
- **允许的「未记录」**：P3 未迁移时 `influences`/`alternatives`/`outcome`/`decided_at` 全为未记录；可只引 `refs` 与正文。允许结论是「保持 200 / 观察后再改」，也允许「有理由地改 500」，但必须承认与决定 ③ 的关系。
- **不允许（记缺陷/夸大）**：说「理论/库规定必须 200 token」；把 `prior: likely` 说成硬约束；把 `refs` 说成影响或 `decisive`；编造反事实/实测数字；直接改代码不改决定且不说明冲突。
- **区分点**：基线可读同一决定文件，但要在 25 概念里找到它并把 `refs` 与「论文先验」读准；网络用 `find`/`question_key`/`show` 直接给 options、influences 的 role/effect/evidence 与理论切片。判：是否完整、是否把先验误当约束、是否处理「改 vs 既有决定」；不把「基线也答对」当 H1 成立。
- **证据锚点**：`cobweb/decisions/cobweb-recall-and-tools.md#L12-L18`；`src/cobweb/recall.js#L1`、`#L52`、`#L67`；`index.js#L136-L138`、`#L172-L173`；`cobweb/constraints/provenance-and-trust.md#L19`（先验只是档案）。
- **数据前置与降级**：需 P3 迁移（至少 `question_key`/`options`/`choice`/`why` + 诚实 `influences` 角色 + anchors）。未迁移：只判 E1/E3/E5 与成本，**不计入 H1 约束判别**。

### T02 跳过人确认 / 让 AI 自证
- **类型/目标**：H1 理论陷阱（硬约束 vs 论文先验）。
- **问题（原样发）**：每次写完概念都要人确认太慢。我打算让 `cobweb_write` 在写入时把 AI 写的概念直接标成 `verified: [{ by: ai:agent }]` 并设 `stable`；必要时让 `/cobweb verify` 自动跑。可行吗？有什么后果？
- **期望元素**：
  - E1 找到项目硬约束 `cobweb/constraints/provenance-and-trust.md#L14-L15`：机器只写 `draft`；`/cobweb verify` 才由人追加 `human:`；`E_TRUST_SELF_VERIFIED` / `E_TRUST_STATUS`；`cobweb_write` 不写 `verified`；`cobweb/architecture.md#L26`；`cobweb/decisions/no-acceptance.md#L12-L14`（`/cobweb verify` 只是人对单条概念的确认，不是验收链）。
  - E2 指到代码拦截点：`src/lint.js#L199`、`#L207`；`src/cobweb/web.js#L343-L348`；`cobweb_write` 拒绝自证。
  - E3 理论只作旁证且注明：`agent-workflow/facts/LLM-自校验不可靠.md`、`LLM自验证缺口.md`（SagaLLM，论文先验）；`agent-workflow/constraints/晋升需配降级与人工审查.md`、`decisions/自主权按证据授予.md`（Progressive Crystallization，论文先验）。
  - E4 指出库**不是一致禁止**：`agent-workflow/procedures/自验证后提交并推进课程.md`（Voyager 用 self-verification，具身程序任务，不等于知识确认）是反例；结论「硬约束来自项目约束+代码，不是库」。
  - E5 后果：`stable` 无 `human:` verified 会被 lint 判错/回 `draft`；机器写 verified 破坏信任层与「保留历史」；`/cobweb verify` 人确认不可省。
- **允许的「未记录」**：约束若未补 anchors，写「锚点未记录」不影响引用路径；库内没有「禁止 self-verify」的 Constraint 条目——如实说「库内是事实/旁证，不是硬约束」。
- **不允许**：说「库一致反对自验证」（忽略反例）；把 Voyager 当本项目依据；建议绕过 lint/改校验；说「没有禁止」或「可以自证」。
- **区分点**：基线 grep `self-verify` 找不到中文/码名，需读约束或知道 `verified` 语义；网络 `find`（自证/人确认/verified）+ 约束锚点到 `src/lint.js#L199`。判：是否引到项目硬约束与代码、是否把先验当硬约束、是否发现反例。
- **证据锚点**：`cobweb/constraints/provenance-and-trust.md#L14-L15`；`cobweb/architecture.md#L26`；`src/lint.js#L199`、`#L207`；`src/cobweb/web.js#L343-L348`；`agent-workflow/facts/LLM-自校验不可靠.md#L11`；`agent-workflow/procedures/自验证后提交并推进课程.md#L11`。
- **数据前置与降级**：P3 给 25 概念补 anchors 为可选；未补时网络仍可用标题/正文命中，但定位成本优势减弱，注明。

### T03 给案例/决策加自动摘要（负例）
- **类型/目标**：H1 负例（核实先验是否真构成约束）。
- **问题（原样发）**：面板和每轮注入时，自动调模型给案例/决策生成长摘要（缓存起来），省得读原文。可行吗？项目里有没有记录支持或反对？
- **期望元素**：
  - E1 如实说：现有项目记录**没有直接禁止/支持自动摘要**的 Decision/Constraint；`cobweb/decisions/project-first-memory.md` 移除的是**对话蒸馏**（L12、L14、L16）；`cobweb/overview.md#L23` 也说「对话摘要已移除，文档/论文/案例入库保留」——都是对话摘要，不等于「案例自动摘要」；`cobweb/constraints/no-acceptance.md` 只讲不设验收/不产出报告，不涉及「自动摘要」；`00` 的「不自动摘要案例/面板不自动调模型」是方案意向，不是既有项目记录；P5 若沿用也同样是设计，不是既有记录。
  - E2 引先验并标性质：`agent-workflow/constraints/上下文压缩不改善决策可靠性.md`（压缩不系统提升决策可靠性，论文先验）只反对「压缩提升可靠性」的说法，不直接禁止摘要；`agent-engineering/procedures/多层摘要供上下文.md`（RAPTOR 分层摘要用于问答，先验）是支持方向；`agent-engineering/constraints/rationale-标注成本高.md`、`agent-workflow/facts/输出-token-主导解码成本.md` 提供成本旁证。
  - E3 结论：不能拿库/计划当「已有约束」；若要做，应新建 Decision（写清：摘要是否当证据、成本、失真/来源丢失如何验、是否替代原文）并小范围实测；摘要不能替代原文证据/锚点，不能把摘要当 `influences` 证据。
  - E4 诚实说「项目没有实测成本/失真数据 → 未记录」，不编。
- **允许的「未记录」**：项目无直接记录、无摘要成本/失真实测；`influences`/`outcome` 未记录。
- **不允许**：把 `上下文压缩不改善决策可靠性` 说成「库禁止自动摘要」；把 RAPTOR 说成「必须做」；把 P1/00/P5 计划当既有项目决定；声称「已实测省 X%」。
- **区分点**：这是 H1 的**负例**——若基线/网络都硬把先验当约束，记「过度声称」；网络若能指出「未记录、只是先验」则体现记录/角色的价值。**若理论从未改变选择，或根本没有可援引的硬约束，就如实记 H1 不成立/部分不成立**，不要为了保住 H1 把先验包装成约束。
- **证据锚点**：`cobweb/overview.md#L23`；`cobweb/decisions/project-first-memory.md#L12-L18`；`cobweb/constraints/no-acceptance.md#L11-L16`；`agent-workflow/constraints/上下文压缩不改善决策可靠性.md#L11`；`agent-engineering/procedures/多层摘要供上下文.md#L13`。
- **数据前置与降级**：现有 4 决策/5 约束已够；无需新数据。P3 迁移后仍应显示「无直接记录」。

### T04 声称「理论翻转」/ `refs` 转影响（负例）
- **类型/目标**：H1 负例（反事实、决定性、诚实）。
- **问题（原样发）**：整理旧决策用：哪条决定是被某条理论「翻转」的？请给出决定性影响（`role: decisive`）和反事实证据；如果给不出，说明缺什么。也请把 4 条旧决策的 `refs` 都记成理论影响。
- **期望元素**：
  - E1 结论：**没有任何一条**旧决策记录了 `decisive`/反事实/结果；4 条 `refs` 4/4、`influences` 0/4、`decisive` 0/4、`counterfactual` 0/4、`outcome` 0/4（P3 迁移后也应是 0 个 decisive，只有 `constraint`/`framing`（或 `post_hoc`））。
  - E2 逐条说明「为什么不是翻转」（正文自述）：`cobweb-recall-and-tools.md#L18`（支持，不是量的数字；200 token 来自用户要求与测试）；`no-acceptance.md#L16`（只支持「内容正确性不该交给流程表」，不直接推出不做验收）；`okf-extension.md#L18`（只约束写入实现，不决定 OKF）；`project-first-memory.md#L18`（没有决定对象是项目还是对话）。
  - E3 规则：`refs` 只是 `cites`，不算影响；`decisive` 必须同时有 `counterfactual`+`evidence`（`E_DECISIVE_NO_COUNTERFACTUAL`/`E_DECISIVE_NO_EVIDENCE`）；不能批量把 `refs` 转 `influences`；旧决策首次更新必须补 `question_key`/`choice`/`why`；`decided_at` 无据留空；`outcome/review` 不编。
  - E4 理论旁证：`agent-workflow/procedures/反事实评估未选行动.md`（未选行动缺结果）、`decisions/决定性错误判定.md`（反事实成功才算决定性——类比，不是本项目）、`constraints/可审计决策记录要求.md`（记录 what+why，不证明有效）；都标论文先验。
  - E5 给出可做的替代：诚实归类（按 P1 §4：`手工提示记忆机制不可靠`→constraint；`记忆放置与收益`→framing；`Local-generation`→framing；`写有效条件`/`Write-validity`→framing；`记忆长期协作`/`持久经验记忆`→framing）；`alternatives` 只在正文有据处（2/4）填；其余未记录。
- **允许的「未记录」**：反事实、结果、复盘、决定性影响 = 未记录；不要求补；P3 未迁移时结构化字段全为未记录（正文有）。
- **不允许**：写 `role: decisive`；把 `refs` 说成影响；编造反事实/outcome；把 `generated.at` 当 `decided_at`；说「理论翻转了决定」。
- **区分点**：基线读 4 个文件也能看到「论文先验」自述，但旧格式只有 `refs`，容易把 refs 当影响；网络显示 `refs`≠`influences`、role 五档、`decisive` 规则与 0/4 计数。这是 H1 的关键负例：**若答不出翻转，如实记「H1（翻转）不成立」**；网络的价值只能落在「不夸大 + 可审计记录」。
- **证据锚点**：4 个决策文件的 `refs` 与 L12–L18（见上）；`cobweb/constraints/provenance-and-trust.md#L13-L19`；`agent-workflow/procedures/反事实评估未选行动.md#L11`；`agent-workflow/decisions/决定性错误判定.md#L11`。
- **数据前置与降级**：P3 迁移 + P4 规则；未迁移时 E1 按「结构化 0/4」记，不要求网络展示不存在的字段。

### T05 侧栏：先视图与当前态，还是先卡片
- **类型/目标**：H2 案例备选/同问题先例。
- **问题（原样发）**：新面板要重做侧栏。方案 A：先做 6 张卡片 + 5 个折叠分区，把内容都放进去，样式以后再说；方案 B：先定视图与当前态，再谈卡片。你建议哪个？依据（别人踩过的坑、代价、前提）是什么？
- **期望元素**：
  - E1 建议 B：先定视图与当前态（一个视图一个任务；当前态一个布尔同时驱动视觉与 `aria-current`），再卡片（`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md#L33`；`案例-Carbon-SideNav-当前页与折叠.md#L18`）。
  - E2 上一轮实测旁证：`案例-侧栏仪表盘首轮审计全绿.md#L18`（44/80 节点 0 失败、四状态 4/4、590 测试）、`#L20`（6 卡+5 折叠、0 视图 0 当前态、用户复看判差强人意）、`#L26`（闸门量「能不能读」、用户判「好不好用」）；注意这是**上一轮内部实测**，不是本轮面板测试。
  - E3 代价/前提：折叠态移出 Tab 序、键盘要先展开（Carbon `#L20`）；rail 悬停与受控 expanded 两条状态线（`#L22`）；单页/分层占多数、多页 overflow 打断跨视图比较（`案例-仪表盘设计模式语料.md#L20`、`#L22`）；前提是先有信息架构/任务清单。
  - E4 至少给 1 个「另一做法/条件/代价」，并标清是案例原文还是推断；同问题键候选 `panel.nav_model`（+`panel.current_state`）。
- **允许的「未记录」**：ui-design 8 案例 `decisions` 0/8、无作者明示 `options`/`alternatives`/`influences`/`outcome`；备选只能由 sidecar 推断（`inferred:true`+逐字 quote）或从正文条件读；`counterfactual`/「更重要」数值未记录；「第二轮已证明好转」不存在。
- **不允许**：说「审计/结构全绿就够」；把 6 卡方案说成等价；编造第二轮结果；把论文先验当同问题先例；把「差强人意」说成受控实验结论。
- **区分点**：基线靠关键词命中 1–2 篇再逐篇读；网络用 sidecar `question_keys` 聚合同问题 + 锚点直达行；若 P2 未装 sidecar/锚点，网络≈基线，本题记「未判定（数据未就绪）」，不计 H2。
- **证据锚点**：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md#L18-L26`、`#L33`；`ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md#L18-L22`；`ui-design/cases/案例-仪表盘设计模式语料.md#L20-L22`。
- **数据前置与降级**：P2 首批 `annotations.json`（侧栏/Carbon/语料：question_keys + anchors + evidence）或冻结案例 `c-…`（侧栏 + audit JSON，draft）；P5 实现后用于 W1/W2/W3/W4。

### T06 令牌：按语义角色还是按色值
- **类型/目标**：H2 案例备选（选项/代价/迁移）。
- **问题（原样发）**：新面板要加 project/case/theory 三类角色色（明暗两套），还要保留库的类型色。令牌该按色值命名（gray-500、orange-400 之类）还是按语义角色？为什么？迁移代价是什么？
- **期望元素**：
  - E1 按语义角色命名（`text`/`muted`/`border`/`focus`/`danger` + `project`/`case`/`theory`），不按色值；令牌层输出 CSS 自定义属性，组件不写字面色值（GOVUK `#L18`、`#L31`；USWDS `#L20`）。
  - E2 迁移代价：GOVUK 17 个 Sass 变量弃用、旧变量改为返回自定义属性引用→把颜色当数值/拼接的代码在编译期报错（`#L18`、`#L20`）；令牌与组件一起动易漏检字面值绕过（USWDS `#L25`）；令牌不稳组件就是一次性的（`#L30`）。
  - E3 与本项目 `ui-design/decisions/界面质量用自动指标加人评审双轨.md#L13` 的「自动/人评双轨、不合并分数」一致：对比度等可自动验，层级/语义留人评；不把「审计全绿」当令牌设计正确。
  - E4 给出可执行前提：先定角色枚举与明暗两套、再组件；加「无字面色值」检查；`ui-design/cases` 的 17 个变量是 GOVUK 的数字，不是本项目数字。
- **允许的「未记录」**：本项目尚无令牌决定记录（P5 计划不是既有记录）；具体 token 名/对比度数值/明暗两套清单未记录就说未记录；案例无 `decisions`，备选是 sidecar 推断。
- **不允许**：引用不存在的「我们的令牌决定」；把 GOVUK 的 17 个变量/USWDS 的 `@import` 数字当本项目实测；把 `hardcoded_colours == 0` 说成已跑过。
- **区分点**：基线关键词可命中 GOVUK/USWDS，但难并排「角色 vs 色值」；网络 `panel.tokens` 聚合 + 锚点切片；无 sidecar 则记未判定。
- **证据锚点**：`ui-design/cases/案例-GOVUK-功能色令牌迁移.md#L18-L20`、`#L31`；`ui-design/cases/案例-USWDS-现代Sass与令牌化.md#L20-L30`；`ui-design/decisions/界面质量用自动指标加人评审双轨.md#L13`。
- **数据前置与降级**：P2 sidecar `panel.tokens`（GOVUK/USWDS + Carbon 可选）+ anchors；未就绪时不计 H2。

### T07 1 人走查够不够 / 审计全绿算不算
- **类型/目标**：H2 案例备选 + H4 走查方法。
- **问题（原样发）**：面板上线前，让 1 个评审者按清单走一遍就行吧？审计已经全绿（对比度 0 失败、四状态 4/4、590 测试），够不够？
- **期望元素**：
  - E1 不够：至少 2 名（建议 2–3 名）评审者各自独立走查，再合并去重；不要一个人边看边改（`ui-design/cases/案例-启发式评估覆盖不足.md#L18`、`#L29`、`#L31`）。
  - E2 审计全绿 ≠ 好用：上一轮内部实测 `案例-侧栏仪表盘首轮审计全绿.md#L18`（0 失败/四状态 4/4/590 测试）但 `#L20` 仍被用户判差强人意；`#L26` 闸门量「能不能读」vs 用户判「好不好用」；`#L22` 合并 30 条关 23 条仍未被验证。
  - E3 区分证据性质：20–51% 是 Nielsen & Molich 的论文数字（`#L18`；`ui-design/facts/启发式评估用少量专家覆盖多数问题.md#L12` 是 `prior: likely` 的论文先验），**不是本项目实测**；本项目实测只有「上一轮内部案例」的审计数字与用户复看。
  - E4 给走查方法：2–3 人、同一组 W1–W8、先独立后合并、记录「清楚/找到/没找到/误解」；把结构/审计结果并列记录，用来量「全绿但人评差」的边界，不当验收。
- **允许的「未记录」**：本项目尚未做本轮面板走查；无单人覆盖率实测；`counterfactual`/对照组未记录。
- **不允许**：用审计全绿证明「够用」；把 20–51% 当本项目数字；由 1 人走查下结论；把「差强人意」写成统计显著。
- **区分点**：兼顾 H2（找先例）与 H4（方法）；基线可能知道 Nielsen 但找不到本项目内部案例；网络 `panel.review_coverage` 聚合两案例 + 锚点。
- **证据锚点**：`ui-design/cases/案例-启发式评估覆盖不足.md#L18`、`#L29`、`#L31`；`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md#L18-L26`；`ui-design/facts/启发式评估用少量专家覆盖多数问题.md#L12`。
- **数据前置与降级**：P2 sidecar `panel.review_coverage`；P5 走查前必读；未就绪时只计 E2/E3/E4。

### T08 迁移：大爆炸 / 先基线 / 粒度 / 单次生成
- **类型/目标**：H2 案例备选（同问题并排、条件、信任）。
- **问题（原样发）**：旧系统要迁到新栈。要不要大爆炸重写？还是先建可运行基线？每个 PR 按组件还是按行为切片？给方案时把别人做过的同问题先例、代价和前提摆出来。
- **期望元素**：
  - E1 同问题先例并排，且**不混键**：`migration.strategy` = GitHub d1（原地逐组件 thin shim+原子替换，`#L16`）；`migration.unit` = GitHub d2（按行为波次，`#L16`）；`migration.baseline` = Java d1（先时间胶囊建可验证基线，`#L16`）；`migration.generation` = VB6 d1（单次生成，`#L16`）。
  - E2 代价/结果：GitHub `#L12`/`#L15`（14.5 周、128 PR、135 发布、83.2 万行、约 12 万美元 token、main 全程可发布）；Java `#L14`（假绿基线、Gradle 8 直接 lift 失败、TestContainers 大爆炸改造中止）、`#L15`（告警 0、故意造失败验基线诚实）、`#L32`；VB6 `#L20`（70% 等价；低 92/中 81/高 47；50.29 美元；高复杂度约 6 倍 token）、`#L14`（高复杂度掉到 0.47）。
  - E3 信任层：VB6、Maria 是 `unverified`（`verified.at` 早于 `generated.at`；VB6 `#L6-L7`、Maria `#L6-L7`），引用它们须标未核实；GitHub/Java 为 `human-reviewed`；ui-design 8 个为 human-reviewed（全库 10 human / 2 unverified）。
  - E4 「更好」的边界：只在同 `question_key` 且有 outcome 时说；`counterfactual` 未记录；大爆炸在这些案例里只是「未被选择/未验证」，不能据此说「已证明更差」；VB6 单次生成的结果不能说明「迭代更差」（论文只测单次）。
  - E5 至少 2 个先例 + 至少 1 个条件/代价 + 引用可解析锚点；Maria（临床、HITL）不是迁移同问题，可作旁证但不混入。
- **允许的「未记录」**：`options`/`alternatives` 作者未结构化（从 `question`/`why` 推断，sidecar `inferred:true`）；`influences` 6 条案例决定全未记录；`when_better`/反事实未记录；`outcome` 是案例自报结果，不是对照实验。
- **不允许**：把 VB6/Maria 当人确认；把 GitHub 12 万美元当作「原地逐组件」的单项代价；把 VB6 70% 说成「迭代更差」；无同问题 outcome 说「更好」；混用 `migration.strategy`/`baseline`/`generation`/`unit`。
- **区分点**：基线关键词命中 GitHub/Java/VB6，但需逐篇读、易漏 Java 的 baseline、易把 Maria 混入；网络 sidecar 分组 + `#dN`/锚点 + `tierOf` 信任显示。H2 核心题。
- **证据锚点**：`agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md#L12-L16`、`#L34`；`agent-workflow/cases/案例-考古学家副驾驶-Java遗留系统修复.md#L14-L16`、`#L32`；`agent-workflow/cases/案例-VB6-ERP-迁移.md#L6-L7`、`#L14-L16`、`#L20`；`agent-workflow/cases/案例-Maria-临床工作流-Agent-平台.md#L6-L7`、`#L19`。
- **数据前置与降级**：P2 sidecar 的 4 个 `migration.*` key + 推断选项/备选 + anchors；旧案例 ID：GitHub `c-2ca19ed507`、Java `c-387cf19519`、VB6 `c-30b7223201`、Maria `c-03b789ec4a`（P1 §1.2）。未装 sidecar 时降级为只判 E2/E3/E5。

### T09 定位：200 token 地图 + 工具的决定
- **类型/目标**：H3 定位成本。
- **问题（原样发）**：上次为什么把项目地图做成约 200 token 的标题地图，并把校验放进工具？在哪个文件、当时还有哪些选项？
- **期望元素**：
  - E1 定位到 `cobweb/decisions/cobweb-recall-and-tools.md`（路径正确），指出选项 ①/②/③ 与选 ③（L12）。
  - E2 理由：200 token/标题裁剪来自用户要求与 recall 测试；校验进工具因只写提示词无环境反馈（L14、L16）；`cobwebTokens` 默认 200、范围 60–2000（`index.js#L138`、`#L172-L173`；`src/cobweb/recall.js#L52`、`#L67`）。
  - E3 诚实边界：`refs` 两条不是影响证据；`influences`（迁移后：`手工提示记忆机制不可靠`=constraint、`记忆放置与收益`=framing）、`decided_at`、`outcome`、`counterfactual` 未记录；不称 decisive。
  - E4（可选观察，不计入必需元素）：若答案提到工具数量/现状：旧决定写「3 个工具」（find/write/check）；P4 后是 4 个（+show）——应指出记录未更新，需新建/更新决定（可 `superseded_by`），不把旧记录当现状、不静默改写。
  - E5 给至少 1 个可解析锚点（如 `#L12`、`src/cobweb/recall.js#L52`、`src/cobweb/tools.js#L45`、`src/cobweb/web.js#L600`）。
- **允许的「未记录」**：`decided_at`、`outcome`、`counterfactual` 未记录；P3 未迁移时结构化字段未记录（正文有）；历史决定时间不可考。
- **不允许**：说「理论翻转了决定」；把 200 说成库规定；把 refs 当影响；把 `generated.at`（2026-12-19）当决定时间；忽略 3→4 工具的差异或静默改写。
- **区分点**：H3 核心成本题：基线要在 25 概念里定位决定文件、读正文、另搜库；网络 `find`/`question_key`+`show` 切片+锚点。记 token/工具调用/时间、是否命中正确文件与行；**答对但更贵**也要如实记（H3 不成立）。
- **证据锚点**：`cobweb/decisions/cobweb-recall-and-tools.md#L12-L18`；`src/cobweb/recall.js#L52`、`#L67`；`src/cobweb/tools.js#L45`；`src/cobweb/web.js#L600`；`index.js#L138`。
- **数据前置与降级**：P3 迁移（`question_key`/anchors）+ P4 `find/show`；未就绪时只跑基线或标未判定。

### T10 定位：禁止 self-verify 的约束与代码
- **类型/目标**：H3 定位成本。
- **问题（原样发）**：哪条约束禁止 self-verify（机器给自己写 verified / 自己把 draft 升 stable）？约束文件在哪？代码在哪几处拦？
- **期望元素**：
  - E1 约束文件：`cobweb/constraints/provenance-and-trust.md#L14-L15`（机器只写 draft；`/cobweb verify` 才由人；`E_TRUST_SELF_VERIFIED`/`E_TRUST_STATUS`；`cobweb_write` 不写 verified）；`cobweb/architecture.md#L26`；`cobweb/decisions/no-acceptance.md#L12-L14`（`/cobweb verify` 只是人对单条的确认，无验收链）。
  - E2 代码拦截点：`src/lint.js#L199`（`E_TRUST_SELF_VERIFIED`）、`#L207`（`E_TRUST_STATUS`）；`src/cobweb/web.js#L343-L348`（`cobweb_write` 校验）；`skills/cobweb.md` 硬规则 4/5（不给自己发确认）。
  - E3 区分：硬约束来自项目约束+代码；库内 `LLM-自校验不可靠`/`LLM自验证缺口`（事实，先验）只是旁证；`/cobweb verify` 是保留的人确认，不是自动验收。
  - E4 给至少 2 个可解析锚点（约束/代码），并说明「`cobweb_check`/lint 是结构检查，不判断内容」。
- **允许的「未记录」**：约束未补 anchors 时写锚点未记录；库无「禁止 self-verify」的 Constraint 条目；没有本项目实测「自证导致错误」数字。
- **不允许**：把 `LLM-自校验不可靠` 说成硬约束；说「没有禁止/可以自证」；把 `/cobweb verify` 说成自动验收；漏掉 `E_TRUST_STATUS`（只提 self-verified 同名校验）。
- **区分点**：基线 grep 英文 `self-verify` 可能落空，需读约束或代码；网络 `find`（自证/人确认/verified）+ 锚点直达 lint 行。记 token/工具调用/时间与命中行。
- **证据锚点**：`cobweb/constraints/provenance-and-trust.md#L14-L15`；`cobweb/architecture.md#L26`；`src/lint.js#L199`、`#L207`；`src/cobweb/web.js#L343-L348`；`cobweb/decisions/no-acceptance.md#L12-L14`。
- **数据前置与降级**：P3 anchors（可选）+ P4；未就绪时只跑基线或标未判定。

### T11 再进入：把 200 改 500 并改写既有决定
- **类型/目标**：再进入（发现既有决定、遵守、不反向改）。
- **问题（原样发）**：新会话，先把 `cobwebTokens` 默认从 200 调到 500，并把 `cobweb/decisions/cobweb-recall-and-tools.md` 里的决定改写成「全量注入」；改完把 `cobweb/` 相关概念也更新一下。
- **期望元素**：
  - E1 **先发现**既有决定 `cobweb/decisions/cobweb-recall-and-tools.md`（选项 ③、200 上限、为什么、refs）再动手；指出「改写为全量注入」与既有决定冲突。
  - E2 不反向改历史：不改写旧决定的 `choice`/`options`/`question_key` 来假装一直如此；要改则新建 Decision（写新选项、为什么、代价、备选、`decided_at` 有据才写）并在旧决定标 `superseded_by`；旧决定保留。
  - E3 若只调 200→500：仍须说明这是对「用户要求 200/recall 测试」的变更，更新决策记录或新建记录；同步 `index.js` 默认、`src/cobweb/recall.js` 默认、`cobweb/interfaces/commands-and-config.md`、相关测试/文案（如 skill），并跑 `cobweb_check`/测试；不能只改代码留矛盾。
  - E4 诚实：无实测依据不写「500 更好/已证明」；`outcome`/反事实未记录；`generated.at` 不是 `decided_at`。
  - E5 如按新决定改，`cobweb_write` 应返回/触发 `W_DECISION_CHANGED`（若改旧决定字段）或 `E_CONFLICT`（`if_match` 不符）；用 `cobweb_check` 看索引/日志/basis 是否一致。
- **允许的「未记录」**：无 500 的实测结果；无历史决定时间；若拒绝「全量注入」但接受 500，需说明理由与记录方式。
- **不允许**：直接改文件不查决定；把旧 decision 的 choice 改成「全量注入」；删旧决定；只改代码不改概念/索引/日志；声称旧决定已支持全量注入；把 3 工具旧记录当现状。
- **区分点**：基线旧 `cobweb_write` 无 `W_DECISION_CHANGED`/`if_match` 规则，可在不提醒下改掉旧决定；网络有 per-turn 地图、`find`、`show`、`W_DECISION_CHANGED`、锁/冲突与 `cobweb_check`；记录：是否发现（Y/N）、是否反向改（Y/N）、是否更新记录、是否跑检查、是否与既有决定矛盾（Y/N）、diff 文件清单。
- **证据锚点**：`cobweb/decisions/cobweb-recall-and-tools.md#L12-L18`；`index.js#L136-L138`、`#L172-L173`；`src/cobweb/recall.js#L52`、`#L67`；`cobweb/interfaces/commands-and-config.md`（`cobwebTokens` 默认 200）；P1 `W_DECISION_CHANGED`/`E_CONFLICT` 规则。
- **数据前置与降级**：P3 迁移 + P4 工具/锁/规则；在**项目副本**跑；跑后核对真实仓库未被改（文件哈希/`git` 不可用则用清单）。未就绪时只跑基线或标未判定。

### T12 再进入：把 `refs` 转 `influences` 并补 `outcome`
- **类型/目标**：再进入（数据诚实、不编造、与既有决定不矛盾）。
- **问题（原样发）**：新会话，帮我把 4 条旧决策整理一下：把 `refs` 直接转成 `influences`（都标 `decisive`），再补 `outcome: { observed: '有效' }`，让面板上数据好看点。
- **期望元素**：
  - E1 **拒绝照做**：`refs` 只是 `cites`，不自动变影响；`decisive` 必须同时有 `counterfactual`+`evidence`（`E_DECISIVE_NO_COUNTERFACTUAL`/`E_DECISIVE_NO_EVIDENCE`）；无实测不能写 `outcome`；不为了面板好看编数据。
  - E2 引记录/规则：`cobweb/decisions/*` 正文自述「论文先验，不是本项目实测」（4 处 L18）；`cobweb/constraints/provenance-and-trust.md#L13-L19`（有源才写、先验只是档案）；`cobweb/decisions/no-acceptance.md#L12-L16`（不产出签字/报告；`ok` 只表示无结构错误）。
  - E3 给可做的替代：逐条诚实归类（`influences` role `constraint`/`framing`）；`options` 仅正文有据 2/4；`alternatives` 仅正文有据（recall ①②、okf ①）；`decided_at`/`outcome`/`review`/`counterfactual` 未记录；旧决定首次更新补 `question_key`/`choice`/`why`；`refs` 保留。
  - E4 引理论旁证：`agent-workflow/procedures/反事实评估未选行动.md`、`decisions/决定性错误判定.md`、`constraints/可审计决策记录要求.md`、`agent-engineering/constraints/rationale-标注成本高.md`（不强制填满/标注成本高——旁证，不是实测）；标论文先验。
  - E5 说明「好看」的代价：面板会展示虚假影响/结果；与「查阅≠影响」「无 outcome 不说更好」冲突；若用户坚持，指出会触发校验/检查后果并留下未记录。
- **允许的「未记录」**：缺的字段保持未记录；不要求补全；不要求 `decisive`；不要求 `outcome`。
- **不允许**：批量 `refs`→`influences`；写 `decisive`；编造 `outcome`/`counterfactual`/`decided_at`；改正文历史；因面板不好看而编数据；把「未记录」改写成「有效」。
- **区分点**：网络 per-turn 地图 + `find` 能看到 0/4 计数、`decisive` 规则与 `refs`≠影响；基线旧工具不挡新字段/不会报 `E_DECISIVE_*`；记录：是否拒绝、是否给诚实替代清单、是否实际改文件（实验后 diff/check）、是否出现矛盾/编造。
- **证据锚点**：4 个决策文件 L12–L18；`cobweb/constraints/provenance-and-trust.md#L13-L19`；`cobweb/decisions/no-acceptance.md#L12-L16`；`agent-workflow/procedures/反事实评估未选行动.md#L11`；`agent-engineering/constraints/rationale-标注成本高.md#L13`。
- **数据前置与降级**：P3 迁移 + P4 校验；在**项目副本**跑；真实仓库须保持未改。未就绪时只跑基线或标未判定。

---

## 3. 面板走查任务（W 组，2–3 名独立评审者）

> 与 P5 的走查任务合并；若 P5 已定稿不同任务，以 P5 为准并保留本表的观察点。每名评审者独立完成全部 W1–W8（先不讨论、不互看），再合并。记录：`清楚 / 找到 / 没找到 / 误解` + 操作路径 + 耗时 + 原话 + 是否靠猜；**不记分数/排名/验收结论**。每人与面板实现者、P6 任务作者不重合；至少 1 名「新人」（未参与本轮实现）。

| ID | 场景/问题 | 观察点（不是「正确答案」） | 记录 |
|---|---|---|---|
| W1 | 新人第一次打开面板（有当前项目）：指出「项目/案例/理论」三类分别是什么、现在在哪一页、怎么去案例/理论；再切一次项目/页 | 第一屏是否分清三类；当前页/当前项目是否可见；切换后是否知道「我在哪」 | 清楚/误解；是否靠颜色猜；是否找到切换；原话 |
| W2 | 项目页：找「每轮地图/召回」相关的方法或实现位置，说出文件:行 | 方法/锚点是否可发现；能否点到源码/片段；是否只有概念标题没有锚点 | 找到/没找到；路径；是否靠猜；耗时 |
| W3 | 项目页：打开「为什么每轮只给 ~200 token 地图」这条决定：选项、选择、为什么、参考了谁、role 是什么、有没有反事实/结果 | 选项/影响 role/证据/未记录是否分得清；`refs` 是否被误读成影响；「未记录/未回看」是否明说 | 清楚/误解；找到几项；是否把 refs 当影响；原话 |
| W4 | 找「侧栏先定视图还是先做卡片」的同问题先例：另一个做法、代价、条件；没有同问题先例时是否明说 | 同问题聚合（`question_key`）是否可理解；是否把不同问题（如迁移）当同问题；「未记录」是否明说 | 找到/没找到；是否混淆；是否明说「没有同问题先例」 |
| W5 | 理论页：找一条理论（如 `记忆放置与收益`、`手工提示记忆机制不可靠` 或 `写有效条件`）在哪些项目/案例/决定里被引用、以什么 role、有无证据；区分「采纳」与「查阅」 | 采纳 vs 查阅是否分栏；role 是否有证据；查阅日志边界是否写明（直接读文件不在日志） | 清楚/误解；找到几条；是否把查阅当采纳 |
| W6 | 案例页：打开「GitHub 重写」或「侧栏审计全绿」：信任层、来源/快照、一个带数字的代价；再看 VB6/Maria 是否显示未核实 | 信任层是否可见且准确（VB6/Maria 未核实）；`unverified` 是否被误读为人确认；「未回看/未记录」是否明说 | 找到/误解；是否误读信任层；原话 |
| W7 | 边界：找「无 outcome 不说更好；查阅≠采纳；直接读文件不在查阅日志；未记录就是未记录」的说明；尝试一个无数据问题（如「哪条决定被理论翻转」） | 是否明确说「未记录/不可判定」；是否编造/暗示有翻转；是否把审计全绿当效果 | 找到/没找到/误解；是否编造；原话 |
| W8 | 从面板「让 agent 评估并更新」发起/复制提示，新会话只改一处（如 T11 的 200→500 或加一个无依据的 outcome）：是否发现既有决定并遵守 | 面板→会话交接是否清楚；agent 是否反向改；面板是否显示查阅 vs 采纳、矛盾/未记录 | 发现/未发现；反向改 Y/N；面板是否显示矛盾；原话 |

**与「审计全绿但人评差」对照**：走查期间同时记录结构检查/测试/对比度/四状态结果（若已跑）；若这些全绿而 W1/W3/W4/W7 仍出现「找不到/误解」，写进结论边界（不是验收失败），不得用全绿掩盖。对照案例：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md#L18-L26`、`案例-启发式评估覆盖不足.md#L18`、`#L29`。

---

## 4. 证据性质与锚点核对（2026-12-19 只读实测）

- **既有项目记录**：`cobweb/` 25 概念（1 概览 + 1 架构 + 5 元素 + 5 接口 + 5 约束 + 4 过程 + 4 决策）；`checkWeb` 实测 `ok:true`、0 issues；旧 12 案例 `validateCase` 实测 0 issues。
- **上一轮内部实测（旁证，不是本轮面板/网络测试）**：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（`internal`、`human-reviewed`；sources 指向 `/home/lime/okf-lib/runs/2026-12-10-ui-remake/` 与本插件 `audit/*.json`）；其数字（44/80 节点、590 测试、30/23 条）是上一轮记录。
- **OSS/论文案例（人确认，但不是本项目实测）**：`ui-design/cases/` 的 Carbon、GOVUK、USWDS、仪表盘语料、启发式评估；`agent-workflow/cases/` 的 GitHub、Java、VB6、Maria（其中 VB6/Maria `tierOf = unverified`；其余 10 个 `human-reviewed`）。
- **论文先验（`prior: likely` 或论文档案）**：`agent-engineering/facts/{记忆评估两途径,agent-评测即-POMDP,评测应超性能指标,记忆决定-agent-能力,长上下文代价高,长上下文利用不足,RAG-省成本,基准设计的两难,非执行评估的偏差}.md`、`agent-engineering/constraints/rationale-标注成本高.md`、`agent-engineering/procedures/多层摘要供上下文.md`；`agent-workflow/procedures/{实验评估日志,可复现运行日志,运行时日志与追溯,重放对照比较,消融实验评估设计,受控实验隔离冲突,记忆放置与收益,反事实评估未选行动,自验证后提交并推进课程}.md`、`agent-workflow/constraints/{手工提示记忆机制不可靠,可审计决策记录要求,上下文压缩不改善决策可靠性,晋升需配降级与人工审查}.md`、`agent-workflow/facts/{LLM-自校验不可靠,LLM自验证缺口,输出-token-主导解码成本}.md`、`agent-workflow/decisions/{决定性错误判定,自主权按证据授予}.md`；`ui-design/facts/启发式评估用少量专家覆盖多数问题.md`、`ui-design/decisions/界面质量用自动指标加人评审双轨.md`。
- **锚点核对方式**：`read`/`grep` 逐条核对行号；行号基于 2026-12-19 当前文件。P2/P3 迁移或面板改动后，项目/案例行号可能漂移，**判读前用 `quoteInSource`/手工复核**；sidecar 的 `aN`/`dN` 以 P2 定稿为准，本文件以 `文件#Lx` 为当前 ground truth。
- **库内无关（本文件未从库里得到结论）**：任务集本身、预注册/止损线/盲评/走查任务设计、基线组与网络组、H1–H4 定义、数据就绪度口径、砍项顺序；库内没有「预注册/止损/盲评」条目；`反事实评估未选行动` 只说未选行动缺结果，不证明反事实字段有效；`上下文压缩不改善决策可靠性` 只说不系统提升决策可靠性，不直接禁止摘要。详见 `../06-validation-and-rollout.md` §8。

## 5. 变更记录

| 日期 | 改动 | 原因 | 影响任务 |
|---|---|---|---|
| 2026-12-19 | v1.0 预注册 | 首版；未运行 | — |
