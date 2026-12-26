---
type: Interface
title: 注册给模型的工具（4 个 cobweb_* + 2 别名）
description: 当前注册的 4 个正名工具与一版别名、find 的 path/at 与 status、Decision 可修订/删除/改类型、版本钉/锁/事务/错误码摘要。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T20:23:42.119Z" }
tags: [ interface, tools ]
paths: [ src/cobweb/tools.js, src/cobweb/read.js, src/cobweb/web.js, src/cobweb/search.js, src/cobweb/overlay.js, index.js, skills/cobweb.md, test/cobweb-tools.test.js, test/cobweb-aliases.test.js, test/glue.test.js, src/lock.js, src/cobweb/recall.js, test/core-hardening.test.js, test/retrieval-memory-hardening.test.js ]
---

工具形状统一：`{ name, description, parameters, output: { schema, render }, execute(args, exec) }`；`parameters.additionalProperties: false`；`output.render` 把结果对象 JSON 成 text。`index.js` 给每个工具追加可选 `library` 参数（多库时用库 id；不传用当前库），并包一层 `withLibrary`。`cobweb_write` 的 `execute` 是 async（锁+事务）；`cobweb_find`/`cobweb_show` 会 await 会话绑定；`cobweb_check` 同步。

## 当前注册（4 个正名 + 2 别名）

| 工具 | 作用 |
|---|---|
| `cobweb_find` | 词面检索：项目概念 + 案例决定/锚点 + 理论；只给命中卡片（标题、`ref`/`read`、`status`、信任、版本、命中方式、匹配的 `paths`/`anchors`），不返正文；`scope` 默认 `all`，别名 `library`=case+theory、`both`=all；`family`/`question_key`/`kind`/`path`/`at` 收窄（`path`/`at` 只过滤 project 桶：`path` 匹配概念 `paths` 与锚点 `at` 的路径部分，`at` 匹配锚点完整 `at` 或路径前缀；前导 `./` 归一、目录边界前缀）；`top` 每桶 1–30（默认 10）；空 query 只在有收窄时列清单，否则 `E_EMPTY_QUERY`；合法 ref 先精确解析，语法错回退词面并 note，合法但不存在只 note 不回退；`deprecated` 不隐藏、卡片带 `status`（缺则 null）。记 `find` activity。 |
| `cobweb_show` | 按切片打开节点/锚点：项目概念/锚点、案例概览/决定/锚点（不返整篇）、理论条目；`section` 支持标题或 `L<a>-L<b>`；`max_chars` 默认 2000（200–8000）；`include_inferred` 才读 overlay；理论旧 digest 显示当前正文 + 版本提示。记 `open` activity。 |
| `cobweb_write` | 新建/更新/移除项目概念；校验类型/必填/`paths`/`refs`/`anchors`/Decision/影响；`if_match` 冲突检测；事务落盘；自动并入 `basis`；重建索引/日志；返回写后 project check。`remove:true` 只接受 `path/root/if_match/library`，**Decision 也可删**。**Decision 可由 agent 原地修订、删除或改类型**：`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等可随时改写（日志记字段级变化）；`status` 可从 `deprecated` 改回（未显式传 `superseded_by` 时自动清掉）；`superseded_by` 可改；改成非 Decision 时未显式传入的决定专属字段自动去掉，显式传入仍按 `E_FIELD_NOT_APPLICABLE` 拒绝。写前严格 YAML 往返（`E_YAML_ROUNDTRIP`）。 |
| `cobweb_check` | 只读结构/一致性体检：`scope` 默认 `project`（概念/锚点/Decision/refs/influences/basis 对账）、`case`（案例侧）、`all` 合并；`data_readiness` 三 scope 全量；`ok` 只表示本 scope 无 FAIL。不写任何文件。 |

**别名（一版，会提示迁移）**：`scribe_ask` ≈ `cobweb_find({scope:"library"})`（默认 top 20、夹 30，返回同形，`notes` 提示改用 `cobweb_find`）；`scribe_show` ≈ `cobweb_show`（`{ref}` 直通；旧 `{slug,file}`：`cases/<x>.md`→旧案例、其余→理论；`{slug}` 包摘要不再支持 → `E_ARGS` 指向 `cobweb_find({scope:"theory",family})`/`/cobweb case list`/`/cobweb lib list`）。`cobweb_link` **第一版不做**（推断/个人边走面板 `/okf/net/overlay` 与 `/cobweb link|note|pin|unpin`；见 `decisions/2026-12-19-tool-set.md`）。案例人工确认 `/cobweb case verify` 是命令、不是模型工具（见 `commands-and-config.md`）。

## 退役 / 保留 / 未做

| 旧工具 | 现状 |
|---|---|
| `scribe_list` / `scribe_lint` / `scribe_case` / `scribe_build` / `scribe_fill` | 退役；替代：`cobweb_find` 空 query 列清单 / `/cobweb lib list` / `/cobweb case list|check` / `/cobweb lint` / `cobweb_check`；蓝图只读保留，`/blueprint` 只留 `lint` |
| 已退役 6 个（`scribe_verify`/`check`/`confirm`/`plan`/`project`/`report`） | 不恢复；实现仍保留在 `src/tools/{read-tools,write-tools}.js`（与 ask/list/show/lint/case/build/fill 一起），但**不再导入/注册**（`index.js` 只从 `src/cobweb/tools.js` 取 4+2） |
| `cobweb_link` | 未做（第一版不做；等有证据表明高频需要再加） |
| `tools/pre-execute` 钩子 | 已移除；`src/tools/policy.js` 的 `WRITE_TOOLS`/`preExecuteDecision` 不再接线；`cobweb_*` 不弹窗，校验+锁+日志+事务替代 |
| `/cobweb case freeze|add|verify` | 已实现（`src/cobweb/freeze.js`、`src/cobweb/case-verify.js`）：`freeze` 复制快照到 `<lib>/cases/<id>/`（锚点/sources 改写、`.md` 防误判改名、指纹、index；`--linked` 需草稿自带非 local source；拒绝符号链接源）；`add` 只登记外部新式案例到用户级 `cases.json`；`verify` 人确认库内新式案例（追加 human verified、`draft→stable`、写案例 log；旧式/外部只读）；`/blueprint build|fill|case` 报错指向 `/cobweb case …`/只读蓝图 |

## refs / influences / implements 规则

- `refs` 是 cites/导航，**不等于影响**；可写：legacy 包路径 `<pack>/<rel>`、URL、node/anchor-ref（`theory:<pack>@<digest>/<rel>`、`case:<id>[#dN|#aN]`、`project:<pid>[/<rel>[#aN]]`）；写 strict（已装包须存在、已知 case/project 须可解析），查 lenient（未装包/未知 case 只 `W_REF_MISSING`）。`artifact:`/`decision:` 等非法 scheme → `E_NODE_ID`。
- `influences` 是唯一影响证据：`node` 只收 node ID（`theory:`/`case:`/`project:`，不收 URL/legacy 包路径）；`role ∈ {decisive, constraint, option, framing, post_hoc}`；`effect`/`evidence` 必填、单行；`decisive` 另需 `counterfactual`；`version` 可省：`theory`/`case`/外部 `project` 按解析到的当前版本自动钉住；**当前项目自身的 `project:` 影响不自动钉、留空**（写这条 Decision 会改变项目摘要，钉了立刻 stale）；显式写了须等于当前版本（`E_INFLUENCE_VERSION`）；`refs` 不自动转 `influences`。
- `implements` 只允许出现在**项目概念锚点**，目标：`case:<id>#aN|#dN`、`project:<pid>/<rel>#aN`、`theory:<pack>@<digest>/<rel>`；裸 `case:`/`project:` 缺锚点 → `E_NODE_ID`。
- `basis` 自动并入来源 = 声明 `influences` + 所有概念 `refs` + 锚点 `implements`（只增/补空/不删；`project:` 与 URL 不进）。

## 写事务、锁与冲突

- `cobweb_write` 在 `withBundleLock(webDir)` 内：读回磁盘当前概念 → 合并（省略保留、`[]` 清空、`null` 拒绝）→ `influences` 缺失 `version` 自动钉（`theory`/`case`/外部 `project`；自身 `project:` 留空）→ 刷新 `generated`/判 `status`（`stable` 仅当 `tierOf === 'human-reviewed'`，否则回 `draft`；`deprecated` 可改回）→ 结构化字段单行检查（`E_YAML_UNSAFE`）→ 序列化 → 严格 parse-back（`E_YAML_ROUNDTRIP`，零落盘）→ 写模式 strict 校验（FAIL 抛、WARN 收集）→ `if_match` 比较 → 预计算概念/索引/日志（更新记字段级变化）→ 批量落盘（概念→索引→日志→basis；失败按旧内容回滚；回滚失败 `E_COMMIT_PARTIAL`）→ post-check → best-effort 绑会话+默认项目（`bindProject`；失败只 `notes`，不改写结果）。
- `if_match` 接受现有文件 `generated.at` 或 `sha256:<64hex>`；不符 `E_CONFLICT` 且零落盘，**不自动重试**；新文件带 `if_match` 一律冲突。`E_LOCKED` 表示另一进程持锁，重试。`find`/`show`/`check` 不取锁。
- **Decision 由 agent 自己拥有**：可原地修订、删除、改类型（`remove:true` 也适用；改类型时旧的决定专属字段未显式传入会自动去掉）；`question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` 等可改写，日志记字段级变化；`deprecated` 可改回（未显式传 `superseded_by` 时自动清掉）；`superseded_by` 可改；`decided_at` 不自动改。新建决定 + 旧文件 `deprecated` + `superseded_by` 仍可用，但不是唯一做法。**项目记忆只记 agent 自己的判断与产物；用户消息只作任务上下文，不是项目来源**（不要把用户要求/原话写成 Decision/why/influences）。
- 锁序固定：项目/案例锁 → 状态锁；状态锁内绝不取项目/案例锁。overlay 写用状态锁，按 scope 文件 RMW；`cobweb_write` 持项目锁后调 `bindSession`（状态锁）。锁键按目录 `realpath` 归一（符号链接别名共用一把锁）；过期锁接管走短命 takeover 门 + 唯一 tombstone + nonce 校验，两个写者不会同时认为持锁（`test/lock.test.js`）；`/cobweb project init` 也在同一把项目写锁内。

## 错误/警告摘要（当前工具面）

| 码 | 级别 | 触发 |
|---|---|---|
| `E_ARGS` | FAIL | 未知/非法参数、scope/kind/question_key/if_match 冲突、`remove` 带多余字段、传 `verified`/`generated`/`at` |
| `E_YAML_UNSAFE` | FAIL | 结构化字段含 `\r`/`\n`/`\0`（body 除外） |
| `E_YAML_ROUNDTRIP` | FAIL | 序列化后严格 parse-back 不能无损读回（number/Date/Map/RegExp/坏键等）；落盘前拒绝、零落盘 |
| `E_CONFLICT` | FAIL | `if_match` 不符；零落盘 |
| `E_LOCKED` | FAIL | 另一进程持锁；不丢写，重试 |
| `E_COMMIT` / `E_COMMIT_PARTIAL` | FAIL | 批量落盘失败且回滚成功 / 回滚也失败 |
| `E_NODE_ID` | FAIL | 节点/锚点语法错、非法 scheme（含 `artifact:`）、`#dN` 挂非 case、`#aN` 挂 theory |
| `E_NOT_FOUND` / `E_ROOT` / `E_EMPTY_QUERY` | FAIL | show/remove 目标不存在 / root 不存在或非目录 / find 空 query 无收窄 |
| `E_DECISION_REQUIRED` | FAIL | 写 Decision 合并后缺 `question_key`/`choice`/`why`（旧决策首次更新须补齐） |
| `E_CHOICE_NOT_IN_OPTIONS` / `E_DECISION_SHAPE` / `E_INFLUENCE_ROLE` | FAIL | 选项/形状/role 非法 |
| `E_DECISIVE_NO_COUNTERFACTUAL` / `E_DECISIVE_NO_EVIDENCE` | FAIL | `decisive` 缺反事实/证据 |
| `E_INFLUENCE_TARGET` / `E_INFLUENCE_UNPINNED` / `E_INFLUENCE_VERSION` | FAIL | 已知目标缺节点/锚点；未知目标无 title/version；version 不符 |
| `E_ANCHOR_TARGET` / `E_ANCHOR_RANGE` / `E_ANCHOR_SHAPE` / `E_ANCHOR_KIND` | FAIL | 锚点目标不存在/越界/形状/kind 非法 |
| `W_ANCHOR_FRAGMENT_NOT_FOUND` / `W_SECTION_NOT_FOUND` | WARN | 标题/符号找不到；section 未找到（回退整篇） |
| `W_DECISION_INCOMPLETE` | WARN | 查：Decision 缺 `question_key`/`choice`/`why`（旧决策兼容；case scope 旧 6 条决定） |
| `W_ALT_NO_EVIDENCE` | WARN | `when_better` 有值但无 evidence |
| `W_REF_MISSING` / `W_INFLUENCE_UNRESOLVED` / `W_INFLUENCE_TARGET` / `W_THEORY_VERSION_STALE` | WARN | 查：未装包/未知 case/未注册 project/旧 digest；旧 pin 保留 |
| `W_BASIS_MISSING` / `W_BASIS_STALE` / `W_PROJECT_UNREGISTERED` | WARN | basis 缺失（写一次或 `project init`）/ 引用未进 basis / 项目目标未注册 |
| `E_BASIS_*` | FAIL | basis 损坏（`E_BASIS_JSON`/`E_BASIS_SCHEMA`/`E_BASIS_SHAPE`）；阻断写、不静默重建 |
| `E_CASE_*` / `E_ANNOTATION_*` / `W_CASE_*` / `W_INDEX_TRUST_STALE` | — | 案例/annotations 侧，见 `case-and-theory.md` |

## 相关

* [cobweb/ 格式与工具契约](cobweb-format.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md)
* [为什么工具从 3 个变成 4 个（加 cobweb_show，不做 cobweb_link）](../decisions/2026-12-19-tool-set.md)
