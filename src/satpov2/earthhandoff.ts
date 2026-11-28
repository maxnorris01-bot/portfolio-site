// SatPOV v2 PR 4: the Earth hand-off to the existing, unmodified GlobeEngine (Globe mode). The engine is mounted once per page visit, the
// first time Earth is chosen, in its own box over the v2 canvas; it stays hidden and paused until the hand-off. At the hand-off it is given
// v2's camera (through the fixed axes rotation), resumed, and shown inside its first render (so no frame shows neither canvas); its catalog
// dots ramp in through setColors. On the way back its camera is read, it is paused again and hidden, and v2 continues from that pose.
// The engine is imported lazily (its code stays out of the main bundle). Two private fields are READ (no writes) by cast: the camera (for
// the return pose) and the texture-ready state; the engine has no public getter for them and its diff is limited to setCameraPose,
// pause and resume.
import type { GlobeEngine } from '../globe/engine'
import type { CatalogObject } from '../globe/types'
import { axesAt } from './earthaxes'
import type { Vec3 } from './world'

export const HANDOFF_IN = 25
export const HANDOFF_OUT = 27
const RAMP_FRAMES = 8

type EngineInternals = {
  camera: { position: { x: number; y: number; z: number }; up: { x: number; y: number; z: number }; fov: number }
  earthUniforms: { dayMap: { value: { image?: { complete?: boolean } } | null } }
  nightTextureReady?: boolean
}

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
  const log: { kind: string; at: number }[] = []

  const internals = () => engine as unknown as EngineInternals
  const texturesReady = () => !!internals().earthUniforms.dayMap.value?.image?.complete && !!internals().nightTextureReady
  const setAlpha = (a: number) => { if (engine && objects.length) { const c = new Float32Array(objects.length * 4); for (let i = 0; i < objects.length; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = a } engine.setColors(c) } }

  const onTick = () => {
    if (!engine) return
    framesSinceMount++
    if (onFirstFrame) { const f = onFirstFrame; onFirstFrame = null; f() }
    if (ramp >= 0 && ramp < RAMP_FRAMES) { ramp++; setAlpha(ramp / RAMP_FRAMES) }
    // Not yet handed in: once ready, stop drawing (outside this callback: the frame re-arms itself after onTick).
    if (!shown && !paused && ready()) queueMicrotask(() => { if (!shown && engine) { engine.pause(); paused = true } })
    if (shown && engine.debugState().cameraFromCentre >= HANDOFF_OUT) queueMicrotask(() => { if (shown) hooks.onZoomOut() })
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
    /** Hand back: the engine's camera (relative to Earth, radii) and up in v2 axes. Back clears the selected satellite. */
    handOut(clear: boolean): { rel: Vec3; up: Vec3 } | null {
      if (!engine || !shown) return null
      const c = internals().camera
      const rel = axes.engineToV2([c.position.x, c.position.y, c.position.z]), up = axes.engineToV2([c.up.x, c.up.y, c.up.z])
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
    },
    dispose() {
      disposed = true
      engine?.dispose()
      engine = null
      box.remove()
    },
  }
}
