// 方法实现状态：这是“开关是否真实生效”的唯一口径，不从预设/reference 推断。
// implemented = 当前首期切片已真实生效；partial = 有可用子集，note 写清缺口；design = 无运行时，不能单独开。
// 未列出的 ID 一律按 design 处理（宁可少报，不把设计当功能）。
// 这里只描述首期运行时；source 覆盖（12）不因本表改变。

export const IMPLEMENTED = {
  // CAP
  'CAP-01': ['implemented', '显式 write/update（工具、/memory add|update）；候选/直写；来源角色'],
  'CAP-02': ['partial', '仅 turn/end 轮末摘录→候选（确定性，非模型总结）；事件/每轮/L0 未实现'],
  'CAP-03': ['design', '存量索引（会话日志/文档/代码/外部目录）未实现'],
  'CAP-04': ['design', '后台蒸馏/整理未实现'],
  'CAP-05': ['partial', 'kind/tags/importance/标题去重/长度上限；价值门、配额、冷却未实现'],
  'CAP-06': ['partial', 'user/project/session + 每会话 off/write-only/auto + 基础脱敏；工作区排除/复杂策略未实现'],
  // STO
  'STO-01': ['implemented', 'single-md / multi-md（按作用域 meta.format，可迁移）；JSON/SQLite/OKF 主形态未实现'],
  'STO-02': ['implemented', 'user / project / session 三轨；team 关'],
  'STO-03': ['partial', '仅轮末摘录候选与注入审计；原始日志/水位/轮次快照未实现'],
  'STO-04': ['partial', 'multi-md 的 MEMORY.md 派生索引；无 FTS/向量/图'],
  'STO-05': ['implemented', '本地目录 $STATE/memory；第三方 Provider/远程未实现'],
  'STO-06': ['implemented', '本地手动 backup/restore/trash；云端/自动同步关'],
  'STO-07': ['implemented', 'version/valid_until/supersedes/origin/tags/updated_at；authority/fact_key 未实现'],
  'STO-08': ['partial', '仅 Native 单策略；增强策略/第三方 Provider/参与拓扑未实现'],
  // RET
  'RET-01': ['partial', '仅词法检索入口；语义/图/因果/时间线路由未实现'],
  'RET-02': ['implemented', '词面 token 命中（标题/标签/正文）'],
  'RET-03': ['design', '无嵌入 Provider；不提供语义检索'],
  'RET-04': ['partial', 'importance、轻时效衰减（LIF-01）；证据门/稀有度未实现'],
  'RET-05': ['implemented', 'valid_until/过期与 disputed/superseded 默认过滤；显式 include'],
  'RET-06': ['partial', 'scope/limit/token 预算；查询扩展/缓存/超时未实现'],
  'RET-07': ['partial', 'refs/tags 字段；图/时间线/related 未实现'],
  // INJ
  'INJ-01': ['implemented', 'systemPrompt 注入；会话开始地图 + 每轮命中 + 压缩后重注入；默认关'],
  'INJ-02': ['partial', '仅 systemPrompt section；pre-step/消息通道未实现'],
  'INJ-03': ['partial', '会话首次冻结地图（内存缓存）；轮次快照/版本退役未实现'],
  'INJ-04': ['partial', 'compaction/end 后清已见并重注入；摘要前剥离/checkpoint 未实现'],
  'INJ-05': ['partial', '地图 + 命中片段，共享 token 预算；摘要/全量/近全量未实现'],
  'INJ-06': ['implemented', 'maxTokensPerTurn / maxEntries / 会话去重 / 来源标记'],
  'INJ-07': ['partial', '来源与参考指南、untrusted 包裹；外部记忆 notice 未实现'],
  'INJ-08': ['implemented', '6 个 memory_* 工具 + /memory search|read'],
  'INJ-09': ['partial', 'fail-open、注入/失败审计；turn/end 宿主确认后提升 pending→seen（已测）；5 分钟超时兜底；未调用回退提示未实现'],
  'INJ-10': ['partial', 'off / write-only / auto 会话模式 + 子 agent 跳过；chat/work 未实现'],
  // WRT
  'WRT-01': ['partial', 'explicit direct/candidate/off、auto→candidate；risky ask 审批未实现'],
  'WRT-02': ['implemented', 'candidate→人工确认→verified；内容变更降级；disputed/superseded 不自动注入'],
  'WRT-03': ['partial', '注入预算/捕获长度/条目上限；每日配额/成本账本未实现'],
  'WRT-04': ['partial', '标题去重/更新、supersede、dispute；显式冲突裁决/合并未实现'],
  'WRT-05': ['design', '外部/团队共享信任未实现（默认关）'],
  'WRT-07': ['partial', '常见密钥形态脱敏；vault/加密/外发确认未实现'],
  'WRT-08': ['implemented', '写失败关闭/零落盘/回滚；读 fail-open'],
  // LIF
  'LIF-01': ['implemented', '时效衰减（halfLifeDays/floor，可关）；按检索排序生效'],
  'LIF-02': ['implemented', 'valid_until 过期过滤/续期；历史回看未实现'],
  'LIF-03': ['partial', 'importance/read_count 加权；情绪/保护未实现'],
  'LIF-04': ['implemented', 'archive/dispute/restore；硬删只走 /memory purge 并进 trash'],
  'LIF-05': ['design', '手动整理/反思/经验汇总未实现（kind=lesson 只是记录）'],
  'LIF-06': ['implemented', 'health / reindex / migrate(single↔multi) / 基础修复'],
  'LIF-07': ['partial', 'turn-end 直接处理（同步入候选）；无队列/租约/重试/封存'],
  'LIF-08': ['implemented', '/memory 命令面（手动整理/清理入口）'],
  'LIF-09': ['design', '技能/经验演化未实现（默认关）'],
  // PRJ
  'PRJ-01': ['implemented', 'project 轨记忆；与 cobweb/ 分离；不双真源'],
  'PRJ-02': ['design', '仓库/团队共享未实现（默认关）'],
  'PRJ-03': ['partial', 'handoff 条目与 /memory handoff；briefing/orientation/resume 未实现'],
  'PRJ-04': ['design', '项目指令/规则未实现（OKF 地图/指令归 CORE-10/PRJ-04，不在本期）'],
  'PRJ-05': ['design', '项目状态/目标/看板不属记忆本体（默认关）'],
  'PRJ-06': ['partial', '项目键来自 cobweb/basis 或根哈希；无独立记忆注册表/切换'],
  'PRJ-07': ['design', '个人偏好层未实现（默认关；user 轨可显式写偏好）'],
  // DEC
  'DEC-01': ['implemented', 'kind=decision 记录；cobweb/ 的 Decision 仍只走 cobweb_write'],
  'DEC-02': ['design', '因果图查询未实现'],
  'DEC-03': ['design', '反事实/干预/预测未实现'],
  'DEC-04': ['implemented', 'supersede / dispute / valid_until（决策语义）'],
  'DEC-05': ['implemented', 'kind=lesson 记录；手动；不把反思当事实'],
  'DEC-06': ['implemented', 'search/read 可查 decision；注入随 INJ-01'],
  'DEC-07': ['design', 'outcome/review/预测台账未实现（OKF 的 outcome/review 保留）'],
  // OBS
  'OBS-01': ['implemented', 'injections.jsonl + audit（注入条目/预算/截断）'],
  'OBS-02': ['partial', 'read_count/最近注入/预算；recall funnel/成本账本未实现'],
  'OBS-03': ['implemented', 'health / audit / 损坏与异常可见'],
  'OBS-04': ['implemented', 'audit 命令与日志（写入/确认/否定/迁移/导入）'],
  'OBS-05': ['partial', 'status/pending/最近注入；反馈/turn bar/过时播报未实现'],
  // IMP
  'IMP-01': ['partial', '仅本插件 JSON/MD 导出格式导入；Claude/AGENTS/Obsidian 等适配器未实现'],
  'IMP-02': ['design', '旧档案/文档/会话日志导入未实现'],
  'IMP-03': ['implemented', 'JSON/Markdown 导出；多文件 MEMORY.md 索引'],
  'IMP-04': ['implemented', '本地 backup/restore（恢复前自动再备份）+ trash'],
  'IMP-05': ['partial', 'single↔multi 迁移、reindex、health；外部 schema 迁移未实现'],
  'IMP-06': ['design', '跨机器/团队同步未实现（默认关）'],
  'IMP-07': ['partial', '导入 origin/candidate；撤销导入未实现'],
  // CTL
  'CTL-01': ['implemented', 'core + review 工具组；admin/causal 未实现且不注册（封印）'],
  'CTL-02': ['implemented', '/memory 命令面'],
  'CTL-03': ['implemented', 'config + 运行时设置 + 会话 mode 覆盖；每次读取生效'],
  'CTL-04': ['partial', '首期「记忆」页：总闸/5 预设/11 个 WIRED 控件/会话模式/候选通过-忽略/只读状态与提示；条目编辑、健康/成本/活动/图谱/Ask/注入横条、91 项全量设置与 TUI/CLI 未做；人确认仍可走 /memory 命令'],
  'CTL-05': ['partial', '仅面板专用 GET/POST /okf/net/memory（x-scribe:1、16KB、human actor、cwd/session 校验）；通用 HTTP/RPC/管理 API、多租户与远程鉴权未实现'],
  'CTL-06': ['design', '安装/接入/热更新/卸载未实现（不自动改写第三方）'],
  'CTL-07': ['partial', 'user/project/session 多轨；多库/命名空间/语言切换未实现'],
  'CTL-08': ['implemented', '安全基线 + 5 预设 + 自定义 + 校验/差异/状态'],
  'CTL-09': ['implemented', 'cobweb skill + bundled memory skill（工具/候选/面板指南）+ /memory help；多语言技能页/其他产品 guidance 不属本插件'],
  'CTL-10': ['partial', '仅本地状态；面板 HTTP 只用 x-scribe 本机同源头 + human actor，无多用户/远程鉴权/租户隔离'],
  'CTL-11': ['design', '自更新/版本检查未实现（默认关）'],
  // KNW：CORE-10 保留，不在记忆开关里
  'KNW-01': ['implemented', 'CORE-10 保留：项目 typed OKF 知识网（cobweb/）'],
  'KNW-02': ['implemented', 'CORE-10 保留：Decision/影响/证据（cobweb_write）'],
  'KNW-03': ['implemented', 'CORE-10 保留：案例/理论库'],
  'KNW-04': ['implemented', 'CORE-10 保留：入库/抽取/校验'],
  'KNW-05': ['implemented', 'CORE-10 保留：overlay/activity/地图'],
  'KNW-06': ['implemented', 'CORE-10 保留：项目注册/面板/关系图/多库'],
  'WRT-06': ['implemented', '写门/锁/唯一入口不变量；见 WRT-06 实现说明'],
}

// 首期真正“读这个值”的 M/O：只有这些能被 /memory set 单独改、且改变运行。
// 其余 implemented 中 24 项 M/O 是已实现·恒开/命令用（无需开关），7 项不变量 + 2 项接口（CTL-02、CTL-09）恒开；
// partial/design 未接线或首期未实现；/memory set 会拒绝，预设换到不同值时进 pending:unwired；
// 不要在 UI/文档里把它们显示成可拨的开关。
export const WIRED_METHODS = [
  'CAP-01', 'CAP-02',
  'STO-01', 'STO-02',
  'INJ-01', 'INJ-04', 'INJ-05', 'INJ-06', 'INJ-08',
  'LIF-01',
  'WRT-01',
]

// 已实现但开关未接线（24 项 M/O）：行为恒开或仅命令可用，无需开关；不计入可拨控件。
// 口径：40 implemented = 7 已接线 implemented + 24 本清单 + 7 不变量（I）+ 2 接口（X，CTL-02/CTL-09）。
export const IMPLEMENTED_UNWIRED_LABEL = '已实现·恒开/命令用（无需开关）'
export const IMPLEMENTED_UNWIRED_METHODS = [
  'STO-05', 'STO-06', 'STO-07', 'RET-02', 'RET-05', 'WRT-02', 'WRT-08',
  'LIF-02', 'LIF-04', 'LIF-06', 'LIF-08', 'PRJ-01', 'DEC-01', 'DEC-04',
  'DEC-05', 'DEC-06', 'OBS-01', 'OBS-03', 'OBS-04', 'IMP-03', 'IMP-04',
  'CTL-01', 'CTL-03', 'CTL-08',
]
// 恒开不变量（7 I；见 12 §5.5）与接口（2 X：CTL-02、CTL-09）；恒开、无开关、不可单独关。
export const IMPLEMENTED_INVARIANT_METHODS = ['WRT-06', 'KNW-01', 'KNW-02', 'KNW-03', 'KNW-04', 'KNW-05', 'KNW-06']
export const IMPLEMENTED_INTERFACE_METHODS = ['CTL-02', 'CTL-09']
// 17 项 design 的两类归属：5 项后续候选、12 项本期不做（“不做”不等于删除注册表/既有通道）。
export const DESIGN_FOLLOWUP_METHODS = ['CAP-03', 'IMP-02', 'CAP-04', 'LIF-05', 'RET-03']
export const DESIGN_NOT_DOING_METHODS = [
  'WRT-05', 'LIF-09', 'PRJ-02', 'PRJ-04', 'PRJ-05', 'PRJ-07',
  'DEC-02', 'DEC-03', 'DEC-07', 'IMP-06', 'CTL-06', 'CTL-11',
]

export const WIRED = new Set(WIRED_METHODS)

export function isWired(id) {
  return WIRED.has(id)
}

export const IMPLEMENTED_STATUS = ['implemented', 'partial', 'design']

export function implementedOf(id) {
  const v = IMPLEMENTED[id]
  return v ? { status: v[0], note: v[1] } : { status: 'design', note: '首期未实现' }
}

export function implementedCounts() {
  const c = { implemented: 0, partial: 0, design: 0 }
  for (const id of Object.keys(IMPLEMENTED)) c[IMPLEMENTED[id][0]] += 1
  return c
}
