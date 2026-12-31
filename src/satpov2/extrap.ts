// C3d D: a craft past the end of its data table. Either it is EXTRAPOLATED from the last known state by two-body motion about its host (when a back test says the result is good enough), or it is FROZEN at the last sample.
// The back test hides the table's last 7 days, extrapolates from the state before them, and compares with the hidden data; the craft is extrapolated only when at +7 days the error is under 1 pixel at the craft's default zoom AND under 1 percent of its orbit radius.
// Pure (no imports: the table and the Hermite reader are passed in, so the node tests run it and the craft chunk loads it lazily).
export type V3 = [number, number, number]
export type TableLike = { t0: number; step: number; n: number }
export type Hermite<T extends TableLike = TableLike> = (t: T, ms: number) => { p: V3; v: V3 } | null
const stumpC = (z: number) => (z > 1e-8 ? (1 - Math.cos(Math.sqrt(z))) / z : z < -1e-8 ? (Math.cosh(Math.sqrt(-z)) - 1) / -z : 0.5 - z / 24 + (z * z) / 720)
const stumpS = (z: number) => (z > 1e-8 ? (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / Math.pow(z, 1.5) : z < -1e-8 ? (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / Math.pow(-z, 1.5) : 1 / 6 - z / 120 + (z * z) / 5040)
/** Two-body motion about a body of GM `mu` (km^3/s^2): the state (km, km/s) after `dt` seconds from (r0, v0), by universal variables (circular, elliptic and hyperbolic orbits alike). */
export function kepler(r0: V3, v0: V3, dt: number, mu: number): { r: V3; v: V3 } {
  const rn = Math.hypot(...r0), vn2 = v0[0] * v0[0] + v0[1] * v0[1] + v0[2] * v0[2], vr = (r0[0] * v0[0] + r0[1] * v0[1] + r0[2] * v0[2]) / rn, sq = Math.sqrt(mu), alpha = 2 / rn - vn2 / mu
  let x = Math.abs(alpha) > 1e-12 ? sq * Math.abs(alpha) * dt : (sq * dt) / rn
  for (let i = 0; i < 60; i++) {
    const z = alpha * x * x, C = stumpC(z), S = stumpS(z)
    const F = ((rn * vr) / sq) * x * x * C + (1 - alpha * rn) * x * x * x * S + rn * x - sq * dt, dF = ((rn * vr) / sq) * x * (1 - z * S) + (1 - alpha * rn) * x * x * C + rn
    const dx = F / dF; x -= dx; if (Math.abs(dx) < 1e-10 * Math.max(1, Math.abs(x))) break
  }
  const z = alpha * x * x, C = stumpC(z), S = stumpS(z), f = 1 - ((x * x) / rn) * C, g = dt - ((x * x * x) / sq) * S
  const r: V3 = [f * r0[0] + g * v0[0], f * r0[1] + g * v0[1], f * r0[2] + g * v0[2]], n = Math.hypot(...r)
  const fd = (sq / (n * rn)) * (z * S - 1) * x, gd = 1 - ((x * x) / n) * C
  return { r, v: [fd * r0[0] + gd * v0[0], fd * r0[1] + gd * v0[1], fd * r0[2] + gd * v0[2]] }
}
export const DAY_S = 86400
/** The table's state (km, km/s) at second `tS` (unix s): the Hermite position and velocity (the tables carry the velocity of every sample; a finite difference of positions one table step apart is cruder: at 900 s on a 112 minute orbit it is 12 percent off). */
export function stateAt<T extends TableLike>(tb: T, hermite: Hermite<T>, tS: number): { r: V3; v: V3 } | null {
  const m = hermite(tb, tS * 1000); return m ? { r: m.p, v: m.v } : null
}
/** The back test of a table: its last 7 days hidden, the state just before them carried forward to +1, +3 and +7 days and compared with the table there: the error in km, as a percent of the orbit radius, and in pixels (`pxPerKm`: at the craft's default zoom). */
export function backTest<T extends TableLike>(tb: T, hermite: Hermite<T>, mu: number, pxPerKm: number): { at: { days: number; km: number; pct: number; px: number }[]; radiusKm: number } | null {
  const end = tb.t0 + tb.step * (tb.n - 1), cut = end - 7 * DAY_S, s = stateAt(tb, hermite, cut); if (!s || cut <= tb.t0) return null
  const radiusKm = Math.hypot(...s.r)
  return { radiusKm, at: [1, 3, 7].map((days) => { const q = kepler(s.r, s.v, days * DAY_S, mu), t = hermite(tb, (cut + days * DAY_S) * 1000)!, km = Math.hypot(q.r[0] - t.p[0], q.r[1] - t.p[1], q.r[2] - t.p[2]); return { days, km, pct: (100 * km) / radiusKm, px: km * pxPerKm } }) }
}
/** The rule: extrapolate when the error at +7 days is under 1 pixel at the default zoom and under 1 percent of the orbit radius; otherwise freeze. */
export const decideBy = (e7: { pct: number; px: number } | undefined): 'extrapolate' | 'freeze' => (e7 && Number.isFinite(e7.px) && Number.isFinite(e7.pct) && e7.px < 1 && e7.pct < 1 ? 'extrapolate' : 'freeze')
export const decide = <T extends TableLike>(tb: T, hermite: Hermite<T>, mu: number, pxPerKm: number): 'extrapolate' | 'freeze' => decideBy(backTest(tb, hermite, mu, pxPerKm)?.at[2])
/** The craft's state `ms` (unix ms) past the table's end, carried forward from its last state. */
export function extrapolate<T extends TableLike>(tb: T, hermite: Hermite<T>, mu: number, ms: number): { p: V3; v: V3 } | null {
  const end = tb.t0 + tb.step * (tb.n - 1), s = stateAt(tb, hermite, end); if (!s) return null
  const q = kepler(s.r, s.v, ms / 1000 - end, mu); return { p: q.r, v: q.v }
}
/** The texts: the card's status line, the label's mark. */
export const EXTRAP_STATUS = 'Extrapolated from its orbit (approximate)'
export const frozenStatus = (body: string, date: string, first = false) => `Position frozen at the ${first ? 'first' : 'last'} data: ${body}, ${date}` // C3f: a clock before a table's start holds the first row
export const labelMark = (mode: 'extrapolate' | 'freeze') => (mode === 'extrapolate' ? ' (approx.)' : ' (frozen)')
/** The default zoom's size of a kilometre in pixels (the map's height `h` px, a 60 degree view): a planet's orbiter (the planet's disc fills half the view's height: 0.25 h per radius) or a free camera at 5 percent of the craft's distance from the Sun (at least 0.05 AU). */
export const PLANET_R_KM: Record<string, number> = { Mercury: 2439.7, Mars: 3389.5, Jupiter: 69911, Moon: 1737.4 }
export const AU_KM = 149597870.7
export const pxPerKmOf = (planet: string | undefined, sunAU: number, h = 487): number => (planet && PLANET_R_KM[planet] ? (0.25 * h) / PLANET_R_KM[planet] : h / (2 * Math.max(0.05, 0.05 * sunAU) * AU_KM * Math.tan(Math.PI / 6)))
