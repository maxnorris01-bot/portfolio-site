// SatPOV v2 L1 harness (docs/satpov-v2-l1-rules.md N7). Served only by `vite dev` from scripts/satpov-v2-gate/nav.mjs; never built.
// Mounts the shipped mountSolarView with an injected flight clock (window.__T, ms). ?nav=select keeps the old drop-down (the reference).
// window.M is the mount; window.NH.fly() steps the flight to its end; window.NH.state() reads the camera pose, focus and credit.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), topNav = q.get('nav') !== 'select'
window.__T = 0
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const M = mountSolarView(document.getElementById('host'), r, clockFrom(location.search), 1, { now: () => window.__T, topNav })
window.M = M
window.NH = {
  topNav,
  fly() { let n = 0; while (M.flying && n++ < 2000) { window.__T += 1000 / 60; M.draw() } M.draw(); return n },
  state() {
    const c = document.querySelector('.sp2-credit')
    return { pose: JSON.stringify(M.pose()), focus: JSON.stringify(M.focus), flying: M.flying, credit: c.hidden ? null : c.textContent, earthShown: !!M.earth?.shown, handoffs: M.handoffs.length }
  },
}
window.NH.ready = true
