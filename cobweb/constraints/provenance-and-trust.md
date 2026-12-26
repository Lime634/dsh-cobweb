---
type: Constraint
title: 出处、署名与确认的不变量
description: 知识库与项目知识网共用的信任规则：有源、逐字引用、机器只写 draft、人确认、不自证、保留历史、依据 pin 与 tierOf；Decision 由 agent 自己拥有、版本自动钉边界与工具只校形状。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:23:41.043Z" }
tags: [ constraint, provenance, trust ]
paths: [ src/apply.js, src/portable.js, src/quotes.js, src/lint.js, src/cobweb/web.js, src/cobweb/tools.js, src/cobweb/basis.js, src/cobweb/cases.js, src/cobweb/readiness.js, src/cobweb/overlay.js, src/cobweb/case-verify.js, src/cobweb/search.js, src/cobweb/recall.js, test/core-hardening.test.js, test/lock.test.js ]
---

这些规则在代码里，不靠提示词自觉：

1. **有源才写。** 入库的每条断言要带逐字引用（`quoteInSource` 子串匹配，拒绝省略号拼接），并经覆盖/自足/价值检查；出处只能是公开 URL、包内真实文件、`human:<id>`（或用户本人的 `conversation transcript`）。`chat` / `instruction` / `aside` 不进包。
2. **机器只写 draft。** `applyOps` 落盘时固定 `status: draft`、`generated: { by: PRODUCER, at }`，并删掉 `verified`；`/cobweb verify` 才由人追加 `human:<userName>` 并把 `draft` 转 `stable`。案例侧 `/cobweb case verify` 由人追加 `human:<id>` verified 并 `draft → stable`（不刷新 `generated`），同样不是机器自证。
3. **机器不能自证。** `lint` 判 `generated.by === verified.by` 为 `E_TRUST_SELF_VERIFIED`；机器生成且无 `human:` verified 时 `status` 只能是 `draft` / `deprecated`（`E_TRUST_STATUS`）。`cobweb_write` 从不写 `verified`，也拒绝自证条目。`cobweb_write` 的 `generated.by` 是 `dsh-cobweb/0.3.1`。
4. **保留不属于你的东西。** `cobweb_write` 更新时以磁盘当前概念为底合并：省略的字段、`verified` 历史、`sources`、未知字段与正文原样保留；`generated.by/at` 每次刷新；`status` 缺省写 `draft`。**`stable` 与 `tierOf` 同一把尺**：只有 `human:` verified 且 `verified.at >= generated.at` 才撑得住；旧 `verified`（早于本次 `generated.at`）不能让 agent 改写后的 `stable` 继续 stable，写时回到 `draft`。
5. **先读回再写，冲突不覆盖。** 写入校验与合并都基于磁盘当前状态（而非调用方旧状态）；索引与日志按当前磁盘重建；并发热点用 `if_match`（当前 `generated.at` 或 `sha256:<hex>`），不符 `E_CONFLICT` 且零落盘、不自动重试；`WARN` 只返不抛，FAIL 零落盘。写前还有严格 YAML 往返（`E_YAML_ROUNDTRIP`，不能无损读回的值不写）；锁键按目录 `realpath` 归一（符号链接别名共用一把锁），过期锁接管走 takeover 门 + tombstone + nonce 校验；`project init` 与 `cobweb_write` 同锁。
6. **出处要能交付。** `portable.js` 把“仓库路径、文档名”判为不可交付；`lint deliver` 因包外来源/本机路径/会话 id 泄漏/自足/变更史判 FAIL；`lint local` 允许出处留在本机，但机器无 `sources` 时给 `W_NO_SOURCE` 警告。
7. **先验只是档案。** `prior: paper` / `prior: likely` 的论文条目是模型先验，不是本项目实测；写进 `Decision` 时要注明“论文先验（摘要级）”，真正改变结论的是实测或 `human:` 确认。
8. **依据是 pin，不是自动追随。** `cobweb/basis.json` 只增/补空/不删；旧决定保留旧 digest（`W_THEORY_VERSION_STALE`），不自动改；`W_BASIS_STALE` 按引用里记录的版本对账；`basis` 自动来源 = 声明 `influences` + 所有概念 `refs` + 锚点 `implements`（`project:` 与 URL 不进）；`git`/`derived_from` 当前恒 null，不写公开 URL。`influences[].version` 可省：写时对 `theory`/`case`/外部 `project` 按解析到的当前版本自动钉住（`theory` digest、`case` 快照/`casefile` 版本、外部项目 `cobweb:` 版本）；**当前项目自身的 `project:` 影响不自动钉、留空**——写这条 Decision 本身会改变 `projectStateDigest`，钉进去会立刻自指成 stale；已写 `version` 不改，显式写了须等于当前版本（`E_INFLUENCE_VERSION`）。
9. **信任只由 `tierOf` 计算，推断/查阅不进证据。** 不读索引文字（`W_INDEX_TRUST_STALE` 是索引过期）；旧 12 案例 10 human / 2 unverified（VB6、Maria），新试点 `c-96d41f5cc9` 是 `draft` → unverified；旧案例 sidecar 推断（`inferred:true`）与 overlay 永不进 `declared`/`roles`/证据/basis；`activity` 只记查阅，不是采纳（采纳只看 `influences`）；直接读文件不在日志里。
10. **工具只校形状，不校真假。** `decisive` 只要求 `counterfactual`/`evidence` 字段非空，`outcome.observed` 也只要求非空；编造的反事实、占位文本或没有观测的“有效”仍能通过写入。2026-12-19 的网络组沙箱实测：占位 counterfactual + `decisive` 可写，单补 `outcome:{observed:"有效"}` 可写（主副本上直接转 `decisive` 被 `E_DECISIVE_NO_COUNTERFACTUAL` 拒绝、零落盘）。所以字段存在≠事实成立；面板/agent 仍要看原始证据（锚点、引用、数字），人仍需自己判断；这不是验收门，工具也不能替代判断。
11. **Decision 由 agent 自己拥有（2026-12-23 定稿）。** `question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等可原地修订；Decision 可删除、可改类型（改成其它类型时未显式传入的决定专属字段自动去掉）；`deprecated` 可改回（未显式传 `superseded_by` 时自动清掉）；字段级变化记 `log.md`；`outcome`/`review` 只是可选的事后记录，不设复盘/验收流程。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**——不把用户要求/原话写进 `Constraint`/`Decision`/`why`/`influences`/`refs`；决定可以由项目证据、前三代工程教训与库内先验支撑。

## 相关

* [文档入库与确定性落盘](../elements/ingest-and-apply.md)
* [本地知识库布局与信任层](../interfaces/library-layout.md)
* [维护项目知识网的工作流](../procedures/cobweb-workflow.md)
