import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import PageHeader from '../components/PageHeader'
import { usePageMeta } from '../hooks/usePageMeta'
import { satpovV2 } from './flag'
import { mountSolarView } from './mount'
import { clockFrom } from './world'
import './SatpovV2Page.css'

/**
 * SatPOV v2: a lazy-loaded page behind VITE_SHOW_SATPOV_V2 (App.tsx). The solar system at the clock time (`?t=<ISO time>` or now):
 * the Sun, the eight orbits, the ecliptic grid and the planet markers, with drag, zoom, pan and a reset. One WebGL context, created on
 * mount and released on unmount.
 */
export default function SatpovV2Page() {
  usePageMeta(`${satpovV2.name} | Max Norris`, 'SatPOV v2, in progress.')
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    // The page owns the one WebGL context: created here, released on unmount.
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    // L1: the top navigation row is the default; ?nav=select brings the old focus drop-down back (the earlier PRs' gates drive the page through it).
    const topNav = new URLSearchParams(window.location.search).get('nav') !== 'select'
    const mounted = mountSolarView(host, renderer, clockFrom(window.location.search), undefined, { topNav })
    if (import.meta.env.DEV) (window as unknown as { __sp2: unknown }).__sp2 = mounted // A15 (O4): the orbit-line gate reads the real page's view
    if (import.meta.env.DEV) { // C3c 2 (DEV only, loaded on first use): the one clock's hook
      let h: Promise<ReturnType<typeof import('./clockhook').devHook>> | null = null
      const load = () => (h ??= Promise.all([import('./clockhook'), import('./world'), import('./moons')]).then(([c, w, m]) => c.devHook(mounted as never, w, m)))
      ;(window as unknown as { __sp2clock: unknown }).__sp2clock = { get: () => load().then((x) => x.get()), range: () => load().then((x) => x.range()), info: () => load().then((x) => x.info()), set: (ms: number) => load().then((x) => x.set(ms)), rate: (n: number) => load().then((x) => x.rate(n)), pause: () => load().then((x) => x.pause()), play: () => load().then((x) => x.play()), live: () => load().then((x) => x.live()), probe: (on: boolean) => load().then((x) => x.probe(on)), samples: () => load().then((x) => x.samples()), p95: () => load().then((x) => x.p95()), resetCost: () => load().then((x) => x.resetCost()) }
    }
    return () => {
      mounted.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [])

  return (
    <main className="page sp2-page">
      <div className="page-container is-scaled">
        <PageHeader title={satpovV2.name} />
        <div ref={hostRef} className="sp2-view" />
      </div>
    </main>
  )
}
