# 元素（Element）

* [项目知识网模块（src/cobweb）](cobweb-module.md) - cobweb/ 的文件层、检索/切片、项目身份与依据、案例/overlay 状态、工具、每轮地图与加固（0.3.1 + 2026-12-23）的实现位置；Decision 可修订/删除。
* [文档入库与确定性落盘](ingest-and-apply.md) - 从文档/URL 抽断言到 applyOps 落盘、证据/状态/预算、截断续跑与笔记投影。
* [集成层：index.js 与面板入口](integration-shell.md) - DSH 服务接线、工具/命令/提示词/路由注册、两个 bundled skill（cobweb、memory）、两页面板（蛛网/设置；旧项目/案例/理论/检索页已移除）与设置页「记忆」子区（0.3.1 + 2026-12-23 加固 + 2026-12-26 记忆运行时/面板子集/P0 清理/CTL-09 skill）。
* [记忆子系统（src/memory）：注册表、存储、服务、工具与命令](memory-module.md) - 首期记忆运行时的入口与职责：91 项注册表/预设、$STATE/memory 存储、6 个 memory_* 工具、/memory 命令与设置页「记忆」子区（/okf/net/memory）面板子集、人确认、注入与轮末捕获、依赖/冲突/首期偏差 notices、bundled memory skill/指南（CTL-09）；与 cobweb/ 的边界。
* [OKF 包读写、校验与检索核心](okf-core.md) - bundle/yaml/text/lint/search/library 等模块的职责与边界；含案例/理论加载、锚点与 digest、锁和网络读模型的复用。
* [面板、网络层、可视化与命令行工具](views-and-cli.md) - 两页原生面板（蛛网/设置；设置页「记忆」子区，旧六页已删）、只读 /okf/entry、src/net 网络层（含 raw handler/面板错误与焦点、面板专用 /okf/net/memory）、保留的 viz/dash/viewer、tools/ask.mjs 与蓝图遗留脚本。
