---
type: Element
title: OKF 包读写、校验与检索核心
description: bundle/yaml/text/lint/search/library 等模块的职责与边界；含案例/理论加载、锚点与 digest、锁和网络读模型的复用。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:53.277Z" }
tags: [ element, okf, library ]
paths: [ src/bundle.js, src/yaml.js, src/text.js, src/lint.js, src/search.js, src/semantic.js, src/library.js, src/libraries.js, src/blueprints.js, src/influence.js, src/map.js, src/hint.js, src/lock.js, src/cobweb/ids.js, src/cobweb/anchors.js, src/cobweb/cases.js, src/cobweb/basis.js, test/core-hardening.test.js, test/lock.test.js, test/yaml.test.js ]
---

这组模块同时服务知识库包与项目知识网；`src/cobweb/` 与 `src/net/` 尽量复用它们而不是另写一套。

- `bundle.js`：frontmatter 序列化/反序列化、`serializeConcept`、`loadBundle`、`rebuildIndex`/`buildDirIndexes`、`appendLog`、`writeAtomic`、`encodePath`/`decodePath`。写入一律“临时文件 + rename”；根索引 frontmatter 的扩展键保留。`needsQuote` 对 URL 也按 flow 上下文规则加引号（含 `,`/`#`/`[`/`]`/`{`/`}`/`(`/`)`/空白等），保证序列化往返可读（2026-12-23）。
- `yaml.js`：只解析 OKF 需要的 YAML 子集（标量、行内映射/序列、块序列/嵌套映射），遇到不认识的写法直接抛错（fail closed）；拒绝 `__proto__` 等原型链键。P4 修了 `\`/`"` 转义、引号扫描与 flow 内引号/冒号切分；`cobweb_write` 另拒绝结构化字段含换行/NUL（`E_YAML_UNSAFE`）。**2026-12-23**：URL 在 flow 上下文按需加引号；序列化后、落盘前严格 parse-back 并与 meta/body 比对，不能无损读回的值（number/Date/Map/RegExp/坏键等）抛 `E_YAML_ROUNDTRIP`、零落盘。旧 27 个含 `\"` 的库文件只改变解析出的显示串，不写字节/不改 digest。
- `text.js`：`normalize`、`quoteInSource`（逐字子串，拒绝省略号拼接）、`tokens`（中文二元组、英文词、数字）、`lcsRatio`/`lcsTokenRatio`/`coverage`、`proseOnly`、`splitDocument`、`parseTimestamp`。
- `lint.js`：`lintDir`/`lintFiles`，三档 `import`/`local`/`deliver`。检查 `type`、`status`、`generated.by/at`、`verified`、`sources`、信任一致性（`E_TRUST_SELF_VERIFIED`/`E_TRUST_STATUS`）、索引形状与链接、反查“每个概念是否被索引列出”、日志形状与日期倒序；`deliver` 档另查泄漏/自足/变更史。`cobweb/` 仍直接过 `lintDir(profile: "local")`。
- `search.js`：`collectDocs` 只扫带 `index.md` 的 `<库>/packs/<包>`；`buildIndex` + `search`（IDF 加权 × 查询覆盖率 / 长度归一化，手写同义词只扩查询侧）；`diagnose`/`askHint` 在词面明显对不上时给提示。`/cobweb ask`、`tools/ask.mjs`、面板 `/okf/lib/ask` 共用这一份。项目/案例/理论的 `cobweb_find` 是 `src/cobweb/search.js` 的 `findConcepts`（复用同一打分，扩 scope/过滤/清单/ref 解析）。
- `semantic.js`：可选语义层（`@huggingface/transformers`，默认模型 `Xenova/bge-small-zh-v1.5`）；RRF 融合词面与语义（默认语义权重 0.7、k=30）；没装/加载失败静默退回词面。
- `library.js`：库目录与生命周期。`local/` 本地产出、`downloads/` 待采用、`packs/` 唯一扫描范围、`disabled/` 物理停用；`installPack` 在暂存区过导入闸门（`lintDir(profile: import)` + 符号链接拒绝）后原子 rename；`setEnabled` 是移动目录；`collectPack` 把本地产出收进库。
- `libraries.js`：多库登记（配置 `libraries` ∪ 注册文件）与 `pickLibrary`；`index.js` 用 `AsyncLocalStorage` 按请求/调用切换当前库，避免并发互相踩。
- `blueprints.js`：只读扫描 `blueprints/*.md` 与包外 `slot-index.json`，供理论页“库管理”/旧看板看骨架/缺口；不做构建、填料或验收；蓝图不进 theory/case 节点。
- `influence.js`：旧库影响账本（`<库>/.state/influence.jsonl`）：召回注入、翻库、读条目、记录 token；`summarizeInfluence` 给旧看板；只记“发生过什么”，不猜因果。新的查阅记录在用户级 `$STATE/activity.jsonl`，两者都不是 `influences`。
- `map.js` / `hint.js`：库地图（库在哪、有什么、怎么翻）与子 agent 的定向提示（用现有 BM25 选最相关的包与三条切入）。
- `lock.js`：`withBundleLock(dir, task, { lockRoot, ttlMs, now })` 通用目录锁（默认 `os.tmpdir()/dsh-cobweb-locks`；`O_EXCL` 租约 + 30s 心跳；同进程排队、跨进程 `E_LOCKED`）。2026-12-23 加固：锁键按目录 `realpath` 归一（符号链接别名共用一把锁）；过期锁接管先抢短命 `.takeover` 门，再用唯一 tombstone 原子搬走并校验 nonce；过期 takeover 门也能被安全搬走；`withBundleLock` 队列键 canonical。项目写/`project init`/案例冻结与确认/用户状态写共用；锁序 项目/案例 → 状态。
- `src/cobweb/{ids,anchors,cases,basis}.js`：digest/快照指纹/旧案例 ID、锚点校验与切片定位、案例发现/加载与 annotations、basis 读写/合并/对账；`src/net/*` 消费这些 loader 做读模型（不再另写扫描/摘要）。

## 相关

* [项目知识网模块（src/cobweb）](cobweb-module.md)
* [本地知识库布局与信任层](../interfaces/library-layout.md)
* [案例与理论：只读 OKF 包与 sidecar 推断](../interfaces/case-and-theory.md)
