// 案例的人工确认闭环（/cobweb case verify）：只对库内新式案例
// （<lib>/cases/<id>/case.md）追加 verified: { by: 'human:<id>', at }，draft → stable，
// 并在 <lib>/cases/<id>/log.md 留痕。
//
// 边界：
//   - 旧式案例（packs/*/cases/*.md）与外部登记案例（cases.json）只读，不走这里；
//   - 保留未知字段、既有 verified 历史与正文原样（只重写 frontmatter）；
//   - generated 不刷新：verified.at 必须晚于 generated.at，tierOf 才会算 human-reviewed；
//   - 机器不写 verified；by 只接受 human:<id>（--by 可覆盖配置里的 userName）。
//
// 错误码：E_ARGS（by/确认人缺失或非 human:）/ E_CASE_ID（ID 非法或与目录不一致）/
//         E_CASE_NOT_FOUND（库里没有该新式案例）/ E_CASE_NOT_NEW（旧式/外部案例，或缺少 snapshot）/
//         E_CASE_INCOMPLETE（frontmatter/type 读不出）/ E_CASE_DEPRECATED（已弃用不再确认）/
//         E_LOCKED（另一个进程正在写案例目录，重试即可）。

import fs from 'node:fs'
import path from 'node:path'

import { withBundleLock } from '../lock.js'
import { serializeFrontmatter, writeAtomic, appendLog } from '../bundle.js'
import { splitDocument } from '../text.js'
import { parseYaml } from '../yaml.js'
import { isNewCaseId } from './ids.js'
import { discoverCases } from './cases.js'

function fail(code, message, extra = {}) {
  const e = new Error(`${code} ${message}`)
  e.code = code
  Object.assign(e, extra)
  return e
}

function isPlainObject(v) {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

function isoOf(now) {
  if (now instanceof Date) return Number.isNaN(now.getTime()) ? new Date().toISOString() : now.toISOString()
  if (typeof now === 'string') {
    const t = Date.parse(now)
    if (!Number.isNaN(t)) return new Date(t).toISOString()
  }
  const n = Number(now)
  return Number.isFinite(n) ? new Date(n).toISOString() : new Date().toISOString()
}

function humanIdOf({ userName, by } = {}) {
  const explicit = by != null ? String(by).trim() : ''
  if (explicit) {
    if (!/^human:\S+$/.test(explicit)) {
      throw fail('E_ARGS', `--by 必须写成 human:<id>（只接受人的确认，不接受 ai:/机器自证）：${explicit}`)
    }
    return explicit
  }
  const raw = String(userName ?? '').trim()
  if (!raw) throw fail('E_ARGS', '缺少确认人：配置 userName 或传 --by human:<id>')
  if (/^human:\S+$/.test(raw)) return raw
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
    throw fail('E_ARGS', `确认人只能是 human:<id>，实际是 ${raw}（机器不能给自己发确认）`)
  }
  return `human:${raw}`
}

/**
 * 人工确认一个库内新式案例。
 * @param {object} opts
 * @param {string} opts.libraryDir 本地库根
 * @param {string} opts.caseId 新式案例 ID（c-<10hex>）
 * @param {string} [opts.userName] 配置里的用户名（默认追加 human:<userName>）
 * @param {string} [opts.by] 显式确认人（必须 human:<id>；给了就覆盖 userName）
 * @param {number} [opts.now] 毫秒时间戳
 * @returns {Promise<{ok:true,case_id:string,title:string,status:'stable',by:string,at:string,path:string,log:string,verified:object[],created_log:boolean}>}
 */
export async function verifyCaseHuman({ libraryDir, caseId, userName, by, now = Date.now(), lockRoot, lockTtlMs } = {}) {
  if (typeof libraryDir !== 'string' || !libraryDir.trim()) throw fail('E_ARGS', '缺少 libraryDir')
  const lib = path.resolve(libraryDir)
  const cid = String(caseId ?? '').trim()
  if (!isNewCaseId(cid)) throw fail('E_CASE_ID', `案例 ID 非法：'${cid}'（新式案例必须是 c-<10hex>）`)
  const verifier = humanIdOf({ userName, by })
  const at = isoOf(now)
  const casesDir = path.join(lib, 'cases')
  const dir = path.join(casesDir, cid)
  const file = path.join(dir, 'case.md')

  // 只接受库内新式案例：不在 <lib>/cases/<id>/case.md 的，分清“旧式/外部只读”与“根本没有”。
  if (!fs.existsSync(file)) {
    let found = null
    try {
      found = discoverCases({ libraryDir: lib }).cases.find((c) => c.case_id === cid) ?? null
    } catch {
      found = null
    }
    if (found) {
      const where = found.source === 'legacy' ? found.legacy_ref ?? found.rel ?? 'packs/…/cases/…' : found.root ?? '外部目录'
      throw fail(
        'E_CASE_NOT_NEW',
        `案例 ${cid} 不是库内新式案例（来源：${found.source}，${where}）；case verify 只确认 <库>/cases/<id>/case.md，旧式/外部案例只读`,
      )
    }
    throw fail('E_CASE_NOT_FOUND', `库里没有新式案例：${cid}（找不到 ${path.relative(lib, file)}）`)
  }

  const lockOpts = {}
  if (lockRoot) lockOpts.lockRoot = lockRoot
  if (lockTtlMs) lockOpts.ttlMs = lockTtlMs

  // 与 freezeCase 同一把锁（<lib>/cases）：确认与冻结不会把同一个案例改花。
  return withBundleLock(
    casesDir,
    async () => {
      // 锁内重读：另一个写者可能刚改过。
      let text
      try {
        text = fs.readFileSync(file, 'utf8')
      } catch {
        throw fail('E_CASE_NOT_FOUND', `库里没有新式案例：${cid}（找不到 ${path.relative(lib, file)}）`)
      }
      const { frontmatter, body, hasFrontmatter } = splitDocument(text)
      if (!hasFrontmatter) throw fail('E_CASE_INCOMPLETE', `案例缺少 frontmatter：${path.relative(lib, file)}`)
      let meta
      try {
        meta = parseYaml(frontmatter)
      } catch (e) {
        throw fail('E_CASE_INCOMPLETE', `frontmatter 解析失败：${e?.message ?? e}`)
      }
      if (!isPlainObject(meta)) throw fail('E_CASE_INCOMPLETE', 'frontmatter 必须是映射')
      if (String(meta.type ?? '').trim() !== 'Case') {
        throw fail('E_CASE_INCOMPLETE', `不是 Case 概念（type=${meta.type ?? '缺失'}）：${path.relative(lib, file)}`)
      }
      if (String(meta.case_id ?? '').trim() !== cid) {
        throw fail('E_CASE_ID', `case_id 与目录不一致：目录 ${cid}，文件 ${meta.case_id ?? '缺失'}`)
      }
      if (meta.snapshot == null) throw fail('E_CASE_NOT_NEW', '缺少 snapshot：只对库内新式案例做人工确认（旧式案例只读）')
      const status = String(meta.status ?? '').trim()
      if (status === 'deprecated') throw fail('E_CASE_DEPRECATED', `案例 ${cid} 已 deprecated，不再接受人工确认`)

      const prevVerified = Array.isArray(meta.verified)
        ? meta.verified.slice()
        : meta.verified != null
          ? [meta.verified]
          : []
      const nextVerified = [...prevVerified, { by: verifier, at }]
      // 未知字段随 ...meta 保留；只改 status 与 verified。generated 不动（保持 trust 判据）。
      const nextMeta = { ...meta, status: 'stable', verified: nextVerified }
      // 正文原样拼回：不 trim、不改换行；只重写 frontmatter。
      writeAtomic(file, serializeFrontmatter(nextMeta) + body)

      // 日志：与项目 log.md 同一套 appendLog 格式（最新在上，同日并入当天）。
      const logPath = path.join(dir, 'log.md')
      const prevLog = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : ''
      const title = String(meta.title ?? '').trim() || cid
      writeAtomic(logPath, appendLog(prevLog, at.slice(0, 10), [`确认「${title}」（${verifier}）`]))

      return {
        ok: true,
        case_id: cid,
        title,
        status: 'stable',
        by: verifier,
        at,
        path: file,
        log: logPath,
        verified: nextVerified,
        created_log: !prevLog,
      }
    },
    lockOpts,
  )
}
