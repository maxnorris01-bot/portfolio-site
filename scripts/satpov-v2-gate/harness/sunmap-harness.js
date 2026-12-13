// SatPOV v2 A6 (R3) harness (not shipped; served by `vite dev` from scripts/satpov-v2-gate/sunmap.mjs). Mounts the shipped mountSolarView at ?t= and puts the camera on the Sun's sphere
// from a direction given in the page (window.SM.view(dir, ...)), plain (no overlays: only the canvas is read). All analysis of rendered pixels happens here.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom, SUN_RADIUS_AU } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), host = document.getElementById('host'), dpr = +(q.get('dpr') ?? 1), W = +(q.get('w') ?? 1280), H = +(q.get('h') ?? 720)
host.style.width = `${W}px`; host.style.height = `${H}px`
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
const M = mountSolarView(host, renderer, clockFrom(location.search), dpr, { now: () => 0 })
window.M = M
const raf = () => new Promise((r) => requestAnimationFrame(r))
const FOV = 20, SUN_R = SUN_RADIUS_AU
const earth = () => M.view.world.planets.find((p) => p.name === 'Earth').pos
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

window.SM = {
  earthDir: () => unit(earth()),
  /** The camera on the world direction `dir` from the Sun, looking at it, the disc filling `frac` of the view height (the pose the gate then reads back); returns the camera basis. */
  async view(dir, up = [0, 1, 0], frac = 0.9, fov = FOV) {
    const d = unit(dir), th = Math.atan(frac * Math.tan((fov * Math.PI) / 360)), dist = SUN_R / Math.sin(th)
    M.view.setFov(fov)
    const pos = d.map((x) => x * dist), pose = { pos, target: [0, 0, 0], up }
    M.view.render(pose) // a disc this large asks for the Sun's map; wait for it (the page's own redraws may draw the whole system in between, so the final frame is drawn and read in ONE task)
    const t0 = performance.now(); while (!M.view.sunPhoto && performance.now() - t0 < 20000) { await raf(); M.view.render(pose) }
    await raf(); await raf()
    M.view.setFov(fov); M.view.render(pose)
    const c = renderer.domElement, g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0)
    const dd = x.getImageData(0, 0, g.width, g.height).data, out = new Float32Array(g.width * g.height); for (let i = 0; i < out.length; i++) out[i] = dd[i * 4] / 255
    window.__last = { w: g.width, h: g.height, px: out }; window.__lastPng = g.toDataURL('image/png')
    const f = unit(pos.map((x) => -x)), r = unit(cross(f, up)), u = cross(r, f)
    return { pos, f, r, u, dist, fov, focalPx: (H / 2) / Math.tan((fov * Math.PI) / 360), loaded: !!M.view.sunPhoto }
  },
  credit: () => M.view.sunPhoto,
  grab: () => window.__last,
  png: () => window.__lastPng,
  /** A pixel of the last `view()` camera to a world direction on the Sun's sphere (null off the disc). */
  unproject(cam, x, y) {
    const sx = (x - W * dpr / 2) / (cam.focalPx * dpr), sy = -(y - H * dpr / 2) / (cam.focalPx * dpr)
    const ray = unit([0, 1, 2].map((i) => cam.f[i] + sx * cam.r[i] + sy * cam.u[i])), o = cam.pos
    const b = dot(o, ray), c = dot(o, o) - SUN_R * SUN_R, disc = b * b - c; if (disc < 0) return null
    const t = -b - Math.sqrt(disc), p = [0, 1, 2].map((i) => o[i] + ray[i] * t); return unit(p)
  },
  /** Where a world direction on the near side lands on screen for `cam` (device px). */
  project(cam, dir) {
    const p = dir.map((x) => x * SUN_R), v = [0, 1, 2].map((i) => p[i] - cam.pos[i]), z = dot(v, cam.f); if (z <= 0) return null
    return { x: W * dpr / 2 + (dot(v, cam.r) / z) * cam.focalPx * dpr, y: H * dpr / 2 - (dot(v, cam.u) / z) * cam.focalPx * dpr, visible: dot(dir, cam.pos.map((x) => x / cam.dist)) > SUN_R / cam.dist }
  },
}
