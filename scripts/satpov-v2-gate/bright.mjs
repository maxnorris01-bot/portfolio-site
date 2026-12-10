// SatPOV v2 Moons A amendment 3 gate: brightness by rendered luminance, at device pixel ratio 2 (replaces the old T4, which measured opacity).
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/satpov-v2-gate/bright.mjs [--ctl-old <tree with ring opacity 0.26>] [--ctl-dim <tree with every ring at 0.04>] [--ctl-ring <tree: tail at ring width and colour>] [--ctl-steps <tree: three-step tail>] [--ctl-uniform <tree: uniform tail>] [--ctl-hard <tree: hard-edged lines>] [--json file]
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

// ---- T6 (amendment 4): the tail against the ring beside it, at device pixel ratio 2 ----
async function tailMetrics(url, host) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
  await page.goto(`${url}?t=${T}&w=1280&h=640&tex=0&eh=0&nav=0&dpr=2`, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready && window.TG, null, { timeout: 90000 })
  const r = await page.evaluate(async (host) => {
    const L = window.L3, G = window.TG, S = L.dpr, lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const rel = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), BG = rel([5, 7, 13])
    const at = (x, y) => Math.max(0, rel(L.devRgb(x, y)) - BG)
    const peakAt = (x, y, r) => { let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) m = Math.max(m, at(x * S + i, y * S + j)); return m }
    // effective width in device px across the line at css point (x, y) with unit tangent (tx, ty): area under the profile over its peak
    const widthAt = (x, y, tx, ty) => { const nx = -ty, ny = tx; let area = 0, pk = 0; const prof = []; for (let k = -16; k <= 16; k++) { const v = at(x * S + nx * k * 0.5, y * S + ny * k * 0.5); prof.push(v); pk = Math.max(pk, v) } for (const v of prof) area += v; return pk > 0 ? (area / pk) * 0.5 : 0 }
    // S1 and S2 helpers: the brightest pixel across the line at a dense-path point (device px, +-3 either side along the normal), and the distinct levels across it
    const tangent = (t, i) => { const a = t.dense[Math.max(0, i - 2)], b = t.dense[Math.min(t.dense.length - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return [(b.x - a.x) / d, (b.y - a.y) / d] }
    const crossPeak = (t, i) => { const [tx, ty] = tangent(t, i), p = t.dense[i]; let m = 0; for (let k = -6; k <= 6; k++) m = Math.max(m, at(p.x * S - ty * k * 0.5, p.y * S + tx * k * 0.5)); return m }
    const levels = (t, i) => { const [tx, ty] = tangent(t, i), p = t.dense[i], vals = []; let pk = 0; for (let k = -10; k <= 10; k++) { const v = at(Math.round(p.x * S - ty * k), Math.round(p.y * S + tx * k)); vals.push(v); pk = Math.max(pk, v) } const set = new Set(); for (const v of vals) if (pk > 0 && v / pk > 0.05) set.add(Math.round(v / pk / 0.04)); return set.size }
    const idxAt = (t, sv) => { let b = 0; for (let i = 0; i < t.dense.length; i++) if (Math.abs(t.dense[i].s - sv) < Math.abs(t.dense[b].s - sv)) b = i; return b }
    let trs
    if (host) { await L.showMoons(host); L.M.draw(); trs = G.moonTruth(host) } else { L.whole(); trs = G.planetTruth() }
    G.shoot('rings'); const ring = trs.map((t) => ({ head: Math.max(0, ...t.dense.filter((p) => p.s >= 1 && p.s <= 4).map((p) => peakAt(p.x, p.y, 1))), pts: [1 / 6, 0.5, 5 / 6].map((f) => { const p = t.dense.reduce((b, q) => (Math.abs(q.s - f * t.len) < Math.abs(b.s - f * t.len) ? q : b), t.dense[0]); return peakAt(p.x, p.y, 1) }) }))
    const ringW = trs.map((t) => { const i = t.dense.findIndex((p) => p.s >= t.len / 2), a = t.dense[Math.max(0, i - 2)], b = t.dense[Math.min(t.dense.length - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return widthAt(t.dense[i].x, t.dense[i].y, (b.x - a.x) / d, (b.y - a.y) / d) })
    const ringProf = trs.map((t) => { const out = []; for (let sv = 1; sv <= t.len + 9; sv += 3) out.push(crossPeak(t, idxAt(t, sv))); return out })
    const ringLevels = trs.map((t) => Math.max(...[1 / 3, 1 / 2, 2 / 3].map((f) => levels(t, idxAt(t, Math.max(2, t.len * f))))))
    G.shoot('both')
    const bothProf = trs.map((t) => { const out = []; for (let sv = 1; sv <= t.len + 9; sv += 3) out.push(crossPeak(t, idxAt(t, sv))); return out })
    const both = trs.map((t) => ({ head: Math.max(0, ...t.dense.filter((p) => p.s >= 1 && p.s <= 4).map((p) => peakAt(p.x, p.y, 1))), pts: [1 / 6, 0.5, 5 / 6].map((f) => { const p = t.dense.reduce((b, q) => (Math.abs(q.s - f * t.len) < Math.abs(b.s - f * t.len) ? q : b), t.dense[0]); return peakAt(p.x, p.y, 1) }) }))
    G.shoot('tails')
    const tailLevels = trs.map((t) => Math.max(...[1 / 6, 1 / 4, 1 / 3].map((f) => levels(t, idxAt(t, Math.max(1.5, t.len * f))))))
    const tailW = trs.map((t) => { const i = t.dense.findIndex((p) => p.s >= t.len / 6), a = t.dense[Math.max(0, i - 2)], b = t.dense[Math.min(t.dense.length - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return widthAt(t.dense[i].x, t.dense[i].y, (b.x - a.x) / d, (b.y - a.y) / d) })
    return trs.map((t, i) => ({ name: t.name, ramp: t.ramp, len: t.len, ratio: ring[i].head ? both[i].head / ring[i].head : 0, widthRatio: ringW[i] ? tailW[i] / ringW[i] : 0, ringW: ringW[i], tailW: tailW[i], prof: bothProf[i], rprof: ringProf[i], ringLevels: ringLevels[i], tailLevels: tailLevels[i] }))
  }, host)
  await ctx.close(); return r
}
// Amendment 6 (labelled): the width limit is 1.8 times the ring (it was 2.5). Max's baked values make the outer ring 2 css px and the tails 3.6 css px times their size (1.1 to 1.7): Uranus is 1.98 times its ring. A tail at the ring's width and colour is 0.85 to 1.1 times and still fails.
const t6ok = (rows) => rows.length > 0 && rows.every((r) => r.ratio >= 1.8 && r.widthRatio >= 1.8)
// S1 (amendment 5, replaces the T6 step ratios): the luminance profile along the tail, every 3 css px, never rises away from the body (5% of the head excess tolerated) and no step between neighbours is over 25% of the head excess over the ring; the 25% rule is for tails of 24 px and over (a 3 px step on a shorter tail is a quarter of its length).
const s1 = (r) => { const ex = r.prof[0] - r.rprof[0], p = r.prof.map((v, k) => v - r.rprof[k]); /* the excess over the ring beside it, so the ring's own sampling ripple cancels */ let rise = 0, step = 0; for (let k = 1; k < p.length; k++) { rise = Math.max(rise, p[k] - p[k - 1]); step = Math.max(step, p[k - 1] - p[k]) } return { ex, rise: rise / ex, step: step / ex, ok: ex > 0 && rise <= 0.05 * ex && (r.len < 24 || step <= 0.25 * ex) } }
const s2 = (r) => r.ringLevels >= 3 && r.tailLevels >= 3
const t6line = (rows) => rows.map((r) => { const q = s1(r); return `${r.name} head ${r.ratio.toFixed(2)}x ring, width ${r.widthRatio.toFixed(2)}x (${r.tailW.toFixed(2)} / ${r.ringW.toFixed(2)} px), S1 rise ${q.rise.toFixed(2)} max step ${q.step.toFixed(2)} of the head excess, S2 levels ring ${r.ringLevels} tail ${r.tailLevels}` }).join('; ')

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
  // T6, S1, S2 (planets, then each moon view)
  const sets = [['planets', (await tailMetrics(B.url)).filter((r) => r.ramp >= 0.95)]]
  for (const host of ['Jupiter', 'Earth']) sets.push([`${host} moons view`, (await tailMetrics(B.url, host)).filter((r) => r.ramp >= 0.95)])
  for (const [nm, rows] of sets) {
    console.log(`  ${nm}: ` + t6line(rows))
    if (process.env.BRDBG) for (const r of rows) console.log('    profile ' + r.name + ' both ' + r.prof.map((v) => (v * 1000).toFixed(0)).join(' ') + ' | ring ' + r.rprof.map((v) => (v * 1000).toFixed(0)).join(' '))
    check(`T6 ${nm}: tail head at least 1.8x the ring beside it (relative luminance) and tail width at least 1.8x the ring (amendment 6)`, t6ok(rows), t6line(rows))
    check(`S1 ${nm}: the luminance along each tail never rises away from the body and no 3 px step is over 25% of the head excess (tails of 24 px and over)`, rows.length > 0 && rows.every((r) => s1(r).ok), '')
    check(`S2 ${nm}: across a ring and across a tail there are at least 3 distinct luminance levels (antialiased edges)`, rows.length > 0 && rows.every(s2), '')
  }
  const ctlRows = async (key, port) => (await tailMetrics((await srv(opt(key), port)).url)).filter((r) => r.ramp >= 0.95)
  if (opt('--ctl-ring')) { const o = await ctlRows('--ctl-ring', 4534); check('CONTROL T6: a tail drawn at the ring width and colour FAILS', !t6ok(o), t6line(o)) }
  if (opt('--ctl-steps')) { const o = await ctlRows('--ctl-steps', 4535); check('CONTROL S1: the old three-step tail FAILS', !o.every((r) => s1(r).ok), t6line(o)) }
  if (opt('--ctl-uniform')) { const o = await ctlRows('--ctl-uniform', 4536); check('CONTROL S1: a tail of uniform opacity (it ends abruptly) FAILS', !o.every((r) => s1(r).ok), t6line(o)) }
  if (opt('--ctl-hard')) { const o = await ctlRows('--ctl-hard', 4537); check('CONTROL S2: a hard-edged line FAILS', !o.every(s2), t6line(o)) }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
