// C3c U2: the star card's plain-language facts and scale arithmetic, pure (no DOM, no imports): the one-sentence summary, the naked-eye rule, the log positions of the scale strips, the temperature classes. Every sentence is built from data
// fields only; a missing field drops its words, it never invents any. Tested in tests/starfacts.test.ts.
export type DistKind = 'measured' | 'range' | 'estimated'
/** How visible a star of apparent magnitude `mag` is: 2.5 or brighter is easy to see even in towns, up to 6.5 visible in dark skies, fainter too faint for the naked eye. */
export const nakedEye = (mag: number) => (mag <= 2.5 ? 'easy to see even in towns' : mag <= 6.5 ? 'visible to the naked eye in dark skies' : 'too faint for the naked eye')
const art = (w: string) => (/^[aeiou]/i.test(w) ? 'An' : 'A')
const mg = (m: number) => (Math.round(m * 10) / 10).toString().replace('-', '−')
/** "An orange giant about 353 light-years away, visible to the naked eye in dark skies (magnitude 4.4)." `kind` is the plain word ("orange giant", "white star"), `lyText` the distance written by the page's one formatter, null when there is none. */
export function summary(i: { kind: string | null; lyText: string | null; dist: DistKind; mag: number }): string {
  const kind = i.kind || 'star', far = i.lyText ? ` about ${i.lyText} light-years away${i.dist === 'estimated' ? ' (estimated)' : ''}` : ''
  return `${art(kind)} ${kind}${far}, ${nakedEye(i.mag)} (magnitude ${mg(i.mag)}).`
}
/** The plain word for a star: the spectral gloss when it names a kind (giant, dwarf ...), the gloss plus "star" when it is a colour only, the colour word plus "star" without a type. */
export function kindWord(gloss: string | null, colour: string | null): string | null {
  if (gloss) return /giant|dwarf|supergiant|subgiant|star/.test(gloss) ? gloss : `${gloss} star`
  return colour ? `${colour} star` : null
}
/** x in 0..w for value v on a log scale from lo to hi (clamped). */
export const logPos = (v: number, lo: number, hi: number, w: number) => (Math.log(Math.min(hi, Math.max(lo, v)) / lo) / Math.log(hi / lo)) * w
/** x in 0..w for value v on a linear scale from lo to hi (clamped). */
export const linPos = (v: number, lo: number, hi: number, w: number) => ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * w
/** The bar of a distance with its uncertainty: [x0, x1] on the log scale (the lower end never below lo). */
export const uncBar = (v: number, pm: number, lo: number, hi: number, w: number): [number, number] => [logPos(Math.max(lo, v - pm), lo, hi, w), logPos(v + pm, lo, hi, w)]
/** The spectral classes O B A F G K M with the temperature (K) each starts at, hottest first. */
export const CLASSES: [string, number][] = [['O', 30000], ['B', 10000], ['A', 7500], ['F', 6000], ['G', 5200], ['K', 3700], ['M', 0]]
export const classOfTemp = (k: number) => (CLASSES.find(([, t]) => k >= t) ?? CLASSES[6])[0]
/** The temperature strip runs from 40,000 K (left, O) to 2,400 K (right, M) on a log scale. */
export const tempPos = (k: number, w: number) => w - logPos(k, 2400, 40000, w)
/** The colour index in words, as the card writes it: "Colour index (B-V) +1.21: orange-red". */
export const colourLine = (bv: number, word: string) => `Colour index (B-V) ${bv >= 0 ? '+' : '−'}${Math.abs(bv).toFixed(2)}: ${word}`
/** The variability sentence from Hipparcos's coarse flag (2: 0.06 to 0.6 magnitudes, 3: more than 0.6); null for 0 and 1 (within the noise). */
export const variability = (flag: number) => (flag === 3 ? 'Its brightness varies by more than 0.6 magnitudes.' : flag === 2 ? 'Its brightness varies by 0.06 to 0.6 magnitudes.' : null)
