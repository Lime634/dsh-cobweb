---
type: Interface
title: 命令、配置与 skill
description: /cobweb、/blueprint 与 /memory 的活跃子命令（含 case verify、init 锁）、cordis 配置、状态目录、6 个 memory_* 工具，以及注册两个 bundled skill（cobweb、memory）的现状。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:13.227Z" }
tags: [ interface, commands, config ]
paths: [ index.js, cordis.patch.yml, package.json, skills/cobweb.md, src/cobweb/state.js, src/cobweb/projects.js, test/cobweb-commands.test.js, test/integration-hardening.test.js, skills/memory.md, test/memory-skill.test.js, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/interfaces/memory-runtime.md" ]
---

# 命令

- `/cobweb`（默认子命令 `status`）：`lint`、`ask`、`eval`、`map`、`status`、`lib`、`viz`、`ingest`、`verify`、`why`、`project`、`case`、`link`、`note`、`pin`、`unpin`。`ingest` 单次默认至多 24 段，超限/失败显式记录并提示，再次 ingest 同文档从第一个未处理段续跑。
- `/cobweb lib`：`list`、`add`、`enable`、`disable`、`collect`、`notes`、`json`、`recall`、`catalog`、`get`、`adopt`、`drop`、`trash`、`undo` / `restore`、`show`、`open`。
- `/cobweb project`：`init [--root] [--name] [--id p-…]`、`status [--root]`、`list`、`use <p-…|路径> [--root]`。`init` 建/幂等补 basis（可建空索引）并绑定，**先 `mkdir` 项目网目录，再在与 `cobweb_write` 相同的项目写锁内执行**（外部租约占用时 `E_LOCKED` 且不写 basis/index；并发排队、最终一致）；`status`/`list` 只读（不建 basis）；`use` 只绑定不建 basis；`--id` 与已有 ID 不同 → `E_PROJECT_ID_CONFLICT`。没有项目复盘子命令（原命令与模块已移除）。
- `/cobweb case`：`list`、`check`、`freeze`、`add`、`verify`。`list`/`check` 只读；`freeze <源> [--case 草稿] [--id c-…] [--linked] [--source-url …] [--include …]` 复制/改写快照到 `<lib>/cases/<id>/`（源路径任一段是符号链接都拒绝，`E_CASE_SOURCE`）；`add <外部目录>` 只登记 `cases.json`（不复制、不改外部目录）；**`verify <c-id> [--by human:<id>]`** 只确认库内新式案例：追加 `human:` verified、`draft→stable`、写案例 `log.md`，保留未知字段/既有 verified/正文，不刷新 `generated`；旧式/外部 → `E_CASE_NOT_NEW`；缺确认人/非 human → `E_ARGS`；不是验收。纯案例库（无 `packs/`）也可用。
- `/cobweb link <from> <to> [--kind related|aligns_with] [--note ..] [--evidence ..]`、`note <ref> <文本…>`、`pin <ref>`、`unpin <ref>`：overlay 薄包装（`by: human:<userName>`；只写 `$STATE/overlay/`，不写项目/证据/basis，不记 activity）。
- `/blueprint`：只留 `lint [包]`（无参数=当前库；只读；不扫 `<lib>/cases/`）；`build` / `fill` / `case` 报错并指向 `/cobweb case …`/只读蓝图。
- `/memory`（2026-12-26 首期）：总闸、5 预设、自定义、显式读写、候选与审查、审计、健康、预算、索引、迁移、导入导出、备份、trash、help；`approve`/`dismiss` 只以 `human:<userName>` 执行。详见 [记忆运行时接口](memory-runtime.md)。
- `/cobweb` 没有 `run`；`/cobweb ask` 记库账本与 `activity(search, command)`；`/cobweb lib show` 记 `open`。

# 配置（`cordis.patch.yml` → `DEFAULTS`）

- 知识库：`libraryDir`（空 = `~/okf-lib`）、`libraries`（多库列表）、`bundleDir`（默认空 = `<库>/local/<工作区>`）。
- 项目知识网：`cobwebDir`（默认 `cobweb`；2026-12-23 起 `project:` 引用/影响/锚点解析、`basis`、就绪度、每轮地图都按它走）、`cobwebRecall`（默认开）、`cobwebTokens`（默认 200；`readConfig` 限 60–2000；相关/置顶切片与基础地图共享预算）。
- 模型与预算：`provider` / `model`（默认 `deepseek-account` / `deepseek-flash`，须与 profile 的默认模型一致）、`maxTokensPerRun`（50000）、`maxTokensPerDay`（100000，库级）。
- 其他活跃项：`map`（全局库地图）、`subagentHints`、`projections`（默认 `[okf, notes]`）、`notesDir`（默认 `notes`）、`userName`（`/cobweb verify`、`/cobweb case verify` 与 overlay 写 `human:<名字>`；`case verify --by human:<id>` 可覆盖）。
- 状态目录（`src/cobweb/state.js`）：`DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`；`projects.json`、`bindings.json`、`cases.json`、`overlay/`、`activity.jsonl`（+ `activity.1.jsonl`）。
- 遗留项：`auto` / `idleMinutes` 仍被 `readConfig` 解析，但自动触发没有接线；`allowAssistant` / `includeUserClaims` / `maxInputTokens` / `contextTurns` / `maxClaims` 只喂给遗留的 `src/pipeline.js` 路径。不要依赖它们。

# skill 与 DSH 服务

- 注册两个 bundled skill：`cobweb`（`skills/cobweb.md`，0.3.1，项目网规范 + 4 工具 + 记忆边界指引）与 `memory`（`skills/memory.md`，CTL-09：何时读写、6 个 `memory_*`、candidate/人确认、设置 → 记忆面板指南、限制）；provider 均为 `dsh-cobweb`，rank 600，去 frontmatter 后注入；`okf.md`/`blueprint.md` 不恢复。
- `inject = [commands, llm, systemPrompt, tools]`；`webServer` 与 `skills` 通过 `ctx.inject` 可选接入；`/okf/net` 由 `src/net/api.js` 的 `createNetHandler` 处理，并包成 `createNetHttpHandler` 作为 prefix raw handler 注册（2026-12-23；`POST /okf/net/overlay` 才会到达处理器）；`/okf/lib` 的 `ask`/`concept`/`eval` 也要求 `x-scribe: 1`。
- 工具注册：4 个 `cobweb_*` + 2 个别名（见 `model-tools.md`）+ 6 个 `memory_*`（见 [记忆运行时接口](memory-runtime.md)；受总闸/`INJ-08`/工具组热同步）；`src/tools/{read-tools,write-tools,policy}.js` 保留但不再导入/注册；`tools/pre-execute` 钩子已移除。

## 相关

* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](model-tools.md)
* [HTTP 端点、/okf/net 与两页原生面板](http-and-panel.md)
* [记忆运行时接口（/memory、memory_* 与面板子集）](memory-runtime.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
* [17 记忆 skill 与面板指南](../../docs/plans/17-memory-skill-and-panel-guide.md)
