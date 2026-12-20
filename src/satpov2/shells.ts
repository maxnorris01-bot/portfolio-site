// A14a2: distance bands on the way out. Each band is a flat annulus on a ground plane a little below the camera's line of sight, centred on the Sun, at the band's real radius (a real mesh in its own three.js pass after the solar view,
// camera-relative like everything else). Seen from outside looking outward the line is convex upward and drops toward the screen edges; the gradient fill fades inward from the line toward the viewer. The final shell is a faint dotted yellow ring in a plane
// tilted so that it passes through the target (the marker stays on the line). Only during the TRAVEL phase of an OUTBOUND flight to somewhere beyond 30 AU: never in the pan or the hold, never inbound, never under reduced motion.
// The next band is the active one (strength from the log-distance progress); a band shows from 2.1 s before it is crossed until its line has slid off the bottom of the screen (just before the camera reaches it), so at most two blue bands show at once. Lazy: its own chunk.
import * as THREE from 'three'
import type { Pose } from './camera'
import type { SolarView } from './view'
import type { Vec3 } from './world'

export type ShellFlight = { from: Vec3; to: Vec3; label: string; p: number; hold: number; calm: boolean; fromR: number; toR: number }
/** Bands exist only in the travel of an outbound flight to somewhere beyond 30 AU (the destination is farther from the Sun than the start). */
export const shellRun = (fl: ShellFlight | null): boolean => !!fl && !fl.calm && fl.p > 0 && fl.hold < 0 && len(fl.to) > 30 && len(fl.to) > len(fl.from)
export const BAND = { from: 30, fade: 0.2, flash: 0.25, flashMs: 300, edge: [0.04, 0.34], line: [0.18, 0.75], px: [1, 1.3], lab: [0.35, 0.65], faint: 0.235, finalFill: 0.1, tilt: 0.26, dur: 2.03, lag: 0.22, grad: 1.0, gradF: 0.2, curve: 1.25, blue: [70, 130, 210], gold: [255, 215, 100], fg: '#e8eefc', gfg: '#ffe9a8' } as const
type Rect = [number, number, number, number]
function len(a: Vec3) { return Math.hypot(a[0], a[1], a[2]) }
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
const unit = (a: Vec3): Vec3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// a copy of camera.ts's flightMs (importing it would split the v2 chunk and add to the main chunk's imports)
const flightMs = (dAU: number) => Math.round(Math.min(6000, Math.max(3000, 3000 + 857 * Math.log10(Math.max(dAU, 1e-9) / 0.05))))
/** The camera's way from A to the destination view B (on the ray from the target T back toward A, at distance rB from the Sun), with the flight's steady-fall easing (the distance to T falls steadily in its log). */
export function bandPlan(A: Vec3, T: Vec3, rB: number) {
  const u = unit(sub(A, T)), d0 = len(sub(A, T)), tu = dot(T, u), disc = tu * tu - dot(T, T) + rB * rB
  const sq = Math.sqrt(Math.max(0, disc)), d1 = Math.max(1e-6, -tu - sq > 0 ? -tu - sq : -tu + sq), B: Vec3 = [T[0] + u[0] * d1, T[1] + u[1] * d1, T[2] + u[2] * d1]
  if (d0 <= d1 * 1.0001) return null
  const pos = (s: number): Vec3 => { const q = 0.7 * s + 0.3 * smooth(s), e = (d0 - Math.exp((1 - q) * Math.log(d0) + q * Math.log(d1))) / (d0 - d1); return [A[0] + e * (B[0] - A[0]), A[1] + e * (B[1] - A[1]), A[2] + e * (B[2] - A[2])] }
  return { pos, B, travel: flightMs(len(sub(B, A))) / 1000 }
}
/** Round radii (multiples of 5, of 10 from 60 AU out) the camera crosses at roughly even times along its own distance-against-time curve, with the progress at which each is crossed. */
export function bandRadii(A: Vec3, T: Vec3, rB: number) {
  const pl = bandPlan(A, T, rB); if (!pl) return { radii: [] as number[], pc: [] as number[], pl }
  const D = (s: number) => len(pl.pos(s)), rA = len(A), rT = len(T), lo = Math.max(BAND.from, rA), hi = Math.min(rB, rT) * 0.97
  if (!(hi > lo + 4)) return { radii: [] as number[], pc: [] as number[], pl }
  let s0 = 0; while (s0 < 1 && D(s0) < lo) s0 += 0.0025
  const radii: number[] = []
  for (let k = 1; k <= 5; k++) { const d = D(s0 + ((1 - s0) * k) / 6), step = d < 60 ? 5 : 10, R = Math.round(d / step) * step; if (R > lo && R < hi && !radii.includes(R)) radii.push(R) }
  radii.sort((a, b) => a - b)
  const pc = radii.map((R) => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (D(m) < R) a = m; else b = m } return (a + b) / 2 })
  return { radii, pc, pl }
}
/** When (in s from the travel's start) each band shows and when its line has left the screen: a band shows BAND.dur (2.03 s: the 2.0 s of the gate and a frame) before its line leaves; the line leaves BAND.lag before the camera crosses it, or earlier when that keeps a third band from showing (E[k+2] - dur). */
function schedule(c: number[]) {
  const n = c.length, E: number[] = []
  for (let k = n - 1; k >= 0; k--) E[k] = Math.min(c[k] - BAND.lag, k + 2 < n ? E[k + 2] - BAND.dur : 1e9)
  const S = E.map((e, k) => (k === 0 ? Math.min(e - BAND.dur, 1.2) : e - BAND.dur))
  return { E, S }
}

const VERT = 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }'
// A ring of radius uR round the plane's origin: the fill is strongest at the ring and fades inward over uW (toward the viewer); the line is uPx pixels wide whatever the slant; the final ring is dotted.
const FRAG = `uniform vec3 uC; uniform float uR, uRm, uW, uF, uL, uPx, uDot; varying vec2 vU;
void main(){ float rho = length(vU) * uRm; float gl = max(length(vec2(dFdx(rho), dFdy(rho))), 1e-6);
  float t = clamp((uR - rho) / uW, 0.0, 1.0), g = pow(1.0 - t, 1.5), inside = 1.0 - smoothstep(-0.5, 0.5, (rho - uR) / gl);
  float d = abs(rho - uR) / gl, ln = 1.0 - smoothstep(uPx * 0.5 - 0.5, uPx * 0.5 + 0.5, d);
  float dash = mix(1.0, step(0.5, fract(atan(vU.y, vU.x) * 150.0 / 6.2831853)), uDot);
  float a = uF * g * inside + ln * dash * uL; vec3 col = mix(uC, vec3(1.0), 0.5 * ln * uL / max(a, 1e-4));
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0)); }`

type Slot = { m: THREE.ShaderMaterial; mesh: THREE.Mesh }
type Plan = { radii: number[]; c: number[]; S: number[]; E: number[]; H: number[]; travel: number }
export function createShells(api: { host: HTMLElement; view: SolarView; now: () => number; request: () => void }) {
  const { host, view } = api
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.02, 1500), geo = new THREE.CircleGeometry(1, 160)
  const mk = (rgb: readonly number[], dotted: boolean): Slot => {
    const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255) }, uR: { value: 1 }, uRm: { value: 1 }, uW: { value: 1 }, uF: { value: 0 }, uL: { value: 0 }, uPx: { value: 1 }, uDot: { value: dotted ? 1 : 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = false; scene.add(mesh); return { m, mesh }
  }
  const final = mk(BAND.gold, true), pool = [mk(BAND.blue, false), mk(BAND.blue, false), mk(BAND.blue, false)]
  const lab = (cls: string) => { const e = document.createElement('div'); e.className = 'sp2-shell-label ' + cls; e.hidden = true; e.setAttribute('aria-hidden', 'true'); host.append(e); return e }
  const labels = [lab(''), lab(''), lab('')], fl2 = lab('sp2-shell-final')

  let key = '', dm = 0, a = 0, tPrev = -1, plan: Plan | null = null, cross0 = -1e9, leave = 0, sFin: number = BAND.faint, lastBand = -1, off = false, only = false
  const sMax = new Map<number, number>()
  type BI = { R: number; final: boolean; s: number; fill: number; line: number; px: number; label: number; gone?: boolean; apex: [number, number]; width: number; lineOn: boolean }
  const info = { on: false, alpha: 0, dist: 0, meshes: 0, bands: [] as BI[], flash: 0, flashing: false, radii: [] as number[], crossings: [] as { R: number; t: number }[], labels: [] as { text: string; rect: Rect; final: boolean; rot: number }[], off: false, tt: 0, sched: null as { c: number[]; S: number[]; E: number[]; H: number[] } | null, blue: 0 }
  let lastFl: ShellFlight | null = null
  const V = new THREE.Vector3(), M4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3()

  function render(pose: Pose, w: number, h: number, flIn: ShellFlight | null, avoid: () => Rect[]) {
    const t = api.now(), tick = tPrev < 0 || t > tPrev, dt = tPrev < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, (t - tPrev) / 1000)); tPrev = t
    const dc = len(pose.pos), run = shellRun(flIn)
    if (flIn) lastFl = flIn
    const fl = flIn ?? lastFl
    const fk = flIn ? flIn.label + '|' + flIn.fromR + '|' + flIn.toR : key
    if (flIn && fk !== key) {
      key = fk; dm = dc; sMax.clear(); cross0 = -1e9; leave = 0; sFin = BAND.faint; lastBand = -1; plan = null; info.crossings = []
      const br = bandRadii(pose.pos, flIn.to, flIn.toR), pl = br.pl
      if (pl && br.radii.length) {
        const c = br.pc.map((p) => p * pl.travel), { S, E } = schedule(c), th = Math.tan(((view.fov / 2 + 1.5) * Math.PI) / 180)
        // the band's height below the line of sight: its apex reaches the bottom of the screen at E (when its line leaves), so it starts near the middle and slides down late
        const H = br.radii.map((R, k) => { const s = Math.min(0.99, Math.max(0.01, E[k] / pl.travel)), p = pl.pos(s), f = unit(sub(flIn.to, p)), b = dot(p, f), tq = -b + Math.sqrt(Math.max(0, b * b - dot(p, p) + R * R)); return Math.max(0.01, tq * th) })
        plan = { radii: br.radii, c, S, E, H, travel: pl.travel }
      }
      info.radii = plan?.radii ?? []; info.sched = plan ? { c: plan.c, S: plan.S, E: plan.E, H: plan.H } : null
    }
    if (!flIn && !a) lastFl = null
    a += Math.max(-dt / BAND.fade, Math.min(dt / BAND.fade, (run ? 1 : 0) - a))
    if (tick && a !== (run ? 1 : 0)) api.request()
    const eff = a
    info.on = eff > 0.002 && !off; info.alpha = eff; info.dist = dc; info.off = off
    for (const o of [final, ...pool]) o.mesh.visible = false
    for (const e of labels) e.hidden = true
    fl2.hidden = true; info.bands = []; info.labels = []; info.meshes = 0; info.flash = 0; info.flashing = false; info.blue = 0
    if (!info.on || !fl) return
    dm = Math.max(dm, dc) // outbound only: the ratchet keeps the strengths from jittering
    const radii = plan?.radii ?? [], Rt = len(fl.to), all = [...radii, Rt], next = all.find((R) => R > dm)
    const prevR = [...radii].reverse().find((R) => R <= dm) ?? BAND.from
    if (lastBand >= 0 && next !== lastBand && lastBand < dm + 1e-9 && radii.includes(lastBand)) { cross0 = t; leave = lastBand; info.crossings.push({ R: lastBand, t }) }
    lastBand = next ?? -1
    const tt = fl.p * (plan?.travel ?? 0); info.tt = tt
    const cam = pose.pos, f = unit([pose.target[0] - cam[0], pose.target[1] - cam[1], pose.target[2] - cam[2]])
    camera.fov = view.fov; camera.aspect = w / h; camera.updateProjectionMatrix()
    camera.position.set(0, 0, 0); camera.up.set(...(pose.up ?? [0, 1, 0])); camera.lookAt(f[0], f[1], f[2]); camera.updateMatrixWorld()
    camera.matrixWorld.extractBasis(X, Y, Z)
    const rr: Vec3 = [X.x, X.y, X.z], uu: Vec3 = [Y.x, Y.y, Y.z], ff: Vec3 = [-Z.x, -Z.y, -Z.z], sun: Vec3 = [-cam[0], -cam[1], -cam[2]], Trel = sub(fl.to, cam)
    const rEnd = Math.min(Rt, fl.toR)
    const strength = (R: number, isFinal: boolean) => {
      const pv = R === next ? prevR : isFinal ? (radii[radii.length - 1] ?? BAND.from) : R
      const denom = Math.log((isFinal ? rEnd : R) / pv)
      let s = R === next && denom > 0 ? Math.min(1, Math.max(0, Math.log(dm / pv) / denom)) : isFinal ? (dm >= Rt ? 1 : 0) : 0
      if (isFinal) { sFin = Math.max(sFin, s); s = sFin }
      s = Math.max(s, sMax.get(R) ?? 0); sMax.set(R, s); return s
    }
    type Geo = { c: Vec3; rho: number; ex: Vec3; ey: Vec3; n: Vec3; W: number }
    // A band: a curved sheet centred on the travel axis, its apex at the band's real distance ahead (where the ray along the line of sight meets the shell of radius R), H below the line of sight. The Sun-centred ring of radius R would be a straight line on screen
    // (sag under 1% of its width), so the sheet bends with radius BAND.curve x its distance ahead: the line is convex upward and drops toward the edges, as in the mockup.
    const bandGeo = (R: number, H: number): Geo => {
      const sf = dot(ff, sun), za = sf + Math.sqrt(Math.max(0, sf * sf - dot(sun, sun) + R * R)), rv = BAND.curve * Math.max(za, 0.5)
      return { c: [ff[0] * (za - rv) - uu[0] * H, ff[1] * (za - rv) - uu[1] * H, ff[2] * (za - rv) - uu[2] * H], rho: rv, ex: rr, ey: ff, n: uu, W: Math.max(0.3, BAND.grad * za) }
    }
    // the final shell: the plane tilted by BAND.tilt (rising away from the viewer) and through the target, so the marker sits on the line (its apex)
    const finalGeo = (): Geo => {
      const cs = Math.cos(BAND.tilt), sn = Math.sin(BAND.tilt), n: Vec3 = [uu[0] * cs - ff[0] * sn, uu[1] * cs - ff[1] * sn, uu[2] * cs - ff[2] * sn], wv: Vec3 = [ff[0] * cs + uu[0] * sn, ff[1] * cs + uu[1] * sn, ff[2] * cs + uu[2] * sn]
      const za = Math.max(1, len(Trel)), rv = BAND.curve * za
      return { c: [Trel[0] - wv[0] * rv, Trel[1] - wv[1] * rv, Trel[2] - wv[2] * rv], rho: rv, ex: rr, ey: wv, n, W: BAND.gradF * za }
    }
    const ringAt = (g: Geo, ph: number): Vec3 => { const co = Math.cos(ph) * g.rho, si = Math.sin(ph) * g.rho; return [g.c[0] + co * g.ex[0] + si * g.ey[0], g.c[1] + co * g.ex[1] + si * g.ey[1], g.c[2] + co * g.ex[2] + si * g.ey[2]] }
    const scr = (p: Vec3): [number, number, boolean] => { V.set(p[0], p[1], p[2]); const front = dot(p, ff) > 0.05; V.project(camera); return [((V.x + 1) / 2) * w, ((1 - V.y) / 2) * h, front] }
    const NS = 360
    const measure = (g: Geo) => {
      const pts: { x: number; y: number; ok: boolean }[] = []; let mn = 1e9, mx = -1e9, on = 0
      for (let i = 0; i <= NS; i++) { const [x, y, fr] = scr(ringAt(g, (i / NS) * Math.PI)), ok = fr && x >= 0 && x <= w && y >= 0 && y <= h; pts.push({ x, y, ok }); if (ok) { on++; mn = Math.min(mn, x); mx = Math.max(mx, x) } }
      const ap = scr(ringAt(g, Math.PI / 2))
      return { pts, width: on > 1 ? (mx - mn) / w : 0, on, apex: [ap[0], ap[1]] as [number, number] }
    }
    const put = (o: Slot, g: Geo, R: number, s: number, extra: number, isFinal: boolean, mult: number, goneB = false) => {
      const e = eff * mult, fillRaw = BAND.edge[0] + BAND.edge[1] * s, fill = (isFinal ? Math.min(fillRaw, BAND.finalFill) : fillRaw) * e, line = (BAND.line[0] + BAND.line[1] * s) * e * extra, px = BAND.px[0] + BAND.px[1] * s, U = o.m.uniforms
      const ms = measure(g)
      M4.makeBasis(X.set(g.ex[0], g.ex[1], g.ex[2]), Y.set(g.ey[0], g.ey[1], g.ey[2]), Z.set(g.n[0], g.n[1], g.n[2])).setPosition(g.c[0], g.c[1], g.c[2]); const rm = g.rho * 1.04
      o.mesh.matrix.copy(M4).scale(V.set(rm, rm, rm)); o.mesh.matrixWorld.copy(o.mesh.matrix)
      U.uR.value = g.rho; U.uRm.value = rm; U.uW.value = g.W; U.uF.value = fill; U.uL.value = line; U.uPx.value = px
      o.mesh.visible = fill > 0.0005 || line > 0.002
      info.bands.push({ R, final: isFinal, s, fill, line, px, label: (BAND.lab[0] + BAND.lab[1] * s) * e, gone: goneB, apex: ms.apex, width: ms.width, lineOn: ms.on >= 2 && line > 0.03 }); if (o.mesh.visible) info.meshes++
      geos.push({ g, ms, b: info.bands[info.bands.length - 1] })
    }
    const geos: { g: Geo; ms: ReturnType<typeof measure>; b: BI }[] = []
    let slot = 0
    const fx = Math.min(1, Math.max(0, (t - cross0) / BAND.flashMs))
    if (leave && fx < 1 && !fl.calm && plan && !only) { const r = fx < 0.5 ? 1 + BAND.flash * Math.sin(Math.PI * fx) : (1 + BAND.flash) * (1 - (fx - 0.5) * 2), k = plan.radii.indexOf(leave); info.flash = r; info.flashing = true; put(pool[slot++], bandGeo(leave, plan.H[k]), leave, 1, r, false, 1 - fx, true) }
    if (plan && !only) for (let k = 0; k < radii.length; k++) {
      const R = radii[k]; if (R <= dm || slot >= 3) continue
      const vis = (tt - plan.S[k] + 0.1) / 0.35 // fades in over 0.35 s from 0.1 s before its time
      if (vis <= 0) continue
      put(pool[slot++], bandGeo(R, plan.H[k]), R, strength(R, false), 1, false, smooth(vis))
    }
    put(final, finalGeo(), Rt, strength(Rt, true), 1, true, 1)
    info.blue = info.bands.filter((b) => !b.final && !b.gone && b.lineOn).length
    if (off) { for (const o of [final, ...pool]) o.mesh.visible = false; info.meshes = 0 }
    const r = view.renderer, ac = r.autoClear
    r.autoClear = false; r.render(scene, camera); r.autoClear = ac
    // labels: ON the line, rotated along it, near the upper-left of the line's visible part, clear of every box the page draws
    const nav = host.querySelector<HTMLElement>('.sp2-nav'), top = nav ? nav.offsetTop + nav.offsetHeight : 0, bx = avoid()
    const placed: Rect[] = []
    const place = (el: HTMLElement, text: string, geo: { ms: ReturnType<typeof measure> }, op: number, isFinal: boolean) => {
      el.hidden = false; el.textContent = text; el.style.opacity = String(op); el.style.color = isFinal ? BAND.gfg : BAND.fg
      const lw = el.offsetWidth || 48, lh = el.offsetHeight || 20, pts = geo.ms.pts, cands: { x: number; y: number; rot: number }[] = []
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i]; if (!p.ok || !pts[i - 1].ok || !pts[i + 1].ok) continue
        if (p.x < lw / 2 + 4 || p.x > w - lw / 2 - 4 || p.y < top + lh || p.y > h - lh) continue
        let rot = Math.atan2(pts[i + 1].y - pts[i - 1].y, pts[i + 1].x - pts[i - 1].x); if (rot > Math.PI / 2) rot -= Math.PI; if (rot < -Math.PI / 2) rot += Math.PI
        cands.push({ x: p.x, y: p.y, rot })
      }
      cands.sort((p1, p2) => Math.abs(p1.x - w * 0.26) - Math.abs(p2.x - w * 0.26))
      const bound = (x: number, y: number, rot: number): Rect => { const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hw = (lw * c + lh * s) / 2 + 3, hh = (lw * s + lh * c) / 2 + 3; return [x - hw, y - hh, x + hw, y + hh] }
      let best: { r: Rect; x: number; y: number; rot: number } | null = null
      for (const c of cands) { const b = bound(c.x, c.y, c.rot); if (b[1] >= top && b[0] >= 0 && b[2] <= w && !bx.some((o) => hit(b, o)) && !placed.some((o) => hit(b, o))) { best = { r: b, ...c }; break } }
      if (!best) { el.hidden = true; return }
      el.style.transform = `translate(${best.x - lw / 2}px, ${best.y - lh / 2}px) rotate(${best.rot}rad)`; placed.push(best.r); info.labels.push({ text, rect: best.r, final: isFinal, rot: best.rot })
    }
    let li = 0
    for (const q of geos) { if (off || !q.b.lineOn || q.b.gone) continue; if (q.b.final) place(fl2, `${Math.round(Rt)} AU`, q, Math.max(0.35, q.b.label * 0.6), true); else if (li < 3) place(labels[li++], `${q.b.R} AU`, q, q.b.label, false) }
  }
  return { render, info, setOff(v: boolean) { off = v }, setFinalOnly(v: boolean) { only = v }, label: labels[0], dispose() { for (const e of labels) e.remove(); fl2.remove(); geo.dispose(); for (const o of [final, ...pool]) o.m.dispose() } }
}
