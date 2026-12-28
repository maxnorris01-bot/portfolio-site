// C3 Part 3: the star data "Fly to here" and the card's distance line use: the always-loaded catalogue (directions, magnitudes, colours) and the details file (parallax, error, spectral type), both
// read from the browser's cache when the sky already fetched them, parsed here with the old tool's own readers, with every star's distance by the rule in stardist.ts. A lazy chunk of its own.
import { readStarCatalog } from '../globe/stars'
import { hipIndex, readStarDetails } from '../globe/stardetails'
import { allDistances, type StarDist } from './stardist'

let loading: ReturnType<typeof run> | null = null
async function run() {
  const [a, b] = await Promise.all([fetch('/data/stars/hipparcos.bin').then((r) => r.arrayBuffer()), fetch('/data/stars/hipparcos-details.bin').then((r) => r.arrayBuffer())])
  const cat = readStarCatalog(a), det = readStarDetails(b), d = allDistances(det, cat.mag, cat.bv, cat.count)
  return { cat, det, d, idx: hipIndex(det), bytes: a.byteLength + b.byteLength }
}
export const loadStars = () => (loading ??= run())
/** One star's distance (light-years, its error, and which kind it is) from the loaded data. */
export const distOf = (s: Awaited<ReturnType<typeof loadStars>>, i: number): StarDist => ({ ly: s.d.ly[i], pm: s.d.pm[i], cls: (['measured', 'range', 'estimated'] as const)[s.d.cls[i]] })
