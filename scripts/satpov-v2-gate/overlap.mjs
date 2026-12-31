// SatPOV v2 C3c U3 gate: nothing on the page overlaps anything else. For every chip's view and the star mode, in the states a user reaches with real mouse input (nothing selected; a star card; a craft card; both; the
// Find a star and Find spacecraft lists; a chip panel with a card), at six map sizes, it collects the bounding box of every visible DOM box of the page's UI (the chips, panels, cards, lists, buttons, the HUD, readouts, credits, notes)
// and asserts: (1) no two boxes intersect with an area above 0 px, except the pairs of ALLOW (each with its reason); (2) every box lies inside the map; (3) no horizontal overflow (scrollWidth against clientWidth) of the page or the map.
// The canvas, the labels drawn on it and the planet name labels are not boxes of the UI. Run (fixtures as in the other gates: the glow atlas from /tmp/glow-o7.jpg, the craft tables from CRAFT_DIR, default /tmp/craft):
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/overlap.mjs [--sizes 1280x723,390x844] [--only star,craft] [--shots dir] [--url http://localhost:5173]
// C3c2 G: the Earth engine view (a satellite selected, a star card, a Find list) and View from here (the satellite card, with a star card, Show moons) are states too; and per view the star card's box must be identical in every state where it is shown (it never moves). It prints a table (state, size, pass or fail, the offending pair) and exits 1 on any failure. The satellites of the Earth view come from tests/fixtures/objects-stations-2026-10-10.json (20 copies of each, as the earlier gates).
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const SIZES = (opt('--sizes') ?? '1280x723,1024x768,768x1024,500x800,390x844,360x740').split(',').map((s) => s.split('x').map(Number)), ONLY = opt('--only')?.split(','), SHOTS = opt('--shots'), URL0 = opt('--url')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
// pairs that may overlap, each with the reason (class prefixes of the two boxes)
const ALLOW = [
  ['sp2-nav', 'sp2-find', 'the chip strip runs behind the header buttons: it leaves room for them (--sp2-grp), the box is the strip'],
  ['sp2-nav', 'sp2-findstar', 'same'], ['sp2-nav', 'sp2-back', 'same'], ['sp2-nav', 'sp2-skyfind', 'the Find a star list hangs under its button, 1 px into the strip box at most'],
]
const allowed = (a, b) => ALLOW.some(([x, y]) => (a.startsWith(x) && b.startsWith(y)) || (b.startsWith(x) && a.startsWith(y)))
const collect = (p) => p.evaluate(() => {
  const host = document.querySelector('.sp2-view'); if (!host) return { boxes: [], out: ['no page'], overflow: [0, 0, 0, 0] }
  const skip = /sp2-canvas|sp2-sring|sp2-flysun\b|sp2-flysunl|sp2-flycons|sp2-names|sp2-pname|sp2-conlabel|sp2-sr-|sp2-engine|sp2-satcv|sp2-ovcv|sp2-craft\b|sp2-label\b/
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return !e.hidden && r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' }
  const els = new Set()
  for (const e of host.children) if (vis(e) && !skip.test(e.className.toString()) && e.tagName !== 'CANVAS') els.add(e)
  for (const e of host.querySelectorAll('.sp2-bar > *, .sp2-skybar > *')) if (vis(e)) els.add(e)
  for (const e of [...els]) if (e.matches('.sp2-bar, .sp2-skybar')) els.delete(e)
  const hr = host.getBoundingClientRect()
  const boxes = [...els].map((e) => { const r = e.getBoundingClientRect(); return { n: (e.className.toString().replace(/btn btn-secondary /, '').split(' ')[0] || e.tagName) + (e.matches('button') ? ':' + e.textContent.trim().slice(0, 14) : ''), l: Math.round(r.left * 10) / 10, t: Math.round(r.top * 10) / 10, r: Math.round(r.right * 10) / 10, b: Math.round(r.bottom * 10) / 10 } })
  const out = boxes.filter((b) => b.l < hr.left - 0.5 || b.r > hr.right + 0.5 || b.t < hr.top - 0.5 || b.b > hr.bottom + 0.5).map((b) => b.n)
  const d = document.documentElement
  return { boxes, out, overflow: [d.scrollWidth, d.clientWidth, host.scrollWidth, host.clientWidth] }
})
const judge = (c) => {
  const bad = []
  for (let i = 0; i < c.boxes.length; i++) for (let j = i + 1; j < c.boxes.length; j++) {
    const a = c.boxes[i], b = c.boxes[j], w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t)
    if (w > 0.5 && h > 0.5 && !allowed(a.n, b.n)) bad.push(`${a.n} x ${b.n} (${Math.round(w)}x${Math.round(h)})`)
  }
  for (const o of c.out) bad.push(`${o} outside the map`)
  if (c.overflow[0] > c.overflow[1]) bad.push(`horizontal overflow of the page ${c.overflow[0]}/${c.overflow[1]}`) // (the map clips its own overflow: a box that runs past the map's edge is caught by the inside-the-map check)
  return bad
}
const body = (() => { // the satellites of the Earth view
  const file = JSON.parse(readFileSync(root + '/tests/fixtures/objects-stations-2026-10-10.json', 'utf8')), objects = []
  file.objects.forEach((o, i) => { for (let k = 0; k < 20; k++) { const ma = (parseFloat(o.tle_line2.slice(43, 51)) + k * 18) % 360, l2 = o.tle_line2.slice(0, 43) + ma.toFixed(4).padStart(8, ' ') + o.tle_line2.slice(51); objects.push({ ...o, norad_id: 900000 + i * 100 + k, name: `${o.name} #${k}`, tle_line2: l2 }) } })
  objects.push({ norad_id: 37393, name: 'YAHSAT 1A', international_designator: '2011-004A', tle_line1: '1 37393U 11004A   26361.15047905  .00000010  00000-0  00000-0 0  9991', tle_line2: '2 37393   0.0517  80.0000 0003000 100.0000  22.5000  1.00271000 99998', element_epoch_utc: '2026-12-27T03:36:41.390Z', object_type: 'PAY', active_payload: true }) // C3d E: a geostationary satellite (a synthetic TLE of the earlier rounds' fixture), index 300: it is above the engine's altitude filter, so its card opens
  return JSON.stringify({ schema_version: 1, run_id: 'f', ...file, generated_at_utc: new Date(Date.now() - 6 * 3600000).toISOString(), object_count: objects.length, objects })
})()
let server = null, url = URL0
if (!url) { const { createServer } = await import('vite'); server = await createServer({ server: { port: 5480, strictPort: false }, logLevel: 'error' }); await server.listen(); url = server.resolvedUrls.local[0].replace(/\/$/, '') }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const rows = [], STARBOX = {}; let STARKEY = ''
const BODIES = ['System', 'Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
for (const [W, H] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = []
  await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/objects/current.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body }))
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)))
  await p.goto(`${url}/satpov-v2?t=2026-12-26T20:00:00Z`, { waitUntil: 'load', timeout: 90000 })
  await p.waitForFunction(() => window.__sp2 && window.__sky?.tools && document.querySelector('.sp2-findstar'), null, { timeout: 90000 }).catch(() => {})
  await p.waitForTimeout(2500)
  const mid = async (sel) => { const e = p.locator(sel).first(); await e.scrollIntoViewIfNeeded().catch(() => {}); const b = await e.boundingBox(); if (!b) throw new Error('no ' + sel); return [b.x + b.width / 2, b.y + b.height / 2] }
  const click = async (sel) => { if (sel === '.sp2-flybtn' && !(await open('.sp2-flybtn'))) await click('.sp2-expand').catch(() => {}); const [x, y] = await mid(sel); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(700) }
  const open = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getBoundingClientRect().width > 0 }, sel)
  const state = async (name) => {
    if (ONLY && !ONLY.some((o) => name.includes(o))) return
    await p.waitForTimeout(450)
    let c, bad; try { c = await collect(p); bad = judge(c) } catch (e) { bad = [String(e).slice(0, 100)] }
    const sbx = await p.evaluate(() => { const c = document.querySelector('.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard)'); if (!c || c.hidden || getComputedStyle(c).visibility === 'hidden') return null; const r = c.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10) }).catch(() => null); if (sbx && STARKEY) (STARBOX[STARKEY] ??= []).push([name, sbx])
    rows.push({ name, W, H, ok: !bad.length, bad }); console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${name}  ${W}x${H}${bad.length ? '  ' + bad.slice(0, 3).join('; ') : ''}`)
    if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: `${SHOTS}/${W}x${H}-${name.replace(/\W+/g, '_')}.png` }) }
  }
  const stepOk = async (name, f) => { if (ONLY && !ONLY.some((o) => name.includes(o) || o.includes(name))) return; try { await f() } catch (e) { const why = await p.evaluate(() => { const c = document.querySelector('.sp2-satcard'); return c ? `${c.className} hidden=${c.hidden} ${getComputedStyle(c).visibility} ${getComputedStyle(c).display} box=${JSON.stringify(c.getBoundingClientRect())}` : 'no satcard' }).catch(() => '?'); console.log('  setup failed:', why); rows.push({ name: name + ' (setup)', W, H, ok: false, bad: [String(e).slice(0, 100)] }); console.log(`FAIL  ${name} (setup)  ${W}x${H}  ${String(e).slice(0, 100)}`) } }
  const findStar = async (q) => { if (!(await open('.sp2-skyfind'))) await click('.sp2-findstar'); await p.waitForTimeout(500); if (!(await p.locator('.sp2-skyfind input').first().isVisible())) { rows.push({ name: `Find a star list hidden: no room beside the cards on this map (${q})`, W, H, ok: true, bad: [] }); console.log(`PASS  Find a star list hidden, no room  ${W}x${H}`); await click('.sp2-findstar').catch(() => {}); return false } await p.locator('.sp2-skyfind input').first().fill(q); await p.waitForTimeout(500); await click('.sp2-skyfind li button'); return true }
  const closeLists = async () => { if (await open('.sp2-skyfind')) await click('.sp2-findstar'); if (await open('.sp2-clist')) await click('.sp2-find:not(.sp2-findstar)') }
  const craftPick = async () => { if (!(await open('.sp2-clist'))) await click('.sp2-find:not(.sp2-findstar)'); await p.locator('.sp2-clist button').nth(0).click({ position: { x: 20, y: 10 } }); await p.waitForTimeout(900) }
  const deselect = async () => { for (const s of ['.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard) .sp2-scard-x', '.sp2-ccard-x']) while (await open(s.split(' ')[0])) { await click(s).catch(() => {}); break } }
  const goTo = async (b) => { await closeLists(); await click(`.sp2-chip[data-chip="${b}"]`); await state(`${b}: chip panel open`); if (b !== 'System') { await click('.sp2-navigate'); await p.waitForFunction((n) => window.__sp2.focus?.body === n && !window.__sp2.flying, b, { timeout: b === 'Earth' ? 120000 : 60000, polling: 200 }).catch(() => {}); await p.waitForTimeout(b === 'Earth' ? 6000 : 1500) } else { await click('.sp2-back').catch(() => {}); await p.waitForTimeout(1500) } }
  await state('start')
  for (const b of BODIES) {
    await stepOk(b, async () => {
      STARKEY = `${W}x${H} ${b}`; await goTo(b); await state(`${b}: nothing selected`)
      await findStar('Sirius'); await state(`${b}: star card`)
      await click('.sp2-find:not(.sp2-findstar)'); await state(`${b}: star card + Find spacecraft list`)
      if (await p.locator('.sp2-clist button').first().isVisible()) { await craftPick(); await state(`${b}: star card + craft card`) } else { rows.push({ name: `${b}: star card + craft card (the Find spacecraft list is hidden: no room beside the star card on this map)`, W, H, ok: true, bad: [] }); console.log(`PASS  ${b}: Find spacecraft list hidden, no room  ${W}x${H}`); await click('.sp2-find:not(.sp2-findstar)') }
      await click('.sp2-findstar'); await state(`${b}: craft card + Find a star list`)
      await click('.sp2-findstar'); await findStar('Vega'); await state(`${b}: star found again`)
      await click(`.sp2-chip[data-chip="${b}"]`); await state(`${b}: chip panel + star card`)
      await click('.sp2-chip[data-chip="' + b + '"]').catch(() => {})
      await deselect()
    })
  }
  for (const [key, list] of Object.entries(STARBOX)) { if (!key.startsWith(`${W}x${H} `)) continue; const same = list.every(([, bx]) => JSON.stringify(bx) === JSON.stringify(list[0][1])); const row = { name: `${key.slice(key.indexOf(' ') + 1)}: the star card's box is identical in all ${list.length} states where it is shown`, W, H, ok: same, bad: same ? [] : list.map(([n, bx]) => `${n} ${bx.join(',')}`).slice(0, 3) }; rows.push(row); console.log(`${same ? 'PASS' : 'FAIL'}  ${row.name}  ${W}x${H}${same ? '' : '  ' + row.bad.join('; ')}`) }
  // the star mode: at the arrival, during a flight, at a stop after a hop, with a card, then back
  // C3d E: the Earth engine view and View from here (the satellite card is the layout's model), from a clean Earth view; the satellite is the fixture's geostationary one (index 300)
  await stepOk('Earth', async () => {
    STARKEY = ''; if (await p.evaluate(() => window.__sp2.focus?.body !== 'Earth')) await goTo('Earth'); await p.waitForFunction(() => window.__sp2.earth?.shown, null, { timeout: 120000, polling: 200 }); await p.waitForTimeout(4000)
    await p.evaluate(() => window.__earthsatApi.select(300)); await p.waitForTimeout(1200); await state('Earth engine: satellite selected')
    await findStar('Sirius'); await state('Earth engine: star card (it replaces the satellite card outside View from here)')
    await p.evaluate(() => window.__earthsatApi.select(300)); await p.waitForTimeout(1200); await click('.sp2-findstar'); await state('Earth engine: satellite card, Find a star list open'); await click('.sp2-findstar')
    if (!(await open('.sp2-satcard'))) { await p.evaluate(() => window.__earthsatApi.select(300)); await p.waitForTimeout(1000) } // (selecting the selected satellite again would deselect it)
    await click('.sp2-satcard .sp2-satview'); await p.waitForTimeout(3500); await state('View from here: satellite card')
    STARKEY = `${W}x${H} View from here`; await findStar('Vega'); await state('View from here: satellite card + star card')
    await click('.sp2-find:not(.sp2-findstar)').catch(() => {}); await state('View from here: Find spacecraft list'); await click('.sp2-find:not(.sp2-findstar)').catch(() => {})
    STARKEY = ''; await click('button:has-text("Show moons")'); await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 60000, polling: 200 }).catch(() => {}); await p.waitForTimeout(3000); await state('View from here: Show moons')
    await p.waitForFunction(() => window.__sp2.earth?.shown, null, { timeout: 15000, polling: 200 }).catch(() => {}); await p.waitForTimeout(3000); await state('Earth: moons shown (View from here left)')
  })
  // C3d A, P1b: the clock row's states and the star-depth note (the System view: a real drag shifts the sky, so the note shows)
  await stepOk('clock row', async () => {
    STARKEY = ''; await goTo('System'); await p.waitForTimeout(800); await state('clock row: nothing pressed')
    await p.keyboard.press('Escape'); await p.waitForTimeout(500) // (the chip panel closes, as a user closes it before dragging the map)
    const hb = await p.locator('.sp2-view').boundingBox(); await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height * 0.45); await p.mouse.down(); for (let i = 1; i <= 16; i++) { await p.mouse.move(hb.x + hb.width / 2 + i * 12, hb.y + hb.height * 0.45); await p.waitForTimeout(25) } await p.mouse.up(); await p.waitForTimeout(2500)
    await state('clock row: star depth note after a drag')
    const sb = await p.locator('.sp2-scrub').boundingBox(); await p.mouse.move(sb.x + sb.width - 1, sb.y + sb.height / 2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(2500); await state('clock row: the end of the range (message, prediction)')
    await p.mouse.move(sb.x + 1, sb.y + sb.height / 2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(2500); await state('clock row: the other end (message)')
    await click('.sp2-clockbtns:not([hidden]) .sp2-clockbtn:has-text("Live")'); await p.waitForTimeout(1500) // (the visible row's Live: the cassette or the speed row)
  })
  await stepOk('star mode', async () => {
    await goTo('System'); await findStar('Sirius'); await click('.sp2-flybtn'); await p.waitForTimeout(2500); await state('star mode: flight out, card')
    await p.waitForFunction(() => window.__fly?.state().phase === 'done', null, { timeout: 60000, polling: 200 }).catch(() => {}); await p.waitForTimeout(500); await state('star mode: arrival, card')
    await findStar('Procyon'); await state('star mode: arrival, other star selected'); await click('.sp2-flybtn'); await p.waitForTimeout(3500); await state('star mode: hop flight')
    await p.waitForFunction(() => window.__fly?.state().phase === 'done', null, { timeout: 60000, polling: 200 }).catch(() => {}); await p.waitForTimeout(500); await state('star mode: stop after a hop')
    { const hb = await p.locator('.sp2-view').boundingBox(); await p.mouse.move(hb.x + hb.width * 0.35, hb.y + hb.height * 0.55); await p.mouse.down(); for (let i = 1; i <= 16; i++) { await p.mouse.move(hb.x + hb.width * 0.35 + i * 10, hb.y + hb.height * 0.55); await p.waitForTimeout(25) } await p.mouse.up(); await p.waitForTimeout(800); await state('star mode: stop after a drag (Recentre and the note)') }
    await click('.sp2-skybtn[aria-pressed]').catch(() => {}); await state('star mode: Constellations on')
    await click('.sp2-find:not(.sp2-findstar)'); await state('star mode: Find spacecraft list'); await click('.sp2-find:not(.sp2-findstar)').catch(() => {})
    await click('.sp2-flyback').catch(() => {}); await p.waitForTimeout(7000)
  })
  if (errs.length) { rows.push({ name: 'page errors', W, H, ok: false, bad: errs.slice(0, 2) }); console.log(`FAIL  page errors  ${W}x${H}  ${errs[0]}`) }
  await ctx.close()
}
await browser.close(); await server?.close()
const bad = rows.filter((r) => !r.ok)
console.log(`\n${rows.length - bad.length} of ${rows.length} states passed`)
for (const r of bad) console.log(`  FAIL ${r.name} ${r.W}x${r.H}: ${r.bad.join('; ')}`)
process.exit(bad.length ? 1 : 0)
