---
type: Element
title: 文档入库与确定性落盘
description: 从文档/URL 抽断言到 applyOps 落盘、证据/状态/预算与笔记投影。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:27:53.293Z" }
tags: [ element, ingest, provenance ]
paths: [ src/ingest.js, src/extract.js, src/schema.js, src/quotes.js, src/value.js, src/portable.js, src/reconcile.js, src/apply.js, src/span.js, src/prior.js, src/project.js, src/prompts.js, src/journal.js, src/usage.js, src/budget.js ]
---

`/cobweb ingest` 背后是一条确定性流水线：模型只负责“提出断言”，写不写、怎么写由代码决定。

## 入口与格式

- `src/ingest.js`：`ingestDocument` 读 Markdown/纯文本/HTML/URL；二进制 `.pdf` 走 `pdftotext -layout`，`.docx` / `.pptx` 自己解 zip 里的 XML（`unzip`），不调模型、不留中间文件；`.xlsx` 不支持（另存为 csv/md）。按标题切段（`MAX_CHARS = 2600`，过短并入上段），同一内容哈希再喂一次直接跳过。
- `ingestSpan`（`--span`）：模型只报句子编号，引文由 `src/span.js` 从原文切出，逐字成立；代价是一条断言只能来自单句。

## 闸门与落盘

- `schema.js` 约束模型输出形状（`KINDS` / `SCOPES` / `PROVENANCE` / 长度）；`quotes.js` 做逐字引用、覆盖、自足、变更史检查；`value.js` 丢弃“谁说了什么/计划/指代”类废条目；`portable.js` 判出处是否可交付（公开 URL / 包内文件 / `human:<id>`）。
- `reconcile.js` 做机械去重（Jaccard 0.75）与决策表：重复不写、矛盾按撤回语/区分变量分流；`apply.js` 的 `applyOps` 写新概念为 `status: draft` + `generated: { by: PRODUCER, at }`，打 `prior` 标记，删掉 `verified`，按真实存在的概念生成 `## 相关` 链接；随后重建索引/日志并写本地 ops 记录（含逐字引用，不进包）。
- `prior.js`：按来源判先验（`prior: paper` 的档案只当引用）；`prompts.js` 的 `PRODUCER` 与 `package.json` 版本同步（有测试守着）。

## 状态、预算与笔记

- `journal.js`：游标、运行记录、证据、隔离区放在包**外**的 `<父目录>/.scribe/<包名>/`；`usage.js` 记 token 账本（按本机时区算“今天”）；`budget.js` 算单次/当日上限与放宽记录（`<库>/.state/budget.json`）。
- `project.js`：冷层（OKF 包）与热层（`<库>/notes/`）对账与投影；`ingest` 成功后按 `projections` 把概念投成笔记，用户改过的笔记不覆盖。
- `pipeline.js` / `extract.js` 的会话抽取路径（`extractSegment`）属于已移除的对话蒸馏，只剩 `runOnce` 遗留调用；当前活跃的模型调用只有 `/cobweb ingest`。

## 相关

* [OKF 包读写、校验与检索核心](okf-core.md)
* [用 /cobweb ingest 沉淀文档与论文](../procedures/ingest-document.md)
* [出处、署名与确认的不变量](../constraints/provenance-and-trust.md)
