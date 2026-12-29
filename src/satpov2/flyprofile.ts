// C3b 4: the speed profile of "Fly to here" (pure, no three.js). The camera's distance from the Sun along the line to the star, as a share of the Sun-star distance D, against the progress u of the 5 seconds:
// the ratio rho = (distance from the Sun) / (distance to the star) changes in its log, steadily (eased at both ends), so the Sun recedes slowly first (10 times farther after about a second, the planets' orbits still drawn), and the last
// kilometres are as gentle as the first. A straight-line share (smoothstep, from 35% of the time) is mixed in 60/40 so that the stars stream past at a speed that never falls to a crawl (S1's rule, as before).
export const AU_LY = 1 / 63241.077
export const R1 = AU_LY // the log profile ends 1 AU short of the star; the last step is closed (the camera arrives at the star)
export const HAND_AU = 400 // the page's own camera (planets, orbits, craft) draws the first stretch, up to its own 400 AU limit; the star sky takes over there
export const FLIGHT_MS = 5000
const SLOW = 1.5 // the exponent that holds the first second back (the Sun about twice as far after 1 s, 10 times after 1.5 s: the hand-over); the log keeps its steady pace after that
export const sm = (x: number) => x * x * (3 - 2 * x)
export const cl = (x: number) => Math.max(0, Math.min(1, x))
/** The share (0 to 1) of the distance D (light-years) the camera has left the Sun behind at progress u (0 to 1), starting r0 (light-years) from the Sun. */
export function along(u: number, D: number, r0: number): number {
  const a = Math.log(Math.min(r0, D / 4) / D), b = Math.log(D / R1)
  const f = (x: number) => { const r = Math.exp(a + (b - a) * sm(cl(x)) ** SLOW); return 0.6 * (r / (1 + r)) + 0.4 * sm(cl((x - 0.35) / 0.65)) }
  const s0 = Math.min(r0, D / 4) / D, f0 = f(0), f1 = f(1)
  return Math.min(1, s0 + (1 - s0) * ((f(u) - f0) / (f1 - f0)))
}
/** The share (0 to 1) of the straight way from where the camera started (r0 light-years from the Sun) to the star that the camera has covered at progress u. The camera moves on that straight line and faces along it (C3b2 1). */
export const share = (u: number, D: number, r0: number): number => { const s0 = along(0, D, r0); return (along(u, D, r0) - s0) / (1 - s0) }
/** The share of the way back (0 to 1) at progress u of the return flight: the outbound share mirrored in time, so the return is slow at its end (the solar system is seen to grow and arrive). */
export const backShare = (u: number, D: number, r0: number): number => 1 - share(1 - u, D, r0)
/** The progress u at which the camera is `ly` light-years from the Sun (bisection; along() is increasing). */
export function whenAt(ly: number, D: number, r0: number): number {
  let lo = 0, hi = 1
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (along(m, D, r0) * D < ly) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** The states of the mode (C3b 2): the pan, the blinks, the flight, the arrival, and off. A press or key skips ahead; leaving (Escape, Back, a chip, Navigate here, Find, Back to solar system, a navigation) and an error in the frame loop always end in `off`, from any state, and off stays off. */
export type Ph = 'pan' | 'blink' | 'fly' | 'done' | 'ret' | 'off'
export const next = (p: Ph, e: 'skip' | 'end' | 'leave' | 'error' | 'back'): Ph => {
  if (p === 'off' || e === 'leave' || e === 'error') return 'off'
  if (e === 'back') return p === 'done' ? 'ret' : 'off' // (Back after the arrival flies back; before it, the mode ends at once)
  if (p === 'ret') return e === 'end' ? 'off' : 'ret'
  if (e === 'skip') return p === 'pan' || p === 'blink' ? 'fly' : p === 'fly' ? 'done' : p
  return p === 'pan' ? 'blink' : p === 'blink' ? 'fly' : p === 'fly' ? 'done' : p
}
/** The controls that leave the mode before their own action runs (a click on or inside one of them). */
export const LEAVE = '.sp2-nav, .sp2-panel, .sp2-find, .sp2-back'

export type V3 = [number, number, number]
export const nrm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
/** The point at fraction t of the shorter great-circle arc from the unit vector a to b (exactly opposite directions turn through an arbitrary perpendicular: a case of measure zero). */
export function slerp(a: V3, b: V3, t: number): V3 {
  const w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); if (w < 1e-9) return b
  const s = Math.sin(w), x = Math.sin((1 - t) * w) / s, y = Math.sin(t * w) / s; return nrm([a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y])
}
/** Show the Sun: the turn takes angle / 35 degrees per second, between 1.5 and 4 seconds (milliseconds). */
export const turnMs = (deg: number) => Math.round(Math.min(4000, Math.max(1500, (deg / 35) * 1000)))
