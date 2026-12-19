---
type: Procedure
title: 扩展插件：模块、工具、路由、技能与配置
description: 新增能力时的落点与必改清单：4 工具、网络层、命令、配置、skill、测试与知识网同步。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:26:40.515Z" }
tags: [ procedure, extend ]
paths: [ index.js, src/cobweb/index.js, src/cobweb/tools.js, src/net/api.js, src/net/model.js, skills/cobweb.md, cordis.patch.yml, package.json, test/cobweb-tools.test.js, test/net-api.test.js, test/glue.test.js ]
---

1. **实现模块**：放 `src/<名>.js`；复用 `src/yaml.js`/`src/bundle.js`/`src/text.js`/`src/lint.js`/`src/search.js`/`src/lock.js`，不要另写 YAML/原子写/索引/打分。项目知识网相关放 `src/cobweb/`，并从 `src/cobweb/index.js` 导出；网络读模型/端点放 `src/net/`（`core.js`/`model.js`/`graph.js`/`api.js`）。
2. **注册工具**：目前只有 `src/cobweb/tools.js` 的 `createCobwebTools`（4 正名 + 2 别名，`COBWEB_TOOL_NAMES`/`COBWEB_ALIAS_NAMES`）；`index.js` 只注册这些，并统一包一层 `library` 参数/`withLibrary`。`src/tools/{read-tools,write-tools,policy}.js` 已退役保留、不再导入/注册；`tools/pre-execute` 钩子已移除。新工具形状 `{ name, description, parameters, output: { schema, render }, execute(args, exec) }`，封闭参数，描述写清“何时用/不用于/输入”。
3. **写工具加约束**：对会改知识本体的工具，在工具内做校验 + `withBundleLock` 锁 + 事务/回滚 + `if_match`，不要依赖旧 `policy.js`/`preExecuteDecision`；`cobweb_write` 已是 async。写事务顺序：读回→合并→校验→预计算→`if_match`→落盘（失败回滚）→basis→索引/日志→post-check。
4. **加路由/命令**：路由在 `index.js` 的 `ctx.inject([webServer])` 里 `webServer.register`（`/okf/net` 由 `src/net/api.js` 的 `createNetHandler` 单处理器分派；`/okf/lib`、`/okf/viz`、`/okf/dash`、`/okf/sample`、`/okf/tokens.css` 保留）；命令在 `commands` 对象 + `ctx.commands.register` 的 `input.hint`；子命令越少越好，未实现的显式报错并指向计划（如 `case freeze|add`）。写端点要 `x-scribe: 1`。
5. **加配置**：`DEFAULTS` + `readConfig` 校验 + `cordis.patch.yml` 默认值；只写当前活跃项，别复活 `run`/验收配置。状态目录/绑定走 `src/cobweb/state.js`（`DSH_COBWEB_STATE_DIR`）。
6. **改技能**：只有 `skills/cobweb.md` 一个 skill（0.3.0）；改规范时同步 `src/cobweb/web.js` 的校验、`/cobweb` 命令 hint 与 `test/cobweb-*.test.js`/`test/glue.test.js`。
7. **测试与收尾**：工具契约（`test/cobweb-tools.test.js`/`cobweb-aliases.test.js`）、网络（`test/net-api.test.js`、`test/network-*.test.js`）、命令/集成（`test/cobweb-commands.test.js`、`test/glue.test.js`）、`lintDir(profile:"local")`；同一次改动里用 `cobweb_write` 更新本知识网并跑 `cobweb_check`（project 0 WARN；case 侧旧案例 WARN 已知）。新增概念后 `test/cobweb-realdata.test.js` 的 frontmatter 总数断言按实际更新（当前 `>= 3266`；27 概念为 3268）。

## 相关

* [测试、体检与打包发布](test-lint-release.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](../interfaces/model-tools.md)
* [命令、配置与 skill](../interfaces/commands-and-config.md)
