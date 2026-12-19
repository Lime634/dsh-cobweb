// 项目根与知识网目录的定位。
//
// 权威信号是祖先里的 <webDir>/index.md：已经建了知识网，就以它所在目录为项目根。
// 没有知识网时退回最近的 .git / package.json 标记，再退回会话目录——
// 这样在子目录里跑工具也能写到项目根，而不是在 src/ 里造一个假项目。
// 知识库（packs/）不是项目根；它只被 cobweb_find 拿来查，不参与定位。

import fs from 'node:fs'
import path from 'node:path'

export const DEFAULT_WEB_DIR = 'cobweb'

export function resolveWebDir(projectRoot, webDir = DEFAULT_WEB_DIR) {
  const w = String(webDir ?? '').trim() || DEFAULT_WEB_DIR
  return path.isAbsolute(w) ? path.normalize(w) : path.resolve(String(projectRoot ?? '.'), w)
}

export function webPathOf(root, webDir = DEFAULT_WEB_DIR) {
  return resolveWebDir(root, webDir)
}

export function findProjectRoot(cwd, webDir = DEFAULT_WEB_DIR) {
  let start = path.resolve(cwd || process.cwd())
  // cwd 偶尔会传成文件路径（例如被编辑的文件）：从它的目录开始向上找。
  try {
    if (fs.statSync(start).isFile()) start = path.dirname(start)
  } catch {
    /* cwd 不存在也照样向上找：默认返回 start */
  }
  let dir = start
  let gitRoot = null
  let pkgRoot = null
  while (true) {
    if (fs.existsSync(path.join(resolveWebDir(dir, webDir), 'index.md'))) return dir
    if (!gitRoot && fs.existsSync(path.join(dir, '.git'))) gitRoot = dir
    if (!pkgRoot && fs.existsSync(path.join(dir, 'package.json'))) pkgRoot = dir
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  // .git 是“项目边界”的兜底；只有 package.json 时（例如未初始化的包）退回包目录。
  return gitRoot ?? pkgRoot ?? start
}

// 给提示词用：从 cwd 走到知识网目录的相对路径（尽量短，少占 token）。
export function relativeWebDir(cwd, root, webDir = DEFAULT_WEB_DIR) {
  try {
    const abs = resolveWebDir(root, webDir)
    const rel = path.relative(path.resolve(cwd || root), abs).split(path.sep).join('/')
    return rel || '.'
  } catch {
    return String(webDir || DEFAULT_WEB_DIR)
  }
}
