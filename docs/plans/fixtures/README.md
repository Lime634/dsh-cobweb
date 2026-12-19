# P1 fixtures：安装映射与校验结果

状态：P1 契约示例（合成数据），配合 `../01-schema-and-identity.md`。**不是** dsh-cobweb 的真实决策/案例记录，不用于验收、报告或签字。
日期：2026-12-19。文件都是实际可安装的样例；`case.md`、`decision.md` 可过现有 `parseYaml` 与 `serializeFrontmatter` 往返。

## 1. 文件与安装位置

`fixtures/` 本身模拟一个装有全部样例的环境；单独文件按下面映射复制（**只读示例，别直接拷进本仓库的 `cobweb/`**）：

| fixture | 复制到 | 说明 |
|---|---|---|
| `case.md` + `assets/src/**` | `<库>/cases/c-7a3f9c2e1b/`（目录名 = `case_id`） | 新式案例；`assets/src/` 是冻结快照；`index.md` 由冻结命令生成（见 §3） |
| `annotations.json` | `<库>/cases/annotations.json` | 旧案例 sidecar；`#a1`/`#a2`、`case:c-5bff981336#a1` 等锚点由它提供 |
| `basis.json` | `<项目根>/cobweb/basis.json` | 项目身份与依据（示例项目 `dsh-cobweb` 根 = 本插件目录） |
| `decision.md` | `<项目根>/cobweb/decisions/panel-current-state.md` | 项目 Decision 概念；`paths` 与锚点指向本仓库真实 `client.js` |
| `overlay.json` | `$DSH_COBWEB_STATE_DIR/overlay/project-p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c.json` | 用户级 overlay；默认 `~/.local/state/dsh-cobweb/overlay/…` |

安装后（`annotations.json` 已在位）再校验 `decision.md`：`refs` 的 `case:c-5bff981336`、`influences` 的 `case:c-5bff981336#a1`/`#a2` 才可解析；不装 sidecar 时按契约写时 `E_INFLUENCE_TARGET`、查时 `W_INFLUENCE_TARGET`。`fixtures/` 根源的 `README.md` 与 `case.md` 不在同一案例目录里，**不要**把 README 复制进案例目录（`lintDir` 会报 `W_STRAY`）。

`case.md` 的 `sources` 指 `assets/src/audit/panel-audit.json`：这样 `lintDir(profile: local)` 不报 `W_NO_SOURCE`，且快照是案例自身的出处。

## 2. 固定值（可直接用于测试）

- `project_id`：`p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c`（合法 UUIDv4 变体）
- `case_id`：`c-7a3f9c2e1b`
- fixture 快照指纹（`assets/src/**`，相对案例根）：`sha256:b3967386c8bf2be46f41fcfd756ee2fbcc7780bd2a61887e52557631ed3f3b99`
  - `assets/src/audit/panel-audit.json` = `sha256:d8d329d3d4eefa7f69710f29003a4ad33f0898b6586d8cc9c7fcc09af68790ac`
  - `assets/src/snippets/current-state.js` = `sha256:ccd5f35b951793ed9959f472401479e86c609b8fc85923e17d9a7fb847456512`
- `ui-design` 理论 digest（75 文件）：`sha256:ad7f95c14b694089f930314f43c1a45686c8e27e9dbc4fbec5c805d441d4cc5b`
- 旧案例 Carbon：`c-5bff981336`；`casefile:sha256:66b616fcf06820b5929d3e3a959ecdafcd328de00be1436f2a4e1844e7f4ef93`；`tierOf = human-reviewed`
- 旧案例 GitHub：`c-2ca19ed507`；`tierOf = human-reviewed`（索引写“未核实”，已过期）

算法（与 `01-schema-and-identity.md` §1.2 一致）：文件集按 UTF-8 字节序排序，每条 `rel + "\0" + sha256hex(字节) + "\n"`，整体取 sha256；`casefile` 是旧 `case.md` 原始字节的 sha256；旧案例 ID 是 `c-` + sha256(`legacy:<pack>/<casename>`)[:10]。

## 3. 安装后应看到的校验结果

1. **YAML**：`case.md`、`decision.md` 的 frontmatter 用现有 `src/yaml.js` 解析成功；用 `src/bundle.js` 的 `serializeFrontmatter` 序列化后再解析，与原文深度相等（键序不同，语义相同）。
2. **新式案例**：`case_id === 目录名`；`snapshot.fingerprint` = 上述值；`anchors` 为 `a1..a3`，`a1` 的 `#currentState` 词边界命中、`a2` 的 `L2-L5` 与 `a3` 的 `L6-L13` 在界内；`decisions` 为 `d1..d2`。
3. **旧案例校验**：现有 `validateCase` 对 12 个旧案例实测 0 issues；对新式 `case.md` 当前报 5 条（缺 `source.kind local`、`envelope`、`parts`、`failures`、`checks`）——P2 加新式分支后应为 0；不得为过校验改旧案例。
4. **案例目录 lint**：<code>lintDir(&lt;case&gt;, {profile: 'local'})</code> 与 `profile: 'deliver'` 均为 0 findings（实测：把 `case.md` + `assets/src` + 按 §4 的 `index.md` 复制到临时目录）。一般快照/旧 `verified` 里的本机路径或“本项目/改成”措辞会在 `deliver` 下报 `E_LEAK_*`/`E_SELF_REF`/`E_HISTORY`；`deliver` 只用于公开交付，公开前须另洗文案与快照。
5. **旧案例 sidecar**：`annotations.json` 的全部 `evidence`（Carbon 2 条 `question_keys`、GitHub d1/d2 的决定级与备选证据）均通过现有 `quoteInSource`（逐字、非省略号拼接）；锚点 `at` 都在包内且行界正确。字段不混用：锚点/证据的位置叫 `at`，批注时间叫 `annotated_at`。
6. **Decision**：`validateConcept`（现有）只报 2 条 `E_REF_MISSING`（`case:c-5bff981336` 旧 refs 与 node id 不由旧 `refExists` 识别）——P4 扩展 resolver 后应为 0（`ui-design/constraints/…` 路径本身存在；`case` 由 registry/旧案例扫描解析）；新规则下 `question_key`、`options/choice`、`influences`（`decisive` 含 counterfactual+evidence）、`alternatives`、`outcome`、`review`、`anchors`、`decided_at` 全部通过；`client.js#L1703-L1705`、`client.js#L1241` 行界有效（I3 重写 client.js 后的新行号；fixtures/decision.md 已同步；后续面板改动会再漂移，优先改符号锚点）。
7. **basis**：`ui-design` digest 与包实算一致；Carbon 的 `file_sha256` 与文件实算一致、`legacy_ref` 与推导 ID 一致；Decision 的 `refs`/`influences` 目标全部在 basis 中（无 `W_BASIS_STALE`）。
8. **overlay**：`scope.id` = `basis.project_id`；两条边、两条笔记、两条置顶的节点都可在安装后解析；`aligns_with` 带 `evidence`，`related` 无 evidence 合法；边的 `by` 为 `human:`/`ai:`（笔记的 `by` 可选）。
9. **旧数据现状（只读实测）**：`cobweb/` 25 概念现有 `checkWeb` = `ok:true`、0 issues；旧 12 案例 `validateCase` = 0 issues；旧 4 决策无任何结构化字段；8 条 ui-design 案例无 `decisions`；`agent-workflow/cases/index.md` 与 `agent-workflow/index.md` 写“未核实 4”，实际 GitHub/Java 为 `human-reviewed`、VB6/Maria 为 `unverified`。

## 4. 冻结生成的 `index.md`（样例）

`case.md` 同目录的 `index.md` 由 `/cobweb case freeze` 生成，形状（`lintDir` local 实测 0 findings）：

```markdown
---
okf_version: "0.3"
title: "案例：面板当前态用单一布尔驱动样式与 aria 属性"
description: 侧栏面板把当前视图收拢成一个布尔。
case_id: c-7a3f9c2e1b
---

# 概念

* [案例：面板当前态用单一布尔驱动样式与 aria 属性](case.md) - 侧栏面板把当前视图收拢成一个布尔。
```

`okf_version` 必须带引号（现有 YAML 把数字读成字符串，但 `lint` 仍要求字符串类型）；根索引无 `type`；正文只列 `case.md`；`assets/` 不建索引。

## 5. 给 P2/P3/P4 的夹具注意点

- P2：`validateCase` 新式分支、`CASE_KINDS` 加 `local`、`case_id` 与目录名、`sources` 对 local 的要求、sidecar 读取与旧案例锚点命名空间、冻结改名规则（见契约 §2.1/§7-4）。
- P3：`basis.json` 的 `project_id`/`derived_from`/`title`/`legacy_ref`/`file_sha256` 与自动并入；`cobweb:` 版本；旧 4 决策增量字段与 `refs` 不转影响力。
- P4：`refs`/`influences`/`implements` 的 node ID 解析与严格/宽松分级；`parseYaml`/`serializeFrontmatter` 的转义修复；`if_match`、锁、`activity`/overlay 路径；4 工具与别名/退役。
- 本目录只含示例与说明；不新增校验脚本、不改插件代码。复算可用 `node` 内联脚本（按契约 §1.2 的排序与条目编码），或等 P4 的夹具测试落地。
