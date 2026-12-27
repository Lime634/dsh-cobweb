# README 全量重构与 0.n.x 维护规则（2026-12-27，随 0.4.1 发布）

> 状态：**已实施（随 0.4.1 发布）**。中英 README 按当前能力整体重写（各 204 行 / 约 21–24KB），移除逐次累积的历史段落、内部覆盖计数与本机测试环境细节；新增 README 维护规则与 0.n.x 发布时整体重构的步骤。实现记录、验证数据与历史决定继续保存在 `CHANGELOG.md`、`docs/plans/` 与本项目 `cobweb/`。不设验收/签字。
> 依据：[README 维护规则](../../cobweb/procedures/readme-minor-release.md)、[16 两页 UI](./16-two-page-web-ui.md)、[18 记忆面板文案与渐进披露](./18-memory-panel-copy-and-disclosure.md)、[19 蛛网页自适应与渐进披露](./19-spider-web-adaptive-disclosure.md)。本页是实现记录，不是验收报告。

## 1. 问题与目标

- 旧 README 累积到 338 行 / 53–59KB：混入逐次版本后记、内部覆盖计数（91/40/34/17）、重复的验收/校验叙述、本机端口与窗口尺寸、测试计数与历史重命名表；部分描述已过期（如「深度 1–3」、旧六页、旧面板文案）。
- 目标：按常见高星开源 README 的结构整体重写——先让读者知道“这是什么、能做什么、怎么装、怎么用”，再给数据/配置/边界/文档入口；历史与验证留在 CHANGELOG、plans 与 `cobweb/`，不回流到 README。
- 约束：不编造未核实的能力；不写本机硬件、操作系统、测试机器、端口、窗口尺寸或私有路径（除配置项与必要运行环境）；中英 README 同结构、同链接、同事实。
- 说明：本次未拉取外部高星仓库逐篇对照（此前 web search 不可用），采用通行结构（概览 → 快速开始 → 能力/用法 → 数据/配置 → 版本与边界 → 开发/文档）；没有把外部仓库当依据写进项目决定。

## 2. 新结构（中英一致）

| 节 | 内容 |
|---|---|
| 头部 | 语言切换、icon、标题、一行定位、5 个徽章 |
| 简介 | 插件是什么；四条要点（项目网 / 通用记忆 / 派生关系与条目页 / 两个 skill）；当前发布与历史记录位置 |
| 目录 | 9 节 |
| 核心能力 | 项目网、决策与证据、只读案例与理论、通用记忆、关系视图、不自动下判断 |
| 快速开始 | 环境（DSH + Node.js ≥ 20；可选语义/PDF/docx 工具）；5 种安装方式；最短使用路径 5 步 |
| 两个入口 | 模型工具表（4 cobweb + 6 memory + 别名说明）；原生面板（蛛网/设置/记忆呈现/条目页）；命令表；HTTP 简表 |
| 数据与存储 | 对象/位置/写入方/身份表；项目网、案例、理论、通用记忆、状态与覆盖、兼容旧名 |
| 配置 | 9 行核心键 + 5 个记忆预设说明；指向 DETAIL |
| 当前版本与边界 | 0.4.0 范围；记忆首期 11 项/5 预设与未做项；面板/图切片限制；只读与不排名；不设验收；不做对话蒸馏；身份 |
| 开发与测试 | `npm test`、`npm pack --dry-run`、CI Node 20/22/24；测试只证行为 |
| 文档与记录 | CHANGELOG、DETAIL、DESIGN/NETWORK、plans、cobweb/、skills、CONTRIBUTING/CODE_OF_CONDUCT；README 维护规则 |
| 许可 | MIT |

## 3. 删除/迁移的内容

| 旧内容 | 去处 |
|---|---|
| 0.4.0 发布渠道/DSH.SO 审核/npm 历史细节 | `CHANGELOG.md`；README 只留当前发布与安装方式 |
| 逐次版本后记、旧六页/旧 P0 过渡描述 | `CHANGELOG.md`、`docs/plans/14`–`17`、`cobweb/decisions/` |
| 91 项覆盖计数（40/34/17）、13 个 notices code、pending 明细 | `docs/plans/12`–`17`；README 只保留 11 项可调/5 预设与未做项 |
| 本机测试计数、端口 3080/3081、Chromium 窗口尺寸、重启记录 | `CHANGELOG.md` 与 `docs/plans/15`–`17`；README 不写 |
| 旧「深度 1–3」「可选深度」 | 更新为窄栏 1–2 层、全宽/全屏 1–4 层（见 19） |
| 旧六页面板 / 内部完成度文案 | 不再出现在 README；面板能力按当前两页与 Area 1 文案描述 |
| 完整 HTTP 路由细节、兼容键细节 | `docs/DETAIL.md`；README 给简表与要点 |
| 「曾用名 dsh-scribe」整节表格 | 压缩为「兼容旧名」一条；完整变更在 CHANGELOG |

## 4. 验证

- 事实核对：工具/命令/路由/配置/预设/面板能力逐项对照当前 `index.js`、`client.js`、`src/`、`cordis.patch.yml` 与测试；不沿用旧 README 的过期数字。
- 结构：`grep '^#'` 核对中英节名一致；链接目标存在（CHANGELOG、docs/DETAIL、DESIGN、NETWORK、docs/plans、cobweb/、skills/、`cobweb/procedures/readme-minor-release.md`）。
- 本机环境数据扫描：README 中不含本机路径、端口、窗口尺寸、测试计数或机器配置；只保留配置默认（`~/okf-lib`、`~/.local/state/dsh-cobweb`）、必要运行环境（Node.js ≥ 20、可选系统工具）与协议值（`human:local`、`human:<userName>`）。
- 定向：`node --test test/client-wiring.test.js`（24/24）、`test/memory-catalog.test.js`（26/26）、`test/memory-relations.test.js`（5/5）仍通过；全量结果见 §4.1。
- 未做对外部高星仓库的逐篇对照；未做真人审读/语言审校。

### 4.1 全量测试实测

- 2026-12-27 `node --test test/*.test.js`（Area 1+2 代码与新增测试完成后）：**815 项，811 通过，4 失败，0 跳过**；4 项均为既有语义层环境断言与库内案例数基线（`glue-web` 2 项、`semantic` 1 项、`network-projects-readiness` 1 项），与本轮文档/README 改动无关，详见 [18 §4.1](./18-memory-panel-copy-and-disclosure.md)。
- README 链接存在性核对：中英各 14 个相对链接，0 缺失；节结构一致（10 个 `##`）。
- 未做外部高星仓库逐篇对照、真人审读/语言审校。

## 5. 维护规则（0.n.x）

- 每个 `0.n.x` 小版本发布前，按 [README 维护规则](../../cobweb/procedures/readme-minor-release.md) 整体重写中英 README，不做逐条追加；`0.n.y` 补丁版只在必要时改事实或链接。
- 历史、测试/评测/走查记录、逐次改动、内部覆盖计数留在 `CHANGELOG.md`、`docs/plans/` 与 `cobweb/`；不重新塞回 README。
- 其他描述性文件同规则：`docs/DETAIL.md` 保持当前口径；`docs/DESIGN.md`/`docs/NETWORK.md`/旧 plans 保留历史并标明状态；不在描述性文件中写本机硬件/测试机器细节（除配置与必要运行环境）。
- 发布时同步版本号、徽章、`CHANGELOG` 版本标题、安装地址与 `cobweb/` 记录；`cobweb_check`（project scope）结构通过不等于内容正确，也不作为验收。

## 相关

* [README 维护规则](../../cobweb/procedures/readme-minor-release.md)
* [18 记忆面板文案与渐进披露](./18-memory-panel-copy-and-disclosure.md)
* [19 蛛网页自适应与渐进披露](./19-spider-web-adaptive-disclosure.md)
* [16 两页 UI](./16-two-page-web-ui.md)
