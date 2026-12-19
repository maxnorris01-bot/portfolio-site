// A14a2 (B7): the DISABLED SECOND BACK-UP, the A14a Sun-centred gradient spheres exactly as they were at c678870 (shells.ts there). Loaded only for exactly ?shells=sphere, its own lazy chunk; on the PR 10 cleanup list.
// A14a (S1 to S3): distance shells on the way out. Spheres centred on the Sun, real meshes in their own three.js pass after the solar view (camera-relative like everything else): a fresnel rim (strongest at the silhouette and at grazing angles,
// fading away from it, on the inner surface because the camera is inside the shell it is flying to), a thin solid edge line at the limb, no graticule. Only during the TRAVEL phase of an OUTBOUND flight to somewhere beyond 30 AU: never in the pan or
// the hold, never inbound, never under reduced motion. One active band at a time (the next round radius beyond the camera) plus the final shell at the target's own distance (warm yellow, dotted, faint all the way, at full strength on arrival).
// Lazy: part of the craft chunk.
import * as THREE from 'three'
import type { Pose } from './camera'
import type { SolarView } from './view'
import type { Vec3 } from './world'

export type ShellFlight = { from: Vec3; to: Vec3; label: string; p: number; hold: number; calm: boolean; fromR: number; toR: number }
/** S1: shells exist only in the travel of an outbound flight to somewhere beyond 30 AU (the destination is farther from the Sun than the start). Shared with the wire back-up. */
export const shellRun = (fl: ShellFlight | null): boolean => !!fl && !fl.calm && fl.p > 0 && fl.hold < 0 && len(fl.to) > 30 && len(fl.to) > len(fl.from)
export const BAND = { from: 30, full: 40, fade: 0.4, flash: 0.25, flashMs: 300, edge: [0.04, 0.34], line: [0.18, 0.75], px: [1, 1.3], lab: [0.35, 0.65], faint: 0.235, th: 0.7, blue: [70, 130, 210], gold: [255, 215, 100], fg: '#e8eefc', gfg: '#ffe9a8' } as const
type Rect = [number, number, number, number]
function len(a: Vec3) { return Math.hypot(a[0], a[1], a[2]) }
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const unit = (a: Vec3): Vec3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** S2: round radii (multiples of 5, of 10 from 60 AU out) the camera crosses at roughly even times along its own distance-against-time curve. The camera goes from A to B (B: the destination view, on the ray from the target T back toward A, at distance rB from the Sun)
 *  with the flight's steady-fall easing (the distance to T falls steadily in its log). */
export function bandRadii(A: Vec3, T: Vec3, rB: number): number[] {
  const u = unit([A[0] - T[0], A[1] - T[1], A[2] - T[2]]), d0 = len([A[0] - T[0], A[1] - T[1], A[2] - T[2]]), tu = dot(T, u), disc = tu * tu - dot(T, T) + rB * rB
  const sq = Math.sqrt(Math.max(0, disc)), d1 = Math.max(1e-6, -tu - sq > 0 ? -tu - sq : -tu + sq), B: Vec3 = [T[0] + u[0] * d1, T[1] + u[1] * d1, T[2] + u[2] * d1]
  if (d0 <= d1 * 1.0001) return []
  const D = (s: number) => { const q = 0.7 * s + 0.3 * smooth(s), e = (d0 - Math.exp((1 - q) * Math.log(d0) + q * Math.log(d1))) / (d0 - d1); return len([A[0] + e * (B[0] - A[0]), A[1] + e * (B[1] - A[1]), A[2] + e * (B[2] - A[2])]) }
  const rA = len(A), rT = len(T), lo = Math.max(BAND.from, rA), hi = Math.min(rB, rT) * 0.97
  if (!(hi > lo + 4)) return []
  let s0 = 0; while (s0 < 1 && D(s0) < lo) s0 += 0.0025
  const out: number[] = []
  for (let k = 1; k <= 5; k++) { const d = D(s0 + ((1 - s0) * k) / 6), step = d < 60 ? 5 : 10, R = Math.round(d / step) * step; if (R > lo && R < hi && !out.includes(R)) out.push(R) }
  return out.sort((a, b) => a - b)
}

const VERT = 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }'
// the camera is at the origin of the scene, the Sun's centre at uCen. Seen from inside the shell, the angle between the view ray and the surface normal runs from 0 (looking straight at it) to asin(distance / radius) (at the limb, which is far off the view axis for a camera looking
// out from the Sun's side), so the rim shading is keyed to a fixed incidence angle (uTh, 40 degrees) that stays in view: opacity rises toward it and stays strong at grazing angles; the thin solid edge line (dotted for the final shell) is the circle where the incidence is uTh.
// It is a circle round the camera's radial from the Sun, so it sweeps in toward the view as the camera nears the shell (a shell closer than sin(uTh) of its radius has none).
const FRAG = `uniform vec3 uC, uCen, uU, uE1, uE2; uniform float uF, uL, uPx, uTh, uDot; varying vec3 vP;
void main(){ vec3 v = normalize(vP), n = normalize(uCen - vP); float th = acos(clamp(abs(dot(n, v)), 0.0, 1.0)), x = smoothstep(0.0, uTh, th);
  float a = uF * (0.1 + 0.9 * x * x), w = max(fwidth(th) * uPx, 1e-5), ln = 1.0 - smoothstep(0.0, w, abs(th - uTh));
  float ang = atan(dot(v, uE2), dot(v, uE1)); float dash = mix(1.0, step(0.5, fract(ang * 90.0 / 6.2831853)), uDot);
  gl_FragColor = vec4(uC, clamp(a + ln * dash * uL, 0.0, 1.0)); }`

export function createShells(api: { host: HTMLElement; view: SolarView; now: () => number; request: () => void }) {
  const { host, view } = api
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.02, 1500), geo = new THREE.SphereGeometry(1, 96, 48)
  const mk = (rgb: readonly number[], dotted: boolean) => {
    const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255) }, uCen: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3(0, 1, 0) }, uE1: { value: new THREE.Vector3(1, 0, 0) }, uE2: { value: new THREE.Vector3(0, 0, 1) }, uF: { value: 0 }, uL: { value: 0 }, uPx: { value: 1 }, uTh: { value: BAND.th }, uDot: { value: dotted ? 1 : 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide })
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); return { m, mesh, R: 0 }
  }
  const band = mk(BAND.blue, false), gone = mk(BAND.blue, false), final = mk(BAND.gold, true)
  const lab = (cls: string) => { const e = document.createElement('div'); e.className = 'sp2-shell-label ' + cls; e.hidden = true; e.setAttribute('aria-hidden', 'true'); host.append(e); return e }
  const bl = lab(''), fl2 = lab('sp2-shell-final')

  let key = '', dm = 0, a = 0, tPrev = -1, radii: number[] = [], cross0 = -1e9, leave = 0, sFin: number = BAND.faint, lastBand = -1, off = false
  const sMax = new Map<number, number>()
  const info = { on: false, alpha: 0, dist: 0, meshes: 0, bands: [] as { R: number; final: boolean; s: number; fill: number; line: number; px: number; label: number; gone?: boolean }[], flash: 0, flashing: false, radii: [] as number[], crossings: [] as { R: number; t: number }[], labels: [] as { text: string; rect: Rect; final: boolean; rot: number }[], off: false }
  let lastFl: ShellFlight | null = null

  function render(pose: Pose, w: number, h: number, flIn: ShellFlight | null, avoid: () => Rect[]) {
    const t = api.now(), tick = tPrev < 0 || t > tPrev, dt = tPrev < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, (t - tPrev) / 1000)); tPrev = t
    const dc = len(pose.pos), run = shellRun(flIn)
    if (flIn) lastFl = flIn
    const fl = flIn ?? lastFl
    const fk = flIn ? flIn.label + '|' + flIn.fromR + '|' + flIn.toR : key
    if (flIn && fk !== key) { key = fk; dm = dc; sMax.clear(); cross0 = -1e9; leave = 0; sFin = BAND.faint; lastBand = -1; radii = bandRadii(pose.pos, flIn.to, flIn.toR); info.radii = radii; info.crossings = [] }
    if (!flIn && !a) lastFl = null
    a += Math.max(-dt / BAND.fade, Math.min(dt / BAND.fade, (run ? 1 : 0) - a))
    if (tick && a !== (run ? 1 : 0)) api.request()
    const eff = a * smooth((dc - BAND.from) / (BAND.full - BAND.from))
    info.on = eff > 0.002 && !off; info.alpha = eff; info.dist = dc; info.off = off
    for (const o of [band, gone, final]) o.mesh.visible = false
    bl.hidden = fl2.hidden = true; info.bands = []; info.labels = []; info.meshes = 0; info.flash = 0; info.flashing = false
    if (!info.on || !fl) return
    dm = Math.max(dm, dc) // outbound only: the ratchet keeps the strengths from jittering
    const Rt = len(fl.to), all = [...radii, Rt], next = all.find((R) => R > dm)
    const prevR = [...radii].reverse().find((R) => R <= dm) ?? BAND.from
    // a crossing: the band that was active is passed, it brightens once (0.3 s, at most 25%) while it goes, the next one starts at 0
    if (lastBand >= 0 && next !== lastBand && lastBand < dm + 1e-9 && radii.includes(lastBand)) { cross0 = t; leave = lastBand; info.crossings.push({ R: lastBand, t }) }
    lastBand = next ?? -1
    const cam = pose.pos, f = unit([pose.target[0] - cam[0], pose.target[1] - cam[1], pose.target[2] - cam[2]])
    camera.fov = view.fov; camera.aspect = w / h; camera.updateProjectionMatrix()
    camera.position.set(0, 0, 0); camera.up.set(...(pose.up ?? [0, 1, 0])); camera.lookAt(f[0], f[1], f[2]); camera.updateMatrixWorld()
    const ru = unit(cam), ref: Vec3 = Math.abs(ru[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], e1 = unit(cross(ru, ref)), e2 = cross(ru, e1)
    const rEnd = Math.min(Rt, fl.toR)
    const strength = (R: number, isFinal: boolean) => {
      const pv = R === next ? prevR : isFinal ? (radii[radii.length - 1] ?? BAND.from) : R
      const denom = Math.log((isFinal ? rEnd : R) / pv)
      let s = R === next && denom > 0 ? Math.min(1, Math.max(0, Math.log(dm / pv) / denom)) : isFinal ? (dm >= Rt ? 1 : 0) : 0
      if (isFinal) { sFin = Math.max(sFin, s); s = sFin }
      s = Math.max(s, sMax.get(R) ?? 0); sMax.set(R, s); return s
    }
    const put = (o: ReturnType<typeof mk>, R: number, s: number, extra: number, isFinal: boolean) => {
      const fill = (BAND.edge[0] + BAND.edge[1] * s) * eff, line = (BAND.line[0] + BAND.line[1] * s) * eff * extra, px = BAND.px[0] + BAND.px[1] * s, U = o.m.uniforms
      o.R = R; o.mesh.scale.setScalar(R); o.mesh.position.set(-cam[0], -cam[1], -cam[2]); o.mesh.visible = fill > 0.0005 || line > 0.002
      U.uCen.value.set(-cam[0], -cam[1], -cam[2]); U.uU.value.set(...ru); U.uE1.value.set(...e1); U.uE2.value.set(...e2); U.uF.value = fill; U.uL.value = line; U.uPx.value = px
      info.bands.push({ R, final: isFinal, s, fill, line, px, label: (BAND.lab[0] + BAND.lab[1] * s) * eff, gone: o === gone }); if (o.mesh.visible) info.meshes++
    }
    const fx = Math.min(1, Math.max(0, (t - cross0) / BAND.flashMs))
    if (leave && fx < 1 && !fl.calm) { const r = fx < 0.5 ? 1 + BAND.flash * Math.sin(Math.PI * fx) : (1 + BAND.flash) * (1 - (fx - 0.5) * 2); info.flash = r; info.flashing = true; put(gone, leave, 1, r, false) }
    const act = next !== undefined && next !== Rt ? next : undefined
    if (act !== undefined) put(band, act, strength(act, false), 1, false)
    put(final, Rt, strength(Rt, true), 1, true)
    if (off) { for (const o of [band, gone, final]) o.mesh.visible = false; info.meshes = 0 }
    const r = view.renderer, ac = r.autoClear
    r.autoClear = false; r.render(scene, camera); r.autoClear = ac
    // labels: on the limb line near the upper part of the screen, rotated along the curve when the limb is in view, else horizontal at the upper centre; clear of every box the page draws
    const nav = host.querySelector<HTMLElement>('.sp2-nav'), top = nav ? nav.offsetTop + nav.offsetHeight : 0, bx = avoid(), V = new THREE.Vector3()
    const placed: Rect[] = []
    const place = (el: HTMLElement, text: string, R: number, op: number, isFinal: boolean) => {
      const q = dc / R; el.hidden = false; el.textContent = text; el.style.opacity = String(op); el.style.color = isFinal ? BAND.gfg : BAND.fg
      const lw = el.offsetWidth || 48, lh = el.offsetHeight || 20
      const cands: { x: number; y: number; rot: number }[] = []
      const al = Math.asin(Math.min(1, Math.sin(BAND.th) / Math.max(q, 1e-6))), ca = Math.cos(al), sa = Math.sin(al) // the edge line: the circle of directions round the camera's radial where the incidence is BAND.th
      const ringDir = (ph: number): Vec3 => { const d = [Math.cos(ph), Math.sin(ph)]; return [ru[0] * ca + sa * (e1[0] * d[0] + e2[0] * d[1]), ru[1] * ca + sa * (e1[1] * d[0] + e2[1] * d[1]), ru[2] * ca + sa * (e1[2] * d[0] + e2[2] * d[1])] }
      if (q > Math.sin(BAND.th) + 0.01 && q < 1) for (let i = 0; i < 360; i++) {
        const ph = (i / 360) * 2 * Math.PI, dir = ringDir(ph)
        if (dot(dir, f) < 0.05) continue
        V.set(dir[0] * 10, dir[1] * 10, dir[2] * 10).project(camera); const x = ((V.x + 1) / 2) * w, y = ((1 - V.y) / 2) * h
        const dr2 = ringDir(ph + 0.02)
        V.set(dr2[0] * 10, dr2[1] * 10, dr2[2] * 10).project(camera); const x2 = ((V.x + 1) / 2) * w, y2 = ((1 - V.y) / 2) * h
        let rot = Math.atan2(y2 - y, x2 - x); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI
        if (x > lw / 2 + 4 && x < w - lw / 2 - 4 && y > top + lh && y < h * 0.45) cands.push({ x, y, rot })
      }
      cands.sort((p1, p2) => Math.abs(p1.y - (top + 60)) + Math.abs(p1.x - w / 2) * 0.15 - (Math.abs(p2.y - (top + 60)) + Math.abs(p2.x - w / 2) * 0.15))
      const bound = (x: number, y: number, rot: number): Rect => { const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hw = (lw * c + lh * s) / 2 + 3, hh = (lw * s + lh * c) / 2 + 3; return [x - hw, y - hh, x + hw, y + hh] }
      let best: { r: Rect; x: number; y: number; rot: number } | null = null
      for (const c of cands) { const b = bound(c.x, c.y, c.rot); if (b[1] >= top && b[0] >= 0 && b[2] <= w && !bx.some((o) => hit(b, o)) && !placed.some((o) => hit(b, o))) { best = { r: b, ...c }; break } }
      if (!best) { const x0 = Math.round((w - lw) / 2); for (const dy of [8, 36, 64, 92, 120]) for (const dx of [0, -90, 90, -180, 180]) { const r2: Rect = [x0 + dx, top + dy, x0 + dx + lw, top + dy + lh]; if (!best && r2[0] >= 0 && r2[2] <= w && !bx.some((o) => hit(r2, o)) && !placed.some((o) => hit(r2, o))) best = { r: r2, x: x0 + dx + lw / 2, y: top + dy + lh / 2, rot: 0 } } }
      if (!best) { el.hidden = true; return }
      el.style.transform = `translate(${best.x - lw / 2}px, ${best.y - lh / 2}px) rotate(${best.rot}rad)`; placed.push(best.r); info.labels.push({ text, rect: best.r, final: isFinal, rot: best.rot })
    }
    const bi = info.bands.find((b) => !b.final && !b.gone), fi = info.bands.find((b) => b.final)
    if (bi && !off) place(bl, `${bi.R} AU`, bi.R, bi.label, false)
    if (fi && !off) place(fl2, `${Math.round(Rt)} AU`, Rt, Math.max(0.35, fi.label * 0.6), true)
  }
  return { render, info, setOff(v: boolean) { off = v }, label: bl, dispose() { bl.remove(); fl2.remove(); geo.dispose(); for (const o of [band, gone, final]) o.m.dispose() } }
}
