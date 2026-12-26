---
type: Decision
title: 为什么不做验收链
description: 不设计验收、报告、闸门、签字；把硬规则放进工具与测试，结构检查留在 cobweb_check/lint。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:22:23.485Z" }
tags: [ decision, no-acceptance ]
paths: [ index.js, src/cobweb/tools.js, src/cobweb/web.js, src/tools/policy.js, docs/DETAIL.md ]
refs: [ agent-workflow/decisions/Local-generation.md ]
question_key: process.no_acceptance
choice: 不设计验收链
why: 个人项目不总需要验收标准，改一个字符串就交一堆报告是技术官僚主义；结构问题用工具顺手检查就够，判断类的事留给人看代码/读概念。这是本项目从自己的流程成本与前三代插件的流程教训得出的判断。
influences: [ { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/decisions/Local-generation.md", role: post_hoc, effect: 事后用来解释「验收表/签字不能证明内容正确」；不决定「不做验收」本身, evidence: 论文先验（摘要级）：一次写入只依赖模型看过的局部上下文，不等于全项目状态。决定本身来自对个人项目流程成本的判断与前三代插件教训；本条不声称因果, version: "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e" } ]
anchors: [ { id: a1, at: "index.js#不设计任何验收", kind: snippet, note: index.js 顶部口径：不设计任何验收；当前只注册 4 个 cobweb 工具 + 一版别名 }, { id: a2, at: "src/cobweb/web.js#checkWeb", kind: function, note: 结构/一致性体检；ok 只表示本 scope 无 FAIL，不产出通过/报告/签字 }, { id: a3, at: "src/cobweb/tools.js#cobweb_check", kind: tool, note: 模型侧检查入口：只报结构问题与空类型类；WARN 不改 ok }, { id: a4, at: "src/cobweb/tools.js#COBWEB_TOOL_NAMES", kind: spec, note: 当前注册集只有 cobweb_find/show/write/check；6 个验收工具与旧 scribe_* 工具均未注册 } ]
---

**决定**：不设计验收链。没有验收标准/报告/闸门/签字，没有“案例→蓝图→填料→策划→执行→验收”的项目流程；验收相关的 6 个工具从注册表移除，`/blueprint` 只保留 `lint`。`cobweb_check` 只报结构问题与空类型类，`ok` 只表示没有结构错误，不产出可签字的结论。

**为什么**：个人项目不是前期投入巨大、后期统一发布、回报颇丰的商业项目，不总需要验收标准；改一个字符串就交一万个报告是技术官僚主义。这是本项目从自己的流程成本与前三代插件的流程教训中得出的判断。结构问题用工具顺手检查（`cobweb_write` 写前校验、`cobweb_check`、`lintDir`、测试）就够；能机械判定的（路径存在、链接可点、索引最新、字段齐全、引用逐字）已经被代码抓了，判断类的事留给人看代码/读概念。

**库内依据（论文先验，不是本项目实测）**：`agent-workflow/decisions/Local-generation.md` 指出一次写入的生成内容只依赖模型看过的局部上下文，不等于全项目状态——所以靠验收表/签字并不能证明内容正确；这只支持“内容正确性不该交给流程表”，**不直接推出**“不做验收”。库里没有直接讨论“个人项目不做验收”的条目；决定主要来自对个人项目流程成本的判断与前三代插件教训。

## 相关

* [不设验收门、不产出验收报告](../constraints/no-acceptance.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](../interfaces/model-tools.md)
