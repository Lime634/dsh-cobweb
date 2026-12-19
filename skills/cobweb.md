---
name: cobweb
description: 维护项目时先读：项目自己的 cobweb/ 知识网（概览、架构、元素、接口、做法、约束、决定），以及 OKF 概念与 Decision/影响/依据的读写硬规则；改工程前后用 cobweb_find / cobweb_show / cobweb_write / cobweb_check 读、写、查它，需要别处的案例或知识包时查本地知识库。
license: MIT
metadata:
  version: "0.3.1"
  publisher: dsh-cobweb
---

# 项目知识网（cobweb）

一个项目应该像一份知识库一样被读：`<项目根>/cobweb/` 是这个项目的自述，Agent 和人读它就能维护它。
**先有 project，再找案例和知识包**：从项目自己的需要出发；需要“别人怎么做过”的选项时，才去查本地知识库。
**当前是 4 个工具**：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`。旧的“3 个工具”记录是历史（`cobweb/decisions/cobweb-recall-and-tools.md` 是相邻问题、不同 `question_key`；以当前 4 工具为准）；`cobweb_link` 第一版不做。
每轮可能注入一段约 200 token 的项目地图（入口 + 概念标题）。看到和本次需求对得上的词，就用 `cobweb_show` 按切片打开；别把整份知识网一次读进上下文。

## 位置与边界

- `<项目根>/cobweb/`：OKF v0.3 的扩展。根 `index.md` 的 frontmatter 有 `okf_version: "0.3"`（必须带引号）、`cobweb_version`、`title`、`description`。
- `cobweb/basis.json`：项目身份与依据 pin（`project_id: p-<uuid>`、`theory[]`、`cases[]`、`public`）。**不是概念、不手改**；写一次概念、`/cobweb project init` 或 `_write` 会自动建/并入（只增、补空、不删，不自动改旧 pin）。
- `overlay`（个人推断/笔记/关联/置顶）在用户状态目录，不在项目里；只有面板 / `/cobweb link|note|pin|unpin` 写，`cobweb_write` 不写。`activity` 只记“谁查过什么”，不是影响证据。
- 一条概念 = 一个 `.md`，frontmatter 必有 `type` / `title` / `description`，另有：
  - `status`：`draft` / `stable` / `deprecated`。工具新建默认 `draft`；`deprecated` 必须有 `superseded_by`；`superseded_by` 只在 `deprecated` 时接受。
  - `generated`：`{ by: dsh-cobweb/<版本>, at: RFC3339 }`，每次写入由工具刷新（不是决定时间）。
  - `verified`：只记**别人**给的确认（`human:<id>` 或 `ai:<id>` + 证据）；工具绝不自己写。
  - `sources`：OKF source 列表（每条给 `id` 与 `resource`）；正文脚注 `[^id]` 引到具体那句。
  - `paths`：项目根相对路径，必须真实存在且不能逃出项目根；`Element` 必填。
  - `refs`：依据/导航（cites，不是影响）：库内包路径 `<pack>/<rel>`、`theory:` / `case:` / `project:` 节点或锚点、公开 URL。
  - `anchors`：`[{ id: a1…连续, at: 路径[#Lx-Ly|#符号|#标题], kind, note?, from?, implements? }]`；`at` 基准 = 项目根；`implements` 只限项目锚点。
  - `tags`、`body`（唯一可多行的字段）。
- 目录习惯（不强制）：`overview.md`、`architecture.md`、`elements/`、`interfaces/`、`procedures/`、`constraints/`、`decisions/`；新决定建议 `decisions/<写入日>-<slug>.md`（文件日期 ≠ `decided_at`）。
- `index.md`、`log.md` 由工具维护，不要手改；日志 `## YYYY-MM-DD` 最新在上。`cobweb/` 里的 `assets/` 放图片、原件等非概念资产。
- 概念之间用 `## 相关` 互引（每条 1–3 个相对链接）；`/cobweb viz cobweb` 会据此连线，只链真实存在的概念。正文相对链接必须能点开。

## 七类概念，回答七个问题

| 类型 | 回答的问题 |
|---|---|
| `Overview` | 这是什么、给谁用、边界在哪 |
| `Architecture` | 分成哪几块、怎么连、数据怎么流 |
| `Element` | 入口、关键文件/模块、关键符号在哪；`paths` 必填且指到真实文件 |
| `Interface` | 对外契约：API / CLI / 文件格式 / 环境变量 / 外部依赖 |
| `Procedure` | 怎么跑、构建、测试、发布，以及“改一个典型功能”的步骤 |
| `Constraint` | 不能破的不变量、危险区、已知的坑 |
| `Decision` | 为什么这样做、放弃了什么；当时的影响写 `influences`，依据写 `refs` |

README、CHANGELOG、代码不是要整篇抄进来：它们是来源。概念只写 Agent 需要的地图与判断，用 `paths` 指回去。哪类空着，`cobweb_check` 会列出来（`gaps`），按项目实际补，不必为凑类型编内容。

## 什么时候做

- **开始维护一个项目（leader agent）**：先读 `cobweb/index.md`；没有知识网，或它已经跟不上项目，就先读 README、CHANGELOG、入口和关键路径、接口、实现与架构，把七类里缺的补上、已有的改到对（评估由你自己读项目完成，插件不替你总结对话）。
- **任何修改前**：用 `cobweb_find`（或直接读 `cobweb/index.md`）找和这次要动的词相关的概念；有案例/理论先例时再翻库。
- **任何修改后**：行为、接口、约束、决定变了，就在**同一次改动**里用 `cobweb_write` 更新对应概念；新决定写新文件，旧结论不再成立就 `deprecated` + `superseded_by`，把仍然成立的部分留好。
- 只写现在成立的；不把“打算/计划”写成事实，不把库里的论文结论写成本项目实测。

## 四个工具

- `cobweb_find({ query, scope, top, family, question_key, kind, include_inferred, root })`：词面检索，只给命中卡片（标题、ref、read、信任层、版本、命中方式），不返正文。`scope`：`all`（默认，项目+案例+理论）/`project`/`case`/`theory`（一一版别名 `library`=case+theory、`both`=all）。`family` / `question_key` / `kind` 是 AND 收窄（缺该字段的桶不返回）。`query` 是合法节点/锚点/`read` 时先精确解析；**空 query 只在有收窄时列清单**，否则 `E_EMPTY_QUERY`。`top` 每桶默认 10、上限 30；`totals`/`truncated` 说明截断，用过滤收窄，没有翻页。案例按决定/锚点分条（`case:<id>#d1` 等），不折叠成整篇。
- `cobweb_show({ ref, section, max_chars, include_inferred, root })`：按切片打开一个节点/锚点。`ref` 用 find 的 `ref` 或 `read`（`project:<pid>[/<rel>[#aN]]`、`theory:<pack>@<digest>/<rel>`、`case:<id>[#dN|#aN]`、`cobweb/<rel>`）。`section`：项目概念/理论用标题或 `L<a>-L<b>`；案例只给 `overview`（默认）/`failures`/`checks`。`max_chars` 默认 2000（200–8000），截断会标明。案例只给概览/决定/锚点，不返整篇；理论旧 digest 显示当前正文并注明“依据包版本已变（旧决定保留当时版本）”。`edges` 只含声明证据边（`influences`/`implements`/`superseded_by`）；`inferred` 只在 `include_inferred:true` 时读 overlay。
- `cobweb_write({ path, … })`：新建/更新/移除**项目**概念（不写案例/理论），校验后事务落盘并重建索引/日志/并入 basis。新建必填 `type`/`title`/`description`；更新时**省略的字段保留原值**、`[]` 清空、`null` 不接受；`body` 可多行。`remove:true` 只接受 `path/root/if_match`，且 **Decision 不能 remove**。`if_match` 传当前 `generated.at` 或 `sha256:<hex>`：不符 `E_CONFLICT` 且零落盘，**不自动重试**——重读后带新 `if_match` 重写。`E_LOCKED` 表示另一个进程在写，重试即可；校验 FAIL 零落盘、WARN 随结果返回（`W_ANCHOR_FRAGMENT_NOT_FOUND`、`W_THEORY_VERSION_STALE`、`W_REF_MISSING`、`W_ALT_NO_EVIDENCE`、`W_DECISION_CHANGED` 等）。
- `cobweb_check({ root, scope })`：只报结构问题。`scope: project`（默认，概念/锚点/Decision/refs/influences/basis 对账）、`case`（案例侧，旧案例 WARN 只在这里与 `all`）、`all` 合并去重；`data_readiness` 三 scope 都全量。`ok` 只表示**本 scope 无 FAIL**，不表示内容正确、更不是验收结论；`W_*` 不改 `ok`。写后 `cobweb_write` 已自动回报 project 范围的 `issues`/`warnings`，不必每次另跑 `check`。
- 读正文可以直接读 `cobweb/<rel>` 文件，或用 `cobweb_show` 按切片读（省上下文）；**写只能经 `cobweb_write` 或 `/cobweb` 命令**，不要手改 frontmatter/索引/日志。第一次建网可先 `/cobweb project init`（写 `basis.json` + 空索引），之后写概念会自动并入依据。`/cobweb case list|check` 看案例、`/cobweb project status` 看当前项目、`/cobweb lib list` 看库；`/blueprint` 只剩 `lint`。
- 别名（只保留一版，会提示迁移）：`scribe_ask` ≈ `cobweb_find({ scope: "library" })`（默认 top 20）；`scribe_show` ≈ `cobweb_show`（兼容旧 `{slug, file}`；`{slug}` 包摘要已不支持）。新代码用 4 个正名工具。

## 决定当时写

- **Decision 必填 `question_key` / `choice` / `why`**：`question_key` 是 2–4 段小写点分（如 `panel.current_state`），同 key 才并排；`choice` 是选了什么；`why` 是决定当时的理由（不写事后合理化）。旧决策首次用 `cobweb_write` 更新时须补齐三者（`E_DECISION_REQUIRED`）。
- `options` 可选；写了就 ≥2、非空、互异，且 `choice ∈ options`。`influences` 是唯一影响证据：`[{ node, role, effect, evidence, counterfactual?, version?, title? }]`；`node` 是 `theory:`/`case:`/`project:` 节点或锚点（不写 URL/包路径）。五种 role：`decisive`（没有它就会选另一个，必须 `counterfactual`+`evidence`）、`constraint`（限定可行域）、`option`（被采用或认真考虑过的候选）、`framing`（看问题的框架，未排除其他选项）、`post_hoc`（决定后引用作解释，不声称因果）。`effect`/`evidence` 所有 role 必填；`version` 可省（工具自动钉），写了须等于当前版本（`E_INFLUENCE_VERSION`）。没写影响就不写，不要拿 `refs` 充数。
- `alternatives`（`[{ option, rejected_because?, when_better?, evidence? }]`）、`outcome`（`{ observed, numbers?, evidence?, at? }`）、`review`（`{ verdict: 成立|不成立|未知, … }`）、`decided_at`（RFC3339）**没记录就留空**：不自动补、不推断、不拿 `generated.at` 或文件名日期冒充；`when_better` 没有 `evidence` 只 `W_ALT_NO_EVIDENCE`，`review.verdict≠未知` 没有 `outcome` 只 `W_REVIEW_NO_OUTCOME`。
- **`refs` ≠ `influences`**：`refs` 是引用了什么（cites/导航，写不写都不算“影响”）；`influences` 是决定当时它改变了什么（adoption）。查阅记录（activity）、overlay 推断都不进声明影响、不进 basis。
- **Decision append-only**：不能 `remove`、不能改 type（`E_DECISION_REMOVE`）。改已有的 `question_key`/`choice`/`options`/`decided_at` 会成功但返回 `W_DECISION_CHANGED`；正确做法是新建一个决定文件，再把旧文件写 `status: deprecated` + `superseded_by: /decisions/<新文件>.md`（先建新文件、再改旧文件），`decided_at` 不自动改。
- 只写现在成立的。不要把“打算 / 计划”写成事实；不要把库里的论文结论写成本项目的实测。

## 依据与可携带

- `basis` 自动并入：声明 `influences` + 所有概念 `refs` + 锚点 `implements`（只增/补空/不删；`project:` 与 URL 不进）。`basis.json` 缺失只 `W_BASIS_MISSING`（写一次或 `/cobweb project init`），损坏 `E_BASIS_*` 阻断写。
- `refs` 写 strict / 查 lenient：URL 永远收（不抓）；包路径 `<pack>/<rel>` 已装须存在（缺 `E_REF_MISSING`），未装只 `W_REF_MISSING`（可携带）；`theory:` 同 digest 缺 rel/类型为 Case/Blueprint 写 `E_REF_MISSING`、异 digest 允许 + `W_THEORY_VERSION_STALE`；`case:`/`project:` 写时必须可解析（否则 `E_REF_MISSING`）。
- `influences` 写 strict：已知目标缺节点/锚点 `E_INFLUENCE_TARGET`，未知 case/project 须有 `title`（或 `version`）否则 `E_INFLUENCE_UNPINNED` + `W_INFLUENCE_UNRESOLVED`；`theory:` 包缺只 `W_INFLUENCE_UNRESOLVED`；未注册 project 只 `W_PROJECT_UNREGISTERED`+`W_INFLUENCE_UNRESOLVED`；旧 digest 允许 + `W_THEORY_VERSION_STALE`。
- 案例与理论**只读**：`cobweb_write` 不写它们；案例只给概览/决定/锚点切片（`#dN` 决定、`#aN` 锚点；旧案例的 `question_key`/`options`/`alternatives`/`influences` 可能来自 sidecar 推断，标 `inferred:true`，永不计入声明/`roles`/证据/basis；没记录的字段看 `unrecorded`）。理论旧 digest 不做版本迁移，只在 `show`/`check` 提示“依据包版本已变（旧决定保留当时版本）”。

## 并发、锁与冲突

- 写前先读（`cobweb_find`/`cobweb_show`）；`cobweb_write` 在项目锁内读回→合并→校验→预计算→落盘→basis→post-check，失败回滚，**不半写**；`E_COMMIT` 表示已回滚到写前，`E_COMMIT_PARTIAL` 由 `cobweb_check` 或下次写自愈。
- 并发热点（同一文件可能被两个会话改）带 `if_match`（当前 `generated.at` 或 `sha256:<hex>`）；`E_CONFLICT` 后**重读再写**，不自动重试、不静默覆盖；新文件带 `if_match` 一律冲突。
- 锁序固定：项目/案例锁 → 状态锁；`find`/`show`/`check` 不取锁。`E_LOCKED` 不丢写，重试即可；只读检查撞上进行中的写可能瞬态报 `E_INDEX_STALE`/`E_LOG_STALE`，重跑即可，不据此判损坏。
- 写入被拒（`E_*`）时先修再写，不要绕过工具直接改 frontmatter/索引/日志。

## 查阅 ≠ 影响

- `activity` 只记查阅（`find`/`open`/`search`，分 `tool`/`panel`/`command`）；“被查过”不等于“被采纳”。采纳只看声明 `influences`。
- 个人推断、笔记、跨对象关联、置顶走 overlay（面板或 `/cobweb link|note|pin|unpin`），不改项目/证据/basis；共享的推断要写成正常的 `Procedure`/`Constraint`/`Decision`，不建 `Analysis` 或平行目录。

## 从知识库读

本地知识库在 `~/okf-lib/packs/`（只有这里被扫；弃用的在 `disabled/`）。用 `cobweb_find({ scope: "case"|"theory" })` 或 `/cobweb ask "主题"` 翻库，再用 `cobweb_show({ ref })` 读切片：

1. 先读相关包的 `index.md`，再打开真正相关的概念；挑 1–3 条读正文，`procedures/…` 优先；案例先看概览/决定，再按 `#aN` 看锚点切片。
2. 说清用了哪几条、各自什么状态：`human-reviewed` / `machine-confirmed` / `unverified`，以及 `draft` / `deprecated` / `stale`。
3. 看 `prior` / `sources`：`prior: paper` 的条目多是模型先验，只能当引用档案，**不等于本项目的实测**；真正改变结论的是 `human:` 确认或本项目测出来的数字。
4. 用了库里的依据，把**包内路径**或 `theory:` ID 写进 `refs`（是当依据还是影响，按上节分清：影响写 `influences` + role）；正文说清借了什么、改了什么，让没有这个库的读者也读得懂。库里没有就直说“库里没有”，别编路径。
5. 库没参与决策，就别假装它参与了；写回新条目前先确认库里没有，只写“库内无关、来自本轮工程推导”的那部分。

## OKF 硬规则

1. **有源才写。** 没出处的数字、URL、负责人、日期，宁可不写；没有就写缺口。
2. **记出处。** 外部依据进 `sources`（每条给 `id` 与 `resource`，`resource` 用公开 URL 或库内概念路径），正文脚注 `[^id]` 必须等于某个 source 的 `id`；项目内依据写 `paths`。
3. **老实署名。** `generated.by` 由工具写成 `dsh-cobweb/<版本>`，`generated.at` 是本次写入时间；不要手改成别的工具或冒充人。
4. **不给自己发确认。** `verified` 只记别人给的确认；人确认写 `human:<id>`，必须是那个人真的确认过并给了 id；没有 id 就不写，并说出来。工具不写 `verified`，也不允许 `generated.by` 与 `verified.by` 相同（自证）。
5. **stable 要有人确认撑着。** 没有 `human:` verified 的 `stable` 概念被工具更新时会回到 `draft`。`draft` 就是正常状态，不需要为“看起来完成”而升 `stable`。
6. **更新时保留不属于你的东西。** 未知字段、`verified` 历史、`sources`、别人写的正文原样留着；工具按“先从磁盘读回、再合并本次给的字段”来做。
7. **计算照抄，不要重写。** 有被批准的查询/口径就原样引用并指向它；没有就只写定义，说清缺口。
8. **只链真实存在的对象。** `paths` 是项目根相对路径；`refs` 是库内 `<pack>/<路径>.md`、node ID 或公开 URL；正文相对链接相对本文件写，且不能逃出项目根；`anchors.at` 指向真实文件/符号/行段，找不到符号只 WARN 不编造。

## 不做

- 不总结对话、不记录聊天、不产生训练集。记忆是项目知识网，不是聊天记录（对话摘要已移除）。
- **不设计验收、不提交验收报告**：没有验收门、签字、报告、项目流程。结构问题用 `cobweb_check`/`cobweb_write` 顺手看出来；“每个 agent 改一个字符串就交一堆报告”是荒谬的。
- 不把库里的先验当成本项目的结论；不把工具的结构检查当成内容正确；不用 `cobweb_check` 全绿当效果证明（`ok` 只表示无结构 FAIL）。
- 不写案例/理论、不自动调模型、不编造出处、不改 `basis.json`/索引/日志；`cobweb_link` 不做（关联走 overlay 的 `link` 命令/面板）。
- 不执行项目代码、不接 CI。cobweb 的四个工具本身不调用模型；插件里的 `/cobweb ingest` 仍会用模型批量总结论文/案例，那是沉淀知识库的另一条入口，与维护项目知识网无关。
