import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createClock } from '../src/satpov2/clock.ts'
import { earthScale, transition, type Transition } from '../src/satpov2/rowlogic.ts'

type V = { body: string; star?: boolean }
const E: V = { body: 'Earth' }, VFH: V = { body: 'Earth' }, MOON: V = { body: 'Moon' }, LRO: V = { body: 'Moon' } // View from here and a craft of the Moon sit in the Earth or the Moon body
const SYS: V = { body: '' }, SUN: V = { body: 'Sun' }, MARS: V = { body: 'Mars' }, VOY: V = { body: '' } /* a free camera on an outer craft */, STAR: V = { body: 'Earth', star: true }

// the routes of the brief: [name, from, to, what the clock does]
const ROUTES: [string, V, V, Transition][] = [
  ['Earth view to a planet tab (Mars)', E, MARS, 'reset'], ['Earth view to the System tab', E, SYS, 'reset'], ['Earth view to the Sun tab', E, SUN, 'reset'],
  ['Earth view, Back to solar system', E, SYS, 'reset'],
  ['Earth view, Find a star and Fly to here (star mode)', E, STAR, 'reset'], ['Moon, Find a star and Fly to here', MOON, { body: 'Moon', star: true }, 'reset'],
  ['Earth view, Find spacecraft, Navigate here to an outer craft (Voyager 1: a free camera)', E, VOY, 'reset'],
  ['Earth view, Navigate here to a craft of the Moon (LRO)', E, LRO, 'keep'], ['Earth view to View from here', E, VFH, 'keep'], ['View from here to the Moon', VFH, MOON, 'keep'], ['the Moon to the Earth view', MOON, E, 'keep'],
  ['Earth view to a satellite (it stays in the Earth view)', E, E, 'keep'],
  ['the System tab to Mars (the clock is live there anyway)', SYS, MARS, 'none'], ['Mars to the Earth view (enters Earth scale: starts live)', MARS, E, 'none'], ['System to the Earth view', SYS, E, 'none'],
  ['return from a star to the Earth view', STAR, E, 'none'], ['star mode to the System tab', STAR, SYS, 'none'],
]
test('the route table: leaving Earth scale resets to live, moving between Earth-scale views keeps the clock, everything else does nothing', () => {
  for (const [name, from, to, want] of ROUTES) assert.equal(transition(from, to), want, name)
})

test('the offset can only exist at Earth scale: the rule is a function of the body alone (and star mode)', () => {
  for (const b of ['Earth', 'Moon']) { assert.equal(earthScale(b), true); assert.equal(earthScale(b, true), false) }
  for (const b of ['', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Io']) { assert.equal(earthScale(b), false); assert.equal(earthScale(b, true), false) }
})

test('on the clock: a +3 day offset with a rate and a pause is kept while the view stays at Earth scale, and goLive puts everything back', () => {
  const real = 1_700_000_000_000, DAY = 86400000, c = createClock(() => real, real)
  c.set(real + 3 * DAY); c.setRate(50); c.play(); c.pause()
  // Earth view -> View from here -> the Moon: 'keep': the clock is not touched
  for (const [a, b] of [[E, VFH], [VFH, MOON], [MOON, E]] as [V, V][]) { assert.equal(transition(a, b), 'keep'); assert.equal(c.now(), real + 3 * DAY); assert.equal(c.rate, 50); assert.equal(c.paused, true) }
  // leaving: 'reset' = goLive: offset 0, 1x, not paused, live
  assert.equal(transition(MOON, MARS), 'reset'); c.goLive()
  assert.equal(c.now(), real); assert.equal(c.rate, 1); assert.equal(c.paused, false); assert.equal(c.isLive, true)
  // a paused clock at -2 days is not paused after leaving
  c.set(real - 2 * DAY); c.pause(); assert.equal(c.paused, true)
  assert.equal(transition(E, SYS), 'reset'); c.goLive(); assert.equal(c.paused, false); assert.equal(c.now(), real)
})

test('the row component applies the rule: reset on leaving only, in the observer that runs before the next paint', () => {
  const row = readFileSync(new URL('../src/satpov2/clockrow.ts', import.meta.url), 'utf8')
  assert.ok(row.includes("attributeFilter: ['data-fx', 'class']"), 'the focused body and star mode (the map\'s class) are watched')
  assert.ok(row.includes('if (!on && was)') && row.includes('e.live()'), 'leaving Earth scale puts the clock back to live')
  assert.ok(!/if \(on && !was\)[^\n]*\.live\(\)/.test(row), 'entering Earth scale does not touch the clock')
})
