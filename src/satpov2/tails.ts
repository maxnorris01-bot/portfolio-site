import * as THREE from 'three'
import type { Vec3 } from './world'
// L3b look: a flat ring on every orbit and a short bright tail behind each body (the side it has just travelled over).

/** Ring opacity of an orbit line (the two innermost planets a little lower). */
export const RING_ALPHA = 0.26
export const RING_ALPHA_INNER = 0.2
/** The tail's opacity in three steps from the body backwards, each a third of the tail's length; all multiplied by the ramp. */
export const TAIL_STEPS = [0.9, 0.55, 0.2]
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** A tail fades in with the orbit's on-screen radius (px, the projected ellipse's semi-minor axis): none under 10, full from 40. */
export const tailRamp = (rPx: number) => sstep(10, 40, rPx)
/** The tail's length on screen (px) for an orbit of on-screen radius `rPx`. */
export const tailLength = (rPx: number) => 6 + 0.14 * rPx
/** Semi-major axis of a path about the origin (the Sun, or the host body): half the sum of its nearest and farthest distances. */
export function semiMajor(pts: Vec3[]) { let lo = Infinity, hi = 0; for (const p of pts) { const d = Math.hypot(p[0], p[1], p[2]); lo = Math.min(lo, d); hi = Math.max(hi, d) } return (lo + hi) / 2 }

type Screen = (rel: Vec3) => [number, number, number] | null // px x, px y, depth along the view axis (null: behind the near plane)

/** The tail of one orbit: `pts` is the closed path, vertex 0 the body, later vertices ahead of it, so the tail walks back from vertex 0. */
export function createTail(pts: Vec3[], color: number) {
  const n = pts.length, a = semiMajor(pts), c = new THREE.Color(color)
  // The orbit plane's normal: its on-screen radius is the semi-major axis, foreshortened by the angle between that normal and the line of sight.
  const q = pts[Math.floor(n / 4)], p0 = pts[0], nx = p0[1] * q[2] - p0[2] * q[1], ny = p0[2] * q[0] - p0[0] * q[2], nz = p0[0] * q[1] - p0[1] * q[0], nl = Math.hypot(nx, ny, nz) || 1
  const normal: Vec3 = [nx / nl, ny / nl, nz / nl]
  const maxSeg = n + 8
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSeg * 6), 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxSeg * 8), 4))
  const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }))
  obj.frustumCulled = false
  obj.renderOrder = 1
  obj.visible = false
  return {
    obj,
    /** Rebuild the tail for this frame. `pxScale` = px per unit of distance at depth 1 (h / (2 tan(fov / 2))). Returns the orbit's on-screen radius. */
    update(cam: Vec3, f: Vec3, screen: Screen, pxScale: number, visible: boolean): number {
      obj.visible = false
      const rel0: Vec3 = [pts[0][0] - cam[0], pts[0][1] - cam[1], pts[0][2] - cam[2]], depth = rel0[0] * f[0] + rel0[1] * f[1] + rel0[2] * f[2]
      if (depth <= 0) return 0
      const rl = Math.hypot(rel0[0], rel0[1], rel0[2]), cosT = Math.abs(normal[0] * rel0[0] + normal[1] * rel0[1] + normal[2] * rel0[2]) / rl
      const rPx = ((a * pxScale) / depth) * cosT, ramp = tailRamp(rPx)
      if (!visible || ramp <= 0.002) return rPx
      const L = tailLength(rPx), step = L / 3
      const pos = (g.attributes.position as THREE.BufferAttribute), col = (g.attributes.color as THREE.BufferAttribute), po = pos.array as Float32Array, co = col.array as Float32Array
      let k = 0, s = 0, prev = screen(rel0), prevRel = rel0
      if (!prev) return rPx
      const piece = (A: Vec3, B: Vec3, mid: number) => {
        const al = TAIL_STEPS[Math.min(2, Math.floor(mid / step))] * ramp
        po.set(A, k * 6); po.set(B, k * 6 + 3)
        co.set([c.r, c.g, c.b, al, c.r, c.g, c.b, al], k * 8); k++
      }
      const lerp = (A: Vec3, B: Vec3, t: number): Vec3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]
      for (let j = 1; j <= n && s < L && k < maxSeg - 3; j++) {
        const p = pts[(n - j) % n], rel: Vec3 = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]], cur = screen(rel)
        if (!cur) break
        const d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1])
        if (d > 0) {
          const end = Math.min(L, s + d)
          let from = s, A = prevRel
          for (const b of [step, 2 * step]) if (b > from && b < end) { const B = lerp(prevRel, rel, (b - s) / d); piece(A, B, (from + b) / 2); from = b; A = B }
          piece(A, lerp(prevRel, rel, (end - s) / d), (from + end) / 2)
          s = end
        }
        prev = cur; prevRel = rel
      }
      if (!k) return rPx
      g.setDrawRange(0, k * 2)
      pos.needsUpdate = true; col.needsUpdate = true
      obj.visible = true
      return rPx
    },
  }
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
