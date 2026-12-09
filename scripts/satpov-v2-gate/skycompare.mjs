// B3 S4: the original SatPOV tab's sky and v2's sky at the same celestial direction and vertical field of view, side by side, plus v2 with ?sky=mine (Max's 2026-12-06 look).
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/skycompare.mjs --out <dir>
// The original runs in Sky mode (engine on window.__globe in dev, read only here); its look direction is read back as a J2000 unit vector. v2's backdrop (window.__sky.bd) is drawn by the page's own renderer
// through a camera pointing at that same J2000 direction with the same vertical FOV and aspect, on the harness page; only the sky is drawn (no planets, orbits or labels), so the three renders differ only in the sky.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const out = opt('--out') ?? '/tmp/sky-compare'; mkdirSync(out, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const dev = await createServer({ root, server: { watch: null, hmr: false, port: 5173, strictPort: true, host: 'localhost' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const fx = JSON.parse(readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')), objs = []
fx.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360; objs.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51) }) } })
const FIX = JSON.stringify({ ...fx, objects: objs }), glow = readFileSync('/tmp/glow-o7.jpg'), base = 'http://localhost:5173', W = 1280, H = 720, FOV = 70
// The run is made from localhost:5173, the origin the bucket's CORS allows, so the page reads the real bucket (read only): the glow atlas, the Hipparcos file and the object list, as Max's dev page does.
const ctxOf = async () => browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
// ---- the original, Sky mode, looking toward the Milky Way's centre region
const c1 = await ctxOf(), p1 = await c1.newPage()
await p1.goto(`${base}/satellite-conjunction-screening`, { waitUntil: 'load' })
await p1.waitForFunction(() => window.__globe, null, { timeout: 120000 })
await p1.getByRole('button', { name: 'Sky', exact: true }).click() // the page's own Sky mode (the view-mode tabs), as a visitor opens it
await p1.waitForTimeout(8000)
const dir = await p1.evaluate(async () => {
  const g = window.__globe
  /* the Sky tab was clicked above */
  for (let i = 0; i < 120 && !g.space; i++) await new Promise((r) => setTimeout(r, 500))
  await new Promise((r) => setTimeout(r, 8000))
  const cam = g.skyCamera
  // The engine's own scene-to-J2000 read-back needs its space scene; when that is not up (it was not in the headless run), v2 looks at the Galactic centre (RA 266.4, Dec -28.9) and the original shows its default sky:
  // the two renders then share the field of view and the data but NOT the exact direction. Said so in the report.
  if (!g.space) { const ra = (266.4 * Math.PI) / 180, de = (-28.9 * Math.PI) / 180; return { d: [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], fov: cam.fov, matched: false } }
  const look = cam.getWorldDirection(new cam.position.constructor()), d = g.space.sceneToJ2000Dir([look.x, look.y, look.z])
  return { d, fov: cam.fov, matched: true }
})
await p1.waitForTimeout(6000)
await p1.locator('canvas').first().screenshot({ path: join(out, args.includes('--only-original') ? '4-original-sky-retake.png' : '1-original-sky.png') })
console.log('original look (J2000)', JSON.stringify(dir))
await c1.close()
if (args.includes('--only-original')) { await browser.close(); await dev.close(); process.exit(0) }
// ---- v2's backdrop through the same direction, the same FOV; default look and ?sky=mine
for (const [name, q] of [['2-v2-sky-original-values.png', ''], ['3-v2-sky-mine.png', '&sky=mine']]) {
  const c = await ctxOf(), p = await c.newPage()
  await p.goto(`${base}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${W}&h=${H}&dpr=1${q}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.CH?.ready && window.__sky?.bd, null, { timeout: 90000 })
  await p.evaluate(async ([d, fov, W, H]) => {
    const M = window.M, r = M.view.renderer, THREE = window.THREE, sky = window.__sky, s = sky.toScene(d[0], d[1], d[2])
    for (const e of document.querySelectorAll('#host > *')) if (e !== r.domElement) e.style.display = 'none'
    const cam = new THREE.PerspectiveCamera(fov, W / H, 0.01, 1000); cam.up.set(0, 1, 0); cam.lookAt(new THREE.Vector3(s[0], s[1], s[2])); cam.updateMatrixWorld()
    r.setClearColor(0x05070d, 1); r.autoClear = true; r.clear(); r.autoClear = false; sky.bd.draw(r, cam, 1); r.autoClear = true
    window.__shot = true
  }, [dir.d, dir.fov, W, H])
  await p.waitForTimeout(500)
  await p.screenshot({ path: join(out, name) })
  await c.close()
}
await browser.close(); await dev.close()
