// C2 (U7, U8): "Today's clouds" for v2's Earth: NASA GIBS's daily true-colour mosaic (the same layer, grid and request pattern as the old tool: DescribeDomains for the newest day, then 512 px
// tiles) painted as one world texture at level 3 (50 tiles, 7.8 km per pixel, against the static map's 19.6) and put in the engine's Earth in place of the static day map; off puts the static map back.
// A lazy chunk of its own (earthsat.ts imports it on first use). LABELLED EXCEPTION to v2's no-third-party-request rule (gibs.earthdata.nasa.gov), approved by Max; any failure keeps the static map.
import { domainsUrl, matrixHeight, matrixWidth, parseDomain, pickImageryDate, tileUrl, utcDate, TILE_PX } from '../globe/gibs'

const LEVEL = 3
type Tex = { image: unknown; dispose(): void; needsUpdate: boolean }
type Eng = { earthUniforms: { dayMap: { value: Tex | null } }; renderer: { capabilities: { maxTextureSize: number } } }
let mosaic: Promise<HTMLCanvasElement> | null = null, requests = 0, shownDay = ''
const grab = async (u: string) => { requests++; const r = await fetch(u); if (!r.ok) throw new Error(String(r.status)); return r }

/** The world mosaic for the displayed day (once per page). Rejects on any failure. */
const build = (date: Date, max: number) => (mosaic ??= (async () => {
  const to = utcDate(date.getTime()), from = utcDate(date.getTime() - 30 * 864e5)
  const xml = await (await grab(domainsUrl(from, to))).text(), dom = /<Domain>([^<]*)<\/Domain>/.exec(xml)?.[1]
  const day = dom ? pickImageryDate(to, parseDomain(dom)) : null; if (!day) throw new Error('no date')
  const cols = matrixWidth(LEVEL), rows = matrixHeight(LEVEL), full = cols * TILE_PX, w = Math.min(full, max), k = w / full
  shownDay = day
  const cv = document.createElement('canvas'); cv.width = w; cv.height = Math.round(rows * TILE_PX * k); const g = cv.getContext('2d')!
  const jobs: Promise<void>[] = []
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) jobs.push(grab(tileUrl({ z: LEVEL, row, col }, day)).then((r) => r.blob()).then(createImageBitmap).then((b) => { g.drawImage(b, col * TILE_PX * k, row * TILE_PX * k, TILE_PX * k, TILE_PX * k); b.close() }))
  await Promise.all(jobs); return cv
})().catch((e) => { mosaic = null; throw e }))

let keep: unknown = null
/** on: today's mosaic as the Earth's day map (rejects if it cannot load); off: the static map back. */
export async function setToday(engine: unknown, date: Date, on: boolean) {
  const e = engine as Eng, u = e.earthUniforms.dayMap, t = u.value; if (!t) return
  if (!on) { if (keep) { t.image = keep; t.dispose(); t.needsUpdate = true; keep = null } return }
  const cv = await build(date, Math.min(5120, e.renderer.capabilities.maxTextureSize))
  if (!keep) keep = t.image
  t.image = cv; t.dispose(); t.needsUpdate = true
}
/** DEV (the check): the tile and domain requests made so far, and the mosaic's size */
export const stats = () => ({ requests, day: shownDay, level: LEVEL, kmPerPx: (40030 / (matrixWidth(LEVEL) * TILE_PX)) })
