---
type: Procedure
title: 测试、体检与打包发布
description: 怎么跑测试与 lint/eval、版本同步、项目/案例体检；以及打包/发布相关文件的现状（0.3.0）。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T15:49:58.199Z" }
tags: [ procedure, test, release ]
paths: [ package.json, src/prompts.js, src/cobweb/web.js, test/apply.test.js, test/prompts.test.js, test/cobweb-web.test.js, test/cobweb-tools.test.js, test/cobweb-realdata.test.js, test/network-projects-readiness.test.js, test/net-api.test.js, test/glue-web.test.js, evals/retrieval-cases.json ]
---

## 测试与体检

- 全量：`cd plugin && npm test`（= `node --test test/*.test.js`）。2026-12-19 右侧栏滚动修复后实跑：**658 tests / 658 pass / 0 fail**（约 43s；含 `client-wiring.test.js` 的 1 个滚动/窄栏回归用例）。测试全绿只证明行为断言，不证明内容正确，也不是验收结论。
- 项目知识网/网络：`node --test test/cobweb-*.test.js`、`node --test test/network-*.test.js`（ids/anchors/basis/cases/state-overlay/projects-readiness）；面板/接口：`node --test test/net-api.test.js test/glue-web.test.js test/client-wiring.test.js`。改 `src/cobweb/**` 后必跑 `cobweb-*` + `network-*`。
- 真实数据只读核对：`test/cobweb-realdata.test.js`（库缺失时 skip）：全库+cobweb frontmatter 可解析、旧 12 案例 0 FAIL、`checkCases` 13 条 WARN（6+2+5）、`checkIndexTrust` 5 处/3 文件、项目 `checkWeb` 0 FAIL、只读前后库/cobweb 字节不变；frontmatter 总数断言为 `>= 3266`（当前 27 概念后为 3268）。
- 项目体检：`cobweb_check({root, scope})`（或脚本调 `checkWeb`）；当前 `scope=project` 0 WARN、`case`/`all` 13 WARN（旧案例已知：6 `W_DECISION_INCOMPLETE` + 2 `W_CASE_VERIFY_STALE` + 5 `W_INDEX_TRUST_STALE`）、0 FAIL；`/cobweb case check` 同 case 侧（精简版）。`ok` 只表示本 scope 无 FAIL。
- 包体检：`/cobweb lint`（local 档）或 `/cobweb lint deliver`（交付档，更严）；看板「库体检」与 `/okf/lib/check` 是同一实现。
- 检索评测：`/cobweb eval [--verbose|--baseline]` 或面板「检索自检」；用例在 `evals/retrieval-cases.json`（36 题）；只量词面排名，不是 agent 效果。
- 版本同步：`package.json` = `0.3.0`；`src/prompts.js` 的 `PRODUCER` 动态读 `package.json`（`test/apply.test.js`、`test/prompts.test.js` 守着）；`src/cobweb/web.js` 的 `PLUGIN_VERSION` 读 `package.json`，`generated.by` 写成 `dsh-cobweb/0.3.0`。
- **不拿全绿当效果**：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 是项目实测反例（审计零失败但人评差）；`check`/就绪度只报结构/计数。

## 打包与发布

- 本目录没有发布脚本；`package.json` 的 `files` 现在含 `cobweb`、`src`、`skills`、`tools`、`viewer`、`locale/*.json`、`evals/retrieval-cases.json` 等；`docs/` 不在 `files`。
- 发布仓库与本工作副本是两份目录；发布前的 README/CHANGELOG 更新不在本知识网里做（文档面另由 docs-sync 处理），只列候选（见 `constraints/stale-docs-and-dead-code.md`）。
- `docs/DETAIL.md`/`DESIGN.md`/`NETWORK.md` 是文档面，可能滞后于实现；判断现状以 `index.js`、测试和本知识网为准。
- 发布待定：无 git/公开链接；`basis.public` 为空；release 仓库步骤不在本知识网范围内。验证以 `npm test` + `checkWeb` + `/cobweb lint [deliver]` + `/cobweb eval` 为准。

## 相关

* [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)
* [不设验收门、不产出验收报告](../constraints/no-acceptance.md)
* [旧文档与遗留代码不是事实来源](../constraints/stale-docs-and-dead-code.md)
