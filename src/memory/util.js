// 记忆子系统的小工具：时间、ID、脱敏、参数解析。
// 这里不放业务判断（状态机、配置解析在各自模块）。

import crypto from 'node:crypto'

export function nowIso(now = new Date()) {
  return new Date(now).toISOString()
}

export function isIsoTime(value) {
  if (typeof value !== 'string' || !value.trim()) return false
  const t = Date.parse(value)
  return Number.isFinite(t)
}

// 记忆条目 ID：可读、短、不会撞。m-<base36 时间>-<6 hex>。
export function newEntryId(now = Date.now()) {
  return `m-${Number(now).toString(36)}-${crypto.randomBytes(3).toString('hex')}`
}

export function sha12(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 12)
}

// 常见凭据形态的兜底扫描：宁可多拦，不把密钥写进记忆/审计。
// 只做形态匹配，不判断是不是真密钥；命中后替换为 [已脱敏:<类型>]。
const SECRET_PATTERNS = [
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g],
  ['openai-key', /\bsk-[A-Za-z0-9_-]{16,}\b/g],
  ['github-token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g],
  ['aws-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['bearer', /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/g],
  ['secret-assign', /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"']{8,}/gi],
]

export function redactSecrets(input) {
  let text = String(input ?? '')
  const found = []
  for (const [kind, re] of SECRET_PATTERNS) {
    re.lastIndex = 0
    if (!re.test(text)) continue
    re.lastIndex = 0
    found.push(kind)
    text = text.replace(re, `[已脱敏:${kind}]`)
  }
  return { text, found }
}

export function clip(text, max = 120) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max)}…` : s
}

// 保留换行/段落的截断（轮末摘录用；clip 会把多行压成一行）。
export function truncate(text, max = 1200) {
  const s = String(text ?? '').trim()
  if (s.length <= max) return s
  const cut = Math.max(0, max - 1)
  return `${s.slice(0, cut).replace(/\s+$/, '')}…`
}

export function firstLine(text, max = 60) {
  const line = String(text ?? '').split(/\r?\n/).map((x) => x.trim()).find(Boolean) ?? ''
  return clip(line, max)
}

// 轻量 shell 风格参数解析：支持 "..." / '...'、--flag、--key=value、--。
// 不执行任何 shell，不展开变量；只服务于 /memory 的一行命令。
export function parseArgv(input) {
  const s = String(input ?? '')
  const out = []
  let cur = ''
  let quote = null
  let has = false
  const push = () => {
    if (has) out.push(cur)
    cur = ''
    has = false
  }
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < s.length) {
        cur += s[++i]
        has = true
        continue
      }
      if (ch === quote) {
        quote = null
        continue
      }
      cur += ch
      has = true
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      has = true
      continue
    }
    if (/\s/.test(ch)) {
      push()
      continue
    }
    cur += ch
    has = true
  }
  push()
  return out
}

// 把 --key value / --key=value / --flag 解析成 { flags, positional }。
export function parseFlags(argv, { boolean = [] } = {}) {
  const flags = {}
  const positional = []
  const bool = new Set(boolean)
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--') {
      positional.push(...argv.slice(i + 1))
      break
    }
    if (!a.startsWith('--') || a === '--') {
      positional.push(a)
      continue
    }
    const eq = a.indexOf('=')
    const key = eq >= 0 ? a.slice(2, eq) : a.slice(2)
    if (eq >= 0) {
      flags[key] = a.slice(eq + 1)
      continue
    }
    if (bool.has(key)) {
      flags[key] = true
      continue
    }
    if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      flags[key] = argv[++i]
      continue
    }
    flags[key] = true
  }
  return { flags, positional }
}
