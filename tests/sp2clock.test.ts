// C3c 2, 3, 8: the one clock (advance with rate, pause, set, clamp, the limit event, live, subscribe, no drift against a fake frame clock), the world rebuilt in place for any time equals the page's own function at that time, the orbit-loop
// rebuild rule, the held-craft rule, and the source rule: no module of the page reads real now except the justified list.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { DAY, RANGE, caption, createClock, heldAt, loopDue, refreshWorld } from '../src/satpov2/clock.ts'
import { computeFocusWorld } from '../src/satpov2/world.ts'

const REAL0 = Date.UTC(2026, 11, 29, 12, 0, 0)
test('the clock advances with the elapsed frame time times the rate, pauses, jumps, and goes live', () => {
  let real = REAL0; const c = createClock(() => real, REAL0)
  assert.equal(c.isLive, true); c.tick(0); real += 1000; c.tick(1000); assert.equal(c.now(), real) // Live follows real now
  c.setRate(50); assert.equal(c.isLive, false); const t0 = c.now(); c.tick(2000); assert.equal(c.now(), t0 + 50 * 1000); real += 1000; c.tick(3000); assert.equal(c.now(), t0 + 100 * 1000)
  c.pause(); const tp = c.now(); c.tick(4000); assert.equal(c.now(), tp); c.play(); c.tick(5000); assert.equal(c.now(), tp + 50 * 1000) // (the frame after play counts from the last frame: 1 s at 50x)
  c.set(REAL0 - 3 * DAY); assert.equal(c.now(), REAL0 - 3 * DAY); assert.equal(c.isLive, false)
  c.setRate(1); c.goLive(); assert.equal(c.isLive, true); assert.equal(c.now(), real)
})
test('the range is real now plus or minus 7 days: set clamps, an end pauses the clock and says which end', () => {
  const real = REAL0, c = createClock(() => real, REAL0), ends: string[] = []; c.onLimit((e) => ends.push(e))
  assert.deepEqual(c.range(), [REAL0 - RANGE, REAL0 + RANGE])
  c.set(REAL0 + 30 * DAY); assert.equal(c.now(), REAL0 + RANGE); assert.equal(c.paused, true); assert.deepEqual(ends, ['future'])
  c.play(); c.set(REAL0 - 30 * DAY); assert.equal(c.now(), REAL0 - RANGE); assert.deepEqual(ends, ['future', 'past'])
  // a 50x run from 6 days back reaches the end of the future side and stops there, once
  const d = createClock(() => real, REAL0); const e2: string[] = []; d.onLimit((x) => e2.push(x)); d.set(REAL0 - 6 * DAY); d.play(); d.setRate(50)
  let f = 0; for (let i = 0; i < 100000 && !d.paused; i++) { f += 1000; d.tick(f) }
  assert.equal(d.now(), REAL0 + RANGE); assert.deepEqual(e2, ['future']); assert.equal(d.paused, true)
  const before = d.now(); d.tick(f + 100); assert.equal(d.now(), before) // paused: no more motion, no second event
})
test('subscribers hear every change and can leave', () => {
  const c = createClock(() => REAL0, REAL0), heard: string[] = [], off = c.subscribe((_, w) => heard.push(w))
  c.set(REAL0 + 1000); c.setRate(5); c.pause(); off(); c.play(); assert.deepEqual(heard, ['set', 'rate', 'pause'])
})
test('no drift: the time is the start plus the summed frame times times the rate, at rate 1 and at 50x, over 60 s of uneven frames', () => {
  for (const rate of [1, 50]) {
    const c = createClock(() => REAL0, REAL0); c.set(REAL0 - 6 * DAY); c.setRate(rate); c.play()
    let f = 0, sum = 0, prev = 0; c.tick(0); let seed = 1
    while (f < 60000) { seed = (seed * 16807) % 2147483647; const dt = 8 + (seed % 2000) / 100; f += dt; c.tick(f); sum += f - prev; prev = f }
    assert.ok(Math.abs(c.now() - (REAL0 - 6 * DAY + sum * rate)) < 1e-4, `rate ${rate}: ${c.now() - (REAL0 - 6 * DAY + sum * rate)} ms`)
  }
})
test('the world rebuilt in place for T equals the page\'s own function at T (positions, orbits, tracks, moon, satellites), and the arrays keep their identity', () => {
  const T0 = new Date(Date.UTC(2026, 11, 26, 20)), w = computeFocusWorld(T0), pos0 = w.planets.map((p) => p.pos), orbit0 = w.planets.map((p) => p.orbit)
  for (const dd of [-7, -1, 0, 1, 7, -4.5, 2.25, 5.5, -2, 3.75]) {
    const T = new Date(REAL0 + dd * DAY); refreshWorld(w, T, computeFocusWorld); const ref = computeFocusWorld(T)
    assert.equal(w.time.getTime(), T.getTime())
    w.planets.forEach((p, i) => { assert.deepEqual(p.pos, ref.planets[i].pos); assert.deepEqual(p.orbit, ref.planets[i].orbit); assert.deepEqual(p.track, ref.planets[i].track); assert.equal(p.pos, pos0[i]); assert.equal(p.orbit, orbit0[i]) })
    assert.deepEqual(w.moon!.pos, ref.moon!.pos); w.satellites!.forEach((s, i) => { assert.deepEqual(s.pos, ref.satellites![i].pos); assert.deepEqual(s.track, ref.satellites![i].track) })
  }
})
test('the orbit-loop rebuild rule: a loop is rebuilt once the clock is one vertex spacing from the time it was built', () => {
  const P = 88 * DAY, V = 360 // Mercury
  assert.equal(loopDue(REAL0, REAL0, P, V), false); assert.equal(loopDue(REAL0, REAL0 + P / V - 1, P, V), false); assert.equal(loopDue(REAL0, REAL0 + P / V, P, V), true); assert.equal(loopDue(REAL0, REAL0 - 7 * DAY, P, V), true)
  assert.equal(loopDue(REAL0, REAL0 + 7 * DAY, 164.8 * 365.25 * DAY, V), false) // Neptune: a week is a small part of one spacing
})
test('the caption follows the clock; a craft past the end of its table is held at its last sample (flagged with the date)', () => {
  assert.equal(caption(Date.UTC(2026, 11, 26, 20, 0)), 'Positions at 2026-12-26 20:00 UTC')
  assert.deepEqual(heldAt(Date.UTC(2027, 0, 4), Date.UTC(2027, 0, 5)), { held: true, lastSample: '2027-01-04' }); assert.equal(heldAt(Date.UTC(2027, 0, 4), Date.UTC(2027, 0, 3)).held, false)
})
test('source rule: the only reads of real now in src/satpov2 are the justified ones (data freshness, the imagery day, the engine anchor); a new one must be added here with its reason', () => {
  const dir = new URL('../src/satpov2/', import.meta.url), count = (re: RegExp) => { const out: Record<string, number> = {}; for (const f of readdirSync(dir).filter((n) => /\.(ts|tsx)$/.test(n))) { const m = readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').match(re); if (m) out[f] = m.length } return out }
  assert.deepEqual(count(/Date\.now\(\)/g), { 'clockhook.ts': 1, 'clockrow.ts': 1, 'craft.ts': 1, 'earthsat.ts': 2 }) // clockhook.ts (C3d B: moved from earthhandoff.ts): the DEV clock hook's anchor of the engine's scrub clock (anchorRealMs, as earthsat.ts); craft.ts: a table that ended before real now is stale (data freshness: stays real); earthsat.ts: the engine's scrub anchor (follows the clock in C3d)
  assert.deepEqual(count(/new Date\(\)/g), {}) // C3d C: the imagery day is the clock's UTC day (earthsat.ts `clockDate`: the clock's time the engine reports, real now only until the clock is touched: the second Date.now() above)
})

// ---- C3f: the range and the rate alone ----
test('C3f: the clock\'s range each way is settable (a year at solar-system scale, 7 days at Earth scale); a rate alone does not unpause', () => {
  const real = 1_000_000_000_000
  const c = createClock(() => real, real)
  assert.deepEqual(c.range(), [real - 7 * DAY, real + 7 * DAY]); assert.equal(c.span, 7 * DAY)
  c.setRange(365 * DAY); assert.deepEqual(c.range(), [real - 365 * DAY, real + 365 * DAY])
  assert.equal(c.set(real + 300 * DAY), real + 300 * DAY) // a year's range holds 300 days
  c.setRange(7 * DAY); assert.equal(c.set(real + 300 * DAY), real + 7 * DAY) // the seven days' does not
  // negative rates run the clock backwards; an end pauses it
  const d = createClock(() => real, real, 365 * DAY); let hit: string | null = null; d.onLimit((e) => { hit = e })
  d.setRate(-86400); d.play(); d.tick(0); d.tick(1000); assert.ok(Math.abs(d.now() - (real - 86400000)) < 1, `${d.now() - real}`)
  for (let i = 2; i <= 400; i++) d.tick(i * 1000)
  assert.equal(hit, 'past'); assert.equal(d.paused, true); assert.equal(d.now(), real - 365 * DAY)
  // setRateOnly keeps a pause
  const e = createClock(() => real, real); e.setRate(50); e.pause(); e.setRateOnly(1); assert.equal(e.paused, true); assert.equal(e.rate, 1)
})
