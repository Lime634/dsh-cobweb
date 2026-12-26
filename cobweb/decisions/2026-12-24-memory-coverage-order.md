---
type: Decision
title: 记忆功能与接口先覆盖，再做方法开关
description: 先逐项收录并记录 8 个记忆类、7 个相邻记忆提供者与现有 OKF 的功能/接口、对账无缺项，再设计方法启闭；记忆单元 7→11，套件 50→54。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T07:01:04.153Z" }
paths: [ docs/plans/12-memory-coverage-v1.md, docs/plans/13-memory-switches-v1.md, docs/plans/08-feature-units-v1.md, docs/plans/10-settings-and-presets-v1.md, docs/plans/11-case-design-v3.md, docs/plans/memory-coverage/primary-a.md, docs/plans/memory-coverage/primary-b.md, docs/plans/memory-coverage/adjacent.md, docs/plans/memory-coverage/okf.md, docs/plans/memory-coverage/deja-upstream.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-feature-suite-direction.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "case:c-3177f1227b", "case:c-33ed5acd4a", "case:c-364b5a148a", "case:c-43dda5cb70", "case:c-89bda20dcd", "case:c-d1718171f7", "case:c-eba864ccb9", "case:c-fb47bd647c", "case:c-29e2ac9bad", "case:c-38df0c7150", "case:c-4ddcb7ef75", "case:c-715802d389", "case:c-7e1f6f50e9", "case:c-9f06711b88", "case:c-f47c539f0d" ]
tags: [ decision, memory, coverage, switches, cases ]
question_key: product.memory_coverage
options: [ 先做覆盖（8 个记忆类 + 7 个相邻记忆提供者 + OKF），再做方法开关, 先做方法开关，再补覆盖, 只覆盖 8 个 memory-family 源，不含相邻 7 与 OKF, 继续只做选项案例，不先做方法开关 ]
choice: 先做覆盖（8 个记忆类 + 7 个相邻记忆提供者 + OKF），再做方法开关
why: 前两轮只有设置维度/候选预设，没有选项的完整来源；直接做开关会把 8 个插件压成几条最佳流程，漏掉写审批、证据门槛、事实键、时效回放、Source×Strategy、零捕获索引等实际做法。8 个 memory-family 也不够：MEM-6/7 本就依赖相邻 7 个提供者，OKF 又是现有知识/决策层。原 MEM-1..7 没有信任/观测/导入/控制的独立归属，源里的整块功能会“有功能、没归属”。所以先逐项收录、对账、独立复核，确认无无标记/无落点项后再做启闭；覆盖同时把观察默认/建议/未知分开，避免把猜测写成默认。
decided_at: "2026-12-24T23:59:00+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", role: constraint, effect: 要求设置是功能的可选化；但选项必须先有完整来源清单，否则开关只能覆盖少量流程, evidence: 该决定要求多个可选项、多个默认预设与自定义；其清单尚未列全 8+7+OKF 的方法/接口来源。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", role: constraint, effect: 功能套件是设计目标不是现状；案例是同源参考不是验证；不得把设计/开关写成已实现, evidence: 约束要求“设计不等于实现”、同源案例只能作来源/候选问题单、不设验收；覆盖稿必须标未知并区分观察默认与建议。 }, { node: "case:c-89bda20dcd", role: framing, effect: 记忆不是一条统一管线：Source×Strategy、Provider、快照/压缩、76 RPC 与面板说明覆盖必须到方法/接口层, evidence: mnemon 案例的 d1 composition、d2 view_freeze、d6 compaction_boundary 与 parts 的 turn-view/compaction/webui；仅按 MEM-1..7 会漏治理/控制面。 }, { node: "case:c-33ed5acd4a", role: option, effect: 写审批门、硬预算、提案与审计链是记忆的独立维度，不能并进“捕获/存储”一个开关, evidence: memento 案例 d1 write_gate、d3 budget_policy、d6 audit_chain；其覆盖需要写入治理/信任单元。 }, { node: "case:c-fb47bd647c", role: option, effect: 信任状态机、证据引文、会话快照、注入审计是跨维度功能，说明“只列工具”会漏一半, evidence: auto-memory 案例 d2 trust_model、d3 snapshot_freeze、d5 audit_channel；工具表之外还有审计/健康/导入导出/运行时设置。 } ]
alternatives: [ { option: 先做方法开关，再补覆盖, rejected_because: 会把未收录的功能固化在默认/预设之外；开关看起来完整，实际漏项无法发现。 }, { option: 只覆盖 8 个 memory-family 源，不含相邻 7 与 OKF, rejected_because: MEM-6 项目/共享/交接与 MEM-7 决策/因果依赖相邻 7 个提供者；OKF 是现有知识/决策/证据层，排除就无法说覆盖记忆功能。 }, { option: 继续只做选项案例，不先做方法开关, rejected_because: 选项案例是横向整理，仍需要完整方法与接口作底；覆盖不改写源案例，可先做，不冲突。 }, { option: 保持 50 单元，把信任/观测/导入/控制继续挂在 SAFE-3/MOD-3/CORE-* 下, rejected_because: 这些功能在源里是整块能力（审批/审计/回执/导入/面板/RPC）；无独立归属会出现有功能、没开关/没收录的缺口。 } ]
outcome: { observed: 覆盖稿与开关稿完成：8 个记忆类 + 7 个相邻记忆提供者 + 现有 OKF 逐项收录；12 域、91 项（39 M / 41 O / 4 X / 7 I；80 可配置 M/O；19 条横切不变量）；附录约 4600 行；四轮独立复核（两轮全量 + 两轮窄复核）后无阻断；08 记忆 7→11 单元、套件 50→54；13 给出安全基线、5 个预设、自定义、依赖/冲突与首期落地顺序（§10）。运行时开关/新记忆工具尚未实现；0.3.1 行为未变；64 篇源案例未重写。, numbers: { sources: 16, domains: 12, methods: 91, configurable_MO: 80, invariants: 19, audits: 2 full + 2 narrow, memory_units: 11, suite_units: 54 }, evidence: docs/plans/12-memory-coverage-v1.md（含 §8.3 复核记录）；docs/plans/13-memory-switches-v1.md；docs/plans/08-feature-units-v1.md；docs/plans/memory-coverage/（附录 + audit-primary、audit-adjacent-okf、verify-round2、verify-round3）；cobweb/constraints/feature-suite-boundaries-2026-12-23.md；cobweb/overview.md, at: "2026-12-26T15:01:00+08:00" }
review: { verdict: 成立, note: 覆盖与顺序按决定完成：16 来源/91 项/附录可追溯，四轮复核后无阻断；开关模型/预设/首期计划已写。仍在实现前处理的是数字单位、重叠 ID 单一 owner、逐项 D、deja 非 pin 与部分组件未核；本轮未做运行时开关，也不是效果/验收结论。, at: "2026-12-26T15:01:00+08:00" }
---

## 决定

记忆套件按**先覆盖、后开关**做：

1. **先覆盖**：8 个 `dsh-plugin-memory` 源 + 7 个记忆相邻提供者（只取记忆面）+ 现有 `dsh-cobweb`/OKF，逐项列工具、命令、宿主接缝、存储、配置、注入、写入/信任、生命周期、导入导出、可观测；每个来源行标 `M`（可开能力）/`O`（选项）/`I`（不变量）/`X`（接口）/`D`（非记忆）并映射到 12 个方法域；未知单列，不把未知写成已覆盖。
2. **覆盖对账**：按来源核对工具/命令计数与源码/README（差异记录，如 memento MCP 2 工具、prime 30 注册点、fish 17 项默认）；做独立复核；确认没有无标记/无落点项后，才进入开关。
3. **再做开关**：在覆盖上给“安全基线（仅手动）+ 兼容轻量/平衡/OKF 按需/全量高召回 + 自定义”，方法按 `M/O` 逐项启闭；不变量恒开；未实现的方法不显示为可开；高风险默认关；关闭不删数据。

覆盖发现原 `MEM-1..7` 装不下写入治理/信任、可观测/审计、导入/导出/迁移、控制面/界面，因此补 **MEM-8..11**；记忆 7→11 单元，套件 50→54，其他 43 单元不变。`MEM-8..11` 与 `SAFE-3`/`MOD-3`/`CORE-1/2/6` 共用引擎，不建第二套写门/模型/设置/知识库。`cobweb/` 仍是 typed OKF（CORE-10），不随通用记忆主形态切换；项目决策/证据写 `cobweb/`，通用事实/偏好/经验/交接写记忆主存储，互引不复制，避免双真源。

详见 [记忆功能与接口覆盖](../../docs/plans/12-memory-coverage-v1.md)、[记忆方法开关](../../docs/plans/13-memory-switches-v1.md)、[功能单元清单](../../docs/plans/08-feature-units-v1.md)。

## 为什么是这个顺序

- 前两轮已经确定“设置是功能的可选化”，但只给了通用维度/候选预设，没有列出**选项的完整来源**。直接做开关会把 8 个插件压成几条“最佳流程”，漏掉写审批、证据门槛、事实键、时效回放、Source×Strategy、零捕获日志索引等实际做法；开关再多也只是把遗漏固化。
- 8 个 memory-family 覆盖不足：`MEM-6` 项目/共享/交接与 `MEM-7` 决策/因果本来就依赖相邻 7 个提供者；OKF 又是现有记忆/知识/决策层。只收 8 个会把项目记忆、仓库共享、handoff、项目指令、因果/反事实留成空档。把相邻记忆面与 OKF 一并收进来，才能说“记忆功能覆盖”。
- 原 `MEM-1..7` 没有给信任/观测/导入/控制独立归属；这些功能在源里都占整块（memento 审批/审计链、auto 注入审计/recall funnel、mnemon RPC/Provider/pack、fish 管理路由/备份、prime 回执/成本/工具封印）。不补单元，覆盖表会出现“有功能、没归属”的行。
- 覆盖先做还能把**证据边界**说清：源案例是同源材料，不能当效果证明；deja 快照缺 MCP/钩子，只能单列当前上游文档；未运行的行为标“未知”。先覆盖再开关，才能把“哪些是观察默认、哪些只是建议、哪些没验证”带进默认/预设，而不是把猜测写成推荐。

## 范围与不做

- 覆盖不等于实现：当前只有 CORE-10（OKF）落地；12/13 是覆盖稿/开关稿，不落运行时、不改 0.3.1、不重写 64 篇源案例。
- 不照搬 70+ 模型工具名/各插件 UI/配置格式；目标接口按“少而稳的工具 + 命令/面板/API + 保留 OKF”归并；管理/危险操作优先命令/面板/可选组，不都塞给模型。
- 相邻 7 只取记忆面；看板/派发/桌面/微信/Google/个人回顾/资讯/技能市场等记录为不纳入（D 或他单元），不静默丢掉。
- 不做验收/签字/报告；覆盖对账不是内容正确证明；开关是否好用看真实使用与回看。
- 不把用户消息/原话写成项目依据；本决定由项目证据、前三代教训与库内先验支撑。

## 相关

* [记忆功能与接口覆盖](../../docs/plans/12-memory-coverage-v1.md)
* [记忆方法开关](../../docs/plans/13-memory-switches-v1.md)
* [设置是功能的可选化](2026-12-24-settings-as-optionality.md)
* [功能套件边界约束](../constraints/feature-suite-boundaries-2026-12-23.md)
