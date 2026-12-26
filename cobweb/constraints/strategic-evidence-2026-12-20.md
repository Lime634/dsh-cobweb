---
type: Constraint
title: 战略证据边界（2026-12-20）：决策归因未证、竞争拥挤、资源有限
description: 自指长周期决策的直接依据（2026-12-20 快照）：当时 5 条旧决策 0 decisive/outcome、后验补证；热门工程记忆已覆盖决策/证据/审计；资源不足以拼功能与用户量。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:22:22.912Z" }
paths: [ cobweb/decisions/project-first-memory.md, cobweb/decisions/no-acceptance.md, cobweb/decisions/2026-12-19-tool-set.md, docs/DESIGN.md, docs/NETWORK.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/project-first-memory.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/no-acceptance.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-19-tool-set.md", https://cdn.dsh.so/market/index.json, https://www.npmjs.com/package/dsh-mnemon, https://www.npmjs.com/package/dsh-fish-memory, https://www.npmjs.com/package/dsh-macro-memory, https://www.npmjs.com/package/stratagate-dsh, https://www.npmjs.com/package/dsh-memento, https://www.npmjs.com/package/@kenz1117/dsh-engram, https://www.npmjs.com/package/@a9i5k4/dsh-auto-memory, https://www.npmjs.com/package/dsh-auto-memory, https://www.npmjs.com/package/dsh-engramory ]
tags: [ constraint, evidence, competition, resources, decision-provenance ]
---

# 约束

2026-12-20 对当前局面做的只读核对。这不是决定，是决定所依据的证据边界。

## 1. 自己的数据：决策归因还没有成立

- 截至 2026-12-20 写这条时，项目 `cobweb/` 共 5 条旧 Decision：`options` 3、`influences` 4、`decided_at` 1；`alternatives` / `outcome` / `review` / `decisive` 都为 0；`influences` 主要是 `constraint` / `post_hoc`。
- 旧决定的理论影响多为 `post_hoc` 或 `constraint`；`project-first-memory` 与 `no-acceptance` 的决定来自 agent 对前三代插件与流程成本的判断，理论是事后引用。
- 进网络的 5 条是工具数量、OKF 扩展、不做验收、记忆对象、每轮地图；项目定位、目标人群、是否继续做记忆插件、是否转向决策档案等大决定都在对话里，没进网络。
- 13 个案例里旧 12 个只有 6 条决策标注；新试点 `decisions: []`；35 个问题键 / 40 个锚点主要是 `annotations`，不是完整的决策网络。
- 结论：独特的字段与网络目前只是结构和潜力；没有证据表明它改进了决策。`cobweb_check` / 测试全绿不改变这一点。

## 2. 竞争：记忆赛道拥挤，工程向已覆盖决策/证据/审计

- DSH.SO 索引（2026-12-20 03:33 CST 抓取）14,848 条；按 `memory/记忆/mem0/mnemon/remember/supermemory` 粗筛 659 条，其中 knowledge 类 546 条。粗筛不是精确分类。
- npm 近 7 天下载（2026-12-20 03:39 CST）：`dsh-mnemon` 59,526；`dsh-fish-memory` 6,310；`dsh-macro-memory` 7,304；`stratagate-dsh` 5,737；`dsh-memento` 3,585；`@kenz1117/dsh-engram` 3,222；`@a9i5k4/dsh-auto-memory` 3,444；`dsh-auto-memory` 3,991；`dsh-engramory` 1,965。
- 热门工程向已经覆盖：项目决策/待办/进度（macro）、每日笔记/事件/证据门/来源追溯（strata）、审批/审计/预算/导出导入（memento）、三库/证据/23 工具/导出（engram）；普通用户向的热门则偏陪伴/通用/自动记忆（fish、Aik、auto-memory、mnemon）。
- 我们的公开定位（理论/案例/项目决策→派生网络/OKF）在第一屏不是普通用户能复述的“活”；没有用户、生态与分发。DSH.SO 的提交仍在待审；`dsh-cobweb` 刚发布，周下载暂无数据。

## 3. 资源与路径约束

- 资源不足以同时补通用记忆基座（自动捕获、个人范围、导入导出、简单界面）并对抗上述存量；正面拼功能、拼用户量没有胜算。
- 我们的少量差异（影响归因/反事实、版本化依据、项目自模型/案例冻结、问题键/不排名、理论案例内容）都还没有在真实长周期决策里被证明；继续给细枝末节补记录只会增加后验补证。
- 项目本身是当前唯一在手的真实长周期工程；如果它自己都用不出来，就不能把它当产品卖点。

## 由此得到的约束（不是决定）

1. **不把“影响归因/自指优势/独特 schema”当已证明**；在真实前瞻决策与可观察结果出现前，不用它做产品化、融资或对外承诺的理由。
2. **不与热门记忆插件拼功能/用户量**；不把“成为一部分普通用户唯一记忆插件”作为当前目标；不补自动捕获/个人记忆/导入等通用基座，除非后续有新的、独立的证据与决定。
3. **不再用细枝末节填满决策网络**；只在有真实备选、代价、难回退或影响后续的选择上写 Decision；后验引用只能标 `post_hoc`，不能写成因果。
4. **自指验证优先于扩张**：先在本项目的长周期真实决策里用一次；外部真实项目可加强验证，但不是前提。

## 来源

- 项目内：`cobweb/decisions/`（5 条）、`cobweb/constraints/provenance-and-trust.md`、`docs/DESIGN.md`、`docs/NETWORK.md`、`cobweb_check` / `data_readiness`（2026-12-20 只读）。
- 外部：[DSH.SO 索引](https://cdn.dsh.so/market/index.json)、[dsh-mnemon](https://www.npmjs.com/package/dsh-mnemon)、[dsh-fish-memory](https://www.npmjs.com/package/dsh-fish-memory)、[dsh-macro-memory](https://www.npmjs.com/package/dsh-macro-memory)、[stratagate-dsh](https://www.npmjs.com/package/stratagate-dsh)、[dsh-memento](https://www.npmjs.com/package/dsh-memento)、[@kenz1117/dsh-engram](https://www.npmjs.com/package/@kenz1117/dsh-engram)、[@a9i5k4/dsh-auto-memory](https://www.npmjs.com/package/@a9i5k4/dsh-auto-memory)、[dsh-auto-memory](https://www.npmjs.com/package/dsh-auto-memory)、[dsh-engramory](https://www.npmjs.com/package/dsh-engramory)。数据为 2026-12-20 03:33–03:40 CST 快照，之后会变。
