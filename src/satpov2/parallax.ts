// C3d P1: drag parallax. Pure rules (no DOM, no three.js), shared by the star stops (flyto.ts) and, later, the solar-system views.
export type V3 = [number, number, number]
const OC = Math.cos((23.4392911 * Math.PI) / 180), OS = Math.sin((23.4392911 * Math.PI) / 180)
/** (a) The pivot's distance from the camera, light-years: half the distance from the stop to its 5th nearest catalogue star, between 2 and 30. */
export const pivotR = (fifthLy: number): number => Math.min(30, Math.max(2, 0.5 * (isFinite(fifthLy) ? fifthLy : 60)))
/** The distance from the place `from` (a vector from the Sun in v2's axes, light-years) to its 5th nearest catalogue star (not `skip`); `dirJ2000` is the catalogue's direction table (3 numbers a star), `ly` its distances. */
export function fifthNearestLy(dirJ2000: ArrayLike<number>, ly: ArrayLike<number>, n: number, from: V3, skip: number): number {
  const best = [Infinity, Infinity, Infinity, Infinity, Infinity]
  for (let k = 0; k < n; k++) {
    if (k === skip) continue
    const x = dirJ2000[3 * k], y = dirJ2000[3 * k + 1], z = dirJ2000[3 * k + 2], D = ly[k]
    const dx = x * D - from[0], dy = (-y * OS + z * OC) * D - from[1], dz = -(y * OC + z * OS) * D - from[2], d = dx * dx + dy * dy + dz * dz
    if (d >= best[4]) continue
    let i = 4; while (i > 0 && best[i - 1] > d) { best[i] = best[i - 1]; i-- } best[i] = d
  }
  return Math.sqrt(best[4])
}
/** (a) A drag at a stop: the camera slides along the arc about a pivot R ahead of it: offset += -R * (dNew - dOld); the offset never passes 2R (scaled back). */
export function slideOffset(off: V3, dOld: V3, dNew: V3, R: number): V3 {
  const o: V3 = [off[0] - R * (dNew[0] - dOld[0]), off[1] - R * (dNew[1] - dOld[1]), off[2] - R * (dNew[2] - dOld[2])], l = Math.hypot(o[0], o[1], o[2]), cap = 2 * R
  return l > cap ? [(o[0] * cap) / l, (o[1] * cap) / l, (o[2] * cap) / l] : o
}
export const offLen = (o: V3) => Math.hypot(o[0], o[1], o[2])
/** The offset shows (the note and the Recentre button) while it is longer than this, light-years. */
export const OFF_SHOW_LY = 0.01

// ---- (b) the solar-system views: the star sky's camera offset, exaggerated (the planets, orbits and craft stay to scale) ----
/** The exaggeration's scale (light-years): the sky camera moves by this much for a turn of the page camera from one side of its target to the other (tunable). */
export const RSYS = 8
/** The sky camera's offset (light-years, v2's axes): s * Rsys * (n - n0), n the unit vector from the view's target to the page camera, n0 its value when the effect was switched on; never longer than 2 Rsys. It depends on the direction only: not on the zoom. */
export function skyOffset(n: V3, n0: V3, s: number, R = RSYS): V3 {
  const o: V3 = [s * R * (n[0] - n0[0]), s * R * (n[1] - n0[1]), s * R * (n[2] - n0[2])], l = Math.hypot(o[0], o[1], o[2]), cap = 2 * R
  return l > cap ? [(o[0] * cap) / l, (o[1] * cap) / l, (o[2] * cap) / l] : o
}
/** The effect's strength after `dtMs`: it moves toward 1 (on) or 0 (off) in 0.5 s, so the sky never jumps. */
export const easeS = (s: number, on: boolean, dtMs: number): number => (on ? Math.min(1, s + dtMs / 500) : Math.max(0, s - dtMs / 500))
/** A star's place seen from the sky camera at `off`: its direction `u` (unit) times its distance `ly`, minus the offset, written as a point on the sphere of radius `R` at `out[3i..]`. */
export function shiftSky(out: Float32Array, base: Float32Array, ly: ArrayLike<number>, n: number, off: V3, R: number): void {
  for (let i = 0; i < n; i++) {
    const D = ly[i] / R, x = base[3 * i] * D - off[0], y = base[3 * i + 1] * D - off[1], z = base[3 * i + 2] * D - off[2], l = Math.hypot(x, y, z) || 1
    out[3 * i] = (x / l) * R; out[3 * i + 1] = (y / l) * R; out[3 * i + 2] = (z / l) * R
  }
}
