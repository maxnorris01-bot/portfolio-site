import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { createServer, type ViteDevServer } from 'vite'
import { withSatpovV2 } from '../src/components/navtabs.ts'
import { isSatpovV2On, SATPOV_V2_ON, satpovV2 } from '../src/satpov2/flag.ts'

// SatPOV v2 PR 1 (docs/satpov-v2-pr1-rules.md): the page exists only when VITE_SHOW_SATPOV_V2 is exactly 'true' at build time.

// A Vite server per flag value, so the same modules load with the flag on and off in one process (the value is read at creation).
const servers = new Map<string, ViteDevServer>()
async function loadWithFlag<T>(flag: string | undefined, path: string): Promise<T> {
  const key = String(flag)
  let server = servers.get(key)
  if (!server) {
    const before = process.env.VITE_SHOW_SATPOV_V2
    if (flag === undefined) delete process.env.VITE_SHOW_SATPOV_V2
    else process.env.VITE_SHOW_SATPOV_V2 = flag
    try {
      server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } })
    } finally {
      if (before === undefined) delete process.env.VITE_SHOW_SATPOV_V2
      else process.env.VITE_SHOW_SATPOV_V2 = before
    }
    servers.set(key, server)
  }
  return (await server.ssrLoadModule(path)) as T
}
after(async () => {
  await Promise.all([...servers.values()].map((s) => s.close()))
  servers.clear()
})

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const inRouter = (location: string, node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(StaticRouter, { location }, node))
const navLabels = (html: string) => [...html.matchAll(/class="nav-(?:link|tool)[^"]*"[^>]*>(.*?)<\/(?:a|button)>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))

test('the flag is ON only for the exact string "true"; unset, empty and anything else is OFF', () => {
  assert.equal(isSatpovV2On('true'), true)
  for (const v of [undefined, '', 'TRUE', 'True', '1', 'yes', 'false', ' true', 'true ']) assert.equal(isSatpovV2On(v), false, JSON.stringify(v))
  assert.equal(SATPOV_V2_ON, false, 'the tests run with the flag unset')
  assert.deepEqual(satpovV2, { name: 'SatPOV v2', route: '/satpov-v2' })
})

test('the flag is one small module, and the page chunk is lazy and routed only when the flag is on', () => {
  assert.match(src('satpov2/flag.ts'), /VITE_SHOW_SATPOV_V2/)
  const app = src('App.tsx')
  assert.match(app, /SATPOV_V2_ON \? lazy\(\(\) => import\('\.\/satpov2\/SatpovV2Page'\)\) : null/)
  assert.doesNotMatch(app, /^import SatpovV2/m, 'the page is never imported eagerly')
  assert.match(app, /\{SatpovV2 && \(\s*<Route\s+path=\{satpovV2\.route\}/)
})

test('the nav helper adds SatPOV v2 last only when ON', () => {
  const base = [{ to: '/a', label: 'A' }, { to: '/b', label: 'B' }]
  assert.deepEqual(withSatpovV2(base, false), base)
  assert.deepEqual(withSatpovV2(base, true), [...base, { to: '/satpov-v2', label: 'SatPOV v2' }])
})

test('the rendered nav is unchanged with the flag OFF (or not exactly "true") and has SatPOV v2 last with it ON', async () => {
  // with VITE_SHOW_RELOCATE=true (the other flag) the nav also has (re)Locate, between Contact and SatPOV: the same list, with that one tab, in both settings
  const before = ['Home', 'Résumé', 'Contact', ...(process.env.VITE_SHOW_RELOCATE === 'true' ? ['(re)Locate'] : []), 'SatPOV', 'ShopAI', 'UI Editor']
  for (const flag of [undefined, 'false']) {
    const off = await loadWithFlag<{ default: ComponentType }>(flag, '/src/components/NavBar.tsx')
    assert.deepEqual(navLabels(inRouter('/', createElement(off.default))), before, String(flag))
  }
  const on = await loadWithFlag<{ default: ComponentType }>('true', '/src/components/NavBar.tsx')
  const html = inRouter('/', createElement(on.default))
  assert.deepEqual(navLabels(html), [...before, 'SatPOV v2'])
  assert.match(html, /<a [^>]*href="\/satpov-v2"[^>]*>SatPOV v2<\/a>/)
  assert.match(inRouter('/satpov-v2', createElement(on.default)), /class="nav-tool is-active"[^>]*>SatPOV v2/)
})

test('/satpov-v2 is the NotFound page with the flag OFF and not with it ON; other unknown paths stay NotFound', async () => {
  const off = await loadWithFlag<{ default: ComponentType }>(undefined, '/src/App.tsx')
  assert.match(inRouter('/satpov-v2', createElement(off.default)), /Page not found/)
  const on = await loadWithFlag<{ default: ComponentType }>('true', '/src/App.tsx')
  assert.doesNotMatch(inRouter('/satpov-v2', createElement(on.default)), /Page not found/)
  assert.match(inRouter('/nowhere', createElement(on.default)), /Page not found/)
})

test('the page releases its WebGL context on unmount and adds no sitemap or robots.txt', () => {
  const page = src('satpov2/SatpovV2Page.tsx')
  assert.equal((page.match(/new THREE\.WebGLRenderer\(/g) ?? []).length, 1)
  assert.match(page, /renderer\.dispose\(\)[\s\S]*renderer\.forceContextLoss\(\)/)
  for (const f of ['robots.txt', 'sitemap.xml']) assert.equal(existsSync(new URL(`../public/${f}`, import.meta.url)), false, f)
})
