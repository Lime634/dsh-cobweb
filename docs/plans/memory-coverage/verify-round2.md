# 第二轮独立复核：12/13 对首轮阻断与重要项的修正核对

> 复核者：verify-r2（AI 独立复核；只读，只写本文件）。**这是复核意见，不是验收/签字/通过率**。
> 对象快照（2026-12-25 00:18 +08，行号以本快照为准，短引文对消漂移）：
> - 12 `sha256:4c5e607ab62aa035…`（416 行，00:17:06）
> - 13 `sha256:b17c3a18505cacc1…`（282 行，00:17:02）
> - 08 `sha256:c2e3b31298ec2450…`（409 行，00:14:30）
> - 首轮报告（已复制到 `docs/plans/memory-coverage/`，与 `tmp/memory-coverage/` sha 完全一致）：`audit-primary` `9d753548…`（288 行，4 阻断/14 重要/7 建议）、`audit-adjacent-okf` `5c0f9fac…`（279 行，1 阻断/10 重要/5 建议）。
> 口径：静态阅读 12/13/08 + 首轮两份报告 + 附录（primary-a/b、adjacent、okf、deja-upstream）；未运行插件/模型/MCP；未改 12/13/08/项目/库。只核对覆盖/一致性，不判效果；未发现≠不存在。未逐条重读 91 行（计数用脚本核过）；首轮已修且无问题的小项不重复。

## 0. 结论摘要

- **5 个阻断：已修 3（B-02、B-03、B-04）；部分 2（B-01、B1，同一张 §5.3）；未修 0。**
- **当前是否仍有阻断：有（2 类）**，因此结论是 **(b) 仍有阻断/重要未修**，不是"只差实现前待定/建议"：
  1. **§5.3 残余（B-01/B1 部分，阻断级）**：`agent/disposed`/`session/disposed` 行仍有 **4 处钩子错挂**（auto 审计清理、mnemon View 释放、memento store、memoir gate），`agent/pre-step` 仍**漏 project-memory**（默认开的 `[Memory Inject]` 推送），`turn/end` 漏 mnemon；按首轮"接错/漏掉核心接缝"定义属阻断级。5 源注入/压缩/整合的原始错挂已改正。
  2. **新矛盾：默认面图谱 vs 13 基线"图谱关"（默认自相矛盾，阻断级）**：`memory_search`/`memory_review` 默认包含 `memory_search_graph`/`memory_expand_graph_node`（12:225/230、13:67），13:59/125 却写 `RET-07 … 因果/图谱关`（仅 OKF 按需 13:134 开图）。
- **首轮重要 24 项（M-01..M-14 + I1..I10）：已修 14、部分 9、未修 1。**
  - 已修：M-01..M-05、M-07..M-14、I6。
  - 部分：M-06、I1、I2、I3、I4、I5、I7、I8、I9。
  - **未修：I10**（memoir/Dot/project-manager/projects 的 API/面板未进 CTL-04/05/§7）。I1..I7 中：I6 已修；I1..I5、I7 部分；I8/I9 部分；I10 未修。
- 计数 **91/80 正确**：脚本清点 §4 表 91 行 = M 39 / O 41 / X 4 / I 7（I = WRT-06 + KNW-01..06），可配置 M/O = 80；§5.5 不变量编号 1..19 共 19 条；12:59、13:5/153/245/262 一致；旧"89/三种/44 M/40 O"已清除。
- 其余新矛盾/残余：重要 8 项（§3）、建议若干（§4）。**§8.3 目前的"0 阻断 / 重要项已修（逐条） / 未再跑第二轮"需按本轮结果改写**（12:365-374、388-398）。

## 1. 五个阻断逐条核对

### B-01｜§5.3 接缝错挂 —— **部分**

**首轮要求**（audit-primary B-01）：按源实际钩子重列；memento/auto/fish/meow/OKF 不得错挂；补 `systemPrompt`、`agent/turn-stopping`、`agent/disposed`、`compaction`、`approval`、`tool/pre-execute`。

**已修（核对过源）**：
- 12:262 新增 `systemPrompt.section/context + assemble` 行：memento -50、memoir 150、auto 4000、fish 89990+900、OKF 880/899/900、Dot 9000、projects-mode 300、causal 300、memos 114、meow 130、mnemon 148/149/150、prime 510、project-manager 129/130；与 primary-a:319/787-788、primary-b:314/514/697、adjacent:72/206/663、okf:56-59 一致。
- 12:263 `agent/pre-step` 不再含 memento/memoir/auto/fish，注明"fish/auto/memoir 不在此"；meow 首轮/命中在 pre-step、meow 反思归 turn-stopping（12:265）、auto 自动整合归 `agent/disposed`（12:266）、auto 不在 compaction（12:267）——首轮点名的 5 源错挂全部改正。
- 12:268 `tool/pre-execute` 改为 mnemon `confirmWrites` + auto `prune/delete_all` 的 `ask` + project-manager 直写拦截，并注明"prime 写门在工具内 `memoryMutate`，不是宿主 `ask`；不是'注入提示'"；12:272 `fs/observed`、12:273 `service/provide`（`ctx.memory`/`projectMemory`）已补。
- 12:60 §4 顶部 deja"非 pin"强注；12:350 §7 pin/非 pin 分列；12:396 pin 覆盖范围。

**未修 / 仍错（阻断级残留，12:266）**：现稿短引文：
`agent/disposed：auto 自动整合/审计清理（root agent 销毁）；session/disposed：memos flush、mnemon View 释放、memento store、memoir gate、project-memory 清理、auto audit/dream 记录`
逐项对源：
1. `auto 审计清理`：`audit.cleanup(session)`/`consolidation.cleanup(session)` 在 `session/disposed`（primary-b:702），不在 `agent/disposed`；`agent/disposed` 只有 autoSummarize（primary-b:701）。现稿 `session/disposed` 又已列 `auto audit/dream 记录`，重复且一处错。
2. `mnemon View 释放`：mnemon 的 View 释放/清 pending/active 在 `turn/end`（primary-b:77 `session/event` → `turn/end：清 pending/active、释放 View`）；mnemon 无 `session/disposed` 钩子。
3. `memento store`：memento 无 `session/disposed` 钩子（primary-a:312-330、401）；store 在 `ctx.effect`/插件卸载时关闭（primary-a:319/329），快照随 Session WeakMap 回收。把"关 store"挂到每会话销毁会误伤共享 SQLite store。
4. `memoir gate`：`agent/disposed` 清 gate 状态（adjacent:668 `lib/autodistill.js onDisposed`），不是 `session/disposed`。
> 注：这 4 条中多条来自首轮报告的"建议修法"本身（audit-primary B1/audit-adjacent B1 也把 mnemon View、memento store 写在 session/disposed 并漏了 memoir gate 的真实位置），lead 照抄后留下；**以本复核的源行为准**。

**另一漏挂（阻断级）**：`agent/pre-step`（12:263）缺 **project-memory**。源：`agent/pre-step` 追加 plugin user 消息 `[Memory Inject]`（常驻任务卡 + 门控 hints，`maxTokens=400`，**默认开**；adjacent:357、386、1081）。12 §4 INJ-01..10（12:104-113）也未列 project-memory；§5.3 是唯一"源接缝→目标接缝"映射 → 默认开注入路径无落点。修：12:263 加 project-memory；12:104/105 来源示例补 `project-memory pre-step 追加 [Memory Inject]`。

**其他残余（重要，非阻断）**：
- 12:270 `turn/end` 缺 mnemon（清 pending/active、释放 View；primary-b:77）。
- 12:274 `approval` 含 `Dot userRequested+绑定复核；project-manager 写门`：Dot 写记忆不走审批（adjacent:76、112）、project-manager 无审批框架（adjacent:213、246；写门=`ai-memory` 锁/直写拦截）；应移出 approval，Dot 的 `authorizeMutation`/绑定复核放 `tool/pre-execute`（与 S4 建议一致）。12:268 也缺 Dot。
- 12:275 `schedule` 写 `fish 自更新？`：fish 无 schedule（primary-a:798）；自更新是显式 HTTP `/dsh-fish-memory/update?refresh=1`、6h 缓存（primary-a:770），应归 CTL-11、从 schedule 删除。
- 12:265/262 未列 fish 的 `agent/inbox/inserted`（说话稀有度/query）与 `agent/turn-stopping`（trace "用上了"猜测）（primary-a:781、786）——影响 OBS-02 使用判定。
- 12:262 `projects coordinator/worker`：coordinator 是 section order 700（adjacent:953）；worker prompt 是 subagent 启动时组装（项目指令+记忆索引+简报），不是 systemPrompt section（adjacent:955）。
- 12:264 `mnemon/prime View 初始化`：mnemon `agent/created` 是 lifecycle 注册/清理（primary-b:87），View 在 pre-step `memoryTurn.begin`；prime `agent/created` 是补注册 `memory:profile` context / compact-clear 复位（primary-b:316）。应改写，避免"View 在 agent/created 初始化"的误读。

### B-02｜prime 默认面被吞 —— **已修**

**首轮要求**：拆默认开/封印组；9 个默认开工具不得被吞；补 `memory_conflicts_rejected`；13 给工具组默认；§7 写源→目标默认。

**已修**：12:219 改为 5 核心 + review（开）/admin/causal（封印）；12:221/235 区分源默认 17 与目标默认面；`memory_slot_*` 折入核心，legacy 写工具由 `memory_write`/`memory_forget` 承接；12:230 默认开的 review 承接源默认开的 9 个：`memory_conflicts`、`memory_conflicts_rejected`、`memory_resolve_conflict`、`memory_room_admin`、`memory_room_review`、`memory_ruminate`、`memory_search_graph`、`memory_expand_graph_node`、`memory_migrate_workspace_identity`（+ meow `memory_dream`）；12:245 补 `memory_conflicts_rejected` 落点；13:67 CTL-01 与 12 对齐。

**残余（不否定已修）**：
- 12:229 把 `memory_room_admin` 标成"（只读）"；源 `memory_room_admin` 是管理动作 `list/merge/rename/retire`（primary-b:264），不是只读；它同时出现在 status（12:229）与 review（12:230），owner 未定。修：status 只留 `list` 读；`merge/rename/retire` 归 review 并走 WRT-01。
- 默认面计数：12:221/353、13:67 写"5 核心 + 3 槽位动作 + review"，但 12:235 说"`memory_slot_*` 拆到核心写/读/删"；槽位 3 动作不是独立工具，默认 `memory_*` 实际是 **6 个**（search/read/write/forget/status/review）+"cobweb_* 保留"，不是 9。§7 prime（12:353）未写目标默认 N。
- 图谱默认见 §3 N-01（这是 B-02 修复引入的新默认矛盾）。

### B-03｜安全/一致性底线仍在可关 M/O —— **已修**

- KNW-01..06 改 `I`（12:208-213、12:59；13:5/27/68/92；13:179/193/204 注释）；KNW 不在 methods/自定义；记忆总闸不关 CORE-10（12:303 #15、13:53/68/193）。
- OBS 最低记录恒开（12:305 #17；13:65/239）；`disputed/superseded/永久失效不自动注入`（12:304 #16；13:59/240）；写失败关闭/零落盘/回滚、召回失败原 decision、超时原 decision（12:298 #10；13:27/157）；外部默认暂停/安装不静默改写/每日检查默认关（12:306 #18；13:27/61/66）；"关 X 后仍守底线"（12:307 #19；13:27/157/240）。
- 13 §1 安全底线、§3 基线、§6 校验、§9 行（13:238-240）均明写。KNW I 与"OKF 自身开关仍可调"由 13:68/92 解释，不构成矛盾。

### B-04｜人工确认入口无落点 —— **已修（新措辞矛盾见 §3 N-02）**

- `/memory` 增 `proposals`（list/approve/dismiss）、`review`、`adapters`、`list`、`query`、`handoff`、`home`（12:252）；面板加"候选·提案·审查·待确认"（12:283）；"人工确认入口（硬要求）"（12:253）；`memory_review` 默认开（12:230、13:67）；`verified` 只能人（12:230/253/296、13:223/240）；13 §10 首期含候选/提案闭环（13:248）；§5.2/§5.4/13 §6/§10 引用齐。
- 新矛盾（重要）：12:230/13:67 的"写/裁决动作走 WRT-01 审批"与 12:253/13:223 的"模型 `memory_review` 只检索/建议"对 `memory_resolve_conflict`（裁决）、`memory_ruminate`/`memory_dream`（整理写）、`memory_migrate_workspace_identity`（迁移写）、`memory_room_admin`（merge/rename/retire 写）到底模型能否调用，未定。详见 N-02。

### B1｜缺 systemPrompt 主接缝；memento/memoir/auto 错映 —— **部分**

**首轮要求**（audit-adjacent B1）：补 `systemPrompt` 行并逐源列 order/冻结；memento/memoir/auto 不再挂 session/start、pre-step、turn/end；补 `agent/turn-stopping`、`agent/disposed`、`fs/observed`、`projectMemory`。

**已修**：12:262 含 memento -50、memoir 150、auto 4000；12:263 注明 fish/auto/memoir 不在 pre-step；12:265 memoir 自动蒸馏（adjacent:663）；12:266 auto 自动整合在 `agent/disposed`（primary-b:701）；12:272 `fs/observed`；12:273 `projectMemory`。B1 点名的接缝都有落点。

**残余**：同 B-01——12:266 disposed 行 4 处错挂；12:263 漏 project-memory。故记"部分"。

## 2. 首轮重要项抽查（只列仍需确认；已修项不重复）

| 条目 | 当前证据 | 判定与残余 |
|---|---|---|
| **M-06** 零自动注入边界 | 12:104 包含栏"**仅通用记忆召回**…**不含 CORE-10 项目地图/项目指令/决策证据**"；12:163 DEC-06 改名"读取面"+"决策注入随 INJ-01"；13:53/64/96 | **部分**：12:104 的**来源示例**仍写 `projects-mode 每步原位；OKF 项目地图每请求`，与"仅通用记忆召回/不含"自相矛盾；13:96 又明说"PRJ-04 与 OKF 项目地图…不由 INJ-01 控制"。13:53 把 `DEC-06`（M，80 可配置之一，13:64 基线开）列入"保留、由 OKF/PRJ 自己的开关治理、不随记忆总闸关"——与 DEC-06 是可配方法冲突。修：12:104 示例删/标注 OKF 地图与 projects-mode 不进 INJ-01；13:53 的豁免只留 CORE-10/OKF 读取，DEC-06 按 M 处理（见 N-04） |
| **M-01** meow | PRJ-01 含 project 层/currentProject（12:146）；memory_home 只在 CTL-07/5.1.1/admin 且注明非库位置（12:198/231/246）；13:63 PRJ-01 含 meow project 层 | 已修，无问题 |
| **M-02** memos | STO-05 `home`/`profileId`/跨 profile（12:83）；CTL-03 13 键（12:194）；CTL-07（12:198）；IMP-05 修复脚本（12:184）；5.1.1（12:244） | 已修（13 只泛化 profile/scope，未点名 memos，可接受） |
| **M-03** deja restore | LIF-04 只 `forget`、`restore` 标代码恢复 D（12:135）；IMP-04 标"deja 记忆备份/恢复未见"（12:183）；LIF-06 `deja doctor`（12:137）；CLI（12:256）；D 例（12:34）；deja-upstream:41 已改 | 已修，无问题 |
| **M-04** deja install --auto/每日检查 | CTL-06 高风险/预览/确认/备份/回滚/解绑（12:197）；CTL-11 update/每日 release check/`DEJA_OFFLINE`（12:202）；I-18（12:306）；13:67/233/234；§6.3"不自动改写"（显式确认≠自动，可接受） | 已修 |
| **M-05** 单 M 双能力拆 | CTL-11 自更新（12:202）；STO-08（12:86）；LIF-05 手动/CAP-04 后台（12:136、13:62）；STO-06 备份/加密归 WRT-07（12:84/125、13:58/61）；LIF-04 自动清理归 LIF-07（12:135、13:62） | 已修（STO-06 仍含 vault/lock 字样、与 WRT-07 重叠，S-02 已承认） |
| **M-07** 工具清单 | 5.1.1 表（12:237-248）；mnemon link/view/body、meow 3 工具、prime conflicts_rejected/read_scene/conversation_search、deja remember/handoff/context_search、memos skill_get、auto ask 均有落点 | 已修（`kb_manage` 的 INJ-04 xref 错见 N-10；"OKF 唯一写入口"见 §4） |
| **M-08** STO-08 | 12:86 独立 O；13:58/149/156/214/259 默认/风险/依赖；13:259 高风险清单含第三方 Provider/增强策略 | 已修（13:262 仍把"STO-08/CTL-11 是否独立 ID"列待定，见 N-11；13:58"参与拓扑 off/manual"未给唯一默认，见 §4） |
| **M-09** prime MMF/mdSync/快照/人格审计 | IMP-01 memport 默认关（12:180）；IMP-03 memExport/mdSync 默认关/需 memoryMutate（12:182）；IMP-04 snapshots/cleanup-retired/snapshot-restore（12:183）；OBS-03 人格审计只报告/autoRetire=false（12:172）；13:235-237 | 已修 |
| **M-10** TUI | 12:242/256/283 TUI 由 `/memory`+面板承接、resume/continue 归 PRJ-03；12:230 说明；12:148 PRJ-03 | 已修（13 未提 TUI；M-10 曾要求 13 说明，属小项，见 §4） |
| **M-11** deja 非 pin | 12:60 §4 强注；5.1/5.3 逐行标"上游非 pin"；§7 分列（12:350）；§8.3 pin 覆盖（12:396） | 已修 |
| **M-12** 类型/数量 | 脚本核：91 = 39 M/41 O/4 X/7 I；可配 80；19 横切不变量；12:59、13:5/153/245/262 一致；无"89/三种/44 M"残留 | 已修 |
| **M-13** 首启默认 | 13:50/107/198/256 统一 `manual`；4.1 表头"平衡（推荐高亮，非首启默认）"；YAML `preset: manual`（13:169）；§11 #1 已定 | 13 内已修；**08:392 仍列待定**（见 N-09） |
| **M-14** 08 MEM-10 | 08:69"自动同步/远端/云备份默认关（本地手动备份/回收站可开，需确认）"；13:66 对齐；12:284 | 已修 |
| **I1** 相邻专用接缝 | 12:265-275 补 turn-stopping/disposed/fs-observed/service-provide/approval/schedule | **部分**：同 B-01（disposed 4 错、approval 多列 Dot/project-manager、fish 钩子、schedule fish、worker/agent-created 措辞） |
| **I2** project-manager | `[必读]`/STATE（12:105/106/146/124）；turn-stopping（12:265）；ai-memory（12:193/255）；landfill import/merge/register/validate（12:181/135/151/172）；kb_manage D（12:34/247） | **部分**：`kb_manage` "注入复用 `INJ-04`"错（N-10）；其余已修 |
| **I3** project-memory 守卫/服务 | WRT-06 根护栏/`_readOnly`/去重/`deleted.json`（12:124）；WRT-07 secret（12:125）；`projectMemory`（12:273） | **部分**：WRT-04 无 project-memory 的 `dedupOverlap/reinforceBand/autoMergeCos`/`prev`；WRT-08 无 `_readOnly` 降级/根拒绝（只在 WRT-06/07） |
| **I4** KNW/PRJ/OKF | 13:96 carve-out；PRJ-03 删 session ledger（12:148）；PRJ-05 标"不塞进 MEM-6 真源"（12:150） | **部分**：12:147/150/152 仍把 OKF 只读库/案例、项目概念、overlay 列为 PRJ-02/05/07 来源，无 carve-out；**STATE 仍双挂** PRJ-01（12:146，开）与 PRJ-05（12:150，关）；13:63"不影响 OKF 项目概念/会话状态"与 PRJ-05 含"会话账本"易混（见 N-05） |
| **I5** OKF 能力 | `/cobweb verify`、Decision 原地修订/删除/改类型、`cobweb_write(remove)`（12:209、12:135）；allowAssistant/lib 闸门（12:125/210）；ingest usage（12:171 OBS-02） | **部分**：ingest 预算的**控制位**（`maxTokensPerRun/Day`）未进 WRT-03/KNW-04；overlay 只 human 写未进 WRT-06/KNW-05；§6.2 OKF 补齐（12:333）未加 verify/Decision 编辑/预算/闸门（S5） |
| **I6** 首次默认/工具组 | 13:50/107/198/256；12:221；13:67/68 | 已修（残余 08:392、默认面计数、图谱见 N-01/N-09/N-11） |
| **I7** okf.md 现状 | okf.md:73 packs/cases 范围、:78-79 迁移、:184 无整库导出、:188 13 案例归属已改 | **部分**：okf.md:15 仍写"无导出/备份/迁移"（与 :78-79/:184 冲突）；okf.md:11"18 个操作"与 :35（17 具名 + recall default）口径未统一 |
| **I8** deja 上游 | 非 pin ✓；`/memory handoff` 增（12:252）；memory_write 含 deja remember/handoff（12:227）；PRJ-03（12:148）；context_search（12:225） | **部分**：`deja embed` 未进 RET-03；`rules candidates` 未进 PRJ-04/LIF-09；`hook-plan`/`hook-antigravity` 未说明纳入/不做（12:264 只 session-start） |
| **I9** memos Viewer 23 | §7 已改"Viewer 约 23 个 route 模块（实现未收录，真实路由未知）+ SSE"（12:348）；§8.3 记"23 是 route 模块数"（12:395） | **部分**：12:196 CTL-05 仍写"**memos Viewer 23 routes + import**"；12:365 §8.1 未加"仅树清单，未运行" |
| **I10** 相邻 API/面板 | CTL-04（12:195）、CTL-05（12:196）、§7 相邻行（12:356）、webServer（12:277） | **未修**：memoir `/api/dsh-memoir/*`+面板/设置/Hot Memory、Dot workbench/手机个人记忆 API、project-manager `/_dsh/dsh-project-manager` 记忆读视图、projects `/projects-api/.../memory*`、causal `/metrics`/`/debug/recall`/`/mcp`+多租户/Bearer 均未进 CTL-04/05（webServer 只多列了 projects `/projects-api`）；`ai-memory` 已在 CTL-02（12:193）✓ |

## 3. 新矛盾 / 重要残余（按严重度）

### N-01（阻断级，默认自相矛盾）｜默认面图谱 vs 13 基线"图谱关"

- 现稿：12:225 `memory_search` 吸收 `memory_search_graph`；12:230 `memory_review`（默认开）吸收 `memory_search_graph`、`memory_expand_graph_node`；12:235"承接源侧默认开的 graph-search/expand"；13:67 `memory_review` 开；13:149 全预设共同项未提图谱。
- 但 13:59 基线 `RET-07 结构化/引用开，因果/图谱关`；13:125 平衡同样"因果/图谱关"；仅 13:134 OKF 按需"`RET-07` 图/refs/related 开"；13:144 全量未提 RET-07 → 继承图谱关。
- 源：prime 默认开 graph 2 工具，但 `graph.enabled=false`（primary-b:389）——"工具注册开、图谱投影关"是源默认；目标若照此，应在 13 明写"图谱工具随 review/search 注册；图谱投影/检索默认关（等价 `graph.enabled=false`）；OKF 按需才开图"。若图谱检索随 `memory_review` 恒开，则 13:59/125 的"图谱关"不成立。
- 首轮：B-02（默认面）与 13 基线对齐；M-08（STO-08 图谱/策略）。
- 修法：二选一并统一 12:225/230/235、13:59/67/125/134/149；同时在 §7 prime 行写清"目标默认 6 个 `memory_*`（5 core 含槽位 3 动作 + review）+ `cobweb_*` 保留；图谱工具开放但图谱索引/检索默认关"之类的明确口径。

### N-02（重要）｜`memory_review` 的"写/裁决/整理"与"只检索/建议"冲突；`memory_room_admin` 标"只读"

- 现稿：12:230"查询/建议与写动作分开：**写/裁决动作走 WRT-01 写策略/审批**；**`verified`/提案 approve/dismiss/人工裁决只能人走 `/memory proposals|review` 或面板**；模型可协助但不代替确认"；12:253"模型 `memory_review` **只检索/建议**"；13:223"模型 `memory_review` **只建议**"；13:67"其中写/裁决动作走 WRT-01 审批"。
- 问题：默认开的 review 里含 `memory_resolve_conflict`（裁决；primary-b:268）、`memory_room_admin`（merge/rename/retire 写；primary-b:264）、`memory_ruminate`（L1→L2→L3 写；primary-b:260）、`memory_dream`（整理）、`memory_migrate_workspace_identity`（迁移写；primary-b:265）。"只检索/建议"与"写/裁决走审批"不能同时成立；`memory_resolve_conflict` 是"裁决"还是"建议"未定，且"人工裁决只能人"与它列在模型工具冲突。12:229 又把 `memory_room_admin` 标"（只读）"，与 merge/rename/retire 矛盾。
- 首轮：B-04（人工确认）；S-02（重叠 owner）。
- 修法：给这 5 个工具逐动作定性：只读/建议（模型可调）、写（WRT-01 ask/审批）、仅人（`/memory review`/面板）；写明"WRT-01 ask 的'人确认'是否等于 verified 的人确认"；`memory_room_admin` 的 list 归 status，写动作归 review；把 12:253/13:223 的"只检索/建议"改为"只读/查询/建议；写/裁决动作按上表"。

### N-03（重要）｜`verified` "只走 `/memory proposals|review` 或面板" vs KNW-02 `/cobweb verify`、`case verify`

- 现稿：12:230、12:253、13:67 均写"`verified`…只能人走 `/memory proposals|review` 或面板"；但 12:209 KNW-02 写"`/cobweb verify` 人确认、Decision 原地修订/删除/改类型"；12:210 KNW-03 有 `case verify`；12:254/13:27 保留 `/cobweb` 16 子命令与 CORE-10；13:68"OKF 自己的开关另调"。
- 问题：OKF 库概念/案例的 `verified` 由 `/cobweb verify`、`case verify` 完成，不经 `/memory review`；"只走 /memory"是 B-04 修复后的过宽表述，与 KNW-02/03（I）和"保留 OKF 入口"冲突。
- 首轮：B-04、I5。
- 修法：改成"通用记忆的 `verified`/提案/人工裁决 → `/memory proposals|review` 或面板；OKF 库概念/案例 → `/cobweb verify`/`case verify`（保留入口，不并入记忆人工队列）；OKF 项目概念 `verified` 不由工具写"。

### N-04（重要）｜INJ-01 行内自相矛盾 + 13:53 把 DEC-06（M）列入"不随记忆总闸关"

- 现稿：12:104 包含栏"**仅通用记忆召回**…**不含 CORE-10 项目地图/项目指令/决策证据（由 KNW-05/PRJ-04/DEC-06 读取面控制）**"；同行的来源示例仍是"…**projects-mode 每步原位；OKF 项目地图每请求**"。13:53"零自动注入只指通用记忆召回（INJ-01）；CORE-10 项目地图/库地图（KNW-05）、项目指令（PRJ-04）、**决策/证据读取（DEC-06）保留，由 OKF/PRJ 自己的开关治理，不随记忆总闸关**"；13:96"PRJ-04 项目指令与 OKF 项目地图按各自开关走，不由 INJ-01 控制"。
- 问题：① 12:104 行内"不含"与示例矛盾；② 13:53 把 DEC-06（12:163 是 M；13:64 基线开；属 80 M/O）当 CORE-10/PRJ 保留项，则自定义关 DEC-06 或关记忆总闸时它关不关无答案（DEC-06 来源含 causal/project-memory/Dot，不只是 OKF）；③ 13:96 只豁免 PRJ-04/OKF 地图，未说 projects-mode 的项目共享记忆（PRJ-02 关）是否随 INJ-01。
- 首轮：M-06；B-03。
- 修法：12:104 来源示例移除 OKF 项目地图/projects-mode（或加"示例含被 INJ-01 豁免的通道"注）；13:53 改为"OKF 项目地图/库地图、项目指令、OKF 决策/证据读取（CORE-10/PRJ 自身开关）保留；DEC-06 是通用读取 M，基线开、注入随 INJ-01，可被自定义关"；13:96 补 projects-mode 项目共享记忆归 PRJ-02/PRJ-06 的说明。

### N-05（重要）｜I4 残余：12 的 PRJ-02/05/07 仍列 OKF 来源；STATE 双挂；"会话状态"措辞

- 现稿：12:147 PRJ-02 来源"…**OKF 只读库/案例**"；12:150 PRJ-05 来源"…**OKF 项目概念（非看板）**"；12:152 PRJ-07 来源"…**OKF overlay（仅个人笔记）**"；12:146 PRJ-01 含"STATE/[必读]/Hot Memory"；12:150 PRJ-05 含"STATE、目标板、会话账本…"；13:63"PRJ-05 状态/目标/看板关（看板/任务/会话账本不属于记忆本体；**不影响 OKF 项目概念/会话状态**）"；13:96"PRJ-05（看板/目标/会话账本）"。
- 问题：① 13:96 的 carve-out 只在 13；12 三行仍把 OKF 能力挂 PRJ-02/05/07，读者会以为关 PRJ-02 就关 OKF 库/案例；② **STATE 仍在 PRJ-01（开）与 PRJ-05（关）双挂**——13:63/96 把 PRJ-05 描述为看板/目标/会话账本（不含 STATE），但 12:150 仍列 STATE；13:63"不影响…会话状态"又像说 PRJ-05 的会话账本不受关影响，易混。首轮 I4 明确要求"若 STATE 归 PRJ-01，就从 PRJ-05 移除"。
- 修法：12:147/150/152 的 OKF 项标"KNW 保留、不随 PRJ 关"或移出；12:150 删 STATE（或明确"STATE 只归 PRJ-01；PRJ-05 不拥有 STATE"）；13:63 把"会话状态"改为"OKF 会话绑定/每会话库 recall"，与 PRJ-05 会话账本区分。

### N-06（重要，未修 I10）｜相邻 API/面板落点仍缺

- 现稿：CTL-04（12:195）来源仅 auto/memento/fish/meow/prime/mnemon/OKF；CTL-05（12:196）来源仅 memos/memento/fish/mnemon/prime/auto/projects-mode/causal/OKF/deja；§7 相邻 7 行（12:356）仍泛称"项目 API/CLI/面板"；webServer（12:277）列了 projects `/projects-api`，但无 memoir/Dot/project-manager。
- 漏：`dsh-memoir` `/api/dsh-memoir/*` + 面板/设置/Hot Memory（adjacent:650-656）；Dot workbench actions/手机个人记忆 API（adjacent:64-65）；project-manager `/_dsh/dsh-project-manager` 记忆只读视图（adjacent:200）；projects `/projects-api/projects/:id/memory*`（adjacent:943-947）；causal `/metrics`/`/debug/recall`/`/mcp`+多租户/Bearer（adjacent:548、CTL-10）。
- 首轮：I10（未修）、CTL-04/05、§7 承诺"每一类源接口都有落点"（12:344）。
- 修法：CTL-04/05 补上述源；或 §7 增"相邻 7 接口落点"小表，并明确"统一 `/memory` 面板/API、源 API 不照搬/标 D"。至少 memo/panel 与 API 各有名字或明确不做。

### N-07（重要）｜I9 残余：CTL-05 仍写"memos Viewer 23 routes + import"

- 12:196 `CTL-05` 来源仍"**memos Viewer 23 routes + import**"；12:348 §7 已改"约 23 个 route 模块（实现未收录，真实路由未知）+ SSE"；12:365 §8.1 只写"Viewer/API 记录"；12:395 已说明"23 是 route 模块数"。
- 问题：§7 已对、CTL-05 未对；"23 routes + import"重复计数/把模块数当路由数；§8.1 未标"仅树清单"。
- 修法：12:196 改"23 个 route 模块（实现未收录；含 import-export 模块）+ SSE"；12:365 加"仅树清单，未运行"。

### N-08（重要）｜I5 残余：overlay human-only、ingest 预算控制位、§6.2 清单

- 现稿：12:121 WRT-03 来源/包含无 OKF ingest 预算；12:211 KNW-04 无预算；只有 12:171 OBS-02"OKF influence/eval/ingest 预算"（成本/usage 侧）。12:124 WRT-06、12:212 KNW-05 未写"overlay 只 human 写（`by: human:`），不写项目/证据/basis"（12:296 I-8、12:233/254 只泛化）。12:333 §6.2 OKF 补齐未含 verify/Decision 编辑删除改类型/项目概念 remove/ingest 预算/usage/lib 闸门。
- 首轮：I5、S5。
- 修法：WRT-03 或 KNW-04 加"OKF ingest `maxTokensPerRun/Day`（0=不限；50k/100k 候选/观察值）"；KNW-05/WRT-06 加 overlay human-only；12:333 追加 S5 清单。

### N-09（重要）｜08:392 仍把"记忆默认预设"列待定；08 MEM 来源列未同步

- 08:392（§9 待拍板 1）："记忆默认预设：首次启用高亮哪一个（兼容轻量/平衡/OKF 按需/全量高召回），还是首次强制选；能否'暂不启用记忆'…"——与 13:50/107/198/256"已定：`manual`、平衡仅推荐高亮、允许暂不启用"直接冲突；仍列 4 个旧预设（无"仅手动"）。
- 08:297 说"8 个记忆源 + 7 个相邻提供者…上表列的是各插件对 MEM-1..7 的主/次归属"，但 MEM-4（08:63）仍缺 Dot/project-memory/project-manager/OKF，MEM-6（08:65）缺 OKF/projects/projects-mode，MEM-7（08:66）缺 OKF，MEM-10（08:69）缺 project-manager/projects（12 已用）。
- 首轮：M-13、M-14、S3、I6/I4。
- 修法：08:392 改为"首启已定 manual（详见 13 §3/§11）"或移出待拍板；08:297 加"相邻 7/OKF 落点见 12 §4/§7/§8.1"（或补来源列）。

### N-10（重要-低）｜`kb_manage` "注入复用 `INJ-04`"是错 xref

- 12:247："`project-manager` 的 `kb_manage`（知识卡）… 注入复用 `INJ-04`（id+updated、full/sum/off）"。但 12:107 `INJ-04` 是"压缩边界"（摘要前剥离/压缩后重注入/压缩摘要提案）。知识卡注入是 pre-step 按 `id+updated` 版本化全文（adjacent:234、I2），应复用 `INJ-02`/`INJ-03`（通道/版本化全文），内容形态 `full/sum/off` 对应 `INJ-05`；`INJ-04` 仅在压缩后重注相关。
- 首轮：I2（其修法建议原文误写 INJ-04，lead 照抄）。
- 修法：改为"注入复用 `INJ-02`/`INJ-03`（`id+updated` 版本化全文；`full/sum/off` 见 `INJ-05`）；压缩后清 `kbSeen` 与 `INJ-04` 对齐"。

### N-11（重要-低）｜默认面计数与 13:262 残留

- 12:221/353、13:67"5 核心 + 3 槽位动作 + `memory_review`" vs 12:235"`memory_slot_*` 拆到核心写/读/删"：槽位 3 动作不是独立工具，默认 `memory_*` 是 6 个；§7 prime 未写目标默认 N。
- 13:262（§11 #7）仍写"`STO-08`/`CTL-11` 是否独立 ID"——12 已把它们作为独立 ID（12:86/202、进入 91 计数），13 基线已用；应删或改为"是否再拆细/合并"。
- 修法：统一"默认 6 个 `memory_*` 工具（5 核心，含槽位写/列/关 3 动作；+ `memory_review`）+ `cobweb_*` 保留；`memory_admin`/`memory_causal` 封印"；13:262 删除该待定。

### N-12（重要-记录口径）｜§8.3"0 阻断/重要项已修（逐条）/未再跑第二轮"需按本轮改写

- 12:365-374 逐源"0 阻断；重要/建议项见 §8.3"；12:388"修后未做第二轮独立复核"；12:389"阻断项已修（3 类）"；12:393"重要项已修（逐条）"；12:398"本轮未做：…未再跑第二轮独立复核"。
- 本轮结论：B-01/B1 部分；新默认矛盾 N-01；I10 未修、多项部分。上述表述现在偏乐观，且"未再跑第二轮"已不成立（本文件即第二轮）。
- 修法：按本文件更新 §8.3：记快照 hash/时间、本轮结论（已修 3/部分 2；重要 14/9/1）、"0 阻断"改为"原始 5 阻断中 3 已闭环、2 部分；另发现 1 类默认矛盾 + 1 类接缝残余"；删除"未再跑第二轮"；把"重要项已修（逐条）"改为逐条状态或"见本轮复核"。

## 4. 建议（不阻断；实现前顺手处理即可）

- **S1 残留**：12:233"**OKF 的唯一写入口仍是 `cobweb_write`**（/cobweb ingest、case freeze/add、overlay 各走原入口）"自相矛盾——应为"项目 `cobweb/` 的唯一写入口"；12:228 `memory_forget` 补"不删 `cobweb/` 项目概念/Decision（走 `cobweb_write(remove)`）"。
- **S-02 重叠 owner**（12:395 已承认待实现前定）：`STO-06↔WRT-07`（vault/lock 在 12:84 与 12:125 双列；13:58 STO-06 又写"云/自动同步关"，同步实归 IMP-06）、`RET-05↔WRT-02`、`CAP-04↔LIF-05`、`LIF-04↔IMP-04`、`INJ-09↔OBS-01`、`memory_search↔memory_review`（graph）、`memory_status↔memory_review`（room_admin）。
- **S-03/S-04 微项**：fish `/merge-workspace`、factGate/factCap、saveStore 合并；memento `auditRetentionDays`/可见集/`memory action=query`；mnemon View 五元组/`writeEnabled`；meow PROJECT.md/privacy/debug；auto `legacy.adopt`；D 清单（memoir-repair、projects-mode token 估算）未单列（12:395 只写"MEM-10 等小项"）。至少把"仍未修"清单补全，别让读者以为只差 memento 审计。
- **13 小项**：STO-08"参与拓扑 off/manual"未给唯一默认（13:58/214）；13 未提 TUI（M-10 曾要求，12:283 已承接）；13:144 全量"INJ-03 会话开始冻结"与 INJ-01"每轮全量"并存，需写清冻结对象（首帧快照 vs 每轮全量）；13:16"首次启用选一个"与"默认 manual"可更精确；13:87 PRJ 行仅 OKF 按需列写"项目决策进 cobweb/"，靠 13:95 注兜底。
- **12 小项**：12:272"auto? 无"可删；12:348"13 配置字段"易读成"文档 13"（实为 13 个字段）；12:395"STO-01 JSON/SQLite 与 08 MEM-2 口径在实现前对齐"已过时（12:79 已标显式 backend；残余是 13 自定义/预设未列 JSON/SQLite，S-05）；13:125"地板"未给数值（13:94 注 0.5）。
- **I7/I8 小项**：okf.md:15 改"无整库导出/备份/恢复、无 schema 迁移（仅旧 `okf/` 一次性搬迁、包级 trash/undo、ingest `--export`）"；okf.md:11"18 操作"→"17 具名 op + `recall default` 变体"；`deja embed`/rules candidates/hook-plan 明确"纳入或不做（D）"。
- **13 候选数字**：13:94/178/183 已标来源/单位/候选（30 天、0.5 地板、800 来自 fish maxChars 字非 token）；保持，不用再改；13:104/118 等地板/预算数字无实测前不加具体值即可。

## 5. 仍建议在实现前处理（5 条以内）

1. **§5.3 一次性收口（阻断残留）**：`agent/disposed` 只留 auto 自动整合；`session/disposed` 留 memos flush、project-memory 清理、auto audit/dream；把 mnemon View 释放/清 pending 移到 `turn/end`；删 `memento store`（改记"插件卸载关 store"）；memoir gate 移到 `agent/disposed`；`agent/pre-step` 加 project-memory（`[Memory Inject]`）；`turn/end` 加 mnemon。同时修 `approval`（移出 Dot/project-manager，Dot 归 `tool/pre-execute`）、`schedule`（删 fish 自更新）、`agent/created`（mnemon/prime 非"View 初始化"）、`systemPrompt`（worker prompt 非 section）、补 fish `agent/inbox/inserted`/`turn-stopping`。
2. **默认面图谱二选一**：统一 12:225/230/235 与 13:59/67/125/134/149；明确"图谱工具注册开、图谱投影/检索默认关"还是"默认开图"；并把"5+3+1"计数改成"6 个默认 `memory_*` 工具（5 core 含槽位 3 动作 + review）"；§7 prime 写目标默认 N。
3. **人工确认边界逐工具定死**：`memory_review` 的只读/建议/写-需审批/仅人四类；`memory_resolve_conflict`、`memory_room_admin` 写、`memory_ruminate`/`memory_dream`/`memory_migrate_workspace_identity` 定性；`room_admin` 改"只读"；`verified` 加 OKF carve-out（`/cobweb verify`/`case verify`）。
4. **INJ-01/DEC-06 与 PRJ/KNW/STATE**：12:104 示例与"仅通用记忆"对齐；13:53 的 DEC-06 豁免改为 CORE-10 读取；12 的 PRJ-02/05/07 OKF 来源加 carve-out；12:150 去 STATE 双挂；13:63"会话状态"改"OKF 会话绑定"。
5. **接口落点与文档一致性**：I10（memoir/Dot/project-manager/projects API/面板进 CTL-04/05 或 §7 小表）；CTL-05 改"23 route 模块"；OKF overlay human-only/ingest 预算控制位/§6.2 清单；08:392 改已定 manual、08 MEM 来源列同步；13:262 删"STO-08/CTL-11 是否独立 ID"；§8.3 按本轮更新。

## 6. 限制

- 静态阅读；未运行插件/模型/MCP，未写项目/库，未改 12/13/08；只写本文件。
- 12/13 在复核期间仍可能被并发修订；行号以开头快照为准，短引文兜底；若再改请按短引文重定位。
- 未逐条重读 91 行（用脚本清点类型/数量 + 抽查行）；M/I 的"已修"指落点存在且与首轮要求相符，不表示运行时有效；"未发现"不等于不存在。
- 首轮报告的修法建议本身有误（如 `memento store`/`mnemon View` 挂 session/disposed、`kb_manage` 写 INJ-04）；本复核以附录源行为准，不照抄首轮修法。
- 本文件不构成验收/签字/通过率；§8.3 的最终措辞由 12 作者按本轮结果改写。
