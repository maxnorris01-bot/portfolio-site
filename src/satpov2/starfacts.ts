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

// C3c2 S1: every fact once. The card's visible texts are built from these functions (starcard.ts) and from `cardLines` (the test): each number and each name appears in one line only.
/** The plain description: the kind of star and how it can be seen, with no number (the numbers are in the strips' titles). */
export const plainSummary = (kind: string | null, mag: number) => { const k = kind || 'star'; return `${art(k)} ${k}, ${nakedEye(mag)}.` }
export const distCaption = (distText: string) => `Distance from the Sun: ${distText}`
export const magCaption = (mag: number) => `Brightness in our sky: magnitude ${(Math.round(mag * 10) / 10).toFixed(1)} (smaller is brighter)`
export const tempCaption = (k: number, cls: string) => `Temperature: about ${k.toLocaleString('en-US')} K, class ${cls} (estimated from its colour)`
export const lumCaption = (value: string, pct: number) => `Luminosity: about ${value} \u00d7 the Sun (\u00b1${pct}% at least)`
export const SOURCE = 'Source: Hipparcos (ESA).'
/** The subtitle: the designation and the catalogue number; the number is left out when the star's name is the number itself (then the header says it). */
export const subtitle = (title: string, desig: string, hip: number | null, simbad: string | null) => [desig, hip && title !== `HIP ${hip}` ? `HIP ${hip}` : '', simbad ? `SIMBAD: ${simbad}` : ''].filter(Boolean).join(' \u00b7 ')
export type LinesIn = { title: string; desig: string; hip: number | null; kind: string | null; mag: number; distText: string | null; temp: [number, string] | null; lum: [string, number] | string | null; constellation: string; spectral: string | null; colour: string; variability: string | null; fromHere?: string }
/** Every visible line of the card, in order (the header, the subtitle, the summary, the strips' titles and notes, the facts, the source). */
export function cardLines(i: LinesIn): string[] {
  const out = [i.title, subtitle(i.title, i.desig, i.hip, null), plainSummary(i.kind, i.mag)]
  if (i.distText) out.push(distCaption(i.distText))
  out.push(magCaption(i.mag))
  if (i.temp) out.push(tempCaption(i.temp[0], i.temp[1]))
  if (i.lum) out.push(typeof i.lum === 'string' ? i.lum : lumCaption(i.lum[0], i.lum[1]))
  out.push(`Constellation: ${i.constellation}`)
  if (i.fromHere) out.push(`Distance from here: ${i.fromHere}`)
  if (i.spectral) out.push(`Spectral type: ${i.spectral}`)
  out.push(i.colour); if (i.variability) out.push(i.variability)
  out.push(SOURCE)
  return out.filter(Boolean)
}
const STOP = new Set(['light-years', 'light', 'years', 'magnitude', 'magnitudes', 'class', 'about', 'star', 'brightness', 'from', 'that', 'with', 'this', 'visible', 'naked', 'dark', 'skies', 'easy', 'even', 'towns', 'faint', 'estimated', 'colour', 'index', 'smaller', 'brighter', 'temperature', 'luminosity', 'distance', 'source', 'constellation', 'spectral', 'type', 'sky', 'bright', 'varies', 'least', 'than', 'more'])
/** The numbers and the name words that occur in more than one line (a repeat), the generic words aside. */
export function repeats(lines: string[]): string[] {
  const seen = new Map<string, Set<number>>()
  lines.forEach((l, k) => { for (const t of l.toLowerCase().match(/\d[\d,.]*\d|\d|[a-z\u00e0-\u024f\u03b1-\u03c9-]{4,}/g) ?? []) { if (STOP.has(t)) continue; if (!seen.has(t)) seen.set(t, new Set()); seen.get(t)!.add(k) } })
  return [...seen].filter(([, v]) => v.size > 1).map(([t]) => t)
}
