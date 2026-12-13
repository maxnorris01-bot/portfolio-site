// SatPOV v2 A6, R3 gate: the rotating Sun (a full-surface map of one solar rotation on a sphere).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/sunmap.mjs \
//     --src <folder of the 27 source images> --ctl-gain <map built with --gain> --ctl-shift <map built with --shift> --a3 <tree at f8f3b65> [--shots dir] [--json file]
// R3-5 (a) seam steps, (b) front-view agreement with a source image, (d) sunspots in the map, (e) size / one request / no third party (the last two in sunshot.mjs, which loads the page);
// R3-4 orientation: a sunspot centroid moves with the sphere as the camera orbits, within 2 degrees; R3-7 plain renders from three directions at 1280 and 390.
// The failing controls: a map with one strip gain-shifted by 8% (seams), a longitude-shifted map (front-view agreement), and the A3 camera-facing photograph (rotation).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const SRC = opt('--src'), CTL_GAIN = opt('--ctl-gain'), CTL_SHIFT = opt('--ctl-shift'), A3 = opt('--a3'), shots = opt('--shots'), jsonOut = opt('--json'); if (shots) mkdirSync(shots, { recursive: true })
const MAP = 'public/textures/sun/sdo-hmi-composite-2026-11.jpg', META = JSON.parse(readFileSync(join(root, 'docs/sun-map-sources.json'), 'utf8'))
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(Math.abs(x) < 0.01 && x !== 0 ? 4 : 2))
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const POLE = (() => { const b = (90 - 7.25) * Math.PI / 180, l = (75.76 - 90) * Math.PI / 180, e = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)]; return [e[0], e[2], -e[1]] })() // the Sun's north pole in v2's axes (ascending node 75.76, inclination 7.25): derived here independently of the page
const servers = []
async function serve(dir, port) { const s = await createServer({ root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
async function open(url, t, w = 1280, h = 720, dpr = 1, route = null) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  if (route) await ctx.route(route.glob, (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', body: readFileSync(route.file) }))
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/sunmap.html?t=${t}&w=${w}&h=${h}&dpr=${dpr}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SM, null, { timeout: 60000 })
  return { ctx, page: p }
}

// ---- helpers running in a page: image decode, seam steps, components, flattening ----
const PAGE_FNS = () => {
  window.A = {
    async decode(b64, mime) { const img = new Image(); img.src = `data:${mime};base64,${b64}`; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] / 255; return { w: c.width, h: c.height, px: o } },
    /** Systematic step across column c: the mean over the rows (|lat| < 60) of (mean of the band to the right - mean of the band to the left); noise averages out, a gain step does not. */
    step(m, c, band) { const { w, h, px } = m; let s = 0, n = 0; for (let r = Math.floor(h * 0.1667); r < Math.floor(h * 0.8333); r++) { let a = 0, b = 0; for (let k = 1; k <= band; k++) { a += px[r * w + ((c - k + w * 4) % w)]; b += px[r * w + ((c + k - 1) % w)] } s += (b - a) / band; n++ } return Math.abs(s / n) },
  }
}
const decodeIn = async (page, file) => page.evaluate(async ([b, m]) => { window.__m = await window.A.decode(b, m); return { w: window.__m.w, h: window.__m.h } }, [readFileSync(file).toString('base64'), file.endsWith('.png') ? 'image/png' : 'image/jpeg'])

try {
  const URL_CUR = await serve(root, 4521), URL_A3 = A3 ? await serve(A3, 4522) : null
  const mapBytes = statSync(join(root, MAP)).size
  const imgs = META.images, band = 6
  const c0 = await open(URL_CUR, '2026-11-17T11:10:38Z'); await c0.page.evaluate(PAGE_FNS)
  // ---------- (a) seams ----------
  // The joins: the midpoints (in Carrington longitude) between neighbouring images' central meridians, the wrap-round join included.
  const L0s = imgs.map((i) => i.l0).sort((a, b) => a - b), joins = L0s.map((l, k) => { const n = L0s[(k + 1) % L0s.length], d = ((n - l + 360) % 360); return (l + d / 2) % 360 })
  const stepsOf = async (file) => { const dim = await decodeIn(c0.page, file); const col = (lon) => Math.round((lon / 360) * dim.w)
    return c0.page.evaluate(([cols, band, w]) => { const js = cols.map((c) => window.A.step(window.__m, c, band)); const near = (c) => cols.some((j) => { const d = Math.abs(j - c); return Math.min(d, w - d) < 24 }), ref = []; for (let c = 5; c < w; c += 5) if (!near(c)) ref.push(window.A.step(window.__m, c, band)); return { js, ref } }, [joins.map(col), band, dim.w]) }
  const sg = await stepsOf(join(root, MAP)), refMed = median(sg.ref), maxJ = Math.max(...sg.js), meanJ = sg.js.reduce((a, b) => a + b, 0) / sg.js.length
  // A7 (M1-2): the limit (2 x the median step elsewhere) and the controls are unchanged. ONE join is excepted, by name: the join at 127.29 degrees, where a real sunspot group changes between the two days that meet there
  // (1.39 against the limit 1.36); accepted by Max on 2026-12-10. Any other join over the limit fails, and the excepted join may not get worse than 1.5.
  const EXC = { lon: 127.29, cap: 1.5, why: 'a real sunspot group changes between the two days that meet there', accepted: 'Max, 2026-12-10' }
  const verdict = (js, lim, excLon) => { const bad = js.map((v, i) => ({ v, l: joins[i] })).filter((q) => q.v > lim && !(Math.abs(q.l - excLon) < 0.01 && q.v * 1000 <= EXC.cap)); return bad }
  const exVal = sg.js[joins.findIndex((l) => Math.abs(l - EXC.lon) < 0.01)]
  const limit = 2 * refMed, badJ = verdict(sg.js, limit, EXC.lon)
  check(`R3-5a seam steps: 27 joins, systematic brightness step across each (bands of ${band} px each side, rows within 60 degrees of the equator, 1.0 = the quiet Sun): mean ${f2(meanJ * 1000)} /1000, worst ${f2(maxJ * 1000)} /1000 (at ${sg.js.map((v, i) => [v, joins[i]]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, l]) => `${f2(l)} deg: ${f2(v * 1000)}`).join('; ')}); the median step at ${sg.ref.length} places away from any join ${f2(refMed * 1000)} /1000; the limit is 2 x that = ${f2(limit * 1000)} /1000; EXCEPTED join ${EXC.lon} deg reads ${f2((exVal ?? 0) * 1000)} /1000 against the limit ${f2(limit * 1000)} (${EXC.why}; accepted by ${EXC.accepted}; cap ${EXC.cap}); joins over the limit besides it: ${badJ.length}`, exVal !== undefined && exVal > 0 && badJ.length === 0)
  { const other = joins.find((l) => Math.abs(l - EXC.lon) > 5), moved = verdict(sg.js, limit, other); check(`CONTROL R3-5a moving the exception to another join (${f2(other)} deg) makes the gate fail: ${moved.length} join(s) over the limit (${moved.map((q) => f2(q.l) + ' deg ' + f2(q.v * 1000)).join(', ')})`, moved.length > 0) }
  if (CTL_GAIN) { const cg = await stepsOf(CTL_GAIN), mx = Math.max(...cg.js); check(`CONTROL R3-5a a map with one strip gain-shifted by 8% FAILS the seam detector: worst join step ${f2(mx * 1000)} /1000 against the limit ${f2(2 * median(cg.ref) * 1000)}`, !(mx <= 2 * median(cg.ref))) } else check('CONTROL R3-5a needs --ctl-gain', false)
  // ---------- (d) sunspots in the map ----------
  const dim = await decodeIn(c0.page, join(root, MAP))
  const spots = await c0.page.evaluate(([store]) => { const { w, h, px } = window.__m, lim = 0.7 * store, seen = new Uint8Array(w * h); let n = 0, biggest = 0, area = 0; for (let r = Math.floor(h * 0.1); r < Math.floor(h * 0.9); r++) for (let c = 0; c < w; c++) { const i = r * w + c; if (seen[i] || px[i] >= lim) continue; let a = 0; const st = [i]; seen[i] = 1; while (st.length) { const j = st.pop(); a++; const x = j % w, y = (j - x) / w; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = (x + dx + w) % w, Y = y + dy; if (Y < 0 || Y >= h) continue; const k = Y * w + X; if (!seen[k] && px[k] < lim) { seen[k] = 1; st.push(k) } } } if (a >= 8) { n++; biggest = Math.max(biggest, a); area += a } } return { n, biggest, area } }, [META.store])
  check(`R3-5d sunspots in the map: ${spots.n} dark patches (below 70% of the quiet Sun, at least 8 px), the largest ${spots.biggest} px, ${spots.area} px in all (at least 1)`, spots.n >= 1)
  // ---------- (b) front-view agreement ----------
  const geom = (iso) => ({ iso })
  async function frontView(iso, mapRoute, label, save) {
    const t = iso.replace(/Z$/, 'Z'), o = await open(mapRoute ? URL_CUR : URL_CUR, t, 1280, 720, 2, mapRoute); await o.page.evaluate(PAGE_FNS)
    const cam = await o.page.evaluate((up) => window.SM.view(window.SM.earthDir(), up, 0.9, 2), POLE) // solar north up, as the SDO browse images are, and a 2 degree field so the render is orthographic like a telescope at 1 AU (a wide field stretches the disc by up to 16%)
    const credit = await o.page.evaluate(() => window.SM.credit())
    if (save && shots) await o.page.evaluate(() => window.SM.png()).then((u) => writeFileSync(join(shots, save), Buffer.from(u.split(',')[1], 'base64')))
    return { o, cam, credit }
  }
  const CMP = async (o, iso, srcFile, meta) => o.page.evaluate(async ([b64, meta, ld]) => {
    const g = window.SM.grab(), W2 = g.w, H2 = g.h, R = 0.9 * (H2 / 2), cx = W2 / 2, cy = H2 / 2
    const src = await window.A.decode(b64, 'image/jpeg')
    const at = (img, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * img.w + x0, p = img.px; return (p[i] * (1 - fx) + p[i + 1] * fx) * (1 - fy) + (p[i + img.w] * (1 - fx) + p[i + img.w + 1] * fx) * fy }
    const c0s = []; for (let j = -40; j <= 40; j += 4) for (let i = -40; i <= 40; i += 4) if (i * i + j * j < 1600) c0s.push(at(src, meta.cx + (i / 40) * 0.24 * meta.R, meta.cy + (j / 40) * 0.24 * meta.R)); c0s.sort((a, b) => a - b); const C0 = c0s[c0s.length >> 1] // the source's centre level (limb correction: I / (centre level x the fitted law))
    const LD = (mu) => ld[0] + ld[1] * mu + ld[2] * mu * mu, N = 360, F1 = new Float32Array(N * N), F2 = new Float32Array(N * N), M = new Uint8Array(N * N)
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * 2 - 1, y = ((j + 0.5) / N) * 2 - 1, r2 = x * x + y * y; if (r2 > 0.9 * 0.9) continue; const mu = Math.sqrt(1 - r2); if (mu < 0.35) continue
      const v = at(g, cx + x * R, cy + y * R), rf = Math.pow(Math.max(v, 1e-4), 1 / 0.9) / LD(mu)
      const s = at(src, meta.cx + x * meta.R, meta.cy + y * meta.R) / LD(mu) / C0 // the source flattened by the same fitted law
      F1[j * N + i] = rf; F2[j * N + i] = s; M[j * N + i] = 1 }
    const blur = (F) => { const o = new Float32Array(N * N), r = 3; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!M[j * N + i]) continue; let s = 0, n = 0; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const k = (j + dj) * N + i + di; if (j + dj >= 0 && j + dj < N && i + di >= 0 && i + di < N && M[k]) { s += F[k]; n++ } } o[j * N + i] = s / n } return o }
    const A1 = blur(F1), A2 = blur(F2); let mad = 0, n = 0, sa = 0, sb = 0; for (let k = 0; k < N * N; k++) if (M[k]) { mad += Math.abs(A1[k] - A2[k]); sa += A1[k]; sb += A2[k]; n++ }
    const ma = sa / n, mb = sb / n; let c = 0, va = 0, vb = 0; for (let k = 0; k < N * N; k++) if (M[k]) { c += (A1[k] - ma) * (A2[k] - mb); va += (A1[k] - ma) ** 2; vb += (A2[k] - mb) ** 2 }
    // spots: the source's dark pixels (blurred flat below 0.8): how many are dark in the render too (recall), and the render's dark pixels that are not dark in the source (extra)
    let sp = 0, hit = 0, extra = 0, rs = 0; for (let k = 0; k < N * N; k++) if (M[k]) { const a = A2[k] < 0.85, b = A1[k] < 0.85; if (a) { sp++; if (b) hit++ } if (b) { rs++; if (!a) extra++ } }
    return { mad: mad / n, ncc: c / Math.sqrt(va * vb), spots: sp, recall: sp ? hit / sp : null, renderSpots: rs, extra, n, meanRender: ma, meanSource: mb }
  }, [readFileSync(srcFile).toString('base64'), meta, META.ld])
  // The test dates are the two source images with the most sunspot area (a date with a handful of spot pixels gives the spot-recall measure nothing to find).
  const spotArea = async (k) => c0.page.evaluate(async ([b64, m, ld]) => { const src = await window.A.decode(b64, 'image/jpeg'), N = 180, at = (x, y) => src.px[Math.round(y) * src.w + Math.round(x)], LD = (mu) => ld[0] + ld[1] * mu + ld[2] * mu * mu, c = []
      for (let j = -20; j <= 20; j += 4) for (let i = -20; i <= 20; i += 4) if (i * i + j * j < 400) c.push(at(m.cx + (i / 20) * 0.24 * m.R, m.cy + (j / 20) * 0.24 * m.R)); c.sort((a, b) => a - b); const C0 = c[c.length >> 1]; let n = 0
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * 2 - 1, y = ((j + 0.5) / N) * 2 - 1, r2 = x * x + y * y; if (r2 > 0.81) continue; const mu = Math.sqrt(1 - r2); if (mu < 0.35) continue; if (at(m.cx + x * m.R, m.cy + y * m.R) / LD(mu) / C0 < 0.8) n++ } return n }, [readFileSync(join(SRC, imgs[k].f)).toString('base64'), imgs[k], META.ld])
  const areas = []; for (let k = 0; k < imgs.length; k++) areas.push([await spotArea(k), k])
  areas.sort((a, b) => b[0] - a[0]); const TEST = areas.slice(0, 2).map((x) => x[1]).sort((a, b) => a - b)
  console.log(`INFO front-view test dates: ${TEST.map((k) => `${imgs[k].iso} (${areas.find((a) => a[1] === k)[0]} spot samples)`).join(', ')}`)
  const front = {}
  for (const k of TEST) {
    const im = imgs[k], srcFile = join(SRC, im.f), fv = await frontView(im.iso, null, `front-${k}`, shots ? `front-${k}.png` : null)
    check(`R3 the Sun's map has loaded and its credit is on the page for ${im.iso}: "${String(fv.credit).slice(0, 110)}"`, !!fv.credit && /composite/i.test(fv.credit))
    front[k] = await CMP(fv.o, im.iso, srcFile, { ...im, ld0: 1 }); await fv.o.ctx.close()
    const m = front[k]
    check(`R3-5b front-view agreement, the Sun at ${im.iso} (source ${im.f}): after the same limb correction and a 7 px blur, mean absolute difference ${f2(m.mad)} (limit 0.025, the quiet Sun = 1), correlation ${f2(m.ncc)} (at least 0.5), sunspots of the source found in the render ${f2((m.recall ?? 0) * 100)}% of ${m.spots} px (at least 60%), spurious ${m.extra} px`, m.mad <= 0.025 && m.ncc >= 0.5 && (m.spots === 0 || m.recall >= 0.6))
  }
  if (CTL_SHIFT) {
    const im = imgs[TEST[1]], fv = await frontView(im.iso, { glob: '**/textures/sun/sdo-hmi-composite-*.jpg', file: CTL_SHIFT }, 'ctl', null), m = await CMP(fv.o, im.iso, join(SRC, im.f), { ...im, ld0: 1 }); await fv.o.ctx.close()
    check(`CONTROL R3-5b a longitude-shifted map (40 degrees) FAILS the front-view detector: mean absolute difference ${f2(m.mad)}, correlation ${f2(m.ncc)}, sunspot recall ${f2((m.recall ?? 0) * 100)}%`, !(m.mad <= 0.025 && m.ncc >= 0.5 && (m.spots === 0 || m.recall >= 0.6)))
  } else check('CONTROL R3-5b needs --ctl-shift', false)
  // ---------- R3-4: the surface turns with the sphere as the camera orbits ----------
  async function orbit(url, label) {
    const o = await open(url, '2026-11-17T11:10:38Z', 1280, 720, 1); await o.page.evaluate(PAGE_FNS)
    const r = await o.page.evaluate(async () => {
      const SM = window.SM, E = SM.earthDir(), rot = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)]
      const grabFlat = async (dir) => { const cam = await SM.view(dir, [0, 1, 0], 0.9); return { cam, g: SM.grab() } }
      const find = (g, cam) => { // the biggest dark blob on the disc (mu above 0.4): its centroid in px
        const { w, h, px } = g, R = 0.9 * (h / 2), cx = w / 2, cy = h / 2, seen = new Uint8Array(w * h); let best = null
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, rr = Math.hypot(x - cx, y - cy) / R; if (seen[i] || rr > 0.9 || px[i] > 0.42) continue; let a = 0, sx = 0, sy = 0; const st = [i]; seen[i] = 1; while (st.length) { const j = st.pop(), jx = j % w, jy = (j - jx) / w; a++; sx += jx; sy += jy; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = jx + dx, Y = jy + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = Y * w + X; if (!seen[k] && px[k] <= 0.42 && Math.hypot(X - cx, Y - cy) / R < 0.9) { seen[k] = 1; st.push(k) } } } if (a >= 20 && (!best || a > best.a)) best = { a, x: sx / a, y: sy / a } }
        return best }
      const A = await grabFlat(E), sa = find(A.g, A.cam); if (!sa) return { error: 'no spot in the first view' }
      const wa = SM.unproject(A.cam, sa.x, sa.y)
      const out = []
      for (const deg of [25, -25, 50, -50]) { if (out.length >= 2) break; const B = await grabFlat(rot(E, (deg * Math.PI) / 180)), pred = SM.project(B.cam, wa), vis = pred && pred.visible && Math.hypot(pred.x - B.g.w / 2, pred.y - B.g.h / 2) < 0.8 * 0.9 * (B.g.h / 2); if (!vis) continue // the spot must still be on the disc, clear of the limb
        // the spot of the second view nearest the predicted position
        let sb = null; if (vis) { const { w, h, px } = B.g; let bd = 1e9; const R = 0.9 * (h / 2); const cand = find(B.g, B.cam); sb = cand; if (cand) bd = Math.hypot(cand.x - pred.x, cand.y - pred.y) }
        const wb = sb ? SM.unproject(B.cam, sb.x, sb.y) : null, ang = wb ? (Math.acos(Math.max(-1, Math.min(1, wa[0] * wb[0] + wa[1] * wb[1] + wa[2] * wb[2]))) * 180) / Math.PI : null
        const screenMove = sb ? Math.hypot(sb.x - sa.x, sb.y - sa.y) / (0.9 * (A.g.h / 2)) : null
        out.push({ deg, predicted: pred && { x: pred.x, y: pred.y, visible: vis }, found: sb && { x: sb.x, y: sb.y, a: sb.a }, spotA: sa, ang, screenMove }) }
      return { out, wa }
    })
    await o.ctx.close(); return r
  }
  const ob = await orbit(URL_CUR, 'cur')
  if (ob.error) check(`R3-4 the surface turns with the sphere: ${ob.error}`, false)
  else for (const x of ob.out) check(`R3-4 orbit ${x.deg} degrees round the Sun: the sunspot seen at (${f2(x.spotA.x)}, ${f2(x.spotA.y)}) moves on screen by ${f2(x.screenMove)} disc radii and its centroid lands ${f2(x.ang)} degrees from where the geometry predicts (limit 2; the move must exceed 0.1 radii)`, x.ang != null && x.ang <= 2 && x.screenMove > 0.1)
  if (URL_A3) { const oc = await orbit(URL_A3, 'a3'); const x = oc.out?.[1]
    check(`CONTROL R3-4 the camera-facing photograph disc of A3 FAILS the rotation detector: the sunspot stays at the same place on screen (moves ${f2(x?.screenMove)} disc radii) so its direction on the sphere is off by ${f2(x?.ang)} degrees`, !oc.error && !(x && x.ang != null && x.ang <= 2 && x.screenMove > 0.1)) } else check('CONTROL R3-4 needs --a3', false)
  await c0.ctx.close()
  // ---------- R3-7: plain renders from three directions at 1280 and 390 ----------
  const pole = POLE
  const rotAbout = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2], cr = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]]; return [0, 1, 2].map((i) => v[i] * c + cr[i] * s + k[i] * d * (1 - c)) }
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const o = await open(URL_CUR, '2026-12-06T12:00:00Z', w, h, 1); await o.page.evaluate(PAGE_FNS)
    const E = await o.page.evaluate(() => window.SM.earthDir()), dirs = { front: E, round90: rotAbout(E, pole, Math.PI / 2), pole: pole }
    const ups = { front: POLE, round90: POLE, pole: [0, 0, 1] }
    for (const [name, d] of Object.entries(dirs)) {
      await o.page.evaluate(([d, up]) => window.SM.view(d, up, 0.9), [d, ups[name]])
      if (shots) { const u = await o.page.evaluate(() => window.SM.png()); writeFileSync(join(shots, `sun-${name}-${w}.png`), Buffer.from(u.split(',')[1], 'base64')) }
    }
    await o.ctx.close()
  }
  check('R3-7 plain renders (no overlays) saved from the front, 90 degrees round and pole-on at 1280 and 390', !!shots)
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 3).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 1))
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
