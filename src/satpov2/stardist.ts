// C3 Part 3 (F1): the distance of every star for "Fly to here", and the 3D positions (light-years, with a high / low float pair per coordinate). Pure (no DOM, no three.js): node tests read the real star files.
// The rule: the parallax distance when the parallax is at least 3 times its error ('measured' from 10 times, 'range' from 3 to 10 times); anything else, and every star with no parallax, gets an estimate
// from the star's absolute magnitude by spectral type and luminosity class (the median of the stars whose parallax is good to 10 times its error), the B-V colour when the type is missing or rare.
// docs/satpov-v2-flyto.md measured it on a held-out half: median estimated / true distance 1.00, 68% of the stars within 0.69 to 1.33 of the true one (EST_REL below).
export const LY_PER_MAS = 3261.5637769 // light-years per (1 / parallax in mas)
export const EST_REL = 0.35 // the estimate's stated scatter: about +/-35% (68% interval of the held-out test, a little wider than the measured 0.69..1.33; dust and the Malmquist bias add more for the far stars)
export const MIN_LY = 4.2 // no star is closer than Proxima, so an estimate is never below it
export type DistClass = 'measured' | 'range' | 'estimated'
export type StarDist = { ly: number; pm: number; cls: DistClass }
export type DetailsLike = { plxMas: ArrayLike<number>; eplxMas: ArrayLike<number>; spIndex: ArrayLike<number>; spectral: string[] }

const SPEC = /^(?:sd)?([OBAFGKM])\s*([0-9](?:\.[0-9])?)?/
/** `V|G2` style key: luminosity class and spectral letter and tenth; null for a type that has neither (white dwarfs get their own). */
export function specKey(s: string | undefined): string | null {
  if (!s) return null
  const m = SPEC.exec(s)
  if (!m) return /^D/.test(s) ? 'WD|D' : null
  const cm = /(Ia|Ib|III|II|IV|V|I)/.exec(s.slice(m[0].length))
  const c = /^sd/.test(s) ? 'VI' : cm ? (cm[1] === 'Ia' || cm[1] === 'Ib' ? 'I' : cm[1]) : 'none'
  return `${c}|${m[1]}${Math.min(9, Math.floor(m[2] ? parseFloat(m[2]) : 5))}`
}
const median = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const bvBin = (b: number) => Math.max(-4, Math.min(30, Math.round((b + 0.5) / 0.1)))

/** Builds the estimator: absolute magnitude tables from the stars with parallax / error above 10; returns the estimated distance in light-years of star i. */
export function buildEstimator(d: DetailsLike, mag: ArrayLike<number>, bv: ArrayLike<number>, n = mag.length): (i: number) => number {
  const bySpec = new Map<string, number[]>(), byBv = new Map<number, number[]>(), byCls = new Map<string, number[]>()
  const push = <K>(m: Map<K, number[]>, k: K, v: number) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]) }
  for (let i = 0; i < n; i++) {
    const p = d.plxMas[i], e = d.eplxMas[i]
    if (!(p > 0 && e > 0 && p / e > 10)) continue
    const M = mag[i] + 5 * Math.log10(p / 100), k = specKey(d.spectral[d.spIndex[i]])
    if (k) { push(bySpec, k, M); push(byCls, k.split('|')[0], M) }
    push(byBv, bvBin(bv[i]), M)
  }
  const tS = new Map<string, number>(), tB = new Map<number, number>(), tC = new Map<string, number>()
  for (const [k, v] of bySpec) if (v.length >= 5) tS.set(k, median(v))
  for (const [k, v] of byBv) if (v.length >= 5) tB.set(k, median(v))
  for (const [k, v] of byCls) if (v.length >= 5) tC.set(k, median(v))
  return (i) => {
    const k = specKey(d.spectral[d.spIndex[i]]), M = (k ? tS.get(k) ?? (k[0] === 'I' || k[0] === 'V' && k[1] === 'I' || k.startsWith('WD') ? tC.get(k.split('|')[0]) : undefined) : undefined) ?? tB.get(bvBin(bv[i])) ?? 4.8
    return Math.max(MIN_LY, 10 ** ((mag[i] - M + 5) / 5) * 3.26156)
  }
}

/** One star's distance by the rule. `est` is the estimator's value for it (a function so it is only worked out when needed). */
export function distanceOf(plx: number, eplx: number, est: () => number): StarDist {
  if (plx > 0) {
    const e = eplx > 0 ? eplx : 0.05, r = plx / e
    if (r >= 3) { const ly = LY_PER_MAS / plx; return { ly, pm: ly / r, cls: r >= 10 ? 'measured' : 'range' } }
  }
  let ly = est()
  if (plx > 0 && eplx > 0) ly = Math.min(plx - 2 * eplx > 0 ? LY_PER_MAS / (plx - 2 * eplx) : Infinity, Math.max(LY_PER_MAS / (plx + 2 * eplx), ly)) // a poor but positive parallax still bounds the estimate (2 sigma)
  return { ly, pm: ly * EST_REL, cls: 'estimated' }
}
/** The one way a distance in light-years is written (card, flight readout, return, the Sun's label): one decimal below 1,000 (a trailing .0 is dropped), whole numbers with a thousands comma above. */
export const fmtLy = (v: number) => (v < 999.95 ? String(+v.toFixed(1)) : Math.round(v).toLocaleString('en-US'))
/** The one way an uncertainty in light-years is written: two decimals below 0.1, one below 10, whole numbers above. */
export const fmtPm = (v: number) => (v < 0.1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US'))
/** The text of the card's distance row and the flight readout. */
export function distText(d: StarDist): string {
  const ly = fmtLy(d.ly)
  if (d.cls === 'estimated') return `estimated ${ly} light-years, about ±${Math.round(EST_REL * 100)}% (from its brightness and colour)`
  const pm = d.pm < 0.05 ? '' : ` ± ${fmtPm(d.pm)}`
  return d.cls === 'range' ? `about ${ly}${pm} light-years (parallax, uncertain)` : `${ly}${pm} light-years (parallax)`
}

/** Every star's distance and class (0 measured, 1 range, 2 estimated) from the details and the catalogue's magnitudes and colours. */
export function allDistances(d: DetailsLike, mag: ArrayLike<number>, bv: ArrayLike<number>, n = mag.length) {
  const est = buildEstimator(d, mag, bv, n), ly = new Float64Array(n), pm = new Float32Array(n), cls = new Uint8Array(n)
  for (let i = 0; i < n; i++) { const r = distanceOf(d.plxMas[i], d.eplxMas[i], () => est(i)); ly[i] = r.ly; pm[i] = r.pm; cls[i] = r.cls === 'measured' ? 0 : r.cls === 'range' ? 1 : 2 }
  return { ly, pm, cls }
}
/** Position in light-years from the unit direction (J2000 equatorial) and the distance, as a high and a low float32 part per coordinate (the camera is split the same way, in float64, on the CPU). */
export function positions(dir: ArrayLike<number>, ly: ArrayLike<number>, n = ly.length) {
  const hi = new Float32Array(3 * n), lo = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = dir[3 * i + k] * ly[i], h = Math.fround(v); hi[3 * i + k] = h; lo[3 * i + k] = v - h }
  return { hi, lo }
}

// C3b4: stops and hops. A place is a vector from the Sun in light-years (v2's axes); a hop is the vector from the star we are at to the next star (each by its own distance by the rule above).
export type V3 = [number, number, number]
export const NEAR_LY = 100 / 63241.077 // within 100 AU of the viewer a star is not drawn and not offered ("You are here")
const RANK = { measured: 0, range: 1, estimated: 2 } as const
/** The straight hop from the place `a` to the place `b`: its length and unit direction (a zero hop looks the way it always did, toward -z). */
export function hopOf(a: V3, b: V3): { len: number; dir: V3 } {
  const v: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(v[0], v[1], v[2])
  return { len, dir: len ? [v[0] / len, v[1] / len, v[2] / len] : [0, 0, -1] }
}
/** The hop's uncertainty (light-years): each star's distance error lies along its own direction from the Sun; each is projected on the hop's direction and the two are combined in quadrature (a = null at the Sun: no error). */
export function hopPm(a: V3 | null, pa: number, b: V3, pb: number): number {
  const h = hopOf(a ?? [0, 0, 0], b).dir, pr = (v: V3 | null, e: number) => (v ? (e * (h[0] * v[0] + h[1] * v[1] + h[2] * v[2])) / (Math.hypot(v[0], v[1], v[2]) || 1) : 0)
  return Math.hypot(pr(a, pa), pr(b, pb))
}
/** The distance from `here` (the star we are at, `at`, or the Sun / a place on the way) to the star `b` at `B`: the hop's length, its uncertainty, and the less certain kind of the two ends. */
export function fromHere(here: V3, at: { v: V3; d: StarDist } | null, b: StarDist, B: V3): StarDist {
  return { ly: hopOf(here, B).len, pm: hopPm(at?.v ?? null, at?.d.pm ?? 0, B, b.pm), cls: at && RANK[at.d.cls] > RANK[b.cls] ? at.d.cls : b.cls }
}
/** The Fly to here button of a star's card: its text, and whether it is off (a flight is running, or the star is the one we are at, or its distance is unknown). `hereLy`: the distance from where the viewer is to the star, null outside the star mode. */
export function btnState(hereLy: number | null, flying: boolean, d: StarDist | null): { text: string; off: boolean } {
  if (!d || !(d.ly > 0) || !isFinite(d.ly)) return { text: 'Distance unknown', off: true }
  if (hereLy === null) return { text: 'Fly to here', off: false }
  return flying ? { text: 'Arriving…', off: true } : hereLy < NEAR_LY ? { text: 'You are here', off: true } : { text: 'Fly to here', off: false }
}
export const OC = Math.cos((23.4392911 * Math.PI) / 180), OS = Math.sin((23.4392911 * Math.PI) / 180)
/** Equatorial J2000 to v2's axes (ecliptic J2000: x, z, -y). */
export const ecl3 = (x: number, y: number, z: number): V3 => [x, -y * OS + z * OC, -(y * OC + z * OS)]
/** Star i's place: a vector from the Sun in light-years (its direction times its one distance). */
export const starVec = (s: { cat: { dirJ2000: ArrayLike<number> }; d: { ly: ArrayLike<number> } }, i: number): V3 => { const d = ecl3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]), D = s.d.ly[i]; return [d[0] * D, d[1] * D, d[2] * D] }
