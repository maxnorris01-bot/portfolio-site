// A14a (S5): the DISABLED BACK-UP of A13's wireframe distance spheres (loaded only for ?shells=wire; on the PR 10 cleanup list). With the S1 visibility rule: travel phase of outbound flights only.
// A13 (T5): distance spheres. Concentric spheres centred on the Sun at 40, 80, 160 and 320 AU, real 3D objects drawn in their own pass over the solar view (camera-relative, like everything else). They only come into play
// outside the planetary system: during a long-haul flight (an end more than 20 AU from the Sun) and only while the camera is more than 30 AU out (faded in from 30 to 40 AU). Seen from inside, the next sphere ahead
// surrounds the camera whichever way it travels, so its graticule is on screen without turning the camera, and its lines spread as the camera nears it. The sphere being approached has a faint gradient tint that grows with the log-distance
// progress between neighbouring spheres. Lazy: part of the craft chunk.
import * as THREE from 'three'
import type { Pose } from './camera'
import type { SolarView } from './view'
import type { Vec3 } from './world'

/** S1 (a copy of shells.ts's rule, so this chunk stands alone): the travel of an outbound flight to somewhere beyond 30 AU. */
const shellRun = (fl: { from: Vec3; to: Vec3; p: number; hold: number; calm: boolean } | null) => !!fl && !fl.calm && fl.p > 0 && fl.hold < 0 && len(fl.to) > 30 && len(fl.to) > len(fl.from)
const SHELL_AU = [40, 80, 160, 320] as const
const SHELL_STYLE = { line: 0.35, crossed: 0.2, fill: 0.1, fade: 0.4, flash: 0.25, flashMs: 300, from: 30, full: 40, fg: '#e8eefc', bg: 'rgba(5,7,13,0.85)', rgb: [170, 200, 255] as const }
type Rect = [number, number, number, number]
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
const hit = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** A graticule on the unit sphere: a circle of latitude every 15 degrees (not the poles) and a meridian every 15 degrees. */
function graticule() {
  const v: number[] = [], P = (la: number, lo: number): [number, number, number] => [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)]
  const seg = (a: number[], b: number[]) => v.push(...a, ...b)
  for (let la = -75; la <= 75; la += 15) for (let i = 0; i < 64; i++) seg(P((la * Math.PI) / 180, (i / 64) * 2 * Math.PI), P((la * Math.PI) / 180, ((i + 1) / 64) * 2 * Math.PI))
  for (let lo = 0; lo < 360; lo += 15) for (let i = 0; i < 48; i++) seg(P(-Math.PI / 2 + (i / 48) * Math.PI, (lo * Math.PI) / 180), P(-Math.PI / 2 + ((i + 1) / 48) * Math.PI, (lo * Math.PI) / 180))
  return new Float32Array(v)
}

export function createShells(api: { host: HTMLElement; view: SolarView; now: () => number; request: () => void }) {
  const { host, view } = api
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.02, 1500)
  const grat = graticule(), gg = new THREE.BufferGeometry()
  gg.setAttribute('position', new THREE.BufferAttribute(grat, 3))
  const fillGeo = new THREE.SphereGeometry(1, 48, 24)
  const col = new THREE.Color(`rgb(${SHELL_STYLE.rgb.join(',')})`)
  const fillMat = () => new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 0 }, uColor: { value: new THREE.Vector3(col.r, col.g, col.b) } },
    transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // the interior tint: faint straight ahead, stronger toward the rim of the sphere as seen from the camera (a gradient, not a flat wash)
    fragmentShader: 'uniform float uAlpha; uniform vec3 uColor; varying vec3 vN; void main(){ float rim = 1.0 - abs(normalize(vN).z); gl_FragColor = vec4(uColor, uAlpha * (0.25 + 0.75 * rim)); }',
  })
  const shells = SHELL_AU.map((R) => {
    const lm = new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0, depthTest: false, depthWrite: false })
    const lines = new THREE.LineSegments(gg, lm), fm = fillMat(), fill = new THREE.Mesh(fillGeo, fm)
    lines.scale.setScalar(R); fill.scale.setScalar(R); lines.frustumCulled = fill.frustumCulled = false
    scene.add(fill, lines)
    return { R, lm, fm, lines, fill, flash: -1e9, side: 0, lv: SHELL_STYLE.line }
  })
  const label = document.createElement('div')
  label.className = 'sp2-shell-label'; label.dataset.shellsWire = '1'; label.hidden = true; label.setAttribute('aria-hidden', 'true')
  host.append(label)

  // per-flight state: the ratcheted distance (it only moves the way the flight goes, so the progress cannot jitter), the visibility ramp
  let key = '', dm = 0, out = true, a = 0, tPrev = -1 // a: 0 to 1 over 0.4 s as a long-haul flight starts and ends; the distance from the Sun then sets how much of it shows (30 to 40 AU)
  const info = { lines: [0, 0, 0, 0] as number[], flash: [0, 0, 0, 0] as number[], on: false, alpha: 0, fill: 0, line: 0, approached: null as number | null, p: 0, out: true, dist: 0, onScreen: 0, flashing: 0, label: null as Rect | null, text: '' }

  function render(pose: Pose, w: number, h: number, fl: { from: Vec3; to: Vec3; label: string; p: number; hold: number; calm: boolean; fromR: number; toR: number } | null, avoid: () => Rect[]) {
    const t = api.now(), tick = tPrev < 0 || t > tPrev, dt = tPrev < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, (t - tPrev) / 1000)); tPrev = t
    const dc = len(pose.pos), longHaul = shellRun(fl)
    const fk = fl ? fl.label + '|' + fl.fromR + '|' + fl.toR : ''
    if (fk !== key) { key = fk; if (fl) { dm = dc; out = fl.toR >= fl.fromR; for (const s of shells) s.side = Math.sign(dc - s.R) } }
    a += Math.max(-dt / SHELL_STYLE.fade, Math.min(dt / SHELL_STYLE.fade, (longHaul ? 1 : 0) - a))
    if (tick && a !== (longHaul ? 1 : 0)) api.request() // the fade in or out takes a few frames: a flight that has ended must still be drawn until the spheres are gone
    const eff = a * smooth((dc - SHELL_STYLE.from) / (SHELL_STYLE.full - SHELL_STYLE.from)) // faded in between 30 and 40 AU, out inside 30
    info.on = eff > 0.002; info.alpha = eff; info.dist = dc; info.out = out
    for (const s of shells) s.lines.visible = s.fill.visible = false
    label.hidden = true; info.approached = null; info.fill = 0; info.line = 0; info.onScreen = 0; info.flashing = 0; info.label = null
    if (!info.on || !fl) { return }
    // the ratchet, the sphere being approached and its progress
    dm = out ? Math.max(dm, dc) : Math.min(dm, dc)
    const ahead = out ? SHELL_AU.find((R) => R > dm) : [...SHELL_AU].reverse().find((R) => R < dm)
    let p = 0
    if (ahead !== undefined) {
      const behind = out ? ([...SHELL_AU].reverse().find((R) => R <= dm) ?? SHELL_STYLE.from) : (SHELL_AU.find((R) => R >= dm) ?? ahead * 2)
      p = Math.min(1, Math.max(0, out ? Math.log(dm / behind) / Math.log(ahead / behind) : Math.log(behind / dm) / Math.log(behind / ahead)))
    }
    info.approached = ahead ?? null; info.p = p
    const cam = pose.pos, f = (() => { const d: Vec3 = [pose.target[0] - cam[0], pose.target[1] - cam[1], pose.target[2] - cam[2]], l = len(d); return [d[0] / l, d[1] / l, d[2] / l] as Vec3 })()
    camera.fov = view.fov; camera.aspect = w / h; camera.updateProjectionMatrix()
    camera.position.set(0, 0, 0); camera.up.set(...(pose.up ?? [0, 1, 0])); camera.lookAt(f[0], f[1], f[2]); camera.updateMatrixWorld()
    shells.forEach((s, i) => {
      const side = Math.sign(dc - s.R)
      if (side !== s.side) { if (s.side !== 0 && !fl.calm) s.flash = t; s.side = side } // the camera crossed this sphere: one soft brightening
      const fx = Math.min(1, Math.max(0, (t - s.flash) / SHELL_STYLE.flashMs)), bump = fx < 1 ? Math.sin(Math.PI * fx) : 0
      const crossed = out ? s.R <= dm : s.R >= dm
      s.lv += ((crossed ? SHELL_STYLE.crossed : SHELL_STYLE.line) - s.lv) * (1 - Math.exp(-dt / 0.3)) // a sphere just crossed settles to its outline-only look over about a second, not in one frame
      const lineA = eff * s.lv * (1 + SHELL_STYLE.flash * bump)
      info.lines[i] = lineA; info.flash[i] = bump
      s.lm.opacity = lineA; s.lines.visible = lineA > 0.002
      s.lines.position.set(-cam[0], -cam[1], -cam[2]); s.fill.position.copy(s.lines.position)
      const fillA = s.R === ahead ? SHELL_STYLE.fill * p * eff : 0
      s.fm.uniforms.uAlpha.value = fillA; s.fill.visible = fillA > 0.0005
      if (s.R === ahead) info.fill = fillA
      info.line = Math.max(info.line, lineA); if (bump > 0) info.flashing++
    })
    const r = view.renderer, ac = r.autoClear
    r.autoClear = false; r.render(scene, camera); r.autoClear = ac
    // the label of the approached sphere: upper centre, below the chip bar, moved clear of every box the page draws (the target's name, buttons, cards, the credit)
    if (ahead !== undefined) {
      const nav = host.querySelector<HTMLElement>('.sp2-nav'), top = nav ? nav.offsetTop + nav.offsetHeight : 0
      label.hidden = false; label.textContent = `${ahead} AU`; info.text = label.textContent
      const lw = label.offsetWidth || 48, lh = label.offsetHeight || 20, x0 = Math.round((w - lw) / 2)
      let best: Rect | null = null
      const bx = avoid()
      for (const dy of [8, 36, 64, 92, 120]) for (const dx of [0, -90, 90, -180, 180]) { const r2: Rect = [x0 + dx, top + dy, x0 + dx + lw, top + dy + lh]; if (!best && r2[0] >= 0 && r2[2] <= w && !bx.some((q) => hit(r2, q))) best = r2 }
      if (best) { label.style.transform = `translate(${best[0]}px, ${best[1]}px)`; info.label = best } else label.hidden = true
    }
    if (import.meta.env.DEV) { // the gate asks whether the graticule is on screen: how many vertices of the spheres in view project inside it
      const k = h / 2 / Math.tan((view.fov * Math.PI) / 360)
      const rgt: Vec3 = (() => { const c: Vec3 = [f[1] * (pose.up?.[2] ?? 0) - f[2] * (pose.up?.[1] ?? 1), f[2] * (pose.up?.[0] ?? 0) - f[0] * (pose.up?.[2] ?? 0), f[0] * (pose.up?.[1] ?? 1) - f[1] * (pose.up?.[0] ?? 0)], l = len(c); return [c[0] / l, c[1] / l, c[2] / l] })()
      const up: Vec3 = [rgt[1] * f[2] - rgt[2] * f[1], rgt[2] * f[0] - rgt[0] * f[2], rgt[0] * f[1] - rgt[1] * f[0]]
      let n = 0
      for (const s of shells) {
        if (!s.lines.visible) continue
        for (let i = 0; i < grat.length; i += 12) {
          const d: Vec3 = [grat[i] * s.R + 0 - cam[0], grat[i + 1] * s.R - cam[1], grat[i + 2] * s.R - cam[2]], z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]
          if (z <= 0.02) continue
          const px = w / 2 + ((d[0] * rgt[0] + d[1] * rgt[1] + d[2] * rgt[2]) / z) * k, py = h / 2 - ((d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / z) * k
          if (px >= 0 && px <= w && py >= 0 && py <= h) n++
        }
      }
      info.onScreen = n
    }
  }
  return { render, info, label, dispose() { label.remove(); gg.dispose(); fillGeo.dispose(); for (const s of shells) { s.lm.dispose(); s.fm.dispose() } } }
}
