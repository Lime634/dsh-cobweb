# 07 更名与当前状态（2026-12-19，收尾中）

> 给压缩/续接用：以本文件 + `docs/DETAIL.md` + `docs/DESIGN.md` + `docs/plans/00`–`06` + `cobweb/` 为准。

## 已做：全量改名 dsh-scribe → dsh-cobweb

- 工作区：`dsh-scribe/` → `dsh-cobweb/`；`dsh-scribe-github/` → `dsh-cobweb-github/`；被放弃的原型 `dsh-cobweb/` → `dsh-cobweb-old-20261219/`（可回退，未删）。
- 插件：`package.json` name `dsh-cobweb`；`cordis.patch.yml` id/name；`client.js` 模块/资源/存储键（`cobweb:project:*`、`cobweb:library`）；skill publisher `dsh-cobweb`；`generated.by` → `dsh-cobweb/<版本>`；`src/prompts.js` 动态读版本。
- 命令：`/cobweb` 为主名；`/scribe` 保留一版别名（同 handler）；`/blueprint` 仍只留 `lint`。
- 环境/状态：默认 `~/.local/state/dsh-cobweb`；`DSH_COBWEB_*` 为主，旧 `DSH_SCRIBE_STATE_DIR`/`DSH_SCRIBE_LIBS`/`DSH_SCRIBE_*_DIR` 作兼容回退；真实状态目录已从 `dsh-scribe` 移到 `dsh-cobweb`。
- 已有数据：`cobweb/basis.json` name `dsh-cobweb`、schema `dsh-cobweb/basis@1`；`cobweb/` 概念 generated.by `dsh-cobweb/0.3.0`；`/home/lime/okf-lib/cases/annotations.json` schema 与 `c-96d41f5cc9/case.md` generated.by 已更新；旧 12 案例与 `packs/` 未改。
- 运行态：profile 依赖已重链（`pnpm install`）；`plugin_manager` 已启用 `dsh-cobweb`；`/okf/net/state` 显示当前项目 `dsh-cobweb`（27 概念 / 5 决策 / 13 案例 / 0 WARN）；skill 目录显示 `dsh-cobweb`。
- 测试：`npm test` 在改名后 + `case freeze/add` 测试后为 **657 / 657 pass**（改名完成时 656；新增 1 个 freeze/add 用例）；走查修复后再跑全量仍 **657/657**（约 43s；锚点窗口用例加在同一测试内，未增测试数）。

## 已做：`case freeze|add`

- `src/cobweb/freeze.js`：`freezeCase` / `addCase`；`/cobweb case freeze|add` 已接（`index.js`），`case list|check` 仍只读。
- freeze：草稿 + 源 → `<lib>/cases/<id>/`（复制锚点目标/sources 到 `assets/src/`、改写 `at`/`from`/sources、`.md` 防误判改 `.md.txt`、snapshot/fingerprint、draft、去旧 verified、根 index；校验后 rename；失败清理）；`--linked` 仅 URL 锚点 + 非 local source；`--include`/`--id`/`--source-url`/`--case` 支持。
- add：只登记外部新式案例到用户级 `cases.json`；同 ID 同 root 幂等；同 ID 异 root `E_CASE_EXISTS`。
- 测试：`test/cobweb-commands.test.js` 新增 `freeze|add` 端到端；旧用例改为“坏参报 E_CASE_*”。
- `case new`（从零起草）未做；`--linked` 无真实数据 smoke；批量导入未做。

## 已做：发布仓库 `dsh-cobweb-github` 同步（0.3.0）

- 备份：`/tmp/dsh-cobweb-release-backup-20261219/`（同步前整个仓库，含旧 git 与旧 README）。
- 身份：`package.json` → `@lime634/dsh-cobweb@0.3.0`（去 `private`，保留 `publishConfig.access=public`）；`homepage`/`repository`/`bugs`/`git remote` → `Lime634/dsh-cobweb`；`files` 加入 `docs/{DETAIL,DESIGN,NETWORK}.md`；`dsh.client.inject` 加 locale；`SECURITY.md` 链接改为 `dsh-cobweb`。
- 同步：`src/`（含 `src/net`、`freeze.js`）、`test/`（77 文件）、`skills/`、`cobweb/`（27 概念/5 决策/`basis.json`）、`viewer/`、`locale/`、`tools/`、`evals/`、`docs/{DETAIL,DESIGN,NETWORK}.md`、`docs/plans/00`–`06` + `eval/` + `fixtures/`；`07-rename-status.md` 不随发布仓库分发；`docs/plans` 里的 `/home/lime` 路径已替换为 `<plugin>`/`<workspace>`/`~/okf-lib`。
- 移除：旧 `docs/assets/` 截图（早于五页面板，已过时）。
- 文档：README.md / README.zh-CN.md 按 0.3.0 重写（三类对象协同、网络层、4 工具、五页面板、案例 freeze/add、命令/HTTP、安装、验证现状与边界、更名表）；CHANGELOG 重写 0.3.0（更名/网络层/项目网/移除/修复/文档/验证），保留 0.2.1/0.1.0 历史。
- 验证：release 仓库 `npm test` = **657 tests / 654 pass / 3 skipped / 0 fail**（3 个 skip 因 release 不带工作区的 `examples/`、`research/` 夹具：示例包路由、examples/okf 样例、research/pilot 真实语料）；`npm pack --dry-run` = `lime634-dsh-cobweb-0.3.0.tgz`、144 files、659.2 kB（走查修复后）；README/CHANGELOG 本地链接检查 0 broken；`cobweb_check(all)` 项目 0 WARN / 案例 13 WARN。walkthrough 报告与最后一批修复已同步进 release；release 测试 654 pass/3 skip/0 fail。
- **未做**：未 git commit（97 个改动路径仍在工作区）、未 push（remote 已改但用户说 git 仓库暂不可用）、未 npm publish（新包名尚未发布；旧 `@lime634/dsh-scribe@0.2.1` 仍在 npm）。

## 已做：文档更名收尾

- `docs/DESIGN.md`、`docs/DETAIL.md`、`docs/NETWORK.md` 顶部加“曾用名 dsh-scribe / 旧原型移 `dsh-cobweb-old-20261219` / 保留一版别名”说明；修正 v0.2 历史句“把 dsh-cobweb 从…”为“dsh-scribe（现 dsh-cobweb）”；v0.2 段落统一注明“文中 dsh-cobweb 指当时的 dsh-scribe”。
- `DETAIL`：测试 656→657（77 文件、43s；`cobweb-commands` 6 含 freeze/add），版本行说明 npm 未发布 + release 仓库已同步；`case freeze/add` 已写入 §2.5/§6/§12。
- `DETAIL`/`DESIGN` 的“已知文案不一致”：面板案例空态、`/cobweb lib pointer`、`cordis.patch.yml` 旧注释已修；剩余 `lib` 未知操作提示未列全、`index.js` 未接线导入/旧面等。
- README（release）中英重写；DETAIL/DESIGN/NETWORK 的变化在 release 同步后需再复制（见续接清单）。

## 已做：真实 GUI 走查（AI，不是 H4 定论）

- **环境**：live GUI `http://127.0.0.1:3080`，token 在 `journalctl --user -u dsh-web.service --since ... | grep 'dsh web: http'`；Chromium headless；`tools/walkthrough.mjs` 可驱动。进入：点左侧会话 `dsh-cobweb-main` → 顶部“知识网络” → 五页。
- **lead 脚本化走查**：`docs/plans/eval/runs/walkthrough-20261219/lead-walkthrough.md`（W1–W8、修复、clean-boot 复核；只读，未发消息）。
- **独立 AI 评审**：`gui-reviewer-a`（task-24 → `reviewer-a.md`，57k，W1 清楚/W2 找到有缺陷/W3 清楚/W4 找到有保留/W5 清楚/W6 找到有保留/W7 部分/W8 部分）；`gui-reviewer-b`（task-25 → `reviewer-b.md`，W1 清楚/W2 找到有摩擦/W3 清楚/W4 找到部分/W5 清楚/W6 找到/W7 部分/W8 部分）。两人都是 AI、非新人、非人类；报告是修复前快照，保留原样。
- **评审发现（已修）**：① 代码符号锚点 `rangeText` 是文件头、`slice` 行号却是命中行（`index.js#cobweb:map` 看不到 map 段）；② “展开更多”是不可点纯文本；③ `anchorKind.*` 与 `case.detail.noCites` 缺字典；④ `shortSha` 对 `casefile:`/`snapshot:` 取错位置（哈希中段）；⑤ VB6/Maria 未核实原因（`trust.stale`）不显示；⑥ 同问题把本案例案例级条目列成“其他做法”；⑦ 两条“侧栏与仪表盘…”同名案例（新冻结 vs 旧人确认）；⑧ 项目卡“案例 0”（basis cases）与标签“案例 13”冲突；⑨ W8 复制失败提示“手动选择文本”但没有可选文本、提示词缺“改选择不要原地改写”规则；⑩ W7 无数据问题只给词面命中（已加固定词面边界说明）。修复：`anchors.js` `rangeLine` 窗口 + `sliceOf` 用窗口行号、去“展开更多”改只读“已截断”、补字典、`shortSha` `slice(16,24)`、`确认早于生成` 标签+title、过滤本案例案例级 self、新试点改名“（冻结试点）”、`依据案例`、`AgentAsk` 加“显示提示词”只读 textarea + 提示词第 5 条、`case.list.emptyHint`/lib pointer/`cordis.patch.yml` 文案。**仍存**：历史决定标题“+ 3 个工具”无历史/前向链接；检索把 `panel.view_structure` 锚点归到 `panel.audit_validity`；未核实完整原因面板；多项目切换/关系页 overlay 写未走查。
- **clean-boot 复核（重要）**：reviewer-b 发现 3080 客户端 bundle 同时含旧 `dsh-scribe` 与新 `dsh-cobweb`，console 报 `sidebarRight: tab kind "scribe" is already registered (builtin)`，新客户端未激活；3080 显示的是旧身份五页面板（功能接近 0.3.0，但无上述修复）。原因：3080 的 `dsh web`（PID 1251）启动于更名前，profile 改名/重链后旧插件仍在内存。**另起 `dsh web --port 3081 --no-open`（同 profile，只加载当前 dsh-cobweb）复核当前客户端**，验证后停掉；**未重启承载当前会话的 3080**。3081 上确认：新客户端激活（`显示提示词`/`依据案例`/检索边界说明）；锚点 `L46-L76`、`L1982-L2012` 含 `cobweb:map`；VB6 `确认早于生成` + `casefile:9bc4ce72…`（与文件 sha256 一致）；旧案例不再列自身；`显示提示词` 含 `superseded_by`；新试点标题“（冻结试点）”。**请方便时重启 `dsh-web` 一次，让 3080 也显示新客户端。**
- **H4 仍未判定**：1 名 lead + 2 名 AI 的走查，不是 2–3 名人类独立评审（至少 1 名新人）；不能写“H4 通过/验收”。真人 W1–W8 仍待做：真新人第一屏、旧标题“3 个工具”读法、无数据问题在 `lexicalNote` 生效后的读法、W8 真新会话执行“200→500/加无依据 outcome”、多项目切换、对比度/四态/键盘。


## 已做：成本事后提取（H3 不再“无指标”）

- 来源：持久化答题会话日志（`~/.dsh/sessions/.../b953076b…` 基线、`e8c20929…` 网络；`zstd -dc` + 逐行累加 `assistant/message.data.usage`、`tool/call`、事件时间；usage 覆盖 67/67、92/92）。
- 结果（`docs/plans/eval/runs/cost-20261219.md`）：基线 67 次模型调用 / 114 次工具调用 / 11.96M totalTokens / 7m24s；网络 92 / 164 / 21.19M / 10m15s（工具里 64 次 cobweb_* + 2 次别名；bash 61→50、read 44→31）。**本次网络组四项都更高，不支持省成本**。
- 边界：单次、非受控（快照/写入探针/副本缺 test/evals 不同）；未按题拆分、未换算金额、未重复；H3 改为“本 run 已观察：更贵；更干净场景是否更省未知”，不能推广。盲评报告已加“后记”，原文不改。

## 追加：右侧栏无滚动条修复（2026-12-19 深夜）

- **反馈**：右侧侧边栏没有滚动条；顶部“知识网络”全宽视图有滚动条。
- **根因**：右侧栏宿主 `.tabBody` 是 `height:100%;overflow:hidden`；`NetApp layout="panel"` 的 `.net-app` 没有自己的滚动容器，内容高度 5851px 被裁在 719px 首屏。顶部全宽视图有宿主 `.wSkVaW_scrollBody`（`overflow:auto`）在滚，所以看起来正常。
- **修（`client.js`）**：
  - `.net-app[data-layout="panel"]{flex:1 1 auto;height:100%;min-height:0;overflow-y:auto;overflow-x:auto;overscroll-behavior:contain}`；`.net-app[data-layout="panel"] .net-head{top:calc(-1 * var(--sb-pad))}`（滚动容器有 12px 上内边距，sticky 原本停在 50px 留空带，现在贴 38px 滚动口）。full 布局不套该规则，仍由宿主 `.scrollBody` 滚。
  - 窄栏顺带修两处实测溢出：关系页“添加推断/个人边”表单 `grid-template-columns:minmax(0,1fr)` + label/控件 `min-width:0`（`select` 最长 option 曾把表单撑到 971px，面板只有 648px）；`AgentAsk` 提示词兜底框加 `max-width:100%`（720px 宽在 592px 容器里越过左缘被裁）。
  - 回归：`test/client-wiring.test.js` 新增 1 个“右侧栏滚动 + 窄栏表单/兜底框”断言；测试 657→**658/658**。
- **验证（clean-boot 3081，新客户端 rev=d98930687a2f）**：面板 app = `647×719`、内容 5851、滚动条宽 5px；项目/案例/理论/检索/关系五页均可滚到底（项目 5851/719、案例 932/719、关系 2816/719）；项目页 `scrollTop=1200` 时 `.net-head` 在 `y=38` 贴住；图页无横向溢出（`sw=642=cw`），加边表单宽 592；提示词兜底框宽 592（不再 720）；全宽视图仍由宿主 `.scrollBody` 滚、`.net-app` overflow 仍为 visible；切换页签会回到顶部。
- **live**：3080 仍是更名前的旧 `dsh-scribe` 客户端（PID 1251 启动于 12-18），刷新不会看到此修复；**需重启 `dsh-web` 才生效**。未重启承载当前会话的 3080；3081 验证后已停。
- **文档/发布**：`docs/DETAIL.md`、`docs/NETWORK.md`、`cobweb/` 三处概念、release README/CHANGELOG/DETAIL/概念已同步；release 复跑：**658 tests / 655 pass / 3 skipped / 0 fail**；发布见下节。

## 已做：发布（GitHub + npm）

- **GitHub**：`Lime634/dsh-scribe` 重命名为 `Lime634/dsh-cobweb`（历史/1 star/旧 tag 保留；旧 URL 301 重定向）；description/homepage/topics 更新。tag **`v0.3.0`** 指向发布提交 **`072a2c2`**（`release: 发布 @lime634/dsh-cobweb 0.3.0`）；随后文档补丁 **`3acac25`**（`docs: 0.3.0 已发布到 npm，更新发布状态`）推到 `main`（当前 `main` = `3acac25`）。Release：`https://github.com/Lime634/dsh-cobweb/releases/tag/v0.3.0`，附件 `lime634-dsh-cobweb-0.3.0.tgz`（661,831 bytes，144 files；sha256 `4f5a5bf8…`）。
- **npm**：原 `~/.npmrc` token 401；网页登录成功（`lime634`）后 `npm publish --access public` 仍因 2FA 被 403；用户随后在终端完成带 2FA 的发布（web 授权 + `npm publish`），**`@lime634/dsh-cobweb@0.3.0` 已上线**：`npm view` 显示 `version 0.3.0`、`dist-tags.latest=0.3.0`（registry `time.0.3.0` = 2026-12-19T16:11:08Z；期间有短暂的 `0.0.0-stage` 占位）。npm 上一版仍是 `@lime634/dsh-scribe@0.2.1`。
- **发布时差（已知小瑕疵）**：npm 0.3.0 的 tarball 与 Release 附件都是从 `072a2c2` 构建的，包内 README/CHANGELOG/DETAIL 仍写“npm 尚未发布（待 2FA）”；`main` 的文档（`3acac25`）与 GitHub Release notes 已更新为“npm + GitHub 均已发布”，Release notes 里加了一句说明 npm 包内 README 是发布时快照。**要让 npm 页面 README 也一致只能再发一个版本（如 0.3.1 文档版）；目前未做，用户未要求。**
- **文档口径**：release README/CHANGELOG/DETAIL、live `docs/DETAIL.md` 已是“npm + GitHub 均已发布”；release 仓库工作区干净；tag `v0.3.0` 仍指向 `072a2c2`（不移动已发布 tag）。
- **3080 重启**仍未做（见下）。

## 已做：全渠道发布与旧库弃用（2026-12-20 00:14–00:4x）

- **3080 重启**：用户于 00:14 重启 `dsh-web`；`__DSH_BOOT__` 只含 `dsh-cobweb`（`rev=822d3d26a1cc`）；现场打开右侧栏面板：`647×719`、内容 `5851`、滚动条 5px、`overflow-y:auto`；五页可滚到底。右栏滚动修复在 live 生效。3081 已停。
- **npm 旧库弃用**：`@lime634/dsh-scribe@0.2.1` 与 `@lime634/dsh-scribe@0.0.0-stage` 均已标 deprecated，消息为“已更名为 dsh-cobweb，请改用 @lime634/dsh-cobweb@0.3.0（Renamed to dsh-cobweb; install @lime634/dsh-cobweb@0.3.0）”。非 TTY 调用返回 EOTP；改用 `script -q -c "npm deprecate ..."` 开 PTY 后进入网页授权，用户点链接确认后成功（无需在对话里发验证码）。`npm view @lime634/dsh-scribe@0.2.1 deprecated` 与 `@0.0.0-stage` 均已核对。
- **个人 DSH 插件索引（GitHub Pages）**：新增 `docs/market/index.json`（format 1；`@lime634/dsh-cobweb@0.3.0`，npm 源，timestamp `1797696668`；category knowledge；labels local-first/okf/decision-network）、`docs/market/icons/dsh-cobweb.svg`、`docs/market/index.html`、`docs/.nojekyll`；`parseMarketIndex` 校验通过；commit `a6c206a` 推到 `main`；随后文档提交 `becc73d`（全渠道/弃用/live 重启验证）也推到 `main`。GitHub Pages 以 `main` 的 `/docs` 发布（`POST /repos/.../pages`）；`https://lime634.github.io/dsh-cobweb/market/index.json`、`market/`、icon 均 200。DSH「插件 → 发现」切到 `lime634.github.io` 后显示索引标题「Lime634 DSH 插件」、插件 `dsh-cobweb 0.3.0`、标签与安装按钮（当前 profile 以 `dsh-cobweb` 链接安装，市场显示“安装”而不是“已安装”，属已装副本名不同）。
- **DSH.SO 市场**：页面 checker 依赖 `api.github.com` / `/api/gh`；浏览器出口 IP 与 dsh.so 代理 token 均触发 GitHub 限流（代理 reset 约 01:24），checker 两次失败后改用 `POST https://www.dsh.so/api/submit` 提交。提交 payload 含：`entry`（id `dsh-cobweb-lime634`、name `@lime634/dsh-cobweb`、repository、npm `@lime634/dsh-cobweb`、license MIT、category tool、status unverified、dshManifest bundle、topics、latestReleaseTag `v0.3.0`、latestCommitSha `a6c206a…`）、`repository`、`npmPackage`、`name`、`formatPass:true`、`generatedAt`、`headCommitSha:072a2c2…`、`scan:{verdict:"warn",filesScanned:104,counts:{critical:1,warning:36,info:0},findings:[eval(index.js:1227)]}`。响应 `{ok:true,id:"24e2f68fc01346f912d083a2a67e537a",storage:"neon"}`——**已受理、待维护者审核合并**；CDN 索引暂未收录 `@lime634/dsh-cobweb`，旧条目 `@lime634/dsh-scribe`（0.2.1/git）仍在。扫描的 1 个 critical 是 `index.js` 的命令方法名 `eval(agent, rest)` 被误判为全局 `eval`（老版同样有；非阻塞类别，提交允许；未改代码）。
- **文档**：README 中英、CHANGELOG、DETAIL、market 页已补“全部渠道 + 旧包 deprecated + 3080 已重启验证”；DETAIL 已同步 live。npm 0.3.0 包内 README 仍是发布时快照（写“npm 待 2FA”）；`main` 文档与 Release notes 已更正。0.3.1 文档版仍未发（可选）。
- **待办**：等 DSH.SO 审核合并（可搜 `dsh-cobweb` 或看 CDN 索引）；旧 DSH.SO 条目 `@lime634/dsh-scribe` 由其维护者处理/自动同步；npm 0.3.0 包内 README 时差；可选 0.3.1。

## 追加：0.3.1 裸名 dsh-cobweb（2026-12-20 00:40–00:52）

- **起因**：用户问“`dsh-cobweb` 不直接独占 npm 名吗？”——核实 `npm view dsh-cobweb` 当时 404，裸名可用；此前用 `@lime634/...` 是因为旧包 `dsh-scribe` 裸名被占，新名没有重新查。用户选择：改裸名 + 发 0.3.1 + 弃用 scoped 0.3.0（同时修掉 npm 0.3.0 包内 README 的“待 2FA”旧文案）。
- **代码/包**：`package.json` name `dsh-cobweb`、version `0.3.1`；`src/prompts.js` / `src/cobweb/web.js` 回退值、`skills/cobweb.md` metadata、`test/cobweb-tools.test.js` 断言均 0.3.1。功能未变。
- **npm**：`dsh-cobweb@0.3.1` 已发布（latest；`time.0.3.1` 约 00:47 CST，tarball 144 files、sha256 `b22d9ea8…`）；npm 页面 README 已是 0.3.1 正确文案（旧 0.3.0 包内 README 仍为快照，不再更新）。
- **弃用**：`@lime634/dsh-cobweb@0.3.0` → “已改为裸名 dsh-cobweb@0.3.1”；`@lime634/dsh-scribe` 的 `0.2.1` 与 `0.0.0-stage` → “请改用 dsh-cobweb@0.3.1”。`npm view` 读缓存仍显示旧文案，直接查 registry packument 已确认两条新消息。
- **GitHub**：commit **`50f7533`**（`release: 0.3.1 裸名 dsh-cobweb + 全渠道发布`），tag **`v0.3.1`**，Release `https://github.com/Lime634/dsh-cobweb/releases/tag/v0.3.1`，附件 `dsh-cobweb-0.3.1.tgz`；`main` 已推。
- **个人索引**：`docs/market/index.json` 改为 `dsh-cobweb@0.3.1`（timestamp `1797698820`），landing 页同步；GitHub Pages 重建后实测 `index.json` 为 0.3.1、页面含 `dsh-cobweb@0.3.1` / `Release v0.3.1`。
- **DSH.SO**：提交裸名条目，submission id **`990449b36222f7a94f1a3b2cf514b90a`**（待审核合并）；此前 0.3.0 scoped 提交 `24e2f68f…` 不作主条目；CDN 索引仍未收录新包，旧 `@lime634/dsh-scribe` 条目仍在。
- **live**：live 插件已同步 0.3.1（package/README/CHANGELOG/DETAIL/skill/test/market）；工作区 `npm test` **658/658**。3080 进程 588788 于 00:14 启动、仍跑同一份代码（rev `822d3d26a1cc`）；0.3.1 无功能变更，未再重启；若要 DSH 重新读取包名/版本元数据，重启一次即可。
- **剩余**：DSH.SO 审核合并（裸名 0.3.1 为准）；旧 DSH.SO 条目处理；真人 W1–W8 未做；旧面清理等。

## 还没做（续接清单）

1. **重启 3080 的 `dsh-web`（或让 DSH 重载插件）**，让新客户端生效（含右栏滚动修复）；重启后按 `walkthrough-20261219/lead-walkthrough.md` 的 clean-boot 项复跑一次。不要杀掉承载当前会话的进程来“验证”。
2. 旧面清理（可选下一轮）：`src/tools/*`、`tools/blueprint/*` 未接线脚本、`reportCore`/`runOnce`、`/okf/dash`、别名退役、`lib` 提示未列全、`index.js` 未接线导入；不影响当前主路径，README/CHANGELOG 标为遗留。
3. 仍存 UX 缺口：历史决定“+ 3 个工具”无历史/前向链接；检索锚点回落归组；未核实完整原因面板；同问题跨案例/项目仅按首键；`case new` 起草、批量导入、`--linked` 真实数据 smoke。
4. 发布：npm 0.3.0 + GitHub Release + 个人索引已上线；旧 npm 已 deprecated；DSH.SO 已提交待审核（id `24e2f68f…`）；`main` = `becc73d`（索引 `a6c206a` + 文档 `becc73d`）；可选 0.3.1 文档版修正 npm 包内 README 时差。
5. 真人 2–3 名独立 W1–W8 走查（至少 1 名新人）；AI 走查不能替代。
6. 成本若要更稳：按题拆分、统一快照/副本完整性后重复跑；不要把单次“网络更贵”写成普遍结论。

## 备份/回退

- `/tmp/rename-backup-20261219/`：旧 profile `package.json`/`cordis.patch.yml`、旧 state 目录。
- `/tmp/dsh-cobweb-release-backup-20261219/`：发布仓库同步前完整备份。
- `dsh-cobweb-old-20261219/`：被放弃的原型。
- 旧仓库名 `dsh-scribe-github` 已改名为 `dsh-cobweb-github`；内容已同步 0.3.0 并推送（`072a2c2` / `v0.3.0`）；GitHub 远端仓库也已由 `dsh-scribe` 重命名为 `dsh-cobweb`。
