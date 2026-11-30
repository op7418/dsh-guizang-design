#!/usr/bin/env node
// 将 antigravity/studio-entry.mjs + @modelcontextprotocol/ext-apps + gallery/ 样式与文案
// 打包为单文件 antigravity/studio-app.html（供 MCP App ui://guizang-design/studio.html 直接返回）。
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const GALLERY = join(ROOT, 'gallery')
const OUT = join(ROOT, 'antigravity', 'studio-app.html')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

const bundled = await build({
  entryPoints: [join(ROOT, 'antigravity', 'studio-entry.mjs')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: true,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  write: false,
})

const appJs = bundled.outputFiles[0].text
const gzSwissCss = readFileSync(join(GALLERY, 'gz-swiss.css'), 'utf8')
const styleCss = readFileSync(join(GALLERY, 'style.css'), 'utf8')
const i18nJs = readFileSync(join(GALLERY, 'i18n.js'), 'utf8')
const avatarDataUrl = `data:image/jpeg;base64,${readFileSync(join(GALLERY, 'avatar.jpg')).toString('base64')}`

const extraCss = `
/* Antigravity MCP App 补充样式：中英文切换、刷新按钮、两段式移出确认、瑞士风草稿编辑弹窗 */
.rail-tools { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); margin-top: auto; padding: var(--sp-3) var(--sp-3) 0; }
.lang-switch { display: inline-flex; border: 1px solid var(--line); background: var(--paper); }
.lang-switch button { height: 26px; padding: 0 9px; font-family: var(--font-mono); font-size: 10px; letter-spacing: .06em; color: var(--text-secondary); }
.lang-switch button + button { border-left: 1px solid var(--line); }
.lang-switch button:hover { color: var(--ink); }
.lang-switch button[aria-pressed="true"] { background: var(--ink); color: var(--paper); }
.refresh-btn { width: 26px; height: 26px; display: grid; place-items: center; border: 1px solid var(--line); color: var(--text-secondary); background: var(--paper); transition: border-color .15s, color .15s; }
.refresh-btn:hover { border-color: var(--ink); color: var(--ink); }
.refresh-btn svg.ic { width: 14px; height: 14px; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.refresh-btn.spinning svg.ic { animation: gz-spin .55s linear infinite; }
@keyframes gz-spin { to { transform: rotate(360deg); } }
.rail-foot { margin-top: var(--sp-3); }
.btn.danger { background: #C81E1E; border-color: #C81E1E; color: #FFFFFF; }
.btn.danger:hover { background: #991B1B; border-color: #991B1B; color: #FFFFFF; }
.composer { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: var(--sp-5); background: rgba(10, 10, 10, 0.56); }
.composer[hidden] { display: none; }
.composer-dialog { width: min(680px, 100%); max-height: 86vh; display: flex; flex-direction: column; background: var(--paper); border: 1px solid var(--ink); }
.composer-head { display: flex; align-items: flex-start; gap: var(--sp-4); padding: var(--sp-5) var(--sp-6) var(--sp-4); border-bottom: 1px solid var(--line-subtle); }
.composer-head-text { flex: 1; min-width: 0; }
.composer-head h2 { margin-top: var(--sp-2); font-size: 18px; font-weight: 600; }
.composer-hint { padding: var(--sp-3) var(--sp-6) 0; font-size: 12px; color: var(--text-helper); }
.composer-body { padding: var(--sp-4) var(--sp-6); flex: 1; min-height: 0; display: flex; }
.composer-body textarea { width: 100%; min-height: 200px; max-height: 46vh; resize: vertical; padding: var(--sp-4); background: var(--grey-1); color: var(--ink); border: 1px solid var(--line); font-family: var(--font-sans); font-size: 13px; line-height: 1.65; }
.composer-body textarea:focus { outline: none; border-color: var(--ink); }
.composer-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sp-2); padding: var(--sp-4) var(--sp-6) var(--sp-5); border-top: 1px solid var(--line-subtle); }
@media (max-width: 820px) {
  .rail-tools { margin-top: 0; margin-left: auto; padding: 0; flex: none; }
}
`

// 避免内联脚本被意外的 </script> 截断
const safeScript = (code) => code.replace(/<\/script/gi, '<\\/script')

const html = `<!doctype html>
<html lang="zh-CN" data-family="swiss" data-medium="page" data-theme="ikb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>歸藏设计</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@200..700&family=Noto+Sans+SC:wght@200..700&family=JetBrains+Mono:wght@400;500&display=swap">
<style>${gzSwissCss}\n${styleCss}\n${extraCss}</style>
<script>
(() => {
  const m = matchMedia('(prefers-color-scheme: dark)');
  document.documentElement.dataset.scheme = m.matches ? 'dark' : 'light';
})();
${safeScript(i18nJs)}
</script>
</head>
<body>
<div class="shell">
  <aside class="rail">
    <a class="brand" href="#/"><img class="brand-logo" src="${avatarDataUrl}" alt=""><span><span class="brand-name" data-i18n="brand.name">歸藏设计</span><span class="brand-sub">guizang-design</span></span></a>
    <nav class="nav" data-i18n-label="nav.label" aria-label="导航">
      <div class="nav-group" data-i18n="nav.create">创作</div>
      <a href="#/" data-view="home"><i data-icon="home"></i><span data-i18n="nav.home">概览</span></a>
      <a href="#/works" data-view="works"><i data-icon="works"></i><span data-i18n="nav.works">我的作品</span><span class="nav-count" data-count="works"></span></a>
      <a href="#/workflows" data-view="workflows"><i data-icon="flow"></i><span data-i18n="nav.workflows">内容生产工作流</span></a>
      <div class="nav-group" data-i18n="nav.library">资料</div>
      <a href="#/voice" data-view="voice"><i data-icon="voice"></i><span data-i18n="nav.voice">语气档案</span></a>
      <a href="#/examples" data-view="examples"><i data-icon="book"></i><span data-i18n="nav.examples">官方示例</span></a>
    </nav>
    <div class="rail-tools">
      <div class="lang-switch" role="group" aria-label="切换语言">
        <button type="button" data-lang="zh" aria-pressed="true">中</button>
        <button type="button" data-lang="en" aria-pressed="false">EN</button>
      </div>
      <button type="button" class="refresh-btn" data-refresh title="刷新" aria-label="刷新"><i data-icon="refresh"></i></button>
    </div>
    <div class="rail-foot" id="rail-meta"></div>
  </aside>
  <main class="main" id="app"></main>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="viewer" id="viewer" role="dialog" aria-modal="true" aria-labelledby="viewer-title" hidden>
  <div class="viewer-bar">
    <span class="viewer-title" id="viewer-title"></span>
    <button class="ibtn" data-viewer="external" title="在浏览器打开" aria-label="在浏览器打开"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M10 14 19 5M19 13v6H5V5h6"/></svg></button>
    <button class="ibtn" data-viewer="full" data-i18n-title="viewer.full" title="全屏" aria-label="全屏"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
    <button class="ibtn" data-viewer="close" data-i18n-title="viewer.close" title="关闭（Esc）" aria-label="关闭"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
  </div>
  <div class="viewer-body"></div>
</div>
<div class="composer" id="composer" role="dialog" aria-modal="true" aria-labelledby="composer-title" hidden>
  <div class="composer-dialog">
    <div class="composer-head">
      <div class="composer-head-text">
        <span class="eyebrow" id="composer-eyebrow">创作草稿</span>
        <h2 id="composer-title">补上内容，直接开始</h2>
      </div>
      <button class="ibtn" data-composer="close" title="关闭（Esc）" aria-label="关闭"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <p class="composer-hint" id="composer-hint"></p>
    <div class="composer-body">
      <textarea id="composer-input" spellcheck="false"></textarea>
    </div>
    <div class="composer-foot" id="composer-actions"></div>
  </div>
</div>
<script>${safeScript(appJs)}</script>
</body>
</html>
`

writeFileSync(OUT, html)
console.log(`Built ${OUT} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KiB)`)
