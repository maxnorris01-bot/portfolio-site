import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLOCKED, VISIBLE, angleBetween, arcDistance, blockedByAny, blockedDir, limbAngle, slerp, splitSegment, type Occluder, type V3 } from '../src/satpov2/conbehind.ts'

const R = 6378.137, D2R = Math.PI / 180
const unit = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }
// a frame: the camera looks at the Earth's centre along -z; directions are given by their angle from the centre direction (in the x-z plane) or by 3D unit vectors
const C: V3 = [0, 0, -1]
const at = (deg: number, roll = 0): V3 => unit([Math.sin(deg * D2R) * Math.cos(roll), Math.sin(deg * D2R) * Math.sin(roll), -Math.cos(deg * D2R)])

test('the limb angle: asin(R / d), for the camera at 400, 2,336, 35,786 and 384,400 km altitude (the Moon: 384,400 km from the centre)', () => {
  for (const [alt, want] of [[400, 70.2], [2336, 47.0], [35786, 8.7]] as [number, number][]) assert.ok(Math.abs(limbAngle(R, R + alt) / D2R - want) < 0.1, `${alt} km: ${limbAngle(R, R + alt) / D2R}`)
  assert.ok(Math.abs(limbAngle(R, 384400) / D2R - 0.9507) < 0.001) // the Earth seen from the Moon's distance
  assert.ok(Math.abs(limbAngle(R, R + 400) - Math.asin(R / (R + 400))) < 1e-15)
  assert.equal(limbAngle(R, R), 0); assert.equal(limbAngle(R, 100), 0) // inside the body: nothing is hidden by it
})

test('the blocked test at the limb: just inside is blocked, just outside is not, the centre is, the far side is not', () => {
  for (const alt of [400, 2336, 35786, 384400 - R]) {
    const lim = limbAngle(R, R + alt) / D2R
    assert.equal(blockedDir(at(lim - 0.01), C, lim * D2R), true, `${alt} just inside`)
    assert.equal(blockedDir(at(lim + 0.01), C, lim * D2R), false, `${alt} just outside`)
    assert.equal(blockedDir(C, C, lim * D2R), true); assert.equal(blockedDir(at(180), C, lim * D2R), false)
  }
  // the limb is a circle: the same at every roll angle
  const lim = limbAngle(R, R + 2336)
  for (const roll of [0, 1, 2.2, 4, 5.5]) { assert.equal(blockedDir(at(lim / D2R - 0.05, roll), C, lim), true); assert.equal(blockedDir(at(lim / D2R + 0.05, roll), C, lim), false) }
})

test('slerp and the distance of a point from an arc', () => {
  const a = at(-10), b = at(10)
  assert.ok(angleBetween(slerp(a, b, 0.5), C) < 1e-12) // the middle of the arc is the centre direction
  assert.ok(Math.abs(angleBetween(a, slerp(a, b, 0.25)) - 5 * D2R) < 1e-9)
  assert.ok(arcDistance(a, b, C) < 1e-12) // the arc passes through the centre
  assert.ok(Math.abs(arcDistance(at(-10), at(-5), C) - 5 * D2R) < 1e-9) // an arc that stops short: the distance to its nearer end
})

test('a line crossing the limb splits into visible, blocked and visible pieces; a line far from the Earth stays one visible piece', () => {
  const lim = limbAngle(R, R + 2336), occ: Occluder[] = [{ c: C, lim }]
  const r = splitSegment(at(-70), at(70), occ) // through the Earth's disc (lim about 47 degrees)
  assert.equal(r.runs.length, 3); assert.deepEqual(r.runs.map((x) => x.blocked), [false, true, false])
  // the blocked part is the disc's chord: 2 x lim of the 140 degree arc
  assert.ok(Math.abs(r.blocked / D2R - 2 * lim / D2R) < 1.6, `${r.blocked / D2R} of ${r.total / D2R} degrees`)
  assert.ok(Math.abs(r.total / D2R - 140) < 1e-6)
  // the joins are on the limb (within one sub-segment of 1.5 degrees)
  assert.ok(Math.abs(angleBetween(r.runs[0].pts[r.runs[0].pts.length - 1], C) - lim) < 1.6 * D2R)
  // a line that stays outside the disc: one visible run, the original two points (so it draws as before)
  const far = splitSegment(at(60, 1), at(80, 1), occ); assert.equal(far.runs.length, 1); assert.equal(far.runs[0].blocked, false); assert.equal(far.runs[0].pts.length, 2); assert.equal(far.blocked, 0)
  // and a line wholly inside the disc is one blocked run
  const inside = splitSegment(at(-20), at(30, 1), occ); assert.deepEqual(inside.runs.map((x) => x.blocked), [true]); assert.ok(Math.abs(inside.blocked - inside.total) < 1e-12)
  // near the disc but not behind it: still one visible run of the original two points (drawn exactly as before)
  const nearOnly = splitSegment(at(lim / D2R + 0.2, 0), at(lim / D2R + 0.2, 0.05), occ); assert.equal(nearOnly.runs.length, 1); assert.equal(nearOnly.runs[0].pts.length, 2); assert.equal(nearOnly.blocked, 0)
  // a line that grazes outside the limb by a degree is not blocked
  const graze = splitSegment(at(lim / D2R + 1, 0), at(lim / D2R + 1, 0.05), occ); assert.equal(graze.blocked, 0)
  // no occluders at all (View from here pointing out to space: the Earth is behind the camera? it still has a disc, but a scene without any): one visible run
  const none = splitSegment(at(-70), at(70), []); assert.equal(none.runs.length, 1); assert.equal(none.runs[0].blocked, false)
})

test('the camera at the three altitudes: the share of a line through the centre that is blocked grows as the camera gets closer', () => {
  const share = (alt: number) => { const occ: Occluder[] = [{ c: C, lim: limbAngle(R, R + alt) }], r = splitSegment(at(-80), at(80), occ); return r.blocked / r.total }
  const a = share(400), b = share(2336), c = share(35786)
  assert.ok(a > b && b > c, `${a} ${b} ${c}`)
  assert.ok(Math.abs(a - (2 * 70.2) / 160) < 0.02 && Math.abs(b - (2 * 47.0) / 160) < 0.02 && Math.abs(c - (2 * 8.7) / 160) < 0.02)
  assert.equal(blockedByAny(at(5), []), false)
  assert.equal(blockedByAny(at(5), [{ c: C, lim: 0.2 }, { c: at(5), lim: 0.01 }]), true) // any occluder
})

test('the visible pieces keep the original material parameters; the blocked ones are fainter and dashed', () => {
  assert.deepEqual(VISIBLE, { halo: { width: 5, colour: 'rgba(5,7,13,0.85)' }, core: { width: 2, colour: '#ffffff' } })
  assert.deepEqual([BLOCKED.halo.width, BLOCKED.core.width], [VISIBLE.halo.width, VISIBLE.core.width]) // the same widths
  assert.ok(BLOCKED.core.colour.includes('0.35') && BLOCKED.halo.colour.includes('0.30'))
  assert.deepEqual(BLOCKED.dash, [6, 4])
})
