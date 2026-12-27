---
type: Decision
title: 记忆面板文案与渐进披露：书面方法名、中文选项标签、折叠取舍与状态
description: 设置 → 记忆面板用书面直白的方法名与中文选项标签、每项一句说明；预设卡只留名称与一句说明，取舍与状态/重置折叠到二级；不改 11 个 WIRED 方法、5 个预设、默认值、运行时与 /okf/net/memory 形状。
status: draft
generated: { by: dsh-cobweb/0.4.0, at: "2026-12-27T09:24:38.663Z" }
paths: [ docs/plans/18-memory-panel-copy-and-disclosure.md, client.js, src/memory/catalog.js, src/memory/relations.js, src/memory/panel.js, test/client-wiring.test.js, test/memory-relations.test.js, docs/plans/12-memory-coverage-v1.md, CHANGELOG.md ]
refs: [ ui-design/facts/选择越多反应越慢呈对数关系.md, ui-design/facts/一次呈现的选项受短时记忆容量限制.md, ui-design/index.md ]
tags: [ decision, memory, panel, copy, disclosure ]
anchors: [ { id: a1, at: "client.js#memOptLabel", kind: function, note: 选项中文标签查找（字典缺失回退原 id） }, { id: a2, at: "client.js#MemoryPage", kind: function, note: 记忆页：方法说明、预设短描述与折叠取舍/状态 }, { id: a3, at: "src/memory/relations.js#deriveNotices", kind: function, note: 依赖/冲突提示的书面文案 }, { id: a4, at: "src/memory/panel.js#buildMemoryPanelState", kind: function, note: 面板 GET 形状不变 } ]
question_key: memory.panel_copy_disclosure
options: [ 保留技术方法名与原始选项值，仅在文档解释, 只压缩文案长度、不调整信息布局, 重写方法名/选项标签/说明，并把预设取舍与状态/重置折叠 ]
choice: 重写方法名/选项标签/说明，并把预设取舍与状态/重置折叠
why: 首屏原先同时展示技术方法名、原始选项值与 5 个预设的多行取舍，初次打开难以判断每项作用。保留全部可选项与默认不变，改用书面直白名称、中文选项标签与每项一句说明，并把取舍、状态与重置折叠到二级，可降低首屏选择与阅读成本，同时不改变设置可选化与 11 个可拨能力的边界。
decided_at: "2026-12-27T17:24:06+08:00"
influences: [ { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-24-settings-as-optionality.md", role: constraint, effect: 保留 5 预设与 11 可拨项，只改呈现，不删可选项, evidence: 该决定要求能力开关 + 多个可选项 + 多个默认预设 + 自定义；默认只是起点，未实现/高风险不假开。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-memory-panel-cleanup-p0c.md", role: constraint, effect: 保留总闸/5 预设/11 控件/候选与争议/冲突过期，不把内部完成度、台账与首期提示带回面板, evidence: 该决定删除只读台账/pending/实现状态卡，保留 11 WIRED 控件与候选/争议，台账留在 /memory status --json 与项目记录。 }, { node: "project:p-cc98da23-9e94-4350-be5f-aa9b0740eea3/decisions/2026-12-26-two-page-web-ui.md", role: constraint, effect: 记忆仍在设置页记忆子区，经 /okf/net/memory 取数，不新增页面或端点, evidence: 该决定把面板整合为蛛网/设置两页，设置分记忆/知识库/项目三子区（默认记忆）。 }, { node: "theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/facts/选择越多反应越慢呈对数关系.md", role: framing, effect: 把常用动作从同级选项里拎出并分组/折叠，而不是把全部选项都铺在首屏, evidence: Fact：Hick 定律下反应时间随选项数对数增长；对界面设计的含义是把常用动作从一堆同级选项里拎出来（分组、默认值、命令面板）比都摆出来快得多。, version: "sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b" }, { node: "theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/facts/一次呈现的选项受短时记忆容量限制.md", role: framing, effect: 首屏并发选项压到个位数，取舍与状态用折叠/分组承载, evidence: Fact：短时记忆一次约保持 7±2 个组块，超出需要外部结构承载；对界面设计的含义是筛选器、菜单、分组不要一口气平铺几十项，用分组与渐进披露把并发选项压到个位数。, version: "sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b" } ]
alternatives: [ { option: 保留技术方法名与原始选项值，仅在文档解释, rejected_because: 面板首屏仍需要读者先在脑中把 technical id 映射到行为，无法直接判断每项作用。 }, { option: 只压缩文案长度、不调整信息布局, rejected_because: 默认/推荐标签、预设取舍与状态明细仍同时铺开，首屏信息密度与选择数不降。 }, { option: 删除部分预设或方法以缩短页面, rejected_because: 违反设置可选化与 P0-C 保留 11 WIRED/5 预设的边界；问题是呈现而非能力过多。 } ]
---

## 决定

**记忆面板按“先看懂，再展开”重排首屏信息**：保留 11 个可单独调整的方法与 5 个预设，但重写呈现方式。

1. **方法名**由技术术语改为书面直白名称：手动写入、自动记录对话、存储形态、生效范围、自动带入记忆、压缩后恢复记忆、带入内容形式、每轮带入上限、主动检索记忆、时效衰减、写入规则与审批（`src/memory/catalog.js`，同步 12 §4 对账表）。
2. **选项显示中文标签**：`memory.opt.*` 覆盖单/多文件、OKF、三轨与全局、地图/摘要/片段五种形式、触发时机与写入策略值；原始 id 只在字典缺失时回退显示。未支持项仍带「暂不可用」文字标签。
3. **每项一句说明**：`memory.hint.<id>`；前端按服务端方法 id 查字典，不在 MemoryPage 内写死方法 ID。
4. **预设只显示名称、当前标记与一句说明**（`memory.preset.desc.*`）；「默认/推荐」标签不直接铺在首屏，适用/放弃/代价/说明移入可展开的取舍详情。
5. **状态与重置折叠**为详情块并移到方法区之后；布尔方法卡去掉重复的「点击切换」小字。
6. **依赖/冲突提示**改为书面易懂中文并使用新方法名；code、severity、ids 与触发条件不变；首期偏差仍不在面板显示。
7. **不变**：11 个 WIRED 方法、5 个预设、默认值、运行时行为、`/okf/net/memory` GET/POST 形状与动作白名单、候选/争议流程、`cobweb/` 与通用记忆的存储/写门/注入/捕获/检索。

## 为什么

- 首屏原先同时呈现 11 个技术方法名、原始选项值（如 `single-md`、`turn-end`、`map+snippet`）、5 个预设的多行取舍说明与状态明细；初次打开难以判断每项管什么、当前是什么。
- 库内 UI 先验支持减少同级选项与推迟细节：`ui-design` 的 Hick 结论把常用动作从同级选项里拎出（分组、默认值、命令面板）比全部铺开更快；短时记忆容量结论要求筛选器、菜单、分组不要一口气平铺几十项，用分组与渐进披露把并发选项压到个位数。两条均为 `unverified` 的纸面先验，只作设计参考，不是本项目实测。
- 设置是功能的可选化：能改的只有呈现，不是可选项本身。所以保留全部方法与预设，只把取舍、状态、重置延后到二级。

## 边界与不做

- 不改控件数量与默认；不把 5 个预设压缩成 3 个；不新增推荐自动选择逻辑。
- 不改 `controls` 形状、不新增 HTTP 端点、不改 `cobweb_write`/`memory_*` 工具面。
- 未做用户可用性实测、读屏/键盘逐项走查、A/B 对比或效果数字；测试只证明行为与文案断言。
- 未改 README 全量结构（按 0.n.x 版本另行重构）；未发版。

## 相关

* [设置是功能的可选化](2026-12-24-settings-as-optionality.md)
* [P0-C 产品面板清理](2026-12-26-memory-panel-cleanup-p0c.md)
* [两页 UI（蛛网/设置）与按需条目 HTML 页](2026-12-26-two-page-web-ui.md)
* [记忆运行时边界](../constraints/memory-runtime-boundaries-2026-12-26.md)
