// SatPOV v2 A17 T1 gate: every moon in the viewer has a radius record in docs/satpov-v2-a17.md (source or "unconfirmed") and the viewer's radius equals the record;
// the 18 table moons' info box says the orbit is a two-body ellipse.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonradii.mjs [--old <tree at c555150>]
// --old serves the viewer from the control tree; the records are read from that tree's docs (c555150 has none), so the control must FAIL.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), OLD = args.includes('--old') ? args[args.indexOf('--old') + 1] : null, DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const rec = {}
let docs = ''
try { docs = readFileSync(`${OLD ?? root}/docs/satpov-v2-a17.md`, 'utf8') } catch { /* the control tree has no record file */ }
for (const l of docs.split('\n')) { const c = l.split('|').map((x) => x.trim()); if (c[1] === 'R' && c.length > 6) rec[c[2]] = { km: Number(c[3]), status: c[5] } }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), TABLE = man.parents.flatMap((p) => p.moons.map((m) => m.name)), ALL = ['Moon', 'Io', 'Europa', 'Ganymede', 'Callisto', ...TABLE]
const s = await createServer({ cacheDir: '/tmp/a17/vitecache/radii', root: OLD ?? root, server: { port: 4701, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: gunzipSync(readFileSync(`${DIR}/${path}`)) }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:4701/scripts/satpov-v2-gate/harness/select.html?t=2026-12-20T12:00:00Z&w=1280&h=720`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M, null, { timeout: 90000 })
  for (const host of ['Mars', 'Saturn', 'Uranus', 'Neptune']) {
    await p.evaluate((h) => { window.M.focusOn(h); window.SH.fly() }, host)
    await p.waitForFunction((h) => { window.__T += 16; window.M.draw(); return window.M.view.world.satellites.some((q) => q.host === h) }, host, { timeout: 40000, polling: 200 }).catch(() => {})
  }
  const got = await p.evaluate(async () => { const m = await import('/src/satpov2/moons.ts'), sats = window.M.view.world.satellites; return sats.map((q) => ({ name: q.name, km: q.radiusKm, facts: m.facts(sats, q.name) })) })
  const names = got.map((g) => g.name)
  check(`all 23 moons are in the viewer (${names.length}: missing ${ALL.filter((n) => !names.includes(n)).join(', ') || 'none'})`, ALL.every((n) => names.includes(n)))
  const noRec = ALL.filter((n) => !rec[n] || !(rec[n].km > 0) || !['source', 'unconfirmed'].includes(rec[n].status))
  check(`every radius has a record (source or unconfirmed): ${ALL.length - noRec.length} of ${ALL.length}`, noRec.length === 0, noRec.join(', '))
  const wrong = got.filter((g) => rec[g.name] && Math.abs(g.km - rec[g.name].km) > 1e-6).map((g) => `${g.name} ${g.km} vs ${rec[g.name].km}`)
  check(`the viewer's radius equals its record for every moon (${wrong.length} differ)`, wrong.length === 0 && got.length >= 23, wrong.slice(0, 4).join('; '))
  const two = got.filter((g) => TABLE.includes(g.name) && /two-body ellipse/i.test(JSON.stringify(g.facts)))
  check(`the info box of each of the 18 table moons says the orbit is a two-body ellipse (${two.length} of 18)`, two.length === 18)
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); await s.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
