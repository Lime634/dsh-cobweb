# 接口（Interface）

* [案例与理论：只读 OKF 包与 sidecar 推断](case-and-theory.md) - 本地知识库里的案例/理论只读视图：旧 12 案例、annotations 推断、新式案例包、人工确认 verify、纯案例库、信任与 13 案例现状。
* [cobweb/ 格式与工具契约](cobweb-format.md) - 项目知识网的目录、frontmatter、锚点/Decision/影响字段、Decision 可修订与版本钉边界、basis.json、节点 ID、检查项与旧数据兼容。
* [命令、配置与 skill](commands-and-config.md) - /cobweb、/blueprint 与 /memory 的活跃子命令（含 case verify、init 锁）、cordis 配置、状态目录、6 个 memory_* 工具，以及注册两个 bundled skill（cobweb、memory）的现状。
* [HTTP 端点、/okf/net 与两页原生面板](http-and-panel.md) - HTTP 端点、/okf/net raw handler 与 overlay POST、面板专用 /okf/net/memory、/okf/lib 动作头、两页原生面板（蛛网/设置；设置页「记忆」子区，旧六页已删）、只读 /okf/entry、面板错误/busy/焦点、能答边界与未做项。
* [本地知识库布局与信任层](library-layout.md) - 库目录（packs/cases/annotations）、OKF 包含义、状态/信任/先验字段、lint 三档与导入闸门；13 案例与信任现状 + 人工确认/纯案例库。
* [记忆运行时接口：memory 配置、/memory、memory_* 与存储/审计契约](memory-runtime.md) - 首期记忆运行时的对外契约：memory 配置与运行时设置、/memory 子命令、6 个 memory_* 工具、面板专用 /okf/net/memory 与设置页「记忆」子区子集、notices 依赖/冲突/首期偏差提示、$STATE/memory 存储/审计/注入日志、人确认与错误码；只有 11 个 WIRED 可由 /memory set 改变运行；24 项已实现·恒开/命令用（无需开关）与 9 项恒开不变量/接口（7 I + 2 X：CTL-02、CTL-09）只读；30 未接线 partial 与 17 design（5 候选 + 12 不做）只读；memory skill/指南只是文档（CTL-09），不新增接口；不包含通用 HTTP/RPC、全量设置页与未实现方法。
* [注册给模型的工具（4 个 cobweb_* + 2 别名）](model-tools.md) - 当前注册的 4 个正名工具与一版别名、find 的 path/at 与 status、Decision 可修订/删除/改类型、版本钉/锁/事务/错误码摘要。
