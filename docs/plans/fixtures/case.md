---
type: Case
case_id: c-7a3f9c2e1b
title: 案例：面板当前态用单一布尔驱动样式与 aria 属性
description: 侧栏面板把当前视图收拢成一个布尔：样式只经由 aria-selected 选择器派生，tabIndex 与读屏状态读同一个值；快照含一小段状态函数与两条面板检查断言。
status: draft
generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T12:10:00.000Z" }
sources: [ { id: s1, resource: "assets/src/audit/panel-audit.json", title: "冻结快照：面板检查" } ]
family: panel-remake
source: { kind: local, resource: "project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c", verifiability: none }
snapshot: { kind: project, source: "project:p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: copied, fingerprint: "sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99" }
anchors:
  - { id: a1, at: "assets/src/snippets/current-state.js#currentState", kind: function, note: "当前态判断：activeId === id", from: "src/panel/current-state.js#currentState" }
  - { id: a2, at: "assets/src/audit/panel-audit.json#L2-L5", kind: spec, note: "两条面板检查：当前项唯一、展开入口仍在 Tab 序里" }
  - { id: a3, at: "assets/src/snippets/current-state.js#L6-L13", kind: snippet, note: "tab 的 aria-selected 与 tabIndex 由同一布尔派生" }
decisions:
  - id: d1
    question_key: panel.current_state
    question: 当前页的高亮状态由谁驱动？
    options: [各视图各自维护高亮样式, 单一布尔同时驱动样式与 aria 属性]
    choice: 单一布尔同时驱动样式与 aria 属性
    why: 当前页对读屏可见，视觉与语义只有一处真相
    influences:
      - node: case:c-5bff981336#a1
        role: decisive
        effect: 用单一布尔同时驱动样式与 aria 属性，替代各视图各写一份高亮
        evidence: "case 原文（L34）：当前态用一个布尔同时驱动样式与 aria-current / aria-selected，不许两处各写一份。"
        counterfactual: 没有这条先例，面板会按各视图分别维护 active 类，读屏与视觉可能漂移
        version: "casefile:sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93"
      - node: theory:ui-design@sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b/constraints/焦点必须可见且键盘可达.md
        role: constraint
        effect: 要求折叠态保留可达入口，当前项可被读屏感知
        evidence: "theory 正文：焦点环不能被抹掉；交互元素要用原生可聚焦元素。性质为论文/设计系统先验（prior: likely），非项目内实测。"
    alternatives:
      - option: 各视图各自维护高亮样式
        rejected_because: 样式类与 aria 属性各写一份，容易漂移；Carbon 案例的失分点就是绕过 isActive 直接写样式类
        when_better: 视图很少且没有读屏要求时，实现更直接
        evidence: "case 原文（L30）：视觉当前类与 aria-current 由同一个布尔驱动；一旦有代码直接写样式类绕过 isActive，语义就丢了。"
    decided_at: "2026-12-19T11:50:00.000Z"
    outcome:
      observed: fixture 中 3 个视图共用同一个 view 布尔，样式只由 aria-selected 选择器选择，读屏与视觉一致
      numbers: "独立高亮状态 0 处；aria-selected 与 tabIndex 都由同一布尔派生"
      at: "2026-12-19T12:00:00.000Z"
    review:
      verdict: 成立
      when_other_better: 若某个视图不能复用同一 tab 语义（例如独立弹层），另写选择器可能更直接，但仍应让样式从 aria 状态派生
      at: "2026-12-19T12:00:00.000Z"
  - id: d2
    question_key: panel.keyboard_reachability
    question: 折叠或收起的导航项要不要留在 Tab 序里？
    options: [把子项整体移出 Tab 序并保留展开入口, 让折叠子项继续参与 Tab 序]
    choice: 把子项整体移出 Tab 序并保留展开入口
    why: 键盘不会穿进看不见的内容，同时仍有一条可达路径打开导航
    influences:
      - node: case:c-5bff981336#a2
        role: constraint
        effect: 折叠子项退出 Tab 序时，展开按钮本身必须留在 Tab 序里
        evidence: "case 原文（L20，摘录）：折叠且非 rail 时 tabIndex 取 -1；代价是键盘用户必须先展开导航"
        version: "casefile:sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93"
    alternatives:
      - option: 让折叠子项继续参与 Tab 序
        rejected_because: 键盘会进入视觉上不可见的菜单项
        when_better: 折叠态仍完整展示全部子项（只是缩短高度）时
        evidence: "case 原文（L28）：折叠态把导航项整体移出 Tab 序，可见性收缩换来的是键盘多一步"
tags: [case, panel, fixture]
---

（fixture 说明：本文件是 P1 契约示例，用来演练 `case.md` 的新式字段；代码、数字与时间都是合成样例，不是 dsh-cobweb 的真实案例记录，也不作为验收结论。）

面板把“当前视图”当成一个布尔：`tabProps` 从 `currentState` 派生 `aria-selected`、`tabIndex` 与 `data-current`，样式只通过 `[aria-selected="true"]` 选择器取当前态；视图切换只改 `activeId`。见 [状态函数](assets/src/snippets/current-state.js) 与 [面板检查快照](assets/src/audit/panel-audit.json)。

## 决定

* **d1 当前态谁驱动**：单一布尔；先例是 Carbon 侧栏案例的当前态做法（`case:c-5bff981336#a1`，作者明示的 `influences` 见 frontmatter）。
* **d2 折叠子项与 Tab 序**：子项整体移出 Tab 序，展开按钮留在 Tab 序里（`case:c-5bff981336#a2`）。

## 代价与条件

* 样式只能经 `aria-selected` 选择器派生；若某个视图绕过它直接写样式类，语义立刻漂移（Carbon 的失分点）。
* 键盘用户仍要多一步展开；所以展开按钮必须留在 Tab 序里。
* 没有写 `parts` / `failures` / `checks` / `envelope`：新式案例以 `snapshot` 为判据，这些字段可省；旧式案例仍按旧规则要求它们。
