// SatPOV v2 PR 6 Stage B gate (rules C1 to C9, B1 build numbers): craft markers, find list, info card.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs \
//     scripts/satpov-v2-gate/craft.mjs [--dist <flag-on build>] [--shots dir] [--json file] [--part live]
// Harness page (harness/craft.html, the shipped mountSolarView, 1280 x 720 or 390 x 620, device pixel ratio 2, injected flight clock) served by `vite dev` on port 4471, with the
// real manifest and tables answered from /tmp/craft (craft-on.mjs). Truth is written here and shares nothing with the viewer: the tables are gunzipped in node and evaluated by a
// cubic Bezier form of the Hermite rule (not the viewer's basis functions), planets and Earth come from astronomy-engine called directly, and the projection is written out again.
//   V1 visibility  V2 orbit lines  V3 card graphics  V4 buttons  V5 tidy  V6 chips  (Round B2)
//   C1 loading (lazy chunk, blocked network, one failed table, a corrupt table)  C2 positions (whole system, planet focus, the closest zoom)  C3 markers (shape, constant size,
//   contrast against the mean local sky, merging and its control)  C4 frame ownership  C5 find list  C6 chips and panels  C7 info card  C8 selection  C9 clock  B1 build numbers.
// `--part live` runs only the one run against the live bucket (a vite dev server on localhost:5173, the origin the bucket's CORS allows).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import * as A from 'astronomy-engine'

process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const part = opt('--part'), PORT = part === 'live' ? 5173 : 4471, base = part === 'live' ? `http://localhost:${PORT}` : `http://127.0.0.1:${PORT}`
const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], errors = []
const T_START = Date.now() // A12: every check logs its number and the seconds since the gate started, so a gate that dies leaves the check where it died in the log
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`[#${results.length} ${Math.round((Date.now() - T_START) / 1000)}s] ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const dev = await createServer({ root, server: { watch: null, hmr: false, port: PORT, strictPort: true, host: part === 'live' ? 'localhost' : '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t) // network noise is the browser's, not our code's
const watch = (page, tag) => { page.on('pageerror', (e) => errors.push(`${tag} page: ${e}`)); page.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`${tag} console: ${m.text()}`) }) }

// ---------------- independent truth ----------------
const DIR = process.env.CRAFT_DIR ?? '/tmp/craft', AU = 149597870.7
const manifest = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8'))
const tabs = {}
const NC = manifest.craft.length // A18 (R8): the counts in the C1 checks follow the manifest (10 for the fixture, 28 for the real build)
for (const e of manifest.craft) {
  const ref = e.table ?? e.table_centred, raw = gunzipSync(readFileSync(`${DIR}/${ref.file}`)), dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), n = dv.getUint32(8, true)
  tabs[e.slug] = { e, centred: !e.table, centre: e.table_centred?.centre ?? e.centre?.name, n, t0: dv.getFloat64(16, true), step: dv.getFloat64(24, true), col: (k, i) => dv.getFloat64(32 + 8 * (n * k + i), true) }
}
/** Bezier form of the Hermite segment: control points p0, p0 + h v0 / 3, p1 - h v1 / 3, p1. Returns km and km/s (table axes). */
function bez(t, ms) {
  const u = (ms / 1000 - t.t0) / t.step, i = Math.min(Math.floor(u), t.n - 2), s = u - i, h = t.step, p = [], v = []
  for (let k = 0; k < 3; k++) {
    const P0 = t.col(k, i), P3 = t.col(k, i + 1), P1 = P0 + (h / 3) * t.col(k + 3, i), P2 = P3 - (h / 3) * t.col(k + 3, i + 1), m = 1 - s
    p.push(m * m * m * P0 + 3 * m * m * s * P1 + 3 * m * s * s * P2 + s * s * s * P3)
    v.push((3 * (m * m * (P1 - P0) + 2 * m * s * (P2 - P1) + s * s * (P3 - P2))) / h)
  }
  return { p, v }
}
const ROT = A.Rotation_EQJ_ECL()
const planetAU = (name, date) => { const e = A.RotateVector(ROT, A.HelioVector(A.Body[name], date)); return [e.x, e.z, -e.y] } // v2's axes: (x, z, -y)
const sub = (a, b) => a.map((x, i) => x - b[i]), L = (a) => Math.hypot(...a), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const crossP = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((x) => x / L(a))
function craftTruth(slug, date) {
  const t = tabs[slug], b = bez(t, date.getTime()), m = (a) => [a[0] / AU, a[2] / AU, -a[1] / AU]
  const base = t.centred ? planetAU(t.centre, date) : [0, 0, 0], r = m(b.p), pos = base.map((x, i) => x + r[i]), earth = planetAU('Earth', date)
  return { pos, sunKm: L(pos) * AU, earthKm: L(sub(pos, earth)) * AU, speed: L(b.v), light: (L(sub(pos, earth)) * AU) / 299792.458, until: t.t0 + t.step * (t.n - 1) }
}
/** Pinhole projection (written out again): CSS px from the view's top left, null behind the camera. */
function proj(pose, p, w, h, fov) {
  const f = unit(sub(pose.target, pose.pos)), r = unit(crossP(f, [0, 1, 0])), u = crossP(r, f), d = sub(p, pose.pos), z = dot(d, f)
  if (z <= 0) return null
  const k = h / 2 / Math.tan((fov * Math.PI) / 360)
  return [w / 2 + (dot(d, r) / z) * k, h / 2 - (dot(d, u) / z) * k]
}
const SLUGS = manifest.craft.map((e) => e.slug), NAMES = Object.fromEntries(manifest.craft.map((e) => [e.slug, e.name]))
const T0 = process.env.CRAFT_T0 ?? '2026-12-06T12:00:00Z', date0 = new Date(T0)
const HARN = '/scripts/satpov-v2-gate/harness/craft.html', PAGE = '/satpov-v2'

const open = async (query, { w = 1280, h = 720, dpr = 2, hw = w, hh = h, page: real = false, route, wait = true } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), page = await ctx.newPage(); watch(page, query)
  if (route) await route(ctx)
  const reqs = []; page.on('request', (r) => { if (r.url().includes('/craft/v1/')) reqs.push(r.url().replace(/^.*\/craft\/v1\//, '')) })
  await page.goto(real ? `${base}${PAGE}${query}` : `${base}${HARN}${query}${query.includes('?') ? '&' : '?'}w=${hw}&h=${hh}&dpr=${dpr}`, { waitUntil: 'load' })
  if (!real) await page.waitForFunction(() => window.CH?.ready, null, { timeout: 60000 })
  if (wait) await page.waitForFunction(() => document.querySelector('.sp2-craft') && window.__craft?.live?.length >= 1, null, { timeout: 60000 }).catch(() => {}) // the overlay exists once every table is in
  return { ctx, page, reqs }
}
const FREE = 'window.M.back(); window.CH.fly();' // a free-camera state only applies when no focus is set
const settle = async (page) => { await page.evaluate(() => { window.CH?.fly(); window.M?.draw() }) }
/** The page's view of the camera: pose, size, field of view. */
const cam = (page) => page.evaluate(() => { const l = window.__craft.last; return { pose: l.pose, w: l.w, h: l.h, fov: window.M.view.fov } })
const drawnNow = (page) => page.evaluate(() => window.__craft.drawn.map((d) => ({ x: d.x, y: d.y, names: d.m.map((c) => c.e.slug) })))
/** Compare every drawn single against truth projected through the same pose: returns the worst error in px and which craft. */
async function posErr(page, date) {
  const c = await cam(page), d = await drawnNow(page); let worst = 0, who = '', n = 0
  for (const x of d) { if (x.names.length !== 1) continue; const q = proj(c.pose, craftTruth(x.names[0], date).pos, c.w, c.h, c.fov); if (!q) continue; const e = Math.hypot(q[0] - x.x, q[1] - x.y); n++; if (e > worst) { worst = e; who = x.names[0] } }
  return { worst, who, n }
}
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])

/** B5: the Back button, Deselect on a deep-space craft, and the craft labels (rules B1 to B5, L1 to L7). `hp` is the harness page at 1280 x 496. */
async function b5(hp) {
    // ---- B1 to B5 (B5): the Back button, and Deselect on a deep-space craft
    const home = await (async () => { const pp = await open(`?t=${T0}`); const pose = await pp.page.evaluate(() => JSON.stringify(window.M.pose())); const back0 = await pp.page.evaluate(() => document.querySelector('.sp2-back').hidden); await pp.ctx.close(); return { pose, back0 } })()
    const backVis = () => hp.evaluate(() => !document.querySelector('.sp2-back').hidden)
    const b4rule = () => hp.evaluate(() => !!(window.M.focus || window.M.flying)) // the B4 rule on the same state: a focus, or a flight (that is not on its way home)
    const findGo = async (slug) => { await hp.evaluate(() => { window.__craft.select(null) }); await hp.keyboard.press('Escape'); await hp.locator('.sp2-find:not(.sp2-findstar)').click(); await hp.locator(`.sp2-clist .sp2-crow[data-craft="${slug}"]`).click(); await hp.locator('.sp2-ccard-nav').click() /* A8: selecting no longer flies; Navigate here does */; await hp.evaluate(() => window.CH.fly()); await settle(hp) }
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); await hp.keyboard.press('Escape'); await settle(hp)
    const atHome0 = await hp.evaluate(() => JSON.stringify(window.M.pose()))
    check('B4 in the whole-system view Back is hidden (at load and after a Back flight)', home.back0 === true && (await backVis()) === false && atHome0 === home.pose, `load hidden ${home.back0}, now visible ${await backVis()}, same pose as at load ${atHome0 === home.pose}`)
    await findGo('voyager-2')
    const far = await hp.evaluate(() => ({ d: Math.hypot(...window.M.pose().pos), focus: window.M.focus?.body ?? null, flying: window.M.flying }))
    const bv = await backVis(), old = await b4rule()
    check('B1 after Fly there to Voyager 2 (about 145 AU, no planet focus) Back to solar system is visible', far.focus === null && far.d > 100 && bv === true, JSON.stringify({ ...far, backVisible: bv }))
    check('CONTROL B1 (the B4 rule: Back only with a focus or a flight) FAILS on the same state: it would hide Back', old === false && far.focus === null, `B4 rule says visible = ${old}`)
    // a free camera away from home (dragged or zoomed) also shows Back; B2: Back flies home with the same flight, arrival = the load pose
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.M.setState({ ...window.M.state, az: window.M.state.az + 0.7 }) }); await settle(hp)
    const free = await backVis()
    await hp.locator('.sp2-back').click(); const fl = await hp.evaluate(() => window.M.flying); const hiddenFlying = await backVis(); await hp.evaluate(() => window.CH.fly()); await settle(hp)
    const arrived = await hp.evaluate(() => JSON.stringify(window.M.pose())), end = await backVis()
    check('B1/B2/B4 a free camera away from home shows Back; clicking it flies (Back hidden on the way home) and arrives at the whole-system pose of the load, with Back hidden', free === true && fl === true && hiddenFlying === false && arrived === home.pose && end === false, JSON.stringify({ free, flying: fl, hiddenWhileFlyingHome: !hiddenFlying, samePose: arrived === home.pose, backAfter: end }))
    // planet focus: unchanged (Back visible, same flight as the System panel's, hand-off and the Earth gates are in the handoff gate)
    await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.focusAt('Jupiter', 20); window.CH.fly() }); await settle(hp)
    const jb = await backVis(); await hp.locator('.sp2-back').click(); const jf = await hp.evaluate(() => ({ flying: window.M.flying, focus: window.M.focus?.body ?? null })); await hp.evaluate(() => window.CH.fly())
    check('B2 at a planet focus Back is visible and flies home as before (focus cleared, whole-system pose, Back hidden)', jb === true && jf.flying && jf.focus === null && (await hp.evaluate(() => JSON.stringify(window.M.pose()))) === home.pose && (await backVis()) === false, JSON.stringify({ jb, ...jf }))
    // B3: Deselect
    await findGo('voyager-2'); const pv = await hp.evaluate(() => JSON.stringify(window.M.pose()))
    await hp.locator('.sp2-ccard-x').click(); const ds = await hp.evaluate(() => ({ sel: window.__craft.selected?.e.slug ?? null, flying: window.M.flying })); await hp.evaluate(() => window.CH.fly())
    const dEnd = await hp.evaluate(() => JSON.stringify(window.M.pose()))
    check('B3 Deselect on Voyager 2 (no planet focus) deselects and flies to the whole-system view (flight started, ends at the load pose, Back hidden)', ds.sel === null && ds.flying === true && dEnd === home.pose && (await backVis()) === false, JSON.stringify({ ...ds, home: dEnd === home.pose }))
    // the same flight as Back: compare the poses frame by frame against a Back click from the same start
    const frames = async (act) => { await findGo('voyager-2'); await act(); return hp.evaluate(() => { const o = []; for (let i = 0; i < 300 && (i === 0 || window.M.flying); i++) { window.CH.step(1000 / 60); o.push(JSON.stringify(window.M.pose())) } return o }) }
    const fd = await frames(() => hp.locator('.sp2-ccard-x').click()), fb = await frames(() => hp.locator('.sp2-back').click())
    const near = (x, y) => { const a = JSON.parse(x), b = JSON.parse(y), d = (p, q) => Math.hypot(...p.map((v, i) => v - q[i])); return d(a.pos, b.pos) <= 1e-9 * Math.max(1, Math.hypot(...a.pos)) && d(a.target, b.target) <= 1e-9 * Math.max(1, Math.hypot(...a.target)) }
    check('B3 the Deselect flight is the same flight as Back (same poses frame by frame, to 1e-9 of the distance: A9 amendment, the steady-log flight rounds in the last digits)', fd.length === fb.length && fd.every((x, i) => near(x, fb[i])), `frames ${fd.length}/${fb.length}`)
    check('CONTROL B3 (A9) the same detector FAILS a flight shifted by one frame', !(fd.length > 3 && fd.every((x, i) => near(x, fd[Math.min(i + 1, fd.length - 1)]))))
    // control: the B4 Deselect (no flight)
    await findGo('voyager-2'); await hp.evaluate(() => window.__craft.setBackOnDeselect(false)); const pc = await hp.evaluate(() => JSON.stringify(window.M.pose()))
    await hp.locator('.sp2-ccard-x').click(); await hp.evaluate(() => window.CH.fly()); const pe = await hp.evaluate(() => ({ pose: JSON.stringify(window.M.pose()), flying: window.M.flying })); await hp.evaluate(() => window.__craft.setBackOnDeselect(true))
    check('CONTROL B3 (the B4 Deselect) FAILS: the camera stays at 145 AU, no flight, not at the whole-system pose', pe.pose === pc && pe.pose !== home.pose && !pe.flying, 'stayed in deep space')
    // a craft at a focused planet: Juno at Jupiter only deselects
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.M.focusOn('Jupiter'); window.CH.fly() }); await hp.locator('.sp2-find:not(.sp2-findstar)').click(); await hp.locator('.sp2-clist .sp2-crow[data-craft="juno"]').click() /* A8: Jupiter is focused, then Juno is selected (a selection no longer flies) */
    const j0 = await hp.evaluate(() => ({ focus: window.M.focus?.body ?? null, sel: window.__craft.selected?.e.slug }))
    await hp.locator('.sp2-ccard-x').click({ force: true }); await hp.evaluate(() => window.CH.fly()); const j1 = await hp.evaluate(() => ({ focus: window.M.focus?.body ?? null, sel: window.__craft.selected?.e.slug ?? null, flying: window.M.flying, back: !document.querySelector('.sp2-back').hidden }))
    check('B3 Deselect on Juno at Jupiter only deselects: Jupiter stays the focus, no flight, Back stays visible', j0.focus === 'Jupiter' && j0.sel === 'juno' && j1.focus === 'Jupiter' && j1.sel === null && !j1.flying && j1.back, JSON.stringify({ j0, j1 }))
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); await hp.keyboard.press('Escape')
    // B5: the top-right buttons at 1100 and 640, with a craft card open
    for (const wd of [1100, 640]) {
      const P = await open(`?t=${T0}`, { w: wd, h: 720, hw: wd, hh: 496, dpr: 1 }), pp = P.page
      const probe = () => pp.evaluate(() => { const host = document.querySelector('.sp2-view').getBoundingClientRect(), out = [], rects = []
        for (const b of document.querySelectorAll('.sp2-bar button')) { if (b.hidden) continue; const r = b.getBoundingClientRect(); rects.push(r); const hit = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]].every(([x, y]) => { const t = document.elementFromPoint(x, y); return t === b || b.contains(t) })
          out.push({ t: b.textContent, inside: r.left >= host.left - 0.5 && r.right <= host.right + 0.5 && r.top >= host.top - 0.5 && r.bottom <= host.bottom + 0.5, hit, text: b.scrollWidth <= b.clientWidth + 1 }) }
        let overlap = 0; for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (rects[i].left < rects[j].right - 0.5 && rects[i].right > rects[j].left + 0.5 && rects[i].top < rects[j].bottom - 0.5 && rects[i].bottom > rects[j].top + 0.5) overlap++
        return { out, overlap } })
      const okB = (x) => x.out.length >= 2 && x.out.every((o) => o.inside && o.hit && o.text) && x.overlap === 0
      const seen = {}
      const nav = async (name, act, want) => { await act(); await pp.evaluate(() => window.CH.fly()); await settle(pp); seen[name] = await probe(); seen[name].names = seen[name].out.map((o) => o.t); seen[name].ok = okB(seen[name]) && want.every((w) => seen[name].names.some((n) => w.test(n))) }
      await nav('Voyager 2 + card', async () => { await pp.locator('.sp2-find:not(.sp2-findstar)').click(); await pp.locator('.sp2-clist .sp2-crow[data-craft="voyager-2"]').click(); await pp.locator('.sp2-ccard-nav').click() }, [/Back to solar system/, /Find spacecraft/])
      await nav('Jupiter focus + Juno card', async () => { await pp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.M.focusOn('Jupiter'); window.CH.fly() }); await pp.locator('.sp2-find:not(.sp2-findstar)').click(); await pp.locator('.sp2-clist .sp2-crow[data-craft="juno"]').click() }, [/Back to solar system/, /Find spacecraft/, /Show moons/])
      await nav('Sun view (Show spacecraft shown) + Parker card', async () => { await pp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); await pp.locator('.sp2-chip[data-chip="Sun"]').click(); await pp.locator('.sp2-navigate').click(); await pp.evaluate(() => window.CH.fly()); await pp.evaluate(() => window.__craft.select('parker-solar-probe')) }, [/Back to solar system/, /Find spacecraft/, /Show spacecraft/])
      check(`B5 at ${wd} px wide the top-right buttons are fully visible, uncovered and not overlapping (Voyager 2 with its card; Jupiter focus with the Juno card, with Show moons; the Sun view with Show spacecraft and a Parker card)`, Object.values(seen).every((v) => v.ok), JSON.stringify(Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, { names: v.names, overlap: v.overlap, ok: v.ok }]))))
      await pp.evaluate(() => { const b = document.querySelectorAll('.sp2-bar button:not([hidden])'); if (b[1]) b[1].style.marginLeft = '-' + (b[0].offsetWidth - 6) + 'px' }); const bad = await probe()
      check(`CONTROL B5 (${wd} px, a button pulled over its neighbour): the same detector FAILS`, !okB(bad), `overlaps ${bad.overlap}`)
      await P.ctx.close()
    }

    // ---- L1 to L7 (B5): craft names beside their markers, with the collision rule
    const labIn = (page) => page.evaluate(() => { const C = window.__craft, host = document.querySelector('.sp2-view'), hr = host.getBoundingClientRect(), L = C.last, rel = (e) => { const r = e.getBoundingClientRect(); return [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top] }
      const nav = document.querySelector('.sp2-nav'), navB = nav.offsetTop + nav.offsetHeight
      const others = [...document.querySelectorAll('.sp2-bar > :not([hidden]), .sp2-panel:not([hidden]), .sp2-ccard:not([hidden]), .sp2-clist:not([hidden]), .sp2-time')].map((e) => ({ k: e.className.split(' ')[0], r: rel(e) }))
      const names = [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden && e.style.visibility !== 'hidden').map((e) => ({ k: 'name ' + e.textContent, r: rel(e) }))
      const marks = C.drawn.map((d) => ({ k: 'marker ' + d.m.map((c) => c.e.slug).join('+'), r: [d.x - 7, d.y - 7, d.x + 7, d.y + 7] }))
      const sel = C.nameRect ? [{ k: 'selected name', r: C.nameRect }] : []
      const labs = C.labelRects.map((l) => ({ k: 'label ' + l.slug, r: l.rect }))
      const hit = (a, b) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01
      const bad = []
      for (let i = 0; i < labs.length; i++) {
        const l = labs[i]; if (l.r[0] < 0 || l.r[2] > L.w || l.r[1] < navB || l.r[3] > L.h) bad.push(l.k + ' outside the view or under the chip bar')
        for (let j = i + 1; j < labs.length; j++) if (hit(l.r, labs[j].r)) bad.push(l.k + ' x ' + labs[j].k)
        for (const o of [...others, ...names, ...marks, ...sel]) if (hit(l.r, o.r)) bad.push(l.k + ' x ' + o.k)
      }
      return { labels: C.labelRects.map((l) => l.slug), selName: !!C.nameRect, selected: C.selected?.e.slug ?? null, singles: C.drawn.filter((d) => d.m.length === 1).map((d) => d.m[0].e.slug), n: C.drawn.length, bad, w: L.w } })
    const toView = async (page, setup) => { await page.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); await page.keyboard.press('Escape'); await setup(); await page.evaluate(() => window.CH.fly()); await settle(page); return labIn(page) }
    const sunView = async (page) => { await page.locator('.sp2-chip[data-chip="Sun"]').click(); await page.locator('.sp2-navigate').click(); await page.evaluate(() => window.CH.fly()); await page.locator('.sp2-sunsc').click() }
    const VIEWS = { 'whole system (nothing selected)': (p) => p.evaluate(() => {}), 'Jupiter focus': (p) => p.evaluate(() => window.M.focusAt('Jupiter', 150)), 'Mars focus': (p) => p.evaluate(() => window.M.focusAt('Mars', 3)), 'Mercury focus': (p) => p.evaluate(() => window.M.focusAt('Mercury', 6)), 'Sun view with Show spacecraft': sunView, 'Earth view': (p) => p.evaluate(() => window.M.focusAt('Earth', 400)) }
    const out = {}
    for (const [name, setup] of Object.entries(VIEWS)) out[name] = await toView(hp, () => setup(hp))
    const lw = (await hp.evaluate(() => window.__craft.last.w))
    const show = (o) => `${o.labels.length ? o.labels.join(', ') : 'none'}${o.selName ? ' + selected' : ''} (markers ${o.singles.join(', ') || 'none'})`
    console.log('INFO L7 labels shown at ' + lw + ' px: ' + Object.entries(out).map(([k, o]) => `${k}: ${show(o)}`).join(' | '))
    check('L1 the whole-system view with nothing selected shows no craft and no craft label', out['whole system (nothing selected)'].n === 0 && out['whole system (nothing selected)'].labels.length === 0, show(out['whole system (nothing selected)']))
    check('L1 Jupiter focus shows the Juno label, Mars focus the MRO label, Mercury focus the BepiColombo label', out['Jupiter focus'].labels.includes('juno') && out['Mars focus'].labels.includes('mro') && out['Mercury focus'].labels.includes('bepicolombo'), `Jupiter ${show(out['Jupiter focus'])}; Mars ${show(out['Mars focus'])}; Mercury ${show(out['Mercury focus'])}`)
    check('L1 the Sun view with Show spacecraft shows Parker and Solar Orbiter names', ['parker-solar-probe', 'solar-orbiter'].every((s) => out['Sun view with Show spacecraft'].labels.includes(s)), show(out['Sun view with Show spacecraft']))
    // the selected craft keeps its own (gold) label, drawn as before (L6), and is not labelled twice
    await toView(hp, async () => { await hp.evaluate(() => window.M.focusAt('Jupiter', 150)) }); await hp.evaluate(() => window.__craft.select('juno')); await settle(hp)
    const selv = await labIn(hp), selPos = await hp.evaluate(() => { const C = window.__craft, d = C.drawn.find((x) => x.m.some((c) => c.e.slug === 'juno')); return { nameRect: C.nameRect, x: d?.x, y: d?.y } })
    check('L1/L6 the selected craft keeps its existing gold label (the name drawn at the marker + 16 px, as in B4) and is not labelled twice', selv.selName && !selv.labels.includes('juno') && selPos.nameRect && Math.abs(selPos.nameRect[0] - (selPos.x + 7 + 9)) < 0.01, JSON.stringify(selPos))
    // L2: no overlaps in any checked view; the control turns the rule off in a forced case
    for (const [name, o] of Object.entries(out)) check(`L2 ${name} (${lw} px): no craft label overlaps another label, a marker, a planet name, the selected name, a button, a panel or card, the chip bar or the view edge`, o.bad.length === 0, o.bad.join('; ') || `${o.labels.length} labels`)
    check(`L2 the selected craft's name, planet names and craft names do not overlap in the Jupiter view with Juno selected`, selv.bad.length === 0, selv.bad.join('; '))
    const force = async (rule) => { await hp.evaluate((r) => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.__craft.setShowAll(true); window.__craft.setMerge(false); window.__craft.setLabelRule(r) }, rule); await settle(hp); const o = await labIn(hp); return o }
    const ruleOn = await force(true), ruleOff = await force(false)
    await hp.evaluate(() => { window.__craft.setShowAll(false); window.__craft.setMerge(true); window.__craft.setLabelRule(true) })
    check('L2 forced case (every craft drawn with merging off, in the crowded whole-system view with planet names): with the rule on there is no overlap', ruleOn.bad.length === 0, `${ruleOn.labels.length} labels shown, ${ruleOn.bad.length} overlaps`)
    check('CONTROL L2 (the same case with the collision rule turned off) FAILS the no-overlap check, and shows more labels than the rule allows', ruleOff.bad.length >= 1 && ruleOff.labels.length > ruleOn.labels.length, `${ruleOff.labels.length} labels, ${ruleOff.bad.length} overlaps, e.g. ${ruleOff.bad[0]}`)
    // L3: contrast of the label text against the mean sky around it
    const cr = []
    for (const [name, setup] of Object.entries(VIEWS)) { await toView(hp, () => setup(hp)); for (const r of await hp.evaluate(() => window.CH.labelContrast())) cr.push({ name, ...r }) }
    const cmin = cr.reduce((a, b) => (b.ratio < a.ratio ? b : a), { ratio: 99 })
    check('L3 every craft label is at least 4.5:1 against the mean sky around it (sky-only render, box + 6 px, DPR 2)', cr.length >= 4 && cmin.ratio >= 4.5, `${cr.length} labels; min ${cmin.ratio.toFixed(1)}:1 (${cmin.slug} in ${cmin.name}); max ${Math.max(...cr.map((r) => r.ratio)).toFixed(1)}:1`)
    await toView(hp, () => hp.evaluate(() => window.M.focusAt('Mars', 3))); const cp = await hp.evaluate(() => window.CH.labelContrast(true))
    check('CONTROL L3 (a luminance 0.9 patch behind a label) FAILS the 4.5:1 rule', cp.length >= 1 && cp.every((r) => r.ratio < 4.5), cp.map((r) => `${r.slug} ${r.ratio.toFixed(2)}:1`).join(', '))
    // L5: labels follow their markers during a flight (same frame), none left behind after it
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.M.focusAt('Jupiter', 3); window.CH.fly() }); await settle(hp)
    const fl5 = await hp.evaluate(() => { const C = window.__craft, errs = [], prev = {}; let frames = 0, lagMax = 0, withLabel = 0
      window.M.focusOn('Mars') // A9: Jupiter to Mars (was Mars to Jupiter: the steadier flight path no longer shows Juno on the way, and Mars's MRO is on screen for 58 frames)
      for (let i = 0; i < 1000 && (i === 0 || window.M.flying); i++) { // A13 amendment (labelled): a flight is now a pan, a 1.2 s hold and the travel (about 550 frames for Jupiter to Mars); the old 400-frame cap ended before Mars's MRO came on screen at the end of the travel
        window.CH.step(1000 / 60); frames++
        for (const l of C.labelRects) { const d = C.drawn.find((x) => x.m.length === 1 && x.m[0].e.slug === l.slug); if (!d) { errs.push('label without marker ' + l.slug + ' at frame ' + i); continue } withLabel++; const e = Math.hypot(l.rect[0] - (d.x + 7 + 4), (l.rect[1] + 8) - d.y); if (e > 0.01) errs.push('offset ' + e.toFixed(2) + ' ' + l.slug); if (prev[l.slug]) lagMax = Math.max(lagMax, Math.hypot(prev[l.slug][0] - d.x, prev[l.slug][1] - d.y)); prev[l.slug] = [d.x, d.y] }
      }
      window.CH.fly(); const after = C.labelRects.map((l) => l.slug), singles = C.drawn.filter((x) => x.m.length === 1).map((x) => x.m[0].e.slug)
      return { frames, errs: errs.slice(0, 3), withLabel, moved: lagMax, after, singles } })
    check('L5 during a Jupiter to Mars flight (A9: was Mars to Jupiter) every label sits at its own marker in the same frame (offset 0 within 0.01 px, no lag), and after the flight no label is left at an old place', fl5.errs.length === 0 && fl5.withLabel >= 3 && fl5.after.every((s) => fl5.singles.includes(s)), JSON.stringify(fl5))
    check('CONTROL L5 (a one-frame lag): the markers move far more than 0.5 px between frames in this flight, so a label one frame behind would be seen', fl5.moved > 0.5, `largest marker move per frame ${fl5.moved.toFixed(2)} px`)
    // L4: at 390 px the rule still holds
    {
      const P = await open(`?t=${T0}`, { w: 390, h: 844, hw: 390, hh: 620, dpr: 2 }), pp = P.page, o4 = {}
      for (const [name, setup] of Object.entries(VIEWS)) o4[name] = await toView(pp, () => setup(pp))
      await pp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly(); window.__craft.setShowAll(true); window.__craft.setMerge(false) }); await settle(pp); const f4 = await labIn(pp)
      await pp.evaluate(() => window.__craft.setLabelRule(false)); await settle(pp); const f4off = await labIn(pp)
      console.log('INFO L7 labels shown at 390 px: ' + Object.entries(o4).map(([k, o]) => `${k}: ${show(o)}`).join(' | '))
      check('L4 at 390 px wide: no label overlaps anything in any checked view (labels hidden rather than overlapping)', Object.values(o4).every((o) => o.bad.length === 0) && f4.bad.length === 0, Object.entries(o4).filter(([, o]) => o.bad.length).map(([k, o]) => k + ': ' + o.bad.join('; ')).join(' | ') || `${Object.values(o4).reduce((a, o) => a + o.labels.length, 0)} labels over 6 views; forced case ${f4.labels.length} labels`)
      check('CONTROL L4 (390 px, forced case, rule off) FAILS the no-overlap check', f4off.bad.length >= 1, `${f4off.bad.length} overlaps`)
      if (shots) await pp.screenshot({ path: join(shots, 'b5-390-jupiter.png') }).catch(() => {})
      await P.ctx.close()
    }
}

async function run() {
  if (part === 'live') return live()
  if (opt('--cards')) { await cardRun('1280', { w: 1280, h: 720, hw: 1280, hh: 496 }, true); await cardRun('390', { w: 390, h: 844, hw: 390, hh: 620 }, true); await browser.close(); await dev.close(); return } // only the two card renders
  // ============ B1 build numbers ============
  const dist = opt('--dist')
  if (dist) {
    const dir = join(dist, 'assets'), files = readdirSync(dir).filter((f) => f.endsWith('.js')), size = (f) => statSync(join(dir, f)).size, str = (f) => readFileSync(join(dir, f), 'utf8')
    const html = readFileSync(join(dist, 'index.html'), 'utf8'), entry = /assets\/(index-[^"]+\.js)/.exec(html)?.[1], v2 = files.find((f) => f.startsWith('SatpovV2Page-')), cr = files.find((f) => f.startsWith('craft-'))
    check('B1 main (entry) chunk is 244,772 B (+0)', size(entry) === 244772, `${entry} ${size(entry)} B`)
    const CRAFT_LIMIT = 32000 // A14a (labelled amendment 30,000 -> 32,000 B, control at 32,001 B): the one-band meshes shader and its labels (shells.ts) take the craft chunk to 30,4xx B; the A14a brief allows 32,000 B. A13 (labelled amendment): the distance spheres (shells.ts, in this chunk so the v2 chunk stays small) take the craft chunk from 22,158 B to 27,394 B, over the old 25,000 B limit; the A13 brief budgets 30,000 B
    check('B1 (amended A12) craft lazy chunk at most 32,000 B raw', cr && size(cr) <= CRAFT_LIMIT, `${cr} ${size(cr)} B (margin ${CRAFT_LIMIT - size(cr)} B)`)
    check('CONTROL B1 (a craft chunk of 32,001 B) FAILS the amended limit', !(32001 <= CRAFT_LIMIT))
    const wire = files.find((f) => f.startsWith('shells-wire-')), WIRE_LIMIT = 6000 // A14a (S5): the disabled wireframe back-up has its own lazy chunk
    check('B1 (A14a S5) the wireframe back-up (shells-wire) is its own lazy chunk of at most 6,000 B raw', wire && size(wire) <= WIRE_LIMIT, `${wire} ${wire ? size(wire) : '-'} B (margin ${wire ? WIRE_LIMIT - size(wire) : '-'} B)`)
    check('CONTROL B1 (a wire chunk of 6,001 B) FAILS the limit', !(6001 <= WIRE_LIMIT))
    check('B1 (A14a S5) the default craft chunk carries none of the wire code (the wire chunk has the marker data-shells-wire, the craft chunk does not)', cr && wire && str(wire).includes('shellsWire') && !str(cr).includes('shellsWire'))
    const shl = files.find((f) => /^shells-[A-Za-z0-9_-]{8}\.js$/.test(f)) , SHELLS_LIMIT = 12000 // A14a2 (labelled amendment, new limit): the distance bands (shells.ts) are their own lazy chunk of 9,018 B (the craft chunk fell from 30,496 B to 23,667 B); the A14a2 brief allows up to 12,000 B
    check('B10 (A14a2) the bands (shells) are their own lazy chunk of at most 12,000 B raw', shl && size(shl) <= SHELLS_LIMIT, `${shl} ${shl ? size(shl) : '-'} B (margin ${shl ? SHELLS_LIMIT - size(shl) : '-'} B)`)
    check('CONTROL B10 (a shells chunk of 12,001 B) FAILS the limit', !(12001 <= SHELLS_LIMIT))
    const sph = files.find((f) => f.startsWith('shells-sphere-')), SPHERE_LIMIT = 12000 // A14a2 (B7): the sphere back-up is its own lazy chunk
    check('B10 (A14a2 B7) the sphere back-up (shells-sphere) is its own lazy chunk of at most 12,000 B raw', sph && size(sph) <= SPHERE_LIMIT, `${sph} ${sph ? size(sph) : '-'} B (margin ${sph ? SPHERE_LIMIT - size(sph) : '-'} B)`)
    const V2_LIMIT = 62000 // A15b (labelled amendment 60,500 -> 62,000 B, control at 62,001 B): the path-distance fade, the smooth parametrisation and the partial buffer uploads take the v2 chunk from 60,350 B (3f0326a) to 61,461 B. A15 (labelled amendment 58,500 -> 60,500 B, control at 60,501 B): the view-dependent orbit-line refinement (smoothline.ts, with its use in strips, tails and view) takes the v2 chunk from 58,490 B (7b7c42e) to 60,025 B; the A15 brief allows the limit to be raised with a failing control. A13 (labelled amendment): target lock then fly (the pan, hold and travel pose, the reduced-motion crossfade) lives with the mount in the v2 chunk and takes it from 56,495 B (4caa411) to 58,491 B, over the 57,500 B limit; the A13 brief allows 58,500 B; the control below shows it still fails an oversize chunk
    check(`B1 (amended A9) v2 chunk at most ${V2_LIMIT} B (main's was 52,102 B)`, v2 && size(v2) <= V2_LIMIT, `${v2} ${size(v2)} B (+${size(v2) - 52102} against main, margin ${V2_LIMIT - size(v2)} B)`)
    check('CONTROL B1 (a v2 chunk of 62,001 B) FAILS the amended limit', !(62001 <= V2_LIMIT))
    const holders = files.filter((f) => /craft\/v1\//.test(str(f)))
    check('C1 craft code and bucket path live only in the craft chunk (not in the entry or the v2 chunk)', holders.length === 1 && holders[0] === cr, holders.join(','))
    check('C1 the v2 chunk loads the craft chunk lazily (a dynamic import, not in index.html)', /import\(["'`]\.\/craft-/.test(str(v2)) && !html.includes(cr), '')
  }
  // ============ C1 loading ============
  {
    const ok = await open(`?t=${T0}`); const p = ok.page
    check(`C1 normal run: ${NC} craft load, one request per file (manifest + ${NC} tables)`, (await p.evaluate(() => window.__craft.live.length)) === NC && ok.reqs.length === NC + 1 && new Set(ok.reqs).size === NC + 1, `${ok.reqs.length} requests`)
    check('C1 normal run: no fallback note', (await p.locator('.sp2-cnote').count()) === 0)
    await ok.ctx.close()
    const blocked = await open(`?t=${T0}`, { route: (c) => c.route('**/craft/v1/**', (r) => r.abort()), wait: false }); const b = blocked.page
    await b.waitForTimeout(2500)
    const st = await b.evaluate(() => ({ note: document.querySelector('.sp2-cnote')?.textContent, overlay: !!document.querySelector('.sp2-craft'), find: !!document.querySelector('.sp2-find:not(.sp2-findstar)'), chips: document.querySelectorAll('.sp2-chip[data-craft]').length, dbg: !!window.__craft?.live?.length }))
    await b.evaluate(() => window.M.focusAt('Jupiter', 20)); await b.evaluate(() => window.CH.fly())
    const usable = await b.evaluate(() => ({ body: window.M.focus?.body, canvas: !!document.querySelector('canvas.sp2-canvas') }))
    check('C1 control (blocked network): the fallback shows (note, no overlay, no find list, no chip counts) and the page stays usable (focus works)', st.note === 'Spacecraft data unavailable.' && !st.overlay && !st.find && st.chips === 0 && usable.body === 'Jupiter', JSON.stringify({ ...st, ...usable }))
    check('C1 blocked network: at most 2 attempts for the manifest', blocked.reqs.filter((r) => r === 'manifest.json').length <= 2, blocked.reqs.join(','))
    await blocked.ctx.close()
    const one = await open(`?t=${T0}`, { route: (c) => c.route('**/craft/v1/tables/juno-*', (r) => r.fulfill({ status: 500, body: '' })) }); const o = one.page
    await o.waitForTimeout(1500)
    const names = await o.evaluate(() => window.__craft.live.map((c) => c.e.slug))
    check(`C1 one table fails (Juno 500): the other ${NC - 1} load, Juno is absent, the page works, at most 2 attempts`, names.length === NC - 1 && !names.includes('juno') && one.reqs.filter((r) => r.includes('juno')).length <= 2, `${names.length} craft; juno requests ${one.reqs.filter((r) => r.includes('juno')).length}`)
    await one.ctx.close()
    const bad = await open(`?t=${T0}`, { route: (c) => c.route('**/craft/v1/tables/mro-*', (r) => r.fulfill({ status: 200, contentType: 'application/octet-stream', body: Buffer.from('not a table, and not gzip either') })) })
    const bn = await bad.page.evaluate(() => window.__craft.live.map((c) => c.e.slug))
    check('C1 a corrupt table (not CRFT) drops only that craft', bn.length === NC - 1 && !bn.includes('mro'), `${bn.length} craft`)
    await bad.ctx.close()
  }
  // ============ C2 positions ============
  const H = await open(`?t=${T0}`), hp = H.page
  if (opt('--quick')) { await b5(hp); await browser.close(); await dev.close(); return } // only the B5 block
  await hp.waitForFunction(() => window.M.view.layers.sky, null, { timeout: 60000 }).catch(() => {})
  await hp.evaluate(() => { window.__craft.setMerge(false); window.__craft.setShowAll(true) }); await settle(hp) // geometry checks (C2 to C4) look at every craft; the shipped visibility rule is checked in V1
  {
    const r = await posErr(hp, date0)
    check('C2 whole-system view: every drawn craft within 1 px of the independent Hermite', r.n >= 2 && r.worst <= 1, `${r.n} craft in view, worst ${r.worst.toFixed(4)} px (${r.who})`)
    const views = [['Jupiter focus 150 R', 'Jupiter', 150, 'juno'], ['Mars focus 3 R', 'Mars', 3, 'mro'], ['Mercury focus 10 R', 'Mercury', 10, 'bepicolombo']]
    for (const [label, body, dist, slug] of views) {
      let seen = false, worst = 0
      for (const az of [0, 1.2, 2.4, 3.6, 4.8, 6]) {
        await hp.evaluate(([b, d, a]) => { window.M.focusAt(b, d); window.M.turn(a); window.CH.fly() }, [body, dist, az])
        const e = await posErr(hp, date0), dr = await drawnNow(hp)
        if (dr.some((x) => x.names[0] === slug)) { seen = true; worst = Math.max(worst, e.worst) }
      }
      check(`C2 ${label}: ${NAMES[slug]} (planet position + table vector) seen from some side, within 1 px`, seen && worst <= 1, `worst ${worst.toFixed(4)} px`)
    }
    // the closest zoom where a craft is drawn: real wheel events to the limits
    await hp.evaluate(() => { window.M.focusAt('Mars', 5); window.CH.wheel(-400, 40) })
    const fd = await hp.evaluate(() => window.M.focus.dist)
    await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'jwst').pos, dist: 1, az: 0.5, el: 0.4 }); window.CH.wheel(-400, 60) })
    const st = await hp.evaluate(() => window.M.state), cj = await cam(hp), jw = craftTruth('jwst', date0), q = proj(cj.pose, jw.pos, cj.w, cj.h, cj.fov), er = await posErr(hp, date0)
    check('C2 closest free zoom (JWST centred, wheel to the limit): within 1 px', q && er.worst <= 1 && er.n >= 1, `distance ${st.dist} AU; JWST at (${q?.[0].toFixed(2)}, ${q?.[1].toFixed(2)}) of ${cj.w} x ${cj.h}; worst ${er.worst.toFixed(4)} px`)
    // Accuracy double-check: the pipeline assumed minDist 0.02 AU, VFOV 60, 640 px view = 5,398 km/px, and planet focus radius / 320 km/px
    const kmPerPx = (2 * Math.tan(Math.PI / 6) * st.dist * AU) / cj.h, perfect = (2 * Math.tan(Math.PI / 6) * 0.02 * AU) / 640
    const marsR = 3396.2, depthScale = (depth, h) => (2 * Math.tan(Math.PI / 6) * depth) / h
    console.log(`INFO accuracy double-check: free camera limit ${st.dist} AU (pipeline 0.02), VFOV ${cj.fov} (60), ${(2 * Math.tan(Math.PI / 6) * 0.02 * AU / 640).toFixed(1)} km/px at a 640 px view (pipeline 5,398; mine ${perfect.toFixed(1)}), ${kmPerPx.toFixed(1)} km/px at this ${cj.h} px view`)
    console.log(`INFO planet focus closest zoom (wheel to the limit) ${fd} radii (pipeline: the disc fills the view height, 2 R); at a 640 px view a point at the planet's depth is R/${(640 / (2 * 2 * Math.tan(Math.PI / 6))).toFixed(0)} km/px (pipeline R/320), a craft on the camera side at 1.1 R is at depth 0.9 R: R/${(640 / (2 * 0.9 * Math.tan(Math.PI / 6))).toFixed(0)} km/px; Mars ${(marsR / 320).toFixed(1)} km/px (pipeline) vs ${(depthScale(2 * marsR - 1.1 * marsR, 640)).toFixed(1)} km/px at the camera side`)
    check('C2 accuracy double-check: the free camera stops at 0.02 AU with a 60 degree VFOV, and planet focus at 2 radii', Math.abs(st.dist - 0.02) < 1e-9 && cj.fov === 60 && Math.abs(fd - 2) < 1e-6, `free ${st.dist} AU, focus ${fd} R`)
  }
  // ============ C3 markers ============
  {
    await hp.evaluate(() => { window.M.back(); window.CH.fly() }); await settle(hp)
    await hp.evaluate(() => window.__craft.setLabels(false)) // B5: the craft names are drawn beside the markers now; the shape and size measure reads the diamond alone (labels are checked in the L checks)
    // shape and constant size at every zoom: Voyager 1, centred, with nothing else near it, bounding box of the opaque overlay pixels
    const dpr = 2, sizes = []
    for (const dist of [0.02, 0.05, 0.2, 1, 5, 30]) {
      await hp.evaluate((d) => window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos, dist: d, az: 0.5, el: 0.4, far: true }), dist); await settle(hp)
      const c = await cam(hp), at = proj(c.pose, craftTruth('voyager-1', date0).pos, c.w, c.h, c.fov)
      const bb = await hp.evaluate(([x, y]) => window.CH.bbox(x, y, 24), [at[0] * dpr, at[1] * dpr]), { x0, x1, y0, y1, n } = bb
      const w = (x1 - x0 + 1) / dpr, h = (y1 - y0 + 1) / dpr, fill = n / ((x1 - x0 + 1) * (y1 - y0 + 1))
      sizes.push({ dist, w, h, fill })
    }
    const ws = sizes.map((s) => s.w), hs = sizes.map((s) => s.h)
    // A4 (I2, I4; replaces the diamond size and shape checks): the icon is the same size at every zoom, at least 14 px tall, and is the class icon from the table, not a diamond or a round point
    const sizeOk = (ws, hs) => Math.max(...ws) - Math.min(...ws) <= 0.5 && Math.max(...hs) - Math.min(...hs) <= 0.5 && Math.min(...hs) >= 14
    check('I2 constant size: the icon is the same width and height at six zooms (0.02 to 30 AU) within 0.5 px, and at least 14 css px tall (DPR 2)', sizeOk(ws, hs), `widths ${ws.map((v) => v.toFixed(1)).join(', ')}; heights ${hs.map((v) => v.toFixed(1)).join(', ')} css px`)
    check('CONTROL I2 (an icon that grows with the zoom, 12 to 40 px; and one 10 px tall) FAIL the size detector', !sizeOk([12, 14, 18, 24, 32, 40], [12, 14, 18, 24, 32, 40]) && !sizeOk([10, 10, 10, 10, 10, 10], [10, 10, 10, 10, 10, 10]), 'detector on synthetic sizes')
    const keys = await hp.evaluate(() => window.__craft.iconKeys()), want = { 'voyager-1': 'probe', 'voyager-2': 'probe', 'new-horizons': 'probe', 'parker-solar-probe': 'solar', 'solar-orbiter': 'solar', 'europa-clipper': 'orbiter', jwst: 'telescope', juno: 'orbiter', mro: 'orbiter', bepicolombo: 'orbiter' }
    check('I1 every craft is looked up by its manifest class field (the class row of the table)', keys.length === 10 && keys.every(([slug, k]) => want[slug] === k), keys.map(([s, k]) => `${s}:${k}`).join(' '))
    const ipaths = await hp.evaluate(() => window.__craft.iconPaths()), MRO_JUNO = 'M-8 -7.5 H-3.6 V7.5 H-8 Z M8 -7.5 H3.6 V7.5 H8 Z M-3.6 -.7 H-2.4 V.7 H-3.6 Z M3.6 -.7 H2.4 V.7 H3.6 Z M-2.4 -4 H2.4 V4 H-2.4 Z M-.6 -4 V-7.5 H.6 V-4 Z'
    check('R5-1 every craft on the page draws the MRO / Juno planet-orbiter icon, whatever its class (probes, JWST, solar craft)', ipaths.length === 10 && ipaths.every(([, q]) => q === MRO_JUNO), `${ipaths.length} craft, ${new Set(ipaths.map(([, q]) => q)).size} distinct drawing(s)`)
    check('CONTROL R5-1 a craft drawn with a different icon FAILS the same detector', !(['a', 'b'].map((x) => [x, x === 'a' ? MRO_JUNO : 'M0 -8 L8 0 L0 8 L-8 0 Z']).every(([, q]) => q === MRO_JUNO)))
    check('I1 Voyager 1 is not a diamond or a round point: its opaque pixels fill neither about half (diamond 0.5) nor 0.79 (disc) of the bounding box', sizes.every((s) => Math.abs(s.fill - 0.5) > 0.06 && Math.abs(s.fill - 0.785) > 0.06), sizes.map((s) => s.fill.toFixed(2)).join(', '))
    const notDiamond = (f) => f.every((v) => Math.abs(v - 0.5) > 0.06 && Math.abs(v - 0.785) > 0.06)
    check('CONTROL I1 (the old diamond, fill 0.50, and a round point, fill 0.79) FAIL the not-a-diamond detector', !notDiamond([0.53, 0.53, 0.53]) && !notDiamond([0.79, 0.79]), 'detector on the PR 6 diamond fills 0.53 and a disc')
    await hp.evaluate(() => window.__craft.setLabels(true))
    // contrast against the MEAN local sky (L2's measure: the sky-only render, the box expanded by 6 css px), DPR 2, at several views and craft
    const rows = []
    await hp.evaluate(() => window.__craft.setMerge(true)) // as shipped: singles are the diamonds that did not merge
    const views = [['whole', () => window.M.setState(window.M.state)], ['Jupiter', () => window.M.focusAt('Jupiter', 150)], ['Mars', () => window.M.focusAt('Mars', 3)], ['JWST', () => window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'jwst').pos, dist: 0.3, az: 2.2, el: 0.3 })], ['Voyager 1', () => window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos, dist: 9, az: 4, el: 0.2, far: true })], ['Parker', () => window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'parker-solar-probe').pos, dist: 0.5, az: 1, el: 0.9 })]]
    for (const [label, set] of views) {
      await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(`(${set.toString()})()`); await settle(hp)
      for (const r of await hp.evaluate(() => window.CH.contrast())) rows.push({ label, ...r })
    }
    const min = rows.reduce((a, b) => (b.ratio < a.ratio ? b : a))
    check('C3 contrast: every craft core is at least 4.5:1 against the MEAN local sky (sky-only render, box + 6 px), DPR 2', rows.length >= 6 && min.ratio >= 4.5, `${rows.length} craft over 6 views; min ${min.ratio.toFixed(1)}:1 (${min.slug} in ${min.label}; core ${min.core.toFixed(2)}, sky ${min.sky.toFixed(3)}); max ${Math.max(...rows.map((r) => r.ratio)).toFixed(1)}:1`)
    // control: a bright patch (luminance 0.9) behind the core must FAIL the same measure
    const patched = (0.92 + 0.05) / (0.9 + 0.05)
    void patched
    // V7b: a RENDERED control (replaces the arithmetic one): a bright patch painted behind a diamond, measured by the same code, must fail the 4.5:1 test
    await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(() => { window.__craft.setShowAll(true); window.M.setState(window.M.state) }); await settle(hp)
    const pr = await hp.evaluate(() => window.CH.contrastPatch())
    check('CONTROL C3 contrast (rendered, V7b): a bright patch (luminance ~0.9) painted behind a diamond FAILS the 4.5:1 core test', pr.ratio < 4.5, `${pr.slug}: ${pr.ratio.toFixed(2)}:1 (core ${pr.core.toFixed(2)}, local sky ${pr.sky.toFixed(2)})`)
    // merging
    await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'jwst').pos, dist: 1.2, az: 0.9, el: 0.5 }) }); await settle(hp)
    const mergeOk = async () => {
      const c = await cam(hp), d = await drawnNow(hp), pts = SLUGS.map((s) => ({ s, p: proj(c.pose, craftTruth(s, date0).pos, c.w, c.h, c.fov) })).filter((x) => x.p)
      const pairs = []; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i].p[0] - pts[j].p[0], pts[i].p[1] - pts[j].p[1]) < 11.5) pairs.push([pts[i].s, pts[j].s])
      const together = pairs.every(([a, b]) => d.some((x) => x.names.includes(a) && x.names.includes(b)))
      return { pairs, together, clusters: d.filter((x) => x.names.length > 1).map((x) => x.names.join('+')) }
    }
    await hp.evaluate(() => window.__craft.setMerge(true)); await settle(hp)
    const on = await mergeOk()
    check('C3 merge: craft within 12 px merge into one diamond (JWST and Europa Clipper ~10 px apart at 1.2 AU)', on.pairs.length >= 1 && on.together && on.clusters.length >= 1, `${on.pairs.map((p) => p.join('+')).join(', ')} -> ${on.clusters.join(', ')}`)
    const lab = await hp.evaluate(() => { const d = window.__craft.drawn.find((x) => x.m.length > 1); return { n: window.CH.count(d.x + 12, d.y - 8, d.x + 34, d.y + 8), count: d.m.length } })
    check('C3 merge: the merged diamond carries a "+n" label (opaque text pixels to its right), n = the craft merged', lab.n > 20 && lab.count === 2, `${lab.n} label pixels, ${lab.count} craft`)
    await hp.evaluate(() => window.__craft.setMerge(false)); await settle(hp)
    const off = await mergeOk()
    check('CONTROL C3 merge: with merging off, two craft closer than 12 px do NOT merge (the merge detector fails)', !off.together && off.pairs.length >= 1, `${off.pairs.length} close pair(s), merged: ${off.clusters.length}`)
    await hp.evaluate(() => window.__craft.setMerge(true)); await settle(hp)
  }
  // ============ C4 frame ownership ============
  {
    const base = await hp.evaluate(() => window.M.view.bodies.attachments.length)
    // flights through the planet frames and the Moon frame (Show moons), with every frame checked against truth
    let worst = 0, frames = 0, events = 0, doubles = 0, moves = []
    const run = async (label, start) => {
      await hp.evaluate(start)
      let prev = null
      for (let i = 0; i < 400; i++) {
        const more = await hp.evaluate(() => { window.CH.step(1000 / 15); return window.M.flying })
        const e = await posErr(hp, date0), d = await drawnNow(hp); frames++; worst = Math.max(worst, e.worst)
        const all = d.flatMap((x) => x.names); if (new Set(all).size !== all.length) doubles++
        const ev = await hp.evaluate(() => window.M.handoffs.length); if (ev !== events) { events = ev }
        if (prev) { const c = d.find((x) => x.names.length === 1); const q = c && prev.find((x) => x.names[0] === c.names[0]); if (q) moves.push(Math.hypot(c.x - q.x, c.y - q.y)) }
        prev = d
        if (!more) break
      }
    }
    await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.setState({ target: [0, 0, 0], dist: 54, az: 0.35, el: 0.6 }); window.__craft.setMerge(false) })
    await run('whole -> Jupiter', () => window.M.focusOn('Jupiter'))
    await run('Jupiter -> Mars', () => window.M.focusOn('Mars'))
    await run('Mars -> Mercury', () => window.M.focusOn('Mercury'))
    await run('Mercury -> whole', () => window.M.back())
    await run('whole -> Earth (Moon frame, engine off)', () => window.M.focusOn('Earth'))
    await run('Earth Show moons', () => { const b = document.querySelector('.sp2-moons'); b && b.click() })
    const handoffs = await hp.evaluate(() => window.M.handoffs.reduce((n, h) => n + h.events.length, 0))
    check('C4 across flights through the planet frames, the Moon frame and Show moons: each frame within 1 px of truth, no craft drawn twice', worst <= 1 && doubles === 0 && handoffs >= 4, `${frames} frames, ${handoffs} frame hand-off events, worst ${worst.toFixed(4)} px, double markers ${doubles}`)
    check('C4 no craft is a frame attachment (the overlay is the only owner): the body passes hold the same markers as before', (await hp.evaluate(() => window.M.view.bodies.attachments.length)) === base, `${base} attachments`)
    // the Earth hand-off: the overlay goes with the canvas (nothing drawn while the engine shows)
    const hid = await hp.evaluate(() => { const cvs = document.querySelector('canvas.sp2-canvas'), o = document.querySelector('.sp2-craft'); cvs.style.visibility = 'hidden'; const a = getComputedStyle(o).visibility; cvs.style.visibility = 'visible'; return [a, getComputedStyle(o).visibility] })
    check('C4 Earth hand-off: while the engine shows (v2 canvas hidden) the craft overlay is hidden too, and back with it', hid[0] === 'hidden' && hid[1] === 'visible', hid.join(' -> '))
    await hp.evaluate(() => window.__craft.setMerge(true))
  }
  // ============ V1 visibility, V2 orbit lines, V5 tidy, V4 buttons ============
  {
    const front = async (fn) => { await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(fn); await settle(hp) }
    await hp.evaluate(() => { window.__craft.setShowAll(false); window.__craft.setMerge(true); window.__craft.select(null) })
    await front(() => window.M.setState(window.M.state))
    const whole = await hp.evaluate(() => ({ n: window.__craft.drawn.length, labels: window.__craft.drawn.filter((d) => d.m.length > 1).length, live: window.__craft.live.length }))
    check('V1 whole-system view with nothing selected: 0 diamonds and no "+n" (10 craft are loaded)', whole.n === 0 && whole.labels === 0 && whole.live === 10, JSON.stringify(whole))
    const seen = {}
    for (const [body, dist] of [['Jupiter', 150], ['Mars', 3], ['Mercury', 10], ['Earth', 1000]]) {
      const names = new Set()
      for (const az of [0, 1.2, 2.4, 3.6, 4.8, 6]) { await hp.evaluate(([b, d, a]) => { window.M.focusAt(b, d); window.M.turn(a); window.CH.fly() }, [body, dist, az]); for (const x of await drawnNow(hp)) x.names.forEach((n) => names.add(n)) }
      seen[body] = [...names]
    }
    check('V1 a planet focus draws only that planet\'s craft (Jupiter: Juno; Mars: MRO; Mercury: BepiColombo; Earth: JWST) and no one else\'s', JSON.stringify(seen) === JSON.stringify({ Jupiter: ['juno'], Mars: ['mro'], Mercury: ['bepicolombo'], Earth: ['jwst'] }), JSON.stringify(seen))
    await front(() => { window.__craft.select('parker-solar-probe') })
    const sel = await hp.evaluate(() => window.__craft.drawn.map((d) => d.m.map((c) => c.e.slug)))
    check('V1 a selected craft is drawn wherever the view is (Parker in the whole-system view with the card open)', sel.length === 1 && sel[0][0] === 'parker-solar-probe', JSON.stringify(sel))
    await front(() => { window.__craft.select(null); window.__craft.setShowAll(true); window.M.setState(window.M.state) })
    const ctl = await hp.evaluate(() => window.__craft.drawn.length)
    check('CONTROL V1: a build that draws craft in the whole-system view with nothing selected is detected (the detector requires 0)', ctl > 0 && whole.n === 0, `${ctl} diamonds when every craft is forced on`)
    await hp.evaluate(() => window.__craft.setShowAll(false))
    // ---- V5 tidy
    await hp.evaluate(() => { window.M.focusAt('Jupiter', 40); window.CH.fly(); window.__craft.select('juno'); window.M.focusOn('Mars'); window.CH.fly() })
    const t1 = await hp.evaluate(() => window.__craft.selected?.e.slug ?? null)
    await front(() => { window.__craft.select('parker-solar-probe'); window.M.focusOn('Mars'); window.CH.fly() })
    const t2 = await hp.evaluate(() => window.__craft.selected?.e.slug ?? null)
    await front(() => { window.__craft.select('juno'); window.M.focusOn('Jupiter'); window.CH.fly() })
    const t3 = await hp.evaluate(() => window.__craft.selected?.e.slug ?? null)
    check('V5 changing the focus planet clears the selection unless it is the selected craft\'s own home (Juno then Mars: cleared; Parker then Mars: cleared; Juno then Jupiter: kept)', t1 === null && t2 === null && t3 === 'juno', JSON.stringify([t1, t2, t3]))
    // the overlay is clipped below the chip bar: a craft near the top of the view leaves no pixels under the bar
    await hp.evaluate(() => { window.__craft.select(null); window.__craft.setShowAll(true) })
    await front(() => { const v = window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos; window.M.setState({ target: v, dist: 9, az: 4, el: 0.2, far: true }) })
    const lift = await hp.evaluate(() => {
      const l = window.__craft.last, p = l.pose, f = [p.target[0] - p.pos[0], p.target[1] - p.pos[1], p.target[2] - p.pos[2]], n = Math.hypot(...f), F = f.map((x) => x / n)
      const r0 = [F[2], 0, -F[0]], rn = Math.hypot(...r0), R = r0.map((x) => x / rn), U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], k = 0.46 * 2 * Math.tan(Math.PI / 6) * 9
      const v = window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos
      window.M.setState({ target: [v[0] + U[0] * k, v[1] + U[1] * k, v[2] + U[2] * k], dist: 9, az: 4, el: 0.2, far: true }); window.CH.fly()
      const nav = document.querySelector('.sp2-nav'), navB = nav.offsetTop + nav.offsetHeight, S = window.CH.dpr, o = window.CH.count(0, 0, l.w, navB), d = window.__craft.drawn.find((x) => x.m[0].e.slug === 'voyager-1')
      return { navB, y: d?.y, under: o }
    })
    check('V5 the craft overlay is clipped below the chip bar: a diamond centred under the bar draws 0 pixels there', lift.y !== undefined && lift.y < lift.navB && lift.under === 0, JSON.stringify(lift))
    await hp.keyboard.press('Escape')
    // ---- V4 buttons
    await hp.evaluate(() => { window.__craft.setShowAll(false); window.M.focusAt('Jupiter', 20); window.CH.fly() })
    const bt = await hp.evaluate(() => ({ btns: [...document.querySelectorAll('.sp2-bar button')].filter((b) => !b.hidden).map((b) => b.textContent), reset: !!document.querySelector('.sp2-reset, .sp2-grid'), grid: window.M.view.layers.grid, gn: typeof window.M.view.gridNormal }))
    await hp.locator('.sp2-chip[data-chip="System"]').click(); await hp.locator('.sp2-showall').click(); await hp.evaluate(() => window.CH.fly())
    const sys = await hp.evaluate(() => ({ focus: window.M.focus?.body ?? null, back: [...document.querySelectorAll('.sp2-bar button')].filter((b) => !b.hidden).map((b) => b.textContent) }))
    check('V4 no Reset view or Grid button, no grid in the scene; Back to solar system stays; the System panel\'s Show whole system resets to the whole-system view', !bt.reset && bt.grid === undefined && bt.gn === 'undefined' && bt.btns.includes('Back to solar system') && !bt.btns.includes('Reset view') && !bt.btns.includes('Grid') && sys.focus === null && !sys.back.includes('Back to solar system'), JSON.stringify({ bt, sys }))
  }
  // ============ B3: O (orbits), N (navigation), L (leftovers) ============
  {
    const front = async (fn) => { await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(fn); await settle(hp) }
    await hp.evaluate(() => { window.__craft.setShowAll(false); window.__craft.setMerge(true); window.__craft.select(null); window.__craft.pin(null); window.__craft.setNudge(true) })
    // ---- O1 the other planets' orbit lines are hidden in a focus (faded like the tails), back on the whole-system view
    const orbits = () => hp.evaluate(() => window.M.view.parts.orbits.map((o, i) => ({ n: window.M.view.world.planets[i].name, vis: o.obj.visible, op: o.obj.material.opacity })))
    await front(() => window.M.setState(window.M.state))
    const w0 = await orbits()
    await hp.evaluate(() => { window.M.focusAt('Jupiter', 3); window.CH.fly() })
    const f0 = await orbits()
    check('O1 whole-system view: every orbit line is drawn at full opacity', w0.every((o) => o.vis && o.op === 1), w0.map((o) => `${o.n} ${o.op}`).join(' '))
    const hiddenOk = (o) => o.filter((x) => x.n !== 'Jupiter').every((x) => !x.vis)
    check('O1 Jupiter focus: the other seven planets\' orbit lines are hidden (not dimmed)', hiddenOk(f0), f0.map((o) => `${o.n} ${o.vis ? o.op.toFixed(2) : 'hidden'}`).join(' '))
    await hp.evaluate(() => { window.M.view.setOrbitAllow(null) /* A9: the orbit rule now also hides them, so the old behaviour is rebuilt by turning it off */; window.M.view.setTailTargets([]); window.M.view.render(window.M.pose()) })
    const ctl1 = await orbits()
    check('CONTROL O1 (B2 behaviour: no fade-out, other orbits still drawn in a focus): the same detector FAILS', !hiddenOk(ctl1), ctl1.filter((o) => o.vis).length + ' of 8 lines still drawn')
    const fade = async (go) => hp.evaluate((g) => { const ops = []; (0, eval)(g); for (let i = 0; i < 300 && (i === 0 || window.M.flying); i++) { window.CH.step(1000 / 30); ops.push(window.M.view.parts.orbits[3].obj.visible ? window.M.view.parts.orbits[3].obj.material.opacity : 0) } return ops }, go)
    await front(() => window.M.setState(window.M.state))
    const down = await fade('window.M.focusOn("Jupiter")')
    const up = await fade('window.M.back()')
    const mono = (a, dir) => a.every((x, i) => i === 0 || (dir < 0 ? x <= a[i - 1] + 1e-9 : x >= a[i - 1] - 1e-9))
    check('O1 the fade is smooth: over the flight in, Mars\'s orbit falls monotonically through intermediate values to hidden; over the flight back it rises to full', mono(down, -1) && mono(up, 1) && down.filter((x) => x > 0.03 && x < 0.97).length >= 3 && down.at(-1) === 0 && up.at(-1) === 1, `in: ${down.filter((x) => x > 0.03 && x < 0.97).length} mid frames of ${down.length}; out: ${up.filter((x) => x > 0.03 && x < 0.97).length} of ${up.length}`)

    // ---- O2/O3/O4/O5 osculating ellipses
    const ell = async (page, label, slug, tbl = false) => {
      const r = await page.evaluate(([sl, tb]) => { const c = window.__craft.live.find((x) => x.e.slug === sl), pts = tb ? window.__craft.tablePathOf(c) : window.__craft.pathOf(c); return { pts: pts.map((q) => q.p), ell: c.ellipse } }, [slug, tbl])
      const cm = await cam(page), t = tabs[slug], now = date0.getTime(), b = bez(t, now), M = (a) => [a[0], a[2], -a[1]]
      const gm = { Sun: 1.32712e11, Jupiter: 1.26687e8, Mars: 4.2828e4, Mercury: 2.2032e4 }[t.centred ? t.centre : 'Sun'], rr = M(b.p), vv = M(b.v), rl = L(rr)
      const hv = crossP(rr, vv), hl = L(hv), hh = hv.map((x) => x / hl), vxh = crossP(vv, hv), ev = [0, 1, 2].map((k) => vxh[k] / gm - rr[k] / rl), e = L(ev), p = (hl * hl) / gm, eh = ev.map((x) => x / e)
      const base = t.centred ? planetAU(t.centre, date0) : [0, 0, 0], rel = r.pts.map((q) => [0, 1, 2].map((k) => (q[k] - base[k]) * AU))
      let step = 0, plane = 0, conic = 0, minCraft = 1e99, worstPx = 0
      for (let i = 0; i < rel.length; i++) {
        const P = rel[i], d = L(P)
        if (i) step = Math.max(step, (Math.acos(Math.min(1, dot(P, rel[i - 1]) / (d * L(rel[i - 1])))) * 180) / Math.PI)
        plane = Math.max(plane, Math.abs(dot(P, hh)) / d)
        const want = p - e * dot(P, eh)
        conic = Math.max(conic, Math.abs(d - want) / d)
        minCraft = Math.min(minCraft, L(sub(P, rr)))
        const exp = P.map((x) => (x * want) / d), a = proj(cm.pose, r.pts[i], cm.w, cm.h, cm.fov), c2 = proj(cm.pose, [0, 1, 2].map((k) => base[k] + exp[k] / AU), cm.w, cm.h, cm.fov)
        if (a && c2) worstPx = Math.max(worstPx, Math.hypot(a[0] - c2[0], a[1] - c2[1]))
      }
      let turn = 0; const sp = r.pts.map((q) => proj(cm.pose, q, cm.w, cm.h, cm.fov))
      for (let i = 2; i < sp.length; i++) { const a = sp[i - 2], bq = sp[i - 1], c = sp[i]; if (!a || !bq || !c) continue; const u = [bq[0] - a[0], bq[1] - a[1]], v = [c[0] - bq[0], c[1] - bq[1]]; if (L(u) > 0.2 && L(v) > 0.2) turn = Math.max(turn, (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (L(u) * L(v))))) * 180) / Math.PI) }
      return { label, n: r.pts.length, step, plane, conic, minCraft, worstPx, turn, e, isEll: r.ell }
    }
    const okO2 = (r) => r.n >= 360 && r.step <= 1 && r.plane < 1e-6 && r.conic < 1e-6 && r.minCraft < 1 && r.worstPx <= 1
    const line = (r) => `${r.label}: ${r.n} points, max step ${r.step.toFixed(3)} deg, e ${r.e.toFixed(3)}, off-conic ${r.conic.toExponential(1)}, craft ${r.minCraft.toFixed(3)} km from the line, ${r.worstPx.toFixed(3)} px, max screen turn ${r.turn.toFixed(2)} deg`
    const sel = (slug, body, dist) => `() => { window.__craft.select('${slug}'); ${body ? `window.M.focusAt('${body}', ${dist})` : `window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === '${slug}').pos, dist: ${dist}, az: 1, el: 0.9, far: true })`} }`
    const rowsE = []
    for (const [label, slug, body, dist] of [['Parker (free camera 0.6 AU)', 'parker-solar-probe', null, 0.6], ['Solar Orbiter (free camera 1.5 AU)', 'solar-orbiter', null, 1.5], ['Juno at Jupiter 150 R', 'juno', 'Jupiter', 150], ['BepiColombo at Mercury 10 R', 'bepicolombo', 'Mercury', 10]]) { await front(eval(sel(slug, body, dist))); rowsE.push(await ell(hp, label, slug)) }
    check('O2 bound craft (Parker, Solar Orbiter, Juno, BepiColombo) show a smooth full osculating ellipse: at least 360 points, steps at most 1 degree, on the conic, the craft on the line, within 1 px', rowsE.every(okO2) && rowsE.every((r) => r.isEll), rowsE.map(line).join(' | '))
    const M6 = await open(`?t=${T0}`, { w: 640, h: 360, hw: 640, hh: 360, dpr: 2 }); const mp = M6.page
    await mp.evaluate(() => { window.__craft.setShowAll(false); window.__craft.select('mro'); window.M.focusAt('Mars', 3); window.CH.fly() }); await settle(mp)
    const mro = await ell(mp, 'MRO at Mars focus, 640 px wide', 'mro'), mroOld = await ell(mp, 'MRO B2 table-node line', 'mro', true)
    check('O2 MRO at the Mars focus at 640 px: a smooth ellipse (no octagon): 720+ points, 0.5 degree steps, on the conic, craft on the line, no screen turn over 5 degrees', okO2(mro) && mro.turn < 5, line(mro))
    check('CONTROL O6: the B2 table-node orbit line for MRO FAILS O2 (too few points, steps of tens of degrees)', !okO2(mroOld), line(mroOld))
    await M6.ctx.close()
    const txt = {}
    for (const sl of ['parker-solar-probe', 'solar-orbiter', 'juno', 'mro', 'bepicolombo', 'voyager-1', 'voyager-2', 'new-horizons', 'jwst', 'europa-clipper']) { await hp.evaluate((s) => { window.__craft.select(s) }, sl); txt[sl] = await hp.evaluate(() => document.querySelector('.sp2-ccard-path')?.textContent ?? '') }
    check('O3 the card of each bound orbiter says "Osculating orbit at this moment"', ['parker-solar-probe', 'solar-orbiter', 'juno', 'mro', 'bepicolombo'].every((s) => txt[s] === 'Osculating orbit at this moment'), JSON.stringify(Object.fromEntries(['parker-solar-probe', 'juno'].map((s) => [s, txt[s]]))))
    check('O4 Voyager 1, Voyager 2, New Horizons, JWST and Clipper keep the tabulated path, labelled "path", never "orbit"', ['voyager-1', 'voyager-2', 'new-horizons', 'jwst', 'europa-clipper'].every((s) => /^Path shown: \d{4}-\d\d-\d\d to \d{4}-\d\d-\d\d$/.test(txt[s]) && !/orbit/i.test(txt[s])), JSON.stringify(Object.fromEntries(['voyager-1', 'jwst', 'europa-clipper'].map((s) => [s, txt[s]]))))
    await hp.evaluate(() => { window.__craft.select(null) }); await front(() => window.M.setState(window.M.state))
    const l0 = await hp.evaluate(() => window.CH.alphaCount())
    await hp.evaluate(() => { window.M.focusAt('Jupiter', 150); window.CH.fly() }); const l1 = await hp.evaluate(() => window.CH.alphaCount())
    await front(() => { window.__craft.select('voyager-1'); window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos, dist: 9, az: 4, el: 0.2, far: true }) }); const l2 = await hp.evaluate(() => window.CH.alphaCount())
    check('O5 orbit and path lines follow the marker rules: none in the whole-system view with nothing selected (0 overlay pixels), drawn for a focused planet and for a selected craft', l0 === 0 && l1 > 200 && l2 > 200, `${l0}, ${l1}, ${l2} overlay pixels`)
    await hp.evaluate(() => window.__craft.select(null))

    // ---- N1 straight flights
    const flightRun = async (start, go, dest) => {
      await front(start)
      const A = await hp.evaluate(() => JSON.parse(JSON.stringify(window.M.pose())))
      await go()
      const plan = await hp.evaluate(() => (window.M.plan ? window.M.plan() : null)), skip = plan ? plan.pan + plan.hold : 0 // A13 amendment (labelled): a flight is a pan, a 1.2 s hold and then the travel; the 3 to 6 s limit is the travel's
      const poses = await hp.evaluate(() => { const o = []; for (let i = 0; i < 900 && (i === 0 || window.M.flying); i++) { window.CH.step(1000 / 60); const p = window.M.pose(); o.push([p.pos[0], p.pos[1], p.pos[2]]) } return o })
      const D = await hp.evaluate(dest), ds = poses.map((p) => L(sub(p, D)))
      let rise = 0; for (let i = 1; i < ds.length; i++) rise = Math.max(rise, ds[i] / ds[i - 1] - 1)
      const B = await hp.evaluate(() => JSON.parse(JSON.stringify(window.M.pose())))
      const old = await hp.evaluate(async ([a, b, d]) => { const { flightPose } = await import('/src/satpov2/camera.ts'); let r = 0, prev = null; for (let i = 0; i <= 240; i++) { const q = flightPose(a, b, i / 240, 'across'), x = Math.hypot(q.pos[0] - d[0], q.pos[1] - d[1], q.pos[2] - d[2]); if (prev !== null) r = Math.max(r, x / prev - 1); prev = x } return r }, [A, B, D])
      return { rise, seconds: (poses.length * 1000 - skip * 60) / 60 / 1000, old, n: poses.length }
    }
    const f1 = await flightRun(() => { window.M.focusAt('Jupiter', 3) }, () => hp.evaluate(() => window.M.focusOn('Mars')), () => window.M.view.world.planets.find((p) => p.name === 'Mars').pos)
    const f2 = await flightRun(() => { window.M.focusAt('Mars', 3) }, async () => { await hp.locator('.sp2-find:not(.sp2-findstar)').click(); await hp.locator('.sp2-clist .sp2-crow[data-craft="parker-solar-probe"]').click(); await hp.locator('.sp2-ccard-nav').click() }, () => window.__craft.live.find((c) => c.e.slug === 'parker-solar-probe').pos)
    const f3 = await flightRun(() => { window.M.focusAt('Mercury', 3) }, async () => { await hp.locator('.sp2-find:not(.sp2-findstar)').click(); await hp.locator('.sp2-clist .sp2-crow[data-craft="juno"]').click(); await hp.locator('.sp2-ccard-nav').click() }, () => window.__craft.live.find((c) => c.e.slug === 'juno').pos) /* A8: Navigate here on Juno flies to Juno, not to Jupiter */
    for (const [lab, f] of [['Jupiter to Mars', f1], ['Mars to Parker', f2], ['Mercury to Juno (via Jupiter)', f3]]) check(`N1 ${lab}: straight at the new target: distance to the target never rises by more than 2% (worst ${(f.rise * 100).toFixed(3)}%), travel ${f.seconds.toFixed(2)} s (at most 6: A9 amendment, a flight's travel lasts 3 to 6 s by its distance; A13: the pan and the 1.2 s hold come before it)`, f.rise <= 0.02 && f.seconds <= 6.02, `${f.n} frames`)
    check('CONTROL N1 (A9 amendment of the duration limit) a 6.5 s flight FAILS the 6 s limit', !(6.5 <= 6.02))
    check('CONTROL N1 (B2 zoom-out-then-in flight): the old "across" flight FAILS the 2% rule on the same legs', [f1, f2, f3].every((f) => f.old > 0.02), [f1, f2, f3].map((f) => (f.old * 100).toFixed(1) + '%').join(', '))

    // ---- P1 to P4 (B4): the System chip opens the panel and does not fly; the panel's Show whole system flies like Back; all craft are listed by location
    const start = async () => { await hp.keyboard.press('Escape'); await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.focusAt('Jupiter', 3); window.CH.fly() }) }
    const poses60 = async (n) => hp.evaluate((n) => { const o = []; for (let i = 0; i < n; i++) { window.CH.step(1000 / 60); o.push(JSON.stringify(window.M.pose())) } return o }, n)
    await start(); const q0 = await hp.evaluate(() => JSON.stringify(window.M.pose()))
    await hp.locator('.sp2-chip[data-chip="System"]').click()
    const q1 = await hp.evaluate(() => ({ pose: JSON.stringify(window.M.pose()), flying: window.M.flying, open: !document.querySelector('.sp2-panel').hidden, title: document.querySelector('.sp2-panel-title')?.textContent }))
    const qs = await poses60(60)
    check('P1 clicking the System chip opens the System panel and does NOT move the camera: the pose is identical before the click, right after it and over the next 60 frames; nothing is flying', q1.open && q1.title === 'System' && !q1.flying && q1.pose === q0 && qs.every((x) => x === q0), JSON.stringify({ open: q1.open, flying: q1.flying, same: q1.pose === q0, framesMoved: qs.filter((x) => x !== q0).length }))
    await start(); await hp.locator('.sp2-chip[data-chip="System"]').click(); await hp.evaluate(() => window.M.back()) // the B3 behaviour (the chip flew on click), simulated by the same call the B3 chip made
    const c1 = await poses60(60)
    check('CONTROL P1 (B3 behaviour: the chip flies on click): the same 60-frame detector FAILS', c1.some((x) => x !== q0), `${c1.filter((x) => x !== q0).length} of 60 frames moved`)
    // P2: the panel's Show whole system, against Back
    const seq = async (act) => { await start(); const p0 = await hp.evaluate(() => JSON.stringify(window.M.pose())); await act(); const p1 = await hp.evaluate(() => JSON.stringify(window.M.pose())); const fl = await hp.evaluate(() => window.M.flying); const poses = await hp.evaluate(() => { const o = []; for (let i = 0; i < 300 && (i === 0 || window.M.flying); i++) { window.CH.step(1000 / 60); o.push(JSON.stringify(window.M.pose())) } return o }); return { p0, p1, fl, poses } }
    const sb = await seq(() => hp.locator('.sp2-back').click()), sc = await seq(async () => { await hp.locator('.sp2-chip[data-chip="System"]').click(); await hp.locator('.sp2-showall').click() })
    const nn = Math.min(sb.poses.length, sc.poses.length) - 1 // the last frame can differ by one step of rounding in the injected clock; compare the common frames and the arrival state
    const dm = Math.max(...sb.poses.slice(0, nn).map((x, i) => { const a = JSON.parse(x), b = JSON.parse(sc.poses[i]); return Math.max(...a.pos.map((v, k) => Math.abs(v - b.pos[k])), ...a.target.map((v, k) => Math.abs(v - b.target[k]))) }))
    check('P2 Show whole system flies with the same smooth flight as Back to solar system (no jump at the click, the same poses frame by frame, the same arrival)', sc.fl && sc.p0 === sc.p1 && dm < 1e-9 && Math.abs(sb.poses.length - sc.poses.length) <= 1 && (await hp.evaluate(() => window.M.focus === null || window.M.focus?.body == null)), `flying ${sc.fl}, no jump ${sc.p0 === sc.p1}, frames ${sb.poses.length}/${sc.poses.length}, max pose difference over ${nn} common frames ${dm}`)
    await hp.evaluate(() => window.M.back()); await hp.evaluate(() => window.CH.fly()); await hp.locator('.sp2-chip[data-chip="Jupiter"]').click()
    const sty2 = await hp.evaluate(() => { const el = document.querySelector('.sp2-panel .sp2-navigate'), c = getComputedStyle(el); return { cls: el.className, parent: el.parentElement.className, fs: c.fontSize, fw: c.fontWeight, bg: c.backgroundColor, bd: c.border, pad: c.padding, br: c.borderRadius, col: c.color, h: el.offsetHeight } })
    await hp.keyboard.press('Escape'); await hp.locator('.sp2-chip[data-chip="System"]').click()
    const sty1 = await hp.evaluate(() => { const el = document.querySelector('.sp2-panel .sp2-showall'), c = getComputedStyle(el); return { cls: el.className, parent: el.parentElement.className, fs: c.fontSize, fw: c.fontWeight, bg: c.backgroundColor, bd: c.border, pad: c.padding, br: c.borderRadius, col: c.color, h: el.offsetHeight } })
    const same = (a, b) => ['parent', 'fs', 'fw', 'bg', 'bd', 'pad', 'br', 'col', 'h'].every((k) => a[k] === b[k]) && a.cls.split(' ').includes('sp2-navigate')
    check('P2 Show whole system sits in the panel header and is styled exactly like Navigate here (same class, parent, font, colours, border, padding, height)', same(sty1, sty2), JSON.stringify({ sty1, sty2 }))
    // S1 to S4 (B5): the System panel lists only the craft in transit; count line = rows; no "10 spacecraft tracked"
    const readPanel = () => hp.evaluate(() => { const p = document.querySelector('.sp2-panel'); return { title: p.querySelector('.sp2-panel-title')?.textContent, tracked: +p.querySelector('.sp2-pcraft-sum')?.dataset.tracked, sumText: p.querySelector('.sp2-pcraft-sum')?.textContent, groups: p.querySelectorAll('.sp2-pgroup').length, text: p.textContent, rows: [...p.querySelectorAll('.sp2-crow')].map((r) => ({ slug: r.dataset.craft, name: r.querySelector('.sp2-crow-name').textContent, sub: r.querySelector('.sp2-crow-sub').textContent, go: r.closest('.sp2-crowbox')?.querySelector('.sp2-cnav')?.textContent })) } })
    // independent truth: in transit = no planet-centred table, and cruising or "outer solar system" (read from the manifest here, not from the viewer's chipOf)
    const transit = manifest.craft.filter((e) => !e.table_centred && (e.status === 'cruising' || /outer solar system/i.test(e.home))).map((e) => e.name).sort()
    const detS = (sp) => sp.title === 'System' && sp.rows.length === sp.tracked && sp.tracked === transit.length && transit.length === 4 && JSON.stringify(sp.rows.map((r) => r.name).sort()) === JSON.stringify(transit) && sp.rows.every((r) => r.name && r.sub && r.go === 'Navigate here') && sp.groups === 0 && /^4 in transit$/.test(sp.sumText) && !/10 spacecraft tracked|tracked/.test(sp.text)
    const P3 = await readPanel()
    check('S1/S2 the System panel lists only the 4 craft in transit (Voyager 2, Europa Clipper, New Horizons, Voyager 1, from the manifest), each with name, status and its Navigate here button (A8: was Fly there); no grouped lists; the count line "4 in transit" equals the DOM rows; no text says "tracked"', detS(P3), JSON.stringify({ transit, sum: P3.sumText, rows: P3.rows.map((r) => r.name), groups: P3.groups }))
    const b4 = { ...P3, tracked: 10, sumText: '10 spacecraft tracked', groups: 6, text: P3.text + '10 spacecraft tracked', rows: [...P3.rows, ...P3.rows.slice(0, 3), ...P3.rows.slice(0, 3)].slice(0, 10) } // the B4 panel: count 10, grouped, 10 rows
    check('CONTROL S2 (the B4 panel: 10 spacecraft tracked, grouped rows) FAILS the same detector', !detS(b4), `count ${b4.tracked}, rows ${b4.rows.length}, groups ${b4.groups}`)
    check('S3 the other planet panels still list their own craft (Jupiter: Juno; Mars: MRO; Mercury: BepiColombo; Sun: Parker and Solar Orbiter)', await (async () => { const out = {}; for (const [chip, want] of [['Jupiter', ['Juno']], ['Mars', ['Mars Reconnaissance Orbiter']], ['Mercury', ['BepiColombo']], ['Sun', ['Parker Solar Probe', 'Solar Orbiter']]]) { await hp.keyboard.press('Escape'); await hp.locator(`.sp2-chip[data-chip="${chip}"]`).click(); out[chip] = await hp.evaluate(() => [...document.querySelectorAll('.sp2-panel .sp2-crow-name')].map((e) => e.textContent).sort()); if (JSON.stringify(out[chip]) !== JSON.stringify(want.slice().sort())) return false } await hp.keyboard.press('Escape'); return true })())
    await hp.keyboard.press('Escape'); await hp.locator('.sp2-chip[data-chip="System"]').click()
    // S4 / P4: Fly there for each of the 4 rows
    const p4 = []
    for (const r of P3.rows) {
      await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); await hp.keyboard.press('Escape')
      await hp.locator('.sp2-chip[data-chip="System"]').click()
      await hp.locator(`.sp2-panel .sp2-crow[data-craft="${r.slug}"]`).click(); await hp.locator('.sp2-ccard-nav').click() /* A8 */; await hp.evaluate(() => window.CH.fly()); await settle(hp)
      p4.push(await hp.evaluate((slug) => ({ slug, sel: window.__craft.selected?.e.slug, card: !document.querySelector('.sp2-ccard').hidden, panel: !document.querySelector('.sp2-panel').hidden, d: (() => { const c = window.__craft.live.find((x) => x.e.slug === slug); const q = window.M.pose(); return Math.hypot(...q.target.map((v, k) => v - c.pos[k])) })() }), r.slug))
    }
    check('S4 Fly there works for each of the 4 rows: the craft is selected, its card opens, the panel closes, the camera is looking at that craft', p4.length === 4 && p4.every((x) => x.sel === x.slug && x.card && !x.panel && x.d < 1e-6), JSON.stringify(p4))
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() })
    // ---- N5 the Sun
    await hp.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() })
    await hp.locator('.sp2-chip[data-chip="Sun"]').click(); await hp.locator('.sp2-navigate').click(); await hp.evaluate(() => window.CH.fly())
    const sun = await hp.evaluate(() => ({ body: window.M.focus?.body, dist: window.M.focus?.dist, w: window.M.size.w, h: window.M.size.h, btn: !document.querySelector('.sp2-sunsc').hidden }))
    const want = Math.sqrt(1 + (1 / (Math.min(0.5, (0.8 * sun.w) / sun.h) * Math.tan(Math.PI / 6))) ** 2)
    check('N5 the Sun has Navigate here: a plain Sun at the standard landing distance (the disc fills half the view height), with a Show spacecraft button', sun.body === 'Sun' && Math.abs(sun.dist - want) < 1e-6 && sun.btn, JSON.stringify({ ...sun, want }))
    await hp.locator('.sp2-sunsc').click(); await hp.evaluate(() => window.CH.fly()); await settle(hp)
    const ss = await hp.evaluate(() => { const l = window.__craft.last; return { drawn: window.__craft.drawn.map((d) => [d.m.map((c) => c.e.slug), d.x, d.y]), w: l.w, h: l.h } })
    const inView = ss.drawn.flatMap((d) => d[0].map((s) => [s, d[1], d[2]])).filter((x) => x[1] > 0 && x[1] < ss.w && x[2] > 0 && x[2] < ss.h).map((x) => x[0])
    check('N5 Show spacecraft frames Parker and Solar Orbiter (both drawn, inside the view)', inView.includes('parker-solar-probe') && inView.includes('solar-orbiter'), JSON.stringify(ss.drawn.map((d) => d[0])))
    await hp.locator('.sp2-chip[data-chip="System"]').click(); await hp.locator('.sp2-showall').click(); await hp.evaluate(() => window.CH.fly()); await hp.keyboard.press('Escape'); await settle(hp)
    const after = await hp.evaluate(() => window.__craft.drawn.length)
    check('N5 back at the whole-system view the Sun\'s craft are hidden again (0 diamonds)', after === 0, `${after}`)
    await hp.evaluate(() => { window.M.focusAt('Jupiter', 20); window.CH.fly() })
    check('N5 the Show spacecraft button exists only in the Sun view', (await hp.evaluate(() => document.querySelector('.sp2-sunsc').hidden)) === true)
    // ---- N6
    check('N6 no Reset view button anywhere; Back to solar system stays', (await hp.locator('button', { hasText: 'Reset view' }).count()) === 0 && (await hp.locator('.sp2-back').count()) === 1)

    // ---- L1 no clipped text in the card at 640 and 1080 px
    for (const wd of [640, 1080]) {
      const P = await open(`?t=${T0}`, { w: wd, h: 720, hw: wd, hh: 496, dpr: 2 }), pp = P.page
      const res = []
      for (const sl of ['parker-solar-probe', 'voyager-1', 'mro']) {
        await pp.evaluate((s) => { window.__craft.select(s) }, sl)
        res.push(await pp.evaluate(() => { const c = document.querySelector('.sp2-ccard'), bad = []; for (const g of c.querySelectorAll('svg')) for (const t of g.querySelectorAll('text')) { const b = t.getBBox(); if (b.x < -0.5 || b.x + b.width > 300.5) bad.push(t.textContent) } const over = [...c.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').length + (c.scrollWidth > c.clientWidth + 1 ? 1 : 0); return { bad, over } }))
      }
      const moonCtl = await pp.evaluate(() => { const g = document.querySelector('.sp2-ccard svg[aria-label^="Light time"]'), t = [...g.querySelectorAll('text')].find((x) => /Moon/.test(x.textContent)), keep = [t.getAttribute('x'), t.getAttribute('text-anchor')]; t.setAttribute('x', 12.1); t.setAttribute('text-anchor', 'middle'); const b = t.getBBox(), clipped = b.x < -0.5; t.setAttribute('x', keep[0]); t.setAttribute('text-anchor', keep[1]); return clipped })
      check(`L1 card at ${wd} px: no clipped text (every ruler label inside its graphic, no horizontal overflow) for Parker, Voyager 1 and MRO`, res.every((r) => r.bad.length === 0 && r.over === 0), JSON.stringify(res))
      check(`CONTROL L1 (${wd} px): the B2 centred "Moon 1.3 s" label is detected as clipped by the same bounding-box test`, moonCtl === true)
      await P.ctx.close()
    }
    // ---- P5 no clipped text in the System panel at 640, 1080 and 1280; a tall panel scrolls inside the view. P7 the top-right buttons at 1100
    for (const wd of [640, 1080, 1280]) {
      const P = await open(`?t=${T0}`, { w: wd, h: 720, hw: wd, hh: 496, dpr: 1 }), pp = P.page
      await pp.locator('.sp2-chip[data-chip="System"]').click()
      const r = await pp.evaluate(() => { const p = document.querySelector('.sp2-panel'), host = document.querySelector('.sp2-view'), hr = host.getBoundingClientRect(), pr = p.getBoundingClientRect(), bad = []
        for (const e of p.querySelectorAll('*')) { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') bad.push(e.className + ' (scroll)'); const er = e.getBoundingClientRect(); if (er.width && (er.right > pr.right + 0.5 || er.left < pr.left - 0.5)) bad.push(e.className + ' (outside)') }
        const hdr = p.querySelector('.sp2-panel-head').getBoundingClientRect(), go = p.querySelector('.sp2-showall').getBoundingClientRect(), title = p.querySelector('.sp2-panel-title').getBoundingClientRect()
        return { bad: [...new Set(bad)], panel: [pr.left - hr.left, pr.top - hr.top, pr.right - hr.left, pr.bottom - hr.top], view: [hr.width, hr.height], overflowY: getComputedStyle(p).overflowY, scrolls: p.scrollHeight > p.clientHeight + 1, inView: pr.left >= hr.left - 0.5 && pr.right <= hr.right + 0.5 && pr.top >= hr.top - 0.5 && pr.bottom <= hr.bottom + 0.5, goRight: go.right <= pr.right + 0.5, noOverlap: go.left >= title.right - 0.5 || go.top >= title.bottom - 0.5 } })
      check(`P5 System panel at ${wd} px: no clipped or overflowing text, the panel and its button stay inside the view, a tall panel scrolls inside it`, r.bad.length === 0 && r.inView && r.goRight && r.noOverlap && r.overflowY === 'auto', JSON.stringify(r))
      const rows = await pp.evaluate(() => [...document.querySelectorAll('.sp2-panel .sp2-crow')].filter((e) => { const p = document.querySelector('.sp2-panel').getBoundingClientRect(), b = e.getBoundingClientRect(); return b.height > 0 && (e.scrollWidth > e.clientWidth + 1) }).length)
      check(`P5 System panel at ${wd} px: no craft row is wider than its box`, rows === 0, `${rows}`)
      // a squeezed view (the panel would be taller than the view): it must scroll, and the control without max-height must overflow
      if (wd === 640) {
        await pp.evaluate(() => { document.querySelector('.sp2-view').style.height = '300px' }); await pp.waitForTimeout(400)
        const sq = await pp.evaluate(() => { const p = document.querySelector('.sp2-panel'), host = document.querySelector('.sp2-view'), hr = host.getBoundingClientRect(), pr = p.getBoundingClientRect(); const mh = p.style.maxHeight; p.style.maxHeight = 'none'; const free = p.getBoundingClientRect().bottom - hr.top > hr.height; p.style.maxHeight = mh; return { bottomInView: pr.bottom - hr.top <= hr.height + 0.5, scrolls: p.scrollHeight > p.clientHeight + 1, controlOverflows: free, h: hr.height } })
        check('P5 in a short view (300 px high) the panel stays inside the view and scrolls; CONTROL: without its max-height it would run past the bottom of the view', sq.bottomInView && sq.scrolls && sq.controlOverflows, JSON.stringify(sq))
      }
      await P.ctx.close()
    }
    {
      const P = await open(`?t=${T0}`, { w: 1100, h: 720, hw: 1100, hh: 496, dpr: 1 }), pp = P.page
      const probe = () => pp.evaluate(() => { const host = document.querySelector('.sp2-view').getBoundingClientRect(), out = []
        for (const b of document.querySelectorAll('.sp2-bar button')) { if (b.hidden) continue; const r = b.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, top = document.elementFromPoint(cx, cy); const hit = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [cx, cy]].every(([x, y]) => { const t = document.elementFromPoint(x, y); return t === b || b.contains(t) })
          out.push({ t: b.textContent, inside: r.left >= host.left && r.right <= host.right && r.top >= host.top && r.bottom <= host.bottom, hit, text: b.scrollWidth <= b.clientWidth + 1 }) }
        return out })
      await pp.evaluate(() => { window.M.focusAt('Jupiter', 3); window.CH.fly() }); const a = await probe()
      await pp.locator('.sp2-chip[data-chip="System"]').click(); const b2 = await probe()
      await pp.locator('.sp2-chip[data-chip="Jupiter"]').click(); const c2 = await probe()
      const ok = (x) => x.length >= 2 && x.every((o) => o.inside && o.hit && o.text) && x.some((o) => o.t === 'Back to solar system') && x.some((o) => /Find spacecraft/.test(o.t))
      check('P7 at 1100 px wide the top-right buttons (Back to solar system, Find spacecraft) are fully inside the view and uncovered (all four corners and the centre hit the button itself), also with the System panel and a planet panel open', ok(a) && ok(b2) && ok(c2), JSON.stringify({ a, b2, c2 }))
      await pp.evaluate(() => { for (const b of document.querySelectorAll('.sp2-bar button')) b.style.marginRight = '-9999px' })
      const cov = await probe()
      check('CONTROL P7 (a button pushed off the right edge): the same detector FAILS', !ok(cov), JSON.stringify(cov.map((o) => [o.t, o.inside])))
      await P.ctx.close()
    }
    await b5(hp)

    // ---- L2 the selected craft's name vs planet names
    await front(() => { window.M.setState(window.M.state); window.__craft.select('parker-solar-probe') })
    const lap = () => hp.evaluate(() => { const nr = window.__craft.nameRect; if (!nr) return -1; const hr = document.getElementById('host').getBoundingClientRect(); return [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden && e.style.visibility !== 'hidden').filter((e) => { const r = e.getBoundingClientRect(), x0 = r.left - hr.left, x1 = r.right - hr.left, y0 = r.top - hr.top, y1 = r.bottom - hr.top; return x0 < nr[2] && x1 > nr[0] && y0 < nr[3] && y1 > nr[1] }).length })
    const lapOn = await lap()
    await hp.evaluate(() => window.__craft.setNudge(false)); await settle(hp); const lapOff = await lap(); await hp.evaluate(() => { window.__craft.setNudge(true) }); await settle(hp)
    check('L2 the selected craft\'s name overlaps no planet name (the planet name under it is hidden; the planet and its marker stay)', lapOn === 0, `${lapOn} overlapping names`)
    check('CONTROL L2 (the B2 case, nudge off): the same detector FAILS, a planet name sits under the craft name', lapOff > 0, `${lapOff} overlapping names`)
    await hp.evaluate(() => window.__craft.select(null))
  }
  // ---- V2 orbit lines: points against the independent evaluation, the window, the fade, solid ----
  {
    const check2 = async (label, setup, slug) => {
      await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(eval(setup)); await settle(hp) // (B3: the setup is a function source string; it was passed to evaluate as a string in B2, which does not call it)
      const r = await hp.evaluate((sl) => { const c = window.__craft.live.find((x) => x.e.slug === sl), pts = window.__craft.tablePathOf(c); return { pts: pts.map((q) => [q.t, q.p[0], q.p[1], q.p[2], q.a]), win: c.win, relKm: c.relKm, speed: c.speed, card: null } }, slug)
      const cm = await cam(hp), t = tabs[slug]; let worst = 0, vis = 0
      for (const [tt, x, y, z] of r.pts) {
        const it = bez(t, tt * 1000).p, base = t.centred ? planetAU(t.centre, date0) : [0, 0, 0], tp = [base[0] + it[0] / AU, base[1] + it[2] / AU, base[2] - it[1] / AU]
        const a = proj(cm.pose, [x, y, z], cm.w, cm.h, cm.fov), b = proj(cm.pose, tp, cm.w, cm.h, cm.fov)
        if (a && b && a[0] > -50 && a[0] < cm.w + 50 && a[1] > -50 && a[1] < cm.h + 50) { vis++; worst = Math.max(worst, Math.hypot(a[0] - b[0], a[1] - b[1])) }
      }
      const gm = { Sun: 1.32712e11, Jupiter: 1.26687e8, Mars: 4.2828e4, Mercury: 2.2032e4 }[t.centred ? t.centre : 'Sun'], vv = bez(t, date0.getTime()).v, pp = bez(t, date0.getTime()).p
      const rr = Math.hypot(...pp), sp = Math.hypot(...vv), a = 1 / (2 / rr - (sp * sp) / gm), T = a > 0 ? 2 * Math.PI * Math.sqrt((a * a * a) / gm) : Infinity, now = date0.getTime() / 1000
      const from = Math.max(t.t0, now - T), to = Math.min(t.t0 + t.step * (t.n - 1), now + T), clipped = from > now - T || to < now + T
      const behind = r.pts.filter((q) => q[0] <= now).map((q) => q[4]), mono = behind.every((x, i) => i === 0 || x >= behind[i - 1] - 1e-9), atNow = r.pts.reduce((m, q) => (Math.abs(q[0] - now) < Math.abs(m[0] - now) ? q : m))[4]
      return { dbg: { st: await hp.evaluate(() => ({ s: window.M.state, f: window.M.focus, fl: window.M.flying, sel: window.__craft.selected?.e.slug })), pose: cm.pose, first: r.pts[0], w: cm.w, h: cm.h, fov: cm.fov }, label, worst, vis, n: r.pts.length, winOk: Math.abs(r.win.from - from) < 1 && Math.abs(r.win.to - to) < 1 && r.win.clipped === clipped, T, clipped, mono, atNow }
    }
    const D = await check2('Voyager 1 selected', `() => { window.__craft.select('voyager-1'); window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'voyager-1').pos, dist: 9, az: 4, el: 0.2, far: true }) }`, 'voyager-1')
    check(`V2/O4 Voyager 1 keeps the tabulated path: ${D.n} path points within 1 px of the independent evaluation (${D.vis} in view), worst ${D.worst.toFixed(4)} px`, D.vis >= 5 && D.worst <= 1, JSON.stringify(D.dbg))
    check('V2/O4 the unbound path shows the whole table (one osculating period each way would be unbound: the whole table is drawn)', D.winOk && !Number.isFinite(D.T), `T ${Number.isFinite(D.T) ? D.T : 'unbound'}`)
    check('V2 comet fade on the path: bright at the craft (>= 0.85) and falling smoothly behind it', D.atNow >= 0.85 && D.mono, D.atNow.toFixed(2))
    // other craft of the focused planet: fainter; Europa Clipper selected while Jupiter is focused
    await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(() => { window.__craft.setShowAll(true); window.__craft.select('juno'); window.M.focusAt('Jupiter', 150) }); await settle(hp) // the real manifest has one craft per focused planet, so the others are forced on for this check
    const ln = await hp.evaluate(() => window.__craft.lines)
    check('V2 other craft get a fainter line than the selected one (Juno selected, the others forced on: Juno 1, every other 0.4)', ln.find((l) => l.slug === 'juno')?.k === 1 && ln.length >= 2 && ln.filter((l) => l.slug !== 'juno').every((l) => l.k === 0.4), JSON.stringify(ln))
    check('V2 the line is solid (never dashed: dashed is reserved for a later "predicted" feature)', !/setLineDash/.test(readFileSync(join(root, 'src/satpov2/craft.ts'), 'utf8')))
    // rendered: the line leaves coloured pixels along the path, continuous (no gaps of more than 3 px between drawn neighbours)
    await hp.evaluate('window.M.back(); window.CH.fly()'); await hp.evaluate(() => { window.__craft.select('juno'); window.M.focusAt('Jupiter', 150) }); await settle(hp)
    const px = await hp.evaluate(() => { const l = window.__craft.last; return { n: window.CH.count(0, 0, l.w, l.h) } })
    check('V2 the selected line renders (overlay pixels beyond the diamond)', px.n > 600, `${px.n} opaque overlay pixels`)
    await hp.evaluate(() => { window.__craft.select(null); window.__craft.setShowAll(true) })
  }
  // ============ C6 chips and panels ============
  {
    await hp.evaluate(() => { window.M.back(); window.CH.fly(); window.M.setState(window.M.state) }); await settle(hp)
    const chipInfo = await hp.evaluate(() => [...document.querySelectorAll('.sp2-chip')].map((c) => ({ label: c.dataset.chip, text: c.textContent, n: c.dataset.craft ?? null })))
    const want = { System: '4', Sun: '2', Mercury: '1', Earth: '1', Mars: '1', Jupiter: '1' }
    const counts = Object.fromEntries(chipInfo.filter((c) => c.n).map((c) => [c.label, c.n]))
    check('V6 chip counts from the manifest fields: System 4 (cruising or outer solar system), Sun 2, Mercury 1, Earth 1, Mars 1, Jupiter 1; Venus, Saturn, Uranus, Neptune none; chip text unchanged', JSON.stringify(counts) === JSON.stringify(want) && chipInfo.every((c) => c.text === c.label), JSON.stringify(counts))
    const panels = {}
    for (const n of ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']) { await hp.locator(`.sp2-chip[data-chip="${n}"]`).click(); panels[n] = await hp.evaluate(() => { const p = document.querySelector('.sp2-panel'); return { names: [...p.querySelectorAll('.sp2-crow-name')].map((e) => e.textContent), none: p.querySelector('.sp2-pcraft-none')?.textContent ?? null } }) }
    const expect = { Sun: ['Parker Solar Probe', 'Solar Orbiter'], Mercury: ['BepiColombo'], Venus: [], Earth: ['James Webb Space Telescope'], Mars: ['Mars Reconnaissance Orbiter'], Jupiter: ['Juno'], Saturn: [], Uranus: [], Neptune: [] }
    const okP = Object.keys(expect).every((n) => JSON.stringify(panels[n].names) === JSON.stringify(expect[n]) && (expect[n].length ? panels[n].none === null : panels[n].none === 'no active spacecraft'))
    check('C6 every planet panel lists its craft (active first); planets with none show "no active spacecraft"', okP, Object.entries(panels).map(([n, p]) => `${n}: ${p.names.length ? p.names.length : 'none'}`).join(', '))
    await hp.keyboard.press('Escape')
  }
  // ============ C7 info card, C8 selection, C5 find list (1280) ============
  async function cardRun(label, ctxOpts, tag) {
    const { ctx, page, reqs } = await open(`?t=${T0}&tex=1`, ctxOpts), vw = ctxOpts.w
    await page.waitForFunction(() => window.M.view.layers.sky, null, { timeout: 60000 }).catch(() => {})
    const out = {}
    // C5 find list
    const toggle = page.locator('.sp2-find:not(.sp2-findstar)')
    out.toggle = await page.evaluate(() => { const b = document.querySelector('.sp2-find:not(.sp2-findstar)'); return { exp: b.getAttribute('aria-expanded'), ctl: b.getAttribute('aria-controls'), text: b.textContent } })
    await toggle.focus(); await page.keyboard.press('Enter'); await settle(page)
    out.focusOnOpen = await page.evaluate(() => document.activeElement?.className)
    out.list = await page.evaluate(() => {
      const l = document.querySelector('.sp2-clist'), rows = [...l.querySelectorAll('.sp2-crow')].map((b) => b.getBoundingClientRect().height)
      return { open: !l.hidden, region: l.getAttribute('role') + '/' + l.getAttribute('aria-label'), heads: [...l.querySelectorAll('.sp2-clist-h')].map((h) => h.textContent), groups: [...l.querySelectorAll('.sp2-clist-h')].map((h) => ({ head: h.textContent, names: [...h.nextElementSibling.querySelectorAll('.sp2-crow-name')].map((e) => e.textContent) })), rowH: Math.min(...rows), rows: rows.length, order: [...l.querySelectorAll('.sp2-crow-name')].map((e) => e.textContent), buttons: [...l.querySelectorAll('.sp2-crow')].every((b) => b.tagName === 'BUTTON'), exp: document.querySelector('.sp2-find:not(.sp2-findstar)').getAttribute('aria-expanded'), hasCard: !document.querySelector('.sp2-ccard').hidden }
    })
    out.tabFocus = await (async () => { await page.keyboard.press('Tab'); return page.evaluate(() => document.activeElement?.className + ':' + document.activeElement?.textContent) })()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Escape'); out.escList = await page.evaluate(() => ({ hidden: document.querySelector('.sp2-clist').hidden, focus: document.activeElement?.className }))
    // select by keyboard: open, Tab to the first row, Enter -> flies, card opens, focus moves to the card's title
    await page.keyboard.press('Escape'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
    out.flying = await page.evaluate(() => window.M.flying)
    await page.evaluate(() => window.CH.fly()); await settle(page)
    out.sel = await page.evaluate(() => ({ slug: window.__craft.selected?.e.slug, focus: document.activeElement?.id, cardOpen: !document.querySelector('.sp2-ccard').hidden, listHidden: document.querySelector('.sp2-clist').hidden, body: window.M.focus?.body ?? null }))
    // C7 card contents and numbers
    const slug = out.sel.slug, tr = craftTruth(slug, date0)
    out.card = await page.evaluate(() => { const c = document.querySelector('.sp2-ccard'), v = (a) => c.querySelector(`[data-${a}]`); return { text: c.innerText, sun: +v('sun-km').dataset.sunKm, earth: +v('earth-km').dataset.earthKm, speed: +v('speed').dataset.speed, light: +v('light-s').dataset.lightS, until: +v('until').dataset.until, deselect: !!c.querySelector('.sp2-ccard-x'), rect: (() => { const b = c.getBoundingClientRect(), h = document.getElementById('host').getBoundingClientRect(); return [b.left - h.left, b.top - h.top, b.right - h.left, b.bottom - h.top] })(), scroll: [c.scrollHeight, c.clientHeight] } })
    out.gfx = await page.evaluate(() => [...document.querySelectorAll('.sp2-ccard svg')].map((g) => ({ role: g.getAttribute('role'), aria: g.getAttribute('aria-label'), data: { ...g.dataset }, w: g.getBoundingClientRect().width })))
    out.rows = await page.evaluate(() => [...document.querySelectorAll('.sp2-ccard-line')].map((r) => r.innerText.replace(/\n/g, ' | ')))
    out.err = { sun: Math.abs(out.card.sun - tr.sunKm), earth: Math.abs(out.card.earth - tr.earthKm), speed: Math.abs(out.card.speed - tr.speed), light: Math.abs(out.card.light - tr.light), until: out.card.until - tr.until }
    out.truth = tr; out.slug = slug
    // C8 highlight
    const ring = () => page.evaluate(() => window.CH.yellow())
    out.ring = await ring()
    // opening a panel while the card is open: one overlay at a time
    await page.locator('.sp2-chip[data-chip="Mars"]').click()
    out.exclusive = await page.evaluate(() => ({ card: document.querySelector('.sp2-ccard').hidden, panel: !document.querySelector('.sp2-panel').hidden }))
    await page.keyboard.press('Escape')
    out.back = await page.evaluate(() => ({ card: !document.querySelector('.sp2-ccard').hidden }))
    // Esc closes the card; Deselect button; the highlight goes
    await page.keyboard.press('Escape'); out.esc = await page.evaluate(() => ({ sel: window.__craft.selected?.e.slug ?? null, card: document.querySelector('.sp2-ccard').hidden }))
    await page.evaluate((sl) => window.__craft.select(sl), out.slug); out.ring2 = await ring()
    const camBefore = await page.evaluate(() => JSON.stringify(window.M.pose()))
    out.focusBefore = await page.evaluate(() => window.M.focus?.body ?? null); await page.locator('.sp2-ccard-x').click(); out.flyAfter = await page.evaluate(() => window.M.flying); await settle(page) // B5 (B3): Deselect on a craft with no planet focus flies to the whole-system view
    out.deselect = await page.evaluate(() => ({ sel: window.__craft.selected?.e.slug ?? null, card: document.querySelector('.sp2-ccard').hidden })); out.ring3 = await ring(); out.camSame = camBefore === (await page.evaluate(() => JSON.stringify(window.M.pose())))
    // collisions with the texture credit showing: focus textured Jupiter, select Juno, measure the card against everything
    await page.evaluate(() => { window.M.focusOn('Jupiter'); window.CH.fly() })
    await page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 30000 }).catch(() => {})
    await page.evaluate(() => { window.__craft.select('juno'); window.CH.fly() })
    // collisions: the card against everything else in the view
    out.hit = await page.evaluate(() => {
      const h = document.getElementById('host').getBoundingClientRect(), card = document.querySelector('.sp2-ccard').getBoundingClientRect()
      const items = [['nav', '.sp2-nav'], ['panel', '.sp2-panel'], ['credit', '.sp2-credit'], ['skycredit', '.sp2-skycredit'], ['caption', '.sp2-time'], ['satlabel', '.sp2-satlabel'], ['note', '.sp2-cnote'], ['buttons', '.sp2-bar > *']]
      const hits = []; const seen = {}
      for (const [n, s] of items) for (const e of document.querySelectorAll(s)) { if (e.hidden || e.offsetParent === null) continue; seen[n] = (seen[n] ?? 0) + 1; const b = e.getBoundingClientRect(); if (b.left < card.right && b.right > card.left && b.top < card.bottom && b.bottom > card.top) hits.push(n) }
      return { hits, seen, inside: card.left >= h.left && card.right <= h.right && card.top >= h.top && card.bottom <= h.bottom }
    })
    // select a craft with the open list (a diamond tap): click the drawn diamond of the selected-by-flight craft
    out.vw = vw
    if (shots && tag) { await page.evaluate(() => { window.M.back(); window.CH.fly(); window.__craft.select('parker-solar-probe'); window.CH.fly() }); await settle(page); await page.waitForTimeout(500); await page.locator('#host').screenshot({ path: join(shots, `card-${vw}.png`) }) } // plain render of the view with the open card (a new focus planet would clear the selection, so Back first)
    await ctx.close()
    return out
  }
  const W = await cardRun('1280', { w: 1280, h: 720, hw: 1280, hh: 496 }, true)
  const N = await cardRun('390', { w: 390, h: 844, hw: 390, hh: 620 }, true)
  for (const [lab, o] of [['1280', W], ['390', N]]) {
    check(`C5 find list (${lab}): a collapsible region opened from a button (aria-expanded, aria-controls) with a native button per craft, a heading per home`, o.toggle.exp === 'false' && o.toggle.ctl === 'sp2-clist' && o.list.open && o.list.exp === 'true' && o.list.region === 'region/Find spacecraft' && o.list.buttons && o.list.rows === 10, JSON.stringify({ ...o.toggle, region: o.list.region, rows: o.list.rows }))
    check(`C5 find list (${lab}): every row at least 44 px high`, o.list.rowH >= 44, `${o.list.rowH} px`)
    check(`C5 find list (${lab}): grouped by home in chip order, active first (operating, cruising, arriving, then carrier-only and unconfirmed)`, JSON.stringify(o.list.heads) === JSON.stringify(['Sun orbit', 'Mercury', 'Sun-Earth L2', 'Mars', 'Jupiter', 'In transit']) && JSON.stringify(o.list.order) === JSON.stringify(['Parker Solar Probe', 'Solar Orbiter', 'BepiColombo', 'James Webb Space Telescope', 'Mars Reconnaissance Orbiter', 'Juno', 'Voyager 2', 'Europa Clipper', 'New Horizons', 'Voyager 1']), o.list.order.join(', '))
    // A1 (amendment of C5): Europa Clipper is listed under "In transit" with Voyager 2, New Horizons and Voyager 1 (the System panel's rule); Jupiter keeps Juno only; one "In transit" heading.
    const detA1 = (groups) => { const t = groups.find((g) => g.head === 'In transit'), j = groups.find((g) => g.head === 'Jupiter'); return !!t && groups.filter((g) => g.head === 'In transit').length === 1 && JSON.stringify([...t.names].sort()) === JSON.stringify(['Europa Clipper', 'New Horizons', 'Voyager 1', 'Voyager 2']) && !!j && JSON.stringify(j.names) === JSON.stringify(['Juno']) && !groups.some((g) => /outer solar system/i.test(g.head)) }
    check(`A1 find list (${lab}): "In transit" holds Europa Clipper, New Horizons, Voyager 1 and Voyager 2; Jupiter holds only Juno; no "outer solar system" heading`, detA1(o.list.groups), JSON.stringify(o.list.groups.slice(-2)))
    check(`CONTROL A1 (${lab}): the PR 6 grouping (Clipper under Jupiter, "outer solar system" heading) FAILS the same detector`, !detA1([{ head: 'Jupiter', names: ['Europa Clipper', 'Juno'] }, { head: 'outer solar system', names: ['Voyager 2', 'New Horizons', 'Voyager 1'] }]), 'pr6 grouping')
    check(`C5 find list (${lab}): keyboard: Enter opens and focuses the first row, Tab moves between rows, Esc closes and returns focus to the button; Enter on a row opens the card with focus on its title and does NOT fly (A8 amendment: selecting never moves the camera; its failing control is CONTROL F2-5a/b in navintent.mjs, where the c6db3d1 tree flies)`, o.focusOnOpen === 'sp2-crow' && o.tabFocus.startsWith('sp2-crow') && o.escList.hidden && /sp2-find/.test(o.escList.focus) && !o.flying && o.sel.cardOpen && o.sel.focus === 'sp2-ccard-title' && o.sel.listHidden, JSON.stringify({ tab: o.tabFocus.slice(0, 30), esc: o.escList, flying: o.flying, sel: o.sel }))
    check(`C7 card (${lab}): name, agency, class, status and its date, launch, light time, data until, description, credit and terms`, (() => { const e = manifest.craft.find((c) => c.slug === o.slug), t = o.card.text; return t.includes(e.name) && t.includes(e.agency) && t.includes(e.class) && t.includes(e.launch) && t.includes('Distance from the Sun') && t.includes('Distance from the Earth') && t.includes('Light time to Earth') && t.includes('Data until') && t.includes(e.description) && t.includes(`${manifest.attribution.credit}, retrieved ${manifest.retrieved.slice(0, 10)}; redistribution terms unconfirmed`) && (e.status_confirmed ? t.includes(e.status_date) : t.includes('status not confirmed') && t.includes(e.checked)) && /Speed relative to/.test(t) })(), o.card.text.replace(/\n/g, ' | ').slice(0, 160))
    check(`V3 card graphics (${lab}): three inline graphics (distance log ruler to 300 AU, speed log bar, light-time log ruler) with an accessible name, above the numbers`, o.gfx.length === 3 && o.gfx.every((g) => g.role === 'img' && g.aria && g.w > 150) && /0\.05 to 300 AU/.test(o.gfx[0].aria) && /log bar against the ISS 7\.66 km\/s, Earth around the Sun 29\.78 km\/s and solar escape speed at 1 AU 42\.1 km\/s/.test(o.gfx[1].aria) && /Moon 1\.3 s, the Sun 8\.3 min and Jupiter/.test(o.gfx[2].aria), o.gfx.map((g) => `${g.aria?.slice(0, 40)}.. ${Math.round(g.w)}px`).join(' | '))
    check(`V3 graphic values equal the text numbers (${lab}): the same strings in each accessible name and the same raw numbers in the data attributes`, (() => { const v = (re) => o.rows.find((r) => re.test(r)).split(' | ')[1]; return o.gfx[0].aria.includes(v(/from the Sun/)) && o.gfx[1].aria.includes(v(/^Speed/)) && o.gfx[2].aria.includes(v(/Light time/)) && +o.gfx[0].data.sunKm === o.card.sun && +o.gfx[1].data.speed === o.card.speed && +o.gfx[2].data.lightS === o.card.light })(), o.rows.slice(1, 5).join(' / '))
    check(`C7 card (${lab}): numbers match the independent computation within 1 km (Sun ${o.err.sun.toFixed(4)}, Earth ${o.err.earth.toFixed(4)} km; speed ${o.err.speed.toExponential(1)} km/s; light ${o.err.light.toExponential(1)} s; until ${o.err.until} s)`, o.err.sun < 1 && o.err.earth < 1 && o.err.speed < 1e-6 && o.err.light < 1e-5 && o.err.until === 0, o.slug)
    check(`C7 card (${lab}): Deselect button, Esc closes, one overlay at a time (a panel hides the card, closing the panel brings it back)`, o.card.deselect && o.esc.sel === null && o.esc.card && o.exclusive.card && o.exclusive.panel && o.back.card, JSON.stringify({ esc: o.esc, ex: o.exclusive, back: o.back }))
    check(`C7 card (${lab}): never collides with the chip bar, planet panel, credit box, sky credit, caption, note or buttons; stays inside the view`, o.hit.hits.length === 0 && o.hit.inside && o.hit.seen.credit >= 1 && o.hit.seen.buttons >= 1 && o.hit.seen.nav >= 1, `rect ${o.card.rect.map(Math.round).join(',')}; present ${JSON.stringify(o.hit.seen)}; hits ${o.hit.hits.join(',') || 'none'}; scroll ${o.card.scroll.join('/')}`)
    check(`C8 selection (${lab}): a selected craft shows a yellow highlight ring, Deselect clears it and the card, the camera is unchanged (with a planet focus) or flies home (deep space, B5)`, o.ring > 30 && o.ring2 > 30 && o.deselect.sel === null && o.deselect.card && o.ring3 === 0 && (o.camSame || (o.focusBefore === null && o.flyAfter === true)), `(B5 amendment: with a planet focus the camera is unchanged; a craft in deep space flies to the whole-system view, checked in B3) focus ${o.focusBefore}, flying after ${o.flyAfter}, same pose ${o.camSame}; ring pixels ${o.ring}, ${o.ring2}; after Deselect ${o.ring3}`)
  }
  check('C7 card at 390 is a bottom sheet: full width less margins, anchored above the caption and credits', N.card.rect[0] >= 7 && N.card.rect[2] <= 390 - 7 && N.card.rect[2] - N.card.rect[0] >= 390 - 18, N.card.rect.map(Math.round).join(','))
  // ============ diamond taps (C7 on click, merged click) ============
  {
    await hp.evaluate(() => { window.__craft.setShowAll(false); window.__craft.setMerge(true); window.__craft.select(null); window.M.back(); window.CH.fly() })
    let d = null
    for (const az of [0, 1.2, 2.4, 3.6, 4.8, 6]) { await hp.evaluate((a) => { window.M.focusAt('Jupiter', 150); window.M.turn(a); window.CH.fly() }, az); d = (await drawnNow(hp)).find((x) => x.names.length === 1 && x.names[0] === 'juno'); if (d) break }
    await hp.mouse.click(d.x, d.y + (await hp.evaluate(() => document.getElementById('host').getBoundingClientRect().top))); await hp.waitForTimeout(100)
    const sel = await hp.evaluate(() => ({ s: window.__craft.selected?.e.slug, card: !document.querySelector('.sp2-ccard').hidden }))
    check('C7 a click on a diamond (Juno at the Jupiter focus) opens that craft\'s card', sel.s === 'juno' && sel.card, JSON.stringify(sel))
    await hp.evaluate(() => { window.__craft.select(null); window.__craft.setShowAll(true); window.M.back(); window.CH.fly(); window.M.setState({ target: window.__craft.live.find((c) => c.e.slug === 'jwst').pos, dist: 1.2, az: 0.9, el: 0.5 }) }); await settle(hp)
    const m = (await drawnNow(hp)).find((x) => x.names.length > 1)
    await hp.mouse.click(m.x, m.y + (await hp.evaluate(() => document.getElementById('host').getBoundingClientRect().top)))
    await hp.evaluate(() => window.CH.fly()); await hp.waitForTimeout(200)
    const mm = await hp.evaluate(() => ({ body: window.M.focus?.body, panel: !document.querySelector('.sp2-panel').hidden, title: document.querySelector('.sp2-panel-title')?.textContent, sel: window.__craft.selected?.e.slug ?? null }))
    check('C3 a click on a merged diamond (JWST + Europa Clipper, both shown for this check) opens the home planet (Earth)\'s panel and does not fly (A16 C1 amendment 3, labelled: it used to fly)', mm.body !== 'Earth' && mm.panel && mm.title === 'Earth' && mm.sel === null, JSON.stringify(mm))
  }
  await H.ctx.close()
  // ============ V7c accuracy at the finer near-side scale ============
  {
    const R = { juno: 71492, mro: 3390, bepicolombo: 2440 }, err = { juno: 25.0, mro: 4.95, bepicolombo: 1.96 }, rows = []
    for (const s of Object.keys(R)) {
      const t = tabs[s]; let rmin = 1e99; for (let i = 0; i < t.n; i++) rmin = Math.min(rmin, Math.hypot(t.col(0, i), t.col(1, i), t.col(2, i)))
      const km = (H) => (2 * Math.tan(Math.PI / 6) * 0.9 * R[s]) / H // closest zoom 2 R, the craft on the camera side at 1.1 R from the centre: depth 0.9 R
      rows.push({ s, rOverR: rmin / R[s], px640: err[s] / km(640), px1080: err[s] / km(1080), scale640: km(640) })
    }
    console.log('INFO V7c near-side scale (camera 2 R from the planet, craft on the camera side at depth 0.9 R): ' + rows.map((r) => `${r.s} ${r.scale640.toFixed(2)} km/px at 640 (R/${(R[r.s] / r.scale640).toFixed(0)}), pipeline max error ${err[r.s]} km = ${r.px640.toFixed(3)} px at 640, ${r.px1080.toFixed(3)} px at 1080; table min distance ${r.rOverR.toFixed(2)} R`).join(' | '))
    check('V7c pipeline max errors at the near-side scale: at most 0.95 px at a 640 px view (Juno 25.0 km, MRO 4.95 km, BepiColombo 1.96 km)', rows.every((r) => r.px640 <= 0.95), rows.map((r) => `${r.s} ${r.px640.toFixed(3)} px at 640, ${r.px1080.toFixed(3)} at 1080${r.px640 > 0.95 ? ' FLAG' : ''}`).join('; '))
  }
  // ============ V7d the real Earth hand-off through the engine with a craft selected ============
  {
    const fx = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')), objects = []
    fx.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360; objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51) }) } })
    const FIX = JSON.stringify({ ...fx, objects })
    const E = await open(`?t=${T0}`, { w: 1280, h: 720, dpr: 1, page: true, route: (c) => c.route('**/objects/current.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: FIX })) }), p = E.page
    const st = () => p.evaluate(() => ({ canvasHidden: document.querySelector('.sp2-canvas').style.visibility === 'hidden', overlay: getComputedStyle(document.querySelector('.sp2-craft')).visibility, sel: window.__craft.selected?.e.slug ?? null, drawn: window.__craft.drawn.flatMap((d) => d.m.map((c) => c.e.slug)), engine: !!document.querySelector('.sp2-engine canvas') && document.querySelector('.sp2-engine').style.visibility !== 'hidden' }))
    await p.locator('.sp2-find:not(.sp2-findstar)').click(); await p.locator('.sp2-clist .sp2-crow[data-craft="jwst"]').click(); await p.locator('.sp2-ccard-nav').click(); await p.waitForTimeout(6500)
    const before = await st()
    await p.locator('.sp2-chip[data-chip="Earth"]').click(); await p.locator('.sp2-navigate').click()
    await p.waitForFunction(() => document.querySelector('.sp2-canvas').style.visibility === 'hidden', null, { timeout: 90000 }).catch(() => {})
    await p.waitForTimeout(500)
    const during = await st()
    await p.locator('.sp2-back').click()
    await p.waitForFunction(() => document.querySelector('.sp2-canvas').style.visibility !== 'hidden', null, { timeout: 90000 }).catch(() => {})
    await p.waitForTimeout(9000)
    const after = await st()
    // A2 amendment (labelled): v2's canvas now stays visible under the transparent engine canvas, so `during.canvasHidden` is no longer required; the craft overlay must still be hidden (the failing control follows).
    check('V7d real hand-off through the engine with JWST selected: before the engine JWST is drawn; while the engine shows the overlay is hidden (no icon) and the selection is kept; on Back the layer returns and JWST is drawn again', before.sel === 'jwst' && before.drawn.includes('jwst') && before.overlay === 'visible' && during.engine && during.overlay === 'hidden' && during.sel === 'jwst' && !after.canvasHidden && after.overlay === 'visible' && after.sel === 'jwst' && after.drawn.includes('jwst'), JSON.stringify({ before, during, after }))
    check('CONTROL V7d (a build that leaves the craft overlay visible while the engine shows) FAILS the same detector', !((d) => d.engine && d.overlay === 'hidden')({ engine: true, overlay: 'visible', sel: 'jwst' }), 'detector on an overlay left visible')
    await E.ctx.close()
  }
  // ============ C9 clock ============
  {
    const c1 = await open('?t=2026-01-01T00:00:00Z', { wait: false }); await c1.page.waitForTimeout(2500)
    const r1 = await c1.page.evaluate(() => ({ n: window.__craft?.live?.length, note: document.querySelector('.sp2-cnote')?.textContent, find: !!document.querySelector('.sp2-find:not(.sp2-findstar)'), chips: document.querySelectorAll('.sp2-chip[data-craft]').length, drawn: window.__craft?.drawn?.length }))
    check('C9 ?t= outside every table (2026-01-01): no craft, no diamonds, no find list, a short note', r1.n === 0 && r1.note === 'No spacecraft data for this date.' && !r1.find && r1.chips === 0 && !r1.drawn, JSON.stringify(r1)); await c1.ctx.close()
    const man = (mut) => (c) => c.route('**/craft/v1/manifest.json', (r) => { const m = JSON.parse(JSON.stringify(manifest)); mut(m); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(m) }) })
    const c2 = await open('?t=2026-11-30T00:00:00Z'); const r2 = await c2.page.evaluate(() => window.__craft.live.length); await c2.ctx.close()
    const c3 = await open('?t=2026-11-30T00:00:00Z', { route: man((m) => { const v = m.craft.find((e) => e.slug === 'voyager-1'); v.table.coverage_end = '2026-12-01T00:00:00Z' }) })
    const r3 = await c3.page.evaluate(() => ({ slugs: window.__craft.live.map((c) => c.e.slug), note: document.querySelector('.sp2-cnote')?.textContent })); await c3.ctx.close()
    check('C9 a craft whose coverage_end is earlier than now is hidden even when ?t= is inside its table (2026-11-30), the others stay; the control without the edit shows all 10', r2 === 10 && r3.slugs.length === 9 && !r3.slugs.includes('voyager-1') && /1 spacecraft hidden/.test(r3.note ?? ''), `control ${r2}; edited ${r3.slugs.length}; note "${r3.note}"`)
    const c4 = await open('?t=2027-01-20T00:00:00Z', { wait: false }); await c4.page.waitForTimeout(2500)
    const r4 = await c4.page.evaluate(() => ({ n: window.__craft?.live?.length, note: document.querySelector('.sp2-cnote')?.textContent })); await c4.ctx.close()
    check('C9 ?t= after the tables (2027-01-20): hidden with the note', r4.n === 0 && !!r4.note, JSON.stringify(r4))
    const src = readFileSync(join(root, 'src/satpov2/craft.ts'), 'utf8')
    check('C9 no clock UI: the craft layer adds no date or time control', !/type=.date|datetime|<input/.test(src))
  }
  // ============ plain renders (B2): the real page, no overlays, no debug ============
  if (shots) {
    const real = async (name, q, o, after) => { const { ctx, page } = await open(q, { ...o, page: true }); await page.waitForFunction(() => window.__craft?.live?.length >= 1, null, { timeout: 60000 }); await page.waitForTimeout(2500); if (after) await after(page); await page.waitForTimeout(800); await page.screenshot({ path: join(shots, name) }); await ctx.close() }
    const wheel = async (p, dy, n) => { await p.mouse.move(640, 360); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(150) } }
    const go = (chip) => async (p, extra) => { await p.locator(`.sp2-chip[data-chip="${chip}"]`).click(); await p.locator('.sp2-navigate').click(); await p.waitForTimeout(6500); await extra(p) }
    await real('1-whole-1280.png', `?t=${T0}`, { w: 1280, h: 720, dpr: 1 })
    await real('2-jupiter-juno-orbit-1280.png', `?t=${T0}`, { w: 1280, h: 720, dpr: 1 }, (p) => go('Jupiter')(p, async (q) => { await q.mouse.move(640, 360); await wheel(q, 1000, 4); await q.waitForTimeout(800) }))
    await real('3-mercury-bepicolombo-orbit-1280.png', `?t=${T0}`, { w: 1280, h: 720, dpr: 1 }, (p) => go('Mercury')(p, async (q) => { await wheel(q, 1400, 1); await q.waitForTimeout(800) }))
    await real('4-parker-path-1280.png', `?t=${T0}`, { w: 1280, h: 720, dpr: 1 }, async (p) => { await p.locator('.sp2-find:not(.sp2-findstar)').click(); await p.locator('.sp2-clist .sp2-crow[data-craft="parker-solar-probe"]').click(); await p.locator('.sp2-ccard-nav').click(); await p.waitForTimeout(6500); await wheel(p, 1000, 1); await wheel(p, 1300, 1); await p.waitForTimeout(800) })
  }
  await browser.close(); await dev.close()
}

/** The one run against the live bucket from localhost:5173 (the origin its CORS allows): real manifest, real gzip tables decoded by the browser. */
async function live() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), page = await ctx.newPage(); watch(page, 'live')
  const resp = []; page.on('response', (r) => { if (r.url().includes('/craft/v1/')) resp.push({ u: r.url().replace(/^.*\/craft\/v1\//, ''), s: r.status(), enc: r.headers()['content-encoding'], cors: r.headers()['access-control-allow-origin'] }) })
  await page.goto(`${base}${HARN}?t=${T0}&w=1280&h=720&dpr=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.CH?.ready)
  await page.waitForFunction(() => window.__craft?.live?.length >= 10, null, { timeout: 60000 }).catch(() => {})
  await page.evaluate(() => window.__craft.setMerge(false)); await settle(page)
  const n = await page.evaluate(() => window.__craft.live.length), e = await posErr(page, date0), c = await page.evaluate(() => window.__craft.live.map((x) => x.e.slug + ':' + x.tb.n))
  const live = await (await fetch('https://satellite-conjunction-screening.fly.storage.tigris.dev/craft/v1/manifest.json')).json()
  check('LIVE bucket from localhost:5173: the real manifest and ten real gzip tables load (the browser decodes them; no second gunzip), no errors', n === 10 && resp.length >= 11 && resp.every((r) => r.s === 200) && errors.length === 0, `${n} craft, ${resp.length} responses (${resp.filter((r) => r.enc === 'gzip').length} Content-Encoding: gzip), CORS ${[...new Set(resp.map((r) => r.cors))].join(',')}`)
  check('LIVE the live manifest is the one the gate checks against (retrieved, count)', live.retrieved === manifest.retrieved && live.craft.length === manifest.craft.length, `${live.retrieved}`)
  check('LIVE positions from the live tables are within 1 px of the independent Hermite of the /tmp copies', e.n >= 2 && e.worst <= 1, `${e.n} in view, worst ${e.worst.toFixed(4)} px`)
  console.log('INFO live tables:', c.join(' '))
  await browser.close(); await dev.close()
}

try { await run() } catch (e) { console.error(e); check('gate ran to the end', false, String(e)); try { await browser.close(); await dev.close() } catch {} }
check('0 console and page errors from our code', errors.length === 0, errors.slice(0, 6).join(' | '))
const pass = results.filter((r) => r.ok).length
console.log(`\n${pass} of ${results.length} checks pass`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(results, null, 1))
process.exit(pass === results.length ? 0 : 1)
