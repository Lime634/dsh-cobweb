---
type: Decision
title: 为什么保留 OKF v0.3 并扩展项目知识网
description: 用 OKF 承载项目自述（cobweb/），扩展 paths/refs/tags，复用 bundle/lint/search，不另起格式。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:22:49.700Z" }
tags: [ decision, okf, cobweb ]
paths: [ src/cobweb/web.js, skills/cobweb.md, src/bundle.js, src/lint.js, src/search.js ]
refs: [ agent-workflow/constraints/写有效条件.md, agent-workflow/constraints/Write-validity.md ]
question_key: format.okf_extension
options: [ 另起一套项目知识网格式（上一版独立插件 dsh-cobweb 的做法）, 继续用 OKF，在概念上做一个小扩展 ]
choice: 继续用 OKF，在概念上做一个小扩展
why: 上一版独立 dsh-cobweb 丢掉了旧设计的 OKF 出处、知识库与可视化；做成 OKF v0.3 扩展后，cobweb/ 能直接过 lintDir、复用 bundle/yaml/lint/search，cobweb_find 的知识库侧与 /cobweb ask 是同一份检索实现。
influences: [ { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/constraints/写有效条件.md", role: constraint, effect: 约束写入实现：更新前先读回当前概念再合并，索引/日志按磁盘现状重算, evidence: 论文先验（摘要级）：写入有效的前提是目标与读依赖自上次观察后未被修改。只约束写入实现，不决定用 OKF 格式 }, { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/constraints/Write-validity.md", role: constraint, effect: 约束写入实现：写前校验本地视图与当前工作区一致，避免基于旧状态覆盖, evidence: 论文先验（摘要级）：写有效当且仅当 agent 本地状态仍与当前工作区一致 } ]
anchors: [ { id: a1, at: "src/cobweb/web.js#CONCEPT_TYPES", kind: format, note: 七类概念（Overview/Architecture/Element/Interface/Procedure/Constraint/Decision） }, { id: a2, at: "src/cobweb/web.js#writeConcept", kind: function, note: 写前校验/合并/事务落盘/索引日志/basis 自动并入 }, { id: a3, at: "src/lint.js#lintDir", kind: function, note: cobweb/ 直接过现有 lint（import/local/deliver 三档） }, { id: a4, at: "src/search.js#search", kind: function, note: 知识库侧与 /cobweb ask 共用同一份词面检索 } ]
---

**选项**：① 另起一套“项目知识网”格式（上一版独立插件 dsh-cobweb 的做法）；② 继续用 OKF，在概念上做一个小扩展。**决定选 ②**。

**理由**：上一版独立 dsh-cobweb 丢掉了旧设计的 OKF 出处、知识库与可视化；把项目知识网做成 OKF v0.3 的扩展后，`cobweb/` 能直接过现有 `lintDir(profile: local)`，知识库的 `bundle/yaml/lint/search` 全都能复用，`cobweb_find` 的知识库侧与 `/cobweb ask` 是同一份检索实现。扩展保持很小：7 类概念（Overview / Architecture / Element / Interface / Procedure / Constraint / Decision）+ `paths`（项目根相对路径，必须存在）+ `refs`（库内概念路径或 URL）+ `tags`；根索引多一个 `cobweb_version: "0.1"`，其余 frontmatter（`okf_version: "0.3"`、`title`、`description`、`status`、`generated`、`verified`、`sources`）沿用 in-use OKF 包。

**写入规则**：每次写都由工具刷新 `generated: { by: "dsh-cobweb/<版本>", at }`，缺省 `status: draft`，保留 `verified` / `sources` / 未知字段；`refs` 在当前库找不到只记 `WARN`，让项目换一台没有同一个库的机器仍可读；`assets/` 不算概念；索引与日志由工具维护。

**库内依据（论文先验，不是本项目实测）**：`agent-workflow/constraints/写有效条件.md` 与 `agent-workflow/constraints/Write-validity.md` 说一次写入有效的前提是目标与依赖自上次观察后未被修改——这支持 `writeConcept` 的做法：更新时先从磁盘读回当前概念再合并，校验/索引/日志都按磁盘当前状态算，不依赖调用方传整份旧状态。它们不决定“用 OKF”，只约束写入实现；格式选择来自上一版教训与现有 lint/库的复用成本。

## 相关

* [cobweb/ 格式与工具契约](../interfaces/cobweb-format.md)
* [项目知识网模块（src/cobweb）](../elements/cobweb-module.md)
* [为什么记忆对象是项目，不是对话](project-first-memory.md)
