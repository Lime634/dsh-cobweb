// 记忆作用域的上下文：项目根、项目键、会话键。
// 项目键优先用 cobweb/basis.json 的 project_id（和项目知识网同一身份）；
// 没有 basis 时用根路径哈希（只影响本地目录名，不写进项目/条目）。
// 没有项目标记（.git/package.json/README 等）的目录不当作项目：auto 落到 user 轨。

import { findProjectRoot } from '../cobweb/root.js'
import { readBasis } from '../cobweb/basis.js'
import { hasProjectMarker } from '../cobweb/recall.js'
import { sha12 } from './util.js'

export const MEMORY_SCOPES = ['user', 'project', 'session']

export function projectKeyOf({ root, projectId, basisPresent } = {}) {
  if (projectId) return String(projectId)
  return `root-${sha12(String(root ?? ''))}`
}

export function resolveMemoryContext({ cwd, sessionId = 'default', webDir = 'cobweb' } = {}) {
  const cwdAbs = typeof cwd === 'string' && cwd.trim() ? cwd.trim() : process.cwd()
  const root = findProjectRoot(cwdAbs, webDir)
  let basis = null
  let basisPresent = false
  try {
    const r = readBasis(root, { webDir })
    if (r?.present && r?.basis) {
      basis = r.basis
      basisPresent = true
    }
  } catch {
    /* 依据读不出来：只用根哈希，不阻断记忆 */
  }
  const projectId = typeof basis?.project_id === 'string' && basis.project_id.trim() ? basis.project_id.trim() : null
  const projectKnown = Boolean(basisPresent || hasProjectMarker(root))
  return {
    cwd: cwdAbs,
    root,
    projectKnown,
    projectId,
    projectKey: projectKeyOf({ root, projectId, basisPresent }),
    sessionId: String(sessionId ?? 'default') || 'default',
    sessionKey: `s-${sha12(String(sessionId ?? 'default') || 'default')}`,
  }
}
