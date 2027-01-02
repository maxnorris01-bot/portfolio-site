import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OFF_SHOW_LY, RSYS, easeS, fifthNearestLy, offLen, pivotR, shiftSky, skyOffset, slideOffset, type V3 } from '../src/satpov2/parallax.ts'
import { DEPTH_PARALLAX_ENABLED, effectOn, effectRule } from '../src/satpov2/parfx.ts'
import { readFileSync as readSrc } from 'node:fs'
import { NEAR_LY, btnState } from '../src/satpov2/stardist.ts'

const OC = Math.cos((23.4392911 * Math.PI) / 180), OS = Math.sin((23.4392911 * Math.PI) / 180)
// a synthetic catalogue: stars at given places (v2's axes, light-years) written as the catalogue's J2000 directions and distances
const cat = (places: V3[]) => {
  const dir: number[] = [], ly: number[] = []
  for (const [x, y, z] of places) {
    const D = Math.hypot(x, y, z), ex = x / D, ey = y / D, ez = z / D
    // inverse of ecl3: ecliptic (x, ey', ez') -> equatorial: x, y = ey'*OC - ez'*OS ... (ecl3: [x, -y*OS + z*OC, -(y*OC + z*OS)])
    dir.push(ex, -(ey * OS) - ez * OC, ey * OC - ez * OS); ly.push(D)
  }
  return { dir, ly }
}
const unit = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }

test('the pivot distance is half the distance to the 5th nearest star, between 2 and 30 light-years', () => {
  assert.equal(pivotR(3), 2)
  assert.equal(pivotR(10), 5)
  assert.equal(pivotR(80), 30)
  assert.equal(pivotR(Infinity), 30)
  assert.ok(Math.abs(pivotR(8) - 4) < 1e-12)
})

test('the 5th nearest star: five stops with synthetic neighbours', () => {
  // five stops, each with six neighbours at known distances (the 5th nearest is the one at index 4 of the sorted list); the stop itself is skipped
  const stops: { at: V3; d: number[] }[] = [
    { at: [8, 0, 0], d: [1, 2, 3, 4, 5, 20] },        // a crowded stop: R = 2.5
    { at: [0, 20, 0], d: [3, 4, 5, 6, 7, 8] },         // R = 3.5
    { at: [0, 0, 40], d: [10, 11, 12, 13, 14, 50] },   // R = 7
    { at: [-30, 5, 5], d: [20, 30, 40, 50, 60, 70] },  // R = 30
    { at: [100, 100, 0], d: [0.5, 1, 1, 1, 1.5, 9] },  // R = 2 (floor)
  ]
  const want = [2.5, 3.5, 7, 30, 2]
  stops.forEach((s, i) => {
    const places: V3[] = [s.at]
    s.d.forEach((r, k) => { const a = (k + 1) * 1.1, b = (k + 1) * 0.7; places.push([s.at[0] + r * Math.cos(a) * Math.cos(b), s.at[1] + r * Math.sin(b), s.at[2] + r * Math.sin(a) * Math.cos(b)]) })
    const { dir, ly } = cat(places)
    const fifth = fifthNearestLy(dir, ly, places.length, s.at, 0)
    assert.ok(Math.abs(fifth - [...s.d].sort((a, b) => a - b)[4]) < 1e-9, `stop ${i}: ${fifth}`)
    assert.ok(Math.abs(pivotR(fifth) - want[i]) < 1e-9, `stop ${i} R ${pivotR(fifth)}`)
  })
})

test('a drag slides the camera along the arc: offset = -R (dNew - dOld)', () => {
  const a = unit([0, 0, -1]), b = unit([Math.sin(0.1), 0, -Math.cos(0.1)]), R = 8
  const o = slideOffset([0, 0, 0], a, b, R)
  assert.ok(Math.abs(o[0] + R * Math.sin(0.1)) < 1e-12 && o[1] === 0 && Math.abs(o[2] + R * (1 - Math.cos(0.1)) * -1 - 0) < 1)
  assert.ok(Math.abs(o[0] - -R * (b[0] - a[0])) < 1e-12 && Math.abs(o[2] - -R * (b[2] - a[2])) < 1e-12)
  // at the first moment (no turn) the offset is zero: the camera is exactly at the star
  assert.deepEqual(slideOffset([0, 0, 0], a, a, R), [0, 0, 0])
})

test('turning back returns the offset to zero (the offset follows the look direction)', () => {
  const R = 5; let off: V3 = [0, 0, 0], d = unit([0, 0, -1])
  const turn = (yaw: number, pitch: number): V3 => unit([-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)])
  for (let i = 1; i <= 20; i++) { const n = turn(i * 0.02, i * 0.005); off = slideOffset(off, d, n, R); d = n }
  assert.ok(offLen(off) > OFF_SHOW_LY)
  for (let i = 19; i >= 0; i--) { const n = turn(i * 0.02, i * 0.005); off = slideOffset(off, d, n, R); d = n }
  assert.ok(offLen(off) < 1e-12, `${offLen(off)}`)
})

test('the offset never passes twice the pivot distance (scaled back)', () => {
  const R = 3; let off: V3 = [0, 0, 0], d = unit([0, 0, -1])
  for (let i = 1; i <= 400; i++) { const a = i * 0.05, n = unit([-Math.sin(a), 0, -Math.cos(a)]); off = slideOffset(off, d, n, R); d = n; assert.ok(offLen(off) <= 2 * R + 1e-9) }
  assert.ok(Math.abs(offLen(off) - 2 * R) < 1e-9 || offLen(off) <= 2 * R)
  const big = slideOffset([0, 0, 0], unit([0, 0, -1]), unit([0, 0, 1]), 3) // a half turn: |d_new - d_old| = 2 -> offset 2R exactly
  assert.ok(Math.abs(offLen(big) - 6) < 1e-9)
})

test('You are here applies only within 100 AU of the star; further away the button flies back', () => {
  const d = { ly: 8.6, pm: 0.1, cls: 'measured' as const }
  assert.deepEqual(btnState(NEAR_LY * 0.99, false, d), { text: 'You are here', off: true })
  assert.deepEqual(btnState(NEAR_LY * 1.01, false, d), { text: 'Fly to here', off: false })
  assert.equal(btnState(0.5, true, d).text, 'Arriving…')
  assert.ok(Math.abs(NEAR_LY * 63241.077 - 100) < 1e-6)
})

test('only a drag at a stop changes the offset: programmatic turns, the wheel and flights leave it alone', () => {
  const src = readFileSync(new URL('../src/satpov2/flyto.ts', import.meta.url), 'utf8')
  assert.equal((src.match(/slideOffset\(/g) ?? []).length, 1, 'one call: in the drag handler')
  const move = src.slice(src.indexOf('const move = '), src.indexOf('const up = '))
  assert.ok(move.includes('slideOffset(') && move.includes("phase === 'done'"), 'the drag handler, at a stop')
  const wheel = src.slice(src.indexOf('const wheel = '), src.indexOf('const key = '))
  assert.ok(!wheel.includes('off'), 'the wheel does not touch the offset')
})

// ---- (b) the solar-system views ----
test('effectOn: the System view and outer heliocentric craft are on; every body view, inner craft and the Sun view are off', () => {
  const cases: [string, string, number, boolean][] = [
    ['System', '', 0, true], ['the free camera panned 2 AU from the Sun', '', 2, false],
    ['Voyager 1 (free camera on a heliocentric craft, 172.8 AU)', '', 172.764, true], ['New Horizons (about 60 AU)', '', 60, true], ['an outer craft at 120 AU', '', 120, true],
    ['an inner heliocentric craft at 1 AU (JWST)', '', 1.01, false], ['Parker Solar Probe at 0.2 AU', '', 0.2, false], ['a heliocentric craft at exactly 5 AU', '', 5, false],
    ['Sun view (the chip: off by default)', 'Sun', 0, false],
    ['Mercury', 'Mercury', 0.39, false], ['Venus', 'Venus', 0.72, false], ['Earth view', 'Earth', 1, false], ['View from here (the Earth body)', 'Earth', 1, false], ['Mars', 'Mars', 1.5, false],
    ['Jupiter', 'Jupiter', 5.2, false], ['Saturn', 'Saturn', 9.5, false], ['Uranus', 'Uranus', 19, false], ['Neptune', 'Neptune', 30, false],
    ['the Moon', 'Moon', 1, false], ['a craft that orbits the Moon (LRO)', 'Moon', 1, false], ['a craft that orbits Mars (MRO)', 'Mars', 1.5, false], ['Juno at Jupiter (a planet craft)', 'Jupiter', 5.2, false], ['a Jovian moon (Europa)', 'Europa', 5.2, false],
  ]
  for (const [what, body, t, want] of cases) assert.equal(effectRule(body, t), want, what) // (the rule itself: which views the effect WOULD be on in)
})

test('the sky offset: zero at n = n0, only the direction counts (not the zoom), never longer than 2 Rsys', () => {
  const n0 = unit([0.3, 0.5, 0.8])
  assert.ok(offLen(skyOffset(n0, n0, 1)) === 0)
  assert.ok(offLen(skyOffset(unit([1, 0, 0]), unit([0, 1, 0]), 0)) === 0) // off: no offset
  const n: V3 = unit([-0.4, 0.2, 0.9]), a = skyOffset(n, n0, 1)
  // scaling the camera's distance leaves n (the unit vector) alone: the same offset
  const camFar: V3 = [n[0] * 200, n[1] * 200, n[2] * 200], camNear: V3 = [n[0] * 0.5, n[1] * 0.5, n[2] * 0.5]
  const f1 = skyOffset(unit(camFar), n0, 1), f2 = skyOffset(unit(camNear), n0, 1)
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(f1[k] - f2[k]) < 1e-12)
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(a[k] - RSYS * (n[k] - n0[k])) < 1e-12)
  assert.ok(offLen(skyOffset([0, 0, 1], [0, 0, -1], 1)) <= 2 * RSYS + 1e-12) // the opposite side: |n - n0| = 2 -> 2 Rsys
  assert.ok(Math.abs(offLen(skyOffset([0, 0, 1], [0, 0, -1], 1)) - 2 * RSYS) < 1e-12)
  assert.ok(offLen(skyOffset(n, n0, 0.5)) < offLen(a)) // half strength: half the offset
  assert.equal(RSYS, 8)
})

test('the strength eases over 0.5 s: from 0 to 1 and back, with no jump', () => {
  let s = 0; for (let i = 0; i < 30; i++) s = easeS(s, true, 16.6667)
  assert.ok(Math.abs(s - 1) < 1e-9 || s >= 0.999)
  assert.equal(easeS(0, true, 250), 0.5); assert.equal(easeS(0, true, 500), 1); assert.equal(easeS(0.25, true, 1000), 1)
  assert.equal(easeS(1, false, 250), 0.5); assert.equal(easeS(1, false, 600), 0)
  let t = 0, x = 0; while (x < 1) { x = easeS(x, true, 16); t += 16; assert.ok(t < 600) } assert.ok(t >= 480 && t <= 520, `${t} ms`)
})

test('shiftSky: near stars move more than far ones; the zero offset leaves every star where it was', () => {
  const R = 100, dirs = [unit([1, 0, 0]), unit([1, 0, 0]), unit([0, 0, -1])]
  const base = Float32Array.from(dirs.flatMap((d) => [d[0] * R, d[1] * R, d[2] * R])), out = new Float32Array(base.length)
  shiftSky(out, base, [10, 1000, 50], 3, [0, 0, 0], R)
  for (let i = 0; i < 9; i++) assert.ok(Math.abs(out[i] - base[i]) < 1e-4)
  shiftSky(out, base, [10, 1000, 50], 3, [0, 3, 0], R) // the sky camera moved up 3 light-years: a star 10 ly away shifts far more than one 1000 ly away
  const ang = (i: number) => Math.acos(Math.min(1, (out[3 * i] * base[3 * i] + out[3 * i + 1] * base[3 * i + 1] + out[3 * i + 2] * base[3 * i + 2]) / (R * R)))
  assert.ok(ang(0) > 50 * ang(1), `${ang(0)} against ${ang(1)}`)
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(Math.hypot(out[3 * i], out[3 * i + 1], out[3 * i + 2]) - R) < 1e-3) // still on the sphere: picks and figures need directions only
})

test('C3f: the drag parallax is off everywhere: one constant, the rule is never on, a drag at a stop is rotation only', () => {
  assert.equal(DEPTH_PARALLAX_ENABLED, false)
  for (const [body, t] of [['', 0], ['', 172.8], ['', 120], ['Mars', 1.5], ['Earth', 1], ['Sun', 0], ['Moon', 1]] as [string, number][]) assert.equal(effectOn(body, t), false, `${body} ${t}`)
  // the star stop: the slide is behind the constant too, and the sky's drag trigger asks effectOn (so nothing is loaded)
  const fly = readSrc(new URL('../src/satpov2/flyto.ts', import.meta.url), 'utf8'), move = fly.slice(fly.indexOf('const move = '), fly.indexOf('const up = '))
  assert.ok(move.includes('DEPTH_PARALLAX_ENABLED && phase'), 'the slide at a stop is behind the constant')
  const sky = readSrc(new URL('../src/satpov2/backdrop.ts', import.meta.url), 'utf8')
  assert.ok(sky.includes('!effectOn(b, +t)'), 'the sky only loads the effect when the rule says it is on')
})
