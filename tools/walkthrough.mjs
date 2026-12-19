#!/usr/bin/env node
// 任务走查：把"点得动、看得见、当前态跟得上"变成可复现的步骤。
//
// 为什么单独一个工具：审计量的是静态页面（对比度/目标/结构），
// 它证明不了"点「库构成」会滚过去、当前态跟着换、Tab 能到导航"。
// 这些是任务流，得真的在浏览器里点一遍。
//
// 计划文件是一个 JSON：{ steps: [{ name, act?, wait?, check, detail? }] }
//   act    在页面里执行的表达式（点击/滚动/派发键盘事件）
//   wait   执行后等待的毫秒数（默认 120）
//   check  返回真/假的表达式，假 = 这一步失败
//   detail 返回一条可读证据（可选）
//
// 用法：node tools/walkthrough.mjs --page <地址|文件> --plan <steps.json> --out <report.json>
// 退出码：0 全部通过 · 1 有失败 · 2 用法错误

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'

const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const pageArg = argOf('--page', '')
const planPath = path.resolve(argOf('--plan', ''))
const out = path.resolve(argOf('--out', 'walkthrough.json'))
const shot = argOf('--shot', '')
const [vw, vh] = String(argOf('--viewport', '1440x900')).split('x').map(Number)

if (!pageArg || !fs.existsSync(planPath)) {
  console.error('用法：node walkthrough.mjs --page <地址|文件> --plan <steps.json> --out <report.json>')
  process.exit(2)
}
const remote = /^https?:\/\//.test(pageArg)
const page = remote ? pageArg : path.resolve(pageArg)
const fileUrl = remote ? page : `file://${page.split(path.sep).map(encodeURIComponent).join('/')}`
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'))

const port = 9500 + Math.floor(Math.random() * 200)
const profile = path.join(os.tmpdir(), `ui-walk-${crypto.randomBytes(4).toString('hex')}`)
const chrome = spawn('chromium', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${vw},${vh}`,
  '--force-device-scale-factor=1', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })
let stderr = ''
chrome.stderr.on('data', (d) => { stderr += d.toString() })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function targetWs() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await res.json()
      const t = list.find((x) => x.type === 'page')
      if (t?.webSocketDebuggerUrl) return t.webSocketDebuggerUrl
    } catch {
      /* 还没起来 */
    }
    await sleep(100)
  }
  throw new Error(`Chromium 没起来（端口 ${port}）：${stderr.slice(-400)}`)
}

class Cdp {
  constructor(ws) {
    this.ws = ws
    this.id = 0
    this.pending = new Map()
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      }
    })
  }
  send(method, params = {}) {
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params }))
    })
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description ?? ''))
    return r.result?.value
  }
}

let code = 0
try {
  const ws = new WebSocket(await targetWs())
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  const cdp = new Cdp(ws)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false })
  await cdp.send('Page.navigate', { url: fileUrl })
  for (let i = 0; i < 150; i++) {
    let ready = null
    try {
      ready = await cdp.eval('document.readyState')
    } catch {
      await sleep(60)
      continue
    }
    if (ready === 'complete') break
    await sleep(60)
  }
  await sleep(150)

  const tasks = []
  for (const step of plan.steps ?? []) {
    let ok = false
    let got = null
    let err = null
    try {
      if (step.act) await cdp.eval(step.act)
      await sleep(step.wait ?? 120)
      ok = Boolean(await cdp.eval(step.check))
      if (step.detail) got = await cdp.eval(step.detail)
    } catch (e) {
      err = e.message
    }
    tasks.push({ name: step.name, ok: ok && !err, got, error: err })
  }

  if (shot) {
    const png = await cdp.send('Page.captureScreenshot', { format: 'png' })
    fs.mkdirSync(path.dirname(path.resolve(shot)), { recursive: true })
    fs.writeFileSync(path.resolve(shot), Buffer.from(png.data, 'base64'))
  }

  const failed = tasks.filter((t) => !t.ok)
  const report = {
    page: remote ? page : path.relative(process.cwd(), page),
    at: new Date().toISOString(),
    viewport: `${vw}x${vh}`,
    tasks,
    failures: failed.length,
  }
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n')
  for (const t of tasks) console.log(`${t.ok ? '✓' : '✗'} ${t.name}${t.got != null ? ` — ${JSON.stringify(t.got)}` : ''}${t.error ? ` (${t.error})` : ''}`)
  console.log(`任务 ${tasks.length} 条，失败 ${failed.length}`)
  if (failed.length) code = 1
  ws.close()
} catch (e) {
  console.error(`走查失败：${e.message}`)
  code = 1
} finally {
  chrome.kill('SIGKILL')
  await sleep(50)
  fs.rmSync(profile, { recursive: true, force: true })
}
process.exit(code)
