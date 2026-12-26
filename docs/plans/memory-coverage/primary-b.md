# 记忆插件 B 组：功能与对外接口逐项抽取（mnemon / prime / meow / auto-memory）

> 任务：task-27（inv-b）。只读来源：`/home/lime/okf-lib/cases/{c-89bda20dcd,c-d1718171f7,c-eba864ccb9,c-fb47bd647c}` 的 `case.md` 与 `assets/src`（README + 源码）。本文件为 scratch 抽取，不改项目/知识库。
> 证据记法：`case aN` = 该案例 `case.md` frontmatter 的 anchors；`index.js:行-行`、`tools/index.js:行` 等 = `assets/src/` 下源文件（默认相对各插件 `assets/src`）。`envelope` / `checks` 指 `case.md` frontmatter。
> 区分：**观察到的默认**（源码/README 原文）与 **建议/推断** 明确标注；无法从快照验证的一律写「未知」。

## 0. 计数核对总表（先给结论，明细见各插件 §2/§3/§10）

| 插件 | envelope 声称 | 源码/README 实际 | 结论 |
|---|---|---|---|
| **dsh-mnemon** | tools 16、write 10、commands 1、sources 4、strategies 5、providers 9、capabilities 15、budget 65536/16/16/16 | `MEMORY_TOOLS` 16（4 read + 2 inspect + 10 write）；`/mnemon` 1 命令 5 子命令；cordis 4 source/5 strategy/9 provider；contracts 15 capability；budget 65536/16/16/16 + maxEvidenceCharacters 16384 | **全部对上**；另发现 16 之外还有内部工具 `mnemon_subagent_result`（见 §2 差异） |
| **dsh-prime-memory** | 文档 3、源码 23 defineTool、write 5、commands 1、modes 4、默认值 8 项 | `tools/index.js` 23 个（+ `slots.js` 3 个 + `skills.js` 4 个 = 30 个注册点）；5 个显式写工具；`/memory` 1 命令 10 个功能子命令 + `help`/`?`（共 11 个动词）；modes 4；默认值逐项可核 | **23 对上但口径不完整**：23 不含槽位 3 件与技能 4 件；5 个写工具中 4 个在默认封印的 `legacy` 组；README 只列 3 个；命令子命令数远多于 envelope 暗示 |
| **meow-memory** | tools 8、write 2、commands 2、7 层/11 表、默认 5 项 | 源码 8 工具（7 个经 `registerMemoryTools` + `memory_dream` 单独注册）；2 写 + `memory_dream` + `memory_home` 改全局目录；2 命令；7 层 + 4 辅助表 = 11；默认逐项可核 | **对上**；README 文档索引「七个工具」过期（正文表格也 8 行）；另发现 3 条 HTTP/SSE 路由未入 envelope |
| **dsh-auto-memory** | tools 7、write 4、commands 0、types 4、statuses 4、defaults 6 项 | 7 工具；4 写（write/delete/prune/delete_all）；0 命令；4 类型；4 状态；Config 8 字段、运行时可改 5 字段 | **对上**；README 一处只列 5 个工具、roadmap 写「four tools」；面板 API 实测 17 条（envelope 未计数）；client tab 键与 case 正文所述不一致 |

---

# 1. dsh-mnemon（c-89bda20dcd，v0.5.60，commit ffee3d72）

## 1.1 范围与角色

- **角色**：DSH 的**组合式上下文/记忆框架**（primary memory 层）。把"运行时记忆 / 项目文档 / 记忆空间（Provider）/ 技能"拆成可插拔 **Source**，由 **Strategy** 决定本轮常驻/可搜/给哪些工具与预算，**Core** 校验成一个绑定当前 turn 的**不可变 View**；宿主负责 pin 与工具授权（`case a2`、README.md:116-124）。
- **源码可见性：partial（host/契约全，组件实现缺）**。快照含主包 host：`lib/index.js`（20670 行，含 config/tools/commands/guidance/RPC/lifecycle/pack/sync/skills 编排）、`lib/compaction.js`、`lib/contracts.js`、`lib/snapshot-compaction-*.js`、`lib/runtime-*.js`、`lib/strategy-configuration-*.js`、`lib/definitions-*.js`、`lib/extension-sdk.js`、`bin/repair-legacy-session.mjs`、`lib/types/**`、`cordis.patch.yml`、README/SECURITY。
  - **缺**：4 个 Source、5 个 Strategy、9 个 Provider 的实现包（`package.json` 仅声明依赖：`dsh-mnemon-source-runtime@0.5.28`、`-documents@0.6.8`、`-memory-spaces@0.5.37`、`-skills@0.5.21`、5 个 `dsh-mnemon-strategy-*`、9 个 `dsh-mnemon-provider-*`）；`lib/client.js` 与 `locale/` 目录未在快照（`package.json` 声明了 `./client` 与 `dsh.client`，但 `lib/` 下无 client.js）→ **WebUI/客户端实现不可见**，只能依据 README、类型声明（`lib/types/src/client/**`）与 RPC 端点反推。
- **依赖/注入**：`inject = ["tools","settings","commands","agents","subagents"]`；`provide = ["mnemonMemory"]`；Web 侧再 `ctx.inject(["connection","webServer"])`（index.js:20492-20500, 20642）。不修改 engine/agent-loop（case 正文）。
- **契约**：`COMPOSABLE_MEMORY_API_VERSION="dsh-mnemon/v1"`、`MEMORY_PLUGIN_API_VERSION="dsh-mnemon/plugin/v1"`；`MEMORY_SOURCE_MODES=["eager","routed"]`；`MEMORY_VIEW_EXTENSION_SLOTS=["selection","projection","capture"]`；`MEMORY_STRATEGY_WORKFLOWS=["idle-review","runtime-capacity"]`（contracts.js:1-46）。

## 1.2 模型工具（16 个 `mnemon_*`，按 `MEMORY_TOOLS`；源码 `lib/index.js:36-143`，类型 `lib/types/src/host/memory-tools.d.ts`）

> 机制：16 个名字是**统一的模型工具面**；实际参数与"这轮能否用"由当前 View 的 routes/actionOffers 与 Source 贡献决定（`registerTools` 按 committed contributions 动态注册/反注册，index.js:18195-18226；`mnemon_view_route/action` 只能执行当前 View 提供的 exact id，index.js:18308-18396）。工具描述内嵌大量使用纪律（见"关键行为"列）。

| 名称 | 读/写/管理/查询 | 作用与关键行为 | 证据 |
|---|---|---|---|
| `mnemon_view_route` | 读（View 路由） | 执行当前 View 的**一个精确 Route id**；Host 绑定隐藏 ReadGrant、执行 call/result/字符预算并返回 Evidence；参数 `routeId`+`input`；未提供 id 会被拒绝并提示正确 id/命名工具 | index.js:18308-18350; case a7 |
| `mnemon_view_action` | 写（View 动作） | 执行当前 View 的**一个精确 ActionOffer id**；Host 在调用时**重查写策略与权限**，返回 mutation Receipt；"offer 本身不是授权"；参数 `offerId`+`input` | index.js:18351-18396 |
| `mnemon_memory_bodies` | 管理（inspect） | 查看有界 Memory Space 目录（id、routing、capabilities、activation、health；省略路径/设置/统计）；无参数；只用于显式空间检查/管理或在能力依赖写之前；**不要用它路由 recall** | index.js:18399-18424 |
| `mnemon_recall` | 查询（记忆空间召回） | 从本轮 pinned MemorySource 召回有界长期证据；允许 1 次初始查询 + 1 次 LLM 选择的**不同 query 精炼**，共享一个 evidence envelope；校验 Memory Spaces、忽略脆弱语义过滤、重放重复 query；`mode=smart\|keyword\|basic`、`limit`（模型路径上限 6）、可选 `memoryBodyIds` 收窄；不搜文档 | index.js:18425-18476 |
| `mnemon_related` | 查询（图谱关联） | 对 `mnemon_recall` 已准入的一条 insight 做遍历；**每回合至多 1 次**；仅当 Space 报 `capabilities.related=true`；深度 1–5、可选 `edge`；OpenViking 不支持；Native 有 temporal/entity 边 | index.js:18477-18526 |
| `mnemon_status` | 管理（健康） | 有界健康摘要：Memory Provider 集成 + Memory Spaces；仅在记忆操作失败或用户问健康时用；完整路径/设置/目录/逐空间统计留在控制面 | index.js:18527-18557 |
| `mnemon_document_search` | 查询（项目文档） | 项目作用域文档的聚焦搜索；**每个执行中的 Agent turn 仅放行 1 次**（并行共享槽位，子 turn 独立预算）；返回 query-local 有界证据，不是完整记录；`includeArchived` 才看冷归档；`limit` 1–4；空 query 列最近文档 | index.js:18556-18599 |
| `mnemon_document_create` | 写（文档创建） | 新建一个受管项目文档，不更新/归档已有；先搜去重；只存有分量的可复用项目知识并引用相关 doc id；容量耗尽拒绝创建并保留已有；参数 `title`/`content`/`description`/sourcePaths（只读引用） | index.js:18600-18649 |
| `mnemon_document_manage` | 写（文档管理） | 通过 Documents 控制面 create/update/archive 一个受管文档；archive 仅允许 root 请求，且先经隔离子代理写一条持久 cold-reference；`action` 必填（id/title/description/content 按动作） | index.js:18650-18761 |
| `mnemon_runtime_memory` | 写（热记忆） | 增/改/删 USER.md/MEMORY.md 条目；`action=add\|replace\|remove`、`target=user\|memory`、`content`/`old_text`/`importance`(critical/normal/low)/`branches`；**只写运行时两文件**；容量归档与压缩自动；replace/remove 需唯一匹配；`user` 只放身份/偏好，`memory` 放紧凑规则；硬性"不记录问答/猜测/临时进度/密钥"等 | index.js:18762-18838 |
| `mnemon_remember` | 写（记忆空间归档） | 把一条持久 insight 归档到选定 Provider-backed Space；`content` 必填，`category`/`importance`/`tags`/`entities`/`source` 可选；先搜、核 `remember=true`、等 Provider receipt；语义抽取型 Provider 可如实 `skipped`；不 dump 转录 | index.js:18841-18903 |
| `mnemon_link` | 写（图谱关系） | 在**同一 Space** 的两条已知 insight 间建带类型的双向关系；仅当 Provider 报 `link=true`（当前 Mnemon Native）；两端 id 须经 recall/related 验证；参数 `sourceId`/`targetId`/`type`/`weight`/`reason` | index.js:18904-18946 |
| `mnemon_forget` | 写（遗忘） | 按精确 id 遗忘一条；仅当 Provider 报 `forget=true`（当前 Native 为**软删除**）；破坏性，仅在用户明确要求或确认过时/错误时用 | index.js:18947-18980 |
| `mnemon_memory_body_create` | 写（建空间） | 按 `persistenceStrategy` 建隔离 Memory Space：manual 模式 Host 固定 Provider；automatic 模式只能从策略允许的已配 Provider 选并给 `reason`/`confidence`；`name`/`description` 必填，`providerId` 可选；Host 校验硬规则并注入连接设置；新空间要再 `mnemon_remember` 激活 | index.js:18981-19044 |
| `mnemon_memory_body_update` | 写（改空间） | 改 Space 的 name/description/activation；`memoryBodyId` 必填；**activation 只控读**；普通切换建议用面向用户的开关 | index.js:19045-19079 |
| `mnemon_memory_body_merge` | 写（合并空间） | 仅 Mnemon Native 之间，通过 import 非破坏性合并完整源 Space 到目标：保留持久节点与带类型边；源库保留、默认仅停用；`targetMemoryBodyId`+`sourceMemoryBodyIds` 必填 | index.js:19080-19121 |

**计数差异/补充**
1. 16 个名称与 `write=10` 与 envelope/checks 完全一致（10 write：view_action、document_create、document_manage、runtime_memory、remember、link、forget、memory_body_create/update/merge）。
2. **16 之外另有内部协议工具 `mnemon_subagent_result`**：注册在 `resultRuntime.tools`，仅委托子代理/独立 review/任务 Agent 可调（"Mnemon delegated result"；参数含 `requestId`+结果），不在 `MEMORY_TOOLS`、不在 README、不在 envelope（index.js:11425, 11926-11945）。模型主工具面不出现它；但统计"全部工具"时应记 16+1（另加 review 允许的 `run_code`）。
3. 主包只声明"工具名/来源/操作/kind"；**参数 schema 是动态路由结果**（`inputSchema` 随 View offers 下发），所以没有固定静态参数表（memory-tools.d.ts、index.js:7036-7046）。
4. `mnemon_view_route/action` 的 `label` 与 16 个名字一一对应 turn memory bar 的 `turnTail.tool.*` 标签（memory-tools.d.ts；locales/zh.d.ts）。

## 1.3 命令 / CLI / HTTP / RPC / 面板

| 名称 | 子命令/方法 | 作用 | 证据 |
|---|---|---|---|
| `/mnemon`（唯一斜杠命令） | `status`；`recall <查询>`；`related <ID>`；`remember <内容>`；`forget <ID>`（空输入=`status`；未知子命令报错并给 USAGE） | TUI/命令面：status 读 Provider 健康/版本/CLI/数据目录/有效记忆/连接/已删除/读写模式/默认召回上限；recall 走 `coordinator.recall`（limit=min(defaultRecallLimit,10)，受**每回合召回预算**约束，用尽报"本回合的召回次数已用完"）；related 只从**同回合 recall 结果**出发、两跳内、受"关联查询次数"预算；remember 走记忆 Agent（写只读模式拒绝）；forget 精确 id 软删（需 `writeEnabled`） | index.js:8585-8669; case a8；envelope commands=1 ✓ |
| `mnemon` 写审批（宿主 approval） | `tools/pre-execute` | `confirmWrites=true` 时对所有 `kind=write` 的 mnemon 工具返回 `{kind:"ask"}`（多语言 displayReason），即每个写工具都弹审批 | index.js:19122-19146 |
| RPC 通道（`connection.rpc.handle`，9 条） | `/dsh-mnemon-read`(27 方法)、`/dsh-mnemon-activation`(2)、`/dsh-mnemon-write`(16)、`/dsh-mnemon-pack`(4)、`/dsh-mnemon-sync`(14)、`/dsh-mnemon-review`(6)、`/dsh-mnemon-settings`(2)、`/dsh-mnemon-view`(3)、`/dsh-mnemon-view-settings`(2) | **76 个 RPC 方法**（读 27/激活 2/写 16/pack 4/sync 14/review 6/settings 2/view 3/view-write 2）。read：status、status-summary、memory-system、versions、task-agent-models、runtime-memory、documents、document、document-search、graph、bodies、body-directory、body-reconnect、provider-services、embedding-status、list、entities、search、agent-search、related、turn-activities、turn-activity、skill-activity、assistant-message、source-management-catalog/read/assistance。write：runtime-memory、document、supervise、remember、link、forget、body-create/update/delete/merge、body-metadata-maintain、provider-service-update、embedding-fill、source-management-mutate、source-assistance、version-update。pack：target/export/inspect/import。sync：status/configure/push/preview/backups/diff/pull/github-*（status/start/poll/cancel/signout/repositories/create）。review：view/opinion/decide/reopen/reconcile/apply。view：dashboard/preview/inspect-plugin；view-write：apply/install-plugin。 | `lib/snapshot-compaction-*.js:4-111`；`index.js:18109-18132`（registerRpc）、19929-20042（view rpc）、20657-20666（装配） |
| 远程服务 | `MnemonRemoteService`（`ctx.remote` 命名空间 `dshMnemon`） | `remoteAccess` 默认 `read-only`；`trusted-host` 才开 management；Web 注入时暴露 rpc/settings/view/viewWrite/management | index.js:20660-20666; `snapshot-compaction:21` |
| WebUI / 面板（client 未见） | — | 侧栏 **Memory System**：Status、Runtime memory、Project Documents、Memory Spaces（+ Skills 独立页/侧栏）；**turn memory bar**（回复下列出本轮读/写文档与记忆，可点开）；**保存到记忆（脑标）**：候选可编辑 → 让 Agent 决定 / 存到 working memory / profile / Space，回执写明去向；**Ask Agent**（带引用回答）；**Memory graph**（实体链接）；每组件设置页/Plugins 页组合；Settings/Sync/Backup/Review/Idle review 面板 | README.md:36-65, 109-112, 135-157；`lib/types/src/client/locales/zh.d.ts`（nav.status/runtime/documents/spaces、turnTail.*、receipt.*、saveAction.*、review.*、config.sync*、config.review*、board.*）；`lib/types/src/client/**` |
| 组合安装面 | `package.json`：`dsh.bundle.patch`、`dsh.client.inject`（8 个 client 服务：connection/ui-conversation/ui-layout/ui-sidebar/ui-renderer/ui-settings/ui-session/locale，platform web）、`bin.dsh-mnemon-repair-session`、exports `./core`、`./client`、`./contracts`、`./extension-sdk`、`./testing`、`./starter`、`./bundle`、`./compaction` | 8 个 client 注入声明与 1 个修复 CLI；客户端产物缺失（见 §1.1） | package.json:44-135 |

**差异**：envelope `commands: 1` 只算斜杠命令；RPC 76 方法、WebUI 页面、`dsh-mnemon-repair-session` CLI 都未计入；若"接口覆盖"按对外面算，mnemon 是四者里最大（9 RPC 通道/76 方法 + 1 CLI + 面板族）。

## 1.4 宿主接缝（触发时机 / 注入位置 / 冻结或原位替换）

| 接缝 | 触发与行为 | 证据 |
|---|---|---|
| `agent/pre-step`（lifecycle，prepend） | 先 `await next()`；`step===1` 取消 idle review；若 turn 仍 open 则 `memoryTurn.begin(turn)` 取/钉 View；`writeEnabled && writebackMode=guided` 时记录本轮消息；`step===1` 时把 **memory snapshot 消息**（`form:"memory-snapshot"`，含 runtime PROJECTION + MNEMON VIEW TOOLS/ROUTES/AVAILABILITY）+ 可选 **bm25-recall 消息** + **guided reminder**（`form:"instructions"`，"[MNEMON] Use mnemon_view_route…"）追加到 `decision.messages` 末尾（`[...decision.messages, ...additions]`）；无真实 user 消息/ownRequest/被排除则不注入 | index.js:13884-13974; 11102-11161；case a6（TaskContinuation 同类） |
| `system-prompt/assemble` | 先 `next()`，再 `applyMemoryViewGuidance`：移除旧的 `mnemon:routing`、`mnemon:strategy`、`mnemon:runtime-memory-protocol`、`mnemon:snapshot-history` 与 runtime-memory context，再按 View 追加：`mnemon:snapshot-history`(order 148，固定"快照是完整投影…缺席可能来自过滤/预算≠删除")、`mnemon:strategy`(149，view.guidance.system)、`mnemon:routing`(150，view.guidance.routing 或默认"Use memory only when needed…"); `routingGuidance=false` 或 workspace 被排除时 routing 文本为空 | index.js:8670-8717；guidance 文本 8683-8689 |
| `mnemon:routing` section 注册 | `ctx.inject(["systemPrompt"])` 注册 section（name `mnemon:routing`, order 150），text 按 config/agent 动态取；这是**唯一静态注册的 section**，其余由 assemble 动态增删 | index.js:8710-8719 |
| `session/event`（lifecycle） | `compaction/end`：取 summary authority；无 error 时 `snapshotCheckpoint=recallCheckpoint=true`，若有 activeSnapshot 则 `restoreSnapshotAfterCompaction`；`user/message`：从 activeSnapshot.injecting 删 id（确认送达）；`step/start`：把 pendingSnapshot 落为 activeSnapshot、queueSnapshotRetirement，并清 checkpoint；`turn/end`：清 pending/active、释放 View | index.js:14038-14066 |
| `agent/request`（lifecycle） | 先 `prepareReviewAccess`（idle review 准入探测）再 `next()`；用于空闲复查的访问检查 | index.js:13808-13811 |
| `agent/turn-stopping`（lifecycle） | `finishTurn`：取消 idle review、记录 composed turn、统计工具活动；满足 `reviewAdmitted` 时 `scheduleIdleReview` | index.js:13812, 13987-13998 |
| `agent/pre-step`（TaskContinuation，`{prepend:true}`） | 委托任务收尾：`next()` 后若 turn 变化先 `end()`；有真实 user 文本才授权 turn；`memory.begin`；把 `CONTINUATION_GUIDANCE + wake` 作为 `form:"instructions"` 追加；`turn/end` 时 `end()`；`agent.ctx.tools.guard` 拒绝已结束任务的 mnemon 工具；`system-prompt/assemble` 用 pin 的 View 应用 guidance | index.js:11633-11731；case a6 |
| `tools/pre-execute`（写审批） | `confirmWrites=true` → 所有 write kind 工具 `{kind:"ask"}`（见 §1.3） | index.js:19122-19146 |
| `tools/pre-execute`（workspace 排除） | `agent/created` 时为每个 agent 挂 `tools.guard`：`mnemon_*` 且 workspace 在 `excludedWorkspaces` → 报 "Memory is disabled for this workspace…existing data is retained." | index.js:15036-15058, 351, 418-420 |
| `agent/pre-step`（compaction 引擎） | `MnemonCompactionEngine` 继承 `BasicCompactionEngine`：constructor 里 `{prepend:true}` 注册 pre-step 做 `markSnapshotCompactionStep`；`summarize`：读 snapshot authority → `markSummaryAuthority` → `summaryWithoutTransientMemory(input.messages, authority.state)` → 变了才用剥离后消息调父类 | lib/compaction.js:4-24；case a9 |
| snapshot 冻结/替换 | `prepareMemorySnapshot`：追加快照时保留旧快照，默认**最多 4 个快照 / 65536 bytes**；`snapshotRefresh="session-start"` 时 freeze；`on-change`(默认) 时兼容才保留；超预算/不兼容时旧快照经 `session.append("developer/message",{surfaceOp:{op:"replace",startSeq,endSeq}})` 换成 `memory-snapshot-retired` 占位（**原位替换**，非删除）；`deferRetirement` 支持 append-only | `snapshot-compaction:685-868`; index.js:13888-13953 |
| 压缩后恢复 | `restoreSnapshotAfterCompaction`：微任务里比对 pinned state 与 authority（boundary/branchVisibility/entries 保留）；不匹配则不恢复；`compaction/end` 触发 bm25 增强召回一次 | index.js:14079-14110（起） |
| 子代理/任务系统 | `subagent-start` 兼容多种 DSH 子代理启动（activation/publication/host）；`mnemon_subagent_result` 协议；`MnemonSubagentCoordinator` 供 idle review、reconcile、metadata 维护、skill 任务；任务 Agent 模型 `taskAgentModel{inherit\|fixed,followConversation}` | index.js:9623-9755, 11733-13045, 20599-20609 |
| 其它挂点 | `agent/created`：lifecycle 注册/清理；`settings/document-updated`、`hostSettings.onUpdated` 触发 combine 校验后**整图 swap**；`ctx.effect` 清理 audit/coordinator/runtime | index.js:20538-20598, 20626-20634；case a5 |

**注入位置/顺序要点**（观察）：(a) 系统提示词里是 **guidance 段**（148/149/150）；(b) 消息侧是**追加在 decision.messages 末尾**的 user-role 插件消息（`source.kind="dsh-mnemon"`，forms：`memory-snapshot`、`bm25-recall`、`instructions`、`recall`），不是改写原 user 消息；(c) 旧快照原位替换成 retired 开发者消息；(d) 同轮内 View 不可变，写入下一轮才进 View（case 失败项/决策 d2）。

## 1.5 存储与格式

| 项 | 观察 | 证据 |
|---|---|---|
| 存储根 | `storageScope`：`global`（默认 `~/.mnemon`，可用 `MNEMON_DATA_DIR` 覆盖）｜`workspace`（`<workspace>/.mnemon`）｜`workspaces`（`<dataDir\|global>/workspaces/<sha256(canonical workspace)>`）｜`custom`（`dataDir`，支持 `~`）；`runtimeUserScope`/`documentsScope`/`memorySpacesScope` 可分别 `storage\|global`；`excludedWorkspaces` 完全停用某工作区但保留数据 | index.js:316-443, 661-679；`strategy-configuration` 的 `withMemoryStorageLock`/`workspaceStorageId` |
| 运行时记忆 | `USER.md`（用户画像/偏好）+ `MEMORY.md`（工作参考）；每轮 eager 注入 View（紧凑）；`RUNTIME_*` 常量（目录/条目分隔符/最大字节/锁/归档/版本/projection files/预算）来自 source-runtime 契约；`runtimeMemory` 配置含 `bm25Recall`、`indexPush`、`deferLowPriority`、`inheritToSubagents`、`snapshotRefresh`、`memoryLimitBytes`、`userLimitBytes`、`maintenanceMaxTokens`；**具体默认字节数来自外部包，快照不可见** | README.md:67-75；index.js:618-627；imports index.js:9；case a1 |
| 项目文档 | Markdown；`DOCUMENTS_DIRECTORY`、`DOCUMENTS_INDEX_FILE`、`DOCUMENTS_LOCK_FILE`、`DOCUMENTS_ACTIVE_LIMIT_BYTES`、`DOCUMENT_FILENAME_PATTERN`（来自 documents 契约）；`documents.limitBytes` 默认 `DOCUMENTS_DEFAULT_LIMIT_BYTES=10485760`，上限 104857600；有 active/archived、revision、contentHash、sourcePaths、memoryBodyIds、archiveSummary；归档先写 cold-reference 到 Memory Space | index.js:617, 18188-18212；snapshot 118-119；README:72, 133；case a13 |
| 记忆空间 | 每个 Space 一个命名、Provider-backed scope；注册表/目录/数据库文件名来自 memory-spaces 契约（`MEMORY_SPACES_DIRECTORY`、`MEMORY_SPACE_DATABASE_FILE`、`MEMORY_SPACE_REGISTRY_FILE`、`MEMORY_PROVIDER_REGISTRY_FILE`、`MNEMON_ACTIVE_STORE_FILE`、`MNEMON_EMBEDDING_PROTOCOLS`）；默认 `mnemon-native` 本地；9 Provider 均为显式子项 | cordis.patch.yml:57-84；README:67-75, 142；index.js:8 |
| 技能（第 4 Source） | 管理 DSH 的 `SKILL.md`（project-dsh/project-agents/user-dsh/user-agents 根）、版本、测试用例、回测、市场；演化数据（建议、用例、被 review 的会话，密钥脱敏）存本地存储根，**不进备份**；"nothing joins a model View"（不参与模型 View） | cordis.patch.yml:85-88；README:77-91, 154；index.js:509-571, 13653+ |
| 快照/归档/墓碑 | 运行时溢出归档到 `RUNTIME_ARCHIVE_DIRECTORY`；pack 内有 `tombstones.json`、`runtime-index.json`；文档归档目录 `archived/`；`README:153`："关组件不删记忆，改存储位置不搬数据，用 ZIP 备份携带" | index.js:3290-3700, 3760-3772；README:150-157 |
| 锁/原子 | `withMemoryStorageLock`（目录级串行）；`fs-atomic` 原子写；文件锁 `LOCK_TIMEOUT_MS=5s`/`LOCK_STALE_MS=30s`/retry 20ms（pack）；runtime/documents 各自 lock 文件与 stale 常量 | strategy-configuration:5-16；index.js:3290-3307 |
| 备份 | **ZIP 备份**（`mnemonpack` 格式，`application/zip`，fflate）；`payload/` 下 runtime/documents/memory-spaces；`manifest`、machine identity、tombstones；单文件上限 128MB、4096 文件；`pack` RPC：target/export/inspect/import；import 支持 merge/replace 等；运行时溢出条目会归档并进 tombstone；文档/空间有 merge 策略 | index.js:3290-3307, 3429-3470, 3681-3836, 4230-4250 |
| Git 同步 | 状态/配置：`<root>/state/sync-git.json`、镜像 `<root>/state/sync/git`；字段：`repoUrl`、`branch`(默认 `mnemon-sync`)、`subdir`(默认 `mnemon/`)、`token`、`authorName`(默认 `dsh-mnemon sync`)、`authorEmail`(默认 `mnemon@localhost`)、`autoBackupMinutes`(0–10080，默认 0)；`syncEnabled` 默认 false；token 环境变量 `MNEMON_SYNC_GIT_TOKEN`；`autoBackupMinutes` 是自动备份间隔；发布同一 Mnemon Pack 载荷为可读文件；两机同主题冲突 → 保留双方措辞直到接受并 apply **Memory reconciliation** 计划 | index.js:4756-4880；snapshot 14-18；README:155；auto-backup 8320-8456 |
| 状态/水位 | `state/idle-review`（watermark，`persistWatermark`）；`state/sync/git`；`dataDir` 内其它状态目录未完整枚举（见 §1.13） | index.js:13515-13652；4756+ |
| 凭据 | Provider 凭据存 Host、**不导出**；备份仍含私有记忆需保护；embedding `apiKey` 为 `role("secret")`，另有 `apiKeyEnv`/`apiKeyRef`；Git token 也可由 env 提供 | README:156；index.js:599-607；snapshot 14 |

## 1.6 检索与排序

| 维度 | 观察 | 证据 |
|---|---|---|
| 三种记忆的到达方式 | 运行时记忆 **eager 常驻**；项目文档 **先搜后读**；记忆空间 **按需 Provider 召回**；General 策略则"所有 source 在一个预算内由模型决定"；Layered（default-three-tier）为默认 | README:67-75；case a1,a13 |
| 检索策略（Provider 侧） | `mnemon_recall` 的 `mode`：`smart`=graph-enhanced 默认、`keyword`=token ranking、`basic`=SQL LIKE fallback；`mnemon_related` 深度 1–5，可选 edge；OpenViking 不支持 related | index.js:18425-18526 |
| 召回质量门槛（Host 配置，source 内执行） | `recallQuality.policy="strict-v1"`、`lowScoreThreshold=0.25`、`highScoreThreshold=0.6`、`candidateMultiplier=3`、`maxMediumResults=4`、`maxRankedResults=4`、`maxUnknownResults=2`；阈值语义在 memory-spaces 包内（快照不可见），Host 只负责配置与透传 | cordis.patch.yml:49-56；index.js:293-314, 608-616 |
| 召回预算 | 模型 `mnemon_recall`：1 次初始 + 1 次不同 query 精炼，共享 evidence envelope；模型路径结果上限 6；`mnemon_related` 每回合 1 次；`mnemon_document_search` 每 Agent turn 1 次、limit 1–4；`/mnemon recall` limit ≤ min(defaultRecallLimit,10)，受每回合召回次数预算；View 全局预算 65536 字符 / 16 routes / 16 actions / 16 evidence results / 16384 evidence 字符 | index.js:18425-18525, 18558-18575, 8585-8640；contracts.js:11-17 |
| 运行时 BM25 实验（可选） | `runtimeMemory.bm25Recall`（默认 false）与 `indexPush`（默认 false）启用后：用 View 的 runtime entries / documents 标题摘要 / memory space 名称描述建 BM25 候选；token = NFKC+小写+Han bigram；BM25（权重 `log1p((N-df+0.5)/(df+0.5))`，归一 `1.2*(0.25+0.75*len/avg)`，`*2.2/(f+norm)`）；取 top 5 / ≤1600 字符；memory/documents/spaces **交错**注入；增量 `added/expired` 状态；同一 query 重放；首步从新用户消息取 query（≤2000 字符，≤64 terms，去 filler）；压缩后 checkpoint 重新召回；scope 变化即退役旧 recall 消息 | `snapshot-compaction:195-530`；index.js:13894-13921, 13903 |
| 文档检索 | Documents 控制面搜索；`includeArchived` 才含冷归档；返回 query-local 有界证据 | index.js:18558-18599 |
| 图谱/实体 | 记忆空间图谱：实体链接、related 遍历、Native temporal/entity 边；Ask Agent 按内容引用；图浏览页 | README:53, 142；index.js:18477-18526 |
| 衰减/排序 | 运行时/文档/空间的排序细节在对应 Source 包内（快照不可见）；Host 侧可见 `recallQuality` 阈值、`bm25Recall` 打分、View 预算裁剪；**没有**看到跨源统一衰减公式（与 prime 的 30 天半衰期不同，见 §1.13） | — |
| 失败/降级 | 召回结果为空/未提供 id → 错误提示；`source` 不可用进 `MNEMON VIEW AVAILABILITY` 诊断（"unavailable Sources are not evidence"）；没有 Source/策略时工具动态消失；`mnemon_recall` 超时/预算由调用链处理；`sync`/pack 有锁与超时；compaction 恢复失败则跳过 | index.js:11139-11161, 7052；18195-18226 |

## 1.7 注入与可见面

- **推送（eager）**：运行时记忆 `USER.md`/`MEMORY.md` 以 `MNEMON RUNTIME MEMORY SNAPSHOT` 形式出现在 wake 文本最前（`runtimeProjection`）；随后是 `MNEMON VIEW TOOLS`、`MNEMON VIEW ROUTES`（JSON：source/cover/routes/actions 的 id/description/inputSchema）、`MNEMON VIEW AVAILABILITY` 诊断；整体作为 **memory snapshot 消息**（`role:user`, `source.kind:"dsh-mnemon"`, `form:"memory-snapshot"`）注入，带 snapshot state（version/scope/entries/branchVisibility）与 `runtimeRanges` 供压缩剥离（snapshot-compaction:685-868；index.js:7020-7065）。
- **拉取（routed）**：文档与记忆空间默认不常驻；模型用 `mnemon_view_route`/`mnemon_recall`/`mnemon_related`/`mnemon_document_search` 按需取；View 里只暴露当前策略允许的 routes/actions；工具描述要求"只用 envelope 里的 exact id"（index.js:18310-18360）。
- **混合**：General 策略让所有 source 进同一预算；Layered 常驻 runtime + 其余按需；增强策略（auto-capture/light-context/scoped）可加行为（默认关）。
- **首轮/每轮**：每个新 user turn 重新组 View（每轮一次 `memory.begin`），同轮不可变；快照默认 `snapshotRefresh="on-change"`（内容变才发新快照并退休旧的；`session-start` 则冻结）；turn memory bar 列本轮读写（`turn-activities`/`turn-activity` RPC + `turnTail.*` 文案）。
- **压缩后**：`compaction/end` 取 authority、`restoreSnapshotAfterCompaction` 尽量原位保留 runtime 段；bm25 实验在压缩后 checkpoint 重召回；旧快照被 retired 占位替换。
- **索引/全量/片段**：文档先搜后读（片段 Evidence）；runtime 常驻完整投影（受 `memoryLimitBytes`/`userLimitBytes` 限制）；Memory Space 召回返回有界 evidence，不是整库。
- **来源标记**：插件消息 `source.kind="dsh-mnemon"`；工具回执 `receipt`（id/viewId/offerId/sourceInstanceKey/status/completion/revision/details）；文档/记忆回执有字段化字段；`turnTail` 按工具标签展示。
- **去重/失效**：`mnemon_related` 只能用本回合 recall 返回的 id；`mnemon_recall` 重放重复 query；旧快照不重复注入；`request` 自带 View 预算；`note`：不调用 memory 工具时，只有 eager runtime 会进上下文（文档/空间不会自动进入）——依赖工具使用纪律（case 设计取舍 d3）。
- **外部记忆提示/guide**：有 `mnemon:routing`（"Use memory only when needed; follow current View; installed tools do not imply an available Source; never infer missing historical facts; an action offer is not authorization; a write exists only after its receipt"）、`mnemon:strategy`（策略自定义 guidance）、`mnemon:runtime-memory-protocol`、`mnemon:snapshot-history`（快照完整投影/缺席≠删除）；另有 guided reminder（`[MNEMON]…`）追加在消息里。**没有**独立"外部记忆"源（不同于 prime 的 external driver / auto 的跨项目引用）。
- **未调用回退**：不搜则不注入文档/空间；`lifecycleEnabled=false` 时整个 lifecycle 注入关闭；`recallMode/writebackMode="off"` 时对应引导/提醒关闭；workspace 被排除 → 全工具报错与 guidance 空。

## 1.8 写入、信任与审批

| 项 | 观察 | 证据 |
|---|---|---|
| 显式写 | `mnemon_runtime_memory`（add/replace/remove，唯一写 USER/MEMORY 的系统工具）；`mnemon_remember`（写 Space）；`mnemon_document_create/manage`；`mnemon_link`/`forget`；`memory_body_create/update/merge`；`/mnemon remember\|forget`；`mnemon_view_action`（路由动作） | index.js:18762-19121；8585-8669 |
| 自动/后台写 | idle review（自动审查会话，由任务 Agent 写 runtime/document，默认开启）；文档归档先经隔离子代理写 cold-reference；`auto-capture` 增强策略（默认关）提供 turn 内引导；skills 自演化（默认关）；runtime 容量维护/压缩自动 | index.js:18981+；docs；cordis:96-106；README:86-91；case envelope |
| 审批/门控 | `writeEnabled`（默认 true；false=只读，写工具报 "configured read-only"）；`confirmWrites`（默认 false；true=每个写工具 `tools/pre-execute` 返回 ask 审批）；`persistenceStrategy`（manual/automatic，自动模式校验 allowedProviderIds/dataBoundary/requiredCapabilities/preference）；每工具还校验 `capabilities.*` 与 `memoryTopology` 的 write 参与模式（off/manual/automatic） | index.js:720-742, 7246-7272, 19122-19146, 18799+；case a12 |
| 信任/来源 | 记忆空间写入要求 Provider receipt；`remember` 要求先搜、核 capability；`document_manage` archive 仅 root；本地默认；README 明示"remembered history never outranks current instructions"；**无确定性密钥扫描**（SECURITY），只靠 prompt/规则；第三方 Provider 可能联网；Cordis 非沙箱 | README:150-157；SECURITY（case a12）；case failures |
| 去重/合并/替代 | `mnemon_remember` 要求先搜；`memory_body_merge` 保留节点/边并默认停用源；`pack import` 有 merge/replace 与 tombstone；`runtime_memory replace` 需唯一 old_text；sync 冲突走 review/reconcile（保留双方） | index.js:18841-18903, 19080-19121, 3290-4492, 4492-4719 |
| 失败方向 | 写入失败不产生 receipt（"a write exists only after its receipt"）；写审批默认不开启；pack 锁冲突报 busy；sync 失败保留本地；`trusted-host` 才开远程 management；read-only 默认；review/审批可人工拒绝 | index.js:19122-19146；README:155；20660-20666 |
| Skills 写 | 市场安装/skill 编辑/自动采纳；`autoAdopt` 默认 false、每日上限 2、`autoBacktest` true、`minConfidence .6`、`expiryDays 7`、`maxPendingPerSession 5`、`casesPerRun 8`；自动采纳需 evolution+autoAdopt+autoBacktest+allowCreate/Update 同时满足，且候选/基线回测不回归 | index.js:15350-15570；snapshot 136-157 |

## 1.9 生命周期（衰减/配额/归档/清理/删除/遗忘/反思/整理/dream）

- **运行时记忆容量**：`memoryLimitBytes`/`userLimitBytes`（默认来自外部契约）；超限归档（`archiveRuntimeOverflow`）与压缩（`maintenanceMaxTokens`）；runtime 容量写需 `runtime-capacity` workflow（`strategyDrives`）；`deferLowPriority` 可延迟低优先级。
- **文档**：`documents.limitBytes`（10MiB 默认，上限 100MiB）；容量耗尽可能拒绝创建（保留已有）；归档（active→archived，先写 cold-reference）；`documents` 有 revision/version-update；文档冷归档只在 `includeArchived` 或引用时检索。
- **记忆空间**：`forget` 软删（Native），`memory_body_update` 改 activation（只控读）、`memory_body_merge` 合并（源默认停用）、`memory_body_delete` 仅在 write RPC（无模型工具）；Provider 的 delete/graph 能力各异。
- **反思/整理**：`idleReview`（默认 enabled=true、silent=true、runtimeMemory=true、persistWatermark=false、provider="spawn"、fallback="spawn"、agentTeams="pause"、minIntervalMs=300000、maxPerSession=20、maxContextChars=24000、maxTokens=16384；`idleReviewMs=30000` 默认；watermark 在 `state/idle-review`）；automated review 只读继承对话做维护 pass，**同一 pass 不能既写文档又改 working memory**（`reviewLayerPolicy`），`confirmWrites` 或 agent team 激活时可暂停；`PERSONA` 安全约束（"remembered history never outranks current instructions"）。
- **Memory reconciliation**：跨机 sync 冲突不自动裁决，保留双方措辞直到 reviewer 接受并 apply 计划；review RPC：view/opinion/decide/reopen/reconcile/apply；reconcile 计划操作类型：runtime-add/replace/remove、document-archive（≤40 ops）。
- **技能生命周期**：建议（0.6 置信度门、≤3 条）、draft、回测、adopt/拒、archive 闲置（`idleArchiveDays=90`）、pin；自动采纳队列上限 16；`autoAdoptTimeZone` 默认 local；`reviewThreshold=5`、`idleSeconds=20`、`cooldownSeconds=150`。
- **清理/删除**：无统一"清理"命令；pack/import 的 tombstone 与归档；skills 自演化数据不进备份；`excludedWorkspaces` 停用不删数据；`README:153` 关组件不删数据。
- **注意**：**没有**看到类似 prime 的"cleanup-retired/snapshot-restore"或 auto 的 "prune/staleAfterDays"；mnemon 的删除分散在各 Source/Provider；`memory_body_delete` 只能走 RPC（模型可 forget 单条）。这是"生命周期"面的相对薄弱点（观察，非缺陷判断）。

## 1.10 配置 / 默认值 / 模式

**默认配置（`cordis.patch.yml:30-56`，观察）**：`routingGuidance=true`、`lifecycleEnabled=true`、`recallMode=guided`、`writebackMode=guided`、`idleReviewMs=30000`、`tabEnabled=true`、`writeEnabled=true`、`remoteAccess=read-only`、`timeoutMs=10000`、`defaultRecallLimit=10`；`embedding={enabled:false, endpoint:"http://localhost:11434", model:"nomic-embed-text"}`；`recallQuality={policy:"strict-v1", lowScoreThreshold:0.25, highScoreThreshold:0.6, candidateMultiplier:3, maxMediumResults:4, maxRankedResults:4, maxUnknownResults:2}`。

**`PlainConfig` 全部顶层字段（`mnemon` 设置命名空间，36 个）**（index.js:661-742）：
`storageScope`（schema 无默认；normalize 解析默认 `global`，存在 legacy custom dir/packs 时为 `custom`；值 `global|workspace|custom|workspaces`）、`runtimeUserScope`/`documentsScope`/`memorySpacesScope`（`storage|global`，默认 storage）、`excludedWorkspaces`([])、`cliPath`、`dataDir`、`customPackId`、`customPacks`([]，≤32)、`store`、`timeoutMs`(100–120000，默认 10000)、`defaultRecallLimit`(1–50，默认 10)、`documents{limitBytes}`(默认 10485760，1–104857600)、`runtimeMemory{bm25Recall,indexPush,deferLowPriority,inheritToSubagents=false,snapshotRefresh="on-change",memoryLimitBytes,userLimitBytes,maintenanceMaxTokens=8192}`、`embedding{enabled=false,endpoint,model,apiKey(secret),apiKeyEnv,apiKeyRef,protocol}`、`memoryTopology`（层×{enabled,participation{recall,write,projection,maintenance}=off|manual|automatic,adapterIds}）、`memoryView{strategyTypeId,entries{enabled,config}}`、`legacySettingsImported`、`recallQuality{...}`、`routingGuidance=true`、`displayMode="sidebar"`（`sidebar|builtin`，兼容 `buildin`）、`tabEnabled=true`、`writeEnabled=true`、`confirmWrites=false`、`remoteAccess="read-only"`（`read-only|trusted-host`）、`lifecycleEnabled=true`、`recallMode="guided"`（`guided|off`）、`writebackMode="guided"`（`guided|off`）、`idleReviewMs`（5000–86400000，默认 30000）、`idleReview{...}`（默认见 §1.9）、`conversationInteraction{toolviews=false,turnBar=true,saveAction=true}`、`skills{...}`（23 字段，默认见 §1.8）、`persistenceStrategy{mode,prompt,rules{allowedProviderIds,dataBoundary,requiredCapabilities,preference},providerConnections}`、`taskAgentModel{mode:"inherit"|"fixed",provider,model,followConversation}`、`subagentProviderNames`([]，≤32)、`syncEnabled=false`。

**设置命名空间**（≥4 个）：`mnemon`（PlainConfig，`applies:"live"`，写入前 `validateRuntimeComposition` 校验）、`mnemon-skills`（SkillsConfig，live）、`mnemon-ui`（InteractionConfig：turnBar/saveAction，live）、`mnemon-view` 及动态 `mnemon-view-<16hex>`（memoryView 组合；`index.js:2067-2095`, 7973, 8076）。envelope/parts 只写 3 个（`mnemon`/`mnemon-skills`/`mnemon-ui`）——**漏了 memoryView 动态命名空间**（差异）。
**环境变量**：`MNEMON_DATA_DIR`（全局数据根）；`MNEMON_SYNC_GIT_TOKEN`（sync token）；`DEEPSEEK_API_KEY` 仅在 README 的 e2e live model 段落（不是插件运行必需）；`embedding.apiKeyEnv`/`apiKeyRef` 可引用其他 env/ref。
**模式**：`recallMode`/`writebackMode` guided|off；`memoryTopology` 四通道 off|manual|automatic（默认 automatic）；`storageScope` 4 值；`snapshotRefresh` on-change|session-start；`persistenceStrategy.mode` manual|automatic；`remoteAccess` read-only|trusted-host；`displayMode` sidebar|builtin。
**策略/源/Provider 默认组合**（cordis.patch.yml:57-106）：sources 4 全开；strategies：`default-three-tier` 选中、`general`/`auto-capture`/`light-context`/`scoped` 默认禁用；providers：`mnemon-native` + 8 个（openviking、honcho、mem0、hindsight、holographic、retaindb、byterover、supermemory），第三方未配置保持关闭。

## 1.11 导入 / 导出 / 迁移 / 交接

- **Mnemon Pack**：ZIP（`mnemonpack`）导出/检查/导入；RPC `pack`：target/export/inspect/import；payload 含 runtime/documents/memory-spaces；import 支持 merge/replace、归档当前溢出、tombstone 记录删除、runtime index 合并；`customPackId`/`customPacks` 可指定自定义 Pack 数据目录（id 字符集/≤32/绝对路径或 `~/`）。
- **Git 同步**：见 §1.5；`syncEnabled` + `repoUrl`；`push/pull/preview/diff/backups`；`autoBackupMinutes` 自动推；`github-*` 走 GitHub 认证/仓库创建；token 存 Host 或 env；不同机器同主题 → **Memory reconciliation** 计划，不自动裁决；同步配置与运行状态可查询/预览/备份。
- **迁移**：`legacySettings` 迁移（`legacySettingsImported`、`importLegacy`、`migrateLegacyDisplayMode`、`mnemon-plugins -> mnemon-view-*` 命名空间迁移）；`bin/repair-legacy-session.mjs`（`dsh-mnemon-repair-session`）修复旧会话/旧消息格式（含 `memory-snapshot`/`recall`/`instructions` 形态识别）；pack 的 run/backfill/jobs？（未在快照看到独立 backfill 工具，但存在 `repair-legacy-session` 与版本更新/安装管理 `VersionUpdateManager`、`plugin-installation`）。
- **Provider 凭据/配置**：凭据存 Host、不导出；`persistenceStrategy` 在自动建空间时 Host 注入连接设置。
- **技能市场**：skills.sh、GitHub 仓库、Agent Skills 发现索引、精选目录；安装前预览；自演化/回测/采纳；技能与记忆空间是不同存储/边界。
- **Claude Code/Codex 导入导出**：**未看到**（mnemon 无此桥；对比 auto 有 Claude 导入 + AGENTS.md 导出；prime 的路线图也仅列 Claude/Codex 导入为未做）。这是 mnemon 的明确空缺/未知。

## 1.12 可观测 / 审计

- **turn memory bar**：每条回复下列出本轮读/写的文档与记忆，可点开（`turnTail.*`；`turn-activities`/`turn-activity` RPC）；**保存回执**（`receipt.*`：written/updated/skipped/failed/partial/pending/unfinished/embedded/unembedded/view/viewRuntime；`saveAction.saved.*` 指明 runtime/space/user）。
- **View 诊断**：`MNEMON VIEW AVAILABILITY` 把不可用 Source 作为"诊断，不是证据"展示；`diagnostics` 进 wake。
- **审计/记录**：RPC `turn-activities`、`turn-activity`、`skill-activity`、`assistant-message`、`activity`/`log` 投影；`review-ledger`、`receipts`；idle review 状态（`nextReviewAt`、`idleReviewAttempts`、`idleReviewWatermark`、`idleReviewBlocked`、`lastError` 等，lifecycle snapshot）；sync 状态（lastAt/nextAt/lastCommit/lastPushed/lastError/lastFailure）；Provider 健康（status）；`status-summary`。
- **Status 页**：每个 memory component/Provider 状态、活跃 store、版本、数据目录、有效记忆/连接/已删除、读写模式、默认召回上限（`/mnemon status` 文本同源）。
- **成本**：未看到独立"成本看板"（对比 prime 的 token-cost）；mnemon 的 idle review/skills 任务走宿主/配置模型，是否有 token 账本未在快照确认 → **未知**。
- **日志**：`ctx.logger.info/warn`（compaction signal、re-inject、sync、review、skills 等）。

## 1.13 明确未知 / 证据不足 / 本快照没看到

1. **4 个 Source / 5 个 Strategy / 9 个 Provider 的内部实现**全部不在快照：runtime 的 USER/MEMORY 格式细节、documents 的索引/修订/归档实现、memory-spaces 的 `smart` 检索如何用 `recallQuality` 阈值、Provider 图谱/删除/枚举差异、5 个策略的具体配置字段与预算分配，均只能从 README/契约/调用侧推断 → **未知**。
2. **客户端实现缺失**（`lib/client.js`、`locale/`）：无法核对 Memory System 页面、turn bar、保存面板、图浏览、Ask Agent、设置页的实际行为与权限；只能从 README/类型/locale key 与 RPC 反推。
3. **运行时字节默认值**（`RUNTIME_MEMORY_LIMITS.memory/user`）、documents 索引文件名与目录名、memory-spaces 数据库/注册表名、`RUNTIME_ENTRY_MAX_BYTES` 等来自外部包，快照只 import 常量 → 数值**未知**。
4. **每回合召回/关联次数预算的具体数值**：只看到文案与"预算用尽"错误路径，常量值在外部/未定位 → **未知**。
5. **排序/衰减**：未看到跨源统一的衰减/时效公式（只有 bm25 实验与 Provider 内 smart 检索）；`recallQuality` 的 low/high 阈值语义与"strict-v1"算法在 memory-spaces 包。
6. **成本/账本**：未见 token 成本表/看板（与 prime 不同）；idle review/skills 的模型调用是否记账未知。
7. **`mnemon_related` 的 Native edge 类型全集**（描述只举例 temporal/entity/semantic/causal）；**`memory_body_delete`** 只有 RPC 无模型工具；**`memory_topology`** 默认层（若 memoryTopology 未配置时 `allowsParticipation` 直接 return true）——默认拓扑由谁生成未在快照完全确认。
8. **`repair-legacy-session.mjs`** 的完整修复范围与 CLI 用法（只看了头部）；`VersionUpdateManager`/`plugin-installation` 的完整安装/升级语义未展开。
9. **`/mnemon` 是否在 WebUI 可用**（TUI/命令面 vs WebUI 命令）；README 未列命令，case a8 只给源码。
10. **Skills 与记忆的边界**：Skills 不参与模型 View，但 idle review 可读写；技能演化数据是否计入"记忆库"、是否受 pack 备份（README 明示不进备份）——已确认不进备份，其余细节未知。
11. **`case.md` 的 "capabilities 15"** 与 contracts 一致；但 `MEMORY_VIEW_EXTENSION_SLOTS` 3 个、`MEMORY_STRATEGY_WORKFLOWS` 2 个未在 envelope，完整与外部 SDK 的兼容检查未展开。
12. **跨进程/多实例**：有目录级内存锁 + 文件锁 + sync 锁；多进程同时写同一 storage 的强一致语义未验证（`withMemoryStorageLock` 是进程内队列 + fs lock 另在别处）。

## 1.14 功能候选（可开关方法/能力）

1. **按 turn 冻结不可变 View**（pin + 工具授权 + 同轮稳定；写入下轮才进 View）。
2. **Source × Strategy 组合与热换**（换策略/Provider 不搬数据，校验后整图 swap，失败保留旧图）。
3. **eager 常驻 + routed 按需的两层到达**（runtime 常驻；文档/空间按需）。
4. **统一 View 预算**（projection 65536 / routes 16 / actions 16 / evidence results 16 / evidence chars 16384）。
5. **View 路由/动作 id 白名单**（只允许执行当前 View offered 的 exact id；offer≠授权）。
6. **工具分组存在性即权限**（无可用 Source/策略时工具不注册，而非运行期拒绝）。
7. **写入前审批**（`confirmWrites` → 所有 write 工具 `ask`）。
8. **只读/读写模式**（`writeEnabled` 区分 write/archive/link/forget/import）。
9. **工作区排除（停用但不删数据）**（`excludedWorkspaces` + guard + guidance 消失）。
10. **Source 参与模式四通道**（recall/write/projection/maintenance = off/manual/automatic）。
11. **自动 idle review**（继承对话维护 pass，spawn/fork provider、静默、频率/每会话上限/上下文/输出预算、watermark、agent-team 暂停）。
12. **文档冷归档 + 先写 cold-reference**（归档前在 Space 留索引记忆）。
13. **Memory Space 自动选 Provider 策略**（manual/automatic + 硬规则 + 理由/置信度）。
14. **非破坏性 Space 合并**（import 保留节点/边，源默认停用）。
15. **跨机 Git 同步 + Memory reconciliation**（保留双方，人工审阅/apply，不自动裁决）。
16. **ZIP Pack 导出/检查/导入 + 墓碑/归档/合并**。
17. **快照压缩剥离**（瞬态记忆不进摘要；压缩后恢复 runtime 段）。
18. **运行时 BM25 召回实验**（增量 added/expired、交错、压缩 checkpoint）。
19. **技能自演化/回测/自动采纳**（建议→draft→回测→adopt；自动采纳默认关、每日上限、回归即停）。
20. **脑标保存到记忆 + 回执**（候选可编辑；Agent 决定/working memory/profile/Space；回执标明去向）。
21. **turn memory bar + 保存回执 + 状态页**（本轮读写可见）。
22. **legacy 会话/设置/显示模式迁移与 repair CLI**。

---

# 2. dsh-prime-memory（c-d1718171f7，v0.30.0，commit a41efbfa）

## 2.1 范围与角色

- **角色**：分层蒸馏记忆（L0 原始对话 → L1 原子记忆 → L2 场景 → L3 画像）+ 后台 Runner 蒸馏 + 前台有界召回注入；另有知识图谱投影、激活槽位、技能结晶、外部记忆驱动、Markdown 投射/反向同步、矛盾冻结、成本账本、人格泄露审计、TUI 命令面。`case` 一句话：前后台隔离 + 两段式注入确认。
- **源码可见性：partial（服务端 dist 全；client 缺）**：`dist/**` 411 个文件（`index.js`、`hooks/*`、`pipeline/*`、`store/*`、`tools/*`、`graph/*`、`ext-memory/*`、`memport/*`、`audit/*`、`skills/*`、`clients/*`、`stats.js`、`tui-command.js`、`config.js`、`settings.js` 等）；README.md（76KB 中文）、CHANGELOG、ENGINEERING-NOTES；`cordis.patch.yml`、`dsh.plugin.json`。
  - **缺**：`dist/client.js`（package.json `exports["./client"]` 与 `dsh.client` 声明，但快照无该文件）；`locale/`、`assets/` 未在快照 → 面板/卡片/设置页实现不可见；`dist/tools/skills.js` 与 `slots.js` 可见，但 client 的 11 个 tab 只能从注释/README/端点反推。
  - **外部依赖**：`dsh.plugin.json`/package.json 声明 `pluginDependencies: ["dsh-reference-session-collector"]`（L0 历史投影读面；缺失时退化）；需 Node ≥22.16、`node:sqlite`、`@node-rs/jieba`、`sqlite-vec` 等（case 边界）。
- **注入**：`inject = ["llm","tools","systemPrompt","connection","webServer"]`（dist/index.js:92）；`name` 运行时为 `dsh-memory-plugin`（case 正文/索引）；`dsh` bundle patch；`Config` 必须是插件导出的 `Config`。
- **不负责**：通用知识库；召回文本显式包装"仅供参考"（case 边界）。

## 2.2 模型工具（23 个 `memory_*` + 槽位 3 + 技能 4；`dist/tools/index.js`）

### 2.2.1 23 个记忆工具（`name:` 23 条，`defineTool` 23 次；`tools/index.js:201-2136`）

| 名称 | 组 / 默认注册 | 读/写/管理/查询 | 作用与关键行为（参数） | 证据 |
|---|---|---|---|---|
| `memory_search` | 核心读 / **始终注册** | 查询 | L1 结构化搜索；参数 `query`、`limit`（默认 5，夹 1–20）、`type`（按类型过滤）、`include_expired`、`as_of`（ISO 回放历史）、`follow_supersede`（0–5 代后继，反查"被谁取代"）；默认只给仍有效记忆；返回 `items`：id/content/type/scene_name/score；门3 显式传参时附 `state`(六态)/`valid_from`/`valid_to`/`valid_to_source`/`superseded_by`/`supersede_chain`/`superseded_by_me`，退场行附 reason/verdict/pair_id/conflict_type；按会话档位/族过滤；off/只写返回 `notice` | tools/index.js:201-360；README:523-551
| `conversation_search` | 核心读 / 始终 | 查询 | L0 原始对话搜索（已脱敏，带时间戳节选）；`query`、`limit`；全库检索（受档位/注入拒读门） | tools/index.js:582-645
| `memory_read_scene` | 核心读 / 始终 | 读 | 读 L2 场景块（scenes 目录 `.md`）或 L3 画像（`persona-chat.md`/`persona-work.md`）全文；参数 `path` | tools/index.js:646-684
| `memory_receipts` | 核心读 / 始终 | 查询/审计 | 回溯 L1 去重决策出处：`record_id` 问"出自哪轮、候选池、结论"；`run_id` 问"那轮都判了什么"；`limit`；返回结论与输入指纹、**不含正文**；record id 每轮新铸故按 record 通常只 1 条 | tools/index.js:1883-1949；README:585-595
| `memory_write` | `mutate` / 默认**开** | 写（管理） | 写操作统一入口，按 `action` 派发：`add`(content) / `update`(record_id+content) / `delete`(query 或 ids，默认 1、上限 10) / `import`(records，上限 200)；另有 `scene`、`priority`、`source_id`、`items`；四动作均需 `memoryMutate`；新事实 add，改已知 record 用 update；update=产新版本+旧行退场+图谱重投 | tools/index.js:984-1058
| `memory_add` | `legacy` / **默认封印** | 写 | 直接写 1 条 L1（显式"记住/记下 X"）；`content`、`scene`、`priority`；需高权限；不用于对话过程 | tools/index.js:1059-1084
| `memory_import` | `legacy` / **默认封印** | 写 | 批量导入外部记忆（`records` 数组，上限 200）；`source_id`、`items`；只做结构校验与批内重复拦截，不裁决语义冲突（配合 memport）；需高权限 | tools/index.js:1085-1148
| `memory_delete` | `legacy` / **默认封印** | 写 | 退场（软删）与 query 相关记忆或精确 `ids`，默认 1、上限 10；`items`；需高权限；保留行+闭合 valid_to+取代标记，撤 FTS/向量；可恢复 | tools/index.js:1149-1190；README:498-506
| `memory_update` | `legacy` / **默认封印** | 写 | 修订一条 L1：`record_id`+`content`（`scene`/`priority`）；造新版本（version+1、新 id）→ 旧行 `superseded` 软删 → 图谱对 [旧,新] 重投；需高权限 | tools/index.js:1191-1220；README:553-565
| `memory_search_graph` | `graph` / 默认开 | 查询 | 搜索知识图谱实体节点（人物/项目/组织/工具/地点），返回当前状态摘要；`query`、`limit` | tools/index.js:1221-1280
| `memory_expand_graph_node` | `graph` / 默认开 | 查询 | 展开节点：全部 facts（含历史值与生效区间）、关系边、来源 record id；`id` | tools/index.js:1281-1339
| `memory_reproject` | `graphAdmin` / **默认封印** | 写（管理） | 强制把指定 L1 记录重投图谱（抹"已投影"凭证、高优先级入队）；`record_ids`/`items`；前提：图谱开关（部署 `graph.enabled` 或概览「知识图谱」live 开关） | tools/index.js:1340-1401；README:553-565
| `memory_migrate_relation` | `graphAdmin` / **默认封印** | 写 | 迁移图谱关系（源导语义）：校验 `source_record_ids` 全部现存未退场 → 闭旧边/出新边 → 新增承载新关系的 L1 源记录；`from_node_id`、`relation`、`old_to_node_id`、`new_to_node_id`、`source_record_ids`、`content`、`items`；需高权限 | tools/index.js:1402-1544
| `memory_graph_admin` | `graphAdmin` / **默认封印** | 管理 | 图谱投影运维通道（绝不直写 `graph_*` 表）：`action="rebuild_preview"` 报告将清理行数等；`dry_run` | tools/index.js:1545-1719
| `memory_ruminate` | `ruminate` / 默认开 | 管理（整理） | 反刍统一入口：`action="run"`(缺省) 冲刷未蒸馏缓冲，跑一轮 L1 抽取 → L2 → L3；不清库不改 L0；无缓冲则轻量 L2/L3 刷新 | tools/index.js:1720-1751
| `memory_ruminate_cancel` | `legacy` / **默认封印** | 管理 | 取消正在进行的反刍；已蒸馏保留、未消费 pending 维持 | tools/index.js:1752-1773
| `memory_ruminate_status` | `legacy` / **默认封印** | 查询 | 反刍状态/进度（是否运行、阶段、已完成/总会话）；工具描述注明 Web GUI 对话中"模型可调用工具列表不包含" | tools/index.js:1852-1882
| `memory_room_review` | `room` / 默认开 | 管理 | 孤儿记忆（无 Room 绑定）逐个复查：`action`（next 等）、`id`、`rooms`；带候选 Room 与词表 | tools/index.js:1774-1851
| `memory_room_admin` | `room` / 默认开 | 管理 | Room 分类管理（目录粒度）：`action`（list/merge/rename/retire 等）、`slug`、`label`、`description`、`from`、`to` | tools/index.js:364-521
| `memory_migrate_workspace_identity` | `mutate` / 默认开 | 管理（迁移） | 把历史按目录写入的 workspace_id 键迁移到 git 仓库根键（配合 `workspaceIdentity="git-common"`）；`apply`（默认 dry-run） | tools/index.js:522-581
| `memory_conflicts` | `conflict` / 默认开 | 查询 | 列出矛盾冻结待裁决对：`pair_id`、双方正文、LLM 建议胜负；`limit`；冻结不自动裁决双方都不改写 | tools/index.js:1950-2020
| `memory_conflicts_rejected` | `conflict` / 默认开 | 查询 | 列出被丢弃的冲突决策（LLM 输出不满足 pair 格式）：`reject_id`、原始正文、原因、批次；`limit`、`created_before` 分页 | tools/index.js:2021-2088
| `memory_resolve_conflict` | `conflict` / 默认开 | 管理（裁决） | 裁决一条待裁决对：`pair_id`、`outcome`=`winner`/`loser`/`both`/`defer`；winner/loser 使败方退场，both 都保留，defer 不关闭、重置超时并累计复看；需先开 `conflictFreeze` | tools/index.js:2089-2136

### 2.2.2 槽位 3 件（`dist/tools/slots.js`；`cfg.tools` 开即注册，不参与封印；读受档位门控，写受 `memoryMutate` 门控）

| 名称 | 作用 | 证据 |
|---|---|---|
| `memory_slot_list` | 列出全部激活槽位（active slot：跨会话持久规则/待办/锚点/指针）；读档位门控 | slots.js:26-103 |
| `memory_slot_write` | 写一个激活槽位；`pinned=true` 的 open 槽位常驻注入每轮；`refs` 的 L1 record_id 必须真实存在否则拒；需 `memoryMutate` | slots.js:104-172 |
| `memory_slot_close` | 关闭槽位（done/dropped）；关闭后不再常驻注入但可列出；需 `memoryMutate`；`refs` 解析/退场跟随 | slots.js:173+ |

### 2.2.3 技能 4 件（`dist/tools/skills.js`；经 `seals.reg('skills', …)`，功能开 `skillsEnabled` 且 `toolSkills` 未封印才注册；写需 `memoryMutate`）

`memory_skill_list`（列表/状态/档位/覆盖会话数）、`memory_skill_read`（正文与步骤）、`memory_skill_pin`（固定/取消固定，防闲置归档）、`memory_skill_archive`（归档，可给原因）。证据：skills.js:6-140；README:573+。

**计数差异/补充（重点）**
1. **23 与 envelope 一致**（23 个 `name:`；`defineTool` 计数 24 = 1 行 import + 23 调用）。但 **23 不含槽位 3 件（slots.js）与技能 4 件（skills.js）**；全插件模型工具注册点 = **30**。另外 **10 个动作型工具**（memory_write 4 动作、memory_ruminate 2 动作、memory_room_admin 多动作、memory_room_review、memory_graph_admin、memory_resolve_conflict）以单一工具名承载多动作。
2. **默认注册面 ≠ 23**：`toolGraphAdmin=false`、`toolLegacy=false` → **默认封印 `graphAdmin`(3: reproject/migrate_relation/graph_admin) + `legacy`(6: add/import/delete/update/ruminate_cancel/ruminate_status)**，共 9 个默认不注册；其余 `room`(2)、`graph`(2)、`ruminate`(1)、`conflict`(3)、`mutate`(2)、核心读(4) 默认开 → **默认 14 个记忆工具 + 3 槽位 = 17**（技能默认关 `skillsEnabled=false` → 0；开启并解封后最多 30）。
3. **5 个显式写工具**：`memory_write`（mutate，默认注册）+ `memory_add`/`memory_import`/`memory_delete`/`memory_update`（4 个都在 **legacy 默认封印组**）→ 默认仅 `memory_write` 可写；另 `memory_reproject`/`memory_migrate_relation`（graphAdmin 封印）、`memory_slot_write`/`memory_slot_close`（需 memoryMutate）、`memory_resolve_conflict`（conflict 组）。**envelope 的 write_methods=5 字面对，但未说明 4/5 默认不可见**。
4. **README 只文档化 3 个**（memory_search / conversation_search / memory_read_scene）；README 说"补齐 12 个"是粗略说法，实际 23 个名字 + 槽位/技能。
5. `memory_ruminate_status` 的工具描述自己声明"在 DSH Web GUI 的对话中无法直接调用（模型可调用工具列表不包含）"——需在快照/实现中核对是否被宿主过滤；至少说明它是 legacy 封印 + 可能 UI 隐藏（**差异/待核**）。

## 2.3 命令 / CLI / HTTP / RPC / 面板

| 名称 | 子命令/方法 | 作用 | 证据 |
|---|---|---|---|
| `/memory`（TUI/斜杠唯一命令） | `status`(默认)；`records`；`conflicts`；`rooms`；`scenes`；`ext`；`switch`；`on\|off`；`injected`；`rebuild`；`help`/`?` | 10 个功能子命令 + `help`/`?`（共 11 个动词）。flags：`--json`、`--all`、`--last`、`--session=<id>`、`--n=<1-40>`、`--yes`。输出约定：单行≤100、总行≤40、无 ANSI。仅 `on\|off --yes` 是写（同时拨 recall+capture+distill，写后回读 `applied`/`effective`/`drift`）；无 `--yes` 均 dry-run；`rebuild` 只做影响面预估并拒绝写入（"只能在 Desktop 面板触发"）；命令服务缺席时老宿主不激活/不报错 | dist/tui-command.js:1-220；README:610-632；case a6；envelope commands=1 ✓（子命令远多于 envelope 描述） |
| Desktop/Web RPC（自建路由） | `POST /dsh-memory/rpc/<短名>`（80 个短名；白名单 = `MEMORY_ENDPOINTS`，前缀 `/dsh-memory/rpc`） | 另注册 `POST /api/dsh-memory/<method>` 精确 Fetch 路由（0.1.5 共享通道 interceptor 是单槽，多插件会冲突）；端点全集 80：stats/token-cost/session-mode-get/set/wing-overview/rooms-get/rooms-export/room-register/room-admin/wing-backfill/keyword-backfill/redistill-backfill/session-stats/settings-get/set/list-records/records-meta/records-delete/receipts/conflicts/conflict-resolve/conflicts-rejected/graph-search/graph-node-get/graph-preview/record-links/graph-cleanup-dead/scenes/persona/log-tail/trace-tail/rebuild-status/start/cancel/ruminate-status/start/cancel/llm-providers/llm-models/embedding-state-get/drsc-health/embedding-source-set/embedding-download-start/cancel/embedding-model-delete/embedding-runtime-cancel/embedding-reindex/cancel/records-retired/records-restore/cleanup-retired/snapshots-list/snapshot-restore/memory-sources-list/add/retire/memport-scan/skills-list/skills-detect/session-recalled/recall-feedback/workspace-relink/mem-export/mem-run-status/mem-reconcile/mem-sync/mem-orphans/skills-action/ext-drivers-list/ext-driver-probe/ext-sync-status/ext-conflicts-list/ext-conflict-resolve/ext-config-arm/ext-config-enable/ext-import-start/status/cancel/ext-driver-upsert/ext-driver-remove | dist/stats.js:74-170；README:498-530；case envelope（未计数） |
| RPC 安全围栏 | DNS-rebinding/跨站防护 | ① Host 指向 loopback / 命中 `--trusted-host` / 命中 `--host` 绑定地址；② `sec-fetch-site` 不得 cross-site；③ 带 Origin 时必须是本监听 authority；非用户鉴权 | dist/stats.js:183+；trusted-hosts.js |
| Web 面板 / 设置页（client 缺） | — | 记忆库面板 **11 个 Tab**（注释只举例 Graph/Records/Rooms/Scenes/Conflicts/…）；设置 → 记忆：**概览**（状态卡/统计瓦片/开关/蒸馏模型/语义检索/嵌入源本地模型目录/存量回填与整形/知识图谱开关/记忆库侧栏开关）、**成本** Tab（按模型分色折线、日/周/月、近 N 天窗口、L1/L2/L3 过滤、层级×时间窗口表、按模型累计）、**日志** Tab（trace 查看）、**蒸馏面板**、**记忆库侧栏/浏览器**（Records/Graph/Rooms/Scenes/Skills/Slots/Conflicts/Sources/外部记忆/导入导出/归档清理/状态）；会话输入栏**记忆档位 pill**（自动/日常/工作/关闭）+ 只写开关 + 会话信息区（命中/攒批进度/产出/消息数/异常行/全局摘要）；`dsh-memory/session-stats` 端点（纯内存注册表+索引 COUNT，零文件 I/O；忙 2s/静 5s 轮询） | README:139-140, 198-222, 351；stats.js；`case` 正文；**完整 11 Tab 清单未知**（client 缺） |
| 会话投影（跨插件） | `memorySlots`、`memoryRecall` 投影 | `registerSlotsProjection` 注册 `memorySlots`（常驻槽位；消费方 `dsh-brief-sidebar`）；`registerRecallProjection` 注册 `memoryRecall`（本会话"已注入且未被压缩覆盖"的召回集，会话感知）；宿主约定：不注册时 key 从快照消失（capability absence） | dist/index.js:68-69, 861-869；projection/slots.js、projection/recall.js |
| 安装/CLI | `dsh plugin add dsh-prime-memory`；`dsh.plugin.json`；`cordis.patch.yml` 顶层裸 patch | bundle 自动挂载 `id: dsh-memory`；profile 覆盖要顶层裸 patch 行（不要 insert，否则 duplicate id） | README:76-91, 327+；cordis.patch.yml；case a18 |
| 外部记忆驱动 | `ext-*` 端点（12 个） | 驱动列表/探测/同步状态/冲突/裁决/配置 arm/enable/导入 start/status/cancel/upsert/remove；配置 `extMemory` 为事实源（`ext_drivers` 表只是运行态镜像） | stats.js；config.js:259-304；dist/ext-memory/** |

**差异**：envelope `commands: 1` 只算 `/memory`；80 个 RPC + 3 个会话投影 + 11 面板 Tab 均未在 envelope；TUI 是四插件里唯一自带终端只读面板的（README 单列"TUI 终端面"）。

## 2.4 宿主接缝

| 接缝 | 触发与行为 | 证据 |
|---|---|---|
| `session/event`（capture） | 按轮缓冲 `user/assistant/tool` 事件，清洗（`stripCodeBlocks`、`maxMessageChars=4000`、`redactSecrets=true`）、`startFloor` 冷启动保护；`turn/end` 登记水位并 `runner.enqueue(sid, messages, mode)`（**只入队不同步蒸馏**）；L0 正文写停（只留水位），历史读面交 DRSC 投影；resume 从宿主日志补收 bracket 完整、未过水位的尾部轮次 | dist/hooks/capture.js:100-185；case a7,a8；README:128-150 |
| 注入确认钩子（capture 侧） | 在 `source.kind` 过滤**之前**用 message id 确认注入是否真进会话日志（`user/message`）→ `confirm`/`dedupe.mark`；被覆盖/取消则不标记 | capture.js:130-140；case a8,a11；recall-ack.js:1-35 |
| `agent/pre-step`（recall） | `{prepend:true}`：先 `expirePendingInjections`（超时 5 分钟降级标记）→ `await next()` → 门禁：`enabled`、档位 `off`、`resolvedRecall`、只写覆盖、只在新 user 来源消息的步骤；取 mode owner（子代理沿 parentSession 上溯首个显式档位）；检索 → 门2 时效过滤（`validity.tieringEnabled`）→ 会话去重（压缩后增强轮跳过）→ 预算裁剪（每记忆 500 / 总 2000 字符）→ 构造 `<relevant-memories>` 消息（`source:{kind:"plugin:memory",form:"recall"}`，**插在用户新消息之前**：`[injection, ...decision.messages]`）→ `registerPendingInjection` → trace/usage/recalled/occupancy 记账 → 返回 `{kind:"enter"}` | recall.js:314-579；case a9,a10；README:128-150 |
| 注入确认（recall-ack） | pending 容量 64、超时 300000ms（5 分钟）；捕获侧 `user/message` 确认才 `dedupe.mark`；超时降级照常标记（一次性 warn） | recall-ack.js:1-35；case 失败项 |
| `agent/pre-step`（obsolete-notice） | 用户把某记忆判为过时（recall feedback -1，`recallFeedback.announce` 默认开）→ 下一轮注入 `<system-reminder>` 列出"刚被判定已过时并已退场"的记忆（≤8 条，超出折叠），要求模型勿引用并更正；`source:{kind:"plugin:memory",form:"recall"}`，prepend | dist/hooks/obsolete-notice.js:1-80；README:498-512（recall-feedback） |
| `agent/pre-step`（slot-recall） | 每步：`slots.expireDue()` 机械过期（validUntil）→ 取 always-on 槽位（`maxAlwaysOnBytes=2048`）→ 每 turn 去重闸（`TurnInjectGate`）→ `<system-reminder>` 消息 prepend；压缩/清空重建 agent 时复位，`compaction/end` 无 error 作废记账允许同回合重注 | dist/hooks/slot-recall.js:20-100 |
| `agent/pre-step`（skill-recall） | 技能注入：active 技能按预算（`maxPerTurnBytes=600`、`maxSkillCatalogBytes=2048`）注入；压缩/清空重注；默认技能功能关 → 零表面积 | dist/hooks/skill-recall.js；config.js:321-334 |
| 系统提示 **稳定区** | `agent.ctx.systemPrompt.context({name:'memory:profile', order:510, interpolate:false})`：L3 画像（auto 档合并 chat+work 分组；纯档单族）+ 工具指南 `MEMORY_TOOLS_GUIDE`（仅当 tools 注册且稳定内容或本轮召回命中 >0）；空串物理离场；`text()` 内记 occupancy 份额；`recalled` 投影会话化 | recall.js:590-760 |
| `session/event`（compaction） | `compaction/end`（无 error）：`PostCompactionTracker` 标记下轮"定向增强召回"（跳过去重、画像立即重注、占用账本归零、消费即清）；`reconcileSupersededFromSession` 从 `surface.nodes` 对账"正文被摘要取代"的已注入记忆（可撤销误标）；`agent/created{source:'compact'\|'clear'}` 重置 dedupe/recalled/ledger（compact 保留裁决凭证、clear 整表清） | recall.js:252-290, 607-666；README:128-150 |
| `agent/created` | 补注册 `memory:profile` context 到已存在/新 agent；`payload.source`=compact/clear 时复位 | recall.js:758+；README:198-222 |
| 后台 Runner | 队列 `live/graph/ext-sync/rebuild`，`live` 优先；`capture` 的 `turn/end` 只 `runner.enqueue` 不阻塞；蒸馏：L1 抽取/去重 → L2 场景 → L3 画像；`setAfterRun(recall.invalidateProfile)` 使画像 TTL 失效 | runner.js:391-415；case a14；README:128-150, 166-172 |
| 定时/周期 | 人格审计定时器（`audit.intervalMs=86400000`）；外部记忆 pull 定时（`extMemory.pull.intervalMs=900000`）；L3 `interval=20` 新记忆触发；L2 `minNewMemories=5`；idle 抽取 `idleSeconds=300` / `backgroundMessages=10` | config.js:214-258, 401-407；README:173-198 |
| `tools/pre-execute` / 高权限 | `memoryMutate` 默认 false；写/删/槽位/技能写工具都检查并返回"未开放：请开启高权限模式"提示（不是硬报错）；`memory_search` 等在 off/只写会话返回拒读提示 | tools/slots.js:2-3, 14-22；skills.js:2-3；tools/index.js 头部 |
| 子代理 | 档位/召回 owner 沿 `parentSession` 上溯（环检测）；工具失败 fallback；只写/off 不被子代理绕过；`memory_search` 等读工具按 owner 门禁 | tools/index.js:120-190；recall.js:298-314；case a13 |

**注入位置/顺序**：召回消息 **prepend 在用户新消息之前**（`[injection, ...decision.messages]`，不同于 mnemon 的 append）；`<relevant-memories>` 包裹；obsolete/slot 注入也用 `<system-reminder>` 消息 prepend；稳定区（L3 画像+工具指南）走 system prompt context(order 510)。同会话去重：默认已注入不再注入，压缩后重置；被更新的记忆换新 id 不受旧压制。

## 2.5 存储与格式

| 项 | 观察 | 证据 |
|---|---|---|
| 数据根 | `dataDir` 默认 `$DSH_HOME/memory`（`~/.dsh/memory`）；`resolveDataDir`；不可写 → `storageOk=false` 停用记忆但 DSH 启动 | config.js:191；index.js:106-140；case a4,a5 |
| 主检索库 | `memory.db`（SQLite）：`l0_conversations`、`l0_watermark`、`l0_fts`、`l0_vec`、`l1_records`、`l1_receipts`、`l1_fts`、`l1_vec`、`conflict_pending`、`conflict_rejected`、`embedding_meta`、`graph_nodes`、`graph_edges`、`graph_concepts`、`graph_projection_jobs`、`graph_job_records`、`graph_projected_records`、`graph_node_vec`、`graph_concept_vec`、`scene_recluster_jobs`、`token_cost`（另 ext 表 6 张：`ext_drivers`/`ext_shadow`/`ext_outbox`/`ext_conflicts`/`ext_cursor`/`ext_import`） | dist/store/sqlite.js；ext-memory/store 等 |
| 双写事实源 | **JSONL 事实源（只增不改）+ memory.db 主检索库**；JSONL 目录/文件：`conversations/`、`records/`、`scenes/`（chat/work 分族）、`persona/`（`persona-chat.md`/`persona-work.md`）、`state/`、`pending/`、`snapshots/`、`audit/`、`trace/`、`logs/`、`models/`、`runtime/`、`rebuild` 归档（目录名来自 README 存储布局与代码路径） | README:286-296；index.js:5-8, 381-407；store/* |
| 会话/档位/槽位 | `session-modes.json`（会话档位与只写覆盖）；`slots.json`（激活槽位）；`embedding-source.json`（嵌入源）；`session-recalled`（已注入集/取代/路归因，L1 快照）；`retire-journal.jsonl`（退场日志）；`snapshots/l1-<时间戳>-<原因>/`（清理前全库快照） | store/session-modes.js:41；store/slots.js:376；store/l1-snapshot.js:48-52；store/retire-journal.js:45 |
| L0 写停 | L0 正文三表（`l0_conversations`/`l0_fts`/`l0_vec`）与 JSONL 事实源已"退役"，本地只留水位（`l0_watermark`）做恢复幂等；历史读面交 `dsh-reference-session-collector`（DRSC）投影；蒸馏直传不经 DRSC；`rebuild.factSource=local\|drsc`（drsc 需显式，collector 缺失报错中止不清库） | capture.js:111-175 注释；config.js:312-320；README:286-296；case d5 |
| 轨迹/日志 | `trace/trace-<day>.jsonl`（`trace.enabled=true`、`retentionDays=14`、`captureContent=false`）；`retire-journal.jsonl`；`audit/persona-leak.json`（人格审计报告）；`state/*`；`log-tail`/`trace-tail` RPC | store/trace.js:69-80；audit 模块；stats.js |
| 快照/清理 | `snapshots/l1-...`：`cleanup-retired` 删除前先落全库快照并按内容哈希校验（不一致中止且一条不删）；`snapshots-list` 列合法清单；`snapshot-restore` 只收快照目录名；默认干跑；`unretire:true` 才回召回；`stillRetired` 如实报 | README:498-512；store/l1-snapshot.js；stats.js |
| 外部记忆表 | `ext_drivers`（配置镜像）、`ext_shadow`、`ext_outbox`、`ext_conflicts`、`ext_cursor`、`ext_import`；配置 `extMemory` 是事实源；`ext-driver-*`/`ext-conflict-*`/`ext-import-*` 端点 | dist/ext-memory/*；config.js:259-304 |
| 并发/降级 | SQLite WAL；`agent/created` 对账；锁/超时（蒸馏/嵌入/pack）；`cleanupOrphanTmp` 启动清理孤儿临时文件；`storageOk=false` 时跳过 store 与捕获/蒸馏注册 | index.js:116-140；case a4 |

## 2.6 检索与排序

| 维度 | 观察 | 证据 |
|---|---|---|
| 三策略 | `recall.strategy = keyword \| embedding \| hybrid`（默认 `hybrid`；embedding 默认关闭 → 实际 FTS/BM25；hybrid 用 **RRF k=60** 融合）；`scoreThreshold=0.3` | config.js:436-456；README:286-296；case envelope |
| 嵌入三态 | 关闭（默认，纯 BM25/FTS）/ 远程（OpenAI 兼容 `/embeddings`，需 `embedding.*` 四件套）/ 本地（内置模型目录：BGE small 中文、EmbeddingGemma 300M、BGE-M3；ONNX 量化 CPU 推理；独立 worker；transformers.js 运行时装进数据目录 `runtime/`）；设置页可运行时切换；切换失败保持旧源；维度变化重建向量表；`embedding-source.json` 持久化；部署上限 AND 运行时选择（`allowLocalModels`/远程四件套） | README:296-325；config.js:457-476；embedding-source/embedding 模块 |
| 召回预算 | `maxResults=5`、`maxCharsPerMemory=500`、`maxTotalRecallChars=2000`、`timeoutMs=5000`；`graphWarmupDelayMs=3000`；`includePersona=true`、`includeSceneNav=true`；`applyRecallBudget` 裁行（截断是引流，工具路径返回全文） | config.js:436-456；recall.js:520-540；case a3；README:327-415 |
| 时效衰减 | `相关度 × max(0.5, 0.5^(距上次更新天数/30))`；`decayHalfLifeDays=30`（0=关）；地板 0.5 保证老记忆最多损失一半排序分 | config.js:446；README:128-150 |
| 域/族过滤 | 会话档位 auto 不过滤、chat/work 纯档只查本族；off/只写拒读；工作区/族；`scopeFence`（默认关；跨仓软减权 0.2，非硬排除）；`hall`（wing 域）默认 `WING_DEFAULT_ENABLED`；`workspaceIdentity=cwd\|git-common` | tools/index.js:120-190；config.js:436-455；README:198-222 |
| 记忆有效性过滤 | 默认注入过滤 disputed/superseded/retired；门2 `validity.tieringEnabled`（默认关）剔除 `expired`、保留并标注 `expired_suspect`；`include_expired`/`as_of`/`follow_supersede` 供工具显式查；`classifyValidity` 六态（current/historical/expired/expired_suspect/superseded/retired） | README:523-551；config.js:245-248；recall.js:470-490 |
| 语义/词法混合 | `hybrid`（RRF k=60）；`keyword` 关键词；`embedding` 向量；`graphWarmupDelayMs` 等待图谱预热；`recall-feedback` 可低分沉底/高分上浮（`affectRank=true`）、0 分硬剔除（`excludeZero=false`，默认关）；`keyword`/`redistill` 回填（默认关）补 keywords/usage_scenario | README:296-325；config.js:429-435；stats.js |
| 记忆空间/图谱检索 | 图谱：`memory_search_graph`/`memory_expand_graph_node`；图投影是 L1 派生（`graph_*` 由当前事实重算，零无源事实；边可沿 `sourceRecordIds` 回查） | README:553-565 |
| 失败/降级 | 召回超时/检索抛错 → 直接返回原 decision（本轮无注入）；嵌入不可用 → 退回纯 FTS；`storageOk=false` 停用；投影/对账失败只 warn；蒸馏失败按会话退避重试；`routeHealth`/`drsc-health` 健康 | recall.js:314-390, 560-580；case 失败项；README:470-485 |

## 2.7 注入与可见面

- **推送/拉取**：混合。稳定区（L3 画像 + 工具指南，system prompt context order 510）每步可读；召回命中作为消息 prepend（`<relevant-memories>`）；槽位/技能/过时播报也用消息 prepend（`<system-reminder>`）；L2 场景块/L3 画像由 `memory_read_scene` 拉取；图谱/槽位/技能按工具拉取。
- **首轮/每轮/命中/压缩后**：每个"有新的用户来源消息"的步骤才注入；默认同会话去重；压缩（`compaction/end`）后下一轮做一次增强召回（跳过去重、画像重注、账本归零）；`agent/created{compact|clear}` 重置；被更新的记忆换新 id 不受旧压制。
- **注入格式**：`<relevant-memories>\n以下是当前对话召回的相关记忆，不代表当前任务进程，仅作为参考：\n\n- [type|scene] content…\n\n</relevant-memories>`；外部记忆行附 `（via external:<driver>）`；疑似失效附 `（疑似失效:有效期来源不可信）`；`<system-reminder>` 用于槽位/过时播报/技能。
- **来源标记**：`source:{kind:"plugin:memory", form:"recall"}`（v4 生产方自有 kind；会话流 UI 显示"上下文注入 · memory"；v3 旧形状读侧兼容）；TUI `/memory injected` 显示 `[已取代]`、`(lane)`；`memoryRecall` 投影取"本会话已注入且未被压缩覆盖"集合。
- **去重**：按 agent/session 记录已注入 id；`recalled` store 持久化；`supersededOf`/`lanesOf`；`memory_receipts` 回溯。
- **未调用回退**：不命中则不注入（零注入是正确状态）；画像/指南为空则物理离场；技能/槽位/外部记忆默认关；`memoryMuate` 关时不开放写；`storageOk=false` 全部停用。
- **"记忆指南"**：`MEMORY_TOOLS_GUIDE` 仅当工具已注册且（有稳定内容或本轮命中）才附在稳定区末尾；`obsolete-notice`、`slot-recall`、`skill-recall` 是独立提示通道。

## 2.8 写入、信任与审批

| 项 | 观察 | 证据 |
|---|---|---|
| 显式写 | `memory_write`（4 动作）、`memory_add`/`import`/`delete`/`update`、`memory_ruminate`（后台整理）、`memory_reproject`/`migrate_relation`、`memory_resolve_conflict`、`memory_slot_write/close`、`memory_skill_*`；`/memory on\|off --yes` | tools/index.js；tui-command.js |
| 自动写 | 后台蒸馏 L1/L2/L3；idle 抽取（`extract.idleSeconds=300`、`backgroundMessages=10`）；L2（`minNewMemories=5`）；L3（`interval=20`）；反刍/重建；技能结晶（`skills.enabled=false` 默认）；外部记忆 pull（默认关） | config.js:214-258, 321-334；README:166-172 |
| 高权限门 | `memoryMutate=false` 默认；写/删/槽位/技能写都检查；未开返回提示；`memory_add/import/delete/update` 在 legacy 组默认还不可见 | live settings（config.js:88）；tools 提示文案 |
| 审批/确认 | **无宿主 `tools/pre-execute` ask 审批**（unlike mnemon `confirmWrites`/auto）；改为 `memoryMutate` 总闸 + 工具显式要求（"仅当用户显式要求"）；`memory_delete` 默认只退场 1 条、批量需精确 ids；`memory_import` 单次 ≤200；`memory_resolve_conflict` 需先开 `conflictFreeze` | tools/index.js；README:498-530 |
| 信任/来源 | 本地默认；`recallFeedback` 用户可判"已过时"→ 播报并退场；external 记忆带 `via external:<driver>` 归因；蒸馏 LLM 输出不可信 → 逐项校验/丢弃；证据链 `memory_receipts`；审计默认只报告不删 | README:173-198, 498-512；recall.js |
| 去重/合并/替代 | L1 去重（`intraBatchDedupe=true`、`intraBatchCosine=0.92`、`dedupRetryCap=5`、候选池 `candidatePool=5`）；`update`/`merge` 取代旧行（`superseded`，可恢复）；`memory_update` 版本行；`conflictFreeze`（默认关，`maxPending=100`、`timeoutDays=30`）停放冲突对不自动裁决；`resolve_conflict` winner/loser/both/defer；`memory_conflicts_rejected` 留痕；`memport` 预筛（3-gram Jaccard / 2-gram Dice，dup≥0.62、conflict-candidate≥0.30） | config.js:214-258, 249-258；README:553-600；dist/memport/prefilter.js |
| 失败方向 | 蒸馏失败退避重试/失败计数；`routeHealth`；`storageOk=false` 停用；写失败不落库；`memory_import` 不替调用方裁决；`conflict` 裁决可逆；`cleanup-retired` 快照门禁失败即中止；外部驱动双闸（push/pull/allowHardDelete 默认 false） | README:498-530；config.js:259-304 |

## 2.9 生命周期

- **退场/恢复/清理**（重点，README 专章）：`memory_delete`/`dsh-memory/records-delete`（软删：保留行+闭合 `valid_to`+取代标记，只撤 FTS/向量；默认 1 条；可恢复）；`records-restore`（清退场标记+重建索引）；`cleanup-retired`（唯一不可逆，默认干跑；先落全库快照并按内容哈希校验，不一致中止且一条不删）；`snapshots-list`；`snapshot-restore`（只收目录名；幂等 upsert；默认干跑；`unretire:true` 才回召回；`stillRetired` 报未回）；三条退场路径（裁决判负/去重取代/人工删除）共用同一原语。
- **时效三档与失效链**：四轴（退场方式/有效性定性/客观持续性/现实有效期）；六态（current/historical/expired/expired_suspect/superseded/retired）；门1（退场只认取代标记，升版首启 FTS 回灌）；门2（`validity.tieringEnabled` 默认关）；门3（`include_expired`/`as_of`/`follow_supersede`）；`dsh_validity` 低频本地回填（零 LLM）。
- **人格泄露审计**：`audit.enabled=true`、`intervalMs=86400000`、`windowDays=7`、`autoRetire=false`；词表从 `$DSH_HOME/spirit` 只读推导（`persona.md` → `spirit.db: persona_current` → 内置兜底）；纯关键词（high=自称/角色名/人设行标签；medium=昵称词+边界+排除 淘宝/支付宝/宝藏/宝马）；首跑全库，之后增量；写 `<dataDir>/audit/persona-leak.json`，高危 warn；蒸馏侧 `sanitizeText` 剥人格区块、抽取 prompt 加禁令、落库前 `scrubPersonaArtifacts`（摘特征后保留，空才丢）。
- **整理/反思**：`memory_ruminate`（反刍）、`rebuild-start/status/cancel`（重建）、L2 场景再聚类（`scene_recluster_jobs`）、图谱投影/清扫（`graph-cleanup-dead`、`graph_admin rebuild_preview`）、`redistill`/`keyword` 回填（默认关）、`wing-backfill`、`workspace-relink`、`mem-reconcile`/`mem-sync`/`mem-orphans`（Markdown 投射对账/反向同步/孤儿）。
- **技能生命周期**：`skills.enabled=false`；候选/晋升（`allowPromote=false`、`minSessions=3`、`minEvidence=5`、`idleArchiveDays=90`）；`skills-*` 端点；另 `dist/skills/*`、`dist/tools/skills.js`。
- **Room 生命周期**：`room-register`/`room-admin`（merge/rename/retire）、`rooms-export`、`memory_room_review`、`memory_room_admin`；Room 是分类目录，不是记忆本体。
- **配额/上限**：`conflictFreeze.maxPending=100`；`slots.maxSlots=8`；`memory_import` ≤200；`memory_delete` ≤10；`cleanup` 全库快照；`tokenCost.retentionDays=365`；`trace.retentionDays=14`；`ext` 各项 maxItems/timeBudget。
- **遗忘/隐私**：`cleanup-retired` 物理删；`memory_delete` 软删；`capture.redactSecrets=true`（默认开，写前脱敏）；`ext` 驱动推送默认关（`push.enabled=false`）；人格审计不自动删。
- **淘汰/归档**：`memory_update` 旧版本退场累积（由 `cleanup-retired` 控制）；`snapshot-restore`；`mem-orphans`/`md disable`；`validity` 过期在注入侧隐藏但保留在索引与工具查面。

## 2.10 配置 / 默认值 / 模式

**部署配置顶层字段（`memorySchema`，35 个业务顶层键 + `live`，共 36；`dist/config.js:190-560`）**：
`dataDir`(默认 "",→`$DSH_HOME/memory`)、`family`("auto")、`scope`("global")、`workspaceIdentity`("cwd")、`capture{enabled=true,stripCodeBlocks=true,maxMessageChars=4000,redactSecrets=true}`、`trace{enabled=true,retentionDays=14,captureContent=false}`、`extract{enabled=true,minMessages=6,idleSeconds=300,backgroundMessages=10,candidatePool=5,dedupRetryCap=5,extractCheckpoint=true,intraBatchDedupe=true,intraBatchCosine=0.92}`、`l2{enabled=true,minNewMemories=5,maxScenes=12,sceneContextLimit=3,consecutiveFailCap=3}`、`l3{enabled=true,interval=20}`、`graph{enabled=false}`、`validity{tieringEnabled=false}`、`conflictFreeze{enabled=false,maxPending=100,timeoutDays=30}`、`extMemory{enabled=false,syncMode="shadow-read",drivers[],lane.maxItemsPerDriver=10,push{enabled=false,maxItems=200,timeBudgetMs=120000,settleTimeoutMs=180000,allowHardDelete=false,families="work",maxAttempts=3,backoffMs="1000,3000,10000",settleScanLimit=100},pull{enabled=false,intervalMs=900000,maxItems=2000,timeBudgetMs=120000,families="work"},requestTimeoutMs=15000,health{cacheMs=60000,failureThreshold=3,openMs=300000}}`、`memport{enabled=false,scanMaxRecords=5000}`、`rebuild{factSource="local"}`、`skills{enabled=false,inject=true,allowPromote=false,minSessions=3,minEvidence=5,maxPerTurnBytes=600,maxSkillCatalogBytes=2048,excerptChars=240,idleArchiveDays=90}`、`backfill{maxRecords=300,timeBudgetMs=1800000,concurrency=1,callTimeoutMs=240000,cancelGraceMs=15000}`、`workspaceSource{...}`、`memExport{enabled=true,root="",maxRecords=2000,timeBudgetMs=120000}`、`mdSync{enabled=false,maxFiles=2000,timeBudgetMs=120000}`、`usageScenario{enabled=false}`、`audit{enabled=true,intervalMs=86400000,windowDays=7,autoRetire=false}`、`keyword{enabled=false}`、`redistill{enabled=false}`、`narrativeTemplates{enabled=true}`、`naming{enabled=true,fewShot=true}`、`recallFeedback{enabled=true,announce=true,affectRank=true,excludeZero=false}`、`recall{enabled=true,maxResults=5,maxCharsPerMemory=500,maxTotalRecallChars=2000,timeoutMs=5000,graphWarmupDelayMs=3000,includePersona=true,includeSceneNav=true,strategy="hybrid",scoreThreshold=0.3,decayHalfLifeDays=30,scopeFence{enabled=false,crossRepoMultiplier=0.2}}`、`embedding{enabled=false,baseUrl="",apiKey="",model="",dimensions=0,maxInputChars=5000,maxInputTokens=0,timeoutMs=10000,allowLocalModels=true,respawnOnCrash=true,mirror="https://hf-mirror.com",proxy=""}`、`llm{provider="",model="",mode="host",baseURL="",apiKey="",fallbacks[],layerRoutes{l1[],l2[],l3[]},maxTokens=65536,reasoningEffort="",temperature=0.3,maxInputChars=200000,timeoutMs=120000,extractTimeBudgetMs=0,secondary{...triggerChars=20000},modelMaxInputChars=0,chunkShrinkFactor=0.6,chunkShrinkMaxSteps=4,adaptiveChunk{enabled=true},requireExplicitRoute=false}`、`hall{enabled=WING_DEFAULT_ENABLED}`、`tokenCost{retentionDays=365}`、`slots{enabled=true,inject=true,maxSlots=8,maxAlwaysOnBytes=2048,maxBodyChars=512,migrateLegacy=false}`、`tools=true`、`benchControl=false`、`live{...}`。

**`live`（volatile 运行时设置，config.js:28-160）**：`injectBootMode`("last")、`extractBootMode`("last")、`enabled=true`、`capture=true`、`distill=true`、`recall=true`、`reasoningEffort=""`、`distillProvider/Model/Chain/LayerChains/Budgets`、`distillMaxInputChars=0`、`distillTimeoutMs=0`、`distillMode=""`、`directBaseURL/ApiKey`、`embedRemote*`、`memoryMutate=false`、`extSyncMode=""`、`extPush/PullEnabled=false`、`extAllowHardDelete=false`、`extImportIsolate=true`、`mdExportMaxRecords=0`、`conflictFreeze=false`、`skillsEnabled=false`、`graphEnabled=false`、`keywordEnabled=false`、`redistillEnabled=false`、`mdSyncEnabled=false`、`memportEnabled=false`、`validityTiering=false`、`explorerEnabled=true`、`backfillConcurrency=0`、`toolRoom=true`、`toolGraph=true`、`toolRuminate=true`、`toolConflict=true`、`toolMutate=true`、`toolSkills=true`、`toolGraphAdmin=false`、`toolLegacy=false`（后 8 个=工具组封印）。

**模式**：`family` = auto/chat/work；每会话档位 `auto|chat|work|off`（`SessionModeStore`，`session-modes.json`）；**只写不读** 覆盖（三态：跟随全局/开/关）；全局 live 两轴：注入（recall）与提取（capture+distill）；启动挡位 on/off/last；`conflictFreeze` / `validity.tieringEnabled` / `skills.enabled` / `graph.enabled` 等灰度门；`workspaceIdentity` cwd/git-common；`scope` global/workspace？(`scope` 默认 global，消费侧 `normScope`)。

**默认值对账（envelope 8 项全部可核）**：recall 5/500/2000/5000 ✓；extract.minMessages 6 ✓；l2.minNewMemories 5 ✓；l3.interval 20 ✓；embedding.enabled false ✓；另外 envelope 未列但重要：`conflictFreeze.enabled=false`、`memoryMutate=false`、`skills.enabled=false`、`validity.tieringEnabled=false`、`graph.enabled=false`、`audit.enabled=true`、`audit.autoRetire=false`、`slots.enabled=true`、`recall.decayHalfLifeDays=30`、`recall.strategy=hybrid`、`recall.scoreThreshold=0.3`。

## 2.11 导入 / 导出 / 迁移 / 交接

- **Markdown 投射（MEMORY.md / 记忆库文件）**：`memExport{enabled=true, root="", maxRecords=2000}` → 记录渲染为可读 md（纯函数、不写导出时间；只写内容层不写检索轴）；全量重写、指纹一致跳过；账本（fileDigest）；`mem-export` 端点；`mem-reconcile` 四态对账；`mem-orphans` 孤儿；`mdSync{enabled=false,maxFiles=2000}` 反向同步（默认关，写库需 `memoryMutate`）；`mdExportMaxRecords` live 覆盖。
- **MMF 记忆包（memport）**：`MMF v1.1` 记忆包解析/序列化（`dist/memport/format.js`，与 `skills/memport/scripts/memport.py` 双实现、金标准 sha256 对齐）；`memport-scan` 只读预览（`scanMaxRecords=5000`）；预筛（3-gram Jaccard / 2-gram Dice；dup≥0.62、conflict-candidate≥0.30；0-token 纯 CPU，不接嵌入）；写入仍走 `memory_import`（≤200/批）；`memport.enabled` 默认 false。
- **Claude Code / Codex 导入**：**路线图未做**（README:573+ 明确列 TODO；当前无该桥）。
- **外部记忆驱动**：`ext-memory` 驱动配置/拉推（`shadow-read|push-only|two-way`），`ext_drivers` 等 6 表，`ext-*` 12 个端点；双闸（push/pull/allowHardDelete 默认 false）；`extImportIsolate=true` 防外源灌满本地；`ext-config-arm/enable`、`ext-import-*`。
- **重建/回填**：`rebuild{factSource=local|drsc}` + `rebuild-start/status/cancel`；`memory_ruminate`；`keyword`/`redistill` 回填；`wing-backfill`；`workspace-relink`；`scene_recluster_jobs`。
- **技能/记忆迁移**：`skills/memport` 跨工具搬运（README:589）；`memory_migrate_workspace_identity`（目录键→git-common 键，dry-run 默认）；`memory_migrate_relation`（图谱关系源导）。
- **备份/快照**：`snapshots-list`/`snapshot-restore`/`cleanup-retired`（§2.9）；`cleanup` 前全库快照。
- **`ENGINEERING-NOTES`**：schema 白名单/插件树全有或全无的启动教训（case a17）；`ENGINEERING-NOTES` 记录较早版本问题（case 边界）。

## 2.12 可观测 / 审计

- **trace**：`trace/trace-<day>.jsonl`；`recall_turn` 记录 queryChars/querySha/queryText/hitIds/hitScores/injectedIds/suppressedCount/durationMs/outcome（`injected|suppressed`）；`trace-tail`/`log-tail` RPC；设置页"日志"Tab；`trace.retentionDays=14`、`captureContent=false`。
- **成本看板**：每次蒸馏 LLM 调用（抽取/去重/L2/L3）按 `provider/model` 写 SQLite `token_cost` 明细（保留期 `tokenCost.retentionDays=365`，写入时滚动清理；记账失败只告警不阻塞蒸馏）；输入按字符计、输出与思考按 token 计；`token-cost` 端点；设置页"成本"Tab：按模型分色趋势（日/周/月+近 N 天窗口+L1/L2/L3 过滤）、层级×时间窗口表（调用数/输出与思考 token/均值/中位数）、按模型累计；**失败路径也记账**（failures 计数）。
- **回执**：`memory_receipts`（L1 去重决策凭证：决策时候选池输入摘要 + 结论）；`l1_receipts` 表；`receipts` 端点；`/memory` 的 `records`/`conflicts`。
- **会话面板**：`session-stats`（命中/检索轮次/累计条数、攒批进度、产出条数、消息数、异常行、待蒸馏/上次蒸馏时间）；`session-recalled`（已注入集/取代/路归因）；`session-mode-get/set`；`recall-feedback`（用户判过时）；`memoryRecall`/`memorySlots` 投影。
- **健康检查**：`drsc-health`；`route-health`；`stats`；`wing-overview`；`embedding-state-get`；`llm-providers`/`llm-models`；`audit/persona-leak.json` + 状态文件；`nextReviewAt`/`idleReviewAttempts` 等。
- **Room/Room review**：`room-register`/`room-admin`/`rooms-export`/`rooms-get`；`memory_room_review`。
- **conflict 可观测**：`conflicts`、`conflicts-rejected`、`conflict-resolve`、`memory_conflicts*`；待裁决队列/丢弃留痕/复看次数。
- **统计/面板指标**：概览统计瓦片（L1 计数、FTS/向量能力、蒸馏模型、捕获/蒸馏/召回开关、上次蒸馏）；`/memory switch` 读开关+部署上限（停用项标注）。

## 2.13 明确未知 / 证据不足 / 本快照没看到

1. **client 缺失**：11 个 tab 的完整清单、各 tab 能力、卡片/设置页布局、成本图/日志查看器实现、memory 浏览器行为 → **未知**（只能从 README/注释/端点反推）。
2. **`memory_ruminate_status` 在 Web GUI 是否被过滤**：工具描述自述"模型可调用工具列表不包含"；未在快照找到宿主过滤逻辑，**待核**（可能仅 legacy 封印所致）。
3. **部署 `hall.enabled` 默认 `WING_DEFAULT_ENABLED`** 的具体值来自 `types.js`（`WING_DEFAULT_ENABLED`）；`WING_FALLBACK` 语义未展开；wing 域过滤/默认 wing 需查 `types.js`（快照有 `dist/types.js`，未逐项读）。
4. **L0 历史读面（DRSC）**：`dsh-reference-session-collector` 的具体投影形状/缺失时降级范围只从注释知"投影读面为空"；`drsc-health` 语义未展开。
5. **`memory_search` 的 `type` 全词表**（当前 29 类？memport 注释提到"宿主 29 类"；`memory-types` 词表未逐项列出）；`memory-type-dirs` 由词表派生；`UNSORTED_DIR`。
6. **图谱投影/实体身份/约束细节**（`dist/graph/*` 未读）；`graph_nodes/graph_edges` 字段与 `sourceRecordIds` 闭包；`entity-identity` 归并规则未知。
7. **skill 结晶/晋升**：`skills.enabled=false` 默认；`allowPromote=false`；晋升需 `minSessions/minEvidence`；`skills-*` 端点与 `skill-recall` 注入的真实 UI 未验证；"技能=程序性记忆"与 L1 的关系只在 config/注释层。
8. **`memory_delete` 的语义匹配**具体算法（query 匹配多少条、相似度阈值）未展开；默认 1 条、上限 10 是明确的。
9. **`audit` 的 `medium` 词表/昵称排除与 `spirit` 读取格式**只从 README 知；`persona-retire/persona-scrub/sanitize-persona` 细节未逐行读（`dist/audit/*` 可见）。
10. **外部记忆驱动的实际网络/协议**（driver type 列表、HTTP 形状、秘密存储 `createSecretStore`、冲突合并）未展开；`ext_memory` 仅配置/端点/表名层。
11. **`mdSync` 反向同步的冲突/权限语义**、`mem-orphans`/`mem-reconcile` 四态细节、`mem-sync` 行为只从 `memory-md-export.js` 头部与端点名推断。
12. **`cleanup-retired` 快照哈希校验算法/恢复幂等细节**：README 描述"按内容哈希校验、不一致中止、一条不删；恢复幂等 upsert"；源码 `l1-snapshot.js`/RPC handler 未逐行。
13. **`case` 说"后台蒸馏默认使用宿主/配置 LLM 路由"**，但 `llm.requireExplicitRoute=false`；实际默认路由在 host 模式下如何取未展开。
14. **`memory_write action=import` 与 `memory_import` 的差异**（批内拦截/失败策略/来源标记）未逐行；`source_id`/`items` 语义在回收/幂等上未展开。
15. **`memory_search` 的门3 返回字段**：**已核**（tools/index.js:221-249）：`state`/`valid_from`/`valid_to`/`valid_to_source`/`superseded_by`/`supersede_chain`/`superseded_by_me`/`reason`/`verdict`/`pair_id`/`conflict_type`，仅显式传 `include_expired`/`as_of`/`follow_supersede` 时写键；默认路径输出与旧版一致。剩余未知：门2 对 `expired_suspect` 的标注细节与 `as_of` 回放算法（在 `validity`/`supersede` 模块，未逐行）。

## 2.14 功能候选（可开关方法/能力）

1. **两段式注入确认**（pre-step 登记 pending，capture 观察到 `user/message` 才标已注入；超时降级；容量 64）。
2. **消息侧注入 + 来源标记**（`plugin:memory`；`<relevant-memories>`；prepend 在用户新消息前）。
3. **压缩后定向增强召回**（`compaction/end` → 下一轮跳去重、画像重注、占用归零、消费即清）。
4. **按会话档位四态 + 只写不读覆盖**（auto/chat/work/off；注入三态；`session-modes.json`；子代理沿父链继承）。
5. **只写不读模式**（捕获/蒸馏继续，注入与读工具关闭）。
6. **有界召回**（timeout + 仅新用户消息 + 每记忆/总字符预算 + topN；超时/失败返回原 decision）。
7. **时效衰减**（30 天半衰期、地板 0.5、可关）。
8. **三态嵌入源 + RRF hybrid**（关/远程/本地 ONNX；RRF k=60；运行时切换/重建/失败保持旧源）。
9. **L0 写停 + DRSC 投影历史读面**（水位/幂等/可重建）。
10. **前背景分离 + 后台队列**（turn/end 入队；live 优先；成本账本）。
11. **注入确认/去重持久化 + 过时播报**（用户判过时 → 下轮 `system-reminder` 要求更正）。
12. **记忆退场/恢复/清理三档**（软删→恢复；物理清理默认干跑+全库快照+哈希校验；快照回灌默认干跑+`unretire`）。
13. **时效三档与失效链反查**（六态；门1/2/3；`include_expired`/`as_of`/`follow_supersede`）。
14. **矛盾冻结 + 人工裁决/丢弃留痕**（conflict/target=both/defer；rejected 表）。
15. **去重决策凭证（receipts）**（记录当时候选池与结论；输入指纹）。
16. **版本化更新 + 取代标记 + 图谱重投**（update 新版本、旧行可恢复、边墓碑/重投）。
17. **图谱确定性写面**（L1 唯一真源；reproject/migrate_relation/graph_admin；零无源事实）。
18. **激活槽位（active slot）+ 常驻注入 + 过期清算**（pinned/open；`maxAlwaysOnBytes`；validUntil）。
19. **技能结晶/固定/归档**（`skills` 功能默认关；`memory_skill_*`）。
20. **Markdown 投射/对账/反向同步 + MMF 记忆包导入**（memExport/mdSync/memport）。
21. **外部记忆驱动 + 双闸 + 隔离**（push/pull/allowHardDelete；shadow-read/two-way；extImportIsolate）。
22. **人格泄露审计（只报告不删）+ 蒸馏侧剥离**（词表来自 spirit；零 LLM；autoRetire=false）。
23. **成本看板 + 失败记账 + 保留期**（token_cost；日/周/月/层级/模型）。
24. **TUI 只读面 + 唯一写闸**（`/memory` 10 个功能子命令 + help；`on|off --yes` 写后回读 drift）。
25. **工具组封印**（8 组，默认封印 graphAdmin/legacy；核心读+槽位不受控；热更生效）。
26. **Idle review 准入/暂停**（`agentTeams` 暂停/scoped；`confirmWrites` 时 blocked；watermark 持久化）。

---

# 3. meow-memory（c-eba864ccb9，v0.33.5，commit ee1c1ccd）

## 3.1 范围与角色

- **角色**：七层 SQLite 跨会话记忆 + 首轮长期快照 + 逐消息关键词命中（top-2）+ 压缩后重注入 + 按窗口 dream 后台整理 + 反思 + 外部库信任门。primary memory。`case` 一句话：七层 SQLite + 首轮快照/逐消息关键词两条注入通道。
- **源码可见性：full（服务端 + 客户端均可读）**：`lib/index.js`（265KB 打包产物，含 db/bm25/inject/tools/dream/reflect/trust/migrate-v0/settings/AI 语言包加载/HTTP 路由）、`lib/client.js`（154KB，注入横条/反思与 dream 卡/会话菜单/设置页/工具渲染）、`lib/prompts/{zh,en,pt-br}/`（system-guide/tools/reflect/dream 等文案）、README（zh/en/pt-br）、package.json、cordis.patch.yml。
  - 依赖：宿主 `node:sqlite`、`schemastery`、`dsh-llm`（peer，不随包）；esbuild 产物；**无原生模块**、无外部 HTTP 客户端；dream/reflect 复用宿主 llm 路由（`case` 边界、README:23, 139-149）。
- **注入/注册**：`inject=["tools"]`（index.js:4382）；另按需 `ctx.get('systemPrompt')` 轮询 20s 挂 guide、`ctx.get('webServer')` 轮询 20s 挂 HTTP 路由、`ctx.get('commands')` 轮询 20s 挂命令（缺服务不阻塞工具）；`ctx.inject(['settings'])`、`ctx.inject(['configEditor'])`；`ctx.on('session/event')`、`agent/pre-step`、`agent/turn-stopping`、`agent/request`、`dispose`；`name="meow-memory"`；`Config` 导出（schemastery）。

## 3.2 模型工具（8 个 `memory_*`；源码 `lib/index.js:2664-2705、2832-3400、3657-3700`；`registerMemoryTools` 注册 7 个 + `memory_dream` 单独注册）

| 名称 | 读/写/管理/查询 | 作用与关键行为（关键参数） | 证据 |
|---|---|---|---|
| `memory_remember` | 写 | 写一条记忆（默认 `level=fact`；`content`/`project`/`importance` 必填，`keywords` 选填，缺省自动 bigram 抽取；`subcategory`(project)、`goal`(topic)、`corrected`(lesson) 可选）；**同层 active 内按 content 文本 TF 余弦相似度 ≥0.8 去重合并**（取相似条，importance 取 max，更新 project/goal/corrected/keywords，记 `editHistory_infoFrom`）；`project` 非全局且非逗号列表时**顺手把该会话当前 project 锚定**；库≥50 条且关键词 df≥3% 时返回 `dfHint` 提醒换更具体词；返回 `{ok,id,level,merged,keywords,project,dfHint}`；`privacy` 开时描述追加红线句 | index.js:2662-2829；`DEDUP_THRESHOLD=0.8`（2564）；`markWritten` |
| `memory_search` | 查询 | BM25 × 近期权重（importance 保护）；参数 `query`、`level`、`project`、`status`、`days`(1-3650)、`k`(1-50，默认 10)、`content_max`(0-5000，默认 300)、`explain`（返回 bm25/importance/recencyWeight/score 分解）；默认 k=10 | index.js:2830-2997；`search()` 1755-1817 |
| `memory_find_similar` | 查询（查重） | 按 id 找相似条目（TF 余弦，`k` 1-20 默认 5，`content_max` 默认 200）；用于查重/冲突检测 | index.js:2998-3094 |
| `memory_read` | 读 | 按 `id` 读取单条完整元数据与正文 | index.js:3095-3198 |
| `memory_update` | 写 | 按 `id` 改：`content`、`status`（active/archived/stale）、`importance`、`goal`、`project`、`keywords`（anyOf 数组/字符串）、`corrected` 等；追加 `editHistory`；返回更新后的条目；`privacy` 开时描述加红线 | index.js:3199-3284；`editEventOf`/`appendEditEvent` |
| `memory_project` | 查询（项目全景） | 按 `project` 返回该项目完整注入段落（rules + 按 subcategory 分节：overview/structure/decisions/quotes/ops/todo + 已完成 todo）；**副作用**：非全局 project 时把会话 currentProject 设为该 project，并 `markProjectQueried`；返回 `{project,text}` | index.js:3285-3334；`buildProjectSectionText` 2231-2320 |
| `memory_home` | 管理（全局目录） | 不带 `target`：显示当前全局目录与 3 个预设（`default`/`dsh-storage`/`plugin-root`）；带 `target`：`switchHomeDir` 切换全局数据目录（同盘 rename 移动、跨盘复制；目标已有内容则复用不覆盖；旧目录保留不删；失败保持原目录）；返回值区分 same/failed/reused-nonempty/rename/copy | index.js:3335-3410；home-dir.ts 25-160 |
| `memory_dream` | 管理（触发整理） | 手动触发本窗口 dream（空参）；本窗口无待整理材料/已有租约/工作区停用/外部库未信任时返回 `{ok:false,note}`；否则 `startWindowDream` | index.js:3657-3699 |

**计数核对**：源码 8 个（7+1）；README 工具表 8 行（README:114-127）；README 文末文档索引仍写"七个工具"（README:155）——case 已记录此差异，**属实**。`write_methods=2`（remember/update）**属实**；但 `memory_dream` 触发整理、`memory_home` 改全局目录/搬数据、`memory_project` 改会话 currentProject 都是"写副作用"，envelope 未计入。
**参数差异**：README 工具表写 `memory_remember` 必填 content/project/**keywords**/importance；源码 required 仅 `["content","project","importance"]`（`keywords` 选填，缺省自动 bigram 提取；源码 2683 注释 #124 记录该放宽）。以源码为准。
`registerMemoryTools` 源码实注册 7 个；`memory_dream` 由 `ctx.tools.register(dreamTool(...))` 单独注册（index.js:5234），故 8。

## 3.3 命令 / CLI / HTTP / 面板

| 名称 | 子命令/方法 | 作用 | 证据 |
|---|---|---|---|
| `/dream` | 无参数 | 手动唤醒本窗口 dream：仅主会话可用（子代理报错；无 cwd/无 session id 报错）；`disabledWorkspaces` 或未信任外部库拒绝（提示 `/meow-trust`）；不受峰时抑制；已有租约则报"已在进行中/待补收尾"，无材料报"没有需要整理的记忆"；成功提示整理在后台运行+会话流任务气泡 | index.js:3703-3745；README:19, 127；envelope commands=2 ✓ |
| `/meow-trust` | 无参数 | 信任当前工作区自带的外部记忆库；写信任注册表（`~/.dsh-meow/trusted-workspaces/<sha256(path)>.json`，含 `path`/`trustedAt`/`trustedSource`/`noticedAt`）；已信任提示无需重复；标记不可写/无 cwd 报错；信任后注入/检索/写入/整理即刻恢复，无需重启 | index.js:249-292, 349-365；case a17 |
| HTTP 路由（`webServer.register`，`authGate` 后） | `GET /meow-memory/dreamed-sessions`；`GET /meow-memory/dream-events`（SSE）；`GET/POST /meow-memory/skip-dreams` | 会话列表 dream 状态数据（`sessionIds` 已整理 / `dreamingIds` 进行中）；SSE 广播 dream 状态/参与档变更（`broadcast`）；skip-dreams：GET 返回各会话 `{dream,inject,write}` 与 skip 集；POST 设 `sessionId` + `field`（`dream\|inject\|write`）+ `value`/`skip`（旧形），写 `dream_skip` 表并广播；需 `webServer` 服务；`authGate` 用 `connection.requestRejection`/`trustedHosts`/legacy loopback fence；服务 20s 未就绪只 warn 不注册 | index.js:5781-5876, 4235-4285；**envelope 未计这 3 条路由** |
| 客户端 UI（`lib/client.js` 可读） | — | 注入横条（`inject.bar`，可展开/收起/复制，区分首轮长期/关键词命中/重注入）；反思/dream 轮折叠卡（`fold.title.dream`、进行中/完成/中断；delegate 打点气泡）；会话列表 dream 状态图标（🌙 已整理 / 呼吸灯进行中 / 灰月牙已跳过）；`Memory participation` 菜单（`part.menu`；inject 自动注入、consolidate 自动整理，On/Off → 调 `/meow-memory/skip-dreams`；delegate 标记）；设置页「喵记忆」标签（`MemorySettingsSection`，与「通用」「模型」平级）：enabled、projectDir、promptLang、hitTopK、titleMax、profileMax、reflect、reflectTurns、autoMigrate、homeDir（4 预设/自定义）、dream.*（enabled/idleMinutes/suppressWindows/suppressLeadMinutes/checkMinutes/timeZone/rulesReviewDays）、delegateModel/delegateEffort、privacyEnabled、backup?、disabledWorkspaces；恢复默认=出厂默认；远端连接只读镜像提示 | client.js:48-152, 2158+（`settings.field.*`）；README:22, 51, 93-95；**设置页实际控件以 client 为准** |
| 语言包/文案 | — | `lib/prompts/{zh,en,pt-br}/`（`system-guide`、`tools`、`reflect`、`dream-*` 等）；`promptLang` 逐字匹配目录名，未命中静默回中文；实例覆盖层 `~/.dsh-meow/prompts/`（或 homeDir 下）；界面文案另跟 DSH 语言设置（与 promptLang 两层） | lib/prompts/**；README:91-95, 160-162；index.js:4503-4505 |

**差异**：envelope 只计 `/dream`、`/meow-trust`；未计 3 条 HTTP/SSE 路由、设置页、客户端 UI 契约；`/meow-trust` 未在 README 工具/命令表列出（只在功能特性与信任门段落）。

## 3.4 宿主接缝

| 接缝 | 触发与行为 | 证据 |
|---|---|---|
| `session/event`（压缩/活动/插件轮） | `compaction/summary` 或 `compaction/start`：`releaseSeen`（释放本会话已见 id，允许重注入）；`compaction/end` 且无 error：`markReinjectPending`（武装下一轮重注入）；`turn/start`：重置 `isPluginTurn`/`turnHadMessage`/插件轮步数/abort 标记；`turn/end` 带 error：处理 dream 失败/封存（见 §3.9）；`user/message`/`assistant/message`/`tool/result`：活动/窗口水位/已见集合/插件轮识别；dream/delegate 标记消息识别（`DREAM_MARKER`、`REFLECT_MARKER`、delegate markers）；插件轮步数上限 `PLUGIN_TURN_STEP_CAP=30`（+grace 6）→ 超限 steer 终止 | index.js:5270-5360；`PLUGIN_TURN_STEP_CAP` 见 5320 附近；case a13 |
| `agent/pre-step`（主注入） | 先 `await next()`；子代理直接返回（不注入）；`userMsgs` 为空直接返回；**外部未信任库**：首轮（`hasExternalNoticeShown` 未标记）插一条 `external-memory-notice`（独立 notice 消息），之后不再提示，不注入/不检索；`memoryReadOff`（inject 参与关）→ 不注入；**压缩后重注入**：`isReinjectPending` → `buildReinjection`（长期快照 + 本会话查过的项目全景 + 本会话写过的记忆原文；`MAX_REINJECT_PROJECTS=8`、`MAX_REINJECT_WRITTEN=20`）→ 在**最后一个 user 消息前**插入 `{kind:"reinjection"}` snapshot；**首轮**：`firstUserHandled` 未处理 → 若 `autoMigrate` 且存在旧 `PROJECT.md` 先迁移；`buildInjection`（soul/user/全局 importance≥2 rules/记忆导引，`profileMax`/`titleMax`）→ 在**首条 user 消息前**插 `{kind:"initial"}` snapshot；**首轮不做关键词命中**；**后续**：`buildHitInjection` 按最新 user 文本（关键词命中 fact/lesson/rules/topic，top-2）→ 在最后 user 消息前插 `{kind:"hit"}` snapshot；`promptLang` 未配置时首轮另插 `welcome-guide` notice（每会话至多一次）；库刚创建首轮插 `first-create-notice`；返回改写的 messages | index.js:5362-5556；`buildInjection` 2144-2216；`buildHitInjection` 2321-2342；`buildReinjection` 2257-2295；case a10,a11 |
| `agent/turn-stopping`（反思/dream 收尾） | 恢复 delegate 模型（若本 turn 覆盖过）；`endReason=aborted/interrupted` 且 dream 轮 → `abortDream`；dream 轮正常结束 → `advanceDream`（下一轮或结束）；dream 轮 error → 上下文窗口错误走 `handleMemoryTurnFailure`，否则 `releaseDream`；非 dream/非插件轮：门控（未信任/停用/dream 参与关）→ 返回；`reflect=false` 返回；`scanTurn`：无工具调用/最后工具是 `memory_*`/已反思/本轮已排队/连续工具步 < `reflectTurns`(7) → 不触发；否则 `buildReflectMessage` → `sendMemoryTurn`（`agent.steer`）作为独立反思轮；失败 warn 下轮重试；`delegate` 模型替换在 `agent/request` 做并在 turn 结束恢复 | index.js:5557-5660；case a14 |
| `agent/request`（delegate 模型） | 若配置 `delegate.model`（或 legacy `effort`），在反思/dream 轮请求上覆盖 provider/model，轮末恢复主模型（`rememberOverride`/`delegateRestore`）；`#98` 未声明 reasoning effort 时剥离；`delegate.effort` 用于覆盖 | index.js:5660-5773；`LIVE_CONFIG_KEYS` 不含 delegate → 改后需重载 |
| `systemPrompt` guide | `tryRegisterGuideSection`：`ctx.get('systemPrompt')` 每 1s 重试最多 20 次；`section({name:"meow-memory:guide", order:130, text:getMemoryGuide()})`；文本恒定（语言包）；服务缺失只少手册、工具照常 | index.js:5242-5269；case a9 |
| `dispose` | 清理工具/命令/路由/定时器/DB 连接等 | index.js:5924+ |
| 工具门控（`setMemoryToolGate` + 每工具 `refuseOrThrow`） | 读：`disabledWorkspaces` → 未信任外部库 → 会话 `inject` 关 → 拒绝文案；写：`disabledWorkspaces` → 未信任 → 会话 `write` 关（`isPluginTurn` 放行）→ 拒绝；`/dream`、`memory_dream` 另按 `disabledWorkspaces`/未信任/租约/材料；`memory_home` 不经过 gate（无 workspace 依赖） | index.js:5195-5219, 2700+（`refuseOrThrow`）；case a12 |
| 定时调度 | `scheduleDream`：`checkMinutes=15` 轮询；窗口空闲 ≥`idleMinutes=180`；峰时抑制（`suppressWindows` 默认 09:00–12:00 / 14:00–18:00，`suppressLeadMinutes=15`，`timeZone=Asia/Shanghai`）不触发；`dreamSweepOnce` 遍历 `windowIndex`（windows 表）；`rulesReviewDays=2` 过滤稳定 rules；`startWindowDream` 抢租约并 `agent.steer` 首轮；`advanceDream` 逐轮推进（原子/topic/项目总结，至多 3 轮）；`DREAM_MAX_ATTEMPTS=3`；失败释放重试，连续 0 进展达上限封存 | index.js:3955-4050, 3576-3660, 3740-3785；`CONFIG_DEFAULTS` 1062-1071；case a14,a15,a16 |
| 外部库信任门 | `isUntrustedMemoryWorkspace` = 无本机 `trusted-workspaces` 标记（或 marker 无 `trustedAt`）；本机创建/空目录 `registerCreatedWorkspace` 自动信任；`seedTrustedWorkspaces` 从 `window-index.json` 历史窗口自动补信任；`hasExternalNoticeShown`/`markExternalNoticeShown` 首轮提示一次；`/meow-trust` 即时恢复 | index.js:240-348；case a17 |

**注入位置/顺序要点**（观察）：(a) 首轮快照、命中、重注入、notice 都是**独立 user 消息**，用 `splice` 插到对应 user 消息**之前**，**不改写原 user 文本**（保会话标题）；(b) `createMemorySnapshotMessage`：`source={kind:"plugin:meow-memory", form:"snapshot", sections:[meta,{name:"长期记忆",text}]}`；notice：`form:"notice", summary:boundContextSummary(...)`；`createUserMessage` 构造；(c) guide 是 system prompt 恒定 section(order 130)；(d) 压缩后重注入在下一轮 pre-step 一次性消费；(e) 首轮命中关闭（`firstUserHandled` 分支 return）。

## 3.5 存储与格式

| 项 | 观察 | 证据 |
|---|---|---|
| 每工作区库 | `<workspace>/.dsh-meow/memory.db`（`projectDir` 可改）；`node:sqlite`；WAL + `busy_timeout=5000`；连接失效（disk I/O/locked/not open）自动重连并重放语句 | index.js:458-495, 994-1040；case a4 |
| 七层表 | `soul`、`user`、`project`(+project,subcategory)、`fact`(+project)、`lesson`(+corrected,project)、`topic`(+goal,project)、`rules`(+project)；公共列：`id`(TEXT PK，UUID 带时间前缀/id 顺序=创建顺序)、`title`、`content`、`importance`(默认 1)、`keywords`(JSON 默认 `[]`)、`status`(默认 active)、`source_session`、`hit_count`(默认 0)、`created_at`、`updated_at`、`last_accessed_at`、`editHistory_infoFrom` | index.js:424-458；case a3,a4 |
| 辅助表（4） | `dream_log`(id,run_at,summary,changes,note)、`windows`(session_id PK, workspace, last_event_time, last_dream_time, dream_owner, dream_started_at, dream_progress_at, dream_group_idx, dream_T)、`dream_meta`(key,value)、`dream_skip`(session_id PK, created_at, skip_dream, skip_inject, skip_write)；**共 11 表**（7+4） | index.js:499-528；case a5 |
| 会话状态文件 | `<workspace>/.dsh-meow/sessions/<safe sessionId>.json`：`injected`、`searched`、`accessed`、`written`、`projectsQueried`、`reinjectPending`、`currentProject`（文件名非 `[A-Za-z0-9._-]` 字符做 `%XX` 转义）；用于已见去重/重注入/当前项目锚定/首轮 notice 标记（`__welcomeGuide__`、`__firstCreateNotice__` 作为伪 id 记在 accessed） | index.js:1969-2100, 4378-4410 |
| 全局数据目录 | `~/.dsh-meow`（默认；`homeDir` 可切换）：`trusted-workspaces/<sha256(归一化工作区路径)>.json`、`window-index.json`、`prompts/`（语言包覆盖层）、`migrate-v0-state.json`、`perf.log`/`perf.log.old`、`settings-register-error.log`、`apply-error.log`、`pre-migrate-backup/`（旧 v0 迁移备份）；home 指针：`$DSH_HOME/storages/meow-memory-home.json`；`MEOW_MEMORY_HOME` env 可覆盖；预设 `dsh-storage`=`$DSH_HOME/storages/meow-memory`、`plugin-root`=`<插件目录>/storage` | index.js:24-75, 1099+, 4415-4460；README:89, 108；`memory_home` |
| 每工作区日志/备份 | `.dsh-meow/dream-debug.log`（pre-step/dream/reflect/step-cap 调试日志，仅追加，不轮转）；`memory.db.bak`（`backup.enabled=true` 时每次 dream 收尾 `VACUUM INTO` 一致性备份，按 mtime 判增量）；`memory.db-wal`/`-shm`/`-tmp`；`PROJECT.md`（旧档案，`autoMigrate` 首开迁移后保留） | index.js:298, 1006-1040, 3401, 5486；README:18 |
| 事实源 vs 派生 | SQLite 是事实源；`memory.db.bak` 是快照；`sessions/*.json` 是会话级派生状态；`diff/`/`window-index` 属全局运行态；无独立审计/全量历史版本（editHistory 仅记录事件字符串，不存旧正文）；**无嵌入/向量表**（纯关键词 + BM25） | 源码；README:12-18 |
| 迁移/升级 | `upgrade()` 幂等：缺列补列；旧 UUID id 按 created_at 重排为时间前缀；v0.7 `dream_at` 并入 `updated_at`；`migrate-v0` 从 DSH_HOME 旧 v0 数据帧（zstd）迁移文件，带 `migrate-v0-state.json` 与 `pre-migrate-backup/`，失败不置 migrated 标志下次重试；`ensureV0SessionsMigrated` | index.js:530-590, 1089-1415；README:18 |
| 跨进程/并发 | 每工作区库多进程共享；`dream` 用 `windows` 表 CAS 租约防重入；无跨进程写锁（SQLite WAL+timeout）；`memory_home` 切换时提醒多实例共享需同步改配置 | index.js:798-930, 1080-1088；case 边界 |

## 3.6 检索与排序

| 维度 | 观察 | 证据 |
|---|---|---|
| 命中通道 | 首轮：长期快照（soul/user/rules/导引），不做关键词命中；第 2 条 user 消息起：`buildHitInjection`；**命中池** = `fact`/`lesson`/`rules`/`topic` 的 active 行，且（全局 或 被会话 `currentProject` 覆盖），且**排除本会话 `source_session` 自己写的条目**，且排除 `injected` 已见；无 `currentProject` 时只搜全局；`userText` 截 500 字符；`hitTopK=2`；`hitStopwords` 可配；`profileMax=0`（首轮 soul+user 合并池按 importance→新近度截 top N）；`titleMax=40` | index.js:2295-2320, 1049-1071, 5362-5556；README:12-18 |
| 关键词命中打分 | `keywordHitScore`：tokenize（NFKC/小写/Han 处理）→ **匹配面 = 条目 keywords（join）+ title；无 keywords 的旧条目回退正文前 100 字 + title**；对每个 query 词算 IDF；命中门槛：条目有 keywords 时 `kwHit≥2` 或存在 query 长词(≥3)命中；无 keywords 时 `overlap≥2` 或长词命中；score=`raw × coverage × recencyWeight × (1+(importance-1)×0.25) × (titleHit?1.2:1)`；importance<3 且非 top（<0.85×maxRaw）才乘近期权重；近期权重档：<7d .65、<15d .5、<30d .35、<60d .25、<180d .15、否则 .08；top-k 后截断 | index.js:1819-1925, 2305-2320；`recencyWeight` 1745-1759 |
| BM25 检索（memory_search） | k1=1.5、b=0.75；`idf=log(1+(N-df+0.5)/(df+0.5))`；importance 保护同款（<3 且非 85% max 才乘近期权重）；`explain` 可看分解；默认 k=10（工具）、`k=5`（内部 `search` 默认） | index.js:1755-1817 |
| 查重/相似 | `findSimilar`：TF 余弦（tokenize 词频向量，`similarity` 含 0–1）；`similarity(a,b)` 用于写入去重（阈值 0.8）；`memory_search` 的 `explain`/`minutes` 不涉及向量 | index.js:1926-1966, 2548-2570 |
| 时间/状态/层级过滤 | `memory_search`：`level`（任意层名，单层）、`project`、`status`、`days`（按 updated_at 近 N 天）；`memory_find_similar` 只按 id；首轮/命中只取 active（`status=active`）；`dream` 只取 active；`rules` 全局 + importance≥2 才进首轮；`project` 锚定决定命中面（全局或当前 project + 全局） | index.js:2832-2997, 2144-2216, 3427-3445 |
| 排序/衰减 | 无独立时间衰减表；近期权重仅用于 importance<3 且非头部；`importance` 直接权重；dream 封存时把条目 `updated_at` 对齐到窗口最后对话时间 `T`（即"记忆时间戳=dream 封存时刻/窗口最后活动"） | index.js:1762-1817；README:18, 67 |
| 预算/降级 | 命中 top-2 写死上限（`hitTopK` 可调）；`search` 结果 `content_max` 截断；无向量/无语义；无结果则不注入；`memory_dream`/`/dream` 失败封存重试；`mem` 库为空时首轮仍可插 first-create notice；`promptLang` 影响分词语言（语言不一致命中率崩） | README:12-18, 91；case failures |
| 失败方向 | 未信任/停用 → 读/写/整理全部拒绝（提示 /meow-trust 或改配置）；`promptLang` 非法值静默回中文；`privacy` 仅 prompt 级；`memory.db` 损坏会整体不可用（无自动降级）；`migrate-v0` 失败不阻塞启动 | index.js:5195-5219, 5484+；case failures |

## 3.7 注入与可见面

- **推送/拉取**：首轮快照（推送）；后续每 user 消息关键词命中（推送，top-2）；`memory_project`/`memory_search`/`memory_read`/`memory_find_similar` 拉取；dream/reflect 由后台/steer 写入；`guide` 恒定为 system prompt section。
- **首轮**：`buildInjectionBody` 组织长期记忆（soul `/【关于你】`、user `/【关于user】`、全局 importance≥2 的 rules `/【设计原则】`、记忆导引；按 `titleMax`、`profileMax`），`buildInjection` 包成 `long-term memory`（"===== 长期记忆 =====" 等语言包标题）；**首轮不做命中**；插在首条真实 user 消息**之前**；不改写用户 prompt（保会话标题）。
- **每轮/命中**：仅当有新的真实 user 消息；`buildHitInjection`：命中池=fact/lesson/rules/topic active、全局或当前 project、**排除本会话自己写入的条目**、排除已见；命中块：`[project : level] [id] time [相对时间]` + 正文 + 边界句；`markInjected` + `bumpHit`；不命中不注入；已见 id 不重复注入（跨轮/跨 dream 保留在 sessions 文件；压缩后释放）。
- **压缩后**：`compaction/summary|start` 释放已见；`compaction/end` 无 error 武装；下一轮 `buildReinjection`：长期快照 + 本会话查过的项目全景（`projectsQueried`，≤8）+ 本会话写过的记忆原文（`written`，≤20，排除已重放）→ `{kind:"reinjection"}`；消费即清；若为空则清 pending 不注入。
- **索引/全量/片段**：无索引/全量注入之分；只有首轮快照 + 命中片段 + 项目全景（拉取）；命中条目给全文（受 `content_max` 影响仅在搜索工具）。
- **去重/来源标记**：已见按会话；`injected`/`written`/`searched`/`accessed` 集合；消息 `source.kind="plugin:meow-memory"` + `form:"snapshot"|"notice"` + `sections` 元数据（含 kind/ids，客户端可折叠）；`isMeowSource` 识别多种旧形（`plugin`+`plugin` 字段）；首轮 notice（first-create / external-memory / welcome-guide）用 `form:"notice"` + summary。
- **外部记忆提示/guide**：`system-guide` 常量手册（sections/读取/写入/搜索/工具说明，按语言包）；`external-memory-notice`（未信任外部库首轮提示一次）；`first-create-notice`（新库首轮）；`welcome-guide`（promptLang 未配时首轮语言引导）；`reflect`/`dream` 语言包提示。
- **未调用回退**：无命中=不注入；`enabled=false`/禁用工作区/未信任/`inject` 关 → 不注入（工具拒读）；`reflect=false` → 不反思；`dream.enabled=false` → 不自动整理（`/dream` 仍可手动）；`autoMigrate=false` → 不迁移 PROJECT.md；guide 服务缺失 → 少手册；webServer/commands 服务缺失 → 少路由/命令。

## 3.8 写入、信任与审批

| 项 | 观察 | 证据 |
|---|---|---|
| 显式写 | `memory_remember`（新建或合并）、`memory_update`（改字段/状态）；写入自动去重（相似度 0.8 同层 active 合并）；`memory_project` 改 currentProject；`memory_home` 改全局目录；`/dream` 触发整理 | index.js:2662-3410；README:114-127 |
| 自动捕获/后台整理 | 无自动捕获（对话不自动成记忆）；后台 `dream`（窗口空闲 180m & 非峰时；rounds = `atomic`(有则) → `topic` → `project-summary`(有项目则)，实际 1–3 轮；每轮后 `advanceDream`）；`reflect`（连续 ≥7 工具步时自问式独立轮，最后工具 `memory_*` 不触发）；`dream` 把封存条目的 `updated_at` 对齐到窗口 `T`，`editHistory` 记录；`dream_log` 记录 summary/changes/note | index.js:3427-3660, 5557-5650；README:14-20, 100-106；case a13 |
| 审批/门控 | 无"写审批弹窗"；门控 = `enabled`、`disabledWorkspaces`、信任门（未信任外部库读/写/整理全拒）、会话参与开关（`inject`/`write`/`dream`，存 `dream_skip` 表，面板菜单/HTTP 可切）、`privacy`（仅 prompt 红线，**不是写入闸门**）；`memory_remember/update` 校验 `refuseOrThrow("write")`；`memory_home` 不校验门控（全局操作）；`/dream` 另检查禁用/未信任/租约/材料 | index.js:5195-5219, 2439-2447, 5195-5225；README:21, 52；case failures |
| 信任/外部库 | 本机创建/空目录/历史 window-index → 自动信任；克隆仓库带来的 `.dsh-meow` 无本机标记 → 默认暂停注入/检索/写入/整理，首轮提示一次，`/meow-trust` 写标记恢复；`trusted-workspaces` 按归一化路径 sha256；`MEMORY_DB` 目录随工作区复制/提交 → 安全边界 | index.js:240-348, 349-365, 5362-5440；README:21；case d5,a17 |
| 去重/合并/替代 | 写入：同层 active 相似 ≥0.8 合并（`content` 覆盖、importance=max、project/goal/corrected/keywords 更新、记 editHistory）；`memory_update` 可改 status（archived/stale）；无"superseded/版本链"（只有 `editHistory_infoFrom` 事件串）；dream 可 `memory_update`/`memory_remember`；反思可写；无冲突裁决队列 | index.js:2662-2829；README:18, 20 |
| 失败方向 | 未信任/停用 → 全部拒绝（提示原因与修复）；`privacy` 仅提示；写入无事务跨层（单条 SQLite 写）；`memory_remember` project 为空报错（要求全局标记或具体项目）；`memory_update` 不存在的 id 报错；dream 失败释放重试/超限封存；`memory.db` 不可用即整体失败 | 源码；case failures |
| 外部库/隐私 | `disableWorkspace` 名单；`privacy` 只 prompt；无密钥扫描；`memory.db` 明文 SQLite 存于工作区（随仓库） | README:21, 52；case failures |

## 3.9 生命周期（衰减/配额/归档/清理/删除/遗忘/反思/整理/dream）

- **七层**：soul（AI 自身）、user（用户信息/偏好）、project（项目，含 `subcategory`：overview/structure/decisions/quotes/ops/todo）、fact（原子事实）、lesson（教训/纠正，`corrected`）、topic（进行中话题，`goal`）、rules（设计原则/行为准则，全局或项目）；**可检索层仅 fact/lesson/rules/topic**；project 靠 `memory_project` 全景。
- **状态**：`active` / `archived`（删除/归档） / `stale`（完结）；`memory_update` 可改；`memory_search` 按 status；首轮/命中/dream 只取 active；`todo` 分 `stale` 已完成 vs active。
- **dream**：窗口空闲 ≥180 分钟且非峰时（默认 09–12/14–18 Asia/Shanghai，前后 15 分钟不触发），每 15 分钟检查；`rulesReviewDays=2`（稳定 rules 不进第 1 轮清单）；`claimDream`（windows 表原子抢占 + owner/started/progress/group_idx/T 租约）；`advanceDream` 逐轮；`finishDream` 封存；`recoverInterruptedDream`（中断恢复，0 进展失败计数）；`handleMemoryTurnFailure`（上下文窗口错误 → 释放/计数）；`DREAM_MAX_ATTEMPTS=3`：失败先 release 保留 last_dream_time，连续 0 进展达上限才 sealed；新活动或 `/dream` 可再触发；`backup.enabled=true` 时收尾 `VACUUM INTO memory.db.bak`。**轮次**：`collectDreamRounds` = `atomic`（有 atomic 时）+ `topic` + `project-summary`（有项目时）→ 实际 1–3 轮，不是固定 3 轮（README 称"分三轮"）。
- **反思**：`reflect=true`、`reflectTurns=7`；`agent/turn-stopping` 时连续工具步≥7、有工具调用、最后工具非 `memory_*`、本 turn 未反思/未排队 → steer 独立反思轮（`[meow-memory-reflect]`）；发失败下轮重试；`reflect` 关闭则不做。
- **整理/清理**：无 `prune`/`cleanup`/`decay` 命令；归档=status 改 archived；无自动淘汰；无快照清单（仅 `memory.db.bak` 一个快照，`backup.enabled=false` 默认）；`memory.db` 不自动 VACUUM；`dream_log` 无限增长（未见轮转）。
- **配额**：无记忆条数/字节配额；`hitTopK`、`titleMax`、`profileMax`、`MAX_REINJECT_PROJECTS=8`、`MAX_REINJECT_WRITTEN=20`、插件轮步数 30+6、dream 队列/租约；`disabledWorkspaces` 整库停用；`homeDir` 全局目录迁移。
- **遗忘/删除**：只有 `memory_update status=archived`（软归档，保留行可查）；无物理删除工具/命令；无 `forget`；`/dream` 可归档；`memory_home` 可迁移/复制数据（旧目录保留）。
- **反思/dream 产物**：dream 写入/合并/更新七层条目，封存 `updated_at`；`dream_log` 记 changes；`memory_dream`/`/dream` 手动；`delegate` 可换模型；reflection 结果由模型自己调用 `memory_*` 写入（不是插件直接写库）。

## 3.10 配置 / 默认值 / 模式

**配置 schema（`index.js:4466-4560`：16 个可配字段 + 只读 meta `homeDirPresets`，共 17 键）与默认（`CONFIG_DEFAULTS`，`index.js:1049-1083`）**：
`enabled=true`、`projectDir=".dsh-meow"`、`promptLang`（**schema 有、CONFIG_DEFAULTS 无**；未设=运行时按 zh 跑 + 首轮 welcome-guide）、`hitTopK=2`、`hitStopwords=[]`、`titleMax=40`(10–200)、`profileMax=0`(0–500)、`reflect=true`、`reflectTurns=7`(1–50)、`autoMigrate=true`、`homeDir=""`（空=平台默认；预设/绝对路径）、`dream{enabled=true,idleMinutes=180(≥1),suppressWindows=[{09:00,12:00},{14:00,18:00}],suppressLeadMinutes=15(0–120),checkMinutes=15(≥1),timeZone="Asia/Shanghai",rulesReviewDays=2}`、`disabledWorkspaces=[]`、`backup{enabled=false}`、`privacy{enabled=false}`、`delegate{model=""}`（**CONFIG_DEFAULTS 另有 `effort:""`、schema 无该键** → 见差异）。
**差异/补充**：`Config` 另有只读 meta 键 `homeDirPresets`（三预设落点；`z.dict(z.string()).default(homeDirPresetsDefault())`，不在 `CONFIG_DEFAULTS`、不是设置页 FieldSpec、不参与「恢复默认」）；`CONFIG_DEFAULTS.delegate.effort` 不在 `Config` schema，但 `validateConfigUserLayer`（4604）、设置页 `delegateEffort`、`resolveConfig`（读 `dg.effort`）与运行时覆盖都读它 → schema 声明与实现不同步（持久化路径待核）；`CONFIG_DEFAULTS` 也无 `promptLang`（默认来自 `setPromptLang(resolved.promptLang ?? "zh")`）。
**实时热更**：`LIVE_CONFIG_KEYS = ["hitTopK","hitStopwords","titleMax","reflect","reflectTurns","autoMigrate","promptLang","disabledWorkspaces"]`（4820）；`applyLiveConfig`；其余（dream/delegate/backup/privacy/homeDir）需重载；`enabled` 等来自 settings 服务层（`SETTINGS_NS="meow-memory"`）；配置层级：plugin config + 设置页/`$DSH_HOME` settings 服务 + 用户层校验（`validateConfigUserLayer`）；`homeDir` 由 home-dir 机制（env > pointer > default）与 `memory_home` 切换。
**环境变量**：`MEOW_MEMORY_HOME`（全局目录覆盖）；`DSH_HOME`（home 指针 `$DSH_HOME/storages/meow-memory-home.json`）；`config.delegate` 用宿主 llm；无 API key。
**模式**：`enabled`（总开关）；每会话参与三档：`dream`（自动整理）/`inject`（自动注入=首轮+每轮+压缩后重注入+搜索/读取）/`write`（写）→ `dream_skip` 表 `skip_dream/skip_inject/skip_write`，面板 `Memory participation` 菜单与 `/meow-memory/skip-dreams` 可切；`disabledWorkspaces` 工作区停用；未信任外部库；`promptLang` zh/en/pt-br/自定义；`delegate.model` 反思/dream 换模型；`dream.enabled` 自动整理关（`/dream` 仍可）；`reflect` 反思关；`backup.enabled` 备份；`privacy.enabled` 仅 prompt 红线；**没有** off/workspace-only 之类整插件模式（除停用名单/未信任/总开关）。

## 3.11 导入 / 导出 / 迁移 / 交接

- **旧档案迁移**：`autoMigrate=true` 首次打开库时把 `<workspace>/.dsh-meow/PROJECT.md` 迁移进 SQLite（`migrateLegacy`，保留原文件）；`migrate-v0` 把 DSH_HOME 旧 v0 数据（zstd 帧）迁到全局 home，含 `migrate-v0-state.json`/`pre-migrate-backup/`/迁移后不删备份；`ensureV0SessionsMigrated` 旧会话迁移；DB `upgrade()` 幂等补列/重排 id/迁移 `dream_at`。
- **全局目录迁移**：`homeDir` 配置或 `memory_home` 切换：同盘 rename、跨盘复制；目标已存在内容则复用不覆盖；旧目录保留；多实例共享需同步改配置；`memory_home` 输出明确"移动 N 项/复制 N 项/旧目录保留"。
- **备份**：`backup.enabled=true` → dream 收尾 `VACUUM INTO memory.db.bak`（一致性快照、mtime 判增量）；无恢复命令/导入命令（需手动替换 db）；无 ZIP/pack 导出。
- **导出/导入**：**无** Claude Code/AGENTS.md 导入导出、无 pack、无 CSV/JSON 导出；只有 `/dream` 整理与 `memory_home` 迁移；`trusted-workspaces` 随 home 迁移（home-dir 迁移文件列表含 log/prompts/window-index/trusted 等）。
- **交接/共享**：记忆库随工作区（`.dsh-meow/`）复制/提交；信任门是交接边界；`window-index.json` 用于历史窗口自动信任；全局 home 可指向 `dsh-storage`/`plugin-root`/自定义。
- **语言包**：`lib/prompts/<lang>/` 可增语言包；实例覆盖 `~/.dsh-meow/prompts/`（部分槽位覆盖）；`promptLang` 选择。

## 3.12 可观测 / 审计

- **客户端可见**：注入横条（可展开/复制/区分首轮/命中/重注入）；反思/dream 卡（进行中/完成/中断；标题/内容可展开）；会话列表 dream 图标（已整理/进行中/已跳过）；`Memory participation` 菜单显示当前状态（writeonly 等）；`dream-debug.log` 调试日志（pre-step first/hit、turn-stopping、delegate、step-cap）。
- **数据/统计**：`hit_count` 每次命中 `bumpHit`；`last_accessed_at`（markAccessed）；`search`/`read` 标记 `searched`/`accessed`；`dream_log` 记录每次 dream 的 summary/changes/note；`windows` 表 last_event_time/last_dream_time/租约/进度；`dream_meta`；`dream_skip`。
- **会话 dream 状态**：`collectDreamStates`（sessions 列表 → dreamed/dreaming ids）；HTTP `dreamed-sessions`/`dream-events`；SSE 广播 `skip/unskip` 与 scope 变更。
- **健康/审计**：**无**注入审计文件、无读取/使用计数面板、无健康检查命令、无成本账本、无 receipt（与 prime/auto 不同）；只有 SQLite 元数据 + 日志；无 telemetry/网络。
- **性能日志**：`perf.log`（全局 home；`perf()` 记慢操作）、`perf.log.old`（轮转）；`sweepHomeLogs`；`dream-debug.log` 每工作区。
- **统计端点**：无专用 stats RPC；只有上述 3 条路由与会话状态文件；客户端通过 SSE + 广播对账。

## 3.13 明确未知 / 证据不足 / 本快照没看到

1. **无独立审计/回执/成本**：确认没有 `receipts`、token 成本、注入审计；dream/reflect 的 LLM 调用成本完全由宿主承担、插件不记账（源码未见 token 计数）。
2. **dream/reflect 的精确轮次内容**：`buildDreamMessage`/`buildReflectMessage` 用语言包与 rounds 组装；完整 prompt 文案在 `lib/prompts/<lang>/dream-*.md`/`reflect`（可读但未逐份展开）；"至多 3 轮"= atomic/topic/project-summary 三类 round（有内容才生成，实际可能少于 3）。
3. **`delegate.effort`**：`Config` schema 只声明 `delegate.model`，但 `CONFIG_DEFAULTS`、`validateConfigUserLayer`（4604 行校验 `delegate.effort`）、设置页 `delegateEffort` 字段、`resolveConfig`（读 `dg.effort`）与运行时覆盖（5701-5730）**都支持**；它能否经 `Config` schema 原样持久化取决于宿主对未声明键的处理 → **待核**（设计意图明确：空=剥离、`inherit`=沿用、显式值=覆盖；默认剥离主会话 effort 防 `UNSUPPORTED_REASONING_EFFORT`）。
4. **`enabled=false`**：`apply` 在 resolve 后立即 `return`（index.js:5183-5186），**不注册**工具/命令/路由/guide/任何 hook；仅在日志记 `enabled=false`。`LIVE_CONFIG_KEYS` 不含 `enabled` → 改后需重载（`enabled` 来自配置/settings 预热）。已核，非未知。
5. **`promptLang` 与语言包**：`pt-br` 支持；其他语言需自建；分词语言与条目语言一致性仅 README 说明，无自动检测。
6. **`privacy`**：仅 prompt 级红线；`lib/prompts/*/tools.md` 里的 privacy 句；无写入过滤/密钥扫描（源码 1079-1081 注释）。
7. **`backup` 恢复**：只有 `memory.db.bak` 写出，无恢复命令/自动回滚；`VACUUM INTO` 目标已存在会抛（源码注释：调用方先轮转；`backupMemoryDb` 轮转逻辑未逐行）。
8. **`memory_home` 切换** 与 running DB 的连接：切换后 DB 连接是否重开/旧 DB 是否关闭；`switchHomeDir` 处理文件列表（`window-index`/`trusted-workspaces`/`prompts`/logs?）需逐行；源码 `MEMORY_DB` 打开是 per-workspace（不受 home 影响），global home 主要影响日志/信任/语言包/window-index/迁移状态 → **全局 home 不等于记忆库位置**（记忆库总在工作区 `.dsh-meow`），这点 envelope "可选全局 home 目录" 易误解，应注明。
9. **`/dream` 在 WebUI 是否可见**：命令注册在 `ctx.get('commands')`，TUI/Web 命令面由宿主决定；README 说"在输入框敲 `/dream`"；未在 Web 端验证。
10. **跨进程一致性**：dream 有租约；普通写入无跨进程锁；多实例同时写同库靠 SQLite WAL+busy_timeout，可能 SQLITE_BUSY 未重试（未见写重试逻辑）→ 待核。
11. **`memory_home` 目标非空复用**：`reused-nonempty` 直接启用，不会合并旧目录内容；数据分裂风险（观察，非缺陷判断）。
12. **`window-index.json` 写入/清理**：`saveWindowIndex`/`loadWindowIndex` 的时机与字段（sessions→workspace）未逐行；`windowIndex` 在 `apply` 时恢复；`scan` 旧会话。
13. **`migrate-v0` 的源数据格式/触发条件**：只在 `$DSH_HOME` 存在旧 v0 存储时；具体帧格式（zstd）复杂未展开；`pre-migrate-backup` 位置与保留策略。
14. **客户端 UI 的完整设置项/预设**：`lib/client.js` 可读但 154KB；已确认字段清单与 `part` 菜单/折叠卡；自定义 CSS/交互细节未逐项。

## 3.14 功能候选（可开关方法/能力）

1. **七层独立表**（soul/user/project/fact/lesson/topic/rules；每层专属字段）。
2. **首轮长期快照**（soul/user/全局高重要度 rules/导引；独立 snapshot 消息，不改写 user prompt；`profileMax`/`titleMax`）。
3. **逐消息关键词命中 top-2**（只在用户消息、按条目 keywords/长词/覆盖；`hitTopK` 可调；`hitStopwords`）。
4. **当前 project 锚定**（`memory_project` 副作用 + 命中只搜全局/当前项目）。
5. **静态 guide 进 system prompt**（恒定文本保 KV 缓存；order 130；服务缺失降级）。
6. **压缩后重注入**（释放已见 + 长期快照 + 已查项目全景 + 本会话写入原文；上限 8/20）。
7. **按窗口 dream**（空闲 ≥180m + 峰时抑制 + 时区；主 agent 至多 3 轮；原子/topic/项目总结；`rulesReviewDays` 防 churn）。
8. **dream 跨进程租约 + 失败语义**（windows 租约；失败释放重试，连续 0 进展达 3 次封存；新活动或手动 `/dream` 可再触发；`backup` 收尾快照）。
9. **反思轮**（连续工具步 ≥7 触发自问式独立轮；最后工具 `memory_*` 跳过；`reflectTurns`/`reflect` 可调；失败下轮重试）。
10. **外部记忆库信任门**（本机创建/空目录/历史 window-index 自动信任；克隆库默认暂停；首轮提示一次；`/meow-trust` 即时恢复）。
11. **工作区停用名单**（`disabledWorkspaces`：读写整理全拒含手动 `/dream`）。
12. **会话级记忆参与三档**（`dream`/`inject`/`write`，`dream_skip` 表 + 面板菜单 + HTTP/SSE 实时对账；write-only 语义）。
13. **写入自动去重合并**（相似度 0.8 同层合并；importance 取 max；editHistory 记录）。
14. **可检索层/展示层分离**（fact/lesson/rules/topic 命中；project 全景、soul/user 首轮；todo 已完成/未完成）。
15. **`promptLang` 语言包**（zh/en/pt-br + 实例覆盖；工具/注入/反思/dream/BM25 分词一致；未配时首轮语言引导）。
16. **`memory_home` 全局目录切换**（预设 default/dsh-storage/plugin-root/自定义；同盘移/跨盘拷；旧目录保留；env/pointer 可覆盖）。
17. **旧档案迁移**（PROJECT.md→SQLite；v0 数据 zstd 迁移 + 备份 + 幂等标志；DB upgrade）。
18. **`delegate.model` 反思/dream 换模型**（仅这两类轮覆盖，轮末恢复主模型）。
19. **`privacy` 红线**（prompt 级；非写入闸门）。
20. **`backup` 一致性快照**（dream 收尾 `VACUUM INTO`，默认关）。
21. **`memory_dream` + `/dream` 手动整理**（不受峰时；主会话限定；租约去重）。
22. **客户端折叠/状态可视化**（注入横条、反思/dream 卡、会话列表 dream 图标、参与菜单）。
23. **调试/性能日志**（`dream-debug.log`、`perf.log`）。

---

# 4. dsh-auto-memory（c-fb47bd647c，v1.13.0，commit e2e18a5e）

## 4.1 范围与角色

- **角色**：纯 Markdown 文件 + YAML frontmatter 的 Claude Code 式持久记忆；`MEMORY.md` 是每次写入后全量重建的**派生索引**；带**信任状态机**（candidate/verified/disputed/superseded + 原文证据）、首 USER 后冻结的会话注入快照、注入审计、Web 面板（记忆库/注入记录/维护/设置）、Claude Code 导入/AGENTS.md 导出、自动整合（session end）与 dream 维护建议、健康检查、Recall Funnel、事件时间线、有效截止（validUntil）、程序性记忆（procedure）、跨项目引用/worktree 引用。primary memory。
- **源码可见性：full（服务端 + 客户端均可读）**：`lib/index.js`（6084 行，含 store/settings/import/consolidation/dream/health/audit/API/tools）、`lib/client.js`（220KB，面板四 Tab/导入/导出/设置/证据/历史）、`lib/index.d.ts`、`README.md`（英文 17.6KB，中文版 `README.zh.md`）、`package.json`、`cordis.patch.yml`。
  - 依赖：`@deepseek-ai/dsh-atomic-write`（跨进程锁 + 原子写）；宿主 `tools`/`systemPrompt`/`connection`（按需）；`node:fs` 直写 `$DSH_HOME`（**绕开 ctx.fs 沙箱**，决策 d4）；`llm` 仅自动整合/dream 时用宿主路由；无外部服务/嵌入/DB（`case` 边界、README:85, 248）。
- **注入/注册**：`inject=["tools","systemPrompt"]`（index.js:5997）；`ctx.inject(["connection"])` 按需挂面板 API；`apply()` 解析根目录、挂工具、整合、dream、审计、单 section、agent/session hooks；`Config` 为 schemastery；`name="dsh-auto-memory"`。

## 4.2 模型工具（7 个 `memory_*`；`defineTool` ×7；全部 `ctx.tools.register`，`when` 按会话 mode 隐藏）

| 名称 | 读/写/管理/查询 | 作用与关键行为（参数） | 证据 |
|---|---|---|---|
| `memory_write` | 写 | 写或更新一条持久记忆；同名复用=更新；`name`(kebab-case，必填，归一化)、`description`(≤160 字符，必填，索引一行摘要)、`type`(user/feedback/project/reference 必填)、`body`(Markdown 正文，必填；feedback 要求 **Why:**/**How to apply:**)、`procedure`(提议可复用已验证流程，需 type=feedback + 四节 Preconditions/Steps/Verification/Source，≤2000 字符；未 verified 时 pending review)、`title`(可选 ≤80)、`pinned`、`disabled`、`scope`(project/user；缺省=同名已存在层，否则 project)、`validUntilDays`(1–3650；0=清除；过期停止注入直到续期)、`keywords`(逗号分隔 3–5 别名)；同名更新；返回 `{name,operation,scope,pinned,redacted,procedurePendingReview,indexLevel}`（写入回执：redacted 数/索引 75% getting-full、90% near-cap；procedure 待审）；**不存代码库/AGENTS.md 已有内容** | index.js:2900-3043；README:109-113, 42-47, 55-57 |
| `memory_read` | 读 | 按 `name` 读全文（解析一层 `[[name]]` 互链，附已存证据）；`scope`(project/user/**cross_project**/**worktree**)、`project`(cross_project 时给源项目 ID/路径/唯一名)、`includeSourceContext`(回查源会话中引文窗口)、`includeHistory`(同层历史版本/坏链/冲突链)、`at`(读取某过去时刻生效版本，需已确认有效时间)；默认先 user 后 project | index.js:3044-3348 |
| `memory_list` | 查询/管理 | 列出持久记忆（name/description/type/scope）；`scope` 可选 project/user；用于写前去重；输出 `{memories:[…]}` | index.js:3349-3431 |
| `memory_search` | 查询 | 按词/别名/技术标识搜索（CJK 感知）；`query`(必填)、`currentOnly`(排除 superseded/disputed/disabled/expired；cross_project 默认 true)、`eventOnly`(只搜被跟踪事件；默认排除 inactive)、`occurredFrom`/`occurredThrough`(YYYY-MM-DD，含端点，排除无日期)、`procedureOnly`(只回已人工核实的可复用 procedure)、`scope`(project/user/cross_project/worktree)、`project`(仅 cross_project)；cross_project 最多 5 条示例；结果含 excerpt/score/procedure/project label/recallFields；返回 `referenceProject` 与读源提示 | index.js:3432-3599 |
| `memory_delete` | 写（删） | 按 `name` 删除一条（scope user/project，默认先 user 后 project）；用于记忆错误/过时；无 confirm 参数（单条删除即生效） | index.js:3600-3654 |
| `memory_prune` | 写（清理） | 列出（默认 dry-run）或删除 `olderThanDays` 未更新的记忆；`olderThanDays`(必填整数)、`scope`、`dryRun`(true 默认仅列候选；false 真删)；无生命周期元数据的记忆永不匹配；建议先 dry-run 给用户看再删 | index.js:3655-3767 |
| `memory_delete_all` | 写（批量删） | 删除某 scope（或两层）全部记忆；`scope`、`confirm`(必须显式 true)；破坏性，要求用户明确"全部忘掉"；工具提示要求用户明确同意 | index.js:3768-3831 |

**计数核对**：源码 7/7，与 envelope 一致；`write_methods=4`（write/delete/prune/delete_all）一致；另 `memory_write` 的 `procedure`/`pinned`/`disabled`/`validUntilDays`/`keywords` 是带状态语义的写参数。README 差异：`One minute` 段只列 5 个工具（write/read/list/search/delete，README:109-113）；roadmap 写 "four tools"（README:311）；但面板/正文另有 prune/delete_all 记录（README:312 "human-gated bulk delete"）——以源码 7 为准。
**门控**：`tools/pre-execute` 对 `memory_delete_all` 与 `memory_prune(dryRun=false)` 返回 `{kind:"ask"}` 审批（index.js:3832-3847）；`memory_write`/`delete` 无 ask；会话 mode=off 时 `registerMemoryTools` 以 `{when}` 隐藏工具（index.js:2893）；mode=workspace 时 user scope 不可用（`requireScope` 报错）；`execute` 内 `access(exec)` 做模式/权限检查（`policy.scopes`）。
**面板**：`memory.write` API 可设 `status`（含 verified，人工核实）、`supersedes`、`validFromMs`/`validUntilMs`、`pinned`、`disabled`、`title`；模型工具不能直接设 status/verified/证据/有效时间→**verified 只能由人**（经面板/API）。

## 4.3 命令 / CLI / HTTP / 面板

| 名称 | 子命令/方法 | 作用 | 证据 |
|---|---|---|---|
| 斜杠命令 | **0**（无 `/memory` 等） | envelope commands=0 属实；无 CLI | index.js 无 commands 注册；envelope |
| 面板 API（`connection.fetch.register`，`BASE="/api/auto-memory"`，**17 条**） | `GET config.get`；`POST config.set`；`GET groups.list`；`POST project.legacy.adopt`；`GET/POST session.memory-mode`；`GET/POST project.worktree-reference`；`POST library.search`；`GET memory.read`；`POST memory.write`；`GET import.claude.scan`；`POST import.claude.apply`；`GET audit.stats`；`GET health.report`；`GET dream.proposals`；`POST dream.apply`；`GET export.agents`；`POST memory.delete` | 运行时设置读写（白名单+范围校验、`memoryDir` 不可改、写后回读）；**`groups.list`**：`{groups, maxBytes, budgetBytes, claudeImportPending, legacyProject, effectiveTimeEditing, sessionMemoryModes, worktreeReferences}`，每个 group 含 `{key,scope,slug,memories,indexBytes,indexText}`，每条 memory 含 name/title/description/type/procedure/event/occurredOn/pinned/disabled/stale/indexed/expired/aging/validUntilMs/validFromMs/status/supersededBy/supersedes/evidence/createdMs/reads/legacyReads/updatedMs/importedFrom/bytes；旧项目目录显式 adopt；**`session.memory-mode`** GET/POST（default/workspace/off；需 session 已打开、非 busy，否则 409/404）；同仓 worktree 单向引用（读/存，default 模式可用）；库搜索；读/写/删记忆；Claude 导入 scan/apply；审计统计；健康报告；维护建议 proposals/apply；AGENTS.md 导出；`memory.delete`。没有 connection 时**整块不挂** | index.js:5223, 5470-5990；client.js 对应调用；README:115-181；envelope 未计数（17 条） |
| Web 面板（`client.js`） | — | 四个 Tab：`library`（记忆库）/`activity`（注入记录）/`maintenance`（维护）/`settings`（设置）；面板入口在「Memory」/记忆面板；每个 Tab 内：记忆卡片（信任徽章、读取次数、证据框、来源会话、pin/disable/edit/delete、索引是否列出、历史时间线/`at` 回放）、注入统计（按记忆/按项目、预算截断榜、Recall Funnel 注入未读、预算图表）、最近整合结果、健康板（5 类）、维护建议（merge/promote/retire，确认应用）、导入弹窗（Claude Code 勾选/来源状态）、复制 AGENTS.md 片段、设置卡（presets/滑块/来源 profile/override/↺ 重置）、Session memory 模式选择、同仓 worktree 引用 | client.js:264-300（ClaudeImport）、1981-2012（候选/争议证据框+核实）、2322+（维护/健康/建议）、2617-2680（设置）、3174-3200（tabs）；README:115-181, 268-290；**case 正文写的 "Memories/Insights/Health/Settings" 与源码 tab 键（library/activity/maintenance/settings，zh：记忆库/注入记录/维护/设置）不一致** → 记差异 |
| 同仓 worktree / 跨项目引用 | — | 面板「Memory Library → Same-repo worktree」选择接收会话+源 worktree 保存单向链接；default 模式可 `memory_search/memory_read scope:"worktree"` 只读引用；`cross_project` 可查询其他项目（只读、最多 5 例，需 `memory_read` 带 project ID）；`project.worktree-reference` API 读写 | README:127-139；index.js:2851-2890, 4233-4300；client 文案 `worktreeReference` |
| 事件时间线 / 历史 | — | `memory_search` `eventOnly` + `occurredFrom/Through`；`memory_read` `at`/`includeHistory`；`sourceContext` 回查；面板记忆卡片历史；`[[name]]` 互链解析 | index.js:3044-3599；README:123；`source-context` 2680-2740 |
| Claude 导入 watcher | — | 面板导入打开时每 **5 分钟**（`setInterval 3e5`）重扫 `~/.claude/projects/*/memory` 的 `totalImportable`，在列表上方显示"有 N 条可同步"提示；定时器 `unref` + `ctx.effect` 清理 | index.js:5519-5541；README:158-160 |

**差异**：envelope 只列 tools/write/commands；17 条 API、4 Tab 面板、"0 命令"的 TUI 空缺（无终端面）未在 envelope 说明。

## 4.4 宿主接缝

| 接缝 | 触发与行为 | 证据 |
|---|---|---|
| `systemPrompt.section`（唯一 section） | `name="memory:index"`、`order=4000`、`text=(context)=>audit.text(session?.header.cwd, session?.id, sessionMode(session))`：**每步求值**（内部按会话快照/签名去重）；空库返回 `""`；`mode=off` 返回 `""`；`workspace` 模式禁用 user 层；文本含记忆索引 + 写入指导（`MEMORY_POLICY_TEXT`）+ 上下文外壳；`{{` 中立化；内容/索引读取失败不阻断；audit 是 `text()` 内 fire-and-forget 副作用，绝不影响返回 | index.js:6068-6075, 4100-4224, 1411-1600；case a12 |
| 会话注入快照（首 USER 后冻结） | `registerInjectionAudit`：`sessionSnapshot` 按会话存 `{mode,text}`；首条真实用户消息到达后（`getQueryText` 取最近 6 条 USER 文本、≤1200 字符作一次性相关性选择）**定格**快照；此后会话内直接返回快照文本，不再求值；写入本会话不改变注入（工具即时可读，下会话生效）；`maxBytes` 改动下会话生效；无真实 USER 的会话（subagent 合成/纯程序驱动）保持动态求值；`snapshotRefresh` 语义由此实现（无 `session-start` 配置项，直接首 USER 冻结） | index.js:4150-4224；case a10,d3 |
| `session/event`（modes） | `turn/start` / `user/message` / `request/header` → `modes.markStarted(session)`（记录会话已开始，判定"只读/空闲"）；`consolidation` 另监听 `session/event`：`user/message`（只 `source.kind==="user"`）与（仅 `autoSummarize` 时）`assistant/message` 累积摘要；`tool/call` 命中 web/search/MCP 正则 → 标 `polluted`（污染警示） | index.js:6028-6030, 2407-2460 |
| `agent/created` | `modes.bindChild(session)`（继承父会话记忆模式，失败 warn）；首次见到该 session 时 `store.refreshIndex("project", cwd)`（及 default+enableUserScope 时 `refreshIndex("user")`）；记录最近 provider/model 路由（`lastRoute`，供 dream 用）；`refreshed` 集合去重；`session/disposed` 清理 | index.js:6036-6061 |
| `agent/disposed`（自动整合） | `registerConsolidation` 的 `agent/disposed`：过滤子代理（`delegationDepth`/`subagentDepth>0`；若子代理 polluted 则把父会话标 polluted）；`mode=off` 丢弃；`autoSummarize` 关丢弃；否则后台 `ctx.llm.stream` 让模型从缓冲提取"值得跨会话保留的新事实"；候选经 `sanitize`（normalizeName/类型/scope/截断、默认 candidate、命中指令注入模式→disputed）与查重（同名跳过）+ 冲突/矛盾检测后走 `store.write`（复用锁/原子写/安全层）；子代理的污染标记向父会话传播；失败静默 warn；`ctx.effect` 卸载时排空在途 Promise；已知限制：崩溃时未固化缓冲丢失。**不是**每轮写，而是 root agent 销毁/会话结束时的后台固化 | index.js:2176-2670；README:42-47, 316；case 失败项（自动整合） |
| `session/disposed` | `audit.cleanup(session)`、`consolidation.cleanup(session)`；default 模式：`dreaming.noteSessionEnded()` + `dreaming.tryRun(()=>lastRoute)`（满足条件才生成维护建议）；`refreshed` 清理 | index.js:6076-6082, 4604-4700 |
| `tools/pre-execute` | 先 `next()`；仅 allow 时：`memory_delete_all` → `{kind:"ask", reason:"…permanently deletes every memory in scope"}`；`memory_prune` 且 `dryRun===false` → `{kind:"ask", reason:"…permanently deletes matching memories"}`；其余放行 | index.js:3832-3847 |
| 工具注册 `when` | `ctx.tools.register(definition, { when: ({agent}) => sessionMode(agent.session) !== "off" })`：off 会话工具从模型面消失；workspace 模式在 execute 内限制 user scope；default 模式才可 cross_project/worktree | index.js:2851-2893 |
| 设置热更 | `settings.json` 旁车文件（`$DSH_HOME/memory/settings.json`）存用户覆盖；`loadSettings` 读入 `live` 对象（合并于 profile 声明配置之上，不碰 DSH settings 服务、不改 cordis.patch.yml）；`live` 被 `registerMemoryTools`/注入/整合/dream 共享引用读取；`memoryDir` 不可运行时改（改根=迁移）；配置白名单+范围校验，畸形值静默丢弃；`writeFileAtomic` + `withLockRecovery` 串行写 | index.js:5097-5220；README:259-290；case d1 |
| 旧目录 adopt | `project.legacy.adopt`：把旧版目录（`legacyProjectKey`）一次性拷贝到当前 workspace 的 `projectKey` 目录，保留源归档与目标已有记录；claim 文件 `.auto-memory-legacy-adoption.json`（防重复/防错认）；`legacyProject` 检查 available/claimed/adopted | index.js:413-453, 868, 930-980, 5566-5586 |
| `ctx.effect` teardown | 排空审计链/整合在途 Promise/清理 watcher 定时器 | index.js:6063-6067, 5534-5541, 2655-2665 |

**注入位置/顺序**：唯一自动通道 = `systemPrompt.section`（order 4000），**不是消息**；会话内冻结（首 USER 后零追加）；不写自定义 session 事件（避免 DSH resume 拒读）；写入/整合审计走 `audit.jsonl` + 标准 `tool/call`/`tool/result`。**没有** pre-step 注入、没有 message-side 注入、没有压缩事件监听/压缩后重注入（压缩只通过"首 USER 冻结/新会话"语义间接处理；`context` 每步读快照）。

## 4.5 存储与格式

| 项 | 观察 | 证据 |
|---|---|---|
| 根目录 | 默认 `join(resolveDshHome(), "memory")`（`$DSH_HOME/memory`）；`Config.memoryDir` 可覆写（绝对/相对，`resolve`）；`rootDir` 不可运行时改 | index.js:6000, 6009；README:284 |
| 作用域目录 | `user` → `<root>/_user/`（`USER_SCOPE_DIR`）；`project` → `<root>/<projectKey(cwd)>/`（`projectKey` 照抄官方 session-persistence-jsonl 算法；project scope 必须带 cwd，拒绝回退 `process.cwd()`）；`saveProjectCwd` 记录 cwd；旧目录 `legacyProjectKey`；`forProject`/`scan` 支持 user+project | index.js:208, 387-453, 909-960；case a4 |
| 记忆文件 | 每条记忆一个 Markdown 文件：YAML frontmatter + 正文；文件名=归一化 `name`（`[a-z0-9-]`，kebab-case）；保留名 `memory`（与 `MEMORY.md` 在大小写不敏感 FS 撞名，写前拒绝）；frontmatter 字段：`name`、`description`、`type`、`title`、`created`、`updated`、`lastRead`、`reads`、`legacyReads`、`legacyLastRead`、`pinned`、`importance`、`disabled`、`origin`、`status`、`evidence`、`supersededBy`、`supersedes`、`validFrom`、`validUntil`、`keywords`、`procedure`、`event`、`occurredOn`；畸形/符号链接文件跳过 | index.js:445-452, 540-640；README:87-101；case a4,a5,a6 |
| 派生索引 | `MEMORY.md`（`INDEX_FILENAME`）每作用域目录一个；每次写入/删除后**全量重建**；删空即移除索引文件；索引项 = 按 `memoryScore` 排序的可见记录（`disabled!=true`、`status!=disputed/superseded`、未过期、未 stale）；`pinned` 优先且不被截断；索引行=`- [title](name.md) [📌] — description`（`renderIndexBody` 不写日期；README 示例里的日期属于描述文本）；`{{` 中立化；大小写不敏感保留名防护；`indexByteBudget` 扣政策文本/外壳/余量 | index.js:382, 1083, 1244-1314, 1411-1600, 1310-1340；README:170-192；case a4 |
| 辅助文件 | `audit.jsonl`（注入审计；>1MB 保留尾部一半轮转）；`search-usage.jsonl`（搜索曝光：每次 search 的 items/scope/ts）；`settings.json`（运行时设置覆盖）；`proposals.json`（dream 维护建议 + `generatedAt` + library 指纹）；`dream-state.json`（`lastRun`/`sessionsEnded`）；`worktree-references/`（同仓 worktree 单向引用）；`_user/` + 项目目录；`README` 未提的 `.auto-memory-legacy-adoption.json`（旧目录 claim） | index.js:3869-3915, 4478-4483, 5113, 868, 4223-4300；README:296-304 |
| 事实源 vs 派生 | `.md` 文件是唯一事实源；`MEMORY.md` 是派生索引；`audit.jsonl`/`search-usage.jsonl` 是旁路审计（不占注入预算、不进索引、失败静默）；`proposals.json` 是待审建议；`settings.json` 是用户覆盖；`dream-state.json` 是运行状态 | README:87-88, 296-304；case d1,d5 |
| 锁/原子/并发 | `withLockRecovery`（官方 `dsh-atomic-write` 跨进程锁）+ 原子写；索引重建在锁内；旧目录 adopt 双锁（源/目标）；`settings` 写也走锁+原子写；多进程共享同一 home 时串行化而非 DB 强一致；提交后崩溃窗口靠锁恢复；符号链接豁免 | index.js:358-373（存储约束注释）、438-453, 930-980；README:84, 208-211；case d4 |
| 元数据/派生 | `reads`/`lastRead`/`lastReadMs`、`legacyReads`/`legacyLastRead`（旧字段兼容）、`pinned`、`importance`（缺省按类型：feedback 8/user 7/project 6/reference 4）、`disabled`、`validUntil`、`keywords`、`procedure`、`event`/`occurredOn`、`origin`、`evidence`、`supersedes`/`supersededBy`、`validFrom`；`reads` 提升排序（1+0.15×min(reads,20)，上限×4）；aging（90 天未验证 candidate ×0.85） | index.js:846-880, 699-703；README:42-47, 55-57, 170-181 |
| 迁移 | 旧目录 adopt（显式，不自动）；旧版 legacy import 识别（无 origin 块，按内容哈希等同）；`projectKey` 变更后旧目录可通过 adopt 迁移；无 DB 迁移 | index.js:413-453, 4700-4930；README:141-160 |

## 4.6 检索与排序

| 维度 | 观察 | 证据 |
|---|---|---|
| 检索通道 | **BM25F 风格加权字段检索**（`rankRecall`）：字段权重 `name 3 / title 3 / description 2 / keywords 3 / body 1 / eventQuote 1`，各字段归一化（0/.25/.5/.25/.75/.75），`scale=weight/(1-norm+norm*len/avg)`；token 类型 identifier(×4) / phrase(×2.5) / word(×1) / bigram(×0.15)，CJK bigram、停用词、短语匹配；`idf=log1p((N-df+0.5)/(df+0.5))`；饱和 `2.2*count/(sat+count)`；`preferVerified` 时 verified ×1.2；`memory_search` 最多 8 条，`cross_project` 截 5 条（query ≤256 字符）；`score` 归一为 `score/(1+score)`；**无嵌入/无语义**；`library.search` 面板搜索=正文/关键词短语+词项（`searchLibrary`，`field: body\|keywords`，≤8 条）；`memory_read` 按名读（含 `[[name]]` 互链） | index.js:1690-1842（`rankRecall`）、1955-1995（`searchLibrary`）、1984-1993（`searchRecall`）、3542-3595；README:123, 87-101 |
| 排序 | `memoryScore = importance × readsBoost × agingDecay × recency(0.995^天, 按天取整，保当日稳定)`；`importance` 缺省按类型（feedback 8/user 7/project 6/reference 4）；`readsBoost=1+0.15×min(reads,20)`（上限 4 倍）；`agingDecay`=90 天未验证 candidate ×0.85；`anchor=lastReadMs ?? updatedMs ?? createdMs`；`pinned` 最前；同分 `name` 稳定排序；`memory_search` 另用 `score/(1+score)` 相对分（0–1）、`preferVerified` ×1.2 | index.js:840-880；README:42-47, 55-57；case 失败项 |
| 过滤/时间/事件 | `currentOnly` 排除 superseded/disputed/disabled/expired（`cross_project` 与带日期/`eventOnly` 搜索默认 true）；`eventOnly` 只看事件；`occurredFrom/Through` 日期范围（含端点，排除无日期）；`procedureOnly` 只回已核实 procedure（经 `availableForRecall`：feedback+verified+未 disabled+未 superseded+有效+四节可解析）；`memory_read` `at` 回放历史有效时间、`includeHistory` 版本/链、`includeSourceContext` 源证据窗口；`validUntil` 过期后停注入/需续期（**pinned 不豁免过期**）；`staleAfterDays` 软隐藏"未 pinned 且 reads=0 且 updated 超过 N 天"的旧记忆（文件保留，`memory_list` 可见）；`disabled` 软静音；`pinned` 不截断/不被 stale 隐藏；`recallNotes` 输出状态标注（`EVENT <date>`、`CANDIDATE (unverified)`、`VERIFIED`、`DISPUTED`、`SUPERSEDED by`、`EXPIRED`、`DISABLED`） | index.js:3432-3599, 3044-3348, 674-705, 1844-1885, 195-199；README:87-101, 172-181, 523-551 |
| 跨项目/worktree | `cross_project` 最多 5 例、只读、带来源项目 ID/label，提示"经验来自源 workspace，当前事实本地核实"；`worktree` 只读链接源 worktree；`project` 参数仅 cross_project 合法；default 模式才允许 | index.js:3432-3599, 2851-2890；README:127-139 |
| 注入选择（索引） | 注入索引按 `memoryScore` 排（`pinned` 最前）；预算按**字节**（`maxBytes=16384` 默认，扣政策/外壳/余量）；超预算时先给 **project 池 `floor(available*0.6)` 上限**，project 用不满的余量再给 user 池（README 表述为"当前工作区记忆保证 60% 份额"）；首 USER 快照时以最近 6 条 USER 文本作 query 做一次性相关性选择（`scoreOf`：标题/描述/keywords 覆盖度；若预算内全量则无需选择）；`memoryScore` 含 reads/updated；`pinned` 行优先 | index.js:1476-1600, 4150-4224；README:170-181；case a2 |
| 预算/失败 | 索引按字节截断（默认 16KiB，上限 64KiB；`settings` 范围 1024–65536）；`maxBytes` 只影响新会话快照；注入失败/畸形文件/符号链接跳过；空库输出空串；`audit` 失败静默；无 embedding，语义相近/跨语言召不到 | README:170-181, 209-211；index.js:1597-1600, 4170-4224；case 失败项 |

## 4.7 注入与可见面

- **推送/拉取**：唯一自动推送 = system prompt 索引段（按字节预算截断的**索引**，不是全量正文）；正文靠 `memory_read`/`memory_search` 拉取；`cross_project`/`worktree` 按需只读。
- **首轮/每轮/命中/压缩后**：section 每步求值，但**首条 USER 消息被捕获后的首次组装定格**为会话快照（`getQueryText` 取最近 6 条 USER 文本；无真实 USER 的会话保持动态）；首 USER 前动态求值（给空库首写一个在首 USER 定格的机会）；首 USER 后写入本会话不改变注入（下会话生效）；无 compaction 事件监听/压缩后重注入（快照只在新会话/新 USER 后重算；同会话内不更新）；`workspace` 模式禁用 user 层；`off` 输出空串且工具隐藏。
- **索引/全量/片段**：注入=索引条目（`- [title](name.md) [📌] — description` 形态；`renderIndexBody`），非全文；预算截断会丢部分条目（`truncated` 记录在审计）；project 池先取 `floor(available*0.6)` 上限，余量给 user 池。
- **去重/来源标记**：索引按名唯一；写入同名更新；`[[name]]` 互链（读取时解析一层）；`origin` 块标记 Claude 导入来源（kind/slug/file/imported/hash）；`evidence` 引文；`supersedes`/`supersededBy` 取代链；`status` 徽章（candidate 未核实/disputed/superseded 永不注入）；`disabled` 软静音；`pinned`；`memory_search`/`memory_read` 行带状态注释（EVENT/CANDIDATE/VERIFIED/DISPUTED/SUPERSEDED/EXPIRED/DISABLED，`recallNotes`）；`read` 附 `evidence`/`includeSourceContext` 窗口。
- **外部记忆提示/guide**：注入段内含 `MEMORY_POLICY_TEXT`（何时写 memory_write、四类型、feedback 的 Why/How、绝对日期、`[[name]]`、不要重复记录代码库/AGENTS.md；措辞随版本）；`CLAUDE.md`/`AGENTS.md` 摘要（`collectInstructionDigest`）在整合 prompt 中作"已有指令"参考，不直接注入（README:123："不要记录代码库/AGENTS.md 已有内容"）；`readSourceContext` 提供源证据窗口。
- **未调用回退**：不调用工具则只有索引进入上下文（正文不在）；空库/off/无 cwd → 不注入；index 段读失败不阻断；`memory_search` 无结果提示 `memory_list`；`memory_read` 未找到返回错误。

## 4.8 写入、信任与审批

| 项 | 观察 | 证据 |
|---|---|---|
| 显式写 | `memory_write`（同名更新/新建；锁内原子写+全量重建索引；返回写入回执）；`memory_delete`；`memory_prune(dryRun=false)`；`memory_delete_all(confirm=true)`；面板 `memory.write`/`memory.delete`；旧目录 adopt | index.js:2900-3831；README:294-304 |
| 自动捕获/后台 | **不自动捕获对话**；`autoSummarize=true`（默认 false）时在 root agent disposed 用 LLM 从缓冲提取候选（默认 candidate）；`dream`（需 `autoSummarize` 且 `lastRoute`；间隔 `DREAM_INTERVAL_MS=86400000` 即 1 天、`DREAM_MIN_SESSIONS=3` 次会话结束、库 ≥8 条且 active ≥4 条；生成 `proposals.json`，最多 8 条建议，含 LLM + 确定性近重复合并候选；**只产建议不自动改库**，需 `dream.apply` 确认；`merge`/`promote`/`retire`；库变则 stale/409）；`import.claude.apply`；`project.legacy.adopt` | index.js:2176-2670, 4478-4700；README:42-47, 90-101 |
| 审批/门控 | `memory_delete_all` 与 `prune(dryRun=false)` 走宿主 `ask`；`procedure` 待审；无"写审批开关"；会话 mode=off 隐藏工具/不注入/不整合；workspace 模式限当前工作区；`autoSummarize` 默认关；`dream` 需确认；无 DB 清理 | index.js:3832-3847, 2818-2893, 2407-2470 |
| 信任状态机 | 四态 `candidate`/`verified`/`disputed`/`superseded`；整合产物默认 **candidate**；`verified` **只能由人**在面板授予（`memory.write` API 设 status）；`disputed`/`superseded` **永不注入**；内容变更降级信任并使旧证据过期；`disputed` 可由"描述/正文命中指令注入模式"自动标（`sanitizeCandidate` 2280；`store.write` 1107 单点二次检查，双保险幂等）；`evidence` 原文引文，伪造 quote 在转录核对中被丢弃；`procedure` 未 verified 只 pending，不注入（`availableForRecall` 要求 feedback+verified+未 disabled+未 superseded+有效+四节可解析）；`disabled` 软静音；`memory_read` 候选/争议显示证据与来源会话 | index.js:2260-2300, 673-680, 184-199, 1098-1120；README:42-47, 55-57, 90-101；case a7,d2 |
| 安全/密钥 | 写入单点 `detectSecrets`/`redactSecrets`（1.6.0：写入含密钥返回 `redacted` 数 + "已脱敏"回执，不静默）；`sanitizeContent`（stripMemoryTags + redactSecrets）；`{{` 中立化（防 prompt 注入）；`normalizeName` + 保留名；`stripMemoryTags`；`collectInstructionDigest`；Claude 导入走同一 `store.write` 安全层；`origin` 指纹防篡改/可撤销；`privacy` 无此概念（auto 无 privacy 开关）；快照未见独立 SECURITY 文件 | README:46, 55-57, 204-211；index.js:840-860, 2999-3024；case a7 |
| 去重/合并/替代/冲突 | 写入同名更新；整合：`pickBestMatch`（name 覆盖≥0.6 / 描述 Jaccard≥0.7；superseded 不参与匹配）+ `decideConsolidationAction`（create/update）；**update 时若 `detectContradictions` 命中（日期集不相交/同单位数值不同等强信号）→ 写新版本 `name-v2/-v3` 并 `supersedes` 旧名，旧记录标 `superseded`（旧行保留，可恢复）**；已验证 procedure 不被 update 覆盖；create 时 `importance < minImportance` 或 `isChitchat` 跳过；`event` 候选走 `onlyIfAbsent`/`expectedEventEvidence` 防重；`dream.apply` 可 merge（keeper=targets[0]，其余 superseded，body 合并截断 2000，reads 合并；procedure 拒绝 merge）、promote（pinned=true）、retire（disabled=true，可恢复）；`memory_delete_all` 批量删；`health` 报 superseded 不可注入；内容变更降级信任 | index.js:255-360, 2568-2620, 2668-2700, 5850-5940, 5341-5425；README:42-47 |
| 失败方向 | 畸形/符号链接文件跳过；写入失败抛错→回执 `operation` 不产生；审计 fire-and-forget 失败静默；整合失败 warn（outcome failed/no-route/unavailable/no-transcript）；dream 生成失败静默（建议可 stale）；`memory_delete_all`/prune 需确认；`{{` 已中和；无 DB 事务（文件级） | index.js:2176-2670, 3881-3909；README:296-304；case 失败项 |
| 外部导入信任 | Claude 源目录**只读**；导入 `origin` 指纹（kind/slug/file/imported/hash）；取消勾选即从本插件删除（源不动）；导入后被编辑标 modified 保留；旧版无 origin 按内容等同识别为 legacy import；同名跳过不覆盖；项目归属靠源 session jsonl 的 cwd；无 jsonl 的冷目录 cwd=null → 只能导入 user 层 | index.js:4700-4930, 5743-5799；README:141-160；case d6 |

## 4.9 生命周期（衰减/配额/归档/清理/删除/遗忘/反思/整理/dream）

- **有效性与过期**：`validUntilDays`（1–3650；0 清除）→ frontmatter `validUntil` epoch；过期后停止注入、在健康板列入 `expired` 可一键续期、`memory_read` 标记历史；`validFrom`/`validUntil` 支持 `at` 回放与版本有效区间；`expired` 在 `health` 有 `expired` 列表；无自动删除。
- **软淘汰（stale）**：`staleAfterDays`（默认 0 关；>0 时满足"`pinned!==true` 且 `reads===0` 且 `updatedMs` 早于 N 天"的陈旧记忆不进索引，文件保留，`memory_list` 可见）；`validUntil` 过期不豁免 pinned；`aging`（90 天未验证 candidate ×0.85）仅影响排序。
- **删除/遗忘**：`memory_delete`（单条）、`memory_prune`（按天数，dry-run 默认 + ask 审批）、`memory_delete_all`（scope 全删，confirm+ask）、面板删；`disabled` 软静音（不删除）、`superseded` 软替代、无 `archived` 状态；无"遗忘"命令；`memory_delete_all` 不可恢复。
- **维护/dream**：`dream` 在会话结束（session/disposed，default 模式）且满足条件时生成**维护建议**（merge/promote/retire，≤8 条）；`dream.apply` 需指纹一致、目标存在、非 superseded/disputed；merge 不可用于 procedure；`proposals.json` 可 stale；`dream.proposals`/`dream.apply` API；`dream-state.json` 记 lastRun/sessionsEnded。
- **自动整合（consolidation）**：`autoSummarize=true` 时 root agent disposed 触发；过滤子代理；污染标记（web/search/MCP 工具调用）→ prompt 加"只持久化用户自己陈述的事实"纪律 + 污染标记向父会话传播；候选 sanitize/去重；**update 时若矛盾强信号命中 → `name-v2/-v3` 新版本 + `supersedes` 旧名 + 旧记录 `superseded`**；`event` 候选按 `onlyIfAbsent`/`expectedEventEvidence` 去重；已核实 procedure 不覆盖；create 时 `importance < minImportance` 或 `isChitchat` 跳过；写库失败静默；`agent/disposed` 触发（非 session end）；默认关；`autoSummarizeMaxMemories=5`、`autoSummarizeMaxTokens=2048`、`minImportance=4`（值门）、`chitchat` 抑制；结果写 `audit.jsonl`（kind:"consolidation", outcome/candidates/written）。
- **配额/预算**：注入字节 `maxBytes`（默认 16384；范围 1024–65536；超预算 project 池先取 `floor(available*0.6)`，余量给 user 池）；索引条目数不限（按预算）；`validUntilDays` 1–3650；`staleAfterDays` 0–3650；`minImportance` 0–10；`autoSummarizeMaxMemories` 1–20；`autoSummarizeMaxTokens` 2048；`maxBytes` 改下会话生效；无条数上限。
- **健康板**：`health.report` 五类：`unverified`（candidate，含 hasEvidence）、`zombies`（reads=0 且 created>30 天，非 disputed/superseded）、`expired`、`deadLinks`（`[[name]]` 指向不存在，每记录最多 3 个）、`conflicts`（跨层同名 `cross-scope`；同层描述相似≥0.9 `near-duplicate`，最多 20 对）；健康板行可跳到记忆卡/一键续期。
- **反思**：无"反思轮"；`dream` 是维护建议，不自动改写；client 无 `Insights` tab（源码 tabs 是 library/activity/maintenance/settings；`activity` 是注入记录/漏斗，不是 LLM 反思）。

## 4.10 配置 / 默认值 / 模式

**`Config`（schema 8 字段，`index.js:5998-6007`）**：
| 字段 | 默认 | 范围/说明 | 证据 |
|---|---|---|---|
| `maxBytes` | 16384 | 运行时可改 1024–65536；注入预算（索引+指导+外壳） | index.js:5985, 5116-5121；README:270 |
| `memoryDir` | 未设→`$DSH_HOME/memory` | **不可运行时改**（改根=迁移） | index.js:6000, 6009, 5108；README:284 |
| `enableUserScope` | true | 用户层总开关；false 时所有路径 user 层关闭；仅 profile 配置 | index.js:6001；README:285 |
| `autoSummarize` | false | 会话结束自动固化；运行时可改 | index.js:6002；README:273 |
| `autoSummarizeMaxMemories` | 5 | 运行时可改 1–20 | index.js:6003, 5135-5140；README:274 |
| `autoSummarizeMaxTokens` | 2048 | 仅 profile 配置 | index.js:6004；README:288 |
| `minImportance` | 4 | 运行时可改 0–10（0=关） | index.js:6005, 5122-5127；README:271 |
| `staleAfterDays` | 0 | 运行时可改 0–3650（0=关） | index.js:6006, 5128-5133；README:272 |

**运行时设置（`settings.json` 覆盖，白名单 5 字段）**：`maxBytes`(1024–65536, step 512)、`minImportance`(0–10)、`staleAfterDays`(0–3650)、`autoSummarize`(boolean)、`autoSummarizeMaxMemories`(1–20)；不在此表（profile-only）= `memoryDir`、`enableUserScope`、`autoSummarizeMaxTokens`；每字段显示"profile 默认/你的覆盖"、可逐项 ↺ 重置；预设立场（client）：**Focus** `maxBytes=4096,minImportance=4`；**Balanced** `16384/4`；**Companion** `32768/1`（命名：presetFocus/Balanced/Companion）；`memoryDir` 不可覆盖；`cwd` 不参与设置。
**模式**：`SessionMemoryModes`：**default**（当前工作区 + 启用 user 层；可显式 cross_project/worktree）、**workspace**（只当前工作区：注入/工具/整合都限该 workspace；user scope 不可用）、**off**（隐藏工具、不注入、不整合）；每会话选择存 `session-modes.json`（`SessionMemoryModes` 绑定 child 继承）；`session.memory-mode` API 读写（只读连接需空闲）；三模式（**不是 4**；envelope 没写 modes，auto 无“4 modes”）。
**其它开关**：`enableUserScope`；`autoSummarize`；`staleAfterDays`；`minImportance`；`pinned`/`disabled`；`validUntilDays`；`privacy` 无。
**环境变量**：`DSH_HOME`（默认根 `$HOME/.dsh` → memory）；无 API key；无网络。

## 4.11 导入 / 导出 / 迁移 / 交接

- **Claude Code 导入（scan→勾选→apply）**：读 `~/.claude/projects/*/memory`（只读）；四类型一一映射、H1→title、`metadata.modified`(ISO)→epoch、未知类型→reference；同名跳过不覆盖；项目归属从源 session `*.jsonl` 首条含 cwd 的行恢复真实路径；无 jsonl 的冷目录只能导入 user 层；导入文件写 `origin{kind,slug,file,imported,hash}`；取消勾选已导入条目=删除本插件副本（源不动）；导入后被编辑→指纹不匹配→标 modified 保留；旧版无 origin 按内容等同识别为 legacy import；面板"Import from Claude Code" + 5 分钟 watcher 提示；`import.claude.scan`/`apply` API。
- **AGENTS.md 导出**：面板按钮把 **trusted** 记忆（`verified` 或无 status；candidate/disputed 不导出）渲染成 AGENTS.md 片段复制到剪贴板；`export.agents` API 返回 content+count；可粘到 Claude Code/Codex/Cursor。
- **旧目录迁移**：`legacyProject`/`adoptLegacyProject`（`project.legacy.adopt` API）；claim 文件防重复/错认；保留源归档与目标已有；旧版 legacy import。
- **备份**：无独立备份/快照；事实源是普通文件，可手改/grep/git（README:87-88, 191-192）；`audit.jsonl` 1MB 轮转保尾半；无恢复命令。
- **交接**：文件可进 git；`origin` 指纹/证据引文/`supersedes` 链随文件走；`README` 定位与 Claude Code 同构（MEMORY.md 派生索引+单文件 frontmatter+四类型）。
- **无导出/导入**：无 ZIP/pack、无 DB、无 Claude 反向写回（只读源）、无跨项目写。

## 4.12 可观测 / 审计

- **注入审计**：`audit.jsonl`（`AUDIT_FILENAME`）：每次注入记录 `{ts,sessionId,cwd,projectSlug,injected[],truncated[],bytes,items[{name,scope,included}],budget,frozen}`；按会话注入集合签名去重（变化才追加）；解析容错；`audit.stats` API 聚合返回：`sessions`、`injections`、`avgBytes`、`memories`（每条 `injectedCount/truncatedCount/lastTs` + `scope` 标注 user/project/both/missing）、`scopedMemories`（按 scope+slug 的 identity 计数）、`projects`（cwd/sessions/injections/avgBytes/memories/truncated/lastTs）、`timeline`（最近 50 条注入记录：injected/truncated/items/budget/frozen/projectSlug）、`consolidation`（最近一次 outcome/candidates/written）、`consolidationEnabled`、`projectSlug`、`searchShown`（搜索曝光 Top）、`workspaces`；`search-usage.jsonl` 记录每次搜索的 items（≤8）与 cwd；`audit.jsonl` >1MB 保留尾半（`appendAuditLine` 跨进程锁 + 进程内链）；审计失败静默；`audit.text` 是纯函数读 + fire-and-forget 副作用，不占注入预算、不进索引。
- **Recall Funnel**：注入→读取的漏斗（`audit.stats` + 面板 activity：per memory/per project、read counts、never read/recall funnel、budget/harness 图表、最近整合结果、快照阶段/budget 每条注入记录）。
- **健康检查**：`health.report`（5 类，见 §4.9）；面板 Health/维护板（行可跳转/续期）；`expired`/`conflicts`/`zombies`/`deadLinks`/`unverified`。
- **写入回执**：`memory_write` 返回 `{name,operation,scope,pinned,redacted,procedurePendingReview,indexLevel}` → 文本提示（redacted 警告、索引 75%/90% 提示、procedure 待审）；`indexLevel` 两级（`getting-full`≥75%、`near-cap`≥90%）。
- **面板指标**：统计瓦片（记忆数/读取数/注入数/预算/健康计数/最近整合）、per-project、注入日志、搜索曝光；`audit.stats` 的 perMemory/perProject/perIdentity/injectedCount/truncatedCount/searchShown/consolidation/workspaces；`groups.list` 的每条 `reads`/`indexed`/`stale`/`expired`/`aging`/`status`/`evidence`/`indexBytes`；`health.report` 五类计数；`dream.proposals`（stale 标记）；`config.get`（profile/override 来源）。
- **源证据/历史**：`memory_read` 的 `evidence`/`includeSourceContext`（源会话窗口，状态：available/no-saved-source/missing/outside-workspace/unavailable/read-limit/not-found/ambiguous）/`includeHistory`/`at`；面板证据框/来源会话/历史时间线/版本链接（含 broken/conflicting）。
- **日志**：`ctx.logger.warn`（整合/dream/审计/清理失败）；无独立 `logs/` 目录；无 trace；无成本账本（LLM 调用只在 autoSummarize/dream 时发生，不记账）。

## 4.13 明确未知 / 证据不足 / 本快照没看到

1. **`MEMORY_POLICY_TEXT`/`CONTEXT_OPEN`/`CONTEXT_CLOSE` 完整文案与版本差异**：注入段外壳与写入指导文本在 1411-1600；未逐字展开；`{{` 中立化实现细节可见但未逐行。
2. **`memory_search` 的搜索实现/打分公式**：**已核**：`searchRecall`→`rankRecall`（BM25F 加权字段，name/title 3、description/keywords 2–3、body 1；identifier 4/phrase 2.5/word 1/bigram 0.15；`idf`、饱和、verified ×1.2、top 8、cross 5、score/(1+score)）；`library.search` 用另一函数 `searchLibrary`（短语/词项全匹配，`field: body|keywords`，≤8 条）。剩余未知：tokenizer 的分词表/停用词集合细节、`queryPhraseMatchers` 短语判定细节、`preferVerified` 之外是否还有别的加权（README 未列）。
3. **`memory_write`/面板是否写 `evidence`/`event`/`occurredOn`/`supersedes`**：**已核**：模型 `memory_write` 参数无 `evidence`/`event`/`occurredOn`/`supersedes`；面板 `memory.write` 可设 `status`/`supersedes`/`validFromMs`/`validUntilMs`/`pinned`/`disabled`，但**不传** `evidence`/`event`/`occurredOn`；`evidence`/`event`/`occurredOn`/`correctsEvent` 只由**自动整合候选**（`sanitizeCandidate`，要求 quote 出现在用户轮/转录中）产生；因此事件时间线数据来自整合（或手改文件/旧版），不是普通工具写入。
4. **`importance` 在工具/面板的写入**：`memory_write` 参数无 `importance`；`DEFAULT_IMPORTANCE` 按类型缺省（feedback 8/user 7/project 6/reference 4）；整合候选可带 `importance`（`sanitizeCandidate` 1–10）；面板 `memory.write` 也未传 `importance` → 人工调 importance 未在 API 见（可能仅手改/整合）；`minImportance` 值门只作用于整合 create。
5. **`eventOnly`/`occurredFrom` 数据来源**：**已核**：`event:true` 记录由整合候选产生（要求 evidence 引文在用户轮、`occurredOn` 为 YYYY-MM-DD、procedure 与 event 互斥、`correctsEvent` 形如 `event-<32hex>`）；`eventOnly`/带日期搜索默认 `currentOnly`；`event` 同 `onlyIfAbsent`/`expectedEventEvidence` 防重。
6. **`memory_prune` 的"生命周期元数据"判据**：描述"Memories without lifecycle metadata are never matched"；具体判据（`updatedMs`/`createdMs`/`occurredOn`？）未逐行（`prune` 工具 execute 段未逐行读）。
7. **`memory_delete_all` 的具体删除范围/是否也删索引/是否清 audit**：只知 `store.delete` 循环（每次删除重建索引）；是否清 audit/search-usage 未见；`scope` 两层时先 user 后 project。
8. **`detectContradictions` 的调用面**：**已核**：用于整合 update 分支（命中→`name-vN` 新版本+`supersedes`+旧行 `superseded`）；health `conflicts` 是另一套（跨层同名 + 描述相似≥0.9），不走 `detectContradictions`；其余（是否用于面板/其他路径）未见。
9. **`consolidation` 候选的 `supersedes`/冲突处理**：**已核**（见 §4.8）：`create/update`；冲突强信号→版本化 supersede；已验证 procedure 不 update；`event` 走 `onlyIfAbsent`/`expectedEventEvidence`；`update` 时是否清理旧字段（如旧 keywords/evidence）未逐行。
10. **`session-modes.json` 格式与 `bindChild` 继承规则**：只知 `SessionMemoryModes`（rootDir, lookup sessions）；具体文件结构/键/继承与只读会话判定在 4390-4460；未逐行。
11. **`worktree-references` 文件/目录格式**：`WorktreeReferences(root)` 目录 `worktree-references`；读写/校验细节（4223-4300）未逐行；`project.worktree-reference` 的 POST 字段未逐项。
12. **`health` 的 `zombies`/`expired`/`deadLinks`/`conflicts` 在 client 的完整交互**（跳转/续期/忽略）未逐行；`buildHealthReport` 的 `conflicts` 合并（cross-scope + near-duplicate ≥0.9，上限 20）已见。
13. **audit 的 `items` 字段与 `included` 语义**、`lastSignature`（cwd/maxBytes/frozen/items）变化触发条件；`frozen` 字段；`sessionSnapshot` 在 mode 变化时重取（`snap?.mode===mode`）——已见，边界未逐行。
14. **`memory_search` 与 `memory_list` 在 `workspace` 模式下的 `scope` 处理**：`workspace` 模式 `user` 报错文案已见；`cross_project`/`worktree` 在 default 才可用（`canReadOtherProjects`）。
15. **多进程/锁**：`withLockRecovery` 锁粒度（以 `INDEX_FILENAME` 为锁 key；user 与 project 不同目录）；跨进程写同一文件/不同文件的串行化语义；`appendAuditLine` 锁 key；未逐行验证。
16. **版本/兼容**：README 说 verified on dsh 0.2.2-rc.3；`case` 也未验证其他版本；`{{` 中立化/`DSH 0.2.x` 依赖在 `d3` 描述；`@deepseek-ai/dsh >= 0.1.5-rc.2`。

## 4.14 功能候选（可开关方法/能力）

1. **文件即记忆 + 派生 `MEMORY.md` 索引**（Markdown+frontmatter；每次写/删全量重建；删空移除；可手改/grep/git）。
2. **信任状态机**（candidate/verified/disputed/superseded；verified 仅人；disputed/superseded 永不注入；内容变更降级）。
3. **证据引文回查**（verbatim quote；伪造引文丢弃；`includeSourceContext`）。
4. **首 USER 后会话快照冻结**（前缀稳定；本会话写入下会话生效；无真实 USER 会话保持动态）。
5. **单 systemPrompt section（order 4000）+ 字节预算**（16KiB 默认；当前 workspace 保 60%；75%/90% 回执分级；空库零 token）。
6. **写入回执 + 密钥脱敏**（redacted 数警告；`{{` 中立化；保留名；`[[name]]` 互链）。
7. **会话记忆模式**（default/workspace/off；工具隐藏、注入关闭、整合关闭；子代理继承；`session-modes.json`）。
8. **注入审计 + Recall Funnel**（`audit.jsonl` 去重追加；1MB 轮转；per session/memory/project/identity；搜索曝光 `search-usage.jsonl`；注入→读取漏斗）。
9. **健康板五类**（unverified/zombies/conflicts/expired/deadLinks；一键续期/跳转）。
10. **有效截止 validUntil + 过期停注入/续期/历史标记**（1–3650 天；`0` 清除）。
11. **软淘汰 staleAfterDays + aging 衰减 + 读取提升排序**（0 引用旧记忆隐藏；90 天未验证 candidate ×0.85；reads 上限 ×4；pinned 豁免）。
12. **自动整合（session end）**（候选默认 candidate；污染工具标记 + 只持久化用户陈述；值门 minImportance；chitchat 抑制；预算 5 条/2048 tokens；失败静默）。
13. **Dream 维护建议 + 确认应用**（merge/promote/retire；≤8 条；1 天/3 会话/库门槛；库指纹防 stale；procedure 不可 merge）。
14. **矛盾/近似检测**（日期/数值强信号；同层描述≥0.9 近似；跨层同名；`conflicts` 健康项；不自动裁决）。
15. **Claude Code 可撤销导入**（只读源；四类型对齐；origin 指纹；取消勾选删副本；modified 保留；legacy 识别；5 分钟 watcher）。
16. **AGENTS.md 可信导出**（仅 verified/无 status；candidate/disputed 不出）。
17. **跨项目只读引用 + 同仓 worktree 引用**（default 模式；cross_project 最多 5 例；project ID 读源；worktree 单向链接）。
18. **事件时间线/版本回放**（`eventOnly`+日期范围；`at`/`includeHistory`/`supersedes` 链）。
19. **Procedure 程序性记忆**（四节结构、≤2000 字符、feedback、人工核实后才可注入/`procedureOnly`；独立待审）。
20. **运行时设置中心**（`settings.json` 5 字段白名单+范围；Focus/Balanced/Companion 预设；逐字段来源/重置；下请求生效；memoryDir 不可改）。
21. **旧目录显式 adopt + 旧导入识别**（claim 文件、保留源；不自动错认）。
22. **面板四 Tab 工作台**（记忆库/注入记录/维护/设置；证据/历史/健康/建议/导入/导出/模式/worktree）。
23. **`memory_prune` 干跑 + `delete_all` 确认 + 审批 ask**（批量删默认干跑；删除前 ask；用户明确同意）。
24. **pinned/disabled 软控制**（pin 优先不截断/不被 stale 隐藏；disable 软静音不删）。

---

# 5. 本组最容易被漏掉的接口/功能 top 5

1. **meow 的 3 条 HTTP/SSE 路由 + 每会话"记忆参与"三档（`dream`/`inject`/`write`）**：`/meow-memory/dreamed-sessions`、`/meow-memory/dream-events`（SSE）、`/meow-memory/skip-dreams`（GET/POST），配 `dream_skip` 表和面板 `Memory participation` 菜单。envelope 只写 2 命令、7 层/11 表，这条"会话级参与开关 + 实时对账"最容易被当成没有；而且它同时影响注入、检索与写。
2. **prime 的"记忆退场/恢复/清理"三档 + 快照回灌**：`memory_delete`（软删）→ `records-restore` → `cleanup-retired`（唯一不可逆、默认干跑、先落快照+哈希校验）→ `snapshots-list`/`snapshot-restore`（只收目录名；默认干跑；`unretire` 才回召回；`stillRetired` 如实报）；以及**时效六态/门1-2-3**（`include_expired`/`as_of`/`follow_supersede`）与**过时播报**（`recall-feedback` → 下轮 `system-reminder`）。envelope 的“失效/替代”只提了替代，没覆盖清理快照/回灌/门2/门3/过时播报。
3. **auto-memory 的 17 条面板 API 与 4 Tab 实际键名**：`/api/auto-memory/*`（config.get/set、groups.list、project.legacy.adopt、session.memory-mode、project.worktree-reference、library.search、memory.read/write/delete、import.claude.scan/apply、audit.stats、health.report、dream.proposals/apply、export.agents）；以及 tab 实际是 `library/activity/maintenance/settings`（记忆库/注入记录/维护/设置），与 case 正文写的 "Memories/Insights/Health/Settings" 不一致。另有 `search-usage.jsonl`（搜索曝光）和 `proposals.json`/`dream-state.json` 文件名。
4. **mnemon 的 76 个 RPC 方法 + 9 条通道 + `mnemon_subagent_result` + WebUI 缺口**：envelope 只写 `commands: 1` 与 16 工具；但 9 条 RPC 通道（`/dsh-mnemon-read` 27 方法…`/dsh-mnemon-view-settings`）构成整个面板/同步/审阅/安装面；`mnemon_subagent_result` 是 16 之外的内部工具；`lib/client.js` 不在快照（UI 行为只能从 README/类型/RPC 反推）；`mnemon:snapshot-history`/`mnemon:strategy`/`mnemon:routing` 三段 guidance 与 `MNEMON VIEW TOOLS/ROUTES/AVAILABILITY` 的注入形态也容易只记“16 工具”而漏掉。
5. **prime 的"注入前确认/成本/TUI/外部记忆"四件套**：`recall-ack`（pending 64、超时 5 分钟降级、capture 看到 `user/message` 才 mark）；`token_cost` 表 + 成本 Tab（按 provider/model、日/周/月、层级过滤、失败也记账、保留 365 天）；`/memory` 的 10 个功能子命令 + help（含 `injected --last/--session`、`switch`、`rebuild` dry-run、`on|off --yes` 写后回读 drift）；`extMemory` 6 表 + 12 端点 + 双闸（push/pull/allowHardDelete）+ `extImportIsolate`；以及 `memory_receipts` 决策凭证、`conflictFreeze` 冻结+`memory_conflicts_rejected` 丢弃留痕、`memory_resolve_conflict` 的 `defer`。这些在 envelope 的 defaults/modes 里基本没有位置。

**跨插件最易被误读的数字**
- prime：23（tools/index.js）≠ 全部模型工具（+3 slots +4 skills = 30）≠ 默认注册面（14 记忆工具 + 3 槽位 = 17，因为 legacy/graphAdmin 默认封印；技能默认关）。
- prime：`write_methods=5` 中 4 个在默认封印的 legacy 组；默认只有 `memory_write`（+需开 `memoryMutate` 的槽位写）。
- meow：8 工具 = 7 个 `registerMemoryTools` + 1 个 `memory_dream`；README 文末"七个"过期。
- auto：7 工具（README 一处只列 5、roadmap 写 4）；`write_methods=4` 但 `memory_write` 也带 procedure/pin/disable/validUntil 状态写。
- mnemon：16 工具 + 1 内部 `mnemon_subagent_result`；10 write 中 3 个是 `memory_body_*` 管理动作；`commands=1` 但命令有 5 子命令 + 76 RPC。

---

## 附：核对方法与限制

- 计数通过 `grep -c`/脚本在源码上清点：mnemon `MEMORY_TOOLS`/`MEMORY_RPC_ENDPOINTS`/`CONFIG`；prime `name:`/`defineTool`/`MEMORY_ENDPOINTS`/`config.js`；meow `name:`/`registerMemoryTools`/`CREATE TABLE`/`CONFIG_DEFAULTS`；auto `defineTool`/`fetch.register`/`CREATE TABLE`/`Config`/tabs。
- 未运行任何插件；WebUI/面板未实际打开；`client.js`（meow/auto）只做静态读关键区；mnemon/prime client 缺失，UI 结论来自 README + 类型 + locale key + RPC + 注释（已在各 §1.13/§2.13 标明）。
- 所有"观察到的默认"来自 `cordis.patch.yml`/config schema/源码常量；"建议/推断"已在文中用"建议/推断/待核/未知"标注。

