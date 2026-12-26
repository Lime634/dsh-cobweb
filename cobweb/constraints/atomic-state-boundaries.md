---
type: Constraint
title: 落盘原子性与本地状态边界
description: 原子写/写事务、索引/日志/依据由程序维护、本地状态放包外、锁序与 overlay/activity 边界、导入暂存与目录即状态。
status: draft
generated: { by: dsh-cobweb/0.3.1, at: "2026-12-22T19:48:52.253Z" }
tags: [ constraint, state ]
paths: [ src/bundle.js, src/apply.js, src/journal.js, src/usage.js, src/influence.js, src/library.js, src/lock.js, src/cobweb/web.js, src/cobweb/basis.js, src/cobweb/state.js, src/cobweb/overlay.js, src/cobweb/case-verify.js, src/cobweb/freeze.js, test/lock.test.js ]
---

- **原子写与写事务**：`writeAtomic` 先写 `<file>.tmp-<pid>` 再 rename；`cobweb_write` 用事务：全部目标内容先在内存算好并校验，再批量写（概念→索引→日志→basis），任一失败按内存旧内容回滚（`E_COMMIT`），回滚也失败 `E_COMMIT_PARTIAL`；`basis.json`、overlay、registry/bindings 各自 tmp+rename；`activity.jsonl` 单行一次写、append-only。进程被杀/断电不在回滚范围，锁过期接管后由下一次写或 `check` 自愈。
- **索引/日志/依据由程序维护**：`applyOps` / `cobweb_write` 每次重建根与目录 `index.md` 并追加 `log.md`；根索引 frontmatter 的扩展键保留。`cobweb/` 的索引是 `expectedIndexes` 的精确输出，`checkWeb` 用内容比对抓 `E_INDEX_STALE`；`basis.json` 由 `initBasis` 只增/补空/不删（不是概念、不进索引/日志/搜索/viz）；`W_BASIS_STALE` 由下一次写自补。手改 `index.md`/`log.md` 会被下一次写覆盖/报 `E_INDEX_STALE`/`E_LOG_STALE`。
- **本地状态在包外**：游标、运行记录、证据、隔离区在 `<包父目录>/.scribe/<包名>/`；库账本/锁/回收站/影响账本在 `<库>/.state/`；笔记在 `<库>/notes/`；向量与模型缓存在 `packs/.scribe/`；`slot-index.json` 也在包外。交付物是整个包目录，状态不能住进去（`lint` 对包内 `.scribe` 报 FAIL）。
- **用户级状态目录**：`$DSH_COBWEB_STATE_DIR` → `$XDG_STATE_HOME/dsh-cobweb` → `~/.local/state/dsh-cobweb`（`src/cobweb/state.js`）：`projects.json`/`bindings.json`/`cases.json`（本地缓存，可删可重建）、`overlay/<scope>.json`、`activity.jsonl`（≥2 MiB 把旧档改名 `activity.1.jsonl`，只留 1 份）。**不随项目/库走、不写进项目或包、不进交付物**；`cobweb/basis.json` 是项目内唯一非概念 JSON（随项目走，`project_id` 只写一次）。overlay/activity 不参与 `checkWeb`。
- **锁与锁序（2026-12-23 加固）**：`withBundleLock`（`src/lock.js`；默认 `os.tmpdir()/dsh-cobweb-locks`，`O_EXCL` 租约 + 30s 心跳；同进程排队、跨进程 `E_LOCKED` 不丢写、重试）。锁键按目录 `realpath` 归一（`canonicalLockKey`；同一目录的符号链接别名共用一把锁）；过期锁接管先抢短命 `.takeover` 门（`O_EXCL`），用唯一 tombstone 原子 `rename` 搬走旧锁并校验 nonce，建好后再读回校验 nonce；过期 takeover 门同样可被搬走，不会卡死。锁序固定：项目/案例锁 → 状态锁；状态锁内绝不取项目/案例锁。`cobweb_write`、`/cobweb project init` 持项目锁后调 `bindSession`（状态锁）；`appendOverlayOp` 只取状态锁；`find`/`show`/`check` 不取锁（可能撞见进行中的写，瞬态 `E_INDEX_STALE`/`E_LOG_STALE`/`W_BASIS_STALE`，重跑即可）。
- **目录即状态**：`packs/` 是在用、`disabled/` 是停用、`downloads/` 是待采用、`local/` 是本地产出；`setEnabled` 是移动目录而非布尔位；`manifest.json` 只记事实，与位置不一致时位置赢。
- **导入先暂存**：`installPack` 复制到 `<库>/.state/tmp/`，复查符号链接（拒绝任何软链接），过 `lintDir(profile: import)` 后才原子 rename 进 `packs/`；失败进 `disabled/`，不留半个包。`<库>/cases/` 由数据步骤写入（只读使用；`freeze/add/verify` 已实现；`freeze` 逐段 `lstat` 拒绝符号链接源），不改旧 12 案例。
- **本地状态不进检索**：`collectDocs` 只扫带 `index.md` 的 `packs/`；点目录不是包；`notes/` 不参与 OKF 检索，由 `project.js` 单独对账/投影；`<库>/cases/` 由案例 loader 单独发现，不混进 `packs/` 扫描。

## 相关

* [OKF 包读写、校验与检索核心](../elements/okf-core.md)
* [文档入库与确定性落盘](../elements/ingest-and-apply.md)
* [出处、署名与确认的不变量](provenance-and-trust.md)
