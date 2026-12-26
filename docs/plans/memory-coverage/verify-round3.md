# 第三轮窄复核（verify-r3b）：第二轮 2 类阻断 + 9 项重要残余核对

> 复核者：verify-r3b（AI 独立复核；只读，只写本文件）。**复核意见，不是验收/签字/通过率**。
> 对象快照（2026-12-26 14:57–15:00 +08，短引文对消漂移）：12 `sha256:cb123154…`（423 行，12-25 00:28）；13 `sha256:8c81ff68…`（283 行，12-26 14:56）；08 `sha256:9756a9c1…`（409 行，12-25 00:27）；okf.md `sha256:8b449240…`（215 行）；对照 `verify-round2.md` `sha256:e9e23e5f…`（219 行）。
> 口径：只读比对 12/13/08/okf.md 指定行 + 二轮报告；未重读 91 行/附录全文（计数用脚本）；未运行插件/模型/MCP；未改 12/13/08/项目/库；未翻库（本轮只做文档一致性，库内材料与结论无关）。

## 0. 结论

**结论：无阻断。**

- 二轮 2 类阻断（§5.3 接缝残余、图谱默认矛盾）：**均已修**；逐项见 §1、§2。
- 二轮 9 项重要残余：**已修 5 组、部分 2 组**（第 6、7 组；均非阻断级）；逐项见 §3。
- 计数 91/39/41/4/7/80 经脚本核过；13:263 已不再列 `STO-08`/`CTL-11` 待定。
- 残留：1 处记录级自相矛盾（12:405 vs 12:390/397）、1 处旧行未同步（LIF-07 fish 自更新）、若干措辞/覆盖残余；见 §4、§5。**均不构成"按现稿实现会接错/漏掉核心接缝或默认自相矛盾"的阻断**。

## 1. 阻断 1：§5.3 接缝（已修）

| 二轮点名的错/漏 | 现稿证据（行 + 短引文） | 判定 |
|---|---|---|
| auto 审计清理错挂 `agent/disposed` | 12:266 "`agent/disposed`：auto `autoSummarize`（root agent 销毁）、memoir gate；`session/disposed`：memos flush、auto audit/consolidation 清理与 dream 记录、project-memory 清理" | 已修 |
| mnemon View 释放错挂 `session/disposed` | 12:271 "**mnemon 清 pending/active 并释放 View**"；12:266 "mnemon View 在 turn/end 释放" | 已修 |
| memento store 错挂 `session/disposed` | 12:266 "**memento store 在插件卸载 `ctx.effect` 关闭**"；12:277 "memento 关 store（不是每会话销毁）" | 已修 |
| memoir gate 错挂 `session/disposed` | 12:266 归 `agent/disposed` | 已修 |
| `agent/pre-step` 漏 project-memory | 12:263 "project-memory `[Memory Inject]`（默认开）"；12:104 来源示例补 project-memory | 已修 |
| `turn/end` 漏 mnemon | 12:271 含 mnemon | 已修 |
| `approval` 多列 Dot/project-manager | 12:275 只列 memento 写审批、mnemon `confirmWrites`、auto `prune/delete_all` 的 ask；注"Dot `userRequested`/project-manager 写门不是审批框架（在 pre-execute/服务内）"；12:268 补 Dot `authorizeMutation`/绑定复核 | 已修 |
| `schedule` 写 fish 自更新 | 12:276 "**fish 无 schedule；其自更新是显式 HTTP（CTL-11）**" | 已修（LIF-07 旧行见 §5） |
| `systemPrompt` 把 worker 当 section | 12:262 "coordinator section 700（worker prompt 在 subagent 启动时组装…不是 section）" | 已修 |
| `agent/created` 写成 View 初始化 | 12:264 "mnemon lifecycle 注册/清理、prime 补注册 `memory:profile` 与 compact/clear 复位…**View 在 pre-step 组/钉**" | 已修 |
| 缺 fish `agent/inbox/inserted` | 12:270 新增 `agent/inbox/inserted`；12:265 fish trace"用上了"猜测 | 已修 |
| 缺 `ctx.effect` 行 | 12:277 新增 `ctx.effect` / 插件卸载行 | 已修 |

## 2. 阻断 2：图谱默认（已修）

- 12:98 `RET-07`："图谱工具/投影/检索；**工具注册≠投影开（默认 `graph.enabled=false`）**"；12:230 `memory_review`："（默认开；**图谱工具注册但图谱投影/检索默认关**）"；12:235 承接 graph 仅指工具注册；12:355 §7 prime："图谱工具开放但图谱投影/检索默认关"。
- 13:59 基线、13:125 平衡："**图谱工具随 review/search 注册，图谱投影/检索默认关**"；13:134 OKF 按需："`RET-07` 图/refs/related 开（图谱投影/检索开）"；13:214 §9："`graph.enabled` 默认关、按需开；OKF 按需/自定义开图｜工具注册开 ≠ 图谱投影开"。
- 13:144 全量未列 `RET-07` → 继承基线（图谱关），与 13:214"仅 OKF 按需/自定义开图"一致；**"默认开图 vs 图谱关"的默认矛盾已消除**。

## 3. 9 项重要残余逐项

| 组 | 核对点 | 现稿证据 | 判定 |
|---|---|---|---|
| 1 | §5.3 接缝 | 12:262-277；见 §1 | 已修 |
| 2 | 图谱 | 12:98/230/355、13:59/125/134/214；见 §2 | 已修 |
| 3 | `memory_review` 只读/写/裁决/人 | 12:230 "只读/查询（search_graph/expand、conflicts 列表、room 列表）可直接；写/裁决（resolve_conflict、room_admin merge/rename/retire、room_review 确认/跳过、ruminate、dream、migrate_workspace_identity）走 WRT-01 写策略/审批；`verified`、提案 approve/dismiss、最终人工裁决只能人走 `/memory proposals|review` 或面板"；12:253 "模型…可读/建议/在审批下发写，但不授予 `verified`、不批准提案、不代替最终人工裁决"；13:67 同 | 已修 |
| 3 | `memory_status` 不含 room_admin | 12:229 列表无 `memory_room_admin`；room 列表归 12:230 review 只读 | 已修 |
| 3 | OKF verify 例外 | 12:253 "**OKF 的库概念/新式案例 `verified` 仍走 `/cobweb verify`/`case verify`**…OKF 项目概念 `verified` 不由工具写"；13:67、13:224 同 | 已修 |
| 4 | INJ-01 示例 | 12:104 来源示例删 OKF 地图、改"OKF 项目地图归 KNW-05"，补 project-memory `[Memory Inject]`；包含栏保留"不含 CORE-10 地图/指令/决策读取" | 已修 |
| 4 | DEC-06 / 13:53 | 12:163 "决策'注入'随 INJ-01；基线只开读取/证据"；13:53 "**DEC-06 是通用读取 M（基线开、注入随 INJ-01、可自定义关），不是 CORE-10 保留项**；其 OKF Decision/证据部分仍由 KNW I 保底"；13:64 同 | 已修 |
| 4 | PRJ-02/05/07 OKF、STATE 双挂 | 12:147 "OKF 只读库/案例归 KNW I，不随本项关闭"；12:150 "**STATE 归 PRJ-01；OKF 项目概念归 KNW I**"（PRJ-05 包含/来源均无 STATE）；12:152 "OKF overlay 归 KNW I，不随本项" | 已修 |
| 4 | 13 carve-out | 13:63 "不影响 OKF 项目概念/会话绑定/每会话库 recall"（"会话状态"已改）；13:96 "OKF 库/案例/项目概念/overlay…KNW I 保留；STATE 只归 PRJ-01；…projects-mode 的项目共享记忆归 PRJ-02/PRJ-06" | 已修 |
| 5 | 相邻 API（CTL-04/05、webServer、§8.1） | 12:195 补 memoir `/api/dsh-memoir/*` 面板/设置/Hot Memory、Dot workbench/手机 API、project-manager 记忆只读、projects `/projects-api` 记忆视图；12:196 补 memoir、Dot workbench actions/手机 API、project-manager `/_dsh/dsh-project-manager` 记忆读、causal `/metrics`/`/debug/recall`/`/mcp`+多租户；12:279、12:375 同步 | 已修 |
| 5 | memos 约 23 route 模块 | 12:196 "memos Viewer 约 23 个 route 模块（实现未收录；含 import-export 模块）+ SSE"；12:350、12:367 同；12:367 加"仅树清单，未运行" | 已修 |
| 5 | §8.1 | 12:367 "约 23 个 route 模块（仅树清单，未运行；真实路由未知）"；12:375 相邻 7 列名 | 已修 |
| 6 | WRT-03/KNW-04 ingest 预算 | 12:121 WRT-03 "OKF ingest 模型调用预算（`maxTokensPerRun/Day`，0=不限；默认 50k/100k 为观察/候选）"；12:211 KNW-04 同 | 已修 |
| 6 | overlay human-only | 12:212 KNW-05 "**只 human 写**，不写项目/证据/basis"；12:335 "overlay 只 human"；**12:124 WRT-06 未写** | 部分 |
| 6 | `kb_manage` xref | 12:247 "注入复用 `INJ-02`/`INJ-03`（id+updated、版本化全文）与 `INJ-05`（full/sum/off）"；不再写 INJ-04 | 已修（未写 kbSeen/压缩对齐，低） |
| 6 | 08:392 首启 manual | 08:392 "已定首启 `manual`、`平衡` 仅推荐高亮、允许'暂不启用'…仍待实测的是预设命名/高亮位置/预算数字"；旧四预设/强制选已删 | 已修 |
| 6 | 08:297 来源 | 08:297 "上表列的是各插件对 MEM-1..7 的主/次归属；相邻 7 与 OKF 的落点以 12 §4/§7/§8.1 为准"；08:63/65/66/69 来源列已含 Dot/project-memory/project-manager/OKF/projects 等 | 已修 |
| 6 | okf.md 整库导出 | okf.md:15 "**无整库导出/备份/迁移**（有入库资产 `--export`、包 `trash/undo`、旧目录 `migrateProduce`）"；:78 "无整库/项目记忆导出、无备份/恢复、无 schema 迁移"；:184 同向 | 已修 |
| 7 | 计数 91/39/41/4/7/80 | 脚本清点 §4：91 行（M 39/O 41/I 7/X 4；唯一 ID 91、无重复；M/O=80）；12:59、13:5/153/245 一致 | 已修 |
| 7 | 13:263 是否仍列 STO-08/CTL-11 待定 | 13:263 "`STO-08`/`CTL-11` 已设独立 ID，如要合并另议" | 已修 |
| 7 | 默认面计数 / §7 prime 目标默认 N（N-11 前半） | 12:221 "5 核心 + 3 槽位动作 + `memory_review`"；12:235 "槽位拆到核心写/读/删"；12:355 "core+slots+review 开"（无 N）；13:67 "core（5）+ 槽位动作（3）" | 部分 |

## 4. 未修 / 部分（top3）

1. **§8.3 记录口径未闭环（N-12 残余，重要-记录）**：12:405 "本轮未做：按复核修完后**未再跑第二轮独立复核**" 与 12:390 "三轮独立复核：…`verify-r2`"、12:397 "第二轮复核（verify-r2）指出并已修" 直接矛盾；12:395 "**重要项已修（逐条）**" 与 12:402/403 仍有部分/未修并存；12:402 "未做第三轮独立复核" 在本报告落地后需改为"第三轮已做（verify-r3b）"。建议：删/改 12:405，12:390 增列 verify-r3b，12:395 改"首轮重要项：已修 14/部分 9/未修 1，见二轮"，12:402/403 保留未修清单。
2. **默认面计数（N-11 前半，重要-低）**：12:221、13:67 仍"5 核心 + 3 槽位动作 + `memory_review`"，12:235 说槽位动作拆进核心，12:355 §7 prime 未写目标默认 N；仍可能被读成默认 9 个工具。建议统一为"默认 6 个 `memory_*`（5 核心，含槽位写/列/关 3 动作；+ `memory_review`）+ `cobweb_*` 另计"，并在 12:355 写 N。
3. **WRT-06 缺 overlay human-only（N-08 一半，重要）**：12:124 WRT-06 未写"overlay 只 human 写（`by: human:`），不写项目/证据/basis"；仅 12:212 KNW-05、12:335 §6.2 有。建议 WRT-06 包含栏或来源示例补一句（二轮明确点名 WRT-06）。

## 5. 新矛盾 / 措辞残余（不阻断）

- **12:405 vs 12:390/397**（同 §4-1）：二轮复核已完成却写成"未再跑第二轮"，属记录自相矛盾。
- **LIF-07 旧行与 `schedule` 修复不一致（低）**：12:138 LIF-07 来源示例仍列"fish 自更新"（后台调度例），而 12:276 明写"fish 无 schedule；其自更新是显式 HTTP（CTL-11）"；建议 12:138 删"fish 自更新"或改引 CTL-11。
- **12:230 仍过宽（低，N-03 残余）**：行内"`verified`、提案 approve/dismiss、最终人工裁决只能人走 `/memory proposals|review` 或面板"未加"通用记忆"限定；OKF 例外在 12:253、13:67、13:224 已有。建议 12:230 加"通用记忆的"。
- **12:233 S1 未改（低）**："**OKF 的唯一写入口仍是 `cobweb_write`（/cobweb ingest、case freeze/add、overlay 各走原入口）**"仍自相矛盾；应为"项目 `cobweb/` 的唯一写入口"。
- **12:104 projects-mode 示例（低，N-04 残余）**：来源示例"projects-mode 项目记忆/指令（指令归 PRJ-04）"与同行"不含…项目指令（PRJ-04）"、13:96"projects-mode 的项目共享记忆归 PRJ-02/PRJ-06"并存；括号已缓解，建议注明"共享记忆归 PRJ-02/06，INJ-01 仅记忆通道"。
- **§7 相邻 7 行仍汇总（低）**：12:358 仍"项目 API/CLI/面板"；明细已在 12:279、12:375、CTL-04/05，但 CTL-05 的 projects 只写 `/projects-api`，未细到 `/projects/:id/memory*`。
- **其他低项**：13:58 STO-08 参与拓扑"off/manual"仍无唯一默认（二轮 §4 未处理）；okf.md:11 "18 个操作"未改为"17 具名 + recall default 变体"（:35 已不写计数，属口径不精确）；12:277 "mementos" 疑为 "memento" 笔误；12:273 "auto? 无" 未删；12:402 行内粘连"- **仍未修/留待实现前**"（格式）。

## 6. 限制

- 静态阅读；未运行插件/模型/MCP，未写项目/库，未改 12/13/08/okf.md；只写本文件；未翻库（本轮不涉及外部事实）。
- 12/13 在复核期间可能被并发修订；行号以开头快照为准，短引文兜底。
- 未逐条重读 91 行/附录；"已修"指落点存在且与二轮要求相符，不代表运行时有效；未发现≠不存在。
- 本文件不是验收/签字/通过率；§8.3 的更新由 12 作者按本轮结果处理。
