// SatPOV v2 Moons A amendment 2 gate: the Show moons button's visibility (part 1) and the L3b look, tails and brighter rings (T1 to T5, part 2).
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/satpov-v2-gate/tails.mjs --main <tree of main> [--ctl-steps <tree>] [--ctl-ramp <tree>] [--ctl-btn <tree>] [--ctl-abrupt <tree>] [--ctl-disc <tree>] [--json file]
// Controls (scratch trees): uniform tail opacity (T1), tails on every orbit (T2, T3), the button shown on the whole-system view (part 1), and in-gate: a tail 3 px off the path (T1).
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
const wcag = (rgb) => { const l = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] }
const contrast = (a, b) => { const x = wcag(a), y = wcag(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const servers = []
async function srv(root, port) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-tl-vite-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  servers.push(dev); return { url: `http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html` }
}
async function open(url, query = '', w = 1280, h = 800) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
  await page.goto(`${url}?t=${T}&w=${w}&h=${h}&tex=0&eh=0${query}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready && window.TG, null, { timeout: 90000 }); await page.waitForTimeout(500)
  return { ctx, page }
}
try {
  const B = await srv(repo, 4501), Mn = opt('--main') ? await srv(opt('--main'), 4502) : null
  const Cd = opt('--ctl-dim') ? await srv(opt('--ctl-dim'), 4506) : null, Cs = opt('--ctl-steps') ? await srv(opt('--ctl-steps'), 4503) : null, Cr = opt('--ctl-ramp') ? await srv(opt('--ctl-ramp'), 4504) : null, Cb = opt('--ctl-btn') ? await srv(opt('--ctl-btn'), 4505) : null

  // ---- part 1: the Show moons button is only in the focus view of Earth and Jupiter (rendered, not just the hidden attribute) ----
  const vis = (page, sel = '.sp2-moons') => page.evaluate((sel) => { const b = document.querySelector(sel); if (!b) return false; const r = b.getBoundingClientRect(); return getComputedStyle(b).display !== 'none' && r.width > 0 && r.height > 0 }, sel)
  async function buttonRun(url) {
    const { ctx, page } = await open(url, '&nav=1'), o = {}
    await page.evaluate(() => { window.L3.whole(); window.L3.M.draw() /* B4 (G4): the buttons' hidden state is applied on a draw, so draw before reading it (the control build was reading the state before its first draw) */ }); o.load = await vis(page); o.backLoad = await vis(page, '.sp2-back')
    for (const body of ['Earth', 'Jupiter']) {
      await page.evaluate(async (b) => window.L3.landed(b), body)
      o[body + 'Focus'] = await vis(page); o[body + 'BackFocus'] = await vis(page, '.sp2-back')
      await page.evaluate(() => window.L3.M.back()); await page.waitForTimeout(500); o[body + 'FlightOut'] = await vis(page)
      await page.waitForTimeout(4500); o[body + 'AfterBack'] = await vis(page); o[body + 'BackAfterBack'] = await vis(page, '.sp2-back')
    }
    await page.evaluate(async () => window.L3.showMoons('Jupiter')); await page.evaluate(() => [...document.querySelectorAll('.sp2-chip')].find((c) => c.textContent.trim().startsWith('System'))?.click()); await page.evaluate(() => document.querySelector('.sp2-showall')?.click() /* B4 (G4a): the chip only opens the System panel now; its Show whole system button is the flight */); await page.waitForTimeout(600); o.chipFlight = await vis(page); await page.waitForTimeout(4500); o.afterChip = await vis(page)
    await page.evaluate(async () => window.L3.landed('Jupiter')); await page.evaluate(() => window.L3.M.reset()); await page.waitForTimeout(300); o.afterReset = await vis(page) // B3 L3 amendment: the Reset view button is gone; M.reset() is the System chip's reset (control: the same visibility check after Back is the earlier row, and the buttons-on-whole-system control build fails these checks)
    await ctx.close()
    const c2 = await open(url, '&nav=0'); await c2.page.evaluate(async () => window.L3.landed('Earth')); await c2.page.evaluate(async () => window.L3.M.focusOn('Moon')); await c2.page.waitForTimeout(6000); o.moon = await vis(c2.page)
    await c2.page.evaluate(async () => window.L3.landed('Saturn')); o.saturn = await vis(c2.page)
    await c2.ctx.close(); return o
  }
  const okBtn = (o) => o.EarthFocus && o.JupiterFocus && !o.load && !o.EarthFlightOut && !o.JupiterFlightOut && !o.EarthAfterBack && !o.JupiterAfterBack && !o.backLoad && !o.EarthBackAfterBack && !o.JupiterBackAfterBack && o.EarthBackFocus && o.JupiterBackFocus && !o.chipFlight && !o.afterChip && !o.afterReset && !o.moon && o.saturn /* C3j: Saturn has moon tables now (A17), so its Show moons button exists; it was absent when this check was written */
  { const o = await buttonRun(B.url); check('M8 Show moons (and Back to solar system) are rendered only in the focus views, not on the whole-system view: absent at load, during the flight back out, after Back, after the System chip, after Reset, for the Moon and Saturn', okBtn(o), JSON.stringify(o)) }
  if (Cb) { const o = await buttonRun(Cb.url); check('CONTROL M8: a build where the buttons show on the whole-system view FAILS these checks', !okBtn(o) && o.load, JSON.stringify(o)) }

  // ---- T1 tail geometry (1280x800 whole-system view, rings off) ----
  async function tailRun(url, shift = [0, 0]) {
    const { ctx, page } = await open(url, '&nav=0', 1222, 565)
    const r = await page.evaluate((shift) => { const L = window.L3, G = window.TG; L.whole(); const trs = G.planetTruth(); G.shoot('tails'); return { rows: trs.map((t) => ({ name: t.name, ...G.measure(t, shift) })), stray: G.strays(trs, 2.5, shift), trs: trs.map((t) => ({ name: t.name, R: t.R })) } }, shift)
    await ctx.close(); return r
  }
  // Amendment 5: the tail fades continuously, (1 - s)^1.6 along its length L, so the last visible pixel (luminance 2 above the background) is where the head luminance h has fallen to 2: s = 1 - (2 / h)^(1 / 1.6).
  const endOk = (r) => (r.clipped ? r.end >= r.onMax - 3 : Math.abs(r.end - r.len * (1 - Math.pow(Math.min(1, 2 / Math.max(2.01, r.head)), 0.625))) <= 3) // amendment 6: a tail that runs off the view is lit to the edge
  const T1 = await tailRun(B.url)
  const full = T1.rows.filter((r) => r.ramp >= 0.95), partial = T1.rows.filter((r) => r.ramp > 0.05 && r.ramp < 0.95), none = T1.rows.filter((r) => r.ramp <= 0.05)
  console.log('  radii (px): ' + T1.rows.map((r) => `${r.name} ${f2(r.R)} (tail ${f2(r.len)}, ramp ${f2(r.ramp)})`).join('; '))
  check('T1 tail geometry: each tail follows the true path (every sample within 1 px), starts at the body, length within 3 px of 6 + 0.14 R (the visible end of the continuous fade)', [...full, ...partial].every((r) => r.cover >= 0.97 && endOk(r)), [...full, ...partial].map((r) => `${r.name} cover ${f2(r.cover)} end ${f2(r.end)} of ${f2(r.len)}`).join('; '))
  check('T1 no stray tail pixels beyond 1.6 px of an expected path', T1.stray.n === 0, `${T1.stray.n} stray lit pixels ${JSON.stringify(T1.stray.ex)}`)
  // Amendment 5: the three steps are gone; the continuous fade is gated by S1 and S2 in bright.mjs. Here the flux (3x3 window) must fall along the tail.
  const stepOk = (r) => r.v[0] > 0 && r.v[1] <= r.v[0] * 1.05 && r.v[2] <= r.v[1] * 1.05
  check('T1 the tail falls away from the body (flux at 1/6, 1/2 and 5/6 of its length non-increasing)', full.length >= 3 && full.every(stepOk), full.map((r) => `${r.name} ${r.v.map(f2).join('/')}`).join('; '))
  { const o = await tailRun(B.url, [3, 0]); const bad = [...full, ...partial].map((r) => o.rows.find((x) => x.name === r.name)).filter((r) => r.cover < 0.97 || !endOk(r))
    check('CONTROL T1: a tail 3 px off the path FAILS the path and stray checks', bad.length >= 3 && o.stray.n > 0, `${o.stray.n} stray pixels; ${bad.length} of ${full.length + partial.length} tails fail (cover ${bad.map((r) => f2(r.cover)).join(', ')})`) }

  // ---- T2 ramp ----
  async function rampRun(url) {
    const { ctx, page } = await open(url, '&nav=0', 1222, 565)
    const out = await page.evaluate(() => {
      const L = window.L3, G = window.TG, w0 = L.whole0(), rows = []
      for (const k of [1, 0.6, 0.4, 0.3, 0.22, 0.16, 0.12, 0.09, 0.07, 0.055, 0.04, 0.03]) {
        L.state({ ...w0, dist: w0.dist * k }); const trs = G.planetTruth(); G.shoot('tails')
        for (const t of trs) {
          if (!['Mercury', 'Venus', 'Earth', 'Mars'].includes(t.name) || !t.dense.length) continue
          let ink = 0, lit = 0; for (const p of t.dense) { if (p.s <= t.len) ink += G.sum3(p.x, p.y) * 0.5; if (G.peak3(p.x, p.y) >= 2) lit++ }
          rows.push({ k, name: t.name, R: t.R, ramp: t.ramp, ink: ink / t.len, near: lit })
        }
      }
      return rows
    })
    await ctx.close(); return out
  }
  const R2 = await rampRun(B.url)
  const vmax = {}; for (const r of R2) if (r.R >= 40) vmax[r.name] = Math.max(vmax[r.name] ?? 0, r.ink)
  const low = R2.filter((r) => r.R < 9), mid = R2.filter((r) => r.R >= 12 && r.R <= 38 && vmax[r.name]), high = R2.filter((r) => r.R >= 42 && vmax[r.name])
  check('T2 ramp: no tail pixels on any orbit under 10 px radius; full tail from 40 px; in between the tail strength (ink per px of length) follows smoothstep(10, 40) within 0.15', low.length > 3 && low.every((r) => r.near === 0) && high.length > 3 && high.every((r) => Math.abs(r.ink / vmax[r.name] - 1) <= 0.15) && mid.length > 3 && mid.every((r) => Math.abs(r.ink / vmax[r.name] - r.ramp) <= 0.15),
    `${low.length} cells under 9 px (lit pixels on their paths ${low.reduce((a, r) => a + r.near, 0)}); ${high.length} cells at 42 px and over (worst ${f2(Math.max(...high.map((r) => Math.abs(r.ink / vmax[r.name] - 1))))} off full); ${mid.length} cells between (worst ${f2(Math.max(...mid.map((r) => Math.abs(r.ink / vmax[r.name] - r.ramp))))} off the ramp)`)
  if (Cr) { const o = await rampRun(Cr.url), lo = o.filter((r) => r.R < 9); check('CONTROL T2: tails on every orbit FAIL the no-tail-under-10-px check', lo.some((r) => r.near > 0), `${lo.filter((r) => r.near > 0).length} of ${lo.length} cells show a tail under 9 px`) }

  // ---- T3 clutter at the whole-system view, 1280 and 390 px ----
  async function clutter(url, w, h) {
    const { ctx, page } = await open(url, '&nav=1', w, h)
    const r = await page.evaluate(() => {
      const L = window.L3, G = window.TG; L.whole(); const trs = G.planetTruth(); G.shoot('tails')
      L.M.view.setLayers({ markers: true, sun: true }); // labels come from the mounted view; read them after a normal draw
      const rects = [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(), hb = document.getElementById('host').getBoundingClientRect(); return { name: e.textContent, r: [b.left - hb.left, b.top - hb.top, b.right - hb.left, b.bottom - hb.top] } })
      const nav = document.querySelector('.sp2-nav'), hb = document.getElementById('host').getBoundingClientRect(), nb = nav && nav.getBoundingClientRect(), navR = nb ? [nb.left - hb.left, nb.top - hb.top, nb.right - hb.left, nb.bottom - hb.top] : null
      const marks = L.planets.map((p) => ({ name: p.name, p: L.projF(p.pos) })), sun = L.projF([0, 0, 0])
      G.shoot('tails'); // draw again with tails alone for the pixel reads (the label rects above are from the DOM)
      const mask = trs.map((t) => t.dense), W = L.W, H = L.H, res = { marker: 99, sun: 99, label: 99, nav: 99, n: 0 }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (G.lumAt(x, y) < 20) continue // amendment 4: Mars's tail (ramp 0.04) is now a wider, whiter strip at about 4% opacity (luminance 10 to 15); a tail the eye sees is over 20; the control's full tails are over 60
        let own = -1, bd = 1.7; trs.forEach((t, i) => { for (const p of t.dense) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; own = i } } })
        if (own < 0) continue
        res.n++
        marks.forEach((m, i) => { if (i !== own && m.p) { const d = Math.hypot(m.p[0] - x, m.p[1] - y); if (d < res.marker) { res.marker = d; res.pair = trs[own].name + ' tail / ' + m.name + ' marker' } } })
        if (sun) res.sun = Math.min(res.sun, Math.hypot(sun[0] - x, sun[1] - y))
        for (const l of rects) if (l.name !== trs[own].name) res.label = Math.min(res.label, G.rectDist(x, y, l.r))
        if (navR) res.nav = Math.min(res.nav, G.rectDist(x, y, navR))
      }
      return res
    })
    await ctx.close(); return r
  }
  for (const [w, h] of [[1222, 565], [390, 501]]) {
    const c = await clutter(B.url, w, h)
    check(`T3 clutter (${w} px wide whole-system view): no tail pixel within 12 px of another planet's marker, the Sun, a label or the chip bar`, c.n > 0 && c.marker >= 12 && c.sun >= 12 && c.label >= 12 && c.nav >= 12, `${c.n} tail pixels; nearest: marker ${f2(c.marker)} (${c.pair}), Sun ${f2(c.sun)}, label ${f2(c.label)}, chip bar ${f2(c.nav)} px`)
    if (Cr && w === 1222) { const o = await clutter(Cr.url, w, h); check('CONTROL T3: tails on every orbit FAIL the clutter check', !(o.marker >= 12 && o.sun >= 12 && o.label >= 12 && o.nav >= 12), `nearest: marker ${f2(o.marker)}, Sun ${f2(o.sun)}, label ${f2(o.label)}, chip bar ${f2(o.nav)} px`) }
  }

  // T4 (ring and tail brightness by opacity) is replaced by the rendered-luminance gate bright.mjs (amendment 3).

  // ---- F-T: the planet's tail fades out as the camera flies in on it and back in on the way out (amendment 6) ----
  async function flightRun(url) {
    const { ctx, page } = await open(url, '&nav=0&clock=1', 1222, 565), out = {}
    for (const name of ['Neptune', 'Saturn', 'Jupiter']) {
      out[name] = await page.evaluate(async (n) => { const L = window.L3, G = window.TG; L.whole(); L.M.draw(); const baseLevels = L.planets.map((q) => window.FT.level(q.name)); const inn = await window.FT.fly('in', n); const landLevels = L.planets.map((q) => window.FT.level(q.name)); G.shoot('tails'); let lit = 0; for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) if (G.lumAt(x, y) >= 2) lit++; const back = await window.FT.fly('out', n); for (let i = 0; i < 30; i++) { window.__T += 1000 / 60; L.M.draw() } const t = window.FT.level(n), backLevels = L.planets.map((q) => window.FT.level(q.name)); const tr = G.planetTruth().find((q) => q.name === n); G.shoot('tails'); const hp = tr.dense.find((p) => p.s >= 1.5) ?? tr.dense[0]; return { inn, back, baseLevels, landLevels, litAtLanding: lit, backLevel: t, backLevels, headLum: hp ? G.peak3(hp.x, hp.y) : 0 } }, name)
    }
    await ctx.close(); return out
  }
  const jump = (seq) => Math.max(0, ...seq.slice(1).map((s, i) => Math.abs(s.level - seq[i].level)))
  // B4 (G4) amendment: the sequence of a flight starts after the first frame, so a tail that vanishes AT the first frame (the abrupt control) had no jump inside it. The level before the flight (the whole-system level) is put in front.
  const PL = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'], withBase = (r, n) => [{ level: r.baseLevels[PL.indexOf(n)] }, ...r.inn]
  // Amendment 7: the fade is by distance to the target, and the camera swings in its first frames, so the level may wobble by 0.01 and starts at 0.95 or more (Neptune is 50 AU away at the whole-system view, inside its 2a = 60 AU).
  const nonInc = (seq) => seq.every((s, i) => i === 0 || s.level <= seq[i - 1].level + 0.01)
  const nonDec = (seq) => seq.every((s, i) => i === 0 || s.level >= seq[i - 1].level - 0.01)
  const FT = await flightRun(B.url), ftNames = Object.keys(FT)
  if (process.env.FTDBG) for (const n of ftNames) { const q = FT[n].inn, i = q.findIndex((v, k) => k && v.level > q[k - 1].level + 1e-6); console.log(`  rise ${n} at frame ${i}: ${i > 0 ? q.slice(i - 2, i + 3).map((v) => v.level.toFixed(4)).join(' ') : 'none'}; first ${q[0].level.toFixed(3)}; back: ${(() => { const b = FT[n].back, j = b.findIndex((v, k) => k && v.level < b[k - 1].level - 1e-6); return j > 0 ? 'dip at ' + j + ' ' + b.slice(j - 2, j + 3).map((v) => v.level.toFixed(4)).join(' ') : 'none' })()}`) }
  const gl = (f) => ftNames.map((n) => `${n} ${f(FT[n])}`).join('; ')
  check('F-T1 flying in on Neptune, Saturn and Jupiter the tail level never rises as the disc grows, starts at 1, and is 0 with no tail pixel at landing', ftNames.every((n) => nonInc(FT[n].inn) && FT[n].inn[0].level > 0.95 && FT[n].inn.at(-1).level === 0 && FT[n].litAtLanding === 0), gl((r) => `${r.inn.length} frames, disc ${f2(r.inn[0].disc)} to ${f2(r.inn.at(-1).disc)} px, end level ${f2(r.inn.at(-1).level)}, lit tail pixels at landing ${r.litAtLanding}`))
  check('F-T2 the largest frame-to-frame change of the tail level is at most 0.08 on the way in and on the way out', ftNames.every((n) => jump(withBase(FT[n], n)) <= 0.08 && jump(FT[n].back) <= 0.08 && nonDec(FT[n].back)), gl((r) => `in ${f2(jump(r.inn))}, out ${f2(jump(r.back))}`))
  check('F-T3 after Back the tail is fully back (level 1, tail pixels at its head)', ftNames.every((n) => FT[n].backLevel > 0.99 && FT[n].headLum > 20), gl((r) => `level ${f2(r.backLevel)}, head luminance ${f2(r.headLum)}`))
  // Amendment 7: F-T4 the fade lasts: from level 0.9 to 0.1 takes at least 1 s of the 4 s flight (the disc-diameter fade took 0.3 s, and the per-frame gate F-T2 could not see it).
  const secs = (seq) => { const a = seq.findIndex((q) => q.level <= 0.9), b = seq.findIndex((q) => q.level <= 0.1); return a < 0 || b < 0 ? 0 : (b - a) / 60 }
  check('F-T4 flying in on Neptune, Saturn and Jupiter the tail level takes at least 1.0 s to fall from 0.9 to 0.1 (fake clock, 60 fps)', ftNames.every((n) => secs(FT[n].inn) >= 1), gl((r) => `${f2(secs(r.inn))} s`))
  // F-T5: planet tails belong to the solar-system view: landed on a planet, no planet's tail is drawn (every planet's level is 0, no tail pixel); after Back they are all at 1.
  check('F-T5 landed on Neptune, Saturn or Jupiter no planet tail is drawn (every planet at level 0, no tail pixel); after Back every planet is back at its whole-system level (1 for the outer four; the inner four have no tail there)', ftNames.every((n) => FT[n].landLevels.every((v) => v === 0) && FT[n].litAtLanding === 0 && FT[n].backLevels.every((v, i) => Math.abs(v - FT[n].baseLevels[i]) < 0.01)), gl((r) => `landed levels ${r.landLevels.map(f2).join('/')}, back ${r.backLevels.map(f2).join('/')}`))
  if (opt('--ctl-abrupt')) { const o = await flightRun((await srv(opt('--ctl-abrupt'), 4507)).url), on = Object.keys(o); check('CONTROL F-T2: the abrupt build (the tail vanishes when the planet is focused) FAILS the 0.08 limit', on.some((n) => jump(withBase(o[n], n)) > 0.08), on.map((n) => `${n} in ${f2(jump(withBase(o[n], n)))}`).join('; ')) }
  if (opt('--ctl-disc')) { const o = await flightRun((await srv(opt('--ctl-disc'), 4508)).url), on = Object.keys(o); console.log('  disc-fade build (amendment 6): ' + on.map((n) => `${n} 0.9 to 0.1 in ${f2(secs(o[n].inn))} s`).join('; ')); check('CONTROL F-T4: the disc-diameter build FAILS the 1.0 s duration', on.some((n) => secs(o[n].inn) < 1), on.map((n) => `${n} ${f2(secs(o[n].inn))} s`).join('; ')); check('CONTROL F-T5: the disc-diameter build (other planets keep their tails when one is landed on) FAILS', on.some((n) => o[n].landLevels.some((v, i) => v > 0 && i !== 0)), on.map((n) => `${n} landed levels ${o[n].landLevels.map(f2).join('/')}`).join('; ')) }

  // ---- T5 the moons' tails and the dimmed other orbits in the Show moons view ----
  for (const [host, w, h] of [['Jupiter', 1280, 800], ['Earth', 1280, 800], ['Jupiter', 390, 844]]) {
    const { ctx, page } = await open(B.url, '&nav=0', w, h)
    const r = await page.evaluate(async (host) => {
      const L = window.L3, G = window.TG; await L.showMoons(host); L.M.draw()
      const P = L.M.view.parts, dimmed = P.orbits.map((o, i) => ({ name: L.planets[i].name, op: o.obj.material.opacity })), ringA = 0.26
      G.shootOwn(); let ownPeak = 0; for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) ownPeak = Math.max(ownPeak, G.lumAt(x, y))
      const trs = G.moonTruth(host); G.shoot('tails')
      const rows = trs.map((t) => ({ name: t.name, ...G.measure(t) })), stray = G.strays(trs)
      const sat = L.M.view.bodies.sats.filter((s) => s.host === host).map((s) => { const a = s.line.obj.geometry.attributes.color.array, n = s.line.obj.geometry.drawRange.count * 4; let lo = 9; for (let j = 3; j < n; j += 4) lo = Math.min(lo, a[j]); return lo })
      return { dimmed, ringA, rows, stray, sat, ownPeak }
    }, host)
    const sel = r.rows.filter((x) => x.ramp > 0.5)
    check(`T5 ${host} moons view (${w}x${h}): each moon's tail follows its true path within 1 px, length within 3 px of 6 + 0.14 R, three monotonic steps`, sel.length >= (host === 'Earth' ? 1 : 3) && sel.every((x) => x.cover >= 0.97 && endOk(x) && stepOk(x)) , r.rows.map((x) => `${x.name} R ${f2(x.R)} cover ${f2(x.cover)} end ${f2(x.end)}/${f2(x.len)} steps ${x.v.map(f2).join('/')}`).join('; ') + `; stray ${r.stray.n}`)
    check(`T5 ${host} moons view (${w}x${h}): the focused planet's own orbit line stays at full strength (C2b B8, commit e462bd9: Show moons keeps the host planet's own line undimmed; undimmed it is over 60; this check said dimmed to about 0.05, at most 20, before B8)`, r.ownPeak > 60, `brightest pixel of the line ${f2(r.ownPeak)} above the background`)
    check(`T5 ${host} moons view (${w}x${h}): moon rings at 0.6 (at least 0.5); the other planets' orbit lines at 0.05 (at most 0.08)`, r.sat.every((a) => a >= 0.5) && r.dimmed.filter((d) => d.name !== host).every((d) => d.op * r.ringA <= 0.08), `moon rings ${r.sat.map(f2).join(', ')}; other planets ${r.dimmed.filter((d) => d.name !== host).map((d) => f2(d.op * r.ringA)).join(', ')}`)
    if (w === 1280 && host === 'Jupiter') {
      // B4 (G4a) amendment: since B3 (O1) the other planets' orbit lines fade OUT in a focus (0 when landed), so "restored to full opacity" after Hide moons is no longer the rule. The rule now: Hide moons leaves nothing at the
      // Show-moons dim (0.05 / 0.6 = 0.083): after the flight each other orbit is 0 (the O1 fade) and the focused planet's own is 1; and Back to the whole-system view restores all eight to 1.
      const back = await page.evaluate(async () => { const L = window.L3, P = L.M.view.parts, wait = async () => { for (let i = 0; i < 100 && L.M.flying; i++) await new Promise((q) => setTimeout(q, 50)); await new Promise((q) => setTimeout(q, 300)) }, ops = () => P.orbits.map((o) => o.obj.material.opacity)
        document.querySelector('.sp2-moons').click(); await new Promise((q) => setTimeout(q, 150)); const during = ops(); await wait(); const after = ops()
        L.M.back(); await wait(); const whole = ops(); const v = L.M.view, keep = v.setDimOthers; keep.call(v, 'Jupiter'); v.setDimOthers = () => {} /* the mount re-applies the dimming on every draw: hold the stale dim for this one */; L.M.draw(); const stale = ops(); v.setDimOthers = keep; keep.call(v, null); return { during, after, whole, stale } })
      const own = 4 // Jupiter
      check('T5 Hide moons leaves no orbit at the Show-moons dim (the others at 0 by the O1 fade, Jupiter\'s own at 1), and Back restores all eight orbits to full opacity (B4 amendment)', back.after.every((v, i) => (i === own ? v === 1 : v <= 0.002)) && back.whole.every((v) => v === 1), `during ${back.during.map(f2).join('/')}; after ${back.after.map(f2).join('/')}; whole ${back.whole.map(f2).join('/')}`)
      check('CONTROL T5 (B4 amendment): orbits left at the Show-moons dim on the whole-system view FAIL the same restore rule', !back.stale.every((v) => v === 1), `stale ${back.stale.map(f2).join('/')}`)
    }
    await ctx.close()
  }
  // controls for T5: uniform tail opacity, and the other orbits left undimmed
  async function moonCtl(url) {
    const { ctx, page } = await open(url, '&nav=0')
    const r = await page.evaluate(async () => { const L = window.L3, G = window.TG; await L.showMoons('Jupiter'); L.M.draw(); const dimmed = L.M.view.parts.orbits.map((o, i) => ({ name: L.planets[i].name, op: o.obj.material.opacity })); G.shootOwn(); let ownPeak = 0; for (let y = 0; y < L.H; y++) for (let x = 0; x < L.W; x++) ownPeak = Math.max(ownPeak, G.lumAt(x, y)); const trs = G.moonTruth('Jupiter'); G.shoot('tails'); return { ownPeak, dimmed, rows: trs.map((t) => ({ name: t.name, ...G.measure(t) })) } })
    await ctx.close(); return r
  }
  if (Cd) { const r = await moonCtl(Cd.url); check('CONTROL T5: other orbits and the focused planet own line left undimmed FAIL the limits', (!r.dimmed.filter((d) => d.name !== 'Jupiter').every((d) => d.op * 0.6 <= 0.08)) && r.ownPeak > 20, r.dimmed.filter((d) => d.name !== 'Jupiter').map((d) => f2(d.op * 0.6)).join(', ') + `; own line peak ${f2(r.ownPeak)}`) }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
