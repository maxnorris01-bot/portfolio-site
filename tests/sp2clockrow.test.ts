import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DAY, LABELS, RANGE, SPEEDS, STEPS, TICKS, clampTime, earthScale, endMessage, fromSlider, isHistory, isPrediction, pressedOf, rangeOf, toSlider } from '../src/satpov2/rowlogic.ts'

const NOW = Date.UTC(2026, 11, 29, 12, 0, 0)

test('the speeds and the controls: Pause, Live, 1x, 5x, 10x, 50x', () => {
  assert.deepEqual(LABELS, ['Pause', 'Live', '1x', '5x', '10x', '50x'])
  assert.deepEqual([...SPEEDS], [1, 5, 10, 50])
})

test('exactly one control is marked: Live untouched, Pause when paused, else the speed', () => {
  assert.equal(pressedOf({ live: true, paused: false, rate: 1 }), 'Live')
  assert.equal(pressedOf({ live: false, paused: true, rate: 50 }), 'Pause')
  assert.equal(pressedOf({ live: false, paused: false, rate: 1 }), '1x')
  for (const r of SPEEDS) assert.equal(pressedOf({ live: false, paused: false, rate: r }), `${r}x`)
  assert.equal(pressedOf({ live: true, paused: true, rate: 1 }), 'Pause') // a paused clock is never "Live"
})

test('the range is seven days back to seven days ahead of real now; the scrubber sits in the middle at now', () => {
  assert.deepEqual(rangeOf(NOW), [NOW - 7 * DAY, NOW + 7 * DAY])
  assert.equal(RANGE, 7 * DAY)
  assert.equal(toSlider(NOW, NOW), STEPS / 2)
  assert.equal(toSlider(NOW - 7 * DAY, NOW), 0); assert.equal(toSlider(NOW + 7 * DAY, NOW), STEPS)
  assert.equal(fromSlider(0, NOW), NOW - 7 * DAY); assert.equal(fromSlider(STEPS, NOW), NOW + 7 * DAY); assert.equal(fromSlider(STEPS / 2, NOW), NOW)
})

test('the range clamp: outside it the time is held at the end and the end is named', () => {
  assert.deepEqual(clampTime(NOW + 8 * DAY, NOW), { ms: NOW + 7 * DAY, end: 'future' })
  assert.deepEqual(clampTime(NOW - 9 * DAY, NOW), { ms: NOW - 7 * DAY, end: 'past' })
  assert.deepEqual(clampTime(NOW + 3 * DAY, NOW), { ms: NOW + 3 * DAY, end: null })
  assert.equal(toSlider(NOW + 99 * DAY, NOW), STEPS); assert.equal(toSlider(NOW - 99 * DAY, NOW), 0)
  assert.equal(fromSlider(5000, NOW), NOW + 7 * DAY); assert.equal(fromSlider(-5, NOW), NOW - 7 * DAY)
  // the slider round trip loses less than one step
  for (const d of [-6.3, -1, 0, 0.5, 4.2, 6.9]) assert.ok(Math.abs(fromSlider(toSlider(NOW + d * DAY, NOW), NOW) - (NOW + d * DAY)) <= RANGE / STEPS)
})

test('the message at an end of the range (spoken once, in a live region)', () => {
  assert.equal(endMessage('future'), 'Reached the end of the range: 7 days ahead. Paused.')
  assert.equal(endMessage('past'), 'Reached the end of the range: 7 days back. Paused.')
})

test('the prediction label: later than real now plus one minute', () => {
  assert.equal(isPrediction(NOW, NOW), false)
  assert.equal(isPrediction(NOW + 60000, NOW), false)
  assert.equal(isPrediction(NOW + 60001, NOW), true)
  assert.equal(isPrediction(NOW - 3 * DAY, NOW), false)
  assert.equal(isPrediction(NOW + 7 * DAY, NOW), true)
})

// ---- C3g: the time controls exist only at Earth scale ----
test('C3g: Earth scale is the Earth and the Moon (not star mode); every other view has no row', () => {
  for (const b of ['Earth', 'Moon']) assert.equal(earthScale(b), true, b)
  for (const b of ['', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Io', 'Titan']) assert.equal(earthScale(b), false, b || 'System or a free camera (an outer craft)')
  assert.equal(earthScale('Earth', true), false) // star mode: no row, and the clock is live
  assert.deepEqual(TICKS, ['-7 d', 'now', '+7 d'])
})

test('C3g: the range is 7 days each way; the speed row\'s messages and labels', () => {
  assert.equal(RANGE, 7 * DAY); assert.deepEqual(rangeOf(NOW), [NOW - 7 * DAY, NOW + 7 * DAY])
  assert.equal(toSlider(NOW + 30 * DAY, NOW), STEPS); assert.equal(toSlider(NOW - 30 * DAY, NOW), 0) // outside: held at the end
  assert.deepEqual(clampTime(NOW + 8 * DAY, NOW), { ms: NOW + 7 * DAY, end: 'future' })
  assert.equal(endMessage('future'), 'Reached the end of the range: 7 days ahead. Paused.')
  // the history label mirrors the prediction label
  assert.equal(isHistory(NOW - 60000, NOW), false); assert.equal(isHistory(NOW - 60001, NOW), true); assert.equal(isHistory(NOW + DAY, NOW), false)
})
