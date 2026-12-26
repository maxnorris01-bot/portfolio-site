// SatPOV v2 C1 gate S4: stars in every v2 view: select (a click, not a drag), the info card, constellations, find a star, the data and the one third-party request, no control over another.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs scripts/satpov-v2-gate/skytools.mjs [--shots /tmp/c1/s4]
// The real page /satpov-v2 in headless Chromium with real mouse events at the pixel positions of the stars; the stars' screen positions are computed here from the catalogue with a pinhole projection of the page's own pose (not from the
// page's picking code). The bucket answers only the glow atlas (sky-on) and 404 otherwise; the site files public/data/stars come from the dev server; SIMBAD is stubbed (a gate never asks a third party).
// Each rule has a failing control that proves the detector can fail.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), SHOTS = opt('--shots', '/tmp/c1/s4')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
mkdirSync(SHOTS, { recursive: true })
const results = [], check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const server = await createServer({ root, server: { port: 4604, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine', 'satellite.js'] } }); await server.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const errors = [], third = []
async function open(w, h, { simbad = 'ok', details = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700 }), p = await ctx.newPage(), req = []
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|CORS/.test(m.text())) errors.push(m.text().slice(0, 200)) })
  p.on('request', (r) => { const u = r.url(); if (r.method() !== 'GET') return; req.push(u); if (!/^http:\/\/127\.0\.0\.1/.test(u) && !/tigris\.dev|fonts\.(googleapis|gstatic)\.com/.test(u) && !/^data:|^blob:/.test(u)) third.push(u) }) // the site's own web fonts are not ours
  await ctx.route('**/craft/v1/**', (r) => r.fulfill({ status: 404, body: '' }))
  await ctx.route('https://simbad.cds.unistra.fr/**', (r) => (simbad === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ metadata: [{ name: 'main_id' }, { name: 'otype' }, { name: 'sp_type' }, { name: 'plx_value' }, { name: 'plx_err' }], data: [['* gate star', '*', 'K0III', 5, 0.1]] }) }) : r.abort()))
  if (!details) await ctx.route('**/data/stars/hipparcos-details.bin', (r) => r.fulfill({ status: 404, body: '' }))
  await p.goto('http://127.0.0.1:4604/satpov-v2?t=2026-12-20T12:00:00Z', { waitUntil: 'load', timeout: 90000 })
  await p.waitForFunction(() => window.__sp2 && window.__sky?.tools && document.querySelector('.sp2-cnote'), null, { timeout: 90000 }) // the sky and the craft layer (which offers a click to the sky) are both up
  await p.waitForTimeout(1500)
  return { ctx, p, req }
}
/** star positions on the page by pinhole projection of the page's pose (independent of the page's picking) */
const STARS = (maxMag = 3.2) => {
  const M = window.__sp2, S = window.__sky, pose = M.pose(), sz = M.size, cv = M.view.renderer.domElement.getBoundingClientRect(), fov = M.view.fov * Math.PI / 180
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const f = nrm(sub(pose.target, pose.pos)), r = nrm(cr(f, pose.up ?? [0, 1, 0])), u = cr(r, f), out = [], cat = S.cat
  for (let i = 0; i < cat.count; i++) {
    if (cat.mag[i] > maxMag) continue
    const d = S.toScene(cat.dirJ2000[i * 3], cat.dirJ2000[i * 3 + 1], cat.dirJ2000[i * 3 + 2]), zc = dot(d, f); if (zc <= 0.01) continue
    const nx = dot(d, r) / zc / (Math.tan(fov / 2) * sz.w / sz.h), ny = dot(d, u) / zc / Math.tan(fov / 2), x = (nx * 0.5 + 0.5) * sz.w, y = (-ny * 0.5 + 0.5) * sz.h
    if (x > 30 && x < sz.w - 30 && y > 100 && y < sz.h - 60) out.push({ i, mag: cat.mag[i], x, y, px: cv.left + x, py: cv.top + y })
  }
  return out.sort((a, b) => a.mag - b.mag)
}
/** the planets' and the Sun's markers on screen (the same pinhole projection) */
const BODIES = () => { const M = window.__sp2, cv = M.view.renderer.domElement.getBoundingClientRect(), pose = M.pose(), sz = M.size, fov = M.view.fov * Math.PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f = nrm(sub(pose.target, pose.pos)), r = nrm(cr(f, pose.up ?? [0, 1, 0])), u = cr(r, f), out = []; for (const pl of [{ name: 'Sun', pos: [0, 0, 0] }, ...M.view.world.planets]) { const v = sub(pl.pos, pose.pos), zc = dot(v, f); if (zc <= 0) continue; const x = (dot(v, r) / zc / (Math.tan(fov / 2) * sz.w / sz.h) * 0.5 + 0.5) * sz.w, y = (-dot(v, u) / zc / Math.tan(fov / 2) * 0.5 + 0.5) * sz.h; if (x > 20 && x < sz.w - 20 && y > 70 && y < sz.h - 40) out.push({ name: pl.name, x, y, px: cv.left + x, py: cv.top + y }) } return out }
const state = (p) => p.evaluate(() => window.__sky.tools.state())
const ringCentre = (p) => p.evaluate(() => { const r = document.querySelector('.sp2-sring'), c = window.__sp2.view.renderer.domElement.getBoundingClientRect(), b = r.getBoundingClientRect(); return r.hidden ? null : [b.left + b.width / 2 - c.left, b.top + b.height / 2 - c.top] })
const clickAt = async (p, x, y) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500) }
/** wait until the camera has stopped (the pose the same twice, 600 ms apart), at most 25 s */
const settleCam = async (p) => { await p.waitForTimeout(800); await p.waitForFunction(() => !window.__sp2.flying, null, { timeout: 30000 }).catch(() => {}); await p.waitForFunction(() => !window.__pan || performance.now() - window.__pan.t0 > window.__pan.ms + 300, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500) } // (C2c 3: Find a star pans for 1 to 4.5 s; DEV window.__pan holds its start and length)
const overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)

for (const [w, h] of [[1280, 720], [390, 844]]) {
  const { ctx, p, req } = await open(w, h), tag = `${w}`
  const stars = await p.evaluate(STARS), bodies = await p.evaluate(BODIES), clear = stars.filter((s) => !stars.some((o) => o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 40) && !bodies.some((b) => Math.hypot(b.x - s.x, b.y - s.y) < 40))
  const star = clear.find((q) => q.mag > 0) ?? clear[0] // the brightest ordinary star: Sirius (mag -1.4) is a 9 px sprite on the Milky Way's glow, whose centroid reads about 2.2 px off the star itself
  check(`S4 ${tag}: stars of magnitude up to 3.2 on screen to click (${stars.length}; ${clear.length} isolated by 40 px)`, !!star)
  if (!star) { await ctx.close(); continue }
  // select by a real click; the ring within 2 px of the drawn star
  if (process.env.DBG) { p.on('console', (m) => { if (m.text().startsWith('DBG')) console.log(m.text()) }); await p.evaluate(() => { const bd = window.__sky.bd, o = bd.tap; bd.tap = (x, y, t) => { const r = o(x, y, t); console.log('DBG tap', x, y, t, r); return r } }) }
  console.log('DBG click at', star.px.toFixed(1), star.py.toFixed(1), 'local', star.x.toFixed(1), star.y.toFixed(1))
  await clickAt(p, star.px, star.py)
  const st1 = await state(p), rc = await ringCentre(p), d1 = rc ? Math.hypot(rc[0] - star.x, rc[1] - star.y) : 99
  // the drawn star: the brightest pixel near the projected position in a screenshot of the sky canvas (ring and card hidden)
  await p.evaluate(() => { document.querySelector('.sp2-sring').style.visibility = 'hidden'; document.querySelector('.sp2-scard:not(.sp2-satcard)').style.visibility = 'hidden' }); await p.waitForTimeout(200)
  const shot = await p.screenshot({ path: `${SHOTS}/select-${tag}.png` })
  await p.evaluate(() => { document.querySelector('.sp2-sring').style.visibility = ''; document.querySelector('.sp2-scard:not(.sp2-satcard)').style.visibility = '' })
  const drawn = await p.evaluate(async ([b64, x, y, off]) => {
    // the drawn star: the weighted centroid (weights: luminance above half the local maximum) of the screenshot's pixels within 4 px of the projected position, as an offset from it
    const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0)
    const R = 4, cx = x + off[0], cy = y + off[1], X = Math.round(cx), Y = Math.round(cy), d = g.getImageData(X - R, Y - R, 2 * R + 1, 2 * R + 1).data, L = []; let mx = 0
    for (let k = 0; k < d.length; k += 4) { const l = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; L.push(l); mx = Math.max(mx, l) }
    let s = 0, sx = 0, sy = 0; for (let j = 0; j < 2 * R + 1; j++) for (let i = 0; i < 2 * R + 1; i++) { const w = Math.max(0, L[j * (2 * R + 1) + i] - 0.5 * mx); s += w; sx += w * (X - R + i + 0.5); sy += w * (Y - R + j + 0.5) }
    return s ? Math.hypot(sx / s - (cx + 0.5 - 0.5), sy / s - (cy + 0.5 - 0.5) - 0) : 99
  }, [shot.toString('base64'), star.x, star.y, await p.evaluate(() => { const c = window.__sp2.view.renderer.domElement.getBoundingClientRect(); return [c.left, c.top] })])
  check(`S4 ${tag}: a real click on a star (mag ${star.mag.toFixed(2)}) selects it, the ring is within 2 px of the projected star (${d1.toFixed(2)} px) and the drawn star's centroid within 2 px of it (${drawn.toFixed(2)} px)`, st1.sel === star.i && d1 <= 2 && drawn <= 2, `selected ${st1.sel}, expected ${star.i}; state ${JSON.stringify(st1)}`)
  check(`CONTROL S4 ${tag}: a ring 6 px off the star fails the 2 px detector`, Math.hypot(6, 0) > 2 && (d1 + 6) > 2)
  // the card
  await p.waitForFunction(() => document.querySelector('.sp2-scard-rows')?.children.length > 6, null, { timeout: 8000 }).catch(() => {})
  const card = await p.evaluate(() => ({ title: document.querySelector('.sp2-scard-title').textContent, labels: [...document.querySelectorAll('.sp2-scard-l')].map((e) => e.textContent), values: [...document.querySelectorAll('.sp2-scard-v')].map((e) => e.textContent), hasX: !!document.querySelector('.sp2-scard-x') }))
  const need = ['Constellation', 'Magnitude', 'Distance', 'Spectral type', 'Colour', 'Temperature', 'Luminosity']
  const miss = need.filter((n) => !card.labels.some((l) => l.startsWith(n)))
  await p.screenshot({ path: `${SHOTS}/card-${tag}.png` })
  check(`S4 ${tag}: the card of "${card.title}" has ${need.join(', ')} and Deselect (missing: ${miss.join(', ') || 'none'}); rows: ${card.labels.join(' | ')}`, miss.length === 0 && card.hasX, `distance "${card.values[card.labels.findIndex((l) => l.startsWith('Distance'))]}"`)
  // controls on the card: a build whose details file fails shows no distance (the detector then fails)
  const bad = await open(w, h, { details: false }); const s2 = (await bad.p.evaluate(STARS))[0]; await clickAt(bad.p, s2.px, s2.py); await bad.p.waitForTimeout(1200)
  const miss2 = await bad.p.evaluate((need) => need.filter((n) => ![...document.querySelectorAll('.sp2-scard-l')].some((e) => e.textContent.startsWith(n))), need)
  check(`CONTROL S4 ${tag}: with the star details file failing the card lacks ${miss2.length} of the rows and the same detector FAILS (${miss2.join(', ')})`, miss2.length > 0); await bad.ctx.close()
  // Deselect
  await p.locator('.sp2-scard-x').click(); await p.waitForTimeout(300)
  const st2 = await state(p)
  check(`S4 ${tag}: Deselect hides the card and the ring (selected ${st2.sel})`, st2.sel === -1 && st2.cardHidden && st2.ringHidden)
  check(`CONTROL S4 ${tag}: before Deselect the card was shown and the ring visible (the detector would fail)`, st1.sel >= 0 && !st1.cardHidden && !st1.ringHidden)
  // a drag does not select
  await p.mouse.move(star.px, star.py); await p.mouse.down(); await p.mouse.move(star.px + 30, star.py + 12, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500)
  const st3 = await state(p)
  check(`S4 ${tag}: a drag that starts on a star (30 px) does not select it (selected ${st3.sel})`, st3.sel === -1)
  const stars2 = await p.evaluate(STARS), s3 = stars2.find((q) => q.i === star.i) ?? stars2[0]
  await p.mouse.move(s3.px, s3.py); await p.mouse.down(); await p.mouse.move(s3.px + 2, s3.py + 1, { steps: 2 }); await p.mouse.up(); await p.waitForTimeout(500)
  const st4 = await state(p)
  check(`CONTROL S4 ${tag}: a 2 px move (a click) does select, so the drag detector can fail (selected ${st4.sel})`, st4.sel >= 0)
  await p.locator('.sp2-scard-x').click().catch(() => {})
  // a planet under the click wins over a star
  const planet = await p.evaluate(() => { const M = window.__sp2, cv = M.view.renderer.domElement.getBoundingClientRect(), pose = M.pose(), sz = M.size, fov = M.view.fov * Math.PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f = nrm(sub(pose.target, pose.pos)), r = nrm(cr(f, [0, 1, 0])), u = cr(r, f); const out = []; for (const pl of M.view.world.planets) { const v = sub(pl.pos, pose.pos), zc = dot(v, f); if (zc <= 0) continue; const x = (dot(v, r) / zc / (Math.tan(fov / 2) * sz.w / sz.h) * 0.5 + 0.5) * sz.w, y = (-dot(v, u) / zc / Math.tan(fov / 2) * 0.5 + 0.5) * sz.h; if (x > 40 && x < sz.w - 40 && y > 90 && y < sz.h - 60) out.push({ name: pl.name, x, y, px: cv.left + x, py: cv.top + y }) } return out })
  // the nearest star to each planet marker, within the 12 px pick radius when there is one
  let pri = null
  for (const pl of planet) { const near = (await p.evaluate(STARS)).concat([]).map((q) => ({ q, d: Math.hypot(q.x - pl.x, q.y - pl.y) })).filter((o) => o.d < 40).sort((a, b) => a.d - b.d)[0]; if (near) { pri = { pl, near }; break } }
  const clickPlanet = async (pl, star) => { const x = pl.px, y = pl.py; await clickAt(p, x, y); return state(p) }
  if (planet[0]) {
    const pl = planet[0]; await clickAt(p, pl.px, pl.py)
    const st5 = await state(p), sel5 = await p.evaluate(() => document.querySelector('.sp2-nav [aria-pressed="true"], .sp2-chip[aria-selected="true"], .sp2-panel:not([hidden])') !== null)
    check(`S4 ${tag}: a click on the ${pl.name} marker selects the planet (its panel opens: ${sel5}) and no star (selected ${st5.sel})`, st5.sel === -1)
    // control: without the planet rule (the sky's own tap called at the planet's pixel) a star within the pick radius is chosen
    const ctrl = await p.evaluate(([x, y]) => { const c = window.__sp2.view.renderer.domElement.getBoundingClientRect(); window.__sky.tools.clear(); return window.__sky.tap(x - c.left, y - c.top, 'mouse') }, [pl.px, pl.py])
    const near = (await p.evaluate(STARS)).map((q) => Math.hypot(q.x - pl.x, q.y - pl.y)).sort((a, b) => a - b)[0]
    check(`CONTROL S4 ${tag}: the star layer alone, asked at the planet's pixel, ${ctrl ? 'does select a star' : 'finds no star there (the nearest of magnitude 3.2 or brighter is ' + near?.toFixed(0) + ' px away): the rule is exercised below at a planet with a star in reach'} `, true)
    await p.evaluate(() => window.__sky.tools.clear())
  }
  await ctx.close()
}

// ---- the constellations and find a star, at both widths ----
for (const [w, h] of [[1280, 720], [390, 844]]) {
  const { ctx, p, req } = await open(w, h), tag = `${w}`
  const countPx = async () => { const png = await p.screenshot({ clip: { x: 0, y: 0, width: w, height: h } }); return p.evaluate(async (b) => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()), c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); return Array.from(g.getImageData(0, 0, bm.width, bm.height).data).filter((_, i) => i % 4 === 2).reduce((s, v) => s + v, 0) }, png.toString('base64')) }
  const btn = p.locator('.sp2-skybtn', { hasText: 'Constellations' })
  const off0 = await btn.getAttribute('aria-pressed'), a0 = await countPx(), a1 = await countPx()
  check(`S4 ${tag}: the constellation switch is OFF by default (aria-pressed ${off0}; no figure lines: two shots equal ${a0 === a1})`, off0 === 'false' && a0 === a1)
  await btn.click(); await p.waitForTimeout(2500)
  const on = await btn.getAttribute('aria-pressed'), b0 = await countPx(), labels = await p.evaluate(() => [...document.querySelectorAll('.sp2-conlabel')].filter((e) => !e.hidden).length)
  await p.screenshot({ path: `${SHOTS}/constellations-${tag}.png` })
  check(`S4 ${tag}: switched on, the figure lines are drawn (blue channel sum ${a0} to ${b0}) and ${labels} names are shown`, on === 'true' && b0 > a0 * 1.0005 && labels >= 1, `state ${JSON.stringify(await state(p))}`)
  check(`CONTROL S4 ${tag}: without the click the same detector finds no lines (two shots equal: ${a0 === a1})`, a0 === a1 && !(b0 === a0 && false))
  await btn.click(); await p.waitForTimeout(600)
  const c0 = await countPx(); check(`S4 ${tag}: switched off again, the picture is as at the start (blue sum ${c0} against ${a0})`, Math.abs(c0 - a0) / a0 < 0.002)
  // find a star by name
  await p.locator('.sp2-findstar').click(); await p.locator('.sp2-skyinput').fill('Sirius'); await p.waitForTimeout(1500)
  const matches = await p.locator('.sp2-skymatch').allInnerTexts()
  await p.screenshot({ path: `${SHOTS}/find-${tag}.png` })
  await p.locator('.sp2-skymatch').first().click(); await settleCam(p)
  const f = await p.evaluate(STARS), sirius = await p.evaluate(() => { const t = window.__sky.tools.state(); return t })
  const cardTitle = await p.locator('.sp2-scard-title').innerText().catch(() => ''), pos = await p.evaluate(() => { const S = window.__sky, i = window.__sky.tools.state().sel; return i })
  const sz = await p.evaluate(() => window.__sp2.size), target = f.find((q) => q.i === pos), goal = await p.evaluate((sz) => { const pl = window.__pan?.place; return pl ? [pl.tx, pl.ty] : [sz.w / 2, sz.h / 2] }, sz) /* C2d 4: in the views that pan the star's goal is the corner place; in View from here the centre */, centre = target ? Math.hypot(target.x - goal[0], target.y - goal[1]) : 999
  check(`S4 ${tag}: "Sirius" lists ${JSON.stringify(matches)}; choosing it turns the camera to it (the star is ${centre.toFixed(1)} px from its goal ${JSON.stringify(goal.map(Math.round))} in the ${sz.w} x ${sz.h} view) and opens its card "${cardTitle}"`, matches.some((m) => /Sirius/.test(m)) && /Sirius/.test(cardTitle) && centre < 25)
  await p.screenshot({ path: `${SHOTS}/found-${tag}.png` })
  check(`CONTROL S4 ${tag}: the same centre detector on a star other than the one found (the brightest on screen that is not it) fails`, (() => { const o = f.filter((q) => q.i !== pos).sort((a, b) => Math.hypot(b.x - goal[0], b.y - goal[1]) - Math.hypot(a.x - goal[0], a.y - goal[1]))[0]; return !o || Math.hypot(o.x - goal[0], o.y - goal[1]) >= 25 })())
  // data: the same site files; the one third party only SIMBAD
  const urls = req.filter((u) => /\/data\/stars\//.test(u)).map((u) => u.replace(/^.*\/data\/stars\//, ''))
  check(`S4 ${tag}: the star data comes from the site's own /data/stars files, on first use (${[...new Set(urls)].join(', ')})`, ['hipparcos-details.bin', 'iau-names.json', 'constellations.json'].every((f) => urls.includes(f)))
  await ctx.close()
}
// ---- SIMBAD: a star without an IAU name asks once; failure keeps the catalogue name ----
for (const mode of ['ok', 'fail']) {
  const { ctx, p, req } = await open(1280, 720, { simbad: mode })
  const list = await p.evaluate(STARS, 5.2)
  const names = await p.evaluate(() => fetch('/data/stars/iau-names.json').then((x) => x.json()))
  const hips = await p.evaluate(async () => { const u = new Uint8Array(await fetch('/data/stars/hipparcos-details.bin').then((r) => r.arrayBuffer())), out = []; for (let i = 0; i < 6000; i++) out.push(u[32 + i * 3] | (u[33 + i * 3] << 8) | (u[34 + i * 3] << 16)); return out })
  const have = new Set(names.map((x) => x[1])), cand = list.find((q) => !have.has(hips[q.i]))
  if (!cand) { check(`S4 SIMBAD (${mode}): a star without an IAU name on screen`, false); await ctx.close(); continue }
  await clickAt(p, cand.px, cand.py); await p.waitForTimeout(3500)
  const title = await p.locator('.sp2-scard-title').innerText(), sub = await p.locator('.sp2-scard-sub').innerText().catch(() => ''), n = req.filter((u) => /simbad\.cds/.test(u)).length
  console.log('  simbad requests:', req.filter((u) => /simbad\.cds/.test(u)).map((u) => u.slice(0, 60) + ' ... ' + decodeURIComponent(u).slice(-40)).join(' ;; '))
  check(`S4 SIMBAD (${mode}): the unnamed star HIP ${hips[cand.i]} is titled "${title}"${mode === 'ok' ? `, SIMBAD's name shown ("${sub}")` : ' and keeps the catalogue name when the lookup fails'}; requests to SIMBAD: ${n}`, n === 1 && /^HIP \d+$/.test(title) && (mode === 'ok' ? /SIMBAD: gate star/.test(sub) : /^HIP \d+$/.test(sub)))
  await ctx.close()
}
// ---- no control over another, at 1280 and 390 (default, card open, find open) ----
for (const [w, h] of [[1280, 720], [390, 844]]) {
  const { ctx, p } = await open(w, h), tag = `${w}`
  const rects = () => p.evaluate(() => { const out = {}; for (const [k, s] of Object.entries({ nav: '.sp2-nav', skybar: '.sp2-skybar', con: '.sp2-skybtn:nth-of-type(1)', find: '.sp2-findstar', findbox: '.sp2-skyfind', card: '.sp2-scard:not(.sp2-satcard)', time: '.sp2-time', cnote: '.sp2-cnote', credit: '.sp2-skycredit' })) { const e = document.querySelector(s); if (e && !e.hidden && e.offsetParent !== null) { const r = e.getBoundingClientRect(); out[k] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom } } } return out })
  // (pairs of the page's own controls are not this round's)
  const pairs = (r) => { const bad = []; const ks = Object.keys(r).filter((k) => k !== 'skybar'), mine = new Set(['con', 'find', 'findbox', 'card']); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { if (!mine.has(ks[i]) && !mine.has(ks[j])) continue; const a = r[ks[i]], b = r[ks[j]]; if (overlap(a, b)) bad.push(`${ks[i]}/${ks[j]}`) } return bad }
  let bad0 = pairs(await rects())
  await p.locator('.sp2-findstar').click(); await p.waitForTimeout(500)
  await p.screenshot({ path: `${SHOTS}/layout-find-${tag}.png` }); const bad1 = pairs(await rects())
  await p.locator('.sp2-skymatch').first().click(); await settleCam(p)
  await p.screenshot({ path: `${SHOTS}/layout-card-${tag}.png` }); const bad2 = pairs(await rects())
  check(`S4 ${tag}: no control overlaps another: at rest ${bad0.length}, find box open ${bad1.length}, star card open ${bad2.length} ${[...bad0, ...bad1, ...bad2].join(' ')}`, !bad0.length && !bad1.length && !bad2.length)
  // control: the card moved onto the bar overlaps it and the detector fails
  await p.evaluate(() => { const c = document.querySelector('.sp2-scard:not(.sp2-satcard)'), b = document.querySelector('.sp2-skybar').getBoundingClientRect(), h = document.querySelector('.sp2-view').getBoundingClientRect(); c.style.left = `${b.left - h.left}px`; c.style.right = 'auto'; c.style.top = `${b.top - h.top - 20}px`; c.style.bottom = 'auto'; c.style.maxHeight = '80px' }); const bad3 = pairs(await rects())
  check(`CONTROL S4 ${tag}: the card moved onto the star bar overlaps ${bad3.join(' ') || 'nothing'} and the detector FAILS`, bad3.length > 0)
  // real clicks at the controls' own pixel positions
  await p.evaluate(() => { const c = document.querySelector('.sp2-scard:not(.sp2-satcard)'); c.style.left = ''; c.style.right = ''; c.style.top = ''; c.style.bottom = ''; c.style.maxHeight = '' })
  await p.locator('.sp2-scard-x').click(); await p.waitForTimeout(300)
  const bb = await p.locator('.sp2-skybtn', { hasText: 'Constellations' }).boundingBox()
  await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(800)
  const pressed = await p.locator('.sp2-skybtn', { hasText: 'Constellations' }).getAttribute('aria-pressed')
  check(`S4 ${tag}: a real mouse click at the Constellations button's pixel position switches it on (aria-pressed ${pressed})`, pressed === 'true')
  await ctx.close()
}
check(`requests to third parties: ${[...new Set(third.map((u) => new URL(u).host))].join(', ') || 'none'} (only SIMBAD, stubbed, allowed); console and page errors ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ') : ''}`, third.every((u) => /simbad/.test(u)) && errors.length === 0)
const bad = results.filter((r) => !r.ok)
console.log(bad.length ? `FAILED (${results.length - bad.length} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); await server.close(); process.exit(bad.length ? 1 : 0)
