import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { OFF_SHOW_LY, fifthNearestLy, offLen, pivotR, slideOffset, type V3 } from '../src/satpov2/parallax.ts'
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
