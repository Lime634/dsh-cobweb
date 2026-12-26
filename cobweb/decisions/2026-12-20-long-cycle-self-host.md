---
type: Decision
title: 长周期自指：不争通用记忆插件，先做自己的工程决策档案
description: （已弃用；2026-12-23 由“产品形态：一个 Tweakeroo 式功能套件”取代）把 dsh-cobweb 收缩为以自身为第一个长周期案例的工程决策档案/项目自模型；不争普通用户唯一记忆位，用真实前瞻决策检验决策归因。
status: deprecated
superseded_by: /decisions/2026-12-23-feature-suite-direction.md
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-23T15:00:51.556Z" }
paths: [ docs/NETWORK.md, cobweb/constraints/strategic-evidence-2026-12-20.md, cobweb/overview.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/project-first-memory.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/no-acceptance.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-19-tool-set.md", https://cdn.dsh.so/market/index.json ]
tags: [ decision, strategy, long-cycle, self-host, decision-provenance ]
anchors: [ { id: a1, at: "docs/NETWORK.md#L128-L137", kind: spec, note: 影响分级、决定性反事实、不排名、无结果不说更好的设计 }, { id: a2, at: cobweb/constraints/provenance-and-trust.md, kind: other, note: 声明/推断/查阅分离与依据 pin 的不变量 }, { id: a3, at: cobweb/constraints/strategic-evidence-2026-12-20.md, kind: other, note: 本决定的证据与约束 } ]
question_key: strategy.project_direction
options: [ 继续补通用记忆基座，竞争普通用户唯一记忆位, 收缩为自指的长周期工程决策档案/项目自模型，先验证决策归因, 暂停并归档，保留现有发布物, 先找外部真实长周期项目做联合验证，再定方向 ]
choice: 收缩为自指的长周期工程决策档案/项目自模型，先验证决策归因
why: 自己的数据：写这条决定时 5 条旧决策 options 3 / influences 4 / decided_at 1，alternatives/outcome/review/decisive 都为 0，战略判断此前没进网络；市场与资源：热门工程记忆已覆盖决策/证据/审计，普通用户记忆偏陪伴/通用，资源不足以拼基座与用户量；唯一可能不同的是决策归因/项目自模型，先用项目自身验证。判断来自项目数据、竞争/资源分析与 strategic-evidence 约束，不是外部授权。
decided_at: "2026-12-20T04:01:11+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/strategic-evidence-2026-12-20.md", role: decisive, effect: 自身证据缺口与竞争/资源约束，使“继续拼通用记忆/争唯一记忆位”和“把独特 schema 当已成立”都不成立；只剩自指验证或停。, evidence: "该约束记录（2026-12-20）：5 条旧决策 options 3 / influences 4 / decided_at 1，alternatives / outcome / review / decisive 均 0；13 案例仅 6 条决策标注；DSH.SO/npm 周下载（dsh-mnemon 59,526 等）。", counterfactual: 若没有看到自己的字段空、战略判断未入网，以及热门工程记忆已覆盖决策/证据/审计且资源不足以拼功能，我会把“已发布的独特 schema”当足够，继续补通用记忆/做产品化，而不会收缩为自指验证。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/project-first-memory.md", role: constraint, effect: 记忆对象已定为项目本身而非对话；自指验证因此落在项目级 cobweb/ 与决策档案，不转回对话摘要/通用用户记忆。, evidence: 该决定 choice：记忆对象是项目本身，不是对话；其依据是对前三代插件的工程复盘，两条理论影响标为 post_hoc。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/no-acceptance.md", role: constraint, effect: 不设验收门/报告/签字；这次验证不能靠外部验收或流程签字，只能靠真实前瞻决策与后续判断。, evidence: 该决定 choice：不设计验收链；约束 no-acceptance.md。 } ]
alternatives: [ { option: 继续补通用记忆基座，竞争普通用户唯一记忆位, rejected_because: 资源不足以对抗 dsh-mnemon（59.5k 周下载）和 macro/strata/memento/engram 等已覆盖工程决策/证据/审计的产品；补自动捕获、个人范围、导入、简单界面会稀释“决策归因/项目自模型”的独特资产；普通用户热门记忆是陪伴/通用，核心不匹配。, when_better: 若出现明确证据：目标用户愿意为工程决策记忆换掉现有记忆插件，且项目有资源补齐自动捕获/个人范围/导入/界面，并能在真实决策中证明价值，才重新考虑。, evidence: constraints/strategic-evidence-2026-12-20.md；DSH.SO/npm 2026-12-20 快照。 }, { option: 暂停并归档，保留现有发布物, rejected_because: 项目已进入长周期维护，且决策归因/项目自模型还没在真实决策里跑过一次，直接停会丢掉唯一未验证的资产；作为判断失败后的 fallback 保留。, when_better: 若到 2027-03-31 或 3 条前瞻战略决策仍无真实价值信号、没有可观察结果，或项目维护资源/精力撤出，暂停/归档优于继续扩功能。, evidence: constraints/strategic-evidence-2026-12-20.md；项目自身维护资源判断。 }, { option: 先找外部真实长周期项目做联合验证，再定方向, rejected_because: 目前没有外部真实长周期项目或合作方；等待外部条件会把方向交回环境。项目自身是当前唯一在手的真实长周期工程；外部案例是加强，不是前提。, when_better: 若出现愿意开放真实长周期工程、能观察决策与结果的合作方，外部验证比自指更强，应优先纳入（不改变本方向）。, evidence: 当前无外部合作项目；constraints/strategic-evidence-2026-12-20.md。 } ]
---

# 决定

**判断（2026-12-20）**：dsh-cobweb 不再按“通用/工程记忆插件”的竞争路线走，也不再把“成为一部分普通用户唯一记忆插件”作为当前目标；把它收缩为**以自身为第一个长周期案例的工程决策档案 / 项目自模型**。保留已发布物与开源仓库；不补自动捕获、个人记忆、导入导出、通用记忆界面等基座；不投入增长/市场；有人用就记录，但不为增长改方向。

## 为什么现在这样判断

- 自己的数据：写这条决定时，项目 5 条旧 Decision 里 `options` 3、`influences` 4、`decided_at` 1，`alternatives` / `outcome` / `review` / `decisive` 都为 0；理论影响多为 `post_hoc` / `constraint`；项目定位、目标人群、是否继续做记忆插件等大决定此前都没进网络。继续给细枝末节补记录，只会让网络更厚、更无感。
- 竞争与资源：热门工程记忆已经覆盖项目决策、证据、审计、导入导出（macro / strata / memento / engram）；普通用户向的热门是陪伴/通用/自动记忆（fish / Aik / auto-memory / mnemon）；项目没有用户、生态与周下载。资源不足以同时补通用基座和对抗存量。
- 唯一可能不同的东西——影响归因、版本化依据、项目自模型/案例冻结、问题键/不排名、理论案例内容——都还没在真实长周期决策里被证明。直接停会丢掉这个未验证的资产；继续扩功能/做产品化又没有依据。项目本身是当前唯一在手的真实长周期工程，先用它验证。
- 这个判断来自项目自身数据、竞争/资源分析与 `constraints/strategic-evidence-2026-12-20.md`，不是外部授权；用户消息不是本决定的来源。

## 接下来做什么（范围）

1. **自指**：本项目以后的真实战略决策，在决定前记 `options` / `alternatives` / `influences`；只有确实“没有它就会选另一个”才写 `decisive` + 反事实；不把理论/案例事后补成决定性。如果后来出现了真实可观察的结果，可以顺手记 `outcome` / `review`；不强制、不设时间表、不是流程。
2. **只记值得记的决定**：有真实备选、有代价、难回退或影响后续的选择；日常局部改动不写 Decision，避免再次用细枝末节填满网络。
3. **不补通用记忆功能**；不追“普通用户唯一记忆位”；不主动增长；已发布 0.3.1 与 DSH.SO 等审核流程保留，但不为审核/用户改路线。
4. **理论/案例/library 只在真实影响时引用**；不再为了“独特”硬造网络；不把自指/影响归因当已证明。
5. **外部真实长周期项目**可作更强的第二案例；但不等待外部条件。

## 后续怎么判断（非正式）

没有验收门、报告、签字，也不设“复盘触发与判据”流程。以后回头看时，只看两件事：记录的备选、反事实或依据有没有真的改变过选择或避免返工；有没有后续真实结果或复用。若长期只是后验补证、没有真实使用，就收缩或停掉自指实验，把项目保留为普通发布物/归档；若出现真实结果或复用，就继续。判断由 agent 自己做，写进网络也不必走审批；`outcome` / `review` 只是可选的事后记录，不是继续或停止的前提。

## 这不是什么

不是宣称决策归因已经有效；不是把项目变成“决策归因产品”的发布；不是放弃开源/已发布物；不是给用户承诺；不是让理论/案例为决定背书。主要依据是项目数据、竞争/资源分析与既有约束；这次没有把任何理论或案例写成 `decisive`。如果它自己都不用它来做自己的长周期决定，就没有资格要求别的工程用。
