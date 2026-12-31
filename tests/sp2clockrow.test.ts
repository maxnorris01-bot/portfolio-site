import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLAMP_MESSAGE, DAY, LABELS, RANGE, RANGE_MS, SPEEDS, STEPS, TICKS, clampTime, classChange, endMessage, fromSlider, isHistory, isPrediction, pressedOf, rangeOf, rowClassOf, toSlider } from '../src/satpov2/rowlogic.ts'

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

// ---- C3f: the two row classes ----
test('C3f: the row class by view: Earth scale gets the speed row, everything else the cassette', () => {
  for (const b of ['Earth', 'Moon']) assert.equal(rowClassOf(b), 'speed', b)
  for (const b of ['', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Io', 'Titan']) assert.equal(rowClassOf(b), 'cassette', b || 'System or a free camera (a craft)')
  assert.deepEqual(TICKS.speed, ['-7 d', 'now', '+7 d']); assert.deepEqual(TICKS.cassette, ['-1 y', 'now', '+1 y'])
})

test('C3f: the cassette spans a year each way, the speed row 7 days; the scrubber and the clamp follow the class', () => {
  assert.equal(RANGE_MS.speed, 7 * DAY); assert.equal(RANGE_MS.cassette, 365 * DAY); assert.equal(RANGE, 7 * DAY)
  assert.deepEqual(rangeOf(NOW, 'cassette'), [NOW - 365 * DAY, NOW + 365 * DAY])
  assert.equal(toSlider(NOW, NOW, 'cassette'), STEPS / 2)
  assert.equal(toSlider(NOW + 30 * DAY, NOW, 'speed'), Math.round(((7 + 30) / 14) * STEPS) > STEPS ? STEPS : toSlider(NOW + 30 * DAY, NOW, 'speed')) // outside the 7 days: clamped to the end
  assert.equal(toSlider(NOW + 30 * DAY, NOW, 'speed'), STEPS)
  assert.ok(Math.abs(toSlider(NOW + 30 * DAY, NOW, 'cassette') - Math.round((0.5 + 30 / 730) * STEPS)) <= 1)
  assert.equal(fromSlider(STEPS, NOW, 'cassette'), NOW + 365 * DAY); assert.equal(fromSlider(0, NOW, 'cassette'), NOW - 365 * DAY)
  assert.deepEqual(clampTime(NOW + 400 * DAY, NOW, 'cassette'), { ms: NOW + 365 * DAY, end: 'future' })
  assert.deepEqual(clampTime(NOW + 100 * DAY, NOW, 'cassette'), { ms: NOW + 100 * DAY, end: null })
  assert.equal(endMessage('future', 'cassette'), 'Reached the end of the range: 1 year ahead. Paused.')
  assert.equal(endMessage('past', 'cassette'), 'Reached the end of the range: 1 year behind. Paused.')
  assert.equal(endMessage('future'), 'Reached the end of the range: 7 days ahead. Paused.') // the speed row's words are unchanged
})

test('C3f: the history label (cassette) is the mirror of the prediction label', () => {
  assert.equal(isHistory(NOW, NOW), false); assert.equal(isHistory(NOW - 60000, NOW), false); assert.equal(isHistory(NOW - 60001, NOW), true); assert.equal(isHistory(NOW + DAY, NOW), false)
})

test('C3f: from a solar-system view to an Earth-scale one the time is moved into 7 days, said so, and a running rate goes back to 1x', () => {
  const run = { live: false, paused: false, rate: 86400 }
  const a = classChange('speed', { ...run, ms: NOW + 30 * DAY }, NOW)
  assert.deepEqual(a, { ms: NOW + 7 * DAY, clamped: true, resetRate: true }); assert.equal(CLAMP_MESSAGE, 'Time moved back into the 7-day range for this view.')
  assert.deepEqual(classChange('speed', { ...run, ms: NOW - 400 * DAY }, NOW), { ms: NOW - 7 * DAY, clamped: true, resetRate: true })
  assert.deepEqual(classChange('speed', { ...run, ms: NOW + 3 * DAY }, NOW), { ms: NOW + 3 * DAY, clamped: false, resetRate: true }) // inside: not moved
  assert.deepEqual(classChange('speed', { live: false, paused: true, rate: 50, ms: NOW + 30 * DAY }, NOW), { ms: NOW + 7 * DAY, clamped: true, resetRate: true }) // paused stays paused: the engine resets the rate alone and keeps the pause
  assert.deepEqual(classChange('speed', { live: true, paused: false, rate: 1, ms: NOW }, NOW), { ms: NOW, clamped: false, resetRate: false }) // Live stays Live
  assert.deepEqual(classChange('cassette', { live: false, paused: false, rate: 50, ms: NOW + 3 * DAY }, NOW), { ms: NOW + 3 * DAY, clamped: false, resetRate: true }) // to the cassette: never clamped, the rate back to 1x
  assert.deepEqual(classChange('cassette', { live: false, paused: false, rate: 1, ms: NOW + 3 * DAY }, NOW), { ms: NOW + 3 * DAY, clamped: false, resetRate: false })
})
