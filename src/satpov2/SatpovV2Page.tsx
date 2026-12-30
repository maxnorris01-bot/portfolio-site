import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import PageHeader from '../components/PageHeader'
import { usePageMeta } from '../hooks/usePageMeta'
import { satpovV2 } from './flag'
import { mountSolarView } from './mount'
import { ORBIT_VERTICES, clockFrom, computeFocusWorld, helio, moonPos, orientationOf } from './world'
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
    // C3d B: the clock row (its own chunk, after the first paint); its engine is loaded by the first press. The DEV hook `window.__sp2clock` calls the same engine.
    let row: Promise<import('./clockrow').ClockRow> | undefined, gone = false
    const getRow = () => (row ??= import('./clockrow').then((m) => m.mountRow(host, mounted, { helio, orientationOf, moonPos, computeFocusWorld, ORBIT_VERTICES } as never, { Vector3: THREE.Vector3, Matrix4: THREE.Matrix4 })))
    const idle = setTimeout(() => { if (!gone) void getRow() }, 400)
    if (import.meta.env.DEV) (window as unknown as { __sp2clock: unknown }).__sp2clock = new Proxy({}, { get: (_, k: string) => (...a: unknown[]) => getRow().then((r) => r.engine()).then((x) => (x as unknown as Record<string, (...b: unknown[]) => unknown>)[k](...a)) })
    return () => {
      gone = true; clearTimeout(idle); void row?.then((r) => r.dispose())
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
