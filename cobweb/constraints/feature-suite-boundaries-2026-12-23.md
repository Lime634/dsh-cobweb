---
type: Constraint
title: 功能套件的边界与证据约束（2026-12-23，2026-12-25 补记忆覆盖，2026-12-26 补首期实现与面板子集）
description: 功能套件是设计目标不是现状；设置是功能的可选化；记忆先逐项覆盖 8 个记忆类+7 个相邻提供者+OKF、对账无缺项，再做方法开关；2026-12-26 落地记忆首期切片、面板子集（两页整合后为设置页「记忆」子区）、P0 清理与诚实重标注、CTL-09 memory skill/指南（默认 manual、6 工具、/memory、候选/人确认、注入/捕获；24 项已实现·恒开/命令用 + 9 项恒开不变量/接口只读；30 项未接线 partial 与 17 项 design；通用 HTTP/全量设置页/多数方法未做）；记忆单元 7→11（套件 50→54）；64 个案例是同源参考、不是过程验证；单插件按功能重写、借鉴实现方式、不依赖/不照搬上游；现有 cobweb 是 CORE-10；已装插件只共存/导入/替换，高风险默认关。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:13.005Z" }
paths: [ docs/plans/08-feature-units-v1.md, docs/plans/09-plugin-integration-v1.md, docs/plans/10-settings-and-presets-v1.md, docs/plans/11-case-design-v3.md, docs/plans/12-memory-coverage-v1.md, docs/plans/13-memory-switches-v1.md, docs/plans/14-memory-first-slice.md, docs/plans/memory-coverage/primary-a.md, docs/plans/memory-coverage/primary-b.md, docs/plans/memory-coverage/adjacent.md, docs/plans/memory-coverage/okf.md, docs/plans/memory-coverage/deja-upstream.md, src/memory/implemented.js, cobweb/overview.md, skills/memory.md, skills/cobweb.md, docs/plans/16-two-page-web-ui.md, docs/plans/17-memory-skill-and-panel-guide.md, test/memory-skill.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-feature-suite-direction.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-plugin-integration.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/strategic-evidence-2026-12-20.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-memory-coverage-order.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-runtime-boundaries-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/elements/memory-module.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-p0-cleanup-honest-labels.md" ]
tags: [ constraint, feature-suite, memory, coverage, switches, evidence, scope, runtime ]
---

## 当前有效

- **产品方向**：Tweakeroo 式单插件功能套件；64 个插件案例的功能按 11 子系统/54 单元/10 底座拆开重写（记忆覆盖后原 50 + MEM-8..11；其他 43 单元不变），实现方式借鉴现有插件/案例；功能清单是入口。见 [产品形态](../decisions/2026-12-23-feature-suite-direction.md) 与 [整合决定](../decisions/2026-12-23-plugin-integration.md)。
- **记忆先覆盖后开关**：先逐项收录 8 个 `dsh-plugin-memory` 源 + 7 个相邻记忆提供者（只取记忆面）+ 现有 OKF 的功能/接口，按 `M/O/I/X/D` 标记并映射到 12 个方法域；对账工具/命令计数、独立复核、未知单列；确认没有无标记/无落点项后，再做方法启闭。记忆单元 7→11（新增 MEM-8 写入治理与信任、MEM-9 可观测与审计、MEM-10 导入导出与迁移、MEM-11 控制面/配置/界面）；MEM-8..11 与 SAFE-3/MOD-3/CORE-1/2/6 共用引擎，不建第二套写门/模型/设置/知识库。见 [覆盖决定](../decisions/2026-12-24-memory-coverage-order.md)、[12 记忆覆盖](../../docs/plans/12-memory-coverage-v1.md)、[13 方法开关](../../docs/plans/13-memory-switches-v1.md)。
- **设置 = 功能的可选化**：每个单元不只是开/关，而是能力开关 + 多个可选项 + 若干默认预设 + 自定义（+ profile）；默认预设是起点，不是唯一答案；选项要标代价/失败条件/未知；同一作用域只能有一个主形态/真源，一个注入管线；高风险默认关，关闭保留数据；改到迁移/语义变化要提示并可回滚。记忆开关在 13 给“仅手动”安全基线 + 兼容轻量/平衡/OKF 按需/全量高召回 + 自定义；未实现的方法不显示为可开。见 [设置决定](../decisions/2026-12-24-settings-as-optionality.md) 与 [设置与预设](../../docs/plans/10-settings-and-presets-v1.md)。
- **记忆形态**：形态可选（OKF 图 / 单个完整 Markdown / 多个带标题 Markdown）；Markdown 为共同底座，OKF frontmatter 可选/渐进（来源/范围/信任/有效期/替代/refs）；裸 Markdown / Claude 的 `CLAUDE.md`、`MEMORY.md` / `AGENTS.md` / Obsidian 兼容；SQLite/BM25/向量是派生索引；`cobweb/` 仍是 typed OKF；默认预设可优先 Markdown 兼容，但不是唯一形态。见 [记忆形态决定](../decisions/2026-12-23-memory-okf-form.md)。
- **证据边界**：64 个案例由同一条蒸馏流水线、同一份写作要求产出；它们共用骨架首先是模板回音，不是“过程能跨目的/有效”的证明。它们只能当**来源、参照、候选问题单**；要验证过程，需独立原始材料分析、准确性抽检与向前试/结果回看。新的“选项案例”仍是同源素材的再整理，不是规律证明；见 [案例设计 v3](../../docs/plans/11-case-design-v3.md)。记忆覆盖的 8+7 源同样是同源快照；deja-vu 当前上游文档只作补充、非 pin；未知/未运行不写成覆盖或效果。
- **记忆首期已落地（2026-12-26，未发版；CTL-09 后）**：按 [13 §10](../../docs/plans/13-memory-switches-v1.md) 前两步实现注册表/配置、manual 安全基线、balanced 核心、6 个 `memory_*`、`/memory`、候选→人确认、默认关的注入与轮末摘录；`implemented.js` 为唯一状态口径（当前 **40 implemented / 34 partial / 17 design**；80 M/O 中 31/32/17；`CTL-04/05/10` 因面板/HTTP 子集改 partial；`CTL-09` 随 bundled memory skill/指南升 implemented）；未实现/不支持值/未实现工具组显式 `pending`；`memory_admin`/`memory_causal` 不注册。设置页「记忆」子区与面板专用 `/okf/net/memory` 已做子集（总闸/5 预设/11 个 WIRED/会话模式/候选通过-忽略/只读状态；24 项已实现·恒开/命令用 + 9 项恒开不变量/接口（7 I + 2 X）无开关；30 未接线 partial 与 17 design 只读）；通用 HTTP/RPC/管理 API、91/80 全量设置页、审批瀑布、模型总结捕获/后台/反思、语义/图/因果、外部/团队/同步/云/自更新未做；`balanced` 是部分实现；当前版本 0.4.0（2026-12-26 GitHub/个人索引，2026-12-27 npm）；`cobweb_*`/`/cobweb`/库/案例行为未动，旧项目/案例/理论/检索页已按 P0 删除（两页：蛛网/设置）。见 [首期决定](../decisions/2026-12-26-memory-runtime-first-slice.md)、[面板决定](../decisions/2026-12-26-memory-panel-buttons.md)、[CTL-09 决定](../decisions/2026-12-26-memory-skill-ctl09.md)、[P0 决定](../decisions/2026-12-26-p0-cleanup-honest-labels.md)、[14 首期实现记录](../../docs/plans/14-memory-first-slice.md)、[15 记忆面板首期](../../docs/plans/15-memory-panel.md)、[17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)、[记忆运行时边界约束](memory-runtime-boundaries-2026-12-26.md)、[记忆子系统](../elements/memory-module.md)、[记忆运行时接口](../interfaces/memory-runtime.md)。
- **设计不等于实现（其余仍是设计）**：`docs/plans/08-feature-units-v1.md`、`09-plugin-integration-v1.md`、`10-settings-and-presets-v1.md`、`11-case-design-v3.md`、`12-memory-coverage-v1.md`、`13-memory-switches-v1.md` 的其余目标（54 单元/10 底座全量、设置卡/完整设置页、选项案例、记忆多数 M/O、面板之外的通用 HTTP/RPC 与全量设置、其他子系统）均尚未落地；当前 0.3.1 原有行为、工具、项目网继续有效；旧页已删，两页面板与设置页「记忆」子区、`memory` skill/指南是已落子集（CTL-09），不是全量。不能把 12/13 的目标当现状，也不能把首期切片或面板子集当全量。
- **边界**：单插件、功能清单驱动；不安装/依赖/照搬 64 个上游；功能按功能单元自己重写，实现方式可以借鉴（看源码、学做法，不原样移植）；外部服务用自家 adapter；现有 cobweb 保留为 **CORE-10 知识/理由层**，不另建第二套知识库；`cobweb/` 项目决策/证据与通用记忆互引不复制，避免双真源；`memory_*`/`/memory`/自动捕获不写 `cobweb/`/库/案例/overlay。
- **“全部功能”**：全部可用、可开，不等于默认全开或同时全开；含桌面/远程/凭据/子代理/自动发送/自动审批/外部账号的单元默认关闭，首次开启要提示权限/风险；“全部功能”也不等于“所有选项同时生效”。记忆的自动捕获/后台蒸馏/语义嵌入/外部信任/团队同步/自动审批/自更新默认关，首次开启需确认；“关”不删数据。
- **与已装插件**：只做共存、只导入、替换（用户确认、可回滚）或不动；不自动停用第三方、不静默读私有数据、不改上游数据；一个共享面只能有一个 owner。
- **旧范围已被取代**：2026-12-20 收缩决定的“只做项目决策档案/不补通用记忆/不追普通用户唯一记忆位”不再作为当前产品范围；`strategic-evidence-2026-12-20` 里的竞争/资源数据仍作历史证据，但“不拼功能/不追用户量”不再约束套件的功能覆盖；“不把未验证当已证明、高风险默认关、先自用”仍成立。
- 不设验收/签字/报告；功能是否落地看真实实现与使用，不靠结构检查或同源案例证明。覆盖对账/独立复核不是内容正确证明；首期测试通过也不证明召回有效或预设好用。

## 相关

* [产品形态：一个 Tweakeroo 式功能套件](../decisions/2026-12-23-feature-suite-direction.md)
* [记忆先覆盖后开关](../decisions/2026-12-24-memory-coverage-order.md)
* [记忆开关首期决定](../decisions/2026-12-26-memory-runtime-first-slice.md)
* [记忆面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md)
* [记忆运行时边界约束](memory-runtime-boundaries-2026-12-26.md)
* [设置是功能的可选化：选项、默认预设与自定义](../decisions/2026-12-24-settings-as-optionality.md)
* [记忆形态：形态可选，默认预设 Markdown 兼容](../decisions/2026-12-23-memory-okf-form.md)
* [整合：现有 cobweb 做知识层，64 插件只做参考，已装插件共存/导入/替换](../decisions/2026-12-23-plugin-integration.md)
* [功能单元清单](../../docs/plans/08-feature-units-v1.md)
* [12 记忆覆盖](../../docs/plans/12-memory-coverage-v1.md) / [13 方法开关](../../docs/plans/13-memory-switches-v1.md) / [14 首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [设置与预设](../../docs/plans/10-settings-and-presets-v1.md) / [案例设计 v3](../../docs/plans/11-case-design-v3.md)
* [与已有插件怎么结合](../../docs/plans/09-plugin-integration-v1.md)
* [战略证据与约束（2026-12-20）](strategic-evidence-2026-12-20.md)
