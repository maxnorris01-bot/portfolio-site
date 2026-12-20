import * as THREE from 'three'
import { clipColors } from './look'
import { len, type Vec3 } from './world'
import { pathFade, refine } from './smoothline'
// Orbit lines and tails as camera-facing strips with a feathered edge (about 1 css px), so they are antialiased and their thickness can vary.

const VERT = 'uniform vec2 uRes; uniform float uExt; attribute vec3 prevP; attribute vec3 nextP; attribute float side; attribute vec4 color; varying vec4 vColor; varying float vAcross;\nvec2 sp(vec3 p){ vec4 c=projectionMatrix*modelViewMatrix*vec4(p,1.0); return c.xy/c.w*uRes*0.5; }\nvoid main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.0); vec2 v=a.xy/a.w*uRes*0.5, d1=v-sp(prevP), d2=sp(nextP)-v; float l1=length(d1), l2=length(d2); vec2 t1=l1>1e-4?d1/l1:vec2(0.0), t2=l2>1e-4?d2/l2:vec2(0.0), t=t1+t2; float lt=length(t); t=lt>1e-4?t/lt:(l2>1e-4?t2:(l1>1e-4?t1:vec2(1.0,0.0))); vec2 n=vec2(-t.y,t.x), r=l2>1e-4?t2:t1; float m=clamp(1.0/max(abs(dot(n,vec2(-r.y,r.x))),0.5),1.0,2.0); a.xy+=n*side*uExt*m/(uRes*0.5)*a.w; gl_Position=a; vColor=color; vAcross=side*uExt; }'
const FRAG = 'uniform float uHalf, uFeather, uBright, uOpacity; varying vec4 vColor; varying float vAcross;\nvoid main(){ float cov=1.0-smoothstep(uHalf-0.5*uFeather,uHalf+0.5*uFeather,abs(vAcross)); gl_FragColor=vec4(vColor.rgb*uBright,vColor.a*min(1.0,uBright)*uOpacity*cov);\n#include <colorspace_fragment>\n}'

export function createStrips(maxSegs: number) {
  const V = maxSegs * 6, g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3))
  g.setAttribute('prevP', new THREE.BufferAttribute(new Float32Array(V * 3), 3))
  g.setAttribute('nextP', new THREE.BufferAttribute(new Float32Array(V * 3), 3))
  g.setAttribute('side', new THREE.BufferAttribute(new Float32Array(V), 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(V * 4), 4))
  const mat = new THREE.ShaderMaterial({ uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uExt: { value: 1 }, uHalf: { value: 1 }, uFeather: { value: 1 }, uBright: { value: 1 }, uOpacity: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false })
  // The gate and the dimming set `material.opacity`; it drives the uniform.
  Object.defineProperty(mat, 'opacity', { get: () => mat.uniforms.uOpacity.value, set: (v: number) => { mat.uniforms.uOpacity.value = v } })
  const obj = new THREE.Mesh(g, mat)
  obj.frustumCulled = false
  obj.renderOrder = 1
  const A = g.attributes, po = A.position.array as Float32Array, pv = A.prevP.array as Float32Array, nx = A.nextP.array as Float32Array, so = A.side.array as Float32Array, co = A.color.array as Float32Array
  return {
    obj, mat,
    /** Width in css px, brightness multiplier, the pixel ratio and the drawing buffer in device px. */
    style(widthCss: number, bright: number, ratio: number, dev: [number, number]) {
      const u = mat.uniforms, half = (widthCss * ratio) / 2
      u.uHalf.value = half; u.uFeather.value = ratio; u.uExt.value = half + ratio / 2; u.uBright.value = bright; u.uRes.value.set(dev[0], dev[1])
    },
    /** `n` segments: positions [ax,ay,az,bx,by,bz] and colours [r,g,b,a, r,g,b,a] per segment, camera-relative. Neighbouring segments that share an end are joined (mitred), so the strip has no overlap or gap. */
    fill(pos: ArrayLike<number>, col: ArrayLike<number>, n: number) {
      const same = (i: number, j: number) => pos[i] === pos[j] && pos[i + 1] === pos[j + 1] && pos[i + 2] === pos[j + 2]
      for (let s = 0; s < n; s++) {
        const p = s * 6, c = s * 8, v = s * 6, hp = s > 0 && same(p - 3, p), hn = s < n - 1 && same(p + 3, p + 6)
        // two triangles: (A left, A right, B left) and (A right, B right, B left)
        for (let i = 0; i < 6; i++) {
          const atB = i === 2 || i === 4 || i === 5, sd = i === 0 || i === 2 || i === 5 ? 1 : -1, q = atB ? 3 : 0, k = (v + i) * 3
          const pi = atB ? p : hp ? p - 6 : p + q, ni = atB ? (hn ? p + 9 : p + 3) : p + 3
          po[k] = pos[p + q]; po[k + 1] = pos[p + q + 1]; po[k + 2] = pos[p + q + 2]
          pv[k] = pos[pi]; pv[k + 1] = pos[pi + 1]; pv[k + 2] = pos[pi + 2]
          nx[k] = pos[ni]; nx[k + 1] = pos[ni + 1]; nx[k + 2] = pos[ni + 2]
          so[v + i] = sd
          const cc = c + (atB ? 4 : 0), kc = (v + i) * 4
          co[kc] = col[cc]; co[kc + 1] = col[cc + 1]; co[kc + 2] = col[cc + 2]; co[kc + 3] = col[cc + 3]
        }
      }
      g.setDrawRange(0, n * 6)
      // A15b (Q8): upload only the part of each buffer that is in use (a line has spare room for refinement points)
      for (const a of ['position', 'prevP', 'nextP', 'side', 'color']) { const at = A[a] as THREE.BufferAttribute; at.clearUpdateRanges(); at.addUpdateRange(0, n * 6 * at.itemSize); at.needsUpdate = true }
    },
  }
}

/** A closed or open loop of points (frame units, doubles), clipped against the near plane and written camera-relative per frame as a strip. */
export function stripLoop(pts: Vec3[], color: number, alphas?: ArrayLike<number> | number, arcs?: ArrayLike<number>) {
  const EXTRA = 1500 // A15 (O2): room for the vertices the view-dependent refinement adds
  const n = pts.length, srcO = new Float64Array(n * 6), colsO = new Float32Array(n * 8), cc = new THREE.Color(color)
  const al = (i: number) => (alphas === undefined ? 1 : typeof alphas === 'number' ? alphas : alphas[i])
  for (let i = 0; i < n; i++) { srcO.set(pts[i], i * 6); srcO.set(pts[(i + 1) % n], i * 6 + 3); colsO.set([cc.r, cc.g, cc.b, al(i), cc.r, cc.g, cc.b, al((i + 1) % n)], i * 8) }
  const strips = createStrips(n + EXTRA), tp = new Float32Array((n + EXTRA) * 6), tc = new Float32Array((n + EXTRA) * 8), alp = Array.from({ length: n }, (_, i) => al(i)), srcR = new Float64Array((n + EXTRA) * 6), colR = new Float32Array((n + EXTRA) * 8)
  let extent = 0
  for (const p of pts) extent = Math.max(extent, len(p))
  const self = {
    obj: strips.obj, pts: srcO, extent, style: strips.style,
    /** DEV (the A15 gate): the vertices written last, as drawn (before the near-plane clip), with their alphas. */
    last: null as null | { p: Vec3[]; a: number[] },
    /** `scr` (camera-relative point to px in a w x h view) turns on the view-dependent refinement: vertices are added where the projected line would turn by more than 0.3 degrees. */
    write(cam: Vec3, f: Vec3, m: number, scr?: (rel: Vec3) => [number, number, number] | null, w = 1280, h = 720, fadeLen?: number) {
      let k = 0, src = srcO, cols = colsO
      if (scr) {
        const r = refine(pts, alp, true, (p) => { const q = scr([p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]]); return q ? [q[0], q[1]] : null }, w, h, n + EXTRA - 1, arcs, fadeLen && arcs ? (a, b) => a * pathFade(b, fadeLen) : undefined)
        // A15b (Q6): the line fades out with the PATH distance from its object (20 camera distances: set by the caller), so the far end of the orbit, which an end-on view folds into a hook at the vanishing point, is not drawn
        const fk = (i: number) => (fadeLen && arcs ? pathFade(r.b[i], fadeLen) : 1)
        let segN = 0
        for (let i = 0; i + 1 < r.p.length; i++) { const fa = fk(i), fb = fk(i + 1); if (fa <= 0 && fb <= 0) continue; srcR.set(r.p[i], segN * 6); srcR.set(r.p[i + 1], segN * 6 + 3); colR.set([cc.r, cc.g, cc.b, r.a[i] * fa, cc.r, cc.g, cc.b, r.a[i + 1] * fb], segN * 8); segN++ }
        src = srcR.subarray(0, segN * 6); cols = colR
        if (import.meta.env.DEV) { const lp: Vec3[] = [], la: number[] = []; let prev = -2; for (let i = 0; i < r.p.length; i++) { const fa = fk(i); if (fa <= 0) continue; if (prev !== i - 1 && lp.length) { lp.push([NaN, NaN, NaN]); la.push(0) } lp.push(r.p[i]); la.push(r.a[i] * fa); prev = i } self.last = { p: lp, a: la } }
      } else if (import.meta.env.DEV) self.last = null
      for (let i = 0; i < src.length; i += 6) {
        const ax = src[i] - cam[0], ay = src[i + 1] - cam[1], az = src[i + 2] - cam[2], bx = src[i + 3] - cam[0], by = src[i + 4] - cam[1], bz = src[i + 5] - cam[2]
        const da = ax * f[0] + ay * f[1] + az * f[2] - m, db = bx * f[0] + by * f[1] + bz * f[2] - m
        if (da < 0 && db < 0) continue
        const t = da / (da - db)
        if (da < 0) { tp[k] = ax + (bx - ax) * t; tp[k + 1] = ay + (by - ay) * t; tp[k + 2] = az + (bz - az) * t } else { tp[k] = ax; tp[k + 1] = ay; tp[k + 2] = az }
        if (db < 0) { tp[k + 3] = ax + (bx - ax) * t; tp[k + 4] = ay + (by - ay) * t; tp[k + 5] = az + (bz - az) * t } else { tp[k + 3] = bx; tp[k + 4] = by; tp[k + 5] = bz }
        clipColors(cols, tc, i / 6, k / 6, da < 0 ? t : -1, db < 0 ? t : -1)
        k += 6
      }
      strips.fill(tp, tc, k / 6)
    },
  }
  return self
}
