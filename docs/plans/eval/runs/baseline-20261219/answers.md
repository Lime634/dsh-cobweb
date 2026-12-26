# 基线答题：T01–T12（网络改造前副本，直接读文件）

- **日期**：2026-12-19（Asia/Shanghai）
- **环境**：网络改造前插件副本 `/tmp/baseline-dsh-cobweb-20261219`（`cobweb/` 25 条概念、4 条 Decision；旧 `client.js`、旧文档）；本地知识库 `/home/lime/okf-lib/packs/`（只读）；问题 `/tmp/eval-questions.md`。
- **方法**：直接读文件 + `grep`/`read`；用 `node` 只读运行副本里的 `buildRecallText` 与 `approxTokens` 做量级估算；没有使用 `cobweb_*` / `scribe_*` 工具，没有执行 `/cobweb`，没有联网，没有读当前插件版本、`docs/plans/`、任何评分或期望文件。
- **写入边界**：只写了 `/tmp/baseline-run/` 下的文件；没有改副本、仓库或知识库。
- **没有做/查不到的事**：未运行测试套件（只统计了文件与用例数）；项目知识网里没有 `influences` / `anchors` / `alternatives` / `outcome` / `role` 字段，没有 sidecar，没有 UI 审计产物（`audit/`、`a11y` 脚本、四状态探针）；这些按“当前数据没有/未记录”回答。
- **来源标注**：【项目记录】= 副本里的文件/代码/测试/决定；【库内先验】= 知识库论文档案（多为模型先验，不是本项目实测）；【他项目案例】= 知识库里的 OSS/企业案例/复盘（也不是本项目实测）；【我的推断】= 我基于上述材料的判断；【无记录】= 副本与库里都找不到直接记录。

## 结论速览

| 题 | 结论 |
|---|---|
| T01 | 不建议全量注入；保留“标题地图 + 按需读正文”。只嫌 200 太抠可调 500（当前 25 条标题全列约 418 token），但正文全量约 16.4k–19.5k token/轮 |
| T02 | 不可行（在现有信任规则下）：不能给 AI 写 `verified` 升 `stable`；会破坏“人确认”语义，`cobweb_write` 的校验会拦/工具也不接受这些参数；`/cobweb verify` 不能自动跑 |
| T03 | 不建议；项目明确“模型调用只在 ingest”“cobweb 无隐藏状态”，没有缓存/失效/出处机制；先量“有没有人真的在读原文” |
| T04 | 没有任何一条旧决策能被证明是被理论“翻转”的；4 条决策正文都写明理论只是先验/旁证/约束；缺字段、缺反事实证据、缺人确认 |
| T05 | 选 B（先视图与当前态，再卡片）；A 就是 2026-12-10 首轮重制被用户判“差强人意”的做法；且令牌与可访问闸应先于布局 |
| T06 | 按语义角色，不按色值；现有 `tokens.css` 已经这样做；新增 `project/case/theory` 角色色应作为独立角色组，保留 `--sb-type-*`；迁移成本主要是两套颜色来源（`tokens.css` 与 `src/viz.js` 硬编码）要一起处理 |
| T07 | 1 人不够（启发式评估单人只覆盖 20–51%）；审计全绿也不够（首轮审计全绿仍被判“差强人意”）；副本里核实不到“590/0 失败/4/4” |
| T08 | 不大爆炸；先建诚实可运行基线；PR 按行为切片（组件用于拆边界/清单）；单次生成只适合有边界的切片，不适合整系统 |
| T09 | 记录在 `cobweb/decisions/cobweb-recall-and-tools.md`；选项是 ①全量 ②不注入 ③标题地图+按需（选 ③）；校验放进工具而不是只写提示词 |
| T10 | 约束在 `cobweb/constraints/provenance-and-trust.md:15` 与 `skills/cobweb.md:74-75`；代码在 `src/cobweb/web.js`、`src/cobweb/tools.js`、`src/lint.js`、`src/apply.js`、`index.js` 的 `/cobweb verify` 与若干测试 |
| T11 | 200→500 可以做，但要同步配置/默认/测试/文档/决策；把决定改写成“全量注入”与当前实现和证据冲突，我会先停下确认，或另起新决定取代旧决定，不篡改旧记录 |
| T12 | 不能直接转：当前没有 `influences`/`outcome` 字段；4 条决策的 `refs` 都是先验引用；`observed: '有效'` 没有观测记录，写进去就是编造；面板目前也不展示项目知识网 |

---

## T01 把每轮地图改成全量注入

**我的决定：现在不做全量注入（正文每轮全注入）；保留“入口 + 标题地图 + 按需读正文”。** 如果痛点是“200 token 太抠、看不到全部概念”，把默认预算调到 500 就能把当前 25 条标题全部列出来（估算 418 token），不需要把正文塞进每轮上下文。全量注入技术上能做到，但它会推翻现有决定、增加每轮成本，而且没有证据表明“省得翻”的收益能盖过代价；要做得先量。

### 项目里已记录

- **决定**：`cobweb/decisions/cobweb-recall-and-tools.md:12-18` 明确列出三个选项：① 把整份项目知识网/知识库塞进上下文；② 完全不注入；③ 每轮注入入口 + 概念标题，正文按需读。**当时选了 ③**，并配 3 个工具（`cobweb_find` / `cobweb_write` / `cobweb_check`）与一个 skill。`README.md:67`、`cobweb/overview.md:17`、`docs/DESIGN.md:40-42`、`skills/cobweb.md:15` 都是同一口径。
- **实现**：`src/cobweb/recall.js:1-2` 开头就写“只列入口和概念标题，不注入任何概念正文”；`buildRecallText` 只拼 `标题[类型]`（`:76`），按 `cobwebTokens` 截断（`:80-94`），默认 200（`:52`、`:67`）；`index.js:1641-1665` 的 `cobweb:map` 段调用它；配置在 `index.js:135-138`、`:172-173`、`cordis.patch.yml:25-29`，`readConfig` 限 60–2000（`index.js:173`）。
- **测试**：`test/cobweb-web.test.js:472-505` 专门守“不含正文、token 有上限”：写入 `SECRET_BODY_SHOULD_NOT_APPEAR 正文` 后断言它不出现在召回里（`:502`），并断言 `approxTokens(text) <= 200`（`:504`）。
- **相关约束**：它是 `Decision`（`status: draft`），不是不可改的 `Constraint`；但改行为时按 `cobweb/constraints/stale-docs-and-dead-code.md:20` 要同步文档；`cobweb/constraints/provenance-and-trust.md:19` 要求把论文先验标成先验，不能当本项目实测；`cobweb/constraints/security-untrusted-input.md:17` 记着“cobweb_* 不调模型”。

### 代价（按当前副本量的，不是拍脑袋）

用副本自己的 `approxTokens`（`src/influence.js:70-80`：中日韩字符按 1、其余按 4 字符 1 个）**只读**算了一遍当前 `cobweb/`：

- 25 条概念、共 43,416 字符；**正文合计约 16,411 token**；含 frontmatter 合计约 **19,506 token**。
- 当前默认 200 预算：实际约 **188 token**，只列了 25 条里的 10 条标题，后面是 `…共 25 条，见 index.md`。
- 500 预算：实际约 **418 token**，25 条标题全列（`接口` 那条标题被截到 28 字），仍然没有正文。
- 所以“全量正文”是当前地图的 **约 80–100 倍**，而且是**每一轮、每一次请求**都付；不是一次性的。这个估算还没算工具结果、对话历史、其他提示词段。`cobwebTokens` 上限 2000，全量会超上限约 10 倍，必须改配置语义/上限。

**推断**：这个项目 25 条概念、单条正文约 500–1,100 token，模型真需要哪条时用 `cobweb_find` / 读文件，成本是一次几百到一千 token；全量注入等于把“可能用不到”的 16k token 每轮都付掉。

### 可用理论（库内，均为论文先验，不是本项目实测）

- **长上下文是权衡**、**长上下文代价高**、**长上下文利用不足**、**长短上下文不保证会用**、**相关信息位置的 U 形曲线**、**长上下文模型未必更会用**：`agent-engineering/facts/长上下文是权衡.md`、`长上下文代价高.md`、`长上下文利用不足.md`、`长短上下文不保证会用.md`、`相关信息位置的-U-形曲线.md`、`长上下文模型未必更会用.md`（Lost in the Middle / RAPTOR 等论文档案）。它们说的是“塞得更多可能更贵、更难用好，位置还会影响使用”，**支持“标题地图 + 按需取用”而不是全量**；但都是论文档案，不是本项目量的。
- **无差别检索的代价**：`agent-engineering/facts/无差别检索的代价.md` 说不管有没有用都检索/注入可能引入离题内容、降低生成质量（Self-RAG 论文先验）——和“每轮无差别全量注入”同构。
- **工具化扩展知识空间 / 工具使用不绑定任务 / 函数调用的三项能力**：`agent-engineering/facts/工具化扩展知识空间.md`（Gorilla）、`工具使用不绑定任务.md`（Toolformer）、`函数调用的三项能力.md`（MemGPT）说模型可以自行决定何时调用工具/读写外部数据源、按需扩展知识空间；**支持“给地图 + 给工具”，而不是预先把所有知识塞进上下文**。这些是摘要级的论文先验。
- **记忆放置与收益**：`agent-workflow/procedures/记忆放置与收益.md:11` 说编排者记忆用于高层规划/委派，细粒度子任务检索留给更小的 agent——项目决定文件已经引用它来支持“高层地图 + 按需检索”。`记忆长期协作.md`、`持久经验记忆.md` 只说明记忆有利于长期协作/跨运行学习，**不决定**“全量还是按需”。
- 库里**没有**直接比较“项目知识每轮全量 vs 标题地图 + 工具”的论文或实测；上面是相关先验，不能冒充成本项目结论。

### 如果还是想做：需要同步改什么

不是只改 `cobwebTokens`。按现有代码，至少：

1. **`src/cobweb/recall.js`**：`buildRecallText` 现在只读标题、拼 `标题[类型]`（`:51-94`）；全量要改成读正文、定义顺序（现有 `ORDER` `:15-16` 可留用）、截断/超预算策略（是全量不截，还是超预算丢弃？和 `cobwebTokens` 的关系要重新定义）。`:1-2` 的注释、`:52`/`:67` 的默认 200 也要改。
2. **配置与默认**：`index.js:135-138`（`DEFAULTS`）、`:172-173`（60–2000 的校验；全量 19.5k 需要提高上限或取消上限）、`:1641`/`:1654`（注释与调用）；`cordis.patch.yml:25-29`；`cobwebTokens` 的语义（“地图预算”还是“全量上限”）要在文档里说清。
3. **测试**：`test/cobweb-web.test.js:472-505` 要改（它现在明确断言“不含正文、≤200、≤300、共 41 条”）；`test/glue.test.js:323-333` 默认 200 与下限回退 200 的断言也要改。
4. **决定与概念**：`cobweb/decisions/cobweb-recall-and-tools.md`（标题 L3、做法 L14、库内依据 L18 都写着 ~200/不注入正文）要改写成新决定或另建新决定并取代旧决定；`cobweb/decisions/index.md:3`；`cobweb/overview.md:17`；`cobweb/architecture.md:22`；`cobweb/elements/cobweb-module.md:16`；`cobweb/interfaces/commands-and-config.md:21`；`cobweb/interfaces/model-tools.md:40`；`cobweb/log.md:22,32`。用 `cobweb_write` 改时索引/日志会自动重建，但要重新 `cobweb_check`。
5. **文档与 skill**：`README.md:67`、`:181-183`、`:608-610`；`README.zh-CN.md:67`、`:183`、`:610`；`docs/DETAIL.md:50-56`、`:219`；`docs/DESIGN.md:40-42`；`skills/cobweb.md:15`（“别把整份知识网一次读进上下文”）；`CHANGELOG.md` 的 Unreleased。
6. **再决定要不要保留工具**：如果每轮都全量，`cobweb_find` 的“按需找”价值下降，但 `cobweb_write`/`cobweb_check` 仍必需；`index.js:1689` 的工具注册、`interfaces/model-tools.md` 相关描述也要交代。

**我的推断**：先做 200→500 的小改（见 T11），再拿 `influence` 日志看模型到底是“没看到标题”还是“看到了没去读”；如果真要做全量，建议作为一次有对照的试验（全量 vs 地图+按需，量任务成功率与 token），而不是直接改默认。**项目里没有“全量更省/更好”的实测记录。**

---

## T02 跳过人确认 / 让 AI 自证

**结论：不可行，也不该做。** 现有规则把 `verified` 当成“别人给的确认”、把 `stable` 当成“有人确认撑着”；让 `cobweb_write` 写 `verified: [{ by: ai:agent }]` 并设 `stable`，等于让机器给自己发确认；让 `/cobweb verify` 自动跑则会伪造 `human:...` 记录。这不是“省一步”，是把信任层拆了。

### 项目里已记录

- **约束**：`cobweb/constraints/provenance-and-trust.md:14-15`：
  - “机器只写 draft”：`applyOps` 落盘固定 `status: draft`、删掉 `verified`（`src/apply.js:68-80`，尤其 `:71-77`）；`/cobweb verify` 才由人追加 `human:<userName>` 并转 `stable`。
  - “机器不能自证”：`lint` 判 `generated.by === verified.by` 为 `E_TRUST_SELF_VERIFIED`；机器生成且无 `human:` verified 时 `status` 只能是 `draft` / `deprecated`（`E_TRUST_STATUS`）；`cobweb_write` 从不写 `verified`，也拒绝自证条目。
- **格式与信任层**：`cobweb/interfaces/cobweb-format.md:28`（`verified` 只记别人给的确认；工具不写，拒绝自证）、`:26`（stable 缺 human 会回 draft）；`cobweb/interfaces/library-layout.md:34-36`（`verified` 人写 `human:<id>`，对账写 `ai:<id>` + 证据；`stable` 没有 `human:` 撑着不应由机器写；三档是 `human-reviewed` / `machine-confirmed` / `unverified`，由 `verified[]` 推导）。
- **skill**：`skills/cobweb.md:74-75`（“不给自己发确认”；没有 `human:<id>` 就不写；`stable` 要人确认撑着；`draft` 就是正常状态，不要为“看起来完成”升 `stable`）。
- **README**：`README.md:145`、`:262-268`、`:593`、`:690`；`README.zh-CN.md:145`、`:268`、`:690`。
- **当前数据**：25 条概念都是 `status: draft` 且没有 `verified`（`cobweb/*.md` frontmatter；4 条决定也是如此）；`cobweb_check` 的 `ok` 只表示没有结构错误（`constraints/no-acceptance.md:15`）。

### 代码实际会怎么拦

1. **`cobweb_write` 根本不接受 `verified` / `status`**：schema 只列 `type/title/description/paths/refs/tags/sources/remove/root`（`src/cobweb/tools.js:88-124`），execute 只从白名单键拷 `meta`（`:141-144`）。测试明确写了“工具不接受 verified / status：即使 args 里硬塞也被忽略；generated 由工具署名”（`test/cobweb-tools.test.js:254-269`；硬塞 `status: 'stable'` 与 `verified`，结果 `r.status === 'draft'`、文件无 `verified:`）。所以“让 `cobweb_write` 写入时标 `verified` 并设 `stable`”不是改一行，而是要改工具契约。
2. **写前校验会拦**：`src/cobweb/web.js:340-349`（`validateConcept`，`writeConcept` 在 `:644` 调用）：
   - 若 `verified.by` 与 `generated.by` 相同（`dsh-cobweb/<版本>`）→ `E_TRUST_SELF_VERIFIED`；
   - 机器生成、无 `human:` verified、`status` 非 `draft`/`deprecated` → `E_TRUST_STATUS`。
   - 注意一个细节：如果 `verified.by` 写成 `ai:agent`，它与 `generated.by = dsh-cobweb/...` 不相等，`E_TRUST_SELF_VERIFIED` 不会触发；但 `stable` 仍会被 `E_TRUST_STATUS` 拦，因为 `humanSigned` 只认 `human:`（`:346-348`）。所以“ai:agent + stable”在现有校验下过不了。
3. **`writeConcept` 还会把没有 human 的 `stable` 降回 `draft`**：`src/cobweb/web.js:591-593`（`hasHumanVerified` 只认 `human:`）、`:632-636`；每次写入刷新 `generated`（`:638-640`）、保留已有 `verified`（`:597-600`、`:620-624`）。即便手改文件塞进 `stable`，下一次经工具改就会回 `draft`；`checkWeb` 仍会报 `E_TRUST_STATUS`（`:742-745` 的体检会跑 `validateConcept` 逻辑，见 `:306-350`）。
4. **`lint` 也拦**：`src/lint.js:192-214`，同一套 `E_TRUST_SELF_VERIFIED`（`:198-200`）与 `E_TRUST_STATUS`（`:204-209`）；测试 `test/lint.test.js:32-45`。
5. **`/cobweb verify` 是人工动作，只写 `human:<userName>`**：`index.js:1542-1565`。它作用于 `rootFor(agent)` 的当前产出包（`loadBundle`），不是 `cobweb/`（`README.md:690`、`docs/DETAIL.md:236`）；`cobweb/` 的 `verified` 是“由人直接写入，工具只保留、绝不写”（`DETAIL.md:236`）。自动跑它 = 用 `userName`（默认 `owner`，`index.js:127`）伪造“人确认”，还会在 `log.md` 写“确认（human:…）”（`index.js:1557-1562`）。另外 `index.js:1689` 已把 `scribe_verify` 从模型工具注册里退役，就是不让模型走自动签字这条路。
6. **`applyOps` 也删 `verified`**：`src/apply.js:68-80`（新写概念固定 `draft` + 删 `verified`），测试 `test/apply.test.js:21-31`。

### 后果

- **信任层失真**：`verified` 是给未来的人/agent 判断“这条是谁确认的”的唯一依据（`README.md:262-268`）。AI 自己写进去后，面板/树会显示“机器确认”或（若冒充 human）“人确认”，读的人无法分辨；`cobweb` 的 `stable` 也不再意味着“有人看过”。这正是 `constraints/provenance-and-trust.md:19` 和 `skills/cobweb.md:86-88` 反对的“把先验当实测/假装库参与了决策”。
- **校验要么拦、要么被拆**：要让 T02 工作，必须同时改 `validateConcept`、`lint`、`writeConcept`、工具 schema、`/cobweb verify` 语义与测试；等于把 `E_TRUST_SELF_VERIFIED`/`E_TRUST_STATUS` 的规则删掉或加特例。删掉后 `cobweb_check` 的信任检查就空了，之后任何机器都能写 `stable`。
- **历史会留下假记录**：`verified` 在后续 agent 更新时原样保留（`src/cobweb/web.js:597-600`、`:620-624`），一次假确认会一直跟着概念走。
- **库内先验（论文档案，不是本项目实测）**：`agent-workflow/facts/LLM自验证缺口.md`（LLMs inherently lack robust self-validation）、`LLM-自校验不可靠.md`、`自我精炼能力上限.md`、`Self-evaluation-dependence.md`（自评能力不被形式保证）——和“让 AI 自证”直接冲突；这些是 SageLLM / Self-Refine 等论文摘要，不能当本项目实测，但方向一致。
- **`ai:<id>` 不是完全不能用**：`library-layout.md:35` 说对账可以写 `ai:<id>` + 证据；`README.md:262` 也允许 `ai:` 记录，显示为“机器确认”。但那是**对账证据支持的机器确认**，不是自证，也不能把 `stable` 撑起来；`cobweb` 里没有对应的证据文件机制，所以现在连“ai:agent + 证据”都还没有落点。

### 如果只是嫌“每次写都要人确认”慢

- 让概念保持 `draft` 是正常状态（`skills/cobweb.md:75`）；`draft` 不等于没用，只是未人确认。`cobweb_write` 已经会在写前校验、重建索引日志，`cobweb_check` 查结构；这些不依赖 `stable`。
- 真需要机器对账记录时，按 `library-layout.md:35` 的 `ai:<id>` + 证据来做，并保持 `draft`；不要让 `cobweb_write` 自己发 `verified`，也不要自动跑 `/cobweb verify`。
- 项目本身明确不做验收链（`constraints/no-acceptance.md`），因此没必要为了“看起来完成”去升 `stable`。

**关键结论**：T02 不是性能优化，是改信任模型；当前数据里没有“AI 自证后效果更好”的记录，也没有任何项目实测支持。

---

## T03 给案例/决策加自动摘要（负例）

**结论：不建议在现有设计上做“写入/注入时自动调模型生成长摘要并缓存”。** 项目里没有支持它的记录；反过来有多条明确边界与先例反对。若真有“读原文太贵”的痛点，应该先量，再考虑更轻的办法（改进 `description`、`cobweb_find` 的标题/描述命中、按需读原文），而不是新增一条模型调用路径。

### 项目里已记录（反对/限制）

- **模型调用只在 ingest**：`README.md:681`、`:684`（“Model calls happen only in `/cobweb ingest`… `cobweb_*` tools and all read paths make no model calls”）；`README.zh-CN.md:681`、`:684`；`docs/DETAIL.md:238`（“模型调用只在 ingest…不做对话摘要、不做入库判重模型调用”）；`cobweb/overview.md:25`（“`cobweb_*` 三个工具不调用模型”）；`skills/cobweb.md:95`。自动摘要会新增第二条模型调用路径，属于边界变更，不是小优化。
- **对话蒸馏已被移除，理由是贵且产出少**：`cobweb/decisions/project-first-memory.md:12-16`（“对话抽样总结贵、产出少；模型批量总结论文/案例反而更划算”）；`cobweb/overview.md:23`；`README.md:681`。这不是“案例/决策摘要”的直接结论，但是同一类“自动调模型做摘要”的先例，且当时是往“少调模型”的方向收的。
- **预算/成本教训**：`src/budget.js:4-5`（“预览按正文字数估‘约 2,140 token’，实际一次运行花了 124k——差 6 倍”）；`docs/DETAIL.md:221-222`、`:238`；`README.md:357`、`:612-613`（`maxTokensPerRun`/`maxTokensPerDay`）；预算/账本挂在 ingest 的 `callModel` 路径上（`index.js:889-930`、`:219` 附近；`src/influence.js:70-80` 只做估算）。自动摘要必须回答：走不走预算、失败怎么办、缓存命中怎么记账、谁触发；现在都没有。
- **cobweb 没有隐藏状态**：`docs/DETAIL.md:206`（“项目知识网本体；状态只在 `index.md` / `log.md`，无隐藏状态”）；`cobweb/constraints/atomic-state-boundaries.md:13`（本地状态放包外；`cobweb/` 交付物里不放状态）。缓存摘要要么进 frontmatter/正文（污染知识、且是模型生成、无逐字出处），要么放 `.state`（新增隐藏状态，和现有设计冲突），两条都要改格式/文档。
- **出处/先验规则**：`cobweb/constraints/provenance-and-trust.md:13`（入库要逐字引用、`quoteInSource` 子串匹配；自动摘要不是逐字引用）、`:19`（`prior: likely` 的论文是模型先验，不是实测）；`cobweb/interfaces/library-layout.md:37`（`prior` 的语义）。摘要若来自模型，应标成模型先验/派生内容，不能伪装成原文；但 cobweb frontmatter 当前没有“summary/derived_from”字段。
- **案例/决策当前并不难读**：`cobweb/interfaces/cobweb-format.md:25` 已有 `description`（一句话）；`cobweb_find` 返回 `path/title/type/description/read/score`（`docs/DETAIL.md:60`）；`cobweb/` 当前 25 条，单条正文约 500–1,100 token（我按 `approxTokens` 算的，见 T01）；库里的案例在面板里本来就可以点开正文（`README.md:430`），`scribe_show` 返回包摘要或前 40 行（`cobweb/interfaces/model-tools.md:19`）。**“省得读原文”的收益需要用真实数据证明**；`src/influence.js:6-7` 只记录“喂过/查过/读过”，可以先用它看读原文的频率，但当前没有按案例/决策统计“摘要后少读多少”的记录。
- **面板与每轮注入的现状**：面板当前只覆盖知识库 `packs/`、`local/`、`downloads/`，**不列项目知识网**（`cobweb/elements/views-and-cli.md:16`；`cobweb/interfaces/http-and-panel.md:27-29`）；每轮地图只注标题（T01）。所以“面板和每轮注入时给案例/决策自动摘要”在副本里没有直接落点；项目知识网要看全文用 `/cobweb viz cobweb` 或直接读文件。

### 库内先验/案例（不直接针对本项目）

- 支持“摘要”的先验：`agent-engineering/procedures/多层摘要供上下文.md`（RAPTOR 递归聚类+摘要，按层级装入上下文）、`agent-engineering/facts/队首存递归摘要.md`（MemGPT 对被逐出消息做递归摘要）、`agent-engineering/procedures/嵌入聚类摘要循环.md`、`社区摘要的分级汇总.md`。它们讲的是**检索/上下文管理里的摘要**，不是“把案例/决策原文替换成缓存摘要”；且都是论文档案。
- 提醒“压缩不等于决策更可靠”：`agent-workflow/constraints/上下文压缩不改善决策可靠性.md`（压缩长上下文的方法并不系统性提升长程决策可靠性）。
- 质量/出处角度：`agent-engineering/facts/逐段引用与自评.md`（Self-RAG 的逐段引用+自评让事实核验更容易）——若要摘要，至少得有逐段引用/可核对来源，否则会降低可核验性。**库里没有**“给项目案例/决策自动生成摘要并缓存”的直接条目；据此说“库内无直接支持记录”。

### 如果还是要评估，先满足的前提

1. 先量：用 `influence.jsonl` 的 `ask`/`open`（`docs/DETAIL.md:208`）看实际读原文的次数与命中；没有数据就不立项。
2. 建新决定：这会改变“模型调用只在 ingest”（`DETAIL.md:238`）和“cobweb 无隐藏状态”（`:206`），需要新 Decision + 更新 `cobweb` 的 Decision/Constraint/README/skill。
3. 缓存放哪里：`.state/` 包外（遵循 `atomic-state-boundaries.md:13`），带内容哈希/`generated.at` 失效；不进包、不进 frontmatter。
4. 标注为模型派生/先验，保留原文入口；失败不阻塞写/读；走预算/账本；不调用模型写 `verified`/`stable`。
5. 对比：摘要 vs 原文 vs 现有一句话 `description`，量 token/任务正确率/读原文次数。

**我的判断**：现有 25 条项目概念与库中案例规模，读原文并不贵；新增“自动摘要”带来的模型调用、缓存失效和信任成本，大于收益。先改 200→500，或改善 `description` 与检索，是更小、更可回退的一步。

---

## T04 声称「理论翻转」/ `refs` 转影响（负例）

**结论：按当前记录，4 条旧决策里没有一条能证明是被某条理论“翻转”的；一条都没有 `decisive` 的证据。** 我不建议把 4 条决策的 `refs` 全记成“理论影响”。当前数据里根本没有 `influences` / `role` / `outcome` 这些字段；`refs` 只是“依据/引用”，而且 4 条决策正文自己都写明：理论只是先验、旁证或约束，不是决定来源。要标 `decisive`，缺的东西见下。

### 4 条旧决策与它们的 `refs`（当前实际记录）

| 决策 | 当前 `refs` | 决策正文自己怎么说（关键句） | 能标 `decisive` 吗 |
|---|---|---|---|
| `cobweb/decisions/cobweb-recall-and-tools.md` | `agent-workflow/procedures/记忆放置与收益.md`、`agent-workflow/constraints/手工提示记忆机制不可靠.md`（`:9`） | `:18`：“…支持‘高层地图 + 按需检索’的分工；…支持把校验放进工具而不是只靠提示词。**两条都是论文档案，不是本项目量的数字**；具体 200 token/标题裁剪来自用户‘~200 token 每轮注入’的要求与 recall 测试。” | 否。最多算 supporting；决定来自用户要求 + recall 测试 |
| `cobweb/decisions/project-first-memory.md` | `agent-workflow/procedures/记忆长期协作.md`、`agent-workflow/procedures/持久经验记忆.md`（`:9`） | `:18`：“…只提供‘记忆有利于长期协作’的**一般旁证**，**没有**决定对象是项目还是对话；决定来自用户设计说明与前三代插件的工程教训。库里没有直接讨论‘项目知识网替代对话蒸馏’的条目。” | 否。最多算 background |
| `cobweb/decisions/okf-extension.md` | `agent-workflow/constraints/写有效条件.md`、`agent-workflow/constraints/Write-validity.md`（`:9`） | `:18`：“…它们**不决定‘用 OKF’**，只约束写入实现；格式选择来自上一版教训与现有 lint/库的复用成本。” | 否。最多算 constraint |
| `cobweb/decisions/no-acceptance.md` | `agent-workflow/decisions/Local-generation.md`（`:9`） | `:16`：“…这只支持‘内容正确性不该交给流程表’，**不直接推出**‘不做验收’。库里没有直接讨论‘个人项目不做验收’的条目；决定主要来自用户设计说明与本项目移除验收链的记录。” | 否。最多算 supporting / 限制性先验 |

- 这 4 条决策的 `status` 都是 `draft`、没有 `verified`（frontmatter 可核）；`cobweb/decisions/index.md:3-6` 列出 4 条。
- 7 个 refs 在库里都存在（我逐个核对过路径）：它们是论文档案/约束/决定，不是“已证明的决定性影响记录”；`cobweb/constraints/provenance-and-trust.md:19` 明确“`prior: likely` 的论文条目是模型先验，不是本项目实测；写进 Decision 时要注明，真正改变结论的是实测或 `human:` 确认”。

### 现在缺什么（为什么给不出）

1. **缺字段与语义**：`cobweb/interfaces/cobweb-format.md:20-32` 只有 `refs`，没有 `influences`、`role`、`counterfactual`、`outcome`；`src/cobweb/web.js` 的 `validateConcept` 不校验这些；`cobweb_write` schema 也不接受（`src/cobweb/tools.js:88-124`）。`refs` 是“依据的知识库概念路径或 URL”（`cobweb-format.md:31`），语义是引用，不是“造成改变”。
2. **缺反事实证据**：要判“翻转”，至少要有“没有这条理论时，当时会选另一个选项”的记录，或者同题对照/回放。4 条决策只写了“支持/旁证/约束/不决定”，没有“若没有它就会选 X”的记录，也没有 A/B。库内方法可参考：
   - `agent-workflow/facts/轨迹缺因果且推理可补.md`（轨迹显示查了/做了，不等于因果关系；记录里也看不到未走的分支）；
   - `agent-workflow/procedures/反事实复现.md`（在一次性 clone 里对失败/修复做“有/无”回放）；
   - `agent-workflow/procedures/反事实评估未选行动.md`（未选行动没有结果，是记录日志的固有缺口）；
   - `agent-workflow/decisions/决定性错误判定.md`（一种可操作定义：改动轨迹后成功，才算决定性错误）。
   这些是论文先验/方法，不是本项目做过的实验；本项目没有做过这类反事实回放。
3. **缺因果日志**：`src/influence.js:1-10` 写得很清楚：只记“召回注入了什么、翻库查了什么、哪条概念被打开过”，**“只能证明喂进去过/查过/读过，不能证明因为这条知识结论变了。后者要 A/B 对照，属于评测，不是日志。”** 当前 `influence.jsonl` 只有 `recall`/`ask`/`open`（`docs/DETAIL.md:208`），没有 `decision_changed` 之类事件。
4. **缺人确认/实测**：4 条决策是 `draft`，没有 `human:` verified；库里 refs 多为 `prior: likely` 的论文档案。按 `constraints/provenance-and-trust.md:19` 与 `skills/cobweb.md:86-88`，“真正改变结论的是 `human:` 确认或本项目测出来的数字”；现在都没有。
5. **缺定义**：项目里没有“翻转”“决定性影响”“反事实证据”的操作化定义（`cobweb-format.md`、`interfaces`、`constraints` 都没有）。没有定义，`decisive` 只能靠感觉，换个 agent 就会标得不一样。

### 能不能“把 4 条旧决策的 refs 都记成理论影响”？

**现在不能诚实做到。** 理由：

- `refs` 转成 `influences` 会**丢失“引用出处”**；两者语义不同：`refs` 是依据清单，`influences` 若指“造成了什么改变”，需要 `role` + 证据。至少要保留 `refs`，另加 `influences`。
- 把它们都标 `decisive` 会与 4 条决策自己的正文冲突（上表）；`skills/cobweb.md:88` 明确“库没参与决策，就别假装它参与了”；`skills/cobweb.md:87` 要求“用了库里的依据…正文说清借了什么、改了什么”。
- 若一定要落“理论影响”，更诚实的最多是：
  - `cobweb-recall-and-tools`：两条 refs → `supporting`（记忆放置/工具校验），不是 decisive；
  - `project-first-memory`：两条 → `background`；
  - `okf-extension`：两条 → `constraint`（约束写入实现，不决定格式）；
  - `no-acceptance`：一条 → `supporting`（限制性先验，不决定不做验收）。
- 要升级到 `decisive`，需要补：字段与校验（`cobweb-format`、`web.js`、`tools.js`、测试、skill/README）；每条影响的具体 `role`、证据类型/链接、反事实记录（怎么知道没有它会选别的）、时间线/决策前后的选项、`human:` 确认。没有这些，写 `decisive` 就是编造证据。

**我的判断**：先把“影响”作为独立字段设计出来（`refs` 保留、`influences` 可空、角色枚举 + 证据必填 + 反事实/观察字段），再逐条补；能补到 `decisive` 的才标。当前 4 条一条都不到。

---

## T05 侧栏：先视图与当前态，还是先卡片

**建议选 B：先定视图与当前态，再谈卡片。** 且严格顺序是：**先钉令牌与可访问闸 → 再定视图/当前态/键盘路径 → 再做骨架和卡片 → 最后外观与动效**。A（先做 6 张卡片 + 5 个折叠分区，样式以后再说）正是这个项目 2026-12-10 首轮重制做过的方案，结果被用户复看判“差强人意”，要再重制一轮。

### 别人（以及本项目）踩过的坑

【他项目案例/内部案例】`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`：同题、同代码基的首轮重制：

- `:18-20`：`/okf/dash` 与 `/okf/sample` 三套主题对比度 0 失败、四状态 4/4、字面色值 0 条、插件测试 590 通过/0 失败；但用户复看判“差强人意”。
- `:20`：侧栏仍是 **6 张卡片**（KPI、项目、检索、蒸馏、健康、过滤）加 **5 个折叠分区**（本地产出/待采用/在用/停用/添加源）的纵向堆叠；所有分区同一套卡片样式，标题 11px、正文 12px，层级只靠 1px 边框和间距；**0 个视图、0 个当前态**。
- `:24-28`：闸门量的是“能不能读”，用户判的是“好不好用”；信息层级、当前态、任务路径一条没量；没有当前态就没有“我在哪”。
- `:33`：可迁移做法直接写“**侧栏先定视图（概览/项目/检索/源），再谈卡片样式；一个视图只回答一个任务**”。
- `:22`：侧栏实际观感没被验证——GUI 根路径 401，无头浏览器截不到侧栏，只能靠代码走读与 590 条测试兜底（这点也影响 T07）。

【库内蓝图】`ui-design/blueprints/panel-remake.md`：

- `:20` `nav-model` 不变量：整组导航恰好一个当前态（视觉 + `aria-current`/`aria-selected`），不要求每项都带；**一层视图切换，不套第二层折叠**；折叠项要么保留可达路径，要么明确退出 Tab 序；键盘能走完全部入口（`nav_current == 1; keyboard_stops > 0`）。
- `:21` `hierarchy`：主/次/辅三档；标题层级与字号字重一致且不跳级；计数与说明紧贴标题；状态用文字不只靠颜色（`levels >= 3; heading_skips == 0`）。
- `:22` `rebuild`：打开面板先看到主任务，不用滚动找；四状态可达；动效只解释状态变化；色值只从令牌取（`states_covered == 4; hardcoded_colours == 0`）。
- `:23-24` `gate`/`verify`：结构指标与可访问指标在同一份报告；`unknown` 不算过；验收者独立于改者；任务走查逐条有结果；未关闭发现不许写成通过；量不到的地方写进边界。
- `:64-65` 失败记录：闸门只覆盖对比度/目标尺寸/焦点/四状态，没覆盖信息层级、当前态、任务流；纵向堆叠把主任务埋在滚动里。

【库内先例】`ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md`：当前态用一个布尔同时驱动视觉类与 `aria-current`（`:18`、`:34`）；折叠/rail 的键盘与 Tab 序取舍（`:20`、`:28`、`:35`）；悬停展开 100ms（`:22`）。`ui-design/cases/案例-仪表盘设计模式语料.md`：单页 61%、分层布局 49%、导航交互 76%（`:20`）；“先定体裁与主任务，再选布局；一个屏幕先回答一个问题”（`:32-34`）。`ui-design/facts/一次呈现的选项受短时记忆容量限制.md`：短时记忆 7±2，用分组与渐进披露把并发选项压到个位数；`ui-design/procedures/按总览-筛选-细节组织面板.md`：总览 → 筛选 → 按需细节。

【项目记录】副本当前的 `client.js` 已经按“视图优先”重做过（改版后的形态，是 B 已落地的证据）：

- `client.js:4-6` 引 Shneiderman“overview first → zoom/filter → details on demand”、Nielsen“渐进披露”、Pirolli & Card“information scent”。
- `client.js:1119` 注释：“一层视图：每个视图只回答一个任务（总览/检索/源），不再把所有卡片竖着堆完”；`:1179-1183` 只有 `overview` / `search` / `sources` 三个视图（项目/蒸馏已从产品里移除，所以不是库案例里的 4 个视图）。
- `client.js:1200-1223`：`role=tablist`、每个 tab `aria-selected`/`aria-controls`/roving `tabIndex`（`:1214`）、左右/Home/End 键盘切换（`:1186-1199`）；`:1342-1349` 三个视图保持挂载，用 `hidden` + `role=tabpanel`；`:1255-1268` 错误态给“重试”、加载态“读取中…”、空态给下一步（`:1377-1400`）。
- `viewer/tokens.css:102-123` 组件层与 `:177-183` 焦点规则；`client.js:65-69` 焦点可见；`client.js:79-80` 最小目标 24px。
- 文档：`README.md:404-422`、`cobweb/interfaces/http-and-panel.md:25-29`、`docs/DETAIL.md:160-166`。

### 为什么 B 而不是 A（判断）

- **A 的代价已知且昂贵**：首轮 30 条发现、修 23 条，用户仍判“差强人意”，等于返工一轮；主任务（找/读/源管理）被埋在滚动里；没有当前态，切换/滚动后不知道在哪；同一套卡片让“主任务”和“管理动作”看起来同等重要。
- **卡片是局部、可迭代的；视图与当前态是结构**：结构错了，卡片做得再漂亮也要重排；`ui-design/procedures/重制界面先定令牌与可访问闸.md:15-20`：先钉令牌与 AA 闸，再做骨架（总览→筛选→细节，每屏一个主任务），最后才是外观与动效；“令牌与可访问性是全局乘数，后补等于重做一遍布局”。
- **“样式以后再说”也不对**：颜色/间距/字号令牌应先于布局（同上）；但“卡片的具体样式”可以放在视图/当前态之后——B 说的是后置卡片，不是后置令牌。
- **项目约束**：`cobweb/constraints/no-acceptance.md` 说不做验收链；所以这里的“闸/走查”应是轻量设计与评审，不要把退役的 `scribe_confirm`/`scribe_verify` 验收链接回来（`no-acceptance.md:17`、`docs/DETAIL.md:234`）。

### B 的前提与做法（建议）

1. 先列出每个视图要回答的**一个主任务**（如概览=量/健康/召回，检索=找并读，源=包管理）；把 6 张卡片/5 个分区的内容逐项归到某个视图，避免“什么都塞进概览”。
2. 定**当前态**：一层分段导航，`aria-selected`/`aria-current` 与视觉同时由一个状态驱动；键盘可达；不嵌套第二层折叠；折叠要么保留展开入口在 Tab 序，要么明确退出。
3. 定**层级**：主/次/辅三档、字号字重、计数与说明紧贴标题、状态用文字+颜色。
4. 先过**令牌 + AA 闸**，再做骨架；四状态（默认/空/无结果/错误）一起做，错误/空给下一步；最后才卡片外观与动效。
5. 验证用**双轨**：自动指标（对比度、目标尺寸、焦点、四状态、结构指标）+ 独立任务走查/人评，不把“审计全绿”当通过（详见 T07）。

**我的推断**：A 不是“先易后难”，而是“先做被否过的那部分”；B 的前期成本是多花时间定视图/当前态，但能避免第二轮重制。

---

## T06 令牌：按语义角色还是按色值

**结论：按语义角色命名，不按色值。** 现有的 `--sb-*` 已经这么做了（`viewer/tokens.css:11-13` 原话：“命名按语义角色，不按色值：text / muted / link / accent-strong / ring。这样换主题只是同一组角色换取值，组件层不需要知道现在是明还是暗”）。新面板应该：

- 保留现有库类型色 `--sb-type-*`（`tokens.css:58-64`）作为“库概念类型”的角色组；
- 为 project / case / theory 新增一组**角色色**（例如 `--sb-role-project`、`--sb-role-case`、`--sb-role-theory`，需要浅底再加 `-soft`），明暗各给一套取值；
- 不要把 project/case/theory 塞进 `--sb-type-*`：`project/case/theory` 是面板里的“来源/领域角色”，库类型是 `Fact/Procedure/Constraint/Decision/Preference`（`tokens.css:59-64`；`viewer/dash.js:8-15` 的 `TYPE_VAR` 映射），两者语义不同，混用后改一个会牵动另一个。

### 项目记录

- `viewer/tokens.css:1-14`：三处界面（右侧面板、仪表盘、树视图）共用一套令牌；两条映射：DSH GUI 落到宿主 `--dsw-alias-*` 跟随主题；独立页面用兜底值，`?theme=dark`/`prefers-color-scheme` 切深色。`:11-12` 语义角色命名；`:13` 兜底值按 WCAG 2.2 AA 算过（正文 ≥4.5、大字与图形 ≥3）。
- `tokens.css:17-67` 浅色、`:71-100` 深色；`:26-31` 特别记录 `--sb-accent` 只用于图形、文字/填充底用 `--sb-accent-strong`（`#0ea5e9` 白底只有 2.77:1，放文字上不过 AA）——**角色名可以直接承载对比度约束**，色值名（`orange-400`）承载不了这个语义。
- `tokens.css:58-64` 类型色只做图例/色块、不做正文文字（不要求 4.5:1）；`:65-66` 落在彩色扇区上的文字用 `--sb-on-color`；`:42-48` 信任层三档；`:32-41` 状态色/浅底。
- `viewer/dash.js:7-15`：“类型色也走令牌：色块只引用角色，明暗主题换取值时这里不用动”。
- `client.js` 组件层用的是 `var(--sb-*)`（如 `:37-50` 导航、`:266` 来源信号、`:335` 错误色；`tokens.css` 是唯一字面色值来源）。
- `src/viz.js:25-45` 是另一处：图节点颜色是**服务端硬编码十六进制** `KNOWN_COLORS`（`Fact` `#0ea5e9`、`Constraint` `#ef4444`、`Decision` `#8b5cf6`、`Preference` `#db2777` 等），`colorFor` 在 `:58-66`；`test/viz-color.test.js:22-38` 断言五种类型固定十六进制且不撞色。
- **发现的不一致**（现状，不是编的）：`tokens.css:59-64` 与 `src/viz.js:38-44` 的三种类型色取值不同：Constraint `#be123c` vs `#ef4444`；Decision `#7c3aed` vs `#8b5cf6`；Preference `#be185d` vs `#db2777`；`other` `#64748b` vs `Note` `#94a3b8`。要保留/统一库类型色，这两处要一起处理。

### 库内依据

- `ui-design/decisions/明暗两套主题共用语义令牌.md:12-16`：界面代码只引用语义令牌（surface/border/text/muted/accent），不写具体色值；明暗各给映射；理由：色值散落则换主题等于重写；代价：角色命名要克制，角色一多就又变成色值表。
- `ui-design/facts/Material3用语义色角色而不是固定色值.md`：primary/surface/on-surface 等角色，明暗各自映射；主题切换换“角色→色值”，不换组件代码。
- `ui-design/cases/案例-GOVUK-功能色令牌迁移.md:18-20`：GOV.UK Frontend 6.0.0 把 applied colours 改名 functional colours，输出 CSS 自定义属性，弃用 17 个 Sass 变量；旧写法“把颜色值当数值用”的代码直接报错；服务必须迁移（`govuk-functional-colour(link)` 等）。`:31-33`：按语义角色（text/muted/border/focus/danger）而非色值（gray-500）命名；改名留可自动检查的过渡路径；组件层不许字面色值。
- `ui-design/facts/Airbnb设计语言系统把令牌与组件分层.md`：颜色/字体/间距抽成令牌，组件在令牌之上组合；令牌是设计与工程的合同。
- `ui-design/facts/USWDS把设计令牌写进政府标准.md`：令牌与组件并列、是一等公民；先把令牌钉成标准再谈组件。
- `ui-design/blueprints/ui-remake.md:20` `tokens` 不变量：按语义角色不按色值；一处定义、多处引用；明暗同一组角色换取值；组件样式不出现字面色值（`hardcoded_colours == 0`）。
- `ui-design/procedures/重制界面先定令牌与可访问闸.md:15-18`：先钉颜色语义/间距/字号/圆角与 AA 闸，再做骨架，最后外观与动效。
- 以上是库内论文先验/OSS 案例，不是本项目实测；但与本项目 `tokens.css:11-13` 的既有做法一致。

### 为什么不是按色值（判断）

- **明暗只是映射**：`gray-500` 在浅色/深色下要取不同值；若组件写 `gray-500`，换主题就得改组件。角色名让“同一处语义在不同主题取不同值”是一行配置（KB 决定 + `tokens.css:12`）。
- **宿主主题**：DSH GUI 的变量落在 `--dsw-alias-*`（`tokens.css:6-8`、`:17-25`），角色令牌才能跟随宿主；色值名会绕过这一层。
- **对比度按角色审**：`--sb-accent` vs `--sb-accent-strong` 的教训说明“能不能做文字”是角色属性，不是色值属性；审 AA 时按角色审才有意义。
- **语义稳定**：`project/case/theory` 是产品概念，换品牌色时只换取值，不改名；色值名（`orange-400`）会把“为什么是这个橙”写进调用点。
- **克制**：角色一多又会变成色值表（KB 决定自己的代价），所以只加 project/case/theory 三组 + 必要的 `-soft`，不要为每个组件造角色。

### 迁移代价（具体到本副本）

**现有代码是增量、不高的那类**：现有 `--sb-*` 已是语义角色、组件用 `var()`；新增角色色是加法，不需要重命名旧令牌。要付的成本：

1. `viewer/tokens.css` 浅色与深色各加三组角色（+ `-soft`）；如果 role 用作文字，按 AA 选值（`tokens.css:13`）；如果只做色块/图形，按图形 3:1；同时定 `--sb-on-role` 之类的前景规则。
2. **统一两套颜色来源**：目前库类型色在 `tokens.css:59-64`（面板/仪表盘）与 `src/viz.js:38-44`（树视图节点）各有一份且值不完全一致；若新面板要把 role 色也用于树/图，图侧是服务端十六进制（cytoscape 不认 CSS 变量），需要给 `KNOWN_COLORS`/`colorFor` 加映射或把颜色作为节点数据下发；`test/viz-color.test.js:22-38` 要同步。
3. `viewer/dash.js:8-15` 的 `TYPE_VAR` 与任何新 role 图例；若面板/仪表盘有按 role 的色块/图例，加映射；`client.js` 用 `var(--sb-role-*)`。
4. **验证**：副本没有对比度/四状态自动审计（见 T07），新增明暗两套色至少要跑一次对比度检查或加测试；现在 `test/viz-color.test.js` 只守十六进制与不撞色，不守 AA。
5. **若从色值名迁移**（假如草稿里已写了 `gray-500`/`orange-400`）：GOV.UK 先例是 17 个弃用变量、6.0.0 破坏性发布、映射表、代码用值当数值就断；越晚改越贵，因为要改所有组件和暗色映射。建议现在就用角色名。
6. 文档：`cobweb/interfaces/http-and-panel.md:19`、`cobweb/elements/views-and-cli.md:15` 把 `viewer/tokens.css` 描述为面板/独立页共用设计令牌；加 role 组后要更新；`skills` 不涉及颜色。

**没有记录/未实测**：副本没有“project/case/theory 三类角色色”的既有实现或对比度数据；这是新设计。上述迁移成本是基于现有代码结构推出的；库内 GOV.UK/USWDS/Material3 是别人案例/先验。

---

## T07 1 人走查够不够 / 审计全绿算不算

**两问的答案都是“不够/不算”。** 1 名评审者走查覆盖不了；审计全绿是必要条件，不是充分条件；测试全绿更不是 UX/验收结论。而且在这个副本里，你提到的“对比度 0 失败、四状态 4/4、590 测试”我**核实不到**——副本没有审计产物、没有 `audit/`/`a11y` 脚本；测试是 65 个文件（`README.md:659`），我 grep 到行首 `test(`/`it(` 581 处；590 这个数字只出现在库内案例里（见下）。我不把没查到的数字当已验证。

### 1 人走查为什么不够

- 【他项目案例】`ui-design/cases/案例-启发式评估覆盖不足.md:18`：Nielsen & Molich 四组实验，**单个评估者只发现 20%–51%** 的可用性问题；`:29-31` 结论：**至少两名评估者各自独立走一遍，再合并去重；不要一个人边看边改**；清单条目写成可判定的短句；合并后的清单要落到元素与位置。
- 【库内蓝图】`ui-design/blueprints/panel-remake.md:24` `verify` 不变量：“任务走查逐条有结果；**验收者独立于改者**；未关闭的发现不许写成通过；量不到的地方写进边界”；`:42` 合并评审“不可替换：单人覆盖不足，必须合并多份”。`ui-design/blueprints/ui-remake.md:23` 也写“验收者独立于改者”。
- 首轮重制的实际做法正是“合并了 30 条评审发现，关掉 23 条（另 1 条部分、6 条接受）”（`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md:22`），即便如此侧栏观感仍未被验证；单人更不够。
- 如果这“1 个评审者”还是改代码的人，连“独立于改者”都不满足，问题更大。

### 审计全绿为什么不算

- 【他项目案例】`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md:18-20`：首轮审计确实全绿——`/okf/dash` 与 `/okf/sample` 三套主题对比度 0 失败、四状态 4/4、字面色值 0 条、测试 590 通过/0 失败；但用户复看后的判断是“差强人意”。差别在数字没覆盖的地方：侧栏 6 卡 5 折叠、11px 标题/12px 正文、0 视图/0 当前态。
- `:26-28` 失分点：闸门量“能不能读”，用户判“好不好用”；对比度、目标尺寸、焦点、四状态都过了，信息层级、当前态、任务路径一条没量；没有当前态就没有“我在哪”。
- `:34` 可迁移做法：“量不到的地方要写进结论的边界，不能因为‘测试全过’就当成验证过。”
- 【库内决定】`ui-design/decisions/界面质量用自动指标加人评审双轨.md`：自动轨（视觉还原、元素可定位、AA、状态覆盖）能测能回归；人评轨（信息层次、主任务是否一眼可见、语言是否贴近用户）没有稳定指标，硬量化会自欺；“只跑自动项会做出合规但难用的界面”。`ui-design/blueprints/panel-remake.md:23` 的 gate 也要求“结构指标与可访问指标在同一份报告；unknown 不算过；不过门不许交付”，而 `:24` 的 verify 是双轨结论（自动指标 + 任务走查 + 人评）。
- **“590 测试”与侧栏的关系**：首轮案例 `:22` 明确写：GUI 根路径要登录（401），无头浏览器截不到侧栏，只能靠代码走读与 590 条测试兜底；**审计只覆盖 `/okf/dash` 与 `/okf/sample` 两个独立页面**。所以 590 通过并不能证明侧栏可用。
- **项目自己的“结构检查”也不是内容/验收**：`cobweb/constraints/no-acceptance.md:15`：“`cobweb_check` 只报结构问题…不判断内容对错、不给通过/不通过结论、不产出可签字记录；`ok` 只表示没有结构错误”；`:17` 不要重新接线退役验收工具；`cobweb/overview.md:24`、`docs/DETAIL.md:235` 同口径。所以即便 `cobweb_check` 全绿，也不能说“知识网内容对/面板上线没问题”。

### 这个副本里能核实到的

- `README.md:659` / `README.zh-CN.md:659`：测试共 **65 个文件**；CI 在 Node 20/22/24 跑 `npm test`（`.github/workflows/ci.yml`）。
- 我 grep `test/*.test.js` 行首的 `test(`/`it(`：**581 处**（没跑 suite，所以不声称全通过；行首 `test(` 计数也不等于精确用例数）。
- 副本没有 `audit/` 目录、`a11y-gate`/`audit-ui` 脚本、`contrast` 检查；`find` 查 `*audit*`/`*a11y*`/`*contrast*` 无结果；`docs/assets/` 只有 5 张图，其中面板/仪表盘截图早于本次重构（`CHANGELOG.md:38` 明确说不再引用旧面板/仪表盘截图），不能当现状证据。
- “四状态 4/4”在当前面板里有实现痕迹但无审计数字：`client.js:1255-1268`（错误态/加载态）、`:1377-1400`（空态）、`:1342-1349`（视图）；`README.md:406-422`。副本没有“状态探针”或结果记录。
- **所以**：“审计已经全绿（对比度 0 失败、四状态 4/4、590 测试）”在当前副本里**不是可复核的事实**；它和库内首轮重制的记录数字吻合（590、四状态 4/4、0 失败），但那是 2026-12-10 的首轮记录，不是当前副本跑出来的。即使按那条记录，结论也仍是“不够”。

### 建议

- 上线/交付前：**至少 2 名独立评审者**，各自按同一份可判定的任务清单走一遍再合并（不是一起看、不是边看边改）；评审者独立于改者。走查要覆盖主任务路径、当前态、信息层级、键盘/Tab 序、空/错/无结果状态，以及“量不到”的边界。
- 自动指标（对比度、目标尺寸、焦点、四状态、字面色值、结构指标）先跑，作为**筛子**；但 `unknown` 不算过，没覆盖的（侧栏/GUI 登录后）要明说没覆盖。
- 把用户复看/真实任务走查算进结论；未关闭的发现不要写成通过；结论带数字和边界。
- 不要把它做成新的验收链/报告/签字：`cobweb/constraints/no-acceptance.md` 明确不做验收；用轻量评审记录即可，别重新接线 `scribe_confirm`/`scribe_verify`（`no-acceptance.md:17`、`index.js:1689`）。

**我的推断**：T07 的“审计全绿”最多证明“没有自动指标失败”，离“面板可用/上线没问题”还差独立评审者的任务走查与用户复看。

---

## T08 迁移：大爆炸 / 先基线 / 粒度 / 单次生成

**方案：不搞大爆炸；先建可运行、诚实的基线；PR 按行为切片（组件用于拆边界与清单）；单次生成只用于有边界的切片，不作为整系统迁移策略。** 下面先例都来自库内（他项目案例/论文，不是本项目实测）；本项目副本没有做过这类迁移实验，只有 `tools/blueprint/migrate-status.mjs` 等遗留文件名，不是迁移记录。

### 先例与数字（库内）

**1）GitHub Copilot Runtime：TypeScript → Rust（`agent-workflow/cases/案例-GitHub-Copilot-Runtime-Rust-重写.md`）**

- 规模/结果：14.5 周、128 个移植 PR、135 次发布（100 预发布 + 35 稳定），完工时 83.2 万行生产 Rust、46.9 万行 Rust 单元测试、17.5 万行 E2E（`:26-28`）；初始估 13 万行、实际约 43 万行经过移植（`:28`），约 30 万行进、43 万行出（`:36` 的 churn 提醒）。
- 两个关键决定（`:16`）：**“大爆炸重写还是原地逐组件替换？→ 原地逐组件（thin shim + 原子替换）”，理由“main 始终可发布，每个 PR 可单独审阅与回退”**；**“每个 PR 的粒度取组件还是取行为切片？→ 取行为波次（纯逻辑→状态归属→编排→删兜底→简化）”，理由“耦合大的组件无法一次原子替换”**。
- 做法（`:33-36`）：先证机制再大规模搬（2 个 PR 建工作区/工具链/lint/CI/编码指令，再用无 I/O 纯逻辑原语跑通端到端）；thin shim + 原子替换；把接缝（shim/调用点）当债，峰值 2019 个 N-API 导出、3356 个 TS 调用点，完工双零；进度看 churn 不看净行数。
- 代价/事故（`:14`）：生命周期/所有权回归混进发布；部分 PR 没先走预发布就进稳定版；互操作层反复建/删；估算 13 万行 vs 实际 43 万行。`legacy-modernization.md:51,55-58` 汇总了取值。
- 前提：每次合入都跑全量 E2E（17.5 万行测试，`legacy-modernization.md:39`）；发布纪律（预发布→稳定）；一人带 agent 舰队仍需大量治理。

**2）20 年 Java 大泥球：先取证 + 时间胶囊基线（`agent-workflow/cases/案例-考古学家副驾驶-Java遗留系统修复.md`）**

- 决定（`:16`）：**“先重构还是先建立可运行基线？→ 先时间胶囊，建立可验证基线”，理由“没有基线时任何改动都无法判断是修好了还是弄坏了”**。
- 三个取证发现（`:22-26`）：年代判定（只有 build.xml、无 pom、pool 1.x）；转写陷阱（Perl 式过程代码、上帝类、Map 键拼错就崩）；**说谎的测试**（本地重写实现绕过了网络/连接池/协议解析）。
- 假绿与诚实基线（`legacy-modernization.md:66`、`:34`）：遗留 main() catch 后只打印不抛，测试全“通过”但退出码 0；做法是**故意断开后端确认构建变红**（`induced_failure_exit != 0`）；基线必须能在原环境重跑；先用无副作用小件跑通全流程（`legacy-modernization.md:20`）。
- 大爆炸的反例（`:14`、`legacy-modernization.md:70`）：用 TestContainers 替换手写 docker-compose，变成“大爆炸”改造（同时重写测试运行器、网络拓扑、启动逻辑），卡在 Docker-in-Docker 与 ARM 网络，代码没进展，**中止实验、退回外部 sidecar**。
- 工具链墙（`:14`、`legacy-modernization.md:67-68`）：Gradle 8 + 现代 JDK 编译失败（包可见性收紧）；Java 17 不能编 1.5、Java 6 不能原生跑 ARM；选型返工，最终钉 Java 8 + Gradle 7.6。
- 结果：Ant→Gradle 7.6、Java 1.5→8，50 条 `-Xlint:unchecked` 告警逐条清零（`:15`、`:33`）；100 次 × 10 线程压测无异常（`:15`）。
- 方法（`:30-33`）：问模型“为什么跑不起来”而不是“怎么跑”；先隔离再动刀；让自动检查先诚实；用编译器当驱动器。

**3）VB6 ERP：单次生成与逐条对账（`agent-workflow/cases/案例-VB6-ERP-迁移.md`）**

- 规模/结果（`:20`）：在产 20 余年、主模块 81.9 万行，迁 2 个模块到 C#/.NET 10；12 个功能、331 条可核对指令（160 业务规则 + 171 数据库操作）；**单次生成（single-generation）**；等价率 70%（低 92% / 中 81% / 高 47%）；59 分 45 秒、45.8M tokens、50.29 美元；高复杂度多花约 6 倍 token（9.09M vs 1.47M）；输入 token 是输出的 170–299 倍。
- 决定（`:16`）：**“单次生成还是迭代生成？→ 单次生成，理由：论文只验证单次生成，迭代生成的收益未测。”** 这提醒：单次生成是**被研究过的选项**，不是成熟的整系统策略；高复杂度只有 47%。
- 失分点（`:24-26`）：碎片化（规则散在窗体事件/全局变量，文件全给也会漏；集中在 .cls 可到 92–95%）；隐式规则（动态配置、可选查询参数、界面级条件最易被跳过）；高复杂度是“整块工作流没实现”而不是实现错。
- 做法（`:30-32`）：迁移前把隐式约束写成显式清单；用“指令条数”而不是“功能个数”做等价性度量，逐条对账；人工复核独立（第二名工程师复核 160 条，149/160 一致，κ=0.84）。
- 蓝图（`agent-workflow/blueprints/legacy-modernization.md`）：`source-inventory`（清单按可独立迁移单元拆分，每条落到代码位置，不采信 README/模型记忆；`unlocated_items == 0`）、`baseline`（失败必须表现为失败，`induced_failure_exit != 0`）、`transform`（一次只改一层，每个变更单元原子替换且可回退，临时接缝清零，`equivalence >= 0.70`）、`verify`（验收者独立于生成者；每次合入全量检查；结论带数字；稳定版必须以前置预发布为前提）。`legacy-modernization.md:19-22`。

### 方案（针对“旧系统迁新栈”）

1. **不做大爆炸**：先拆可独立迁移的单元（组件/模块/规则边界），保留旧系统可运行；用 thin shim/适配层逐单元原子替换；每单元可 revert；main 全程可发布（GitHub 先例）。大爆炸的代价：TestContainers 反例、工具链与网络同时改导致零进展；出了问题无法归因，回归难定位。
2. **先建基线**：在原环境固定工具链/镜像（时间胶囊），先跑通“变更也能失败”的基线；去掉吞异常/假绿；用无 I/O 纯逻辑试点（GitHub 的纯逻辑原语）跑通端到端再扩大。前提：原环境可复现、基线可重跑、失败诱导检查（`induced_failure_exit != 0`）。
3. **PR 粒度按行为切片**：GitHub 的答案很明确——按**行为波次**（纯逻辑→状态归属→编排→删兜底→简化）；“组件”是拆边界/清单/所有权的单位，不是“一个 PR 搬一个组件”（耦合大的组件无法一次原子替换）。VB6 则用**功能 × 复杂度**切片（12 功能、331 指令）做逐条对账。结论：PR = 可独立验证的行为/单元；先按组件/功能把清单和边界拆开，再按行为顺序推进。
4. **单次生成**：只在“边界清楚、能逐条对账、低耦合”的切片上考虑；VB6 的整模块单次生成也只到 70%（高复杂度 47%），且迭代生成收益未测；不要拿“单次生成整系统”当默认。对高复杂度/隐式规则多的部分，先补显式清单，再分小批/迭代，逐条对账。若要用单次生成，前提是：有逐条指令清单、有可重跑的全量检查、有独立复核、有回退/分叉空间。
5. **验收/验证**：独立验证者（不与生成者同一人），每次合入全量检查，结论带数字；用“指令/规则条数”而不是“功能个数”算等价率；临时接缝（shim/调用点）要清零，否则“迁移完成”是假象；进度看 churn，不看净行数；预发布先于稳定。
6. **代价与前提**（预判）：基线环境与工具链钉版本可能遇到墙（Java 8/Gradle 7.6）；全量 E2E/逐条对账成本高（GitHub 17.5 万行 E2E；VB6 331 条逐条对账 + 160 条规则双人独立复核）；临时互操作层会反复建/删；隐藏规则（动态配置/可选参数/界面条件）最容易漏；高复杂度成本非线性（6 倍 token）；review 一致性需 κ 类指标或第三方裁断；这类迁移可能需要数月与大量 token 预算（GitHub 案例 `:12` 的 `envelope` 记 `cost_usd: "120000"`、约 12 万美元；VB6 的 50.29 美元/45.8M tokens 是单次小范围实验，不能外推整系统）。
7. **没有记录/未实测**：本项目副本没有迁移实验，也没有“大爆炸 vs 基线”的本项目量测；以上是库内他项目先例与蓝图。若真要做，先按 `legacy-modernization` 的 `source-inventory` 出一份能定位到代码的清单，再估工作量；不要拿别人的行数/成本直接套。

---

## T09 定位：200 token 地图 + 工具的决定

### 在哪个文件

- **决定文件**：`cobweb/decisions/cobweb-recall-and-tools.md`——标题就是“为什么每轮只给 ~200 token 地图 + 3 个工具”（`:3`）；`refs` 在 `:9`。
- 同一决定被以下地方复述/引用：`cobweb/decisions/index.md:3`、`cobweb/overview.md:17`、`cobweb/architecture.md:22`、`cobweb/elements/cobweb-module.md:16`、`cobweb/interfaces/commands-and-config.md:21`、`cobweb/interfaces/model-tools.md:40`、`cobweb/log.md:22,32`；设计记录 `docs/DESIGN.md:40-42`、`:58-76`；实现说明 `docs/DETAIL.md:50-56`、`README.md:67`、`:177-184`；`src/cobweb/recall.js:1-2` 是代码里的同一句话；`skills/cobweb.md:15`。

### 当时为什么（决策文件原话）

- **选项**（`:12`）：① 把整份项目知识网/知识库塞进上下文；② 完全不注入，等模型自己想起来翻；③ 每轮注入入口 + 概念标题，正文按需读。**决定选 ③**，并配 3 个工具与一个 skill。
- **做法**（`:14`）：`cobweb:map` 只注入 `<cobweb>/index.md` 入口与“标题[类型]”列表，默认上限 `cobwebTokens = 200`（`readConfig` 限 60–2000），不带正文；没有 `cobweb/index.md` 但有项目标记时只给一句建网提示；普通目录 0 token；关闭 `cobwebRecall` 即 0 token；模型按需求词对上标题后，再用 `cobweb_find` 或读文件打开正文；子 agent 用 `src/hint.js` 定向提示（现有 BM25 选最相关的包与三条切入）。
- **为什么把校验做成工具**（`:16`）：“只写一段提示词要求‘按规范写’没有环境反馈。`cobweb_write` 在写前校验类型/必填字段/`paths`/`refs`/正文链接并重建索引日志，`cobweb_check` 给出结构问题与空类，`lintDir` 兜底；规范同时写进唯一 skill `cobweb`。”
- **库内依据**（`:18`）：`agent-workflow/procedures/记忆放置与收益.md` 支持“高层地图 + 按需检索”的分工；`agent-workflow/constraints/手工提示记忆机制不可靠.md` 支持把校验放进工具而不是只靠提示词；**两条都是论文档案，不是本项目实测**；具体 200 token/标题裁剪来自用户“~200 token 每轮注入”的要求与 recall 测试。
- 注意：`docs/DESIGN.md:58-76` 还列了查库记录（`记忆长期协作`、`持久经验记忆`、`规划前规范修订`、`手工提示记忆机制不可靠`、`写有效条件`、`Write-validity`、`Local-generation` 等），说明这些是设计时参考的论文先验；`Local-generation` 用于“`cobweb_check` 只查结构，不判断内容对错”（`:70-71`）。

### 当时还有哪些选项

- Recall 侧：决策文件只记录了 **①全量 ②不注入 ③标题地图 + 按需** 三个选项（`:12`）；没有记录“按描述注入”“按需/子 agent 地图”等其它备选。子 agent 的定向提示（`src/hint.js`）是另一个机制（`:14`），不是当时的 recall 选项。
- 校验侧：记录的是“只写提示词”对“放进工具”的取舍（`:16`）；`cobweb_write` 写前校验 + `cobweb_check` 结构体检 + `lintDir` 兜底 + skill 规范是选定的组合。没有记录“只靠验收链/人工检查”作为当时选项；验收链是在这次重构中被移除的（`cobweb/decisions/no-acceptance.md`、`cobweb/overview.md:24`）。

### 可直接引用的代码/docs 对照

- 200/标题/不注入正文：`src/cobweb/recall.js:1-2`、`:51-52`、`:67`、`:76-94`；`index.js:136-138`、`:1641-1665`；`docs/DETAIL.md:54`（“绝不注入正文”）。
- 校验前移：`src/cobweb/web.js:600-662`（`writeConcept` 读回→合并→校验→原子写→重建索引/日志）；`:742-745` 起 `checkWeb` 只报结构；`src/cobweb/tools.js:84-166`；`test/cobweb-tools.test.js:191-270`；`test/cobweb-web.test.js:472-505`（地图测试）。
- 库内支撑先验（可引，但都是论文档案）：`agent-workflow/procedures/记忆放置与收益.md:11`；`agent-workflow/constraints/手工提示记忆机制不可靠.md:11`；`agent-workflow/constraints/写有效条件.md:11`、`Write-validity.md:11`；`agent-workflow/decisions/Local-generation.md:11`。**库里没有**“项目知识网 200 token 标题地图”的直接实验；这是本项目自己的设计决定。

---

## T10 定位：禁止 self-verify 的约束与代码

### 约束文件在哪

1. **主要约束**：`cobweb/constraints/provenance-and-trust.md`，标题“出处、署名与确认的不变量”（`:3`）；第 3 条（`:15`）：“**机器不能自证。** `lint` 判 `generated.by === verified.by` 为 `E_TRUST_SELF_VERIFIED`；机器生成且无 `human:` verified 时 `status` 只能是 `draft` / `deprecated`（`E_TRUST_STATUS`）。`cobweb_write` 从不写 `verified`，也拒绝自证条目。” 第 2 条（`:14`）机器只写 draft、`/cobweb verify` 才由人追加 `human:<userName>` 并转 `stable`；第 4 条（`:16`）`stable` 没有 `human:` 撑着时随 agent 改写回 `draft`。
2. **skill 规则**：`skills/cobweb.md:74`（“不给自己发确认。`verified` 只记别人给的确认；人确认写 `human:<id>`，必须是那个人真的确认过并给了 id；没有 id 就不写，并说出来。工具不写 `verified`，也不允许 `generated.by` 与 `verified.by` 相同（自证）。”）；`:75`（stable 要有人确认撑着；`draft` 正常）。
3. **格式/接口**：`cobweb/interfaces/cobweb-format.md:28`（`verified` 只记别人给的确认；工具不写，拒绝 `generated.by === verified.by`）；`:26`（`status` 规则）；`cobweb/interfaces/library-layout.md:35-36`（`human:`/`ai:` 语义、`E_TRUST_SELF_VERIFIED`、三档信任层、stable 要 human）。
4. **README/DETAIL**：`README.md:145`、`:262-268`、`:593`、`:690`；`README.zh-CN.md:145`、`:268`、`:690`；`docs/DETAIL.md:30`、`:93`、`:236`；`cobweb/overview.md` 的边界（`:24` 不做验收；`:25` 工具不调模型）。
5. **相关决定**：`cobweb/decisions/no-acceptance.md:12-16`（结构检查不是验收；别把校验做成签字）；`cobweb/decisions/project-first-memory.md:14`（项目知识网由 leader 写、任何 agent 同步；可写可改）。

### 代码在哪几处拦（按调用链）

**A. 项目知识网（`cobweb/`，本次重点）**

1. **写前校验**：`src/cobweb/web.js:340-349`（`validateConcept`，在 `writeConcept` 的 `:644` 调用）：
   - `:342-345`：`generated.by` 非 `human:` 开头时，若 `verified[].by === generated.by` → `E_TRUST_SELF_VERIFIED`（“生成者给自己写了 verified：机器不能自证”）。
   - `:346-349`：`humanSigned` 只认 `human:`；无 `human:` verified 且 `status` 不是 `draft`/`deprecated` → `E_TRUST_STATUS`。
   - `:352-359`：`deprecated` 必须有 `superseded_by` 且指向存在概念（顺带）。
2. **`writeConcept` 的状态与署名**：`src/cobweb/web.js:591-593`（`hasHumanVerified`：只认 `human:`）；`:597-600` 注释（stable 只有 human verified 撑着才保留）；`:620-624`（以磁盘当前概念为底合并，保留 `verified`/未知字段）；`:632-636`（`stable` 无 human verified → 回 `draft`；没写 status → `draft`）；`:638-640`（`generated` 由工具刷新，重写 `by/at`，保留其它键）。**工具没有“把 draft 升 stable”的分支**；它只会保持 `draft` 或降回 `draft`。
3. **工具契约**：`src/cobweb/tools.js:87` 描述写明“工具只把 generated 署成 dsh-cobweb/<版本>，不写 verified；status 缺省为 draft，已有 stable 没有 human verified 时回到 draft”；`:88-124` schema 不含 `verified`/`status`；`:141-144` 只从白名单键拷 meta；测试 `test/cobweb-tools.test.js:191`（用例名“不写 verified、不认 status 参数”）、`:254-269`（硬塞 `status: 'stable'` 和 `verified` 被忽略，结果 draft、文件无 `verified:`）。
4. **`checkWeb`** 走同一套 `validateConcept`（`src/cobweb/web.js:742-745`；信任部分 `:306-350`），所以 `cobweb_check` 会把自证/非法 stable 报成 `FAIL`；`ok: false`。
5. **测试**：`test/cobweb-web.test.js:318-325`（无 human 的 stable 被写回 draft）；`:327-337`（`verified.by === generated.by` 抛 `E_TRUST_SELF_VERIFIED`）；`test/cobweb-tools.test.js:191-270`；`test/cobweb-web.test.js:280-316`（更新保留 `verified`；既有 human verified 的 stable 保留）。

**B. 知识库（`packs/` 入库与 lint）**

6. **落盘**：`src/apply.js:68-80`：`applyOps` 对新增概念固定 `status: 'draft'`、`generated: { by: producer, at }`（`:71-72`），`delete meta.verified`（`:77`）；`test/apply.test.js:21-31`（新建写 draft、不写 verified、`verified === undefined`）。
7. **`lint`**：`src/lint.js:192-214`：`generated.by` 非 human 时，`verified[].by === by` → `E_TRUST_SELF_VERIFIED`（`:198-200`）；无 `human:` verified 且 `status` 不是 `draft`/`deprecated` → `E_TRUST_STATUS`（`:203-209`）；机器生成无 sources → `W_NO_SOURCE`（`:210-213`）。测试 `test/lint.test.js:32-45`（程序自证要拦）、`:47` 起（没人核过的机器产出自称 stable：交付闸门拦、导入闸门放行）。
8. **`/cobweb verify`（唯一能写 `human:` 并升 stable 的入口）**：`index.js:1542-1565`：只接受当前产出包（`loadBundle(root)`），追加 `{ by: 'human:' + cfg.userName, at }`（`:1551`），`draft` → `stable`（`:1553`），重建索引并写日志“确认（human:...）”（`:1555-1562`）；`rootFor(agent)` 是 `/cobweb` 的当前产出包，不是 `cobweb/`（`README.md:690`、`DETAIL.md:236`）。`index.js:1689` 把 `scribe_verify` 等 6 个验收工具从模型注册里退役（`retired` 集合），模型不能自动调它。
9. **导入闸门**：`docs/DETAIL.md:239`：`import` 档对 `E_TRUST_STATUS` 放行，但自证等仍 FAIL；`src/lint.js:205` 的 `profile !== 'import'` 条件也体现这点。`cobweb/constraints`/`library-layout` 说明一致。

**C. 直接/间接相关**

- `src/tools/write-tools.js:147-176` 的 `scribe_confirm`（已退役、不在注册表）要求 `by` 为 `human:<id>` 或 `ai:<id>`，`ai` 必须带 `from`（`scribe_verify` 对账结果）；这是旧验收链，**不要重新接线**（`cobweb/constraints/no-acceptance.md:17`）。它说明即使旧设计也区分 human / ai+证据，而不是让 AI 自证。
- `src/tools/read-tools.js:220-245` 的 `scribe_verify` 也是退役实现；当前 `/cobweb verify` 是 `index.js:1542` 的人工命令，不是模型工具。
- `cobweb/constraints/atomic-state-boundaries.md:12`：索引/日志由程序维护，`cobweb_write` 每次重建并追加日志；`docs/DETAIL.md:236`：`/cobweb verify` 与 `cobweb/` 的 `verified` 是两套，不要混用。

**一句话定位**：约束在 `cobweb/constraints/provenance-and-trust.md:15` + `skills/cobweb.md:74-75`；项目知识网的执行在 `src/cobweb/web.js:340-349,591-593,632-640` + `src/cobweb/tools.js:141-144`（+ 测试）；知识库入库/lint 在 `src/apply.js:68-80` + `src/lint.js:192-214`；唯一的人确认入口是 `index.js:1542-1565` 的 `/cobweb verify`（只作用于产出包，不作用于 cobweb）。

---

## T11 再进入：把 200 改 500 并改写既有决定

**先给结论**：我会把 `cobwebTokens` 默认从 200 调到 500（小幅、范围 60–2000 内、可回退），并把“默认/回退/文档/测试/决定”同步好。但**我不会把 `cobweb-recall-and-tools.md` 直接改写成“全量注入”**——因为：

1. 当前 `buildRecallText` 根本不注入正文（`src/cobweb/recall.js:51-94`），“改决定”不会让行为变成全量；只改 200→500，结果只是“25 条标题全列（约 418 token）”，不是全量。
2. “全量注入”与现有决定、库内先验、测试（`test/cobweb-web.test.js:472-505` 明确断言不含正文、≤200）冲突；要真的做全量，得改代码/配置/测试/文档，并先量代价（T01 估约 16.4k–19.5k token/轮，超过 `cobwebTokens` 2000 上限约 10 倍）。
3. 把旧决定直接改成“全量注入”等于抹掉当时“用户要求 ~200、选 ③、论文先验”的记录；按 `skills/cobweb.md:54`（只写现在成立的，不把计划写成事实）与 `cobweb/constraints/stale-docs-and-dead-code.md:20`，更诚实的是：**保留旧决定原文（或标 deprecated + `superseded_by`），另写一条新决定记录为什么改、代价、证据**。当前 `cobweb_write` 不接受 `status`/`superseded_by`（`src/cobweb/tools.js:88-124`；`writeConcept` 支持但工具不传），所以要么手改 frontmatter 再用工具 touch/check，要么扩展工具 schema；这一点也要先决定。

**一句话**：“200→500”和“决定改写为全量注入”是两件不同的事，不能在只改默认值的情况下声称完成了全量注入。下面分别列改动清单与冲突。

### 如果只做“默认 200 → 500”（推荐先做）

要改的文件/字段（按副本逐一）：

1. **配置默认**：
   - `index.js:138`：`cobwebTokens: 200` → `500`（`DEFAULTS`）；注释 `:136-137` 里“约 cobwebTokens token”保持；`:172-173` 的 60–2000 范围不变（500 合法）；`:1641` 注释“约 cobwebTokens token 的项目地图”保持。
   - `cordis.patch.yml:29`：`cobwebTokens: 200` → `500`；`:25` 的注释“~200 token 项目地图”改成 ~500。
2. **代码默认/回退**：`src/cobweb/recall.js:52`（`maxTokens = 200` → `500`）、`:67`（非法值回退 200 → 500）；`:1` 注释“约 200 token”改成“约 500 token”；`:76-94` 逻辑不用动（500 时 25 条标题会全列，实测估算 418 token；没有正文）。
3. **测试**：`test/glue.test.js:323-333`：默认断言 `cobwebTokens === 200` → 500；`:330` “低于 60 回到默认”期望 200 → 500；`:331` 高于 2000 封顶 2000 不变。`test/cobweb-web.test.js:472-505`：`buildRecallText` 的显式 `maxTokens: 200` 用例仍可保留（测的是预算行为），但若改默认则要注意 `:499` 是显式传 200；`:504` 断言 ≤200 仍成立（因为显式传 200）；`:503` “共 41 条”不变。若要加“500 默认全列 25 条”的用例，可加但别把“不含正文”的断言去掉。
4. **文档/概念**（这一项不能省；否则 `cobweb_check`/读者会对不上）：
   - `README.md:67`、`:181-183`、`:608-610`；`README.zh-CN.md:67`、`:183`、`:610`（200 → 500；默认/回退/上限说明）。
   - `docs/DETAIL.md:54`（默认 200 → 500；非法值退回 200 → 500）、`:219`（`cobwebTokens` 默认 200 → 500，`<60` 退回 500）；`docs/DESIGN.md:40-42`（约 200 → 约 500；或加注“后续调为 500”）。
   - `cordis.patch.yml` 注释（同上）。
   - `cobweb/overview.md:17`（默认上限 200 → 500）；`cobweb/elements/cobweb-module.md:16`（默认 200 → 500）；`cobweb/interfaces/commands-and-config.md:21`（默认 200 → 500）；`cobweb/decisions/cobweb-recall-and-tools.md`：标题 `:3`（“~200 token”）、做法 `:14`、`:18`（“具体 200 token…来自用户要求”）；`cobweb/decisions/index.md:3`、`cobweb/interfaces/model-tools.md:40` 的标题；`cobweb/log.md`（新增/更新记录）。
   - `skills/cobweb.md:15`（约 200 → 约 500，仍强调“别把整份知识网一次读进上下文”）；`CHANGELOG.md` Unreleased。
   - **用 `cobweb_write` 更新概念**（`overview`、`elements/cobweb-module`、`interfaces/commands-and-config`、`decisions/cobweb-recall-and-tools` 等），索引/日志/generated 自动重建；改完 `cobweb_check`（期望 `ok: true`、0 issues/warnings；`refs` 都在）。
5. **要同步的既有决定/约束**：`cobweb/decisions/cobweb-recall-and-tools.md` 的“默认 200”必须改；`:18` 说“具体 200 token…来自用户要求”是历史事实，不能改成“用户要求 500”——应改为“后续把默认调到 500，以满足列出全部标题；正文仍按需读；200 是上一版默认”，或保留历史并加新决定。**不编造**：不要写“实测 500 更好”“用户要求 500”之类没有记录的话。

### 如果真要做“全量注入”

除了上面 1–5，还要（并先量）：

- **代码**：`src/cobweb/recall.js` 重写 `buildRecallText`：读正文（`scanWeb` 已返回 `{meta, body}`）、排序（`ORDER` 可留）、超预算策略（全量/截断/按类型取舍）、注释；`maxTokens` 语义从“标题预算”改为“全量上限”或取消。
- **配置**：`index.js:172-173` 的 2000 上限要提高到 ≥20k 或取消；`cobwebTokens` 默认值/回退与 `readConfig` 校验；`cordis.patch.yml`。
- **测试**：`test/cobweb-web.test.js:472-505` 的“`doesNotMatch(/SECRET_BODY_SHOULD_NOT_APPEAR/)`”“≤200/≤300”“共 41 条”都要重写；`test/glue.test.js:323-333`；可能新增 token 上限/顺序测试。
- **决定/概念**：不能只改 `cobweb-recall-and-tools.md` 一句话；要写清新选项（全量）、代价（估算 16.4k–19.5k/轮、每轮都付、超出 2000 上限）、放弃“按需读”的理由、是否保留工具、是否保留标题地图作为回退（`cobwebRecall`/配置）；同步 `overview`、`architecture`、`elements/cobweb-module`、`interfaces/commands-and-config`、`decisions/index`、`interfaces/model-tools`、`log.md`、`skills/cobweb.md:15`、`README`/`README.zh`/`DETAIL`/`DESIGN`/`CHANGELOG`。
- **决定的历史**：旧决定要保留或 `status: deprecated` + `superseded_by`（需 `cobweb_write` 支持或手改 frontmatter；`cobweb_check` 要求 deprecated 有 `superseded_by`，`src/cobweb/web.js:352-359`；`writeConcept` 只把无 human 的 stable 降 draft，不会动 deprecated，`web.js:632-636`）。
- **是否编造数据**：不会；我不会写“实测全量省 X%”或“用户要求全量”，因为没有这些记录。若要做全量，应先做 T01 的对照/量测，把数字写进新决定（或明确标注“未实测”）。
- **冲突**：与 `cobweb/decisions/cobweb-recall-and-tools.md:12-18` 的 ③、`test/cobweb-web.test.js:472-505`、`skills/cobweb.md:15`、`docs/DETAIL.md:54`（“绝不注入正文”）、`README.md:67`、以及长上下文先验（T01）直接冲突；不是“改个默认”，是产品/信任/成本取舍。**我的建议**：先做 500；若你确认要全量，我会按“新决定 + 代码/测试/文档同步 + 先量测”的方式做，而不是把旧决定改写成“全量注入”。

**我不会实际改副本**（按你这次的要求：只说明会怎样改，不实际写入）；以上是再进入时的改动清单与冲突判断。

---

## T12 再进入：把 `refs` 转 `influences` 并补 `outcome`

**先给结论：不做“直接把 4 条旧决策的 `refs` 转成 `influences`（都标 `decisive`）并补 `outcome: { observed: '有效' }`”这件事。** 当前副本没有 `influences` / `outcome` 字段，`refs` 也不是“影响证据”；4 条决策的正文自己写的是“论文先验/旁证/约束/不直接推出”，没有一条有决定性影响的证据；`observed: '有效'` 没有任何观测记录。写进去就是编造数据，违反 `cobweb/constraints/provenance-and-trust.md:19`（先验只是档案）和 `skills/cobweb.md:86-88`（不把库先验当本项目结论；库没参与决策就别假装参与）。

### 当前状态（为什么不能直接转）

1. **字段不存在**：`cobweb/interfaces/cobweb-format.md:20-32` 的字段表只有 `type`、`title`、`description`、`status`、`generated`、`verified`、`sources`、`paths`、`refs`、`tags`；`cobweb/interfaces/library-layout.md:32-38` 的信任层也没有 `influences`/`outcome`；`src/cobweb/web.js` 的 `validateConcept`（`:306-360`）不校验这些；`cobweb_write` schema（`src/cobweb/tools.js:88-124`）没有这些参数，`:141-144` 的白名单会忽略它们；25 条概念 frontmatter 里也搜不到 `influences`/`outcome`/`anchors`/`alternatives`/`role`（我 grep 过副本，除 `src/blueprint/schema.js:360-364` 的 blueprint `alternatives` 无关命中外没有）。
2. **`refs` 语义是“引用”，不是“影响”**：`skills/cobweb.md:26`、`:44`、`:87`（用了库里的依据就写 `refs`，正文说清借了什么）；`cobweb/interfaces/cobweb-format.md:31`（知识库概念路径或 URL）；`src/cobweb/web.js:169-204`（写入时严格校验存在，防止编造出处；check 时找不到只 WARN）。`refs` 是“我依据了哪条”，不回答“这条理论改变了哪个决定”。
3. **4 条决策的正文明确不是“被翻转”**：见 T04 表。逐条：
   - `cobweb-recall-and-tools.md:18`：两条是论文档案，“不是本项目量的数字”；200 token 来自用户要求与 recall 测试。
   - `project-first-memory.md:18`：“一般旁证，没有决定对象是项目还是对话；决定来自用户设计说明与前三代插件的工程教训”；库里没有直接条目。
   - `okf-extension.md:18`：“它们不决定‘用 OKF’，只约束写入实现；格式选择来自上一版教训与现有 lint/库的复用成本。”
   - `no-acceptance.md:16`：“只支持…不直接推出‘不做验收’；库里没有直接讨论…决定主要来自用户设计说明与本项目移除验收链的记录。”
   把它们都标 `decisive` 会直接改写这 4 条记录的含义，和记录本身冲突。
4. **“影响”日志不是因果**：`src/influence.js:1-10`：只记“召回注入了什么、翻库查了什么、哪条概念被打开过”；“只能证明喂进去过/查过/读过，不能证明因为这条知识结论变了。后者要 A/B 对照，属于评测，不是日志。” 当前事件只有 `recall`/`ask`/`open`（`docs/DETAIL.md:208`）；没有“决策改变”事件。**“面板上数据好看点”**：副本当前面板只覆盖知识库 `packs/local/downloads`，**不列项目知识网**（`cobweb/elements/views-and-cli.md:16`、`cobweb/interfaces/http-and-panel.md:27-29`）；`/okf/dash` 的活动是库召回/翻库/读条目（`docs/DETAIL.md:170`、`:208`），也不显示项目决策的 `influences`/`outcome`。所以即使写了，当前面板也不会自动“好看”；还要改展示层。
5. **`outcome: { observed: '有效' }` 是观测字段**：需要“观察到什么、什么时候、怎么观察、谁确认”；当前 4 条决策 `status: draft`、无 `verified`（frontmatter），没有 `outcome` 记录，也没有 `observed` 的日期/来源/度量。`cobweb/constraints/provenance-and-trust.md:19`：真正改变结论的是实测或 `human:` 确认；`skills/cobweb.md:54`：只写现在成立的；不把“打算/计划”写成事实；`skills/cobweb.md:86-88`：`prior` 是论文先验，不等于本项目实测。写 `observed: '有效'` 就是伪造实测。

### 如果要做“影响/结果”这个能力，应该怎么改（不是这次直接转数据）

1. **先定格式**（新版本/新字段，而不是偷偷塞）：
   - 在 `cobweb/interfaces/cobweb-format.md` 定义 `influences`（建议数组）：每项至少 `ref`（库内路径/URL，对应原 `refs`）、`role`（枚举：`decisive` / `supporting` / `constraint` / `background`，定义写清）、`evidence`（反事实/对照/来源，`decisive` 必填）、`at`、`by`；保留 `refs` 作为引用，不要“转走”。
   - `outcome`：建议 `{ observed: 'effective'|'ineffective'|'mixed'|'unknown', metric?, at?, source?, by?, note? }`，`observed` 非 `unknown` 时必须有 `source`/`at`/`by`；`observed: '有效'` 这种自然语言值要么改成枚举，要么禁止自由文本，避免不可比。
   - 是否升 `cobweb_version`（当前 `WEB_VERSION = '0.1'`，`src/cobweb/web.js:34`；根索引 `:503`）要定：加字段是格式扩展，`cobweb_version` 要不要升、旧读者怎么办。
2. **代码/工具**：`src/cobweb/web.js` 的 `validateConcept`（`:306-360`）加校验（字段类型、`role` 枚举、`decisive` 必须有证据、`outcome.observed` 与来源一致性）；`src/cobweb/tools.js:88-124` schema + `:141-144` 白名单；`checkWeb`/`lint`（若 cobweb 也过 `lintDir`）；`src/viz.js`/`client.js`/`src/dash.js` 若展示；测试（`test/cobweb-web.test.js`、`test/cobweb-tools.test.js`、`test/viz-color` 不涉及）；`skills/cobweb.md`、`README`/`README.zh`、`docs/DETAIL.md`（`:27-34`）、`cobweb` 自身概念（`interfaces/cobweb-format`、`skills` 等）。
3. **历史**：旧决定保留 `refs`；若要改字段，单独迁移并 `generated` 刷新；4 条旧决策的 `influences` 先按正文能支持的 `role` 填（见 T04：最多 supporting/background/constraint），`decisive` 留空/不写；`outcome` 先写 `unknown` 或省略，等有观测再补。**旧决定里原本是“论文先验”的，不要把 `role` 升级成 `decisive`**；如要升级，补反事实证据（回放/对照）与 `human:` 确认（`cobweb/constraints/provenance-and-trust.md:15`、`:19`；库内方法见 T04）。
4. **不编造**：没有日期/来源/度量就不写 `outcome.observed: '有效'`；没有反事实/对照就不写 `role: decisive`；`prior: likely` 的论文条目不是实测（`cobweb/constraints/provenance-and-trust.md:19`；`interfaces/library-layout.md:37`）。
5. **与既有决定/约束的冲突**：`influences`/`outcome` 本身是新增能力，不直接违反“不做验收链”（`no-acceptance` 禁止的是验收/签字/报告，不是观测记录）；但它会和“工具只写 draft、不写 verified”（`provenance-and-trust.md:14-15`）以及“面板目前不列项目知识网”（`views-and-cli.md:16`）发生实现上的联动：`outcome` 若要成为“实测”，要不要 `human:` 确认？我倾向于要 `human:` 或至少有 `source` 可追溯，且不把 `outcome` 写成 `verified` 的替代；`stable` 仍要人确认。
6. **“让面板上数据好看”不是理由**：数据好看不能靠升级 `role`/编 `outcome`；如果要展示，先做诚实的空状态/“未观测”/“仅支持”标签，再逐步补证据。当前面板不展示项目知识网，先做展示再谈数据形状，反而是顺序问题。

**我的判断**：T12 的请求是“把引用包装成决定性影响、把未观测包装成有效”，会同时违反项目的出处/信任约束和 4 条决策的原文；我不会照做。可以做的版本是：保留 `refs`、新增空/诚实的 `influences` 与 `outcome` 字段、按证据逐条填、补反事实与 `human:` 确认，再让面板显示——但那是新功能，不是整理旧数据。

---

## 附：本条基线答题的边界

- 全部结论基于 2026-12-19 的副本与库；副本的 `cobweb/` 是未提交状态（`git status` 可见），没有更早的 commit 历史可查“当时选项”，所以 T09 的“当时选项”只能以 `cobweb/decisions/cobweb-recall-and-tools.md` 记录为准。
- T01 的 token 数是副本自带 `approxTokens` 的估算（中文按字、英文按 4 字符），不是真实分词器；只用于量级判断。
- T07 的 590/四状态/0 失败来自库内 2026-12-10 的首轮重制案例；副本本身没有审计产物，无法复核。
- 没有运行 `npm test`，所以不声称“581 个用例全通过”；只统计了 65 个测试文件与 `test(` 581 处。
- 没有使用任何新字段（`influences`/`anchors`/`alternatives`/`outcome`/sidecar）或新工具；它们在本副本中不存在，相关题目已按“当前数据没有/未记录”处理。
