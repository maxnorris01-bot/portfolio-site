// SatPOV v2 A16 C3 gate (R1 to R4): the moons of Mars, Saturn, Uranus and Neptune from the MOON v1 files. Real page code through harness/select.html with the injected clock.
//   MOONS_DIR=/tmp/batchB1a/stage/moons/v1 PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moons28.mjs [--control]
// For 5 dates each moon's distance from its parent (as the page places it) is compared with the distance computed here, in node, from the file itself (gunzip, float64 columns, cubic Hermite), to within 1 km;
// spot checks (Titan about 1.22 million km from Saturn, Triton about 355,000 km, Phobos about 9,400 km); counts Saturn 9, Mars 2, Uranus 5, Neptune 2 (and markers drawn while focused).
// --control serves the Mars file for Saturn and the Saturn file for Mars (parents swapped): the same detectors must FAIL.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), CONTROL = process.argv.includes('--control'), DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8'))
const raw = (p) => gunzipSync(readFileSync(`${DIR}/${p}`))
// the truth, from the file itself
const tables = Object.fromEntries(man.parents.map((p) => [p.parent, raw(p.file)]))
function truth(host, mi, ms) {
  const b = tables[host], dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(8, true), t0 = dv.getFloat64(16, true), h = dv.getFloat64(24, true)
  const col = (k, i) => dv.getFloat64(32 + 8 * (n * (6 * mi + k) + i), true), u = (ms / 1000 - t0) / h
  if (!(u >= 0 && u <= n - 1)) return null
  const i = Math.min(Math.floor(u), n - 2), s = u - i, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, bb = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2
  return Math.hypot(...[0, 1, 2].map((k) => a * col(k, i) + bb * h * col(k + 3, i) + c * col(k, i + 1) + e * h * col(k + 3, i + 1)))
}
const s = await createServer({ cacheDir: '/tmp/a16/vitecache/m28', root, server: { port: 4621, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const swap = { Mars: 'Saturn', Saturn: 'Mars' }
async function run(date) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    if (!f) return r.fulfill({ status: 404, body: '' })
    const host = CONTROL && swap[f.parent] ? swap[f.parent] : f.parent
    return r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[host] })
  })
  await p.goto(`http://127.0.0.1:4621/scripts/satpov-v2-gate/harness/select.html?t=${date}&w=1280&h=720`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M, null, { timeout: 90000 })
  const out = {}
  for (const host of ['Mars', 'Saturn', 'Uranus', 'Neptune']) {
    await p.evaluate((h) => { window.M.focusOn(h); window.SH.fly() }, host)
    await p.waitForFunction((h) => window.M.view.world.satellites.some((q) => q.host === h), host, { timeout: 20000 }).catch(() => {})
    await p.evaluate(() => { for (let i = 0; i < 5; i++) { window.__T += 16; window.M.draw() } })
    out[host] = await p.evaluate((h) => ({ sats: window.M.view.world.satellites.filter((q) => q.host === h).map((q) => [q.name, Math.hypot(...q.offset) * 149597870.7]), drawn: window.M.view.bodies.drawn().moons.filter((n) => window.M.view.world.satellites.find((q) => q.name === n)?.host === h) }), host)
  }
  await ctx.close(); return out
}
try {
  const dates = ['2026-12-12T06:00:00Z', '2026-12-16T18:30:00Z', '2026-12-20T12:00:00Z', '2026-12-28T03:15:00Z', '2027-01-08T21:00:00Z']
  let worst = 0, n = 0, countsOk = true, shown = null, missing = 0
  for (const d of dates) {
    const r = await run(d), ms = Date.parse(d)
    for (const pa of man.parents) for (const [mi, mo] of pa.moons.entries()) {
      const t = truth(pa.parent, mi, ms), got = r[pa.parent].sats.find((q) => q[0] === mo.name)?.[1]
      if (got == null) { missing++; continue }
      worst = Math.max(worst, Math.abs(got - t)); n++
    }
    const cnt = Object.fromEntries(Object.entries(r).map(([h, v]) => [h, v.sats.length])), dr = Object.fromEntries(Object.entries(r).map(([h, v]) => [h, v.drawn.length]))
    if (d === dates[2]) { shown = { cnt, dr, titan: r.Saturn.sats.find((q) => q[0] === 'Titan')?.[1], triton: r.Neptune.sats.find((q) => q[0] === 'Triton')?.[1], phobos: r.Mars.sats.find((q) => q[0] === 'Phobos')?.[1] } }
    countsOk &&= cnt.Saturn === 9 && cnt.Mars === 2 && cnt.Uranus === 5 && cnt.Neptune === 2
  }
  const near = (v, w, tol) => v != null && Math.abs(v - w) <= tol * w
  if (!CONTROL) {
    check(`R3 5 dates, ${n} moon positions: worst difference from the file's own distance ${worst.toFixed(4)} km (limit 1 km), ${missing} missing`, n === 90 && missing === 0 && worst <= 1)
    check(`R3 spot checks: Titan ${Math.round(shown.titan)} km (about 1,220,000), Triton ${Math.round(shown.triton)} km (about 355,000), Phobos ${Math.round(shown.phobos)} km (about 9,400)`, near(shown.titan, 1.22e6, 0.03) && near(shown.triton, 3.55e5, 0.03) && near(shown.phobos, 9400, 0.03))
    check(`R4 counts ${JSON.stringify(shown.cnt)} (Saturn 9, Mars 2, Uranus 5, Neptune 2) on all 5 dates, and the orbit lines drawn while focused ${JSON.stringify(shown.dr)}`, countsOk && shown.dr.Saturn === 9 && shown.dr.Mars === 2 && shown.dr.Uranus === 5 && shown.dr.Neptune === 2)
  } else {
    check(`CONTROL (Mars and Saturn files swapped): the distance detector FAILS as required (worst ${worst.toFixed(1)} km over ${n} found, ${missing} missing)`, !(n === 90 && missing === 0 && worst <= 1))
    check(`CONTROL: the counts and spot checks FAIL as required (Titan ${Math.round(shown.titan ?? 0)} km, Phobos ${Math.round(shown.phobos ?? 0)} km, counts ${JSON.stringify(shown.cnt)})`, !(countsOk && near(shown.titan, 1.22e6, 0.03) && near(shown.phobos, 9400, 0.03)))
  }
  check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); await s.close() }
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
