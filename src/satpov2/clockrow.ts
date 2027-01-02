// C3d B and A: the clock row's own chunk (requested after the page's first paint) and the engine's loader. The row has the controls, the time readout (the page's own caption element, moved in: one element, not two), a scrubber and the messages.
// The ENGINE (clockhook.ts) is a chunk of its own: nothing here moves the clock until a control is used, and the first use loads it once.
import { createLoader } from './clockload'
import { caption } from './clock'
import { LABELS, STEPS, TICKS, earthScale, endMessage, fromSlider, isHistory, isPrediction, pressedOf, toSlider, type Pressed } from './rowlogic'
import type { Three, W } from './clockhook'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e }
const realNow = () => Date.now() // (the scrubber's range is real now plus and minus 7 days)
const bodyOf = (host: HTMLElement) => (host.dataset.fx ?? '|0').split('|')[0] // (mount.ts writes "<focused body or the one being flown to>|<target's distance from the Sun>")
const inStar = (host: HTMLElement) => host.classList.contains('sp2-fly') // (star mode)

/**
 * C3f: on a map narrower than 520 px the credit lines (the texture credit and the stars credit) leave the map and sit in a block below it, in the page's flow (the same elements, so the same text, and they stay selectable); wider maps are as they were.
 * Watches the map's width and its children (the credits come and go with the views); `sp2-credits-out` on the map tells the CSS.
 */
function mountCredits(host: HTMLElement) {
  const block = el('div', 'sp2-credits'); block.setAttribute('role', 'group'); block.setAttribute('aria-label', 'Credits'); host.after(block)
  const move = () => {
    const narrow = host.clientWidth < 520, to = narrow ? block : host
    host.classList.toggle('sp2-credits-out', narrow)
    for (const sel of ['.sp2-credit', '.sp2-skycredit']) for (const c of [...host.querySelectorAll<HTMLElement>(sel), ...block.querySelectorAll<HTMLElement>(sel)]) if (c.parentElement !== to) to.append(c)
  }
  const ro = new ResizeObserver(move), mo = new MutationObserver(move); ro.observe(host); mo.observe(host, { childList: true }); move()
  return { dispose() { ro.disconnect(); mo.disconnect(); host.classList.remove('sp2-credits-out'); for (const c of [...block.children]) host.append(c); block.remove() } }
}

export function mountRow(host: HTMLElement, mounted: unknown, w: W, three: Three) {
  const loader = createLoader(() => Promise.all([import('./clockhook'), import('./moons')]).then(([c, m]) => c.clockEngine(mounted as never, w, m, three)))
  const time = host.querySelector<HTMLElement>('.sp2-time:not(.sp2-clockrow)')
  const row = el('div', 'sp2-clockrow sp2-time'), group = el('div', 'sp2-clockbtns'), wrap = el('div', 'sp2-clockscrub'), sw = el('div', 'sp2-scrubwrap'), msg = el('p', 'sp2-clockmsg'), predict = el('span', 'sp2-predict', 'prediction'), history = el('span', 'sp2-predict', 'history')
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Clock')
  const buttons = new Map<Pressed, HTMLButtonElement>(LABELS.map((n) => { const b = el('button', 'sp2-clockbtn', n); b.type = 'button'; b.setAttribute('aria-pressed', String(n === 'Live')); b.setAttribute('aria-label', n === 'Pause' ? 'Pause the clock' : n === 'Live' ? 'Live: follow real time' : `Run the clock at ${n.slice(0, -1)} times real speed`); group.append(b); return [n, b] }))
  const range = el('input', 'sp2-scrub'); range.type = 'range'; range.min = '0'; range.max = String(STEPS); range.step = '1'; range.value = String(STEPS / 2); range.setAttribute('aria-label', 'Time: from 7 days back to 7 days ahead')
  const ticks = el('div', 'sp2-ticks'); ticks.setAttribute('aria-hidden', 'true'); for (const t of TICKS) ticks.append(el('span', '', t))
  predict.hidden = history.hidden = msg.hidden = true; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite')
  // (the two labels float over the scrubber's top edge: showing or hiding one never moves the scrubber under the user's pointer)
  sw.append(predict, history, range, ticks); wrap.append(...(time ? [time] : []), sw); row.append(group, wrap, msg); host.append(row)
  // the room the row takes: the credits, the Constellations button and the zoom control sit above it (CSS: --sp2-rowy and --sp2-rowx)
  const room = () => { const h = row.offsetParent ? row.offsetHeight : 0; host.style.setProperty('--sp2-rowy', `${h}px`); host.style.setProperty('--sp2-rowx', `${h ? Math.max(0, h - 18) : 0}px`) }
  const ro = new ResizeObserver(room); ro.observe(row)
  let eng: Awaited<ReturnType<typeof loader.get>> | null = null, dragging = false
  const state = () => ({ live: eng?.isLive() ?? true, paused: eng?.paused() ?? false, rate: eng?.rateNow() ?? 1 })
  const sync = (ms: number) => {
    const now = realNow(), p = pressedOf(state())
    for (const [n, b] of buttons) b.setAttribute('aria-pressed', String(n === p))
    if (!dragging) range.value = String(toSlider(ms, now))
    range.setAttribute('aria-valuetext', caption(ms).replace('Positions at ', ''))
    predict.hidden = !isPrediction(ms, now); history.hidden = !isHistory(ms, now)
  }
  const engineOf = async () => { if (!eng) { const e = (eng = await loader.get()); e.onTick(sync); e.onLimit((end) => { msg.textContent = endMessage(end); msg.hidden = false; sync(e.get()) }) } return eng }
  const moved = () => { msg.hidden = true; msg.textContent = '' } // the message goes away when the user moves the clock
  for (const n of LABELS) buttons.get(n)!.addEventListener('click', () => { moved(); void engineOf().then((e) => { if (n === 'Pause') e.pause(); else if (n === 'Live') e.live(); else void e.rate(+n.slice(0, -1)); sync(e.get()) }) })
  let want: number | null = null
  const flush = () => { if (want === null) return; const v = want; want = null; void engineOf().then((e) => { e.set(fromSlider(v, realNow())); sync(e.get()) }) }
  range.addEventListener('input', () => { moved(); dragging = true; const first = want === null; want = +range.value; if (first) requestAnimationFrame(flush) })
  range.addEventListener('change', () => { dragging = false })
  range.addEventListener('blur', () => { dragging = false })
  // C3g: the time controls exist only at Earth scale. The page writes the focused body into data-fx (and star mode puts `sp2-fly` on the map): the row is shown there and hidden everywhere else, in the same frame the view changes (a mutation observer runs before the next paint);
  // leaving Earth scale by any route puts the clock back to live (offset 0, 1x, not paused, the scrubber at now, the world at real time at once); between two Earth-scale views the clock is kept.
  let shown: boolean | null = null
  const scale = () => {
    const on = earthScale(bodyOf(host), inStar(host)); if (on === shown) return
    const was = shown; shown = on; row.hidden = !on; room()
    if (!on && was) { moved(); dragging = false; want = null; if (eng) { const e = eng; e.live(); sync(e.get()) } } // (an untouched clock is already live: nothing to put back)
  }
  scale()
  const mo = new MutationObserver(scale); mo.observe(host, { attributes: true, attributeFilter: ['data-fx', 'class'] })
  sync(time ? Date.parse(`${(time.textContent ?? '').replace('Positions at ', '').replace(' UTC', '').replace(' ', 'T')}:00Z`) || realNow() : realNow())
  const credits = mountCredits(host)
  return { engine: loader.get, loaded: loader.loaded, dispose() { ro.disconnect(); mo.disconnect(); credits.dispose(); row.remove() } }
}
export type ClockRow = ReturnType<typeof mountRow>
