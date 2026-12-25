// SatPOV v2 A18 R7: frame time of the landed views, on three trees side by side (headless software GL: RELATIVE numbers only, not a device's frame rate).
//   PLAYWRIGHT_DIR=... node scripts/satpov-v2-gate/perf3.mjs --trees 7b7c42e=/tmp/a18/w-7b7c42e,25f8a8c=/tmp/a18/w-25f8a8c,head=. [--runs 3] [--frames 100] [--json file] [--load 2]
// Scenes (landed): Mars, Saturn, Jupiter with Show moons on, Earth. Each sample is one draw followed by gl.finish() on the harness's injected clock; the first 5 of each series are dropped.
// Per run and scene: median, 5th percentile (the fast end), 95th percentile (the boundary of the slowest 5%) and the mean of the slowest 5%. Runs are interleaved (run 1 of every tree, then run 2 ...), each started with the 1-minute load
// under --load (default 2; waits up to 30 minutes, else goes on and says so). Limit (owner, R7): the slowest 5% of frames (mean of the slowest 5%) of a tree no more than 10% worse than the first tree's, per scene, over the three runs' medians.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const root = process.cwd(), args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const TREES = opt('--trees').split(',').map((s) => { const [label, path] = s.split('='); return { label, dir: path === '.' ? root : path } }), RUNS = +opt('--runs', 3), WARM = args.includes('--warm'), FR = +opt('--frames', 100), LOADMAX = +opt('--load', 2)
const DIR = process.env.MOONS_DIR ?? '/tmp/batchB1a/stage/moons/v1', man = JSON.parse(readFileSync(`${DIR}/manifest.json`, 'utf8')), tables = Object.fromEntries(man.parents.map((p) => [p.parent, gunzipSync(readFileSync(`${DIR}/${p.file}`))]))
const loadNow = () => Number(execSync('uptime').toString().match(/averages?: ([\d.]+)/)[1])
const waitLoad = async () => { const t0 = Date.now(); while (loadNow() >= LOADMAX && Date.now() - t0 < 30 * 60 * 1000) await new Promise((r) => setTimeout(r, 15000)); return loadNow() }
const servers = []
let port = 4810
for (const t of TREES) {
  if (t.dir !== root) { mkdirSync(`${t.dir}/scripts/satpov-v2-gate/harness`, { recursive: true }); for (const f of ['moonfly.html', 'moonfly-harness.js', 'select-harness.js', 'select.html']) copyFileSync(`${root}/scripts/satpov-v2-gate/harness/${f}`, `${t.dir}/scripts/satpov-v2-gate/harness/${f}`) }
  t.port = port++
  const s = await createServer({ cacheDir: `/tmp/a18/vitecache/perf-${t.label}`, root: t.dir, server: { port: t.port, strictPort: true, host: '127.0.0.1', watch: null, hmr: false }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await s.listen(); servers.push(s)
}
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const SCENES = [{ id: 'Mars' }, { id: 'Saturn' }, { id: 'Jupiter (moons shown)', body: 'Jupiter', moons: true }, { id: 'Earth' }]
const errors = []
async function open(t, warm) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(`${t.label} page: ${e}`))
  await p.route('**/moons/v1/**', (r) => {
    const path = new URL(r.request().url()).pathname.replace(/^.*\/moons\/v1\//, '')
    if (path === 'manifest.json') return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(`${DIR}/manifest.json`) })
    const f = man.parents.find((q) => q.file === path)
    return f ? r.fulfill({ status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: tables[f.parent] }) : r.fulfill({ status: 404, body: '' })
  })
  await p.goto(`http://127.0.0.1:${t.port}/scripts/satpov-v2-gate/harness/moonfly.html?t=2026-12-20T12:00:00Z&w=1280&h=720`, { waitUntil: 'load' })
  await p.waitForFunction(() => window.M && window.__T !== undefined, null, { timeout: 90000 })
  // as moonfly.mjs: draw until the craft layer has loaded its tables (the shipped page has them); a tree without the layer is not waited for long
  const craftOk = await p.waitForFunction(() => { window.__T += 16; window.M.draw(); return window.__craft?.live?.length >= 10 }, null, { timeout: 40000, polling: 300 }).then(() => true).catch(() => false)
  t.craft = craftOk
  // warm: visit a few moons first (a tree without moons ignores this), as a person would: the moon globes and textures are then loaded and stay so
  if (warm) for (const b of ['Titan', 'Moon', 'Io']) { try { await p.evaluate((n) => window.M.focusOn(n), b); await settle(p); for (let i = 0; i < 8; i++) await p.evaluate(() => { window.__T += 16; window.M.draw() }); await p.evaluate(() => window.M.reset()); await settle(p) } catch { /* no such body in this tree */ } }
  return { ctx, p }
}
var settle = (p) => p.evaluate(() => { for (let i = 0; i < 400 && window.M.flying; i++) { window.__T += 120; window.M.draw() } for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } return !window.M.flying })
const series = (p, n) => p.evaluate((n) => { const gl = window.M.view.renderer.getContext(), out = []; for (let i = 0; i < n; i++) { window.__T += 16; const t = performance.now(); window.M.draw(); gl.finish(); out.push(performance.now() - t) } return out }, n)
const q = (a, f) => a[Math.min(a.length - 1, Math.floor(f * a.length))]
const stats = (xs) => { const a = xs.slice(5).sort((u, v) => u - v), k = Math.max(1, Math.ceil(a.length * 0.05)); return { n: a.length, median: q(a, 0.5), p5: q(a, 0.05), p95: q(a, 0.95), slow5: a.slice(a.length - k).reduce((s, x) => s + x, 0) / k } }
const res = {}
for (let r = 0; r < RUNS; r++) {
  for (const t of TREES) {
    const load0 = await waitLoad(), { ctx, p } = await open(t, WARM)
    for (const sc of SCENES) {
      let row
      try {
        await p.evaluate(() => window.M.reset()); await p.evaluate((b) => window.M.focusOn(b), sc.body ?? sc.id); await settle(p)
        if (sc.moons) { const ok = await p.evaluate(() => { const b = document.querySelector('.sp2-moons'); if (!b || b.hidden) return false; b.click(); return true }); if (!ok) throw new Error('no Show moons button'); await p.waitForTimeout(800); await settle(p) }
        await p.evaluate(() => { for (let i = 0; i < 6; i++) { window.__T += 16; window.M.draw() } })
        const ser = await series(p, FR + 5); if (process.env.RAW) console.log('   raw', ser.slice(0, 12).map((x) => x.toFixed(1)).join(' '), await p.evaluate(() => JSON.stringify({ flying: window.M.flying, dist: (() => { const q = window.M.pose(); return Math.hypot(q.pos[0] - q.target[0], q.pos[1] - q.target[1], q.pos[2] - q.target[2]) })(), info: JSON.stringify(window.M.view.renderer.info.render), canvas: [window.M.view.renderer.domElement.width, window.M.view.renderer.domElement.height] })))
        row = { ...stats(ser), load0, load1: loadNow(), craft: t.craft }
      } catch (e) { row = { error: String(e).slice(0, 120), load0 } }
      ;((res[t.label] ??= {})[sc.id] ??= []).push(row)
      console.log(`run ${r + 1} ${t.label} ${sc.id}: ${row.error ? 'ERROR ' + row.error : `median ${row.median.toFixed(1)} p5 ${row.p5.toFixed(1)} p95 ${row.p95.toFixed(1)} slow5 ${row.slow5.toFixed(1)} ms, load ${row.load0} to ${row.load1}, craft layer loaded ${row.craft}${WARM ? ', warm' : ', cold'}`}`)
    }
    await ctx.close()
  }
}
const med = (a) => a.slice().sort((u, v) => u - v)[a.length >> 1]
console.log('\ncommit | scene | median (3 runs) | p5 | p95 | slowest 5% mean | slow5 vs first tree | loads')
const base = TREES[0].label; let bad = 0
for (const t of TREES) for (const sc of SCENES) {
  const rows = (res[t.label]?.[sc.id] ?? []).filter((x) => !x.error), b = (res[base]?.[sc.id] ?? []).filter((x) => !x.error)
  if (!rows.length) { console.log(`${t.label} | ${sc.id} | n/a (${res[t.label]?.[sc.id]?.[0]?.error ?? 'no data'})`); continue }
  const m = (k) => med(rows.map((x) => x[k])), ratio = b.length ? m('slow5') / med(b.map((x) => x.slow5)) : NaN
  if (t.label !== base && ratio > 1.1) bad++
  console.log(`${t.label} | ${sc.id} | ${m('median').toFixed(1)} | ${m('p5').toFixed(1)} | ${m('p95').toFixed(1)} | ${m('slow5').toFixed(1)} | ${t.label === base ? '-' : ratio.toFixed(3)}${t.label !== base && ratio > 1.1 ? ' OVER 1.10' : ''} | ${rows.map((x) => `${x.load0}/${x.load1}`).join(' ')}`)
}
if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify(res))
console.log(`errors ${errors.length}${errors.length ? ' ' + errors.slice(0, 2).join(' | ') : ''}; scenes over the 10% limit: ${bad}`)
await browser.close(); for (const s of servers) await s.close()
process.exit(0)
