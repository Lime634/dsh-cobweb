---
type: Interface
title: 命令、配置与 skill
description: /cobweb 与 /blueprint 的活跃子命令（含 project/case/link/note/pin 与未实现项）、cordis 配置、状态目录与只注册一个 skill 的现状。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:26:40.026Z" }
tags: [ interface, commands, config ]
paths: [ index.js, cordis.patch.yml, package.json, skills/cobweb.md, src/cobweb/state.js, src/cobweb/projects.js ]
---

# 命令

- `/cobweb`（默认子命令 `status`）：`lint`、`ask`、`eval`、`map`、`status`、`lib`、`viz`、`ingest`、`verify`、`why`、`project`、`case`、`link`、`note`、`pin`、`unpin`。
- `/cobweb lib`：`list`、`add`、`enable`、`disable`、`collect`、`notes`、`json`、`recall`、`catalog`、`get`、`adopt`、`drop`、`trash`、`undo` / `restore`、`show`、`open`。
- `/cobweb project`：`init [--root] [--name] [--id p-…]`、`status [--root]`、`list`、`use <p-…|路径> [--root]`。`init` 建/幂等补 basis（可建空索引）并绑定；`status`/`list` 只读（不建 basis）；`use` 只绑定不建 basis；`--id` 与已有 ID 不同 → `E_PROJECT_ID_CONFLICT`。
- `/cobweb case`：`list`、`check`、`freeze`、`add`。`list`/`check` 只读；`freeze <源> [--case 草稿] [--id c-…] [--linked] [--source-url …] [--include …]` 复制/改写快照到 `<lib>/cases/<id>/`；`add <外部目录>` 只登记 `cases.json`（不复制、不改外部目录）。
- `/cobweb link <from> <to> [--kind related|aligns_with] [--note ..] [--evidence ..]`、`note <ref> <文本…>`、`pin <ref>`、`unpin <ref>`：overlay 薄包装（`by: human:<userName>`；只写 `$STATE/overlay/`，不写项目/证据/basis，不记 activity）。
- `/blueprint`：只留 `lint [包]`（无参数=当前库；只读；不扫 `<lib>/cases/`）；`build` / `fill` / `case` 报错并指向 `/cobweb case …`/只读蓝图。
- `/cobweb` 没有 `run`；`/cobweb ask` 记库账本与 `activity(search, command)`；`/cobweb lib show` 记 `open`。

# 配置（`cordis.patch.yml` → `DEFAULTS`）

- 知识库：`libraryDir`（空 = `~/okf-lib`）、`libraries`（多库列表）、`bundleDir`（默认空 = `<库>/local/<工作区>`）。
- 项目知识网：`cobwebDir`（默认 `cobweb`）、`cobwebRecall`（默认开）、`cobwebTokens`（默认 200；`readConfig` 限 60–2000）。
- 模型与预算：`provider` / `model`（默认 `deepseek-account` / `deepseek-flash`，须与 profile 的默认模型一致）、`maxTokensPerRun`（50000）、`maxTokensPerDay`（100000，库级）。
- 其他活跃项：`map`（全局库地图）、`subagentHints`、`projections`（默认 `[okf, notes]`）、`notesDir`（默认 `notes`）、`userName`（`/cobweb verify` 与 overlay `human:<名字>`）。
- 状态目录（`src/cobweb/state.js`）：`DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`；`projects.json`、`bindings.json`、`cases.json`、`overlay/`、`activity.jsonl`（+ `activity.1.jsonl`）。
- 遗留项：`auto` / `idleMinutes` 仍被 `readConfig` 解析，但自动触发没有接线；`allowAssistant` / `includeUserClaims` / `maxInputTokens` / `contextTurns` / `maxClaims` 只喂给遗留的 `src/pipeline.js` 路径。不要依赖它们。

# skill 与 DSH 服务

- 只注册一个 skill：`cobweb`（`skills/cobweb.md`，0.3.0，provider `dsh-cobweb`，去 frontmatter 后注入；目录里只保留这一份）；`okf.md`/`blueprint.md` 不恢复。
- `inject = [commands, llm, systemPrompt, tools]`；`webServer` 与 `skills` 通过 `ctx.inject` 可选接入；`/okf/net` 由 `src/net/api.js` 的 `createNetHandler` 处理。
- 工具注册：4 个 `cobweb_*` + 2 个别名（见 `model-tools.md`）；`src/tools/{read-tools,write-tools,policy}.js` 保留但不再导入/注册；`tools/pre-execute` 钩子已移除。

## 相关

* [集成层：index.js 与面板入口](../elements/integration-shell.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](model-tools.md)
* [HTTP 端点、/okf/net 与五页原生面板](http-and-panel.md)
