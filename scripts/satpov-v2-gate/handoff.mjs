// SatPOV v2 PR 4 gate (docs/satpov-v2-pr4-rules.md): the Earth hand-off to the globe engine.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/handoff.mjs [--control] [--json file] [--shots dir]
//   node scripts/satpov-v2-gate/handoff.mjs --serve      (E11 for Max: the harness with `vite dev` on 127.0.0.1:4463, fixture data)
// The bucket is answered from the fixture (tests/fixtures/objects-stations-2026-10-10.json, 15 records x 20 = 300, as in the seam test)
// by request interception; every other bucket request gets 404 and is listed.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', HARNESS = '/scripts/satpov-v2-gate/harness/handoff.html'
const shots = opt('--shots')
const startDev = async () => { const s = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await s.listen(); return s }
if (args.includes('--serve')) { await startDev(); console.log(`Harness on http://127.0.0.1:${PORT}${HARNESS}?mode=fps (Ctrl-C to stop)`); await new Promise(() => {}) }

// ---- the fixture (E10) ----
export function stubFile() {
  const file = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8'))
  const objects = []
  file.objects.forEach((o, i) => {
    for (let k = 0; k < 20; k++) {
      const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360
      const l2 = o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51)
      objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: l2 })
    }
  })
  return { ...file, objects }
}
const FIXTURE = JSON.stringify(stubFile()), stubbed = new Set()
export async function routeBucket(ctx, delayMs = 0) {
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', async (route) => {
    const url = route.request().url()
    if (url.endsWith('/objects/current.json')) { stubbed.add('objects/current.json (fixture, 300 records' + (delayMs ? `, delayed ${delayMs} ms` : '') + ')'); if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }) }
    stubbed.add(url.replace(/^.*tigris\.dev\//, '') + ' (404)')
    return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' })
  })
}

let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], report = {}, errors = { console: [], page: [] }
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null ? '-' : Number(x).toFixed(Math.abs(x) < 0.01 && x !== 0 ? 4 : 2))
const watch = (page) => { page.on('console', (m) => { if (m.type() === 'error') errors.console.push(m.text()) }); page.on('pageerror', (e) => errors.page.push(String(e))) }
const e3line = (r) => r ? `centre ${f2(r.centrePx)} px, diameter ${f2(r.diamPct)}% (v2 ${f2(r.v2?.d)} px, engine ${f2(r.engine?.d)} px), Sun ${f2(r.sunDeg)} deg, Moon ${f2(r.moonDeg)} deg, terminator (analytic) ${f2(r.termDeg)} deg, FOV ${f2(r.fovV2)}/${f2(r.fovEngine)}, same clock ${r.clockSame}, at ${f2(r.dist)} R` : 'no measurement'

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] })
const dev = await startDev()
const open = async (q, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opts.ctx }), page = await ctx.newPage(); watch(page)
  await routeBucket(ctx, opts.delay ?? 0)
  await page.goto(`${base}${HARNESS}?${q}`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.M && window.HM, null, { timeout: 60000 })
  return { ctx, page }
}
try {
  if (args.includes('--control')) {
    const { ctx, page } = await open(`t=${T}`)
    const ready = await page.evaluate(() => window.HM.premount())
    const r = await page.evaluate(() => window.HM.handIn({ control: true }))
    report.control = r
    check(`E3 CONTROL (no camera matching) FAILS as required: ${e3line(r.e3)} (engine ready ${ready}, hand-in at frame ${r.inFrame})`, !!r.e3 && !r.e3.pass)
    await ctx.close()
  }
} finally { await dev.close() }
await browser.close()
const bad = results.filter((r) => !r.ok)
console.log(`\nstubbed: ${[...stubbed].join('; ') || 'none'}\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report, errors, stubbed: [...stubbed] }, null, 2))
process.exit(bad.length ? 1 : 0)
