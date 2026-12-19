// I2 测试夹具：每个用例独立 tmp 项目/库/状态目录（绝不写真实 ~/okf-lib、cobweb/、~/.local/state）。
// 用法：const env = setupEnv()；process.env.DSH_COBWEB_STATE_DIR 已指向 env.state（after 清理见 cleanupEnv）。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const PLUGIN_DIR = fileURLToPath(new URL('..', import.meta.url))
export const FIXTURES_DIR = path.join(PLUGIN_DIR, 'docs', 'plans', 'fixtures')

export function tmp(prefix = 'cobweb-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function useTempState() {
  const dir = tmp('cobweb-state-')
  process.env.DSH_COBWEB_STATE_DIR = dir
  return dir
}

// 造一个最小可用环境：
//   root：项目根（.git / README / src/a.js）；
//   lib：demo 包（index/procedures/foo.md + 旧式案例 old-a.md + cases/index.md 信任过期 1 处）
//        + 新式案例 c-aaaaaaaaaa（case.md + assets/src/a.js + index.md）；
//   state：DSH_COBWEB_STATE_DIR 临时状态目录。
export function setupEnv() {
  const root = tmp('cobweb-proj-')
  const lib = tmp('cobweb-lib-')
  const prevState = process.env.DSH_COBWEB_STATE_DIR
  const state = useTempState()
  fs.mkdirSync(path.join(root, '.git'))
  fs.mkdirSync(path.join(root, 'src'), { recursive: true })
  fs.writeFileSync(path.join(root, 'README.md'), '# Demo\n\n演示项目。\n')
  fs.writeFileSync(path.join(root, 'src', 'a.js'), 'export const f = () => 1\n// 第二行\nexport const g = () => 2\n')

  const pack = path.join(lib, 'packs', 'demo')
  fs.mkdirSync(path.join(pack, 'procedures'), { recursive: true })
  fs.mkdirSync(path.join(pack, 'cases'), { recursive: true })
  fs.writeFileSync(path.join(pack, 'index.md'), '---\nokf_version: "0.3"\ntitle: Demo pack\ndescription: 演示包\n---\n')
  fs.writeFileSync(
    path.join(pack, 'procedures', 'foo.md'),
    '---\ntype: Procedure\ntitle: 做法甲\ndescription: 演示知识库里的做法\nstatus: draft\ngenerated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }\n---\n\n把校验放进工具：手工提示记忆机制不可靠。\n',
  )
  fs.writeFileSync(
    path.join(pack, 'cases', 'old-a.md'),
    [
      '---',
      'type: Case',
      'title: 案例甲',
      'description: 旧式案例',
      'family: demo-family',
      'source: { kind: paper, resource: https://example.org/a, verifiability: public }',
      'envelope: { wall_clock: 1h }',
      'parts:',
      '  - id: p1',
      '    role: source-inventory',
      'decisions: [ { question: 用甲还是乙？, choice: 甲, why: 因为甲更稳 } ]',
      'failures:',
      '  - { where: 构建, symptom: 坏, cause: 因, detection: 发现, cost: 代价 }',
      'checks:',
      '  - { claim: x, criterion: "n >= 1", how: manual }',
      'sources: [ { id: s1, resource: https://example.org/a } ]',
      'status: stable',
      'verified: [ { by: "human:lime", at: "2026-12-19T10:00:00.000Z" } ]',
      'generated: { by: dsh-cobweb/0.2.1, at: "2026-12-19T09:00:00.000Z" }',
      '---',
      '',
      '旧式案例正文。',
      '',
    ].join('\n'),
  )
  fs.writeFileSync(path.join(pack, 'cases', 'index.md'), '# 案例\n\n* [案例甲](old-a.md) - 旧式案例（未核实）\n')

  const nid = 'c-aaaaaaaaaa'
  const cdir = path.join(lib, 'cases', nid)
  fs.mkdirSync(path.join(cdir, 'assets', 'src'), { recursive: true })
  fs.writeFileSync(path.join(cdir, 'assets', 'src', 'a.js'), 'export const f = () => 1\n')
  fs.writeFileSync(
    path.join(cdir, 'index.md'),
    '---\nokf_version: "0.3"\ntitle: 案例乙\ndescription: 新式案例\ncase_id: c-aaaaaaaaaa\n---\n\n* [案例乙](case.md)\n',
  )
  fs.writeFileSync(
    path.join(cdir, 'case.md'),
    [
      '---',
      'type: Case',
      'case_id: c-aaaaaaaaaa',
      'title: 案例乙',
      'description: 新式案例：单一布尔驱动当前态',
      'status: draft',
      'generated: { by: dsh-cobweb/0.3.0, at: "2026-12-19T12:10:00.000Z" }',
      'sources: [ { id: s1, resource: "assets/src/a.js", title: "快照" } ]',
      'family: demo-family',
      'source: { kind: local, resource: "project:p-00000000-0000-4000-8000-000000000000", verifiability: none }',
      'snapshot: { kind: folder, source: "src/", frozen_at: "2026-12-19T12:00:00.000Z", verifiability: linked }',
      'anchors:',
      '  - { id: a1, at: "assets/src/a.js#f", kind: function, note: "f 函数" }',
      'decisions:',
      '  - id: d1',
      '    question_key: demo.use_a',
      '    question: 用甲还是乙？',
      '    options: [甲, 乙]',
      '    choice: 甲',
      '    why: 甲更稳',
      '    decided_at: "2026-12-19T11:00:00.000Z"',
      '---',
      '',
      '## 决定',
      '',
      '* d1 用甲。',
      '',
    ].join('\n'),
  )
  return { root, lib, state, prevState, webDir: path.join(root, 'cobweb'), packDir: pack, newCaseDir: cdir, newCaseId: nid }
}

export function cleanupEnv(env) {
  if (!env) return
  if (env.prevState !== undefined) process.env.DSH_COBWEB_STATE_DIR = env.prevState
  else delete process.env.DSH_COBWEB_STATE_DIR
  for (const dir of [env.root, env.lib, env.state]) {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
}

// 读一个 JSON 文件；不存在返回 null。
export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// 读 activity.jsonl（只读；测试断言用）。
export function readActivityRows(state) {
  const file = path.join(state, 'activity.jsonl')
  if (!fs.existsSync(file)) return []
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l)
      } catch {
        return null
      }
    })
    .filter(Boolean)
}
