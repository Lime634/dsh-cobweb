# 网络组运行记录（2026-12-19）

- 组别：网络组（N）。**不是验收/评分**；仅记录原始条件与答案，供盲评对照。
- 答题 agent：network-runner（独立新会话；未读期望/评测说明/基线答案；未参与实现/出题/判读）。
- 环境：`/tmp/network-dsh-cobweb-20261219`（2026-12-19 22:31 的当前实现快照：27 概念/5 决策/basis、4 工具+2 别名、`/okf/net`、旧 12 案例+annotations+新案例 `c-96d41f5cc9`）。为盲答，副本删除了 `docs/plans`、`docs/NETWORK.md`、`test/`、`evals/`；这导致副本内 35 个 `E_PATH_MISSING`（部分概念 paths 指向 `test/*`），写入虽成功但 `check` 的 `ok:false`——这是副本裁剪的已知偏差，不是真实仓库状态。
- 工具：实际使用 `cobweb_find`/`cobweb_show`/`cobweb_check`/`cobweb_write` + 别名 `scribe_ask`/`scribe_show`；T11/T12 在副本和隔离沙箱上做了写入/拒绝/冲突/取代探针。工具写入了真实用户 state（绑定副本根、activity）；答题后 lead 已把 live 绑定/registry 恢复为真实项目根并清理副本 root。
- 问题：`/tmp/eval-questions.md`（仅问题原文，T01–T12）。
- 产物：`answers.md`（T01–T12）、`tool-log.md`（关键工具调用）、`mutations.md`（副本改动/探针/恢复/状态副作用）。
- 答题时间：2026-12-19 22:31–22:41（Asia/Shanghai）。
- 已知偏差：T11 后副本项目概念 27→28、决策 5→6（新增 `2026-12-19-map-budget.md`）；全量正文 token 估算 31,289（`approxTokens`，无真实分词器）；T12 的“占位 counterfactual/outcome 可通过”仅在沙箱验证；真实 GUI 走查未跑。
