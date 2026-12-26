---
type: Decision
title: 为什么记忆对象是项目，不是对话
description: 把项目知识网当长期记忆；对话蒸馏移除，文档/论文入库保留；库仍作为“先有项目，再找案例”。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:22:23.640Z" }
tags: [ decision, memory ]
paths: [ src/cobweb/web.js, skills/cobweb.md, index.js, src/ingest.js ]
refs: [ agent-workflow/procedures/记忆长期协作.md, agent-workflow/procedures/持久经验记忆.md ]
question_key: memory.memory_unit
choice: 记忆对象是项目本身，不是对话
why: 对话抽样总结贵、产出少；项目自述（概览、架构、入口、接口、做法、约束、决定）才是跨会话协作的共识——这是对前三代插件（dsh-stack / dsh-flywheel / 旧 dsh-cobweb）工程教训的判断，也是本项目自己的取舍。
influences: [ { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/procedures/记忆长期协作.md", role: post_hoc, effect: 事后旁证「记忆有利于长期协作」；不决定记忆对象是项目还是对话, evidence: 论文先验（摘要级）：记忆通过记录、总结、维护关键信息改善多轮长期协作。决定来自对前三代插件教训与项目自述复用价值的判断, version: "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e" }, { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/procedures/持久经验记忆.md", role: post_hoc, effect: 事后旁证「跨运行持久经验支持持续学习」；不决定记忆对象, evidence: 论文先验（摘要级）：跨运行持久经验记忆支持持续学习。未比较项目与对话两种记忆对象；决定来自对前三代插件教训与项目自述复用价值的判断, version: "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e" } ]
anchors: [ { id: a1, at: "src/cobweb/web.js#scanWeb", kind: method, note: 扫描 <项目根>/cobweb/ 概念；记忆对象落在项目目录 }, { id: a2, at: "index.js#cobweb:map", kind: snippet, note: 每轮注入项目地图（入口 + 标题）而非对话摘要 }, { id: a3, at: "src/cobweb/tools.js#cobweb_write", kind: tool, note: 任何 agent 用工具写项目概念；写后重建索引/日志 }, { id: a4, at: "src/cobweb/recall.js#buildRecallText", kind: method, note: 项目地图的渲染：入口 + 概念标题，默认 200 token } ]
---

**背景**：这个插件前几代分别是 dsh-stack（记一句话再召回）、dsh-flywheel（压缩整篇对话）、dsh-cobweb（会话/文档 → OKF 包 → 蓝图 → 项目 → 验收）。它们的共同问题是：对话抽样总结贵、产出少；模型批量总结论文/案例反而更划算；蓝图与验收把个人项目做成了商业发布流程。

**决定**：记忆的对象改成**项目本身**。每个项目根下 `<项目根>/cobweb/` 是 OKF v0.3 的扩展，由 leader agent 读项目后写、任何 agent 改工程时同步；本地知识库继续保留，但方向变成“**先有 project，再找案例和知识包**”。相应地移除对话蒸馏（`/cobweb run`），保留文档/论文/案例入库（`/cobweb ingest`）。

**为什么不是继续做对话蒸馏**：模型抽样总结对话消耗大且少有可用信息，而项目自述（概览、架构、入口、接口、做法、约束、决定）才是跨会话协作的共识；前面几代没有解决这一点。这是 agent 对前三代插件工程教训的判断。项目记录的是 agent 自己的判断与产物；用户消息只是任务上下文，不当作项目来源或记忆内容。

**库内依据（论文先验，不是本项目实测）**：`agent-workflow/procedures/记忆长期协作.md`（记忆通过记录、总结、维护关键信息改善多轮长期协作）与 `agent-workflow/procedures/持久经验记忆.md`（跨运行持久经验记忆支持持续学习）只提供“记忆有利于长期协作”的一般旁证，**没有**决定对象是项目还是对话；决定来自对前三代插件教训与项目自述复用价值的判断。库里没有直接讨论“项目知识网替代对话蒸馏”的条目。

## 相关

* [dsh-cobweb 项目知识网](../overview.md)
* [架构：四层与数据流](../architecture.md)
* [维护项目知识网的工作流](../procedures/cobweb-workflow.md)
