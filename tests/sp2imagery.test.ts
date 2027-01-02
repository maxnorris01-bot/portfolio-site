import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEBOUNCE_MS, cappedDay, dayChanged, dayOf, imageryLabel } from '../src/satpov2/imgday.ts'

const T = Date.UTC(2026, 11, 29, 12, 0, 0)

test('the imagery day is the clock\'s UTC day', () => {
  assert.equal(dayOf(T), '2026-12-29')
  assert.equal(dayOf(Date.UTC(2026, 11, 29, 23, 59, 59, 999)), '2026-12-29')
  assert.equal(dayOf(Date.UTC(2026, 11, 30, 0, 0, 0)), '2026-12-30')
})

test('a day later than the newest available shows the newest; an earlier one shows itself', () => {
  assert.equal(cappedDay('2027-01-05', '2026-12-28'), '2026-12-28')
  assert.equal(cappedDay('2026-12-28', '2026-12-28'), '2026-12-28')
  assert.equal(cappedDay('2026-12-23', '2026-12-28'), '2026-12-23')
  assert.equal(cappedDay('2026-12-30', null), '2026-12-30') // no answer from the service yet: the wanted day is asked for
})

test('the label: the date only when the clock\'s day is shown, "(latest available)" otherwise', () => {
  assert.equal(imageryLabel('2026-12-29', '2026-12-29'), 'Imagery: NASA GIBS, VIIRS NOAA-20, 2026-12-29')
  assert.equal(imageryLabel('2026-12-28', '2026-12-31'), 'Imagery: NASA GIBS, VIIRS NOAA-20, 2026-12-28 (latest available)')
  assert.equal(imageryLabel('2026-12-28', '2026-12-31', 'X'), 'Imagery: X, 2026-12-28 (latest available)')
})

test('a load only when the UTC day changes: not per tick, not within a day, at 50x a day takes 29 minutes', () => {
  assert.equal(dayChanged(T, T + 1000), false)
  assert.equal(dayChanged(T, T + 11 * 3600000 + 59 * 60000), false)
  assert.equal(dayChanged(T, T + 12 * 3600000), true)
  // 50x for ten minutes of real time is 500 minutes of clock time: at most one day change
  let t = Date.UTC(2026, 11, 29, 0, 0, 0), changes = 0
  for (let i = 0; i < 600 * 60; i++) { const n = t + (1000 / 60) * 50; if (dayChanged(t, n)) changes++; t = n }
  assert.ok(changes <= 1, `${changes}`)
  // an hour at 50x crosses at most three days... 50 h: two changes
  t = Date.UTC(2026, 11, 29, 0, 0, 0); changes = 0
  for (let i = 0; i < 3600 * 60; i++) { const n = t + (1000 / 60) * 50; if (dayChanged(t, n)) changes++; t = n }
  assert.equal(changes, 2)
})

test('the debounce: a scrubber sweep that changes the day many times asks for one load after it settles', () => {
  assert.equal(DEBOUNCE_MS, 600)
  // simulate the page's rule: each change restarts a timer; only a quiet 600 ms loads
  const changes = [0, 100, 200, 350, 500, 700, 1500, 1600, 3000], loads: number[] = []
  let timer: number | null = null
  for (const at of changes) { if (timer !== null && at >= timer) loads.push(timer); timer = at + DEBOUNCE_MS }
  if (timer !== null) loads.push(timer)
  assert.equal(loads.length, 3) // after 700 (quiet until 1300), after 1600, after 3000
})
