// SatPOV v2 (A6, R3): builds the Sun's full-surface map from ~27 consecutive daily SDO/HMI continuum (intensitygram) browse images (one solar rotation).
//   PLAYWRIGHT_DIR=<folder with node_modules/playwright> node scripts/sunmap/build-sun-map.mjs --in <folder of *_2048_HMII.jpg> --out <map.png> [--meta <meta.json>] [--gain <index>:<factor>] [--shift <deg>]
// For each image: the disc centre and radius (a circle fit to the half-maximum limb crossings), the radial limb-darkening profile (a quadratic in mu fitted to bin medians, then divided out),
// the remap to heliographic latitude and longitude with the Sun's tilt B0 and the Carrington longitude L0 of that image's own time (Meeus, Astronomical Algorithms ch. 29), a central strip kept
// (|longitude - L0| up to STRIP_HALF degrees, tapering over FEATHER), strips blended with feathered overlaps. SDO browse images are solar-north-up, so no roll is applied (the gates check this:
// sunspots keep their Carrington longitude from day to day). --gain and --shift only make the gates' failing controls (one strip gain-shifted; a longitude-shifted map).
import { createRequire } from 'node:module'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined)
const dir = opt('--in'), out = opt('--out'), metaOut = opt('--meta'), gain = opt('--gain'), shift = +(opt('--shift') ?? 0)
if (!dir || !out) { console.error('usage: --in <dir> --out <png> [--meta <json>] [--gain k:g] [--shift deg]'); process.exit(2) }
const require = createRequire(import.meta.url)
const { chromium } = require(require.resolve('playwright', process.env.PLAYWRIGHT_DIR ? { paths: [process.env.PLAYWRIGHT_DIR] } : undefined))

export const MAP_W = 2048, MAP_H = 1024, STRIP_HALF = 12, FEATHER = 8, MU_LO = 0.15, MU_HI = 0.4, STORE = 0.6

// ---- Meeus ch. 29: the Sun's physical ephemeris (B0, L0 of the sub-Earth point) ----
const rad = Math.PI / 180, norm360 = (x) => ((x % 360) + 360) % 360
export function sunPhys(jd) {
  const T = (jd - 2451545) / 36525
  const L0s = 280.46646 + 36000.76983 * T + 0.0003032 * T * T, M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T
  const C = (1.914602 - 0.004817 * T) * Math.sin(M * rad) + (0.019993 - 0.000101 * T) * Math.sin(2 * M * rad) + 0.000289 * Math.sin(3 * M * rad)
  const sun = L0s + C, K = 73.6667 + (1.3958333 * (jd - 2396758)) / 36525, theta = norm360(((jd - 2398220) * 360) / 25.38), I = 7.25 * rad
  const b0 = Math.asin(Math.sin((sun - K) * rad) * Math.sin(I)) / rad
  const eta = Math.atan2(-Math.sin((sun - K) * rad) * Math.cos(I), -Math.cos((sun - K) * rad)) / rad
  return { b0, l0: norm360(eta - theta) }
}
const jdOf = (y, mo, d, h, mi, s) => Date.UTC(y, mo - 1, d, h, mi, s) / 86400000 + 2440587.5

const files = readdirSync(dir).filter((f) => /_2048_HMII\.jpg$/.test(f)).sort()
const imgs = files.map((f) => { const m = f.match(/(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)_2048_HMII/); const jd = jdOf(+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]); return { f, iso: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`, jd, ...sunPhys(jd) } })
if (gain) { const [k] = gain.split(':'); if (!imgs[+k]) throw new Error('--gain index out of range') }

const browser = await chromium.launch({ headless: true })
const page = await (await browser.newContext()).newPage()
await page.setContent('<canvas id=c></canvas>')
await page.evaluate(() => { window.ST = { S: null, W: null } })
const params = { MAP_W, MAP_H, STRIP_HALF, FEATHER, MU_LO, MU_HI, STORE }
const metas = []
for (let k = 0; k < imgs.length; k++) {
  const b64 = readFileSync(join(dir, imgs[k].f)).toString('base64'), im = imgs[k]
  const g = gain && +gain.split(':')[0] === k ? +gain.split(':')[1] : 1
  const m = await page.evaluate(async ([b64, im, P, g]) => {
    const img = new Image(); img.src = 'data:image/jpeg;base64,' + b64; await img.decode()
    const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h
    const cx2 = c.getContext('2d', { willReadFrequently: true }); cx2.drawImage(img, 0, 0)
    const px = cx2.getImageData(0, 0, w, h).data, G = new Float32Array(w * h); for (let i = 0; i < w * h; i++) G[i] = px[i * 4]
    const at = (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; return (G[y0 * w + x0] * (1 - fx) + G[y0 * w + x0 + 1] * fx) * (1 - fy) + (G[(y0 + 1) * w + x0] * (1 - fx) + G[(y0 + 1) * w + x0 + 1] * fx) * fy }
    // disc: first guess from the thresholded centroid, then half-maximum limb crossings along 720 rays, a circle fit with outlier rejection
    let sx = 0, sy = 0, sn = 0; for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) if (G[y * w + x] > 40) { sx += x; sy += y; sn++ }
    let cx = sx / sn, cy = sy / sn, R0 = Math.sqrt((sn * 16) / Math.PI)
    let pts = []
    for (let a = 0; a < 720; a++) { const t = (a / 720) * 2 * Math.PI, dx = Math.cos(t), dy = Math.sin(t); let prev = at(cx + dx * R0 * 0.9, cy + dy * R0 * 0.9)
      // the limb is where the intensity falls to half of its value just inside the limb (limb darkening makes the disc's own centre value the wrong reference)
      const ins = []; for (let r = R0 * 0.93; r < R0 * 0.96; r += 1) ins.push(at(cx + dx * r, cy + dy * r)); ins.sort((p, q) => p - q); const half = ins[ins.length >> 1] * 0.5
      for (let r = R0 * 0.9 + 0.25; r < R0 * 1.1; r += 0.25) { const v = at(cx + dx * r, cy + dy * r); if (prev >= half && v < half) { const rr = r - 0.25 + (0.25 * (prev - half)) / (prev - v); pts.push([cx + dx * rr, cy + dy * rr]); break } prev = v } }
    const fit = (P) => { let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0; const n = P.length; for (const [x, y] of P) { const z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z }
      const A = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]]
      for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k] } }
      const a = A[0][3] / A[0][0], b = A[1][3] / A[1][1], cc = A[2][3] / A[2][2]; return { x: a / 2, y: b / 2, r: Math.sqrt(cc + (a / 2) ** 2 + (b / 2) ** 2) } }
    let d = fit(pts); for (let it = 0; it < 4; it++) { pts = pts.filter(([x, y]) => Math.abs(Math.hypot(x - d.x, y - d.y) - d.r) < 1.5); d = fit(pts) }
    const R = d.r * 0.9985 // the half-maximum crossing sits slightly outside the true limb (the 0.15% keeps the edge pixels out of the map)
    // limb darkening: bin medians of the intensity against mu (r < 0.985 R), a quadratic in mu
    const bins = Array.from({ length: 40 }, () => []); for (let y = Math.floor(d.y - R); y < d.y + R; y += 2) for (let x = Math.floor(d.x - R); x < d.x + R; x += 2) { const r = Math.hypot(x - d.x, y - d.y) / R; if (r < 0.985) bins[Math.min(39, Math.floor(Math.sqrt(1 - r * r) * 40))].push(G[y * w + x]) }
    const xs = [], ys = []; bins.forEach((b, i) => { if (b.length > 30) { b.sort((p, q) => p - q); xs.push((i + 0.5) / 40); ys.push(b[b.length >> 1]) } })
    const sol = (() => { const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; xs.forEach((x, i) => { const v = [1, x, x * x]; for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) M[a][b] += v[a] * v[b]; M[a][3] += v[a] * ys[i] } })
      for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k] } } return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]] })()
    const ld = (mu) => sol[0] + sol[1] * mu + sol[2] * mu * mu, ld1 = ld(1)
    // remap into the strip
    const { MAP_W, MAP_H, STRIP_HALF, FEATHER, MU_LO, MU_HI } = P, S = (window.ST.S ||= new Float32Array(MAP_W * MAP_H)), W = (window.ST.W ||= new Float32Array(MAP_W * MAP_H))
    const rad = Math.PI / 180, sB = Math.sin(im.b0 * rad), cB = Math.cos(im.b0 * rad), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    let used = 0
    const idx = [], val = [], wts = [], quiet = []
    for (let col = 0; col < MAP_W; col++) {
      let dl = ((((col + 0.5) / MAP_W) * 360 - im.l0 + 540) % 360) - 180; if (Math.abs(dl) > STRIP_HALF) continue
      const wl = 1 - sm(STRIP_HALF - FEATHER, STRIP_HALF, Math.abs(dl)), sD = Math.sin(dl * rad), cD = Math.cos(dl * rad)
      for (let row = 0; row < MAP_H; row++) {
        const lat = (90 - ((row + 0.5) / MAP_H) * 180) * rad, cl = Math.cos(lat), sl = Math.sin(lat)
        const x = cl * sD, y = sl * cB - cl * cD * sB, z = sl * sB + cl * cD * cB; if (z < MU_LO) continue
        const v = at(d.x + R * x, d.y - R * y) / ld(z) / (ld1 / ld(1)), wt = wl * sm(MU_LO, MU_HI, z)
        idx.push(row * MAP_W + col); val.push(v); wts.push(wt); if (Math.abs(lat) < 50 * rad && z > 0.5) quiet.push(v)
      }
    }
    // each strip is normalised to the quiet-Sun level (the median of its low-latitude pixels, spots are far from the median), so the images' own gain differences do not make steps; the control's gain comes after
    quiet.sort((a, b) => a - b); const norm = quiet[quiet.length >> 1]
    for (let i = 0; i < idx.length; i++) { S[idx[i]] += (wts[i] * val[i] * g) / norm; W[idx[i]] += wts[i]; used++ }
    return { cx: d.x, cy: d.y, R, ld: sol.map((v) => v / ld1), fitPoints: pts.length, used, norm }
  }, [b64, im, params, g])
  metas.push({ ...im, ...m, gain: g }); process.stdout.write(`${im.f} L0 ${im.l0.toFixed(2)} B0 ${im.b0.toFixed(2)} disc ${m.cx.toFixed(1)},${m.cy.toFixed(1)} R ${m.R.toFixed(1)} ld ${m.ld.map((v) => v.toFixed(3)).join(' ')}\n`)
}
const png = await page.evaluate(async ([P, shiftDeg]) => {
  const { MAP_W, MAP_H, STORE } = P, S = window.ST.S, W = window.ST.W, c = document.createElement('canvas'); c.width = MAP_W; c.height = MAP_H
  const g = c.getContext('2d'), id = g.createImageData(MAP_W, MAP_H), EPS = 0.02, sh = Math.round((shiftDeg / 360) * MAP_W)
  let covered = 0
  for (let row = 0; row < MAP_H; row++) for (let col = 0; col < MAP_W; col++) { const i = row * MAP_W + col, j = row * MAP_W + ((col - sh + MAP_W * 4) % MAP_W), f = (S[j] + EPS * 1) / (W[j] + EPS); if (W[j] > 0.5) covered++; const v = Math.max(0, Math.min(255, Math.round(f * STORE * 255))); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255 }
  g.putImageData(id, 0, 0); return { png: c.toDataURL('image/png').split(',')[1], covered: covered / (MAP_W * MAP_H) }
}, [params, shift])
writeFileSync(out, Buffer.from(png.png, 'base64'))
if (metaOut) writeFileSync(metaOut, JSON.stringify({ params, images: metas, coveredFraction: png.covered, ld: metas[0].ld.map((_, i) => metas.reduce((a, m) => a + m.ld[i], 0) / metas.length) }, null, 1))
console.log(`wrote ${out}; covered ${(png.covered * 100).toFixed(1)}% of the map with weight above 0.5`)
await browser.close()
