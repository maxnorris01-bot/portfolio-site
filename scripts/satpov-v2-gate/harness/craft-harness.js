// SatPOV v2 PR 6 Stage B harness (not shipped; served only by `vite dev` from scripts/satpov-v2-gate/craft.mjs). Mounts the shipped mountSolarView (top navigation on, the
// Earth engine off) at ?w x ?h CSS px and pixel ratio ?dpr (default 2) with an injected flight clock (window.__T, ms). window.M is the mount; window.CH steps flights, zooms by
// real wheel events to the limits and composes the page's two canvases (the view and the craft overlay) into pixels, with or without the overlay and the other layers.
import * as THREE from 'three'
import { mountSolarView } from '/src/satpov2/mount.ts'
import { clockFrom } from '/src/satpov2/world.ts'
import '/src/satpov2/SatpovV2Page.css'

const q = new URLSearchParams(location.search), dpr = +(q.get('dpr') ?? 2), host = document.getElementById('host')
host.style.width = `${q.get('w') ?? 1280}px`; host.style.height = `${q.get('h') ?? 720}px`
window.__T = 0
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
const M = mountSolarView(host, r, clockFrom(location.search), dpr, { now: () => window.__T, topNav: true, earthHandoff: false, textures: q.get('tex') === '1' })
window.M = M
window.THREE = THREE // for the sky comparison script (skycompare.mjs)
const cv = r.domElement
const overlayData = () => { const o = host.querySelector('.sp2-craft'); return o ? o.getContext('2d').getImageData(0, 0, o.width, o.height) : null }
const grab = (overlay) => {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height
  const g = c.getContext('2d'); g.drawImage(cv, 0, 0)
  const o = host.querySelector('.sp2-craft')
  if (overlay && o) g.drawImage(o, 0, 0)
  return g.getImageData(0, 0, c.width, c.height)
}
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2])
window.CH = {
  dpr,
  fly() { let n = 0; while (M.flying && n++ < 2000) { window.__T += 1000 / 60; M.draw() } if (n > 1) for (let i = 0; i < 30; i++) { window.__T += 1000 / 60; M.draw() } /* A13: the distance spheres fade out over 0.4 s after a long-haul flight; the injected clock only moves when the gate moves it */ M.draw(); const gl = M.view.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) /* A13: a flight is hundreds of frames drawn in one JS loop; wait for the GPU to finish them, or the page's rAF (and a click's stability check) stalls behind the backlog */; return n },
  /** One frame of a flight (the injected clock moves by `ms`). */
  step(ms) { window.__T += ms; M.draw() },
  wheel(dy, n = 1) { for (let i = 0; i < n; i++) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true })); M.draw() } },
  /** The bounding box (device px; opaque diamond pixels only, alpha above 230: an orbit line is at most 0.9 and fainter for other craft) and count of the overlay's opaque pixels within `r` device px of (x, y). */
  bbox(x, y, r) {
    const o = overlayData(), cx = Math.round(x), cy = Math.round(y); let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, n = 0
    for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) if (i >= 0 && j >= 0 && i < o.width && j < o.height && o.data[(j * o.width + i) * 4 + 3] > 230) { n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j) }
    return { x0, x1, y0, y1, n }
  },
  /** Opaque overlay pixels inside a CSS-px box. */
  count(x0, y0, x1, y1) { const o = overlayData(), S = dpr; let n = 0; for (let j = Math.round(y0 * S); j < Math.round(y1 * S); j++) for (let i = Math.round(x0 * S); i < Math.round(x1 * S); i++) if (o.data[(j * o.width + i) * 4 + 3] > 128) n++; return n },
  /** Yellow (#ffd24a, the selection ring) overlay pixels. */
  yellow() { const o = overlayData(); if (!o) return 0; let n = 0; for (let i = 0; i < o.data.length; i += 4) if (o.data[i + 3] > 128 && o.data[i] > 200 && o.data[i + 1] > 170 && o.data[i + 2] < 120) n++; return n },
  /** Each single drawn craft's core luminance (composed view and overlay) against the MEAN luminance of the sky-only render over its box expanded by 6 css px (L2's measure). */
  contrast() {
    const V = M.view, S = dpr, saved = { ...V.layers }, singles = window.__craft.drawn.filter((x) => x.m.length === 1)
    V.setLayers({ grid: false, orbits: false, markers: false, sun: false, bodies: false }); M.draw(); const sky = grab(false)
    V.setLayers({ grid: saved.grid, orbits: saved.orbits, markers: saved.markers, sun: saved.sun, bodies: saved.bodies }); M.draw(); const full = grab(true)
    return singles.map((d) => {
      const cx = Math.round(d.x * S), cy = Math.round(d.y * S), E = Math.round(6 * S), half = Math.round(8.5 * S); let s = 0, n = 0
      for (let y = cy - half - E; y <= cy + half + E; y++) for (let x = cx - half - E; x <= cx + half + E; x++) if (x >= 0 && y >= 0 && x < sky.width && y < sky.height) { s += lum(sky.data, (y * sky.width + x) * 4); n++ }
      let core = 0; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) core += lum(full.data, (y * full.width + x) * 4) / 9
      return { slug: d.m[0].e.slug, ratio: (core + 0.05) / (s / n + 0.05), core, sky: s / n }
    })
  },
  /** V7b rendered contrast control: a bright patch (luminance about 0.9) painted BEHIND the first single diamond, in both the sky-only and the composed render; its core ratio is measured as contrast() does. */
  contrastPatch() {
    const d = window.__craft.drawn.find((x) => x.m.length === 1), S = dpr, saved = { ...M.view.layers }
    M.view.setLayers({ orbits: false, markers: false, sun: false, bodies: false }); M.draw()
    const mk = (overlay) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); g.fillStyle = 'rgb(243,243,243)'; g.fillRect((d.x - 24) * S, (d.y - 24) * S, 48 * S, 48 * S); if (overlay) g.drawImage(host.querySelector('.sp2-craft'), 0, 0); return g.getImageData(0, 0, c.width, c.height) }
    const sky = mk(false), full = mk(true)
    M.view.setLayers({ orbits: saved.orbits, markers: saved.markers, sun: saved.sun, bodies: saved.bodies }); M.draw()
    const cx = Math.round(d.x * S), cy = Math.round(d.y * S), E = Math.round(6 * S), half = Math.round(8.5 * S); let s = 0, n = 0
    for (let y = cy - half - E; y <= cy + half + E; y++) for (let x = cx - half - E; x <= cx + half + E; x++) if (x >= 0 && y >= 0 && x < sky.width && y < sky.height) { s += lum(sky.data, (y * sky.width + x) * 4); n++ }
    let core = 0; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) core += lum(full.data, (y * full.width + x) * 4) / 9
    return { slug: d.m[0].e.slug, ratio: (core + 0.05) / (s / n + 0.05), core, sky: s / n }
  },
  /** B5 (L3): each craft label's text luminance (the brightest pixel of the composed view inside its box) against the MEAN luminance of the sky-only render over the box expanded by 6 css px (the stars gate's rule). `patch`: a luminance 0.9 patch painted behind the label (the control). */
  labelContrast(patch = false) {
    const V = M.view, S = dpr, saved = { ...V.layers }, rects = window.__craft.labelRects.slice()
    V.setLayers({ grid: false, orbits: false, markers: false, sun: false, bodies: false }); M.draw()
    const paint = (overlay) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); if (patch) { g.fillStyle = 'rgb(243,243,243)'; for (const q of rects) g.fillRect((q.rect[0] - 8) * S, (q.rect[1] - 8) * S, (q.rect[2] - q.rect[0] + 16) * S, (q.rect[3] - q.rect[1] + 16) * S) } if (overlay) g.drawImage(host.querySelector('.sp2-craft'), 0, 0); return g.getImageData(0, 0, c.width, c.height) }
    const sky = paint(false), ov = overlayData()
    V.setLayers({ grid: saved.grid, orbits: saved.orbits, markers: saved.markers, sun: saved.sun, bodies: saved.bodies }); M.draw()
    return rects.map(({ slug, rect }) => {
      const E = 6; let s = 0, n = 0, t = 0
      for (let y = Math.round((rect[1] - E) * S); y < Math.round((rect[3] + E) * S); y++) for (let x = Math.round((rect[0] - E) * S); x < Math.round((rect[2] + E) * S); x++) if (x >= 0 && y >= 0 && x < sky.width && y < sky.height) { s += lum(sky.data, (y * sky.width + x) * 4); n++ }
      for (let y = Math.round(rect[1] * S); y < Math.round(rect[3] * S); y++) for (let x = Math.round(rect[0] * S); x < Math.round(rect[2] * S); x++) { const i = (y * ov.width + x) * 4; if (ov.data[i + 3] > 200) t = Math.max(t, lum(ov.data, i)) } /* the label's own pixels (the overlay's opaque ones), not a star behind it */
      return { slug, ratio: (t + 0.05) / (s / n + 0.05), text: t, sky: s / n }
    })
  },
  /** Overlay pixels with any alpha (orbit lines included). */
  alphaCount() { const o = overlayData(); if (!o) return 0; let n = 0; for (let i = 3; i < o.data.length; i += 4) if (o.data[i] > 10) n++; return n },
  ready: true,
}
