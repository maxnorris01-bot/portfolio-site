// SatPOV v2 Moons A amendment 3 gate: brightness by rendered luminance, at device pixel ratio 2 (replaces the old T4, which measured opacity).
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/satpov-v2-gate/bright.mjs [--ctl-old <tree with ring opacity 0.26>] [--ctl-dim <tree with every ring at 0.04>] [--json file]
// Rules (WCAG 1.4.11 relative luminance contrast against the local background, the clear colour):
//   ring: every orbit's line (away from markers) at least 3:1, the median over its samples of the brightest device pixel across the line;
//   tail head (the path 1 to 4 css px from the body, tails of full strength): at least 4.5:1; marker core: at least 7:1.
// Controls: the build with ring opacity 0.26 fails the ring rule; a build with every ring at 0.04 fails it.
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? resolve(args[args.indexOf(n) + 1]) : undefined)
const T = '2026-01-01T00:00:00Z'
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v))
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const servers = []
async function srv(root, port) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-br-vite-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  servers.push(dev); return { url: `http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html` }
}
async function measure(url) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
  await page.goto(`${url}?t=${T}&w=1280&h=640&tex=0&eh=0&nav=0&dpr=2`, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready && window.TG, null, { timeout: 90000 })
  const r = await page.evaluate(() => {
    const L = window.L3, G = window.TG, S = L.dpr, lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const rel = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), BG = rel([5, 7, 13]), contrast = (c) => (rel(c) + 0.05) / (BG + 0.05)
    const brightest = (x, y, r) => { let best = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) best = Math.max(best, contrast(L.devRgb(x * S + i, y * S + j))); return best }
    L.whole(); const trs = G.planetTruth(), marks = L.planets.map((p) => L.projF(p.pos)), sun = L.projF([0, 0, 0])
    const ringsFor = (names) => {
      const marks2 = L.planets.map((p) => L.projF(p.pos)), sun2 = L.projF([0, 0, 0])
      return L.planets.filter((p) => names.includes(p.name)).map((p) => {
        const vals = []
        for (let k = 0; k < p.orbit.length; k++) { const s = L.projF(p.orbit[k]); if (!s || s[0] < 4 || s[1] < 4 || s[0] > L.W - 4 || s[1] > L.H - 4) continue; if (marks2.some((m) => m && Math.hypot(m[0] - s[0], m[1] - s[1]) < 10) || Math.hypot(sun2[0] - s[0], sun2[1] - s[1]) < 10) continue; vals.push(brightest(s[0], s[1], 2)) }
        vals.sort((a, b) => a - b); return { name: p.name, n: vals.length, median: vals[vals.length >> 1] ?? 0, min: vals[0] ?? 0 }
      })
    }
    G.shoot('rings')
    const outer = ringsFor(['Jupiter', 'Saturn', 'Uranus', 'Neptune'])
    // The four inner orbits are a few px across at the whole-system view (inside the Sun's glow): they are measured in the inner-system view, ten times closer.
    const w0 = L.whole0(); L.state({ ...w0, dist: w0.dist * 0.1 }); G.shoot('rings')
    const inner = ringsFor(['Mercury', 'Venus', 'Earth', 'Mars'])
    L.whole(); const rings = [...inner, ...outer]
    G.shoot('tails')
    const tails = trs.map((t) => { if (t.ramp < 0.95) return { name: t.name, ramp: t.ramp, c: null }; const pts = t.dense.filter((p) => p.s >= 1 && p.s <= 4); return { name: t.name, ramp: t.ramp, len: t.len, c: pts.length ? Math.max(...pts.map((p) => brightest(p.x, p.y, 1))) : 0 } })
    G.shootMarkers()
    const cores = L.planets.map((p, i) => ({ name: p.name, c: brightest(marks[i][0], marks[i][1], 3) }))
    return { rings, tails, cores }
  })
  await ctx.close(); return r
}
try {
  const B = await srv(repo, 4531)
  const r = await measure(B.url)
  console.log('  ring contrast by orbit (median, minimum over its samples): ' + r.rings.map((x) => `${x.name} ${f2(x.median)} (${f2(x.min)})`).join('; '))
  console.log('  tail radius and head: ' + r.tails.map((x) => `${x.name} len ${f2(x.len ?? 0)} ramp ${f2(x.ramp)} head ${x.c == null ? 'n/a' : f2(x.c)}`).join('; '))
  const ringOk = (o) => o.rings.every((x) => x.n >= 10 && x.median >= 3)
  check('B1 ring: every orbit, Neptune included, has a line at least 3:1 against the background (median over its samples of the brightest pixel across the line, device pixel ratio 2)', ringOk(r), r.rings.map((x) => `${x.name} ${f2(x.median)}`).join(', '))
  const full = r.tails.filter((x) => x.c != null)
  check('B2 tail head (1 to 4 px from the body) at least 4.5:1 for every tail at full strength', full.length >= 3 && full.every((x) => x.c >= 4.5), full.map((x) => `${x.name} ${f2(x.c)}`).join(', '))
  check('B3 marker core at least 7:1', r.cores.every((x) => x.c >= 7), r.cores.map((x) => `${x.name} ${f2(x.c)}`).join(', '))
  if (opt('--ctl-old')) { const o = await measure((await srv(opt('--ctl-old'), 4532)).url); check('CONTROL B1: the build with ring opacity 0.26 FAILS the ring rule', !ringOk(o), o.rings.map((x) => `${x.name} ${f2(x.median)}`).join(', ')) }
  if (opt('--ctl-dim')) { const o = await measure((await srv(opt('--ctl-dim'), 4533)).url); check('CONTROL B1: a build with every ring at 0.04 FAILS the ring rule', !ringOk(o), o.rings.map((x) => `${x.name} ${f2(x.median)}`).join(', ')) }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
