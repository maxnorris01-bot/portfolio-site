// C3 Part 3: "Fly to here": a camera mode like View from here. The sky of the star you chose, drawn from its place in space (every star at its own distance, a high / low float pair per coordinate,
// the camera split the same way), with the Sun marked, the look-around and zoom of the other modes and its own label. A lazy chunk, read when the button is pressed; it uses v2's renderer and canvas
// while the page's own drawing is paused (the host has the class sp2-fly; mount.ts's draw returns at once). Distances: stardist.ts. Positions are in light-years, equatorial J2000, in three's axes (x, z, -y).
import * as THREE from 'three'
import { starColor, starUniforms, wideLimitWeight } from '../globe/stars'
import { STAR_LOOK_DEFAULT } from '../globe/glowtuning'
import { loadStars } from './flydata'
import { distText, positions, type StarDist } from './stardist'
import type { SolarView } from './view'

export type FlyCtx = { host: HTMLElement; view: SolarView; hip: number; name: string; request: () => void }
const AU_LY = 1 / 63241.077
export const MIN_LY = 100 * AU_LY // a star within 100 AU of the viewer is not drawn: a close companion is never absurdly bright (Alpha Centauri B is 22 AU from A)
const SUN_M = 4.83, SUN_LD = Math.log10(32.6156) // the Sun as one more star: absolute magnitude 4.83 at 10 pc
const D2R = Math.PI / 180
const VS = 'attribute vec3 aLo; attribute float aMag; attribute float aLogD; attribute vec3 aCol; uniform vec3 uCamHi; uniform vec3 uCamLo; uniform mat4 uRot; uniform float limitMag; uniform float grow; uniform float narrow; uniform float bright; uniform float sizeMul; uniform float pixelRatio; uniform float uMin; varying vec3 vC; varying float vA;\n'
  + 'void main(){ vec3 rel=(position-uCamHi)+(aLo-uCamLo); float dp=length(rel); if(dp<uMin){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; } float m=aMag+5.0*(log(dp)*0.4342944819-aLogD); float above=limitMag-m; if(above<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; } float sizePx=min(9.0,(1.2+0.55*above)*grow); float fadeIn=min(1.0,above/1.5); vA=min(1.0,(0.35+0.15*above)*fadeIn)*narrow*bright; vC=aCol; gl_Position=projectionMatrix*uRot*vec4(rel,1.0); gl_PointSize=max(1.5,sizePx*sizeMul*pixelRatio); }'
const FS = 'varying vec3 vC; varying float vA;\nvoid main(){ vec2 c=gl_PointCoord-0.5; float a=exp(-dot(c,c)*18.0); gl_FragColor=vec4(vC,vA*a);\n#include <colorspace_fragment>\n}'

type Stars = Awaited<ReturnType<typeof loadStars>>
let built: { geo: THREE.BufferGeometry; n: number } | null = null
let live: { stop(): void } | null = null
const eq3 = (x: number, y: number, z: number): [number, number, number] => [x, z, -y] // equatorial to three's axes

const smooth = (x: number) => x * x * (3 - 2 * x)
export const FLIGHT_MS = 5000
const R1 = AU_LY // the flight ends 0.6 AU short of the star in the profile's own terms, then the last step is closed (the camera arrives at the star)
/** The share of the distance covered at progress u of the 5 seconds: a log-distance blend (as camera.ts travelE) mixed 60/40 with a smoothstep in distance, so the speed never falls below 40% of the straight-line speed. */
export function covered(u: number, D: number): number {
  const v = 0.7 * u + 0.3 * smooth(u), a = (x: number) => 0.6 * (1 - Math.exp((1 - x) * Math.log(D) + x * Math.log(R1)) / D) + 0.4 * smooth(u)
  return Math.min(1, a(v) / (0.6 * (1 - R1 / D) + 0.4))
}
function buildGeometry(s: Stars) {
  if (built) return built
  const n = s.cat.count, dir = new Float32Array(3 * (n + 1)), ly = new Float64Array(n + 1), mag = new Float32Array(n + 1), logd = new Float32Array(n + 1), col = new Float32Array(3 * (n + 1))
  for (let i = 0; i < n; i++) { const v = eq3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]); dir.set(v, 3 * i); ly[i] = s.d.ly[i]; mag[i] = s.cat.mag[i]; logd[i] = Math.log10(s.d.ly[i]); col.set(starColor(s.cat.bv[i]), 3 * i) }
  mag[n] = SUN_M; logd[n] = SUN_LD; col.set(starColor(0.65), 3 * n); ly[n] = 0 // the Sun: at the origin, its direction is irrelevant
  const p = positions(dir, ly, n + 1), geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(p.hi, 3)); geo.setAttribute('aLo', new THREE.BufferAttribute(p.lo, 3)); geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1)); geo.setAttribute('aLogD', new THREE.BufferAttribute(logd, 1)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
  return (built = { geo, n: n + 1 })
}

/** The 88 figures as lines between the stars' real places (a high / low pair like the stars); a segment with an estimated end is dashed (ten pieces, every other one). */
function buildFigures(s: Stars, json: { constellations: { a: string; n: string; l: number[][] }[] }) {
  const hi: number[] = [], lo: number[] = [], figs: { n: string; ids: number[] }[] = [], est = new Set<number>(), all = new Set<number>()
  const at = (i: number) => { const q = eq3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]); return [q[0] * s.d.ly[i], q[1] * s.d.ly[i], q[2] * s.d.ly[i]] }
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

export async function flyTo(ctx: FlyCtx) {
  if (live) live.stop()
  const { host, view } = ctx, s = await loadStars(), i = s.idx.get(ctx.hip)
  if (i === undefined || live) return
  const geo = buildGeometry(s).geo, renderer = view.renderer
  const dist: StarDist = { ly: s.d.ly[i], pm: s.d.pm[i], cls: (['measured', 'range', 'estimated'] as const)[s.d.cls[i]] }
  const d3 = eq3(s.cat.dirJ2000[3 * i], s.cat.dirJ2000[3 * i + 1], s.cat.dirJ2000[3 * i + 2]), P = d3.map((v) => v * dist.ly) // the star: the camera sits here
  const mat = new THREE.ShaderMaterial({ uniforms: { uCamHi: { value: new THREE.Vector3() }, uCamLo: { value: new THREE.Vector3() }, uRot: { value: new THREE.Matrix4() }, limitMag: { value: 6.5 }, grow: { value: 1 }, narrow: { value: 1 }, bright: { value: 1.125 }, sizeMul: { value: 1 }, pixelRatio: { value: 1 }, uMin: { value: MIN_LY } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false
  const figJson = await fetch('/data/stars/constellations.json').then((r) => (r.ok ? r.json() : { constellations: [] })).catch(() => ({ constellations: [] })), fg = buildFigures(s, figJson)
  const lineMat = new THREE.ShaderMaterial({ uniforms: { uCamHi: mat.uniforms.uCamHi, uCamLo: mat.uniforms.uCamLo, uRot: mat.uniforms.uRot }, vertexShader: 'attribute vec3 aLo; uniform vec3 uCamHi; uniform vec3 uCamLo; uniform mat4 uRot; void main(){ vec3 rel=(position-uCamHi)+(aLo-uCamLo); gl_Position=projectionMatrix*uRot*vec4(rel,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.56,0.77,1.0,0.6); }', transparent: true, depthTest: false, depthWrite: false })
  const lines = new THREE.LineSegments(fg.geo, lineMat); lines.frustumCulled = false; lines.visible = false
  const scene = new THREE.Scene(); scene.add(pts, lines); const cam = new THREE.PerspectiveCamera(60, 1, 1e-8, 1e6)
  // the look: yaw about the pole (three's y), pitch above it; it starts at the Sun
  const toSun = new THREE.Vector3(-d3[0], -d3[1], -d3[2]).normalize()
  let yaw = Math.atan2(-toSun.x, -toSun.z), pitch = Math.asin(toSun.y), fov = 60
  const ahead = new THREE.Vector3(d3[0], d3[1], d3[2]).normalize()
  const hud = el('div', 'sp2-flyhud'), title = el('p', 'sp2-flytitle'), readout = el('p', 'sp2-flyread'), back = el('button', 'btn btn-secondary sp2-flyback', 'Back to the Solar System'), ring = el('div', 'sp2-flysun'), sunL = el('div', 'sp2-flysunl')
  back.type = 'button'; ring.hidden = sunL.hidden = true; ring.setAttribute('aria-hidden', 'true')
  const note = el('p', 'sp2-flyread sp2-flynote'), conNames = el('div', 'sp2-flycons'), figEls = fg.figs.map((f) => { const e = el('div', 'sp2-flycon', f.n); e.hidden = true; conNames.append(e); return e })
  note.hidden = true; note.textContent = `${fg.estimated} of the ${fg.total} stars in the figures have estimated distances: their lines are dashed and the shapes use those estimates.`
  title.textContent = `Sky from ${ctx.name}, ${distText(dist)}`; readout.setAttribute('role', 'status'); hud.append(title, readout, note, back); host.append(hud, ring, sunL, conNames)
  const conBtn = host.querySelector<HTMLElement>('.sp2-skybar .sp2-skybtn[aria-pressed]')
  const clear0 = renderer.getClearColor(new THREE.Color()).clone(), alpha0 = renderer.getClearAlpha()
  host.classList.add('sp2-fly')
  const quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), fwd = new THREE.Vector3(), upv = new THREE.Vector3(), tmp = new THREE.Vector4()
  let raf = 0, sunPx: [number, number] | null = null, prog = 0
  let t0 = performance.now()
  const cpos = [0, 0, 0], calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const lookEnd = { yaw: yaw, pitch: pitch } // the look at the Sun is the arrival look; the flight looks ahead at the star
  const drawFrame = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false)
    prog = calm ? 1 : Math.min(1, (performance.now() - t0) / FLIGHT_MS)
    const f = covered(prog, dist.ly); for (let k = 0; k < 3; k++) cpos[k] = P[k] * f
    if (import.meta.env.DEV) ((window as unknown as { __flyLog?: number[][] }).__flyLog ??= []).push([performance.now() - t0, prog, f])
    if (prog < 1) { const k = smooth(Math.max(0, (prog - 0.8) / 0.2)), y0 = Math.atan2(-ahead.x, -ahead.z), dy = ((lookEnd.yaw - y0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI; yaw = y0 + dy * k; pitch = Math.asin(ahead.y) * (1 - k) + lookEnd.pitch * k; const trav = dist.ly * f; readout.textContent = `${trav < 0.1 ? `${Math.round(trav * 63241)} AU` : `${trav.toFixed(trav < 10 ? 2 : 1)} ly`} of ${dist.ly < 10 ? dist.ly.toFixed(1) : Math.round(dist.ly).toLocaleString('en-US')} ly (${dist.cls === 'estimated' ? `estimated, about \u00b1${Math.round((dist.pm / dist.ly) * 100)}%` : `\u00b1 ${dist.pm < 10 ? dist.pm.toFixed(1) : Math.round(dist.pm)} ly`})` } else if (!arrived) { arrived = true; yaw = lookEnd.yaw; pitch = lookEnd.pitch; readout.textContent = `${dist.cls === 'estimated' ? 'Estimated' : 'Distance'} ${distText(dist)}`; if (import.meta.env.DEV) (window as unknown as { __flyDone: number }).__flyDone = performance.now() - t0 }
    cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix()
    eul.set(pitch, yaw, 0); quat.setFromEuler(eul); const rot = new THREE.Matrix4().makeRotationFromQuaternion(quat).invert(); mat.uniforms.uRot.value.copy(rot)
    for (let k = 0; k < 3; k++) { const hi = Math.fround(cpos[k]); mat.uniforms.uCamHi.value.setComponent(k, hi); mat.uniforms.uCamLo.value.setComponent(k, cpos[k] - hi) }
    const u = starUniforms(fov), g = mat.uniforms; g.limitMag.value = u.limitMag + STAR_LOOK_DEFAULT.limitOffset * wideLimitWeight(fov); g.grow.value = u.grow; g.narrow.value = u.narrow; g.pixelRatio.value = renderer.getPixelRatio()
    const showFig = conBtn?.getAttribute('aria-pressed') === 'true'; lines.visible = showFig; note.hidden = !showFig || !fg.estimated
    renderer.setClearColor(0x02030a, 1); renderer.render(scene, cam)
    // each figure's name at the middle of its stars as seen from here
    for (let k = 0; k < figEls.length; k++) {
      const e = figEls[k], ids = fg.figs[k].ids; let place = false
      if (showFig && ids.length) {
        let sx = 0, sy = 0, sz = 0
        for (const id of ids) { const q = eq3(s.cat.dirJ2000[3 * id], s.cat.dirJ2000[3 * id + 1], s.cat.dirJ2000[3 * id + 2]), x = q[0] * s.d.ly[id] - cpos[0], y = q[1] * s.d.ly[id] - cpos[1], z = q[2] * s.d.ly[id] - cpos[2], l = Math.hypot(x, y, z) || 1; sx += x / l; sy += y / l; sz += z / l }
        tmp.set(sx, sy, sz, 1).applyMatrix4(rot).applyMatrix4(cam.projectionMatrix)
        if (tmp.w > 0 && Math.abs(tmp.x / tmp.w) < 1 && Math.abs(tmp.y / tmp.w) < 1) { e.style.transform = `translate(${(tmp.x / tmp.w * 0.5 + 0.5) * w}px, ${(-tmp.y / tmp.w * 0.5 + 0.5) * h}px)`; place = true }
      }
      e.hidden = !place
    }
    // the Sun's ring: the origin, seen from here
    tmp.set(-cpos[0], -cpos[1], -cpos[2], 1).applyMatrix4(rot).applyMatrix4(cam.projectionMatrix)
    if (tmp.w > 0 && Math.abs(tmp.x / tmp.w) < 1 && Math.abs(tmp.y / tmp.w) < 1) { sunPx = [(tmp.x / tmp.w * 0.5 + 0.5) * w, (-tmp.y / tmp.w * 0.5 + 0.5) * h]; ring.hidden = sunL.hidden = false; ring.style.left = `${sunPx[0]}px`; ring.style.top = `${sunPx[1]}px`; const lf = sunPx[0] + 20 + sunL.offsetWidth > w; sunL.style.left = `${sunPx[0] + (lf ? -20 : 20)}px`; sunL.style.transform = lf ? 'translateX(-100%)' : ''; sunL.style.top = `${sunPx[1] - 9}px` } else { sunPx = null; ring.hidden = sunL.hidden = true }
    fwd.set(0, 0, -1).applyQuaternion(quat); upv.set(0, 1, 0).applyQuaternion(quat)
    if (!ring.hidden) { const dc = Math.hypot(cpos[0], cpos[1], cpos[2]), mc = SUN_M + 5 * (Math.log10(Math.max(dc, 1e-9)) - SUN_LD), t = `Sun, magnitude ${mc.toFixed(2)}, ${dc < 10 ? dc.toFixed(1) : Math.round(dc).toLocaleString('en-US')} light-years${mc > 6.5 ? ' (too faint to see by eye)' : ''}`; if (sunL.textContent !== t) sunL.textContent = t }
  }
  let arrived = false
  // look around (drag), zoom (wheel), Escape and Back leave; a navigation elsewhere leaves too
  let drag: { x: number; y: number } | null = null
  const onCanvas = (e: Event) => (e.target as Element | null)?.tagName === 'CANVAS'
  const down = (e: PointerEvent) => { if (!onCanvas(e)) return; e.stopPropagation(); if (!arrived) { t0 = performance.now() - FLIGHT_MS; return } drag = { x: e.clientX, y: e.clientY }; if (e.pointerId !== undefined) (e.target as Element).setPointerCapture?.(e.pointerId) }
  const move = (e: PointerEvent) => { if (!drag) return; e.stopPropagation(); const k = (fov * D2R) / Math.max(200, host.clientHeight); yaw += (e.clientX - drag.x) * k; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.y) * k)); drag = { x: e.clientX, y: e.clientY } }
  const up = (e: PointerEvent) => { if (drag) e.stopPropagation(); drag = null }
  const wheel = (e: WheelEvent) => { if (!onCanvas(e)) return; e.preventDefault(); e.stopPropagation(); fov = Math.max(2, Math.min(90, fov * Math.exp(e.deltaY * 0.0014))) }
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop() } else if (!arrived && !e.metaKey && !e.ctrlKey) t0 = performance.now() - FLIGHT_MS } // a key during the flight skips to the arrival
  host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', move, true); host.addEventListener('pointerup', up, true); host.addEventListener('pointercancel', up, true); host.addEventListener('wheel', wheel, { capture: true, passive: false }); window.addEventListener('keydown', key, true)
  const frame = () => { raf = requestAnimationFrame(frame); drawFrame() }
  const nav = () => stop(); host.addEventListener('sp2-nav', nav)
  back.addEventListener('click', () => stop())
  const stop = () => {
    if (!live) return
    live = null; cancelAnimationFrame(raf); host.classList.remove('sp2-fly'); hud.remove(); ring.remove(); sunL.remove(); conNames.remove(); mat.dispose(); lineMat.dispose(); renderer.setClearColor(clear0, alpha0)
    host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', move, true); host.removeEventListener('pointerup', up, true); host.removeEventListener('pointercancel', up, true); host.removeEventListener('wheel', wheel, true); window.removeEventListener('keydown', key, true); host.removeEventListener('sp2-nav', nav)
    ctx.request()
  }
  live = { stop }
  if (import.meta.env.DEV) (window as unknown as { __fly: unknown }).__fly = { dist, P, fov: () => fov, look: () => ({ f: fwd.toArray(), u: upv.toArray(), fov }), sunPx: () => sunPx, setLook(y: number, p: number) { yaw = y; pitch = p }, fig: { estimated: fg.estimated, total: fg.total, aim: (name: string) => { const f = fg.figs.find((q) => q.n === name); if (!f) return false; let sx = 0, sy = 0, sz = 0; for (const id of f.ids) { const q = eq3(s.cat.dirJ2000[3 * id], s.cat.dirJ2000[3 * id + 1], s.cat.dirJ2000[3 * id + 2]), x = q[0] * s.d.ly[id] - P[0], y = q[1] * s.d.ly[id] - P[1], z = q[2] * s.d.ly[id] - P[2], l = Math.hypot(x, y, z) || 1; sx += x / l; sy += y / l; sz += z / l } const l = Math.hypot(sx, sy, sz); yaw = Math.atan2(-sx, -sz); pitch = Math.asin(sy / l); fov = 40; return true }, stats: () => { const rows: { n: string; med: number; max: number }[] = [], at = (id: number) => { const q = eq3(s.cat.dirJ2000[3 * id], s.cat.dirJ2000[3 * id + 1], s.cat.dirJ2000[3 * id + 2]); return [q[0] * s.d.ly[id], q[1] * s.d.ly[id], q[2] * s.d.ly[id]] }; const ang = (a: number[], b: number[]) => Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))))) * 180 / Math.PI; for (const f of fg.figs) { const ids = f.ids.filter((x) => x !== i); if (ids.length < 3) continue; const E = ids.map(at), V = E.map((e) => [e[0] - P[0], e[1] - P[1], e[2] - P[2]]), dd: number[] = []; for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) dd.push(Math.abs(ang(E[a], E[b]) - ang(V[a], V[b]))); dd.sort((x, y) => x - y); rows.push({ n: f.n, med: dd[dd.length >> 1], max: dd[dd.length - 1] }) } return rows } }, bench: (n: number) => { cancelAnimationFrame(raf); const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let k = 0; k < n; k++) { t0 = performance.now() - FLIGHT_MS * (k % 50) / 50; drawFrame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) } const ms = (performance.now() - t) / n; raf = requestAnimationFrame(frame); return ms }, stats: () => { const mm = mat.uniforms.limitMag.value as number, c = s.cat; let drawn = 0; for (let k = 0; k < c.count; k++) { const q = eq3(c.dirJ2000[3 * k], c.dirJ2000[3 * k + 1], c.dirJ2000[3 * k + 2]), x = q[0] * s.d.ly[k] - P[0], y = q[1] * s.d.ly[k] - P[1], z = q[2] * s.d.ly[k] - P[2], dp = Math.hypot(x, y, z); if (k === i || dp < MIN_LY) continue; if (c.mag[k] + 5 * (Math.log10(dp) - Math.log10(s.d.ly[k])) < mm) { const v = new THREE.Vector3(x, y, z).applyQuaternion(quat.clone().invert()); if (v.z < 0 && Math.abs(v.x / -v.z) < Math.tan(cam.fov * D2R / 2) * cam.aspect && Math.abs(v.y / -v.z) < Math.tan(cam.fov * D2R / 2)) drawn++ } } return { limit: mm, drawn } }, stop }
  frame()
}
export const leave = () => live?.stop()
