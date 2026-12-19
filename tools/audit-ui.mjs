#!/usr/bin/env node
// 界面审计：把"看起来还行"变成可数的东西。
//
// 不开依赖：Chromium 自带 DevTools 协议，Node 自带 WebSocket，够用了。
// 三项可机器判的量（对应蓝图 ui-remake 的 gate 槽）：
//   contrast  —— 每个可见文字节点相对其有效背景的 WCAG 对比度（AA：正文 4.5、大字 3）
//   target    —— 每个可交互控件的目标尺寸（AA 2.5.8：24×24）
//   focus     —— 用键盘 Tab 逐个走，停在每个控件上时有没有可见焦点指示
// 外加：控件整体清单、字号线、字面色值普查（组件样式里不该出现字面色值）、
// 四种状态的可达性（总览 / 列表 / 无结果 / 错误）。
//
// 用法：
//   node tools/audit-ui.mjs --page demo/index.html --out demo/audit/before.json [--shot demo/audit/before.png]
//   node tools/audit-ui.mjs --page demo/index.html --out demo/audit/after.json  [--shot demo/audit/after.png] [--json]
//
// 退出码：0 审计完成 · 1 审计过程出错 · 2 用法错误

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
const remote = /^https?:\/\//.test(pageArg)
const page = remote ? pageArg : path.resolve(pageArg)
const out = path.resolve(argOf('--out', 'audit.json'))
const shot = argOf('--shot', '')
const jsonOnly = args.includes('--json')
const noStates = args.includes('--no-states')
const dark = args.includes('--dark')
// 系统深色：不用 ?theme=，而是模拟 prefers-color-scheme，验自动那条路径
const mediaDark = args.includes('--media-dark')
const [vw, vh] = String(argOf('--viewport', '1440x900')).split('x').map(Number)

if (!remote && !fs.existsSync(page)) {
  console.error(`页面不存在：${page}`)
  process.exit(2)
}

// ── 字面色值普查：组件样式与脚本里不该出现字面色值 ─────────────────
// 只扫 CSS/JS 文件本身，不扫构建产物；令牌文件（tokens.css）是唯一允许出现色值的地方。
const SRC_FILES = ['viewer/viz.css', 'viewer/dash.template.html', 'viewer/viz.template.html', 'viewer/viz.js', 'viewer/dash.js', 'viewer/tree.js', 'client.js']
const root = path.resolve('.')
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g

function stripComments(text) {
  // /* ... */（可跨行）与 // ...（行尾）都要去掉：注释里的色值是说明，不是样式
  let out = ''
  let i = 0
  let quote = null
  while (i < text.length) {
    const ch = text[i]
    if (quote) {
      out += ch
      if (ch === quote && text[i - 1] !== '\\') quote = null
      i++
      continue
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch
      out += ch
      i++
      continue
    }
    if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2)
      const block = text.slice(i, end < 0 ? text.length : end + 2)
      out += block.replace(/[^\n]/g, ' ')
      i = end < 0 ? text.length : end + 2
      continue
    }
    if (ch === '/' && text[i + 1] === '/') {
      const end = text.indexOf('\n', i)
      i = end < 0 ? text.length : end
      continue
    }
    out += ch
    i++
  }
  return out
}

function census() {
  const rows = []
  for (const rel of SRC_FILES) {
    const full = path.join(root, rel)
    if (!fs.existsSync(full)) continue
    const lines = stripComments(fs.readFileSync(full, 'utf8')).split(/\r?\n/)
    for (let i = 0; i < lines.length; i++) {
      for (const m of lines[i].matchAll(COLOUR_LITERAL)) rows.push({ file: rel, line: i + 1, literal: m[0] })
    }
  }
  return { files: SRC_FILES, findings: rows, count: rows.length }
}

// ── Chromium + DevTools 协议 ───────────────────────────────────────
const port = 9333 + Math.floor(Math.random() * 200)
const profile = path.join(os.tmpdir(), `ui-audit-${crypto.randomBytes(4).toString('hex')}`)
const fileUrl = remote
  ? page + (dark ? `${page.includes('?') ? '&' : '?'}theme=dark` : '')
  : `file://${page.split(path.sep).map(encodeURIComponent).join('/')}${dark ? '?theme=dark' : ''}`

const chrome = spawn('chromium', [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--disable-dev-shm-usage',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  `--window-size=${vw},${vh}`,
  '--force-device-scale-factor=1',
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] })

let stderr = ''
chrome.stderr.on('data', (d) => { stderr += d.toString() })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function targetWs() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      const list = await res.json()
      const pageTarget = list.find((t) => t.type === 'page')
      if (pageTarget?.webSocketDebuggerUrl) return pageTarget.webSocketDebuggerUrl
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
        if (msg.error) reject(new Error(`${msg.error.message}`))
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

async function connect() {
  const wsUrl = await targetWs()
  const ws = new WebSocket(wsUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  const cdp = new Cdp(ws)
  try {
    await cdp.send('Page.enable')
  } catch (e) {
    throw new Error(`Page.enable: ${e.message}`)
  }
  try {
    await cdp.send('Runtime.enable')
  } catch (e) {
    throw new Error(`Runtime.enable: ${e.message}`)
  }
  // 视口与媒体特性必须在导航之前设好：页面自己的启动脚本（跟随系统深色）只在加载时读一次
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: vw, height: vh, deviceScaleFactor: 1, mobile: false })
    if (mediaDark) {
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] })
    }
  } catch (e) {
    console.error(`视口/媒体覆盖失败（继续量）：${e.message}`)
  }
  await cdp.send('Page.navigate', { url: fileUrl })
  for (let i = 0; i < 150; i++) {
    let ready = null
    try {
      ready = await cdp.eval('document.readyState')
    } catch {
      // 页面还没建好执行上下文（http 模式常见）：等一下再来
      await sleep(100)
      continue
    }
    if (ready === 'complete') {
      // 页面自己的渲染跑完再量：showDetail 是同步的，留一帧就够。
      // 这一帧也可能正好撞上页面跳转（上下文被换掉），失败就按 sleep 兜底，别把整次审计带崩。
      try {
        await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
      } catch {
        await sleep(200)
      }
      break
    }
    await sleep(100)
  }
  return { cdp, ws }
}

// ── 在页面里跑：对比度 / 目标尺寸 / 清单 ───────────────────────────
const PAGE_AUDIT = `(() => {
  const parse = (s) => {
    if (!s) return null;
    const m = String(s).match(/rgba?\\(([^)]+)\\)/);
    if (!m) return null;
    const parts = m[1].split(/[,\\s/]+/).filter(Boolean).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  };
  const blend = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const luminance = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const contrast = (a, b) => {
    const l1 = luminance(a), l2 = luminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  };
  const selector = (el) => {
    const bits = [];
    let node = el;
    for (let d = 0; node && d < 4; d++) {
      let part = node.tagName.toLowerCase();
      if (node.id) part += '#' + node.id;
      else if (node.classList.length) part += '.' + [...node.classList].slice(0, 2).join('.');
      bits.unshift(part);
      node = node.parentElement;
      if (node && node.id) { bits.unshift('#' + node.id); break; }
    }
    return bits.join(' > ');
  };
  // 有效背景：从元素往上叠半透明背景，叠到不透明为止
  const effectiveBg = (el) => {
    const stack = [];
    let node = el;
    while (node) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c && c.a > 0) {
        stack.push(c);
        if (c.a >= 1) break;
      }
      node = node.parentElement;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = stack.length - 1; i >= 0; i--) base = blend(stack[i], base);
    return base;
  };

  const out = { contrast: [], targets: [], controls: [], fonts: {}, states: [], notes: [] };

  // ---- 对比度：只量"自己带文字"的元素（含直接文本子节点） ----
  const all = document.body.querySelectorAll('*');
  const seen = new Set();
  for (const el of all) {
    if (!visible(el)) continue;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!ownText) continue;
    const s = getComputedStyle(el);
    const fg = parse(s.color);
    if (!fg) continue;
    const bg = effectiveBg(el);
    const color = fg.a < 1 ? blend(fg, bg) : fg;
    const size = parseFloat(s.fontSize) || 16;
    const bold = (parseInt(s.fontWeight, 10) || 400) >= 700;
    const large = size >= 24 || (bold && size >= 18.66);
    const ratio = Math.round(contrast(color, bg) * 100) / 100;
    const need = large ? 3 : 4.5;
    const text = el.textContent.trim().slice(0, 40);
    const row = { selector: selector(el), text, size, bold, ratio, need, ok: ratio >= need };
    out.contrast.push(row);
    seen.add(el);
  }

  // ---- 目标尺寸与控件清单 ----
  // 行内例外（WCAG 2.2 2.5.8）：夹在正文句子/列表文字里的链接按行内处理，不计目标尺寸
  const isInlineLink = (el) => {
    if (el.tagName !== 'A') return false;
    if (el.closest('#detail-body')) return true;
    const p = el.closest('p, li, dd, td, figcaption');
    if (!p) return false;
    const onlyLink = [...p.children].every((c) => c === el);
    return !onlyLink;
  };
  // 跳过链接平时是 1px，聚焦后才展开：它由键盘走查验（见 focus.skip_link），不在这里量
  const isSkipLink = (el) => el.classList.contains('sb-sr');
  const interactiveEls = [...document.querySelectorAll('a[href], button, input, select, textarea, summary')];
  for (const el of interactiveEls) {
    if (el.tagName === 'OPTION') continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const inline = isInlineLink(el);
    out.controls.push({
      key: el.tagName.toLowerCase() + '#i' + interactiveEls.indexOf(el) + '.' + [...el.classList].join('.'),
      selector: selector(el),
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute('role'),
      label: (el.getAttribute('aria-label') || el.textContent || el.value || el.placeholder || '').trim().slice(0, 40),
      w: Math.round(r.width * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      inline: inline || isSkipLink(el),
      tabbable: el.tabIndex >= 0,
      ariaHidden: el.getAttribute('aria-hidden') === 'true',
    });
    if (!inline && !isSkipLink(el) && (r.width < 24 || r.height < 24)) {
      out.targets.push({ selector: selector(el), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, label: (el.textContent || '').trim().slice(0, 40) });
    }
  }

  // ---- 字号分布（给启发式评审用） ----
  for (const el of all) {
    if (!visible(el)) continue;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!ownText) continue;
    const size = parseFloat(getComputedStyle(el).fontSize) || 0;
    out.fonts[size] = (out.fonts[size] || 0) + 1;
  }

  // ---- 结构：分区是否有标题、标题层级有没有跳级、导航有没有当前态 ----
  // 这一组是给"审计全绿但人评差强人意"补的：可访问指标量不到信息层级与当前位置。
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible);
  const seq = headings.map((h) => Number(h.tagName.slice(1)));
  let skips = 0;
  for (let i = 1; i < seq.length; i++) if (seq[i] - seq[i - 1] > 1) skips++;
  const sections = [...document.querySelectorAll('section, [data-sb-section]')].filter(visible).map((sec) => {
    const h = sec.querySelector('h1,h2,h3,h4,h5,h6');
    const name = Boolean(h || sec.getAttribute('aria-label') || sec.getAttribute('aria-labelledby'));
    return {
      id: sec.id || '',
      heading: h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : '',
      level: h ? Number(h.tagName.slice(1)) : 0,
      accessible_name: name,
      interactive: sec.querySelectorAll('a[href],button,input,select,textarea,summary').length,
    };
  });
  const tabs = [...document.querySelectorAll('[role="tablist"] [role="tab"]')];
  const navLinks = [...document.querySelectorAll('.secnav a')];
  const nav = tabs.length ? tabs : navLinks;
  const current = nav.filter((el) => el.getAttribute('aria-selected') === 'true' || el.hasAttribute('aria-current')).length;
  out.structure = {
    sections,
    sections_total: sections.length,
    sections_without_heading: sections.filter((x) => !x.accessible_name).length,
    heading_levels: [...new Set(seq)].sort((a, b) => a - b),
    heading_skips: skips,
    nav_items: nav.length,
    nav_current: current,
    // 一组导航里没有任何当前态才算缺（每个导航项都带 aria-current 是不对的：当前项只该有一个）
    nav_groups_without_current: nav.length && current === 0 ? 1 : 0,
    type_levels: Object.keys(out.fonts).filter((k) => Number(k) > 0).length,
  };

  // ---- 状态标记 ----
  out.states.push(document.body.dataset.state || 'unset');
  out.notes.push({ viewport: innerWidth + 'x' + innerHeight, title: document.title });
  return out;
})()`

// ── 键盘：真的按 Tab 走一遍 ───────────────────────────────────────
async function tabWalk(cdp, limit = 160) {
  const stops = []
  await cdp.eval('document.body.focus();')
  let first = null
  for (let i = 0; i < limit; i++) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 })
    const stop = await cdp.eval(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return null;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const outline = parseFloat(s.outlineWidth) || 0;
      const hasRing = (s.outlineStyle !== 'none' && outline >= 1) || (s.boxShadow && s.boxShadow !== 'none');
      const idx = [...document.querySelectorAll('a[href], button, input, select, textarea, summary')].indexOf(el);
      const sig = el.tagName.toLowerCase() + '#i' + idx + '.' + (el.classList ? [...el.classList].join('.') : '');
      return {
        sig,
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute('aria-label') || el.textContent || el.value || '').trim().slice(0, 40),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        hasRing,
        focusVisible: el.matches(':focus-visible'),
        outline: s.outlineStyle + ' ' + s.outlineWidth,
      };
    })()`)
    if (!stop) break
    if (first === null) first = stop.sig
    else if (stop.sig === first) break
    stops.push(stop)
  }
  return stops
}

// ── 四种状态：真的把界面推到那个状态去看 ───────────────────────────
async function stateProbe(cdp) {
  const result = []
  const state = () => cdp.eval('document.body.dataset.state || "unset"')
  const has = (sel) => cdp.eval(`Boolean(document.querySelector(${JSON.stringify(sel)}))`)
  if (!(await has('#search'))) {
    // 这一页没有四状态这套东西：不硬量，报告里写清楚
    return { skipped: '页面没有 #search / 视图状态（不是四状态界面）', post: null }
  }
  result.push({ name: '总览', reached: (await state()) === 'overview', state: await state() })

  // 钻到列表层（点一个类型扇区；键盘不参与，这里验的是指针路径）
  const drilled = await cdp.eval(`(() => {
    const sel = document.getElementById('filter-type');
    const opt = [...sel.options].find((o) => o.value);
    if (!opt) return false;
    sel.value = opt.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`)
  if (drilled) {
    await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    // 再进到主题层：第一条 tag 扇区
    await cdp.eval(`(() => {
      const tag = document.querySelector('path.sector.tag');
      if (tag) tag.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    })()`)
    await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    const listState = await state()
    result.push({ name: '列表', reached: listState === 'list', state: listState })
  }

  // 无结果：真的往搜索框里打字
  await cdp.eval(`(() => {
    const s = document.getElementById('search');
    s.value = '没有任何条目会匹配这个查询 zzzz';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  })()`)
  await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
  const noRes = await state()
  result.push({ name: '无结果', reached: noRes === 'no-results', state: noRes })

  // 错误：让正文渲染抛错，再点一条
  await cdp.eval(`(() => {
    const s = document.getElementById('search');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
    const el = document.getElementById('reset');
    el.click();
    window.__auditBroken = true;
    const orig = SafeMarkdown.render;
    SafeMarkdown.render = () => { throw new Error('审计注入的渲染失败'); };
    window.__auditRestore = () => { SafeMarkdown.render = orig; };
  })()`)
  await cdp.eval(`(() => {
    const chip = document.querySelector('.chip') || document.querySelector('line.leaf-tick') || document.querySelector('path.sector');
    if (!chip) return false;
    chip.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return true;
  })()`)
  await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
  const errState = await state()
  result.push({ name: '错误', reached: errState === 'error', state: errState })
  await cdp.eval('if (window.__auditRestore) window.__auditRestore()')
  // 回到默认态：先重试把错误面板关掉，再重置树的层级，截图才是"正常使用中"的样子
  await cdp.eval('(() => { const b = document.getElementById("detail-retry"); if (b) b.click(); })()')
  await cdp.eval('(() => { const b = document.getElementById("reset"); if (b) b.click(); })()')
  await cdp.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
  result.post = await cdp.eval(`({ state: document.body.dataset.state, errorHidden: document.getElementById("detail-error")?.hidden, contentHidden: document.getElementById("detail-content")?.hidden })`)
  return result
}

// ── 跑 ────────────────────────────────────────────────────────────
let code = 0
let stage = 'init'
try {
  stage = 'census'
  const src = census()
  stage = 'connect'
  const { cdp, ws } = await connect()
  stage = 'page-audit'
  const runtime = await cdp.eval(PAGE_AUDIT)
  stage = 'tab-walk'
  const stops = await tabWalk(cdp)
  stage = 'state-probe'
  const states = noStates ? { skipped: '按参数跳过', post: null } : await stateProbe(cdp)

  const focusMissing = stops.filter((s) => !s.hasRing)
  const skipLink = stops[0] && stops[0].tag === 'a' ? stops[0] : null
  const interactive = runtime.controls.filter((c) => !c.ariaHidden)
  const unreachable = interactive.filter((c) => !stops.some((s) => s.sig === c.key))

  const report = {
    page: remote ? page : path.relative(root, page),
    at: new Date().toISOString(),
    viewport: `${vw}x${vh}`,
    theme: dark ? 'dark' : mediaDark ? 'dark(media)' : 'light',
    source: { files: src.files, hardcoded_colours: src.count, findings: src.findings },
    contrast: {
      checked: runtime.contrast.length,
      failures: runtime.contrast.filter((c) => !c.ok),
      failure_count: runtime.contrast.filter((c) => !c.ok).length,
    },
    targets: { checked: runtime.controls.filter((c) => !c.inline).length, small: runtime.targets, small_count: runtime.targets.length },
    focus: {
      tab_stops: stops.length,
      stops: stops.map((s) => ({ tag: s.tag, label: s.label, w: s.w, h: s.h, ring: s.hasRing })),
      missing: focusMissing,
      missing_count: focusMissing.length,
      skip_link: skipLink ? { w: skipLink.w, h: skipLink.h, ok: skipLink.w >= 24 && skipLink.h >= 24 } : null,
    },
    controls: { total: interactive.length, unreachable: unreachable.slice(0, 20) },
    fonts: runtime.fonts,
    states: Array.isArray(states) ? states : [],
    states_covered: Array.isArray(states) ? states.filter((s) => s.reached).length : null,
    post_probe: states.post ?? null,
    structure: runtime.structure,
    keyboard_stops: stops.length,
  }

  if (shot) {
    // 截图前回到顶部：Tab 走查会把视口滚到焦点处，不然截出来的是"最后停在哪"
    await cdp.eval('window.scrollTo(0, 0); new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    const png = await cdp.send('Page.captureScreenshot', { format: 'png' })
    fs.mkdirSync(path.dirname(path.resolve(shot)), { recursive: true })
    fs.writeFileSync(path.resolve(shot), Buffer.from(png.data, 'base64'))
  }

  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n')

  if (!jsonOnly) {
    console.log(`审计 ${report.page}（${report.viewport}）`)
    console.log(`  对比度   ${report.contrast.checked} 个文字节点，失败 ${report.contrast.failure_count}`)
    console.log(`  目标尺寸 ${report.targets.checked} 个控件，小于 24px ${report.targets.small_count}`)
    console.log(`  焦点     Tab ${report.focus.tab_stops} 站，无可见焦点 ${report.focus.missing_count}`)
    console.log(
      report.states.length
        ? `  状态     ${report.states.map((s) => `${s.name}:${s.reached ? '✓' : '✗'}`).join(' ')}`
        : `  状态     跳过（${states.skipped ?? '无'}）`,
    )
    console.log(`  结构     分区 ${report.structure.sections_total} 个，缺标题 ${report.structure.sections_without_heading}，标题跳级 ${report.structure.heading_skips}，字号层级 ${report.structure.type_levels}`)
    console.log(`  当前态   导航项 ${report.structure.nav_items} 个，当前态 ${report.structure.nav_current} 个，整组缺当前态 ${report.structure.nav_groups_without_current}`)
    console.log(`  字面色值 ${report.source.hardcoded_colours} 处（组件样式/脚本）`)
    if (shot) console.log(`  截图     ${path.relative(root, path.resolve(shot))}`)
  } else {
    console.log(JSON.stringify({ contrast_failures: report.contrast.failure_count, small_targets: report.targets.small_count, focus_missing: report.focus.missing_count, states_covered: report.states_covered, hardcoded_colours: report.source.hardcoded_colours }))
  }
  ws.close()
} catch (e) {
  console.error(`审计失败（${stage}）：${e.message}`)
  code = 1
} finally {
  chrome.kill('SIGKILL')
  await sleep(50)
  fs.rmSync(profile, { recursive: true, force: true })
}
process.exit(code)
