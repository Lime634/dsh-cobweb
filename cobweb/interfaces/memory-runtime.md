---
type: Interface
title: 记忆运行时接口：memory 配置、/memory、memory_* 与存储/审计契约
description: 首期记忆运行时的对外契约：memory 配置与运行时设置、/memory 子命令、6 个 memory_* 工具、面板专用 /okf/net/memory 与设置页「记忆」子区子集、notices 依赖/冲突/首期偏差提示、$STATE/memory 存储/审计/注入日志、人确认与错误码；只有 11 个 WIRED 可由 /memory set 改变运行；24 项已实现·恒开/命令用（无需开关）与 9 项恒开不变量/接口（7 I + 2 X：CTL-02、CTL-09）只读；30 未接线 partial 与 17 design（5 候选 + 12 不做）只读；memory skill/指南只是文档（CTL-09），不新增接口；不包含通用 HTTP/RPC、全量设置页与未实现方法。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:11:20.376Z" }
paths: [ src/memory/config.js, src/memory/relations.js, src/memory/command.js, src/memory/tools.js, src/memory/panel.js, src/memory/store.js, src/memory/service.js, src/net/api.js, client.js, index.js, docs/plans/13-memory-switches-v1.md, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, docs/plans/16-two-page-web-ui.md, test/memory-relations.test.js, test/memory-panel.test.js, skills/memory.md, test/memory-skill.test.js, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-memory-coverage-order.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/memory-wired-switches-2026-12-26.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-runtime-first-slice.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md" ]
tags: [ interface, memory, runtime, commands, tools ]
anchors: [ { id: a1, at: "src/memory/config.js#DEFAULT_MEMORY_CONFIG", kind: format, note: 配置默认：enabled=true、preset=manual、review 开、admin/causal 关、capture 候选 }, { id: a2, at: "src/memory/config.js#resolveMemoryConfig", kind: function, note: 基线→预设→config→运行时→会话 mode；design/不支持值进 pending；解析结果带独立 notices }, { id: a3, at: "src/memory/command.js#createMemoryCommand", kind: function, note: /memory 子命令契约；approve/dismiss 只以 human actor；status/preset/set 展示 notices }, { id: a4, at: "src/memory/tools.js#createMemoryTools", kind: function, note: 6 个 memory_* 工具的参数与边界 }, { id: a5, at: "src/memory/service.js#buildInjection", kind: function, note: 注入文本与预算/去重/缓存/压缩重注入 }, { id: a6, at: "src/memory/service.js#captureTurn", kind: function, note: 轮末摘录→候选；不直接生效/不写 cobweb }, { id: a7, at: "src/memory/store.js#readStore", kind: function, note: 存储格式（single-md/multi-md）与损坏 issue }, { id: a8, at: "index.js#memory:recall", kind: snippet, note: systemPrompt 段 order 885；默认 manual 不注入 }, { id: a9, at: "src/memory/relations.js#deriveNotices", kind: function, note: 13 个依赖/冲突/首期偏差 code 的纯派生；不改值、不进 pending；关总闸返回空数组 }, { id: a10, at: "src/memory/panel.js#handleMemoryGet", kind: function, note: 面板 GET：state = status/controls/review（仅 11 WIRED 控件；只读复核）；session/cwd 只在 query }, { id: a11, at: "src/memory/panel.js#handleMemoryPost", kind: function, note: 面板 POST：enabled/preset/set/mode/approve/dismiss/reset 白名单与字段白名单；actor 固定 human；WRT/INJ-06/LIF-01 补校 }, { id: a12, at: "src/net/api.js#createNetHandler", kind: function, note: /okf/net/memory 路由、x-scribe/16KB、独立错误映射（E_NOT_READY→503）；?library 忽略 }, { id: a13, at: "client.js#MemoryPage", kind: function, note: 设置页默认「记忆」子区：可点总闸/5 预设/11 WIRED/会话模式/候选确认；未接线与 design 只读，不伪造开关 } ]
---

# 配置（`memory` 对象）

`cordis.patch.yml` 或 profile 配置里可给 `memory` 对象；`readConfig` 启动时校验，非法值抛 `E_MEMORY_CONFIG`/`E_MEMORY_PRESET`/`E_MEMORY_VALUE`/`E_MEMORY_INVARIANT`/`E_MEMORY_NOT_IMPLEMENTED`，不静默回退。完整说明见 [13 §7](../../docs/plans/13-memory-switches-v1.md) 与 [14](../../docs/plans/14-memory-first-slice.md)。

```yaml
memory:
  enabled: true                 # 总闸；关=停止新动作/撤下工具/停注入捕获；不删数据
  preset: manual                # manual|compat|balanced|okf|full|custom；首启默认 manual
  toolGroups:
    memory_review: { enabled: true }    # 可关；memory_admin/memory_causal 未实现，开了也不注册
  methods: {}                   # 显式覆盖 M；未写=继承 preset
  options: {}                   # 显式覆盖 O；如 STO-01、INJ-06
  scopes: { session: true, project: true, user: true, team: false }  # team 首期不可开
  sessionOverrides: {}          # { "<session-id>": { mode: "auto|write-only|off" } }
  capture: { scope: project, maxChars: 2400, minChars: 20, minAssistantChars: 10 }  # 首期扩展；候选值
```

- 基线/预设数据在 `src/memory/catalog.js`：`manual` 是 13 的安全基线；`balanced` 只是 `recommended:true`，`default:false`；`manual` 之外的 delta 是完整替换值，不深合并。
- 运行时设置：`$STATE/memory/settings.json`（`/memory on|off|preset|set|tools|mode|reset` 写；优先于配置；`reset` 清空回配置默认）。`/memory status` 显示 `settings` 与 `settingsIssues`；损坏的设置不静默接受。
- 未实现/不支持：`resolveMemoryConfig` 把 design 方法、以及不支持的值（`STO-01=okf`、`STO-02` 含 `global`、`INJ-05=full-or-near-full` 等）记入 `pending`，不生效；`/memory set` 对 design/I/X/不支持值直接拒绝。解析结果另带 `notices`（见下）。
- 工具组：`core` 恒开（5 个核心工具）；`memory_review` 可 `/memory tools review off`；`memory_admin`/`memory_causal` 首期未实现，`pending` 标 `tool-group-unimplemented`，不注册假工具。
- 会话 `mode`：`auto`（默认）、`write-only`（不自动注入、可捕获）、`off`（不注入不捕获）；只影响自动面，显式工具/命令仍可用。

# 依赖/冲突/首期偏差提示（`notices`）

`resolveMemoryConfig`/`resolveFor` 的结果带 `notices: [{ code, kind: 'dependency'|'conflict'|'first-slice', severity: 'warn'|'info', ids: string[], message }]`；`deriveNotices(resolved)` 在 `src/memory/relations.js`，输入是已解析的当前有效配置。总闸 `enabled:false` 时返回空数组；只提示，**不改变任何解析值、不阻塞保存、不进 `pending`**。`pending` 仍是“要求了但未实现/未接线/值不支持”；`notices` 是“值已生效，但实际后果有依赖失效、冲突或首期偏差”。

首期 13 个 code（覆盖 11 个 WIRED 组合）：
- 注入：`INJ-04_REQUIRES_INJ-01`（INJ-04 开而 INJ-01 关，压缩后不重注入；warn）；`INJ-01_WITHOUT_INJ-08`（工具撤下但注入与 `/memory` 仍生效，13 §6 的读取依赖由内置检索承担；info）；`INJ-01_TRIGGER_UNSUPPORTED`（只含未实现触发点，自动注入不会发生；warn）；`INJ-01_TRIGGER_COMPACTION_ONLY`（只含 compaction：INJ-04 关时 warn“实际不会注入”，INJ-04 开时 info“只有压缩后会重新构建”）；`INJ-01_TRIGGER_EXTRAS`（含 pre-action/failure 等未实现触发点；info）；`INJ-05_SUMMARY_NOT_IMPLEMENTED`（有效值为摘要/索引形态时说明首期实际只给地图或地图+片段；info）。
- 捕获：`CAP-02_SYNC_FIRST_SLICE`（首期同步轮末摘录，不用 LIF-07 队列/后台/重试/封存；13 §6 队列依赖在首期不成立；info）；`CAP-02_TRIGGER_NO_TURN_END`（trigger 不含 turn-end；warn）；`CAP-02_TRIGGER_EXTRAS`（含 decision/event 等未实现触发点；info）；`CAP-02_WRITE_POLICY_OFF`（CAP-02 开而 `WRT-01.auto=off`，自动捕获不写；warn）；`CAPTURE_SCOPE_FALLBACK`（`capture.scope` 关闭但还有其他作用域，捕获回退；info）。
- 写/作用域：`CAP-01_WRITE_POLICY_OFF`（CAP-01 开而 `WRT-01.explicit=off`，显式写被拒；warn）；`NO_SCOPE_ENABLED`（三个作用域全关且有 INJ-01/CAP-02，无数据源或无可写域；warn）。

展示位置：
- `/memory status` 与 `/memory status --json`：`memory.notices`（数组）；`/memory preset <name>`、`/memory set <ID> <value>` 的文本回显保存后的 notices；`memory_status` 工具返回 `notices`。
- `set` 返回的是**保存后的全部 notices**（不按 id 过滤），这样改作用域/写策略时也能看到跨项影响；`preset` 同理。
- 提示里的 `ids` 是相关方法/选项 ID（如 `CAP-02`、`WRT-01`）；`message` 可直接展示给人/模型；`kind` 用于分类，`severity` 只区分“注意/说明”，不影响保存结果。
- 不做硬拒绝/自动改值：预设切换与“先设 INJ-04 再补 INJ-01”等顺序下可能短暂出现提示；用户可继续改到一致。完整 13 §9 依赖/冲突表与硬校验仍未逐条实现。

# 模型工具（6 个）

注册前缀 `memory_`；参数封闭（`additionalProperties:false`）；不接受 `verified`/`status`/`generated`/`approved`/`review` 等自证或裁决参数；输出统一 `{ok, ...}` 的 JSON 文本。`memory_admin`/`memory_causal` 不注册。`cobweb_*` 另计、保留。

| 工具 | 契约 | 不做 |
|---|---|---|
| `memory_search` | 词法检索 user/project/session；默认 auto；只返回 `active` 且未过期；`include` 可加 `candidate/disputed/superseded/archived/rejected/all`；`include_expired`；`kind/tags/limit`；`mode` 首期只有 `lexical`。返回卡片（id/ref/kind/title/status/trust/scope/tags/snippet/score/expired）。 | 不做语义/图/因果；不返回整篇正文；不写；不读 `cobweb/`（用 `cobweb_find`）。 |
| `memory_read` | `ref` = 记忆 id 或 `memory:<scope>:<id>`；`scope` 可选；读全文/元数据；成功读累加 `read_count`（best-effort）。 | 不搜索列表；不写；不读 `cobweb/` 概念（用 `cobweb_show`）。 |
| `memory_write` | `kind/title/body` 新建；`id` 更新；`scope` 默认 auto（项目内→project，否则 user）；`tags/importance/valid_until/supersedes/mode=direct|candidate`。显式写受 WRT-01；候选/自动只产候选；同标题同 kind 同状态去重；内容变更把 verified 降级；脱敏。 | 不能写 verified/status；不能批准候选；不能硬删；不能写 `cobweb/`（项目决策/证据用 `cobweb_write`）。 |
| `memory_forget` | `ref`；`action=archive|dispute|restore`（默认 archive）；`reason` 只记审计；软删/争议/恢复。 | 不硬删（`/memory purge <id> --yes`）；不取代（用 `memory_write({supersedes})`）；不批候选。 |
| `memory_status` | 只读：总闸/预设/工具组/pending/notices/diff/实现计数/条目计数/待确认/存储/预算/最近注入/最近审计/issues；`include_entries` 可列卡片。 | 不返回整库正文；不把注入次数当效果；不验收；不改开关；不自动修复提示。 |
| `memory_review` | `action=list`（候选/争议/冲突/过期）或 `inspect`（单条全文）；只读。 | 不 approve/dismiss/resolve；不写 verified；不替代 `/cobweb verify`。 |

# `/memory` 命令（人确认入口）

`/memory status [--entries] [--limit N] [--json]`（含依赖/冲突/首期偏差提示）、`on`、`off`、`preset [name]`、`set <ID> <value>`、`tools [review on|off]`、`mode [auto|write-only|off]`、`reset`；条目：`list/search/read/add/update/forget/unforget/handoff`；人工确认：`proposals [approve|dismiss <id>]`、`review [approve|dismiss|inspect <id>]`；运维：`audit [--injections]`、`health`、`budgets`、`reindex`、`migrate <single-md|multi-md>`、`export [--format json|md] [--out 路径]`、`import <路径>`、`adapters`、`backup [--label]`、`backups`、`restore <name>`、`trash`、`purge <id> --yes`、`home`、`help`。

- `approve/dismiss` 只在命令或设置页「记忆」子区以 `human:<userName>` 发生（面板经专用 `/okf/net/memory`，actor 服务端固定）；service 断言 actor 前缀 `human:`，模型工具没有入口。候选→`active`+`trust:verified`+`verified:{by,at}`；否定→`rejected`；`restore` 回候选/归档前状态。
- `export` 输出 `dsh-cobweb/memory-export@1`（JSON）或带 `<!-- memory:entry -->` 分段的 Markdown；不含 settings/凭据；`import` 只进候选、新 id、按当前上下文映射到 user/project/session。
- `purge` 需 `--yes`，条目进 `$STATE/memory/trash/<id>.json`；不是一键可恢复；审计记 `purge`。
- 未知子命令/非法参数返回 `kind:'error'` 文本，不抛到宿主。
- `status`/`preset`/`set` 展示 notices 时：`status` 在 pending 之后、diff 之前列“依赖/冲突/首期偏差提示：N 条（已保存；不自动改值）”；`preset`/`set` 附在回显末尾；`--json` 在 `memory.notices` 给数组。

# 面板专用 HTTP（`/okf/net/memory`，设置页「记忆」子区）

面板专用子集，不是通用记忆 HTTP/RPC API。路由只在 DSH web 宿主存在时注册；`x-scribe: 1`、JSON、16KB；`?session=&cwd=` 只在 query（POST 同，不从 body 取）；`cwd` 须绝对/存在/目录/无 NUL/≤4096；`?library=` 忽略。actor 由服务端按 `userName` 固定为 `human:<userName>`；请求体不得带 `actor/verified/status` 等未知键（`E_ARGS`）。schema `dsh-cobweb/memory@1`。

- `GET`：只读、无副作用；返回 `{schema, ok, as_of, status, controls, review}`。`status` 是 service 状态去掉完成度/覆盖台账后的面板视图（保留 `ok,memory,counts,pending,stores,budgets,lastInjection,recentAudit,issues`；不含 `implemented/partialMethods/designMethods/wiredMethods/wiredNote/knw`；`notices` 过滤 `first-slice`）；`controls` 仅 `methods`（仅 11 个 WIRED，字段 `{id,name,value,enabled,source,pending,control}`）、`presets`、`sessionModes`；`review` 为候选/冲突/过期（pending 上限 20，`ok,action,pending,pendingCount,conflicts,expired,issues,notes`）。完整台账与首期提示用 `/memory status --json`（`service.status`），不构成新写入口。
- `POST`：`{action, ...}`，action ∈ `enabled/preset/set/mode/approve/dismiss/reset`，字段按 action 白名单；成功 `{schema,ok,as_of,result,state}`，`state` 即动作后的完整 GET 形状；失败保留旧状态并返回 `{schema,ok:false,as_of,error:{code,message,detail?}}`。`approve/dismiss` 复用 service 人确认（actor=`human:<userName>`）；`set` 面板侧补校 `WRT-01`/`INJ-06`/`LIF-01` 形状与值（缺键/字符串数字/缺 `enabled`/改 `risky` → 400 `E_ARGS`），范围/不支持值仍由 service 报 `E_MEMORY_VALUE`/`E_MEMORY_NOT_IMPLEMENTED`。
- 状态码：缺 `x-scribe` 403 `E_FORBIDDEN`；方法不许 405 `E_METHOD`；未就绪 503 `E_NOT_READY`；404 `E_NOT_FOUND`/`E_MEMORY_NOT_FOUND`；409 `E_NO_PROJECT`/`E_LOCKED`/`E_MEMORY_STATUS`/`E_MEMORY_CONFIRM`/`E_MEMORY_WRITE_OFF`/`E_MEMORY_SCOPE_DISABLED`；其余 `E_MEMORY_*` 与 `E_ARGS` 400；未知码 500 `E_INTERNAL`；不回堆栈。
- 首期边界：只有 11 个 WIRED 有控件；未接线 partial（30）与 design（17）以及 24 项恒开/命令用、9 项恒开不变量/接口（7 I + 2 X：`CTL-02`、`CTL-09`）都不在成品面板展示（无按钮、无只读清单；台账留在 `/memory status --json` 与项目记录）；不是 91/80 项全量设置页；条目编辑/硬删/备份恢复/迁移/健康/成本/活动/图谱/Ask 未做。`CTL-09` 升 implemented 是补 bundled memory skill/README/17 指南，不改本接口的控件、写门与错误映射。`WRT-01` 只开 `explicit=direct/candidate/off`、`auto=candidate/off`，`risky` 只读保留；历史/配置的越界当前值（如 `explicit=ask`）须先选可用值再保存，不静默改值；`LIF-01` 历史缺 `halfLifeDays`/`floor` 时要求补齐；`INJ-06` 需两个数字键。
- 两页整合（2026-12-26）：`MemoryPage` 现在是**设置页默认的「记忆」子区**的入口；旧页面位置由 [两页 UI 决定](../decisions/2026-12-26-two-page-web-ui.md) 取代，见 [16](../../docs/plans/16-two-page-web-ui.md)。CTL-09 的 `skills/memory.md` 与 README/17 指南只是文档，不新增接口/开关/工具。
- P0-C 面板清理（2026-12-26，[决定](../decisions/2026-12-26-memory-panel-cleanup-p0c.md)）：面板 GET 不再下发完成度/覆盖台账与首期偏差 notices，`controls` 仅三项，方法去掉 `status/note/wired/type/domain`；POST 动作、写门、错误映射、`x-scribe`/16KB/actor 与 `/memory status --json` 均不变；候选/争议复核保留。P0-C 需重启 `dsh-web` 后在线生效。

# 存储与审计

- `$STATE/memory/`（由 `DSH_COBWEB_STATE_DIR`/`XDG_STATE_HOME`/`~/.local/state/dsh-cobweb` 推导；不写项目仓库）。
- `user/`、`projects/<key>/`、`sessions/<key>/`；每目录 `meta.json`（`dsh-cobweb/memory-store@1`）+ 主形态：`single-md` 的 `MEMORY.md` 或 `multi-md` 的 `entries/<id>.md` + 派生 `MEMORY.md`。
- 条目 frontmatter 字段：`id/kind/title/status/trust/scope/tags/importance/version/created_at/updated_at/source`，可选 `valid_until/verified/supersedes/superseded_by/archived_at/rejected_at/previous_status/read_count/last_read_at`。正文是 Markdown。
- `audit.jsonl`：动作、actor、id、scope、标题摘要、状态/版本、changed、原因、redacted 类型；**不记正文与密钥**。`injections.jsonl`：session、trigger、ids、mapIds、tokens、budget、entriesBudget、dropped、at。
- 写事务：`withStoreLock`（按目录 canonical 锁）+ `writeAtomic` + 快照回滚；审计失败回滚；损坏条目让写门 `E_MEMORY_CORRUPT`（fail-closed），读跳过并报 warning；`/memory health` 暴露问题，`reindex`/`migrate` 显式修。
- 密钥形态（私钥块、`sk-*`、`ghp_*`、`AKIA*`、Bearer、password/secret 赋值）在写前一律替换为 `[已脱敏:<类型>]`；标题/正文/标签都过；注入/审计不落密钥。

# 注入与自动捕获

- 注入段：`systemPrompt.section` `memory:recall`，order 885（在 `cobweb:map` 880 之后、库地图 899 之前）；`INJ-01` 关、总闸关、会话 `off`/`write-only`、子 agent 返回空；`INJ-02` 首期只做 systemPrompt 通道。
- 进入自动注入的只有 `active` 且未过期；`candidate/disputed/superseded/archived/rejected` 与过期**永不**自动注入（不变量；显式 search/read 可查）。预算 `INJ-06` 默认 `{maxTokensPerTurn:800, maxEntries:6}`（候选值；800 是 token 估算，不是 fish 的 800 字）；会话去重；同 query 缓存；`compaction/end` 后清已见并重注入；写新条目后下一次重建；审计 `injections.jsonl`；失败 fail-open。
- 轮末捕获：`CAP-02` 开且 `trigger` 含 `turn-end`；只处理 `turn/end` 的 `completed`；取本轮最后人类 user + 助手文本，确定性摘录（不是模型总结）→ `candidate`、`trust:auto`、`tags:['turn-end']`、`source.via=turn-end-excerpt`；默认落 project（无项目/关闭则 user/session）；长度门槛 `capture.minChars/minAssistantChars`；`maxChars`；脱敏；不写 `cobweb/`。manual 下不订阅 `session/event`、不捕获、不注入。
- 捕获只产候选，不自动 active；候选不自动注入；`CAP-02` 的 `decision/event` 触发、模型总结、L0/L1/L3、后台整理未实现（partial/design）。

# 错误与失败方向

- 代码：`E_MEMORY_CONFIG/PRESET/VALUE/INVARIANT/INTERFACE/UNKNOWN_METHOD/NOT_IMPLEMENTED/SCOPE/SCOPE_DISABLED/NO_PROJECT/DISABLED/ARGS/KIND/STATUS/TAG/TOO_LONG/CONFIRM/HUMAN_ONLY/BACKUP_NOT_FOUND/IMPORT/CORRUPT/FORMAT/SETTINGS/AUDIT/COMMIT/COMMIT_PARTIAL` 等；工具消息以 `CODE ` 开头。
- 写失败：回滚/零落盘（`E_AUDIT`/`E_COMMIT`）；损坏存储 fail-closed；读/注入/审计旁路失败 fail-open（记 logger；注入返回空串）。
- 不保证：不保证召回有效、不漏召、不误召；不保证候选/摘录质量；不保证预算数字；不保证 `balanced` 等预设达到 13/10 描述的完整效果（见 pending/partial）；notices 只覆盖首期 11 个 WIRED 组合，不断言覆盖 13 §9 全部依赖/冲突，也不保证提醒后配置就一致。

# 非本接口

- 通用记忆 HTTP/RPC/管理 API、91/80 项全量设置页、面板之外客户端；`memory_admin`/`memory_causal`；审批瀑布 `approval`；语义/向量/图/因果；外部适配器/团队/同步/云/自更新；OKF 原有开关（`cobwebRecall`/`cobwebTokens`/`map`/`subagentHints`/库 recall）不并入 `/memory` 清单，继续独立生效。面板专用 `/okf/net/memory` 子集见上节（`CTL-04/05` 为 partial，不是 completed）；两页整合只改入口，不新增记忆能力；CTL-09 的 memory skill/README/17 指南是文档，不是运行时接口。
- 13 §9 完整依赖/冲突表的硬校验/自动禁用（首期只有 13 个非阻塞 notices）；条目编辑/健康/成本/活动/图谱/Ask/备份恢复 UI；多用户/远程鉴权/CSRF 令牌（仅 `x-scribe: 1` 与 loopback 部署边界）。

## 相关

* [两页 UI（蛛网/设置）与按需条目 HTML 页](../decisions/2026-12-26-two-page-web-ui.md)
* [16 两页 UI 与按需条目 HTML 页](../../docs/plans/16-two-page-web-ui.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [记忆开关首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [记忆面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md)（页面位置已由两页 UI 取代；`/okf/net/memory` 子集仍有效）
* [13 记忆方法开关](../../docs/plans/13-memory-switches-v1.md)
* [12 记忆功能与接口覆盖](../../docs/plans/12-memory-coverage-v1.md)
* [记忆先覆盖后开关](../decisions/2026-12-24-memory-coverage-order.md)
* [设置是功能的可选化](../decisions/2026-12-24-settings-as-optionality.md)
* [记忆形态](../decisions/2026-12-23-memory-okf-form.md)
* [首期依赖/冲突提示决定](../decisions/2026-12-26-memory-first-slice-notices.md)
