# 约束（Constraint）

* [落盘原子性与本地状态边界](atomic-state-boundaries.md) - 原子写/写事务、索引/日志/依据由程序维护、本地状态放包外、锁序与 overlay/activity 边界、导入暂存与目录即状态。
* [不设验收门、不产出验收报告](no-acceptance.md) - 当前代码已移除验收链；检查只是结构体检；遗留脚本/旧工具实现不得重新接线（0.3.0）。
* [出处、署名与确认的不变量](provenance-and-trust.md) - 知识库与项目知识网共用的信任规则：有源、逐字引用、机器只写 draft、人确认、不自证、保留历史、依据 pin 与 tierOf。
* [外部输入与安全边界](security-untrusted-input.md) - 导入包、正文 HTML、YAML、路由/动作头与 /okf/net 权限、overlay 写入边界的安全约束。
* [旧文档与遗留代码不是事实来源](stale-docs-and-dead-code.md) - 哪些旧文件/旧说法仍在（未注册工具、遗留脚本、未实现项、历史旧决策正文）；维护时以什么为准。
