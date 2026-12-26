# 来源补充：deja-vu 当前上游文档（非 pin，仅补快照未知）

> 为什么单列：`c-364b5a148a` 的冻结快照只有 `README.md`、`package.json`、`bin/deja`（Go 核心不在 npm 包内），所以 MCP 工具、钩子、索引、restore/blame 等**不可从 pin 核实**。  
> 2026-12-24 读取上游当前文档补缺；**不是 pin 的证据**，版本可能已漂移；所有条目标为“当前上游文档”，不能当本快照事实。  
> 来源（公开 URL，读取时间 2026-12-24）：
> - [Agents & MCP](https://vshulcz.github.io/deja-vu/guide/agents.html)
> - [CLI reference](https://vshulcz.github.io/deja-vu/guide/commands.html)
> - 首页/README 的 repo memory/handoff 叙述仍以 pin 为准。

## 1. 当前文档可见、pin 快照缺失的能力

### 1.1 模型/MCP 面

- **一个 MCP 工具 `deja`，用 `mode` 复用**；旧六工具名仍可被旧客户端直接调用（`context` 旧名 `recall_context`）。模式：`recall`、`context`、`blame`、`fix`、`how`、`orient`、`review`、`remember`、`handoff`（文档标题写“nine capabilities”；旧版曾有六个）。
- 另有 `deja mcp --context-search` 只暴露 `context_search`（Qwen Code External Context MCP Profile v1）；`deja mcp` 支持 stdio / Streamable HTTP / Unix socket。
- `deja` 的 `remember`：存 durable decision/note；`handoff`：保存/接续任务快照；`blame`/`fix`/`how`/`orient`/`review`：代码/命令/失败/项目/变更的历史检索。

### 1.2 自动召回 hooks（pin 快照未含）

- **会话开始**：按仓库触碰的文件与已 promote 的 `accepted` 决策召回；≤2 KB（`DEJA_RECALL=safe`）；视为参考数据，不是指令；例外是用户在本项目交互会话中写下的检查/构建规则。
- **每条 prompt**：按 prompt 命中的词/路径/符号/稀有词搜历史；命中时说明来源（如 `deja-vu — from Codex CLI, 4 months ago`）；≤20 分钟一次/每会话；`DEJA_RECALL=aggressive` 可扩到 4 KB/6 会话。
- **编辑/命令前**（PreToolUse）：给出该文件/命令此前的决策、有效修复、可用调用、缺失程序；`DEJA_COMMAND_HINTS=on` 才开命令提示（默认关）。
- **命令失败后**（PostToolUse）：同 error 以前成功过的补救；不提供自身非零退出/跨项目/合并/强推/删除的补救。
- **上下文压缩前**：保留 task、结论、命令与成败、未完成项；最多跨 2 次压缩；下一次同会话/工作区的 hook 用 4 KB 交还一次，并说明仓库是否变化。
- hook 命令：`deja hook-context`、`hook-prompt`、`hook-tool`、`hook-tool-after`、`hook-antigravity`、`hook-plan` 等；`deja install --auto` 接线（`--all` 只接 MCP）。
- `DEJA_RECALL=safe|aggressive|off`；`DEJA_COMMAND_HINTS`；`DEJA_AUTORECALL_LOCAL_ONLY`；`DEJA_NO_AUTO_INDEX`。

### 1.3 CLI / 配置 / 存储 / 团队 / 恢复

- CLI 动词（当前文档）：`search/show/context/recall/orient/blame/review/secrets/fix/how/delete/restore/remember/forget/stats/log/last/resume/statusline/install/rules/team/handoff/hook-*/embed/sync/doctor/update/index/init/lock/unlock/uninstall/version/help/completion` 等；`deja` 裸命令开 TUI。
- 存储：SQLite + FTS5（当前文档；pin README 只提“本地索引/BM25 关键词”）；可选语义向量 sidecar（`deja embed`）；`deja init --encrypted` + `deja lock/unlock`（AES-256-GCM vault）；`deja sync export/import/ssh`；`deja team` 独立 git 团队卡（init/join/sync/status/search/show/verify/retract/queue/leave/import-repo）；`deja restore` 恢复被覆盖文件片段；`deja secrets` 扫描/清除转录中的密钥（写 `[redacted:kind]` 并保留原件）。
- 配置：`~/.config/deja/{config.toml,policy.json,exclude,projects,rules.md}`；`policy.activations`（search/mcp/auto × local/imported）、`ignore`、`auto_index`、`search_only`；`DEJA_INDEX_*` 开关；`DEJA_SEARCH_ONLY`。
- 观测：`deja log --last` 回放注入；`deja stats`；`deja doctor`；`statusline`；session-start receipt；`DEJA_OFFLINE=1` 关更新检查。
- 规则：`deja rules` / `rules sync` / `rules candidates`（用户纠正、≥3 会话错误、同项目重复补救；只列不改）。

## 2. 映射到统一方法（不改变 pin 覆盖）

| 当前上游能力 | 方法 | 备注 |
|---|---|---|
| 单工具多 mode（recall/context/blame/fix/how/orient/review） | RET-01/07、INJ-08 | 目标 `memory_search` 的 mode 覆盖；blame/fix/how/orient/review 是“操作/代码/失败/项目历史”检索 |
| `remember` / `handoff` / `forget` | CAP-01、PRJ-03、LIF-04 | `handoff` 目标 `memory_write(kind=handoff)` 或 `/memory handoff`；`forget` 目标 `memory_forget`；`restore` 是**被覆盖代码恢复**（D/非记忆，不映射 LIF-04/IMP-04） |
| session-start/per-prompt/pre-tool/post-failure/pre-compaction hooks | INJ-01/02/04、WRT-06 | 目标 hooks：session/start、user/message 或 pre-step、tool/pre-execute、tool/post-execute、compaction |
| 自动索引/加密/同步/团队/密钥清除 | CAP-03、STO-06、WRT-07、IMP-06 | 目标按本地/可选；团队/同步默认关 |
| `deja team` verify/retract | PRJ-02、WRT-05 | 团队共享信任 |
| `deja rules` | PRJ-04 | 项目/全局规则注入 |
| `doctor/stats/log/statusline` | OBS-02/03/04 | 诊断/统计/注入回放 |
| `deja install` 接线/卸载 | CTL-06 | 安装/接入；`--auto` 高风险，需预览/确认/备份/回滚/解绑；不静默改写第三方 |
| TUI/搜索界面 | CTL-04 | 面板/检索 UI |
| secrets scrub / 加密 / 同步 | WRT-07、STO-06、IMP-06 | 隐私/加密/跨机 |

## 3. 边界

- 当前上游文档比 pin 新，**不能拿它证明 pin 版本有这些功能**；实现选择时以“当前上游能力”作为需求补充，需在实现前重新 pin/核实。
- 不将当前上游的性能数字（R@5、token 节省）写入本项目结论；pin 快照也无法复核。
- 其余源（memos/memento/fish/mnemon/prime/meow/auto）以快照为限；未抓当前上游。若后续发现类似漂移，另立补充文件，不混入 pin。
