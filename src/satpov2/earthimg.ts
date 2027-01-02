// C2 (U7, U8): "Today's clouds" for v2's Earth: NASA GIBS's daily true-colour mosaic (the same layer, grid and request pattern as the old tool: DescribeDomains for the newest day, then 512 px
// tiles) painted as one world texture at level 3 (50 tiles, 7.8 km per pixel, against the static map's 19.6) and put in the engine's Earth in place of the static day map; off puts the static map back.
// A lazy chunk of its own (earthsat.ts imports it on first use). LABELLED EXCEPTION to v2's no-third-party-request rule (gibs.earthdata.nasa.gov), approved by Max; any failure keeps the static map.
import { Vector3, type Mesh, type PerspectiveCamera } from 'three'
import { overlayFade } from '../globe/imagery'
import { clearHoles } from './imagegap'
import { LEVEL_KM, domainsUrl, matrixHeight, matrixWidth, parseDomain, pickImageryDate, tileUrl, utcDate, TILE_PX } from '../globe/gibs'

const LEVEL = 3
type Tex = { image: unknown; dispose(): void; needsUpdate: boolean }
type Eng = { earthUniforms: { dayMap: { value: Tex | null } }; renderer: { capabilities: { maxTextureSize: number } } }
let last: { cv: HTMLCanvasElement; day: string } | null = null, mosaic: { key: string; p: Promise<{ cv: HTMLCanvasElement; day: string }> } | null = null, requests = 0, shownDay = '', seq = 0 // (C3d C: one mosaic at a time, for the clock's UTC day; a new day loads a new one while the old picture stays)
const grab = async (u: string) => { requests++; const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r }

/** The world mosaic for the clock's UTC day (once per day asked for). The day shown is the newest the service has up to it. Rejects on any failure (the old mosaic is then asked for again next time). */
const build = (date: Date, max: number, baseImage: unknown) => { const key = utcDate(date.getTime()); if (mosaic?.key === key) return mosaic.p; const p = (async () => {
  const to = utcDate(date.getTime()), from = utcDate(date.getTime() - 30 * 864e5)
  const xml = await (await grab(domainsUrl(from, to))).text(), dom = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1]
  const day = dom ? pickImageryDate(to, parseDomain(dom)) : null; if (!day) throw new Error('no date')
  if (last?.day === day) return last // (the newest day is already shown: a later clock day asks the service once, loads nothing)
  const cols = matrixWidth(LEVEL), rows = matrixHeight(LEVEL), full = cols * TILE_PX, w = Math.min(full, max), k = w / full
  const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(rows * TILE_PX * k); const g = cv.getContext('2d')!
  ;(cv as unknown as { complete: boolean }).complete = true // C3j: the engine's texturesLoaded() reads `image.complete` (an <img> has it, a canvas does not): without it the mosaic made the engine look unloaded and it was never handed in again after the first time (the Earth view, Show moons and back)
  // C3i 4: the canvas starts as the Earth's own base map; a hole in a tile (no swath that day: transparent or GIBS's black fill) leaves it showing, instead of black
  if (baseImage) g.drawImage(baseImage as CanvasImageSource, 0, 0, cv.width, cv.height)
  const jobs: Promise<void>[] = [], sc = document.createElement('canvas'), sg = sc.getContext('2d', { willReadFrequently: true })!; sc.width = sc.height = TILE_PX
  let queue: Promise<void> = Promise.resolve() // (the scratch canvas is shared: the tiles are painted one after the other)
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) jobs.push(grab(tileUrl({ z: LEVEL, row, col }, day)).then((r) => r.blob()).then(createImageBitmap).then((b) => { queue = queue.then(() => { sg.clearRect(0, 0, TILE_PX, TILE_PX); sg.drawImage(b, 0, 0, TILE_PX, TILE_PX); const im = sg.getImageData(0, 0, TILE_PX, TILE_PX), holes = clearHoles(im.data); if (holes > 0) sg.putImageData(im, 0, 0); g.drawImage(holes > 0 ? sc : b, col * TILE_PX * k, row * TILE_PX * k, TILE_PX * k, TILE_PX * k); b.close() }); return queue })) // (a tile with no hole is painted as it came: complete imagery is unchanged to the pixel)
  await Promise.all(jobs); return (last = { cv, day })
})(); mosaic = { key, p }; p.catch(() => { if (mosaic?.p === p) mosaic = null }); return p }

let keep: unknown = null
/** on: today's mosaic as the Earth's day map (rejects if it cannot load); off: the static map back. */
export async function setToday(engine: unknown, date: Date, on: boolean): Promise<string | undefined> {
  const e = engine as Eng, u = e.earthUniforms.dayMap, t = u.value; if (!t) return
  const my = ++seq
  if (!on) { if (keep) { t.image = keep; t.dispose(); t.needsUpdate = true; keep = null } return }
  const { cv, day } = await build(date, Math.min(5120, e.renderer.capabilities.maxTextureSize), keep ?? t.image)
  if (my !== seq) return shownDay // (a later call has taken over; the old picture stays until its own is in)
  if (!keep) keep = t.image
  t.image = cv; t.dispose(); t.needsUpdate = true; shownDay = day; return day
}
/** DEV (the check): the tile and domain requests made so far, and the mosaic's size */
export const stats = () => ({ requests, day: shownDay, level: LEVEL, kmPerPx: (40030 / (matrixWidth(LEVEL) * TILE_PX)) })

// ---- C2c item 1: View from here streams tiles the way the old tool does. The engine's own EarthTiles (src/globe/earthTiles.ts, the GIBS layer and its finest level 8, the tile selection per view by selectTiles, the caps, the
// fade of the overlay as one pixel gets finer than its level, anisotropy 4 and mipmaps, the 2K map underneath as the fallback) is driven here from the satellite's camera, each frame, in the Earth's own axes.
type Tiles = { source: unknown; setCaps(c: unknown): void; setLayerOpacity(a: number): void; update(v: unknown, ms: number, ground: number): void; pause(): void; status(): { date: string | null; state: 'starting' | 'ok' | 'offline'; drawn: number } }
type Eng2 = { earth: Mesh; camera: PerspectiveCamera; container: HTMLElement; tilesModule: unknown; makeTiles(s: unknown): Tiles; tileCaps(s: unknown): { maxLevel: number }; simTimeMs(): number }
export function createTiles(engine: unknown) {
  const e = engine as Eng2
  let tiles: Tiles | null = null, loading = false, on = false, fade = 0
  const ensure = () => {
    if (tiles || loading) return
    loading = true
    void import('../globe/earthTiles').then((m) => { e.tilesModule ??= m; tiles = e.makeTiles(m.GIBS_SOURCE); if (import.meta.env.DEV) (window as unknown as { __vtiles: unknown }).__vtiles = tiles }).catch(() => { loading = false })
  }
  return {
    set(v: boolean) { on = v; if (v) ensure(); else { tiles?.setLayerOpacity(0); tiles?.pause() } },
    /** each frame in View from here, after the camera is set */
    frame() {
      if (!on || !tiles) return
      const cam = e.camera, h = Math.max(1, e.container.clientHeight)
      e.earth.updateMatrixWorld(); cam.updateMatrixWorld()
      const camLocal = e.earth.worldToLocal(cam.position.clone()), ahead = e.earth.worldToLocal(cam.position.clone().add(new Vector3(0, 0, -1).applyQuaternion(cam.quaternion))), dir = ahead.sub(camLocal).normalize()
      const tanV = Math.tan((cam.fov * Math.PI) / 360), caps = e.tileCaps(tiles.source)
      // the ground size of a screen pixel at the centre of the view (huge when the centre is sky)
      const d = new Vector3(0, 0, -1).applyQuaternion(cam.quaternion), o = cam.position, b = o.dot(d), disc = b * b - (o.dot(o) - 1), t = disc < 0 ? -1 : -b - Math.sqrt(disc)
      const kmPx = t < 0 ? Infinity : (t * 6378.137 * 2 * tanV) / h
      tiles.setCaps(caps); fade = overlayFade(kmPx, LEVEL_KM(caps.maxLevel)); tiles.setLayerOpacity(fade)
      if (fade > 0) tiles.update({ cam: [camLocal.x, camLocal.y, camLocal.z], dir: [dir.x, dir.y, dir.z], fovDeg: cam.fov, halfDiagDeg: (Math.atan(tanV * Math.hypot(1, cam.aspect)) * 180) / Math.PI, screenPx: h }, e.simTimeMs(), 0)
      else tiles.pause()
    },
    status: () => tiles?.status() ?? { date: null, state: 'starting' as const, drawn: 0 },
    isOn: () => on,
    /** the finest level the old tool's tile caps allow on this device (the zoom limit follows it) */
    maxLevel: () => (tiles ? e.tileCaps(tiles.source).maxLevel : 8),
  }
}
