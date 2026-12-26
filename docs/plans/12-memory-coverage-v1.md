# 记忆插件功能与接口覆盖（v1，覆盖稿）

> 状态：**覆盖稿，不改 0.3.1 原有行为、不改 64 篇源案例**。先完成覆盖，再谈方法启闭（见 [13](./13-memory-switches-v1.md)）；2026-12-26 的首期运行时实现见 [14](./14-memory-first-slice.md)（只落地 13 §10 的子集，覆盖表仍是目标/证据，不是已实现清单）。
> 范围：8 个 `dsh-plugin-memory` 源案例 + 7 个记忆相邻提供者（只取记忆相关面）+ 现有 `dsh-cobweb`/OKF；共 16 个来源。
> 依据：各源案例与 `assets/src` 的静态阅读（快照 pin 为准）；deja-vu 的当前上游文档只作补充、单列且不混入 pin。原始逐项抽取见 [`memory-coverage/`](./memory-coverage/)。
> 本文是**功能与接口清单**，不是效果证明、不是验收；`未发现`不等于`不存在`，未知项单列。

## 1. 为什么先做覆盖

前面已经确定“设置是功能的可选化”，但**选项从哪来**不能拍脑袋：如果先做开关，很容易把 8 个插件的功能压成几条“最佳流程”，漏掉真正要保留的做法（例如 memento 的写审批门、fish 的事实键与证据门槛、prime 的时效回放、mnemon 的 Source×Strategy、deja 的零捕获日志索引）。所以顺序改为：

1. **先把记忆插件的功能和接口逐项收进来、记录、对账**（本文件 + 5 个附录）；
2. **确认没有缺项/未归位项**（§8 对账表 + 独立复核）；
3. **再做方法启闭**（[13](./13-memory-switches-v1.md)）：哪些方法可开/关、默认是什么、几个预设怎么组合、自定义怎么改。

本文件不把“覆盖”写成“已实现”：当前只有 CORE-10（OKF）落地，其余是设计/待实现。

## 2. 范围与来源

### 2.1 三层来源

| 层 | 来源 | 取什么 | 不取什么 |
|---|---|---|---|
| **核心 8** | memos、dsh-memento、deja-vu、dsh-fish-memory、dsh-mnemon、dsh-prime-memory、meow-memory、dsh-auto-memory（`family: dsh-plugin-memory`） | 全部记忆功能与接口 | 不属于记忆的附带能力（如 memos Hub 运维、meow 的界面皮肤）见附录标注 |
| **相邻 7** | DSH Dot、dsh-project-manager、dsh-project-memory、causal-memory、dsh-memoir、dsh-projects-mode、dsh-projects | 只取项目/共享/交接/指令/因果记忆与相应接口 | 看板、任务派发、桌面、微信/Google、个人回顾、AI 资讯等非记忆功能（附录逐例列“未纳入”） |
| **OKF** | 现有 `dsh-cobweb` 0.3.1（项目知识网 + 本地知识库 + 4 工具 + `/cobweb` + 面板） | 记忆/知识/证据/决策相关的全部接口；CORE-10 基线 | 不把 OKF 的既有实现当新套件已实现；不改它 |

**为什么把相邻 7 算进来**：`08` 的 MEM-6（项目/共享/交接）与 MEM-7（决策/因果）本来就引用它们；只收 8 个 memory-family 会把“项目记忆、仓库共享、handoff、项目指令、因果图”留成空档。相邻来源只抽记忆面，不把 PRJ 的看板/派发整套拖进来。

### 2.2 不纳入（但记录）

- 上下文压缩（CTX）、会话历史/回退（SES）、便签/笔记/文献（KNOW）、桌面/接入/自动化等**不是记忆本体**；它们的记忆重叠只记在 seam（注入/压缩/写门/文件写/调度）。
- 记忆插件内的非记忆功能（例：memos 的 Hub 运维/Viewer 管理、mnemon 的技能市场、Dot 的回顾/资讯/微信桥、project-manager 的看板、projects 的派发/worker 协调）在附录列为“未纳入”，映射到其他子系统或不做；**不是悄悄丢掉**。
- 具体 D 例：`deja restore` 是**被覆盖代码恢复**（不是记忆恢复/备份；`blame` 是代码来源追踪，可作 RET-07 的 provenance 参考）；`deja delete` 语义未证；`project-manager kb_manage` 是知识卡（归 KNOW/知识注入，不是项目记忆真源）；`memos` Hub 的运维/管理（团队分享本身归 PRJ-02）；`mnemon` 技能市场/安装（归 KNOW/技能子系统）；Dot 回顾/资讯/Google/微信桥；project-manager 看板/任务；projects 派发/worker 协调。
- 64 篇源案例不重写；本文件只做记忆横切覆盖。

### 2.3 证据口径

- 8 个核心源与相邻 7 以**案例 + `assets/src` 快照**为准；deja-vu 快照只有 README/package/launcher，其 MCP 工具/钩子等**未知**；另用当前上游文档做**补充**（[`deja-upstream.md`](./memory-coverage/deja-upstream.md)，明确“非 pin”）。
- 数字/默认值以源码/README 实读为准；与 `envelope` 不一致的在附录逐项列出（例如 memento 漏计 MCP 2 工具、prime 30 个注册点不是 23、fish 17 项默认不是 6、dsh-projects 的 `memory.md` 是旧描述）。
- “观察到的默认”与“我们建议的默认”分开；后者在 13。不编造命中率/效果/outcome。

## 3. 覆盖的记法

每个功能/接口只落一种标记，避免“看起来都覆盖了”：

| 标记 | 含义 | 例 |
|---|---|---|
| **M** | 可开关的方法（能力型 on/off） | 自动捕获、候选核实、压缩后重注入 |
| **O** | 选项/模式（互斥或多选的值） | 主形态、注入触发集合、写入策略、预算 |
| **I** | 不变量/底座（**不可单独关**；安全/一致性） | 一作用域一真源、写门不可绕过、锁/原子写、路径守卫 |
| **X** | 纯接口面（工具/命令/面板/API/hook）；背后由 M/O 决定是否出现/生效 | `/memory`、`memory_search`、`/okf/net` |
| **D** | 已记录但不纳入记忆（属于其他子系统或非记忆） | 看板、技能市场、AI 资讯、微信桥 |

**覆盖要求**：来源的每个工具/命令/钩子/存储/配置/导入导出/可观测项，在附录有名字或明确计数；能力/接口族在 §4/§5/§7 有至少一个落点；非记忆项在附录“未纳入”或 §2.2 标 D。**附录不做逐微行的 M/O/I/X 标注**（原始证据保持原样）；M/O/I/X 是 §4 方法表对能力族的归并标记。逐微行的“无落点”由独立复核抽查，结果写 §8.3；复核前不声称“完全无缺省”。

## 4. 记忆方法总表（12 域）

> 共 **91 项**：`M` 39、`O` 41、`X` 4、`I` 7（WRT-06 + KNW-01..06；另有 §5.5 的 19 条横切不变量，不逐行重复）；**可配置 M/O = 80**。  
> **deja 证据标注**：本节来源示例中的 `deja` 当前能力（9 modes、hooks、team/vault/FTS、TUI、blame/fix/how/orient/review 等）来自**当前上游文档（非 pin）**；pin 只能确认 README/CLI 动词/仓库记忆/handoff 五字段/install/offline 等。不能把本节 deja 示例当作 pin 已核；详见 §8.3 与 [`deja-upstream.md`](./memory-coverage/deja-upstream.md)。  
> 列：**ID**｜**方法**｜**类型**｜**包含 / 可选项**｜**来源示例**（完整证据见附录）｜**归属**（`MEM-*`；新增 MEM-8..11 见 §6）。  
> 来源示例只列代表，不是全集；一个方法可能跨多源。`基线` 是安全基线（仅手动/本地/显式），不是预设；预设见 13。

### 4.1 CAP 捕获与写入来源（MEM-1）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| CAP-01 | 显式写入 | M | 工具/命令/面板/人改；add/update/replace/remember/consolidate/导入单条；`userRequested`/来源角色 | memento `memory`、auto `memory_write`、fish `remember`、meow `memory_remember/update`、prime `memory_write/add/update`、mnemon `mnemon_remember/runtime_memory/document_create`、memoir `memoir_record/update`、project-memory `remember`、projects_memory、Dot `remember/correct_memory`、causal `record_*`、OKF `cobweb_write` | MEM-1 |
| CAP-02 | 对话自动捕获 | M | 触发：轮首 / 轮末 / 事件（决策、错误、偏好、工具结果、压缩摘要）/ 每轮；入队/同步；每会话/每工作区；写前候选 | memos `turn/end` 串行队列、memento `compaction/*` 提案、prime `session/event` L0 + `turn/end`、auto `autoSummarize`、meow `reflect`/dream、Dot 夜间 dreaming、deja 自动召回（读，不是写） | MEM-1 |
| CAP-03 | 存量索引 | M | 会话日志 / 项目文档 / 仓库代码 / 外部来源目录；懒索引 / 全扫；路径+行号 | deja 零捕获日志索引、prime `conversation_search`/L0 历史读面、project-memory `index_doc/index_repo/watch_repo`（读时懒索引）、projects/项目文档、Dot `.agent/memory/*` 只读、OKF 无 | MEM-1（+MEM-6） |
| CAP-04 | 后台蒸馏 / 整理 | M | 自动总结 / L0→L3 / dream / ruminate / reflect / idle review / consolidate / 睡眠整理；手动/定时；模型预算 | auto `autoSummarize`（默认关）、prime L0→L3、meow dream/reflect、memos full-memory L2/L3/skill、memoir 自动蒸馏（AND 门 + followup）、Dot dreaming、mnemon idle review、causal `consolidate` | MEM-1（+MEM-5/7） |
| CAP-05 | 写入内容与门槛 | O | 写什么：原话/事实/偏好/决策/过程/摘要/经验/目标/blocker；最小重要度/消息数/价值门/证据门；每日配额、冷却、重复窗口；写前查重/去重/事实键；网络工具守卫 | auto 4 类型 + `minImportance` + web-tool guard、fish 事实键/配额/重复强化、prime `extract.minMessages`/`minImportance`、meow 0.8 合并、memento 提案、mnemon 写入纪律、Dot `userRequested` | MEM-1/2 |
| CAP-06 | 捕获范围、排除与隐私 | O | 个人/项目/团队/自动；每会话 off/只写/自动；排除工作区/项目/路径；脱敏/不记密钥；`userRequested`；原始分寸校验；`includeUserClaims` | auto 会话模式/工作区；prime 4 档 + 写只读；fish 会话开关/工作区；mnemon `excludedWorkspaces`；meow `disabledWorkspaces`；deja `exclude`/`policy`；Dot 来源/`userRequested`；OKF `includeUserClaims` | MEM-1/8 |

### 4.2 STO 存储与形态（MEM-2）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| STO-01 | 主形态 | O | 单文件 MD / 多文件 MD / typed OKF / JSON / JSONL / SQLite / 哈希分片（JSON/SQLite/分片为显式 backend，须可导出 MD）；Markdown 共同底座；每作用域一个主真源；其他为派生/导出；默认预设不使用 JSON/SQLite 主形态 | auto 单条 MD + `MEMORY.md`；memoir JSON 事实源 + MD 投影；OKF typed OKF；fish 每会话/工作区 JSON；memento SQLite；meow 7 层 SQLite；prime SQLite + JSONL；project-memory 32KB 分片；mnemon 运行时 MD + 文档 MD + Provider | MEM-2 |
| STO-02 | 作用域与分层 | O | 会话 / 项目 / 工作区 / 用户 / 全局 / 团队 / agent；`user`/`agent` 轨；user-global/workspace；L0/L1/L2/L3；每项目独立库；跨项目/worktree 只读引用 | memento 2 轨×2 层×agent；auto user/project + cross_project/worktree；mnemon global/workspace/workspaces/custom；prime L0-L3；projects-mode 项目；Dot 每项目 SQLite + 个人 profile；fish 会话/工作区 + 分支继承/`/copy-to`；deja 项目/团队；OKF 项目/库/用户状态 | MEM-2（+MEM-6） |
| STO-03 | 原始日志 / 水位 / 快照 | O | 原始会话日志、L0 水位、历史读面；会话/轮次快照、注入快照、冻结 Hot Memory、turn View、快照退役占位 | prime L0 写停 + DRSC 投影；deja 已有会话日志；auto 会话快照；memento 快照；memoir 每会话快照；meow 首轮/重注入；mnemon turn View + 快照替换；OKF 无 | MEM-2/4 |
| STO-04 | 派生索引 / 缓存 / 投影 | M | FTS/BM25/向量/图/`MEMORY.md`/`notes` 投影/refs；可重建；索引不是第二套真源 | auto `MEMORY.md`；memoir `PROJECT_MEMORY.md`；OKF index/notes/refs；fish 检索词；meow 7 层表；prime `memory.db`；deja FTS；mnemon BM25 实验 | MEM-2/3 |
| STO-05 | 存储位置 / 后端 / Provider | O | 本地目录、全局/工作区/自定义；SQLite/JSON/MD；Mnemon Native + 8 第三方 Provider；记忆空间创建/更新/合并；库多包；per-profile/namespace | mnemon Provider 9 个；memento `dbPath`；auto `memoryDir`；fish 库/备份目录；prime `dataDir`；memos `home`/`profileId`/跨 profile 共享；OKF `libraryDir`/`cobwebDir`/多库；deja 索引/配置 | MEM-2 |
| STO-06 | 备份 / 归档 / 回收 | M | ZIP/包备份、`.bak`/每日备份、trash/undo、归档目录、墓碑、快照备份、销毁前另存、vault/锁（加密细节归 WRT-07） | mnemon `mnemonpack` ZIP；fish `.bak`/每日 14 天/销毁前 20 份；prime snapshots/cleanup-retired/snapshot-restore；deja vault/lock；meow `VACUUM INTO` 备份；OKF `lib trash/undo`/`disabled`；memento 无 | MEM-2（+MEM-10） |
| STO-07 | 版本 / 有效期 / 替代 / 来源字段 | O | `version`、`validUntil`、`valid_from/valid_to`、`superseded_by`、`origin`、`tags`、`fact_key`、`authority` | memento 每 replace 版本；prime 有效期/取代；auto `validUntil`/origin；fish 事实键/已被取代；causal 软替代；OKF `status`/`superseded_by`；Dot 来源角色 | MEM-2/8 |
| STO-08 | 记忆源 / 策略 / Provider / 参与拓扑 | O | Source×Strategy 组合（4 源×5 策略/增强）、主策略单选+增强可叠加、9 Provider（Native+8 第三方，默认关）、四通道参与（recall/write/projection/maintenance：off/manual/automatic）、`recallMode`/`writebackMode`、持久化策略、热换整图/失败保留旧图、第三方网络/凭据/隔离 | mnemon（4 源/5 策略/9 Provider/`memoryTopology`/热替）；memento retrieval/embedding Provider；project-memory leanvec；OKF 多库/Provider；prime 三态嵌入源 | MEM-2/11 |

### 4.3 RET 检索与排序（MEM-3）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| RET-01 | 检索入口与路由 | O | 工具/手动/自动；词法/全文/语义/混合/结构化/图/时间线；规则路由；`auto/lexical/semantic`；`smart/keyword/basic` | memos tier 1/2/3；memento 子串/向量；fish 证据检索；meow BM25；mnemon routes/recall modes；causal 规则路由；deja MCP 9 modes；OKF find/ask | MEM-3 |
| RET-02 | 词法 / 全文 | O | 子串、FTS5、BM25、CJK bigram/trigram、标题加权、查询缓存、短语/AND、失败回退 | memento `instr`；fish 中文词表+稀有度；meow BM25；deja FTS；project-memory BM25；auto 词面；memos FTS/pattern；OKF token 词面 | MEM-3 |
| RET-03 | 语义 / 混合 | O | 向量/嵌入（本地/远程/关闭）、可插拔检索/嵌入 Provider、RRF(k=60)、MMR(λ)、alpha、leanvec、hybrid、`deja embed`（上游非 pin）；默认关/可选 | memos RRF+MMR；memento 向量开关；prime 三态嵌入+RRF；meow 无嵌入；mnemon Provider 语义；project-memory leanvec；OKF 面板可选语义层 | MEM-3 |
| RET-04 | 排序信号 | O | 证据门槛/稀有度、时间衰减/半衰期/地板、重要度/情绪/读取加权、相关性×时效、分数阈值、MMR 多样性 | fish 证据 C + 半衰期 + 重要度/情绪；prime 30 天半衰期×0.5 地板；auto reads/importance；meow importance/近期；memos MMR/recency；OKF 无 | MEM-3 |
| RET-05 | 有效性 / 替代 / 冲突过滤 | M | `as_of` 回放、`include_expired`、`follow_supersede`、`validUntil`、`disputed`/`superseded`、失效/冲突、信任门 | prime 时效三档/失效链；auto disputed/superseded/validUntil；fish 已被取代；causal invalidate/superseded；meow 外部库信任；OKF deprecated/status | MEM-3/8 |
| RET-06 | 范围 / 预算 / 扩展 / 缓存 / 回退 | O | scope/project/session/agent/type/layer/source；top-k/字符/token；查询扩展/LLM 过滤；LRU；超时；词法回退/降级 | 全部；memos 3s 截止；memento 硬预算/回退；prime timeout/预算；mnemon 每回合次数/证据上限；fish 预算/空轮沿用；OKF 地图预算/无命中提示 | MEM-3 |
| RET-07 | 结构化 / 引用 / 操作 / 图谱 / 时间线 | O | 图谱工具/投影/检索；工具注册≠投影开（默认 `graph.enabled=false`）； timeline、related、blame/path:line、fix/how/orient/review、facts/causal/patterns/chain、graph、skills/environment、documents、room、事件时间线/版本回放、近期会话历史 | memos timeline/environment/skill；mnemon related/graph/body；causal 17；deja blame/fix/how/orient/review；project-memory path:line；prime graph/room；auto 事件时间线/`at`/`includeHistory`/`supersedes`；OKF anchors/refs | MEM-3（+MEM-7） |

### 4.4 INJ 注入与可见面（MEM-4）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| INJ-01 | 自动召回 / 注入触发 | M | **通用/项目记忆召回**：会话开始/首轮、每轮/每步、每用户消息命中、动作前、失败后、压缩后、显式召回；无自动注入（仅手动）；**不含 CORE-10 项目地图/库地图（KNW I）、项目指令（PRJ-04）、决策/证据读取（KNW/DEC-06）** | auto/memento/memoir 首轮或会话冻结；memos/prime/mnemon 每轮 pre-step；fish hint+动态 context；meow 首轮+命中+压缩后；deja 当前 hooks；projects-mode 项目记忆/指令（指令归 PRJ-04）；project-memory `[Memory Inject]`；OKF 项目地图归 KNW-05 | MEM-4 |
| INJ-02 | 注入通道 / 位置 | O | systemPrompt section/context、pre-step 追加/原位替换、developer/message、用户消息前/后、tool result、guide；稳定 vs 易变；`STATE/[必读]` 全文/版本；`[Memory Inject]` | memento section；fish context+hint；memos 追加 user 消息；prime 合成消息；meow 独立 user 消息；mnemon snapshot 消息；projects-mode 原位替换；project-manager STATE/[必读]；project-memory `[Memory Inject]`；OKF 三段 | MEM-4 |
| INJ-03 | 冻结 / 快照 | O | 首条 USER/会话/轮次冻结、`on-change`、`session-start`；快照版本/退役/保留；空则 0；`[必读]` 版本化全文 | auto 首条 USER 后冻结（systemPrompt）；memento 首帧（systemPrompt -50）；memoir 首帧（150）；meow 首轮（pre-step）；mnemon 每轮不可变 View + 快照替换；project-manager `[必读]` 按 hash 版本；prime/OKF 无显式冻结 | MEM-4 |
| INJ-04 | 压缩边界 | M | 摘要前剥离瞬态记忆、压缩后重注入/重召回、checkpoint、退役快照、压缩摘要提案、首轮提醒 | mnemon `summaryWithoutTransientMemory` + 恢复；prime 压缩后增强召回；meow releaseSeen + 重注入；memento 压缩摘要→提案；deja 当前 pre-compaction；OKF 无 | MEM-4 |
| INJ-05 | 内容形态 | O | 全量、摘要、索引/地图、命中片段、Hot Memory、projection、上下文包、active slot 常驻；只给线索 | auto 索引；memento 快照；auto/memento 首轮；OKF 地图；projects 索引；mnemon View；fish 命中条目；causal directory | MEM-4 |
| INJ-06 | 预算 / 截断 / 去重 / 优先级 | O | token/char/byte 上限、工作区 60% 份额、topK、每会话去重、重复窗口、来源优先级、条目上限 | memento 硬字符预算；auto maxBytes/60%；fish 6 条/800 字/repeatWindow；prime 2000 字/去重；meow top-2/8/20；memos 6000 字；mnemon View 65536；OKF 200 token | MEM-4 |
| INJ-07 | 来源 / 信任 / 指南 / 提醒 | O | 来源标记、`untrusted` 包裹、新鲜度/引用提示、静态 guide、规则、用法提示、外部记忆 notice | memos `<memos_context>` 不可信；meow 外部库 notice/guide；memento 快照标记；fish hint；prime 注入确认；OKF 地图/库地图；deja 来源声明 | MEM-4 |
| INJ-08 | 手动召回 / 工具拉取 | M | `memory_search`/`memory_read`/`/recall`/`/memory query`/工具；模型不调用就没有；地图+工具 | 全部；memento `memory_recall`；memos 6 工具；mnemon route/recall；deja MCP；OKF find/show | MEM-4 |
| INJ-09 | 失败回退 / 确认 / 审计 | M | fail-open/原 decision；注入确认/ack；注入审计；空/超时回退；空轮沿用上一条；最近召回原因；未调用回退 | memos fail-open；prime ack；auto audit；fish trace；memento 审计；OKF 库 recall（项目地图不记）；deja log | MEM-4/9 |
| INJ-10 | 模式 / 子 agent 门控 | O | off/只写/自动/chat/work；每会话覆盖；子 agent 继承/隔离；排除工作区；权限 | prime 4 档+只写；auto default/workspace-only/off；mnemon excluded；memos toolsEnabled；meow 三参与；deja policy；OKF 仅全局/子 agent 提示 | MEM-4/11 |

### 4.5 WRT 写入治理与信任（MEM-8；共享 SAFE-3）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| WRT-01 | 写入策略 / 审批 | O | 直接/自动、审批 `ask`、候选、关闭；按 track/scope/source 覆盖；`confirmWrites`；`userRequested`；审批不可绕过；审批载荷=被改全文；被拒也审计 | memento `writePolicy` ask/auto/off + 审批瀑布；mnemon `confirmWrites` + pre-execute；prime 写工具门；auto 候选/核实；project-manager 唯一写通道；Dot `userRequested`；OKF 直接写 | MEM-8（SAFE-3） |
| WRT-02 | 候选 / 核实 / 证据 | M | candidate→verified；逐字证据；disputed/superseded 不注入；内容变更降级；提案/审查队列；人确认 | auto 4 状态+证据引文；memento proposals；prime room review；meow 信任；OKF `verified`/tier；Dot 未独立核验 | MEM-8（SAFE-3） |
| WRT-03 | 预算 / 配额 / 限流 | O | 硬字符预算、条目上限、每日配额、重复窗口、价值门、容量、成本上限；OKF ingest 模型调用预算（`maxTokensPerRun/Day`，0=不限；默认 50k/100k 为观察/候选） | memento 4 层硬预算；auto minImportance/maxBytes；fish 8 条/天；prime 预算/成本；meow 容量；mnemon 文档/空间容量 | MEM-8（+MEM-1/5） |
| WRT-04 | 去重 / 合并 / 冲突 / 替代 | M | 同名更新、事实键、相似合并（含 project-memory `dedupOverlap`/`reinforceBand`/`autoMergeCos`/`prev`）、consolidate、唯一子串条件写、写前相似候选/显式 resolution、冲突检测/裁决、invalidate、supersede、resolve_updates、双机 reconciliation | auto 同名/候选；fish 事实键/显式取代；meow 0.8 合并；memento consolidate/唯一子串；prime conflicts/room/失效；causal invalidate/resolve；memoir 写前候选/update/supersede/force；mnemon reconcile；OKF 同 path 更新 | MEM-8（+MEM-5/7） |
| WRT-05 | 外部 / 共享信任 | O | 外部库默认暂停、本机信任标记、团队 verify/retract、导入 origin、只读共享、私密外发确认、外部记忆驱动双闸/隔离 | meow `/meow-trust`；deja team verify/retract + trust policy；auto origin；memento adapter seed；prime extMemory 双闸/隔离；Dot auth/private egress | MEM-8（+MEM-6） |
| WRT-06 | 写前守卫 / 唯一入口 / 不变量 | I | 路径/根/符号链接/保留名/编码；锁+原子写+事务；审批在服务内部；唯一写通道；写 fence/CSRF/DOM；不写未知会话事件；容量/大小上限；根安全/读全协议/锚点防丢；**OKF overlay 只 human 写** | auto node:fs/保留名/符号链接；memento 审批在服务内；meow/authGate；projects-mode/projects API guard；Dot symlink/hardlink；project-manager `ai-memory` 唯一通道 + 直写拦截 + `NEED_FULL_READ`/`DROPPED_ANCHORS`；project-memory 根护栏/`_readOnly`/去重/`deleted.json`；OKF 锁/事务/YAML 往返 | CORE-3/4/9 + MEM-8 |
| WRT-07 | 敏感数据 / 脱敏 / 加密 | O | 密钥扫描/清除、写前脱敏、加密 vault/lock、审计按敏感数据、`includeUserClaims`/`allowAssistant`、私密外发确认、隐私红线（prompt 级） | prime 脱敏/人格审计；auto secret redaction receipt；deja secrets/scrub + vault；Dot boundary 原话；project-memory secret 扫描；meow `privacy` 红线（prompt 级，非写闸）；OKF `includeUserClaims`/`allowAssistant`/deliver lint；fish 无密钥 | MEM-8 |
| WRT-08 | 权限 / 只读 / 失败方向 | O | 读/写/管理权限、只读共享、project-memory `_readOnly`/根拒绝、写失败关闭/零落盘/回滚、审批不可用、召回降级；不静默覆盖 | memento 失败关闭；causal 启动失败策略；Dot/项目 JSON API 鉴权；OKF `x-scribe`/错误码；auto 失败保留旧；projects-mode loopback/Host/Origin | MEM-8（+CORE-4） |

### 4.6 LIF 生命周期与整理（MEM-5）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| LIF-01 | 时间衰减 / 新鲜度 | O | 半衰期、地板、重要度延长、情绪半衰期、priority 衰减、recency 权重、任务→项目→全局晋升/衰减 | prime 30 天/0.5 地板；fish 30 天/情绪 7 天/重要度延长；auto aging；meow 近期；memos trace priority decay；project-memory 晋升/衰减 | MEM-5 |
| LIF-02 | 过期 / 有效期 / 陈旧 | O | `validUntil`、`staleAfterDays`、aging tier、`as_of`、renew、historical、过期清理 | auto validUntil/stale/health renew；prime 时效三档/回放；OKF deprecated；meow TTL 线索（个人）；fish dated | MEM-5 |
| LIF-03 | 重要度 / 读取加权 | O | importance、reads 加权、priority、保护、emotion、稳定事实不淡 | auto reads/importance；fish importance/情绪；meow importance；prime priority；memos value/priority | MEM-5 |
| LIF-04 | 归档 / 清理 / 删除 / 恢复（手动） | M | prune/delete/delete_all、trash/undo、archive、landfill、forget、恢复、保留期、软删/硬删、pin/disable 软控制、陈旧归档建议；自动清理/保留期归 LIF-07 | auto delete/prune/delete_all；fish 删除/恢复/彻底清理/备份；memento remove；deja forget（`delete` 语义未证；`restore` 是代码恢复，D/非记忆）；project-memory 归档；project-manager landfill（retire/merge/restore-dir/purge-retired）；projects memory 归档；prime 退场/恢复/清理；meow 归档；Dot 陈旧归档建议；OKF lib trash/undo/disabled + `cobweb_write(remove)` | MEM-5 |
| LIF-05 | 整理 / 反思 / 经验（手动） | M | 手动 consolidate、`/dream`、ruminate、reflect、lessons、复盘；**后台自动整理归 CAP-04 + LIF-07**，不塞进本 M | memento consolidate；prime ruminate；meow `/dream`/reflect；memos L2/L3（full-memory）；Dot dreaming（手动/定时）；causal sleep（手动） | MEM-5 |
| LIF-06 | 健康 / 重建 / 迁移 / 自愈 | M | health、dead-link、rebuild/reindex、repair、migrate、storageOk、degrade、vault、readiness、损坏保护/字节对账 | auto health/dead-link；fish diag/损坏保护；prime storageOk；mnemon repair/rebuild；deja doctor；OKF check/readiness；memento schema 迁移 | MEM-5（+MEM-10） |
| LIF-07 | 后台调度 / 队列 / 租约 / 重试 / 封存 | O | 轮末队列、live 优先、串行/并发、租约、重试、冷却、空闲/峰时、失败封存、退避、定时审计/外部 pull | memos 每会话串行队列；prime live 优先/runner/人格审计定时/extMemory pull；meow 租约/失败封存；mnemon pack/sync；deja 自动索引；CORE-7 | MEM-5（CORE-7） |
| LIF-08 | 手工整理 / 清理 / 命令 | M | `/memory consolidate`、`/dream`、`/memory` 命令、prune、wash-keys、backfill、rebuild、恢复 | memento `/memory consolidate`；fish 清洗补键/回填；meow `/dream`；prime `/memory`；deja CLI；OKF lib/trash | MEM-5（+MEM-11） |
| LIF-09 | 技能 / 经验演化 | M | 技能结晶/固定/归档/读取；技能自演化/回测/采纳；经验/教训/复盘；程序性记忆（Procedure）；技能市场（接口面归 KNOW/CTL） | mnemon skills；prime skills；auto Procedure 记忆；project-memory `save_lesson`；causal `reconstruct_lesson`；Dot `.agent/memory/experience.md` | MEM-5（+MEM-7） |

### 4.7 PRJ 项目 / 共享 / 交接（MEM-6）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| PRJ-01 | 项目记忆 | M | 每项目独立库/目录；项目文档 create/manage/archive；STATE/[必读]/Hot Memory；项目事实/决策/blocker/next step；meow project 层/currentProject 锚定与全景；项目知识网（`cobweb/` 仍归 KNW I） | Dot 每根 SQLite；project-manager `~/.ai` STATE + `[必读]`（按版本全文）；project-memory 每项目；projects 每项目；memoir PROJECT_MEMORY；projects-mode；meow `project` 层/`memory_project`；OKF cobweb；deja repo | MEM-6（+PRJ-1/2） |
| PRJ-02 | 仓库 / 团队共享 | O | `.deja/memory.jsonl` 随 git；团队卡片 verify/retract；共享记忆/索引；只读共享；权限；Hub 团队分享 | deja repo/team；projects 共享；memos Hub（旧/可选）；Dot 家庭/共享微信只读；mnemon git sync（同步面在 IMP-06）；**OKF 只读库/案例归 KNW I，不随本项关闭** | MEM-6 |
| PRJ-03 | 交接 / 简报 / 定位 / 续接 | M | handoff（目标/决定/文件/检查/未完成）、briefing、orientation、worker settlement、项目摘要、context_handoff、resume/continue（跨代理继续） | deja handoff/orient/context/resume/continue（上游非 pin）；projects worker settlement；projects-mode 自动简报；Dot context_handoff；project-manager `recall`；OKF 无 | MEM-6 |
| PRJ-04 | 项目指令 / 规则 | M | 常驻指令/规则、项目规则、AGENTS/CLAUDE、deja rules/rules candidates、guidance、项目级 prompt | projects-mode 指令段；Dot guidance/RULES；project-manager prompt rules；deja rules/candidates（上游非 pin）；OKF skill/地图（弱） | MEM-6（+MEM-4） |
| PRJ-05 | 项目状态 / 目标 / 看板 / 任务（PRJ/SES 本体，非记忆真源） | O | 目标板、会话账本、看板/卡片、任务桥、进度/当前事项；**STATE 归 PRJ-01；OKF 项目概念归 KNW I；不塞进 MEM-6 真源** | Dot 目标板/session ledger；project-manager 看板；projects 项目状态；project-memory task bridge | MEM-6（+PRJ-2/3） |
| PRJ-06 | 项目注册 / 归属 / 绑定 | M | 注册表、归属（最长前缀/手动/optOut）、项目切换/恢复、每项目根、项目会话、别名/别名合并 | projects-mode；Dot；project-memory；project-manager register/aliases/merge；OKF project init/use/bindings；deja 按项目；projects | MEM-6（+PRJ-1） |
| PRJ-07 | 个人偏好 / 目标 / 上下文 | O | 个人画像/偏好/随记、2 分钟撤回、个人回顾、外部资料上下文；与项目记忆分开；**OKF overlay 归 KNW I，不随本项** | Dot personal profile/context；memoir 全局？；memento user 轨；OKF overlay 归 KNW I | MEM-6（+MEM-2） |

### 4.8 DEC 决策 / 因果（MEM-7）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| DEC-01 | 决策记录 / 项目档案 | M | decision→outcome、事实、决策、经验、Decision 字段、项目决策档案 | causal `record_decision`/`record_fact`；OKF Decision；project-memory lessons；Dot decision；prime? | MEM-7（CORE-10） |
| DEC-02 | 因果图 / 查询 | O | 类型化边（caused/enabled/prevented/no_effect/co_occurrence）、fork（同 task+context）、trace/chain、patterns、directory、图查询 | causal；prime 图/实体仅作知识图（不是因果）；OKF 无因果图 | MEM-7 |
| DEC-03 | 反事实 / 干预 / 预测 | O | intervention（安全/警告/危险）、counterfactual（同上下文分支）、prediction_report、校准、N 路 | causal `intervention_query`/`counterfactual_query`/`prediction_report`；OKF 仅 influences/outcome 记录，不做查询 | MEM-7 |
| DEC-04 | 失效 / 替代 / 冲突 | M | invalidate_decision/pattern、resolve_updates、superseded_by/valid_to、disputed、冲突裁决 | causal；prime 失效/冲突；auto disputed/superseded；fish 取代；OKF deprecated/superseded_by；WRT-04 是写时机制，本项是决策语义 | MEM-7（+MEM-8） |
| DEC-05 | 经验 / 教训 / 复盘 | M | reconstruct_lesson、save_lesson、经验/教训卡、复盘、经验源文件、review | causal；project-memory；Dot experience.md；prime ruminate；OKF outcome/review；memoir? | MEM-7（+MEM-5） |
| DEC-06 | 决策 / 影响 / 证据（读取面） | M | 决策/影响/证据/反事实/证据链可查；causal_directory 指针；**决策“注入”随 INJ-01**；基线只开读取/证据，不开自动注入 | causal directory；OKF Decision/influences/project map；project-memory lessons；Dot decision 可查 | MEM-7（+MEM-4） |
| DEC-07 | 结果回看 / 预测台账 | O | outcome/review、prediction ledger、pending predictions、校准报告、事后回看 | causal ledger/report；OKF outcome/review；auto? | MEM-7 |

### 4.9 OBS 可观测与审计（MEM-9）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| OBS-01 | 注入审计 / 回执 | M | 注入记录（哪会话/哪些条目/预算截断）、ack、receipts、activity/influence、最近召回 | auto audit；prime ack/receipts；memento 审计；fish trace；meow 注入横条；deja log；OKF 库 recall（项目地图不记） | MEM-9（+MEM-4） |
| OBS-02 | 使用 / 命中 / 成本 | M | 读取计数、recall funnel（注入未被读）、技能使用、token/成本账本、最近召回原因（选中/落选/用上）、读取/命中统计、ingest 预算/usage | auto reads/recall funnel；memos skill use/trial；fish traces；prime 成本/命中；memento recallCount；mnemon turn bar；deja stats；OKF influence/eval/ingest 预算 | MEM-9 |
| OBS-03 | 健康 / 诊断 / 失败 | M | health、doctor、storageOk、dead-link、warnings、degraded、diag、诊断日志、修复入口、validate/journal、人格泄露审计报告 | auto health；fish diag/llm-check；prime storageOk/人格审计（只报告，`autoRetire=false`）；mnemon status；deja doctor；memento 审计缺口；project-manager validate/journal；OKF check/health | MEM-9（+MEM-5/7） |
| OBS-04 | 审计 / 变更 / 历史查询 | M | audit 命令、log、history、why、diff、eval、活动/影响、版本历史、审计导出、审计缺口提示、prompt 过时播报 | memento audit；deja log/stats；auto activity；fish diag；OKF why/eval/activity/influence；mnemon turn activities；project-memory audit/shadow；causal metrics/recall_audit；prime 过时播报 | MEM-9 |
| OBS-05 | 反馈 / 模式 / 状态可见 | M | 反馈（handled/snoozed/dismissed 等）、反思/经验信号、模式/状态、turn bar、最近召回、版本/健康可见、过时播报 | meow 参与菜单/横幅；auto 面板；fish 设置页；prime pill/悬浮板/过时播报；mnemon turn bar；deja statusline；OKF 面板 | MEM-9（+MEM-11） |

### 4.10 IMP 导入 / 导出 / 迁移（MEM-10）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| IMP-01 | 外部记忆导入 | M | Claude Code、AGENTS、MEMORY、CLAUDE.md、Obsidian、mem0、Hermes、Markdown/JSON bundle、MMF 记忆包；来源/原样/`--adapter`；seed 批量导入；外部记忆驱动；旧目录 adopt/claim | auto Claude 导入/旧目录 adopt；memento 3 适配器 + seed；fish 旧档案；mnemon pack import；deja remember；prime extMemory/memport（MMF，默认关）；OKF ingest 文档（知识） | MEM-10 |
| IMP-02 | 旧档案 / 文档 / 会话日志导入 | M | md/txt/log/rst/org 旧档案；项目文档/代码库；会话日志；需求/证据导入；来源与去重 | fish scan/apply/refine；OKF ingest；deja 日志索引；project-memory index_doc/repo；mnemon documents；project-manager `landfill import`；dot 外部 `.agent/memory` | MEM-10（+MEM-1） |
| IMP-03 | 导出 / 投影 | M | `MEMORY.md`、`AGENTS.md`、`memory-export-v1` JSON、ZIP/包、MD 投影/Markdown 投射、notes、项目总结；mdSync 反向写回默认关 | auto AGENTS 导出；memento export；prime memExport/mdSync（默认关/需 memoryMutate）；memoir PROJECT_MEMORY；mnemon pack export；OKF notes/项目知识网；fish 生成档案；projects 项目摘要 | MEM-10 |
| IMP-04 | 备份 / 恢复 / 回收 | M | ZIP 备份/恢复、`.bak`/每日备份、trash/undo/restore、快照、销毁前另存、vault；**deja 记忆备份/恢复未见（`restore` 是代码恢复）** | mnemon pack/backup；fish 备份/恢复；prime snapshots/cleanup-retired/snapshot-restore；deja vault/lock（非记忆 restore）；OKF lib trash/undo；auto?；memento 无；meow `VACUUM INTO` | MEM-10 |
| IMP-05 | 迁移 / 修复 / 重建 | M | schema 迁移、旧数据修复、重建索引、legacy preset 迁移（dry-run/备份/事务/回滚）、重新嵌入、格式切换、旧 `okf/` 搬迁 | memento v1→v4；prime migrate/reproject；mnemon repair/legacy；fish switch/迁移；deja；memos `migrate-dsh-preset-profile.mjs`；OKF migrateProduce；meow v0 迁移 | MEM-10（+MEM-5） |
| IMP-06 | 跨机器 / 团队同步 | O | 跨机器 sync/export/import、git 同步、团队卡、双机冲突/协调 | deja sync/team；mnemon git sync/reconcile；OKF 无 | MEM-10（+MEM-6） |
| IMP-07 | 导入信任 / 撤销 / 调度 | O | origin 指纹、modified/legacy 标记、撤销导入、信任策略、自动扫描、导入审批 | auto origin/撤销/5 分钟扫描；fish import batch/undo；memento seed 审批；deja trust policy；mnemon pack merge/approval；OKF case freeze/add | MEM-10（+MEM-8） |

### 4.11 CTL 控制面与界面（MEM-11；共享 CORE-1/2/6）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| CTL-01 | 工具面 / 分组 / 封印 | O | 工具注册/隐藏/动态路由；核心读 vs 分组封印；动作枚举；别名 | prime 8 组封印；mnemon 动态 routes/actions；auto 会话模式隐藏工具；memento 2 工具；memos 6 只读；OKF 4+2 | MEM-11（CORE-1/2） |
| CTL-02 | 命令 / CLI | X | `/memory`、`/mnemon`、`/dream`、`/meow-trust`、`/recall`、`/tasks`、`/companion`、`/landfill`、`ai-memory`、`/cobweb`、deja CLI、`/blueprint` | memento `/memory` 11 动词；mnemon `/mnemon` 5；prime `/memory` 10 功能子命令 + help；meow `/dream`/`/meow-trust`；deja CLI；OKF `/cobweb` 16；projects-mode 0 | MEM-11 |
| CTL-03 | 配置 / 模式 / 会话覆盖 | O | 配置字段/默认/范围；总开关；模式（off/只写/自动/chat/work）；每会话覆盖；热更新 vs 重载；env/启动严格模式 | memento 25 键；auto 8 键+5 运行时；fish 17 policy；memos 13 键（含 `failOnStartupError`/超时/上限）；mnemon；prime 4 档；meow 设置页；OKF config；deja policy/env（`DEJA_OFFLINE`） | MEM-11（CORE-1） |
| CTL-04 | 面板 / 设置 / UI | X | 记忆浏览/编辑/核实、设置页、健康、成本、活动、图谱、Ask Agent、turn bar、注入横条、会话菜单、TUI/CLI 只读面 | auto 4 tab（library/activity/maintenance/settings；case 曾写 5 tab）；memento 抽屉；fish 设置页；meow 横条/设置；prime pill/设置/TUI；mnemon Memory System/Ask Agent；memoir `/api/dsh-memoir/*` 面板/设置/Hot Memory；Dot workbench/手机个人记忆；project-manager 记忆只读视图；projects `/projects-api` 记忆视图；OKF 五页 | MEM-11（CORE-6） |
| CTL-05 | HTTP / RPC / 管理 API | X | Viewer/HTTP/SSE、RPC、管理 API、只读 MCP（如 memento 2 工具）、OKF `/okf/*`；鉴权/上限；多租户/HTTP 服务 | memos Viewer 约 23 个 route 模块（实现未收录；含 import-export 模块）+ SSE；memento `/api/memento/*`；fish 33+2；mnemon 9 RPC/76 方法；prime 80 RPC；auto 17；projects-mode `/projects-mode/api`；projects `/projects-api`；memoir `/api/dsh-memoir/*`；Dot workbench actions/手机个人记忆 API；project-manager `/_dsh/dsh-project-manager` 记忆读；causal `/metrics`/`/debug/recall`/`/mcp`+多租户；OKF `/okf/net`/`/okf/lib`；deja MCP/HTTP | MEM-11（CORE-2） |
| CTL-06 | 安装 / 接入 / 启动 / 热更新 / 卸载 | M | 安装接线（**仅显式、可回滚；`--auto` 高风险，需预览/确认/备份/回滚/解绑；不自动改写已装第三方**）、启动/降级、设置热更新、卸载/重置；自更新归 CTL-11 | deja install --auto/--all（高风险）；mnemon repair/settings；memento settings；auto runtime settings；OKF cordis/启动；fish 自更新归 CTL-11 | MEM-11（CORE-2/7） |
| CTL-07 | 多库 / 多项目 / 命名空间 / 本地化 | O | 多库、多项目、profile/namespace、语言（en/zh/pt）、tracks/layers、路径、语言切换；全局 home（日志/信任/语言包，**不等同记忆库位置**） | OKF 多库/多项目；mnemon scopes/语言；memento 语言；deja 项目/agent；meow promptLang + `memory_home`（全局 home）；fish 人称/中文；memoir 语言切换（销毁重注册）；memos `profileId`/跨 profile | MEM-11 |
| CTL-08 | 预设 / 自定义 / 功能清单 | M | 安全基线、默认预设、自定义、profile、开关/冲突/依赖/成本提示；**本轮新增** | 源里仅零散：auto 运行时预设、memento 配置、OKF 几个开关；统一套件新增，见 13 | MEM-11（CORE-1） |
| CTL-09 | 技能 / 指南 / 文档 | X | `cobweb` skill、project-memory skill、deja guidance、mnemon skills 页、指南/用法、语言包 | mnemon skills；deja rules/guidance；OKF skill；project-memory skill；prime 提示词/文档；meow guide | MEM-11（+LIF-09） |
| CTL-10 | 权限 / 安全 / 认证 | O | loopback/Host/Origin、CSRF/动作头、body 上限、`x-scribe`、auth ladder、OAuth/凭据、管理面只读 | memos Viewer loopback/password；memento MCP 只读；fish 准入；projects-mode/projects API guard；Dot auth；OKF `x-scribe`；deja policy | MEM-11（+CORE-4/8） |
| CTL-11 | 自更新 / 版本检查 / 发布源 | M | 自更新/版本检查/发布源/关闭自动检查；默认关/显式；更新后回读/失败保留 | deja `update`/每日 release check（`DEJA_OFFLINE`，上游非 pin）；fish self-update（三源/6h 缓存/一键安装）；mnemon/OKF 无自更新；CTL-06 只管安装/接入/热更新 | MEM-11（CORE-7） |

### 4.12 KNW 知识与证据（CORE-10，OKF）

| ID | 方法 | 类型 | 包含 / 可选项 | 来源示例 | 归属 |
|---|---|---|---|---|---|
| KNW-01 | 项目 typed OKF 知识网 | I | 7 类、index/log、`paths`/`refs`/`sources`/`anchors`、`basis`、项目注册/绑定 | OKF 现状；`cobweb/` | CORE-10 |
| KNW-02 | Decision / 影响 / 证据 | I | `question_key/options/choice/why`、`influences`（5 role、反事实）、`alternatives`、`outcome`/`review`、`refs`/`sources`、`verified`/`tier`、`/cobweb verify` 人确认、Decision 原地修订/删除/改类型、`cobweb_write(remove)`（无回收站） | OKF；causal 的 decision 可作 provider；project-memory lessons | CORE-10（+MEM-7） |
| KNW-03 | 案例 / 理论库 | I | packs/cases、annotations、旧 12 + 新式 65、`case verify`、多库、trust、lib 导入闸门（lintDir import→disabled）/allowAssistant | OKF；当前库 77 案例 | CORE-10（+MEM-3） |
| KNW-04 | 入库 / 抽取 / 校验 | I | 文档/URL、`--span`、24 段、逐字引用/覆盖/自足/价值、判重、续跑、notes 投影、why/eval；ingest 模型调用预算（`maxTokensPerRun/Day`） | OKF `/cobweb ingest` | CORE-10（+MEM-10） |
| KNW-05 | overlay / activity / 地图 | I | overlay 笔记/关联/置顶（**只 human 写**，不写项目/证据/basis）、activity、项目地图、库地图、子 agent 提示、库 recall 开关 | OKF；`overlay`/`activity`/`recall` | CORE-10（+MEM-4/9） |
| KNW-06 | 项目注册 / 面板 / 关系图 / 多库 | I | 项目 registry/binding/readiness、五页面板、关系图、lib 管理/回收站、skill | OKF 现状 | CORE-10（+MEM-11） |

## 5. 目标接口（提案，不是已实现）

> 原则：**方法要全覆盖，工具名不照搬**。8 个插件合计 70+ 模型工具、10+ 命令、几十条 HTTP/RPC、几套面板；目标不能把它们原样堆给模型。模型工具保持少而稳，管理/危险操作走命令/面板/API 或分组封印；一个方法只落一个接口族，不重复造第二套。

### 5.1 模型工具（5 核心 + 3 组：review 默认开；admin/causal 默认封印；`cobweb_*` 保留）

> **目标默认 ≠ 源默认逐名对应**。源侧 prime 默认 17（14 记忆 + 3 槽位）只是源计数；**目标默认 = 6 个 `memory_*` 工具（5 核心 + `memory_review`；槽位 3 动作在核心工具内）+ `cobweb_*` 另计**；`memory_admin`/`memory_causal` 默认封印。开组/高风险操作需确认，见 13。

| 目标工具 | 吸收的源工具（示例；未列见 §5.1.1） | 覆盖方法 | 说明 |
|---|---|---|---|
| `memory_search` | `memos_search`、`memory_search`（memento/prime/meow/auto/mnemon）、`memory_find_similar`、`memos_timeline/environment/skill_list`（读模式）、`query_memory`、`projects_memory`（读）、`causal` 查询（可选，或走 `memory_causal`）、`conversation_search`、`memory_search_graph`、`deja` 的 recall/context/blame/fix/how/orient/review（上游非 pin）、`deja context_search` | RET-01..07、INJ-08、DEC-02/03/05/06 | 一个检索入口；`mode` 选词法/语义/混合/结构化/因果/时间线；返回带 ref/来源/信任；写操作不混入 |
| `memory_read` | `memos_get`、`memos_skill_get`（读，带 use/trial 副作用）、`memory_get/read`、`memory_recall`（读）、`memory_read_scene`、`memory_project`、`mnemon_*` 读、`memoir_read`、`project_companion action=memory`、`causal` 读、`deja` 的 context/review（上游非 pin） | RET-07、INJ-08、PRJ-01、KNW | 按 id/ref 读完整条目、上下文、related、timeline、scene、projection、项目全景；读带权限/范围；**OKF 的 `cobweb_show` 保留，不并入**；`memory_*` 可按 scope 引用 OKF，但不替代其写入口 |
| `memory_write` | `memory`（memento 写）、`memory_write/add/update`、`memory_remember`、`remember`（fish）、`memory_remember/update`、`mnemon_remember/runtime_memory/document_create/link`、`memoir_record/update`、`projects_memory`（写）、`project_companion`（写）、`causal record_*`、`memory_slot_write`、`deja remember/handoff`（上游非 pin） | CAP-01、WRT-01/02/03/04/07、PRJ-01/03/04、DEC-01/05、KNW-01/02 | 显式写/更新/合并；写策略/审批/候选/证据/预算在内部；`kind` 选 fact/decision/lesson/handoff/project/...；不直接删除；**不代写 `cobweb/`：项目决策/证据仍只走 `cobweb_write`** |
| `memory_forget` | `memory_delete`、`memory_delete_all`、`memory_prune`、`mnemon_forget`、`memory_update` 的归档/失效、`memory_forget`、`memory_slot_close`、`deja forget`（上游非 pin） | LIF-04/05、DEC-04、WRT-04/08、PRJ-05 | 删除/归档/失效/取代；默认软删/需确认；硬删走命令/面板；返回回执 |
| `memory_status` | `memory_stats`、`memory_list`、`memory_receipts`、`memory_slot_list`、`memory_status`、`mnemon_status`、`pm_stats`、`causal prediction_report`（读）、`memento /memory budgets/audit`（读） | OBS-01..05、CTL-03/04、LIF-06、RET-06 | 健康/预算/回执/待确认计数/最近召回/审计/模式；只读；不把整库列表塞给模型（可分页/过滤） |
| `memory_review`（默认开；图谱工具注册但图谱投影/检索默认关；**通用记忆**的 `verified`/提案批准/最终人工裁决只人） | `memory_conflicts`、`memory_conflicts_rejected`、`memory_resolve_conflict`、`memory_room_admin`、`memory_room_review`、`memory_ruminate`、`memory_search_graph`、`memory_expand_graph_node`、`memory_migrate_workspace_identity`、`memory_dream`（meow 手动整理） | WRT-04、LIF-05/07、OBS-05、DEC-04、CTL-01 | **只读/查询**（search_graph/expand、conflicts 列表、room 列表）可直接；**写/裁决**（resolve_conflict、room_admin merge/rename/retire、room_review 的确认/跳过、ruminate、dream、migrate_workspace_identity）走 WRT-01 写策略/审批；**通用记忆的 `verified`、提案 approve/dismiss、最终人工裁决只能人走 `/memory proposals|review` 或面板**；模型可调用写工具但受审批，不能自授 verified；`deja` TUI 的搜索/resume/continue 由 `/memory`/面板 + PRJ-03 承接 |
| `memory_admin`（默认封印） | `memory_graph_admin`、`memory_reproject`、`memory_migrate_relation`、`memory_import`、`memory_skill_*`、`memory_ruminate_cancel/status`、`mnemon_view_action`、`mnemon_memory_body_create/update/merge`、`memory_home`（meow 全局 home，非记忆库位置） | LIF-05/09、IMP-01/05、CTL-01/07、STO-05/08 | 管理/迁移/导入/技能/空间/全局目录；按组开关；也可走 `/memory`/面板；高风险需确认；**因果写/失效/反事实归 `memory_causal`**，不重复 |
| `memory_causal`（默认封印） | `causal` 17 工具（`record_decision/fact/remember/search_*/trace_*/intervention/counterfactual/prediction_report/invalidate_*/resolve_updates/reconstruct_lesson`） | DEC-01..07 | 因果图/反事实/预测；默认关；单独开关；DB 外部服务/或本地 provider |
| `cobweb_find/show/write/check`（保留） | 现有 OKF 4+2 | KNW-01..06、MEM-2/3/4/6/7 | 项目 typed OKF/证据/决策/案例/库；**OKF 写入按对象分入口：概念/Decision 走 `cobweb_write`；入库走 `/cobweb ingest`；案例走 `case freeze/add`；overlay 只 human；`memory_*` 不写 OKF**；两者可互相引用，不互相写对方真源 |

**默认面说明**：`memory_review` 承接源侧默认开的 graph-search/expand、room、ruminate、conflict、migrate_workspace_identity 等；`memory_admin` 承接源侧默认封印的 graphAdmin/reproject/migrate_relation/import/skills 等。源侧 legacy `memory_add/import/delete/update` 在目标由 `memory_write`/`memory_forget` + `/memory` 承接（默认可用，写策略约束）；不照搬源侧“默认封印写工具”。源侧 `memory_slot_*` 拆到核心写/读/删（默认可用）。`mnemon_subagent_result` 是内部协议工具，不进模型面；`cobweb_*` 另计。

#### 5.1.1 未进 `memory_*` 的源工具 → 落点

| 源工具/接口 | 落点 |
|---|---|
| `mnemon_subagent_result` | 内部协议工具，不进模型面；由子代理协调/内部 `memory_admin` 使用（D/内部） |
| `deja` CLI/TUI 的 search/show/context/resume/continue | `/memory search/read` + 面板；resume/continue 归 PRJ-03；TUI 不单独实现 |
| `deja install/mcp/team/sync/doctor/rules/update` | 安装/接入 `CTL-06`、MCP `CTL-05`、团队/同步 `PRJ-02`/`IMP-06`、诊断 `OBS-03`、规则 `PRJ-04`、自更新 `CTL-11` |
| `memos_search/get/timeline/environment/skill_list/skill_get` | `memory_search`/`memory_read`/`memory_status`；`skill_get` 的 use/trial 记 `OBS-02` |
| `prime` 的 `conversation_search`/`memory_read_scene`/`memory_receipts`/`memory_conflicts_rejected` | `memory_search`/`memory_read`/`memory_status`/`memory_review` |
| `meow` 的 `memory_project`/`memory_home`/`memory_dream` | `memory_read`/`memory_admin`/`memory_review` |
| `project-manager` 的 `kb_manage`（知识卡） | 归 KNOW 知识子系统（不是项目记忆本体）；注入复用 `INJ-02`/`INJ-03`（id+updated、版本化全文）与 `INJ-05`（full/sum/off）；12 方法不收纳为记忆真源 |
| `cobweb_*` / `/cobweb` | 保留 CORE-10；见 5.2/5.4 |

### 5.2 命令与 CLI

- **`/memory`（新）**：`status`、`search`、`list`、`query`、`read`、`add`、`update`、`forget`、`consolidate`、`proposals`（list/approve/dismiss）、`review`（候选/冲突/room 待确认）、`dream`、`trust`、`mode`、`audit`、`health`、`budgets`、`export`、`import`、`adapters`、`backup`、`restore`、`reindex`、`migrate`、`repair`、`handoff`、`home`（全局 home/数据目录）、`on|off`（总闸）；吸收 `/mnemon`、`/dream`、`/meow-trust`、`/recall` 的记忆子功能（旧名可留别名一版）。`/memory on|off` 是总闸，不是删数据。
- **人工确认入口（硬要求）**：`/memory proposals`（memento 压缩提案 approve/dismiss）、`/memory review`（候选/冲突/room 裁决）、面板“候选/审查/待确认”页；**通用记忆的 `verified` 只能人**；模型 `memory_review` 可读/建议/在审批下发写，但不授予 `verified`、不批准提案、不代替最终人工裁决。auto 的 `dream.apply`/候选核实、prime 的 room/conflict 人工裁决都走这里。**OKF 的库概念/新式案例 `verified` 仍走 `/cobweb verify`/`case verify`**（保留入口，不并入记忆人工队列）；OKF 项目概念 `verified` 不由工具写。
- **`/cobweb`（保留）**：OKF 16 子命令 + `/okf/*`；`/scribe` 别名、`/blueprint lint` 不变。
- **项目命令**：`/companion`、`/tasks`、`/landfill`、`ai-memory` 等保持项目/任务语义；其中记忆动作（`remember/recall/landfill recall`）由 `/memory` 或 `memory_*` 承接；`handoff/resume/continue` 归 PRJ-03；`ai-memory` 是 project-manager 唯一写通道，保留为 CLI/命令面（CTL-02），不并进 `/memory` 写通用记忆。
- **CLI**：`deja` 的 `install/handoff/repo/mcp/restore/blame/update/sync/audit` 等：记忆部分映射到 `/memory` + `memory_*`；`restore` 是**代码恢复**（D/非记忆），不映射到记忆恢复；`deja install` 等安装/同步保留为接入面（IMP-06/CTL-06）；TUI 由 `/memory`+面板承接。

### 5.3 宿主接缝（按源**实际挂的钩子**；不按语义时机归并）

| 目标接缝 | 源实际接缝（pin；deja 单列上游非 pin） | 覆盖方法 | 备注 |
|---|---|---|---|
| `systemPrompt.section/context` + `system-prompt/assemble` | memento section -50 首帧冻结；memoir 150 首帧 Hot Memory；auto 4000 首 USER 后冻结；fish hint 89990 + context 900；OKF 880/899/900 + 子 agent 提示；Dot guidance 9000；projects-mode 指令 300；projects coordinator section 700（worker prompt 在 subagent 启动时组装：指令+记忆索引+简报，不是 section）；causal 用法 300；memos 固定引导 114；meow guide 130；mnemon guidance 148/149/150；prime `memory:profile` 510 + 工具指南；project-manager prompt rules 129/130；deja rules（上游非 pin） | INJ-02/03/05/07/10、KNW-05、PRJ-04 | **最大注入接缝**；首帧冻结只在 section 语义做，不搬到 pre-step；动态 context 与稳定前缀分开；OKF 项目地图归 KNW-05，不在 INJ-01 |
| `agent/pre-step` | memos、prime、meow（首轮/命中/重注入）、mnemon、projects-mode 记忆原位替换、Dot living memory、project-manager STATE/[必读]/autoRead、project-memory `[Memory Inject]`（默认开）；deja per-prompt（上游非 pin） | INJ-01/02/03/05/07/10、CAP-03、PRJ-01 | fish/auto/memoir 不在此；消息侧注入可前置/追加/替换 |
| `session/start` / `agent/created` | deja session-start（上游非 pin）；`agent/created`：subagent hints、mnemon lifecycle 注册/清理、prime 补注册 `memory:profile` 与 compact/clear 复位、meow/fish 挂载、mode 继承；**View 在 pre-step 组/钉** | INJ-01/10、KNW-05 | 首帧 section 不由 session/start 实现 |
| `agent/turn-stopping` | meow 反思（steer 独立轮）；mnemon finishTurn/idle review；project-manager 收尾 nudge；memoir 自动蒸馏；fish trace“用上了”猜测； | CAP-04、LIF-05、PRJ-03/05、OBS-02/05 | 不是 turn/end；可触发独立轮/steer |
| `agent/disposed` / `session/disposed` | `agent/disposed`：auto `autoSummarize`（root agent 销毁）、memoir gate；`session/disposed`：memos flush、auto audit/consolidation 清理与 dream 记录、project-memory 清理；**mnemon View 在 turn/end 释放；memento store 在插件卸载 `ctx.effect` 关闭** | CAP-04、LIF-05/07、OBS-01、PRJ-05 | 区分 agent/session/插件卸载；auto 自动整合不在 turn/end；memento store 是共享库，不随每会话销毁 |
| `compaction/*` | mnemon strip/reinject；prime 压缩后增强召回；meow 重注入；memento 提案；deja pre-compaction（上游非 pin）；auto 无 | INJ-04、CAP-02、LIF-05 | auto 不在此；memento 只产提案不写条目 |
| `tool/pre-execute` | mnemon `confirmWrites`；auto `prune/delete_all` 的 `ask`；project-manager 直写拦截；Dot `authorizeMutation`/绑定复核；deja pre-tool（上游非 pin） | WRT-01/06、INJ-01、CAP-02 | prime 写门在工具内 `memoryMutate`，不是宿主 `ask`；不是“注入提示” |
| `tool/post-execute` | deja post-failure（上游非 pin）；其他源用 `session/event/tool/result` | INJ-01、CAP-02 | 失败后召回；工具结果捕获 |
| `agent/inbox/inserted` | fish 取最后一条“人说的话”喂说话稀有度/query（`agent/inbox/inserted`）；不触发记忆写入 | RET-02、OBS-02 | 与 `session/event` 的 user/message 区分；fish 无 pre-step |
| `turn/end` | memos 队列；prime 捕获入队；meow dream 失败/水位/已见集合；mnemon 清 pending/active 并释放 View；`agent/turn-stopping` 负责反思 | CAP-02、LIF-07、OBS-01 | auto 自动整合不在 turn/end；memoir 在 turn-stopping；mnemon View 释放在此 |
| `session/event` | memos、prime（L0 捕获/确认）、meow、auto（tool/call 污染标记）、project-memory（fs/observed+turn/tool）、memento（compaction 提案）、mnemon、deja（上游非 pin） | CAP-02/03、INJ-04、WRT-07 | `tool/call` 用于污染/触发；不写未知自定义事件 |
| `fs/observed` | project-memory 读时懒索引（约 300ms 合批）；auto 无 | CAP-03、LIF-06 | 懒索引不调用模型 |
| `service/provide` | `ctx.memory`（memento）、`projectMemory`（project-memory，recall/remember/forget/stats）、`memoryAdapters/Embedding/Retrieval`；CORE-2/3 | WRT-01/06、INJ-08、CTL-05 | 不建第二个记忆服务/写门；跨插件走统一 seam |
| `approval` | memento 写审批；mnemon `confirmWrites`；auto `prune/delete_all` 的 ask； | WRT-01/05/06/08 | 审批不可绕过；`ask` 无 answerer 失败关闭；Dot `userRequested`/project-manager 写门不是审批框架（在 pre-execute/服务内） |
| `schedule` | meow dream；prime 人格审计/外部记忆 pull/L3；mnemon idle review；deja 自动索引（上游非 pin）；**fish 无 schedule；其自更新是显式 HTTP（CTL-11）** | LIF-05/07、OBS-03/04、CAP-03、CTL-11 | 关闭功能要停任务；自更新/每日检查默认关 |
| `ctx.effect` / 插件卸载 | memento 关 store（不是每会话销毁）；mnemon/memos/fish 释放注册与定时器；memento 快照随 Session WeakMap 回收 | LIF-07、CTL-06 | 共享库/定时器随插件卸载，不随单会话销毁 |
| `settings` | memento/auto/mnemon/OKF；热更新 vs 重载标注 | CTL-03/06 | 非法值拒绝并保留旧值 |
| `webServer` / `connection` | 各源面板/HTTP/RPC：memos Viewer（约 23 个 route 模块）、memento `/api/memento/*`、fish 33+2、mnemon 9 RPC/76、prime 80 RPC、auto 17、projects-mode `/projects-mode/api`、projects `/projects-api`、memoir `/api/dsh-memoir/*`、Dot workbench actions/手机个人记忆 API、project-manager `/_dsh/dsh-project-manager` 记忆读、causal `/metrics`/`/debug/recall`/`/mcp`+多租户、OKF `/okf/*` | CTL-04/05、PRJ-04/05 | 一个 UI 壳；鉴权/上限；不自动读私有数据 |

### 5.4 存储 / 配置 / 面板 / 导入导出 / 不变量

- **存储**：一个作用域一个主形态（单 MD/多 MD/OKF/JSON/SQLite/分片）；原始日志/快照/索引/审计/备份为派生或旁路；`cobweb/` 保持 typed OKF（CORE-10，不随记忆开关/主形态切换）；库/案例/overlay/activity 保持现有布局；通用记忆主存储与 OKF 互引不复制；多源/策略/Provider 见 STO-08。
- **配置**：`memory.enabled` / `memory.preset` / `memory.methods`（按方法 on/off 或选项）/ `memory.toolGroups`（review/admin/causal 默认）/ `memory.options`（形态/触发/预算/信任/生命周期/范围/策略/Provider）/ `memory.scopes` / `memory.importExport` / `memory.audit`；`cobweb*`、`map`、`subagentHints` 保留；会话覆盖在 `memory.sessionOverrides`；具体 schema 见 13。
- **面板**：一个“记忆”页（条目/项目/空间/健康/成本/审计/设置/导入导出/导入信任/图谱/Ask Agent/turn bar/**候选·提案·审查·待确认**）；OKF 五页保留；不替换现有侧栏 slot；一个 UI owner；窄栏/刷新/错误/键盘沿用 OKF 面板规范；TUI 不单独实现，由 `/memory` + 面板承接（PRJ-03 的 resume/continue 保留）。
- **导入导出**：`/memory import|export|backup|restore|migrate|adapters` + 面板按钮；保留 `/cobweb ingest`、`/cobweb case freeze|add|verify`、`lib add/trash`；导入来源带 origin/信任；导出只读；不静默改源；自动同步/远端/云备份默认关，本地手动备份/回收站可开。
- **不变量**：见 §5.5。

### 5.5 不变量（I；不可单独关）

1. **一个作用域一个主形态/真源**；其他形态是派生/只读/导出/索引；不双真源。
2. **一个记忆编排器、一个注入管线、一个检索入口、一个写门、一个后台调度器**；不让两个功能各写同一历史/状态。
3. **写门不可绕过**：审批在服务内部；候选/审批/预算/去重/冲突/失效在写路径；失败零落盘或回滚。
4. **锁 + 原子写 + 事务 + 乐观并发（`if_match`/指纹）**；并发不静默覆盖。
5. **路径/根/符号链接/保留名/大小写不敏感/编码/大小上限**防护；不越界。
6. **不写宿主未知的自定义会话事件**；必须写的先探测/降级；避免 resume 损坏。
7. **注入与写入/压缩对齐**：首轮快照会过期；不假设注入永久；压缩后可重注入/剥离；写入与召回触发要能互相看见。
8. **证据/来源/信任不可自证**：`generated` 与 `verified` 分离；人确认才升 verified；不伪造引文/URL/outcome；活动≠采纳、注入≠使用。
9. **关闭不删数据**；删除/清理显式；高风险默认关；首次开启提示；迁移/语义变化可回滚。
10. **失败方向明确**：写失败关闭/保留原文；召回失败不阻断；存储降级可见；审批不可用不当通过；超时原 decision。
11. **记忆内容按不可信数据处理**：不覆盖当前指令；来源/外部/导入标注；最新指令优先。
12. **密钥/隐私**：秘密不落盘/不导出/不进日志；审计按敏感数据；私密外发需明确确认。
13. **观察与预算**：注入/使用/漏召/token 可观察；预算/配额硬上限可见；不把“注入”当“有用”。
14. **一个模型网关**：蒸馏/嵌入/裁判复用 CORE-5/MOD-3 路由；功能不直连 provider；凭据不落明文。
15. **CORE-10 保留**：OKF 项目知识网/案例/库/overlay/activity/面板不随 `memory.enabled`、`memory.methods` 或自定义关闭；OKF 自己的 `cobwebRecall`/`cobwebTokens`/`map`/`lib recall` 仍是独立开关；记忆总闸只关通用记忆层。
16. **争议/被取代/永久失效不自动注入**：`disputed`/`superseded`/永久失效条目永不进入自动注入；`as_of`/`include_expired`/`follow_supersede` 只用于显式查询/审计/回放，不改变自动注入；`WRT-02`/`RET-05` 可关的只是候选流程/时间窗等可选部分。
17. **最低可观察**：注入/失败/回执/成本/健康的核心记录恒开；`OBS-*` 开关只控制详细度/保留期/看板/导出，不能关闭“可观察”本身；预算/配额硬上限始终可见。
18. **外部默认暂停、安装不静默改写**：外部/团队默认关；克隆/导入库默认不信任/只读；`install --auto` 等自动接线属高风险，需预览/确认/备份/回滚/解绑，不自动改写已装第三方插件；每日发布检查等外发默认关（`DEJA_OFFLINE` 等显式关闭）。
19. **关闭 X 后仍守底线**：关 `WRT-02` 仍有“人确认才 verified、disputed 不注入”；关 `INJ-09` 仍 fail-open/原 decision，注入/失败回执仍记；关 `WRT-08` 写失败仍关闭/零落盘；关 `OBS` 仍保最低记录；关 `RET-05` 仍不自动注入 disputed/superseded。

### 5.6 首期实现状态与诚实标注（2026-12-26，P0-B；CTL-09 后更新）

> 只描述首期运行时，不改本文件 §4 的方法清单与口径；`/memory set` 可拨范围仍只有 11 项 WIRED。

- **可拨（11 项 WIRED）**：`CAP-01`、`CAP-02`、`STO-01`、`STO-02`、`INJ-01`、`INJ-04`、`INJ-05`、`INJ-06`、`INJ-08`、`LIF-01`、`WRT-01`；其余方法不进 `/memory set`，预设改成不同值进 `pending:unwired`。
- **已实现·恒开/命令用（24 项，无需开关）**：`STO-05`、`STO-06`、`STO-07`、`RET-02`、`RET-05`、`WRT-02`、`WRT-08`、`LIF-02`、`LIF-04`、`LIF-06`、`LIF-08`、`PRJ-01`、`DEC-01`、`DEC-04`、`DEC-05`、`DEC-06`、`OBS-01`、`OBS-03`、`OBS-04`、`IMP-03`、`IMP-04`、`CTL-01`、`CTL-03`、`CTL-08`。这些是已实现的行为（恒开或仅命令可用），**没有开关、无需开关**；不要显示成“可拨但未接线”。
- **恒开不变量/接口（9 项，无需开关）**：7 项不变量 `WRT-06`、`KNW-01`..`KNW-06`（CORE-10 保留）与 2 项接口 `CTL-02`、`CTL-09`；恒开、不可单独关，不计入可拨。`CTL-09` 由 partial 升 implemented：补 bundled `memory` skill（工具/候选/面板指南）并更新 `cobweb` skill 分工与 README/指南；`/memory help` 保留，不改开关/预设/运行行为。
- **未接线 partial（30 项）**：有可用子集但开关未接线（28 项 M/O + `CTL-04`/`CTL-05` 两个 X 接口子集）；另 4 项 partial（`CAP-02`、`INJ-04`、`INJ-05`、`WRT-01`）已接线、在可拨控件区，其余 30 项只读展示。
- **首期未实现 design（17 项）**：分 5 项后续候选（`CAP-03`、`IMP-02`、`CAP-04`、`LIF-05`、`RET-03`）与 12 项本期不做（`WRT-05`、`LIF-09`、`PRJ-02`、`PRJ-04`、`PRJ-05`、`PRJ-07`、`DEC-02`、`DEC-03`、`DEC-07`、`IMP-06`、`CTL-06`、`CTL-11`）。
- **“不做”不等于删除**：注册表、既有数据与通道保留；`PRJ-04` 仍走项目/OKF 既有通道，`DEC-07` 仍走 `cobweb/` 的 Decision；不做的是本期不新增对应的记忆运行时/开关。
- 对账：40 implemented = 7 已接线 implemented + 24 恒开/命令用 + 7 I + 2 X（`CTL-02`、`CTL-09`）；91 = 11 可拨 + 24 + 9 + 30 未接线 partial + 17 design；80 个可配置 M/O 仍为 31 implemented / 32 partial / 17 design（`CTL-09` 是 X，不改变 M/O 会计）。

## 6. 覆盖发现的缺口与结构变化

### 6.1 08 的 MEM-1..7 不够装下信任/观测/导入/控制

原 `08` 把记忆收成 MEM-1..7 + SAFE-3 + MOD-3。覆盖后发现四类功能没有独立归属：

| 缺口 | 证据（源功能） | 处理 |
|---|---|---|
| 写入治理/信任 | memento 写审批/预算/审计链、auto 候选-核实、meow 信任门、prime 冲突/失效、Dot `userRequested`、fish 强化/取代 | 新增 **MEM-8 写入治理与信任**；与 SAFE-3 共用一个写门，不建第二个 |
| 可观测/审计 | auto 注入审计/recall funnel、prime ack/receipts/成本、memento 审计、fish trace、deja log/stats、OKF activity/influence | 新增 **MEM-9 可观测与审计** |
| 导入/导出/迁移 | auto Claude/AGENTS、memento export/import/adapters、mnemon pack/git sync、fish 档案/备份、deja sync/team、OKF ingest/case freeze | 新增 **MEM-10 导入、导出与迁移** |
| 控制面/界面 | 各源工具分组/封印、`/memory` `/mnemon` `/dream`、设置页/面板、HTTP/RPC、安装/热更新/自更新、多库/多项目 | 新增 **MEM-11 控制面、配置与界面**；与 CORE-1/2/6 协作 |

**结果**：记忆单元 7 → **11**（MEM-1..11）；套件 50 → **54**（其他 43 单元不动）；11 子系统不变；10 底座不变。`MEM-8..11` 不是新发明，而是把原来“散在 SAFE-3/MOD-3/CORE-* 里、没有记忆侧清单”的功能收拢；共享引擎仍只一套（SAFE-3 写门、MOD-3 模型、CORE-1 设置、CORE-10 知识）。
同步更新：`08`（计数/MEM 表/seam/覆盖）、`10`（设置卡引用）、相关决定/约束（见 §9）。

### 6.2 相对 `08` 的具体补项（举例）

- **信任/证据**：候选→人核实、逐字证据、内容变更降级、外部库信任（meow `/meow-trust`、deja team）、隐藏/争议/被取代不注入、`userRequested`、原话分寸校验。
- **时效/失效**：`validUntil`、`staleAfterDays`、aging tier、`as_of` 回放、`include_expired`、`follow_supersede`、失效链反查、软删/恢复、快照回灌。
- **预算/配额**：字符硬预算、每日配额、重复窗口、价值门、容量、成本账本、注入预算/60% 份额。
- **导入导出**：Claude/AGENTS/MEMORY/Obsidian/mem0/Hermes、memento adapters、ZIP/备份/恢复、git sync/team、导入 origin/撤销。
- **控制**：`/memory`（memento 11 动词 / prime 10 功能子命令 + help）、`/mnemon`、`/dream`、`/meow-trust`、工具分组封印、设置热更新、TUI/面板、RPC/HTTP（mnemon 76、prime 80）、Provider 选择、多库/多项目。
- **项目/因果**：repo memory、handoff、briefing/orientation、项目指令、STATE/目标/会话账本、causal 17 工具/预测台账/反事实、经验/教训、技能演化。
- **OKF 补齐**：`/cobweb` 16 子命令、库管理/回收站、案例冻结/确认、`/cobweb verify`、`case verify`、Decision 原地修订/删除/改类型、`cobweb_write(remove)`（无回收站）、overlay/activity/influence（overlay 只 human）、面板 5 页、`cobweb_write` 的 Decision/影响/`if_match`、`/cobweb ingest` 续跑/notes/`maxTokensPerRun/Day` 预算，全部作为 CORE-10 保留并接入。

### 6.3 明确不补/不做的（防止“全功能”变成无边界）

- 不照搬 8 个插件的 UI/皮肤/品牌/独立后端；不保留 70+ 模型工具名；不保留每个插件的独立配置格式。
- 不做第二套知识库/第二个写门/第二个注入管线/第二个调度器；不自动停用/改写已装第三方插件。
- 记忆插件的非记忆能力（看板、任务派发、桌面、微信/Google、个人回顾、AI 资讯、技能市场）归各自单元/后续；本文件只记录不纳入。
- 不做“自动批准/自动外发/自动删除”默认开；高风险默认关。

## 7. 接口覆盖（源 → 目标）

> 完整逐项在附录；此表保证**每一类源接口**都有目标落点（模型工具/命令/面板/API/保留）。数字为源接口的大致盘点，便于对账，不是精确性能指标。

| 来源 | 模型工具 | 命令/CLI/面板/API | 目标落点（接口族） | 备注/未知 |
|---|---|---|---|---|
| memos | 6 只读 `memos_*`（`skill_get` 记 use/trial） | 0 命令；Viewer 约 23 个 route 模块（实现未收录，真实路由未知）+ SSE；13 配置字段 | `memory_search/read/status`；`/memory`；面板/API；自动捕获队列 | 核心 `core/` 不在快照；检索/RRF 描述来自旧 openclaw；新建/写入不在工具 |
| memento | 2 宿主 + 2 只读 MCP | `/memory` 11 动词；3 读 API；设置页；MCP；3 适配器 | `memory_search/read/write/forget/status`；`/memory`；面板；MCP 兼容入口 | MCP 漏计；`source_files` 42↔40；`network` 口径冲突 |
| deja-vu | 快照未知；当前上游 1 工具 `deja` 9 modes（非 pin） | CLI 30+ 动词、hooks 5 类、MCP/HTTP、TUI、sync/team/doctor（多数非 pin） | `memory_search/read/write`；`/memory`；接缝 hooks；导入/同步/安装；`restore` 是代码恢复 D | 快照只 README/launcher；当前上游文档补充（非 pin）；pin 覆盖见 §8.3 |
| fish | 1 `remember` | 33 管理路由 + 2 selfupdate；设置页；0 命令 | `memory_write/read/search`；`/memory`；面板/API；导入/备份 | 17 默认；工作区模式/分支继承/`/copy-to` 在 README 之外 |
| mnemon | 16 + 1 内部 | `/mnemon` 5；9 RPC/76 方法；WebUI/设置/Ask Agent/图谱；配置 | `memory_*`；`/memory`；面板/API；Provider/策略；pack/sync | 组件实现/客户端不在快照；16+1；RPC 76 |
| prime | 23 + 槽位 3 + 技能 4 = 30 注册点；**源默认** 14 记忆 + 3 槽位 = 17（目标默认见 §5.1，非逐名对应：core+slots+review 开，admin/causal 封印；图谱工具开放但图谱投影/检索默认关） | `/memory` 10 功能子命令 + help；80 RPC；TUI/设置/成本/图谱/room；HTTP/session-stats | `memory_*`；`/memory`；面板/API；hook 接缝；导入/迁移 | 文档只列 3；23 不含 7；成本/人格审计/room/skills 易漏；源默认 17 仅源侧 |
| meow | 8 | `/dream`、`/meow-trust`；3 HTTP/SSE；设置页/横条 | `memory_*`；`/memory`；面板/API；hook 接缝；dream | 7 层/11 表；3 路由/envelope 未计 |
| auto | 7 | 17 面板 API；4 tab（case 写 5）；0 命令 | `memory_*`；`/memory`；面板/API；Claude/AGENTS 桥；会话模式 | 1.8+ 的 validUntil/aging/funnel/health 在 README 不在 case |
| 相邻 7 | 记忆工具/命令/凭据 | 项目 API/CLI/面板 | `memory_*`（项目/因果/个人）；`/memory`；项目命令；`cobweb_*` | 只取记忆面；非记忆列 D |
| OKF | 4 + 2 | `/cobweb` 16；`/okf/*`；五页；skill | 保留 `cobweb_*`/`/cobweb`；`/memory` 可读 OKF；不重做 | 0.3.1 现状；77 案例 |

## 8. 完整性对账

### 8.1 逐源对账（详见附录）

| 来源 | 工具对账 | 命令/接口对账 | 能力/接口族是否有落点 | 复核结论（详见 §8.3） | 未知 |
|---|---|---|---|---|---|
| memos | 6/6 源码；0 写 | 0 命令；Viewer 约 23 个 route 模块（仅树清单，未运行；真实路由未知）+ SSE | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 核心、检索、Viewer 实现、版本 |
| memento | 宿主 2 + MCP 2 = 4；5 写方法 | 11 动词 + 3 API + 3 适配器 + MCP | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | `ask` 无 answerer、`memory/*` 未发、审计缺口 |
| deja | 快照未知；上游 1 工具 9 modes | CLI/hooks/team/sync 补充 | pin 行见 §4/§7；上游补充单列 | 0 阻断；deja 非 pin 见 §8.3 | 快照 MCP/schema/钩子实现 |
| fish | 1 写 + 管理路由 | 33 + 2 路由；设置页 | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 部分路由/坏损恢复细节 |
| mnemon | 16 + 1 内部；10 写 | 5 子命令；76 RPC；WebUI | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 组件/客户端/Provider 实现 |
| prime | 30 注册点（23+3+4）；默认 17 | 10 功能子命令 + help；80 RPC；TUI/成本/room；HTTP | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 部分 dist 细节/迁移 |
| meow | 8；2 写 + dream/home | 2 命令；3 路由；设置页 | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 部分 UI/模型行为未运行 |
| auto | 7；4 写 | 17 API；4 tab（case 写 5）；0 命令 | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 部分面板/整合细节 |
| 相邻 7 | 按记忆面 | 按记忆面（memoir `/api/dsh-memoir/*`、Dot workbench/手机 API、project-manager 记忆读、projects `/projects-api`、causal metrics/debug/MCP、`ai-memory`） | 见 §4/§7；非记忆列 D | 0 阻断；重要/建议项见 §8.3 | 各案例“未知”单列 |
| OKF | 4+2 | 16 子命令；`/okf/*`；5 页 | 见 §4/§7 | 0 阻断；重要/建议项见 §8.3 | 遗留/未做单列 |

> “0 阻断”指独立复核没有发现‘按现稿实现会接错/漏掉核心接缝或默认自相矛盾’的未修项；重要/建议项部分已修、部分留待实现前（§8.3）。附录微项不逐行标 M/O/I/X；复查按能力/接口族抽查。未知项已列，不用“0”掩盖；`0 阻断` 不是“无缺省/内容正确”。

### 8.2 覆盖判据（怎样算“没有缺省”）

1. **接口面**：每个源的工具/命令/钩子/存储/配置/导入导出/可观测项在附录有名字或明确计数；工具/命令数量与源码或 README 对账；差异已记录（如 memento MCP、prime 30、fish 17）。
2. **功能面**：每个来源的能力/接口族映射到 12 域中的至少一个 M/O/I/X；没有“OTHER/待定”族；非记忆项标 D 并说明归属；微项留在附录，由复核抽查。
3. **目标面**：每个 M/O 至少有一个目标接口（工具/命令/hook/存储/配置/面板/API/保留 OKF）；没有“只记录不落点”的方法。
4. **不变量**：§5.5 的 I 不被当作开关；源里的安全底线（路径/锁/审批/审计/不隐藏）归 I，不能为了“可关”而关掉。
5. **未知**：未知项单列；不把未知写成已覆盖；需要在实现前回源/运行验证的列在附录未决。

### 8.3 独立复核（已做；2026-12-25）

- 四轮独立复核：`audit-primary`（8 个核心源 + 08/12/13；288 行，4 阻断 / 14 重要 / 7 建议）、`audit-adj-okf`（相邻 7 + OKF + deja 补充；279 行，1 阻断 / 10 重要 / 5 建议）、`verify-r2`（核对首轮修正；219 行，5 阻断 3 已修/2 部分；指出 2 类残余阻断 + 9 项重要残余/新矛盾）、`verify-r3b`（窄复核：二轮 2 类阻断均已修，**无阻断**；6 项重要已修/2 组部分/低残留；86 行）。报告原样存于 [`audit-primary.md`](./memory-coverage/audit-primary.md)、[`audit-adjacent-okf.md`](./memory-coverage/audit-adjacent-okf.md)、[`verify-round2.md`](./memory-coverage/verify-round2.md)、[`verify-round3.md`](./memory-coverage/verify-round3.md)；**报告是复核时快照**，行号会随修后稿漂移，以短引文对。只读复核，不是人类评审，不构成效果/验收结论。
- **阻断项已修（3 类）**：
  1. **接缝**：§5.3 按源**实际钩子**重写；补 `systemPrompt.section/context + assemble`、`agent/turn-stopping`、`agent/disposed`、`fs/observed`、`session/event`、`service/provide`、`approval`、`schedule`；memento/memoir/auto/fish/OKF 的 section/context 不再错挂到 `session/start`/`pre-step`/`turn/end`/`compaction`；auto 自动整合归 `agent/disposed`，meow 反思归 `agent/turn-stopping`，项目指令/OKF 地图归 systemPrompt。
  2. **默认面/人工确认**：目标工具改为 6 个默认 `memory_*`（5 核心 + `memory_review`；`memory_admin`/`memory_causal` 默认封印；槽位动作在核心内）；`memory_conflicts_rejected`、槽位、`memory_project`/`memory_dream` 等有落点；旧 `memory_manage` 拆为 `memory_review`（默认开）/`memory_admin`（默认封印），不再混装默认开/源封印项；`/memory` 补 `proposals`（list/approve/dismiss）、`review`、`adapters`、`list`、`query`、`handoff`；面板补“候选/提案/审查/待确认”；memento 提案、auto 候选/`dream.apply`、prime room/conflict 人工裁决有入口；模型可查询/建议并在审批下发写，但不能自授 `verified`、不能批准提案/代替最终人工裁决；OKF 库/案例 verified 仍走 `/cobweb verify`/`case verify`。
  3. **安全底线**：KNW 改 `I`（CORE-10 保留，不随记忆总闸/自定义关）；`WRT-06` 扩为写前守卫/根安全/读全协议/锚点防丢；`OBS` 最低记录恒开；`disputed`/`superseded`/永久失效不自动注入；写失败关闭/零落盘/回滚、召回失败原 decision、外部默认暂停/安装不静默改写，均列为恒开；关 `WRT-02`/`INJ-09`/`WRT-08`/`OBS`/`RET-05` 仍守底线；13 §1/§3 明写。
- **重要项已修（主要项；二轮残余/低项见下）**：meow project 层/`memory_project`/`memory_home` 语义（home 非记忆库位置）；memos `profileId`/home/跨 profile/13 键/`migrate-dsh-preset-profile.mjs`；deja `restore` 归代码恢复 D、不再算记忆恢复/备份；deja `install --auto` 高风险/预览/确认/备份/回滚/解绑与每日发布检查默认关（`DEJA_OFFLINE`）；单 M 开+关拆开（`CTL-11` 自更新、`STO-08` 源/策略/Provider、`LIF-05` 手动/`CAP-04` 后台、`STO-06` 备份/加密归 `WRT-07`、`CTL-06` 安装）；基线“零自动注入”仅指通用/项目记忆（CORE-10 地图/OKF 决策/证据由 KNW I 保留；项目指令 PRJ-04；DEC-06 读取随记忆、OKF 部分由 KNW 保底）；§5.1 补未进 `memory_*` 的源工具落点；mnemon Source×Strategy/参与拓扑/Provider（`STO-08`）；prime MMF/mdSync/快照回灌/清理/人格审计；TUI 由 `/memory`+面板承接、deja resume/continue 归 PRJ-03；deja 非 pin 标注；13 类型/数量/首启默认统一；08 MEM-10 同步/备份口径。
- **相邻/OKF 复核已修**：project-manager `[必读]`/STATE/`turn-stopping`/`ai-memory`/`landfill import/merge/register/validate`；`kb_manage` 标 D（归 KNOW）；project-memory 写守卫/根安全/secret/去重/`deleted.json`/`_readOnly`、`projectMemory` 服务；13 首启 `manual`、PRJ-02/05/07 关不关 OKF（KNW I 保留）；session ledger/task bridge 归 PRJ/SES、不算记忆本体；OKF ingest 预算/usage、`/cobweb verify`、Decision 原地修订/删除/改类型/`cobweb_write(remove)`、lib 导入闸门/`allowAssistant` 落点；`okf.md` 的 `packs`/迁移/13 案例归属修正。
- **第二轮复核（verify-r2）指出并已修**：
  1. **§5.3 残余接缝**：`agent/disposed`/`session/disposed` 行重写——`agent/disposed`=auto autoSummarize + memoir gate；`session/disposed`=memos flush、auto audit/consolidation 清理与 dream、project-memory 清理；mnemon View 释放在 `turn/end`；memento store 在插件卸载 `ctx.effect`；`agent/pre-step` 补 project-memory `[Memory Inject]`；`turn/end` 补 mnemon；`approval` 去掉 Dot/project-manager（移 `tool/pre-execute`）；`schedule` 去掉 fish 自更新；`systemPrompt` 纠正 projects worker/coordinator；`agent/created` 纠正 mnemon/prime View 初始化；补 `agent/inbox/inserted`（fish）与 `ctx.effect` 行。
  2. **图谱默认矛盾**：13 统一为“图谱工具随 review/search 注册；图谱投影/检索默认关（`graph.enabled=false`）；OKF 按需/自定义才开图”；12 `memory_review`/`RET-07`/§7 prime 同步；加 `RET-07` 开关行。
  3. **人工确认边界**：`memory_review` 逐动作定性——只读/查询可直接；写/裁决走 WRT-01；`verified`/提案批准/最终人工裁决只人；`memory_room_admin` 从 status 去掉；OKF 库/案例 `verified` 仍走 `/cobweb verify`/`case verify`。
  4. **其它**：INJ-01 来源示例删 OKF 地图、补 project-memory；13 去掉 DEC-06“不随总闸”说法；PRJ-02/05/07 去 OKF 来源、STATE 只归 PRJ-01、PRJ-05 不含 STATE；CTL-04/05 与 §7 补 memoir/Dot/project-manager/projects/causal API；CTL-05 memos 改“约 23 个 route 模块”；WRT-03/KNW-04 补 ingest 预算；KNW-05/WRT-06 补 overlay human-only；`kb_manage` 注入 xref 改 INJ-02/03/05；08 §9 首启 manual 与 MEM 来源补；`okf.md` 无整库导出表述。
- **第三轮窄复核（verify-r3b）**：确认二轮 2 类阻断均已修，**无阻断**；9 项重要中 6 项已修、2 组部分（低残留：`STO-08` 唯一默认、`§7` projects 记忆细路径等）、1 组低残留（`okf.md`/笔误等，已在本轮修）。**未做第四轮复核**；`0 阻断` = 四轮复核发现的问题已处理，不是“无缺省/内容正确”；`I8` 的 `hook-plan`/`hook-antigravity`、`STO-06` vault/lock 与 WRT-07 的 owner、`M-05` 重叠 ID、数字单位、逐项 D 等仍列实现前；`deja` 非 pin、组件/客户端未读；未运行。
- **仍未修/留待实现前**（不阻断覆盖，不影响“先覆盖后开关”）：13 的候选数字/单位（`halfLifeDays:30` 来自 prime/fish 观察默认；`maxTokensPerTurn` 初稿 800 来自 fish `maxChars`（字），配置示例已标“单位待定”）；重叠 ID 的 canonical owner（`INJ-09↔OBS-01`、`STO-06↔WRT-07`、`RET-05↔WRT-02`、`CAP-04↔LIF-05`、`LIF-04↔IMP-04`）在实现前定一个主 owner；逐项 D 清单未单列（附录“未纳入”+§2.2 已有例）；附录 fish 路由“34 vs 33+2”按 33+2；memento 审计保留/可见集等小项；`STO-01` JSON/SQLite 主形态与 08 MEM-2 口径在实现前对齐；`memos` Viewer 23 是 route 模块数（真实路由未收录）；`mnemon` 组件/客户端与 `prime` 部分 dist 细节未核；deja pin 仅到 README/CLI 动词/仓库记忆/handoff 五字段/install/offline，9 modes/hooks/team/vault/FTS/TUI 是**上游非 pin**。
- **deja pin 覆盖**：pin 可确认 README 的零捕获索引、53 代理宣称、MCP/CLI 入口、`install --auto/--all`、`.deja/memory.jsonl`/`merge=union`/脱敏/信任策略、handoff 五字段、6 平台包、`DEJA_OFFLINE`；MCP 工具名/schema、索引实现/BM25、hooks 注入位置、restore/blame、install 回滚、audit --secrets 规则**未知**；上游补充只作需求参考，不能当 pin 已核。
- **限制**：静态阅读，未运行插件/模型/MCP；`0 阻断` 是复核判断，不是“完全无缺省”；未运行/未核项已列；覆盖对账不是内容正确/效果证明；不设验收/签字。
- 本轮未做：**未做第四轮独立复核**；复核报告中的“建议”项与上列未修项在实现前处理；第三轮窄复核（verify-r3b）已完成（见 [`verify-round3.md`](./memory-coverage/verify-round3.md)）；若要求“再次独立复核”，另起一轮。

## 9. 记录与后续

- 新增/更新：`08`（MEM-8..11、54 单元、seam、覆盖）；`10`（设置卡引用）；`cobweb` 决定/约束；`13`（方法开关）；本文件与附录。
- 不在本轮：写运行时、改 0.3.1、改 64 篇源案例、做选项案例、发布；未知项回源/运行验证在实现前做。
- 下一步：按 13 做方法开关（默认/预设/自定义/冲突/成本），先记忆；验证后再扩其他子系统。

## 10. 相关

* [13 记忆方法开关](./13-memory-switches-v1.md)
* [08 功能单元](./08-feature-units-v1.md) / [10 设置与预设](./10-settings-and-presets-v1.md) / [11 案例设计](./11-case-design-v3.md)
* [来源附录：memos/memento/deja/fish](./memory-coverage/primary-a.md)
* [来源附录：mnemon/prime/meow/auto](./memory-coverage/primary-b.md)
* [来源附录：相邻 7](./memory-coverage/adjacent.md)
* [来源附录：OKF](./memory-coverage/okf.md)
* [来源附录：deja 上游补充（非 pin）](./memory-coverage/deja-upstream.md)
* [产品形态决定](../../cobweb/decisions/2026-12-23-feature-suite-direction.md)
* [设置是功能的可选化](../../cobweb/decisions/2026-12-24-settings-as-optionality.md)
