// 记忆存储：Markdown 共同底座（STO-01）。
//
// 每个作用域一个目录：
//   user/                    全局（用户）记忆
//   projects/<projectKey>/   项目记忆
//   sessions/<sessionKey>/   会话记忆
// 每个目录只有一种主形态（meta.json 的 format 为准）：
//   single-md  MEMORY.md 是唯一真源，条目以 `<!-- memory:entry -->` 分隔，每条一段 frontmatter + 正文
//   multi-md   entries/<id>.md 是真源，MEMORY.md 是派生索引（只读、可删可重建）
//
// 写入走 bundle 锁 + 预计算 + 原子替换 + 失败回滚；读不取锁（原子写保证看不到半文件）。
// 审计是旁路 JSONL；injection/audit 只追加，不参与条目真源。

import fs from 'node:fs'
import path from 'node:path'

import { withBundleLock } from '../lock.js'
import { writeAtomic, serializeFrontmatter } from '../bundle.js'
import { parseYaml } from '../yaml.js'
import { nowIso, redactSecrets } from './util.js'

export const STORE_SCHEMA = 'dsh-cobweb/memory-store@1'
export const STORE_FORMATS = ['single-md', 'multi-md']
export const ENTRY_MARK = '<!-- memory:entry -->'
export const DEFAULT_FORMAT = 'single-md'

const SAFE_KEY = /^[A-Za-z0-9._-]+$/
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

export function isSafeEntryId(id) {
  const s = String(id ?? '')
  return SAFE_ID.test(s) && !s.includes('..')
}

function safeKey(key) {
  const k = String(key ?? '')
  if (SAFE_KEY.test(k) && k !== '.' && k !== '..') return k
  // 非法键不直接拼路径；调用方应已用哈希键，这里兜底。
  return `k-${Buffer.from(k || 'none').toString('hex').slice(0, 24)}`
}

export function storeDir(dataDir, scope, key) {
  if (scope === 'user') return path.join(dataDir, 'user')
  if (scope === 'project') return path.join(dataDir, 'projects', safeKey(key))
  if (scope === 'session') return path.join(dataDir, 'sessions', safeKey(key))
  throw Object.assign(new Error(`E_MEMORY_SCOPE 未知作用域 ${scope}`), { code: 'E_MEMORY_SCOPE' })
}

export function metaPath(dir) {
  return path.join(dir, 'meta.json')
}
export function indexMdPath(dir) {
  return path.join(dir, 'MEMORY.md')
}
export function entriesDir(dir) {
  return path.join(dir, 'entries')
}

function readJson(file) {
  try {
    return { ok: true, value: JSON.parse(fs.readFileSync(file, 'utf8')) }
  } catch (e) {
    if (e?.code === 'ENOENT') return { ok: true, value: null }
    return { ok: false, error: String(e?.message ?? e) }
  }
}

function issue(code, message, file = '') {
  return { level: 'WARN', code, path: file, message }
}

function fail(code, message, extra = {}) {
  return Object.assign(new Error(`${code} ${message}`), { code, issues: [{ level: 'FAIL', code, path: '', message }], ...extra })
}

function splitFrontmatter(raw) {
  const text = String(raw ?? '').replace(/^\uFEFF/, '')
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!m) return null
  return { yaml: m[1], body: text.slice(m[0].length).replace(/^\r?\n/, '').replace(/\s+$/, '') }
}

// 解析一段条目文档（multi：单文件；single：分隔后的一块）。
export function parseEntryDocument(raw, { file = '' } = {}) {
  let text = String(raw ?? '').replace(/^\uFEFF/, '')
  if (text.trimStart().startsWith(ENTRY_MARK)) text = text.slice(text.indexOf(ENTRY_MARK) + ENTRY_MARK.length)
  text = text.replace(/^\s+/, '')
  const fm = splitFrontmatter(text)
  if (!fm) return { ok: false, issue: issue('W_MEMORY_ENTRY_NO_FRONTMATTER', '条目没有 frontmatter，已跳过', file) }
  let meta
  try {
    meta = parseYaml(fm.yaml)
  } catch (e) {
    return { ok: false, issue: issue('W_MEMORY_ENTRY_BAD_YAML', `条目 frontmatter 解析失败：${e?.message ?? e}`, file) }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return { ok: false, issue: issue('W_MEMORY_ENTRY_BAD_META', '条目 frontmatter 不是对象，已跳过', file) }
  }
  if (typeof meta.id !== 'string' || !meta.id.trim()) {
    return { ok: false, issue: issue('W_MEMORY_ENTRY_NO_ID', '条目缺少 id，已跳过', file) }
  }
  if (!isSafeEntryId(meta.id.trim())) {
    return { ok: false, issue: issue('W_MEMORY_ENTRY_BAD_ID', `条目 id 不安全（不允许路径分隔/..）：${String(meta.id).slice(0, 40)}`, file) }
  }
  const entry = { ...meta, id: meta.id.trim(), body: fm.body }
  if (!entry.kind) entry.kind = 'note'
  if (!entry.status) entry.status = 'active'
  if (!Array.isArray(entry.tags)) entry.tags = []
  return { ok: true, entry }
}

export function entryDocument(entry, { marker = false } = {}) {
  const { body, ...meta } = entry
  const fm = serializeFrontmatter(meta)
  const doc = `${fm}\n${String(body ?? '').replace(/^\n+/, '').trimEnd()}\n`
  return marker ? `${ENTRY_MARK}\n${doc}` : doc
}

// 从磁盘读一个作用域。格式以 meta.json 为准；缺 meta 时按目录内容探测。
export function readStore(dir) {
  const out = { dir, exists: false, format: null, meta: null, entries: [], issues: [] }
  let st
  try {
    st = fs.statSync(dir)
  } catch {
    return out
  }
  if (!st.isDirectory()) {
    out.issues.push(issue('W_MEMORY_STORE_NOT_DIR', '记忆存储路径不是目录', dir))
    return out
  }
  out.exists = true
  const m = readJson(metaPath(dir))
  if (!m.ok) out.issues.push(issue('W_MEMORY_META_BAD', `meta.json 损坏：${m.error}`, metaPath(dir)))
  else if (m.value) out.meta = m.value
  const entriesPath = entriesDir(dir)
  let hasEntries = false
  try {
    hasEntries = fs.readdirSync(entriesPath).some((f) => f.endsWith('.md'))
  } catch {
    /* 没有 entries/ */
  }
  let format = out.meta?.format
  if (!STORE_FORMATS.includes(format)) {
    if (out.meta?.format) out.issues.push(issue('W_MEMORY_META_FORMAT', `未知主形态 ${out.meta.format}，按内容探测`, metaPath(dir)))
    format = hasEntries ? 'multi-md' : 'single-md'
  }
  out.format = format
  if (format === 'multi-md') {
    let files = []
    try {
      files = fs.readdirSync(entriesPath).filter((f) => f.endsWith('.md')).sort()
    } catch {
      /* 空库 */
    }
    for (const f of files) {
      let raw
      try {
        raw = fs.readFileSync(path.join(entriesPath, f), 'utf8')
      } catch (e) {
        out.issues.push(issue('W_MEMORY_ENTRY_UNREADABLE', `条目读不出来：${e?.message ?? e}`, path.join(entriesPath, f)))
        continue
      }
      const r = parseEntryDocument(raw, { file: path.join(entriesPath, f) })
      if (!r.ok) out.issues.push(r.issue)
      else out.entries.push(r.entry)
    }
  } else {
    let raw = ''
    try {
      raw = fs.readFileSync(indexMdPath(dir), 'utf8')
    } catch (e) {
      if (e?.code !== 'ENOENT') out.issues.push(issue('W_MEMORY_INDEX_UNREADABLE', `MEMORY.md 读不出来：${e?.message ?? e}`, indexMdPath(dir)))
    }
    if (raw.trim()) {
      if (raw.includes(ENTRY_MARK)) {
        const parts = raw.split(ENTRY_MARK).slice(1)
        for (const [i, part] of parts.entries()) {
          const r = parseEntryDocument(part, { file: `${indexMdPath(dir)}#${i + 1}` })
          if (!r.ok) out.issues.push(r.issue)
          else out.entries.push(r.entry)
        }
      } else {
        // 兼容：单条直接写在 MEMORY.md（无分隔标记）。
        const r = parseEntryDocument(raw, { file: indexMdPath(dir) })
        if (!r.ok) out.issues.push(r.issue)
        else out.entries.push(r.entry)
      }
    }
  }
  return out
}

export function readStoreStrict(dir) {
  const store = readStore(dir)
  const bad = store.issues.filter((i) => i.level === 'FAIL')
  if (bad.length) throw fail('E_MEMORY_CORRUPT', `记忆存储有无法解析的内容：${bad[0].message}`, { issues: bad })
  if (store.issues.length) {
    throw fail('E_MEMORY_CORRUPT', `记忆存储有损坏条目，先 /memory health 检查并修复：${store.issues[0].message}`, { issues: store.issues })
  }
  return store
}

function escapeMdLink(s) {
  return String(s ?? '').replace(/([\[\]])/g, '\\$1').replace(/\s+/g, ' ').trim()
}

// multi-md 的 MEMORY.md 是派生索引（不是真源）。
export function renderIndex(entries, { now = nowIso(), scope = '' } = {}) {
  const order = { active: 0, candidate: 1, disputed: 2, superseded: 3, archived: 4, rejected: 5 }
  const sorted = [...entries].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || String(b.updated_at ?? '').localeCompare(String(a.updated_at ?? '')))
  const lines = [
    '# 记忆索引',
    '',
    '> 派生索引，不是真源；真源在 `entries/`。可删可重建（`/memory reindex`）。',
    `> 作用域：${scope || '未标注'} · 共 ${entries.length} 条 · 生成于 ${now}`,
    '',
  ]
  if (!sorted.length) {
    lines.push('（暂无条目）', '')
    return lines.join('\n')
  }
  for (const e of sorted) {
    const tags = e.tags?.length ? ` · #${e.tags.join(' #')}` : ''
    lines.push(`* [${escapeMdLink(e.title ?? e.id)}](entries/${encodeURIComponent(e.id)}.md) — ${e.kind ?? 'note'} · ${e.status ?? 'active'} · ${e.trust ?? 'explicit'}${tags}`)
  }
  lines.push('')
  return lines.join('\n')
}

// 事务式写一组文件：先快照旧内容；任意一步失败按旧内容回滚。
// files: [{ path, content }]；content=null 表示删除。
function commitFiles(files) {
  const snap = files.map((f) => {
    let old = null
    try {
      old = fs.readFileSync(f.path)
    } catch {
      old = null
    }
    return { ...f, old }
  })
  const written = []
  try {
    for (const f of snap) {
      if (f.content == null) {
        if (f.old != null) {
          fs.rmSync(f.path, { force: true })
          written.push(f)
        }
        continue
      }
      fs.mkdirSync(path.dirname(f.path), { recursive: true })
      writeAtomic(f.path, f.content)
      written.push(f)
    }
  } catch (e) {
    // 回滚已写/已删文件；回滚失败带 E_COMMIT_PARTIAL（与 cobweb 的失败语义一致）。
    let partial = false
    for (const f of written.reverse()) {
      try {
        if (f.old == null) fs.rmSync(f.path, { force: true })
        else {
          fs.mkdirSync(path.dirname(f.path), { recursive: true })
          writeAtomic(f.path, f.old)
        }
      } catch {
        partial = true
      }
    }
    throw fail(partial ? 'E_COMMIT_PARTIAL' : 'E_COMMIT', `写记忆存储失败并${partial ? '部分回滚' : '已回滚'}：${e?.message ?? e}`, { cause: e })
  }
}

export function writeStore(dir, { format, entries, scope = '', key = '', created_at = null, now = nowIso() } = {}) {
  if (!STORE_FORMATS.includes(format)) throw fail('E_MEMORY_FORMAT', `未知主形态 ${format}（支持：${STORE_FORMATS.join(' / ')}）`)
  const oldMeta = readStore(dir).meta
  const prevFormat = oldMeta?.format
  const meta = {
    schema: STORE_SCHEMA,
    scope: scope || oldMeta?.scope || '',
    key: key || oldMeta?.key || '',
    format,
    created_at: oldMeta?.created_at || created_at || now,
    updated_at: now,
  }
  // 校验 ID 唯一，避免写出一份自己都读不全的库。
  const ids = new Set()
  for (const e of entries) {
    if (!e?.id) throw fail('E_MEMORY_ENTRY_ID', '条目缺少 id，无法写入')
    if (!isSafeEntryId(e.id)) throw fail('E_MEMORY_ENTRY_ID', `条目 id 不安全（不允许路径分隔/..）：${String(e.id).slice(0, 40)}`)
    if (ids.has(e.id)) throw fail('E_MEMORY_ENTRY_DUP', `条目 id 重复：${e.id}`)
    ids.add(e.id)
  }
  const files = []
  if (format === 'single-md') {
    const body = entries.map((e) => entryDocument(e, { marker: true })).join('\n')
    files.push({ path: indexMdPath(dir), content: body || '# 记忆\n' })
    files.push({ path: metaPath(dir), content: JSON.stringify(meta, null, 2) + '\n' })
    // 切到单文件：清掉旧的 entries/*.md（数据已并入 MEMORY.md）。
    let oldFiles = []
    try {
      oldFiles = fs.readdirSync(entriesDir(dir)).filter((f) => f.endsWith('.md'))
    } catch {
      /* 没有旧 entries */
    }
    if (prevFormat === 'multi-md' || oldFiles.length) {
      for (const f of oldFiles) files.push({ path: path.join(entriesDir(dir), f), content: null })
    }
  } else {
    files.push({ path: indexMdPath(dir), content: renderIndex(entries, { scope: scope || meta.scope, now }) })
    files.push({ path: metaPath(dir), content: JSON.stringify(meta, null, 2) + '\n' })
    let oldFiles = []
    try {
      oldFiles = fs.readdirSync(entriesDir(dir)).filter((f) => f.endsWith('.md'))
    } catch {
      /* 空 */
    }
    const keep = new Set(entries.map((e) => `${e.id}.md`))
    for (const e of entries) files.push({ path: path.join(entriesDir(dir), `${e.id}.md`), content: entryDocument(e) })
    for (const f of oldFiles) if (!keep.has(f)) files.push({ path: path.join(entriesDir(dir), f), content: null })
  }
  commitFiles(files)
  return meta
}

// 写锁：作用域目录一把锁；调用方在锁内读→改→写。
export async function withStoreLock(dataDir, scope, key, task) {
  const dir = storeDir(dataDir, scope, key)
  fs.mkdirSync(dir, { recursive: true })
  return withBundleLock(dir, () => task(dir))
}

function redactValue(v) {
  if (typeof v === 'string') return redactSecrets(v).text
  if (Array.isArray(v)) return v.map(redactValue)
  if (v && typeof v === 'object') {
    const out = {}
    for (const [k, x] of Object.entries(v)) out[k] = redactValue(x)
    return out
  }
  return v
}

export function auditPath(dataDir) {
  return path.join(dataDir, 'audit.jsonl')
}

export function injectionLogPath(dataDir) {
  return path.join(dataDir, 'injections.jsonl')
}

// 审计只追加；动作里不要写正文/密钥，只写 id、标题摘要、计数、原因。
export function appendAudit(dataDir, entry) {
  // 审计也不落密钥：reason/note/标题/文件名等字符串统一过一遍形态脱敏。
  const row = redactValue({ at: nowIso(), ...entry })
  fs.mkdirSync(dataDir, { recursive: true })
  fs.appendFileSync(auditPath(dataDir), JSON.stringify(row) + '\n', { mode: 0o600 })
  return row
}

export function readAudit(dataDir, { limit = 50 } = {}) {
  let text = ''
  try {
    text = fs.readFileSync(auditPath(dataDir), 'utf8')
  } catch {
    return []
  }
  const rows = []
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    try {
      rows.push(JSON.parse(line))
    } catch {
      /* 坏行跳过：审计读取不应因一行损坏失败 */
    }
  }
  const n = Math.max(0, Math.floor(Number(limit) || 0))
  return n ? rows.slice(-n) : rows
}

export function appendInjection(dataDir, entry) {
  const row = redactValue({ at: nowIso(), ...entry })
  fs.mkdirSync(dataDir, { recursive: true })
  fs.appendFileSync(injectionLogPath(dataDir), JSON.stringify(row) + '\n', { mode: 0o600 })
  return row
}

export function readInjections(dataDir, { limit = 50 } = {}) {
  let text = ''
  try {
    text = fs.readFileSync(injectionLogPath(dataDir), 'utf8')
  } catch {
    return []
  }
  const rows = []
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    try {
      rows.push(JSON.parse(line))
    } catch {
      /* skip */
    }
  }
  const n = Math.max(0, Math.floor(Number(limit) || 0))
  return n ? rows.slice(-n) : rows
}

// 本地手动备份：复制 user/projects/sessions + settings；不备份 backups/exports 自己。
export function backupName(label = '') {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  const safe = String(label ?? '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32)
  return safe ? `${stamp}-${safe}` : stamp
}

export function createBackup(dataDir, { label = '', now = nowIso() } = {}) {
  const safeLabel = redactSecrets(label).text
  const name = backupName(safeLabel)
  const dir = path.join(dataDir, 'backups', name)
  fs.mkdirSync(dir, { recursive: true })
  for (const sub of ['user', 'projects', 'sessions']) {
    const src = path.join(dataDir, sub)
    if (fs.existsSync(src)) fs.cpSync(src, path.join(dir, sub), { recursive: true })
  }
  for (const f of ['settings.json', 'audit.jsonl', 'injections.jsonl']) {
    const src = path.join(dataDir, f)
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dir, f))
  }
  const manifest = { schema: 'dsh-cobweb/memory-backup@1', name, label: safeLabel, at: now, contents: fs.readdirSync(dir) }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  return { name, dir, at: now }
}

export function listBackups(dataDir) {
  const root = path.join(dataDir, 'backups')
  let names = []
  try {
    names = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
  } catch {
    return []
  }
  return names.map((name) => {
    const dir = path.join(root, name)
    let manifest = null
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'))
    } catch {
      /* 没 manifest 也列出 */
    }
    return { name, dir, at: manifest?.at ?? null, label: manifest?.label ?? '' }
  })
}

// 只用于测试/健康检查：真源文件列表。
export function storeFiles(dir) {
  const out = []
  for (const f of ['meta.json', 'MEMORY.md']) {
    const p = path.join(dir, f)
    if (fs.existsSync(p)) out.push(p)
  }
  try {
    for (const f of fs.readdirSync(entriesDir(dir)).filter((x) => x.endsWith('.md'))) out.push(path.join(entriesDir(dir), f))
  } catch {
    /* 没有 entries */
  }
  return out
}
