import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { readBase, invalidateNetCache } from '../src/net/core.js'
import { setupEnv, cleanupEnv } from './cobweb-env.mjs'

test('readBase 缓存：mtime 变化时失效并读到新数据', async () => {
  const env = setupEnv()
  try {
    const e = { getLib: () => env.lib, getConfig: () => ({ libraryDir: env.lib }) }
    const r1 = readBase(e)
    assert.equal(r1.projectsRegistry.projects.length, 0, '初始无项目')

    const { writeRegistry } = await import('../src/cobweb/state.js')
    const projFile = path.join(env.state, 'projects.json')
    writeRegistry({ schema: 'dsh-cobweb/projects@1', projects: [{ project_id: 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c', name: 'test', roots: ['/tmp/test'], created_at: '2026-12-19T11:30:00.000Z', last_used_at: '2026-12-19T11:30:00.000Z' }] })
    const now = new Date(Date.now() + 2000)
    fs.utimesSync(projFile, now, now)

    const r2 = readBase(e)
    assert.equal(r2.projectsRegistry.projects.length, 1, 'mtime 变化后应读到新项目')
    assert.equal(r2.projectsRegistry.projects[0].project_id, 'p-3f2a1b9c-0d4e-4f5a-9b6c-7d8e9f0a1b2c')
  } finally {
    cleanupEnv(env)
  }
})

test('readBase 缓存：invalidateNetCache 清空缓存', () => {
  const env = setupEnv()
  try {
    const e = { getLib: () => env.lib, getConfig: () => ({ libraryDir: env.lib }) }
    const r1 = readBase(e)
    invalidateNetCache()
    const r2 = readBase(e)
    assert.notEqual(r1, r2)
  } finally {
    cleanupEnv(env)
  }
})

test('readBase 缓存：TTL 内相同 mtime 返回缓存（不重读）', () => {
  const env = setupEnv()
  try {
    const e = { getLib: () => env.lib, getConfig: () => ({ libraryDir: env.lib }) }
    const r1 = readBase(e)
    const r2 = readBase(e)
    assert.deepEqual(r1.projectsRegistry, r2.projectsRegistry)
    assert.deepEqual(r1.bindings, r2.bindings)
  } finally {
    cleanupEnv(env)
  }
})
