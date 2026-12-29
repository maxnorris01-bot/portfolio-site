// C3b4: hops from star to star: the hop vector, the one distance rule and its one format, the hop's speed profile, the Fly to here button's states, and the source rules the browser checks rely on.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { readStarCatalog } from '../src/globe/stars.ts'
import { hipIndex, readStarDetails } from '../src/globe/stardetails.ts'
import { AU_LY, FLIGHT_MS, backShare, share } from '../src/satpov2/flyprofile.ts'
import { NEAR_LY, allDistances, btnState, distText, fmtLy, fmtPm, fromHere, hopOf, hopPm, starVec, type StarDist } from '../src/satpov2/stardist.ts'

const buf = (p: string) => { const f = readFileSync(new URL(p, import.meta.url)); return f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) }
const cat = readStarCatalog(buf('../public/data/stars/hipparcos.bin')), det = readStarDetails(buf('../public/data/stars/hipparcos-details.bin')), d = allDistances(det, cat.mag, cat.bv, cat.count), idx = hipIndex(det)
const S = { cat, d }
const sd = (h: number): StarDist => { const i = idx.get(h)!; return { ly: d.ly[i], pm: d.pm[i], cls: (['measured', 'range', 'estimated'] as const)[d.cls[i]] } }
const HIPS: [number, string][] = [[32349, 'Sirius'], [37279, 'Procyon'], [21421, 'Aldebaran'], [102098, 'Deneb'], [46390, 'Alphard'], [91262, 'Vega']]

test('a hop is the vector from the star we are at to the next, each by its own distance; a chain of hops never drifts from the Sun vectors', () => {
  const stops = [32349, 37279, 21421, 102098, 46390].map((h) => starVec(S, idx.get(h)!))
  let here: [number, number, number] = [0, 0, 0]
  for (const [k, to] of stops.entries()) {
    const h = hopOf(here, to)
    assert.ok(Math.abs(h.len - Math.hypot(...to.map((v, m) => v - here[m]) as [number, number, number])) < 1e-12)
    assert.ok(Math.abs(Math.hypot(...h.dir) - 1) < 1e-12)
    here = to // the place is carried as the Sun vector of the star: nothing is summed
    const table = d.ly[idx.get([32349, 37279, 21421, 102098, 46390][k])!], fromSun = Math.hypot(...here)
    assert.ok(Math.abs(fromSun - table) / table < 1e-6, `stop ${k}: ${fromSun} against ${table}`)
  }
  const back = hopOf(stops[1], stops[0]), fwd = hopOf(stops[0], stops[1]); assert.ok(Math.abs(back.len - fwd.len) < 1e-12); assert.ok(back.dir.every((v, i) => Math.abs(v + fwd.dir[i]) < 1e-12))
})

test("the hop's uncertainty: from the Sun it is the star's own; between two stars the two distance errors projected on the hop add in quadrature", () => {
  const B = starVec(S, idx.get(32349)!), pb = sd(32349).pm
  assert.ok(Math.abs(hopPm(null, 0, B, pb) - pb) < 1e-9)
  const A = starVec(S, idx.get(37279)!), pa = sd(37279).pm, p = hopPm(A, pa, B, pb)
  assert.ok(p <= Math.hypot(pa, pb) + 1e-12 && p > 0)
  const far = starVec(S, idx.get(102098)!), near = starVec(S, idx.get(32349)!) // an estimated end makes the hop estimated
  assert.equal(fromHere(near, { v: near, d: sd(32349) }, sd(102098), far).cls, 'estimated'); assert.equal(fromHere(near, { v: near, d: sd(102098) }, sd(32349), near).cls, 'estimated')
  assert.equal(fromHere(A, { v: A, d: sd(37279) }, sd(32349), B).cls, 'measured')
})

test('one distance rule and one format: the card, the flight readout, the return and the Sun label write the same number (Alphard 177.3 ly, not 175)', () => {
  for (const [h] of HIPS) {
    const i = idx.get(h)!, ly = d.ly[i], v = starVec(S, i), t = distText(sd(h))
    assert.ok(t.includes(fmtLy(ly)), `${h}: ${t} has ${fmtLy(ly)}`) // the card
    assert.equal(fmtLy(Math.hypot(...v)), fmtLy(ly)) // the Sun's label from the star: the same number as the star's distance from the Sun
    const L = fromHere([0, 0, 0], null, sd(h), v); assert.equal(fmtLy(L.ly), fmtLy(ly)); assert.equal(L.cls, sd(h).cls) // the flight readout and the return count in the same function
  }
  const alphard = sd(46390); assert.match(distText(alphard), /^177\.3 ± 7\.7 light-years \(parallax\)$/)
  assert.equal(fmtLy(4.4), '4.4'); assert.equal(fmtLy(700), '700'); assert.equal(fmtLy(1035.3), '1,035'); assert.equal(fmtPm(0.04), '0.04'); assert.equal(fmtPm(7.7), '7.7'); assert.equal(fmtPm(123.4), '123')
})

test("the hop's speed profile starts from the hop's own distance: 0 to 1, rising only, gentle at the start", () => {
  for (const L of [5.2, 57.8, 1491.8, 0.01]) {
    let prev = -1; for (let i = 0; i <= 500; i++) { const g = share(i / 500, L, NEAR_LY); assert.ok(g >= prev - 1e-12, `${L} rising at ${i}`); prev = g }
    assert.ok(Math.abs(share(0, L, NEAR_LY)) < 1e-12 && Math.abs(share(1, L, NEAR_LY) - 1) < 1e-12)
    assert.ok(share(0.02, L, NEAR_LY) < 1e-3, `${L}: ${share(0.02, L, NEAR_LY)} gentle start`)
    assert.ok(share(0.25, L, NEAR_LY) < share(0.5, L, NEAR_LY) && share(0.5, L, NEAR_LY) < share(0.75, L, NEAR_LY) && share(0.75, L, NEAR_LY) < 0.95)
    assert.ok(Math.abs(backShare(0, L, NEAR_LY)) < 1e-12 && Math.abs(backShare(1, L, NEAR_LY) - 1) < 1e-12)
  }
  assert.equal(FLIGHT_MS, 5000)
  // the scale of a hop from a star 177 ly from the Sun to one 8 ly from it is the hop (length 169 ly), not the Sun's distance
  assert.notEqual(share(0.5, 169, NEAR_LY), share(0.5, 177, NEAR_LY)) // (a wrong scale would change every share)
  const src = readFileSync(new URL('../src/satpov2/flyto.ts', import.meta.url), 'utf8')
  assert.ok(src.includes('leg = { f: here, t: B, D: h.len, r0: NEAR_LY }'), 'the hop leg is scaled by its own length')
  assert.ok(src.includes('share(u, leg.D, leg.r0)'), 'every position of the flight uses the leg')
  assert.ok(AU_LY > 0)
})

test("the Fly to here button's states: outside the mode, flight running, at the star we are at, unknown distance", () => {
  const ok: StarDist = { ly: 8.6, pm: 0.04, cls: 'measured' }
  assert.deepEqual(btnState(null, false, ok), { text: 'Fly to here', off: false })
  assert.deepEqual(btnState(null, true, ok), { text: 'Fly to here', off: false }) // (no mode, no flight)
  assert.deepEqual(btnState(5.2, false, ok), { text: 'Fly to here', off: false })
  assert.deepEqual(btnState(5.2, true, ok), { text: 'Arriving…', off: true })
  assert.deepEqual(btnState(0, false, ok), { text: 'You are here', off: true })
  assert.deepEqual(btnState(NEAR_LY * 0.99, false, ok), { text: 'You are here', off: true })
  assert.deepEqual(btnState(NEAR_LY * 1.01, false, ok), { text: 'Fly to here', off: false })
  assert.deepEqual(btnState(5.2, false, null), { text: 'Distance unknown', off: true })
  assert.deepEqual(btnState(null, false, { ly: NaN, pm: 0, cls: 'estimated' }), { text: 'Distance unknown', off: true })
  assert.deepEqual(btnState(5.2, true, { ly: Infinity, pm: 0, cls: 'estimated' }), { text: 'Distance unknown', off: true })
})

test('source rules: Find a star stays in the mode, the hop dispatches its navigation without leaving, the button is aria-disabled so it keeps focus, the card is not hidden in the mode', () => {
  const f = (n: string) => readFileSync(new URL(`../src/satpov2/${n}`, import.meta.url), 'utf8')
  assert.ok(f('flyto.ts').includes("!t.closest('.sp2-findstar')") && f('flyto.ts').includes('if (!selfNav) stop()'))
  assert.ok(f('flydata.ts').includes("'aria-disabled'") && !/\.disabled\s*=/.test(f('flydata.ts')))
  const css = f('craft.css'), hide = css.slice(css.indexOf('.sp2-fly .sp2-engine'), css.indexOf('display: none !important'))
  assert.ok(!/\.sp2-scard[,\s]/.test(hide.replace(/\.sp2-(sat|moon)card/g, '')) && !hide.includes('.sp2-sring'))
  assert.ok(!hide.includes('.sp2-flystart'))
  assert.ok(NEAR_LY === 100 / 63241.077)
})
