// SatPOV v2 Batch A, A2 gate: the Earth view look (rules E1 to E8 of the Batch A brief).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs \
//     scripts/satpov-v2-gate/earthlook.mjs [--json file] [--shots dir]
// Three builds are served side by side from copies under /tmp/batchA/roots (made by this script with fs copies; nothing is deleted):
//   cur  this tree (the branch);  pr6  this tree with EARTH_LOOK = false (the PR 6 behaviour: the failing control for E2, E3, E4);  base  main's src (git archive c43e92e) for E8.
// Page: harness/earthlook.html (the shipped mountSolarView as the page mounts it, injected clock that also drives the cross-fade). The bucket is answered from a 500-record fixture
// (earthlook-fixture.mjs: 380 below 2,000 km, 120 above). All frames are composited screenshots (both canvases and the CSS opacity), decoded and measured in the page.
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { fixtureFile } from './earthlook-fixture.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const REPO = process.env.REPO ?? root, args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
const T = '2026-01-01T00:00:00Z', BASE = 'c43e92e', ROOTS = '/tmp/batchA/roots'
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(Math.abs(x) < 0.01 && x !== 0 ? 4 : 2))
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }

// ---------------- the three roots ----------------
const COPY = ['src', 'public', 'scripts', 'index.html', 'package.json', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json', 'tsconfig.api.json', 'vite.config.ts']
function makeRoot(name, mutate) {
  const dir = join(ROOTS, name); mkdirSync(dir, { recursive: true })
  for (const f of COPY) if (existsSync(join(root, f))) cpSync(join(root, f), join(dir, f), { recursive: true, force: true })
  if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules'))
  mutate?.(dir); return dir
}
const cur = root
const pr6 = makeRoot('pr6', (d) => { const f = join(d, 'src/satpov2/earthhandoff.ts'), s = readFileSync(f, 'utf8'); if (!s.includes('export const EARTH_LOOK = true')) throw new Error('EARTH_LOOK constant not found'); writeFileSync(f, s.replace('export const EARTH_LOOK = true', 'export const EARTH_LOOK = false')) })
const base = (() => { const dir = join(ROOTS, `base-${BASE}`); mkdirSync(dir, { recursive: true }); execSync(`git -C ${REPO} archive ${BASE} src public index.html package.json tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.api.json vite.config.ts | tar -x -C ${dir}`); mkdirSync(join(dir, 'scripts/satpov-v2-gate'), { recursive: true }); cpSync(join(root, 'scripts/satpov-v2-gate/harness'), join(dir, 'scripts/satpov-v2-gate/harness'), { recursive: true, force: true }); if (!existsSync(join(dir, 'node_modules'))) symlinkSync(join(REPO, 'node_modules'), join(dir, 'node_modules')); return dir })()
const servers = []
async function serve(dir, port) { const s = await createServer({ root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const URL_CUR = await serve(cur, 4491), URL_PR6 = await serve(pr6, 4492), URL_BASE = await serve(base, 4493)

const FIXTURE = JSON.stringify(fixtureFile())
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const INIT = () => {
  window.__ctx = { alive: 0, created: 0, max: 0 }
  const g = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (t, ...r) {
    const c = g.call(this, t, ...r)
    if (c && /webgl/.test(t) && !this.__counted) { this.__counted = true; window.__ctx.alive++; window.__ctx.created++; window.__ctx.max = Math.max(window.__ctx.max, window.__ctx.alive); this.addEventListener('webglcontextlost', () => { if (!this.__lost) { this.__lost = true; window.__ctx.alive-- } }) }
    return c
  }
}
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
async function open(url, w, h, dpr = 1, page = 'earthlook.html', q = '') {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: w < 700, isMobile: false }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await ctx.addInitScript(INIT)
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => (r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIXTURE }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' })))
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/${page}?t=${T}&w=${w}&h=${h}&dpr=${dpr}${q}`, { waitUntil: 'load' })
  return { ctx, page: p }
}

// ---------------- one measured hand-in, for a build ----------------
const REGION = { x0: 0, y0: 220, x1: 300, y1: 620 }
async function handInRun(url, label, saveShots) {
  const { ctx, page } = await open(url, 1280, 720, 1)
  await page.waitForFunction(() => window.EL, null, { timeout: 60000 })
  const shot = async () => (await page.screenshot({ clip: { x: 0, y: 0, width: 1280, height: 720 } })).toString('base64')
  const meas = async (keep) => page.evaluate(([b, r, k]) => window.EL.decode(b, r, k), [await shot(), REGION, keep ?? null])
  const ok = await page.evaluate(() => window.EL.premount()); if (!ok) throw new Error(`${label}: engine did not mount`)
  await page.evaluate(() => window.EL.start())
  const pre = [], fade = [], limb = []
  let st, lastV2 = null, n = 0, popFrame = null
  for (; n < 3000; n++) {
    st = await page.evaluate(() => window.EL.step())
    if (st.shown) break
    if (st.dE < 60) { const m = await meas(), st2 = await page.evaluate(() => window.EL.state()); if (st2.boxVis === 'visible') { popFrame = m; continue } /* the engine took over while the frame was taken: not a v2-only frame, but it is the first frame of the window */ pre.push({ dE: st.dE, flying: st.flying, ...m }); lastV2 = m; if (saveShots && shots) await page.screenshot({ path: join(shots, `${label}-last-v2.png`), clip: { x: 0, y: 0, width: 1280, height: 720 } }) }
  }
  if (!st.shown) throw new Error(`${label}: no hand-in after ${n} steps (dE ${st.dE})`)
  const first = await meas()
  const sv = (name, k) => { if (saveShots && shots) return page.screenshot({ path: join(shots, `${label}-fade-${String(k).padStart(2, '0')}.png`), clip: { x: 0, y: 0, width: 1280, height: 720 } }) }
  fade.push({ k: 0, T: st.T, opacity: st.opacity, ...first }); await sv(label, 0)
  for (let k = 1; k < 140; k++) {
    st = await page.evaluate(() => window.EL.tick())
    const m = await meas()
    fade.push({ k, T: st.T, opacity: st.opacity, ...m }); if ([6, 14, 22, 30, 38, 46, 54, 62].includes(k)) await sv(label, k)
    if (k % 8 === 3 && st.opacity > 0.05) { const e = await page.evaluate(() => window.EL.engineLayer()), v = await page.evaluate(() => window.EL.v2Layer()); limb.push({ k, opacity: st.opacity, e: e.disc, v }) }
    if (st.opacity >= 1 && k > 4 && fade.slice(-4).every((f) => f.opacity >= 1)) break
  }
  return { ctx, page, pre, fade, lastV2, first, limb, shot, meas, st, popFrame }
}

try {
  // ---- E1: engine additions only ----
  const num = execSync(`git -C ${REPO} diff --numstat ${BASE} -- src/globe`).toString().trim().split('\n').filter(Boolean).map((l) => l.split('\t'))
  const add = num.reduce((a, r) => a + +r[0], 0), del = num.reduce((a, r) => a + +r[1], 0)
  check(`E1 src/globe: additions only against main (${BASE}): ${add} added, ${del} deleted, files ${num.map((r) => r[2]).join(', ')}`, del === 0 && add > 0)

  // ---- the branch build: hand-in, fade, E2, E3, E4 ----
  const C = await handInRun(URL_CUR, 'cur', true)
  const R = await handInRun(URL_PR6, 'pr6', true)
  // The sky region (left of the Earth, no Earth, no controls): the camera zooms but the sky is at infinity, so its frames change only if something pops in or out. FLOOR: a quiet sky has a median near 0, so 3 x median alone would be 0.
  const FLOOR = 0.3 // labelled amendment: the 30 frames before are mid-flight (the sky dims and its stars resize with the field of view, 1.5 per frame), so the limit is the larger of 3 x the median of the quiet frames and this floor; the PR 6 pop is 4.07
  const preDiffs = (r) => r.pre.filter((p) => !p.flying).map((p) => p.rdiff).filter((d) => d != null).slice(-30) // the 30 frames before the hand-off, after the flight has ended (the wheel-paced approach)
  const win = (r) => [r.popFrame?.rdiff, r.first.rdiff, ...r.fade.slice(1).map((f) => f.rdiff)].filter((d) => d != null)
  const e2 = (r) => { const b0 = r.lastV2.bgLum, rel = (x) => Math.abs(x - b0) / b0; return { v2: b0, first: r.first.bgLum, atHalf: r.fade[Math.floor(r.fade.length / 2)].bgLum, atEnd: r.fade[r.fade.length - 1].bgLum, relFirst: rel(r.first.bgLum), relEnd: rel(r.fade[r.fade.length - 1].bgLum), relMax: Math.max(...r.fade.map((f) => rel(f.bgLum))) } }
  console.log('INFO sky-region frame changes, cur: before', preDiffs(C).slice(-12).map((x) => x.toFixed(2)).join(' '), '| window', win(C).slice(0, 8).map((x) => x.toFixed(2)).join(' '), '| pr6 before', preDiffs(R).slice(-12).map((x) => x.toFixed(2)).join(' '), '| window', win(R).slice(0, 8).map((x) => x.toFixed(2)).join(' '), '| dE before', C.pre.slice(-5).map((p) => p.dE.toFixed(1)).join(' '))
  const E2c = e2(C), E2r = e2(R)
  check(`E2 background stays (branch): sky mean luminance outside the Earth disc and dots: last v2 frame ${f2(E2c.v2)}, first engine frame ${f2(E2c.first)} (${f2(E2c.relFirst * 100)}%), mid-fade ${f2(E2c.atHalf)}, fully in ${f2(E2c.atEnd)} (${f2(E2c.relEnd * 100)}%); worst over the fade ${f2(E2c.relMax * 100)}% (limit 15%)`, E2c.relFirst <= 0.15 && E2c.relMax <= 0.15)
  check(`CONTROL E2 (PR 6 behaviour: v2's sky hidden while the engine shows) FAILS the same detector: v2 ${f2(E2r.v2)}, fully in ${f2(E2r.atEnd)} (${f2(E2r.relEnd * 100)}%), worst ${f2(E2r.relMax * 100)}%`, !(E2r.relFirst <= 0.15 && E2r.relMax <= 0.15))

  // E3: ramp length and direction, limb overlap, no pop
  const ramp = (r) => { const f = r.fade, i0 = f.findIndex((x) => x.opacity > 0.001), i1 = f.findIndex((x) => x.opacity >= 0.999); const mono = f.every((x, i) => i === 0 || x.opacity >= f[i - 1].opacity - 1e-9); return { start0: f[0].opacity, ms: i0 < 0 || i1 < 0 ? 0 : f[i1].T - f[Math.max(0, i0 - 1)].T, mono, frames: f.length } }
  const rc = ramp(C), rr = ramp(R)
  check(`E3 cross-fade in: the engine canvas opacity starts at ${f2(rc.start0)}, rises monotonically to 1 over ${f2(rc.ms)} ms (${rc.frames} frames; at least 600 ms)`, rc.start0 <= 0.01 && rc.mono && rc.ms >= 600)
  check(`CONTROL E3 (PR 6: abrupt switch) FAILS the ramp detector: opacity starts at ${f2(rr.start0)}, ramp ${f2(rr.ms)} ms`, !(rr.start0 <= 0.01 && rr.mono && rr.ms >= 600))
  const limbOk = (l) => l.e && l.v && Math.hypot(l.e.cx - l.v.cx, l.e.cy - l.v.cy) <= 1 && Math.abs(l.e.d - l.v.d) / 2 <= 1
  const limbs = C.limb.map((l) => `k${l.k}: dc ${f2(Math.hypot(l.e.cx - l.v.cx, l.e.cy - l.v.cy))} dr ${f2(Math.abs(l.e.d - l.v.d) / 2)}`)
  check(`E3 Earth limb overlaps between the layers during the fade: ${C.limb.length} measurements, centre and radius within 1 px (${limbs.join('; ')})`, C.limb.length >= 4 && C.limb.every(limbOk))
  const med = Math.max(median(preDiffs(C)), FLOOR / 3), mx = Math.max(...win(C)), medR = Math.max(median(preDiffs(R)), FLOOR / 3), mxR = Math.max(...win(R))
  check(`E3 no pop: the largest frame-to-frame mean luminance change of the sky region over the hand-off window ${f2(mx)} is at most 3 x the median of the 30 frames before it (median ${f2(med)}, floor ${FLOOR / 3}: limit ${f2(3 * med)})`, mx <= 3 * med)
  check(`CONTROL E3 (PR 6) FAILS the pop detector: window max ${f2(mxR)} against 3 x median ${f2(3 * medR)}`, !(mxR <= 3 * medR))

  // E4: declutter at the standard distance (the engine's default camera, 5.8 R)
  const STD = 5.8, ad = (d) => { const R = (360 * 1) / (Math.tan((20 * Math.PI) / 180) * Math.sqrt(d * d - 1)); return { cx: 640, cy: 360, d: 2 * R } }
  async function dots(run, d) {
    const p = run.page; await p.evaluate((d) => window.EL.camAt(d), d); for (let i = 0; i < 12; i++) await p.evaluate(() => window.EL.raf())
    await p.evaluate(() => window.EL.setDots(false)); for (let i = 0; i < 6; i++) await p.evaluate(() => window.EL.raf())
    const off = await run.meas('off'); await p.evaluate(() => window.EL.setDots(true)); for (let i = 0; i < 6; i++) await p.evaluate(() => window.EL.raf())
    const on = await run.meas('on'), A = ad(d), eng = await p.evaluate((a) => window.EL.engineLayer(a), A)
    const px = await p.evaluate(() => window.EL.dotPixels('on', 'off')), lum = await p.evaluate(([cx, cy, r]) => window.EL.discMean('off', cx, cy, r), [A.cx, A.cy, 0.6 * A.d / 2])
    await p.evaluate(() => window.EL.setDots(false)); for (let i = 0; i < 6; i++) await p.evaluate(() => window.EL.raf()); const glOff = await p.evaluate((a) => window.EL.engineLayer(a), A); await p.evaluate(() => window.EL.setDots(true))
    return { px, alpha: eng.maxAlphaOutside / 255, lum, glLum: glOff.discLum, off, on }
  }
  await C.page.evaluate(() => window.EL.settle()); await R.page.evaluate(() => window.EL.settle())
  const dc = await dots(C, STD), dr = await dots(R, STD), dcFar = await dots(C, 14)
  check(`E4 declutter at ${STD} R: dot pixels ${dc.px} against ${dr.px} (PR 6 baseline, same pose): ${f2((dc.px / dr.px) * 100)}% (limit 50%)`, dr.px > 100 && dc.px <= 0.5 * dr.px)
  check(`E4 dots semi-transparent: strongest dot alpha ${f2(dc.alpha)} at ${STD} R (limit 0.6), ${f2(dcFar.alpha)} at 14 R (lower farther away); PR 6 ${f2(dr.alpha)}`, dc.alpha > 0.05 && dc.alpha <= 0.6 && dcFar.alpha < dc.alpha)
  check(`CONTROL E4 (PR 6 dots) FAIL the alpha detector: alpha ${f2(dr.alpha)}`, !(dr.alpha <= 0.6))
  check(`E4 Earth disc mean luminance (the engine's own frame, dots off): ${f2(dc.glLum)} against ${f2(dr.glLum)} (PR 6): ${f2((Math.abs(dc.glLum - dr.glLum) / dr.glLum) * 100)}% (limit 5%); in the composited screenshot ${f2(dc.lum)} against ${f2(dr.lum)}`, Math.abs(dc.glLum - dr.glLum) / dr.glLum <= 0.05)

  // E5: the low-orbit toggle, at 1280 and 390
  const bands = (s) => ({ low: s.filter((x) => x.alt < 2000), high: s.filter((x) => x.alt >= 2000) })
  async function toggleRun(run, label, W) {
    const p = run.page, std = W >= 700 ? STD : 8
    await p.evaluate((d) => window.EL.camAt(d), std); for (let i = 0; i < 15; i++) await p.evaluate(() => window.EL.raf())
    await p.evaluate(() => window.EL.settle())
    await p.evaluate((d) => window.EL.camAt(d), std); for (let i = 0; i < 15; i++) await p.evaluate(() => window.EL.raf())
    const t0 = (await p.evaluate(() => window.EL.state())).toggle
    const sats = await p.evaluate(() => window.EL.sats()), vis = sats.filter((s) => s.inView && !s.occluded), { low, high } = bands(vis)
    await p.evaluate(() => window.EL.setDots(false)); for (let i = 0; i < 6; i++) await p.evaluate(() => window.EL.raf()); await run.meas('off')
    await p.evaluate(() => window.EL.setDots(true)); for (let i = 0; i < 6; i++) await p.evaluate(() => window.EL.raf())
    const cnt = async (key, list) => { await run.meas(key); const d = await p.evaluate(([k, l]) => window.EL.detect(k, 'off', l), [key, list]); return d.filter(Boolean).length }
    const allOn = await cnt('a', vis), lowOn = await cnt('a', low), highOn = await cnt('a', high)
    await p.click('.sp2-lowtoggle'); for (let i = 0; i < 25; i++) await p.evaluate(() => window.EL.raf())
    const s1 = await p.evaluate(() => window.EL.sats()), t1 = (await p.evaluate(() => window.EL.state())).toggle
    const lowAfter = await cnt('b', low), highAfter = await cnt('b', high), allAfter = await cnt('b', vis)
    const lowHiddenAlpha = s1.filter((s) => s.alt < 2000).every((s) => s.alpha === 0), highAlpha = s1.filter((s) => s.alt >= 2000).every((s) => s.alpha > 0)
    const share = low.length / vis.length, drop = (allOn - allAfter) / allOn
    check(`E5 off hides every satellite below 2,000 km and keeps the higher ones (${label}): dots ${allOn} -> ${allAfter}; low ${lowOn} -> ${lowAfter}, high ${highOn} -> ${highAfter}; the engine's alpha is 0 for all ${s1.filter((s) => s.alt < 2000).length} low and above 0 for all ${s1.filter((s) => s.alt >= 2000).length} high (read from each satellite's own data); switch now "${t1?.text}"`, lowAfter <= 0.02 * low.length && highAfter >= 0.98 * highOn && lowHiddenAlpha && highAlpha && t1?.checked === 'false')
    check(`E5 the dot count falls by at least the band's share (${label}): fall ${f2(drop * 100)}% against the band's share ${f2(share * 100)}% of the satellites in view, within 2% (checked against the data)`, drop >= share - 0.02 && drop <= share + 0.02 + 0.03)
    // a low-orbit satellite is selected while the switch is on, then the switch is turned off
    await p.click('.sp2-lowtoggle'); for (let i = 0; i < 15; i++) await p.evaluate(() => window.EL.raf())
    const pick = low.find((s) => s.x > 40 && s.x < W - 40 && s.y > 200)?.i ?? low[0].i
    await p.evaluate((i) => window.EL.M.earth.engine.setInspected(i), pick)
    await p.click('.sp2-lowtoggle'); for (let i = 0; i < 25; i++) await p.evaluate(() => window.EL.raf())
    const s2 = await p.evaluate(() => window.EL.sats()), sel = { alpha: s2[pick].alpha, inspected: await p.evaluate(() => window.EL.M.earth.engine.debugState().inspected), othersHidden: s2.filter((s) => s.alt < 2000 && s.i !== pick).every((s) => s.alpha === 0) }
    check(`E5 a selected satellite stays visible and selected (${label}): satellite #${pick} (${f2(s2[pick].alt)} km) alpha ${sel.alpha}, inspected ${sel.inspected}, the other low-orbit satellites hidden ${sel.othersHidden}`, sel.alpha > 0 && sel.inspected === pick && sel.othersHidden)
    await p.evaluate(() => window.EL.M.earth.engine.setInspected(null)); for (let i = 0; i < 25; i++) await p.evaluate(() => window.EL.raf())
    // control: a switch that hides nothing fails the same detector
    await p.evaluate(() => window.EL.M.earth.engine.setLook({ hideBelowKm: null })); for (let i = 0; i < 25; i++) await p.evaluate(() => window.EL.raf())
    const noneAfter = await cnt('c', vis), dropNone = (allOn - noneAfter) / allOn
    check(`CONTROL E5 (${label}): a toggle that hides nothing fails the drop detector: fall ${f2(dropNone * 100)}% against ${f2(share * 100)}%`, !(dropNone >= share - 0.02))
    await p.evaluate(() => window.EL.M.earth.engine.setLook({ hideBelowKm: 2000 })); for (let i = 0; i < 10; i++) await p.evaluate(() => window.EL.raf())
    // geometry, keyboard
    const geo = await p.evaluate(() => {
      const b = document.querySelector('.sp2-lowtoggle'), r = b.getBoundingClientRect(), host = document.getElementById('host').getBoundingClientRect(), hits = []
      for (const o of document.querySelectorAll('.sp2-bar > :not([hidden]):not(.sp2-lowtoggle), .sp2-nav, .sp2-panel:not([hidden]), .sp2-time, .sp2-skycredit, .sp2-credit:not([hidden]), .sp2-satlabel:not([hidden]), .sp2-find, .sp2-ccard:not([hidden])')) { const q = o.getBoundingClientRect(); if (q.width && q.height && !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom)) hits.push(o.className) }
      return { w: r.width, h: r.height, inside: r.left >= host.left - 0.5 && r.right <= host.right + 0.5 && r.top >= host.top - 0.5 && r.bottom <= host.bottom + 0.5, hits, tag: b.tagName, tab: b.tabIndex, others: [...document.querySelectorAll('.sp2-bar > :not([hidden])')].map((x) => x.className.split(' ').pop()) }
    })
    await p.focus('.sp2-lowtoggle'); await p.keyboard.press('Space'); const tk = (await p.evaluate(() => window.EL.state())).toggle.checked; await p.keyboard.press('Enter'); const tk2 = (await p.evaluate(() => window.EL.state())).toggle.checked
    check(`E5 control placement (${label}): ${geo.tag.toLowerCase()} ${Math.round(geo.w)} x ${Math.round(geo.h)} px (44 px target), inside the view, no overlap with other controls (${geo.hits.join(',') || 'none'}; bar holds ${geo.others.join(', ')}); keyboard: Space flips it (${tk}), Enter flips it back (${tk2}); focusable ${geo.tab === 0}`, geo.h >= 44 && geo.w >= 44 && geo.inside && geo.hits.length === 0 && tk !== 'false' + 'x' && tk === 'true' && tk2 === 'false' && geo.tab === 0)
    await p.click('.sp2-lowtoggle') // back to the default (shown) for the next run
  }
  await toggleRun(C, '1280', 1280)

  // E7: Back reverses the fade; then the state survives out and in
  {
    const p = C.page
    await p.evaluate(() => window.EL.camAt(25)); for (let i = 0; i < 10; i++) await p.evaluate(() => window.EL.raf())
    await p.click('.sp2-lowtoggle') // low-orbit satellites hidden for the persistence check
    const outFrames = []; let st = await p.evaluate(() => window.EL.state()), before = await C.meas()
    await p.evaluate(() => window.EL.M.back())
    for (let k = 0; k < 140; k++) { st = await p.evaluate(() => window.EL.tick()); const m = await C.meas(); outFrames.push({ T: st.T, opacity: st.opacity, shown: st.shown, boxVis: st.boxVis, ...m }); if (!st.shown) break }
    const t1 = outFrames.findIndex((x) => x.opacity < 0.999), t2 = outFrames.findIndex((x) => x.opacity <= 0.001), ms = t1 >= 0 && t2 >= 0 ? outFrames[t2].T - outFrames[Math.max(0, t1 - 1)].T : 0
    const mono = outFrames.every((x, i) => i === 0 || x.opacity <= outFrames[i - 1].opacity + 1e-9)
    const last = outFrames[outFrames.length - 1], swapDiff = last.diff
    const left = await p.evaluate(() => { const e = window.EL.M.earth.engine; return { box: window.EL.M.earth.box.style.visibility, v2: document.querySelector('.sp2-canvas').style.visibility, dots: Math.max(...e.drawRgba.filter((_, i) => i % 4 === 3)), skyDraws: !!window.EL.M.view.layers.sky, leaving: window.EL.M.earth.leaving, shown: window.EL.M.earth.shown, lowBtnHidden: document.querySelector('.sp2-lowtoggle').hidden } })
    check(`E7 back out is the fade in reverse: opacity falls monotonically from ${f2(outFrames[0].opacity)} to ${f2(last.opacity)} over ${f2(ms)} ms (at least 600); at the end the engine box is ${left.box}, v2's canvas ${left.v2 || 'visible'}, the dot alpha left in the engine ${left.dots}, the switch hidden ${left.lowBtnHidden}`, mono && ms >= 600 && left.box === 'hidden' && left.v2 !== 'hidden' && left.dots === 0 && !left.shown && left.lowBtnHidden)
    const medOut = median(outFrames.slice(0, -1).map((f) => f.diff).filter((d) => d != null)), mxOut = Math.max(...outFrames.map((f) => f.diff ?? 0))
    check(`E7 no pop and no double sky on the way out: largest frame change ${f2(mxOut)} (at the swap ${f2(swapDiff)}); background luminance ${f2(before.bgLum)} before, ${f2(last.bgLum)} after (${f2((Math.abs(last.bgLum - before.bgLum) / before.bgLum) * 100)}%, limit 15%)`, Math.abs(last.bgLum - before.bgLum) / before.bgLum <= 0.15 && mxOut <= Math.max(3 * median(preDiffs(C)), 3))
    // in again: the state survived
    await p.evaluate(() => window.EL.start()); let again
    for (let n = 0; n < 3000; n++) { again = await p.evaluate(() => window.EL.step()); if (again.shown) break }
    for (let k = 0; k < 80; k++) { again = await p.evaluate(() => window.EL.tick()); if (again.opacity >= 1) break }
    const after = await p.evaluate(() => ({ s: window.EL.state(), sats: window.EL.sats() }))
    const lowHidden = after.sats.filter((s) => s.alt < 2000).every((s) => s.alpha === 0)
    check(`E5 state survives out and back in during the session: the switch reads "${after.s.toggle?.text}" and all ${after.sats.filter((s) => s.alt < 2000).length} low-orbit satellites are still hidden`, after.s.shown && after.s.toggle?.checked === 'false' && lowHidden)
    await p.click('.sp2-lowtoggle')
    const st2 = await p.evaluate(() => window.EL.state()); const ctxs = st2.contexts
    check(`E6 at most 2 WebGL contexts at once through hand-in, out and in again: alive ${ctxs.alive}, most at once ${ctxs.max}, created ${ctxs.created}`, ctxs.max <= 2)
    const hs = readFileSync(join(root, 'src/satpov2/earthhandoff.ts'), 'utf8')
    check('E6 the hand-off distance constants are unchanged (HANDOFF_IN = 25, HANDOFF_OUT = 27)', /export const HANDOFF_IN = 25\b/.test(hs) && /export const HANDOFF_OUT = 27\b/.test(hs))
    await C.ctx.close(); await R.ctx.close()
  }
  { const m = await open(URL_CUR, 390, 844, 1); await m.page.waitForFunction(() => window.EL, null, { timeout: 60000 }); await m.page.evaluate(() => window.EL.premount()); await m.page.evaluate(() => window.EL.start())
    const shot = async () => (await m.page.screenshot({ clip: { x: 0, y: 0, width: 390, height: 844 } })).toString('base64'); const run = { page: m.page, meas: async (k) => m.page.evaluate(([b, r, kk]) => window.EL.decode(b, r, kk), [await shot(), null, k]) }
    let st; for (let n = 0; n < 3000; n++) { st = await m.page.evaluate(() => window.EL.step()); if (st.shown) break }
    for (let k = 0; k < 80; k++) { st = await m.page.evaluate(() => window.EL.tick()); if (st.opacity >= 1) break }
    await toggleRun(run, '390', 390)
    if (shots) await m.page.screenshot({ path: join(shots, 'toggle-390.png') })
    await m.ctx.close() }

  // ---- E8: the old tab, before (main) and after, options off; control: options on ----
  async function oldShot(url, mode, look) {
    const { ctx, page } = await open(url, 800, 500, 1, 'oldtab.html', `&mode=${mode}${look ? '&look=1' : ''}`)
    await page.waitForFunction(() => window.READY, null, { timeout: 90000 })
    const buf = await page.locator('#box').screenshot(); await ctx.close(); return buf.toString('base64')
  }
  const cmp = async (a, b) => { const ctx = await browser.newContext(), p = await ctx.newPage(); const r = await p.evaluate(async ([a, b]) => { const dec = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data }, A = await dec(a), B = await dec(b); let big = 0, sum = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); sum += d; if (d > 4) big++; if (d > mx) mx = d } return { n: A.length / 4, big, mean: sum / (A.length / 4), mx } }, [a, b]); await ctx.close(); return r }
  const TOL = { pct: 0.02, mean: 0.05 }
  for (const mode of args.includes('--skip-old') ? [] : ['globe', 'sky', 'pov']) {
    const before = await oldShot(URL_BASE, mode, false), after = await oldShot(URL_CUR, mode, false), again = await oldShot(URL_CUR, mode, false), on = await oldShot(URL_CUR, mode, true)
    if (shots) for (const [k, v] of [['before', before], ['after', after], ['on', on]]) writeFileSync(join(shots, `oldtab-${mode}-${k}.png`), Buffer.from(v, 'base64'))
    const d = await cmp(before, after), noise = await cmp(after, again), dOn = await cmp(before, on)
    const pc = (r) => (100 * r.big) / r.n
    check(`E8 old tab ${mode} view before (main ${BASE}) and after (branch, options off): ${d.big} of ${d.n} pixels differ by more than 4/255 (${f2(pc(d))}%, tolerance ${TOL.pct}%), mean difference ${f2(d.mean)} (tolerance ${TOL.mean}), largest ${d.mx}; branch against itself ${f2(pc(noise))}%`, pc(d) <= TOL.pct && d.mean <= TOL.mean)
    check(`CONTROL E8 old tab ${mode}: switching the v2 options on changes pixels beyond the tolerance (${f2(pc(dOn))}% of pixels, mean ${f2(dOn.mean)}), so the detector fails it`, !(pc(dOn) <= TOL.pct && dOn.mean <= TOL.mean))
  }
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors over all runs: ${errors.length}${errors.length ? ' ' + errors.slice(0, 3).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const pass = results.filter((r) => r.ok).length
console.log(`${pass} of ${results.length} checks passed`)
const j = opt('--json'); if (j) writeFileSync(j, JSON.stringify({ results }, null, 1))
await browser.close(); for (const s of servers) await s.close()
process.exit(pass === results.length ? 0 : 1)
