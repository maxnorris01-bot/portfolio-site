import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readStarCatalog } from '../src/globe/stars.ts'
import { readStarDetails } from '../src/globe/stardetails.ts'
import { LY_PER_MAS, MIN_LY, allDistances, buildEstimator, distText, distanceOf, positions, specKey } from '../src/satpov2/stardist.ts'

const buf = (p: string) => { const f = readFileSync(new URL(p, import.meta.url)); return f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) }
const cat = readStarCatalog(buf('../public/data/stars/hipparcos.bin')), det = readStarDetails(buf('../public/data/stars/hipparcos-details.bin'))

test('the rule: parallax from 3 times its error, measured from 10 times, else an estimate', () => {
  const est = () => 700
  assert.equal(distanceOf(772.4, 2.4, est).cls, 'measured')
  assert.ok(Math.abs(distanceOf(772.4, 2.4, est).ly - LY_PER_MAS / 772.4) < 1e-9)
  assert.equal(distanceOf(10, 2, est).cls, 'range') // ratio 5
  assert.equal(distanceOf(3, 1, est).cls, 'range') // exactly 3 times
  assert.equal(distanceOf(2.99, 1, est).cls, 'estimated')
  assert.equal(distanceOf(-1, 1, est).cls, 'estimated')
  assert.equal(distanceOf(NaN, NaN, est).cls, 'estimated')
  assert.equal(distanceOf(NaN, NaN, est).ly, 700)
  assert.equal(distanceOf(5, 0.001, est).cls, 'measured') // an error rounded to zero is read as 0.05 mas
})
test('a poor parallax bounds the estimate to its 2-sigma range', () => {
  assert.ok(distanceOf(1, 0.4, () => 30).ly > 1000) // parallax 1 mas +/- 0.4: at least 1/(1.8 mas) = 1,812 ly
  assert.ok(distanceOf(1, 0.4, () => 1e6).ly < 1e6) // ...and at most 1/(0.2 mas)
  assert.equal(distanceOf(-0.5, 1, () => 30).ly, 30)
})
test('texts say measured, uncertain or estimated and give the +/-', () => {
  assert.match(distText({ ly: 4.4, pm: 0.1, cls: 'measured' }), /4\.4 ± 0\.1 light-years \(parallax\)/)
  assert.match(distText({ ly: 380, pm: 120, cls: 'range' }), /uncertain/)
  assert.match(distText({ ly: 700, pm: 245, cls: 'estimated' }), /estimated 700 light-years, about ±35%/)
})
test('spectral keys', () => {
  assert.equal(specKey('G2V'), 'V|G2'); assert.equal(specKey('K0III'), 'III|K0'); assert.equal(specKey('B9.5Vn'), 'V|B9'); assert.equal(specKey('M5.5III:'), 'III|M5'); assert.equal(specKey(''), null); assert.equal(specKey('DA2'), 'WD|D')
})
test('the estimate on a held-out half of the good-parallax stars: median 1.00, 68% within 0.6..1.45', () => {
  const n = cat.count, good: number[] = []
  for (let i = 0; i < n; i++) { const p = det.plxMas[i], e = det.eplxMas[i]; if (p > 0 && e > 0 && p / e > 10) good.push(i) }
  // train on the even half: hide the odd half's parallax from the estimator
  const plx = Float32Array.from(det.plxMas), eplx = Float32Array.from(det.eplxMas); good.forEach((i, k) => { if (k % 2 === 1) { plx[i] = NaN; eplx[i] = NaN } })
  const est = buildEstimator({ plxMas: plx, eplxMas: eplx, spIndex: det.spIndex, spectral: det.spectral }, cat.mag, cat.bv, n)
  const r = good.filter((_, k) => k % 2 === 1).map((i) => est(i) / (LY_PER_MAS / det.plxMas[i])).sort((a, b) => a - b)
  const med = r[r.length >> 1], lo = r[Math.floor(0.16 * r.length)], hi = r[Math.floor(0.84 * r.length)]
  assert.ok(med > 0.97 && med < 1.03, `median ${med}`); assert.ok(lo > 0.6 && hi < 1.45, `68% ${lo}..${hi}`)
})
test('all 118,217 stars get a distance; the three classes add up; none is closer than 4.2 ly', () => {
  const d = allDistances(det, cat.mag, cat.bv, cat.count), c = [0, 0, 0]
  for (let i = 0; i < cat.count; i++) { c[d.cls[i]]++; assert.ok(d.ly[i] >= 4.19) }
  assert.equal(c[0] + c[1] + c[2], 118217); assert.ok(c[2] > 40000 && c[2] < 50000, `estimated ${c[2]}`); assert.ok(d.ly.reduce((m, v) => Math.min(m, v), 1e9) >= MIN_LY - 0.01)
})
test('the high / low pair keeps the position to 1e-5 degrees at 1 AU from the destination for 4, 100 and 1,000 ly stars', () => {
  const AU = 1 / 63241.077, f = Math.fround
  for (const [ly, dx] of [[4.4, 0.3], [101, 0.5], [1035, 0.7]]) {
    const dir = [dx, 0.6, Math.sqrt(1 - dx * dx - 0.36)], p = positions(dir, [ly]), cam = dir.map((x) => x * ly - x * AU) // the camera 1 AU short of the star
    const hi = cam.map(f), lo = cam.map((v, k) => v - hi[k])
    const rel = [0, 1, 2].map((k) => f(f(p.hi[k] - hi[k]) + f(p.lo[k] - lo[k]))), exact = [0, 1, 2].map((k) => dir[k] * ly - cam[k])
    const err = (Math.hypot(...rel.map((v, k) => v - exact[k])) / AU) * (180 / Math.PI)
    assert.ok(err < 1e-5, `${ly} ly: ${err} degrees`)
  }
})
