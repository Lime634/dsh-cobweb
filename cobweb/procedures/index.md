# 做法（Procedure）

* [维护项目知识网的工作流](cobweb-workflow.md) - leader 与普通 agent 怎么用 4 个工具读/写/体检项目知识网，决定当时写但可修订/删除、用户来源边界、案例只读/确认与 overlay 边界。
* [扩展插件：模块、工具、路由、技能与配置](extend-plugin.md) - 新增能力时的落点与必改清单：4 工具、raw handler、命令、配置、两个 bundled skill、测试与知识网同步。
* [用 /cobweb ingest 沉淀文档与论文](ingest-document.md) - 入库命令、支持格式、抽取与闸门、hash 跳过/截断续跑、notes 投影与人工确认。
* [README 维护：每个 0.n.x 小版本整体重构中英 README](readme-minor-release.md) - 每个 0.n.x 小版本发布前整体重写中英 README（不做逐条追加），只留用户事实；历史、验证、覆盖计数留在 CHANGELOG、docs/plans 与 cobweb/；不写本机/测试机器细节。0.4.1 已提前应用一次，后续 0.4.y 只同步事实与链接，0.5.0 起恢复每个 0.n.x 整体重写。
* [测试、体检与打包发布（0.4.0）](test-lint-release.md) - 怎么跑测试与体检、版本同步、项目/案例检查；以及 0.4.0 的打包发布流程（同步 release 仓库、测试、npm pack、GitHub tag/Release、npm、个人插件索引与发布后核对）。
