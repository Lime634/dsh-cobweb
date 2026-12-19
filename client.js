// 浏览器侧：知识网络原生面板（P5）。
//
// 一个壳、五页、三类不混：项目（橙，可写）/ 案例（绿，只读）/ 理论（蓝，只读）+ 检索 + 关系。
// 项目优先：有当前项目直接落项目页，没有则选择器/建网卡；案例/理论/检索/关系照常可用。
// 数据走 /okf/net/*（只读 + POST overlay）；库管理走 /okf/lib/*（理论页「库管理」）。
// 旧会话视图的内嵌页面与旧三栏已移除；仪表盘路由保留一版但客户端不再引用。
//
// 单文件手写模块（无 JSX、无构建）：window.__ModuleLoader__.load + factory(require) + React.createElement。
// 可读文案全部进字典（zh/en），数据内容（标题、正文、question_key、role 原值）不翻译。
// 样式只用 --sb-* 语义令牌；当前态只由 aria-selected / aria-current / aria-pressed / aria-expanded 驱动。

window.__ModuleLoader__.load({
  id: 'dsh-cobweb',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'dsh-cobweb'
    const TAB_ID = 'dsh-cobweb'
    const PANEL_URI = 'dsh-resource://cobweb/panel'
    const ROLE_KEYS = ['decisive', 'constraint', 'option', 'framing', 'post_hoc']
    const PAGES = [
      { id: 'project', role: 'project', labelKey: 'page.project', roleKey: 'role.writable' },
      { id: 'cases', role: 'case', labelKey: 'page.cases', roleKey: 'role.readonly' },
      { id: 'theory', role: 'theory', labelKey: 'page.theory', roleKey: 'role.readonly' },
      { id: 'search', role: null, labelKey: 'page.search' },
      { id: 'graph', role: null, labelKey: 'page.graph' },
    ]
    const ANCHOR_KIND_KEYS = {
      method: 'anchorKind.method',
      function: 'anchorKind.function',
      algorithm: 'anchorKind.algorithm',
      tool: 'anchorKind.tool',
      snippet: 'anchorKind.snippet',
      prompt: 'anchorKind.prompt',
      format: 'anchorKind.format',
      spec: 'anchorKind.spec',
      other: 'anchorKind.other',
    }
    const ROLE_LABEL_KEYS = {
      decisive: 'role.decisive',
      constraint: 'role.constraint',
      option: 'role.option',
      framing: 'role.framing',
      post_hoc: 'role.post_hoc',
    }

    // ── 字典：导航、角色/信任、四态、按钮、提示、能答/不能答说明；中英同键 ──
    const zh = {
      'nav.title': '知识网络',
      'nav.chip': '知识网络',
      'nav.guideTitle': '知识网络',
      'nav.guideDesc': '项目（可写）· 案例（只读）· 理论（只读）· 检索 · 关系',
      'nav.refresh': '刷新',
      'nav.library': '库',
      'nav.currentProject': '当前项目',
      'nav.switchProject': '切换项目',
      'nav.chooseProject': '选择项目…',
      'nav.noProject': '未选择项目',
      'nav.legend': '项目=我们现在承诺什么（可写） · 案例=别人怎么做（只读） · 理论=为什么（只读）',
      'nav.legendNarrow': '项目 可写 · 案例 只读 · 理论 只读',
      'nav.loading': '读取中…',
      'nav.retry': '重试',
      'nav.copy': '复制',
      'nav.copied': '已复制',
      'nav.copyFailed': '复制失败，请手动选择文本复制',
      'nav.back': '返回',
      'nav.stale': '当前项目不可用',
      'nav.staleReason': '原因：{reason}',
      'nav.useBinding': '改用会话绑定',
      'nav.reselect': '重选',
      'nav.explicitHint': '本会话绑定 {bound} · 当前看 {shown}',
      'nav.readOnly': '只读',
      'nav.writable': '可写',
      'page.project': '项目',
      'page.cases': '案例',
      'page.theory': '理论',
      'page.search': '检索',
      'page.graph': '关系',
      'role.project': '项目',
      'role.case': '案例',
      'role.theory': '理论',
      'role.writable': '可写',
      'role.readonly': '只读',
      'role.decisive': '决定',
      'role.constraint': '约束',
      'role.option': '选项',
      'role.framing': '框架',
      'role.post_hoc': '事后',
      'kind.project': '项目',
      'kind.case': '案例',
      'kind.theory': '理论',
      'anchorKind.method': '方法',
      'anchorKind.function': '函数',
      'anchorKind.algorithm': '算法',
      'anchorKind.tool': '工具',
      'anchorKind.snippet': '代码片段',
      'anchorKind.prompt': '提示词',
      'anchorKind.format': '格式',
      'anchorKind.spec': '规格',
      'anchorKind.other': '其他',
      'trust.human-reviewed': '人确认',
      'trust.machine-confirmed': '机器确认',
      'trust.unverified': '未核实',
      'common.notRecorded': '未记录',
      'common.notReviewed': '未回看',
      'common.notInfluence': '未记录影响（refs 只是引用）',
      'common.notAnchor': '未记录锚点',
      'common.fragmentMissing': '片段未找到',
      'common.unresolved': '未解析',
      'common.retry': '重试',
      'common.clear': '清空',
      'common.clearFilters': '清空过滤',
      'common.all': '全部',
      'common.none': '无',
      'common.more': '展开更多',
      'common.truncated': '已截断（前 {n} 字）',
      'common.less': '收起',
      'common.expand': '展开',
      'common.collapse': '收起',
      'common.recordedAt': '记录于',
      'common.time': '时间',
      'common.source': '来源',
      'common.copyPath': '复制路径',
      'common.undo': '撤销',
      'common.count': '{n} 条',
      'common.issues': '{fail} 错 · {warn} 警',
      'common.ok': '无错',
      'common.empty': '暂无内容',
      'common.unknown': '未知',
      'state.loading': '读取中…',
      'state.error': '读取失败：{message}',
      'state.errorScope': '影响范围：{scope}',
      'state.degraded': '局部降级：{message}',
      'ver.current': '当前',
      'ver.stale': '依据版本已变（旧决定保留当时版本）',
      'ver.missing': '本机缺包/未找到',
      'ver.unpinned': '未钉版本',
      'basis.current': '当前',
      'basis.stale': '版本已变',
      'basis.missing': '本机缺包/未找到',
      'basis.local': '仅本地',
      'project.askAgent': '让 agent 评估并更新',
      'project.askCopied': '已复制提示词：粘贴到输入框发送（不自动发送、不调用模型）',
      'project.askShow': '显示提示词',
      'project.askManual': '手动复制：选中下方文本（Ctrl/Cmd+C）；不发送、不调用模型。',
      'project.askPrompt': '请评估并更新项目知识网（project_id: {pid}，根：{root}）：\n1) 先跑 cobweb_check 看缺什么（缺少 influences/alternatives/outcome/anchors/decided_at 的决策）。\n2) 用 cobweb_find 查同问题（question_key：{keys}）的案例/理论；只在有据时补 influences/alternatives/outcome/anchors。\n3) refs 不升级为 influences；不编造结果/时间；不写 decisive 除非有反事实+证据。\n4) 回报改了哪些文件；不要设计验收/报告/评分。\n5) 改变既有选择不要原地改写旧决定：新建 Decision，旧决定保留并用 deprecated + superseded_by 指向新决定。',
      'project.picker.title': '选择当前项目',
      'project.picker.empty': '还没有注册项目：项目知识网是当前上下文；案例/理论是只读参考。',
      'project.picker.initHint': '在项目根运行 /cobweb project init 建 basis 并登记；首次 cobweb_write 也会建。',
      'project.picker.stale.unregistered': '未注册（项目不在本机 registry）',
      'project.picker.stale.missing_root': '根目录不存在',
      'project.picker.stale.basis_invalid': 'basis 缺失或损坏',
      'project.picker.rootMissing': '根目录不存在，不自动重定位',
      'project.picker.lastUsed': '上次使用',
      'project.picker.current': '当前',
      'project.picker.select': '选这个项目',
      'project.picker.issues': '{fail} 错 · {warn} 警',
      'project.meta.root': '根路径',
      'project.meta.updated': '更新',
      'project.meta.basis': '依据',
      'project.meta.cases': '依据案例',
      'project.meta.public': '公开',
      'project.meta.unpublished': '未公开',
      'project.jump.decisions': '决策',
      'project.jump.methods': '方法/锚点',
      'project.jump.evidence': '依据',
      'project.jump.readiness': '就绪度',
      'project.jump.health': '健康/活动',
      'project.decisions.title': '决策',
      'project.decisions.empty': '还没有结构化决策',
      'project.decisions.emptyHint': '让 agent 用 cobweb_write 写 Decision：选/为什么/影响 role/备选/结果/锚点。',
      'project.decisions.choice': '选',
      'project.decisions.why': '为什么',
      'project.decisions.when': '决定时间',
      'project.decisions.options': '选项',
      'project.decisions.influences': '影响（采纳）',
      'project.decisions.alternatives': '备选',
      'project.decisions.outcome': '结果/复盘',
      'project.decisions.cites': '引用（不算影响）',
      'project.decisions.anchors': '本决策锚点',
      'project.decisions.more': '更多（选项/引用/锚点）',
      'project.decisions.evidence': '证据',
      'project.decisions.effect': '作用',
      'project.decisions.counterfactual': '若没有它',
      'project.decisions.missingCounterfactual': '声称决定但缺反事实/证据',
      'project.decisions.rejectedBecause': '放弃因为',
      'project.decisions.whenBetter': '何时更合适',
      'project.decisions.alternativeEvidence': '证据',
      'project.decisions.noAlternatives': '未记录备选',
      'project.decisions.observed': '结果',
      'project.decisions.numbers': '数字',
      'project.decisions.review': '复盘',
      'project.decisions.verdict': '结论',
      'project.decisions.whenOtherBetter': '何时其他做法更合适',
      'project.decisions.noInfluence': '未记录影响（refs 只是引用）',
      'project.decisions.noOutcome': '未回看（结果/复盘未记录）',
      'project.decisions.noDecidedAt': '决定时间未记录（不拿记录时间冒充）',
      'project.decisions.viewAnchor': '看锚点',
      'project.methods.title': '方法/锚点',
      'project.methods.viewSlice': '看片段',
      'project.methods.implements': 'implements',
      'project.methods.noAnchors': '未记录锚点',
      'project.methods.hint': '锚点是可复用的方法/片段位置（文件#行/符号）；失效标「片段未找到」仍显示 at。',
      'project.evidence.title': '依据：采纳 vs 查阅',
      'project.evidence.adopted': '采纳',
      'project.evidence.consulted': '查阅',
      'project.evidence.adoptedEmpty': '还没有决定把案例/理论列为影响；refs 只是引用。',
      'project.evidence.consultedEmpty': '未记录查阅（直接读文件不在日志里）。',
      'project.evidence.consultedNote': '查阅≠采纳；直接读文件不在日志里。',
      'project.evidence.onlyConsulted': '只查阅未采纳',
      'project.evidence.basis': '与 basis 对账',
      'project.evidence.roles': 'role 计数',
      'project.evidence.decisions': '决策',
      'project.evidence.open': '打开',
      'project.evidence.search': '检索',
      'project.evidence.last': '最近',
      'project.evidence.kinds': '类型',
      'project.evidence.sources': '来源',
      'project.readiness.title': '就绪度',
      'project.readiness.questionKey': '问题键',
      'project.readiness.options': '选项',
      'project.readiness.choice': '选择',
      'project.readiness.why': '为什么',
      'project.readiness.influences': '影响',
      'project.readiness.decisive': '反事实（decisive）',
      'project.readiness.alternatives': '备选',
      'project.readiness.outcome': '结果',
      'project.readiness.review': '复盘',
      'project.readiness.anchors': '锚点',
      'project.readiness.decidedAt': '决定时间',
      'project.readiness.concepts': '带锚点概念',
      'project.readiness.decisions': '决策',
      'project.readiness.missing': '缺项（{n}）',
      'project.readiness.missingNone': '声明字段齐全',
      'project.readiness.note': '统计的是「声明」字段，不含旁注/推断；缺失是数据缺口，不是界面失败。',
      'project.health.title': '健康/活动',
      'project.health.check': '结构检查',
      'project.health.issues': '问题',
      'project.health.anchorIssues': '锚点问题',
      'project.health.basisStale': '依据对账',
      'project.health.unregistered': '未注册/缺包',
      'project.health.activity': '最近活动',
      'project.health.noActivity': '未记录查阅/检索',
      'project.health.truncated': '仅显示最近 {n} 条（共 {total}）',
      'project.health.noIssue': '无 FAIL/WARN',
      'anchor.issue': '锚点提示',
      'anchor.slice': '片段',
      'anchor.noSlice': '没有可显示的片段（目标缺失/越界或 URL 锚点）',
      'anchor.url': 'URL 锚点只记地址，不抓取',
      'anchor.inferred': '推断锚点',
      'case.list.title': '案例',
      'case.list.search': '搜标题/问题键',
      'case.list.family': '家族',
      'case.list.familyAll': '全部家族',
      'case.list.onlyWithDecision': '只看有决定',
      'case.list.empty': '本机没有可读案例',
      'case.list.emptyHint': '检查库路径与 packs/、cases/；或 /cobweb case freeze <源> [--case 草稿] [--include 路径] 冻结新案例。',
      'case.list.noMatch': '没有匹配的案例',
      'case.list.keys': '问题键 {n}',
      'case.list.hasDecision': '有决定',
      'case.list.noDecision': '无结构化决定',
      'case.detail.back': '← 案例',
      'case.detail.backSearch': '← 检索',
      'case.detail.backGraph': '← 关系',
      'case.detail.backProject': '← 项目',
      'case.detail.backTheory': '← 理论',
      'case.detail.readonly': '只读',
      'case.detail.family': '家族',
      'case.detail.source': '来源',
      'case.detail.sourceProject': '来源项目',
      'case.detail.version': '版本',
      'case.detail.snapshot': '快照',
      'case.detail.openGraph': '在关系页看',
      'case.detail.questions': '问题与决定',
      'case.detail.noDecision': '无结构化决定',
      'case.detail.noDecisionHint': '本案例没有结构化决定；不自动摘要。',
      'case.detail.questionKeyInferred': '推断问题键',
      'case.detail.questionKeyDeclared': '声明问题键',
      'case.detail.qkEvidence': '问题键证据',
      'case.detail.declaredAlign': '作者明示影响',
      'case.detail.inferredSwitch': '显示推断/个人对齐（{n}）',
      'case.detail.inferredTag': '推断·非事实·不进证据',
      'case.detail.sameQuestion': '同问题其他做法',
      'case.detail.sameQuestionNote': '同 key 且有 outcome 才并排结果/复盘；不排名、不写更优；条件见 when_better。',
      'case.detail.noSameQuestion': '没有同问题先例，只有相邻问题：{keys}',
      'case.detail.noAdjacent': '没有同问题先例，也没有同族/同域相邻问题',
      'case.detail.adjacent': '相邻问题/同族',
      'case.detail.adjacentNote': '只展示条件，不并排比较。',
      'case.detail.crossFamily': '跨族同域',
      'case.detail.sameFamily': '同族',
      'case.detail.failures': '失败/代价/数字/规模',
      'case.detail.checks': '检查',
      'case.detail.envelope': '包络',
      'case.detail.scale': '规模',
      'case.detail.anchors': '方法/锚点',
      'case.detail.alignments': '理论对齐',
      'case.detail.citedBy': '被哪些项目引用',
      'case.detail.citedByEmpty': '本机未发现（只查本机注册项目）',
      'case.detail.citedByNoProjects': '本机没有已注册项目，不代表没有',
      'case.detail.cites': '引用（不算对齐/影响）',
      'case.detail.snapshotMeta': '快照元数据',
      'case.detail.trust': '信任',
      'case.detail.noCites': '没有引用记录',
      'case.detail.trustStaleTag': '确认早于生成',
      'case.detail.trustStale': '有确认记录（{by} @ {at}）但早于生成时间；当前按未核实',
      'case.detail.whenBetter': '何时更合适',
      'case.detail.outcome': '结果',
      'case.detail.review': '复盘',
      'case.detail.via': '经由',
      'case.detail.noFailure': '未记录失败/代价',
      'case.detail.noCheck': '未记录检查',
      'case.detail.noAnchor': '未记录锚点',
      'case.detail.noEnvelope': '未记录包络',
      'case.detail.roleCount': '{role} ×{n}',
      'case.detail.decisionOf': '决定 {id}',
      'case.detail.inferredFields': '推断字段',
      'theory.index.title': '理论',
      'theory.index.find': '找理论 → 检索页',
      'theory.index.adopted': '被决定采纳的理论',
      'theory.index.adoptedEmpty': '还没有决定把理论列为影响；只有 refs/查阅不算采纳。',
      'theory.index.packs': '库与包',
      'theory.index.packCount': '{n} 包 / {m} 概念',
      'theory.index.expandConcepts': '展开概念',
      'theory.index.collapseConcepts': '收起概念',
      'theory.index.viewViz': '看图',
      'theory.index.roleCounts': 'role 计数',
      'theory.index.decisionCount': '被 {n} 决定采纳',
      'theory.index.concepts': '概念（{n}）',
      'theory.index.truncated': '只列前 50 条（共 {n}）；完整浏览用检索按包过滤。',
      'theory.detail.back': '← 理论',
      'theory.detail.backSearch': '← 检索',
      'theory.detail.backGraph': '← 关系',
      'theory.detail.backProject': '← 项目',
      'theory.detail.backCase': '← 案例',
      'theory.detail.readonly': '只读',
      'theory.detail.body': '正文',
      'theory.detail.expandBody': '展开全文',
      'theory.detail.bodyTruncated': '正文已截断（共 {n} 字）',
      'theory.detail.sources': '出处',
      'theory.detail.generated': '记录于',
      'theory.detail.verified': '确认',
      'theory.detail.related': '相关',
      'theory.detail.influences': '在决定里的影响（采纳）',
      'theory.detail.noInfluence': '未记录影响（还没有决定把这条理论列为影响）',
      'theory.detail.cites': '引用但不声明影响（refs）',
      'theory.detail.consultation': '查阅',
      'theory.detail.consultationNote': '查阅≠采纳；直接读文件不在日志里。',
      'theory.detail.inferredSwitch': '推断对齐（overlay，默认关，标「推断·非事实」）',
      'theory.detail.inferredTag': '推断·非事实',
      'theory.detail.noInferred': '没有推断对齐',
      'theory.detail.openGraph': '在关系页看',
      'theory.detail.packVersion': '版本',
      'theory.detail.packVersionStale': '依据包版本已变（旧决定保留当时版本）',
      'theory.detail.trust': '信任',
      'theory.detail.prior': '先验',
      'theory.detail.status': '状态',
      'theory.detail.type': '类型',
      'theory.detail.noSources': '未记录出处',
      'theory.detail.noRelated': '未记录相关',
      'theory.detail.noCites': '未记录引用',
      'theory.detail.caseDecision': '案例 {case} #{id}',
      'search.title': '检索',
      'search.placeholder': '输入关键词、问题或引用（case:… / theory:… / project:…）',
      'search.submit': '搜索',
      'search.scope.all': '全部',
      'search.scope.project': '项目',
      'search.scope.case': '案例',
      'search.scope.theory': '理论',
      'search.filters': '过滤',
      'search.filter.pack': '包',
      'search.filter.family': '家族',
      'search.filter.question_key': '问题键',
      'search.filter.anchor_kind': '锚点 kind',
      'search.filter.role': 'role',
      'search.selected': '已选 {n} 项',
      'search.results': '结果 {n}：项目 {p} · 案例 {c} · 理论 {t}',
      'search.matched': '匹配',
      'search.match.ref': '引用',
      'search.match.question_key': '问题键',
      'search.match.anchor': '锚点',
      'search.match.title': '标题',
      'search.match.body': '正文',
      'search.match.filter': '范围/过滤',
      'search.unkeyed': '未归问题键',
      'search.noQuery': '输入关键词、问题或引用后搜索；空查询只在带范围/过滤时可用。',
      'search.empty': '没找到「{q}」',
      'search.emptyNoHint': '没找到；换一个说法或换范围再试。',
      'search.oov': '库里没有这些词：{words}',
      'search.filteredEmpty': '共 {n} 条，当前过滤后 0 条',
      'search.next': '下一步',
      'search.next.changeScope': '换范围',
      'search.next.clearFilters': '清空过滤',
      'search.next.cases': '看案例',
      'search.next.theory': '看理论',
      'search.anchorOpen': '看片段',
      'search.truncated': '只显示前 {shown} 条（共 {n} 条）；用过滤收窄。',
      'search.noProjectNote': '没有当前项目：项目范围返回 0 条。',
      'search.note': '不显示 score；同 question_key 才并排；role/anchor_kind 在候选内收窄。',
      'search.lexicalNote': '检索只做词面匹配，不判断因果、翻转或优劣；结果多不等于有证据，未记录时不会编造。',
      'search.anchors': '锚点',
      'search.roles': 'role',
      'search.version': '版本',
      'graph.title': '关系',
      'graph.note': '派生视图（不是第四种存储；无全局力导向图）。',
      'graph.root': '根',
      'graph.rootCurrent': '当前项目：{name}',
      'graph.rootCase': '案例：{title}',
      'graph.rootTheory': '理论包：{name}',
      'graph.depth': '深度',
      'graph.edges': '边',
      'graph.edge.evidence': '证据',
      'graph.edge.refs': '引用/导航',
      'graph.edge.inferred': '推断',
      'graph.edge.personal': '个人',
      'graph.from': '从',
      'graph.to': '到',
      'graph.findPath': '找路径',
      'graph.path': '路径',
      'graph.pathNodes': '节点',
      'graph.pathEdges': '边',
      'graph.noPath': '在当前边开关下没有路径；打开引用/导航/推断边再试。',
      'graph.nodes': '节点 {n}',
      'graph.edgesCount': '边 {n}',
      'graph.truncated': '已截断：省略 {nodes} 节点 / {edges} 边（用过滤或展开收窄；不画毛球）',
      'graph.edgeList': '边清单（键盘/读屏走这里）',
      'graph.noEdges': '还没有声明边：让 agent 写决策 influences；或打开引用/推断边；或看案例/理论页。',
      'graph.noRoot': '没有当前项目：先选择项目，或从案例/理论页「在关系页看」进入。',
      'graph.nodeDetail': '节点详情',
      'graph.edgeDetail': '边详情',
      'graph.backToSource': '回源',
      'graph.openInPage': '去项目/案例/理论页',
      'graph.expandAnchors': '展开锚点',
      'graph.expandCase': '展开决定/锚点',
      'graph.addEdge': '添加推断/个人边（写 overlay）',
      'graph.addEdgeNote': '只写 $STATE/overlay/；至少一端在当前根对象内；by 由服务端填 human:local。',
      'graph.kind.aligns_with': '对齐 aligns_with',
      'graph.kind.related': '个人 related',
      'graph.kind.label': 'kind',
      'graph.note.label': '说明',
      'graph.evidence.label': '证据（对齐必填；一行一条）',
      'graph.evidenceRequired': '对齐（aligns_with）必须填证据',
      'graph.add': '添加',
      'graph.delete': '删除',
      'graph.inferredTag': '推断·非事实',
      'graph.by': 'by',
      'graph.at': 'at',
      'graph.group.contains': '包含',
      'graph.group.evidence': '证据',
      'graph.group.refs': '引用/导航',
      'graph.group.inferred': '推断',
      'graph.group.personal': '个人',
      'graph.edgeKind.contains': '包含',
      'graph.edgeKind.informed_by': 'informed_by',
      'graph.edgeKind.implements': 'implements',
      'graph.edgeKind.based_on': 'based_on',
      'graph.edgeKind.superseded_by': 'superseded_by',
      'graph.edgeKind.cites': 'cites',
      'graph.edgeKind.related': 'related',
      'graph.edgeKind.same_question': 'same_question',
      'graph.edgeKind.aligns_with': 'aligns_with',
      'graph.layer.project.0': '项目',
      'graph.layer.project.1': '决策/方法',
      'graph.layer.project.2': '理论/案例/锚点',
      'graph.layer.project.3': '扩展',
      'graph.layer.case.0': '案例',
      'graph.layer.case.1': '决定/锚点',
      'graph.layer.case.2': '理论/案例',
      'graph.layer.theory.0': '理论包',
      'graph.layer.theory.1': '被采纳概念',
      'graph.layer.theory.2': '决定',
      'graph.overlayError': '写 overlay 失败：{message}',
      'graph.pickNodes': '先选节点',
      'graph.sameQuestionNote': '同问题边（same_question）只在打开引用/导航边时出现。',
      'library.title': '库管理',
      'library.open': '展开库管理',
      'library.close': '收起库管理',
      'library.summary': '在用 {packs} 包 / {concepts} 概念',
      'library.local': '本地产出（{n}）',
      'library.downloads': '待采用（{n}）',
      'library.packs': '在用包（{n}）',
      'library.disabled': '停用（{n}）',
      'library.addSource': '添加源',
      'library.searchCatalog': '搜目录',
      'library.catalogPlaceholder': '目录关键词（如 ui、eval）',
      'library.catalogEmpty': '目录里没有匹配的包',
      'library.catalogHint': '从离线目录下载（下载进「待采用」）；不联网也能答。',
      'library.download': '下载',
      'library.gitPlaceholder': '仓库地址 或 地址 + 子目录',
      'library.git': '从 git 装入（直接进在用）',
      'library.install': '装入',
      'library.openDir': '打开目录',
      'library.sample': '看示例',
      'library.check': '库体检',
      'library.checkResult': '体检：{fail} 错 · {warn} 警',
      'library.eval': '检索自检',
      'library.evalResult': '检索自检：{cases} 题 · 可用 {feasible} 题',
      'library.recall': '召回',
      'library.recallOn': '开（每次请求多约 57 token）',
      'library.recallOff': '关（0 token）',
      'library.recallToggle': '切换召回',
      'library.viz': '看图',
      'library.collect': '收进库',
      'library.adopt': '采用',
      'library.drop': '删除',
      'library.notes': '对账',
      'library.disable': '停用',
      'library.enable': '启用',
      'library.expand': '展开',
      'library.collapse': '收起',
      'library.blueprints': '蓝图（只读）',
      'library.cases': '案例（只读）',
      'library.readCase': '读',
      'library.readCaseClose': '收起',
      'library.noBlueprints': '没有蓝图',
      'library.noCases': '没有案例',
      'library.slots': '{n} 槽',
      'library.gaps': '{n} 缺',
      'library.actions': '动作',
      'library.note': '旧面板动作已并入这里；看图/体检/召回/对账/停用启用/收进库/采用/删除/添加源都可达。',
      'library.filterPlaceholder': '筛选包名/标题',
      'library.filterEmpty': '没有匹配的包',
      'library.checkIssues': '问题（前 {n} 条）',
      'library.recallSetOn': '召回已开',
      'library.recallSetOff': '召回已关',
      'agent.askTitle': '让 agent 评估并更新',
      'unused.key': '—',
    }

    const en = {
      'nav.title': 'Knowledge Network',
      'nav.chip': 'Knowledge',
      'nav.guideTitle': 'Knowledge Network',
      'nav.guideDesc': 'Project (writable) · Cases (read-only) · Theory (read-only) · Search · Relations',
      'nav.refresh': 'Refresh',
      'nav.library': 'Library',
      'nav.currentProject': 'Current project',
      'nav.switchProject': 'Switch project',
      'nav.chooseProject': 'Choose project…',
      'nav.noProject': 'No project selected',
      'nav.legend': 'Project = what we commit to now (writable) · Cases = how others did it (read-only) · Theory = why (read-only)',
      'nav.legendNarrow': 'Project writable · Cases read-only · Theory read-only',
      'nav.loading': 'Loading…',
      'nav.retry': 'Retry',
      'nav.copy': 'Copy',
      'nav.copied': 'Copied',
      'nav.copyFailed': 'Copy failed; select the text and copy manually',
      'nav.back': 'Back',
      'nav.stale': 'Current project unavailable',
      'nav.staleReason': 'Reason: {reason}',
      'nav.useBinding': 'Use session binding',
      'nav.reselect': 'Choose again',
      'nav.explicitHint': 'Session binding {bound} · viewing {shown}',
      'nav.readOnly': 'read-only',
      'nav.writable': 'writable',
      'page.project': 'Project',
      'page.cases': 'Cases',
      'page.theory': 'Theory',
      'page.search': 'Search',
      'page.graph': 'Relations',
      'role.project': 'Project',
      'role.case': 'Case',
      'role.theory': 'Theory',
      'role.writable': 'writable',
      'role.readonly': 'read-only',
      'role.decisive': 'decisive',
      'role.constraint': 'constraint',
      'role.option': 'option',
      'role.framing': 'framing',
      'role.post_hoc': 'post-hoc',
      'kind.project': 'Project',
      'kind.case': 'Case',
      'kind.theory': 'Theory',
      'anchorKind.method': 'Method',
      'anchorKind.function': 'Function',
      'anchorKind.algorithm': 'Algorithm',
      'anchorKind.tool': 'Tool',
      'anchorKind.snippet': 'Snippet',
      'anchorKind.prompt': 'Prompt',
      'anchorKind.format': 'Format',
      'anchorKind.spec': 'Spec',
      'anchorKind.other': 'Other',
      'trust.human-reviewed': 'human-reviewed',
      'trust.machine-confirmed': 'machine-confirmed',
      'trust.unverified': 'unverified',
      'common.notRecorded': 'not recorded',
      'common.notReviewed': 'not reviewed',
      'common.notInfluence': 'No recorded influences (refs are citations only)',
      'common.notAnchor': 'No recorded anchors',
      'common.fragmentMissing': 'fragment not found',
      'common.unresolved': 'unresolved',
      'common.retry': 'Retry',
      'common.clear': 'Clear',
      'common.clearFilters': 'Clear filters',
      'common.all': 'All',
      'common.none': 'none',
      'common.more': 'Show more',
      'common.truncated': 'truncated (first {n} chars)',
      'common.less': 'Collapse',
      'common.expand': 'Expand',
      'common.collapse': 'Collapse',
      'common.recordedAt': 'recorded at',
      'common.time': 'time',
      'common.source': 'source',
      'common.copyPath': 'Copy path',
      'common.undo': 'Undo',
      'common.count': '{n} items',
      'common.issues': '{fail} error(s) · {warn} warning(s)',
      'common.ok': 'no errors',
      'common.empty': 'Nothing here',
      'common.unknown': 'unknown',
      'state.loading': 'Loading…',
      'state.error': 'Failed to load: {message}',
      'state.errorScope': 'Affected scope: {scope}',
      'state.degraded': 'Partially degraded: {message}',
      'ver.current': 'current',
      'ver.stale': 'source pack version changed (decision keeps the version it used)',
      'ver.missing': 'pack/node missing locally',
      'ver.unpinned': 'no version pinned',
      'basis.current': 'current',
      'basis.stale': 'version changed',
      'basis.missing': 'missing locally',
      'basis.local': 'local only',
      'project.askAgent': 'Ask agent to assess and update',
      'project.askCopied': 'Prompt copied: paste it into the composer and send (nothing is sent automatically; no model call)',
      'project.askShow': 'Show prompt',
      'project.askManual': 'Manual copy: select the text below (Ctrl/Cmd+C); nothing is sent and no model is called.',
      'project.askPrompt': 'Assess and update the project knowledge web (project_id: {pid}, root: {root}):\n1) Run cobweb_check to see what is missing (decisions lacking influences/alternatives/outcome/anchors/decided_at).\n2) Use cobweb_find to look up cases/theory for the same question (question_key: {keys}); only add influences/alternatives/outcome/anchors when there is evidence.\n3) Do not promote refs to influences; do not invent outcomes/timestamps; do not write decisive without counterfactual + evidence.\n4) Report which files changed; do not design acceptance/reports/scores.\n5) Do not rewrite an existing choice in place: create a new Decision and keep the old one with deprecated + superseded_by pointing to it.',
      'project.picker.title': 'Choose the current project',
      'project.picker.empty': 'No project registered yet: the project web is the current context; cases/theory are read-only references.',
      'project.picker.initHint': 'Run /cobweb project init in the project root to create basis and register it; the first cobweb_write also creates it.',
      'project.picker.stale.unregistered': 'Not registered (not in local registry)',
      'project.picker.stale.missing_root': 'Root directory does not exist',
      'project.picker.stale.basis_invalid': 'basis missing or invalid',
      'project.picker.rootMissing': 'root directory missing; no automatic relocation',
      'project.picker.lastUsed': 'last used',
      'project.picker.current': 'current',
      'project.picker.select': 'Select this project',
      'project.picker.issues': '{fail} error(s) · {warn} warning(s)',
      'project.meta.root': 'Root',
      'project.meta.updated': 'Updated',
      'project.meta.basis': 'Basis',
      'project.meta.cases': 'Cases in basis',
      'project.meta.public': 'Public',
      'project.meta.unpublished': 'not published',
      'project.jump.decisions': 'Decisions',
      'project.jump.methods': 'Methods/anchors',
      'project.jump.evidence': 'Evidence',
      'project.jump.readiness': 'Readiness',
      'project.jump.health': 'Health/activity',
      'project.decisions.title': 'Decisions',
      'project.decisions.empty': 'No structured decisions yet',
      'project.decisions.emptyHint': 'Ask the agent to write a Decision with cobweb_write: choice/why/influence roles/alternatives/outcome/anchors.',
      'project.decisions.choice': 'Choice',
      'project.decisions.why': 'Why',
      'project.decisions.when': 'Decided at',
      'project.decisions.options': 'Options',
      'project.decisions.influences': 'Influences (adopted)',
      'project.decisions.alternatives': 'Alternatives',
      'project.decisions.outcome': 'Outcome/review',
      'project.decisions.cites': 'Citations (not influences)',
      'project.decisions.anchors': 'Decision anchors',
      'project.decisions.more': 'More (options/citations/anchors)',
      'project.decisions.evidence': 'Evidence',
      'project.decisions.effect': 'Effect',
      'project.decisions.counterfactual': 'Without it',
      'project.decisions.missingCounterfactual': 'Claims to be decisive but lacks counterfactual/evidence',
      'project.decisions.rejectedBecause': 'Rejected because',
      'project.decisions.whenBetter': 'When better',
      'project.decisions.alternativeEvidence': 'Evidence',
      'project.decisions.noAlternatives': 'No alternatives recorded',
      'project.decisions.observed': 'Observed',
      'project.decisions.numbers': 'Numbers',
      'project.decisions.review': 'Review',
      'project.decisions.verdict': 'Verdict',
      'project.decisions.whenOtherBetter': 'When another approach is better',
      'project.decisions.noInfluence': 'No recorded influences (refs are citations only)',
      'project.decisions.noOutcome': 'Not reviewed (outcome/review not recorded)',
      'project.decisions.noDecidedAt': 'Decision time not recorded (generated time is not used as a substitute)',
      'project.decisions.viewAnchor': 'View anchor',
      'project.methods.title': 'Methods/anchors',
      'project.methods.viewSlice': 'View slice',
      'project.methods.implements': 'implements',
      'project.methods.noAnchors': 'No recorded anchors',
      'project.methods.hint': 'Anchors are reusable method/snippet locations (file#line/symbol); broken ones show "fragment not found" and still show at.',
      'project.evidence.title': 'Evidence: adopted vs consulted',
      'project.evidence.adopted': 'Adopted',
      'project.evidence.consulted': 'Consulted',
      'project.evidence.adoptedEmpty': 'No decision lists a case/theory as an influence yet; refs are citations only.',
      'project.evidence.consultedEmpty': 'No consultations recorded (reading files directly is not logged).',
      'project.evidence.consultedNote': 'Consulted ≠ adopted; reading files directly is not logged.',
      'project.evidence.onlyConsulted': 'consulted only, not adopted',
      'project.evidence.basis': 'Reconciled with basis',
      'project.evidence.roles': 'Role counts',
      'project.evidence.decisions': 'Decisions',
      'project.evidence.open': 'Open',
      'project.evidence.search': 'Search',
      'project.evidence.last': 'Last',
      'project.evidence.kinds': 'Kinds',
      'project.evidence.sources': 'Sources',
      'project.readiness.title': 'Readiness',
      'project.readiness.questionKey': 'Question key',
      'project.readiness.options': 'Options',
      'project.readiness.choice': 'Choice',
      'project.readiness.why': 'Why',
      'project.readiness.influences': 'Influences',
      'project.readiness.decisive': 'Counterfactual (decisive)',
      'project.readiness.alternatives': 'Alternatives',
      'project.readiness.outcome': 'Outcome',
      'project.readiness.review': 'Review',
      'project.readiness.anchors': 'Anchors',
      'project.readiness.decidedAt': 'Decided at',
      'project.readiness.concepts': 'Concepts with anchors',
      'project.readiness.decisions': 'Decisions',
      'project.readiness.missing': 'Missing fields ({n})',
      'project.readiness.missingNone': 'All declared fields present',
      'project.readiness.note': 'Counts only declared fields (no sidecar/inferred); gaps are data gaps, not UI failures.',
      'project.health.title': 'Health/activity',
      'project.health.check': 'Structure check',
      'project.health.issues': 'Issues',
      'project.health.anchorIssues': 'Anchor issues',
      'project.health.basisStale': 'Basis reconciliation',
      'project.health.unregistered': 'Unregistered/missing',
      'project.health.activity': 'Recent activity',
      'project.health.noActivity': 'No consultations/searches recorded',
      'project.health.truncated': 'Showing latest {n} (total {total})',
      'project.health.noIssue': 'No FAIL/WARN',
      'anchor.issue': 'Anchor note',
      'anchor.slice': 'Slice',
      'anchor.noSlice': 'No slice to show (target missing/out of range, or URL anchor)',
      'anchor.url': 'URL anchors store the address only; nothing is fetched',
      'anchor.inferred': 'inferred anchor',
      'case.list.title': 'Cases',
      'case.list.search': 'Filter title/question key',
      'case.list.family': 'Family',
      'case.list.familyAll': 'All families',
      'case.list.onlyWithDecision': 'With decisions only',
      'case.list.empty': 'No readable cases locally',
      'case.list.emptyHint': 'Check the library path and packs/, cases/; or freeze a new case with /cobweb case freeze <source> [--case draft] [--include path].',
      'case.list.noMatch': 'No matching cases',
      'case.list.keys': '{n} question keys',
      'case.list.hasDecision': 'has decisions',
      'case.list.noDecision': 'no structured decision',
      'case.detail.back': '← Cases',
      'case.detail.backSearch': '← Search',
      'case.detail.backGraph': '← Relations',
      'case.detail.backProject': '← Project',
      'case.detail.backTheory': '← Theory',
      'case.detail.readonly': 'read-only',
      'case.detail.family': 'Family',
      'case.detail.source': 'Source',
      'case.detail.sourceProject': 'Source project',
      'case.detail.version': 'Version',
      'case.detail.snapshot': 'Snapshot',
      'case.detail.openGraph': 'View in Relations',
      'case.detail.questions': 'Questions and decisions',
      'case.detail.noDecision': 'No structured decisions',
      'case.detail.noDecisionHint': 'This case has no structured decisions; no auto-summary is generated.',
      'case.detail.questionKeyInferred': 'inferred question key',
      'case.detail.questionKeyDeclared': 'declared question key',
      'case.detail.qkEvidence': 'Question-key evidence',
      'case.detail.declaredAlign': 'Author-declared influences',
      'case.detail.inferredSwitch': 'Show inferred/personal alignments ({n})',
      'case.detail.inferredTag': 'inferred · not a fact · not evidence',
      'case.detail.sameQuestion': 'Other approaches to the same question',
      'case.detail.sameQuestionNote': 'Side-by-side outcomes/reviews only for the same key with an outcome; no ranking, no "better"; conditions are in when_better.',
      'case.detail.noSameQuestion': 'No precedent for the same question; only adjacent questions: {keys}',
      'case.detail.noAdjacent': 'No precedent for the same question and no same-family/same-domain adjacent questions',
      'case.detail.adjacent': 'Adjacent questions/family',
      'case.detail.adjacentNote': 'Conditions only; no side-by-side comparison.',
      'case.detail.crossFamily': 'cross-family, same domain',
      'case.detail.sameFamily': 'same family',
      'case.detail.failures': 'Failures/costs/numbers/scale',
      'case.detail.checks': 'Checks',
      'case.detail.envelope': 'Envelope',
      'case.detail.scale': 'Scale',
      'case.detail.anchors': 'Methods/anchors',
      'case.detail.alignments': 'Theory alignment',
      'case.detail.citedBy': 'Cited by projects',
      'case.detail.citedByEmpty': 'Not found on this machine (registered projects only)',
      'case.detail.citedByNoProjects': 'No registered projects on this machine; absence here does not mean absence',
      'case.detail.cites': 'Citations (not alignment/influence)',
      'case.detail.snapshotMeta': 'Snapshot metadata',
      'case.detail.trust': 'Trust',
      'case.detail.noCites': 'No citations recorded',
      'case.detail.trustStaleTag': 'verification predates generation',
      'case.detail.trustStale': 'Verification recorded ({by} @ {at}) but older than generation; shown as unverified',
      'case.detail.whenBetter': 'When better',
      'case.detail.outcome': 'Outcome',
      'case.detail.review': 'Review',
      'case.detail.via': 'via',
      'case.detail.noFailure': 'No failures/costs recorded',
      'case.detail.noCheck': 'No checks recorded',
      'case.detail.noAnchor': 'No anchors recorded',
      'case.detail.noEnvelope': 'No envelope recorded',
      'case.detail.roleCount': '{role} ×{n}',
      'case.detail.decisionOf': 'Decision {id}',
      'case.detail.inferredFields': 'Inferred fields',
      'theory.index.title': 'Theory',
      'theory.index.find': 'Find theory → Search page',
      'theory.index.adopted': 'Theory adopted by decisions',
      'theory.index.adoptedEmpty': 'No decision lists theory as an influence yet; refs/consultation are not adoption.',
      'theory.index.packs': 'Library and packs',
      'theory.index.packCount': '{n} packs / {m} concepts',
      'theory.index.expandConcepts': 'Show concepts',
      'theory.index.collapseConcepts': 'Hide concepts',
      'theory.index.viewViz': 'View graph',
      'theory.index.roleCounts': 'Role counts',
      'theory.index.decisionCount': 'adopted by {n} decision(s)',
      'theory.index.concepts': 'Concepts ({n})',
      'theory.index.truncated': 'First 50 shown (total {n}); browse the rest via Search with a pack filter.',
      'theory.detail.back': '← Theory',
      'theory.detail.backSearch': '← Search',
      'theory.detail.backGraph': '← Relations',
      'theory.detail.backProject': '← Project',
      'theory.detail.backCase': '← Cases',
      'theory.detail.readonly': 'read-only',
      'theory.detail.body': 'Body',
      'theory.detail.expandBody': 'Expand full text',
      'theory.detail.bodyTruncated': 'Body truncated (total {n} chars)',
      'theory.detail.sources': 'Sources',
      'theory.detail.generated': 'Recorded at',
      'theory.detail.verified': 'Verified',
      'theory.detail.related': 'Related',
      'theory.detail.influences': 'Influences in decisions (adopted)',
      'theory.detail.noInfluence': 'No recorded influences (no decision lists this theory yet)',
      'theory.detail.cites': 'Cited but not declared as influence (refs)',
      'theory.detail.consultation': 'Consulted',
      'theory.detail.consultationNote': 'Consulted ≠ adopted; reading files directly is not logged.',
      'theory.detail.inferredSwitch': 'Inferred alignment (overlay; off by default; marked "inferred · not a fact")',
      'theory.detail.inferredTag': 'inferred · not a fact',
      'theory.detail.noInferred': 'No inferred alignments',
      'theory.detail.openGraph': 'View in Relations',
      'theory.detail.packVersion': 'Version',
      'theory.detail.packVersionStale': 'source pack version changed (decision keeps the version it used)',
      'theory.detail.trust': 'Trust',
      'theory.detail.prior': 'Prior',
      'theory.detail.status': 'Status',
      'theory.detail.type': 'Type',
      'theory.detail.noSources': 'No sources recorded',
      'theory.detail.noRelated': 'No related links recorded',
      'theory.detail.noCites': 'No citations recorded',
      'theory.detail.caseDecision': 'Case {case} #{id}',
      'search.title': 'Search',
      'search.placeholder': 'Keywords, a question, or a reference (case:… / theory:… / project:…)',
      'search.submit': 'Search',
      'search.scope.all': 'All',
      'search.scope.project': 'Project',
      'search.scope.case': 'Cases',
      'search.scope.theory': 'Theory',
      'search.filters': 'Filters',
      'search.filter.pack': 'Pack',
      'search.filter.family': 'Family',
      'search.filter.question_key': 'Question key',
      'search.filter.anchor_kind': 'Anchor kind',
      'search.filter.role': 'Role',
      'search.selected': '{n} selected',
      'search.results': 'Results {n}: project {p} · case {c} · theory {t}',
      'search.matched': 'Matched',
      'search.match.ref': 'reference',
      'search.match.question_key': 'question key',
      'search.match.anchor': 'anchor',
      'search.match.title': 'title',
      'search.match.body': 'body',
      'search.match.filter': 'scope/filter',
      'search.unkeyed': 'No question key',
      'search.noQuery': 'Type keywords, a question or a reference to search; an empty query only works with a scope/filter.',
      'search.empty': 'Nothing found for "{q}"',
      'search.emptyNoHint': 'Nothing found; try different words or another scope.',
      'search.oov': 'Not in the library: {words}',
      'search.filteredEmpty': '{n} candidates in total; 0 after current filters',
      'search.next': 'Next step',
      'search.next.changeScope': 'Change scope',
      'search.next.clearFilters': 'Clear filters',
      'search.next.cases': 'Browse cases',
      'search.next.theory': 'Browse theory',
      'search.anchorOpen': 'View slice',
      'search.truncated': 'Showing first {shown} (total {n}); narrow with filters.',
      'search.noProjectNote': 'No current project: project scope returns 0.',
      'search.note': 'No score shown; only the same question_key is grouped; role/anchor_kind narrow within candidates.',
      'search.lexicalNote': 'Search matches words only; it does not judge causation, flips, or which option is better. Many hits are not evidence, and nothing is invented when a record is missing.',
      'search.anchors': 'Anchors',
      'search.roles': 'Roles',
      'search.version': 'Version',
      'graph.title': 'Relations',
      'graph.note': 'Derived view (not a fourth store; no global force-directed graph).',
      'graph.root': 'Root',
      'graph.rootCurrent': 'Current project: {name}',
      'graph.rootCase': 'Case: {title}',
      'graph.rootTheory': 'Theory pack: {name}',
      'graph.depth': 'Depth',
      'graph.edges': 'Edges',
      'graph.edge.evidence': 'Evidence',
      'graph.edge.refs': 'Citations/nav',
      'graph.edge.inferred': 'Inferred',
      'graph.edge.personal': 'Personal',
      'graph.from': 'From',
      'graph.to': 'To',
      'graph.findPath': 'Find path',
      'graph.path': 'Path',
      'graph.pathNodes': 'nodes',
      'graph.pathEdges': 'edges',
      'graph.noPath': 'No path under the current edge switches; turn on citation/inferred edges and retry.',
      'graph.nodes': 'Nodes {n}',
      'graph.edgesCount': 'Edges {n}',
      'graph.truncated': 'Truncated: omitted {nodes} node(s) / {edges} edge(s) (narrow with filters or expand; no hairball)',
      'graph.edgeList': 'Edge list (keyboard/screen-reader path)',
      'graph.noEdges': 'No declared edges yet: ask the agent to write decision influences; or enable citation/inferred edges; or browse cases/theory.',
      'graph.noRoot': 'No current project: choose one, or enter from a case/theory page via "View in Relations".',
      'graph.nodeDetail': 'Node detail',
      'graph.edgeDetail': 'Edge detail',
      'graph.backToSource': 'Back to source',
      'graph.openInPage': 'Open project/case/theory page',
      'graph.expandAnchors': 'Expand anchors',
      'graph.expandCase': 'Expand decisions/anchors',
      'graph.addEdge': 'Add inferred/personal edge (writes overlay)',
      'graph.addEdgeNote': 'Writes only $STATE/overlay/; at least one end must be inside the current root scope; by is filled as human:local by the server.',
      'graph.kind.aligns_with': 'align aligns_with',
      'graph.kind.related': 'personal related',
      'graph.kind.label': 'Kind',
      'graph.note.label': 'Note',
      'graph.evidence.label': 'Evidence (required for aligns_with; one per line)',
      'graph.evidenceRequired': 'aligns_with requires evidence',
      'graph.add': 'Add',
      'graph.delete': 'Delete',
      'graph.inferredTag': 'inferred · not a fact',
      'graph.by': 'by',
      'graph.at': 'at',
      'graph.group.contains': 'contains',
      'graph.group.evidence': 'evidence',
      'graph.group.refs': 'citations/nav',
      'graph.group.inferred': 'inferred',
      'graph.group.personal': 'personal',
      'graph.edgeKind.contains': 'contains',
      'graph.edgeKind.informed_by': 'informed_by',
      'graph.edgeKind.implements': 'implements',
      'graph.edgeKind.based_on': 'based_on',
      'graph.edgeKind.superseded_by': 'superseded_by',
      'graph.edgeKind.cites': 'cites',
      'graph.edgeKind.related': 'related',
      'graph.edgeKind.same_question': 'same_question',
      'graph.edgeKind.aligns_with': 'aligns_with',
      'graph.layer.project.0': 'Project',
      'graph.layer.project.1': 'Decisions/methods',
      'graph.layer.project.2': 'Theory/cases/anchors',
      'graph.layer.project.3': 'Expanded',
      'graph.layer.case.0': 'Case',
      'graph.layer.case.1': 'Decisions/anchors',
      'graph.layer.case.2': 'Theory/cases',
      'graph.layer.theory.0': 'Theory pack',
      'graph.layer.theory.1': 'Adopted concepts',
      'graph.layer.theory.2': 'Decisions',
      'graph.overlayError': 'Failed to write overlay: {message}',
      'graph.pickNodes': 'Pick nodes first',
      'graph.sameQuestionNote': 'same_question edges appear only when citation/nav edges are enabled.',
      'library.title': 'Library management',
      'library.open': 'Show library management',
      'library.close': 'Hide library management',
      'library.summary': '{packs} active pack(s) / {concepts} concepts',
      'library.local': 'Local outputs ({n})',
      'library.downloads': 'Pending adoption ({n})',
      'library.packs': 'Active packs ({n})',
      'library.disabled': 'Disabled ({n})',
      'library.addSource': 'Add source',
      'library.searchCatalog': 'Search catalog',
      'library.catalogPlaceholder': 'Catalog keywords (e.g. ui, eval)',
      'library.catalogEmpty': 'No matching packs in the catalog',
      'library.catalogHint': 'Download from the offline catalog into pending adoption; works without network.',
      'library.download': 'Download',
      'library.gitPlaceholder': 'Repo URL or URL + subdirectory',
      'library.git': 'Install from git (goes straight to active)',
      'library.install': 'Install',
      'library.openDir': 'Open folder',
      'library.sample': 'View sample',
      'library.check': 'Library check',
      'library.checkResult': 'Check: {fail} error(s) · {warn} warning(s)',
      'library.eval': 'Retrieval self-test',
      'library.evalResult': 'Self-test: {cases} cases · {feasible} feasible',
      'library.recall': 'Recall',
      'library.recallOn': 'on (adds ~57 tokens per request)',
      'library.recallOff': 'off (0 tokens)',
      'library.recallToggle': 'Toggle recall',
      'library.viz': 'View graph',
      'library.collect': 'Collect',
      'library.adopt': 'Adopt',
      'library.drop': 'Delete',
      'library.notes': 'Reconcile',
      'library.disable': 'Disable',
      'library.enable': 'Enable',
      'library.expand': 'Expand',
      'library.collapse': 'Collapse',
      'library.blueprints': 'Blueprints (read-only)',
      'library.cases': 'Cases (read-only)',
      'library.readCase': 'Read',
      'library.readCaseClose': 'Close',
      'library.noBlueprints': 'No blueprints',
      'library.noCases': 'No cases',
      'library.slots': '{n} slots',
      'library.gaps': '{n} gaps',
      'library.actions': 'Actions',
      'library.note': 'Old panel actions live here: view graph, check, recall, reconcile, enable/disable, collect, adopt, delete, add source are all reachable.',
      'library.filterPlaceholder': 'Filter by pack name/title',
      'library.filterEmpty': 'No matching packs',
      'library.checkIssues': 'Issues (first {n})',
      'library.recallSetOn': 'Recall on',
      'library.recallSetOff': 'Recall off',
      'agent.askTitle': 'Ask agent to assess and update',
      'unused.key': '—',
    }

    // ── 小工具 ──────────────────────────────────────────────────────
    const fmt = (s, params) => {
      let out = String(s ?? '')
      if (params && typeof params === 'object') {
        for (const [k, v] of Object.entries(params)) out = out.split(`{${k}}`).join(String(v ?? ''))
      }
      return out
    }
    // 组件在 slot 注册带 locale:'dsh-cobweb' 时收 t；缺失时回退中文（测试/异常环境不白屏）。
    const fallbackT = (key, params) => fmt(zh[key] ?? key, params)
    const useT = (t) => (typeof t === 'function' ? t : fallbackT)
    const shortId = (id) => {
      const s = String(id ?? '')
      if (!s) return ''
      if (s.startsWith('p-')) return `${s.slice(0, 8)}…${s.slice(-4)}`
      if (s.startsWith('c-')) return s
      if (s.startsWith('sha256:')) return `${s.slice(0, 13)}…`
      return s
    }
    const shortSha = (s) => {
      const raw = String(s ?? '')
      if (raw.startsWith('sha256:')) return `${raw.slice(0, 16)}…`
      if (raw.startsWith('casefile:sha256:')) return `casefile:${raw.slice(16, 24)}…`
      if (raw.startsWith('snapshot:sha256:')) return `snapshot:${raw.slice(16, 24)}…`
      return raw.length > 26 ? `${raw.slice(0, 24)}…` : raw
    }
    const roleLabel = (t, role) => (role ? t(ROLE_LABEL_KEYS[role] ?? role) : '')
    const anchorKindLabel = (t, kind) => (kind ? t(ANCHOR_KIND_KEYS[kind] ?? 'anchorKind.other') : '')
    const verText = (t, state) => (state ? t(`ver.${state}`) : '')
    const basisText = (t, state) => (state ? t(`basis.${state}`) : '')
    const trustText = (t, tier) => (tier ? t(`trust.${tier}`) ?? tier : '')
    const verReason = (t, state) => (state ? t(`project.picker.stale.${state}`) ?? state : '')

    const safeStorage = (which) => {
      try {
        if (typeof window === 'undefined') return null
        return window[which] || null
      } catch {
        return null
      }
    }
    const readSessionProject = (sessionId) => {
      try {
        return String(safeStorage('sessionStorage')?.getItem(`cobweb:project:${sessionId ?? ''}`) || '')
      } catch {
        return ''
      }
    }
    const writeSessionProject = (sessionId, pid) => {
      try {
        if (pid) safeStorage('sessionStorage')?.setItem(`cobweb:project:${sessionId ?? ''}`, pid)
        else safeStorage('sessionStorage')?.removeItem(`cobweb:project:${sessionId ?? ''}`)
      } catch {
        /* 隐私模式存不了：本次会话内仍生效 */
      }
    }
    const readLastProject = () => {
      try {
        return String(safeStorage('localStorage')?.getItem('cobweb:project:last') || '')
      } catch {
        return ''
      }
    }
    const writeLastProject = (pid) => {
      try {
        if (pid) safeStorage('localStorage')?.setItem('cobweb:project:last', pid)
      } catch {
        /* ignore */
      }
    }
    const copyText = async (text) => {
      const value = String(text ?? '')
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(value)
          return true
        }
      } catch {
        /* fall through to textarea */
      }
      try {
        if (typeof document === 'undefined') return false
        const ta = document.createElement('textarea')
        ta.value = value
        ta.setAttribute('readonly', 'readonly')
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand ? document.execCommand('copy') : false
        document.body.removeChild(ta)
        return Boolean(ok)
      } catch {
        return false
      }
    }
    const shortPath = (p) => {
      const s = String(p ?? '')
      if (s.length <= 42) return s
      return `…${s.slice(-40)}`
    }
    const splitEvidence = (raw) =>
      String(raw ?? '')
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean)

    // 设计令牌：面板与独立页面共用 /okf/tokens.css（viewer/tokens.css）；这里只放布局与角色样式。
    function ensureTokens() {
      try {
        if (typeof document === 'undefined') return
        if (document.getElementById('scribe-tokens')) return
        const link = document.createElement('link')
        link.id = 'scribe-tokens'
        link.rel = 'stylesheet'
        link.href = '/okf/tokens.css'
        document.head.appendChild(link)
      } catch {
        /* 无 document 的环境（测试）忽略 */
      }
    }
    function ensureCss() {
      try {
        if (typeof document === 'undefined') return
        if (document.getElementById('scribe-net-css')) return
        const el = document.createElement('style')
        el.id = 'scribe-net-css'
        el.textContent = NET_CSS
        document.head.appendChild(el)
      } catch {
        /* ignore */
      }
    }

    const ACTIVE_LIB_KEY = 'cobweb:library'
    let ACTIVE_LIB = ''
    try {
      ACTIVE_LIB = String(JSON.parse(safeStorage('localStorage')?.getItem(ACTIVE_LIB_KEY) || '""') || '')
    } catch {
      ACTIVE_LIB = ''
    }
    const libParam = (p) => (ACTIVE_LIB ? p + (p.includes('?') ? '&' : '?') + 'library=' + encodeURIComponent(ACTIVE_LIB) : p)

    // ── 数据通道：/okf/net（x-scribe:1）；旧库动作走 /okf/lib ──────────
    const getJson = async (path) => {
      const r = await fetch(path, { headers: { 'x-scribe': '1' }, cache: 'no-store' })
      let body = null
      try {
        body = await r.json()
      } catch {
        body = null
      }
      if (!r.ok || !body || body.ok === false) {
        const msg = (body && body.error && body.error.message) || (body && body.text) || `HTTP ${r.status}`
        const err = new Error(msg)
        err.code = body && body.error && body.error.code
        err.detail = body && body.error && body.error.detail
        throw err
      }
      return body
    }
    const postOverlay = async (path, payload) => {
      const r = await fetch(path, {
        method: 'POST',
        headers: { 'x-scribe': '1', 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      let body = null
      try {
        body = await r.json()
      } catch {
        body = null
      }
      if (!r.ok || !body || body.ok === false) {
        const msg = (body && body.error && body.error.message) || `HTTP ${r.status}`
        const err = new Error(msg)
        err.code = body && body.error && body.error.code
        throw err
      }
      return body
    }

    const makeNetApi = (sessionId, getProject) => {
      const base = (path, params = {}) => {
        const sp = new URLSearchParams()
        if (sessionId) sp.set('session', String(sessionId))
        const proj = typeof getProject === 'function' ? getProject() : ''
        if (proj && params.project !== undefined ? params.project : proj) sp.set('project', params.project !== undefined ? params.project : proj)
        for (const [k, v] of Object.entries(params)) {
          if (k === 'project') continue
          if (v === null || v === undefined || v === '') continue
          sp.set(k, String(v))
        }
        const q = sp.toString()
        return libParam(`/okf/net/${path}${q ? '?' + q : ''}`)
      }
      return {
        // /okf/net
        state: () => getJson(base('state', { project: typeof getProject === 'function' ? getProject() : '' })),
        project: () => getJson(base('project', { project: typeof getProject === 'function' ? getProject() : '' })),
        case: (ref) => getJson(base('case', { ref })),
        theory: (params = {}) => getJson(base('theory', params)),
        search: (params = {}) => getJson(base('search', params)),
        graph: (params = {}) => getJson(base('graph', params)),
        anchor: (ref, opts = {}) => getJson(base('anchor', { ref, ...(opts.include_inferred ? { include_inferred: 1 } : {}) })),
        overlay: (payload) => postOverlay(libParam('/okf/net/overlay'), payload),
        // 旧库动作：/okf/lib（理论页「库管理」；不发命令、不留对话记录）
        lib: {
          state: () => getJson(libParam(`/okf/lib?session=${encodeURIComponent(sessionId ?? '')}`)),
          show: (slug) => getJson(libParam(`/okf/lib/show?slug=${encodeURIComponent(slug)}`)),
          catalog: (q) => getJson(libParam(`/okf/lib/catalog?q=${encodeURIComponent(q)}`)),
          act: (op, extra = '') => getJson(libParam(`/okf/lib/act?op2=${op}${extra}`)),
          recall: (on) => getJson(libParam(`/okf/lib/act?op2=recall&on=${on ? 1 : 0}&session=${encodeURIComponent(sessionId ?? '')}`)),
          check: () => getJson(libParam('/okf/lib/check')),
          evalRetrieval: (baseline) => getJson(libParam(`/okf/lib/eval${baseline ? '?baseline=1' : ''}`)),
          concept: (key) => getJson(libParam(`/okf/lib/concept?key=${encodeURIComponent(key)}&session=${encodeURIComponent(sessionId ?? '')}`)),
        },
      }
    }

    // 取数 hook：保留旧数据 + 局部 busy；seq 防竞态；enabled=false 不请求（未访问的页不预取）。
    function useNet(fetcher, deps, opts = {}) {
      const enabled = opts.enabled !== false
      const [s, setS] = React.useState({ status: 'loading', data: null, error: null, busy: false })
      const seq = React.useRef(0)
      const [tick, setTick] = React.useState(0)
      const reload = () => setTick((n) => n + 1)
      React.useEffect(() => {
        if (!enabled) return undefined
        const id = ++seq.current
        setS((prev) => ({ status: prev.data ? 'ready' : 'loading', data: prev.data ?? null, error: null, busy: true }))
        Promise.resolve()
          .then(() => fetcher())
          .then(
            (data) => {
              if (seq.current === id) setS({ status: 'ready', data, error: null, busy: false })
            },
            (e) => {
              if (seq.current === id) setS((prev) => ({ status: 'error', data: opts.keep === false ? null : prev.data ?? null, error: String((e && e.message) || e), busy: false }))
            },
          )
        return () => {
          seq.current += 1
        }
      }, [...deps, enabled, tick])
      return [s, reload]
    }

    // ── 布局样式（只用 --sb-* 令牌；不含字面色） ─────────────────────
    const NET_CSS = `
      .net-app{container-type:inline-size;box-sizing:border-box;padding:var(--sb-pad) var(--sb-pad) 24px;font-size:var(--sb-fs-body);line-height:1.55;color:var(--sb-text);min-width:0}
      .net-app[data-layout="panel"]{flex:1 1 auto;height:100%;min-height:0;overflow-y:auto;overflow-x:auto;overscroll-behavior:contain}
      .net-app[data-layout="panel"] .net-head{top:calc(-1 * var(--sb-pad))}
      .net-app [hidden]{display:none!important}
      .net-wrap{width:100%;min-width:0}
      .net-full .net-wrap{max-width:1040px;margin:0 auto}
      .net-head{position:sticky;top:0;z-index:4;background:var(--sb-bg);padding:4px 0 8px;border-bottom:1px solid var(--sb-border-soft);margin-bottom:8px}
      .net-headrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .net-h1{font-size:var(--sb-fs-title);font-weight:600;margin:0}
      .net-h2{font-size:var(--sb-fs-sect);font-weight:600;margin:10px 0 6px;color:var(--sb-text)}
      .net-h3{font-size:var(--sb-fs-body);font-weight:600;margin:0;color:var(--sb-text)}
      .net-tablist{display:flex;flex-wrap:wrap;gap:2px;margin:6px 0 2px;min-width:0}
      .net-tab{display:inline-flex;align-items:center;gap:5px;min-height:var(--sb-target);padding:4px 7px;border:0;border-radius:var(--sb-radius-sm);background:transparent;color:var(--sb-muted);font:inherit;font-size:var(--sb-fs-body);cursor:pointer;white-space:nowrap}
      .net-tab:hover{background:var(--sb-surface-2);color:var(--sb-text)}
      .net-tab[aria-selected="true"]{background:var(--sb-surface);color:var(--sb-text);font-weight:600;box-shadow:inset 0 -2px 0 var(--sb-text-2)}
      .net-bar{display:inline-block;width:4px;height:14px;border-radius:2px;flex:none}
      .net-bar-project{background:var(--sb-role-project)}
      .net-bar-case{background:var(--sb-role-case)}
      .net-bar-theory{background:var(--sb-role-theory)}
      .net-count{font-size:var(--sb-fs-meta);color:var(--sb-muted);font-variant-numeric:tabular-nums}
      .net-roleword{font-size:var(--sb-fs-meta);color:var(--sb-muted)}
      .net-legend{font-size:var(--sb-fs-meta);color:var(--sb-muted);margin:2px 0 0}
      .net-projrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;font-size:var(--sb-fs-meta);color:var(--sb-text-2);min-width:0}
      .net-projrow select{max-width:100%}
      .net-select{height:var(--sb-ctl-h);border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-meta);min-height:var(--sb-target);max-width:100%}
      .net-input{height:var(--sb-ctl-h);min-height:var(--sb-target);width:100%;box-sizing:border-box;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);padding:0 8px;font:inherit;font-size:var(--sb-fs-body)}
      .net-textarea{width:100%;box-sizing:border-box;min-height:52px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);padding:6px 8px;font:inherit;font-size:var(--sb-fs-body);resize:vertical}
      .net-app button,.net-app a,.net-app summary,.net-app [role="button"]{min-height:var(--sb-target)}
      .net-app a{color:var(--sb-link)}
      .net-btn{display:inline-flex;align-items:center;gap:4px;min-height:var(--sb-target);padding:2px 8px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-meta);cursor:pointer;white-space:nowrap}
      .net-btn:hover{border-color:var(--sb-text-2)}
      .net-btn[disabled]{opacity:.55;cursor:default}
      .net-btn-quiet{border-color:transparent;background:transparent;color:var(--sb-text-2)}
      .net-btn-quiet:hover{background:var(--sb-surface-2)}
      .net-btn[aria-pressed="true"]{background:var(--sb-surface-2);border-color:var(--sb-text-2);color:var(--sb-text);font-weight:600}
      .net-btn[aria-pressed="true"]::before{content:"✓ "}
      .net-btn[aria-expanded="true"]{border-color:var(--sb-text-2);color:var(--sb-text)}
      .net-btn-primary{background:var(--sb-accent-strong);border-color:var(--sb-accent-strong);color:var(--sb-on-accent)}
      .net-btn-primary:hover{filter:brightness(1.05)}
      .net-chip{display:inline-flex;align-items:center;gap:4px;min-height:var(--sb-target);padding:2px 8px;border:1px solid transparent;border-radius:999px;background:var(--sb-soft);color:var(--sb-text-2);font:inherit;font-size:var(--sb-fs-meta);cursor:pointer;white-space:nowrap}
      .net-chip:hover{border-color:var(--sb-border)}
      .net-chip[aria-current="location"]{background:var(--sb-surface-2);border-color:var(--sb-text-2);color:var(--sb-text);font-weight:600}
      .net-card{background:var(--sb-surface);border:1px solid var(--sb-border);border-radius:var(--sb-radius);padding:var(--sb-card-pad);min-width:0;margin:0 0 var(--sb-gap)}
      .net-card-quiet{background:var(--sb-surface-2)}
      .net-tag{display:inline-flex;align-items:center;gap:3px;font-size:var(--sb-fs-meta);line-height:18px;min-height:18px;padding:0 6px;border-radius:var(--sb-radius-sm);background:var(--sb-soft);color:var(--sb-text-2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
      .net-tag-project{background:var(--sb-role-project-soft);color:var(--sb-role-project-ink)}
      .net-tag-case{background:var(--sb-role-case-soft);color:var(--sb-role-case-ink)}
      .net-tag-theory{background:var(--sb-role-theory-soft);color:var(--sb-role-theory-ink)}
      .net-tag-ok{background:var(--sb-ok-soft);color:var(--sb-ok)}
      .net-tag-warn{background:var(--sb-warn-soft);color:var(--sb-warn)}
      .net-tag-danger{background:var(--sb-danger-soft);color:var(--sb-danger)}
      .net-tag-muted{background:var(--sb-soft);color:var(--sb-muted)}
      .net-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:none}
      .net-dot-project{background:var(--sb-role-project)}
      .net-dot-case{background:var(--sb-role-case)}
      .net-dot-theory{background:var(--sb-role-theory)}
      .net-row{display:flex;flex-direction:column;align-items:stretch;gap:2px;width:100%;box-sizing:border-box;text-align:left;border:0;border-radius:var(--sb-radius-sm);background:transparent;color:inherit;font:inherit;padding:6px 8px;cursor:pointer;min-width:0}
      .net-row:hover{background:var(--sb-surface-2)}
      .net-row[aria-current="location"]{background:var(--sb-surface-2);box-shadow:inset 2px 0 0 var(--sb-text-2)}
      .net-rowline{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0}
      .net-grow{flex:1 1 60px;min-width:0}
      .net-ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .net-mono{font-family:var(--sb-mono);font-size:var(--sb-fs-meta);word-break:break-all}
      .net-muted{color:var(--sb-muted);font-size:var(--sb-fs-meta)}
      .net-text2{color:var(--sb-text-2)}
      .net-field{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:2px 8px;margin:4px 0;font-size:var(--sb-fs-body)}
      .net-field > dt{color:var(--sb-muted);font-size:var(--sb-fs-meta);padding-top:1px}
      .net-field > dd{margin:0;min-width:0;color:var(--sb-text)}
      .net-list{margin:2px 0 0;padding:0 0 0 16px;font-size:var(--sb-fs-body)}
      .net-list li{margin:1px 0;min-width:0}
      .net-muted-block{color:var(--sb-muted);font-size:var(--sb-fs-meta);margin:3px 0}
      .net-pre{white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--sb-mono);font-size:var(--sb-fs-meta);line-height:1.5;background:var(--sb-surface-2);border:1px solid var(--sb-border-soft);border-radius:var(--sb-radius-sm);padding:8px;margin:5px 0;max-height:280px;overflow:auto;color:var(--sb-text-2)}
      .net-alert{background:var(--sb-danger-soft);border:1px solid var(--sb-danger);color:var(--sb-danger);border-radius:var(--sb-radius-sm);padding:8px 10px;margin:6px 0;font-size:var(--sb-fs-body)}
      .net-notice{background:var(--sb-ok-soft);border:1px solid var(--sb-ok);color:var(--sb-ok);border-radius:var(--sb-radius-sm);padding:6px 10px;margin:6px 0;font-size:var(--sb-fs-meta);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .net-degrade{background:var(--sb-warn-soft);border:1px solid var(--sb-warn);color:var(--sb-warn);border-radius:var(--sb-radius-sm);padding:6px 10px;margin:6px 0;font-size:var(--sb-fs-meta)}
      .net-loading{color:var(--sb-muted);font-size:var(--sb-fs-body);padding:10px 0}
      .net-empty{border:1px dashed var(--sb-border);border-radius:var(--sb-radius);padding:12px;color:var(--sb-text-2);font-size:var(--sb-fs-body);margin:6px 0}
      .net-empty p{margin:0 0 6px}
      .net-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}
      .net-ask{display:flex;flex-direction:column;align-items:flex-end;gap:5px;max-width:min(760px,100%)}
      .net-ask-fallback{width:min(720px,76vw);max-width:100%;display:flex;flex-direction:column;gap:4px}
      .net-ask-fallback textarea{width:100%;box-sizing:border-box;font:inherit;font-size:11px;line-height:1.5;color:var(--sb-text);background:var(--sb-surface);border:1px solid var(--sb-border);border-radius:6px;padding:8px;resize:vertical}
      .net-picker{max-width:560px}
      .net-picker-row{display:flex;flex-direction:column;gap:2px;width:100%;box-sizing:border-box;text-align:left;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:inherit;font:inherit;padding:8px 10px;margin:6px 0;cursor:pointer}
      .net-picker-row:hover{border-color:var(--sb-text-2)}
      .net-picker-row[disabled]{opacity:.6;cursor:default}
      .net-picker-row[aria-current="true"]{border-color:var(--sb-role-project);background:var(--sb-role-project-soft)}
      .net-projcols{display:block}
      .net-two{display:block}
      .net-two-list{min-width:0}
      .net-two-detail{min-width:0}
      .net-searchbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}
      .net-searchbar .net-input{flex:1 1 160px;width:auto}
      .net-scope{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}
      .net-filterrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0;font-size:var(--sb-fs-meta)}
      .net-filterrow select{max-width:150px}
      .net-hit{padding:7px 8px;border:0;border-radius:var(--sb-radius-sm);background:transparent;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:inherit;display:block}
      .net-hit:hover{background:var(--sb-surface-2)}
      .net-hit-title{border:0;background:none;color:var(--sb-link);font:inherit;font-weight:600;text-align:left;padding:0 2px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;max-width:100%}
      .net-hit-title:hover{filter:brightness(1.1)}
      .net-group{border-left:3px solid var(--sb-border);padding:2px 0 2px 8px;margin:8px 0}
      .net-group-title{font-size:var(--sb-fs-meta);font-weight:600;color:var(--sb-text-2);margin:0 0 2px;overflow-wrap:anywhere}
      .net-svg{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
      .net-svg .e-contains{stroke:var(--sb-border);stroke-width:1}
      .net-svg .e-evidence{stroke:var(--sb-text-2);stroke-width:1.4}
      .net-svg .e-refs{stroke:var(--sb-muted);stroke-width:1}
      .net-svg .e-inferred{stroke:var(--sb-role-case);stroke-width:1.4;stroke-dasharray:4 3}
      .net-svg .e-personal{stroke:var(--sb-role-project);stroke-width:1.4;stroke-dasharray:1 3}
      .net-svg .e-same_question{stroke:var(--sb-muted);stroke-width:1;stroke-dasharray:2 2}
      .net-graphcols{display:none;position:relative;width:max-content;max-width:100%;overflow-x:auto;padding:6px 0 10px}
      .net-graphcols-inner{position:relative}
      .net-gcol{width:200px;flex:none;padding:0 8px;box-sizing:border-box}
      .net-gcolhead{font-size:var(--sb-fs-meta);font-weight:600;color:var(--sb-muted);height:24px;line-height:24px}
      .net-gslot{height:42px;display:flex;align-items:center;min-width:0}
      .net-gnode{display:flex;align-items:center;gap:4px;width:100%;min-width:0;height:34px;box-sizing:border-box;padding:0 6px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-meta);cursor:pointer;text-align:left}
      .net-gnode:hover{border-color:var(--sb-text-2)}
      .net-gnode[aria-current="location"]{border-color:var(--sb-text-2);background:var(--sb-surface-2);font-weight:600}
      .net-gnode .glyph{flex:none;font-size:var(--sb-fs-meta);line-height:1}
      .net-gnode .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1 1 auto}
      .net-gnode-unresolved{border-style:dashed;opacity:.85}
      .net-graphlist{display:block}
      .net-glist-row{display:flex;align-items:center;gap:5px;padding:2px 0 2px 10px;min-width:0}
      .net-glist-edge{font-size:var(--sb-fs-meta);color:var(--sb-muted);padding:0 0 2px 20px;overflow-wrap:anywhere}
      .net-edge{display:flex;flex-direction:column;gap:2px;padding:4px 6px;border-bottom:1px dashed var(--sb-border-soft);font-size:var(--sb-fs-meta);min-width:0}
      .net-edge:last-child{border-bottom:0}
      .net-edge-line{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}
      .net-overlayform{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:6px}
      .net-overlayform label{display:flex;flex-direction:column;gap:2px;font-size:var(--sb-fs-meta);color:var(--sb-muted);min-width:0}
      .net-overlayform label>*{max-width:100%;min-width:0}
      .net-overlayform .net-select,.net-overlayform .net-input{width:100%;box-sizing:border-box}
      .net-kpis{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}
      .net-kpi{display:flex;flex-direction:column;min-width:64px;padding:5px 8px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface)}
      .net-kpi .k{font-size:var(--sb-fs-meta);color:var(--sb-muted)}
      .net-kpi .v{font-size:var(--sb-fs-title);font-weight:600;font-variant-numeric:tabular-nums}
      .net-kpi[aria-pressed="true"]{border-color:var(--sb-text-2);background:var(--sb-surface-2)}
      .net-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
      .net-skiplink{position:absolute;left:-9999px;top:auto}
      .net-skiplink:focus{left:8px;top:8px;z-index:10;background:var(--sb-surface);color:var(--sb-text);padding:4px 8px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm)}
      @container (min-width: 760px){
        .net-projcols{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:var(--sb-gap);align-items:start}
      }
      @container (min-width: 860px){
        .net-two{display:grid;grid-template-columns:280px minmax(0,1fr);gap:var(--sb-gap);align-items:start}
      }
      @container (min-width: 640px){
        .net-graphcols{display:block}
        .net-graphlist{display:none}
      }
      @container (max-width: 320px){
        .net-count,.net-roleword{display:none}
      }
      @media (prefers-reduced-motion: no-preference){
        .net-tab,.net-btn,.net-row,.net-chip,.net-gnode{transition:background .12s ease,border-color .12s ease}
      }
      @media (prefers-reduced-motion: reduce){
        .net-app *{transition:none!important;animation:none!important}
      }
    `

    // ── 通用小组件 ──────────────────────────────────────────────────
    function RoleTag({ kind, t }) {
      const k = kind === 'project' || kind === 'case' || kind === 'theory' ? kind : null
      const label = k ? t(`role.${k}`) : t('common.unknown')
      return h('span', { className: `net-tag${k ? ` net-tag-${k}` : ''}` }, k ? h('span', { className: `net-dot net-dot-${k}`, 'aria-hidden': 'true' }) : null, label)
    }
    function TrustTag({ tier, t, stale, by, at }) {
      if (!tier) return null
      const cls = tier === 'human-reviewed' ? 'net-tag-ok' : tier === 'machine-confirmed' ? 'net-tag-theory' : 'net-tag-muted'
      const hint = stale ? t('case.detail.trustStale', { by: by || '?', at: at || '?' }) : t('case.detail.trust')
      return h('span', { className: `net-tag ${cls}`, title: hint }, trustText(t, tier))
    }
    function RoleChip({ role, t }) {
      if (!role) return null
      return h('span', { className: `net-tag${role === 'decisive' ? ' net-tag-project' : ''}` }, roleLabel(t, role))
    }
    function VerTag({ state, t }) {
      if (!state) return null
      const cls = state === 'current' ? 'net-tag-ok' : state === 'stale' ? 'net-tag-warn' : state === 'unpinned' ? 'net-tag-muted' : 'net-tag-danger'
      return h('span', { className: `net-tag ${cls}` }, verText(t, state))
    }
    function Loading({ t, label }) {
      return h('div', { className: 'net-loading', role: 'status', 'aria-busy': 'true' }, label || t('state.loading'))
    }
    function ErrorState({ t, message, onRetry, scope }) {
      return h(
        'div',
        { className: 'net-alert', role: 'alert' },
        h('div', null, t('state.error', { message: message || t('common.unknown') })),
        scope ? h('div', { className: 'net-muted' }, t('state.errorScope', { scope })) : null,
        onRetry ? h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onRetry }, t('common.retry'))) : null,
      )
    }
    function EmptyState({ t, title, hint, children }) {
      return h(
        'div',
        { className: 'net-empty' },
        title ? h('p', { className: 'net-h3' }, title) : null,
        hint ? h('p', { className: 'net-muted' }, hint) : null,
        children || null,
      )
    }
    function CopyBtn({ text, t, label }) {
      const [done, setDone] = React.useState(false)
      const onCopy = async () => {
        const ok = await copyText(text)
        if (ok) {
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        }
      }
      return h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: onCopy }, done ? t('nav.copied') : label || t('nav.copy'))
    }
    // 锚点片段：就地展开一条（/okf/net/anchor）。一次只展开一条由父级控制 ref。
    function AnchorInline({ api, anchorRef, t }) {
      const [s, reload] = useNet(() => api.anchor(anchorRef), [api, anchorRef])
      if (s.status === 'loading' && !s.data) return h('div', { className: 'net-muted', role: 'status' }, t('state.loading'))
      if (s.status === 'error' && !s.data) return h(ErrorState, { t, message: s.error, onRetry: reload, scope: 'anchor' })
      const a = s.data && s.data.anchor
      if (!a) return null
      return h(
        'div',
        { className: 'net-card net-card-quiet' },
        h(
          'div',
          { className: 'net-rowline' },
          h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
          h('span', { className: 'net-mono net-grow' }, a.at || ''),
          a.inferred ? h('span', { className: 'net-tag net-tag-warn' }, t('anchor.inferred')) : null,
          a.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('common.unresolved')) : null,
          a.fragment_ok === false ? h('span', { className: 'net-tag net-tag-warn' }, t('common.fragmentMissing')) : null,
        ),
        a.note ? h('div', { className: 'net-muted-block' }, a.note) : null,
        a.issue ? h('div', { className: 'net-degrade' }, `${t('anchor.issue')}：${a.issue}${a.issue_message ? ' · ' + a.issue_message : ''}`) : null,
        a.slice && a.slice.text
          ? h(
              'div',
              null,
              h(
                'div',
                { className: 'net-muted' },
                `${t('anchor.slice')}：${a.slice.from_line != null ? `L${a.slice.from_line}${a.slice.to_line && a.slice.to_line !== a.slice.from_line ? '-L' + a.slice.to_line : ''} · ` : ''}${a.slice.language || ''}${a.slice.truncated ? ' · ' + t('common.truncated', { n: a.slice.max_chars }) : ''}`,
              ),
              h('pre', { className: 'net-pre' }, a.slice.text),
            )
          : h('div', { className: 'net-muted-block' }, a.source && a.source.kind === 'url' ? t('anchor.url') : t('anchor.noSlice')),
        a.implements && a.implements.length
          ? h(
              'div',
              { className: 'net-muted-block' },
              `${t('project.methods.implements')}：`,
              a.implements.map((im) =>
                h('span', { key: im.ref, className: 'net-rowline' }, h('span', { className: `net-tag ${im.resolved === false ? 'net-tag-danger' : 'net-tag-ok'}` }, im.resolved === false ? t('common.unresolved') : '✓'), h('span', { className: 'net-mono' }, shortId(im.ref.split('#')[0]))),
              ),
            )
          : null,
      )
    }
    // 只读展示一个对象；kind 决定色条 + 名称（颜色不单独表意）。
    function KindTag({ kind, t }) {
      const k = kind === 'project' || kind === 'case' || kind === 'theory' ? kind : null
      if (!k) return null
      return h('span', { className: `net-tag net-tag-${k}` }, t(`kind.${k}`))
    }

    // ── 壳 ──────────────────────────────────────────────────────────
    function NetApp({ sessionId, layout, t: tProp }) {
      ensureTokens()
      ensureCss()
      const t = useT(tProp)
      const full = layout === 'full'
      const [epoch, setEpoch] = React.useState(0)
      const [projectChoice, setProjectChoice] = React.useState(() => readSessionProject(sessionId))
      const [view, setView] = React.useState('project')
      const [visited, setVisited] = React.useState({ project: true })
      const [caseRef, setCaseRef] = React.useState(null)
      const [caseFrom, setCaseFrom] = React.useState('cases')
      const [theoryRef, setTheoryRef] = React.useState(null)
      const [theoryFrom, setTheoryFrom] = React.useState('theory')
      const [graphReq, setGraphReq] = React.useState(null)
      const [searchReq, setSearchReq] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [focusTarget, setFocusTarget] = React.useState(null)
      const api = React.useMemo(() => makeNetApi(sessionId ?? '', () => projectChoice), [sessionId, projectChoice])
      const [st, reloadSt] = useNet(() => api.state(), [api, epoch])

      const refresh = () => setEpoch((n) => n + 1)
      const showNotice = (text) => {
        setNotice(text || null)
        if (text) {
          setTimeout(() => setNotice((cur) => (cur === text ? null : cur)), 5000)
        }
      }
      React.useEffect(() => {
        if (!notice) return undefined
        const timer = setTimeout(() => setNotice((cur) => (cur === notice ? null : cur)), 5000)
        return () => clearTimeout(timer)
      }, [notice])
      React.useEffect(() => {
        if (!focusTarget) return
        try {
          const el = document.getElementById(focusTarget)
          if (el && el.focus) el.focus({ preventScroll: false })
        } catch {
          /* focus 失败不影响可用 */
        }
        setFocusTarget(null)
      }, [focusTarget, view, caseRef, theoryRef])

      const data = st.data
      const current = data && data.current ? data.current : null
      const currentPid = current ? current.project_id : ''
      const resolution = (data && data.resolution) || { source: 'none', stale: false, reason: null }
      const stale = data && data.stale ? data.stale : null
      const libraries = (data && data.library && data.library.libraries) || []
      const curLibId = (data && data.library && data.library.id) || ''
      const counts = (data && data.counts) || { projects: 0, cases: 0, theories: 0 }
      const pageKey = `${currentPid || 'none'}|${epoch}|${projectChoice || ''}`

      const goPage = (id) => {
        setVisited((v) => ({ ...v, [id]: true }))
        setView(id)
        setFocusTarget('net-page-title-' + id)
      }
      const chooseProject = (pid) => {
        writeSessionProject(sessionId, pid)
        if (pid) writeLastProject(pid)
        setProjectChoice(pid || '')
        setView('project')
        setVisited({ project: true })
        setCaseRef(null)
        setTheoryRef(null)
        setGraphReq(null)
        setSearchReq(null)
        setFocusTarget('net-project-title')
      }
      const clearProject = () => {
        writeSessionProject(sessionId, '')
        setProjectChoice('')
        setView('project')
        setVisited({ project: true })
        setCaseRef(null)
        setTheoryRef(null)
        setGraphReq(null)
        setSearchReq(null)
        setFocusTarget('net-project-title')
      }
      const switchLib = (id) => {
        ACTIVE_LIB = id
        try {
          safeStorage('localStorage')?.setItem(ACTIVE_LIB_KEY, JSON.stringify(id))
        } catch {
          /* 隐私模式下存不了：本次会话内仍生效 */
        }
        setEpoch((n) => n + 1)
        setCaseRef(null)
        setTheoryRef(null)
        setGraphReq(null)
        setSearchReq(null)
        setVisited({ project: true })
        setView('project')
        setFocusTarget('net-page-title-project')
      }
      const openCase = (ref, from) => {
        const base = String(ref ?? '').replace(/#a\d+$/, '')
        setCaseRef(base)
        setCaseFrom(from || 'cases')
        setVisited((v) => ({ ...v, cases: true }))
        setView('cases')
        setFocusTarget('net-case-detail-title')
      }
      const closeCase = () => {
        const from = caseFrom
        setCaseRef(null)
        if (from === 'search') {
          setView('search')
          setFocusTarget('net-page-title-search')
        } else if (from === 'graph') {
          setView('graph')
          setFocusTarget('net-page-title-graph')
        } else if (from === 'theory') {
          setView('theory')
          setFocusTarget('net-theory-detail-title')
        } else if (from === 'project') {
          setView('project')
          setFocusTarget('net-project-title')
        } else {
          setView('cases')
          setFocusTarget('net-case-list-title')
        }
      }
      const openTheory = (ref, from) => {
        setTheoryRef(ref)
        setTheoryFrom(from || 'theory')
        setVisited((v) => ({ ...v, theory: true }))
        setView('theory')
        setFocusTarget('net-theory-detail-title')
      }
      const closeTheory = () => {
        const from = theoryFrom
        setTheoryRef(null)
        if (from === 'search') {
          setView('search')
          setFocusTarget('net-page-title-search')
        } else if (from === 'graph') {
          setView('graph')
          setFocusTarget('net-page-title-graph')
        } else if (from === 'cases') {
          setView('cases')
          setFocusTarget('net-case-detail-title')
        } else if (from === 'project') {
          setView('project')
          setFocusTarget('net-project-title')
        } else {
          setView('theory')
          setFocusTarget('net-theory-list-title')
        }
      }
      const openSearch = (req) => {
        setSearchReq({ id: Date.now(), q: '', scope: 'all', filters: {}, ...req })
        setVisited((v) => ({ ...v, search: true }))
        setView('search')
        setFocusTarget('net-page-title-search')
      }
      const openGraph = (root) => {
        setGraphReq({ id: Date.now(), root: root || '' })
        setVisited((v) => ({ ...v, graph: true }))
        setView('graph')
        setFocusTarget('net-page-title-graph')
      }
      const goto = (id) => {
        if (id === 'project' && currentPid) setVisited((v) => ({ ...v, project: true }))
        goPage(id)
      }

      // roving tablist：←/→/Home/End
      const onTabKey = (e) => {
        const ids = PAGES.map((p) => p.id)
        const i = ids.indexOf(view)
        let next = null
        if (e.key === 'ArrowRight') next = ids[(i + 1) % ids.length]
        else if (e.key === 'ArrowLeft') next = ids[(i + ids.length - 1) % ids.length]
        else if (e.key === 'Home') next = ids[0]
        else if (e.key === 'End') next = ids[ids.length - 1]
        if (!next) return
        e.preventDefault()
        goPage(next)
        try {
          const el = document.getElementById('net-tab-' + next)
          if (el && el.focus) el.focus()
        } catch {
          /* ignore */
        }
      }
      // Esc：从详情回列表/关详情；输入框内先清输入（由输入框自己拦）
      const onRootKeyDown = (e) => {
        if (e.key !== 'Escape') return
        const tag = e.target && e.target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
        if (view === 'cases' && caseRef) {
          e.preventDefault()
          closeCase()
        } else if (view === 'theory' && theoryRef) {
          e.preventDefault()
          closeTheory()
        }
      }

      const tabCount = (id) => (id === 'project' ? counts.projects : id === 'cases' ? counts.cases : id === 'theory' ? counts.theories : null)
      const tablist = h(
        'div',
        { className: 'net-tablist', role: 'tablist', 'aria-label': t('nav.title'), onKeyDown: onTabKey },
        PAGES.map((p) => {
          const n = tabCount(p.id)
          const selected = view === p.id
          return h(
            'button',
            {
              key: p.id,
              id: 'net-tab-' + p.id,
              type: 'button',
              role: 'tab',
              className: 'net-tab',
              'aria-selected': selected ? 'true' : 'false',
              'aria-controls': 'net-panel-' + p.id,
              tabIndex: selected ? 0 : -1,
              onClick: () => goPage(p.id),
            },
            p.role ? h('span', { className: `net-bar net-bar-${p.role}`, 'aria-hidden': 'true' }) : null,
            h('span', null, t(p.labelKey)),
            n != null && ['project', 'cases', 'theory'].includes(p.id) ? h('span', { className: 'net-count', 'aria-hidden': 'true' }, String(n)) : null,
            p.roleKey ? h('span', { className: 'net-roleword' }, t(p.roleKey)) : null,
          )
        }),
      )

      const projectSelect = current
        ? h(
            'select',
            {
              className: 'net-select',
              'aria-label': t('nav.switchProject'),
              value: currentPid,
              onChange: (e) => chooseProject(e.currentTarget.value),
            },
            (data.projects || []).map((p) =>
              h('option', { key: p.project_id, value: p.project_id, disabled: p.reachable === false }, `${p.name || shortId(p.project_id)}${p.reachable === false ? ' · ' + t('project.picker.rootMissing') : ''}`),
            ),
          )
        : null
      const binding = data && data.binding ? data.binding : null
      const explicitDifferent = resolution.source === 'explicit' && binding && currentPid && binding.project_id !== currentPid
      const staleLine = resolution.stale
        ? h(
            'div',
            { className: 'net-degrade', role: 'status' },
            h('div', null, `${t('nav.stale')}：${verReason(t, resolution.reason)}`),
            h(
              'div',
              { className: 'net-actions' },
              binding
                ? h('button', { type: 'button', className: 'net-btn', onClick: () => { clearProject() } }, t('nav.useBinding'))
                : null,
              explicitDifferent && binding ? h('button', { type: 'button', className: 'net-btn', onClick: () => clearProject() }, t('nav.useBinding')) : null,
              projectChoice ? h('button', { type: 'button', className: 'net-btn', onClick: () => chooseProject(currentPid || '') }, t('nav.reselect')) : null,
            ),
          )
        : null
      const explicitLine = explicitDifferent && resolution.source === 'explicit'
        ? h(
            'div',
            { className: 'net-degrade', role: 'status' },
            t('nav.explicitHint', { bound: shortId(binding.project_id), shown: shortId(currentPid) }),
            ' ',
            h('button', { type: 'button', className: 'net-btn', onClick: clearProject }, t('nav.useBinding')),
          )
        : null

      const header = h(
        'div',
        { className: 'net-head' },
        h(
          'div',
          { className: 'net-headrow' },
          h('h1', { className: 'net-h1' }, t('nav.title')),
          h('span', { className: 'net-grow' }),
          libraries.length > 1
            ? h(
                'select',
                { className: 'net-select', 'aria-label': t('nav.library'), value: curLibId, onChange: (e) => switchLib(e.currentTarget.value) },
                libraries.map((l) => h('option', { key: l.id, value: l.id }, l.name || l.id)),
              )
            : null,
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: refresh, title: t('nav.refresh') }, t('nav.refresh')),
        ),
        tablist,
        h('p', { className: 'net-legend' }, t('nav.legend')),
        h(
          'div',
          { className: 'net-projrow' },
          current
            ? h(
                React.Fragment,
                null,
                h('span', { className: 'net-dot net-dot-project', 'aria-hidden': 'true' }),
                h('span', { className: 'net-text2' }, `${t('nav.currentProject')}：${current.name || shortId(currentPid)} · ${shortId(currentPid)}`),
                projectSelect,
                resolution.source === 'session' ? h('span', { className: 'net-muted' }, t('project.picker.current')) : null,
              )
            : h('span', { className: 'net-muted' }, `${t('nav.noProject')} · ${t('nav.chooseProject')}`),
        ),
        staleLine,
        explicitLine,
      )

      const noticeBar = notice
        ? h(
            'div',
            { className: 'net-notice', role: 'status' },
            h('span', { className: 'net-grow' }, notice),
            h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => setNotice(null) }, t('common.clear')),
          )
        : null

      const pageProps = { api, state: data, t, full, onGoto: goto, onOpenSearch: openSearch, onOpenGraph: openGraph, onNotice: showNotice, onOpenCase: openCase, onOpenTheory: openTheory }
      const pages = PAGES.map((p) => {
        if (!visited[p.id]) return null
        let body = null
        if (p.id === 'project') {
          body = h(ProjectPage, {
            ...pageProps,
            resolution,
            current,
            stale,
            projects: (data && data.projects) || [],
            binding,
            projectChoice,
            onSelectProject: chooseProject,
            onClearProject: clearProject,
            onOpenCase: openCase,
            onOpenTheory: openTheory,
            onOpenSearch: openSearch,
          })
        } else if (p.id === 'cases') {
          body = h(CasesPage, { ...pageProps, caseRef, caseFrom, setCaseRef, onOpenCase: openCase, onCloseCase: closeCase, onOpenTheory: openTheory })
        } else if (p.id === 'theory') {
          body = h(TheoryPage, { ...pageProps, theoryRef, theoryFrom, onOpenTheory: openTheory, onCloseTheory: closeTheory, onOpenCase: openCase })
        } else if (p.id === 'search') {
          body = h(SearchPage, { ...pageProps, request: searchReq, onOpenCase: openCase, onOpenTheory: openTheory })
        } else if (p.id === 'graph') {
          body = h(GraphPage, { ...pageProps, state: data, graphReq, onOpenCase: openCase, onOpenTheory: openTheory })
        }
        return h(
          'div',
          { key: p.id, id: 'net-panel-' + p.id, role: 'tabpanel', 'aria-labelledby': 'net-tab-' + p.id, hidden: view !== p.id, className: 'net-page' },
          body,
        )
      })

      return h(
        'div',
        { className: `net-app${full ? ' net-full' : ''}`, 'data-layout': layout || 'panel', onKeyDown: onRootKeyDown, 'data-page-key': pageKey },
        h('a', { className: 'net-skiplink', href: '#net-content' }, t('nav.title')),
        h('div', { className: 'net-wrap' }, header, noticeBar, st.status === 'error' && !data ? h(ErrorState, { t, message: st.error, onRetry: reloadSt, scope: '/okf/net/state' }) : null, st.status === 'loading' && !data ? h(Loading, { t }) : null, h('div', { id: 'net-content', key: pageKey }, pages)),
      )
    }

    // ── 项目页 ──────────────────────────────────────────────────────
    function Picker({ t, projects, resolution, stale, binding, onSelectProject, onClearProject, onGoto }) {
      const last = readLastProject()
      const rows = projects || []
      const reason = stale ? stale.reason : resolution.reason
      return h(
        'div',
        { className: 'net-picker' },
        h('h2', { className: 'net-h2', id: 'net-project-title', tabIndex: -1 }, t('project.picker.title')),
        stale
          ? h(
              'div',
              { className: 'net-degrade', role: 'alert' },
              `${t('nav.stale')}：${verReason(t, reason)}`,
              ' ',
              binding ? h('button', { type: 'button', className: 'net-btn', onClick: onClearProject }, t('nav.useBinding')) : null,
            )
          : null,
        rows.length
          ? rows.map((p) => {
              const isCurrent = Boolean(p.current) && !stale
              return h(
                'button',
                {
                  key: p.project_id,
                  type: 'button',
                  className: 'net-picker-row',
                  disabled: p.reachable === false,
                  'aria-current': isCurrent ? 'true' : undefined,
                  onClick: () => onSelectProject(p.project_id),
                },
                h(
                  'span',
                  { className: 'net-rowline' },
                  h('span', { className: 'net-dot net-dot-project', 'aria-hidden': 'true' }),
                  h('span', { className: 'net-h3' }, p.name || shortId(p.project_id)),
                  h('span', { className: 'net-mono net-muted' }, shortId(p.project_id)),
                  isCurrent ? h('span', { className: 'net-tag net-tag-project' }, t('project.picker.current')) : null,
                  p.reachable === false ? h('span', { className: 'net-tag net-tag-danger' }, t('project.picker.rootMissing')) : null,
                  p.project_id === last ? h('span', { className: 'net-tag net-tag-muted' }, t('project.picker.lastUsed')) : null,
                ),
                h('span', { className: 'net-mono net-muted' }, shortPath(p.root || (p.roots && p.roots[0]) || '')),
                h(
                  'span',
                  { className: 'net-rowline net-muted' },
                  p.last_used_at ? `${t('project.picker.lastUsed')}：${String(p.last_used_at).slice(0, 16).replace('T', ' ')}` : t('common.notRecorded'),
                  p.issue_count ? h('span', null, ` · ${t('project.picker.issues', { fail: p.issue_count.fail || 0, warn: p.issue_count.warn || 0 })}`) : null,
                  p.concept_count != null ? h('span', null, ` · ${p.concept_count} ${t('theory.index.concepts', { n: '' }).trim()}`) : null,
                ),
              )
            })
          : h(EmptyState, { t, title: t('project.picker.empty'), hint: t('project.picker.initHint') }),
        h(
          'div',
          { className: 'net-actions' },
          h('span', { className: 'net-muted' }, t('project.picker.initHint')),
          h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('cases') }, t('page.cases')),
          h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('theory') }, t('page.theory')),
          h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('search') }, t('page.search')),
        ),
      )
    }

    function AgentAsk({ t, project, decisions, onNotice }) {
      const [busy, setBusy] = React.useState(false)
      const [show, setShow] = React.useState(false)
      const keys = (decisions || [])
        .map((d) => d.question_key)
        .filter(Boolean)
      const prompt = t('project.askPrompt', { pid: project.project_id, root: project.root, keys: keys.length ? keys.join(', ') : t('common.notRecorded') })
      const onClick = async () => {
        if (busy) return
        setBusy(true)
        try {
          const ok = await copyText(prompt)
          onNotice(ok ? t('project.askCopied') : t('nav.copyFailed'))
          if (!ok) setShow(true)
        } finally {
          setBusy(false)
        }
      }
      return h(
        'div',
        { className: 'net-ask' },
        h(
          'div',
          { className: 'net-rowline' },
          h('button', { type: 'button', className: 'net-btn net-btn-primary', onClick, disabled: busy, title: t('project.askAgent') }, t('project.askAgent')),
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': show ? 'true' : 'false', onClick: () => setShow((x) => !x) }, show ? t('common.less') : t('project.askShow')),
        ),
        show
          ? h(
              'div',
              { className: 'net-ask-fallback' },
              h('div', { className: 'net-muted' }, t('project.askManual')),
              h('textarea', { readOnly: true, rows: 7, value: prompt, 'aria-label': t('project.askAgent'), onFocus: (e) => e.target.select() }),
            )
          : null,
      )
    }

    function DecisionCard({ d, lp, api, t, expanded, onToggle, onOpenCase, onOpenTheory, onOpenAnchor, openAnchor }) {
      const f = d.flags || {}
      const [anchorOpen, setAnchorOpen] = React.useState(null)
      const toggleAnchor = (ref) => setAnchorOpen((cur) => (cur === ref ? null : ref))
      const openTarget = (inf) => {
        if (inf.target_kind === 'case') onOpenCase(inf.node, 'project')
        else if (inf.target_kind === 'theory') onOpenTheory(inf.node, 'project')
      }
      const infList = d.influences.length
        ? h(
            'div',
            { className: 'net-card net-card-quiet' },
            h('div', { className: 'net-muted' }, `${t('project.decisions.influences')}（${d.influences.length}）`),
            d.influences.map((inf, i) => {
              const isAnchor = /#a\d+$/.test(inf.node)
              const missingDecisive = inf.role === 'decisive' && (!inf.counterfactual || !inf.evidence)
              return h(
                'div',
                { key: `${inf.node}:${inf.role}:${i}`, className: 'net-edge' },
                h(
                  'div',
                  { className: 'net-edge-line' },
                  inf.target_kind ? h(KindTag, { kind: inf.target_kind, t }) : null,
                  h('button', { type: 'button', className: 'net-hit-title', onClick: () => openTarget(inf) }, inf.title || shortId(inf.node)),
                  h(RoleChip, { role: inf.role, t }),
                  inf.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('ver.missing')) : h(VerTag, { state: inf.version_state, t }),
                  isAnchor
                    ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': anchorOpen === inf.node ? 'true' : 'false', onClick: () => toggleAnchor(inf.node) }, anchorOpen === inf.node ? t('common.less') : t('project.decisions.viewAnchor'))
                    : null,
                ),
                h('div', { className: 'net-mono net-muted' }, `${shortId(inf.node.split('#')[0])}${isAnchor ? '#' + inf.node.split('#')[1] : ''}`),
                inf.effect ? h('div', { className: 'net-text2' }, `${t('project.decisions.effect')}：${inf.effect}`) : null,
                inf.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：“${inf.evidence}”`) : null,
                inf.counterfactual ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.counterfactual')}：${inf.counterfactual}`) : null,
                missingDecisive ? h('div', { className: 'net-tag net-tag-warn' }, t('project.decisions.missingCounterfactual')) : null,
                anchorOpen === inf.node && isAnchor ? h(AnchorInline, { api, anchorRef: inf.node, t }) : null,
              )
            }),
          )
        : h('div', { className: 'net-muted-block' }, t('project.decisions.noInfluence'))

      const altList = d.alternatives && d.alternatives.length
        ? h(
            'div',
            null,
            h('div', { className: 'net-muted' }, t('project.decisions.alternatives')),
            d.alternatives.map((alt, i) =>
              h(
                'div',
                { key: i, className: 'net-card net-card-quiet' },
                h('div', { className: 'net-text2' }, alt.option || t('common.notRecorded')),
                alt.rejected_because ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.rejectedBecause')}：${alt.rejected_because}`) : null,
                alt.when_better ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.whenBetter')}：${alt.when_better}`) : null,
                alt.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.alternativeEvidence')}：${alt.evidence}`) : null,
              ),
            ),
          )
        : h('div', { className: 'net-muted-block' }, t('project.decisions.noAlternatives'))

      const outcomeBlock =
        !d.outcome && !d.review
          ? h('div', { className: 'net-muted-block' }, t('project.decisions.noOutcome'))
          : h(
              'div',
              null,
              h('div', { className: 'net-muted' }, t('project.decisions.outcome')),
              d.outcome
                ? h(
                    'div',
                    null,
                    h('div', null, `${t('project.decisions.observed')}：${d.outcome.observed || t('common.notRecorded')}`),
                    d.outcome.numbers ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.numbers')}：${d.outcome.numbers}`) : null,
                    d.outcome.at ? h('div', { className: 'net-muted-block' }, `${t('common.time')}：${String(d.outcome.at).slice(0, 16).replace('T', ' ')}`) : null,
                  )
                : h('div', { className: 'net-muted-block' }, t('common.notRecorded')),
              d.review
                ? h(
                    'div',
                    null,
                    h('div', null, `${t('project.decisions.verdict')}：${d.review.verdict || t('common.notRecorded')}`),
                    d.review.when_other_better ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.whenOtherBetter')}：${d.review.when_other_better}`) : null,
                    d.review.note ? h('div', { className: 'net-muted-block' }, d.review.note) : null,
                  )
                : null,
            )

      return h(
        'article',
        { className: 'net-card' },
        h(
          'div',
          { className: 'net-rowline' },
          h('h3', { className: 'net-h3 net-grow' }, d.title || t('common.notRecorded')),
          d.question_key ? h('span', { className: 'net-tag net-tag-muted net-mono' }, d.question_key) : h('span', { className: 'net-tag net-tag-muted' }, t('common.notRecorded')),
          d.status ? h('span', { className: 'net-tag net-tag-muted' }, d.status) : null,
          !f.outcome || !f.review ? h('span', { className: 'net-tag net-tag-warn' }, t('common.notReviewed')) : null,
        ),
        h(
          'dl',
          { className: 'net-field' },
          h('dt', null, t('project.decisions.choice')),
          h('dd', null, d.choice || h('span', { className: 'net-muted' }, t('common.notRecorded'))),
          h('dt', null, t('project.decisions.why')),
          h('dd', null, d.why || h('span', { className: 'net-muted' }, t('common.notRecorded'))),
          h('dt', null, t('project.decisions.when')),
          h('dd', null, d.decided_at ? String(d.decided_at).slice(0, 16).replace('T', ' ') : h('span', { className: 'net-muted' }, t('common.notRecorded'))),
        ),
        !d.decided_at ? h('div', { className: 'net-muted-block' }, t('project.decisions.noDecidedAt')) : null,
        infList,
        altList,
        outcomeBlock,
        h(
          'div',
          { className: 'net-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'net-btn net-btn-quiet',
              'aria-expanded': expanded ? 'true' : 'false',
              'aria-controls': 'net-dec-more-' + encodeURIComponent(d.ref),
              onClick: onToggle,
            },
            expanded ? t('common.less') : t('project.decisions.more'),
          ),
        ),
        expanded
          ? h(
              'div',
              { id: 'net-dec-more-' + encodeURIComponent(d.ref) },
              d.options && d.options.length
                ? h(
                    'div',
                    null,
                    h('div', { className: 'net-muted' }, t('project.decisions.options')),
                    h(
                      'ul',
                      { className: 'net-list' },
                      d.options.map((o, i) => h('li', { key: i, className: o === d.choice ? 'net-text2' : '' }, o === d.choice ? `✓ ${o}` : o)),
                    ),
                  )
                : null,
              d.cites && d.cites.length
                ? h(
                    'div',
                    null,
                    h('div', { className: 'net-muted' }, t('project.decisions.cites')),
                    h(
                      'ul',
                      { className: 'net-list' },
                      d.cites.map((c, i) =>
                        h(
                          'li',
                          { key: i },
                          h('span', { className: `net-tag ${c.resolved === false ? 'net-tag-danger' : 'net-tag-muted'}` }, c.resolved === false ? t('common.unresolved') : t('case.detail.via')),
                          ' ',
                          h('span', { className: 'net-mono' }, c.ref),
                          c.title ? ` · ${c.title}` : '',
                        ),
                      ),
                    ),
                  )
                : null,
              d.anchors && d.anchors.length
                ? h(
                    'div',
                    null,
                    h('div', { className: 'net-muted' }, t('project.decisions.anchors')),
                    h(
                      'ul',
                      { className: 'net-list' },
                      d.anchors.map((a) =>
                        h(
                          'li',
                          { key: a.ref },
                          h('span', { className: 'net-mono' }, a.at || ''),
                          ' ',
                          h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
                          a.resolved === false ? h('span', { className: 'net-tag net-tag-warn' }, t('common.fragmentMissing')) : null,
                        ),
                      ),
                    ),
                  )
                : null,
            )
          : null,
      )
    }

    function MethodsList({ lp, api, t }) {
      const groups = {}
      for (const m of lp.methods || []) {
        for (const a of m.anchors || []) {
          const k = a.kind || 'other'
          if (!groups[k]) groups[k] = []
          groups[k].push({ m, a })
        }
      }
      const order = ['method', 'function', 'algorithm', 'tool', 'snippet', 'prompt', 'format', 'spec', 'other']
      const kinds = Object.keys(groups).sort((a, b) => {
        const ia = order.indexOf(a)
        const ib = order.indexOf(b)
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
      })
      if (!kinds.length) return h(EmptyState, { t, title: t('project.methods.noAnchors'), hint: t('project.methods.hint') })
      return h(
        'div',
        null,
        kinds.map((k) =>
          h(
            'div',
            { key: k, className: 'net-card net-card-quiet' },
            h('div', { className: 'net-muted' }, `${anchorKindLabel(t, k)}（${groups[k].length}）`),
            groups[k].map(({ m, a }) => h(MethodRow, { key: a.ref + ':' + m.concept, m, a, api, t })),
          ),
        ),
      )
    }
    function MethodRow({ m, a, api, t }) {
      const [open, setOpen] = React.useState(false)
      return h(
        'div',
        { className: 'net-edge' },
        h(
          'div',
          { className: 'net-edge-line' },
          h('span', { className: 'net-mono net-grow' }, a.at || ''),
          h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
          a.resolved === false ? h('span', { className: 'net-tag net-tag-warn' }, t('common.fragmentMissing')) : null,
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': open ? 'true' : 'false', onClick: () => setOpen((x) => !x) }, open ? t('common.less') : t('project.methods.viewSlice')),
        ),
        a.note ? h('div', { className: 'net-text2' }, a.note) : null,
        h('div', { className: 'net-muted' }, `${m.title} · ${m.type}`),
        a.implements && a.implements.length
          ? h(
              'div',
              { className: 'net-muted-block' },
              `${t('project.methods.implements')}：`,
              a.implements.map((im) => h('span', { key: im.ref, className: 'net-tag ' + (im.resolved === false ? 'net-tag-danger' : 'net-tag-case') }, `${im.title || shortId(im.ref)}${im.resolved === false ? ' · ' + t('common.unresolved') : ''}`)),
            )
          : null,
        open ? h(AnchorInline, { api, anchorRef: a.ref, t }) : null,
      )
    }

    function EvidenceSection({ p, t, api, onOpenCase, onOpenTheory }) {
      const [tab, setTab] = React.useState('adopted')
      const adopted = (p.adoption && p.adoption.rows) || []
      const cons = p.consultation || { byRef: {}, byKind: { open: 0, search: 0, find: 0 }, bySource: {}, total: 0 }
      const basisTheory = (p.basis && p.basis.theory) || []
      const basisCases = (p.basis && p.basis.cases) || []
      const tabBtn = (id, label) =>
        h(
          'button',
          {
            key: id,
            type: 'button',
            role: 'tab',
            id: 'net-ev-tab-' + id,
            className: 'net-tab',
            'aria-selected': tab === id ? 'true' : 'false',
            'aria-controls': 'net-ev-panel-' + id,
            tabIndex: tab === id ? 0 : -1,
            onClick: () => setTab(id),
          },
          label,
        )
      const adoptedPanel = h(
        'div',
        { id: 'net-ev-panel-adopted', role: 'tabpanel', 'aria-labelledby': 'net-ev-tab-adopted', hidden: tab !== 'adopted' },
        adopted.length
          ? adopted.map((row) =>
              h(
                'div',
                { key: row.ref, className: 'net-edge' },
                h(
                  'div',
                  { className: 'net-edge-line' },
                  row.kind ? h(KindTag, { kind: row.kind, t }) : null,
                  h('span', { className: 'net-text2 net-grow' }, row.title || shortId(row.ref)),
                  (() => {
                    const bs = row.basis_state || 'local'
                    const cls = bs === 'current' ? 'net-tag-ok' : bs === 'local' ? 'net-tag-muted' : bs === 'stale' ? 'net-tag-warn' : 'net-tag-danger'
                    return h('span', { className: `net-tag ${cls}` }, basisText(t, bs))
                  })(),
                  h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.decisions')} ${row.decisions.length}`),
                ),
                h(
                  'div',
                  { className: 'net-rowline' },
                  Object.entries(row.roles || {}).map(([role, n]) => h('span', { key: role, className: 'net-tag net-tag-muted' }, `${roleLabel(t, role)} ×${n}`)),
                ),
                row.details && row.details.length
                  ? h(
                      'ul',
                      { className: 'net-list' },
                      row.details.map((x, i) =>
                        h(
                          'li',
                          { key: i },
                          `${roleLabel(t, x.role)} · ${x.effect || ''}`,
                          x.evidence ? h('div', { className: 'net-muted-block' }, `“${x.evidence}”`) : null,
                        ),
                      ),
                    )
                  : null,
              ),
            )
          : h('div', { className: 'net-muted-block' }, t('project.evidence.adoptedEmpty')),
        h(
          'div',
          { className: 'net-card net-card-quiet' },
          h('div', { className: 'net-muted' }, t('project.evidence.basis')),
          basisTheory.length
            ? basisTheory.map((b) => h('div', { key: 't:' + b.pack, className: 'net-rowline' }, h(KindTag, { kind: 'theory', t }), h('span', { className: 'net-grow' }, `${b.title} · ${shortId(b.pack)}@${shortSha(b.digest)}`), h('span', { className: `net-tag ${b.state === 'current' ? 'net-tag-ok' : b.state === 'stale' ? 'net-tag-warn' : 'net-tag-danger'}` }, basisText(t, b.state))))
            : h('div', { className: 'net-muted-block' }, t('common.notRecorded')),
          basisCases.length
            ? basisCases.map((b) => h('div', { key: 'c:' + b.case_id, className: 'net-rowline' }, h(KindTag, { kind: 'case', t }), h('span', { className: 'net-grow' }, `${b.title || shortId(b.case_id)} · ${shortId(b.case_id)}`), b.trust ? h(TrustTag, { tier: b.trust, t }) : null, h('span', { className: `net-tag ${b.state === 'current' ? 'net-tag-ok' : b.state === 'stale' ? 'net-tag-warn' : 'net-tag-danger'}` }, basisText(t, b.state))))
            : h('div', { className: 'net-muted-block' }, t('common.notRecorded')),
        ),
      )
      const consRows = Object.entries(cons.byRef || {})
      const consultedPanel = h(
        'div',
        { id: 'net-ev-panel-consulted', role: 'tabpanel', 'aria-labelledby': 'net-ev-tab-consulted', hidden: tab !== 'consulted' },
        h(
          'div',
          { className: 'net-rowline' },
          h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.open')} ${cons.byKind?.open || 0}`),
          h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.search')} ${cons.byKind?.search || 0}`),
          h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.last')} ${latestTs(cons.byRef)}`),
        ),
        h('div', { className: 'net-muted-block' }, t('project.evidence.consultedNote')),
        consRows.length
          ? consRows.map(([ref, slot]) =>
              h(
                'div',
                { key: ref, className: 'net-edge' },
                h(
                  'div',
                  { className: 'net-edge-line' },
                  h('span', { className: 'net-mono net-grow' }, shortId(ref.split('#')[0]) + (ref.includes('#') ? '#' + ref.split('#')[1] : '')),
                  h('span', { className: 'net-tag net-tag-muted' }, `${t('common.count', { n: slot.count })}`),
                  h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.open')} ${slot.kinds?.open || 0} · ${t('project.evidence.search')} ${slot.kinds?.search || 0}`),
                  slot.adopted ? null : h('span', { className: 'net-tag net-tag-warn' }, t('project.evidence.onlyConsulted')),
                ),
                h('div', { className: 'net-muted-block' }, `${t('project.evidence.last')} ${String(slot.last_ts || '').slice(0, 16).replace('T', ' ')} · ${t('project.evidence.sources')} ${Object.keys(slot.sources || {}).join('/') || t('common.none')}`),
              ),
            )
          : h('div', { className: 'net-muted-block' }, t('project.evidence.consultedEmpty')),
      )
      return h(
        'section',
        { id: 'net-sec-evidence', tabIndex: -1, 'aria-labelledby': 'net-sec-evidence-h' },
        h('h2', { className: 'net-h2', id: 'net-sec-evidence-h' }, t('project.evidence.title')),
        h(
          'div',
          { className: 'net-tablist', role: 'tablist', 'aria-label': t('project.evidence.title') },
          tabBtn('adopted', `${t('project.evidence.adopted')}（${adopted.length}）`),
          tabBtn('consulted', `${t('project.evidence.consulted')}（${cons.total || 0}）`),
        ),
        adoptedPanel,
        consultedPanel,
      )
    }
    const latestTs = (byRef) => {
      let ts = ''
      for (const slot of Object.values(byRef || {})) if (slot && slot.last_ts && String(slot.last_ts) > ts) ts = slot.last_ts
      return ts ? String(ts).slice(0, 16).replace('T', ' ') : '—'
    }

    function ReadinessSection({ rd, t }) {
      const [open, setOpen] = React.useState(false)
      const dec = (rd && rd.decisions) || { total: 0, declared: {} }
      const dcl = dec.declared || {}
      const rows = [
        ['questionKey', 'question_key'],
        ['options', 'options'],
        ['choice', 'choice'],
        ['why', 'why'],
        ['influences', 'influences'],
        ['decisive', 'decisive'],
        ['alternatives', 'alternatives'],
        ['outcome', 'outcome'],
        ['review', 'review'],
        ['anchors', 'anchors'],
        ['decidedAt', 'decided_at'],
      ]
      const missing = rows.filter(([, k]) => (dcl[k] || 0) < dec.total).map(([lk, k]) => ({ key: k, label: t('project.readiness.' + lk), n: dcl[k] || 0 }))
      const c = (rd && rd.concepts) || { total: 0, with_anchors: 0 }
      return h(
        'section',
        { id: 'net-sec-readiness', tabIndex: -1, 'aria-labelledby': 'net-sec-readiness-h' },
        h('h2', { className: 'net-h2', id: 'net-sec-readiness-h' }, t('project.readiness.title')),
        h(
          'div',
          { className: 'net-kpis' },
          h('div', { className: 'net-kpi' }, h('span', { className: 'k' }, t('project.readiness.decisions')), h('span', { className: 'v' }, String(dec.total))),
          h('div', { className: 'net-kpi' }, h('span', { className: 'k' }, t('project.readiness.concepts')), h('span', { className: 'v' }, `${c.with_anchors}/${c.total}`)),
        ),
        h(
          'div',
          { className: 'net-rowline' },
          rows.map(([lk, k]) => h('span', { key: k, className: `net-tag ${(dcl[k] || 0) >= dec.total && dec.total > 0 ? 'net-tag-ok' : 'net-tag-muted'}` }, `${t('project.readiness.' + lk)} ${dcl[k] || 0}/${dec.total}`)),
        ),
        h(
          'div',
          { className: 'net-actions' },
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': 'net-readiness-missing', onClick: () => setOpen((x) => !x) }, missing.length ? t('project.readiness.missing', { n: missing.length }) : t('project.readiness.missingNone')),
        ),
        open
          ? h(
              'div',
              { id: 'net-readiness-missing' },
              missing.length
                ? h(
                    'ul',
                    { className: 'net-list' },
                    missing.map((m) => h('li', { key: m.key }, `${m.label}：${m.n}/${dec.total}`)),
                  )
                : null,
              h('div', { className: 'net-muted-block' }, t('project.readiness.note')),
            )
          : null,
      )
    }

    function HealthSection({ p, t }) {
      const [open, setOpen] = React.useState(false)
      const hh = p.health || { check: { ok: true, fail: 0, warn: 0, issues: [] }, anchor_issues: [], unregistered: [], basis_stale: [] }
      const act = p.activity || { recent: [], total: 0, truncated: false }
      return h(
        'section',
        { id: 'net-sec-health', tabIndex: -1, 'aria-labelledby': 'net-sec-health-h' },
        h('h2', { className: 'net-h2', id: 'net-sec-health-h' }, t('project.health.title')),
        h(
          'div',
          { className: 'net-rowline' },
          h('span', { className: `net-tag ${hh.check.fail ? 'net-tag-danger' : hh.check.warn ? 'net-tag-warn' : 'net-tag-ok'}` }, t('common.issues', { fail: hh.check.fail || 0, warn: hh.check.warn || 0 })),
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': 'net-health-body', onClick: () => setOpen((x) => !x) }, open ? t('common.collapse') : t('common.expand')),
        ),
        open
          ? h(
              'div',
              { id: 'net-health-body' },
              h('div', { className: 'net-muted' }, t('project.health.check')),
              (hh.check.issues || []).length
                ? h(
                    'ul',
                    { className: 'net-list' },
                    hh.check.issues.map((it, i) =>
                      h('li', { key: i }, h('span', { className: `net-tag ${it.level === 'FAIL' ? 'net-tag-danger' : 'net-tag-warn'}` }, it.code || it.level), ' ', h('span', { className: 'net-mono' }, it.path || ''), ' ', it.message || ''),
                    ),
                  )
                : h('div', { className: 'net-muted-block' }, t('project.health.noIssue')),
              (hh.anchor_issues || []).length ? h('div', { className: 'net-muted-block' }, `${t('project.health.anchorIssues')}：${hh.anchor_issues.length}`) : null,
              (hh.basis_stale || []).length
                ? h(
                    'div',
                    { className: 'net-muted-block' },
                    `${t('project.health.basisStale')}：`,
                    hh.basis_stale.map((x) => h('span', { key: x.kind + ':' + (x.ref || x.pack || x.case_id), className: 'net-tag net-tag-warn' }, `${x.kind === 'theory' ? t('kind.theory') : t('kind.case')} ${x.state}`)),
                  )
                : null,
              h('div', { className: 'net-muted' }, t('project.health.activity')),
              act.recent && act.recent.length
                ? h(
                    'ul',
                    { className: 'net-list' },
                    act.recent.map((x, i) => h('li', { key: i }, `${String(x.ts || '').slice(0, 16).replace('T', ' ')} · ${x.kind} · ${x.source}${x.query ? ` · “${x.query}”` : ''}${x.refs && x.refs.length ? ` · ${x.refs.length} ref` : ''}`)),
                  )
                : h('div', { className: 'net-muted-block' }, t('project.health.noActivity')),
              act.truncated ? h('div', { className: 'net-muted-block' }, t('project.health.truncated', { n: act.recent.length, total: act.total })) : null,
            )
          : null,
      )
    }

    function ProjectPage({ api, resolution, current, stale, projects, binding, projectChoice, t, full, onSelectProject, onClearProject, onGoto, onOpenCase, onOpenTheory, onOpenSearch, onNotice }) {
      const [s, reload] = useNet(() => api.project(), [api], { enabled: Boolean(current) && !resolution.stale })
      const [activeSection, setActiveSection] = React.useState('decisions')
      const [openDecision, setOpenDecision] = React.useState(null)
      const jump = (id) => {
        setActiveSection(id)
        try {
          const el = document.getElementById('net-sec-' + id)
          if (el) {
            if (el.focus) el.focus({ preventScroll: true })
            if (el.scrollIntoView) el.scrollIntoView({ block: 'start' })
          }
        } catch {
          /* ignore */
        }
      }
      if (!current || resolution.stale) {
        return h(Picker, { t, projects, resolution, stale, binding, onSelectProject, onClearProject, onGoto })
      }
      if (s.status === 'error' && !s.data) {
        return h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-project-title', tabIndex: -1 }, t('page.project')),
          h(ErrorState, { t, message: s.error, onRetry: reload, scope: '/okf/net/project' }),
          h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onClearProject }, t('nav.reselect'))),
        )
      }
      if (!s.data) return h('div', null, h('h2', { className: 'net-h2', id: 'net-project-title', tabIndex: -1 }, t('page.project')), h(Loading, { t }))
      const p = s.data
      const pr = p.project
      const hh = p.health && p.health.check ? p.health.check : { ok: true, fail: 0, warn: 0 }
      const basisShort = ((p.basis && p.basis.theory) || []).map((b) => `${b.pack}@${shortSha(b.digest)}`).join(' · ')
      const casesCount = ((p.basis && p.basis.cases) || []).length
      const publicText = pr.public && (pr.public.project || pr.public.library) ? JSON.stringify(pr.public) : t('project.meta.unpublished')
      const sections = [
        { id: 'decisions', label: `${t('project.jump.decisions')} ${p.decisions.length}` },
        { id: 'methods', label: `${t('project.jump.methods')} ${(p.methods || []).reduce((a, m) => a + (m.anchors || []).length, 0)}` },
        { id: 'evidence', label: `${t('project.jump.evidence')} ${(p.adoption && p.adoption.total) || 0}` },
        { id: 'readiness', label: t('project.jump.readiness') },
        { id: 'health', label: t('project.jump.health') },
      ]
      const headerCard = h(
        'div',
        { className: 'net-card' },
        h(
          'div',
          { className: 'net-rowline' },
          h('span', { className: 'net-tag net-tag-project' }, t('role.project')),
          h('h2', { className: 'net-h2', id: 'net-project-title', tabIndex: -1, style: { margin: 0 } }, pr.name || shortId(pr.project_id)),
          h('span', { className: 'net-mono net-muted' }, shortId(pr.project_id)),
          h('span', { className: 'net-grow' }),
          h('span', { className: `net-tag ${hh.fail ? 'net-tag-danger' : hh.warn ? 'net-tag-warn' : 'net-tag-ok'}` }, t('common.issues', { fail: hh.fail || 0, warn: hh.warn || 0 })),
          h(AgentAsk, { t, project: pr, decisions: p.decisions, onNotice }),
        ),
        h(
          'dl',
          { className: 'net-field' },
          h('dt', null, t('project.meta.root')),
          h('dd', { className: 'net-rowline' }, h('span', { className: 'net-mono net-grow' }, pr.root || ''), h(CopyBtn, { text: pr.root || '', t, label: t('common.copyPath') })),
          h('dt', null, t('project.meta.updated')),
          h('dd', null, pr.updated_at ? String(pr.updated_at).slice(0, 16).replace('T', ' ') : t('common.notRecorded')),
          h('dt', null, t('project.meta.basis')),
          h('dd', null, basisShort || t('common.notRecorded')),
          h('dt', null, t('project.meta.cases')),
          h('dd', null, String(casesCount)),
          h('dt', null, t('project.meta.public')),
          h('dd', null, publicText),
        ),
        h(
          'div',
          { className: 'net-actions', 'aria-label': t('page.project') },
          sections.map((sec) =>
            h(
              'button',
              {
                key: sec.id,
                type: 'button',
                className: 'net-chip',
                'aria-current': activeSection === sec.id ? 'location' : undefined,
                onClick: () => jump(sec.id),
              },
              sec.label,
            ),
          ),
        ),
      )
      const left = h(
        'div',
        { className: 'net-projcols-left' },
        h(
          'section',
          { id: 'net-sec-decisions', tabIndex: -1, 'aria-labelledby': 'net-sec-decisions-h' },
          h('h2', { className: 'net-h2', id: 'net-sec-decisions-h' }, `${t('project.decisions.title')}（${p.decisions.length}）`),
          p.decisions.length
            ? p.decisions.map((d) =>
                h(DecisionCard, {
                  key: d.ref,
                  d,
                  lp: p,
                  api,
                  t,
                  expanded: openDecision === d.ref,
                  onToggle: () => setOpenDecision((cur) => (cur === d.ref ? null : d.ref)),
                  onOpenCase,
                  onOpenTheory,
                }),
              )
            : h(EmptyState, { t, title: t('project.decisions.empty'), hint: t('project.decisions.emptyHint') }),
        ),
      )
      const right = h(
        'div',
        { className: 'net-projcols-right' },
        h(
          'section',
          { id: 'net-sec-methods', tabIndex: -1, 'aria-labelledby': 'net-sec-methods-h' },
          h('h2', { className: 'net-h2', id: 'net-sec-methods-h' }, t('project.methods.title')),
          h(MethodsList, { lp: p, api, t }),
        ),
        h(EvidenceSection, { p, t, api, onOpenCase, onOpenTheory }),
        h(ReadinessSection, { rd: p.readiness, t }),
        h(HealthSection, { p, t }),
      )
      return h(
        'div',
        null,
        headerCard,
        (p.notes || []).length
          ? h(
              'div',
              { className: 'net-degrade', role: 'status' },
              (p.notes || []).map((n, i) => h('div', { key: i }, String(n))),
            )
          : null,
        h('div', { className: 'net-projcols' }, left, right),
      )
    }

    // ── 案例页 ──────────────────────────────────────────────────────
    function AnchorRow({ a, api, t }) {
      const [open, setOpen] = React.useState(false)
      return h(
        'div',
        { className: 'net-edge' },
        h(
          'div',
          { className: 'net-edge-line' },
          h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
          h('span', { className: 'net-mono net-grow' }, a.at || ''),
          a.inferred ? h('span', { className: 'net-tag net-tag-warn' }, t('anchor.inferred')) : null,
          a.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('common.unresolved')) : null,
          a.fragment_ok === false ? h('span', { className: 'net-tag net-tag-warn' }, t('common.fragmentMissing')) : null,
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': 'net-anchor-' + encodeURIComponent(a.ref || ''), onClick: () => setOpen((x) => !x) }, open ? t('common.less') : t('case.detail.anchors')),
        ),
        a.note ? h('div', { className: 'net-text2' }, a.note) : null,
        open && a.ref ? h(AnchorInline, { api, anchorRef: a.ref, t }) : null,
      )
    }

    function CaseAnchorInlineRow({ a, api, t }) {
      const [open, setOpen] = React.useState(false)
      return h(
        'div',
        { className: 'net-edge' },
        h(
          'div',
          { className: 'net-edge-line' },
          h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
          h('span', { className: 'net-mono net-grow' }, a.at || ''),
          a.inferred ? h('span', { className: 'net-tag net-tag-warn' }, t('anchor.inferred')) : null,
          a.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('common.unresolved')) : null,
          a.fragment_ok === false ? h('span', { className: 'net-tag net-tag-warn' }, t('common.fragmentMissing')) : null,
          a.ref ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': open ? 'true' : 'false', onClick: () => setOpen((x) => !x) }, open ? t('common.less') : t('project.methods.viewSlice')) : null,
        ),
        a.note ? h('div', { className: 'net-text2' }, a.note) : null,
        open && a.ref ? h(AnchorInline, { api, anchorRef: a.ref, t }) : null,
      )
    }

    function SameQuestionItem({ it, t, onOpenCase, onGoto }) {
      const isSelf = false
      const open = () => {
        if (it.kind === 'case' && it.ref) onOpenCase(it.ref, 'cases')
        else if (it.kind === 'project') onGoto('project')
      }
      return h(
        'div',
        { className: 'net-edge' },
        h(
          'div',
          { className: 'net-edge-line' },
          h(KindTag, { kind: it.kind, t }),
          h('button', { type: 'button', className: 'net-hit-title', onClick: open }, it.title || shortId(it.ref)),
          it.question_key_source === 'inferred' ? h('span', { className: 'net-tag net-tag-warn' }, t('case.detail.questionKeyInferred')) : null,
          it.case_level ? h('span', { className: 'net-tag net-tag-muted' }, t('case.list.noDecision')) : it.decision_id ? h('span', { className: 'net-tag net-tag-muted' }, `#${it.decision_id}`) : null,
          it.has_outcome ? h('span', { className: 'net-tag net-tag-ok' }, t('case.detail.outcome')) : h('span', { className: 'net-tag net-tag-warn' }, t('common.notReviewed')),
        ),
        it.choice ? h('div', { className: 'net-text2' }, `${t('project.decisions.choice')}：${it.choice}`) : null,
        it.has_outcome && it.outcome ? h('div', { className: 'net-muted-block' }, `${t('case.detail.outcome')}：${it.outcome.observed || t('common.notRecorded')}${it.outcome.numbers ? ` · ${it.outcome.numbers}` : ''}`) : null,
        it.review && it.review.verdict ? h('div', { className: 'net-muted-block' }, `${t('case.detail.review')}：${it.review.verdict}${it.review.when_other_better ? ` · ${t('case.detail.whenBetter')}：${it.review.when_other_better}` : ''}`) : null,
        it.when_better ? h('div', { className: 'net-muted-block' }, `${t('case.detail.whenBetter')}：${it.when_better}`) : null,
      )
    }

    function CaseDetail({ api, caseRef, caseFrom, t, onCloseCase, onGotoGraph, onOpenCase, onOpenTheory, onGoto, projectCount }) {
      const [s, reload] = useNet(() => api.case(caseRef), [api, caseRef])
      const [inferredOpen, setInferredOpen] = React.useState(false)
      const [snapOpen, setSnapOpen] = React.useState(false)
      const backLabel = caseFrom === 'search' ? t('case.detail.backSearch') : caseFrom === 'graph' ? t('case.detail.backGraph') : caseFrom === 'project' ? t('case.detail.backProject') : caseFrom === 'theory' ? t('case.detail.backTheory') : t('case.detail.back')
      if (s.status === 'error' && !s.data) {
        return h(
          'div',
          null,
          h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseCase }, backLabel)),
          h(ErrorState, { t, message: s.error, onRetry: reload, scope: 'case' }),
        )
      }
      if (!s.data) {
        return h(
          'div',
          null,
          h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseCase }, backLabel)),
          h(Loading, { t }),
        )
      }
      const c = s.data.case
      const inferred = c.alignments.inferred || []
      const hadOutcome = (c.same_question || []).some((g) => g.items.some((it) => it.has_outcome))
      const adjacentKeys = (c.adjacent_questions || []).map((a) => a.question_key)
      return h(
        'div',
        null,
        h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseCase }, backLabel)),
        h(
          'div',
          { className: 'net-card' },
          h(
            'div',
            { className: 'net-rowline' },
            h('span', { className: 'net-tag net-tag-case' }, t('role.case')),
            h('h2', { className: 'net-h2', id: 'net-case-detail-title', tabIndex: -1, style: { margin: 0 } }, c.title || c.id),
            h('span', { className: 'net-tag net-tag-muted' }, t('case.detail.readonly')),
            h('span', { className: 'net-grow' }),
            h('button', { type: 'button', className: 'net-btn', onClick: () => onGotoGraph('case:' + c.id) }, t('case.detail.openGraph')),
          ),
          h(
            'div',
            { className: 'net-rowline' },
            c.family ? h('span', { className: 'net-tag net-tag-muted' }, `${t('case.detail.family')} ${c.family}`) : null,
            h(TrustTag, { tier: c.trust && c.trust.tier, t, stale: c.trust && c.trust.stale, by: c.trust && c.trust.by, at: c.trust && c.trust.at }),
            c.trust && c.trust.stale ? h('span', { className: 'net-tag net-tag-warn', title: t('case.detail.trustStale', { by: c.trust.by || '?', at: c.trust.at || '?' }) }, t('case.detail.trustStaleTag')) : null,
            c.version ? h('span', { className: 'net-tag net-tag-muted net-mono' }, `${t('case.detail.version')} ${shortSha(c.version)}`) : null,
            c.legacy_ref ? h('span', { className: 'net-tag net-tag-muted' }, 'legacy') : h('span', { className: 'net-tag net-tag-muted' }, 'snapshot'),
            h(CopyBtn, { text: c.legacy_ref || c.rel || c.ref, t, label: t('common.copyPath') }),
          ),
          c.description ? h('div', { className: 'net-text2' }, c.description) : null,
          c.source
            ? h(
                'div',
                { className: 'net-muted-block' },
                `${t('case.detail.source')}：`,
                c.source.resource && /^https?:\/\//i.test(String(c.source.resource)) ? h('a', { href: c.source.resource, target: '_blank', rel: 'noopener noreferrer' }, c.source.resource) : h('span', { className: 'net-mono' }, String(c.source.resource || c.source.kind || '')),
                c.source.kind ? ` · ${c.source.kind}` : '',
                c.source.verifiability ? ` · ${c.source.verifiability}` : '',
              )
            : null,
          (c.question_keys || []).length
            ? h(
                'div',
                { className: 'net-actions' },
                c.question_keys.map((q) =>
                  h(
                    'span',
                    { key: q.key, className: 'net-tag ' + (q.source === 'inferred' ? 'net-tag-warn' : 'net-tag-project') },
                    h('span', { className: 'net-mono' }, q.key),
                    q.source === 'inferred' ? ` · ${t('case.detail.questionKeyInferred')}` : ` · ${t('case.detail.questionKeyDeclared')}`,
                  ),
                ),
              )
            : null,
        ),
        (s.data.notes || []).length ? h('div', { className: 'net-muted-block' }, (s.data.notes || []).join(' · ')) : null,
        // 问题与决定
        h(
          'section',
          { 'aria-labelledby': 'net-case-questions-h' },
          h('h3', { className: 'net-h2', id: 'net-case-questions-h' }, t('case.detail.questions')),
          c.decisions.length
            ? c.decisions.map((d) =>
                h(
                  'div',
                  { key: d.ref || d.id, className: 'net-card' },
                  h(
                    'div',
                    { className: 'net-rowline' },
                    h('span', { className: 'net-tag net-tag-case' }, `#${d.id}`),
                    d.question_key ? h('span', { className: 'net-tag net-tag-muted net-mono' }, d.question_key) : h('span', { className: 'net-tag net-tag-muted' }, t('common.notRecorded')),
                    d.question_key_source === 'inferred' ? h('span', { className: 'net-tag net-tag-warn' }, t('case.detail.questionKeyInferred')) : d.question_key_source === 'declared' ? h('span', { className: 'net-tag net-tag-ok' }, t('case.detail.questionKeyDeclared')) : null,
                    (d.inferred_fields || []).length ? h('span', { className: 'net-tag net-tag-warn' }, `${t('case.detail.inferredFields')}：${d.inferred_fields.join('/')}`) : null,
                  ),
                  h('div', { className: 'net-h3' }, d.question || t('common.notRecorded')),
                  h(
                    'dl',
                    { className: 'net-field' },
                    h('dt', null, t('project.decisions.choice')),
                    h('dd', null, d.choice || h('span', { className: 'net-muted' }, t('common.notRecorded'))),
                    h('dt', null, t('project.decisions.why')),
                    h('dd', null, d.why || h('span', { className: 'net-muted' }, t('common.notRecorded'))),
                    h('dt', null, t('project.decisions.when')),
                    h('dd', null, d.decided_at ? String(d.decided_at).slice(0, 16).replace('T', ' ') : h('span', { className: 'net-muted' }, t('common.notRecorded'))),
                  ),
                  d.options && d.options.length ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.options')}：${d.options.join(' / ')}`) : null,
                  (d.influences || []).length
                    ? h(
                        'div',
                        null,
                        h('div', { className: 'net-muted' }, t('case.detail.declaredAlign')),
                        d.influences.map((inf, i) =>
                          h(
                            'div',
                            { key: i, className: 'net-edge' },
                            h(
                              'div',
                              { className: 'net-edge-line' },
                              inf.target_kind ? h(KindTag, { kind: inf.target_kind, t }) : null,
                              h('button', { type: 'button', className: 'net-hit-title', onClick: () => { if (inf.target_kind === 'theory') onOpenTheory(inf.node, 'cases'); else if (inf.target_kind === 'case' && String(inf.node).startsWith('case:')) onOpenCase(inf.node, 'cases') } }, inf.title || shortId(inf.node)),
                              h(RoleChip, { role: inf.role, t }),
                              (d.inferred_fields || []).includes('influences') ? h('span', { className: 'net-tag net-tag-warn' }, t('case.detail.inferredTag')) : null,
                              inf.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('ver.missing')) : h(VerTag, { state: inf.version_state, t }),
                            ),
                            inf.effect ? h('div', { className: 'net-text2' }, `${t('project.decisions.effect')}：${inf.effect}`) : null,
                            inf.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：“${inf.evidence}”`) : null,
                            inf.counterfactual ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.counterfactual')}：${inf.counterfactual}`) : null,
                          ),
                        ),
                      )
                    : null,
                  d.alternatives && d.alternatives.length
                    ? h(
                        'div',
                        null,
                        h('div', { className: 'net-muted' }, t('project.decisions.alternatives')),
                        d.alternatives.map((alt, i) =>
                          h('div', { key: i, className: 'net-muted-block' }, `${alt.option || t('common.notRecorded')}${alt.rejected_because ? ` · ${t('project.decisions.rejectedBecause')}：${alt.rejected_because}` : ''}${alt.when_better ? ` · ${t('project.decisions.whenBetter')}：${alt.when_better}` : ''}`),
                        ),
                      )
                    : null,
                  d.outcome || d.review
                    ? h(
                        'dl',
                        { className: 'net-field' },
                        h('dt', null, t('case.detail.outcome')),
                        h('dd', null, d.outcome ? `${d.outcome.observed || t('common.notRecorded')}${d.outcome.numbers ? ` · ${d.outcome.numbers}` : ''}` : h('span', { className: 'net-muted' }, t('common.notRecorded'))),
                        h('dt', null, t('case.detail.review')),
                        h('dd', null, d.review ? `${d.review.verdict || t('common.notRecorded')}${d.review.when_other_better ? ` · ${t('case.detail.whenBetter')}：${d.review.when_other_better}` : ''}` : h('span', { className: 'net-muted' }, t('common.notRecorded'))),
                      )
                    : h('div', { className: 'net-muted-block' }, t('project.decisions.noOutcome')),
                ),
              )
            : h(
                EmptyState,
                { t, title: t('case.detail.noDecision'), hint: t('case.detail.noDecisionHint') },
                (c.question_keys || []).length
                  ? h(
                      'div',
                      null,
                      c.question_keys.map((q) =>
                        h(
                          'div',
                          { key: q.key, className: 'net-edge' },
                          h('div', { className: 'net-edge-line' }, h('span', { className: 'net-tag ' + (q.source === 'inferred' ? 'net-tag-warn' : 'net-tag-project') }, h('span', { className: 'net-mono' }, q.key)), h('span', { className: 'net-tag net-tag-muted' }, q.source === 'inferred' ? t('case.detail.questionKeyInferred') : t('case.detail.questionKeyDeclared'))),
                          (q.evidence || []).length
                            ? h(
                                'ul',
                                { className: 'net-list' },
                                q.evidence.map((ev, i) => h('li', { key: i }, h('span', { className: 'net-muted' }, ev.at || ''), ' “', ev.quote || '', '”')),
                              )
                            : null,
                        ),
                      ),
                    )
                  : null,
              ),
        ),
        // 同问题
        h(
          'section',
          { 'aria-labelledby': 'net-case-same-h' },
          h('h3', { className: 'net-h2', id: 'net-case-same-h' }, t('case.detail.sameQuestion')),
          h('div', { className: 'net-muted-block' }, t('case.detail.sameQuestionNote')),
          c.same_question.length
            ? c.same_question.map((g) =>
                h(
                  'div',
                  { key: g.question_key, className: 'net-card' },
                  h('div', { className: 'net-rowline' }, h('span', { className: 'net-tag net-tag-muted net-mono' }, g.question_key), h('span', { className: 'net-tag net-tag-muted' }, t('common.count', { n: g.items.length })), hadOutcome ? null : h('span', { className: 'net-tag net-tag-warn' }, t('common.notReviewed'))),
                  g.items.map((it, i) => h(SameQuestionItem, { key: it.ref + ':' + i, it, t, onOpenCase, onGoto })),
                ),
              )
            : h(
                'div',
                { className: 'net-empty' },
                h('p', null, adjacentKeys.length ? t('case.detail.noSameQuestion', { keys: adjacentKeys.join('、') }) : t('case.detail.noAdjacent')),
              ),
          c.adjacent_questions.length
            ? h(
                'div',
                null,
                h('div', { className: 'net-muted' }, `${t('case.detail.adjacent')}（${t('case.detail.adjacentNote')}）`),
                c.adjacent_questions.map((a) =>
                  h(
                    'div',
                    { key: a.question_key, className: 'net-edge' },
                    h('div', { className: 'net-edge-line' }, h('span', { className: 'net-mono net-tag net-tag-muted' }, a.question_key), h('span', { className: 'net-tag net-tag-muted' }, a.cross_family ? t('case.detail.crossFamily') : t('case.detail.sameFamily')), h('span', { className: 'net-muted' }, (a.refs || []).map((ref, i) => [i ? ' · ' : '', h('button', { key: ref, type: 'button', className: 'net-btn net-btn-quiet', onClick: () => onOpenCase(ref, 'cases'), title: ref }, shortId(ref))]))),
                  ),
                ),
              )
            : null,
        ),
        // 失败/检查/包络
        h(
          'section',
          { 'aria-labelledby': 'net-case-fail-h' },
          h('h3', { className: 'net-h2', id: 'net-case-fail-h' }, t('case.detail.failures')),
          c.failures.length
            ? c.failures.map((f, i) =>
                h(
                  'div',
                  { key: i, className: 'net-card net-card-quiet' },
                  h('div', { className: 'net-rowline' }, f.where ? h('span', { className: 'net-tag net-tag-muted' }, f.where) : null, h('span', { className: 'net-text2' }, f.symptom || t('common.notRecorded'))),
                  f.cause ? h('div', { className: 'net-muted-block' }, `cause：${f.cause}`) : null,
                  f.detection ? h('div', { className: 'net-muted-block' }, `detection：${f.detection}`) : null,
                  f.cost ? h('div', { className: 'net-muted-block' }, `cost：${f.cost}`) : null,
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('case.detail.noFailure')),
          h('div', { className: 'net-muted' }, t('case.detail.checks')),
          c.checks.length
            ? h(
                'div',
                null,
                c.checks.map((ch, i) =>
                  h(
                    'div',
                    { key: i, className: 'net-edge' },
                    h('div', { className: 'net-rowline' }, h('span', { className: 'net-text2' }, ch.claim || t('common.notRecorded')), ch.value != null ? h('span', { className: 'net-tag net-tag-ok net-mono' }, `= ${ch.value}`) : null),
                    ch.criterion ? h('div', { className: 'net-muted-block' }, `criterion：${ch.criterion}`) : null,
                    ch.how ? h('div', { className: 'net-muted-block' }, `how：${ch.how}`) : null,
                  ),
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('case.detail.noCheck')),
          c.envelope && Object.keys(c.envelope).length
            ? h(
                'div',
                null,
                h('div', { className: 'net-muted' }, t('case.detail.envelope')),
                h(
                  'dl',
                  { className: 'net-field' },
                  Object.entries(c.envelope).map(([k, v]) => h(React.Fragment, { key: k }, h('dt', null, k), h('dd', null, typeof v === 'object' ? JSON.stringify(v) : String(v)))),
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('case.detail.noEnvelope')),
          c.scale && Object.keys(c.scale).length
            ? h(
                'div',
                null,
                h('div', { className: 'net-muted' }, t('case.detail.scale')),
                h(
                  'dl',
                  { className: 'net-field' },
                  Object.entries(c.scale).map(([k, v]) => h(React.Fragment, { key: k }, h('dt', null, k), h('dd', null, typeof v === 'object' ? JSON.stringify(v) : String(v)))),
                ),
              )
            : null,
        ),
        // 方法/锚点
        h(
          'section',
          { 'aria-labelledby': 'net-case-anchor-h' },
          h('h3', { className: 'net-h2', id: 'net-case-anchor-h' }, t('case.detail.anchors')),
          c.anchors.length ? c.anchors.map((a) => h(CaseAnchorInlineRow, { key: a.ref || a.at, a, api, t })) : h('div', { className: 'net-muted-block' }, t('case.detail.noAnchor')),
        ),
        // 理论对齐
        h(
          'section',
          { 'aria-labelledby': 'net-case-align-h' },
          h('h3', { className: 'net-h2', id: 'net-case-align-h' }, t('case.detail.alignments')),
          h('div', { className: 'net-muted' }, t('case.detail.declaredAlign')),
          c.alignments.declared.length
            ? c.alignments.declared.map((a, i) =>
                h(
                  'div',
                  { key: i, className: 'net-edge' },
                  h(
                    'div',
                    { className: 'net-edge-line' },
                    a.target_kind ? h(KindTag, { kind: a.target_kind, t }) : null,
                    h('button', { type: 'button', className: 'net-hit-title', onClick: () => { if (a.target_kind === 'theory') onOpenTheory(a.node, 'cases'); } }, a.title || shortId(a.node)),
                    h(RoleChip, { role: a.role, t }),
                    h('span', { className: 'net-tag net-tag-muted' }, t('case.detail.via') + ' ' + a.via),
                    a.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('ver.missing')) : h(VerTag, { state: a.version_state, t }),
                  ),
                  a.effect ? h('div', { className: 'net-text2' }, `${t('project.decisions.effect')}：${a.effect}`) : null,
                  a.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：“${a.evidence}”`) : null,
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('common.notRecorded')),
          h(
            'div',
            { className: 'net-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'net-btn net-btn-quiet',
                'aria-expanded': inferredOpen ? 'true' : 'false',
                'aria-controls': 'net-case-inferred',
                onClick: () => setInferredOpen((x) => !x),
              },
              t('case.detail.inferredSwitch', { n: inferred.length }),
            ),
          ),
          inferredOpen
            ? h(
                'div',
                { id: 'net-case-inferred' },
                h('div', { className: 'net-muted-block' }, t('case.detail.inferredTag')),
                inferred.length
                  ? inferred.map((a, i) =>
                      h(
                        'div',
                        { key: i, className: 'net-edge' },
                        h(
                          'div',
                          { className: 'net-edge-line' },
                          a.target_kind ? h(KindTag, { kind: a.target_kind, t }) : null,
                          h('span', { className: 'net-text2' }, a.title || shortId(a.node)),
                          h('span', { className: 'net-tag net-tag-warn' }, a.personal ? t('graph.edge.personal') : t('graph.edge.inferred')),
                          h('span', { className: 'net-tag net-tag-muted' }, a.source === 'overlay' ? 'overlay' : 'sidecar'),
                          a.by ? h('span', { className: 'net-tag net-tag-muted' }, `${t('graph.by')} ${a.by}`) : null,
                          a.counterfactual ? h(RoleChip, { role: a.role, t }) : null,
                        ),
                        a.note ? h('div', { className: 'net-muted-block' }, a.note) : null,
                        (a.evidence || []).length ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：${(a.evidence || []).join('；')}`) : null,
                      ),
                    )
                  : h('div', { className: 'net-muted-block' }, t('common.notRecorded')),
              )
            : null,
        ),
        // 被引用
        h(
          'section',
          { 'aria-labelledby': 'net-case-cited-h' },
          h('h3', { className: 'net-h2', id: 'net-case-cited-h' }, t('case.detail.citedBy')),
          c.cited_by.length
            ? c.cited_by.map((x, i) =>
                h(
                  'div',
                  { key: i, className: 'net-edge' },
                  h(
                    'div',
                    { className: 'net-edge-line' },
                    h(KindTag, { kind: 'project', t }),
                    h('button', { type: 'button', className: 'net-hit-title', onClick: () => onGoto('project') }, x.title || shortId(x.ref)),
                    h('span', { className: 'net-tag net-tag-muted' }, `${t('case.detail.via')} ${x.via}`),
                    x.role ? h(RoleChip, { role: x.role, t }) : null,
                    x.role ? h(VerTag, { state: x.version_state, t }) : null,
                  ),
                  x.effect ? h('div', { className: 'net-text2' }, x.effect) : null,
                  x.evidence ? h('div', { className: 'net-muted-block' }, `“${x.evidence}”`) : null,
                ),
              )
            : h('div', { className: 'net-muted-block' }, projectCount > 0 ? t('case.detail.citedByEmpty') : t('case.detail.citedByNoProjects')),
        ),
        // 引用
        h(
          'section',
          { 'aria-labelledby': 'net-case-cites-h' },
          h('h3', { className: 'net-h2', id: 'net-case-cites-h' }, t('case.detail.cites')),
          c.cites.length
            ? c.cites.map((ci, i) =>
                h('div', { key: i, className: 'net-edge-line' }, h('span', { className: `net-tag ${ci.resolved === false ? 'net-tag-danger' : 'net-tag-muted'}` }, ci.resolved === false ? t('common.unresolved') : t('case.detail.via')), h('span', { className: 'net-mono net-grow' }, ci.ref), ci.title ? h('span', { className: 'net-muted' }, ci.title) : null),
              )
            : h('div', { className: 'net-muted-block' }, t('case.detail.noCites')),
        ),
        // 快照元数据
        h(
          'section',
          null,
          h(
            'div',
            { className: 'net-actions' },
            h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': snapOpen ? 'true' : 'false', 'aria-controls': 'net-case-snap', onClick: () => setSnapOpen((x) => !x) }, snapOpen ? t('common.less') : t('case.detail.snapshotMeta')),
          ),
          snapOpen
            ? h(
                'div',
                { id: 'net-case-snap', className: 'net-card net-card-quiet' },
                h(
                  'dl',
                  { className: 'net-field' },
                  h('dt', null, t('case.detail.snapshot')),
                  h('dd', null, c.snapshot ? JSON.stringify(c.snapshot) : t('common.notRecorded')),
                  h('dt', null, t('case.detail.version')),
                  h('dd', { className: 'net-mono' }, c.version || t('common.notRecorded')),
                  h('dt', null, 'ref'),
                  h('dd', { className: 'net-mono' }, c.ref),
                  h('dt', null, t('case.detail.family')),
                  h('dd', null, c.family || t('common.notRecorded')),
                  h('dt', null, 'generated'),
                  h('dd', null, c.generated ? `${c.generated.by || ''} @ ${String(c.generated.at || '').slice(0, 16).replace('T', ' ')}` : t('common.notRecorded')),
                  h('dt', null, 'counts'),
                  h('dd', null, c.counts ? `decisions ${c.counts.decisions} · anchors ${c.counts.anchors} · failures ${c.counts.failures} · checks ${c.counts.checks}` : t('common.notRecorded')),
                ),
                (c.issues || []).length
                  ? h(
                      'div',
                      { className: 'net-alert', role: 'alert' },
                      (c.issues || []).map((it, i) => h('div', { key: i }, `${it.level || ''} ${it.code || ''} · ${it.message || ''}`)),
                    )
                  : null,
              )
            : null,
        ),
      )
    }

    function CasesPage({ api, t, full, caseRef, caseFrom, onOpenCase, onCloseCase, onGotoGraph, onOpenTheory, onGoto, state }) {
      const [ls, reloadLs] = useNet(() => api.search({ scope: 'case', q: '', top: 100 }), [api])
      const [fq, setFq] = React.useState('')
      const [family, setFamily] = React.useState('')
      const [onlyDec, setOnlyDec] = React.useState(false)
      const data = ls.data
      const rowsMap = new Map()
      for (const hit of (data && data.hits) || []) {
        const rawRef = String(hit.ref || '')
        const id = rawRef.replace(/^case:/, '').split('#')[0]
        if (!id) continue
        let r = rowsMap.get(id)
        if (!r) {
          r = { id, ref: 'case:' + id, title: hit.title || id, family: hit.family || '', trust: hit.trust || null, keys: [], hasDecision: false }
          rowsMap.set(id, r)
        }
        if (rawRef === 'case:' + id) {
          if (hit.title) r.title = hit.title
          if (hit.family) r.family = hit.family
          if (hit.trust) r.trust = hit.trust
        }
        if (hit.question_keys && hit.question_keys.length) {
          for (const qk of hit.question_keys) if (qk && qk.key && !r.keys.includes(qk.key)) r.keys.push(qk.key)
        } else if (hit.question_key && !r.keys.includes(hit.question_key)) r.keys.push(hit.question_key)
        if (/#d\d+$/.test(rawRef)) r.hasDecision = true
      }
      const allRows = [...rowsMap.values()].sort((a, b) => String(a.title).localeCompare(String(b.title)))
      const families = [...new Set(allRows.map((r) => r.family).filter(Boolean))].sort()
      const q = fq.trim().toLowerCase()
      const filtered = allRows.filter((r) => {
        if (family && r.family !== family) return false
        if (onlyDec && !r.hasDecision) return false
        if (q && !`${r.title} ${r.id} ${r.keys.join(' ')} ${r.family}`.toLowerCase().includes(q)) return false
        return true
      })
      const list = h(
        'div',
        { className: 'net-two-list' },
        h('h2', { className: 'net-h2', id: 'net-case-list-title', tabIndex: -1 }, `${t('case.list.title')} · ${allRows.length}`),
        h(
          'div',
          { className: 'net-searchbar' },
          h('input', {
            className: 'net-input',
            type: 'search',
            value: fq,
            placeholder: t('case.list.search'),
            'aria-label': t('case.list.search'),
            onChange: (e) => setFq(e.currentTarget.value),
            onKeyDown: (e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setFq('')
              }
            },
          }),
        ),
        h(
          'div',
          { className: 'net-filterrow' },
          h(
            'select',
            { className: 'net-select', 'aria-label': t('case.list.family'), value: family, onChange: (e) => setFamily(e.currentTarget.value) },
            h('option', { value: '' }, t('case.list.familyAll')),
            families.map((f) => h('option', { key: f, value: f }, f)),
          ),
          h('button', { type: 'button', className: 'net-btn', 'aria-pressed': onlyDec ? 'true' : 'false', onClick: () => setOnlyDec((x) => !x) }, t('case.list.onlyWithDecision')),
        ),
        ls.status === 'error' && !data
          ? h(ErrorState, { t, message: ls.error, onRetry: reloadLs, scope: 'case list' })
          : !data
            ? h(Loading, { t })
            : allRows.length === 0
              ? h(EmptyState, { t, title: t('case.list.empty'), hint: t('case.list.emptyHint') })
              : filtered.length === 0
                ? h(EmptyState, { t, title: t('case.list.noMatch'), hint: t('case.list.search') })
                : h(
                    'div',
                    null,
                    filtered.map((r) =>
                      h(
                        'button',
                        {
                          key: r.id,
                          type: 'button',
                          className: 'net-row',
                          'aria-current': caseRef === r.ref ? 'location' : undefined,
                          onClick: () => onOpenCase(r.ref, 'cases'),
                        },
                        h(
                          'span',
                          { className: 'net-rowline' },
                          h('span', { className: 'net-dot net-dot-case', 'aria-hidden': 'true' }),
                          h('span', { className: 'net-text2 net-grow' }, r.title),
                          h(TrustTag, { tier: r.trust, t }),
                        ),
                        h(
                          'span',
                          { className: 'net-rowline net-muted' },
                          r.family ? h('span', { className: 'net-tag net-tag-muted' }, r.family) : null,
                          h('span', { className: 'net-tag net-tag-muted' }, t('case.list.keys', { n: r.keys.length })),
                          r.hasDecision ? h('span', { className: 'net-tag net-tag-case' }, t('case.list.hasDecision')) : h('span', { className: 'net-tag net-tag-muted' }, t('case.list.noDecision')),
                        ),
                      ),
                    ),
                  ),
      )
      const detail = caseRef
        ? h(CaseDetail, { api, caseRef, caseFrom, t, onCloseCase, onGotoGraph, onOpenCase, onOpenTheory, onGoto, projectCount: (state && state.counts && state.counts.projects) || 0 })
        : full
          ? h('div', { className: 'net-two-detail' }, h(EmptyState, { t, title: t('case.list.title'), hint: t('case.list.search') }))
          : null
      if (!full && caseRef) return h('div', { className: 'net-case-single' }, detail)
      return h('div', { className: 'net-two' }, list, detail)
    }

    // ── 理论页 ──────────────────────────────────────────────────────
    function PackRow({ row, api, expanded, onExpand, busy, actions, enabled, t }) {
      const [detail, setDetail] = React.useState(null)
      const [openCase, setOpenCase] = React.useState(null)
      const [caseBody, setCaseBody] = React.useState(null)
      const [caseErr, setCaseErr] = React.useState(null)
      React.useEffect(() => {
        if (!expanded) return undefined
        let alive = true
        setDetail(null)
        api.lib.show(row.slug).then(
          (d) => alive && setDetail(d),
          (e) => alive && setDetail({ error: String((e && e.message) || e) }),
        )
        return () => {
          alive = false
        }
      }, [expanded, row.slug, api])
      const toggleCase = async (c) => {
        if (openCase === c.file) {
          setOpenCase(null)
          return
        }
        setOpenCase(c.file)
        setCaseBody(null)
        setCaseErr(null)
        try {
          const r = await api.lib.concept(`${row.slug}/${c.file}`)
          setCaseBody(r)
        } catch (e) {
          setCaseErr(String((e && e.message) || e))
        }
      }
      const bp = detail && Array.isArray(detail.blueprints) ? detail.blueprints : []
      const cs = detail && Array.isArray(detail.cases) ? detail.cases : []
      return h(
        'div',
        { className: 'net-card net-card-quiet' },
        h(
          'div',
          { className: 'net-rowline' },
          enabled != null ? h('span', { className: `net-dot ${enabled ? 'net-dot-case' : 'net-dot-project'}`, 'aria-hidden': 'true' }) : null,
          h('span', { className: 'net-text2 net-grow' }, row.title || row.slug),
          h('span', { className: 'net-mono net-muted' }, row.slug),
          row.concepts != null ? h('span', { className: 'net-tag net-tag-muted' }, `${row.concepts} ${t('role.theory')}`) : null,
          h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': expanded ? 'true' : 'false', onClick: onExpand }, expanded ? t('library.collapse') : t('library.expand')),
        ),
        h('div', { className: 'net-actions' }, actions || null),
        expanded
          ? h(
              'div',
              null,
              detail && detail.error
                ? h('div', { className: 'net-alert', role: 'alert' }, detail.error)
                : !detail
                  ? h('div', { className: 'net-muted' }, t('state.loading'))
                  : h(
                      'div',
                      null,
                      h('div', { className: 'net-muted' }, t('library.blueprints')),
                      bp.length
                        ? bp.map((b, i) =>
                            h('div', { key: i, className: 'net-edge' }, h('div', { className: 'net-rowline' }, h('span', { className: 'net-text2 net-grow' }, b.title || b.family || 'blueprint'), h('span', { className: 'net-tag net-tag-muted' }, t('library.slots', { n: (b.slots || []).length })), (b.gaps || []).length ? h('span', { className: 'net-tag net-tag-warn' }, t('library.gaps', { n: (b.gaps || []).length })) : null)),
                          )
                        : h('div', { className: 'net-muted-block' }, t('library.noBlueprints')),
                      h('div', { className: 'net-muted' }, t('library.cases')),
                      cs.length
                        ? cs.map((c) =>
                            h(
                              'div',
                              { key: c.file || c.name, className: 'net-edge' },
                              h(
                                'div',
                                { className: 'net-edge-line' },
                                h('span', { className: 'net-text2 net-grow' }, c.title || c.name || c.file),
                                c.status ? h('span', { className: 'net-tag net-tag-muted' }, c.status) : null,
                                h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': openCase === c.file ? 'true' : 'false', onClick: () => toggleCase(c) }, openCase === c.file ? t('library.readCaseClose') : t('library.readCase')),
                              ),
                              openCase === c.file
                                ? caseErr
                                  ? h('div', { className: 'net-alert', role: 'alert' }, caseErr)
                                  : caseBody
                                    ? h('pre', { className: 'net-pre' }, caseBody.body || caseBody.text || (caseBody.concept && caseBody.concept.body) || JSON.stringify(caseBody).slice(0, 600))
                                    : h('div', { className: 'net-muted' }, t('state.loading'))
                                : null,
                            ),
                          )
                        : h('div', { className: 'net-muted-block' }, t('library.noCases')),
                    ),
            )
          : null,
      )
    }

    function LibraryManager({ api, t, onNotice }) {
      const [ls, reloadLs] = useNet(() => api.lib.state(), [api])
      const [busy, setBusy] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const [checkRes, setCheckRes] = React.useState(null)
      const [evalRes, setEvalRes] = React.useState(null)
      const [openKey, setOpenKey] = React.useState(null)
      const [catalogQ, setCatalogQ] = React.useState('')
      const [catalog, setCatalog] = React.useState(null)
      const [gitUrl, setGitUrl] = React.useState('')
      const [fq, setFq] = React.useState('')
      const data = ls.data
      const act = async (op, extra = '') => {
        if (busy) return false
        setBusy(true)
        setNotice(null)
        try {
          const r = await api.lib.act(op, extra)
          setNotice(r.undo ? { text: r.text, undo: r.undo } : { text: r.text })
          reloadLs()
          return true
        } catch (e) {
          setNotice({ text: String((e && e.message) || e), error: true })
          return false
        } finally {
          setBusy(false)
        }
      }
      const openViz = (slug) => {
        try {
          window.open(libParam(`/okf/viz/${encodeURIComponent(slug)}`), '_blank', 'noopener')
        } catch {
          /* ignore */
        }
      }
      const openSample = () => {
        try {
          window.open('/okf/sample', '_blank', 'noopener')
        } catch {
          /* ignore */
        }
      }
      const runCheck = async () => {
        try {
          setCheckRes(await api.lib.check())
        } catch (e) {
          setNotice({ text: String((e && e.message) || e), error: true })
        }
      }
      const runEval = async () => {
        try {
          setEvalRes(await api.lib.evalRetrieval(false))
        } catch (e) {
          setNotice({ text: String((e && e.message) || e), error: true })
        }
      }
      const searchCatalog = async () => {
        try {
          setCatalog(await api.lib.catalog(catalogQ))
        } catch (e) {
          setNotice({ text: String((e && e.message) || e), error: true })
        }
      }
      if (ls.status === 'error' && !data) return h(ErrorState, { t, message: ls.error, onRetry: reloadLs, scope: '/okf/lib' })
      if (!data) return h(Loading, { t })
      const fqL = fq.trim().toLowerCase()
      const keep = (row) => !fqL || `${row.slug || ''} ${row.title || ''}`.toLowerCase().includes(fqL)
      const local = (data.local || []).filter(keep)
      const downloads = (data.downloads || []).filter(keep)
      const packs = (data.packs || []).filter(keep)
      const activePacks = packs.filter((p) => p.enabled)
      const stopped = packs.filter((p) => !p.enabled)
      const activeConcepts = activePacks.reduce((a, p) => a + (p.concepts || 0), 0)
      const recallOn = Boolean(data.recall && data.recall.on)
      const actionsFor = (row, kind) => {
        const b = [h('button', { key: 'v', type: 'button', className: 'net-btn', onClick: () => openViz(row.slug) }, t('library.viz'))]
        if (kind === 'local') b.push(h('button', { key: 'c', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('collect', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.collect')))
        if (kind === 'downloads') {
          b.push(h('button', { key: 'a', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('adopt', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.adopt')))
          b.push(h('button', { key: 'd', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('drop', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.drop')))
        }
        if (kind === 'local' || kind === 'packs') b.push(h('button', { key: 'n', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('notes', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.notes')))
        if (kind === 'packs') b.push(h('button', { key: 'e', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('disable', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.disable')))
        if (kind === 'disabled') b.push(h('button', { key: 'e', type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('enable', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.enable')))
        return b
      }
      const rowKey = (kind, slug) => `${kind}:${slug}`
      const listRows = (rows, kind, emptyText) => {
        if (!rows.length) return h('div', { className: 'net-muted-block' }, emptyText || (fqL ? t('library.filterEmpty') : t('common.empty')))
        return rows.map((row) =>
          kind === 'packs'
            ? h(PackRow, {
                key: rowKey(kind, row.slug),
                row,
                api,
                enabled: row.enabled,
                t,
                expanded: openKey === rowKey(kind, row.slug),
                onExpand: () => setOpenKey((cur) => (cur === rowKey(kind, row.slug) ? null : rowKey(kind, row.slug))),
                busy,
                actions: actionsFor(row, kind),
              })
            : h(
                'div',
                { key: rowKey(kind, row.slug), className: 'net-card net-card-quiet' },
                h('div', { className: 'net-rowline' }, h('span', { className: 'net-text2 net-grow' }, row.title || row.slug), h('span', { className: 'net-mono net-muted' }, row.slug), row.concepts != null ? h('span', { className: 'net-tag net-tag-muted' }, `${row.concepts}`) : null),
                h('div', { className: 'net-actions' }, actionsFor(row, kind)),
              ),
        )
      }
      return h(
        'div',
        { className: 'net-card' },
        h('div', { className: 'net-muted-block' }, t('library.note')),
        h(
          'div',
          { className: 'net-rowline' },
          h('span', { className: 'net-tag net-tag-ok' }, t('library.summary', { packs: activePacks.length, concepts: activeConcepts })),
          h('span', { className: 'net-tag net-tag-muted' }, `${t('library.local', { n: local.length })} · ${t('library.downloads', { n: downloads.length })} · ${t('library.disabled', { n: stopped.length })}`),
        ),
        h(
          'div',
          { className: 'net-searchbar' },
          h('input', {
            className: 'net-input',
            type: 'search',
            value: fq,
            placeholder: t('library.filterPlaceholder'),
            'aria-label': t('library.filterPlaceholder'),
            onChange: (e) => setFq(e.currentTarget.value),
            onKeyDown: (e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setFq('')
              }
            },
          }),
        ),
        h(
          'div',
          { className: 'net-actions' },
          h('button', { type: 'button', className: 'net-btn', onClick: runCheck }, t('library.check')),
          h('button', { type: 'button', className: 'net-btn', onClick: runEval }, t('library.eval')),
          h(
            'button',
            {
              type: 'button',
              className: 'net-btn',
              'aria-pressed': recallOn ? 'true' : 'false',
              disabled: busy,
              title: recallOn ? t('library.recallOn') : t('library.recallOff'),
              onClick: async () => {
                const ok = await act('recall', `&on=${recallOn ? 0 : 1}`)
                if (ok) onNotice && onNotice(recallOn ? t('library.recallSetOff') : t('library.recallSetOn'))
              },
            },
            `${t('library.recall')}：${recallOn ? t('library.recallOn') : t('library.recallOff')}`,
          ),
          data.sample ? h('button', { type: 'button', className: 'net-btn', onClick: openSample }, t('library.sample')) : null,
          h('button', { type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('open', '&which=lib') }, t('library.openDir')),
        ),
        checkRes
          ? h(
              'div',
              { className: 'net-card net-card-quiet' },
              h('div', { className: `net-tag ${checkRes.fail ? 'net-tag-danger' : checkRes.warn ? 'net-tag-warn' : 'net-tag-ok'}` }, t('library.checkResult', { fail: checkRes.fail || 0, warn: checkRes.warn || 0 })),
              (checkRes.issues || []).slice(0, 8).map((it, i) => h('div', { key: i, className: 'net-muted-block' }, `${it.level || ''} ${it.code || ''} · ${it.path || ''} · ${it.message || ''}`)),
            )
          : null,
        evalRes
          ? h('div', { className: 'net-tag net-tag-muted' }, t('library.evalResult', { cases: evalRes.cases != null ? evalRes.cases : evalRes.total || 0, feasible: evalRes.feasible != null ? evalRes.feasible : '—' }))
          : null,
        (notice || catalog || gitUrl) && notice
          ? h(
              'div',
              { className: notice.error ? 'net-alert' : 'net-notice', role: notice.error ? 'alert' : 'status' },
              h('span', { className: 'net-grow' }, notice.text || ''),
              notice.undo
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'net-btn',
                      disabled: busy,
                      onClick: async () => {
                        await act('restore', `&id=${encodeURIComponent(notice.undo.id)}`)
                        setNotice(null)
                      },
                    },
                    `${t('common.undo')} ${notice.undo.label || ''}`,
                  )
                : null,
              h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => setNotice(null) }, t('common.clear')),
            )
          : null,
        h('h3', { className: 'net-h3' }, t('library.packs', { n: activePacks.length })),
        listRows(activePacks, 'packs'),
        h('h3', { className: 'net-h3' }, t('library.local', { n: local.length })),
        listRows(local, 'local'),
        h('h3', { className: 'net-h3' }, t('library.downloads', { n: downloads.length })),
        listRows(downloads, 'downloads'),
        stopped.length ? h('h3', { className: 'net-h3' }, t('library.disabled', { n: stopped.length })) : null,
        stopped.length ? listRows(stopped, 'disabled') : null,
        h('h3', { className: 'net-h3' }, t('library.addSource')),
        h('div', { className: 'net-muted-block' }, t('library.catalogHint')),
        h(
          'div',
          { className: 'net-searchbar' },
          h('input', {
            className: 'net-input',
            value: catalogQ,
            placeholder: t('library.catalogPlaceholder'),
            'aria-label': t('library.catalogPlaceholder'),
            onChange: (e) => setCatalogQ(e.currentTarget.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter') searchCatalog()
              if (e.key === 'Escape') {
                e.stopPropagation()
                setCatalogQ('')
              }
            },
          }),
          h('button', { type: 'button', className: 'net-btn', onClick: searchCatalog }, t('library.searchCatalog')),
        ),
        catalog
          ? (catalog.rows || []).length
            ? (catalog.rows || []).map((row) =>
                h(
                  'div',
                  { key: row.slug, className: 'net-card net-card-quiet' },
                  h('div', { className: 'net-rowline' }, h('span', { className: 'net-text2 net-grow' }, row.title || row.slug), h('span', { className: 'net-mono net-muted' }, row.slug)),
                  h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', disabled: busy, onClick: () => act('get', `&slug=${encodeURIComponent(row.slug)}`) }, t('library.download'))),
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('library.catalogEmpty'))
          : null,
        h('h3', { className: 'net-h3' }, t('library.git')),
        h(
          'div',
          { className: 'net-searchbar' },
          h('input', {
            className: 'net-input',
            value: gitUrl,
            placeholder: t('library.gitPlaceholder'),
            'aria-label': t('library.gitPlaceholder'),
            onChange: (e) => setGitUrl(e.currentTarget.value),
          }),
          h('button', { type: 'button', className: 'net-btn', disabled: busy || !gitUrl.trim(), onClick: () => act('add-git', `&url=${encodeURIComponent(gitUrl)}`).then((ok) => ok && setGitUrl('')) }, t('library.install')),
        ),
      )
    }

    function TheoryDetail({ api, theoryRef, theoryFrom, t, onCloseTheory, onGotoGraph, onOpenCase, onGoto }) {
      const [s, reload] = useNet(() => api.theory({ ref: theoryRef }), [api, theoryRef])
      const [fullBody, setFullBody] = React.useState(null)
      const [bodyBusy, setBodyBusy] = React.useState(false)
      const [inferredOpen, setInferredOpen] = React.useState(false)
      const backLabel = theoryFrom === 'search' ? t('theory.detail.backSearch') : theoryFrom === 'graph' ? t('theory.detail.backGraph') : theoryFrom === 'project' ? t('theory.detail.backProject') : theoryFrom === 'cases' ? t('theory.detail.backCase') : t('theory.detail.back')
      React.useEffect(() => {
        setFullBody(null)
        setInferredOpen(false)
      }, [theoryRef])
      const expandBody = async () => {
        if (bodyBusy) return
        setBodyBusy(true)
        try {
          const r = await api.theory({ ref: theoryRef, full: 1 })
          if (r && r.theory) setFullBody(r.theory.body || '')
        } catch {
          /* 展开失败保留截断正文 */
        } finally {
          setBodyBusy(false)
        }
      }
      if (s.status === 'error' && !s.data) {
        return h(
          'div',
          null,
          h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseTheory }, backLabel)),
          h(ErrorState, { t, message: s.error, onRetry: reload, scope: 'theory' }),
        )
      }
      if (!s.data) {
        return h(
          'div',
          null,
          h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseTheory }, backLabel)),
          h(Loading, { t }),
        )
      }
      const th = s.data.theory
      const ov = s.data.overlay || { edges: [] }
      const inferredEdges = (ov.edges || []).filter((e) => e.kind === 'aligns_with' || e.kind === 'related')
      const body = fullBody != null ? fullBody : th.body
      const hasRoles = th.influences && th.influences.total > 0
      const cons = th.consultation || { count: 0 }
      return h(
        'div',
        null,
        h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onCloseTheory }, backLabel)),
        h(
          'div',
          { className: 'net-card' },
          h(
            'div',
            { className: 'net-rowline' },
            h('span', { className: 'net-tag net-tag-theory' }, t('role.theory')),
            h('h2', { className: 'net-h2', id: 'net-theory-detail-title', tabIndex: -1, style: { margin: 0 } }, th.title || th.ref),
            h('span', { className: 'net-tag net-tag-muted' }, t('theory.detail.readonly')),
            h('span', { className: 'net-grow' }),
            h('button', { type: 'button', className: 'net-btn', onClick: () => onGotoGraph(`theory:${th.pack}`) }, t('theory.detail.openGraph')),
          ),
          h(
            'div',
            { className: 'net-rowline' },
            th.type ? h('span', { className: 'net-tag net-tag-muted' }, th.type) : null,
            th.status ? h('span', { className: 'net-tag net-tag-muted' }, th.status) : null,
            th.prior ? h('span', { className: 'net-tag net-tag-muted' }, `${t('theory.detail.prior')} ${th.prior}`) : null,
            h(TrustTag, { tier: th.trust && th.trust.tier, t }),
            h('span', { className: 'net-tag net-tag-muted net-mono' }, `${th.pack}@${shortSha(th.digest)}`),
            th.pack_state && th.pack_state.state === 'stale' ? h('span', { className: 'net-tag net-tag-warn' }, t('theory.detail.packVersionStale')) : null,
            h(CopyBtn, { text: th.ref, t, label: t('common.copyPath') }),
          ),
          th.description ? h('div', { className: 'net-text2' }, th.description) : null,
          (th.sources || []).length
            ? h(
                'div',
                { className: 'net-muted-block' },
                `${t('theory.detail.sources')}：`,
                th.sources.map((so, i) =>
                  h(
                    'span',
                    { key: i },
                    i ? ' · ' : '',
                    so.resource && /^https?:\/\//i.test(String(so.resource)) ? h('a', { href: so.resource, target: '_blank', rel: 'noopener noreferrer' }, so.title || so.resource) : h('span', null, so.title || so.resource || ''),
                  ),
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('theory.detail.noSources')),
          h(
            'div',
            { className: 'net-muted-block' },
            `${t('theory.detail.generated')}：${th.generated && th.generated.at ? String(th.generated.at).slice(0, 16).replace('T', ' ') : t('common.notRecorded')} · ${t('theory.detail.verified')}：${(th.verified || []).length}`,
          ),
        ),
        // 正文
        h(
          'section',
          { 'aria-labelledby': 'net-theory-body-h' },
          h('h3', { className: 'net-h2', id: 'net-theory-body-h' }, t('theory.detail.body')),
          h('pre', { className: 'net-pre' }, body || t('common.notRecorded')),
          th.body_truncated && fullBody == null
            ? h(
                'div',
                { className: 'net-actions' },
                h('span', { className: 'net-muted' }, t('theory.detail.bodyTruncated', { n: th.body_total || (th.body || '').length })),
                h('button', { type: 'button', className: 'net-btn', disabled: bodyBusy, onClick: expandBody }, t('theory.detail.expandBody')),
              )
            : null,
        ),
        // 在决定里的影响
        h(
          'section',
          { 'aria-labelledby': 'net-theory-inf-h' },
          h('h3', { className: 'net-h2', id: 'net-theory-inf-h' }, t('theory.detail.influences')),
          hasRoles
            ? h(
                'div',
                null,
                (th.influences.roles || []).map((r) =>
                  h(
                    'div',
                    { key: r.role, className: 'net-card net-card-quiet' },
                    h('div', { className: 'net-rowline' }, h(RoleChip, { role: r.role, t }), h('span', { className: 'net-tag net-tag-muted' }, `×${r.count}`)),
                    r.count === 0
                      ? h('div', { className: 'net-muted-block' }, t('common.notRecorded'))
                      : r.decisions.map((d, i) =>
                          h(
                            'div',
                            { key: i, className: 'net-edge' },
                            h(
                              'div',
                              { className: 'net-edge-line' },
                              h(KindTag, { kind: d.kind, t }),
                              d.kind === 'case'
                                ? h('button', { type: 'button', className: 'net-hit-title', onClick: () => onOpenCase(`case:${d.case_id}`, 'theory') }, d.title || t('theory.detail.caseDecision', { case: shortId(d.case_id || ''), id: d.decision_id || '' }))
                                : h('span', { className: 'net-text2' }, d.title || shortId(d.ref)),
                              d.kind === 'case' && d.decision_id ? h('span', { className: 'net-tag net-tag-muted' }, t('theory.detail.caseDecision', { case: shortId(d.case_id || ''), id: d.decision_id })) : null,
                              h(VerTag, { state: d.version_state, t }),
                              d.trust ? h(TrustTag, { tier: d.trust, t }) : null,
                            ),
                            d.effect ? h('div', { className: 'net-text2' }, `${t('project.decisions.effect')}：${d.effect}`) : null,
                            d.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：“${d.evidence}”`) : null,
                            d.counterfactual ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.counterfactual')}：${d.counterfactual}`) : null,
                            h(
                              'div',
                              { className: 'net-muted-block' },
                              `${t('project.decisions.when')}：${d.decided_at ? String(d.decided_at).slice(0, 16).replace('T', ' ') : t('common.notRecorded')} · ${t('common.recordedAt')}：${d.generated_at ? String(d.generated_at).slice(0, 16).replace('T', ' ') : t('common.notRecorded')}`,
                            ),
                          ),
                        ),
                  ),
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('theory.detail.noInfluence')),
        ),
        // 引用
        h(
          'section',
          { 'aria-labelledby': 'net-theory-cites-h' },
          h('h3', { className: 'net-h2', id: 'net-theory-cites-h' }, t('theory.detail.cites')),
          (th.cites || []).length
            ? th.cites.map((ci, i) =>
                h(
                  'div',
                  { key: i, className: 'net-edge-line' },
                  h('span', { className: `net-tag ${ci.resolved === false ? 'net-tag-danger' : 'net-tag-muted'}` }, ci.resolved === false ? t('common.unresolved') : ci.via),
                  h('span', { className: 'net-mono net-grow' }, ci.ref),
                  ci.title ? h('span', { className: 'net-muted' }, ci.title) : null,
                ),
              )
            : h('div', { className: 'net-muted-block' }, t('theory.detail.noCites')),
          (th.related || []).length
            ? h(
                'div',
                null,
                h('div', { className: 'net-muted' }, t('theory.detail.related')),
                th.related.map((r, i) => h('div', { key: i, className: 'net-edge-line' }, h('span', { className: `net-tag ${r.resolved === false ? 'net-tag-danger' : 'net-tag-muted'}` }, r.resolved === false ? t('common.unresolved') : t('case.detail.via')), h('span', { className: 'net-mono net-grow' }, r.ref), r.title ? h('span', { className: 'net-muted' }, r.title) : null)),
              )
            : null,
        ),
        // 查阅
        h(
          'section',
          { 'aria-labelledby': 'net-theory-cons-h' },
          h('h3', { className: 'net-h2', id: 'net-theory-cons-h' }, t('theory.detail.consultation')),
          h('div', { className: 'net-rowline' }, h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.open')} ${(cons.kinds && cons.kinds.open) || 0} · ${t('project.evidence.search')} ${(cons.kinds && cons.kinds.search) || 0}`), h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.last')} ${cons.last_ts ? String(cons.last_ts).slice(0, 16).replace('T', ' ') : '—'}`), h('span', { className: 'net-tag net-tag-muted' }, `${t('project.evidence.sources')} ${Object.keys(cons.sources || {}).join('/') || t('common.none')}`)),
          h('div', { className: 'net-muted-block' }, t('theory.detail.consultationNote')),
          h(
            'div',
            { className: 'net-actions' },
            h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': inferredOpen ? 'true' : 'false', 'aria-controls': 'net-theory-inferred', onClick: () => setInferredOpen((x) => !x) }, t('theory.detail.inferredSwitch')),
          ),
          inferredOpen
            ? h(
                'div',
                { id: 'net-theory-inferred' },
                h('div', { className: 'net-muted-block' }, t('theory.detail.inferredTag')),
                inferredEdges.length
                  ? inferredEdges.map((e, i) =>
                      h(
                        'div',
                        { key: i, className: 'net-edge' },
                        h(
                          'div',
                          { className: 'net-edge-line' },
                          h('span', { className: 'net-tag net-tag-warn' }, e.kind === 'related' ? t('graph.edge.personal') : t('graph.edge.inferred')),
                          h('span', { className: 'net-mono net-grow' }, e.from === th.ref || e.from === normalizeTheoryRefText(e.from) ? shortId(e.to) : shortId(e.from)),
                          e.by ? h('span', { className: 'net-tag net-tag-muted' }, `${t('graph.by')} ${e.by}`) : null,
                          e.overlay_scope ? h('span', { className: 'net-tag net-tag-muted' }, `${e.overlay_scope.kind}:${shortId(e.overlay_scope.id)}`) : null,
                        ),
                        e.effect || e.note ? h('div', { className: 'net-muted-block' }, e.effect || e.note) : null,
                        (e.evidence || []).length ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：${(e.evidence || []).join('；')}`) : null,
                      ),
                    )
                  : h('div', { className: 'net-muted-block' }, t('theory.detail.noInferred')),
              )
            : null,
        ),
      )
    }
    const normalizeTheoryRefText = (ref) => String(ref || '').replace(/@sha256:[0-9a-f]+/, '')

    function TheoryPage({ api, t, full, theoryRef, theoryFrom, onOpenTheory, onCloseTheory, onGotoGraph, onOpenCase, onOpenSearch, onGoto }) {
      const [idxS, reloadIdx] = useNet(() => api.theory({}), [api])
      const [expandedPack, setExpandedPack] = React.useState('')
      const [pkS, reloadPk] = useNet(() => api.theory({ pack: expandedPack }), [api, expandedPack], { enabled: Boolean(expandedPack) })
      const [libOpen, setLibOpen] = React.useState(false)
      const [onNotice, setOnNotice] = React.useState(null)
      const idx = idxS.data
      const pdata = pkS.data
      const openViz = (slug) => {
        try {
          window.open(libParam(`/okf/viz/${encodeURIComponent(slug)}`), '_blank', 'noopener')
        } catch {
          /* ignore */
        }
      }
      const list = h(
        'div',
        { className: 'net-two-list' },
        h('h2', { className: 'net-h2', id: 'net-theory-list-title', tabIndex: -1 }, t('theory.index.title')),
        idxS.status === 'error' && !idx
          ? h(ErrorState, { t, message: idxS.error, onRetry: reloadIdx, scope: 'theory index' })
          : !idx
            ? h(Loading, { t })
            : h(
                'div',
                null,
                h(
                  'div',
                  { className: 'net-rowline' },
                  h('span', { className: 'net-tag net-tag-theory' }, t('theory.index.packCount', { n: idx.totals ? idx.totals.packs : idx.packs.length, m: idx.totals ? idx.totals.concepts : 0 })),
                  h('span', { className: 'net-grow' }),
                  h('button', { type: 'button', className: 'net-btn', onClick: () => onOpenSearch({ scope: 'theory' }) }, t('theory.index.find')),
                ),
                h('h3', { className: 'net-h3' }, t('theory.index.adopted')),
                h(
                  'div',
                  { className: 'net-actions' },
                  ROLE_KEYS.map((r) => h('button', { key: r, type: 'button', className: 'net-btn', onClick: () => onOpenSearch({ scope: 'theory', filters: { role: r } }), title: `${t('theory.index.roleCounts')} · ${roleLabel(t, r)}` }, `${roleLabel(t, r)} ${(idx.role_totals && idx.role_totals[r]) || 0}`)),
                ),
                (idx.adopted_top || []).length
                  ? idx.adopted_top.map((row) =>
                      h(
                        'div',
                        { key: row.ref, className: 'net-card net-card-quiet' },
                        h(
                          'div',
                          { className: 'net-rowline' },
                          h('button', { type: 'button', className: 'net-hit-title', onClick: () => onOpenTheory(row.ref, 'theory') }, row.title || shortId(row.ref)),
                          h('span', { className: 'net-tag net-tag-theory' }, row.pack),
                          h('span', { className: 'net-tag net-tag-muted' }, t('theory.index.decisionCount', { n: row.decision_count })),
                        ),
                        h(
                          'div',
                          { className: 'net-rowline' },
                          ROLE_KEYS.filter((r) => row.role_counts && row.role_counts[r]).map((r) => h('span', { key: r, className: 'net-tag net-tag-muted' }, `${roleLabel(t, r)} ×${row.role_counts[r]}`)),
                          h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => onOpenTheory(row.ref, 'theory') }, t('library.viz')),
                        ),
                      ),
                    )
                  : h('div', { className: 'net-muted-block' }, t('theory.index.adoptedEmpty')),
                h('h3', { className: 'net-h3' }, t('theory.index.packs')),
                (idx.packs || []).map((p) => {
                  const expanded = expandedPack === p.pack
                  const concepts = pdata && pdata.pack === p.pack ? pdata.concepts || [] : []
                  return h(
                    'div',
                    { key: p.pack, className: 'net-card' },
                    h(
                      'div',
                      { className: 'net-rowline' },
                      h('span', { className: 'net-dot net-dot-theory', 'aria-hidden': 'true' }),
                      h('span', { className: 'net-text2 net-grow' }, p.title || p.pack),
                      h('span', { className: 'net-mono net-muted' }, p.pack),
                      h('span', { className: 'net-tag net-tag-muted' }, `${p.concepts} ${t('role.theory')}`),
                      h('span', { className: 'net-tag ' + (p.state === 'current' ? 'net-tag-ok' : p.state === 'stale' ? 'net-tag-warn' : 'net-tag-danger') }, basisText(t, p.state)),
                    ),
                    h(
                      'div',
                      { className: 'net-muted-block' },
                      `${shortId(p.pack)}@${shortSha(p.digest)}`,
                      p.tiers ? ` · ${t('trust.human-reviewed')} ${p.tiers['human-reviewed'] || 0} · ${t('trust.machine-confirmed')} ${p.tiers['machine-confirmed'] || 0} · ${t('trust.unverified')} ${p.tiers.unverified || 0}` : '',
                    ),
                    h(
                      'div',
                      { className: 'net-actions' },
                      h('button', { type: 'button', className: 'net-btn', onClick: () => openViz(p.pack) }, t('theory.index.viewViz')),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'net-btn',
                          'aria-expanded': expanded ? 'true' : 'false',
                          'aria-controls': 'net-pack-concepts-' + p.pack,
                          onClick: () => setExpandedPack((cur) => (cur === p.pack ? '' : p.pack)),
                        },
                        expanded ? t('theory.index.collapseConcepts') : t('theory.index.expandConcepts'),
                      ),
                    ),
                    expanded
                      ? h(
                          'div',
                          { id: 'net-pack-concepts-' + p.pack },
                          pkS.status === 'error' && !pdata
                            ? h(ErrorState, { t, message: pkS.error, onRetry: reloadPk, scope: 'theory pack' })
                            : !pdata
                              ? h(Loading, { t })
                              : h(
                                  'div',
                                  null,
                                  h('div', { className: 'net-muted' }, t('theory.index.concepts', { n: pdata.total != null ? pdata.total : concepts.length })),
                                  concepts.map((c) =>
                                    h(
                                      'button',
                                      { key: c.ref, type: 'button', className: 'net-row', onClick: () => onOpenTheory(c.ref, 'theory') },
                                      h('span', { className: 'net-rowline' }, h('span', { className: 'net-text2 net-grow' }, c.title), c.type ? h('span', { className: 'net-tag net-tag-muted' }, c.type) : null, c.prior ? h('span', { className: 'net-tag net-tag-muted' }, c.prior) : null, c.influence_count ? h('span', { className: 'net-tag net-tag-project' }, t('theory.index.decisionCount', { n: c.influence_count })) : null),
                                    ),
                                  ),
                                  pdata.truncated ? h('div', { className: 'net-muted-block' }, t('theory.index.truncated', { n: pdata.total || 0 })) : null,
                                ),
                        )
                      : null,
                  )
                }),
                onNotice ? h('div', { className: 'net-notice', role: 'status' }, onNotice) : null,
                h(
                  'div',
                  { className: 'net-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'net-btn',
                      'aria-expanded': libOpen ? 'true' : 'false',
                      'aria-controls': 'net-library-manager',
                      onClick: () => setLibOpen((x) => !x),
                    },
                    `${t('library.title')}（${libOpen ? t('library.close') : t('library.open')}）`,
                  ),
                ),
                libOpen ? h('div', { id: 'net-library-manager' }, h(LibraryManager, { api, t, onNotice: setOnNotice })) : null,
              ),
      )
      const detail = theoryRef
        ? h(TheoryDetail, { api, theoryRef, theoryFrom, t, onCloseTheory, onGotoGraph, onOpenCase, onGoto })
        : full
          ? h('div', { className: 'net-two-detail' }, h(EmptyState, { t, title: t('theory.index.title'), hint: t('theory.index.find') }))
          : null
      if (!full && theoryRef) return h('div', { className: 'net-theory-single' }, detail)
      return h('div', { className: 'net-two' }, list, detail)
    }

    // ── 检索页 ──────────────────────────────────────────────────────
    const EMPTY_FILTERS = { pack: '', family: '', question_key: '', anchor_kind: '', role: '' }
    function SearchPage({ api, t, request, onOpenCase, onOpenTheory, onGoto, state }) {
      const [qInput, setQInput] = React.useState('')
      const [scope, setScope] = React.useState('all')
      const [filters, setFilters] = React.useState(EMPTY_FILTERS)
      const [res, setRes] = React.useState(null)
      const [loading, setLoading] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [searched, setSearched] = React.useState(false)
      const [openAnchor, setOpenAnchor] = React.useState('')
      const seq = React.useRef(0)
      const handledReq = React.useRef(null)
      const lastReq = React.useRef({ q: '', scope: 'all', filters: EMPTY_FILTERS })
      const run = async (over = {}) => {
        const next = {
          q: over.q !== undefined ? over.q : qInput,
          scope: over.scope !== undefined ? over.scope : scope,
          filters: over.filters !== undefined ? over.filters : filters,
        }
        lastReq.current = next
        const cleanF = {}
        for (const [k, v] of Object.entries(next.filters || {})) if (v) cleanF[k] = v
        if (!String(next.q).trim() && next.scope === 'all' && !Object.keys(cleanF).length) {
          setError(t('search.noQuery'))
          setRes(null)
          setSearched(true)
          return
        }
        const id = ++seq.current
        setLoading(true)
        setError(null)
        setSearched(true)
        setOpenAnchor('')
        try {
          const r = await api.search({ q: String(next.q).trim(), scope: next.scope, top: 20, ...cleanF })
          if (seq.current === id) {
            setRes(r)
            setLoading(false)
          }
        } catch (e) {
          if (seq.current === id) {
            setRes(null)
            setError(String((e && e.message) || e))
            setLoading(false)
          }
        }
      }
      React.useEffect(() => {
        if (!request || handledReq.current === request.id) return
        handledReq.current = request.id
        const f = { ...EMPTY_FILTERS, ...(request.filters || {}) }
        const sc = request.scope || 'all'
        const q = request.q || ''
        setQInput(q)
        setScope(sc)
        setFilters(f)
        run({ q, scope: sc, filters: f })
      }, [request])
      React.useEffect(() => () => { seq.current += 1 }, [])
      const submit = (e) => {
        if (e && e.preventDefault) e.preventDefault()
        run({ q: qInput, scope, filters })
      }
      const changeScope = (s) => {
        setScope(s)
        if (searched || String(qInput).trim() || Object.values(filters).some(Boolean)) run({ scope: s })
      }
      const setFilter = (k, v) => {
        const f = { ...filters, [k]: v }
        setFilters(f)
        run({ filters: f })
      }
      const clearFilters = () => {
        setFilters(EMPTY_FILTERS)
        run({ filters: EMPTY_FILTERS })
      }
      const facets = (res && res.facets) || { pack: {}, family: {}, question_key: {}, anchor_kind: {}, role: {} }
      const filterDefs = [
        ['pack', 'search.filter.pack'],
        ['family', 'search.filter.family'],
        ['question_key', 'search.filter.question_key'],
        ['anchor_kind', 'search.filter.anchor_kind'],
        ['role', 'search.filter.role'],
      ]
      const filterOpts = (k) => {
        const opts = Object.keys(facets[k] || {})
        if (filters[k] && !opts.includes(filters[k])) opts.push(filters[k])
        return opts
      }
      const selected = Object.values(filters).filter(Boolean)
      const counts = (res && res.counts) || null
      const hits = (res && res.hits) || []
      const hitByRef = new Map()
      for (const hit of hits) if (hit.ref && !hitByRef.has(hit.ref)) hitByRef.set(hit.ref, hit)
      const groups = ((res && res.groups) || []).map((g) => ({
        key: g.key,
        question_key: g.question_key,
        items: (g.hits || []).map((ref) => (ref == null ? null : hitByRef.get(ref))).filter(Boolean),
      }))
      const inGroup = new Set()
      for (const g of groups) for (const it of g.items) inGroup.add(it)
      const leftovers = hits.filter((hit) => !inGroup.has(hit))
      if (leftovers.length) {
        const unkeyed = groups.find((g) => g.key === '__unkeyed__')
        if (unkeyed) unkeyed.items = unkeyed.items.concat(leftovers)
        else groups.push({ key: '__unkeyed__', question_key: null, items: leftovers })
      }
      const openHit = (hit) => {
        if (hit.kind === 'theory') onOpenTheory(hit.ref, 'search')
        else if (hit.kind === 'case') onOpenCase(hit.ref, 'search')
        else {
          onGoto('project')
          try {
            const el = document.getElementById('net-sec-decisions')
            if (el && el.focus) el.focus()
          } catch {
            /* ignore */
          }
        }
      }
      const renderHit = (hit) => {
        const hrefKey = hit.ref || hit.title
        return h(
          'div',
          { key: hrefKey + ':' + (hit.matched || ''), className: 'net-hit' },
          h(
            'div',
            { className: 'net-rowline' },
            h(KindTag, { kind: hit.kind, t }),
            h('button', { type: 'button', className: 'net-hit-title net-grow', onClick: () => openHit(hit) }, hit.title || shortId(hit.ref || '')),
            h('span', { className: 'net-tag net-tag-muted' }, `${t('search.matched')} ${t('search.match.' + (hit.matched || 'body'))}`),
            hit.question_key_source === 'inferred' ? h('span', { className: 'net-tag net-tag-warn' }, t('case.detail.questionKeyInferred')) : null,
            hit.trust ? h(TrustTag, { tier: hit.trust, t }) : null,
          ),
          h(
            'div',
            { className: 'net-rowline net-muted' },
            hit.question_key ? h('span', { className: 'net-tag net-tag-muted net-mono' }, hit.question_key) : null,
            (hit.roles || []).map((r) => h(RoleChip, { key: r, role: r, t })),
            hit.version ? h('span', { className: 'net-tag net-tag-muted net-mono' }, shortSha(hit.version)) : null,
            hit.pack ? h('span', { className: 'net-tag net-tag-muted' }, hit.pack) : null,
            hit.family ? h('span', { className: 'net-tag net-tag-muted' }, hit.family) : null,
          ),
          hit.description ? h('div', { className: 'net-muted-block' }, String(hit.description).slice(0, 220)) : null,
          hit.snippet ? h('div', { className: 'net-muted-block' }, String(hit.snippet).slice(0, 220)) : null,
          (hit.anchors || []).length
            ? h(
                'div',
                { className: 'net-rowline' },
                hit.anchors.map((a, i) =>
                  h(
                    React.Fragment,
                    { key: (a.ref || a.at || '') + ':' + i },
                    h('span', { className: 'net-tag net-tag-muted' }, anchorKindLabel(t, a.kind)),
                    h('span', { className: 'net-mono net-muted' }, shortPath(a.at || a.ref || '')),
                    a.ref
                      ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': openAnchor === a.ref ? 'true' : 'false', onClick: () => setOpenAnchor((cur) => (cur === a.ref ? '' : a.ref)) }, openAnchor === a.ref ? t('common.less') : t('search.anchorOpen'))
                      : null,
                  ),
                ),
              )
            : null,
          openAnchor && (hit.anchors || []).some((a) => a.ref === openAnchor) ? h(AnchorInline, { api, anchorRef: openAnchor, t }) : null,
        )
      }
      const nextActions = h(
        'div',
        { className: 'net-actions' },
        h('button', { type: 'button', className: 'net-btn', onClick: () => { setScope('all'); run({ scope: 'all' }) } }, t('search.next.changeScope')),
        selected.length ? h('button', { type: 'button', className: 'net-btn', onClick: clearFilters }, t('search.next.clearFilters')) : null,
        h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('cases') }, t('search.next.cases')),
        h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('theory') }, t('search.next.theory')),
      )
      let resultBlock = null
      if (error) {
        resultBlock = h(ErrorState, { t, message: error, onRetry: () => run(lastReq.current), scope: 'search' })
      } else if (loading && !res) {
        resultBlock = h(Loading, { t })
      } else if (searched && res) {
        if (((res.notes || []).length && !res.counts.total) || (res.notes || []).some((n) => String(n).includes('没有当前项目'))) {
          resultBlock = h('div', { className: 'net-degrade', role: 'status' }, (res.notes || []).filter((n) => String(n).includes('没有当前项目') || String(n).includes('知识库')).map((n, i) => h('div', { key: i }, String(n))))
        }
        if (!counts || counts.total === 0) {
          const hint = res.hint
          const filteredOut = hint && hint.code === 'FILTERED_EMPTY'
          resultBlock = h(
            'div',
            null,
            resultBlock,
            h(
              'div',
              { className: 'net-empty', role: 'status' },
              h('p', { className: 'net-h3' }, filteredOut ? t('search.filteredEmpty', { n: counts ? counts.candidates : 0 }) : t('search.empty', { q: res.query || '' })),
              hint && !filteredOut && hint.oov && hint.oov.length ? h('p', { className: 'net-muted' }, t('search.oov', { words: hint.oov.join('、') })) : null,
              hint && filteredOut && hint.oov && hint.oov.length ? h('p', { className: 'net-muted' }, t('search.oov', { words: hint.oov.join('、') })) : null,
              !hint ? h('p', { className: 'net-muted' }, t('search.emptyNoHint')) : null,
              filteredOut ? h('p', { className: 'net-muted' }, `${t('search.matched')}：${t('search.match.filter')} · ${selected.length ? t('search.selected', { n: selected.length }) : t('common.all')}`) : null,
              h('div', { className: 'net-muted' }, t('search.next')),
              nextActions,
            ),
          )
        } else {
          resultBlock = h(
            'div',
            null,
            resultBlock,
            h('div', { className: 'net-muted', 'aria-live': 'polite' }, t('search.results', { n: counts.total, p: counts.project, c: counts.case, t: counts.theory })),
            h('div', { className: 'net-muted-block' }, t('search.lexicalNote')),
            counts.total > counts.shown ? h('div', { className: 'net-muted-block' }, t('search.truncated', { shown: counts.shown, n: counts.total })) : null,
            groups.map((g) =>
              h(
                'div',
                { key: g.key, className: 'net-group' },
                h('div', { className: 'net-group-title' }, g.question_key ? h('span', { className: 'net-mono' }, g.question_key) : t('search.unkeyed'), `（${g.items.length}）`, g.items.some((it) => it.question_key_source === 'inferred') ? h('span', { className: 'net-tag net-tag-warn' }, t('case.detail.questionKeyInferred')) : null),
                g.items.map((hit) => renderHit(hit)),
              ),
            ),
            h('div', { className: 'net-muted-block' }, t('search.note')),
          )
        }
      }
      return h(
        'div',
        null,
        h('h2', { className: 'net-h2', id: 'net-page-title-search', tabIndex: -1 }, t('search.title')),
        h(
          'form',
          { className: 'net-searchbar', onSubmit: submit },
          h('input', {
            className: 'net-input',
            type: 'search',
            value: qInput,
            placeholder: t('search.placeholder'),
            'aria-label': t('search.placeholder'),
            onChange: (e) => setQInput(e.currentTarget.value),
            onKeyDown: (e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setQInput('')
              }
            },
          }),
          h('button', { type: 'submit', className: 'net-btn net-btn-primary' }, t('search.submit')),
        ),
        h(
          'div',
          { className: 'net-scope', role: 'group', 'aria-label': t('search.filters') },
          ['all', 'project', 'case', 'theory'].map((sc) =>
            h('button', { key: sc, type: 'button', className: 'net-btn', 'aria-pressed': scope === sc ? 'true' : 'false', onClick: () => changeScope(sc) }, t('search.scope.' + sc)),
          ),
        ),
        h(
          'div',
          { className: 'net-filterrow' },
          filterDefs.map(([k, lk]) =>
            h(
              'label',
              { key: k, className: 'net-rowline' },
              h('span', { className: 'net-muted' }, t(lk)),
              h(
                'select',
                { className: 'net-select', value: filters[k] || '', 'aria-label': t(lk), onChange: (e) => setFilter(k, e.currentTarget.value) },
                h('option', { value: '' }, t('common.all')),
                filterOpts(k).map((v) => h('option', { key: v, value: v }, v)),
              ),
            ),
          ),
          selected.length ? h('span', { className: 'net-tag net-tag-muted' }, t('search.selected', { n: selected.length })) : null,
          selected.length ? h('button', { type: 'button', className: 'net-btn', onClick: clearFilters }, t('common.clearFilters')) : null,
        ),
        selected.length
          ? h(
              'div',
              { className: 'net-actions' },
              filterDefs
                .filter(([k]) => filters[k])
                .map(([k, lk]) => h('button', { key: k, type: 'button', className: 'net-chip', 'aria-current': 'location', onClick: () => setFilter(k, ''), title: t('common.clear') }, `${t(lk)}：${filters[k]} ×`)),
            )
          : null,
        !searched ? h(EmptyState, { t, title: t('search.title'), hint: t('search.noQuery') }) : null,
        resultBlock,
      )
    }

    // ── 关系页（M2 基础版：分层列 + 简化 SVG + 边清单 + 路径 + overlay 表单） ──
    const NODE_GLYPH = { project: '●', project_decision: '◆', project_concept: '◆', project_anchor: '◇', case: '■', case_decision: '◆', case_anchor: '◇', theory: '▲', unknown: '·' }
    function GraphPage({ api, t, state, graphReq, onOpenCase, onOpenTheory, onGoto }) {
      const current = state && state.current ? state.current : null
      const [rootSel, setRootSel] = React.useState(() => (graphReq && graphReq.root) || '')
      const [extraRoot, setExtraRoot] = React.useState(() => (graphReq && graphReq.root) || '')
      const [depth, setDepth] = React.useState('2')
      const [edgesOn, setEdgesOn] = React.useState({ evidence: true, refs: false, inferred: false, personal: false })
      const [expand, setExpand] = React.useState([])
      const [pathFrom, setPathFrom] = React.useState('')
      const [pathTo, setPathTo] = React.useState('')
      const [pathQuery, setPathQuery] = React.useState({ from: '', to: '' })
      const [selectedNode, setSelectedNode] = React.useState('')
      const [selectedEdge, setSelectedEdge] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [form, setForm] = React.useState({ from: '', to: '', kind: 'aligns_with', note: '', evidence: '' })
      const handledReq = React.useRef(null)
      React.useEffect(() => {
        if (!graphReq || handledReq.current === graphReq.id) return
        handledReq.current = graphReq.id
        const r = graphReq.root || ''
        setRootSel(r)
        if (r.startsWith('case:') || r.startsWith('theory:')) setExtraRoot(r)
        setExpand([])
        setPathQuery({ from: '', to: '' })
        setPathFrom('')
        setPathTo('')
        setSelectedNode('')
        setSelectedEdge('')
        setNotice('')
      }, [graphReq])
      const edgeKey = Object.keys(edgesOn).filter((k) => edgesOn[k]).join(',')
      const expandKey = expand.join(',')
      const rootParam = rootSel || ''
      const enabled = Boolean(rootSel || current)
      const [g, reloadG] = useNet(
        () =>
          api.graph({
            root: rootParam || undefined,
            depth: depth || '2',
            edges: edgeKey || 'evidence',
            expand: expandKey || undefined,
            from: pathQuery.from || undefined,
            to: pathQuery.to || undefined,
            limit: 80,
          }),
        [api, rootSel, depth, edgeKey, expandKey, pathQuery.from, pathQuery.to],
        { enabled },
      )
      if (!enabled) {
        return h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-page-title-graph', tabIndex: -1 }, t('graph.title')),
          h('p', { className: 'net-muted' }, t('graph.note')),
          h(
            EmptyState,
            { t, title: t('graph.noRoot'), hint: t('graph.note') },
            h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('cases') }, t('page.cases')), h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('theory') }, t('page.theory')), h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('project') }, t('page.project'))),
          ),
        )
      }
      if (g.status === 'error' && !g.data) {
        return h('div', null, h('h2', { className: 'net-h2', id: 'net-page-title-graph', tabIndex: -1 }, t('graph.title')), h(ErrorState, { t, message: g.error, onRetry: reloadG, scope: 'graph' }))
      }
      if (!g.data) return h('div', null, h('h2', { className: 'net-h2', id: 'net-page-title-graph', tabIndex: -1 }, t('graph.title')), h(Loading, { t }))
      const data = g.data
      const nodes = data.nodes || []
      const edges = data.edges || []
      const nodeByRef = new Map(nodes.map((n) => [n.ref, n]))
      const rootRef = data.root || (rootSel || (current ? 'project:' + current.project_id : ''))
      const rootKind = data.root_kind || (rootSel.startsWith('case:') ? 'case' : rootSel.startsWith('theory:') ? 'theory' : 'project')
      const layerLabel = (layer) => {
        const key = `graph.layer.${rootKind}.${layer}`
        const v = t(key)
        return v === key ? `L${layer}` : v
      }
      const rawLayers = (data.layers && data.layers.length ? data.layers : (() => {
        const m = new Map()
        for (const n of nodes) {
          if (!m.has(n.layer)) m.set(n.layer, [])
          m.get(n.layer).push(n.ref)
        }
        return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([layer, refs]) => ({ layer, nodes: refs }))
      })()).map((l) => ({ layer: l.layer, label: layerLabel(l.layer), refs: (l.nodes || []).filter((r) => nodeByRef.has(r)) })).filter((l) => l.refs.length)
      const layerIndex = new Map()
      const rowIndex = new Map()
      rawLayers.forEach((l, i) => {
        l.refs.forEach((r, j) => {
          layerIndex.set(r, i)
          rowIndex.set(r, j)
        })
      })
      const colW = 200
      const rowH = 42
      const rowCount = Math.max(1, ...rawLayers.map((l) => l.refs.length))
      const svgW = Math.max(1, rawLayers.length) * colW
      const svgH = rowCount * rowH + 24
      const edgePaths = []
      for (const e of edges) {
        const li = layerIndex.get(e.from)
        const lj = layerIndex.get(e.to)
        if (li == null || lj == null) continue
        const y1 = rowIndex.get(e.from) * rowH + 21
        const y2 = rowIndex.get(e.to) * rowH + 21
        const x1 = li * colW + 170
        const x2 = lj * colW + 10
        const d = li === lj ? `M ${x1} ${y1} C ${x1 + 30} ${y1 - 16}, ${x2 - 30} ${y2 - 16}, ${x2} ${y2}` : `M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`
        edgePaths.push({ id: e.id, d, cls: 'e-' + e.kind })
      }
      const rootScope = rootSel.startsWith('case:')
        ? { kind: 'case', id: rootSel.slice(5) }
        : rootSel.startsWith('theory:')
          ? { kind: 'theory', id: rootSel.slice(7).split('/')[0] }
          : current
            ? { kind: 'project', id: current.project_id }
            : null
      const rootOpts = []
      if (current) rootOpts.push({ value: '', label: t('graph.rootCurrent', { name: current.name || shortId(current.project_id) }) })
      for (const r of [extraRoot, rootSel]) {
        if (!r || rootOpts.some((o) => o.value === r)) continue
        const isCase = r.startsWith('case:')
        const label = isCase ? t('graph.rootCase', { title: shortId(r.slice(5)) }) : r.startsWith('theory:') ? t('graph.rootTheory', { name: r.slice(7).split('/')[0] }) : r
        rootOpts.push({ value: r, label })
      }
      const selectedN = selectedNode ? nodeByRef.get(selectedNode) : null
      const nonContains = edges.filter((e) => e.group !== 'contains')
      const toggleEdge = (k) => {
        if (k === 'evidence') {
          setEdgesOn((cur) => ({ ...cur, evidence: !cur.evidence }))
        } else {
          setEdgesOn((cur) => ({ ...cur, [k]: !cur[k] }))
        }
      }
      const showNode = (ref) => {
        setSelectedNode((cur) => (cur === ref ? '' : ref))
        setSelectedEdge('')
      }
      const expandNode = (ref) => {
        setExpand((cur) => (cur.includes(ref) ? cur : cur.concat(ref)))
      }
      const openNodePage = (node) => {
        if (!node) return
        if (node.kind === 'project' || node.kind === 'project_decision' || node.kind === 'project_concept' || node.kind === 'project_anchor') onGoto('project')
        else if (node.kind === 'case' || node.kind === 'case_decision' || node.kind === 'case_anchor') onOpenCase(String(node.ref).replace(/#.*$/, ''), 'graph')
        else if (node.kind === 'theory') onOpenTheory(node.ref, 'graph')
      }
      const submitEdge = async () => {
        if (!rootScope) {
          setNotice(t('graph.noRoot'))
          return
        }
        const from = form.from || rootRef
        const to = form.to
        if (!from || !to) {
          setNotice(t('graph.pickNodes'))
          return
        }
        const ev = splitEvidence(form.evidence)
        if (form.kind === 'aligns_with' && !ev.length) {
          setNotice(t('graph.evidenceRequired'))
          return
        }
        try {
          await api.overlay({
            scope: rootScope,
            op: 'add_edge',
            edge: {
              from,
              to,
              kind: form.kind,
              ...(form.note.trim() ? { note: form.note.trim() } : {}),
              ...(ev.length ? { evidence: ev } : {}),
            },
          })
          setNotice('')
          setForm((f) => ({ ...f, to: '', note: '', evidence: '' }))
          reloadG()
        } catch (err) {
          setNotice(t('graph.overlayError', { message: String((err && err.message) || err) }))
        }
      }
      const deleteEdge = async (e) => {
        const scope = e.overlay_scope || rootScope
        if (!scope) return
        try {
          await api.overlay({ scope, op: 'remove_edge', edge: { from: e.from, to: e.to, kind: e.kind } })
          setNotice('')
          setSelectedEdge('')
          reloadG()
        } catch (err) {
          setNotice(t('graph.overlayError', { message: String((err && err.message) || err) }))
        }
      }
      const applyPath = () => {
        if (!pathFrom || !pathTo) {
          setNotice(t('graph.pickNodes'))
          return
        }
        setNotice('')
        setPathQuery({ from: pathFrom, to: pathTo })
      }
      const clearPath = () => {
        setPathFrom('')
        setPathTo('')
        setPathQuery({ from: '', to: '' })
      }
      const edgeGroupTag = (e) => {
        const labels = { contains: t('graph.group.contains'), evidence: t('graph.group.evidence'), refs: t('graph.group.refs'), inferred: t('graph.group.inferred'), personal: t('graph.group.personal') }
        const cls = e.group === 'inferred' || e.group === 'personal' ? 'net-tag-warn' : e.group === 'evidence' ? 'net-tag-project' : 'net-tag-muted'
        return h('span', { className: `net-tag ${cls}` }, labels[e.group] || e.group)
      }
      const edgeKindLabel = (e) => {
        const key = 'graph.edgeKind.' + e.kind
        const v = t(key)
        return v === key ? e.kind : v
      }
      const titleOf = (ref) => {
        const n = nodeByRef.get(ref)
        return n ? n.title : shortId(ref)
      }
      const pathEl = data.path
        ? h(
            'div',
            { className: 'net-card net-card-quiet' },
            h('div', { className: 'net-rowline' }, h('span', { className: 'net-tag net-tag-muted' }, t('graph.path')), h('span', { className: 'net-mono net-muted' }, `${shortId(data.path.from || '')} → ${shortId(data.path.to || '')}`)),
            data.path.found
              ? h(
                  'div',
                  null,
                  h('div', { className: 'net-text2' }, (data.path.nodes || []).map((r) => titleOf(r)).join(' → ')),
                  h('div', { className: 'net-muted-block' }, `${t('graph.pathNodes')} ${(data.path.nodes || []).length} · ${t('graph.pathEdges')} ${(data.path.edges || []).length}`),
                )
              : h('div', { className: 'net-muted-block' }, data.path.note || t('graph.noPath')),
          )
        : null
      const graphCols = h(
        'div',
        { className: 'net-graphcols' },
        h(
          'div',
          { className: 'net-graphcols-inner', style: { width: svgW, minHeight: svgH } },
          h(
            'svg',
            { className: 'net-svg', width: svgW, height: svgH, viewBox: `0 0 ${svgW} ${svgH}`, 'aria-hidden': 'true', focusable: 'false' },
            edgePaths.map((p) => h('path', { key: p.id, d: p.d, className: p.cls, fill: 'none' })),
          ),
          h(
            'div',
            { style: { display: 'flex', position: 'relative', zIndex: 1 } },
            rawLayers.map((l) =>
              h(
                'div',
                { key: l.layer, className: 'net-gcol' },
                h('div', { className: 'net-gcolhead' }, l.label),
                l.refs.map((ref) => {
                  const n = nodeByRef.get(ref)
                  return h(
                    'div',
                    { key: ref, className: 'net-gslot' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: `net-gnode${n.unresolved ? ' net-gnode-unresolved' : ''}`,
                        'aria-current': selectedNode === ref ? 'location' : undefined,
                        'aria-expanded': n.expandable ? (n.expanded ? 'true' : 'false') : undefined,
                        title: n.ref,
                        onClick: () => showNode(ref),
                      },
                      h('span', { className: `net-dot net-dot-${n.role_color || 'project'}`, 'aria-hidden': 'true' }),
                      h('span', { className: 'glyph', 'aria-hidden': 'true' }, NODE_GLYPH[n.kind] || '·'),
                      h('span', { className: 't' }, n.title || shortId(ref)),
                    ),
                  )
                }),
              ),
            ),
          ),
        ),
      )
      const graphList = h(
        'div',
        { className: 'net-graphlist' },
        rawLayers.map((l) =>
          h(
            'div',
            { key: l.layer },
            h('div', { className: 'net-gcolhead' }, l.label),
            l.refs.map((ref) => {
              const n = nodeByRef.get(ref)
              return h(
                'div',
                { key: ref, className: 'net-glist-row' },
                h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-current': selectedNode === ref ? 'location' : undefined, onClick: () => showNode(ref) }, `${NODE_GLYPH[n.kind] || '·'} ${n.title || shortId(ref)}`),
                n.unresolved ? h('span', { className: 'net-tag net-tag-warn' }, t('common.unresolved')) : null,
              )
            }),
            edges
              .filter((e) => layerIndex.get(e.from) === l.layer)
              .map((e) => h('div', { key: e.id, className: 'net-glist-edge' }, `${titleOf(e.from)} —${edgeKindLabel(e)}${e.role ? `(${roleLabel(t, e.role)})` : ''}→ ${titleOf(e.to)}`)),
          ),
        ),
      )
      const nodeDetail = selectedN
        ? h(
            'div',
            { className: 'net-card net-card-quiet' },
            h('div', { className: 'net-rowline' }, h('span', { className: 'net-h3' }, t('graph.nodeDetail')), h('span', { className: `net-tag net-tag-${selectedN.role_color || 'project'}` }, selectedN.kind), selectedN.unresolved ? h('span', { className: 'net-tag net-tag-warn' }, t('common.unresolved')) : null),
            h('div', { className: 'net-text2' }, selectedN.title),
            h('div', { className: 'net-mono net-muted' }, selectedN.ref),
            selectedN.subtitle ? h('div', { className: 'net-muted-block' }, selectedN.subtitle) : null,
            selectedN.source && selectedN.source.path ? h('div', { className: 'net-mono net-muted' }, `${selectedN.source.path}${selectedN.source.at ? ' · ' + selectedN.source.at : ''}`) : null,
            h(
              'div',
              { className: 'net-actions' },
              h(CopyBtn, { text: selectedN.ref, t, label: t('common.copyPath') }),
              selectedN.expandable && !selectedN.expanded ? h('button', { type: 'button', className: 'net-btn', onClick: () => expandNode(selectedN.ref) }, selectedN.kind === 'case' ? t('graph.expandCase') : t('graph.expandAnchors')) : null,
              h('button', { type: 'button', className: 'net-btn', onClick: () => openNodePage(selectedN) }, t('graph.openInPage')),
            ),
          )
        : null
      const edgeListEl = h(
        'div',
        null,
        h('h3', { className: 'net-h3' }, t('graph.edgeList')),
        nonContains.length === 0
          ? h('div', { className: 'net-muted-block' }, t('graph.noEdges'))
          : nonContains.map((e) =>
              h(
                'div',
                { key: e.id, className: 'net-edge' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'net-row',
                    'aria-expanded': selectedEdge === e.id ? 'true' : 'false',
                    'aria-controls': 'net-edge-detail-' + e.id,
                    onClick: () => {
                      setSelectedEdge((cur) => (cur === e.id ? '' : e.id))
                      setSelectedNode('')
                    },
                  },
                  h(
                    'span',
                    { className: 'net-edge-line' },
                    edgeGroupTag(e),
                    e.inferred ? h('span', { className: 'net-tag net-tag-warn' }, t('graph.inferredTag')) : null,
                    h('span', { className: 'net-text2' }, titleOf(e.from)),
                    h('span', { className: 'net-muted' }, '—' + edgeKindLabel(e) + (e.role ? `(${roleLabel(t, e.role)})` : '') + '→'),
                    h('span', { className: 'net-text2' }, titleOf(e.to)),
                    e.resolved === false ? h('span', { className: 'net-tag net-tag-danger' }, t('common.unresolved')) : null,
                  ),
                ),
                selectedEdge === e.id
                  ? h(
                      'div',
                      { id: 'net-edge-detail-' + e.id, className: 'net-card net-card-quiet' },
                      h('div', { className: 'net-muted' }, t('graph.edgeDetail')),
                      h('div', { className: 'net-mono net-muted' }, `${shortId(e.from)} → ${shortId(e.to)}`),
                      e.role ? h('div', { className: 'net-rowline' }, h(RoleChip, { role: e.role, t }), h(VerTag, { state: e.version_state, t })) : null,
                      e.effect ? h('div', { className: 'net-text2' }, `${t('project.decisions.effect')}：${e.effect}`) : null,
                      e.evidence ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.evidence')}：${Array.isArray(e.evidence) ? e.evidence.join('；') : e.evidence}`) : null,
                      e.counterfactual ? h('div', { className: 'net-muted-block' }, `${t('project.decisions.counterfactual')}：${e.counterfactual}`) : null,
                      e.inferred ? h('div', { className: 'net-muted-block' }, `${t('graph.inferredTag')} · ${t('graph.by')} ${e.by || '—'} · ${t('graph.at')} ${e.at ? String(e.at).slice(0, 16).replace('T', ' ') : '—'}${e.overlay_scope ? ` · ${e.overlay_scope.kind}:${shortId(e.overlay_scope.id)}` : ''}`) : null,
                      e.via ? h('div', { className: 'net-muted-block' }, `${t('case.detail.via')} ${e.via}`) : null,
                      h(
                        'div',
                        { className: 'net-actions' },
                        h(CopyBtn, { text: `${e.from} -> ${e.to}`, t, label: t('graph.backToSource') }),
                        e.inferred && e.overlay_scope ? h('button', { type: 'button', className: 'net-btn', onClick: () => deleteEdge(e) }, t('graph.delete')) : null,
                      ),
                    )
                  : null,
              ),
            ),
      )
      const addForm = rootScope
        ? h(
            'div',
            { className: 'net-card' },
            h('h3', { className: 'net-h3' }, t('graph.addEdge')),
            h('div', { className: 'net-muted-block' }, t('graph.addEdgeNote')),
            h(
              'div',
              { className: 'net-overlayform' },
              h(
                'label',
                null,
                `${t('graph.from')}（${t('graph.pickNodes')}）`,
                h(
                  'select',
                  { className: 'net-select', value: form.from || rootRef, onChange: (e) => setForm((f) => ({ ...f, from: e.currentTarget.value })) },
                  rootOpts.length ? h('option', { value: rootRef }, `${titleOf(rootRef)}（${shortId(rootRef)}）`) : null,
                  nodes.filter((n) => n.ref !== rootRef).map((n) => h('option', { key: n.ref, value: n.ref }, `${n.title || shortId(n.ref)} · ${shortId(n.ref)}`)),
                ),
              ),
              h(
                'label',
                null,
                t('graph.to'),
                h(
                  'select',
                  { className: 'net-select', value: form.to, onChange: (e) => setForm((f) => ({ ...f, to: e.currentTarget.value })) },
                  h('option', { value: '' }, t('nav.chooseProject')),
                  nodes.map((n) => h('option', { key: n.ref, value: n.ref }, `${n.title || shortId(n.ref)} · ${shortId(n.ref)}`)),
                ),
              ),
              h(
                'label',
                null,
                t('graph.kind.label'),
                h(
                  'select',
                  { className: 'net-select', value: form.kind, onChange: (e) => setForm((f) => ({ ...f, kind: e.currentTarget.value })) },
                  h('option', { value: 'aligns_with' }, t('graph.kind.aligns_with')),
                  h('option', { value: 'related' }, t('graph.kind.related')),
                ),
              ),
              h('label', null, t('graph.note.label'), h('input', { className: 'net-input', value: form.note, maxLength: 500, onChange: (e) => setForm((f) => ({ ...f, note: e.currentTarget.value })) })),
              h('label', null, t('graph.evidence.label'), h('textarea', { className: 'net-textarea', value: form.evidence, onChange: (e) => setForm((f) => ({ ...f, evidence: e.currentTarget.value })) })),
              notice ? h('div', { className: 'net-alert', role: 'alert' }, notice) : null,
              h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn net-btn-primary', onClick: submitEdge }, t('graph.add'))),
            ),
          )
        : null
      const notes = (data.notes || []).filter((n) => String(n).includes('overlay'))
      return h(
        'div',
        null,
        h('h2', { className: 'net-h2', id: 'net-page-title-graph', tabIndex: -1 }, t('graph.title')),
        h('p', { className: 'net-muted' }, `${t('graph.note')} ${t('graph.sameQuestionNote')}`),
        notes.length ? h('div', { className: 'net-degrade', role: 'status' }, notes.map((n, i) => h('div', { key: i }, String(n)))) : null,
        data.limits && data.limits.truncated ? h('div', { className: 'net-degrade', role: 'status' }, t('graph.truncated', { nodes: data.limits.omitted_nodes || 0, edges: data.limits.omitted_edges || 0 })) : null,
        h(
          'div',
          { className: 'net-card' },
          h(
            'div',
            { className: 'net-filterrow' },
            rootOpts.length > 1 || rootOpts.length === 1
              ? h(
                  'label',
                  { className: 'net-rowline' },
                  h('span', { className: 'net-muted' }, t('graph.root')),
                  h(
                    'select',
                    { className: 'net-select', value: rootOpts.some((o) => o.value === rootSel) ? rootSel : rootOpts[0] ? rootOpts[0].value : '', 'aria-label': t('graph.root'), onChange: (e) => setRootSel(e.currentTarget.value) },
                    rootOpts.map((o) => h('option', { key: o.value, value: o.value }, o.label)),
                  ),
                )
              : null,
            h(
              'label',
              { className: 'net-rowline' },
              h('span', { className: 'net-muted' }, t('graph.depth')),
              h(
                'select',
                { className: 'net-select', value: depth, 'aria-label': t('graph.depth'), onChange: (e) => setDepth(e.currentTarget.value) },
                ['1', '2', '3'].map((d) => h('option', { key: d, value: d }, d)),
              ),
            ),
            h('span', { className: 'net-muted' }, t('graph.edges')),
            ['evidence', 'refs', 'inferred', 'personal'].map((k) => h('button', { key: k, type: 'button', className: 'net-btn', 'aria-pressed': edgesOn[k] ? 'true' : 'false', onClick: () => toggleEdge(k) }, t('graph.edge.' + k))),
            h('span', { className: 'net-tag net-tag-muted' }, t('graph.nodes', { n: nodes.length })),
            h('span', { className: 'net-tag net-tag-muted' }, t('graph.edgesCount', { n: edges.length })),
          ),
          h(
            'div',
            { className: 'net-filterrow' },
            h('span', { className: 'net-muted' }, t('graph.path')),
            h(
              'select',
              { className: 'net-select', value: pathFrom, 'aria-label': t('graph.from'), onChange: (e) => setPathFrom(e.currentTarget.value) },
              h('option', { value: '' }, `${t('graph.from')}…`),
              nodes.map((n) => h('option', { key: n.ref, value: n.ref }, n.title || shortId(n.ref))),
            ),
            h('span', { className: 'net-muted' }, '→'),
            h(
              'select',
              { className: 'net-select', value: pathTo, 'aria-label': t('graph.to'), onChange: (e) => setPathTo(e.currentTarget.value) },
              h('option', { value: '' }, `${t('graph.to')}…`),
              nodes.map((n) => h('option', { key: n.ref, value: n.ref }, n.title || shortId(n.ref))),
            ),
            h('button', { type: 'button', className: 'net-btn', onClick: applyPath }, t('graph.findPath')),
            pathQuery.from || pathQuery.to ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: clearPath }, t('common.clear')) : null,
          ),
          pathEl,
        ),
        graphCols,
        graphList,
        selectedN ? nodeDetail : null,
        edgeListEl,
        addForm,
      )
    }

    // ── 旧库管理里的只读包列表与侧栏图标 ──────────────────────────────
    function LibraryIcon({ size = 16 } = {}) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M3.2 2.6h5.1l3.5 3.5v7.3a.8.8 0 0 1-.8.8H3.2a.8.8 0 0 1-.8-.8V3.4a.8.8 0 0 1 .8-.8Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }),
        h('path', { d: 'M8.3 2.6V6h3.5', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }),
        h('path', { d: 'M5 9h6M5 11.3h4', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }),
      )
    }

    function Panel({ sessionId, t }) {
      return h(NetApp, { sessionId, layout: 'panel', t })
    }
    function KnowledgeView({ sessionId, t }) {
      return h(NetApp, { sessionId, layout: 'full', t })
    }
    function Chip({ sessionId, open, t: tProp }) {
      const t = useT(tProp)
      return h(
        'button',
        {
          type: 'button',
          className: 'net-btn net-btn-quiet',
          title: t('nav.guideDesc'),
          onClick: () => {
            try {
              open()
            } catch {
              /* 打不开就安静失败，chip 仍可用 */
            }
          },
        },
        h('span', { className: 'net-dot net-dot-project', 'aria-hidden': 'true' }),
        t('nav.chip'),
      )
    }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'locale'],
      apply(ctx) {
        const open = () => {
          try {
            ctx.sidebarRight.openResource(PANEL_URI)
          } catch {
            /* 打不开就安静地失败，chip 本身仍然可用 */
          }
        }
        // 字典先注册（中英同键），再 bind；slot 的 title/guide/label 也走字典。
        ctx.effect(() => ctx.locale.register('dsh-cobweb', { zh, en }), 'dsh-cobweb: locale')
        let t = fallbackT
        try {
          const bound = ctx.locale.bind('dsh-cobweb')
          if (typeof bound === 'function') t = bound
        } catch {
          /* 宿主没有 locale 服务时回退中文（不白屏） */
        }
        ctx.effect(
          () =>
            ctx.sidebarRightTabs.register({
              id: TAB_ID,
              kind: 'scribe',
              patterns: ['dsh-resource://cobweb/**'],
              priority: 'builtin',
              canOpen: (address) => String(address).startsWith('dsh-resource://cobweb/'),
              title: () => t('nav.title'),
              icon: (size) => h(LibraryIcon, { size }),
              guide: [
                {
                  id: 'library',
                  order: 12,
                  title: () => t('nav.guideTitle'),
                  icon: LibraryIcon,
                  description: () => t('nav.guideDesc'),
                },
              ],
            }),
          'dsh-cobweb: sidebar tab',
        )
        ctx.slots.inject('sidebar.right.pane.tab', () =>
          ctx.slots.register(
            {
              name: 'sidebar.right.pane.tab',
              key: TAB_ID,
              locale: 'dsh-cobweb',
              inject: (sessionId) => ({ sessionId }),
            },
            Panel,
          ),
        )
        ctx.slots.inject('conversation.view', () =>
          ctx.slots.register(
            {
              name: 'conversation.view',
              id: 'scribe-knowledge',
              order: 50, // 排在 对话/轨迹/上下文/编队/统计 后面
              locale: 'dsh-cobweb',
              label: () => t('nav.title'),
              inject: (sessionId) => ({ sessionId }),
            },
            KnowledgeView,
          ),
        )
        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register(
            {
              name: 'conversation.composer.dock',
              id: TAB_ID,
              order: 5,
              locale: 'dsh-cobweb',
              inject: (sessionId) => ({ sessionId, open }),
            },
            Chip,
          ),
        )
      },
    }
  },
})
