import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import PageHeader from '../components/PageHeader'
import { usePageMeta } from '../hooks/usePageMeta'
import { satpovV2 } from './flag'
import './SatpovV2Page.css'

/** The clear colour of the empty view (later PRs draw into it). */
const CLEAR = 0x05070d

/**
 * SatPOV v2: a lazy-loaded page behind VITE_SHOW_SATPOV_V2 (App.tsx). For now a blank canvas: one WebGLRenderer created on mount,
 * cleared to one colour, redrawn on resize, and disposed with its context released on unmount.
 */
export default function SatpovV2Page() {
  usePageMeta(`${satpovV2.name} | Max Norris`, 'SatPOV v2, in progress.')
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(CLEAR, 1)
    renderer.domElement.className = 'sp2-canvas'
    host.appendChild(renderer.domElement)

    const draw = () => {
      const { width, height } = host.getBoundingClientRect()
      if (width < 1 || height < 1) return
      renderer.setSize(width, height, false)
      renderer.clear()
    }
    draw()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw)
    ro?.observe(host)

    return () => {
      ro?.disconnect()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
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
