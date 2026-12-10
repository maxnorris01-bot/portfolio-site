// SatPOV v2 L1 gate (docs/satpov-v2-l1-rules.md N1 to N7): the top navigation row.
//   PLAYWRIGHT_DIR=<folder whose node_modules has playwright> node scripts/satpov-v2-gate/nav.mjs [--shots dir] [--json file]
// Part A (harness page, nav.html, 1280 x 720, injected flight clock): ten chips; each chip's panel and its numbers against astronomy-engine called
// directly (within 1e-9 AU); one panel at a time; the camera, focus and credit unchanged to the last bit by every chip click, Esc, second click and outside
// press; a press on the 3D view still drags; Navigate here against the old drop-down (?nav=select) for Mars, Jupiter and Earth (pose, focus, credit, hand-off),
// System against Reset; "You're viewing this body"; keyboard (arrows, Enter, Space, Esc); dragging the strip does not move the view; and two controls that must
// fail (a swapped label-to-body mapping, a chip click that moves the camera).
// Part B (the real page, flag on, at 390, 1011 and 1280 px): ten chips, no drop-down, touch targets, one strip at 390 that scrolls and keeps the open chip in view,
// all ten fitting at 1011 and 1280, no sideways page scroll, the panel inside the view and overlapping neither the credit box nor the Back, Reset and Grid row,
// the 390 card spanning the width minus 8 px margins, text contrast, 0 console and page errors; screenshots (closed and open at each width).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as A from 'astronomy-engine'

process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const PORT = 4463, base = `http://127.0.0.1:${PORT}`, T = '2026-01-01T00:00:00Z', HARN = '/scripts/satpov-v2-gate/harness/nav.html'
const shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
let chromium
try { const require = createRequire(import.meta.url); ({ chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))) } catch { console.error('needs Playwright (set PLAYWRIGHT_DIR).'); process.exit(2) }
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const dev = await createServer({ root, server: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const watch = (page) => { page.on('pageerror', (e) => errors.push('page: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()) }) }
const newPage = async (url, viewport) => { const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(); watch(page); await ctx.route('https://satellite-conjunction-screening.fly.storage.tigris.dev/**', (r) => r.fulfill({ status: 404, body: '' })); await page.goto(url, { waitUntil: 'load' }); return { ctx, page } }
const LABELS = ['System', 'Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
const BODIES = LABELS.slice(1)

// independent truth: astronomy-engine called directly (no helio()/bodyFacts())
const time = new Date(T), vec = (n) => A.HelioVector(A.Body[n], time), L = (v) => Math.hypot(v.x, v.y, v.z)
const truth = (n) => { const e = vec('Earth'); if (n === 'Sun') return { earth: L(e) }; const p = vec(n); return { sun: L(p), earth: n === 'Earth' ? null : Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z), period: A.PlanetOrbitalPeriod(A.Body[n]) } }
const chip = (page, label) => page.locator('button.sp2-chip', { hasText: new RegExp(`^${label}$`) })
const openPanels = (page) => page.evaluate(() => [...document.querySelectorAll('.sp2-panel')].filter((p) => !p.hidden).length)

try {
  // ============ Part A: the harness ============
  const H = await newPage(`${base}${HARN}?t=${T}`, { width: 1280, height: 720 }); const hp = H.page
  await hp.waitForFunction(() => window.NH?.ready, null, { timeout: 60000 })
  const labels = await hp.evaluate(() => [...document.querySelectorAll('.sp2-nav button.sp2-chip')].map((b) => b.textContent))
  check('N1 ten chips in order', JSON.stringify(labels) === JSON.stringify(LABELS), labels.join(','))
  check('N1 no drop-down in topNav mode', (await hp.locator('.sp2-focus').count()) === 0)
  check('N1 System is the active chip with nothing focused', await hp.evaluate(() => document.querySelector('.sp2-chip-active')?.textContent === 'System'))
  const base0 = await hp.evaluate(() => window.NH.state())
  // each chip: the right panel, its numbers, one at a time, camera untouched
  let allTitles = true, maxErr = 0, oneAtATime = true, untouched = true, expandedOk = true
  const mapping = async (page, label) => { // returns { title, shown } for the chip whose VISIBLE text is `label`
    await chip(page, label).click(); const r = await page.evaluate(() => { const p = [...document.querySelectorAll('.sp2-panel')].find((x) => !x.hidden); return { title: p?.querySelector('.sp2-panel-title')?.textContent, vals: [...(p?.querySelectorAll('.sp2-panel-line') ?? [])].map((l) => ({ sun: l.dataset.sunAu, earth: l.dataset.earthAu, period: l.dataset.periodDays })) } })
    return r
  }
  for (const b of BODIES) {
    const r = await mapping(hp, b); const t = truth(b)
    if (r.title !== b) allTitles = false
    for (const v of r.vals) { if (v.sun !== undefined) maxErr = Math.max(maxErr, Math.abs(+v.sun - t.sun)); if (v.earth !== undefined) maxErr = Math.max(maxErr, Math.abs(+v.earth - t.earth)); if (v.period !== undefined) maxErr = Math.max(maxErr, Math.abs(+v.period - t.period)) }
    if ((await openPanels(hp)) !== 1) oneAtATime = false
    const ex = await hp.evaluate(() => [...document.querySelectorAll('.sp2-chip[aria-expanded="true"]')].map((c) => c.textContent))
    if (ex.length !== 1 || ex[0] !== b) expandedOk = false
    if (JSON.stringify(await hp.evaluate(() => window.NH.state())) !== JSON.stringify(base0)) untouched = false
  }
  check('N2/N3 every chip opens its own panel (title = label)', allTitles)
  check('N3 panel numbers within 1e-9 of astronomy-engine (AU; period days)', maxErr < 1e-9, `max error ${maxErr.toExponential(2)}`)
  check('N2 one panel at a time; aria-expanded on the open chip only', oneAtATime && expandedOk)
  check('N2/N7 camera, focus and credit unchanged to the last bit after every chip click', untouched)
  const sunVals = await hp.evaluate(() => { const c = [...document.querySelectorAll('.sp2-chip')].find((x) => x.textContent === 'Sun'); c.click(); const p = [...document.querySelectorAll('.sp2-panel')].find((x) => !x.hidden); return { lines: [...p.querySelectorAll('.sp2-panel-line')].map((l) => l.firstChild.textContent), button: !!p.querySelector('.sp2-navigate') } })
  check('N3 the Sun shows distance from the Earth only', JSON.stringify(sunVals.lines) === JSON.stringify(['Distance from the Earth']), sunVals.lines.join(','))
  // closing
  await chip(hp, 'Mars').click(); await chip(hp, 'Mars').click(); const second = await openPanels(hp)
  await chip(hp, 'Mars').click(); await hp.keyboard.press('Escape'); const esc = await openPanels(hp); const escFocus = await hp.evaluate(() => document.activeElement?.textContent)
  await chip(hp, 'Mars').click(); await hp.mouse.click(640, 400); const outside = await openPanels(hp)
  check('N2 second click, Esc and an outside press each close the panel', second === 0 && esc === 0 && outside === 0, `after second click ${second}, Esc ${esc}, outside ${outside}`)
  check('N4 Esc returns focus to the chip', escFocus === 'Mars', `focus on ${escFocus}`)
  // a press on the 3D view still drags, with a panel open
  const before = (await hp.evaluate(() => window.NH.state())).pose
  await chip(hp, 'Mars').click(); await hp.mouse.move(640, 420); await hp.mouse.down(); await hp.mouse.move(700, 450, { steps: 5 }); await hp.mouse.up()
  const dragged = (await hp.evaluate(() => window.NH.state())).pose !== before, closedByDrag = (await openPanels(hp)) === 0
  check('N2 a press on the 3D view closes the panel and still drags the view', dragged && closedByDrag, `pose changed ${dragged}, panel closed ${closedByDrag}`)
  // dragging the strip does not move the view
  const s0 = (await hp.evaluate(() => window.NH.state())).pose; const sb = await hp.locator('.sp2-nav-strip').boundingBox()
  await hp.mouse.move(sb.x + sb.width - 20, sb.y + 20); await hp.mouse.down(); await hp.mouse.move(sb.x + 200, sb.y + 22, { steps: 6 }); await hp.mouse.up()
  check('N5 dragging the strip does not move the 3D view', (await hp.evaluate(() => window.NH.state())).pose === s0)
  // keyboard
  await hp.locator('button.sp2-chip').first().focus(); await hp.keyboard.press('ArrowRight'); const a1 = await hp.evaluate(() => document.activeElement?.textContent)
  await hp.keyboard.press('ArrowRight'); await hp.keyboard.press('ArrowLeft'); const a2 = await hp.evaluate(() => document.activeElement?.textContent)
  await hp.keyboard.press('ArrowRight'); await hp.keyboard.press('Enter'); const enterFocus = await hp.evaluate(() => document.activeElement?.className)
  await hp.keyboard.press('Escape'); const backTo = await hp.evaluate(() => document.activeElement?.textContent)
  await hp.keyboard.press('ArrowRight'); await hp.keyboard.press('Space'); const spaceFocus = await hp.evaluate(() => document.activeElement?.className); await hp.keyboard.press('Escape')
  const groupOk = await hp.evaluate(() => { const g = document.querySelector('.sp2-nav'); const p = document.querySelector('.sp2-panel'); return g.getAttribute('role') === 'group' && !!g.getAttribute('aria-label') && p.getAttribute('role') === 'region' && !!p.getAttribute('aria-labelledby') && !p.hasAttribute('aria-modal') && [...g.querySelectorAll('button')].length === 10 })
  check('N4 arrows move between chips; Enter and Space open the panel and focus Navigate here; Esc returns to the chip', a1 === 'Sun' && a2 === 'Sun' && /sp2-navigate/.test(enterFocus) && backTo === 'Mercury' && /sp2-navigate/.test(spaceFocus), `arrow ${a1}/${a2}, Enter -> ${enterFocus}, Esc -> ${backTo}, Space -> ${spaceFocus}`)
  check('N4 real buttons in a labelled group; the panel is a labelled non-modal region', groupOk)
  await H.ctx.close()
  // Navigate here against the drop-down, same fixed clock
  const drive = async (mode, body) => {
    const { ctx, page } = await newPage(`${base}${HARN}?t=${T}${mode === 'select' ? '&nav=select' : ''}`, { width: 1280, height: 720 }); await page.waitForFunction(() => window.NH?.ready, null, { timeout: 60000 })
    if (mode === 'select') await page.selectOption('.sp2-focus', body); else { await chip(page, body).click(); await page.locator('.sp2-navigate').click(); check(`N3 Navigate here closes the panel (${body})`, (await openPanels(page)) === 0) }
    await page.evaluate(() => window.NH.fly()); await page.waitForTimeout(body === 'Earth' ? 1500 : 3500); await page.evaluate(() => window.NH.fly())
    const st = await page.evaluate(() => window.NH.state()); const viewing = mode === 'chips' ? await (async () => { await chip(page, body).click(); return page.evaluate(() => ({ note: document.querySelector('.sp2-panel-note')?.textContent, button: !!document.querySelector('.sp2-navigate') })) })() : null
    let sysState = null
    if (mode === 'chips') { await chip(page, 'System').click(); await page.locator('.sp2-showall').click(); await page.evaluate(() => window.NH.fly()); sysState = await page.evaluate(() => window.NH.state()) } else { await page.evaluate(() => window.M.reset()); sysState = await page.evaluate(() => window.NH.state()) } // B4: the chip opens the panel; its Show whole system flies, so the flight is stepped to its end
    await ctx.close(); return { st, viewing, sysState }
  }
  for (const body of ['Mars', 'Jupiter', 'Earth']) {
    const c = await drive('chips', body), s = await drive('select', body)
    check(`N3/N7 Navigate here (${body}) matches the drop-down: pose, focus, credit, hand-off`, c.st.pose === s.st.pose && c.st.focus === s.st.focus && c.st.credit === s.st.credit && c.st.earthShown === s.st.earthShown && c.st.handoffs === s.st.handoffs && c.st.focus !== 'null', `focus ${c.st.focus?.slice(0, 40)}; credit ${(c.st.credit || 'none').slice(0, 40)}; globe ${c.st.earthShown}/${s.st.earthShown}`)
    check(`N3 already focused: "You're viewing this body", no button (${body})`, c.viewing?.note === "You're viewing this body" && c.viewing.button === false)
    check(`N2/N7 System resets like the drop-down mode's reset (${body}) (B2 V4 amendment: no Reset view button, the drop-down mode's reset is M.reset(); B4: through the panel's Show whole system and a stepped flight)`, c.sysState.pose === s.sysState.pose && c.sysState.focus === s.sysState.focus && c.sysState.focus === 'null')
    check(`CONTROL N2/N7 (B2 V4 amendment) (${body}): before the reset the view was NOT the whole-system view (the reset check can fail)`, c.st.pose !== c.sysState.pose || c.st.focus !== 'null')
  }
  // controls that must fail
  const ctl = await newPage(`${base}${HARN}?t=${T}`, { width: 1280, height: 720 }); const cp = ctl.page; await cp.waitForFunction(() => window.NH?.ready, null, { timeout: 60000 })
  const b1 = await cp.evaluate(() => window.NH.state())
  await cp.evaluate(() => { const cs = [...document.querySelectorAll('.sp2-chip')]; const mars = cs.find((c) => c.textContent === 'Mars'), ven = cs.find((c) => c.textContent === 'Venus'), a = mars.lastChild.textContent, b = ven.lastChild.textContent; mars.lastChild.textContent = b; ven.lastChild.textContent = a })
  const swapped = await mapping(cp, 'Mars'); await cp.keyboard.press('Escape')
  check('CONTROL a swapped label-to-body mapping is caught (title differs from the label)', swapped.title !== 'Mars', `chip "Mars" opened "${swapped.title}"`)
  await cp.evaluate(() => { document.querySelectorAll('.sp2-chip').forEach((c) => c.addEventListener('click', () => window.M.focusAt('Mars', 30))) })
  await chip(cp, 'Jupiter').click(); await cp.keyboard.press('Escape')
  const moved = JSON.stringify(await cp.evaluate(() => window.NH.state())) !== JSON.stringify(b1)
  check('CONTROL a chip click that moves the camera is caught (state differs)', moved)
  await ctl.ctx.close()

  // ============ Part B: the real page ============
  for (const [w, h] of [[390, 844], [1011, 800], [1280, 800]]) {
    const { ctx, page } = await newPage(`${base}/satpov-v2?t=${T}`, { width: w, height: h }); await page.waitForSelector('.sp2-nav'); await page.waitForTimeout(800)
    const info = await page.evaluate(() => { const strip = document.querySelector('.sp2-nav-strip'), chips = [...document.querySelectorAll('.sp2-chip')]; return { n: chips.length, minH: Math.min(...chips.map((c) => c.getBoundingClientRect().height)), tops: new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top))).size, scrolls: strip.scrollWidth > strip.clientWidth + 1, pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, select: document.querySelectorAll('.sp2-focus').length, minFont: Math.min(...chips.map((c) => parseFloat(getComputedStyle(c).fontSize))) } })
    check(`N1/N5 ${w}: ten chips, no drop-down, touch targets at least 36 px (min ${info.minH.toFixed(0)}), one row`, info.n === 10 && info.select === 0 && info.minH >= 36 && info.tops === 1 && info.minFont <= 15.5) // amendment 6: Max's baked chip font is 15 px (the limit was 12.5); the control below sets 20 px and must fail
    if (w === 1280) { const f20 = await page.evaluate(() => { document.querySelector('.sp2-view').style.setProperty('--sp2-chip-font', '20px'); const f = Math.min(...[...document.querySelectorAll('.sp2-chip')].map((c) => parseFloat(getComputedStyle(c).fontSize))); document.querySelector('.sp2-view').style.setProperty('--sp2-chip-font', '15px'); return f }); check(`CONTROL N1: a chip font of 20 px FAILS the font limit (${f20.toFixed(1)} px against 15.5)`, !(f20 <= 15.5)) }
    check(`N5 ${w}: ${w < 600 ? 'the row is one scrolling strip' : 'all ten chips fit without scrolling'}`, w < 600 ? info.scrolls : !info.scrolls, `strip scrolls ${info.scrolls}`)
    { const reach = await page.evaluate(() => { const st = document.querySelector('.sp2-nav-strip'), cs = [...document.querySelectorAll('.sp2-chip')], first = cs[0].getBoundingClientRect().left - st.getBoundingClientRect().left; st.scrollLeft = st.scrollWidth; const last = st.getBoundingClientRect().right - cs[cs.length - 1].getBoundingClientRect().right; st.scrollLeft = 0; return { first, last, justify: getComputedStyle(st).justifyContent } }); check(`N5 ${w}: with the chips centred (${reach.justify}) the first chip is reachable at scroll 0 and the last at the end (first ${reach.first.toFixed(0)} px in, last ${reach.last.toFixed(0)} px in)`, reach.first >= 0 && reach.last >= -1) }
    check(`N5 ${w}: no sideways page scroll`, info.pageScroll <= 0, `${info.pageScroll} px`)
    if (shots) await page.screenshot({ path: join(shots, `nav-${w}-closed.png`) })
    // focus Jupiter through the panel (so the credit box shows), then open another panel
    await chip(page, 'Jupiter').click(); await page.locator('.sp2-navigate').click(); await page.waitForFunction(() => !document.querySelector('.sp2-credit').hidden, null, { timeout: 20000 }); await page.waitForTimeout(500)
    await chip(page, 'Neptune').click(); await page.waitForTimeout(200)
    const g = await page.evaluate(() => { const r = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom } }; const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t
      const host = r(document.querySelector('.sp2-view')), p = document.querySelector('.sp2-panel'), pr = r(p), cr = r(document.querySelector('.sp2-credit')), chipR = r(document.querySelector('.sp2-chip[aria-expanded="true"]'))
      const btns = [...document.querySelectorAll('.sp2-bar > *')].filter((e) => !e.hidden).map(r), strip = r(document.querySelector('.sp2-nav-strip'))
      const rgb = (s) => s.match(/[\d.]+/g).map(Number), lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }, lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
      const bg = rgb(getComputedStyle(p).backgroundColor), a = bg[3] ?? 1, worst = [0, 1, 2].map((i) => bg[i] * a + 255 * (1 - a)), cont = (fg) => { const l1 = lum(rgb(fg)), l2 = lum(worst); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }
      const texts = [...p.querySelectorAll('.sp2-panel-title, .sp2-panel-line, .sp2-panel-value')].map((e) => cont(getComputedStyle(e).color))
      return { inside: pr.l >= host.l - 0.5 && pr.r <= host.r + 0.5 && pr.t >= host.t - 0.5 && pr.b <= host.b + 0.5, credit: hit(pr, cr), bar: btns.some((b) => hit(pr, b)), width: pr.r - pr.l, hostW: document.querySelector('.sp2-view').clientWidth, left: pr.l - host.l - document.querySelector('.sp2-view').clientLeft, rects: JSON.stringify({ panel: pr, credit: cr }), underChip: pr.t >= chipR.b - 0.5, chipVisible: chipR.l >= strip.l - 1 && chipR.r <= strip.r + 1, minContrast: Math.min(...texts), top: pr.t - host.t } })
    check(`N5/N6 ${w}: the panel is inside the view and overlaps neither the credit box nor the Back, Show moons and Find spacecraft buttons (B2 V4 amendment: Reset and Grid are gone)`, g.inside && !g.credit && !g.bar, `inside ${g.inside}, credit overlap ${g.credit}, buttons overlap ${g.bar}${g.credit || g.bar ? ' ' + g.rects : ''}`)
    if (w < 600) check(`N5 ${w}: the card spans the width minus 8 px margins`, Math.abs(g.width - (g.hostW - 16)) <= 1 && Math.abs(g.left - 8) <= 1, `width ${g.width.toFixed(0)} of ${g.hostW.toFixed(0)}, left ${g.left.toFixed(0)}`)
    else check(`N5 ${w}: the panel sits under its chip`, g.underChip)
    check(`N5 ${w}: the opened chip is in view in the strip`, g.chipVisible)
    check(`N6 ${w}: panel text contrast at least 4.5:1 (lowest ${g.minContrast.toFixed(1)})`, g.minContrast >= 4.5)
    if (shots) await page.screenshot({ path: join(shots, `nav-${w}-panel-open.png`) })
    await ctx.close()
  }
  check('N7 0 console and page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally { await browser.close(); await dev.close() }
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ results, errors }, null, 2))
process.exit(failed.length ? 1 : 0)
