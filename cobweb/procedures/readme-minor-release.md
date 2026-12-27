---
type: Procedure
title: README 维护：每个 0.n.x 小版本整体重构中英 README
description: 每个 0.n.x 小版本发布前整体重写中英 README（不做逐条追加），只留用户事实；历史、验证、覆盖计数留在 CHANGELOG、docs/plans 与 cobweb/；不写本机/测试机器细节。0.4.1 已提前应用一次，后续 0.4.y 只同步事实与链接，0.5.0 起恢复每个 0.n.x 整体重写。
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-27T09:50:24.928Z" }
paths: [ README.md, README.zh-CN.md, CHANGELOG.md, docs/plans/20-readme-restructure.md, docs/DETAIL.md, docs/plans/18-memory-panel-copy-and-disclosure.md, docs/plans/19-spider-web-adaptive-disclosure.md, cobweb/decisions/2026-12-27-release-0-4-1.md ]
refs: [ "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-27-memory-panel-copy-disclosure.md", "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-27-spider-web-adaptive-disclosure.md" ]
tags: [ procedure, readme, release, docs ]
---

## 何时做

- 准备发布下一个 `0.n.x` 小版本时（如 0.4.x → 0.5.0）：整体重写 `README.md` 与 `README.zh-CN.md`。
- `0.n.y` 补丁版本：只同步事实、版本号与失效链接，不整体重写。**例外**：0.4.1（2026-12-27）已提前按本规则整体重写一次（属 0.4.y 补丁）；后续 0.4.y 只同步事实与链接，0.5.0 起恢复每个 `0.n.x` 整体重写。
- 其他描述性文件（`docs/DETAIL.md` 当前口径、`docs/DESIGN.md`/`docs/NETWORK.md`/旧 plans 的历史标记）按同一规则处理：只保留当前事实或明确标注历史；不累积逐次补丁。

## 输入（先读，不凭旧 README 抄）

1. 当前能力与边界：`index.js`、`client.js`、`src/`、`cordis.patch.yml`、`package.json`、`skills/`、`locale/` 与对应测试。
2. 自上一个 `0.n.x` 以来的变更：`CHANGELOG.md` 的已发与 `[Unreleased]` 条目。
3. 实现记录与决定：`docs/plans/`（最近编号）、`cobweb/decisions/`、`cobweb/constraints/`、`cobweb/interfaces/`。
4. 发布事实：`package.json` 版本、GitHub tag/Release、npm 状态、个人索引与安装方式；只写已核实的，不写待审核状态为已上线。

## 步骤

1. **列能力**：项目网（cobweb/）、通用记忆、只读案例与理论、派生关系与条目页、随包 skill、面板两页、工具/命令/HTTP；逐项写出用户能做什么，不写内部覆盖会计与完成度台账。
2. **定结构**（中英一致）：头部/徽章 → 简介 → 目录 → 核心能力 → 快速开始（环境、安装、最短路径）→ 两个入口（工具/命令、面板、HTTP 简表）→ 数据与存储 → 配置 → 当前版本与边界 → 开发与测试 → 文档与记录 → 许可。
3. **整体重写 `README.zh-CN.md`**：只写用户需要的事实；方法/选项/预设使用当前书面名称；面板描述反映当前文案与自适应行为；边界写成明确限制，不写验收口吻。
4. **整体重写 `README.md`**：与中文同结构、同链接、同事实；不逐句直译导致重复；技术标识符保持一致。
5. **迁移历史**：逐次改动、测试/评测/走查记录、内部计数（如 91 项覆盖、notices 清单）、旧页面/旧发布细节，放回 `CHANGELOG.md`、`docs/plans/` 与 `cobweb/`；从 README 删除。旧过期描述（如旧层数范围、旧面板文案）直接改掉或删除，不保留“此前为…”的累积叙述。
6. **环境与隐私检查**：README 不写本机硬件、操作系统版本、CPU/内存、测试机器、端口、窗口尺寸、会话 ID、私有目录或用户名；只允许配置默认（如 `~/okf-lib`、`~/.local/state/dsh-cobweb`）、必要运行环境（Node.js ≥ 20、可选系统工具/模型依赖）与协议值（`human:local`、`human:<userName>`、环境变量名）。`file:`/`link:` 示例用通用 `/path/to/...`。
7. **核对链接与格式**：中英目录/节名一致；相对链接指向存在的文件；徽章链接与仓库一致；表格不被长文本撑破；代码块与命令可复制。
8. **记录与发布**：在 `docs/plans/` 写本次重构记录（结构、迁移表、验证、未做）；`CHANGELOG.md` 加条目；`cobweb/` 若规则/决定变化则写 Decision/Procedure；发布时同步 `package.json` 版本、徽章、安装地址与 `CHANGELOG` 版本标题；更新本流程。

## 检查清单

- [ ] 中英 README 节结构相同、链接目标存在、事实一致。
- [ ] 当前版本号、已发布事实、未发版记录位置正确；没有把未发版功能写成已发布。
- [ ] 工具/命令/路由/配置/预设与代码一致（数量、名称、默认值、限制）。
- [ ] 仅保留用户事实；内部覆盖计数、完成度台账、pending 明细、内部 notices code 不在 README。
- [ ] 没有本机/测试机器细节；没有私有路径、端口、窗口尺寸、会话 ID。
- [ ] 历史与验证在 CHANGELOG/plans/cobweb，而非 README。
- [ ] 不写验收/签字/通过率/效果数字；“结构 ok”“测试通过”不写成内容或效果证明。
- [ ] 旧过期描述已删除或改写，未保留“此前为…”的累积段落。
- [ ] `npm test` 与相关文档/链接核对已完成；未跑的不写成已跑。

## 不做

- 不把 README 当验收报告，不写签字或效果承诺；不把用户原话/要求写成项目来源。
- 不把测试/评测数字搬回 README 当卖点；不写未核实的外部仓库/市场状态。
- 不在 README 里堆完整 HTTP 字段、schema、兼容键或历史重命名表；细节指向 `docs/DETAIL.md` 与 `docs/plans/`。
- 不在本流程中改运行时行为、配置默认或工具面；需要时先按对应工程改动与决定记录完成。

## 相关

* [README 重构记录](../../docs/plans/20-readme-restructure.md)
* [0.4.1 发布决定](../decisions/2026-12-27-release-0-4-1.md)
* [两页 UI（蛛网/设置）](../decisions/2026-12-26-two-page-web-ui.md)
* [记忆面板文案与渐进披露](../decisions/2026-12-27-memory-panel-copy-disclosure.md)
* [蛛网页自适应与渐进披露](../decisions/2026-12-27-spider-web-adaptive-disclosure.md)
