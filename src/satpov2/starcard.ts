// C3c U2: the selected star's card, redesigned (the satellite card's language: a header with the name and Deselect, the primary action under it, a subtitle, scale strips, key facts, a source line). A lazy chunk, read when a star is first
// selected; skytools.ts keeps the selection, the header and the placeholder (the name and Deselect show at once) and calls `render` whenever the card's data change. Everything written here comes from the star's data fields; a field that is
// missing drops its words or its strip, nothing is invented. The distance is the page's one distance (flydata.ts / stardist.ts: the rule, fmtLy, distText); the Fly to here button is craft.ts's and flydata.sync's.
import type * as SD from '../globe/stardetails'
import { distOf, loadStars } from './flydata'
import { distText, fmtLy, fmtPm } from './stardist'
import { CLASSES, classOfTemp, colourLine, kindWord, linPos, logPos, summary, tempPos, uncBar, variability } from './starfacts'

export type CardIn = { sd: typeof SD; hip: number | null; vmag: number; bv: number; rec: SD.StarRecord | null; cn: { name: string }; conOn: boolean; hint: string; toggle: () => void; loading: boolean; card: HTMLElement; rows: HTMLElement; sub: HTMLElement; stale: () => boolean }
const W = 280, SVG = 'http://www.w3.org/2000/svg'
const el = <K extends keyof HTMLElementTagNameMap>(t: K, c: string, text?: string) => { const e = document.createElement(t); e.className = c; if (text !== undefined) e.textContent = text; return e }
const sv = (t: string, a: Record<string, string | number>) => { const e = document.createElementNS(SVG, t); for (const k in a) e.setAttribute(k, String(a[k])); return e }
const TCOL: Record<string, string> = { O: '#9db4ff', B: '#aabfff', A: '#cad7ff', F: '#f8f7ff', G: '#fff4ea', K: '#ffd2a1', M: '#ffb56c' }
const LAND = [[71683, 'Alpha Centauri'], [32349, 'Sirius'], [91262, 'Vega'], [102098, 'Deneb']] as const
type Mark = [number, string]
/** One scale strip: a caption (the value in words), an axis with labelled ticks, the star's diamond (and a bar for its uncertainty), and the same in words as the image's label. */
function strip(cap: string, aria: string, build: (g: SVGSVGElement) => void, h = 52) {
  const box = el('div', 'sp2-sc-strip'), g = sv('svg', { viewBox: `0 0 ${W} ${h}`, role: 'img', 'aria-label': aria, class: 'sp2-sc-svg' }) as SVGSVGElement
  g.append(sv('line', { x1: 0, x2: W, y1: 26, y2: 26, stroke: '#5d6c8c', 'stroke-width': 1 })); build(g)
  box.append(el('p', 'sp2-sc-cap', cap), g); return box
}
const ticks = (g: SVGSVGElement, ms: Mark[], hot = -1) => ms.forEach(([x, l], i) => {
  const left = x < 34, right = x > W - 34
  g.append(sv('line', { x1: x, x2: x, y1: 21, y2: 31, stroke: i === hot ? '#ffd24a' : '#9aa8c4', 'stroke-width': 1.5 }))
  const t = sv('text', { x: left ? 0 : right ? W : x, y: i % 2 ? 47 : 15, 'text-anchor': left ? 'start' : right ? 'end' : 'middle', fill: i === hot ? '#ffd24a' : '#b9c6df', 'font-size': 12.5 }); t.textContent = l; g.append(t)
})
const diamond = (g: SVGSVGElement, x: number, hollow = false) => g.append(sv('polygon', { points: `${x},17 ${x + 7},26 ${x},35 ${x - 7},26`, fill: hollow ? 'none' : '#e4f7ff', stroke: hollow ? '#e4f7ff' : '#05070d', 'stroke-width': hollow ? 1.5 : 1.5 }))

export async function render(i: CardIn): Promise<HTMLElement | null> {
  const s = await loadStars(); if (i.stale()) return null
  const idx = i.hip ? s.idx.get(i.hip) : undefined, d = idx === undefined ? null : distOf(s, idx), rec = i.rec
  const gloss = rec ? i.sd.spectralGloss(rec.spectral) : null, word = i.sd.colourName(i.bv), teff = i.sd.temperatureFromBV(i.bv)
  // the middle: the summary and the strips (made once, replaced on every change)
  let mid = i.card.querySelector<HTMLElement>('.sp2-sc-mid'); if (!mid) { mid = el('div', 'sp2-sc-mid'); i.sub.after(mid) }
  const parts: HTMLElement[] = [el('p', 'sp2-sc-sum', summary({ kind: kindWord(gloss ? gloss.gloss : null, word), lyText: d ? fmtLy(d.ly) : null, dist: d?.cls ?? 'measured', mag: i.vmag }))]
  const catMag = (h: number) => { const k = s.idx.get(h); return k === undefined ? null : { k, mag: s.cat.mag[k] as number } }
  if (d && idx !== undefined) { // 1. distance from the Sun (log, light-years)
    const lm: Mark[] = [], names: string[] = []
    for (const [h, n] of LAND) { const k = s.idx.get(h); if (k !== undefined) { lm.push([logPos(s.d.ly[k], 1, 1e5, W), n === 'Alpha Centauri' ? 'α Cen' : n]); names.push(`${n} ${fmtLy(s.d.ly[k])}`) } }
    lm.push([logPos(26000, 1, 1e5, W), 'Galactic centre']); names.push('the galactic centre 26,000')
    const unc = d.cls === 'estimated' ? ' (estimated, about ±35%)' : d.pm >= 0.05 ? ` ± ${fmtPm(d.pm)}` : ''
    parts.push(strip(`Distance from the Sun: ${d.cls === 'estimated' ? 'about ' : ''}${fmtLy(d.ly)}${d.cls === 'estimated' ? ' light-years' + unc : unc + ' light-years'}`, `Distance from the Sun on a log scale from 1 to 100,000 light-years: this star ${fmtLy(d.ly)}${unc} light-years. Landmarks: ${names.join(', ')} light-years.`, (g) => {
      const [a, b] = uncBar(d.ly, d.cls === 'estimated' ? d.ly * 0.35 : d.pm, 1, 1e5, W); if (b - a > 3) g.append(sv('rect', { x: a, y: 22, width: b - a, height: 8, rx: 2, fill: '#ffd24a', opacity: 0.8 }))
      ticks(g, lm); diamond(g, logPos(d.ly, 1, 1e5, W))
    }))
  }
  { // 2. brightness in our sky (apparent magnitude, bright left)
    const lm: Mark[] = [], names: string[] = []
    for (const [h, n] of [[32349, 'Sirius'], [91262, 'Vega'], [11767, 'Polaris']] as const) { const c = catMag(h); if (c) { lm.push([linPos(c.mag, -2, 12, W), n]); names.push(`${n} ${c.mag.toFixed(1)}`) } }
    lm.push([linPos(6.5, -2, 12, W), 'Faintest in dark skies']); names.push('the faintest star the naked eye sees in dark skies 6.5')
    parts.push(strip(`Brightness in our sky: magnitude ${i.vmag.toFixed(1)} (smaller is brighter)`, `Brightness as seen from Earth on a scale of magnitudes from −2 (brightest) to 12: this star ${i.vmag.toFixed(1)}. Landmarks: ${names.join(', ')}.`, (g) => { ticks(g, lm, lm.length - 1); diamond(g, linPos(i.vmag, -2, 12, W)) }))
  }
  if (teff !== null) { // 3. temperature (the colour classes, hot left)
    const cls = classOfTemp(teff), t = Math.round(teff / 50) * 50
    parts.push(strip(`Temperature: about ${t.toLocaleString('en-US')} K, class ${cls} (estimated from its colour)`, `Surface temperature, about ${t.toLocaleString('en-US')} kelvin, class ${cls} on the scale O B A F G K M from hottest to coolest.`, (g) => {
      CLASSES.forEach(([c, lo], k) => { const x0 = k ? tempPos(CLASSES[k - 1][1], W) : 0, x1 = lo ? tempPos(lo, W) : W, r = sv('rect', { x: x0, y: 10, width: x1 - x0, height: 32, fill: TCOL[c] }), tx = sv('text', { x: (x0 + x1) / 2, y: 31, 'text-anchor': 'middle', fill: '#05070d', 'font-size': 13, 'font-weight': 700 }); tx.textContent = c; g.append(r, tx) })
      g.append(sv('polygon', { points: `${tempPos(teff, W)},4 ${tempPos(teff, W) + 6},10 ${tempPos(teff, W) - 6},10`, fill: '#e4f7ff', stroke: '#05070d', 'stroke-width': 1 }), sv('polygon', { points: `${tempPos(teff, W)},48 ${tempPos(teff, W) + 6},42 ${tempPos(teff, W) - 6},42`, fill: '#e4f7ff', stroke: '#05070d', 'stroke-width': 1 }))
    }, 52))
  }
  if (rec) { // 4. luminosity (log, the Sun = 1), the landmarks by the same estimator as the star's own
    const lum = i.sd.luminosityEstimate(i.vmag, i.bv, rec.plxMas, rec.eplxMas)
    if (lum) {
      const lm: Mark[] = [[logPos(1, 1e-4, 1e6, W), 'Sun']], names = ['the Sun 1']
      for (const [h, n] of [[32349, 'Sirius'], [91262, 'Vega']] as const) { const k = s.idx.get(h); if (k === undefined) continue; const r = s.det.plxMas[k] > 0 ? i.sd.luminosityEstimate(s.cat.mag[k], s.cat.bv[k], s.det.plxMas[k], s.det.eplxMas[k]) : null; if (r) { lm.push([logPos(r.lsun, 1e-4, 1e6, W), n]); names.push(`${n} ${r.lsun < 100 ? r.lsun.toFixed(0) : Math.round(r.lsun)}`) } }
      const v = lum.lsun < 0.01 ? lum.lsun.toPrecision(2) : lum.lsun < 10 ? lum.lsun.toFixed(1) : Math.round(lum.lsun).toLocaleString('en-US')
      parts.push(strip(`Luminosity: about ${v} × the Sun (±${Math.round(lum.fractionalError * 100)}% at least)`, `Luminosity on a log scale from 0.0001 to 1,000,000 times the Sun: this star about ${v} times, at least ${Math.round(lum.fractionalError * 100)} percent uncertain. Landmarks: ${names.join(', ')}.`, (g) => { ticks(g, lm); diamond(g, logPos(lum.lsun, 1e-4, 1e6, W)) }))
    } else if (rec.plxMas !== null) parts.push(el('p', 'sp2-sc-note', rec.plxMas > 0 && rec.eplxMas !== null ? `Not estimated: the distance is too uncertain (about ±${Math.round((rec.eplxMas / rec.plxMas) * 100)}%).` : 'Not estimated: it has no usable parallax.'))
  }
  mid.replaceChildren(...parts)
  // key facts (a list of labelled rows; flydata.sync relabels the distance row in the star mode)
  const row = (l: string, v: string | Node[]) => { const dd = el('dd', 'sp2-scard-v'); if (typeof v === 'string') dd.textContent = v; else dd.append(...v); return [el('dt', 'sp2-scard-l', l), dd] }
  const btn = el('button', 'sp2-skybtn sp2-conrow', i.conOn ? 'Hide all lines' : 'Show all lines'); btn.type = 'button'; btn.addEventListener('click', i.toggle)
  const hint = el('span', 'sp2-conhint', i.hint); hint.setAttribute('role', 'note')
  const cells: HTMLElement[] = [...row('Constellation', [document.createTextNode(i.cn.name + ' '), btn, hint])]
  if (d) cells.push(...row('Distance', distText(d)))
  else if (i.loading) cells.push(...row('Distance', 'loading…'))
  if (gloss && rec) cells.push(...row('Spectral type', `${gloss.type}: ${gloss.gloss}`))
  cells.push(...row('Colour', colourLine(i.bv, word)))
  const vr = rec ? variability(rec.varFlag) : null; if (vr) cells.push(...row('Variability', vr))
  i.rows.replaceChildren(...cells)
  let src = i.card.querySelector<HTMLElement>('.sp2-sc-src'); if (!src) { src = el('p', 'sp2-sc-src'); i.card.append(src) }
  src.textContent = d ? `Source: Hipparcos (ESA); ${d.cls === 'estimated' ? 'distance estimated from brightness and colour' : 'distance from parallax'}.` : 'Source: Hipparcos (ESA).'
  i.card.dataset.full = '1'
  return hint
}
