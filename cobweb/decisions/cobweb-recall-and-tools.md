---
type: Decision
title: 为什么每轮只给 ~200 token 地图 + 3 个工具
description: 标题地图按需读正文；把校验放进工具而不是只写提示词；子 agent 用定向提示。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:22:23.323Z" }
tags: [ decision, recall, tools ]
paths: [ src/cobweb/recall.js, src/cobweb/tools.js, src/hint.js, index.js, skills/cobweb.md ]
refs: [ agent-workflow/procedures/记忆放置与收益.md, agent-workflow/constraints/手工提示记忆机制不可靠.md ]
question_key: recall.map_and_tools
options: [ 把整份项目知识网/知识库塞进上下文, 完全不注入，等模型自己想起来翻, 每轮注入入口 + 概念标题，正文按需读 ]
choice: 每轮注入入口 + 概念标题，正文按需读
why: 标题地图按需读正文，把每轮注入压到约 200 token；只写提示词没有环境反馈，所以把校验放进工具而不是只靠提示词。
influences: [ { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/constraints/手工提示记忆机制不可靠.md", role: constraint, effect: 把规范校验放进 cobweb_write / cobweb_check，而不是只在 skill 里写一段提示词, evidence: 论文先验（摘要级）：仅靠手工提示、不带环境反馈的记忆机制在长程任务中不可靠。本项目：写前校验与 checkWeb 已落在工具里（src/cobweb/web.js）, version: "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e" }, { node: "theory:agent-workflow@sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e/procedures/记忆放置与收益.md", role: framing, effect: 采用每轮只注入入口+标题地图、正文按需检索的分工，而不是整份注入, evidence: 论文先验（摘要级）：编排者记忆用于高层规划/委派，细粒度检索留给更小的 agent。未给出 200 token 数值；该数值来自本项目的注入预算取舍与 recall 测试, version: "sha256:a60d9aa5b6988199126a19cfb880577a192139b3d0d93742df823d3bf291ed9e" } ]
anchors: [ { id: a1, at: "src/cobweb/recall.js#buildRecallText", kind: method, note: 每轮地图入口：只注入入口 + 概念标题，默认上限 200 token }, { id: a2, at: "index.js#cobweb:map", kind: snippet, note: "系统提示词段 cobweb:map（order 880）接 buildRecallText / buildBootstrapText" }, { id: a3, at: "src/cobweb/tools.js#cobweb_find", kind: tool, note: 按需求词或 ref 取命中卡片；正文用 cobweb_show 按切片读 }, { id: a4, at: "src/hint.js#buildSubagentHint", kind: function, note: 子 agent 定向提示：BM25 选最相关包与切入，命中时替换全局库地图 } ]
---

**选项**：① 把整份项目知识网/知识库塞进上下文；② 完全不注入，等模型自己想起来翻；③ 每轮注入入口 + 概念标题，正文按需读。**决定选 ③**，并配 3 个工具（`cobweb_find` / `cobweb_write` / `cobweb_check`）与一个 skill（0.3 起为 4 个工具，见 [2026-12-19-tool-set](2026-12-19-tool-set.md)）。

**做法**：`cobweb:map` 只注入 `<cobweb>/index.md` 入口与“标题[类型]”列表，默认上限 `cobwebTokens = 200`（`readConfig` 限 60–2000），不带正文；没有 `cobweb/index.md` 但有 `.git` / `package.json` / `README.md` 等项目标记时只给一句建网提示，普通目录 0 token；关闭 `cobwebRecall` 即 0 token。模型按需求词对上标题后，再用 `cobweb_find` 或读文件打开正文。子 agent 用 `src/hint.js` 做定向提示（现有 BM25 选最相关的包与三条切入），命中时替换全局库地图。

**为什么把检查做成工具**：只写一段提示词要求“按规范写”没有环境反馈。`cobweb_write` 在写前校验类型/必填字段/`paths`/`refs`/正文链接并重建索引日志，`cobweb_check` 给出结构问题与空类，`lintDir` 兜底；规范同时写进唯一 skill `cobweb`。

**库内依据（论文先验，不是本项目实测）**：`agent-workflow/procedures/记忆放置与收益.md` 说编排者记忆用于高层规划/委派、细粒度子任务检索留给更小的 agent——支持“高层地图 + 按需检索”的分工；`agent-workflow/constraints/手工提示记忆机制不可靠.md` 说仅靠手工提示、不带环境反馈的记忆机制在长程任务中不可靠——支持把校验放进工具而不是只靠提示词。两条都是论文档案，不是本项目量的数字；具体 200 token/标题裁剪来自本项目对每轮注入成本的预算取舍与 recall 测试。

## 相关

* [项目知识网模块（src/cobweb）](../elements/cobweb-module.md)
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](../interfaces/model-tools.md)
* [dsh-cobweb 项目知识网](../overview.md)
