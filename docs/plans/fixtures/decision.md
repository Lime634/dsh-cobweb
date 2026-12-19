---
type: Decision
title: 面板当前态由单一布尔驱动
description: 当前视图的样式、aria-selected 与 tabIndex 都从同一个 view 布尔派生，不另写高亮状态；依据是 Carbon 侧栏先例与键盘可达约束。
status: draft
generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:15:00.000Z" }
tags: [decision, panel, fixture]
paths: [client.js, viewer/tokens.css]
refs: [ui-design/constraints/焦点必须可见且键盘可达.md, case:c-5bff981336]
decided_at: "2026-12-19T11:50:00.000Z"
question_key: panel.current_state
options: [各视图各自维护高亮样式, 单一布尔同时驱动样式与 aria 属性]
choice: 单一布尔同时驱动样式与 aria 属性
why: 当前页对读屏可见，视觉与语义不漂移
influences:
  - node: case:c-5bff981336#a1
    role: decisive
    effect: 用单一布尔同时驱动样式与 aria 属性，替代各视图各自维护
    evidence: "case 原文（L34）：当前态用一个布尔同时驱动样式与 aria-current / aria-selected，不许两处各写一份。"
    counterfactual: 没有这条先例，面板会按各视图分别维护 active 类，读屏与视觉可能漂移
    version: "casefile:sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93"
  - node: theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/constraints/焦点必须可见且键盘可达.md
    role: constraint
    effect: 要求折叠态保留可达入口、当前项可被读屏感知
    evidence: "theory 正文：焦点环不能被抹掉；交互元素要用原生可聚焦元素。性质为论文/设计系统先验（prior: likely），非项目内实测。"
alternatives:
  - option: 各视图各自维护高亮样式
    rejected_because: 样式类与 aria 属性各写一份，容易漂移
    when_better: 视图很少且没有读屏要求时，实现更直接
    evidence: "case 原文（L30）：视觉当前类与 aria-current 由同一个布尔驱动；一旦有代码直接写样式类绕过 isActive，语义就丢了。"
outcome:
  observed: 面板的 3 个视图共用同一个 view 布尔，样式只由 aria-selected 选择器选择，读屏与视觉一致
  numbers: "独立高亮状态 0 处；tab 的 aria-selected 与 tabIndex 由同一布尔派生"
  at: "2026-12-19T12:10:00.000Z"
review:
  verdict: 成立
  when_other_better: 若某个视图不能复用同一 tab 语义（例如独立弹层），另写选择器可能更直接，但仍应让样式从 aria 状态派生
  at: "2026-12-19T12:10:00.000Z"
anchors:
  - { id: a1, at: "client.js#L1703-L1705", kind: snippet, note: "tab 的 aria-selected 与 tabIndex 都由 view 布尔派生（I3 重写后的当前行号；锚点会随面板改动漂移）" }
  - { id: a2, at: "client.js#L1241", kind: spec, note: "当前态样式只通过 aria-selected 选择器选择" }
---

（fixture 示例：演示项目 `Decision` 概念的全部结构化字段，不是 dsh-cobweb 的真实决策记录。安装方式见 `fixtures/README.md`；放到 `cobweb/decisions/panel-current-state.md` 后，`client.js` 的行号与 `paths` 都指向本仓库真实文件。）

**问题**：当前页/当前视图的高亮状态由谁驱动？每个视图各自维护一份样式类，还是让样式与读屏属性都从同一个「当前」布尔派生？

**决定**：单一布尔。`aria-selected`、`tabIndex` 与样式选择器都从 `view === v.id` 派生；视图切换只改 `view`，不另存一份高亮状态。

**为什么**：视觉高亮与读屏当前项各写一份就会漂移；Carbon 侧栏案例的失分点正是绕过 `isActive` 直接写样式类（`case:c-5bff981336`，原文 L30）。约束来自「焦点必须可见且键盘可达」这条先验（`ui-design`，论文/设计系统先验，非项目内实测）。

**备选**：各视图各自维护高亮样式。视图很少、没有读屏要求时它更直接；但只要有一个视图绕过 `aria-selected`，语义就丢了。条件写进 `alternatives[].when_better`。

**结果与复盘**：见 frontmatter 的 `outcome` / `review`；正文只做叙述，不替代字段。没有 `outcome` 时不要写「更优/更好」；没有记录就显示「未回看」。
