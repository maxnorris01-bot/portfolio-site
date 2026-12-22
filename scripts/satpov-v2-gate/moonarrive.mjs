// SatPOV v2 A17d D4 report (no pass or fail): the camera's sweep about the destination, from the start of travel to landing, for Navigate here flights to the moons (from the host's landed view and from the system view).
// Per flight: the total azimuth and elevation swept by the camera about the destination's centre (sums of the per-frame changes, ecliptic axes of the viewer), their net change, the largest turn of the view direction between two frames,
// and whether the view direction flips (more than 30 degrees in one frame). Real page code through harness/moonfly.html with the injected clock (16 ms frames).
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/moonarrive.mjs [--only Titan,Mimas] [--from system|host|both]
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
const s = await createServer({ cacheDir: '/tmp/a17d/vitecache/arrive' + (OLD ? 'old' : ''), root: dir, server: { port: OLD ? 4716 : 4715, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
const PORT = OLD ? 4716 : 4715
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

const near = 0
const FROM = opt('--from') ?? 'both'
const flight = async (p, name) => {
  await p.evaluate((n) => window.M.focusOn(n), name) // a table moon is read from its host's file first, then the flight starts
  await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.M.flying }, null, { timeout: 40000, polling: 100 })
  return p.evaluate((name) => {
  const M = window.M, rows = []
  const cen = () => { const g = M.mgDev?.(); const s = M.view.world.satellites.find((q) => q.name === name); return (g && g.pos(name)) || s.pos }
  for (let i = 0; i < 3000; i++) {
    window.__T += 16; M.draw()
    if (!M.flying && i > 2) break
    const pl = M.plan?.(); const P = M.pose(), c = cen(), d = [P.pos[0] - c[0], P.pos[1] - c[1], P.pos[2] - c[2]], f = [P.target[0] - P.pos[0], P.target[1] - P.pos[1], P.target[2] - P.pos[2]]
    rows.push({ t: i * 16, az: Math.atan2(d[2], d[0]), el: Math.asin(d[1] / Math.hypot(...d)), f: f.map((x) => x / Math.hypot(...f)), r: Math.hypot(...d), travel: !!pl && i * 16 >= pl.pan + pl.hold, plan: pl ? [pl.pan, pl.hold, pl.travel] : null })
  }
  return rows
}, name)
}
const analyse = (rows) => {
  const tr = rows.filter((r) => r.travel); if (tr.length < 3) return null
  let az = 0, el = 0, turn = 0, flip = false
  for (let i = 1; i < tr.length; i++) {
    let da = tr[i].az - tr[i - 1].az; da = Math.atan2(Math.sin(da), Math.cos(da)); az += Math.abs(da); el += Math.abs(tr[i].el - tr[i - 1].el)
    const a = tr[i].f, b = tr[i - 1].f, ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI; turn = Math.max(turn, ang); if (ang > 30) flip = true
  }
  const d = (x, y) => { let q = y - x; q = Math.atan2(Math.sin(q), Math.cos(q)); return Math.abs(q) * 180 / Math.PI }
  let pan = 0, panMax = 0; const pr = rows.filter((r) => !r.travel)
  for (let i = 1; i < pr.length; i++) { const a = pr[i].f, b = pr[i - 1].f, ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI; pan += ang; panMax = Math.max(panMax, ang) }
  return { panAndHoldTurnTotalDeg: +pan.toFixed(1), panAndHoldMaxTurnDegPerFrame: +panMax.toFixed(3), frames: tr.length, azSweep: +(az * 180 / Math.PI).toFixed(2), elSweep: +(el * 180 / Math.PI).toFixed(2), azNet: +d(tr[0].az, tr[tr.length - 1].az).toFixed(2), elNet: +(Math.abs(tr[tr.length - 1].el - tr[0].el) * 180 / Math.PI).toFixed(2), maxTurnDegPerFrame: +turn.toFixed(3), flip, startDistanceAU: +tr[0].r.toFixed(3), plan: rows[0].plan }
}
const table = []
try {
  const { ctx, p } = await open()
  for (const name of ALL) {
    for (const from of FROM === 'both' ? ['system', 'host'] : [FROM]) {
      if (from === 'host' && name === 'Moon') continue
      await p.keyboard.press('Escape'); await p.evaluate(() => window.M.reset()); await frames(p, 3)
      if (from === 'host') { await p.evaluate((h) => window.M.focusOn(h), HOST[name]); await settle(p); await frames(p, 3) }
      const rows = await flight(p, name), a = analyse(rows)
      table.push({ moon: name, from: from === 'host' ? HOST[name] : 'system', ...a }); console.log(JSON.stringify(table[table.length - 1]))
    }
  }
  await ctx.close()
} catch (e) { console.log('FAILED', String(e).slice(0, 200)) }
const big = table.filter((r) => r.azSweep > 10 || r.elSweep > 10 || r.flip)
console.log(`\n${table.length} flights; sweep above 10 degrees or a flip: ${big.length}${big.length ? ' (' + big.map((r) => `${r.moon} from ${r.from}: az ${r.azSweep}, el ${r.elSweep}, flip ${r.flip}`).join('; ') + ')' : ''}; largest azimuth sweep ${Math.max(...table.map((r) => r.azSweep))}, elevation ${Math.max(...table.map((r) => r.elSweep))}, largest per-frame turn in the travel ${Math.max(...table.map((r) => r.maxTurnDegPerFrame))} degrees; in the pan and hold ${Math.max(...table.map((r) => r.panAndHoldMaxTurnDegPerFrame))} degrees per frame`)
await browser.close(); for (const sv of servers) await sv.close()
