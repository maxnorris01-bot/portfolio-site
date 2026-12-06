// Amendment 6, part 1: the baked defaults must render the same as the previous build with Max's panel values applied.
//   PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/verify-bake.mjs <tree before baking>   (the current tree is the baked one)
import { createRequire } from 'node:module'
import { mkdirSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const here = dirname(fileURLToPath(import.meta.url)), repo = join(here, '..', '..')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const MAX = {"inner":{"thick":1.2,"bright":1},"outer":{"thick":2,"bright":1.3},"markerInner":1.3,"markerOuter":1,"sunSize":2.45,"sunBright":1,"tail":{"Jupiter":{"size":1.2,"bright":1.1},"Saturn":{"size":1.3,"bright":1.05},"Uranus":{"size":1.1,"bright":1.45},"Neptune":{"size":1.7,"bright":1.35}},"tailWidth":1,"tailLength":2,"chip":{"scale":1.15,"font":15,"align":"center"}}
async function shots(root, port, apply) {
  for (const f of ['l3.html', 'l3-harness.js']) { const d = join(root, 'scripts/satpov-v2-gate/harness', f), src = join(here, 'harness', f); if (resolve(src) === resolve(d)) continue; mkdirSync(dirname(d), { recursive: true }); copyFileSync(src, d) }
  const dev = await createServer({ root, cacheDir: join(tmpdir(), `sp2-vb-${port}`), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 }), page = await ctx.newPage()
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' }))
  await page.goto(`http://127.0.0.1:${port}/scripts/satpov-v2-gate/harness/l3.html?t=2026-01-01T00:00:00Z&w=1280&h=640&tex=0&eh=0&nav=0&dpr=2`); await page.waitForFunction(() => window.L3?.ready, null, { timeout: 90000 }); await page.waitForTimeout(500)
  if (apply) await page.evaluate(async (m) => { const { settings } = await import('/src/satpov2/settings.ts'); const as = (d, s) => { for (const k of Object.keys(s)) { if (s[k] && typeof s[k] === 'object') as(d[k], s[k]); else d[k] = s[k] } }; as(settings, m) }, MAX)
  const grab = () => page.evaluate(() => { const c = document.querySelector('.sp2-canvas'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, t.width, t.height).data; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s) })
  const out = {}
  await page.evaluate(() => window.L3.whole()); out.whole = await grab()
  await page.evaluate(async () => window.L3.showMoons('Jupiter')); await page.evaluate(() => window.L3.M.draw()); await page.waitForTimeout(300); out.jupiter = await grab()
  await ctx.close(); await dev.close(); return out
}
const before = await shots(resolve(process.argv[2]), 4551, true), after = await shots(repo, 4552, false)
for (const k of ['whole', 'jupiter']) {
  const a = Buffer.from(before[k], 'base64'), b = Buffer.from(after[k], 'base64'); let max = 0, n = 0, big = 0
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) { n++; max = Math.max(max, d); if (d > 2) big++ } }
  console.log(`${k}: ${a.length / 4} px, ${n} channel values differ, largest difference ${max}, ${big} differ by more than 2 (of 255)`)
}
await browser.close()
