# 来源抽取：现有 dsh-cobweb / OKF（0.3.1）

> 用途：记忆覆盖的“我方”来源。只读 0.3.1 代码与 `cobweb/` 知识网；未改代码、未运行、未加功能。  
> 口径：这是**现状**，不是记忆套件已实现；当前 OKF 只做项目知识网 + 本地知识库，不做对话捕获、不做个人记忆、不做后台整理。  
> 证据：`index.js`、`src/cobweb/*`、`src/net/*`、`src/library.js`、`src/ingest.js`、`cordis.patch.yml`、`cobweb/interfaces/*`、`README.md`、`test/*`（2026-12-24 工作区）。

## 0. 一句话与计数

- 角色：**项目知识/证据/决策层**（CORE-10）；记忆相关面是“项目 typed OKF + 本地 OKF 知识库 + 4 个项目工具 + `/cobweb` + 五页面板 + 每轮地图”。
- 模型工具：**4 正名 + 2 别名**（`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`；`scribe_ask` / `scribe_show`）。
- 斜杠命令：**`/cobweb` 16 个子命令**（lint/ask/eval/map/status/lib/viz/ingest/verify/why/project/case/link/note/pin/unpin）+ `/scribe` 旧名 + `/blueprint lint`；`/cobweb lib` 另有 15 组操作/17 个动词（含 `undo/restore`、`enable/disable`），`/cobweb project` 4 个，`/cobweb case` 5 个。
- 注入：**3 个 systemPrompt 段**（`cobweb:map` 880、`scribe:library-map` 899、`scribe:library` 900）+ 子 agent 定向提示（`agent/created` 作用域段）。
- 存储：项目 `cobweb/`（typed OKF + `basis.json`）、库 `packs/` + `cases/`、用户状态 `overlay/` + `activity.jsonl`、笔记投影、库 `influence.jsonl` / `usage` / `budget` / `trash`。
- 写入：`cobweb_write`（项目，锁+事务+`if_match`）、`/cobweb ingest`（库，模型抽取+校验+续跑）、`/cobweb verify`（库，人确认）、`/cobweb case freeze|add|verify`、overlay（人）。
- 未知/边界：无对话捕获/自动总结/后台整理；无个人/团队/共享仓库记忆；无首轮冻结/压缩后重注入/每消息命中/动作前召回/未调用回退；无注入审计（项目地图）；无向量检索（`cobweb_find` 纯词面；面板 `/okf/lib/ask` 有可选语义层）；**无整库导出/备份/迁移**（有入库资产 `--export`、包 `trash/undo`、旧目录 `migrateProduce`）；`auto`/`idleMinutes` 遗留未接线。

## 1. 模型工具

| 名称 | 类型 | 作用与关键行为 | 证据 |
|---|---|---|---|
| `cobweb_find` | 读/检索 | 项目概念 + 案例决定/锚点 + 理论三桶词面检索；只给命中卡片（标题、`ref`/`read`、`status`、信任、版本、命中方式、匹配 `paths`/`anchors`），不返正文；`scope` 默认 all，别名 `library`=case+theory、`both`=all；`family`/`question_key`/`kind`/`path`/`at` 收窄（`path`/`at` 只过滤 project 桶）；`top` 每桶 1–30 默认 10；空 query 仅在收窄时列清单，否则 `E_EMPTY_QUERY`；合法 ref 先精确解析；`deprecated` 不隐藏、卡片带 `status`；记 `find` activity | `src/cobweb/tools.js#L214`；`cobweb/interfaces/model-tools.md` |
| `cobweb_show` | 读/切片 | 按切片打开项目概念/锚点、案例概览/决定/锚点（不返整篇）、理论条目；`section` 标题或 `L<a>-L<b>`；`max_chars` 默认 2000（200–8000）；`include_inferred` 才读 overlay；理论旧 digest 显示当前正文 + 版本提示；记 `open` activity | 同上 `#L281` |
| `cobweb_write` | 写/管理 | 新建/更新/移除项目概念；校验类型/必填/`paths`/`refs`/`anchors`/Decision/影响；`if_match` 冲突检测；事务落盘；自动并入 `basis`；重建索引/日志；返回写后 project check；`remove:true` 只接受 `path/root/if_match/library`；Decision 可原地修订/删除/改类型；改类型时旧决定字段自动清理；严格 YAML 往返 | `#L336`；`cobweb/interfaces/model-tools.md` |
| `cobweb_check` | 读/结构 | 只读结构/一致性体检：`scope` 默认 project（概念/锚点/Decision/refs/influences/basis 对账）、case、all；`data_readiness` 全量；`ok` 只表示本 scope 无 FAIL；不写文件、不是验收 | `#L444` |
| `scribe_ask` | 读/别名 | ≈ `cobweb_find({scope:"library"})`（默认 top 20、夹 30，同形，notes 提示迁移） | `#L479` |
| `scribe_show` | 读/别名 | ≈ `cobweb_show`；旧 `{slug,file}` 兼容；`{slug}` 包摘要不再支持 | `#L514` |

工具统一形状 `{name, description, parameters, output:{schema,render}, execute}`；`index.js` 给每个工具追加可选 `library` 参数并包 `withLibrary`；`cobweb_write` 的 execute 为 async。工具**不调模型、不弹审批**；校验+锁+日志+事务替代。

## 2. 命令 / CLI / 面板 / HTTP

| 名称 | 子命令/操作 | 作用 | 证据 |
|---|---|---|---|
| `/cobweb` | `lint` `ask` `eval` `map` `status` `lib` `viz` `ingest` `verify` `why` `project` `case` `link` `note` `pin` `unpin`；默认 `status` | 库体检/翻库/评测/地图/状态/库管理/可视化/入库/人确认/来源追问/项目/案例/overlay；`/cobweb` 无 `run` | `index.js#L1099-1888`；`cobweb/interfaces/commands-and-config.md` |
| `/cobweb lib` | `list` `add` `enable` `disable` `collect` `notes` `json` `recall` `catalog` `get` `adopt` `drop` `trash` `undo`/`restore` `show` `open`（另有 `recall default on|off`） | 多库包管理；`recall on|off` 为**每会话**库召回开关，`recall default` 为库级默认；`trash`/`undo` 回收站；`catalog/get/adopt/drop` 目录下载；`notes` 热层对账；`open` 打开本地目录 | `index.js#L1176-1450`；`cobweb/interfaces/commands-and-config.md` |
| `/cobweb project` | `init [--root] [--name] [--id p-…]` `status [--root]` `list` `use <p-…|路径> [--root]` | 项目注册/绑定；`init` 幂等补 `basis.json`（与 write 同锁）；`status`/`list` 只读；`use` 只绑定不建 basis | `index.js#L1634-1740` |
| `/cobweb case` | `list` `check` `freeze` `add` `verify` | 案例列表/检查/冻结快照/登记外部/人确认；`verify` 只确认库内新式案例（追加 `human:`、`draft→stable`、写案例 log；不是验收） | `index.js#L1740-1840`；`cobweb/interfaces/case-and-theory.md` |
| `/cobweb ingest` | `<文件|网址> [--span] [--export] [--title 名字] [--out 目录]` | 文档/网页入库：切段、模型抽断言、校验（引用/覆盖/自足/价值）、判重/决策、落盘；默认单次至多 24 段，超限/失败显式记录、再跑续跑；`--span` 抽取式（引文由代码切）；`--export` 复制资产 | `index.js#L1510-1587`；`src/ingest.js` |
| `/cobweb verify` | `<包内路径>` | 人确认库概念：追加 `human:<userName>`、`draft→stable`、重建索引、写 log | `index.js#L1587-1612` |
| `/cobweb why` | `<包内路径>` | 从 `local/ops` 追入库断言与原文引用 | `index.js#L1612-1634` |
| `/cobweb eval` | `[--verbose|--baseline]` | 用 `evals/retrieval-cases.json`（36 题）量词面检索 Top1/Top3/Top5/MRR；不是效果/验收 | `index.js#L1130-1148`；`cobweb/interfaces/library-layout.md` |
| `/cobweb map` | — | 输出库地图（包/入口/ask 路径） | `index.js#L1149-1153` |
| `/cobweb link/note/pin/unpin` | overlay 薄包装 | 人写个人关联/笔记/置顶；只写 `$STATE/overlay/`，不写项目/证据/basis，不记 activity；`by: human:<userName>` | `index.js#L1842-1888` |
| `/scribe` | = `/cobweb` | 旧名别名一版 | `index.js#L2070-2078` |
| `/blueprint` | `lint [包]` | 只读蓝图层 lint；`build/fill/case` 已下线；不扫 `<lib>/cases/` | `index.js#L2080+` |
| `/okf/net` | GET/HEAD `''`/`state`/`project`/`case`/`theory`/`search`/`graph`/`anchor`；POST `/overlay` | 面板网络读模型 + overlay 写；prefix raw handler；`x-scribe: 1`；body ≤16KB；`POST /overlay` 唯一写入口（add/remove edge/note、pin/unpin），只写 overlay；`by` 服务端填 `human:` | `index.js#L743-770`；`src/net/api.js`；`cobweb/interfaces/http-and-panel.md` |
| `/okf/lib` | `state` `show` `catalog` `ask` `concept` `eval` `dashboard` `check` `act` | 旧库 API 保留；`ask` 可选语义层（装了就用，`?lexical=1` 强制词面）；`act` 需动作头（enable/disable/adopt/drop/restore/notes/collect/get/add-git/open）；`ask`/`concept`/`eval` 虽 GET 也要求 `x-scribe`（写账本/扫全库） | `index.js#L358-640`；`cobweb/interfaces/http-and-panel.md` |
| `/okf/viz/<key>` `/okf/sample` `/okf/dash` `/okf/tokens.css` | — | 可视化/示例/旧看板/设计令牌 | `index.js#L662-740` |
| 面板 | 五页：项目（橙，可写）/案例（绿，只读）/理论（蓝，只读）/检索/关系；中英 locale；overlay 加删边/笔记/置顶；刷新失败保留旧数据+重试；`aria-busy`；键盘焦点 | 原生 React 单文件 `client.js`（约 4.7k 行）；`/okf/net` 只读+overlay POST | `client.js`；`cobweb/interfaces/http-and-panel.md` |
| skill | `cobweb`（唯一） | 项目知识网规范 + OKF 读写硬规则 + 决策/影响/依据；`/cobweb ingest` 仍用模型，但 skill 本身只是说明 | `skills/cobweb.md`；`index.js#L2010-2050` |

## 3. 宿主接缝

| 接缝 | 行为 | 证据 |
|---|---|---|
| `systemPrompt`：`cobweb:map` order 880 | 每请求按会话 cwd 找项目根；`cobwebRecall=false` 时 0；取当前用户消息（cap 500 字；子 agent 不传）作为 query；`buildCobwebRecall` 输出入口 + 概念标题/status + 最多 5 条相关/置顶切片（3 置顶+query 命中，共享 `cobwebTokens` 预算，默认 200，clamp 60–2000）；无 `index.md` 但有项目标记 → bootstrap 一句；普通目录 0；**每请求重建，不冻结**；不记注入审计 | `index.js#L1947-1985`；`src/cobweb/recall.js` |
| `systemPrompt`：`scribe:library-map` order 899 | 库地图固定文本（包/入口/ask 路径）；`cfg.map===false` 时 0；子 agent 命中定向提示时置空 | `index.js#L1938-1945`；`index.js#L895-935` |
| `systemPrompt`：`scribe:library` order 900 | 库召回段（`recallText`）；按 `recallOn(lib, sid)`（会话开关/默认）；每次注入记 `influence(kind:'recall', tokens)`；子 agent 可被定向提示替换 | `index.js#L1890-1925`；`src/library.js#L858` |
| 子 agent 定向提示 | `agent/created` 时对 `delegationDepth>0` 的 agent，用任务文本匹配最相关包，注册该 agent 作用域的 `scribe:library`（900）与 `scribe:library-map`（899）；命中后全库地图置空；`subagentHints=false` 不挂监听 | `index.js#L895-950` |
| `agent/created` | 挂子 agent 提示；不写项目/记忆 | 同上 |
| `tools` | 注册 6 个（4+2）；失败只 warn；工具面不做 approval；`cobweb_write` 校验+锁+事务 | `index.js#L1985-2008` |
| `commands` | `/cobweb`、`/scribe`、`/blueprint` | `index.js#L2067-2085` |
| `webServer` | 注册 `/okf/net` prefix raw、`/okf/lib`、`/okf/viz`、`/okf/sample`、`/okf/dash`、`/okf/tokens.css` | `index.js#L662-770` |
| `skills` | 注册 `cobweb` provider（`dsh-cobweb`，bundled，rank 600） | `index.js#L2010-2050` |
| 无接缝 | 无 `agent/pre-step`、无 `systemPrompt.context`、无 compaction/hook、无 `turn/end` 捕获、无 `approval` 写门、无 `schedule` 后台（`auto`/`idleMinutes` 只解析未接线）、无 session 事件写入 | 代码全文；`cobweb/interfaces/commands-and-config.md` “遗留项” |

## 4. 存储与格式

| 项 | 内容 | 证据 |
|---|---|---|
| 项目知识网 | `<项目根>/<cobwebDir>/`（默认 `cobweb`）；typed OKF v0.3 扩展；7 类；每概念 `.md` + `index.md`/`log.md`；`basis.json`（`project_id`、theory/cases pin、`public`、`git`）；`assets/`；`paths` 项目根相对；`refs` 库路径/node/URL；`anchors`；`sources`；`verified`；`generated` | `cobweb/interfaces/cobweb-format.md`；`src/cobweb/*` |
| 项目身份/状态 | 用户状态目录 `$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`：`projects.json`、`bindings.json`、`cases.json`、`overlay/`、`activity.jsonl`（+ `activity.1.jsonl`）；可删可重建；不进项目/包/交付物 | `cobweb/interfaces/library-layout.md`；`src/cobweb/state.js` |
| 本地库 | `<lib>` 默认 `~/okf-lib`；`packs/<slug>/`（理论/旧案例/蓝图的扫描范围）、`cases/`（新式案例包，单独发现/加载；`cobweb_find`/面板也能检索到）、`disabled/`、`local/`、`downloads/`、`notes/`、`.state/`（manifest、trash、locks、influence.jsonl、budget.json） | `cobweb/interfaces/library-layout.md`；`src/cobweb/cases.js` |
| 新式案例 | `cases/c-<10hex>/`：`index.md` + `case.md` + `assets/src/**`；`snapshot`（folder/linked）、`fingerprint`、`case_id`；`type: Case`；`verified` 人确认；`freeze` 拒绝符号链接源；`add` 登记外部；`verify` 只新人确认 | `cobweb/interfaces/case-and-theory.md`；`src/cobweb/freeze.js`、`case-verify.js` |
| 旧式案例 | `packs/*/cases/*.md` 只读；补充 `cases/annotations.json`（`inferred:true`、逐字 quote、`anchors`/`question_keys`/决定 options+alternatives；不进声明/证据/basis）；当前 12 旧 + 65 新 = 77 个案例（本文件只抽 OKF 自身，不重列） | `cobweb/interfaces/case-and-theory.md`；当前库状态 |
| 笔记投影/热层 | `notes/` 默认 `<lib>/notes`；`projections: [okf, notes]`；冷层变化后投影；人改过的不动；`/cobweb lib notes` 对账；`reconcileNotes` | `index.js`；`src/projections.js`/`src/notes.js`（实现路径以代码为准）；`cobweb/interfaces/library-layout.md` |
| 审计/观测 | 库 `influence.jsonl`（recall/ask/open/distill；只记查阅/使用线索，不是采纳）、`usage`/`budget`（模型调用计数/上限）、`activity.jsonl`（find/open/search，按会话）、`ops/*.json`（入库运行记录，`/cobweb why`）；**项目地图注入不记审计**；`activity` 只记查阅，不是影响证据 | `src/influence.js`；`src/cobweb/state.js`；`index.js#L1904-1915` |
| 导入/导出 | `/cobweb ingest`（文档/URL → OKF；`--export` 资产；`--span` 抽取式）；`lib add`（git/本地包）、`get/adopt/drop`、`collect`、`trash/undo`；`case freeze/add`；`project init`；`/cobweb lib open`；旧 `okf/` → `local/local-okf/` 一次性搬迁（仅 `run/ingest`）；**无整库/项目记忆导出、无备份/恢复、无 schema 迁移**；无 Claude/AGENTS/MEMORY/Obsidian 导入导出 | `index.js#L1510-1587`、`#L1209-1434`；`cobweb/interfaces/commands-and-config.md` |
| 迁移 | `migrateProduce`（旧 `<workspace>/okf` → `local/local-okf`，目标不存在时一次）；`/cobweb case freeze` 复制快照；无 schema 迁移工具 | `index.js#L236-252`；`src/cobweb/freeze.js` |

## 5. 检索与排序

| 项 | 内容 | 证据 |
|---|---|---|
| `cobweb_find` | 词面 token 检索；项目概念（标题/标签/描述/正文前 2000 字）、案例（决定/锚点/概览）、理论；按桶返回卡片；`top` 每桶默认 10/上限 30；`path`/`at` 仅项目桶；`refs` 精确解析优先；`deprecated` 不隐藏；`status`；匹配原因 | `src/cobweb/search.js`；`cobweb/interfaces/model-tools.md` |
| `/cobweb ask` | 库全文词面检索（`src/search.js` + 库账本），记录 `ask` + hits（不含正文）；无命中给 OOV 提示；`tools/ask.mjs` 命令行同源 | `index.js#L1110-1130`；`src/search.js` |
| 面板 `/okf/lib/ask` | 库检索；可选语义层：装了 `src/semantic.js` 就用（默认混合 α=0.9，`?lexical=1` 强制词面）；首次加载模型 1–3s；记录 `ask`；失败回退词面 | `index.js#L425-480`；`src/semantic.js` |
| 理论/案例 | `cobweb_find(scope=case|theory)`；案例按决定/锚点分条（`#dN`/`#aN`）；理论 `theory:<pack>@<digest>/<rel>`；旧 digest 只提示版本；`cobweb_show` 切片；案例不返整篇 | `src/cobweb/read.js`；`cobweb/interfaces/case-and-theory.md` |
| 项目地图相关片 | 当前用户消息 token 词面匹配项目概念标题/标签/描述/正文（正文仅前 2000 字）；标题命中 3 分、标签 2、描述 1、正文 0.5；最多 5 条；置顶最多 3 条；与地图共享 `cobwebTokens`；`deprecated` 不进相关片 | `src/cobweb/recall.js` |
| 预算/排序 | 地图按 token 估算截断，标“共 N 条”；相关片先留预算再基础列表；`cobweb_find` top 限制；`cobweb_show` 切片 chars；无向量/无重排/无时间衰减/无重要性 | `src/cobweb/recall.js`；`src/cobweb/tools.js` |
| 评测 | `/cobweb eval` 36 题 Top1/Top3/Top5/MRR；只量词面排名，不是 agent 效果；`evals/retrieval-cases.json` | `index.js#L1130-1148`；`cobweb/interfaces/library-layout.md` |
| 失败/回退 | `cobweb_find` 空 query 无收窄 `E_EMPTY_QUERY`；非法引用回退词面并 note；合法不存在只 note；无结果不编；`cobweb_show` section 未找到回退整篇+WARN；面板刷新失败保留旧数据+重试 | `cobweb/interfaces/model-tools.md`；`cobweb/interfaces/http-and-panel.md` |

## 6. 注入与可见面

| 项 | 内容 | 证据 |
|---|---|---|
| 项目地图 | 每请求，约 200 token；入口 + 概念标题/status；query-aware 相关片；不注入正文；`cobwebRecall` 总开关、`cobwebTokens` 预算、`subagentHints` 子 agent；**不冻结/不快照**；无压缩后重注入/剥离；无每消息命中/动作前/失败后；无未调用回退（地图本身即回退） | `index.js#L1947-1985`；`src/cobweb/recall.js` |
| 库地图/召回 | `scribe:library-map` 固定地图；`scribe:library` 库入口/召回段；按会话 `lib recall on|off`、库默认；每次 recall 记 `influence`；子 agent 定向提示；`map=false` 关地图 | `index.js#L1890-1945`；`src/library.js#L858` |
| 手动/工具 | `cobweb_find`/`cobweb_show` 按需；`/cobweb ask`、面板检索；无自动“命中片段”注入；无逐消息关键词 | `cobweb/interfaces/model-tools.md` |
| 来源/信任 | 卡片带 `status`/信任/版本；地图标题带 status；无“未核实”提示注入；`deprecated` 不在地图/相关片；`basis`/`refs` 证据；项目概念正文不自动注入；用户消息只作 query，不写进概念 | `src/cobweb/recall.js`；`cobweb/overview.md` |
| 可见面 | 五页面板、`/cobweb ask`、`/cobweb why`、evidence `refs`/`influences`/`anchors`；项目页/案例页/理论页/检索页/关系页；无“注入记录”/“命中行”UI；库 `influence` 仪表看板（旧 `/okf/lib/dashboard`） | `client.js`；`cobweb/interfaces/http-and-panel.md` |
| 失败/审计 | 地图失败静默 0（不阻断）；库召回失败不影响对话；**无项目地图注入审计**；库 recall 记 influence；`cobweb_find`/`show` 记 activity；`/cobweb ask` 记 ask | `index.js#L1904-1915`、`#L1951-1985` |

## 7. 写入、信任与审批

| 项 | 内容 | 证据 |
|---|---|---|
| 显式写 | `cobweb_write`（项目概念/Decision/锚点）；`/cobweb ingest`（库概念）；`/cobweb verify`（库人确认）；`/cobweb case freeze/add/verify`；overlay（人 link/note/pin）；`/cobweb lib` 管理；无对话/自动写入 | 见 §2；`cobweb/interfaces/model-tools.md` |
| 候选/审批 | **无写入审批、无候选/待审队列**；`cobweb_write` 直接写但校验+锁+事务；`cobweb_*` 不弹窗；人确认只用于库概念/新式案例；项目概念不能由工具写 `verified`；`stable` 需 `human:` verified 撑着（工具写一般落 draft） | `cobweb/interfaces/model-tools.md`；`cobweb/interfaces/library-layout.md` |
| 证据/来源 | `sources`（id+resource）、正文脚注 `[^id]`；`refs`（cite）≠`influences`（影响）；`influences` 五 role、`decisive` 需反事实+证据；`anchors` 指向真实行/符号/标题；`basis` 自动并入；`verified` 只记他人确认；`generated.by` 不冒充；`tierOf` 算信任；`generated.by===verified.by` 自证禁止 | `cobweb/interfaces/cobweb-format.md`；`cobweb/constraints/provenance-and-trust.md` |
| 预算/配额 | 无记忆写入预算/配额；`maxTokensPerRun`/`maxTokensPerDay` 是 `/cobweb ingest` 模型调用预算；`cobwebTokens` 注入预算；`cobweb_find` top；无条目数上限 | `index.js#L126-150`、`#L155-190`；`src/budget.js` |
| 去重/冲突 | `cobweb_write` 同 `path` 更新（需 `if_match` 可选）；不按内容去重；`refs`/`basis` 只增补不删；`/cobweb ingest` 判重/跳过重复（模型/哈希）；`case freeze` 同 ID 冲突；无记忆合并/替代/冲突解决；Decision `superseded_by` 仅 `deprecated` 时；`if_match` 乐观锁 | `cobweb/interfaces/model-tools.md`；`src/ingest.js`；`src/cobweb/freeze.js` |
| 外部/共享信任 | 库包 `lintDir(profile: import|local|deliver)` 导入闸门；`disabled/` 物理隔离；`x-scribe` 头；`POST /overlay` 只 human；loopback 由宿主/面板；`/okf/net/*` 需要头；无团队/共享仓库/外部账号 | `cobweb/interfaces/library-layout.md`；`cobweb/interfaces/http-and-panel.md` |
| 写前守卫/一致性 | 项目根/路径校验（`paths` 存在、不越界）；`cobwebDir` 只允许项目内相对路径、拒绝绝对/`..`；符号链接源拒绝（case freeze）；锁+事务+回滚；YAML 往返；保留名/index/log 不可写；`if_match` 并发冲突；`E_LOCKED` 重试；无自定义会话事件写入 | `cobweb/interfaces/cobweb-format.md`；`cobweb/interfaces/model-tools.md`；`cobweb/constraints/atomic-state-boundaries.md` |
| 隐私/脱敏/加密 | 无密钥扫描/脱敏；`includeUserClaims=false` 默认不收用户观点；`allowAssistant`；`/cobweb case freeze` 拒绝符号链接；库 `deliver` lint 查主机名/路径/会话 id 泄漏；无加密；`basis.public` 默认 null | `index.js#L120-140`；`cobweb/interfaces/library-layout.md`；`cobweb/overview.md` |
| 权限/失败 | 读：find/show/ask/panel；写：write/ingest/verify/case/overlay/project；无角色/只读共享；写失败 `E_*` 零落盘；读失败回退；面板错误不写；`x-scribe` 防跨站；`/okf/lib act` 动作头；`POST /overlay` human-only | `cobweb/interfaces/model-tools.md`；`cobweb/interfaces/http-and-panel.md` |
| 人工状态 | 库概念 `status` draft/stable/deprecated；`verified` 追加；`/cobweb verify`；新式案例 `verify`；overlay 个人笔记/置顶；无项目概念人工确认入口（`cobweb_write` 不接受 `verified`；`/cobweb verify` 面向 local bundle） | `cobweb/interfaces/model-tools.md`；`index.js#L1587-1612` |

## 8. 生命周期

| 项 | 内容 | 证据 |
|---|---|---|
| 衰减/重要度/过期 | **无**时间衰减、无重要度/读取计数、无 TTL/过期；`deprecated` 只是状态；`/cobweb lib disabled` 保留数据；库包停用/启用；旧 `activity` 轮转；无自动清理 | 代码/接口；`cobweb/interfaces/library-layout.md` |
| 归档/清理/删除 | 库 `trash`/`undo`/`restore`（包级，回收站）；`lib drop` 下载区删除；`case freeze` 快照；`cobweb_write(remove)` 删项目概念（Decision 可删，但会写日志/索引；无回收站）；旧 `cobweb` 项目状态保留；`/cobweb lib enable/disable` 物理隔离 | `cobweb/interfaces/commands-and-config.md`；`cobweb/interfaces/library-layout.md` |
| 整理/反思/蒸馏 | `/cobweb ingest` 是文档入库，不是对话蒸馏；冷层→热层 `notes` 投影/对账；无对话总结/梦/反思/经验提取；`auto`/`idleMinutes` 遗留未接线；`/cobweb eval` 是检索评测 | `index.js`；`cobweb/interfaces/library-layout.md` |
| 版本/变更 | 概念 `generated`/`verified`；`deprecated`+`superseded_by`；`refs`/`influences` 版本钉（theory/case/外部 project；当前项目自身留空）；`basis` 只增补；`log.md` 字段级变化；旧 digest 不迁移；`cobweb/interfaces/` 多处 | `cobweb/interfaces/cobweb-format.md`；`cobweb/interfaces/model-tools.md` |
| 重建/检查/迁移 | 写概念重建 `index.md`/目录索引/`log.md`；`cobweb_check` 结构/一致性；`/cobweb lint` 包 lint；`/cobweb case check`；`readiness`；`activity` 轮转；旧 `okf/` 搬迁；库 `manifest`/`trash`；无重建向量/索引命令（find 直接扫） | `src/cobweb/web.js`；`index.js#L1099-1176`；`cobweb/interfaces/commands-and-config.md` |
| 健康/失败 | `cobweb_check`/`lint`/`readiness`/`health`/`basis` 对账；`E_*`/`W_*`；`W_BASIS_*`/`W_THEORY_VERSION_STALE`/`W_DECISION_INCOMPLETE`；面板错误/重试；库损坏报错不静默重建；无存储降级/降级模式 | `cobweb/interfaces/model-tools.md`；`cobweb/interfaces/http-and-panel.md` |
| 后台/调度 | 无后台队列；`/cobweb ingest` 同步模型调用，单次 24 段、可续跑；无定时/租约/重试；`auto`/`idle` 未接线；库 `budget` 限制模型调用 | `index.js`；`cobweb/interfaces/commands-and-config.md` |
| 手工整理 | `/cobweb lint`/`check`/`eval`/`lib notes`/`lib trash`/`undo`/`case verify`/`verify`；无 `/memory` 式整理/清理命令；无 `/dream` | 见 §2 |

## 9. 项目 / 共享 / 交接

| 项 | 内容 | 证据 |
|---|---|---|
| 项目知识网 | 每个项目根一个 `cobweb/`；项目身份 `basis.json`；`/cobweb project init|status|list|use`；注册表/绑定；`project:` 引用/影响/锚点解析；就绪度；每轮地图；项目地图只给当前项目；多个项目可注册但一次一个当前 | `cobweb/interfaces/commands-and-config.md`；`src/cobweb/projects.js` |
| 项目/全局/会话作用域 | 项目= `cobweb/`；库=全局 `packs/`/`cases/`；用户状态=overlay/activity/registry；会话=绑定/每会话库 recall；无团队/仓库共享；无 handoff；无项目文档/代码索引（只读项目文件/入库文档） | 见 §4；`cobweb/interfaces/library-layout.md` |
| 交接/简报 | 无 handoff/简报/项目摘要；`/cobweb status`/`project status` 只状态；无 worker/协调者记忆；无项目归档/备份；无跨机器同步 | 代码/接口；`cobweb/overview.md` “边界” |
| 个人偏好/目标/上下文 | 无个人记忆/画像/目标；overlay 是个人笔记/关联/置顶，不是个人画像；用户消息不作概念 | `cobweb/overview.md`；`cobweb/interfaces/commands-and-config.md` |
| 项目知识层 | typed OKF、Decision/影响/证据、案例/理论、basis/refs/anchors；`influences` role + 反事实；`alternatives`/`outcome`/`review` 可选；`priority`? 无 | `cobweb/interfaces/cobweb-format.md`；`cobweb/interfaces/case-and-theory.md` |

## 10. 决策/因果/证据

| 项 | 内容 | 证据 |
|---|---|---|
| Decision | 7 类之一；`question_key/options/choice/why` 必填；`influences`（decisive/constraint/option/framing/post_hoc；`decisive` 需 `counterfactual`+`evidence`）；`alternatives`；`outcome`/`review` 可选；`decided_at`；`superseded_by`；可原地修订/删除/改类型；日志字段级变化；`W_DECISION_INCOMPLETE`/`W_DECISION_CHANGED`/`W_ALT_NO_EVIDENCE` | `cobweb/interfaces/cobweb-format.md`；`cobweb/interfaces/model-tools.md` |
| 影响 vs 引用 | `influences` 是唯一影响证据；`refs` 只是引用；`activity` 只是查阅；overlay 推断不进声明；`basis` 自动并入 refs+influences+implements；`role` 无数值强度；`decisive` 反事实 | `cobweb/interfaces/model-tools.md`；`cobweb/interfaces/case-and-theory.md` |
| 案例/理论 | 案例决定/锚点/失败/检查；理论节点；`outcome` 可在同 `question_key` 并排，不排名/打分；旧案例 sidecar 推断；新式案例 `influences` 可声明；`case verify` 人确认 | `cobweb/interfaces/case-and-theory.md` |
| 因果图/反事实/预测 | **无** causal graph/query/intervention/counterfactual/prediction ledger；只有 Decision 的 `influences`（归因）与 `outcome`/`review`（事后可选）；`causal-memory` 作为 MEM-7 相邻 provider，不在 OKF 内 | 本文件；`cobweb/overview.md` |
| 项目决策档案 | Decision + basis + refs + influences + 案例/理论 + 面板决策卡；项目优先记忆（`project-first-memory`）；Decision 由 agent 自己拥有 | `cobweb/decisions/project-first-memory.md`；`cobweb/overview.md` |

## 11. 可观测 / 审计

| 项 | 内容 | 证据 |
|---|---|---|
| 注入/召回 | 库 `influence.jsonl`：`recall`（tokens）、`ask`（query/hits）、`open`、`distill`；`/okf/lib/dashboard`、旧看板；**项目地图注入不记**；`scribe:library-map` 不记；无每人/每会话 token 明细（recall 有 tokens 汇总） | `src/influence.js`；`index.js#L1904-1915` |
| 查阅 | `activity.jsonl`：find/open/search（`source: tool|panel|command`）；`/cobweb ask` 记 ask；`/cobweb lib show` 记 open；直接读文件不记；轮转 `activity.1.jsonl`；查阅≠采纳 | `src/cobweb/state.js`；`cobweb/interfaces/http-and-panel.md` |
| 健康/就绪 | `cobweb_check`（issues/warnings/data_readiness）、`/cobweb lint`、`/cobweb case check`、`readiness`、`health`（面板）、basis 对账、`W_*`；`ok` 只无 FAIL，不是内容正确/验收 | `cobweb/interfaces/model-tools.md`；`cobweb/overview.md` |
| 数据质量 | `cobweb_check` 空类/缺字段/断链/锚点/Decision/refs/influences/basis；`/cobweb eval` 检索题；案例 trust/tier；`W_INDEX_TRUST_STALE`；`/cobweb why` 入库原文；`W_BASIS_STALE`/`W_THEORY_VERSION_STALE`；无注入→使用→漏召闭环 | `cobweb/interfaces/cobweb-format.md`；`cobweb/interfaces/library-layout.md` |
| 变更/历史 | 每概念 `generated`、`verified`；`log.md`；Decision 字段变化；库包 log；活动/影响账本；无 git（`basis.git:null`）；无版本回滚 | `cobweb/interfaces/cobweb-format.md`；`cobweb/overview.md` |
| 成本 | 库 `usage`/`budget`（maxTokensPerRun/Day）；`/cobweb ingest` 调用计数；`recall` tokens；无项目地图 token 记录；无费用账本/价格 | `index.js#L126-140`；`src/budget.js` |
| 反馈/模式可见 | 无记忆模式/写只读/off 模式（仅 `cobwebRecall`/`map`/库 recall、`subagentHints`）；无 turn bar/记忆条；面板状态/错误/重试；`/cobweb status` | `index.js`；`cobweb/interfaces/http-and-panel.md` |

## 12. 控制面 / 配置 / 界面

| 项 | 内容 | 证据 |
|---|---|---|
| 配置 | `libraryDir`、`libraries`、`bundleDir`、`cobwebDir`、`cobwebRecall`、`cobwebTokens`、`provider`/`model`、`maxTokensPerRun`/`maxTokensPerDay`、`map`、`subagentHints`、`projections`、`notesDir`、`userName`；遗留 `auto`/`idleMinutes`（未接线）、`allowAssistant`/`includeUserClaims`/`maxInputTokens`/`contextTurns`/`maxClaims`（旧 pipeline） | `index.js#L108-190`；`cobweb/interfaces/commands-and-config.md` |
| 模式/开关 | `cobwebRecall`（项目地图）、`cobwebTokens`、`map`（库地图）、`subagentHints`；`/cobweb lib recall on|off`（会话）与 `recall default on|off`（库）；`cobwebDir`；无记忆总开关/只读/写只读/off 模式；无 profile/preset | `index.js`；`cobweb/interfaces/commands-and-config.md` |
| 多库/多项目 | `libraries` 多库、`?library=`、`localStorage['cobweb:library']`；项目 registry/bindings；多项目选择；`project use`；同 ID 副本提示“同 lineage 不等于同一内容” | `cobweb/interfaces/http-and-panel.md` |
| 安装/接入 | `cordis.patch.yml`；DSH plugin install；`inject=[commands,llm,systemPrompt,tools]`；`webServer`/`skills` 可选；无自更新；无启动降级（失败 warn/不拖垮） | `index.js#L222`；`cordis.patch.yml` |
| 面板/API | 五页面板；`/okf/net` 8 读 + overlay POST；`/okf/lib` 9 动作；`/okf/viz`/`sample`/`dash`/`tokens.css`；`x-scribe`；body 16KB/256KB（projects-mode 相邻）；无 `/memory` 页面/设置 | `cobweb/interfaces/http-and-panel.md` |
| 语言/技能 | 中英 locale（面板）；`cobweb` skill；无多语言记忆文本/工具描述切换；`/blueprint` lint | `client.js`；`skills/cobweb.md` |
| 权限/认证 | 工具无审批；`x-scribe`；`/okf/lib act` 动作头；`POST /overlay` human；`/okf/net` GET/HEAD；body 上限；路径/根守卫；无 OAuth/凭据/角色 | `cobweb/interfaces/http-and-panel.md`；`cobweb/interfaces/model-tools.md` |

## 13. 明确未知/边界/没看到

1. **没有对话捕获/自动写入**：`auto`/`idleMinutes` 遗留未接线；`runOnce`/`runPipeline` 仍在代码但无触发；不要按旧 README 以为有自动蒸馏。
2. **没有个人/团队/共享记忆**：overlay 只是个人笔记/关联/置顶；无个人画像、目标、偏好；无 repo/team sync。
3. **没有快照/压缩钩子**：项目地图每请求重建，不冻结；不感知 `/compact`；无压缩后重注入；长会话是否首轮内容被摘要掉，未处理。
4. **没有注入审计/使用闭环**：项目地图不记；库 recall 只记 tokens/次数；无“是否使用/漏召/模型是否调用”记录；`activity` 是查阅不是影响。
5. **没有向量检索（工具面）**：`cobweb_find` 纯词面；面板 `/okf/lib/ask` 可选语义层（`src/semantic.js`）；`/cobweb ask` 词面。
6. **没有整库/记忆级导出/备份/恢复/schema 迁移**：库包 add/trash/undo 是包管理；`--export` 只复制入库资产；旧 `okf/` 目录有一次性搬迁；`/cobweb ingest` 是文档→知识，不是记忆导入。
7. **没有写入审批/候选/证据门槛**：`cobweb_write` 是直接写+校验；人确认只对库概念/新式案例；无审批门/候选状态/自动降级。
8. **没有时间衰减/过期/重要度/自动整理/清理**：只有 `deprecated`、库 disable/trash；无 dream/consolidate；无 quota。
9. **项目概念的人确认**：`cobweb_write` 不接受 `verified`；`/cobweb verify` 只面向 local bundle；项目 `cobweb/` 的 `verified` 只能手写/外部？代码中项目写不写 verified；需要实现时确认。**不能声称已有项目记忆人确认。**
10. **版本口径**：`cobweb/interfaces/case-and-theory.md`、`interfaces/index.md`、`interfaces/library-layout.md` 仍写 13 案例/1 个新式试点；当前库 77 案例（12 旧 + 65 新）；`overview.md` 已改为 77 并注明设计方向；`architecture.md` 未重写。以库/代码为准。
11. **未运行**：未跑真实 `cobweb_find`/`write`/面板；静态归纳；`cobweb_check(project)` 最近一次通过不等于内容正确。
12. **可携带**：`basis.git:null`、`public.project/library:null`；无公开链接；理论/案例 pin 本地；库移动/他人复现需注意。

## 14. 功能候选（把 OKF 映射到统一记忆方法）

| 统一方法域 | OKF 已有 | 缺口（目标要补） |
|---|---|---|
| CAP 捕获 | 显式写（工具/ingest）；无对话/后台/会话日志/项目索引 | 对话捕获、项目文档/代码索引、后台整理、写入门槛/隐私 |
| STO 存储 | typed OKF、single/multi MD、basis、cases、notes、state、audit/influence | JSON/SQLite 可选后端、备份/归档/加密、快照/原始日志、Provider |
| RET 检索 | 词面 find/ask、可选语义（面板）、切片、路径/锚点、案例/理论、过滤 | 向量工具面、混合/RRF/MMR、证据门槛/衰减/重要度、有效期/替代链、缓存/回退 |
| INJ 注入 | 项目地图、库地图/召回、子 agent 提示、手动工具 | 首轮/每轮/命中/动作前/失败后/压缩后、冻结快照、预算去重、回退/ack/审计、模式/子 agent 隔离 |
| WRT 写入治理 | 校验/锁/事务/`if_match`、人类确认（库）、来源/证据、`verified` | 审批门、候选/证据门槛、预算配额、去重/冲突/替代、外部信任、脱敏/加密、权限/失败方向 |
| LIF 生命周期 | 状态/superseded、库 disable/trash/undo、检查/重建、ingest 续跑 | 衰减/过期/重要度、归档/清理、dream/consolidate、后台队列/重试、健康降级 |
| PRJ 项目/共享 | 项目 registry/bindings/知识网、overlay、cases | 仓库/团队共享、handoff/简报、项目指令、项目状态/目标、个人偏好、项目归档 |
| DEC 决策/因果 | Decision/影响/备选/outcome/review、案例/理论 | 因果图/查询/反事实/干预/预测、失效/替代、经验/教训、预测台账 |
| OBS 观测 | activity/influence/readiness/health/check/eval/why | 注入审计、使用/命中/漏召、成本/预算、反馈、模式可见 |
| IMP 导入导出 | ingest、lib add/trash、case freeze/add | Claude/AGENTS/MEMORY/Obsidian、旧档案、导出/备份/恢复、迁移/修复、同步、导入信任 |
| CTL 控制 | config、/cobweb、面板、skill、lib recall | 记忆工具/命令、模式/会话覆盖、预设/自定义、安装/热更新/自更新、记忆面板/设置 |
| KNW 知识/证据 | typed OKF、Decision、案例/理论、ingest、overlay、activity、地图、项目注册、面板、多库 | 已有是 CORE-10 基线；记忆套件保留并接入，不重做第二套 |

## 相关

* [12 记忆功能与接口覆盖](../12-memory-coverage-v1.md)
* [13 记忆方法开关](../13-memory-switches-v1.md)
* [功能单元清单](../08-feature-units-v1.md)
* [本地知识库布局与信任层](../../../cobweb/interfaces/library-layout.md)
* [模型工具](../../../cobweb/interfaces/model-tools.md)
