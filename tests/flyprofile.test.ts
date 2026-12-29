import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AU_LY, HAND_AU, LEAVE, along, backShare, next, share, slerp, sm, turnMs, whenAt, type Ph, type V3 } from '../src/satpov2/flyprofile.ts'

const STARS: [string, number][] = [['Alpha Centauri, 4.4 ly', 4.37], ['100 ly', 101], ['1,000 ly', 1035]]
const R0 = 40 * AU_LY // the whole-system view: the camera about 40 AU from the Sun

test('the profile is monotonic from the start distance to the star, over the 5 seconds', () => {
  for (const [n, D] of STARS) for (const r0 of [R0, 1 * AU_LY, 0.01 * AU_LY, 300 * AU_LY]) {
    let last = along(0, D, r0); assert.ok(Math.abs(last - r0 / D) < 1e-9, `${n}: starts at the camera`)
    for (let i = 1; i <= 2000; i++) { const v = along(i / 2000, D, r0); assert.ok(v >= last - 1e-12, `${n}: monotonic at ${i}`); last = v }
    assert.ok(Math.abs(along(1, D, r0) - 1) < 1e-12, `${n}: ends at the star`)
  }
})

test('the start is slow: the Sun is 1.3 to 4 times farther after one second (the planets still drawn) and the hand-over to the star sky is between 1.0 and 2.0 s', () => {
  for (const [n, D] of STARS) {
    const r1 = (along(0.2, D, R0) * D) / AU_LY / 40 // 1 s
    assert.ok(r1 > 1.3 && r1 < 4, `${n}: ${r1.toFixed(1)}x farther at 1 s`)
    const u = whenAt(HAND_AU * AU_LY, D, R0); assert.ok(u > 0.2 && u < 0.4, `${n}: hand-over at ${(u * 5).toFixed(2)} s`)
    assert.ok(along(0.25, D, R0) < 0.001, `${n}: at 25% of the time under 0.1% of the way`)
  }
})

test('the distance covered at 25, 50 and 75 percent of the time (the numbers in docs/satpov-v2-c3b.md) and a speed that ramps up and never stalls', () => {
  for (const [n, D] of STARS) {
    const a = [0.25, 0.5, 0.75].map((u) => along(u, D, R0)); assert.ok(a[1] > 0.05 && a[1] < 0.25, `${n}: 50% ${a[1]}`); assert.ok(a[2] > 0.8 && a[2] < 0.92, `${n}: 75% ${a[2]}`)
    const v = (u: number) => (along(u + 1e-4, D, R0) - along(u - 1e-4, D, R0)) / 2e-4
    assert.ok(v(0.001) < v(0.1) && v(0.1) < v(0.3) && v(0.3) < v(0.5), `${n}: speed rises over the first half`)
    for (let u = 0.3; u <= 0.97; u += 0.01) assert.ok(v(u) > v(0.001) * 100, `${n}: never stalls at ${u.toFixed(2)}`)
  }
})

test('the mode always leaves: from every state, leaving or an error in the frame loop ends in off, and off stays off', () => {
  const all: Ph[] = ['pan', 'blink', 'fly', 'done', 'off']
  for (const p of all) { assert.equal(next(p, 'leave'), 'off'); assert.equal(next(p, 'error'), 'off') }
  for (const e of ['skip', 'end', 'leave', 'error'] as const) assert.equal(next('off', e), 'off')
  assert.equal(next('pan', 'skip'), 'fly'); assert.equal(next('blink', 'skip'), 'fly'); assert.equal(next('fly', 'skip'), 'done'); assert.equal(next('done', 'skip'), 'done')
  assert.deepEqual(['pan', 'blink', 'fly', 'done'].map((p) => next(p as Ph, 'end')), ['blink', 'fly', 'done', 'done'])
})

test('every control that navigates is one the mode leaves on at once: the chips and their panels, Find a star, Find spacecraft, Back to solar system (its own Back flies back instead)', () => {
  const src = (f: string) => readFileSync(new URL(`../src/satpov2/${f}`, import.meta.url), 'utf8')
  const need: [string, string][] = [['topnav.ts', 'sp2-nav'], ['topnav.ts', 'sp2-panel'], ['mount.ts', 'sp2-back'], ['craft.ts', 'sp2-find'], ['skytools.ts', 'sp2-find']]
  for (const [f, cls] of need) { assert.ok(src(f).includes(cls), `${f} has ${cls}`); assert.ok(LEAVE.includes(`.${cls}`), `${cls} leaves`) }
})

test('the camera moves on a straight line to the star and so always faces the star (the look never turns), from any start', () => {
  const ang = (a: number[], b: number[]) => Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))))) * 180 / Math.PI
  for (const [, D] of STARS) for (const a of [[40, 5, -20], [-1, 0.2, 0.3], [0, 300, 0]] as [number, number, number][]) {
    const P = [0.3 * D, -0.5 * D, 0.81 * D], A = a.map((v) => v * AU_LY), r0 = Math.hypot(...a) * AU_LY
    const fwd = P.map((v, i) => v - A[i]) // the first direction of travel, kept for the whole flight
    for (let i = 0; i <= 200; i++) {
      const g = share(i / 200, D, r0), pos = A.map((v, k) => v + (P[k] - v) * g), toStar = P.map((v, k) => v - pos[k])
      if (i < 200) assert.ok(ang(fwd, toStar) < 1e-3, `facing the star at ${i}`)
    }
    assert.ok(Math.abs(share(0, D, r0)) < 1e-12 && Math.abs(share(1, D, r0) - 1) < 1e-12)
  }
})

test('Show the Sun: the turn takes angle / 35 degrees per second, between 1.5 and 4 s; the look turns along the great circle, smoothly, to exactly the Sun', () => {
  assert.equal(turnMs(20), 1500); assert.equal(turnMs(90), 2571); assert.equal(turnMs(170), 4000); assert.equal(turnMs(52.5), 1500); assert.equal(turnMs(140), 4000)
  const a: V3 = [0, 0, -1], b: V3 = [Math.sin(2), 0, -Math.cos(2)] // 2 radians apart
  const ang = (u: V3, v: V3) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])))
  let last = a, step0 = 0, maxStep = 0
  for (let i = 1; i <= 200; i++) { const p = slerp(a, b, sm(i / 200)); assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-9); assert.ok(Math.abs(ang(a, p) + ang(p, b) - 2) < 1e-9, 'on the arc'); const st = ang(last, p); if (i === 1) step0 = st; maxStep = Math.max(maxStep, st); last = p }
  assert.ok(step0 < maxStep / 20, 'no jump at the start: the first step is a small fraction of the largest'); assert.ok(ang(last, b) < 1e-9, 'ends at the Sun')
})

test('the return flight: the outbound share mirrored in time, monotonic, from the star to where the camera started in 5 s, slow at its end', () => {
  for (const [, D] of STARS) {
    const r0 = 40 * AU_LY; let last = backShare(0, D, r0); assert.ok(Math.abs(last) < 1e-12 && Math.abs(backShare(1, D, r0) - 1) < 1e-12)
    for (let i = 1; i <= 1000; i++) { const g = backShare(i / 1000, D, r0); assert.ok(g >= last - 1e-12); last = g }
    for (const u of [0.25, 0.5, 0.75]) assert.ok(Math.abs(backShare(u, D, r0) - (1 - share(1 - u, D, r0))) < 1e-12, 'mirrored')
    const v = (u: number) => (backShare(u + 1e-4, D, r0) - backShare(u - 1e-4, D, r0)) / 2e-4
    assert.ok(v(0.999) < v(0.5) / 1e6 && v(0.99) < v(0.5) / 1e4, 'it is slow at its end: the last stretch is a crawl against the middle')
  }
})
test('the return states: Back after the arrival flies back; before it, and an error or leaving, end the mode; the return ends in off and a press skips inside it', () => {
  assert.equal(next('done', 'back'), 'ret'); for (const p of ['pan', 'blink', 'fly'] as Ph[]) assert.equal(next(p, 'back'), 'off')
  assert.equal(next('ret', 'skip'), 'ret'); assert.equal(next('ret', 'end'), 'off'); assert.equal(next('ret', 'leave'), 'off'); assert.equal(next('ret', 'error'), 'off'); assert.equal(next('off', 'back'), 'off')
})
test('speed is continuous at the hand-overs: at the 400 AU hand-over (a tenth of a millisecond either side) and 250 ms into the flight, the speed differs by under 15 percent, from any start scale (the steepness of the speed itself is reported in the notes)', () => {
  for (const [, D] of STARS) for (const r0AU of [2.5e-5, 1e-3, 1, 53.7]) {
    const r0 = r0AU * AU_LY, v = (u: number) => (share(u + 1e-5, D, r0) - share(u - 1e-5, D, r0)) / 2e-5, uh = whenAt(HAND_AU * AU_LY, D, r0)
    for (const [u, e] of [[uh, 2e-6], [0.05, 2e-4]]) { const a = v(u - e), b = v(u + e); assert.ok(Math.abs(a - b) / Math.max(a, b) < 0.15, `${D} ly from ${r0AU} AU at ${u}: ${a} against ${b}`) }
  }
})
