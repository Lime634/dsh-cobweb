# 64 个插件 → 一个统一套件：功能单元清单（v1.1，设计稿）

> 状态：设计稿；2026-12-26 仅记忆首期切片落地（见 [14](./14-memory-first-slice.md)），其余单元/开关/设置仍是设计；没有改发布仓库。  
> 依据：64 个 DSH 插件案例（8 类 × 8，2026-12-23 快照）；案例是 AI 静态蒸馏，未核实，只作参考，不是验证。  
> 目标形态：一个插件、一份 Tweakeroo 式的功能清单；每个功能可独立开关、可选做法；不安装 64 个插件，不依赖、不复制上游代码；功能按单元自己重写，实现方式可借鉴现有插件/案例。  
> 规模：**11 个子系统、54 个功能单元、10 个共享底座**（2026-12-24 记忆覆盖后，原 50 + MEM-8..11；其余 43 单元不变）；64/64 插件有主归属（见第 8 节）。  
> 读法：功能单元是“用户可开关的能力”；像多包拆分、同源路由、原子写、锁、备份、能力探测、降级这些工程做法归入共享底座或实现约束，不单独当功能开关，但对应能力都算在内。  
> **2026-12-24 补充（记忆覆盖后）**：记忆深挖后发现原 MEM-1..7 装不下写入治理/信任、可观测/审计、导入/导出/迁移、控制面/界面；新增 **MEM-8..11**（与 SAFE-3/MOD-3/CORE-1/2/6 共用，不建第二套引擎），记忆单元 7→11，套件 50→54。逐方法/接口覆盖见 [12 记忆覆盖](./12-memory-coverage-v1.md)，方法开关见 [13 记忆开关](./13-memory-switches-v1.md)。  
> **设置是功能的可选化**。每个单元不只是“开/关 + 一个模式”，而是能力开关 + 多个可选项 + 若干默认预设 + 自定义组合；本表的“模式 / 合并”只是可选项的简写，不是最终设置。设置模型见 [10-settings-and-presets-v1.md](./10-settings-and-presets-v1.md)；案例设计改为“选项案例”，见 [11-case-design-v3.md](./11-case-design-v3.md)。

## 1. 共享底座

底座不是用户功能项（除了 CORE-1），但它们决定 54 个单元能不能装在一个插件里而不互相打架。

| ID | 底座 | 作用 | 主要使用方 |
|---|---|---|---|
| CORE-1 | 功能清单与设置 | 功能注册、能力开关、可选项、默认预设、自定义/导入导出、依赖/冲突/成本提示、profile、设置页；Tweakeroo 式入口 | 所有单元 |
| CORE-2 | 宿主桥 | 宿主服务注入、事件/投影、工具/命令/提示词、审批、存储、webServer/connection、子代理、客户端注入；统一会话/上下文管线 | 所有单元 |
| CORE-3 | 状态、存储、事务 | 会话/项目/全局作用域；快照、修订/锁、原子写、备份、运行记录、导入导出、迁移 | MEM、PRJ、SES、WS、SAFE、MOD |
| CORE-4 | 守卫、审批与信任机制 | 统一执行前/写入前管线：策略、approval answerer、写门、证据/信任状态、审计 | SAFE、MEM、PRJ、KNOW、WS |
| CORE-5 | 模型网关 | 角色/路由/降级、视觉、judge、辅助模型、限流、预算、用量；所有模型调用走一个口 | MOD、CTX、MEM、SAFE |
| CORE-6 | UI 壳 | 设置/功能清单页、侧栏、右栏、浮层、工作台页面、通知、主题、客户端 bundle；slot 归属 | WS、KNOW、ACC、DESK |
| CORE-7 | 调度、队列与后台任务 | 后台 worker、任务队列、定时/延迟、重试、租约、回执、清理 | MEM-5、PRJ-3、AUTO、SAFE |
| CORE-8 | 接入、身份与凭据 | 本地/远程/设备/IM 的身份、能力协商、权限档位、密钥存储、配对、审计 | ACC、PRJ-6、MOD、CORE-4 |
| CORE-9 | 工作区边界 | 会话 cwd、根白名单、路径守卫、符号链接、沙箱、读写通道；文件写入的唯一权威 | WS、KNOW、PRJ、MEM、SAFE |
| CORE-10 | 知识网、决策与案例（现有 cobweb） | 项目知识网、Decision/影响/依据、案例库、`cobweb_find/show/write/check`、`/cobweb` 面板；功能清单的“为什么/来源”层 | 所有单元；功能清单；现有 0.3.1 保留 |

CORE-10 不来自 64 个案例，是现有 `dsh-cobweb` 0.3.1 的保留能力：它不当作第 51 个功能单元，而是作为所有功能条目的“理由/来源”层；新功能清单回答“有什么、开哪个”，现有 cobweb 面板回答“为什么做、来自哪些案例/决定、和谁冲突”。

## 1.5 设置：功能 = 能力 × 可选项 × 预设（2026-12-24 补）

**设置不是功能清单旁边的参数页，而是功能本身的可选化。** 一个功能单元不是“一个开关 + 一个固定做法”，而是四层：

| 层 | 作用 | 例子（记忆） |
|---|---|---|
| 能力开关 | 这个单元开不开；关掉保留数据 | 记忆捕获/召回；是否启用自动捕获；是否启用自动注入 |
| 可选项 | 同一维度有不同做法；互斥或按维度组合 | 什么时候写（轮首/要求/轮末/事件/后台）；写成什么（OKF 图/单文件/多文件）；什么时候召回（首轮/每轮命中/显式/工具/压缩后）；推还是拉；预算；信任 |
| 默认预设 | 若干命名的完整组合；首次启用选一个，可克隆 | 兼容轻量、平衡、OKF 按需、全量高召回 |
| 自定义 + profile | 从预设改任意维度；profile 选哪些单元/默认预设 | 自定义“单文件 + 每轮注入 + 压缩后重注入”；profile 轻量/标准/全开 |

- **默认是起点，不是唯一答案**：可以有多个默认预设；首次选择、之后可换；默认预设不写死成代码里的“唯一流程”。
- **同一维度要拆开**：存储形态、召回方式、注入方式、触发时机、预算、信任、范围、生命周期、失败方向、可观测，不能揉成一个“模式”。
- **选项必须说代价**：换形式/换触发就换效果与成本；没有实测就写 unknown，不编数字。
- **一个作用域一个主形态/真源**：其他形式是派生/导出/索引，不双真源；一个注入管线、一个检索入口。
- **高风险默认关；关掉不删数据**；改选项若涉及迁移/语义变化，要提示并可回滚。
- **每个单元实现前补一张“设置卡”**：支持哪些维度、当前值、默认预设、冲突/成本、失败方向；现在本表只列到“模式/合并”这一层。

记忆的完整设置卡、候选预设、推送/拉取与“压缩后忘记/模型不找”的处理，见 [10-settings-and-presets-v1.md](./10-settings-and-presets-v1.md)；为什么这样改、案例怎么跟着改，见 [11-case-design-v3.md](./11-case-design-v3.md)。

## 2. 功能单元

### 2.1 记忆 MEM

> 合并原则：8 个记忆插件不再各跑一套，而是**一个记忆编排器**：捕获、存储、检索、注入、整理各有可选项；`causal-memory` 作为决策/因果 provider；写入和信任走 SAFE-3。记忆和项目/笔记共享底座，但各自的数据范围分开。  
> **形态不是锁死的**：OKF 图、单个完整 Markdown、多个带标题 Markdown 都可选；**Markdown 是共同底座**（OKF 也是 Markdown + frontmatter），OKF frontmatter 是可选的渐进元数据（来源/范围/信任/有效期/替代/refs），裸 Markdown / Claude 的 `CLAUDE.md`、`MEMORY.md` / `AGENTS.md` / Obsidian 都兼容；原始事件、缓存、检索索引用 JSONL/SQLite/向量，是旁路/派生，不是第二套记忆真相；项目知识网 `cobweb/` 仍是 typed OKF。  
> **设置是可选化**：写入（触发/内容/形态/策略）、召回（触发/检索/注入/节奏）、信任、范围、生命周期、失败/可观测都是可组合维度；下表“模式 / 合并”只是简写，默认预设与自定义见 [10-settings-and-presets-v1.md](./10-settings-and-presets-v1.md)；记忆形态决定见 [记忆形态](../../cobweb/decisions/2026-12-23-memory-okf-form.md)。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| MEM-1 | 捕获与导入 | memos、deja-vu、dsh-fish-memory、meow-memory、dsh-auto-memory、dsh-prime-memory、dsh-memoir、dsh-project-memory | 自动捕获（轮首捕获用户话 / 轮末队列 / 事件触发）；显式要求；会话日志索引（零捕获）；手动工具；后台蒸馏；项目文档/代码懒索引；旧记忆导入。**触发、内容、形态均可选**；捕获/蒸馏落点是 Markdown 条目（可带 OKF frontmatter）；原始会话留日志 | 宿主 sessions/events、fs；MOD-3；CORE-7 | R、FR、GLB | 只由记忆编排器执行；不允许多个捕获管道重复写入；导入单独标记来源；不把每轮原文逐条变 Markdown/OKF |
| MEM-2 | 存储与数据形态 | deja-vu、dsh-mnemon、dsh-fish-memory、meow-memory、dsh-auto-memory、dsh-memento、dsh-memoir、dsh-project-memory | **形态可选**：OKF 图 / 单个完整 Markdown / 多个带标题 Markdown；Markdown 为共同底座；frontmatter 可选（OKF 元数据：类型/来源/范围/信任/有效期/替代/refs）；裸 Markdown 当 raw source；JSONL/JSON/SQLite/分片是原始日志、交换或派生索引/缓存（或显式 backend，可导出 MD）；每会话 / 每项目 / 全局 / 仓库是 store 作用域；兼容 Claude/AGENTS/MEMORY/Obsidian；导入导出保留纯 MD | 宿主 fs/storage；CORE-3；CORE-9；CORE-10 | FR、FW、GLB | **每个作用域只有一个主形态/真源**；其他形态是派生/导出/索引；SQLite/JSON 只能是索引/日志或显式 backend（可导出 MD）；不双真源；切换主形态要迁移/回滚走 CORE-3；`cobweb/` 另保持 typed OKF |
| MEM-3 | 检索与排序 | memos、deja-vu、dsh-mnemon、dsh-fish-memory、meow-memory、dsh-memento、dsh-prime-memory、dsh-memoir、dsh-project-memory | 词法/BM25/instr；向量/混合/RRF；Top-K/段落/引用；证据门槛/稀有度/时间衰减；绝对截止 + fail-open；常驻/按需；预算；索引由 Markdown/OKF 主形态派生、可重建 | 宿主 tools/context；MOD-3；CORE-3 | R、GLB（外部 embedding 时加 NET） | 一个检索入口；query 预算和注入预算共享；不各自维护检索索引；索引不是第二套真源 |
| MEM-4 | 注入与可见面 | memos、dsh-mnemon、dsh-fish-memory、meow-memory、dsh-auto-memory、dsh-memento、dsh-prime-memory、dsh-memoir、dsh-projects-mode、DSH Dot、dsh-project-memory、dsh-project-manager、OKF | **推送/拉取/混合可选**：系统提示段/context；带来源消息；pre-step 原位替换；首轮冻结快照；逐消息关键词；按需工具/只给地图/索引；**压缩后重注入、未调用回退可选**；去重/确认；父子继承；注入条目带 OKF ref | 宿主 systemPrompt/pre-step/tools；CORE-5 | R、W、GLB | 只走一个注入管线；与 CTX-2/CTX-3 共享会话写入管线；固定提示与易变内容分通道；**首轮注入不是唯一机制**；与写入触发/压缩策略对齐 |
| MEM-5 | 整理、衰减与生命周期 | dsh-mnemon、meow-memory、dsh-auto-memory、dsh-prime-memory、dsh-memoir | 后台蒸馏/睡眠；时间衰减/降权；冻结快照；归档/清理；热替换；导入/审计；删除 vs 只降权；**整理触发/失败策略/保留方式可选**；状态/有效期/替代写回 Markdown frontmatter（有则写；裸 MD 用旁路/索引），原始日志/快照另存 | 宿主 schedule、llm；CORE-7；MOD-3 | R、FW、GLB（模型经 CORE-5） | 每个工作区一个后台 runner；不在读取路径同步跑重活；冻结与注入要排队；**整理不改变主形态** |
| MEM-6 | 项目 / 共享 / 交接记忆 | deja-vu、dsh-memoir、dsh-project-memory、dsh-project-manager、DSH Dot、dsh-projects、dsh-projects-mode、OKF | 项目共享记忆；按节索引；Hot Memory；STATE.md；项目指令；仓库共享；handoff 记录；归档/备份；只读共享；项目/共享条目形态可选（Markdown 为共同底座，可带 OKF 元数据），回链 cobweb 决策/案例/理论 | 宿主 project/session、fs；CORE-3；CORE-10；git 可选 | R、FR、FW、GLB（git/远端加 EX/NET） | 与 PRJ-1/2 共用项目状态；一个项目一套记忆布局；共享/只读要标来源 |
| MEM-7 | 决策 / 因果记忆 | causal-memory、OKF（Decision/影响/证据） | decision→outcome 边；因果查询；软替代；工具/提示；预测/反事实；Decision/outcome 以可选形态的 Markdown 记录（可带 OKF 元数据），因果图/检索索引派生，可重建 | 宿主 tools/systemPrompt/storage；CORE-3；CORE-10 | R、W、GLB | 作为 MEM-2/3 的决策/因果 provider；不做第二个通用记忆库；注入仍走 MEM-4 |
| MEM-8 | 写入治理与信任 | memos、memento、deja-vu、fish、mnemon、prime、meow、auto、Dot、project-manager、causal | 写入策略（直接/审批/候选/关闭，按来源/作用域覆盖）；候选→人核实；证据引文/内容变更降级；硬预算/配额/限流；去重/合并/冲突/替代；外部/团队信任；写前守卫/唯一入口；脱敏/加密；权限/只读/失败方向。**配置记忆侧的写策略；共享 SAFE-3 写门，不建第二个门** | SAFE-3/CORE-4；CORE-3/9；宿主 approval/storage | R、W、FR、FW、SEC、GLB | 与 SAFE-3 共用引擎；审批不可绕过；`writePolicy`/候选/预算/冲突是记忆设置选项；`cobweb/` 写入仍走 `cobweb_write` 校验/锁/事务 |
| MEM-9 | 可观测与审计 | auto、prime、memento、fish、memos、meow、mnemon、deja、OKF | 注入审计/回执/ack；读取/命中/漏召/成本；健康/诊断/降级；审计/日志/历史查询；反馈/模式/状态可见；只记录不自动上报（除非 用户显式） | 宿主 storage/logger；CORE-3；MEM-4/5；SAFE-3 审计 | R、GLB | 不把注入当使用；不把审计当时效证明；项目地图注入当前未记（OKF 缺口）；关闭不影响记忆读写 |
| MEM-10 | 导入、导出与迁移 | auto、memento、mnemon、fish、deja、OKF、project-memory、memoir、project-manager、projects | Claude/AGENTS/MEMORY/Obsidian/mem0/Hermes/Markdown/JSON 导入；旧档案/文档/会话日志；导出/投影；备份/恢复/回收；schema 迁移/修复/重建；跨机器/团队同步；导入 origin/撤销/调度 | CORE-3；CORE-9；MOD-3；宿主 fs/network（显式） | FR、FW、NET、GLB（同步加 SEC/git） | 导入带 origin/信任；导出只读；自动同步/远端/云备份默认关（本地手动备份/回收站可开，需确认）；不改写源；凭据不导出；迁移可回滚 |
| MEM-11 | 记忆控制面、配置与界面 | 全部记忆源 + OKF | 工具面/分组/封印；`/memory` 与各旧命令；配置/模式/会话覆盖；面板/设置/图谱/Ask Agent/turn bar；HTTP/RPC/管理 API；安装/接入/热更新/自更新；多库/多项目/命名空间/本地化；预设/自定义/profile；技能/指南/文档；权限/安全/认证 | CORE-1/2/6；宿主 tools/commands/webServer/connection/settings/skills | R、W、FR、FW、UI、SEC（安装/同步加 NET） | 一个 UI 壳/一个工具面/一个设置入口；旧命令保留别名一版；未实现的方法不显示为可开；自更新默认关 |

### 2.2 项目与协作 PRJ

> 合并原则：`projects`、`project-manager`、`project-kanban`、`DSH Dot`、`projects-mode` 不再各建一套项目/任务/记忆；**一个项目注册表、一套任务/日程、一个派发门、一个收件箱**。项目记忆交给 MEM-6。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| PRJ-1 | 项目模型、指令与绑定 | dsh-projects、dsh-project-manager、dsh-projects-mode | 项目定义/状态；单 JSON vs SQLite；指令；自动归属（最长路径前缀/手动优先）；项目设置；工作区绑定 | 宿主 workspace/session、fs；CORE-3/9 | R、FR、FW、GLB | 一个项目一个模型/存储；看板、收件箱、worker 都是它的视图；项目 MCP 配置归 SAFE-5 |
| PRJ-2 | 任务、看板与日程 | dsh-projects、dsh-project-kanban、dsh-project-manager | 任务/状态/依赖；看板/列表/日程；手动/自动；验收；页面/工具；按工作区或项目 | 宿主 UI/存储、schedule；CORE-6/7 | R、GLB、UI | 与 PRJ-1 共用状态；不并存多套看板；派发走 PRJ-3 |
| PRJ-3 | 协调者 / Worker 编排 | dsh-projects | 协调者只拆/派/复核；worker 独立上下文；shared workspace vs worktree；并发/审批/依赖门；worker 提示+记忆索引；结果回写 | 宿主 subagents/agents/sessions、模型；CORE-7；MEM-6 | R、W、ORC、GLB（worker 的 EX/FW 另由能力授予） | 每个项目只有一个协调者/派发门；高权限，默认关闭；与 PRJ-4/5 共享子代理与工作区资源 |
| PRJ-4 | 候选比较与采用 | dsh-agent-compare | 2–4 个候选；独立会话+工作副本；内容哈希验收；运行记录；采用/撤销/重试；回注主对话 | 宿主 subagents/sessions/worktree、git；SES-3；CORE-3 | R、W、ORC、FR、FW、GLB、EX | 复用 SES-3 的 fork；只有一个采用链/run 记录；候选互不污染；高权限 |
| PRJ-5 | 会话交接与自续期 | ai4ai | 交接意图写日志；pre-step 安全点；compact vs restart；generation；新会话 spawn；携带任务材料 | 宿主 sessions/agents/compaction；SES-1/2；CTX-2 | R、W、ORC、GLB | 与 SES-1/2/3、CTX-2 共用历史/压缩权威；一个 handoff 机制；避免与压缩器互相改写 |
| PRJ-6 | 项目伴随 / 收件箱 | DSH Dot | 单一工具/动作枚举；把一件事接进项目；记住；带回原对话；跨设备/渠道；授权门控 | PRJ-1/2、MEM-6、ACC-4；CORE-8 | R、W、GLB、NET、SEC | 与 PRJ-2 共用项目状态；入口幂等；外部渠道走 ACC-4，不另建通道 |

### 2.3 知识与阅读 KNOW

> 合并原则：记忆是“agent 给自己用的”，知识是“人写的/读的资料”；两者共享存储/检索底座，但编辑、阅读、外部账号的体验分开。Vault、阅读、文献、工作台各自成单元，不再各起一套文件/预览/账号层。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| KNOW-1 | 便签、草稿与便签墙 | dsh-sticky-note、dsh-notewall | Markdown 目录 + 草稿指针；单 JSON + rev 便签墙；自动保存；标签/归档/过期；模型工具；墙 UI；定时投递（AUTO-2） | 宿主 fs/storage、UI；CORE-3/6 | FR、FW、GLB、UI | 每个工作区一套便签存储；两种后端是模式，不并存；通知/投递走 AUTO-2 |
| KNOW-2 | 本地 Vault / 笔记库 | dsh-obsidian、dsh-legal-workbench | 本地 Vault 真源；路径守卫；按 agent 工作区裁剪可见性；读写/搜索；可选桌面 CLI；备份/乐观并发；SOP/术语/资料库 | 宿主 fs/workspace；CORE-9；可选 EX | FR、FW、GLB | 与 WS-2 共用文件边界；一个 Vault 根一个 owner；路径守卫唯一；CLI 只是可选增强 |
| KNOW-3 | 阅读器与标注 | dsh-reader | PDF/EPUB/Word 浏览器解析；宿主阅读窗口；内容指纹；划词/概念卡/标注；分段；5 份备份；只读工具 | 浏览器、宿主 store、fs；CORE-6 | FR、FW、GLB、UI | 与 KNOW-2/4 共用资料库；一个阅读状态/窗口；写回走版本/备份 |
| KNOW-4 | 外部文献 / 账号库 | dsh-weread、dsh-zotero-local | Zotero 本地 API（读免密钥、写需授权）；微信读书宿主代理/账号快照/修订号；全文缓存；Top-K 段落；启动探测只告警 | 网络、凭据、宿主；CORE-8 | NET、SEC、GLB | 一个服务一个账号适配器；凭据留宿主，不进浏览器/日志；外部失败保留旧快照 |
| KNOW-5 | 资料 / 纸面工作台 | dsh-legal-workbench、dsh-plugin-control-your-schedule | 同源 iframe/srcdoc；右栏/浮层；快照/资产/字体；版本化备份；SOP/术语/录音；纸面图片与提示词；写前临时文件/rename | 宿主 webServer/fs/UI；CORE-6/9 | FR、FW、GLB、UI | 与 WS-4 共用工作台壳；每个工作区一个页面状态；资产按 id 回收 |

### 2.4 上下文 CTX

> 合并原则：`billion-context`、`live-compact`、`sieve` 不再同时改请求/历史；**一个会话只允许一个 active 压缩策略**，其他作为可切换模式；观察、压缩、发送前补全各管一段。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| CTX-1 | 上下文用量与时间线 | dsh-context | 以宿主 token 投影为唯一事实源；pressure/breakdown；按请求的时间线；缓存；五个入口共享模型；只读；可选提示前后缀 | 宿主 contextProjection/投影、session；CORE-6 | R、UI（可选 W） | 与 CTX-2/MOD-4 不各自算 token；观察不等于压缩；只读为主 |
| CTX-2 | 压缩 / 折叠 | billion-context、dsh-live-compact、dsh-sieve | 本地小切；可逆分层代理；规则先保底 + 独立裁判；宿主原版压缩回退；spill 归档；前缀缓存约束；切点不回头；失败保留原文 | 宿主请求路径/上下文、fs；MOD-3；CORE-2 | R、W、FW（代理/外部 judge 加 NET） | 一个会话一个 active 策略；与宿主压缩器二选一或明确让位；不能与另一个压缩器同时跑；与 MEM-4/CTX-3 共享写入管线 |
| CTX-3 | 发送前意图补全 | wish-specializer | 独立优化模型；三条建议；按会话注入 systemPrompt.context；原话不改；L0 只记录 / L2 显式开启；状态自存 | MOD-3；宿主 systemPrompt；CORE-5 | R、W、NET、GLB | 一个补全器；不自动改写原话；自动发送默认关闭；与 CTX-2 的注入顺序由管线决定 |

### 2.5 会话与历史 SES

> 合并原则：回退、检查点、画布/分叉、会话生命周期共用一个“历史权威”；`rewind` 和 `checkpoint` 是两种模式，`talk-map`、`synapse`、`checkpoint`、`agent-compare` 共用一个 fork 机制。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| SES-1 | 会话回退 | dsh-rewind-plugin | 追加空标记 + 原生 replace 可见历史；只跟踪被编辑工具碰过的文件；消息边界检查点；UI 可让位；不删日志 | 宿主 sessions/events、fs；UI；CORE-2 | R、W、FW | 与 SES-2/CTX-2/PRJ-5 共用一个历史管线；同会话只能有一个回退机制；可逆性/不可逆性要明确 |
| SES-2 | 检查点与恢复 | dsh-checkpoint-rewind | 工作区/配置/会话三态；git/copy provider；守护检查点；确认→文件→配置→fork；部分成功可解释；捕获点/边界 | 宿主 sessions/fs/config/storage、git；CORE-3/9 | R、W、FR、FW、GLB、EX | 一个检查点/恢复权威；与 SES-1/3、PRJ-4 的 fork 共用；不覆盖整个工作区时说明边界 |
| SES-3 | 会话画布、摘要与分叉 | dsh-synapse、dsh-talk-map | 画布卡片；只存预览/索引；正文按页回读；摘要；injection-spawn（注入摘要提示）；强制护栏；存储域 | 宿主 sessions/events/storage、模型；CORE-3/6 | R、W、GLB、NET、UI | 与 PRJ-4/5、SES-2 共用一个 fork；摘要失败保留旧摘要；不同时保留多份正文副本 |
| SES-4 | 会话生命周期 | dsh-sessions-manager | 软删除/回收站/墓碑；彻底删除；跨工作区移动（官方优先、备份+搬运）；活跃写排队；归档；能力守卫 | 宿主 sessions/storage/fs；CORE-3 | R、W、FW、GLB | 一个生命周期权威；与宿主归档对齐；未知/失败按非空处理；不抢单写者锁 |

### 2.6 工作区与界面 WS

> 合并原则：一个 UI 壳、一个侧栏 owner、一个主题；`better-sidebar` 的扩展点、`better-workspace` 的分组、`workspace-explorer` 的文件树、`worktable`、`drawai`、`office` 都是同一壳里的页签/页面/面板，不各自替换 slot。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| WS-1 | 侧栏 / 扩展页 | dsh-better-sidebar | 宿主路由 + 页面半体；统一准入；五个扩展点；内置页签 + 外部插件；按会话命名空间；先 provide 再挂载 | 宿主 webServer/connection/client；CORE-2/6 | UI、FR、FW、R | 一个侧栏 owner；WS-2/3/4 通过扩展点挂入；不重复替换 sidebar 座位 |
| WS-2 | 文件树、读写与搜索 | dsh-workspace-explorer | 平台 workspaceFiles 读 + 自有 Remote 写/搜索；根白名单；符号链接/大小/版本冲突；预览；本轮改动 | 宿主 workspaceFiles/fs/connection；CORE-9 | FR、FW、UI、R | 一个文件树/写入面；与 KNOW-2/3、WS-5/6 共用路径守卫与版本；不各建写入旁路 |
| WS-3 | 工作区分组与预设 | dsh-better-workspace | 显式分组 + 磁盘树；分组/成员宿主持久化；折叠在客户端；presets 覆盖表；低优先级接管侧栏座位；不声明官方独占子洞 | 宿主 workspace/sidebar/storage；CORE-2/6 | UI、GLB、FW、FR | 一个分组模型；与 WS-1 共用侧栏；不抢官方子座位；不修改磁盘结构 |
| WS-4 | 工作台 | dsh-worktable | 浏览器持有项目/布局/绑定；宿主直挂路由；文件/Git/写盘/终端/网页预览；每请求 connection.admit；临时只读目录令牌 | 宿主 webServer/connection/fs/terminal；CORE-6/9 | R、FR、FW、EX、NET、UI、GLB | 每个工作区一个工作台状态；与 WS-1/2 共用壳；高风险（EX/NET），默认关闭 |
| WS-5 | 画布 / 图表 | dsh-drawai | `.drawai` 原生 JSON + `.drawio` 兼容胶囊；工作区文件为真源；内容指纹乐观锁；UI 与模型同一写路径；按所有权定点写回；运行时技能 | 宿主 fs/tools；CORE-9 | FR、FW、UI | 与 WS-2 共用路径/版本；一个写者；只改自己的单元，保留其余字节 |
| WS-6 | Office 文档 | dsh-office-tools | Word/Excel/PPT 读写；自带 OOXML+ZIP 引擎；纯 ASCII STORE 经 fs 通道；读 STORE/DEFLATE；二进制部件拒绝；PPT 图片外链；工具组可关 | 宿主 fs/tools；CORE-9 | FR、FW、UI | 与 WS-2/5 共用路径/版本；一个文件写者；不引运行时依赖 |
| WS-7 | 主题与外观 | dsh-claude-style、dsh-wallpaper-engine | 宿主配置 + 客户端呈现；品牌/外观/字体/用量路由；壁纸/玻璃/字体/媒体桥；多包行；启动自检；teardown 交接；单路由失败不拖垮 | 宿主 webServer/client/settings/fs；CORE-6 | UI、FR、FW、GLB | 一个主题/外观；不覆盖功能页；与 DESK-2 浮层、WS-1 侧栏协调；多包是打包/实现方式 |

### 2.7 桌面与系统 DESK

> 合并原则：`computer-use-win`、`windows-mcp`、`momasiku-dsh-pilot` 是同一桌面控制器的不同后端/模式，不各起一套权限与风险闸门；`pet`、`dafeiyu` 是同一类桌面浮层/伴侣，不各占一套宿主/页面/Helper 通道。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| DESK-1 | 电脑操控与桌面自动化 | dsh-computer-use-win、dsh-windows-mcp、momasiku-dsh-pilot | 原生工具（UIA/截图/输入/OCR/CDP）；官方 MCP 桥/载具包；常驻 PowerShell worker；按会话授权/继承；风险确认；fail-closed；不确定不重放；坐标契约 | 宿主 tools/MCP/sessions；OS/Windows；helper/PowerShell；CORE-8 | OS、EX、R（CDP/远端加 NET） | 每会话一个控制器；后端是模式，同一时刻只选一个；高权限默认关闭；与 SAFE-5 共用 MCP 接入；平台适配 |
| DESK-2 | 桌面伴侣 / 浮层 | dsh-pet、dsh-dafeiyu | 宿主/页面/桌面 Helper 三半体；透明窗/浮层；订阅会话事件折叠状态；带版本协议；动态 import 降级；Helper 自退 | Electron/原生 helper、客户端、宿主 events；CORE-6 | OS、R、UI | 一个伴侣 provider；与 WS-7 主题、ACC-5 通知协调；Helper 进程/端口独立；默认关闭 |

### 2.8 接入与渠道 ACC

> 合并原则：远程工作区、远程宿主、移动端、IM、通知共用一层身份/凭据/能力协商/审计，但接入方式各自是独立单元；IM 和通知是渠道适配器，不是各建一套消息/审批系统。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| ACC-1 | 远程工作区 | dsh-remote | SSH 主机目录投影成本地镜像；会话 cwd 绑定；远程工具面 rw_*；本地原生写入拒绝；工具边界沙箱；三方同步；host key | SSH/网络、fs、git；CORE-8/9 | REM、NET、FR、FW、EX、SEC | 每会话一个远程绑定；与宿主工作区/工具可见性联动；高权限默认关闭 |
| ACC-2 | 远程宿主 / 会话控制 | Agents Anywhere、ds-harness-remote | 出站对等宿主；本机 Bridge 暴露会话/审批/输入；能力协商；命名空间；分页游标；checkpoint 增量；operationId 回执 | 网络/Relay/Connector、宿主 sessions/approval、凭据；CORE-8 | REM、NET、R、W、SEC、ORC | 一个远程访问/身份层；会话暴露与宿主对等是模式；审批回原请求；高权限默认关闭 |
| ACC-3 | 移动端接入 | dsh-mobile-plugin | 稳定外壳 + 可换代实现；设备凭据；配对；权限档位；窄接口；E2EE；逐路由守卫；失败关闭 | 宿主 webServer/client、网络、凭据；CORE-6/8 | REM、NET、R、W、FR、SEC、ORC | 一个移动接入层；与 ACC-2/4 共用身份/审计；高权限默认关闭 |
| ACC-4 | IM 渠道与身份 | dsh-im | 多 IM 渠道；会话↔对话/机器人/群/话题映射；绑定事件；投递回执；群历史；渠道独立故障隔离；密钥边界 | 外部 IM API、网络、凭据、宿主 sessions；CORE-8 | NET、SEC、R、W、GLB | 一个身份映射；渠道是 adapter；与 ACC-5 通知/PRJ-6 收件箱共用投递；高权限默认关闭 |
| ACC-5 | 通知与唤醒 | dsh-notify-me | 页面/宿主双半体；浏览器/原生/外部通道；审批/提问/完成通知；在线租约去重；宿主兜底默认关闭；回原审批；凭据独立 | 浏览器/原生通知、宿主 approval、外部网关；CORE-6/8 | ORC、R、NET、SEC、UI | 一个通知路由；渠道能力探测；审批按钮回原请求；与 ACC-4（IM）和 DESK-2（浮层）选路，不并发乱发 |

### 2.9 自动化与交付 AUTO

> 合并原则：下载队列、定时/延迟投递共用 CORE-7 的任务/调度；不自己起定时器；通知走 ACC-5；后台记忆整理走 MEM-5。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| AUTO-1 | 持久下载 / 任务队列 | dsh-dl-server | enqueue/status/wait 两段式；按目标去重；per-record 持久化；所有会话可见、owner 可改；aria2 可选加速；断点/镜像/请求头；坏记录跳过 | 网络、fs、storage、aria2 可选；CORE-7/8 | NET、FR、FW、EX、GLB | 一个下载队列/所有者语义；与项目 worker 队列分开；高权限/外部网络默认关闭 |
| AUTO-2 | 定时与延迟投递 | dsh-notewall、dsh-plugin-control-your-schedule、brooks-lint（跨功能） | 复用宿主 schedule；缺失时降级立即发送/不排程；便签/提示词/报告延迟投递；不自己造定时器 | 宿主 schedule、通知；CORE-7；ACC-5 | GLB、UI（外部投递加 NET） | 一个调度/投递入口；与 ACC-5 通知路由、CORE-7 队列共用；不各起 setInterval |

### 2.10 防护与审查 SAFE

> 合并原则：`permission-rules` 和 `cc-safety-net` 是一个**执行前守卫**的两种策略（规则链/语义分析/网络策略）；`auto-review` 是审批链上的 AI answerer；`brooks-lint` 是审查方法/技能；写门/信任状态是跨功能策略。它们共用 CORE-4 的一个管线，但策略可分开配。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| SAFE-1 | 执行前守卫 | dsh-permission-rules、cc-safety-net | 有序 allow/deny/ask 规则链；语义解析命令/文件访问；shell 网络策略/本地代理；项目级策略；未覆盖率自检；审计；fail-closed/safe default | 宿主 pre/post-execute、approval、网络；CORE-4 | R、NET、ORC、GLB | 一个执行前管线；规则/语义/网络是阶段/策略；一个最终裁决；与 SAFE-2 串行，不并行裁决；高权限默认关闭 |
| SAFE-2 | 审批与 AI 审查 | dsh-auto-review | human/ai/never 策略；answerer 认领；只读审查子代理；本机非生成式后端；失败关闭；callId 审计；有界只读工具面 | 宿主 approval/subagents、模型/本地后端；CORE-5 | ORC、R、NET、SEC | 一个请求一个 answerer/最终裁决；认领漏斗；与 SAFE-1 串行、与 ACC-5 通知配合；自动 AI 审批默认关闭 |
| SAFE-3 | 信任、证据与写门（跨功能） | dsh-memento、dsh-fish-memory、dsh-auto-memory、dsh-notewall、dsh-project-manager、DSH Dot | 候选/已核实/人确认；写审批门；证据门槛；来源角色；争议/被取代不注入；隔离；撤销；同意门控 | CORE-4；宿主 approval/storage；CORE-3 | R、W、ORC、GLB | 一个信任/写门引擎，各存储各自配策略；与 MEM-4/5、KNOW、PRJ 共用；避免重复审批；高权限写默认需确认 |
| SAFE-4 | 审查方法与评分 | brooks-lint | 七个审查技能 + 共享框架；确定性脚本算分/校验；证据先于评分；unassessed/skipped 三态；报告/交付 | 宿主 skills、脚本、fs；CORE-2/7 | FR、EX、GLB | 与 SAFE-2（审批）、CTX-2（裁判）分角色；不重复 judge；审查方法作为数据可更新；依赖脚本执行 |
| SAFE-5 | MCP / 工具接入与可见性 | dsh-project-mcp-manager | 复用官方 MCP client；项目根配置发现；多层来源合并；按会话原始项目隔离；工具 allow/deny；热重载；竞态 fail-closed；CLI/面板 | 宿主 MCP client/tools/sessions/watcher；CORE-2/8 | FR、EX、NET、SEC、ORC、GLB | 一个 MCP/工具注册与可见性来源；与 SAFE-1 守卫、DESK-1 桌面桥配合；工具列表与派发同时生效；高权限默认关闭 |

### 2.11 模型与费用 MOD

> 合并原则：`our-free-model`、`modlens`、`cost-meter` 和所有“辅助模型/裁判”共用一个模型网关：一个 provider 接口、一个角色表、一个用量观察者；功能不各自直连 provider，也不各自包 `llm/stream`。

| ID | 功能单元 | 来源（主） | 模式 / 合并 | 依赖 | 权限 | 互斥 / 备注 |
|---|---|---|---|---|---|---|
| MOD-1 | 模型路由与降级 | dsh-our-free-model | 结构化 provider 适配器；可用/地区受限路由；combo 虚拟清单；能力分层待命；失败开放收口；响应形状嗅探；凭据 | 宿主 llm、网络、凭据；CORE-5 | NET、SEC | 一个模型网关/路由；功能不直连；与 MOD-3/4 共用一次出站；高权限（外部凭据）默认关闭 |
| MOD-2 | 视觉桥接 | modlens | 原生 tool + 合成 vision provider 两条路径；宿主判定是否接管粘贴；能力三重门槛；共享证据缓存；引擎复用需同意 | 宿主 tools/llm/client、模型；CORE-5 | NET、SEC、UI | 与 MOD-1 共用路由；一个视觉路径；粘贴接管由宿主/配置决定；不绕过 SAFE 的权限 |
| MOD-3 | 辅助模型角色 / 裁判（跨功能） | wish-specializer、dsh-sieve、dsh-auto-review、memos、dsh-prime-memory、dsh-memoir、dsh-agent-compare、dsh-our-free-model | 记忆蒸馏/嵌入；意图优化；上下文裁判；审查子代理；本机非生成式；每角色 provider/model/预算；同步/异步；失败回退 | CORE-5；宿主 llm；CORE-7 | R、NET、SEC、GLB | 一个角色注册表；各功能按角色调用；不各自维护路由/预算；与 MOD-4 共用用量；高权限默认关闭 |
| MOD-4 | 用量与费用 | dsh-cost-meter | 包 llm/stream 观察；指纹窗口去重；API/Plan 双轨；价格版本/币种快照；延迟幂等回填；账本；凭据引用 | 宿主 llm/stream、storage、凭据、价格源；CORE-5 | SEC、NET、GLB | 一个用量观察者；功能不得重复包流；与 MOD-1/3 共用；价格/凭据不落明文 |

## 3. 哪些合并成模式，哪些保持独立

**合并成同一子系统/模式的：**

| 原来 | 收到哪里 | 说明 |
|---|---|---|
| 8 个记忆插件 + 7 个相邻提供者 + OKF | MEM-1..11 + SAFE-3 + MOD-3 + CORE-10 | 一个记忆编排器；捕获/存储/检索/注入/整理/治理/观测/导入/控制各有模式；不并行多套记忆；逐方法覆盖见 12，开关见 13 |
| permission-rules + cc-safety-net | SAFE-1 | 一个执行前守卫；规则链/语义/网络策略可组合，最终一个裁决 |
| billion-context + live-compact + sieve | CTX-2 | 一个压缩策略槽；一个会话只选一种；其他作为可切换模式 |
| rewind-plugin + checkpoint-rewind | SES-1 / SES-2 | 会话回退、工作区/配置/会话检查点是同一历史/恢复家族的模式；共用一个历史权威 |
| talk-map + synapse + checkpoint fork + agent-compare | SES-3 / PRJ-4 | 共用一个 fork 机制；画布、摘要、候选、检查点各自在上层 |
| projects + project-manager + project-kanban + DSH Dot + projects-mode | PRJ-1/2/3/6 + MEM-6 | 一个项目注册表/状态；看板、协调者、收件箱、项目记忆都是它的视图 |
| computer-use-win + windows-mcp + momasiku-dsh-pilot | DESK-1 | 一个桌面控制器；原生/MCP/常驻 worker 是后端模式；共用权限/风险闸门 |
| our-free-model + modlens + cost-meter + 各种 judge | MOD-1/2/3/4 + CORE-5 | 一个模型网关；路由、视觉、角色、费用是模块；不各自出站 |
| claude-style + wallpaper-engine | WS-7 | 一个主题/外观；host 配置 + client 呈现；多包是打包方式 |
| sticky-note + notewall | KNOW-1 | 一个便签子系统；Markdown 目录 / 单 JSON 是存储模式 |
| obsidian + legal-workbench + reader + zotero + weread | KNOW-2/3/4/5 | 资料层共享路径/账号/阅读/工作台，但编辑、阅读、文献、工作台是独立单元 |

**保持独立、但仍共用底座的：**

- AUTO-1 下载队列、SES-4 会话生命周期、SAFE-4 审查方法、ACC-3 移动端、ACC-4 IM、ACC-5 通知、DESK-2 桌面伴侣、KNOW-3 阅读器、KNOW-4 外部账号、MOD-4 费用账本。
- 独立不等于不共享：都走 CORE 的存储/身份/模型/守卫/UI；只是它们的用户意图和失败方式不同，不该硬并成模式。

## 4. 共享 seam：冲突与让位规则

原则：**一个共享面只有一个 owner/管线；其他功能是它的阶段、模式或 adapter；不能让两个功能各自写同一份历史/状态。**

| 共享面 | 参与的单元 | 规则 |
|---|---|---|
| 会话写入与历史 | MEM-4、CTX-2、CTX-3、SES-1/2/3、PRJ-4/5、SAFE-2 | 由 CORE-2/4 的统一会话管线排阶段；同一时刻只有一个活跃的改写/压缩/回退/分叉机制；注入带来源/标签；审批只决定，不直接写历史 |
| 上下文请求路径 | CTX-1/2/3、MOD-3 | CTX-2 一个活跃压缩策略；与宿主压缩器二选一或明确让位；CTX-3 只追加带标签建议，不改原话；模型请求走一个代理/网关 |
| 记忆 | MEM-1..11、SAFE-3 | 一个记忆编排器；每个作用域一个主存储；`causal-memory` 作为决策/因果 provider；写入过 SAFE-3（MEM-8 配置策略，不建第二个门）；注入只走 MEM-4；MEM-9 只观察；MEM-10 只导入导出/迁移；MEM-11 只做控制面；OKF 仍为 CORE-10 知识/决策层 |
| 项目与任务 | PRJ-1..6 | 一个项目注册表/存储；看板、收件箱、协调者、记忆索引都是同一状态的视图；一个派发门；一个采用/run 记录 |
| 侧栏/页面/主题 | WS-1..7、KNOW-5、DESK-2 | 一个 UI 壳、一个侧栏 owner、一个主题；其他通过页签/扩展点/浮层挂入；不替换同一 slot；Helper 窗口单独算 |
| 模型与费用 | MOD-1..4、CORE-5 | 一个模型网关；一个角色注册表；一个用量观察者；功能不直连 provider、不重复包流；重试/降级/预算统一 |
| 接入/身份/凭据 | ACC-1..5、CORE-8 | 一个身份/凭据/能力层；渠道是 adapter；远程/移动/IM 共用权限和审计；通知路由唯一；审批按钮回原请求 |
| 执行前守卫/审批/写门 | SAFE-1/2/3、CORE-4 | 一个 pre-execute/写入前管线；规则/语义/网络是阶段；一个最终裁决；answerer 链只有一个生效；失败关闭；写门复用 |
| 桌面控制 | DESK-1 | 每会话一个控制器；MCP/原生/pilot 是后端模式；同一时刻只选一个；会话级授权；风险闸门；动作不重放 |
| 文件写 | CORE-3/9、WS-2/5/6、KNOW-1/2/3、PRJ-4、MEM-2/6 | 所有写经路径守卫、根白名单、版本/锁、备份；一个文件一个当前写者；画布/Office/笔记不各建旁路 |
| 调度/后台 | CORE-7、MEM-5、PRJ-3、AUTO-1/2 | 一个队列/调度器；任务有 owner/状态/回执/幂等；不各自 setInterval；关闭功能要能停/清理 |
| 通知/唤醒 | ACC-4/5、DESK-2 | 一个通知路由；按能力选通道；去重/租约；审批操作回原审批；默认兜底关闭 |
| MCP/工具接入 | SAFE-5、CORE-2、DESK-1 | 一个工具注册/可见性来源；MCP 接入、项目隔离、桌面 bridge 共用；可见性与守卫同时生效；未知竞态 fail-closed |
| 功能清单/开关 | CORE-1 | 一个 registry；依赖/冲突/默认值/权限提示；高风险默认关闭；关闭不删数据；变更可回滚 |
| 知识/理由层 | CORE-10、CORE-1 | 现有 cobweb 是唯一的知识/决策/案例层；功能条目挂来源案例/决定；不另建第二套知识库 |

## 5. 权限与默认策略

**权限码（功能表里用）：**

| 码 | 含义 |
|---|---|
| R | 读会话/上下文 |
| W | 写/改会话（注入、回退、分叉、写回） |
| FR / FW | 读 / 写工作区文件 |
| EX | 执行命令/进程/终端 |
| NET | 网络/外部服务 |
| SEC | 读/写凭据、密钥 |
| OS | 桌面/系统控制（屏幕、输入、窗口、桌面 helper） |
| REM | 远程/设备接入 |
| ORC | 子代理/派发/审批 |
| GLB | 跨会话/全局/长期状态 |
| UI | 界面/主题/侧栏/工作台 |

**默认策略建议：**

- 含 `OS`、`REM`、`SEC`、`ORC`，或会“自动发送/自动审批/自动捕获/外部账号/远程写入”的单元，**默认关闭**；首次开启要提示权限和风险。
- 本地只读、本地项目/笔记、纯 UI 等低风险单元可默认开；具体由 profile/预设决定；**首次启用可让用户选预设**，不是静默选一个。
- **默认预设不是唯一答案**：一个单元有多个预设（如记忆的兼容轻量/平衡/OKF 按需/全量高召回）；可克隆为自定义；预设的适用/代价要显示。
- “全部功能” = 全部可用、可开，不等于全部同时开；高风险功能必须有独立开关和确认。
- 一个功能关闭后，已存数据不丢；重新开启可继续；要删数据走显式清理。
- 组合冲突在功能清单里提示（例如两个压缩策略、两个侧栏 owner），不能静默二选一；**同一作用域不能有两个主形态/真源**。
- 选项变更若涉及数据迁移/语义变化（例如换主形态、换检索/信任策略），要显示影响、可回滚；不能静默改。
- 每个单元的设置卡要列出“代价/失败条件/未知项”；没有实测不写“更强/更准”。

## 6. 外部依赖与打包边界

- **不依赖 64 个上游插件**；也不复制它们的代码。它们提供功能、约束、理由和**实现方式**的参考；具体实现按我们的契约重写，实现方式可以借鉴（看源码、学做法，不原样移植）。
- 但有些能力天然依赖外部系统或平台，无法“纯本地”：
  - **OS/桌面**：Desktop helper、Electron/透明窗、Windows/PowerShell、MCP 桥（DESK-1/2、ACC-5）；
  - **网络/远程**：SSH、P2P/Relay、移动设备、IM 平台（ACC-1..4）；
  - **外部账号/文献**：Zotero 本地 API、微信读书 API（KNOW-4）；
  - **模型/下载**：模型 provider、价格源、aria2、Git（MOD、AUTO-1、SES-2、PRJ-4）。
- 打包建议：一个主插件 + 可选的**平台 helper/适配器包**（桌面、远程、IM、移动等）；这些仍由同一份功能清单开关控制，但不是主包硬依赖。主包不装 64 个上游。
- 数据库/文件：默认优先“可读文件真源 + 派生索引”，还是“SQLite 主存”，是一个待拍板项；两种都有案例，但不应同时作为同一作用域的真源。

## 7. Tweakeroo 式功能清单长什么样

每个功能单元对应一个条目，字段建议：

`ID / 名称 / 分组 / 一句话 / 来源案例 / 状态（关、开、实验）/ 能力开关 / 可选项（维度→当前值）/ 当前预设 / 可切预设 / 默认值 / 依赖 / 权限 / 冲突 / 代价与失败提示 / 关闭后数据怎么留 / 为什么做（案例或决定）`

- 清单按 11 个子系统分组；可搜索、可切 profile；启用依赖时自动提示；互斥选项只能选一个；高风险条目在首次开启时弹出权限说明。
- **设置卡**：每个条目能展开“维度 → 可选项 → 当前值 → 代价/失败条件”；复杂单元（记忆、上下文、安全、接入、桌面等）不能只给一个模式下拉。
- **预设**：条目上能选预设/克隆为自定义；显示该预设的适用场景、预算/代价、已知未知；**预设不是唯一值**。
- 每个条目能点回**来源案例**和对应的**决定/理由**；选项/预设能点回**选项案例**（见 [11](./11-case-design-v3.md)）；功能清单不是散功能，而是 cobweb 知识网的一个入口。
- “全开”可以是 profile，但不是默认；外部服务/高风险功能要单独确认。

## 8. 64/64 覆盖

### 记忆（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| memos | MEM-1, MEM-3, MEM-4 | MEM-2, MEM-5, MOD-3 |
| deja-vu | MEM-1, MEM-2, MEM-3, MEM-6 | PRJ-5, SAFE-3 |
| dsh-mnemon | MEM-2, MEM-3, MEM-4, MEM-5 | MEM-1, SAFE-3, MOD-3 |
| dsh-fish-memory | MEM-1, MEM-2, MEM-3, MEM-4 | MEM-5, SAFE-3 |
| meow-memory | MEM-1, MEM-2, MEM-3, MEM-4, MEM-5 | SAFE-3, MOD-3 |
| dsh-auto-memory | MEM-1, MEM-2, MEM-4, MEM-5 | MEM-3, SAFE-3 |
| dsh-memento | MEM-2, MEM-3, MEM-4 | MEM-1, MEM-5, SAFE-3 |
| dsh-prime-memory | MEM-1, MEM-3, MEM-4, MEM-5 | MEM-2, MOD-3 |

> **MEM-8..11 是记忆横切单元**：8 个记忆源 + 7 个相邻提供者都用到（写入治理/观测/导入/控制面），不在每行重复；逐方法/接口映射见 [12](./12-memory-coverage-v1.md)。上表列的是各插件对 MEM-1..7 的主/次归属；相邻 7 与 OKF 的落点以 12 §4/§7/§8.1 为准（已补主要来源，未逐插件重排）。

### 工程管理（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-memoir | MEM-1, MEM-2, MEM-3, MEM-4, MEM-5, MEM-6 | MOD-3 |
| dsh-project-memory | MEM-1, MEM-2, MEM-3, MEM-6 | PRJ-1, PRJ-2 |
| dsh-projects | PRJ-1, PRJ-2, PRJ-3 | PRJ-6, MEM-6 |
| dsh-project-mcp-manager | SAFE-5 | PRJ-1, CORE-2 |
| dsh-project-kanban | PRJ-2 | WS-4 |
| dsh-project-manager | PRJ-1, PRJ-2, MEM-6 | MEM-4, SAFE-3 |
| DSH Dot | PRJ-6, MEM-6 | ACC-4, PRJ-1, PRJ-2 |
| dsh-projects-mode | PRJ-1, MEM-4 | MEM-2, MEM-6, CTX-2 |

### 笔记（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-weread | KNOW-4 | KNOW-3, CORE-8 |
| dsh-obsidian | KNOW-2 | WS-2, CORE-9 |
| dsh-sticky-note | KNOW-1 | AUTO-2 |
| dsh-notewall | KNOW-1 | AUTO-2, SAFE-3 |
| dsh-zotero-local | KNOW-4 | KNOW-3, CORE-8 |
| dsh-legal-workbench | KNOW-2, KNOW-5 | SAFE-1, CORE-9 |
| dsh-plugin-control-your-schedule | KNOW-5 | AUTO-2, WS-4 |
| dsh-reader | KNOW-3 | KNOW-2 |

### 上下文（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| billion-context | CTX-2 | CORE-2 |
| dsh-context | CTX-1 | MOD-4 |
| dsh-agent-compare | PRJ-4 | SES-3, PRJ-3, MOD-3 |
| dsh-live-compact | CTX-2 | CORE-2 |
| wish-specializer | CTX-3 | MOD-3 |
| ai4ai | PRJ-5 | SES-1, CTX-2 |
| dsh-sieve | CTX-2 | MOD-3 |
| causal-memory | MEM-7 | MEM-2, MEM-3, SAFE-3 |

### 会话（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-synapse | SES-3 | CORE-3 |
| dsh-cost-meter | MOD-4 | CORE-5, CORE-8 |
| dsh-mobile-plugin | ACC-3 | CORE-8, CORE-6 |
| dsh-rewind-plugin | SES-1 | SES-2, CORE-2 |
| dsh-auto-review | SAFE-2 | MOD-3, ACC-5 |
| dsh-sessions-manager | SES-4 | CORE-3 |
| dsh-checkpoint-rewind | SES-2 | SES-3, SES-1, CORE-3 |
| dsh-talk-map | SES-3 | MOD-3, MEM-4 |

### 工作区（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-better-sidebar | WS-1 | WS-3, CORE-2 |
| dsh-drawai | WS-5 | WS-2, SAFE-3 |
| dsh-worktable | WS-4 | WS-1, ACC-2 |
| dsh-remote | ACC-1 | WS-2, SAFE-1 |
| dsh-permission-rules | SAFE-1 | CORE-4, SAFE-3 |
| dsh-workspace-explorer | WS-2 | WS-1, CORE-9 |
| dsh-better-workspace | WS-3 | WS-1 |
| dsh-office-tools | WS-6 | CORE-9 |

### 桌面（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-pet | DESK-2 | WS-7, ACC-5 |
| agents-anywhere | ACC-2 | CORE-8, PRJ-5 |
| dsh-windows-mcp | DESK-1 | SAFE-5, CORE-8 |
| dsh-computer-use-win | DESK-1 | SAFE-5 |
| dsh-claude-style | WS-7 | CORE-6, MOD-4 |
| dsh-dafeiyu | DESK-2 | ACC-5 |
| dsh-notify-me | ACC-5 | SAFE-2, DESK-2 |
| momasiku-dsh-pilot | DESK-1 | CORE-7 |

### 其他（8）

| 插件 | 主功能单元 | 次功能单元 |
|---|---|---|
| dsh-our-free-model | MOD-1 | CORE-5, MOD-3 |
| ds-harness-remote | ACC-2 | CORE-8 |
| modlens | MOD-2 | MOD-1 |
| brooks-lint | SAFE-4 | CORE-2, AUTO-2 |
| dsh-dl-server | AUTO-1 | CORE-7, CORE-8 |
| cc-safety-net | SAFE-1 | CORE-4, SAFE-3 |
| dsh-wallpaper-engine | WS-7 | CORE-6 |
| dsh-im | ACC-4 | CORE-8, ACC-5 |

## 9. 待拍板

1. **记忆首启/预设**：已定首启 `manual`、`平衡` 仅推荐高亮、允许“暂不启用”（见 [13](./13-memory-switches-v1.md) §3/§11）；仍待实测的是预设命名/高亮位置/预算数字；多预设的适用/代价见 [10](./10-settings-and-presets-v1.md)。
2. **默认层级与 profile**：全局默认 → profile → 项目 → 会话，谁覆盖谁；哪些本地功能默认开、高风险默认关；“轻量/标准/全开”是否够；全开是否只是 profile。
3. **主形态**：由预设决定主形态，还是允许单文件/OKF 同时存在（一个真源 + 派生视图）；切换形态的迁移/回滚；不要让同一作用域双真源。
4. **打包**：一个主包 + 可选平台 helper/适配器；还是所有能力进一个包？前者更现实，也更接近 Tweakeroo 的“一个入口、按需启用”。
5. **上下文归属**：CTX-2 与宿主压缩器谁优先；默认是否启用压缩；`sieve` 的裁判模型放哪个角色；压缩后记忆重注入/剥离瞬态的边界。
6. **项目/任务存储**：单 JSON 还是 SQLite；看板/项目/记忆是否共用一个库；工作区/项目/会话的 key 规则。
7. **外部适配器**：IM 渠道、微信读书、Zotero、远程/移动、下载，哪些自己按功能重写（可借鉴实现方式）、哪些做 adapter、哪些先不做；需要单独清单。
8. **选项案例**：先做哪几个记忆选项案例（建议召回触发/形态/注入节奏），再扩到别的子系统；见 [11](./11-case-design-v3.md)。
9. **“全部功能”的覆盖**：每个单元的模式/子功能算不算一个功能点；需要逐项列“必须有/可选/以后做”。记忆已按 12 展开到方法/接口；其他单元仍待同法展开；54 个单元仍不能当完整规格。
10. **功能清单与 cobweb 知识**：每个功能条目是否必须挂来源案例/决定/理由；改功能/改预设时是否要更新对应记录。

## 10. 这份清单的边界

- 它把 64 个插件的**主能力**收进 54 个单元（记忆覆盖后 +4），64/64 有主归属；记忆已另做 12/13 的方法/接口级覆盖；其他大单元（桌面 25 个工具、IM 多渠、Office 多格式等）的细节仍需要各自的子清单，不能靠这张表当完整规格。
- 它基于 64 个**AI 静态蒸馏案例**，没有运行、没有作者核实；功能范围和模式可能有遗漏或误读；真要实现前，必须回到原始源码/真实使用核对。
- 它没有定优先级和工期；这是清单，不是排期。
- **设置/预设/选项案例尚未落代码**：本表只到单元和简写模式；设置卡、预设、选项案例是 2026-12-24 的设计补充，不是已实现行为；“每个单元都支持所有可选项”也不成立，需逐项定。
- 它没有修改项目 `cobweb/` 现有 0.3.1 行为、插件代码或发布仓库；本轮只更新了设计文档与项目决定/约束。
