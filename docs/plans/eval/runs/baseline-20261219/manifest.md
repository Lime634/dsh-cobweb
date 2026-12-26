# 基线组运行记录（2026-12-19）

- 组别：基线（B）。**不是验收/评分**；仅记录原始条件与答案，供后续对照。
- 答题 agent：baseline-runner（独立新会话；未参与出题/实现/判读；未看 `docs/plans` 的期望元素与任务说明）。
- 环境：`/tmp/baseline-dsh-cobweb-20261219`（P4 网络改造前的插件副本，含旧 10 工具、旧 `cobweb/` 25 概念/4 决策、旧 `client.js`）；知识库 `/home/lime/okf-lib/packs`（当时尚未加 annotations；旧 12 案例可读）；问题 `/tmp/eval-questions.md`（仅问题原文）。
- 方法：直接读文件 + 只读 grep/node 统计；**未使用** `cobweb_*`/`scribe_*` 工具、未执行 `/cobweb`、未联网、未改副本/库/仓库。
- 题目：T01–T12 全部作答（答案见 `answers.md`，533 行）。
- 已知边界：此基线未使用旧插件工具，只读文件；比 P6 计划的“当前插件 + 直接读”更保守；T11/T12 只说明会怎么改，未实际写入。
- 答题时间：2026-12-19 21:52–22:00（Asia/Shanghai）；用量/耗时未记录（agent 未报）。
