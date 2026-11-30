import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { zstdCompressSync } from 'node:zlib'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const home = mkdtempSync(join(tmpdir(), 'gz-agy-'))
const agyBrain = join(home, 'agy-brain')
process.env.DSH_HOME = home
process.env.ANTIGRAVITY_BRAIN_DIRS = agyBrain

const { antigravityUserMessages, writeCombinedCorpus } = await import('../antigravity/history.mjs')
const { createMcpRuntime } = await import('../antigravity/mcp-server.mjs')

test('Antigravity 插件清单符合规范、预注册高频工具且与 package.json 版本一致', () => {
  const manifestPath = join(ROOT, '.antigravity-plugin', 'plugin.json')
  assert.ok(existsSync(manifestPath))
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

  assert.match(m.name, /^[a-z0-9]+(-[a-z0-9]+)*$/)
  assert.equal(m.version, pkg.version)
  assert.ok(m.displayName && m.description)
  assert.ok(existsSync(join(ROOT, m.logo)), 'logo 文件必须存在')
  assert.ok(Array.isArray(m.suggestedPrompts) && m.suggestedPrompts.length <= 3)
  assert.deepEqual(m.skills, ['./own-skills'])

  const allowed = new Set([
    '$schema', 'name', 'displayName', 'description', 'version', 'disabled',
    'logo', 'suggestedPrompts', 'skills', 'author', 'homepage', 'repository',
    'license', 'keywords', 'extensions',
  ])
  for (const k of Object.keys(m)) assert.ok(allowed.has(k), `未知顶层字段：${k}`)

  const mcp = JSON.parse(readFileSync(join(ROOT, 'mcp_config.json'), 'utf8'))
  assert.equal(mcp.mcpServers?.studio?.command, 'node')
  assert.deepEqual(mcp.mcpServers.studio.args, ['${PLUGIN_ROOT}/antigravity/mcp-server.mjs'])
  assert.equal(mcp.mcpServers.studio.tools?.guizang_voice?.eager, true)
  assert.equal(mcp.mcpServers.studio.tools?.guizang_library_add?.eager, true)
  assert.ok(existsSync(join(ROOT, 'rules', 'AGENTS.md')))

  const bundle = readFileSync(join(ROOT, 'antigravity', 'studio-app.html'), 'utf8')
  assert.ok(bundle.includes('data-lang="zh"') && bundle.includes('data-lang="en"'), '工作室页面应包含中英文切换按钮')

  // 确认 package.json 的 DSH files 白名单和依赖未被污染
  assert.ok(!pkg.files.includes('.antigravity-plugin'))
  assert.ok(!pkg.files.includes('antigravity'))
  assert.ok(!pkg.dependencies['@modelcontextprotocol/ext-apps'])
  assert.ok(!pkg.dependencies.esbuild)
})

test('联合语料收集：同时读取 Antigravity transcript 和 DSH 会话，空会话不计入会话数，排除系统/子代理消息', () => {
  // 1. 构造一个有用户消息的 Antigravity 会话 + 一个只有子代理消息的空会话
  const convLogs = join(agyBrain, 'conv-12345678', '.system_generated', 'logs')
  mkdirSync(convLogs, { recursive: true })
  const agyLong = '在写产品复盘时，我习惯先把核心结论摆在第一段，再补一个具体案例。'.repeat(2)
  const agyLines = [
    JSON.stringify({
      type: 'USER_INPUT',
      source: 'USER_EXPLICIT',
      created_at: '2026-11-29T08:00:00Z',
      content: `<USER_REQUEST>\n/guizang-page-skill ${agyLong}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>ignored</ADDITIONAL_METADATA>`,
    }),
    JSON.stringify({
      type: 'USER_INPUT',
      source: 'SUBAGENT',
      created_at: '2026-11-29T08:01:00Z',
      content: '<USER_REQUEST>\n这是一条子代理的系统消息，不应该被当成用户本人的写作样本。'.repeat(2) + '\n</USER_REQUEST>',
    }),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      created_at: '2026-11-29T08:02:00Z',
      content: '模型输出',
    }),
  ].join('\n') + '\n'
  writeFileSync(join(convLogs, 'transcript.jsonl'), agyLines)

  const emptyConvLogs = join(agyBrain, 'conv-empty000', '.system_generated', 'logs')
  mkdirSync(emptyConvLogs, { recursive: true })
  writeFileSync(join(emptyConvLogs, 'transcript.jsonl'), JSON.stringify({
    type: 'USER_INPUT',
    source: 'SUBAGENT',
    created_at: '2026-11-29T09:00:00Z',
    content: '<USER_REQUEST>\n仅子代理消息\n</USER_REQUEST>',
  }) + '\n')

  const agy = antigravityUserMessages()
  assert.equal(agy.sessions, 1, '不包含用户消息的会话不应计入 sessions')
  assert.equal(agy.messages.length, 1)
  assert.equal(agy.messages[0].text, agyLong)

  // 2. 构造一条 DSH 会话记录
  const dshDir = join(home, 'sessions', '--ws--', 'session-dsh1')
  mkdirSync(dshDir, { recursive: true })
  const dshLong = '做排版的时候尽量克制，留白比堆装饰重要得多，标题要短、信息层级要清楚。'.repeat(2)
  const ev = (o) => JSON.stringify(o) + '\n'
  const buf = Buffer.concat([
    ev({ type: 'session', version: 4, id: 'session-dsh1' }),
    ev({ type: 'session/title', seq: 1, time: 1, data: { title: 'DSH 测试' } }),
    ev({ type: 'user/message', seq: 2, time: Date.parse('2026-11-28T08:00:00Z'), data: { source: { kind: 'user' }, content: [{ type: 'text', text: dshLong }] } }),
  ].map((s) => zstdCompressSync(Buffer.from(s))))
  writeFileSync(join(dshDir, 'session.v4.jsonl.zstd'), buf)

  const outFile = join(home, 'combined-corpus.md')
  const r = writeCombinedCorpus(outFile)
  assert.equal(r.agySessions, 1)
  assert.equal(r.dshSessions, 1)
  assert.equal(r.sessions, 2)
  assert.equal(r.messages, 2)
  const md = readFileSync(outFile, 'utf8')
  assert.ok(md.includes('Antigravity'))
  assert.ok(md.includes('DeepSeek Harness'))
  assert.ok(md.includes(agyLong))
  assert.ok(md.includes(dshLong))
  assert.ok(!md.includes('子代理的系统消息'))
})

test('MCP Server 运行时：open_studio 仅返回轻量状态不覆盖宿主语言，目录走 studio_catalog 且预览服务正常', async () => {
  const runtime = await createMcpRuntime()
  try {
    // 1. initialize
    const init = await runtime.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
    assert.equal(init.result.protocolVersion, '2025-06-18')
    assert.ok(init.result.capabilities.tools)
    assert.ok(init.result.capabilities.resources)

    // 2. tools/list 检查 MCP App entrypoints、app-only visibility 与死工具已移除
    const list = await runtime.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    const tools = list.result.tools
    assert.equal(tools.find((t) => t.name === 'studio_create_conversation'), undefined)
    const openStudio = tools.find((t) => t.name === 'open_studio')
    assert.equal(openStudio._meta.ui.resourceUri, 'ui://guizang-design/studio.html')
    assert.deepEqual(openStudio._meta['com.google.antigravity/ui'].entrypoints.map((e) => e.type), ['aux_pane', 'global'])
    for (const appOnlyName of ['studio_catalog', 'studio_remove_work', 'studio_collect_voice']) {
      const tool = tools.find((t) => t.name === appOnlyName)
      assert.deepEqual(tool._meta.ui.visibility, ['app'])
      assert.match(tool.description, /Do NOT call directly/)
    }

    // 3. resources/read 检查 MIME 与 CSP
    const res = await runtime.handleMessage({ jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'ui://guizang-design/studio.html' } })
    const item = res.result.contents[0]
    assert.equal(item.mimeType, 'text/html;profile=mcp-app')
    assert.ok(item.text.includes('<!doctype html>'))
    assert.ok(item._meta.ui.csp.resourceDomains.includes(runtime.preview.origin))
    assert.ok(item._meta.ui.csp.frameDomains.includes(runtime.preview.origin))

    // 4. open_studio({}) 不返回 lang 和 catalog；显式传参时才返回 lang
    const studioDefault = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'open_studio', arguments: {} },
    })
    assert.deepEqual(studioDefault.result.structuredContent, { view: 'home' })

    const studioEn = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'open_studio', arguments: { view: 'works', lang: 'en' } },
    })
    assert.deepEqual(studioEn.result.structuredContent, { view: 'works', lang: 'en' })

    // 5. 登记作品 -> 通过 studio_catalog 和本机预览 HTTP 访问 -> 移除作品
    const workDir = join(home, 'mcp-work')
    mkdirSync(workDir, { recursive: true })
    writeFileSync(join(workDir, 'index.html'), '<h1>MCP Preview</h1>')
    const added = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'guizang_library_add', arguments: { path: join(workDir, 'index.html'), skill: 'guizang-page-skill', title: '测试网页' } },
    })
    assert.ok(!added.result.isError)
    const workId = added.result.structuredContent.id

    const catEn = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'studio_catalog', arguments: { lang: 'en' } },
    })
    assert.equal(catEn.result.structuredContent.lang, 'en')
    assert.equal(catEn.result.structuredContent.canCreateConversation, undefined)
    const work = catEn.result.structuredContent.works.find((w) => w.id === workId)
    assert.ok(work)
    const previewRes = await fetch(work.url)
    assert.equal(previewRes.status, 200)
    assert.equal(await previewRes.text(), '<h1>MCP Preview</h1>')

    // 确认未带 token 的路径被拒绝
    const badRes = await fetch(`${runtime.preview.origin}/works/${workId}/index.html`)
    assert.equal(badRes.status, 404)

    const removed = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'studio_remove_work', arguments: { id: workId } },
    })
    assert.equal(removed.result.structuredContent.ok, true)

    // 6. 语气档案 collect / save / show
    const collected = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'studio_collect_voice', arguments: { lang: 'zh' } },
    })
    assert.equal(collected.result.structuredContent.ok, true)
    assert.equal(collected.result.structuredContent.messages, 2)
    assert.match(collected.result.structuredContent.prompt, /^\/guizang-voice /)

    const saved = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: { name: 'guizang_voice', arguments: { action: 'save', text: '# 语气档案\n更新：2026-11-30\n\n## 节奏与结构\n- 先结论后案例' } },
    })
    assert.ok(!saved.result.isError)
    const shown = await runtime.handleMessage({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'guizang_voice', arguments: { action: 'show' } },
    })
    assert.match(shown.result.content[0].text, /先结论后案例/)
  } finally {
    await runtime.close()
  }
})

test('MCP Server stdio 进程端到端握手正常', async () => {
  const child = spawn('node', [join(ROOT, 'antigravity', 'mcp-server.mjs')], {
    env: { ...process.env, DSH_HOME: home, ANTIGRAVITY_BRAIN_DIRS: agyBrain },
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  try {
    const reply = await new Promise((resolve, reject) => {
      let buf = ''
      const timer = setTimeout(() => reject(new Error('stdio timeout')), 5000)
      child.stdout.on('data', (chunk) => {
        buf += chunk.toString('utf8')
        const idx = buf.indexOf('\n')
        if (idx !== -1) {
          clearTimeout(timer)
          resolve(JSON.parse(buf.slice(0, idx)))
        }
      })
      child.on('error', reject)
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 42, method: 'initialize', params: { protocolVersion: '2025-06-18' } }) + '\n')
    })
    assert.equal(reply.id, 42)
    assert.equal(reply.result.serverInfo.name, 'guizang-design-studio')
  } finally {
    child.kill('SIGTERM')
  }
})
