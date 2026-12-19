# 04 工具、并发与迁移（P4）

状态：P4 细化稿，可直接实现；**未改代码/测试/数据**，只做了只读实测（含 3266 个 frontmatter、27 个含反斜杠的旧文件、现有测试/注册表）。写域：`docs/plans/04-tools-and-concurrency.md`。日期：2026-12-19。
输入：`00`、`01`（P1）、`02`（P2）、`03`（P3）、`05`（P5）、`docs/NETWORK.md`、现有 `src/cobweb/*`、`src/lock.js`、`src/tools/*`、`index.js`、`skills/cobweb.md`、`test/*`、`cobweb/` 25 概念/4 决策、库 12 案例与 27 个含转义的旧 frontmatter，以及库条目（§9）。
硬约束：无 git/公开链接；不设计验收/报告/签字/闸门；保留 OKF；项目优先；案例/理论只读；`ok` 只表示无 FAIL；本文件的“测试全绿/行为断言”不是验收结论。工具面/锁/迁移以本文件为最终口径，其余按 01/02/03/05。

## 0. 结论（最终决定）

1. **模型工具 4 个**：`cobweb_find` / `cobweb_show` / `cobweb_write` / `cobweb_check`；过渡窗口再注册 2 个别名 `scribe_ask`→find、`scribe_show`→show（同一实现、一版）。`cobweb_link` 第一版不做；`scribe_list/lint/case/build/fill` 退役，已退役的 `scribe_verify/check/confirm/plan/project/report` 实现一并删除。
2. **一套实现，薄适配**：`src/cobweb/{search,show,write,check,resolve}.js` 是纯核心；工具只做参数白名单、activity、会话绑定与错误包装。`findConcepts`/`showNode`/`readAnchorSlice`/`queryEvidenceEdges` **永不写** activity/overlay/basis；写入只由 `cobweb_write`、命令、P5 的 `/okf/net/overlay` 做。
3. **写事务**：`cobweb_write.execute` 变 `async`，在 `withBundleLock(webDir)` 内完成“读回→合并→校验→预计算全部 next-state→`if_match`→批量落盘→`basis`→索引→日志→post-check→会话绑定”。**只对 FAIL 抛**；WARN 随结果返回。校验/冲突/锁失败零落盘；I/O 失败按已写文件回滚，回滚也失败报 `E_COMMIT_PARTIAL`。
4. **冲突**：`if_match` 接受现有文件 `generated.at` 或 `sha256:<64hex>`；不符抛 `E_CONFLICT` 且不写；**不自动重试**，skill 要求重读后重写。新文件带 `if_match` 一律 `E_CONFLICT`。
5. **锁**：复用 `src/lock.js` 的 `withBundleLock`（默认 `os.tmpdir()/dsh-cobweb-locks`，30s 租约+心跳，同进程排队、跨进程 `E_LOCKED`）。项目/案例锁归 P2/P4；用户状态锁（registry/bindings/overlay）归 P3；**锁序固定：项目/案例锁 → 状态锁**，状态锁内绝不取项目/案例锁。`find/show/check` 不取锁。`remove` 同项目锁。
6. **决策 append-only**：不 remove 决策、不把 Decision 改成别的 type（`E_DECISION_REMOVE`）；改 `question_key/choice/options/decided_at` 成功但 `W_DECISION_CHANGED`；取代用新文件 + 旧文件 `status: deprecated` + `superseded_by`；`decided_at` 不自动改。
7. **`cobweb_find`**：`scope` 四值（`library`=case+theory、`both`=all 别名一版）；过滤 `family`/`question_key`/`kind` 为 AND（缺该字段的桶不返回）；空 query 仅在有收窄（`scope` 非 all 或任一过滤）时列清单；`top` 工具有效 1–30、核心上限 200（给 P5 做 facets/收窄）；记 `find`。
8. **`cobweb_show`**：节点/锚点切片；案例只给概览/决定/锚点（不返整篇）；理论给正文切片+版本状态；项目给正文/决策字段/锚点；`max_chars` 默认 2000（200–8000）；记 `open`；旧摘要理论包 `resolved:false` 不崩。
9. **`cobweb_check`**：默认 `scope=project`；`case|all` 才含旧案例 WARN；`data_readiness` 始终全量；`ok` 只对本 scope 无 FAIL；不写任何项目/案例/理论/overlay/activity；只有 `ok` 与结构问题，不产出“通过/报告”。
10. **YAML**：修 `\`/`"` 转义、引号扫描、flow 内引号与冒号切分；写入拒绝结构化字段含 `\r`/`\n`/`\0`（`E_YAML_UNSAFE`）；旧 27 个含 `\"` 的库文件只改变解析出的显示串（不写字节、不改 ID/digest），`cobweb/` 0 个反斜杠。
11. **skill**：只留 `cobweb.md`（重写，~125–145 行，版本 `0.3.0`）；`okf.md`/`blueprint.md` 不恢复；`/blueprint` 只留 `lint` 一版；`policy.js`/`write-tools.js` 删除、`tools/pre-execute` 钩子移除。
12. 验收口径 = 行为断言 + 测试全绿；`check` 全绿≠内容正确（`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 为本项目实测反例）。

## 1. 对 01/02/03/05 的纠错与接口冻结（直接执行）

| # | 出处/原说法 | 冲突或错误 | 最终决定（P4） |
|---|---|---|---|
| 1 | 01 §4/§5 vs 03 §0.1/§6 | 01 把旧案例 WARN 与项目检查混写、`W_BASIS_STALE` 按“当前可解析” | 按 **03**：`cobweb_check` 默认 `project`；旧案例 WARN 走 `scope=case\|all`/`case check`；`W_BASIS_STALE` 按**记录版本**对账，包更新只 `W_THEORY_VERSION_STALE`；`data_readiness` 仍全量 |
| 2 | 01 §2.4 `W_OVERLAY_SCOPE` vs 03 §4/05 §4 | 写越界边：01 说保留并 WARN；03/05 说写拒绝 | 写路径（`appendOverlayOp`/POST）越界 → `E_OVERLAY_EDGE` 拒绝；读旧文件越界 → `W_OVERLAY_SCOPE` 保留但不展示（01 表述作废） |
| 3 | 03 `appendOverlayOp` vs 05 POST | 03 未定返回形状、锁对象、`by`、scope 检验 | 冻结：`appendOverlayOp({scope,op,...payload,by,now})` → `{overlay,changed,warnings}`，失败抛带 `.code` 的 Error；**状态锁**（`withBundleLock(stateDir())`）内读改写；`by` 由调用方服务端确定（POST/命令都 `human:*`，HTTP 永不接受 `ai:`；schema 仍允许 `ai:` 供离线/未来）；scope 对象本机不可解析 → `E_NOT_FOUND`（05 转 404），端点不可解析 → 保留 + `W_OVERLAY_UNRESOLVED`；`add_edge` 至少一端在 scope 内；`note_seq` 只增；`E_LOCKED` → 05 转 409 |
| 4 | 03 §1.3 “面板切项目=显式绑定” vs 05 §3 | 05 明确面板只写 `sessionStorage` + `?project=`，不调写端点 | 按 **05**：面板不改服务端绑定；`bindings` 只由工具/`/cobweb project use\|init` 写；`resolveProject` 仍按 03 显式>session>default，`stale` 不回落 |
| 5 | 03 `bindings` vs 05 | 03 未区分显式 `root`；未定绑定失败是否影响写 | 冻结：`cobweb_write` 成功后在项目锁内 best-effort 绑 session+default（失败只 `notes`，不改写结果）；`find/show/check` 仅在**未显式传 `root`** 且读到合法 basis 时更 session（不建 basis、不改 default）；显式 `root` 不重绑（与 05 `?project=` 一致）；状态锁在 P3 `state.js`/`overlay.js`，P4 只调用 |
| 6 | 05 纯函数 vs 03 activity | `/okf/net/search`、`find` 若都记会双记 | 核心函数不记；**只有**工具 handler 记 `find`/`open`（`source:'tool'`）、`/cobweb ask` 记 `search`（`command`，且不调 `cobweb_find`）、`/cobweb lib show` 记 `open`（`command`）、05 端点记 `search`/`open`（`panel`）；`state/project/列表/索引/graph/check/write` 不记；`/cobweb ask` 仍写库 `.state/influence.jsonl` 旧账本（不重复进 activity 两行） |
| 7 | 01 `top`≤30 vs 05 候选上限 200 | 05 要在候选中做 facets/role/anchor_kind 收窄 | 核心 `findConcepts` `top` 1–200（每桶）；工具 schema/execute 夹到 1–30；05 直接调核心传 200 并自行收窄（05 的空 query 自检更严：无过滤/引用即拒，由 05 执行）；`find` 卡片带 `roles`/`anchors[].kind`/`question_keys`/`trust`/`version` 供 05 聚合 |
| 8 | 02 `loadCase` vs 04 show vs 05 `/anchor` | 三处可能各写切片/聚合 | **02 拥有** `discoverCases`/`loadCase`/`collectCaseDocs`/`collectTheoryDocs`/`packDigest`/`readAnnotations`/`validateCaseFile`/`caseCheck`；**04 拥有** `showNode`、`readAnchorSlice`、`queryEvidenceEdges` 并复用 02/03 loader；05 的 `/anchor` 复用 `readAnchorSlice`、`/case` 复用 `loadCase`+`queryEvidenceEdges`（或自行遍历，但不得另写切片/解析）。旧案例 `#aN` 取 sidecar（标 `inferred:true`），`#dN` 取文件并合并 sidecar 推断字段；新式取 `case.md`/`anchors` |
| 9 | 01/现有工具 vs 03 §5 | 当前 `cobweb_write` 不接受 `status`/`superseded_by`，测试还断言“不认 status”；03 却要求用它设 `deprecated`+`superseded_by` | 加 `status`（`draft\|stable\|deprecated`）与 `superseded_by`；仍**永不接受** `verified`/`generated`/`at`（未知参数 `E_ARGS`）；`stable` 无 human verified 仍落 `draft`；`superseded_by` 仅 `deprecated` 允许，否则 `E_FIELD_NOT_APPLICABLE`；旧决策首次更新须合并出 `question_key/choice/why`；改 Decision type 或 `remove:true` → `E_DECISION_REMOVE`；`W_DECISION_CHANGED` 字段扩为 `question_key/choice/options/decided_at`（03 三字段 + 决定时间） |
| 10 | 03 §1.1/§5 “I/O 中途失败不回滚” vs 任务“失败不得部分落盘” | 03 接受半写；本任务要求一致性 | 改为**预计算 + 回滚**：全部目标内容先在内存算好并校验；落盘逐个 `writeAtomic`，任一失败按内存旧内容回滚已替换/已删除文件；回滚成功 `E_COMMIT`，回滚也失败 `E_COMMIT_PARTIAL`（带 `.partial`）；进程被杀/断电不在回滚范围，锁过期接管后由下一次写或 `check` 自愈（03 §1.1 表述更新） |
| 11 | 00 §3 `cobweb_write` 列 `at` | 与 01 的 `decided_at` 冲突 | 不设顶层 `at`；顶层 `decided_at`，`anchors[].at`/`outcome.at`/`review.at` 为嵌套 `at`；传顶层 `at` → `E_ARGS` 并提示 |
| 12 | 01 §4 `W_INDEX_TRUST_STALE` 2 条 vs 02 §0.1 | 实测 5 处/3 文件 | 按 **02**：5 处（`cases/index.md` 2、`blueprints/index.md` 1、根 `index.md` 2）；旧 12 案例 `case/all` 预期 13 条 WARN（6×`W_DECISION_INCOMPLETE`+2×`W_CASE_VERIFY_STALE`+5×`W_INDEX_TRUST_STALE`；若有变化以 P2 为准，P4 测试按 code 计数） |
| 13 | 01 §2.5 未列 sidecar `influences` vs 02 §2.1 | 02 定为可选推断字段 | 按 02：`validateAnnotations` 校验；`show`/`find` 展示为 `inferred`，永不计入 declared/`roles`/证据/basis；P4 `resolve.js` 供 02 校验可解析 node |
| 14 | 03 `overlayFor` vs 05 响应 | 03 返回 `{overlay, issues}`；05 要扁平 `overlay` | 冻结：`overlayFor(scope)` → `{overlay:{schema,scope,updated_at,note_seq,edges,notes,pinned}, issues}`；05 响应写 `overlay:{...overlay, issues}`；`inferred` 取自 `overlay.edges/notes/pinned` |
| 15 | 01 §6 新增码表 | 未含 P4 需要的运行期码 | 新增并回写 01：`E_ARGS`(F)、`E_LOCKED`(F，已存在)、`E_COMMIT`(F)、`E_COMMIT_PARTIAL`(F)、`E_YAML_UNSAFE`(F)、`W_SECTION_NOT_FOUND`(W)；`E_CONFLICT`/`E_DECISION_REMOVE`/`W_DECISION_CHANGED` 沿用 01；`E_ANCHOR_TARGET`/`E_ANCHOR_RANGE`/`W_ANCHOR_FRAGMENT_NOT_FOUND` 在 `show` 里作为“存储数据问题”返回，不抛 |

## 2. 四个模型工具最终契约

通用：`parameters` 均 `additionalProperties:false`；`root` 相对 `exec.agent.session.header.cwd` 解析（缺省 `findProjectRoot`，根不存在/非目录 `E_ROOT`）；`library` 由 `index.js` 外层 `withLibParam` 追加（只读选库，`write/check` 用它解析 `refs`/`influences`/`data_readiness`）；execute 校验白名单（含外层 `library`），未知参数抛 `E_ARGS`（含 `verified`/`generated`/`at`）；抛错为带 `.code`、`.issues` 的 `Error`，消息首行 `CODE 说明`。卡片/`read` 不含绝对路径；`project_id` 只从可读 `basis.json` 取，不创建。

### 2.1 `cobweb_find`

| 参数 | 类型/默认 | 规则 |
|---|---|---|
| `query` | string | 关键词（整句命中低）；trim 后为空时，仅当 `scope≠all` 或 `family`/`question_key`/`kind` 任一非空可列清单；否则 `E_EMPTY_QUERY` |
| `scope` | enum `all`(默认)/`project`/`case`/`theory` + 一版别名 `library`(=case+theory)、`both`(=all) | 值非法 `E_ARGS`；响应 `scope` 回显请求值；`hits` 始终三桶 |
| `top` | number 10 | 每桶上限；execute 夹到 1–30（非数/0 → 10）；核心 1–200 |
| `family` | string | 精确等于 `case.family`；AND 过滤：只留 case 命中（project/theory 无 family → 不返回） |
| `question_key` | string | 须符合 01 语法，否则 `E_ARGS`；只留 project Decision / 案例决定 / 案例级 sidecar 键；theory 与非 Decision 项目概念不返回 |
| `kind` | enum 9 种锚点 kind | 锚点 kind 过滤；只留带该 kind 锚点的 project/case 命中（theory 无锚点 → 不返回）；project 命中保留 `ref`=概念、`anchors` 只列匹配项；case 命中到 `#aN` |
| `include_inferred` | bool false | 只影响顶层 `inferred`（overlay）；不改变 `hits`/评分 |
| `root` | string | 项目根；不传向上找 |
| `library` | string | 外层注入；不传当前库 |

**查询语义**：
- **引用**：`query` 是合法节点/锚点/`read` 路径时先精确解析：解析到 → 单条 `matched:'ref'`、`score:1`（仍受 scope/过滤约束，被滤掉则 0+note）；语法非法 → `E_NODE_ID`；合法但未找到 → 0 命中 + `notes:["引用未找到…"]`。
- **词面**：否则复用 `src/search.js` 同一 IDF/覆盖率打分；**空 query** 列清单：按过滤后的稳定顺序（project 按 type 序/rel；case 按 case_id、`#dN`、`#aN`；theory 按 pack/rel），`matched:'filter'`、`score:0`。
- **匹配主值** `matched`：`ref > question_key > anchor > title > body > filter`（每卡一个主值，可多字段命中）。
- **案例粒度**：每个匹配决定一条 `case:<id>#dN`；锚点匹配到 `case:<id>#aN`；案例级 sidecar `question_keys` 命中且没有决定命中时 `case:<id>`；不同决定/锚点可各出一条（同 case 不折叠成整篇）。
- **排序与分页**：桶内 `score` 降序，平手按 `ref` 字典序；`top` 截断后 `truncated[bucket]`；**不做 offset/游标分页**，超出用过滤收窄（模型）或核心 200 候选（P5 内部）。

命中卡片：`{kind,source(=kind),pack?,family?,ref,read,title,type,description,matched,score,question_key?,question_keys?:[{key,source:"declared"|"inferred"}],question_key_source?,roles?:(influences 声明 role 去重),anchors?:[{ref,at,kind,note}](≤3),trust?,version?,inferred?:false}`。`pack`：theory/旧案例所在包；`family`：case；`read`：project=`cobweb/<rel>`（无 basis 时 `ref:null`）；theory=`<pack>/<rel>`；case 旧=`<pack>/cases/…md`、新=`cases/<id>/case.md`。`trust`=`tierOf` 字符串；`version`：theory=digest、case=`casefile:sha256:…`/`snapshot:sha256:…`、project=`cobweb:sha256:…`。`roles` 只算声明 `influences`（sidecar/overlay 不计）。

返回：`{ok:true,query,scope,root,project_id|null,filters:{family,question_key,kind,include_inferred},hits:{project,case,theory},totals:{project,case,theory,total},truncated:{project,case,theory},inferred:[{scope:{kind,id},edges,notes,pinned}],notes:string[]}`。`notes`：无 cobweb、无库、basis 缺失/损坏（`W_BASIS_MISSING` 等只作 note，不当 FAIL）、过滤后为空、被 `top` 截断、`query` 为未解析引用、activity 写失败、overlay 读失败；`project_id:null` 时 project 命中 `ref:null`。`inferred` 只读命中对象的 overlay scope（project/case/theory），`edges`/`notes` 只留触碰命中节点或其锚点的项，不进 `hits`/证据/评分。
**activity**：`appendActivity({kind:'find',source:'tool',scope:<归一化>,'project_id?','query?','refs':[命中 ref（非 null，≤20）]})`；`scope` 归一化：`library/both→all`，其余原值；`query` 为空则缺省；写失败进 `notes`，不抛。

示例（缩略）：
```json
{"ok":true,"query":"当前态","scope":"all","root":"/p","project_id":"p-…","filters":{"family":null,"question_key":null,"kind":null,"include_inferred":false},
 "hits":{"project":[{"kind":"project","source":"project","ref":"project:p-…/decisions/panel-current-state.md","read":"cobweb/decisions/panel-current-state.md","title":"…","type":"Decision","matched":"title","question_key":"panel.current_state","question_keys":[{"key":"panel.current_state","source":"declared"}],"roles":["decisive","constraint"],"anchors":[{"ref":"…#a1","at":"client.js#L47-L50","kind":"snippet","note":"…"}],"trust":"unverified","version":"cobweb:sha256:…","score":4.21}],
  "case":[{"kind":"case","source":"case","ref":"case:c-5bff981336#a1","read":"ui-design/cases/案例-Carbon-SideNav-当前页与折叠.md","title":"…","type":"Case","matched":"anchor","question_key":"panel.current_state","question_key_source":"inferred","anchors":[{"ref":"case:c-5bff981336#a1","at":"cases/…#L34","kind":"spec","note":"…"}],"trust":"human-reviewed","version":"casefile:sha256:66b6…","score":3.7}],"theory":[]},
 "totals":{"project":1,"case":1,"theory":0,"total":2},"truncated":{"project":false,"case":false,"theory":false},"inferred":[],"notes":[]}
```

### 2.2 `cobweb_show`

| 参数 | 类型/默认 | 规则 |
|---|---|---|
| `ref` | string 必填 | 节点/锚点：`theory:<pack>@<digest>/<rel>`、`case:<id>`/`#dN`/`#aN`、`project:<pid>`、`project:<pid>/<rel>`/`#aN`；或 find 的 `read` 兜底：`cobweb/<rel>`、`<pack>/<rel>`、`cases/<id>/case.md`、旧案例 `legacy_ref`。合法但本机无该对象 → `E_NOT_FOUND`（case/project）；理论包缺/rel 缺/类型为 Case/Blueprint → `resolved:false`+WARN 不抛；语法错（含 `artifact:`、`#dN` 挂非 case、`#aN` 挂 theory、URL）→ `E_NODE_ID` |
| `section` | string | 仅 `project_concept`/`theory`：`L<a>`/`L<a>-L<b>`（1-based 闭区间，越界/格式错 `E_ARGS`）或标题文本（可带 `#`，取该标题至下一个同级/更高级标题，找不到 `W_SECTION_NOT_FOUND` 并回退整篇）；`project` 节点/锚点不接受（`E_ARGS`）；case：只能 `overview`(默认)/`failures`/`checks`；`ref` 已带 `#dN`/`#aN` 又给 `section` → `E_ARGS` |
| `max_chars` | number 2000 | 夹到 200–8000；按 code point 截断；`slice` 带 `shown_chars/total_chars/truncated/max_chars`；截断时 `text` 末尾加一行 `…（已截断：显示 M/N 字符；用 section 或 max_chars 取更多）`（不计入 M） |
| `include_inferred` | bool false | 只填 `inferred`；默认 `[]`，不读 overlay |
| `root` | string | project 节点必需（cwd 兜底）；case/theory 可省（用于反向边/project_id） |
| `library` | string | 外层注入 |

| `kind` | `content`（结构化；不返整篇） | 附加 |
|---|---|---|
| `project` | `{basis,counts:{concepts,decisions,anchors},decisions:[{ref,title,question_key,choice,has_outcome}]}` | `ref=project:<pid>`；`read` 无 |
| `project_concept` | `{text,slice}` + `fields`（完整 frontmatter：Decision 字段、anchors、refs、sources、status、generated、verified、superseded_by、未知键） | `anchors` 同 `fields.anchors`；`edges` 含该决策 `influences`、锚点 `implements`、`superseded_by` 及当前项目/案例里指向它的 `informed_by`；无 basis 时 `ref:null,project_id:null,version:{kind:"cobweb",…}` |
| `project_anchor` | `{anchor:{ref,at,kind,note,from,implements,resolved,target_found,fragment_found,issue},slice,implements:[{ref,title,resolved}]}` | `edges` 含指向该锚点的 `informed_by` 与自身 `implements` |
| `case` | 概览：`{snapshot,source,trust,version,question_keys:[{key,source,evidence?}],decisions:[{ref,id,question,question_key,question_key_source,choice,has_outcome,influence_count,alternatives_count}],anchors:[{ref,id,at,kind,note,inferred,resolved}],failures,checks,counts,readonly:true}`；`section=failures\|checks` 只给对应数组 | `read`=旧 `legacy_ref`/新 `cases/<id>/case.md`；`question_key_source` 旧案例可为 `inferred`；`edges`=各决定声明 `influences` 并集 + 项目反向引用（≤12） |
| `case_decision` | `{id,question,question_key,question_key_source,options,choice,why,decided_at,influences,alternatives,outcome,review,anchors?,sources?,unrecorded:[…]}`；缺失可选字段显式 `null`；旧案例合并 sidecar 推断字段并逐项标 `inferred:true`（`question_key/options/alternatives/influences`），`choice/question/why` 来自文件 | 只给该决定；`edges`=该决定声明 `influences` + 项目反向引用；`#dN` 越界/案例 0 决定 → `E_NOT_FOUND` |
| `case_anchor` | `{anchor:{ref,id,at,kind,note,from,inferred,by?,annotated_at?,resolved,target_found,fragment_found,issue},slice,implements:[…]}` | 切片基准：新式=案例根（`assets/src/…`）、旧 sidecar=包目录、URL=只存不抓（`slice:null,source:{kind:"url",url}`）；`#aN` 不存在 → `E_NOT_FOUND`；`fragment_found:false` → 回退整文件切片 + `W_ANCHOR_FRAGMENT_NOT_FOUND`；目标缺失/越界 → `slice:null` + `E_ANCHOR_TARGET`/`E_ANCHOR_RANGE`（`ok:false`，数据仍返回） |
| `theory` | `{text,slice}`；`fields`：`{type,status,prior,sources,generated,verified}`；`title/description` 顶层 | `version:{pack,digest_used,current_digest,state:"current"\|"stale"\|"missing"}`；旧 digest 且 rel 在 → 显示**当前**正文 + note「依据包版本已变（旧决定保留当时版本）」；`edges`=项目+案例声明 `influences` 反向边（≤12） |

通用返回：`{ok:!issues.some(FAIL),resolved,ref,requested_ref?,kind,title,description?,read,source:{kind,path?,root?,url?},trust:{tier,label,by?,at?,stale?}|null,version:{kind,value,…,state}|null,content,fields?,edges:[{kind:"informed_by"|"implements"|"superseded_by",from,to,role?,effect?,evidence?,counterfactual?,version?,direction:"out"|"in",source:"project"|"case"}],edges_truncated:boolean,inferred:[{scope,edges,notes,pinned}],issues,warnings,notes}`。`edges` 只含声明证据边（不含 `cites`/`based_on`/`same_question`/推断），≤12、超限截断；`trust` 只由 `tierOf` 算（VB6/Maria=`unverified`，`stale:true` 表示有 `verified` 但早于 `generated`）；`version` 含 `casefile:`/`snapshot:`/`cobweb:`/digest。`issues` 说明切片/存储数据问题（`E_ANCHOR_*`/`W_ANCHOR_FRAGMENT_NOT_FOUND`/`W_SECTION_NOT_FOUND`/`W_INFLUENCE_*`）；`ok = !issues.some(FAIL)`；`resolved` 表示 ref 映射到对象。
**activity**：`appendActivity({kind:'open',source:'tool',scope:<project|case|theory>,project_id?,case_id?,refs:[归一化 ref]})`；失败进 `notes`；不写 overlay。

### 2.3 `cobweb_write`

| 参数 | 规则 |
|---|---|
| `path` 必填 | cobweb 内 `.md`；`index.md/log.md`/隐藏/`assets/`/`..` 拒绝（现有规则）；新文件/更新均可；新 Decision 建议 `decisions/<YYYY-MM-DD>-<slug>.md`（写入日≠`decided_at`；文件名不强制，不做自动改名/撞名处理） |
| `type` | 7 类；新建必填（缺 `E_FIELD`）；更新可省；已有 Decision 改非 Decision → `E_DECISION_REMOVE`；非 Decision 转 Decision 须显式 `type:Decision` 并给齐三字段 |
| `title`/`description`/`body`/`paths`/`refs`/`tags`/`sources` | 沿用现有校验；**所有字段整体替换**（数组不做元素合并）；省略=保留；`[]`=清空（写盘时字段省略）；传 `null` → `E_ARGS`（`outcome`/`review`/`decided_at` 只能改写新值，不清空）；`body` 可多行（唯一允许换行的字段） |
| `anchors` | 所有项目概念可写；写 strict：`a1..aN` 连续、`at` 目标存在且在界、kind 枚举、`implements` 仅项目锚点；`[]` 清空；符号/标题找不到只 `W_ANCHOR_FRAGMENT_NOT_FOUND`；`implements` 目标规则见 §2.5 |
| `question_key`/`options`/`choice`/`why`/`decided_at`/`influences`/`alternatives`/`outcome`/`review` | 仅 Decision 可写；非 Decision 带上 → `E_FIELD_NOT_APPLICABLE`；写 strict：`question_key/choice/why` 合并后必填（`E_DECISION_REQUIRED`）；`options` 有则 ≥2 互异且 `choice∈options`；`influences` role/`decisive` 双证据；`version` 可省（已知目标自动钉，写了必须等于当前版本，否则 `E_INFLUENCE_VERSION`）；`W_ALT_NO_EVIDENCE`/`W_REVIEW_NO_OUTCOME` 只 WARN；已存在 Decision 的 `question_key/choice/options/decided_at` 变化 → 成功 + `W_DECISION_CHANGED` |
| `status` | `draft\|stable\|deprecated`；缺省：新建 `draft`，更新保留旧值；`stable` 无 human verified → 实际写 `draft`（返回真实 `status`）；`deprecated` 必须有 `superseded_by`（`E_DEPRECATED`）；`superseded_by` 仅在 `deprecated` 时接受（目标须为已存在概念，否则 `E_SUPERSEDED_BY`） |
| `if_match` | 现有文件的 `generated.at` 精确串或 `sha256:<64hex>`；空串/格式错 `E_ARGS`；不符 `E_CONFLICT`（不写任何文件） |
| `remove` | `true` 时只接受 `path/root/if_match/library`（其余 `E_ARGS`）；Decision → `E_DECISION_REMOVE`（提示新文件 + `superseded_by`）；文件不存在 `E_NOT_FOUND`；概念删除+索引+日志同批；basis 不删条目 |
| `root`/`library` | 同上；`library` 解析 `refs`/`influences`/`implements` 与 basis |

**写顺序（锁内）**：
1. 读回当前概念/`basis`/索引/日志；`basis` 损坏 → `E_BASIS_*` 先失败，不写概念。
2. 合并/归一化/校验（FAIL 抛、WARN 收集；`refs`/`influences`/`implements`/anchors 走 `resolve.js`；`E_YAML_UNSAFE` 在序列化前拦住）。
3. 预计算 next-state：概念字节、`basis`（只增+补空，`basis_updated`）、期望索引集、合并后的 `log.md`、决策变化。
4. `if_match` 比较（不符 `E_CONFLICT`，零落盘）。
5. 批量写（概念→basis→索引→日志；`remove` 为删概念→索引→日志）；失败按旧内容回滚（`E_COMMIT`/`E_COMMIT_PARTIAL`）。
6. 锁内 post-check（project scope）得 `ok/issues/warnings`；项目锁内 best-effort 绑 session+default（失败进 `notes`）；返回。

**WARN 不抛**：`W_ANCHOR_FRAGMENT_NOT_FOUND`/`W_THEORY_VERSION_STALE`/`W_REF_MISSING`/`W_INFLUENCE_UNRESOLVED`/`W_IMPLEMENTS_UNRESOLVED`/`W_PROJECT_UNREGISTERED`/`W_ALT_NO_EVIDENCE`/`W_REVIEW_NO_OUTCOME`/`W_DECISION_CHANGED`；只有 FAIL 抛，且零落盘。
**返回**：`{ok,project_id,path,rel,created,removed:false,title,type,status,generated:{by,at},basis_created,basis_updated:{theory:[],cases:[]},if_match:"matched"|"omitted",root,web,concepts,counts,gaps,issues,warnings,notes}`（`issues`=写后 project check 全量；`warnings`=写时 WARN ∪ check WARN 去重；`remove` 无 `created/status/generated`，`removed:true`）。`E_CONFLICT` 载荷：`{code:"E_CONFLICT",path,expected,actual:"sha256:…",current_generated_at,current_sha256}`（新文件时 current 两项 `null`）。
```json
// 请求（更新旧决策；if_match=当前 generated.at）
{"path":"decisions/cobweb-recall-and-tools.md","question_key":"recall.map_and_tools","choice":"每轮注入入口+标题地图","why":"…","influences":[{"node":"theory:agent-workflow@sha256:a60d…/constraints/手工提示记忆机制不可靠.md","role":"constraint","effect":"把校验放进工具","evidence":"论文先验…"}],"if_match":"2026-12-19T11:20:18.764Z"}
// 返回（缩略）
{"ok":true,"project_id":"p-…","path":"decisions/cobweb-recall-and-tools.md","created":false,"removed":false,"title":"…","type":"Decision","status":"draft","generated":{"by":"dsh-cobweb/0.3.0","at":"…"},"basis_created":true,"basis_updated":{"theory":["agent-workflow@sha256:a60d…"],"cases":[]},"if_match":"matched","issues":[],"warnings":[],"notes":[]}
```

### 2.4 `cobweb_check`

| 参数 | 规则 |
|---|---|
| `root` | 项目根；缺省向上找 |
| `scope` | `project`(默认)/`case`/`all`；非法 `E_ARGS` |
| `library` | 外层注入；只读（不调 `ensureLibrary`） |

返回：`{ok,root,web,scope,checked:{project:boolean,cases:boolean},concepts,counts,gaps,issues,warnings,basis:{present,project_id,updated_at,counts:{theory,cases},stale:{theory:[],cases:[]}},data_readiness:<01 §5 全量>,notes}`。
- `scope=project`：只收项目概念/锚点/Decision/refs/basis 问题（`W_BASIS_MISSING`、`W_BASIS_STALE`、`W_THEORY_VERSION_STALE`、`W_PROJECT_UNREGISTERED` 等）；`scope=case`：只收 P2 `caseCheck` 问题（旧案例 `W_DECISION_INCOMPLETE`/`W_CASE_VERIFY_STALE`/`W_INDEX_TRUST_STALE`/`W_CASE_MISPLACED`/`W_FROZEN_DRIFT`/`W_CASE_FILE_DRIFT`/annotations）+ `W_CASE_*`；`scope=all`：合并去重（按 `code|path|message`）。
- `data_readiness` 三 scope 都全量（按 01 §5，P3 定稿）；`ok=!issues.some(FAIL)`（只对本 scope）；无 web 且含 project → `E_NO_WEB`（`concepts:0,counts` 归零、`gaps` 全空）；只含 case 且无 web 时不报 `E_NO_WEB`。
- **不写**项目/案例/理论/overlay/activity；仅按 §1-5 在 basis 存在且未显式 `root` 时 best-effort 更 session。issues 全部在 `issues` 不抛；`basis` 损坏报 `E_BASIS_*` FAIL；`W_*` 不改 `ok`。

### 2.5 错误/警告（P4 工具面）

| 码 | 级别 | 触发/落点 |
|---|---|---|
| `E_ARGS` | FAIL | 未知/非法参数、scope/kind/question_key/if_match/section 冲突、`remove` 带多余字段、传 `verified/generated/at` |
| `E_YAML_UNSAFE` | FAIL | 任意结构化字段含 `\r`/`\n`/`\0`（`body` 除外）；写前 |
| `E_LOCKED` | FAIL | 另一进程持锁；`write/remove/appendOverlayOp/freeze/add` 不写；05 转 409；skill 提示重试 |
| `E_CONFLICT` | FAIL | `if_match` 不符；载荷见 §2.3；不写 |
| `E_COMMIT` / `E_COMMIT_PARTIAL` | FAIL | 批量落盘失败且回滚成功 / 回滚也失败（`.partial`）；`E_COMMIT` 后状态=写前；`E_COMMIT_PARTIAL` 由 `check`/下次写自愈 |
| `E_NODE_ID` | FAIL | 语法错、非法 scheme（含 `artifact:`/`decision:`/`pack@commit`）、`#dN` 挂非 case、`#aN` 挂 theory、URL 传 show、refs 非 node 的 legacy 路径 |
| `E_NOT_FOUND` | FAIL | show 的 case/project/`#dN`/`#aN`/概念不存在；`remove` 目标不存在；overlay scope 对象不可解析 |
| `E_ROOT` | FAIL | root 不存在/非目录 |
| `E_EMPTY_QUERY` | FAIL | find 空 query 无收窄 |
| `E_DECISION_REMOVE` | FAIL | 对 Decision `remove:true` 或改 type 离开 Decision |
| `W_SECTION_NOT_FOUND` | WARN | show `section` 标题未找到（回退整篇） |
| 01/02/03 其余 `E_*`/`W_*` | — | `E_REF_MISSING`/`W_REF_MISSING`、`E_INFLUENCE_*`/`W_INFLUENCE_*`、`E_IMPLEMENTS_TARGET`/`W_IMPLEMENTS_UNRESOLVED`、`E_ANCHOR_*`/`W_ANCHOR_FRAGMENT_NOT_FOUND`、`E_DECISION_*`/`W_DECISION_*`、`E_BASIS_*`/`W_BASIS_*`、`W_CASE_*`/`W_INDEX_TRUST_STALE`/`W_OVERLAY_*` 等按 01/02/03；show 的存储问题放 `issues` 不抛 |

`refs`/`influences`/`implements` 解析（`src/cobweb/resolve.js`，写 strict/查 lenient；P2/P3/P4 共用；`refs` 只 cites、不升级为影响；`influences` 的 `effect/evidence` 文本里的 `#aN` 不解析）：
- **URL**：只在 `refs`/`sources` 收、不抓；`influences`/`implements` 用 URL → `E_NODE_ID`。
- **legacy 包路径**：只在 `refs` 收（`influences`/`implements` 用 node ID，否则 `E_NODE_ID`）；包已装→文件存在，否则 `E_REF_MISSING`；包未装→写/查均 `W_REF_MISSING`。
- **`theory:`**：包缺→`W_INFLUENCE_UNRESOLVED`/`W_REF_MISSING`；同 digest 缺 rel 或类型为 Case/Blueprint→写 `E_INFLUENCE_TARGET`/`E_REF_MISSING`、查 `W_INFLUENCE_TARGET`/`W_REF_MISSING`；异 digest→允许 + `W_THEORY_VERSION_STALE`；`version` 写了须等于 digest（写 `E_INFLUENCE_VERSION`/查 `W_INFLUENCE_VERSION_STALE`）。
- **`case:`**：已知→节点/锚点/决定须存在（写 `E_INFLUENCE_TARGET`/`E_REF_MISSING`，查 WARN），`version` 自动=`snapshot:sha256:`/`casefile:sha256:`，写了须等；未知→`influences` 须有 `version` 或 `title`（否则 `E_INFLUENCE_UNPINNED`）并 `W_INFLUENCE_UNRESOLVED`；`refs` 未知→写 `E_REF_MISSING`。
- **`project:`**：已注册根可读→节点/锚点存在、版本=`cobweb:sha256:<cobweb 状态摘要>`（自动/校验）；未注册→`influences` 须 `title`（否则 `E_INFLUENCE_UNPINNED`）+`W_PROJECT_UNREGISTERED`+`W_INFLUENCE_UNRESOLVED`；`refs` 未注册→写 `E_REF_MISSING`。
- **`implements`**：仅项目锚点；`case:#aN|#dN`、`project:<pid>/<rel>#aN`、`theory:<pack>@<digest>/<rel>`；裸 `case:`/`project:<rel>` 缺锚点→`E_NODE_ID`；已知目标缺节点/锚点→写 `E_IMPLEMENTS_TARGET`/查 WARN；未知→`W_IMPLEMENTS_UNRESOLVED`；案例锚点写 `implements`→`W_FIELD_NOT_APPLICABLE` 忽略。
- **`basis`** 自动并入来源 = 声明 `influences` + 所有概念 `refs` + 锚点 `implements`（只增/补空，不删；`project:` 与 URL 不进）。

## 3. 迁移表（工具 / 命令 / 测试与消费方）

| 现工具 | 决定 | 实现/替代（一版窗口） |
|---|---|---|
| `cobweb_find` | keep+扩展 | §2.1；核心 `findConcepts`；无别名 |
| `cobweb_show` | **新增** | §2.2；核心 `showNode`；`cobweb_link` 不做 |
| `cobweb_write` | keep+扩展 | §2.3；async+锁+事务；`WARN` 只返不抛；`basis` 自动 |
| `cobweb_check` | keep+扩展 | §2.4；`scope`+`basis`+`data_readiness` |
| `scribe_ask` | **alias 一版→退役** | 只包装 `findConcepts`（`scope:'library'`、`top` 默认 20、夹 30、返回与 find 同形）；`notes` 提示改用 `cobweb_find`；activity=`find/tool/scope:all`；旧 `{total,hits}` 形状不再保留 |
| `scribe_show` | **alias 一版→退役** | 只包装 `showNode`：`{ref}` 直通；旧 `{slug,file}`：`cases/<x>.md`→旧案例 `case:<id>`，否则 `theory:<pack>@<digest>/<file>`；`{slug}` 包摘要（列表动作）**不再支持** → `E_ARGS` 指向 `cobweb_find({scope:'theory',family})`/`/cobweb case list`/`/cobweb lib list`；activity=`open/tool`；`family` 仅兼容收参不生效 |
| `scribe_list` | 退役 | 面板；`/cobweb case list`、`/cobweb lib list`；`cobweb_find({family/question_key/kind})` 空 query 列清单 |
| `scribe_lint` | 退役 | `/cobweb lint`（库/包）；`/cobweb case check`（案例）；`cobweb_check`（项目） |
| `scribe_case` | 退役 | `/cobweb case check\|freeze\|add\|list`（P2）；模型不再生成骨架 |
| `scribe_build` / `scribe_fill` | 退役 | `/blueprint build\|fill` 同步下线；蓝图只读保留；`/blueprint lint` 一版 |
| 已退役 6 个（`scribe_verify/check/confirm/plan/project/report`） | 不恢复，删实现 | `verify` 的人确认归 `/cobweb verify <路径>`；`check` 归 `/blueprint lint`/`case check`；其余脚本留 `tools/blueprint/*.mjs` 无入口 |

**命令**：
- `/cobweb` 保留 `ask`（核心+`appendInfluence`+`appendActivity(search,command)`，不调工具）、`ingest`、`lint`、`verify`、`viz`、`map`、`lib`（`lib show` 加 `open/command` activity；其余不变）、`status`、`eval`、`why`；`hint` 同步（不列已退役项，`link/note/pin` 标可选）；`/cobweb run` 仍不存在。
- 新增 `project init|status|list|use`（P3）、`case list|check|freeze|add`（P2）、`link|note|pin|unpin`（薄包装 `appendOverlayOp`，`by:"human:"+cfg.userName`，scope 取当前项目端/命令所指端，不写项目/evidence/basis，不记 activity）。
- `/blueprint` 只留 `lint`（无参数=当前库；只读；不扫 `<lib>/cases/`）；`build|fill|case` 返回错误并指 `/cobweb case …`/蓝图只读；删 `packForFamily/needsPack` 分支。
- **清理**：删 `src/tools/write-tools.js`、`src/tools/read-tools.js`、`src/tools/policy.js`、`tools/pre-execute` 钩子、`retired` 集合；别名移到 `src/cobweb/aliases.js`；`index.js` 只注册 4 工具 + 2 别名；`inject` 不变；`cobweb_*` 不弹窗（校验+锁+日志+事务替代）。
**测试/文档同步**：`glue.test.js` 注册 6（窗口）/命令/`/blueprint`；`scribe-tools.test.js`、`write-tools.test.js` 删；`glue-web.test.js` 的 skill 断言交给 P5 按 §6 更新；`client-wiring.test.js` P5 重写、P4 不改 `client.js`；脚本测试（`blueprint/fill-merge/plan/confirm/verify-sign/project-pipeline/family-collision`）保留；`docs/DETAIL.md`/`DESIGN.md`、`cobweb/interfaces/{model-tools,commands-and-config,http-and-panel}.md`、`cobweb/elements/{views-and-cli,cobweb-module,integration-shell}.md`、`cobweb/constraints/stale-docs-and-dead-code.md`、`procedures/test-lint-release.md` 随实现同步；旧决策 `cobweb-recall-and-tools.md` **不改**，P4 落地同一次改动用 `cobweb_write` 新建 `cobweb/decisions/<写入日>-tool-set.md`（`question_key: recall.tool_set`；正文写为何加 `cobweb_show`、3→4、为何不做 `cobweb_link`；`refs`/`influences` 只记真实；无反事实/outcome 留空；`## 相关` 链回旧决定）。

## 4. 锁、并发与冲突

- **复用性**：`withBundleLock(dir, task, {lockRoot,ttlMs,now})` 的 `task` 可 async；`execute` 改 `async` + `await withBundleLock(webDir, …)`；`withLibParam` 的 `withLibrary`（`AsyncLocalStorage.run`）会原样返回 Promise，无需改；`writeConcept`/`removeConcept`/`rebuildIndexes`/`appendLogFile` 不内层取锁（否则同 key 死锁）。`cobweb_write` 不用 `lockRootOf()`（库 `.state/locks`）；用默认 tmp 锁根；`createCobwebTools({lockRoot,lockTtlMs})` 可注入供测试（不暴露给模型）。`cobweb_check/find/show` 同步/不加锁。
- **锁键与锁序**：项目=`path.resolve(webDir)`；案例=`<lib>/cases`（P2 `freeze`）；状态=`stateDir()`（P3：registry/bindings/overlay/`cases.json`）。锁序 **项目/案例 → 状态**；没有任何路径在状态锁内取项目/案例锁。`appendOverlayOp` 只取状态锁；`bindSession` 只取状态锁；`cobweb_write` 持项目锁后调 `bindSession`（状态锁）；`/cobweb project init` 持项目锁后写状态；`freeze` 只案例锁；`add` 只状态锁。跨键互不等待（`lock.test.js` 已有）；同键同进程排队；跨进程立即 `E_LOCKED`（不等待、不丢写，调用方重试）。
- **锁文件**：`os.tmpdir()/dsh-cobweb-locks/<sha1(绝对锁键)[:16]>.lock`（`O_EXCL`、0600、pid+nonce、30s 租约、10s 心跳、释放只删自己 nonce）；不放项目/库/状态目录；崩溃后 30s 可接管；残留 `.tmp-<pid>` 不在 `.md` 扫描范围，提交时清理本次 tmp。
- **写事务（`writeConcept` 同步核心 + 工具层 async 锁）**：`planWrite` 在内存算全量 next-state（概念字节/`basis`/索引集/日志）；`commitBatch({writes,deletes},{writeAtomic})` 逐文件 `writeAtomic`（临时文件+rename）并记录旧内容；任一失败按逆序回滚（恢复旧字节/删除新文件/恢复旧索引与日志），回滚后抛 `E_COMMIT`，回滚失败抛 `E_COMMIT_PARTIAL` 带 `.partial`。事务覆盖：概念/决策/锚点 + `basis.json` + 根与目录索引 + `log.md`；`remove` 同样覆盖概念删除/索引/日志。不覆盖：`bindings`（best-effort，失败 `notes`）。`writeAtomic` 的 tmp 名加 pid+随机后缀、失败/提交后清理。
- **`if_match`/冲突**：锁内、写前比较；`sha256:<64hex>` 按现有文件字节；否则按现有 `generated.at` 精确串；无该字段/文件不存在 → 不符；`remove` 同样支持；`E_CONFLICT` 不写任何文件（含 basis/索引/日志）；**不自动重试**；skill 要求重读后带新 `if_match` 再写。`W_DECISION_CHANGED` 仍在成功写入后返回，不阻止。
- **决策 append-only/冻结**：新决策=新路径（同路径存在即更新，不静默覆盖；带 `if_match` 防旧读覆盖）；不 remove/不降级 type；修订=新文件+旧 `deprecated`+`superseded_by:/decisions/…`（先建新文件再改旧文件；旧文件首次更新须补齐三字段）；案例冻结独占：`<lib>/cases/.tmp-<id>` 组装后 rename，已有 ID/目录 → `E_CASE_EXISTS`，不覆盖；`cobweb_write` 只读案例、不取案例锁；`basis.cases` 只在项目锁内更新（无交叉死锁）。overlay 写入状态锁+原子 rename，按 scope 文件 RMW；`E_LOCKED` 不丢写。
- **读操作**：不取锁。`scanWeb` 直读 `.md`（rename 原子，旧或新，不读半截）；`basis`/overlay/registry 原子写；`check` 若撞上进行中的写，可能瞬态报 `E_INDEX_STALE`/`E_LOG_STALE`/`W_BASIS_STALE`，**重跑即可**，不据此判损坏；写后 `check` 在锁内得到一致结果。`show` 的 `trust/version/edges` 只读快照，不保证与并行写同一瞬间。
- **并发测试场景**（§7）：同概念两会话各改不同字段（合并保留双方，log 2 行，index/basis 一致）；两新决策/两新引用（log/index/basis 双全）；同决策同 `if_match` 竞写（1 成功 1 `E_CONFLICT`，零落盘）；`E_LOCKED`（外部持租约，写不落盘，读仍可用）；`remove` 与 update 串行（不丢 log/索引）；rollback（注入第 2 个写失败 → 文件恢复）；overlay 并发追加（边都在、note id 唯一）；freeze 并发同 ID（1 成功 1 `E_CASE_EXISTS`）。

## 5. YAML / frontmatter 修复（只出设计与测试，不改代码）

只读实测（当前 `parseYaml`/`serializeFrontmatter`）四类 bug：① **反斜杠未转义**：`scalar` 只转 `"`→`\"`，不转 `\`；`a: b\` 写成 `"a: b\"`（引号被转义，规范 YAML 视为未闭合）；② **`unquote` 不解转义**：`title: x: y="z"` 写成 `"x: y=\"z\""`，读回 `x: y=\"z\"`（往返坏）；③ **flow 内引号吞项**：`tags: ["a\"b","c"]` 写成 `tags: [ a"b, c ]` 读回 1 项 `a"b, c`；`sources` 的 `title` 带 `"` 时吞掉后续 source；④ **引号/注释扫描**：`it's a # b` 中撇号开引号，`# b` 未被剥（手写数据）；`\\"` 场景下 `stripComment`/`splitTopLevel` 只查前 1 个 `\`，会误判转义。
**修复**：`scalar` 先 `\`→`\\` 再 `"`→`\"`；`needsQuote` 对含 `"` 或 `\` 的值一律加引号；`unquote` 双引号解 `\\`→`\`、`\"`→`"`（其他未知转义 fail closed 抛 `YamlError`；不引入 `\n`），单引号按 YAML `''`→`'`、不做反斜杠转义；`stripComment`/`splitTopLevel` 用“连续反斜杠奇偶”判转义，且引号只在 token 起始（行首/`:` 后/`- `/`[`/`{`/`,` 后）开启；`flowKey` 同样转义 `\`/`"`；`serializeFrontmatter` 对非标识符未知键用 `flowKey`；`parseMapping`/`parseFlowMapping` 取引号外第一个冒号，切键支持带引号键。**新字段单行约束**：`cobweb_write` 对所有结构化字段（含数组元素、嵌套 map 的字符串、`anchors[].at/note`、`influences[].effect/evidence/counterfactual` 等）检查 `[\r\n\0]`，命中 `E_YAML_UNSAFE`；`body` 例外。**旧数据影响（实测）**：全库+`cobweb/` 共 3266 个 frontmatter 现均能解析；含 `\` 的 27 个文件全在库（`cobweb/` 0 个）：16×`sources[].title`（CAMEL 多重转义，6→3 个反斜杠/侧）、10×`ui-design/facts` 的 `description`（`\"…\"`→`"…"`）、1×VB6 `checks[].how`（`\"0.84\"`→`"0.84"`；该条 `how` 把 `value` 吞进字符串是旧数据笔误，非本次引入）。修复后这些**显示/检索串**变化，原始字节/文件哈希/案例 ID/包 digest 不变（除非有人重写这些文件）；旧 12 案例 `validateCase` 仍须 0 issues、3 蓝图仍 0 FAIL/1 WARN、`cobweb_check` 项目结果不变。**禁止**在 P4 对库跑 `/cobweb verify`/重建索引（会重写含 `\"` 概念/索引→文件字节与包 digest 改变，basis pin 变旧）；验证只读。`docs/plans/fixtures` 往返 + 上述旧串样本进测试。

## 6. skill 重写（`skills/cobweb.md`，唯一）

目标 ~125–145 行（现 95），frontmatter `name/description/license/publisher/version:"0.3.0"`；`skills/` 只留 `cobweb.md`，`okf.md`/`blueprint.md` 不恢复。结构：① 开头“先项目，再案例/理论；4 工具；每轮地图只给入口+标题”（保留 `先有 project，再找案例和知识包`）；② 位置与形状：`cobweb/`、`basis.json`（非概念、不手改）、overlay/activity 边界；③ 七类概念（保留表）；④ 四个工具：入参/返回要点/上限/空 query/`ref`→`show` 切片/`write` 只写项目/`check` 的 `ok` 含义；`cobweb_link` 不做；旧 `scribe_ask/show` 仅一版别名；⑤ **决定当时写**：`question_key/choice/why`、`options`、五 role 判定、`decisive` 必须 `counterfactual`+`evidence`、`alternatives/outcome/review/decided_at` 没记录就留空（不拿 `generated.at` 冒充）、`refs`≠`influences`、`W_DECISION_CHANGED` 后新建+`superseded_by`、不 remove 决策；⑥ 依据与可携带：`basis` 自动、`refs`/`influences` 严格/宽松、旧 digest 是“依据包版本已变（旧决定保留当时版本）”、案例只读、`#dN/#aN` 切片；⑦ 锁/冲突：先读后写、并发热点带 `if_match`、`E_CONFLICT` 重读重写、`E_LOCKED` 重试、失败不半写；⑧ 查阅≠影响：activity 只记查阅，采纳只看 `influences`；个人推断/笔记走 overlay（面板/命令），共享推断写成正常 `Procedure/Constraint/Decision`，不建 `Analysis`/平行目录；⑨ 从知识库读（`cobweb_find({scope:'case'|'theory'})` 或 `/cobweb ask`；`cobweb_show`；`prior`/信任；引用写包内路径或 `theory:` ID）；⑩ OKF 硬规则（保留 8 条，`refs` 语法扩为 URL/包路径/node ID；`sources`/`verified`/`stable` 不松）；⑪ 不做：不验收/不报告/不聊天/不自动调模型/不写案例理论/不编造/不用 `check` 全绿当效果。**旧决策 3→4**：旧 `cobweb-recall-and-tools.md` 写“3 个工具”，P4 不改旧文；按 §3 新增 `recall.tool_set` Decision（正文写加 `cobweb_show` 的理由与不做 `cobweb_link`），skill 明说“以当前 4 工具为准；旧记录是历史（相邻问题，不同 `question_key`）”。**删**：“三个工具”、旧 find 返回形状、`scribe_*` 工具用法、`cobweb_find` 只查 project/library、蓝图/案例生成。**同步**：`index.js` 的 skill 描述（4 工具）、`test/cobweb-tools.test.js` 的 skill 断言（或独立 `test/cobweb-skill.test.js`）、`glue-web.test.js` 的 skill 用例保留 `项目知识网/七类概念/不设计验收`；`cobweb/interfaces/model-tools.md` 等同步。

## 7. 测试矩阵（必须新增/修改；验收=行为断言+全绿）

| 测试/夹具 | 动作 | 测什么（关键断言） |
|---|---|---|
| `test/yaml.test.js` | 改 | `\`/`"`/混合/flow/尾反斜杠/冒号/`#`/撇号/引号键往返；旧 27 文件样本；`serializeFrontmatter` 后 `parseYaml` deepEqual；未知转义抛 `YamlError` |
| `test/cobweb-web.test.js` | 改 | `writeConcept` 新字段/整体替换/`[]` 清空；WARN 不抛（symbol miss、`W_ALT_NO_EVIDENCE`、`W_THEORY_VERSION_STALE`、`W_REF_MISSING` 未装包、`W_DECISION_CHANGED`）；FAIL 抛且概念/basis/index/log 零改动；`if_match` 冲突零改动；注入 write 失败→回滚、二次失败→`E_COMMIT_PARTIAL`；`status`/`superseded_by`/deprecated/`E_DECISION_REMOVE`/type 降级；`E_YAML_UNSAFE`；旧测试“不认 status”改写 |
| `test/cobweb-tools.test.js` | 重写 | 恰 4 工具（+别名窗口 6）；封闭参数/描述三段/`output.render`；`cobweb_write` async；find 新形状/scope/过滤/空 query/ref/top/截断/activity；show 基本；write 基本/basis/`basis_updated`/`if_match`/`E_CONFLICT`；check scope/ok/readiness；无 `pass/verdict/signoff/report/acceptance` 字段；错误 `.code/.issues` |
| `test/cobweb-show.test.js` | 新 | 七种 kind + 旧/新案例；`#dN` 合并 sidecar 标 `inferred`、`unrecorded`；`#aN` 新快照/旧文件/URL/缺目标/缺片段/越界；理论旧 digest/缺包/缺 rel/类型错；project 无 basis/有 basis；`section` 标题/行段/未找到/冲突；`max_chars` 截断标记；`trust`（VB6/Maria unverified+stale）；`edges`/截断/`include_inferred`；`E_NODE_ID`/`E_NOT_FOUND`/`E_ARGS`；activity open |
| `test/cobweb-resolver.test.js` | 新 | refs/influences/implements 全矩阵（URL/legacy/未装包/同异 digest/未知 case/未注册 project/锚点/`artifact:`/`#dN` 错挂）；version 自动钉/不符；`E_INFLUENCE_UNPINNED`；basis 自动并入/补空/不删；`W_BASIS_STALE` 按记录版本；P2 sidecar `influences` 解析 |
| `test/cobweb-concurrency.test.js` | 新 | §4 全部并发场景；`Promise.all` 两写；外部 `acquireFileLock(webDir)` 造 `E_LOCKED`；`if_match` 竞写；rollback 注入；日志/索引/basis 双全；overlay 追加；freeze 同 ID |
| `test/cobweb-aliases.test.js` | 新（替代 `scribe-tools`） | `scribe_ask` 新形状/默认 top 20/夹 30/`E_EMPTY_QUERY`/activity 仍 kind=find；`scribe_show` `{ref}`、`{slug,file}` 理论/旧案例、`{slug}` 报 `E_ARGS` 给替代；单次 activity；`notes` 弃用提示；注册集 6 |
| `test/cobweb-check.test.js` | 新 | `project`/`case`/`all`：旧案例 WARN 只在后两者；`data_readiness` 全量；`basis` 摘要；无 web 的 `E_NO_WEB` 作用域；`ok` 只对本 scope；全程不写项目/案例/理论/overlay/activity；session 绑定边界 |
| `test/cobweb-commands.test.js` | 新 | `/cobweb ask`（activity search+influence 各 1，不调工具）；`/cobweb lib show` open；`/cobweb case\|project` 透传 P2/P3；`/cobweb link\|note\|pin\|unpin` 只写 overlay、`by=human:`、不碰项目；`/blueprint` 仅 lint、`build\|fill\|case` 报错给替代；hint 无退役项 |
| `test/glue.test.js` | 改 | 注册 6（窗口）/`/blueprint` 仅 lint/未知子命令/`inject` 不变/无 `tools/pre-execute` ask；cobweb 工具集成改 await 新返回；skill 仍唯一 |
| `test/glue-web.test.js` | P5 主导；P4 交接 | skill 4 工具/无“三个工具”/保留三关键词；命令/skill 注册；`/okf/lib` 不动；`/okf/net` 归 P5 |
| `test/client-wiring.test.js` | P5 重写；P4 不改 | P4 不动 `client.js`；P5 按 05 §5 同步 |
| `test/write-tools.test.js`、`test/cobweb-tools.test.js` | 删 | 随 `write-tools.js`/`read-tools.js`/`policy.js` 删除；脚本级测试（`blueprint/fill-merge/plan/confirm/verify-sign/project-pipeline/family-collision`）保留 |
| `test/cases.test.js`、`cobweb-project/basis/decision/overlay/influence-query.test.js`（P2/P3） | 扩（P4 接线） | freeze 锁/`E_CASE_EXISTS`/旧字节不变；`cobweb_write` 建 basis/绑定；find/show/check 绑 session；`appendOverlayOp` 锁/`E_LOCKED`/越界/shape；`/cobweb link` 接线；`W_BASIS_STALE` 口径 |
| 夹具/隔离（新 `test/helpers/cobweb-env.js`） | 新 | 每例独立 tmp 项目/库/`DSH_COBWEB_STATE_DIR`（禁写真实 `~/okf-lib`/`cobweb/`）；合成旧/新案例+sidecar+basis+overlay；复制 `docs/plans/fixtures` 不改源；`after` 清 env |
| `test/cobweb-realdata.test.js` | 新（库缺失时 skip） | 只读：3266 frontmatter 可解析；12 旧案例 0 issues；3 蓝图 0 FAIL/1 WARN；旧案例哈希/库字节不变；`cobweb/` 25 概念+4 决策无新增 FAIL；27 个旧转义串读法与预期一致；**不写任何真实文件** |

`test/lock.test.js` 保留（`lock.js` 不改）。测试全绿 + 上表行为断言即完成；不输出验收报告/评分/签字。

## 8. 实现顺序、依赖与 P4a/P4b

- **P4a（核心可独立合并，建议先做）**：① `yaml.js`/`bundle.js` 转义修复+`yaml.test`（不依赖他人，先落）；② `resolve.js`（依赖 P2 `ids/anchors/cases`、P3 `state/projects` 读接口；P2 sidecar 校验可先接）；③ `write` 事务/`if_match`/Decision 规则/`basis` 合并（依赖 P3 `basis`/`state`）；④ `findConcepts`（依赖 P2 `collectCaseDocs`/`collectTheoryDocs`）与 `showNode`/`readAnchorSlice`/`queryEvidenceEdges`（依赖 P2 `loadCase`/`discoverCases`、P3 `queryInfluences`）；⑤ 4 工具+2 别名（`aliases.js`）+activity/绑定+`cobweb_check`；`read-tools.js` 删 `scribe_ask`/`scribe_show` 旧实现，`list/lint/verify/check` 实现暂留但不注册，`index.js` 注册恰 6（4+2）——`retired` 集合临时含 `scribe_list/lint/case/build/fill`，P4b 再删实现；`glue.test`/`cobweb-*`/`aliases`/`concurrency` 测试，`scribe-tools.test.js` 裁剪为仅 list/lint/verify/check（P4b 删）；⑥ P2/P3 各自 loader 就绪前可用合成夹具（P1 fixtures + 临时库）开发，接口冻结见 §1。
- **P4b（迁移/skill/清理，依赖 P2 `/cobweb case`、P3 `/cobweb project` 合入）**：删 `read-tools.js`/`write-tools.js`/`policy.js`/pre-execute/`retired`；`/blueprint` 仅 lint；`/cobweb` 新子命令与 hint；`link|note|pin|unpin`；skill 重写；`glue-web`/`glue`/commands 测试；文档/`cobweb/` 概念同步；新建 `recall.tool_set` Decision；真库只读回归；`scribe-tools`/`write-tools` 测试删除。**别名的移除不放在 P4b**：`scribe_ask`/`scribe_show` 保留一整版（到下一插件版本、P6 网络组之后），届时再删并在 README/skill 标注；`okf.md`/`blueprint.md` 不恢复。
- **接口冻结**：P1 只需按 §1-15 回写新码与 `status/superseded_by`/`scope` 口径；P2 冻结 `loadCase(ref,{libraryDir,registry})` 返回结构（含 `case_id/ref/legacy_ref/title/description/family/source/snapshot/trust/version/decisions/anchors/failures/checks/envelope/sources/tags/issues/annotations`）、`collectCaseDocs` 文档字段、`collectTheoryDocs`（含 `ref/prior`）、`packDigest`、`discoverCases`；P3 冻结 `appendOverlayOp/overlayFor/bindSession/mergeBasisOnWrite/readBasis/checkBasis/computeReadiness/queryInfluences/readActivity`（P4 不重写）；P5 直接调用 P4 的 `findConcepts`（`top`≤200）、`showNode`、`readAnchorSlice`、`queryEvidenceEdges`，自行写 activity，不调工具 handler；`/okf/net` 归 P5。`cobweb_show` 与 `/okf/net/{case,theory,anchor}` 的切片/信任/版本/边字段对齐（§2.2）。
- **给 lead 的建议**：P4a 只等 P1 定稿 + P2/P3 的 loader/状态接口签名（不等其命令），可先合并；P4b 放在 P2/P3 命令合入之后、P6 网络组之前；P6 基线必须用 P4 前冻结副本（否则 10→4 工具/旧 skill 不可复现）；若工期紧，保 P4a + skill + 测试，`/blueprint` 下线与文档清理可随 P4b 后置，但不得把旧 5 工具与新 4 工具同时长期注册；别名在 P6 后下一版删。

## 9. 库依据（性质：论文先验 vs 本项目实测）

- `agent-workflow/constraints/写有效条件.md`、`Write-validity.md`、`procedures/写时冲突控制.md`、`拒绝过期写入.md`、`Conflict-reject.md`、`decisions/写时一致性检测.md`（**论文先验**，均 arXiv 2605.20563）：写入有效=目标/读依赖未变；过期写被拒并返回当前状态供重试 → 支持读回合并、`if_match`、`E_CONFLICT` 带 `current_*`、锁内读改写；**不证明**文件锁/回滚足够，也不规定 `if_match` 格式。
- `agent-workflow/constraints/手工提示记忆机制不可靠.md`（**论文先验**，2606.10507）：仅靠手工提示、无环境反馈的记忆不可靠 → 支持把校验/冲突/锁放进工具而非只写 skill；不决定工具数量/参数。
- `agent-workflow/constraints/可审计决策记录要求.md`、`procedures/反事实评估未选行动.md`（**论文先验**，2606.20669/2609.07984）：记录“决定了什么+为什么”；未选行动缺结果 → 支持决定当时写、`alternatives` 可缺、`outcome` 不强求、`decisive` 需反事实、不改旧记录而用新文件+`superseded_by`、`W_DECISION_CHANGED` 提示；不证明字段有效。
- `agent-workflow/constraints/节点工具契约.md`、`agent-engineering/facts/工具误用代价.md`、`agent-workflow/procedures/简单接口工具学习.md`（**论文先验**，2607.14456/2407.01489/2308.00352）：带类型的工具契约、工具误用有代价、简单接口更易学 → 支持一动词一工具、封闭参数、4 工具、精确描述/错误码/上限；不证明 4 个是最优数量。
- `agent-workflow/procedures/记忆放置与收益.md`、`agent-engineering/facts/RAG-省成本.md`（**论文先验**，2510.04851/2409.05591）：高层地图+细粒度检索、检索省上下文 → 支持 find 只给卡片、show 按切片/`max_chars`、案例不返整篇；不证明 2000 字/30 条阈值。
- `agent-workflow/procedures/Saga-补偿事务机制.md`、`constraints/分支合并代价.md`（**论文先验**，2503.11951/2605.20563）：本地小事务+补偿/同文件并发冲突 → 类比支持单写者锁+批提交/回滚；**不是**分布式事务/文件级原子性的证明，本项目用单机文件锁+回滚+崩溃后自愈。
- `agent-workflow/facts/上下文丢失导致决策矛盾.md`（**论文先验**）：支持决策持久记录+取代链；不决定字段/错误码。
- `ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md`（**本项目上一轮实测**、人确认）：审计零失败但人评差 → 支持 `check` 只报结构、`ok` 不叫“通过”、测试全绿不作效果证明；与工具参数/锁无关。
- **库里无关**：4 工具签名/返回 JSON/错误码/`if_match` 格式/`E_CONFLICT` 载荷/锁键与 TTL/回滚顺序/别名窗口/命令去留/skill 结构/YAML 转义/旧 27 文件实测/`recall.tool_set`——均来自 P1/P2/P3/P5、现有代码事实与用户约束；“旧库 27 个含转义 frontmatter、3266 可解析”是**本项目只读实测**，非库内结论；库内没有“工具契约字段/乐观锁实现/合并策略”的可直接引用条目，不把常识写成库要求。

## 10. 未决（3 个，给默认，不阻塞）

1. **`E_CONFLICT` 是否自动重试**：默认不自动重试（一次工具调用一次写，冲突抛给模型/skill 重读后重写）；若 P6 观察到冲突频发，v2 再加“锁内重读一次、仅当字段无交集才合并”，不改 `E_CONFLICT` 语义。
2. **别名退役时点**：默认 `scribe_ask`/`scribe_show` 在 0.3.x 整版保留，P6 网络组跑完后的下一版本删除；删除前不新增别名、不恢复 `scribe_list/lint/case/build/fill`；`cobweb_link` 待实验证明高频需要再议。
3. **新决策路径约定不强制**：默认只约定 `decisions/<写入日>-<slug>.md`，工具不自动生成/改名/撞名处理（`path` 必填，撞名由调用方换路径；`if_match` 防误覆盖）；若 P6 显示模型常撞名，再加可选 `slug`/自动路径（不改现有 `path` 语义）。
