// 一个包目录，同一时刻只有一个写者。
//
// 为什么需要：两个会话在同一个工作区里跑（这是常态，不是异常），
// 它们在同一个包目录上读-改-写；没有互斥时两边都基于"写之前"的样子计算，
// 后写的把先写的覆盖掉——这是乐观并发控制的老问题（Kung & Robinson 1981），
// 而我们的窗口不是毫秒级："读"包含两次模型调用，可能是几十秒。
//
// 两层：
//   1. 进程内队列。真正会撞的是同一个 DSH 进程里的两个会话，排队就够，且不花钱；
//   2. 文件租约（O_EXCL + 过期时间）。另一个 DSH 进程（比如 headless 跑一次）
//      写同一个包时才用得上。租约必须有到期时间（Gray & Cheriton, SOSP 1989）：
//      持有者崩了，别人要能接管，而不是永远卡住。
//
// 过期接管不能直接 rm 再建：两个进程都判过期时，后一个的 rm 会把前一个刚建好的锁删掉，
// 两边都以为自己持锁。这里用一把短命的 takeover 门（O_EXCL）把所有"检查→接管→创建"
// 串起来；接管旧锁时用唯一 tombstone 原子 rename 走，并校验搬走的确实是刚观察到的旧锁；
// 建好后再读回校验 nonce。门本身若过期（持有者崩了）也用 tombstone 搬走并校验 nonce。
// 锁键按 realpath 归一（目录不存在时才退回 resolve），同一目录的符号链接别名共用一把锁。
//
// 进程内排队不设超时：写者在等前一个写完，这是正常等待，不是死锁。

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

const LEASE_TTL = 30_000
// takeover 门只包住几段同步文件操作（stat/rename/create），正常持有时长短于 1ms；
// 过期阈值取租约 TTL 与 5s 的较小者（租约 TTL 很小时也能测到过期门接管）。
const GATE_TTL_CAP = 5_000
const queues = new Map()

export function defaultLockRoot() {
  return path.join(os.tmpdir(), 'dsh-cobweb-locks')
}

// 锁键必须 canonical：同一个目录经 realpath 归一（符号链接别名/相对路径都落到一把锁）。
// 目录不存在时（首次写前）退回 resolve；父目录存在时顺带归一路径前缀，减少"建目录前后键不同"。
export function canonicalLockKey(dir) {
  const abs = path.resolve(String(dir ?? ''))
  try {
    return fs.realpathSync(abs)
  } catch {
    /* 目录可能还没创建 */
  }
  try {
    return path.join(fs.realpathSync(path.dirname(abs)), path.basename(abs))
  } catch {
    return abs
  }
}

// 锁文件按"目录的 canonical 绝对路径"命名，而不是按包名：同一个目录不管从哪条路径进来都是同一把锁。
export function lockFileFor(dir, lockRoot = defaultLockRoot()) {
  const key = crypto.createHash('sha1').update(canonicalLockKey(dir)).digest('hex').slice(0, 16)
  return path.join(path.resolve(lockRoot), `${key}.lock`)
}

function readLease(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// 过期 = 心跳停了。持有者活着就一直在续租（见下面的定时器）。
function isStale(file, ttlMs, now) {
  try {
    return now() - fs.statSync(file).mtimeMs > ttlMs
  } catch {
    return true // 文件没了：不是"有人持有"，是可以拿
  }
}

// O_CREAT|O_EXCL：创建和占用是同一步。已存在返回 false，其它错误照抛。
function writeExclusive(file, body) {
  let fd
  try {
    fd = fs.openSync(file, 'wx', 0o600)
  } catch (e) {
    if (e.code === 'EEXIST') return false
    throw e
  }
  try {
    fs.writeFileSync(fd, body)
  } finally {
    fs.closeSync(fd)
  }
  return true
}

function unlinkQuiet(file) {
  try {
    fs.rmSync(file, { force: true })
  } catch {
    /* 已经不在了 / 删不掉：下一轮会按现实重新判断 */
  }
}

function gateStillMine(gate) {
  try {
    return readLease(gate.file)?.nonce === gate.nonce
  } catch {
    return false
  }
}

function releaseGate(gate) {
  if (!gate) return
  try {
    if (readLease(gate.file)?.nonce === gate.nonce) fs.rmSync(gate.file, { force: true })
  } catch {
    /* 门已经不在：没什么可做的 */
  }
}

// 通过唯一 tombstone 把过期文件原子搬走：返回 { ok:true }（确认搬走的是观察到的那个旧文件）
// 或 { ok:false }（文件刚好没了，或误搬了新文件并已尽力放回）。
function reapStaleFile(file, { observed, stat, now, ttlMs }) {
  if (!isStale(file, ttlMs, now)) return { ok: false, stale: false }
  let st = stat
  let seen = observed
  if (!st) {
    try {
      seen = readLease(file)
      st = fs.statSync(file)
    } catch {
      return { ok: true, gone: true } // 文件没了：可以直接新建
    }
  }
  const tomb = `${file}.tomb-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
  try {
    fs.renameSync(file, tomb)
  } catch {
    // 旧文件刚好被原持有者释放：不再需要搬
    return { ok: !fs.existsSync(file), gone: true }
  }
  let moved = null
  try {
    moved = fs.statSync(tomb)
  } catch {
    moved = null
  }
  const got = readLease(tomb)
  // 同一把旧文件：mtime 不变，且（能解析时）nonce 就是之前读到的那个。
  const same = Boolean(moved) && moved.mtimeMs === st.mtimeMs && (seen == null || got?.nonce === seen.nonce)
  if (!same) {
    // 搬走了别人刚创建的新文件：放回原位（原位已被占就丢弃，绝不接管）。
    try {
      if (!fs.existsSync(file)) fs.renameSync(tomb, file)
    } catch {
      /* 放不回去：由新持有者的 nonce 校验兜底 */
    }
    try {
      fs.rmSync(tomb, { force: true })
    } catch {
      /* ignore */
    }
    return { ok: false }
  }
  unlinkQuiet(tomb) // 确认是旧文件，丢弃
  return { ok: true }
}

// 短命的 takeover 门：所有获取都先抢门；门内完成"检查→接管→创建"。
// 门被占且未过期 → 返回 null（调用方按"另一个写者在忙"处理，不等待）；
// 门被占且明显过期（持有者崩了）→ 用唯一 tombstone 原子搬走、校验 nonce 后重建。
function acquireGate(gateFile, ttlMs, now) {
  const gateTtl = Math.max(0, Math.min(ttlMs, GATE_TTL_CAP))
  for (let attempt = 0; attempt < 2; attempt++) {
    const nonce = crypto.randomBytes(8).toString('hex')
    const body = JSON.stringify({ pid: process.pid, nonce, at: new Date(now()).toISOString() })
    if (writeExclusive(gateFile, body)) return { file: gateFile, nonce }
    if (attempt > 0) return null
    let st
    try {
      st = fs.statSync(gateFile)
    } catch {
      continue // 门刚好被释放：重试一次抢门
    }
    if (now() - st.mtimeMs <= gateTtl) return null // 另一写者正在门内操作
    const observed = readLease(gateFile)
    const tomb = `${gateFile}.tomb-${process.pid}-${crypto.randomBytes(4).toString('hex')}`
    try {
      fs.renameSync(gateFile, tomb)
    } catch {
      return null
    }
    let moved = null
    try {
      moved = fs.statSync(tomb)
    } catch {
      moved = null
    }
    const got = readLease(tomb)
    const same = Boolean(moved) && moved.mtimeMs === st.mtimeMs && (observed == null || got?.nonce === observed.nonce)
    if (!same) {
      try {
        if (!fs.existsSync(gateFile)) fs.renameSync(tomb, gateFile)
      } catch {
        /* ignore */
      }
      try {
        fs.rmSync(tomb, { force: true })
      } catch {
        /* ignore */
      }
      return null
    }
    unlinkQuiet(tomb) // 确认搬走的是过期旧门；下一轮重建自己的门
  }
  return null
}

/**
 * 拿文件租约。拿到了返回句柄（记得 releaseFileLock），拿不到返回 null。
 * 不 waiting：调用方是"另一个进程"，等下去只会让这次运行悬着。
 */
export function acquireFileLock(dir, { lockRoot = defaultLockRoot(), ttlMs = LEASE_TTL, now = Date.now } = {}) {
  const root = path.resolve(lockRoot)
  fs.mkdirSync(root, { recursive: true })
  const key = canonicalLockKey(dir)
  const file = lockFileFor(key, root)
  const gateFile = `${file}.takeover`
  const nonce = crypto.randomBytes(8).toString('hex')
  const body = JSON.stringify({ dir: key, pid: process.pid, nonce, at: new Date(now()).toISOString() })

  const gate = acquireGate(gateFile, ttlMs, now)
  if (!gate) return null
  try {
    if (fs.existsSync(file)) {
      if (!isStale(file, ttlMs, now)) return null // 有活跃持有者
      // 过期接管：先记下观察到的旧锁（mtime + nonce），用唯一 tombstone 原子搬走后校验；
      // 搬错（并发窗口里别人刚建的新锁）就放回并放弃。全程持门，别的获取者进不来。
      let observed = null
      let st = null
      try {
        observed = readLease(file)
        st = fs.statSync(file)
      } catch {
        st = null
      }
      if (st) {
        const reaped = reapStaleFile(file, { observed, stat: st, now, ttlMs })
        if (!reaped.ok) {
          if (!reaped.gone) return null
          // gone：旧锁刚被释放，落到下面直接新建
        }
      }
    }
    // 门过期被拆走时，旧门持有者不得继续写。
    if (!gateStillMine(gate)) return null
    // O_EXCL 创建即占用；窗口期若被别人抢先创建，让给别人（不删）。
    if (!writeExclusive(file, body)) return null
    // 接管后校验 nonce：确认落盘的确实是自己的租约。
    if (readLease(file)?.nonce !== nonce) return null
    return { file, nonce, stop: startHeartbeat(file, nonce, ttlMs) }
  } finally {
    releaseGate(gate)
  }
}

function startHeartbeat(file, nonce, ttlMs) {
  const every = Math.max(1000, Math.floor(ttlMs / 3))
  const timer = setInterval(() => {
    try {
      if (readLease(file)?.nonce !== nonce) {
        clearInterval(timer) // 已经被接管：不要再动那个文件
        return
      }
      const t = new Date()
      fs.utimesSync(file, t, t) // 只更新 mtime，不重写内容：别人读到半截 json 的机会是零
    } catch {
      clearInterval(timer)
    }
  }, every)
  timer.unref?.() // 不因为这个定时器让进程活着
  return () => clearInterval(timer)
}

export function releaseFileLock(lock) {
  if (!lock) return
  lock.stop?.()
  try {
    // 只删自己那把：中途被接管的话，文件里已经是别人的 nonce
    if (readLease(lock.file)?.nonce === lock.nonce) fs.rmSync(lock.file, { force: true })
  } catch {
    /* 已经不在了：没什么可做的 */
  }
}

function enqueue(key, task) {
  const prev = queues.get(key) ?? Promise.resolve()
  // 前一个失败也要接着跑：一个人写坏了，不等于后面的人不许写
  const run = prev.then(task, task)
  const tail = run.then(
    () => {},
    () => {},
  )
  queues.set(key, tail)
  tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key)
  })
  return run
}

/**
 * 在锁里跑一段会写包的代码。
 * 同进程的第二次调用排队等着；别的进程正持有租约则抛 E_LOCKED（调用方决定是跳过还是报错）。
 * 队列键与锁键一样按 canonical 路径归一：符号链接别名也进同一个队列。
 */
export async function withBundleLock(dir, task, { lockRoot = defaultLockRoot(), ttlMs = LEASE_TTL, now = Date.now } = {}) {
  const key = canonicalLockKey(dir)
  return enqueue(key, async () => {
    const lock = acquireFileLock(key, { lockRoot, ttlMs, now })
    if (!lock) {
      const e = new Error(`另一个 dsh-cobweb 进程正在写这个包：${key}`)
      e.code = 'E_LOCKED'
      throw e
    }
    try {
      return await task()
    } finally {
      releaseFileLock(lock)
    }
  })
}
