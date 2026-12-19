---
type: Procedure
title: 用 /cobweb ingest 沉淀文档与论文
description: 入库命令、支持格式、抽取与闸门、hash 跳过、notes 投影与人工确认。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:27:53.531Z" }
tags: [ procedure, ingest ]
paths: [ index.js, src/ingest.js, src/apply.js, src/span.js, src/quotes.js, src/portable.js, src/reconcile.js, src/project.js, src/prompts.js ]
---

`/cobweb ingest` 是当前唯一会调模型批量总结文档/论文/案例的入口；对话蒸馏已移除。

```text
/cobweb ingest <文件或网址> [--span] [--export] [--title 名字] [--out 目录]
```

- 默认写进当前包目录（`<库>/local/<工作区>/`，或 `--out` 指定）；`--export` 才把原件复制进 `assets/`，否则 `sources` 只写原路径/URL。
- 支持 Markdown / 纯文本 / HTML / URL；`.pdf` 需要 `pdftotext`（poppler-utils）；`.docx` / `.pptx` 用 `unzip` 解 XML；`.xlsx` 不支持。转换是纯文本还原，不调模型。
- 同一内容哈希再喂一次直接跳过（不花钱）；`--span` 走抽取式：模型只报句子编号，引文由代码切，逐字成立但只能来自单句。
- 落盘前每段过：JSON/形状（`schema.js`）、逐字引用与覆盖/自足/价值（`quotes.js` / `value.js`）、出处可交付性（`portable.js`）；不合格的按条丢弃并记 `failures`，不整段作废。
- 判重后 `applyOps` 写新概念：`status: draft`，`generated: { by: "dsh-cobweb/<版本>", at }`，带 `sources` 与 `prior` 标记，按真实存在概念生成 `## 相关`；同时重建索引/日志、写本地 ops 记录（逐字引文不进包）。
- 成功后按 `projections` 把冷层投影到 `notes/`；`/cobweb lib notes` 只对账不改。
- 人确认：`/cobweb verify <包内路径>` 追加 `human:<userName>` 到 `verified`，`draft` 转 `stable`，重建索引并写日志；机器不能自证。
- 预算：`callModel` 在调用前后检查 `maxTokensPerRun` / `maxTokensPerDay`（库级）；超限抛 `E_BUDGET`，已落盘的段保留。

## 相关

* [文档入库与确定性落盘](../elements/ingest-and-apply.md)
* [本地知识库布局与信任层](../interfaces/library-layout.md)
* [出处、署名与确认的不变量](../constraints/provenance-and-trust.md)
