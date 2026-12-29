import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { existsSync, readdirSync } from 'node:fs'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { withUiEditor } from '../src/components/navtabs.ts'
import { HOME_TOOLS } from '../src/content/home.ts'
import { uiEditor } from '../src/data/uiEditor.ts'
import { closeServer, loadModule } from './helpers/ssr.ts'

after(closeServer)

// The UI Editor is released (docs/ui-editor-gate-rules-release.md): no build-time variable decides anything. These tests run with no environment variable at all.

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const inRouter = (location: string, node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location }, node))

// ---- released: no flag, the route is there with no environment variable ----

test('N1: the route is always there: the page is a lazy chunk (never an eager import) and the route has no condition', () => {
  const app = src('App.tsx')
  assert.match(app, /const UiEditor = lazy\(\(\) => import\('\.\/pages\/UiEditor'\)\)/)
  assert.doesNotMatch(app, /^import UiEditor/m, 'the page is never imported eagerly')
  assert.match(app, /<Route\s+path=\{uiEditor\.route\}/)
  assert.doesNotMatch(app, /\{UiEditor &&/)
  assert.equal(existsSync(new URL('../src/data/uiEditorFlag.ts', import.meta.url)), false, 'the flag module is gone')
})

test('N2: no source file knows the flag or noindex any more (src, public, index.html, vite config, vercel.json)', () => {
  const walk = (dir: URL): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : [new URL(e.name, dir).pathname]))
  const files = [...walk(new URL('../src/', import.meta.url)), ...walk(new URL('../public/', import.meta.url))].filter((f) => /\.(ts|tsx|css|js|json|html|svg|txt|md)$/.test(f))
  const bad = /VITE_SHOW_UI_EDITOR|UI_EDITOR_ON|isUiEditorOn|uiEditorFlag|useNoIndex|applyNoIndex|X-Robots-Tag|noindex/i
  // (re)Locate is unreleased and must ask not to be indexed, so its own folder is allowed the noindex words (not the UI Editor's flag).
  const unreleased = /VITE_SHOW_UI_EDITOR|UI_EDITOR_ON|isUiEditorOn|uiEditorFlag/i
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), f.includes('/src/relocate/') ? unreleased : bad, f)
  for (const f of ['index.html', 'vite.config.ts', 'vercel.json']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), bad, f)
})

// ---- the nav ----

test('the nav: the UI Editor is the third tool button after SatPOV and ShopAI', () => {
  const base = [{ to: '/a', label: 'A' }, { to: '/b', label: 'B' }]
  assert.deepEqual(withUiEditor(base), [...base, { to: '/ui-editor', label: 'UI Editor' }])
})

const navLabels = (html: string) => [...html.matchAll(/class="nav-(?:link|tool)[^"]*"[^>]*>(.*?)<\/(?:a|button)>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))

// With the flag on, (re)Locate comes first (tests/relocateflag.test.ts).
const RELOCATE = process.env.VITE_SHOW_RELOCATE === 'true' ? ['(re)Locate'] : []

test('the rendered nav has the UI Editor last of the tool buttons, with no flag of its own', async () => {
  const on = await loadModule<{ default: ComponentType }>('/src/components/NavBar.tsx')
  const html = inRouter('/', createElement(on.default))
  assert.deepEqual(navLabels(html), ['Home', 'Résumé', 'Contact', ...RELOCATE, 'SatPOV', 'ShopAI', 'UI Editor'])
  assert.match(html, /<ul class="nav-tools">.*SatPOV.*ShopAI.*UI Editor.*<\/ul>/)
  assert.match(html, /<a [^>]*href="\/ui-editor"[^>]*>UI Editor<\/a>/)
  assert.match(inRouter('/ui-editor', createElement(on.default)), /class="nav-tool is-active"[^>]*>UI Editor/)
})

test('Home has the UI Editor card, last, with no environment variable', () => {
  const last = HOME_TOOLS[HOME_TOOLS.length - 1]
  assert.deepEqual([last.name, last.to], ['UI Editor', '/ui-editor'])
})

// ---- the page: it opens with no environment variable, no noindex anywhere, strings in one place ----

test('/ui-editor opens the page with no environment variable (not the NotFound page); other unknown paths are still NotFound', async () => {
  const { default: App } = await loadModule<{ default: ComponentType }>('/src/App.tsx')
  const html = (location: string) => inRouter(location, createElement(App))
  assert.doesNotMatch(html('/ui-editor'), /Page not found/)
  assert.match(html('/nowhere'), /Page not found/)
})

test('N4: no noindex anywhere: vercel.json has no X-Robots-Tag header and still has the shop header; no robots meta is added by the page or the head', () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
  assert.doesNotMatch(JSON.stringify(vercel), /robots|noindex/i)
  assert.deepEqual(vercel.headers.map((h: { source: string }) => h.source), ['/api/shop/:path*'])
  assert.deepEqual(vercel.headers[0].headers, [{ key: 'x-vercel-enable-rewrite-caching', value: '0' }])
  assert.ok(vercel.routes.length === 1 && vercel.rewrites.length === 1, 'the existing routes and rewrites are intact')
  // The page mounts only usePageMeta (title and description); it adds no robots meta (the built page is checked in a browser by scripts/ui-editor-gate/flags.mjs).
  assert.doesNotMatch(src('pages/UiEditor.tsx'), /robots|noindex/i)
  assert.doesNotMatch(src('hooks/usePageMeta.ts'), /noindex|robots/, 'usePageMeta is unchanged')
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /robots/i)
  for (const f of ['robots.txt', 'sitemap.xml']) assert.equal(existsSync(new URL(`../public/${f}`, import.meta.url)), false, f)
})

test('every name and string of the page is in src/data/uiEditor.ts: no other source file spells the tool\'s name as a string', async () => {
  assert.equal(uiEditor.name, 'UI Editor')
  assert.equal(uiEditor.route, '/ui-editor')
  assert.equal(uiEditor.repoUrl, 'https://github.com/maxnorris01-bot/ui-editor', 'the engine repository is public: the GitHub button is drawn')
  const page = await loadModule<{ default: ComponentType }>('/src/pages/UiEditor.tsx')
  assert.match(inRouter('/ui-editor', createElement(page.default)), /<a href="https:\/\/github\.com\/maxnorris01-bot\/ui-editor" class="btn btn-secondary ue-github" target="_blank" rel="noreferrer">View on GitHub ↗<\/a>/)
  assert.ok(uiEditor.pageTitle.startsWith(uiEditor.name))
  assert.ok(uiEditor.pageDescription.length <= 300)
  for (const f of ['App.tsx', 'components/NavBar.tsx', 'components/navtabs.ts', 'content/home.ts', 'pages/UiEditor.tsx']) {
    assert.doesNotMatch(src(f), /['"`>]UI Editor['"`<]|'\/ui-editor'/, f)
  }
})

test('the GitHub button is sized like SatPOV\'s and sits out of the header grid above the phone width (641 px), so the lead keeps its width', () => {
  const css = readFileSync(new URL('../src/pages/UiEditor.css', import.meta.url), 'utf8')
  const sat = readFileSync(new URL('../src/pages/SatelliteTool.css', import.meta.url), 'utf8')
  const rule = (text: string, sel: string) => new RegExp(`${sel.replace('.', '\\.')} \\{([^}]*)\\}`).exec(text)?.[1].replace(/\s+/g, ' ').trim()
  assert.equal(rule(css, '.ue-github'), rule(sat, '.sat-github')?.replace(/^/, ''), 'the same declarations as .sat-github')
  assert.match(css, /@media \(min-width: 641px\) \{[^@]*\.ue-page \.page-header\.is-aside-narrow \{\s*grid-template-columns: minmax\(0, 1fr\);/)
  assert.match(css, /\.ue-page \.page-header-aside \{\s*position: absolute;/)
})
