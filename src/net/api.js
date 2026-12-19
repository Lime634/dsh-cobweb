// /okf/net 的 HTTP 处理器入口（由 index.js 在 webServer 上注册为 prefix '/okf/net'）。
//
// 单处理器分派 GET/POST：
//   GET  /okf/net/state | project | case | theory | search | graph | anchor   （只读）
//   POST /okf/net/overlay                                                    （唯一写入口，只写 $STATE/overlay/）
// 所有 /okf/net/* 要求 `x-scribe: 1`（403 E_FORBIDDEN，防跨站触写/刷日志）；GET 只读；详情读记 activity。
// `?library=` 走 index.js 传入的 withLibrary（AsyncLocalStorage 切库）；不传时只用当前库并标 fallback。
// 错误统一 {schema, ok:false, error:{code,message,detail?}}；不回堆栈。

import { buildState, buildProject, buildCase, buildTheory, buildSearch, buildAnchor, applyOverlay, SCHEMA } from './model.js'
import { buildGraph } from './graph.js'
import { nowIso } from './core.js'

const ENDPOINTS = ['state', 'project', 'case', 'theory', 'search', 'graph', 'anchor', 'overlay']
const READ_PATHS = ['', 'state', 'project', 'case', 'theory', 'search', 'graph', 'anchor']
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
}

export function createNetHandler(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {}
  const env = {
    getLib: typeof o.getLib === 'function' || typeof o.getLib === 'string' ? o.getLib : undefined,
    getConfig: typeof o.getConfig === 'function' || (o.getConfig && typeof o.getConfig === 'object') ? o.getConfig : undefined,
    pluginVersion: o.pluginVersion ?? null,
    withLibrary: typeof o.withLibrary === 'function' ? o.withLibrary : undefined,
    getLibraries: typeof o.getLibraries === 'function' ? o.getLibraries : undefined,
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
    const fail = (code, message, status, detail) =>
      json(
        {
          schema: SCHEMA,
          ok: false,
          as_of: nowIso(),
          error: { code, message, ...(detail !== undefined ? { detail } : {}) },
        },
        status ?? STATUS_BY_CODE[code] ?? 500,
      )
    const path = url.pathname.replace(/^\/okf\/net\/?/, '').replace(/\/+$/, '')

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
              notes: ['GET 只读；只有 POST /okf/net/overlay 写用户 overlay；详情端点记 activity（source:panel）'],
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
        const out = await runWithLib(run)
        return json(out, 200)
      }

      if (method === 'POST') {
        if (path !== 'overlay') return fail('E_METHOD', '只读端点只接受 GET；只有 /okf/net/overlay 接受 POST', 405)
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
        const out = await runWithLib(() => applyOverlay(env, body, { rawSize }))
        return json(out, 200)
      }

      return fail('E_METHOD', `不支持的方法：${method}（GET 只读；POST 仅 /okf/net/overlay）`, 405)
    } catch (e) {
      const code = String(e?.code ?? 'E_INTERNAL')
      const status = Number(e?.status) || STATUS_BY_CODE[code] || 500
      const message = status >= 500 && !e?.code ? '内部错误' : String(e?.message ?? e ?? 'unknown')
      return fail(code, message, status, e?.detail)
    }
  }
}

export { ENDPOINTS }
