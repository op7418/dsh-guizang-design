// 歸藏设计 · Antigravity MCP App 前端入口
// 使用 @modelcontextprotocol/ext-apps SDK 与 Antigravity 宿主通信，复用 gallery/ 的瑞士风设计系统、文案和动效。
import { App, applyDocumentTheme } from '@modelcontextprotocol/ext-apps'

/* global __APP_VERSION__ */
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0'
const $ = (s, el = document) => el.querySelector(s)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// 在 gallery/i18n.js 基础上补充 Antigravity MCP App 专用文案（覆盖少量 DSH 特定措辞）
const AGY_STR = {
  zh: {
    'home.eyebrow': '歸藏设计 · Antigravity',
    'voice.desc': '读你在 Antigravity App（以及本机 DeepSeek Harness，如有）里发过的消息，学出你自己的写作习惯：常用的词、不用的词、句子长短、标点和称呼。去 AI 味时保留你本来的说法；写文案、讲稿、卡片标题时照着你的语气写。只存在这台电脑上。',
    'voice.learn': '从我的本地对话学习',
    'voice.how1': '点「从我的本地对话学习」：插件整理你本机 Antigravity App（及 DSH）会话里发过的消息，生成建档草稿。',
    'voice.collected': '已整理 {0} 条消息，草稿已就绪',
    'viewer.openExternal': '在浏览器打开',
    'work.removeConfirmInline': '确认移出？',
    'composer.eyebrow': '创作草稿',
    'composer.title': '补上内容，直接开始',
    'composer.hintSend': '可以直接编辑下面的提示词，再发送到对话或复制使用（⌘/Ctrl + Enter 发送）。',
    'composer.hintCopy': '当前为全页视图，不绑定特定对话；编辑完点下方按钮复制草稿，粘贴到任意对话即可（⌘/Ctrl + Enter 复制）。',
    'composer.sendCurrent': '发送到当前对话',
    'composer.sendNew': '在新对话中开始',
    'composer.attach': '附到下条消息',
    'composer.copy': '复制草稿',
    'composer.sentCurrent': '已发送到当前对话',
    'composer.sentNew': '已在新对话中发起任务',
    'composer.attached': '已作为上下文附加到下条消息',
    'composer.sendFailed': '发送失败：{0}',
    'composer.empty': '草稿内容不能为空',
    'composer.refresh': '刷新',
    'lang.label': '切换语言',
  },
  en: {
    'home.eyebrow': 'Guizang Design · Antigravity',
    'voice.desc': 'Reads what you have sent in Antigravity App (and local DeepSeek Harness sessions, if any) to learn how you write: preferred words, sentence rhythm, punctuation, and tone. Stored only on this computer.',
    'voice.learn': 'Learn from my local chats',
    'voice.how1': 'Click "Learn from my local chats": the plugin gathers your local Antigravity App (and DSH) messages and prepares a draft.',
    'voice.collected': 'Gathered {0} messages; draft is ready',
    'viewer.openExternal': 'Open in browser',
    'work.removeConfirmInline': 'Remove?',
    'composer.eyebrow': 'Draft prompt',
    'composer.title': 'Add your material and go',
    'composer.hintSend': 'Edit the prompt below, then send it to chat or copy it (Cmd/Ctrl + Enter to send).',
    'composer.hintCopy': 'Full-page views are not bound to a conversation; edit and copy this draft, then paste it into any chat (Cmd/Ctrl + Enter to copy).',
    'composer.sendCurrent': 'Send to this chat',
    'composer.sendNew': 'Start new chat',
    'composer.attach': 'Attach to next message',
    'composer.copy': 'Copy draft',
    'composer.sentCurrent': 'Sent to current chat',
    'composer.sentNew': 'Started a new conversation',
    'composer.attached': 'Attached as context for your next message',
    'composer.sendFailed': 'Could not send: {0}',
    'composer.empty': 'Draft cannot be empty',
    'composer.refresh': 'Refresh',
    'lang.label': 'Switch language',
  },
}

const i18n = window.GZ_I18N
const t = (key, ...args) => {
  const override = AGY_STR[i18n.lang]?.[key]
  if (override !== undefined) return override.replace(/\{(\d)\}/g, (_, i) => args[+i])
  return i18n.t(key, ...args)
}

const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>',
  works: '<path d="M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17"/><path d="M15.5 9.5h.01"/>',
  flow: '<path d="M6 4v6a4 4 0 0 0 4 4h8M14 10l4 4-4 4"/>',
  voice: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
  book: '<path d="M4 5.5C7 4.5 9.5 4.5 12 6.5c2.5-2 5-2 8-1V19c-3-1-5.5-1-8 1-2.5-2-5-2-8-1zM12 6.5V20"/>',
  arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  search: '<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20"/>',
  external: '<path d="M14 5h5v5M10 14 19 5M19 13v6H5V5h6"/>',
  // Lucide refresh-cw (MIT)
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
}
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`

const META = {
  'guizang-ppt-skill': { key: 'skill.ppt', theme: 'ikb', dot: '#002FA7' },
  'guizang-social-card-skill': { key: 'skill.card', theme: 'safety-orange', dot: '#FF6B35' },
  'guizang-page-skill': { key: 'skill.page', theme: 'lemon-green', dot: '#C5E803' },
  'humanizer-zh': { key: 'skill.humanizer', theme: 'lemon', dot: '#FFD500' },
  'guizang-voice': { key: 'skill.voice', theme: 'ikb', dot: '#737373' },
}
const meta = (n) => (META[n] ? { ...META[n], short: t(META[n].key) } : { short: n || t('skill.other'), dot: '#a3a3a3' })
const skillTag = (n) => `<span><i class="dot" style="--dot:${meta(n).dot}"></i>${esc(meta(n).short)}</span>`
const date = (iso) => (iso ? new Date(iso).toLocaleDateString(i18n.lang === 'en' ? 'en-US' : 'zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).replaceAll('/', '.') : '')

let data = null
let currentView = 'home'
let explicitLang = null
let connected = false
let pendingRemoveId = null
let pendingRemoveTimer = null
let activeViewerWork = null
let hostCaps = {}
const state = { q: '', skill: 'all', exSkill: 'all' }

const app = new App({ name: 'Guizang Design', version: APP_VERSION }, {})

function toast(text) {
  const el = $('#toast')
  el.textContent = text
  el.classList.add('show')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => el.classList.remove('show'), 2600)
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {}
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch {}
  ta.remove()
  return ok
}

function applyTheme(theme) {
  if (!theme) return
  const dark = theme === 'dark'
  document.documentElement.dataset.scheme = dark ? 'dark' : 'light'
  try { applyDocumentTheme(theme) } catch {}
}

function applyLocale(locale) {
  if (!locale) return false
  const changed = i18n.set(locale)
  updateStaticText()
  return changed
}

function updateStaticText() {
  i18n.apply()
  const sub = $('.brand-sub')
  if (sub) sub.textContent = 'guizang-design'
  const extBtn = $('[data-viewer="external"]')
  if (extBtn) {
    extBtn.title = t('viewer.openExternal')
    extBtn.setAttribute('aria-label', t('viewer.openExternal'))
  }
  const langGroup = $('.lang-switch')
  if (langGroup) langGroup.setAttribute('aria-label', t('lang.label'))
  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === i18n.lang))
  })
  const refreshBtn = $('[data-refresh]')
  if (refreshBtn) {
    refreshBtn.title = t('composer.refresh')
    refreshBtn.setAttribute('aria-label', t('composer.refresh'))
  }
}

// ---------- 草稿弹窗（适配 aux_pane 与 global 两种视图） ----------
const composer = $('#composer')
const composerInput = $('#composer-input')
const composerTitle = $('#composer-title')
const composerActions = $('#composer-actions')

function openComposer(prompt, title) {
  composerTitle.textContent = title || t('composer.title')
  $('#composer-eyebrow').textContent = t('composer.eyebrow')
  $('#composer-hint').textContent = hostCaps?.message ? t('composer.hintSend') : t('composer.hintCopy')
  composerInput.value = prompt
  const buttons = []
  if (hostCaps?.message) {
    buttons.push(`<button class="btn" data-compose="send-current">${esc(t('composer.sendCurrent'))}</button>`)
    buttons.push(`<button class="btn ghost" data-compose="send-new">${esc(t('composer.sendNew'))}</button>`)
  }
  if (hostCaps?.updateModelContext) {
    buttons.push(`<button class="btn ghost" data-compose="attach">${esc(t('composer.attach'))}</button>`)
  }
  buttons.push(`<button class="btn ${buttons.length ? 'ghost' : ''}" data-compose="copy">${esc(t('composer.copy'))}</button>`)
  composerActions.innerHTML = buttons.join('')
  composer.hidden = false
  composerInput.focus()
  composerInput.setSelectionRange(composerInput.value.length, composerInput.value.length)
}

function closeComposer() {
  composer.hidden = true
}

async function submitComposer(action) {
  const text = composerInput.value.trim()
  if (!text) return toast(t('composer.empty'))
  if (action === 'copy') {
    const ok = await copyText(text)
    toast(t(ok ? 'draft.copied' : 'draft.copyFailed'))
    if (ok) closeComposer()
    return
  }
  try {
    if (action === 'send-current') {
      const res = await app.sendMessage({ role: 'user', content: [{ type: 'text', text }] })
      if (res?.isError) throw new Error('host rejected message')
      toast(t('composer.sentCurrent'))
      closeComposer()
    } else if (action === 'send-new') {
      const res = await app.sendMessage({
        role: 'user',
        content: [{ type: 'text', text }],
        _meta: { 'com.google.antigravity/message': { target: 'new' } },
      })
      if (res?.isError) throw new Error('host rejected new conversation message')
      toast(t('composer.sentNew'))
      closeComposer()
    } else if (action === 'attach') {
      const res = await app.updateModelContext({ content: [{ type: 'text', text }] })
      if (res?.isError) throw new Error('host rejected context update')
      toast(t('composer.attached'))
      closeComposer()
    }
  } catch (err) {
    toast(t('composer.sendFailed', err?.message || String(err)))
  }
}

// ---------- 组件渲染 ----------
const head = (eyebrow, title, desc) => `<header class="head"><span class="eyebrow">${esc(eyebrow)}</span><h1>${esc(title)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</header>`
const secHead = (num, title, more) => `<div class="sec-head"><span class="num">${num}</span><h2>${esc(title)}</h2>${more ? `<a class="more" href="#/${more}" data-nav="${more}">${t('more')}${icon('right')}</a>` : ''}</div>`

function thumb(w) {
  if (w.missing) return `<div class="thumb missing">${t('work.missing')}</div>`
  if (w.thumb) return `<div class="thumb"><img src="${esc(w.thumb)}" alt="" loading="lazy"></div>`
  if (w.kind === 'image') {
    const imgs = (w.files?.length ? w.files : [w.url]).slice(0, 3)
    return `<div class="thumb stack">${imgs.map((f) => `<img src="${esc(f)}" alt="" loading="lazy">`).join('')}</div>`
  }
  return `<div class="thumb" data-live="${esc(w.url)}"></div>`
}

function workCard(w) {
  const kicker = [skillTag(w.skill), w.files?.length > 1 ? `<span>${t('work.count', w.files.length)}</span>` : '', w.column ? `<span>${esc(w.column)}</span>` : ''].filter(Boolean).join('<span class="sep">·</span>')
  const confirming = pendingRemoveId === w.id
  const removeBtn = confirming
    ? `<button class="btn danger" data-remove="${esc(w.id)}">${esc(t('work.removeConfirmInline'))}</button>`
    : `<button class="ibtn" data-remove="${esc(w.id)}" title="${esc(t('work.remove'))}" aria-label="${esc(t('work.removeLabel'))}">${icon('trash')}</button>`
  return `<article class="work">
    ${w.missing ? `<div class="work-open">${thumb(w)}</div>` : `<a class="work-open" href="${esc(w.url)}" data-open="${esc(w.id)}" title="${esc(t('work.open'))}">${thumb(w)}</a>`}
    <div class="work-body">
      <div class="work-kicker mono">${kicker}</div>
      <div class="work-title">${esc(w.title)}</div>
      ${w.theme ? `<div class="work-tags">${esc(t('work.theme', w.theme))}</div>` : ''}
    </div>
    <div class="work-foot">
      <span class="date">${date(w.updatedAt)}</span>
      <button class="btn" data-next="${esc(w.id)}" title="${esc(t('work.nextTip'))}">${t('work.next')}</button>
      ${removeBtn}
    </div>
  </article>`
}

function flowCard(r, i) {
  return `<article class="flow">
    <span class="mono">${t('flow.kicker', String(i + 1).padStart(2, '0'))}</span>
    <h3>${esc(r.title)}</h3>
    <div class="steps">${r.steps.map(skillTag).join('<span class="arrow">→</span>')}</div>
    <button class="btn" data-recipe="${esc(r.id)}">${t('flow.use')}</button>
  </article>`
}

function exampleTable(list) {
  return `<div class="table">
    ${list.map((w) => `<div class="row">
      <div><div class="r-title">${esc(w.title)}<span class="r-skill">${skillTag(w.skill)}</span></div><div class="r-sub">${esc(w.summary || '')}</div></div>
      <div class="r-act"><a class="btn ghost" href="${esc(w.url)}" data-open="${esc(w.id)}">${t('open')}</a><button class="btn" data-next="${esc(w.id)}">${t('work.next')}</button></div>
    </div>`).join('')}
  </div>`
}

const emptyWorks = () => `<div class="empty">${t('works.empty')}</div>`

function md(text) {
  const out = []
  let list = false
  for (const line of text.split('\n')) {
    const l = line.trim()
    if (/^- /.test(l)) { if (!list) { out.push('<ul>'); list = true } out.push(`<li>${esc(l.slice(2))}</li>`); continue }
    if (list) { out.push('</ul>'); list = false }
    if (/^# /.test(l)) out.push(`<p class="profile-title">${esc(l.slice(2))}</p>`)
    else if (/^#{2,} /.test(l)) out.push(`<h4>${esc(l.replace(/^#+ /, ''))}</h4>`)
    else if (l && !/^```/.test(l)) out.push(`<p>${esc(l)}</p>`)
  }
  if (list) out.push('</ul>')
  return out.join('')
}

function voicePanel(full) {
  const v = data.voice
  const side = `<div class="panel">
    <span class="mono">${t('voice.status')}</span>
    <div class="state ${v.exists ? 'ok' : ''}"><i></i>${t(v.exists ? 'voice.exists' : 'voice.none')}</div>
    ${v.exists && v.updated ? `<p>${esc(v.updated)}</p>` : ''}
    <div class="actions">
      <button class="btn" data-voice-history>${t(v.exists ? 'voice.relearn' : 'voice.learn')}</button>
      <button class="btn ghost" data-voice="articles">${t('voice.articles')}</button>
    </div>
    <div class="path">${esc(v.path)}</div>
  </div>`
  const main = v.exists
    ? `<div class="panel profile">${md(full ? v.text : v.text.split('\n').slice(0, 14).join('\n'))}</div>`
    : `<div class="panel"><span class="mono">${t('voice.howKicker')}</span><h3>${t('voice.howTitle')}</h3><ol>
        <li>${t('voice.how1')}</li>
        <li>${t('voice.how2')}</li>
        <li>${t('voice.how3')}</li></ol></div>`
  return `<div class="voice">${main}${side}</div>`
}

function pills(key, list) {
  const skills = [...new Set(list.map((w) => w.skill).filter(Boolean))]
  const n = (s) => (s === 'all' ? list.length : list.filter((w) => w.skill === s).length)
  return `<div class="pills">${['all', ...skills].map((s) => `<button class="pill" data-seg="${key}" data-skill="${s}" aria-pressed="${state[key] === s}">${s === 'all' ? t('pills.all') : esc(meta(s).short)} (${n(s)})</button>`).join('')}</div>`
}

const VIEWS = {
  home() {
    const { skills, works, recipes, examples, columns, voice } = data
    return `${head(t('home.eyebrow'), t('home.title'), t('home.desc'))}
      <div class="stats">
        <div class="stat"><span class="mono">${t('stat.works')}</span><div class="val">${works.length}</div><div class="sub">${t('stat.worksSub')}</div></div>
        <div class="stat"><span class="mono">${t('stat.columns')}</span><div class="val">${columns.length}</div><div class="sub">${t('stat.columnsSub', columns.reduce((n, c) => n + c.issues, 0))}</div></div>
        <div class="stat"><span class="mono">${t('stat.flows')}</span><div class="val">${recipes.length}</div><div class="sub">${t('stat.flowsSub')}</div></div>
        <div class="stat"><span class="mono">${t('stat.voice')}</span><div class="val">${t(voice.exists ? 'stat.voiceYes' : 'stat.voiceNo')}</div><div class="sub">${voice.exists ? esc(voice.updated || '') : t('stat.voiceSub')}</div></div>
      </div>
      <section>${secHead('01', t('sec.start'))}
        <div class="banners">${skills.map((s) => `
          <button class="banner" data-starter="${esc(s.name)}" data-theme="${meta(s.name).theme}">
            <span class="b-text"><span class="b-title">${esc(s.title)}</span><span class="b-desc">${esc(s.blurb)}</span><span class="b-cmd">/${esc(s.name)}</span></span>
            <span class="b-art"><canvas aria-hidden="true"></canvas><span class="b-go">${icon('arrow')}</span></span>
          </button>`).join('')}</div>
      </section>
      <section class="sec">${secHead('02', t('sec.recent'), works.length > 6 ? 'works' : null)}
        ${works.length ? `<div class="grid">${works.slice(0, 6).map(workCard).join('')}</div>` : emptyWorks()}
      </section>
      <section class="sec">${secHead('03', t('sec.flows'), 'workflows')}<div class="flows">${recipes.slice(0, 3).map(flowCard).join('')}</div></section>
      <section class="sec">${secHead('04', t('sec.voice'), 'voice')}${voicePanel(false)}</section>
      <section class="sec">${secHead('05', t('sec.examples'), 'examples')}${exampleTable(examples.slice(0, 4))}</section>`
  },
  works() {
    const { works, columns } = data
    const shown = works.filter((w) => (state.skill === 'all' || w.skill === state.skill) && (!state.q || `${w.title} ${w.column} ${w.theme}`.toLowerCase().includes(state.q.toLowerCase())))
    return `${head(t('works.eyebrow'), t('works.title'), t('works.desc'))}
      ${columns.length ? `${secHead(t('works.sec'), t('works.series'))}<div class="columns">${columns.map((c) => `
        <div class="column"><div class="c-body"><span class="mono">${t('works.issues', c.issues, date(c.latest.updatedAt))}</span><div class="c-name">${esc(c.name)}</div><div class="c-meta">${esc(t('works.latest', c.latest.title))}</div></div>
        <button class="btn" data-column="${esc(c.name)}">${t('works.newIssue')}</button></div>`).join('')}</div>` : ''}
      <div class="toolbar"><label class="search">${icon('search')}<input id="q" type="search" placeholder="${esc(t('works.search'))}" value="${esc(state.q)}"></label>${pills('skill', works)}</div>
      ${works.length ? (shown.length ? `<div class="grid">${shown.map(workCard).join('')}</div>` : `<div class="empty">${t('works.noMatch')}</div>`) : emptyWorks()}`
  },
  workflows() {
    return `${head(t('flows.title'), t('flows.title'))}<div class="flows">${data.recipes.map(flowCard).join('')}</div>`
  },
  voice() {
    return `${head(t('voice.title'), t('voice.title'), t('voice.desc'))}${voicePanel(true)}`
  },
  examples() {
    const shown = data.examples.filter((w) => state.exSkill === 'all' || w.skill === state.exSkill)
    return `${head(t('examples.title'), t('examples.title'), t('examples.desc'))}
      <div class="toolbar">${pills('exSkill', data.examples)}</div>${exampleTable(shown)}`
  },
}

function render() {
  if (!data) return
  const view = VIEWS[currentView] ? currentView : 'home'
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.view === view))
  document.querySelectorAll('[data-count="works"]').forEach((el) => (el.textContent = data.works.length || ''))
  $('#rail-meta').innerHTML = `<div class="v-head">${esc(t('rail.plugin', data.version || APP_VERSION))}</div>${data.skills.map((s) => `<div class="v-row" title="${esc(s.name)}"><span>${esc(meta(s.name).short)}</span><span>${esc(s.source?.commit?.slice(0, 7) || '—')}</span></div>`).join('')}`
  updateStaticText()
  const keepFocus = document.activeElement?.id === 'q'
  $('#app').innerHTML = VIEWS[view]()
  if (keepFocus) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length) }
  mountLive()
  mountBlobs()
}

// ---------- 实时缩略图 ----------
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue
    io.unobserve(e.target)
    const f = document.createElement('iframe')
    f.src = e.target.dataset.live
    f.tabIndex = -1
    f.setAttribute('aria-hidden', 'true')
    f.style.transform = `scale(${e.target.clientWidth / 1440})`
    e.target.appendChild(f)
  }
}, { rootMargin: '200px' })
function mountLive() { document.querySelectorAll('.thumb[data-live]').forEach((b) => io.observe(b)) }

// ---------- 横幅 ASCII 水球动画 ----------
const GLYPHS = ' .·:-=+*#'
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
function blobArt(banner, seed) {
  const art = $('.b-art', banner), canvas = $('canvas', art), ctx = canvas.getContext('2d')
  const cell = 8
  const rnd = (i) => { const x = Math.sin(seed * 97.13 + i * 12.9898) * 43758.5453; return x - Math.floor(x) }
  const blobs = Array.from({ length: 5 }, (_, i) => ({
    bx: 0.25 + rnd(i) * 0.5, by: 0.3 + rnd(i + 9) * 0.45,
    ax: 0.12 + rnd(i + 3) * 0.14, ay: 0.12 + rnd(i + 5) * 0.16,
    sp: 0.35 + rnd(i + 7) * 0.45, ph: rnd(i + 11) * 6.28, r: 0.1 + rnd(i + 13) * 0.07,
  }))
  let tVal = 4 + seed * 2.3, speed = 0, target = 0, raf = 0, last = 0, w = 0, h = 0, dpr = 1, rgb = [255, 255, 255]
  function size() {
    const r = art.getBoundingClientRect()
    dpr = Math.min(devicePixelRatio || 1, 2)
    w = Math.round(r.width); h = Math.round(r.height)
    canvas.width = w * dpr; canvas.height = h * dpr
    const m = (getComputedStyle(banner).getPropertyValue('--accent-on').trim() || '#ffffff').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i)
    rgb = m ? [m[1], m[2], m[3]].map((x) => parseInt(x, 16)) : [255, 255, 255]
  }
  const S = () => Math.min(w, h * 1.6)
  const pos = (b) => [w * (b.bx + b.ax * Math.sin(tVal * b.sp + b.ph)), h * (b.by + b.ay * Math.cos(tVal * b.sp * 0.8 + b.ph * 1.3)), (b.r * S()) ** 2]
  const field = (x, y, P) => { let f = 0; for (const [bx, by, r2] of P) { const dx = x - bx, dy = y - by; f += r2 / (dx * dx + dy * dy + 1) } return f }
  function draw() {
    if (!w || !h) return
    const P = blobs.map(pos)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.font = '500 8px "JetBrains Mono", ui-monospace, monospace'
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'
    for (let y = cell / 2; y < h; y += cell) for (let x = cell / 2; x < w; x += cell) {
      const f = field(x, y, P)
      if (f < 0.6) continue
      const v = Math.min(1, (f - 0.6) / 2.6)
      ctx.fillStyle = `rgba(${rgb.join(',')},${(0.35 + v * 0.6).toFixed(3)})`
      ctx.fillText(GLYPHS[1 + Math.min(GLYPHS.length - 2, Math.floor(Math.sqrt(v) * (GLYPHS.length - 1)))], x, y)
    }
  }
  function loop(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
    last = now
    speed += (target - speed) * Math.min(1, dt * 4)
    tVal += dt * speed
    draw()
    if (target > 0 || speed > 0.01) raf = requestAnimationFrame(loop)
    else { raf = 0; last = 0 }
  }
  const go = (on) => { if (reduceMotion) return; target = on ? 1 : 0; if (!raf) { last = 0; raf = requestAnimationFrame(loop) } }
  banner.addEventListener('mouseenter', () => go(true))
  banner.addEventListener('mouseleave', () => go(false))
  banner.addEventListener('focus', () => go(true))
  banner.addEventListener('blur', () => go(false))
  new ResizeObserver(() => { size(); draw() }).observe(art)
  document.fonts?.ready?.then(draw)
}
function mountBlobs() { document.querySelectorAll('.banner').forEach((b, i) => blobArt(b, i + 1)) }

// ---------- 作品查看层 ----------
const viewer = $('#viewer')
function openViewer(w) {
  if (!w) return
  activeViewerWork = w
  viewer.querySelector('.viewer-title').textContent = w.title
  const extBtn = viewer.querySelector('[data-viewer="external"]')
  if (extBtn) extBtn.hidden = !hostCaps?.openLinks
  const body = viewer.querySelector('.viewer-body')
  body.className = `viewer-body ${w.kind === 'image' ? 'images' : 'page'}`
  body.innerHTML = w.kind === 'image'
    ? (w.files?.length ? w.files : [w.url]).map((f) => `<img src="${esc(f)}" alt="">`).join('')
    : `<iframe src="${esc(w.url)}" title="${esc(w.title)}" allow="fullscreen"></iframe>`
  viewer.hidden = false
  const frame = body.querySelector('iframe')
  if (frame) frame.addEventListener('load', () => frame.focus(), { once: true })
  else viewer.querySelector('[data-viewer="close"]').focus()
}
function closeViewer() {
  if (document.fullscreenElement) document.exitFullscreen()
  viewer.hidden = true
  activeViewerWork = null
  viewer.querySelector('.viewer-body').innerHTML = ''
}
viewer.querySelector('[data-viewer="full"]').hidden = !document.fullscreenEnabled

// ---------- 服务器数据刷新 ----------
async function refreshCatalog() {
  const res = await app.callServerTool({ name: 'studio_catalog', arguments: { lang: i18n.lang } })
  if (res?.structuredContent) {
    data = res.structuredContent
    render()
  }
}

// ---------- 事件绑定 ----------
document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)))
updateStaticText()

document.addEventListener('click', async (e) => {
  const nav = e.target.closest('a[data-view], a[data-nav], .brand')
  if (nav) {
    e.preventDefault()
    currentView = nav.dataset.view || nav.dataset.nav || 'home'
    render()
    scrollTo(0, 0)
    return
  }
  const a = e.target.closest('a[data-open]')
  if (a && data) {
    e.preventDefault()
    openViewer([...data.works, ...data.examples].find((w) => w.id === a.dataset.open))
    return
  }
  const b = e.target.closest('button')
  if (!b) return
  if (b.dataset.lang) {
    explicitLang = b.dataset.lang
    if (applyLocale(b.dataset.lang) && connected) await refreshCatalog().catch(() => {})
    return
  }
  if (b.dataset.viewer === 'close') return closeViewer()
  if (b.dataset.viewer === 'full') return viewer.requestFullscreen().catch(() => toast(t('viewer.noFull')))
  if (b.dataset.viewer === 'external' && activeViewerWork?.url) {
    return app.openLink({ url: activeViewerWork.url }).catch(() => {})
  }
  if (b.dataset.composer === 'close') return closeComposer()
  if (b.dataset.compose) return submitComposer(b.dataset.compose)
  if ('refresh' in b.dataset) {
    b.classList.add('spinning')
    try { await refreshCatalog() } finally { setTimeout(() => b.classList.remove('spinning'), 320) }
    return
  }
  if (!data) return

  if (b.dataset.starter) {
    const s = data.skills.find((x) => x.name === b.dataset.starter)
    if (s) openComposer(s.starter, s.title)
  } else if (b.dataset.recipe) {
    const r = data.recipes.find((x) => x.id === b.dataset.recipe)
    if (r) openComposer(r.prompt, r.title)
  } else if (b.dataset.next) {
    const w = [...data.works, ...data.examples].find((x) => x.id === b.dataset.next)
    if (w) openComposer(w.next, `${t('work.next')} · ${w.title}`)
  } else if (b.dataset.column) {
    const c = data.columns.find((x) => x.name === b.dataset.column)
    if (c) openComposer(c.next, `${t('works.newIssue')} · ${c.name}`)
  } else if (b.dataset.voice) {
    openComposer(data.voice.prompts[b.dataset.voice], t('voice.articles'))
  } else if ('voiceHistory' in b.dataset) {
    b.disabled = true
    try {
      const res = await app.callServerTool({ name: 'studio_collect_voice', arguments: { lang: i18n.lang } })
      const r = res?.structuredContent || { ok: false, error: res?.content?.[0]?.text || 'unknown error' }
      if (!r.ok) toast(t('voice.collectFailed', r.error))
      else if (!r.prompt) toast(t('voice.collectEmpty', r.sessions))
      else {
        toast(t('voice.collected', r.messages))
        openComposer(r.prompt, t('voice.learn'))
      }
    } catch (err) {
      toast(t('voice.collectFailed', err?.message || String(err)))
    } finally {
      b.disabled = false
    }
  } else if (b.dataset.seg) {
    state[b.dataset.seg] = b.dataset.skill
    render()
  } else if (b.dataset.remove) {
    const id = b.dataset.remove
    if (pendingRemoveId !== id) {
      pendingRemoveId = id
      clearTimeout(pendingRemoveTimer)
      pendingRemoveTimer = setTimeout(() => { pendingRemoveId = null; render() }, 3200)
      render()
      return
    }
    pendingRemoveId = null
    clearTimeout(pendingRemoveTimer)
    const res = await app.callServerTool({ name: 'studio_remove_work', arguments: { id } })
    if (res?.structuredContent?.ok) {
      toast(t('work.removed'))
      await refreshCatalog()
    }
  }
})

document.addEventListener('input', (e) => { if (e.target.id === 'q') { state.q = e.target.value; render() } })
composer.addEventListener('click', (e) => { if (e.target === composer) closeComposer() })
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!composer.hidden) closeComposer()
    else if (!viewer.hidden && !document.fullscreenElement) closeViewer()
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !composer.hidden) {
    e.preventDefault()
    if (hostCaps?.message) submitComposer('send-current')
    else submitComposer('copy')
  }
})

// ---------- MCP App 生命周期（必须在 connect() 之前注册） ----------
app.ontoolinput = ({ arguments: args }) => {
  if (args?.view && VIEWS[args.view]) currentView = args.view
  if (args?.lang === 'zh' || args?.lang === 'en') {
    explicitLang = args.lang
    applyLocale(args.lang)
  }
}

app.ontoolresult = (result) => {
  const sc = result?.structuredContent
  let langChanged = false
  if (sc?.view && VIEWS[sc.view]) currentView = sc.view
  if (sc?.lang === 'zh' || sc?.lang === 'en') {
    explicitLang = sc.lang
    langChanged = applyLocale(sc.lang)
  }
  if (connected) {
    if (langChanged || !data) refreshCatalog().catch(() => {})
    else render()
  }
}

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) applyTheme(ctx.theme)
  if (ctx?.locale && !explicitLang && applyLocale(ctx.locale) && connected) {
    refreshCatalog().catch(() => {})
  }
}

async function boot() {
  await app.connect()
  connected = true
  hostCaps = app.getHostCapabilities() || {}
  const ctx = app.getHostContext()
  if (ctx?.theme) applyTheme(ctx.theme)
  if (ctx?.locale && !explicitLang) applyLocale(ctx.locale)
  await refreshCatalog()
}

boot().catch((err) => {
  $('#app').innerHTML = `<div class="empty">Failed to connect to Antigravity host: ${esc(err?.message || String(err))}</div>`
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && connected) refreshCatalog().catch(() => {})
})
