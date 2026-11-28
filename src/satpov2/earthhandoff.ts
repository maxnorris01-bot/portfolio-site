// SatPOV v2 PR 4: the Earth hand-off to the existing, unmodified GlobeEngine (Globe mode). The engine is mounted once per page visit, the
// first time Earth is chosen, in its own box over the v2 canvas; it stays hidden and paused until the hand-off. At the hand-off it is given
// v2's camera (through the fixed axes rotation), resumed, and shown inside its first render (so no frame shows neither canvas); its catalog
// dots ramp in through setColors. On the way back its camera is read, it is paused again and hidden, and v2 continues from that pose.
// The engine is imported lazily (its code stays out of the main bundle). Round 2: the return pose and texture readiness come from the
// engine's read-only getters (getCameraPose, texturesLoaded); no private field is read. On leaving, releaseContext() follows dispose().
import type { GlobeEngine } from '../globe/engine'
import type { CatalogObject } from '../globe/types'
import { axesAt } from './earthaxes'
import type { Vec3 } from './world'

export const HANDOFF_IN = 25
export const HANDOFF_OUT = 27
// Round 2: 10 frames, eased (alpha = (k/10)^1.6): the dots' brightness grows faster than alpha at first (round 1's linear 8-frame ramp
// put 22% of the final amount in its first frame). The same ramp runs out before a hand-back, so the dots never vanish in one frame.
const RAMP_FRAMES = 10
const rampAlpha = (k: number) => Math.pow(Math.max(0, Math.min(1, k / RAMP_FRAMES)), 1.6)

export type EarthHandoff = ReturnType<typeof createEarthHandoff>

export function createEarthHandoff(host: HTMLElement, time: Date, hooks: { onShown: (shown: boolean) => void; onZoomOut: () => void; onPickName: (name: string | null) => void }) {
  const axes = axesAt(time)
  const box = document.createElement('div')
  box.className = 'sp2-engine'
  box.style.visibility = 'hidden'
  host.insertBefore(box, host.firstChild?.nextSibling ?? null)
  let engine: GlobeEngine | null = null
  let objects: CatalogObject[] = []
  let catalogSet = false, framesSinceMount = 0, shown = false, paused = false, ramp = -1, disposed = false, mounting: Promise<void> | null = null
  let onFirstFrame: (() => void) | null = null
  // A requested hand-back: the dots ramp out first; the swap follows the first frame drawn with them at alpha 0.
  let outReq: { clear: boolean; done: (r: { rel: Vec3; up: Vec3 } | null) => void; n: number } | null = null
  const log: { kind: string; at: number }[] = []

  const texturesReady = () => !!engine && engine.texturesLoaded()
  const setAlpha = (a: number) => { if (engine && objects.length) { const c = new Float32Array(objects.length * 4); for (let i = 0; i < objects.length; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = a } engine.setColors(c) } }

  const onTick = () => {
    if (!engine) return
    framesSinceMount++
    if (onFirstFrame) { const f = onFirstFrame; onFirstFrame = null; f() }
    if (outReq) {
      outReq.n--
      setAlpha(rampAlpha(outReq.n - 1))
      if (outReq.n <= 0) { const r = outReq; queueMicrotask(() => { outReq = null; r.done(handOutNow(r.clear)) }) }
    } else if (ramp >= 0 && ramp < RAMP_FRAMES) { ramp++; setAlpha(rampAlpha(ramp)) }
    // Not yet handed in: once ready, stop drawing (outside this callback: the frame re-arms itself after onTick).
    if (!shown && !paused && ready()) queueMicrotask(() => { if (!shown && engine) { engine.pause(); paused = true } })
    if (shown && !outReq && engine.debugState().cameraFromCentre >= HANDOFF_OUT) queueMicrotask(() => { if (shown && !outReq) hooks.onZoomOut() })
  }
  const ready = () => !!engine && catalogSet && framesSinceMount > 1 && texturesReady()

  return {
    box,
    log,
    get engine() { return engine },
    get shown() { return shown },
    get objects() { return objects },
    /** Mount the engine (once) and load the catalog; resolves when mounted (not necessarily ready). */
    ensure(load: () => Promise<{ objects: CatalogObject[] }>) {
      if (mounting) return mounting
      mounting = import('../globe/engine').then(({ GlobeEngine: Engine }) => {
        if (disposed) return
        engine = new Engine(box, '/textures/earth-day-2k.jpg', { onTick, onPick: (i) => hooks.onPickName(i === null ? null : objects[i]?.name ?? null) }, '/textures/earth-night-2k.jpg')
        engine.setClock({ kind: 'frozen', speed: 1, atMs: time.getTime() }, true)
        log.push({ kind: 'mounted', at: performance.now() })
        load().then((file) => {
          if (disposed || !engine) return
          objects = file.objects
          engine.setCatalog(objects)
          setAlpha(0)
          catalogSet = true
          log.push({ kind: 'catalog', at: performance.now() })
          if (paused) { paused = false; engine.resume() } // draw once more so ready() can see a frame with the catalog
        }, () => log.push({ kind: 'catalog-failed', at: performance.now() }))
      })
      return mounting
    },
    ready,
    /** Hand in at v2's pose: camera relative to Earth's centre in Earth radii (v2 axes), and up (v2 axes). */
    handIn(rel: Vec3, up: Vec3) {
      if (!engine || shown) return
      setAlpha(0)
      ramp = 0
      engine.setCameraPose(axes.v2ToEngine(rel), axes.v2ToEngine(up), [0, 0, 0])
      onFirstFrame = () => { box.style.visibility = 'visible'; shown = true; hooks.onShown(true); log.push({ kind: 'in', at: performance.now() }) }
      paused = false
      engine.resume()
    },
    /** While shown and v2 still flies (the rest of a flight): the engine follows v2's pose. */
    follow(rel: Vec3, up: Vec3) { if (engine && shown) engine.setCameraPose(axes.v2ToEngine(rel), axes.v2ToEngine(up), [0, 0, 0]) },
    /** Hand back after the dots ramp out (about 11 engine frames); `done` gets the engine's pose. Back clears the selected satellite. */
    requestOut(clear: boolean, done: (r: { rel: Vec3; up: Vec3 } | null) => void) {
      if (!engine || !shown) return done(null)
      if (outReq) return
      outReq = { clear, done, n: Math.max(1, ramp >= 0 ? ramp : RAMP_FRAMES) + 1 }
      ramp = -1
    },
    get leaving() { return !!outReq },
    /** Hand back at once (the camera relative to Earth in radii and up, in v2 axes). */
    handOut: (clear: boolean) => handOutNow(clear),
    dispose() {
      disposed = true
      engine?.dispose()
      engine?.releaseContext()
      engine = null
      box.remove()
    },
  }
  function handOutNow(clear: boolean): { rel: Vec3; up: Vec3 } | null {
      if (!engine || !shown) return null
      const c = engine.getCameraPose()
      const rel = axes.engineToV2(c.position), up = axes.engineToV2(c.up)
      if (clear) engine.clearSelection(false)
      hooks.onPickName(null)
      engine.pause()
      paused = true
      ramp = -1
      box.style.visibility = 'hidden'
      shown = false
      hooks.onShown(false)
      log.push({ kind: clear ? 'out-back' : 'out', at: performance.now() })
      return { rel, up }
  }
}
