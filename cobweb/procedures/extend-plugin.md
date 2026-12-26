---
type: Procedure
title: 扩展插件：模块、工具、路由、技能与配置
description: 新增能力时的落点与必改清单：4 工具、raw handler、命令、配置、两个 bundled skill、测试与知识网同步。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-26T15:13:14.299Z" }
tags: [ procedure, extend ]
paths: [ index.js, src/cobweb/index.js, src/cobweb/tools.js, src/net/api.js, src/net/model.js, skills/cobweb.md, cordis.patch.yml, package.json, test/cobweb-tools.test.js, test/net-api.test.js, test/glue.test.js, src/cobweb/case-verify.js, test/core-hardening.test.js, test/retrieval-memory-hardening.test.js, skills/memory.md, test/memory-skill.test.js, docs/plans/17-memory-skill-and-panel-guide.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-skill-ctl09.md" ]
---

1. **实现模块**：放 `src/<名>.js`；复用 `src/yaml.js`/`src/bundle.js`/`src/text.js`/`src/lint.js`/`src/search.js`/`src/lock.js`，不要另写 YAML/原子写/索引/打分。项目知识网相关放 `src/cobweb/`，并从 `src/cobweb/index.js` 导出；网络读模型/端点放 `src/net/`（`core.js`/`model.js`/`graph.js`/`api.js`）。
2. **注册工具**：目前只有 `src/cobweb/tools.js` 的 `createCobwebTools`（4 正名 + 2 别名，`COBWEB_TOOL_NAMES`/`COBWEB_ALIAS_NAMES`）；`index.js` 只注册这些，并统一包一层 `library` 参数/`withLibrary`。`src/tools/{read-tools,write-tools,policy}.js` 已退役保留、不再导入/注册；`tools/pre-execute` 钩子已移除。新工具形状 `{ name, description, parameters, output: { schema, render }, execute(args, exec) }`，封闭参数，描述写清“何时用/不用于/输入”。
3. **写工具加约束**：对会改知识本体的工具，在工具内做校验 + `withBundleLock` 锁 + 事务/回滚 + `if_match`，不要依赖旧 `policy.js`/`preExecuteDecision`；`cobweb_write` 已是 async。写事务顺序：读回→合并（Decision 可原地修订/删除/改类型）→influence 自动钉→generated/status→YAML 单行→序列化→严格 parse-back（`E_YAML_ROUNDTRIP`）→校验→预计算→`if_match`→落盘（概念→索引→日志→basis；失败回滚）→post-check；更新记字段级日志。
4. **加路由/命令**：路由在 `index.js` 的 `ctx.inject([webServer])` 里 `webServer.register`（`/okf/net` 由 `src/net/api.js` 的 `createNetHandler` 分派，**必须用 `createNetHttpHandler` 包成 prefix raw handler**，否则宿主 resource 只答 GET/HEAD、POST overlay 不可达；`/okf/lib`、`/okf/viz`、`/okf/dash`、`/okf/sample`、`/okf/tokens.css` 保留）；命令在 `commands` 对象 + `ctx.commands.register` 的 `input.hint`；子命令越少越好，未实现的显式报错并指向计划（如 `case new`）；`case verify` 是 2026-12-23 新增的人确认命令（不是验收）；项目复盘命令已移除。写端点与 `/okf/lib` 的 `ask`/`concept`/`eval` 要 `x-scribe: 1`；`project init` 与 `cobweb_write` 用同一把项目写锁。
5. **加配置**：`DEFAULTS` + `readConfig` 校验 + `cordis.patch.yml` 默认值；只写当前活跃项，别复活 `run`/验收配置。状态目录/绑定走 `src/cobweb/state.js`（`DSH_COBWEB_STATE_DIR`）。
6. **改技能**：两个 bundled skill：`skills/cobweb.md`（项目网规范 + 4 工具 + 记忆边界指引）与 `skills/memory.md`（CTL-09，通用记忆用法/候选/面板指南/限制；不写 `cobweb/`）；`index.js` 同时注册（rank 600，去 frontmatter）。改项目网规范时同步 `src/cobweb/web.js` 的校验、`/cobweb` 命令 hint 与 `test/cobweb-*.test.js`/`test/glue.test.js`；改记忆指南时同步 `test/memory-skill.test.js`、README 与 [17](../../docs/plans/17-memory-skill-and-panel-guide.md)，不要把覆盖会计/验收口吻写进 skill。
7. **测试与收尾**：工具契约（`test/cobweb-tools.test.js`/`cobweb-aliases.test.js`）、网络（`test/net-api.test.js`、`test/network-*.test.js`）、命令/集成（`test/cobweb-commands.test.js`、`test/glue.test.js`）、加固（`test/{core,cases-ingest,integration,retrieval-memory}-hardening.test.js`）、`lintDir(profile:"local")`；当前全量 **81 文件 / 706 测试**通过（2026-12-23 去用户化后）。同一次改动里用 `cobweb_write` 更新本知识网并跑 `cobweb_check`（project 0 WARN；case 侧旧案例 WARN 已知）；Decision 是 agent 自己的判断，可修订/删除/改类型；用户消息只作任务上下文，不是项目来源。新增概念后 `test/cobweb-realdata.test.js` 的 frontmatter 总数断言按实际更新（当前 `>= 3266`；当前 29 概念为 3270；2026-12-19 27 概念时为 3268）。

## 相关

* [测试、体检与打包发布](test-lint-release.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](../interfaces/model-tools.md)
* [命令、配置与 skill](../interfaces/commands-and-config.md)
* [记忆运行时接口](../interfaces/memory-runtime.md)
* [CTL-09 决定：记忆专用 skill 与面板指南](../decisions/2026-12-26-memory-skill-ctl09.md)
