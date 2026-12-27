import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Box } from './geo.ts'
import { CityMap, type Insets } from './map.ts'
import type { Preview } from './mapstyle.ts'
import type { CityData } from './types.ts'

export type MapHandle = { visibleBox: () => Box }
/** A neighborhood to zoom to, or a block group to bring into view. A new object each time it is asked for. */
export type Focus = { neighborhood: string; area?: number } | { area: number }

type Props = {
  data: CityData
  colours: string[]
  hatched: boolean[]
  /** How much of the map the panels cover, in px from each side. */
  insets: () => Insets
  selected: number | null
  focus: Focus | null
  /** The searched region, or null for the whole city. */
  region: Box | null
  preview: Preview
  onPick: (index: number | null) => void
  onMoved: () => void
  /** The text of the hover label for an area. */
  describe: (index: number) => string
  mapRef: RefObject<MapHandle | null>
}

const TROUBLE = { background: 'background map', terrain: 'terrain shading' }

export default function MapView({ data, colours, hatched, insets, selected, focus, region, preview, onPick, onMoved, describe, mapRef }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const below = useRef<HTMLDivElement>(null)
  const map = useRef<CityMap | null>(null)
  const callbacks = useRef({ onPick, onMoved, insets })
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null)
  const [trouble, setTrouble] = useState<(keyof typeof TROUBLE)[]>([])
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    callbacks.current = { onPick, onMoved, insets }
  }, [onPick, onMoved, insets])

  useEffect(() => {
    try {
      const created = new CityMap(
        host.current!,
        below.current!,
        data,
        {
          pick: (index) => callbacks.current.onPick(index),
          hover: (index, x, y) => setHover(index === null ? null : { index, x, y }),
          moved: () => callbacks.current.onMoved(),
          ready: () => setReady(true),
          trouble: (what) => setTrouble((all) => (all.includes(what) ? all : [...all, what])),
        },
        () => callbacks.current.insets(),
      )
      map.current = created
      mapRef.current = { visibleBox: () => created.visibleBox() }
    } catch (error) {
      console.warn(error)
      // The browser has no WebGL: an external system's state, known only once the map is made.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true)
    }
    return () => {
      map.current?.dispose()
      map.current = null
      mapRef.current = null
    }
  }, [data, mapRef])

  useEffect(() => {
    map.current?.show(colours, hatched)
  }, [data, colours, hatched])

  useEffect(() => {
    map.current?.select(selected)
  }, [data, selected])

  useEffect(() => {
    map.current?.showRegion(region)
  }, [data, region])

  useEffect(() => {
    map.current?.point(preview)
  }, [data, preview])

  // After the profile panel is on the page, so that the view keeps clear of it.
  useEffect(() => {
    if (!focus) return
    if ('neighborhood' in focus) map.current?.fitNeighborhood(focus.neighborhood, focus.area)
    else map.current?.reveal(focus.area)
  }, [data, focus])

  return (
    <>
      <div ref={host} className="rl-canvas" />
      <div ref={below} className="rl-attrib" />
      {!ready && !failed && (
        <p className="rl-waiting" role="status">
          Coloring the map…
        </p>
      )}
      {failed && <p className="rl-gap rl-nomap">The map needs WebGL, which this browser does not provide. The list and profiles still work.</p>}
      {trouble.length > 0 && (
        <p className="rl-trouble" role="status">
          Could not load the {trouble.map((what) => TROUBLE[what]).join(' or the ')}. The outlines still show.
        </p>
      )}
      {hover && data.areas[hover.index] && (
        <div className="rl-tip" style={{ left: hover.x, top: hover.y }}>
          {describe(hover.index)}
        </div>
      )}
    </>
  )
}
