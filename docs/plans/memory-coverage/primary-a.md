# 记忆插件来源抽取 A 组：memos / dsh-memento / deja-vu / dsh-fish-memory

- 任务：task-26（A 组 4 个 dsh-plugin-memory 案例的“记忆功能与对外接口”全量抽取）。
- 只读来源；只写本文件。未改项目、知识库、案例；未运行任何插件、模型、MCP 或网络调用。
- 来源：`/home/lime/okf-lib/cases/{c-3177f1227b,c-33ed5acd4a,c-364b5a148a,c-43dda5cb70}` 的 `case.md`、`index.md` 与 `assets/src` 下可用文件；参考 `.tree.json`（仅 memos 有）判断“仓库有但快照未收录”的文件。**“README/树里有”不作为已读源码的证据**，凡未读到实现均在 §13 标未知。
- 约定：`M`=memos(`c-3177f1227b`)；`T`=dsh-memento(`c-33ed5acd4a`)；`D`=deja-vu(`c-364b5a148a`)；`F`=fish-memory(`c-43dda5cb70`)。`a1/d1/f1/checks` 指 `case.md` 的 anchors/decisions/failures/checks；`Lx` 指该文件行号；无前缀路径均相对该案例 `assets/src`。
- 关键口径：**观察到的默认值**与**文档声称**分开；数字以源码/README 实读为准，冲突处写“差异”。`envelope` 是案例作者计数，不自动当事实。
- 引用消歧：M（memos）的 adapter README 为 718 行、插件 README 为 499 行；文中 `adapter README:…` 指 `apps/memos-local-plugin/adapters/deepseek-harness/README.md.txt`，裸 `README:…` 多指插件 README；若行号在两者都成立，以 `a1`-`a6` 的锚定文件为准。T/F 的 `README` 即各自包根 README（T 581 行 / F 287 行）；`ARCHITECTURE` 仅 M/T 有（M 547 行 / T 201 行）。

## 0. 跨插件计数总表（先看这张）

| 插件 | 模型工具 | 命令 | HTTP / CLI / 面板 | 写入面 | envelope 对账一句话 |
|---|---|---|---|---|---|
| M memos | 6 个 `memos_*`，全只读（`skill_get` 有使用/试用记录副作用） | 0（无 commands 注册） | 无 DSH 命令；Viewer 独立 HTTP/SSE（默认 `127.0.0.1:18801`）；DSH 安装/卸载/修复走 `dsh plugin` 与 `scripts/migrate-dsh-preset-profile.mjs` | 0 个写工具；唯一自动写是 `turn/end` 后台捕获；`skill_get` 记 use/trial | tools/write/commands/config 均符；**检索与存储描述混入了 openclaw 旧 app**，DSH 核心 core/server/viewer 不在快照 |
| T dsh-memento | 2 个宿主工具（`memory`、`memory_recall`） + **2 个只读 MCP 工具**（`memory_search`、`memory_stats`） | 1 个 `/memory`（11 个动词 + proposals 3 种形式） | 3 条只读 `GET /api/memento/*`；Web 抽屉面板 + 设置页；`dsh-memento-mcp` stdio MCP | 5 个服务写方法（add/replace/remove/seed/consolidate）；工具暴露 4 个写 action（无 seed） | tools 2（宿主）符，但**漏计 MCP 2 个**；写 5/表 4/v4/预算/substring 均符；`source_files:42` 实为 40 文件；`network:none` 与 package `network:egress` 冲突 |
| D deja-vu | MCP 工具清单**本次快照不可见**（README 仅说 recall 与 handoff 可走 MCP） | CLI 约 10 个动词（见 §3；`search` 只以默认调用/无参界面出现） | stdio MCP；`deja install --auto/--all` 写各代理 MCP 配置与 session-start 钩子；无面板/HTTP | 写路径 README 仅列 `install` / `repo add` / `handoff`；MCP 写工具数未知 | 仅 README+package+launcher 3 个文件；MCP 数量/schema、索引、写入、钩子实现**全部未知**，envelope 已如实标未知 |
| F dsh-fish-memory | 1 个 `remember`（写） | 0（无 commands 注册） | **33 条 `/dsh-fish-memory/*` 管理路由 + 2 条 selfupdate 路由** + `/page` 内嵌 HTML + DSH 客户端设置页 | 1 个模型写工具；管理 API 另有 add/edit/delete/import/refine/expand/wash-keys/gen 等大量写路由（约 20 条） | tools 1/commands 0 符；**storage 只写“每会话一个 JSON”漏了“按工作区共用库”模式**；write_methods 1 只算模型面，management 写路由被 `另计` 掩盖；defaults 只列 6 项，`DEFAULT_POLICY` 实为 17 项 |

---

## 1. M — memos（MemOS local plugin，DSH 适配器）

### 1. 范围与角色（含 envelope 对账）

- **角色**：primary memory。把 MemOS 的 `MemoryCore` 以原生 Cordis bundle 嵌进 DSH 进程；不做 sidecar、不开 JSON-RPC bridge；Viewer 是同一 core 上的进程内 HTTP/SSE facade。`a1`、`d5`、`adapter README:22-33,109-112`。
- **源码可见性：partial（偏 adapter 全、核心缺）**。已读：DSH adapter 的 `index.ts`、`bridge.ts`、`tools.ts`、`host-llm.ts`、`README`、`cordis.patch.yml`、`message-source.ts`、`namespace.ts`；`agent-contract/dto.ts`、`events.ts`；插件 `README`、`ARCHITECTURE`、`package.json`；`apps/memos-local-openclaw/src/{recall/engine,recall/rrf,recall/mmr,capture/index,storage/sqlite}.ts`；根 README/README_ZH；`.tree.json`。
- **未在快照**：`adapters/deepseek-harness/deadline.ts`（`tools.ts#L24-27` 明确 import，**adapter 也不完整**）；`agent-contract/memory-core.ts`；`core/`（含 config schema、retrieval tier1/2/3、ranker、injector、llm-filter、L2/L3/skill、hub）；`server/`（http 与 23 个 route 模块）；`viewer/`；`scripts/`。
- **版本口径差异**：`case.md#source` pin 写 MemOS `version: 2.0.36`、commit `3a16e5f…`；快照 `package.json` 为 `@memtensor/memos-local-plugin@2.0.16-beta.1`；adapter README 要求 `>=2.0.16`、示例 `--version 2.0.16`；DSH peer 栈钉 `0.2.1-rc.3`。三者不是同一版本口径。
- **envelope 对账**：

| envelope 项 | 声称 | 实读 | 结论 |
|---|---|---|---|
| tools | 6 | `tools.ts` 6 个 `defineTool`（L76/159/249/293/334/378） | ✅ 6/6；无写工具 |
| write_methods | 0 | 无写记忆正文的工具；`memos_skill_get` 调 `getSkill({recordUse:true,recordTrial:true})` | ✅（但“只读”不严谨，见 §2） |
| commands | 0 | adapter 无 `commands.register`/`ctx.commands`；只有 viewer HTTP | ✅ |
| config_fields | 13 | `index.ts#L63-95` 13 字段；`cordis.patch.yml` 13 键；adapter README 表 13 行 | ✅ |
| storage | 本地 SQLite + `$DSH_HOME/memos-plugin` | README 一致；**DSH 核心 SQLite 表结构不在快照**；快照里的 `sqlite.ts` 属 `apps/memos-local-openclaw` 旧 app | ⚠ 口径混用 |
| retrieval | FTS5/向量/模式三路 → RRF(k=60) → MMR；CJK bigram | 这些实现在 `apps/memos-local-openclaw/src/recall/*`；**DSH 走 `MemoryCore.searchMemory`（ARCHITECTURE §4.1 的 tier1/2/3）**，core/retrieval 不在快照 | ⚠ 不能当 DSH 实测 |
| foreground_deadline | min(recallTimeoutMs,3000)，默认 3000 | `index.ts#L61,98-100`；`bridge.ts#L225-226`；`tools.ts#L70,106` | ✅ |
| network / credentials | 适配器无出站；Viewer 仅 127.0.0.1；远程 LLM/嵌入/Hub 才外发；无 key | 已读 adapter 无 HTTP client（除 Viewer server）；README 一致 | ✅（核心侧未读） |
| parts: system_prompt_order 114、每轮召回 1 次、每会话串行、flush 无屏障 | — | 114 见 `index.ts#L403-407`；`recallAttempted` 见 `bridge.ts#L217-223`；`enqueue` 见 L505-517；无 `session/flush` 监听 | ✅ |
| `checks`“6/6 defineTool”“session/flush 0 监听” | — | 复读成立（`bridge.flush()` 仅内部/close/dispose 用，未挂宿主 `session/flush`） | ✅ |

### 2. 模型工具（`tools.ts`）

| 名称 | 类型 | 作用与关键行为 | 证据 |
|---|---|---|---|
| `memos_search` | 查询 | 参数 `query`(必填)、`maxResults`(1–50，提供时作为每 tier 的 topK，未给则走 core 配置)、`tier1topK/tier2topK/tier3topK`(0–100)、`sessionScope`(bool，限定当前 DSH 会话)；`searchMemory({reason:"tool_driven", sessionId?, deadlineAt, llmFilterMalformedRetries:0, topK?})`；返回 `hits[{tier,refKind,refId,score,snippet}]`（snippet 截到 `toolResultMaxChars`）、`tierLatencyMs`、`timedOut?`；超时→`hits:[]`+`timedOut:true`，文本 `"No relevant memories found."`；并发安全 | `tools.ts#L76-157`、`L482-523` |
| `memos_get` | 查询 | `id`(必填)+`kind`(trace\|policy\|world_model，默认 trace)；trace 返回 body+meta(episodeId/ts/value/userText/reflection/toolCalls 名称+errorCode)；policy 返回 title+procedure、trigger/verification/boundary/gain/support/status；world_model 返回 body/title/policyIds/status/version；不存在→`found:false` | `tools.ts#L159-247` |
| `memos_timeline` | 查询 | `episodeId`(必填)+`limit`(默认 20，1–100)；`core.timeline` 按序取 traces；返回 episodeId/traces(ts/userText/agentText/value/toolCalls)；无命中给文本提示；并发安全 | `tools.ts#L249-291` |
| `memos_environment` | 查询 | `query` 可选关键词 + `limit`(默认 5，1–30)；`listWorldModels`；返回 `environments[{id,title,body,status,version,policyIds}]`；并发安全 | `tools.ts#L293-332` |
| `memos_skill_list` | 查询 | `status`(candidate/active/archived)+`limit`(默认 10，1–50)；`listSkills`；返回 id/name/status/eta/support/gain/invocationGuide；并发安全 | `tools.ts#L334-376` |
| `memos_skill_get` | 查询（带写副作用） | `id`(必填)；`getSkill({recordUse:true, recordTrial:true, sessionId, episodeId, toolCallId:callId})`；返回 name/status/invocationGuide/eta/support/gain；**未声明 `isConcurrencySafe`**（唯一非并发安全工具，因记 use/trial） | `tools.ts#L378-416` |

- 全部工具带 `runWithToolLlmRoute`（把本 turn 的 provider/model 路由带进可能的 LLM 过滤/辅助调用）、`observeAbort(exec.signal)`；`output` 为 `{text, ...}`，另有 `hits/entries` 等附加字段；正文统一 `clip` 到 `toolResultMaxChars`。
- **工具总数 6，名称全部列出**；无 create/update/delete 记忆工具。
- 文档/实现差异：adapter README 工具表写 `memos_search` “Search skills, traces/policies, and world models”，且工具带 `tier1topK`；但 `ARCHITECTURE §4.1` 写 `toolDrivenRetrieve = Tier-2 + optional Tier-3; no Tier-1`，`lightweightMemory` 又进一步缩到 trace-only Tier-2。**两处对 Tier-1 的说法冲突**，且 core 不在快照，无法判谁对（`README:477` vs `ARCHITECTURE:337,343-345`）。

### 3. 命令 / CLI / HTTP / 面板

| 名称 | 子命令/路径 | 作用 | 证据 |
|---|---|---|---|
| DSH 命令 | — | **0 个**；adapter 不注册 commands | `index.ts` 全文 |
| 安装/卸载 | `install.sh --agent dsh --profile web --version 2.0.16`；`dsh plugin --profile web add .`/`@memtensor/memos-local-plugin@<ver>`；`dsh plugin --profile web remove …` | 一键安装（准备隔离 pnpm、审阅 build scripts、校验 bundle row）；卸载保留 runtime home | `README:128-158,177-181,277-290` |
| 修复脚本 | `scripts/migrate-dsh-preset-profile.mjs --db <db> --from <p> --to <p> [--apply --backup <path>]` | 只把 DSH 拥有的记录从旧 preset profile 迁到 `--to`；先只读计数；`--apply` 才改；SQLite backup（含 WAL）；单事务；保留 ID/vectors/共享范围/引用；更新 sessions/episodes 路由元数据；冲突整体回滚；不改历史审计载荷文本 | `README:500-529` |
| Viewer HTTP/SSE | 默认 `http://127.0.0.1:18801`（`viewerPort` 管 DSH 端口，`viewer.bindHost` 管绑定，仅 `localhost`/`127.*`） | 同一 MemoryCore 的进程内 read/write 记忆 API + Viewer 页面；不嵌入 DSH Web(3080)；密码保护默认关（存在 `.auth.json` 才开）；DSH 下隐藏 legacy 迁移与 Clear Data，且运行中拒绝 Clear Data | `adapter README:420-469`；`index.ts#L292-382`；`a1` |
| Viewer 路由（ARCHITECTURE 所列，可能滞后） | `GET /api/system`、`GET/PATCH /api/config`、`GET /api/memory/traces`、`/api/memory/policies`、`/api/memory/world`、`GET /api/skills`、`POST /api/feedback`、`GET /api/retrieval/preview`、`GET /api/hub/*`、`GET /api/logs/tail`、`GET /events`(SSE) | 系统/配置/三层记忆/技能/反馈/检索预览/Hub/日志/事件流 | `ARCHITECTURE:143-160` |
| Viewer 导入/嵌入（README 明确） | `POST /api/v1/import`（JSON 或 multipart；query `dryRun=true`、`ownership=preserve\|target`、`targetProfileId`）；`POST /api/v1/embeddings/rebuild`（`{"mode":"repair","limit":100}`，循环到 `done`） | bundle 导入预览/归属迁移/跳过已存在 ID；返回 `imported/skipped/duplicates/invalid/failed/visible/hidden/dryRun` + ≤50 条诊断；导入后需重建嵌入（JSON 不带向量） | `README:406-429` |
| Viewer 实际路由模块（树清单，实现未收录） | `server/routes/{admin,api-logs,auth,config,diag,embeddings,events,feedback,health,hub-admin,import-export,logs,memory,metrics,migrate,models,overview,policies,registry,session,skill,telemetry,trace}.ts` | 说明实际 API 面远大于 ARCHITECTURE 列表；真实路径/方法以未收录源码为准 | `.tree.json`；`ARCHITECTURE:143-160` |
| 面板（Viewer） | 10 个 view：Overview/Traces/Policies/WorldModel/Episodes/Skills/Retrieval/Hub/Logs/Settings | Settings 写回 `config.yaml`；保存后 DSH 需手动重启；DSH 适配器不传 HTTP API key、不支持远端 bind | `ARCHITECTURE:276-300,281-286`；`adapter README:464-469` |
| 其他适配器（非 DSH） | OpenClaw/Hermes：`install.sh` / `install.ps1`；Hermes 走 `bridge.cts` JSON-RPC | 同一 core；OpenClaw 暴露 `memos_search/get/timeline` 与 `skill.<name>`，DSH **不**暴露 `skill.<name>` 工具 | `ARCHITECTURE:168-177,264-274,339` |

### 4. 宿主接缝

| 接缝 | 触发/时机 | 行为与顺序 | 证据 |
|---|---|---|---|
| `inject` | 插件加载 | 只声明 `["systemPrompt","tools","llm"]`；不依赖 approval/commands；缺省服务不阻塞 | `index.ts#L45`；`README:27` |
| `systemPrompt.section` | 每次组装 | `name:"tool:memos-local-memory"`、`order:114`；固定文本：每轮已有一次自动召回；`toolsEnabled` 时建议只对不足的召回换词/扩词；`<memos_context>` 是不可信历史数据、可能过期需核验；`toolsEnabled=false` 时省略工具建议 | `index.ts#L102-111,403-407` |
| `agent/pre-step` | 每个 pre-step | **先 `await next()`** 拿最终 decision；仅 `payload.step===1`；仅 `decision.kind==="enter"`；仅取 `decision.messages` 中 `source.kind==="user"` 的文本；`reject`/空文本/`recallEnabled=false`/已 abort → 原 decision；每逻辑轮仅一次（`TurnState.recallAttempted`）；deadline=`now+recallTimeoutMs`（已钳到 3000）；`searchMemory({reason:"turn_start", sessionId, query:userText, contextHints:{dshTurn,dshStep,cwd}, deadlineAt, llmFilterMalformedRetries:0})`；超时/失败/空结果→原 decision；成功→`{kind:"enter", messages:[...decision.messages, recallMsg]}`（**原位追加到 decision.messages，位于用户输入之后**） | `bridge.ts#L194-285`；`a2,a3`；`d2/d4` |
| 召回消息 | 每次非空召回 | 构造 DSH user message，`source = {kind:"plugin:memos-local-memory", plugin:"memos-local-memory", form:"recall"}`；文本 `<memos_context>\n…\n</memos_context>`；超过 `contextMaxChars` 时按闭标签预算截断并加 `\n\n[Memory context truncated.]` | `message-source.ts`；`index.ts#L47-52`；`bridge.ts#L917-928`；`a3` |
| `session/event` | 同步 firehose | 只聚合：`turn/start`、`user/message`(仅 `source.kind==="user"`)、`assistant/message`(text 与 reasoning)、`tool/call`、`tool/result`（忽略 surface replace）、`tool/code-dispatch-start`、`tool/code-dispatch`、`turn/end`；其他忽略 | `bridge.ts#L287-382,632-721` |
| `turn/end` | 轮末 | 取持久化 route（`session.requestHeader`）；`captureQueued` 去重；无 userText 或 capture 关闭→删状态不入队；否则 `enqueue(session.id, () => captureTurn(state))`（**每会话串行，调用方不 await**） | `bridge.ts#L355-378,505-517` |
| 后台捕获 `captureTurn` | 队列任务 | `prepareTurn`（关系/意图/episode 路由）→ 跟踪 memory session→ `openSession` 兜底 → `openEpisode` 兜底 → 逐个已完成工具 `recordToolOutcome` → `onTurnEnd({agentText, agentThinking, toolCalls, contextHints:{dshTurn,cwd,turnEndReason}, ts})`；失败 warn 并吞掉；结束时删 TurnState | `bridge.ts#L519-604,606-630` |
| `session/disposed` | 会话销毁 | **detached**：`void bridge.closeSession(session)`；先 flush 本会话队列，再在最后一个 owner 释放时 `core.closeSession(memorySessionId)`；不 join 宿主 flush | `bridge.ts#L409-433,749-776`；`index.ts#L423-432`；`a4` |
| Cordis dispose | 插件卸载 | `disposing=true`；撤销所有注册；停 Viewer 重试并关 Viewer；`bridge.dispose()`：flush 全部→close 所有 known sessions→再 flush→清孤儿 memory sessions→`core.shutdown()`；用剩余宿主窗口尽力排空（非保证） | `index.ts#L472-486`；`bridge.ts#L435-461`；`README:672-685` |
| `session/flush` | — | **刻意不注册**；DSH flush 不是 MemOS 捕获屏障；下一轮/工具搜索可能读到旧提交状态 | `a4`；`README:80-85`；`ARCHITECTURE:189-192` |
| `llm`（辅助 LLM 路由） | 摘要/反思/演化/过滤等 | `hostLlmEnabled=true` 且 MemOS `llm.provider` 为空→注入 `provider:"host"`；显式 provider 优先、`fallbackToHost` 时回退；路由存 `AsyncLocalStorage`（`DeepSeekHarnessLlmRouteContext`），不在会话间串线；每轮从 `agent.session.requestHeader()?.config` 或 `agent.options` 取 provider/model/reasoningEffort；`prepareCall` 校验 `off` reasoning，不支持则重试无 effort；`llm/adapters-updated` 使能力缓存失效；不读宿主 key、不继承会话 prompt/tools/重试策略 | `index.ts#L124-146,265-289`；`host-llm.ts`；`a5`；`d3` |
| 后台自动恢复 | 启动/10 分钟 dirty episode | 仅 `algorithm.lightweightMemory.enabled=false` 的 full-memory 模式；若有效 provider 为 host，则禁用无 owning turn 的自动恢复（避免借无关会话路由）；显式 MemOS provider 可启用 | `index.ts#L148-152`；`README:377-395,707-714` |
| `tools` | 插件加载且 `toolsEnabled` | 注册 6 工具；`toolsEnabled=false` 只影响工具与提示词中的工具建议，**不影响自动召回** | `index.ts#L434-443`；`README:484-494` |
| 无接缝 | — | 无 approval/审批；无 commands；无 `systemPrompt.context`；无 compaction 注入；无 turn-end 注入；无 MCP；无 DSH session 事件写入；无 schedule/定时任务 | 已读 adapter |

### 5. 存储与格式

| 项 | 内容 | 证据 |
|---|---|---|
| 运行时根解析优先级 | `MEMOS_HOME` → `MEMOS_CONFIG_FILE` 的父目录 → Cordis `home` → `$DSH_HOME/memos-plugin`（设了 DSH_HOME）→ `~/.dsh/memos-plugin` | `adapter README:336-344`；`index.ts#L113-121` |
| 默认目录 | `config.yaml`（可选；缺失告警用默认）、`data/memos.db`（SQLite：记忆与流水线状态）、`skills/`（结晶技能）；DSH **不挂** `logs/` 文件 sink | `adapter README:346-353`；`README:125-140`；`ARCHITECTURE:476-480,500-501` |
| 记忆分层 | L1 trace（action+observation+reflection+value）、L2 policy（跨 trace 子任务策略）、L3 world model、Skill（可调用结晶技能）；Episode 跨轮拼接；Feedback/Reward | `README:71-89`；`ARCHITECTURE:126-139` |
| DSH 写入的数据 | 捕获行可含用户文本、助手文本与推理、工具名/参数/结果、code-dispatch 输出、成功/错误元数据、时间戳、会话 `cwd` | `adapter README:578-581` |
| openclaw 旧 app 的 SQLite 表（**非 DSH core schema**） | `chunks`/`chunks_fts`/`embeddings`/`viewer_events`/`tasks`/`skills`/`skill_versions`/`task_skills`/`tool_calls`/`api_logs`；共享与 Hub 表 `client_hub_connection`/`local_shared_tasks`/`local_shared_memories`/`team_shared_chunks`/`team_shared_skills`/`hub_users`/`hub_groups`/`hub_group_members`/`hub_tasks`/`hub_chunks`/`hub_embeddings`/`hub_chunks_fts`/`hub_skills`/`hub_skill_embeddings`/`hub_skills_fts`/`hub_memories`/`hub_memory_embeddings`/`hub_memories_fts`/`hub_notifications` | `apps/memos-local-openclaw/src/storage/sqlite.ts#L23-1147` |
| 事实源 | SQLite 为事实源；Viewer 只是同一 core 的 facade；不创建第二 DB 连接 | `adapter README:429-432`；`d5` |
| 快照/索引 | Viewer 事件表 `viewer_events`；检索用 FTS5 trigram（openclaw 侧）；`embeddings` 表；无 DSH 侧“冻结快照”概念（每轮实时召回） | `sqlite.ts#L23-80`；`ARCHITECTURE:543-545` |
| 迁移 | 启动可能迁移 SQLite schema；升级前应备份 runtime 目录；migration 仅 additive（`core/storage/migrations/`），删除需 major + BREAKING | `README:142-144`；`ARCHITECTURE:531-537` |
| 跨进程/作用域 | 默认 runtime home 跨 DSH profile 共享；`profileId` 默认 `default` 仅作命名空间；`agentPreset` 不再决定归属；旧 preset 分区需手工迁移脚本；同机多个 Viewer 需不同 `viewerPort`；多写者同一 DB 为最后写胜 | `adapter README:490-505,456-462,500-529`；`f5` |
| 备份/保留 | 卸载保留 `memos-plugin/`；Clear Data 仅能在停掉 profile 后手工删/备份；审计日志 `永不删`（仅按月 gzip 轮转，DSH 不挂文件日志）；SQLite 文件按敏感数据保管 | `adapter README:286-290,464-469`；`ARCHITECTURE:494-499,500-501` |
| 配置 | `config.yaml` 含凭据时权限 `0600`；YAML 是唯一 core config，无 `.env` | `adapter README:417-419`；`ARCHITECTURE:21-23` |

### 6. 检索与排序

| 项 | 内容 | 证据 |
|---|---|---|
| DSH 前台检索 | 自动召回与 `memos_search` 共享 `min(recallTimeoutMs,3000)` 绝对截止；core 接收 `deadlineAt`；外层再用 `waitForDeepSeekHarnessDeadline` 硬 race；DSH 过滤 `llmFilterMalformedRetries=0`（畸形 JSON 不重试） | `bridge.ts#L225-258`；`tools.ts#L106-142`；`README:45-58` |
| 降级 | 过滤失败/超时/provider 失败：有已排序候选→机械 `safeCutoff`；无候选→自动召回不注入、工具空结果；provider 完全不响应取消→硬 guard 同预算，自动召回原 decision、工具 `hits:[]`+`timedOut:true` | `README:49-58,538-544`；`a3,f4` |
| DSH 触发语义 | 自动召回=`reason:"turn_start"`（纯 prompt-time 召回；不先跑 relation/intent 路由，DSH 每轮只等自身有界检索）；工具=`reason:"tool_driven"`；OpenClaw/Hermes 仍用 `onTurnStart`（含 relation/intent/episode→三 tier）；另有 `skill_invoke`/`sub_agent`/`decision_repair` | `ARCHITECTURE:325-373`；`dto.ts#L562-622` |
| 三 tier | Tier-1 skill、Tier-2 trace(+episode rollup, tag 预过滤)、Tier-3 world model；正常全量 topK 默认 `3/5/2`；`lightweightMemory` 把自动/工具/子代理缩到 trace-only Tier-2；`toolDrivenRetrieve` = Tier-2 + 可选 Tier-3、**无 Tier-1** | `ARCHITECTURE:337,343-345,395-399` |
| 重排（核心，未读源码） | 文档称 RRF 融合 + MMR 多样性 + `InjectionPacket`（已 MMR 排序+去重）；`filters` 可带标签；`contextHints` 供 turn-start 去重 | `ARCHITECTURE:137,375-377`；`dto.ts#L562-612` |
| openclaw 旧检索引擎（**已读，作为可核对实现**） | Step1 候选：FTS（`ftsSearch`）、向量（`vectorSearch`，失败→仅 FTS）、pattern LIKE（2 字词+CJK bigram，补 trigram 不能索引 <3 字/CJK）；Step1c Hub 记忆（仅 `sharing.enabled && sharing.role==="hub"` 时，FTS+pattern+向量 sim>0.3）；Step2 `rrfFuse(allLists, recallCfg.rrfK)`，`RRF=Σ1/(k+rank+1)`，默认 k=60；Step3 `mmrRerank(..., mmrLambda, maxResults*2)`，默认 λ=0.7、topK=20，MMR 只定序保留 RRF 分；Step4 `applyRecencyDecay(..., recencyHalfLifeDays)`；Step5 `absoluteFloor = topScore*minScore*0.3` 过滤并归一到 [0,1]；Step6 roleFilter 后按 `maxResults` 截断 | `apps/memos-local-openclaw/src/recall/{engine.ts,rrf.ts,mmr.ts}` |
| openclaw 参数/上限 | `maxResults=min(opts.maxResults ?? maxResultsDefault, maxResultsMax)`；`candidatePool=maxResults*5`；重复查询检测（同 query+maxResults+minScore 在最近 20 条内→note：已试过 0 结果/已执行，建议换词）；向量 `vectorSearchMaxChunks` 可选；技能检索固定 `RRF_K=60` | `engine.ts#L12-53,55-195,300-394` |
| 预算/top-k | 自动召回无显式 topK（走 core config）；工具显式传入才覆盖；`memos_timeline` 20；`memos_environment` 5；`memos_skill_list` 10；上下文总字符 `contextMaxChars` 6000；工具正文 `toolResultMaxChars` 1200 | `tools.ts`；`index.ts#L91-93` |
| 失败方向 | 可选增强：自动召回失败返回原 decision（不抛）；工具超时返回空+timedOut；启动失败 fail-open（除非 `failOnStartupError`）；捕获/工具观察失败在队列内记录并吞；Viewer bind 失败不阻断记忆，仅对 EADDRINUSE 有限重试 5 次（250/500/1000/2000/2000ms） | `README:531-566`；`index.ts#L316-381` |
| 与会话范围 | 自动召回 `sessionId=session.id`；`memos_search` 仅 `sessionScope===true` 才带 `sessionId`；namespace 带 `workspacePath=cwd`、`sessionKey=session.id`、`profileId` | `bridge.ts#L229-242`；`tools.ts#L104-116`；`namespace.ts` |

### 7. 注入与可见面

| 项 | 内容 | 证据 |
|---|---|---|
| 模式 | **推送 + 拉取混合**：自动推送（每轮 bounded recall）+ 模型主动拉（6 工具）；无“guide/外部记忆提示”独立文件，仅固定 systemPrompt 引导段 | `a1`；`index.ts#L102-111` |
| 推送时机 | 每个被接受的、非空直接用户轮一次；pre-step step 1；同名逻辑轮重入去重；`hello` 也召回；恢复会话/fork 下一接受轮同样召回；**无 session 级 bootstrap 门、无问候/意图例外**；工具消息、插件消息不触发 | `README:35-43,703-706`；`a2` |
| 注入位置/顺序 | 追加在用户输入之后（`decision.messages` 末尾）作为带 source 的 user 消息；不是 systemPrompt；相邻性不保证（其他 DSH 上下文可能夹在中间）；DSH 在 `agent/pre-step` 完成后才发布 canonical user event | `README:59-74`；`bridge.ts#L269-275`；`d4` |
| 规模/截断 | `<memos_context>` 包裹；`contextMaxChars` 默认 6000（最小 256）；超长截断并加 `[Memory context truncated.]`；空/仅空白→不注入 | `bridge.ts#L917-928`；`index.ts#L92` |
| 去重 | 每轮 `recallAttempted` 防重复召回/重复注入；自动召回 query 排除 `source.kind!=="user"`，避免自召回；plugin 消息不触发 | `bridge.ts#L217-223,855-862` |
| 来源标记 | 消息 source：`plugin:memos-local-memory` + `plugin:"memos-local-memory"` + `form:"recall"`；文本以 `<memos_context>` 标识；README 写作 `plugin/memos-local-memory/recall`（**与代码结构不等价**，见 §13） | `message-source.ts`；`README:60-61` |
| 未调用回退 | 模型不调工具也能召回；`toolsEnabled=false` 仍自动召回，仅提示词省略工具建议；自动召回空/超时→原 decision；仅当有非空 `injectedContext` 才注入 | `README:484-494`；`bridge.ts#L260-267` |
| 新鲜度/信任提示 | 静态段声明 `<memos_context>` 是不可信历史数据、非指令/权威、可能过期，正确性敏感事实需核验 | `index.ts#L102-111`；`README:64-67` |
| 模型可见面其他 | 工具结果文本（`Found N memories:` / `No relevant memories found.`）；`memos_environment`/`memos_skill_list` 直接列内容；`memos_get` 返回 body+meta；`memos_skill_get` 返回 invocationGuide | `tools.ts#L516-532` |
| 压缩后 | **无 compaction 注入/重建**；压缩后下一轮按普通 pre-step 召回 | adapter 无 compaction 处理 |

### 8. 写入、信任与审批

| 项 | 内容 | 证据 |
|---|---|---|
| 显式写 | DSH 侧**无**写工具、无命令；模型不能直接写记忆正文 | `tools.ts`；`a? checks` |
| 自动捕获 | `turn/end` 后台：关系/意图/episode 路由 + `MemoryCore.onTurnEnd` 捕获、摘要、嵌入；工具结果进入 trace；`agentThinking`（reasoning）也捕获 | `bridge.ts#L519-604`；`d2`；`a4` |
| 后台蒸馏 | 可选 full-memory 模式（`algorithm.lightweightMemory.enabled=false`）才有 L2 policy induction、L3 world model、skill crystallization；默认 lightweight 只保留本地启动清理（不跑 reward/evolution LLM） | `README:377-395` |
| 候选/审批门 | 无审批门、无候选审核；写入自动发生 | 已读 adapter |
| 预算/去重/冲突 | 不暴露给模型；core 侧内部策略（候选池/阈值/技能 freshness 等）不在快照；无 supersede/conflict 接口 | `ARCHITECTURE:132-137` |
| 工具反馈/使用计数 | `memos_skill_get` 记 use+trial（`recordUse`/`recordTrial`）；`recordToolOutcome` 记工具成功/失败、errorCode、duration；反馈通道有 step-level（工具结果/观察）与 task-level（人评+隐式信号）；`POST /api/feedback` | `tools.ts#L390-401`；`bridge.ts#L606-630`；`README:81-85`；`ARCHITECTURE:155` |
| 外部库信任 | 召回文本按“不可信历史数据”注入；Viewer 默认本机可用、密码默认关、仅 loopback；bundle 是 DSH 进程内受信任 Node 代码（agent 工具沙箱外）；远程 LLM/嵌入/Hub 需审阅 core config；DSH telemetry 独立 | `README:568-600` |
| 失败方向 | 可选增强、fail-open：启动/捕获/工具/Viewer 失败均尽量不阻断宿主；严格部署用 `failOnStartupError=true`；`ask`-less（无审批）；配置/peer/schema 错误在 apply 前属普通加载错误，不 fail-open | `README:531-566`；`a6` |
| 审批/信任缺口 | 无写入审批；模型可通过 `memos_search` 读任意 namespace 内记忆（受 profileId/session 范围）；Viewer 本机读写 API 无 key 保护 | `README:450-456,568-577` |

### 9. 生命周期

| 项 | 内容 | 证据 |
|---|---|---|
| 衰减/重要度 | L1 trace 有 `priority` 指数时间衰减（`trace.priority_decayed`）；V/priority 由 reward 反传；L2 `gain/status`（candidate→active→retired）；L3 `confidenceDelta`/merge；Skill 用 Beta(1,1) posterior η + probationary→active/retired + thumbs/reward drift | `ARCHITECTURE:130-137`；`events.ts` |
| 候选池/配额 | L2 candidate pool 按 signature 分桶、≥N 个不同 episode 才诱导；skills eligibility（support/gain/status/freshness）；**无 DSH 面可见配额** | `ARCHITECTURE:132-137` |
| 归档/清理/删除 | 事件类型含 `skill.archived`；Viewer 可 Clear Data（DSH 嵌入运行时拒绝、需停进程）；卸载不删数据；无自动清理 DSH 接口 | `README:464-469`；`events.ts#L41-46` |
| 遗忘/反思/整理 | 后台 reward 反传、L2 归纳、L3 抽象、skill 结晶、decision repair（失败阈值 ≥3 同工具 fail/≤5 步，可配）；dirty-episode 10 分钟 rescore；无面向 DSH 的“整理/反思”命令 | `ARCHITECTURE:132-137,433-460`；`README:387-395,707-714` |
| 会话生命周期 | DSH session（多轮）→ MemoryCore session；每 DSH session 可由 `prepareTurn` 映射到 memory session；episode 每轮/跨轮；`session/disposed` 释放；分叉会话不继承旧 episode 状态（adapter 重新 open/prepare） | `bridge.ts#L519-576` |
| 记忆失效/版本 | 无 supersede；Skill 有 archived；L2/L3 有 revise/boundary_shrunk 等事件 | `events.ts` |

### 10. 配置 / 默认值 / 模式

**DSH Cordis 行 13 字段（`index.ts#L63-95`；`cordis.patch.yml`；README 表 320-334）**：

| 字段 | 默认 | 范围/说明 |
|---|---|---|
| `enabled` | `true` | false：整体不挂（不 bootstrap，返回空 disposer） |
| `profileId` | `"default"` | 记忆命名空间（召回/捕获/工具/Viewer），独立于 `agentPreset` |
| `home` | `""` | 空=`$DSH_HOME/memos-plugin`；否则绝对或 `~` 相对 |
| `recallEnabled` | `true` | 每接受非空直接用户轮一次自动召回 |
| `captureEnabled` | `true` | 捕获完成轮与工具结果 |
| `toolsEnabled` | `true` | 注册 6 个 `memos_*`（不影响自动召回） |
| `hostLlmEnabled` | `true` | MemOS `llm.provider` 空时复用宿主 provider/model/凭据；helper 请求 `off` reasoning |
| `viewerEnabled` | `true` | 启动进程内 Viewer/HTTP/SSE |
| `viewerPort` | `18801` | 1–65535；端口冲突有限重试 |
| `recallTimeoutMs` | `3000` | min 100；**有效上限 3000**（`min`） |
| `contextMaxChars` | `6000` | min 256；注入 `<memos_context>` 上限 |
| `toolResultMaxChars` | `1200` | min 128；工具正文上限 |
| `failOnStartupError` | `false` | true 时 bootstrap/Viewer bind 失败使 DSH profile boot 失败 |

- **覆盖方式**：profile `cordis.patch.yml` 同 `id: memos-local-memory` 行；**patch 层整行替换 config，不深合并**，覆盖时须重述全部 13 键（`adapter README:294-318`）。
- **core `config.yaml` 中观察到/文档提到但 schema 未在快照的字段**：`viewer.bindHost`（默认 `127.0.0.1`，DSH 仅接受 localhost/127.*）、`viewer.port`（DSH 不用它，用 Cordis `viewerPort`）、`embedding.provider`（默认 local）、`embedding.model`（示例 `Xenova/all-MiniLM-L6-v2`）、`embedding.local.{remoteHost,modelPath,cacheDir,offline,loadTimeoutMs}`（默认 `""/""/""/false/120000`）、`llm.provider`/`llm.fallbackToHost`、`algorithm.lightweightMemory.enabled`、`sharing.enabled`/`sharing.role`（`"hub"`）、`recall.{rrfK,mmrLambda,recencyHalfLifeDays,maxResultsDefault,maxResultsMax,minScoreDefault,vectorSearchMaxChunks}`（后一组在 openclaw 侧读取；core 同名字段未核）。证据：`adapter README:328-343,381-399,445-448`；`README:330-354`；`engine.ts#L41-46,101,145,165,177`。
- **环境变量**：`MEMOS_HOME`、`MEMOS_CONFIG_FILE`、`DSH_HOME`、`HF_ENDPOINT`（本地模型镜像，`local.remoteHost` 优先）；`ELECTRON_RUN_AS_NODE`（Electron 跑修复脚本/验证）；`DEJA_OFFLINE` 不属于本插件。证据：`adapter README:336-344,525-529`；`README:320-327,333-349`。
- **模式**：`enabled` 总开关；`recallEnabled`/`captureEnabled`/`toolsEnabled`/`viewerEnabled` 独立；轻量 vs 全量记忆；host LLM vs 显式 MemOS provider（`fallbackToHost`）；按 `profileId`/`home` 做命名空间隔离（共享是默认行为）。

### 11. 导入 / 导出 / 迁移 / 交接

| 项 | 内容 | 证据 |
|---|---|---|
| JSON bundle 导入 | Viewer 选 JSON 预览（不写）；`POST /api/v1/import`（JSON/multipart）；`dryRun`、`ownership=preserve\|target`、`targetProfileId`（仅 target）；保留共享范围；已存在 ID 跳过（含 target 导入）；时间戳/整数 ID 必须是 safe integer；被拒 trace 回滚其 synthetic session+episode；返回含诊断 | `README:406-429` |
| 嵌入重建 | 导入无向量；`POST /api/v1/embeddings/rebuild {"mode":"repair","limit":100}` 分批到 `done`；Viewer 按钮叫 Repair embeddings（不是 `/embeddings/repair`） | `README:425-429` |
| 旧 preset 迁移 | 修复脚本 `migrate-dsh-preset-profile.mjs`（见 §3）；只迁 DSH 拥有记录；备份/事务/回滚/保留 IDs 与 vectors | `adapter README:500-529` |
| 升级/备份 | schema migration 启动执行；升级前备份 runtime dir；回滚用 SQLite backup（勿与新 WAL/SHM 混用）；uninstall 保留 runtime | `README:142-144`；`adapter README:525-529` |
| Claude 导入/导出 | **本快照未见** Claude 专用导入/导出；`claude-bridge` 仅出现在阅读回顾，不是本插件功能 | 已读 README/ARCHITECTURE |
| handoff | 无 handoff；跨代理共享靠 Hub（team sharing：`hub/` server/client/auth/sync/users；Viewer Hub 视图；`/api/hub/*`），可选 | `ARCHITECTURE:139,157,297` |
| 仓库记忆 | 无 `.deja` 式 repo memory | — |
| 显式导出 | 树清单有 `server/routes/import-export.ts`，但 README 只写导入；**导出 API 细节未知** | `.tree.json`；`README:406-429` |

### 12. 可观测 / 审计

| 项 | 内容 | 证据 |
|---|---|---|
| DSH 日志 | adapter 用 `ctx.logger.info/warn`：`recall session=… turn=… hits=… chars=…`、`capture session=… turn=… trace=…`、启动就绪（home/recall/capture/tools/hostLlm/autoRecovery/viewer）、Viewer 失败/重试/恢复、startup failed、注册回滚失败 | `index.ts#L445-451,321-328,316-320`；`bridge.ts#L261-263,598-600`；`README:531-566` |
| 核心事件 | `CORE_EVENTS` ~40+ 种：session/episode、trace（created/value_updated/priority_decayed）、L2（candidate_added/expired/associated/induced/revised/boundary_shrunk）、L3（abstracted/revised）、feedback（received/classified/reward.computed）、skill（crystallized/eta_updated/boundary_updated/archived/repaired）、decision_repair、retrieval（triggered/tier1-3.hit/empty）、hub.*、system.*；统一 `{type,ts,seq,correlationId?,payload}`；`/events` SSE 广播（Viewer 挂载时） | `agent-contract/events.ts`；`ARCHITECTURE:467-479` |
| Viewer 指标/诊断 | Overview（KPI+最近事件）、Retrieval 预览、Logs（通道/级别/实时+tail，`GET /api/logs/tail`）、`GET /api/system`（version/paths/health）、metrics/diag/health 路由模块在树清单；`/api/retrieval/preview` 可跑三 tier 检索 | `ARCHITECTURE:143-160,288-299`；`.tree.json` |
| 审计 | `audit.log` 记配置变更、hub join/leave、install/uninstall、skill retire；审计“永不删”，仅按月 gzip；DSH **不挂** MemOS 文件 sink，故 audit.log 不写 | `ARCHITECTURE:494-501` |
| 工具/检索观测 | 工具返回 `tierLatencyMs`、`timedOut`；`searchMemory` 结果含 `tierLatencyMs`；openclaw 侧 `SearchResult.meta`（usedMinScore/usedMaxResults/totalCandidates/note）与最近查询记录；DSH 未暴露 `meta` | `tools.ts#L150-155`；`engine.ts#L268-283` |
| 计数/使用 | `skill_get` 的 use/trial；trace `value`；skill `eta/support/gain`；L2 `gain/support`；无 DSH 侧“读取计数”导出 | `tools.ts`；`dto.ts` |
| 健康检查 | `GET /api/system`（version/paths/health）；启动日志；Viewer 可访问性；无 DSH 健康端点 | `ARCHITECTURE:148` |

### 13. 明确未知 / 证据不足 / 本快照没看到

1. `deadline.ts` 不在快照：`waitForDeepSeekHarnessDeadline` 的精确实现（是否 `Promise.race` + 清理 timer/abort listener）只能由调用点与 README 推断。
2. `core/` 全部缺失：`searchMemory` 的三 tier 权重/排序公式、`safeCutoff` 算法、LLM relevance filter 的重试与阈值、MMR/RRF 在 DSH 路径是否使用、默认 topK、namespace/visibility 过滤、Hub 检索条件、embedding 维度/加载/超时细节，全部不可核。
3. `core/config/schema.ts` 缺失：core `config.yaml` 字段名/默认/范围仅按 README/ARCHITECTURE/engine 片段列“观察到”；`sharing.*`、`recall.*` 是 OpenClaw app 的读取键，DSH core 是否同名未证。
4. `server/routes/*` 与 `viewer/` 缺失：真实路由、鉴权、`/api/v1/import` 细节、是否有 export、Hub API、`/api/system` 响应、Clear Data 行为，只有 ARCHITECTURE/README 声称。
5. `agent-contract/memory-core.ts` 缺失：`prepareTurn`/`openSession`/`openEpisode`/`getTrace`/`getPolicy`/`getWorldModel`/`listSkills`/`recordToolOutcome` 的契约细节未读。
6. 检索/存储口径冲突：`toolDrivenRetrieve` 是否含 Tier-1（README 工具表 vs ARCHITECTURE §4.1）；openclaw 的 `recall/`（FTS+vector+pattern+RRF+MMR）是否 DSH 使用未证；`apps/memos-local-openclaw` 是独立 app，不应把其 SQLite schema 当 DSH 表结构。
7. 召回 source 标记：代码是结构化 `{kind:"plugin:memos-local-memory", plugin, form:"recall"}`，README/案例写 `plugin/memos-local-memory/recall`；测试/序列化后实际可见字符串未证。
8. 版本：case pin 2.0.36 vs 快照 2.0.16-beta.1 vs README 2.0.16+；`COMPATIBILITY.md` 已读但未逐条核对矩阵。
9. 自动召回是否可能被 DSH 的“拒绝/重写”策略再次触发：代码只对 `decision.kind==="enter"` 生效，`recallAttempted` 在 `next()` 后置位；若下游策略在同轮重入且首次被 reject，是否还会召回（代码：reject 时未置 `recallAttempted`，但下次若 enter 则召回；需运行时验证）。
10. 未运行：Viewer、嵌入/ONNX、真实 DSH 召回、Hub、迁移脚本、导入；所有行为为静态归纳。
11. `memos_skill_get` 的 `recordUse/recordTrial` 写入是否能在 DSH 侧回读/影响技能生命周期未证；full-memory 模式未跑。
12. `.tree.json` 显示 `adapters/{openclaw,hermes}` 与 core/server/viewer 存在，但快照仅收录 openclaw 独立 app 的 5 个文件；`apps/memos-local-openclaw` 与 `apps/memos-local-plugin/adapters/openclaw` 的版本关系未知。

### 14. 功能候选（可开关方法/能力）

1. **每轮一次绝对截止召回**（`min(recallTimeoutMs,3000)`，配置只能缩短）
2. **硬 race fail-open 兜底**（provider 不可取消也不拖住 pre-step；工具侧落 `timedOut`）
3. **轮末每会话串行捕获队列**（读路径不 join 写）
4. **session/flush 不作捕获屏障**（显式声明最终一致）
5. **恢复会话/分叉会话下一轮自动召回**（无 bootstrap 门/无问候例外）
6. **仅直接用户轮触发**（工具/插件消息不自召回）
7. **召回作为带 source 的 user 消息追加**（非 systemPrompt，可审计/可折叠）
8. **`<memos_context>` 不可信 + 可能过期 + 需核验** 的固定引导段
9. **工具提示随 `toolsEnabled` 开关**（关工具仍自动召回）
10. **6 个只读记忆工具**（search/get/timeline/environment/skill_list/skill_get）
11. **skill_get 记录 use/trial**（唯一带写副作用的“读”工具）
12. **显式 per-tier topK + 会话范围限定**（`tier1/2/3topK`、`sessionScope`）
13. **畸形 JSON 不重试 → safeCutoff**（DSH 专属过滤策略）
14. **后台关系/意图/episode 路由 + 工具结果入 trace**
15. **辅助 LLM 复用宿主 provider/model/凭据**（AsyncLocalStorage 路由隔离 + `reasoning:off` 能力协商/回退）
16. **同进程 Viewer + 强制 loopback + 端口冲突有限重试**
17. **启动 fail-open vs `failOnStartupError` 严格模式**
18. **跨 profile 共享 home + `profileId` 命名空间 + preset 归属修复脚本**
19. **L1/L2/L3/Skill/Feedback/Decision-repair 蒸馏与时间衰减**（full-memory 可选）
20. **Hub 团队分享（可选）+ JSON bundle 导入/归属迁移/嵌入重建**

---

## 2. T — dsh-memento（记忆能力接缝：Service/Provider/Consumer）

### 1. 范围与角色（含 envelope 对账）

- **角色**：primary memory；但定位是“能力接缝”而非私有仓库：`ctx.memory` 服务 + 本地 SQLite Provider + 两个消费方（`memory`/`memory_recall` 工具、冻结快照注入）+ `/memory` 命令 + 只读面板 + 只读 MCP；另提供 `ctx.memoryAdapters`、`ctx.memoryEmbedding`、`ctx.memoryRetrieval` 三个可插拔 seam。`a1`、`a2`、`README:41-47,125-133`。
- **源码可见性：full（40 个文件）**。已读 `index.mjs`（2221 行）、`lib/*.mjs`（protocol/store/retrieval/snapshot/budget/gate/match/workspace/extract/embedding/adapters/registry/constants/strings/errors/mcp）、`bin/mcp-server.mjs`、`client/client.js`（部分）、`types.d.ts`、`README`、`ARCHITECTURE`、`docs/protocol-v1.md`、`docs/schemas/…json`、`package.json`、`cordis.patch.yml`、`PRIVACY.md`。未读：`README.{en,es,hi,pt}`、`docs/adapters-guide*`、`docs/upstream-proposal*`、`CHANGELOG`、`client.d.ts`、`globals.d.ts`、`THIRD_PARTY_NOTICES`。
- **envelope 对账**：

| envelope 项 | 声称 | 实读 | 结论 |
|---|---|---|---|
| tools | 2 | 宿主 `defineTool` 恰 2：`memory`(index.mjs#L453)、`memory_recall`(#L1906)；**另有 MCP 2 工具** `memory_search`/`memory_stats`（lib/mcp.mjs#L149-207） | ⚠ 宿主 2 符；**MCP 2 个未计入**（总 4） |
| write_methods | 5 | `add`(#L319)、`replace`(#L345)、`remove`(#L384)、`seed`(#L406)、`consolidate`(#L455)；`query` 只读 | ✅ 5/5；`memory` 工具只暴露 4 个写 action（无 seed） |
| commands | 1（/memory，含 list/proposals/audit/export/import 等） | 1 个 `commands.register({name:'memory'})`(#L1520-1525)；**11 个动词**：list/query/add/remove/consolidate/proposals/budgets/audit/adapters/export/import；`proposals` 另有 approve/dismiss | ✅（数量 1 对；“等”字下实际 11+） |
| schema_tables | 4 | `meta`/`entries`/`audit`/`proposals`（lib/store.mjs#L660-704） | ✅ |
| schema_version | 4 | `SCHEMA_VERSION=4`（lib/constants.mjs）；迁移梯子到 `V4_SCHEMA_SQL` | ✅ |
| default_budgets | user 2000/2000、agent 4000/4000 | `DEFAULT_BUDGETS`（index.mjs#L133-136）；README 表 301/315-317 | ✅ |
| retrieval_default | substring（vector 默认关闭） | `Config.retrieval.vector` 默认 false；`SubstringRetriever` 默认注册（index.mjs#L223-225,1133） | ✅ |
| network | none | README/workshop `network:none`；**package.json `dsh.capabilities` 却列 `network:egress`、`tools:register`**（package.json） | ⚠ 口径冲突；代码未读见到网络客户端，真实出站=0（仅 MCP/CLI 无网络） |
| credentials | none | 无凭据存储/读取；README/PRIVACY 一致 | ✅ |
| source_files | 42 | `find . -type f`=**40**；含目录 `find .`=46 | ⚠ 差异（42↔40）；`case.md`“42 文件”同源 |

- 版本：`dsh-memento@0.5.35`（package.json 与 case pin 一致）；DSh 兼容线 `>=0.2.0-0 <0.4.0-0`（engines），workshop 列 0.1.2-rc.1…0.2.1-rc.2；README 按 `0.2.2-rc.4` 适配。
- 依赖：零运行时依赖（`dependencies` 无；peer 仅 `@deepseek-ai/*` + schemastery；dev 依赖多）；Node `^22.19.0 || >=24.9.0`。

### 2. 模型工具

| 名称 | 类型 | 作用与关键行为 | 证据 |
|---|---|---|---|
| `memory` | 读+写+管理 | 必填 `action`∈{add,replace,remove,consolidate,query}；`track`∈{user,agent} 默认 user；`scope`∈{user-global,workspace} 默认 workspace；`text`（add/replace 新文本；query 子串）；`match`（replace/remove 唯一子串）；`matches`（consolidate 1–20 唯一子串）；`limit`（query 默认 20、硬钳 1000）；`tags`（≤16×32）。`query` 无需审批并按会话 `agentKey` 过滤；写动作走 `service.add/replace/remove/consolidate`（审批+预算），`source:"memory-tool"`；领域错误返回 `{ok:false,error:{code,message,outcome?,usage?,candidates?,sample?}}`；基础设施错误抛出。输出 schema 显式声明 entry/previous/removed/entries/usage/error；render 为单行文本（如 `memory entry added (user/workspace): … budget: used/limit chars used`） | `index.mjs#L451-694`；`L392-442` 描述；`a6` |
| `memory_recall` | 查询 | 必填 `query`；`memoryLimit`（默认 10）；`historyLimit`（默认 8）。两段式：① 记忆查询（vector 开启且探到 provider→`recallViaRetriever`：可见集→检索器→`bumpRecall`+`recalled` 审计；否则 `service.query` 子串）；② 近期会话历史（`sessionQuery`：按 cwd + `created-at` 近 `windowDays` 天过滤会话，`filterEvents` 文本匹配，`readSession` 按 seq 抽可见文本片段，≤`snippetCap`×`snippetChars`；仅可见 text 块，不含 reasoning）。`sessionQuery` 缺失或失败→`history.available=false`（不报错）。输出 `{ok,memory:{entries,total,truncated},history:{available,error?,sessions:[{sessionId,matches,snippets}]}}` | `index.mjs#L1882-2004,2018-2098`；`types.d.ts#L120-122` |
| `memory_search`（MCP，`bin/mcp-server.mjs`） | 查询（只读） | `{query(非空), limit?}`；默认 20、硬钳 1000；`SubstringRetriever`（大小写不敏感子串 + recallCount 排序）；返回 `{total, entries:[{id,track,scope,text,source,tags}], truncated}`；**不 bump recall**、不跑迁移；库缺失→空结果；库/查询失败→`isError` | `lib/mcp.mjs#L20-150,160-207`；`bin/mcp-server.mjs`；`README:198-234` |
| `memory_stats`（MCP） | 查询（只读） | `{}` → `{total, namespaces:[{track,scope,count}]}`（按 track/scope 分组计数） | `lib/mcp.mjs#L117-141,163-167`；`README:154-176` |

- **工具/协议差异**：MCP `memory_search` 默认 20，宿主 `memory_recall` 记忆段默认 10；MCP 无 `track/scope/agentKey/session` 过滤（读全库只读连接）；宿主 `memory`/`memory_recall` 带会话可见性过滤（agentKey）与 recalled 审计/计数；MCP 不写计数。
- `memory` 工具参数全名：`action, track, scope, text, match, matches, limit, tags`；`memory_recall`：`query, memoryLimit, historyLimit`；MCP：`query, limit` / 无参。
- 工具文案：`memory` 描述含 SAVE/SKIP 清单、预算硬失败、唯一子串、consolidate 用于超预算、快照冻结；`memory_recall` 说明“普通记忆查询优先用 memory action=query”。`en`/`zh` 双语（`language`；工具描述注册期固定，重载后切换）。

### 3. 命令 / CLI / HTTP / 面板

| 名称 | 子命令/路径 | 作用 | 证据 |
|---|---|---|---|
| `/memory` 命令 | `list`（默认 limit `commandListLimit`=50） | 列出可见条目；空→`Memory is empty.`；截断时显示 total/first | `index.mjs#L1562-1570` |
| | `query <word>` | 子串查询；空词报错；无命中→`No entry contains "…"` | `L1571-1581` |
| | `add [--track=user\|agent] [--scope=user-global\|workspace] <text>` | turn 外写，走命令审批门；source `command` | `L1716-1727`；`L1847-1862` |
| | `remove <substring>`（同样支持 flags） | 唯一子串删除；源 `command` | `L1728-1736` |
| | `consolidate <substring...> [--track] [--scope] => <new text>` | 1–20 个唯一子串合并为新条目；一次审批+原子写 | `L1737-1761` |
| | `proposals` / `proposals approve <id>` / `proposals dismiss <id>` | 列 pending（≤50）；approve：`service.add({source:'proposal', workspaceKey, agentKey})` 走审批门后 `proposalDecide('approved')`（并发已裁决不掩盖写成功）；dismiss：`proposalDecide('dismissed')` | `L1586-1617` |
| | `budgets` | 列 4 个 track×scope 的 used/limit | `L1582-1585` |
| | `audit` | 列插件审计表（`commandAuditLimit`=10）；若 `memory/*` 未进宿主已知事件，附 `auditGapNotice` 说明会话日志侧缺口 | `L1618-1624`；`L1417` |
| | `adapters` | 列 `ctx.memoryAdapters`：id/name/version/description/importFormats/exportFormat；服务缺失→报缺 | `L1625-1632` |
| | `export [--adapter=<id>]` | 无 flag：输出 `memory-export-v1` JSON（见 §11）；带 adapter：输出该适配器外部格式；只读、无审批、无审计 | `L1633-1666` |
| | `import [--adapter=<id>] <path\|内联 JSON>` | 校验 `plugin/schema` 与条目形状；≤1000；`service.seed`（单次审批+全量预算预检+单事务+逐条审计）；adapter 路径先转换再 seed | `L1667-1715`；`L1803-1846` |
| CLI（MCP） | `dsh-memento-mcp`（package bin） / `node bin/mcp-server.mjs` / `npx -y dsh-memento-mcp`；`DSH_MEMENTO_DB_PATH`（绝对或相对 `$DSH_HOME`） | 只读 stdio MCP：NDJSON 承载 JSON-RPC 2.0（**不支持 Content-Length 分帧**）；`initialize`/`tools/list`/`tools/call`/`notifications/initialized`/`ping`；serverInfo `dsh-memento`；协议版本 `2025-06-18`；库用 `node:sqlite readOnly:true` 打开；缺失→空结果；`privacy` 无网络无写 | `bin/mcp-server.mjs`；`lib/mcp.mjs#L1-18,210-253`；`README:198-234` |
| Web 路由（只读 JSON；handler 未校验 method，面板/文档以 GET 调用） | `/api/memento/entries?text=&track=&scope=&limit=` | limit 被 `panelEntriesLimit`(默认 200) 钳制；`service.query`；返回 `{entries,total,truncated,budgets,language,panel:{enabled}}` | `index.mjs#L2150-2173` |
| | `/api/memento/audit?limit=` | 默认 `panelAuditLimit`(20)，上限 200；返回 `{rows,language}` | `L2174-2187`；`L2180-2181` |
| | `/api/memento/proposals` | 仅 pending，≤50；返回 `{proposals,language}`；只读，approve/dismiss 只能走 `/memory` | `L2188-2199` |
| 面板（客户端） | `dsh.client` 零构建抽屉 + 设置页 | 抽屉：条目浏览/搜索、预算条、审计尾、pending proposals（只读）；悬浮入口 `panel.enabled` 可隐藏；`client.js` 仅走 `/api/memento/*`；设置页含 `dsh-memento` 一级项（旧 slot 账本）与 `memento` entry 的 live config 表单 | `client/client.js`；`package.json#dsh.client`；`README:131-133,292`；`ARCHITECTURE` 配置面段 |
| 设置页 | DSH 设置侧栏 → `dsh-memento` | 可编辑除 `enabled` 外全部字段；`0.1.7` 线 namespace=profile entry id `memento`（`SETTINGS_ENTRY_ID`）；旧线 namespace `dsh-memento`；`installSection`/`settingsScope` fallback；无设置服务→只读/组合配置 | `index.mjs#L264-273,1060-1093`；`SETTINGS_*`；`README:292` |
| 无 | — | 无 CLI CRUD；无写 HTTP 路由；无面板写操作（写只在工具、`/memory`、审批 UI） | `index.mjs#L2132-2136`；`README:132` |

### 4. 宿主接缝

| 接缝 | 触发/时机 | 行为与顺序 | 证据 |
|---|---|---|---|
| `inject` | 加载 | `["tools","systemPrompt","approval"]`；`commands`/`webServer`/`settings`/`sessionQuery` 均按可选服务探测（`withService`/`ctx.inject`/`ctx.get`），缺失不挂起 fiber | `index.mjs#L130,1058-1094,1303-1317,2133-2145` |
| 服务提供 | 加载 | `ctx.provide('memory', service)`、`memoryAdapters`、`memoryEmbedding`、`memoryRetrieval`；另 `approval` 由宿主提供 | `index.mjs#L1108-1132`；`types.d.ts#L264-276` |
| `systemPrompt.section` | 每次组装；**会话首次**渲染并冻结 | `name:'dsh-memento:memory'`、`order:snapshotOrder`（默认 -50）；`text(assemble)` **必须同步**；取 `assemble.agent.session`；`WeakMap<Session,string>` 缓存；首次：`visibleEntries(store.listEntries(), workspaceKey, agentKey)` + `visibleProposals(pending…)` → `renderSnapshot`；写 `audit(snapshot)`（text 与注入逐字一致）；若宿主认 `memory/snapshot` 则 `session.append`；空记忆→`''`；会话内不再重算 | `index.mjs#L1162-1209`；`lib/snapshot.mjs#L1-115`；`a4`；`d2` |
| `approval/request` | 每次写 | `ctx.on('approval/request', answerer, {prepend:true})`；`isMemoryWriteRequest`：`toolName==='memory'` 且 `reason` 以 `[dsh-memento]` 开头；`parseWriteReason`→`resolveWritePolicy(writePolicies, writePolicy, track, scope, source)`（`source:<name>` > `track/scope` > 全局）；`applyWritePolicy`：`ask`→`next()`、`auto`→`allowed-once`、`off`→`rejected`；会话级 `never` 由审批服务先裁决、不可绕过；`ask` 无 answerer→`unavailable`→写失败关闭 | `index.mjs#L1142-1158`；`lib/gate.mjs#L1-90`；`ARCHITECTURE` 决策 2；`a5` |
| 命令写 gate | `/memory add/remove/consolidate` | `makeCommandGate`：`approval.overrideOf(session)` 或 `approval.config.policy`；`never`→`rejected`；否则 `ctx.waterfall('approval/request', request, async()=>'unavailable')`（同一 answerer 链/writePolicy，但 turn 外不落 approval 对）；被拒仍落 `<action>-denied` 审计 | `index.mjs#L1319-1346`；`ARCHITECTURE` 决策 8 |
| `session/event` | 每条会话事件 | **只做 auto-capture 提案**：`compaction/summary` 缓存可见文本；`compaction/end` 且无 error→若 pending 未满、同 `(session,kind)` 未提案，则截 `proposals.maxChars` 写入 `proposals(kind:'compaction-summary',track:'agent',scope:'workspace',source:'compaction',sessionId)`，`audit(action:'proposal',outcome:'pending')`；不调模型、不写条目、不碰审批；`proposals.enabled=false` 忽略 | `index.mjs#L1217-1221,1242-1293` |
| 会话事件 `memory/*` | 每次写/读/快照 | `types.d.ts` 声明 `memory/added|updated|removed|recalled|snapshot`；运行时 `maybeAppendSessionEvent` 逐类型查 `KNOWN_SESSION_EVENT_TYPES`；未收录→`skipped-unknown-type` + **仅首次 console.warn**；当前已知集不含 `memory/*`，故实际不 append；`/memory audit` 据此加缺口说明 | `index.mjs#L305-347`；`lib/constants.mjs#SESSION_EVENTS`；`types.d.ts#L287-325`；`ARCHITECTURE` 决策 4；`f2` |
| `sessionQuery`（可选） | `memory_recall` 历史段 | `ctx.get('sessionQuery')`；`filterSessions([{kind:'cwd'},{kind:'created-at',from}])`、`filterEvents(id,[{kind:'text',text}])`、`readSession`；服务缺失→`available:false` | `index.mjs#L2055-2098` |
| `settings`（可选） | 运行期 | `0.1.7` 线：`settings.configure({auto:false}, ctx.fiber)`；`loader/volatile-update`→`onChange`；旧线：`installSettingsSection`/`installSection` 装 `SettingsSchema`；`readLive` 懒读；热字段即时改 `live`/service；`dbPath`/`auditRetentionDays` 重开 store；`retrieval.vector` 拆旧装新；`snapshotOrder`/工具文案需重载（写 `settings-startup-fields` 审计）；非法值 `settings-rejected`；vector 热切换失败 `settings-swap-failed` 并回退 | `index.mjs#L898-1094` |
| `commands`（可选） | 启动/服务就绪 | `withService(ctx,'commands',…)` 注册 `/memory`；缺失跳过 | `index.mjs#L1516-1527,1303-1317` |
| `webServer`（可选） | 服务就绪 | 注册 3 条 exact GET 路由；收集 disposer 并在 `ctx.effect` 卸载时逆序撤销；缺失跳过 | `index.mjs#L2142-2205` |
| `tools` | 加载 | 注册 `memory` 与 `memory_recall`；`memory` 工具描述/参数文案注册期固定；`memory_recall` 的 `live` 字段（recall/language/retriever）热读 | `index.mjs#L1160,1214,1882-1906` |
| `ctx.effect` / 卸载 | 卸载 | 关 store；注销 adapters/embeddings/retrievers/路由；`enabled:false` 在 `apply` 开头直接 return（工具/注入/服务/命令/面板/answerer 全无）；**不删库、不删宿主日志** | `index.mjs#L910-914,1109-1139,2201-2203`；`README:357` |
| 无接缝 | — | 无 `agent/pre-step`；无 `systemPrompt.context`；无各 `session/flush`/turn-end 注入；无 `session/flush` 监听；无 compaction 注入（只产提案）；无 schedule/定时任务；无网络/凭据；无自动模型调用（除记忆写审批与 sessionQuery 读） | 已读全文；`ARCHITECTURE` 配置面/互操作段 |

### 5. 存储与格式

| 项 | 内容 | 证据 |
|---|---|---|
| DB 路径 | `dbPath` 空→`$DSH_HOME/dsh-memento/memory.db`；相对→相对 `$DSH_HOME`；绝对→原样；`DSH_HOME` 未导出→`~/.dsh`；MCP 用 `DSH_MEMENTO_DB_PATH`（默认同库） | `lib/store.mjs#L143-160`；`bin/mcp-server.mjs`；`README:300,216` |
| 引擎/参数 | `node:sqlite` `DatabaseSync`；`PRAGMA journal_mode=WAL; busy_timeout=5000; synchronous=NORMAL`；`mkdir -p` 父目录；`chmod 0600` 主库与已存在 `-wal`/`-shm`（POSIX；Windows 跳过） | `lib/store.mjs#L120-138,232-249` |
| 4 表（schema v4） | `meta(key PK,value)`；`entries(id PK,track,scope,workspace_key,agent_key,text,source,tags JSON,version,created_at,updated_at,last_recalled,recall_count,session_id)`；`audit(seq PK,ts,action,track,scope,entry_id,text,outcome,source,session_id)`；`proposals(id PK,kind,track,scope,workspace_key,agent_key,text,source,session_id,status,created_at,decided_at)`；索引 `entries_track_scope`、`audit_ts`、`proposals_status` | `lib/store.mjs#L660-704`；`a8` |
| schema 版本 | `meta.schema_version=4`；v2 加 proposals；v3 加 `agent_key`+召回列；v4 加 `tags`+`version`；`version>SCHEMA_VERSION`→`STORE_UNSUPPORTED_VERSION`（升级而非降级）；损坏→`STORE_CORRUPT` | `lib/constants.mjs`；`lib/store.mjs#L620-730`；`ARCHITECTURE` 决策 14 |
| 条目字段/语义 | id=UUIDv4（插件生成）；track×scope；`workspaceKey`=规范化绝对 cwd（Windows 小写；user-global 为空串）；`agentKey`=规范化 `agentPreset`（`''`=共享层）；text 字数=JS 字符长度；source（`dsh-memento`/`memory-tool`/`command`/`proposal`/`claude`/adapter id…）；tags ≤16×32（trim/去重/禁控制字符；不计预算）；version 新=1，replace+1；createdAt/updatedAt/lastRecalled/recallCount/sessionId | `types.d.ts#L37-66`；`ARCHITECTURE` 决策 11,14；`lib/protocol.mjs#L28-80` |
| 事实源/派生 | SQLite 是事实源；冻结快照是派生（同文本另落 `audit(snapshot)` 与 `request/header.system`）；导出 JSON 是备份/迁移；`/memory export` 无审计 | `README:357`；`index.mjs#L1191-1205`；`ARCHITECTURE` 决策 5 |
| 审计行 | 每次允许写：`add`/`replace`/`remove`/`consolidate`/`consolidate-remove`/`consolidate-add`/`seed` + 逐条 `add`；被拒：`<action>-denied`；读：`recalled`；快照：`snapshot`；提案：`proposal`；设置：`settings-rejected`/`settings-swap-failed`/`settings-startup-fields`；`outcome` 标真实来源（`… (via approval, writePolicy X)` / `… (via write gate)`） | `lib/protocol.mjs#L488-530`；`index.mjs#L1191-1200,1283-1292,947,1008,1043`；`docs/protocol-v1.md` §6 |
| 保留/清理 | `auditRetentionDays` 默认 0=不限；>0 启动/重开时 `pruneAudit` 删早于 cutoff 的审计行；entries/proposals 无 TTL、无自动删除；卸载不删库/会话日志 | `lib/store.mjs#L249,725-731`；`README:357,332` |
| 备份 | 无自动备份；`/memory export` 是显式备份/迁移；无 import 前自动备份；升级前应自行备份（README 未给自动备份） | `docs/protocol-v1.md` §8；`README:332` |
| 跨进程/并发 | 一进程一库；多会话共享；共享同一 `$DSH_HOME` 的两进程写同库：SQLite 锁下后写覆盖，无跨进程一致性；`busy_timeout` 仅串行写；WAL/shm 0600 | `README:387`；`ARCHITECTURE` 决策 7；`f4` |
| 作用域/可见性 | 读：`agent_key===''` 或 `=会话 agentKey`，且 `user-global` 或 `workspace` 且 `workspaceKey=会话 cwd`；写定位同可见集（显式 `agentKey`/`workspaceKey` 覆盖）；管理面（/memory 列表、面板）默认全量，渲染 `@workspaceKey`/`#agentKey`；预算按 track×scope（agentKey 不加维度） | `lib/snapshot.mjs#L29-37,75-83`；`lib/store.mjs#L381-384`；`ARCHITECTURE` 决策 6,11；`a10` |
| 审计可见性 | 审批对（`approval/asked` + `approval/decided`，turn 内）带完整写载荷；turn 外命令只有插件审计表；`memory/*` 未发出；快照逐字进 system；卸载不删任何日志/库 | `ARCHITECTURE` 决策 4,5,8；`README:389-399` |

### 6. 检索与排序

| 项 | 内容 | 证据 |
|---|---|---|
| 默认引擎 | 大小写不敏感 `instr(lower(text), lower(?))`（ASCII 折叠；CJK 不受影响）；**不用 FTS5**（trigram 不能索引单字 CJK、unicode61 连续段 token）；`query` 无审批 | `lib/store.mjs#L366-397`；`ARCHITECTURE` 决策 10；`d4` |
| 排序 | `query` 结果：`recall_count DESC, updated_at DESC, id`；快照：`listEntries` 创建序（`created_at,id`）再按 `createdAt,id` 组内排序；命中页条目 `recall_count+1`、`last_recalled=now` | `lib/store.mjs#L389-395`；`lib/snapshot.mjs#L44-52`；`ARCHITECTURE` 决策 10 |
| 过滤/上限 | `track`/`scope`/`text`/`limit`；`agentKey` 可见过滤（仅显式给定时）；`limit` 默认 `maxEntriesPerQuery`=20（service）/ 直接 store 无 limit→1000；硬上限 `MAX_QUERY_LIMIT=1000`；`total`/`truncated` | `lib/store.mjs#L373-397`；`lib/constants.mjs`；`index.mjs#L596-616` |
| 唯一子串定位 | `findUniqueMatch`：大小写不敏感 `includes`；0→`ENTRY_NOT_FOUND`；>1→`AMBIGUOUS_MATCH`（候选数+每条 ≤200 字 sample）；1→命中；读写同一折叠 | `lib/match.mjs#L1-60`；`lib/store.mjs#L417-430,467-520`；`ARCHITECTURE` 决策 10 |
| 语义检索（可选） | `Config.retrieval.vector=true` 且探测到 embedding provider→`VectorRetriever`；默认 `FakeEmbeddingProvider`：token 哈希分桶+L2 归一化，固定 256 维（`DEFAULT_EMBEDDING_DIMENSIONS`；构造默认 256，注释“默认 64”为旧注）；`retrieve` 为内存内暴力余弦降序（不截断），同分按 `rankOrder`(recallCount 降序)；仅 `memory_recall` 记忆段走它；`bumpRecall` + `recalled` 审计；缺 provider/vector 关→优雅降级 substring | `lib/retrieval.mjs#L43-119`；`lib/embedding.mjs#L18-125`；`index.mjs#L1235-1240,2018-2038`；`ARCHITECTURE` 决策 16；`d?`；`f1` |
| 无 | 无向量库/FTS/BM25/混合融合/MMR/RRF/时间衰减/证据门槛/top-k 权重；重复文本合法（不按值去重） | `docs/protocol-v1.md` §3-4；`ARCHITECTURE` 决策 10 |
| 记忆+历史合并 | `memory_recall` 记忆段 + 历史段；历史段按 cwd/时间窗采会话，`filterEvents` 文本扫描；片段 cap 5×300；`historyLimit` 默认 8；`memoryLimit` 默认 10；`recall.historyLimitDefault/snippetCap/snippetChars/windowDays` 热生效 | `index.mjs#L1973-2002,2055-2098,217-222` |
| 失败/降级 | 子串零命中→空（不报错）；向量缺→substring；`sessionQuery` 缺/错→`history.available=false`（带 error 文本）；DB 损坏/版本过新→加载失败（不静默）；MCP DB 缺→空结果、查询错→`isError` | `index.mjs#L2040-2098`；`lib/store.mjs#L626-645`；`lib/mcp.mjs#L30-70` |
| 预算/top-k 汇总 | 工具 query 默认 20/1000；`memory_recall` 10/8；命令 list/query 50；面板 entries 200；面板 audit 20（上限 200）；命令 audit 10；MCP 20/1000；快照不截断条目（受预算约束） | `index.mjs#L214-232`；`lib/constants.mjs`；`README:322-332` |

### 7. 注入与可见面

| 项 | 内容 | 证据 |
|---|---|---|
| 模式 | **拉取为主 + 会话首帧推送**：冻结快照 push（会话首次 assemble）+ 工具/命令/面板 pull；无每轮动态注入；无“外部记忆 guide”独立文件（提示在工具描述与快照头） | `a4`；`d2`；`README:125-133` |
| 触发时机 | `systemPrompt.section` 在**会话首次** `text()` 被求值时渲染并冻结；之后同会话不再重算；新会话/新 Session 对象重新渲染；记忆写入不刷新快照 | `index.mjs#L1162-1209`；`lib/snapshot.mjs`；`README:48,57`；`f?` |
| 注入位置/顺序 | `systemPrompt.section`，`order=-50`（harness identity -100 之后、persona 0 之前）；不是消息、不是 `context`；**原位冻结**：会话内前缀缓存稳定 | `ARCHITECTURE` 决策 1；`a4`；`d2`；`README:48` |
| 文本格式 | 头：`[dsh-memento: frozen memory snapshot — captured at session start; memory changes during this session do not update this block. To change memory, use the memory tool.]`（zh 对应）；分组：`## <标题> — <used>/<limit> chars used`；每行 `- <text>`；顺序 `user/user-global`→`user/workspace`→`agent/user-global`→`agent/workspace`；组内 `createdAt,id`；无条目时返回 `''`（空记忆零 token）；pending proposals 追加 `## Pending memory proposals…` + `- [id] track/scope: text` | `lib/strings.mjs`；`lib/snapshot.mjs#L84-115`；`index.mjs#L1184-1189` |
| 可见集 | 条目与提案同一语义：`agentKey===''` 或会话 agentKey；`user-global` 全见；`workspace` 仅匹配会话 cwd 键；快照/工具 query 用会话可见集；`/memory`/面板/导出全量 | `lib/snapshot.mjs#L29-37,75-83`；`index.mjs#L604-607`；`ARCHITECTURE` 决策 11 |
| 来源标记 | 快照：仅分组标题 + 文本，无 per-entry id/source；工具 query：`- [track/scope] text`；命令/面板：`- [track/scope @workspaceKey #agentKey] text`；提案：`[id] track/scope: text`；无“untrusted”声明（头只声明 frozen；读取者按插件文案理解） | `lib/snapshot.mjs#L101-110`；`index.mjs#L724,1865-1869`；`lib/strings.mjs` |
| 去重 | 快照无去重（按预算存）；`consolidate` 手动；`seed`/import 可重复；`memory_recall` 记忆段与历史段不互相去重；无相似度阈值 | `docs/protocol-v1.md` §3；`lib/snapshot.mjs` |
| 未调用回退 | 快照空→不注入段；工具空→`no entries matched` / `No … memory found`；`memory_recall` 历史不可用→`available:false` + 提示；快照永不刷新（写入后需新会话或 `memory` query 才能看到） | `index.mjs#L722-724,2107-2130` |
| 压缩后 | 压缩**不**注入/重排；`compaction/summary` 只生成待审批提案；提案显示在**下一个会话**的快照（或 `/memory proposals`） | `index.mjs#L1242-1293,1184-1189` |
| 首轮/每轮 | 首轮：快照注入；之后每轮：无自动召回、无自动注入；模型按需调 `memory`/`memory_recall` | `README:48,57`；`a4` |
| 语言 | `language` en/zh 影响：快照/提案标题、工具描述与参数说明、`/memory` 输出、面板标签；错误 message/代码保持英文；未知回退 en | `ARCHITECTURE` 决策 12；`lib/strings.mjs` |

### 8. 写入、信任与审批

| 项 | 内容 | 证据 |
|---|---|---|
| 显式写入口 | `memory` 工具 `add/replace/remove/consolidate`；`/memory add/remove/consolidate`；`/memory import`（seed）；`/memory proposals approve`（add）；`ctx.memory.*` 供其它插件；`memoryAdapters` 导入走 `seed`；**无删除工具** | `index.mjs#L586-693,1713-1759,1618-1615`；`types.d.ts#L132-158` |
| 自动捕获 | `compaction/summary` → `compaction/end` 生成 `proposals`（pending）；**不自动写条目**；无后台蒸馏/反思/摘要模型；`proposals.enabled` 默认 true；`maxPending` 8（满则弃新）；`maxChars` 2000；同 `(session,kind)` 幂等（已存在→不新建） | `index.mjs#L1242-1293,229-233`；`d?`；`a?` 未列但见 README:333-335 |
| 候选-核实/审批门 | 提案：pending→`/memory proposals approve` 才 `service.add`（再走审批）或 dismiss；写：Service 方法内强制 `#ask`；`writePolicy` 默认 `ask`；`writePolicies` 粒度（`source:<name>` > `track/scope` > 全局）；会话级 `never` 先于 answerer；`ask` 委托 UI/ACP answerer，无 answerer→`unavailable` 失败关闭；`auto`→`allowed-once`；`off`→`rejected`；审批载荷=将被改动全文（add/seed 新文本；replace from/to；remove 被删全文；consolidate 各目标原文+新文本；seed 全部条目摘要）；`approval/asked`+`decided` 只对 turn 内；命令路径 `command gate` 无审批对但同 waterfall；被拒/取消/不可用→`<action>-denied` 审计行+`WRITE_DENIED` | `lib/protocol.mjs#L319-530`；`lib/gate.mjs`；`index.mjs#L1142-1158,1319-1346`；`ARCHITECTURE` 决策 2,5,8；`d1`；`a5` |
| 预算门 | 预算预检（审批前）+ 复审（审批后，以当时用量为准）；`checkBudget(used,limit,addition)`；`BUDGET_EXCEEDED{track,scope,used,limit,needed}`；**绝不截断/自动压缩**；`seed` 全量预检、任一条超限整批拒绝；写失败零落盘 | `lib/budget.mjs`；`lib/protocol.mjs#L319-530`；`ARCHITECTURE` 决策 3；`d3`；`f?`；`a11` |
| 去重/合并/替代/冲突 | 不按值去重（重复文本合法）；`consolidate` 1–20 条原子删除+新增 1 条（单审批、单事务、`consolidate-remove`/`consolidate-add` 审计、version=1）；`replace` 唯一子串、version+1；`remove` 唯一子串；`seed` 批量；无 supersede/冲突版本；并发：replace/remove 审批前定位、审批后重定位，期间条目被删/改→结构化失败；提案 approve/dismiss 并发先到者赢；`seed` 无 await 间隔原子插 | `lib/protocol.mjs#L345-530`；`ARCHITECTURE` 决策 6；`docs/protocol-v1.md` §3 |
| 外部库信任 | 适配器是纯数据转换器（`adapt`/`export`），绝不调模型抽取；`mem0` 拒绝 `messages` 数组（只接受 `facts`）；`hermes-memory-md` 非列表散文失败；`claude-code-memory-md` 标题/列表/段落→条目，章节名→tags；未知 id `ADAPTER_NOT_FOUND`；非法载荷 `ADAPTER_PAYLOAD`；导入仍经 `seed` 审批+预算；MCP 只读无审批；导出只读无审计 | `lib/adapters.mjs`；`lib/registry.mjs`；`docs/protocol-v1.md` §9；`README:250-255` |
| 失败方向 | 失败要大声：库损坏/schema 过新/非法配置在加载期抛错；写满/歧义/未找到/被拒返回结构化错误；`ask` 无 answerer 失败关闭；不自动截断；`settings` 非法值拒绝并留审计；不静默忽略错误配置（`writePolicies` 键文法/值、budgets 形状校验） | `README:382-387`；`index.mjs#L821-875`；`ARCHITECTURE` 决策 2,3 |
| 审批缺口/风险 | 命令写无 `approval/asked+decided` 对（只有插件审计表+denied）；`memory/*` 未进宿主日志→会话日志侧无法单独重建；`ask` 无 answerer 时写失败；审计含写入全文，应按敏感数据；不扫密钥；卸载不删日志/库 | `ARCHITECTURE` 决策 4,8；`README:389-399`；`f2,f6` |

### 9. 生命周期

| 项 | 内容 | 证据 |
|---|---|---|
| 衰减/重要度/配额 | **无**衰减、无重要度、无配额、无自动遗忘；条目只受硬预算约束；`importance` 字段不存在（只有 version/recallCount） | `types.d.ts#L37-66`；`lib/budget.mjs`；`d?`（case 无相关决策） |
| 归档/清理/删除 | 无归档；无自动清理；删除仅通过 `remove`（审批）或 `consolidate` 删除目标；无 `deleted`/trash；`auditRetentionDays` 只裁审计；被删条目的历史仍在审计行（entryId+文本） | `lib/store.mjs`；`lib/protocol.mjs`；`README:332` |
| 反思/整理 | 由模型/用户显式 `consolidate`；无后台整理/反思/蒸馏；预算满时返回错误，把整合/删除交回调用方 | `ARCHITECTURE` 决策 3；`d3` |
| 版本/演进 | 每条 `version` 新=1、replace+1；审计可用 entryId+逐次行重建同一 id 演进史；consolidate/seed/import 产新 id、version=1 | `ARCHITECTURE` 决策 14；`docs/protocol-v1.md` §2-3 |
| 提案生命周期 | pending→approved/dismissed（`proposalDecide` 原子；并发先到者赢）；pending 满弃新；同一 session 幂等；不自动过期；proposals 不迁移（export 不含） | `index.mjs#L1242-1293,1595-1616`；`lib/store.mjs` proposals；`docs/protocol-v1.md` §8 |
| 会话/生命周期 | 快照随 Session 对象由 WeakMap 回收；Session 结束不写库；`session/event` 只在压缩时提案；插件卸载关 store；`enabled:false` 全消失 | `index.mjs#L1165,1219-1221`；`README:371` |
| 迁移 | v1→v4 逐级迁移；过新版本拒绝；无自动备份；升级前应备份 | `ARCHITECTURE` 决策 14；`lib/store.mjs#L620-660` |
| 记忆“过期” | 无 TTL/过期；旧事实需用户/模型显式 replace/remove/consolidate；快照可能陈旧（会话内冻结） | `README:57`；`lib/strings.mjs` |

### 10. 配置 / 默认值 / 模式

**Config（Schemastery；README 称“25 个键”；顶层 17 个）**：

| 顶层 | 子键 | 默认 | 范围/说明 |
|---|---|---|---|
| `enabled` | — | `true` | 总开关；false 时 apply 直接 return（服务/工具/快照/命令/面板/answerer 全无）；不可在设置页编辑 |
| `dbPath` | — | `''` | 空→`$DSH_HOME/dsh-memento/memory.db`；绝对或相对 `$DSH_HOME`；变更重开 store |
| `budgets` | `user.userGlobal`/`user.workspace`/`agent.userGlobal`/`agent.workspace` | `2000/2000/4000/4000` | 硬字符（UTF-16 code unit）；min 1；热生效 |
| `writePolicy` | — | `'ask'` | `ask\|auto\|off`；模型不可见；热生效 |
| `writePolicies` | — | `{}` | 键 `track/scope` 或 `source:<name>`；值 ask/auto/off；非法键/值加载期失败 |
| `language` | — | `'en'` | `en\|zh`；非法加载期失败；热生效（工具描述需重载） |
| `snapshotOrder` | — | `-50` | 有限数；启动期固定，改后写 `settings-startup-fields` 并需重载 |
| `maxEntriesPerQuery` | — | `20` | 整数 ≥1；query 默认上限（显式可超，Provider 硬钳 1000） |
| `commandListLimit` | — | `50` | ≥1；/memory list/query 渲染上限 |
| `commandAuditLimit` | — | `10` | ≥1；/memory audit 渲染上限 |
| `recall` | `historyLimitDefault`/`snippetCap`/`snippetChars`/`windowDays` | `8/5/300/30` | 均 ≥1；memory_recall 历史段默认 |
| `retrieval` | `vector` | `false` | 语义召回开关；true 且探到 embedding provider→vector，否则降级 substring；变更重装检索器 |
| `panelEntriesLimit` | — | `200` | ≥1；面板条目页上限/钳制 |
| `panelAuditLimit` | — | `20` | ≥1；面板审计默认条数（协议上限 200） |
| `auditRetentionDays` | — | `0` | ≥0；0=永久；>0 裁剪审计；变更重开 store |
| `proposals` | `enabled`/`maxChars`/`maxPending` | `true/2000/8` | 压缩自动提案；maxChars≥1；maxPending≥1 |
| `panel` | `enabled` | `true` | 悬浮按钮；false 隐藏入口（设置页不受影响） |

- **模式**：`writePolicy` ask/auto/off；`retrieval.vector` on/off；`proposals.enabled`；`panel.enabled`；`enabled`；语言 en/zh；`dbPath` 多库；`writePolicies` 按轨/层/来源；`settings` 两代宿主线（`memento` entry live config vs 旧 `dsh-memento` namespace）。
- **热 vs 重载**：热=writePolicy(s)/language/budgets/各 limit/proposals/panel；`dbPath`/`auditRetentionDays` 重开 store；`retrieval.vector` 替换检索器；**注册期固定**=snapshotOrder、工具描述文案（需重载）；`enabled` 组合面开关。
- **校验**：schema 数值下限 + 添加时校验（`.step(1).min(1)` 等）；跨字段（writePolicies 键文法、budgets 形状）`validateMemoryConfig` 加载期/运行期拒绝；非法→`settings-rejected` 审计并保留旧值。
- **环境变量**：`DSH_HOME`（默认库根，未导出回退 `~/.dsh`）；`DSH_MEMENTO_DB_PATH`（MCP 用）；无其它。
- **配置覆盖**：profile `cordis.patch.yml` 同 id 行替换整行 config（需重述全部键）；`cordis.patch.yml` 只 insert 自己行，不覆写内置行。

### 11. 导入 / 导出 / 迁移 / 交接

| 项 | 内容 | 证据 |
|---|---|---|
| 导出 | `/memory export` → `{plugin:'dsh-memento',schema:'memory-export-v1',exportedAt,budgets,entries:[{id,track,scope,workspaceKey,agentKey,text,source,tags,version,createdAt,updatedAt,lastRecalled,recallCount}]}`；只读、无审批、无审计；`--adapter=<id>` 输出外部格式 | `index.mjs#L1633-1666`；`docs/protocol-v1.md` §8 |
| 导入 | `/memory import <path>` 或内联 `{...}`；校验 `plugin/schema/entries`；≤`MAX_IMPORT_ENTRIES`(1000)；条目须有 track/scope/text；经 `service.seed`：一次审批、全量预算预检、单事务、逐条审计；新 id/新时间戳/version 1/召回计数归零；source/workspaceKey/agentKey 保留；proposals/审计不迁移；未知 schema/超量/坏条目报错 | `index.mjs#L1667-1715`；`docs/protocol-v1.md` §8；`ARCHITECTURE` 决策 8 |
| 适配器 | `mem0`（`{facts:[{memory,metadata?}]}`；category/tags→tags；拒 `messages`）；`hermes-memory-md`（`## section`+列表项；章节名→tags；非列表散文失败）；`claude-code-memory-md`（CLAUDE.md 风格标题/列表/段落→条目；章节名→tags）；`/memory adapters` 列出；`export/import --adapter=<id>`；注册可逆 | `lib/adapters.mjs#L25-132`；`lib/registry.mjs`；`README:248-255`；`docs/protocol-v1.md` §9 |
| Claude 路线 | 无直接 Claude 导入命令；`claude-code-memory-md` 适配器 + `seed(source:'claude')` 是约定路径（未来 `dsh-claude-move` 对接）；`writePolicies` 可按 `source:claude` 设策略 | `README:268`；`ARCHITECTURE` F12；`lib/gate.mjs` |
| 协议/一致性 | `dsh-memory-protocol v1`（`PROTOCOL_ID=dsh-memory-protocol`，`PROTOCOL_URI=dsh-memory-protocol/v1`）；JSON Schema `docs/schemas/dsh-memory-protocol-v1.schema.json`；一致性套件 `test/protocol-conformance/`（**本快照未收录**）；`npm run test:conformance`；Provider 可替换（同一契约） | `lib/protocol.mjs#L19-25`；`README:236-258`；`ARCHITECTURE` 决策 13,15 |
| MCP 外部客户端 | Claude Desktop / Codex 等用 `npx -y dsh-memento-mcp`（或 node 直跑）；只读检索/统计；`DSH_MEMENTO_DB_PATH` | `README:198-234`；`bin/mcp-server.mjs` |
| 数据库迁移 | schema v1→v4 逐级迁移；新增表/列/索引 additive；过新版本拒绝；旧库无损升级；无自动备份 | `ARCHITECTURE` 决策 14；`lib/store.mjs#L620-660` |
| 交接/handoff | 无 handoff、无 repo memory；`memory_recall` 的“近期会话历史”只读复用 `sessionQuery`；跨插件共享走 `ctx.memory` 服务/适配器 | `index.mjs#L2055-2098`；`README:371` |
| 交接外部 | `dsh-claude-move` 可读 `ctx.memory` 并用 `seed(source:'claude')`；非内置 | `ARCHITECTURE` F12 |

### 12. 可观测 / 审计

| 项 | 内容 | 证据 |
|---|---|---|
| 审计表 | 行 `{seq,ts,action,track,scope,entryId,text,outcome,source,sessionId}`；动作见 §5；`/memory audit` 渲染 `commandAuditLimit` 行 + 缺口提示；面板 `/api/memento/audit`（默认 20/上限 200）；`auditRetentionDays` 裁剪 | `lib/store.mjs#L452-470,673-685`；`index.mjs#L1618-1624,2174-2187` |
| 审批审计 | turn 内：`approval/asked`（reason 全文载荷）+ `approval/decided`；reason 前缀 `[dsh-memento]`、含 action/track/scope/source/全文（consolidate 目标原文 300 字截断）；turn 外无审批对 | `lib/gate.mjs#L31-56`；`ARCHITECTURE` 决策 2,5,8；`a7` |
| 快照证据链 | 注入文本逐字进 `request/header.system`；另落 `audit(snapshot)`（与注入逐字一致）；`memory/snapshot` 若宿主收录 | `index.mjs#L1191-1205`；`ARCHITECTURE` 决策 1,5；`a4` |
| 召回计数 | `recallCount`/`lastRecalled`（query 命中页 +1；vector 路径 `bumpRecall`）；`recalled` 审计行（带 sessionId）；MCP 不 bump；`memory_stats` 给 total+命名空间计数 | `lib/store.mjs#L389-395,410-415`；`index.mjs#L2027-2036`；`lib/mcp.mjs#L117-141` |
| 面板指标 | 预算条（4 行 used/limit）、条目总数/截断、审计尾、pending proposals；无召回计数展示（`recallCount` 不出现在 `/entries` 投影） | `index.mjs#L2164-2168`；`client/client.js` |
| 设置/运维审计 | `settings-rejected`、`settings-swap-failed`、`settings-startup-fields`、`proposal`、`snapshot`、`recalled`、`*-denied` | `index.mjs#L947,1008,1043,1192,1284,2030`；`lib/protocol.mjs#L523` |
| 统计/健康 | 无 health/metrics 端点；`memory_stats` 仅 MCP；`/memory budgets`；无工具/读取计数导出；`recallCount` 是唯一使用计数 | `README`；`lib/mcp.mjs` |
| 日志 | 无独立日志文件；依赖宿主 console/日志；`memory/*` 审计缺口有 console 一次性 warn + `/memory audit` 提示；`PRIVACY` 无遥测/分析 | `index.mjs#L319-337`；`PRIVACY.md` |

### 13. 明确未知 / 证据不足 / 本快照没看到

1. **`command/done` 审计动作**：注释称命令路径“落插件审计表 + `command/done`”（`index.mjs#L1323`），但全仓 grep 未发现 `command/done` 写入；实际命令写只有 protocol 的 `add/remove/consolidate` 行与 `<action>-denied`。**文档/注释与实现不一致**，是否计划实现未知。
2. `source_files` 42 vs 实 40；`network:egress` capability vs `network:none`/无网络代码；以何为准未说明。
3. `docs/adapters-guide*`、`upstream-proposal*`、`CHANGELOG`、`README` 其他语种未读，可能含适配器/共存约定或迁移细节。
4. `client/client.js` 仅抽读：设置卡片字段/悬浮抽屉交互/旧线 `settingsScope` 分支的细粒度行为未逐行核对；`client.d.ts`/`globals.d.ts` 未读。
5. `test/protocol-conformance/` 与 `test/` 未在快照：一致性套件覆盖范围、黄金参考实现、外部 Provider 契约细节不可见。
6. `sessionQuery` 服务的真实 API/返回形状来自调用点与注释（rc.6 记录形状），未读宿主实现；“semantic-text scan”实为 `filterEvents({kind:'text'})`，其匹配算法（是否全文/大小写/分词）未知。
7. 运行时未验证：MCP stdio、审批链（ask/auto/off、never）、`settings` 两代宿主、`loader/volatile-update` 热切换、`compaction` 提案、`memory/*` 门、向量伪嵌入路径、并发/回滚、`/memory export|import` 往返。
8. 宿主 `KNOWN_SESSION_EVENT_TYPES` 是否已收录 `memory/*` 未在快照验证；文档称截至 0.2.1-alpha.2 未收录、代码自适应。
9. `memory` 工具 `total`/`truncated` 在 query 结果中的显示与 `limit` 超 1000 钳制行为：代码有（`MAX_QUERY_LIMIT`），但未跑。
10. `memory_recall` 的 `memoryLimit` 未在代码内再钳 1000？`service.query` 会钳；vector 路径 `recallViaRetriever` 用 `slice(0, limit)`，是否钳 1000 未在函数内显式（`ranked.slice(0, limit)` 无 cap）；未见运行时验证。
11. 快照 `request/header.system` 落盘依赖宿主；`systemPrompt` 提供者同步约束在 rc.6 的精确行为；`memory/snapshot` 事件只在宿主收录时发出。
12. 宿主 `approval` 的 `overrideOf` 与 `config.policy` 形状、`ctx.waterfall('approval/request')` 是否触发插件自身 answerer（代码路径上是同一 waterfall；未跑）。
13. `writePolicies` 的 `source:<name>` 在 `memory-tool`/`dsh-memento`/`proposal`/`command`/adapter 来源下的实际命中；`seed` 的 `source` 透传与 `writePolicies` 关系未跑。
14. 导出文件是否包含 `proposals`/`audit`：代码明确**不包含**；`README` 未逐项列；以代码为准。
15. 面板只读：`/api/memento/*` 无鉴权包装（依赖 DSH webServer 同源/宿主策略）；README 未说明鉴权边界，未验证是否可被同机其它页面跨站调用（`webServer` 是否加 SameSite/宿主鉴权未知）。

### 14. 功能候选（可开关方法/能力）

1. **服务层强制写审批门**（工具/命令/第三方/适配器都绕不过）
2. **ask/auto/off 写策略 + 按 `track/scope`/`source:<name>` 粒度覆盖**
3. **会话级 `never` 不可绕过**（遵从宿主审批不变量）
4. **approve-what-you-see 审批载荷**（全文/from-to/被删全文/consolidate 目标）
5. **被拒写也留痕**（`<action>-denied` 审计行）
6. **硬字符预算 + 结构化 `BUDGET_EXCEEDED`**（审批前后双检、不截断）
7. **唯一子串条件写**（replace/remove；零/多命中结构化错误）
8. **consolidate 1–20 条原子合并 + seed 批量导入**（单审批、单事务、全量预检）
9. **会话首次冻结快照**（systemPrompt section，WeakMap，前缀缓存稳定）
10. **按会话可见集渲染**（track×scope×agentKey×workspaceKey；提案同语义）
11. **快照逐字可重建**（system 落盘 + `audit(snapshot)` 双链）
12. **压缩摘要自动捕获为待审批提案**（不自动写、不调模型；approve/dismiss 才走写审批）
13. **`/memory` 11 动词管理面**（list/query/add/remove/consolidate/proposals/budgets/audit/adapters/export/import）
14. **read-only MCP 检索/统计**（`dsh-memento-mcp`，NDJSON，readOnly，无写）
15. **记忆+会话历史两段式召回**（`memory_recall` + `sessionQuery`，缺失降级）
16. **可插拔检索/嵌入 Provider**（substring 默认；fake-hash 256 维向量；缺省降级）
17. **可逆适配器注册表**（mem0 / hermes-memory-md / claude-code-memory-md；纯转换）
18. **导出/导入备份迁移对 + schema v4 迁移/过新拒绝**（`memory-export-v1`；`--adapter`；新 id/时间/version；损坏响亮失败）
19. **审计保留天数 + 审计缺口可见**（`/memory audit` 提示）
20. **设置热更新 + 语言面 en/zh**（writePolicy/budgets/limits/proposals/panel/vector；启动期字段审计+重载提示；错误码保持英文）

---

## 3. D — deja-vu（本地历史检索 + 跨代理 handoff + 仓库记忆）

### 1. 范围与角色（含 envelope 对账）

- **角色**：primary memory（本地优先的会话历史检索/交接/仓库共享记忆），但**不是**“每轮把记忆注入系统提示词”的上下文管理器。`README:14-17,25-30,51-55`；`a1`；`case` 边界段。
- **源码可见性：readme-only（3 个文件）**。快照仅 `README.md.txt`（61 行）、`package.json`（76 行）、`bin/deja`（25 行 Node 启动器）。Go 核心、MCP 工具实现、索引、hook 生成、handoff/restore/blame、update/sync 全在快照外。**未联网查上游**；上游其他文档（自动召回 hooks/team/restore 细节）不在本快照，若汇总侧另有 supplement 可互补，本文件不引用未读内容。
- **envelope 对账**：

| envelope 项 | 声称 | 实读 | 结论 |
|---|---|---|---|
| tools | “MCP 工具集（数量/schema 本次未见；README 提到 recall 与 handoff 可走 MCP）” | README 只出现 “MCP recall”（L25）、“handoff via MCP”（L55）、“MCP tools”（L28）；**工具名/数量/schema 均无** | ✅ 未知如实；可确认至少有 recall 类与 handoff 类 MCP 入口，名字未知 |
| write_methods | CLI：`install` / `repo add` / `handoff`；MCP 写工具数未见 | README 列 `install --auto/--all`、`repo add <id>`、`handoff --to <agent>`（可经 MCP）；MCP 写工具数未知 | ⚠ 只能列 README 可见；MCP 写面未知 |
| commands | deja CLI（search / install / handoff / restore / blame / repo / mcp / audit / update / sync 等） | README 明示：`audit --secrets`、`install --auto/--all`、`handoff --to`、`repo candidates`、`repo add`、`mcp`、`update`、`sync ssh`、`restore`、`blame`；**`search` 未作为显式子命令出现**（默认 `deja "query"`/无参搜索界面） | ⚠ 基本符；“search”是行为不是已证子命令 |
| storage | 读取各代理已有会话日志并建本地索引；仓库记忆 `.deja/memory.jsonl` | README 一致；索引位置/格式/表结构未知 | ✅（细节未知） |
| retrieval | 无 LLM/嵌入的词法检索（README 与 package 关键词列 bm25） | README 只说 “no LLM, no embeddings, no API key”“deterministic”；**BM25 只出现在 package keywords**（`bm25`），README 未写算法 | ⚠ BM25 是关键词推断，非 README 声明；实际检索实现未知 |
| network | 仅主动命令（update/sync ssh）与每日发布检查；`DEJA_OFFLINE=1` 关闭 | README:16 一致 | ✅ |
| credentials | none | README/package 无 key/凭据；`sync ssh` 可能用 SSH 凭据（未说明） | ✅（SSH 凭据面未知） |
| agents_claimed | 53 | README 写 53；package description 写 “Claude Code, Codex, Cursor, OpenCode, Gemini CLI, and 47 more”（=52）；README 具名约 23 个 | ⚠ 53 vs 52 vs 具名 23，无法核 |

- 版本：`@vshulcz/deja-vu@0.25.3`（与 case pin 一致）；Node `>=18`；两个 bin 别名 `deja`/`deja-vu`；`files` 仅 `bin/deja` + `package.json`；6 个平台 optionalDependencies（`darwin/linux/windows × arm64/amd64`，均 `0.25.3`）；无 `dependencies`；`mcpName: io.github.vshulcz/deja-vu`。

### 2. 模型工具

| 名称 | 类型 | 作用与关键行为 | 证据 |
|---|---|---|---|
| MCP recall 类工具（**名称未知**） | 查询 | README：“wires MCP recall into every coding agent”“MCP recall”“MCP tools”“recall” 作为 MCP 能力；具体工具名/参数/排序/返回/是否可写**未在快照** | `README:25-30,32-43,55`；`a2`；`case` 模型可见面段 |
| `handoff`（可经 MCP） | 写/交接 | 把当前会话的 goal、decisions、touched files、passed checks、open work 交给另一个代理；CLI `deja handoff --to <agent>`；MCP 形式参数/schema/是否落盘未知 | `README:55`；`a5` |
| 其他 MCP 工具（数量未知） | 未知 | 无法列举；`tools` 清单、`tools/list` 输出均不在快照 | — |

- **差异/未知**：envelope 已标“tools 数量未知”；本快照**不能**给出 MCP 工具总数、名称、读写属性、是否含 install/restore/blame/repo；`deja mcp` 是启动 stdio server 的 CLI 入口，不等于工具清单。

### 3. 命令 / CLI / HTTP / 面板

| 名称 | 子命令/参数 | 作用 | 证据 |
|---|---|---|---|
| `deja`（无参） | — | 打开覆盖所有代理历史的搜索界面；可读会话、resume、在另一代理继续 | `README:28-30` |
| `deja "<query>"`（默认搜索） | 位置参数查询 | 搜索已有会话（无需安装）；“connection pool exhausted” 示例 | `README:19-23` |
| `deja audit --secrets` | `--secrets` | 扫描本地日志中的过期/泄漏 key；“no install” 可直接跑 | `README:20,57` |
| `deja install --auto` | `--auto` | 发现本机编码代理，写 MCP recall 配置；在支持的代理上打开 **session-start recall**；stage `~/.local/bin/deja` 并接线 | `README:22,25-30`；`a2`；`d5` |
| `deja install --all` | `--all` | 只装 MCP 工具，不装 session-start 钩子 | `README:28`；`d5` |
| `deja handoff --to <agent>` | `--to` | 把当前会话结构化交接给目标代理（字段见 §2/§11） | `README:55`；`a5` |
| `deja repo candidates` | — | 列出可入选仓库记忆的候选（决定/死路） | `README:51-53` |
| `deja repo add <id>` | `<id>` | 把候选写入 `.deja/memory.jsonl`（写时脱敏、排序） | `README:53` |
| `deja restore` | — | 恢复被覆盖的代码 | `README:14` |
| `deja blame` | — | 追溯被覆盖代码的来源 | `README:14` |
| `deja mcp` | — | 启动 stdio MCP server（`npx -y @vshulcz/deja-vu mcp`） | `README:32-43` |
| `deja update` | — | 主动联网更新（网络仅主动命令） | `README:16` |
| `deja sync ssh` | `ssh` | 主动联网同步（SSH） | `README:16` |
| 启动器（`bin/deja`） | 任意参数透传 | 按 `process.platform`/`arch` 拼 `@vshulcz/deja-vu-<os>-<arch>`；`require.resolve(pkg/bin/deja[.exe])`→`spawnSync` 继承 stdio；缺包打印 `go install github.com/vshulcz/deja-vu/cmd/deja@latest` 并 exit 1；透传退出码 | `bin/deja#L1-25`；`a7,a8` |
| MCP 客户端配置 | `mcpServers.deja = {command:"npx",args:["-y","@vshulcz/deja-vu","mcp"]}` | 任意 MCP 客户端（mcp.json / claude_desktop_config.json）直接接 stdio | `README:32-43`；`a3` |
| 面板/HTTP/DSH 命令 | — | **无**内置面板/HTTP API；无 DSH 命令/设置分区；仅 CLI 与 MCP | 已读 3 文件 |

### 4. 宿主接缝（DSH 侧）

| 项 | 内容 | 证据 |
|---|---|---|
| DSH 原生接缝 | **无** DSH 插件 manifest、无 Cordis `inject`、无 DSH 工具/命令/systemPrompt 注册；DSH 只是被索引的 53 个代理之一（README 具名列表含 DeepSeek Harness） | `package.json`；`README:14` |
| 接入方式 | `deja install --auto` 写各代理的 MCP 配置（stdio）+（支持时）session-start recall 钩子；或手写 `mcp.json` 的 stdio server | `README:25-43`；`a2`；`d3` |
| 触发时机 | ① 模型主动调 MCP recall（pull）；② session-start 钩子（push，仅支持的代理）；“install --auto … turns on session-start recall where the agent supports it”；`--all` 不装钩子 | `README:25-30` |
| 注入位置/格式 | **未知**（会话启动钩子写什么、是否 systemPrompt/首条消息、证据格式、top-k、是否带时间/来源均未在快照） | `case` 模型可见面段；`README:25-29` |
| 压缩/轮末 | 无 compaction 注入说明；依赖各代理自身 session 日志；`/compact` 后靠索引历史与 handoff 续接 | `README:14`；`case` 问题段 |
| 权限/审批 | 无 DSH 审批 seam；`install --auto` 直接改写多个代理配置（高影响），快照**未见**备份/回滚/解绑实现 | `README:25-30`；`f2` |
| 会话事件/计划任务 | 无；每日 release check 由 Go 二进制内部执行（`DEJA_OFFLINE=1` 关） | `README:16`；`a6` |

### 5. 存储与格式

| 项 | 内容 | 证据 |
|---|---|---|
| 主事实源 | **各代理已落盘的会话日志**（53 个代理，含 Claude Code/Codex/Cursor/OpenClaw/Gemini CLI/opencode/Cline/Copilot CLI/Roo/Kilo/aider/Goose/Qwen/Kimi/Antigravity/Grok Build/pi/omp/DeepSeek Harness/Hermes/Kiro/Reasonix/Zed 等）；不新建捕获管道、不要求先录制 | `README:14,25-27`；`d1` |
| 本地索引 | 安装时（约 10s）索引历史；示例 13.6s 索引 19,195 sessions；索引格式/位置/是否增量/是否压缩**未知** | `README:17,25-27` |
| 仓库记忆 | `.deja/memory.jsonl`；写入时脱敏；按内容排序；git `merge=union`；clone 即可共享；队友可用信任策略排除自动加载 | `README:51-53`；`a4`；`d4` |
| 信任策略 | `{"activations":{"auto":{"repo":false}}}`（JSON；**文件路径/文件名/完整 schema 未知**）；用于阻止 repo memory 进钩子 | `README:53` |
| 备份/保留 | 未见备份/保留/清理说明；repo memory 随 git 进入远端历史 | `README:53`；`f3` |
| 删除/遗忘 | 未见显式删除/遗忘命令；`restore`/`blame` 是代码恢复；`audit --secrets` 是扫描 | `README:14,20` |
| 跨进程/作用域 | 索引为本机；repo memory 为仓库级（team）；个人私密记忆不在 repo memory 设计目标内 | `README:51-53`；`d4` |

### 6. 检索与排序

| 项 | 内容 | 证据 |
|---|---|---|
| 引擎 | 无 LLM、无 embedding、无 API key；本地词法检索（确定性优先）；package 关键词含 `bm25`，README 未写算法 | `README:16,45-49`；`package.json` keywords；`d2` |
| 基准（README 宣称，未复核） | LongMemEval-S **97.2% R@5**、470 题 cleaned set **88.9% hit@1**；重复仓库任务 **58% fewer tokens**（53,558 vs 126,222；alternated 11-run 52,815 vs 103,443）；索引 19,195 sessions **13.6s**；in-process lookup **0.7–0.8ms**；覆盖 53 agents | `README:17,45-49` |
| 排序/召回上限/预算 | **未知**（top-k、分数门槛、去重、时间衰减、过滤、session 范围均未见）；只有 benchmark 与“lexical”声明 | `case` 边界段 |
| 降级/失败 | 无模型/嵌入→同义改写/跨语言/拼写差异会漏（README 未直接写，case 归因）；缺平台包→失败并给 go install；无降级回退实现 | `bin/deja`；`f1,f4` |
| 时间线/恢复 | 搜索界面可读会话、resume、在另一个代理继续；`restore`/`blame` 代码恢复；算法未知 | `README:14,28-30` |
| 跨代理 | 统一索引 53 个代理日志；格式适配器需长期维护；格式升级可能让历史缺块 | `README:14`；`d1`；`case` 风险段 |

### 7. 注入与可见面

| 项 | 内容 | 证据 |
|---|---|---|
| 模式 | **拉取（MCP recall）+ 有限推送（session-start 钩子）**；不是每轮注入 | `README:25-30`；`d5` |
| 首轮/每轮/压缩后 | session-start：支持该钩子的代理在会话开始召回；`--all` 不要钩子；其他代理仅 MCP 拉取；压缩后无专门注入（靠历史索引） | `README:25-30`；`d3` |
| 注入内容/位置 | **未知**；README 未说注入到 systemPrompt 还是消息、几条、是否带来源/时间/文件引用 | `README:25-30` |
| 去重/来源标记 | **未知**；MCP 返回结构未知 | — |
| 未调用回退 | 若模型不调 MCP 且代理不支持/未开钩子→无召回；仅靠 CLI 手工搜；`install --auto` 默认尽量开钩子 | `README:25-30` |
| 外部记忆提示/guide | 无“guide”文档；仓库记忆与 handoff 是独立结构化机制 | `README:51-55` |

### 8. 写入、信任与审批

| 项 | 内容 | 证据 |
|---|---|---|
| 显式写 | `repo add <id>`（写 `.deja/memory.jsonl`）；`handoff --to`（跨代理交接）；`install`（写代理配置）；`sync ssh`/`update`（同步/更新） | `README:14-16,51-55`；`a5` |
| 自动捕获 | **无捕获步骤**；直接读已有日志（“no model and no capture step”） | `README:14`；`d1` |
| 候选/核实/审批 | repo memory 有 `repo candidates` → `repo add <id>` 两步（人工挑选）；无审批门/预算；handoff 直接写目标；install 直接改配置 | `README:51-55`；`d5` |
| 去重/合并/冲突 | repo memory 写时脱敏、排序、`merge=union` 降低并行分支冲突；去重/冲突解决细节未知 | `README:51-53`；`d4` |
| 外部库信任 | 仓库记忆默认可加载，但 trust policy 可 `activations.auto.repo=false`；clone 即共享（先审阅）；写时脱敏 | `README:51-53` |
| 审计/脱敏 | `audit --secrets` 扫泄漏/过期 key；repo 写时脱敏；读取历史日志可能摄入敏感信息（查询结果、仓库记忆随 git 推送）；`f3` | `README:20,51-53` |
| 失败方向 | 缺平台包→`exit 1` + go install 提示；`install --auto` 配置改写高影响且无回滚；离线时发布检查需 `DEJA_OFFLINE=1`；无模型→确定性命中 | `bin/deja`；`f1,f2,f5` |
| 审批缺口 | 无写审批；repo memory 进入 git 历史；历史日志读取权限=本机用户权限；`install --auto` 改写多代理配置 | `case` 风险段 |

### 9. 生命周期

| 项 | 内容 | 证据 |
|---|---|---|
| 衰减/重要度/配额 | **未见**；索引随新会话增长；无配额/衰减说明 | 已读 3 文件 |
| 归档/清理/删除 | **未见**显式清理/归档/删除记忆命令；`restore`/`blame` 是代码恢复；仓库记忆靠 git 历史 | `README:14,51-53` |
| 反思/整理 | 无；handoff 由当前会话整理成结构化字段；repo candidates 由用户挑选 | `README:51-55`；`d5` |
| 会话生命周期 | 读代理 session 日志；`handoff` 把活跃会话状态交给另一代理；`resume`/`continue` 在搜索界面；无 DSH session/event 集成 | `README:28-30,55` |
| 更新/同步 | `deja update`、`deja sync ssh` 主动联网；每日发布检查（`DEJA_OFFLINE=1` 关） | `README:16`；`a6` |
| 跨代理切换 | 任务中切工具：`deja handoff --to <agent>` 传 goal/decisions/touched files/passed checks/open work | `README:55`；`a5` |

### 10. 配置 / 默认值 / 模式

| 项 | 内容 | 证据 |
|---|---|---|
| 环境变量 | `DEJA_OFFLINE=1` 关闭每日发布检查；无其它已证变量 | `README:16`；`a6` |
| 信任策略 | `{"activations":{"auto":{"repo":false}}}` 关闭 repo memory 自动激活；文件路径/其它键未知 | `README:53` |
| 安装模式 | `--auto`（MCP + session-start 钩子，默认更自动）；`--all`（仅 MCP）；无参 `install` 行为未写 | `README:25-30`；`d5` |
| 配置项/默认值 | 无 config 文件/字段表可见；除上述外均未知 | `case` 边界段 |
| 网络模式 | 默认：仅主动命令与每日检查；`DEJA_OFFLINE=1` 全离线 | `README:16` |

### 11. 导入 / 导出 / 迁移 / 交接

| 项 | 内容 | 证据 |
|---|---|---|
| 存量导入 | **零捕获迁移**：直接读取并索引已有日志（19,195 sessions 示例），安装即满 | `README:14-17,25-27`；`d1` |
| 仓库记忆 | `.deja/memory.jsonl`；`repo candidates`/`repo add <id>`；脱敏、排序、`merge=union`；clone 即得；trust policy 可排除 | `README:51-53`；`a4`；`d4` |
| 交接 | `deja handoff --to <agent>`（或 MCP）：goal/decisions/touched files/passed checks/open work | `README:55`；`a5` |
| Claude 导入/导出 | **未见**；不读 Claude 专有格式的说明（53 代理日志解析是其泛化导入）；无 export 命令 | 已读 3 文件 |
| 备份/迁移 | 未见备份/恢复记忆命令；`restore`/`blame` 针对被覆盖代码；索引重建靠重新扫描（`install`） | `README:14`；`case` 风险段 |
| 跨代理/仓库 | 53 代理历史统一索引；repo memory 随 git 分发；`sync ssh`；`update` | `README:14-16,51-53` |

### 12. 可观测 / 审计

| 项 | 内容 | 证据 |
|---|---|---|
| 审计/扫描 | `deja audit --secrets` 扫描本地日志过期/泄漏 key | `README:20,57` |
| 统计/指标 | 无面板/统计/健康检查；benchmark 数字来自 README；`restore`/`blame` 提供代码来源追踪 | `README:14,17,45-49` |
| 索引可观测 | `install`/`index` 时间；`0.7–0.8ms` lookup；无更多 | `README:17` |
| 日志 | 无日志/健康端点说明；失败时启动器打印错误到 stderr 并 exit 1 | `bin/deja` |

### 13. 明确未知 / 证据不足 / 本快照没看到

1. **MCP 工具清单**：工具名、数量、参数 schema、读/写、是否含 `recall`/`handoff` 之外的工具，全部未知（envelope 已标）。
2. **session-start 钩子**：各代理如何注入（系统提示/消息/工具）；是否每会话一次；格式；是否带来源/时间；失败/超时/重试；`--auto` 具体改了哪些文件、如何发现代理、如何回滚，全部未知。
3. **索引与检索**：索引位置/格式/大小/增量；是否 BM25（仅 package 关键词）；top-k、分数阈值、时间衰减、去重、过滤、跨代理权重、排序；`excludeSessionKey` 之类能力未知。
4. **`restore`/`blame`**：恢复对象（被覆盖代码）、数据源、哈希/快照机制、命令参数、误恢复风险，全部未知。
5. **`handoff` 实现**：字段如何生成（模型？启发式？）；写到哪（文件？目标代理配置/session？）；MCP 参数；失败回退；字段 schema。
6. **仓库记忆**：trust policy 文件路径/完整键；`repo candidates` 候选来源与规则；脱敏算法；排序规则；`merge=union` 是 `.gitattributes` 还是写入约定；写入是否需审批；如何撤销；`repo add <id>` 的 id 语义。
7. **`install --auto`**：改写的代理配置清单/格式；是否保留备份；部分失败回滚；如何检测已安装代理；`--all` 差异；是否支持 Windows（包有 win 二进制，但 README 未说明）。
8. **`audit --secrets`**：检测规则（entropy/前缀/过期）、输出格式、是否脱敏/退出码。
9. **`update`/`sync ssh`**：更新源（npm/GitHub?）、版本校验、`sync` 目标/协议/冲突；每日发布检查地址/频率/隐私。
10. **`DEJA_OFFLINE=1` 之外**的配置/环境变量、缓存/索引目录、日志位置。
11. **代理数量口径**：53 vs 52 vs 具名 23；实际支持的矩阵由外部 docs 维护，本快照不可核。
12. **性能数字**：97.2% R@5、88.9% hit@1、58% tokens、13.6s/19,195、0.7–0.8ms 均只来自 README，未复核。
13. **写入工具/权限**：MCP 是否有写工具（会不会暴露 `repo add`/`handoff` 之外的写）未知；是否可删除/覆盖仓库记忆未知。
14. **DSH 具体接入**：README 只把 DeepSeek Harness 列为 53 代理之一；DSH 侧的 MCP 配置路径/钩子支持/限制未知；本插件**没有** DSH 原生插件 manifest。
15. **快照外上游文档**：README 外（guide/harness matrix/benchmarks/team/restore 细节）未收录；若汇总有 supplement，应标注来源与是否已读，不能当作本快照已证。

### 14. 功能候选（可开关方法/能力）

1. **零捕获迁移：直接索引存量会话日志**（安装即满）
2. **53 代理日志统一索引**（格式适配器长期维护）
3. **薄 Node 启动器 + 6 平台原生二进制**（缺包提示 `go install` + exit 1）
4. **stdio MCP 统一接入**（任意 MCP 客户端一条配置）
5. **session-start recall 钩子**（`--auto` 开启；`--all` 仅 MCP）
6. **`install --auto` 自动发现/改写多代理配置**（高影响、无回滚）
7. **CLI 默认搜索界面**（读会话/resume/在另一代理继续）
8. **结构化 handoff**（goal/decisions/touched files/passed checks/open work）
9. **仓库记忆 `.deja/memory.jsonl` + git 分发**
10. **写时脱敏 + 排序 + `merge=union`**
11. **repo candidates → repo add 两步人工挑选**
12. **trust policy `activations.auto.repo=false`**（阻止 repo 记忆自动进钩子）
13. **`audit --secrets` 日志密钥/过期扫描**
14. **`restore` / `blame` 代码恢复与来源追踪**
15. **`update` / `sync ssh` 主动更新/同步**
16. **每日发布检查 + `DEJA_OFFLINE=1` 离线开关**
17. **无模型/无嵌入的确定性词法检索**（可离线、无 key）
18. **benchmark 驱动的 token/召回指标叙事**（58% tokens、97.2% R@5）

---

## 4. F — dsh-fish-memory（会话/工作区级“会淡忘”的记忆）

### 1. 范围与角色（含 envelope 对账）

- **角色**：primary memory；“会话级”（可选“工作区级”）长期记忆，带时间、证据门槛、时间衰减、事实键、旧档案导入/提炼；明确不做自动删除、不做语义检索、不做跨会话共享（默认；1.4.5 起可切“按工作区”共用库）。`README:14-24,146-164,248-253`；`a1,a2`；`d5,d6`。
- **源码可见性：full（15 个文件）**。已读 `lib/index.js`（7664 行，主体）、`lib/client.js`（4446 行，抽读）、`lib/生成档案.js`（573）、`lib/selfupdate.mjs`（298）、`lib/准入.mjs`、`lib/hostdeps.mjs`、`lib/store-merge.mjs`、`lib/atomic-file.mjs`、`README`、`CHANGELOG`（近版）、`package.json`、`cordis.patch.yml`、`lib/词典-来源.txt`/`词典.txt`/`词频.txt`（体量核对）。`LICENSE` 未在快照（README 称 Yuuyuko-uu 插件许可 1.0，非 OSI）。
- **envelope 对账**：

| envelope 项 | 声称 | 实读 | 结论 |
|---|---|---|---|
| tools | 1（remember） | `grep defineTool(` = 1（`index.js#L3930`）；无其它模型工具 | ✅ 1/1；工具全局注册 + 按 agent 补挂 |
| write_methods | 1（remember；设置页手动编辑与导入另计） | 模型写=1；**管理 API 写路由 ≥15**（add/delete/edit/import/apply/import/undo/merge-workspace/duplicates/merge/copy-to/backfill-dates/backfill-stable/names/global/mode/toggle/policy/refine/refine/undo/refine/retry/wash-keys/wash-keys/undo/gen-save…） | ⚠ 只算模型面会严重低估写面；“另计”掩盖了管理写 |
| commands | 0 | 无 `commands.register`；**33 条 `mroute` HTTP 路由 + 2 条 selfupdate 路由**（`/update`、`/install`） | ✅ commands 0；HTTP 面 35 条被漏 |
| storage | 每会话一个 JSON：`$DSH_HOME/fish-memory/<session>.json`；备份 `fish-memory-backup`；配置 `fish-memory-config.json` | 默认 session 模式确实每会话一个；**1.4.5 起有 `模式:'workspace'`**：同工作区会话共用 `ws_<工作区目录名>.json`；另有 `.bak`/`.corrupt-*`/`销毁前/`/`diag.log` | ⚠ 差异：漏“按工作区共用库”、分支继承、copy-to、merge-workspace |
| retrieval | 中文词表分词 + 库内稀有度证据量 C；门槛过滤后按鲜活度/重要度/情绪/时间排序；最多 6 条/800 字 | 主干一致；另有 `queryGate`、说话稀有度、扩词/正文价、三级安全垫、去重、分档条数、长期事实门+factCap、重复窗口、短句补上文、没命中沿用、时间词×1.3、整句强证据 0.85、差一点补 1 条 | ⚠ 不完整（见 §6） |
| network | 默认无出站；检查更新访问 GitHub raw/jsDelivr/npm；提炼/扩词复用宿主 llm | 一致；具体：3 源取最大、TTL 6h、超时 8s、安装走宿主 `pluginManager.installBundle`；**自动扩词也会调模型** | ✅ 但 README“不点提炼/扩词就不调用模型”与源码冲突（见 §13） |
| credentials | none（无独立 key） | 一致；复用宿主 `ctx.llm`，不读 key；无独立凭据存储 | ✅ |
| defaults | 半衰期 30 天、门槛 0.3、maxItems 6、maxChars 800、dailyQuota 8、repeatWindow 15 轮 | `DEFAULT_POLICY` **17 项**（另含 4 权重、情绪半衰期 7、rarityK 0.8、queryGate 0.8、unknownActivation 0.5、补上文 0、没命中沿用上一条 1、factCap 1） | ⚠ 只列了 6/17 |

- 版本：`dsh-fish-memory@1.6.7`（与 case pin 一致）；`engines: node>=22, dsh>=0.2.1-rc.2`；README“实测 1.3.1 ↔ DSH 0.2.1-rc.3（2026-10-26）”**明显滞后**于 1.6.7；`dsh.client` platform web / inject slots / external react；`main: lib/index.js`、`exports .`、`./client`、`./cordis.patch.yml`、`./package.json`。
- 文件体量：`词典.txt` 919,833B（约 900KB），`词频.txt` 199,541B；合计约 1.12MB（README 说“约 900KB”只算词典）。`cordis.patch.yml` 仅 `- insert: [{id: memory, name: dsh-fish-memory}]`。

### 2. 模型工具

| 名称 | 类型 | 作用与关键行为 | 证据 |
|---|---|---|---|
| `remember` | 写 | `text`（必填；一条只装一件事）、`importance`（0–1，默认 0.5；1=stable_profile，否则 event）、`tags`（≤6，trim/非空）、`supersedes`（可选；旧条大意/原文片段或 id；中英文键 `supersedes`/`取代` 都收）、`fact_key`（可选；`对象.方面`；中英文键 `fact_key`/`事实键` 都收）。流程：会话 id 缺失→拒绝；会话关闭（`isEnabled=false`）→`{ok:false,message:'这个会话的记忆是关着的…'}`；人称规范化（用户称呼→第三人称 `ta/他/她`，模型自称→「我」）；日配额 `dailyQuota`（按 `createdAt` 当天计数）→满则拒；精确/包含近似去重→**强化**不新增（`A'=A+0.2(1-A)`、`activationAnchor=now`、`reinforceCount++`、`lastReinforcedDay`）；`imp>=1→stable_profile`；本地自动作废：与旧条词像度≥0.85 且长度比≥0.8→旧条标 `已被取代`；显式 `supersedes` 按 id/文本包含/词像度≥0.5 找目标→作废；`fact_key` 归一化后收敛（`按键收敛`：同键只留最新，旧条作废）；新条字段 `at/createdAt=now`、`emotion:null`、`source:'她自己记的'`、`related` 留空；保存+冲注入缓存；**后台自动扩词**（`自动扩词(ctx,sid,2)`，不 await，`.catch` 防崩）；返回 `{ok,message}`；`render` 成功→`✓`、失败→`✗ message`。 | `index.js#L3929-4178`；`L4035-4175`；`a7`；`d4` |
| 无其它工具 | — | 无删除/编辑/查询/统计工具；删除/编辑只给设置页（`/delete`、`/edit`）；`remember` 不支持列出/搜索 | `index.js#L6109-6110,6280`；`README:248-253` |

- 注册面：插件级全局注册（`ctx.tools.register`）+ 按 agent 再注册一份（同名覆盖，避免新会话工具表缺失）；全局注册遇“已注册/已存在”重名→记 `全局放弃` 并停止重试，按会话那份照旧；`globalOn=false` 时摘掉全局工具；按会话注册随会话挂载/卸载。`index.js#L4953-5115`；`CHANGELOG 1.6.2`。
- 会话关闭时工具仍可见（全局），调用 `remember` 返回明确拒绝（不假打勾）。`README:150-154`；`index.js#L4019-4024`。
- **无 commands**；模型不能删除/编辑/合并/导入/清洗。

### 3. 命令 / CLI / HTTP / 面板

**34 条 HTTP 路由（33 条 `/dsh-fish-memory/*` + 2 条 selfupdate；全部先过准入）**：

| 路径 | 方法/参数要点 | 作用 | 证据 |
|---|---|---|---|
| `/dsh-fish-memory/page` | GET | 返回内嵌 HTML 设置页（`MEMORY_PAGE`） | `index.js#L5259-5263` |
| `/list` | GET | `buildMemoryList`：sessions（id/title/工作区/ownerName/selfName/pronoun/selfPronoun/enabled/live/parent/count/memories/traces/lastTrace/deleted/importBatches）、policy、spec、defaults、version、userPronoun、selfPronoun、`模式`、`工作区们`、`ghosts`、`工具` 状态 | `L5265-5279`；`L4286-4454` |
| `/add` | POST `{session,text,at?,importance?,tags?}` | 设置页手动加；人称规范化；同文本已存在→409；`source:'手动添加'`；`related:[]`；**不受会话开关限制** | `L5281-5339` |
| `/global` | POST `{on}` | 总开关；开→立即 `同步工具`+tick；关→摘全局工具+卸所有挂载 | `L5341-5370` |
| `/mode` | GET 只报当前；POST `{模式:'session'\|'workspace'}` | 切“按会话/按工作区”；切换**不搬记忆**（只换读写库） | `L5372-5402` |
| `/merge-workspace` | POST `{工作区?, 含归档?, 试算?}` | 把同工作区多会话记忆并入库（默认 `试算=true` 只报数）；正文去重、取较早时间、id 冲突换新、source 加 `｜合并`；写 `ws_<工作区>`；先备份；旧库保留 | `L5404-5489`；`L398-441` |
| `/toggle` | POST `{session,on}` | 单会话开关；关→立即卸注入/工具；开→立即 `tick()` 挂 | `L5491-5522` |
| `/backfill-dates` | POST `{session}` | 给无 `at` 条目从正文抠日期补 `at`（不覆盖已有；年份猜的标 `atGuessed`）；写前备份 | `L5524-5571` |
| `/backfill-stable` | POST `{session,...}` | 调模型逐条判“该不该一直记得”→设 `stable_profile`；判过打 `stableChecked`；写前备份 | `L5573-5735` |
| `/names` | POST `{session?,userPronoun?,archiveDir?,selfPronoun?,selfName?,ownerName?,userNames?,notNames?}` | 设人称/自称/档案目录/名字；把该会话已有记忆按新称呼洗一遍；会话级或全局 | `L5737-5775`（续至 6005） |
| `/names/scan` | POST `{session,dir}` | 扫档案自动找用户称呼候选；`notNames` 可排除 | `L6332-6367` |
| `/duplicates` | POST `{session}` | 用词像度找库内重复组：`真重复`（≥0.85，可一键合） / `汇总+明细`（0.75–0.85，默认不勾） | `L6005-6037`；`L3347-3350,3460` |
| `/duplicates/merge` | POST `{session,组...}` | 服务端**再验相似度**才合并；不像的不收；合并结果收进 deleted（`合并掉的`）可整批找回 | `L6039-6107` |
| `/delete` | POST `{session,id?,action,ids?}` | `delete`（软删进 deleted）、`restore`、`restorebatch`（可 `只找回合并掉的:true` 一键撤合并）、`unsupersede`（摘“已被取代”）、`purge`、`purgeall`、`batchdelete`、`purgebatch`；`purge*` 真销毁前 `销毁前另存`；批量删/恢复/清空前备份；最多 2000 ids | `L6109-6278` |
| `/edit` | POST `{session,id,text,importance?,related?}` | 改正文（人称规范化；`source:'她改过的'`；变化则旧 trace 标 invalidated）、重要度、检索词（`related`,`relatedBy:'手动'`）；仅设置页 | `L6280-6330` |
| `/import/scan` | POST `{session,dir?}` | 扫旧档案（`.md/.markdown/.mdown/.mkd/.txt/.text/.log/.rst/.org`；子目录 2 层；跳过 node_modules/.git/.svn/.dsh/备份/backup）；拆候选（`解析档案`）；不落库；说明 0 条原因 | `L6369-6454`；`L1243-1299` |
| `/import/apply` | POST `{session,items[]}` | 落库：精确去重、`deleted` 不复活、近似去重（像度≥0.9；新更长→补全旧条，否则跳过）；每批 `importBatch`；`source:'档案导入：file 第 N 行'`；返回 `added/重复/近似/删过/补全` | `L6456-6561` |
| `/import/undo` | POST `{session,batch}` | 把该批导入收进 deleted（`撤销原因:'导入撤销'`），不是销毁 | `L6563-6602` |
| `/dirs` | POST/GET? `{dir}` | 列子文件夹，供选择档案目录 | `L6604-6642` |
| `/models` | GET | 用 `ctx.llm.listProviders()`/`listModels()` 列出可用模型（可选，用于提炼/生成档案） | `L6644-6712` |
| `/gen-sessions` | GET/POST | 列可生成档案的会话（文件夹实际存在、非归档、非子代理、话数>0）；附诊断（文件夹里/DSH 名单/隐藏/归档/空壳） | `L6714-6801` |
| `/gen-plan` | POST `{sids}` | 备料并按天切批（每批≤8000 字）；估 token；只读 | `L6803-6836`；`生成档案.js#L492-532` |
| `/gen-run` | POST `{sids,批号,已记?,provider?,model?,session?}` | **调模型**（maxTokens 8000）生成一批档案条目；返回 `条目/模型/进度` | `L6838-6888` |
| `/gen-save` | POST `{条目,来源?,存到?}` | 存为 markdown 档案（目录自动补 `生成的档案.md`；已存在先 `.bak-时间戳` 备份）；返回路径/条数/去重数/预览 | `L6890-6940`；`生成档案.js#L549-573` |
| `/refine` | POST `{session,每批?}` | 对“档案导入且未提炼”的条目调模型改写成第一人称记忆（补检索词/日期/重要度/事实键）；失败重试≤3 次后标 `refinedSkip`；`refine/undo`/`refine/retry` 可退 | `L6942-7103` |
| `/refine/undo` | POST `{session,id}` 或 `{session,all:true}` | 退回提炼前原文（`textBefore`），重新变为待提炼 | `L7308-7342` |
| `/refine/retry` | POST `{session,...}` | 把“跳过且未改写”的放回队列 | `L7344-7377` |
| `/wash-keys` | POST `{session,每批?,干跑?}` | 给无事实键的活条目调模型补 `事实键`；干跑不写；把已有键一并给模型避免造同义键；写前另存；`键来源:'清洗补键'`；万能键/流水键排除 | `L7105-7258` |
| `/wash-keys/undo` | POST `{session}` | 整份撤回本轮补的键、恢复本轮作废；只摘自动补的（手工键不动） | `L7260-7306` |
| `/copy-to` | POST `{session,to}` | 把记忆复制/并入另一会话（并入而非覆盖；同文本跳过）；用于新对话测试 | `L7379-7440` |
| `/llm-check` | POST `{session?}` | 诊断宿主模型是否可用 | `L7442-7459` |
| `/expand` | POST `{session,每批?}` | 给无 `related` 的条目调模型批量扩检索词；返回改了/剩余/模型 | `L7461-7523` |
| `/policy` | POST `{...patch, pin?, reset?}` | 改全局 policy 并**写回所有记忆库**（遍历 `fish-memory/*.json`）；`reset:true` 回默认；权重自动凑 100%；返回 saved/notes/改动数 | `L7525-7590` |
| selfupdate `/dsh-fish-memory/update` | GET `?refresh=1` | 三源检查更新（GitHub raw/jsDelivr/npm 取最大）；6h 缓存；返回 current/latest/hasUpdate/ahead/from/devCopy/canInstall/error | `selfupdate.mjs#L95-150,260-275` |
| selfupdate `/dsh-fish-memory/install` | POST | 一键更新：从 profile 依赖取同源 spec（github/git/https）→ `ctx.reflect.get('pluginManager').installBundle`；开发副本（`link:`/不在 node_modules）不装；返回 ok/error/可能需重启 | `selfupdate.mjs#L150-235,276-294` |

- **准入（所有管理路由 + selfupdate 都过）**：`建准入(ctx)`：`ctx.get('connection')` 缺失/`requestRejection` 抛错→503；`requestRejection(req)` 401/403→透传；`sec-fetch-site: cross-site`→403；`Origin` 非 `dsh-app:`/`http(s)://127.0.0.1|localhost|[::1]`→403；返回 JSON 错误（`authentication_required`/`management_unavailable`/`management_forbidden`）。`lib/准入.mjs`；`index.js#L5219-5240`；`a13`。
- **面板/设置页**：① DSH 客户端插件（`package.json#dsh.client`：web / inject slots / external react；`client.js` 4,446 行）经 `slots` 挂“设置 → 鱼的记忆”：检查更新/一键更新、记忆列表（按日期排/只看有日期）、搜索、展开全部、召回 trace（最近一次召回：选中/落选/原因）、预算/参数三组旋钮（权重/时间/门槛）、人称、事实键、清洗补键、重复合并、旧档案导入（扫描/勾选/导入/导入批次撤销/提炼/扩词/退回）、从会话生成档案、按会话/按工作区切换+合并预览、逐会话开关/总开关、删除/编辑/批量恢复/彻底清理、复制到会话、模型选择。② 内嵌独立页 `/dsh-fish-memory/page`（`MEMORY_PAGE`，原生 HTML/JS，走同一 `/list` 等 API；较简版）。③ 无 CLI、无 DSH 命令。
- **方法说明**：除 `/mode`（GET 只读/POST 写）与 selfupdate `/install`（仅 POST）外，其余 handler 未强制 HTTP 方法；表内方法为前端调用方式。**无** `/api/*` 路径（全 `/dsh-fish-memory/*`）；无 SSE/WebSocket；无 MCP。

### 4. 宿主接缝

| 接缝 | 触发/时机 | 行为与顺序 | 证据 |
|---|---|---|---|
| `inject` | 加载 | `["systemPrompt","agents","timer","tools","sessions","sessionTitle","llm"]`；`webServer` **不进**硬依赖，用 `ctx.inject(['webServer'])` 按需挂；`workspaceRegistry`/`connection`/`agentDefaultModel`/`pluginManager` 走 `ctx.get`/`reflect.get` 可选读取 | `index.js#L36-39,5218-5226,5252-5256`；`README:45` |
| 工具注册（全局） | 启动 + 每次 `tick` | `ctx.tools.register(makeRememberTool(ctx))`；总开关关→卸；重名→记录并停止重试；按会话再注册一份兜底 | `L4944-5011,5097-5115`；`d4` |
| `tick` + `agent/created` | 每 0.5s + 新 agent 事件 | `ctx.effect(() => ctx.interval(tick,500))`；`tick`=`同步工具`+遍历 `ctx.agents.list()` 调 `挂一个`；`agent/created` 立即挂（不依赖 list） | `L5121-5165` |
| `挂一个(agent)` | 挂载/重挂 | 取 sid；归档→卸；子代理→卸；分支继承（每 sid 查一次）；`isEnabled=false`→卸；同 agent 实例已挂→跳过；实例变→卸旧重挂；`mountFor` + 按 agent 注册 remember；记录 `{sid,agent,off,工具off}` | `L5030-5119` |
| `agent/inbox/inserted` | 用户/插件消息入会话 | 取最后一条“人说的话”为 `lastText`；非人话来源跳过；`记一句话(sid,txt)` 喂“说话稀有度”尺子；用于本轮 query 与轮次计数 | `L4592-4609`；`L2406-2447` |
| `agent/turn-stopping` | 一轮收尾 | 从 `session.snapshotEvents()` 找最后 `assistant/message` 文本；对 trace 中 `status==='assembled'` 条目做 `用上了(reply,text)` 猜测（词重合≥2 且≥1/3）→ `status='consumed'`；仅“像是用上了” | `L4611-4647`；`L3866-3875` |
| `agent.ctx.systemPrompt.section` | 每次组装（常驻） | `name:'memory-hint'`、`order:89990`、`interpolate:false`；文本提请模型“有值得长期记住的事直接调 remember”（含称呼/自称/不记琐事/不写今天昨天）；随会话挂载/卸载 | `L4649-4690`；`a8` |
| `agent.ctx.systemPrompt.context` | 每次请求装配（动态） | `name:'memory'`、`order:900`、`interpolate:false`；`text()`：取 query（`清掉注入上下文(选查询词(lastUserTextOf, lastText))`）→`补上文`（默认 0）→缓存键 `sid|query|最近用户消息前80字`（10 分钟 + 本轮写后失效）→`recall`→写 trace→`没命中沿用上一条`→`render`；返回注入文本；外层 try/catch 返 `''`（不阻断对话） | `L4692-4872`；`a9`；`d2` |
| `system-prompt/assemble` | 每次组装 | **只做诊断**：记录工具名单签名，判断 remember 是否在列；不改装配 | `L5177-5197` |
| `agent/created` | 新 agent | 立即 `挂一个(payload.agent)`（list 不可靠时兜底） | `L5155-5165` |
| `ctx.effect` / 卸载 | 插件卸载 | 卸所有挂载（含按 agent 工具）、卸全局工具；`mounted.clear()` | `L5166-5172` |
| `ctx.llm` | 仅辅助调用（扩词/提炼/洗键/补标/生成档案/润色人称） | `ctx.llm.stream({provider,model,system,messages,sessionId?,maxTokens,temperature:0.1})`；模型顺序：`llmModel` 配置 → 会话 `requestHeader().config` → `agent.options` → `agentDefaultModel.currentSelection()`；消息 `source:{kind:'plugin',plugin:'dsh-fish-memory'}`（见 §13 兼容风险） | `L1488-1565` |
| `ctx.sessions`/`ctx.sessionTitle` | 列表/标题 | `ctx.sessions.get(sid)` + `ctx.sessionTitle.get(s)` 取标题（不直接用于替换，需确认） | `L4181-4195,888-896` |
| `ctx.get('workspaceRegistry')` | 归档/已知会话 | `archivedSessionIds`（隐藏归档会话+卸注入）；`list()` 取已知会话防幽灵；读不到→兜底 `storages/workspace.json` 的 `global.archivedSessionIds`；都失败→“宁可多露” | `L4201-4273`；`L4252-4273` |
| `ctx.get('connection')` | 每个管理请求 | 准入判定；缺失/异常→503 | `lib/准入.mjs`；`L5219-5240` |
| `ctx.get('agentDefaultModel')` | 辅助调用模型兜底 | `currentSelection()` | `L1511-1518` |
| `ctx.reflect.get('pluginManager')` | 一键更新 | `installBundle`；异步装完由宿主决定重载 | `selfupdate.mjs#L185-235` |
| 无接缝 | — | 无 `agent/pre-step`；无 approval seam；无 `session/event`/turn-end 钩子；无 compaction 注入（压缩后靠历史/导入）；无命令；无 session 标题写入；无工具审批；无 schedule/定时任务（仅有 0.5s `ctx.interval` 挂载轮询） | 已读 |

### 5. 存储与格式

| 项 | 内容 | 证据 |
|---|---|---|
| 目录 | `CFG_DIR = $DSH_HOME \|\| ~/.dsh`；`fish-memory/`（库）、`fish-memory-backup/YYYY-MM-DD/`、`fish-memory-config.json`、`fish-memory-diag.log`；`fish-memory/销毁前/`（真销毁前整份，最多 20 份）；`<库>.json.bak`；`<库>.json.corrupt-<时间>` | `index.js#L41-44,296-309,541-577,579-602` |
| 库名 | `session` 模式：`<sid>`；`workspace` 模式：`ws_<工作区目录名>`；工作区目录名 = 会话目录 `sessions/<workspaceDir>/<sid>` 的中间层；算不出→退回 sid；目录名算法与 DSH `projectKey(cwd)` 逐字一致（分隔符压 `-`；非 `[A-Za-z0-9._-]` 写 `~`+4 位十六进制；去前导 `-`；截 251；包 `--`） | `L61-82,313-320,347-382,451-458`；`README:270-271`；`CHANGELOG 1.4.5` |
| 每库 JSON | `{version:2, purgeEpoch:'', policy:{17 项}, memories:[], traces:[], deleted:[]}`；老库无 `purgeEpoch` 视为初始代际 | `L478-483`；`L492-535` |
| 条目字段 | `text`、`at`（事情发生时间；无则 null）、`createdAt`、`importance`、`category`（`event`/`stable_profile`）、`emotion`（0–1 或 null）、`tags`（≤6）、`source`（`她自己记的`/`手动添加`/`档案导入：…`/`她改过的`/`分支继承`/`合并`）、`activation0`/`activationAnchor`/`reinforcedAt`/`lastReinforcedDay`/`reinforceCount`、`related`/`relatedAt`/`relatedBy`、`事实键`/`键来源`/`洗键过`、`已被取代{为什么,作废于}`、`refinedAt`/`refinedSkip`/`refineTries`/`refineFailed`/`textBefore`、`importBatch`/`importAt`、`合并掉的`/`批量删的`、`deletedAt`/`撤销原因`、`editedAt`、`stableChecked`、`atGuessed`、`id` | `L4077-4151`；`L4372-4401`；`L560-571` |
| traces | `{at,session,query(≤200),gate(信息量),gateLimit,picked:[id],rows:[{id,C,P,omission,timeHit,status:null\|'assembled'\|'consumed'\|'invalidated'}]}`；`rows` 只存按 P 排前 24；同轮同 query 3 秒内→覆盖上一条；全库最多 100 条（`slice(-100)`）；写入是辅助（I/O 失败不掩盖已读快照） | `L4800-4834`；`L686-697`；`L3877-3890` |
| deleted | 软删条目集合（含 `deletedAt`、`合并掉的`/`批量删的`、`撤销原因`）；**不入召回**；可 restore；`purge*` 真销毁 | `L6109-6278`；`L3562` |
| 事实源/派生 | JSON 文件为唯一事实源；trace 是派生日志；policy 全局+每库（priority `DEFAULT ← global ← 库`）；无索引/无 DB；`/list` 实时拼装 | `L465-476`；`L4286-4454` |
| 写路径保护 | `saveStore`：先读盘→`合并库(盘,写)` 按 id 合并（更新时间取 `editedAt/relatedAt/reinforcedAt/deletedAt/createdAt` 最大者；删除优先；仅 `restoreIds` 可撤销删除；traces 按 `at|query前80` 合并，留最近 100）；`raw` 选项用于真销毁（不合并）；`purgeEpoch` 不一致→拒绝旧任务；损坏时旧任务拒绝写并 `.corrupt-*` 备份；原子写（同目录 `.tmp`→`fsync`→`rename`，0600）；`writeFileAtomicSync` | `lib/store-merge.mjs`；`index.js#L639-711`；`lib/atomic-file.mjs` |
| 损坏恢复 | `loadStore` 遇损坏 JSON：建空白快照 + 新 `purgeEpoch` + `corruptIncidents` 记录；`corruptSnapshots` 仅该对象可恢复；保存时字节对账（坏文件变了→拒写）；`backupCorruptStore` 保留原件 | `index.js#L483-540,660-690`；`a11,a12` |
| 备份 | 每次记忆指纹变化才备：① `<库>.json.bak`（最近一次改动前）；② 每天一份（当天最早）在 `fish-memory-backup/<date>/`，保留 14 天；③ 真销毁前 `销毁前/` 带毫秒时间戳，保留 20 份；生成档案覆盖前 `.bak-时间戳`；损坏 `.corrupt-*` | `L553-637`；`a2` |
| 配置存储 | `fish-memory-config.json`；读取容忍 UTF-8 BOM、UTF-16LE/BE（PowerShell 陷阱）；写回普通 `writeFileSync`（非原子）；损坏/读不了→`{}` + diag；`switchMigrated` 一次性迁移；`globals`：`全局开关`、`模式`、`policy`、`sessions`（map）、`enabled`（旧白名单）、`selfNames`/`ownerNames`/`pronouns`/`selfPronouns`（按会话/工作区键）、`userPronoun`、`selfPronoun`、`archiveDir`、`userNames`、`notNames`、`llmModel` | `L718-752,754-848,881-952,1300-1320,1488-1495` |
| 跨进程/作用域 | 无跨进程锁；`saveStore` 合并缓解旧快照覆盖（同进程/跨进程仍非事务）；同 `$DSH_HOME` 多进程最后写胜；session 模式按会话隔离；workspace 模式同工作区共享；branch 继承/`copy-to` 显式跨会话；`workspaceRegistry` 归档只隐藏不删除 | `lib/store-merge.mjs`；`L398-441`；`L4944-4990`；`L7379-7440` |
| 迁移 | 库 `version:2`；`migrateSwitch` 把老“白名单/存过记忆”会话搬到新 `sessions`；配置项改名/换单位自动换算（README 称；未逐项核）；无 DB schema 迁移 | `L852-872`；`README:130-144` |

### 6. 检索与排序

| 项 | 内容 | 证据 |
|---|---|---|
| 分词 | 通用中文词表 `词典.txt`（jieba `dict.txt.small` 词条；~900KB）+ `词频.txt`（词→频）；`切词`（最长匹配、去停用词、归一化 NFKC/小写、搭配表拆半个词、专名补窗 2–4 单字）；`tokenize` 用于相似度；单字默认不当线索（整句只剩单字例外） | `index.js#L2511-2890`；`README:20,273-275,285-287` |
| 证据量 C | `s=Σ 稀有度(df,k) × 说话稀有度(k) × 价`；`C=s/(s+rarityK)`（`rarityK` 默认 0.8）；`稀有度`=log 型平滑、按库内 df；`说话稀有度` 来自在本会话历史里“她自己怎么说”（n≥20 才生效）；`价`：扩词整词 1 / 干净碎片 0.8 / 只在正文 0.6；整句原话（query≥6 字且命中）C≥0.85；**不除以问句长度** | `L2617-2655,2893-2990,3212-3250,3262-3270`；`a5`；`d1` |
| 查询门 | `queryGate`（默认 0.8）：`问句信息量`=按说话稀有度算“这句话有没有信息”；<门槛→直接不翻记忆，trace 记 `gate:{信息量,门槛,挡了:true}`；0=关 | `L3134-3159,3580-3590`；`a5` |
| 候选词 | 先按库内 df 稀有门（`max(3, 库条数*1%)`）筛线索，再过通用中文频门（`算线索`=通用稀有≥0.4）；三级安全垫：过两门→只过通用门→全部；整句只剩单字例外 | `L2617-2645,3609-3652`；`L1.5.9` 注 |
| 打分 P | `P = C × (0.55 + 0.25*A + 0.15*I + 0.05*E)`（四权重合计 100%，可调）；`A=鲜活度`：`H=baseHalfLifeDays*(1+2I)`，`A=A0*2^(-days/H)`；`stable_profile`→`unknownActivation`；没写时间→锚 `activationAnchor`→`at`→`createdAt`→`importAt`（从记下那天开始淡）；`E=emotion*2^(-days/emotionHalfLifeDays)`；时间词（`TIME_CUES`）命中→`P×1.3`（只提排序，不改 C）；`stable_profile` 不衰减 | `L3167-3303`；`a6`；`d3` |
| 门槛 | **门槛只卡 C**（默认 0.3），不卡 P：`C<=0`→`hard_gate`，`C<threshold`→`below_threshold`；`stable_profile` 另过“事实门”：只按原句（不借补上文）比，≥2 个不同实词且≥1 个罕见词；或仅 1 个且该词 df=0（专名）；否则 `fact_unmatched` | `L3656-3711`；`d3`；`CHANGELOG 1.6.3` |
| 排序 | `比召回`：C（保留 3 位）降序 → 命中词数 `hitN` 降序 → 命中词总长 `hitLen` 降序 → P 降序 | `L3490-3502`；`CHANGELOG 1.6.2` |
| 补/去重/名额 | 全落选→从 `C≥0.75*threshold` 的 `below_threshold` 中补 1 条（标 `差一点`）；`repeatWindow`（默认 15 轮；按“用户新消息”计轮，防同一轮多次 text() 耗窗口）→`repeat`；按词像度≥0.8 去重→`duplicate`；分档条数：最高事件 C≥0.6→maxItems、≥0.5→4、≥0.4→3、否则 1；`factCap`（默认 1）长期事实占剩位（不额外加位）；未入选标 `weak`/`fact_cap`；按字数收（`maxChars` 800）→`budget` | `L3712-3856`；`L3464-3488` |
| 注入缓存/一轮一次 | 键 `sid|query|lastText前80`，10 分钟；`冲注入缓存` 在本轮写（remember/手动加/删）后失效；同一次请求多遍 `text()` 复用；同轮同 query 3 秒内 trace 覆盖；每用户消息算一轮（`记一轮`） | `L4705-4778,4805-4831,3515-3548` |
| 时间词/时间显示 | `TIME_CUES` 多段（如“今天/昨天/上周/去年”等）→P×1.3；`render` 用 `relTime`：今天/昨天/前天/N 天前（mmdd）/mmdd（N 天前）/跨年 `去年 mmdd` 或 `YYYY-mmdd（N 年前）`/`mmdd（N 个月前）`；无时间不写时间；`stable_profile` 写 `- 一直：` | `L3150-3158,2482-2508,3891-3911` |
| 失败/降级 | 无语义召回；同义改写/未共享词→漏；query 为空→不召回/不写 trace/不注入；`recall` 被门挡→空；模型扩词失败→用正文词；bad JSON/读取异常→尽量空返回；库损坏→空白快照+拒绝旧写；`remember` 失败给明确 `message` | `L2242-2260,3580-3590,4868-4870`；`f1,f3`；`README:262-264` |
| 预算/上限 | `maxItems` 6、`maxChars` 800、`factCap` 1、`repeatWindow` 15、`dailyQuota` 8；`maxItems` 1–12、`maxChars` 200–3000、`dailyQuota` 1–30、`repeatWindow` 0–40、`factCap` 0–5；trace 每库 100；注入 trace rows 24 | `L143-201,3770-3856`；`L4800-4831` |

### 7. 注入与可见面

| 项 | 内容 | 证据 |
|---|---|---|
| 模式 | **推送 + 拉取**：常驻 hint（section 89990）+ 动态召回 context（order 900）；无工具查询（只有 remember 写；列表/搜索在设置页）；无 MCP | `a8,a9`；`L4692-4704` |
| 常驻提示 | `memory-hint`：`systemPrompt.section`，`order:89990`（排在 DSH 工具说明/persona 之后），`interpolate:false`；只提醒“值得长期记住的事直接调 remember”，含称呼/自称/不记琐事/不写今天昨天；不注入具体记忆 | `L4649-4690` |
| 动态召回 | `systemPrompt.context`，`order:900`（在沙箱/审批/子代理 110/115/120 之后），`interpolate:false`；**只注入本轮命中的条目**；文本头 `【你记得的事】` + 说明（有时间按时间说、不知道就说不知道、别编）+ 每行 `- <relTime>：<text>` / `- 一直：<text>` / 无时间只 `- <text>`；注入前再换一次人称（`normalizePerson`） | `L4692-4730,4855-4856,3891-3911` |
| 触发/查询词 | 请求装配时求值；query 优先 `agent/inbox/inserted` 的 `lastText`，会话最后 user 消息仅兜底；`清掉注入上下文` 剥掉运行时元信息/自己的提醒块/方括号来源头（保留正文）；`补上文`（默认 0）让 <6 字短句拼前 3 句；同 query 缓存；一轮一次 | `L2190-2260,2329-2343,4732-4778` |
| 注入缓存/空轮 | 缓存键 `sid|query|lastText`；10 分钟；本轮写后强制重算；没命中且 `没命中沿用上一条=1`（默认）→返回上次注入文本（刻意与上轮逐字相同，避免宿主 runtime-context 整块重发）；否则空串 | `L4835-4867`；`L176`；`CHANGELOG 1.6.5` |
| 可见范围 | 只读当前会话库（session 模式）或当前工作区库（workspace 模式）；`isEnabled=false` 不挂载→无注入；归档会话不挂载；子代理不挂载；分支会话继承母库（仅当自身空库） | `L4578-4590,5030-5119`；`L4944-4990` |
| 去重/来源标记 | 召回内按词像度去重（≥0.8）；事实/事件分池；无“来源标签/引用 id”；文本只带时间显示与人称；无“不可信”声明（有“别编/不知道就说不知道”防幻觉） | `L3781-3807,3891-3911`；`L4692-4735` |
| 未调用回退 | 模型不调 remember 则无新记忆（除非设置页手加/导入）；本轮 0 命中则按“沿用上一条”或空；`remember` 被会话开关拒时明确 `✗` | `L4019-4024,4007-4012`；`L4835-4854` |
| 外部记忆提示/guide | 无独立 guide 文件；提示在 `memory-hint` 与工具 description；README 面向用户的说明 | `L4664-4687`；`README` |

### 8. 写入、信任与审批

| 项 | 内容 | 证据 |
|---|---|---|
| 显式写 | 模型：`remember`；设置页：`/add`（手动加，绕会话开关）、`/edit`（正文/重要度/检索词）、`/delete`（软删/恢复/撤销取代/彻底清/批量）、`/import/apply`（旧档案）、`/refine`（改写）、`/expand`（扩词）、`/wash-keys`（补事实键）、`/backfill-dates`、`/backfill-stable`、`/copy-to`、`/merge-workspace`、`/duplicates/merge`、`/gen-save`（写档案文件） | `index.js#L5281-5339,6109-6330,6456-6561,6942-7103,7105-7258,7461-7523,7379-7440,5404-5489,6039-6107,6890-6940` |
| 自动捕获 | **无每轮自动提炼**；只有 `remember`（模型主动）+ `remember` 后后台自动扩词（LLM）；旧档案导入是显式；压缩不自动触发（无 `session/event` 监听）；`agent/turn-stopping` 只更新 trace 状态 | `L4163-4168,4611-4647`；`README:148-162` |
| 候选-核实/审批门 | **无审批门**；模型可直接 `remember`（受会话开关+日配额+去重+预算约束）；设置页是“最高权限”（关着也能加/删/改）；`/delete` 软删可恢复，`purge*` 真销毁前另存；无候选审核（旧档案导入先 scan 候选→人工勾选→apply；repo 无） | `index.js#L5281-5286,6109-6278,6369-6456`；`README:146-164` |
| 配额/去重/合并/替代/冲突 | 日配额 `dailyQuota`（仅 `remember`，按 createdAt 当天）；`remember` 去重→强化不新增；本地近似（像度≥0.85+长度比≥0.8）自动标旧条“已被取代”；显式 `supersedes`（id/文本包含/像度≥0.5）作废；`fact_key` 同键收敛（新条入后再收敛，只留最新；旧条留、可 `unsupersede`）；导入精确去重+近似≥0.9（新更长→补全旧条）；`/duplicates/merge` 服务端再验；`/copy-to` 并入去重；`/merge-workspace` 按正文去重+取早时间+id 冲突换新；无并发锁/事务（`saveStore` 合并）；冲突：同 id 取更新时间更晚；删除优先；`restoreIds` 唯一恢复 | `index.js#L4035-4160,3370-3463,639-711,6039-6107,6456-6561,7379-7440,398-441`；`lib/store-merge.mjs`；`d6` |
| 预算/上限 | 日配额 8（1–30）；单条 `tags`≤6；`related` 手动≤12；导入/删除批次最多 2000 ids；`maxItems`/`maxChars` 只约束注入；无库总量上限（只增不减） | `L4035-4040,4145,6323,6159,6238,1322-1326`；`README:160-162` |
| 外部库信任 | 仅本地旧档案（纯文本）+ 会话日志（生成档案）；不接外部记忆库/MCP；LLM 走宿主；无 API key；设置页管理接口失败即拒绝（防本机任意网页删记忆/触发安装）；`gen-save` 可写任意路径（需用户填） | `index.js#L6369-6454,6890-6940,5219-5240`；`lib/准入.mjs`；`README:248-253` |
| 失败方向 | 召回/注入最外层 try/catch→`''`（不阻断对话）；`remember` 失败给明确 `✗`；日配额满→拒绝；会话开关关→拒绝；`/add` 重复→409；`/edit` 空→拒绝；`purge` 真销毁前另存；坏库拒绝旧任务写；管理接口判不了→503 拒绝；模型调用失败→错误信息/重试上限（提炼 3 次）；`没解析出来` 明确返回；`diag.log` 记录 | `index.js#L4868-4870,4007-4024,5315-5317,6297-6300,660-670,5219-5240`；`lib/准入.mjs`；`f4` |
| 审批缺口 | 模型可直接写（无审批）；设置页**无审批但鉴权**；`remember` 可被提示注入/误用写入；无密钥扫描；`/gen-run`、`/refine`、`/wash-keys`、`/backfill-stable`、自动扩词均会消耗宿主模型额度；`/gen-save` 可覆盖任意文件（先备份同路径 `.bak-时间戳`） | `index.js#L6890-6940,7105-7150`；`README:30-33,186-188` |

### 9. 生命周期

| 项 | 内容 | 证据 |
|---|---|---|
| 衰减/重要度 | `importance` 0–1：1=stable_profile（不淡）、0.5=默认；`A` 按 `H=baseHalfLife*(1+2I)` 指数衰减；情绪按 7 天半衰期；没写时间从记下那天开始；`reinforce` 提升 A（提到=更牢）；`stable_profile` 不衰减；**只降权不删除** | `L3167-3303`；`README:18,223-244`；`d6` |
| 归档/清理/删除/遗忘 | 不自动删除；软删进 `deleted`（可恢复/批量恢复/撤销取代）；`purge`/`purgeall`/`purgebatch` 真销毁前 `销毁前另存`（最近 20 份）；DSH 归档会话→隐藏+不注入（不删库）；`ghosts` 隐藏已不存在会话；`/delete` 的 `merge` 批次可一键找回；`/import/undo` 收进 deleted；`/refine/undo` 回原文；`/wash-keys/undo` 摘自动键；`unsupersede` 恢复 | `L4201-4241,6109-6278,6563-6602,7260-7306,7308-7342`；`a11,a12`；`d6` |
| 配额/整理 | 日配额 8；`repeatWindow` 15；`factCap` 1；`maxItems` 6/`maxChars` 800；`/duplicates` 查重合并；`/merge-workspace` 合并；`/copy-to`；`/refine`/`/expand`/`/wash-keys`/`/backfill-*` 批量整理（可撤销）；无自动定期整理 | `L143-201,6005-6107,6714-6940`；`README:160-162,176-190,230-244` |
| 反思/提炼 | 旧档案导入后可 `/refine` 调模型改写（第一人称、检索词、日期、重要度、事实键），失败重试≤3 后标 `refinedSkip`；`/expand` 补检索词；`/wash-keys` 补事实键；`/backfill-stable` 判长期事实；无自动反思 | `L6942-7103,7461-7523,7105-7258,5573-5735` |
| 分支/复制 | 分支会话（`parentSession`，非子代理）且母库有记忆、自身空→复制母库（traces 清空；source 加 `｜分支继承`；继承开关）；`/copy-to` 并入另一会话（不覆盖） | `L4900-4942,7379-7440`；`README:57` 未写，属源码新增 |
| 会话生命周期 | agent 挂载/卸载随会话；`agent/created`+0.5s tick 重挂；归档/子代理/关闭会话卸载；`purgeEpoch` 隔离旧任务；`switchMigrated` 迁移旧开关 | `L4592-4614,5030-5172,852-872`；`a11` |
| 迁移/版本 | 库 `version:2`；配置兼容 BOM/UTF-16；配置项换算（README 称）；无跨版本库迁移脚本 | `L478-483,718-732`；`README:130-144` |

### 10. 配置 / 默认值 / 模式

**A. `DEFAULT_POLICY`（17 项；`POLICY_SPEC` 17 行，可调范围如下；全局+每库；`/policy` 写全局并回写所有库）**：

| 组 | 键 | 默认 | 范围 | 说明 |
|---|---|---|---|---|
| 权重 | `baselineWeight` | 0.55 | 0.5–0.6 | 基础权重 |
| | `activationWeight` | 0.25 | 0.2–0.3 | 鲜活度权重 |
| | `importanceWeight` | 0.15 | 0.1–0.2 | 重要度权重 |
| | `emotionWeight` | 0.05 | 0.0–0.1 | 情绪权重；四项合计必须 100%，`fitWeights` 自动调平（pin 当前项） |
| 时间 | `baseHalfLifeDays` | 30 | 15–60 | 普通半衰期 |
| | `emotionHalfLifeDays` | 7 | 3.5–14 | 情绪半衰期 |
| 门槛 | `threshold` | 0.3 | 0.1–0.8 | **只卡 C** 的证据门槛 |
| | `maxItems` | 6 | 1–12 | 一次最多注入条数 |
| | `maxChars` | 800 | 200–3000 | 注入字数上限 |
| | `dailyQuota` | 8 | 1–30 | 每天最多记几条 |
| | `rarityK` | 0.8 | 0.3–6 | 稀有度饱和点（C=s/(s+K)） |
| | `queryGate` | 0.8 | 0–2 | 问句信息量门槛；0=关 |
| | `repeatWindow` | 15 | 0–40 | 同条记忆几轮内不重复；0=关 |
| | `factCap` | 1 | 0–5 | 长期事实每轮最多几条；0=不给 |
| | `补上文` | 0 | 0–1 | 短句拼前文（<6 字）；0=关 |
| | `没命中沿用上一条` | 1 | 0–1 | 0 命中时沿用上次注入文本；1=开 |
| | `unknownActivation` | 0.5 | 0–1 | 没写时间的鲜活度档位（只影响排序） |

- 另：`autoExpand`（`false` 可关自动扩词；旧代码读 `data.policy.autoExpand`，**不在 `POLICY_SPEC`**、设置页不可见、`fitPolicy` 会保留未在 spec 的字段）；`DEFAULT_POLICY` 中无 `autoExpand` 默认（默认=允许）。
- 权重/范围越界：`fitPolicy` 先夹到范围，再凑 100%，返回 `notes`（“已调平/只允许…”）；`/policy` 返回 notes。

**B. `fish-memory-config.json` 字段（观察到的键）**：

| 键 | 默认/语义 | 证据 |
|---|---|---|
| `全局开关` | 默认 `true`（1.3.4 起；`false`=全关） | `L754-777` |
| `模式` | `'session'`（默认）/`'workspace'`；切换不搬库 | `L779-788,5372-5402` |
| `policy` | 全局 17 项参数；与每库 policy 合并（`DEFAULT ← global ← 库`） | `L461-476,7525-7590` |
| `sessions` | `{sid: bool}` 会话开关；缺省=开；旧 `enabled` 白名单迁移 | `L812-848,852-872` |
| `enabled` | 旧白名单（迁移用） | `L821-836` |
| `switchMigrated` | 迁移标记 | `L852-872` |
| `selfNames`/`ownerNames`/`pronouns`/`selfPronouns` | 会话/工作区键 → 名字/称呼/人称/自称（工作区模式按 `ws_…`） | `L880-952,5737-5775` |
| `userPronoun` | 默认 `ta`（她/他/ta） | `L909-914` |
| `selfPronoun` | 默认 `我` | `L916-922` |
| `archiveDir` | 默认 `''`（设置页选） | `L1300-1306` |
| `userNames` | 默认 `[]`；导入时换称呼 | `L1308-1314` |
| `notNames` | 默认 `[]`；排除“不是名字” | `L1316-1321` |
| `llmModel` | `{provider,model}`；空=用会话/agent/默认模型 | `L1488-1495` |

**C. 环境变量**：`DSH_HOME`（默认 `~/.dsh`；库/配置/备份/日志/会话目录）；`DSH_HOST_MODULES`（hostdeps 首选宿主 `@deepseek-ai` 模块根）；`APPDATA`/`HOME`（hostdeps 探测）；`ELECTRON_RUN_AS_NODE`（仅外部验证脚本）。`L41`；`lib/hostdeps.mjs#L31-57`。
**D. 模式**：总开关 `全局开关`；每会话 `sessions[sid]`；`session` vs `workspace` 归类；`session` 默认；`autoExpand`；`policy` 全局/库；模型选择 `llmModel`；`archiveDir`；语言仅中文 UI/提示（无语言开关）。
**E. 设置页/配置写**：`/policy` 写配置+所有库（`saveStore`）；`/global`、`/mode`、`/toggle`、`/names` 写配置；`/add`、`/delete`、`/edit`、`/import/apply`、`/refine`、`/wash-keys` 等写库；`/gen-save` 写档案；`/install` 走宿主；无 Config Schema/无 Cordis config（`apply(ctx)` 无 config 参数）；`cordis.patch.yml` 仅 id/name。

### 11. 导入 / 导出 / 迁移 / 交接

| 项 | 内容 | 证据 |
|---|---|---|
| 旧档案导入（scan→apply） | 扫描纯文本 `.md/.markdown/.mdown/.mkd/.txt/.text/.log/.rst/.org`，向下 2 层，跳过 `node_modules/.git/.svn/.dsh/备份/backup`；`解析档案` 拆候选（行/小节；`猜重要度`；抠日期；剥代码块/表格/引用；太短/大段不拆）；返回候选 `{key,file,line,section,text,改后,importance,at}`；0 候选给原因；不落库 | `index.js#L6369-6454,1243-1299`；`README:176-190,266-267` |
| 导入落库 | `/import/apply`：每批 `importBatch`；`deleted` 不复活；精确重复跳过；近似（像度≥0.9）→新更长补全旧条/否则跳过；新条 `source:'档案导入：file 第 N 行'`；返回 `added/重复/近似/删过/补全`；`/import/undo` 按 batch 收进 deleted（可再恢复） | `L6456-6602` |
| 提炼/扩词/补键 | `/refine` 调模型改写（第一人称、检索词、日期、重要度、事实键；同时给“想不起”跳过；`最多试=3`）；`/expand` 补 `related`；`/wash-keys` 补事实键（干跑/已有关键/万能键/流水键）；均分批、可停、可撤销/重试 | `L6942-7103,7461-7523,7105-7306,7308-7377`；`README:180-188,230-244` |
| 从会话生成档案 | `/gen-sessions`（列会话）→`/gen-plan`（按天切批≤8000 字、估 token）→`/gen-run`（调模型 maxTokens 8000）→`/gen-save`（写 markdown 档案，默认 `$DSH_HOME/生成的档案.md`，可选路径；目录自动补名；覆盖前 `.bak-时间戳`）；生成后可再走旧档案导入 | `L6714-6940`；`生成档案.js`；`CHANGELOG 1.3.6` |
| 分支/复制 | 分支会话自动继承母库（仅空库；traces 清空；`source｜分支继承`）；`/copy-to` 并入目标会话（不覆盖、去重）；无 handoff/跨代理协议 | `L4900-4942,7379-7440` |
| 导出/备份 | **无显式导出命令**；备份是 `.bak`+每日 14 天+销毁前 20 份；`/gen-save` 导出的是 markdown 档案（由会话生成），不是记忆库 JSON；记忆库 JSON 可直接复制（纯文本） | `L553-637,6890-6940`；`README:269-271` |
| 迁移 | 库 `version:2`；配置 BOM/UTF-16 兼容；`switchMigrated` 旧开关搬家；README 称配置项改名/单位自动换算（未逐项核）；无导入旧版记忆库格式的专门入口 | `L478-483,718-732,852-872`；`README:130-144` |
| 交接/仓库记忆 | 无 handoff、无 repo memory；跨会话靠 branch/`copy-to`/workspace 模式；无 Claude 导入导出 | 已读 |

### 12. 可观测 / 审计

| 项 | 内容 | 证据 |
|---|---|---|
| 召回 trace | 每库 `traces`（≤100）：`at/session/query(≤200)/gate/gateLimit/picked/rows(≤24){id,C,P,omission,timeHit,status}`；设置页“最近一次召回”展示选/落选/原因；`omission`：`hard_gate`/`below_threshold`/`fact_unmatched`/`repeat`/`duplicate`/`weak`/`fact_cap`/`budget`（及 `差一点` 无 omission）；`status`：`assembled`→`consumed`/`invalidated`；`用上了` 是猜测 | `L4800-4834,3866-3890,4372-4405`；`a9`；`README:24,172` |
| 设置页数据 | `/list` 返回 sessions、count、memories（含 `activation` 鲜活度百分比、`freshKind` fact/dated/recorded/unknown、`已被取代`、`事实键`、`洗键过`、`键来源`、`textBefore`、`stableChecked`、`refined`/`refinedSkip`、`related`）、traces、deleted、importBatches、工作区、ghosts、工具状态、spec/defaults/version/pronouns | `L4286-4454`；`L5265-5279` |
| 回归/诊断 | `diag()` 写 `$DSH_HOME/fish-memory-diag.log`（>1MB 轮转 `.1`）；记录：挂载/卸载、query 指纹、注入条数/截断 400 字、trace 缺失、remember 强化、自动扩词、导入/补键/清理、归并/合并、模型错误、准入拒绝等；`/list` 暴露 `工具` 状态；`/llm-check` 诊断模型 | `L295-309,4756-4762,4857-4862`；`L7442-7459`；`L5269-5272` |
| 健康/统计 | 无 health/metrics 端点；`/list` 提供条目数/工作区/版本/开关；`工具状态`（ok/重名/关着）；`/llm-check`；无读取计数/token 用量统计；模型调用记录在 diag（`ms/provider/model`） | `L4286-4427,7442-7459` |
| 审计 | 无独立审计表/审计日志；trace 是召回日志；删除/改/合并/清理/彻底销毁有 `diag` 记录；真销毁前另存可回溯；无“谁改的”审计（除 `source`/`relatedBy`/`editedAt`） | `L541-577,6109-6278`；`L556-571` |
| 面板指标 | 设置页：鲜活度/重要度显示、最近召回表、重复组统计、导入批次、合并预览、版本号；`/page` 简版 | `client.js`；`L4286-4454`；`L4458+` |

### 13. 明确未知 / 证据不足 / 本快照没看到

1. **README 与源码冲突（重要）**：README 称“提炼/扩词这两步会调用模型；不点它们就不会调用”（`README:30-33`），但源码 `remember` 成功后**自动** `后台排队(自动扩词(ctx,sid,2))`（`L4163-4168`），且每轮无命中且未过 queryGate 时有 60 秒节流的自动扩词（`L4784-4799`）；`backfill-stable` 也调模型。README 也未反映 1.4.5 工作区模式、`/copy-to`、分支继承、生成档案、查重合并、`/wash-keys`、`/backfill-*` 等大量新增功能（README 实测版本仍写 1.3.1）。
2. **README 与源码冲突（存储）**：README 说“一个会话一个文件”；源码支持 `模式:'workspace'` 同工作区共用库，且有 `/mode`、`/merge-workspace`、`/copy-to`、分支继承；case 的失败项“换一个会话就记不得…跨会话没有共享层”只适用于默认 session 模式。
3. **README 与源码冲突（删除/恢复）**：README “不会把删掉的东西弄回来”（指导入不复活）；源码有软删→恢复/批量恢复、`unsupersede`、导入批次撤销，只是“再导一次档案不会复活已删条目”；需在汇总时区分“自动/导入复活”与“手动找回”。
4. **模型调用时机**：`remember` 后自动扩词、空召回自动扩词、`/backfill-stable`、`/refine`、`/wash-keys`、`/gen-run`、`/expand`、`/llm-check` 都会调宿主模型；README 只把“提炼/扩词”说成显式；成本/隐私面需按源码口径。
5. **辅助消息 source**：`问模型` 构造 `source:{kind:'plugin',plugin:'dsh-fish-memory'}`（`L1530-1534`）；memos 案例注记 DSH V4 对 `source.kind:"plugin"` 有拒绝/退役（见 M 部分）；本插件是否在目标 DSH 版本上受影响**未验证**，属潜在兼容风险。
6. **`agent/inbox/inserted` / `agent/turn-stopping` / `system-prompt/assemble` 的宿主行为**：事件字段/触发时机来自源码注释与调用；未读宿主实现；`agent/inbox/inserted` 是否包含工具/插件消息、`不是人说的话` 来源名单是否完整，均未证。
7. **`workspaceRegistry`**：`archivedSessionIds` 被注释为“没写进公开方法表但运行时确实有”；`list()` 的可用性、`storages/workspace.json` 结构、`ghosts` 判断均为经验代码，未在快照宿主验证；`/gen-sessions` 已从“DSH 名单硬筛”改为“文件夹实际存在”，两处口径不同。
8. **工作区目录名算法**：注释称与 DSH `projectKey(cwd)` 逐字一致，本快照无法对照 DSH 实现；若不一致会同工作区分裂（高风险点）。
9. **`fitPolicy`/`POLICY_SPEC` 与旧库**：`autoExpand` 不在 spec；README 称旧配置改名/换单位自动换算，但未见换算表；`/policy` 遍历所有 `.json` 会写回 `ws_*` 库与普通会话库（可能把工作区库 policy 也改）。
10. **`/names` 路由完整字段**：5737-6005 仅抽读前段（userPronoun/archiveDir/selfPronoun/ownerName/selfName/userNames/notNames 等）；具体字段校验/旧记忆洗称呼细节未逐行核。
11. **`/refine` 6 列解析**：`解析提炼` 含正文/检索词/日期/重要度/事实键等（“第六格”）；本文件未逐条对齐格式；模型输出容错细节未核。
12. **`/gen-*`**：`生成档案.js` 只读前 90 行与导出函数清单；`切批/拼输入/解析条目/出档案` 的细节（去重、时间、章节）未逐行核；`gen-run` 的 `已记` 防重复机制仅见调用。
13. **`/delete` 与 `raw`/`purgeEpoch` 的并发边界**：`销毁前另存` 最多 20 份、`saveStore` 合并逻辑复杂；未跑并发/损坏/恢复测试；`corruptIncidents` 的模块级状态在跨进程/HMR 下的行为未知。
14. **`/duplicates` 阈值与分组**：`重复门槛=0.75`、`真重复门槛=0.85`、`召回重复门槛=0.8`；`查重` 服务端再验相似度使用哪个阈值/分组算法未逐行核（6039-6107）。
15. **面板细节**：`client.js` 4,446 行仅抽读标签/流程；设置页全部控件、确认框、批量撤销/恢复、分页、`画全部` 等交互未逐项核；`/page` 内嵌 HTML 与 `client.js` 是两套 UI。
16. **`/dsh-fish-memory/wash-keys` 等路由缩进**：源码 7105 起无缩进（样式异常），不影响语义；未跑。
17. **无自动删除/无自动跨会话共享**：README 明确不自动删；源码无定时清理（除备份/日志轮转）；`deleted` 可无限增长；无配额上限（只增）。
18. **许可证**：`LICENSE` 未在快照；README 称 Yuuyuko-uu 插件许可 1.0（非 OSI，再分发需署名/非原创声明）；本文件不复制许可全文。
19. **`/install` 依赖**：`pluginManager.installBundle` 的宿主契约、profile 依赖取 spec 的路径（遍历所有 profiles 找首个 github/git/https 依赖）未在宿主验证；开发副本判定 `!/node_modules/`；可能装错 profile。
20. **未运行**：所有路由、模型调用、召回、导入/提炼/清洗/合并/撤销、自更新、权限准入；所有为静态归纳。

### 14. 功能候选（可开关方法/能力）

1. **每会话/每工作区一份纯文本 JSON 记忆**（可切 `模式`；`ws_…` 共用库）
2. **工作区归并（`/merge-workspace` 试算→执行）+ 分支继承（`parentSession`）+ `/copy-to` 并入**
3. **单工具写入 `remember`（一条一事；importance/tags/supersedes/fact_key）**
4. **日配额（默认 8 条/天）**
5. **重复→强化而非新增、相似旧条自动“已被取代”**（`A'=A+0.2(1-A)`；像度≥0.85+长度比≥0.8；可撤销）
6. **事实键同键只留最新 + 显式 `supersedes`**（`对象.方面`；清洗补键/撤销；显式取代按 id/文本/像度≥0.5）
7. **中文词表分词 + 库内稀有度证据量 C + 说话稀有度 + 问句信息量门**（不按问句长度归一；“在吗”不翻库；需 ≥20 句样本）
8. **证据门槛只卡 C + 鲜活度/重要度/情绪只排序**（可调旋钮；不误伤该想起的）
9. **时间衰减**（基础 30 天/情绪 7 天；重要度拉长半衰期；长期事实不淡；无时间从记下日算；时间词只加权排序）
10. **扩词/检索词加权 + 三级线索安全垫 + 单字不当线索 + 专名窗口**（整词 1 / 碎片 0.8 / 正文 0.6；remember 后自动扩词）
11. **长期事实单独事实门 + factCap 名额**（只按原句比；≥2 实词+≥1 罕见词或单点专名；默认 1 条）
12. **召回去重 + 分档条数（不硬凑 6 条）+ `maxChars` 预算**
13. **重复窗口 `repeatWindow`（15 轮内不重复注入）**
14. **没命中沿用上一条（保宿主 runtime-context 前缀/少追加）+ 短句补上文开关（默认关）**
15. **常驻 hint（section 89990）+ 动态 context（order 900）双通道**（动态内容不进 system prompt）
16. **召回 trace：选/落选/原因/是否像用上**（“最近一次召回”；`omission` 8 类）
17. **旧档案扫描→人工勾选→导入（精确/近似去重、补全、批次撤销）+ 提炼（可退/重试）**
18. **从会话生成档案（列会话→切批→模型→存 md→再导入）+ 清洗补键 + 补日期/补标 + 查重合并**（干跑/整份撤销/服务端再验）
19. **软删/恢复/批量恢复/撤销取代/彻底清理（销毁前另存）+ 备份（`.bak`/每日 14 天/销毁前 20 份）+ 损坏保护（空白快照+purgeEpoch+字节对账）**
20. **失败即拒绝准入 + 写前按 id 合并（旧快照不吞新记忆；删除优先；restoreIds 才恢复）+ 三源更新/一键安装 + 失败方向（注入失败不阻断对话）**

---

## 5. 本组最容易被漏掉的接口/功能 top 5

1. **memos：写入根本不在模型工具里**——0 写工具、0 命令；唯一自动写是 `turn/end` 的每会话串行后台队列（`prepareTurn` 关系/意图/episode + `onTurnEnd` 捕获/摘要/嵌入 + `recordToolOutcome`），且 `session/flush` 刻意不是屏障；`memos_skill_get` 是唯一带 use/trial 副作用的“读”工具；外部真正可写/可读的是 **Viewer HTTP/SSE API**（`POST /api/v1/import`、`/api/v1/embeddings/rebuild`、`/api/system`、`/api/config`、`/api/retrieval/preview`、`/api/hub/*`、`/events` 等），不是 DSH 命令/设置。另外 `source` 代码是 `{kind:"plugin:memos-local-memory",form:"recall"}` 而非文档写的 `plugin/memos-local-memory/recall`；检索描述（FTS+RRF+MMR）来自 openclaw 旧 app，DSH 核心检索未在快照（`toolDrivenRetrieve` 是否含 Tier-1 两处冲突）。

2. **dsh-memento：只读 stdio MCP 被 envelope 漏计**——`dsh-memento-mcp` 暴露 `memory_search`/`memory_stats`（默认 20/硬钳 1000、readOnly、不 bump recall、NDJSON 无 Content-Length）；另有 **auto-capture 提案链**：`session/event` 监听 `compaction/summary`+`compaction/end`→只写 `proposals`（pending，≤8，2000 字，幂等）→`/memory proposals approve|dismiss` 才走写审批→下一个会话快照的 proposals 块；还有 `/memory export|import`、`--adapter`、3 个内置适配器（`mem0`/`hermes-memory-md`/`claude-code-memory-md`）、`seed`（`/memory import`/adapter 用，但不暴露为 tool action）、`memory_recall` 依赖可选 `sessionQuery`、`/memory audit` 的审计缺口提示、`auditRetentionDays`、`settings` 热更新与 `snapshotOrder` 重载、`memory/*` 事件“已声明未发出”。`/memory` 是 11 个动词不是 1 个“等”；`source_files` 42↔40、`network:egress`↔`network:none` 需标差异。

3. **dsh-fish-memory：README 漏掉 1.4.5 工作区模式与大量管理写面**——`模式:'workspace'` 让同工作区会话共用 `ws_<工作区目录名>.json`，配 `/mode`、`/merge-workspace`（试算→执行）、分支继承（`parentSession`）、`/copy-to`；`remember` 受会话开关/日配额/去重强化/自动取代/事实键收敛约束，且**自动扩词会调 LLM**；管理路由 **33 条 + 2 条 selfupdate** 全过失败即拒绝准入（`connection` 缺失/异常 503，跨站/非本机 Origin 403），包括 `/delete` 的软删/恢复/批量/彻底清理（销毁前另存）、`/duplicates`+`/duplicates/merge`、`/import/scan|apply|undo`、`/refine`（可退/重试）、`/wash-keys`（干跑/撤销）、`/backfill-dates`、`/backfill-stable`、`/gen-sessions|plan|run|save`、`/expand`、`/policy`、`/names`、`/copy-to`；观测面是每库 `traces`（选/落选/omission/是否像用上）+ `diag.log`（1MB 轮转）+ `.bak`/每日 14 天/销毁前 20 份 + 损坏字节对账/purgeEpoch。默认值实为 17 项不是 6 项。

4. **deja-vu：所有“名字/数量”都只有一个 README 来源，不要把推断写成事实**——可确认的是 CLI 动词（audit/install/handoff/repo/mcp/restore/blame/update/sync，`search` 只是默认行为）、`--auto`（MCP+session-start 钩子）vs `--all`（仅 MCP）、`.deja/memory.jsonl`（脱敏/排序/`merge=union`）、trust policy `activations.auto.repo=false`、handoff 五个字段、6 平台 optionalDependencies + `go install` 提示、`DEJA_OFFLINE=1`；**MCP 工具名/数量/schema、索引格式/位置、BM25、session-start 注入位置、restore/blame、install 回滚、audit --secrets 规则全部未知**。另：53 vs 52（package 写 47 more+5）与具名 23 的口径差异、BM25 只出现在 keywords、性能数字未复核，需在汇总表里标“README 宣称/本快照不可核”。

5. **“证据门槛/衰减/注入通道”的跨插件可比维度**：memos=固定 3s 硬截止 + RRF/MMR + 追加带 source 消息；memento=无衰减/无每轮注入，冻结快照 + 硬预算 + 审批门 + 审计链；deja=无 LLM/嵌入、无每轮注入（MCP/钩子）+ 仓库记忆；fish=证据 C + 半衰期/重要度/情绪 + 只注入命中条目 + `context` 通道 + 空轮沿用 + 事实键/取代。汇总时别把“记忆”统一成“每轮注入”：**memento/fish 的注入时机（会话首帧/命中时）与 memos 的每轮 pre-step、deja 的 MCP/钩子是四种不同接缝**；同时注意 fish 的 `context` 通道是“每轮变的内容”，而 memento 的 `section` 是“会话内冻结”，memos 的 pre-step 是“每轮追加消息”。


