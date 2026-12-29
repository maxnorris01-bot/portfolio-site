// C3 Part 3, C3b 2 to 5: "Fly to here": a camera mode like View from here. Pressed on a star's card it runs: (1) a pan that puts the star at the centre of the page's own view (camera.ts's own pan: lockPlan, lockPose), (2) three blinks of the
// star's ring and name (0.9 s), (3) the 5 second flight. The flight's first stretch is the page's own camera moving away from the Sun toward the star and looking back at it (planets, orbit lines, names and craft getting smaller; no new drawing), up to
// its 400 AU limit; then the sky of the star takes over: every star drawn from its own place in space (a high / low float pair per coordinate, the camera split the same way), the Milky Way glow as seen from Earth, the Sun marked,
// the look-around and zoom of the other modes, its own label. A lazy chunk, read when the button is pressed; the page's own drawing is paused (the host has sp2-fly; mount.ts's draw returns at once), and while the page's camera is driven
// `host.fp` is the pose mount.ts draws. Whatever the mode is in, a chip, any Navigate here, Back to solar system, Find, Escape, its own Back, a navigation or an error in its frame leave it completely (stop). Positions are in light-years, in v2's own axes (ecliptic J2000: x, z, -y).
import * as THREE from 'three'
import { starColor, starUniforms, wideLimitWeight } from '../globe/stars'
import { GLOW_DEFAULT, STAR_LOOK_DEFAULT } from '../globe/glowtuning'
import { GLOW_ATLAS_HEIGHT, GLOW_ATLAS_WIDTH, fillGlowRows, glowGain } from '../globe/glow'
import type { Pose } from './camera'
import { distOf, loadStars } from './flydata'
import { AU_LY, FLIGHT_MS, HAND_AU, LEAVE, along, backShare, cl, next, nrm, share, slerp, sm, turnMs, type Ph, type V3 } from './flyprofile'
import { distText, positions } from './stardist'
import type { SolarView } from './view'

export type FlyCtx = { host: HTMLElement; view: SolarView; hip: number; name: string; request: () => void }
export const MIN_LY = 100 * AU_LY // a star within 100 AU of the viewer is not drawn: a close companion is never absurdly bright (Alpha Centauri B is 22 AU from A)
const SUN_M = 4.83, SUN_LD = Math.log10(32.6156) // the Sun as one more star: absolute magnitude 4.83 at 10 pc
const D2R = Math.PI / 180, BLINK_MS = 900, GW = 1024, GH = 512
const OC = Math.cos(23.4392911 * D2R), OS = Math.sin(23.4392911 * D2R)
const VS = 'attribute vec3 aLo; attribute float aMag; attribute float aLogD; attribute vec3 aCol; uniform vec3 uCamHi; uniform vec3 uCamLo; uniform mat4 uRot; uniform float limitMag; uniform float grow; uniform float narrow; uniform float bright; uniform float sizeMul; uniform float pixelRatio; uniform float uMin; varying vec3 vC; varying float vA;\n'
  + 'void main(){ vec3 rel=(position-uCamHi)+(aLo-uCamLo); float dp=length(rel); if(dp<uMin){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; } float m=aMag+5.0*(log(dp)*0.4342944819-aLogD); float above=limitMag-m; if(above<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; } float sizePx=min(9.0,(1.2+0.55*above)*grow); float fadeIn=min(1.0,above/1.5); vA=min(1.0,(0.35+0.15*above)*fadeIn)*narrow*bright; vC=aCol; gl_Position=projectionMatrix*uRot*vec4(rel,1.0); gl_PointSize=max(1.5,sizePx*sizeMul*pixelRatio); }'
const FS = 'varying vec3 vC; varying float vA;\nvoid main(){ vec2 c=gl_PointCoord-0.5; float a=exp(-dot(c,c)*18.0); gl_FragColor=vec4(vC,vA*a);\n#include <colorspace_fragment>\n}'
// the Milky Way glow: the sky chunk's own shader and gain, on a sphere round the camera (the Galaxy is far larger than any flight here, so it stays where it is as seen from Earth)
const GV = 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }'
const GF = 'uniform sampler2D map; uniform mat3 toEq; uniform float gain; uniform float cap; uniform float gam; uniform float sat; varying vec3 vDir;\nvoid main(){ vec3 d=normalize(toEq*normalize(vDir)); float u=fract(0.5-atan(d.y,d.x)/6.28318530718), v=0.5+asin(clamp(d.z,-1.0,1.0))/3.14159265359; vec3 c=pow(texture2D(map,vec2(u,v)).rgb,vec3(gam)); c=mix(vec3(dot(c,vec3(0.299,0.587,0.114))),c,sat)*gain; float m=max(c.r,max(c.g,c.b)); if(m>cap) c*=cap/m; gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}'
const GLOW_URL = 'https://satellite-conjunction-screening.fly.storage.tigris.dev/stars/v1/glow-o7.jpg'

type Stars = Awaited<ReturnType<typeof loadStars>>
type Host = HTMLElement & { fp?: Pose }
let built: { geo: THREE.BufferGeometry; dir: Float32Array } | null = null
let live: { stop(): void } | null = null, busy = false
const ecl3 = (x: number, y: number, z: number): V3 => [x, -y * OS + z * OC, -(y * OC + z * OS)] // equatorial J2000 to v2's axes (ecliptic J2000: x, z, -y)
function buildGeometry(s: Stars) {
  if (built) return built
  const n = s.cat.count, dir = new Float32Array(3 * (n + 1)), ly = new Float64Array(n + 1), mag = new Float32Array(n + 1), logd = new Float32Array(n + 1), col = new Float32Array(3 * (n + 1))
  for (let i = 0; i < n; i++) { const v = ecl3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]); dir.set(v, 3 * i); ly[i] = s.d.ly[i]; mag[i] = s.cat.mag[i]; logd[i] = Math.log10(s.d.ly[i]); col.set(starColor(s.cat.bv[i]), 3 * i) }
  mag[n] = SUN_M; logd[n] = SUN_LD; col.set(starColor(0.65), 3 * n); ly[n] = 0 // the Sun: at the origin, its direction is irrelevant
  const p = positions(dir, ly, n + 1), geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(p.hi, 3)); geo.setAttribute('aLo', new THREE.BufferAttribute(p.lo, 3)); geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1)); geo.setAttribute('aLogD', new THREE.BufferAttribute(logd, 1)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
  return (built = { geo, dir })
}

/** The 88 figures as lines between the stars' real places (a high / low pair like the stars); a segment with an estimated end is dashed (ten pieces, every other one). */
function buildFigures(s: Stars, dir: Float32Array, json: { constellations: { a: string; n: string; l: number[][] }[] }) {
  const at = (i: number) => [0, 1, 2].map((k) => dir[3 * i + k] * s.d.ly[i]), hi: number[] = [], lo: number[] = [], figs: { n: string; ids: number[] }[] = [], est = new Set<number>(), all = new Set<number>()
  const put = (v: number[]) => { for (const x of v) { const h = Math.fround(x); hi.push(h); lo.push(x - h) } }
  for (const c of json.constellations) {
    const ids = new Set<number>()
    for (const l of c.l) for (let k = 0; k + 1 < l.length; k++) {
      const a = s.idx.get(l[k]), b = s.idx.get(l[k + 1]); if (a === undefined || b === undefined) continue
      ids.add(a); ids.add(b); all.add(a); all.add(b); if (s.d.cls[a] === 2) est.add(a); if (s.d.cls[b] === 2) est.add(b)
      const A = at(a), B = at(b), dashed = s.d.cls[a] === 2 || s.d.cls[b] === 2
      if (!dashed) { put(A); put(B); continue }
      for (let j = 0; j < 10; j += 2) { put(A.map((v, m) => v + ((B[m] - v) * j) / 10)); put(A.map((v, m) => v + ((B[m] - v) * (j + 1)) / 10)) }
    }
    figs.push({ n: c.n, ids: [...ids] })
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(hi), 3)); geo.setAttribute('aLo', new THREE.BufferAttribute(new Float32Array(lo), 3))
  return { geo, figs, estimated: est.size, total: all.size }
}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e }
const onScreen = (v: THREE.Vector4) => v.w > 0 && Math.abs(v.x / v.w) < 1 && Math.abs(v.y / v.w) < 1
const fmtD = (ly: number) => (ly < 1000 ? ly.toFixed(1) : Math.round(ly).toLocaleString('en-US'))

const warn = (e: unknown) => console.error('Fly to here: ' + (e instanceof Error ? e.message : String(e)))
export async function flyTo(ctx: FlyCtx) {
  if (live || busy) return
  busy = true
  try { await run(ctx) } catch (e) { warn(e); (live as { stop(): void } | null)?.stop() } finally { busy = false }
}
async function run(ctx: FlyCtx) {
  const host = ctx.host as Host, view = ctx.view, s = await loadStars(), i = s.idx.get(ctx.hip)
  if (i === undefined || live) return
  // Fly to here is a navigation (C3b2 1): the craft, the satellite and View from here, the Moon card, the chip's light go; the star stays selected (the target the event keeps)
  host.classList.add('sp2-flysel'); host.dispatchEvent(new CustomEvent('sp2-nav', { detail: { keep: 'star' } })); await new Promise((r) => setTimeout(r, 60))
  const { geo, dir } = buildGeometry(s), renderer = view.renderer
  const dist = distOf(s, i)
  const D = dist.ly, d3 = ecl3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]), P: V3 = [d3[0] * D, d3[1] * D, d3[2] * D] // the star: the camera sits here at the end
  const mat = new THREE.ShaderMaterial({ uniforms: { uCamHi: { value: new THREE.Vector3() }, uCamLo: { value: new THREE.Vector3() }, uRot: { value: new THREE.Matrix4() }, limitMag: { value: 6.5 }, grow: { value: 1 }, narrow: { value: 1 }, bright: { value: 1.125 }, sizeMul: { value: 1 }, pixelRatio: { value: 1 }, uMin: { value: MIN_LY } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false
  const figJson = await fetch('/data/stars/constellations.json').then((r) => (r.ok ? r.json() : { constellations: [] })).catch(() => ({ constellations: [] })), fg = buildFigures(s, dir, figJson)
  if (live) return
  const lineMat = new THREE.ShaderMaterial({ uniforms: { uCamHi: mat.uniforms.uCamHi, uCamLo: mat.uniforms.uCamLo, uRot: mat.uniforms.uRot }, vertexShader: 'attribute vec3 aLo; uniform vec3 uCamHi; uniform vec3 uCamLo; uniform mat4 uRot; void main(){ vec3 rel=(position-uCamHi)+(aLo-uCamLo); gl_Position=projectionMatrix*uRot*vec4(rel,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.56,0.77,1.0,0.6); }', transparent: true, depthTest: false, depthWrite: false })
  const lines = new THREE.LineSegments(fg.geo, lineMat); lines.frustumCulled = false; lines.visible = false
  const glowTex = new THREE.DataTexture(new Uint8Array(GW * GH * 4), GW, GH, THREE.RGBAFormat, THREE.UnsignedByteType); glowTex.colorSpace = THREE.SRGBColorSpace; glowTex.wrapS = THREE.RepeatWrapping; glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter; glowTex.generateMipmaps = false
  const glowMat = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex }, toEq: { value: new THREE.Matrix3().set(1, 0, 0, 0, -OS, -OC, 0, OC, -OS) }, gain: { value: 1 }, cap: { value: 1 }, gam: { value: GLOW_DEFAULT.gamma }, sat: { value: GLOW_DEFAULT.saturation } }, vertexShader: GV, fragmentShader: GF, side: THREE.BackSide, depthTest: false, depthWrite: false })
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), glowMat); sphere.frustumCulled = false; sphere.visible = false
  // the glow is smooth: it is drawn into a quarter size target (a sixteenth of the pixels, about 4 ms down to under 1 on the software renderer) and laid under the stars by one textured quad
  const gscene = new THREE.Scene(); gscene.add(sphere); const rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.0,1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 vU;\nvoid main(){ gl_FragColor=texture2D(t,vU);\n#include <colorspace_fragment>\n}', depthTest: false, depthWrite: false })); quad.frustumCulled = false; quad.renderOrder = -1; quad.visible = false
  const scene = new THREE.Scene(); scene.add(quad, pts, lines); const cam = new THREE.PerspectiveCamera(60, 1, 1e-8, 1e6)
  // the look: yaw about the pole (three's y), pitch above it; the flight looks back at the Sun, as the page's camera does (the arrival look)
  let yaw = 0, pitch = 0, fov = 60 // (set below from the direction of travel)
  const hud = el('div', 'sp2-flyhud'), title = el('p', 'sp2-flytitle'), readout = el('p', 'sp2-flyread'), back = el('button', 'btn btn-secondary sp2-flyback', 'Back to the Solar System'), sunBtn = el('button', 'btn btn-secondary sp2-flysunbtn', 'Show the Sun'), row = el('div', 'sp2-flyrow'), ring = el('div', 'sp2-flysun'), sunL = el('div', 'sp2-flysunl')
  back.type = sunBtn.type = 'button'; sunBtn.hidden = true; row.append(back, sunBtn); ring.hidden = sunL.hidden = true; ring.setAttribute('aria-hidden', 'true')
  const note = el('p', 'sp2-flyread sp2-flynote', `${fg.estimated} of the ${fg.total} figure stars have estimated distances; their lines are dashed.`), gnote = el('p', 'sp2-flyread sp2-flynote', 'The Milky Way glow is as seen from Earth. Drag to look · Scroll to zoom · Esc to leave'), conNames = el('div', 'sp2-flycons'), figEls = fg.figs.map((f) => { const e = el('div', 'sp2-flycon', f.n); e.hidden = true; conNames.append(e); return e })
  note.hidden = true
  title.textContent = `Sky from ${ctx.name}, ${distText(dist)}`; readout.setAttribute('role', 'status'); hud.append(row, title, readout, note, gnote)
  const conBtn = host.querySelector<HTMLElement>('.sp2-skybar .sp2-skybtn[aria-pressed]')
  const clear0 = renderer.getClearColor(new THREE.Color()), alpha0 = renderer.getClearAlpha(), vis0 = renderer.domElement.style.visibility
  const quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), fwd = new THREE.Vector3(), upv = new THREE.Vector3(), tmp = new THREE.Vector4()
  let raf = 0, sunPx: [number, number] | null = null, arrived = false, stars = false, glowOn = false, failed = false
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // ---- the sequence ----
  const engine = host.classList.contains('sp2-eshown') || !view.lastPose // the Earth engine shows (Earth view, View from here): its own camera cannot pan, so the flight starts from the pose the page draws under it
  const A0: Pose = view.lastPose ?? { pos: [0, 40, 0.001], target: [0, 0, 0] }, Pa: V3 = [A0.pos[0] * AU_LY, A0.pos[1] * AU_LY, A0.pos[2] * AU_LY], dStar = nrm([P[0] - Pa[0], P[1] - Pa[1], P[2] - Pa[2]]) // (the direction of travel: from the camera to the star)
  const L0 = Math.max(1e-9, Math.hypot(A0.target[0] - A0.pos[0], A0.target[1] - A0.pos[1], A0.target[2] - A0.pos[2]))
  const B0: Pose = { pos: A0.pos, target: [A0.pos[0] + dStar[0] * L0, A0.pos[1] + dStar[1] * L0, A0.pos[2] + dStar[2] * L0] }
  yaw = Math.atan2(-dStar[0], -dStar[2]); pitch = Math.asin(dStar[1])
  // the pan is camera.ts's own (copied: that file is in the page chunk): 39.5 degrees/s at its peak, 1.0 to 4.5 s, none under 3 degrees, the turn rate ramps up and down (ramps of share rr at each end, 0.1 when it would pass 4.5 s)
  const dA = nrm([A0.target[0] - A0.pos[0], A0.target[1] - A0.pos[1], A0.target[2] - A0.pos[2]]), th = Math.acos(Math.max(-1, Math.min(1, dA[0] * dStar[0] + dA[1] * dStar[1] + dA[2] * dStar[2]))) / D2R
  let rr = 0.2, pn = th / (39.5 * (1 - rr)) * 1000; if (pn > 4500) { rr = 0.1; pn = th / (39.5 * (1 - rr)) * 1000 }
  const plan = { rr, ms: th < 3 ? 0 : Math.round(Math.min(4500, Math.max(1000, pn))) }, panMs = engine || calm ? 0 : plan.ms
  const gg = (y: number) => { const a = Math.min(1, y / plan.rr); return plan.rr * (a * a * a - (a * a * a * a) / 2) }, panEase = (x: number) => Math.min(1, Math.max(0, (x < plan.rr ? gg(x) : x > 1 - plan.rr ? 1 - plan.rr - gg(1 - x) : x - plan.rr / 2) / (1 - plan.rr)))
  const panPose = (t: number): Pose => { const d = slerp(dA, dStar, panEase(t / Math.max(1, plan.ms))); return { pos: A0.pos, target: [A0.pos[0] + d[0] * L0, A0.pos[1] + d[1] * L0, A0.pos[2] + d[2] * L0] } }
  const r0AU = import.meta.env.DEV && location.search.includes('oldr0') ? Math.max(1e-3, Math.hypot(...A0.pos)) : Math.max(1e-7, Math.min(L0, Math.hypot(...A0.pos))), r0 = r0AU * AU_LY // the start's scale: the distance to what the camera looks at (a planet 1.1 radii away, the Sun 54 AU away), so the ease-in is gentle against the nearest thing
    // the page's own camera, facing the direction of travel the whole way (from the Earth engine's view it turns to it in the first 0.6 s)
  const poseA = (u: number): Pose => {
    const g = share(u, D, r0), d = engine ? slerp(dA, dStar, sm(cl((u * FLIGHT_MS) / 600))) : dStar, pos: V3 = [A0.pos[0] + (P[0] / AU_LY - A0.pos[0]) * g, A0.pos[1] + (P[1] / AU_LY - A0.pos[1]) * g, A0.pos[2] + (P[2] / AU_LY - A0.pos[2]) * g]
    return { pos, target: [pos[0] + d[0] * L0, pos[1] + d[1] * L0, pos[2] + d[2] * L0] }
  }
  let phase: Ph = 'pan', tp = performance.now(), t0 = 0
  // Show the Sun (C3b3 1): the look turns along the great circle to the Sun (the look-around state the drag changes), then the Sun's ring pulses and its label brightens
  let turn: { t0: number; ms: number; a: V3; b: V3 } | null = null, hlAt = 0
  // the return flight (C3b3 2): from the star back along the straight line to where the camera started, the outbound profile mirrored in time (slow at the end), facing the direction of travel; the page's own camera takes over within 400 AU of the Sun and ends on the view the flight started from
  let dTr: V3 = [0, 0, -1], tr0 = 0, C0: V3 = [0, 0, 0], D2 = 1, look0: V3 = [0, 0, -1], retPage = false
  const fwdV = (): V3 => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], setLook = (v: V3) => { yaw = Math.atan2(-v[0], -v[2]); pitch = Math.asin(Math.max(-1, Math.min(1, v[1]))) }
  const marks: { ph: string; ms: number }[] = [], mark = import.meta.env.DEV ? (ph: string) => { marks.push({ ph, ms: performance.now() }); (window as unknown as { __flyMarks?: unknown }).__flyMarks = marks } : undefined
  const cpos = [0, 0, 0]
  const fmtL = (ly: number) => (ly < 0.1 ? `${Math.round(ly * 63241)} AU` : `${ly.toFixed(ly < 10 ? 2 : 1)} ly`)
  const readText = (u: number) => { const trav = Math.max(0, along(u, D, r0) * D - r0); return `${fmtL(trav)} of ${fmtD(D)} ly (${dist.cls === 'estimated' ? `estimated, about ±${Math.round((dist.pm / D) * 100)}%` : `± ${dist.pm < 0.1 ? dist.pm.toFixed(2) : dist.pm < 10 ? dist.pm.toFixed(1) : Math.round(dist.pm)} ly`})` }
  const startFlight = () => {
    phase = 'fly'; t0 = performance.now(); host.classList.remove('sp2-blink'); host.classList.add('sp2-flystart'); host.append(hud, ring, sunL, conNames); if (import.meta.env.DEV) mark?.('flight')
    if (engine) { host.classList.add('sp2-fly'); renderer.domElement.style.visibility = 'visible'; stars = false }
    readout.textContent = readText(0)
  }
  // the jump at a hand-over: three bright stars' screen places as the page's last frame draws them (direction only) and as the star sky draws them from the same camera place (dev only)
  const devHand = (lp: Pose, key = '__flyHand') => {
    {
      const w = host.clientWidth, h = host.clientHeight, t = Math.tan(30 * D2R), out: { hip: number; before: number[]; after: number[] }[] = []
      const f1 = lp ? nrm([lp.target[0] - lp.pos[0], lp.target[1] - lp.pos[1], lp.target[2] - lp.pos[2]]) : null, f2 = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)]
      const pr = (rel: number[], f: number[]) => { const rr = nrm([-f[2], 0, f[0]] as V3), uu = [rr[1] * f[2] - rr[2] * f[1], rr[2] * f[0] - rr[0] * f[2], rr[0] * f[1] - rr[1] * f[0]], z = rel[0] * f[0] + rel[1] * f[1] + rel[2] * f[2]; return z > 0 ? [((rel[0] * rr[0] + rel[1] * rr[1] + rel[2] * rr[2]) / z / (t * (w / h)) * 0.5 + 0.5) * w, (-(rel[0] * uu[0] + rel[1] * uu[1] + rel[2] * uu[2]) / z / t * 0.5 + 0.5) * h] : null }
      if (lp && f1) for (let k = 0, got = 0; k < s.cat.count && got < 3; k++) {
        if (s.cat.mag[k] > 2.5) continue
        const dv = ecl3(s.cat.dirJ2000[3 * k], s.cat.dirJ2000[3 * k + 1], s.cat.dirJ2000[3 * k + 2]), b = pr(dv, f1); if (!b || b[0] < 0 || b[0] > w || b[1] < 0 || b[1] > h) continue
        const a = pr([dv[0] * s.d.ly[k] - lp.pos[0] * AU_LY, dv[1] * s.d.ly[k] - lp.pos[1] * AU_LY, dv[2] * s.d.ly[k] - lp.pos[2] * AU_LY], f2); got++
        out.push({ hip: k, before: b.map(Math.round), after: (a ?? [NaN, NaN]).map(Math.round) })
      }
      ;(window as unknown as Record<string, unknown>)[key] = out
    }
  }
  const enterStars = (u: number) => {
    if (import.meta.env.DEV) devHand(poseA(u))
    stars = true; host.fp = undefined; host.classList.add('sp2-fly'); renderer.domElement.style.visibility = 'visible'; if (import.meta.env.DEV) mark?.('stars')
  }
  const drawStars = (u: number) => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false)
    if (phase !== 'ret') { const f = share(u, D, r0); for (let k = 0; k < 3; k++) cpos[k] = Pa[k] + (P[k] - Pa[k]) * f }
    cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix()
    eul.set(pitch, yaw, 0); quat.setFromEuler(eul); cam.quaternion.copy(quat); cam.updateMatrixWorld(); const rot = new THREE.Matrix4().makeRotationFromQuaternion(quat).invert(); mat.uniforms.uRot.value.copy(rot)
    for (let k = 0; k < 3; k++) { const hi = Math.fround(cpos[k]); mat.uniforms.uCamHi.value.setComponent(k, hi); mat.uniforms.uCamLo.value.setComponent(k, cpos[k] - hi) }
    const q = starUniforms(fov), g = mat.uniforms; g.limitMag.value = q.limitMag + STAR_LOOK_DEFAULT.limitOffset * wideLimitWeight(fov); g.grow.value = q.grow; g.narrow.value = q.narrow; g.pixelRatio.value = renderer.getPixelRatio()
    quad.visible = sphere.visible = glowOn; glowMat.uniforms.gain.value = GLOW_DEFAULT.gain * glowGain(fov)
    const showFig = conBtn?.getAttribute('aria-pressed') === 'true'; lines.visible = showFig; note.hidden = !showFig || !fg.estimated
    renderer.setClearColor(0x02030a, 1)
    if (glowOn) { const gw = Math.ceil(w / 4), gh = Math.ceil(h / 4); if (rt.width !== gw || rt.height !== gh) rt.setSize(gw, gh); renderer.setRenderTarget(rt); renderer.render(gscene, cam); renderer.setRenderTarget(null) }
    renderer.render(scene, cam)
    // each figure's name at the middle of its stars as seen from here (not under the label, the readout, the Constellations button, the Sun's label or the credit)
    const hr = host.getBoundingClientRect(), ui = showFig ? [hud, conBtn, sunL.hidden ? null : sunL, ...host.querySelectorAll('.sp2-skycredit, .sp2-bar > *')].map((e) => e?.getBoundingClientRect()) : []
    for (let k = 0; k < figEls.length; k++) {
      const e = figEls[k], ids = fg.figs[k].ids; let place = false
      if (showFig && ids.length) {
        let sx = 0, sy = 0, sz = 0
        for (const id of ids) { const x = dir[3 * id] * s.d.ly[id] - cpos[0], y = dir[3 * id + 1] * s.d.ly[id] - cpos[1], z = dir[3 * id + 2] * s.d.ly[id] - cpos[2], l = Math.hypot(x, y, z) || 1; sx += x / l; sy += y / l; sz += z / l }
        tmp.set(sx, sy, sz, 1).applyMatrix4(rot).applyMatrix4(cam.projectionMatrix)
        if (onScreen(tmp)) {
          const x = (tmp.x / tmp.w * 0.5 + 0.5) * w, y = (-tmp.y / tmp.w * 0.5 + 0.5) * h, x0 = hr.left + x - 30, x1 = x0 + 8 * fg.figs[k].n.length, y0 = hr.top + y - 8
          if (!ui.some((r) => r && x0 < r.right + 4 && x1 > r.left - 4 && y0 < r.bottom + 4 && y0 + 16 > r.top - 4)) { e.style.transform = `translate(${x}px, ${y}px)`; place = true }
        }
      }
      e.hidden = !place
    }
    // the Sun's ring: the origin, seen from here
    tmp.set(-cpos[0], -cpos[1], -cpos[2], 1).applyMatrix4(rot).applyMatrix4(cam.projectionMatrix)
    if (onScreen(tmp)) { sunPx = [(tmp.x / tmp.w * 0.5 + 0.5) * w, (-tmp.y / tmp.w * 0.5 + 0.5) * h]; ring.hidden = sunL.hidden = false; ring.style.left = `${sunPx[0]}px`; ring.style.top = `${sunPx[1]}px`; const lf = sunPx[0] + 20 + sunL.offsetWidth > w; sunL.style.left = `${sunPx[0] + (lf ? -20 : 20)}px`; sunL.style.transform = lf ? 'translateX(-100%)' : ''; sunL.style.top = `${sunPx[1] - 9}px` } else { sunPx = null; ring.hidden = sunL.hidden = true }
    fwd.set(0, 0, -1).applyQuaternion(quat); upv.set(0, 1, 0).applyQuaternion(quat)
    if (!ring.hidden) { const dc = Math.hypot(cpos[0], cpos[1], cpos[2]), mc = SUN_M + 5 * (Math.log10(Math.max(dc, 1e-9)) - SUN_LD), t = `Sun, magnitude ${mc.toFixed(2)}, ${dc < 10 ? dc.toFixed(1) : Math.round(dc).toLocaleString('en-US')} light-years${mc > 6.5 ? ' (too faint to see)' : ''}`; if (sunL.textContent !== t) sunL.textContent = t }
  }
  const lg = (p: Pose) => { ((window as unknown as { __poseLog?: number[][] }).__poseLog ??= []).push([performance.now(), ...p.pos, ...p.target]) }
  const stepRet = (now: number) => {
    const u = Math.min(1, (now - tr0) / FLIGHT_MS), tm = u * FLIGHT_MS, g = backShare(u, D2, r0)
    for (let k = 0; k < 3; k++) cpos[k] = C0[k] + (Pa[k] - C0[k]) * g
    const d = slerp(slerp(look0, dTr, sm(cl(tm / 1200))), dA as V3, sm(cl((tm - (FLIGHT_MS - 1200)) / 1200))), pos: V3 = [cpos[0] / AU_LY, cpos[1] / AU_LY, cpos[2] / AU_LY]
    setLook(d)
    const pz: Pose = { pos, target: [pos[0] + d[0] * L0, pos[1] + d[1] * L0, pos[2] + d[2] * L0] }
    if (import.meta.env.DEV) { lg(pz); ((window as unknown as { __retLog?: number[][] }).__retLog ??= []).push([now - tr0, u, g]); if (!retPage && Math.hypot(...pos) <= HAND_AU) { devHand(pz, '__flyHandR'); mark?.('ret:page') } }
    if (!retPage && Math.hypot(...pos) <= HAND_AU) { retPage = true; ring.hidden = sunL.hidden = true; conNames.style.display = 'none'; if (!engine) host.classList.remove('sp2-fly') }
    if (retPage) { if (engine) { host.dispatchEvent(new CustomEvent('sp2-viewcam', { detail: null })); view.setFov(60); view.render(pz) } else { host.fp = pz; ctx.request() } } else drawStars(u)
    readout.textContent = `${fmtL(Math.hypot(cpos[0] - Pa[0], cpos[1] - Pa[1], cpos[2] - Pa[2]))} to the Solar System`
    if (u >= 1) stop()
  }
  const step = () => {
    if (phase === 'off') return
    const now = performance.now()
    if (phase === 'ret') return stepRet(now)
    if (phase === 'pan') {
      if (now - tp >= panMs) { phase = next(phase, 'end'); tp = now; host.classList.add('sp2-blink'); if (!engine) { host.fp = B0; ctx.request() } if (import.meta.env.DEV) mark?.('blink') } else { host.fp = panPose(now - tp); if (import.meta.env.DEV) lg(host.fp); ctx.request(); return }
    }
    if (phase === 'blink') { if (now - tp < BLINK_MS) return; startFlight() }
    const u = calm ? 1 : Math.min(1, (now - t0) / FLIGHT_MS)
    if (import.meta.env.DEV) ((window as unknown as { __flyLog?: number[][] }).__flyLog ??= []).push([now - t0, u, along(u, D, r0), stars ? 1 : 0])
    if (turn) { const k = (now - turn.t0) / turn.ms; if (k >= 1) { setLook(turn.b); turn = null; hlAt = now; if (import.meta.env.DEV) mark?.('sun:turn1') } else setLook(slerp(turn.a, turn.b, sm(k))) }
    const p = stars ? null : poseA(u)
    if (p && Math.hypot(...p.pos) >= HAND_AU) { if (engine) { stars = true; if (import.meta.env.DEV) mark?.('stars') } else enterStars(u) }
    if (!stars && p) { if (engine) { host.dispatchEvent(new CustomEvent('sp2-viewcam', { detail: null })) /* (View from here's camera would be drawn instead of this pose) */; view.setFov(60); view.render(p) } else { host.fp = p; if (import.meta.env.DEV) lg(p); ctx.request() } }
    else drawStars(u)
    if (hlAt) { const e = now - hlAt; ring.classList.toggle('sp2-pulse', e < 1200); sunL.classList.toggle('sp2-bright', e < 3200); if (e >= 3200) hlAt = 0 }
    if (u < 1) readout.textContent = readText(u)
    else if (!arrived) { arrived = true; sunBtn.hidden = false; phase = 'done'; readout.textContent = `${dist.cls === 'estimated' ? 'Estimated' : 'Distance'} ${distText(dist)}`; if (import.meta.env.DEV) mark?.('arrived'); if (import.meta.env.DEV) (window as unknown as { __flyDone: number }).__flyDone = now - t0 }
  }
  const fail = (e: unknown) => { if (failed) return; failed = true; phase = next(phase, 'error'); warn(e); stop() }
  const frame = () => { raf = requestAnimationFrame(frame); try { step() } catch (e) { fail(e) } }
  // ---- input: a press or a key skips (the pan and blinks to the flight, the flight to its arrival); after the arrival drag looks around and the wheel zooms; leaving: Escape, Back, a chip, Navigate here, Find, Back to solar system, a navigation ----
  const skip = () => { if (phase === 'ret') { tr0 = performance.now() - FLIGHT_MS; return } const n = next(phase, 'skip'); if (n === 'fly' && phase !== 'fly') { if (!engine) host.fp = B0; startFlight() } else if (n === 'done' && !arrived) t0 = performance.now() - FLIGHT_MS }
  let drag: { x: number; y: number } | null = null
  const onCanvas = (e: Event) => (e.target as Element | null)?.tagName === 'CANVAS'
  const down = (e: PointerEvent) => { if (!onCanvas(e)) return; e.stopPropagation(); if (!arrived || phase === 'ret') { skip(); return } turn = null; drag = { x: e.clientX, y: e.clientY }; if (e.pointerId !== undefined) (e.target as Element).setPointerCapture?.(e.pointerId) }
  const move = (e: PointerEvent) => { if (!drag) return; e.stopPropagation(); const k = (fov * D2R) / Math.max(200, host.clientHeight); yaw += (e.clientX - drag.x) * k; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.y) * k)); drag = { x: e.clientX, y: e.clientY } }
  const up = (e: PointerEvent) => { if (drag) e.stopPropagation(); drag = null }
  const wheel = (e: WheelEvent) => { if (!onCanvas(e)) return; e.preventDefault(); e.stopPropagation(); turn = null; if (arrived) fov = Math.max(2, Math.min(90, fov * Math.exp(e.deltaY * 0.0014))) }
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (phase === 'ret') skip(); else stop() } else if ((!arrived || phase === 'ret') && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== 'Tab' && e.key !== 'Shift') skip() }
  const leave = (e: Event) => { if ((e.target as Element | null)?.closest?.(LEAVE)) stop() } // (before the control's own action, which then runs on the page as it was)
  host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', move, true); host.addEventListener('pointerup', up, true); host.addEventListener('pointercancel', up, true); host.addEventListener('wheel', wheel, { capture: true, passive: false }); window.addEventListener('keydown', key, true); host.addEventListener('click', leave, true)
  const nav = () => stop(); host.addEventListener('sp2-nav', nav)
  const stop = () => {
    if (live?.stop !== stop) return
    live = null; phase = next(phase, 'leave'); cancelAnimationFrame(raf); host.fp = undefined; host.classList.remove('sp2-fly', 'sp2-flystart', 'sp2-blink', 'sp2-flysel'); turn = null; hud.remove(); ring.remove(); sunL.remove(); conNames.remove()
    try { mat.dispose(); lineMat.dispose(); glowMat.dispose(); glowTex.dispose(); sphere.geometry.dispose(); rt.dispose(); quad.geometry.dispose(); (quad.material as THREE.Material).dispose() } catch { /* nothing left to free */ }
    renderer.setClearColor(clear0, alpha0); renderer.domElement.style.visibility = vis0
    host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', move, true); host.removeEventListener('pointerup', up, true); host.removeEventListener('pointercancel', up, true); host.removeEventListener('wheel', wheel, true); window.removeEventListener('keydown', key, true); host.removeEventListener('click', leave, true); host.removeEventListener('sp2-nav', nav)
    ctx.request()
  }
  back.addEventListener('click', () => {
    if (phase === 'ret') return skip() // (a press during the return: to its arrival)
    if (phase !== 'done' || calm) return stop() // (before the arrival, and under reduced motion: at once)
    phase = next(phase, 'back'); tr0 = performance.now(); C0 = [cpos[0], cpos[1], cpos[2]]; D2 = Math.max(1e-9, Math.hypot(C0[0] - Pa[0], C0[1] - Pa[1], C0[2] - Pa[2])); dTr = nrm([Pa[0] - C0[0], Pa[1] - C0[1], Pa[2] - C0[2]]); look0 = fwdV(); turn = null; hlAt = 0; sunBtn.hidden = true; ring.classList.remove('sp2-pulse'); sunL.classList.remove('sp2-bright'); if (import.meta.env.DEV) mark?.('ret')
  })
  sunBtn.addEventListener('click', () => {
    if (!arrived || turn || phase !== 'done') return // (pressed during the turn: the highlight follows at its end anyway)
    const a = fwdV(), b = nrm([-cpos[0], -cpos[1], -cpos[2]]), ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D2R, ms = turnMs(ang), now = performance.now()
    if (import.meta.env.DEV) mark?.(`sun:press:${ang.toFixed(1)}:${ms}`)
    if (calm) { setLook(b); hlAt = now } else if (ang < 3) hlAt = now; else turn = { t0: now, ms, a, b }
  })
  live = { stop }
  if (import.meta.env.DEV) mark?.('start'); frame()
  // the glow: the sky chunk's atlas (read again from the browser's cache) filled into a map in slices, then switched on
  void (async () => {
    try {
      const bmp = await fetch(GLOW_URL).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })); if (live?.stop !== stop) return
      if (bmp.width !== GLOW_ATLAS_WIDTH || bmp.height !== GLOW_ATLAS_HEIGHT) return
      const c2 = document.createElement('canvas'); c2.width = bmp.width; c2.height = bmp.height; const g2 = c2.getContext('2d', { willReadFrequently: true })!; g2.drawImage(bmp, 0, 0); const raw = g2.getImageData(0, 0, bmp.width, bmp.height).data, out = glowTex.image.data as unknown as Uint8Array
      for (let y = 0; y < GH; y += 64) { fillGlowRows(raw, out, GW, GH, y, Math.min(GH, y + 64)); await new Promise((r) => setTimeout(r, 0)); if (live?.stop !== stop) return }
      glowTex.needsUpdate = true; glowOn = true
    } catch { /* no glow: the stars alone, as before */ }
  })()
  if (import.meta.env.DEV) (window as unknown as { __fly: unknown }).__fly = { dist, P, fov: () => fov, look: () => ({ f: fwd.toArray(), u: upv.toArray(), fov }), sunPx: () => sunPx, setLook(y: number, p: number) { yaw = y; pitch = p }, cpos: () => [...cpos], ret: () => ({ phase, retPage }), sunAng: () => { const a = fwdV(), b = nrm([-cpos[0], -cpos[1], -cpos[2]]); return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D2R }, state: () => ({ phase, stars, turn: !!turn, hl: hlAt, arrived, glowOn, panMs, engine, r0AU }), setGlow: (v: boolean) => { glowOn = v }, bench: (n: number) => { cancelAnimationFrame(raf); const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); stars = true; phase = 'fly'; for (let k = 0; k < n; k++) { drawStars(0.55 + 0.4 * (k % 50) / 50); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } const ms = (performance.now() - t) / n; raf = requestAnimationFrame(frame); return ms }, stop }
}
export const leave = () => live?.stop()
