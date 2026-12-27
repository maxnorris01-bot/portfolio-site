// The colours that stand for a score or a measure, in one place: the map, the legend, the score chips and the profile all read
// them from here. The browser remembers which score set the viewer chose.

/** The score gradient's stops, lowest to highest, and where each sits: closer together at the top, where the best places are told apart. */
export const SCORE_STOPS = {
  standard: ['#d8705f', '#eda275', '#f3d58c', '#c9d08c', '#7faa7c', '#235a4e'],
  friendly: ['#d8705f', '#eda275', '#f3d58c', '#a7b0b4', '#7893ad', '#243d6b'],
}
export const STOP_AT = [0, 0.25, 0.5, 0.7, 0.85, 1]

/** The background map's land, which the map's style is set to, and how solid the block group fills are over it. */
export const LAND = '#f2f3f0'
export const FILL_OPACITY = 0.82
export type ScoreSet = keyof typeof SCORE_STOPS

/** Each measure's petal and bar colour, and the darker one its words and number are set in. */
export const MEASURE_COLOURS = {
  crime: '#2a9d77', schools: '#4a86d0', parks: '#6a9c38', groceries: '#8a80d0', food: '#d0628c', price: '#c98a2b',
  commute: '#5b93d6', everyday: '#2f9c7c', walkability: '#9a7640', transit: '#3d98aa', tree_cover: '#55994f', hazards: '#c2663f',
}
export const MEASURE_INKS = {
  crime: '#17805f', schools: '#3a74c0', parks: '#558a2a', groceries: '#6a62b0', food: '#c04a78', price: '#a0660f',
  commute: '#3a74c0', everyday: '#17805f', walkability: '#7a5a2a', transit: '#2f7f8f', tree_cover: '#3f7d3a', hazards: '#a04a2a',
}

/** WCAG relative luminance of a #rrggbb colour. */
export const luminance = (hex: string): number =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)

export const contrast = (a: string, b: string): number => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

export const NAVY = '#0b1b33'

/**
 * Navy or white, whichever has more contrast on a fill. A narrow band of mid tones gives neither 4.5:1 (the worst is 4.15:1);
 * there the text is black, which does.
 */
export function inkOn(fill: string): string {
  const best = contrast(fill, NAVY) >= contrast(fill, '#ffffff') ? NAVY : '#ffffff'
  return contrast(fill, best) >= 4.5 ? best : '#000000'
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
/** A fill colour as it looks on the map, over the land: what the chips, the score circle and the legend are painted in. */
export function onMap(hex: string): string {
  const land = channels(LAND)
  return toHex(channels(hex).map((v, i) => FILL_OPACITY * v + (1 - FILL_OPACITY) * land[i]))
}

const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const encoded = (v: number) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))

function oklab(hex: string): number[] {
  const [r, g, b] = channels(hex).map((v) => linear(v / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

function fromOklab([L, a, b]: number[]): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return toHex(
    [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(encoded),
  )
}

/** The gradient at `t`, 0 (lowest) to 1, mixed in OKLab. */
export function gradient(set: ScoreSet, t: number): string {
  const stops = SCORE_STOPS[set]
  const x = Math.min(1, Math.max(0, t))
  let i = 0
  while (i < stops.length - 2 && x > STOP_AT[i + 1]) i++
  const [a, b] = [oklab(stops[i]), oklab(stops[i + 1])]
  const part = (x - STOP_AT[i]) / (STOP_AT[i + 1] - STOP_AT[i])
  return fromOklab(a.map((v, k) => v + (b[k] - v) * part))
}

/** The legend's bar, as the colours look on the map: enough stops that the browser's own mixing never shows. */
export const gradientCss = (set: ScoreSet) => `linear-gradient(90deg, ${Array.from({ length: 41 }, (_, i) => `${onMap(gradient(set, i / 40))} ${2.5 * i}%`).join(', ')})`

/** The lowest and highest of the scores compared. */
export const scoreRange = (scores: number[]): [number, number] | null =>
  scores.length ? scores.reduce<[number, number]>(([low, high], s) => [Math.min(low, s), Math.max(high, s)], [scores[0], scores[0]]) : null

/** A score's fill colour by its value between the lowest and highest compared. If they are equal, the top colour. */
export function scoreScale(scores: number[], set: ScoreSet): (score: number) => string {
  const [low, high] = scoreRange(scores) ?? [0, 0]
  return (score) => gradient(set, high > low ? (score - low) / (high - low) : 1)
}

const KEY = 'relocate.colourBlindFriendly'
type Store = () => Pick<Storage, 'getItem' | 'setItem'>
const browser: Store = () => window.localStorage

/** Off where nothing is stored, or where storage is blocked. */
export function readScoreSet(store: Store = browser): ScoreSet {
  try {
    return store().getItem(KEY) === 'true' ? 'friendly' : 'standard'
  } catch {
    return 'standard'
  }
}

export function saveScoreSet(set: ScoreSet, store: Store = browser): void {
  try {
    store().setItem(KEY, String(set === 'friendly'))
  } catch {
    // Storage is blocked or full: the choice lasts as long as the page.
  }
}
