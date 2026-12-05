// SatPOV v2 PR 4d gate (docs/satpov-v2-pr4d-rules.md): Z1 landing size and, with --z2, the zoom-in limit, orbit at the minimum and the
// zoom-out limit. On a flag-on preview build served on 127.0.0.1:4463 (bucket answered from PR 4's fixture; Earth is not visited).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/landing.mjs --dist <flag-on build> [--tag name] [--z2] [--json file] [--shots dir]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as A from 'astronomy-engine'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), tag = opt('--tag') ?? 'run', shots = opt('--shots')
// PR 4d amendment 1: the disc by its silhouette (default); --centre-line runs the original method (the control)
const centreLine = args.includes('--centre-line')
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z'
// Moons A (amends PR 4d for Jupiter, and for Earth, which this gate does not visit): Jupiter lands far enough back for Callisto's whole orbit to fit with a 10%
// margin, so its disc is small: expected disc height = tan(asin(1 / d)) / tan(30 deg) with d = a * sqrt(1 + (1.1 / (min(1, w / h) * tan 30 deg))^2), a = Callisto's
// farthest distance over one period in Jupiter radii (astronomy-engine, here). Every other body keeps the 50% rule.
const CALLISTO_A = (() => { let m = 0; for (let k = 0; k < 720; k++) { const v = A.JupiterMoons(new Date(Date.parse('2026-01-01T00:00:00Z') + (k / 720) * 16.689018 * 86400000)).callisto; m = Math.max(m, Math.hypot(v.x, v.y, v.z)) } return (m * 149597870.7) / 71492 })()
const jupiterFill = (w, h) => { const t = Math.tan(Math.PI / 6), d = CALLISTO_A * Math.sqrt(1 + (1.1 / (Math.min(1, w / h) * t)) ** 2); return Math.tan(Math.asin(1 / d)) / t }
const BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Moon']
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const rows = [], z2 = [], errors = []
// The disc's run along the canvas's centre column (non-background, contiguous through the centre pixel), from a screenshot.
async function disc(page) {
  await page.evaluate(() => scrollTo(0, 0))
  await page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const png = (await page.locator('.sp2-canvas').screenshot()).toString('base64')
  return page.evaluate(async ([b64, centreLine]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data, x = Math.floor(c.width / 2), lit = (y) => { const o = (y * c.width + x) * 4; return Math.abs(d[o] - 5) > 8 || Math.abs(d[o + 1] - 7) > 8 || Math.abs(d[o + 2] - 13) > 8 }
    const cy = Math.floor(c.height / 2)
    if (centreLine) { if (!lit(cy)) return { run: 0, w: c.width, h: c.height }; let a = cy, b = cy; while (a > 0 && lit(a - 1)) a--; while (b < c.height - 1 && lit(b + 1)) b++; return { run: b - a + 1, w: c.width, h: c.height } }
    // PR 4d amendment 1 (silhouette): 61 rays within 30 degrees of straight up and down from the centre, each ending at 3 background
    // pixels in a row; the end points fitted with a circle (Kasa, up to 5 rejections of points more than 1.5 px off).
    const litAt = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= c.width || yi >= c.height) return false; const o = (yi * c.width + xi) * 4; return Math.abs(d[o] - 5) > 8 || Math.abs(d[o + 1] - 7) > 8 || Math.abs(d[o + 2] - 13) > 8 }
    const cx0 = c.width / 2, cy0 = c.height / 2, pts = []
    for (const sgn of [-1, 1]) for (let k = -30; k <= 30; k++) {
      const a = (k * Math.PI) / 180, dx = Math.sin(a), dy = sgn * Math.cos(a); let r = 0, gap = 0, last = 0
      while (r < Math.hypot(c.width, c.height)) { r += 0.5; if (litAt(cx0 + dx * r, cy0 + dy * r)) { gap = 0; last = r } else if (++gap >= 6) break }
      if (last > 0) pts.push([cx0 + dx * last, cy0 + dy * last])
    }
    const kasa = (P) => { const n = P.length; if (n < 10) return null; let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0; for (const [x, y] of P) { const z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z } const M = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]; for (let i = 0; i < 3; i++) { let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let k = i; k < 4; k++) M[r][k] -= f * M[i][k] } } const A = M[0][3] / M[0][0], B = M[1][3] / M[1][1], C = M[2][3] / M[2][2], X = A / 2, Y = B / 2; return { X, Y, R: Math.sqrt(C + X * X + Y * Y) } }
    let keep = pts, fit = null
    for (let it = 0; it < 6; it++) { fit = kasa(keep); if (!fit) break; const nx = keep.filter(([x, y]) => Math.abs(Math.hypot(x - fit.X, y - fit.Y) - fit.R) <= 1.5); if (nx.length === keep.length || nx.length < 10) break; keep = nx }
    return { run: fit ? Math.round(2 * fit.R) : 0, w: c.width, h: c.height, points: keep.length }
  }, [png, centreLine])
}
const settled = (page) => page.evaluate(() => performance.now()).then((t0) => page.waitForFunction((t) => performance.now() > t + 4800, t0, { timeout: 15000 }))
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  for (const [vw, vh] of [[1280, 800], [390, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true }), page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
    await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
    await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
    for (const b of BODIES) {
      await page.selectOption('.sp2-focus', b); await settled(page)
      const m = await disc(page), fh = m.run / m.h, fw = m.run / m.w
      // Z1: 50% of the height (+/-2%) unless 80% of the width is stricter, then 80% of the width (+/-2%); never wider than 80%.
      const widthRules = 0.8 * m.w < 0.5 * m.h
      const ok = b === 'Jupiter' ? (fh - jupiterFill(m.w, m.h) >= -0.005 && fh - jupiterFill(m.w, m.h) <= 0.005 + 6 / m.h) : widthRules ? Math.abs(fw - 0.8) <= 0.02 : Math.abs(fh - 0.5) <= 0.02 && fw <= 0.8 + 1e-9
      rows.push({ size: vw, body: b, view: `${m.w}x${m.h}`, run: m.run, fillH: +(fh * 100).toFixed(1), fillW: +(fw * 100).toFixed(1), rule: b === 'Jupiter' ? `Callisto orbit fits (expect ${(100 * jupiterFill(m.w, m.h)).toFixed(1)}%, plus up to 6 px of marker glow in the centre column: the disc is 17 to 22 px; M4 in moons.mjs measures the fit exactly)` : widthRules ? 'width 80%' : 'height 50%', pass: ok })
      if (shots && vw === 1280 && ['Jupiter', 'Saturn'].includes(b)) { mkdirSync(shots, { recursive: true }); await page.locator('.sp2-canvas').screenshot({ path: join(shots, `${tag}-${b.toLowerCase()}-1280.png`), scale: 'css' }) }
      if (args.includes('--z2') && ['Mercury', 'Jupiter', 'Moon'].includes(b)) {
        const box = await page.locator('.sp2-canvas').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2
        await page.mouse.move(cx, cy); for (let i = 0; i < 400; i++) await page.mouse.wheel(0, -500)
        const wheel = await disc(page)
        const cdp = await ctx.newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
        await touch('touchStart', [[cx - 20, cy], [cx + 20, cy]]); for (let k = 1; k <= 10; k++) await touch('touchMove', [[cx - 20 - 20 * k, cy], [cx + 20 + 20 * k, cy]]); await touch('touchEnd', [])
        const pinch = await disc(page)
        const before = (await page.locator('.sp2-canvas').screenshot()).toString('base64')
        await page.mouse.move(cx - 100, cy); await page.mouse.down(); await page.mouse.move(cx + 100, cy, { steps: 8 }); await page.mouse.up()
        const orbit = (await page.locator('.sp2-canvas').screenshot()).toString('base64') !== before
        await page.mouse.move(cx, cy); for (let i = 0; i < 400; i++) await page.mouse.wheel(0, 500)
        const out = await disc(page)
        const lim = (x) => x.run / x.h <= 1 + 1e-9 && x.run / x.w <= 0.8 + 0.01
        z2.push({ size: vw, body: b, wheelH: +(wheel.run / wheel.h * 100).toFixed(1), wheelW: +(wheel.run / wheel.w * 100).toFixed(1), pinchH: +(pinch.run / pinch.h * 100).toFixed(1), pinchW: +(pinch.run / pinch.w * 100).toFixed(1), orbit, outRun: out.run, pass: lim(wheel) && lim(pinch) && orbit && out.run <= 2 })
        await page.click('.sp2-back'); await settled(page)
      }
    }
    await ctx.close()
  }
} finally { await browser.close(); srv.kill() }
const bad = rows.filter((r) => !r.pass)
console.log(`Z1 landing (${tag}): ${rows.length - bad.length} of ${rows.length} pass; errors ${errors.length}`)
for (const r of rows) console.log(`  ${String(r.size).padEnd(5)} ${r.body.padEnd(8)} view ${r.view.padEnd(9)} disc ${String(r.run).padStart(4)} px = ${String(r.fillH).padStart(5)}% of height, ${String(r.fillW).padStart(5)}% of width (${r.rule})${r.pass ? '' : '  FAIL'}`)
for (const z of z2) console.log(`Z2 ${z.size} ${z.body}: wheel in ${z.wheelH}% h / ${z.wheelW}% w; pinch ${z.pinchH}% h / ${z.pinchW}% w; orbit at the minimum ${z.orbit}; zoomed out disc ${z.outRun} px${z.pass ? '' : '  FAIL'}`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ rows, z2, errors }, null, 2))
process.exit(bad.length || z2.some((z) => !z.pass) || errors.length ? 1 : 0)
