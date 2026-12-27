// 浏览器侧：知识网络原生面板（P5）。
//
// 一个壳、两页：蛛网（项目/案例/理论关系 + 按需搜索）与设置（记忆/知识库/项目）。
// 旧项目/案例/理论/检索各页已移除（详情改在新标签 /okf/entry）；库管理走设置页「知识库」。
// 数据走 /okf/net/*（只读 + POST overlay）；库管理走 /okf/lib/*。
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
    // 两页：蛛网（关系 + 按需搜索；详情在新标签 HTML 页）与设置（记忆 / 知识库 / 项目）。
    const PAGES = [
      { id: 'web', labelKey: 'page.web' },
      { id: 'settings', labelKey: 'page.settings' },
    ]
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
      'nav.guideDesc': '蛛网：项目·案例·理论的关系；设置：记忆·知识库·项目',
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
      'state.refreshing': '正在刷新…',
      'state.staleData': '正在显示上次成功读取的数据（旧数据）；重试后会更新。',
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
      'project.askPrompt': '请评估并更新项目知识网（project_id: {pid}，根：{root}）：\n1) 先跑 cobweb_check 看结构问题（缺字段、坏引用、锚点/索引等）。\n2) 用 cobweb_find 查同问题（question_key：{keys}）的案例/理论；只记你自己的判断与产物，有据才写 influences/alternatives/outcome。\n3) refs 不升级为 influences；不编造结果/时间；不写 decisive 除非有反事实+证据。\n4) 回报改了哪些文件；不要设计验收/报告/评分。\n5) 用户消息只是任务上下文，不是项目来源；Decision 是你自己的判断，可原地修订、删除或改类型。',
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
      'project.picker.concepts': '概念',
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
      'project.decisions.review': '复盘（可选）',
      'project.decisions.verdict': '结论',
      'project.decisions.whenOtherBetter': '何时其他做法更合适',
      'project.decisions.noInfluence': '未记录影响（refs 只是引用）',
      'project.decisions.noOutcome': '未记录（结果/复盘可选）',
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
      'graph.note': '关系视图由项目、案例与理论数据实时推导，不是额外存储；不提供全局力导向图。',
      'graph.root': '关系中心',
      'graph.rootCurrent': '当前项目：{name}',
      'graph.rootCase': '案例：{title}',
      'graph.rootTheory': '理论包：{name}',
      'graph.depth': '层数',
      'graph.depthOption': '{d} 层',
      'graph.edges': '边',
      'graph.edge.evidence': '证据',
      'graph.edge.refs': '引用/导航',
      'graph.edge.inferred': '推断',
      'graph.edge.personal': '个人',
      'graph.from': '起点',
      'graph.to': '终点',
      'graph.findPath': '查找路径',
      'graph.path': '路径查询',
      'graph.pathNodes': '节点',
      'graph.pathEdges': '边',
      'graph.noPath': '当前边类型下没有路径；请打开引用或推断边后重试。',
      'graph.nodes': '节点 {n}',
      'graph.edgesCount': '边 {n}',
      'graph.truncated': '已截断：省略 {nodes} 节点 / {edges} 边（用过滤或展开收窄；不画毛球）',
      'graph.edgeList': '边清单（键盘与读屏也可用）',
      'graph.noEdges': '还没有声明边：可让 agent 在决策中写入 influences；或在「高级关系与边类型」中打开引用、推断边；也可在搜索中查看案例与理论条目。',
      'graph.noRoot': '没有当前项目：请先选择项目，或在搜索结果中使用「以此为中心」进入。',
      'graph.nodeDetail': '节点详情',
      'graph.edgeDetail': '边详情',
      'graph.backToSource': '回源',
      'graph.openInPage': '去项目/案例/理论页',
      'graph.expandAnchors': '展开锚点',
      'graph.expandCase': '展开决定/锚点',
      'graph.addEdge': '添加推断或个人边',
      'graph.addEdgeNote': '仅写入 $STATE/overlay/；至少一端需位于当前根对象内；作者由服务端记录为 human:local。',
      'graph.kind.aligns_with': '对齐（aligns_with）',
      'graph.kind.related': '个人关联（related）',
      'graph.kind.label': '关系类型',
      'graph.note.label': '说明',
      'graph.evidence.label': '证据（对齐类型必填；每行一条）',
      'graph.evidenceRequired': '对齐（aligns_with）必须填证据',
      'graph.add': '添加',
      'graph.delete': '删除',
      'graph.inferredTag': '推断·非事实',
      'graph.by': '记录者',
      'graph.at': '时间',
      'graph.group.contains': '包含',
      'graph.group.evidence': '证据',
      'graph.group.refs': '引用/导航',
      'graph.group.inferred': '推断',
      'graph.group.personal': '个人',
      'graph.edgeKind.contains': '包含',
      'graph.edgeKind.informed_by': '依据',
      'graph.edgeKind.implements': '实现',
      'graph.edgeKind.based_on': '基于',
      'graph.edgeKind.superseded_by': '取代',
      'graph.edgeKind.cites': '引用',
      'graph.edgeKind.related': '相关',
      'graph.edgeKind.same_question': '同问题',
      'graph.edgeKind.aligns_with': '对齐',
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
      'graph.pickNodes': '请选择节点',
      'graph.sameQuestionNote': '同问题边（same_question）只在打开引用边时出现。',
      'graph.moreEdges': '更多边类型',
      'graph.moreEdgesHint': '推断边与个人边来自推断层或个人笔记，默认关闭；打开后参与关系图、路径查询与边清单。',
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
      // ── 蛛网 / 设置（两页）与条目页入口 ──
      'page.web': '蛛网',
      'page.settings': '设置',
      'project.askKeysUnknown': '未逐条加载（请先读 cobweb/decisions/ 的 question_key）',
      'web.lead': '查看项目、案例与理论之间的关系；点击节点会在新标签打开对应条目的 HTML 详情页。',
      'web.search': '查条目',
      'web.searchPlaceholder': '关键词 / 引用（如 case:…、theory:…）；留空 + 选范围 = 按范围浏览',
      'web.scope': '范围',
      'web.searching': '搜索中…',
      'web.clear': '清除',
      'web.open': '打开详情',
      'web.openHint': '在新标签打开 HTML 详情页',
      'web.center': '以此为中心',
      'web.rootProject': '项目：{name}',
      'web.backCurrent': '回到当前项目',
      'web.expandNode': '展开/收起此节点的内部条目（决定 / 锚点）',
      'web.searchHint': '搜索只按词面匹配，结果只列条目；详情在新标签读。空查询只在选定范围时浏览（每次 20 条，最多 100 条）。',
      'web.emptyQuery': '输入关键词，或选择项目/案例/理论范围后留空浏览。',
      'web.resultLine': '命中 {total} 条（已列 {shown}）；项目 {p} · 案例 {c} · 理论 {th}',
      'web.more': '加载更多（+{n}）',
      'web.moreHint': '只追加这一批，不预载全表；最多 100 条。',
      'web.allShown': '已列出当前范围最多 100 条；用关键词或更窄的范围继续找。',
      'web.noResults': '没有命中；换一个词或换范围。',
      'web.browseEmpty': '该范围里暂时没有条目。',
      'web.openFailed': '无法打开这个节点：{ref}（未解析的引用）',
      'web.graphHint': '点击节点在新标签打开详情；节点右侧 + 展开内部决定与锚点。默认只显示证据边；引用、推断、个人边与路径查询在「高级关系与边类型」中。',
      'web.narrowHint': '面板较窄时显示关系列表，层数最多 2 层；使用右上角全屏或拉宽面板可查看关系图与 1–4 层。',
      'web.advanced': '高级关系与边类型',
      'web.advancedClose': '收起高级关系与边类型',
      'web.extraEdgesOn': '已开启推断或个人边（见高级关系）',
      'web.counts': '项目 {p} · 案例 {c} · 理论包 {th}',
      'settings.lead': '记忆、知识库与项目都在这里；只加载当前打开的子区。',
      'settings.tab.memory': '记忆',
      'settings.tab.library': '知识库',
      'settings.tab.project': '项目',
      'settings.libraryLead': '在用包、待采用、停用包、库体检与旧库动作都在这里；不预载案例/理论正文。',
      'settings.projectLead': '当前项目、项目切换与让 agent 评估更新；项目内容在独立 HTML 页读。',
      'settings.openProject': '打开项目页（新标签）',
      'settings.currentProject': '当前项目',
      'settings.noCurrent': '还没有当前项目：在下面选择一个，或让 agent 先初始化项目知识网。',
      'settings.switchProject': '切换 / 选择项目',
      // ── 记忆页：只列出 11 项可单独调整的已接线方法；其余只读，不显示假控件 ──
      'page.memory': '记忆',
      'memory.title': '记忆',
      'memory.lead': '管理通用记忆：总闸、预设、本会话模式、可单独调整的方法，以及候选与争议的确认。提示只说明依赖或冲突；本页不发模型调用，不写 cobweb/。',
      'memory.working': '正在应用…',
      'memory.status.title': '当前状态与重置',
      'memory.status.enabled': '总闸',
      'memory.status.preset': '当前预设',
      'memory.status.sessionMode': '本会话模式',
      'memory.status.project': '当前项目',
      'memory.status.projectKnown': '已识别',
      'memory.status.projectUnknown': '未识别（本机用户与本会话范围仍可用）',
      'memory.status.projectKey': '项目键',
      'memory.status.dataDir': '数据目录',
      'memory.status.settings': '运行时设置',
      'memory.status.requestedPreset': '请求的预设：{name}',
      'memory.status.custom': '自定义',
      'memory.status.customHint': '当前配置不属于 5 个预设之一；下面按实际生效值显示。',
      'memory.status.overrides': '自定义覆盖（{n}）：{ids}',
      'memory.status.diff': '与当前预设的差异（{n} 项）',
      'memory.status.settingsIssues': '设置文件问题（{n} 条）',
      'memory.switch.title': '总闸',
      'memory.switch.hint': '关闭后停用记忆工具，并停止自动注入与自动记录；不删除数据，可随时重新开启。',
      'memory.switch.aria': '总闸：当前{state}，点击切换',
      'memory.switch.offConfirm': '关闭总闸将停用记忆工具并停止自动注入与自动记录（不删数据）。确认关闭？',
      'memory.confirm.yes': '确认',
      'memory.confirm.no': '取消',
      'memory.confirm.off': '确认关闭',
      'memory.confirm.approve': '确认通过',
      'memory.confirm.reset': '确认重置',
      'memory.on': '开',
      'memory.off': '关',
      'memory.toggleAria': '{id} {name}：当前{state}，点击切换',
      'memory.toggleHint': '点击切换；失败时保留原状态并显示错误。',
      'memory.reset': '重置为 config 默认',
      'memory.reset.hint': '清除运行时覆盖：总闸、预设与自定义方法值恢复为 config 默认。',
      'memory.reset.confirm': '重置将清除运行时覆盖并恢复为 config 默认。确认重置？',
      'memory.presets.title': '预设',
      'memory.presets.hint': '点击预设立即应用，无需确认；成功后显示结果与提示，失败时保留原状态并报错。',
      'memory.presets.empty': '服务端未返回预设。',
      'memory.presets.customHint': '当前为自定义配置，未选中任何预设；点击任一预设可恢复为预设。',
      'memory.presets.diff': '与当前预设的差异 {n} 项；切换预设会清空自定义覆盖。',
      'memory.presets.more': '查看各预设的适用场景与取舍',
      'memory.preset.current': '当前',
      'memory.preset.default': '默认',
      'memory.preset.recommended': '推荐',
      'memory.preset.suitable': '适用：{text}',
      'memory.preset.givesUp': '放弃：{text}',
      'memory.preset.cost': '代价：{text}',
      'memory.preset.note': '说明：{text}',
      'memory.preset.desc.manual': '仅在你明确要求时写入与检索，不自动带入或记录。',
      'memory.preset.desc.compat': '轻量：单个文件与轮末总结，适合初步使用。',
      'memory.preset.desc.balanced': '日常折中：多个文件、自动记录候选与自动带入。',
      'memory.preset.desc.okf': '记忆与关系较多时：按主题组织，自动带入较为克制。',
      'memory.preset.desc.full': '关键记忆较少且依赖上下文时：尽量每轮带入。',
      'memory.session.title': '本会话模式',
      'memory.session.hint': '只影响当前会话的自动行为（自动带入与自动记录）；手动写入与检索不受影响。',
      'memory.sessionMode.auto': '自动',
      'memory.sessionMode.write-only': '只写',
      'memory.sessionMode.off': '关',
      'memory.methods.title': '可单独调整的方法（{n} 项）',
      'memory.methods.wiredNoteFallback': '此处只列出可单独调整的方法；其他记忆行为按内置默认值生效。',
      'memory.methods.hint': '每个控件只保存对应方法；当前不可选的选项不会生效；失败时保留原状态并显示错误。',
      'memory.methods.empty': '当前没有可单独调整的方法。',
      'memory.hint.CAP-01': '开启后，agent 可在工具、命令或面板中写入通用记忆。',
      'memory.hint.CAP-02': '开启后，每轮对话结束时自动摘录并生成记忆候选。',
      'memory.hint.STO-01': '通用记忆的存储形态：单个文件或多个文件。',
      'memory.hint.STO-02': '通用记忆生效的范围：本会话、当前项目或本机用户。',
      'memory.hint.INJ-01': '在对话中自动带入记忆的时机。',
      'memory.hint.INJ-04': '上下文压缩后，是否重新带入已有关键记忆。',
      'memory.hint.INJ-05': '自动带入记忆时提供地图、摘要或片段。',
      'memory.hint.INJ-06': '每轮自动带入的 token 与条数上限。',
      'memory.hint.INJ-08': 'agent 是否可调用工具主动检索记忆。',
      'memory.hint.LIF-01': '旧记忆随时间衰减的速度与保留底线。',
      'memory.hint.WRT-01': '手动写入与自动写入的处理方式，以及高风险写入的审批。',
      'memory.badShape': '记忆接口返回的结构不完整（缺 status.memory 或 controls）；本页不猜测、不显示假控件。',
      'memory.method.controlUnsupported': '服务端返回的控件类型未识别；只读显示，不提供假控件。',
      'memory.unsupported': '暂不可用',
      'memory.unsupportedTitle': '暂不可用，不可选',
      'memory.unsupportedMore': '暂不可用的选项（{n}）',
      'memory.valueCurrent': '当前值',
      'memory.options.group': '{id} {name} 选项',
      'memory.triggers.enable': '触发开关',
      'memory.triggers.hint': '当前不支持的触发时机保留原值且不可选；需要时可使用「移除不支持的触发时机」。',
      'memory.removeUnsupported': '移除不支持的触发时机（{n}）',
      'memory.multi.hint': '可多选；至少保留一个范围才有内容可读写。',
      'memory.multi.none': '未选择任何范围：不会读取或写入任何范围。',
      'memory.range': '范围 {range}',
      'memory.num.invalid': '{key} 必须为数字',
      'memory.num.outOfRange': '{key} 超出范围（{range}）',
      'memory.save': '保存',
      'memory.saveFor': '保存 {id}',
      'memory.dirty': '未保存',
      'memory.object.hint': '开关立即生效；数值修改后点击「保存」提交（同时保留当前开关状态）。',
      'memory.selects.hint': '保存时提交各选项与只读字段的原值；只读字段不会被修改。',
      'memory.selects.needSupported': '当前值不在可用范围内；请为每个下拉选择可用值后再保存。',
      'memory.wrt.riskyNote': '高风险写入的审批当前不支持在面板中修改：只读显示并保留原值。',
      'memory.readonlyField': '{label}：{value}（只读，提交时保留原值）',
      'memory.field.maxTokensPerTurn': '每轮带入 token 上限',
      'memory.field.maxEntries': '每轮带入条数上限',
      'memory.field.halfLifeDays': '半衰期（天）',
      'memory.field.floor': '衰减底线（0–1）',
      'memory.field.explicit': '手动写入',
      'memory.field.auto': '自动写入',
      'memory.field.risky': '高风险写入审批',
      'memory.notices.title': '提示（notices，{n}）',
      'memory.notices.hint': '提示只说明已生效配置的依赖或冲突，不改值、不阻塞保存；出现提示不代表配置被拒绝。',
      'memory.notices.severity.warn': '警告',
      'memory.notices.severity.info': '提示',
      'memory.notices.kind.dependency': '依赖',
      'memory.notices.kind.conflict': '冲突',
      'memory.notices.ids': '相关：{ids}',
      'memory.review.title': '候选与争议（待处理 {n}）',
      'memory.review.hint': '忽略立即提交；通过需一次确认后提交（由服务端记为人确认；actor 服务端固定，本页不传）。',
      'memory.review.empty': '没有待处理的候选或争议。',
      'memory.review.more': '另有 {n} 条未显示（服务端最多返回 20 条）。',
      'memory.review.status.candidate': '候选',
      'memory.review.status.disputed': '争议',
      'memory.review.kind': '类型 {kind}',
      'memory.review.scope': '范围 {scope}',
      'memory.review.updated': '更新于 {time}',
      'memory.review.approve': '通过',
      'memory.review.dismiss': '忽略',
      'memory.review.approveAria': '通过：{title}',
      'memory.review.dismissAria': '忽略：{title}',
      'memory.review.approveConfirm': '通过「{title}」后，该条目将变为 active，并由服务端记为人确认。确认通过？',
      'memory.review.supersedes': '取代：{ref}',
      'memory.conflicts.title': '同标题冲突（只读，{n}）',
      'memory.conflicts.hint': '同范围、同类型、同标题的 active 条目存在多条；此处只读显示，由人决定保留或取代，本页不自动裁决。',
      'memory.conflicts.ids': '条目：{ids}',
      'memory.conflicts.none': '没有同标题冲突。',
      'memory.expired.title': '已过期（只读，{n}）',
      'memory.expired.hint': '过期条目不会自动带入；此处只读显示，本页不修改其状态。',
      'memory.expired.none': '没有已过期的条目。',
      'memory.review.until': '有效期至 {time}',
      'memory.review.issues': 'review 问题（{n}）',
      'memory.done.enabled': '总闸已{state}；显示的是服务端返回的最新状态。',
      'memory.done.preset': '预设已切换为「{name}」；显示的是服务端返回的最新状态。',
      'memory.done.set': '{id} 已保存；显示的是服务端返回的最新状态。',
      'memory.done.mode': '本会话模式已设为「{name}」；显示的是服务端返回的最新状态。',
      'memory.done.approve': '已通过；服务端已记为人确认并返回最新状态。',
      'memory.done.dismiss': '已忽略；服务端已返回最新状态。',
      'memory.done.reset': '已重置为 config 默认；显示的是服务端返回的最新状态。',
      'memory.done.saved': '已应用；显示的是服务端返回的最新状态。',
      'memory.actionFailed': '操作失败：{message}；服务端状态未变（旧状态仍在，未保存的输入保留在表单里，可修正或刷新丢弃）。',
      'memory.localInvalid': '未提交：{message}；请修正后再保存。',
      'memory.opt.single-md': '单个文件',
      'memory.opt.multi-md': '多个文件',
      'memory.opt.okf': '知识网（OKF）',
      'memory.opt.session': '本会话',
      'memory.opt.project': '当前项目',
      'memory.opt.user': '本机用户',
      'memory.opt.global': '全局共享',
      'memory.opt.map+snippet': '地图 + 片段',
      'memory.opt.summary+index+few-snippets': '摘要 + 目录 + 少量片段',
      'memory.opt.map+summary+snippet': '地图 + 摘要 + 片段',
      'memory.opt.map+summary': '地图 + 摘要',
      'memory.opt.full-or-near-full': '全量/近全量',
      'memory.opt.turn-end': '轮末总结',
      'memory.opt.decision': '作出决策时',
      'memory.opt.event': '关键事件',
      'memory.opt.turn-start': '轮次开始',
      'memory.opt.compaction': '压缩后',
      'memory.opt.per-turn': '每轮',
      'memory.opt.session-start': '会话开始',
      'memory.opt.turn': '每轮提问',
      'memory.opt.step': '每一步',
      'memory.opt.explicit': '明确要求时',
      'memory.opt.pre-action': '动作前',
      'memory.opt.failure': '失败时',
      'memory.opt.direct': '直接生效',
      'memory.opt.candidate': '生成候选',
      'memory.opt.off': '关闭',
      'memory.opt.ask': '需要审批',
      'memory.kind.fact': '事实',
      'memory.kind.preference': '偏好',
      'memory.kind.decision': '决定',
      'memory.kind.lesson': '经验',
      'memory.kind.handoff': '交接',
      'memory.kind.project': '项目备忘',
      'memory.kind.procedure': '做法',
      'memory.kind.note': '笔记',
      'memory.kind.summary': '摘要',
      'unused.key': '—',
    }

    const en = {
      'nav.title': 'Knowledge Network',
      'nav.chip': 'Knowledge',
      'nav.guideTitle': 'Knowledge Network',
      'nav.guideDesc': 'Web: project / case / theory relations; Settings: memory, library, project',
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
      'state.refreshing': 'Refreshing…',
      'state.staleData': 'Showing the last successfully loaded data (stale); retry to update.',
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
      'project.askPrompt': 'Assess and update the project knowledge web (project_id: {pid}, root: {root}):\n1) Run cobweb_check to see structural issues (missing fields, bad refs, anchors/index, etc.).\n2) Use cobweb_find to look up cases/theory for the same question (question_key: {keys}); record only your own judgments and artifacts, and add influences/alternatives/outcome only when there is evidence.\n3) Do not promote refs to influences; do not invent outcomes/timestamps; do not write decisive without counterfactual + evidence.\n4) Report which files changed; do not design acceptance/reports/scores.\n5) User messages are only task context, not a project source; a Decision is your own judgment and can be revised, deleted, or retyped in place.',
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
      'project.picker.concepts': 'concepts',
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
      'project.decisions.review': 'Review (optional)',
      'project.decisions.verdict': 'Verdict',
      'project.decisions.whenOtherBetter': 'When another approach is better',
      'project.decisions.noInfluence': 'No recorded influences (refs are citations only)',
      'project.decisions.noOutcome': 'Not recorded (outcome/review optional)',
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
      'graph.note': 'The relation view is derived live from project, case, and theory data; it is not another store, and there is no global force-directed graph.',
      'graph.root': 'Relation center',
      'graph.rootCurrent': 'Current project: {name}',
      'graph.rootCase': 'Case: {title}',
      'graph.rootTheory': 'Theory pack: {name}',
      'graph.depth': 'Layers',
      'graph.depthOption': '{d} layer',
      'graph.edges': 'Edges',
      'graph.edge.evidence': 'Evidence',
      'graph.edge.refs': 'Citations/nav',
      'graph.edge.inferred': 'Inferred',
      'graph.edge.personal': 'Personal',
      'graph.from': 'Start',
      'graph.to': 'End',
      'graph.findPath': 'Find path',
      'graph.path': 'Path query',
      'graph.pathNodes': 'nodes',
      'graph.pathEdges': 'edges',
      'graph.noPath': 'No path under the current edge types; enable citation or inferred edges and retry.',
      'graph.nodes': 'Nodes {n}',
      'graph.edgesCount': 'Edges {n}',
      'graph.truncated': 'Truncated: omitted {nodes} node(s) / {edges} edge(s) (narrow with filters or expand; no hairball)',
      'graph.edgeList': 'Edge list (also usable with keyboard and screen reader)',
      'graph.noEdges': 'No declared edges yet: ask the agent to write decision influences; or enable citation and inferred edges under Advanced relations and edge types; or browse cases and theory entries in Search.',
      'graph.noRoot': 'No current project: select one first, or use "Center on this" from a search result.',
      'graph.nodeDetail': 'Node detail',
      'graph.edgeDetail': 'Edge detail',
      'graph.backToSource': 'Back to source',
      'graph.openInPage': 'Open project/case/theory page',
      'graph.expandAnchors': 'Expand anchors',
      'graph.expandCase': 'Expand decisions/anchors',
      'graph.addEdge': 'Add inferred or personal edge',
      'graph.addEdgeNote': 'Writes only to $STATE/overlay/; at least one endpoint must be inside the current root scope; the author is recorded server-side as human:local.',
      'graph.kind.aligns_with': 'Aligns with (aligns_with)',
      'graph.kind.related': 'Personal relation (related)',
      'graph.kind.label': 'Relation type',
      'graph.note.label': 'Note',
      'graph.evidence.label': 'Evidence (required for aligns_with; one per line)',
      'graph.evidenceRequired': 'aligns_with requires evidence',
      'graph.add': 'Add',
      'graph.delete': 'Delete',
      'graph.inferredTag': 'inferred · not a fact',
      'graph.by': 'By',
      'graph.at': 'At',
      'graph.group.contains': 'contains',
      'graph.group.evidence': 'evidence',
      'graph.group.refs': 'citations/nav',
      'graph.group.inferred': 'inferred',
      'graph.group.personal': 'personal',
      'graph.edgeKind.contains': 'contains',
      'graph.edgeKind.informed_by': 'informed by',
      'graph.edgeKind.implements': 'implements',
      'graph.edgeKind.based_on': 'based on',
      'graph.edgeKind.superseded_by': 'superseded by',
      'graph.edgeKind.cites': 'cites',
      'graph.edgeKind.related': 'related to',
      'graph.edgeKind.same_question': 'same question',
      'graph.edgeKind.aligns_with': 'aligns with',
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
      'graph.pickNodes': 'select a node',
      'graph.sameQuestionNote': 'same_question edges appear only when citation edges are enabled.',
      'graph.moreEdges': 'More edge types',
      'graph.moreEdgesHint': 'Inferred and personal edges come from the inference layer or personal notes and are off by default; when enabled they participate in the graph, path queries, and the edge list.',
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
      // ── Web / Settings (two pages) and entry-page links ──
      'page.web': 'Web',
      'page.settings': 'Settings',
      'project.askKeysUnknown': 'not loaded item by item (read question_key in cobweb/decisions/ first)',
      'web.lead': 'View relations among projects, cases, and theory; clicking a node opens its HTML detail page in a new tab.',
      'web.search': 'Find entries',
      'web.searchPlaceholder': 'Keyword / reference (e.g. case:…, theory:…); empty + scope = browse by scope',
      'web.scope': 'Scope',
      'web.searching': 'Searching…',
      'web.clear': 'Clear',
      'web.open': 'Open entry',
      'web.openHint': 'Open the HTML entry page in a new tab',
      'web.center': 'Center on this',
      'web.rootProject': 'Project: {name}',
      'web.backCurrent': 'Back to current project',
      'web.expandNode': 'Expand/collapse this node’s inner entries (decisions / anchors)',
      'web.searchHint': 'Search matches words only; results list entries only, and details open in a new tab. An empty query browses the selected scope (20 at a time, up to 100).',
      'web.emptyQuery': 'Type a keyword, or choose a project/case/theory scope and search empty to browse.',
      'web.resultLine': '{total} hit(s) (showing {shown}); project {p} · case {c} · theory {th}',
      'web.more': 'Load more (+{n})',
      'web.moreHint': 'Appends only this batch; never preloads the full table; at most 100.',
      'web.allShown': 'Showing at most 100 in this scope; narrow with a keyword or a narrower scope.',
      'web.noResults': 'No hits; try another word or scope.',
      'web.browseEmpty': 'No entries in this scope yet.',
      'web.openFailed': 'Cannot open this node: {ref} (unresolved reference)',
      'web.graphHint': 'Click a node to open its details in a new tab; use + on a node to expand inner decisions and anchors. Evidence edges are shown by default; citation, inferred, and personal edges plus path queries are under Advanced relations and edge types.',
      'web.narrowHint': 'In a narrow panel, the relation list is shown with up to 2 layers; use Fullscreen (top right) or widen the panel to see the graph and 1–4 layers.',
      'web.extraEdgesOn': 'Inferred or personal edges are on (see Advanced relations)',
      'web.advanced': 'Advanced relations and edge types',
      'web.advancedClose': 'Close advanced relations and edge types',
      'web.counts': 'Project {p} · Case {c} · Theory packs {th}',
      'settings.lead': 'Memory, library, and project all live here; only the open section loads.',
      'settings.tab.memory': 'Memory',
      'settings.tab.library': 'Library',
      'settings.tab.project': 'Project',
      'settings.libraryLead': 'Active packs, pending, disabled packs, library checks, and legacy library actions live here; no case/theory bodies are preloaded.',
      'settings.projectLead': 'Current project, project switching, and asking the agent to assess/update; project content opens in a standalone HTML page.',
      'settings.openProject': 'Open project page (new tab)',
      'settings.currentProject': 'Current project',
      'settings.noCurrent': 'No current project yet: pick one below, or ask the agent to initialize the project knowledge web first.',
      'settings.switchProject': 'Switch / choose project',
      // ── Memory page: only the 11 wired methods are individually adjustable; the rest stay read-only ──
      'page.memory': 'Memory',
      'memory.title': 'Memory',
      'memory.lead': 'Manage general memory: master switch, presets, session mode, individually adjustable methods, and candidate/dispute review. Notices only flag dependencies or conflicts; this page makes no model calls and never writes cobweb/.',
      'memory.working': 'Applying…',
      'memory.status.title': 'Status & reset',
      'memory.status.enabled': 'Master switch',
      'memory.status.preset': 'Current preset',
      'memory.status.sessionMode': 'Session mode',
      'memory.status.project': 'Current project',
      'memory.status.projectKnown': 'recognized',
      'memory.status.projectUnknown': 'not recognized (local user and session scopes still available)',
      'memory.status.projectKey': 'Project key',
      'memory.status.dataDir': 'Data directory',
      'memory.status.settings': 'Runtime settings',
      'memory.status.requestedPreset': 'Requested preset: {name}',
      'memory.status.custom': 'Custom',
      'memory.status.customHint': 'The current configuration is not one of the five presets; values below reflect what is actually in effect.',
      'memory.status.overrides': 'Custom overrides ({n}): {ids}',
      'memory.status.diff': 'Differences from the current preset ({n})',
      'memory.status.settingsIssues': 'Settings file issues ({n})',
      'memory.switch.title': 'Master switch',
      'memory.switch.hint': 'When off, memory tools and automatic injection/capture are disabled; data is kept and the switch can be turned on again.',
      'memory.switch.aria': 'Master switch: currently {state}; click to toggle',
      'memory.switch.offConfirm': 'Turning the master switch off disables memory tools and stops automatic injection and capture (data is kept). Turn off?',
      'memory.confirm.yes': 'Confirm',
      'memory.confirm.no': 'Cancel',
      'memory.confirm.off': 'Turn off',
      'memory.confirm.approve': 'Approve',
      'memory.confirm.reset': 'Reset',
      'memory.on': 'On',
      'memory.off': 'Off',
      'memory.toggleAria': '{id} {name}: currently {state}; click to toggle',
      'memory.toggleHint': 'Click to toggle; on failure the previous state is kept and an error is shown.',
      'memory.reset': 'Reset to config defaults',
      'memory.reset.hint': 'Clears runtime overrides: master switch, preset, and custom method values return to config defaults.',
      'memory.reset.confirm': 'Reset clears runtime overrides and returns to config defaults. Reset?',
      'memory.presets.title': 'Presets',
      'memory.presets.hint': 'Selecting a preset applies it immediately without confirmation; the result and notices are shown on success, and on failure the previous state is kept with an error.',
      'memory.presets.empty': 'No presets returned by the server.',
      'memory.presets.customHint': 'The configuration is custom and no preset is selected; select any preset to return to one.',
      'memory.presets.diff': 'Differences from the current preset: {n}; switching presets clears custom overrides.',
      'memory.presets.more': 'What each preset is for and what it trades off',
      'memory.preset.current': 'Current',
      'memory.preset.default': 'Default',
      'memory.preset.recommended': 'Recommended',
      'memory.preset.suitable': 'Best for: {text}',
      'memory.preset.givesUp': 'Gives up: {text}',
      'memory.preset.cost': 'Cost: {text}',
      'memory.preset.note': 'Note: {text}',
      'memory.preset.desc.manual': 'Writes and searches only when you explicitly ask; no automatic recall or capture.',
      'memory.preset.desc.compat': 'Lightweight: a single file and end-of-turn summaries; suitable as a starting point.',
      'memory.preset.desc.balanced': 'Everyday compromise: multiple files, automatic candidates, and automatic recall.',
      'memory.preset.desc.okf': 'For many memories and relations: organized by topic, with more restrained automatic recall.',
      'memory.preset.desc.full': 'For few critical memories with strong context dependence: recall as much as possible every turn.',
      'memory.session.title': "This session's mode",
      'memory.session.hint': 'Only affects the automatic side of this session (automatic recall and capture); manual writes and search are unaffected.',
      'memory.sessionMode.auto': 'Auto',
      'memory.sessionMode.write-only': 'Write-only',
      'memory.sessionMode.off': 'Off',
      'memory.methods.title': 'Individually adjustable methods ({n})',
      'memory.methods.wiredNoteFallback': 'Only methods that can be adjusted individually are listed here; other memory behavior follows built-in defaults.',
      'memory.methods.hint': 'Each control saves only its own method; options that are currently unavailable do not take effect; on failure the previous state is kept and an error is shown.',
      'memory.methods.empty': 'No individually adjustable methods are available.',
      'memory.hint.CAP-01': 'When on, the agent can write general memory through tools, commands, or the panel.',
      'memory.hint.CAP-02': 'When on, each turn end automatically extracts a summary and creates memory candidates.',
      'memory.hint.STO-01': 'Storage form of general memory: a single file or multiple files.',
      'memory.hint.STO-02': 'Scopes in which general memory takes effect: this session, the current project, or the local user.',
      'memory.hint.INJ-01': 'When memory is automatically recalled during a conversation.',
      'memory.hint.INJ-04': 'Whether key memory is recalled again after context compaction.',
      'memory.hint.INJ-05': 'What automatic recall provides: map, summary, or snippets.',
      'memory.hint.INJ-06': 'Per-turn limits for automatically recalled tokens and entries.',
      'memory.hint.INJ-08': 'Whether the agent can call tools to search memory actively.',
      'memory.hint.LIF-01': 'How quickly old memory decays over time and its retention floor.',
      'memory.hint.WRT-01': 'How manual and automatic writes are handled, and how high-risk writes are approved.',
      'memory.badShape': 'The memory response is incomplete (missing status.memory or controls); this page does not guess or show fake controls.',
      'memory.method.controlUnsupported': 'Unrecognized control kind from the server; shown read-only with no fake control.',
      'memory.unsupported': 'Unavailable',
      'memory.unsupportedTitle': 'Unavailable; cannot be selected',
      'memory.unsupportedMore': 'Unavailable options ({n})',
      'memory.valueCurrent': 'current value',
      'memory.options.group': '{id} {name} options',
      'memory.triggers.enable': 'Trigger switch',
      'memory.triggers.hint': 'Triggers that are currently unsupported keep their current value and cannot be selected; use "Remove unsupported triggers" if needed.',
      'memory.removeUnsupported': 'Remove unsupported triggers ({n})',
      'memory.multi.hint': 'Multi-select; keep at least one scope for anything to be read or written.',
      'memory.multi.none': 'No scopes selected: nothing will be read or written.',
      'memory.range': 'range {range}',
      'memory.num.invalid': '{key} must be a number',
      'memory.num.outOfRange': '{key} is out of range ({range})',
      'memory.save': 'Save',
      'memory.saveFor': 'Save {id}',
      'memory.dirty': 'Unsaved',
      'memory.object.hint': 'The switch applies immediately; changed numbers are submitted with "Save" (keeping the current switch state).',
      'memory.selects.hint': 'Saving submits each option and the original values of read-only fields; read-only fields are never changed.',
      'memory.selects.needSupported': 'The current value is outside the available range; choose an available value for each dropdown before saving.',
      'memory.wrt.riskyNote': 'High-risk write approval cannot be changed in this panel right now: shown read-only and preserved.',
      'memory.readonlyField': '{label}: {value} (read-only; preserved on save)',
      'memory.field.maxTokensPerTurn': 'Max tokens per turn',
      'memory.field.maxEntries': 'Max entries per turn',
      'memory.field.halfLifeDays': 'Half-life (days)',
      'memory.field.floor': 'Decay floor (0–1)',
      'memory.field.explicit': 'Manual writes',
      'memory.field.auto': 'Automatic writes',
      'memory.field.risky': 'High-risk write approval',
      'memory.notices.title': 'Notices ({n})',
      'memory.notices.hint': 'Notices only flag dependencies or conflicts in the active configuration; they change nothing and do not block saving. A notice does not mean the configuration was rejected.',
      'memory.notices.severity.warn': 'Warning',
      'memory.notices.severity.info': 'Info',
      'memory.notices.kind.dependency': 'Dependency',
      'memory.notices.kind.conflict': 'Conflict',
      'memory.notices.ids': 'Related: {ids}',
      'memory.review.title': 'Candidates and disputed (pending: {n})',
      'memory.review.hint': 'Dismiss submits immediately; approve asks for one confirmation first (recorded server-side as human confirmation; the actor is fixed server-side and is not sent by this page). The latest state is shown afterwards.',
      'memory.review.empty': 'No pending candidates or disputed entries.',
      'memory.review.more': '{n} more not shown (the server returns at most 20).',
      'memory.review.status.candidate': 'candidate',
      'memory.review.status.disputed': 'disputed',
      'memory.review.kind': 'kind {kind}',
      'memory.review.scope': 'scope {scope}',
      'memory.review.updated': 'Updated {time}',
      'memory.review.approve': 'Approve',
      'memory.review.dismiss': 'Dismiss',
      'memory.review.approveAria': 'Approve: {title}',
      'memory.review.dismissAria': 'Dismiss: {title}',
      'memory.review.approveConfirm': 'Approving "{title}" makes it active and records human confirmation server-side. Approve?',
      'memory.review.supersedes': 'Supersedes: {ref}',
      'memory.conflicts.title': 'Same-title conflicts (read-only, {n})',
      'memory.conflicts.hint': 'Multiple active entries share scope, kind, and title; shown read-only for a human to keep or supersede; this page does not auto-resolve.',
      'memory.conflicts.ids': 'Entries: {ids}',
      'memory.conflicts.none': 'No same-title conflicts.',
      'memory.expired.title': 'Expired (read-only, {n})',
      'memory.expired.hint': 'Expired entries are not automatically recalled; shown read-only, and this page does not change their status.',
      'memory.expired.none': 'No expired entries.',
      'memory.review.until': 'Valid until {time}',
      'memory.review.issues': 'Review issues ({n})',
      'memory.done.enabled': 'Master switch is now {state}; the latest server state is shown.',
      'memory.done.preset': 'Preset switched to "{name}"; the latest server state is shown.',
      'memory.done.set': '{id} saved; the latest server state is shown.',
      'memory.done.mode': 'Session mode set to "{name}"; the latest server state is shown.',
      'memory.done.approve': 'Approved; the server recorded human confirmation and returned the latest state.',
      'memory.done.dismiss': 'Dismissed; the server returned the latest state.',
      'memory.done.reset': 'Reset to config defaults; the latest server state is shown.',
      'memory.done.saved': 'Applied; the latest server state is shown.',
      'memory.actionFailed': 'Action failed: {message}; the server state is unchanged (the old state is still shown, and unsaved input stays in the form — fix it or refresh to discard).',
      'memory.localInvalid': 'Not submitted: {message}; fix it and save again.',
      'memory.opt.single-md': 'Single file',
      'memory.opt.multi-md': 'Multiple files',
      'memory.opt.okf': 'Knowledge web (OKF)',
      'memory.opt.session': 'This session',
      'memory.opt.project': 'Current project',
      'memory.opt.user': 'Local user',
      'memory.opt.global': 'Global',
      'memory.opt.map+snippet': 'Map + snippets',
      'memory.opt.summary+index+few-snippets': 'Summary + index + a few snippets',
      'memory.opt.map+summary+snippet': 'Map + summary + snippets',
      'memory.opt.map+summary': 'Map + summary',
      'memory.opt.full-or-near-full': 'Full / near-full',
      'memory.opt.turn-end': 'End of turn',
      'memory.opt.decision': 'When a decision is made',
      'memory.opt.event': 'Key events',
      'memory.opt.turn-start': 'Start of turn',
      'memory.opt.compaction': 'After compaction',
      'memory.opt.per-turn': 'Every turn',
      'memory.opt.session-start': 'Session start',
      'memory.opt.turn': 'Each question',
      'memory.opt.step': 'Each step',
      'memory.opt.explicit': 'When explicitly requested',
      'memory.opt.pre-action': 'Before an action',
      'memory.opt.failure': 'On failure',
      'memory.opt.direct': 'Apply directly',
      'memory.opt.candidate': 'Create a candidate',
      'memory.opt.off': 'Off',
      'memory.opt.ask': 'Requires approval',
      'memory.kind.fact': 'Fact',
      'memory.kind.preference': 'Preference',
      'memory.kind.decision': 'Decision',
      'memory.kind.lesson': 'Lesson',
      'memory.kind.handoff': 'Handoff',
      'memory.kind.project': 'Project note',
      'memory.kind.procedure': 'Procedure',
      'memory.kind.note': 'Note',
      'memory.kind.summary': 'Summary',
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
    const roleLabel = (t, role) => (role ? t(ROLE_LABEL_KEYS[role] ?? role) : '')
    const verText = (t, state) => (state ? t(`ver.${state}`) : '')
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
    // 条目详情页 URL 契约（与 src/net/entry.js 一致）：ref 必填；project 用于解析项目侧引用；library 由 libParam 追加。
    const entryHref = (ref, projectId) => {
      const sp = new URLSearchParams()
      sp.set('ref', String(ref))
      if (projectId) sp.set('project', String(projectId))
      return '/okf/entry?' + sp.toString()
    }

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

    const makeNetApi = (sessionId, getProject, getCwd) => {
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
      // 记忆页：session + cwd（当前项目 root；没有当前项目就不传 cwd）。
      // memory 端点与库无关、也不带 project；沿用 libParam 只影响多库时的 library 参数（服务端忽略）。
      const memoryBase = () => {
        const sp = new URLSearchParams()
        if (sessionId) sp.set('session', String(sessionId))
        const cwd = typeof getCwd === 'function' ? getCwd() : ''
        if (cwd) sp.set('cwd', String(cwd))
        const q = sp.toString()
        return libParam(`/okf/net/memory${q ? '?' + q : ''}`)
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
        memory: () => getJson(memoryBase()),
        memoryAct: (payload) => postOverlay(memoryBase(), payload),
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
      .net-app[data-layout="panel"]{flex:1 1 auto;height:100%;min-height:0;overflow-y:auto;overflow-x:auto;overscroll-behavior:contain;scroll-behavior:smooth}
      .net-app[data-layout="panel"]::-webkit-scrollbar{width:6px;height:6px}
      .net-app[data-layout="panel"]::-webkit-scrollbar-track{background:transparent}
      .net-app[data-layout="panel"]::-webkit-scrollbar-thumb{background:var(--sb-border);border-radius:3px}
      .net-app[data-layout="panel"]::-webkit-scrollbar-thumb:hover{background:var(--sb-text-2)}
      .net-app[data-layout="panel"] .net-head{top:calc(-1 * var(--sb-pad))}
      .net-app [hidden]{display:none!important}
      .net-wrap{width:100%;min-width:0;padding:0 2px}
      .net-full .net-wrap{max-width:1040px;margin:0 auto}
      .net-page{min-width:0;animation:net-fadein 120ms ease}
      @keyframes net-fadein{from{opacity:.6}to{opacity:1}}
      @media (prefers-reduced-motion:reduce){.net-page{animation:none}}
      .net-head{position:sticky;top:0;z-index:4;background:var(--sb-bg);padding:6px 0 10px;border-bottom:1px solid var(--sb-border-soft);margin-bottom:10px;backdrop-filter:blur(8px)}
      .net-headrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
      .net-h1{font-size:var(--sb-fs-title);font-weight:600;margin:0;letter-spacing:-0.01em}
      .net-h2{font-size:var(--sb-fs-sect);font-weight:600;margin:12px 0 6px;color:var(--sb-text);border-bottom:1px solid var(--sb-border-soft);padding-bottom:4px}
      .net-h3{font-size:var(--sb-fs-body);font-weight:600;margin:0;color:var(--sb-text)}
      .net-tablist{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 4px;min-width:0;padding:2px 0;border-bottom:1px solid var(--sb-border-soft)}
      .net-tab{display:inline-flex;align-items:center;gap:5px;min-height:var(--sb-target);padding:6px 10px;border:0;border-radius:var(--sb-radius-sm) var(--sb-radius-sm) 0 0;background:transparent;color:var(--sb-muted);font:inherit;font-size:var(--sb-fs-body);cursor:pointer;white-space:nowrap;position:relative;transition:background 100ms ease,color 100ms ease}
      .net-tab:hover{background:var(--sb-surface-2);color:var(--sb-text)}
      .net-tab:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:2px}
      .net-tab[aria-selected="true"]{background:var(--sb-surface);color:var(--sb-text);font-weight:600}
      .net-tab[aria-selected="true"]::after{content:'';position:absolute;left:6px;right:6px;bottom:-3px;height:2px;border-radius:1px;background:var(--sb-text-2)}
      .net-bar{display:inline-block;width:4px;height:14px;border-radius:2px;flex:none}
      .net-bar-project{background:var(--sb-role-project)}
      .net-bar-case{background:var(--sb-role-case)}
      .net-bar-theory{background:var(--sb-role-theory)}
      .net-count{font-size:var(--sb-fs-meta);color:var(--sb-muted);font-variant-numeric:tabular-nums}
      .net-roleword{font-size:var(--sb-fs-meta);color:var(--sb-muted)}
      .net-legend{font-size:var(--sb-fs-meta);color:var(--sb-muted);margin:2px 0 0}
      .net-projrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:6px;padding-bottom:6px;border-top:1px solid var(--sb-border-soft);font-size:var(--sb-fs-meta);color:var(--sb-text-2);min-width:0}
      .net-projrow select{max-width:100%}
      .net-projrow select:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-select{height:var(--sb-ctl-h);border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-meta);min-height:var(--sb-target);max-width:100%}
      .net-select:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-input{height:var(--sb-ctl-h);min-height:var(--sb-target);width:100%;box-sizing:border-box;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);padding:0 8px;font:inherit;font-size:var(--sb-fs-body)}
      .net-input:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-textarea{width:100%;box-sizing:border-box;min-height:52px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);padding:6px 8px;font:inherit;font-size:var(--sb-fs-body);resize:vertical}
      .net-textarea:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-app button,.net-app a,.net-app summary,.net-app [role="button"]{min-height:var(--sb-target)}
      .net-app a{color:var(--sb-link)}
      .net-btn{display:inline-flex;align-items:center;gap:4px;min-height:var(--sb-target);padding:2px 8px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-meta);cursor:pointer;white-space:nowrap;position:relative}
      .net-btn:hover{border-color:var(--sb-text-2)}
      .net-btn:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:2px}
      .net-btn[disabled]{opacity:.55;cursor:default}
      .net-btn-quiet{border-color:transparent;background:transparent;color:var(--sb-text-2);transition:background 120ms ease,color 120ms ease}
      .net-btn-quiet:hover{background:var(--sb-surface-2);color:var(--sb-text)}
      .net-btn-quiet:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:2px}
      .net-btn[aria-pressed="true"]{background:var(--sb-surface-2);border-color:var(--sb-text-2);color:var(--sb-text);font-weight:600}
      .net-btn[aria-pressed="true"]::before{content:"✓ "}
      .net-btn[aria-expanded="true"]{border-color:var(--sb-text-2);color:var(--sb-text)}
      .net-btn-primary{background:var(--sb-accent-strong);border-color:var(--sb-accent-strong);color:var(--sb-on-accent)}
      .net-btn-primary:hover{filter:brightness(1.05)}
      .net-btn-primary:active{transform:scale(0.975)}
      .net-card{background:var(--sb-surface);border:1px solid var(--sb-border);border-radius:var(--sb-radius);padding:var(--sb-card-pad);min-width:0;margin:0 0 var(--sb-gap);box-shadow:0 1px 2px var(--sb-shadow)}
      .net-card-quiet{background:var(--sb-surface-2)}
      .net-card-quiet:hover{background:var(--sb-surface-3)}
      .net-card:hover{box-shadow:0 4px 6px var(--sb-shadow-hover)}
      .net-tag{display:inline-flex;align-items:center;gap:3px;font-size:var(--sb-fs-meta);line-height:18px;min-height:18px;padding:0 6px;border-radius:var(--sb-radius-sm);background:var(--sb-soft);color:var(--sb-text-2);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;transition:background 120ms ease,color 120ms ease}
      .net-tag:hover{background:var(--sb-surface-2);color:var(--sb-text)}
      .net-tag:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px}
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
      .net-row{display:flex;flex-direction:column;align-items:stretch;gap:2px;width:100%;box-sizing:border-box;text-align:left;border:0;border-radius:var(--sb-radius-sm);background:transparent;color:inherit;font:inherit;padding:6px 8px;cursor:pointer;min-width:0;transition:background 120ms ease}
      .net-row:hover{background:var(--sb-surface-2)}
      .net-row:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;background:var(--sb-surface-2)}
      .net-row[aria-current="location"]{background:var(--sb-surface-2);box-shadow:inset 2px 0 0 var(--sb-text-2)}
      .net-rowline{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
      .net-grow{flex:1 1 60px;min-width:0}
      .net-ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .net-mono{font-family:var(--sb-mono);font-size:var(--sb-fs-meta);word-break:break-all}
      .net-muted{color:var(--sb-muted);font-size:var(--sb-fs-meta)}
      .net-text2{color:var(--sb-text-2)}
      .net-muted-block{color:var(--sb-muted);font-size:var(--sb-fs-meta);margin:4px 0}
      .net-pre{white-space:pre-wrap;overflow-wrap:anywhere;font-family:var(--sb-mono);font-size:var(--sb-fs-meta);line-height:1.5;background:var(--sb-surface-2);border:1px solid var(--sb-border-soft);border-radius:var(--sb-radius-sm);padding:12px 14px;margin:10px 0;max-height:280px;overflow:auto;color:var(--sb-text-2)}
      .net-alert{background:var(--sb-danger-soft);border:1px solid var(--sb-danger);color:var(--sb-danger);border-radius:var(--sb-radius-sm);padding:12px 14px;margin:10px 0;font-size:var(--sb-fs-body)}
      .net-notice{background:var(--sb-ok-soft);border:1px solid var(--sb-ok);color:var(--sb-ok);border-radius:var(--sb-radius-sm);padding:8px 12px;margin:8px 0;font-size:var(--sb-fs-meta);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .net-degrade{background:var(--sb-warn-soft);border:1px solid var(--sb-warn);color:var(--sb-warn);border-radius:var(--sb-radius-sm);padding:8px 12px;margin:8px 0;font-size:var(--sb-fs-meta)}
      .net-loading{color:var(--sb-muted);font-size:var(--sb-fs-body);padding:16px 0;text-align:center;opacity:.85}
      .net-busy{color:var(--sb-muted);font-size:var(--sb-fs-meta);margin:4px 0}
      .net-empty{border:1px dashed var(--sb-border);border-radius:var(--sb-radius);padding:16px 12px;color:var(--sb-text-2);font-size:var(--sb-fs-body);margin:8px 0;text-align:center}
      .net-empty p{margin:0 0 6px}
      .net-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0;padding-top:4px;border-top:1px solid var(--sb-border-soft)}
      .net-actions .net-btn{transition:background 120ms ease,border-color 120ms ease}
      .net-ask{display:flex;flex-direction:column;align-items:flex-end;gap:5px;max-width:min(760px,100%)}
      .net-settings-project .net-ask{align-items:flex-start}
      .net-ask-fallback{width:min(720px,76vw);max-width:100%;display:flex;flex-direction:column;gap:4px}
      .net-ask-fallback textarea{width:100%;box-sizing:border-box;font:inherit;font-size:11px;line-height:1.5;color:var(--sb-text);background:var(--sb-surface);border:1px solid var(--sb-border);border-radius:6px;padding:8px;resize:vertical}
      .net-picker{max-width:560px}
      .net-picker-row{display:flex;flex-direction:column;gap:2px;width:100%;box-sizing:border-box;text-align:left;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:inherit;font:inherit;padding:8px 10px;margin:6px 0;cursor:pointer;transition:border-color 120ms ease,background 120ms ease}
      .net-picker-row:hover{border-color:var(--sb-text-2);background:var(--sb-surface-2)}
      .net-picker-row:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px}
      .net-picker-row[disabled]{opacity:.6;cursor:default}
      .net-picker-row[aria-current="true"]{border-color:var(--sb-role-project);background:var(--sb-role-project-soft);box-shadow:inset 3px 0 0 var(--sb-role-project)}
      .net-searchbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0;padding:6px 0;border-bottom:1px solid var(--sb-border-soft)}
      .net-searchbar .net-input{flex:1 1 160px;width:220px;min-width:0}
      .net-web-head{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin:4px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--sb-border-soft)}
      .net-web-head .net-h2{margin:0}
      .net-websearch .net-searchform{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
      .net-websearch .net-searchform .net-input{flex:1 1 220px;width:auto;min-width:0}
      .net-webresults{margin-top:10px}
      .net-searchlist{display:flex;flex-direction:column;gap:4px;margin-top:8px}
      .net-searchrow{padding:9px 0;border-top:1px solid var(--sb-border);min-width:0}
      .net-searchrow:first-child{border-top:0}
      .net-searchrow:hover{background:var(--sb-surface-2)}
      .net-searchopen{flex:1 1 auto;background:transparent;border:0;padding:2px 4px;text-align:left;min-width:0}
      .net-searchopen:hover{text-decoration:underline}
      .net-searchsnippet{font-size:var(--sb-fs-meta);color:var(--sb-text-2);margin:2px 0 2px 4px;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      .net-searchref{font-size:var(--sb-fs-meta);margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:180px}
      .net-subnav{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px;padding:2px 0;border-bottom:1px solid var(--sb-border-soft)}
      .net-subnav .net-btn[aria-pressed="true"]{background:var(--sb-surface);color:var(--sb-text);font-weight:600;border-color:var(--sb-text-2)}
      .net-subnav .net-btn[aria-pressed="true"]::before{content:none}
      .net-subnav .net-btn[aria-pressed="true"]::after{content:'';position:absolute;left:8px;right:8px;bottom:-3px;height:2px;border-radius:1px;background:var(--sb-text-2)}
      .net-subnav .net-btn:hover:not([aria-pressed="true"]){background:var(--sb-surface-2);color:var(--sb-text)}
      .net-subnav .net-btn:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:2px}
      .net-gslot{gap:4px}
      .net-gnode{flex:1 1 auto;width:auto}
      .net-app .net-gexpand{flex:none;width:28px;min-width:28px;min-height:28px;height:28px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text-2);font:inherit;font-size:var(--sb-fs-meta);cursor:pointer;line-height:1}
      .net-app .net-gexpand:hover{border-color:var(--sb-text-2);color:var(--sb-text)}
      .net-filterrow{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0;font-size:var(--sb-fs-meta)}
      .net-filterrow select{max-width:150px}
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
      .net-narrow-only{display:block}
      .net-glist-row{display:flex;align-items:center;gap:5px;padding:2px 0 2px 10px;min-width:0}
      .net-glist-row>.net-glist-node{flex:1 1 auto;min-width:0}
      .net-glist-node .glyph{flex:none;font-size:var(--sb-fs-meta);line-height:1}
      .net-glist-node .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1 1 auto}
      .net-glist-edge{font-size:var(--sb-fs-meta);color:var(--sb-muted);padding:0 0 2px 20px;overflow-wrap:anywhere}
      .net-edge{display:flex;flex-direction:column;gap:2px;padding:4px 6px;border-bottom:1px dashed var(--sb-border-soft);font-size:var(--sb-fs-meta);min-width:0}
      .net-edge:last-child{border-bottom:0}
      .net-edge-line{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0}
      .net-overlayform{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:6px}
      .net-overlayform label{display:flex;flex-direction:column;gap:2px;font-size:var(--sb-fs-meta);color:var(--sb-muted);min-width:0}
      .net-overlayform label>*{max-width:100%;min-width:0}
      .net-overlayform .net-select,.net-overlayform .net-input{width:100%;box-sizing:border-box}
      .net-mem-sec{margin:10px 0}
      .net-mem-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:6px 0}
      .net-mem-method{border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);padding:8px 10px;min-width:0;transition:border-color 120ms ease,background 120ms ease}
      .net-mem-method:hover{border-color:var(--sb-text-2);background:var(--sb-surface-2)}
      .net-mem-method:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-mem-method[aria-pressed="true"]{background:var(--sb-surface-2);border-color:var(--sb-text-2);color:var(--sb-text);font-weight:600}
      .net-mem-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;padding-bottom:6px;border-bottom:1px solid var(--sb-border-soft)}
      .net-mem-head-wrap{min-width:0}
      .net-mem-head-wrap .net-mem-note{margin:6px 0 2px}
      .net-mem-note{font-size:var(--sb-fs-meta);color:var(--sb-text-2);margin:4px 0;overflow-wrap:anywhere}
      .net-mem-opts{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0;min-width:0}
      .net-mem-opts .net-btn{white-space:normal;text-align:left}
      .net-mem-field{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:5px 0;min-width:0}
      .net-mem-field label{display:inline-flex;align-items:center;gap:4px;font-size:var(--sb-fs-meta);color:var(--sb-text-2);min-width:0;max-width:100%}
      .net-mem-num{width:112px;max-width:100%;box-sizing:border-box;height:var(--sb-ctl-h);min-height:var(--sb-target);border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);padding:0 6px;font:inherit;font-size:var(--sb-fs-meta)}
      .net-mem-presets{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin:6px 0}
      .net-mem-preset{display:block;width:100%;box-sizing:border-box;text-align:left;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);color:var(--sb-text);font:inherit;font-size:var(--sb-fs-body);padding:8px 10px;cursor:pointer;min-width:0;min-height:var(--sb-target)}
      .net-mem-preset:hover{border-color:var(--sb-text-2);background:var(--sb-surface-2)}
      .net-mem-preset:focus-visible{outline:2px solid var(--sb-text-2);outline-offset:-2px;border-color:var(--sb-text-2)}
      .net-mem-preset[aria-pressed="true"]{border-color:var(--sb-text-2);background:var(--sb-surface-2);box-shadow:inset 3px 0 0 var(--sb-text-2)}
      .net-mem-preset[aria-pressed="true"]::before{content:"✓ ";font-weight:600}
      .net-mem-preset[disabled]{opacity:.6;cursor:default}
      .net-mem-preset-name{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-weight:600;min-width:0}
      .net-mem-preset .net-mem-note{margin:2px 0}
      .net-mem-ro{display:flex;flex-wrap:wrap;align-items:baseline;gap:5px 12px;padding:6px 0;border-bottom:1px dashed var(--sb-border-soft);font-size:var(--sb-fs-meta);min-width:0}
      .net-mem-ro:last-child{border-bottom:0}
      .net-mem-ro-title{font-weight:600;color:var(--sb-text);overflow-wrap:anywhere}
      .net-mem-ro-note{color:var(--sb-text-2);overflow-wrap:anywhere;flex:1 1 220px;min-width:0}
      .net-mem-review{border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm);background:var(--sb-surface);padding:8px 10px;margin:6px 0;min-width:0}
      .net-mem-snippet{font-size:var(--sb-fs-meta);color:var(--sb-text-2);margin:4px 0;overflow-wrap:anywhere;white-space:pre-wrap}
      .net-mem-value{font-family:var(--sb-mono);font-size:var(--sb-fs-meta);overflow-wrap:anywhere;min-width:0;max-width:100%}
      .net-mem-details{margin:6px 0;min-width:0}
      .net-mem-details summary{cursor:pointer;padding:3px 0;color:var(--sb-text)}
      .net-mem-details-name{font-weight:600;color:var(--sb-text);margin:2px 0}
      .net-mem-details-row{border-bottom:1px dashed var(--sb-border-soft);padding:6px 0}
      .net-mem-details-row:last-child{border-bottom:0}
      .net-mem-status-body{margin-top:6px}
      .net-mem-confirm{display:flex;flex-direction:column;gap:4px;min-width:0}
      .net-mem-confirm .net-actions{margin:2px 0 0}
      .net-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
      .net-skiplink{position:absolute;left:-9999px;top:auto}
      .net-skiplink:focus{left:8px;top:8px;z-index:10;background:var(--sb-surface);color:var(--sb-text);padding:4px 8px;border:1px solid var(--sb-border);border-radius:var(--sb-radius-sm)}
      @container (min-width: 760px){
        .net-mem-presets{grid-template-columns:repeat(2,minmax(0,1fr))}
      }
      @container (min-width: 600px){
        .net-graphcols{display:block}
        .net-graphlist{display:none}
        .net-narrow-only{display:none}
      }
      @container (max-width: 320px){
        .net-count,.net-roleword{display:none}
      }
      @media (prefers-reduced-motion: no-preference){
        .net-tab,.net-btn,.net-row,.net-gnode{transition:background .12s ease,border-color .12s ease}
      }
      @media (prefers-reduced-motion: reduce){
        .net-app *{transition:none!important;animation:none!important}
      }
    `

    // ── 通用小组件 ──────────────────────────────────────────────────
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
    // 刷新失败但已有旧数据：错误与重试显示在数据区顶部，旧数据继续留在下面（不静默吞错、不丢旧数据）。
    function StaleError({ t, message, onRetry, scope }) {
      return h(
        'div',
        { className: 'net-alert net-stale', role: 'alert' },
        h('div', null, t('state.error', { message: message || t('common.unknown') })),
        h('div', null, t('state.staleData')),
        scope ? h('div', { className: 'net-muted' }, t('state.errorScope', { scope })) : null,
        onRetry ? h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn', onClick: onRetry }, t('common.retry'))) : null,
      )
    }
    // 刷新中且已有旧数据：小状态文字 + aria-busy，不替换内容、不禁用操作。
    function BusyLine({ t }) {
      return h('div', { className: 'net-busy', role: 'status', 'aria-busy': 'true' }, t('state.refreshing'))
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

    // ── 壳 ──────────────────────────────────────────────────────────
    function NetApp({ sessionId, layout, t: tProp }) {
      ensureTokens()
      ensureCss()
      const t = useT(tProp)
      const full = layout === 'full'
      const [epoch, setEpoch] = React.useState(0)
      // 窄栏适配：容器宽 < 600px 时关系页用列表 + 最多 2 层；与 CSS container query 同一阈值。
      const [narrow, setNarrow] = React.useState(false)
      const wrapRef = React.useRef(null)
      React.useEffect(() => {
        const el = wrapRef.current
        if (!el || typeof ResizeObserver === 'undefined') return undefined
        const apply = () => setNarrow(el.clientWidth > 0 && el.clientWidth < 600)
        apply()
        const ro = new ResizeObserver(apply)
        ro.observe(el)
        return () => ro.disconnect()
      }, [])
      const [projectChoice, setProjectChoice] = React.useState(() => readSessionProject(sessionId))
      // 两页：蛛网（默认，关系图 + 按需搜索）与设置（记忆 / 知识库 / 项目）。
      // 案例、理论、项目内容不再在面板里预载整表；条目详情由 /okf/entry 新标签页读取。
      const [view, setView] = React.useState('web')
      const [visited, setVisited] = React.useState({ web: true })
      const [notice, setNotice] = React.useState(null)
      const [focusTarget, setFocusTarget] = React.useState(null)
      // 记忆页 cwd：取当前项目 root（state.current.root，缺时从 state.projects 找）；无当前项目则不传。
      const cwdRef = React.useRef('')
      const api = React.useMemo(() => makeNetApi(sessionId ?? '', () => projectChoice, () => cwdRef.current), [sessionId, projectChoice])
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
      }, [focusTarget, view])

      const data = st.data
      const current = data && data.current ? data.current : null
      const currentPid = current ? current.project_id : ''
      const currentRoot = current && current.root
        ? String(current.root)
        : ((data && Array.isArray(data.projects) ? data.projects.find((p) => p && p.project_id === currentPid && p.root) : null) || {}).root || ''
      cwdRef.current = currentRoot
      const resolution = (data && data.resolution) || { source: 'none', stale: false, reason: null }
      const stale = data && data.stale ? data.stale : null
      const libraries = (data && data.library && data.library.libraries) || []
      const curLibId = (data && data.library && data.library.id) || ''
      const counts = (data && data.counts) || { projects: 0, cases: 0, theories: 0 }
      const pageKey = `${currentPid || 'none'}|${curLibId || 'lib'}|${epoch}|${projectChoice || ''}`

      const goPage = (id, opts = {}) => {
        setVisited((v) => ({ ...v, [id]: true }))
        setView(id)
        // 键盘 roving 切换：焦点在渲染后落到新 tab（net-tab-<id>），不能被页标题 effect 抢走；
        // 鼠标点击/页内跳转仍沿用原行为聚焦页标题。
        if (opts.focus === 'tab') {
          setFocusTarget('net-tab-' + id)
          return
        }
        setFocusTarget('net-page-title-' + id)
      }
      const chooseProject = (pid) => {
        writeSessionProject(sessionId, pid)
        if (pid) writeLastProject(pid)
        setProjectChoice(pid || '')
        setView('web')
        setVisited((v) => ({ ...v, web: true }))
        setFocusTarget('net-page-title-web')
      }
      const clearProject = () => {
        writeSessionProject(sessionId, '')
        setProjectChoice('')
        setView('web')
        setVisited((v) => ({ ...v, web: true }))
        setFocusTarget('net-page-title-web')
      }
      const switchLib = (id) => {
        ACTIVE_LIB = id
        try {
          safeStorage('localStorage')?.setItem(ACTIVE_LIB_KEY, JSON.stringify(id))
        } catch {
          /* 隐私模式下存不了：本次会话内仍生效 */
        }
        setEpoch((n) => n + 1)
        setVisited((v) => ({ ...v, [view]: true }))
        setFocusTarget('net-page-title-' + view)
      }
      // 条目详情统一在新标签的只读 HTML 页打开；URL 契约与 /okf/entry 一致。
      const openEntry = (ref, projectId) => {
        const value = String(ref || '')
        if (!/^(project|case|theory):/.test(value)) {
          showNotice(t('web.openFailed', { ref: value || '—' }))
          return
        }
        const ownPid = value.startsWith('project:') ? value.slice('project:'.length).split('/')[0].split('#')[0] : ''
        const pid = ownPid || (projectId !== undefined ? projectId : currentPid)
        try {
          window.open(libParam(entryHref(value, pid)), '_blank', 'noopener')
        } catch {
          showNotice(t('web.openFailed', { ref: value }))
        }
      }
      const goto = (id) => {
        if (id !== 'web' && id !== 'settings') return
        setVisited((v) => ({ ...v, [id]: true }))
        goPage(id)
      }

      // roving tablist：←/→/Home/End；焦点由 focusTarget 在渲染后落到新 tab（不再即时聚焦旧 DOM）。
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
        goPage(next, { focus: 'tab' })
      }

      const tablist = h(
        'div',
        { className: 'net-tablist', role: 'tablist', 'aria-label': t('nav.title'), onKeyDown: onTabKey },
        PAGES.map((p) => {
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
            h('span', null, t(p.labelKey)),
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
          st.busy && data ? h('span', { className: 'net-busy', role: 'status', 'aria-busy': 'true' }, t('state.refreshing')) : null,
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

      const pageProps = {
        api,
        state: data,
        t,
        full,
        counts,
        onGoto: goto,
        onNotice: showNotice,
        onOpenEntry: openEntry,
        resolution,
        stale,
        projects: (data && data.projects) || [],
        binding,
        current,
        narrow,
      }
      const pages = PAGES.map((p) => {
        if (!visited[p.id]) return null
        let body = null
        if (p.id === 'web') {
          body = h(WebPage, {
            ...pageProps,
            onSelectProject: chooseProject,
            onClearProject: clearProject,
          })
        } else if (p.id === 'settings') {
          body = h(SettingsPage, {
            ...pageProps,
            projectChoice,
            onSelectProject: chooseProject,
            onClearProject: clearProject,
          })
        }
        return h(
          'div',
          { key: p.id, id: 'net-panel-' + p.id, role: 'tabpanel', 'aria-labelledby': 'net-tab-' + p.id, hidden: view !== p.id, className: 'net-page' },
          body,
        )
      })

      return h(
        'div',
        { className: `net-app${full ? ' net-full' : ''}`, 'data-layout': layout || 'panel', 'data-page-key': pageKey, 'aria-busy': st.busy ? 'true' : undefined },
        h('a', { className: 'net-skiplink', href: '#net-content' }, t('nav.title')),
        h(
          'div',
          { className: 'net-wrap', ref: wrapRef },
          header,
          noticeBar,
          st.status === 'error' && data ? h(StaleError, { t, message: st.error, onRetry: reloadSt, scope: '/okf/net/state' }) : null,
          st.status === 'error' && !data ? h(ErrorState, { t, message: st.error, onRetry: reloadSt, scope: '/okf/net/state' }) : null,
          st.status === 'loading' && !data ? h(Loading, { t }) : null,
          h('div', { id: 'net-content', key: pageKey }, pages),
        ),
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
                  p.concept_count != null ? h('span', null, ` · ${p.concept_count} ${t('project.picker.concepts')}`) : null,
                ),
              )
            })
          : h(EmptyState, { t, title: t('project.picker.empty'), hint: t('project.picker.initHint') }),
        h('div', { className: 'net-muted-block' }, t('project.picker.initHint')),
      )
    }

    function AgentAsk({ t, project, decisions, onNotice }) {
      const [busy, setBusy] = React.useState(false)
      const [show, setShow] = React.useState(false)
      const keys = (decisions || [])
        .map((d) => d.question_key)
        .filter(Boolean)
      // 设置页不预载项目决策：未传入 decisions 时提示先读 cobweb/decisions/，而不是误报“未记录”。
      const keysText = keys.length ? keys.join(', ') : Array.isArray(decisions) ? t('common.notRecorded') : t('project.askKeysUnknown')
      const prompt = t('project.askPrompt', { pid: project.project_id, root: project.root, keys: keysText })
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

    // ── 库管理：PackRow / LibraryManager（知识库） ────────────────────────────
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
        { className: 'net-card', 'aria-busy': ls.busy ? 'true' : undefined },
        ls.status === 'error' && data ? h(StaleError, { t, message: ls.error, onRetry: reloadLs, scope: '/okf/lib' }) : null,
        ls.busy && data ? h(BusyLine, { t }) : null,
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

    // ── 关系页（M2 基础版：分层列 + 简化 SVG + 边清单 + 路径 + overlay 表单） ──
    const NODE_GLYPH = { project: '●', project_decision: '◆', project_concept: '◆', project_anchor: '◇', case: '■', case_decision: '◆', case_anchor: '◇', theory: '▲', unknown: '·' }
    // ── 蛛网：只加载关系图 + 按需搜索；条目详情在新标签的 /okf/entry 页 ──
    // 数据：state（轻量）+ /okf/net/graph（默认当前项目根、深度 2、limit 80）；
    // 搜索按需 /okf/net/search（每次 20 条，最多 100 条）；不预载案例/理论/项目整表。
    function WebPage({ api, state, t, counts, onOpenEntry, onNotice, resolution, stale, projects, binding, onSelectProject, onClearProject, narrow }) {
      const current = state && state.current ? state.current : null
      const currentPid = current ? current.project_id : ''
      const [extraRoot, setExtraRoot] = React.useState('')
      const [rootSel, setRootSel] = React.useState('')
      const [depth, setDepth] = React.useState('2')
      const [edgesOn, setEdgesOn] = React.useState({ evidence: true, refs: false, inferred: false, personal: false })
      const [expand, setExpand] = React.useState([])
      const [pathFrom, setPathFrom] = React.useState('')
      const [pathTo, setPathTo] = React.useState('')
      const [pathQuery, setPathQuery] = React.useState({ from: '', to: '' })
      const [selectedEdge, setSelectedEdge] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [advOpen, setAdvOpen] = React.useState(false)
      const [form, setForm] = React.useState({ from: '', to: '', kind: 'aligns_with', note: '', evidence: '' })

      // 搜索：提交/浏览才请求；结果只列条目，点开或以此为中心。
      const [qInput, setQInput] = React.useState('')
      const [scope, setScope] = React.useState('all')
      const [sres, setSres] = React.useState(null)
      const sreq = React.useRef(0)
      React.useEffect(() => () => { sreq.current += 1 }, [])

      const runSearch = async (top, append, qOverride, scopeOverride) => {
        const q = qOverride !== undefined ? String(qOverride) : String(qInput || '').trim()
        const sc = scopeOverride !== undefined ? scopeOverride : scope
        if (!q && sc === 'all') {
          sreq.current += 1
          setSres({ data: null, error: t('web.emptyQuery'), busy: false, top: 0, q, scope: sc })
          return
        }
        const id = ++sreq.current
        setSres((cur) => ({ data: append && cur ? cur.data : null, error: null, busy: true, top, q, scope: sc }))
        try {
          const data = await api.search({ q, scope: sc, top: String(top) })
          if (sreq.current !== id) return
          setSres({ data, error: null, busy: false, top, q, scope: sc })
        } catch (e) {
          if (sreq.current !== id) return
          setSres((cur) => ({ data: append && cur ? cur.data : null, error: String((e && e.message) || e), busy: false, top, q, scope: sc }))
        }
      }
      const clearSearch = () => {
        sreq.current += 1
        setSres(null)
        setQInput('')
        setScope('all')
      }
      const changeScope = (v) => {
        setScope(v)
        if (sres && (qInput.trim() || v !== 'all')) runSearch(20, false, qInput.trim(), v)
      }
      const centerOn = (hit) => {
        let base = String((hit && hit.ref) || '').replace(/#.*$/, '')
        if (!base) return
        // 图的根只认 project:<pid> / case:<id> / theory:<pack>；条目 ref 先归一成根。
        if (base.startsWith('case:')) base = 'case:' + base.slice(5).split('#')[0]
        else if (base.startsWith('theory:')) base = 'theory:' + base.slice(7).split('@')[0].split('/')[0]
        else if (base.startsWith('project:')) base = 'project:' + base.slice(8).split('/')[0]
        setExpand([])
        setPathQuery({ from: '', to: '' })
        setPathFrom('')
        setPathTo('')
        setSelectedEdge('')
        setNotice('')
        if (base.startsWith('case:') || base.startsWith('theory:')) {
          setExtraRoot(base)
          setRootSel(base)
        } else if (base.startsWith('project:')) {
          const pid = base.slice('project:'.length).split('/')[0]
          if (pid && pid !== currentPid) {
            setExtraRoot(base)
            setRootSel(base)
          } else {
            setExtraRoot('')
            setRootSel('')
          }
        }
      }

      // 窄栏只展开 1–2 层（最多 3 列，贴合面板宽）；全宽/全屏可到 1–4 层。
      const depthOpts = narrow ? ['1', '2'] : ['1', '2', '3', '4']
      const depthShown = depthOpts.includes(depth) ? depth : '2'
      React.useEffect(() => {
        if (depthShown !== depth) setDepth(depthShown)
      }, [depthShown, depth])
      const edgeKey = Object.keys(edgesOn).filter((k) => edgesOn[k]).join(',')
      const expandKey = expand.join(',')
      const rootParam = rootSel || ''
      const enabled = Boolean(rootSel || current)
      const [g, reloadG] = useNet(
        () =>
          api.graph({
            root: rootParam || undefined,
            depth: depthShown,
            edges: edgeKey || 'evidence',
            expand: expandKey || undefined,
            from: pathQuery.from || undefined,
            to: pathQuery.to || undefined,
            limit: 80,
          }),
        [api, rootSel, depthShown, edgeKey, expandKey, pathQuery.from, pathQuery.to],
        { enabled },
      )

      const head = h(
        'div',
        { className: 'net-web-head' },
        h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-page-title-web', tabIndex: -1 }, t('page.web')),
          h('p', { className: 'net-muted' }, t('web.lead')),
        ),
        counts
          ? h('div', { className: 'net-actions' }, h('span', { className: 'net-tag net-tag-muted' }, t('web.counts', { p: counts.projects || 0, c: counts.cases || 0, th: counts.theories || 0 })))
          : null,
      )

      const scopeOpts = [
        ['all', 'search.scope.all'],
        ['project', 'search.scope.project'],
        ['case', 'search.scope.case'],
        ['theory', 'search.scope.theory'],
      ]
      const sdata = sres && sres.data ? sres.data : null
      const scounts = sdata && sdata.counts ? sdata.counts : null
      const hits = sdata && Array.isArray(sdata.hits) ? sdata.hits : []
      const stotal = scounts && scounts.total != null ? scounts.total : hits.length
      const sTop = sres && sres.top ? sres.top : 0
      const canMore = Boolean(sdata) && hits.length < stotal && sTop > 0 && sTop < 100
      const resultEl = sres
        ? h(
            'div',
            { className: 'net-card net-webresults', 'aria-busy': sres.busy ? 'true' : undefined, 'aria-live': 'polite' },
            sres.busy && !sdata ? h(BusyLine, { t }) : null,
            sres.busy && sdata ? h('div', { className: 'net-busy', role: 'status', 'aria-busy': 'true' }, t('web.searching')) : null,
            sres.error ? h('div', { className: 'net-alert', role: 'alert' }, sres.error) : null,
            sres.error && sres.q !== undefined
              ? h(
                  'div',
                  { className: 'net-actions' },
                  h('button', { type: 'button', className: 'net-btn', disabled: sres.busy, onClick: () => runSearch(sres.top || 20, false, sres.q, sres.scope) }, t('nav.retry')),
                )
              : null,
            sdata
              ? h(
                  React.Fragment,
                  null,
                  h(
                    'div',
                    { className: 'net-rowline' },
                    h('span', { className: 'net-text2 net-grow' }, t('web.resultLine', { total: stotal, shown: hits.length, p: scounts ? scounts.project || 0 : 0, c: scounts ? scounts.case || 0 : 0, th: scounts ? scounts.theory || 0 : 0 })),
                    h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: clearSearch }, t('web.clear')),
                  ),
                  hits.length
                    ? h(
                        'div',
                        { className: 'net-searchlist' },
                        hits.map((hit, i) => {
                          const base = String(hit.ref || '').replace(/#.*$/, '')
                          const kindCls = hit.kind === 'project' ? 'net-tag-project' : hit.kind === 'case' ? 'net-tag-case' : hit.kind === 'theory' ? 'net-tag-theory' : 'net-tag-muted'
                          const kindKey = hit.kind === 'project' ? 'role.project' : hit.kind === 'case' ? 'role.case' : hit.kind === 'theory' ? 'role.theory' : ''
                          return h(
                            'div',
                            { key: (hit.ref || 'hit') + ':' + i, className: 'net-searchrow' },
                            h(
                              'div',
                              { className: 'net-rowline' },
                              h('span', { className: `net-tag ${kindCls}` }, kindKey ? t(kindKey) : String(hit.kind || '')),
                              h(
                                'button',
                                { type: 'button', className: 'net-row net-grow net-searchopen', onClick: () => onOpenEntry(hit.ref), title: t('web.openHint') },
                                h('span', { className: 'net-text2' }, hit.title || shortId(hit.ref)),
                              ),
                              hit.type ? h('span', { className: 'net-tag net-tag-muted' }, String(hit.type)) : null,
                              hit.question_key ? h('span', { className: 'net-mono net-muted' }, String(hit.question_key)) : null,
                            ),
                            hit.snippet ? h('div', { className: 'net-searchsnippet' }, String(hit.snippet).slice(0, 260)) : null,
                            h(
                              'div',
                              { className: 'net-actions' },
                              h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => onOpenEntry(hit.ref) }, t('web.open')),
                              base.startsWith('case:') || base.startsWith('theory:') || base.startsWith('project:')
                                ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => centerOn(hit) }, t('web.center'))
                                : null,
                              h('span', { className: 'net-mono net-muted net-searchref' }, shortId(hit.ref || '')),
                            ),
                          )
                        }),
                      )
                    : h('div', { className: 'net-muted-block', role: 'status' }, sres.q ? t('web.noResults') : t('web.browseEmpty')),
                  sdata.notes && sdata.notes.length ? h('div', { className: 'net-muted-block' }, (sdata.notes || []).join(' · ')) : null,
                  h('div', { className: 'net-muted-block' }, t('search.lexicalNote')),
                  canMore
                    ? h(
                        'div',
                        { className: 'net-actions' },
                        h('button', { type: 'button', className: 'net-btn', disabled: sres.busy, onClick: () => runSearch(Math.min(100, sTop + 20), true, sres.q, sres.scope) }, t('web.more', { n: Math.min(20, stotal - hits.length) })),
                        h('span', { className: 'net-muted' }, t('web.moreHint')),
                      )
                    : hits.length < stotal && sTop >= 100
                      ? h('div', { className: 'net-muted-block' }, t('web.allShown'))
                      : null,
                )
              : null,
          )
        : null

      const searchEl = h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'net-card net-websearch' },
          h(
            'form',
            {
              className: 'net-searchform',
              role: 'search',
              onSubmit: (e) => {
                e.preventDefault()
                runSearch(20, false)
              },
            },
            h('input', {
              className: 'net-input',
              type: 'search',
              value: qInput,
              placeholder: t('web.searchPlaceholder'),
              'aria-label': t('web.searchPlaceholder'),
              onChange: (e) => setQInput(e.currentTarget.value),
              onKeyDown: (e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation()
                  setQInput('')
                }
              },
            }),
            h(
              'select',
              { className: 'net-select', value: scope, 'aria-label': t('web.scope'), onChange: (e) => changeScope(e.currentTarget.value) },
              scopeOpts.map(([v, k]) => h('option', { key: v, value: v }, t(k))),
            ),
            h('button', { type: 'submit', className: 'net-btn net-btn-primary', disabled: Boolean(sres && sres.busy) }, sres && sres.busy ? t('web.searching') : t('search.submit')),
          ),
          h('div', { className: 'net-muted-block' }, t('web.searchHint')),
        ),
        resultEl,
      )

      if (!enabled) {
        return h(
          'div',
          null,
          head,
          searchEl,
          h(
            'div',
            { className: 'net-card' },
            h(Picker, { t, projects, resolution, stale, binding, onSelectProject, onClearProject }),
          ),
        )
      }
      if (g.status === 'error' && !g.data) {
        return h('div', null, head, searchEl, h(ErrorState, { t, message: g.error, onRetry: reloadG, scope: 'graph' }))
      }
      if (!g.data) return h('div', null, head, searchEl, h(Loading, { t }))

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
        ? { kind: 'case', id: rootSel.slice(5).split('#')[0] }
        : rootSel.startsWith('theory:')
          ? { kind: 'theory', id: rootSel.slice(7).split('@')[0].split('/')[0] }
          : rootSel.startsWith('project:')
            ? { kind: 'project', id: rootSel.slice(8).split('/')[0] }
            : current
              ? { kind: 'project', id: current.project_id }
              : null
      const rootOpts = []
      if (current) rootOpts.push({ value: '', label: t('graph.rootCurrent', { name: current.name || shortId(currentPid) }) })
      for (const r of [extraRoot, rootSel]) {
        if (!r || rootOpts.some((o) => o.value === r)) continue
        const isCase = r.startsWith('case:')
        const label = isCase
          ? t('graph.rootCase', { title: shortId(r.slice(5)) })
          : r.startsWith('theory:')
            ? t('graph.rootTheory', { name: r.slice(7).split('@')[0].split('/')[0] })
            : r.startsWith('project:')
              ? t('web.rootProject', { name: shortId(r.slice(8).split('/')[0]) })
              : r
        rootOpts.push({ value: r, label })
      }
      const nonContains = edges.filter((e) => e.group !== 'contains')
      const toggleEdge = (k) => {
        setEdgesOn((cur) => ({ ...cur, [k]: !cur[k] }))
      }
      const changeRoot = (v) => {
        setRootSel(v)
        if (v.startsWith('case:') || v.startsWith('theory:') || v.startsWith('project:')) setExtraRoot(v)
        setExpand([])
        setPathQuery({ from: '', to: '' })
        setPathFrom('')
        setPathTo('')
        setSelectedEdge('')
        setNotice('')
      }
      const backCurrent = () => {
        setExtraRoot('')
        changeRoot('')
      }
      const toggleExpand = (ref) => {
        setExpand((cur) => (cur.includes(ref) ? cur.filter((x) => x !== ref) : cur.concat(ref)))
        setSelectedEdge('')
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
        const sc = e.overlay_scope || rootScope
        if (!sc) return
        try {
          await api.overlay({ scope: sc, op: 'remove_edge', edge: { from: e.from, to: e.to, kind: e.kind } })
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
      const nodeLine = (n, ref) => h(
        React.Fragment,
        null,
        h(
          'button',
          {
            type: 'button',
            className: `net-gnode${n.unresolved ? ' net-gnode-unresolved' : ''}`,
            title: `${n.ref} · ${t('web.openHint')}`,
            onClick: () => onOpenEntry(n.ref),
          },
          h('span', { className: `net-dot net-dot-${n.role_color || 'project'}`, 'aria-hidden': 'true' }),
          h('span', { className: 'glyph', 'aria-hidden': 'true' }, NODE_GLYPH[n.kind] || '·'),
          h('span', { className: 't' }, n.title || shortId(ref)),
        ),
        n.expandable
          ? h(
              'button',
              {
                type: 'button',
                className: 'net-gexpand',
                'aria-expanded': n.expanded ? 'true' : 'false',
                'aria-label': t('web.expandNode'),
                title: t('web.expandNode'),
                onClick: (e) => {
                  e.stopPropagation()
                  toggleExpand(n.ref)
                },
              },
              n.expanded ? '−' : '+',
            )
          : null,
      )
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
                    nodeLine(n, ref),
                    n.unresolved ? h('span', { className: 'net-tag net-tag-warn' }, t('common.unresolved')) : null,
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
                h(
                  'button',
                  { type: 'button', className: 'net-btn net-btn-quiet net-glist-node', title: `${n.ref} · ${t('web.openHint')}`, onClick: () => onOpenEntry(n.ref) },
                  h('span', { className: 'glyph', 'aria-hidden': 'true' }, NODE_GLYPH[n.kind] || '·'),
                  h('span', { className: 't' }, n.title || shortId(ref)),
                ),
                n.expandable
                  ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', 'aria-expanded': n.expanded ? 'true' : 'false', 'aria-label': t('web.expandNode'), onClick: () => toggleExpand(n.ref) }, n.expanded ? '−' : '+')
                  : null,
                n.unresolved ? h('span', { className: 'net-tag net-tag-warn' }, t('common.unresolved')) : null,
              )
            }),
            // 窄屏列表不重复画包含边（结构已由分层表达；SVG 与高级边清单仍保留）。
            edges
              .filter((e) => e.group !== 'contains' && layerIndex.get(e.from) === l.layer)
              .map((e) => h('div', { key: e.id, className: 'net-glist-edge' }, `${titleOf(e.from)} —${edgeKindLabel(e)}${e.role ? `(${roleLabel(t, e.role)})` : ''}→ ${titleOf(e.to)}`)),
          ),
        ),
      )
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
                    onClick: () => setSelectedEdge((cur) => (cur === e.id ? '' : e.id)),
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
              h('div', { className: 'net-actions' }, h('button', { type: 'button', className: 'net-btn net-btn-primary', onClick: submitEdge }, t('graph.add'))),
            ),
          )
        : null
      const notes = (data.notes || []).filter((n) => String(n).includes('overlay'))
      const edgeToggle = (k) => h(
        'button',
        { key: k, type: 'button', className: 'net-btn', 'aria-pressed': edgesOn[k] ? 'true' : 'false', onClick: () => toggleEdge(k) },
        t('graph.edge.' + k),
      )
      return h(
        'div',
        { 'aria-busy': g.busy ? 'true' : undefined },
        head,
        searchEl,
        g.status === 'error' && g.data ? h(StaleError, { t, message: g.error, onRetry: reloadG, scope: 'graph' }) : null,
        g.busy && g.data ? h(BusyLine, { t }) : null,
        h('p', { className: 'net-muted' }, t('web.graphHint')),
        notice ? h('div', { className: 'net-alert', role: 'alert' }, notice) : null,
        notes.length ? h('div', { className: 'net-degrade', role: 'status' }, notes.map((n, i) => h('div', { key: i }, String(n)))) : null,
        data.limits && data.limits.truncated ? h('div', { className: 'net-degrade', role: 'status' }, t('graph.truncated', { nodes: data.limits.omitted_nodes || 0, edges: data.limits.omitted_edges || 0 })) : null,
        h(
          'div',
          { className: 'net-card' },
          h(
            'div',
            { className: 'net-filterrow' },
            rootOpts.length > 1
              ? h(
                  'label',
                  { className: 'net-rowline' },
                  h('span', { className: 'net-muted' }, t('graph.root')),
                  h(
                    'select',
                    { className: 'net-select', value: rootOpts.some((o) => o.value === rootSel) ? rootSel : rootOpts[0] ? rootOpts[0].value : '', 'aria-label': t('graph.root'), onChange: (e) => changeRoot(e.currentTarget.value) },
                    rootOpts.map((o) => h('option', { key: o.value, value: o.value }, o.label)),
                  ),
                )
              : rootOpts.length === 1
                ? h('span', { className: 'net-tag net-tag-muted' }, rootOpts[0].label)
                : null,
            rootSel
              ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: backCurrent }, t('web.backCurrent'))
              : null,
            h(
              'label',
              { className: 'net-rowline' },
              h('span', { className: 'net-muted' }, t('graph.depth')),
              h(
                'select',
                { className: 'net-select', value: depthShown, 'aria-label': t('graph.depth'), onChange: (e) => setDepth(e.currentTarget.value) },
                depthOpts.map((d) => h('option', { key: d, value: d }, t('graph.depthOption', { d }))),
              ),
            ),
            h('span', { className: 'net-muted' }, t('graph.edges')),
            ['evidence', 'refs'].map(edgeToggle),
            edgesOn.inferred || edgesOn.personal
              ? h('button', { type: 'button', className: 'net-btn net-btn-quiet', onClick: () => setAdvOpen(true) }, t('web.extraEdgesOn'))
              : null,
            h('span', { className: 'net-tag net-tag-muted' }, t('graph.nodes', { n: nodes.length })),
            h('span', { className: 'net-tag net-tag-muted' }, t('graph.edgesCount', { n: edges.length })),
          ),
          h('div', { className: 'net-muted' }, t('graph.note')),
        ),
        h('p', { className: 'net-muted net-narrow-only' }, t('web.narrowHint')),
        graphCols,
        graphList,
        h(
          'div',
          { className: 'net-actions' },
          h(
            'button',
            {
              type: 'button',
              className: 'net-btn',
              'aria-expanded': advOpen ? 'true' : 'false',
              'aria-controls': 'net-web-advanced',
              onClick: () => setAdvOpen((x) => !x),
            },
            `${advOpen ? t('web.advancedClose') : t('web.advanced')}`,
          ),
        ),
        advOpen
          ? h(
              'div',
              { id: 'net-web-advanced' },
              h(
                'div',
                { className: 'net-card' },
                h('h3', { className: 'net-h3' }, t('graph.moreEdges')),
                h('p', { className: 'net-muted' }, t('graph.moreEdgesHint')),
                h('div', { className: 'net-filterrow' }, ['inferred', 'personal'].map(edgeToggle)),
              ),
              h(
                'div',
                { className: 'net-card' },
                h('h3', { className: 'net-h3' }, t('graph.path')),
                h(
                  'div',
                  { className: 'net-filterrow' },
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
              h('div', { className: 'net-card' }, edgeListEl),
              addForm,
            )
          : null,
      )
    }

    // ── 设置：记忆 / 知识库 / 项目；只渲染当前子区，按需加载 ──────────
    function SettingsPage({ api, state, t, onGoto, onNotice, onOpenEntry, resolution, stale, projects, binding, current, onSelectProject, onClearProject }) {
      const [section, setSection] = React.useState('memory')
      const sections = [
        { id: 'memory', labelKey: 'settings.tab.memory' },
        { id: 'library', labelKey: 'settings.tab.library' },
        { id: 'project', labelKey: 'settings.tab.project' },
      ]
      let body = null
      if (section === 'memory') {
        body = h(MemoryPage, { api, state, t })
      } else if (section === 'library') {
        body = h(
          'div',
          null,
          h('p', { className: 'net-muted' }, t('settings.libraryLead')),
          h(LibraryManager, { api, t, onNotice }),
        )
      } else {
        const pid = current ? current.project_id : ''
        const currentCard = current
          ? h(
              'div',
              { className: 'net-card' },
              h(
                'div',
                { className: 'net-rowline' },
                h('h3', { className: 'net-h3' }, t('settings.currentProject')),
                h('span', { className: 'net-tag net-tag-project' }, t('project.picker.current')),
              ),
              h('div', { className: 'net-text2' }, current.name || shortId(pid)),
              h('div', { className: 'net-mono net-muted' }, pid),
              current.root ? h('div', { className: 'net-mono net-muted' }, String(current.root)) : null,
              h(
                'div',
                { className: 'net-actions' },
                h('button', { type: 'button', className: 'net-btn net-btn-primary', onClick: () => onOpenEntry('project:' + pid) }, t('settings.openProject')),
                h('button', { type: 'button', className: 'net-btn', onClick: () => onGoto('web') }, t('page.web')),
              ),
            )
          : h('div', { className: 'net-card' }, h('div', { className: 'net-muted-block' }, t('settings.noCurrent')))
        body = h(
          'div',
          { className: 'net-settings-project' },
          h('p', { className: 'net-muted' }, t('settings.projectLead')),
          currentCard,
          current ? h(AgentAsk, { t, project: current, onNotice }) : null,
          h(
            'div',
            { className: 'net-card' },
            h('h3', { className: 'net-h3' }, t('settings.switchProject')),
            h(Picker, { t, projects, resolution, stale, binding, onSelectProject, onClearProject }),
          ),
        )
      }
      return h(
        'div',
        null,
        h('h2', { className: 'net-h2', id: 'net-page-title-settings', tabIndex: -1 }, t('page.settings')),
        h('p', { className: 'net-muted' }, t('settings.lead')),
        h(
          'div',
          { className: 'net-subnav', role: 'group', 'aria-label': t('page.settings') },
          sections.map((s) =>
            h(
              'button',
              { key: s.id, type: 'button', className: 'net-btn', 'aria-pressed': section === s.id ? 'true' : 'false', onClick: () => setSection(s.id) },
              t(s.labelKey),
            ),
          ),
        ),
        body,
      )
    }

    // ── 记忆页（第 6 页）：只拨已接线的 11 项；其余只读；不做假开关 ──────────
    // 数据：GET /okf/net/memory（session+cwd）→ {status:{memory,...}, controls, review}；
    // POST 成功后以返回的 state 整体替换本地状态；失败保留旧状态并显示 role=alert。
    // 边界：本页不发模型调用、不写 cobweb/；通过/忽略的 actor 由服务端固定，本页不传。
    function memOn(v) {
      return typeof v === 'boolean' ? v : Boolean(v && v.enabled)
    }
    function memTriggers(v) {
      return v && Array.isArray(v.trigger) ? v.trigger.filter((x) => typeof x === 'string') : []
    }
    function memOptId(o) {
      return typeof o === 'string' ? o : o && o.id !== undefined && o.id !== null ? String(o.id) : ''
    }
    function memOptOk(o) {
      return typeof o === 'string' ? true : !(o && o.supported === false)
    }
    function memOptLabel(t, oid) {
      const k = 'memory.opt.' + oid
      const s = t(k)
      return s === k ? String(oid) : s
    }
    function memKindLabel(t, kind) {
      const k = 'memory.kind.' + kind
      const s = t(k)
      return s === k ? String(kind) : s
    }
    function memRange(f) {
      const lo = f && f.min !== undefined && f.min !== null ? f.min : null
      const hi = f && f.max !== undefined && f.max !== null ? f.max : null
      if (lo !== null && hi !== null) return `${lo}–${hi}`
      if (lo !== null) return `≥${lo}`
      if (hi !== null) return `≤${hi}`
      return ''
    }
    function memFieldLabel(t, key) {
      const k = 'memory.field.' + key
      const s = t(k)
      return s === k ? String(key) : s
    }
    function memCwdOf(state) {
      return state && state.current && state.current.root ? String(state.current.root) : ''
    }
    function MemoryPage({ api, state, t }) {
      const cwd = memCwdOf(state)
      const [s, reload] = useNet(() => api.memory(), [api, cwd])
      const [live, setLive] = React.useState(null)
      const [busy, setBusy] = React.useState('')
      const busyRef = React.useRef(false)
      const [actErr, setActErr] = React.useState(null)
      const [actOk, setActOk] = React.useState(null)
      const [confirm, setConfirm] = React.useState(null)
      const [drafts, setDrafts] = React.useState({})
      // GET 带来新数据时以 GET 为准；POST 返回的 state 只在两次 GET 之间生效。
      React.useEffect(() => {
        setLive(null)
      }, [s.data])
      const data = live || s.data || null
      const status = data && data.status ? data.status : null
      const mem = (status && status.memory) || (data && data.memory) || null
      const controls = data && data.controls ? data.controls : null
      const review = data && data.review ? data.review : null
      const isBusy = busy !== ''
      // 刷新（GET）或动作（POST）进行中都锁住写操作：避免 POST 返回的 state 被后到的旧 GET 覆盖。
      const blocked = s.busy || isBusy
      const actErrMsg = actErr && typeof actErr === 'object' ? actErr.message : actErr
      const actErrLocal = Boolean(actErr && typeof actErr === 'object' && actErr.local)

      const presets = controls && Array.isArray(controls.presets) ? controls.presets : []
      const methods = controls && Array.isArray(controls.methods) ? controls.methods : []
      const sessionModes = controls && Array.isArray(controls.sessionModes) ? controls.sessionModes : []
      const notices = (mem && Array.isArray(mem.notices) ? mem.notices : []).filter((n) => n && n.kind !== 'first-slice')
      const diff = mem && Array.isArray(mem.diff) ? mem.diff : []
      const overrideIds = mem && mem.overrides && typeof mem.overrides === 'object'
        ? [...Object.keys(mem.overrides.methods || {}), ...Object.keys(mem.overrides.options || {})]
        : []
      const settingsIssues = mem && Array.isArray(mem.settingsIssues) ? mem.settingsIssues : []
      const projectKnown = Boolean(mem && mem.projectKnown)
      const presetName = (id) => {
        const p = presets.find((x) => x && x.id === id)
        return p && p.name ? String(p.name) : String(id || '')
      }
      const presetLabel = !mem ? '' : mem.preset === 'custom' ? t('memory.status.custom') : presetName(mem.preset || '')
      const modeLabel = (id) => {
        const m = sessionModes.find((x) => x && x.id === id)
        if (m && m.name) return String(m.name)
        const k = 'memory.sessionMode.' + id
        const v = t(k)
        return v === k ? String(id || '') : v
      }
      const fieldLabel = (key) => memFieldLabel(t, key)
      const rangeError = (f, raw) => {
        const key = fieldLabel(f.key)
        const rg = memRange(f)
        const n = raw === '' || raw === null || raw === undefined ? NaN : Number(raw)
        if (!Number.isFinite(n)) return t('memory.num.invalid', { key })
        if (f.min !== undefined && f.min !== null && n < f.min) return t('memory.num.outOfRange', { key, range: rg })
        if (f.max !== undefined && f.max !== null && n > f.max) return t('memory.num.outOfRange', { key, range: rg })
        return ''
      }
      const rawOf = (id, value, key) => {
        const d = drafts[id] || {}
        if (d[key] !== undefined) return d[key]
        const v = value && Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined
        return v === undefined || v === null ? '' : String(v)
      }
      const dirtyOf = (id, value, fields) => {
        const d = drafts[id] || {}
        for (const f of fields) {
          if (d[f.key] === undefined) continue
          const v = value && Object.prototype.hasOwnProperty.call(value, f.key) ? value[f.key] : undefined
          if (String(d[f.key]) !== String(v === undefined || v === null ? '' : v)) return true
        }
        return false
      }
      const setDraft = (id, key, val) => {
        setDrafts((d) => ({ ...d, [id]: { ...(d[id] || {}), [key]: val } }))
      }
      const clearDraft = (id) => {
        setDrafts((d) => {
          if (!d[id]) return d
          const next = { ...d }
          delete next[id]
          return next
        })
      }
      const doneText = (payload) => {
        if (payload.action === 'enabled') return t('memory.done.enabled', { state: payload.enabled ? t('memory.on') : t('memory.off') })
        if (payload.action === 'preset') return t('memory.done.preset', { name: presetName(payload.preset) })
        if (payload.action === 'mode') return t('memory.done.mode', { name: modeLabel(payload.mode) })
        if (payload.action === 'approve') return t('memory.done.approve')
        if (payload.action === 'dismiss') return t('memory.done.dismiss')
        if (payload.action === 'reset') return t('memory.done.reset')
        if (payload.action === 'set' && payload.id) return t('memory.done.set', { id: String(payload.id) })
        return t('memory.done.saved')
      }
      // 唯一写入口：忙时拒绝重复提交；成功用返回 state 更新，失败保留旧状态；不传 actor。
      const runAction = async (key, payload) => {
        if (busyRef.current || s.busy) return false
        busyRef.current = true
        setBusy(key)
        setActErr(null)
        setActOk(null)
        setConfirm(null)
        try {
          const res = await api.memoryAct(payload)
          if (res && res.state && (res.state.status || res.state.memory)) setLive(res.state)
          else reload()
          // 数字/下拉保存成功后清掉草稿；开关类不碰草稿（避免丢掉未保存的数字改动）。
          if (payload.action === 'set' && payload.id && /:save$/.test(String(key))) clearDraft(payload.id)
          setActOk(doneText(payload))
          return true
        } catch (e) {
          setActErr(String((e && e.message) || e))
          return false
        } finally {
          busyRef.current = false
          setBusy('')
        }
      }
      const refresh = () => {
        if (busyRef.current || s.busy) return
        setActErr(null)
        setActOk(null)
        setConfirm(null)
        setDrafts({}) // 刷新 = 丢弃未保存输入，以服务端状态为准
        reload()
      }
      const confirmRow = (kind, id, text, yesLabel, onYes) => {
        if (!confirm || confirm.kind !== kind || String(confirm.id || '') !== String(id || '')) return null
        return h(
          'div',
          { className: 'net-degrade net-mem-confirm', role: 'status', 'aria-live': 'polite' },
          h('div', null, text),
          h(
            'div',
            { className: 'net-actions' },
            h('button', { type: 'button', className: 'net-btn net-btn-primary', disabled: blocked, onClick: onYes }, yesLabel),
            h('button', { type: 'button', className: 'net-btn', disabled: blocked, onClick: () => setConfirm(null) }, t('memory.confirm.no')),
          ),
        )
      }

      // ── 空/错/加载态：标题始终存在（goPage 聚焦 net-page-title-memory） ──
      if (s.status === 'error' && !data) {
        return h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-page-title-memory', tabIndex: -1 }, t('memory.title')),
          h(ErrorState, { t, message: s.error, onRetry: reload, scope: '/okf/net/memory' }),
        )
      }
      if (!data) {
        return h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-page-title-memory', tabIndex: -1 }, t('memory.title')),
          h(Loading, { t }),
        )
      }
      if (!mem || !controls) {
        return h(
          'div',
          null,
          h('h2', { className: 'net-h2', id: 'net-page-title-memory', tabIndex: -1 }, t('memory.title')),
          s.status === 'error' ? h(StaleError, { t, message: s.error, onRetry: reload, scope: '/okf/net/memory' }) : null,
          h('div', { className: 'net-degrade' }, t('memory.badShape')),
        )
      }

      // ── 状态区 ──────────────────────────────────────────────────────
      const statusRow = (label, value, extra) => h(
        'div',
        { key: 'row:' + label, className: 'net-mem-ro' },
        h('span', { className: 'net-muted' }, label),
        h('span', { className: 'net-mem-value' }, value),
        extra || null,
      )
      const statusCard = h(
        'details',
        { className: 'net-mem-details' },
        h('summary', { id: 'net-mem-status-title' }, t('memory.status.title')),
        h(
          'div',
          { className: 'net-card net-mem-status-body' },
          statusRow(t('memory.status.enabled'), mem.enabled ? t('memory.on') : t('memory.off')),
          statusRow(
            t('memory.status.preset'),
            presetLabel,
            mem.preset === 'custom' ? h('span', { className: 'net-muted' }, t('memory.status.customHint')) : null,
          ),
          mem.requestedPreset && mem.requestedPreset !== mem.preset
            ? h('div', { className: 'net-mem-note' }, t('memory.status.requestedPreset', { name: mem.requestedPreset === 'custom' ? t('memory.status.custom') : presetName(mem.requestedPreset) }))
            : null,
          statusRow(t('memory.status.sessionMode'), modeLabel(mem.sessionMode)),
          statusRow(
            t('memory.status.project'),
            projectKnown ? t('memory.status.projectKnown') : t('memory.status.projectUnknown'),
          ),
          mem.projectKey ? statusRow(t('memory.status.projectKey'), String(mem.projectKey)) : null,
          mem.dataDir ? statusRow(t('memory.status.dataDir'), String(mem.dataDir)) : null,
          mem.settings ? statusRow(t('memory.status.settings'), String(mem.settings)) : null,
          overrideIds.length ? h('div', { className: 'net-mem-note' }, t('memory.status.overrides', { n: overrideIds.length, ids: overrideIds.join(', ') })) : null,
          diff.length ? h('div', { className: 'net-mem-note' }, t('memory.status.diff', { n: diff.length }), ' · ', diff.map((d) => d && d.id).filter(Boolean).join(', ')) : null,
          settingsIssues.length
            ? h('div', { className: 'net-degrade' }, t('memory.status.settingsIssues', { n: settingsIssues.length }), ' · ', settingsIssues.map((x) => String(x)).join('; '))
            : null,
          h('p', { className: 'net-muted' }, t('memory.reset.hint')),
          h(
            'div',
            { className: 'net-actions' },
            h('button', { type: 'button', className: 'net-btn', disabled: blocked, onClick: () => { if (!blocked) setConfirm({ kind: 'reset' }) } }, t('memory.reset')),
          ),
          confirmRow('reset', '', t('memory.reset.confirm'), t('memory.confirm.reset'), () => runAction('reset', { action: 'reset' })),
        ),
      )

      // ── 总闸 ────────────────────────────────────────────────────────
      const switchBtn = h(
        'button',
        {
          type: 'button',
          className: 'net-btn',
          'aria-pressed': mem.enabled ? 'true' : 'false',
          'aria-label': t('memory.switch.aria', { state: mem.enabled ? t('memory.on') : t('memory.off') }),
          disabled: blocked,
          onClick: () => {
            if (blocked) return
            if (mem.enabled) setConfirm({ kind: 'off' })
            else runAction('enabled', { action: 'enabled', enabled: true })
          },
        },
        mem.enabled ? t('memory.on') : t('memory.off'),
      )
      const switchCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-switch-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-switch-title' }, t('memory.switch.title')),
        h('p', { className: 'net-muted' }, t('memory.switch.hint')),
        h('div', { className: 'net-actions' }, switchBtn, h('span', { className: 'net-muted' }, t('memory.toggleHint'))),
        confirmRow('off', '', t('memory.switch.offConfirm'), t('memory.confirm.off'), () => runAction('enabled', { action: 'enabled', enabled: false })),
      )

      // ── 预设：点即应用（不弹确认）；当前预设高亮且不可重复点 ─────────
      const curPreset = presets.find((p) => p && (p.current || p.id === mem.preset)) || null
      const presetsCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-presets-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-presets-title' }, t('memory.presets.title')),
        h('p', { className: 'net-muted' }, t('memory.presets.hint')),
        mem.preset === 'custom' || (presets.length > 0 && !curPreset)
          ? h('div', { className: 'net-degrade' }, t('memory.status.custom'), ' · ', t('memory.presets.customHint'))
          : null,
        diff.length ? h('div', { className: 'net-mem-note' }, t('memory.presets.diff', { n: diff.length })) : null,
        presets.length
          ? h(
              'div',
              { className: 'net-mem-presets' },
              presets.map((p) => {
                if (!p || !p.id) return null
                const cur = p.id === mem.preset || Boolean(p.current)
                const name = p.name ? String(p.name) : String(p.id)
                const descKey = 'memory.preset.desc.' + String(p.id)
                const desc = t(descKey)
                return h(
                  'button',
                  {
                    key: String(p.id),
                    type: 'button',
                    className: 'net-mem-preset',
                    'aria-pressed': cur ? 'true' : 'false',
                    disabled: blocked || cur,
                    onClick: () => {
                      if (cur || blocked) return
                      runAction('preset:' + p.id, { action: 'preset', preset: p.id })
                    },
                  },
                  h(
                    'span',
                    { className: 'net-mem-preset-name' },
                    h('span', null, name),
                    cur ? h('span', { className: 'net-tag net-tag-ok' }, t('memory.preset.current')) : null,
                  ),
                  desc !== descKey
                    ? h('div', { className: 'net-mem-note' }, desc)
                    : p.summary ? h('div', { className: 'net-mem-note' }, String(p.summary)) : null,
                )
              }),
            )
          : h('div', { className: 'net-empty' }, t('memory.presets.empty')),
        presets.some((p) => p && (p.suitable || p.givesUp || p.cost || p.note))
          ? h(
              'details',
              { className: 'net-mem-details' },
              h('summary', null, t('memory.presets.more')),
              presets.map((p) => {
                if (!p || !p.id) return null
                return h(
                  'div',
                  { key: 'pd:' + String(p.id), className: 'net-mem-details-row' },
                  h('div', { className: 'net-mem-details-name' }, p.name ? String(p.name) : String(p.id)),
                  p.suitable ? h('div', { className: 'net-mem-note' }, t('memory.preset.suitable', { text: String(p.suitable) })) : null,
                  p.givesUp ? h('div', { className: 'net-mem-note' }, t('memory.preset.givesUp', { text: String(p.givesUp) })) : null,
                  p.cost ? h('div', { className: 'net-mem-note' }, t('memory.preset.cost', { text: String(p.cost) })) : null,
                  p.note ? h('div', { className: 'net-mem-note' }, t('memory.preset.note', { text: String(p.note) })) : null,
                )
              }),
            )
          : null,
      )

      // ── 会话模式：只影响当前会话自动面 ─────────────────────────────
      const modes = sessionModes.length
        ? sessionModes
        : ['auto', 'write-only', 'off'].map((id) => ({ id, name: modeLabel(id), current: mem.sessionMode === id }))
      const sessionCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-session-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-session-title' }, t('memory.session.title')),
        h('p', { className: 'net-muted' }, t('memory.session.hint')),
        h(
          'div',
          { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.session.title') },
          modes.map((m) => {
            if (!m || !m.id) return null
            const cur = m.current !== undefined ? Boolean(m.current) : mem.sessionMode === m.id
            return h(
              'button',
              {
                key: String(m.id),
                type: 'button',
                className: 'net-btn',
                'aria-pressed': cur ? 'true' : 'false',
                disabled: blocked || cur,
                onClick: () => {
                  if (cur || blocked) return
                  runAction('mode:' + m.id, { action: 'mode', mode: m.id })
                },
              },
              m.name ? String(m.name) : modeLabel(m.id),
              cur ? ' · ' + t('memory.preset.current') : '',
            )
          }),
        ),
      )

      // ── 11 项已接线方法（按服务端 control.kind 渲染；未识别不造假控件） ──
      const methodHead = (m) => {
        const id = String(m.id)
        const hintKey = 'memory.hint.' + id
        const hint = t(hintKey)
        return h(
          'div',
          { className: 'net-mem-head-wrap' },
          h(
            'div',
            { className: 'net-mem-head' },
            h('span', { className: 'net-tag net-tag-muted net-mono' }, id),
            h('span', { className: 'net-h3' }, m.name ? String(m.name) : id),
          ),
          hint && hint !== hintKey ? h('div', { className: 'net-mem-note' }, hint) : null,
        )
      }
      const dirtyBadge = (id, value, fields) => (dirtyOf(id, value, fields) ? h('span', { className: 'net-tag net-tag-warn' }, t('memory.dirty')) : null)
      const renderMethod = (m) => {
        if (!m || !m.id) return null
        const id = String(m.id)
        const ctrl = m.control && typeof m.control === 'object' ? m.control : null
        const value = m.value
        const kind = ctrl ? String(ctrl.kind || '') : ''
        const head = methodHead(m)
        const card = (...children) => h('div', { key: id, className: 'net-mem-method' }, head, ...children)
        const noCtrl = () => card(h('div', { className: 'net-mem-note' }, t('memory.method.controlUnsupported'), ' ', h('span', { className: 'net-mem-value' }, JSON.stringify(value === undefined ? null : value))))
        if (!ctrl) return noCtrl()

        if (kind === 'boolean') {
          const on = memOn(value)
          return card(h(
            'div',
            { className: 'net-mem-field' },
            h('button', {
              type: 'button',
              className: 'net-btn',
              'aria-pressed': on ? 'true' : 'false',
              'aria-label': t('memory.toggleAria', { id, name: m.name || id, state: on ? t('memory.on') : t('memory.off') }),
              disabled: blocked,
              onClick: () => runAction(id + ':toggle', { action: 'set', id, value: !on }),
            }, on ? t('memory.on') : t('memory.off')),
          ))
        }

        if (kind === 'triggers') {
          const on = memOn(value)
          const cur = memTriggers(value)
          const trgs = Array.isArray(ctrl.triggers) ? ctrl.triggers : []
          const supportedIds = trgs.filter(memOptOk).map(memOptId).filter(Boolean)
          const unsupportedCur = cur.filter((x) => !supportedIds.includes(x))
          const submitTrig = (nextOn, nextTrig) => runAction(id + ':trig', { action: 'set', id, value: { enabled: nextOn, trigger: nextTrig } })
          const trigBtn = (o) => {
            const oid = memOptId(o)
            if (!oid) return null
            const sup = memOptOk(o)
            const checked = cur.includes(oid)
            return h('button', {
              key: oid,
              type: 'button',
              className: 'net-btn',
              'aria-pressed': checked ? 'true' : 'false',
              disabled: blocked || !sup,
              title: sup ? undefined : t('memory.unsupportedTitle'),
              onClick: () => {
                if (!sup || blocked) return
                const next = checked ? cur.filter((x) => x !== oid) : [...cur, oid]
                submitTrig(on, next)
              },
            }, memOptLabel(t, oid) + (sup ? '' : ' · ' + t('memory.unsupported')))
          }
          const trgSupported = trgs.filter(memOptOk)
          const trgUnsupported = trgs.filter((o) => !memOptOk(o))
          return card(
            h(
              'div',
              { className: 'net-mem-field' },
              h('span', { className: 'net-muted' }, t('memory.triggers.enable')),
              h('button', {
                type: 'button',
                className: 'net-btn',
                'aria-pressed': on ? 'true' : 'false',
                'aria-label': t('memory.toggleAria', { id, name: m.name || id, state: on ? t('memory.on') : t('memory.off') }),
                disabled: blocked,
                onClick: () => submitTrig(!on, cur),
              }, on ? t('memory.on') : t('memory.off')),
            ),
            h(
              'div',
              { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
              trgSupported.map(trigBtn),
            ),
            trgUnsupported.length
              ? h(
                  'details',
                  { className: 'net-mem-details' },
                  h('summary', null, t('memory.unsupportedMore', { n: trgUnsupported.length })),
                  h(
                    'div',
                    { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
                    trgUnsupported.map(trigBtn),
                  ),
                )
              : null,
            h('div', { className: 'net-muted-block' }, t('memory.triggers.hint')),
            unsupportedCur.length
              ? h(
                  'div',
                  { className: 'net-actions' },
                  h('button', {
                    type: 'button',
                    className: 'net-btn',
                    disabled: blocked,
                    onClick: () => submitTrig(on, cur.filter((x) => supportedIds.includes(x))),
                  }, t('memory.removeUnsupported', { n: unsupportedCur.length })),
                )
              : null,
          )
        }

        if (kind === 'enum') {
          const opts = Array.isArray(ctrl.options) ? ctrl.options : []
          const curVal = value === null || value === undefined ? '' : String(value)
          const optIds = opts.map(memOptId).filter(Boolean)
          const enumBtn = (o) => {
            const oid = memOptId(o)
            if (!oid) return null
            const sup = memOptOk(o)
            const selected = oid === curVal
            return h('button', {
              key: oid,
              type: 'button',
              className: 'net-btn',
              'aria-pressed': selected ? 'true' : 'false',
              disabled: blocked || !sup || selected,
              title: sup ? undefined : t('memory.unsupportedTitle'),
              onClick: () => {
                if (!sup || selected || blocked) return
                runAction(id + ':opt', { action: 'set', id, value: oid })
              },
            }, memOptLabel(t, oid) + (sup ? '' : ' · ' + t('memory.unsupported')))
          }
          const supOpts = opts.filter(memOptOk)
          const unsupOpts = opts.filter((o) => !memOptOk(o))
          return card(
            h(
              'div',
              { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
              curVal && !optIds.includes(curVal)
                ? h('button', { key: '__current', type: 'button', className: 'net-btn', 'aria-pressed': 'true', disabled: true }, memOptLabel(t, curVal) + ' · ' + t('memory.valueCurrent'))
                : null,
              supOpts.map(enumBtn),
            ),
            unsupOpts.length
              ? h(
                  'details',
                  { className: 'net-mem-details' },
                  h('summary', null, t('memory.unsupportedMore', { n: unsupOpts.length })),
                  h(
                    'div',
                    { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
                    unsupOpts.map(enumBtn),
                  ),
                )
              : null,
          )
        }

        if (kind === 'multi') {
          const arr = Array.isArray(value) ? value.filter((x) => typeof x === 'string') : []
          const opts = Array.isArray(ctrl.options) ? ctrl.options : []
          const multiBtn = (o) => {
            const oid = memOptId(o)
            if (!oid) return null
            const sup = memOptOk(o)
            const checked = arr.includes(oid)
            return h('button', {
              key: oid,
              type: 'button',
              className: 'net-btn',
              'aria-pressed': checked ? 'true' : 'false',
              disabled: blocked || !sup,
              title: sup ? undefined : t('memory.unsupportedTitle'),
              onClick: () => {
                if (!sup || blocked) return
                const next = checked ? arr.filter((x) => x !== oid) : [...arr, oid]
                runAction(id + ':multi', { action: 'set', id, value: next })
              },
            }, memOptLabel(t, oid) + (sup ? '' : ' · ' + t('memory.unsupported')))
          }
          const supOpts = opts.filter(memOptOk)
          const unsupOpts = opts.filter((o) => !memOptOk(o))
          return card(
            h(
              'div',
              { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
              supOpts.map(multiBtn),
            ),
            unsupOpts.length
              ? h(
                  'details',
                  { className: 'net-mem-details' },
                  h('summary', null, t('memory.unsupportedMore', { n: unsupOpts.length })),
                  h(
                    'div',
                    { className: 'net-mem-opts', role: 'group', 'aria-label': t('memory.options.group', { id, name: m.name || id }) },
                    unsupOpts.map(multiBtn),
                  ),
                )
              : null,
            h('div', { className: 'net-muted-block' }, t('memory.multi.hint')),
            arr.length ? null : h('div', { className: 'net-degrade' }, t('memory.multi.none')),
          )
        }

        if (kind === 'numbers') {
          const fields = Array.isArray(ctrl.fields) ? ctrl.fields : []
          if (!fields.length) return noCtrl()
          const saveNumbers = () => {
            if (blocked) return
            const out = {}
            for (const f of fields) {
              const raw = rawOf(id, value, f.key)
              const msg = rangeError(f, raw)
              if (msg) {
                setActErr({ local: true, message: msg })
                setActOk(null)
                return
              }
              out[f.key] = Number(raw)
            }
            runAction(id + ':save', { action: 'set', id, value: out })
          }
          return card(
            h(
              'div',
              { className: 'net-mem-field' },
              fields.map((f) => h(
                'label',
                { key: f.key },
                fieldLabel(f.key),
                h('input', {
                  type: 'number',
                  className: 'net-mem-num',
                  value: rawOf(id, value, f.key),
                  min: f.min,
                  max: f.max,
                  step: f.step,
                  disabled: blocked,
                  onChange: (e) => setDraft(id, f.key, e.currentTarget.value),
                }),
                memRange(f) ? h('span', { className: 'net-muted' }, t('memory.range', { range: memRange(f) })) : null,
              )),
            ),
            h(
              'div',
              { className: 'net-actions' },
              h('button', { type: 'button', className: 'net-btn net-btn-primary', disabled: blocked, onClick: saveNumbers, 'aria-label': t('memory.saveFor', { id }) }, t('memory.save')),
              dirtyBadge(id, value, fields),
            ),
          )
        }

        if (kind === 'object') {
          const fields = Array.isArray(ctrl.fields) ? ctrl.fields : []
          if (!fields.length) return noCtrl()
          const on = memOn(value)
          const curNums = () => {
            const out = {}
            for (const f of fields) {
              const n = value && value[f.key] !== undefined && value[f.key] !== null ? Number(value[f.key]) : NaN
              if (Number.isFinite(n)) out[f.key] = n
            }
            return out
          }
          const saveNumbers = () => {
            if (blocked) return
            const out = {}
            for (const f of fields) {
              const raw = rawOf(id, value, f.key)
              const msg = rangeError(f, raw)
              if (msg) {
                setActErr({ local: true, message: msg })
                setActOk(null)
                return
              }
              out[f.key] = Number(raw)
            }
            runAction(id + ':save', { action: 'set', id, value: { enabled: on, ...out } })
          }
          return card(
            h(
              'div',
              { className: 'net-mem-field' },
              h('button', {
                type: 'button',
                className: 'net-btn',
                'aria-pressed': on ? 'true' : 'false',
                'aria-label': t('memory.toggleAria', { id, name: m.name || id, state: on ? t('memory.on') : t('memory.off') }),
                disabled: blocked,
                onClick: () => runAction(id + ':toggle', { action: 'set', id, value: { enabled: !on, ...curNums() } }),
              }, on ? t('memory.on') : t('memory.off')),
              fields.map((f) => h(
                'label',
                { key: f.key },
                fieldLabel(f.key),
                h('input', {
                  type: 'number',
                  className: 'net-mem-num',
                  value: rawOf(id, value, f.key),
                  min: f.min,
                  max: f.max,
                  step: f.step,
                  disabled: blocked,
                  onChange: (e) => setDraft(id, f.key, e.currentTarget.value),
                }),
                memRange(f) ? h('span', { className: 'net-muted' }, t('memory.range', { range: memRange(f) })) : null,
              )),
            ),
            h(
              'div',
              { className: 'net-actions' },
              h('button', { type: 'button', className: 'net-btn net-btn-primary', disabled: blocked, onClick: saveNumbers, 'aria-label': t('memory.saveFor', { id }) }, t('memory.save')),
              dirtyBadge(id, value, fields),
            ),
            h('div', { className: 'net-muted-block' }, t('memory.object.hint')),
          )
        }

        if (kind === 'selects') {
          const fields = Array.isArray(ctrl.fields) ? ctrl.fields : []
          const roKeys = Array.isArray(ctrl.readonly) ? ctrl.readonly : []
          if (!fields.length && !roKeys.length) return noCtrl()
          const curOf = (f) => {
            const r = rawOf(id, value, f.key)
            if (r !== '') return r
            const opts = Array.isArray(f.options) ? f.options : []
            // 没有当前值时默认落到第一个可用选项，不默认到禁用项。
            const o0 = opts.find(memOptOk) || opts[0]
            return o0 ? memOptId(o0) : ''
          }
          // 当前值不在服务端给出的选项里（如历史值 explicit=ask / auto=direct）：
          // 面板只开放当前可用的值；标出并要求先改成可用值，避免必然 400 的保存。
          const selInfo = (f) => {
            const opts = Array.isArray(f.options) ? f.options : []
            const optIds = opts.map(memOptId).filter(Boolean)
            const cur = curOf(f)
            return { opts, optIds, cur, stale: Boolean(cur) && !optIds.includes(cur) }
          }
          const staleSelect = fields.some((f) => selInfo(f).stale)
          const saveSelects = () => {
            if (blocked || staleSelect) return
            const out = {}
            for (const f of fields) out[f.key] = curOf(f)
            // 只读字段保留原值（如 risky）；不修改、不省略。
            for (const k of roKeys) {
              if (value && Object.prototype.hasOwnProperty.call(value, k)) out[k] = value[k]
            }
            runAction(id + ':save', { action: 'set', id, value: out })
          }
          return card(
            h(
              'div',
              { className: 'net-mem-field' },
              fields.map((f) => {
                const { opts, optIds, cur, stale } = selInfo(f)
                return h(
                  'label',
                  { key: f.key },
                  fieldLabel(f.key),
                  h(
                    'select',
                    {
                      className: 'net-select',
                      value: cur,
                      disabled: blocked,
                      onChange: (e) => setDraft(id, f.key, e.currentTarget.value),
                    },
                    stale ? h('option', { key: '__current', value: cur, disabled: true }, memOptLabel(t, cur) + ' · ' + t('memory.valueCurrent') + ' · ' + t('memory.unsupported')) : null,
                    opts.map((o) => {
                      const oid = memOptId(o)
                      if (!oid) return null
                      const sup = memOptOk(o)
                      return h('option', { key: oid, value: oid, disabled: !sup }, memOptLabel(t, oid) + (sup ? '' : ' · ' + t('memory.unsupported')))
                    }),
                  ),
                )
              }),
            ),
            staleSelect ? h('div', { className: 'net-degrade' }, t('memory.selects.needSupported')) : null,
            roKeys.map((k) => h(
              'div',
              { key: 'ro:' + k, className: 'net-mem-note' },
              t('memory.readonlyField', { label: fieldLabel(k), value: value && value[k] !== undefined && value[k] !== null ? memOptLabel(t, String(value[k])) : '—' }),
            )),
            h('div', { className: 'net-mem-note' }, ctrl.note ? String(ctrl.note) : t('memory.wrt.riskyNote')),
            h(
              'div',
              { className: 'net-actions' },
              h('button', { type: 'button', className: 'net-btn net-btn-primary', disabled: blocked || staleSelect, onClick: saveSelects, 'aria-label': t('memory.saveFor', { id }) }, t('memory.save')),
              dirtyBadge(id, value, fields),
            ),
            h('div', { className: 'net-muted-block' }, t('memory.selects.hint')),
          )
        }

        return noCtrl()
      }
      const methodsCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-methods-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-methods-title' }, t('memory.methods.title', { n: methods.length })),
        h('p', { className: 'net-muted' }, t('memory.methods.hint')),
        methods.length ? h('div', { className: 'net-mem-grid' }, methods.map(renderMethod)) : h('div', { className: 'net-empty' }, t('memory.methods.empty')),
      )

      // ── notices（只提示、不改值、不阻塞） ───────────────────────────
      const noticesCard = notices.length ? h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-notices-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-notices-title' }, t('memory.notices.title', { n: notices.length })),
        h('p', { className: 'net-muted' }, t('memory.notices.hint')),
        notices.map((n, i) => {
          const sev = n && n.severity === 'warn' ? 'warn' : 'info'
          const kindKey = n && n.kind ? 'memory.notices.kind.' + n.kind : ''
          const kindText = kindKey ? t(kindKey) : ''
          return h(
            'div',
            { key: 'n:' + (n && n.code ? n.code : i) + ':' + i, className: sev === 'warn' ? 'net-degrade' : 'net-mem-review' },
            h('span', { className: 'net-tag ' + (sev === 'warn' ? 'net-tag-warn' : 'net-tag-muted') }, t('memory.notices.severity.' + sev)),
            n && n.kind ? h('span', { className: 'net-tag net-tag-muted' }, kindText && kindText !== kindKey ? kindText : String(n.kind)) : null,
            n && n.code ? h('span', { className: 'net-mono' }, String(n.code)) : null,
            h('span', { className: 'net-mem-ro-note' }, n && n.message ? String(n.message) : ''),
            n && Array.isArray(n.ids) && n.ids.length ? h('span', { className: 'net-muted' }, t('memory.notices.ids', { ids: n.ids.map((x) => String(x)).join(', ') })) : null,
          )
        }),
      ) : null

      // ── 候选/争议：通过/忽略用卡片 ref（memory:<scope>:<id>，服务端 id 字段兼容）；
      //    通过需一次确认、忽略立即；都不传 actor（服务端固定 human:<userName>）。 ──
      const reviewPending = review && Array.isArray(review.pending) ? review.pending : []
      const pendingCount = review && review.pendingCount !== undefined && review.pendingCount !== null ? Number(review.pendingCount) : reviewPending.length
      const conflicts = review && Array.isArray(review.conflicts) ? review.conflicts : []
      const expired = review && Array.isArray(review.expired) ? review.expired : []
      const reviewIssues = review && Array.isArray(review.issues) ? review.issues : []
      const reviewNotes = review && Array.isArray(review.notes) ? review.notes : []
      const reviewCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-review-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-review-title' }, t('memory.review.title', { n: pendingCount })),
        h('p', { className: 'net-muted' }, t('memory.review.hint')),
        reviewPending.length
          ? reviewPending.map((c, i) => {
              const card = c && typeof c === 'object' ? c : {}
              const sendId = card.ref ? String(card.ref) : card.id !== undefined && card.id !== null ? String(card.id) : ''
              const title = card.title ? String(card.title) : sendId || '—'
              const st = card.status === 'disputed' ? 'disputed' : 'candidate'
              return h(
                'div',
                { key: 'r:' + (sendId || i), className: 'net-mem-review' },
                h(
                  'div',
                  { className: 'net-mem-head' },
                  h('span', { className: 'net-tag net-tag-muted net-mono' }, card.id ? String(card.id) : '—'),
                  h('span', { className: 'net-tag ' + (st === 'disputed' ? 'net-tag-danger' : 'net-tag-warn') }, t('memory.review.status.' + st)),
                  h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.kind', { kind: card.kind ? memKindLabel(t, String(card.kind)) : '—' })),
                  h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.scope', { scope: card.scope ? memOptLabel(t, String(card.scope)) : '—' })),
                  h('span', { className: 'net-grow' }),
                  h('span', { className: 'net-muted' }, t('memory.review.updated', { time: card.updated_at ? String(card.updated_at) : '—' })),
                ),
                h('div', { className: 'net-mem-ro-title' }, title),
                card.snippet ? h('div', { className: 'net-mem-snippet' }, String(card.snippet)) : null,
                card.supersedes ? h('div', { className: 'net-mem-note' }, t('memory.review.supersedes', { ref: String(card.supersedes) })) : null,
                h(
                  'div',
                  { className: 'net-actions' },
                  h('button', {
                    type: 'button',
                    className: 'net-btn net-btn-primary',
                    disabled: blocked || !sendId,
                    'aria-label': t('memory.review.approveAria', { title }),
                    onClick: () => { if (!blocked && sendId) setConfirm({ kind: 'approve', id: sendId }) },
                  }, t('memory.review.approve')),
                  h('button', {
                    type: 'button',
                    className: 'net-btn',
                    disabled: blocked || !sendId,
                    'aria-label': t('memory.review.dismissAria', { title }),
                    onClick: () => { if (!blocked && sendId) runAction('dismiss:' + sendId, { action: 'dismiss', id: sendId }) },
                  }, t('memory.review.dismiss')),
                ),
                confirmRow('approve', sendId, t('memory.review.approveConfirm', { title }), t('memory.confirm.approve'), () => runAction('approve:' + sendId, { action: 'approve', id: sendId })),
              )
            })
          : h('div', { className: 'net-muted-block' }, t('memory.review.empty')),
        pendingCount > reviewPending.length
          ? h('div', { className: 'net-muted-block' }, t('memory.review.more', { n: pendingCount - reviewPending.length }))
          : null,
        reviewNotes.length ? reviewNotes.map((x, i) => h('div', { key: 'rn:' + i, className: 'net-mem-note' }, String(x))) : null,
      )

      // ── 同标题冲突（只读，不自动裁决） ──────────────────────────────
      const conflictsCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-conflicts-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-conflicts-title' }, t('memory.conflicts.title', { n: conflicts.length })),
        h('p', { className: 'net-muted' }, t('memory.conflicts.hint')),
        conflicts.length
          ? conflicts.map((c, i) => h(
              'div',
              { key: 'cf:' + i, className: 'net-mem-ro' },
              h('span', { className: 'net-mem-ro-title' }, c && c.title ? String(c.title) : '—'),
              h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.scope', { scope: c && c.scope ? memOptLabel(t, String(c.scope)) : '—' })),
              h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.kind', { kind: c && c.kind ? memKindLabel(t, String(c.kind)) : '—' })),
              c && c.note ? h('span', { className: 'net-mem-ro-note' }, String(c.note)) : null,
              c && Array.isArray(c.ids) && c.ids.length ? h('span', { className: 'net-mem-value' }, t('memory.conflicts.ids', { ids: c.ids.map((x) => String(x)).join(', ') })) : null,
            ))
          : h('div', { className: 'net-muted-block' }, t('memory.conflicts.none')),
      )

      // ── 过期（只读） ────────────────────────────────────────────────
      const expiredCard = h(
        'section',
        { className: 'net-card', 'aria-labelledby': 'net-mem-expired-title' },
        h('h3', { className: 'net-h3', id: 'net-mem-expired-title' }, t('memory.expired.title', { n: expired.length })),
        h('p', { className: 'net-muted' }, t('memory.expired.hint')),
        expired.length
          ? expired.map((c, i) => h(
              'div',
              { key: 'ex:' + i, className: 'net-mem-ro' },
              h('span', { className: 'net-tag net-tag-muted net-mono' }, c && c.id ? String(c.id) : '—'),
              h('span', { className: 'net-mem-ro-title' }, c && c.title ? String(c.title) : '—'),
              h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.scope', { scope: c && c.scope ? memOptLabel(t, String(c.scope)) : '—' })),
              h('span', { className: 'net-tag net-tag-muted' }, t('memory.review.kind', { kind: c && c.kind ? memKindLabel(t, String(c.kind)) : '—' })),
              c && c.valid_until ? h('span', { className: 'net-muted' }, t('memory.review.until', { time: String(c.valid_until) })) : null,
            ))
          : h('div', { className: 'net-muted-block' }, t('memory.expired.none')),
      )

      // ── review 读库问题（存储/设置问题只读提示；不阻塞） ────────────
      const issuesCard = reviewIssues.length
        ? h(
            'section',
            { className: 'net-card', 'aria-labelledby': 'net-mem-issues-title' },
            h('h3', { className: 'net-h3', id: 'net-mem-issues-title' }, t('memory.review.issues', { n: reviewIssues.length })),
            reviewIssues.map((it, i) => h(
              'div',
              { key: 'ri:' + i, className: 'net-mem-ro' },
              h('span', { className: 'net-tag net-tag-warn' }, it && it.level ? String(it.level) : 'WARN'),
              h('span', { className: 'net-mono' }, it && it.code ? String(it.code) : '—'),
              h('span', { className: 'net-mem-ro-note' }, it && it.message ? String(it.message) : ''),
              it && it.scope ? h('span', { className: 'net-muted' }, t('memory.review.scope', { scope: memOptLabel(t, String(it.scope)) })) : null,
            )),
          )
        : null

      return h(
        'div',
        { 'aria-busy': s.busy || isBusy ? 'true' : undefined },
        h('h2', { className: 'net-h2', id: 'net-page-title-memory', tabIndex: -1 }, t('memory.title')),
        h('p', { className: 'net-muted' }, t('memory.lead')),
        h(
          'div',
          { className: 'net-actions' },
          h('button', { type: 'button', className: 'net-btn', disabled: s.busy || isBusy, onClick: refresh }, t('nav.refresh')),
        ),
        s.status === 'error' ? h(StaleError, { t, message: s.error, onRetry: reload, scope: '/okf/net/memory' }) : null,
        s.busy ? h(BusyLine, { t }) : null,
        isBusy ? h('div', { className: 'net-busy', role: 'status', 'aria-busy': 'true' }, t('memory.working')) : null,
        actErr ? h('div', { className: 'net-alert', role: 'alert' }, actErrLocal ? t('memory.localInvalid', { message: actErrMsg }) : t('memory.actionFailed', { message: actErrMsg })) : null,
        actOk ? h('div', { className: 'net-notice', role: 'status', 'aria-live': 'polite' }, actOk) : null,
        switchCard,
        presetsCard,
        sessionCard,
        methodsCard,
        statusCard,
        noticesCard,
        reviewCard,
        conflictsCard,
        expiredCard,
        issuesCard,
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
