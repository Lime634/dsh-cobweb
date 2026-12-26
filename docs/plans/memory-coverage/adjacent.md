# 相邻记忆提供者 7 案例：记忆相关功能与接口抽取（adjacent）

> 任务：task-28（inv-adj）。来源：`/home/lime/okf-lib/cases/` 下 7 个案例的 `case.md` 全读 + `assets/src` 源码/README 逐项核对（静态，未运行）。**只读来源**，本文件是唯一写入。
> 小节编号：各案例内 `§1–14` 指该案例的 14 项；跨案例小节用 `§G8–§G13`。
> 约定：`c-29e2ac9bad` 等 = `/home/lime/okf-lib/cases/<id>/`；`src/…` = 该案例 `assets/src/…`；`case Lx` = 该案例 `case.md` 行号；`aN` = case frontmatter anchors。标 **✓源码** 的是我回源核过的；标 **（案例）** 或 **（README）** 的是来源声称、未另行验证；**未知** = 本次快照/阅读范围内无证据。功能候选里「建议」是给统一套件的可选化提案，不是上游默认，也不能当上游结论。
> 映射基线：`plugin-case-distillation/FEATURE-UNITS-v1.md` 的 MEM-1..7 / PRJ-1..3/6 / SAFE-3 / CORE-*。本文件只抽**记忆相关**；纯项目/任务/看板/桌面/通道一行列在各案例末尾。

## 0. 一眼结论

| 案例 | 记忆角色（主映射） | 模型工具数 | 记忆通道 | 主存储 | 最特别的一点（不能当普通 MEM-2/6 处理） |
|---|---|---|---|---|---|
| c-29e2ac9bad DSH Dot | 项目陪伴/收件箱 PRJ-6 + 项目记忆 MEM-6（FEATURE-UNITS 次映射：ACC-4、PRJ-1/2）；本次观察另把个人活体记忆/陈旧归档视作 MEM-4/MEM-5 候选（原表未列） | 7（记忆集中在 `project_companion` 动作 + 个人偏好动作） | **拉**：项目记忆只走工具；**推**：首轮前插 `dot-living-memory` 信封（个人活体记忆，不是项目记忆） | 每授权项目根 `.dsh/dot-memory/memory.sqlite`；个人记忆在宿主 profile storage domain；另有 `.agent/memory/*.md` 只读来源 | 项目记忆/个人活体记忆**两套**；`userRequested`+来源角色；陈旧记忆归档建议；夜间 dreaming |
| c-38df0c7150 project-manager | 看板 PRJ-1/2 + 项目记忆 MEM-6；MEM-4/SAFE-3 次映射 | 6（记忆=`landfill`；`kb_manage` 是知识卡） | **推**：systemPrompt 129/130 + pre-step 按版本注入 STATE/[必读] 全文；**拉**：`landfill recall` | `~/.ai`：`projects/<p>/memory/designs/<slug>/STATE.md` + plans/notes/evidence；跨 CLI 共享；看板在 `$DSH_HOME/dsh-project-manager` | 唯一写通道 `ai-memory`（flock+sha256）+ 直写拦截 + 先读全才许写 + 防丢锚点；`memory.bak.md` 不是每次压缩备份（见 §G11） |
| c-4ddcb7ef75 project-memory | 项目文档/符号/经验记忆 MEM-1/2/3/6；PRJ-1/2 次映射 | 12（记忆=index_doc/index_repo/watch_repo/query_memory/remember/forget/save_lesson/pm_stats） | **推**：pre-step 追加 `[Memory Inject]` 消息（常驻任务卡+门控条目）；**拉**：query_memory；另有 `ctx.provide('projectMemory')` seam | `<root>/.dsh-project-memory/`（format.json + shards/bucket-*.json + tasks/binding/insights/watch/deleted/audit/shadow/vectors）；全局 `~/.config/dsh-project-memory/global.json` | 读时懒索引 `fs/observed`；内容哈希分片；path:line 出处；task→project→global 晋升/衰减/归档；审计+影子日志 |
| c-715802d389 causal-memory | 决策/因果记忆 MEM-7；MEM-2/3/SAFE-3 次映射 | 17（全部是记忆/因果工具） | 固定 systemPrompt 用法段（order 300）+ 17 工具；**不自动注入记忆正文** | 外部 Rust MCP 服务 + SQLite `~/.local/share/causal-memory/causal.db`（13 表） | 决策→结果类型化边、软替代、预测台账、反事实/干预、睡眠整合、HTTP 可观测/多租户；DB 在上下文外所以压缩碰不到 |
| c-7e1f6f50e9 dsh-memoir | 项目/全局记忆 MEM-1..6；MOD-3 次映射 | 3（memoir_record/update/read） | **推**：systemPrompt 段 order 150（规则+Hot Memory，按会话冻结）；**拉**：memoir_read/GUI；自动蒸馏提醒走 turn-stopping→followup | `$DSH_HOME/dsh-memoir.json`（JSON v4 单一事实源）+ `<项目>/PROJECT_MEMORY.md` 投影 + 快照目录；设置文件 v3 | 三通道（JSON/投影/Hot Memory）；按会话冻结+LRU+磁盘快照；写前相似候选必须显式 update/supersede/force；自动蒸馏 AND 门控 |
| c-9f06711b88 projects-mode | 项目模型/指令 PRJ-1 + 注入 MEM-4；MEM-6/CTX-2 次映射 | 0（无工具；全靠提示/消息/REST） | **推**：systemPrompt 指令段 order 300；pre-step 每步删除旧 `projects-mode/memory` 与 `projects-mode/brief` 再原位重插 | 单 JSON `~/.dsh/.dsh-projects.json` v4；会话数据在 `~/.dsh/sessions` | 指令常驻、记忆每步原位替换（熬过压缩）；自动简报从最近 6 会话标题+首条真人请求生成；最长前缀归属+optOut；loopback+Host+Origin |
| c-f47c539f0d dsh-projects | 项目协调/Worker PRJ-3 + 共享记忆 MEM-6；PRJ-1/2 次映射 | 8（记忆=projects_memory；projects_get/dispatch 碰索引） | **推**：worker prompt 只注入记忆章节索引 + 任务简报；coordinator 只给规则；**拉**：projects_memory read/search | `$DSH_HOME/projects/<id>/project.json` + `memory/<topic>.md` + 生成 `memory/MEMORY.md` + `memory/archive/` | 按主题多文件+索引；worker 直接 append（无逐条审批）；超预算整文件归档到 60%；单文件不拆；写路由 CSRF；协调者规则只对协调者 |

> **关键差异（与 MEM-1..7 合并时留神）**：① `dsh-projects`/`projects-mode` 的“记忆”是**项目指令/简报/索引**，不是工具可写的记忆库；② `project-manager` 的“记忆”是**跨 CLI 共享的 `~/.ai` 文档**；③ Dot 的**个人活体记忆**不是项目记忆；④ `causal-memory` 的 DB 是**MCP/HTTP 外部服务**；⑤ `project-memory` 的 task/insight 作用域与 `ctx.provide` seam 超出 MEM-1..7 的项目记忆范围。

### 0.1 envelope 对账（7 案；先看差异）

| 案例 | envelope 声称（tools/commands/storage/retrieval） | 源码/README 核对 | 偏差/备注 |
|---|---|---|---|
| Dot | 7 工具；1 命令 + 4 bin；多 storage domain + 每根 SQLite；工具读项目记忆 + 首轮 living memory 信封 | **符**：7 工具（6+`proactive_reclaim`）；`/companion` + 4 bin；每根 `.dsh/dot-memory/memory.sqlite`；首轮信封是**个人** `stage4Memory`（非项目记忆）；项目记忆不注入 | envelope 未提“个人记忆/手机 API/会话账本/陈旧归档”；**`living memory` 不是项目记忆**，别在 MEM-6 里把它当项目首轮注入 |
| project-manager | 6 工具；2 命令；看板 `$DSH_HOME`、记忆 `~/.ai`（STATE.md + plans/notes/evidence）；系统提示卡片档案+索引，STATE 全文按版本 pre-step | **符**：6 工具；`/landfill` `/recall`（steer 意图，非直接写）；`~/.ai/projects/<p>/memory/designs/<slug>/{STATE.md,plans,notes,evidence}`；129/130 + 版本注入 | storage 简写；未提知识卡（`kb_manage`/`kb/*.md`）、`ai-memory` 子命令、journal、`merge`、`skill`；`~/.ai/memory/` 还有全局骨架 |
| project-memory | 12 工具；1 命令；每项目 `.dsh-project-memory` + 全局 `global.json`；BM25 + 符号/引用 + 可选 leanvec | **符**：12 工具；`/tasks`；分片/`tasks`/`binding`/`insights`/`deleted`/`audit`/`shadow`；四层召回 + 可选向量重排 | envelope 未提 `projectMemory` seam、`/tasks insight`、审计/影子、`deleted.json`、rootNotice、global 晋升；`pm_stats` 不是 `memory_stats` |
| causal-memory | 17 工具；0 命令；SQLite 13 表；BM25+语义 RRF + 规则路由 + 实体多轮 | **符**：17 handler；0 DSH 命令；13 表/16 CREATE；路由/多轮；DSH 侧只提示+工具；`failOnStartupError` 默认 true | README 工具数 14/16/17 漂移；HTTP/metrics/debug、`sleep`、`resolve_updates`、预测台账、`recall_audit` 未在 envelope 展开；intervention 写台账**未逐行核** |
| memoir | 3 工具；0 命令；JSON v4 + `PROJECT_MEMORY.md` + 快照；BM25 + LRU | **符**：3 工具；0 命令；JSON v4 + 投影 + 快照；BM25；自动蒸馏 AND；`/api/dsh-memoir/*` | `global` 是**跨项目视图**（非独立桶）；`memoir_update`/GUI PATCH 不走候选治理；DELETE 硬删；快照无 TTL；有 repair 脚本/设置覆盖/诊断 |
| projects-mode | 0 工具；0 命令；单 JSON `~/.dsh/.dsh-projects.json`（v4）；指令 system prompt + 记忆 pre-step | **符**：0 工具；0 命令；v4（projects/assignments/optOut）；指令 order 300；memory/brief source 标记原位重插；自动简报 | README 架构仍写 v2（`optOut` 漏）；无硬上限（仅 token 估算）；无 CSRF token；读路由无鉴权、写靠 loopback+Host+Origin |
| dsh-projects | 8 工具；0 命令；`project.json` + 按主题 memory + archive + `memory.bak.md`；索引注入 worker | **部分符**：8 工具；0 命令；`project.json` + `memory/<topic>.md` + 生成 `MEMORY.md` + `memory/archive/`；worker 索引；`memory.bak.md` **仅 legacy 镜像**；README/case 的 `memory.md`/`memory-archive.md`/每次压缩备份**不成立** | **最大偏差**（见 §G11）；`search` 不搜 archive；读路由无 loopback/Host/Origin；worker append 无逐条审批；`projects_memory` + `projects_get` + `projects_dispatch` 才是记忆面 |

---

## 1. c-29e2ac9bad — DSH Dot（dsh-project-companion 0.44.2）

### 1. 角色与纳入范围（memory-relevant only；源可见性）
- 角色：项目陪伴/收件箱（PRJ-6）+ **项目记忆 MEM-6** + **个人活体记忆/首轮信封 MEM-4** + 记忆整理/陈旧归档 MEM-5 + 来源/写门 SAFE-3。
- 证据可见性：`case.md`、`src/index.js`、`src/src/project-memory.js`、`src/src/personal-profile.js`、`src/src/muse-intelligence.js`、`src/src/workbench-actions.js`、`src/src/guidance.js`、`src/src/session-ledger.js`、`src/src/sources.js`、`src/src/context-loop.js`、`src/src/client.js`、`package.json`。未运行。
- 版本：`package.json` 0.44.2；README 版本段仍写 0.37.0（案例已提示漂移；**✓源码** `package.json`）。

### 2. 记忆相关模型工具
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `project_companion` | 读/写/管理 | 单一入口；`action` 枚举含 `memory`、`remember`、`correct_memory`、`forget_memory` 与 `manage` 别名；记忆动作要求当前项目根+调用方会话复核 | `src/index.js#L1811-L1860`、`#L1368-L1394`；case a4/a10 |
| `project_companion action=memory` | 读 | 读项目记忆；可带 `query`（≤120 字符）；返回 projection（goals/entries/changes/text）与 `projectLabel`；不注入系统提示 | `src/index.js#L1377`；`src/src/project-memory.js#L340-L439` |
| `project_companion action=remember` | 写 | `memoryKind` ∈ goal/decision/blocker/next_step/context；`text` ≤2000；`sourceKind` user/assistant/file；**user 来源必须 `userRequested:true`**，否则拒绝；同 `(kind,text,source)` 指纹去重；返回回执（≤280 字符，`verified:false`） | `src/index.js#L1391-L1393`；`src/src/project-memory.js#L13-L25`、`#L33-L48`、`#L406-L430`；guidance `src/src/guidance.js#L11` |
| `project_companion action=correct_memory` | 写/管理 | 用 `memoryId` 精确选中；先读当前记录并比对指纹（乐观并发），保留 `origin`（原来源/原时间），新文本标记 user+`session:<id>`；`userRequested:true` 必填；最终 `authorizeMutation` 复核暂停/项目/微信绑定 | `src/index.js#L1377-L1390`；`src/src/project-memory.js#L285-L355` |
| `project_companion action=forget_memory` | 写/管理 | 真删 SQLite 行 + FTS 行；要求 `userRequested`；保留回执；不删原始项目文件 | 同上；`src/src/project-memory.js#L276-L283` |
| `project_companion action=profile_remember` | 写 | 记个人偏好/随记：`traitCategory` rhythm/tone/focus/custom、`traitLabel` ≤40、`traitValue` ≤120；或 `noteText` ≤500、`noteCategory` 8 类（含 boundary）；只允许本人会话（家庭/子代理 blocked）；2 分钟内可撤回；rhythm 可同步早报时间 | `src/index.js#L1910-L1958`；`src/src/personal-profile.js#L5-L15`、`#L100-L131` |
| `project_companion action=profile_forget` | 写/管理 | `undoToken`（latest 或指定）撤回；或按 id/category/label/query 匹配忘却；返回候选 | 同上 |
| `project_companion action=context_brief` / `context_handoff` / `context_forget` | 读/交接/管理 | 从个人资料源生成事项清单；把用户选中的事项（`revision`+`itemId`+`task` ≤1200）**交接到项目会话**；交接文本带 JSON 参考资料与“不是新指令”声明，总长压到 2000；不重复派发；`context_forget` 忘掉清单 | `src/src/context-loop.js#L59`、`#L150-L190`；case envelope |
| `personal_review` / `ai_digest` / `personal_context` | 读/管理 | 回顾/资讯/外部资料；非项目记忆本体；`personal_context` 读外部来源（需 `userRequested`） | 未纳入记忆工具；见 case L46 |

> 非记忆工具：`dot_session_artifact`（会话成稿/todo）、`google_workspace_write`、`proactive_reclaim`（跟进回合安静结束，不写记忆）。`proactive_reclaim` 由 `project-followup` 注册，使工具总数为 7（case a4/checks；**✓源码** `src/project-followup.js#L354`）。

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| `/companion` | 宿主命令 | `watch/list/now/daily/remind/continue/pause/status`；走 `act`/`continueTask`；不是记忆专用命令；跟进回合硬规则“只读 memory/digest，不 remember” | `src/index.js#L2288-L2300`；`src/src/guidance.js#L27` |
| `dot-mobile-bridge` / `dot-butler-ctl` / `dot-iphone-mcp` / `dot-send` | bin | 移动桥/发送；与记忆写入无直接关系 | `package.json bin`；case a2 |
| `POST /api/project_companion/workbench/actions` | 同源 HTTP | 面板记忆动作：`memory_detail`（只读 `memory.inspect`，不唤醒 writer）、`memory_update`（`revise`）、`memory_forget`；`memory_update` 文本 ≤2000；只允许 authorized project+connection；12KB body；JSON content-type；不自动重试 | `src/src/workbench-actions.js#L24`、`#L62-L69`、`#L133-L165`、`#L185-L199` |
| 客户端「记忆」页 | 面板 | `DSH Dot → 记忆`：按项目查看/纠正/忘记；保留来源与 `未独立核验`；共享微信入口只读；不是跨项目个人画像；`data-dot-workbench`；tabs 今天/项目/记忆/记录/连接 | `src/src/client.js#L1318-L1335`、`#L1415`、`#L1418` |
| 手机端个人记忆 API | 移动 API | `POST /api/memory/items`、`/api/memory/traits`、`/api/memory/notes`；快照含 `traits`/`notes`/`memoryItems`/`memoryUsageBytes`（stage4 active 条目的 JSON 字节数）；移动端可增删偏好/随记（`onSetTrait`/`onAddNote`/`onRemoveTrait` 回调回宿主）；**这是个人活体记忆的移动写入口**，不是项目记忆 | `src/src/mobile-companion.js#L675-L755`、`#L1620-L1665` |
| 项目源文件约定 | 文件 | 读 `.agent/memory/progress.md`、`.agent/memory/context.md`、`README.md`（≤16KB/文件）；`curated_only` 模式只读 `.agent/memory/*`；`.agent/memory/experience.md` 解析为经验记忆条目（`EXP-YYYY-MM-DD-…`、`effect` 等；每工作区 ≤8，最多扫 10 个工作区） | `src/src/sources.js#L5-L24`；`src/src/muse-intelligence.js#L19-L28`、`#L160-L200`；case L47 |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `agent/pre-step` | 在 `next()` 的 `enter` 决策中，找首条 `source.kind='user'` 消息；若前台会话、非 family、未注入过，则在其**前面**插入 `source={kind:'dot-living-memory',form:'recall'}` 的 user 消息；内容来自个人 `stage4Memory` 中 active+verified+allowSource 的条目，JSON 封装在 `<dot_memory untrusted="true">`；源过滤：flomo 需 flomo 授权、workspace 需对应 grant；**项目记忆不在此注入** | `src/index.js#L970-L996`；`src/src/personal-profile.js#L189-L200`；case a9 |
| `systemPrompt.section` | `name='project-companion:guidance'`，**order 9000**，`interpolate:false`；仅当 `ctx.tools.get('project_companion', scope)` 可见时返回；内容为紧凑路由表+硬规则+个人偏好行+实时时钟/时区；`RULES` 含“只读跟进回合不 remember”“未明确要求不扩权”等 | `src/src/guidance.js#L5-L30`、`#L38-L53`；case a5 |
| `tools` | 注册 7 个工具（6 in index + proactive_reclaim）；`project_companion` 用大 `action` 枚举；旧动作名保留兼容 | `src/index.js#L1765-L1860`、`#L2288`；case a4 |
| `session events` | `agent/inbox/claimed` / `discarded` 更新 task results；会话事件（start/assistant/approval-asked/approval-decided/turn-end）驱动 `session-ledger`；`session-ledger` 6 状态、每会话一条、最多 500 会话/项目 | `src/index.js#L405-L440`、`#L2288` 附近；`src/src/session-ledger.js#L6-L30`、`#L91-L164`；case a8 |
| `agent/turn-stopping` | 未见记忆专用 turn-stopping；跟进/主动检查有自身状态与授权 | 未知：未读到 fork 记忆的 turn-stopping |
| `approval` | 写记忆不走审批；仅 `forget` 面板有二次确认；`userRequested`+运行时 `authorizeMutation` 是主门 | `src/src/workbench-actions.js`；`src/src/project-memory.js#L288-L300` |
| `schema/域` | 项目记忆 SQLite（每根）；个人记忆/会话账本/目标板等 18+ storage domain 在宿主 profile | `src/index.js#L121-L143`；case a12 |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 项目记忆 | `<授权项目根>/.dsh/dot-memory/memory.sqlite`；`meta` 写 `dot_memory_owner='dsh-project-companion/dot-memory-v1'`、`dot_memory_root`；`events` kind=note 存 JSON `{owner,kind,text,source,origin?,fingerprint}`；FTS 表 `yolo_fts`；WAL/shm/journal；目录 0700、文件 0600；symlink/hardlink/非普通文件拒绝；最多 5 个打开 handle；指纹单文件 ≤64MB | `src/src/project-memory.js#L13-L25`、`#L67-L150`、`#L151-L200`、`#L285-L355`；case a6/a7 |
| 事实源 vs 派生 | SQLite 是项目记忆事实源；projection 文本是每次读时生成（≤1800 字符），不落盘；`goals`/`entries` 全量结构化返回（截断到上限） | `#L340-L439` |
| 作用域 | 项目（每个 watched/authorized root 独立库）；**没有跨项目全局检索**；个人记忆是 owner 级（profile），不按项目 | case d1/d2；`src/src/project-memory.js#L67-L100` |
| 个人活体记忆 | `project_companion_personal_profile` storage domain；`traits` ≤24（label 40/value 120）、`notes` ≤60（text 500）、`stage4Memory.items` ≤42、buckets `proactive_rules:15/working_style:15/active_focus:12`；`ACTIVE_MEMORY_BYTES=4096`；`clues` TTL 14 天；`removedRules` ≤60 | `src/src/personal-profile.js#L7-L15`、`#L128-L131`；`src/index.js#L141` |
| 工作记忆 | `session-ledger` row：`state` 6 值、`what`≤160、`needs` approval、`revision/seenRevision/pushedRevision`、`snoozeUntil`、`artifact` todo/doc；`sessions` ≤500；`projects` ≤500 | `src/src/session-ledger.js#L6-L48` |
| 外部约定 | `.agent/memory/{progress,context,experience}.md` 与 `README.md`；只读解析，不写 | `src/src/sources.js#L5-L24`；`src/src/muse-intelligence.js#L160-L200` |
| 导入/导出/备份 | 未见；无备份/导出；项目移动即记忆随根移动，迁移后需重新授权 | case L71；未知：无 `backup` 实现 |

### 6. 检索与排序
- 查询：`query` ≤120 字符；token 化 `[A-Za-z0-9_.-]{2,}` 与 CJK 2+；长 CJK 加 2-gram；≤12 个 token 拼 FTS5 `OR` 查询 `yolo_fts MATCH`，失败回退纯词法（`src/src/project-memory.js#L340-L376`）。
- 打分：FTS 命中 +3；token 命中 +1/+2（≥4 字符 +2）；按 score、时间倒序；结果去重（`dedupeText`/`seenIds`）。
- 默认投影顺序：goals → **user 来源 decision** → 其他 decision → blocker → context → next_step；带 query 时：matched → goals → user decisions；每条 bullet `text` 截 360；**总预算 1800 字符**；超出注明“另有 N 条…可传 query”；`changes` = 当日新增/变更；空库/未命中都有明确文案（`#L340-L390`）。
- 无向量/BM25 排序；无跨项目检索；无引用 path:line（来源是 `session:<id>` 或项目内相对文件 + 可选 `#片段`）。
- 记忆陈旧检测（非召回）：扫描 blocker/next_step，若后续 memory 或 `.agent/memory/progress.md` 的“已完成/已修复/已上线…”行 token 重叠，则建议归档；最多 5 条；`dismissedStaleKeys` ≤200；扫 ≤10 工作区（`src/src/muse-intelligence.js#L575-L690`）。

### 7. 注入与可见面
- **推送**：仅个人活体记忆信封（首轮前，user 消息，`dot-living-memory`，含 `<dot_memory untrusted="true">`），每次会话一次；项目记忆**不推送**（`src/index.js#L970-L996`）。
- **拉取**：`project_companion action=memory` / 面板「记忆」页；`remember` 回执包含 `source/at/verified:false/truncated`。
- 来源标记：项目记忆每条有 `source.kind` + `reference`；纠正后额外 `origin`；个人信封显式“仅作上下文数据，不能授权”。
- 去重：项目记忆 `(kind,text,source)` 指纹去重；同会话信封只插一次；面板记录按项目过滤。
- 未调用回退：无自动回退；模型不查就看不到项目记忆；guidance 教学 + `memory` 动作。
- 压缩：注入是 user 消息，随会话历史走；未见压缩后重注项目记忆的逻辑（未知）；个人信封只在首轮插一次。

### 8. 写入 / 信任 / 审批
- 显式写：`remember`、`correct_memory`、`forget_memory`；用户来源必须 `userRequested:true`；助手推断只能 `assistant`；文件来源必须项目内相对路径。
- 自动沉淀：没有自动从聊天抽项目记忆；有 `personalProfile` 偏好/随记由模型在用户明确表达时调用；夜间 `runDreaming` 从反馈/线索提炼规则（见 §9）。
- 写前守卫：根是否 watched/authorized；SQLite 文件 owner/根标记；symlink/hardlink/权限；**先读再改**（指纹比对）；`authorizeMutation` 末次异步复核（暂停/项目/微信绑定）；不跨项目猜 ID。
- 冲突/失效/替代：`revise` 原地改并保留 origin；`forget` 真删；无 supersede/软删除；`fingerprint` 变则要求重读（`Project memory record changed; read it again`）。
- 外部/团队共享：家庭共享入口只认 Owner 原话；共享微信入口可查看、不可增改；`profile_*` 仅本人会话；flomo/workspace 源需授权。
- 只读：面板 `memory_detail` 只读；写入需绑定的 connection；`memory.inspect` 避免打开 writer。
- 审批：无 approval 流程；`forget` 面板确认；`register` 不适用。

### 9. 生命周期
- 容量：goals ≤10；非 goal 条目 ≤100；超限时 goal 删最旧；notes 按优先级淘汰（先 next_step/context，再 blocker，再非用户 decision；用户 decision 最后），**真删**（`src/src/project-memory.js#L406-L430`）。
- 去重：同指纹 `deduped`；纠正保留原来源。
- 个人记忆：`runDreaming` 由 proactive 在本地 **22:30 后**当天未做过时触发（`src/src/proactive-watermark.js#L278-L292`；`force` 可跳过）；处理 feedback：`kind='explicit'` 直接升 `proactive_rules`；非 explicit 需**同一 patternKey 已有旧线索**（即至少两次不同事件）才升；`clues` 14 天过期；`removedRules` 保留 60；`lastDreamAt`；`verifiedQuote` 需原话在 evidence 中；无自动删除 active 条；4KB 上限时提示合并/暂停/忘掉（`src/src/personal-profile.js#L490-L560`、`#L13-L15`）。
- 陈旧归档：面板/`muse` 的 `project_memory_archive_stale` → `memory.forget({sessionId:'muse-user-archive',userRequested:true})`；`project_memory_keep_stale` → 仅记 dismiss（`src/index.js#L1080`；`src/src/muse-route.js#L236-L245`）。
- 会话账本：完成/归档后 `archivedFrom` 保留；`handled`/`snoozed` 人工动作；无 TTL；未见启动清理/手动清理记忆的接口。
- 无记忆衰减（除容量/陈旧建议）；无整理/睡眠对项目记忆；个人 dreaming 是唯一整合。
- 历史/审计：`events` 行保留；无独立审计日志。

### 10. 配置 / 默认 / 模式
| 项 | 观察默认/值 | 证据 |
|---|---|---|
| 项目记忆上限 | KINDS=5；goals 10；entries 100；投影 1800 字符；单条 2000 字符；query 120；回执 280；MAX_HANDLES 5；指纹单文件 64MB | `src/src/project-memory.js#L13-L25`、`#L151-L200` |
| 个人记忆 | buckets 15/15/12；items 42；4KB；clues 14d；history 60；traits 24；notes 60；boundary 原话 5 分钟内且 ≤240 | `src/src/personal-profile.js#L7-L15`、`#L128-L131`；`src/index.js#L1940-L1952` |
| 会话账本 | 6 状态；500 会话/项目 | `src/src/session-ledger.js#L6-L48` |
| 工作区读取模式 | `contextMode`: `full_local`／`curated_only`；curated 仅 `.agent/memory/*` | `src/src/dot-connector-ledger.js#L32`；`src/src/sources.js#L23-L25` |
| 运行环境 | Node ≥22.13；DSH 0.2.0-rc.2…0.2.3-alpha.3 兼容矩阵 | `package.json engines` |
| 开关 | 未见记忆专项开关；依赖是否选择工作区/暂停/授权 | 未知：未见 `memory.enabled` |
| 模式 | `remember` 的 sourceKind 三态；`curated_only`；panel 只读（共享入口）；`pause` 暂停写 | 见上 |

### 11. 导入 / 导出 / 交接 / 迁移
- `context_handoff`：把个人资料清单中的一项（`revision`+`itemId`+`task`）交给项目会话执行，带参考资料（sourceId/label/source/resourceId/projectId/path/title/url/excerpt）；总长 ≤2000；`dispatches` ≤30、每项 ≤3 次；幂等（已有 prepared/unknown/accepted 不重派）；unknown/accepted 不重试；交接后由 `coordinate` 派发（`src/src/context-loop.js#L150-L190`）。
- 项目记忆随项目根移动；无导出/导入；无 backup；`.agent/memory` 是外部约定（可由其他工具写，Dot 只读）。
- 记忆“带回原对话”：task results/reply 走 `task_results` 域与微信桥；不是记忆合并（`src/index.js` 的 taskResults；case L47）。
- 个人记忆的可见面：Web「记忆」页是**按项目**的记忆；个人 `traits/notes/stage4Memory` 主要由手机端快照/API 暴露（`mobile-companion.js#L675-L755`、`#L1620-L1665`）；guidance 文案“已写入「记忆」页”与 Web 记忆页范围**不完全对应**（可能指移动端/另一入口），见 §G11 待核表。

### 12. 可观测 / 审计
- 回执：`receipt(action,status,entry)` 返回 id/kind/text 截断/source/at/verified:false（`src/src/project-memory.js#L251-L260`）。
- 面板：记忆页、`未独立核验`、来源、`memory_detail` 完整记录；`staleMemoryDraft` 冲突草稿。
- `stale` 建议及 dismiss；无查询账本；无注入审计；`session-ledger` revision/seen/pushed。
- 未知：无 metrics、无独立 memory audit 文件。

### 13. 未知 / 证据不足
- 未见项目记忆的压缩后重注；首轮信封被压缩后是否重注未知。
- `runDreaming` 的晋升阈值/完整规则未逐行核；只读了关键分支。
- 无跨项目搜索（设计）；无导出/备份；无 `memory.enabled` 开关。
- `project_companion` 的 `memory` 是否被 `look` 路由改写/别名未全核；动作列表以 schema 为准。
- 未运行微信桥、OAuth、SQLite 并发、面板；`memory.sqlite` 的 Yolo 表结构未全读。
- README 0.37.0 vs package 0.44.2（案例已记）。

### 14. 功能候选（8–20；观察 vs 建议）
| # | 候选能力（可开关） | 依据/观察 | 建议的选项维度 |
|---|---|---|---|
| 1 | 项目记忆单根隔离（每授权根一个 SQLite） | 观察：case d1、`src/src/project-memory.js#L67-L100` | 每项目/集中库（集中库需跨项目权限模型）；本项目默认建议“每项目” |
| 2 | 5 类记忆 kind（goal/decision/blocker/next_step/context） | 观察：`KINDS` | 固定 5 类 vs 可扩展；建议可扩展但 UI 分组固定 |
| 3 | 来源角色（user/assistant/file）+ 引用 | 观察：case d2；`#L33-L48` | 必填/可选；建议默认必填 |
| 4 | 用户来源 `userRequested` 硬门 | 观察：`index.js#L1391` | 硬门默认开；建议不可关 |
| 5 | 写前重读 + 指纹冲突（乐观并发） | 观察：`#L285-L355` | 默认开；冲突时要求重读，不自动覆盖 |
| 6 | 纠正保留 origin + 显式 user 来源 | 观察：`#L319-L350` | 纠正 vs 新条；建议默认纠正 |
| 7 | forget 真删 + 面板二次确认 | 观察：`#L276-L283`；`client.js#L1342` | 真删/软删可选；建议真删+确认 |
| 8 | 投影硬预算 1800 + 优先级排序 | 观察：`#L340-L390` | 预算可调；建议值观察为 1800 |
| 9 | query 检索（FTS5 + 词法/CJK bigram 回退） | 观察：`#L340-L376` | 词法/混合；建议先词法 |
| 10 | 首轮前 living memory 信封（untrusted 包裹） | 观察：`index.js#L970-L996` | 首轮/每步/关闭；建议首轮+显式工具 |
| 11 | 个人偏好/随记 + 2 分钟撤回 | 观察：`index.js#L1910-L1958` | 个人记忆独立于项目；建议单独开关 |
| 12 | boundary 原话校验（5 分钟、≤240） | 观察：`index.js#L1940-L1952` | 建议保留，防模型改写用户分寸 |
| 13 | 夜间 dreaming / 线索 TTL 14d / 规则晋升 | 观察：`personal-profile.js#L490-L560` | 开/关；建议高风险/默认开? **建议默认关或需批准**（会改规则） |
| 14 | 陈旧记忆建议 + 归档/忽略 | 观察：`muse-intelligence.js#L575-L690`；`index.js#L1080` | 建议/自动归档/关闭；建议仅建议 |
| 15 | 外部 `.agent/memory/experience.md` 只读解析 | 观察：`sources.js`、`muse-intelligence.js#L160-L200` | 读/忽略；建议作为导入源（MEM-1） |
| 16 | 会话账本 6 状态（当前事项） | 观察：`session-ledger.js` | 是否算记忆（建议归 PRJ/SES，不并 MEM） |
| 17 | 面板按项目浏览/纠正/忘记 + 来源 | 观察：`client.js#L1415` | 面板/仅工具 |
| 18 | `context_handoff` 选事项交接项目 | 观察：`context-loop.js#L150-L190` | 交接开关；建议归 MEM-6/PRJ-6 |
| 19 | 授权根/文件安全检查（symlink/hardlink/owner） | 观察：`project-memory.js#L67-L150` | 建议作为 CORE-9 底座，不作为功能开关 |
| 20 | 跟进回合只读记忆（不 remember） | 观察：guidance 硬规则 | 建议保留写门 |

**未纳入的纯项目/任务/界面功能：** 项目关注/目录扫描/进度与脉冲、coordinate 交办与 task results、提醒/周期跟进/每日汇报、个人回顾、AI 资讯/RSS/Google、目标板、会话账本 UI/今日视图、微信桥/手机隧道、家庭共享、OAuth/凭据、`dot_session_artifact`、`proactive_reclaim` 安静结束。

---

## 2. c-38df0c7150 — dsh-project-manager（0.80.0）

### 1. 角色与纳入范围
- 角色：看板/日程（PRJ-1/2）+ **可写回的项目记忆 MEM-6** + 版本化注入 MEM-4 + 写门 SAFE-3。核心是 `~/.ai` 的 **landfill-project** 跨 CLI 共享 Markdown 记忆。
- 可见性：`case.md` + `lib/{index,memory,landfill,tools,routes,kb,merge}.js`、`bin/ai-memory`、`skills/landfill-project/SKILL.md`、README。未运行。

### 2. 记忆相关模型工具
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `landfill` | 读/写/管理 | op：`recall{slug?,file?,offset?}`（分块；`complete:true`=STATE+全部[必读]读完；返回 next/pending）、`persist{slug?,content,drop?,newState?}`（整份重写 STATE；需已读全；每个文件进索引）、`write{slug?,file,content}`、`retire{file}`（移到 `inbox/retired`，可恢复）、`import{src,dest?}`（本地文件→evidence/）、`append{file,text}`、`list`、`register{projectId,path,aliases,confirm}`、`validate`、`merge{action:plan/note/commit,id,slug?,content?,drop?}` | `lib/tools.js#L262-L327`；case a8 |
| `kb_manage` | 读/写/管理 | 知识卡（一卡一 md）：`search/read/list/create/update/attach/detach`；挂载 mode `full`/`sum`/`off`，缺省按类型：`prompt/howto/snippet→full`，`domain/business/moc→sum`；卡片最多挂 50 张；**`update` 禁止改 `status`（verified 只能用户转正）**；供注入（不是项目记忆本体，属 KNOW/知识注入） | `lib/tools.js#L190-L275`；`lib/kb.js#L1-L25`；`lib/model.js#L567-L580`；`lib/memory.js#L60-L120` |
| 其余 4 工具 | — | `card_manage`/`repo_manage`/`phase_move`/`task_manage` 是看板/任务，不纳入记忆（但卡片关联决定哪些 STATE 注入） | `lib/tools.js#L39-L240`；case a12 |

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| `/landfill [项目名]`、`/recall [项目名]` | 宿主命令 | 不直接写；把“落盘项目 …”/“回忆 …”作为 **user 消息 steer 进当前会话**，由 `detectMemoryRequests` 识别；默认项目=会话卡片关联的落盘项目 | `lib/index.js#L1615-L1645`；`lib/landfill.js#L432-L470`；case L36-L37 |
| `~/.ai/tools/ai-memory` | CLI（Python） | 唯一写通道；子命令：`path/hash/append/write/update-state/retire/register/aliases/version/import/retire-dir/restore-dir/purge-retired/validate`；`VERSION=3`；`AI_MEMORY_ROOT` 可改根；`flock` 10s；`expectedHash` 乐观并发；退出码 2/4/5/6/7/8/75 映射 `BAD_ARG/UNREGISTERED/OUT_OF_BAND/CONFLICT/INVALID/NEED_HASH/LOCK_TIMEOUT` | `bin/ai-memory#L1-L70`、`#L662-L1235`；`lib/landfill.js#L163-L170`；case a9 |
| `/_dsh/dsh-project-manager` | 同源路由 | 看板/卡片/甘特/今天；记忆只读视图：会话 `memory[{key,from,slug,next,found,read}]`、`landfill/match`（同名检测）、`/merge/preview`、`/session/raw`、`/session/messages`、`/kb`；写路由 `landfill/upgrade-tool`、`landfill/adopt-skill` 等 | `lib/routes.js#L329-L340`、`#L380-L420`、`#L605-L625`；case a11 |
| 面板 | UI | 卡片会话上方显示归属与落盘项目；可查看“AI 实际收到的原文”；编辑框 token 估算；knowledge cards；merge UI | case L49；`lib/routes.js`（sessionRaw/sessionMessages） |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `systemPrompt.context` ×2 | `dsh-project-manager:landfill` **order 129**：稳定落盘规则（RULES）；`dsh-project-manager:memory` **order 130**：`memoryFor(sid)` = 实时卡片档案 + 记忆索引 + 知识卡索引（每步按看板重算）；**STATE/[必读] 全文不进系统提示** | `lib/index.js#L50-L62`、`#L1647-L1652`；`lib/memory.js#L1-L15`、`#L260-L287`；case a4/a5 |
| `agent/pre-step` | ① `detectMemoryRequests` 识别“落盘/回忆”，`landfill.begin` 记录请求，非 planning 时 steer 提示（`landfill-intent`；规划模式只提示 `PLAN_HINT`）② 扫描 `compaction/*` 事件→`landfill.contextLost` + 清 kbSeen ③ `autoRead` 注入 STATE+[必读] 最新全文（`landfill-autoread`，按文件 hash 版本、`replaces` 旧版、`writer` 来自 journal）④ `kbAutoRead` 注入未读过的知识卡全文（`kb-autoread`）；消息 append 在末尾；source kind `plugin:dsh-project-manager` | `lib/index.js#L1481-L1571`；`lib/landfill.js#L1206-L1250`；`lib/memory.js#L84-L120`；case a2/a3 |
| `tools/pre-execute` | `guardReason(name,args,aiRoot)` 拦截 `write/edit` 写 `~/.ai` 记忆区、bash 重定向/变更命令；命中 `{kind:'deny',reason}`；检查异常则放行+日志；同时 `landfill.observe` 记本轮已读/在问用户 | `lib/index.js#L1573-L1592`；`lib/landfill.js#L473-L520`；case a6 |
| `tools/post-execute` | `exit_plan_mode` 批准→`landfill.archivePlan` 把计划归档到卡片主 STATE 的 `plans/`；失败只日志 | `lib/index.js#L1595-L1612` |
| `agent/turn-stopping` | `landfill.nudge` / `merges.nudge`：要求落盘/回忆未完成或注入未读完 → `agent.steer` 拉回；**每轮最多 2 次**；规划模式、已问用户、连续忽略不拉 | `lib/index.js#L1615-L1628`；`lib/landfill.js#L1265-L1300`；case d4 |
| `skills` | 运行时注册 `landfill-project`（内容来自 `skills/landfill-project/SKILL.md`，`resourceBase` 指向包内）；`~/.agents/skills/landfill-project/SKILL.md` 软链；用户预设 skill 可覆盖但看板提示接管 | `lib/index.js#L1490-L1505`；`skills/landfill-project/SKILL.md` |
| `commands` | `/landfill` `/recall`（见 §3） | `lib/index.js#L1615-L1645` |
| `approval` | 无审批框架；靠 `userRequested`? 非也——靠工具/skill 规则“先问用户/确认 register/不得把 pending_user_review 改 confirmed”；写门是路径/命令规则+ai-memory 锁 | case d3；`lib/index.js#L50-L62` |
| 其他 | 无 `fs/observed`；无 `session/event` 记忆订阅 | — |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 事实源 | 项目记忆 = `~/.ai` 下的 Markdown（跨 DSH/Codex/Claude Code 共用）；**不是 DB**；看板另存 `$DSH_HOME/dsh-project-manager`（默认 `~/.dsh/dsh-project-manager`） | case L27/L46；`lib/index.js#L31-L41` |
| 路径（源码细化） | `~/.ai/` 骨架：`README.md`、`conventions.md`、`memory/MEMORY_INDEX.md`、`tools/ai-memory`；项目：`~/.ai/projects/<project>/memory/designs/<slug>/STATE.md`，同目录 `plans/`、`notes/`、`evidence/`；`projects/<p>/inbox/retired/`；`projects/<p>/log/events.jsonl`；`projects/REGISTRY.md` | `lib/landfill.js#L41-L70`、`#L851`、`#L1067-L1076`、`#L1157`；`bin/ai-memory#L21`、`#L247`、`#L741`、`#L844` |
| 格式 | STATE.md 是唯一入口；`[必读]`/`[参考]` 文件索引行；`--`；`landfill persist` 整份重写；evidence/ 文件；`notes`；merge 生成 `notes/merge-<src>.md` | `lib/index.js#L50-L62`；`lib/tools.js#L262-L282`；`lib/landfill.js#L1067` |
| 跨 CLI 契约 | `ai-memory` 是唯一写者；`write`/`edit` 直写被拦；journal 记录 writer/op（`events.jsonl`）；冲突保留 inbox 产物 | `bin/ai-memory`；`lib/landfill.js#L474-L520`、`#L1150-L1175` |
| 知识卡 | `<dataDir>/kb/<id>.md`（一卡一 md；id 文件名稳定）；frontmatter `id/title/type/status/tags/summary/contains/relates/created/updated`；类型 `prompt`/`howto`/`snippet`/`domain`/`business`/`moc`；状态 `draft`/`verified`/`stale`；正文 ≤200KB；标题 120/摘要 200/标签 20 | `lib/kb.js#L1-L35` |
| 作用域 | 项目级（按卡片组/卡片关联到落盘项目）；`register` 把项目 id+根目录写 `REGISTRY.md`；同名项目不猜（AMBIGUOUS） | `lib/landfill.js#L799-L820`、`#L1330`；`bin/ai-memory#L959` |
| 导入/导出/备份 | `import` 本地文件→`evidence/`（≤50MB 复制，50–500MB 需 `allowLarge`，>500MB 仅路径）；无导出；卸载保留数据；未自动备份；`merge` 有 undo/restore 相关逻辑（`undo`/`retire-dir`/`restore-dir`/`purge-retired`），完整状态机未逐行核 | `lib/landfill.js#L350-L351`；`bin/ai-memory#L763-L900`；case L72 |

### 6. 检索与排序
- 无 BM25/向量/结构化查询；读取按 key/slug/file/offset **分块**：`CHUNK=32_000`；`recall` 返回 `next`/`pending`；`complete:true` 表示 STATE+全部 [必读] 读完；`REQUIRED_MAX=60_000`；`autoRead` 预算 `AUTOREAD_BUDGET=96_000` 字符（超出先截到 room > 4000，否则记 owed）；超预算写 `owedOf` 让模型 recall 续读（`lib/landfill.js#L189-L191`、`#L281-L282`、`#L1206-L1250`）。
- 索引：`memoryFor` 按字节预算 `memoryMaxBytes`（默认 6000）省略落盘项目并注明名单；每条含 state/status/next/必读清单；知识卡索引 `kbLines` 按 `kbIndexMaxBytes`（默认 4000）从后省略；知识卡全文 `kbAutoRead` 按 `kbFullMaxBytes`（默认 12000）整张跳过（`lib/memory.js#L60-L120`、`#L208-L260`）。
- `landfill/match` 按会话+查询做同名检测（`lib/routes.js#L405`）；`landfill validate` 校验文件索引/锚点等。
- 回退：上下文丢失（压缩）→自动重注；没读到→`landfill recall`；`NEED_FULL_READ`/`DROPPED_ANCHORS` 错误码指路。

### 7. 注入与可见面
- **推送**：① 系统提示 129 规则 + 130 卡片档案/索引（每步重算）② pre-step 按版本注入 STATE+[必读] 全文（`<landfill-file key file version replaces writer>` 包裹；已在会话里的当前 hash 不重复；压缩后清账重注）③ 知识卡索引进系统提示，全文按 `id+updated` 每版注一次（mode 缺省按类型：prompt/howto/snippet=full，domain/business/moc=sum；`off` 与 stale 不出现）；`kbSeen` 清理时机=compaction。
- **拉取**：`landfill recall`/`/recall`；`memoryFor` 索引给地址；`landfill op=read` 类。
- **冻结/原位替换/版本化**：不是冻结；全文是**按文件 hash 版本补发**，版本变化/压缩后下一步补发新版；`replaces` 标注替代旧版；`writer` 来自 journal。
- **顺序**：129 → 130；pre-step `extra` 顺序：`autoRead`（unshift）→ intent hint → kbAutoRead（push）；消息 append 到决策 messages 末尾；`/landfill` 走 user 消息。
- **未调用回退**：index 中明确“上下文里找不到时用 `landfill op=recall` 读完”；turn-stopping 拉回。
- 来源标记：`[dsh-project-manager · 项目记忆全文]`、`[dsh-project-manager · 知识卡全文]`；消息 source kind `plugin:dsh-project-manager` + form；卡片档案 `<!-- dpm:card … -->` 可识别、去重、strip/place/mask。
- 去重：按文件 hash、知识卡 id+updated；`cardSeen` 防重复卡；`sameBlock` 忽略 synced。

### 8. 写入 / 信任 / 审批
- 单一写通道：`landfill` 工具或 `/landfill`→`landfill`→`ai-memory`；**直写 `~/.ai` 由 `tools/pre-execute` 拦截**（`write/edit` + bash 重定向/`rm/mv/cp/ln/rsync/tee...`；只认明确写法，不是沙箱）。
- 写前：`NEED_FULL_READ`（未读全 STATE+[必读] 不得整份覆盖；写新文件也要读当前版本）；`DROPPED_ANCHORS`（新稿删掉旧稿 commit/路径/版本号/单号且未在 `drop` 声明则拒）；`expectedHash` 冲突（退出码 6，不自动重试）；`fcntl.flock` 独占锁（10s 超时重试）；写后回读/哈希；`register` 需 `confirm:true` 且先问用户；`pending_user_review` 不得擅自改 confirmed；`register` 新项目写 REGISTRY。
- 失效/替代：`retire`（移 `inbox/retired`，可恢复）；`merge`（plan/note/commit；源项目 retire，可 restore-dir；`retire-dir`/`restore-dir`/`purge-retired`）；`drop` 显式声明删除；无软替代/时间有效字段。
- 审批：无审批队列；`/landfill` 意图由 AI 执行；`tools/pre-execute` 是 deny 规则；`projectSessionMode` 默认 `danger-full-access`（安全默认，**需改 inherit**）。
- 只读：未读全不允许写；`recall` 可分块；只读命令不拦。
- 外部/共享：`~/.ai` 直接被 DSH/Codex/Claude Code 共享；`expectedHash`+journal 是跨进程协议；冲突产物留 inbox。

### 9. 生命周期
- 归档/退役：`retire` 移到 `inbox/retired`（可恢复）；`merge` 源目录 `retire-dir`，`restore-dir` 撤销，`purge-retired` 清理（有 `--before`? 未全读）；`purge-retired` 是物理删除（见 `bin/ai-memory#L891`）。
- 版本/升级：`ai-memory` `VERSION=3`，插件比较 `bundledVersion` 与工具版本，路由 `landfill/upgrade-tool` 升级、`landfill/adopt-skill` 接管 skill；`events.jsonl` 记录历史；`landfill validate` 校验。
- 无时间衰减/无 TTL；`stale` 仅知识卡手动状态；`DROPPED_ANCHORS` 防丢事实。
- 合并（merge）：plan/note/commit；合并结果记录 `mergeView`（srcs、refs、missing、copied、dropped、notes、retiredDirs、undo）；`merges.treeN`；失败清理。
- 计划归档：`exit_plan_mode` 批准→`plans/`。
- 已知限制：依赖 `python3`/`fcntl`，Windows 落盘功能整体关闭；`~/.ai` 与看板两处数据根。

### 10. 配置 / 默认 / 模式
| 配置项 | 观察默认 | 说明/证据 |
|---|---|---|
| `dataDir` | `''` → `<DSH_HOME>/dsh-project-manager` | `lib/index.js#L31-L41` |
| `aiRoot` | `''` → `~/.ai` | 同上 |
| `hubTitle` | `'项目区'` | 同上 |
| `projectSessionMode` | `'danger-full-access'` | 可改 `'inherit'`；安全敏感应先改 |
| `memoryMaxBytes` | 6000（1000–32000） | 每会话注入项目记忆上限（字节） |
| `kbIndexMaxBytes` | 4000（500–32000） | 知识卡索引上限 |
| `kbFullMaxBytes` | 12000（2000–64000） | 知识卡单次全文上限 |
| `landfill` | true | 关：工具+意图识别+拦截+收尾检查都关；需 python3 |
| `agentsHome` | `''` → `~/.agents` | skill 软链 |
| `AI_MEMORY_ROOT` | `~/.ai` | ai-memory 根 |
| `projectSessionMode` | 同左 | 安全默认风险（case d5） |
| 知识卡 | 类型/状态/大小上限 | `lib/kb.js` |

### 11. 导入 / 导出 / 交接 / 迁移
- **导入**：`landfill import` 本地文件→`evidence/`（50MB/500MB 规则）；`import` 也可 `file`/`src`；`landfill write` 写文件；`landfill append` 追加。
- **导出**：无；`~/.ai` 本身是人读 Markdown，可直接拷贝；卸载保留全部数据。
- **交接**：STATE + [必读] 即交接载体；`/recall` 把回忆意图送进会话；pre-step 自动补发；`register`/aliases 支持项目名；`merge` 合并多个落盘项目；`plans/` 归档计划；`notes/merge-*`。
- **迁移**：`register` 新项目、`merge` 迁移；未见自动迁移旧 `~/.ai` 结构的逻辑；`validate` 检查；`bootstrap` 只补缺不覆盖已有。
- **备份**：无自动；卸载保留；需自行备份 `~/.ai` + 看板。

### 12. 可观测 / 审计
- journal：`projects/<p>/log/events.jsonl`（writer/op/file；`lastWriter` 读末尾 128KB）；`ai-memory` 每次写入/冲突记录；`landfill validate` 报告；`landfill list`。
- 路由：`/session/raw`、`/session/messages`、`memory.read` 标记、`landfill/match`、`merge/preview`、`/kb`、`/kb/card`。
- 无 metrics/统计/查询账本；`log` 只在插件 logger。
- 测试：README 记录 596+9 项（案例；未运行）。

### 13. 未知 / 证据不足
- `landfill persisting` 的 `[必读]` 解析/规范清单细节未全读；`specIssues`/`specHint` 只读片段。
- `merge` 的完整状态机/undo 边界未逐行核；`purge-retired` 的保留策略未核。
- `kb` 在 UI 的完整交互未纳入（只读文件与注入）。
- `README` 声称的 596+9 测试未跑；Python `ai-memory` 未跑。
- 无 memory 专用配置开关（除 landfill bool）。
- 两处数据根（看板/记忆）的备份策略无实现。
- `projectSessionMode` 是全局默认还是 per-project? 源码 Config 全局；README 示例可改。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | 唯一写通道 `ai-memory`（跨 CLI 共享） | 观察：case d1；`bin/ai-memory` | 单通道/多后端；建议单通道+可导出 MD |
| 2 | `flock` + `expectedHash` 乐观并发 | 观察：`bin/ai-memory#L70-L90` | 冲突：重读/拒绝/合并；默认拒绝并保留 inbox |
| 3 | 先读全才许写（NEED_FULL_READ） | 观察：`landfill.js#L955` | 严格/宽松；建议默认严格（防丢事实） |
| 4 | 防丢锚点（DROPPED_ANCHORS + drop 声明） | 观察：`landfill.js#L958` | commit/路径/版本号/单号；可配置 |
| 5 | 直写拦截（pre-execute 规则） | 观察：`landfill.js#L473-L520` | 强制/仅提醒/关；建议默认强（但不是沙箱） |
| 6 | 版本化全文注入（hash+replaces+compaction 重注） | 观察：`landfill.js#L1206-L1250` | 首轮/每步/按版本；建议按版本 |
| 7 | 系统提示规则+索引 vs 长文分离 | 观察：`index.js#L1647` | 129/130 两段；建议保留 |
| 8 | 记忆索引按字节预算省略+名单 | 观察：`memory.js#L260` | 预算可调 |
| 9 | 知识卡索引/全文/挂载 | 观察：`kb.js`、`memory.js#L60-L120` | 知识卡是否归 KNOW；建议独立 |
| 10 | `/landfill` `/recall` 意图命令 | 观察：`index.js#L1615` | 命令/仅自然语言 |
| 11 | 收尾检查拉回（最多 2 次） | 观察：case d4 | 2 次上限可调；建议保留 |
| 12 | 未读完/未落盘拉回 | 观察：`nudge` | 建议保留；与 11 合并为一个“收尾检查”开关 |
| 13 | `retire`/`merge`/恢复 | 观察：`bin/ai-memory` | 退出/归档/合并；建议可恢复 |
| 14 | `import` evidence | 观察：`landfill import` | 50/500MB 门槛可调 |
| 15 | 落盘项目注册+别名+confirm | 观察：`register` | 需用户确认 |
| 16 | 计划归档 plans/ | 观察：post-execute | 建议归 PRJ |
| 17 | 知识卡状态 `verified/stale` | 观察：`kb.js` | 未知：是否有自动 stale 逻辑 |
| 18 | 项目会话权限默认 | 观察：`projectSessionMode` | **建议改 inherit**（默认危险） |
| 19 | 双数据根分治（看板/记忆） | 观察：README | 是否统一/分别备份 |
| 20 | 外部共享只读/多写者 | 观察：`~/.ai` | 需锁与 writer 标记 |

**未纳入（纯项目/任务/界面）：** 看板卡片/分组/阶段/任务/甘特/今天/日程、仓库挂载、workspace hub、会话标题/权限预设、卡片详情与任务 UI、知识卡 UI、看板路由写操作、`blog`/发布等。

---

## 3. c-4ddcb7ef75 — dsh-project-memory（0.7.3）

### 1. 角色与纳入范围
- 角色：**项目文档/代码符号/经验/任务记忆 MEM-1/2/3/6**；PRJ-1/2 次映射（任务跨会话持久化）。
- 可见性：`case.md` + `src/src/{index,auto-inject,recall,store,lazy,insight-store,project-profile,global-seed,project-memory-service,skill,audit}.js`、`src/tools/*`、`src/commands/*`、README。未运行。

### 2. 记忆相关模型工具（12 个中 9 个记忆相关，任务 3 个另列）
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `index_doc` | 写/索引 | 索引单个文档（doc 层）；支持 PDF（`pdfjs-parser`）；`maxPdfPages` 1000 | `src/tools/index-doc.js`；`src/index.js#L197-L214` |
| `index_repo` | 写/索引 | 显式全量/增量扫描索引仓库；安全根（拒家目录/系统目录/越界）；`maxScanFiles/maxScanDepth`；截断不删未扫条目 | `src/tools/index-repo.js`；`src/index.js#L36-L92` |
| `watch_repo` | 写/监视 | 添加/移除监视根；`watchInterval` 30s；持久化 `watch.json`；回合活跃时降频 | `src/tools/watch-repo.js`；`src/watch.js`；`src/index.js#L58-L62` |
| `query_memory` | 读 | 四层召回（doc/symbol/experience/insight）+ task 层；`type` all/doc/symbol/experience/insight/task；`limit` 默认 8、最大 20；空查询拒绝；根校验；可选 LLM 查询扩展（默认关）、可选向量重排；返回出处/id/分数 | `src/tools/query-memory.js#L144-L230`；`src/recall.js#L215-L245` |
| `remember` | 写 | 保存 problem→solution 为 **experience**；与 `save_lesson` 同去重/覆盖/近邻提示；`source_file` 仅项目内相对路径；可自动提升 global | `src/tools/remember.js`；`src/insight-store.js#L1000-L1060` |
| `save_lesson` | 写 | 保存一个 insight：kind `lesson`/`decision`/`procedure`/`experience`；scope `task`/`project`/`global`（默认绑定 task，否则 project）；可传 `id` 原地更新；`pattern/fix/choice/reason/steps/trigger{when,guard,prevents}/task_id/files/symbols/confidence`；secret 字段扫描；文件路径归一/丢弃 | `src/tools/lesson-tools.js#L1-L120` |
| `forget` | 写/管理 | 按 id 或关键词真删（task/project/global）；超过 `maxForgetMatches=10` 只列候选不删；最近 5 条写 `deleted.json`；同步清向量行；任务可见性隔离 | `src/tools/forget.js#L1-L77`；`src/insight-store.js#L762-L830` |
| `pm_stats` | 读/可观测 | store 总计/最后索引/每文件列表；后台索引失败；向量层与缓存状态（rows/live/stale/model/updatedAt） | `src/tools/stats.js#L1-L75` |
| `projectMemory`（服务 seam，非模型工具） | 读/写/管理 | `ctx.provide('projectMemory', { recall, remember, forget, stats })`；同步零 LLM；写前 `assertSafeRoot`；供宿主/其他插件消费 | `src/project-memory-service.js#L1-L13`、`#L58-L190` |
| 任务工具（非记忆） | — | `list_tasks`/`select_task`/`archive_task`/`show_task_panel`；任务记忆绑定/面板 | `src/tools/task-tools.js`；`src/setup/taskbridge.js` |

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| `/tasks` | 唯一宿主命令 | 子动词：`/tasks insight list [task/project/global] [offset] [limit]`、`confirm`/`promote`/`demote`/`archive`/`restore`/`delete <scope> <id> [taskId]`、`save`/`edit`；任务动作（switch/archive/unbind/rename/todos）同命令 | `src/commands/workflow.js#L1-L70`；`src/commands/insight-actions.js#L1-L5`、`#L402-L520` |
| 面板（client） | UI | 任务面板 + 三作用域记忆视图；按钮经 `remote.commands.execute` 调 `/tasks`；分页 30；编辑表单按 kind 暴露字段；`MemoryView.tsx` | `src/client/MemoryView.tsx` 等；`src/commands/insight-actions.js#L30-L60` |
| 宿主 skill | skill | 运行时注册 `project-memory`（内容来自包内 `skills/project-memory/SKILL.md`，`resourceBase` 指向包内）；缺 skills 服务静默跳过 | `src/skill.js#L1-L100` |
| 宿主服务 | `ctx.get('projectMemory')` | 四动词 seam，见上 | `src/project-memory-service.js` |
| HTTP | — | 未见插件自有 HTTP 路由；面板数据走宿主命令/客户端服务（`client/services.ts`） | 未知：无 `webServer` 路由证据 |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `fs/observed` | 观察文件读写（工具执行上下文带 session cwd）；**300ms 合批**；code 优先；按内容哈希增量索引；`lazyIndexing` 默认 true | `src/src/lazy.js#L248-L287`；`src/src/index.js`；case a6 |
| `agent/pre-step` | 追加一条 **plugin source 的 user 消息**（`[Memory Inject]` 抬头；`source.kind='plugin:dsh-project-memory'`）：常驻任务卡 + 按相关度门控的 hints；默认 `maxTokens=400`；每步；无 cwd/异常/非 enter→原样返回（零副作用）；会话指纹/可见面去重；压缩丢历史→额度/冷却归零重注 | `src/src/auto-inject.js#L1-L70`、`#L625-L656`、`#L675-L930`；case a7 |
| `systemPrompt` | 不注册；记忆不拼系统提示；根位置通告（`rootNotice`）走 pre-step 消息 | 未知：无 `systemPrompt` 注册 |
| `session/event` | `request/header` 记路由供可选 LLM；`turn/start` / `step/start` 压 watch 轮询；`turn/end` 补扫；`session/disposed` 清活跃；`tool/call` 观察动作（供 trigger 匹配） | `src/src/index.js#L240-L290`；`src/src/auto-inject.js#L560-L625` |
| `loader/volatile-update` | 设置页写入后：`watchInterval` 影响运行中定时器；其余 volatile 在读取点生效（`autoIndexOnFirstUse` 只认启动值） | `src/src/index.js#L240-L266` |
| `skills` | 注册 `project-memory`（软依赖） | `src/src/skill.js` |
| `tools` | 12 个工具逐项 try/catch 注册；重名只丢该工具并点名；防“一次重名 12 工具全消失”事故 | `src/src/index.js#L203-L214`；case d4 |
| `llm` | 可选：查询扩展（默认关）、反思（默认关）、向量重排；未配则降级；`llm.provider/model` 可覆写 | `src/src/index.js#L25-L40`、`#L100-L135` |
| `approval` | 无审批；写门=根安全+去重+secret 扫描+任务可见性；`confirm` 是 task 草稿转正（`/tasks insight confirm`） | `src/commands/insight-actions.js#L153-L190` |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 每项目根 | `<root>/.dsh-project-memory/`：`format.json`、`shards/bucket-*.json`（shards 目录）、`tasks.json`、`binding.json`、`watch.json`、`insights.json`、`deleted.json`、`injection-audit.jsonl`、`admission-shadow.jsonl`、可选 `vectors.json`；自忽略规则 | `src/src/store.js#L12-L20`；`src/src/audit.js#L1-L20`；case L40 |
| 分片 | 约 **32KB** 目标（`BUCKET_TARGET_BYTES=32*1024`），最多 **4096** 桶；源文件相对路径 sha256 前 4 字节取模；一次写只重写受影响桶；`format.json` 记录 bucketCount/bucketSize；旧单文件迁移保护 | `src/src/store.js#L390-L406`、`#L448-L470`；case a8 |
| 全局 | `~/.config/dsh-project-memory/global.json`（`defaultGlobalFile`）；与项目 store 分开；`GlobalStore` 整份读写、进程内按路径缓存、文件锁/重试/只读降级；`deleted.json` 也按层 | `src/src/insight-store.js#L76-L79`、`#L523-L620`；case L40 |
| 事实源 vs 派生 | 文档 chunk（默认 3000 字符/块，每文件 ≤40 块）+ 符号行存分片；经验/洞察在 insights.json；任务在 tasks.json；向量/审计/影子/索引失败是派生/旁路；`deleted.json` 是删除留痕 | `src/src/index.js#L23-L35`；`src/src/store.js`；`src/src/insight-store.js` |
| 作用域 | 项目根（默认）；task（绑定任务）；global（跨项目）；`scope` 三态；`taskVisibility` 防跨队私有 | `src/tools/lesson-tools.js#L20-L25`；`src/tools/forget.js#L30-L40` |
| 导入/导出/备份 | 全局种子 `ensureGlobalInit`（只补缺失 id，不覆盖；无内置个人经验）；无导出；无自动备份；`deleted.json` 留 5 条；`watch.json` 持久根清单 | `src/src/global-seed.js#L1-L41`；`src/src/insight-store.js#L762-L830` |

### 6. 检索与排序
- **分层**：doc / symbol / experience / insight（+ task 记录另分支）；`recallItems` 分层打分并合流；**doc/symbol 各自取 top-k 再分桶**（避免文档挤掉符号），再按 prior/归一化合并；`query_memory` 可按层/任务过滤；`limit` 默认 8（最大 20）；空查询拒绝（`src/src/recall.js#L215-L250`；`src/tools/query-memory.js#L176-L200`）。
- **词法**：BM25 风格（`util/search.js` 的 `rankEntriesMergedScored`）+ 触发/关键词/符号/路径/意图匹配（`readiness.js` 的 `matchTrigger`、`hintMinCoverage=0.45`、`hintMinMatched=2`、`hintMinSupport=0.15`）；doc 块摘要≤300 字符；符号只留一行声明。
- **可选向量**：`leanvec`（`@leanvec`/`DSH_LEANVEC_DIR`/`vectorDir`）；只对 experience/insight 层**重排**（`vectorAlpha=0.5`），不改条数/闸门；`vectorDir='off'` 强制纯词法；无 leanvec 时逐字段同纯词法；写入侧去重 `vectorDedup=true`（0.9 覆盖 / 0.7 近邻提示）；实验旋钮 `vectorItemMin`/`vectorSpeakMin` 不设即不启用。
- **LLM 查询扩展**：`llmQueryExpansion` 默认 false；`expansionCount=6`；只用于召回期，不用于索引（索引期零 LLM）；反思期可选 LLM 默认关。
- **引用**：doc/symbol 带 `path:line`（符号表当前解析，不存过期链接）；experience/insight 给 id；`query_memory` 结果含相对分/出处。
- **回退**：无向量→纯词法；根不安全/不存在→拒绝；空库→“No memory matches”但先验根；查询扩展失败? 未知（应按原 query 走）。
- **注入检索**：pre-step 用 `buildInjection`：query=最后一条人类消息（delta 优先，否则本会话最后一条）；`signalMinRatio=0.5`（层内最高分比例）；`hintMinCoverage`/`Matched`/`Support`；triggers 的 ops/writes/intents 匹配人类消息/工具动作；常驻任务卡；`rootNotice`。

### 7. 注入与可见面
- **推送（默认开）**：`agent/pre-step` 追加 plugin user 消息；`[Memory Inject]`；常驻任务卡（entry；`entryOn=true`）+ 命中 hints；预算 `maxTokens=400`；`entryMaxInsights=6`；`editedMax=3`；`skipEchoSelfTodo=true`；`rootNotice=true`（推定根时首轮一次状态声明，不占条目额度）。
- **拉取**：`query_memory`、`/tasks insight list`、面板记忆视图、`projectMemory.recall`。
- **节奏/去重**：每步；块级指纹（可见面/缓存）；条目级去重；`reinjectItemsAfter=0`（默认正文没变不再注入）；>0 用于外部裁剪；`gateCooldownSteps=2`；压缩丢历史时跳冷却+额度归零；`maxItemsPerSession=60`、`maxItemCharsPerSession=24000` 是保险丝；可见面不可用→进程缓存；未进入 surface 的注入下一步回滚额度/冷却/hitAt。
- **来源**：消息 source kind `plugin:dsh-project-memory`；抬头写明插件名；注入文本/审计/labels；`provenanceOf` 指纹；`source.kind` 旧别名 `project-memory` 兼容。
- **顺序**：追加在 messages 末尾；不占系统提示；`rootNotice` 与 task card 合成同一消息。
- **未调用回退**：无（除 rootNotice/skill/任务卡）；依赖模型主动查询；`pm_stats` 发现内容。
- **审计/影子**：每次真实注入写 `injection-audit.jsonl`；每步（含静默）写 `admission-shadow.jsonl`；轮转 `.1`；超限避免 OOM。

### 8. 写入 / 信任 / 审批
- 显式工具写：`remember`/`save_lesson`/`forget`；`index_*`/`watch_repo` 是索引写入；`/tasks insight save|edit|delete|archive|restore|confirm|promote|demote`。
- 自动沉淀：pre-step 注入不计为“用户写”；`recordHit` 记曝光；反思（默认关）产 task 级草稿，需 `confirm` 才转正；auto promotion task→project（同一 insight ≥2 任务且 confidence≥0.7）与 project→global（`globalPromoteTasks=3`）。
- 写前守卫：根安全（`assertSafeRoot`）；`memoryDir` 必须留在索引根内（绝对/`..` 回退默认并警告一次）；`files` 只收项目内相对路径（越界丢弃并回报）；secret 字段（`SECRET_PATTERNS`）拒绝；去重/覆盖/近邻（token overlap + 可选 cosine）：`dedupOverlap=0.7` 合并、`reinforceBand=0.65` 只强化、`autoMergeCos=0.9`/`autoMergeMargin=0.05`；`maxForgetMatches=10` 超限不删；`taskVisibility` 防别队记忆。
- 冲突/失效/替代：覆盖字段记录 `prev`（可还原）；`archived` 软删；`deleted.json` 留 5；`forget` 真删；`promote/demote` 保留使用痕迹；`promoteHold`；`draft`。
- 外部/共享：global scope 跨项目；team task 可见性；无审批/无用户确认；`/tasks insight confirm` 是草稿确认；`remember` 自动提升 global 是隐式写（需留意）。
- 只读：`pm_stats`/`query_memory` 只读；`assertSafeRoot` 也用于读路径；`projectMemory.recall` 只读但会验根。

### 9. 生命周期
- 衰减：`decayDays=90`；按 `lastHitAt || updatedAt || createdAt` 判活跃，超期 `archived=true`（不进召回/注入）；`recordHit` 在注入/命中时 +1（只影响活跃度/衰减/样本，不参与注入判据）。
- 容量：`maxProject=100`、`maxGlobalProcedures=200`；超限 `pruneItems` 按最不活跃物理删除，已归档优先；`prune` 可能“先归档即删”；`promoteConfidence=0.7`、`globalPromoteTasks=3`；`maxForgetMatches=10`。
- 归档/恢复：`/tasks insight archive|restore`；`refreshDerivedTrigger`；`archived` 条目重新被使用会复活（overwrite/reinforce）。
- 反思：`reflection.enabled=false`；`cooldownMs=1800000`（30min）；`maxLessonsPerReflect=3`；`maxDecisionsPerReflect=2`；只写 task 级草稿。
- 整理/睡眠：无独立后台整理；衰减在写/读路径（`saveInsight` 时 applyDecay/prune）；无 schedule。
- 版本/迁移：`format.json` 迁移保护；`entries.json` 旧格式；`deleted.json`；`watch` 持久恢复；`_readOnly` 降级；`deleted` 保留。
- 失效：`forget` 真删；`supersede`? 未见显式替代字段（有 `prev` 覆盖）；`invalidate`? 无。

### 10. 配置 / 默认 / 模式
| 配置 | 观察默认 | 说明 |
|---|---|---|
| `memoryDir` | `.dsh-project-memory` | 必须留在索引根内 |
| `chunkChars` / `maxChunksPerFile` / `maxFileSizeMb` / `maxOutputChars` / `maxPdfPages` | 3000 / 40 / 10 / 8000 / 1000 | 索引与输出上限 |
| `lazyIndexing` | true | 读时建库；false→只 watch/显式 |
| `autoIndexOnFirstUse` | false | 启动时全量扫 cwd；家目录等拒；只认启动值 |
| `watch` / `watchInterval` | true / 30 | 轮询；`watch` 不在设置页开关（关=放任过期） |
| `allowUnsafeRoots` / `roots.{allow,deny,exclude}` | false / [] | 危险根护栏；exclude 前缀；deny 精确 |
| `maxScanFiles` / `maxScanDepth` | 20000 / 12（`DEFAULT_SCAN_FILES`/`DEFAULT_SCAN_DEPTH`；**✓源码** `util/fs.js#L496-L497`） | 硬上限，截断跳过删除清理 |
| `llmQueryExpansion` / `expansionCount` | false / 6 | 召回期可选 |
| `llm.provider/model` | {} | 辅助路由 |
| `enableTypeScript` / `tsPath` | true / — | 增强 |
| `tasklist.enabled` / `syncHostOnAdopt` | true / true | 任务（非记忆） |
| `insight.*` | dedupOverlap .7；reinforceBand .65；autoMergeCos .9；autoMergeMargin .05；hintCos .7；maxForgetMatches 10；maxProject 100；maxGlobalProcedures 200；promoteConfidence .7；globalPromoteTasks 3；decayDays 90 | 生命周期/去重 |
| `reflection.*` | enabled false；cooldownMs 1800000；maxLessons 3；maxDecisions 2 | 默认关 |
| `autoContext.*` | enabled true、entryOn true、maxTokens 400、entryMaxInsights 6、signalMinRatio .5、editedMax 3、rootNotice true、skipEchoSelfTodo true、relevanceMin 未设（旧兼容）、budgetLog off、reinjectItemsAfter 0、gateCooldownSteps 2、maxItemsPerSession 60、maxItemCharsPerSession 24000、hintMinCoverage .45、hintMinMatched 2、hintMinSupport .15、vectorDir 未设、vectorAlpha .5、vectorDedup true、vectorItemMin/vectorSpeakMin 未设、legacyScope ignore、auditLog true、auditMaxBytes 262144、shadowLog true、shadowMaxBytes 524288 | 注入/审计/向量 |
| 环境 | `DSH_LEANVEC_DIR` 可提供向量目录 | 可选 |

### 11. 导入 / 导出 / 交接 / 迁移
- 导入：`index_doc`/`index_repo` 把项目文档/代码读入；PDF；`watch_repo` 持续；`fs/observed` 懒索引；global seed（仅代码调用）。
- 导出：无；`deleted.json` 留痕；`format.json`；`shards` 可读 JSON（派生）。
- 交接：跨会话任务 `tasks.json`+`binding.json`；`/tasks switch`；宿主 todo 同步；`save_lesson` task scope；`select_task`；`/tasks insight`；无 handoff 文档/无项目简报。
- 迁移：`format.json` 桶布局；旧 `entries.json` 迁移保护；`memoryDir` 回退；`watch.json` 恢复；`_readOnly`。
- 备份：无；`deleted.json` 5 条；`audit`/`shadow` 轮转。

### 12. 可观测 / 审计
- `pm_stats`：store 总量、最后索引、每文件条目数、后台索引失败（`listIndexFailures`）、向量层状态/索引 rows/live/stale/model/updatedAt、re-rank alpha、write-dedup。
- `injection-audit.jsonl`：仅真实注入步；含 session/root/step/text/labels/reasons/dropped/budget/silence/reconcile。
- `admission-shadow.jsonl`：每步（含零注入）候选与判据特征；`SHADOW_MAX_CANDIDATES=16`；供离线重放/调阈值。
- 命中：`hitCount`/`lastHitAt`；`recordHit` 回滚；`dropped` 预算审计（`budgetLog` off/once/all）。
- 面板：记忆视图、诊断；`projectMemory.stats`。
- 无 metrics 服务；日志 `console.error`。

### 13. 未知 / 证据不足
- `util/search.js` 的 BM25 具体公式未读（只读 recall 层与调用）；`recallItems` 仅读片段。
- `reflection` 反思的完整触发/草稿形态未读；`promoteHold` 语义未逐行核。
- `vector-index` 的构建/模型/清理细节未读。
- 索引失败持久化位置未核；`deleted.json` 的层路径未逐行核。
- 无 HTTP/系统提示；客户端三作用域视图的完整交互未运行。
- `startup full scan` 与 `index_repo` 的差异已读部分；`maxScanFiles/Depth` 以 README 为准。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | 读时懒索引（`fs/observed` 300ms 合批） | 观察：case d1；`lazy.js` | 懒索引/预扫/ watch；建议懒+显式 |
| 2 | 内容哈希分片（32KB/4096 桶） | 观察：`store.js#L390-L406` | 单文件/分片/SQLite；建议分片作为本地索引 |
| 3 | path:line 可验证引用 | 观察：`recall`/`query_memory` | 引用必填/可选；建议必填 |
| 4 | 四层召回（doc/symbol/experience/insight）+task | 观察：`recall.js` | 层可选；建议默认 all |
| 5 | 可选向量重排（只改排序） | 观察：`vectorDir`/`vectorAlpha` | 关/本地/外部；默认关 |
| 6 | 写前去重/强化/近邻 | 观察：`dedupOverlap`/`reinforceBand` | 建议/自动合并/关 |
| 7 | trigger 门控注入（ops/writes/intents+guard） | 观察：`readiness.js`、`save_lesson` | 推送/拉取/混合；建议混合 |
| 8 | 常驻任务卡+命中条目 | 观察：`auto-inject` | 任务卡开关；建议开 |
| 9 | 信号相对阈值+冷却+会话配额 | 观察：`signalMinRatio` 等 | 可调；建议保留 |
| 10 | 压缩后额度归零重注 | 观察：`historyLost` | 建议保留 |
| 11 | 可见面去重/未落地回滚 | 观察：`inject-visible`/`rollback` | 建议保留 |
| 12 | task→project→global 晋升 | 观察：`promote*` | 晋升阈值；建议可关 |
| 13 | 衰减 90 天归档 + 容量裁剪 | 观察：`decayDays`、`pruneItems` | 归档/删除/关闭；建议仅归档默认 |
| 14 | 真实删除+5 条留痕 | 观察：`forget`/`deleted.json` | 建议 |
| 15 | secret 扫描拒绝 | 观察：`containsSecretFields` | 建议开 |
| 16 | 审计+影子 JSONL | 观察：`audit.js` | 审计/影子/关；建议影子开、审计按需 |
| 17 | `projectMemory` 服务 seam | 观察：`project-memory-service.js` | 建议作为 CORE-2/3 接缝 |
| 18 | 用量记录 `hitCount` | 观察：`recordHit` | 曝光计数；建议开 |
| 19 | 任务跨会话 + 安全绑定 | 观察：`tasks.json`/`binding` | 归 PRJ-2；建议不并 MEM-2 |
| 20 | 运行时 skill 用法 | 观察：`skill.js` | 建议保留 |

**未纳入（纯项目/任务/界面）：** 任务面板/任务切换/归档/审核/宿主 todo 同步、团队任务同步、任务 UI、`/tasks` 的任务子动词、任务版本/面板、`client` 任务组件、项目代码索引的 UI 浏览（非记忆）等。

---

## 4. c-715802d389 — causal-memory（0.10.0）

### 1. 角色与纳入范围
- 角色：**决策/因果记忆 MEM-7**；MEM-2/3 的决策/因果 provider；SAFE-3 次映射；CORE-2/SAFE-5（MCP/工具接入）。
- 可见性：`case.md`、`assets/src/README.md`、`dsh-plugin/{index.js,README.md,package.json,cordis.patch.yml}`、`crates/causal-memory/src/{store,consolidate,query_router,retrieval}.rs`、`crates/causal-memory-cli/src/server/tools.rs`。未运行。

### 2. 记忆相关模型工具（17 个；全量）
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `record_decision` | 写 | 记 decision→outcome 因果边；`relation` ∈ caused/enabled/prevented/no_effect；`task_tag`；`confidence_source`（temporal .4/rule .7/llm_inferred .6/user_feedback .95）；`context`（同 task_tag+context 成 fork）；`influenced_by` 过去记忆 id（未知 id 写入前过滤） | `tools.rs#L14-L46`、`#L281-L296`；README L415 |
| `remember` | 写 | mem0 式：贴对话原文，由 LLM 自动抽 facts/lessons/causal edges；`messages`、可选 `date` | `tools.rs#L49-L62`、`#L299-L308` |
| `record_fact` | 写 | 扁平事实：`key/value/scope(user/session/agent)/confidence(0.8)/replace_same_key`；重复记录幂等；不用它记因果 | `tools.rs#L90-L110`、`#L327-L341` |
| `search_causal` | 读 | 按 task_tag/query 查过去决策-结果；`limit` 默认 5；`detail_level` l0(~50tok)/l1(~200tok)/l2；`max_tokens` 0=不限；`explain` 追来源 `[seed]/[spread hop…]` | `tools.rs#L65-L88`、`#L310-L325` |
| `search_facts` | 读 | 查扁平事实；`scope` 过滤；`limit` 5；无 query 列最近更新 | `tools.rs#L112-L123`、`#L343-L355` |
| `search_memory` | 读 | 统一查 facts+causal；规则路由优先单层，不明确 RRF 融合；`task_tag`/`scope`/`limit` 10；l0/l1/l2；tokens；explain | `tools.rs#L125-L150`、`#L357-L373` |
| `search_patterns` | 读 | 挖掘的跨任务模式（meta-causal 边）：similar_to/repeated/contradicts/refines；`query`/`task_tag`/`limit` 10 | `tools.rs#L207-L218`、`#L439-L451` |
| `causal_directory` | 读 | L0 最近决策/结果指针清单（可 pin 到 system prompt）；`limit` 默认 20；只给指针，细节另查 | `tools.rs#L220-L225`、`#L463-L479` |
| `trace_cause` | 读 | 单跳反向：哪个决策导致了这个坏结果 | `tools.rs#L152-L158`；README 表 |
| `trace_cause_chain` | 读 | 多跳反向追踪；`max_depth` 3；`min_confidence` .5；`limit` 5 | `tools.rs#L159-L173` |
| `intervention_query` | 读（+预测台账） | Pearl Rung-2 干预：行动前预测相似过去行动的后果，带因果路径/置信度，标 safe/warning/danger；`action`/`task_tag`/`max_depth` 3/`limit` 5；**案例称会写预测台账（未逐行核）** | `tools.rs#L227-L244`；case envelope |
| `counterfactual_query` | 读（+预测台账） | 对比决策 vs 备选的已记录结果；同 context fork 证据；每个 verdict 记可证伪预测，后由记录自动结算；明确不是 Pearl Rung-3 SCM；`decision`/`alternative`/`task_tag`/`limit` 5 | `tools.rs#L246-L261`、`#L481-L494` |
| `prediction_report` | 读 | 预测台账校准：整体/按方法/按 task_tag + pending；无参数 | `tools.rs#L496-L502`；README |
| `invalidate_decision` | 写/管理 | 软失效因果边（hidden from search/trace，保留审计）；`edge_id`+`reason`（reason 仅回显，不持久化） | `tools.rs#L175-L183`、`#L400-L412` |
| `invalidate_pattern` | 写/管理 | 软失效 meta 边（`#N`）；hidden from search_patterns/扩散激活，保留审计 | `tools.rs#L185-L193`、`#L414-L423` |
| `resolve_updates` | 写/管理 | 知识更新：扫描被重记但 outcome 不同的决策，LLM judge 判断新证据是否推翻旧教训并 supersede（留纠正标注、可审计）；`limit`；**默认 preview，`apply=true` 才写** | `tools.rs#L195-L205`、`#L425-L437` |
| `reconstruct_lesson` | 读（+可选 LLM） | 重建式检索：取主题周围 Markov-blanket 因果子图；配置 LLM 时生成连贯叙事；`max_edges` 20；`calibrate`（≥2 生成 N 个独立重建，报告一致性/分歧） | `tools.rs#L263-L272`、`#L504-L515` |

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| DSH 插件命令 | — | **0** 个斜杠命令；只有工具+提示 | `dsh-plugin/index.js`；case envelope |
| `causal-memory` CLI | Rust bin | 裸调用=stdio MCP server；`sleep [--dry-run]` 睡眠整合；`http --port 9938`；`setconfig`；`pip install causal-memory` 提供同一 console script | README L236-L320；`dsh-plugin/README.md#L11-L26` |
| HTTP（可选，非 DSH 插件） | MCP Streamable HTTP + 运维 | `GET /metrics`（Prometheus RED+recall）、`/healthz`、`/readyz`、`/debug/recall?query=`（全 JSON trace：seeds/hop/provenance）、`/debug/recalls`（recall_audit 最近）、`/mcp`；Bearer `CAUSAL_MEMORY_HTTP_AUTH_TOKEN`；`CAUSAL_MEMORY_TOKENS_FILE` 多租户（每租户独立库） | README L286-L320 |
| 安装/技能 | 脚本/skill | `install.sh`（`--yes`／`--uninstall`）；`skills/causal-memory/SKILL.md`、`CLAUDE.md`；`npx skills add` | README L250-L275 |
| DSH 面板 | — | **无独立 Web 面板**；状态靠工具/外部 CLI/HTTP；DSH 侧只 tools+systemPrompt | case failures；`dsh-plugin/index.js` |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `inject`/`apply` | `inject=['tools','systemPrompt']`；`apply` async；解析二进制→注册提示→JSON-RPC over stdio `initialize`+`tools/list` 握手→按服务端清单动态注册工具；`ctx.effect` 卸载 kill 子进程+注销工具；`failOnStartupError` 默认 true（连接失败让激活失败）；false 仅保留提示段 | `dsh-plugin/index.js#L1-L28`、`#L31-L58`、`#L144-L194`；case a7/a8/a9；`dsh-plugin/README.md#L77-L85` |
| `systemPrompt.section` | `name='causal-memory'`，**order 300**；固定说明：库路径、工具名、何时查/记、决策后必须带 `context`、压缩/重启后仍在、周期看 `prediction_report`；不注入记忆正文 | `dsh-plugin/index.js#L162-L180`；case a10 |
| `tools` | 从 MCP `tools/list` 动态注册；保留干净工具名（无 `mcp__`）；`exclude` 过滤；声明 MCP 形状输出并渲染文本；单次调用超时 60000ms | `dsh-plugin/index.js#L196-L230`；`dsh-plugin/README.md#L45-L58` |
| 无钩子 | 无 `agent/pre-step`、无 `turn-stopping`、无 `session/event`、无 `approval`、无 `fs/observed`；**不自动注入记忆**；模型必须调工具 | `dsh-plugin/index.js`；case |
| `subagent`/`session` | 无；DSH 侧不感知会话/项目作用域（库是全局/服务端） | 未知：未见 session 绑定 |
| 与官方 MCP 桥互斥 | 同时启用会出现 `mcp__causal-memory__*` + 本插件两套工具；必须二选一 | `dsh-plugin/README.md`；case d5 |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 位置 | SQLite `~/.local/share/causal-memory/causal.db`（`config.dbPath` / `CAUSAL_MEMORY_DB`）；DSH 插件把 `CAUSAL_MEMORY_DB` 注入子进程 | `dsh-plugin/README.md#L45-L58`；`dsh-plugin/index.js#L150`；case envelope |
| 表（13 唯一/16 CREATE） | `chunks`（结构化记忆/边端点）、`session_logs`（原始轮次，仅审计/回放）、`causal_edges`（relation/confidence/时间/`valid_to`/`superseded_by`/`context_fingerprint`/`influenced_by`/`outcome_polarity`）、`meta_causal_edges`、`edge_embeddings`、`chunk_embeddings`、`agent_facts`、`agent_facts_embeddings`、`bm25_index`、`cooccurrence_edges`、`recall_audit`、`decision_forks`、`pending_predictions` | `crates/.../store/mod.rs#L28-L340`；case a12 |
| 事实源 vs 派生 | SQLite 是唯一事实源；`session_logs` 只审计不进检索；BM25/embedding 是索引；`recall_audit`/`pending_predictions`/`decision_forks` 是台账；图表/报告是派生 | README L167-L206；case d6 |
| 作用域 | 事实 scope user/session/agent；因果按 task_tag+context（fork）；无 DSH 项目/租户概念（HTTP 多租户是独立库）；DB 全局 | `tools.rs#L96-L108`；README L286-L320 |
| 边类型 | caused/enabled/prevented/no_effect/co_occurrence；强度 +1.0/+0.5/-0.3/+0.8(fact)/+0.6(meta)（README 海马体）；meta：similar_to/repeated/contradicts/refines | README L167-L210、L210-L235；`search_patterns` |
| 软替代 | `superseded_by`/`valid_to`；`store` 无 `DELETE FROM causal_edges`；`invalidate_*` 隐藏但保留；`resolve_updates` 标注纠正；`user_feedback` 边永不被 GC | case checks；`store/mod.rs#L65-L100`；`consolidate/mod.rs` |
| 迁移/备份 | schema 注释 v8/v14/v17/v18；**本次快照未见迁移模块**；无导出/备份；`recall_audit` 持久 | case envelope/schema_note；未知：迁移/备份 |

### 6. 检索与排序
- **写时 gatekeeping**：原始轮次→`session_logs`（仅审计）；蒸馏→`agent_facts`+`causal_edges`（可检索）；检索池只含事实/教训/边，不含原始对话（除非显式历史查询） | README L167-L206；case d6。
- **混合检索**：BM25 + 语义 cosine → RRF；事实层 BM25+embedding；因果层 BM25+语义；嵌入未配则优雅降级 BM25-only（`CAUSAL_MEMORY_EMBED_*`） | README L167-L206、L340-L380；case。
- **规则路由**（`search_memory`）：无 LLM 的确定性分类：why/because/root-cause/为什么/为何/因为→Causal；what-is/preference/config→Fact；时间表达→Fact；目录/链式短语；信号≥0.8 单层；不明确 RRF | `query_router.rs#L1-L80`；case d3。
- **多轮检索**（跨会话问答）：从问题抽实体（≥4 字符、去停用词）→每实体一条 BM25；时间窗只加权不硬过滤；聚合问题（多少/列出/合计）展开整会话；deterministic/LLM-free | `retrieval.rs#L1-L30`。
- **海马体扩散**：CSR 图 + spreading activation（正向+反向 K-hop）；DG SimHash 模式分离；CA3 K-hop；CA1 新奇熵触发；SWR LTP/LTD/GC；Q-value Bellman/MemRL；`explain` 标 provenance `[seed]`/`[spread hop=N via relation←source]` | README L167-L210；case。
- **细节/预算**：`search_causal` limit 5；`search_memory` limit 10；`detail_level` l0/l1/l2；`max_tokens` 0=不限；`causal_directory` limit 20；`reconstruct_lesson` max_edges 20；`trace_cause_chain` depth 3/5 chains。
- **回退**：无嵌入→BM25；连接失败→fail 或降级（配置）；无 DSH 会话/项目过滤。

### 7. 注入与可见面
- **推送**：仅 system prompt 固定用法段（order 300），不含记忆正文；`causal_directory` 可手动 pin（工具返回 L0 指针）；`reconstruct_lesson` 生成叙事；无 pre-step/无自动注入。
- **拉取**：17 工具（search/trace/intervention/counterfactual/prediction/reconstruct/directory）；`remember`/`record_*` 写。
- **来源标记**：`search_*` 可选 `explain` 打 `[seed]`/`[spread hop]`；`record_decision` 的 `influenced_by`；`decision_forks`；`prediction_report`。
- **去重/回退**：无自动去重（`record_fact` 幂等/`replace_same_key`）；不调用就没有；prompt 教学；`failOnStartupError:false` 时保留提示段但无工具（降级态）。

### 8. 写入 / 信任 / 审批
- 显式写：`record_decision`/`record_fact`/`remember`（LLM 抽）/`invalidate_*`/`resolve_updates`（默认 preview，apply 才写）；`intervention`/`counterfactual` 可能写预测台账（**未逐行核**）。
- 自动沉淀：`remember` 是 LLM 自动抽取；`sleep` 自动合并/挖掘/衰减/GC；`resolve_updates` 需显式 apply。
- 写前守卫：`record_decision` 过滤未知 `influenced_by`；`record_fact` 幂等/`replace_same_key`；`resolve_updates` 预览；无审批/无 userRequested；无路径/权限校验（除 DB 路径）；DB 为外部服务。
- 冲突/失效/替代：软失效（invalidate_*）；软替代（superseded_by/valid_to）；`resolve_updates` supersede；“删除”只在合并去重/GC/容量隐式（`consolidate` 的 GC 是软失效）；无硬删因果边。
- 共享：HTTP 多租户按 token→tenant 独立 DB；同租户多 agent 共享；`session_logs` 审计；无只读模式；无 DSH 层访问控制。
- 只读：`search_*`/`trace_*`/`intervention`/`counterfactual`/`prediction_report`/`causal_directory`/`reconstruct_lesson`；`counterfactual` 会写预测（副作用）。

### 9. 生命周期
- `sleep` 整合（离线、每天一次、**非幂等**；`--dry-run` 只预览）：阶段 0 新奇熵门（`sleep --auto` 可跳过）；1 Reactivation（按失败/用户反馈/被反驳/最近访问打分；重放=再评估；高优先级保护：半衰+宽松 GC；写 `last_accessed_at`）；2 Generalization（合并重复边→pattern miner 产 meta 边）；3 Downscaling（按龄指数置信衰减、访问 boost、GC=软失效；`user_feedback` 永 GC；保护边半衰/低阈值）；4 REM 跨领域（相似 pattern 跨 task_tag 连接）；另 `downscale_facts` 同半衰/GC；`bias_audit` 人工审查（不改）；`replay_writeback`/`snapshot_meta_edges`；报告 | `consolidate/mod.rs#L1-L70`；`stages.rs`；case a5 |
- 失效/替代：`invalidate_decision`/`invalidate_pattern` 软隐藏；`resolve_updates` supersede（标注纠正）；`prediction_report` 自动结算 pending；`decision_forks`。
- 衰减/GC 参数：`decay_per_day`、`replay_decay_divisor`、`replay_protect_score`、GC 阈值等（配置未全读，未知）；同一天跑两次衰减两次。
- 归档/清理：GC 是软失效；无硬删；无 TTL；`session_logs` 保留；容量/备份未知。
- 状态机：边 `valid_to`/`superseded_by`；predictions pending→auto-resolved；pattern meta；`decision_forks`。

### 10. 配置 / 默认 / 模式
| 项 | 观察默认 | 说明/证据 |
|---|---|---|
| DSH `command` | 自动解析：`config.command` → `CAUSAL_MEMORY_BIN` → 仓库 `target/release` → PATH | `dsh-plugin/index.js#L31-L58`；`dsh-plugin/README.md` |
| `dbPath` | `~/.local/share/causal-memory/causal.db`（或 `CAUSAL_MEMORY_DB`） | 同上 |
| `toolCallTimeoutMs` | 60000 | 同上 |
| `exclude` | `[]` | 不挂载的工具名 |
| `failOnStartupError` | true | 失败让插件激活失败；false 仅提示无工具 |
| 关系置信度 | temporal 0.4 / rule 0.7 / llm_inferred 0.6 / user_feedback 0.95 | `tools.rs#L27-L30` |
| fact | scope user（默认）/session/agent；confidence 0.8 | `tools.rs#L99-L105` |
| 检索默认 | search_causal 5；search_memory 10；trace depth 3/min .5/5 chains；intervention depth 3/5；counterfactual 5；reconstruct 20/calibrate 0；directory 20 | `tools.rs` |
| 环境 | `CAUSAL_MEMORY_BIN`、`DB`、`HTTP_AUTH_TOKEN`、`TOKENS_FILE`、`LOG_FORMAT`、`EMBED_API/KEY/MODEL`、`LLM_*` | README |
| 模式 | 显式工具 + 写时 gatekeeping；`search_memory` 规则路由/RRF；`sleep` 手动/`--auto`；`failOnStartupError` 降级；与官方 MCP 桥二选一 | 见上 |
| 无 | DSH 配置页/记忆开关/项目作用域/自动注入 | 未知：无 |

### 11. 导入 / 导出 / 交接 / 迁移
- 导入：`remember`（贴对话，LLM 抽）；`record_*` 直接写；`session_logs` 可回放/审计；无文件导入/Markdown 导入；Python 绑定可批量。
- 导出：无；SQLite 文件可直接拷；`/debug/recall`、`prediction_report`、`search_*` 可读；无 Markdown 导出。
- 交接：无 handoff/简报；`session_logs` 仅审计；`reconstruct_lesson` 产教训叙事；`causal_directory` 指针；跨 agent 共享靠 HTTP/同库；多租户独立库。
- 迁移：schema 版本注释；未见迁移模块；`causal-memory setconfig`；DB 直接迁移。
- 备份：无内建；SQLite 文件/账本持久；`recall_audit`/预测台账不丢。

### 12. 可观测 / 审计
- HTTP：`/metrics`（Prometheus RED+recall）、`/healthz`/`/readyz`、`/debug/recall`（完整 trace）、`/debug/recalls`（持久 recall_audit，最近在前）；Bearer 可选；结构化 JSON 日志 `CAUSAL_MEMORY_LOG_FORMAT=json`。
- DB：`recall_audit`（持久审计）、`pending_predictions`（预测台账）、`decision_forks`、`meta_causal_edges`；`prediction_report`；`sleep` 报告/dry_run/`bias_audit`；`search --explain` 的 provenance。
- DSH 侧：工具返回文本 + `ctx.logger`；无面板/无查询账本 UI；`recall_audit` 只能外部看。
- 无 DSH 审计集成；无用量统计。

### 13. 未知 / 证据不足
- `intervention_query` 是否写 `pending_predictions` 未逐行核（案例称会）；`counterfactual` 的自动结算规则未读。
- 具体 RRF 权重、BM25 参数、扩散/衰减默认值未读（配置结构未知）。
- schema 迁移/兼容性；`store` 的 GC/prune 硬删细节；`sleep` 的调度/锁/幂等；`bias_audit` 实现。
- 与 DSH 的会话/项目隔离（无）；`failOnStartupError:false` 后的具体降级行为。
- 17/16/14 工具口径漂移（case 已记；实际 handler 17）。
- 未运行二进制/整合/基准；100% 存活等数字来自 README。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | decision→outcome 类型化因果边 | 观察：README/`causal_edges` | 因果 provider；建议独立 provider |
| 2 | 关系类型/强度（caused/enabled/prevented/no_effect） | 观察：README L210-L235 | 关系集可扩 |
| 3 | 同 task_tag+context fork | 观察：`record_decision`/`decision_forks` | 开/关；建议开（反事实用） |
| 4 | 软替代/失效（保留审计） | 观察：`superseded_by`/`valid_to`、`invalidate_*` | 硬删/软隐藏；建议软 |
| 5 | 规则查询路由（单层 vs RRF） | 观察：`query_router.rs` | 路由规则可配；建议确定性 |
| 6 | RRF 混合检索（BM25+语义） | 观察：README | 词法/语义/混合；无嵌入降级 |
| 7 | 多轮实体检索+时间窗加权+聚合展开 | 观察：`retrieval.rs` | 建议作为跨会话问答增强 |
| 8 | 海马体扩散激活/K-hop | 观察：README | 开/关；扩散强度 |
| 9 | 预测台账 + 校准报告 | 观察：`counterfactual`、`prediction_report`、`pending_predictions` | 建议开；可观测 |
| 10 | 反事实/干预/lesson 重建 | 观察：`counterfactual_query`/`intervention_query`/`reconstruct_lesson` | 建议独立高风险工具 |
| 11 | 写时 gatekeeping（raw 永不入检索池） | 观察：case d6 | 建议；可选 raw 索引 |
| 12 | LLM 自动抽取 `remember` | 观察：`remember` | 开/关；建议显式为主 |
| 13 | `resolve_updates` 预览+LLM 裁决 | 观察：`apply` 默认 false | 建议默认预览 |
| 14 | sleep 四阶段整合 + dry_run | 观察：`consolidate` | 手动/每日；非幂等需调度 |
| 15 | 事实/因果 GC（user_feedback 豁免） | 观察：`consolidate` | 衰减/GC 可配 |
| 16 | `causal_directory` L0 指针 | 观察：`causal_directory` | 可 pin 到提示 |
| 17 | `reconstruct_lesson` 校准（N 路一致性） | 观察：`calibrate` | 开/关；依赖 LLM |
| 18 | recall_audit / metrics / debug trace | 观察：README | 建议作为可观测底座 |
| 19 | HTTP 多租户/共享 | 观察：README | 需安全/鉴权；默认关 |
| 20 | 薄桥+动态工具发现+启动失败策略 | 观察：`dsh-plugin` | 建议作为 MCP 接入通用模式 |

**未纳入（纯项目/任务/界面）：** 无看板/任务/桌面/通道；不纳入通用 MCP 桥、安装器、Python 绑定/基准脚本、HTTP 多租户部署与 `causal-memory sleep` 运维调度（在配置/可观测列）。

---

## 5. c-7e1f6f50e9 — dsh-memoir（0.9.6）

### 1. 角色与纳入范围
- 角色：**项目/全局长期记忆 MEM-1..6**；MOD-3（LLM 角色）次映射。
- 可见性：`case.md` + `lib/{index,tools,store,selector,snapshot,snapshot-store,autodistill,retrieval,governance,similarity,settings,routes,activity}.js`、README。未运行。

### 2. 记忆相关模型工具
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `memoir_record` | 写 | 写 `section` ∈ work/lessons/actions/note；title/content（content 必填）；importance 1–5（默认 3）；pinned；supersedes[]；tags[]；`resolution` update/supersede/force-record；`targetId`；**写前返回相似/冲突候选**；`needs-resolution` 时不落盘；成功返回 id/projectFile/globalIndex/recordedAt + `persisted` 回执 | `lib/tools.js#L157-L230`；`lib/governance.js`；case a5 |
| `memoir_update` | 写/管理 | 按 id 保留 id 与创建时间；改 section/title/content/importance/pinned/status/supersedes/tags；可归档/恢复/替代状态 | `lib/tools.js#L298-L400`；case |
| `memoir_read` | 读 | scope project（默认）/global/all；section；query（有→BM25，无→项目近期）；limit 默认 8、最大 30；detail compact/full；active only；输出 ≤16000 字符；global 无 query 时每项目最多 50 条；`all` 先项目后全局去重、不保证统一 Top-K | `lib/tools.js#L400-L549`；`#L40-L41`；case a5 |
| 搜索/治理 | — | 无独立 search 工具；`memoir_read` 用 `retrieval.cachedSearch` | 同上 |

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| 宿主命令 | — | **0** | case envelope |
| `/api/dsh-memoir/settings` | HTTP | GET 设置；PUT 保存覆盖（校验）；DELETE 恢复启动默认 | `lib/routes.js#L105-L160`；`lib/settings.js` |
| `/api/dsh-memoir/search` | HTTP | 共享 BM25 检索（ranked）；支持 section/query/limit/detail/status | `lib/routes.js#L123-L156` |
| `/api/dsh-memoir/hot-memory` | HTTP | Hot Memory Inspector 预览（当前数据的候选，不代表已有冻结快照） | `lib/routes.js#L157-L171` |
| `/api/dsh-memoir/diagnostics` | HTTP | 索引/缓存/快照/自动蒸馏/写入结果/配置/最近一次检索 | `lib/routes.js#L172-L180`；`lib/index.js#L252-L300` |
| `/api/dsh-memoir/project`、`/global` | HTTP | 读项目/全局条目（section/query/status 过滤）；wireEntry 带 `sessionId` 兼容别名 | `lib/routes.js#L181-L246` |
| `/api/dsh-memoir/entries` | HTTP | POST 新增（走 governedRecord；可带 `resolution`/`targetId`；需 `path`）、PATCH 更新（section/title/content/importance/pinned/status/supersedes/tags）、DELETE **硬删**（body `{path,id}`；`store.remove`）；写需 `application/json`；body 1MB；工作区授权=近期活跃工作区或已有项目桶；PUT 拒绝 | `lib/routes.js#L247-L370`、`#L1-L15`；`lib/store.js#L730-L790` |
| 面板/设置页/侧栏 | UI | 记忆浏览、搜索、Hot Memory、诊断、手工新增/编辑/置顶/归档/恢复/替代、复制来源标识；0.9.6 左侧全局面板；设置页/插件详情页 | README L55-L120；`lib/client.js` |
| `dsh-memoir-repair` | npm bin | 修复 0.8.1–0.9.0 旧会话异常回执；`--apply --host-stopped`；只处理活动原生 `session.v4.jsonl[.zstd]`；白名单宿主版本；128MiB 上限 | README L190-L200；`scripts/repair-session-receipts.mjs`；`SESSION_RECOVERY.md` |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `systemPrompt.section` | `name='plugin:dsh-memoir'`，**order 150**，`interpolate:false`；text = 记忆规则（guidance）+ 标题 + Hot Memory；`announceToAgent=false` → 空串；先 `touchWorkspace(cwd)` 记录可信工作区（供 Web 写授权）；新会话按预算构建；Hot Memory 首次组装后冻结 | `lib/index.js#L40`、`#L94-L116`、`#L347-L366`；case a4 |
| `agent/turn-stopping` | 自动蒸馏：过滤 disabled/subagent/aborted/无活动投影/已保存/重复提醒；按 `every`、`minTools`、`cooldownMin` **AND**；通过后 `agent.followup` 排独立收尾回合（source `dsh-memoir`，`originTurn`）；只有成功提交提醒才更新冷却；不 steer 原答复 | `lib/autodistill.js#L1-L30`、`#L60-L90`、`#L129-L190`；case a9 |
| `tools` | 3 个工具；`ctx.effect` 注册；语言变化时销毁并整组重注册（工具名/参数名不变，只换描述/文案） | `lib/index.js#L221-L251`；case a3 |
| `webServer` | `/api/dsh-memoir/*` 前缀路由；写需 JSON content-type；工作区授权；读无额外鉴权（同源） | `lib/index.js#L318-L335`；`lib/routes.js` |
| `settings` | `$DSH_HOME/dsh-memoir.settings.json`；GUI 覆盖持久化并即时生效；`reset` 回 profile 值；`volatile`? 设置存储；跨进程无刷新/冲突检测 | `lib/settings.js#L1-L30`；README L169-L190 |
| `session` | 快照 key = `sessionId` + `cwd`；fork/新 session id 不借用父快照；工具 cwd 取 `session.header.cwd`（原项目；切换执行目录不改归属）；`touchWorkspace` 记录；`snapshotManager.clear()` 语言/设置变更时 | `lib/snapshot.js#L131-L139`；`lib/index.js#L94-L120` |
| `agent/disposed` | 清 gate 状态（`onDisposed`） | `lib/autodistill.js` |
| `approval` | 无审批；写后回执 `persisted`；相似候选需显式 resolution（治理门） | `lib/governance.js` |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 事实源 | `$DSH_HOME/dsh-memoir.json`，JSON store **v4**；整个 JSON 是“全部项目”的全局索引：`projects[key]`（cwd key）+ 条目；**没有独立 global 桶**；`memoir_read scope=global` 是跨项目检索/浏览（无 query 时遍历所有项目）；`scope=all` = 当前项目 + 其余项目去重；`FORMAT_VERSION=4` | `lib/store.js#L22-L30`、`#L186-L195`、`#L672-L714`；`lib/tools.js#L451-L536`；README L64-L90、L169-L190 |
| 条目字段 | `id`、`section`（work/lessons/actions/note）、`title?`、`content`、`time`、`importance`（默认 3）、`pinned`、`status`（active/superseded/archived）、`source {sessionId?, turnId?}`、`supersedes[]`、`tags[]`；`prev`? 旧版本保留（从 `store.js` 的 `prev` 逻辑看）；`updatedAt`? | `lib/store.js#L680-L714`；`lib/tools.js` |
| 投影 | `<项目>/PROJECT_MEMORY.md`（从 JSON 重生成，人读/Git，不独立编辑；手改会被覆盖）；工具结果里的 `globalIndex` 是 **JSON store 文件路径**，不是另一份全局索引 | `lib/store.js#L25`、`#L794-L810`；`lib/tools.js#L280-L290`；README |
| 快照 | `$DSH_HOME/dsh-memoir.json.snapshots/`（或 `<storePath>.snapshots/`）snapshot v1；按数据源/设置文件 hash、语言、会话 hash 分目录；`MAX_SNAPSHOT_BYTES=256KiB`、`MAX_SNAPSHOT_RECORD_BYTES=2MiB`；POSIX 0700/0600；无自动 TTL；卸载/升级不删 | `lib/snapshot-store.js#L9-L10`；README L169-L190；case checks |
| 设置 | `$DSH_HOME/dsh-memoir.settings.json`（settings v3；legacy v1/v2 兼容）；仅 GUI 覆盖；profile 启动默认；reset 删覆盖 | `lib/settings.js#L17-L30` |
| 作用域 | 项目（按 cwd，会话原始项目；切换执行目录不改归属）；全局（跨项目）；`all`；无用户级；无团队共享；Git 投影可分享 | README；`lib/store.js` |
| 锁/并发 | 记忆 JSON 独占锁+锁内重读；保守回收死亡写者锁；损坏先备份再拒覆盖；设置文件无跨进程锁；Windows 临时 rename 有界重试 | README L169-L190 |
| 导入/导出/备份 | 无自动导入/导出；JSON/设置/快照/MD 可手动备份；升级/卸载不删；修复工具；`store.remove`? 面板删除 | README；未知：备份脚本 |

### 6. 检索与排序
- **BM25**：`k1=1.5`、`b=0.75`；`TITLE_BOOST=2.5`；`EXACT_PHRASE_BOOST=2.0`；`SECTION_BOOST_SCALE=0.1`；`RECENCY_BOOST_SCALE=0.5`；title/body 独立长度归一；保留真实词频（多次出现计多次）。
- **分词**：中文 2/3-gram；Unicode 字母/组合标记/数字；代码/路径标识符；NFC 不改原正文；德语变音/俄语西里尔保留（`lib/retrieval.js`；README）。
- **缓存**：查询 LRU 默认 128；key = epoch + cwd + section + 归一化 query + 1 小时时间桶；`limit`/detail 不进 key；写入 epoch 变化即失效；诊断 hits/misses/evictions/命中率/最近耗时（`lib/retrieval.js#L342-L379`）。
- **召回语义**：`scope=project` 项目内；`global` 全局 Top-K；`all` 先项目再全局去重（非统一全局 Top-K）；无 query 按项目取近期；`section` 过滤；仅 `active`；`limit` 整次调用上限（默认 8/最大 30）；输出预算 16000 字符，按排序顺序追加，超限截断并注明；global 无 query 每项目最多 50 条。
- **Hot Memory 选择**（非 BM25）：`SECTION_WEIGHTS` actions 4.0/lessons 3.5/work 2.0/note 0.5；recency `1/(1+ageDays/30)`；`importance*0.2`；`pinned +2.5`；`note` 不进 Hot Memory；actions/lessons 按分数；work 只出现在 Recent state（最多 3，按时间）；确定性排序（score→time→id）。
- **回退**：无 BM25 命中→无 query 路径按项目近期；无 embedding/跨语言；`scope=all` 去重；无检索结果文案明确。
- **相似候选**（写前）：BM25 候选 24 → 分类（重复/冲突）；score=0.3*bm25+0.35*title+0.35*tokenJaccard；阈值 `duplicateTokenJaccard .78`、`duplicateExactTitleTokenJaccard .45`、`conflictTitleSimilarity .62`、`conflictTokenJaccard .24`、`conflictUntitledTokenJaccard .5`；输出最多 5；精确内容/标题也会被识别。

### 7. 注入与可见面
- **推送**：systemPrompt 段（order 150）：规则 + Hot Memory；有界（target 900 / hard 1200 tokens；CJK≈1 token、其他≈4 字符/token 估算）；只 actions/lessons + recent 3 work；note 排除；超预算跳过小条目或截断首条；无 id/时间戳/重复 section label；确定性渲染；`[Project memory]` 抬头（多语言标题）。
- **冻结**：会话首次组装后快照冻结并持久化（LRU 128）；新写入立即可被工具/GUI 读，但自动注入下一新会话才更新；预算变更不重写既有快照；语言独立快照空间；fork/新 session 不借用；磁盘快照无 TTL。
- **拉取**：`memoir_read`（BM25/近期）、GUI 搜索/浏览、Hot Memory Inspector。
- **来源**：guidance 段说明记忆规则；条目来源 session/turn 存在记忆里（非注入正文）；注入正文不含来源/id。
- **去重/回退**：无注入去重（冻结前缀自然稳定）；未调用无自动回退（规则段教学 + 工具）；`announceToAgent=false` 完全不注入但工具/GUI 可用。
- **顺序**：guidance + heading + hot text；只有一段；`interpolate:false` 保留 `{{...}}` 字面量（旧快照也保留）。

### 8. 写入 / 信任 / 审批
- 显式：`memoir_record`/`memoir_update`；GUI 新增/编辑/置顶/归档/恢复/替代；`memoir_read` 只读。
- 自动：`turn-stopping` 发**提醒**（不直接写）；独立收尾回合作者调用工具才算保存；`autoDistill` 关→手动工具仍可用。
- 写前治理：**仅 `memoir_record`（及 GUI POST）** 走候选（重复/冲突）→ `needs-resolution` 不落盘；必须显式 `update`/`supersede`/`force-record`；`targetId` 必须是候选之一且与观测时一致（`candidateChanged`）；精确内容也当候选；不自动合并/删除；`resolution` 语义：update=改目标（recorded:false）、supersede=新条+旧条标 superseded（recorded:true）、force-record=并存（targetId 不可带）。**`memoir_update` 与 GUI PATCH 不走治理**（可直接改 id/status/supersedes，属可信调用方/已存在条目的编辑口）。
- 冲突/失效/替代：`supersedes[]` 把旧条 status→superseded；`update` 保留 id/time；`status` active/superseded/archived；可恢复；无时间有效期；无软删中间态；**DELETE 是硬删**（无留痕/备份，与归档/替代不同）。
- 来源：Agent 写入保留 session/turn（turn 由 activity 投影+callId 匹配；收尾回合保留 originTurn；缺数据退化为仅 session）；GUI 手工写入不能伪造可信来源（`source` 由 resolveMemorySource 决定；GUI 写入 source? 未逐行核，README 称不能伪造）。
- 外部/共享：无云端/团队；项目绑定会话原始 cwd；`allowedWorkspace`（近期活动工作区或已有项目桶）；提交任意绝对路径不授权；设置无跨进程锁；JSON 有锁。
- 只读：无只读角色；`memoir_read`；归档/被替代仍可查；Status filter。
- 审批：无宿主 approval；治理门即“显式 resolution”；GUI 写入直接落盘（有工作区授权）。

### 9. 生命周期
- 状态：`active`（默认）/`superseded`/`archived`；归档/恢复/替代；记录保留可查；不自动删除；显式 DELETE（API/面板）才硬删；无删除留痕/回收站（未知：是否有确认）。
- 自动蒸馏：AND 门控；idle/aborted/subagent/已成功保存不触发；成功 followup 才起冷却；提醒回合不计入工作回合、不递归；`DistillDiagnostics` 记 outcomes（interval/tools/cooldown/queued/failed/recorded/idle/subagent/aborted/duplicate/distillation/unavailable）与 writes（persisted/afterReminder/failed/canceled/needsResolution/receiptFailed）；`hasWriteReceipt`；失败/待确认不算保存。
- 快照：LRU（`sessionSnapshotMax=128`）；磁盘无 TTL；语言切换清内存快照（`snapshotManager.clear()`）但磁盘按语言分空间；设置/预算变更只影响新快照；损坏/权限/锁/超限→保留原件+进程内冻结+诊断；重启可恢复（持久化基线）。
- 清理：无自动衰减/TTL；无归档自动；卸载不删；修复脚本处理旧会话回执，不改历史记忆。
- 迁移：0.9.6 不迁移 JSON/设置/快照/MD；旧会话异常回执不自动修；DSH 会话迁移另事。
- 防丢：JSON 写锁+损坏备份；快照校验；`candidateChanged`；`persisted` 回执；`receiptFailed` 诊断。

### 10. 配置 / 默认 / 模式
| 配置 | 默认 | 说明 |
|---|---|---|
| `enabled` | true | 工具/路由/prompt 总开关 |
| `language` | zh | Agent 语言 zh/en/de/ru；独立 GUI；切语言重注册工具 |
| `announceToAgent` | true | 注入规则+Hot Memory；关→工具/GUI 仍可用 |
| `autoDistill` | true | 顶层有效工作回合收尾提醒 |
| `autoDistillEvery` | 1 | 每 N 个有效工作回合最多一次 |
| `autoDistillCooldownMin` | 0 | 两次成功提醒最短分钟 |
| `autoDistillMinTools` | 1 | 触发回合最少工具调用 |
| `hotMemoryTokens` | 900 | 新会话目标预算 |
| `hotMemoryMaxTokens` | 1200 | 硬上限（不能小于 target） |
| `readDefaultLimit` | 8 | `memoir_read` 默认 limit |
| `readMaxLimit` | 30 | 整次调用上限 |
| `sessionSnapshotMax` | 128 | 内存快照 LRU（不删磁盘） |
| `queryCacheSize` | 128 | BM25 查询 LRU |
| 常量 | `READ_OUTPUT_MAX_CHARS=16000`；`READ_GLOBAL_MAX_ENTRIES_PER_PROJECT=50`；`MAX_SNAPSHOT_BYTES=256KiB`；`MAX_SNAPSHOT_RECORD_BYTES=2MiB`；`SIMILARITY_POLICY` 阈值；BM25 常量；`RECENT_WORK_COUNT=3` | `lib/tools.js#L40-L41`；`lib/snapshot-store.js`；`lib/similarity.js`；`lib/retrieval.js` |
| 模式 | 显式工具 + 可选自动提醒；Hot Memory 推送；BM25 拉取；scope project/global/all；快照冻结；`announceToAgent` 关=只拉；`autoDistill` 关=只手动 | README |
| 环境 | DSH_HOME（默认 ~/.dsh）；`dsh-memoir-repair` | README |

### 11. 导入 / 导出 / 交接 / 迁移
- 导入：无批量导入；`memoir_record` 一条条写；模板字面量旧快照保留；`PROJECT_MEMORY.md` 手改会被覆盖。
- 导出：`PROJECT_MEMORY.md` 可提交 Git；JSON/快照/设置可手动备份；无命令导出。
- 交接：Hot Memory（新会话预算内接续）+ PROJECT_MEMORY.md（人读）；快照跨重启恢复；`all` 跨项目；无项目指令/简报/worker handoff。
- 迁移：0.9.6 不迁移格式；旧版会话回执修复脚本（非记忆迁移）；DSH 会话迁移另事；备份清单：JSON、设置、快照目录、项目 MD。
- 恢复：损坏先备份再拒覆盖；快照丢失→按当前记忆建一次基线（不从历史 prompt 猜）；进程内冻结回退；诊断。

### 12. 可观测 / 审计
- `/api/dsh-memoir/diagnostics`：storeRevision/autoDistill counts+writes+last/snapshotEpoch/cache stats/snapshotCount/snapshotPersistence/snapshotMax/hotMemory selected+total+estimatedTokens/retrieval diagnostics/snapshot hash+createdAt+storeRevision/config。
- Hot Memory Inspector：当前数据候选、selected/total/tokens（明确不代表已有会话冻结基线）。
- 检索：index/cache hits/misses/evictions/hitRate/last query ms；查询缓存；写入结果/回执（`persisted`、`receiptFailed`）。
- 自动蒸馏：outcome 计数；`needsResolution`/`failed`/`canceled` 区分；保存后宿主仍可能取消（计数可重叠）；提醒与保存关联不证明因果。
- 无独立审计日志/查询账本；无 metrics；GUI 记忆浏览；公告/版本检查（15 分钟缓存，不传记忆/路径）不在记忆本体。
- 未知：无 memory audit 文件；无全量注入记录。

### 13. 未知 / 证据不足
- `memoir_update` **不走**相似候选治理（已核：直接 `store.update`，可改 status/supersedes；`supersedes` 会把目标标 `superseded`）；`status` 切换细节已核；其 `persisted` 回执有。
- GUI 写入 source 的精确取值/是否 `manual` 未核；`memoir_read` 的 `global`/`all` 边界已核（见 §5/§6）。
- API `POST/DELETE /entries`：POST 走 `governedRecord`（可带 resolution/targetId）；PATCH 直接 `store.update`；DELETE **硬删**（`store.remove`，与归档/替代不同）；`prev`/历史版本语义未逐行核。
- `clear`/`snapshot` 在设置变更时的清空范围（`snapshotManager.clear()`）未逐行核；语言快照空间按 README。
- 自动蒸馏的 `reminded`/`distilling`/activity 投影细节未全读。
- 未运行；性能数字来自 README（0.9.6 候选、合成语料、非独立对照）。
- 无导入/导出/团队共享（设计边界）。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | JSON 单一事实源 + Markdown 投影 | 观察：case d1；`store.js` | 真源/投影；建议单真源 |
| 2 | 三通道（JSON/投影/Hot Memory） | 观察：README | 建议拆清职责 |
| 3 | Hot Memory 预算（900/1200）+ 选择权重 | 观察：`selector.js` | 推送预算/关闭；建议可调 |
| 4 | 会话冻结快照 + LRU/磁盘 | 观察：case d3；`snapshot.js` | 冻结/实时；建议冻结（缓存） |
| 5 | 快照持久化/恢复/上限/无 TTL | 观察：`snapshot-store.js` | 备份/TTL；建议无 TTL+可人工清 |
| 6 | BM25 多语言（title 2.5×/LRU/epoch） | 观察：`retrieval.js` | 词法/向量；建议词法起步 |
| 7 | 写前相似/冲突候选 | 观察：`similarity.js` | 候选阈值/关；建议开 |
| 8 | 显式 update/supersede/force | 观察：`governance.js` | 强制/建议/关；建议强制 |
| 9 | 来源 session/turn | 观察：`resolveMemorySource` | 建议保留；缺数据降级 |
| 10 | 自动蒸馏 AND 门控+独立回合 | 观察：case d5；`autodistill.js` | 开/关、频率；建议默认开但可见 |
| 11 | 提醒/保存解耦+写回执 | 观察：`DistillDiagnostics` | 建议保留，避免把提醒当保存 |
| 12 | importance/pin/status/supersede | 观察：`store.js` | 字段可配；建议默认 |
| 13 | 归档/恢复/替代历史 | 观察：`MEMOIR_STATUSES` | 保留/清理 |
| 14 | 设置热覆盖+恢复启动 | 观察：`settings.js` | 建议保留 |
| 15 | 工具语言热切换（重注册） | 观察：case d6 | 建议保留 |
| 16 | 诊断/Inspector | 观察：`routes.js`/`index.js` | 建议保留（可观测） |
| 17 | `interpolate:false` 字面量防注入 | 观察：`index.js#L40` | 建议保留 |
| 18 | 旧会话修复脚本 | 观察：README/`scripts` | 建议作为维护工具，不进主流程 |
| 19 | scope all 去重/输出预算 | 观察：`tools.js` | 建议保留 |
| 20 | 无云端/无 embedding 的本地优先 | 观察：README | 建议默认；外部同步另加 |

**未纳入（纯项目/任务/界面）：** 面板布局/侧栏/全局面板/设置页、更新公告/版本检查、主题/图标、host 版本兼容、会话迁移、聊天/会话 UI、项目列表/侧栏滚动位置、可访问性/语言 GUI、`dsh-memoir-repair` 的会话恢复运维（仅在 §3/§11 列）。

---

## 6. c-9f06711b88 — dsh-projects-mode（0.4.0）

### 1. 角色与纳入范围
- 角色：**项目模型/指令 PRJ-1** + **注入 MEM-4**；MEM-2/6、CTX-2 次映射。核心是“轻量项目分组 + 指令/记忆/简报注入”，**无模型工具**。
- 可见性：`case.md` + `lib/index.js`、`lib/client.js`、README。未运行。

### 2. 记忆相关模型工具
- **0 个模型工具**（`inject=[]`；无 `ctx.tools` 注册）。记忆/指令只能由浏览器 REST 写、由 `systemPrompt` + `agent/pre-step` 注入；模型不能自己写项目记忆（只能通过用户/UI）。
- 证据：`lib/index.js`（无 tools 注册）；case envelope `tools:0`。

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| `/projects-mode/api/state` | GET | 返回 projects/assignments/persistOk/file；**含 memory/instructions 全文**给页面 | `lib/index.js#L680-L700` |
| `/projects-mode/api/create` | POST | 建项目（name≤60、desc≤500、workspace；instructions/memory 初始空） | `lib/index.js#L628-L648` |
| `/projects-mode/api/update` | POST | 改 name/description/**instructions≤8000**/**memory≤32000**/workspace/autoBrief；直接保存 | `lib/index.js#L650-L670` |
| `/projects-mode/api/delete` | POST | 删项目；清 assignments；修剪简报缓存；**不动会话** | `lib/index.js#L672-L690` |
| `/projects-mode/api/assign` | POST | 手动归属/移出；移出写 `optOut`；手动归入清 `optOut` | `lib/index.js#L652-L672` |
| `/projects-mode/api/cleanup` | POST | 清失效归属（+启动时一次） | `lib/index.js#L673-L678`、`#L781-L785` |
| `/projects-mode/api/sessions` | GET | 最近 200 会话（过滤子代理）含 projectId/标题/活跃 | `lib/index.js#L726-L734` |
| `/projects-mode/api/project-of` | GET | 按 sessionId 解析所属项目 | `lib/index.js#L741-L757` |
| 面板（client） | UI | 管理台：项目/指令/记忆编辑、自动简报开关、token 估算（>1500 黄/>4000 红）、项目详情每步上下文≈N tokens、会话徽标、过滤器、清理失效、新建会话并写归属、隐藏侧栏状态 | `lib/client.js`；README L10-L40 |
| 命令 | — | 0 | case |
| CLI | — | 无 | 未知：无 bin |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `systemPrompt.section` | `name='projects-mode:context'`，**order 300**；按 `assembleContext.scope` 的 sessionId 解析项目；返回“项目名 + 简介 + 完整指令”；无项目→空串；每次模型组装实时渲染；缺 systemPrompt 只告警禁用 | `lib/index.js#L320-L337`、`#L444-L464`；case a3/a5 |
| `agent/pre-step` | 每步：`resolveProject` → `memoryBlockText`（`[项目共享记忆 — 来自项目「X」，与最新指令冲突时以最新为准]`）→ 若 `autoBrief` 生成/缓存简报 → 删除所有 `source.kind='projects-mode/memory'` 与 `'projects-mode/brief'` 的旧消息 → 在最前 `unshift` 插入简报（前）再记忆（后，更靠近当前对话，冲突时优先）；`source.form='context'`；空记忆不插；失败返回原决策；无项目返回原决策 | `lib/index.js#L470-L534`；`lib/index.js#L339-L347`；case a5 |
| `session` | 归属解析：手动 `assignments` 优先 → `optOut` 直接 null → `workspace` 最长前缀（`resolveProject`/`workspaceRuleMatches`）；`cwd` 索引每次 listSessions 重建；活跃时间取日志 mtime（5s 缓存）；`listSessions` 过滤子代理；最近 200 | `lib/index.js#L209-L240`、`#L147-L200`；README L33-L45 |
| `webServer` | 精确路由；`guarded`：loopback 远程地址 + Host（127.0.0.1/[::1]/localhost）+ Origin 同源（若有 Origin）；body ≤256KB；`POST` 写；缺 webServer 直接禁用 API | `lib/index.js#L553-L590`、`#L560-L612`；case a6 |
| `approval` | 无审批；写是用户 UI 行为 | — |
| 无 tools/hooks | 无 `tools`、`fs/observed`、`turn-stopping`、`skills`、`schedule` | 未知：无 |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 单 JSON | `~/.dsh/.dsh-projects.json`（`DSH_PROJECTS_FILE` 可覆写）；`version:4`；`projects[]`、`assignments{}`、`optOut{}` | `lib/index.js#L25-L45`、`#L72-L104`；case a7/a12 |
| project 字段 | `id`、`name`（≤60）、`description`（≤500）、`instructions`（≤8000）、`memory`（≤32000）、`autoBrief`（默认 true）、`workspace`（≤500）、`createdAt` | `lib/index.js#L47-L60`、`#L650-L666` |
| 类型 | 单 JSON；`memory` 是**一段自由文本**（Markdown），不是结构化文件/节；无条目级 id/来源 | `lib/index.js#L47-L60` |
| 事实源 vs 派生 | JSON 是唯一事实源；`brief` 是从会话标题+首条真人请求派生的缓存（30 分钟，≤300 条），不落盘；token 估算为 UI 派生 | `lib/index.js#L388-L431` |
| 作用域 | 项目级；`assignments` session→project；`optOut` session→true；`workspace` 路径自动归属；无用户级/全局记忆 | 同上 |
| 原子写 | 临时文件 `DATA_FILE + '.tmp-'+Date.now()` + rename；失败 `persistOk=false`；无跨进程锁；内存状态为权威；外部编辑需重启/等重新加载 | `lib/index.js#L72-L104`；README；case d4 |
| 备份/导入导出 | 无；卸载保留 JSON；删除项目只删分组 | README；`lib/index.js#L672-L690` |

### 6. 检索与排序
- 无检索：指令/记忆整段注入；简报派生：取项目最近 6 个其它会话，标题截 40 + 相对日期 + 首条“真人”请求截 160；`firstUserAsk` 跳过 `source.kind` 非 human/user 的合成消息；`text.length>=6`；无模型调用；按活跃排序（session 日志 mtime）；列表最多 200。
- 无 BM25/向量/结构化查询；无预算截断（编辑器 token 估算仅提示）；memory 32k/instructions 8k 是写入上限，不是注入预算。
- 归属：手动优先；`optOut` 优先于自动；最长路径前缀；`workspaceRuleMatches`（`lib/index.js#L209-L240`）。
- 回退：简报失败→空块；无项目→不注入；`systemPrompt` 不可用→指令禁用；`pre-step` 异常→原决策。

### 7. 注入与可见面
- **推送**（唯一通道）：指令 = 系统提示动态段（每步重渲染，改完立即生效，所有项目会话）；记忆 = 带 `source.kind='projects-mode/memory'` 的 user 消息（每步删除旧块、原位重插）；简报 = `projects-mode/brief`（每步重插，缓存 30min）；顺序：brief 先、memory 后（更靠近当前对话的记忆优先）。
- **冻结/原位**：不冻结；每步实时；清空记忆→下一模型步骤自动移除；压缩后仍能重插（source 标记认领）。
- **拉取**：无工具；模型不能查项目记忆；无按需读取；面板/API 是人的写入口。
- **来源/标记**：memory 块抬头“项目共享记忆…与最新指令冲突时以最新为准”；brief 抬头“自动生成自…最近的会话…无需重复询问背景”；`source.form='context'`；无逐条来源/无 id。
- **去重**：只按 source.kind 丢旧块；无内容哈希；无预算/去重；brief 缓存按 TTL。
- **未调用回退**：不适用（总是推送）；预算无硬上限；失败→空块/原决策。
- **压缩**：每步重插，所以 auto-compact 后仍存活（README/case）；若宿主压缩只保留摘要，步骤里的记忆块会被 pre-step 再插回当前项目文本（未运行验证）。

### 8. 写入 / 信任 / 审批
- 写入仅浏览器 UI/REST：`/update` 直接改 instructions/memory/autoBrief/workspace；无审批、无确认（除删项目两次确认在 UI；API 无）；无 `userRequested`；无来源角色。
- 信任：无来源/无验证；记忆是用户手写/粘贴；“最新指令优先”是唯一冲突规则；无版本/无 lastWriter；无审计。
- 外部/共享：本机 JSON；同源/loopback+Host+Origin 防跨站；无只读共享；无团队。
- 只读：无授权分级；任何能访问 loopback+同源 UI 的人可写；`api` 无会话身份；`assign` 可被本机脚本调用（无 Origin 但 loopback）。
- 冲突：单进程内存权威；多实例/外部编辑可能覆盖/不一致；无锁；`persistOk` 反馈。
- 审批：无 approval；无 confirm（除 UI 删除两次确认）。

### 9. 生命周期
- 无衰减/TTL/归档/清理记忆；清空记忆=自动移除注入；删项目=删分组+assignments；`cleanup` 清失效 assignments；启动 prune；`optOut` 持久；`autoBrief` 开关；brief 缓存修剪；无记忆版本/历史。
- 归属：会话删除后失效项留到 prune/cleanup；`assign` 移出写 optOut；手动归入清 optOut。
- 失效：无记忆失效/替代；README 数据 v2 vs 源码 v4（`optOut`）。

### 10. 配置 / 默认 / 模式
| 项 | 观察默认 | 证据 |
|---|---|---|
| 配置对象 | 无 `Config`；无 profile 配置；`inject=[]` | `lib/index.js` |
| 数据文件 | `DSH_PROJECTS_FILE` 环境变量或 `~/.dsh/.dsh-projects.json` | `lib/index.js#L25-L28` |
| instructions | 8,000 字符 | `#L660` |
| memory | 32,000 字符 | `#L660` |
| autoBrief | 默认 true（`p.autoBrief !== false`） | `#L59-L60` |
| 字段上限 | name 60/desc 500/workspace 500 | `#L650-L666` |
| 其他常量 | `API_PREFIX='/projects-mode/api'`；`SECTION_NAME='projects-mode:context'`；`SECTION_ORDER=300`；`BODY_LIMIT=256KB`；`BRIEF_TTL_MS=30min`；`BRIEF_CACHE_MAX=300`；`ACTIVITY_TTL_MS=5s`；brief 会话数 6、ask 160、title 40 | `#L25-L55`、`#L388-L431` |
| 模式 | 无记忆模式；`autoBrief` 开/关；`optOut`；`curated`? 无；只推不拉；指令=system prompt vs 记忆=pre-step | 见上 |
| 环境 | `DSH_PROJECTS_FILE`；无其他 | — |

### 11. 导入 / 导出 / 交接 / 迁移
- 导入：无；用户手动写/粘贴；无模型写。
- 导出：JSON 可拷贝；无命令。
- 交接：**自动简报**=从最近 6 会话标题+首条请求蒸馏的交接摘要（约千 token）；新会话第一步注入；`autoBrief` 可关；不拖老会话；无项目文档/repo memory。
- 迁移：README 称 v2 schema，源码 v4（`optOut`）；读旧 JSON 时补 `version:4`；无迁移工具；无备份。
- 恢复：`persistOk`；`loadData` 失败只日志；无损坏备份。

### 12. 可观测 / 审计
- 无记忆审计/统计/账本；编辑器 token 估算与“每步上下文≈N tokens”；项目详情行；简报缓存；`persistOk/file`；控制台错误；无日志/查询记录。
- README 称“真实活跃时间/日志 mtime”；会话元数据；无读取计数。
- 无 metrics/health。

### 13. 未知 / 证据不足
- 未运行 DOM 注入/API/简报；`firstUserAsk` 的真人判定只读部分；brief 质量/长度。
- 无硬上限：代码里未见超 1500/4000 强制截断/拒绝（只变色+估算）；memory 32k 写入上限不等于注入 token 上限。
- README v2 vs 源码 v4；无跨进程锁；无 Origin 的本机调用可写（设计边界）。
- 客户端 token 估算函数细节未逐行核（`estTokens`）；brief 缓存修剪细节；`pruneDeadAssignments` 判活规则。
- `systemPrompt` 缺省时“指令禁用”但仍插 memory/brief? 代码：pre-step 照常；`sp` 缺失只警示。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | 指令常驻 system prompt 动态段 | 观察：case d1 | 指令走系统提示/首条消息；建议动态段 |
| 2 | 记忆带 source 标记每步原位替换 | 观察：case d2 | 首轮/每步/重插；建议每步（可变） |
| 3 | 指令与记忆双通道 | 观察：`index.js#L444-L534` | 建议拆稳定/易变 |
| 4 | 自动简报（最近 6 会话标题+首条请求） | 观察：`buildBriefing` | 开/关；建议默认开 |
| 5 | 简报缓存 30min/300 | 观察：`L59-L60` | 可调 |
| 6 | 工作目录最长前缀自动归属 | 观察：case d3 | 手动/自动/最长前缀；建议手动优先 |
| 7 | 手动移出 optOut | 观察：`assign` | 建议保留 |
| 8 | 单 JSON + 原子写 | 观察：case d4 | 单文件/SQLite；建议单文件 |
| 9 | 清理失效归属（启动+手动） | 观察：`cleanup` | 建议保留 |
| 10 | loopback+Host+Origin+256KB | 观察：case d6 | 建议保留；建议补 CSRF token |
| 11 | 记忆/指令 token 估算+变色 | 观察：README | 仅提示；建议加硬上限选项 |
| 12 | 会话徽标/事件驱动刷新 | 观察：README | 归 UI |
| 13 | 项目内新建会话+立即归属 | 观察：README | 归 PRJ/SES |
| 14 | 项目详情每步上下文成本 | 观察：README | 可观测；建议保留 |
| 15 | `autoBrief` 每项目开关 | 观察：`cleanProject` | 建议保留 |
| 16 | 无模型工具（只推） | 观察：case | 推/拉；建议作为“轻量模式” |
| 17 | 记忆冲突优先级（memory 后于 brief） | 观察：case d2 | 建议明确 |
| 18 | 项目删除只删分组 | 观察：`remove` | 建议保留 |
| 19 | 与 `DSH_PROJECTS_FILE` 可移植 | 观察：`L25-L28` | 建议保留 |
| 20 | 无跨进程锁的边界 | 观察：源码 | **建议不要照搬**：加锁或单实例 |

**未纳入（纯项目/任务/界面）：** 项目全屏管理台、DOM/MutationObserver 注入、会话徽标、项目内新建会话、打开最近会话、会话列表过滤、侧栏状态隐藏、项目排序/活跃时间、删除两次确认 UI、会话跳转、项目名/简介展示（除注入文本）。

---

## 7. c-f47c539f0d — dsh-projects（0.3.2）

### 1. 角色与纳入范围
- 角色：项目协调/Worker 编排 PRJ-3 + **共享记忆 MEM-6**；PRJ-1/2/PRJ-6 次映射；写路由 SAFE-3 次映射。
- 可见性：`case.md` + `host/index.js`、`client/index.js`、`README.md`、`docs/DESIGN.md.txt`、`package.json`。未运行。

### 2. 记忆相关模型工具
| 名称 | 读/写/管理 | 作用/关键行为 | 证据 |
|---|---|---|---|
| `projects_memory` | 读/写/管理 | action：`index`（文件列表：name/description/size/date；含 archive 摘要）、`search`（关键词匹配 name/description/body，仅返回名称/描述/大小，不返正文；≤10）、`read`（按 name 返回正文；不带 name=索引；归档可读并标注）、`append`（追加到文件，不存在则建）、`write`（整文件替换）、`delete`（删文件）；`project_id` 必填；`name`/`description`/`type`/`query`/`text`；`section` 为旧别名 | `host/index.js#L3803-L3888` |
| `projects_get` | 读 | 返回项目指令/工作区/任务 + **共享记忆索引**（不含正文）；供 coordinator 按需再 `projects_memory read`；`include_resolved` 可选 | `host/index.js#L3664-L3688`；`#L3463-L3525`；README L161-L170 |
| `projects_update` | 写/管理 | 更新项目；含 `memoryBudget`（4000–200000，默认 64000）、`autoCompact`（默认 true）、`worktreeIsolation` 等；`memoryBudget` 变更影响后续压缩 | `host/index.js#L3609-L3662`；`#L1783-L1786`；`#L1813-L1816` |
| `projects_dispatch` | 写/编排（碰记忆） | 启动/续跑 worker；worker 提示只注入**记忆索引**（`memoryIndex(memoryFiles)`，≤4000 字符）+ 项目指令+任务简报；`note` 续跑保留上下文；派发返回立即 | `host/index.js#L3890-L3920`；`#L2531-L2575`；README L183-L190 |
| 其余 4 工具 | — | `projects_list`/`projects_create`/`projects_add_task`/`projects_update_task` 是项目/任务；`projects_create` 也接受 `autoCompact`/`memoryBudget`/`worktreeIsolation`，`goal`（指令）≤16000，进入 worker 提示 | `host/index.js#L3527-L3607`、`#L3690-L3800`；不纳入记忆（但 instructions 进入 worker 提示） |

### 3. 命令 / CLI / HTTP / 面板
| 入口 | 类型 | 记忆相关行为 | 证据 |
|---|---|---|---|
| 宿主命令 | — | **0** | case envelope |
| `GET /projects-api/projects/:id` | HTTP | 返回项目 + `memory` 元数据（file 列表/索引/total/budget；**不含正文**）；`GET /projects/:id/memory` 返回 memory payload + 索引文本；`GET /projects/:id/memory/:name` 返回单文件正文（归档也可读，标 `archived`）；`GET /memory/MEMORY.md` 只读索引 | `host/index.js#L3250-L3365`；`#L1670-L1730` |
| `POST /projects-api/projects/:id/memory` | HTTP | 页面写一个主题文件（`text` 必填、`name`、可选 description/type）；写后 `afterMemoryWrite`（超预算自动压缩）；需 JSON content-type + `x-projects-api` 头 | `host/index.js#L3272-L3306`；`#L3181-L3202` |
| `DELETE /projects-api/projects/:id/memory/:name` | HTTP | 删主题文件；索引文件名拒绝（`MEMORY_INDEX_READ_ONLY`）；写头校验 | `host/index.js#L3355-L3368` |
| `PATCH /projects-api/projects/:id` | HTTP | 改项目含 `memoryBudget`/`autoCompact`（写头校验） | `host/index.js#L3262-L3272`、`#L1813-L1816` |
| 面板（client） | UI | 共享记忆：文件列表、预算/字符、索引只读、查看/编辑/删除文件、归档只读、超预算/压缩提示；项目设置含 memoryBudget/autoCompact | `client/index.js`（memory 文案 L65-L90、L226-L240） |
| 其他路由 | — | 任务/审批/worker 会话/项目归档；`?session=archive` 只归档该任务子会话；写路由需头；读 GET 无 CSRF | `host/index.js#L3181-L3202`、`#L3340-L3405`；README L225-L240 |

### 4. 宿主接缝
| 接缝 | 注入/行为 | 证据 |
|---|---|---|
| `systemPrompt.section` | `name='projects:coordinator'`，**order 700**；全局注册，但 provider 只对 `coordinatorSessions` 中记录的 Session 返回文本；其它 Session 空串（字节级不变）；内容=`你是协调者` + 规则（只拆/派/复核、规则 5 共享知识、审批、续跑判据、简报写法等）；**不含项目记忆正文**；空串由渲染器丢弃 | `host/index.js#L234-L236`、`#L2443-L2528`、`#L3922-L3975`；case a4/a9 |
| 无 pre-step | 记忆**不**在 coordinator 每步注入；coordinator 通过 `projects_get`/`projects_memory` 拉；项目目标/任务列表在首条 user 消息（页面 board snapshot）而非系统提示（避免前缀每步变） | `host/index.js#L2438-L2445`；README L183-L190 |
| `subagent` / worker | `dispatch` 用 `subagents.startActivation({provider:'spawn',parent,delivery:'parent'})`；worker 提示在启动时组装：项目指令 + 记忆索引 + 任务简报 + 工作目录/分支 + 写记忆指引；worker 独立上下文；`subagent/end` 把最后一条消息写回任务输出；无自动记忆注入到 worker 正文 | `host/index.js#L2531-L2575`、`#L2913-L2935`、`#L3979-L3989`；case a5/a7/a12 |
| `tools` | 8 个 `projects_*` 工具；coordinator 可用全部；worker 可用 `projects_memory` 等（工具面共用）；无工具可见性隔离证据 | `host/index.js#L3527-L3920`；未知：worker 工具 allowlist |
| `webServer` | `/projects-api` 前缀路由；写路由 `requireWriteHeaders`（JSON content-type + `x-projects-api: 1`）；`BODY_LIMIT`；读无头校验；无 loopback/Host/Origin 校验（与 projects-mode 不同） | `host/index.js#L36-L50`、`#L3181-L3202`、`#L3940-L3960` |
| `approval` | manual 模式下任务派发前需人工批准（任务 `approved`）；这是任务审批不是记忆写审批；记忆写无审批 | `host/index.js#L2788-L2840`；README L195-L203 |
| `schedule` | 无；worker 进程内 subagent，无云端/定时 | README L240-L260 |
| `worktree` | 每任务可选 worktree；不影响记忆 | README L248-L260 |

### 5. 存储与格式
| 项 | 内容 | 证据 |
|---|---|---|
| 位置 | `$DSH_HOME/projects/<projectId>/`：`project.json`、`memory/MEMORY.md`（生成索引，只读）、`memory/<name>.md`（每主题一文件）、`memory/archive/`（整文件归档）；旧 `memory.md`/`memory-archive.md` 迁移；`memory.bak.md` 迁移前备份 | `host/index.js#L255-L300`、`#L660-L700`、`#L1206-L1265`；README L211-L224；**注意 README 旧描述见 §13** |
| 记忆文件格式 | frontmatter：`name`、`description`、`type`（默认 `reference`；≤40 字符，自由字符串）、`modified`（ISO）；空行后正文；无 frontmatter 也可读（文件名/首行/mtime 兜底）；正文 ≤`MAX_MEMORY=200,000` 字符（超出截尾并警告）；文件名 slug ≤60；description ≤80 字符 | `host/index.js#L80-L123`、`#L673-L700`、`#L847-L935`、`#L1380-L1420` |
| 索引 | `memory/MEMORY.md` 由 `writeMemoryIndex` 每次 mutation 重写；`MEMORY_INDEX_LIMIT=4,000`（worker 提示）、`MEMORY_INDEX_TOOL_LIMIT=8,000`（工具）；降级梯：全量→去描述→仅标题→截断并计数；stale 文件（name/desc/首行含 `[superseded]`/`[archived]` 或名称含 superseded/archived token）不进索引/搜索，但工具索引脚注列名（≤500 字符）；`search` 只列不正文；读归档标注 | `host/index.js#L1005-L1075`、`#L1120-L1160`、`#L1266-L1320` |
| 事实源 vs 派生 | 每主题 `.md` 是事实源；`MEMORY.md` 是生成派生（只读）；`memory/archive/` 是归档事实；`project.json` 存任务/配置（含 `memoryBudget`/`autoCompact`/`lastCompaction`） | `host/index.js#L660-L676`、`#L1700-L1730` |
| 作用域 | 每项目独立；无全局/用户/团队；legacy 迁移按项目；worker/coordinator 共享同项目记忆 | 同上 |
| 备份/恢复 | `memory.bak.md` 是 legacy 迁移前镜像（**不是每次压缩备份**）；压缩前无备份文件，靠移动前规划+写后校验+失配回滚（把已移文件移回）；`lastCompaction` 记录 before/after/archived/at；归档可读；无自动备份/TTL | `host/index.js#L1540-L1650`、`#L1206-L1265`；**case/README 有偏差，见 §13** |
| 写锁 | 每文件 `beginWriteLock`（`memoryWriteKey(id,name)`）；`append` 整个读改写持锁；`write` 持锁；索引生成在写后；无跨进程锁（未知） | `host/index.js#L1322-L1450` |

### 6. 检索与排序
- 无 BM25/向量/语义；`action=index` 列 live 文件（name/description/size/date）+ 归档摘要（标题）；`action=search` 是**大小写不敏感子串**匹配 **live** 文件的 name+description+body，只返回名称/描述/大小，最多 `MEMORY_SEARCH_LIMIT=10` 个，其余计数；**search 不搜归档**；`read` 按 name 精确，live 找不到再回退 `archive`（注明 Archived）；stale 隐藏（不列入 live）。
- 索引有确定性降级梯 + 预算（4k worker / 8k tool）；worker 只拿索引；coordinator 通过 `projects_get` 拿索引（≤8k）；**无排序/分数**。
- 归属：无（每项目固定）。
- 回退：无正文→按 name read；归档仍可 read；读不到给出文件清单；`projects_get` 隐藏 resolved 任务（只控制台账）。

### 7. 注入与可见面
- **推送**：仅 worker prompt 的**索引**（name/description/size/date，非正文）+ 项目指令 + 任务简报 + 写记忆指引；coordinator 只拿到系统提示规则 + 首条 user 消息（board snapshot，含任务/目标）；**不注入记忆正文**；`projects_get` 可拉索引。
- **拉取**：`projects_memory read/search/index`（worker/coordinator/页面）；页面读`.
- **来源标记**：无 per-entry 来源/作者；只有文件 frontmatter name/description/type/modified；索引抬头说明“index not contents…read before relying”；归档读时注明；stale 文件脚注。
- **去重**：无（按文件名覆盖）；`append` 语义；重名归档用 `uniqueArchivePath`。
- **未调用回退**：worker 可能只看标题就行动（case failures 明说）；无自动提醒/无读取计数；coordinator 规则要求读。
- **压缩**：与压缩无关；记忆索引每次 worker 启动时从文件重建（新鲜）；coordinator 需 `projects_get` 刷新；无会话内缓存/冻结。
- **顺序**：worker prompt：语言规则→项目指令→共享记忆索引→任务→如何工作（含“结束前 append”）；coordinator 规则在系统提示，任务/目标在首条 user 消息。

### 8. 写入 / 信任 / 审批
- 显式：worker `append`（主要）、coordinator/页面 `write`/`append`/`delete`；`projects_memory delete` 删文件；页面 POST 写一个文件；索引只读。
- 自动：worker 被提示“结束前 append 发现/决策/gotcha”；无自动抽取/无 LLM 蒸馏；无逐条审批；`append` 整文件读改写+锁。
- 写前守卫：`memoryBudget`/`autoCompact`；`MAX_MEMORY` 单文件截尾；`name` slug；`description`/`type` 截断；页面写 CSRF 头 + JSON；路由索引只读；无 `userRequested`/无来源角色/无审批。
- 冲突/失效/替代：无乐观锁/无版本/无 expectedHash；并发靠 per-file 进程内锁（多进程未知）；stale 是文件内容/文件名标记，需人工/协调者写 `[superseded]`；无软替代字段；归档是整文件移走；删除直接删。
- 外部/共享：仅本机；无团队/只读共享；归档可读（read 回退；index 列名）但 search 不搜；页面/worker/coordinator 共用。
- 只读：索引只读；归档只读（页面）；无角色。
- 审批：任务派发 manual 审批（不是记忆）；记忆写无需审批（case failures 明说“需信任 worker”）。

### 9. 生命周期
- 压缩：`afterMemoryWrite`：每次 append/write（工具/页面）后，若总字符 > `memoryBudget`（默认 64,000；clamp 4,000–200,000）且 `autoCompact !== false`，`compactMemory`：目标 60%（`MEMORY_TARGET_RATIO=0.6`）；`planFileArchive` 从最旧整文件移，保留最新；**单文件永不拆**，最新文件即使超目标也保留；移动到 `memory/archive/`；重写索引；重读校验；失败/失配→把移走文件移回+重生成索引；`lastCompaction` 记录；`compacting` 单飞；`skipped` = under_budget/nothing_to_archive/in_flight/error；`compactionNote` 回执；若仍超预算注明“剩余文件太大”。
- 归档/删除：整文件归档（永不再注入）；`projects_memory delete` 删；`memory/archive/` **可读**（read 回退；index 列归档标题；**search 仅 live**）；无 TTL/无自动清理；`memory.bak.md` 仅 legacy 迁移；`[archived]`/`[superseded]` 文件可隐藏。
- 失效/替代：人工标记；无自动失效；无软删除/恢复（除迁移）；无版本历史（文件名覆盖）。
- 迁移：legacy `memory.md` `## ` 节 → 每节一个 `memory/<slug>.md`，标题保留为正文 `# 标题`；首行→description；日期→modified（按位置 +1s）；preamble→`preamble.md`；旧 `memory-archive.md` → `archive/legacy-memory-archive`；`memory.md`→`memory.bak.md` 使迁移幂等且可逆（`mv memory.bak.md memory.md` + 删 `memory/`）。
- 状态机：无（文件级）；任务状态机不纳入。

### 10. 配置 / 默认 / 模式
| 项 | 观察默认 | 证据 |
|---|---|---|
| `memoryBudget` | 64,000（4,000–200,000） | `host/index.js#L73-L90`、`#L1547-L1549` |
| `autoCompact` | true | `#L534`；`#L1813` |
| `MEMORY_TARGET_RATIO` | 0.6 | `#L90` |
| `MAX_MEMORY` | 200,000（单文件） | `#L81` |
| `MEMORY_INDEX_LIMIT` / tool | 4,000 / 8,000 | `#L106-L108` |
| `MEMORY_DESCRIPTION_MAX` | 80 | `#L115` |
| `MEMORY_SEARCH_LIMIT` | 10 | `#L117` |
| `MEMORY_NAME_MAX` / `TYPE_MAX` | 60 / 40 | `#L689-L691` |
| stale markers | `[superseded]`、`[archived]`；名称含 superseded/archived token | `#L123`、`#L843-L855` |
| concurrency | 1–8，默认 2（`MAX_CONCURRENCY=8`） | `host/index.js#L144`、`#L521`；README |
| autonomy | manual（默认）/auto | README；`coordinatorRules` |
| worktreeIsolation | 默认关（按任务 opt-in） | README；`#L161-L168` |
| instructions 上限 | 16,000（`MAX_GOAL`；`goal` 字段） | `#L51`、`#L3556` |
| HTTP body 上限 | 2MB（`BODY_LIMIT`） | `#L37` |
| 环境 | DSH_HOME；无插件 config 对象（项目字段即配置） | — |
| 模式 | 索引+按需读；整文件归档；manual/auto；worktree；autoCompact 开关；`memoryBudget` 每项目 | 见上 |
| 无 | 无全局开关、无 embedding、无向量、无自动摘要、无跨项目 | 未知：无 |

### 11. 导入 / 导出 / 交接 / 迁移
- 导入：无文件导入；worker/coordinator 工具写；legacy `memory.md` 迁移；`memory.bak.md` 可手工还原。
- 导出：无；每个 `.md` 文件可直接读/拷；`MEMORY.md` 索引；归档目录；无 CLI。
- 交接：worker prompt（指令+索引+简报+笔记）是唯一交接载体；`projects_dispatch` 的 `note` 续跑保留 worker 上下文；`subagent/end` 回写任务输出（待验收）；coordinator 通过 `projects_get` 重建索引；无 briefing 文档；无跨项目交接。
- 迁移：见 §9；幂等；可逆。
- 备份：无自动；`memory.bak.md` 仅 legacy 前镜像；归档不删；卸载不删（README）。

### 12. 可观测 / 审计
- 项目视图 `formatProject`：`memory: budget …, auto-compaction on/off · last compaction before → after at`；`lastCompaction`；memory payload `total/budget/files`；索引只读。
- 写回执：`projects_memory` append/write 返回字符数 + `afterMemoryWrite` 的预算警告/压缩说明（含 archived 数、重试/in_flight/nothing_to_archive/error）；页面 POST 返回 `compaction`。
- 无读取/查询审计；无来源/作者；无 metrics；`subagent/end` 任务输出非记忆审计。
- 归档可读 + 索引脚注；stale 标记；`search` 计数。
- 无 memory audit 文件；无 DSH 面板统计。

### 13. 未知 / 证据不足（含**源内不一致**）
- **README（及 case.md 继承）说**：`memory.md` 一个文件、`memory-archive.md` 整节归档、`memory.bak.md` 每次压缩前完整备份。**源码实际**：每主题 `memory/<name>.md` + 生成 `memory/MEMORY.md` + `memory/archive/` 整文件；`memory.md`/`memory-archive.md` 只读于 legacy 迁移；`memory.bak.md` 是 legacy 迁移前改名镜像，不是每次压缩备份；压缩是“移动整文件+校验+回滚”，不是“先备份 `memory.bak.md`”。**结论：不要把 case.md 的“压缩前备份 memory.bak.md”写进规格；应写“整文件归档+失配回滚+legacy 镜像”**（case a11 与 README L211-L224 都偏旧）。
- 无 loopback/Host/Origin 校验；写路由靠 JSON+自定义头；`BODY_LIMIT=2MB`（已核 `#L37`）；读路由不做 CSRF 头校验。
- 多进程并发：仅进程内按文件锁；跨进程未知；无 expectedHash。
- `projects_memory` 的工具可见性（worker 能否调所有 projects_*）未核；`projects_create` 的 `memoryBudget`/`autoCompact` 已核（`#L3547-L3605`），完整默认读取链未逐行核。
- `coordinator` 首条消息由页面写 board snapshot（含 goal/任务）；具体格式未全读；dsh-projects 无自动简报。
- 无自动记忆抽取/压缩摘要（设计明确不摘要）；stale 标记的常规操作由谁写（coordinator/人工）未在规则里细化。
- 未运行；并发/压缩/迁移/worker 均为静态。

### 14. 功能候选（8–20）
| # | 候选能力 | 依据/观察 | 建议维度 |
|---|---|---|---|
| 1 | 每主题 Markdown 文件 + 生成索引 | 观察：源码（非 README） | 单文件/多文件；建议多文件+索引 |
| 2 | 索引只注入 worker（name/desc/size） | 观察：`workerPrompt` | 索引/正文/片段；建议索引+按需 |
| 3 | 按需 read/search/index 工具 | 观察：`projects_memory` | 建议保留 |
| 4 | 归档整文件（不拆节/不摘要） | 观察：`compactMemory` | 按节/整文件/摘要；建议整文件（防丢） |
| 5 | 最新文件必留 + 60% 目标 | 观察：`planFileArchive` | 目标 60% 可调 |
| 6 | 失配回滚 | 观察：`compactMemory` | 建议保留 |
| 7 | 单文件 200k 上限 | 观察：`MAX_MEMORY` | 可调 |
| 8 | 索引降级梯（全量→去描述→仅标题→截断） | 观察：`memoryIndex` | 建议保留；4k/8k 可调 |
| 9 | stale 标记隐藏+脚注 | 观察：`isStaleMemoryFile` | 建议保留；需人工维护 |
| 10 | 归档可读 + index 列归档标题（search 仅 live） | 观察：`readMemoryFile`/`memoryIndexForTool`/`searchMemory` | 建议保留；是否让 search 也搜归档可选 |
| 11 | legacy 迁移（节→文件、可逆） | 观察：`migrateLegacyMemory` | 建议保留 |
| 12 | 自动压缩开关+预算 | 观察：`autoCompact`/`memoryBudget` | 建议开；预算可调 |
| 13 | worker 结束时 append 指引 | 观察：`workerPrompt` | 建议保留（需信任） |
| 14 | coordinator 规则里“共享知识” | 观察：`coordinatorRules` 5 | 建议保留 |
| 15 | 页面写 CSRF 双头 | 观察：`requireWriteHeaders` | 建议保留并加 loopback 校验 |
| 16 | 文件锁 + 串行 append | 观察：`withMemoryWriteLock` | 建议保留；跨进程需补 |
| 17 | 索引只读文件保护 | 观察：`MEMORY_INDEX_READ_ONLY` | 建议保留 |
| 18 | 每次写后压缩回执 | 观察：`afterMemoryWrite` | 建议保留（可观测） |
| 19 | 项目归档保留记忆 | 观察：README | 建议保留 |
| 20 | 无逐条审批的共享写 | 观察：case failures | **建议补 SAFE-3 写门**（上游观察，不是推荐默认） |

**未纳入（纯项目/任务/界面）：** 三列看板/项目列表/线程分组、协调者会话创建与聊天、任务派发/审批/依赖/并发、worker 生命周期/worktree/合并、任务结果验收/resolve、会话归档/恢复、模型/推理档选择、i18n、项目归档、工具卡/任务卡 UI、项目设置 UI（除 memoryBudget/autoCompact 行）。

---

## G8. 跨案例对照（记忆维度）

| 维度 | Dot | project-manager | project-memory | causal-memory | memoir | projects-mode | dsh-projects |
|---|---|---|---|---|---|---|---|
| 工具数（记忆相关） | 7（记忆动作在 1 个入口） | 6（记忆=landfill） | 12（记忆=9） | 17 | 3 | 0 | 8（记忆=1+3 碰） |
| 主通道 | 拉（项目）+ 首轮推（个人） | 版本化全文推 + 索引 | pre-step 推（任务卡+门控）+ 拉 | 固定提示+拉 | 系统提示推（冻结）+拉 | system prompt+pre-step 推 | worker 推索引+拉 |
| 系统提示 order | 9000 | 129/130 | 无 | 300 | 150 | 300 | 700 |
| 注入身份 | guidance 段；`dot-living-memory` user 消息 | `systemPrompt.context`; `plugin:dsh-project-manager` 消息 | `plugin:dsh-project-memory` user 消息 | 固定段 | `plugin:dsh-memoir` 段 | 段 + `projects-mode/{memory,brief}` 消息 | 段 + worker prompt |
| 存储 | 每根 SQLite；profile 域；`.agent/memory` 只读 | `~/.ai` MD + 看板 JSON | 分片 JSON + global | 外部 SQLite | JSON + MD 投影 + 快照 | 单 JSON | 每主题 MD + 索引 |
| 写入门 | userRequested+来源+重读+绑定复核 | 唯一通道+flock+hash+full-read+锚点+直写拦截 | 根安全+去重+secret+scope | 软失效/替代+预览+gatekeeping | 候选+显式 resolution | 仅 UI（无模型写） | worker 直接 append（无审批） |
| 过期/衰减 | 容量淘汰+陈旧建议+个人 dreaming | retire/merge/归档（无 TTL） | 90d 衰减+容量删+deleted 5 | sleep 衰减/GC；user_feedback 豁免 | active/superseded/archived；快照无 TTL | 无 | 超预算整文件归档；stale 人工 |
| 检索 | FTS5+词法+CJK | recall 分块+索引 | 词法 4 层+可选 leanvec | BM25+语义 RRF+规则路由+扩散 | BM25+LRU | 无（整段/简报） | 子串 search+索引 |
| 交接 | context_handoff；STATE 随项目 | STATE+[必读]；`/recall`；merge | 任务/资产；global | session_logs（审计）；无 handoff | Hot Memory+MD；新会话 | 自动简报（6 会话） | worker prompt 索引+note |
| 可观测 | 回执/记忆页/陈旧建议 | journal/validate/match/raw | audit+shadow+pm_stats | metrics/debug/recall_audit/prediction | diagnostics+inspector | token 估算 | 压缩回执/lastCompaction |
| 最易误读 | 项目记忆≠个人记忆；不注入项目记忆 | `~/.ai` 非看板；不备份 `memory.bak` | 分片是索引非唯一真源；任务层 | 外部 DB 非 DSH 项目 | 快照无 TTL；全文不注入 | README v2 vs v4；无硬上限 | README 旧 memory.md；无逐条审批 |

---

## G9. 最容易被漏掉的接口 / 功能 top 5

> 选的是“如果只按 MEM-1..7 的粗粒度合并，会漏掉且会影响规格/实现”的点。

1. **项目记忆的“旁路来源/外部约定”**：Dot 的 `.agent/memory/{experience,progress,context}.md` 只读解析 + 陈旧建议归档（`project_memory_archive_stale`）；project-manager 的 `~/.ai` 跨 CLI 共享 + `ai-memory` CLI 子命令（`retire-dir/restore-dir/purge-retired/aliases/validate/import`）+ `log/events.jsonl`；dsh-projects 的每主题 `memory/*.md` + 生成 `MEMORY.md` + `memory/archive/` + legacy 迁移。**MEM-6 只写“STATE.md/Hot Memory/按节索引”，这些是不同提供者的真实形态。**
2. **非工具入口**：`/companion`、`/landfill`+`/recall`、`/tasks insight …`、`/projects-mode/api/*`、`/projects-api/projects/:id/memory*`、`/api/dsh-memoir/*`；以及 `tools/pre-execute` 直写拦截、`agent/turn-stopping` 拉回/蒸馏、`fs/observed` 懒索引、`subagent/end` 回写、`skill` 注册。只列“工具”会漏掉一半写入/触发路径。
3. **写入守卫的“非审批”实现**：Dot `userRequested`+来源角色+`authorizeMutation`+根/文件检查；project-manager `NEED_FULL_READ`/`DROPPED_ANCHORS`/`expectedHash`/`flock`/直写拦截；project-memory 根护栏+secret 扫描+去重/任务可见性；memoir 候选必须显式 resolution + `candidateChanged`；dsh-projects 仅 CSRF 头（无逐条审批）；projects-mode 仅 loopback+Host+Origin。**SAFE-3 若只画成 approval 队列会漏掉这些关键门。**
4. **可观测/恢复闭环**：project-memory 的 `injection-audit.jsonl`+`admission-shadow.jsonl`+`pm_stats`+`deleted.json`+hit/decay；memoir 的 `/diagnostics`+Hot Memory Inspector+`dsh-memoir-repair`+快照无 TTL；causal 的 `/metrics`/`/debug/recall(s)`/`recall_audit`/`prediction_report`/`sleep` 报告/`bias_audit`；project-manager 的 journal/`lastWriter`/validate；dsh-projects 的 `lastCompaction`/压缩回执/回滚；Dot 的回执/陈旧建议。**这些不是“验收”，是调参与恢复所需的记录。**
5. **个人活体记忆 + 会话账本（Dot）与 知识卡/简报/指令（相邻三案）**：Dot 的 `traits/notes/stage4Memory`（15/15/12、4KB、14d、dreaming、undo 2min、`<dot_memory untrusted>` 首轮信封）不属于项目记忆；`session-ledger` 6 状态是状态投影；project-manager 的知识卡（`kb_manage`/`kb/*.md`/索引+全文按 updated）与 `landfill-project` skill；projects-mode 的自动简报（最近 6 会话）与指令通道；dsh-projects 的 worker 索引+协调者规则。**这些是 MEM-4/MEM-5/MEM-6 的边界或 PRJ/KNOW 的邻接，不能硬塞进“项目记忆”一个开关。**

---

## G10. 相邻案例特有、不能直接并进 MEM-1..7 的

> 依据 FEATURE-UNITS 的来源映射 + 本次源码核对。原则：能归 MEM 的仍归 MEM；下列是“作为 MEM 子能力会丢语义/权限/生命周期”的部分。

| 项 | 来源案例 | 为什么不能只并进 MEM-1..7 | 建议归属/处理 |
|---|---|---|---|
| 项目模型/指令/工作目录归属/简报 | projects-mode；dsh-projects 的 instructions | 不是“记忆存储/召回”，而是 PRJ-1 的项目定义；指令走 system prompt 动态段；自动简报是会话元数据派生（非模型、非记忆条目） | PRJ-1 + MEM-4 的“指令/简报通道”；简报可作 MEM-6 handoff 的轻量预设，但**不能当记忆真源** |
| 每项目记忆布局（`~/.ai` / 每主题 MD / 每根 SQLite / 单 JSON） | 4 个相邻案例 | 同一“项目记忆”有四种真源/作用域/迁移/锁模型；MEM-2 应把它们当“backend/形态”选项，而不是一个默认 | MEM-2 的存储模式（每项目/全局/仓库；Markdown 共同底座；SQLite 可作 backend）；**不要双真源** |
| 唯一写通道 + 跨 CLI 共享（`ai-memory`/`~/.ai`） | project-manager | 这是 SAFE-3/CORE-3/CORE-9 的写门与互操作协议（锁/哈希/锚点/直写拦截/CLI），不是 MEM-2 的格式 | SAFE-3+CORE-3+CORE-9；MEM-2 只声明“可导出/可共享 MD”；`flock`/expectedHash 归 CORE-3 |
| 直写拦截（pre-execute 路径/命令规则） | project-manager | 是执行前守卫（SAFE-1/SAFE-3）的规则策略，不是记忆检索/注入 | SAFE-1/3；明确“规则不是沙箱” |
| 先读全/防丢锚点/merge/retire | project-manager | 是“写入前的完整性协议 + 归档/合并生命周期”，不是普通 MEM-1 捕获或 MEM-5 衰减 | MEM-5 的“归档/替代”+ SAFE-3 写门；`NEED_FULL_READ`/`DROPPED_ANCHORS` 作为独立守卫策略 |
| `projectMemory` 服务 seam（recall/remember/forget/stats） | project-memory | 是 CORE-2 的插件服务接口，MEM-3/1 只是消费者；还带根护栏/同步零 LLM 契约 | CORE-2/3 接缝；MEM-3 召回入口之一 |
| task→project→global 晋升 / task 可见性 / 任务绑定 | project-memory | 跨“项目/任务/全局”三类作用域的记忆治理，MEM-2/6 没有任务作用域；还带团队私有隔离 | MEM-2 作用域扩展（task/global）+ PRJ-2 任务绑定；SAFE-3 可见性 |
| 衰减/归档/删除/软替代/真实删除留痕 | project-memory、causal-memory、memoir、dsh-projects、Dot | 五个案例各有一套：90d 归档+prune；sleep 半衰/GC；active/superseded/archived；整文件归档；容量淘汰+真删。MEM-5 若只写“衰减/归档”会丢边界（硬删/软删/保留/可恢复/回滚） | MEM-5 的**选项维度**：软/硬、时间/容量、归档介质、恢复、可观测；SAFE-3 负责删除审批 |
| 会话冻结快照/持久化/无 TTL | memoir | 是“前缀缓存/会话节奏”与存储（CORE-3/SES）问题，不是普通注入；且与“新写入何时可见”耦合 | MEM-4 的注入节奏 + CORE-3 快照/备份；**快照无 TTL** 是显式边界 |
| 首轮固定信封/个人活体记忆/dreaming/4KB 上限 | Dot | 个人记忆不是项目记忆；`<dot_memory untrusted>` 的信封+来源+夜间整合是独立“个人记忆”子系统，MEM-1..7 未覆盖 | 建议独立 `MEM-个人/活体` 或归 SAFE-3+MEM-5；项目记忆仍按 MEM-6 |
| 陈旧记忆建议 + 归档/忽略 | Dot | “用项目进展/记忆交叉验证旧阻塞”是推断与建议流程，不是储存/召回；且归档走 `forget` | MEM-5 的整理预设（建议式）或 SAFE-3；不要自动删 |
| 会话账本（6 状态、当前事项、approval 状态） | Dot | 是“工作状态投影/收件箱”，不是长期记忆；与 PRJ-6/今日视图耦合 | PRJ-2/6 或 SES；MEM-6 不吸收 |
| 决策→结果类型化边、fork、预测台账、反事实/干预、重建、sleep | causal-memory | 是 MEM-7 的完整 provider 语义（不只是“记录决策”）；预测台账/校准/GC/睡眠是独立生命周期；`user_feedback` 豁免等 | MEM-7（作为 provider）+ MEM-5 的整合预设 + SAFE-3 的软失效/审计；**不做第二通用库** |
| 因果/记忆的 HTTP 多租户、metrics/debug、CLI | causal-memory | 是外部服务的部署/可观测/身份层（CORE-8/ACC/CORE-2），不是 MEM-7 的记忆语义 | 可观测底座；DSH 侧不默认启用 |
| 自动蒸馏（turn-stopping→followup） | memoir；project-manager 的 turn-stopping 拉回 | 是“何时触发写入/收尾”的编排与模型调用（CORE-7/MOD-3），不是 MEM-1 的“捕获”单点；需要可见回合/诊断/失败策略 | MEM-1 捕获触发 + CORE-7 调度/回合 + MOD-3；`AND` 门控/独立收尾是预设 |
| 知识卡（`kb_manage`/索引/全文注入） | project-manager | 是“人写的知识”而非“agent 记忆”，归 KNOW；但注入机制与 MEM-4 共用（id+updated 版本） | KNOW（知识/资料）+ MEM-4 注入通道复用；不要塞进 MEM-2 真源 |
| 项目共享记忆文件/索引/归档（每主题 MD） | dsh-projects | 是“项目共享 + worker 协作”的布局；worker 直接 append（无审批）是 PRJ-3/SAFE-3 的信任问题；归档按整文件是 MEM-5 的变体 | MEM-6（共享/交接）+ MEM-5（归档选项）+ SAFE-3（worker 写门）；worker prompt 索引归 PRJ-3 |
| 协调者规则只对 coordinator 会话注入 | dsh-projects | 是“会话归属驱动的提示段”模式，不是记忆注入；可复用到任意“只对某类会话生效”的规则 | PRJ-1/3 + CORE-2；MEM-4 可引用模式 |
| 项目指令/记忆的 token 估算（非强制） | projects-mode | 只是 UI 提示；没有硬预算/注入控制；不能当 MEM-4 的预算机制 | UI/CORE-1；MEM-4 需另做预算/截断 |
| 记忆写路由的 CSRF/loopback 校验 | projects-mode；dsh-projects | 是 SAFE-1/3 的浏览器写门，不是记忆语义；但各案强度不同（三重 vs 仅双头） | SAFE-1/3；统一成一个写门，而不是每个 MEM 自己一套 |
| `dsh-memoir-repair` / legacy migration / `dsh-projects` migration | memoir；dsh-projects | 是会话/存储维护与迁移，不是记忆功能；但直接决定升级/恢复 | CORE-3/SES-4；MEM 的迁移工具走 CORE-3 |

---

## G11. 源内矛盾 / 待核清单（避免把 case/README 当代码）

| # | 位置 | 矛盾/偏差 | 处理建议 |
|---|---|---|---|
| 1 | dsh-projects README L211-L224 + case L47/a11 vs `host/index.js` | README/case 说 `memory.md` 单文件、`memory-archive.md` 整节、`memory.bak.md` 每次压缩前备份；源码是**每主题 `memory/<name>.md` + 生成 `MEMORY.md` + `memory/archive/` 整文件**，`memory.bak.md` 仅 legacy 迁移前镜像；压缩无备份文件、用移动+校验+回滚 | 规格按源码；README/case 标记为旧描述；**不要写“压缩前 memory.bak”** |
| 2 | dsh-projects `case.md` a11/L47 同样继承上述 | 同上 | 同上 |
| 3 | causal-memory README 工具数 14/16/17；tools.rs 头注 16；实际 handler 17 | 文档漂移 | 以 `tools.rs` 17 为准；规格写 17 |
| 4 | projects-mode README 架构写 v2 schema；源码 `version:4` + `optOut` | 文档旧 | 以源码 v4 为准；`optOut` 必须迁移 |
| 5 | Dot README 0.37.0 vs package 0.44.2 | 文档旧 | 以 package/CHANGELOG 为准 |
| 6 | project-manager case/README 说 `~/.ai`（STATE.md + plans/notes/evidence）；源码更细：`projects/<p>/memory/designs/<slug>/STATE.md`；`~/.ai/memory/` 还有 `MEMORY_INDEX.md`、`DECISIONS.md`、`designs/` | 路径简化 | 规格写细路径；`register`/aliases；`memory/designs` 与 `memory/MEMORY_INDEX.md` |
| 7 | project-manager `/landfill` `/recall` 在 case 里像命令；实际是 steer 用户消息再识别 | 命令语义偏差 | 规格写“命令→意图→工具”，不是直接写 |
| 8 | projects-mode 无硬上限（只色变）；case 已记 | 观察 | 规格加“建议硬上限”，别写成已有 |
| 9 | dsh-projects 记忆无逐条审批；case failures 已记 | 观察 | SAFE-3 写门需另加；不要照搬“无审批”默认 |
| 10 | Dot 个人记忆/项目记忆都叫“记忆”；面板“记忆”页只按项目、非跨项目个人画像 | 命名混淆 | 规格拆“项目记忆”“个人活体记忆”；首轮信封只放个人 |
| 11 | memoir `Hot Memory` 只 actions/lessons/recent，note 不进；`PROJECT_MEMORY.md` 里全量 | 通道不同 | 规格写清三通道各自内容 |
| 12 | project-memory `projectMemory` seam 只有 4 动词；工具 12 个；`pm_stats` 不是 `memory_stats`（防重名事故） | 命名 | 规格写 `pm_stats`/`projectMemory`；注意历史重名事故 |
| 13 | causal `intervention` 是否写预测台账未逐行核；case 称会 | 待核 | 规格写“查询型可能写预测台账（待核）”，不要写死 |
| 14 | dsh-projects 读路由无 loopback/Host/Origin 校验；写靠 CSRF 头；`BODY_LIMIT` 未核 | 安全边界待核 | 统一写门时补齐；不要照搬“仅双头” |
| 15 | projects-mode API 无 CSRF token；依赖 loopback+Host+Origin；无 Origin 的本机调用可写 | 边界 | 规格明确“本机进程视为可信”的边界 |
| 16 | Dot guidance 称 `profile_remember` “已写入记忆页”；Web 工作台「记忆」页只按项目展示；个人 `traits/notes/stage4Memory` 在手机快照/API（`mobile-companion.js`）暴露 | 可见面不一致 | 规格明确个人记忆的可见面；不要假设 Web 记忆页能管理个人偏好 |
| 17 | dsh-projects `search` 不搜 archive（只 read 回退/index 列标题）；README 说归档“仍可读”但未说 search | 易误读 | 规格写“归档可读，不保证可搜；search 只搜 live” |

---

## G12. 给 MEM 合并的“最小建议”（不是验收/不是推荐默认）

- MEM-2 的 backend 选项至少覆盖：**每项目 Markdown 目录 + 索引**（dsh-projects/project-manager）、**单 JSON + MD 投影**（memoir）、**每根 SQLite**（Dot）、**分片索引 + 原始 MD/JSON**（project-memory）。每个作用域一个主形态；SQLite/JSON 若作 backend 须可导出 MD。
- MEM-3 至少支持：**FTS/BM25、LRU+epoch、内容哈希分片索引、纯词法+可选向量重排、子串搜索、索引降级梯**；但统一语义是“从主形态派生、可重建”。
- MEM-4 至少拆出：**首轮信封**（Dot）、**系统提示动态段**（projects-mode/memoir）、**按版本全文补发**（project-manager）、**pre-step 原位替换**（projects-mode）、**pre-step 增量提示**（project-memory）、**worker prompt 索引**（dsh-projects）；来源标记稳定（`source.kind`/`form`）是第一约束，别只做“首轮注入”。
- MEM-5 至少拆出：**容量淘汰**、**时间衰减**、**整文件/整节归档**、**软失效/软替代**、**真实删除+留痕**、**回滚/恢复**；默认建议“只归档不硬删”，高风险删除走 SAFE-3；整理后必须能重建索引。
- MEM-6 至少拆出：**STATE+[必读] 全文**、**Hot Memory**、**每主题索引**、**自动简报**、**项目指令**、**worker 交接**；要支持“只读共享/HANDOFF/归档”，并标来源（session/cwd/作者缺失时如实标未知）。
- MEM-7 按 causal-memory 独立 provider 处理；不要把它降级成“Decision 记录工具”；预测台账/反事实/干预/sleep 是其差异化；未配置 LLM/embedding 时须 BM25-only/无 LLM 降级。
- 观测/恢复作为 CORE 底座：**注入/查询账本、删除留痕、归档/备份、回滚、诊断**；不要把“审计”做成验收/签字。
- 安全：统一写门（SAFE-1/3）+ 路径/根守卫（CORE-9）+ 跨进程锁/乐观并发（CORE-3）；各案已有的 `userRequested`/来源/`NEED_FULL_READ`/`DROPPED_ANCHORS`/候选 resolution/CSRF 是可复用的策略，不要各写一套。

---

## G13. 证据索引（本次实际读过的文件）

- Dot：`case.md`；`assets/src/{package.json,index.js}`；`src/src/{project-memory,guidance,session-ledger,personal-profile,muse-intelligence,workbench-actions,context-loop,sources,client}.js`；`src/src/muse-route.js`；`src/src/project-followup.js`（片段）。
- project-manager：`case.md`；`assets/src/lib/{index,memory,landfill,tools,routes,kb}.js`；`bin/ai-memory`；`skills/landfill-project/SKILL.md`（目录）；README（相关段）。
- project-memory：`case.md`；`assets/src/src/{index,auto-inject,recall,store,lazy,insight-store,project-profile,global-seed,project-memory-service,skill,audit}.js`；`src/tools/*`、`src/commands/*`；README（相关段）。
- causal-memory：`case.md`；`assets/src/README.md.txt`；`assets/src/dsh-plugin/{index.js,README.md.txt,package.json}`；`crates/causal-memory/src/{store/mod.rs,consolidate/mod.rs,consolidate/stages.rs,query_router.rs,retrieval.rs}`；`crates/causal-memory-cli/src/server/tools.rs`。
- memoir：`case.md`；`assets/src/lib/{index,tools,store,selector,snapshot,snapshot-store,autodistill,retrieval,governance,similarity,settings,routes}.js`；README（相关段）。
- projects-mode：`case.md`；`assets/src/lib/{index,client}.js`；README。
- dsh-projects：`case.md`；`assets/src/{host/index.js,client/index.js,README.md,docs/DESIGN.md.txt,package.json}`（相关段）。
- 映射/框架：`plugin-case-distillation/FEATURE-UNITS-v1.md`；`10-settings-and-presets-v1.md`（相关段）。

> 说明：所有“未运行”的结论都是静态归纳；`case.md` 自身也注明未运行。源码行号以快照为准；跨文件行号（如 case 的 `index.js#L970-L996`）与源码核对一致处已在正文标 ✓；发现偏差的列在 §G11。
