---
type: Constraint
title: 外部输入与安全边界
description: 导入包、正文 HTML、YAML、路由/动作头与 /okf/net 权限、overlay 写入边界的安全约束。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:52.611Z" }
tags: [ constraint, security ]
paths: [ src/yaml.js, src/library.js, src/viz.js, src/portable.js, index.js, viewer/markdown.js, client.js, src/lint.js, src/net/api.js, src/net/model.js, src/cobweb/overlay.js, src/cobweb/anchors.js, src/cobweb/freeze.js, src/lock.js, test/lock.test.js, test/cases-ingest-hardening.test.js ]
---

- **把包当外部输入**：教程/社区包里的正文可能含 HTML、`</script>`、伪链接。`viewer/markdown.js` 换掉 renderer（原始 HTML 当文字、链接只认 `http(s)`/`mailto`/相对路径、图片不加载）；`src/viz.js` 的 `safeJson` 把 `<` 转 `\u003c`；`/okf/viz`、`/okf/dash` 带 `sandbox` CSP（不透明源 + 禁外部网络/脚本）。
- **导入闸门**：`installPack` 拒绝任何符号链接（防指向包外/写入逃逸），在暂存区复制后再查一遍并过 `lintDir(profile: import)`，通过才 rename 进 `packs/`；导入只看结构，不把社区包的写法差异当恶意。案例冻结 `stageCopy` 同样逐段 `lstat` 拒绝源路径中任何符号链接（文件/目录/中段；`E_CASE_SOURCE`，零落盘）。
- **YAML 解析 fail closed**：`src/yaml.js` 只认 OKF 需要的子集，未知写法抛错；`__proto__` / `constructor` / `prototype` 键直接拒绝，避免 frontmatter 伪造 `type` / `verified`。`cobweb_write` 拒绝结构化字段含 `\r`/`\n`/`\0`（`E_YAML_UNSAFE`），只有 `body` 可多行；`sources`/`verified`/`generated` 不能由参数伪造。写前严格 YAML 往返：序列化后 parse-back 与 meta/body 比对，不能无损读回的值 `E_YAML_ROUNDTRIP`、零落盘；`bundle.js` 的 `needsQuote` 对 URL 也按 flow 上下文加引号（含 `,`/`#`/`[`/`]`/`{`/`}`/`(`/`)`/空白等），避免写出读不回的 frontmatter。
- **路由不认路径参数**：`/okf/viz/<key>` 只查登记表（包名或哈希）；`packDir` 用 slug 查表、不拼路径；`libApi` 的 `concept` 先按 `<包>/<路径>` 拆分再查包表；`/okf/net` 的 `ref` 走 node/anchor 语法与目录内解析（`safeResolveUnder`，不许 `..`/绝对路径/越界）；打开目录只认登记过的绝对路径。
- **写动作要头**：`/okf/net/*` 全部要求 `x-scribe: 1`（缺→403 `E_FORBIDDEN`；含 GET，防跨站刷 activity/读本地数据）；`/okf/lib` 的 `act` 与 `ask`/`concept`/`eval`（GET 但写账本/全库扫描）同样要求（2026-12-23）；`?library=` 只切已登记库。`/okf/net` 自 2026-12-23 起注册为 prefix raw handler（否则宿主 resource 只答 GET/HEAD，`POST /okf/net/overlay` 不可达）；POST 体上限 16KB（超限 400 `E_BODY_TOO_LARGE`，适配层只保留 cap+1 字节、其余排空不缓存）、`op` 白名单、`add_edge` 至少一端在 scope 内、`aligns_with` 须非空 `evidence`；`by`/`at`/`note_seq` 由服务端填（`human:<user>` 或 `human:local`，永不接受 `ai:`）；只写 `$STATE/overlay/`，不写项目/案例/理论/basis/`influences`/activity；`content-type` 若非空须为 `application/json`（否则 `E_CONTENT_TYPE`）。
- **错误不泄漏**：`/okf/net` 错误统一 `{schema, ok:false, error:{code,message,detail?}}`，状态码 400/403/404/405/409/500/503，不回堆栈、不读项目外文件；响应 `cache-control: no-store`、`x-content-type-options: nosniff`；HEAD 只写头无响应体；raw 适配层把异常归一成 `E_INTERNAL` JSON。
- **交付前查泄漏**：`lint deliver` 查 `/home/<user>`、`/Users/<user>`、`dsh://`、`~/`、`localhost`、`sess_…`、`seq=` 等；`deliver` 还要求 `sources` 指向读者打得开的公开 URL 或包内真实文件，拒绝包外本机路径与不可核来源（`portable.js`）。
- **模型边界**：4 个 `cobweb_*` 不调模型；`/cobweb ingest` 调模型时只传文档段落与提示词，不传本机状态；预算与用量记录在包外账本，不进交付物。`cobweb_find`/`cobweb_show`/`cobweb_check` 只读；`cobweb_write` 只写项目；overlay 只由面板/命令写。

## 相关

* [面板、网络层、可视化与命令行工具](../elements/views-and-cli.md)
* [OKF 包读写、校验与检索核心](../elements/okf-core.md)
* [集成层：index.js 与面板入口](../elements/integration-shell.md)
