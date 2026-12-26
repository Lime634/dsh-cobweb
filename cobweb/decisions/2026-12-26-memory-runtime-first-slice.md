---
type: Decision
title: 记忆开关首期：先落注册表/手动与平衡核心/6 工具/人确认闭环
description: "把 13 §10 的首期切片做成真实运行时：91 项注册表与预设、manual 安全基线、balanced 核心、$STATE/memory 存储、6 个 memory_*、/memory 命令、候选→人确认、默认关的注入与轮末摘录；仅 11 个 WIRED 可单独拨，未接线项 set/配置拒绝、预设差异进 pending:unwired；复核后补 13 个非阻塞依赖/冲突/首期偏差 notices；面板/HTTP/高风险方法留待后续。"
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T08:02:55.890Z" }
paths: [ src/memory/catalog.js, src/memory/implemented.js, src/memory/config.js, src/memory/relations.js, src/memory/store.js, src/memory/service.js, src/memory/tools.js, src/memory/command.js, index.js, docs/plans/14-memory-first-slice.md, test/memory-catalog.test.js, test/memory-store.test.js, test/memory-service.test.js, test/memory-tools-command.test.js, test/memory-inject-capture.test.js, test/memory-relations.test.js, test/glue.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-memory-coverage-order.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-runtime-boundaries-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "case:c-33ed5acd4a", "case:c-fb47bd647c", "case:c-89bda20dcd" ]
tags: [ decision, memory, runtime, switches, first-slice ]
question_key: product.memory_runtime
options: [ 先落首期切片：注册表/配置 + manual 与 balanced 核心 + 6 个 memory_* + /memory + 候选/人确认 + 注入/捕获，未实现显式 pending, 一次铺满 91 项/80 个可配置 M/O 与完整设置页/面板, 继续只写设计/文档，不动运行时, 只做候选/人确认命令，不做注入/轮末捕获 ]
choice: 先落首期切片：注册表/配置 + manual 与 balanced 核心 + 6 个 memory_* + /memory + 候选/人确认 + 注入/捕获，未实现显式 pending
why: 13 §10 要求“不做 91 个 ID/80 个可配置项一次全上；先做能真实生效的最小切片，未实现的不显示为可开”。覆盖与开关稿已把 91 项/5 预设/依赖写清；再只写文档不会暴露真实开关、候选/人确认、注入/捕获与 `cobweb/` 边界的问题。一次铺满则会把未实现方法做成假开关，或把高风险（自动写出、外部/团队/同步/因果/自更新、审批瀑布、语义/向量）在没有真实使用回看前打开。先落切片能验证：默认 manual 零自动面、候选只人确认、未实现显式 pending、项目知识网不被 `memory_*` 写；面板/HTTP 与高风险方法留到后续，不假装完成。选择“只做命令不做注入/捕获”会使 `balanced` 无法真实生效，也不足以验证“默认关 → 开”的开关闭环，因此不取。
decided_at: "2026-12-26T15:15:00+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-memory-coverage-order.md", role: constraint, effect: 首期只能基于已对账的 91 项/80 M/O 与 5 预设做真实子集，不能另起一套方法或把未实现写成已实现, evidence: 该决定要求先覆盖后开关、未实现不显示为可开；13 §10 给出“先做能真实生效的最小切片”的顺序与“不接假执行”的要求 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", role: constraint, effect: 开关必须是功能的可选化：基线+预设+自定义要落到真实执行；默认只是起点，未实现/高风险要明确, evidence: 该决定要求能力开关、可选项、预设与自定义四层；预设不是唯一答案；关闭保留数据；未实现/高风险不假开 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", role: framing, effect: 通用记忆首期用 Markdown 为共同底座（single-md/multi-md），每作用域一个主形态/真源；cobweb/ 仍是 typed OKF，不随记忆主形态切换, evidence: 该决定把 OKF 图/单文件/多文件作为可选形态，Markdown 为共同底座；要求一作用域一真源；项目知识网仍 typed OKF }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", role: constraint, effect: 不设验收/不把同源材料当验证/不双真源/高风险默认关；首期只能报告已落地与缺口，不能声称效果或全功能, evidence: 约束要求设计不等于实现、案例只是来源、不设验收/签字；记忆自动捕获/外部/同步等高风险默认关 }, { node: "case:c-33ed5acd4a", role: option, effect: 把“候选/提案→人确认→verified”与写门/审计作为首期必须真实存在的闭环，而不是只做直接写, evidence: memento 案例的 write_gate/budget/audit 与提案链；若无候选与人确认，自动写与记忆信任会退化成无门直写, version: "snapshot:sha256:cf0f13df8a3391ffd4ec71ecdb76bdd941bd7198c6d1ae96fd8bc9bf781c2fd2" }, { node: "case:c-fb47bd647c", role: option, effect: 采用 candidate/verified/disputed/superseded 状态机、注入审计与快照/压缩边界作为首期注入与捕获的参照, evidence: auto-memory 案例的 trust_model、snapshot/compaction、audit_channel；首期据此只注入 active、候选不注入、捕获只产候选, version: "snapshot:sha256:f3adfa9dd4b068c6c32641d802a9793b5701988956dcb9cded8ba4d2527e44b1" }, { node: "case:c-89bda20dcd", role: option, effect: 首期不照搬多 Provider/Source×Strategy/76 RPC；只保留本地单策略与可测的开关/注入语义, evidence: mnemon 案例的 composition/view_freeze/compaction 与 RPC/Provider 面；首期不做第三方 Provider 与完整控制面，避免在未验证前铺开, version: "snapshot:sha256:696b782abc5b1db84fc2334554314d8bd1e2ae4bacf488c009793970114d3af7" } ]
alternatives: [ { option: 一次铺满 91 项/80 个可配置 M/O 与完整设置页/面板, rejected_because: 会把大量未实现方法做成假开关/空转；高风险（自动写出、外部/团队/同步/因果/自更新、审批瀑布、语义/向量）没有真实使用回看就打开；面板/HTTP 还要处理上下文、鉴权与 UI 走查，首期无法诚实交付。 }, { option: 继续只写设计/文档，不动运行时, rejected_because: 覆盖与开关稿已完成；再写文档无法验证真实写门、候选/人确认、注入/捕获与默认关是否成立，也无法暴露实现层的假开/漏读/回滚问题。 }, { option: 只做候选/人确认命令，不做注入/轮末捕获, rejected_because: balanced 的“首轮地图+命中+压缩后重注入+轮末候选”无法真实生效；开关只剩显式工具，无法验证默认关/开、预算/去重/模式门控与自动面只碰 active 等关键边界。 }, { option: 把面板/HTTP 与 OKF 原开关并入首期, rejected_because: 面板/HTTP 无会话 cwd 的项目上下文与鉴权/CSRF 需要单独设计；OKF 原开关继续独立、CORE-10 保留；强行并入会扩大首期并增加假开/越界风险。 } ]
outcome: { at: "2026-12-26T16:10:00+08:00", evidence: "docs/plans/14-memory-first-slice.md（含 §3.5 复核补强与 §3.7 notices 补强）；src/memory/catalog.js、implemented.js、config.js、relations.js、store.js、service.js、tools.js、command.js；index.js 的 memory:recall/syncMemoryRuntime/session/event；test/memory-*.test.js（7 文件）、test/glue.test.js；node --test test/*.test.js（88 文件/767 项通过）；重启后的 3080 会话 memory_status/search/review 只读调用成功（15:52）；notices 补丁在 15:48 重启之后写入，待下次重启加载实时进程", numbers: { MO_design: "17", MO_implemented: "31", MO_partial: "32", configurable_MO: "80", design: "19", implemented: "39", memory_tests: "85", memory_tools: "6", methods: "91", notice_codes: "13", partial: "33", test_files: "88", tests: "767", wired_switches: "11" }, observed: "首期运行时已落地：91 项注册表与 5 预设 + custom；manual 首启默认；balanced 核心（multi-md 迁移、轮末摘录→候选、注入地图+命中、预算/去重/压缩重注入）；6 个 memory_*；/memory 命令面；候选→人确认→verified；本地存储/审计/备份/导出导入/迁移/健康；默认 manual 不订阅 session/event、不注入。只有 11 个 WIRED 方法能由 /memory set 单独改并改变运行；其余 implemented/partial 是行为恒开/命令可用但开关未接线，set/配置覆盖拒绝，预设改值进 pending:unwired；未实现/不支持值进 pending。复核后补强：verified 内容变更在任意状态降级（含 dispute→改内容→restore）；人可 approve active 未核实条目重新确认；关作用域后按 id 更新拒绝（读仍可）；custom 在 config/runtime/setPreset 一致，preset 切换清运行时覆盖并提示；INJ-06 范围 60–2000/1–20；reindex 损坏拒绝静默丢条目；restore 还原 audit/injections；手改坏 id 不越界；审计/备份/trash reason/label 脱敏。复核后另补 13 个非阻塞 notices（依赖/冲突/首期偏差；见 decisions/2026-12-26-memory-first-slice-notices.md）：不改解析值、不阻塞保存、不进 pending；/memory status/preset/set 与 --json 展示；覆盖 INJ-04↔INJ-01、INJ-01+INJ-08 关、CAP-02 同步首期/触发点/写策略、CAP-01 写策略、作用域全关/回退、INJ-05 摘要值。重启后的 3080 会话只读调用 memory_status/search/review 成功；未做记忆 UI/写入/真实使用回看。未做：面板/HTTP、模型总结捕获、审批瀑布、语义/图/因果、外部/团队/同步/因果/自更新；balanced 部分实现；13 §9 完整依赖/冲突表未逐条落；0.3.1 版本号与 cobweb_*/五页面板未动。" }
review: { at: "2026-12-26T15:34:00+08:00", note: "独立审查（最终快照 ffddad…/code 6beac7…，只读仓库 + 复现脚本）未发现阻断；762/762 全量与 80/80 记忆/接线测试通过；WIRED 11、人确认/降级、作用域、custom、reindex、坏 id、脱敏均复核。决定范围（首期切片）成立，但非 13 §10 全量：面板/HTTP、依赖/冲突校验、持久快照、审批瀑布、自动捕获隐私口径（用户原话入 project 候选）、模型 archive/dispute/supersede verified、restore 缺失文件语义、跨进程锁竞态等仍待拍板/后续；真实重启后 3080 会话与使用回看未做。详见 14 §3.6。（15:34 快照；此后 15:48 重启并做只读走查、补 13 个非阻塞 notices，见 outcome。）", verdict: 成立 }
---

## 决定

按 [13 §10](../../docs/plans/13-memory-switches-v1.md) 做**首期运行时切片**，而不是一次铺满 91 项或继续只写设计：

1. **注册表/配置**：91 项/80 可配置 M/O/5 预设进 `src/memory/catalog.js`；`implemented.js` 标 39 implemented / 33 partial / 19 design；`memory` 配置 + `$STATE/memory/settings.json` 运行时覆盖 + `/memory on|off|preset|set|tools|mode|reset`；非法值启动拒绝，未实现/不支持值/未实现工具组进 `pending`。依赖/冲突/首期偏差另出非阻塞 `notices`（见 [notices 决定](2026-12-26-memory-first-slice-notices.md) 与 14 §3.7），不改值、不阻塞、不进 `pending`；13 §9 全表/硬拒绝未做。
2. **manual 基线 + balanced 核心**：显式写/读/搜索/更新/归档/恢复/取代；`$STATE/memory/{user,projects,sessions}`；single-md/multi-md 与迁移；候选→`/memory proposals|review` 人确认→`verified`；默认关的 `memory:recall` 注入（地图+命中、预算/去重/压缩重注入）；`turn/end` 轮末摘录→候选（确定性，不是模型总结）。
3. **未实现明确**：`memory_admin`/`memory_causal` 不注册；面板/HTTP、审批瀑布、语义/图/因果、外部/团队/同步/云/自更新、后台/反思/技能演化、模型总结捕获均未做；design/partial 逐项在 `implemented.js` 的 note 与 `pending`/`status --json` 里。
4. **不碰 CORE-10**：`cobweb_*`、`/cobweb`、库/案例、五页面板、`cobweb/` 保持原样；`memory_*` 与 `/memory` 不写 `cobweb/`；项目决策/证据仍只走 `cobweb_write`/`/cobweb`。OKF 原开关继续独立，不并入 `/memory`。

实现记录见 [14](../../docs/plans/14-memory-first-slice.md)，接口见 [记忆运行时接口](../interfaces/memory-runtime.md)，边界见 [记忆运行时边界约束](../constraints/memory-runtime-boundaries-2026-12-26.md)。

## 为什么先做这个切片

- 覆盖/开关稿已经把 91 项、5 预设、候选/人确认、注入/捕获、默认关与高风险边界写清；再写文档不验证实现，容易出现“文档上全有、运行里假开/漏读”。
- 一次铺满会逼着把未实现方法做成空转开关，或把高风险能力（自动写出、外部/团队/同步/因果/自更新、审批瀑布、语义/向量）在无真实使用回看前打开；违背“高风险默认关/未实现不显示为可开”。
- 只做命令不做注入/捕获，`balanced` 就无法真实生效，也验证不了“默认 manual 零自动面 → 用户选择后开”的开关闭环与“自动面只碰 active”的边界。
- 先把写门/人确认/审计/回滚/脱敏做真，再谈更多方法：这些是后续所有记忆方法的共享底座；先铺开关会把底座问题放大。

## 代价与后果

- 首期“能开”的方法远少于 91 项；`balanced` 也只是部分实现（摘要/全量/语义/后台/审批瀑布等未做），`okf`/`full` 的某些值进 `pending`。用户需要看 `/memory status` 与 14 的清单，不能按 13 的完整目标理解。
- 面板/HTTP 未做，人确认只能走 `/memory`；`CTL-04/05` 仍 design；没有 UI 走查。
- 自动捕获是确定性摘录，价值有限、噪声可能高；默认 manual 关闭；balanced 下也只产候选。是否做模型总结/反思/后台，留待后续实测。
- 候选 `supersedes` 在人确认时才取代旧条目；内容变更降级 verified；这比“自动覆盖”多一点人工摩擦，换取信任链不被自动写绕过。
- 依赖/冲突只有 13 个非阻塞 notices，不是 13 §9 全表；用户/模型看到提示后仍需自行调整，工具不会自动改值或拒绝。
- 版本仍 0.3.1；未发版。15:48 重启后的 3080 会话已加载首期代码并做过 `memory_status`/`memory_search`/`memory_review` 只读走查；notices 补丁在该次重启后写入、待下次重启加载；未做写入/UI/真实使用回看。

## 后续

- 独立审查的阻断/重要项修复（第 1 项已用 notices 补强；其余待拍板：自动捕获隐私口径、模型 archive/dispute/supersede verified、restore 缺文件语义、跨进程锁竞态等）；下次重启加载 notices 后的只读/写入走查；小范围真实使用回看。
- 是否做面板/HTTP、OKF 开关展示、模型总结捕获、后台整理/反思、审批瀑布、语义/图/因果、外部/团队/同步：逐项按“覆盖→开关”再开，不先把 design 改成 implemented。
- 是否把 13 个 notices 扩成 13 §9 全表、硬拒绝/自动禁用或持久化提示：需另拍板。
- 候选值（INJ-06 800/6、LIF-01 30 天/0.5、capture 长度）待真实失败/漏召/成本后调；不把当前值写成实测。

## 相关

* [记忆开关首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [首期依赖/冲突提示决定](2026-12-26-memory-first-slice-notices.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [记忆运行时边界约束](../constraints/memory-runtime-boundaries-2026-12-26.md)
* [记忆先覆盖后开关](2026-12-24-memory-coverage-order.md)
* [设置是功能的可选化](2026-12-24-settings-as-optionality.md)
* [记忆形态](2026-12-23-memory-okf-form.md)
* [功能套件边界约束](../constraints/feature-suite-boundaries-2026-12-23.md)
