---
type: Decision
title: 记忆形态：形态可选，默认预设 Markdown 兼容，OKF/单文件/多文件按需切换
description: 记忆形态不作单一硬编码：OKF 图、单个完整 Markdown、多个带标题 Markdown 都可选；Markdown 为共同底座，OKF frontmatter 可选；默认预设 Markdown 兼容，可按需切换或自定义；一个作用域一个主形态/真源；项目知识网仍为 typed OKF。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-24T15:37:57.836Z" }
paths: [ docs/plans/08-feature-units-v1.md, docs/plans/09-plugin-integration-v1.md, docs/plans/10-settings-and-presets-v1.md, docs/plans/11-case-design-v3.md, cobweb/overview.md, cobweb/decisions/okf-extension.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-feature-suite-direction.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/okf-extension.md", "case:c-fb47bd647c", "case:c-89bda20dcd", "case:c-3177f1227b" ]
tags: [ decision, memory, okf, form, settings, presets ]
question_key: memory.form
options: [ 固定 Markdown 为底、OKF 可选（上一版）, 固定 OKF 图, 固定单个完整 Markdown, 固定多个带标题 Markdown, 形态可选：OKF 图 / 单个完整 Markdown / 多个带标题 Markdown；默认预设 Markdown 兼容，可自定义 ]
choice: 形态可选：OKF 图 / 单个完整 Markdown / 多个带标题 Markdown；默认预设 Markdown 兼容，可自定义
why: 三种形态效果不同：OKF 图碎片化、适合主动搜索/懒惰召回但召回不稳；单个完整 Markdown 完整好读但全量注入贵；多个带标题 Markdown 能缩小范围但会漏搜、注入也不小。没有一种形态在所有场景最优；把形态定成一个固定答案，等于替使用者做了取舍。形态应是可选配置，配多个默认预设与自定义；共同底座仍是 Markdown（OKF 也是 Markdown + frontmatter），兼容 Claude/AGENTS/Obsidian 不必放弃；一个作用域只保留一个主形态/真源，其他派生/导出。
decided_at: "2026-12-24T23:32:50+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", role: constraint, effect: 设置是功能的可选化；形态是其中一维，要可选项 + 多个默认预设 + 自定义，不锁单一形态, evidence: 该决定 choice：功能开关 + 多个可选项 + 多个默认预设 + 自定义；memory.form 属于可选项的一维。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-feature-suite-direction.md", role: constraint, effect: 单插件功能套件且现有 cobweb 保留为 CORE-10 知识/理由层；记忆要接这个知识层，而不是另起格式, evidence: 该决定 choice：按功能重写 64 个插件功能，借鉴现有实现方式，现有 cobweb 做知识/理由层；其范围明确保留现有 OKF 项目网/案例/决策。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/okf-extension.md", role: constraint, effect: 现有项目/案例/理论/决策已用 OKF v0.3 扩展，复用 lint/search/refs/来源/verified；记忆沿用 OKF 的元数据能力，但不强制全部记忆 typed, evidence: 该决定 choice：继续用 OKF，在概念上做一个小扩展；why：cobweb/ 能直接过 lintDir，复用 bundle/yaml/lint/search 与同一份检索实现。 }, { node: "case:c-fb47bd647c", role: option, effect: Markdown 文件 + 状态机 + 注入守卫是形态/信任的一个候选，不是唯一答案；说明纯 Markdown 路线可行, evidence: dsh-auto-memory 案例：记忆存成带 frontmatter 的分类 Markdown 文件，MEMORY.md 是派生产物；Claude Code 旧记忆可带指纹导入。 } ]
alternatives: [ { option: 固定 Markdown 为底、OKF 可选（上一版）, rejected_because: 把默认当成唯一答案；忽略了 OKF 图/单文件/多文件的效果差异，也无法按场景切换或自定义。Markdown 作为共同底座仍保留。 }, { option: 固定 OKF 图, rejected_because: 碎片化、召回不稳；对只需要完整文件或低预算的场景增加成本和复杂度；兼容/手改不如纯 Markdown 直接。 }, { option: 固定单个完整 Markdown, rejected_because: 全量注入贵；记忆量大时不可行；丢失 OKF 可链接/可检索/可挂来源的优势。 }, { option: 固定多个带标题 Markdown, rejected_because: 会漏搜、注入量也可能不小、结构维护有成本；不适用于小记忆或关系型记忆。 }, { option: 多种形态同时写、都当真源, rejected_because: 双真源、双注入、迁移冲突；应一个主形态/真源，其他派生/只读/导出。 } ]
---

## 决定

**记忆形态不是一个要替使用者定死的默认，而是可选配置。** OKF 图、单个完整 Markdown、多个带标题 Markdown 都保留；通过默认预设 + 自定义来选择，而不是把其中一种写成唯一事实。

三种形态的效果不同：

- **OKF 图/碎片**：带类型、可按 refs/来源连接；适合主动搜索、命中、懒惰召回；但碎片化、缺上下文，召回不稳定，需要地图/检索/提示配合。
- **单个完整 Markdown**：完整、可读、便于整份带走；但召回基本是全量，每轮注入贵，记忆量大时不可行。
- **多个带标题 Markdown**：可按标题/主题缩小范围；但会漏搜，注入量也可能不小，结构维护有成本。

**共同底座仍是 Markdown**：OKF 本身就是 Markdown + frontmatter；因此兼容 Claude 的 `CLAUDE.md`/`MEMORY.md`、`AGENTS.md`、Obsidian、裸 Markdown 不必被放弃。OKF frontmatter 是可选的渐进元数据（来源/范围/信任/有效期/替代/refs）；裸 Markdown 当 raw source；SQLite/BM25/向量是派生索引/原始层，不逐条写成 Markdown。

**默认预设只是起点**：默认预设仍可优先 Markdown 兼容（如“兼容轻量/平衡”），另提供 OKF 按需、全量高召回等预设，并可自定义；具体见 [设置与预设](../../docs/plans/10-settings-and-presets-v1.md) 与 [设置决定](2026-12-24-settings-as-optionality.md)。默认预设不意味着其他形态是“高级选项”或“次要”。

**一个作用域一个主形态/真源**：可以同时有 OKF 图 + 自动生成的单文件总览，或单文件 + 派生索引，但只能有一个可写主形态；其他是派生/只读/导出。多形态并存可以，多真源不行。

## 为什么

- 记忆量、预算、模型、使用习惯不同，形态的取舍就不同；固定一种会把一个默认强加给所有场景。把形态做成可选项，配合多个预设，才能让“效果不同”变成可选择的差异，而不是隐藏的代价。
- Markdown 作为共同底座保住了兼容、可读、可手改、可提交；OKF 作为可选元数据/结构保住了来源、引用、信任、有效期与项目知识网连接。两者不是二选一。
- 形态必须和写入触发、召回/注入方式、预算、压缩策略一起看：OKF 通常配搜索/懒召回，但也可以加地图/摘要；单文件通常配全量注入，但超预算可退成总览/索引 + 工具；多文件可只搜相关主题，也可有全局索引/兜底。形态不是唯一开关。
- 首轮注入可能在压缩中被摘要掉；只靠首轮或只靠工具都不稳：预设要能组合推送/拉取、压缩后重注入与回退，并记录注入/使用/漏召/token 等信号（见 10 第 4–6 节）。

## 兼容与边界

- 读：纯 Markdown、带 frontmatter 的 Markdown、Claude 的 `CLAUDE.md`/`MEMORY.md`、`AGENTS.md`、Obsidian Vault、dsh-auto-memory 的 Markdown 目录都能直接读；frontmatter 能解析就解析，不能解析/没有就按 raw source 读，保留原文；不改写导入文件。
- 写/导出：默认写普通 Markdown；需要证据链时再加最小 frontmatter；未知字段原样保留；可导出纯 Markdown 包，也可导出带 OKF 元数据的版本。
- 项目知识网（`cobweb/`）继续保持 OKF 的类型化结构（Overview/Architecture/Element/Interface/Procedure/Constraint/Decision）与来源/决策/案例链；记忆文件是另一层，不要求把两者混成一个格式。
- 原始事件/缓存/日志用 JSONL/SQLite，不逐条写成 Markdown/OKF；个人/全局记忆与项目记忆分目录/作用域，避免私人内容混进项目。
- 同一作用域只有一个主形态/真源；SQLite/JSON 只能是原始日志、交换或派生索引/显式 backend（可导出 Markdown），不双真源；切换主形态要迁移/可回滚。

## 范围与不做

- 设计决定，不落代码；不改 0.3.1 现有项目知识网行为，也不要求旧记忆插件立刻迁移。
- frontmatter 字段/类型集、目录布局、信任/有效期/替代的具体 schema、索引重建策略、各预设的预算数字仍未定；先别写成已实现。
- 不把“默认预设”写成唯一答案；不把某个上游实现的实际默认当推荐；不编命中率/注入成本数字。
- 不设验收；是否有用看真实召回/维护/使用。

## 相关

* [设置与预设：功能可选化](../../docs/plans/10-settings-and-presets-v1.md)
* [设置是功能的可选化：选项、默认预设与自定义](2026-12-24-settings-as-optionality.md)
* [功能单元清单](../../docs/plans/08-feature-units-v1.md)
* [案例设计 v3](../../docs/plans/11-case-design-v3.md)
* [为什么保留 OKF v0.3 并扩展项目知识网](okf-extension.md)
* [dsh-cobweb 项目知识网](../overview.md)
