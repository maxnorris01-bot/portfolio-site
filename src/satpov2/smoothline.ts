// A15 (O2), A15b: smooth orbit lines. The vertices of a line are samples of a smooth curve; seen from close by (or nearly along its direction) a coarse run of them shows corners. A cubic Hermite curve through the vertices
// (tangents from the chord lengths, so unevenly spaced vertices stay on a straight run) gives the points in between, and refine() inserts them where the PROJECTED line would turn: a segment is split while the turn between its two halves on screen
// is over 0.45 degrees and it is longer than 2 px, but only for segments with some part within one frame width or height outside the view.
import type { Vec3 } from './world'

export type Proj = (p: Vec3) => [number, number] | null
export const TOL_DEG = 0.45
const hyp = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** Hermite point at fraction t of the segment p1 to p2, with neighbours p0 and p3 (chord-length tangents). */
export function hermite4(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const d01 = hyp(p0, p1), d12 = hyp(p1, p2), d23 = hyp(p2, p3)
  const k1 = d01 + d12 > 0 ? d12 / (d01 + d12) : 0.5, k2 = d12 + d23 > 0 ? d12 / (d12 + d23) : 0.5
  const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2
  const o: Vec3 = [0, 0, 0]
  for (let k = 0; k < 3; k++) o[k] = h00 * p1[k] + h10 * k1 * (p2[k] - p0[k]) + h01 * p2[k] + h11 * k2 * (p3[k] - p1[k])
  return o
}
/**
 * The line through `P` (a closed loop when `closed`), refined for the view: returns the vertex list (positions and alphas) in order, the closing segment included for a loop. `maxOut` caps the count.
 */
export function refine(P: ArrayLike<Vec3>, A: ArrayLike<number>, closed: boolean, proj: Proj, w: number, h: number, maxOut: number, B?: ArrayLike<number>, val?: (a: number, b: number) => number, tol = TOL_DEG) {
  const n = P.length, outP: Vec3[] = [], outA: number[] = [], outB: number[] = [], cos = Math.cos((tol * Math.PI) / 180)
  const at = (i: number) => (closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i)))
  const near = (s: [number, number], t: [number, number]) => !((s[0] < -w && t[0] < -w) || (s[0] > 2 * w && t[0] > 2 * w) || (s[1] < -h && t[1] < -h) || (s[1] > 2 * h && t[1] > 2 * h))
  const segs = closed ? n : n - 1
  const split = (i: number, t0: number, t1: number, a: Vec3, sa: [number, number] | null, b: Vec3, sb: [number, number] | null, ga: number, gb: number, ha: number, hb: number, depth: number) => {
    if (sa && sb && depth < 16 && outP.length < maxOut - 2 && near(sa, sb)) {
      const L = Math.hypot(sb[0] - sa[0], sb[1] - sa[1])
      if (L > 0.5) {
        const tm = (t0 + t1) / 2, m = hermite4(P[at(i - 1)], P[i], P[at(i + 1)], P[at(i + 2)], tm), sm = proj(m)
        if (sm) {
          const ux = sm[0] - sa[0], uy = sm[1] - sa[1], vx = sb[0] - sm[0], vy = sb[1] - sm[1], lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy)
          const dev = Math.abs(ux * (sb[1] - sa[1]) - uy * (sb[0] - sa[0])) / L // how far the midpoint is off the chord (px): a turn that moves the line under 0.08 px is not worth a vertex
          // a vertex is also added where the opacity (val: from the vertex's alpha and path distance) changes by more than 0.04 along a segment, so the fade is a smooth ramp and not one long step
          const fadeStep = val ? Math.abs(val(ga, ha) - val(gb, hb)) > 0.04 : false
          if (lu > 0 && lv > 0 && ((dev > 0.08 && (ux * vx + uy * vy) / (lu * lv) < cos) || (fadeStep && L > 2))) {
            const gm = (ga + gb) / 2, hm = (ha + hb) / 2
            split(i, t0, tm, a, sa, m, sm, ga, gm, ha, hm, depth + 1); outP.push(m); outA.push(gm); outB.push(hm); split(i, tm, t1, m, sm, b, sb, gm, gb, hm, hb, depth + 1)
          }
        }
      }
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = P[i], b = P[at(i + 1)], sa = proj(a), sb = proj(b)
    outP.push(a); outA.push(A[i]); outB.push(B ? B[i] : 0)
    split(i, 0, 1, a, sa, b, sb, A[i], A[at(i + 1)], B ? B[i] : 0, B ? B[at(i + 1)] : 0, 0)
  }
  outP.push(P[at(segs)]); outA.push(A[at(segs)]); outB.push(B ? B[at(segs)] : 0)
  return { p: outP, a: outA, b: outB }
}

/** A15b (Q6): for each vertex of a loop, the path length (same units as the points) to vertex `i0` the short way round. */
export function arcsFrom(P: ArrayLike<Vec3>, i0: number): number[] {
  const n = P.length, c = new Array<number>(n + 1).fill(0)
  for (let i = 0; i < n; i++) c[i + 1] = c[i] + hyp(P[i], P[(i + 1) % n])
  const L = c[n]
  return Array.from({ length: n }, (_, j) => { const f = (((c[j] - c[i0]) % L) + L) % L; return Math.min(f, L - f) })
}
/** The opacity factor for a vertex `arc` along the path when the line fades out over `len`: full to 30% of it, then smoothly to nothing. */
export const pathFade = (arc: number, len: number) => { const k = arc / len; if (k <= 0.3) return 1; if (k >= 1) return 0; const t = (k - 0.3) / 0.7, f = 1 - t * t * (3 - 2 * t); return f < 0.02 ? 0 : f } // under 2% is not visible: the line ends there
