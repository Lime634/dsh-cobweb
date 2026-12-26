// 记忆方法注册表：纯数据 + 只读查找助手；不含运行时逻辑，不判定“已实现”。
//
// 依据（只有文档与既有约束，没有用户消息/原话）：
// - docs/plans/12-memory-coverage-v1.md §4：91 个方法 ID / 名称 / 类型 / 12 域（MEM-1..11 + CORE-10）
// - docs/plans/13-memory-switches-v1.md §3（安全基线）、§4（5 预设）、§5（预设具体变更）、§7（配置形状）
// - 13 §1/§3 的底线：关闭不是删除；不变量恒开；未实现不显示为可开；不设验收/签字。
//
// 约定（引擎实现前请先读）：
// 1. 91 项 = 39 M + 41 O + 4 X + 7 I；可配置 M/O = 80。I = WRT-06 + KNW-01..06；X = CTL-02/04/05/09。
// 2. manual = 安全基线（即各方法 `baseline`）。`presets` 只记 compat/balanced/okf/full 相对基线的**实际变化**：
//    - manual 永不出现；未列预设 = 继承基线；与基线相同的“同基线/开/关”不重复写入 delta。
//    - delta 是**完整替换值**，不是深合并：引擎按 `presets[preset] ?? baseline` 取值，不要 deepMerge。
// 3. M：boolean 或 { enabled: boolean, trigger: [...] }；开关只看 `enabled`（见 isOn）。
//    只有 CAP-02、INJ-01 用 { enabled, trigger }；其它 M 用 boolean；M 的 delta 只用 boolean 或 { enabled, trigger }。
//    细节（如 fail-open/ack、自动清理归 LIF-07 等）写 note。
// 4. O：非 boolean 的机器值（对象/数组/字符串）；13 只给语义、不规定 JSON schema，键名/取值是本目录的实现选择，
//    每个 O 的 `note` 说明键含义。O 不参与 isOn。
// 5. I / X：`baseline: null`、`presets: {}`；不设开关、不出现在 preset delta。I 恒开；X 随背后 M/O 出现/隐藏。
//    KNW-01..06 是 I（CORE-10 保留），不进入可配置的 80 个 M/O，也不在预设变化内。
// 6. 数字（token/条数/天数/配额）都是**候选**，不是实测；13 只给出了少数（800、6 条、30 天、0.5 地板、8 条/天）。
//    其它分档数字（400/3、600/4、2000/12 等）是本目录的候选档位，note 已标“候选”，实现前定单位/值。
// 7. 本文件不判定“已实现”：core/review 不标 notImplemented；admin/causal 标 notImplemented: true 供引擎读取。
//    未实现的方法不能在 UI 上显示成“已可开”。
// 8. 不记录用户消息/原话；不设验收/签字；不编造命中率/效果数字。
//
// 测试见 test/memory-catalog.test.js（node --test test/memory-catalog.test.js）。

/** 本目录的文档依据（相对插件根）。 */
export const MEMORY_CATALOG_SOURCES = [
  { id: 'coverage', path: 'docs/plans/12-memory-coverage-v1.md', sections: ['§4'] },
  { id: 'switches', path: 'docs/plans/13-memory-switches-v1.md', sections: ['§3', '§4', '§5', '§7'] },
]

/** 四类标记（12 §3）。D（非记忆/不纳入）不在本目录。 */
export const METHOD_TYPES = ['M', 'O', 'X', 'I']

/** 可配置类型：M + O = 80 项。I 恒开、X 随 M/O 出现/隐藏，均不设开关。 */
export const CONFIGURABLE_TYPES = ['M', 'O']

/** 首启默认（13 §3/§4.2 已定）：仅手动。balanced 只是推荐高亮，需明确选择后才生效。 */
export const DEFAULT_MEMORY_PRESET = 'manual'
/** 推荐高亮（不等于首启默认）。 */
export const RECOMMENDED_MEMORY_PRESET = 'balanced'

// 12 域（12 §4 的顺序）；unit = 归属的记忆单元（MEM-1..11；KNW 归 CORE-10）。
export const MEMORY_DOMAINS = [
  { id: 'CAP', name: '捕获与写入来源', unit: 'MEM-1' },
  { id: 'STO', name: '存储与形态', unit: 'MEM-2' },
  { id: 'RET', name: '检索与排序', unit: 'MEM-3' },
  { id: 'INJ', name: '注入与可见面', unit: 'MEM-4' },
  { id: 'WRT', name: '写入治理与信任', unit: 'MEM-8' },
  { id: 'LIF', name: '生命周期与整理', unit: 'MEM-5' },
  { id: 'PRJ', name: '项目 / 共享 / 交接', unit: 'MEM-6' },
  { id: 'DEC', name: '决策 / 因果', unit: 'MEM-7' },
  { id: 'OBS', name: '可观测与审计', unit: 'MEM-9' },
  { id: 'IMP', name: '导入 / 导出 / 迁移', unit: 'MEM-10' },
  { id: 'CTL', name: '控制面与界面', unit: 'MEM-11' },
  { id: 'KNW', name: '知识与证据', unit: 'CORE-10' },
]

// 5 个预设（13 §4）。适合/放弃/代价必填；名称/摘要/取舍按 13 §4.1/§4.2 转写。
// default=true 的是首启默认（manual）；recommended=true 的是推荐高亮（balanced，不是首启默认）。
export const MEMORY_PRESETS = [
  {
    id: 'manual',
    name: '仅手动',
    summary: '安全基线：显式/手动/本地/只读/审计开；零通用记忆自动捕获、零自动注入、零自动外发；CORE-10 保留',
    suitable: '敏感、评估、不愿意自动写/自动召回的本地场景',
    givesUp: '自动捕获、自动召回（通用/项目记忆的自动注入）',
    cost: '要人记得记/找；不会“安静地”多 token',
    default: true,
    recommended: false,
    note: '首启默认 manual；允许暂不启用/关闭记忆或改用其他预设；balanced 仅推荐高亮，需明确选择后才生效',
  },
  {
    id: 'compat',
    name: '兼容轻量',
    summary: '迁移/兼容/低预算：单 MD（或少量文件）+ 轮末总结→候选 + 会话开始摘要/入口 + 压缩后提醒 + 工具',
    suitable: '从 Claude Code/AGENTS/MEMORY/Obsidian 迁移、预算低、记忆少',
    givesUp: '首轮摘要会过期、漏搜风险、全量注入贵（所以只给摘要/入口 + 工具）',
    cost: '轮末自动写→候选，需核实；自动写/候选有摩擦',
    default: false,
    recommended: false,
    note: '相对 manual 的差异见下方已生效值；未列出的偏好保持基线',
  },
  {
    id: 'balanced',
    name: '平衡',
    summary: '日常折中：多 MD + 轮末/事件捕获→候选 + 首轮地图/每轮命中 + 压缩后重注入 + 轻时效（30 天左右，候选）',
    suitable: '日常使用；希望首轮有、新写可见、省 token、模型不找也能兜底',
    givesUp: '组合复杂；每轮命中与重注入增加 token；需观察漏召/误召',
    cost: '每轮命中与重注入增加 token；需观察漏召/误召；轻时效参数尚未实测',
    default: false,
    recommended: true,
    note: '推荐高亮；不是首启默认 manual，需用户明确选择后才生效；平衡预设的可选增强默认关闭',
  },
  {
    id: 'okf',
    name: 'OKF 按需',
    summary: '记忆多/关系多：OKF 图/碎片 + refs/related + 地图/工具 + 轻时效（30 天左右，候选）；自动命中少',
    suitable: '记忆多、关系多、项目决策/证据多、愿意主动查',
    givesUp: '依赖模型工具调用/找得对，召回不稳定；需要地图/提示/回退；语义可选但默认关（隐私/依赖）',
    cost: '依赖模型调用；召回不稳定；语义默认关；轻时效参数尚未实测',
    default: false,
    recommended: false,
    note: '通用记忆采用 OKF 形态，cobweb/ 仍独立 typed OKF；不得把同一决策/证据同时写进两处真源',
  },
  {
    id: 'full',
    name: '全量高召回',
    summary: '少量关键记忆/强依赖上下文：首轮/每轮全量或近全量 + 压缩后重注入 + 工具；超预算退摘要/地图；无衰减（保留优先）',
    suitable: '少量关键记忆、强依赖上下文',
    givesUp: 'token 高、库一大不可行、容易把噪声一起塞入',
    cost: 'token 高；库大不可行；噪声风险',
    default: false,
    recommended: false,
    note: '全量/近全量；不默认开因果/同步/后台；不编效果数字',
  },
]

// 4 个工具组（12 §5.1 + 13 §7 toolGroups）。默认面 = core（5 核心 + 槽位 3 动作）+ review；admin/causal 默认封印。
// admin/causal 标 notImplemented: true 供引擎读取；core/review 不标（实现状态由引擎另给，不在本目录判定）。
// configKey 是 13 §7 toolGroups 的配置键（review→memory_review，admin→memory_admin，causal→memory_causal，core→core）。
// cobweb_* 另计，不属本组。
export const MEMORY_TOOL_GROUPS = [
  {
    id: 'core',
    configKey: 'core',
    name: '核心工具',
    tools: ['memory_search', 'memory_read', 'memory_write', 'memory_forget', 'memory_status'],
    slotActions: ['memory_slot_write', 'memory_slot_read', 'memory_slot_close'],
    defaultEnabled: true,
    sealed: false,
    note: '核心 5 工具；槽位 3 动作在核心工具内（不单列模型工具）；cobweb_* 另计、不属本组；默认不封印；不标 notImplemented（实现状态由引擎给）',
  },
  {
    id: 'review',
    configKey: 'memory_review',
    name: '复核工具',
    tools: ['memory_review'],
    defaultEnabled: true,
    sealed: false,
    note: '默认开；只读/查询可直接；写/裁决走 WRT-01；通用记忆 verified/提案批准/最终人工裁决只人；不标 notImplemented（实现状态由引擎给）',
  },
  {
    id: 'admin',
    configKey: 'memory_admin',
    name: '管理工具',
    tools: ['memory_admin'],
    defaultEnabled: false,
    sealed: true,
    notImplemented: true,
    note: '默认封印；notImplemented=true 供引擎读取：未实现前不显示为可开；开组需确认；不绕过审批/预算；因果写/失效归 causal，不重复',
  },
  {
    id: 'causal',
    configKey: 'memory_causal',
    name: '因果工具',
    tools: ['memory_causal'],
    defaultEnabled: false,
    sealed: true,
    notImplemented: true,
    note: '默认封印；notImplemented=true 供引擎读取；因果图/反事实/预测默认关，需因果 provider；开组需确认；不绕过审批/预算',
  },
]

// 91 个方法（12 §4 的顺序与名称/类型逐行对应）。字段：
//   id / domain / name / type / baseline / presets / note
// baseline = manual 安全基线（13 §3）；presets = compat/balanced/okf/full 的完整替换值 delta（13 §5）。
export const MEMORY_METHODS = [
  // ---------------------------------------------------------------- CAP 捕获与写入来源
  {
    id: 'CAP-01', domain: 'CAP', name: '显式写入', type: 'M',
    baseline: true,
    presets: {},
    note: '显式写入：工具/命令/面板/人改；add/update/replace/remember/consolidate/导入单条；userRequested/来源角色。全预设保持开；关 CAP-02 仍可“记住这个”。',
  },
  {
    id: 'CAP-02', domain: 'CAP', name: '对话自动捕获', type: 'M',
    baseline: { enabled: false, trigger: [] },
    presets: {
      compat: { enabled: true, trigger: ['turn-end'] },
      balanced: { enabled: true, trigger: ['turn-end'] },
      okf: { enabled: true, trigger: ['turn-end', 'decision', 'event'] },
      full: { enabled: true, trigger: ['turn-end'] },
    },
    note: '对话自动捕获。trigger 词表：turn-end（轮末总结）/event（决策、错误、偏好、工具结果、压缩摘要）/decision 等；基线关。compat/balanced/okf/full 开：compat 仅轮末；balanced 轮末 + 事件可开（event 为可选、非默认，自定义可加）；okf 轮末 + 决策/事件；full 仅轮末。自动写经 WRT-01 auto→candidate 与 LIF-07 队列；关闭≠禁止显式写入。',
  },
  {
    id: 'CAP-03', domain: 'CAP', name: '存量索引', type: 'M',
    baseline: false,
    presets: {},
    note: '存量索引：会话日志/项目文档/仓库代码/外部来源目录；懒索引/全扫；路径+行号。基线关；全部预设关；okf 可选手动开项目文档/代码索引（需路径/隐私同意与 WRT-06 守卫）。',
  },
  {
    id: 'CAP-04', domain: 'CAP', name: '后台蒸馏 / 整理', type: 'M',
    baseline: false,
    presets: {},
    note: '后台蒸馏/整理：自动总结/L0→L3/dream/ruminate/reflect/idle review/consolidate；基线关；全部预设关；balanced/okf 可开后台（需 LIF-07 队列与 WRT-03 成本）。关闭停任务、失败封存、不删原文。',
  },
  {
    id: 'CAP-05', domain: 'CAP', name: '写入内容与门槛', type: 'O',
    baseline: { kinds: ['fact', 'decision', 'lesson'], evidenceGate: true, dedupe: true, quota: true },
    presets: {},
    note: 'kinds=写入内容（事实/决策/经验）；evidenceGate=写路径证据门；dedupe=写前查重/去重；quota=每日配额/冷却开（数字待定，候选）。预设未改，继承基线。',
  },
  {
    id: 'CAP-06', domain: 'CAP', name: '捕获范围、排除与隐私', type: 'O',
    baseline: { scopes: ['personal', 'project'], perSessionOff: true, redact: true, exclude: [] },
    presets: {},
    note: 'scopes=捕获作用域（个人/项目；团队/自动关）；perSessionOff=每会话可关/只写；redact=脱敏/不记密钥；exclude=排除工作区/项目/路径（空=未排除）。预设未改，继承基线。',
  },

  // ---------------------------------------------------------------- STO 存储与形态
  {
    id: 'STO-01', domain: 'STO', name: '主形态', type: 'O',
    baseline: 'single-md',
    presets: { balanced: 'multi-md', okf: 'okf' },
    note: 'single-md=单个完整 MD（frontmatter 可选）；multi-md=多个带标题 MD + MEMORY.md 索引；okf=typed OKF 图/碎片（cobweb/ 仍独立 typed OKF）。baseline=single-md；balanced=multi-md；okf=okf；compat/full 同基线（§5.1/§5.4 的“单 MD/少量文件”未改枚举，多文件作为兼容允许项不另列 delta）。每作用域一个主形态；切换需迁移/备份；默认预设不使用 JSON/SQLite 主形态。',
  },
  {
    id: 'STO-02', domain: 'STO', name: '作用域与分层', type: 'O',
    baseline: ['session', 'project', 'user'],
    presets: { okf: ['session', 'project', 'user', 'global'] },
    note: '作用域/分层：session/project/user/global；baseline 会话/项目/用户；okf 增 global（项目/用户/全局 + 会话）；团队/agent 轨默认不含；跨项目/worktree 只读引用。',
  },
  {
    id: 'STO-03', domain: 'STO', name: '原始日志 / 水位 / 快照', type: 'O',
    baseline: { snapshots: ['session', 'turn'], rawLog: false },
    presets: {},
    note: 'snapshots=会话/轮次快照（开）；rawLog=原始对话日志（基线关，全预设关）；快照供 INJ-03/INJ-04/手动；注入快照、冻结 Hot Memory、turn View、快照退役归引擎；空则 0。',
  },
  {
    id: 'STO-04', domain: 'STO', name: '派生索引 / 缓存 / 投影', type: 'M',
    baseline: true,
    presets: {},
    note: '派生索引/缓存/投影（FTS/BM25/向量/图/notes 投影/refs）：本地索引开；可重建，不是第二真源。okf 预设的 refs/notes 投影随 STO-01=okf 形态（§5.3 列在本项；M 只用 enabled 表达，无法单独编码，故未列 delta）。',
  },
  {
    id: 'STO-05', domain: 'STO', name: '存储位置 / 后端 / Provider', type: 'O',
    baseline: { location: 'local', backend: 'markdown', provider: 'native' },
    presets: {},
    note: 'location=local（本地目录；全局/工作区/自定义目录未在此编码）；backend=markdown（MD/OKF 主存储；SQLite/JSON 仅派生或显式 backend）；provider=native（默认 Native；第三方 Provider 归 STO-08）；多库/多包归 CTL-07。预设未改。',
  },
  {
    id: 'STO-06', domain: 'STO', name: '备份 / 归档 / 回收', type: 'M',
    baseline: true,
    presets: {},
    note: '本地备份/回收站/归档/墓碑/快照/销毁前另存开；云备份/自动同步关（不随本项打开；与 WRT-07 加密/私密外发、IMP-06 同步分开）。全预设继承。',
  },
  {
    id: 'STO-07', domain: 'STO', name: '版本 / 有效期 / 替代 / 来源字段', type: 'O',
    baseline: { version: true, validUntil: true, supersededBy: true, origin: true, tags: true, factKey: true, authority: true },
    presets: {},
    note: '字段级：version/validUntil/supersededBy/origin/tags/factKey/authority 开（tags/factKey/authority 为同法列出的元数据字段，本表按全开编码——机器键为解释）；预设未改；切换/迁移需备份。',
  },
  {
    id: 'STO-08', domain: 'STO', name: '记忆源 / 策略 / Provider / 参与拓扑', type: 'O',
    baseline: { strategy: 'native', enhanced: false, thirdParty: false, topology: 'off' },
    presets: {},
    note: 'strategy=native（Native + default-three-tier 主策略）；enhanced=false（4 增强策略关）；thirdParty=false（8 第三方 Provider 关）；topology=off（4 通道参与 off，仅显式/手动；自动参与需确认）；全预设同基线；第三方/增强需网络/凭据/隔离与成本提示；热换失败保留旧图；唯一主策略。',
  },

  // ---------------------------------------------------------------- RET 检索与排序
  {
    id: 'RET-01', domain: 'RET', name: '检索入口与路由', type: 'O',
    baseline: { enabled: true, entries: ['tool', 'manual'], auto: false, route: 'lexical' },
    presets: {},
    note: 'entries=检索入口（tool/manual；auto 随 INJ-01 关）；route=路由（lexical；语义关时回退词法）；auto=false。与 RET-02/03/07 分工；预设未改。',
  },
  {
    id: 'RET-02', domain: 'RET', name: '词法 / 全文', type: 'O',
    baseline: { enabled: true, mode: 'lexical', fts: true, cjk: true, fallback: true },
    presets: {},
    note: 'mode=lexical（词法/全文）；fts=全文/FTS 索引；cjk=中文分词/稀有度；fallback=失败回退（见 RET-06）。预设未改。',
  },
  {
    id: 'RET-03', domain: 'RET', name: '语义 / 混合', type: 'O',
    baseline: { enabled: false, provider: 'local' },
    presets: {},
    note: 'enabled=false（语义关）；provider=local（可选本地嵌入；远端/外部需网络/隐私提示）；关时回退 RET-02 词法；全预设关（balanced/okf 可选本地语义，非默认；需嵌入 provider）。',
  },
  {
    id: 'RET-04', domain: 'RET', name: '排序信号', type: 'O',
    baseline: { evidenceGate: true, importance: true, decay: false },
    presets: {
      balanced: { evidenceGate: true, importance: true, decay: true },
      okf: { evidenceGate: true, importance: true, decay: true },
      full: { evidenceGate: false, importance: true, decay: false },
    },
    note: 'evidenceGate=证据门槛；importance=重要度/读取加权；decay=时间衰减（半衰期/地板由 LIF-01 承载，候选 30 天/0.5）。baseline 证据门+重要度开、时效关；balanced/okf 开时效；full 弱化证据门（false）且不做时效（false），并可按库大小调整（未编码）；compat 同基线。',
  },
  {
    id: 'RET-05', domain: 'RET', name: '有效性 / 替代 / 冲突过滤', type: 'M',
    baseline: true,
    presets: {},
    note: '有效性/替代/冲突过滤开。时间窗/替代链（asOf/includeExpired/followSupersede）为可选，走显式查询/审计参数（首期未实现；M 只表达开/关）；disputed/superseded 过滤恒开（不随本项关）；全预设继承。',
  },
  {
    id: 'RET-06', domain: 'RET', name: '范围 / 预算 / 扩展 / 缓存 / 回退', type: 'O',
    baseline: { scope: 'local', budget: 'bounded', fallback: 'lexical', cache: 'lru' },
    presets: {
      full: { scope: 'local', budget: 'enlarged', fallback: 'summary-or-map', cache: 'lru' },
    },
    note: 'scope=local（本地范围）；budget=bounded（有界预算）/enlarged（放大预算）；fallback=lexical（回退词法）/summary-or-map（超限退摘要/地图）；cache=lru。full 放大预算并保留超限回退；其余继承基线。',
  },
  {
    id: 'RET-07', domain: 'RET', name: '结构化 / 引用 / 操作 / 图谱 / 时间线', type: 'O',
    baseline: { structured: true, refs: true, graphTools: true, graphProjection: false, graphSearch: false, causal: false },
    presets: {
      okf: { structured: true, refs: true, graphTools: true, graphProjection: true, graphSearch: true, causal: false },
    },
    note: 'structured=结构化/引用开；refs=引用开；graphTools=图谱工具随 memory_review/memory_search 注册（开）；graphProjection/graphSearch=图谱投影/检索（基线关）；causal=因果（关，归 DEC-02/03）。okf 开图/refs/related（投影+检索 true）；其余继承基线；因果全预设关。',
  },

  // ---------------------------------------------------------------- INJ 注入与可见面
  {
    id: 'INJ-01', domain: 'INJ', name: '自动召回 / 注入触发', type: 'M',
    baseline: { enabled: false, trigger: [] },
    presets: {
      compat: { enabled: true, trigger: ['session-start', 'compaction'] },
      balanced: { enabled: true, trigger: ['session-start', 'turn', 'step', 'compaction', 'explicit'] },
      okf: { enabled: true, trigger: ['session-start', 'compaction', 'explicit'] },
      full: { enabled: true, trigger: ['session-start', 'turn', 'compaction', 'explicit'] },
    },
    note: '通用/项目记忆自动召回触发。trigger 词表：session-start/turn/step/message-hit/pre-action/post-failure/compaction/explicit（显式/工具=INJ-08）；基线关。compat=会话开始+压缩后；balanced=会话开始+每轮/每步+压缩后+显式/工具（动作前可选、非默认）；okf=会话开始+压缩后+显式/工具（不每消息命中）；full=会话开始+每轮+压缩后+显式/工具。不含 CORE-10 地图/库地图（KNW I）、项目指令（PRJ-04）；DEC-06 读取不受此控，决策注入随本项。',
  },
  {
    id: 'INJ-02', domain: 'INJ', name: '注入通道 / 位置', type: 'O',
    baseline: { systemPrompt: null, preStep: null, message: null, toolResult: true },
    presets: {
      compat: { systemPrompt: 'summary-or-entry', preStep: null, message: null, toolResult: true },
      balanced: { systemPrompt: 'map', preStep: 'snippet', message: null, toolResult: true },
      okf: { systemPrompt: 'map', preStep: null, message: null, toolResult: true },
      full: { systemPrompt: 'full-or-near-full', preStep: null, message: 'full-or-near-full', toolResult: true },
    },
    note: '通道/位置：systemPrompt=section/context；preStep=pre-step 追加/原位替换；message=用户消息前/后/合成消息；toolResult=工具结果（手动/工具=INJ-08）。null=该预设不开；字符串=形态：summary-or-entry/snippet/map/full-or-near-full。baseline 仅 toolResult；compat=systemPrompt 摘要/入口；balanced=systemPrompt 地图 + preStep 片段；okf=systemPrompt 地图；full=systemPrompt 与 message 全量/近全量（二选一或均用）。',
  },
  {
    id: 'INJ-03', domain: 'INJ', name: '冻结 / 快照', type: 'O',
    baseline: { enabled: true, freezeAt: 'session-start' },
    presets: { okf: { enabled: true, freezeAt: 'turn' } },
    note: 'enabled=快照开（供手动/后续）；freezeAt=session-start（会话开始冻结）|turn（轮次冻结）；baseline/compat/full=session-start；okf=turn；balanced 会话或轮次由实现定（按基线）；全预设 enabled=true。快照版本/退役/保留与空则 0 由引擎按 STO-03/INJ-04 实现。',
  },
  {
    id: 'INJ-04', domain: 'INJ', name: '压缩边界', type: 'M',
    baseline: false,
    presets: { compat: true, balanced: true, okf: true, full: true },
    note: '压缩边界：压缩前剥离瞬态记忆、压缩后重注入/重召回、checkpoint、压缩摘要提案；依赖 INJ-01 与压缩钩子；触发=compaction（语义自带）。基线关；compat/balanced/okf/full 开。',
  },
  {
    id: 'INJ-05', domain: 'INJ', name: '内容形态', type: 'O',
    baseline: 'map+snippet',
    presets: {
      compat: 'summary+index+few-snippets',
      balanced: 'map+summary+snippet',
      okf: 'map+summary',
      full: 'full-or-near-full',
    },
    note: '内容形态字符串（+ 连接多选）：map=地图；snippet=命中片段；summary=摘要；index=索引/入口；few-snippets=少量片段；full-or-near-full=全量/近全量。baseline=map+snippet；compat=summary+index+few-snippets；balanced=map+summary+snippet；okf=map+summary；full=full-or-near-full。',
  },
  {
    id: 'INJ-06', domain: 'INJ', name: '预算 / 截断 / 去重 / 优先级', type: 'O',
    baseline: { maxTokensPerTurn: 800, maxEntries: 6, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'truncate' },
    presets: {
      compat: { maxTokensPerTurn: 400, maxEntries: 3, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'truncate' },
      balanced: { maxTokensPerTurn: 800, maxEntries: 6, dedupe: true, repeatWindow: null, priority: 'source', overflow: 'truncate' },
      okf: { maxTokensPerTurn: 600, maxEntries: 4, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'truncate' },
      full: { maxTokensPerTurn: 2000, maxEntries: 12, dedupe: true, repeatWindow: null, priority: 'none', overflow: 'summary-or-map' },
    },
    note: 'maxTokensPerTurn/maxEntries=每回合 token/条目预算；dedupe=去重；repeatWindow=重复窗口（null 未设）；priority=none|source（来源优先级）；overflow=truncate|summary-or-map（超限退摘要/地图）。候选值：baseline 800/6（800 来自 fish maxChars=800 字、非 token，实现前定单位；6 条来自 fish 观察）；compat 400/3、okf 600/4、full 2000/12 是候选档位（13 只写低/低中/大预算）；balanced 同基线但 priority=source。',
  },
  {
    id: 'INJ-07', domain: 'INJ', name: '来源 / 信任 / 指南 / 提醒', type: 'O',
    baseline: { sourceLabels: true, untrustedWrapper: true, guide: true, externalNotice: true },
    presets: {},
    note: 'sourceLabels=来源标记；untrustedWrapper=不可信包裹；guide=静态指南/用法提示；externalNotice=外部记忆 notice（外部/团队默认关，见 WRT-05）；预设未改，继承基线。',
  },
  {
    id: 'INJ-08', domain: 'INJ', name: '手动召回 / 工具拉取', type: 'M',
    baseline: true,
    presets: {},
    note: '手动召回/工具拉取：memory_search/read、/recall、地图+工具；模型不调用就没有；INJ-01 关时仍可手动/工具召回；全预设开。',
  },
  {
    id: 'INJ-09', domain: 'INJ', name: '失败回退 / 确认 / 审计', type: 'M',
    baseline: true,
    presets: {},
    note: '失败回退/确认/审计：fail-open/原 decision、注入确认 ack、注入审计/回执；最低记录恒开（关 OBS/INJ-09 仍记）；全预设开。',
  },
  {
    id: 'INJ-10', domain: 'INJ', name: '模式 / 子 agent 门控', type: 'O',
    baseline: 'available',
    presets: { compat: 'local' },
    note: '模式/子 agent 门控字符串：available=off/write-only/auto/chat/work 模式可选（本地/单机；自动注入仍由 INJ-01 控）；local=本地模式（仅本地来源）；每会话覆盖、子 agent 继承/隔离、排除工作区、权限由引擎实现。baseline=available；compat=local；balanced/okf/full 继承基线。',
  },

  // ---------------------------------------------------------------- WRT 写入治理与信任
  {
    id: 'WRT-01', domain: 'WRT', name: '写入策略 / 审批', type: 'O',
    baseline: { explicit: 'direct', auto: 'candidate', risky: 'ask' },
    presets: {},
    note: '按来源分：explicit=direct（显式直写）、auto=candidate（自动写→候选）、risky=ask（高风险写走审批）；审批不可绕过；全预设继承；WRT-01=off 时读仍可用、写请求明确拒绝；direct 与 candidate 不全局矛盾（显式 vs 自动按来源分开）。',
  },
  {
    id: 'WRT-02', domain: 'WRT', name: '候选 / 核实 / 证据', type: 'M',
    baseline: true,
    presets: {},
    note: '候选/核实/证据：candidate→verified、逐字证据、disputed/superseded 不注入、内容变更降级、提案/审查队列、人确认；全预设开；关 WRT-02 仍守人确认才 verified、disputed 不注入；通用记忆 verified/提案批准/最终人工裁决只人（/memory proposals 或 review、面板）。',
  },
  {
    id: 'WRT-03', domain: 'WRT', name: '预算 / 配额 / 限流', type: 'O',
    baseline: { dailyQuota: 8, repeatWindow: null, costCap: null },
    presets: {},
    note: 'dailyQuota=每日条目配额（8 条/天为 fish 观察候选，非实测推荐）；repeatWindow=重复窗口（null 未设）；costCap=成本上限（null 未设）；另有硬字符预算/价值门/容量（数字待实测，候选）。全预设继承；OKF ingest 的 maxTokensPerRun/Day（默认 50k/100k 为观察/候选，0=不限）归 KNW-04。',
  },
  {
    id: 'WRT-04', domain: 'WRT', name: '去重 / 合并 / 冲突 / 替代', type: 'M',
    baseline: true,
    presets: {},
    note: '去重/合并/冲突/替代：同名更新、事实键、相似合并、consolidate、冲突检测/裁决、invalidate、supersede、resolve_updates、双机 reconciliation；冲突不静默裁决、保留审计；全预设开。',
  },
  {
    id: 'WRT-05', domain: 'WRT', name: '外部 / 共享信任', type: 'O',
    baseline: { external: false, team: false, trustPolicy: 'manual', readOnlyShare: false },
    presets: {},
    note: 'external=外部库信任；team=团队 verify/retract；trustPolicy=manual（信任标记/审批手动）；readOnlyShare=只读共享；全预设关（external/team 默认关）；私密外发确认归 WRT-07；OKF 只读库/案例归 KNW I 不随本项关。',
  },
  {
    id: 'WRT-06', domain: 'WRT', name: '写前守卫 / 唯一入口 / 不变量', type: 'I',
    baseline: null,
    presets: {},
    note: '不变量：写前守卫/唯一入口/路径根符号链接锁原子写/审批在服务内部/overlay 只 human 写/不写未知会话事件；恒开，不可关；不在 80 个可配置 M/O 内。',
  },
  {
    id: 'WRT-07', domain: 'WRT', name: '敏感数据 / 脱敏 / 加密', type: 'O',
    baseline: { redact: true, encrypt: false, privateEgress: false },
    presets: {},
    note: 'redact=写前脱敏/密钥扫描清除；encrypt=加密 vault/lock；privateEgress=私密外发确认；baseline 脱敏开、加密/私密外发关；全预设继承；密钥不落盘/不导出/不进日志。',
  },
  {
    id: 'WRT-08', domain: 'WRT', name: '权限 / 只读 / 失败方向', type: 'O',
    baseline: { writeFailure: 'closed', readFailure: 'fallback', readOnly: false },
    presets: {},
    note: 'writeFailure=closed（写失败关闭/零落盘/回滚）；readFailure=fallback（读失败回退原 decision）；readOnly=只读共享（关）；权限/鉴权由 CTL-10 与引擎实现；关 WRT-08 仍守写失败关闭/零落盘；全预设继承。',
  },

  // ---------------------------------------------------------------- LIF 生命周期与整理
  {
    id: 'LIF-01', domain: 'LIF', name: '时间衰减 / 新鲜度', type: 'O',
    baseline: { enabled: false, halfLifeDays: 30, floor: 0.5 },
    presets: {
      balanced: { enabled: true, halfLifeDays: 30, floor: 0.5 },
      okf: { enabled: true, halfLifeDays: 30, floor: 0.5 },
    },
    note: 'enabled=时间衰减开/关；halfLifeDays=半衰期（30 天为候选，来自 prime/fish 观察，未实测）；floor=地板（0.5 为候选，来自 prime）；只降权不删除；baseline 关；balanced/okf 开（30/0.5 候选）；compat/full 关（full 保留优先）。',
  },
  {
    id: 'LIF-02', domain: 'LIF', name: '过期 / 有效期 / 陈旧', type: 'O',
    baseline: { enabled: false, staleAfterDays: 30, asOf: false },
    presets: {
      balanced: { enabled: true, staleAfterDays: 30, asOf: false },
      okf: { enabled: true, staleAfterDays: 30, asOf: false },
    },
    note: 'enabled=过期/有效期/陈旧规则；staleAfterDays=30 候选（未实测）；asOf=回放查询（仅显式/审计，不改变自动注入）；validUntil 字段本身由 STO-07 开；baseline 关；balanced/okf 开；compat 关；full 关（保留优先）。',
  },
  {
    id: 'LIF-03', domain: 'LIF', name: '重要度 / 读取加权', type: 'O',
    baseline: { importance: true, readWeight: true, protectStable: true },
    presets: {},
    note: 'importance=重要度；readWeight=读取加权（reads）；protectStable=稳定事实不淡；情绪/priority 等源侧信号未纳入基线（可自定义）；全预设继承。',
  },
  {
    id: 'LIF-04', domain: 'LIF', name: '归档 / 清理 / 删除 / 恢复（手动）', type: 'M',
    baseline: true,
    presets: {},
    note: '手动归档/清理/删除/恢复：prune/delete/delete_all/trash/undo/archive/forget/软删硬删/pin/disable/陈旧归档建议；自动清理/保留期归 LIF-07 的 autoCleanup（默认关；LIF-07 开≠自动清理开）；硬删需确认/回收站/备份；全预设开。',
  },
  {
    id: 'LIF-05', domain: 'LIF', name: '整理 / 反思 / 经验（手动）', type: 'M',
    baseline: true,
    presets: {},
    note: '手动整理/反思/经验：consolidate、/dream、ruminate、reflect、lessons、复盘；后台自动整理归 CAP-04（关）+ LIF-07 调度；手动整理不依赖后台；全预设开（手动）。',
  },
  {
    id: 'LIF-06', domain: 'LIF', name: '健康 / 重建 / 迁移 / 自愈', type: 'M',
    baseline: true,
    presets: {},
    note: '健康/重建/迁移/自愈：health、dead-link、rebuild/reindex、repair、migrate、storageOk、degrade、vault、readiness、损坏保护；全预设开；只报告不做自动修复（如人格审计 autoRetire=false）。',
  },
  {
    id: 'LIF-07', domain: 'LIF', name: '后台调度 / 队列 / 租约 / 重试 / 封存', type: 'O',
    baseline: { enabled: false, queue: 'none', autoCleanup: false, lease: true, retry: true, sealOnFailure: true },
    presets: {
      compat: { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true },
      balanced: { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true },
      okf: { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true },
      full: { enabled: true, queue: 'turn-end', autoCleanup: false, lease: true, retry: true, sealOnFailure: true },
    },
    note: '后台调度/队列/租约/重试/封存：enabled=后台开/关；queue=none|turn-end（轮末队列，供 CAP-02）；autoCleanup=自动清理/保留期（默认关；与 LIF-04 手动归档/删除分开）；lease=租约；retry=重试/退避；sealOnFailure=失败封存；baseline 关；compat/balanced/okf/full 开（供轮末队列/重注入/CAP-04 可选），但 autoCleanup 仍关；关闭功能要停任务。',
  },
  {
    id: 'LIF-08', domain: 'LIF', name: '手工整理 / 清理 / 命令', type: 'M',
    baseline: true,
    presets: {},
    note: '手工整理/清理/命令：/memory consolidate、/dream、/memory、prune、wash-keys、backfill、rebuild、恢复；全预设开。',
  },
  {
    id: 'LIF-09', domain: 'LIF', name: '技能 / 经验演化', type: 'M',
    baseline: false,
    presets: {},
    note: '技能/经验演化：技能结晶/固定/归档/读取、自演化/回测/采纳、经验/教训/复盘、Procedure 记忆；默认关（所有预设，含 okf 的“可选开”非默认）；需技能子系统；不自动采纳。',
  },

  // ---------------------------------------------------------------- PRJ 项目 / 共享 / 交接
  {
    id: 'PRJ-01', domain: 'PRJ', name: '项目记忆', type: 'M',
    baseline: true,
    presets: {},
    note: '项目记忆：每项目独立库/目录；项目文档/STATE/[必读]/Hot Memory/项目事实/决策/blocker/next step；STATE 归 PRJ-01；cobweb/ 归 KNW I；全预设开。',
  },
  {
    id: 'PRJ-02', domain: 'PRJ', name: '仓库 / 团队共享', type: 'O',
    baseline: { repo: false, team: false, readOnlyShare: false, hub: false },
    presets: {},
    note: 'repo=.deja/memory.jsonl 随 git；team=团队卡 verify/retract；readOnlyShare=只读共享；hub=Hub 团队分享（旧/可选）；全预设关；OKF 只读库/案例归 KNW I 不随本项关；需权限/git/脱敏/信任。',
  },
  {
    id: 'PRJ-03', domain: 'PRJ', name: '交接 / 简报 / 定位 / 续接', type: 'M',
    baseline: true,
    presets: {},
    note: '手动交接/简报/定位/续接：handoff/briefing/orientation/resume/continue；worker settlement/自动简报关；交接是参考不是指令；全预设手动开。',
  },
  {
    id: 'PRJ-04', domain: 'PRJ', name: '项目指令 / 规则', type: 'M',
    baseline: true,
    presets: {},
    note: '项目指令/规则：常驻指令/规则、AGENTS/CLAUDE、rules/guidance、项目级 prompt；不受 INJ-01 控制；全预设开。',
  },
  {
    id: 'PRJ-05', domain: 'PRJ', name: '项目状态 / 目标 / 看板 / 任务（PRJ/SES 本体，非记忆真源）', type: 'O',
    baseline: { board: false, goals: false, sessionLedger: false, taskBridge: false },
    presets: {},
    note: 'board=看板；goals=目标板；sessionLedger=会话账本；taskBridge=任务桥；均非记忆本体；全预设关；不影响 OKF 项目概念/会话绑定/每会话库 recall；STATE 归 PRJ-01。',
  },
  {
    id: 'PRJ-06', domain: 'PRJ', name: '项目注册 / 归属 / 绑定', type: 'M',
    baseline: true,
    presets: {},
    note: '项目注册/归属/绑定：注册表、归属（最长前缀/手动/optOut）、项目切换/恢复、每项目根、项目会话、别名/合并；OKF project init/use/bindings 保留；全预设开。',
  },
  {
    id: 'PRJ-07', domain: 'PRJ', name: '个人偏好 / 目标 / 上下文', type: 'O',
    baseline: { enabled: false, profile: false, context: false },
    presets: {},
    note: 'enabled=个人偏好/目标/上下文；profile=个人画像/偏好/随记；context=外部资料上下文；与项目记忆分开；全预设关；OKF overlay 归 KNW I 不随本项。',
  },

  // ---------------------------------------------------------------- DEC 决策 / 因果
  {
    id: 'DEC-01', domain: 'DEC', name: '决策记录 / 项目档案', type: 'M',
    baseline: true,
    presets: {},
    note: '决策记录/项目档案：decision→outcome、事实、决策、经验、Decision 字段、项目决策档案；cobweb/ 项目决策/证据仍只走 cobweb_write（KNW I）；全预设开。',
  },
  {
    id: 'DEC-02', domain: 'DEC', name: '因果图 / 查询', type: 'O',
    baseline: { enabled: false, provider: null },
    presets: {},
    note: 'enabled=因果图/查询开（类型化边/fork/trace/chain/patterns/directory/图查询）；provider=null（开启需因果 provider，causal-memory DB/本地 provider）；全预设关（okf 可选）；不自动执行。',
  },
  {
    id: 'DEC-03', domain: 'DEC', name: '反事实 / 干预 / 预测', type: 'O',
    baseline: { enabled: false, modes: ['intervention', 'counterfactual', 'prediction-report'], provider: null },
    presets: {},
    note: 'enabled=反事实/干预/预测；modes=intervention/counterfactual/prediction-report；provider=null（需因果 provider）；预测是证据不是保证、记录预测台账；全预设关（okf 可选）。',
  },
  {
    id: 'DEC-04', domain: 'DEC', name: '失效 / 替代 / 冲突', type: 'M',
    baseline: true,
    presets: {},
    note: '失效/替代/冲突：invalidate_decision/pattern、resolve_updates、superseded_by/valid_to、disputed、冲突裁决；与 WRT-04 写时机制区分（本项是决策语义）；全预设开。',
  },
  {
    id: 'DEC-05', domain: 'DEC', name: '经验 / 教训 / 复盘', type: 'M',
    baseline: true,
    presets: {},
    note: '经验/教训/复盘：reconstruct_lesson、save_lesson、经验/教训卡、复盘、review；与 LIF-09 技能演化区分；全预设开。',
  },
  {
    id: 'DEC-06', domain: 'DEC', name: '决策 / 影响 / 证据（读取面）', type: 'M',
    baseline: true,
    presets: {},
    note: '读取面：决策/影响/证据/反事实/证据链可查；通用读取 M（基线开、可自定义关）；决策“注入”随 INJ-01（不单独开）；OKF Decision/证据部分由 KNW I 保底；全预设继承。',
  },
  {
    id: 'DEC-07', domain: 'DEC', name: '结果回看 / 预测台账', type: 'O',
    baseline: { outcomeReview: true, predictionLedger: false, calibration: false },
    presets: {},
    note: 'outcomeReview=结果回看/outcome/review；predictionLedger=预测台账（关）；calibration=校准报告（关）；不含预测台账；全预设继承。',
  },

  // ---------------------------------------------------------------- OBS 可观测与审计
  {
    id: 'OBS-01', domain: 'OBS', name: '注入审计 / 回执', type: 'M',
    baseline: true,
    presets: {},
    note: '注入审计/回执/ack/最近召回；本地开；最低记录恒开；开关只控详细度/保留期/看板/导出；不自动上报；balanced/full 的“更细”按 profile 调（§5 未列 delta）；全预设开。',
  },
  {
    id: 'OBS-02', domain: 'OBS', name: '使用 / 命中 / 成本', type: 'M',
    baseline: true,
    presets: {},
    note: '使用/命中/成本：读取计数、recall funnel、技能使用、token/成本账本、最近召回原因；不把注入当使用；最低记录恒开；不自动上报；全预设开。',
  },
  {
    id: 'OBS-03', domain: 'OBS', name: '健康 / 诊断 / 失败', type: 'M',
    baseline: true,
    presets: {},
    note: '健康/诊断/失败：health/doctor/storageOk/dead-link/degraded/diag/诊断日志/修复入口/validate/journal；只报告（人格审计 autoRetire=false）；最低记录恒开；全预设开。',
  },
  {
    id: 'OBS-04', domain: 'OBS', name: '审计 / 变更 / 历史查询', type: 'M',
    baseline: true,
    presets: {},
    note: '审计/变更/历史查询：audit/log/history/why/diff/eval/activity/influence/版本历史/审计导出/审计缺口提示；全预设开；最低记录恒开。',
  },
  {
    id: 'OBS-05', domain: 'OBS', name: '反馈 / 模式 / 状态可见', type: 'M',
    baseline: true,
    presets: {},
    note: '反馈/模式/状态可见：handled/snoozed/dismissed 等反馈、反思/经验信号、模式/状态、turn bar、最近召回、版本/健康可见、过时播报；不把注入次数当效果；不设验收/签字；最低记录恒开；全预设开。',
  },

  // ---------------------------------------------------------------- IMP 导入 / 导出 / 迁移
  {
    id: 'IMP-01', domain: 'IMP', name: '外部记忆导入', type: 'M',
    baseline: true,
    presets: {},
    note: '手动显式导入：Claude Code/AGENTS/MEMORY/CLAUDE.md/Obsidian/mem0/Hermes/Markdown/JSON bundle/MMF/旧目录 adopt；自动扫描/远端默认关（IMP-07/IMP-06）；导出只读、不改源；全预设手动开（compat 可优先 Claude/AGENTS）。',
  },
  {
    id: 'IMP-02', domain: 'IMP', name: '旧档案 / 文档 / 会话日志导入', type: 'M',
    baseline: true,
    presets: {},
    note: '旧档案/文档/会话日志导入：md/txt/log/rst/org、项目文档/代码库、会话日志、需求/证据；来源与去重；全预设手动开。',
  },
  {
    id: 'IMP-03', domain: 'IMP', name: '导出 / 投影', type: 'M',
    baseline: true,
    presets: {},
    note: '导出/投影：MEMORY.md/AGENTS.md/export JSON/ZIP/MD 投影/notes/项目总结；mdSync 反向写回默认关（需 memoryMutate）；导出只读；全预设手动开。',
  },
  {
    id: 'IMP-04', domain: 'IMP', name: '备份 / 恢复 / 回收', type: 'M',
    baseline: true,
    presets: {},
    note: '备份/恢复/回收：本地 ZIP/.bak/每日备份/trash/undo/restore/快照/销毁前另存/vault；deja 记忆备份/恢复未见（restore 是代码恢复）；云/自动备份关（与 IMP-06/STO-06 对齐）；全预设手动开。',
  },
  {
    id: 'IMP-05', domain: 'IMP', name: '迁移 / 修复 / 重建', type: 'M',
    baseline: true,
    presets: {},
    note: '迁移/修复/重建：schema 迁移、旧数据修复、重建索引、legacy preset 迁移（dry-run/备份/事务/回滚）、重新嵌入、格式切换、旧 okf/ 搬迁；全预设手动开。',
  },
  {
    id: 'IMP-06', domain: 'IMP', name: '跨机器 / 团队同步', type: 'O',
    baseline: { enabled: false, transport: null, conflict: 'preview' },
    presets: {},
    note: 'enabled=false（跨机器/团队同步关）；transport=null（远端/团队通道；需远端/凭据）；conflict=preview（先预览/备份，冲突不静默覆盖）；凭据不导出；全预设关。',
  },
  {
    id: 'IMP-07', domain: 'IMP', name: '导入信任 / 撤销 / 调度', type: 'O',
    baseline: { origin: true, undo: true, autoScan: false, approval: true },
    presets: {},
    note: 'origin=来源指纹/导入信任；undo=撤销导入；autoScan=自动扫描（关；源侧 5 分钟扫描不外推）；approval=导入审批；全预设手动/信任开、自动关。',
  },

  // ---------------------------------------------------------------- CTL 控制面与界面
  {
    id: 'CTL-01', domain: 'CTL', name: '工具面 / 分组 / 封印', type: 'O',
    baseline: { core: true, review: true, admin: false, causal: false },
    presets: {},
    note: 'core=核心工具 5 + 槽位动作；review=memory_review 开（只读/查询可直接；写/裁决走 WRT-01；verified/提案批准/最终人工裁决只人）；admin/causal=默认封印且未实现（见 MEMORY_TOOL_GROUPS notImplemented）；cobweb_* 另计；全预设同基线。',
  },
  {
    id: 'CTL-02', domain: 'CTL', name: '命令 / CLI', type: 'X',
    baseline: null,
    presets: {},
    note: '接口面 X：/memory、/mnemon、/dream、/meow-trust、/recall、/tasks、/companion、/landfill、ai-memory、/cobweb、deja CLI、/blueprint；是否出现由背后 M/O 决定，不单独设开关；baseline null。',
  },
  {
    id: 'CTL-03', domain: 'CTL', name: '配置 / 模式 / 会话覆盖', type: 'O',
    baseline: { enabled: true, modes: ['off', 'write-only', 'auto', 'chat', 'work'], sessionOverride: true, hotReload: true, strictStartup: false },
    presets: {},
    note: '配置/模式/会话覆盖：enabled=配置可用；modes=off/write-only/auto/chat/work；sessionOverride=每会话覆盖；hotReload=热更新；strictStartup=启动严格模式（关）；非法值拒绝并保留旧值；全预设继承。',
  },
  {
    id: 'CTL-04', domain: 'CTL', name: '面板 / 设置 / UI', type: 'X',
    baseline: null,
    presets: {},
    note: '接口面 X：面板/设置/UI（记忆浏览/编辑/核实、设置页、健康、成本、活动、图谱、Ask Agent、turn bar、注入横条、TUI/CLI 只读面）；随 M/O 出现/隐藏；baseline null；OKF 五页保留。',
  },
  {
    id: 'CTL-05', domain: 'CTL', name: 'HTTP / RPC / 管理 API', type: 'X',
    baseline: null,
    presets: {},
    note: '接口面 X：HTTP/RPC/管理 API（/okf/*、/okf/net、/okf/lib、memento/fish/mnemon/prime/auto/RPC 兼容面、记忆读 API）；鉴权/上限/多租户由 CTL-10 与引擎实现；随 M/O 出现/隐藏；baseline null。',
  },
  {
    id: 'CTL-06', domain: 'CTL', name: '安装 / 接入 / 启动 / 热更新 / 卸载', type: 'M',
    baseline: true,
    presets: {},
    note: '安装/接入/启动/热更新/卸载：仅显式、可回滚；不自动接线（--auto 高风险）；不自动改写已装第三方；需预览/确认/备份/回滚/解绑；全预设继承。',
  },
  {
    id: 'CTL-07', domain: 'CTL', name: '多库 / 多项目 / 命名空间 / 本地化', type: 'O',
    baseline: { enabled: true, multiLibrary: true, multiProject: true, namespaces: true, locales: ['zh', 'en', 'pt'] },
    presets: {},
    note: '多库/多项目/命名空间/本地化：enabled=本地/单机开；multiLibrary/multiProject/namespaces；locales=可用语言（zh/en/pt）；默认语言跟随宿主/插件 locale（本表不固定）；全局 home 是日志/信任/语言包位置，不等同记忆库位置；全预设继承。',
  },
  {
    id: 'CTL-08', domain: 'CTL', name: '预设 / 自定义 / 功能清单', type: 'M',
    baseline: true,
    presets: {},
    note: '预设/自定义/功能清单：安全基线、5 预设、自定义、profile、开关/冲突/依赖/成本提示；保存前校验；首启默认 manual、balanced 推荐高亮；全预设继承。',
  },
  {
    id: 'CTL-09', domain: 'CTL', name: '技能 / 指南 / 文档', type: 'X',
    baseline: null,
    presets: {},
    note: '接口面 X：cobweb skill、project-memory skill、deja guidance、mnemon skills 页、指南/用法、语言包；随 M/O 出现/隐藏；baseline null。',
  },
  {
    id: 'CTL-10', domain: 'CTL', name: '权限 / 安全 / 认证', type: 'O',
    baseline: { enabled: true, loopback: true, hostCheck: true, originCheck: true, auth: 'local', csrf: true },
    presets: {},
    note: '权限/安全/认证：loopback/Host/Origin 校验、CSRF/动作头、body 上限、x-scribe、auth=local（本地/单机；OAuth/凭据未启用）、管理面只读；全预设继承。',
  },
  {
    id: 'CTL-11', domain: 'CTL', name: '自更新 / 版本检查 / 发布源', type: 'M',
    baseline: false,
    presets: {},
    note: '自更新/版本检查/发布源：默认关（DEJA_OFFLINE 等显式关闭每日发布检查）；需网络/发布源；更新后回读/失败保留；全预设关。',
  },

  // ---------------------------------------------------------------- KNW 知识与证据（CORE-10，全部 I）
  {
    id: 'KNW-01', domain: 'KNW', name: '项目 typed OKF 知识网', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：项目 typed OKF 知识网；7 类、index/log、paths/refs/sources/anchors、basis、项目注册/绑定；不随记忆开关/预设关闭。',
  },
  {
    id: 'KNW-02', domain: 'KNW', name: 'Decision / 影响 / 证据', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：Decision/影响/证据；question_key/options/choice/why、influences（5 role、反事实）、alternatives、outcome/review、refs/sources、verified/tier、/cobweb verify 人确认、Decision 原地修订/删除/改类型、cobweb_write(remove)；不随记忆开关关闭。',
  },
  {
    id: 'KNW-03', domain: 'KNW', name: '案例 / 理论库', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：案例/理论库；packs/cases、annotations、case verify、多库、trust、lib 导入闸门/allowAssistant；不随记忆开关关闭。',
  },
  {
    id: 'KNW-04', domain: 'KNW', name: '入库 / 抽取 / 校验', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：入库/抽取/校验；文档/URL、--span、24 段、逐字引用/覆盖/自足/价值、判重、续跑、notes 投影、why/eval；ingest 模型调用预算（maxTokensPerRun/Day，0=不限；默认 50k/100k 为观察/候选）；不随记忆开关关闭。',
  },
  {
    id: 'KNW-05', domain: 'KNW', name: 'overlay / activity / 地图', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：overlay/activity/地图；overlay 笔记/关联/置顶只 human 写，不写项目/证据/basis；activity、项目地图、库地图、子 agent 提示、库 recall 开关；项目地图注入不随 INJ-01；不随记忆开关关闭。',
  },
  {
    id: 'KNW-06', domain: 'KNW', name: '项目注册 / 面板 / 关系图 / 多库', type: 'I',
    baseline: null,
    presets: {},
    note: 'I（CORE-10 保留）：项目注册/面板/关系图/多库；registry/binding/readiness、五页面板、关系图、lib 管理/回收站、skill；不随记忆开关关闭。',
  },
]

// ---------------------------------------------------------------- 只读助手

/**
 * 按 ID 取方法（O(n)，91 项可忽略）；未知返回 undefined。
 * @param {string} id 如 'CAP-02'
 */
export function methodById(id) {
  return MEMORY_METHODS.find((m) => m.id === id)
}

/**
 * 列出方法（返回新数组，不修改注册表）。
 * - 不传 / {}：全部 91 项。
 * - 传字符串：等价于 { domain: 字符串 }。
 * - { domain }：按 12 域过滤（CAP/STO/.../KNW）。
 * - { type }：'M' | 'O' | 'X' | 'I' 或它们的数组。
 * - { preset }：只留该预设下有 delta 的方法（'manual' 永远为 0；未列 = 继承基线）。
 * - { configurable }：true → 只留 M/O（80 项）；false → 只留 I/X（11 项）。
 * 过滤条件之间是 AND。
 * @param {string | { domain?: string, type?: string | string[], preset?: string, configurable?: boolean }} [filter]
 */
export function listMethods(filter = {}) {
  const f = typeof filter === 'string' ? { domain: filter } : (filter ?? {})
  return MEMORY_METHODS.filter((m) => {
    if (f.domain && m.domain !== f.domain) return false
    if (f.type) {
      const types = Array.isArray(f.type) ? f.type : [f.type]
      if (!types.includes(m.type)) return false
    }
    if (f.preset && !Object.prototype.hasOwnProperty.call(m.presets, f.preset)) return false
    if (f.configurable === true && !CONFIGURABLE_TYPES.includes(m.type)) return false
    if (f.configurable === false && CONFIGURABLE_TYPES.includes(m.type)) return false
    return true
  })
}

/**
 * 按 ID 取预设；未知返回 undefined。
 * @param {string} id 'manual' | 'compat' | 'balanced' | 'okf' | 'full'
 */
export function presetById(id) {
  return MEMORY_PRESETS.find((p) => p.id === id)
}

/**
 * 按 ID 取域；未知返回 undefined。
 * @param {string} id 'CAP' | ... | 'KNW'
 */
export function domainById(id) {
  return MEMORY_DOMAINS.find((d) => d.id === id)
}

/**
 * 按 ID 取工具组；未知返回 undefined。
 * @param {string} id 'core' | 'review' | 'admin' | 'causal'
 */
export function toolGroupById(id) {
  return MEMORY_TOOL_GROUPS.find((g) => g.id === id)
}

/**
 * M 的开/关读取规则：boolean 直接取值；对象只读 `enabled === true`（trigger 等其它键不影响开关）。
 * 只用于 M；O 是取值型选项，不用 isOn 判断。对 I/X 的 null 返回 false。
 * @param {boolean | { enabled?: boolean } | null | undefined} value
 */
export function isOn(value) {
  if (typeof value === 'boolean') return value
  if (value && typeof value === 'object') return value.enabled === true
  return false
}
