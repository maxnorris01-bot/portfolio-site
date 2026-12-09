// SatPOV v2 PR 5e harness (docs/satpov-v2-pr5e-rules.md). Served only by `vite dev` from scripts/satpov-v2-gate/drag.mjs; never built.
// Mounts the shipped mountSolarView (or, with ?code=main, the control copy of main's mount.ts) in a 1280x720 box with a controlled flight
// clock (window.__T). Input comes from the gate as real browser input (Playwright mouse, CDP touch); this page only reports state and
// marker positions.
import * as THREE from 'three'
import { clockFrom, computeFocusWorld } from '/src/satpov2/world.ts'
import { poseOf, project, landingDistance } from '/src/satpov2/camera.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), code = q.get('code') === 'main' ? 'main' : 'branch'
const { mountSolarView } = code === 'main' ? await import('./mount-main.ts') : await import('/src/satpov2/mount.ts')
const time = clockFrom(location.search), world = computeFocusWorld(time)
window.__T = 0
const host = document.getElementById('host')
const renderer = new THREE.WebGLRenderer({ antialias: false })
const M = mountSolarView(host, renderer, time, 1, { now: () => window.__T, textures: false, earthHandoff: false })
const canvas = renderer.domElement
const snap = () => ({ flying: M.flying, focus: M.focus ? { ...M.focus } : null, state: { ...M.state }, size: M.size })
/** A body's marker on screen (page coordinates), through the same projection the mount's pick uses (the solar-view pose). */
function markerAt(name) {
  const p = world.planets.find((b) => b.name === name), r = canvas.getBoundingClientRect(), s = project(poseOf(M.state), p.pos, M.size.w, M.size.h)
  return s ? { x: r.left + s[0], y: r.top + s[1] } : null
}
/** D11 (amendment 2): draw one frame; the brightest luma within 4 px of the body's projected centre, the background luma, and that centre. */
function visibleAt(name) {
  M.draw(); const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, s = project(M.pose(), world.planets.find((b) => b.name === name).pos, M.size.w, M.size.h)
  if (!s) return null
  const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b)
  const L = (x, y) => { const o = ((H - 1 - Math.round(y)) * W + Math.round(x)) * 4; return 0.2126 * b[o] + 0.7152 * b[o + 1] + 0.0722 * b[o + 2] }
  let best = 0; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) best = Math.max(best, L(s[0] + dx, s[1] + dy))
  return { x: s[0], y: s[1], best, bg: L(20, 20), w: M.size.w, h: M.size.h }
}
window.DM = { code, snap, markerAt, visibleAt, reset: () => M.reset() /* B2 V4 amendment: no Reset view button; the System chip's reset */, pose: () => M.pose(), bodyAt: (n) => world.planets.find((b) => b.name === n).pos, back: () => document.querySelector('.sp2-back').click(), draw: () => M.draw(), focusAt: (n) => M.focusAt(n, landingDistance(M.size.w, M.size.h)), centre: () => { const r = canvas.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } } }
