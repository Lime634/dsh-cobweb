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
      'INJ-04 压缩边界依赖 INJ-01；INJ-01 关时压缩后不会重注入，INJ-04 首期不生效。',
    )
  }

  if (injOn && !on('INJ-08')) {
    push(
      notices,
      'INJ-01_WITHOUT_INJ-08',
      'dependency',
      'info',
      ['INJ-01', 'INJ-08'],
      'INJ-08 关只撤下 memory_* 工具；INJ-01 自动注入与 /memory 仍生效（关工具≠关记忆；13 §6 写的 INJ-08 读取依赖在首期由内置检索承担）。',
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
          `INJ-01.trigger 不含首期支持的触发点（session-start / turn / step / explicit / compaction；当前：${join(triggers)}）；自动注入不会发生。`,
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
              'INJ-01.trigger 不含 session-start / turn / step / explicit，仅 compaction：首轮/后续不注入，只有压缩后会重新构建（之后沿缓存）。',
            )
          } else {
            push(
              notices,
              'INJ-01_TRIGGER_COMPACTION_ONLY',
              'conflict',
              'warn',
              ['INJ-01', 'INJ-04'],
              'INJ-01.trigger 只有 compaction 且 INJ-04 关：首轮/后续不注入，也没有压缩后重注入，INJ-01 实际不会注入。',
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
            `INJ-01.trigger 含首期未实现的触发点（${join(extras)}）；会被忽略。`,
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
      'CAP-02 首期是同步轮末摘录，不使用 LIF-07 队列/后台（LIF-07 开关未接线）；无重试/失败封存；13 §6 的队列依赖在首期不成立。',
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
          `CAP-02.trigger 不含 turn-end（当前：${join(triggers)}）；首期只实现轮末捕获，不会产生候选。`,
        )
      } else if (extras.length) {
        push(
          notices,
          'CAP-02_TRIGGER_EXTRAS',
          'first-slice',
          'info',
          ['CAP-02'],
          `CAP-02.trigger 含首期未实现的触发点（${join(extras)}）；只会处理 turn-end，其余忽略。`,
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
      'WRT-01.auto=off：自动捕获会被写入策略跳过，CAP-02 不会产生候选（显式写入仅受 WRT-01.explicit 约束）。',
    )
  }

  if (on('CAP-01') && wrt.explicit === 'off') {
    push(
      notices,
      'CAP-01_WRITE_POLICY_OFF',
      'conflict',
      'warn',
      ['CAP-01', 'WRT-01'],
      'WRT-01.explicit=off：显式写入会被拒绝，CAP-01 实际不可写（自动捕获仍按 WRT-01.auto）。',
    )
  }

  // ── 作用域 ───────────────────────────────────────────────────────────────
  if (!anyScope && (injOn || capOn)) {
    const ids = []
    if (injOn) ids.push('INJ-01')
    if (capOn) ids.push('CAP-02')
    const what = injOn && capOn ? '自动注入没有数据源，自动捕获没有可写作用域' : injOn ? '自动注入没有数据源' : '自动捕获没有可写作用域'
    push(notices, 'NO_SCOPE_ENABLED', 'conflict', 'warn', ids, `user / project / session 作用域全关：${what}（显式读写仍可用）。`)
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
        `capture.scope=${cs} 但该作用域已关闭：自动捕获会回退到其他可用作用域（或无可用时失败）；要固定轨道请同时打开 ${cs}。`,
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
        'INJ-05=map+summary：首期无摘要/索引，实际只注入地图，不给命中片段（需要命中请用 map+snippet 或 map+summary+snippet）。',
      )
    } else if (inj05 === 'map+summary+snippet') {
      push(
        notices,
        'INJ-05_SUMMARY_NOT_IMPLEMENTED',
        'first-slice',
        'info',
        ['INJ-05', 'INJ-01'],
        'INJ-05=map+summary+snippet：首期无摘要，实际按地图+命中片段注入。',
      )
    } else if (inj05 === 'summary+index+few-snippets') {
      push(
        notices,
        'INJ-05_SUMMARY_NOT_IMPLEMENTED',
        'first-slice',
        'info',
        ['INJ-05', 'INJ-01'],
        'INJ-05=summary+index+few-snippets：首期无摘要/索引，实际按地图+命中片段注入（片段条数受 INJ-06.maxEntries 限制）。',
      )
    }
  }

  return notices
}
