// Antigravity + DeepSeek Harness 联合聊天记录收集器：
// - 读取 Antigravity 本机对话记录（~/.gemini/{antigravity,antigravity-cli,antigravity-ide}/brain/<id>/.system_generated/logs/transcript[_full].jsonl）
//   只取 type === 'USER_INPUT' 且 source === 'USER_EXPLICIT' 的消息（用户亲手输入，排除系统注入和子代理消息）
// - 同时读取 DSH 的会话记录（复用 ../lib/history.js 的 userMessages）
// - 去重、按长度优先截断、按时间排序，写入共享的 voice-corpus.md
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { userMessages as dshUserMessages } from '../lib/history.js'

const DEFAULT_APP_DIRS = ['antigravity', 'antigravity-cli', 'antigravity-ide']

export function antigravityBrainDirs() {
  if (process.env.ANTIGRAVITY_BRAIN_DIRS) {
    return process.env.ANTIGRAVITY_BRAIN_DIRS.split(delimiter).filter(Boolean)
  }
  const geminiHome = process.env.GEMINI_HOME || join(homedir(), '.gemini')
  return DEFAULT_APP_DIRS.map((name) => join(geminiHome, name, 'brain'))
}

function antigravityTranscriptFiles() {
  const files = []
  for (const brainDir of antigravityBrainDirs()) {
    if (!existsSync(brainDir)) continue
    let entries
    try { entries = readdirSync(brainDir) } catch { continue }
    for (const convId of entries) {
      if (convId.startsWith('.')) continue
      const logsDir = join(brainDir, convId, '.system_generated', 'logs')
      if (!existsSync(logsDir)) continue
      try { if (!statSync(logsDir).isDirectory()) continue } catch { continue }
      const full = join(logsDir, 'transcript_full.jsonl')
      const compact = join(logsDir, 'transcript.jsonl')
      if (existsSync(full)) files.push({ file: full, convId })
      else if (existsSync(compact)) files.push({ file: compact, convId })
    }
  }
  return files
}

function extractUserText(raw) {
  if (typeof raw !== 'string') return ''
  const reqMatch = raw.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/)
  let text = reqMatch ? reqMatch[1] : raw
  // 去掉开头的 /skill 或内置斜杠命令
  text = text.replace(/^\/[a-z0-9_-]+\s*/i, '').trim()
  return text
}

export function antigravityUserMessages() {
  const out = []
  const files = antigravityTranscriptFiles()
  for (const { file, convId } of files) {
    let raw
    try { raw = readFileSync(file, 'utf8') } catch { continue }
    for (const line of raw.split('\n')) {
      if (!line.startsWith('{')) continue
      let e
      try { e = JSON.parse(line) } catch { continue }
      if (e.type !== 'USER_INPUT' || e.source !== 'USER_EXPLICIT') continue
      const text = extractUserText(e.content)
      if (!text) continue
      const time = e.created_at ? (Date.parse(e.created_at) || 0) : 0
      out.push({ text, time, title: `Antigravity · ${convId.slice(0, 8)}`, source: 'Antigravity', file })
    }
  }
  // 与 DSH 口径一致：按包含至少一条用户消息的会话文件数统计
  return { messages: out, sessions: new Set(out.map((m) => m.file)).size }
}

export function collectCombinedMessages() {
  const agy = antigravityUserMessages()
  let dshMsgs = []
  let dshSessions = 0
  try {
    dshMsgs = dshUserMessages().map((m) => ({ ...m, source: 'DeepSeek Harness' }))
    dshSessions = new Set(dshMsgs.map((m) => m.file)).size
  } catch {
    dshMsgs = []
  }
  return {
    messages: [...agy.messages, ...dshMsgs],
    agySessions: agy.sessions,
    dshSessions,
    sessions: agy.sessions + dshSessions,
  }
}

export function writeCombinedCorpus(outFile, { minChars = 30, maxChars = 80000 } = {}) {
  const { messages, agySessions, dshSessions, sessions } = collectCombinedMessages()
  const seen = new Set()
  const msgs = messages.filter((m) => m.text.length >= minChars && !seen.has(m.text) && seen.add(m.text))
  msgs.sort((a, b) => b.text.length - a.text.length)

  let total = 0
  const picked = []
  for (const m of msgs) {
    if (total + m.text.length > maxChars && picked.length) continue
    picked.push(m)
    total += m.text.length
  }
  picked.sort((a, b) => a.time - b.time)

  const sources = []
  if (agySessions > 0) sources.push(`Antigravity（${agySessions} 个会话）`)
  if (dshSessions > 0) sources.push(`DeepSeek Harness（${dshSessions} 个会话）`)
  const sourceLabel = sources.length ? sources.join(' + ') : '本机对话记录'

  const md = [
    '# 用户在本地对话中发过的消息',
    '',
    `来源：${sourceLabel}。共挑选 ${picked.length} 条（收集到 ${msgs.length} 条 ${minChars} 字以上的消息，长消息优先，总量约 ${total} 字）。这是语气档案的学习素材，只在本机。`,
    '',
  ]
  for (const m of picked) {
    const day = m.time ? new Date(m.time).toISOString().slice(0, 10) : ''
    const head = [day, m.title || m.source].filter(Boolean).join(' · ')
    md.push(`## ${head || '会话'}`, '', m.text, '')
  }

  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, md.join('\n'))
  return {
    messages: picked.length,
    found: msgs.length,
    chars: total,
    sessions,
    agySessions,
    dshSessions,
  }
}
