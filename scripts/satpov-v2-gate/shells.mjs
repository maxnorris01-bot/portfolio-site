// SatPOV v2 A13 gate, T5: the distance spheres (concentric spheres on the Sun at 40, 80, 160 and 320 AU, a graticule on each; the one being approached has a faint gradient tint). Recorded frame by frame with the injected clock:
//   system view to Voyager 2, system view to Voyager 1, system view to New Horizons, Jupiter to Voyager 2, Voyager 2 to Jupiter (inbound).
// (a) in at least 95% of the frames where the camera is beyond 30 AU from the Sun, graticule lines are on screen, whichever way the flight goes (the spheres' graticule vertices that project inside the viewport, at least 8);
// (b) the fill progress (log-distance fraction between neighbouring spheres) is within 0 to 1 and never falls while the same sphere is the one approached; the fill is never over 10% opaque; (c) the approached sphere's label has at least 4.5:1 contrast
// (worst case over white or black) and never overlaps the chip bar, a button, a card, the credit or the target's label; (d) a crossing is one soft brightening of 0.3 s, at most 25% of the sphere's line opacity; (e) fade: none under 30 AU for more than half a second,
// full beyond 40 AU; (f) absent in the whole-system view, on flights between planets (Jupiter to Saturn, Juno to JWST), and at rest after a long-haul flight; (g) none under prefers-reduced-motion.
// Control: the 4caa411 tree has no spheres and must FAIL (a).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/shells.mjs --a10 <tree at 4caa411>
import { createRequire } from 'node:module'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const A10 = opt('--a10')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
import { FLIGHTS, EXTRA, record as rec0 } from './flightrec.mjs'
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1)), f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2)), f3 = (x) => Number(x).toFixed(3)
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA13/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4721), URL_A10 = A10 ? await serve(A10, 4722) : null
const record = (url, fl, extra, ctxOpts) => rec0(browser, errors, OURS, url, fl, extra, ctxOpts)
const by = (id) => [...FLIGHTS, ...EXTRA].find((f) => f.id === id)
const LONG = ['System view to Voyager 2', 'System view to Voyager 1', 'System view to New Horizons', 'Jupiter to Voyager 2', 'Voyager 2 to Jupiter'], OTHER = ['Jupiter to Saturn', 'Juno to JWST', 'Earth to Mars']
const lum = (rgb) => { const v = rgb.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
const cr = (A, B) => (Math.max(lum(A), lum(B)) + 0.05) / (Math.min(lum(A), lum(B)) + 0.05), parse = (s) => (s.match(/[\d.]+/g) || []).map(Number)
const worstContrast = (css) => { const fg = parse(css.color).slice(0, 3), bg = parse(css.bg), al = bg[3] ?? 1, over = (a) => bg.slice(0, 3).map((x, i) => x * al + a[i] * (1 - al)); return Math.min(cr(fg, over([255, 255, 255])), cr(fg, over([0, 0, 0]))) }
try {
  const runs = []; for (const id of LONG) runs.push({ id, r: await record(URL_CUR, by(id), '') })
  const far = (r) => r.rec.filter((x) => x.sunD > 30)
  const frac = runs.map(({ id, r }) => { const f = far(r), on = f.filter((x) => x.sh && x.sh.on && x.sh.onScreen >= 8); return { id, n: f.length, on: on.length, p: f.length ? on.length / f.length : 0, all: r.rec.length, min: Math.min(...f.map((x) => x.sh?.onScreen ?? 0)) } })
  check(`T5 graticule lines are on screen in at least 95% of the frames beyond 30 AU (frames on screen / frames beyond 30 AU, the fewest graticule vertices in view): ${frac.map((x) => `${x.id} ${x.on}/${x.n} = ${f1(x.p * 100)}%, min ${x.min}`).join('; ')}`, frac.every((x) => x.n > 30 && x.p >= 0.95))
  const mono = runs.map(({ id, r }) => { let ok = true, lo = 1, hi = 0; for (let i = 1; i < r.rec.length; i++) { const a = r.rec[i - 1].sh, b = r.rec[i].sh; if (!a || !b || !b.on) continue; lo = Math.min(lo, b.p); hi = Math.max(hi, b.p); if (a.on && a.approached === b.approached && b.p < a.p - 1e-9) ok = false } return { id, ok, lo, hi } })
  check(`T5 fill progress is within 0 to 1 and never falls while the same sphere is approached (lowest, highest): ${mono.map((x) => `${x.id} ${f2(x.lo)}..${f2(x.hi)}${x.ok ? '' : ' FALLS'}`).join('; ')}`, mono.every((x) => x.ok && x.lo >= 0 && x.hi <= 1))
  const fills = runs.map(({ id, r }) => ({ id, max: Math.max(0, ...r.rec.map((x) => x.sh?.fill ?? 0)) }))
  check(`T5 the fill is never over 10% opaque, and the approached sphere's tint does grow (largest fill opacity per flight): ${fills.map((x) => `${x.id} ${f1(x.max * 100)}%`).join('; ')}`, fills.every((x) => x.max <= 0.1 + 1e-9) && fills.filter((x) => x.max > 0.02).length >= 4)
  const labs = runs.map(({ id, r }) => { const f = r.rec.filter((x) => x.labelCss); return { id, n: f.length, c: f.length ? Math.min(...f.map((x) => worstContrast(x.labelCss))) : 0, ov: r.rec.filter((x) => x.overlap).length, texts: [...new Set(f.map((x) => x.labelCss.text))].join(' ') } })
  check(`T5 the approached sphere's label is on screen with at least 4.5:1 contrast (worst over white or black) and never overlaps the target label, a button, a card, the chip bar or the credit (frames with a label, contrast, overlapping frames, labels seen): ${labs.map((x) => `${x.id} ${x.n} frames, ${f1(x.c)}:1, ${x.ov} overlapping, "${x.texts}"`).join('; ')}`, labs.every((x) => x.n > 30 && x.c >= 4.5 && x.ov === 0))
  const place = runs.map(({ id, r }) => { const f = r.rec.filter((x) => x.sh?.label), up = f.length ? Math.max(...f.map((x) => x.sh.label[1])) : 999, cen = f.length ? Math.max(...f.map((x) => Math.abs((x.sh.label[0] + x.sh.label[2]) / 2 - r.w / 2))) : 999; return { id, up, cen, h: r.h, w: r.w } })
  check(`T5 the label sits near the upper centre of the view (lowest it gets, in px from the top of ${place[0].h}; furthest from the centre line in px of ${place[0].w}): ${place.map((x) => `${x.id} ${Math.round(x.up)} px, ${Math.round(x.cen)} px`).join('; ')}`, place.every((x) => x.up <= x.h * 0.35 && x.cen <= x.w * 0.2))
  // crossings: one soft brightening of 0.3 s, at most 25%
  // the crossings expected: the radii the camera passes while the spheres are drawn (beyond 30 AU)
  const cross = runs.map(({ id, r }) => { const f = r.rec.filter((x) => x.sh?.on), want = [40, 80, 160, 320].filter((R) => { const d = r.rec.map((x) => x.sunD); return Math.min(...d) < R && Math.max(...d) > R && R > 30 }).length; let runsN = 0, prev = false, len = 0, longest = 0; for (const x of f) { const fl = x.sh.flashing > 0; if (fl && !prev) { runsN++; len = 0 } if (fl) len++; longest = Math.max(longest, len); prev = fl } return { id, n: runsN, want, longest } })
  check(`T5 a crossing is one soft brightening of 0.3 s (crossings seen of those expected, longest in frames of 1/60 s; 18 frames = 0.3 s): ${cross.map((x) => `${x.id} ${x.n} of ${x.want}, ${x.longest} frames`).join('; ')}`, cross.every((x) => x.n === x.want && (x.want === 0 || (x.longest <= 20 && x.longest >= 14))))
  // per sphere: the rise of its line opacity over a brightening, against the frame before it starts
  const flashes = runs.map(({ id, r }) => { let worst = 0; for (let k = 0; k < 4; k++) { let base = null; for (let i = 1; i < r.rec.length; i++) { const a = r.rec[i - 1].sh, b = r.rec[i].sh; if (!a || !b) continue; if (b.flash[k] > 0 && !(a.flash[k] > 0)) base = a.lines[k]; if (b.flash[k] > 0 && base) worst = Math.max(worst, b.lines[k] / base - 1) } } return { id, k: worst } })
  check(`T5 a crossing changes the sphere's line opacity by at most 25% (largest rise over the frame before the brightening starts): ${flashes.map((x) => `${x.id} ${f1(x.k * 100)}%`).join('; ')}`, flashes.every((x) => x.k <= 0.25 + 1e-6))
  // fade by distance from the Sun
  const fade = runs.map(({ id, r }) => { const inside = r.rec.filter((x) => x.sunD < 29), t0 = inside.length ? inside[0].t : null, late = inside.filter((x) => x.t - t0 > 500 && x.sh?.on).length, beyond = r.rec.filter((x, i) => x.sunD > 40 && x.t > 600 && i < r.rec.length - 2), full = beyond.length ? Math.min(...beyond.map((x) => x.sh?.alpha ?? 0)) : null; return { id, inside: inside.length, late, full } })
  check(`T5 faded out inside 30 AU (frames still drawn more than 0.5 s after the camera is under 29 AU) and full beyond 40 AU (lowest alpha there, not counting the last frames, where the fade out at arrival starts): ${fade.map((x) => `${x.id} ${x.late} of ${x.inside}, ${x.full == null ? 'no frames' : f2(x.full)}`).join('; ')}`, fade.every((x) => x.late === 0 && (x.full === null || x.full >= 0.99)))
  // absent elsewhere
  const others = []; for (const id of OTHER) others.push({ id, r: await record(URL_CUR, by(id), '') })
  const rest = runs.map(({ id, r }) => ({ id, on: r.after.filter((x) => x.t > 700 && x.on).length, n: r.after.filter((x) => x.t > 700).length }))
  check(`T5 absent on flights between planets (frames with spheres): ${others.map(({ id, r }) => `${id} ${r.rec.filter((x) => x.sh?.on).length} of ${r.rec.length}`).join('; ')}; absent at rest after a long-haul flight (frames 0.7 s on): ${rest.map((x) => `${x.id} ${x.on} of ${x.n}`).join('; ')}`, others.every(({ r }) => r.rec.every((x) => !x.sh?.on)) && rest.every((x) => x.on === 0 && x.n > 20))
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); await p.goto(`${URL_CUR}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
    const sys = await p.evaluate(() => { let on = 0; for (let i = 0; i < 40; i++) { window.__T += 1000 / 60; window.M.draw(); if (window.__craft.shells?.on) on++ } return { on, flying: window.M.flying, shells: !!window.__craft.shells, label: !!document.querySelector('.sp2-shell-label:not([hidden])') } }); await ctx.close()
    check(`T5 absent in the whole-system view at rest (40 frames; frames with spheres ${sys.on}, spheres layer built ${sys.shells}, a label showing ${sys.label})`, sys.on === 0 && sys.shells && !sys.label) }
  // reduced motion
  const calm = await record(URL_CUR, by('System view to Voyager 2'), '', { reducedMotion: 'reduce' })
  check(`T5 none under prefers-reduced-motion (frames with spheres in a 0.4 s system view to Voyager 2 flight: ${calm.rec.filter((x) => x.sh?.on).length} of ${calm.rec.length})`, calm.rec.every((x) => !x.sh?.on))
  // control: 4caa411 has no spheres
  if (URL_A10) { const c = await record(URL_A10, by('System view to Voyager 2'), ''), f = c.rec.filter((x) => x.sunD > 30), on = f.filter((x) => x.sh && x.sh.on && x.sh.onScreen >= 8).length
    check(`CONTROL the 4caa411 tree has no spheres and FAILS (a): graticule on screen in ${on} of ${f.length} frames beyond 30 AU in system view to Voyager 2 (needs 95%)`, !(f.length && on / f.length >= 0.95)) }
  else check('CONTROL needs --a10 <tree at 4caa411>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
