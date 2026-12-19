# 盲评运行记录（2026-12-19）

- 判读 agent：judge（独立新会话；未读 `/tmp/network-run`、`/tmp/baseline-run`、组别标签；未参与出题/答题/实现）。
- 输入：`docs/plans/eval/tasks.md` 期望元素、`06` 止损线、`/tmp/judge/A.md` 与 `B.md`（匿名答案）。**判读时不知道 A/B 身份**；报告里 A/B 保持匿名。
- 盲评后映射（**仅 lead/归档使用，不是判读依据**）：**A = 基线组**（旧快照 `/tmp/baseline-dsh-cobweb-20261219`，25 概念/4 决策/旧 10 工具/无 sidecar，答案 `runs/baseline-20261219/answers.md`）；**B = 网络组**（新快照 `/tmp/network-dsh-cobweb-20261219`，27 概念/5 决策/4 cobweb 工具/sidecar/新案例，答案 `runs/network-20261219/answers.md`）。
- 关键 H 判读（详见 `report.md`）：
  - H1-项目约束：差异化 0/4（两边都被既有决定/约束限定）；H1-理论：0/4 因理论改变选择 → **H1-理论不成立/未观察到**；无预注册夸大。建议砍「翻转/决定性」叙事，保留 `influences`/`refs`/理论检索/未记录。
  - H2：2/4 干净差分（T05 同问题键+新案例+44/80；T08 信任层+不排名）→ 边缘触线；保留但限「同 key 显式过滤+推断/声明分栏+不排名/不说更好」；「更好」措辞无 outcome 支撑。
  - H3：成本维度**未判定**（无 token/调用/墙钟）；引用两边 0 缺失、反向改/编造 0；T11/T12 为模拟再进入；不能判 ≥3/4。`if_match`/`E_CONFLICT`/`E_DECISIVE_NO_COUNTERFACTUAL` 有效；`W_DECISION_CHANGED` 仅 WARN、占位反事实/假 outcome 可过（工具只校形状）。
  - H4：未判定（真实 GUI 走查 W1–W8 未跑）。
- 盲评局限：12 题单次、同一模型先验、两臂快照/文档/测试/副本完整性不同（A 旧快照无 sidecar/新工具；B 缺 test/evals 导致 35 `E_PATH_MISSING`）、答案暴露方法线索、无真实 GUI/用户任务；结论只用于保留/砍视图，不是验收、不排名/不打分。
- 归档后修正：判读时看到的 `cobweb/constraints/provenance-and-trust.md` 曾因 lead 误把整文件当 body 写入而出现 frontmatter 重复；22:51 已修复并保留第 10 条「工具只校形状」；报告中的该文件行号以当时快照为准，现文件已不同。
- 事实/期望漂移提醒：实际迁移 role（okf=constraint；project-first/no-acceptance=post_hoc）与 tasks/06 期望 framing 不同；以迁移记录为准，不改回去。T03「不自动摘要」在当前 DESIGN/DETAIL 有设计句，旧快照没有；T06 的 `--sb-role-*` 新快照已实现。复跑前须统一快照/文档。
