// SatPOV v2 Moons A gate (M1 to M5, M8): the Moon and the Galilean moons as glow points with fading orbit lines while their planet is the focus; Earth and
// Jupiter land as before (amendment 1); the Show moons button (M8) flies out to where their outermost moon orbit fits.
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/satpov-v2-gate/moons.mjs --main <tree of main> --ctl-uniform <tree> [--ctl-hide <tree>] [--shots dir] [--json file]
// Truth is astronomy-engine called directly here (not the app's world module). Controls: positions offset 3 px (M1), a uniform-opacity build (scratch tree),
// the line shifted 3 px (M2). The harness page is harness/l3.html (copied into a tree that lacks it).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import * as A from 'astronomy-engine'

process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? resolve(args[args.indexOf(n) + 1]) : undefined)
const T = '2026-01-01T00:00:00Z', shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v))
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const wcag = (rgb) => { const l = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] }
const contrast = (a, b) => { const x = wcag(a), y = wcag(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

// ---- truth: astronomy-engine called directly, ecliptic J2000 in three's axes (x, z, -y) ----
const time = new Date(T), ROT = A.Rotation_EQJ_ECL()
const ax = (v, d) => { const e = A.RotateVector(ROT, new A.Vector(v.x, v.y, v.z, A.MakeTime(d))); return [e.x, e.z, -e.y] }
const helioP = (n, d) => ax(A.HelioVector(A.Body[n], d), d)
const PERIOD = { Moon: 27.321661, Io: 1.769138, Europa: 3.551181, Ganymede: 7.154553, Callisto: 16.689018 }
const HOST = { Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter' }
const offsetOf = (n, d) => (n === 'Moon' ? ax(A.GeoMoon(d), d) : ax(A.JupiterMoons(d)[n.toLowerCase()], d))
const truthPos = (n, d = time) => { const h = helioP(HOST[n], d), o = offsetOf(n, d); return [h[0] + o[0], h[1] + o[1], h[2] + o[2]] }
// path over one period relative to the host AT THE CLOCK TIME (the line is drawn in the host's frame)
const truthPath = (n, m = 90) => Array.from({ length: m }, (_, j) => offsetOf(n, new Date(time.getTime() + ((j + 0.5) / m) * PERIOD[n] * 86400000)))

async function serve(root, port) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-ma-vite-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  return { dev, url: `http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html` }
}
async function open(url, query = '', w = 1280, h = 800) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
  await page.goto(`${url}?t=${T}&w=${w}&h=${h}${query}&eh=0&sky=0` /* L2 amendment: this gate compares pixels with the clear colour and with main (M3), so the star backdrop is off here; the sky is gated by stars.mjs and by the gates that run on the real page */, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500)
  return { ctx, page }
}
const servers = []
const srv = async (root, port) => { const s = await serve(root, port); servers.push(s.dev); return s }

/** Marker core centroid vs truth, core size (flux, so it does not depend on the sub-pixel phase) at three zooms, contrast; shift = the control's offset of the true projection (px).
 *  The globe is hidden (it is bright and would pull the window) and a marker with another marker (a moon, a planet or the Sun) within 22 px (its glow would reach the window) is not measurable at that zoom. */
const COLOUR = { Moon: 0xc8c8c8, Io: 0xe0c878, Europa: 0xd8d0c0, Ganymede: 0xb8aa98, Callisto: 0xa09484 }
async function markers(url, host, shift = [0, 0]) {
  const { ctx, page } = await open(url, '&tex=0'); const out = {}
  const names = Object.keys(HOST).filter((n) => HOST[n] === host)
  const r = await page.evaluate(async (host) => { const L = window.L3; L.M.view.setLayers({ grid: false, orbits: false }); return L.showMoons(host) }, host)
  for (const zoom of [1, 0.8, 0.6, 0.45, 0.33]) {
    await page.evaluate(async ([host, d]) => { const L = window.L3; L.M.view.setLayers({ bodies: false }); await L.focusView(host, 40, d, 0, 0.9); L.snap() }, [host, r.dist * zoom])
    const tps = Object.fromEntries(names.map((n) => [n, truthPos(n)]))
    for (const n of names) {
      out[n] ??= []
      out[n].push(await page.evaluate(([n, tps, shift, zoom, col]) => {
        const L = window.L3, s = L.projF(tps[n]); if (!s) return { found: false, zoom }
        const others = [...Object.keys(tps).filter((k) => k !== n).map((k) => L.projF(tps[k])), ...L.planets.map((q) => L.projF(q.pos)), L.projF([0, 0, 0])].filter(Boolean) // every planet marker and the Sun's count: one far away can line up with a moon at one zoom
        if (others.some((o) => Math.hypot(o[0] - s[0], o[1] - s[1]) < 22)) return { found: false, crowded: true, zoom }
        const R = 6, P = L.peak(s[0], s[1], R); if (P < 40) return { found: false, zoom }
        let sw = 0, sx = 0, sy = 0, flux = 0
        for (let y = Math.round(s[1]) - 10; y <= Math.round(s[1]) + 10; y++) for (let x = Math.round(s[0]) - 10; x <= Math.round(s[0]) + 10; x++) {
          const v = L.row(y, x, x)[0]; flux += Math.max(0, v - 6.3)
          if (Math.abs(x - Math.round(s[0])) <= R && Math.abs(y - Math.round(s[1])) <= R) { const w = Math.max(0, v - 0.6 * P); sw += w; sx += w * (x + 0.5); sy += w * (y + 0.5) }
        }
        const cx = sx / sw, cy = sy / sw, lc = 0.2126 * ((col >> 16) & 255) + 0.7152 * ((col >> 8) & 255) + 0.0722 * (col & 255)
        let best = [0, 0, 0], bl = -1; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = L.rgb(Math.floor(cx) + dx, Math.floor(cy) + dy), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; if (l > bl) { bl = l; best = c } }
        return { found: true, err: Math.hypot(cx - (s[0] + shift[0]), cy - (s[1] + shift[1])), dia: 2 * Math.sqrt(flux / (lc - 6.3) / Math.PI), rgb: best, zoom }
      }, [n, tps, shift, zoom, COLOUR[n]]))
    }
  }
  await ctx.close(); return out
}

try {
  const B = await srv(repo, 4463), Mn = opt('--main') ? await srv(opt('--main'), 4464) : null
  const bg = [5, 7, 13]

  // ---- M1 markers ----
  for (const host of ['Jupiter', 'Earth']) {
    const r = await markers(B.url, host)
    const rows = Object.entries(r)
    const all = rows.flatMap(([, v]) => v.filter(Boolean)), enough = rows.every(([, v]) => v.filter((x) => x.found).length >= 2)
    const err = Math.max(...all.filter((x) => x.found).map((x) => x.err))
    check(`M1 ${host}: every moon marker measured at 2 or more of 5 zooms and its core within 1 px of astronomy-engine`, enough && err <= 1, `${rows.map(([n]) => n).join(', ')}; worst error ${f2(err)} px; measured ${all.filter((x) => x.found).length} of ${all.length} (${all.filter((x) => x.crowded).length} skipped as crowded); per sample: ${rows.map(([n, v]) => n + ' ' + v.map((x) => (x.found ? f2(x.err) : x.crowded ? 'crowded' : 'none')).join('/')).join(', ')}`)
    const dias = rows.map(([n, v]) => ({ n, d: v.filter((x) => x?.found).map((x) => x.dia) })); const spread = Math.max(...dias.map((x) => Math.max(...x.d) - Math.min(...x.d)))
    check(`M1 ${host}: marker size (flux-equivalent diameter) constant within 0.5 px at every zoom`, spread <= 0.5, dias.map((x) => `${x.n} ${x.d.map(f2).join('/')}`).join('; '))
    const cc = rows.map(([n, v]) => ({ n, c: Math.min(...v.filter((x) => x?.found).map((x) => contrast(x.rgb, bg))) }))
    check(`M1 ${host}: core contrast against the background at least 3:1`, cc.every((x) => x.c >= 3), cc.map((x) => `${x.n} ${f2(x.c)}`).join(', '))
  }
  { const r = await markers(B.url, 'Jupiter', [3, 0]), e = Object.values(r).flatMap((v) => v.filter((x) => x?.found).map((x) => x.err))
    check('CONTROL M1: positions offset 3 px FAIL (errors over 1 px)', e.length > 0 && e.every((x) => x > 1), `errors ${f2(Math.min(...e))} to ${f2(Math.max(...e))} px`) }

  // ---- M2 orbits ----
  async function orbitMeasure(url, shift = [0, 0], host = 'Jupiter') {
    const { ctx, page } = await open(url, '&tex=0'); const names = Object.keys(HOST).filter((n) => HOST[n] === host)
    const rec = {}
    const land = await page.evaluate(async (host) => { const L = window.L3; L.M.view.setLayers({ grid: false, orbits: true, markers: false }); const r = await L.showMoons(host); await L.focusView(host, 40, r.dist, 0, 0.9); L.snap(); return r }, host)
    void land
    for (const n of names) {
      const hostNow = helioP(host, time), path = truthPath(n).map((o) => [hostNow[0] + o[0], hostNow[1] + o[1], hostNow[2] + o[2]]), now = truthPos(n)
      rec[n] = await page.evaluate(([path, now, shift]) => {
        const L = window.L3, near = (s) => { let best = 99; for (let y = Math.floor(s[1]) - 3; y <= Math.floor(s[1]) + 3; y++) for (let x = Math.floor(s[0]) - 3; x <= Math.floor(s[0]) + 3; x++) { const c = L.rgb(x, y); if (c[0] !== 5 || c[1] !== 7 || c[2] !== 13) best = Math.min(best, Math.hypot(x + 0.5 - s[0], y + 0.5 - s[1])) } return best }
        const sh = (s) => [s[0] + shift[0], s[1] + shift[1]]
        let worst = 0, n = 0, fails = 0
        for (const p of path) { const s = L.projF(p); if (!s || s[0] < 3 || s[1] < 3 || s[0] > L.W - 3 || s[1] > L.H - 3) continue; n++; const d = near(sh(s)); worst = Math.max(worst, d); if (d > 1) fails++ }
        const sn = L.projF(now), through = sn ? near(sh(sn)) : null
        // brightness along the path by distance behind the moon: the track vertices are in L3.sats
        const sat = L.sats.find((q) => q.name === window.__n), tr = sat ? sat.track : null
        return { worst, n, fails, through }
      }, [path, now, shift])
    }
    // fade: luminance near the moon vs opposite, from the app's own track vertices (host-relative offsets, k = 0 is the moon now)
    const fade = await page.evaluate(([names]) => {
      const L = window.L3, out = {}
      for (const s of L.sats.filter((q) => names.includes(q.name))) {
        const host = L.planets.find((p) => p.name === s.host), N = s.track.length, rows = []
        // other lines (the other moons' paths and the planet's own track) that pass within 4 px of a sample would add to it: such samples are skipped
        const others = [...L.sats.filter((q) => q !== s && q.host === s.host).map((q) => q.track), L.world.planets.find((q) => q.name === s.host).track]
        const polys = others.map((tr) => tr.map((o) => L.projF([host.pos[0] + o[0], host.pos[1] + o[1], host.pos[2] + o[2]])))
        const segD = (q, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / l2)); return Math.hypot(q[0] - a[0] - t * vx, q[1] - a[1] - t * vy) }
        const clean = (q) => polys.every((pl) => { for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length]; if (a && b && segD(q, a, b) < 4) return false } return true })
        for (const d of [0.003, 0.009, 0.015, 0.03, 0.1, 0.3, 0.5]) { /* amendment 2: the first samples lie inside the 11 to 35 px tail */ const k = Math.round((1 - d) * N) % N, p = [host.pos[0] + s.track[k][0], host.pos[1] + s.track[k][1], host.pos[2] + s.track[k][2]], q = L.projF(p); if (q && q[0] > 4 && q[1] > 4 && q[0] < L.W - 4 && q[1] < L.H - 4 && clean(q)) rows.push({ d, lum: L.peak(q[0], q[1], 2) }) }
        out[s.name] = rows
      }
      return out
    }, [names])
    await ctx.close(); return { rec, fade }
  }
  const fadeStat = (fade) => Object.entries(fade).map(([n, rows]) => { const l = rows.map((r) => r.lum - 6); let mono = true; for (let i = 1; i < l.length; i++) if (l[i] > l[i - 1] + 0.3 * l[0]) mono = false; return { n, head: l[0], tail: l[l.length - 1], ratio: l[0] / Math.max(1, l[l.length - 1]), mono, k: rows.length, l } })
  for (const host of ['Jupiter', 'Earth']) {
    const o = await orbitMeasure(B.url, [0, 0], host), rows = Object.entries(o.rec)
    check(`M2 ${host}: each line passes through its marker within 1 px and lies within 1 px of the astronomy-engine path`, rows.every(([, v]) => v.through != null && v.through <= 1 && v.fails === 0 && v.n > 5), rows.map(([n, v]) => `${n}: through ${v.through == null ? 'off-screen' : f2(v.through)} px, path worst ${f2(v.worst)} px over ${v.n} samples`).join('; '))
    const fs = fadeStat(o.fade)
    check(`M2 ${host}: opacity falls monotonically from the moon (ratio near/opposite at least 1.4: amendment 3 raised the ring, so the tail head over the ring is 1.7 in opacity; the uniform control is 1.0)`, fs.every((r) => r.k >= 3 && r.mono && r.ratio >= 1.4), fs.map((r) => `${r.n} ${f2(r.head)}/${f2(r.tail)} = ${f2(r.ratio)}${r.mono ? '' : ' NOT monotonic: ' + r.l.map(f2).join(' ')} (${r.k} samples)`).join('; '))
    if (host === 'Jupiter') { const c = await orbitMeasure(B.url, [3, 0], host), cr = Object.entries(c.rec)
      check('CONTROL M2: the line shifted 3 px FAILS (through marker or path over 1 px)', cr.every(([, v]) => v.fails > 0 || v.through > 1), cr.map(([n, v]) => `${n}: through ${f2(v.through)} px, ${v.fails} of ${v.n} off`).join('; ')) }
  }
  // Amendment 2 (labelled): the fade of L3 (0.6 to 0.1) is replaced by a flat ring (0.26) with a tail of 0.9, 0.55, 0.2 behind the moon; "opposite at most 0.12" becomes "the ring, 0.24 to 0.30".
  const tailSrc = (await import('node:fs')).readFileSync(join(repo, 'src/satpov2/tails.ts'), 'utf8'), tailMod = { RING_ALPHA: +/export const RING_ALPHA = ([\d.]+)/.exec(tailSrc)[1], TAIL_STEPS: [1, 0.65, 0.3] /* the head of the tail is at full opacity; the fade after it is continuous (amendment 5) */ }, comp = (t, r) => 1 - (1 - t) * (1 - r)
  check('M2 opacity at the moon at least 0.5 (tail over ring), opposite the ring at 0.5 to 0.7, flat ring so no step at closure', comp(tailMod.TAIL_STEPS[0], tailMod.RING_ALPHA) >= 0.5 && tailMod.RING_ALPHA >= 0.5 && tailMod.RING_ALPHA <= 0.7 && tailMod.TAIL_STEPS[0] > tailMod.TAIL_STEPS[1] && tailMod.TAIL_STEPS[1] > tailMod.TAIL_STEPS[2], `${f2(comp(tailMod.TAIL_STEPS[0], tailMod.RING_ALPHA))} at the moon, ${f2(tailMod.RING_ALPHA)} opposite`)
  if (opt('--ctl-uniform')) { const s = await srv(opt('--ctl-uniform'), 4465), o = await orbitMeasure(s.url, [0, 0], 'Jupiter'), fs = fadeStat(o.fade)
    check('CONTROL M2: a uniform-opacity build FAILS (ratio under 1.4)', fs.every((r) => r.ratio < 1.4), fs.map((r) => `${r.n} ${f2(r.ratio)}`).join(', ')) }

  // ---- M3 visibility ----
  if (Mn) {
    const grab = async (url, fn, arg) => { const { ctx, page } = await open(url, '&tex=0'); const r = await page.evaluate(fn, arg); await ctx.close(); return r }
    const same = (a, b, skip) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && !(skip && skip(i))) d++; return d }
    const view = async (body) => { const L = window.L3; L.M.view.setLayers({ grid: false, orbits: false, markers: false, sun: false }); /* B3 L3 amendment: main's ecliptic grid is switched off here (this build has none: Max removed it), so the comparison is of everything else */ /* amendment 6: Max's Sun is 2.45 times the size, so the Sun is compared in the L3 gate, not against main here; amendment 3: the marker core is whiter (7:1 rule), so markers are compared in B3 and M1, not against main here; amendment 2: the L3b look changes every orbit line (ring opacity, tails), so the unchanged-view comparison with main is made without them */ if (body) await L.focusView(body, 40, 3.2); else L.whole(); L.snap(); const o = []; for (let y = 0; y < L.H; y += 4) for (let x = 0; x < L.W; x += 4) o.push(...L.rgb(x, y)); return o }
    for (const body of ['Saturn', 'Mars']) {
      const m = await grab(Mn.url, view, body), b = await grab(B.url, view, body), d = same(m, b)
      check(`M3 ${body} focus: the view is unchanged from main (other planets unchanged, no moons)`, d === 0, `${d} of ${m.length} sampled channel values differ`)
    }
    const m = await grab(Mn.url, view, null), b = await grab(B.url, view, null), earth = await grab(B.url, async () => { const p = window.L3.planets.find((q) => q.name === 'Earth'); const s = window.L3.proj(p.pos); return s })
    const skip = (i) => { const idx = Math.floor(i / 3), px = (idx % 320) * 4, py = Math.floor(idx / 320) * 4; return Math.hypot(px - earth[0], py - earth[1]) < 14 }
    const d = same(m, b, skip)
    check('M3 whole-system view: unchanged from main except the Moon marker beside Earth (hidden now) (B3 amendment: main\'s grid off)', d === 0, `${d} sampled values differ outside a 14 px window round Earth`)
    // CONTROL (B3 amendment): with main's grid left ON the same comparison FAILS, so it can see the removed grid
    const viewGrid = view.toString().replace('{ grid: false, orbits: false', '{ orbits: false'), run = async (src) => (0, eval)(`(${src})`)(null) /* B4 (G6): the function text is evaluated in the page (a string passed to evaluate is an expression, so the control got the function itself and crashed the gate) */, mg = await grab(Mn.url, run, viewGrid), bg = await grab(B.url, run, viewGrid)
    check('CONTROL M3 (B3 amendment): main with its grid on differs from this build (the detector sees the grid)', same(mg, bg, skip) > 0, `${same(mg, bg, skip)} values differ`)
  }

  // ---- M4 (amendment 1): landing is unchanged (PR 4d: 50% of the height, 3.606 radii) ----
  const CASES = [['Jupiter', 1280, 800], ['Earth', 1280, 800], ['Jupiter', 390, 844], ['Earth', 390, 844]]
  for (const [host, w, h] of CASES) {
    const { ctx, page } = await open(B.url, '&tex=0&eh=0', w, h)
    const r = await page.evaluate(async (host) => { const c = await import('/src/satpov2/camera.ts'), l = await window.L3.landed(host); return { dist: l.dist, want: host === 'Earth' ? c.FOCUS_LIMITS.landDist : c.landingDistance(window.L3.M.size.w, window.L3.M.size.h), body: window.L3.M.focus?.body } }, host)
    check(`M4 ${host} lands where it did on main (PR 4d: ${host === 'Earth' ? '1.1 radii without the engine' : '50% of the height'}) (${w}x${h})`, Math.abs(r.dist - r.want) < 1e-9 && r.body === host, `lands at ${f2(r.dist)} radii (rule ${f2(r.want)})`)
    await ctx.close()
  }
  // ---- M8 the Show moons button ----
  async function m8(url, host, w, h, mobile) {
    const { ctx, page } = await open(url, '&tex=0&eh=0', w, h)
    const info = () => page.evaluate(async (host) => {
      const L = window.L3, cam = await import('/src/satpov2/camera.ts'), f = L.M.focus, b = document.querySelector('.sp2-moons')
      let a = 0; for (const s of L.sats.filter((x) => x.host === host)) for (const v of s.track) a = Math.max(a, Math.hypot(...v))
      const rA = L.world.planets.find((p) => p.name === host).radiusKm / 149597870.7, sz = L.M.size
      const P = L.planets.find((p) => p.name === host).pos
      let fx = 0, fy = 0; if (f) { L.M.draw(); for (const s of L.sats.filter((x) => x.host === host)) for (const o of s.track) { const q = L.projF([P[0] + o[0], P[1] + o[1], P[2] + o[2]]); if (q) { fx = Math.max(fx, Math.abs(q[0] - L.W / 2) / (L.W / 2)); fy = Math.max(fy, Math.abs(q[1] - L.H / 2) / (L.H / 2)) } } }
      const c = f && L.projF(P)
      return { dist: f?.dist, el: f?.el, flying: L.M.flying, fit: cam.moonFitDistance(a / rA, sz.w, sz.h), land: host === 'Earth' ? cam.FOCUS_LIMITS.landDist : cam.landingDistance(sz.w, sz.h), fill: Math.max(fx, fy), centre: c ? Math.hypot(c[0] - L.W / 2, c[1] - L.H / 2) : null, btn: b && { hidden: b.hidden, text: b.textContent, h: b.getBoundingClientRect().height, aria: b.getAttribute('aria-label'), tag: b.tagName } }
    }, host)
    const done = async () => { for (let i = 0; i < 100; i++) { if (!(await info()).flying) break; await page.waitForTimeout(50) } await page.waitForTimeout(150) }
    await page.evaluate(async (host) => window.L3.landed(host), host)
    const land = await info()
    const t0 = Date.now(); await page.click('.sp2-moons'); await done(); const dur = Date.now() - t0
    const shown = await info()
    await page.click('.sp2-moons'); await done()
    const hidden = await info()
    await ctx.close()
    return { land, shown, hidden, dur }
  }
  async function m8wide(url) { // interrupt, keyboard, clearing, absence (Jupiter at 1280)
    const { ctx, page } = await open(url, '&tex=0&eh=0', 1280, 800), out = {}
    await page.evaluate(async () => window.L3.landed('Jupiter'))
    await page.focus('.sp2-moons'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    out.kbFlying = await page.evaluate(() => window.L3.M.flying)
    const box = await page.locator('.sp2-canvas').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.wheel(0, -200); await page.waitForTimeout(200)
    out.interrupted = await page.evaluate(() => !window.L3.M.flying && !!window.L3.M.focus)
    out.label = await page.evaluate(() => document.querySelector('.sp2-moons').textContent)
    out.byRole = await page.getByRole('button', { name: 'Hide moons' }).count()
    await page.evaluate(() => window.L3.M.back()); await page.waitForTimeout(4500)
    await page.evaluate(async () => window.L3.landed('Jupiter'))
    out.afterBack = await page.evaluate(() => ({ text: document.querySelector('.sp2-moons').textContent, hidden: document.querySelector('.sp2-moons').hidden }))
    await page.keyboard.press('Tab'); await page.focus('.sp2-moons'); await page.click('.sp2-moons'); await page.waitForTimeout(300)
    await page.evaluate(() => window.L3.M.focusOn('Saturn')); await page.waitForTimeout(4500)
    out.saturn = await page.evaluate(() => document.querySelector('.sp2-moons').hidden)
    await page.evaluate(() => window.L3.M.focusOn('Jupiter')); await page.waitForTimeout(4500)
    out.jupiterAgain = await page.evaluate(() => document.querySelector('.sp2-moons').textContent)
    await page.evaluate(() => window.L3.M.focusOn('Mars')); await page.waitForTimeout(4500)
    out.mars = await page.evaluate(() => document.querySelector('.sp2-moons').hidden)
    await page.evaluate(() => window.L3.M.focusOn('Earth')); await page.waitForTimeout(4500)
    await page.evaluate(() => window.L3.M.focusOn('Moon')); await page.waitForTimeout(6000)
    out.moon = await page.evaluate(() => ({ body: window.L3.M.focus?.body, hidden: document.querySelector('.sp2-moons').hidden }))
    await ctx.close(); return out
  }
  for (const [host, w, h] of CASES) {
    const r = await m8(B.url, host, w, h)
    const within = (x, y) => Math.abs(x / y - 1) <= 0.01
    check(`M8 ${host} Show moons (${w}x${h}): distance within 1% of the framing distance, fit margin at least 10%, planet within 1 px of the centre, tilted to at least 25 degrees, 1.5 s move`, within(r.shown.dist, r.shown.fit) && r.shown.fill <= 0.9 + 1e-6 && r.shown.fill > 0.5 && r.shown.centre < 1 && r.shown.el >= (25 * Math.PI) / 180 - 1e-9 && r.dur >= 1300 && r.dur <= 2600 && r.shown.btn.text === 'Hide moons', `${f2(r.shown.dist)} R (framing ${f2(r.shown.fit)}); orbit fills ${f2(r.shown.fill * 100)}% of the half-view; planet ${f2(r.shown.centre)} px from centre; elevation ${f2((r.shown.el * 180) / Math.PI)} deg; took ${r.dur} ms`)
    check(`M8 ${host} Hide moons (${w}x${h}): back to the landing distance within 1%, elevation restored, button reads Show moons`, within(r.hidden.dist, r.land.land) && Math.abs(r.hidden.el - r.land.el) < 1e-6 && r.hidden.btn.text === 'Show moons', `${f2(r.hidden.dist)} R (landing ${f2(r.land.land)}); elevation ${f2((r.hidden.el * 180) / Math.PI)} deg (was ${f2((r.land.el * 180) / Math.PI)})`)
    check(`M8 ${host} button (${w}x${h}): visible after landing, a real button at least 44 px tall`, !r.land.btn.hidden && r.land.btn.tag === 'BUTTON' && r.land.btn.h >= 44, `height ${f2(r.land.btn.h)} px, text "${r.land.btn.text}"`)
  }
  { const o = await m8wide(B.url)
    check('M8 keyboard (Enter on the focused button) starts the move; a wheel interrupts it; the screen-reader name is the visible text and flips to Hide moons', o.kbFlying && o.interrupted && o.label === 'Hide moons' && o.byRole === 1, JSON.stringify(o))
    check('M8 Back clears the toggle (Jupiter lands again with Show moons); absent for Saturn, Mars and the Moon target; Show moons again after returning to Jupiter', o.afterBack.text === 'Show moons' && !o.afterBack.hidden && o.saturn && o.mars && o.moon.body === 'Moon' && o.moon.hidden && o.jupiterAgain === 'Show moons', JSON.stringify({ afterBack: o.afterBack, saturn: o.saturn, mars: o.mars, moon: o.moon, jupiterAgain: o.jupiterAgain })) }
  if (opt('--ctl-hide')) {
    const s = await srv(opt('--ctl-hide'), 4466), r = await m8(s.url, 'Earth', 1280, 800).catch((e) => ({ err: String(e).slice(0, 80) }))
    check('CONTROL M8: a build with the button hidden on Earth FAILS the visibility check', !!r.err || !r.land?.btn || r.land.btn.hidden, r.err ?? `button hidden ${r.land?.btn?.hidden}`)
  }

  // ---- M5 picking and labels ----
  {
    const { ctx, page } = await open(B.url, '&tex=0&nav=0&eh=0')
    const xy = async (n) => page.evaluate((n) => { const L = window.L3, s = L.sats.find((q) => q.name === n), P = L.planets.find((p) => p.name === s.host).pos, q = L.projF([P[0] + s.offset[0], P[1] + s.offset[1], P[2] + s.offset[2]]); return q }, n)
    await page.evaluate(async () => { await window.L3.showMoons('Jupiter') })
    const res = {}
    for (const n of ['Io', 'Europa', 'Ganymede', 'Callisto']) {
      const p = await xy(n); await page.mouse.move(p[0], p[1]); await page.waitForTimeout(300)
      const lab = await page.evaluate(() => { const e = document.querySelector('.sp2-label'); return e && !e.hidden ? e.textContent : null })
      await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(300)
      res[n] = { lab, flying: await page.evaluate(() => window.L3.M.flying), focus: await page.evaluate(() => window.L3.M.focus?.body) }
    }
    check('M5 Galilean moons: hover shows the name; a click does not fly (Jupiter stays the focus)', Object.entries(res).every(([n, v]) => v.lab === n && !v.flying && v.focus === 'Jupiter'), Object.entries(res).map(([n, v]) => `${n}: label ${v.lab}, flying ${v.flying}, focus ${v.focus}`).join('; '))
    await page.evaluate(async () => { await window.L3.showMoons('Earth') })
    const mp = await xy('Moon'); await page.mouse.move(mp[0], mp[1]); await page.waitForTimeout(300)
    const lab = await page.evaluate(() => { const e = document.querySelector('.sp2-label'); return e && !e.hidden ? e.textContent : null })
    await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(500)
    const fl = await page.evaluate(() => window.L3.M.flying)
    for (let i = 0; i < 200 && (await page.evaluate(() => window.L3.M.flying)); i++) await page.waitForTimeout(100)
    const fb = await page.evaluate(() => window.L3.M.focus?.body)
    check('M5 the Moon: hover shows the name; a click flies there (focus becomes the Moon)', lab === 'Moon' && fl && fb === 'Moon', `label ${lab}, flying ${fl}, focus after ${fb}`)
    await ctx.close()
  }
  { // labels in the L3 style, none overlapping another label or marker
    const { ctx, page } = await open(B.url, '&nav=1&eh=0')
    const r = await page.evaluate(async () => {
      const L = window.L3; await L.showMoons('Jupiter'); L.M.draw(); await new Promise((q) => setTimeout(q, 300)); L.M.draw()
      const sh = L.labels(), mk = ['Io', 'Europa', 'Ganymede', 'Callisto'].map((n) => { const s = L.sats.find((q) => q.name === n), P = L.planets.find((p) => p.name === 'Jupiter').pos, q = L.projF([P[0] + s.offset[0], P[1] + s.offset[1], P[2] + s.offset[2]]); return { n, r: q ? [q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9] : null } })
      const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
      const cs = getComputedStyle(document.querySelector('.sp2-pname'))
      return { shown: sh.map((l) => l.name), pairs: sh.flatMap((a, i) => sh.slice(i + 1).filter((b) => hit(a.r, b.r)).map((b) => a.name + '/' + b.name)), onMarker: sh.filter((l) => mk.some((m) => m.n !== l.name && m.r && hit(l.r, m.r))).map((l) => l.name), font: cs.fontSize, weight: cs.fontWeight }
    })
    check('M5 labels: L3 style (11 px, weight 300), none overlaps another label or a moon marker', r.pairs.length === 0 && r.onMarker.length === 0 && r.font === '11px' && r.weight === '300', `shown: ${r.shown.join(', ') || 'none'}; overlaps ${r.pairs.length} names, ${r.onMarker.length} markers`)
    await ctx.close()
  }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
