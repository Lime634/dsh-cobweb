# 记忆设置页（按键）首期：设计与实现记录（2026-12-26，未发版）

> 状态：**已实现（未发版；独立复核完成、无 blocker，见 §5.5）**。目标是把 `/memory` 命令已有的设置/确认能力接到原生面板上：新增「记忆」页（两页壳后为设置页「记忆」子区），提供可点的总闸、预设、11 个已接线方法、会话模式、候选通过/忽略；未实现/未接线项只读展示，不做假按键。不是 91 项全量设置页，不新增通用 HTTP/RPC API，不改 OKF/原五页现有行为。
> 依据：`13-memory-switches-v1.md` 的「全面覆盖且可选、未实现不显示为可开」与 `14-memory-first-slice.md` §6 的「记忆面板/HTTP」待定项；实现状态仍以 `src/memory/implemented.js` 为准。本页是**实现记录**，不是验收/签字；效果与真实使用回看未做。
> 版本/计数：当前版本 `0.4.0`（2026-12-26 GitHub/个人索引，2026-12-27 npm；计划文档本身未重新发布版本号）；`40 implemented / 34 partial / 17 design`（M/O 仍 `31/32/17`）；WIRED 仍 11 个（7 implemented + 4 partial）。
> **后记（2026-12-27，未发版）**：设置 → 记忆面板的文案与信息层级按 [18](./18-memory-panel-copy-and-disclosure.md) 更新（书面方法名、选项中文标签、每项一句说明、预设取舍与状态/重置折叠、暂不可用选项折叠）；本页 §4 的布局与文案描述为当时记录，当前实现以 18 与 `client.js` 为准。
> **后记（2026-12-26，CTL-09）**：记忆专用 skill 与面板指南已补，`CTL-09` 由 partial 升 implemented（X 接口）；当前 91 = 11 可拨 + 24 恒开/命令用 + 9 恒开不变量/接口（7 I + 2 X：`CTL-02`、`CTL-09`）+ 30 未接线 partial + 17 design。**§4/§5/§6 保留面板首期当时的记录与“32 会计/第 6 页/六 tab”等历史口径**；当前状态以本节、`implemented.js`、12/13 与 [17](./17-memory-skill-and-panel-guide.md) 为准。面板入口现为「设置 → 记忆」，不是独立第 6 页。

## 1. 范围

| 做 | 不做 |
|---|---|
| 原生面板新增「记忆」页（第 6 个 tab，面板与全宽会话视图共用壳） | 91 项/80 项逐项可拨；未接线方法的一键开关 |
| 总闸开/关；5 预设切换；11 个 WIRED 方法控件；会话模式 `auto/write-only/off` | 修改 `config` 文件/`cordis.patch.yml`；编辑 JSON/导入导出 UI |
| 依赖/冲突/首期偏差 notices 与 pending 清单可见 | 把 notices 变成硬拒绝/自动禁用；持久化 notices |
| 候选/争议列表 + 通过/忽略（`human:<userName>`）；冲突/过期只读提示 | 在面板里新建/编辑条目、硬删、备份/恢复、迁移 UI |
| 面板专用 `/okf/net/memory` GET/POST；沿用 `x-scribe: 1`、JSON、16KB 上限、错误形状 | 通用 memory HTTP/RPC/管理 API（CTL-05 仍只做面板专用子集）；新鉴权体系 |

**边界**：`cobweb_*`、`/cobweb`、知识库、案例、原五页现有行为、`memory_*` 工具与 `/memory` 命令均保留；按钮只是同一 service 方法的另一个入口，不另写一套写门/确认逻辑。**未接线的 M/O、design 方法、未实现的值不出现在可拨控件里**：只读展示「未接线/未实现」，不提供会假装生效的开关。91 项的可见会计（P0-B 后）：11 个可拨控件 + 24 个已实现·恒开/命令用（无需开关）+ 8 个恒开不变量/接口（7 I + 1 X）+ 31 个未接线 partial + 17 个 design = 91；24 项与 8 项只给计数/说明与逐项查法，不放可拨开关。

## 2. 入口与上下文

- 入口：面板顶部 tablist 新增「记忆」（放在既有五页之后；`aria-selected`/键盘 roving 沿用现有壳）。没有当前项目时也可用（user/session 轨；project 轨由 `projectKnown` 决定）。
- 服务端无 agent 会话上下文：GET/POST 带 `session=<会话 id>`（用于会话模式、session 轨）与 `cwd=<当前项目根>`（用于项目键、project 轨）。`cwd` 由面板当前项目的 `root` 传入；服务端校验：字符串、绝对路径、无 NUL、长度 ≤4096、存在且是目录；不合法 `E_ARGS`。不带 `cwd` 时沿用 `resolveMemoryContext` 的默认（不猜测别的项目）。
- 鉴权/CSRF：沿用 `/okf/net/*` 的 `x-scribe: 1` 要求与 `application/json`；仅本机 web 同源面板调用；不回显堆栈。写操作 actor 固定为服务端配置的 `human:<userName>`，请求体不能自带 actor/verified/status；`human:` 确认仍由 service 的 `requireHuman` 把关。
- 实时性：每次动作后服务端返回最新 state；前端不缓存跨会话设置。动作后重新读 `settings.json`（service 已 `reload()`），与 `/memory` 命令共享同一份运行时设置。

## 3. 接口契约（`/okf/net/memory`）

沿用 `/okf/net` raw handler；`ENDPOINTS`/`READ_PATHS` 增加 `memory`；`POST` 只多允许 `memory`（`overlay` 不变）。响应 `schema: "dsh-cobweb/memory@1"`，错误统一 `{schema, ok:false, as_of, error:{code,message,detail?}}`。

### 3.1 GET `/okf/net/memory?session=&cwd=`

```jsonc
{
  "schema": "dsh-cobweb/memory@1", "ok": true, "as_of": "…",
  "status": { /* service.status({sessionId, cwd}) 原样：memory、counts、pending、stores、budgets、lastInjection、recentAudit、issues */ },
  "controls": {
    "methods": [ /* 仅 11 个 WIRED，含 control 描述；见 3.3 */ ],
    "presets": [ { "id": "manual", "name": "仅手动", "summary": "…", "suitable": "…", "givesUp": "…", "cost": "…", "default": true, "recommended": false, "note": "…", "current": true } ],
    "sessionModes": [ { "id": "auto", "name": "自动" }, { "id": "write-only", "name": "只写" }, { "id": "off", "name": "关" } ],
    "wiredNote": "只有这些方法能单独改并改变运行；其余 implemented/partial 恒开或未接线；design 不生效"
  },
  "review": { /* service.review({action:'list', cwd, sessionId, limit:20}) 的 pending/pendingCount/conflicts/expired/issues/notes */ }
}
```

- `controls.methods[i]` 必含：`id/domain/name/type/value/enabled/status/note/source/pending/wired`（来自 `resolveFor(sessionId)` + 注册表/实现表）与 `control`。
- 只列 WIRED 11 项（`CAP-01, CAP-02, STO-01, STO-02, INJ-01, INJ-04, INJ-05, INJ-06, INJ-08, LIF-01, WRT-01`）；其余方法的状态/pending 由 `status.memory.partialMethods/designMethods/pending/notices` 与 `status.memory.implemented` 计数只读展示（31 个未接线 partial 逐项、17 个 design 逐项；32 个 implemented 未接线只有计数与说明）。
- `review.pending` 每项至少 `id/ref/kind/title/status/trust/scope/snippet`；无候选时为空数组。`conflicts`/`expired` 只读。

### 3.2 POST `/okf/net/memory?session=&cwd=`

请求体 `{action, ...}`（≤16KB，JSON）：

| action | 额外字段 | 调用 |
|---|---|---|
| `enabled` | `enabled: boolean` | `service.setEnabled` |
| `preset` | `preset: manual/compat/balanced/okf/full` | `service.setPreset` |
| `set` | `id: string, value: any` | `service.setMethod`（仅 WIRED 能成功，其余由 service 拒绝） |
| `mode` | `mode: auto/write-only/off` | `service.setSessionMode` |
| `approve` | `id: string, note?: string` | `service.approve`（人确认→active+verified） |
| `dismiss` | `id: string, reason?: string` | `service.dismiss`（candidate/disputed→rejected） |
| `reset` | 无 | `service.resetSettings`（清运行时覆盖，回到 config 默认） |

- 每个 action 只接受表内字段（拒绝未知键，`E_ARGS`；含 `actor`/`verified`/`status` 一律拒绝）；`id`/`preset`/`mode`/`enabled` 缺类型或越界 → 400。`session`/`cwd` 只从 query 取，body 里不接受；`actor` 由服务端固定 `human:<userName>`。
- 成功：`{schema, ok:true, as_of, result, state}`，`state` 为动作完成后的 GET 形状（含最新 review）；`approve`/`dismiss` 的 `id` 接受裸 id 或 `memory:<scope>:<id>`；`review.pending` 每页最多 20 条。
- 面板侧补校（不替代 service）：`WRT-01` 只允许 `explicit∈{direct,candidate,off}`、`auto∈{candidate,off}`，`risky` 必须等于当前值（只读保留）；`INJ-06` 必须同时带两个数字键；`LIF-01` 必须恰好 `{enabled:boolean, halfLifeDays:number, floor:number}`；违反为 400 `E_MEMORY_VALUE`。`WRT-01` 历史/配置不支持值（如 `explicit=ask`/`auto=direct`）或 `LIF-01` 缺数字时不静默改值，前端显示禁用「当前值 · 首期未实现」/提示补齐，保存前须先选受支持值。`preset` 只接受 5 个预设 id。
- 错误码映射：`E_FORBIDDEN` 403；`E_METHOD` 405；`E_MEMORY_NOT_FOUND`/`E_NOT_FOUND` 404；`E_MEMORY_STATUS`/`E_MEMORY_CONFIRM`/`E_MEMORY_WRITE_OFF`/`E_MEMORY_SCOPE_DISABLED`/`E_NO_PROJECT`/`E_LOCKED` 409；其余 `E_ARGS`/`E_MEMORY_*`（含 `E_MEMORY_VALUE`）400；`E_NOT_READY` 503（`memoryService` 未初始化/getter 抛错）；未识别 500 `E_INTERNAL`（不回堆栈）。错误码保持 service 原码、去掉 `E_MEMORY_` 前缀时保留映射；错误体同 `{schema, ok:false, as_of, error}`。

### 3.3 控件描述（`control`）

前端按 `kind` 渲染，不自行猜测可选值；选项用 `{id, supported}`，`supported:false` 只显示为不可选并注明「首期未实现」。

| 方法 | control | 提交值 |
|---|---|---|
| `CAP-01` / `INJ-04` / `INJ-08` | `{kind:'boolean'}` | 新布尔值 |
| `CAP-02` | `{kind:'triggers', triggers:[{id:'turn-end',supported:true}, {id:'decision',supported:false}, …]}` | `{enabled, trigger:[…]}`；保留未支持 trigger，可另提供「移除未实现触发点」 |
| `INJ-01` | `{kind:'triggers', triggers:[session-start/turn/step/compaction/explicit supported; pre-action/failure unsupported]}` | 同上 |
| `STO-01` | `{kind:'enum', options:[single-md, multi-md supported; okf unsupported]}` | 字符串 |
| `STO-02` | `{kind:'multi', options:[session, project, user supported; global unsupported]}` | 数组 |
| `INJ-05` | `{kind:'enum', options:[map+snippet, summary+index+few-snippets, map+summary+snippet, map+summary supported; full-or-near-full unsupported]}` | 字符串 |
| `INJ-06` | `{kind:'numbers', fields:[{key:'maxTokensPerTurn',min:60,max:2000,step:50},{key:'maxEntries',min:1,max:20,step:1}]}` | `{maxTokensPerTurn,maxEntries}`（不带 extra 键） |
| `LIF-01` | `{kind:'object', toggle:true, fields:[{key:'halfLifeDays',min:1,step:1},{key:'floor',min:0,max:1,step:0.05}]}` | `{enabled, halfLifeDays, floor}` |
| `WRT-01` | `{kind:'selects', fields:[{key:'explicit',options:[direct,candidate,off]},{key:'auto',options:[candidate,off]}]}` | `{explicit, auto, risky}`（`risky` 原值保留；首期审批瀑布未实现，只读提示） |

## 4. 页面内容（MemoryPage）

1. **头部**：标题「记忆」；状态行：总闸开/关、当前预设（`custom` 时显示「自定义」）、本会话模式、`projectKnown`、数据目录；刷新按钮；错误/加载/刷新中沿用 `ErrorState`/`StaleError`/`BusyLine` 语义。
2. **总闸**：一个「记忆总闸」开/关按钮（`aria-pressed`）；说明「关=撤下工具/停自动注入与捕获/不删数据」；操作后回显结果。
3. **预设**：5 个预设按钮（名称+摘要/适合/代价），当前项 `aria-pressed`；附 `custom`/`diff` 与 `pending`/`notices` 提示。切换前无需弹窗，但成功后显示结果与提示；失败保留旧 state 并报错。
4. **已接线方法**：按 11 项渲染控件；每个显示名称、ID、状态/来源、说明；`pending` 项标出（如 `pending:value/unwired/design`）；`supported:false` 选项禁用并注明；`INJ-06`/`LIF-01` 数字输入有范围提示与显式保存按钮；`WRT-01.risky` 只读提示；`WRT-01` 历史不支持值显示为禁用「当前值 · 首期未实现」，保存前须改选支持值；`LIF-01` 缺数字须补齐。**未接线/design 方法**在下方「未接线 / 未实现（只读）」区展示，不放可拨开关；只读区另给 91 项会计（11 + 32 + 31 + 17）与 32 个已实现未接线的计数/查法。
5. **本会话模式**：`auto/write-only/off` 三个按钮；说明只影响当前会话自动面。
6. **提示与待确认**：notices（代码+message+级别，非阻塞、不改值）、pending 清单、候选列表（标题/kind/scope/摘要/时间 + 通过/忽略按钮）；通过/忽略后刷新，冲突/过期只读。必要时显示最近审计（只读）。
7. **无障碍/视觉**：原生 `button`，`aria-pressed`/`disabled`，状态 `role="status"`，错误 `role="alert"`；不靠颜色单独表意；只用 `--sb-*` 令牌；窄栏可滚；中英字典同键；键盘可达；不破坏五页 roving focus。
8. **边界文案**：明确「首期只有 11 项能单独拨」「其余为恒开/未接线/未实现」「notices 只提示」「本页不发模型调用、不写 cobweb/」；不写效果数字/验收口吻。

## 5. 实现与验证结果

### 5.1 落地文件

- 后端：`src/memory/panel.js`（GET/POST 契约、控件描述、补校、错误形状；`E_NOT_READY` 503）、`src/net/api.js`（`/okf/net/memory` 分派、`memoryService`/`userName` getter、`?library=` 忽略）、`index.js`（`createNetHandler` 传 getter、`syncMemoryRuntime`/`syncMemoryTools`/`syncMemoryListener`）。
- 前端：`client.js` 第 6 页 `MemoryPage`、`makeNetApi().memory()/memoryAct()`、`memoryBase()`（`session`+`cwd`）、中英字典与 `.net-mem-*` 样式。
- 文档/知识网：`README.md`、`README.zh-CN.md`、`CHANGELOG.md`、`docs/plans/14`、本计划、`cobweb/` 的 overview/architecture/元素/接口/约束/决定/索引。

### 5.2 自动化测试

- `test/memory-panel.test.js`（14 项）：真实 service + 临时 dataDir + 真实 HTTP；GET 形状/11 项与 control/GET 无副作用；POST `enabled/preset/set/mode/approve/dismiss/reset`；WRT-01 越界/篡改/ask/direct 拒绝与写门生效；INJ-06 缺键、LIF-01 形状；INJ-06 只比较有效两键的 diff（保存同值不产生假差异）；approve/dismiss 走卡片 `ref`（`memory:project:<id>`）并保留裸 id 错误路径；错误码 409/404/400、`E_NOT_READY` 503；`x-scribe` 403、405、坏 JSON、16KB、未知键与伪造 actor/verified/status；路径/参数绑定；index 真实装配与 actor 固定。
- `test/client-wiring.test.js`（21 项）：六页/六 tab、记忆页字典、`/okf/net/memory`、11 项渲染、未支持禁用、只读区无按钮、91 项会计与 32 计数、动作后 `state` 替换、失败保留、本地数字拦截、roving/End 到记忆、原五页断言保留；含静态与轻量 VM。
- 临时端到端 `/tmp/mem-ui-e2e.mjs`（未入库；真实 service + net handler ↔ VM `MemoryPage`）：34 组断言，覆盖加载/失败/总闸/预设/11 控件/数字/WRT/候选通过忽略/只读/窄栏/刷新丢弃草稿等。
- 全量：`node --test test/*.test.js` → **89 文件 / 783 项全过**（新增的 91 项会计断言并入现有 `client-wiring` 用例，不另增测试数；基线 783、最终仍 783）。

### 5.3 干净启动实时走查（3081）

- 3081 为当前代码的干净启动（`dsh web --port 3081 --no-open`；16:51 重启加载最新后端）；3080 仍是旧进程，未重启。
- 走查：六 tab 点击与键盘 roving、420px 窄栏无横向溢出；总闸关前确认→关→重开（`不删数据`）；会话模式 只写→恢复自动；`CAP-01` 关闭→回 `config` 默认；`INJ-06=9999` 本地拦截（不发 POST，提示单标点）→刷新恢复 800；`WRT-01` 不变保存、`explicit=off`、回默认；预设 兼容轻量→仅手动；候选区空态、只读区 31 + 17 + 32 计数与 0 按钮；`/memory status --json` 与页面一致。
- 复核修复后的实时复验（16:51–16:53，3081 新后端）：只读区计数行 `11 + 32 + 31 + 17 = 91` 与三个折叠项；三个保存按钮 `aria-label` 为 `保存 INJ-06`/`保存 LIF-01`/`保存 WRT-01`；切「平衡」后点 `保存 INJ-06`（800/6 未改）→ `diff=[]`，不再出现假差异；随后切回「仅手动」并「重置为 config 默认」，`settings.json` 被清除、`overrides` 空、`diff=[]`、`pending` 无 value/unwired。
- 走查后真实状态：`enabled:true, preset:"manual", sessionMode:"auto", overrides:{methods:{},options:{}}, diff:[]`；`/home/lime/.local/state/dsh-cobweb/memory/settings.json` 不存在（全为默认）；`audit.jsonl` 追加了本次人操作的审计（16:36–16:39 及后续），未删除/未改写。
- 未在 3080/3081 写真实记忆条目；候选通过/忽略用临时 dataDir 的测试与 VM E2E 覆盖（真实 pending 全为 design，通过/忽略不可在真实状态触发）。

### 5.4 未做 / 已知限制

- 3080 旧进程未加载 `/okf/net/memory`；使用前需重启 `dsh-web`。本交付在收尾后安排一次延迟重启（`systemd-run --user --on-active=…`，脚本 `/tmp/restart-dsh-web-panel.sh`，日志 `/tmp/dsh-web-panel-restart.log`；会自检 `/okf/net/memory` 返回 200）。重启会短暂断开当前页面；已实测同 profile/端口重启后旧 cookie 仍可加载干净 URL（3081 复跑：重启后不带 token 打开 `/` 成功），因此刷新即可，无需新 token；若浏览器未保存 cookie，再从 `journalctl --user -u dsh-web.service` 的 `dsh web:` 行取 URL。3081 是干净启动，不能替代 3080 重启验证；3080 重启后的实际结果以该日志/页面为准。
- 只做面板子集：条目编辑/健康/成本/活动/图谱/Ask/备份恢复/迁移无 UI；91/80 全量设置页、通用 HTTP/RPC、多用户/远程鉴权/CSRF 令牌未做。
- 32 个 implemented 未接线只有计数/说明，没有逐项清单；31 个 partial 与 17 个 design 只读逐项列出。
- `WRT-01` 历史/配置不支持值不自动迁移，必须改选支持值；`LIF-01` 历史缺数字须补齐；`INJ-06` 必须两数字。`/memory set`/config 的合法值域比面板宽（如 `WRT-01.explicit=ask`、`auto=direct|ask`、`INJ-06` 单键、`LIF-01` 缺键/`halfLifeDays=0.5`）：面板按首期支持值拒绝，不会静默改值/假成功，但当前值不能原样回存；`pending` 也不标这些值（如 `explicit=ask` 仍 `pending=null`），属首期已知口径差异（独立复核 S1，未收紧 service/config）。
- 面板校验是 service 之上的补校，不替代 service；被 service 拒绝时前端保留旧 state 并显示错误。
- 未做真实多用户/跨站/代理场景；`x-scribe: 1` 只覆盖本机同源面板边界。
- 独立复核指出、未修的小项：N3（确认/通过/忽略后焦点恢复）、N4（缺 `Content-Type` 仍执行；`x-scribe` 仍挡跨站）；S1 的值域差异见上。

### 5.5 独立复核

- 复核任务：`task-38`（reviewer）；范围：接口/权限/假控件/无障碍/测试/不破坏五页与 OKF。已 `complete`；报告详见其消息（此处摘要，未改任务写域）。
- **结论：无 blocker**；全量 16:47 复跑 783/783；定向 9 文件 107/107。已核对通过：GET/POST 形状、7 action 白名单、actor 固定/伪造拒绝、16KB、403/405/503/错误映射、`?library=` 忽略、GET 无副作用、假开关（11 项数据驱动；31+17 无按钮；未支持选项禁用；WRT risky 只读）、动作/失败保留/确认/防重复、五页与 OKF 未破坏。
- **已处理**：
  - S2（INJ-06「保存未改动」假 diff）：`diffFromPreset` 对 INJ-06 只比较运行时实际读取的 `maxTokensPerTurn`/`maxEntries`；`test/memory-panel.test.js` 增加 balanced 下保存 800/6 不产生 diff、改 900 产生 diff 的断言。
  - N1（只读区会计/文案）：已补 `32 implemented 未接线` + 91 项会计（11+32+31+17），`partialTitle` 改为「未接线 partial」；页面只列 31+17、32 只给计数/查法；决定与文档同步。
  - N2（三个「保存」同名）：已给 INJ-06/LIF-01/WRT-01 三个保存按钮加 `aria-label`（`保存 <方法 ID>` / `Save <id>`，新增 `memory.saveFor`），视觉文字仍为「保存」；`client-wiring` 21/21 通过。
  - N3（确认/通过/忽略后焦点）：代码推断，未做浏览器读屏验证；列为已知小项。
  - N4（缺 Content-Type）：`x-scribe` 仍挡跨站；补用例/收紧留后续。
  - N5（`implemented.js` 重复 WRT-06 键）：已删除较早的重复项，保留末尾带实现说明的一项；`memory-catalog` 26/26 通过、计数不变。
  - S3 的 approve/dismiss `ref` 路径：已把成功用例改为卡片 `ref`，裸 id 仍由错误/重复用例覆盖；`MemoryPage` 组件行为仍由 3081 浏览器走查 + 临时 VM E2E 覆盖（未入库），仓库内不做完整组件执行测试。
- **保留/未修**：S1（面板值域比 service/config 窄的可用性缺口）按 §5.4 列为已知口径差异；S3（仓库内没有执行 `MemoryPage` 的行为测试）由 3081 真实浏览器走查 + 临时 VM E2E（未入库）覆盖，仓库静态/VM 断言保留；评审提到的 16:42–16:46 并发更新/一次 VM 偶发失败在 16:47 全量 783/783 与单跑 21/21 中未复现。
- **未验证**：reviewer 未做真实浏览器视觉/键盘/读屏；未在 3081 发 POST（动作由 lead 走查与临时 dataDir 覆盖）；未重启 3080；多用户/远程/CSRF、性能/长跑不在本期。

## 6. 后续（未定）

- 91/80 项全量设置页；未接线方法真正接线后再开控件；notices 硬拒绝/自动禁用/持久化；通用 memory HTTP API/CLI/面板之外的客户端；条目编辑器/硬删/备份恢复/迁移 UI；OKF 开关是否入统一设置页；多用户/远程鉴权。

## 相关

* [13 记忆方法开关](./13-memory-switches-v1.md)
* [14 记忆开关首期](./14-memory-first-slice.md)
* [05 原生面板](./05-panel.md)
* [记忆运行时接口](../../cobweb/interfaces/memory-runtime.md)
* [记忆子系统元素](../../cobweb/elements/memory-module.md)
