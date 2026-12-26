// /okf/net 的 HTTP 处理器入口（由 index.js 在 webServer 上注册为 prefix '/okf/net' 的 raw handler）。
//
// 为什么用 raw handler 而不是 resource：DSH 的 resource 路由只答 GET/HEAD，POST 一律 405；
// 而 POST /okf/net/overlay 是唯一写入口。createNetHttpHandler 把 node:http 的
// IncomingMessage → Fetch Request → Response 写回 ServerResponse，分派逻辑本身不感知传输层。
//
// 单处理器分派 GET/POST：
//   GET  /okf/net/state | project | case | theory | search | graph | anchor | memory   （只读）
//   POST /okf/net/overlay | memory                                                    （overlay 只写 $STATE/overlay/；memory 只写本地记忆设置/人确认/审计）
// 所有 /okf/net/* 要求 `x-scribe: 1`（403 E_FORBIDDEN，防跨站触写/刷日志）；GET 只读；详情读记 activity。
// `?library=` 走 index.js 传入的 withLibrary（AsyncLocalStorage 切库）；不传时只用当前库并标 fallback。
// /okf/net/memory 按 session/cwd 定位、不看 ?library=，响应 schema 为 dsh-cobweb/memory@1（见 src/memory/panel.js）。
// 错误统一 {schema, ok:false, error:{code,message,detail?}}；不回堆栈。

import { buildState, buildProject, buildCase, buildTheory, buildSearch, buildAnchor, applyOverlay, SCHEMA } from './model.js'
import { buildGraph } from './graph.js'
import { nowIso } from './core.js'
import { handleMemoryGet, handleMemoryPost, parseMemoryPanelQuery, MEMORY_PANEL_SCHEMA } from '../memory/panel.js'

const ENDPOINTS = ['state', 'project', 'case', 'theory', 'search', 'graph', 'anchor', 'memory', 'overlay']
const READ_PATHS = ['', 'state', 'project', 'case', 'theory', 'search', 'graph', 'anchor', 'memory']
const MAX_BODY_BYTES = 16 * 1024

const STATUS_BY_CODE = {
  E_FORBIDDEN: 403,
  E_ARGS: 400,
  E_NODE_ID: 400,
  E_EMPTY_QUERY: 400,
  E_BODY_TOO_LARGE: 400,
  E_CONTENT_TYPE: 400,
  E_OVERLAY_SHAPE: 400,
  E_OVERLAY_EDGE: 400,
  E_OVERLAY_LIMIT: 400,
  E_METHOD: 405,
  E_NO_PROJECT: 409,
  E_LOCKED: 409,
  E_NOT_FOUND: 404,
  E_NOT_READY: 503,
  E_INTERNAL: 500,
  // 记忆面板（/okf/net/memory）：错误码保持 service 原码（§3.2）。
  // 契约只列明 404/409 组；其余 E_MEMORY_* 由 statusForCode 落 400。
  E_MEMORY_NOT_FOUND: 404,
  E_MEMORY_STATUS: 409,
  E_MEMORY_CONFIRM: 409,
  E_MEMORY_WRITE_OFF: 409,
  E_MEMORY_SCOPE_DISABLED: 409,
}

// 状态码查表：显式表优先；其余 E_MEMORY_* 按契约落 400；未知码 500（错误体会归到 E_INTERNAL）。
function statusForCode(code) {
  const c = String(code ?? '')
  if (STATUS_BY_CODE[c] !== undefined) return STATUS_BY_CODE[c]
  if (c.startsWith('E_MEMORY_')) return 400
  return 500
}

export function createNetHandler(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {}
  const env = {
    getLib: typeof o.getLib === 'function' || typeof o.getLib === 'string' ? o.getLib : undefined,
    getConfig: typeof o.getConfig === 'function' || (o.getConfig && typeof o.getConfig === 'object') ? o.getConfig : undefined,
    pluginVersion: o.pluginVersion ?? null,
    withLibrary: typeof o.withLibrary === 'function' ? o.withLibrary : undefined,
    getLibraries: typeof o.getLibraries === 'function' ? o.getLibraries : undefined,
    // 记忆子系统与面板 actor：index.js 用闭包传入（memoryService 在 apply 内先初始化；cfg.userName 默认 owner）。
    // 这里同时接受 getter 与直接值，便于测试/嵌入；缺失时 /okf/net/memory 明确 503 E_NOT_READY。
    memoryService:
      typeof o.memoryService === 'function'
        ? o.memoryService
        : o.memoryService && typeof o.memoryService === 'object'
          ? () => o.memoryService
          : undefined,
    userName: typeof o.userName === 'function' ? o.userName : typeof o.userName === 'string' ? () => o.userName : undefined,
  }
  const memoryServiceOf = () => {
    // getter 抛错也视为“记忆子系统不可用”（503 E_NOT_READY），不把装配异常当内部错误细节回给面板。
    try {
      const v = env.memoryService
      return typeof v === 'function' ? v() : (v ?? null)
    } catch {
      return null
    }
  }
  // actor 只能来自服务端配置（human:<userName>）；请求体里的 actor/verified/status 会被白名单拒绝。
  const actorOf = () => {
    const v = typeof env.userName === 'function' ? env.userName() : env.userName
    return `human:${v == null || v === '' ? 'owner' : String(v)}`
  }

  return async function netHandler(request) {
    const url = new URL(String(request?.url ?? '/okf/net'), 'http://127.0.0.1')
    const method = String(request?.method ?? 'GET').toUpperCase()
    let headers
    try {
      headers = request?.headers instanceof Headers ? request.headers : new Headers(request?.headers ?? {})
    } catch {
      headers = new Headers()
    }
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
        },
      })
    const path = url.pathname.replace(/^\/okf\/net\/?/, '').replace(/\/+$/, '')
    // 记忆面板用独立 schema（成功/失败都统一 dsh-cobweb/memory@1）；其余 /okf/net/* 仍用 net schema。
    const responseSchema = path === 'memory' ? MEMORY_PANEL_SCHEMA : SCHEMA
    const fail = (code, message, status, detail) =>
      json(
        {
          schema: responseSchema,
          ok: false,
          as_of: nowIso(),
          error: { code, message, ...(detail !== undefined ? { detail } : {}) },
        },
        status ?? statusForCode(code),
      )

    try {
      // 所有 /okf/net/* 都要求动作头（含 GET：防止跨站刷 activity / 读本地数据）
      if (headers.get('x-scribe') !== '1') {
        return fail('E_FORBIDDEN', '缺少动作头 x-scribe: 1（/okf/net/* 均要求）', 403)
      }
      if (!READ_PATHS.includes(path) && path !== 'overlay') {
        return fail('E_NOT_FOUND', `未知路径：/okf/net/${path}`, 404)
      }
      const q = url.searchParams
      const params = { session: q.get('session') ?? null, project: q.get('project') ?? null }
      const run = async () => {
        switch (path) {
          case '':
            return {
              schema: SCHEMA,
              ok: true,
              as_of: nowIso(),
              service: 'dsh-cobweb/net@1',
              version: env.pluginVersion ?? null,
              endpoints: ENDPOINTS,
              notes: [
                'GET 只读；POST /okf/net/overlay 写用户 overlay；POST /okf/net/memory 写本地记忆设置/人确认；详情端点记 activity（source:panel）',
              ],
            }
          case 'state':
            return buildState(env, params)
          case 'project':
            return buildProject(env, params)
          case 'case':
            return buildCase(env, { ...params, ref: q.get('ref') })
          case 'theory':
            return buildTheory(env, { ...params, ref: q.get('ref'), pack: q.get('pack'), full: q.get('full') })
          case 'search':
            return buildSearch(env, {
              ...params,
              q: q.get('q') ?? '',
              scope: q.get('scope') ?? 'all',
              pack: q.get('pack'),
              family: q.get('family'),
              question_key: q.get('question_key'),
              anchor_kind: q.get('anchor_kind'),
              role: q.get('role'),
              top: q.get('top'),
              include_inferred: q.get('include_inferred'),
            })
          case 'graph':
            return buildGraph(env, {
              ...params,
              root: q.get('root'),
              depth: q.get('depth'),
              edges: q.get('edges'),
              expand: q.get('expand'),
              role: q.get('role'),
              question_key: q.get('question_key'),
              from: q.get('from'),
              to: q.get('to'),
              limit: q.get('limit'),
            })
          case 'anchor':
            return buildAnchor(env, { ...params, ref: q.get('ref'), include_inferred: q.get('include_inferred') })
          default:
            throw Object.assign(new Error(`未知路径：/okf/net/${path}`), { code: 'E_NOT_FOUND', status: 404 })
        }
      }
      const runWithLib = async (fn) => {
        const ref = q.get('library')
        if (typeof env.withLibrary === 'function') return env.withLibrary(ref, fn)
        return fn()
      }

      if (method === 'GET' || method === 'HEAD') {
        if (path === 'overlay') return fail('E_METHOD', '/okf/net/overlay 只接受 POST（x-scribe: 1 + application/json）', 405)
        if (path === 'memory') {
          // 记忆按 session/cwd 定位，不走 ?library= 切库；GET 无副作用（只读状态/待确认）。
          const { sessionId, cwd } = parseMemoryPanelQuery(q)
          const out = await handleMemoryGet({ service: memoryServiceOf(), sessionId, cwd })
          return json(out, 200)
        }
        const out = await runWithLib(run)
        return json(out, 200)
      }

      if (method === 'POST') {
        if (path !== 'overlay' && path !== 'memory') {
          return fail('E_METHOD', '只读端点只接受 GET；只有 /okf/net/overlay 与 /okf/net/memory 接受 POST', 405)
        }
        const ct = String(headers.get('content-type') ?? '').toLowerCase()
        if (ct && !ct.includes('application/json')) {
          return fail('E_CONTENT_TYPE', 'content-type 须为 application/json', 400)
        }
        let text = ''
        try {
          text = typeof request.text === 'function' ? await request.text() : ''
        } catch {
          text = ''
        }
        const rawSize = Buffer.byteLength(String(text ?? ''), 'utf8')
        if (rawSize > MAX_BODY_BYTES) {
          return fail('E_BODY_TOO_LARGE', `请求体超过 16KB 上限（${rawSize} 字节）`, 400)
        }
        let body
        try {
          body = text ? JSON.parse(text) : null
        } catch {
          return fail('E_ARGS', '请求体不是合法 JSON', 400)
        }
        if (path === 'memory') {
          // session/cwd 只从 query string 取；请求体只允许 action 与其字段（body 里带 session/cwd 会被白名单拒绝）。
          const { sessionId, cwd } = parseMemoryPanelQuery(q)
          const out = await handleMemoryPost({ service: memoryServiceOf(), actor: actorOf(), sessionId, cwd, body })
          return json(out, 200)
        }
        const out = await runWithLib(() => applyOverlay(env, body, { rawSize }))
        return json(out, 200)
      }

      return fail('E_METHOD', `不支持的方法：${method}（GET 只读；POST 仅 /okf/net/overlay 与 /okf/net/memory）`, 405)
    } catch (e) {
      const rawCode = String(e?.code ?? 'E_INTERNAL')
      let code = rawCode
      let status = Number(e?.status) || statusForCode(rawCode)
      let message = status >= 500 && !e?.code ? '内部错误' : String(e?.message ?? e ?? 'unknown')
      let detail = e?.detail
      if (path === 'memory') {
        // 记忆面板：错误体保持 memory schema；service 的 err() 习惯把 "CODE " 前缀写进 message，这里剥掉
        // （code 单独在 error.code 里保持原码）；未识别的错误码/内部错误统一 E_INTERNAL 500，
        // 不回堆栈、不泄漏内部路径或 fs 错误细节。
        const known = STATUS_BY_CODE[rawCode] !== undefined || rawCode.startsWith('E_MEMORY_')
        if (!known || rawCode === 'E_INTERNAL') {
          code = 'E_INTERNAL'
          status = 500
          message = '内部错误'
          detail = undefined
        } else if (e?.code && message.startsWith(`${rawCode} `)) {
          message = message.slice(rawCode.length + 1)
        }
      }
      return fail(code, message, status, detail)
    }
  }
}

// ── raw handler 适配层（node:http → Fetch → node:http） ────────────────

function errorResponse(code, message, status = 500, schema = SCHEMA) {
  return new Response(
    JSON.stringify({ schema, ok: false, as_of: nowIso(), error: { code, message } }),
    {
      status,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    },
  )
}

// 适配层兜底错误的 schema：和 netHandler 的路径判定保持一致（/okf/net/memory 用 memory schema）。
function schemaForUrl(raw) {
  try {
    const p = new URL(String(raw ?? '/okf/net'), 'http://127.0.0.1').pathname.replace(/^\/okf\/net\/?/, '').replace(/\/+$/, '')
    return p === 'memory' ? MEMORY_PANEL_SCHEMA : SCHEMA
  } catch {
    return SCHEMA
  }
}

// 读 POST 体，最多保留 cap+1 字节：超过上限时只多读 1 字节交给 netHandler 报
// E_BODY_TOO_LARGE，其余数据只排空不缓存（大 body 不堆进内存）。
function readCappedBody(req, cap = MAX_BODY_BYTES) {
  const limit = cap + 1
  return new Promise((resolve) => {
    const chunks = []
    let size = 0
    let done = false
    const detach = () => {
      req?.removeListener?.('data', onData)
      req?.removeListener?.('end', onEnd)
      req?.removeListener?.('error', onError)
      req?.removeListener?.('aborted', onError)
    }
    const finish = () => {
      if (done) return
      done = true
      detach()
      resolve({ buffer: Buffer.concat(chunks, size), oversized: size > cap })
    }
    const onData = (chunk) => {
      if (done) return
      let buf
      try {
        buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      } catch {
        return
      }
      const room = limit - size
      if (buf.length > room) {
        if (room > 0) {
          chunks.push(buf.subarray(0, room))
          size += room
        }
        // 排空剩余数据但不保存：先摘掉缓存监听（finish 里 detach），再 resume，
        // 避免大 body 继续进 chunks；resume 后的数据直接被丢弃。
        finish()
        try {
          req?.on?.('error', () => {})
          req?.resume?.()
        } catch {
          /* 连接已断：照常把已有字节交给 netHandler */
        }
        return
      }
      chunks.push(buf)
      size += buf.length
    }
    const onEnd = () => finish()
    const onError = () => finish()
    req?.on?.('data', onData)
    req?.on?.('end', onEnd)
    req?.on?.('error', onError)
    req?.on?.('aborted', onError)
    // 有些替身直接是已结束的流：不再等一个不会来的 end。
    if (req?.readableEnded === true) finish()
  })
}

async function writeNodeResponse(res, response, { head = false } = {}) {
  const headers = {}
  for (const [name, value] of response.headers) headers[name] = value
  if (res) res.statusCode = response.status
  if (typeof res?.writeHead === 'function') {
    res.writeHead(response.status, headers)
  } else {
    for (const [name, value] of Object.entries(headers)) res?.setHeader?.(name, value)
  }
  // HEAD 只写头：响应体取消，不能把 JSON 正文发给客户端。
  if (head || response.body == null) {
    try {
      await response.body?.cancel?.()
    } catch {
      /* 已经消费/关闭 */
    }
    res?.end?.()
    return
  }
  const body = Buffer.from(await response.arrayBuffer())
  res?.end?.(body)
}

/**
 * 把 createNetHandler 的 Fetch 式处理器包成 DSH webServer 的 raw handler。
 * 注册方式：webServer.register({ kind: 'prefix', path: '/okf/net', handler: createNetHttpHandler(netHandler) })。
 * 保留：错误统一 JSON（不回堆栈）、HEAD 无 body、x-scribe 语义（原样透传请求头）、POST 体 16KB 上限。
 */
export function createNetHttpHandler(netHandler, opts = {}) {
  if (typeof netHandler !== 'function') throw new TypeError('createNetHttpHandler 需要 netHandler 函数')
  const maxBodyBytes =
    Number.isFinite(Number(opts?.maxBodyBytes)) && Number(opts.maxBodyBytes) > 0
      ? Math.floor(Number(opts.maxBodyBytes))
      : MAX_BODY_BYTES
  return async function netHttpHandler(req, res) {
    const method = String(req?.method ?? 'GET').toUpperCase()
    const head = method === 'HEAD'
    const fallbackSchema = schemaForUrl(req?.url)
    try {
      const url = new URL(String(req?.url ?? '/okf/net'), 'http://127.0.0.1')
      const headers = new Headers()
      const rawHeaders = req?.headers
      if (rawHeaders && typeof rawHeaders.forEach === 'function' && typeof rawHeaders.get === 'function') {
        // 替身可能直接给 Headers；真实 IncomingMessage 给普通对象（值可为 string[]）。
        rawHeaders.forEach((value, name) => headers.append(name, String(value)))
      } else {
        for (const [name, value] of Object.entries(rawHeaders ?? {})) {
          for (const item of Array.isArray(value) ? value : value == null ? [] : [value]) {
            headers.append(name, String(item))
          }
        }
      }
      let body
      if (method === 'POST') {
        // 不先判定 x-scribe/路径：交给 netHandler 保持同一套 403/404/405/400 语义；
        // 这里只限读取量，超限时 netHandler 看到 cap+1 字节并报 E_BODY_TOO_LARGE。
        body = (await readCappedBody(req, maxBodyBytes)).buffer
      } else if (method !== 'GET' && method !== 'HEAD') {
        // 其他方法 netHandler 直接 405；排空请求体，避免大 body 挂在连接上。
        try {
          req?.resume?.()
        } catch {
          /* ignore */
        }
      }
      const init = { method, headers }
      if (body !== undefined) init.body = body
      let response
      try {
        response = await netHandler(new Request(url, init))
        if (!(response instanceof Response)) response = errorResponse('E_INTERNAL', '内部错误', 500, fallbackSchema)
      } catch {
        response = errorResponse('E_INTERNAL', '内部错误', 500, fallbackSchema)
      }
      await writeNodeResponse(res, response, { head })
    } catch {
      if (res?.headersSent) {
        try {
          res.destroy?.()
        } catch {
          /* ignore */
        }
        return
      }
      try {
        await writeNodeResponse(res, errorResponse('E_INTERNAL', '内部错误', 500, fallbackSchema), { head })
      } catch {
        try {
          res?.destroy?.()
        } catch {
          /* ignore */
        }
      }
    }
  }
}

export { ENDPOINTS }
