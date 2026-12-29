import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { createServer, type ViteDevServer } from 'vite'
import { withRelocate } from '../src/components/navtabs.ts'
import { isRelocateOn, relocate } from '../src/relocate/flag.ts'

// (re)Locate exists only when VITE_SHOW_RELOCATE is exactly 'true' at build time.

function withFlag<T>(flag: string | undefined, run: () => Promise<T>): Promise<T> {
  const before = process.env.VITE_SHOW_RELOCATE
  if (flag === undefined) delete process.env.VITE_SHOW_RELOCATE
  else process.env.VITE_SHOW_RELOCATE = flag
  return run().finally(() => {
    if (before === undefined) delete process.env.VITE_SHOW_RELOCATE
    else process.env.VITE_SHOW_RELOCATE = before
  })
}

const servers: ViteDevServer[] = []
after(() => Promise.all(servers.map((s) => s.close())))
async function load(flag: string | undefined, path: string) {
  return withFlag(flag, async () => {
    const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent', optimizeDeps: { noDiscovery: true } })
    servers.push(server)
    return (await server.ssrLoadModule(path)) as { default: ComponentType }
  })
}
const at = (location: string, page: ComponentType) => renderToStaticMarkup(createElement(StaticRouter, { location }, createElement(page)))

test('the flag is ON only for the exact string "true"', () => {
  assert.equal(isRelocateOn('true'), true)
  for (const v of [undefined, '', 'TRUE', '1', 'yes', 'false', ' true']) assert.equal(isRelocateOn(v), false, JSON.stringify(v))
})

test('the nav gets (re)Locate first only when ON', () => {
  const base = [{ to: '/a', label: 'A' }]
  assert.deepEqual(withRelocate(base, false), base)
  assert.deepEqual(withRelocate(base, true), [{ to: relocate.route, label: relocate.name }, ...base])
})

test('OFF: no nav entry and /relocate is the NotFound page; ON: both are there', async () => {
  for (const flag of [undefined, 'false']) {
    assert.doesNotMatch(at('/', (await load(flag, '/src/components/NavBar.tsx')).default), /\(re\)Locate|\/relocate/)
    assert.match(at('/relocate', (await load(flag, '/src/App.tsx')).default), /Page not found/)
  }
  assert.match(at('/', (await load('true', '/src/components/NavBar.tsx')).default), /href="\/relocate"[^>]*>\(re\)Locate</)
  assert.doesNotMatch(at('/relocate', (await load('true', '/src/App.tsx')).default), /Page not found/)
})

test('a build with the flag OFF has no page chunk, name, route or data address; with it ON it has the chunk', async () => {
  const bundle = async (flag: string | undefined) => {
    const outDir = mkdtempSync(join(tmpdir(), 'relocate-build-'))
    try {
      // A process of its own, as `npm run build` is: the dev servers above leave this one in development mode.
      const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: 'production' }
      if (flag === undefined) delete env.VITE_SHOW_RELOCATE
      else env.VITE_SHOW_RELOCATE = flag
      execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'silent', '--outDir', outDir], { env, stdio: 'pipe' })
      const names = readdirSync(join(outDir, 'assets'))
      const text = names.filter((n) => /\.(js|css)$/.test(n)).map((n) => readFileSync(join(outDir, 'assets', n), 'utf8'))
      return { names: names.join(' '), text: text.join('\n'), data: existsSync(join(outDir, 'data/relocate')), picture: existsSync(join(outDir, 'home/relocate.webp')), others: existsSync(join(outDir, 'home/satpov.webp')) }
    } finally {
      rmSync(outDir, { recursive: true, force: true })
    }
  }
  const off = await bundle(undefined)
  assert.doesNotMatch(off.names, /relocate/i)
  assert.equal(off.data, false, 'no city files are published')
  assert.equal(off.picture, false, 'no Home card picture is published')
  assert.equal(off.others, true)
  assert.doesNotMatch(off.text, /relocate|\(re\)Locate|rl-app/i)
  // Nothing of the map either: with the flag off nothing can contact the map or terrain hosts.
  assert.doesNotMatch(off.names, /maplibre/i)
  assert.doesNotMatch(off.text, /openfreemap|elevation-tiles-prod|maplibre/i)
  const on = await bundle('true')
  assert.match(on.names, /RelocatePage-[^ ]+\.js/)
  assert.equal(on.data, false, 'the city files are at the data address, not in the site')
  assert.equal(on.picture, true)
})

test('the page asks not to be indexed and requests only its own city files', () => {
  const src = (f: string) => readFileSync(new URL(`../src/relocate/${f}`, import.meta.url), 'utf8')
  assert.match(src('RelocatePage.tsx'), /'robots'[\s\S]*noindex/)
  assert.deepEqual([...src('RelocatePage.tsx').matchAll(/fetch\((cityFileUrl\(id|[^,]*)/g)].map((m) => m[1]).sort(), ['cityFileUrl(id', 'cityListUrl(import.meta.env.VITE_RELOCATE_DATA_URL)'].sort())
  // The only other addresses the map code holds are the background map's and the terrain tiles'.
  const addresses = ['map.ts', 'mapstyle.ts', 'terrain.ts', 'MapView.tsx'].flatMap((f) => [...src(f).matchAll(/https:\/\/[^/'"` ]+(\/[^/'"` ]+)?/g)].map((m) => m[0]))
  assert.deepEqual([...new Set(addresses)].sort(), ['https://github.com/tilezen', 'https://s3.amazonaws.com/elevation-tiles-prod', 'https://tiles.openfreemap.org/styles'])
})
