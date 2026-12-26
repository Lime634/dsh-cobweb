# 记忆覆盖附录（来源逐项抽取）

> 这是 [12 记忆功能与接口覆盖](../12-memory-coverage-v1.md) 的原始证据附录；**静态阅读，未运行插件/模型/MCP**。  
> 8 个核心源 + 7 个相邻源以案例/`assets/src` 快照（pin）为准；deja-vu 当前上游文档单列，不混入 pin；OKF 为现有 0.3.1 现状。

| 文件 | 覆盖来源 | 说明 |
|---|---|---|
| [primary-a.md](./primary-a.md) | memos、dsh-memento、deja-vu、dsh-fish-memory | 4 个 memory-family 源；含 envelope 对账、工具/命令/接缝/存储/检索/注入/写入/生命周期/配置/导入导出/观测/未知/功能候选 |
| [primary-b.md](./primary-b.md) | dsh-mnemon、dsh-prime-memory、meow-memory、dsh-auto-memory | 4 个 memory-family 源；同上；含 16/30/8/7 工具与 RPC/路由/面板对账 |
| [adjacent.md](./adjacent.md) | DSH Dot、dsh-project-manager、dsh-project-memory、causal-memory、dsh-memoir、dsh-projects-mode、dsh-projects | 只抽记忆相关面；每例列“未纳入的纯项目/任务/界面功能”；含跨案例对照与源内矛盾 |
| [okf.md](./okf.md) | 现有 dsh-cobweb / OKF 0.3.1 | 我方来源的现状：工具/命令/接缝/存储/检索/注入/写入/生命周期/项目/决策/观测/控制/未知 |
| [deja-upstream.md](./deja-upstream.md) | deja-vu 当前上游文档 | **非 pin**，只补快照未知；不能当 pin 证据 |
| [audit-primary.md](./audit-primary.md) | 独立复核：8 个核心源 vs 12/13 | 只读复核；4 阻断/14 重要/7 建议；问题与修法见 12 §8.3 |
| [audit-adjacent-okf.md](./audit-adjacent-okf.md) | 独立复核：相邻 7 + OKF + deja 补充 | 只读复核；1 阻断/10 重要/5 建议；问题与修法见 12 §8.3 |
| [verify-round2.md](./verify-round2.md) | 第二轮独立复核：核对 12/13 修正 | 5 阻断：3 已修/2 部分；指出 2 类残余阻断（§5.3、图谱默认）；lead 已按报告修 |
| [verify-round3.md](./verify-round3.md) | 第三轮窄复核：确认第二轮残余已修 | **无阻断**；二轮 2 类阻断均已修；6 项重要已修/2 组部分/低残留；未做第四轮 |

## 读法

- 先看 12 的 12 域方法表，再回本目录查某个来源的具体接口/证据。
- 附录里的 `M`/`T`/`D`/`F`/`c-…` 等缩写按各文件开头约定；`aN`/`dN` = 案例锚点/决定；`Lx` = 源码/README 行号。
- 附录原样保留“观察到的默认”与“未知/待核”；不要把它们当推荐或已验证。
- 复核/修订：独立复核记录将写回 12 §8.3；本目录行如有更新，以 12 为准并同步。

## 相关

* [12 记忆功能与接口覆盖](../12-memory-coverage-v1.md)
* [13 记忆方法开关](../13-memory-switches-v1.md)
* [08 功能单元清单](../08-feature-units-v1.md)
