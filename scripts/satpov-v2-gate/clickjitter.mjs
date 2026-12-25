// SatPOV v2 A17d D1/D2 gate: a click after hovering a moon's name or a planet's marker or name selects it when the pointer drifts 0 to 9 css px between press and release (and with a 1 px wiggle between hover and press);
// a drag of 12 px or more selects nothing and turns the view; selecting never flies the camera. Real mouse events (Playwright) on the real page code through harness/moonfly.html. With the A17d trace patch applied (not committed)
// the page's own record of each press is read as well. --old <tree at ce83989>: the control; the checks for the reproduced cause must FAIL there.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/clickjitter.mjs [--old <tree>] [--only Titan,Mimas] [--trace <out.json>]
import { createRequire } from 'node:module'
import { readFileSync, copyFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { execSync } from 'node:child_process'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined), OLD = opt('--old'), ONLY = opt('--only')?.split(','), SKIPPERF = args.includes('--skip-perf')
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1'
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const results = [], errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`) }
const man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const TABLE = Object.fromEntries(man.parents.flatMap((p) => p.moons.map((m, i) => [m.name, [p.parent, i]])))
const HOST = { Moon: 'Earth', Io: 'Jupiter', Europa: 'Jupiter', Ganymede: 'Jupiter', Callisto: 'Jupiter', ...Object.fromEntries(Object.entries(TABLE).map(([n, [h]]) => [n, h])) }
const ALL = Object.keys(HOST).filter((n) => !ONLY || ONLY.includes(n))
/** The file's own offset of a table moon from its host (AU, v2 axes) at ms: cubic Hermite, as the file's format says. */
function truth(name, ms) {
  const [host, mi] = TABLE[name], b = tables[host], dv = new DataView(b.buffer, b.byteOffset, b.byteLength), n = dv.getUint32(8, true), t0 = dv.getFloat64(16, true), h = dv.getFloat64(24, true)
  const col = (k, i) => dv.getFloat64(32 + 8 * (n * (6 * mi + k) + i), true), u = (ms / 1000 - t0) / h, i = Math.min(Math.floor(u), n - 2), s = u - i, s2 = s * s, s3 = s2 * s
  const a = 2 * s3 - 3 * s2 + 1, bb = s3 - 2 * s2 + s, c = -2 * s3 + 3 * s2, e = s3 - s2, p = [0, 1, 2].map((k) => a * col(k, i) + bb * h * col(k + 3, i) + c * col(k, i + 1) + e * h * col(k + 3, i + 1)), AU = 149597870.7
  return [p[0] / AU, p[2] / AU, -p[1] / AU]
}
const servers = []
const dir = OLD ?? root
if (OLD) for (const f of ['moonfly.html', 'moonfly-harness.js']) copyFileSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${OLD}/scripts/satpov-v2-gate/harness/${f}`)
const s = await createServer({ cacheDir: '/tmp/a17d/vitecache/click' + (OLD ? 'old' : ''), root: dir, server: { port: OLD ? 4712 : 4711, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
const PORT = OLD ? 4712 : 4711
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const OURS = (t) => !/Failed to load resource|blocked by CORS|glow-o7|ERR_FAILED|net::/.test(t)
const T0 = '2026-12-20T12:00:00Z', W = 1280, H = 720
async function open(w = W, h = H, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`page: ${e}`)); p.on('console', (m) => { if (m.type() === 'error' && OURS(m.text())) errors.push(`console: ${m.text()}`) })
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:${PORT}/scripts/satpov-v2-gate/harness/moonfly.html?t=${T0}&w=${w}&h=${h}`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.SH && window.M && window.TRUE, null, { timeout: 90000 })
  await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.__craft?.live?.length >= 10 }, null, { timeout: 90000, polling: 300 }).catch(() => {})
  return { ctx, p }
}
/** Run the injected clock until the flight ends (coarse steps: the flight's own settle rule ends it), then a few frames. */
const settle = (p, step = 120) => p.evaluate((st) => { for (let i = 0; i < 400 && window.M.flying; i++) { window.__T += st; window.M.draw() } for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } return !window.M.flying }, step)
const frames = (p, n = 3) => p.evaluate((n) => { for (let i = 0; i < n; i++) { window.__T += 16; window.M.draw() } }, n)
/** Put the camera on the host so the moon's marker is on screen and clear of the host's disc; returns its screen position. */
async function place(p, name) {
  const host = HOST[name]
  await p.evaluate((h) => { window.M.focusOn(h) }, host); await settle(p)
  await p.waitForFunction((n) => { window.__T += 16; window.M.draw(); return window.M.view.world.satellites.some((q) => q.name === n) }, name, { timeout: 40000, polling: 200 }).catch(() => {})
  const off = await p.evaluate(({ name, host }) => { const s = window.M.view.world.satellites.find((q) => q.name === name), hp = window.M.view.world.planets.find((q) => q.name === host); return Math.hypot(s.pos[0] - hp.pos[0], s.pos[1] - hp.pos[1], s.pos[2] - hp.pos[2]) / (hp.radiusKm / 149597870.7) }, { name, host })
  for (const k of [2.5, 4, 1.8]) for (let i = 0; i < 12; i++) {
    await p.evaluate(({ host, d }) => { window.M.focusAt(host, d); window.SH.fly() }, { host, d: Math.max(4, off * k) })
    for (let j = 0; j < i; j++) { await p.evaluate(() => { window.M.turn(0.55); window.M.draw() }) }
    await frames(p, 2)
    const q = await p.evaluate(({ name, host }) => {
      const M = window.M, { w, h } = M.size, s = M.view.world.satellites.find((x) => x.name === name), P = M.pose(), hp = M.view.world.planets.find((x) => x.name === host).pos, rH = M.view.world.planets.find((x) => x.name === host).radiusKm / 149597870.7
      const n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), pr = (pos) => { const v = sub(pos, P.pos), z = dot(v, f); return z <= 0 ? null : [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2), z] }
      const a = pr(s.pos), b = pr(hp); if (!a || !b) return null
      const hr = (rH / b[2]) * (h / 2) / tn // the host's disc radius in px
      const clear = Math.hypot(a[0] - b[0], a[1] - b[1]) > 1.3 * hr + 14 || a[2] < b[2] - rH
      return a[0] > 70 && a[0] < w - 70 && a[1] > 130 && a[1] < h - 70 && clear ? a : null
    }, { name, host })
    if (q) return q
  }
  return null
}
const phaseOf = (p) => p.evaluate(() => { const pl = window.M.plan?.(); return pl ? { pan: pl.pan, hold: pl.hold, travel: pl.travel, total: pl.total } : null })
const home = (p) => p.evaluate(() => !window.M.focus && !window.M.flying && document.querySelector('.sp2-back')?.hidden === true)
const back = async (p) => { await p.locator('.sp2-back').click(); await settle(p) }

const near = (v, w, tol) => v != null && Math.abs(v - w) <= tol
const TRACEOUT = opt('--trace')
const title = (p) => p.evaluate(() => document.querySelector('.sp2-panel:not([hidden]) .sp2-panel-title')?.textContent ?? null)
const nameBox = (p, name) => p.evaluate((name) => { const e = [...document.querySelectorAll('.sp2-pname')].find((x) => x.textContent === name && !x.hidden); if (!e) return null; const r = e.getBoundingClientRect(), h = document.getElementById('host').getBoundingClientRect(); return [r.left - h.left, r.top - h.top, r.right - h.left, r.bottom - h.top] }, name)
/** the viewer's own screen position of a target (a satellite or a planet) */
const where = (p, name) => p.evaluate((name) => {
  const M = window.M, { w, h } = M.size, P = M.pose(), n = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l) }, sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const f = n(sub(P.target, P.pos)), rt = n(cr(f, P.up ?? [0, 1, 0])), up = cr(rt, f), tn = Math.tan(Math.PI / 6), W = M.view.world, t = [...W.planets, ...W.satellites].find((q) => q.name === name)
  const v = sub(t.pos, P.pos), z = dot(v, f); return z <= 0 ? null : [w / 2 + (dot(v, rt) / z / tn) * (h / 2), h / 2 - (dot(v, up) / z / tn) * (h / 2)]
}, name)
const label = (p) => p.evaluate(() => { const e = document.querySelector('.sp2-label'); return e && !e.hidden ? e.textContent : null })
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7]]
let seq = 0
/** hover at (hx, hy), optional 1 px wiggle, press, `jit` px of drift in `steps` moves, release. */
async function trial(p, name, aim, jit, steps, wiggle) {
  await p.keyboard.press('Escape'); await p.mouse.move(W - 5, 5); await frames(p, 3) // the info box closed first: the names keep clear of it, so they move when it goes
  const [hx, hy] = await aim()
  await p.evaluate(() => { window.__trace = [] })
  await p.mouse.move(hx, hy); await frames(p, 2)
  const hovered = await label(p)
  let x = hx, y = hy
  if (wiggle) { x += 1; await p.mouse.move(x, y); await frames(p, 1) }
  const [dx, dy] = DIRS[seq++ % DIRS.length], p0 = await p.evaluate(() => JSON.stringify(window.M.pose()))
  await p.mouse.down()
  for (let k = 1; k <= steps; k++) await p.mouse.move(x + (dx * jit * k) / steps, y + (dy * jit * k) / steps)
  await p.mouse.up(); await frames(p, 3)
  const t = await title(p), tr = await p.evaluate(() => window.__trace ?? null)
  return { name, jit, steps, wiggle, hovered: hovered === name, selected: t === name, got: t, flew: await p.evaluate(() => window.M.flying), turned: (await p.evaluate(() => JSON.stringify(window.M.pose()))) !== p0, trace: tr }
}
const out = [], JIT = [0, 2, 4, 6, 8, 9], DRAG = [12, 20]
try {
  const { ctx, p } = await open()
  for (const name of ALL) {
    await p.keyboard.press('Escape'); await p.evaluate(() => window.M.reset()); await frames(p, 2)
    const q = await place(p, name)
    if (!q) { out.push({ name, jit: -1, placed: false }); continue }
    const plan = [...JIT.map((j, i) => [j, 2 + (i % 3), false]), [0, 3, true], [6, 3, true], ...DRAG.map((j) => [j, 3, false])]
    for (const [jit, steps, wig] of plan) {
      let useName = false
      const aim = async () => { const nb = await nameBox(p, name), me = await where(p, name); useName = !!nb && Math.hypot((nb[0] + nb[2]) / 2 - me[0], (nb[1] + nb[3]) / 2 - me[1]) > 26; return useName ? [(nb[0] + nb[2]) / 2, (nb[1] + nb[3]) / 2] : me }
      const r = await trial(p, name, aim, jit, steps, wig); r.onName = useName; r.kind = 'moon'; out.push(r)
      if (jit >= 12 || r.turned) await place(p, name)
    }
    console.log(name, out.filter((r) => r.name === name).map((r) => `${r.jit}${r.wiggle ? 'w' : ''}:${r.selected ? 'S' : r.turned ? 't' : '-'}`).join(' '))
  }
  // planets and the Sun, system view
  await p.keyboard.press('Escape'); await p.evaluate(() => window.M.reset()); await frames(p, 3)
  const planets = await p.evaluate(() => window.M.view.world.planets.map((q) => q.name))
  for (const name of planets.filter((n) => !ONLY || ONLY.includes(n))) {
    for (const [jit, steps, wig, mode] of [[0, 2, false, 'marker'], [4, 3, false, 'marker'], [9, 4, false, 'marker'], [0, 2, true, 'marker'], [0, 2, false, 'name'], [4, 3, false, 'name'], [9, 4, false, 'name'], [12, 3, false, 'marker']]) {
      await p.keyboard.press('Escape'); await p.mouse.move(W - 5, 5); await p.evaluate(() => window.M.reset()); await frames(p, 4)
      const nb0 = await nameBox(p, name); if (mode === 'name' && !nb0) continue
      const aim = async () => { const me = await where(p, name), nb = await nameBox(p, name); return mode === 'name' && nb ? [(nb[0] + nb[2]) / 2, (nb[1] + nb[3]) / 2] : me }
      const r = await trial(p, name, aim, jit, steps, wig); r.kind = 'planet-' + mode; r.onName = mode === 'name'; out.push(r)
    }
    console.log(name, out.filter((r) => r.name === name && r.kind.startsWith('planet')).map((r) => `${r.kind.slice(7, 8)}${r.jit}${r.wiggle ? 'w' : ''}:${r.selected ? 'S' : r.turned ? 't' : '-'}`).join(' '))
  }
  await ctx.close()
} catch (e) { check(`clickjitter ran: ${String(e).slice(0, 200)}`, false) }
if (TRACEOUT) (await import('node:fs')).writeFileSync(TRACEOUT, JSON.stringify(out))
const by = (f) => out.filter(f), cnt = (rs) => `${rs.filter((r) => r.selected).length}/${rs.length}`
const table = (kind) => [...new Set(out.filter((r) => r.kind === kind && r.jit >= 0).map((r) => `${r.jit}${r.wiggle ? 'w' : ''}`))].map((k) => `${k} px ${cnt(by((r) => r.kind === kind && `${r.jit}${r.wiggle ? 'w' : ''}` === k))}`).join(', ')
console.log('moons selected after hover, by jitter:', table('moon')); console.log('planet markers:', table('planet-marker')); console.log('planet names:', table('planet-name'))
const clicks = (kind) => by((r) => r.kind.startsWith(kind) && r.jit >= 0 && r.jit <= 9), drags = by((r) => r.jit >= 12)
check(`all moons select with 0 to 9 px of jitter after hover, and with a 1 px wiggle (${cnt(clicks('moon'))}; failing: ${[...new Set(clicks('moon').filter((r) => !r.selected).map((r) => `${r.name}@${r.jit}`))].slice(0, 12).join(', ') || 'none'})`, clicks('moon').length > 0 && clicks('moon').every((r) => r.selected))
check(`planet markers select with 0 to 9 px of jitter (${cnt(clicks('planet-marker'))}; failing: ${[...new Set(clicks('planet-marker').filter((r) => !r.selected).map((r) => `${r.name}@${r.jit}`))].join(', ') || 'none'})`, clicks('planet-marker').length > 0 && clicks('planet-marker').every((r) => r.selected))
check(`planet names select with 0 to 9 px of jitter (${cnt(clicks('planet-name'))}; failing: ${[...new Set(clicks('planet-name').filter((r) => !r.selected).map((r) => `${r.name}@${r.jit}`))].join(', ') || 'none'})`, clicks('planet-name').length > 0 && clicks('planet-name').every((r) => r.selected))
check(`selecting never flies the camera (flights seen: ${out.filter((r) => r.flew && r.jit >= 0 && r.jit <= 9).length})`, out.every((r) => !(r.flew && r.jit >= 0 && r.jit <= 9)))
check(`drags of 12 px or more select nothing and turn the view (${drags.length} drags; selected: ${drags.filter((r) => r.selected).length}; turned: ${drags.filter((r) => r.turned).length})`, drags.length > 0 && drags.every((r) => !r.selected && r.turned))
check(`no console or page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close(); for (const sv of servers) await sv.close()
const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length} of ${results.length} checks passed`); process.exit(bad.length ? 1 : 0)
