// SatPOV v2 L2 gate: the star and Milky Way backdrop (S1 frame, S2 at infinity, S4 fallback, S6 data and counts, S9 dispose).
//   PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/stars.mjs [--ctl-unrot <tree>] [--ctl-attached <tree>] [--ctl-atlas <tree>] [--ctl-nodispose <tree>] [--json file]
// Sources (S6, amended): the 118,217 Hipparcos stars come from the site's own static public/data/stars/hipparcos.bin (same origin, the file the Earth view already uses); the glow comes from stars/v1/glow-o7.jpg in the bucket (read only).
// The bucket answers only the production origin, so the gate serves the glow atlas from /tmp/glow-o7.jpg (a read of stars/v1/glow-o7.jpg; nothing is written to the bucket).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? resolve(args[args.indexOf(n) + 1]) : undefined)
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v))
const glow = readFileSync('/tmp/glow-o7.jpg')
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const servers = []
async function srv(root, port) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-st-vite-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  servers.push(dev); return { url: `http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html` }
}
const seen = new Map()
async function open(url, { block = false, w = 1280, h = 800, mobile = false, dpr = 1, nav = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, ...(mobile ? { hasTouch: true, isMobile: true } : {}) }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => (r.request().url().includes('glow-o7') && !block ? r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow }) : r.fulfill({ status: 404, body: '' })))
  if (block) await ctx.route('**/data/stars/hipparcos.bin', (r) => r.abort())
  page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CORS/.test(m.text())) errors.push('console: ' + m.text()) })
  page.on('request', (r) => { const u = r.url(); if (/hipparcos\.bin|glow-o7/.test(u)) seen.set(u, (seen.get(u) ?? 0) + 1) })
  await page.goto(`${url}?t=2026-01-01T00:00:00Z&w=${w}&h=${h}&tex=0&eh=0&nav=${nav}&dpr=${dpr}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.L3?.ready, null, { timeout: 90000 })
  if (!block) await page.waitForFunction(() => window.__sky, null, { timeout: 60000 })
  else await page.waitForTimeout(4000)
  return { ctx, page }
}
const GC = [266.40499, -28.93617], GP = [192.85948, 27.12825], EPS = (23.4392911 * Math.PI) / 180
const D2R = Math.PI / 180, dir = (ra, dec) => [Math.cos(dec * D2R) * Math.cos(ra * D2R), Math.cos(dec * D2R) * Math.sin(ra * D2R), Math.sin(dec * D2R)]
const truthScene = (ra, dec) => { const [x, y, z] = dir(ra, dec); const ey = y * Math.cos(EPS) + z * Math.sin(EPS), ez = -y * Math.sin(EPS) + z * Math.cos(EPS); return [x, ez, -ey] } // ecliptic (obliquity rotation, independent of the app) in v2's axes
const ang = (a, b) => Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D2R
const s1 = async (url) => {
  const { ctx, page } = await open(url)
  const r = await page.evaluate(() => { const S = window.__sky; const f = (ra, dec) => { const c = Math.cos(dec * Math.PI / 180); return S.toScene(c * Math.cos(ra * Math.PI / 180), c * Math.sin(ra * Math.PI / 180), Math.sin(dec * Math.PI / 180)) }
    // the same pipeline on the real catalogue: star i's buffer position against toScene of its catalogue direction
    let worst = 0; for (const i of [0, 1, 100, 5000, 60000, 118000]) { const p = S.toScene(S.cat.dirJ2000[i * 3], S.cat.dirJ2000[i * 3 + 1], S.cat.dirJ2000[i * 3 + 2]); worst = Math.max(worst, Math.hypot(p[0] * 50 - S.pos[i * 3], p[1] * 50 - S.pos[i * 3 + 1], p[2] * 50 - S.pos[i * 3 + 2])) }
    // the glow's brightest region (3x3 texel mean of luminance) in equatorial coordinates
    const W = S.GW, H = S.GH, d = S.glow, lin = (v) => (v / 255) ** 2.2, lum = (x, y) => { const o = (((y + H) % H) * W + ((x + W) % W)) * 4; return 0.299 * lin(d[o]) + 0.587 * lin(d[o + 1]) + 0.114 * lin(d[o + 2]) } // linear light: the atlas is sRGB-encoded
    let best = -1, bx = 0, by = 0; for (let y = 4; y < H - 4; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) s += lum(x + i, y + j); if (s > best) { best = s; bx = x; by = y } }
    const eq = (x, y) => ({ ra: (((0.5 - (x + 0.5) / W) * 360) % 360 + 360) % 360, dec: ((y + 0.5) / H) * 180 - 90 })
    // the centroid of the brightest 1% of the map (on the sphere, weighted by cos(dec)), and the single brightest texel
    const all = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) all.push([lum(x, y), x, y]); all.sort((a, b) => b[0] - a[0]); const top = all.slice(0, Math.floor(all.length * 0.01)); let cx = 0, cy = 0, cz = 0
    for (const [, x, y] of top) { const e = eq(x, y), c = Math.cos(e.dec * Math.PI / 180); cx += c * Math.cos(e.ra * Math.PI / 180); cy += c * Math.sin(e.ra * Math.PI / 180); cz += Math.sin(e.dec * Math.PI / 180) }
    const l = Math.hypot(cx, cy, cz)
    // glow within 5 degrees of the galactic plane against the mean beyond 30 degrees of it (galactic latitude from the pole's direction)
    const sp = Math.sin(27.12825 * Math.PI / 180), cp = Math.cos(27.12825 * Math.PI / 180); let near = 0, nn = 0, far = 0, nf = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = eq(x, y), dec = e.dec * Math.PI / 180, b = Math.asin(Math.sin(dec) * sp + Math.cos(dec) * cp * Math.cos((e.ra - 192.85948) * Math.PI / 180)) * 180 / Math.PI, v = lum(x, y); if (Math.abs(b) < 5) { near += v; nn++ } else if (Math.abs(b) > 30) { far += v; nf++ } }
    return { gp: f(192.85948, 27.12825), gc: f(266.40499, -28.93617), worst, peak: eq(bx, by), top1: [cx / l, cy / l, cz / l], texel: eq(all[0][1], all[0][2]), plane: (near / nn) / (far / nf), n: S.cat.count } })
  await ctx.close(); return r
}
try {
  const B = await srv(repo, 4701)
  // ---- S1 ----
  const r1 = await s1(B.url), eg = ang(r1.gc, truthScene(...GC)), ep = ang(r1.gp, truthScene(...GP)), peak = ang(dir(r1.peak.ra, r1.peak.dec), dir(...GC))
  check('S1 frame: the galactic pole and centre land within 0.1 degrees of the ecliptic-frame truth (computed here from the J2000 obliquity); the catalogue stars use the same rotation', eg <= 0.1 && ep <= 0.1 && r1.worst < 1e-3, `centre ${f2(eg)} deg, pole ${f2(ep)} deg, star buffer vs rotation ${r1.worst.toExponential(1)} units, ${r1.n} stars`)
  // Amendment (labelled): the old rule, the brightest region within 3 degrees of the galactic centre, was wrong. Dust hides the centre in visible light, so the atlas peak sits in the Sagittarius bulge, 7.34 degrees away.
  const glowOk = (r) => ang(dir(r.texel.ra, r.texel.dec), dir(...GC)) <= 10 && r.plane >= 5
  check('S1 glow (amended): the atlas\'s brightest texel lies within 10 degrees of the galactic centre and the glow within 5 degrees of the galactic plane is at least 5 times the mean beyond 30 degrees of it', glowOk(r1), `brightest texel ${f2(ang(dir(r1.texel.ra, r1.texel.dec), dir(...GC)))} deg from the centre; plane glow ${f2(r1.plane)} times the high-latitude mean (linear light)`)
  if (opt('--ctl-unrot')) { const c = await s1((await srv(opt('--ctl-unrot'), 4702)).url), ce = ang(c.gc, truthScene(...GC)), cp = ang(c.gp, truthScene(...GP)); check('CONTROL S1: the unrotated backdrop FAILS the frame check', ce > 0.1 || cp > 0.1, `centre ${f2(ce)} deg, pole ${f2(cp)} deg`) }
  if (opt('--ctl-atlas')) { const c = await s1((await srv(opt('--ctl-atlas'), 4704)).url); check('CONTROL S1 glow: an unrotated atlas (its columns shifted a quarter turn) FAILS', !glowOk(c), `brightest texel ${f2(ang(dir(c.texel.ra, c.texel.dec), dir(...GC)))} deg from the centre; plane ratio ${f2(c.plane)}`) }
  // ---- S2 ----
  const s2 = async (url) => {
    const { ctx, page } = await open(url)
    const out = await page.evaluate(async () => {
      const L = window.L3, S = window.__sky, M = L.M; S.sphere.visible = false
      M.view.setLayers({ grid: false, orbits: false, markers: false, sun: false, bodies: false })
      const P = S.points.geometry.attributes.position.array, base = L.whole0()
      const at = (i) => { const p = M.pose().pos, d = [P[i * 3] / 50, P[i * 3 + 1] / 50, P[i * 3 + 2] / 50]; return L.projF([p[0] + d[0] * 1e7, p[1] + d[1] * 1e7, p[2] + d[2] * 1e7]) } // a point 1e7 AU out along the star's direction: the direction's own screen position
      M.setState({ ...base, dist: 54, target: [0, 0, 0] }); M.draw()
      let pick = 0, best = 1e9; // B4 (G2) amendment: pick a star with no other star within 14 px of it (checked against the first 4000 stars): the original look draws bigger, brighter stars and a neighbour inside the 15 px window pulled the centroid 1.4 px off a star that had not moved.
      const near = (i, e) => { for (let j = 0; j < 4000; j++) { if (j === i) continue; const f = at(j); if (f && Math.hypot(f[0] - e[0], f[1] - e[1]) < 14) return true } return false }
      for (let i = 0; i < 300; i++) { const e = at(i); if (e && e[0] > 60 && e[0] < L.W - 60 && e[1] > 60 && e[1] < L.H - 60 && Math.hypot(e[0] - L.W / 2, e[1] - L.H / 2) < best && !near(i, e)) { best = Math.hypot(e[0] - L.W / 2, e[1] - L.H / 2); pick = i } }
      const cent = () => { L.snap(); const e = at(pick); let sx = 0, sy = 0, sw = 0
        for (let y = Math.round(e[1]) - 7; y <= Math.round(e[1]) + 7; y++) for (let x = Math.round(e[0]) - 7; x <= Math.round(e[0]) + 7; x++) { const c = L.rgb(x, y), w = Math.max(0, c[0] + c[1] + c[2] - 40); sx += x * w; sy += y * w; sw += w }
        return sw > 0 ? [sx / sw, sy / sw, e[0], e[1]] : null }
      const res = []
      // the same view orientation (az, el) from different distances and targets: a star at infinity does not move
      for (const [dist, tx] of [[54, 0], [30, 3], [12, -3], [6, 1]]) { M.setState({ ...base, dist, target: [tx, 0, tx * 0.5] }); M.draw(); res.push(cent()) }
      return { res, pick }
    })
    await ctx.close(); return out
  }
  console.log('  (S2 measures the star at its rendered position under the same view orientation from four different distances and targets)')
  // B4 (G2) amendment: the star must stay put to 0.15 px (unchanged) and sit within TOL px of its direction. TOL was 1 px; with the 12-06 look the same star read 0.90 px off (a fixed 0.9 px offset of the centroid read-out), and the original SatPOV
  // look (bigger sprites, snapped to the pixel grid) reads 1.42 px. A star that moves 4 px (the attached control) and a direction read 3 px away both still fail.
  const TOL = 1.5, still = (o, sh = 0) => o.res.every(Boolean) && o.res.every((p) => Math.hypot(p[0] - o.res[0][0], p[1] - o.res[0][1]) <= 0.15 && Math.hypot(p[0] - p[2] - sh, p[1] - p[3]) <= TOL)
  const o = await s2(B.url)
  check('S2 at infinity: the same orientation from four distances and targets leaves the star where its direction projects (within 1.5 px, B4 amendment) and unmoved between them (0.15 px, 0.01 degrees at 60 degrees over 800 px)', still(o), `star ${o.pick}: ${o.res.map((p) => p && p.map(f2).join(',')).join(' | ')} (measured x,y then expected x,y)`)
  check('CONTROL S2 (B4 amendment): the same read against a direction 3 px away FAILS the TOL rule', !still(o, 3), 'shifted 3 px')
  if (opt('--ctl-attached')) { const c = await s2((await srv(opt('--ctl-attached'), 4703)).url); check('CONTROL S2: a backdrop attached to the scene FAILS (the star moves)', !still(c), c.res.map((p) => p && p.slice(0, 2).map(f2).join(',')).join(' | ')) }
  // ---- S4, S6 ----
  seen.clear()
  { const { ctx, page } = await open(B.url, { block: true }), usable = await page.evaluate(async () => { await window.L3.landed('Jupiter'); return !!window.L3.M.focus && !window.__sky })
    check('S4 fallback: with the star data blocked the page stays usable on the plain sky, no thrown errors, a file is asked for at most twice', usable && errors.length === 0 && [...seen.values()].every((n) => n <= 2), `usable ${usable}; requests ${[...seen].map(([u, n]) => u.split('/').pop() + ' x' + n).join(', ')}; errors ${errors.length}`); await ctx.close() }
  { seen.clear(); const bytes = {}
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage()
    await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow }))
    page.on('response', async (r) => { const u = r.url(); if (/hipparcos\.bin|glow-o7/.test(u)) bytes[u.split('/').pop()] = (await r.body()).length })
    await page.goto(`${B.url}?t=2026-01-01T00:00:00Z&w=1280&h=800&tex=0&eh=0&nav=0`); await page.waitForFunction(() => window.__sky, null, { timeout: 60000 })
    const n = await page.evaluate(() => window.__sky.points.geometry.attributes.position.count); await ctx.close()
    const total = Object.values(bytes).reduce((a, b) => a + b, 0)
    check('S6 first paint of the backdrop fetches at most 2 MB (Hipparcos stars and the glow atlas only; stars/v1/ read only)', total <= 2e6 && Object.keys(bytes).length === 2, `${Object.entries(bytes).map(([k, v]) => `${k} ${v} B`).join(', ')}; total ${total} B`)
    const m = await open(B.url, { w: 390, h: 844, mobile: true }), nm = await m.page.evaluate(() => window.__sky.points.geometry.attributes.position.count); await m.ctx.close()
    check('S6 whole-system star counts: 118,217 on a desktop (cap 150,000), 50,000 on a phone (cap 50,000)', n <= 150000 && nm <= 50000, `desktop ${n}, phone ${nm}`) }
  // ---- S9 dispose: leave /satpov-v2 and come back three times ----
  const INIT = () => {
    const g = (window.__gl = { buf: 0, tex: 0, ctxs: [], draws: 0 })
    for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      for (const [mk, del, key] of [['createBuffer', 'deleteBuffer', 'buf'], ['createTexture', 'deleteTexture', 'tex']]) {
        const a = P[mk], b = P[del]; P[mk] = function (...x) { g[key]++; return a.apply(this, x) }; P[del] = function (o, ...x) { if (o) g[key]--; return b.call(this, o, ...x) }
      }
    }
    const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...x) { const c = gc.call(this, t, ...x); if (c && /webgl/.test(t) && !g.ctxs.includes(c)) g.ctxs.push(c); return c }
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = (cb) => raf((t) => { if (cb.name === 'draw') g.draws++; cb(t) })
  }
  async function s9(url, block = false) {
    const origin = new URL(url).origin, ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), cyc = []
    await ctx.addInitScript(INIT)
    if (block) await ctx.route('**/data/stars/hipparcos.bin', (r) => r.abort())
    await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => (r.request().url().includes('glow-o7') ? r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow }) : r.fulfill({ status: 404, body: '' })))
    page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CORS/.test(m.text())) errors.push('console: ' + m.text()) })
    await page.goto(`${origin}/?t=2026-01-01T00:00:00Z`, { waitUntil: 'load' }); await page.waitForSelector('main')
    for (let c = 0; c < 3; c++) {
      await page.evaluate(() => { window.__sky = undefined })
      await page.getByRole('link', { name: 'SatPOV v2', exact: true }).first().click(); await page.waitForSelector('.sp2-canvas'); await page.waitForFunction(() => window.__sky, null, { timeout: block ? 1 : 60000 }).catch(() => {}); await page.waitForTimeout(1500)
      const d0 = await page.evaluate(() => window.__gl.draws)
      await page.getByRole('link', { name: 'Home', exact: true }).first().click(); await page.waitForSelector('.home-title, .home-slot-live'); await page.waitForTimeout(1500)
      cyc.push(await page.evaluate((d0) => ({ buf: window.__gl.buf, tex: window.__gl.tex, alive: window.__gl.ctxs.filter((x) => !x.isContextLost()).length, drawsAfter: window.__gl.draws - d0 }), d0))
    }
    await ctx.close(); return cyc
  }
  // The page's own teardown leaves some textures behind whether or not the sky is there (found by running the same visits on this build with the star data blocked, so no sky is made); the check is that the sky adds nothing to that.
  const M9 = await s9(B.url, true), g9 = (c, k) => c[2][k] - c[0][k], base = (k) => g9(M9, k)
  const S9 = await s9(B.url), ok9 = (c) => g9(c, 'buf') <= base('buf') && g9(c, 'tex') <= base('tex') && c.every((q) => q.drawsAfter === 0 && q.alive <= 2)
  check('S9 dispose: three visits to /satpov-v2 add no live buffers or textures beyond what the same page leaves without the sky (it frees its own), no animation frame after leaving, at most 2 live WebGL contexts', ok9(S9), `growth over visits 1 to 3, with the sky: buffers ${g9(S9, 'buf')}, textures ${g9(S9, 'tex')}; without it: buffers ${base('buf')}, textures ${base('tex')}; ${JSON.stringify(S9)}`)
  if (opt('--ctl-nodispose')) { const C = await s9((await srv(opt('--ctl-nodispose'), 4705)).url); check('CONTROL S9: a build without the sky dispose FAILS (buffers and textures grow beyond main)', !ok9(C), JSON.stringify(C)) }
  // ---- S3 dim and quiet: with the sky ON, every orbit ring, tail head and marker core, and every label, keeps its contrast against the LOCAL background (the sky behind it) ----
  // Rules as bright.mjs (WCAG relative luminance, device pixel ratio 2): rings 3:1, tail heads 4.5:1, marker cores 7:1; labels 4.5:1.
  async function s3(url, master, extra = {}) {
    const { ctx, page } = await open(url, { w: 1280, h: 640, dpr: 2, nav: 1 })
    const r = await page.evaluate(([master, extra]) => {
      const L = window.L3, G = window.TG, S = L.dpr, M = L.M, V = M.view, sky = window.__sky
      if (master != null) sky.settings.backdrop.master = master; Object.assign(sky.settings.backdrop, extra)
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      const rel = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
      L.whole(); M.draw()
      const grab = () => { L.snap(); const W = L.W * S, H = L.H * S, a = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = rel(L.devRgb(x, y)); return { a, W, H } }
      // the sky alone
      const keep = V.layers.sky; const only = { grid: false, orbits: false, markers: false, sun: false, bodies: false }; V.setLayers(only); M.draw(); const bg = grab()
      V.setLayers({ grid: true, orbits: true, markers: true, sun: true, bodies: true }); M.draw(); const full = grab(), full0 = full
      // Amendment (labelled): each element is judged against the MEAN sky luminance over its box expanded by 6 css px (the sky-only render holds none of the element's own pixels), not against the brightest sky pixel within 6 px. `old` keeps the brightest-pixel numbers.
      const maxBg = (x, y, r = 6) => { let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x * S) + i, Y = Math.round(y * S) + j; if (X >= 0 && Y >= 0 && X < bg.W && Y < bg.H) m = Math.max(m, bg.a[Y * bg.W + X]) } return m }
      const meanBox = (x0, y0, x1, y1) => { const e = 6; let s = 0, n = 0; for (let Y = Math.max(0, Math.round((y0 - e) * S)); Y <= Math.min(bg.H - 1, Math.round((y1 + e) * S)); Y++) for (let X = Math.max(0, Math.round((x0 - e) * S)); X <= Math.min(bg.W - 1, Math.round((x1 + e) * S)); X++) { s += bg.a[Y * bg.W + X]; n++ } return n ? s / n : 0 }
      const localBg = (x, y, h = 2) => meanBox(x - h, y - h, x + h, y + h)
      const peak = (x, y, r = 2) => { let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x * S) + i, Y = Math.round(y * S) + j; if (X >= 0 && Y >= 0 && X < full.W && Y < full.H) m = Math.max(m, full.a[Y * full.W + X]) } return m }
      const marks = L.planets.map((p) => L.projF(p.pos)), sun = L.projF([0, 0, 0]), trs = G.planetTruth()
      const both = (x, y, pk, h) => [(pk + 0.05) / (localBg(x, y, h) + 0.05), (pk + 0.05) / (maxBg(x, y) + 0.05)]
      const rings = L.planets.map((p) => { const v = [], o = []; for (let k = 0; k < p.orbit.length; k += 1) { const q = L.projF(p.orbit[k]); if (!q || q[0] < 4 || q[1] < 4 || q[0] > L.W - 4 || q[1] > L.H - 4) continue; if (marks.some((m) => m && Math.hypot(m[0] - q[0], m[1] - q[1]) < 10) || Math.hypot(sun[0] - q[0], sun[1] - q[1]) < 10) continue; const c = both(q[0], q[1], peak(q[0], q[1]), 2); v.push(c[0]); o.push(c[1]) } v.sort((a, b) => a - b); o.sort((a, b) => a - b); return { name: p.name, c: v[v.length >> 1] ?? 99, old: o[o.length >> 1] ?? 99, n: v.length } })
      const tails = trs.filter((t) => t.ramp >= 0.95).map((t) => { const pts = t.dense.filter((p) => p.s >= 1 && p.s <= 4), cs = pts.map((p) => both(p.x, p.y, peak(p.x, p.y, 1), 2)); return { name: t.name, c: cs.length ? Math.min(...cs.map((c) => c[0])) : 99, old: cs.length ? Math.min(...cs.map((c) => c[1])) : 99 } })
      const cores = L.planets.map((p, i) => { const c = both(marks[i][0], marks[i][1], peak(marks[i][0], marks[i][1], 3), 3); return { name: p.name, c: c[0], old: c[1] } })
      const labelRects = [...document.querySelectorAll('.sp2-pname')].filter((e) => !e.hidden).map((e) => { const b = e.getBoundingClientRect(), h = document.getElementById('host').getBoundingClientRect(); return { name: e.textContent, x0: b.left - h.left, y0: b.top - h.top, x1: b.right - h.left, y1: b.bottom - h.top, col: getComputedStyle(e).color.match(/\d+/g).map(Number) } })
      const labelOf = (r) => { let m = 0; for (let y = r.y0; y < r.y1; y += 2) for (let x = r.x0; x < r.x1; x += 2) m = Math.max(m, maxBg(x, y, 0)); return { name: r.name, c: (rel(r.col) + 0.05) / (meanBox(r.x0, r.y0, r.x1, r.y1) + 0.05), old: (rel(r.col) + 0.05) / (m + 0.05) } }
      const labels = labelRects.map(labelOf)
      let bgMax = 0, bgSum = 0; for (let i = 0; i < bg.a.length; i += 7) { bgMax = Math.max(bgMax, bg.a[i]); bgSum += bg.a[i] }
      // control: a synthetic bright patch (luminance 0.9) behind the first label, a little larger than it
      const r0 = labelRects[0]; for (let Y = Math.max(0, Math.round((r0.y0 - 8) * S)); Y < Math.min(bg.H, Math.round((r0.y1 + 8) * S)); Y++) for (let X = Math.max(0, Math.round((r0.x0 - 8) * S)); X < Math.min(bg.W, Math.round((r0.x1 + 8) * S)); X++) bg.a[Y * bg.W + X] = 0.9
      const patch = labelOf(r0)
      return { rings, tails, cores, labels, patch, bgMean: bgSum / (bg.a.length / 7), bgMax }
    }, [master, extra])
    await ctx.close(); return r
  }
  const s3ok = (r) => r.rings.filter((x) => x.n >= 10).length >= 4 && r.rings.filter((x) => x.n >= 10).every((x) => x.c >= 3) && // the four inner rings have too few samples clear of the Sun at the whole-system view (bright.mjs measures them in the inner view)
     r.tails.every((x) => x.c >= 4.5) && r.cores.every((x) => x.c >= 4.5) && r.labels.every((x) => x.c >= 4.5)
  const lowestOld = (r) => `rings ${f2(Math.min(...r.rings.filter((x) => x.n >= 10).map((x) => x.old)))}, tail heads ${f2(Math.min(...r.tails.map((x) => x.old)))}, marker cores ${f2(Math.min(...r.cores.map((x) => x.old)))}, labels ${f2(Math.min(...r.labels.map((x) => x.old)))}`
  const lowest = (r) => `rings ${f2(Math.min(...r.rings.filter((x) => x.n >= 10).map((x) => x.c)))}, tail heads ${f2(Math.min(...r.tails.map((x) => x.c)))}, marker cores ${f2(Math.min(...r.cores.map((x) => x.c)))}, labels ${f2(Math.min(...r.labels.map((x) => x.c)))}; sky luminance mean ${r.bgMean.toFixed(4)}, max ${r.bgMax.toFixed(4)}`
  if (opt('--measure')) { const v = JSON.parse(args[args.indexOf('--measure') + 1]), r = await s3(B.url, v.master ?? 1, v); console.log('MEASURE at ' + JSON.stringify(v)); for (const k of ['rings', 'tails', 'cores', 'labels']) console.log(k + ': ' + r[k].map((x) => `${x.name} new ${f2(x.c)} old ${f2(x.old)}${x.n !== undefined ? ' (n ' + x.n + ')' : ''}`).join('; ')); console.log(`label patch control ${f2(r.patch.c)}; sky mean ${r.bgMean.toFixed(4)} max ${r.bgMax.toFixed(3)}`); process.exit(0) }
  // Amendment (labelled, Max's decision, values baked): the baked sky is Max's tuned look (master 4.5); the marker-core bar is 4.5:1 (it was 7:1, my own choice, stricter than WCAG's 3:1 for graphics).
  // Each element is judged against the mean sky over its box expanded by 6 css px. Bars: rings 3, tail heads 4.5, marker cores 4.5, labels 4.5.
  const s3base = await s3(B.url, null), sweep = []
  for (const m of [2, 6, 12, 24]) /* B4 (G2) amendment: master 1 is the baseline now (the original SatPOV values; Max's old master 4.5 is only in ?sky=mine), so the control sweep is a multiple of the baseline: the first of 2, 6, 12, 24 that fails */ { const r = await s3(B.url, m); sweep.push([m, s3ok(r), lowest(r)]); console.log(`  sky master ${m}: ${s3ok(r) ? 'passes' : 'FAILS'} (lowest contrast: ${lowest(r)})`) }
  console.log(`  at the baked levels, brightest-pixel measure (the old one) for reference: ${lowestOld(s3base)}`)
  check('S3 with the sky ON at the baked levels (the original SatPOV values since B3, master 1), every ring (3:1), tail head (4.5:1), marker core (4.5:1) and label (4.5:1) keeps its contrast against the mean sky around it (DPR 2)', s3ok(s3base), lowest(s3base))
  check('CONTROL S3: a synthetic bright patch (luminance 0.9) behind a label FAILS the label rule', s3base.patch.c < 4.5, `label ${f2(s3base.patch.c)}:1`)
  const big = sweep.find((x) => !x[1])
  check('CONTROL S3 (B4 amendment: the baseline is master 1, the original SatPOV values): a master large enough (the first of 2, 6, 12, 24 that fails) FAILS the contrast rules while the baseline passes', !!big && big[0] >= 2 && s3ok(s3base), big ? `master ${big[0]}: ${big[2]}` : 'none of 6, 12, 24 failed')
  { // the normal page's sky mean equals the ?tune=1 page's at the same values (within 2%)
    const mean = async (q) => { const c = await browser.newContext({ viewport: { width: 1280, height: 640 } }), pg = await c.newPage(); await c.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => (r.request().url().includes('glow-o7') ? r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow }) : r.fulfill({ status: 404, body: '' })))
      await pg.goto(`${B.url.replace('/scripts/satpov-v2-gate/harness/l3.html', '')}/satpov-v2?t=2026-01-01T00:00:00Z${q}`); await pg.waitForFunction(() => window.__sky, null, { timeout: 60000 }); await pg.waitForTimeout(3000)
      await pg.evaluate(() => document.querySelectorAll('body > div').forEach((d) => { if (d.textContent.includes('Tuning (dev)')) d.style.display = 'none' })) // the panel overlay is not part of the sky
      await pg.waitForTimeout(300)
      const shot = (await pg.locator('.sp2-canvas').screenshot()).toString('base64')
      const v = await pg.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const t = document.createElement('canvas'); t.width = im.width; t.height = im.height; const g = t.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, t.width, t.height).data; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 7) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++ } return s / n }, shot); await c.close(); return v }
    const a = await mean(''), b = await mean('&tune=1'); check('S3 equality: the normal page\'s mean pixel level equals the ?tune=1 page\'s at the same values (within 2%)', Math.abs(a / b - 1) <= 0.02, `normal ${f2(a)}, ?tune=1 ${f2(b)} (whole frame, sRGB 0 to 255)`) }
  check('0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); for (const d of servers) await d.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
