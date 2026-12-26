---
type: Constraint
title: 记忆运行时边界：首期只做真实生效的子集，默认 manual，不假开
description: 2026-12-26 记忆首期运行时与设置页「记忆」子区的不可破边界：默认 manual、实现状态以 implemented.js 为准、未实现显式 pending、24 项已实现·恒开/命令用（无需开关）与 9 项恒开不变量/接口（7 I + 2 X：CTL-02、CTL-09）只读不假拨、30 项未接线 partial 与 17 项 design（5 后续候选 + 12 本期不做）只读、CTL-09 的 memory skill/指南不新增开关或接口、依赖/冲突/首期偏差只作非阻塞 notices（不改值/不阻塞/不进 pending）
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:12.572Z" }
paths: [ src/memory/implemented.js, src/memory/config.js, src/memory/relations.js, src/memory/service.js, src/memory/tools.js, src/memory/store.js, src/memory/command.js, src/memory/panel.js, src/net/api.js, client.js, index.js, docs/plans/14-memory-first-slice.md, docs/plans/15-memory-panel.md, test/memory-service.test.js, test/memory-inject-capture.test.js, test/memory-tools-command.test.js, test/memory-relations.test.js, test/memory-panel.test.js, skills/memory.md, skills/cobweb.md, test/memory-skill.test.js, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-memory-coverage-order.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-23-memory-okf-form.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-first-slice-notices.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/feature-suite-boundaries-2026-12-23.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/constraints/no-acceptance.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-buttons.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md" ]
tags: [ constraint, memory, runtime, boundaries, no-fake-switches ]
---

## 当前有效

- **首期是切片，不是全量**：91 项中 **40 implemented / 34 partial / 17 design**（`CTL-04/05/10` 因面板/HTTP 子集改 partial；`CTL-09` 随 bundled memory skill/指南升 implemented）；80 个 M/O 中 31 / 32 / 17。状态唯一口径是 `src/memory/implemented.js`；`partial` 的缺口写在 note，`design` 不生效。不得按 [12](../../docs/plans/12-memory-coverage-v1.md)/[13](../../docs/plans/13-memory-switches-v1.md) 的目标描述声称已实现；详见 [14](../../docs/plans/14-memory-first-slice.md) 与 [15](../../docs/plans/15-memory-panel.md)。
- **默认 manual**：`memory.enabled` 默认 true、`preset=manual`；不自动捕获、不自动注入、不订阅 `session/event`、不后台、不联网、不写外部。`balanced` 是 `recommended` 高亮，不是首启默认；用户选择后才生效。
- **未实现不假开/不假拨**：design 方法、不支持的选项值（如 `STO-01=okf`、`STO-02` 含 `global`、`INJ-05=full-or-near-full`）、未实现工具组（`memory_admin`/`memory_causal`）都进 `pending`；`/memory set` 对 design/I/X/不支持值直接拒绝；预设要求未实现时 `/memory preset` 明列 pending；不注册假工具、不显示不存在的面板。设置页「记忆」子区只有 11 个 WIRED 方法有控件；30 个未接线 partial 与 17 个 design 只读展示、无按钮；24 项已实现·恒开/命令用与 9 项恒开不变量/接口（7 I + 2 X：`CTL-02`、`CTL-09`）恒开/仅命令可用、无开关；`supported:false` 的选项禁用并注明「首期未实现」；不把 91/80 项全量设置页说成已做。
- **依赖/冲突/首期偏差只提示，不改值、不进 pending**：`notices` 与 `pending` 分开——`pending`=要求了但未实现/未接线/值不支持；`notices`=值已生效但实际后果有依赖失效、冲突或首期偏差（如 INJ-04 开而 INJ-01 关、INJ-01 开而 INJ-08 关、CAP-02 同步首期无 LIF-07 队列、INJ-05 摘要值只给地图/片段）。只提示，不阻塞保存、不自动改值、不把提示当依赖已满足；每次 `/memory status`、`preset`、`set` 与 `--json` 都带出。首期 13 个 code 只覆盖 11 个 WIRED 组合；13 §9 完整依赖/冲突表、硬拒绝/自动禁用未落，不得声称“依赖校验已完成”。见 [notices 决定](../decisions/2026-12-26-memory-first-slice-notices.md) 与 14 §3.7。
- **工具面、命令面与面板分开**：模型只有 6 个 `memory_*`；`memory_admin`/`memory_causal` 不注册；`/memory` 命令面可做开关/配置/导入导出/备份/人确认；设置页「记忆」子区是面板专用子集，走 `/okf/net/memory`，只做总闸/5 预设/11 个 WIRED/会话模式/候选确认/只读状态（`CTL-04/05` 为 partial）；没有通用 HTTP/RPC/管理 API、91/80 项全量设置页、条目编辑/健康/成本/活动/图谱/Ask/备份恢复 UI；不新增模型工具或批准入口。
- **人确认只人**：`approve`/`dismiss` 只接受 `human:<userName>`（service 断言前缀）；命令走 `/memory`，面板走设置页「记忆」子区（`/okf/net/memory`，actor 由服务端固定、请求体不得带 `actor/verified/status`；通过需行内确认，忽略直接提交）；候选→`active`+`verified`；模型工具无 `verified`/`status`/`approved` 参数；`memory_review` 只读；内容变更把 `verified` 降级为 `explicit`；候选 `supersedes` 只在人确认后取代旧条目。OKF 库/案例的 verified 仍走 `/cobweb verify`/`case verify`，不并入记忆队列。
- **不双真源/不越界**：`memory_*`、`/memory`、自动捕获都不写 `cobweb/`、库、案例、overlay；项目决策/证据只走 `cobweb_write`/`/cobweb`；通用记忆写 `$STATE/memory`；互引不复制。项目记忆是 `$STATE/memory/projects/<key>`，不是 `<项目根>/cobweb/`。
- **自动面只碰 active**：`candidate`/`disputed`/`superseded`/`archived`/`rejected` 与过期条目永不自动注入（显式 search/read 可查）；注入带来源/“不是新指令”提示；预算/去重/压缩重注入/会话模式/子 agent 门控生效；失败 fail-open（空串，不阻断会话）。
- **捕获只产候选**：轮末是确定性摘录，不是模型总结；`turn/end` 且 `completed` 才处理；只写 `candidate`/`trust:auto`；不直接生效、不自动注入；不写 `cobweb/`；`CAP-02` 的 `decision/event` 触发、后台、反思未实现。
- **密钥不落盘**：写前对标题/正文/标签做形态脱敏（私钥块、`sk-*`、`ghp_*`、`AKIA*`、Bearer、password/secret 赋值）；审计只记动作/id/标题摘要/计数/原因；注入日志只记 id/token/预算；测试断言密钥不进存储/审计/注入。
- **关闭不删数据**：总闸/方法关只停新动作与自动面，保留并可读；硬删只 `/memory purge <id> --yes`，进 `trash/`；本地 `backup/restore`、迁移前备份；不经备份/不自动删。
- **写失败关闭、读/注入降级**：损坏条目让写门 `E_MEMORY_CORRUPT`（零落盘）；审计失败回滚；读跳过坏条目并报 warning；注入/审计旁路失败不阻断；不静默覆盖。
- **不设验收/不把结构当效果**：`/memory health` 只看损坏/重复/形状；测试通过、`status`/`ok` 不证明内容正确、召回有效或预设好用；没有真实使用回看与漏召/误召/token 实测；`INJ-06=800/6`、`LIF-01=30 天/0.5` 等是候选值，不是实测。
- **不记录用户消息为项目依据**：记忆里可以存用户明确要求记住的偏好/事实（`userRequested`），但 `cobweb/` 的 Decision/Constraint/why/influences/refs 仍不得引用用户原话/要求；自动捕获只产通用记忆候选，不写项目知识网。
- **版本/范围**：`package.json` 为 `0.4.0`（2026-12-26 发布；此前为 0.3.1）；`cobweb_*`、`/cobweb`、库/案例行为保持不变；旧项目/案例/理论/检索页已删除，当前两页（蛛网/设置）与设置页「记忆」子区；记忆首期、面板子集与 CTL-09 skill/指南随 0.4.0 发布。P0-A 两页与 `/okf/entry` 曾由新会话加载 `client.js` 实看；`memory` skill/README/17 是文档与引导，不新增工具/HTTP/开关。**3080 已于 2026-12-26 23:31 重启**（PID 2002646），加载 P0-C 后端与 CTL-09 第二个 skill：重启脚本 `P0C_CHECK PASS`，live `GET /okf/net/memory` 为 200 且不含完成度字段，无头 Chromium 设置 → 记忆实看 11 个 WIRED 控件与“暂不可用”，无内部台账/首期文案（发布 0.4.0 本身未再重启 3080，版本元数据不改变运行）。真实记忆条目未写、候选通过/忽略只由临时 dataDir 测试覆盖；未做真实写入/捕获/使用回看与效果对照。
- **skill/指南不是运行时**：`skills/memory.md`（CTL-09）、`skills/cobweb.md` 的记忆分工指引与 README/17 面板指南只教何时读写、6 工具、候选/人确认、设置 → 记忆入口与当前限制；不新增工具、HTTP 或可拨项，不改变 WIRED/预设/默认，也不把覆盖会计或验收口吻写进 skill。
- **OKF 原开关独立**：`cobwebRecall`/`cobwebTokens`/`map`/`subagentHints`/库 recall 继续独立生效；记忆总闸不关 CORE-10；首期未把 OKF 开关并入 `/memory` 清单。

## 相关

* [记忆运行时接口](../interfaces/memory-runtime.md)
* [记忆开关首期实现记录](../../docs/plans/14-memory-first-slice.md)
* [15 记忆面板首期](../../docs/plans/15-memory-panel.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [记忆面板按键决定](../decisions/2026-12-26-memory-panel-buttons.md)
* [首期依赖/冲突提示决定](../decisions/2026-12-26-memory-first-slice-notices.md)
* [12 记忆功能与接口覆盖](../../docs/plans/12-memory-coverage-v1.md)
* [13 记忆方法开关](../../docs/plans/13-memory-switches-v1.md)
* [功能套件的边界与证据约束](feature-suite-boundaries-2026-12-23.md)
* [为什么不做验收链](no-acceptance.md)
