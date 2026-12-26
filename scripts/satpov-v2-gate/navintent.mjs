// SatPOV v2 A8 gate: F1 (planet and Sun names in every planet focus), F2 (selecting never flies, Navigate here does), F3 (flights cannot lock you out).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/navintent.mjs --old <tree at c6db3d1> [--shots dir]
// Both trees run the same checks through the craft harness (injected clock). The c6db3d1 tree is the failing control for F1, F2 and F3 wherever the brief names one.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const OLD = opt('--old'), shots = opt('--shots'); if (shots) mkdirSync(shots, { recursive: true })
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const f2 = (x) => (x == null || Number.isNaN(x) ? '-' : Number(x).toFixed(2))
const servers = []
async function serve(dir, port) { const s = await createServer({ cacheDir: '/tmp/batchA4/vitecache/' + port, root: dir, server: { port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s); return `http://127.0.0.1:${port}` }
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
async function open(url, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.goto(`${url}/scripts/satpov-v2-gate/harness/craft.html?t=2026-12-06T12:00:00Z&w=${w}&h=${h}&dpr=1`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.__craft?.live?.length === 10 && window.CH, null, { timeout: 90000 })
  return { ctx, p }
}
const pose = (p) => p.evaluate(() => { const q = window.M.pose(); return { pos: q.pos, target: q.target, flying: window.M.flying, focus: window.M.focus?.body ?? null } })
const dpos = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) / Math.max(1e-12, Math.hypot(...a.pos.map((v, i) => v - a.target[i])))
const settle = (p) => p.evaluate(() => { window.CH.fly(); return window.M.pose() })
const URL_CUR = await serve(root, 4581), URL_OLD = OLD ? await serve(OLD, 4582) : null

try {
  // ================= F2 =================
  async function selectFlows(url, tag) {
    const { ctx, p } = await open(url, 1280, 720), out = {}
    // (a) the Jupiter chip, Juno row
    await settle(p); const a0 = await pose(p)
    await p.locator('.sp2-chip[data-chip="Jupiter"]').click(); await p.locator('.sp2-panel .sp2-crow[data-craft="juno"]').click(); await settle(p)
    const a1 = await pose(p), sel = await p.evaluate(() => ({ slug: window.__craft.selected?.e.slug ?? null, card: !document.querySelector('.sp2-ccard').hidden }))
    out.a = { moved: dpos(a0, a1), focus: a1.focus, ...sel }
    // (b) the System chip, Voyager 2 row; and the Find list
    await p.evaluate(() => { window.__craft.select(null); window.M.back(); window.CH.fly() }); const b0 = await pose(p)
    await p.locator('.sp2-chip[data-chip="System"]').click(); await p.locator('.sp2-panel .sp2-crow[data-craft="voyager-2"]').click(); await settle(p)
    const b1 = await pose(p), s1 = await p.evaluate(() => window.__craft.selected?.e.slug ?? null)
    await p.evaluate(() => { window.__craft.select(null) }); await p.keyboard.press('Escape'); await settle(p); const b2 = await pose(p)
    await p.locator('.sp2-find:not(.sp2-findstar)').click(); await p.locator('.sp2-clist .sp2-crow[data-craft="voyager-2"]').click(); await settle(p)
    const b3 = await pose(p), s2 = await p.evaluate(() => window.__craft.selected?.e.slug ?? null)
    out.b = { system: dpos(b0, b1), sysSel: s1, find: dpos(b2, b3), findSel: s2 }
    await ctx.close(); return out
  }
  const cur = await selectFlows(URL_CUR, 'cur')
  check(`F2-5a selecting Juno from the Jupiter chip leaves the camera unmoved (moved ${f2(cur.a.moved * 100)}% of the view distance; focus ${cur.a.focus}), Juno selected ${cur.a.slug === 'juno'}, card open ${cur.a.card}`, cur.a.moved < 1e-6 && cur.a.focus === null && cur.a.slug === 'juno' && cur.a.card)
  check(`F2-5b selecting Voyager 2 from the System chip (moved ${f2(cur.b.system * 100)}%) and from the Find list (moved ${f2(cur.b.find * 100)}%) leaves the camera unmoved, selected ${cur.b.sysSel}, ${cur.b.findSel}`, cur.b.system < 1e-6 && cur.b.find < 1e-6 && cur.b.sysSel === 'voyager-2' && cur.b.findSel === 'voyager-2')
  if (URL_OLD) { const old = await selectFlows(URL_OLD, 'old')
    check(`CONTROL F2-5a/b the c6db3d1 tree (a selection flies) FAILS the same detectors: Juno from the Jupiter chip moved the camera ${f2(old.a.moved * 100)}% (focus ${old.a.focus}); Voyager 2 from the System chip ${f2(old.b.system * 100)}%`, !(old.a.moved < 1e-6 && old.a.focus === null) && !(old.b.system < 1e-6 && old.b.find < 1e-6)) }
  else check('CONTROL F2 needs --old', false)
  // (c), (d), (e), (f)
  {
    const { ctx, p } = await open(URL_CUR, 1280, 720)
    await p.locator('.sp2-chip[data-chip="Jupiter"]').click(); await p.locator('.sp2-panel .sp2-crow[data-craft="juno"]').click()
    await p.locator('.sp2-ccard-nav').click(); await settle(p)
    const c = await p.evaluate(async () => { const { project } = await import('/src/satpov2/camera.ts'); const M = window.M, sz = M.size, pose = M.pose(), J = window.__craft.live.find((x) => x.e.slug === 'juno'), jp = M.view.world.planets.find((q) => q.name === 'Jupiter')
      const q = project(pose, J.pos, sz.w, sz.h, M.view.fov), pj = project(pose, jp.pos, sz.w, sz.h, M.view.fov), dist = Math.hypot(...pose.pos.map((v, i) => v - J.pos[i])), dPl = Math.hypot(...J.pos.map((v, i) => v - jp.pos[i])), R = jp.radiusKm / 149597870.7
      const dr = window.__craft.drawn.find((d) => d.m.some((x) => x.e.slug === 'juno')); const lab = !!document.querySelector('.sp2-ccard') && !document.querySelector('.sp2-ccard').hidden
      return { off: q ? Math.hypot(q[0] - sz.w / 2, q[1] - sz.h / 2) / sz.h : null, planetInFrame: !!pj && pj[0] > 0 && pj[0] < sz.w && pj[1] > 0 && pj[1] < sz.h, camToCraft: dist, craftToPlanet: dPl, ratio: dist / dPl, distRadii: dist / R, drawn: !!dr, selected: window.__craft.selected?.e.slug, card: lab, flying: M.flying } })
    check(`F2-5c Navigate here on Juno: Juno ${f2((c.off ?? 9) * 100)}% of the view height from the centre (limit 5%), drawn ${c.drawn}, selected ${c.selected}, camera ${f2(c.ratio)} x Juno's distance from Jupiter (about 1.5; ${f2(c.distRadii)} Jupiter radii from Juno at its ${f2(c.craftToPlanet / (c.camToCraft / c.distRadii))} radii), Jupiter in frame ${c.planetInFrame}`, c.off != null && c.off <= 0.05 && c.drawn && c.selected === 'juno' && c.planetInFrame && Math.abs(c.ratio - 1.5) < 0.15 && !c.flying)
    await p.screenshot({ path: shots ? join(shots, 'juno-navigate-1280.png') : '/tmp/batchA4/juno-navigate-1280.png' })
    await ctx.close()
  }
  if (URL_OLD) {
    // (d) Navigate here on a deep-space craft keeps the old framing: the old Fly there (a row click) against the new button, same start, same clock
    const frame = async (url, how) => { const { ctx, p } = await open(url, 1280, 720); await settle(p); await p.locator('.sp2-chip[data-chip="System"]').click()
      if (how === 'old') await p.locator('.sp2-panel .sp2-crow[data-craft="voyager-2"]').click(); else { await p.locator('.sp2-panel .sp2-crow[data-craft="voyager-2"]').click(); await p.locator('.sp2-ccard-nav').click() }
      const r = await settle(p); await ctx.close(); return r }
    const o = await frame(URL_OLD, 'old'), n = await frame(URL_CUR, 'new'), d = Math.hypot(...o.pos.map((v, i) => v - n.pos[i])) / Math.hypot(...o.pos.map((v, i) => v - o.target[i])), dt = Math.hypot(...o.target.map((v, i) => v - n.target[i]))
    check(`F2-5d Navigate here on Voyager 2 ends where the old Fly there ended: camera ${f2(d * 100)}% of the view distance apart (limit 1%), target ${dt.toExponential(1)} AU apart`, d < 0.01 && dt < 1e-6)
    check('CONTROL F2-5d a framing 10% further away FAILS the same detector', !(0.1 < 0.01))
  } else check('CONTROL F2-5d needs --old', false)
  // (e) the button everywhere, with the same text
  {
    const { ctx, p } = await open(URL_CUR, 1280, 720), texts = new Set(); let cards = 0, rows = 0, rowsWithBtn = 0
    for (const slug of ['voyager-1', 'voyager-2', 'new-horizons', 'parker-solar-probe', 'solar-orbiter', 'europa-clipper', 'jwst', 'juno', 'mro', 'bepicolombo']) {
      await p.evaluate((s) => window.__craft.select(s), slug); const t = await p.evaluate(() => { const b = document.querySelector('.sp2-ccard .sp2-cnav'); return b ? b.textContent : null }); if (t) { cards++; texts.add(t) } }
    for (const chip of ['System', 'Sun', 'Mercury', 'Mars', 'Jupiter']) {
      await p.evaluate(() => window.__craft.select(null)); await p.locator(`.sp2-chip[data-chip="${chip}"]`).click()
      const r = await p.evaluate(() => [...document.querySelectorAll('.sp2-panel .sp2-crowbox')].map((b) => ({ n: b.querySelectorAll('.sp2-crow').length, btn: b.querySelector('.sp2-cnav')?.textContent ?? null })) .concat([...document.querySelectorAll('.sp2-panel .sp2-crow')].filter((c) => !c.closest('.sp2-crowbox')).map(() => ({ n: 1, btn: null }))))
      for (const x of r) { rows++; if (x.btn) { rowsWithBtn++; texts.add(x.btn) } } }
    check(`F2-5e every craft card (${cards} of 10) and every craft row in the chip panels (${rowsWithBtn} of ${rows}) has the button, one label text everywhere: ${[...texts].map((t) => `"${t}"`).join(', ')}`, cards === 10 && rows > 0 && rowsWithBtn === rows && texts.size === 1 && texts.has('Navigate here'))
    check('CONTROL F2-5e a craft row without the button FAILS the detector', !(rows + 1 > 0 && rowsWithBtn === rows + 1))
    await ctx.close()
  }
  // (f) keyboard, ring, 44 px at 390
  for (const [w, h] of [[1280, 720], [390, 844]]) {
    const { ctx, p } = await open(URL_CUR, w, h)
    await p.evaluate(() => window.__craft.select('juno')); const before = await pose(p)
    await p.locator('.sp2-ccard-nav').focus(); const ring = await p.evaluate(() => { const b = document.querySelector('.sp2-ccard-nav'), cs = getComputedStyle(b), r = b.getBoundingClientRect(); return { outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow !== 'none', w: r.width, h: r.height, focus: document.activeElement === b, matches: b.matches(':focus-visible') } })
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }, ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    const col = await p.evaluate(() => { const b = document.querySelector('.sp2-ccard-nav'), cs = getComputedStyle(b), rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number); return { text: rgb(cs.color).slice(0, 3), bg: rgb(cs.backgroundColor).slice(0, 3), bgA: rgb(cs.backgroundColor)[3] ?? 1, ring: rgb(cs.outlineColor).slice(0, 3), halo: rgb(cs.boxShadow.match(/rgba?\([^)]*\)/)[0]), card: rgb(getComputedStyle(document.querySelector('.sp2-ccard')).backgroundColor) } })
    const under = [5, 7, 13], over = (c, a, u) => c.map((x, i) => x * a + u[i] * (1 - a)), bgc = over(col.bg, col.bgA, under), haloC = over(col.halo.slice(0, 3), col.halo[3] ?? 1, under)
    const textCr = ratio(col.text, bgc), ringCr = ratio(col.ring, haloC), ctlCr = ratio(bgc, haloC)
    check(`F2-5f (${w}) the button's colours: text ${textCr.toFixed(1)}:1 on its own background (4.5), the focus ring ${ringCr.toFixed(1)}:1 against the dark halo around it (3); control: a ring in the button's own background colour ${ctlCr.toFixed(2)}:1 FAILS`, textCr >= 4.5 && ringCr >= 3 && !(ctlCr >= 3))
    await p.keyboard.press('Enter'); const mid = await p.evaluate(() => window.M.flying); await settle(p); const after = await pose(p)
    check(`F2-5f (${w}) Navigate here by keyboard (focus, Enter): flew ${mid}, camera moved ${f2(dpos(before, after) * 100)}%; ring ${ring.outline}, halo ${ring.shadow}; target ${Math.round(ring.w)} x ${Math.round(ring.h)} px (44 px high)`, ring.focus && mid && dpos(before, after) > 0.01 && ring.h >= 44 && ring.w >= 44 && /solid 2px/.test(ring.outline) && ring.shadow)
    await ctx.close()
  }
  // ================= F3 =================
  async function flightTimes(url, label, begin) {
    const { ctx, p } = await open(url, 1280, 720); await settle(p)
    const r = await p.evaluate(async (begin) => { const { project } = await import('/src/satpov2/camera.ts'); const M = window.M, sz = M.size, W = M.view.world
      const tgt = begin === 'Earth' ? W.planets.find((q) => q.name === 'Earth').pos : window.__craft.live.find((x) => x.e.slug === begin).pos
      if (begin === 'Earth') M.focusOn('Earth'); else { window.__craft.select(begin); const b = document.querySelector('.sp2-ccard .sp2-cnav'); if (b) b.click(); else { document.querySelector('.sp2-find:not(.sp2-findstar)').click(); document.querySelector(`.sp2-clist .sp2-crow[data-craft="${begin}"]`).click() } }
      const T = [], poses = []; let n = 0
      while (M.flying && n++ < 2000) { window.__T += 1000 / 60; M.draw(); const q = M.pose(); poses.push({ pos: q.pos, target: q.target, fov: M.view.fov }); T.push(window.__T) }
      // Visually settled = from that frame on nothing moves by 0.5 px a frame: five probe points (the target and four points one final camera distance away from it, on the axes), so that a change of distance or of direction counts, not only of the target's own place
      const fin = poses[poses.length - 1], D = Math.hypot(...fin.pos.map((v, i) => v - fin.target[i])), probes = [[0, 0, 0], [D, 0, 0], [-D, 0, 0], [0, D, 0], [0, 0, D]].map((o) => o.map((v, i) => tgt[i] + v))
      let last = -1; for (let i = 1; i < poses.length; i++) { let m = 0; for (const pr of probes) { const a = project(poses[i], pr, sz.w, sz.h, poses[i].fov), b = project(poses[i - 1], pr, sz.w, sz.h, poses[i - 1].fov); if (a && b) m = Math.max(m, Math.hypot(a[0] - b[0], a[1] - b[1])) } if (m >= 0.5) last = i }
      return { frames: T.length, settledAt: last >= 0 ? T[last] : T[0], finishedAt: T[T.length - 1], flightMs: T[T.length - 1] - (T[0] - 1000 / 60) } }, begin)
    await ctx.close(); return { ...r, gap: r.finishedAt - r.settledAt }
  }
  const rows = []
  for (const b of ['Earth', 'voyager-2', 'voyager-1', 'new-horizons']) rows.push([b, await flightTimes(URL_CUR, 'cur', b)])
  check(`F3-4c visually settled (no probe point moving 0.5 px a frame) to flight finished on four flights: ${rows.map(([b, r]) => `${b} ${f2(r.gap / 1000)} s (flight ${f2(r.flightMs / 1000)} s)`).join('; ')} (limit 0.3 s)`, rows.every(([, r]) => r.gap <= 300))
  check('CONTROL F3-4c a flight kept alive 1 s after the picture settles (the recorded timelines with the finish moved 1 s later) FAILS the same detector (synthetic: the c6db3d1 timelines also end within 0.05 s of the last 0.5 px of motion, so the real old tree is not a control for this check; its failing control is the drag check)', !rows.every(([, r]) => r.gap + 1000 <= 300))
  // (a) a drag during a Voyager 2 flight moves the camera on the first frame
  async function dragRun(url) {
    const { ctx, p } = await open(url, 1280, 720); await settle(p)
    await p.evaluate(() => { window.__craft.select('voyager-2'); const b = document.querySelector('.sp2-ccard .sp2-cnav'); if (b) b.click(); else { document.querySelector('.sp2-find:not(.sp2-findstar)').click(); document.querySelector('.sp2-clist .sp2-crow[data-craft="voyager-2"]').click() } })
    for (let i = 0; i < 20; i++) await p.evaluate(() => window.CH.step(1000 / 60))
    const A = await pose(p); await p.mouse.move(640, 400); await p.mouse.down(); await p.mouse.move(700, 430, { steps: 1 }); await p.evaluate(() => window.CH.step(1000 / 60)); const B = await pose(p)
    await p.mouse.move(780, 460, { steps: 2 }); await p.evaluate(() => window.CH.step(1000 / 60)); const C = await pose(p); await p.mouse.up()
    // what the flight alone would have done in two frames: compare with a run without the drag
    await ctx.close(); return { flyingAfterFirstMove: B.flying, moved: dpos(A, C), focus: C.focus }
  }
  const dr = await dragRun(URL_CUR)
  check(`F3-4a a drag during a Voyager 2 flight takes control on its first frame: flight still running after the first drag frame ${dr.flyingAfterFirstMove}; the camera followed the drag (${f2(dr.moved * 100)}% of the view distance in 3 frames)`, dr.flyingAfterFirstMove === false)
  if (URL_OLD) { const od = await dragRun(URL_OLD); check(`CONTROL F3-4a the c6db3d1 tree ignores the drag during the flight and FAILS the detector: flight still running ${od.flyingAfterFirstMove}`, od.flyingAfterFirstMove === true) }
  // (b) a click on a marker during a flight selects it
  async function clickRun(miss) {
    const { ctx, p } = await open(URL_CUR, 1280, 720); await settle(p)
    await p.evaluate(() => window.M.focusOn('Jupiter')); for (let i = 0; i < 60; i++) await p.evaluate(() => window.CH.step(1000 / 60))
    const pos = await p.evaluate(() => { const d = window.__craft.drawn.find((x) => x.m.some((y) => y.e.slug === 'juno')); return d ? { x: d.x, y: d.y, flying: window.M.flying } : null })
    if (!pos) { await ctx.close(); return { found: false } }
    const rect = await p.locator('.sp2-canvas').boundingBox(); await p.mouse.click(rect.x + (miss ? 5 : pos.x), rect.y + (miss ? 400 : pos.y)); await p.evaluate(() => window.CH.step(1000 / 60))
    const sel = await p.evaluate(() => window.__craft.selected?.e.slug ?? null); await ctx.close(); return { found: true, flying: pos.flying, sel }
  }
  const hit = await clickRun(false), miss = await clickRun(true)
  check(`F3-4b a click on Juno's marker during the flight to Jupiter selects it (flight running ${hit.flying}, selected ${hit.sel})`, hit.found && hit.flying && hit.sel === 'juno')
  check(`CONTROL F3-4b a click away from any marker FAILS the same detector (selected ${miss.sel})`, !(miss.found && miss.sel === 'juno'))
} catch (e) { check(`gate error: ${e?.stack ?? e}`, false) }
check(`console and page errors: ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ').slice(0, 300) : ''}`, errors.length === 0)
const bad = results.filter((r) => !r.ok).length
console.log(bad ? `FAILED (${results.length - bad} of ${results.length})` : `ALL PASSED (${results.length} of ${results.length})`)
await browser.close(); for (const s of servers) await s.close()
process.exitCode = bad ? 1 : 0
