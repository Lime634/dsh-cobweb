# 独立复核：8 个记忆源 vs 12/13（primary 组）

- 复核对象：`12-memory-coverage-v1.md`、`13-memory-switches-v1.md`、`08-feature-units-v1.md` 的 MEM 部分、`memory-coverage/primary-a.md`（memos/memento/deja/fish）、`primary-b.md`（mnemon/prime/meow/auto）；`deja-upstream.md` 仅作非 pin 补充核对。
- 快照：12 `sha256:788006422c23173fe033c1a699016218a19d52b91590c0e630bb9911609915dc`（2026-12-25 00:08:52，377 行）；13 `sha256:1b381d287f6594a0881a433eabe30509d09854a9ef093f31cf490f228b3bc807`（00:04:05，262 行）；08 `sha256:342360c7…`；primary-a `c9ba2ca3…`；primary-b `e00350c3…`。复核期间 12 仍在被并发修订；**以下行号以 12 的 `7880…` 快照为准**，短引文用于对消行号漂移。
- 只读：未运行插件/模型/MCP/网络；未改 12/13/08/附录/项目文件；只写本文件。**本复核只做覆盖核对，不作效果/通过结论**；未发现≠不存在，未知项以附录为准。
- 口径：8 源以 pin 快照（primary-a/b）为准；deja 的 9 modes/hooks/FTS/team/vault 等来自 `deja-upstream`（非 pin），单列为证据口径问题（M-11）。08 MEM 作为结构/约束对照；相邻 7 与 OKF 由另一复核覆盖，本文件不代替。
- 相对 lead 已修项：auto 4 tab（§4/§7/§8.1 已一致）、prime 槽位改挂 status/write/forget、memos Hub、prime extMemory、memento 只读 MCP/seed/审批载荷、auto Procedure/跨项目/事件回放、fish 工作区/分支/人称、project-manager landfill、project-memory 审计影子/晋升衰减、causal metrics、memoir 自动蒸馏/写前候选/语言切换等**不重复报**；下面只列当前稿仍存在/新发现的问题。

## 0. 结论摘要

- 阻断 **4** 项：B-01 目标接缝表错标 5 源；B-02 prime 默认 17 注册点在目标默认面被吞掉 9 个；B-03 安全/一致性底线仍写在可关的 M/O 里（CORE-10、OBS、fail-open、disputed 过滤）；B-04 memento/候选的“人工确认”入口在目标命令/面板无落点。
- 重要 **14** 项：meow 项目层/锚定与 home 语义；memos 的 profileId/home/namespace/修复脚本；deja `restore` 错标；deja `install --auto`/每日发布检查 vs 零自动/零外发；单 M 承载“开+关”子能力；基线“零自动注入”与项目指令/OKF 地图冲突；§5.1 吸收工具清单不完整；mnemon Source×Strategy/参与拓扑/Provider 默认未进 13；prime MMF/mdSync/快照回灌/人格审计；deja/prime TUI；deja 非 pin 证据未逐行标注；13 类型/数量口径；13 首次默认自相矛盾；08 MEM-10 “备份默认关”与 13 基线冲突。
- 建议 **7** 项：13 数字/单位来源；重叠 ID 的 canonical owner；各源残留部分映射（fish/memento/mnemon/deja/prime/auto/meow）；D 标记未逐项落表与 memos Hub 运维/分享边界；STO-01 JSON/SQLite 主形态与 08 MEM-2 口径；附录 fish 34 vs 35；memento 审计保留/可见集等小项。
- 最优先修 3 项：① B-01 §5.3 接缝表（否则 5 个源的注入/压缩/整合会挂错钩子）；② B-02 prime 默认面 + B-04 人工确认入口（否则默认少 9 个能力、提案链无法闭环）；③ B-03 安全底线/不变量与 13 基线（否则“关一个开关”可能关掉 CORE-10/审计/失败方向）。

---

## 1. 阻断

### B-01｜§5.3 目标接缝表错标 5 个核心源，且缺 `systemPrompt` / `agent/turn-stopping` / `agent/disposed` 接缝（阻断）

**引用**：12:241-248（短引文：`session/start / agent/created | … memento snapshot、… meow 首轮`；`agent/pre-step | … fish context、auto 首轮`；`user/message | … fish 动态 context`；`compaction/* | … auto 快照`；`turn/end | … meow 反思/dream、auto 自动整合`；`tool/pre-execute | … prime/auto 注入提示`；`approval | …`）。
**源证据**：
- memento：快照注入是 `systemPrompt.section` 在**会话首次 assemble** 冻结；无 `agent/pre-step`、无 `session/start`、无 `compaction` 注入（primary-a:319-330、367-376、372“无 agent/pre-step；无 systemPrompt.context；无各 session/flush/turn-end 注入；无 compaction 注入”）。
- auto：唯一自动通道是 `systemPrompt.section`（order 4000），首条真实 USER 后冻结；**没有** pre-step、message-side、compaction 监听；自动整合在 `agent/disposed`（root agent 销毁），不是 `turn/end`（primary-b:697-709、701“**不是**每轮写，而是 root agent 销毁/会话结束时的后台固化”；primary-b:703 `tools/pre-execute` 是 delete_all/prune 的 `ask`，不是“注入提示”）。
- fish：`systemPrompt.section` + `systemPrompt.context`；**无 `agent/pre-step`、无 `user/message`/session-event 监听**（primary-a:787-788、798“无 agent/pre-step；无 approval seam；无 session/event/turn-end 钩子；无 compaction 注入”）。
- meow：首轮/命中/重注入都在 `agent/pre-step`；反思在 `agent/turn-stopping`（steer 独立轮）；dream 在 `schedule`（`agent/turn-stopping` 只处理 dream 轮收尾）；`turn/end` 只处理 dream 失败/封存（primary-b:510-514、511-512）。
- OKF 项目地图在每次请求的 system prompt 通道（primary-a? 见 12:101“OKF 项目地图每请求”）；目标接缝表无 `systemPrompt` 行。
**问题**：这张表是“源接缝→目标接缝”的唯一映射，却按“源在什么时机注入”而不是“源实际挂哪个钩子”归并：memento/auto/fish/meow/OKF 五源的注入通道与表不符；`auto 自动整合`、`meow 反思` 被挂到 `turn/end`，`auto` 被挂到 `compaction`；`systemPrompt`/`system-prompt/assemble`、`agent/turn-stopping`、`agent/disposed`、`session/event`、`agent/request` 等实际钩子不在目标表。按此实现会把 `systemPrompt.section` 源全塞进 pre-step，或把 auto 整合从 `agent/disposed` 挪到 `turn/end`，行为/时序/前缀缓存都会错。`agent/pre-step` 的“prime/auto 注入提示”、`tool/pre-execute` 的“auto 注入提示”也不成立（auto 是硬删 ask；prime 写门在工具内 `memoryMutate`，无宿主 ask，见 primary-b:369）。
**建议修法**：按实际钩子重列 §5.3：
1. `systemPrompt.section/context`（含 `system-prompt/assemble`）：memento 首帧、fish hint/context、auto 索引、prime profile/指南、OKF 地图、mnemon guidance（primary-b:301-303、314）。
2. `agent/pre-step`：memos、prime、meow、mnemon、projects-mode（真正 pre-step 源）；deja hooks 单列“上游非 pin”。
3. `agent/turn-stopping`：meow 反思、mnemon finishTurn；`agent/disposed`：auto 自动整合/审计清理、dream；`schedule`：meow dream、prime L0-L3、mnemon idle review。
4. `user/message`：只留 deja per-prompt（及源里真实监听者）；fish 动态 context 归 systemPrompt，meow 命中归 pre-step。
5. `compaction/*`：mnemon/prime/meow/memento/deja；删 auto；`approval` 补 auto 硬删 ask；`tool/pre-execute` 改成 auto ask + mnemon confirmWrites + 项目写守卫，去掉“自动注入提示”。
6. 行尾标 pin/非 pin（deja）；覆盖方法列同步更新。

### B-02｜prime 默认 14 记忆工具 + 3 槽位 = 17；目标 `memory_manage` 默认封印吞掉 9 个默认开工具，§7“默认 17”与目标默认面不一致（阻断）

**引用**：12:224（`memory_manage`（可选组，默认封印）吸收 `memory_conflicts/resolve`、`memory_graph_admin/expand/search_graph`、`memory_room_admin/review`、`memory_ruminate*`、`memory_migrate_*`、…）；12:323（短引文：`默认组封印后 14 记忆 + 3 槽位 = 17`）；12:189；13:62（`CTL-01..05 开`，未定义工具组封印默认）。§5.1 未列 `memory_conflicts_rejected`（12:219-226）。
**源证据**：primary-b:284 明确：默认 14 = 核心读 4 + mutate 2 + graph 2 + ruminate 1 + room 2 + conflict 3；加槽位 3 = 17；技能默认关；默认封印的是 `graphAdmin`（3：reproject/migrate_relation/graph_admin）和 `legacy`（6：add/import/delete/update/ruminate_cancel/ruminate_status）。primary-b:242-268 逐工具列出 `memory_conflicts_rejected`、`memory_room_*`、`memory_ruminate`、`memory_graph_admin` 等。
**问题**：目标默认开启的只有 `memory_search/read/write/forget/status`（+槽位 3，若按 lead 说法迁到核心）；则默认开工具是 **5 + 3 = 8**，不是 17。源默认开的 9 个被归入默认封印的 `memory_manage`（或完全没列）：`memory_migrate_workspace_identity`（mutate 默认开）、`memory_search_graph`、`memory_expand_graph_node`、`memory_ruminate`、`memory_room_review`、`memory_room_admin`、`memory_conflicts`、`memory_resolve_conflict`，以及根本未出现在 §5.1 的 `memory_conflicts_rejected`。同时 `memory_manage` 还混入了源默认封印的 `memory_graph_admin`/`memory_reproject`/`memory_import`/技能等，打开该组会把“源默认封印”的东西一起放出来。13 基线只说 `CTL-01..05 开`，没有“哪些组默认封印”，也没有“默认 8 个工具”的目标口径；按 12 §5.1 实现，用户默认拿不到 graph/room/ruminate/conflict 能力，且 §7 的“默认 17”只是源侧计数，**不是目标默认**，与 lead 的“与目标核心工具一致”不符。
**建议修法**：
- 把 `memory_manage` 拆成两组：`memory_consolidate`（默认开，承接源默认开的 graph search/expand、room review/admin、ruminate、conflicts/resolve 读/裁决、migrate_workspace_identity；或把只读诊断/查询迁到 `memory_search`/`memory_status`）与 `memory_admin`（默认封印，承接 graph_admin/reproject/migrate_relation/import/skills 等）。补 `memory_conflicts_rejected`。
- 在 §7 prime 行明确写“源默认 17 → 目标默认 N（列出）”，不再用源计数暗示目标默认。
- 13 增加工具组默认封印表（哪些组默认关、开组需确认），与 §5.1 的“默认封印”对齐；`CTL-01` 的“开”不能只写“开”。

### B-03｜安全/一致性底线仍写在可关的 M/O 里：CORE-10、OBS、fail-open/写失败关闭、disputed/过期过滤、外部默认暂停（阻断）

**引用**：
- `KNW-01..06` 12:204-209 均为 **M**；13:63“KNW-01..06 保持现状开；**CORE-10 不因记忆开关而破坏**”；13:181“记忆总闸不能顺手关掉 CORE-10”；13:221“cobweb | CORE-10 现有；**不被记忆总闸关掉**”；13:146“89 项全部可逐项覆盖（不变量除外）”。
- `OBS-01..05` 12:167-171 均为 **M**；12:276 I-13“**注入/使用/漏召/token 可观察**”；13:60 只写“全开”，自定义可关。
- `RET-05` 12:93 M（含 `disputed`/`superseded`、失效/冲突、信任门）；`WRT-02` 12:117 M（含“disputed/superseded 不注入；人确认”）；12:271 I-8。源 auto：“disputed/superseded **永不注入**”（primary-b:752）；08:170 SAFE-3“争议/被取代不注入”。
- `INJ-09` 12:109 M（fail-open/原 decision、ack、注入审计）；`WRT-08` 12:123 O（写失败关闭/零落盘/回滚）；12:273 I-10“写失败关闭/保留原文；召回失败不阻断；审批不可用不当通过；超时原 decision”。
- `WRT-05` 12:120 O（“外部库默认暂停、只读共享”）；13:56 基线“外部/团队信任关”。
**问题**：12 §5.5 把上述写成不可关的不变量（I-8/I-10/I-13、CORE-10 的“不破坏”），但承载它们的开关是 M/O；13 §1 又说 M 可 on/off、O 选“无”等价于关，且“关=不产生新动作”。于是自定义里关掉 `KNW-01..06` 就会关 CORE-10；关 `OBS-01..05` 就违背 I-13“可观察”；关 `WRT-02`/`RET-05` 后 disputed/superseded/过期是否仍不注入、关 `INJ-09`/`WRT-08` 后是否仍 fail-open/零落盘，均无规则。13 §9 对 `WRT-02`/`RET-05`/`INJ-09` 只写了“人确认/不静默丢弃/默认关”，没有“关后仍保持底线”。08 MEM-9 的“关闭不影响记忆读写”也没有覆盖“关闭审计后不可观察”。
**建议修法**：把安全底线从 M/O 拆出，写入 I（§5.5 或 WRT-06 扩展）：① `KNW/CORE-10` 不随 `memory.enabled`/`methods` 关闭（KNW 由 13 排除，或改 I；记忆总闸只关通用记忆层）；② OBS 中注入审计/失败回执/成本硬上限不可全关（否则把 I-13 改为“可观察能力可开”并删去不变量措辞）；③ `disputed/superseded/过期不注入`、`写失败关闭/零落盘`、`召回失败原 decision`、`外部库默认暂停`列为恒开，M/O 只保留“候选流程/as_of/include_expired/信任标记”等可选部分；13 明确“关 X 后仍 …”。

### B-04｜候选/提案的“人工确认”入口在目标命令与面板无落点：memento `proposals approve|dismiss`、auto 候选/`dream.apply`、prime 冲突/room 审查（阻断）

**引用**：12:232 `/memory` 21 动词（`status … on|off`）**没有** `proposals`/`list`/`query`/`adapters`/`review`；12:258 面板清单“条目/项目/空间/健康/成本/审计/设置/导入导出/导入信任/图谱/Ask Agent/turn bar”**没有**候选/提案/审查；12:222 `memory_forget`、223 `memory_status`、224 `memory_manage` 均无 `proposals`；12:117 WRT-02“提案/审查队列；人确认”；13:210“WRT-02 候选/核实 | 人工核实入口…”；13:228“候选/核实（至少面板/命令确认）”；12:248 `approval` 行假设 memento 审批可走通。
**源证据**：memento `/memory` 11 动词含 `proposals`（含 `proposals approve/dismiss`），approve 才走 `service.add` 再走审批（primary-a:299、385、493）；`proposals` 是压缩摘要候选进入写入的唯一人工入口（primary-a:493）。auto `dream.apply`/候选 `verified` 只能人在面板/API 做（primary-b:678、750）；prime `memory_conflicts*`/`memory_room_review` 也是人工裁决/审查入口（primary-b:263-268）。
**问题**：目标把 `proposals` 命令、`adapters`、`list/query` 从 `/memory` 里省掉，面板清单又没有候选项/审查/待确认队列；`memory_manage` 里 prime 的 room/conflict 是默认封印的模型工具，不是“人确认”界面。结果：memento 的提案链无法 approve/dismiss（写审批无处触发）；auto 的候选/`dream.apply` 没有目标 UI；13 首期却要求“候选/核实（至少面板/命令确认）”。这不是“接口名不照搬”，是人工确认闭环缺失。
**建议修法**：`/memory` 增 `proposals`（list/approve/dismiss）或 `review`；`/memory` 补 `adapters`；面板清单加“候选/提案/审查/待核实”页；把“人工确认入口”单列为 X（`CTL-11` 或 CTL-04 子项）并在 §5.2/§5.4/13 §6/§10 引用；明确 `memory_manage` 的 room/conflict 是模型工具，不替代人工队列。

---

## 2. 重要

### M-01｜meow 项目层/`currentProject` 锚定与 `memory_project` 无落点；`memory_home` 被误当“记忆存储位置”；3 个 meow 工具未进 §5.1

**引用**：12:143 PRJ-01、147 PRJ-05、78 STO-02、95 RET-07、219-224、258、81（`meow home 预设` 在 STO-05“存储位置/后端/Provider”下）、320/324（meow 行）。
**源证据**：primary-b:486 `memory_project`（按 project 返回 rules+overview/structure/decisions/quotes/ops/todo 全景；**副作用**设会话 `currentProject` + `markProjectQueried`）；481 `memory_remember` 非全局 project 会锚定会话 currentProject；544“project 锚定决定命中面（全局或当前 project+全局）”；574 七层含 `project`（subcategory）；632 候选 4“当前 project 锚定”。`memory_home`：487“切换**全局数据目录**（同盘 rename/跨盘 copy；旧目录保留）”；530、619 明确指出全局 home 只影响 `trusted-workspaces`/`window-index`/`prompts`/日志/迁移状态，**记忆库始终在 `<workspace>/.dsh-meow/memory.db`**，“`memory_home` 不等于记忆库位置”。`memory_dream`：488 触发本窗口 dream。
**问题**：12 全表没有 meow 的 project 层/全景/锚定；PRJ-01/05 来源示例均无 meow；STO-05 却把“meow home 预设”放在“存储位置/后端”，与附录“home≠记忆库位置”相反，易被实现为“切 home 就切库”。`memory_project`/`memory_home`/`memory_dream` 在 §5.1 无归属（`/memory dream` 只覆盖命令；`memory_home` 不在 `/memory`；`memory_project` 不在 read/search）。
**建议修法**：PRJ-01/05 或新增“项目层/当前项目锚定”落点：加 meow `project` 层、`memory_project` 全景、`currentProject` 锚定/命中面；`memory_project`→`memory_read`/`memory_search`；`memory_dream`→`memory_manage` 或 `/memory dream`；STO-05 把“meow home 预设”改成“全局 home（日志/信任/语言包/window-index；非记忆库位置）”，并补 `memory_home` 落点；13 明确 PRJ-05 基线关时 meow project 层是否仍可读/锚定。

### M-02｜memos 的 `profileId`/`home` 命名空间、跨 profile 共享、preset 修复脚本、13 配置字段无落点

**引用**：12:81 STO-05（来源示例无 memos）、191 CTL-03（来源示例无 memos）、195 CTL-07（无 memos）、181 IMP-05（无 memos）、318（“13 配置字段”只在 §7 备注）、PRJ-07 未含 memos。
**源证据**：primary-a:170-171（`profileId` 默认 default；`home` 空=`$DSH_HOME/memos-plugin`）；96-104（`MEMOS_HOME`/`MEMOS_CONFIG_FILE`/`DSH_HOME` 优先级、默认目录、跨 profile 共享 home、多写者最后写胜、`profileId` 命名空间）；65（`migrate-dsh-preset-profile.mjs` 修复旧 preset 归属；只读计数/`--apply`/备份/事务/回滚）；181（`failOnStartupError`）；184-186（core config 字段/env）；247-248（candidate 18：跨 profile 共享 home + profileId 命名空间 + preset 修复脚本）；70（Viewer 10 view）。
**问题**：memos 是核心源，但 `profileId`/`home` 的命名空间、跨 profile 共享、旧 preset 归属迁移、13 个 Cordis 字段（含 `failOnStartupError`/`viewerPort`/`recallTimeoutMs`/`contextMaxChars`/`toolResultMaxChars`）在 12 的 M/O 行没有落点；§7 的“13 配置字段”不能代替方法表的开关/选项。13 的 STO-05/CTL-03/CTL-07/IMP-05 均未提 memos；按当前稿，memos 的命名空间/迁移/启动严格模式只能靠“面板/API”泛化承接。
**建议修法**：STO-05 加 memos `home`、跨 profile 共享、`profileId` 命名空间（并加“多写者最后写胜/非事务”注意）；CTL-07/STO-02 加 memos `profileId`/跨 profile；IMP-05 加 `migrate-dsh-preset-profile.mjs`（先干跑/备份/事务/回滚）；CTL-03 加 memos 13 键（含 `failOnStartupError` 与超时/上限）及 env；13 给 `profile`/namespace 与迁移默认/风险；`failOnStartupError` 归 WRT-08/CTL-06（启动失败方向）。

### M-03｜deja `restore`（恢复被覆盖代码）被错标为记忆恢复/备份/健康自愈；`delete` 语义未证

**引用**：12:132 LIF-04“deja forget/restore/delete”；12:134 LIF-06“deja doctor/restore”；12:180 IMP-04“deja vault/restore”；12:95 RET-07“deja blame…”。另 `deja-upstream:41` 把 `restore` 映射到 LIF-04/IMP-04（源补充自身的映射错误）。
**源证据**：primary-a:548 `restore`“恢复被覆盖的代码”；549 `blame` 追溯被覆盖代码来源；578“`restore`/`blame` 是代码恢复”；645“**未见备份/恢复记忆命令**；`restore`/`blame` 针对被覆盖代码”；deja-upstream:14、30-31“`deja restore` 恢复被覆盖文件片段”；deja-upstream:30 列 `delete`/`forget` 但未给 `delete` 语义；41“`remember`/`handoff`/`forget`/`restore` | … LIF-04、IMP-04”把代码 restore 混入记忆恢复。
**问题**：12 把 `restore` 同时列为记忆 LIF-04（归档/清理/恢复）、IMP-04（备份/恢复）、LIF-06（健康/自愈）；但 deja 的 `restore` 是代码恢复，`forget` 才是记忆删除；deja 的记忆备份/恢复在 pin 与上游文档中都没有。这样会把“代码恢复”当成记忆恢复来设计，并虚报 IMP-04/LIF-06 的 deja 覆盖；`delete` 是否指会话/记忆也未核。
**建议修法**：LIF-04 只留 deja `forget`（`delete` 标未证/待核）；IMP-04 删 `deja restore`，改“deja 记忆备份/恢复：未见/未知”；LIF-06 改 `doctor`（若有），`restore` 留给 RET-07/代码恢复说明；同步修 `deja-upstream:41`，并把 `restore` 放“代码恢复/非记忆”或 D 备注。

### M-04｜deja `install --auto` 自动改写多代理配置 + 默认每日发布检查，与“零自动/零外发”“不自动改写已装第三方插件”冲突

**引用**：12:194 CTL-06、12:321（deja `install/auto/all`）、12:308 §6.3“不自动停用/改写已装第三方插件”、12:235（`deja install` 保留接入面）；13:47“所有自动…关”、13:62“CTL-06 安装开、自更新关”、13:220（只列自更新）；12:191 CTL-03“deja policy/env”（未列 `DEJA_OFFLINE`）。
**源证据**：primary-a:543-544（`install --auto`“发现本机编码代理，写 MCP recall 配置；在支持的代理上打开 session-start recall；stage `~/.local/bin/deja` 并接线”；`--all` 仅 MCP 不装钩子）；566“`install --auto` 直接改写多个代理配置（高影响），快照**未见**备份/回滚/解绑实现”；567“每日 release check 由 Go 二进制内部执行（`DEJA_OFFLINE=1` 关）”；631-633（安装模式/网络模式）；deja-upstream:25（`install --auto` 接线）、33（`DEJA_OFFLINE=1` 关更新检查）。
**问题**：`install --auto` 会在用户未逐项确认的情况下改写多个代理的 MCP 配置并安装 session-start 钩子（自动注入），且快照无备份/回滚；deja 默认还有每日发布检查联网。12 §6.3 却写“不自动停用/改写已装第三方插件”，13 基线把 CTL-06“安装”设为开、同时“零自动/零外发/自动注入关”，但未把 `install --auto` 列为高风险/确认/备份/回滚对象，也未列 `DEJA_OFFLINE`/每日检查；13 §9 只有“自更新”一行，没有安装接线/daily check。按 13 基线实现，deja 的自动接线/每日外发与“零外发”冲突。
**建议修法**：CTL-06 拆分/标注：安装接线默认仅显式、可回滚、不自动改写已装代理；`install --auto` 列高风险（需确认/预览/备份/回滚/解绑），基线不自动执行；每日发布检查与 `DEJA_OFFLINE` 进 CTL-03/CTL-06，基线网络关；§6.3 改为“不自动停用；不静默改写已装第三方插件；经确认的 deja install 可显式接线并可回滚”。

### M-05｜一个 M 型 ID 承载“开+关”两个子能力，13 基线无法表达（CTL-06 最明确，另有 LIF-05/STO-06/LIF-04）

**引用**：12:194 CTL-06 M（“安装接线、启动/降级、设置热更新、自更新/版本检查、卸载/重置”）；12:133 LIF-05 M（“手动/后台”）；12:82 STO-06 M（“备份/归档/加密/回收”）；12:132 LIF-04 M（“手动/自动清理/保留期”）。13:53“STO-06 本地备份/回收站开、加密/云关”；13:57“LIF-04 手动归档/删除/恢复开、自动清理关”；13:57“LIF-05 手动整理开、后台自动整理关”；13:62“CTL-06 安装开、自更新关”；13:163-167 `methods: { <ID>: { enabled: true/false } }`；13:1 M=on/off。
**问题**：单个 `enabled` 布尔无法同时表达“安装开/自更新关”“手动整理开/后台关”“备份开/加密云关”。CTL-06 最明确：自更新没有别的 ID 承载，`enabled` 只能全开或全关；13 的基线与 §7 schema 不可同时满足。LIF-05 的“后台”可由 LIF-07/CAP-04 控制、STO-06 加密可由 WRT-07 控制、LIF-04 自动清理可由 LIF-07 控制，但 13 没有写这些替代控制；按 13 读就是同一 M 内开/关。
**建议修法**：拆 ID（如 CTL-06a 安装/接入、CTL-06b 自更新；LIF-05a 手动整理、LIF-05b 后台；STO-06a 备份/回收、STO-06b 加密→WRT-07；LIF-04a 手动删除、LIF-04b 自动清理→LIF-07），或把子能力降为 O 并在 13 基线写清“由哪个 ID 控制”。至少先拆 CTL-06，否则 13 §9 的“自更新默认关”无法落地。

### M-06｜基线“零自动注入”与 PRJ-04 常驻项目指令、KNW-05/OKF 项目地图、DEC-06 决策注入的“开”冲突

**引用**：13:47“所有自动写入/自动注入/…关”、13:55“INJ-01 自动注入关”、13:65“零自动捕获/零自动注入/零外发”；13:58“PRJ-04 项目指令/规则开”、13:63“KNW-01..06 保持现状开”、13:59“DEC-04/05/06/07 …开”；12:101 INJ-01“OKF 项目地图每请求”、12:146 PRJ-04“常驻指令/规则”、12:160 DEC-06“决策注入”、12:208 KNW-05“项目地图/库地图/子 agent 提示”、12:241-243 seam（projects-mode 指令/Dot guidance/OKF 地图）。
**问题**：PRJ-04 是“常驻指令/规则”，KNW-05 含项目地图/库地图/子 agent 提示，DEC-06 明确叫“决策注入”，OKF 项目地图是每请求自动注入；基线却同时打开 PRJ-04/KNW/DEC-06 并关 INJ-01，还宣称“零自动注入”。若 INJ-01 关真的停掉所有自动注入，这些开着的项不能生效（或 CORE-10 地图被停，违反 13:63/181/221）；若它们不受 INJ-01 管，则“零自动注入”不成立，基线需豁免说明。
**建议修法**：定义 INJ-01 的边界：仅控制“通用记忆召回注入”；CORE-10 项目地图/项目指令/决策证据是 CORE-10/PRJ 注入，由 KNW/PRJ 开关治理，基线可开；在 13 §3 的“零自动注入”后加括号豁免，并把 DEC-06 拆成“决策影响/证据（可查）”与“决策注入（随 INJ-01）”。否则至少把 PRJ-04/KNW-05/DEC-06 在“仅手动”中关掉。

### M-07｜§5.1“吸收的源工具”清单仍不完整；§5.1 注要求“每个源工具必须落到某族或 /memory/面板/API”，但没有逐工具对账

**引用**：12:219-226、228；§8.2 判据 3（12:352）；§8.1 仍“待复核”（12:335-344）。
**未在 §5.1 出现（逐项核对）**：
- **mnemon**：`mnemon_link`（primary-b:45，图谱写边）、`mnemon_view_action`（35，View 动作写）、`mnemon_memory_body_create/update/merge`（47-49；12:81 刚把它们放进 STO-05 选项，但 §5.1 仍无工具落点）、`mnemon_subagent_result`（53，内部工具，应注明“非模型面/排除”）。
- **meow**：`memory_project`、`memory_home`、`memory_dream`（primary-b:486-488）；`memory_project`/`memory_home` 同时是 M-01。
- **prime**：`conversation_search`、`memory_read_scene`、`memory_conflicts_rejected`（primary-b:247-248、267）；`memory_search_graph`/`memory_expand_graph_node` 在 `memory_manage` 里（B-02）；`memory_receipts` 在 status（ok）；`memory_ruminate_status` 被 `ruminate*` 覆盖。
- **deja**：`deja` 的 `remember`/`handoff` 不在 `memory_write`（12:177 只在 IMP-01 列 `deja remember`；12:235 只写 CLI 映射）；`deja mcp --context-search` 只读 profile 与旧六工具名（deja-upstream:14-15）无落点。
- **memos**：`memos_skill_get` 未进 §5.1（12:318 已在 §7 备注“skill_get 记 use/trial”，OBS-02 有 use/trial；但工具族里没有；`memory_read` 可承接，需写明）。
- **auto**：`memory_read` 泛化可承接；`memory_list` 在 status（ok）；`auto` 的 `memory_delete_all`/`memory_prune` ask 未在 `approval` 接缝（B-01）。
**问题**：§5.1 是“模型工具/源工具”对账的主表；当前多源工具没有名字，也没有“归 /memory/面板/API”的映射。§8.2 判据 3 要求每个 M/O 有目标接口、判据 1 要求工具/命令有名字或计数；这些工具既不在 §5.1，也不在 §5.2 的 `/memory` 动词里（`mnemon_link`/body_*、`memory_project`/`home`、`deja remember/handoff` 等），无法对账。
**建议修法**：补 §5.1 吸收清单或加一张“未进 memory_* 的源工具→`/memory`/面板/API/排除”表；对内部工具（`mnemon_subagent_result`）标“内部/非模型面”；给 `memory_project`/`memory_home`/`memory_dream`、`mnemon_link`/`view_action`/`body_*`、`conversation_search`/`read_scene`/`conflicts_rejected`、`deja remember/handoff/context_search` 明确定位。

### M-08｜mnemon 的 Source×Strategy/参与拓扑/Provider 策略：只在 STO-05 加了一个选项，13 无开关/默认/依赖/风险

**引用**：12:81 STO-05 选项“Source×Strategy 组合/增强策略；记忆空间创建/更新/合并”；12:322 目标“Provider/策略”；12:191 CTL-03 只列“mnemon”；13:53 基线“STO-05 本地”；13 §5 各预设未提 STO-05/Provider/策略；13 §9 无 Provider/策略行；13 §11 高风险清单（239）未含第三方记忆 Provider。
**源证据**：primary-b:159-167（36 顶层字段；`memoryTopology` 四通道 recall/write/projection/maintenance = off/manual/automatic；`recallMode`/`writebackMode` guided|off；`persistenceStrategy` manual|automatic；`remoteAccess` read-only|trusted-host；sources 4 全开、strategies 默认只选 `default-three-tier`，`general`/`auto-capture`/`light-context`/`scoped` 默认禁用；providers：`mnemon-native`+8 第三方，第三方未配置关闭）；primary-b:205-213（候选 2“Source×Strategy 组合与热换”、10“Source 参与模式四通道”）、216（候选 13“Memory Space 自动选 Provider 策略”）、167（默认组合）；primary-b:95-106（Provider/策略/凭据）；13:239 高风险“自动捕获/后台蒸馏/语义嵌入/外部同步/自动审批/自更新/因果预测”。
**问题**：“Source×Strategy”现在只是 STO-05（存储位置/后端/Provider）里的一个选项，不是独立方法/ID；`memoryTopology` 四通道、4×5×9 组合、默认策略组合（三层默认、4 个增强策略关）、Provider 自动选择/手动策略、热换整图 swap/失败保留旧图、第三方 Provider 的网络/凭据/隔离，均没有 13 的开关、默认、依赖、风险与成本；13 基线“STO-05 本地”也不说明 Source/Strategy/Provider 默认。13 §9 的“外部/网络/凭据”只有泛化提示，没有把第三方记忆 Provider/增强策略列为高风险（`auto-capture` 是自动捕获型增强策略）。
**建议修法**：把“记忆源×策略×Provider×参与拓扑”提升为独立 O/M（如 `STO-08`/`CTL-11`）；13 写清默认（native、default-three-tier、4 增强策略关、第三方 Provider 关、participation off/manual/automatic）；把第三方 Provider/auto-capture/light-context 列为需确认/网络/凭据/隔离风险；目标接口给 `/memory`/面板/API（Provider/策略切换、热换失败回滚）；或明确它归 CTL-03/STO-05 并在 13 补上述内容。

### M-09｜prime 的 Markdown 投射/mdSync/MMF（memport）、快照回灌/清理、人格审计仅部分落点

**引用**：12:177 IMP-01 选项有“MMF 记忆包”，来源只有 `prime extMemory`；12:179 IMP-03 选项有“Markdown 投射”，来源无 prime；12:180 IMP-04 无 prime；12:82 STO-06 无 prime；12:132 LIF-04 有“prime 退场/恢复/清理”；12:122 WRT-07 只有“prime 脱敏/人格审计”；12:323 备注“成本/人格审计/room/skills 易漏”。
**源证据**：primary-b:399-400（`memExport{enabled=true}`→MEMORY.md/记忆库文件；`mem-reconcile` 四态/`mem-orphans`；`mdSync{enabled=false}` 反向同步写库需 `memoryMutate`；`memport` MMF v1.1，`enabled=false`，memport-scan 只读、预筛 3-gram Jaccard/2-gram Dice，写仍走 `memory_import`）；primary-b:334、376、450（`snapshots/l1-…`、`cleanup-retired` 唯一不可逆/默认干跑/全库快照+哈希校验/不一致一条不删、`snapshots-list`、`snapshot-restore` 默认干跑/`unretire`/`stillRetired`）；primary-b:378、460（人格泄露审计 `audit.enabled=true`、`intervalMs=86400000`、`autoRetire=false`、`audit/persona-leak.json`、高危 warn；蒸馏侧 `sanitizeText`/`scrubPersonaArtifacts`）；候选 12/20/22。
**问题**：MMF/Markdown 投射只是最近刚加进 IMP 选项，来源示例仍无 prime，无法看出 prime 是这些选项的来源；`mdSync`（反向同步写回）、`mem-export`/`mem-reconcile`/`mem-orphans`、MMF `memport`（默认关）没有 13 的开关/默认/风险。prime 的 `snapshot-restore`/`cleanup-retired`（默认干跑、全库快照、哈希校验、不可逆清理）没有进 IMP-04/STO-06，只在 LIF-04“退场/恢复/清理”里被概括；13 也未把“快照回灌/清理”列为高风险/确认/备份。人格审计是一个独立的后台审计/报告能力（只报告不删、`autoRetire` 默认关、写 `persona-leak.json`），只在 WRT-07 的“脱敏/人格审计”举例出现；OBS-03/04 与 LIF-07 定时、13 的默认/开关均未列。
**建议修法**：IMP-01 来源加 `prime memport/MMF`、IMP-03 加 `prime memExport/mdSync`、IMP-04/STO-06 加 `prime snapshots/cleanup-retired/snapshot-restore`；13 给 `mdSync`/`memport`/`cleanup-retired`/`snapshot-restore` 默认关/干跑/备份/回滚/确认；人格审计单列到 OBS-03/04（或 LIF-07 定时）并标 `autoRetire=false`、只报告；说明其与 WRT-07 脱敏的分工。

### M-10｜deja TUI（搜索/resume/在另一代理继续）与 prime TUI 只在 §7 计数，没有目标落点

**引用**：12:320 deja“TUI”；12:323 prime“TUI/设置/成本/图谱/room”；12:301“TUI/面板”；12:192 CTL-04 面板/设置/UI（无 TUI）；12:235 CLI（未列 TUI）；12:258 一个“记忆”页（无 TUI）；13 §8/§10 未提 TUI。
**源证据**：primary-a:540 `deja` 无参“打开覆盖所有代理历史的搜索界面；可读会话、resume、在另一代理继续”；589；candidate 7“CLI 默认搜索界面（读会话/resume/在另一代理继续）”；deja-upstream:30“`deja` 裸命令开 TUI”；primary-b:293 prime `/memory` 为 TUI/斜杠命令；301“TUI 是四插件里唯一自带终端只读面板”；候选人 24“TUI 只读面 + 唯一写闸”。
**问题**：§7 把 TUI 列为接口，但 §5.1/§5.2/§5.4 没有“TUI”；CTL-04 只列“面板/设置”，未含 TUI；deja TUI 的“resume/在另一代理继续”是跨代理续接能力，PRJ-03 只列 handoff/orient/context，没有 resume/continue；prime TUI 的只读 `/memory`/`injected`/`switch`/`rebuild` 只在 CTL-02 有命令，TUI 作为界面无落点。实现时可能丢掉 TUI 或“resume/继续”语义。
**建议修法**：明确 TUI 的目标：由 `/memory` + 面板替代（列出原 TUI 能力：搜索/resume/continue/prime 只读/注入回放），或保留 TUI 作为 CTL-04 接口；把 deja `resume/continue` 加入 PRJ-03 或新“任务续接”选项；13 说明 TUI 不单独设开关、随 CTL-04/CTL-02 出现。

### M-11｜deja 非 pin 能力在 §4 被当作来源示例，未逐行标注“当前上游/非 pin”；pin 覆盖被放大

**引用**：12:5/38（“deja 快照只有 README/package/launcher，其 MCP 工具/钩子等未知；另用当前上游文档做补充…明确非 pin”）；12:320 备注“当前上游文档补充（非 pin）”；但 §4 例如 12:89 `deja MCP 9 modes`、90 `deja FTS`、132 `deja forget/restore/delete`、82 `deja vault/lock/加密`、120 `deja team verify/retract`、146 `deja rules`、170 `deja log/stats`、101 `deja 当前 hooks`、104 `deja 当前 pre-compaction`、195 `deja 项目/agent`、191 `deja policy/env`、95 `deja blame/fix/how/orient/review` 等均无 `(非 pin)` 标记。
**源证据**：primary-a:510“源码可见性：readme-only（3 个文件）……Go 核心、MCP 工具实现、索引、hook 生成、handoff/restore/blame、update/sync 全在快照外”；659-673 未知（MCP 工具清单/session-start 注入格式/索引/BM25/restore/blame/handoff/warehouse/install/audit 全部未知）；deja-upstream:3-5“**不是 pin 的证据**，版本可能已漂移；所有条目标为‘当前上游文档’，不能当本快照事实”；53“不能拿它证明 pin 版本有这些功能”。
**问题**：§2.3/§7 有总注，但 §4 的来源示例没有逐行标；读者/实现者会把 `deja MCP 9 modes`、`deja FTS`、`deja team verify/retract`、`deja vault`、`deja rules`、`deja log/stats` 当成 pin 能力，进而认为 deja 的记忆面已被 pin 证据覆盖。实际 pin 仅能确认 CLI 动词（audit/install/handoff/repo/mcp/restore/blame/update/sync；search 是默认行为）、`.deja/memory.jsonl`、trust policy、handoff 五字段、6 平台包/`go install`、`DEJA_OFFLINE`；MCP 名称/数量/schema、索引/BM25、注入位置、restore/blame、install 回滚、audit --secrets 规则均未知。
**建议修法**：§4 所有 deja 非 pin 示例统一标 `deja(上游非 pin)`（或在 §4 加“deja 行除 pin 标注外均为上游补充”的强提示）；§8.2 判据 1/5 区分“pin 已验证/上游补充/未知”；§8.3 记录 deja pin 覆盖只到哪；`deja-upstream` 与 12 的映射同步修正（M-03）。

### M-12｜13 的类型/数量口径自相矛盾：“三种类型”列四种；`89 项全部可逐项覆盖（不变量除外）`；“89 个开关”

**引用**：13:8“四层与**三种开关**”；13:19“**三种类型**（来自 12 的类型列）”：M/O/I/X 四条（21-24）；13:5 正确写“89 项（44 M / 40 O / 4 X / 1 I + 14 条横切不变量）”；13:146“12 的 **89 项全部可逐项覆盖**（不变量除外）”；13:225“不做‘**89 个开关**一次全上’”；13:24“X（接口）……**不单独设“接口开关”**”；12:58 同口径。
**问题**：89 = 44 M + 40 O + 4 X + 1 I；真正可配置的是 84 个 M/O；4 个 X 按 13:24 不单独设开关；1 个 I（WRT-06）+14 条横切不变量恒开。`89 项全部可逐项覆盖（不变量除外）` 既把 X 当可覆盖开关，又只扣 I 一条；`89 个开关` 把 O/X/I 都算成开关；`三种类型`/`三种开关` 是旧稿残留（当前四条）。这会直接误导注册表/UI 口径（实现者按 89 个开关做，或把 X 也做开关）。
**建议修法**：统一为“**四类标记**（M/O/I/X；D 用于非记忆项）；**84 个可配置 M/O**（44 M + 40 O）；4 个 X 随 M/O 出现/隐藏；1 个 I + 14 条横切不变量恒开”；§6 改“84 项 M/O 可逐项覆盖，4 项 X 随 M/O，I 不可关”；§10 改“89 个 ID / 84 个可配置开关”；§11 “89 个 ID”保留。同时补 D 的落表（S-04）。

### M-13｜13 首次启用默认：§3“默认停仅手动/或要求选”、§4.2/§8“默认高亮平衡”、§7 `preset: balanced`、§11“待定”四种说法并存

**引用**：13:47-48“基线……首次启用默认停在这里（或要求用户选一个预设）；不静默启用自动捕获”；13:100“初始高亮：`平衡` 只是暂定高亮……首次启用仍应让用户看到 5 个预设……可以‘暂不启用/仅手动’”；13:162 `preset: balanced`（配置形状）；13:185“默认高亮 `平衡` 只是候选”；13:236“初始高亮：`平衡` 还是 `仅手动`；是否首次强制选；是否允许‘暂不启用记忆’”。
**问题**：同一首次启用行为有“默认仅手动”“默认高亮平衡”“`preset: balanced`”“待定”四种表述；`preset: balanced` 作为配置形状字段最像默认值，与 §3 的“默认停基线”和 §11 的“待定”冲突。`平衡` 高亮/是否强制选/暂不启用是 §11 待定，但 §7 已写成 balanced；实现者无法判断首启状态。用户要求“不改变 13 的预设设计，只指出冲突”，这里只列冲突不改设计。
**建议修法**：统一为一种：例如“首启默认 `manual`（仅手动）；UI 高亮 `平衡` 作为推荐但需用户确认；允许暂不启用；`preset: balanced` 仅示例”。或若选“首启平衡”，改 §3 与 §11；无论哪种，§7 的 YAML 标注“示例，不是默认”，§11 对应项定稿或从“默认”中拆出“高亮”。

### M-14｜08 MEM-10 “同步/备份默认关”与 13 基线“本地备份/回收站开、手动备份开”冲突

**引用**：08:69（MEM-10 约束“导入带 origin/信任；导出只读；**同步/备份默认关**；不改写源；凭据不导出；迁移可回滚”）；13:53“STO-06 本地备份/回收站开、加密/云关”；13:61“IMP-01/02/03/04/05/07 手动导入/导出/备份/迁移/信任开”；12:82/180（STO-06/IMP-04 M）。
**问题**：08 的 MEM-10 约束是“同步/备份默认关”，13 基线则把“本地备份/回收站”“手动备份”设为开；若 08 指“自动/云同步与自动备份”，需改措辞；若指所有备份，二者直接冲突，且 12 未重述默认。08 MEM 是 13 的上游约束，不一致会导致实现/文档对默认值的分歧。
**建议修法**：08 MEM-10 改成“自动同步/远端备份/云备份默认关；本地手动备份/回收站可开，需用户确认”；13 基线保持“本地备份/回收站开、同步/云关”，并在 13 注“与 08 MEM-10 的‘同步/备份默认关’按自动/远端口径对齐”。同时在 12 §6.1/§9 记录这条口径。

---

## 3. 建议

### S-01｜13 的候选数字/单位/来源需标注：`halfLifeDays: 30`、`maxTokensPerTurn: 800`、“30 天左右/地板”
**引用**：13:81“轻时效（30 天左右）”；13:118“约 30 天，地板；候选”；13:167 `LIF-01: { enabled: true, halfLifeDays: 30 }`；13:172 `INJ-06: { maxTokensPerTurn: 800 }`；12:92（prime 30 天/0.5 地板；fish 30 天）；12:106（fish `800 字`，不是 token）；primary-a:884/888（fish `maxChars=800`）。
**问题**：30 天来自 prime/fish 的**观察默认**，0.5 地板只来自 prime；13 把 800 从 fish 的“800 字”改成“800 tokens”；这些虽标“候选值/候选”，但未写来源与单位换算，容易被当成有依据的预算默认。13 §11（238）说“没有实测前只是候选；不编数字”，建议把来源/单位写清或留空。
**建议**：在 §7 行内注“源自 prime/fish 观察默认，非实测；800 为 fish maxChars 参考，单位待定（char/token 另定）”；“地板”写具体值或不写；保持 §11 的候选口径。

### S-02｜重叠 ID 的 canonical owner/优先级未定义（INJ-09↔OBS-01、STO-06↔WRT-07、RET-05↔WRT-02、CAP-04↔LIF-05、LIF-04↔IMP-04 等）
**引用**：12:109（INJ-09 含“注入审计”）↔12:167-171（OBS-01“注入记录…a”；OBS-04“audit”）；12:82（STO-06“vault/加密”）↔12:122（WRT-07“加密 vault/lock”）；12:93（RET-05“disputed/superseded…信任门”）↔12:117（WRT-02“disputed/superseded 不注入”）；12:69（CAP-04“后台蒸馏/整理”）↔12:133（LIF-05“整理/蒸馏”）；12:132（LIF-04“恢复/清理”）↔12:180（IMP-04“备份/恢复/回收”）；13 §9 未列这些重叠的合并/优先级规则。
**问题**：同一能力在两个 M/O 中，关闭一个、开启另一个时行为不明（如 INJ-09 off、OBS-01 on 是否仍记注入；STO-06 开、WRT-07 加密关是否仍加密；RET-05 off、WRT-02 on 是否仍过滤 disputed；CAP-04 off、LIF-05 on 是否后台蒸馏）。13 §1 的“关=不产生新动作”无法回答。
**建议**：每个重叠能力指定 canonical owner（如注入审计归 OBS-01，INJ-09 只留 fail-open/ack；加密归 WRT-07，STO-06 只留备份/归档；disputed 过滤归 §5.5 I / WRT-02，RET-05 只留 as_of/include_expired/follow_supersede；后台整理归 CAP-04，LIF-05 只留手动/反思）；非 owner 处写“与 X 组合/不重复”；13 §9 增“重叠开关”行。

### S-03｜各源仍有部分映射/小项未落（逐项）
- **fish**：`/merge-workspace`（同工作区多会话合并；试算→执行/备份/旧库保留，primary-a:741-742、973）未在 STO-02/PRJ-06/WRT-04 出现（12:78 只有分支继承/`/copy-to`）；“长期事实单独事实门 + factCap 名额”（primary-a:827、982）未在 RET-04/INJ-06 点名；`saveStore` 写前按 id 合并/删除优先/`restoreIds`（primary-a:811、991）未在 WRT-06；`queryGate`/说话稀有度/分档条数（primary-a:824、829、978）只有“证据 C/稀有度/条目上限”泛化。
- **memento**：`RET-07` 已列“近期会话历史”（12:95）但来源示例无 memento（12:95 只有 memos/mnemon/causal/deja/project-memory/prime/auto/OKF）；`CAP-03` 也无 memento；`memory_recall` 第二段（`sessionQuery`、cwd+时间窗、historyLimit/snippetCap/windowChars、缺失降级，primary-a:282、359、496）仍只部分映射；`auditRetentionDays`（primary-a:425）无落点；可见集 `agentKey/workspaceKey` 矩阵与“管理面全量”（primary-a:346、371）只以 STO-02“2 轨×2 层×agent”概括；`memento` 的 `memory` 工具 query action 未列（12:220 只有 `memory_recall`/`memory_get/read`）。
- **mnemon**：View 预算五元组只列 65536（12:106），routes 16/actions 16/evidence results 16/evidence chars 16384（primary-b:114、207）未列；`memory_body_*` 现在 STO-05 选项但 §5.1 工具仍缺；`writeEnabled` 只读模式（primary-b:140、211）未在 WRT-08/INJ-10 点名；`turn memory bar`/保存回执/`save-to-memory`（primary-b:180、223-224）落 OBS-05 部分；Provider 自动选择（manual/automatic）在 STO-05 未展开。
- **deja**：repo 写时脱敏/排序/`merge=union`（primary-a:575、610、647）与 `repo candidates→repo add` 人工挑选（primary-a:609、687）在 PRJ-02/WRT-07/WRT-02 只部分；`mcp --context-search`/旧六工具名（deja-upstream:14-15）未落；`deja audit --secrets` 规则未知（primary-a:666）。
- **prime**：`memory_conflicts_rejected`（primary-b:267）未落；`memory_search_graph`/`expand` 与默认开问题见 B-02；`idle review` 准入/暂停（primary-b:464、候选 26）只 LIF-05/07 泛化；`memory_ruminate_status` 工具描述“Web GUI 不包含”（primary-b:287）待核；`memory_receipts` 在 status，ok。
- **auto**：`project.legacy.adopt`/claim 文件（primary-b:706、792、848）未进 IMP-05；`memory_delete_all`/`prune` 的 `ask`（primary-b:703、677、850）未在 `approval` 接缝（B-01）；`cross_project/worktree` 已进 STO-02/RET-07，ok。
- **meow**：`PROJECT.md` `autoMigrate` 迁移（primary-b:594、645）只 IMP-05“meow v0 迁移”，未列 PROJECT.md；`privacy` 仅 prompt 红线、非写入闸门（primary-b:566、570、617）未在 CAP-06/WRT-07 注明；`dream-debug.log`/`perf.log`（primary-b:603、607、651）未在 OBS-03/04；`delegate.model/effort`（primary-b:513、646、614）只在 §5.5 I-14/CTL-03 泛化。
**建议**：在 §4 对应方法补名称，或在 §8.3 作为“已知部分映射”单列；13 给这些子项默认/风险（尤其 `/merge-workspace`、`mdSync`、`PROJECT.md`、`auditRetentionDays`）。

### S-04｜D 标记未形成逐项清单；“memos Hub 运维”D 与 PRJ-02“memos Hub 团队分享”需划边界
**引用**：12:24/33（“memos 的 Hub 运维/Viewer 管理”列为非记忆/D）、12:52（D 定义）、12:54（非记忆项“在附录‘未纳入’或 §2.2 标 D”）、12:144 PRJ-02（“memos Hub（旧/可选）”列为记忆共享）、12:309/326/343/351（D 只在文字/相邻 7）。8 源的非记忆项（memos Hub 运维/Viewer 管理、mnemon 技能市场、meow 皮肤、prime? 等）没有逐项 D 表；附录是“未纳入”叙述，不是 D 标记。
**问题**：§3 定义 D 并说“每个功能/接口只落一种标记”，但 §4 没有 D 行、附录没有 D 字段；§8.2 判据 2 说“非记忆项标 D 并说明归属”，无法逐项对账。memos“Hub 运维”是 D，但“Hub 团队分享”是 PRJ-02 记忆能力，当前两处都叫“memos Hub”，容易被当成自相矛盾或漏掉。
**建议**：§6.3 或附录加“非记忆/D 清单”（项→归属单元→为何不做）；memos 明确拆“Hub 运维/Viewer 管理（D）”与“Hub 团队分享（PRJ-02，旧/可选，默认关）”；12:24/33 的措辞改为“Hub 运维（非分享）”。

### S-05｜STO-01 的 JSON/SQLite 主形态与 08 MEM-2“SQLite/JSON 只能是索引/日志或显式 backend”口径需对齐；13 五个预设无一使用 JSON/SQLite 主形态
**引用**：12:77 STO-01（“单文件 MD / 多文件 MD / typed OKF / JSON / JSONL / SQLite / 哈希分片”主形态；来源：memento SQLite、fish JSON、meow SQLite、prime SQLite+JSONL）；08:61 MEM-2“SQLite/JSON 只能是索引/日志或显式 backend（可导出 MD）”；13:53/77/108/117/126/135（基线/预设 STO 只有 MD/OKF，无 JSON/SQLite）。
**问题**：08 允许“显式 backend”，12 把 JSON/SQLite 列为源主形态，13 的 5 个预设都不提供 JSON/SQLite 主形态；用户若按 12/13 自定义切到 SQLite/JSON，13 没有迁移/备份/导出/回滚说明（13 §6 只写“STO-01 切换需要迁移/备份”；§11 #6 只谈 OKF）。
**建议**：明确 JSON/SQLite 是“兼容源 backend/显式 backend”，只有 custom 可选；13 可选项列 JSON/SQLite 及“可导出 MD/迁移/回滚”条件；或在 12 STO-01 标“源原生 backend（兼容/导入用），非目标推荐主形态”。与 08 MEM-2 口径统一。

### S-06｜附录路由计数 `34` vs `33+2=35`；12 采用 33+2
**引用**：primary-a:733“**34 条 HTTP 路由（33 条 `/dsh-fish-memory/*` + 2 条 selfupdate）**”；primary-a:17/710/1001 均为“33+2=35”；12:321“33 管理路由 + 2 selfupdate”、12:338“33 + 2 路由”。
**问题**：附录标题“34”与同句 33+2 自相矛盾；12 用 33+2（35）。不影响 12 结论，但源头计数不清。
**建议**：改 primary-a:733 为“35 条（33+2）”，或统一为“34 条管理路由 + …”（先点清表内行数）。表内 35 行（含 page/update/install）与 33+2 一致。

### S-07｜memento 审计保留/可见集/`memory action=query` 等小项未被 12 方法点名；prime `/memory` 计数口径
**引用**：12:336（memento 未知“审计缺口”）；primary-a:425（`auditRetentionDays` 默认 0=不限、>0 裁剪）、346（可见集矩阵）、281（`memory` 工具 query action）；12:323“prime `/memory` 10 功能子命令 + help” vs primary-b:293“11 个子命令 + help”（列表实为 10 功能 + help）。
**问题**：`auditRetentionDays`（审计保留期）无 12/13 落点；memento 可见集/管理面全量只有 STO-02 概括；`memory action=query` 与 `memory_recall` 两段关系未在工具映射中说明；prime 子命令数 10 vs 11 需统一“功能子命令/含 help”的口径。
**建议**：OBS-04/LIF-05 加审计保留期；STO-02/INJ-10 加 memento 可见集矩阵；§5.1 注明 `memory` 的 query/remove/consolidate action 归属；统一 prime 子命令计数表述（“10 个功能子命令 + help”为准，修附录“11 个子命令 + help”）。

---

## 4. 逐源核对矩阵

| 源 | 核对范围 | 结论 | 主要剩余/说明 |
|---|---|---|---|
| **memos** | 6 工具（含 `skill_get`）、0 命令、Viewer 23 routes+SSE、13 配置、inject/pre-step/llm/turn-end/session-disposed、SQLite/storage、3 tier/RRF/MMR、注入/信任/失败、生命周期、导入导出、观测/未知、20 条候选 | **有漏项** | M-02（profileId/home/跨 profile/修复脚本/13 键/`failOnStartupError`）；M-07（`skill_get` 工具族）；S-03（Viewer JSON import/ownership/嵌入重建、`session/flush` 非屏障、memos skill 生命周期进 LIF-09）；M-11 仅 deja。Hub 团队分享已进 PRJ-02；MCP/Hub 运维边界见 S-04。 |
| **memento** | 宿主 2 + 只读 MCP 2、`/memory` 11 动词、3 API、适配器 3、settings/MCP、注入/冻结/提案链、SQLite 4 表/预算/审批、检索/降级、导入导出、审计/未知、20 条候选 | **有漏项（轻）** | M-07（`memory action=query`/`memory` 工具族）；S-03/S-07（近期会话历史来源示例、`auditRetentionDays`、可见集矩阵、Provider seam）；B-04（`proposals` 人工入口）是阻断。MCP/seed/审批载荷已补，不重复。 |
| **deja** | pin 仅 README/package/launcher；上游 1 工具 9 modes、CLI 30+、hooks 5 类、TUI、MCP、team/vault/doctor、存储/检索/注入/写/生命周期/配置/导入导出、18 候选 | **有漏项/错标；pin 部分无法核** | M-03（`restore` 错标，`delete` 未证）；M-04（`install --auto`/每日检查/`DEJA_OFFLINE`）；M-10（TUI/resume/continue）；M-11（非 pin 逐行标注）；S-03（repo 写时脱敏/merge=union/candidates、`context_search`）；pin 的 MCP/schema/hooks/索引/restore 实现**无法核**（附录已列未知）。 |
| **fish** | 1 工具、35 路由、设置页、inject/ctx.interval/llm、JSON 库/workspace/branch、词表/证据 C/门/衰减、hint+context、写/配额/取代/事实键、生命周期、17 policy、导入/生成/备份、观测/未知、20 候选 | **有漏项（轻）** | S-03（`/merge-workspace`、factGate/factCap、store-merge/写前合并、queryGate/分档条数）；路由计数 34/35（S-06）；工作区/分支/`copy-to`/人称已补。 |
| **mnemon** | 16+1 工具、`/mnemon` 5、9 RPC/76、WebUI/Ask Agent、Source×Strategy/Provider、View 注入/压缩、36 字段/默认、pack/sync、技能/审计/未知、22 候选 | **有漏项** | M-08（Source×Strategy/参与拓扑/Provider 默认/风险未进 13）；M-07（link/view_action/body_* 工具族）；S-03（View 预算五元组、writeEnabled、Provider 自动选择、保存回执）；B-02 对应 prime。RPC/76、pack/sync、技能/空闲复查已落。 |
| **prime** | 30 注册点、`/memory` 10+help、80 RPC、11 TUI/面板/成本/图谱/room、hook 接缝、SQLite+JSONL、检索/时效/嵌入、写入/冲突、生命周期/快照/人格审计、配置/导入导出、26 候选 | **有漏项（含默认面/错标）** | B-02（9 个默认开工具被默认封印/缺）；M-09（MMF/mdSync/快照回灌/人格审计）；M-10（TUI）；S-03（`conflicts_rejected`、idle review、`ruminate_status` 待核）；B-01（seam：auto/prime 写门）。槽位已迁移，不重复。 |
| **meow** | 8 工具、2 命令、3 HTTP/SSE、hooks、7 层/11 表、BM25/近期、首轮/命中/重注入、写/信任/参与三档、dream/reflect、16 配置、PROJECT.md/v0、备份、观测/未知、23 候选 | **有漏项** | M-01（project 层/currentProject、`memory_project`、`memory_home` 语义、3 工具）；S-03（PROJECT.md、privacy 仅 prompt、debug/perf、delegate model）；M-10（TUI 非 meow）。 |
| **auto** | 7 工具、17 API、4 tab、systemPrompt 快照、agent/disposed 整合、dream、信任状态机、validUntil/stale/aging/health、Claude/AGENTS、审计/funnel、配置/未知、24 候选 | **有漏项（轻；主要 §5.3 错标）** | B-01（auto 首轮/压缩/turn-end/agent-disposed/ask 接缝错标）；S-03（legacy adopt、ask 入 approval）；其余内容面（状态机/证据/validUntil/stale/health/导入导出/procedure/跨项目）已覆盖。 |
| **08 MEM** | MEM-1..11 表、MEM-8..11、约束、seam、覆盖映射（08:52-71、191、216、288-297、336） | **有冲突** | M-14（MEM-10“同步/备份默认关”vs 13 基线）；S-05（MEM-2 SQLite/JSON 口径）；MEM-8/9/11 与 12 WRT/OBS/CTL 基本对齐；MEM-9“项目地图未记”与 12:167 对齐。 |
| **相邻 7 / OKF** | 不在本轮 primary 范围 | **无法核（另案）** | 由 audit-adj-okf 覆盖；本文件只核对它们出现在 12 的引用是否与 primary 结论冲突（CORE-10 见 B-03/M-06）。 |

## 5. 候选映射抽查（与附录 §14 编号对照，仅列未映射/部分映射）

| 源 | 候选（附录 §14） | 12/13 落点 | 判断 |
|---|---|---|---|
| memos | 18 跨 profile 共享 home + profileId 命名空间 + preset 修复脚本 | 无（STO-05/CTL-07/IMP-05 均无 memos） | **未映射**（M-02） |
| memos | 4 session/flush 不作捕获屏障（最终一致） | §5.5 I-7 泛化；§5.3 session/disposed 只 flush/close | 部分 |
| memos | 20 Hub 团队分享 + JSON bundle 导入/归属迁移/嵌入重建 | PRJ-02 Hub；IMP-01 选项 JSON bundle（来源无 memos）；IMP-05 重新嵌入（无 memos） | 部分（S-03） |
| memos | 19 memos Skill 生命周期（crystallized/archived/probation） | CAP-04 “memos full-memory L2/L3/skill”；LIF-09 来源无 memos | 部分 |
| memento | 15 记忆+会话历史两段式召回 | INJ-08 `memory_recall`；RET-07 选项“近期会话历史”但来源无 memento；CAP-03 无 | 部分（S-03） |
| memento | 16 可插拔检索/嵌入 Provider | RET-03 选项“可插拔检索/嵌入 Provider”（12:91）；无 memento 来源/启用/配置 | 部分（S-03） |
| memento | 19 审计保留天数 + 缺口可见 | OBS-04 “memento audit/审计缺口提示”；保留天数无 | 部分（S-07） |
| deja | 14 restore/blame 代码恢复与来源追踪 | RET-07 blame；LIF-04/LIF-06/IMP-04 restore（错） | **错标**（M-03） |
| deja | 7 CLI 默认搜索界面（读/resume/继续） | 无（TUI 仅 §7） | **未映射**（M-10） |
| deja | 6 install --auto 改写多代理配置（高影响/无回滚） | CTL-06 安装开；§6.3 不自动改写；无确认/回滚 | **部分/冲突**（M-04） |
| deja | 9/10/11 repo memory/git/脱敏/merge=union/candidates→add | PRJ-02/WRT-04/WRT-07 泛化；无去重/`merge=union`/candidate 两步 | 部分（S-03） |
| deja | 16 每日发布检查 + DEJA_OFFLINE | 无（CTL-03 只 deja policy/env；未列） | **未映射**（M-04） |
| fish | 2 workspace 归并（`/merge-workspace`）+ branch + copy-to | STO-02 只 branch/`copy-to`；merge 无 | 部分（S-03） |
| fish | 11 长期事实事实门 + factCap | RET-04/INJ-06 泛化；无 fact gate/factCap | 部分（S-03） |
| fish | 20 写前按 id 合并/删除优先/restoreIds | WRT-06 只锁/原子；无 store-merge | 部分（S-03） |
| fish | 7 queryGate/说话稀有度/三级安全垫 | RET-02/04 泛化“词表+稀有度/证据 C” | 部分（S-03） |
| mnemon | 2 Source×Strategy 组合与热换 | STO-05 一个选项；无独立 ID/13 | **部分**（M-08） |
| mnemon | 10 Source 参与四通道 off/manual/automatic | 无 | **未映射**（M-08） |
| mnemon | 5 View 路由/动作 white-list/offer≠授权 | CTL-01 “动态 routes/actions”；无白名单/调用时重查 | 部分（S-03） |
| mnemon | 14 非破坏性 Space 合并 | STO-05 选项“记忆空间创建/更新/合并”；`memory_body_merge` 工具无 | 部分（S-03） |
| prime | 12 退场/恢复/清理 + 快照回灌 | LIF-04“退场/恢复/清理”；IMP-04/STO-06 无快照 | 部分（M-09） |
| prime | 20 Markdown 投射/对账/反向同步 + MMF | IMP-01/03 选项；来源无 prime；mdSync/mem-reconcile 无 | 部分（M-09） |
| prime | 22 人格泄露审计（只报告/autoRetire=false） | WRT-07 举例；OBS/13 无 | 部分（M-09） |
| prime | 24 TUI 只读面 + 唯一写闸 | CTL-02 `/memory`；TUI 仅 §7 | 部分（M-10） |
| auto | 21 旧目录 adopt + 旧导入识别 | IMP-01 auto Claude 导入；IMP-05 无 adopt/claim | 部分（S-03） |
| auto | 23 prune 干跑 + delete_all 确认 + ask | LIF-04；WRT-01/approval 未列 auto ask | 部分（B-01/S-03） |
| meow | 4 当前 project 锚定 + 7 层 project | 无（PRJ-01/05、STO-02 无 meow） | **未映射**（M-01） |
| meow | 16 memory_home 全局目录 | STO-05“meow home 预设”（但非记忆库位置） | **错标/部分**（M-01） |
| meow | 17 PROJECT.md→SQLite 迁移 | IMP-05“meow v0 迁移”；PROJECT.md 无 | 部分（S-03） |
| meow | 19 privacy 红线（prompt 级，非写闸） | CAP-06/WRT-07 未注明 | 部分（S-03） |
| meow | 23 debug/perf 日志 | OBS-03/04 无 meow | 部分（S-03） |

## 6. 证据/数字口径（超出附录的断言）

1. **deja 非 pin**：M-11；§4 多处 deja 能力来自 `deja-upstream`，12:5/38 有总注但逐行未标；`deja CLI 30+`、`9 modes`、`hooks 5 类`、`TUI`、`FTS`、`team/vault/rules/log` 均非 pin。**修法**：逐行标 `(上游非 pin)`；§8.3 区分 pin/补充。
2. **prime 17 vs 目标默认**：B-02；`17` 是源默认（primary-b:284），不是目标默认；12:323 的“默认组封印后 14 记忆+3 槽位=17”仅源侧；目标默认按 §5.1 是 5+3=8（且 9 个默认开被封印）。**修法**：§7 增“源→目标默认”列/句；13 写目标默认工具组。
3. **13 候选数字/单位**：S-01；`800` 来自 fish `maxChars=800`（字，primary-a:888；12:106），非 token；`0.5 地板` 来自 prime（12:92），13:118 只写“地板”；`30 天` 来自 prime/fish 观察默认。均已标“候选”，但缺来源/单位。**修法**：标注来源/单位或留空。
4. **13 类型/数量**：M-12；`89` 含 4 X/1 I；`89 项全部可逐项覆盖（不变量除外）`/`89 个开关` 超出 13:5 的正确统计；`三种类型` 与 4 条不符。
5. **8 源计数核对**：memos 6/6、13 配置；memento 2+2 MCP/4 表；deja pin 未知；fish 1/33+2（附录标题 34 需改）；mnemon 16+1/76 RPC；prime 30/17 默认/80 RPC；meow 8/11 表/3 路由；auto 7/17 API/4 tab（case 5）——大部分与附录一致，仅 S-06、M-12、S-07 需修。
6. **08 约束**：M-14；“同步/备份默认关”与 13 基线不一致；08:69。**修法**：改自动/远端口径。

## 7. 与 08 MEM 的对账结论

- MEM-1..11 与 12 的 12 域（CAP/STO/RET/INJ/WRT/LIF/PRJ/DEC/OBS/IMP/CTL/KNW）按主题可对应；MEM-8..11（12:282-291）与 12 新增域一致。
- 08:69 MEM-10 的“同步/备份默认关”与 13:53/61 的默认开冲突（M-14）；建议 08 区分“自动/远端”与“本地手动”。
- 08:61 MEM-2 “SQLite/JSON 只能索引/日志或显式 backend”与 12:77 STO-01/13 预设的口径需对齐（S-05）。
- 08:68 MEM-9 “项目地图注入当前未记”与 12:167 OBS-01“OKF 库 recall（项目地图不记）”一致；08:70 MEM-11“旧命令保留别名一版”与 12:232 一致；08:67 MEM-8 与 12:120-123/§5.5 一致；无其它结构冲突（08 未重新打开全文，仅 MEM 段）。

## 8. 限制

- 静态阅读，未运行任何插件/MCP/模型；未核运行时行为；`未发现`不等于`不存在`。
- 12 在复核期间被并发修订（00:07→00:08 hash 变化）；本文件以 12 `7880…`/13 `1b38…` 为快照，行号以短引文兜底。若最终稿再改，请按短引文重定位。
- deja pin 的 MCP/schema/索引/钩子/恢复实现不可核；`deja-upstream` 仅作补充，不作 pin 证据。
- 相邻 7/OKF 未在本文件逐项复核（另一复核负责）；本文件只就 CORE-10/08/13 边界给冲突提示。
- 本文件只作覆盖核对，不构成效果或质量结论，也不声称“完全无缺省”；§8.3 的最终结论由 lead 按复核结果填写。
