# 记忆开关首期：实现记录（2026-12-26，未发版）

> 状态：**首期运行时切片已落地**，对应 [13 §10](./13-memory-switches-v1.md) 的前两步；不是 91 项/80 项全部实现，不是完整设置页，也不是“开关好用/召回有效”的证明。复核后补了 13 个非阻塞依赖/冲突/首期偏差 notices（§3.7），不改值、不阻塞保存、不等于 13 §9 全表已落。
> 版本 `0.4.0`（`package.json` 版本；2026-12-26 GitHub/个人索引，2026-12-27 npm）；原 `cobweb_*`、`/cobweb`、库、案例、面板行为未动，新增的是 `memory_*`、`/memory`、记忆注入段与轮末捕获监听。
> 实时运行：2026-12-26 15:48 重启后的 3080 进程已加载首期运行时代码，当前会话只读调用 `memory_status`/`memory_search`/`memory_review` 成功；notices 补丁在该次重启之后写入，待下次重启加载。未做记忆 UI/写入/真实使用回看。
> 实现状态口径在 [`src/memory/implemented.js`](../../src/memory/implemented.js)；91 项注册表与预设数据在 [`src/memory/catalog.js`](../../src/memory/catalog.js)。本文只记已完成/未完成与边界，不重复 91 行。
>
> **后续（2026-12-26，面板切片后）**：[15 记忆面板首期](./15-memory-panel.md) 已补面板专用 `GET/POST /okf/net/memory` 与第 6 页「记忆」子集（总闸/5 预设/11 个 WIRED/会话模式/候选通过-忽略/只读状态），`CTL-04/05/10` 改为 partial，当时计数 **39 implemented / 35 partial / 17 design**（80 M/O 仍 31/32/17）。**再后续（CTL-09）**：补 bundled `memory` skill 与面板指南，`CTL-09` 由 partial 升 implemented，当前计数 **40 implemented / 34 partial / 17 design**（80 M/O 仍 31/32/17）；见 [17](./17-memory-skill-and-panel-guide.md)。本文中「没有面板/HTTP」「33/19」「未做记忆 UI」等均为面板切片前的当时记录；仍不做 91/80 项全量设置页、通用 HTTP/RPC/管理 API、审批瀑布/notices 硬拒绝/持久化；原五页行为保留；3080 旧进程与后续重启见 15。

## 1. 首期落地了什么

| 块 | 位置 | 实际行为 |
|---|---|---|
| 注册表/预设 | `src/memory/catalog.js` | 91 项 = 39 M / 41 O / 4 X / 7 I；12 域；80 可配置 M/O；5 预设 `manual/compat/balanced/okf/full` + `custom`；`manual` 首启默认，`balanced` 仅推荐高亮（`default:false`）。KNW-01..06 + WRT-06 是 I；X 不设开关。 |
| 实现状态 | `src/memory/implemented.js` | 91 项中 **39 implemented / 33 partial / 19 design**；80 个 M/O 中 **31 / 32 / 17**。design 不生效；partial 的 note 写清缺口。 |
| 配置/运行时设置 | `src/memory/config.js`、`src/memory/relations.js`、`config.memory`、`$STATE/memory/settings.json` | 基线 → 预设 → config `methods/options` → 运行时设置；会话 `mode` 只影响自动面。非法配置启动即拒绝（`E_MEMORY_*`），不静默回退。**只有 11 个 WIRED 方法可 `/memory set` 单独改并改变运行**（见下）；其余 implemented/partial 是行为恒开/命令可用但开关未接线，set 拒绝、预设改值进 `pending:unwired`。未知/未实现/不支持值显式进 `pending`；依赖/冲突/首期偏差另进 `notices`（§3.7），不改值、不阻塞保存、不进 `pending`。 |
| 总闸/开关 | `/memory on|off`、`/memory preset|set|tools|mode|reset` | 总闸关=撤下 `memory_*` 工具、停止自动注入/捕获、不删数据；`/memory on` 热注册。`/memory tools review off` 撤 `memory_review`；`memory_admin`/`memory_causal` 未实现，永不注册，开组只进 `pending`。`set` 对 I/X/design 拒绝。 |
| 存储 | `src/memory/store.js`、`src/memory/context.js` | `$STATE/memory/{user,projects/<key>,sessions/<key>}/`；每作用域一个主形态：`single-md`（`MEMORY.md` 真源）或 `multi-md`（`entries/<id>.md` 真源 + 派生 `MEMORY.md` 索引）；`meta.json` 记格式；`project` 键优先用 `cobweb/basis.json` 的 `project_id`，否则根路径哈希；`session` 用会话 id 哈希；不写项目/库/`cobweb/`。 |
| 写门 | `src/memory/service.js` | 显式写默认 direct（受 WRT-01）；`candidate` 或自动/高风险写只进候选；同标题同 kind 同状态去重；`supersedes`（直写立即取代，候选等人确认后取代）；`valid_until`；`version`/`updated_at`；内容变更把 `verified` 降级为 `explicit`；写前/写中锁 + 原子写 + 失败回滚；审计失败回滚；密钥形态一律脱敏。 |
| 人确认 | `/memory proposals|review`、`approve|dismiss` | 只有 `human:<userName>` 能批准/否定；候选→`active` + `trust:verified` + `verified:{by,at}`；`supersedes` 在批准时才取代旧条目；否定→`rejected`，可 `restore` 回候选。模型工具没有批准/否定/`verified` 参数；`memory_review` 只能 list/inspect。 |
| 模型工具 | `src/memory/tools.js` | 首期 6 个：`memory_search` / `memory_read` / `memory_write` / `memory_forget` / `memory_status` / `memory_review`；默认注册；`memory_admin`/`memory_causal` 不注册。参数封闭；工具不能硬删/批准/自证。 |
| 命令 | `src/memory/command.js` | `/memory`：`status/on/off/preset/set/tools/mode/reset`、`list/search/read/add/update/forget/unforget/handoff`、`proposals/review [approve|dismiss|inspect]`、`audit/health/budgets/reindex/migrate`、`export/import/adapters/backup/backups/restore/trash/purge/home/help`；`status`/`preset`/`set` 展示 notices（§3.7），`--json` 在 `memory.notices`。 |
| 注入 | `index.js` 的 `memory:recall` 段（order 885）+ `service.buildInjection` | 默认关（manual 的 INJ-01=false）；开后在 systemPrompt 注入“地图 + 命中片段”，来源/信任指南 + 预算/截断提示；只取 `active` 且未过期；候选/争议/被取代/归档/否定/过期永不自动注入；`INJ-06` 默认 800 token / 6 条（候选值）；同 query 复用缓存；会话去重；`compaction/end` 后清已见并重注入地图/命中；写新条目后下一次重建；子 agent、会话 `off`/`write-only`、总闸关都跳过；注入写 `injections.jsonl`；失败 fail-open。 |
| 轮末捕获 | `index.js` 的 `session/event` 按需监听 + `service.captureTurn` | 只订阅 `turn/end` 与 `compaction/end`；manual 不挂监听；balanced 才开。`turn/end` 且 `reason.kind=completed` 时，取本轮最后一条人类 user 消息与助手回复，做**确定性摘录**（非模型总结）→ `candidate`、`trust:auto`、`tags:['turn-end']`；不直接生效、不写 `cobweb/`；默认 project 轨（无项目或关闭时回退 user/session）；`CAP-02.trigger` 不含 `turn-end`、子 agent、会话 `off`、太短都跳过；脱敏后落盘。 |
| 审计/可观测 | `$STATE/memory/audit.jsonl`、`injections.jsonl` | 写入/更新/捕获/提案/确认/否定/归档/恢复/硬删/迁移/导入/备份/恢复/开关/设置/模式；只记动作、id、标题摘要、计数、原因；不记正文与密钥。`/memory audit`、`/memory status`、`/memory health`、`/memory budgets` 可看；`memory_status` 只读。 |
| 备份/迁移/导出导入 | `src/memory/service.js` | 本地手动 `backup/restore`（恢复前自动再备份）、`trash`（硬删进 trash，不提供一键恢复）；single↔multi 迁移前备份；JSON/Markdown 导出；导入只进候选（保留 kind/title/body/tags/importance/valid_until；新 id；当前上下文的 user/project/session 轨；外部适配器未实现）。 |
| 健康 | `/memory health`、`/memory reindex` | 只看结构：损坏条目、坏 meta、重复 id、缺 meta；不做内容对错/验收；写门遇到损坏条目 fail-closed，读可跳过坏条目并报 warning。 |

## 2. 开关在首期实际怎么表现

- **可单独拨的 11 项（WIRED）**：`CAP-01` 手动写入、`CAP-02` 自动记录对话、`STO-01` 存储形态、`STO-02` 生效范围、`INJ-01` 自动带入记忆（含 trigger 首轮/后续/压缩门控）、`INJ-04` 压缩后恢复记忆、`INJ-05` 带入内容形式（含 snippet 才给命中）、`INJ-06` 每轮带入上限、`INJ-08` 主动检索记忆、`LIF-01` 时效衰减、`WRT-01` 写入规则与审批。其余开关在首期是**行为恒开/命令可用但未接线**（如 `LIF-04` 归档/恢复、`OBS-*` 审计、`IMP-03/04` 导出备份、`PRJ-01` 项目轨、`DEC-01/04/05/06` 决策/取代/经验/读取、`RET-05` 有效性过滤、`WRT-02` 候选、`WRT-06` 写门等）；`/memory set` 对它们拒绝，预设改成不同值时进 `pending:unwired`，不当成可拨开关。
- **首启**：`manual`（仅手动）。`memory.enabled` 默认 true；显式工具与 `/memory` 可用；`CAP-02` 关、`INJ-01` 关、`LIF-01` 关、`RET-03` 关、高风险项关；KNW/CORE-10 保留；不订阅 `session/event`、不注入。
- **balanced**：`STO-01=multi-md`（有数据的存储先备份再迁移）、`CAP-02` 开（turn-end 摘录→候选）、`INJ-01` 开（每轮/每步/压缩/显式）、`INJ-06=800/6`（extra 键不读）、`LIF-01` 开、`INJ-05=map+summary+snippet`（地图+命中，无摘要）、`STO-02` 三轨保持；未实现的 design 与未接线的 `RET-04`/`INJ-02`/`LIF-02`/`LIF-07` 等进 `pending`（`design` 或 `unwired`），不静默当已生效。
- **compat**：`CAP-02` 开、`INJ-01` 开（会话开始 + 压缩后）、`INJ-05=summary+index+few-snippets`（首期实际仍是地图+片段，无摘要）、`INJ-06=400/3`、`INJ-10=local`、`LIF-07` 开；已实现子集生效。
- **okf**：`STO-01=okf`、`STO-02` 含 `global` 首期不支持 → 进 `pending:value` 并退回可用值；`INJ-05=map+summary` 首期只给地图、**不给命中片段**（`ids=[]`；summary 未实现）；`STO-04` 的 refs/notes 随 okf 主形态，未单独设 delta；其余已实现子集生效。
- **full**：`INJ-05=full-or-near-full` 首期不支持 → `pending:value`（不会假装全量注入）；`INJ-06=2000/12`、`RET-04` 弱化证据门、`CAP-02/INJ-01` 等按预设值；实际仍是地图+片段 + 预算截断。
- **manual 基线**：design 项 `LIF-05`（手动整理/反思）、`PRJ-04`（项目指令/规则文件）、`IMP-02`（旧档案/会话日志）、`CTL-06`（安装/接入/热更新）保持 `pending:design`，不生效；恒开的未接线项（`LIF-04`/`OBS-*`/`IMP-*`/`PRJ-01`/`DEC-*` 等）行为可用但不可拨，`/memory status` 的 `wiredMethods`/`partialMethods` 与 14 本文列明。
- **设计里的“未实现”不注册**：`memory_admin`、`memory_causal` 两个工具组；`/memory set` 对 design 方法/不支持值直接拒绝；预设里要求了未实现方法时，`/memory preset` 显示 pending 清单，不静默忽略。
- **OKF 原有开关**：`cobwebRecall`、`cobwebTokens`、`map`、`subagentHints`、库的 `/cobweb lib recall` 继续独立生效，**没有**并入 `/memory` 的 91 项清单；记忆总闸不关 CORE-10。首期未做“把 OKF 开关展示在 /memory status”的接线。

## 3. 与 13 §10 的对照

| 13 §10 项 | 首期状态 | 说明 |
|---|---|---|
| 1. 注册表/配置：ID/类型/基线/预设/依赖校验；`/memory status|on|off` 与设置读取；不接假执行 | **已做，但依赖/冲突只提示不硬校验**（13 个非阻塞 notices 覆盖首期 11 个 WIRED 组合；13 §9 完整依赖表与硬拒绝/自动禁用未逐条实现；只有 11 个 WIRED 可 `set`） | 未实现方法/值/未接线项显式 pending；`set` 对未接线/I/X/design 拒绝；无假工具/假开关；依赖/冲突/首期偏差在 `status`/`preset`/`set`/`memory_status` 可见（§3.7） |
| 2. 安全基线（manual）+ 平衡：显式写/读/搜索、项目边界、本地存储、快照/注入预算、候选/提案/人工确认闭环（`/memory` + 面板）、审计/回退；首轮地图/命中 + 压缩后重注入；KNW/CORE-10 保持 | **部分做**：命令侧闭环/存储/注入/捕获/审计已做；**面板未做**；完整“平衡”的摘要/全量/语义/后台/审批瀑布等未做；压缩后重注入用 `compaction/end` 事件；首轮地图+命中已做 | 面板/HTTP 未做；候选/立项通过 `/memory`；快照/冻结是首期简化（会话内存缓存 + 注入审计，不是 durable snapshot/version退役） |
| 3. 再开：自动捕获（轮末→候选）、生命周期、导入导出/备份、外部/团队/同步/因果/自更新等 | **仅做一部分**：轮末摘录→候选、`valid_until`/归档/恢复、本地备份/导出导入、基本健康；语义/外部/团队/同步/因果/自更新/后台未做 | 逐项开、未开的保持 design/关 |
| 4. 其他子系统按同样顺序扩；不先铺 54 单元 | **未做** | 首期只在 MEM 记忆面 |
| “首期先把 OKF 现有真实开关接入” | **未并入**：OKF 开关继续独立；CORE-10 保留 | 见 §2 末 |

## 3.5 复核补强（2026-12-26，代码冻结前）

- **verified 是内容信任，不是状态**：内容变更（title/body/tags/importance/valid_until/kind）在**任何状态**都降级 `verified → explicit` 并删 `verified`（含 `active`、被 dispute 后改内容再 restore）；单纯 archive/dispute/supersede 不改内容、不撤 verified。模型可以 archive/dispute/supersede 已核实条目（状态变化），但新写入内容为 `explicit`；模型不能把改写后的内容保留成 `verified`。人可用 `/memory proposals approve <id>` 对 **active 且未核实** 的条目重新确认（内容变更降级后的再确认入口）；已 verified 的 active 不能再“确认”一次。
- **作用域关闭后不能按 id 更新**：`STO-02`/`scopes` 关闭某轨后，新建拒绝、按 id 更新已有条目也拒绝（`E_MEMORY_SCOPE_DISABLED`）；显式 `scope` 读取已有数据仍允许（“关不删数据、可读”）；`memory_write` 的 auto 依当前作用域回退；导入的 project/session 映射也看当前作用域。
- **custom 预设一致**：`config.memory.preset:'custom'`、`/memory preset custom`、`settings.json` 的 `preset:'custom'` 都能读回；`custom` = 基线 + 显式覆盖。切换 preset 会清空**运行时** `methods/options` 覆盖并回报清空的项数（`cleared`），config 里的显式覆盖仍保留；不再出现“写进 custom 后设置被视为损坏”。
- **INJ-06 范围**：`maxTokensPerTurn` 60–2000、`maxEntries` 1–20；超出直接 `E_MEMORY_VALUE`，不出现“显示 5000 实际 clamp 2000”；extra 键（dedupe/priority/overflow）由预设携带但首期不读，`set` 不接受。`INJ-01`/`CAP-02` 的 `trigger` 空数组表示不限制（CAP-02 只在 `enabled` 时；INJ-01 的 trigger 门控首轮/后续/压缩；CAP-02 只处理 turn-end，`decision/event` 未实现）。
- **缓存与注入日志**：同 query 同配置复用缓存不重复记 `injections.jsonl`（只记新构建）；地图型（如 okf `map+summary`）后续换 query 保留已有地图，不清空，也不重复记注入；含 snippet 的模式无新命中时不重复旧命中。
- **条目 id 防越界**：`parseEntryDocument`/`writeStore`/`purge` 拒绝含 `/`、`\`、`..` 或超长的 id；手改出的坏 id 在读时列为损坏（写门 fail-closed），不会写到 `dataDir` 外；`trash/<id>.json` 也用安全 id。
- **reindex/restore**：`/memory reindex` 遇损坏条目不重建、报 `failures` 并保留坏文件（不静默丢条目）；`reindex` 输出同步 failures。`restore` 除 user/projects/sessions + settings 外，也还原备份中的 `audit.jsonl`/`injections.jsonl`，随后追加一条 `restore` 审计；备份后的写入审计随恢复回退。备份 label、审计/trash 的 reason 等字符串也做密钥形态脱敏。
- **未变的已知项**：模型仍可 archive/dispute/supersede verified（只改状态；新内容 explicit）；`read --scope` 可读已有数据；`CAP-02 trigger=[]` 启用时视为不限制（要“只事件”请写 `trigger:['event']`，首期不捕获）；`balanced` 仍是部分实现；`INJ-06` 的 `maxEntries` 限制命中片段条数，地图标题另受 token 预算与 `max(2×maxEntries,8)` 上限。

## 3.6 独立审查结果（2026-12-26，最终快照 ffddad…/code 6beac7…）

- **阻断：未发现。** 审查用独立复现脚本（`/tmp/review-mem-*.mjs`）与全量测试复核了：WIRED 11 真生效；未接线 `set`/配置覆盖拒绝与 `pending:unwired`；verified laundering（dispute→改内容→restore 降级、人可重确认 active 未核实、verified 不可重复确认）；关作用域按 id 更新拒绝；`STO-02=[]` 拒更新；`reindex` 不丢坏条目；坏 id 不越界；`preset custom` 读写一致；INJ-06 超限拒绝；审计/备份/trash 脱敏。
- **重要（第 1 项已在复核后补强，见 §3.7；其余未在本次暂停前修，记录为后续/待拍板）**：
  1. **依赖/冲突校验未实现（已补 notices）**：审查时 `INJ-01 on + INJ-08 off` 仍注入；`INJ-04 on + INJ-01 off`、`CAP-02 on + LIF-07 off` 被接受且 `pending` 不提示。复核后已用 13 个非阻塞 notices 把这些后果显示在 `status`/`preset`/`set`/`memory_status`（§3.7）；但仍**没有硬拒绝/自动禁用**，13 §6 的依赖表未落成校验，13 §9 全表未逐条实现；当前只在 14 写作“子集 + notices”。
  2. **自动捕获含用户原话入 project 候选**：`captureTurn` 的 title/body 用本轮人类 user 首句/原话（`用户：…`）落 `projects/<key>` 候选；未查 `userRequested`。需拍板：接受（通用记忆非 `cobweb/`；仅候选）／默认改 `user` 轨／限定 `userRequested` 才收 project。当前未改，默认仍 `capture.scope: 'project'`。
  3. **模型可 archive/dispute/supersede verified**：只改状态、不改旧内容/verified；新写内容为 explicit；残余风险=已核实记忆可被模型移出注入/被取代。当前按“verified 是内容信任、不是状态”接受；是否要求对 verified 升候选/ask，待拍板。
  4. **restore 非完整时点**：备份缺 `settings.json`/`audit.jsonl`/`injections.jsonl` 时保留当前值（不删除）；即恢复后可能仍用当前设置/审计。可改为“缺失即删除/清空”或文字写明；待定。
- **建议/未核（15:34 审查快照）**：INJ-05 summary 值接受但无摘要/索引；INJ-02 基线 `systemPrompt:null` 却恒用 systemPrompt；command 把 unwired 归入“未实现/值不支持”可再细分；`custom` 是基线+覆盖而非 13 §6 克隆，切 preset 清运行时覆盖已提示；`restore/migrate/reindex` 不取 store 锁（跨进程竞态未复现）；审查时重启后 3080 真实会话/记忆面板/HTTP/真实漏召与 token 未核（15:48 后已做只读调用，见 §5；记忆面板/HTTP 与真实漏召/token 仍未核）；`npm test` 实跑等价 `node --test`。
- **13 §10 对照**：①注册表/配置/status/on-off 已做（依赖/冲突校验缺；WIRED 11）；②manual+balanced 部分（命令闭环/存储/注入/捕获/审计/回滚；面板/审批瀑布/持久快照未做）；③再开部分（轮末捕获/LIF-01/valid_until/备份/导入导出/健康；高风险/后台未做）；④其他子系统未做；未实现标记做；OKF 原开关未并入、KNW 保留。
- **审查实跑（审查时快照）**：`node --test test/memory-*.test.js test/glue.test.js` 80/80；`node --test test/*.test.js` 762/762（87 文件，exit 0）；两份 sha256 清单通过。仓库只读；临时脚本在 `/tmp`。复核补强后：memory+glue 85/85；全量 88 文件/767 项通过（见 §3.7）。

## 3.7 复核后补强：依赖/冲突/首期偏差改为非阻塞 notices（2026-12-26）

独立审查第 1 项指出 13 §9 的依赖/冲突组合会被静默接受：`INJ-04 on + INJ-01 off`、`INJ-01 on + INJ-08 off`、`CAP-02 on + LIF-07 off` 等保存成功后看不到后果。本次不扩方法实现、不做硬拒绝，只补一层**可观测提示**：

- **实现**：`src/memory/relations.js` 的纯函数 `deriveNotices(resolved)`，输入是解析后的当前有效配置（总闸关返回 `[]`），输出 `notices: [{code, kind:'dependency'|'conflict'|'first-slice', severity:'warn'|'info', ids, message}]`；`resolveMemoryConfig`/`resolveFor` 结果带 `notices`；不读写存储、不改任何值、不阻塞保存、不进 `pending`。
- **展示**：`/memory status`（pending 之后列“依赖/冲突/首期偏差提示：N 条（已保存；不自动改值）”）、`/memory preset <name>`、`/memory set <ID> <value>`、`/memory status --json` 的 `memory.notices`、`memory_status` 工具。`set` 返回**保存后的全部 notices**（不按 id 过滤），改作用域/写策略时也能看到跨项影响；`preset` 同理。
- **与 `pending` 分开**：`pending` 仍是“要求了但未实现/未接线/值不支持”（如 `LIF-07` unwired、`INJ-05=full-or-near-full`）；`notices` 是“值已生效，但实际后果有依赖失效、冲突或首期偏差”。二者可同时出现，不计入彼此。
- **13 个 code**（覆盖首期 11 个 WIRED；不是 13 §9 全表）：
  - 注入：`INJ-04_REQUIRES_INJ-01`（warn）、`INJ-01_WITHOUT_INJ-08`（info；工具撤下但注入与 `/memory` 仍生效）、`INJ-01_TRIGGER_UNSUPPORTED`（warn）、`INJ-01_TRIGGER_COMPACTION_ONLY`（INJ-04 关时 warn“实际不会注入”，开时 info“只有压缩后会重新构建”）、`INJ-01_TRIGGER_EXTRAS`（info；pre-action/failure 等未实现触发点）、`INJ-05_SUMMARY_NOT_IMPLEMENTED`（info；摘要/索引值首期实际只给地图或地图+片段）。
  - 捕获：`CAP-02_SYNC_FIRST_SLICE`（info；首期同步轮末摘录，不用 LIF-07 队列/后台/重试/封存，13 §6 队列依赖在首期不成立）、`CAP-02_TRIGGER_NO_TURN_END`（warn）、`CAP-02_TRIGGER_EXTRAS`（info；decision/event 未实现）、`CAP-02_WRITE_POLICY_OFF`（warn；`WRT-01.auto=off` 时自动捕获不写）、`CAPTURE_SCOPE_FALLBACK`（info；`capture.scope` 关闭但仍有其他作用域，捕获回退）。
  - 写/作用域：`CAP-01_WRITE_POLICY_OFF`（warn；`WRT-01.explicit=off` 时显式写被拒）、`NO_SCOPE_ENABLED`（warn；三轨全关且 CAP-02/INJ-01 开，无数据源/无可写域）。
- **典型回看**：
  - `INJ-04 on + INJ-01 off`：保存成功并给 1 条 warn `INJ-04_REQUIRES_INJ-01`；`INJ-01` 仍是 off，压缩后不重注入；`/memory set INJ-01 on` 后该提示消失。
  - `INJ-01 on + INJ-08 off`：`INJ-01` 保持开启，给 1 条 info `INJ-01_WITHOUT_INJ-08`；注入与 `/memory` 仍在，`memory_*` 不注册；不把工具关闭误报成记忆总闸关闭。
  - `preset balanced`：2 条 info——`CAP-02_SYNC_FIRST_SLICE` 与 `INJ-05_SUMMARY_NOT_IMPLEMENTED`；`LIF-07` 仍单独在 `pending:unwired`，`pending` 与 `notices` 不混。
  - `CAP-02 on + WRT-01.auto=off`、`STO-02` 全关、`CAP-01 on + WRT-01.explicit=off`：分别给 `CAP-02_WRITE_POLICY_OFF`、`NO_SCOPE_ENABLED`、`CAP-01_WRITE_POLICY_OFF` 的 warn；值照原样保存，不自动回退。
- **为什么不是硬拒绝/自动改值**：13 §8 允许“返回明确警告”，只禁止“保存成功但运行静默忽略”；硬拒绝/自动禁用会打断合法顺序（先 `INJ-04` 后 `INJ-01`）、预设切换与有意保留的部分配置；塞进 `pending` 会把“未生效”与“已生效但有后果”混为一谈。理由与备选见 [notices 决定](../../cobweb/decisions/2026-12-26-memory-first-slice-notices.md)。
- **没做**：13 §9 全表逐条校验/硬拒绝/自动禁用；面板/HTTP 展示；把 notices 持久化（每次从当前配置派生）；把 `LIF-07` 等未接线项变成可拨（WIRED 仍 11）。
- **测试**：新增 `test/memory-relations.test.js` 5 项（纯 notices/与 pending 分开、INJ 依赖与 INJ-08、CAP-02/WRT/作用域、WRT/CAP-01/压缩-only/摘要、`preset balanced` 展示与 `off` 清空）；`node --test test/memory-*.test.js test/glue.test.js` 85/85；全量 88 文件/767 项通过（2026-12-26，exit 0）。notices 在 15:48 重启之后写入，实时 3080 进程待下次重启加载；临时服务与单元测试已覆盖。

## 4. 未实现 / 已知限制（不要按 12/13 声称已有）

> 以下为面板切片前（2026-12-26 首期运行时）的记录；面板专用子集与当前计数见 [15](./15-memory-panel.md) 及文首后续注记。

- **没有面板页、没有记忆 HTTP/RPC API**；人确认走 `/memory proposals|review`（或未来面板）。`CTL-04/CTL-05` 仍是 design。（后续：第 6 页「记忆」与面板专用 `/okf/net/memory` 已做子集，`CTL-04/05/10` 改 partial；仍无通用 HTTP/RPC API。）
- **91 项没有全实现，且可拨开关只有 11 个**：39 implemented / 33 partial / 19 design；80 可配置 M/O 中 31/32/17；只有 `WIRED_METHODS` 11 项能由 `/memory set` 改变运行，其余行为恒开/命令可用但未接线（`LIF-04`/`OBS-*`/`IMP-*`/`PRJ-01`/`DEC-*` 等）；预设改成不同值时进 `pending:unwired`。design 项见 `implemented.js`；partial 的缺口逐项在 note 里（例如 `CAP-02` 非模型总结、`INJ-02` 只有 systemPrompt、`INJ-04` 无摘要前剥离、`RET-03` 无语义、`PRJ-03` 只有 handoff、`OBS-02` 无 funnel/成本、`IMP-01` 无外部适配器、`CTL-07` 无多库/语言等）。
- **候选/人工确认只有命令入口**；没有审批瀑布（`approval`）、没有无回答者失败关闭的 `ask` 路径；`WRT-01.risky` 的 ask 首期按候选处理并提示，不是真实审批。
- **没有模型总结式自动捕获**；轮末是确定性摘录（用户/助手文本片段），不是 L0/L1/L3、反思、dream、consolidate；`LIF-05` design。
- **没有语义/向量/图/因果检索**；`memory_search` 只有 lexical；`memory_causal` 未实现。
- **没有外部导入适配器/团队/同步/云备份/自更新/技能演化**；`IMP-01/02/06`、`PRJ-02`、`CTL-11` 等 design/partial。
- **没有真实用户使用回看、漏召/误召/token 实测**；`INJ-06` 800/6、`LIF-01` 30 天/0.5 等仍是候选值；`800` 是 token 估算、不是 fish 的 800 字；没有“更稳/更准”的结论。`INJ-06` 的 `dedupe/priority/overflow` 等 extra 键在首期不读；`INJ-05` 的 summary/full 不实现；`INJ-01` 的 trigger 仅按首轮/后续/压缩门控近似，不是每个触发点的独立实现。
- **重启后只做了只读调用，未做写入/UI/真实使用回看**：2026-12-26 15:48 重启的 3080 进程已加载首期构建；当前会话 `memory_status`（enabled、manual、0 条、4 项 design pending）、`memory_search`（0 条）、`memory_review`（0 待确认）成功；未做 `/memory` 写入、捕获、面板（没有）或真实使用回看。notices 补丁在 15:48 重启之后写入，单元/临时服务测试通过，实时进程待下次重启加载。
- **依赖/冲突只有 notices，不是完整校验**：13 个 code 只覆盖首期 11 个 WIRED 组合；13 §9 全表、硬拒绝/自动禁用、持久化提示、面板/HTTP 展示未做；提示不改变值，也不保证用户/模型一定按提示调整。
- **与 `cobweb/` 的边界**：`memory_*` 不写 `cobweb/`；project 记忆存 `$STATE/memory/projects/...`；`cobweb/` 只走 `cobweb_write`/`/cobweb`。自动捕获只产通用记忆候选，不直接写项目决策/证据。
- **不设验收/签字/报告**；测试通过、健康 `ok` 只说明结构与接线，不证明内容正确或功能好用。
- 旧文档/README/代码里仍可能有“记忆未实现/0.3.1 行为未变”的旧表述；以本文、`implemented.js`、`catalog.js`、测试与 `cobweb/` 当前概念为准。

## 5. 怎么用/怎么看

```text
/memory status                  # 总闸、预设、工具组、计数、待确认、依赖/冲突/首期偏差、预算、最近注入
/memory status --json           # 上述 + notices/partialMethods/designMethods 清单（含 note）
/memory proposals               # 待确认候选
/memory proposals approve <id>  # 人确认→verified/active
/memory review                  # 候选/争议/冲突/过期
/memory set INJ-01 on           # 开自动注入（仍需 balanced 或单独开 CAP-02 才捕获）；回显保存后的 notices
/memory preset balanced         # 切平衡；有旧存储先备份再迁移 multi-md
/memory off | on                # 总闸；不删数据
/memory export --format md --out <路径>
/memory import <路径>           # 只进候选
/memory backup | backups | restore <name>
/memory health | audit | adapters
```

配置（`cordis.patch.yml` 或 profile 配置的 `memory` 对象）形状：`enabled`、`preset`、`toolGroups`（`memory_review` 可关；`memory_admin`/`memory_causal` 未实现）、`methods`、`options`、`scopes`、`sessionOverrides`、`capture`（`scope`/`maxChars`/`minChars`/`minAssistantChars`）。运行时设置落在 `$STATE/memory/settings.json`，优先于配置；`/memory reset` 清运行时设置回到配置默认。

测试：`node --test test/memory-*.test.js test/glue.test.js`（本机 85 项，7 个 memory 测试文件 + glue）；全量 `node --test test/*.test.js`（本机 88 文件/767 项）。测试环境用临时状态目录，不写真实库/`~/state`。`test/memory-relations.test.js` 专测 notices。

## 6. 后续（未定）

- ~~是否补记忆面板/HTTP（候选、审查、设置、健康）~~ → 2026-12-26 已补第 6 页「记忆」与面板专用 `GET/POST /okf/net/memory` 子集（设置/候选确认/只读状态；见 [15](./15-memory-panel.md)）；健康/成本/活动/图谱/条目编辑、全量设置与通用 HTTP/RPC/管理 API 仍未定。
- 是否把 OKF 既有开关（`cobwebRecall`/`cobwebTokens`/`map`/`subagentHints`/库 recall）展示进 `/memory status` 或统一设置页（KNW 仍是 I，不随记忆总闸关）。
- 是否做模型总结式捕获、后台整理/反思、审批瀑布、语义检索、外部/团队/同步、因果。
- 独立复核的结论与修复：见 `cobweb/decisions/2026-12-26-memory-runtime-first-slice.md` 的 `outcome`/`review`（写回时更新）。第 1 项已有 notices 补强；剩余待拍板项：自动捕获的用户原话/project 轨（`userRequested`）、模型对 verified 的 archive/dispute/supersede、restore 缺文件时的语义。
- 是否把 notices 扩成 13 §9 全表/硬拒绝或自动禁用；是否持久化提示；面板只读展示已做（第 6 页），通用 HTTP 展示未做。
- 真实重启后加载 notices 与使用回看；预算/半衰期等候选值待实测。

## 相关

* [13 记忆方法开关](./13-memory-switches-v1.md)
* [12 记忆功能与接口覆盖](./12-memory-coverage-v1.md)
* [08 功能单元清单](./08-feature-units-v1.md)
* [记忆开关首期决定](../../cobweb/decisions/2026-12-26-memory-runtime-first-slice.md)
* [首期依赖/冲突提示决定](../../cobweb/decisions/2026-12-26-memory-first-slice-notices.md)
* [记忆子系统元素](../../cobweb/elements/memory-module.md)
* [记忆运行时接口](../../cobweb/interfaces/memory-runtime.md)
* [15 记忆面板首期](./15-memory-panel.md)
