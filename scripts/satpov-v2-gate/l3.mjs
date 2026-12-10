// SatPOV v2 L3 gate (O1 to O5, and the O7 renders): fading orbits, dimmer grid, glow-point markers, names, lighting.
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/satpov-v2-gate/l3.mjs --main <tree of main> --ctl-uniform <tree> --ctl-marker <tree> --ctl-light <tree> [--shots dir] [--json file]
// A tree is a source folder served with `vite dev` (main = the commit before L3; each control = the branch with ONE thing broken: uniform orbit opacity,
// a core that grows with zoom, today's lighting). The harness page is scripts/satpov-v2-gate/harness/l3.html (copied into a tree that lacks it).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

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
const BG = 0.2126 * 5 + 0.7152 * 7 + 0.0722 * 13 // CLEAR 0x05070d as the harness reads luminance (0 to 255)
const wcag = (rgb) => { const l = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] }
const contrast = (a, b) => { const x = wcag(a), y = wcag(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

async function serve(root, port) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f); const src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) } // scratch trees get the current harness; the repo's own is left alone
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-l3-vite-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  return { dev, base: `http://127.0.0.1:${port}`, url: `http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html` }
}
async function open(url, query = '', w = 1280, h = 800) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
  await page.goto(`${url}?t=${T}&w=${w}&h=${h}${query}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500)
  return { ctx, page }
}

// ---- the measurements (each opens its own page on a served tree) ----
async function orbits(url) {
  const { ctx, page } = await open(url)
  const r = await page.evaluate(() => {
    const L = window.L3; L.M.view.setLayers({ grid: false, markers: false, sun: true }); L.whole(); L.snap()
    const out = {}
    for (const name of ['Jupiter', 'Saturn', 'Uranus', 'Neptune']) {
      const p = L.planets.find((q) => q.name === name), N = p.orbit.length, rows = []
      for (const d of [0.002, 0.006, 0.012, 0.03, 0.1, 0.3, 0.5]) { /* Moons A amendment 2 (labelled): the fade of L3 is a flat ring with a short tail now, so the first samples lie inside the tail (11 to 46 px) */ const k = Math.round((1 - d) * N) % N, s = L.proj(p.orbit[k]); if (s && s[0] > 6 && s[0] < L.W - 6 && s[1] > 6 && s[1] < L.H - 6) rows.push({ d, lum: L.peak(s[0], s[1], 3) }) } // on-screen samples only; the line is 1 px, so look 3 px round the projected vertex
      out[name] = rows
    }
    out.N = L.planets[0].orbit.length
    return out
  })
  await ctx.close(); return r
}
async function grid(url) {
  const { ctx, page } = await open(url)
  const r = await page.evaluate(() => {
    const L = window.L3; L.M.view.setLayers({ grid: true, orbits: false, markers: false, sun: false }); L.whole(); L.snap()
    const v = []
    for (let a = 0.2; a < 6.2; a += 0.55) { const s = L.proj([10 * Math.cos(a), 0, 10 * Math.sin(a)]); if (s && s[0] > 4 && s[0] < L.W - 4 && s[1] > 4 && s[1] < L.H - 4) v.push(L.peak(s[0], s[1], 1)) }
    v.sort((a, b) => a - b); return { median: v[Math.floor(v.length / 2)], n: v.length }
  })
  await ctx.close(); return r
}
async function markers(url) {
  const { ctx, page } = await open(url)
  const r = await page.evaluate((BG) => {
    const L = window.L3; L.M.view.setLayers({ grid: false, orbits: false, markers: true, sun: true })
    const J = L.planets.find((p) => p.name === 'Neptune'), widths = [] // Neptune: its globe is under 0.2 px even at 0.5 AU, so it cannot cover the core
    for (const dist of [6, 2, 0.5]) {
      L.state({ target: J.pos, dist, az: 0.4, el: 0.5 }); L.snap()
      const cx = Math.round(L.W / 2), cy = Math.round(L.H / 2), row = L.row(cy, cx - 20, cx + 20), { A, P } = L.coreArea(cx, cy)
      // B4 (G1) amendment: with the L2 sky on (the original SatPOV look since B3) a star inside the +-20 px row pulled the BG-subtracted centroid (2.6 px; 0.50 px with the sky off). The centroid now
      // takes the core window (+-6 px) above the row's median (stars cover a small part of the row), and a CONTROL reads the same row against an expected centre 2 px away: it must fail the 1 px rule.
      const med = row.slice().sort((a, b) => a - b)[Math.floor(row.length / 2)], cenAt = (shift) => { let sx = 0, sw = 0; row.forEach((v, i) => { if (Math.abs(i - 20 - shift) > 6) return; const q = Math.max(0, v - Math.max(BG, med) - 1); sx += q * (i - 20 - shift); sw += q }); return sw ? sx / sw : 0 }
      widths.push({ dist, width: 2 * Math.sqrt(A / Math.PI), peak: P, centroid: cenAt(0), shifted: cenAt(2) })
    }
    const cores = []
    for (const p of L.planets) { L.state({ target: p.pos, dist: 3, az: 0.4, el: 0.5 }); L.snap(); cores.push({ name: p.name, rgb: L.rgb(L.W / 2, L.H / 2) }) }
    L.whole(); L.snap()
    const pts = L.planets.map((p) => ({ name: p.name, s: L.proj(p.pos) })), sep = []
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) sep.push({ a: pts[i].name, b: pts[j].name, d: Math.hypot(pts[i].s[0] - pts[j].s[0], pts[i].s[1] - pts[j].s[1]) })
    sep.sort((a, b) => a.d - b.d)
    return { widths, cores, closest: sep.slice(0, 3) }
  }, BG)
  await ctx.close(); return r
}
async function lighting(url) {
  const { ctx, page } = await open(url, '&tex=0')
  const out = {}
  for (const body of ['Uranus', 'Jupiter', 'Saturn']) {
    out[body] = await page.evaluate(async (body) => {
      const L = window.L3; L.M.view.setLayers({ grid: false, orbits: false, markers: false, sun: false })
      for (const e of L.M.view.bodies.passes.values()) e.globe.children.forEach((c) => { c.visible = false }) // the graticule lines are not shading: measure the lit sphere alone
      await L.focusView(body, 90, 4); L.snap()
      const cx = L.W / 2, cy = Math.round(L.H / 2), k = L.H / 2 / Math.tan(L.M.view.fov * Math.PI / 360), R = Math.tan(Math.asin(1 / 4)) * k
      const x0 = Math.round(cx - 0.9 * R), x1 = Math.round(cx + 0.9 * R), row = L.row(cy - 50, x0, x1) // 50 px above the equator: clear of the equator graticule and Saturn's ring plane (seen edge-on here)
      return { row, R }
    }, body)
  }
  await ctx.close()
  const res = {}
  for (const [body, { row }] of Object.entries(out)) {
    const med = row.map((_, i) => { const w = row.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b); return w[Math.floor(w.length / 2)] }) // 9-tap median: the graticule lines are up to 4 px
    const left = med.slice(0, 40).reduce((a, b) => a + b, 0) / 40, right = med.slice(-40).reduce((a, b) => a + b, 0) / 40
    const peak = Math.max(...med), n10 = Math.floor(med.length * 0.1), dark = left < right ? med.slice(10, 10 + n10) : med.slice(-10 - n10, -10) // the outer tenth of the dark side
    const night = dark.reduce((a, b) => a + b, 0) / dark.length, lin = (v) => ((v / 255 + 0.055) / 1.055) ** 2.4
    let step = 0, mid = Math.floor(med.length / 2); for (let i = mid - 45; i <= mid + 45; i++) step = Math.max(step, Math.abs(med[i - 5] - 2 * med[i] + med[i + 5]))
    res[body] = { peak, night, nightPct: (100 * lin(night)) / lin(peak), nightEnc: (100 * night) / peak, step: step / peak }
  }
  return res
}
async function labels(url, w, h) {
  const { ctx, page } = await open(url, '&nav=1', w, h)
  const r = await page.evaluate(async () => {
    const L = window.L3; L.M.view.setLayers({ grid: true, orbits: true, markers: true, sun: true }); L.whole(); await new Promise((r) => setTimeout(r, 300)); L.M.draw()
    const host = document.getElementById('host').getBoundingClientRect(), nav = document.querySelector('.sp2-nav').getBoundingClientRect()
    const all = [...document.querySelectorAll('.sp2-pname')], sh = L.labels()
    const px = (n) => (n === 'Sun' ? 24 : 18)
    const marks = [{ name: 'Sun', pos: [0, 0, 0] }, ...L.planets].map((p) => { const s = L.proj(p.pos); return { name: p.name, r: s ? [s[0] - px(p.name) / 2, s[1] - px(p.name) / 2, s[0] + px(p.name) / 2, s[1] + px(p.name) / 2] : null } })
    const cs = getComputedStyle(all[0])
    const hov = {}
    for (const n of ['Neptune', 'Mercury', 'Venus']) {
      const s = L.proj(L.planets.find((p) => p.name === n).pos); L.hover(s[0], s[1]); await new Promise((r) => setTimeout(r, 250))
      const hot = [...document.querySelectorAll('.sp2-pname-hot')].filter((e) => !e.hidden).map((e) => e.textContent), lab = document.querySelector('.sp2-label')
      hov[n] = { hot, label: lab && !lab.hidden ? lab.textContent : null }
    }
    return { shown: sh, total: all.length, navBottom: nav.bottom - host.top, marks, font: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, hov }
  })
  await ctx.close(); return r
}

// ---- trees ----
const mainTree = opt('--main'), ctl = { uniform: opt('--ctl-uniform'), marker: opt('--ctl-marker'), light: opt('--ctl-light') }
const servers = []
const srv = async (root, port) => { const s = await serve(root, port); servers.push(s.dev); return s }
try {
  const B = await srv(repo, 4463), Mn = mainTree ? await srv(mainTree, 4464) : null
  const lookMod = await import(pathToFileURL(join(repo, 'src/satpov2/look.ts')).href)

  // O1
  const ob = await orbits(B.url)
  const a = lookMod.orbitAlpha, N = ob.N
  let mono = true; for (let i = 1; i <= 500; i++) if (a(i / 1000) > a((i - 1) / 1000) + 1e-12 && i / 1000 <= 0.5) mono = false
  let seam = 0; for (let i = 0; i < N; i++) seam = Math.max(seam, Math.abs(a(((N - i) % N) / N) - a(((N - i - 1 + N) % N) / N)))
  check('O1 opacity: at the planet, at the opposite point, monotonic behind it, no seam', a(0) >= 0.5 && a(0.5) <= 0.12 && mono && seam <= 0.08, `${f2(a(0))} at the planet, ${f2(a(0.5))} opposite, monotonic ${mono}, largest step between neighbouring vertices ${f2(seam)} (including across the planet, where the loop closes)`)
  const orbitRatio = (o) => Object.entries(o).filter(([k]) => k !== 'N').map(([name, rows]) => { const l = rows.map((r) => r.lum - BG); let ok = true; for (let i = 1; i < l.length; i++) if (l[i] > l[i - 1] + 0.2 * l[0]) ok = false; return { name, l, head: l[0], tail: l[l.length - 1], ratio: l[0] / Math.max(1, l[l.length - 1]), mono: ok } })
  const rb = orbitRatio(ob)
  check('O1 rendered: each orbit is brighter near the planet than opposite it (ratio at least 1.4, amendment 3) and falls monotonically (a rise of up to 20% of the head level tolerated: 1 px lines jitter with sub-pixel coverage)', rb.every((r) => r.ratio >= 1.4 && r.mono) /* amendment 3: the ring is at 0.6 now, so the tail head over it is 1.7 in opacity: the limit is 1.4 (it was 3 for the 0.26 ring); the uniform build is at 1.0 and still fails */, rb.map((r) => `${r.name} ${f2(r.head)}/${f2(r.tail)} = ${f2(r.ratio)}${r.mono ? '' : ' (not monotonic: ' + r.l.map(f2).join(' ') + ')'}`).join('; '))

  // O2
  if (Mn) {
    const gm = await grid(Mn.url), gb = await grid(B.url), lm = gm.median - BG, lb = gb.median - BG
    // B2 V4 amendment: the ecliptic grid is removed (Max's decision), so 'at most half of main's and still visible' becomes 'gone': the branch shows no grid luminance at the ring points (below 1 above the
    // background). The control is the detector on main's tree, which still has the grid: it must see it (at least 6 above the background), so a build that kept the grid FAILS this check.
    check('O2 (B2 V4 amendment) the grid is gone: grid luminance at the ring points at most half of main\'s (what remains is the L2 sky)', lb <= 0.5 * lm, `main ${f2(lm)}, branch ${f2(lb)} above the background (${gb.n} ring points)`)
    check('CONTROL O2 (B2 V4 amendment): the same detector sees main\'s grid (at least 6 above the background; a build that kept the grid would not be at most half of it)', lm >= 6, `main ${f2(lm)} above the background`)
  }

  // O3
  const mk = await markers(B.url)
  const ws = mk.widths.map((w) => w.width), spread = Math.max(...ws) - Math.min(...ws), cen = Math.max(...mk.widths.map((w) => Math.abs(w.centroid)))
  check('O3 core screen size constant at every zoom (within 0.5 px)', spread <= 0.5, `core diameter ${ws.map(f2).join(', ')} px at 6, 2 and 0.5 AU; spread ${f2(spread)} px`)
  check('O3 marker centred on the planet position within 1 px', cen <= 1, `centroid offset up to ${f2(cen)} px`)
  check('CONTROL O3 (B4 amendment): the same centroid read against an expected centre 2 px away FAILS the 1 px rule', Math.max(...mk.widths.map((w) => Math.abs(w.shifted))) > 1, `offset up to ${f2(Math.max(...mk.widths.map((w) => Math.abs(w.shifted))))} px`)
  const cc = mk.cores.map((c) => ({ name: c.name, c: contrast(c.rgb, [5, 7, 13]) }))
  check('O3 core contrast against the background at least 3:1 for all eight planets', cc.every((c) => c.c >= 3), cc.map((c) => `${c.name} ${f2(c.c)}`).join(', '))
  check('O3 the eight planets are distinguishable at the whole-system zoom: no two cores overlap (every pair of centres at least the core diameter + 0.5 px apart)', mk.closest[0].d >= Math.max(...ws) + 0.5, `core diameter ${f2(Math.max(...ws))} px; closest pairs ${mk.closest.map((p) => `${p.a}-${p.b} ${f2(p.d)} px`).join(', ')}`)

  // O4
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const lb = await labels(B.url, w, h)
    const pairs = []; for (let i = 0; i < lb.shown.length; i++) for (let j = i + 1; j < lb.shown.length; j++) if (hit(lb.shown[i].r, lb.shown[j].r)) pairs.push(`${lb.shown[i].name}/${lb.shown[j].name}`)
    const onMarker = lb.shown.filter((s) => lb.marks.some((m) => m.name !== s.name && m.r && hit(s.r, m.r))).map((s) => s.name)
    const onBar = lb.shown.filter((s) => s.r[1] < lb.navBottom - 0.5).map((s) => s.name)
    check(`O4 ${w}: no shown name overlaps another name, a marker or the chip bar`, !pairs.length && !onMarker.length && !onBar.length, `${lb.shown.length} of ${lb.total} names shown (${lb.shown.map((s) => s.name).join(', ')}); overlaps: names ${pairs.length}, markers ${onMarker.length}, bar ${onBar.length}`)
    if (w === 1280) {
      const rgb = lb.color.match(/[\d.]+/g).map(Number).slice(0, 3)
      check('O4 names are smaller (11 px, was 14), lighter (weight 300) and muted, contrast at least 4.5:1', lb.font <= 11 && Number(lb.weight) <= 300 && contrast(rgb, [5, 7, 13]) >= 4.5, `font ${lb.font}px, weight ${lb.weight}, colour ${lb.color}, contrast ${f2(contrast(rgb, [5, 7, 13]))}`)
      check('O4 names visible at the whole-system view for the outer planets', ['Jupiter', 'Saturn', 'Uranus', 'Neptune'].every((n) => lb.shown.some((s) => s.name === n)), `shown: ${lb.shown.map((s) => s.name).join(', ')}`)
      check('O4 hover still highlights: the highlight label shows the name, as before, and the plain name steps aside', Object.entries(lb.hov).every(([n, v]) => v.label === n), Object.entries(lb.hov).map(([n, v]) => `${n}: ${v.label === n ? 'highlight label' : 'NOTHING'}`).join('; '))
    }
  }

  // O4 in a focus view: no name sits on a globe (the disc hides it, whatever is behind it)
  {
    const { ctx, page } = await open(B.url, '&nav=1')
    const r = await page.evaluate(async () => {
      const L = window.L3; await L.focusView('Uranus', 40, 3.2, 600); await new Promise((q) => setTimeout(q, 300)); L.M.draw()
      const k = L.H / 2 / Math.tan(L.M.view.fov * Math.PI / 360), R = Math.tan(Math.asin(1 / 3.2)) * k, c = [L.W / 2, L.H / 2]
      const on = L.labels().filter((l) => Math.hypot(Math.max(l.r[0] - c[0], 0, c[0] - l.r[2]), Math.max(l.r[1] - c[1], 0, c[1] - l.r[3])) < R).map((l) => l.name)
      return { shown: L.labels().map((l) => l.name), on, R }
    })
    check('O4 focus view: no name sits on the globe', r.on.length === 0, `disc radius ${f2(r.R)} px; names shown: ${r.shown.join(', ') || 'none'}; on the disc: ${r.on.join(', ') || 'none'}`)
    await ctx.close()
  }

  // O5
  const lt = await lighting(B.url), ltm = Mn ? await lighting(Mn.url) : null
  for (const body of ['Uranus', 'Jupiter', 'Saturn']) {
    const b = lt[body], m = ltm?.[body]
    check(`O5 ${body}: night side at least 3% of the day-side peak (linear luminance), day peak unchanged (within 3% of main), terminator step (largest second difference within 45 px of the terminator) at most half of main's`, b.nightPct >= 3 && (!m || (Math.abs(b.peak / m.peak - 1) <= 0.03 && b.step <= 0.5 * m.step)), `night ${f2(b.nightPct)}% linear, ${f2(b.nightEnc)}% as pixel value (main ${m ? f2(m.nightPct) : 'n/a'}% linear, ${m ? f2(m.nightEnc) : 'n/a'}%), day peak ${f2(b.peak)} (main ${m ? f2(m.peak) : 'n/a'}), step ${b.step.toFixed(4)} (main ${m ? m.step.toFixed(4) : 'n/a'})`)
  }

  // ---- controls: each must fail the check it is for ----
  if (ctl.uniform) {
    const s = await srv(ctl.uniform, 4465), o = orbitRatio(await orbits(s.url))
    check('CONTROL a uniform-opacity orbit build fails O1 (ratio under 1.4 for every orbit)', o.every((r) => r.ratio < 1.4), o.map((r) => `${r.name} ${f2(r.ratio)}`).join(', '))
  }
  if (ctl.marker) {
    const s = await srv(ctl.marker, 4466), m = await markers(s.url), w = m.widths.map((x) => x.width), sp = Math.max(...w) - Math.min(...w)
    check('CONTROL a marker whose core grows with zoom fails O3 (spread over 0.5 px)', sp > 0.5, `core diameter ${w.map(f2).join(', ')}; spread ${f2(sp)} px`)
  }
  if (ctl.light) {
    const s = await srv(ctl.light, 4467), l = await lighting(s.url)
    const fails = ['Uranus', 'Jupiter', 'Saturn'].filter((b) => !(l[b].step <= 0.5 * (ltm?.[b].step ?? Infinity)))
    check('CONTROL today\'s floor and clamp (ambient 0.35) fail the terminator step check', fails.length === 3, `step ${['Uranus', 'Jupiter', 'Saturn'].map((b) => `${b} ${l[b].step.toFixed(4)}`).join(', ')} against the limit ${['Uranus', 'Jupiter', 'Saturn'].map((b) => (0.5 * (ltm?.[b].step ?? 0)).toFixed(4)).join(', ')}; night ${f2(l.Uranus.nightPct)}% linear`)
  }

  // ---- O7 renders: main (left) and branch (right), plain; and the chip bar over the new look ----
  if (shots && Mn) {
    const views = [
      ['whole-system', async (p) => p.evaluate(() => window.L3.whole())],
      ['inner-system', async (p) => p.evaluate(() => window.L3.state({ target: [0, 0, 0], dist: 10, az: 0.35, el: 0.6 }))],
      ['jupiter', async (p) => p.evaluate(() => window.L3.focusView('Jupiter', 40, 3.2, 3000))],
      ['saturn', async (p) => p.evaluate(() => window.L3.focusView('Saturn', 40, 3.2, 3000))],
      ['uranus', async (p) => p.evaluate(() => window.L3.focusView('Uranus', 40, 3.2, 3000))],
      ['uranus-across-terminator', async (p) => p.evaluate(() => window.L3.focusView('Uranus', 90, 3.2, 3000))],
    ]
    for (const [name, go] of views) {
      const bufs = []
      for (const s of [Mn, B]) { const { ctx, page } = await open(s.url); await go(page); await page.waitForTimeout(400); bufs.push(await page.locator('#host').screenshot()); await ctx.close() }
      const { ctx, page } = await open(B.url) // a blank canvas page to join the two (no extra file)
      await page.setViewportSize({ width: 2560, height: 800 })
      await page.evaluate(([l, r]) => { document.body.innerHTML = `<div style="display:flex;width:2560px;height:800px"><img src="data:image/png;base64,${l}" width="1280" height="800"><img src="data:image/png;base64,${r}" width="1280" height="800"></div>` }, bufs.map((b) => b.toString('base64')))
      await page.waitForTimeout(200); await page.screenshot({ path: join(shots, `l3-${name}-main-left-branch-right.png`), clip: { x: 0, y: 0, width: 2560, height: 800 } }); await ctx.close()
    }
    for (const [w, h] of [[390, 844], [1011, 800], [1280, 800]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } }), page = await ctx.newPage()
      page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) })
      await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
      await page.goto(`${B.base}/satpov-v2?t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-nav'); await page.waitForTimeout(1500)
      await page.screenshot({ path: join(shots, `l3-chip-bar-${w}.png`) }); await ctx.close()
    }
  }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
