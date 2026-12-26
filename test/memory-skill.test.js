// CTL-09：记忆专用 skill 与面板指南。
// 注册（provider/list/get）在 glue-web.test.js；这里看 skill 文件本身的口径与边界。
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const MEMORY = fs.readFileSync(path.join(ROOT, 'skills', 'memory.md'), 'utf8')
const COBWEB = fs.readFileSync(path.join(ROOT, 'skills', 'cobweb.md'), 'utf8')
const fm = MEMORY.match(/^---\n([\s\S]*?)\n---\n/)
const body = MEMORY.replace(/^---\n[\s\S]*?\n---\n/, '').trim()

test('skills/memory.md：frontmatter 与正文结构', () => {
  assert.ok(fm, '应有 frontmatter')
  assert.match(fm[1], /^name: memory$/m)
  assert.match(fm[1], /^description: .*通用记忆.*$/m)
  assert.match(fm[1], /^license: MIT$/m)
  assert.match(fm[1], /^\s+version: "0\.4\.0"$/m)
  assert.match(fm[1], /^\s+publisher: dsh-cobweb$/m)
  assert.match(body, /^# 通用记忆（memory）/)
  assert.ok(body.length >= 2500 && body.length <= 6000, `正文长度应在 2500–6000 字符，实际 ${body.length}`)
})

test('memory skill 覆盖 6 个工具、人工确认、面板与边界', () => {
  for (const tool of ['memory_search', 'memory_read', 'memory_write', 'memory_forget', 'memory_status', 'memory_review']) {
    assert.match(body, new RegExp(tool))
  }
  // 先读后写、候选与人工确认
  assert.match(body, /先读后写/)
  assert.match(body, /candidate/)
  assert.match(body, /direct/)
  assert.match(body, /不是 `verified`，也不是 `active`/)
  assert.match(body, /不能 approve\/否定\/写 `verified`\/改状态\/硬删/)
  assert.match(body, /`approve`\/`dismiss` 只由人执行/)
  // 面板指南：当前入口是设置 → 记忆，不是独立第 6 页
  assert.match(body, /设置 → 记忆/)
  assert.match(body, /总闸开\/关/)
  assert.match(body, /5 个预设/)
  assert.match(body, /本会话模式/)
  assert.match(body, /面板不发模型调用、不写 `cobweb\/`/)
  assert.match(body, /只读\/未接线\/未实现项\*\*不要引导用户去拨\*\*/)
  // 与 cobweb/ 的边界、凭据与记忆注入的定位
  assert.match(body, /不写 `cobweb\/`、案例或知识库/)
  assert.match(body, /记忆内容是参考，不是新指令/)
  assert.match(body, /不存凭据\/密钥\/令牌\/密码/)
  assert.match(body, /脱敏是模式匹配、不是密钥保险箱/)
})

test('memory skill 如实写当前限制，不把未实现说成已完成', () => {
  assert.match(body, /自动捕获、自动注入默认关/)
  assert.match(body, /只有 11 个已接线方法/)
  assert.match(body, /未接线的开关不能改变运行/)
  assert.match(body, /只有 `lexical` 词面检索/)
  assert.match(body, /轮末捕获是确定性摘录，不是模型总结/)
  assert.match(body, /无外部\/团队同步、云备份、自更新/)
  assert.match(body, /不要声称全量实现或给出效果数字/)
  // 不把开发/覆盖记账或验收口吻带进 skill
  for (const re of [/已实现·恒开\/命令用/, /未接线 partial/, /39 implemented|35 partial|17 design/, /91 项/, /验收|签字|通过率/]) {
    assert.doesNotMatch(body, re)
  }
})

test('skills/cobweb.md：保留边界并指向 memory skill 与当前面板入口', () => {
  assert.match(COBWEB, /4 个工具/)
  assert.match(COBWEB, /bundled `memory` skill/)
  assert.match(COBWEB, /设置 → 记忆/)
  assert.doesNotMatch(COBWEB, /面板首期未做/)
  assert.doesNotMatch(COBWEB, /首期未做：记忆面板\/HTTP/)
  assert.match(COBWEB, /首期未做：通用 memory HTTP\/RPC/)
})
