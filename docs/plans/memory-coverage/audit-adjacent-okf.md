# 独立复核：相邻 7 + OKF 0.3.1 + deja 上游补充（vs 12/13）

> 复核者：audit-adj-okf（AI，独立复核；不是人类评审）。只读来源、12/13/08 与附录；未改项目/库/12/13/08/附录，只写本文件。
> 快照（2026-12-25 00:0x +08，复核时 12/13 已冻结）：
> - `12-memory-coverage-v1.md` sha256 `788006422c23…`（落盘时；复核期间 12 曾 `e537ef45…` → `af166a6a…` → `788006422c23…`；落盘前复核过 5.1/5.3/7/8 关键行号未变，行号以 `78800642…` 为准）
> - `13-memory-switches-v1.md` sha256 `1b381d287f65…`
> - `memory-coverage/adjacent.md` `b9e33ca31c7b…`；`okf.md` `232310b1f872…`；`deja-upstream.md` `a7f80e1a3ec2…`；`08-feature-units-v1.md` `342360c719ca…`
> 口径：静态阅读；未运行插件/模型/MCP；未跑 cobweb 工具写项目；不把附录/案例当效果证明；不设验收/签字/报告。本报告是 12 §8.3 的输入，不写进 12。
> 严重度：**阻断** = 按现稿实现会接错/漏掉核心接缝或默认自相矛盾；**重要** = 真实漏项/错标/边界冲突，应在做 13 前修；**建议** = 口径、计数、文档一致性。

## 0. 结论摘要

- **阻断 1 项；重要 10 项；建议 5 项**。
- 总体：相邻 7 的**方法面**多数已落点（Dot 个人活体/做梦/陈旧归档、project-memory 懒索引/分片/path:line/晋升/审计影子、causal 17/预测/反事实/睡眠、memoir 快照/候选/蒸馏、projects-mode 指令/原位替换/简报/归属、projects 主题文件/索引/归档/CSRF 都有名字）；**接口面**仍偏粗，最集中的问题是 **12 §5.3 宿主接缝表**（缺 `systemPrompt` 主接缝，memoir/memento/auto 接缝错映；缺 `agent/turn-stopping`、`agent/disposed`、`fs/observed`、`projectMemory` 服务、project-manager 的 STATE/[必读] 注入链）与 **13 首次默认/跨域开关**（默认仅手动 vs 平衡高亮；PRJ-02/05/07 关但 KNW 仍开 OKF 部分）。
- OKF 现状**大部分计数准确**（4+2 工具、16 子命令、3 段注入、5 页面板、77 案例=12 旧+65 新、36 题 eval 等已逐项核过），但 **3 处现状/边界表述不准确**（`packs` 唯一检索范围、无迁移、13 案例归属），且 12 的 KNW/WRT/OBS/LIF 漏了 OKF 的 **ingest 预算/usage、`/cobweb verify`、Decision 原地修订/删除/改类型与项目概念 remove、lib 导入闸门/allowAssistant** 等能力。
- deja：**没有把 9 modes/hooks/team 直接写成 pin**（§2.3、§7 有总注）；但 §4/§5.3 把上游能力与 pin 行混列、无逐项标记，仍可能被误读为 pin 事实；`/memory handoff` 在 12 不存在（与 deja-upstream 映射不一致）。
- 逐源矩阵见 §3；OKF 逐项核对见 §4；13 数字/默认清单见 §2.7。

### top 5 漏项/错标

1. **12 §5.3 缺 `systemPrompt` 主注入接缝，且 memo/auto/memoir 接缝错映**（B1）。
2. **project-manager 的 `[必读]`、`turn-stopping`、`ai-memory` CLI、`landfill import/merge/register/validate`、`kb_manage` 知识卡未在 12 落点**；§5.3 也缺 project-manager 的 pre-step/systemPrompt.context（I1、I2）。
3. **project-memory 的写治理/守卫在 WRT-01..08 全缺**（根安全、secret 扫描、写前去重/合并、task 可见性、`deleted.json`、`_readOnly`），`projectMemory` 服务 seam 未列（I3）。
4. **13 首次默认自相矛盾**（§3“默认预设：仅手动/首次启用默认停在这里” vs §4“平衡（暂定初始高亮）” vs §11 未定），且 **PRJ-02/05/07 在基线关、KNW-01..06 仍开**，OKF 的库/案例/项目概念/overlay 到底随谁关不清楚（I4、I6）。
5. **OKF 能力漏落 + 现状 3 误**：ingest 预算/usage、`/cobweb verify`、Decision 原地修订/删除/改类型（及项目概念 remove）、lib 导入闸门/`allowAssistant` 未落；`packs` 唯一检索范围、无迁移、overview/architecture 13 案例归属均不准（I5、I7）。

### 优先修 3 项

1. **先修 §5.3**：加 `systemPrompt` 行（memento -50、memoir 150、auto 4000、OKF 880/899/900、Dot guidance 9000、projects-mode 300、causal 300、projects 700 等）；把 auto 从 `turn/end` 移到 `agent/disposed`、memoir/memento 从 `session/start`/`pre-step` 移出；补 `agent/turn-stopping`、`fs/observed`、`projectMemory`、project-manager pre-step/context/`[必读]`。
2. **冻结 13 的默认语义**：首次启用到底“仅手动”还是“平衡高亮”二选一；给 PRJ-02/05/07 中的 OKF 部分加“不随关、由 KNW 保留”的 carve-out；拆清 STATE/session-ledger 在 PRJ-01/03/05 的归属；写清 `memory_manage` 封印、`memory_causal` 关与 CTL-01 的关系。
3. **补 OKF 能力与现状**：12 加 ingest 预算/OBS、`/cobweb verify`、Decision 原地修订/删除/改类型与 `cobweb_write(remove)`（LIF-04/DEC-01/KNW-02）、lib 导入闸门；okf.md 改 `packs`/迁移/13 案例归属；12 §5.1 改“项目 `cobweb/` 唯一写入口”口径。

---

## 1. 问题清单

### 阻断

#### B1（阻断）12 §5.3：缺 `systemPrompt` 主注入接缝；memento/memoir/auto 接缝错映

- **引用**：12 L237–252（尤其 L241–247）；附录 `primary-a.md` L319、L369（memento `systemPrompt.section` order -50，会话首次冻结；无 pre-step/session-start hook）；`primary-b.md` L697（auto 唯一 section order 4000）、L699–702（auto `agent/disposed` 自动整合，`session/disposed` 审计/dream 清理）；`adjacent.md` L662–663（memoir `systemPrompt.section` order 150，会话首次冻结；无 pre-step）、L210（project-manager `agent/turn-stopping`）、L207（project-manager pre-step autoRead）；`okf.md` L56–59（OKF 三段 + 子 agent 提示）；12 L101–104/INJ-01..04。
- **问题**：§5.3 是“目标宿主接缝 → 吸收的接缝”映射表，但：
  1. **完全没有 `systemPrompt` 行**（`systemPrompt` 在 12 仅出现于 INJ-02 的“包含”列 L102）；而 memento、memoir、auto、OKF 库地图/召回、Dot guidance、projects-mode 指令、projects coordinator、causal 用法段、memos/meow/prime 的 guide/稳定区，全部走 `systemPrompt.section/context`。这是相邻/OKF 最大的注入接缝，未进入目标接缝表。
  2. `session/start`/`agent/created` 行写“**memento snapshot、memoir 快照**”（L241）：两者都不是 `session/start` hook；memento 是 `systemPrompt.section` order -50（会话首次求值冻结，`primary-a` L319/L369），memoir 是 `systemPrompt.section` order 150（`adjacent` L662）。按该表实现会把首帧冻结做到错误的接缝。
  3. `agent/pre-step` 行写“**memoir 首轮**”（L242）：memoir 没有 pre-step；首轮/系统提示冻结由 section 完成（`adjacent` L662、L693–694）。
  4. `turn/end` 行写“**auto 自动整合**”（L247）：auto-memory 的 `autoSummarize` 由 `agent/disposed` 触发（root agent 销毁/会话结束），不是 `turn/end`；`session/disposed` 做 `audit.cleanup`/dream 记录（`primary-b` L701–702、L764）。按该表把 `turn/end` 当自动整合触发，会与源的“非每轮写”语义相反。
- **影响**：INJ-01/02/03/04/05/07/10、CAP-04、LIF-05、PRJ-01/03 的目标接缝不成立；实现时要么漏注入（memoir/auto/OKF 库召回）要么在错误时机冻结/写入。
- **建议修法**：§5.3 增加 `systemPrompt` 行并逐源列 order/冻结：`memento -50`、`memoir 150`、`auto 4000`、`OKF 880/899/900`、`Dot guidance 9000`、`projects-mode 300`、`projects 700`、`causal 300`（→ INJ-02/03/05/07/10）；`session/start` 只留真正的启动 hook（deja、subagent hints、agent/created）；`agent/pre-step` 只留 memos/prime/meow/mnemon/projects-mode/Dot living memory/fish/auto?（auto 无 pre-step，移到 systemPrompt）、project-manager autoRead；`turn/end` 改为 memos 队列、prime 捕获、meow 反思/dream、fish 自动扩词；另增 `agent/disposed` 行：auto 自动整合/清理、memoir gate 清理、project-memory/session 清理；`session/disposed` 保留 memos flush、mnemon View、memento store、auto audit/dream 记录。

### 重要

#### I1（重要）12 §5.3 仍缺相邻专用接缝/服务：`agent/turn-stopping`、`agent/disposed`、`fs/observed`、`session/event` tool/call、`projectMemory`

- **引用**：12 L237–253；`adjacent.md` L207（project-manager pre-step autoRead + compaction 事件）、L210（`agent/turn-stopping` nudge，每轮≤2 次）、L356–360（project-memory `fs/observed` 300ms 合批懒索引、`session/event` turn/start/step/start/tool/call、`session/disposed`、`loader/volatile-update`）、L341（`ctx.provide('projectMemory', {recall,remember,forget,stats})`）、L662–663（memoir `agent/turn-stopping` autoDistill）；`primary-b.md` L699（auto `session/event` 累积/tool/call 污染）、L701（`agent/disposed`）；`adjacent.md` L1123（session ledger 归 PRJ/SES）。
- **问题**：§5.3 未列 `agent/turn-stopping`（memoir 自动蒸馏、project-manager 收尾拉回）、`agent/disposed`（auto 自动整合、memoir gate、project-memory/session 清理）、`fs/observed`（project-memory 懒索引 CAP-03）、`session/event` 的 `tool/call`（auto 污染标记、project-memory trigger 匹配）、`ctx.provide('projectMemory')` 服务 seam。project-manager 的 `agent/pre-step` 自动读 STATE/[必读] 也未在 L242 出现（L242 没有 project-manager）。
- **建议修法**：§5.3 增 `fs/observed`（→ CAP-03）、`agent/turn-stopping`（→ CAP-04/LIF-05/PRJ-03）、`agent/disposed`（→ CAP-04/LIF-05/07）、`session/event`（→ CAP-02/03，列 tool/call 用途）、`service/provide`（`projectMemory`、`ctx.get` 服务 → CORE-2/3、INJ-08）；`agent/pre-step` 补 project-manager autoRead（STATE+[必读] 按 hash 版本补发、kbAutoRead）。如认为 `agent/disposed` 属于 `session/disposed` 的细分，至少在“吸收的接缝”写清两者的不同职责（源里明确 `agent/disposed` ≠ session end）。

#### I2（重要）project-manager 记忆面漏项：`[必读]`、`turn-stopping`、`ai-memory` CLI、`landfill import/merge/register/validate`、`kb_manage` 知识卡

- **引用**：12 全文中 `必读` 0 次、`turn-stopping` 0 次、`ai-memory` 0 次、`kb_manage` 0 次、`landfill merge/import/register/validate` 0 次；现有落点仅 12 L116（唯一写通道）、L121（直写拦截）、L143/L147（STATE/看板）、L145（`recall`）、L146（prompt rules）、L132（`landfill` 泛称）、L234（`/landfill` 项目命令）。附录 `adjacent.md` L191–192（landfill 工具全 op + kb_manage）、L199（ai-memory 唯一写通道 + 子命令）、L207/L228/L234/L244（STATE+[必读] 全文按 hash 版本注入、`NEED_FULL_READ`）、L210（turn-stopping nudge）、L225（import evidence）、L254（merge/retire）、L277（register/aliases/merge）、L282（validate）、L1127（知识卡：KNOW + MEM-4 注入复用，不塞 MEM-2）。
- **问题**：
  1. `[必读]`（required reads）是 project-manager 项目记忆的核心载体（读全才许写、按版本全文注入、`replaces`/`writer`），12 只在 PRJ-01 写“STATE/Hot Memory”/INJ-05 写“全量/上下文包”，`[必读]` 无任何落点；`WRT-06` 也无 `NEED_FULL_READ`/`DROPPED_ANCHORS` 守卫。
  2. `agent/turn-stopping`（project-manager 未读完/未落盘 nudge、每轮≤2 次）未落（同 I1）。
  3. `ai-memory` 是附件的唯一写通道/CLI；12 的 CTL-02 列了 `/landfill` 但无 `ai-memory` 命令；`retire/merge/restore-dir/purge-retired/aliases/validate/import` 未落（LIF-04 只有“project-manager landfill”，WRT-04/IMP-02/IMP-05/OBS-03 也没有）。
  4. `kb_manage`（知识卡，独立 KNOW/知识注入；`id+updated` 版本全文注入、full/sum/off）在 12 既未落 KNW/INJ，也未按 §2.2 标 D。相邻附录明确说“不是项目记忆本体，属 KNOW/知识注入”“KNOW + MEM-4 注入通道复用，不要塞进 MEM-2 真源”（L192、L1127）。
  5. `landfill register`（跨 CLI 项目注册/别名）、`landfill import`（本地文件→evidence）、`landfill merge`（plan/note/commit，可 restore）、`landfill validate` 没有明确方法落点。
- **建议修法**：PRJ-01/INJ-02/INJ-03/WRT-06 补 `STATE+[必读]` 全文/版本/读全协议；§5.3 补 turn-stopping（I1）；CTL-02 补 `ai-memory` CLI；LIF-04/WRT-04 补 retire/merge/restore/purge；IMP-02 补 `landfill import`；PRJ-06 补 register/aliases；OBS-03/LIF-06 补 validate/journal；`kb_manage` 在 §2.2 标 D（归 KNOW）并在 KNW/INJ-04 写“知识卡注入复用 MEM-4（id+updated、full/sum/off）”，不并入 MEM-2。

#### I3（重要）project-memory 写治理/守卫在 WRT-01..08 全缺；`projectMemory` 服务 seam 未落

- **引用**：12 L115–123（WRT 八行均无 project-memory）；12 L68/77/78/95/101/132/143/147/148/155/159/170/178/181 有 project-memory，唯独 WRT 无；附录 `adjacent.md` L395–400（根安全 `assertSafeRoot`、`memoryDir` 留根内、`files` 仅项目内相对路径、secret 字段拒绝、去重/强化/近邻合并、`maxForgetMatches`、taskVisibility）、L402–409（90d 衰减、容量、deleted.json 5 条、forget 真删）、L341/L1117（`projectMemory` 服务 seam 4 动词，CORE-2/3）。
- **问题**：project-memory 是相邻 7 中“写门/守卫”最完整的一个，却只在 CAP/STO/RET/LIF/PRJ/DEC/OBS/IMP 出现，WRT-01（写策略/审批）、WRT-02（候选/核实）、WRT-04（去重/合并/冲突）、WRT-06（写前守卫/唯一入口）、WRT-07（敏感数据）、WRT-08（权限/失败方向）全部未提；`projectMemory` 服务 seam 也未在 §5.3/§5.1。这属于真实漏落（§8.2 要求能力/接口族有落点；§8.1 相邻行目前写“见 §4/§7；非记忆列 D；待复核”，若维持现状则“待复核”应据此标出该漏落）。
- **建议修法**：WRT-04 加 project-memory `dedupOverlap/reinforceBand/autoMergeCos`、`prev` 覆盖、`deleted.json`；WRT-06 加 `assertSafeRoot`/`memoryDir` 根内/相对路径/secret 扫描/`maxForgetMatches`/`taskVisibility`；WRT-07 加 secret 字段拒绝；WRT-08 加 `_readOnly` 降级/根拒绝；§5.3 加 `ctx.provide('projectMemory')`（CORE-2/3）；PRJ-05 的 task bridge 按 adjacent G10 归 PRJ-2 任务绑定、不并 MEM-2（见 I4）。

#### I4（重要）非记忆项误纳入 + OKF 跨域归属导致 13 基线冲突（session-ledger/目标板/task bridge；PRJ-02/05/07 的 OKF；STATE 双挂）

- **引用**：12 L145（PRJ-03 含“Dot context_handoff/session ledger”）、L147（PRJ-05 含“Dot 目标板/session ledger；project-manager 看板/STATE；project-memory task bridge；OKF 项目概念（非看板）”）、L143（PRJ-01 含 STATE）；13 L57（`PRJ-01` 开、`PRJ-05` 关）、L62（KNW-01..06 开）；附录 `adjacent.md` L1123（session ledger = 工作状态投影/收件箱，不是长期记忆 → PRJ-2/6 或 SES；**MEM-6 不吸收**）、L1118（task 绑定/可见性 → PRJ-2；`MEM-2/6 没有任务作用域`）、L474（任务跨会话 + 安全绑定 → 归 PRJ-2，建议不并 MEM-2）、L178（Dot 未纳入：目标板、会话账本 UI/今日视图）。
- **问题**：
  1. **非记忆误纳入**：12 PRJ-03/PRJ-05 把 Dot 的 `session ledger`、`目标板`、project-memory `task bridge`、project-manager `看板` 作为 MEM-6（PRJ-03/05）来源；相邻附录明确说这些是状态投影/看板/任务绑定，应归 PRJ-2/6 或 SES，`MEM-6 不吸收`。12 §6.3 却说“看板、任务派发等非记忆不纳入”，同一文件自相矛盾。
  2. **13 基线跨域冲突**：12 把 OKF 只读库/案例放在 PRJ-02（L144）、OKF 项目概念放在 PRJ-05（L147）、OKF overlay（仅个人笔记）放在 PRJ-07（L149）；13 基线 L57 却把 `PRJ-02/05/07` 都关，而 L62 又要求 KNW-01..06 全开。于是“关 PRJ-02 是否关掉 OKF 只读库/案例”“关 PRJ-05 是否关掉 OKF 项目概念”“关 PRJ-07 是否关掉 overlay”均无答案；KNW-03/KNW-05 与 PRJ 开关直接打架。
  3. **STATE/session-ledger 双挂**：STATE 同时在 PRJ-01（开）与 PRJ-05（关）；session ledger 同时在 PRJ-03（开）与 PRJ-05（关）；project-manager 的 STATE/[必读] 注入若随 PRJ-05 关，会与 PRJ-01/PRJ-03 的“项目记忆/手动交接开”冲突。
  4. **PRJ 表与 13 注释不一致**：13 L89 注说“项目决策/证据写 `cobweb/`”（对所有预设），但 13 L82 的 PRJ 行只在“OKF 按需”列写“项目决策进 `cobweb/`”；基线/兼容/平衡/全量下项目决策写哪里在表上不清楚。
- **建议修法**：
  - 12 PRJ-03 删 `session ledger`（只留 context_handoff/handoff）；PRJ-05 改为“项目状态/目标/任务**记忆边界**”，把 `目标板、看板/卡片、任务桥、session ledger` 标 D/归 PRJ-2/6/SES，只保留“状态投影中可作为记忆的来源（如 STATE 摘要/当前事项）”并加注“不吸收任务/看板本体”；PRJ-01 保留 STATE/[必读]；若 STATE 归 PRJ-01，就从 PRJ-05 移除；若 STATE 归 PRJ-05，则 13 基线不能关 PRJ-05。
  - 12 PRJ-02 删“OKF 只读库/案例”（归 KNW-03）；PRJ-05 删“OKF 项目概念”（归 KNW-01）；PRJ-07 删“OKF overlay”（归 KNW-05）；或至少在这三处加“OKF 部分由 KNW 保留，不随本开关关闭”，并在 13 基线/预设表同步加 carve-out。
  - 13 L82 的 PRJ 行改为全预设“同左；项目决策/证据仍写 `cobweb/`（KNW 保留）”，与 L89 注一致。

#### I5（重要）12 对 OKF 能力漏落：ingest 预算/usage、`/cobweb verify`、Decision 原地修订/删除/改类型与项目概念 remove、lib 导入闸门/`allowAssistant`/overlay human-only

- **引用**：`okf.md` L112（`maxTokensPerRun`/`maxTokensPerDay` 是 ingest 模型调用预算；`cobwebTokens` 注入预算；无条目数上限）、L162（usage/budget、recall tokens；无费用账本）、L14/L39/L110/L118（`/cobweb verify` 人确认库概念、追加 `human:`、`draft→stable`、写 log；`stable` 需 human verified；`verified` 不能由工具写）、L23/L147（Decision 可由 agent 原地修订/删除/改类型；字段级日志；`deprecated` 可改回；`superseded_by` 可改）、L125（`cobweb_write(remove)` 删项目概念/Decision，无回收站）、L114（`lintDir(profile: import|local|deliver)` 导入闸门、`disabled/` 物理隔离）、L116（`allowAssistant`）、L46/L114（`POST /overlay` 只 human、`by: human:`）。
- **12 对照**：WRT-03 L118 无 OKF；OBS-02 L168 只写“OKF influence/eval”；KNW-03 L206 只有 `case verify`，KNW-02 L205 只有 `verified/tier`；DEC-01 L155/DEC-04 L158/LIF-04 L132/WRT-04 L119 均无“原地修订/删除/改类型”“项目概念 remove”；WRT-05 L120 无 OKF，WRT-07 L122 只有 “deliver lint”，KNW-06 L209 只泛称“lib 管理/回收站”；`allowAssistant` 12 全文 0 次；KNW-05 L208 未写 overlay 只 human。
- **问题**：
  1. **ingest 预算/usage**：OKF 有真实的模型调用预算（run/day）与 `usage` 账本，13 基线 `KNW` 全开、`KNW-04` 入库开；但 12 把 OKF 预算只映射到“地图预算”，ingest 预算/usage 无落点（WRT-03 配额/成本上限与 OBS-02 成本账本均漏）。
  2. **`/cobweb verify`**：库概念的人确认/`human:`/`draft→stable` 流程未落；只落 `case verify` 与泛化 `verified/tier`。13 的 WRT-02“候选/人确认”开，却不清楚库概念如何从 draft 到 stable。
  3. **Decision 原地修订/删除/改类型 + 项目概念 remove**：0.3.1 当前代码/README/测试明确支持（`src/cobweb/tools.js` L338、`cobweb/interfaces/model-tools.md` L19/L45、README L257；`remove:true` 对 Decision 也可用，无回收站）；12 的 KNW-02 只列字段、DEC-04 只有 deprecated/superseded_by、LIF-04 只有 lib trash/undo/disabled，均未覆盖。若按 12 只做“新文件+deprecated”会与 0.3.1 当前行为不符（且该变更只保留一版 supersede 不是唯一做法）。
  4. **lib 导入闸门/`allowAssistant`/overlay human-only**：`lintDir(import)` 失败进 `disabled/` 是 OKF 的外部导入信任边界，WRT-05/IMP-07 未提；`allowAssistant`（是否收助手来源；WRT-07 只写 `includeUserClaims`）未落；overlay 的人写边界未落（WRT-06/CTL-10）。
- **建议修法**：
  - WRT-03 加“OKF ingest `maxTokensPerRun`/`maxTokensPerDay`（0=不限；run 50k/day 100k，候选/观察值）”；OBS-02 加“OKF usage/budget 账本”；KNW-04/IMP-02 注明 ingest 预算是模型调用预算，不等于写入配额。
  - KNW-02/WRT-02 加 `/cobweb verify`（库概念人确认、`human:`、`draft→stable`、写 log）；与项目概念“工具不能写 verified”区分。
  - KNW-02/DEC-01 加“Decision 可原地修订/删除/改类型（字段级 log；`deprecated` 可改回；`superseded_by` 可改）；新文件+deprecated 仍是可选做法”；LIF-04 加“`cobweb_write(remove)` 删项目概念/Decision，无回收站；lib trash/undo 是包级回收站”，避免把两者混为“OKF 可回收”。
  - WRT-05/IMP-07 加“OKF `lib add` 导入闸门：`lintDir(import)` 失败进 `disabled/`，物理隔离；`deliver` lint”；WRT-07 加 `allowAssistant`；WRT-06/KNW-05 加“overlay 只 human 写（`by: human:`），不写项目/证据/basis”。

#### I6（重要）13 首次默认/预设自相矛盾；工具组默认与 12 未对齐

- **引用**：13 L45（“安全基线（默认预设：仅手动）”）、L48（“首次启用默认停在这里（或要求用户选一个预设）”）、L73（“平衡（暂定初始高亮）”）、L100（“`平衡` 只是暂定高亮……首次启用仍应让用户看到 5 个预设……可‘暂不启用/仅手动’”）、L236（§11.1“初始高亮：`平衡` 还是 `仅手动`；是否首次强制选；是否允许暂不启用”）；12 L223（`memory_manage` 默认封印）、L225（`memory_causal` 默认关）、L58（89 项 M44/O40/X4/I1）；13 L61（`CTL-01..05` 开）。
- **问题**：
  1. **首次默认三说并存**：§3 说默认预设=仅手动、首次启用默认停在这里或强制选；§4.1/§4.2 说平衡是暂定初始高亮；§11.1 又说初始高亮/是否强制选未定。三处不能同时成立；首次启用到底预选哪个没有唯一答案。YAML 示例 L161–162 又写 `enabled: true`/`preset: balanced`，未标“仅示例”，更容易被读成默认=平衡。
  2. **工具组默认**：12 规定 `memory_manage` 默认封印、`memory_causal` 默认关；13 基线只说 `CTL-01..05` 开（本地工具/命令/配置/面板/API），没有交代 `memory_manage` 封印与 `memory_causal` 关；基线 `LIF-05 手动整理开`/`LIF-08 手动命令开`/`IMP-01..` 若被理解为需模型工具，则与 manage 封印冲突。应明确：基线/各预设下 `memory_manage` 封印、`memory_causal` 关（与 DEC-02/03 关一致），手动整理走 `/memory`/面板。
- **建议修法**：二选一并全篇统一：(a) 首次启用不预选/强制选（推荐候选；§3 改“首次启用要求选一个，默认不预选”）；或 (b) 首次默认仅手动，删除“平衡 初始高亮”或改“UI 仅把平衡作为推荐标记，不预选”。YAML 示例显式标“示例非默认”，`enabled`/`preset` 用占位或注释；§11.1 同步。13 §3 CTL 行与 §5 各预设补“`memory_manage` 默认封印、`memory_causal` 默认关；手动整理走 `/memory`/面板”，并与 12 L223/L225 对齐。

#### I7（重要）OKF 现状/边界 3 处不准确 + 1 处计数口径

- **引用**：`okf.md` L73（“`packs/<slug>/`（唯一检索范围，含旧案例/蓝图）”）、L15（“无导出/备份/迁移”）、L188（“`cobweb/overview.md`/`architecture.md` 仍写 0.3.1 + 13 案例”）、L11（“`/cobweb lib` 另有 18 个操作”）；代码 `src/cobweb/search.js` L5（“case = 旧 packs/*/cases/*.md + 新式 cases/<id>/case.md”）、L658–661（只有 `cases/` 也要进 case 桶）；`cobweb/overview.md` L17（旧 12 + 65 新式 = 77 案例）；`cobweb/interfaces/case-and-theory.md` L4/L21、`interfaces/index.md` L3/L7、`interfaces/library-layout.md` L4（“13 案例”），`library-layout.md` L33（“新式试点 1 个”，实际 65）；`okf.md` L78–79（无整库导出/备份/恢复；`migrateProduce` 旧 `okf/`→`local/local-okf`）。
- **问题**：
  1. **“packs 唯一检索范围”不成立**：新式案例在 `<lib>/cases/c-*/case.md`，`cobweb_find(scope=case)`/搜索也扫 `cases/`；因此 `packs/` 不是唯一检索范围。`library-layout.md` L33 还写“新式试点 1 个”，与 65 个新式不符（该接口文档本身滞后）。
  2. **“无导出/备份/迁移”过宽**：OKF 有 `--export` 资产复制、`lib trash/undo`（包级回收）、`case freeze/add`（复制快照）、`migrateProduce`（旧 `okf/` 搬迁）、`lib add/get/adopt/drop`；正确说法是“无整库导出/备份/恢复、无 schema 迁移；仅旧 `okf/` 一次性搬迁与包级回收”。
  3. **13 案例归属错**：`cobweb/overview.md`/`architecture.md` 现写 77 / 0.3.1（不是 13）；仍写“13 案例”的是 `cobweb/interfaces/case-and-theory.md`（描述与“13 个案例与信任”标题）、`cobweb/interfaces/index.md`（索引描述）、`cobweb/interfaces/library-layout.md`（描述）；另有 `library-layout.md`“新式试点 1 个”。okf.md L188 的“文档数字滞后”结论对，但文件指错、漏了真正滞后的接口文档。
  4. **`/cobweb lib` 18 个操作**：代码可核为 17 个具名 op（list/add/enable/disable/collect/notes/json/recall/catalog/get/adopt/drop/trash/undo/restore/show/open）+ `recall default on|off` 变体；说“18”取决于是否把 `recall default` 单算，建议写清“17 个具名 op + recall default 变体；`undo`/`restore` 分开算”。
- **建议修法**：okf.md L73 改“`packs/<slug>/`（理论/旧案例/蓝图；旧案例与蓝图不单列；新式案例在 `cases/`，两者都进 case 桶）”；L15 改“无整库导出/备份/恢复、无 schema 迁移（仅旧 `okf/` 一次性搬迁、包级 trash/undo、ingest `--export`）”；L188 改“`cobweb/interfaces/case-and-theory.md`（13 案例标题/描述）、`interfaces/index.md`、`interfaces/library-layout.md`（13 案例/新式试点 1 个）滞后；`overview.md`/`architecture.md` 已改 77/0.3.1”；L11 改清 17+variants。

#### I8（重要）deja：非 pin 能力逐项标注不足；`/memory handoff` 与 12 不一致；上游若干能力未落点

- **引用**：12 §2.3 L38、§7 L320/§7 备注“当前上游文档补充（非 pin）”；但 §4/§5.3 逐项混列：L67（`deja 自动召回（读，不是写）`，在 CAP-02 捕获行）、L89（`deja MCP 9 modes`）、L90（`deja FTS`）、L120（`deja team verify/retract`）、L122（`deja secrets/scrub + vault`）、L144（`deja repo/team`）、L146（`deja rules`）、L193（`deja MCP/HTTP`）、L241（`deja session-start hook`）、L242（`deja per-prompt`）、L243（`deja pre-compaction`）、L245（`deja pre-tool`）、L246（`deja post-failure`）；`deja-upstream.md` L14（9 modes）、L18–26（hooks）、L30（CLI 30+ 动词）、L31（SQLite/FTS5、embed、vault、sync、team、rules、secrets）、L41（`handoff` → `memory_write(kind=handoff)` 或 `/memory handoff`）；12 L232 `/memory` 动词无 `handoff`；12 L221 `memory_write` 吸收列无 deja，覆盖方法无 PRJ-03；12 §4 无 `deja embed`（RET-03）、无 `context_search`（CTL-05）、无 `deja rules candidates`（PRJ-04/LIF-09）、CTL-04 无 deja TUI。
- **问题**：
  1. **非 pin 被误当 pin 的风险**：pin 仅 README/package/launcher；9 modes、FTS/SQLite、per-prompt/pre-tool/post-failure/pre-compaction hooks、rules、team、vault、sync export/import、doctor/stats/log、HTTP/context_search、embed 均来自当前上游文档（非 pin）。§2.3/§7 有总注，但 §4/§5.3 把这些与 pin 来源（memos/memento/fish 等）并列，没有逐项 † 标记；实现/复核者容易把“deja 9 modes”“deja FTS”“deja 团队”当 pin 事实（例如 `deja team` 在 pin 不存在）。CAP-02 把“deja 自动召回（读，不是写）”放在“对话自动捕获”行也不合适（它是 INJ-01 注入/读，不是 CAP 写；12 已自注“读，不是写”，但仍在捕获行）。
  2. **`/memory handoff` 不一致**：deja-upstream L41 写 `handoff` → `memory_write(kind=handoff)` 或 `/memory handoff`；12 L232 的 `/memory` 动词表无 `handoff`；`memory_write` 覆盖方法只写 PRJ-01/04（无 PRJ-03），吸收源也无 deja；PRJ-03 却有 `deja handoff`。三处对不上。`deja remember`（上游写）在 §4 CAP-01 无名字（§7 写 `memory_write` 泛称）。
  3. **上游补充能力漏落**：`deja embed`（RET-03 语义 sidecar）、`deja mcp --context-search`/`context_search`（CTL-05）、TUI（CTL-04）、`deja rules candidates`（PRJ-04/LIF-09 规则候选/用户纠正≥3 会话）、`hook-plan`/`hook-antigravity`（§5.3 未列）、`deja install --auto` 的 `--context-search` 等未在 12 落点或明确不做；12 已吸收团队/vault/rules/sync 等上游能力，只漏这些会显得口径不一致。
- **建议修法**：在 §4/§5.3 的 deja 项加 †（或统一脚注“† = 当前上游文档，非 pin”），至少覆盖 9 modes/FTS/hooks/rules/team/vault/HTTP；§7 deja 行把“当前 1 工具 9 modes/TUI/30+ 动词”与 pin 项分列；CAP-02 的 deja 自动召回移到 INJ-01（或删）；`/memory` 加 `handoff`（或 deja-upstream 改 `memory_write(kind=handoff)` 单一路径），`memory_write` 覆盖加 PRJ-03、吸收源加 deja（remember/handoff），`memory_forget` 加 deja forget/restore/delete（可选）；RET-03 加 `deja embed`†、CTL-05 加 `context_search`†、CTL-04 加 deja TUI†、PRJ-04 加 rules candidates†、§5.3 注明 hook-plan/antigravity 是否纳入，并在 §2.2/§6.3 写“其余上游能力不做/D”。

#### I9（重要）12 §7/CTL-05 “memos Viewer 23 routes + SSE”是超证据数字

- **引用**：12 L318（memos 行“Viewer 23 routes + SSE”）、L193（CTL-05“memos Viewer 23 routes + import”）、L335（§8.1“Viewer/API 记录”）；`primary-a.md` L27（“`server/`（http 与 23 个 route 模块）”不在快照）、L69（“Viewer 实际路由模块（树清单，实现未收录）……实际 API 面远大于 ARCHITECTURE 列表；真实路径/方法以未收录源码为准”）、L218（真实路由/鉴权/`/api/v1/import` 未知）。
- **问题**：可核的是 `.tree.json` 中有 **23 个 route 模块文件**，实现未收录，真实路由数未知且“远大于 ARCHITECTURE 列表”；23 个模块里已包含 `import-export`，所以“23 routes + import”还重复计数/暗示 import 在 23 之外。把“23 routes”写进 §7 与 CTL-05 会把“模块数”冒充“已核路由数”，与 §2.3“数字以源码/README 实读为准”冲突。
- **建议修法**：L318 改“Viewer 23 个 route 模块（树清单；实现未收录，真实路由/鉴权未知）”；L193 改“memos Viewer 23 个 route 模块（实现未收录；含 import-export 模块）+ SSE”，不要写“23 routes + import”；§8.1 的“Viewer/API 记录”加“仅树清单，未运行”。

#### I10（重要）12 §7 相邻 7 行过粗：API/面板/CLI 未逐源落点；`ai-memory`、memoir API、projects API、Dot workbench/mobile、project-manager 路由未进 CTL-04/05

- **引用**：12 L325（相邻 7 行：“记忆工具/命令/凭据 | 项目 API/CLI/面板 | `memory_*`（项目/因果/个人）；`/memory`；项目命令；`cobweb_*`”）；L193（CTL-05 例举仅 `projects-mode /projects-mode/api` 与 `causal HTTP/多租户`，无 memoir/Dot/project-manager/projects API）；L192（CTL-04 例举无 memoir/Dot/project-manager/projects 面板）；L190（CTL-02 无 `ai-memory`）；附录 `adjacent.md` L64–65（Dot workbench actions `POST /api/project_companion/workbench/actions`、手机个人记忆 API）、L200（project-manager `/_dsh/dsh-project-manager` 记忆只读视图/merge preview/kb）、L650–656（memoir `/api/dsh-memoir/settings|search|hot-memory|diagnostics|project|global|entries` + 面板/设置页）、L811（projects-mode 面板）、L943–947（projects `GET/POST/DELETE /projects-api/projects/:id/memory*` + 面板）、L949（项目路由/写头）。
- **问题**：§7“相邻 7”只有一行，目标落点只到“项目 API/CLI/面板”和 `memory_*` 泛称；实际相邻 7 的 HTTP/面板/CLI 至少 4 个源未在 CTL-04/05 出现（memoir、Dot、project-manager、projects），`ai-memory` CLI 也未在 CTL-02。§8.1 却称“命令/接口对账：按记忆面”。这使“每一类源接口都有目标落点”只能靠读者自行推断，无法对账；与 12 §7 的承诺不符。
- **建议修法**：在 §7 增“相邻 7 接口落点”小表，或把来源补进 CTL-04/05：Dot → CTL-04 记忆页/手机个人记忆面、CTL-05 `workbench/actions` + `/api/memory/*`、CTL-10 auth；project-manager → CTL-04 面板/会话原文、CTL-05 `/_dsh/...` 记忆读路由、CTL-02 `ai-memory` CLI；memoir → CTL-04 面板/设置/Hot Memory Inspector、CTL-05 `/api/dsh-memoir/*`；projects → CTL-04 共享记忆面板、CTL-05 `/projects-api/projects/:id/memory*`、CTL-10 CSRF 写头；project-memory → `projectMemory` 服务（无 HTTP）；causal → CTL-05 `/metrics`/`/debug/recall`/`/mcp` + 多租户（可选）、CTL-10 Bearer；projects-mode → 已有 `/projects-mode/api` + loopback/Host/Origin。若目标只保留 `/memory` 统一面板/API，则在这些行写“源面板/API 不照搬，管理动作迁 `/memory`/统一 API；保留的源 API 列 X”，并把“未落点”的源 API 标 D。

### 建议

#### S1（建议）12 §5.1：工具数与“OKF 唯一写入口”口径自相矛盾

- **引用**：12 L215（“目标 6 核心 + 2 可选组；现有 cobweb_* 保留”）；表内实际是 `memory_search/read/write/forget/status` 5 个核心 + `memory_manage`/`memory_causal` 2 个可选 + `cobweb_*` 保留（L218–226）；L226（“**OKF 的唯一写入口仍是 `cobweb_write`（/cobweb ingest、case freeze/add、overlay 各走原入口）**”）。
- **问题**：“6 核心”对不上表（5 个 `memory_*` 核心 + 2 可选 + 1 保留）；“唯一写入口是 cobweb_write”与括号列出的 ingest/case freeze/add/overlay 四个其他写入口直接矛盾（准确说法应是“项目 `cobweb/` 的唯一写入口”）。
- **建议修法**：标题改“目标 5 核心 + 2 可选组 + 保留 `cobweb_*`（共 6 个模型工具族）”；L226 改“项目 `cobweb/` 的唯一写入口仍是 `cobweb_write`；库概念（ingest/verify）、案例（freeze/add/verify）、overlay、lib 管理各走原入口”；补“`memory_forget` 不删 `cobweb/` 项目概念/Decision（删除走 `cobweb_write(remove)`）”。

#### S2（建议）13 预设里无证据/未实测的数字与默认（逐项）

> 13 已声明“数字（token/条数/天数）是候选，不是实测”；下表区分“已标候选”与“未标/冲突”。

| 项 | 位置 | 证据状态 | 问题/建议 |
|---|---|---|---|
| 首次启用默认=仅手动 | 13 L45–48 | 产品默认，无实测/无源依据 | 与“平衡 暂定初始高亮”/L100/§11.1 冲突（见 I6）；二选一 |
| 平衡=初始高亮 | 13 L73/L100 | 10 的候选，未实测 | 同上；若选强制选，删/降级为“推荐标记” |
| 5 个预设/命名 | 13 L16/L73 | 产品候选；10 仍写 4 个候选 | 无证据；§11.2 待定；建议写“候选组合，非实测”并同步 10 |
| 轻时效 30 天/半衰期 | 13 L80/L117/L167 | 有上游观察（prime 30d/0.5 地板；fish 30d；memoir recency 30d），非本项目实测；13 标候选 | 可保留为候选；写清“来自观察默认，不是推荐值”；“地板”未给数值 |
| `maxTokensPerTurn: 800` | 13 L172 | 无源/无实测；fish 是“6 条/800 **字**”，非 token（12 L106） | 单位/来源不对应；要么改候选数字并注“无源”，要么引用 fish 800 字（明确 char vs token） |
| `enabled: true` / `preset: balanced` | 13 L161–162 | 示例未标“仅示例” | 易被当默认；改为占位/注释“示例；默认待 §11.1” |
| `mode: write-only` | 13 L176 | 12 INJ-10 模式名是 off/只写/自动/chat/work | 统一命名（write-only↔只写）或改用 12 术语 |
| `scopes.team:false`、`session/project/user:true` | 13 L173 | 产品默认；与“团队/外部默认关”一致 | 无证据但风险方向正确；标“候选/安全默认” |
| `profile light/standard/full` | 13 L146 | 产品候选 | 无实测；与 10 的“轻量/标准/全开”一致；标候选 |
| `halfLifeDays` / 注入预算未给值 | 13 L167/L172 | 候选 | 13 已注；保留“未实测”标记 |
| “89 个开关”/89 项 | 13 L146/L225 | 已核 12 共 89（M44/O40/X4/I1） | 数字准确；建议注明“89=方法 ID，不是 89 个独立布尔开关” |
| “首期”无日期/无数量 | 13 L225–231 | 无 | 可接受；不要写成已排期 |

#### S3（建议）08 MEM 来源列与 12 的相邻/OKF 映射未同步

- **引用**：`08-feature-units-v1.md` L63（MEM-4 来源列未列 Dot、project-memory、project-manager、OKF；但 12 INJ-01/02/05/07/08 用了这些）、L65（MEM-6 来源列“deja-vu、dsh-memoir、dsh-project-memory、dsh-project-manager、DSH Dot”，未列 OKF、dsh-projects、dsh-projects-mode；12 PRJ-01/03/04/06/07 用了）、L66（MEM-7 仅 causal，未列 OKF；12 DEC-01/04/05/06/07 用了）、L69（MEM-10 来源列未列 project-manager/projects；12 IMP 也没有，属同源漏项）；L297（称 MEM-8..11 为横切，未说明 MEM-1..7 来源列的“仅记忆插件”口径）。
- **问题**：08 的 MEM-1..7 来源列与 12 的映射不一致；要么视为“仅记忆插件”的旧口径并加注，要么按 12 补 OKF/相邻来源。
- **建议修法**：08 L297 加“MEM-1..7 来源列为原 8 个记忆插件；相邻 7 + OKF 的落点见 12 §4/§7/§8.1”；或补：MEM-4 += Dot/project-memory/project-manager/OKF；MEM-6 += OKF/projects/projects-mode；MEM-7 += OKF；MEM-10 += project-manager/projects（若 12 补则同步）。

#### S4（建议）非记忆 D 标记与几处小归类

- **引用**：`adjacent.md` L786（`dsh-memoir-repair` 是会话语义修复，非记忆；仅在 §3/§11 列）、L1130（projects-mode token 估算只是 UI 提示，不能当 MEM-4 预算）；12 §2.2 L30–33、§6.3 L305–310 未点 `dsh-memoir-repair`、projects-mode token 估算；12 L67 CAP-02 放“deja 自动召回（读，不是写）”；12 L248 `approval` 行含“Dot auth、项目写门”（Dot 写记忆不走审批；项目写门是 HTTP/工具守卫，不是 approval）；12 L241 `session/start` 含“meow 首轮”（实为 pre-step）。
- **问题**：这些非记忆/非审批项既未标 D，也未说明归属；写进方法行会误读为记忆/审批功能。
- **建议修法**：12 §2.2/§6.3 增一行 D：`dsh-memoir-repair`（SES/会话恢复，不纳入）、projects-mode token 估算（UI/CORE-1，不纳入、不当预算依据）、causal MCP 桥互斥/部署运维（CORE-2/8/ACC，可选）；CAP-02 移除 deja 自动召回（移 INJ-01）；`approval` 行把“Dot auth、项目写门”改为“Dot `authorizeMutation`/绑定复核、projects-mode/projects 写头”或移到 `tool/pre-execute`/`webServer`；`session/start` 的 meow 首轮移到 `agent/pre-step`（meow 首轮是 pre-step）。

#### S5（建议）12 §6.2 “OKF 补齐”与 KNW-02 仍少列几项（与 I5 同源，但属文档清单）

- **引用**：12 L303（OKF 补齐列表：16 子命令、库管理/回收站、案例冻结/确认、overlay/activity/influence、面板 5 页、`cobweb_write` 的 Decision/影响/if_match、ingest 续跑/notes）；L205（KNW-02 字段未列 `decided_at`、`status`、`superseded_by` 可改、原地修订/删除/改类型）；L206（KNW-03 未列 `case freeze/add`，虽 IMP-07 L183 有）。
- **问题**：“OKF 补齐”是 §6.2 的示例清单，缺了 I5 的 verify/预算/Decision 编辑删除改类型/导入闸门；KNW-02 的 Decision 字段清单缺少 `decided_at`/`status`/`superseded_by`，阅读 KNW 时看不到 Decision 的完整当前状态。
- **建议修法**：L303 追加“`/cobweb verify` 库人确认、Decision 原地修订/删除/改类型、项目概念 remove 无回收站、ingest 预算/usage、lib 导入闸门/disabled”；KNW-02 补 `decided_at`/`status`/`superseded_by`/原地修订/删除/改类型；KNW-03 补 `case freeze/add`（或写“见 IMP-07”）。

---

## 2. 13 预设与 OKF/相邻的专项核对（补充 §1）

### 2.1 默认把项目决策写哪里

- 13 L89 注：项目决策/证据写 `cobweb/`；通用事实/偏好/经验/交接写记忆主存储；不得双写；自动捕获/后台整理只产候选/通用记忆，不直接改 `cobweb/`；进项目档案仍由 agent/人经 `cobweb_write`（带来源/影响）。**这条口径与 12 L226、§5.5 不变量 1/4/8 一致，方向正确。**
- 但 13 L82 表只在“OKF 按需”列写“项目决策进 `cobweb/`”，其余预设看似不写；且 12 把 `OKF 项目概念` 放在 PRJ-05（基线关）。需按 I4 修表/归属，否则默认路径不清楚。

### 2.2 全量高召回会不会覆盖 `cobweb/`

- 没有“覆盖/写回”风险：13 L141 明确 `cobweb/` 不被覆盖；L89 明确仅 `cobweb_write` 进项目决策；12 §5.5 不变量 1/11 不双真源、记忆内容不可信不覆盖指令。**结论：写覆盖风险已被约束住。**
- 但“全量”的范围未写明：13 L75/L79/L137/L139 的“全量/近全量”是只读通用记忆主存储，还是也包含 `cobweb/`？若把 `cobweb/` 全量注入，token/噪声与“不把项目知识复制进通用记忆”的边界要写清；若不包含，应说明项目知识靠地图/工具/refs。建议在 13 §4.2 或 L89 加一句“全量注入只读通用记忆主存储；`cobweb/` 仍走地图/工具/refs，不整库注入；注入内容不视为指令、不改写 `cobweb/`”。

### 2.3 团队共享/同步与 OKF 库边界

- 13 基线 PRJ-02/IMP-06/WRT-05 关，与 12 高风险默认关一致；OKF 本地库/案例是 KNW-03（开），不是团队共享。**结论：方向一致，但 12 把“OKF 只读库/案例”挂在 PRJ-02（见 I4），会让“关共享”看起来像关 OKF 库；需从 PRJ-02 移除或加 carve-out。** `cobweb/` 与库没有跨机同步，13 不应把 `cobweb/` 纳入 PRJ-02/IMP-06。

### 2.4 13 基线/预设与 12 方法类型

- 12 §4 已核：89 项 = M44/O40/X4/I1；13 L146“89 项全部可逐项覆盖（不变量除外）”与 L225“89 个开关”口径可接受，但“89 个开关”易被读成 89 个布尔；建议注明“89 个方法 ID，含选项/接口/I”。
- 13 对 `WRT-06` 恒开、`WRT-05/IMP-06/DEC-02/03/LIF-09/自更新`默认关，与 12 不一致处：12 L223 `memory_manage` 封印、L225 `memory_causal` 关未在 13 体现（I6）。

---

## 3. 逐源核对矩阵

> “已核”= 本复核对照了 12 相关行 + 附录/源码行；结论只针对**记忆面/落点**，不判断源实现效果。行号：12 为当前 `af166a6a…`。

| 源 | 核对范围（本任务清单 + 接口） | 12 落点（已核） | 结论 |
|---|---|---|---|
| **DSH Dot** | 项目记忆、个人活体记忆、首轮信封、夜间 dreaming、陈旧归档、context_handoff；面板/移动 API | CAP-01/02/04/05/06（L66–71、L67/69、L71）；STO-02（L78）；INJ-01/02/05/07（L101–107）；PRJ-01/03/05/07（L143–149）；LIF-04/05（L132/133）；WRT-01/05/06/07（L116/120/121/122）；OBS-05（L171）；§5.3 `Dot living memory`（L242） | **方法面基本有落点；接口面弱**：首轮信封只在 §5.3 出现（§4 INJ 示例未列，可接受）；`session ledger/目标板` 被误入 PRJ-03/05（I4）；workbench actions/手机个人记忆 API 未进 CTL-05（I10）；写记忆无 approval 但 §5.3 approval 行含“Dot auth”（S4）。**旧活体记忆 4KB/15/15/12/14d 等数值只覆盖“personal profile/2 分钟撤回”，未落容量/TTL 选项**（LIF-02 例举 meow TTL、无 Dot clues 14d；INJ-06 无 Dot 4KB/1800 字；属示例非全集，可补）。 |
| **dsh-project-manager** | 唯一写通道 `ai-memory`、直写拦截、STATE/[必读]、turn-stopping；CLI/merge/import/register/validate；知识卡 `kb_manage` | WRT-01/06（L116/121）；PRJ-01/04/05（L143/146/147）；PRJ-03 `recall`（L145）；LIF-04 `landfill`（L132）；CTL-02 `/landfill`（L190）；§5.3 无 pre-step/context/turn-stopping（L241–252） | **缺**：`[必读]`（0 次）、`turn-stopping`（0 次）、`ai-memory` CLI（0 次）、`landfill import/merge/register/validate`（0 次）、`kb_manage` 知识卡（0 次）；STATE 有落点但与 PRJ-05/13 关冲突；pre-step/`systemPrompt.context` 129/130 未列（I1、I2、I4）。`landfill` 只以泛称出现，`retire/merge/recover` 语义不足。 |
| **dsh-project-memory** | 懒索引 `fs/observed`、32KB 分片、path:line、task→project→global、审计/影子、写守卫、`projectMemory` 服务 | CAP-03（L68）；STO-01/02（L77/78）；RET-07（L95）；LIF-01/04（L129/132）；PRJ-01/05/06（L143/147/148）；DEC-01/05（L155/159）；OBS-04（L170）；IMP-02/05（L178/181）；§6.2（L301） | **前五项有落点；守卫与服务缺**：WRT-01..08 无 project-memory（0 次），根安全/secret/去重合并/taskVisibility/deleted/readOnly 未落（I3）；`fs/observed` 与 `projectMemory` 服务未进 §5.3（I1）；PRJ-05 的 task bridge 按附录应归 PRJ-2（I4）。 |
| **causal-memory** | 17 工具、类型化边、预测台账、反事实/干预、失效/替代、sleep、HTTP 多租户 | `memory_causal` 17（L225）；DEC-01..07（L155–161）；RET-01/07（L89/95）；WRT-04/08（L119/123）；LIF-05/06（L133/134）；OBS-02/04（L168/170）；CTL-05（L193）；CTL-06?（install） | **基本有落点**：边/预测/反事实/失效/睡眠/HTTP 多租户均有名字；细节弱：HTTP 鉴权/Bearer 未进 CTL-10；`sleep` 作为 CLI/手动触发未进 CTL-02（只在 LIF-05 `causal sleep`）；与官方 MCP 桥二选一的部署冲突未标 D/CTL（建议在 §2.2/CORE 记）；`record_fact` 的 user/session/agent scope 未进 STO-02 示例（可选）。 |
| **dsh-memoir** | JSON 事实源 + MD 投影 + Hot Memory、会话冻结快照、写前候选/显式 resolution、自动蒸馏、repair；面板/API | CAP-01/04（L66/69）；STO-01/03/04（L77/79/80）；INJ-03（L103）；PRJ-01（L143）；WRT-04（L119）；DEC-05?（L159 `memoir?`）；CTL-07（L195）；§5.3（L241/242 错映） | **主要项有名字；但接缝错映（B1）**：memoir 的 systemPrompt 150 被写成 session/start + pre-step；`agent/turn-stopping` 自动蒸馏缺（I1）；`dsh-memoir-repair` 未落/未标 D（S4）；`/api/dsh-memoir/*` 面板/API 未进 CTL-04/05（I10）；`memoir_update`/GUI PATCH 绕过候选治理的边界未在 WRT-02/04 记（建议）。 |
| **dsh-projects-mode** | 指令段 + 记忆每步原位替换、自动简报、归属（最长前缀/optOut）、API guard | PRJ-04（L146）；INJ-02（L102）；§5.3 pre-step replace（L242）；PRJ-03（L145）；PRJ-06（L148）；WRT-06/08（L121/123）；CTL-05（L193）；CTL-10（L198） | **基本有落点**（指令/原位替换/简报/归属/API guard/loopback+Host+Origin 均在）；token 估算仅 UI、无硬上限未标 D（S4）；`/projects-mode/api` 已列；归属 `optOut` 在 PRJ-06；`autoBrief` 缓存/30min 未落（可选）。 |
| **dsh-projects** | 主题文件 + 生成 `MEMORY.md` 索引、worker 注入索引、归档 60%、CSRF、worker append 无审批 | PRJ-01/03/05/06（L143/145/147/148）；INJ-05（L105）；LIF-04（L132）；WRT-06（L121）；IMP-03（L179）；CTL-06?（无）；CTL-10（L198） | **部分**：主题文件/索引/worker/归档/CSRF 有落点；但 STO-04 未列 projects `MEMORY.md`（只在 INJ-05 提“projects 索引”）；LIF-04 未写 60% 目标/`autoCompact`/`memoryBudget`/整文件不拆/失配回滚；WRT-01/02 未记“worker 直接 append、无逐条审批”的信任边界（只 WRT-06 有 CSRF）；`/projects-api` 未进 CTL-05（I10）；`search 不搜归档` 的边界未落 RET/RET-07（建议）。 |
| **OKF 0.3.1** | 4+2 工具；`/cobweb` 16 子命令 + lib/project/case/link/note/pin；3 段注入 + 子 agent；overlay/activity/influence；面板 5 页；`/okf/*`；77 案例；边界 | CTL-01/02/04/05/10（L189–198）；KNW-01..06（L204–209）；§5.1（L218–226）；§5.2（L232–233）；§6.2（L303）；§7（L326）；§8.1（L344） | **计数/现状大部分准确**（见 §4）；**漏落/误述**：ingest 预算/usage、`/cobweb verify`、Decision 原地修订/删除/改类型、项目概念 remove 无回收站、lib 导入闸门/`allowAssistant`/overlay human-only（I5）；okf.md `packs` 唯一检索/无迁移/13 案例归属（I7）；§5.1 “唯一写入口”措辞（S1）。 |
| **deja 上游补充** | 9 modes、hooks（session/prompt/pre-tool/post-failure/pre-compaction）、CLI/TUI、SQLite+FTS5、embed、vault/lock、sync/team、rules、secrets、doctor/stats/log/statusline、install、context_search | §2.3（L38）；§4：CAP-01/02/03（L66/67/68）；STO-02/05/06（L78/81/82）；RET-01/02（L89/90）；INJ-01/04/07/09（L101/104/107/109）；WRT-05/07（L120/122）；PRJ-02/03/04（L144/145/146）；LIF-04/06（L132/134）；OBS-02/03/04/05（L168–171）；IMP-04/06（L180/182）；CTL-02/03/05/06（L190–194）；§5.3（L241–246） | **大部分有名字，但非 pin 标注不足**（9 modes/FTS/hooks/team/vault/sync/rules/HTTP 与 pin 混列，无 †；I8）；`/memory handoff` 与 12 L232 不一致；`embed`/`context_search`/TUI/rules candidates/hook-plan 未落点；`deja remember` 未在 CAP-01；`deja` 5 类 hooks 与上游 6+ 命令（hook-plan/antigravity）口径未说明；**未发现把 pin 里不存在的功能写成 pin 已证**（§2.3/§7 有总注），但逐项可误读。 |

---

## 4. OKF 0.3.1 现状逐项核对（对照代码/库/文档）

> 目的：验证 12/okf.md 的“现状”事实；未运行插件，但读了源码/README/库计数；`/cobweb` 子命令与工具名从 `index.js`/`src/cobweb/tools.js` 直接清点。`*` = 本轮已核。

| 项 | 12/okf.md 说法 | 本轮核对 | 结论 |
|---|---|---|---|
| 模型工具 4+2 | `cobweb_find/show/write/check` + `scribe_ask/scribe_show` | `src/cobweb/tools.js` L214/281/336/444/479/514，共 6 个；`index.js` L1985–2008 注册 6 个 | ✅ 准确 |
| `/cobweb` 16 子命令 | lint/ask/eval/map/status/lib/viz/ingest/verify/why/project/case/link/note/pin/unpin | `index.js` commands 对象清点 16 个；无 `run` | ✅ 准确 |
| `/cobweb lib` 操作 | 18 个操作 + recall default | 代码 17 个具名 op（list/add/enable/disable/collect/notes/json/recall/catalog/get/adopt/drop/trash/undo/restore/show/open）+ `recall default`；okf.md 列 17 名 | ⚠️ 口径（“18”=17+default；建议写清；I7/S） |
| `/cobweb project` / `case` | 4 / 5 | init/status/list/use；list/check/freeze/add/verify | ✅ 准确 |
| 3 段 systemPrompt | `cobweb:map` 880、`scribe:library-map` 899、`scribe:library` 900 | `index.js` L1938–1985 | ✅ 准确；**12 §5.3 未收此接缝**（B1） |
| 子 agent 定向提示 | `agent/created` 作用域段 | `index.js` L895–950；`delegationDepth` 判断 | ✅ 准确 |
| 面板 5 页 | 项目/案例/理论/检索/关系；中英；overlay 编辑；失败保留旧数据+重试 | `client.js` page keys（L75–79）；locale；`/okf/net` | ✅ 准确（未逐页走查） |
| `/okf/net` | 8 读 + POST overlay；`x-scribe`；16KB；`by: human` | `src/net/api.js`；READ_PATHS；`MAX_BODY_BYTES=16*1024`；overlay human-only | ✅ 准确 |
| `/okf/lib` | 9 动作；ask 可选语义层；`ask/concept/eval` 要 `x-scribe` | 代码 9 动作；`ACTION_GUARDED`；`src/semantic.js` | ✅ 准确 |
| 库 77 案例 | 12 旧 + 65 新 = 77 | `packs/agent-workflow/cases/*.md` 4 + `packs/ui-design/cases/*.md` 8 = 12；`cases/c-*` 65；`cases/annotations.json` 12；合计 77 | ✅ 准确 |
| `cases/` 搜索范围 | okf L73 说 packs 是唯一检索范围 | `search.js` L5/L658–661：新式案例也进 case 桶；`overview.md` 也写 65 新式 | ❌ okf L73 不准确（I7） |
| 文档数字 | okf L188 说 `overview.md`/`architecture.md` 13 案例 | `overview.md` L17 已写 77；13 案例在 `interfaces/case-and-theory.md` L4/L21、`interfaces/index.md`、`interfaces/library-layout.md` L4；`library-layout.md` L33 还写“新式试点 1 个” | ❌ 文件归属错（I7） |
| Decision 可原地修订/删除/改类型 | okf L23/L147 | `src/cobweb/tools.js` L338 工具描述 + `model-tools.md` L19/L45 + README L257 + tests L569–599；`remove` 描述“Decision 也可删”；无 `E_DECISION_REMOVE`/append-only | ✅ 源码/文档准确；**12 未落**（I5）；**本会话工具 schema 仍是旧 append-only** → 见 §5 待核 |
| `cobweb_write` 不接受 `verified`；自证禁止；stable 需 human | okf L110/L111/L118 | `tools.js` L106；`web.js` L723–731 `E_TRUST_SELF_VERIFIED`/`E_TRUST_STATUS`；`tierOf` `bundle.js` L182–192 | ✅ 准确 |
| `/cobweb verify` | okf L14/L39；案例侧 `case verify` | `index.js` verify 命令；`case-verify.js`；12 只提 `case verify`，未提库 verify | ✅ 现状；❌ 12 未落（I5） |
| ingest 预算/usage | okf L112/L162；`maxTokensPerRun/Day` | `index.js` DEFAULTS 50000/100000；`src/budget.js`/`usage.js`；`0=不限` | ✅ 现状；❌ 12 WRT-03/OBS-02 未落（I5） |
| `migrateProduce`/迁移 | okf L15“无迁移” vs L78/L79 | `index.js` L236–252 `migrateProduce`；`/cobweb ingest` 触发；无 schema 迁移 | ❌ L15 过宽（I7） |
| 导入闸门 | `lintDir(profile: import|local|deliver)`；失败→disabled | `library-layout.md` L47；`src/libraries.js`/`lint.js` | ✅ 现状；❌ 12 WRT-05/IMP-07 未落（I5） |
| 23 routes（memos） | 12 L318/L193“Viewer 23 routes” | `primary-a` L27/L69：23 个 route **模块**（树清单，实现未收录；真实路由未知、远大于 ARCHITECTURE） | ❌ 超证据数字（I9） |
| 36 题 eval | okf L41；12 L207 “why/eval” | `evals/retrieval-cases.json` 36 条 | ✅ 准确 |
| `/cobweb eval` 24 段 | okf L38；12 L207 | `src/ingest.js` `DEFAULT_MAX_SECTIONS=24` | ✅ 准确 |
| 77 案例/annotations | okf L75 | 12 旧 + 65 新；annotations 12（旧案例 sidecar；`inferred:true`） | ✅ 准确 |
| `cobweb_check`/scope/readiness | okf L24；12 L134/L169 | 工具描述；`cobweb-format.md` L95 | ✅ 准确 |
| 项目知识网 7 类/Decision 字段/5 role | okf L71/L147；12 KNW-01/02 | `cobweb-format.md` L24/L41–61；`tools.js` | ✅ 准确（KNW-02 漏 `decided_at`/`status`/`superseded_by`，S5） |
| 项目地图 200 token/5 条/3 置顶/deprecated 不进 | okf L56/L89；12 INJ-06 | `src/cobweb/recall.js` `MAX_SLICE=5`/`MAX_PINS=3`/body 2000/scoring；`inject` defaults 200；`cobwebTokens` clamp 60–2000 | ✅ 准确 |
| 面板注入审计/项目地图不记 | okf L77/L103；12 INJ-09/OBS-01 | `index.js` L1904–1915 只记库 recall；项目地图不记 | ✅ 准确 |

---

## 5. 复核限制 / 待核（不改变上述结论，供 12 §8.3 记录）

1. **静态阅读**：未运行插件/模型/MCP；未写项目；`cobweb_check`/面板/工具仅在源码/文档层面核对；未跑 `migrate`/ingest/verify；OKF 现状以 0.3.1 源码 + 当前库 + README 为准。
2. **本会话工具 schema 与当前源码不一致（重要待核）**：本复核会话收到的 `cobweb_write` 工具描述仍是旧版“Decision append-only：不能 remove/改 type”，而工作区/已安装软链的 `src/cobweb/tools.js` L338、`model-tools.md`、README、tests 都是“Decision 可原地修订/删除/改类型”。已核源码/测试为当前版；但若以“运行中会话的工具契约”为证据，需新开会话/重载插件后再核。**12/okf.md 的“可原地修订/删除/改类型”与当前源码一致，不与旧 schema 一致。**
3. **12 复核期间仍在变**：开始时 12 hash `e537ef45…`；中途 `af166a6a…`；落盘时 `788006422c23…`（13 始终 `1b381d28…`）。落盘前已复核 5.1/5.3/7/8 的关键行号未变（若之后继续改，行号可能偏移）。§8.3 写入时请连同 hash/时间记录。
4. **OKF 接口文档自身滞后**：`cobweb/interfaces/library-layout.md` L33“新式试点 1 个”、L15–16“packs 唯一检索/新式案例只读”、`case-and-theory.md`“13 案例”均滞后于代码/库；12/okf.md 的“以库/代码为准”正确，但引用时不要直接引这些旧句。
5. **未核项**：`/cobweb verify` 的库概念人确认未逐行读（okf.md 声称）；面板 5 页逐页未走查；`dsh-projects`/`project-manager` 源内“压缩后备份/`[必读]` 解析”等相邻附录已标未知，本复核沿用“未知”；deja 上游本报告只核“是否误当 pin”，未重新抓网页。
6. **证据口径**：附录无逐行 M/O/I/X 标记（12 §3 已改为“微项不逐行标、按能力/接口族抽查”）；本报告按 §8.2 的“能力/接口族”口径判落点，不把“未列示例”自动判漏（除非是核心能力/接缝/接口族）。例如 DOT 4KB/1800 字、meow 7 层等只在示例层缺失，未单列为问题。

---

## 6. 交叉引用（本报告与 12 §8.3 的输入关系）

- 本报告是 12 §8.3“独立复核”的输入之一，不写回 12；建议 §8.3 记录：复核落盘时 12 hash `788006422c23…`、13 `1b381d28…`；结论“**存在 1 阻断、10 重要、5 建议；P0=§5.3 接缝、13 默认、OKF 能力/现状**”；复核后修改 12/13 时保留 `12 §8.1` 的“待复核→已复核”状态更新（由 12 作者写，不由本报告写）。
- 未做验收/签字/通过率；不把本报告当“覆盖完成”的证明；`§8.1` 的“未归位”应由 12 作者在吸收本报告后填写。
