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

// C3c2 S1: every fact once: the card's visible lines (cardLines, the same functions starcard.ts builds the card from) for five stars of the real catalogue contain no repeated number or name
import { readFileSync } from 'node:fs'
import { readStarCatalog } from '../src/globe/stars.ts'
import { colourName, hipIndex, luminosityEstimate, readStarDetails, recordAt, spectralGloss, temperatureFromBV } from '../src/globe/stardetails.ts'
import { allDistances, distText } from '../src/satpov2/stardist.ts'
import { cardLines, plainSummary, repeats, subtitle } from '../src/satpov2/starfacts.ts'

test('no number or name is repeated in the star card, for a named star, a Bayer-named star, a faint HIP-only star, an estimated far star and HIP 41307', () => {
  const buf = (p: string) => { const f = readFileSync(new URL(p, import.meta.url)); return f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) }
  const cat = readStarCatalog(buf('../public/data/stars/hipparcos.bin')), det = readStarDetails(buf('../public/data/stars/hipparcos-details.bin')), d = allDistances(det, cat.mag, cat.bv, cat.count), idx = hipIndex(det)
  const cases: [number, string, string, string][] = [[32349, 'Sirius', 'α Canis Majoris', 'Canis Major'], [42402, 'Minchir', 'σ Hydrae', 'Hydra'], [77615, 'HIP 77615', '', 'Serpens'], [102098, 'Deneb', 'α Cygni', 'Cygnus'], [41307, 'HIP 41307', '', 'Hydra']]
  for (const [hip, title, desig, con] of cases) {
    const i = idx.get(hip)!, rec = recordAt(det, i), gloss = spectralGloss(rec.spectral), bv = cat.bv[i], mag = cat.mag[i], teff = temperatureFromBV(bv), lum = luminosityEstimate(mag, bv, rec.plxMas, rec.eplxMas)
    const dist = { ly: d.ly[i], pm: d.pm[i], cls: (['measured', 'range', 'estimated'] as const)[d.cls[i]] }
    const lines = cardLines({ title, desig: '', hip, kind: kindWord(gloss ? gloss.gloss : null, colourName(bv)), mag, distText: distText(dist), temp: teff === null ? null : [Math.round(teff / 50) * 50, classOfTemp(teff)], lum: lum ? [String(Math.round(lum.lsun)), Math.round(lum.fractionalError * 100)] : 'Not estimated: the distance is too uncertain.', constellation: con, spectral: gloss ? gloss.type : null, colour: `Colour index (B-V) ${bv.toFixed(2)}`, variability: rec.varFlag >= 2 ? 'Its brightness varies.' : null })
    assert.equal(subtitle(title, desig, hip, null), desig ? `${desig} \u00b7 HIP ${hip}` : title.startsWith('HIP') ? '' : `HIP ${hip}`) // the subtitle: the designation and the number, the number left out when the title is it
    assert.deepEqual(repeats(lines), [], `${title}: ${repeats(lines).join(', ')}\n${lines.join('\n')}`)
  }
  assert.equal(subtitle('HIP 41307', '', 41307, null), ''); assert.equal(subtitle('Sirius', 'α Canis Majoris', 32349, null), 'α Canis Majoris · HIP 32349')
  assert.ok(repeats(['A white star about 8.6 light-years away', 'Distance: 8.6 light-years']).includes('8.6')) // (the check itself finds a repeat)
  assert.equal(plainSummary('orange giant', 4.4), 'An orange giant, visible to the naked eye in dark skies.')
})
