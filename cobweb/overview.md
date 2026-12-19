---
type: Overview
title: dsh-cobweb 项目知识网
description: dsh-cobweb 是什么、现在做什么与不做什么：项目知识网 + 本地 OKF 知识库（0.3.0）。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:28:14.170Z" }
tags: [ overview, dsh-cobweb ]
paths: [ package.json, index.js, cordis.patch.yml, skills/cobweb.md, src/cobweb/index.js, client.js, src/net/api.js ]
---

# 这是什么

dsh-cobweb 是 DeepSeek Harness（DSH）插件，当前版本 0.3.0。它把**项目本身**当成一份可读的 OKF 知识网，同时维护一个本地 OKF 知识库：

- **项目知识网（可写）**：任意项目根下的 `<项目根>/cobweb/`，是 OKF v0.3 的扩展。项目身份与依据钉在 `cobweb/basis.json`（`project_id: p-<uuid>`、theory/cases pin、`public`），它不是概念、不手改。任何 agent 改工程前后用 4 个工具维护它：`cobweb_find`（卡片指路）/ `cobweb_show`（按切片取节点/锚点）/ `cobweb_write`（写项目概念、锁+事务+`if_match`）/ `cobweb_check`（结构/一致性体检）；`scribe_ask` / `scribe_show` 是一版别名，`cobweb_link` 未做。
- **本地知识库（只读）**：`<库>/packs/` 里的 OKF 包（默认 `~/okf-lib`）：3 个包 3166 条概念（理论节点 3151、旧案例 12、蓝图 3）；`/cobweb ingest` 把论文/文档/案例抽成概念；`/cobweb ask`、`cobweb_find(scope=case|theory)` 与面板按词面（可装可选语义层）翻库；`/cobweb verify` 由人确认。
- **案例（只读）**：旧 12 个案例（`packs/*/cases/*.md`，不改）+ 1 个新式试点包 `<lib>/cases/c-96d41f5cc9/`；旧案例的补充在 `<lib>/cases/annotations.json`（`inferred`，不计声明）；`/cobweb case list|check`；`freeze/add` 已实现。
- **决策与影响**：Decision 记录 `question_key/options/choice/why`、`influences`（五档 role，`decisive` 需反事实+证据）、`alternatives/outcome/review/decided_at`（没记录留空）、`anchors`；`refs` 只是引用。`/cobweb project init|status|list|use` 管理项目身份与绑定；`/cobweb link|note|pin|unpin` 只写 overlay。
- **面板**：`client.js` 原生 React 五页——项目（橙，可写）/ 案例（绿，只读）/ 理论（蓝，只读）/ 检索 / 关系；`/okf/net` 七只读端点 + overlay POST；三色 + 中英 locale + 角色 token；旧 iframe 已移除，`/okf/dash` 保留一版供旧书签。
- **每轮项目地图**：`cobweb:map` 系统提示词段只注入入口与概念标题（默认上限 200 token），正文按需用 `cobweb_show` 读。

`index.js` 把以上能力接到 DSH 的 `commands` / `llm` / `systemPrompt` / `tools` / `webServer` / `skills` 上；`skills/cobweb.md` 是唯一注册的 skill（0.3.0）；`cordis.patch.yml` 是默认配置；`src/cobweb/` 是项目知识网核心，`src/net/` 是网络读模型与 `/okf/net` 处理器。

# 现在的边界

- **不再做对话蒸馏**：`/cobweb` 没有 `run` 子命令，默认子命令是 `status`；对话摘要已移除，文档/论文/案例入库保留。
- **不做验收链**：没有验收报告、闸门、签字或项目流程；6 个验收相关工具已不再注册（实现仍留在 `src/tools/` 但未导入）；`/blueprint` 只剩 `lint`。`cobweb_check` 只报结构问题与空类，`ok` 只表示本 scope 无 FAIL。
- **不写案例/理论**：`cobweb_write` 与模型工具只写项目；overlay（个人推断/笔记/关联/置顶）在用户状态目录，只有面板或 `/cobweb link|note|pin|unpin` 写；`activity` 只记查阅，不是影响证据。
- **`cobweb_link` 第一版不做；`case freeze/add` 已实现**：前者推断/个人边走 overlay；后者 `freeze` 把项目/文件夹 + 草稿复制成 `<lib>/cases/<id>/` 只读快照，`add` 只登记外部新式案例（不复制、不改外部目录）。`derived_from` 仅预留、未写；关系页无全局力导向。
- **无 git / 公开链接**：`basis.git: null`、`public.project/library: null`；项目身份只由 `cobweb/basis.json` 决定（当前 `p-cc98da23-9e94-4350-be5f-aa9b0740eea3`）。
- 不执行项目代码、不接 CI。4 个 `cobweb_*` 工具不调用模型；`/cobweb ingest` 会调用模型批量总结论文/案例。
- 旧文档、遗留脚本与未注册的旧工具实现仍在仓库里（见 `constraints/stale-docs-and-dead-code.md`）；判断现状以当前 `index.js`、测试和本知识网为准。真实 GUI 走查尚未做。

## 相关

* [架构：层与数据流](architecture.md)
* [项目知识网模块（src/cobweb）](elements/cobweb-module.md)
* [为什么记忆对象是项目，不是对话](decisions/project-first-memory.md)
