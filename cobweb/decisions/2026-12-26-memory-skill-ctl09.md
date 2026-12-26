---
type: Decision
title: 记忆专用 skill 与面板指南（CTL-09）：补 bundled memory skill，CTL-09 由 partial 升 implemented（X 接口）
description: 免费模型试点产出 skills/memory.md，根会话复核后注册为第二个 bundled skill；保留并更新 cobweb skill 的记忆分工与面板入口；README/README.zh-CN/12/13/14/15/17 补面板与用法指南；CTL-09 由 partial 升 implemented，计数 40/34/17、24+9、30 未接线 partial；不改 WIRED 11/预设/默认/运行时行为。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:09:02.076Z" }
paths: [ skills/memory.md, skills/cobweb.md, index.js, src/memory/implemented.js, src/memory/panel.js, src/memory/service.js, client.js, test/memory-skill.test.js, test/glue-web.test.js, test/memory-implemented-labels.test.js, test/client-wiring.test.js, README.md, README.zh-CN.md, docs/plans/12-memory-coverage-v1.md, docs/plans/13-memory-switches-v1.md, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, docs/plans/17-memory-skill-and-panel-guide.md, CHANGELOG.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md" ]
tags: [ decision, memory, skill, ctl09, guide, free-model ]
question_key: memory.skill_and_panel_guide
options: [ 保持 CTL-09 partial，只补 README 面板指南, 补 bundled memory skill 与 README/17 面板指南，CTL-09 由 partial 升 implemented（X 接口）, 把记忆指南只并入 cobweb skill 正文，不新增第二个 skill ]
choice: 补 bundled memory skill 与 README/17 面板指南，CTL-09 由 partial 升 implemented（X 接口）
why: CTL-09 的原缺口是“记忆专用 skill/面板指南未实现”，不是运行时能力缺失；/memory help 只在命令里，agent 在会话中仍要从长的 cobweb skill 或 README 拼出记忆流程。独立 memory skill 让 agent 只加载记忆用法，也让 cobweb skill 专注项目网规则与两套系统的边界；面向人的面板/用法指南放 README 与实现记录，避免把内部完成度/计数写进产品引导。免费模型试点能低成本产出草稿，根会话复核后接入；因为不新增开关，CTL-09 只能作为恒开接口计入，不能变成可拨项。
decided_at: "2026-12-26T23:08:00+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md", role: constraint, effect: P0-B 把 CTL-09 归在未接线 partial（当时 31 项）并规定未接线/未实现不假装可拨；本次必须把 CTL-09 从 30 未接线 partial 移到 9 恒开接口，同时同步 40/34/17 与“未接线不能假装可拨”的边界。, evidence: P0-B 正文第 2/3 条与 outcome numbers（implemented 39、partial 35、interface 1、implemented_unwired 24、invariants 7）；当时 implemented.js 将 CTL-09 记为 X partial。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", role: constraint, effect: WIRED 仍 11 项；CTL-09 升 implemented 只是恒开 X 接口，不新增开关、不改 set/preset/运行行为。, evidence: 约束规定只有 WIRED_METHODS 11 项能由 /memory set 或面板改变运行；未接线/design 不进控件。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", role: framing, effect: 记忆指南与面板入口必须写“设置 → 记忆”与面板专用 /okf/net/memory 子集，不能再写旧第 6 页。, evidence: 两页决定把 MemoryPage 挂到设置页默认的「记忆」子区，旧六页入口被取代。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", role: framing, effect: memory skill 的事实基础是首期 6 工具、默认 manual、候选→人确认、仅 active 注入、确定性摘录与 11 个 WIRED；不把未实现说成已实现。, evidence: 首期决定与 14 记录列出已实现的运行时子集与边界；skill 正文逐项照此写。 } ]
alternatives: [ { option: 保持 CTL-09 partial，只补 README 面板指南, rejected_because: agent 在会话中仍要从 cobweb skill/README 拼记忆流程，CTL-09 的“记忆专用 skill 未实现”仍未闭合；计数仍是 39/35/17。 }, { option: 把记忆指南只并入 cobweb skill 正文，不新增第二个 skill, rejected_because: cobweb skill 已聚焦项目网规则且较长；并入会让每次项目维护都加载记忆细节，也弱化两套系统的边界。 } ]
outcome: { observed: "skills/memory.md 由免费模型试点写出后经根会话复核；index.js 注册 cobweb 与 memory 两个 skill；CTL-09 改 implemented，计数 40/34/17、91=11+24+9+30+17；README/README.zh-CN 与 12/13/14/15/17 已同步；定向 77/77、全量 92 文件 808/808 通过；3080 仍为 17:50 旧进程，P0-B 文案与 memory skill 待重启加载。", numbers: { implemented: "40", partial: "34", design: "17", wired_switches: "11", implemented_unwired: "24", invariants: "7", interfaces: "2", unwired_partial: "30", tests_pass: "808", test_files: "92", free_model_cost_cny: "0" }, evidence: test/memory-skill.test.js（4 项）、test/glue-web.test.js、test/memory-implemented-labels.test.js、test/client-wiring.test.js、test/memory-panel.test.js；全量 node --test test/*.test.js；docs/plans/17 §4；cobweb_check 同步后运行。, at: "2026-12-26T23:08:00+08:00" }
---

## 决定

1. **`CTL-09` 升 `implemented`（X 接口）**：加入 `IMPLEMENTED_INTERFACE_METHODS`，状态从 `partial` 改 `implemented`；它仍无开关、不可单独拨，不进入 `WIRED_METHODS`。计数变为 `40 implemented / 34 partial / 17 design`；91 = 11 可拨 + 24 恒开/命令用 + 9 恒开不变量/接口（7 I + 2 X：`CTL-02`、`CTL-09`）+ 30 未接线 partial + 17 design；80 个可配置 M/O 仍 `31/32/17`（`CTL-09` 是 X，不改变 M/O 会计）。
2. **新增 bundled `memory` skill**：`skills/memory.md` 面向 agent，讲何时读写、6 个工具、`direct`/`candidate`、候选需人确认、设置 → 记忆面板入口、当前限制与不写 `cobweb/` 的边界；`index.js` 同时注册 `cobweb` 与 `memory` 两个 skill（rank 600，`get` 去 frontmatter）。
3. **`cobweb` skill 只做边界与指引**：保留 4 个工具与全部既有规则；把已过期的“面板首期未做/记忆面板未做”改为设置 → 记忆子区与面板专用 `/okf/net/memory` 子集，并指向 `memory` skill。
4. **面向人的指南**：README/README.zh-CN 的「通用记忆」小节与 [17](../../docs/plans/17-memory-skill-and-panel-guide.md) 承担面板/用法指南；skill 正文不写覆盖会计、91 项清单、验收口吻或效果数字。
5. **不改运行时**：WIRED 11、5 预设、默认 `manual`、`/memory` 命令、`memory_*` 工具、面板控件/只读字段与写门均不变；12 项“本期不做”继续排除，P0-C 面板清理仍未做。

## 为什么

`CTL-09` 的原缺口是“记忆专用 skill/面板指南未实现”，不是运行时能力缺失；`/memory help` 只在命令里，agent 在会话中仍要从长的 `cobweb` skill 或 README 拼出记忆流程。独立 `memory` skill 让 agent 只加载记忆用法，也让 `cobweb` skill 专注项目网规则与两套系统的边界；面向人的面板/用法指南放 README 与实现记录，避免把内部完成度/计数写进产品引导。免费模型试点能低成本产出草稿，根会话复核后接入；因为不新增开关，CTL-09 只能作为恒开接口计入，不能变成可拨项。

## 影响

- 面板只读区与文案从“8 项恒开不变量/接口、31 未接线 partial”变为“9 项（7 I + 2 X）、30 项”；`implemented.js`、`panel.js`、`service.js`、`client.js` 与测试同步。
- 文档 12 §5.6、13 §10.1 改为当前口径；14/15 保留当时记录并加 CTL-09 后记；README 去掉旧“32 项/原第 6 页”表述；新增 17。
- `cobweb` skill 的旧面板表述清掉；`memory` skill 成为第二个随包 skill；不新增模型工具或 HTTP 入口。

## 已知边界

- 3080 仍是 17:50 旧进程：P0-B 的只读新文案与 `memory` skill 需重启 `dsh-web` 才在运行实例生效；本会话 skill 目录仍只列 `cobweb`。文件/测试/文档完成不等于实时已加载。
- 未重启前不能把 3080 的 `/okf/net/memory` 响应当作新口径证据；未做重启后的浏览器复验。
- 免费模型只写 skill 草稿；未做独立用户/agent 使用回看、效果数字、多语言 skill 或面板内帮助按钮。
- 面板仍保留 P0-B 的只读覆盖会计/未接线清单（现为 24+9+30+17）；P0-C 清理未做。
- `CTL-09` 不新增开关；`CTL-04/05` 仍为 partial，`CTL-10` 仍为 O partial；5 项后续候选与其余小缺口在 B 待办。

## 依据

- 当前状态口径：[12 覆盖](../../docs/plans/12-memory-coverage-v1.md) §5.6、[13 开关](../../docs/plans/13-memory-switches-v1.md) §10.1；实现记录 [17](../../docs/plans/17-memory-skill-and-panel-guide.md)。
- 关联：P0 清理与诚实重标注决定、WIRED 约束、两页 UI 决定、记忆运行时接口。
