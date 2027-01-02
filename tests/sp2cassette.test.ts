// C3g: there is no cassette any more (it was the solar-system views' Rewind and Fast forward at a day a second over a year each way): the time controls exist only at Earth scale. This file (added in C3f) now tests the rule.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as rowlogic from '../src/satpov2/rowlogic.ts'
import { RANGE, createClock } from '../src/satpov2/clock.ts'

const src = (f: string) => readFileSync(new URL(`../src/satpov2/${f}`, import.meta.url), 'utf8')

test('no cassette exists: no Rewind, no Fast forward, no 86,400x, no year range, no end-of-range message for a year', () => {
  const names = Object.keys(rowlogic)
  for (const n of names) assert.ok(!/cassette|CASSETTE|YEAR/i.test(n), n)
  for (const f of ['clockrow.ts', 'rowlogic.ts', 'clock.ts', 'clockhook.ts', 'craft.css']) {
    const t = src(f)
    assert.ok(!/Fast forward|Rewind|\b86400\b|CASSETTE|cassette|1 year|-1 y|\+1 y|YEAR_RANGE|CLAMP_MESSAGE/.test(t.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), `${f}: a cassette word is left in code`)
  }
})

test('the clock\'s range is 7 days each way, always', () => {
  const real = 1_700_000_000_000, DAY = 86400000
  assert.equal(RANGE, 7 * DAY)
  const c = createClock(() => real, real)
  assert.deepEqual(c.range(), [real - 7 * DAY, real + 7 * DAY])
  assert.equal(c.set(real + 30 * DAY), real + 7 * DAY) // a year's worth of time does not exist any more
  assert.equal((c as unknown as { setRange?: unknown }).setRange, undefined)
})

test('no clock row outside Earth scale: the row is hidden there and the page never shows the time', () => {
  const row = src('clockrow.ts')
  assert.ok(row.includes('earthScale(bodyOf(host), inStar(host))'), 'the row follows the Earth-scale rule')
  assert.ok(row.includes('row.hidden = !on'), 'hidden, not styled away, outside it')
  for (const b of ['', 'Sun', 'Mars', 'Jupiter', 'Saturn', 'Neptune']) assert.equal(rowlogic.earthScale(b), false, b)
  assert.equal(rowlogic.earthScale('Earth'), true)
})
