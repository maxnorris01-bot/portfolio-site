// SatPOV v2 A14a gate: the distance shells on the way out (S1 to S3, S5). Recorded frame by frame with the injected clock (flightrec.mjs).
//  Shells (one active band + the final shell, meshes in the three.js scene): system to Voyager 2, system to Voyager 1, system to New Horizons, Jupiter to Voyager 2.
//  None: Voyager 2 to Sun, Voyager 2 to Jupiter, Voyager 2 to system, Voyager 1 to Sun, New Horizons to Earth, Jupiter to Saturn, Earth to Mars; none at rest; none under prefers-reduced-motion; none in the pan or the hold of any flight.
//  CONTROL: the b51ecfe tree (A13 head) draws spheres in the pan and on inbound flights, so it must FAIL the S1 check.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/shells.mjs --a13 <tree at b51ecfe>
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const A13 = opt('--a13')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
import { FLIGHTS, EXTRA, record as rec0 } from './flightrec.mjs'
const results = [], errors = [], servers = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f1 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(1)), f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2)), f3 = (x) => Number(x).toFixed(3)
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA14a/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const URL_CUR = await serve(root, 4731), URL_A13 = A13 ? await serve(A13, 4732) : null
const record = (url, fl, extra, ctxOpts) => rec0(browser, errors, OURS, url, fl, extra, ctxOpts)
const by = (id) => [...FLIGHTS, ...EXTRA].find((f) => f.id === id)
const WITH = ['System view to Voyager 2', 'System view to Voyager 1', 'System view to New Horizons', 'Jupiter to Voyager 2']
const WITHOUT = ['Voyager 2 to Sun', 'Voyager 2 to Jupiter', 'Voyager 2 to system', 'Voyager 1 to Sun', 'New Horizons to Earth', 'Jupiter to Saturn', 'Earth to Mars']
const lum = (rgb) => { const v = rgb.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
const cr = (A, B) => (Math.max(lum(A), lum(B)) + 0.05) / (Math.min(lum(A), lum(B)) + 0.05), parse = (s) => (s.match(/[\d.]+/g) || []).map(Number)
// text against its own backing (the backing is dark and 85% opaque: worst case over white or black sky behind it)
const worstContrast = (css) => { const fg = parse(css.color).slice(0, 3), bg = parse(css.bg), al = bg[3] ?? 1, over = (a) => bg.slice(0, 3).map((x, i) => x * al + a[i] * (1 - al)); return Math.min(cr(fg, over([255, 255, 255])), cr(fg, over([0, 0, 0]))) }
const phaseOf = (r, x) => (!r.plan ? 'travel' : x.t < r.plan.pan ? 'pan' : x.t < r.plan.pan + r.plan.hold ? 'hold' : 'travel')
const drawn = (x) => !!x.sh && x.sh.on && ((x.sh.bands?.length ?? 0) > 0 || (x.sh.meshes ?? 0) > 0 || x.sh.onScreen >= 8)
try {
  const runs = {}; for (const id of [...WITH, ...WITHOUT]) runs[id] = await record(URL_CUR, by(id), '')
  const W = WITH.map((id) => ({ id, r: runs[id] })), N = WITHOUT.map((id) => ({ id, r: runs[id] }))
  // S1
  const pre = W.map(({ id, r }) => ({ id, n: r.rec.filter((x) => phaseOf(r, x) !== 'travel').length, bad: r.rec.filter((x) => phaseOf(r, x) !== 'travel' && drawn(x)).length }))
  check(`S1 zero shell frames in the pan and the hold of the flights that have shells (frames in pan and hold, frames with shells): ${pre.map((x) => `${x.id} ${x.n}, ${x.bad}`).join('; ')}`, pre.every((x) => x.n > 100 && x.bad === 0))
  const none = N.map(({ id, r }) => ({ id, n: r.rec.length, bad: r.rec.filter(drawn).length, pan: r.rec.filter((x) => phaseOf(r, x) === 'pan').length }))
  check(`S1 zero shell frames, including the pan, on inbound and other flights (frames, frames with shells, pan frames): ${none.map((x) => `${x.id} ${x.n}, ${x.bad}, ${x.pan}`).join('; ')}`, none.every((x) => x.n > 100 && x.bad === 0))
  const inTravel = W.map(({ id, r }) => ({ id, n: r.rec.filter((x) => phaseOf(r, x) === 'travel' && drawn(x)).length, all: r.rec.filter((x) => phaseOf(r, x) === 'travel').length }))
  check(`S1 the shells are drawn during the travel of outbound flights (frames with shells of frames in the travel): ${inTravel.map((x) => `${x.id} ${x.n}/${x.all}`).join('; ')}`, inTravel.every((x) => x.n > 60))
  // S2: one active band + the final shell
  const act = W.map(({ id, r }) => { let maxAct = 0, maxAll = 0, goneBad = 0, finalMissing = 0; for (const x of r.rec) { if (!x.sh?.on) continue; const b = x.sh.bands, a = b.filter((q) => !q.final && !q.gone).length; maxAct = Math.max(maxAct, a); maxAll = Math.max(maxAll, b.length); if (b.some((q) => q.gone) && !x.sh.flashing) goneBad++; if (!b.some((q) => q.final)) finalMissing++ } return { id, maxAct, maxAll, goneBad, finalMissing } })
  check(`S2 at most one active band plus the final shell in any frame (most active bands, most shells drawn including the band being passed for its 0.3 s, frames with a passed band outside its 0.3 s, frames without the final shell): ${act.map((x) => `${x.id} ${x.maxAct}, ${x.maxAll}, ${x.goneBad}, ${x.finalMissing}`).join('; ')}`, act.every((x) => x.maxAct <= 1 && x.maxAll <= 3 && x.goneBad === 0 && x.finalMissing === 0))
  // radii: round numbers, 30 AU out to the destination
  const rad = W.map(({ id, r }) => { const R = r.rec.find((x) => x.sh?.radii?.length)?.sh.radii ?? r.rec.map((x) => x.sh?.radii).find((q) => q?.length) ?? []; return { id, R } })
  check(`S2 band radii are round numbers (multiples of 5, of 10 from 60 AU out), above 30 AU and inside the target's distance: ${rad.map((x) => `${x.id} [${x.R.join(', ')}]`).join('; ')}`, rad.every((x) => x.R.length >= 1 && x.R.every((v) => v > 30 && v % 5 === 0 && (v < 60 || v % 10 === 0))))
  // crossings and strength per band
  const cr0 = W.map(({ id, r }) => { const times = []; let prev = null; for (const x of r.rec) { const g = x.sh?.bands?.find((q) => q.gone); if (g && !prev) times.push({ R: g.R, t: x.t }); prev = g ?? null } return { id, times, r } })
  const sysV2 = cr0.find((x) => x.id === 'System view to Voyager 2'), tr0 = sysV2.r.plan.pan + sysV2.r.plan.hold, T = sysV2.r.plan.travel
  const gaps = sysV2.times.slice(1).map((c, i) => c.t - sysV2.times[i].t)
  check(`S2 system view to Voyager 2 crosses 4 to 6 bands (crossing times as a share of the travel: ${sysV2.times.map((c) => `${c.R} AU at ${f1(((c.t - tr0) / T) * 100)}%`).join(', ')}; gaps in s ${gaps.map((g) => f2(g / 1000)).join(', ')}; longest/shortest ${f2(Math.max(...gaps) / Math.min(...gaps))})`, sysV2.times.length >= 4 && sysV2.times.length <= 6 && Math.max(...gaps) / Math.min(...gaps) <= 3)
  const cnt = cr0.map((x) => `${x.id} ${x.times.length}`).join('; ')
  check(`S2 every flight with shells crosses at least 1 band (crossings: ${cnt})`, cr0.every((x) => x.times.length >= 1))
  const mono = W.map(({ id, r }) => { const by2 = new Map(); let ok = true, lo = 1, hi = 0; for (const x of r.rec) { if (!x.sh?.on) continue; for (const b of x.sh.bands) { if (b.gone) continue; lo = Math.min(lo, b.s); hi = Math.max(hi, b.s); const a = by2.get(b.R); if (a !== undefined && b.s < a - 1e-9) ok = false; by2.set(b.R, b.s) } } return { id, ok, lo, hi } })
  check(`S2 strength never decreases while the same band is active and stays within 0 to 1 (lowest, highest): ${mono.map((x) => `${x.id} ${f2(x.lo)}..${f2(x.hi)}${x.ok ? '' : ' FALLS'}`).join('; ')}`, mono.every((x) => x.ok && x.lo >= 0 && x.hi <= 1))
  const startS = W.map(({ id, r }) => { const first = new Map(); for (const x of r.rec) { if (!x.sh?.on) continue; for (const b of x.sh.bands) if (!b.gone && !b.final && !first.has(b.R)) first.set(b.R, b.s) } const v = [...first.entries()]; return { id, v } })
  const sCross = startS.find((x) => x.id === 'System view to Voyager 2').v.slice(1)
  check(`S2 after a crossing the next band starts barely visible (strength when it first appears, bands after the first, system view to Voyager 2): ${sCross.map(([R, s]) => `${R} AU ${f2(s)}`).join(', ')}`, sCross.length >= 2 && sCross.every(([, s]) => s <= 0.1))
  const forms = W.map(({ id, r }) => { let worst = 0, n = 0; for (const x of r.rec) { if (!x.sh?.on || x.sh.alpha < 0.999) continue; for (const b of x.sh.bands) { if (b.gone) continue; n++; worst = Math.max(worst, Math.abs(b.fill - (0.04 + 0.34 * b.s)), Math.abs(b.line - (0.18 + 0.75 * b.s)), Math.abs(b.px - (1 + 1.3 * b.s)), Math.abs(b.label - (0.35 + 0.65 * b.s))) } } return { id, n, worst } })
  check(`S2 fill edge opacity 4% + 34% x s, line 18% + 75% x s, line width 1 + 1.3 px x s, label 35% + 65% x s at full fade (frames checked, largest difference): ${forms.map((x) => `${x.id} ${x.n}, ${x.worst.toExponential(1)}`).join('; ')}`, forms.every((x) => x.n > 100 && x.worst < 1e-6))
  const fin = W.map(({ id, r }) => { const f = r.rec.filter((x) => x.sh?.on && x.sh.alpha > 0.999).map((x) => x.sh.bands.find((b) => b.final)).filter(Boolean), tail = r.rec.filter((x) => phaseOf(r, x) === 'travel' && x.sh?.on).slice(-3).map((x) => x.sh.bands.find((b) => b.final)?.s ?? 0); return { id, first: f[0]?.fill ?? 0, tail: Math.min(...tail) } })
  check(`S2 the final shell is faint all the way (fill edge about 12% at first) and at full strength on arrival (strength over the last 3 frames of the travel): ${fin.map((x) => `${x.id} ${f1(x.first * 100)}%, ${f2(x.tail)}`).join('; ')}`, fin.every((x) => Math.abs(x.first - 0.12) <= 0.02 && x.tail >= 0.97))
  // crossing brightening
  const flash = W.map(({ id, r }) => { let runsN = 0, prev = false, len = 0, longest = 0, shortest = 99, worst = 0, base = null; for (let i = 0; i < r.rec.length; i++) { const f = !!r.rec[i].sh?.flashing; if (f && !prev) { runsN++; len = 0; const pb = r.rec[i - 1]?.sh?.bands?.find((b) => !b.final && !b.gone); const g = r.rec[i].sh.bands.find((b) => b.gone); base = g ? g.line / (r.rec[i].sh.flash || 1) : null; void pb } if (f) { len++; const g = r.rec[i].sh.bands.find((b) => b.gone); if (g && base) worst = Math.max(worst, g.line / base - 1) } if (!f && prev) { longest = Math.max(longest, len); shortest = Math.min(shortest, len) } prev = f } return { id, runsN, longest, shortest, worst } })
  check(`S2 a crossing is one soft brightening of 0.3 s of at most 25% (brightenings, frames of 1/60 s longest and shortest, largest rise over the band's own opacity; 18 frames = 0.3 s): ${flash.map((x) => `${x.id} ${x.runsN}, ${x.longest}/${x.shortest}, ${f1(x.worst * 100)}%`).join('; ')}`, flash.every((x) => x.runsN >= 1 && x.longest <= 20 && x.shortest >= 15 && x.worst <= 0.25 + 1e-6))
  // S3 look
  const meshes = W.map(({ id, r }) => ({ id, min: Math.min(...r.rec.filter((x) => x.sh?.on && x.sh.alpha > 0.999).map((x) => x.sh.meshes)), max: Math.max(...r.rec.map((x) => x.sh?.meshes ?? 0)) }))
  const src = readFileSync(root + '/src/satpov2/shells.ts', 'utf8')
  check(`S3 the shells are meshes in the three.js scene, not 2D overlay drawing (meshes drawn per frame, fewest and most; shells.ts has no 2D context, no graticule: ${!/getContext|LineSegments|graticule\(/.test(src.replace(/\/\/.*$/gm, '')) ? 'true' : 'false'}): ${meshes.map((x) => `${x.id} ${x.min}..${x.max}`).join('; ')}`, meshes.every((x) => x.min >= 1 && x.max <= 3) && !/getContext|LineSegments|graticule\(/.test(src.replace(/\/\/.*$/gm, '')) && /ShaderMaterial/.test(src) && /THREE\.Mesh/.test(src))
  const labs = W.map(({ id, r }) => { const f = r.rec.filter((x) => x.labelCss?.length); return { id, n: f.length, c: f.length ? Math.min(...f.flatMap((x) => x.labelCss.map(worstContrast))) : 0, ov: r.rec.filter((x) => x.overlap).length, texts: [...new Set(f.flatMap((x) => x.labelCss.map((l) => l.text)))].join(' ') } })
  check(`S3 labels have at least 4.5:1 contrast (text on its dark backing, worst over white or black sky) and never overlap a button, card, the credit, the target label or each other (frames with a label, contrast, overlapping frames, labels seen): ${labs.map((x) => `${x.id} ${x.n} frames, ${f1(x.c)}:1, ${x.ov} overlapping, "${x.texts}"`).join('; ')}`, labs.every((x) => x.n > 60 && x.c >= 4.5 && x.ov === 0))
  const place = W.map(({ id, r }) => { const f = r.rec.filter((x) => x.sh?.labels?.length), ls = f.flatMap((x) => x.sh.labels), onLine = ls.filter((l) => Math.abs(l.rot) > 0.01).length; return { id, hi: Math.max(...ls.map((l) => (l.rect[1] + l.rect[3]) / 2)), onLine, all: ls.length, h: r.h } })
  check(`S3 labels sit in the upper part of the screen (lowest label centre in px of ${place[0].h}; labels rotated along a visible line / all labels): ${place.map((x) => `${x.id} ${Math.round(x.hi)} px, ${x.onLine}/${x.all}`).join('; ')}`, place.every((x) => x.hi <= x.h * 0.5 && x.onLine > 0))
  // fade at arrival, rest, calm
  const fadeOut = W.map(({ id, r }) => ({ id, late: r.after.filter((x) => x.t > 540 && x.on).length, early: r.after.filter((x) => x.t <= 100 && x.on).length }))
  check(`S1 the shells fade out within 0.5 s after arrival (frames still drawn later than 0.54 s; frames drawn in the first 0.1 s): ${fadeOut.map((x) => `${x.id} ${x.late}, ${x.early}`).join('; ')}`, fadeOut.every((x) => x.late === 0))
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); await p.goto(`${URL_CUR}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
    const sys = await p.evaluate(() => { let on = 0; for (let i = 0; i < 40; i++) { window.__T += 1000 / 60; window.M.draw(); if (window.__craft.shells?.on) on++ } return { on, shells: !!window.__craft.shells, label: !!document.querySelector('.sp2-shell-label:not([hidden])') } }); await ctx.close()
    check(`S1 none at rest in the whole-system view (40 frames; frames with shells ${sys.on}, a label showing ${sys.label})`, sys.on === 0 && sys.shells && !sys.label) }
  const calm = await record(URL_CUR, by('System view to Voyager 2'), '', { reducedMotion: 'reduce' })
  check(`S1 none under prefers-reduced-motion (frames with shells in a system view to Voyager 2 flight: ${calm.rec.filter(drawn).length} of ${calm.rec.length})`, calm.rec.length > 10 && calm.rec.every((x) => !drawn(x)))
  const rest = W.map(({ id, r }) => ({ id, on: r.after.filter((x) => x.t > 700 && x.on).length, n: r.after.filter((x) => x.t > 700).length }))
  check(`S1 none at rest after a flight, 0.7 s on (frames with shells): ${rest.map((x) => `${x.id} ${x.on} of ${x.n}`).join('; ')}`, rest.every((x) => x.on === 0 && x.n > 20))
  // star ratio: a frame with a band at full strength, shells on against the layer switched off
  { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage(); await p.goto(`${URL_CUR}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=1280&h=720&dpr=1`); await p.waitForFunction(() => window.__craft?.live?.length >= 10 && window.CH, null, { timeout: 90000 })
    await p.evaluate(() => { const M = window.M; M.back(); for (let i = 0; i < 200 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() } while (M.flying) { window.__T += 1000 / 60; M.draw() } for (let i = 0; i < 60; i++) { window.__T += 1000 / 60; M.draw() }; window.__craft.select('voyager-2'); document.querySelector('.sp2-ccard .sp2-cnav').click(); for (let i = 0; i < 120 && !M.flying; i++) { window.__T += 1000 / 60; M.draw() } })
    const grab = async () => { await p.evaluate(() => { window.M.draw(); const gl = window.M.view.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }); await p.waitForTimeout(400) /* A14a: wait for the software GPU to finish the frame (the first queue run of this check caught a half-drawn frame: 28%) */; const buf = await p.screenshot({ clip: { x: 0, y: 48, width: 940, height: 640 } }); return p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < c.width - 1; x++) { const i = (y * c.width + x) * 4, L = (q) => 0.3 * d[q] + 0.59 * d[q + 1] + 0.11 * d[q + 2], v = L(i); if (v > 100 && v >= L(i - 4) && v >= L(i + 4) && v >= L(i - c.width * 4) && v >= L(i + c.width * 4) && x > 4 && y > 4 && x < c.width - 5 && y < c.height - 5) { let m = 0; for (const [dx, dy] of [[-4, -4], [0, -4], [4, -4], [-4, 0], [4, 0], [-4, 4], [0, 4], [4, 4]]) m += L(i + dx * 4 + dy * c.width * 4); if (v - m / 8 > 45) n++ } } return n }, buf.toString('base64')) }
    const out = []
    for (const target of [0.9, 0.5]) { // the band at strength 0.9, then the final shell near arrival
      await p.evaluate((target) => { const M = window.M; let n = 0; while (M.flying && n++ < 4000) { window.__T += 1000 / 60; M.draw(); const s = window.__craft.shells; const b = s.on && s.bands.find((q) => !q.final && !q.gone); if (target === 0.9 ? b && b.s >= 0.9 && s.alpha > 0.99 : s.bands.some((q) => q.final && q.s > 0.97)) break } M.draw() }, target)
      const sh = await p.evaluate(() => JSON.parse(JSON.stringify(window.__craft.shells))), on = await grab()
      await p.evaluate(() => { window.__craft.setShells(false); window.M.draw() }); const off = await grab(); await p.evaluate(() => { window.__craft.setShells(true); window.M.draw() })
      out.push({ what: target === 0.9 ? 'band at strength ' + f2(sh.bands.find((q) => !q.final && !q.gone)?.s ?? 0) : 'final shell at ' + f2(sh.bands.find((q) => q.final)?.s ?? 0), on, off, ratio: off ? on / off : 0 }) }
    await ctx.close()
    check(`S3 stars stay readable: star count with a band at full strength at least 80% of the same frame with the shell layer off (${out.map((x) => `${x.what}: ${x.on} against ${x.off} = ${f1(x.ratio * 100)}%`).join('; ')})`, out.length === 2 && out.every((x) => x.off > 200 && x.ratio >= 0.8)) }
  // S5 the wire back-up
  const defaultReq = Object.values(runs).flatMap((r) => r.reqs).filter((u) => /shells-wire/.test(u)).length
  check(`S5 in the default mode shells-wire is never loaded (requests for it across ${Object.keys(runs).length} flights: ${defaultReq})`, defaultReq === 0)
  const wv = await record(URL_CUR, by('System view to Voyager 2'), '?wire'), wn = await record(URL_CUR, by('Voyager 2 to Sun'), '?wire'), wp = await record(URL_CUR, by('Jupiter to Saturn'), '?wire')
  const wOn = wv.rec.filter((x) => x.sh && x.sh.on && x.sh.onScreen >= 8 && phaseOf(wv, x) === 'travel').length, wPre = wv.rec.filter((x) => phaseOf(wv, x) !== 'travel' && x.sh?.on).length
  check(`S5 with ?shells=wire the graticule spheres appear on system view to Voyager 2 (frames of the travel with graticule on screen: ${wOn}; in the pan and hold: ${wPre}; wire module requested: ${wv.reqs.filter((u) => /shells-wire/.test(u)).length})`, wOn > 60 && wPre === 0 && wv.reqs.some((u) => /shells-wire/.test(u)))
  check(`S5 with ?shells=wire none appear on Voyager 2 to Sun (frames with spheres: ${wn.rec.filter((x) => x.sh?.on).length} of ${wn.rec.length}, pan frames ${wn.rec.filter((x) => phaseOf(wn, x) === 'pan').length}) nor on Jupiter to Saturn (${wp.rec.filter((x) => x.sh?.on).length} of ${wp.rec.length})`, wn.rec.length > 100 && wn.rec.every((x) => !x.sh?.on) && wp.rec.every((x) => !x.sh?.on))
  // control: the A13 head draws spheres in the pan and on inbound flights
  if (URL_A13) { const bad = []; for (const id of ['System view to Voyager 2', 'Voyager 2 to Sun', 'Voyager 2 to system']) { const c = await record(URL_A13, by(id), ''); bad.push({ id, pre: c.rec.filter((x) => phaseOf(c, x) !== 'travel' && x.sh?.on).length, n: c.rec.filter((x) => x.sh?.on).length, all: c.rec.length }) }
    check(`CONTROL the b51ecfe tree (A13 head) draws spheres in the pan and hold or on inbound flights and FAILS S1 (frames with spheres in the pan or hold; in all, of frames): ${bad.map((x) => `${x.id} ${x.pre}; ${x.n} of ${x.all}`).join('; ')}`, bad.some((x) => x.pre > 0 || (x.id !== 'System view to Voyager 2' && x.n > 0))) }
  else check('CONTROL needs --a13 <tree at b51ecfe>', false)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
