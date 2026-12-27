# 记忆 skill、面板指南与 P0-C 面板清理（CTL-09，2026-12-26，已随 0.4.0 交付）

> 状态：**已实施（已随 0.4.0 一同交付；未单独发版）**。`CTL-09` 由 `partial` 升 `implemented`（X 接口）：新增 bundled `memory` skill，保留并更新 `cobweb` skill，补 README/计划中的面板与用法指南；不新增开关、不改预设/默认值/运行行为、不改 WIRED 11 项。
> **后记（2026-12-27，未发版）**：面板文案与信息层级以 [18](./18-memory-panel-copy-and-disclosure.md) 为准；蛛网页自适应与渐进披露见 [19](./19-spider-web-adaptive-disclosure.md)；中英 README 结构按 [20](./20-readme-restructure.md) 重写。
> 计数：`40 implemented / 34 partial / 17 design`（80 个可配置 M/O 仍 `31/32/17`）；91 = 11 可拨 + 24 已实现·恒开/命令用 + 9 恒开不变量/接口（7 I + 2 X：`CTL-02`、`CTL-09`）+ 30 未接线 partial + 17 design。
> 依据：[12 覆盖](./12-memory-coverage-v1.md) §4 CTL-09、§5.6；[13 开关](./13-memory-switches-v1.md) §10.1；[14 首期](./14-memory-first-slice.md)；[15 面板](./15-memory-panel.md)。本页是实现记录（CTL-09 + P0-C 面板清理）；未发版；实时验证见 §4/§6。

## 1. 范围

| 做 | 不做 |
|---|---|
| 新增 `skills/memory.md`：何时读写、6 个工具、direct/candidate、人工确认、设置 → 记忆面板指南、当前限制与边界 | 不改 `/memory` 命令、`memory_*` 工具、面板行为、配置/预设/WIRED 清单 |
| `index.js` 注册第二个 bundled skill；更新相关测试 | 不把技能清单/覆盖会计/91 项清单搬进 skill 或面板 |
| 更新 `cobweb` skill 中过期的“面板未做”表述，指向 `memory` skill | 不新增通用 HTTP/RPC、管理 API、多语言技能页 |
| 同步 `CTL-09` 状态、计数文案、README/README.zh-CN、12/13/14/15 与 cobweb 记录 | 不实现 12 项“本期不做”；不开始 P0-C 面板清理；不实现其余未接线/design 批 |

**定位**：`memory` skill 面向 agent，教它何时用记忆、如何提候选/请人确认、面板在哪里、哪些事不要承诺；面向人的用法与面板指南由 README 的「通用记忆」小节 + 本页承担。skill 正文不写开发/覆盖记账、不写验收口吻。

## 2. 交付

| 文件 | 变化 |
|---|---|
| `skills/memory.md` | 新增。frontmatter：`name: memory`、一行 description、`license: MIT`、`metadata.version: "0.3.1"`、`publisher: dsh-cobweb`。正文 75 行 / 约 4.4k 字符；覆盖：与 `cobweb/` 的分工、6 个工具、先读后写、manual 与 direct/candidate、候选确认前非 `verified`/`active`、人才能 approve/dismiss/硬删、设置 → 记忆面板指南、当前限制、5 步推荐流程、常用 `/memory` 子命令（以 `/memory help` 为准）。 |
| `skills/cobweb.md` | 保留 4 个 cobweb 工具与全部原有规则；记忆分工段加 `memory` skill 指引；修正“面板首期未做”“首期未做：记忆面板/HTTP”为“设置 → 记忆”与“只有面板专用 `/okf/net/memory` 子集”；未把面板/HTTP 子集说成通用 API。 |
| `index.js` | skill provider 注册 `cobweb`、`memory` 两个候选（rank 600），`get` 仍去掉 frontmatter；描述与 skill frontmatter 一致。 |
| `src/memory/implemented.js` | `CTL-09` → `implemented`（X 接口）；`IMPLEMENTED_INTERFACE_METHODS` 加 `CTL-09`；计数 40/34/17；24 项恒开/命令用、WIRED 11 项均不变。 |
| 文案/测试 | `panel.js` / `service.js` / `client.js` 的只读说明改为“9 项恒开不变量/接口（7 I + 2 X）”“30 项未接线 partial”；`test/glue-web.test.js`、`test/memory-implemented-labels.test.js`、`test/client-wiring.test.js` 更新；新增 `test/memory-skill.test.js`。 |
| 文档 | README/README.zh-CN 改为两个 bundled skill，更新计数与面板说明（并去掉旧的“32 项/原第 6 页”表述）；12/13 当前口径、14/15 加 CTL-09 后记；本页。 |

## 3. 免费试点

- 试点任务：用 `our-free-model`（DeepSeek V4.1 Flash）写 `skills/memory.md`，限定只读 5 个参考文件、只写这一个 skill 文件（另写 `/tmp/ctl09-report.md` 简报），不得改 `index.js`/测试/README/`cobweb/`，不得起子智能体。
- 结果：约 1 分 21 秒、8 步、约 394K 免费 token；写出 75 行 / 4393 字符；报告说明未实际运行验证、面板入口按 README/plan 15（plan 15 当时仍留旧“第 6 页”措辞）。根会话复核后调整了两处（“未接线开关不能改变运行”的表述、面板控件是开关/选项/数字而非都叫开关），并补注册/测试/文档/记录。
- 费用：免费模型 ¥0；根会话的集成/测试/文档成本按 GUI 费用面板另计；未新增 Qoder 调用。

## 4. 验证与边界

- 定向测试：`node --test test/glue-web.test.js test/memory-skill.test.js test/memory-implemented-labels.test.js test/memory-panel.test.js test/client-wiring.test.js` → **77/77 通过**（2026-12-26）。
- 全量：`node --test test/*.test.js` → **92 文件 / 808 项通过**（2026-12-26 本机，0 fail、0 skip）；不把未跑的结果写成已过。
- `cobweb_check`（project scope）：`ok:true`，45 概念 / 17 决策，0 issues / 0 warnings；结构 `ok` 仅表示结构，不是验收。
- **实时生效（CTL-09）**：2026-12-26 23:19:05 经 `systemctl --user restart dsh-web.service` 重启后，`/tmp/dsh-web-ctl09-restart.log` 记录 restart rc=0、`/okf/net/state` 200、`/okf/net/memory` 200、`/okf/entry` 200、`CTL09_CHECK PASS`；新回合 skill 目录已含 `cobweb` 与 `memory`。重启前 17:50 旧进程的“memory 未出现”只作历史记录，不再代表当前。
- P0-C 清理已在源码/测试/文档/记录完成（见 §6）；当前 3080 仍是 23:19 重启的 CTL-09 版本，P0-C 需再次重启后在线生效；未重启前只声称文件/测试/记录已改。
- 文档同步：README/README.zh-CN 已改两个 bundled skill 与 40/34/17；12/13/14/15 已加 CTL-09 后记；CHANGELOG 新增 P0/CTL-09 小节；`cobweb/` 45 概念/17 决策已同步；P0 决定保留 39/35/17 历史快照，CTL-09 决定单独记录 40/34/17。
- 12 项“本期不做”未动；5 项后续候选（`CAP-03`、`IMP-02`、`CAP-04`、`LIF-05`、`RET-03`）与其余小缺口仍在 B 待办；`CTL-09` 仅闭合“记忆专用 skill/面板指南”这一缺口。
- 未做：skill 内容的多语言版本、在面板内加“帮助/指南”按钮、实际用户/agent 使用回看、效果数字。

## 5. 后续

- 重启 3080 并验证 P0-C 在线：`/okf/net/memory` 不再含完成度/覆盖台账/首期偏差 notices；面板无只读区/pending 清单/实现状态；`/memory status --json` 仍保留完整 40/34/17 与 24+9+30 台账。
- B 后续批次从 31 项小缺口 + 4 项 wired partial 缺口 + 5 项后续候选中按收益/成本排；12 项不做保持排除。

## 6. P0-C 产品面板清理（2026-12-26，未发版）

**用户决定**：内部完成度/覆盖会计/未实现清单不放进插件成品面板；状态与台账留在项目记录 + `/memory status --json`；候选/争议复核属于产品流程，保留。

| 区域 | P0-C 结果 |
|---|---|
| 后端 `src/memory/panel.js` | `buildMemoryPanelState` 不再下发 `status.memory` 的 `implemented/partialMethods/designMethods/wiredMethods/wiredNote/knw`；`notices` 过滤 `kind:first-slice`；`controls` 仅 `{methods, presets, sessionModes}`；方法保留 `{id,name,value,enabled,source,pending,control}`，去掉 `status/note/wired/type/domain`；WRT 控件/校验错误改产品措辞（不再说首期/审批瀑布）。`/memory status --json`（`service.status`）不变，仍含完整台账。 |
| 前端 `client.js` | 删除只读台账卡（24+9+30+17 会计/清单）、pending 清单卡、方法卡实现状态/来源/pending/缺口标签、状态卡 pending/notices 计数、预设卡 pending 行；只读区 helper 与相关文案键一并删除。notices 仅在非空时渲染，且客户端也过滤 first-slice；保留总闸（含行内确认）、5 预设、11 控件、会话模式、候选通过/忽略、冲突/过期/问题只读卡。 |
| 文案 | 产品面板不再出现“首期未实现/已实现/部分实现/未接线/首期偏差”；不可选项统一“暂不可用/暂不可选”，触发点提示“当前不支持”；WRT risky 提示“高风险写审批当前不支持在面板修改”；预设说明去掉内部计划 § 引用与“候选未实测”字样（改为“尚未实测”）。 |
| 保留的运行时数据 | `status.memory.pending`（运行时未生效值）与方法 `source/pending` 仍在 GET JSON 中供诊断，但面板不渲染；候选/争议 `review` 不变；`/memory status --json` 与项目记录保留完整状态/台账。 |
| 测试 | `test/memory-panel.test.js`：断言 GET 无完成度/只读清单字段、controls 只有三项、方法无 status/note/wired、notices 无 first-slice、`service.status` 仍完整；`test/client-wiring.test.js`：静态断言不再渲染只读区/pending/实现标签，文案边界改为“不出现内部完成度与首期用语”；`test/memory-catalog.test.js` 预设说明更新后仍过。 |
| 验证 | 定向：`memory-panel` 14/14、`client-wiring` 22/22、`memory-catalog` 26/26；全量 `node --test test/*.test.js` → **92 文件 / 808 项通过**（0 fail、0 skip）。`cobweb_check`（project scope）：`ok:true`，46 概念 / 18 决策，0 issues / 0 warnings（结构 `ok` 仅表示结构，不是验收）。 |
| 边界 | 不改运行时行为/开关/预设/默认/WIRED 11/工具/命令/HTTP 动作；候选/争议复核保留；12 项“本期不做”仍排除；不改 `/memory status --json` 的完整台账；未实现项与 5 项后续候选仍在 B 待办。未发版。 |
| 在线状态 | 代码/测试/文档/记录已改；当前 3080 仍是 23:19 CTL-09 版本，P0-C 待重启后复验（见 §4）。 |
