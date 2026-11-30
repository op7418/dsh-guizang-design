#!/usr/bin/env node
// 歸藏设计 · Antigravity MCP Server + MCP App 入口
// MCP 服务端本体仅依赖 Node 内置模块并复用 ../lib/，不装依赖也可启动并打开工作室；
// 登记 HTML 作品时若本机已装 playwright，会自动生成缩略图，未安装则静默跳过。
//
// 暴露能力：
// 1. MCP 工具（模型 + App 可见）：
//    - open_studio          打开「歸藏设计」MCP App 工作室（注册了 aux_pane 与 global 侧栏入口；仅返回轻量视图参数，目录由前端按需拉取）
//    - guizang_library_add  登记交付作品进共享作品库（~/.dsh/guizang-design/library.json）
//    - guizang_voice        读写共享个人语气档案（show / note / save / collect，collect 合并 Antigravity App + DSH 聊天记录）
// 2. MCP 工具（仅 App 可见，visibility: ["app"]）：
//    - studio_catalog        获取工作室完整目录数据（skills / recipes / voice / columns / examples / works）
//    - studio_remove_work    将作品移出作品库（不删文件）
//    - studio_collect_voice  整理 Antigravity App + DSH 聊天记录为语气学习素材并返回建档提示词
// 3. MCP 资源（text/html;profile=mcp-app）：
//    - ui://guizang-design/studio.html  打包好的单文件工作室界面，配本机 127.0.0.1 预览源的 CSP
import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dataDir, listWorks, removeWork } from '../lib/library.js'
import { nextIssue, nextOfWork, recipesFor, skillsFor, voiceFor } from '../lib/recipes.js'
import { readSkills } from '../lib/skills.js'
import { libraryTool } from '../lib/tools.js'
import { addNote, corpusPath, NO_PROFILE, readProfile, saveProfile, voicePath } from '../lib/voice.js'
import { writeCombinedCorpus } from './history.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILL_DIRS = [join(ROOT, 'skills'), join(ROOT, 'own-skills')]
const STUDIO_URI = 'ui://guizang-design/studio.html'
const SUPPORTED_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
}

function safeFile(dir, rel) {
  if (!dir || rel.split('/').some((p) => p.startsWith('.'))) return null
  let base
  try { base = realpathSync(dir) } catch { return null }
  const file = normalize(join(base, rel))
  if (!file.startsWith(base + sep) || !existsSync(file)) return null
  const real = realpathSync(file)
  return real.startsWith(base + sep) && statSync(real).isFile() ? real : null
}

function serveFile(req, res, file) {
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream'
  res.writeHead(200, {
    'content-type': type,
    'content-length': statSync(file).size,
    'cache-control': 'no-cache',
    'access-control-allow-origin': '*',
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

export async function startPreviewServer() {
  const token = randomBytes(12).toString('hex')
  const prefix = `/${token}`
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405)
      return res.end('method not allowed')
    }
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const pathname = decodeURIComponent(url.pathname)
    if (!pathname.startsWith(prefix + '/')) {
      res.writeHead(404)
      return res.end('not found')
    }
    const rest = pathname.slice(prefix.length)
    let m
    if ((m = rest.match(/^\/examples\/(.+)$/))) {
      const f = safeFile(join(ROOT, 'examples'), m[1])
      return f ? serveFile(req, res, f) : (res.writeHead(404), res.end('not found'))
    }
    if ((m = rest.match(/^\/thumbs\/([\w-]+\.jpg)$/))) {
      const f = safeFile(join(dataDir(), 'thumbs'), m[1])
      return f ? serveFile(req, res, f) : (res.writeHead(404), res.end('not found'))
    }
    if ((m = rest.match(/^\/works\/([\w-]+)\/(.+)$/))) {
      const work = listWorks().find((w) => w.id === m[1])
      const f = work && safeFile(work.root, m[2])
      return f ? serveFile(req, res, f) : (res.writeHead(404), res.end('not found'))
    }
    res.writeHead(404)
    res.end('not found')
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  const origin = `http://127.0.0.1:${port}`
  return {
    server,
    origin,
    baseUrl: `${origin}${prefix}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

function examplesList(lang) {
  for (const file of lang === 'en' ? [join('en', 'manifest.json'), 'manifest.json'] : ['manifest.json']) {
    try { return JSON.parse(readFileSync(join(ROOT, 'examples', file), 'utf8')).examples } catch {}
  }
  return []
}

function voiceInfo() {
  const file = voicePath()
  const shown = file.startsWith(homedir() + sep) ? `~${file.slice(homedir().length)}` : file
  if (!existsSync(file)) return { exists: false, path: shown }
  const text = readFileSync(file, 'utf8')
  return { exists: true, path: shown, updated: (text.match(/^(?:更新：|Updated:\s*)(.+)$/m) || [])[1] || '', text }
}

function columnsList(lang) {
  const by = new Map()
  for (const w of listWorks()) if (w.column) (by.get(w.column) || by.set(w.column, []).get(w.column)).push(w)
  return [...by].map(([name, ws]) => {
    const latest = ws.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
    return {
      name,
      issues: ws.length,
      latest: { id: latest.id, title: latest.title, skill: latest.skill, updatedAt: latest.updatedAt },
      next: nextIssue(name, latest, lang),
    }
  })
}

function voiceHistoryPrompt(r, lang) {
  if (lang === 'en') {
    return `/guizang-voice Learn my voice from my local chat history. The material is ready at ${r.path} (${r.messages} messages from ${r.sessions} sessions, about ${r.chars} characters, longest first). Build the profile by following the skill's steps. If a profile already exists, update it and ask me about anything that contradicts it. Show me the profile when you are done. Write the profile in English.`
  }
  return `/guizang-voice 从我本机的聊天记录学习我的语气。素材已经整理好：${r.path}（共 ${r.sessions} 个会话里的 ${r.messages} 条消息，约 ${r.chars} 字，长消息优先）。按 skill 的步骤建档；已经有档案就更新，新发现和原来矛盾的地方列出来问我。建完把档案给我过目。`
}

export function buildCatalog(lang, previewBaseUrl) {
  const normalizedLang = lang === 'en' ? 'en' : 'zh'
  const installed = new Set(readSkills(SKILL_DIRS).map((s) => s.name))
  const manifest = (() => {
    try { return JSON.parse(readFileSync(join(ROOT, 'skills', 'manifest.json'), 'utf8')).skills } catch { return [] }
  })()
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  return {
    version: pkg.version,
    lang: normalizedLang,
    skills: skillsFor(normalizedLang)
      .filter((s) => installed.has(s.name))
      .map((s) => ({ ...s, source: manifest.find((m) => m.name === s.name) })),
    recipes: recipesFor(normalizedLang),
    voice: { ...voiceInfo(), prompts: { articles: voiceFor(normalizedLang).articles } },
    columns: columnsList(normalizedLang),
    examples: examplesList(normalizedLang).map((e) => ({
      ...e,
      url: `${previewBaseUrl}/examples/${e.entry}`,
      thumb: e.thumb ? `${previewBaseUrl}/examples/${e.thumb}` : null,
      files: (e.files || [e.entry]).map((f) => `${previewBaseUrl}/examples/${f}`),
      next: nextOfWork({ ...e, root: join(ROOT, 'examples'), entry: e.entry }, normalizedLang),
    })),
    works: listWorks().map((w) => ({
      ...w,
      url: `${previewBaseUrl}/works/${w.id}/${w.entry}`,
      thumb: existsSync(join(dataDir(), 'thumbs', `${w.id}.jpg`))
        ? `${previewBaseUrl}/thumbs/${w.id}.jpg?v=${encodeURIComponent(w.updatedAt)}`
        : null,
      files: w.files.map((f) => `${previewBaseUrl}/works/${w.id}/${f}`),
      next: nextOfWork(w, normalizedLang),
    })),
  }
}

const VOICE_INPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['action'],
  properties: {
    action: {
      type: 'string',
      enum: ['show', 'note', 'save', 'collect'],
      description: 'show：读档案；note：在「对话中学到的」里追加一条；save：用 text 整份覆盖档案；collect：整理本机 Antigravity App 与 DeepSeek Harness 聊天记录为学习素材',
    },
    text: {
      type: 'string',
      description: 'note 时是一条观察（写清用户原话和改法）；save 时是整份档案的 Markdown',
    },
  },
}

const TOOL_DEFINITIONS = [
  {
    name: 'open_studio',
    title: '歸藏设计',
    description: '打开「歸藏设计」可视化工作室：浏览已登记的作品库、连载专栏、内容生产工作流、个人语气档案与官方示例，并一键发起创作或「做同款」。',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        view: {
          type: 'string',
          enum: ['home', 'works', 'workflows', 'voice', 'examples'],
          description: '可选：打开后默认定位的视图（默认 home）',
        },
        lang: {
          type: 'string',
          enum: ['zh', 'en'],
          description: '可选：显式指定界面语言；省略时跟随宿主客户端语言，并可在工作室左下角手动切换',
        },
      },
    },
    _meta: {
      ui: { resourceUri: STUDIO_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: '歸藏设计' },
          { type: 'global', title: '歸藏设计' },
        ],
      },
    },
  },
  {
    name: 'guizang_library_add',
    title: '登记作品到歸藏设计作品库',
    description: '把交付的作品登记进歸藏设计的作品库，用户就能在「歸藏设计」工作室里看到它、一键做同风格的下一份。同一个文件重复登记只会更新。',
    inputSchema: libraryTool.parameters,
  },
  {
    name: 'guizang_voice',
    title: '读写个人语气档案',
    description: '读写用户的个人语气档案（本机的一份 Markdown，记录用户自己的写作习惯）。替用户写要署他名字的文字前用 show 读一次；建档和更新的方法见 guizang-voice skill。',
    inputSchema: VOICE_INPUT_SCHEMA,
  },
  {
    name: 'studio_catalog',
    title: 'Fetch studio catalog',
    description: 'Internal UI-only tool for the Guizang Design Studio MCP App. Do NOT call directly from chat or CLI; use open_studio instead.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        lang: { type: 'string', enum: ['zh', 'en'] },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'studio_remove_work',
    title: 'Remove work from library',
    description: 'Internal UI-only tool for the Guizang Design Studio MCP App. Do NOT call directly from chat or CLI unless the user explicitly asks to remove a work ID from the library.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['id'],
      properties: {
        id: { type: 'string' },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'studio_collect_voice',
    title: 'Collect chat history for voice profile',
    description: 'Internal UI-only tool for the Guizang Design Studio MCP App. Do NOT call directly from chat or CLI; use guizang_voice with action "collect" instead.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        lang: { type: 'string', enum: ['zh', 'en'] },
      },
    },
    _meta: { ui: { visibility: ['app'] } },
  },
]

function executeVoiceTool(args) {
  if (!args || typeof args.action !== 'string') throw new Error('缺少 action')
  const allowed = ['show', 'note', 'save', 'collect']
  if (!allowed.includes(args.action)) throw new Error(`action 只能是 ${allowed.join(' / ')}`)
  for (const k of Object.keys(args)) {
    if (k !== 'action' && k !== 'text') throw new Error(`未知参数 ${k}`)
    if (typeof args[k] !== 'string') throw new Error(`${k} 应该是字符串`)
  }
  if (args.action === 'show') return readProfile() ?? NO_PROFILE
  if (!args.text && (args.action === 'note' || args.action === 'save')) throw new Error(`${args.action} 需要 text`)
  if (args.action === 'note') return `已记下（${addNote(args.text)}）`
  if (args.action === 'save') {
    if (!/^# /.test(args.text.trimStart())) throw new Error('档案要以「# 语气档案」这样的一级标题开头')
    return `已保存（${saveProfile(args.text)}）。把档案内容给用户过目。`
  }
  const file = corpusPath()
  const r = writeCombinedCorpus(file)
  if (!r.messages) {
    return `${r.sessions} 个会话里还没有 30 字以上的用户消息（Antigravity ${r.agySessions} 个，DSH ${r.dshSessions} 个）。请用户给几篇自己写过的文章。`
  }
  return `从 ${r.sessions} 个会话（Antigravity ${r.agySessions} 个，DSH ${r.dshSessions} 个）里整理了 ${r.messages} 条消息（约 ${r.chars} 字），素材在 ${file}，读这个文件建档。`
}

function readStudioHtml() {
  const htmlPath = process.env.GUIZANG_STUDIO_APP_HTML || join(ROOT, 'antigravity', 'studio-app.html')
  if (!existsSync(htmlPath)) {
    throw new Error(`Studio app bundle missing at ${htmlPath}. Run: npm run build:antigravity`)
  }
  return readFileSync(htmlPath, 'utf8')
}

export async function createMcpRuntime() {
  const preview = await startPreviewServer()
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

  const studioResourceMeta = () => ({
    ui: {
      prefersBorder: false,
      csp: {
        resourceDomains: [preview.origin, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
        frameDomains: [preview.origin],
      },
    },
  })

  async function callTool(name, args = {}) {
    if (name === 'open_studio') {
      const explicitLang = args.lang === 'en' || args.lang === 'zh' ? args.lang : undefined
      const view = ['home', 'works', 'workflows', 'voice', 'examples'].includes(args.view) ? args.view : 'home'
      const worksCount = listWorks().length
      const hasVoice = Boolean(readProfile())
      const summary = explicitLang === 'en'
        ? `Opened Guizang Design Studio (${worksCount} works, voice profile: ${hasVoice ? 'ready' : 'none'}).`
        : `已打开「歸藏设计」工作室（作品 ${worksCount} 份，语气档案：${hasVoice ? '已建档' : '未建'}）。`
      // 仅返回轻量视图参数，避免把大体积目录、本机路径或会失效的临时预览 URL 写入对话轨迹；
      // 未显式传 lang 时不返回 lang，由前端按宿主语言或用户手动切换拉取最新目录。
      const structuredContent = explicitLang ? { view, lang: explicitLang } : { view }
      return {
        content: [{ type: 'text', text: summary }],
        structuredContent,
      }
    }

    if (name === 'guizang_library_add') {
      const v = await libraryTool.execute(args)
      return {
        content: libraryTool.output.render(args, v),
        structuredContent: v,
      }
    }

    if (name === 'guizang_voice') {
      const out = executeVoiceTool(args)
      return {
        content: [{ type: 'text', text: out }],
        structuredContent: { text: out },
      }
    }

    if (name === 'studio_catalog') {
      const lang = args.lang === 'en' ? 'en' : 'zh'
      const cat = buildCatalog(lang, preview.baseUrl)
      return {
        content: [{ type: 'text', text: JSON.stringify({ works: cat.works.length, lang }) }],
        structuredContent: cat,
      }
    }

    if (name === 'studio_remove_work') {
      const ok = removeWork(String(args.id || ''))
      return {
        content: [{ type: 'text', text: ok ? 'removed' : 'not found' }],
        structuredContent: { ok },
      }
    }

    if (name === 'studio_collect_voice') {
      const lang = args.lang === 'en' ? 'en' : 'zh'
      const file = corpusPath()
      const r = { ...writeCombinedCorpus(file), path: file }
      const prompt = r.messages ? voiceHistoryPrompt(r, lang) : null
      const result = { ok: true, ...r, prompt }
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      }
    }

    throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32602 })
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return null
    const { id, method, params } = msg
    const isNotification = id === undefined || id === null

    const ok = (result) => (isNotification ? null : { jsonrpc: '2.0', id, result })
    const err = (code, message) => (isNotification ? null : { jsonrpc: '2.0', id, error: { code, message } })

    try {
      if (method === 'initialize') {
        const reqVer = params?.protocolVersion
        const protocolVersion = SUPPORTED_VERSIONS.includes(reqVer) ? reqVer : SUPPORTED_VERSIONS[0]
        return ok({
          protocolVersion,
          capabilities: {
            tools: {},
            resources: {},
          },
          serverInfo: {
            name: 'guizang-design-studio',
            version: pkg.version,
          },
        })
      }
      if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
        return null
      }
      if (method === 'ping') {
        return ok({})
      }
      if (method === 'tools/list') {
        return ok({ tools: TOOL_DEFINITIONS })
      }
      if (method === 'tools/call') {
        try {
          const result = await callTool(params?.name, params?.arguments || {})
          return ok(result)
        } catch (e) {
          if (e.code) return err(e.code, e.message)
          return ok({ isError: true, content: [{ type: 'text', text: e.message || String(e) }] })
        }
      }
      if (method === 'resources/list') {
        return ok({
          resources: [
            {
              uri: STUDIO_URI,
              name: 'Guizang Design Studio',
              description: 'Interactive studio UI for works library, workflows, voice profile, and official examples.',
              mimeType: 'text/html;profile=mcp-app',
              _meta: studioResourceMeta(),
            },
          ],
        })
      }
      if (method === 'resources/read') {
        if (params?.uri !== STUDIO_URI) return err(-32002, `Resource not found: ${params?.uri}`)
        return ok({
          contents: [
            {
              uri: STUDIO_URI,
              mimeType: 'text/html;profile=mcp-app',
              text: readStudioHtml(),
              _meta: studioResourceMeta(),
            },
          ],
        })
      }
      return err(-32601, `Method not found: ${method}`)
    } catch (e) {
      return err(-32603, e.message || String(e))
    }
  }

  return {
    preview,
    handleMessage,
    close: preview.close,
  }
}

async function main() {
  const runtime = await createMcpRuntime()
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity })

  const send = (obj) => {
    if (obj) process.stdout.write(JSON.stringify(obj) + '\n')
  }

  rl.on('line', async (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let msg
    try {
      msg = JSON.parse(trimmed)
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
      return
    }
    const resp = await runtime.handleMessage(msg)
    send(resp)
  })

  const shutdown = async () => {
    await runtime.close().catch(() => {})
    process.exit(0)
  }
  rl.on('close', shutdown)
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  main().catch((e) => {
    process.stderr.write(`[guizang-design] fatal: ${e.stack || e.message}\n`)
    process.exit(1)
  })
}
