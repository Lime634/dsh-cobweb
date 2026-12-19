# 决定（Decision）

* [为什么工具从 3 个变成 4 个（加 cobweb_show，不做 cobweb_link）](2026-12-19-tool-set.md) - find 只指路、切片用 show；cobweb_link 第一版不做，推断/个人边走 overlay；旧 3 工具记录是历史。
* [为什么每轮只给 ~200 token 地图 + 3 个工具](cobweb-recall-and-tools.md) - 标题地图按需读正文；把校验放进工具而不是只写提示词；子 agent 用定向提示。
* [为什么不做验收链](no-acceptance.md) - 不设计验收、报告、闸门、签字；把硬规则放进工具与测试，结构检查留在 cobweb_check/lint。
* [为什么保留 OKF v0.3 并扩展项目知识网](okf-extension.md) - 用 OKF 承载项目自述（cobweb/），扩展 paths/refs/tags，复用 bundle/lint/search，不另起格式。
* [为什么记忆对象是项目，不是对话](project-first-memory.md) - 把项目知识网当长期记忆；对话蒸馏移除，文档/论文入库保留；库仍作为“先有项目，再找案例”。
