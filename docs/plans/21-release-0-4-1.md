# 发布 0.4.1：记忆面板文案、蛛网自适应、README 重构与同批加固（2026-12-27）

> 状态：**已发布到 npm、GitHub 与个人索引（0.4.1）**。依据 [0.4.1 发布决定](../../cobweb/decisions/2026-12-27-release-0-4-1.md)、[18](./18-memory-panel-copy-and-disclosure.md)、[19](./19-spider-web-adaptive-disclosure.md)、[20](./20-readme-restructure.md) 与 [0.4.0 发布流程](../../cobweb/procedures/test-lint-release.md)。本页是发布执行记录，不是验收/签字；测试与核对不构成内容正确或效果证明。

## 1. 版本与范围

- 版本：`0.4.1`（补丁版本；不改 11 个可单独调整的方法、5 个预设、默认值、运行时行为、`/okf/net/memory` GET/POST 形状与 `/okf/net/graph` 契约）。
- 同步：`package.json` 0.4.1；`src/prompts.js`、`src/cobweb/web.js`、`src/memory/tools.js`、`src/memory/command.js` 回退值 0.4.1；`skills/cobweb.md`、`skills/memory.md` `metadata.version` 0.4.1；版本断言同步。
- 内容：18（记忆面板文案与渐进披露）、19（蛛网自适应与高级关系分组）、20（中英 README 整体重构与 `0.n.x` 规则）；同批加固：`/okf/net` readBase 5 秒 TTL + mtime 缓存与 overlay 失效、INJ-09 注入确认（pending→seen，5 分钟超时）、`cobweb_*` 逐工具注册隔离、真实数据基线随 2 个新增自设计案例更新。

## 2. 测试与检查

- 工作区全量：`node --test test/*.test.js` → **815 项 / 812 通过 / 3 失败 / 0 跳过**；3 项为既有语义层环境断言（`glue-web` 2、`semantic` 1），与本版改动无关；定向 `client-wiring` 24/24、`memory-catalog` 26/26、`memory-relations` 5/5。
- release 副本全量：`node --test test/*.test.js` → **815 项 / 812 通过 / 0 失败 / 3 跳过**（缺 `examples/`、`research/` 夹具的 3 项 skip；release 副本无 `.dense` 语义层）。
- `npm pack`（release 副本）：184 文件 / 956402 字节 / sha256 `4a5065ce8aaadb57964e3ea98dd717327ea9c0238bf8e4acb8e74578e7817d4c`。
- `cobweb_check`（project）：`ok:true`，52 概念 / 23 决策，0 issues / 0 warnings。
- README 相对链接：中英各 14 个，0 缺失。

## 3. 发布执行

1. 工作区改版本号、文案、README、CHANGELOG、DETAIL、DESIGN、market 页面与 `cobweb/`；`cobweb_check` 与定向测试通过。
2. `rsync` 同步到 `dsh-cobweb-github/`（保留 `CODE_OF_CONDUCT.md`、`CONTRIBUTING.md`、`SECURITY.md`、`LICENSE`、`.github/` 等发布独有文件）；release 副本全量测试通过；`npm pack` 生成 `dsh-cobweb-0.4.1.tgz`。
3. release 仓库提交 `532815693be243561ac751cee43b6cd5e81e1e2a`（`release: 0.4.1 记忆面板文案/蛛网自适应/README 重构（同批缓存与注入确认加固）`）；annotated tag `v0.4.1` → tag 对象 `d6f3593e183e1d0d70db30ba197268152f16e7b3`；推送 `main` 与 `v0.4.1`。
4. `gh release create v0.4.1 dsh-cobweb-0.4.1.tgz ...`：Release `https://github.com/Lime634/dsh-cobweb/releases/tag/v0.4.1`（非 draft、非 prerelease）；附件 956402 字节、sha256 同上。
5. `npm publish ./dsh-cobweb-0.4.1.tgz --access public`：首次返回 EOTP（token 未开启 bypass 2FA）；经已登录维护者浏览器一次性批准后，后台轮询以一次性 token + `--otp` 重试成功（`publish rc=0`）；registry `time["0.4.1"] = 2026-12-27T09:58:33.379Z`（17:58:33 +08），`publishTimestamp 1798365513`；`dist-tags.latest = 0.4.1`；0.4.0/0.3.1 保留。registry 下载 tarball 与本地 `npm pack`、GitHub 附件逐字节一致（956402 字节、sha256 `4a5065…`）。
6. `docs/market/index.json` 加入 0.4.1（npm 源、`publishTimestamp 1798365513`），保留 0.4.0/0.3.1；`docs/market/index.html` 更新 0.4.1 安装与说明；`main` 追加发布核对提交 `621ced6b0064cbf30e52e63dd674e64319aa5f83`。GitHub API 与 Pages index 于 2026-12-27 18:04:11 +08 起返回 `0.4.1:npm:1798365513`（另含 0.4.0/0.3.1）；Pages market 页 200 且含 0.4.1 安装/标签/附件。
7. 发布后记录：CHANGELOG `[0.4.1]`、DETAIL 当前版本/渠道、overview 当前版本、0.4.1 发布决定 outcome、本页；追加索引/Pages 核对提交。

## 4. 未做与边界

- 未重启 3080 后做真实浏览器逐屏复验；服务端文案（方法名/提示）需重启后生效，客户端改动刷新后生效。
- 未做 H4 真人 2–3 名独立走查、外部高星仓库 README 逐篇对照、README 真人审校。
- 不设验收/签字/效果数字；测试与检查只证明行为/结构与核对结果。
- 临时 npmrc、OTP 文件与授权轮询脚本在 `/tmp`，发布后清理；token 未写入仓库。
