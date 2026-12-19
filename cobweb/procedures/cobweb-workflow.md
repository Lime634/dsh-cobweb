---
type: Procedure
title: 维护项目知识网的工作流
description: leader 与普通 agent 怎么用 4 个工具读/写/体检项目知识网，决定当时写，案例只读、overlay 边界与锁/冲突。
status: draft
generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T14:26:40.275Z" }
tags: [ procedure, cobweb ]
paths: [ skills/cobweb.md, src/cobweb/tools.js, src/cobweb/web.js, src/cobweb/search.js, src/cobweb/overlay.js, test/cobweb-web.test.js, test/cobweb-tools.test.js ]
---

适用：任何要维护项目知识网（`<项目根>/cobweb/`）的 agent。规范正文在 `skills/cobweb.md`，这里是可执行步骤；当前 4 个工具 `cobweb_find`/`cobweb_show`/`cobweb_write`/`cobweb_check` + 2 别名（`scribe_ask`/`scribe_show`）；旧“3 个工具”记录是历史。

1. **先读入口**：读 `<项目根>/cobweb/index.md`（根索引列根概念与子目录），按需打开相关概念；不要一次把整份知识网读进上下文。没有知识网时，先 `/cobweb project init`（写 `basis.json` + 空索引）或直接写第一条概念（会自动建 basis）。
2. **先项目，再案例/理论**：用 `cobweb_find({query, scope:"project"})` 找和本次要动的词相关的项目概念；需要“别人怎么做过”的案例/做法时再查 `scope:"case"`（按决定/锚点分条）或 `scope:"theory"`，把包内路径或 `theory:` 节点写进 `refs`；需要看正文/切片时用 `cobweb_show({ref, section, max_chars})`（案例只给概览/决定/锚点；理论旧 digest 显示当前正文并注明版本已变）。
3. **决定当时写**：行为/接口/约束/决定变了，就在同一次改动里用 `cobweb_write` 写。新建 Decision 必须 `question_key` + `choice` + `why`；`options` 有就列；`influences` 只写真的用到的 role/effect/evidence（`decisive` 只在“没有它就会选另一个”时写且带 `counterfactual`）；`alternatives`/`outcome`/`review`/`decided_at` 没记录就留空，不拿 `generated.at` 或文件名日期冒充；`refs` 是引用，不抄成 `influences`；`anchors` 用 `a1..aN` 连续、`at` 指项目根相对真实文件/符号/行段。旧决定不再成立时：新建文件 + 旧文件 `status: deprecated` + `superseded_by: /decisions/<新>.md`（先建新、再改旧），不 remove。
4. **写前读回 / 并发**：更新前先读当前概念；并发热点带 `if_match`（当前 `generated.at` 或 `sha256:<hex>`）；`E_CONFLICT` 后重读再写，不自动重试；`E_LOCKED` 重试；`cobweb_write` 在项目锁内做读回→合并→校验→预计算→落盘→basis→索引/日志→post-check，失败回滚、不半写。`find`/`show`/`check` 不取锁。
5. **写后**：`cobweb_write` 已返回写后 project check（`issues`/`warnings`）并重建根/目录索引与追加 `log.md`；不必每次另跑 `cobweb_check`。需要全量/案例侧时：`cobweb_check({scope:"all"})` 或 `/cobweb case check`；结构问题可再用 `lintDir(cobwebDir, {profile:"local"})` 核（项目概念无 `sources` 会有 `W_NO_SOURCE` 警告，正常）。`refs`/`influences` 目标在当前库找不到只记 WARN（项目要能换一台没有同一个库的机器读）。
6. **案例只读 / 个人推断走 overlay**：不写案例/理论（`cobweb_write` 只写项目；`case freeze|add` 已实现）；个人推断、笔记、跨对象关联、置顶用面板或 `/cobweb link|note|pin|unpin` 写 overlay（用户状态目录），不进项目/证据/basis；要共享的推断写成项目里正常概念。查阅（activity）≠ 采纳（`influences`）。
7. **不手改 `index.md` / `log.md` / `basis.json`**：索引是 `expectedIndexes` 的精确输出，日志/依据由工具维护；手改后 `checkWeb` 会报 `E_INDEX_STALE`/`E_LOG_STALE`/`W_BASIS_STALE`，写一次概念即可重建/补齐。`check` 全绿只证明结构与一致，不证明内容对。

本项目自己的 `cobweb/` 就是按这套流程用 `writeConcept` 维护的（`generated.by = dsh-cobweb/0.3.0`，`status = draft`）；`decisions/cobweb-recall-and-tools.md` 保留 0.2.x 的“3 个工具”正文作历史，当前 4 工具见 `decisions/2026-12-19-tool-set.md`（`recall.tool_set`）。

## 相关

* [项目知识网模块（src/cobweb）](../elements/cobweb-module.md)
* [cobweb/ 格式与工具契约](../interfaces/cobweb-format.md)
* [为什么工具从 3 个变成 4 个（加 cobweb_show，不做 cobweb_link）](../decisions/2026-12-19-tool-set.md)
