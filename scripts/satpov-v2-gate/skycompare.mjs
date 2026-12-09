// B3 S4: the original SatPOV tab's sky and v2's sky at the same celestial direction and vertical field of view, side by side, plus v2 with ?sky=mine (Max's 2026-12-06 look).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/skycompare.mjs --out <dir>
// The original runs in Sky mode (engine on window.__globe in dev, read only here); its look direction is read back as a J2000 unit vector. v2's backdrop (window.__sky.bd) is drawn by the page's own renderer
// through a camera pointing at that same J2000 direction with the same vertical FOV and aspect, on the harness page; only the sky is drawn (no planets, orbits or labels), so the three renders differ only in the sky.
// The glow atlas is served from /tmp/glow-o7.jpg (the sky-on.mjs mechanism: the bucket answers only the production origin).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const out = opt('--out') ?? '/tmp/sky-compare'; mkdirSync(out, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const dev = await createServer({ root, server: { watch: null, hmr: false, port: 4472, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const glow = readFileSync('/tmp/glow-o7.jpg'), base = 'http://127.0.0.1:4472', W = 1280, H = 720, FOV = 70
const ctxOf = async () => { const c = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); await c.route('**/stars/v1/glow-o7.jpg', (r) => r.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: glow })); return c }
// ---- the original, Sky mode, looking toward the Milky Way's centre region
const c1 = await ctxOf(), p1 = await c1.newPage()
await p1.goto(`${base}/satellite-conjunction-screening`, { waitUntil: 'load' })
await p1.waitForFunction(() => window.__globe, null, { timeout: 60000 })
const dir = await p1.evaluate(async () => {
  const g = window.__globe
  g.setObserver({ latDeg: 0, lonDeg: 0 }); g.setViewMode('sky'); g.setSkyFov(70)
  await new Promise((r) => setTimeout(r, 8000))
  const cam = g.skyCamera, look = cam.getWorldDirection(new cam.position.constructor()), d = g.space.sceneToJ2000Dir([look.x, look.y, look.z])
  return { d, fov: cam.fov }
})
await p1.waitForTimeout(6000)
await p1.screenshot({ path: join(out, '1-original-sky.png') })
console.log('original look (J2000)', JSON.stringify(dir))
await c1.close()
// ---- v2's backdrop through the same direction, the same FOV; default look and ?sky=mine
for (const [name, q] of [['2-v2-sky-original-values.png', ''], ['3-v2-sky-mine.png', '&sky=mine']]) {
  const c = await ctxOf(), p = await c.newPage()
  await p.goto(`${base}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${W}&h=${H}&dpr=1${q}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.CH?.ready && window.__sky?.bd, null, { timeout: 90000 })
  await p.evaluate(async ([d, fov, W, H]) => {
    const M = window.M, r = M.view.renderer, THREE = await import('three'), sky = window.__sky, s = sky.toScene(d[0], d[1], d[2])
    for (const e of document.querySelectorAll('#host > *')) if (e !== r.domElement) e.style.display = 'none'
    const cam = new THREE.PerspectiveCamera(fov, W / H, 0.01, 1000); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(s[0], s[1], s[2])); cam.updateMatrixWorld()
    r.setClearColor(0x05070d, 1); r.autoClear = true; r.clear(); r.autoClear = false; sky.bd.draw(r, cam, 1); r.autoClear = true
    window.__shot = true
  }, [dir.d, FOV, W, H])
  await p.waitForTimeout(500)
  await p.screenshot({ path: join(out, name) })
  await c.close()
}
await browser.close(); await dev.close()
