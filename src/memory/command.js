// /memory 命令：人确认入口 + 开关/配置 + 条目的显式读写 + 审计/导入导出/备份。
// 人确认（approve/dismiss）只在这里（或 HTTP 面板）发生，actor 是 human:<userName>；
// 模型工具没有批准入口。命令不做验收/签字。

import fs from 'node:fs'
import path from 'node:path'

import { parseArgv, parseFlags, clip } from './util.js'
import { writeAtomic } from '../bundle.js'

const BOOL = ['json', 'all', 'include-expired', 'candidate', 'hard', 'yes', 'entries', 'injections', 'verbose']

const HELP = `用法：/memory <子命令>
状态/开关：
  status [--entries] [--limit N] [--json]     开关、预设、依赖/冲突提示、计数、待确认、预算、最近审计
  on | off                                     总闸（关=停止新动作，不删数据；数据仍可读）
  preset [manual|compat|balanced|okf|full]     查看/切换预设（首启默认 manual；balanced 仅推荐高亮）
  set <ID> <value>                             自定义单个方法/选项（未实现/不支持的值会拒绝；依赖/冲突提示不阻塞保存）
  tools [review on|off]                        工具组（admin/causal 首期未实现，不注册）
  mode [auto|write-only|off]                   本会话自动面模式（不影响显式工具/命令）
  reset                                        清空运行时设置，回到 config 默认
条目：
  list [--scope ..] [--kind ..] [--all]       列出（默认 active+candidate+disputed）
  search <词> [--include ..] [--include-expired] [--all]
  read <id|memory:scope:id> [--json]
  add --kind fact --title ".." --body ".." [--scope user|project|session] [--tags a,b] [--candidate]
  update <id> [--title ..] [--body ..] [--tags ..] [--valid-until ..] [--supersedes ..] [--candidate]
  forget <id> [--reason ..]                    归档（软删）
  unforget <id>                                恢复 archived/rejected/disputed（/memory restore 用于备份）
  handoff [--title .. --body ..]               写/看 handoff 条目
人工确认：
  proposals [--json]                           待确认候选
  review [--json]                              候选/争议/冲突/过期
  proposals approve <id> | dismiss <id> [--reason ..]
  review approve <id> | dismiss <id> [--reason ..]
  review inspect <id>
审计/健康/控制：
  audit [--injections] [--limit N]             审计/最近注入
  health [--json]                              结构健康（不是内容对错/验收）
  budgets                                      注入/捕获预算与最近注入
  reindex                                      重建 multi-md 的 MEMORY.md 索引
  migrate <single-md|multi-md>                 迁移主形态（先备份）
  export [--format json|md] [--out 路径]       导出（只读；不导出凭据）
  import <路径>                                导入（只进候选，需人确认；不自动生效）
  adapters                                     支持的导入/导出格式
  backup [--label ..] | backups | restore <name>（备份名）
  trash | purge <id> --yes [--reason ..]       硬删（进 trash，可查）
  home | help`

function jsonText(obj) {
  return JSON.stringify(obj, null, 2)
}

function parseValue(raw) {
  const s = String(raw ?? '').trim()
  const low = s.toLowerCase()
  if (low === 'on' || low === 'true') return true
  if (low === 'off' || low === 'false') return false
  if (low === 'null') return null
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      return JSON.parse(s)
    } catch {
      throw Object.assign(new Error(`E_MEMORY_VALUE 值不是合法 JSON：${clip(s, 40)}`), { code: 'E_MEMORY_VALUE' })
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  return s
}

function formatWarnings(warnings) {
  return warnings?.length ? `\n提示：\n${warnings.map((w) => `  · ${w}`).join('\n')}` : ''
}

function formatEntry(entry) {
  const lines = [
    `${entry.title}（${entry.id}）`,
    `kind=${entry.kind} · status=${entry.status} · trust=${entry.trust} · scope=${entry.scope ?? '-'} · v${entry.version ?? 1}`,
    `updated=${entry.updated_at ?? '-'}${entry.valid_until ? ` · valid_until=${entry.valid_until}` : ''}${entry.verified?.by ? ` · verified=${entry.verified.by}@${entry.verified.at}` : ''}`,
  ]
  if (entry.tags?.length) lines.push(`tags: ${entry.tags.join(', ')}`)
  if (entry.supersedes) lines.push(`supersedes: ${entry.supersedes}`)
  if (entry.superseded_by) lines.push(`superseded_by: ${entry.superseded_by}`)
  if (entry.body != null) {
    lines.push('', entry.body)
  }
  return lines.join('\n')
}

function formatHits(res, { heading = '命中' } = {}) {
  if (!res.hits?.length) return `${heading}：0 条${res.notes?.length ? `\n${res.notes.join('\n')}` : ''}`
  const lines = [`${heading} ${res.count} 条（匹配 ${res.totalMatched ?? res.count}）`]
  for (const h of res.hits) {
    lines.push(`- ${h.title}（${h.id} · ${h.kind} · ${h.status} · ${h.trust} · ${h.scope}${h.valid_until ? ` · 至 ${h.valid_until}` : ''}${h.expired ? ' · 已过期' : ''}）`)
    if (h.snippet) lines.push(`  ${h.snippet.replace(/\n+/g, ' ')}`)
  }
  if (res.notes?.length) lines.push('', ...res.notes.map((n) => `提示：${n}`))
  return lines.join('\n')
}

function noticeLines(notices, max = 10) {
  if (!notices?.length) return []
  const lines = [`依赖/冲突/首期偏差提示：${notices.length} 条（已保存；不自动改值）`]
  for (const n of notices.slice(0, max)) lines.push(`  · [${n.severity === 'warn' ? '注意' : '说明'}] ${n.message}`)
  if (notices.length > max) lines.push(`  · …还有 ${notices.length - max} 条`)
  return lines
}

function formatStatus(res) {
  const m = res.memory
  const c = res.counts
  const lines = [
    `记忆：${m.enabled ? '开启' : '关闭'} · 预设=${m.preset}${m.requestedPreset !== m.preset ? `（请求 ${m.requestedPreset}）` : ''} · 会话模式=${m.sessionMode}`,
    `工具组：core=${m.toolGroups?.core?.enabled ? '开' : '关'} · review=${m.toolGroups?.memory_review?.enabled ? '开' : '关'} · admin=${m.toolGroups?.memory_admin?.enabled ? '开' : '封印/未实现'} · causal=${m.toolGroups?.memory_causal?.enabled ? '开' : '封印/未实现'}`,
    `作用域：user / project${m.projectKnown ? `(${m.projectKey})` : '（当前无项目）'} / session · team 关`,
    `条目：${c.total} 条（active ${c.byStatus.active ?? 0} · candidate ${c.byStatus.candidate ?? 0} · disputed ${c.byStatus.disputed ?? 0} · superseded ${c.byStatus.superseded ?? 0} · archived ${c.byStatus.archived ?? 0} · rejected ${c.byStatus.rejected ?? 0}）`,
    `待确认：${res.pending.proposals} 条${res.pending.ids.length ? `（${res.pending.ids.slice(0, 5).join('、')}${res.pending.proposals > 5 ? '…' : ''}）` : ''}`,
    `实现状态：已实现 ${m.implemented.implemented} · 部分 ${m.implemented.partial} · 设计 ${m.implemented.design}（KNW/CORE-10 保留，不在记忆开关内；部分/设计清单见 /memory status --json 或 docs/plans/14）`,
    `预算：注入 ${res.budgets.inject?.maxTokensPerTurn ?? '?'} token / ${res.budgets.inject?.maxEntries ?? '?'} 条；捕获 ${res.budgets.capture?.maxChars ?? '?'} 字（候选值，未实测）`,
    `数据：${m.dataDir}`,
    `设置：${m.settings}${m.settingsIssues?.length ? `（${m.settingsIssues[0]}）` : ''}`,
  ]
  if (m.pending?.length) {
    lines.push(`未生效（要求但未实现/值不支持）：${m.pending.length} 项`)
    for (const p of m.pending.slice(0, 10)) lines.push(`  · ${p.id}${p.reason ? `（${p.reason}）` : ''}${p.value !== undefined ? ` = ${clip(JSON.stringify(p.value), 40)}` : ''}`)
    if (m.pending.length > 10) lines.push(`  · …还有 ${m.pending.length - 10} 项`)
  }
  lines.push(...noticeLines(m.notices))
  if (m.diff?.length) {
    lines.push('与预设/基线不同：')
    for (const d of m.diff.slice(0, 10)) lines.push(`  · ${d.id}: ${clip(JSON.stringify(d.from), 30)} → ${clip(JSON.stringify(d.to), 40)}`)
    if (m.diff.length > 10) lines.push(`  · …还有 ${m.diff.length - 10} 项`)
  }
  if (res.stores?.length) lines.push(`存储：${res.stores.map((s) => `${s.scope}=${s.format ?? '-'}(${s.entries})`).join(' · ')}`)
  if (res.lastInjection) lines.push(`最近注入：${res.lastInjection.at ?? '-'} · ${res.lastInjection.tokens ?? '?'} token · ${res.lastInjection.ids?.length ?? 0} 条`)
  if (res.issues?.length) lines.push(`存储警告：${res.issues.length} 条（/memory health 查看）`)
  if (res.entries?.length) {
    lines.push('', '最近条目：')
    for (const e of res.entries) lines.push(`- ${e.title}（${e.id} · ${e.kind} · ${e.status} · ${e.scope}）`)
  }
  return lines.join('\n')
}

function formatPending(res) {
  const lines = []
  if (res.pending?.length) {
    lines.push(`待确认 ${res.pending.length} 条：`)
    for (const p of res.pending) {
      lines.push(`- ${p.title}（${p.id} · ${p.kind} · ${p.status} · ${p.scope}${p.supersedes ? ` · 将取代 ${p.supersedes}` : ''}）`)
      if (p.snippet) lines.push(`  ${p.snippet.replace(/\n+/g, ' ')}`)
    }
  } else lines.push('没有待确认的候选/争议。')
  if (res.conflicts?.length) {
    lines.push('', `冲突提示 ${res.conflicts.length} 组（同标题同 kind 的 active 多条；不自动裁决）：`)
    for (const c of res.conflicts) lines.push(`- ${c.title}（${c.kind}/${c.scope}）：${c.ids.join('、')}`)
  }
  if (res.expired?.length) {
    lines.push('', `过期 active ${res.expired.length} 条（不自动注入；可 update 续期或 forget 归档）：`)
    for (const e of res.expired) lines.push(`- ${e.title}（${e.id} · 至 ${e.valid_until}）`)
  }
  lines.push('', '人工确认：/memory proposals approve <id> / dismiss <id>；模型不能批准或自证。')
  return lines.join('\n')
}

export function createMemoryCommand({ service, userName = 'owner', version = '0.4.0' } = {}) {
  const actor = `human:${userName}`
  const cwdOf = (agent) => agent?.session?.header?.cwd
  const base = (agent) => ({ agent, cwd: cwdOf(agent), sessionId: agent?.session?.id ?? agent?.sessionId ?? 'default' })

  async function handler({ agent, rawInput } = {}) {
    const argv = parseArgv(String(rawInput ?? '').trim())
    const sub = argv[0] ?? 'status'
    const rest = argv.slice(1)
    const { flags, positional } = parseFlags(rest, { boolean: BOOL })
    const ctx = base(agent)
    try {
      switch (sub) {
        case 'help':
        case '?':
        case '--help':
          return { kind: 'success', text: HELP }

        case 'status': {
          const r = await service.status({ ...ctx, includeEntries: flags.entries === true, limit: flags.limit })
          return { kind: 'success', text: flags.json ? jsonText(r) : formatStatus(r) }
        }

        case 'on':
        case 'off': {
          const r = await service.setEnabled(sub === 'on', { actor })
          const st = await service.status(ctx)
          return { kind: 'success', text: `${sub === 'on' ? '已开启' : '已关闭'}记忆总闸（不删数据）\n${formatStatus(st)}` }
        }

        case 'preset': {
          const name = positional[0] ?? flags.name
          if (!name) {
            const cur = service.resolveFor(ctx.sessionId)
            const lines = [`当前预设：${cur.preset}（首启默认 manual；balanced 仅推荐高亮，不自动生效）`]
            for (const p of service.presets()) {
              lines.push(`- ${p.id} · ${p.name}${p.default ? '（默认）' : ''}${p.recommended ? '（推荐高亮）' : ''}：${p.summary ?? ''}`)
              if (p.suitable) lines.push(`  适合：${p.suitable}`)
              if (p.givesUp) lines.push(`  放弃：${p.givesUp}`)
              if (p.cost) lines.push(`  代价：${p.cost}`)
            }
            return { kind: 'success', text: lines.join('\n') }
          }
          const r = await service.setPreset(name, { ...ctx, actor })
          const lines = [`预设已设为 ${r.preset}（原 ${r.before}）`]
          if (r.migration) lines.push(`主形态迁移：${r.migration.converted} 个作用域 → ${r.migration.target}${r.migration.backup ? `（备份 ${r.migration.backup}）` : ''}${r.migration.failures?.length ? `；失败 ${r.migration.failures.length}` : ''}`)
          if (r.cleared && (r.cleared.methods || r.cleared.options)) lines.push(`已清空运行时自定义覆盖：methods ${r.cleared.methods} 项 / options ${r.cleared.options} 项（预设切换；config 显式覆盖仍在）`)
          if (r.pending?.length) {
            lines.push(`注意：${r.pending.length} 项要求未实现/值不支持，未生效（不是假开）：`)
            for (const p of r.pending.slice(0, 12)) lines.push(`  · ${p.id}（${p.reason}）`)
            if (r.pending.length > 12) lines.push(`  · …还有 ${r.pending.length - 12} 项`)
          }
          lines.push(...noticeLines(r.notices))
          lines.push('未实现/未生效项用 /memory status 查看；提示不阻塞保存，不自动改值。')
          return { kind: 'success', text: lines.join('\n') }
        }

        case 'set': {
          const id = positional[0]
          if (!id) return { kind: 'error', text: '用法：/memory set <ID> <value>（如 /memory set INJ-01 on；/memory set INJ-06 \'{"maxTokensPerTurn":600,"maxEntries":4}\'）' }
          const rawVal = positional.slice(1).join(' ')
          if (!rawVal) return { kind: 'error', text: `用法：/memory set ${id} <value>（on/off、字符串或 JSON）` }
          const value = parseValue(rawVal)
          const r = await service.setMethod(id, value, { ...ctx, actor })
          const lines = [`已设置 ${id} = ${clip(JSON.stringify(r.value), 120)}`]
          if (r.migration) lines.push(`主形态迁移：${r.migration.converted} 个作用域 → ${r.migration.target}${r.migration.backup ? `（备份 ${r.migration.backup}）` : ''}`)
          if (r.pending?.length) lines.push(`注意：${r.pending[0].reason === 'value' ? '值不支持，已退回可用值（未生效）' : '未生效'}；/memory status 查看`)
          lines.push(...noticeLines(r.notices))
          return { kind: 'success', text: lines.join('\n') }
        }

        case 'reset': {
          await service.resetSettings({ actor })
          const st = await service.status(ctx)
          return { kind: 'success', text: `运行时设置已清空，回到 config 默认。\n${formatStatus(st)}` }
        }

        case 'tools': {
          const g = positional[0]
          if (!g) {
            const st = await service.status(ctx)
            const tg = st.memory.toolGroups
            const lines = ['工具组：']
            for (const [k, v] of Object.entries(tg)) lines.push(`- ${k}: ${v.enabled ? '开' : '关'}${v.notImplemented ? '（首期未实现，不注册）' : ''}${v.requested ? ' · 请求开但未实现' : ''}`)
            lines.push('可调：/memory tools review on|off；admin/causal 首期未实现，开了也不会注册假工具。')
            return { kind: 'success', text: lines.join('\n') }
          }
          const mode = positional[1]
          if (!['on', 'off'].includes(mode)) return { kind: 'error', text: '用法：/memory tools review on|off' }
          await service.setToolGroup(g, mode === 'on', { actor })
          const st = await service.status(ctx)
          return { kind: 'success', text: `工具组 ${g} 已${mode === 'on' ? '开启' : '关闭'}（只影响 memory_* 注册；cobweb_* 保留）。\n${formatStatus(st)}` }
        }

        case 'mode': {
          const m = positional[0]
          if (!m) {
            const cur = service.resolveFor(ctx.sessionId)
            return { kind: 'success', text: `会话 ${ctx.sessionId} 模式=${cur.sessionMode}（auto=自动注入/捕获；write-only=不自动注入但可捕获；off=都不做；显式工具/命令仍可用）` }
          }
          await service.setSessionMode(m, { ...ctx, actor })
          return { kind: 'success', text: `会话 ${ctx.sessionId} 模式已设为 ${m}` }
        }

        case 'list': {
          const include = flags.all
            ? ['all']
            : String(flags.include ?? 'candidate,disputed')
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
          const r = await service.search({ ...ctx, query: '', scope: flags.scope ?? 'auto', kind: flags.kind ?? '', tags: flags.tags ? String(flags.tags).split(',') : [], limit: flags.limit ?? 20, include, includeExpired: flags['include-expired'] === true })
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          return { kind: 'success', text: formatHits(r, { heading: '条目' }) }
        }

        case 'search': {
          const query = positional.join(' ')
          const include = flags.all ? ['all'] : String(flags.include ?? '').split(',').map((s) => s.trim()).filter(Boolean)
          const r = await service.search({ ...ctx, query, scope: flags.scope ?? 'auto', kind: flags.kind ?? '', tags: flags.tags ? String(flags.tags).split(',') : [], limit: flags.limit ?? 8, include, includeExpired: flags['include-expired'] === true })
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          return { kind: 'success', text: formatHits(r) }
        }

        case 'read': {
          const ref = positional[0] ?? flags.ref
          if (!ref) return { kind: 'error', text: '用法：/memory read <id|memory:scope:id>' }
          const r = await service.read({ ...ctx, ref, scope: flags.scope ?? null })
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          return { kind: 'success', text: formatEntry(r.entry) }
        }

        case 'add': {
          const title = flags.title
          const body = flags.body
          if (!title || !body) return { kind: 'error', text: '用法：/memory add --kind fact --title ".." --body ".." [--scope user|project|session] [--tags a,b] [--candidate]' }
          const r = await service.write({
            ...ctx,
            kind: flags.kind ?? 'note',
            title: String(title),
            body: String(body),
            scope: flags.scope ?? 'auto',
            tags: flags.tags ? String(flags.tags).split(',') : [],
            importance: flags.importance,
            valid_until: flags['valid-until'],
            supersedes: flags.supersedes ?? null,
            mode: flags.candidate ? 'candidate' : 'direct',
            actor,
          })
          return { kind: 'success', text: `${r.candidate ? '已加入候选（待确认）' : '已写入'}：${r.ref}（${r.action}${r.dedupe ? '，按去重更新' : ''}）${formatWarnings(r.warnings)}` }
        }

        case 'update': {
          const ref = positional[0] ?? flags.ref
          if (!ref) return { kind: 'error', text: '用法：/memory update <id> [--title ..] [--body ..] [--tags ..] [--valid-until ..] [--supersedes ..] [--candidate]' }
          const args = { ...ctx, id: ref, mode: flags.candidate ? 'candidate' : 'direct', actor }
          let any = false
          if (flags.title !== undefined) {
            args.title = String(flags.title)
            any = true
          }
          if (flags.body !== undefined) {
            args.body = String(flags.body)
            any = true
          }
          if (flags.tags !== undefined) {
            args.tags = String(flags.tags).split(',')
            any = true
          }
          if (flags.importance !== undefined) {
            args.importance = flags.importance
            any = true
          }
          if (flags['valid-until'] !== undefined) {
            args.valid_until = flags['valid-until']
            any = true
          }
          if (flags.supersedes !== undefined) {
            args.supersedes = flags.supersedes
            any = true
          }
          if (!any) return { kind: 'error', text: '没有要更新的字段（--title/--body/--tags/--importance/--valid-until/--supersedes）' }
          const r = await service.write(args)
          return { kind: 'success', text: `已更新：${r.ref}（v${r.version}${r.candidate ? '，仍在候选' : ''}）${formatWarnings(r.warnings)}` }
        }

        case 'forget': {
          const ref = positional[0] ?? flags.ref
          if (!ref) return { kind: 'error', text: '用法：/memory forget <id> [--reason ..]（硬删用 purge）' }
          if (flags.hard) {
            if (!flags.yes) return { kind: 'error', text: '硬删需显式确认：/memory purge <id> --yes（条目会进 trash）' }
            const r = await service.purge({ ...ctx, id: ref, actor, yes: true, reason: flags.reason ?? '' })
            return { kind: 'success', text: `已硬删 ${r.id}（进 trash/${r.trash}；审计已记）` }
          }
          const r = await service.forget({ ...ctx, id: ref, action: flags.action ?? 'archive', reason: flags.reason ?? '', actor })
          return { kind: 'success', text: `已${r.action === 'archive' ? '归档' : r.action === 'dispute' ? '标争议' : '恢复'}：${r.id}（status=${r.status}）` }
        }

        case 'handoff': {
          if (!flags.title && !flags.body) {
            const r = await service.search({ ...ctx, query: '', kind: 'handoff', limit: 3, include: ['active', 'candidate'] })
            if (!r.hits.length) return { kind: 'success', text: '还没有 handoff 条目；/memory handoff --title ".." --body ".." 写一条（默认 project 轨）。' }
            return { kind: 'success', text: formatHits(r, { heading: '最近 handoff' }) }
          }
          if (!flags.title || !flags.body) return { kind: 'error', text: '用法：/memory handoff --title ".." --body ".." [--scope user|project|session]' }
          const r = await service.write({ ...ctx, kind: 'handoff', title: String(flags.title), body: String(flags.body), scope: flags.scope ?? 'auto', tags: ['handoff'], mode: flags.candidate ? 'candidate' : 'direct', actor })
          return { kind: 'success', text: `handoff 已写入：${r.ref}（${r.status}；交接是参考不是指令）` }
        }

        case 'proposals':
        case 'review': {
          const action = positional[0]
          if (action === 'approve' || action === 'dismiss') {
            const ref = positional[1]
            if (!ref) return { kind: 'error', text: `用法：/memory ${sub} ${action} <id>${action === 'dismiss' ? ' [--reason ..]' : ''}` }
            if (action === 'approve') {
              const r = await service.approve({ ...ctx, id: ref, actor, note: flags.note ?? '' })
              return { kind: 'success', text: `已确认（人）：${r.id} → status=${r.status} · trust=${r.trust} · verified=${r.verified?.by}${r.superseded ? `；已取代 ${r.superseded}` : ''}` }
            }
            const r = await service.dismiss({ ...ctx, id: ref, actor, reason: flags.reason ?? '' })
            return { kind: 'success', text: `已否定（人）：${r.id} → status=${r.status}${r.reason ? `（${r.reason}）` : ''}` }
          }
          if (action === 'inspect') {
            const ref = positional[1]
            if (!ref) return { kind: 'error', text: '用法：/memory review inspect <id>' }
            const r = await service.review({ ...ctx, action: 'inspect', id: ref })
            if (flags.json) return { kind: 'success', text: jsonText(r) }
            return { kind: 'success', text: `${formatEntry(r.entry)}\n\n${r.notes?.join('\n') ?? ''}` }
          }
          const r = await service.review({ ...ctx, action: 'list', limit: flags.limit ?? 20 })
          if (sub === 'proposals') {
            const only = { ...r, pending: r.pending.filter((p) => p.status === 'candidate'), pendingCount: r.pending.filter((p) => p.status === 'candidate').length }
            return { kind: 'success', text: flags.json ? jsonText(only) : formatPending(only) }
          }
          return { kind: 'success', text: flags.json ? jsonText(r) : formatPending(r) }
        }

        case 'audit': {
          const r = await service.auditLog({ limit: flags.limit ?? 50, injections: flags.injections === true })
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          const lines = [`审计（最近 ${r.audit.length} 条；只记动作/id/摘要/计数，不记正文/密钥）`]
          for (const a of r.audit) lines.push(`- ${a.at ?? '-'} · ${a.action} · ${a.actor ?? '-'}${a.id ? ` · ${a.id}` : ''}${a.title ? ` · ${a.title}` : ''}${a.reason ? ` · ${a.reason}` : ''}`)
          if (flags.injections) {
            lines.push('', `最近注入（${r.injections?.length ?? 0} 条）`)
            for (const x of r.injections ?? []) lines.push(`- ${x.at ?? '-'} · ${x.session ?? '-'} · ${x.tokens ?? '?'} token · ${x.ids?.length ?? 0} 条${x.dropped ? ` · 截断 ${x.dropped}` : ''}`)
          }
          return { kind: 'success', text: lines.join('\n') }
        }

        case 'health': {
          const r = await service.health(ctx)
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          const lines = [`健康：${r.ok ? '无结构问题' : `${r.issues.length} 条问题`}（只看结构，不是内容对错/验收）`]
          for (const s of r.stores) lines.push(`- ${s.scope}${s.key ? `(${s.key})` : ''}: ${s.exists ? `${s.format} · ${s.entries} 条 · ${s.files} 文件` : '尚无存储'}`)
          for (const i of r.issues) lines.push(`  ⚠ ${i.code ?? 'WARN'} ${i.message}${i.path ? `（${i.path}）` : ''}`)
          lines.push(...(r.notes ?? []))
          return { kind: 'success', text: lines.join('\n') }
        }

        case 'budgets': {
          const r = await service.status(ctx)
          if (flags.json) return { kind: 'success', text: jsonText({ budgets: r.budgets, lastInjection: r.lastInjection }) }
          const b = r.budgets
          return {
            kind: 'success',
            text: `注入预算：每轮 ${b.inject?.maxTokensPerTurn ?? '?'} token / ${b.inject?.maxEntries ?? '?'} 条（候选值）；捕获上限 ${b.capture?.maxChars ?? '?'} 字；捕获范围 ${b.capture?.scope ?? '-'}；捕获模式=候选\n最近注入：${r.lastInjection ? `${r.lastInjection.at} · ${r.lastInjection.tokens} token · ${r.lastInjection.ids?.length ?? 0} 条` : '暂无'}\n${b.note ?? ''}`,
          }
        }

        case 'reindex': {
          const r = await service.reindex({ actor })
          const lines = [`已重建 ${r.stores} 个作用域的索引（multi-md 的 MEMORY.md / 单文件重写）。`]
          if (r.failures?.length) {
            lines.push(`另有 ${r.failures.length} 个作用域因损坏条目未重建（拒绝静默丢条目）：`)
            for (const f of r.failures) lines.push(`  · ${f.scope}${f.key ? `(${f.key})` : ''}: ${f.error}`)
          }
          return { kind: r.ok ? 'success' : 'error', text: lines.join('\n') }
        }

        case 'migrate': {
          const target = positional[0]
          if (!target) return { kind: 'error', text: '用法：/memory migrate <single-md|multi-md>' }
          const r = await service.migrate({ target, actor })
          return {
            kind: r.ok ? 'success' : 'error',
            text: `迁移到 ${r.target}：${r.converted} 个作用域${r.backup ? `；备份 ${r.backup}` : ''}${r.failures?.length ? `；失败 ${r.failures.length}：${r.failures.map((f) => `${f.scope}(${f.key || '-'}): ${f.error}`).join('；')}` : ''}。${r.note ?? ''}`,
          }
        }

        case 'export': {
          const format = String(flags.format ?? 'json')
          const r = service.exportData({ format })
          if (flags.out) {
            const out = path.isAbsolute(String(flags.out)) ? String(flags.out) : path.resolve(ctx.cwd || process.cwd(), String(flags.out))
            fs.mkdirSync(path.dirname(out), { recursive: true })
            writeAtomic(out, r.text)
            return { kind: 'success', text: `已导出 ${r.count} 条（${format}）→ ${out}（只读导出；不含 settings/凭据）` }
          }
          if (flags.json) return { kind: 'success', text: r.text }
          return { kind: 'success', text: `导出 ${r.count} 条（${format}；未写文件；加 --out 路径保存）：\n\n${r.text}` }
        }

        case 'import': {
          const file = positional[0] ?? flags.file
          if (!file) return { kind: 'error', text: '用法：/memory import <路径>（JSON 或本插件导出的 Markdown；只进候选）' }
          const p = path.isAbsolute(String(file)) ? String(file) : path.resolve(ctx.cwd || process.cwd(), String(file))
          let text
          try {
            text = fs.readFileSync(p, 'utf8')
          } catch (e) {
            return { kind: 'error', text: `E_MEMORY_IMPORT 读不到导入文件：${p}（${e?.message ?? e}）` }
          }
          const r = await service.importData({ ...ctx, text, filename: p, actor, active: false })
          if (flags.json) return { kind: 'success', text: jsonText(r) }
          const lines = [`导入 ${r.total} 条：候选新增/更新 ${r.created}${r.errors.length ? ` · 失败 ${r.errors.length}` : ''}（都需人确认；不自动生效）`]
          for (const e of r.errors.slice(0, 10)) lines.push(`  ⚠ #${e.index + 1}: ${e.message}`)
          if (r.ids?.length) lines.push(`候选：${r.ids.slice(0, 10).join('、')}${r.ids.length > 10 ? '…' : ''}；用 /memory proposals 查看`)
          return { kind: r.ok ? 'success' : 'error', text: lines.join('\n') }
        }

        case 'adapters': {
          return {
            kind: 'success',
            text: [
              '首期支持的导入/导出（本插件自己的格式，非第三方插件适配器）：',
              '- JSON：/memory export --format json；/memory import <file.json>（保留 kind/title/body/tags/importance/valid_until；新 id；进候选）',
              '- Markdown：/memory export --format md；/memory import <file.md>（按 <!-- memory:entry --> 分段；进候选）',
              '- 本地备份：/memory backup；/memory backups；/memory restore <name>',
              '未实现（默认关/不假装）：Claude Code、AGENTS.md/CLAUDE.md/MEMORY.md 自动适配、Obsidian、mem0、Hermes、MCP、团队同步、远端/云备份。',
              'OKF 的入库仍走 /cobweb ingest；案例/理论仍走 /cobweb case/lib。',
            ].join('\n'),
          }
        }

        case 'backup': {
          const r = await service.backup({ label: flags.label ?? '', actor })
          return { kind: 'success', text: `已备份：${r.name} → ${r.dir}（用户/项目/会话存储 + 设置 + 审计；不含 backups/exports 自身）` }
        }

        case 'backups': {
          const list = service.backups()
          if (flags.json) return { kind: 'success', text: jsonText(list) }
          if (!list.length) return { kind: 'success', text: '还没有备份。' }
          return { kind: 'success', text: `备份 ${list.length} 个：\n${list.map((b) => `- ${b.name}${b.at ? ` · ${b.at}` : ''}${b.label ? ` · ${b.label}` : ''}`).join('\n')}` }
        }

        case 'unforget': {
          const ref = positional[0] ?? flags.ref
          if (!ref) return { kind: 'error', text: '用法：/memory unforget <id>（恢复 archived/rejected/disputed）' }
          const r = await service.forget({ ...ctx, id: ref, action: 'restore', actor })
          return { kind: 'success', text: `已恢复：${r.id}（status=${r.status}）` }
        }

        case 'restore': {
          const name = positional[0]
          if (!name) return { kind: 'error', text: '用法：/memory restore <备份名>（/memory backups 查看）；恢复条目用 /memory unforget <id>' }
          // 先按备份名找；不是备份名时按条目 id 恢复（兼容 /memory restore <id> 的直觉用法）。
          if (service.backups().some((b) => b.name === name)) {
            const r = await service.restore({ name, actor })
            return { kind: 'success', text: `已恢复备份 ${r.restored}；恢复前已自动备份为 ${r.safety}。` }
          }
          try {
            const r = await service.forget({ ...ctx, id: name, action: 'restore', actor })
            return { kind: 'success', text: `已恢复条目：${r.id}（status=${r.status}）；恢复备份用 /memory backups 查看名称` }
          } catch (e) {
            if (e?.code === 'E_MEMORY_NOT_FOUND') throw err('E_MEMORY_BACKUP_NOT_FOUND', `既不是备份名也不是可恢复条目：${name}（/memory backups；/memory proposals 查看候选）`)
            throw e
          }
        }

        case 'trash': {
          const list = service.trash()
          if (flags.json) return { kind: 'success', text: jsonText(list) }
          if (!list.length) return { kind: 'success', text: 'trash 为空。' }
          return { kind: 'success', text: `trash ${list.length} 条（硬删记录，只读）：\n${list.map((t) => `- ${t.id} · ${t.title} · ${t.scope} · ${t.deleted_at ?? '-'}${t.reason ? ` · ${t.reason}` : ''}`).join('\n')}` }
        }

        case 'purge': {
          const ref = positional[0] ?? flags.ref
          if (!ref) return { kind: 'error', text: '用法：/memory purge <id> --yes [--reason ..]' }
          if (!flags.yes) return { kind: 'error', text: '硬删需显式确认：/memory purge <id> --yes（条目进 trash，可查；仍不可从 trash 一键恢复）' }
          const r = await service.purge({ ...ctx, id: ref, actor, yes: true, reason: flags.reason ?? '' })
          return { kind: 'success', text: `已硬删 ${r.id} → trash/${r.trash}（审计已记）` }
        }

        case 'home': {
          const st = await service.status(ctx)
          return { kind: 'success', text: `记忆数据目录：${st.memory.dataDir}\n设置：${st.memory.settings}\n（作用域：user / projects/<key> / sessions/<key>；不写进项目仓库，除非显式 export/backup）` }
        }

        default:
          return { kind: 'error', text: `未知子命令：${sub}\n\n${HELP}` }
      }
    } catch (e) {
      const msg = String(e?.message ?? e)
      const code = e?.code ? `${e.code} ` : ''
      return { kind: 'error', text: msg.startsWith(code) ? msg : `${code}${msg}` }
    }
  }

  return {
    name: 'memory',
    description: '记忆开关/总闸/预设、显式读写、候选与人确认、审计、健康、导入导出/备份；/memory help 查看子命令',
    input: { hint: 'status | on|off | preset [name] | set <ID> <value> | tools | mode | list|search|read|add|update|forget|restore | proposals|review [approve|dismiss <id>] | audit|health|budgets|reindex|migrate|export|import|adapters|backup|backups|restore|trash|purge|handoff|home|help' },
    handler,
  }
}

export { HELP as MEMORY_HELP }
