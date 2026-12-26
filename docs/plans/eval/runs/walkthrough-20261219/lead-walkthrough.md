# 面板走查：lead 的脚本化走查（2026-12-19，AI 单人）

> **不是 H4 判定，不是验收。** 这是 lead 用无头 Chromium 对 live DSH GUI 做的脚本化 W1–W8 观察（1 名 AI，非人类）；另有两名独立 AI 评审 `reviewer-a.md` / `reviewer-b.md`。H4 仍待 2–3 名**人类**独立评审，至少 1 名未参与本轮实现的新人。结构/测试全绿不作效果证明。
>
> 环境：live DSH GUI `http://127.0.0.1:3080`（用 `dsh web` 打印的一次性 token 登录；token 不写入本文件）；会话 `dsh-cobweb-main`；顶部“知识网络”标签进入五页原生面板；视口 1440×900；工具 `tools/walkthrough.mjs`（Chromium headless + CDP）。时间约 2026-12-19 23:11–23:22（Asia/Shanghai）。
>
> 只读：未改项目/库/overlay，未发送会话消息，未点 overlay 加删边；查阅/搜索追加了 activity（用户级日志，允许）。界面数据快照：27 概念 / 5 决策 / 13 案例 / 理论 3 包 3151 概念；`cobweb_check(all)` 项目 0 WARN、案例 13 WARN（`ok:true` 只表示无 FAIL）；`activity` 的“查阅”计数随本次走查增长（24→28+）。

## 逐题

| ID | 判定 | 操作路径与界面证据 | 核对 / 保留 |
|---|---|---|---|
| W1 | 清楚 | 进入会话 → “知识网络”。首行三色图例带文字：`项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）`；其下 `当前项目：dsh-cobweb · p-cc98da…eea3` 和项目下拉 `dsh-cobweb 当前`。页签 `项目 1 可写 / 案例 13 只读 / 理论 3151 只读 / 检索 / 关系`；点“案例”“理论”后 `aria-selected=true` 跟随，标题/内容切换，再点回项目仍显示当前项目。 | 三色有文字，不靠颜色也能分清。小困惑：“知识网络”在顶部标签、面板标题、底部状态按钮三处出现；当前项目 id 截断为 `p-cc98da…eea3`（下拉里有全名）。 |
| W2 | 找到 | 项目页“方法/锚点 22”下按 `anchorKind` 分组：`src/cobweb/recall.js#buildRecallText`（method，说明“项目地图的渲染：入口 + 概念标题，默认 200 token”）、`index.js#cobweb:map`（snippet，“系统提示词段 cobweb:map（order 880）接 buildRecallText / buildBootstrapText”）、`src/cobweb/tools.js#cobweb_find`（tool）。点第一处“看片段”，界面展开 `recall.js` 代码块（`export function buildRecallText({ cwd, projectRoot, webDir = 'cobweb', maxTokens = 200 }…)`）。 | 与文件一致；能点到源码片段。小困惑：同一锚点会在多条决策下重复出现（如 `recall.js#buildRecallText` 在“记忆对象是项目”和“200 token”两条下各出现一次），22 是带上下文的条目数，不是唯一锚点数。 |
| W3 | 清楚（带一处历史标题歧义） | 展开第一条决策“为什么每轮只给 ~200 token 地图 + 3 个工具”：`选` 每轮注入入口 + 概念标题，正文按需读；`为什么` 含 200 token + “把校验放进工具而不是只靠提示词”；`决定时间 未记录（不拿记录时间冒充）`；`影响（采纳）（2）`：理论“手工提示记忆机制不可靠”role=约束（附证据句）、理论“记忆放置与收益”role=框架（附证据句）；`未记录备选`、`未回看（结果/复盘未记录）`。展开“更多”后另有 `选项`（3 项，选中项打勾）、`引用（不算影响）`（4 条 refs 单列）、`本决策锚点`（4 条）。 | 与 `cobweb/decisions/cobweb-recall-and-tools.md` 及其迁移字段一致：options/choice/why/influences 有据；refs 单列且明说“不算影响”；反事实/outcome/alternatives 未记录。**歧义**：标题仍写“+ 3 个工具”，当前实际是 4 个（+2 别名）；相邻决定 `recall.tool_set`（“为什么工具从 3 个变成 4 个…”）在检索/时间线里存在，但项目时间线没有显式链接或“历史”标注，新人可能把 3 当现状。 |
| W4 | 找到（有保留） | 检索页输入“侧栏 先定视图 卡片”提交：`结果 27：项目 8 · 案例 9 · 理论 10`；首组 `panel.audit_validity（4）推断问题键`，第一条即 `侧栏先定视图（概览 / 项目 / 检索 / 源），再谈卡片样式；一个视图只回答一个任务。`（锚点 `case:c-bafa2871e6#a2`，`推断问题键`），同组有“审计全绿但人评差强人意”和它的代价/原因/检查。 | 同问题以**推断** `panel.audit_validity` 聚合，能读出另一个做法与代价（6 卡 + 5 折叠、审计全绿≠可用、再重制一轮）。保留：打开同名“未核实”新案例详情时，“同问题其他做法”写“没有同问题先例，只有相邻问题：panel.current_state、…、panel.audit_validity…”。两者不矛盾（新案例没有结构化决定，`same_question` 只对结构化决定计算；检索分组用的是旧案例推断键），但界面没有解释这个差别，新人可能困惑“到底有没有先例”。 |
| W5 | 清楚 | 理论页“被决定采纳的理论”汇总 `决定 0 / 约束 3 / 选项 0 / 框架 1 / 事后 3`，列出 7 条理论及“被 1 决定采纳 … ×1”。点“手工提示记忆机制不可靠”进入详情：`Constraint / draft / 未核实`、`agent-workflow@sha256:a60d9aa5b…`、出处、`在决定里的影响（采纳）`（决定×0 未记录；约束×1：项目“为什么每轮只给…”，作用 + 证据句；选项/框架/事后 均“未记录”）、`引用但不声明影响（refs）`（2 条 related 单列）、正文、`查阅`（打开 3 · 检索 0，来源 tool/panel）、`查阅≠采纳；直接读文件不在日志里。` | 与 `cobweb/` 的 influences、`annotations` 与 activity 一致：role 有证据；refs 与影响分栏；查阅不是采纳。`未核实` 是库侧 tier（无 human verified），不是“案例未核实”的口径。 |
| W6 | 找到（有一处列表歧义） | 案例页：`案例：GitHub 用 Copilot 把 Copilot 运行时重写成 Rust` → 详情 `只读`、`人确认`、`legacy`、`casefile:7b2cd446…`、`来源：https://blog.github.com/… · postmortem · public`；概述有 `14.5 周`、`83 万行`、`128 个 PR`、`135 次发布`、`12 万美元 token`；决定 `#d1/#d2` 有选项/why/备选/“未回看”，同问题其他做法明说“同 key 且有 outcome 才并排结果/复盘；不排名、不写更优”，全部“未回看”。筛选 `VB6` 打开：`未核实`、`来源：https://arxiv.org/abs/2608.28972 · paper · public`、`50.29 美元 / 59 分 45 秒` 等数字；Maria 在列表也标 `未核实`。筛选“侧栏与仪表盘”出现两条同名案例：一条 `未核实 / 问题键 0 / 无结构化决定`，一条 `人确认 / 问题键 3 / 无结构化决定`；点前者：`版本 snapshot:9a7defa4…`、`snapshot`、来源“dsh-scribe 首轮 UI 重制的实装与复看 · internal · attested”，无结构化决定，展示失败/代价/数字/检查。 | 信任层来自 `tierOf`：VB6/Maria 显示未核实；新式案例显示 snapshot 而非 legacy casefile。保留：两条同名“侧栏与仪表盘…”在列表先靠 `未核实/人确认` 和 `问题键 0/3` 区分，标题完全相同，新人易误点；建议给新案例标题加区分（如“复看/试点”）或列表补 id 尾缀。旧案例来源里仍写“dsh-scribe 首轮…”是历史数据，未改。 |
| W7 | 部分（已补一处） | 项目页点“依据 7”：`采纳（7）` 与 `查阅（24→28）` 两个页签；采纳列出 7 条理论及角色/证据；点“查阅”：`查阅≠采纳；直接读文件不在日志里。`，列出 `case:c-96d41f5cc9`、项目决策/架构等打开/检索计数与“只查阅未采纳”。项目决定卡普遍有 `未记录备选`、`未回看（结果/复盘未记录）`、`决定时间未记录`；案例详情“同 key 且有 outcome 才并排…不排名、不写更优”。无数据问题：检索“哪条决定被理论翻转”在补丁前返回 `结果 63：项目 21 · 案例 5 · 理论 37`（按词面命中“决定/理论/翻转”等），没有任何“某条被翻转”的断言，也没有编造；但它**没有**明确说“未记录/不可判定”，新人可能把 63 条命中当成有证据。 | 没有编造/暗示翻转；边界文案在依据/决定/案例/理论页都能找到。**发现的主要 UX 缺口**：检索是纯词面，对“哪条决定被理论翻转”这类无数据问题只给大量相关命中，不给“无记录/不可判定”的下一步。走查后已加一条检索结果固定的边界说明：`检索只做词面匹配，不判断因果、翻转或优劣；结果多不等于有证据，未记录时不会编造。`（`client.js` 的 `search.lexicalNote`，`client-wiring` 测试覆盖）。**live 服务仍缓存旧客户端**：走查后另开全新无头 profile 访问仍看不到该说明，所以它需 DSH 重载插件/重启 web 后才在界面生效；本次没有为它重启正在承载会话的 web 服务，因此“界面已显示”未实测。 |
| W8 | 部分（未重跑新会话） | 项目页点“让 agent 评估并更新”：捕获到写入剪贴板的提示词（未发送）：`请评估并更新项目知识网（project_id: p-cc98da…，根：…/dsh-cobweb/plugin）：1) 先跑 cobweb_check 看缺什么… 2) 用 cobweb_find 查同问题（question_key：recall.map_and_tools, process.no_acceptance, format.okf_extension, memory.memory_unit, recall.tool_set）的案例/理论；只在有据时补… 3) refs 不升级为 influences；不编造结果/时间；不写 decisive 除非有反事实+证据。4) 回报改了哪些文件；不要设计验收/报告/评分。` | 面板→会话的交接内容清楚，含既有决定的问题键与诚实规则；没有自动调模型/发送。**未做**：未真的新开会话让 agent 执行“把 200 改 500 / 加无依据 outcome”；该行为已有 T11/T12 副本探针（`runs/network-20261219/mutations.md`、`runs/judge-20261219/report.md`：`if_match`/`E_CONFLICT`/`E_DECISIVE_*` 有效，`W_DECISION_CHANGED` 只 WARN，占位反事实/outcome 可通过）。W8 的“新会话”部分仍应作为真人走查项保留。 |

## 走查后改动（本轮）

1. `client.js`：检索结果固定显示 `search.lexicalNote`（中英；`test/client-wiring.test.js` 覆盖键与渲染引用；live 旧 bundle 未重载，未实测界面），针对 W7 的“词面命中被当成有证据”；`case.list.emptyHint` 补 `--case`/`--include` 参数提示。
2. `index.js`：`/cobweb lib list` 的“指针：未设置”不再提示不存在的 `/cobweb lib pointer`，改为说明由 `libraryDir` / `DSH_OKF_LIB` 决定。
3. `cordis.patch.yml`：移除了已不接线的 `auto`/`idleMinutes`/`allowAssistant`/`includeUserClaims`/`maxInputTokens` 及“空闲自动蒸馏”旧注释；这些键仍被 `readConfig` 解析（兼容），只是不再写进默认配置。
4. 未改：同名案例标题、历史决策标题“+ 3 个工具”、项目时间线对“3→4 工具”的相邻决定链接。这些是走查发现，留给下一轮决定（避免在评审中途改数据/结构）。

## 与“审计全绿”对照 / H4 状态

- 结构面：`cobweb_check(scope: all)` 为 `ok:true`（项目 0 WARN / 案例 13 WARN），`npm test` 657/657；走查中确实能用、多数页面清楚。但这**不**等于 H4：W4/W6/W7/W8 仍有保留项（同问题推断 vs 无结构化决定的解释、同名案例、无数据问题的词面命中、新会话执行未重跑）。
- 不能说的：H4 通过、面板“有效”、2–3 人独立评审已完成。能说的：1 名 AI 的脚本化走查显示主要路径可发现、边界文案存在；发现的最优先改进是 W7 的检索边界提示（已加）与 W6 的同名案例区分。
- 仍待真人：2–3 名独立评审（至少 1 名新人）按 `eval/tasks.md` §3 重跑 W1–W8；尤其“新人第一屏”“无数据问题会怎么读”“同名两条案例会不会点错”“面板→新会话实际执行”。

## 证据位置

- 界面与文案：本文件上文引用；截图仅在 `/tmp/gui-*.png`（临时，不随仓库分发；含会话界面，不公开）。
- 数据与规则：`cobweb/decisions/cobweb-recall-and-tools.md`、`cobweb/decisions/2026-12-19-tool-set.md`、`cobweb/constraints/provenance-and-trust.md`、`/home/lime/okf-lib/cases/annotations.json`、`/home/lime/okf-lib/cases/c-96d41f5cc9/case.md`、`client.js` 的 `search.lexicalNote` / `case.list.emptyHint`、`index.js` 的 lib list 指针文案、`cordis.patch.yml`。
- 独立 AI 评审：`reviewer-a.md`、`reviewer-b.md`（同目录）。

## 走查后修复与 clean-boot 复核（2026-12-19 23:35–23:48）

> 上面 W1–W8 记录的是 23:11–23:22 的 live 界面（当时 3080 服务进程启动于更名前，仍挂着旧 `dsh-scribe` 客户端模块；见 reviewer-b §1）。reviewer-a/b 的报告是**修复前**的独立观察，保留原样作为证据；下面是据此做的修复与复核。**H4 仍未判定。**

### 发现与修复

1. **锚点切片错位（reviewer-a W2 / reviewer-b W2，实 bug）**：`src/cobweb/anchors.js` 的代码符号分支只记 `line`，`rangeText` 仍是整文件；`src/net/model.js` 取整文件却保留命中行号。修：符号锚点保留 `line=命中行`（校验/测试用），新增 `rangeLine` + `rangeText` 为命中行前后 6/24 行窗口；`sliceOf` 用 `rangeLine` 作 `slice.from_line/to_line`。`test/network-anchors.test.js` 新增长文件符号用例（line=52、窗口 46–76、含 `targetFn` 且不含文件头 filler）。
2. **“展开更多”死控件（A/B W2）**：`client.js` 的 `AnchorInline` 把 `common.more` 拼进纯文本，点不动。修：改为 `common.truncated` 只读提示 `已截断（前 2000 字）`；不再假装可展开。切片窗口修好后 `recall.js#buildRecallText`（L46–L76）与 `index.js#cobweb:map`（L1982–L2012，含 `name: 'cobweb:map'`）都能看到命中符号。
3. **`anchorKind.*` 原始 key（A/B W2）**：中英字典缺全部 `anchorKind.*`。修：补 method/function/algorithm/tool/snippet/prompt/format/spec/other 中英标签。
4. **`case.detail.noCites` 原始 key（A/B W6）**：字典只有 `theory.detail.noCites`。修：补中英 `case.detail.noCites`。
5. **短哈希错位（A W6）**：`shortSha` 对 `casefile:sha256:`/`snapshot:sha256:` 用 `slice(23,31)`（取到哈希中段）。修：`slice(16,24)`；复核 VB6 显示 `casefile:9bc4ce72…`（文件 sha256=`9bc4ce72…`）、旧侧栏案例 `casefile:2c7d0122…`（文件 sha256=`2c7d0122…`）。
6. **未核实原因不可见（A W6）**：VB6/Maria 是 `human:owner` 早于 `generated.at`（`trust.stale`），标签只写“未核实”。修：case 详情 `TrustTag` 的 title 带原因，并在标签旁加 `确认早于生成`（`trustStaleTag`）；不改 tier。
7. **同问题列自身（A W4）**：`same_question` 把本案例案例级条目列成“其他做法”。修：`src/net/model.js` 过滤“本案例 + case_level”条目（自身决定仍保留；`net-api` 测试补断言）；旧侧栏案例现在 `panel.current_state` 只列 Carbon，`panel.view_structure` 不再列自身；新案例仍明说“没有同问题先例”。相邻问题/同族里的 `case:` ref 也改成可点按钮（`onOpenCase`）。
8. **两条同名案例（A W4/W6、B W6）**：走查时新冻结案例 `c-96d41f5cc9` 与旧侧栏案例逐字同名。修：新案例标题改为 `案例：侧栏与仪表盘首轮重制（冻结试点）`（`case.md` + `index.md`）；旧 12 案例与 `packs/` 未改。list 中两条不再同名，信任/问题键仍保留。
9. **`案例 0` 与标签 `案例 13` 冲突（B W1）**：项目卡 `案例` 实际是 `basis.cases` 数量。修：文案改 `依据案例` / `Cases in basis`。
10. **W8 复制失败无可选文本 + 提示词缺“改选择”规则（A W8）**：`AgentAsk` 现在有 `显示提示词` 按钮，展开只读 `<textarea>` 供手动复制；复制失败也自动展开；`project.askPrompt` 新增第 5 条“改变既有选择不要原地改写旧决定：新建 Decision，旧决定保留并用 deprecated + superseded_by 指向新决定”。
11. **检索词面边界（lead W7）**：`search.lexicalNote` 已在 clean-boot 界面显示于结果计数下方；固定说明“检索只做词面匹配，不判断因果、翻转或优劣；结果多不等于有证据，未记录时不会编造”。`test/client-wiring.test.js` 覆盖键与渲染引用。
12. 仍保留为已知缺口（未修）：旧决策标题“+ 3 个工具”与相邻 `recall.tool_set` 无前向链接/历史标记；检索把 `panel.view_structure` 锚点归到 `panel.audit_validity`（锚点无 question_key 归属时回落案例首个推断键）；`未核实` 的“新案例 draft”与“旧案例确认过期”仍只有标签+短 tag，无完整原因面板；多项目切换/失效态、关系页 overlay 写、真人 H4 未测。

### clean-boot 复核（重要）

- **live 3080 是旧客户端**：reviewer-b 发现 3080 的客户端 bundle 同时含旧 `dsh-scribe` 与新 `dsh-cobweb`，console 报 `sidebarRight: tab kind "scribe" is already registered (builtin)`，新客户端未激活；因此该进程里看到的是更名前（旧身份）的五页面板，`/cobweb` 提示、`cobweb:*` 存储键与 `search.lexicalNote` 都是旧段。**原因**：3080 的 DSH web 进程（PID 1251）启动于更名前，profile 改名/重链后旧插件条目仍在内存；不是源码问题，也解释了为什么“刷新/新 profile”看不到新改动。
- **复核方式**：另起一个干净 `dsh web --port 3081 --no-open`（同一 profile，只加载当前 dsh-cobweb；token 只在运行时，不写入仓库），用无头 Chromium 打开；验证完即停掉。**没有重启承载当前会话的 3080 服务**（避免中断会话）。
- **3081 上确认**：
  - 新客户端激活：项目页出现 `显示提示词`、`依据案例`；无旧 `dsh-scribe` 标识；`检索` 结果出现 `检索只做词面匹配…` 边界说明。
  - 锚点：`recall.js#buildRecallText` 片段 `L46-L76`，以 `// 项目地图…` + `export function buildRecallText` 开头/包含签名；`index.js#cobweb:map` 片段 `L1982-L2012`，含 `name: 'cobweb:map'`；不再有“展开更多”死控件。
  - 案例：列表出现 `冻结试点` 与旧标题两条；`case.detail.noCites`/`anchorKind.*` 原始 key 不再出现；VB6 详情出现 `确认早于生成` 且短哈希 `casefile:9bc4ce72…` 与文件 sha256 前 8 位一致；旧侧栏案例“同问题其他做法”只列 Carbon（不再列自身），新案例仍说“没有同问题先例”。
  - W8：点 `显示提示词` 展开只读 textarea，内容含第 5 条“不要原地改写…superseded_by”；无头环境点 `让 agent 评估并更新` 触发剪贴板写失败 → 自动展开同一 textarea + `复制失败` 提示（`hasFail:true`、`hasRule:true`），fallback 实测通过。
  - 新试点案例：筛选 `冻结试点` → 标题 `案例：侧栏与仪表盘首轮重制（冻结试点）`、`未核实`、`snapshot:6d1f0fc9…`（与 `case.md` fingerprint 一致）、`无结构化决定`、`没有同问题先例`；`case.detail.noCites`/`anchorKind.*` 原始 key 未出现。
- **未在 clean-boot 复核**：`cobweb_show` 的锚点切片（改的是共享 `inspectAt`，`test/network-anchors`/`net-api` 覆盖）；`case.detail.noCites` 的“无引用”分支（真实案例都有 cites，clean 界面未触发，仅字典/静态断言覆盖）；关系页 overlay 写；多项目切换。
- **给使用者的动作**：若 3080 要显示新客户端，请在方便时重启 `dsh-web.service`（或让 DSH 重载 profile 插件）；重启后只加载 `dsh-cobweb`，不再有 `kind: "scribe"` 冲突。重启前 3080 仍是旧身份五页面板（功能与 0.3.0 接近，但无上述修复）。

### 对应测试

- `node --test test/network-anchors.test.js test/net-api.test.js test/client-wiring.test.js test/network-cases.test.js test/cobweb-realdata.test.js`：43/43 通过（修复后）。
- 全量 `npm test`（2026-12-19 修复后）：**77 文件、657/657 通过、0 skipped**（约 43s；锚点窗口断言加在既有测试内，测试数不变）。
- `cobweb_check(scope: all, root=plugin)`（修复后重跑）：`ok:true`，27 概念/5 决策，项目 0 FAIL/0 WARN，案例侧 13 WARN 同前；新案例标题改动不改变 tier/snapshot/计数。
