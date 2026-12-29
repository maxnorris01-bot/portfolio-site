// C3c U2: the star card's summary sentence, the naked-eye rule, the scale arithmetic, the temperature classes.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLASSES, classOfTemp, colourLine, kindWord, linPos, logPos, nakedEye, summary, tempPos, uncBar, variability } from '../src/satpov2/starfacts.ts'

test('naked-eye rule: 2.5 or brighter is easy in towns, up to 6.5 visible in dark skies, fainter too faint', () => {
  assert.equal(nakedEye(-1.4), 'easy to see even in towns'); assert.equal(nakedEye(2.5), 'easy to see even in towns')
  assert.equal(nakedEye(2.51), 'visible to the naked eye in dark skies'); assert.equal(nakedEye(6.5), 'visible to the naked eye in dark skies')
  assert.equal(nakedEye(6.51), 'too faint for the naked eye')
})
test('the summary sentence comes from the data fields only, with the estimated wording and missing fields dropped', () => {
  assert.equal(summary({ kind: 'orange giant', lyText: '353', dist: 'measured', mag: 4.4 }), 'An orange giant about 353 light-years away, visible to the naked eye in dark skies (magnitude 4.4).')
  assert.equal(summary({ kind: 'white star', lyText: '8.6', dist: 'measured', mag: -1.44 }), 'A white star about 8.6 light-years away, easy to see even in towns (magnitude −1.4).')
  assert.equal(summary({ kind: 'blue-white supergiant', lyText: '1,483', dist: 'estimated', mag: 1.25 }), 'A blue-white supergiant about 1,483 light-years away (estimated), easy to see even in towns (magnitude 1.3).')
  assert.equal(summary({ kind: null, lyText: null, dist: 'measured', mag: 7.9 }), 'A star, too faint for the naked eye (magnitude 7.9).')
  assert.equal(kindWord('orange giant', 'orange'), 'orange giant'); assert.equal(kindWord('white', 'white'), 'white star'); assert.equal(kindWord(null, 'blue'), 'blue star'); assert.equal(kindWord(null, null), null)
})
test('scale arithmetic: log and linear positions, the uncertainty bar, the temperature strip', () => {
  assert.equal(logPos(1, 1, 1e5, 280), 0); assert.ok(Math.abs(logPos(1e5, 1, 1e5, 280) - 280) < 1e-9); assert.ok(Math.abs(logPos(316.2278, 1, 1e5, 280) - 140) < 0.01)
  assert.equal(logPos(1e9, 1, 1e5, 280), 280); assert.equal(logPos(0.001, 1, 1e5, 280), 0)
  assert.equal(linPos(5, -2, 12, 280), 140); assert.equal(linPos(6.5, -2, 12, 280), 170)
  const [a, b] = uncBar(177.3, 7.7, 1, 1e5, 280); assert.ok(a < logPos(177.3, 1, 1e5, 280) && logPos(177.3, 1, 1e5, 280) < b)
  assert.equal(uncBar(5, 20, 1, 1e5, 280)[0], 0) // the lower end never goes below the scale
  assert.ok(tempPos(40000, 280) < 1e-9 && Math.abs(tempPos(2400, 280) - 280) < 1e-9 && tempPos(6000, 280) < tempPos(4000, 280)) // hot to the left
  assert.deepEqual(CLASSES.map(([c]) => c), ['O', 'B', 'A', 'F', 'G', 'K', 'M'])
  for (const [t, c] of [[35000, 'O'], [12000, 'B'], [9000, 'A'], [6500, 'F'], [5772, 'G'], [4350, 'K'], [3000, 'M']] as const) assert.equal(classOfTemp(t), c)
})
test('key-fact wording: the colour index and the variability sentences', () => {
  assert.equal(colourLine(1.21, 'orange-red'), 'Colour index (B-V) +1.21: orange-red'); assert.equal(colourLine(-0.05, 'blue-white'), 'Colour index (B-V) −0.05: blue-white')
  assert.equal(variability(3), 'Its brightness varies by more than 0.6 magnitudes.'); assert.equal(variability(2), 'Its brightness varies by 0.06 to 0.6 magnitudes.'); assert.equal(variability(1), null); assert.equal(variability(0), null)
})
