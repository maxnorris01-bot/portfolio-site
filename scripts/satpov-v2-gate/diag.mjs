// SatPOV v2 Moons A amendment 2, part 3 (diagnostic only, no gate): luminance of the orbit lines, the markers and the whole frame at the whole-system view.
//   PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/diag.mjs <label>=<tree> [<label>=<tree> ...]
// Orbit-line pixels are the pixels that change when the orbit layer is switched off; marker pixels those that change when the markers are; luminance is Rec. 709 on the canvas values (0 to 255).
import { createRequire } from 'node:module'
import { mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let port = 4521
for (const arg of process.argv.slice(2)) {
  const [label, tree] = arg.split('='), root = resolve(tree), p = port++
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-dg-vite-${p}`), server: { port: p, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  const ctx = await browser.newContext({ viewport: { width: 1222, height: 565 } }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  await page.goto(`http://127.0.0.1:${p}/scripts/satpov-v2-gate/harness/l3.html?t=2026-01-01T00:00:00Z&w=1222&h=565&tex=0&eh=0&nav=0`); await page.waitForFunction(() => window.L3?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500)
  const r = await page.evaluate(() => {
    const L = window.L3, v = L.M.view, W = L.W, H = L.H
    const shot = (layers) => { v.setLayers({ grid: true, orbits: true, markers: true, sun: true, bodies: true, ...layers }); L.whole(); L.snap(); const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = L.rgb(x, y); o[y * W + x] = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] } return o }
    const full = shot({}), noOrb = shot({ orbits: false }), noMark = shot({ markers: false })
    const stat = (xs) => { xs = [...xs].sort((a, b) => a - b); return { n: xs.length, mean: xs.reduce((a, b) => a + b, 0) / (xs.length || 1), p95: xs[Math.floor(0.95 * (xs.length - 1))] ?? 0 } }
    const orb = [], mk = []
    for (let i = 0; i < full.length; i++) { if (full[i] - noOrb[i] > 0.5) orb.push(full[i]); if (full[i] - noMark[i] > 0.5) mk.push(full[i]) }
    return { frame: stat(full), orbitLines: stat(orb), markers: stat(mk) }
  })
  console.log(`${label.padEnd(22)} frame mean ${r.frame.mean.toFixed(3)} p95 ${r.frame.p95.toFixed(1)} | orbit-line pixels (${r.orbitLines.n}) mean ${r.orbitLines.mean.toFixed(1)} p95 ${r.orbitLines.p95.toFixed(1)} | marker pixels (${r.markers.n}) mean ${r.markers.mean.toFixed(1)} p95 ${r.markers.p95.toFixed(1)}`)
  await ctx.close(); await dev.close()
}
await browser.close()
