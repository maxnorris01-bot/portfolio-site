// C3 Part 3: the star data "Fly to here" and the card's distance line use: the always-loaded catalogue (directions, magnitudes, colours) and the details file (parallax, error, spectral type), both
// read from the browser's cache when the sky already fetched them, parsed here with the old tool's own readers, with every star's distance by the rule in stardist.ts. A lazy chunk of its own.
// C3b4: and the star mode's card: while the mode runs (flyto.ts sets `mode`) the card's distance row says "Distance from here" with a second row "Distance from the Sun", and the Fly to here button follows btnState.
import { readStarCatalog } from '../globe/stars'
import { hipIndex, readStarDetails } from '../globe/stardetails'
import { allDistances, btnState, distText, fromHere, starVec, type StarDist, type V3 } from './stardist'
import type { FlyCtx } from './flyto'

let loading: ReturnType<typeof run> | null = null
async function run() {
  const [a, b] = await Promise.all([fetch('/data/stars/hipparcos.bin').then((r) => r.arrayBuffer()), fetch('/data/stars/hipparcos-details.bin').then((r) => r.arrayBuffer())])
  const cat = readStarCatalog(a), det = readStarDetails(b), d = allDistances(det, cat.mag, cat.bv, cat.count)
  return { cat, det, d, idx: hipIndex(det), bytes: a.byteLength + b.byteLength }
}
export const loadStars = () => (loading ??= run())
type Stars = Awaited<ReturnType<typeof loadStars>>
/** One star's distance (light-years, its error, and which kind it is) from the loaded data. */
export const distOf = (s: Stars, i: number): StarDist => ({ ly: s.d.ly[i], pm: s.d.pm[i], cls: (['measured', 'range', 'estimated'] as const)[s.d.cls[i]] })
/** What the star mode tells the card (set by flyto.ts while it runs, null otherwise): where the viewer is, the star it is at, and whether a flight runs. */
export type Mode = { at: () => V3; from: () => { v: V3; d: StarDist } | null; flying: () => boolean }
let mode: Mode | null = null
export const setMode = (m: Mode | null) => { mode = m }
const stateOf = (s: Stars, hip: number) => { const i = s.idx.get(hip), d = i === undefined ? null : distOf(s, i), B = i === undefined ? null : starVec(s, i), f = d && B && mode ? fromHere(mode.at(), mode.from(), d, B) : null; return { d, f, B, ...btnState(mode ? (f?.ly ?? 0) : null, !!mode?.flying(), d) } }
const HINT: Record<string, string> = { 'Fly to here': 'Travel to this star.', 'Arriving…': 'A flight is running.', 'You are here': 'You are at this star.', 'Distance unknown': 'Its distance is unknown, so there is no flight.', 'Preparing flight…': 'Loading the stars.' }
/** The button's label (its icon stays) and the grey line under it that says what it does, as the satellite card's View from here. */
const setBtn = (btn: HTMLElement, text: string) => { const l = btn.querySelector('span') ?? btn; if (l.textContent !== text) l.textContent = text; const h = btn.nextElementSibling; if (h?.classList.contains('sp2-flyhint') && h.textContent !== HINT[text]) h.textContent = HINT[text] ?? '' }
/** The star card's distance rows and Fly to here button for the mode now (the same function writes every distance: stardist.ts's distText). */
export function sync(host: HTMLElement, s: Stars) {
  const c = host.querySelector<HTMLElement>('.sp2-scard:not(.sp2-satcard):not(.sp2-mooncard)'); if (!c) return
  const hip = +(c.dataset.hip ?? 0), st = stateOf(s, hip)
  // the star mode adds one row, "Distance from here" (the strip's title says the distance from the Sun: no second row for it); outside the mode the card has no distance row
  const rows = c.querySelector('.sp2-scard-rows'), mine = c.querySelectorAll('.sp2-fromhere')
  if (mode && st.f && rows) {
    const t = st.f.ly < 100 / 63241.077 ? 'less than 100 AU' : distText(st.f)
    if (!mine.length) { const a = document.createElement('dt'), b = document.createElement('dd'); a.className = 'sp2-scard-l sp2-fromhere'; b.className = 'sp2-scard-v sp2-fromhere'; a.textContent = 'Distance from here'; b.textContent = t; rows.prepend(a, b) } else if (mine[1].textContent !== t) mine[1].textContent = t
  } else for (const e of mine) e.remove()
  const btn = c.querySelector<HTMLElement>('.sp2-flybtn'); if (!btn) return
  setBtn(btn, st.text)
  btn.setAttribute('aria-disabled', String(st.off)); btn.classList.toggle('sp2-flyoff', st.off)
}
/** The Fly to here button: outside the star mode "Preparing flight…" while the data and the flight are made ready; in it (a hop) at once. An off button (aria-disabled, so it keeps its focus) does nothing. */
export async function press(b: HTMLElement, ctx: FlyCtx) {
  if (b.getAttribute('aria-disabled') === 'true') return
  if (!mode) { b.setAttribute('aria-disabled', 'true'); setBtn(b, 'Preparing flight…') }
  try { const s = await loadStars(); if (stateOf(s, ctx.hip).off) return; await (await import('./flyto')).flyTo(ctx) } finally { void loadStars().then((s) => sync(ctx.host, s)) }
}
