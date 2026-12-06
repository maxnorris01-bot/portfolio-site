import * as THREE from 'three'
import type { Vec3 } from './world'
// L3b look: a flat ring on every orbit and a short, wider, whiter tail behind each body (the side it has just travelled over).

/** Ring opacity of an orbit line (the two innermost planets a little lower). */
export const RING_ALPHA = 0.6
export const RING_ALPHA_INNER = 0.5
/** Orbit lines and tails take their planet's colour mixed this far towards white (they were the colour times 0.55; at 2x that was barely above the background, and the blue of Neptune is dark). */
export const LINE_WHITE = 0.3
/** The tail's opacity in three steps from the body backwards, each a third of the tail's length; all multiplied by the ramp. */
export const TAIL_STEPS = [1, 0.65, 0.3]
/** The tail is a quad strip this many device px wide (the ring is a 1 px line) and its colour is the body's mixed this far towards white (the ring's is 0.3). */
export const TAIL_WIDTH = 4
export const TAIL_WHITE = 0.7
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** A tail fades in with the orbit's on-screen radius (px, the projected path's semi-major axis: half its longest width): none under 10, full from 40. */
export const tailRamp = (rPx: number) => sstep(10, 40, rPx)
/** The tail's length on screen (px) for an orbit of on-screen radius `rPx`. */
export const tailLength = (rPx: number) => 6 + 0.14 * rPx

type Screen = (rel: Vec3) => [number, number, number] | null // px x, px y, depth along the view axis (null: behind the near plane)

const VERT = 'uniform vec2 uRes; uniform float uWidth; attribute vec3 other; attribute float side; attribute vec4 color; varying vec4 vColor; void main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.0), b=projectionMatrix*modelViewMatrix*vec4(other,1.0); vec2 d=b.xy/b.w*uRes*0.5-a.xy/a.w*uRes*0.5; float l=length(d); d=l>1e-4?d/l:vec2(1.0,0.0); a.xy+=vec2(-d.y,d.x)*side*uWidth*0.5/(uRes*0.5)*a.w; gl_Position=a; vColor=color; }'
const FRAG = 'uniform float uOpacity; varying vec4 vColor;\nvoid main(){ gl_FragColor=vec4(vColor.rgb,vColor.a*uOpacity);\n#include <colorspace_fragment>\n}'

/** The tail of one orbit: `pts` is the closed path, vertex 0 the body, later vertices ahead of it, so the tail walks back from vertex 0. */
export function createTail(pts: Vec3[], color: number) {
  const n = pts.length, c = new THREE.Color(color).lerp(new THREE.Color(1, 1, 1), TAIL_WHITE)
  const maxSeg = n + 8, V = maxSeg * 6
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3))
  g.setAttribute('other', new THREE.BufferAttribute(new Float32Array(V * 3), 3))
  g.setAttribute('side', new THREE.BufferAttribute(new Float32Array(V), 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V * 4), 4))
  const mat = new THREE.ShaderMaterial({ uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uWidth: { value: TAIL_WIDTH }, uOpacity: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false })
  Object.defineProperty(mat, 'opacity', { get: () => mat.uniforms.uOpacity.value, set: (v: number) => { mat.uniforms.uOpacity.value = v } })
  const obj = new THREE.Mesh(g, mat)
  obj.frustumCulled = false
  obj.renderOrder = 1
  obj.visible = false
  return {
    obj,
    /** Rebuild the tail for this frame (`dev`: the drawing buffer in device px). Returns the orbit's on-screen radius (px). */
    update(cam: Vec3, f: Vec3, screen: Screen, visible: boolean, dev: [number, number]): number {
      obj.visible = false
      const rel0: Vec3 = [pts[0][0] - cam[0], pts[0][1] - cam[1], pts[0][2] - cam[2]]
      if (rel0[0] * f[0] + rel0[1] * f[1] + rel0[2] * f[2] <= 0) return 0
      // The orbit's on-screen radius: half the longest width of its projected path (its semi-major axis on screen; an edge-on orbit keeps its long path).
      const xs: number[] = [], ys: number[] = []
      for (let i = 0; i < n; i += 2) { const q = screen([pts[i][0] - cam[0], pts[i][1] - cam[1], pts[i][2] - cam[2]]); if (q) { xs.push(q[0]); ys.push(q[1]) } }
      if (xs.length < 8) return 0
      let rPx = 0
      for (let d = 0; d < 180; d += 2) {
        const cs = Math.cos((d * Math.PI) / 180), sn = Math.sin((d * Math.PI) / 180); let lo = Infinity, hi = -Infinity
        for (let i = 0; i < xs.length; i++) { const v = xs[i] * cs + ys[i] * sn; if (v < lo) lo = v; if (v > hi) hi = v }
        rPx = Math.max(rPx, (hi - lo) / 2)
      }
      const ramp = tailRamp(rPx)
      if (!visible || ramp <= 0.002) return rPx
      const L = tailLength(rPx), step = L / 3
      const A_ = g.attributes, po = A_.position.array as Float32Array, oo = A_.other.array as Float32Array, so = A_.side.array as Float32Array, co = A_.color.array as Float32Array
      mat.uniforms.uRes.value.set(dev[0], dev[1])
      let k = 0, s = 0, prev = screen(rel0), prevRel = rel0
      if (!prev) return rPx
      const piece = (A: Vec3, B: Vec3, mid: number) => {
        const al = TAIL_STEPS[Math.min(2, Math.floor(mid / step))] * ramp, v = k * 6
        // two triangles: (A left, A right, B left) and (A right, B right, B left); the sign of `side` at B is flipped because its direction runs back to A
        const corners: [Vec3, Vec3, number][] = [[A, B, 1], [A, B, -1], [B, A, -1], [A, B, -1], [B, A, 1], [B, A, -1]]
        corners.forEach(([p, o, sd], i) => { po.set(p, (v + i) * 3); oo.set(o, (v + i) * 3); so[v + i] = sd; co.set([c.r, c.g, c.b, al], (v + i) * 4) })
        k++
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
      g.setDrawRange(0, k * 6)
      for (const a of ['position', 'other', 'side', 'color']) (A_[a] as THREE.BufferAttribute).needsUpdate = true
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
