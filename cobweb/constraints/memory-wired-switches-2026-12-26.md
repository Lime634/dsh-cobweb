---
type: Constraint
title: 首期可拨开关只有 11 项（WIRED）：24 项已实现·恒开/命令用（无需开关）+ 9 项恒开不变量/接口只读；其余开关未接线，不接受 set、预设差异进 pending
description: "2026-12-26 记忆首期（P0-B 后，CTL-09 更新）：只有 CAP-01/CAP-02/STO-01/STO-02/INJ-01/INJ-04/INJ-05/INJ-06/INJ-08/LIF-01/WRT-01 能由 /memory set 或设置页「记忆」子区单独改并改变运行；其余 implemented 中 24 项 M/O 是已实现·恒开/命令用（无需开关），7 项不变量 + 2 项接口（CTL-02、CTL-09）恒开；30 项未接线 partial 与 17 项 design（5 后续候选 + 12 本期不做）只读，set 拒绝，预设改值进 pending:unwired，配置覆盖启动拒绝；CTL-09 随 bundled memory skill/指南升 implemented（X 接口），不新增开关、不改变 WIRED；面板不为未接线/design 项开控件。依赖/冲突/首期偏差只作 notices 提示，不改变 WIRED 集合。"
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:12.292Z" }
paths: [ src/memory/implemented.js, src/memory/config.js, src/memory/relations.js, src/memory/service.js, src/memory/command.js, src/memory/panel.js, src/net/api.js, client.js, index.js, docs/plans/12-memory-coverage-v1.md, docs/plans/13-memory-switches-v1.md, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, test/memory-wiring.test.js, test/memory-relations.test.js, test/memory-panel.test.js, test/memory-implemented-labels.test.js, test/client-wiring.test.js, skills/memory.md, skills/cobweb.md, test/memory-skill.test.js, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/memory-module.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-runtime-boundaries-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md" ]
tags: [ constraint, memory, runtime, wired, switches, no-fake-switches, p0 ]
---

## 当前有效

- **可拨 = 读这个值**：只有 `WIRED_METHODS` 11 项被首期运行时真正读取，能由 `/memory set` 或设置页「记忆」子区单独改并改变运行：`CAP-01` 显式写入、`CAP-02` 自动捕获、`STO-01` 主形态、`STO-02` 作用域、`INJ-01` 自动注入（含 trigger 首轮/后续/压缩门控）、`INJ-04` 压缩边界、`INJ-05` 内容形态（含 snippet 才给命中）、`INJ-06` 预算/条数、`INJ-08` 工具拉取、`LIF-01` 时效衰减、`WRT-01` 写入策略。来源：`src/memory/implemented.js` 的 `WIRED_METHODS`；`/memory status --json` 的 `wiredMethods`。
- **24 项已实现·恒开/命令用（无需开关）**：`implemented.js` 的 `IMPLEMENTED_UNWIRED_METHODS`（`STO-05/06/07`、`RET-02/05`、`WRT-02/08`、`LIF-02/04/06/08`、`PRJ-01`、`DEC-01/04/05/06`、`OBS-01/03/04`、`IMP-03/04`、`CTL-01/03/08`）。行为已实现、恒开或仅命令可用，**没有开关、无需开关**；`/memory set` 拒绝，预设改成不同值进 `pending:unwired`，配置覆盖启动拒绝。它们是真实行为，不要显示成“缺开关/未接线”的可拨项。
- **恒开不变量/接口（9 项，无需开关）**：7 项不变量 `WRT-06`、`KNW-01`..`KNW-06`（CORE-10 保留）+ 2 项接口 `CTL-02`、`CTL-09`；`implemented.js` 的 `IMPLEMENTED_INVARIANT_METHODS` / `IMPLEMENTED_INTERFACE_METHODS`，不计入可拨；成品面板不展示（台账见 `/memory status --json` 与项目记录）。40 implemented = 7 已接线 implemented + 24 恒开/命令用 + 7 I + 2 X。`CTL-09` 由 partial 升 implemented（补 bundled `memory` skill 与面板指南；无开关、不改运行时；见 [CTL-09 决定](../decisions/2026-12-26-memory-skill-ctl09.md)）。
- **未接线 partial（30 项）与 design（17 项）只读/不进成品面板**：4 项 partial（`CAP-02`、`INJ-04`、`INJ-05`、`WRT-01`）已接线、在可拨控件区；其余 30 项 partial 有可用子集但开关未接线（`CTL-09` 已随 memory skill/指南移出 partial）；面板不展示这些清单，台账见 `/memory status --json`。17 项 design 分 5 项后续候选（`CAP-03`、`IMP-02`、`CAP-04`、`LIF-05`、`RET-03`）与 12 项本期不做（`WRT-05`、`LIF-09`、`PRJ-02`、`PRJ-04`、`PRJ-05`、`PRJ-07`、`DEC-02`、`DEC-03`、`DEC-07`、`IMP-06`、`CTL-06`、`CTL-11`）。“不做”只表示本期不实现对应记忆运行时/开关，不等于删除注册表、数据或既有通道（`PRJ-04` 仍走项目/OKF，`DEC-07` 仍走 `cobweb/`）。
- **配置覆盖也拒绝**：`memory.methods` / `memory.options` / 运行时 `settings.json` 里覆盖未接线项会在启动/保存时抛 `E_MEMORY_NOT_IMPLEMENTED`；预设仍可携带这些值，但只在**相对基线改成不同值**时进 `pending:unwired`，不生效；与基线相同（尤其 baseline 恒开的项）不逐个 pending，由 `partialMethods[].wired=false` 或只读分类标明。
- **预设里的未接线差异必须可见**：`balanced` 的 `RET-04`/`INJ-02`/`LIF-02`/`LIF-07` 等、`compat` 的 `INJ-02`/`INJ-10`/`LIF-07`、`okf` 的 `RET-04`/`RET-07`/`INJ-02`/`INJ-03`/`LIF-02`/`LIF-07`、`full` 的 `RET-04`/`RET-06`/`INJ-02`/`LIF-07` 进 `pending:unwired`；`okf` 的 `STO-01=okf`/`STO-02` 含 `global`、`full` 的 `INJ-05=full-or-near-full` 进 `pending:value`；design 项进 `pending:design`。不得把“预设选了”当“已生效”。
- **wired 方法的行为必须是真读**：`CAP-01` 关 → 显式 write/import/命令 add 拒绝（自动捕获不依赖 CAP-01）；`STO-02` 与 `memory.scopes` 取交集；`INJ-01` trigger 参与首轮/后续/压缩门控（空=全允许）；`INJ-04` 关 → 压缩不触发重注入；`INJ-05` 无 snippet → 不给命中片段（如 okf 的 `map+summary`）；`INJ-08` 关 → 不注册 `memory_*`（`cobweb_*` 与 `/memory` 命令仍在）；`INJ-06` 只读 `maxTokensPerTurn`/`maxEntries`（extra 键不接受 `set`）；`LIF-01` 只读 `enabled/halfLifeDays/floor`；`WRT-01` 只读 `explicit/auto/risky`；`CAP-02` 只读 `enabled/trigger`；`STO-01` 只支持 `single-md`/`multi-md`；`STO-02` 只支持三轨。
- **notices 不改变可拨集合**：`relations.js` 的 `notices` 只按当前有效配置描述 11 个 WIRED 组合的实际后果（如 INJ-04 开而 INJ-01 关、INJ-01 开而 INJ-08 关、CAP-02 同步无 LIF-07 队列、INJ-05 摘要值只给地图/片段）；不把未接线/design 项变成可拨、不改变解析值、不把 `pending` 改成生效。完整 13 §9 表未逐条实现。见 [notices 决定](../decisions/2026-12-26-memory-first-slice-notices.md)。
- **面板控件 = 同一 11 项，不扩集合、不绕写门**：设置页「记忆」子区只渲染 `GET /okf/net/memory` 的 `controls.methods`（11 个 WIRED）；**P0-C 后成品面板不再展示只读完成度/覆盖台账**（24+9+30+17 清单与首期提示退出面板；`controls` 仅 `methods/presets/sessionModes`），台账留在 `/memory status --json` 与项目记录；没有“全量 91/80 项”设置页。不新增开关、不改可拨清单/顺序。面板 `set` 走同一 `service.setMethod` 与写门；`WRT-01` 额外只开 `explicit=direct/candidate/off`、`auto=candidate/off`，`risky` 只读保留并原样回传；历史/配置越界值（如 `explicit=ask`）不能静默改值或保存，须先选可用值；`INJ-06` 需两数字键、`LIF-01` 需恰好 `{enabled,halfLifeDays,floor}`。不要因为面板有按钮就把未接线项说成可拨。
- **别把“行为存在”写成“开关可开”**：`implemented`/`partial` 计数不等于可拨数；首期可拨是 **11** 个；无开关的是 **24** 项 M/O + **9** 项恒开不变量/接口（7 I + 2 X；共 33 项），不要用旧 32 口径或把 X 接口当可拨项。若后续要让某个未接线项变成可拨，先改 `implemented.js` 的 WIRED、在运行时真读该值、加测试、更新本约束与 14/15；不能只把它加进 UI/文档。
- **测试**：`test/memory-wiring.test.js` 覆盖 WIRED 集合、未接线 set 拒绝、配置覆盖拒绝、预设 `pending:unwired`、CAP-01/STO-02/INJ-01 trigger/INJ-04/INJ-05/INJ-08 的真实行为；`test/memory-tools-command.test.js` 覆盖工具/命令/总闸/工具组/预设热更新；`test/memory-relations.test.js` 覆盖 notices 与 pending 分开、不改值、不阻塞保存；`test/memory-panel.test.js` 覆盖 11 控件与 WIRED 对齐、P0-C 后 GET 无完成度字段/controls 仅三项、service 完整台账与 notices 过滤、WRT/INJ-06/LIF-01 补校、面板 set 不绕写门；`test/memory-implemented-labels.test.js` 覆盖 24+9/5+12 分类、40/34/17 与 11 WIRED 不变；`test/memory-skill.test.js` 覆盖 memory skill/面板指南与 CTL-09；`test/client-wiring.test.js` 覆盖两页、记忆子区无假开关、无只读台账/pending/实现标签与产品文案边界。

## 相关

* [记忆运行时边界](memory-runtime-boundaries-2026-12-26.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [记忆子系统](../elements/memory-module.md)
* [记忆开关首期决定](../decisions/2026-12-26-memory-runtime-first-slice.md)
* [首期依赖/冲突提示决定](../decisions/2026-12-26-memory-first-slice-notices.md)
* [P0 清理与诚实重标注决定](../decisions/2026-12-26-p0-cleanup-honest-labels.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [14 首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [记忆面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md)
