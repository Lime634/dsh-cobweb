// 首期依赖/冲突/偏差提示（notices）：只提示，不改值、不阻塞保存。
//
// 13 §9 的完整依赖/冲突表没有逐条落成；这里只覆盖首期 WIRED 11 项里“会改变运行结果”的组合：
// - dependency / conflict：某方法在当前组合下不会生效，或与另一方法的实际行为冲突；
// - first-slice：13 的目标形状与首期实际形状不同（如 CAP-02 同步摘录、INJ-05 无摘要）。
// 与 pending 分开：pending = “要求了但没生效”；notices = “已生效的组合在首期实际会发生什么”。
// design / 未接线项仍由 /memory set 拒绝或进 pending:unwired，不在这里重复。

const CAP02_UNSUPPORTED_TRIGGERS = ['decision', 'event', 'turn-start', 'compaction', 'per-turn']
const INJ01_FIRST_TRIGGERS = ['session-start', 'turn', 'step', 'explicit']
const INJ01_SUPPORTED_TRIGGERS = [...INJ01_FIRST_TRIGGERS, 'compaction']
const INJ01_UNSUPPORTED_TRIGGERS = ['pre-action', 'failure']

function push(notices, code, kind, severity, ids, message) {
  notices.push({ code, kind, severity, ids, message })
}

function triggerOf(method) {
  const t = method?.value?.trigger
  return Array.isArray(t) ? t.filter((x) => typeof x === 'string') : []
}

function join(xs) {
  return xs.join('、')
}

/**
 * 从已解析配置推导首期提示。纯函数、只读；不改变 resolved，也不抛错。
 * @param {object} resolved resolveMemoryConfig() / resolveFor() 的结果
 * @returns {Array<{code:string, kind:'dependency'|'conflict'|'first-slice', severity:'warn'|'info', ids:string[], message:string}>}
 */
export function deriveNotices(resolved) {
  const notices = []
  if (!resolved || resolved.enabled === false) return notices

  const methods = resolved.methods ?? {}
  const on = (id) => Boolean(methods[id]?.enabled)
  const scopes = resolved.scopes ?? {}
  const capture = resolved.capture ?? {}
  const wrt = methods['WRT-01']?.value ?? { explicit: 'direct', auto: 'candidate', risky: 'ask' }

  const capOn = on('CAP-02')
  const injOn = on('INJ-01')
  const inj04 = on('INJ-04')
  const anyScope = Boolean(scopes.user || scopes.project || scopes.session)

  // ── INJ：注入/重注入依赖 ────────────────────────────────────────────────
  if (inj04 && !injOn) {
    push(
      notices,
      'INJ-04_REQUIRES_INJ-01',
      'dependency',
      'warn',
      ['INJ-04', 'INJ-01'],
      '「压缩后恢复记忆」依赖「自动带入记忆」；后者关闭时，压缩后不会重新带入记忆。',
    )
  }

  if (injOn && !on('INJ-08')) {
    push(
      notices,
      'INJ-01_WITHOUT_INJ-08',
      'dependency',
      'info',
      ['INJ-01', 'INJ-08'],
      '「主动检索记忆」关闭只会撤回 memory_* 工具；「自动带入记忆」与 /memory 仍然生效（关闭工具不等于关闭记忆；读取由内置检索承担）。',
    )
  }

  if (injOn) {
    const triggers = triggerOf(methods['INJ-01'])
    if (triggers.length) {
      const supported = triggers.filter((t) => INJ01_SUPPORTED_TRIGGERS.includes(t))
      const firsts = triggers.filter((t) => INJ01_FIRST_TRIGGERS.includes(t))
      const extras = triggers.filter((t) => INJ01_UNSUPPORTED_TRIGGERS.includes(t))
      if (!supported.length) {
        push(
          notices,
          'INJ-01_TRIGGER_UNSUPPORTED',
          'conflict',
          'warn',
          ['INJ-01'],
          `「自动带入记忆」未选择任何可用的触发时机（当前：${join(triggers)}）；不会发生自动带入。`,
        )
      } else {
        if (!firsts.length && supported.includes('compaction')) {
          if (inj04) {
            push(
              notices,
              'INJ-01_TRIGGER_COMPACTION_ONLY',
              'first-slice',
              'info',
              ['INJ-01', 'INJ-04'],
              '「自动带入记忆」仅选择「压缩后」：首轮与后续轮次不自动带入，仅在压缩后重新构建（之后沿用缓存）。',
            )
          } else {
            push(
              notices,
              'INJ-01_TRIGGER_COMPACTION_ONLY',
              'conflict',
              'warn',
              ['INJ-01', 'INJ-04'],
              '「自动带入记忆」仅选择「压缩后」，且「压缩后恢复记忆」关闭：首轮与后续轮次不自动带入，压缩后也不会重新带入，实际不会发生自动带入。',
            )
          }
        }
        if (extras.length) {
          push(
            notices,
            'INJ-01_TRIGGER_EXTRAS',
            'first-slice',
            'info',
            ['INJ-01'],
            `「自动带入记忆」含暂未支持的触发时机（${join(extras)}）；将被忽略。`,
          )
        }
      }
    }
  }

  // ── CAP：捕获依赖/触发/写策略 ──────────────────────────────────────────
  if (capOn) {
    push(
      notices,
      'CAP-02_SYNC_FIRST_SLICE',
      'first-slice',
      'info',
      ['CAP-02', 'LIF-07'],
      '「自动记录对话」目前采用同步轮末摘录，不使用后台队列（LIF-07 未接线）；无重试与失败封存。',
    )
  }

  if (capOn) {
    const triggers = triggerOf(methods['CAP-02'])
    if (triggers.length) {
      const hasTurnEnd = triggers.includes('turn-end')
      const extras = triggers.filter((t) => CAP02_UNSUPPORTED_TRIGGERS.includes(t))
      if (!hasTurnEnd) {
        push(
          notices,
          'CAP-02_TRIGGER_NO_TURN_END',
          'conflict',
          'warn',
          ['CAP-02'],
          `「自动记录对话」的触发时机不含「轮末总结」（当前：${join(triggers)}）；目前仅支持轮末记录，不会产生候选。`,
        )
      } else if (extras.length) {
        push(
          notices,
          'CAP-02_TRIGGER_EXTRAS',
          'first-slice',
          'info',
          ['CAP-02'],
          `「自动记录对话」含暂未支持的触发时机（${join(extras)}）；仅处理「轮末总结」，其余忽略。`,
        )
      }
    }
  }

  if (capOn && wrt.auto === 'off') {
    push(
      notices,
      'CAP-02_WRITE_POLICY_OFF',
      'conflict',
      'warn',
      ['CAP-02', 'WRT-01'],
      '「写入规则与审批」将自动写入设为关闭：「自动记录对话」产生的内容会被跳过，不会生成候选（手动写入仅受手动写入规则约束）。',
    )
  }

  if (on('CAP-01') && wrt.explicit === 'off') {
    push(
      notices,
      'CAP-01_WRITE_POLICY_OFF',
      'conflict',
      'warn',
      ['CAP-01', 'WRT-01'],
      '「写入规则与审批」将手动写入设为关闭：手动写入请求会被拒绝（自动记录仍按自动写入规则处理）。',
    )
  }

  // ── 作用域 ───────────────────────────────────────────────────────────────
  if (!anyScope && (injOn || capOn)) {
    const ids = []
    if (injOn) ids.push('INJ-01')
    if (capOn) ids.push('CAP-02')
    const what = injOn && capOn ? '自动带入没有数据来源，自动记录没有可写范围' : injOn ? '自动带入没有数据来源' : '自动记录没有可写范围'
    push(notices, 'NO_SCOPE_ENABLED', 'conflict', 'warn', ids, `生效范围全关：${what}（手动读写仍可用）。`)
  }

  if (capOn && anyScope) {
    const cs = capture.scope
    if ((cs === 'user' || cs === 'project' || cs === 'session') && scopes[cs] === false) {
      push(
        notices,
        'CAPTURE_SCOPE_FALLBACK',
        'first-slice',
        'info',
        ['CAP-02'],
        `自动记录选择的范围（${cs}）已关闭：将回退到其他可用范围（全部关闭时失败）；如需固定使用该范围，请同时开启它。`,
      )
    }
  }

  // ── INJ-05 形态：首期无摘要/索引 ───────────────────────────────────────
  if (injOn) {
    const inj05 = String(methods['INJ-05']?.value ?? 'map+snippet')
    if (inj05 === 'map+summary') {
      push(
        notices,
        'INJ-05_SUMMARY_NOT_IMPLEMENTED',
        'first-slice',
        'info',
        ['INJ-05', 'INJ-01'],
        '「带入内容形式」为「地图 + 摘要」：目前不生成摘要与索引，实际只带入地图，不提供命中片段（需要命中片段时请选择「地图 + 片段」或「地图 + 摘要 + 片段」）。',
      )
    } else if (inj05 === 'map+summary+snippet') {
      push(
        notices,
        'INJ-05_SUMMARY_NOT_IMPLEMENTED',
        'first-slice',
        'info',
        ['INJ-05', 'INJ-01'],
        '「带入内容形式」为「地图 + 摘要 + 片段」：目前不生成摘要，实际按地图与命中片段带入。',
      )
    } else if (inj05 === 'summary+index+few-snippets') {
      push(
        notices,
        'INJ-05_SUMMARY_NOT_IMPLEMENTED',
        'first-slice',
        'info',
        ['INJ-05', 'INJ-01'],
        '「带入内容形式」为「摘要 + 目录 + 少量片段」：目前不生成摘要与索引，实际按地图与命中片段带入（片段条数受「每轮带入上限」限制）。',
      )
    }
  }

  return notices
}
