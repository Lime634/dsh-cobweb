---
type: Constraint
title: 不设验收门、不产出验收报告
description: 当前代码已移除验收链；检查只是结构体检；遗留脚本/旧工具实现不得重新接线（0.3.1 + 2026-12-23）。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:21:34.113Z" }
tags: [ constraint, no-acceptance ]
paths: [ index.js, src/cobweb/tools.js, src/cobweb/web.js, src/tools/policy.js, src/tools/read-tools.js, src/tools/write-tools.js, docs/DETAIL.md, evals/acceptance.mjs, package.json ]
---

**判断**：**不要设计任何验收**。个人项目不总需要验收标准，改一个字符串就交一堆报告是荒谬的；这是本项目从流程成本与前三代插件教训得出的判断。当前代码按此收敛：

- **工具**：当前只注册 4 个正名 `cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check` + 一版别名 `scribe_ask`/`scribe_show`（`src/cobweb/tools.js` 的 `COBWEB_TOOL_NAMES`/`COBWEB_ALIAS_NAMES`）。6 个验收链/项目流程工具（`scribe_verify`/`check`/`confirm`/`plan`/`project`/`report`）不再注册、不恢复（实现仍保留在 `src/tools/read-tools.js`/`write-tools.js`，未导入）；`scribe_list`/`lint`/`case`/`build`/`fill` 退役；`src/tools/{read-tools,write-tools,policy}.js` 保留但未导入/未注册。
- **命令**：`/cobweb` 没有 `run`，也没有 report/check/confirm 这类验收子命令（`/cobweb verify` 只是人对单条概念的确认；`/cobweb project` 只做项目身份/绑定；`/cobweb case verify` 是人确认库内新式案例，不是验收；`/cobweb case list|check` 只读；`/cobweb link|note|pin|unpin` 只写 overlay）。`/blueprint` 只有 `lint`；`build`/`fill`/`case` 报错。
- **项目知识网**：`cobweb_check` 只报结构/一致性问题（缺字段、坏类型、`paths`/链接/锚点/Decision/影响/refs/basis 对账、索引/日志、信任形状、空类型类），不判断内容对错、不给通过/不通过结论、不产出可签字记录；`ok` 只表示本 scope 无 FAIL。`cobweb_write` 的校验只是写前闸门，不是验收。`outcome`/`review` 只是可选记录，不构成复盘/验收流程。
- **不要求**：不要求每次改动交报告、填表、签字或走项目流程；结构问题用 `cobweb_check`/`cobweb_write` 与 `lintDir` 顺手看出来。`data_readiness` 只计数，不合成分数。
- **遗留**：`src/tools/*` 保留的旧工具实现、`tools/blueprint/{confirm,verify,check,plan,project,office,watch,export,migrate-status}.mjs`、`evals/acceptance.mjs`、`src/watch.js`、`index.js` 里的 `runOnce`/`runPipeline` 仍在；`reportCore`/`reportHttp`/`readNodeBody` 已于 2026-12-23 删除。**不要把它们重新接回命令/工具/UI**；清理是候选改进，不是把流程加回来。

## 相关

* [为什么不做验收链](../decisions/no-acceptance.md)
* [测试、体检与打包发布](../procedures/test-lint-release.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](../interfaces/model-tools.md)
