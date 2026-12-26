---
type: Element
title: 记忆子系统（src/memory）：注册表、存储、服务、工具与命令
description: 首期记忆运行时的入口与职责：91 项注册表/预设、$STATE/memory 存储、6 个 memory_* 工具、/memory 命令与设置页「记忆」子区（/okf/net/memory）面板子集、人确认、注入与轮末捕获、依赖/冲突/首期偏差 notices、bundled memory skill/指南（CTL-09）；与 cobweb/ 的边界。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:14.100Z" }
paths: [ src/memory/catalog.js, src/memory/implemented.js, src/memory/config.js, src/memory/relations.js, src/memory/context.js, src/memory/util.js, src/memory/store.js, src/memory/service.js, src/memory/tools.js, src/memory/command.js, src/memory/panel.js, src/memory/index.js, src/net/api.js, client.js, index.js, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, docs/plans/16-two-page-web-ui.md, test/memory-catalog.test.js, test/memory-store.test.js, test/memory-service.test.js, test/memory-tools-command.test.js, test/memory-inject-capture.test.js, test/memory-relations.test.js, test/memory-panel.test.js, skills/memory.md, skills/cobweb.md, docs/plans/17-memory-skill-and-panel-guide.md, test/memory-skill.test.js ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-runtime-boundaries-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md" ]
tags: [ element, memory, runtime, switches ]
anchors: [ { id: a1, at: "src/memory/catalog.js#MEMORY_METHODS", kind: spec, note: 91 项方法注册表（M/O/X/I）；80 可配置 M/O；5 预设 }, { id: a2, at: "src/memory/implemented.js#IMPLEMENTED", kind: spec, note: 实现状态唯一口径：40 implemented / 34 partial / 17 design；CTL-04/05/10 因面板/HTTP 子集改 partial；CTL-09 随 memory skill/指南升 implemented }, { id: a3, at: "src/memory/store.js#readStore", kind: function, note: 按 meta.format 读 single-md / multi-md；损坏条目收集 issue 不静默 }, { id: a4, at: "src/memory/service.js#createMemoryService", kind: function, note: 写门/候选/人确认/审计/备份/注入/捕获的总服务 }, { id: a5, at: "src/memory/tools.js#createMemoryTools", kind: function, note: 首期 6 个 memory_* 工具；无批准/硬删/自证入口 }, { id: a6, at: "src/memory/command.js#createMemoryCommand", kind: function, note: /memory 子命令；approve/dismiss 只在这里以 human actor 发生；status/preset/set 展示 notices }, { id: a7, at: "index.js#syncMemoryRuntime", kind: function, note: 总闸/工具组/预设变更后热同步工具注册与 session/event 监听 }, { id: a8, at: "index.js#memory:recall", kind: snippet, note: 系统提示词注入段（order 885）；默认 manual 不贡献 }, { id: a9, at: "src/memory/relations.js#deriveNotices", kind: function, note: 13 个依赖/冲突/首期偏差 code 的纯派生；不改值、不进 pending；关总闸返回空数组 }, { id: a10, at: "src/memory/panel.js#handleMemoryPost", kind: function, note: 记忆面板专用 POST：动作白名单、字段白名单、actor 固定检查、WRT/INJ-06/LIF-01 补校、调用同一 service }, { id: a11, at: "client.js#MemoryPage", kind: function, note: 设置页默认「记忆」子区：总闸/5 预设/11 WIRED 控件/会话模式/确认/只读状态；无假开关 } ]
---

# 职责

记忆子系统是 2026-12-26 落地的首期运行时（0.4.0 收录并发布；0.3.1 之后的新增能力），回答“哪些记忆方法现在真的能开、开了做什么”。它只写本地状态目录里的通用记忆，**不写 `cobweb/`、不写库/案例**；项目决策/证据仍只走 `cobweb_write` / `/cobweb`。

设计依据：[12 覆盖](../../docs/plans/12-memory-coverage-v1.md) → [13 开关](../../docs/plans/13-memory-switches-v1.md) → [14 首期实现记录](../../docs/plans/14-memory-first-slice.md) → [15 记忆面板首期](../../docs/plans/15-memory-panel.md) → [16 两页 UI 与按需条目 HTML 页](../../docs/plans/16-two-page-web-ui.md) → [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)。面板入口在 2026-12-26 两页整合后是**设置页默认的「记忆」子区**，后端与 11 个 WIRED 子集不变。实现状态的唯一口径是 `src/memory/implemented.js`（**40 implemented / 34 partial / 17 design**；80 个 M/O 中 31 / 32 / 17；`CTL-09` 随 bundled memory skill/指南升 implemented），不要按 12/13 的“目标”当“已实现”。

# 模块

| 文件 | 职责 |
|---|---|
| `catalog.js` | 纯数据：12 域、91 项（ID/名称/类型/归属）、基线、5 预设 delta、工具组元数据；提供 `methodById`/`listMethods`/`presetById`。manual 首启默认，balanced 仅推荐高亮。 |
| `implemented.js` | 每项的实现状态与 note；`design` 不生效，`partial` 写缺口；`implementedCounts()` 供状态/文档。 |
| `config.js` | `normalizeMemoryConfig`、`resolveMemoryConfig`（基线→预设→config→运行时→会话 mode）、`validateMethodValue`、值支持（STO-01/STO-02/INJ-05/INJ-10/STO-08 等）、运行时设置 `$STATE/memory/settings.json` 读写、差异/pending；解析结果附 `notices`。 |
| `relations.js` | 纯函数 `deriveNotices(resolved)`：按当前有效配置派生依赖/冲突/首期偏差提示（13 个 code，覆盖 11 个 WIRED 组合）；不改值、不阻塞保存、不进 pending；总闸关返回空数组。 |
| `context.js` | 解析 cwd → 项目根/项目键/会话键；项目键优先 `cobweb/basis.json` 的 `project_id`，否则根路径哈希；无项目标记的目录 auto 落 user 轨。 |
| `store.js` | Markdown 存储：single-md（`MEMORY.md` 真源，`<!-- memory:entry -->` 分隔）/ multi-md（`entries/<id>.md` 真源 + 派生索引）；锁、原子写、失败回滚、审计/注入日志、备份、trash、损坏 issue。 |
| `service.js` | 服务：search/read/write/forget/purge/approve/dismiss/review/status/audit/health/reindex/migrate/export/import/backup/restore；注入构建、压缩标记、轮末捕获；设置变更；status/`configSummary`/`setPreset`/`setMethod` 返回 notices。 |
| `tools.js` | 6 个模型工具：`memory_search` / `memory_read` / `memory_write` / `memory_forget` / `memory_status` / `memory_review`；参数白名单、错误归一、禁止 `verified/status/approved` 等自证参数；`memory_status` 带 `notices`。 |
| `command.js` | `/memory`：状态/总闸/预设/自定义/工具组/会话模式/显式读写/候选与审查/审计/健康/预算/索引/迁移/导出导入/备份/trash/help；`status`/`preset`/`set` 展示 notices。 |
| `panel.js` | 面板专用 `GET/POST /okf/net/memory`：拼装 state（状态/只读未接线与 design/11 个 WIRED 控件/5 预设/会话模式/复核）、动作白名单与字段白名单、`cwd` 校验、actor 固定检查、`WRT-01`/`INJ-06`/`LIF-01` 面板侧补校、调用同一 service；不新增通用 API/不绕过写门。`client.js` 的 `MemoryPage` 现挂在设置页默认的「记忆」子区。 |
| `index.js`（`src/memory/`） | barrel；业务方从 `./src/memory/index.js` 一次取。 |
| `index.js`（根） | 接 DSH：`readConfig` 校验 `memory`、创建 service、`syncMemoryTools`/`syncMemoryListener`、`memory:recall` 段、`session/event` 监听、`/memory` 命令注册；向 `createNetHandler` 传 `memoryService`/`userName` getter（面板 HTTP 用）。 |

**skill 与指南（CTL-09）**：`skills/memory.md` 是第二个 bundled skill（面向 agent：何时读写、6 个工具、direct/candidate、候选需人确认、设置 → 记忆面板指南、当前限制与不写 `cobweb/`）；`skills/cobweb.md` 保留项目网规则与 4 工具，补充两套记忆的分工并指向 memory skill。README/README.zh-CN 与 [17](../../docs/plans/17-memory-skill-and-panel-guide.md) 是面向人的用法/面板指南。它们不改运行时、不新增开关/工具/HTTP，也不把覆盖会计/验收口吻写进 skill。

# 数据流

- **写**：`memory_write` / `/memory add|update` → service `write` → 解析作用域（auto：有项目→project，否则 user）→ 写锁内读回 → 候选/直写策略（WRT-01）→ 去重/`supersedes`/`valid_until`/版本 → 脱敏 → 写 store → 审计（失败回滚）→ `configVersion++`（下一次注入重建）。
- **读/搜**：`memory_search` → service `search`（词法、状态/过期过滤、作用域/kind/tags）→ 卡片；`memory_read` 读全文并累加 `read_count`（失败 fail-open）。`cobweb_*` 仍是项目知识网入口，不并入。
- **人确认**：`/memory proposals|review approve|dismiss` 或设置页「记忆」子区的通过（行内确认）/忽略 → 服务端固定 `human:<userName>`（面板请求体不能带 actor/verified/status）→ service 校验 actor → 候选→active/verified；或 rejected；候选 `supersedes` 在批准时才取代旧条目；审计失败回滚。面板 `approve`/`dismiss` 复用同一 service 方法；真实审批瀑布未做。
- **注入**：`index.js` 的 `memory:recall`（order 885）→ service `buildInjection` → 若 `memory.enabled` 且 `INJ-01` 且会话非 off/write-only 且非子 agent → 读 active 未过期条目 → 地图+命中片段（预算 `INJ-06`、会话去重、缓存）→ 记 `injections.jsonl`；`compaction/end` 标记重注入；失败返回空串（fail-open）。
- **轮末捕获**：默认不订阅 `session/event`；当 `CAP-02` 或 `INJ-01` 开时才挂监听。`turn/end` 且 `completed` → 取本轮人类 user 消息与助手文本 → 确定性摘录 → `candidate`/`auto`/`turn-end`（不直接生效、不写 `cobweb/`）。`compaction/end` 无错 → 清注入已见标记。
- **开关热更新**：`/memory on|off|preset|set|tools|mode|reset` 或面板 `enabled/preset/set/mode/approve/dismiss/reset` → 同一 service 写运行时设置/条目并 `reload()` → `onChange` → `syncMemoryRuntime`：撤/注册 `memory_*`、按需挂/撤 `session/event`；注入段与命令每次读当前配置。面板动作成功返回完整最新 state；失败保留旧状态。
- **配置提示**：`resolveMemoryConfig`/`resolveFor` 在解析后调 `deriveNotices` → `notices`；`/memory status`、`preset`、`set`、`status --json`、`memory_status` 完整展示；成品记忆子区只展示依赖/冲突并过滤首期偏差（P0-C）；不改解析值、不阻塞保存、不进 `pending`；完整 13 §9 表未逐条落（见 [notices 决定](../decisions/2026-12-26-memory-first-slice-notices.md)）。

# 存储布局

```text
$STATE/memory/
  settings.json          # 运行时覆盖（/memory 写；config 是基座）
  audit.jsonl            # 动作/id/标题摘要/计数/原因；不记正文/密钥
  injections.jsonl       # 每次注入：session/trigger/ids/mapIds/tokens/budget/dropped
  user/                  # user 轨
  projects/<key>/        # project 轨；key = basis project_id 或 root-<sha12>
  sessions/<key>/        # session 轨；key = s-<sha12(sessionId)>
  backups/<name>/        # 本地手动备份
  trash/<id>.json        # 硬删记录（/memory purge --yes）
```

每个作用域目录只有一种主形态（`meta.json` 的 `format` 为准）：`single-md` 或 `multi-md`。已有存储尊重 `meta.format`；新存储按当时 `STO-01` 建；切 `STO-01` 时先备份再迁移全部作用域。`MEMORY.md` 在 multi-md 是派生索引，可 `/memory reindex` 重建。

# 边界

- 不写 `cobweb/`；`memory_*` 不替 `cobweb_write`，也不写库/案例/overlay。
- 不设验收；`/memory health` 只看结构；测试通过不证明内容正确或召回有效。
- 人确认只走 `/memory` 或设置页「记忆」子区（面板专用 `/okf/net/memory`；没有通用 HTTP/RPC API，也没有真实审批瀑布）；面板 actor 固定 `human:<userName>`，请求体不能自带 actor/verified/status；模型工具没有批准/否定/`verified` 入口；`memory_review` 只读。
- design 方法不生效；`memory_admin`/`memory_causal` 不注册；未实现的值（如 STO-01=okf、INJ-05=full-or-near-full）进 pending 并退回可用值，不假装开。
- 依赖/冲突/首期偏差只作非阻塞 `notices`；不改变解析值、不自动禁用、不进 pending；13 §9 完整表与硬拒绝未做，不得声称“依赖校验完成”。
- 自动捕获是确定性摘录，不是模型总结；默认 manual 下不捕获、不注入。

# 修改时

1. 先改 `implemented.js`/`catalog.js` 的口径，再改运行时；不要只改文档或只改 note。
2. 新开关要同时处理：基线/预设、`set` 校验、`/memory status` 可见、未实现/值不支持时的 pending、与其它 WIRED 组合的 notices、测试；不能出现“配置保存成功但运行不读”或“组合有副作用却静默”。
3. 动写路径时保留：锁→读回→合并→校验→脱敏→写→审计→失败回滚；人确认边界；`cobweb/` 不写。
4. 动注入/捕获时保留：默认关、只 active 未过期、候选/争议/被取代/过期/归档不注入、会话模式/子代理/预算/去重、失败 fail-open、`compaction/end` 重注入；并复核 notices 是否仍与实际执行一致。
5. 更新本文、[14](../../docs/plans/14-memory-first-slice.md)、[15](../../docs/plans/15-memory-panel.md)、[16](../../docs/plans/16-two-page-web-ui.md)、[17](../../docs/plans/17-memory-skill-and-panel-guide.md)、[记忆运行时接口](../interfaces/memory-runtime.md) 与相关决定/约束；测试跑 `node --test test/memory-*.test.js test/glue.test.js test/client-wiring.test.js test/entry-page.test.js test/memory-skill.test.js`。面板按键只从 `controls`/`status` 数据来，不硬编码方法清单，不把未接线/design 做成可拨开关；两页整合后入口是设置页默认的「记忆」子区，后端 `/okf/net/memory` 不变；CTL-09 的 `skills/memory.md` 与 README/17 指南只是文档，不新增开关/工具/HTTP。

## 相关

* [两页 UI（蛛网/设置）与按需条目 HTML 页](../decisions/2026-12-26-two-page-web-ui.md)（记忆成为设置页默认子区）
* [记忆开关首期决定](../decisions/2026-12-26-memory-runtime-first-slice.md)
* [首期依赖/冲突提示决定](../decisions/2026-12-26-memory-first-slice-notices.md)
* [记忆面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md)（页面位置已由两页 UI 取代；`/okf/net/memory` 子集仍有效）
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [记忆运行时边界约束](../constraints/memory-runtime-boundaries-2026-12-26.md)
* [记忆开关首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [记忆面板首期](../../docs/plans/15-memory-panel.md)
* [16 两页 UI 与按需条目 HTML 页](../../docs/plans/16-two-page-web-ui.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [架构：层与数据流](../architecture.md)
