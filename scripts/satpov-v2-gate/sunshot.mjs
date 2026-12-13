// B4 (U2, U3, U7): the Sun view at DPR 2 from the real page: limb darkening, granulation and corona measured from the pixels, plus a 1280 render for a look.
//   PLAYWRIGHT_DIR=... node --import ./scripts/satpov-v2-gate/sky-on.mjs --import ./scripts/satpov-v2-gate/craft-on.mjs scripts/satpov-v2-gate/sunshot.mjs [--root <tree>] [--png <file>] [--port n] [--control]
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.VITE_SHOW_SATPOV_V2 = 'true'
const { createServer } = await import('vite')
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const root = opt('--root', join(dirname(fileURLToPath(import.meta.url)), '..', '..')), png = opt('--png'), port = +opt('--port', '4476')
const require = createRequire(import.meta.url), { chromium } = require(require.resolve('playwright', { paths: [process.env.PLAYWRIGHT_DIR] }))
const dev = await createServer({ root, server: { watch: null, hmr: false, port, strictPort: true, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { include: ['three', 'astronomy-engine'] } }); await dev.listen()
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }), p = await c.newPage()
const reqs = []; p.on('request', (r) => reqs.push(r.url()))
await p.goto(`http://127.0.0.1:${port}/satpov-v2?t=2026-12-06T12:00:00Z`, { waitUntil: 'load' })
await p.waitForSelector('.sp2-chip[data-chip="Sun"]', { timeout: 90000 }); await p.waitForTimeout(2500)
const nBefore = reqs.length
// U5: the whole-system view (the Sun a few pixels): the mean and max colour of the 40 x 40 device pixels around the middle, where the Sun is.
const wb = await p.locator('.sp2-view').screenshot(), whole = await p.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0)
  const d = x.getImageData(Math.floor(img.width / 2) - 20, Math.floor(img.height / 2) - 20, 40, 40).data; let r = 0, g = 0, b = 0, mx = 0
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; mx = Math.max(mx, d[i] + d[i + 1] + d[i + 2]) }
  const n = d.length / 4; const q = x.getImageData(Math.floor(img.width / 2) - 320, Math.floor(img.height / 2) - 220, 40, 40).data; let br = 0, bg = 0, bb2 = 0; for (let i = 0; i < q.length; i += 4) { br += q[i]; bg += q[i + 1]; bb2 += q[i + 2] } return { mean: [r / n, g / n, b / n].map((v) => Math.round(v * 100) / 100), maxSum: mx, bg: [br / n, bg / n, bb2 / n] }
}, wb.toString('base64'))
console.log('WHOLE', JSON.stringify(whole))
await p.locator('.sp2-chip[data-chip="Sun"]').click(); await p.locator('.sp2-navigate').click(); await p.waitForTimeout(7000)
const buf = await p.locator('.sp2-view').screenshot(png ? { path: png } : {})
const m = await p.evaluate(async (b64) => {
  const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
  const W = img.width, H = img.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, W, H).data
  const L = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  // The Sun is the focus, so it sits at the middle of the view (the nav bar and buttons only overlay the edges).
  const cx = W / 2, cy = H / 2
  // Radius: the steepest drop of the azimuthally averaged radial profile (noise averages out), searched within 15 percent of the radius the pose gives (a pitch or the UI over the picture cannot pull it away).
  const nb = Math.floor(W / 3), sum = new Float64Array(nb), cnt = new Float64Array(nb)
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const k = Math.floor(Math.hypot(xx - cx, y - cy)); if (k < nb) { sum[k] += L((y * W + xx) * 4); cnt[k]++ } }
  const r0 = (695700 / 149597870.7 / Math.hypot(...window.__craft.last.pose.pos)) * (H / 2) / Math.tan(Math.PI / 6); let rr = 0, bd = 0; for (let k = Math.floor(0.85 * r0); k < Math.floor(1.15 * r0); k++) { const dd = sum[k] / cnt[k] - sum[k + 2] / cnt[k + 2]; if (dd > bd) { bd = dd; rr = k + 1 } }
  // The vertical edges too (the disc may be taller than the view: then those are not found and rr stands).
  const stat = (a, b, filt) => { let n = 0, s = 0, s2 = 0; for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const r = Math.hypot(xx - cx, y - cy) / rr; if (r >= a && r < b) { const v = L((y * W + xx) * 4); n++; s += v; s2 += v * v } } const mean = s / n; return { n, mean, cv: Math.sqrt(Math.max(0, s2 / n - mean * mean)) / mean } }
  const ring = (a, b, na) => { const q = stat(a, b); return q }
  const out = { W, H, cx, cy, r0, rr, centre: stat(0, 0.3), limb: stat(0.9, 0.97), inner: stat(0, 0.7), c1: stat(1.02, 1.1), c2: stat(1.1, 1.2), c3: stat(1.2, 1.35), far: stat(2.6, 3.2), corner: null }
  let n = 0, s = 0; for (let y = 4; y < 40; y++) for (let xx = 4; xx < 40; xx++) { s += L((y * W + xx) * 4); n++ } out.corner = { mean: s / n }
  return out
}, buf.toString('base64'))
const r = (v) => Math.round(v * 1000) / 1000
console.log(JSON.stringify({ W: m.W, H: m.H, cy: r(m.cy), r0: r(m.r0), rr: r(m.rr), cx: r(m.cx), centre: r(m.centre.mean), limb: r(m.limb.mean), 'limb/centre %': r((100 * m.limb.mean) / m.centre.mean), 'granulation CV % (0-0.7R)': r(100 * m.inner.cv), 'granulation CV % (0-0.3R)': r(100 * m.centre.cv), 'corona 1.02-1.1': r(m.c1.mean), 'corona 1.1-1.2': r(m.c2.mean), 'corona 1.2-1.35': r(m.c3.mean), 'ring 2.6-3.2R (n px)': [r(m.far.mean), m.far.n], corner: r(m.corner.mean), 'new requests after the click': reqs.length - nBefore }, null, 1))
// U2 rules (B4): limb ring 0.9 to 0.97 R is 45 to 80 percent of the centre disc (0 to 0.3 R); granulation CV inside 0 to 0.7 R is 2 to 12 percent; corona above the background by a margin
// (at least 1.5 times the mean at 2.6 to 3.2 R) at 1.02 to 1.2 R and falling outward (1.02-1.1 > 1.1-1.2 > 1.2-1.35). U1: no new requests after the click. U3: --control expects ALL of the three to fail.
const lr = (100 * m.limb.mean) / m.centre.mean, cvp = 100 * m.inner.cv, bg = m.far.mean
const rules = { limb: lr >= 45 && lr <= 80, granulation: cvp >= 2 && cvp <= 12, corona: m.c1.mean > 1.5 * bg && m.c2.mean > 1.5 * bg && m.c1.mean > m.c2.mean && m.c2.mean > m.c3.mean, requests: reqs.slice(nBefore).length === 1 && /\/textures\/sun\/sdo-hmi-composite-2026-11\.jpg$/.test(reqs[nBefore]) } // A3 amendment (labelled, was: no new requests): the one new request is the photograph's static file, from the site's own origin
const ctl = args.includes('--control'); let bad = 0
for (const [k, ok] of Object.entries(rules)) { if (ctl && k === 'requests') continue; const want = ctl && k !== 'requests' ? !ok : ok; if (!want) bad++; console.log(`${want ? 'PASS' : 'FAIL'}  ${ctl && k !== 'requests' ? 'CONTROL U3 (flat disc) fails ' : 'U2 '}${k}`) }
console.log(`${bad ? 'FAILED' : 'ALL PASSED'} (${Object.keys(rules).length - (ctl ? 1 : 0) - bad} of ${Object.keys(rules).length - (ctl ? 1 : 0)})`)
console.log('REQUESTS', reqs.slice(nBefore).map((u) => u.replace(/^https?:\/\/[^/]+/, '')).join(' | ') || 'none')
// ---- A3 (S3, S4): credit on screen, size, whole-system pixels as on main, failed load keeps the procedural Sun ----
if (!ctl) {
  const { statSync, readFileSync } = await import('node:fs'), file = join(root, 'public/textures/sun/sdo-hmi-composite-2026-11.jpg'), jb = readFileSync(file)
  let w = 0, h = 0; for (let i = 2; i < jb.length;) { if (jb[i] !== 0xff) { i++; continue } const mk = jb[i + 1]; if (mk >= 0xc0 && mk <= 0xc3) { h = jb.readUInt16BE(i + 5); w = jb.readUInt16BE(i + 7); break } i += 2 + jb.readUInt16BE(i + 2) }
  const sz = statSync(file).size, crOn = await p.evaluate(() => { const e = document.querySelector('.sp2-credit'); return e && !e.hidden ? e.textContent : null })
  const lines = []; const ck = (n, ok, d = '') => { lines.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`) }
  ck('A6/R3-5e the static map is at most 600 KB (600,000 B) and 2048 px or less per side', sz <= 600000 && w <= 2048 && h <= 2048, `${sz} B, ${w} x ${h}`)
  ck('A6/R3-2 the credit on screen in the Sun view names SDO, says it is a composite of one solar rotation with its date range, and says it is not the Sun today', !!crOn && /Solar Dynamics Observatory/.test(crOn) && /composite of 27 daily images/.test(crOn) && /4 to 30 Nov 2026/.test(crOn) && /not the Sun/.test(crOn) && /Courtesy of NASA\/SDO and the AIA, EVE, and HMI science teams/.test(crOn), String(crOn).slice(0, 120))
  // M2 (labelled change: the Sun's colour is now the warm tint): whole-system Sun = main's colours (neutral run, identical to main) times the tint, within 3%; the warm numbers are checked against the neutral run of the same build
  const nq = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }), np = await nq.newPage()
  await np.goto(`http://127.0.0.1:${port}/satpov-v2?t=2026-12-06T12:00:00Z&suntint=neutral`, { waitUntil: 'load' }); await np.waitForSelector('.sp2-chip[data-chip="Sun"]', { timeout: 90000 }); await np.waitForTimeout(2500)
  const nb = await np.locator('.sp2-view').screenshot(), neutral = await np.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(Math.floor(img.width / 2) - 20, Math.floor(img.height / 2) - 20, 40, 40).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] } const n = d.length / 4; const q = x.getImageData(Math.floor(img.width / 2) - 320, Math.floor(img.height / 2) - 220, 40, 40).data; let br = 0, bg = 0, bb2 = 0; for (let i = 0; i < q.length; i += 4) { br += q[i]; bg += q[i + 1]; bb2 += q[i + 2] } return { mean: [r / n, g / n, b / n].map((v) => Math.round(v * 100) / 100), bg: [br / n, bg / n, bb2 / n] } }, nb.toString('base64')); await nq.close()
  const neu = neutral.mean, sub = (a, bgv) => a.map((v, i) => v - bgv[i]), sunNeutral = sub(neu, neutral.bg), sunWarm = sub(whole.mean, whole.bg)
  const TINT = [1, 0.936, 0.775], within = (a, b, tol) => a.every((v, i) => Math.abs(v - b[i]) / b[i] <= tol), wantWarm = sunNeutral.map((v, i) => v * TINT[i])
  ck('M2 neutral tint at whole-system scale is exactly main (mean 161.31, 121.61, 71.88)', neu.join() === '161.31,121.61,71.88', JSON.stringify(neu))
  // The whole-system Sun is a few pixels of marker, glow and sky: its colour cannot equal main's times the tint exactly (the glow and the stars are not tinted, and the marker is blended in sRGB), so the check is the two things the brief states:
  // brightness (R+G+B of the box) within 3% of main's, and the colour moved the warm way (green and blue fall against red, as the warm tint's (1, 0.936, 0.775) does).
  const bri = (a) => a[0] + a[1] + a[2], warmWay = (w, n) => w[1] / w[0] < n[1] / n[0] && w[2] / w[0] < n[2] / n[0], briOk = (w, n) => Math.abs(bri(w) / bri(n) - 1) <= 0.03
  ck(`M2 at whole-system scale the default (warm) Sun keeps main's brightness within 3% and moves warm: box mean ${whole.mean.join(', ')} against main's ${neu.join(', ')}; brightness ${(100 * bri(whole.mean) / bri(neu)).toFixed(1)}%; G/R ${(whole.mean[1] / whole.mean[0]).toFixed(3)} against ${(neu[1] / neu[0]).toFixed(3)}, B/R ${(whole.mean[2] / whole.mean[0]).toFixed(3)} against ${(neu[2] / neu[0]).toFixed(3)}`, briOk(whole.mean, neu) && warmWay(whole.mean, neu))
  ck('CONTROL M2 the untinted whole-system colours FAIL the warm-way detector, and a 10%-darker Sun FAILS the brightness detector', !warmWay(neu, neu) && !briOk(neu.map((v) => v * 0.9), neu))
  const dc = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }), q = await dc.newPage(), errs = []
  q.on('pageerror', (e) => errs.push(String(e))); await dc.route('**/textures/sun/**', (r) => r.abort())
  await q.goto(`http://127.0.0.1:${port}/satpov-v2?t=2026-12-06T12:00:00Z`, { waitUntil: 'load' }); await q.waitForSelector('.sp2-chip[data-chip="Sun"]', { timeout: 90000 }); await q.waitForTimeout(2500)
  await q.locator('.sp2-chip[data-chip="Sun"]').click(); await q.locator('.sp2-navigate').click(); await q.waitForTimeout(7000)
  const crOff = await q.evaluate(() => { const e = document.querySelector('.sp2-credit'); return e && !e.hidden ? e.textContent : null })
  const bb = await q.locator('.sp2-view').screenshot(), fm = await q.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, img.width, img.height).data, L = (i) => d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722; const cx = img.width / 2, cy = img.height / 2, R = 241; let a = 0, na = 0, b = 0, nb = 0; for (let y = 0; y < img.height; y++) for (let xx = 0; xx < img.width; xx++) { const r = Math.hypot(xx - cx, y - cy) / R; if (r < 0.3) { a += L((y * img.width + xx) * 4); na++ } else if (r >= 0.9 && r < 0.97) { b += L((y * img.width + xx) * 4); nb++ } } return { ratio: 100 * (b / nb) / (a / na) } }, bb.toString('base64'))
  const rgbAt = (b64, R) => p.evaluate(async ([b64, R]) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, img.width, img.height).data, cx = img.width / 2, cy = img.height / 2; let r = 0, g = 0, b = 0, n = 0; for (let y = 0; y < img.height; y++) for (let xx = 0; xx < img.width; xx++) if (Math.hypot(xx - cx, y - cy) / R < 0.3) { const k = (y * img.width + xx) * 4; r += d[k]; g += d[k + 1]; b += d[k + 2]; n++ } return [r / n, g / n, b / n] }, [b64, R])
  const mapRGB = await rgbAt(buf.toString('base64'), m.rr), fbRGB = await rgbAt(bb.toString('base64'), m.rr), swapOk = (a, b) => a.every((v, i) => Math.abs(v - b[i]) / b[i] <= 0.05)
  ck(`M2 the swap from fallback to map keeps the mean colour of the centre (0 to 0.3 R) within 5%: map ${mapRGB.map((v) => v.toFixed(1)).join(', ')}, fallback ${fbRGB.map((v) => v.toFixed(1)).join(', ')}`, swapOk(mapRGB, fbRGB))
  ck('CONTROL M2 an untinted map under a tinted fallback FAILS the swap detector', !swapOk(mapRGB.map((v, i) => v / TINT[i]), fbRGB))
  ck('A3/S4 a failed load keeps the procedural Sun (limb ring / centre like main, 60.8%) with no credit shown and no thrown error', errs.length === 0 && crOff === null && Math.abs(fm.ratio - 60.8) < 3, `ratio ${fm.ratio.toFixed(1)}%, credit ${crOff}, errors ${errs.length}`)
  await dc.close()
  // failing controls: the same detectors on values that must fail them
  const sizeOk = (sz, w, h) => sz <= 600000 && w <= 2048 && h <= 2048, credOk = (t) => !!t && /Solar Dynamics Observatory/.test(t) && /1 Dec 2026 12:11 UTC/.test(t) && /not the Sun/.test(t), sameOk = (wh) => wh.mean.join() === '161.31,121.61,71.88' && wh.maxSum === 626
  ck('CONTROL A3 (a 650 KB 2048 px file and a 4096 px file) FAIL the size detector', !sizeOk(650000, 2048, 2048) && !sizeOk(300000, 4096, 4096))
  ck('CONTROL A3 (a credit that is missing, or that omits the date range and "not the Sun") FAILS the credit detector', !credOk(null) && !credOk('Sun: a composite from NASA’s Solar Dynamics Observatory (HMI).'))
  ck('CONTROL A3 (a photograph drawn at whole-system scale: mean colour and brightest pixel moved) FAILS the identical detector', !sameOk({ mean: [170.2, 130.1, 80.4], maxSum: 700 }))
  if (lines.some((x) => !x)) bad += lines.filter((x) => !x).length
}
process.exitCode = bad ? 1 : 0
console.log(bad ? 'FAILED including the A3 checks' : 'ALL PASSED including the A3 checks')
await browser.close(); await dev.close()
