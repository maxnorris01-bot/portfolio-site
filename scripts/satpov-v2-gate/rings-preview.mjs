// SatPOV v2 PR 5c gate on a flag-on preview build (docs/satpov-v2-pr5c-rules.md): R6 the Saturn credit line with the ring sources (inside
// the viewport, contrast, no overlap) at 390, 1011 and 1280 px; R7 lazy, delayed (3 s) and failed (404) ring loads. Helpers copied from
// imagery-preview.mjs (PR 5), not imported. The textured ring is told apart from the flat one by the credit's "Rings:" part.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/rings-preview.mjs --dist <flag-on build> [--shots dir] [--json file]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dist = opt('--dist'), shots = opt('--shots')
if (!dist) { console.error('needs --dist'); process.exit(2) }
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', RING = 'saturn-rings.png'
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const fx = readFileSync(join(root, 'tests/fixtures/objects-stations-2026-10-10.json'), 'utf8')
const srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' })
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const results = [], report = {}
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
async function openPage(vw, vh, ringRoute) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } }), page = await ctx.newPage()
  const errors = [], ring = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) }); page.on('pageerror', (e) => errors.push(String(e)))
  page.on('request', (r) => { if (r.url().endsWith('/' + RING)) ring.push(Date.now()) })
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.request().url().endsWith('/objects/current.json') ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fx }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }))
  if (ringRoute) await ctx.route('**/' + RING, ringRoute)
  await page.goto(`${base}/satpov-v2?nav=select&t=${T}`, { waitUntil: 'load' }); await page.waitForSelector('.sp2-canvas')
  return { ctx, page, errors, ring }
}
const credit = (page) => page.evaluate(() => { const c = document.querySelector('.sp2-credit'); return c && !c.hidden ? c.textContent : '' })
const ringsOn = (page, ms) => page.waitForFunction(() => /Rings:/.test(document.querySelector('.sp2-credit')?.textContent || ''), null, { timeout: ms }).then(() => true, () => false)
const after = (page, ms) => page.evaluate(() => performance.now()).then((t0) => page.waitForFunction(([t, d]) => performance.now() > t + d, [t0, ms], { timeout: ms + 10000 }))
const still = async (page) => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => { const y = scrollY; return new Promise((r) => setTimeout(() => r(scrollY === y), 300)) }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))) }
// I2 contrast of the credit against the real pixels behind it (PR 4b's method), and no overlap with controls, labels or the time caption.
async function creditCheck(page, vw) {
  await still(page)
  const info = await page.evaluate(() => {
    const el = document.querySelector('.sp2-credit'); if (!el || el.hidden) return null
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(), px = (v) => parseFloat(v) || 0
    const box = { x: r.left + px(cs.paddingLeft), y: r.top + px(cs.paddingTop), width: r.width - px(cs.paddingLeft) - px(cs.paddingRight), height: r.height - px(cs.paddingTop) - px(cs.paddingBottom) }
    const others = [...document.querySelectorAll('.sp2-bar > *, .sp2-label, .sp2-satlabel, .sp2-time')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.getBoundingClientRect())
    const overlaps = others.filter((o) => o.left < r.right && r.left < o.right && o.top < r.bottom && r.top < o.bottom).length
    return { color: cs.color, outer: { x: r.left, y: r.top, width: r.width, height: r.height }, box, overlaps, text: el.textContent }
  })
  if (!info) return null
  await page.evaluate(() => { const s = document.createElement('style'); s.id = '__p'; s.textContent = '.sp2-credit { color: transparent !important; }'; document.head.append(s) })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const png = (await page.screenshot({ clip: info.outer, scale: 'css' })).toString('base64')
  await page.evaluate(() => document.getElementById('__p')?.remove())
  const p10 = await page.evaluate(async ({ png, info }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }, L = (r, gg, b) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
    const t = info.color.match(/[\d.]+/g).map(Number), Lt = L(t[0], t[1], t[2]), rs = []
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const X = info.outer.x + x + 0.5, Y = info.outer.y + y + 0.5; if (X < info.box.x || X > info.box.x + info.box.width || Y < info.box.y || Y > info.box.y + info.box.height) continue; const o = (y * c.width + x) * 4, Lb = L(d[o], d[o + 1], d[o + 2]); rs.push((Math.max(Lt, Lb) + 0.05) / (Math.min(Lt, Lb) + 0.05)) }
    rs.sort((a, b) => a - b); return rs[Math.floor(rs.length * 0.1)] ?? 0
  }, { png, info })
  return { contrast: +p10.toFixed(2), overlaps: info.overlaps, text: info.text, size: vw }
}
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/`)).ok) break } catch { /* not up */ } await new Promise((r) => setTimeout(r, 250)) }
  // ---- R7 lazy, then R6 at 1280 ----
  const a = await openPage(1280, 800)
  await after(a.page, 2000); const onLoad = a.ring.length
  await a.page.selectOption('.sp2-focus', 'Mars'); await after(a.page, 4800); const afterMars = a.ring.length
  await a.page.selectOption('.sp2-focus', 'Saturn'); await after(a.page, 4800); const on = await ringsOn(a.page, 10000); const afterSaturn = a.ring.length
  check(`R7 lazy: ring requests on load ${onLoad}, after Mars ${afterMars}, after Saturn ${afterSaturn}; rings on ${on}`, onLoad === 0 && afterMars === 0 && afterSaturn === 1 && on)
  if (shots) { mkdirSync(shots, { recursive: true }); await a.page.locator('.sp2-canvas').screenshot({ path: join(shots, 'saturn-landing-1280.png'), scale: 'css' }) }
  const sizes = [[1280, 800, a]]
  for (const [vw, vh] of [[1011, 800], [390, 844]]) { const p = await openPage(vw, vh); await p.page.selectOption('.sp2-focus', 'Saturn'); await after(p.page, 4800); await ringsOn(p.page, 10000); sizes.push([vw, vh, p]) }
  for (const [vw, vh, p] of sizes) {
    const box = await p.page.evaluate(() => { const r = document.querySelector('.sp2-credit').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } })
    const inside = box.l >= 0 && box.t >= 0 && box.r <= vw && box.b <= vh, c = await creditCheck(p.page, vw)
    report[`r6_${vw}`] = { box, ...c }
    check(`R6 ${vw}x${vh}: box ${Math.round(box.l)},${Math.round(box.t)} to ${Math.round(box.r)},${Math.round(box.b)} inside ${inside}; contrast ${c?.contrast}; overlaps ${c?.overlaps}; "Rings:" ${/Rings:/.test(c?.text || '')}; errors ${p.errors.length}`, inside && !!c && c.contrast >= 4.5 && c.overlaps === 0 && /Rings: Cassini ISS 2008, optical depth: Marouf, NASA PDS/.test(c.text) && p.errors.length === 0, p.errors.slice(0, 2).join(' | '))
    await p.ctx.close()
  }
  // ---- R7 delayed (3 s) ----
  let servedAt = null
  const d = await openPage(1280, 800, async (route) => { await new Promise((r) => setTimeout(r, 3000)); servedAt = Date.now(); await route.continue() })
  const t0 = Date.now(); await d.page.selectOption('.sp2-focus', 'Saturn')
  await after(d.page, 1500); const earlyRings = /Rings:/.test(await credit(d.page))
  const onAt = await ringsOn(d.page, 15000).then((ok) => (ok ? Date.now() - t0 : null))
  const back = await d.page.evaluate(() => !document.querySelector('.sp2-back').hidden)
  check(`R7 delayed 3 s: flat ring while waiting (no "Rings:" at 1.5 s) ${!earlyRings}; ring served after ${servedAt && servedAt - t0} ms, rings on at ${onAt} ms; flight not blocked ${back}; errors ${d.errors.length}`, !earlyRings && onAt !== null && back && d.errors.length === 0, d.errors.slice(0, 2).join(' | '))
  await d.ctx.close()
  // ---- R7 failed (404) ----
  const f = await openPage(1280, 800, (route) => route.fulfill({ status: 404, body: '' }))
  await f.page.selectOption('.sp2-focus', 'Saturn'); await after(f.page, 6000)
  const fs = await f.page.evaluate(() => ({ text: document.querySelector('.sp2-credit').textContent, focus: document.querySelector('.sp2-focus').value }))
  const pageErrors = f.errors.filter((e) => !/Failed to load resource/.test(e))
  if (shots) await f.page.locator('.sp2-canvas').screenshot({ path: join(shots, 'saturn-ring-404-1280.png'), scale: 'css' })
  check(`R7 failed (404): flat ring kept (no "Rings:") ${!/Rings:/.test(fs.text)}; focused on ${fs.focus}; script errors ${pageErrors.length}; browser network-log lines ${f.errors.length - pageErrors.length}`, !/Rings:/.test(fs.text) && fs.focus === 'Saturn' && pageErrors.length === 0, f.errors.slice(0, 2).join(' | '))
  await f.ctx.close()
} finally { await browser.close(); srv.kill() }
const bad = results.filter((r) => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, report }, null, 2))
process.exit(bad.length ? 1 : 0)
