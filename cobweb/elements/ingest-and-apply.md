---
type: Element
title: 文档入库与确定性落盘
description: 从文档/URL 抽断言到 applyOps 落盘、证据/状态/预算、截断续跑与笔记投影。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:53.032Z" }
tags: [ element, ingest, provenance ]
paths: [ src/ingest.js, src/extract.js, src/schema.js, src/quotes.js, src/value.js, src/portable.js, src/reconcile.js, src/apply.js, src/span.js, src/prior.js, src/project.js, src/prompts.js, src/journal.js, src/usage.js, src/budget.js, test/cases-ingest-hardening.test.js, test/ingest.test.js ]
---

`/cobweb ingest` 背后是一条确定性流水线：模型只负责“提出断言”，写不写、怎么写由代码决定。

## 入口与格式

- `src/ingest.js`：`ingestDocument` 读 Markdown/纯文本/HTML/URL；二进制 `.pdf` 走 `pdftotext -layout`，`.docx` / `.pptx` 自己解 zip 里的 XML（`unzip`），不调模型、不留中间文件；`.xlsx` 不支持（另存为 csv/md）。按标题切段（`MAX_CHARS = 2600`，过短并入上段）；默认单次至多 24 段（`maxSections`），切段本身不截断：超限/失败显式记录 `truncated`/`failed_sections`，不静默丢后半本；只有完整且无失败的同 hash 同来源文档才跳过，否则从第一个未处理段续跑。
- `ingestSpan`（`--span`）：模型只报句子编号，引文由 `src/span.js` 从原文切出，逐字成立；代价是一条断言只能来自单句。

## 闸门与落盘

- `schema.js` 约束模型输出形状（`KINDS` / `SCOPES` / `PROVENANCE` / 长度）；`quotes.js` 做逐字引用、覆盖、自足、变更史检查；`value.js` 丢弃“谁说了什么/计划/指代”类废条目；`portable.js` 判出处是否可交付（公开 URL / 包内文件 / `human:<id>`）。
- `reconcile.js` 做机械去重（Jaccard 0.75）与决策表：重复不写、矛盾按撤回语/区分变量分流；`apply.js` 的 `applyOps` 写新概念为 `status: draft` + `generated: { by: PRODUCER, at }`，打 `prior` 标记，删掉 `verified`，按真实存在的概念生成 `## 相关` 链接；随后重建索引/日志并写本地 ops 记录（含逐字引用，不进包）。
- `prior.js`：按来源判先验（`prior: paper` 的档案只当引用）；`prompts.js` 的 `PRODUCER` 与 `package.json` 版本同步（有测试守着）。

## 状态、预算与笔记

- 入库状态：`<包>/ingest.json` 按来源哈希记 `resource`/`source_resource`/`title`/`sections`/`written`/`mode`/`total_sections`/`processed`/`failed_sections`/`truncated`/`complete`/`sections_done`；`--export` 时 `resource` 是包内路径，跳过/续跑仍认原始 `source_resource`；`--span` 状态键带 `:span`；旧状态无 `processed` 不猜、从第 1 段重跑并升级；状态写失败抛错并带 `complete:false`，不会把文档标完成。
- `journal.js`：游标、运行记录、证据、隔离区放在包**外**的 `<父目录>/.scribe/<包名>/`；`usage.js` 记 token 账本（按本机时区算“今天”）；`budget.js` 算单次/当日上限与放宽记录（`<库>/.state/budget.json`）。
- `project.js`：冷层（OKF 包）与热层（`<库>/notes/`）对账与投影；`ingest` 成功后按 `projections` 把概念投成笔记，用户改过的笔记不覆盖。
- `pipeline.js` / `extract.js` 的会话抽取路径（`extractSegment`）属于已移除的对话蒸馏，只剩 `runOnce` 遗留调用；当前活跃的模型调用只有 `/cobweb ingest`。

## 相关

* [OKF 包读写、校验与检索核心](okf-core.md)
* [用 /cobweb ingest 沉淀文档与论文](../procedures/ingest-document.md)
* [出处、署名与确认的不变量](../constraints/provenance-and-trust.md)
