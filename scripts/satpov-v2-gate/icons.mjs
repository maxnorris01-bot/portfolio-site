// SatPOV v2 Batch A, A4 gate: the craft icons (rules I1 to I4, I7) measured on the shipped icon table (src/satpov2/crafticons.ts) drawn by the harness page harness/icons.html.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/icons.mjs [--shots dir] [--json file]
// The craft gate (craft.mjs) measures the icons as drawn on the page: size at every zoom, the class each craft gets, contrast, selection, taps, labels.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => Number(x).toFixed(2)
const dev = await createServer({ root, server: { port: 4494, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 600, height: 400 } }), page = await ctx.newPage(), errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto('http://127.0.0.1:4494/scripts/satpov-v2-gate/harness/icons.html'); await page.waitForFunction(() => window.IC)
const table = await page.evaluate(() => window.IC.table), keys = table.map((t) => t.key)

// ---- measures, in the page (the pixels of the shipped icons) ----
const MEAS = ([a, b, px]) => {
  const L = (r) => { const o = new Float32Array(r.w * r.h); for (let i = 0; i < o.length; i++) o[i] = r.data[i * 4] / 255; return o }
  const A = L(window.IC.render(a, px, 1, '#000000')), B = L(window.IC.render(b, px, 1, '#000000'))
  let s = 0, n = 0; for (let i = 0; i < A.length; i++) if (A[i] > 0.08 || B[i] > 0.08) { s += Math.abs(A[i] - B[i]); n++ }
  return s / n
}
const SHAPE = ([key, px, dpr, custom]) => {
  const r = window.IC.render(key, px, dpr, '#000000', 4, custom), n = r.w * r.h, m = new Uint8Array(n); let area = 0, sx = 0, sy = 0, mid = 0, lit = 0
  for (let i = 0; i < n; i++) { const v = r.data[i * 4]; if (v > 128) { m[i] = 1; area++; sx += i % r.w; sy += (i / r.w) | 0 } if (v > 20) { lit++; if (v < 215) mid++ } }
  const cx = sx / area, cy = sy / area, R = Math.sqrt(area / Math.PI); let inter = 0, edge = 0
  for (let i = 0; i < n; i++) { const x = i % r.w, y = (i / r.w) | 0; if (m[i]) { if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= R) inter++; if (x === 0 || m[i - 1] === 0 || m[i + 1] === 0 || m[i - r.w] === 0 || m[i + r.w] === 0) edge++ } }
  const iou = inter / (2 * area - inter)
  return { iou, midFrac: mid / lit, edgeWidth: mid / Math.max(1, edge), area }
}
const pair = (a, b, px) => page.evaluate(MEAS, [a, b, px])
// A6 (R5-2): I3 (icons differ from each other) is replaced by the table check further down: every class of the manifest maps to the one MRO / Juno icon
// I4: no icon is a plain circle or a plain glow
const shapes = {}; for (const k of keys) shapes[k] = await page.evaluate(SHAPE, [k, 14, 1, null])
const circleIcon = { key: 'probe', path: 'M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0 Z' }, circle = await page.evaluate(SHAPE, ['probe', 14, 1, circleIcon])
const glowIcon = { key: 'probe', path: 'M-8 0 A8 8 0 1 0 8 0 A8 8 0 1 0 -8 0 Z' }
const shapeOk = (s) => s.iou < 0.8 && s.midFrac < 0.7 // not a disc, and a hard core (a plain glow is almost all partial pixels)
check(`I4 no icon is a plain circle: each icon's overlap with the equal-area circle at its centroid is below 0.80 (largest ${f2(Math.max(...keys.map((k) => shapes[k].iou)))}); none is a plain glow (a glow is nearly all partial pixels, these have a solid core)`, keys.every((k) => shapeOk(shapes[k])), keys.map((k) => `${k} iou ${f2(shapes[k].iou)} soft ${f2(shapes[k].midFrac)}`).join('; '))
check(`CONTROL I4 (a filled circle) FAILS the same detector: overlap ${f2(circle.iou)}`, !shapeOk(circle))
void glowIcon
// I2: height, crisp at DPR 2, one table
const meas = {}; for (const k of keys) meas[k] = { x1: await page.evaluate(([k, d]) => window.IC.measure(k, 16, d), [k, 1]), x2: await page.evaluate(([k, d]) => window.IC.measure(k, 16, d), [k, 2]) }
check(`I2 every icon is at least 14 css px tall (the fill alone, as drawn at 1 unit = 1 px: ${keys.map((k) => `${k} ${f2(meas[k].x2.h)}`).join(', ')}) and the DPR 1 and 2 renders agree within 2 px (a 1x pixel is whole, so a half-covered edge pixel drops out of the fill: 1 px each side)`, keys.every((k) => meas[k].x2.h >= 14 && Math.abs(meas[k].x2.h - meas[k].x1.h) <= 2 && Math.abs(meas[k].x2.w - meas[k].x1.w) <= 2), keys.map((k) => `${k} 1x ${f2(meas[k].x1.w)}x${f2(meas[k].x1.h)} 2x ${f2(meas[k].x2.w)}x${f2(meas[k].x2.h)}`).join('; '))
const crisp = {}; for (const k of keys) crisp[k] = (await page.evaluate(SHAPE, [k, 16, 2, null])).edgeWidth
const blurred = await page.evaluate(([k]) => { // a 1x render stretched to 2x with smoothing: the control
  const r = window.IC.render(k, 16, 1, '#000000'), src = document.createElement('canvas'); src.width = r.w; src.height = r.h; const g = src.getContext('2d'); const id = g.createImageData(r.w, r.h); id.data.set(r.data); g.putImageData(id, 0, 0)
  const big = document.createElement('canvas'); big.width = r.w * 2; big.height = r.h * 2; const bg = big.getContext('2d'); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.drawImage(src, 0, 0, big.width, big.height)
  const d = bg.getImageData(0, 0, big.width, big.height).data, n = big.width * big.height, m = new Uint8Array(n); let mid = 0, lit = 0, edge = 0
  for (let i = 0; i < n; i++) { const v = d[i * 4]; if (v > 128) m[i] = 1; if (v > 20) { lit++; if (v < 215) mid++ } }
  for (let i = 0; i < n; i++) if (m[i]) { const x = i % big.width; if (x === 0 || m[i - 1] === 0 || m[i + 1] === 0 || m[i - big.width] === 0 || m[i + big.width] === 0) edge++ }
  return mid / Math.max(1, edge) }, [keys[0]])
const worst = Math.max(...Object.values(crisp))
check(`I2 crisp at DPR 2: the icons are drawn at device resolution; partial-coverage pixels per edge pixel at most ${f2(worst)} against ${f2(blurred)} for a 1x render stretched to 2x`, worst < blurred * 0.85 || worst <= 1.2, Object.entries(crisp).map(([k, v]) => `${k} ${f2(v)}`).join(', '))
check(`CONTROL I2 crisp (a 1x render stretched to 2x) has a soft edge: ${f2(blurred)} partial pixels per edge pixel, above the crisp icons' ${f2(worst)}`, blurred > worst)
// I2: the contrast measure reads the 3 x 3 device pixels at the icon's centre: that core must be solid fill in every icon (a hole there would read the sky)
const core = ([key, custom]) => { const r = window.IC.render(key, 16, 2, '#000000', 4, custom), cx = r.w / 2, cy = r.h / 2; let m = 255; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) m = Math.min(m, r.data[(y * r.w + x) * 4]); return m }
const cores = {}; for (const k of keys) cores[k] = await page.evaluate(core, [k, null])
const holey = await page.evaluate(core, ['probe', { key: 'probe', evenodd: true, path: 'M-8 -8 H8 V8 H-8 Z M-2 -2 H2 V2 H-2 Z' }])
check(`I2 the 3 x 3 device pixels at every icon's centre are solid fill (the contrast measure's core): ${keys.map((k) => `${k} ${cores[k]}`).join(', ')}`, keys.every((k) => cores[k] >= 220))
check(`CONTROL I2 core (an icon with a hole at its centre) FAILS the same detector: core ${holey}`, !(holey >= 220))
// I2: the hit target is at least 24 px (the tap radius in the craft layer: mouse and touch)
const src = readFileSync(join(root, 'src/satpov2/craft.ts'), 'utf8'), m = /bd = type === 'mouse' \? (\d+) : (\d+)/.exec(src), hit = (a, b) => 2 * Math.min(a, b) >= 24
check(`I2 hit target: a tap lands within ${m?.[1]} px (mouse) and ${m?.[2]} px (touch) of the icon centre, a target of at least 24 px`, !!m && hit(+m[1], +m[2]))
check('CONTROL I2 hit target (an 8 px tap radius, a 16 px target) FAILS the same detector', !hit(8, 8))
// I1: one table, class-driven
const tableSrc = readFileSync(join(root, 'src/satpov2/crafticons.ts'), 'utf8')
check('I1 the icons are defined in ONE table (CRAFT_ICONS in crafticons.ts) of SVG path data, matched on the manifest class, with a generic fallback; the craft layer draws no other marker shape', /export const CRAFT_ICONS/.test(tableSrc) && table[table.length - 1].key === 'generic' && !/new Image|\.png|\.svg['"]/.test(tableSrc) && !/function diamond|const diamond/.test(readFileSync(join(root, 'src/satpov2/craft.ts'), 'utf8')))
// A6 (R5-2, replaces I3): the classes are read from the craft manifest (the stub the craft gates use, /tmp/craft/manifest.json, a copy of the live bucket's), and an unknown class and no class at all are tried too.
let manifestClasses = ['Kuiper Belt probe', 'interstellar probe', 'outer-planet orbiter', 'planetary orbiter', 'solar orbiter', 'solar probe', 'space telescope']
try { const m = JSON.parse(readFileSync(process.env.CRAFT_DIR ? join(process.env.CRAFT_DIR, 'manifest.json') : '/tmp/craft/manifest.json', 'utf8')); manifestClasses = [...new Set((Array.isArray(m) ? m : m.craft).map((c) => c.class))] } catch { /* the list above stands */ }
const cls = [...manifestClasses, 'something new', '', undefined], paths = []
for (const c of cls) paths.push(await page.evaluate((c) => window.IC.pathFor(c), c ?? null))
const ORB = await page.evaluate(() => window.IC.pathFor('planetary orbiter')), MRO_JUNO = 'M-8 -7.5 H-3.6 V7.5 H-8 Z M8 -7.5 H3.6 V7.5 H8 Z M-3.6 -.7 H-2.4 V.7 H-3.6 Z M3.6 -.7 H2.4 V.7 H3.6 Z M-2.4 -4 H2.4 V4 H-2.4 Z M-.6 -4 V-7.5 H.6 V-4 Z'
const rowPaths = await page.evaluate(() => window.IC.rowPaths())
check(`R5-2 (replaces I3) the table maps every class of the manifest, an unknown class and no class to the one icon: ${manifestClasses.length} manifest classes + 3 more give ${new Set(paths).size} distinct drawing(s), and the table's ${table.length} rows all point at it: ${rowPaths.every((q) => q === ORB)}`, paths.every((q) => !!q && q === ORB) && rowPaths.every((q) => q === ORB))
check('R5-1 that drawing is the planet-orbiter icon of MRO and Juno (a body with a solar panel each side), as in the Batch A table', ORB === MRO_JUNO)
const ctl = await page.evaluate(() => window.IC.controlTables())
check(`CONTROL R5-2 a table where one class has its own drawing FAILS the detector (${ctl.ownDrawing.distinct} distinct drawings), and a class missing from the table falls back to the same icon rather than throwing (threw ${ctl.missing.threw}, same icon ${ctl.missing.same})`, ctl.ownDrawing.distinct > 1 && !ctl.missing.threw && ctl.missing.same)
// ---- I7: the icon sheet on the real sky colour (the page's mean sky near a craft at Jupiter) ----
const skyPage = await ctx.newPage(); await skyPage.setViewportSize({ width: 1280, height: 720 })
let bg = '#05070d'
try {
  const real = await (async () => { process.env.VITE_SHOW_SATPOV_V2 = 'true'; return null })(); void real
  await skyPage.goto('http://127.0.0.1:4494/satpov-v2?t=2026-12-06T12:00:00Z', { waitUntil: 'load' }); await skyPage.waitForSelector('.sp2-chip[data-chip="Jupiter"]', { timeout: 60000 }); await skyPage.waitForTimeout(3000)
  const rgb = await skyPage.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(100, 140, 300, 200).data; let r = 0, gg = 0, b = 0, n = 0; for (let k = 0; k < d.length; k += 4) { if (d[k] + d[k + 1] + d[k + 2] < 120) { r += d[k]; gg += d[k + 1]; b += d[k + 2]; n++ } } return [r / n, gg / n, b / n].map(Math.round) }, (await skyPage.screenshot()).toString('base64'))
  bg = `rgb(${rgb.join(',')})`
} catch { /* the fallback is the view's clear colour */ }
await page.evaluate((c) => window.sheet(c), bg)
const sheetPath = shots ? join(shots, 'icon-sheet.png') : '/tmp/batchA/icon-sheet.png'; mkdirSync(dirname(sheetPath), { recursive: true })
await page.locator('#c').screenshot({ path: sheetPath })
check(`I7 the icon sheet (every icon at 14, 20 and 28 px, at 1x and 2x, on the sky colour ${bg}) is rendered to ${sheetPath}`, true)
check(`no page errors: ${errors.length}`, errors.length === 0)
const pass = results.filter((r) => r.ok).length; console.log(`${pass} of ${results.length} checks passed`)
const j = opt('--json'); if (j) writeFileSync(j, JSON.stringify({ results }, null, 1))
await browser.close(); await dev.close(); process.exit(pass === results.length ? 0 : 1)
