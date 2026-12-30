// C3d B and A: the clock row's own chunk (requested after the page's first paint; it carries the row, the page's clock controls) and the engine's loader. The ENGINE (clockhook.ts) is a chunk of its own, loaded by the first press.
import { createLoader } from './clockload'
import type { Three, W } from './clockhook'

export function mountRow(host: HTMLElement, mounted: unknown, w: W, three: Three) {
  const loader = createLoader(() => Promise.all([import('./clockhook'), import('./moons')]).then(([c, m]) => c.clockEngine(mounted as never, w, m, three)))
  return { engine: loader.get, loaded: loader.loaded, dispose() { void host } }
}
export type ClockRow = ReturnType<typeof mountRow>
