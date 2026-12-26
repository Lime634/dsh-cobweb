---
type: Procedure
title: 测试、体检与打包发布（0.4.0）
description: 怎么跑测试与体检、版本同步、项目/案例检查；以及 0.4.0 的打包发布流程（同步 release 仓库、测试、npm pack、GitHub tag/Release、npm、个人插件索引与发布后核对）。
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-26T16:45:19.366Z" }
tags: [ procedure, test, release, 0.4.0 ]
paths: [ package.json, CHANGELOG.md, README.md, README.zh-CN.md, docs/DETAIL.md, docs/DESIGN.md, docs/market/index.json, docs/market/index.html, src/prompts.js, src/cobweb/web.js, src/memory/tools.js, src/memory/command.js, test/apply.test.js, test/prompts.test.js, test/cobweb-web.test.js, test/cobweb-tools.test.js, test/cobweb-realdata.test.js, test/network-projects-readiness.test.js, test/net-api.test.js, test/glue-web.test.js, test/client-wiring.test.js, test/entry-page.test.js, test/memory-panel.test.js, test/memory-catalog.test.js, test/memory-skill.test.js, test/core-hardening.test.js, test/cases-ingest-hardening.test.js, test/integration-hardening.test.js, test/retrieval-memory-hardening.test.js, test/lock.test.js, test/yaml.test.js, evals/retrieval-cases.json, skills/cobweb.md, skills/memory.md, docs/plans/17-memory-skill-and-panel-guide.md ]
---

## 测试与体检

- 全量：`cd plugin && npm test`（= `node --test test/*.test.js`）。**2026-12-26 0.4.0 工作区**实跑：**92 个测试文件、808 tests / 808 pass / 0 fail / 0 skip**（约 44s；机器负载不同会有差异）。发布仓库（缺 `examples/`、`research/` 夹具）实跑：**805 pass / 3 skip / 0 fail**（共 808）。测试全绿只证明行为断言，不证明内容正确，也不是验收结论。
- 项目知识网/网络：`node --test test/cobweb-*.test.js`、`node --test test/network-*.test.js`（ids/anchors/basis/cases/state-overlay/projects-readiness）；加固：`test/core-hardening.test.js`、`test/cases-ingest-hardening.test.js`、`test/integration-hardening.test.js`、`test/retrieval-memory-hardening.test.js`；锁/YAML：`test/lock.test.js`、`test/yaml.test.js`；面板/接口：`node --test test/net-api.test.js test/glue-web.test.js test/client-wiring.test.js test/memory-panel.test.js test/entry-page.test.js`；记忆：`test/memory-*.test.js`。改 `src/cobweb/**`、`src/memory/**` 或 `src/lock.js` 后必跑对应分组 + 全量。
- 真实数据只读核对：`test/cobweb-realdata.test.js`（库缺失时 skip）：全库+cobweb frontmatter 可解析、旧 12 案例 0 FAIL、`checkCases` 13 条 WARN（6+2+5）、`checkIndexTrust` 5 处/3 文件、项目 `checkWeb` 0 FAIL、只读前后库/cobweb 字节不变；frontmatter 总数断言为 `>= 3266`（当前 47 概念后更多；以测试实际为准）。
- 项目体检：`cobweb_check({root, scope})`（或脚本调 `checkWeb`）；当前 `scope=project` **47 概念 / 19 决策，0 issues / 0 warnings**；`case`/`all` 13 WARN（旧案例已知：6 `W_DECISION_INCOMPLETE` + 2 `W_CASE_VERIFY_STALE` + 5 `W_INDEX_TRUST_STALE`）、0 FAIL；`/cobweb case check` 同 case 侧（精简版）。`ok` 只表示本 scope 无 FAIL。
- 检索评测（2026-12-26 0.4.0，对 `~/okf-lib`）：36 题中 26 题有效、10 题目标已不在库/标失效（历史数据变化，不计入指标）；只量词面排名，不是 agent 效果。评测函数：`src/retrieval-eval.js` + `src/search.js`；`/cobweb eval [--verbose|--baseline]`。
- 版本同步（0.4.0）：`package.json` = `0.4.0`；回退值——`src/prompts.js` 的 `PRODUCER`、`src/cobweb/web.js` 的 `PLUGIN_VERSION`、`src/memory/tools.js`、`src/memory/command.js` 均为 `0.4.0`（`test/apply.test.js`、`test/prompts.test.js` 等守着）；`generated.by` 写成 `dsh-cobweb/0.4.0`；`skills/cobweb.md` 与 `skills/memory.md` 的 `metadata.version` 为 `"0.4.0"`。改版本时同时改这些回退/断言；历史 0.3.1 只留在旧记录/旧决定。
- **不拿全绿当效果**：`ui-design/cases/案例-侧栏仪表盘首轮审计全绿.md` 是项目实测反例（审计零失败但人评差）；`check`/就绪度只报结构/计数。

## 打包与发布

- 本目录（工作插件）**没有发布脚本**；发布副本是同级 `dsh-cobweb-github/`（`origin https://github.com/Lime634/dsh-cobweb.git`，`main`）。工作插件本身不是 git 仓库。
- **同步**（在 `default-workspace` 下）：

  ```bash
  rsync -a --exclude='.git' --exclude='node_modules' --exclude='.state' --exclude='.dsh' \
    --exclude='*.tgz' --exclude='cli.js' --exclude='demo-audit-dash.png' \
    --exclude='scripts/' --exclude='audit/' dsh-cobweb/plugin/ dsh-cobweb-github/
  ```

  保留发布副本独有文件（`CODE_OF_CONDUCT.md`、`CONTRIBUTING.md`、`SECURITY.md`、`LICENSE`、`.github/`、`.gitignore`、`docs/.nojekyll`、历史 `*.tgz`），不要把工作区 `cli.js`、`demo-audit-dash.png`、`scripts/`、`audit/` 带进去；`rsync` 不带 `--delete`，删文件需在 release 侧核对后 `git rm`。同步后在 release 仓库跑同一套测试与 `npm pack --dry-run`。
- `package.json` 的 `files` 含 `cobweb`、`src`、`skills`、`tools`、`viewer`、`locale/*.json`、`evals/retrieval-cases.json` 等；`docs/` 不在 `files`（发布仓库仍跟踪 `docs/` 供 GitHub/Pages 展示）。0.4.0 的 `npm pack --dry-run`：release 179 文件、`dsh-cobweb-0.4.0.tgz`；工作插件 178 文件。
- **0.4.0 发布顺序（2026-12-26 实际；GitHub/个人索引发布，npm 于 2026-12-27 补发）**：
  1. 工作区/发布副本测试与 `npm pack --dry-run` 通过；`cobweb_check` project 0/0。
  2. **npm 补发（2026-12-27）**：旧本地 token 失效时 `npm publish` → `E404 PUT https://registry.npmjs.org/dsh-cobweb`、`npm whoami` → E401；更换维护者提供的 package-write token 后 `npm whoami` = `lime634`；首次 `npm publish ./dsh-cobweb-0.4.0.tgz --access public` 返回 `EOTP`（token 未开启 bypass 2FA），用 `--json` 取 `authUrl`/`doneUrl`，在已登录 npm 的浏览器完成一次性验证后以 `--otp` 重试成功（`2026-12-27 00:39:23 +08`；registry `time["0.4.0"] = 2026-12-26T16:39:23.886Z`，`publishTimestamp 1798303163`）。发布输出提示“being processed and may take a few minutes”，约 3 分钟内普通 `npm view` 仍为 `0.3.1`，`--prefer-online` 先看到 `0.4.0`；随后 `npm view dsh-cobweb version dist-tags --prefer-online` = `0.4.0` / latest `0.4.0`。随后 `main` 提交 `0c01291` 把 `docs/market/index.json` 的 0.4.0 source 改为 `{ "type": "npm" }`、`publishTimestamp` 取 npm 发布时间（1798303163），README/README.zh-CN 安装表 npm 行改为 `dsh-cobweb@0.4.0`，CHANGELOG/DETAIL/DESIGN/overview 与 `index.html` 同步；核对 Pages index 于 `00:44:24 +08` 起为 npm 源、market 页 200。
  3. release 仓库提交 `c550e331f8154e5cc2c48edf3775f4cf763e8365`（`release: 0.4.0 ...`）、打 annotated tag `v0.4.0`（tag 对象 `4490353d8bd18643a37034866ff9226c504000d9`）、推送 `main` 与 `v0.4.0`；`git ls-remote origin refs/heads/main refs/tags/v0.4.0` 核对。
  4. `gh release create v0.4.0 dsh-cobweb-0.4.0.tgz ...`：Release `https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.0`（2026-12-26T15:48:12Z，非 draft/非 prerelease）；发布时附件 `dsh-cobweb-0.4.0.tgz` 963361 字节、sha256 `bc7e1bdefc452b2ff11b50d9095dab667ee8077b118428d7479d8b3f2671ef01`（由 `c550e33` 构建）；npm 补发时用 `gh release upload v0.4.0 dsh-cobweb-0.4.0.tgz --clobber` 替换为与 npm 0.4.0 相同的 tarball：**964304 字节、sha256 `c906cdf8ffaabf5ec306c889ee67651d268f39c1be5bf7687c3a68a3df8dfb22`**（`gh release download`、本地 `npm pack`、npm 下载 tarball 的 sha256 一致；`*.tgz` 被 `.gitignore` 忽略，不入库），`gh release view v0.4.0` 核对非 draft/非 prerelease 与附件大小。
  5. **个人索引**：发布初期 `main` 提交 `17e0f4e` 把 0.4.0 写成 `source: { type: "git", url: "https://github.com/Lime634/dsh-cobweb", commit: "c550e331f8154e5cc2c48edf3775f4cf763e8365" }`（`publishTimestamp` = 提交时间 1798300064），保留 `0.3.1` npm 条目；npm 补发后 `main` 提交 `0c01291` 把 0.4.0 改为 `source: { type: "npm" }`、`publishTimestamp 1798303163`，保留 `0.3.1` npm 回退；`index.html` 安装说明改为 npm 0.4.0 推荐。核对：`gh api .../contents/docs/market/index.json?ref=main` 与 Pages `https://lime634.github.io/dsh-cobweb/market/index.json` 均含 0.4.0（npm 源、1798303163）与 `0.3.1`（npm）；Pages index 于 2026-12-27 00:44:24 +08 起切换完成（此前短暂仍为 git/1798300064），Pages market 页 200 且显示“0.4.0 已发布到 npm、GitHub 与个人索引 / npm（0.4.0） / dsh-cobweb@0.4.0”。注：tag `v0.4.0` 提交里的 `docs/market/index.json` 仍是发布前占位（`0.4.0` npm、timestamp 0），Pages 与 main 已由后续提交修正；未强推改写已发布 tag。
  6. 发布后把 commit/tag、Release、附件替换、npm 发布时间/摘要、索引切换与 Pages 核对结果补记到 CHANGELOG 0.4.0「发布后核对」、本过程与发布决定 outcome（cobweb 不改已发布代码；追加 `docs:` 提交推送）。已在本轮补记（index 提交 `0c01291`；后续补记提交见 CHANGELOG/Release notes）。
- **渠道（0.4.0，实际）**：npm `dsh-cobweb@0.4.0`（latest；0.3.1 为历史版本；旧 `@lime634/dsh-cobweb@0.3.0`、`@lime634/dsh-scribe` 已 deprecated）；GitHub tag/Release `v0.4.0`（附件 `dsh-cobweb-0.4.0.tgz`，npm 补发时替换为与 npm 0.4.0 相同的 tarball）；个人索引 `https://lime634.github.io/dsh-cobweb/market/index.json` + `market/` 页（0.4.0 = npm 源；0.3.1 = npm 回退；发布初期 0.4.0 曾为 git 源）；DSH.SO 只有 0.3.1 待审核条目（0.4.0 未单独提交，以维护者审核/自动同步为准；CDN 索引未收录）。`v0.3.1` 是历史包名/文档补丁；`v0.3.0` 历史。
- **发布后在线状态**：本机 3080 在 23:31 重启后运行 P0-C（PID 2002646；`/tmp/dsh-web-p0c-restart.log` `P0C_CHECK PASS`；live GET 无完成度字段，无头 Chromium 设置 → 记忆 11 控件）；发布 0.4.0 只改落盘/打包元数据，**未再重启 3080**。
- **文档面**：`README.md`/`README.zh-CN.md`、`CHANGELOG.md` 的 `[0.4.0]`、`docs/DETAIL.md`、`docs/DESIGN.md`、`docs/NETWORK.md` 状态注记、两个 skill、`docs/plans/14`–`17` 与本项目 `cobweb/` 同步；`cobweb/` 当前 **47 概念 / 19 决策**（本发布决定 `decisions/2026-12-26-release-0-4-0.md`），以 `cobweb_check` 与 `cobweb/index.md` 为准。`docs/plans/` 与 `docs/plans/eval/runs/` 的历史记录不改写（旧观测不代表当前行为）。
- **发布边界**：DSH.SO 待审核/更新不在本仓库控制内；H4 真人走查、受控成本对照仍未做；记忆未做真实写入/使用回看；不设验收/排名/效果数字。

## 相关

* [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)
* [不设验收门、不产出验收报告](../constraints/no-acceptance.md)
* [旧文档与遗留代码不是事实来源](../constraints/stale-docs-and-dead-code.md)
* [0.4.0 发布决定](../decisions/2026-12-26-release-0-4-0.md)
