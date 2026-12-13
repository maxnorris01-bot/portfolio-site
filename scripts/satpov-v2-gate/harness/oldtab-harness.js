// A2 gate (E8): the old tab's engine, with no v2 around it, rendered in Globe, Sky and Satellite mode at a fixed time and pose, for a before/after pixel comparison. Served from the build under
// test and from a copy of main's src (git archive). ?look=1 switches the v2 look options on (only meaningful on the branch: the control).
import { GlobeEngine } from '/src/globe/engine.ts'
import { loadObjects } from '/src/globe/data.ts'
const q = new URLSearchParams(location.search), mode = q.get('mode') || 'globe', look = q.get('look') === '1', T = Date.parse('2026-01-01T00:00:00Z')
const box = document.getElementById('box'), raf = () => new Promise((r) => requestAnimationFrame(r))
const e = new GlobeEngine(box, '/textures/earth-day-2k.jpg', {}, '/textures/earth-night-2k.jpg')
window.E = e
e.setClock({ kind: 'frozen', speed: 1, atMs: T }, true)
const { objects } = await loadObjects('current')
e.setCatalog(objects)
if (look) e.setLook({ softDots: true, hideBelowKm: 2000, opacity: 0.8 })
if (mode === 'globe') e.setCameraPose([0, 1.6, 5.6], [0, 1, 0], [0, 0, 0])
if (mode === 'sky') { e.setObserver({ latDeg: 40, lonDeg: -100 }); e.setViewMode('sky') }
if (mode === 'pov') { e.enterPov(3) }
const t0 = performance.now()
for (let i = 0; i < 240; i++) await raf()
while (!(e.earthUniforms.dayMap.value?.image?.complete && e.nightTextureReady) && performance.now() - t0 < 20000) await raf()
for (let i = 0; i < 60; i++) await raf()
window.READY = true
