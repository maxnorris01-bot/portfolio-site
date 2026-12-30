// C3d B and A: the clock row's own chunk (requested after the page's first paint) and the engine's loader. The row has the controls, the time readout (the page's own caption element, moved in: one element, not two), a scrubber and the messages.
// The ENGINE (clockhook.ts) is a chunk of its own: nothing here moves the clock until a control is used, and the first use loads it once.
import { createLoader } from './clockload'
import { caption } from './clock'
import { LABELS, STEPS, endMessage, fromSlider, isPrediction, pressedOf, toSlider, type Pressed } from './rowlogic'
import type { Three, W } from './clockhook'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e }
const realNow = () => Date.now() // (the scrubber's range is real now plus and minus 7 days)

export function mountRow(host: HTMLElement, mounted: unknown, w: W, three: Three) {
  const loader = createLoader(() => Promise.all([import('./clockhook'), import('./moons')]).then(([c, m]) => c.clockEngine(mounted as never, w, m, three)))
  const time = host.querySelector<HTMLElement>('.sp2-time:not(.sp2-clockrow)')
  const row = el('div', 'sp2-clockrow sp2-time'), group = el('div', 'sp2-clockbtns'), wrap = el('div', 'sp2-clockscrub'), sw = el('div', 'sp2-scrubwrap'), msg = el('p', 'sp2-clockmsg'), predict = el('span', 'sp2-predict', 'prediction')
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Clock')
  const buttons = new Map<Pressed, HTMLButtonElement>(LABELS.map((n) => { const b = el('button', 'sp2-clockbtn', n); b.type = 'button'; b.setAttribute('aria-pressed', String(n === 'Live')); b.setAttribute('aria-label', n === 'Pause' ? 'Pause the clock' : n === 'Live' ? 'Live: follow real time' : `Run the clock at ${n.slice(0, -1)} times real speed`); group.append(b); return [n, b] }))
  const range = el('input', 'sp2-scrub'); range.type = 'range'; range.min = '0'; range.max = String(STEPS); range.step = '1'; range.value = String(STEPS / 2); range.setAttribute('aria-label', 'Time: from 7 days back to 7 days ahead')
  const ticks = el('div', 'sp2-ticks'); ticks.setAttribute('aria-hidden', 'true'); for (const t of ['-7 d', 'now', '+7 d']) ticks.append(el('span', '', t))
  predict.hidden = msg.hidden = true; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite')
  sw.append(range, ticks); wrap.append(...(time ? [time] : []), predict, sw); row.append(group, wrap, msg); host.append(row)
  // the room the row takes: the credits, the Constellations button and the zoom control sit above it (CSS: --sp2-rowy and --sp2-rowx)
  const room = () => { const h = row.offsetParent ? row.offsetHeight : 0; host.style.setProperty('--sp2-rowy', `${h}px`); host.style.setProperty('--sp2-rowx', `${h ? Math.max(0, h - 18) : 0}px`) }
  const ro = new ResizeObserver(room); ro.observe(row); room()
  let eng: Awaited<ReturnType<typeof loader.get>> | null = null, dragging = false
  const sync = (ms: number) => {
    const now = realNow(), live = eng?.isLive() ?? true, p = pressedOf({ live, paused: eng?.paused() ?? false, rate: eng?.rateNow() ?? 1 })
    for (const [n, b] of buttons) b.setAttribute('aria-pressed', String(n === p))
    if (!dragging) range.value = String(toSlider(ms, now))
    range.setAttribute('aria-valuetext', caption(ms).replace('Positions at ', ''))
    predict.hidden = !isPrediction(ms, now)
  }
  const engineOf = async () => { if (!eng) { eng = await loader.get(); eng.onTick(sync); eng.onLimit((end) => { msg.textContent = endMessage(end); msg.hidden = false; sync(eng!.get()) }) } return eng }
  const moved = () => { msg.hidden = true; msg.textContent = '' } // the message goes away when the user moves the clock
  for (const n of LABELS) buttons.get(n)!.addEventListener('click', () => { moved(); void engineOf().then((e) => { if (n === 'Pause') e.pause(); else if (n === 'Live') e.live(); else void e.rate(+n.slice(0, -1)); sync(e.get()) }) })
  let want: number | null = null
  const flush = () => { if (want === null) return; const v = want; want = null; void engineOf().then((e) => { e.set(fromSlider(v, realNow())); sync(e.get()) }) }
  range.addEventListener('input', () => { moved(); dragging = true; const first = want === null; want = +range.value; if (first) requestAnimationFrame(flush) })
  range.addEventListener('change', () => { dragging = false })
  range.addEventListener('blur', () => { dragging = false })
  sync(time ? Date.parse(`${(time.textContent ?? '').replace('Positions at ', '').replace(' UTC', '').replace(' ', 'T')}:00Z`) || realNow() : realNow())
  return { engine: loader.get, loaded: loader.loaded, dispose() { ro.disconnect(); row.remove() } }
}
export type ClockRow = ReturnType<typeof mountRow>
