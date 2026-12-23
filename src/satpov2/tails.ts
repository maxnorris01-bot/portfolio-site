import * as THREE from 'three'
import type { Vec3 } from './world'
import { createStrips } from './strips'
import { hermite4 } from './smoothline'
import { TAIL_WIDTH_CSS, settings, tailOf } from './settings'
// L3b look: a flat ring on every orbit and a short, wider, whiter tail behind each body (the side it has just travelled over).

/** Ring opacity of an orbit line (the two innermost planets a little lower). */
export const RING_ALPHA = 0.6
export const RING_ALPHA_INNER = 0.5
/** Orbit lines and tails take their planet's colour mixed this far towards white (they were the colour times 0.55; at 2x that was barely above the background, and the blue of Neptune is dark). */
export const LINE_WHITE = 0.3
/** The tail's opacity fades continuously from the body: (1 - s)^TAIL_FADE over s in 0..1 along its length, times the ramp. */
export const TAIL_FADE = 1.6
/** The tail's colour is the body's mixed this far towards white (the ring's is 0.3). */
export const TAIL_WHITE = 0.7
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** A tail fades in with the orbit's on-screen radius (px, the projected path's semi-major axis: half its longest width): none under 10, full from 40. */
export const tailRamp = (rPx: number) => sstep(10, 40, rPx)
/** The tail's length on screen (px) for an orbit of on-screen radius `rPx`. */
export const tailLength = (rPx: number) => (6 + 0.14 * rPx) * settings.tailLength

type Screen = (rel: Vec3) => [number, number, number] | null // px x, px y, depth along the view axis (null: behind the near plane)

/** The tail of one orbit: `pts` is the closed path, vertex 0 the body, later vertices ahead of it, so the tail walks back from vertex 0. `owner` picks its settings. */
export function createTail(pts: Vec3[], color: number, owner: string, linear = false) {
  const n = pts.length, c = new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), TAIL_WHITE)
  const MAXS = 600, strips = createStrips(MAXS), obj = strips.obj, tp = new Float32Array(MAXS * 6), tc = new Float32Array(MAXS * 8)
  obj.visible = false
  const cr = (a: number, b: number, c2: number, d: number, t: number) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (-a + 3 * b - 3 * c2 + d) * t * t * t)
  const self = {
    obj, mat: strips.mat, level: 0,
    /** DEV (the A15b gate): the 3D path length (frame units) of the tail written last. */
    path3: 0,
    /** Rebuild the tail for this frame (`dev`: the drawing buffer in device px). Returns the orbit's on-screen radius (px). */
    update(cam: Vec3, f: Vec3, screen: Screen, visible: boolean, dev: [number, number], ratio: number, fade = 1, rOverride?: number, cap = 0): number {
      obj.visible = false; self.level = 0; if (import.meta.env.DEV) self.path3 = 0
      const P = (i: number): Vec3 => [pts[i][0] - cam[0], pts[i][1] - cam[1], pts[i][2] - cam[2]], rel0 = P(0)
      if (rel0[0] * f[0] + rel0[1] * f[1] + rel0[2] * f[2] <= 0) return 0
      // The orbit's on-screen radius: half the longest width of its projected path (its semi-major axis on screen; an edge-on orbit keeps its long path).
      let rPx = rOverride ?? 0
      const xs: number[] = [], ys: number[] = []
      if (rOverride === undefined) for (let i = 0; i < n; i += 2) { const q = screen(P(i)); if (q) { xs.push(q[0]); ys.push(q[1]) } }
      if (rOverride === undefined && xs.length < 8) return 0
      if (rOverride === undefined) for (let d = 0; d < 180; d += 2) {
        const cs = Math.cos((d * Math.PI) / 180), sn = Math.sin((d * Math.PI) / 180); let lo = Infinity, hi = -Infinity
        for (let i = 0; i < xs.length; i++) { const v = xs[i] * cs + ys[i] * sn; if (v < lo) lo = v; if (v > hi) hi = v }
        rPx = Math.max(rPx, (hi - lo) / 2)
      }
      const ts = tailOf(owner), ramp = tailRamp(rPx), size = ts.size
      if (!visible || ramp * fade <= 0.002 || size <= 0) return rPx
      const L = tailLength(rPx) * size, bright = ts.bright
      let prev = screen(rel0), k = 0, s = 0
      if (!prev) return rPx
      // A15b (Q6): the focused planet's tail (`linear`: its path is the track round the planet) fades by PATH distance: s counts the 3D path walked, in px at the planet's own depth, so the tail does not stretch or shrink with the angle it is seen at
      let pxu = 0, prev3: Vec3 = rel0
      if (linear) { const hf = Math.hypot(f[0], f[2]), ex = hf > 1e-9 ? [-f[2] / hf, 0, f[0] / hf] : [1, 0, 0], dl = 1e-3 * Math.max(1e-9, prev[2]), q1 = screen([rel0[0] + ex[0] * dl, rel0[1] + ex[1] * dl, rel0[2] + ex[2] * dl]); if (q1) pxu = Math.hypot(q1[0] - prev[0], q1[1] - prev[1]) / dl }
      const alphaAt = (arc: number) => Math.pow(Math.max(0, 1 - arc / L), TAIL_FADE) * ramp * fade
      let last: Vec3 = rel0, lastAlpha = alphaAt(0), lastS = 0
      // Walk back along the path, a Catmull-Rom curve through the orbit's vertices, a point at least every 2 css px of arc, and cut at length L.
      walk: for (let j = 1; j <= n && s < L && k < MAXS - 4; j++) {
        const i1 = (n - j + 1) % n, i2 = (n - j) % n, i0 = (i1 + 1) % n, i3 = (i2 + n - 1) % n
        const p0 = P(i0), p1 = P(i1), p2 = P(i2), p3 = P(i3), end = screen(p2)
        if (!end) break
        const m = Math.max(1, Math.ceil(Math.hypot(end[0] - prev[0], end[1] - prev[1]) / 2))
        for (let u = 1; u <= m && s < L && k < MAXS - 1; u++) {
          const t = u / m, q: Vec3 = linear ? hermite4(p0, p1, p2, p3, t) : [cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t), cr(p0[2], p1[2], p2[2], p3[2], t)], sq = screen(q)
          if (!sq || (cap && sq[2] > cap)) break walk // A17f: a moon's tail goes no deeper than `cap` (5 camera distances, the orbit line's own limit): a camera near the orbit would otherwise see its far part, end on, fold into a hook; `break walk` leaves both loops: leaving only the inner one joined the later vertices to the last sample with a long streak
          const d = linear && pxu > 0 ? Math.hypot(q[0] - prev3[0], q[1] - prev3[1], q[2] - prev3[2]) * pxu : Math.hypot(sq[0] - prev[0], sq[1] - prev[1]), full = s + d <= L, w = full ? 1 : (L - s) / d
          if (!full && d > 8) break walk // A17f: the cut falls inside a long step (near the camera plane the curve flares thousands of px in one step): a 3D fraction of it by a px fraction lands far off, so the tail ends at the last sample
          const e: Vec3 = full ? q : [last[0] + (q[0] - last[0]) * w, last[1] + (q[1] - last[1]) * w, last[2] + (q[2] - last[2]) * w]
          const arc = full ? s + d : L, al = alphaAt(arc)
          if (full && arc - lastS < 1.5) { s = arc; prev = sq; prev3 = q; continue } // a dense run of vertices (the focused planet's track): one segment per 1.5 px
          tp.set(last, k * 6); tp.set(e, k * 6 + 3); if (import.meta.env.DEV) self.path3 += Math.hypot(e[0] - last[0], e[1] - last[1], e[2] - last[2])
          tc.set([c.r, c.g, c.b, lastAlpha, c.r, c.g, c.b, al], k * 8); k++
          last = e; lastAlpha = al; lastS = arc; s = arc; prev = sq; prev3 = q
        }
      }
      if (!k) return rPx
      // A17g: a tail that ended before its length (the depth cap, a cut, the near plane) fades linearly to nothing over its last 30 segments or 30% of them (about 60 px or more), or over all of a shorter tail: no hard end
      if (s < L) for (let i = 0, R = Math.min(k, Math.max(30, 0.3 * k)), g = (x: number) => Math.min(1, x / R); i < k; i++) { tc[i * 8 + 3] *= g(k - i); tc[i * 8 + 7] *= g(k - i - 1) }
      strips.style(TAIL_WIDTH_CSS * settings.tailWidth * size, bright, ratio, dev)
      strips.fill(tp, tc, k)
      obj.visible = true; self.level = fade * ramp
      return rPx
    },
  }
  return self
}

/** Project a camera-relative point (the camera at the origin) to px for a w x h view. */
export function screenOf(camera: THREE.PerspectiveCamera, w: number, h: number): Screen {
  const v = new THREE.Vector3(), m = camera.matrixWorldInverse, P = camera.projectionMatrix
  return (r) => {
    v.set(r[0], r[1], r[2]).applyMatrix4(m)
    const z = -v.z
    if (z <= camera.near) return null
    v.applyMatrix4(P)
    return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h, z]
  }
}
