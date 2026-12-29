import { FACT_TITLES } from './cities.ts'
import type { CityData, Layer } from './types.ts'

const name = (key: string) => key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

/** The layers, then the city-wide facts, which are credited the same way. */
const entries = (data: CityData): [string, string, Layer][] => [
  ...Object.entries(data.layers).map(([key, layer]): [string, string, Layer] => [key, name(key), layer]),
  ...Object.entries(data.city_facts ?? {}).map(([key, fact]): [string, string, Layer] => [`fact-${key}`, `About the city: ${FACT_TITLES[key as keyof typeof FACT_TITLES].toLowerCase()}`, fact]),
]

/** Every layer's source and terms, as the city file states them. */
export default function Credits({ data, open, onToggle }: { data: CityData; open: boolean; onToggle: (open: boolean, bar: HTMLElement) => void }) {
  return (
    <details className="rl-credits" open={open} onToggle={(e) => e.currentTarget.open !== open && onToggle(e.currentTarget.open, e.currentTarget)}>
      <summary>
        <h2>Data and credits: {data.city.name}</h2>
      </summary>
      <h3 className="rl-subheading">The map</h3>
      <ul className="rl-map-credits">
        <li>
          Background map: <a href="https://openfreemap.org">OpenFreeMap</a>, © <a href="https://openmaptiles.org">OpenMapTiles</a>.
        </li>
        <li>
          Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, available under the Open Database License, as are the
          parts derived from it.
        </li>
        <li>
          Terrain shading:{' '}
          <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Mapzen Terrain Tiles</a>. {data.layers.elevation.credit}
        </li>
      </ul>
      <h3 className="rl-subheading">The figures</h3>
      {data.layers.school_results?.available && <p className="rl-note">School ranks and positions are calculated by (re)Locate from the results credited under “School results”. The publisher does not make or endorse them.</p>}
      <div className="rl-credit-grid">
        {entries(data).map(([key, title, layer]) => (
          <article key={key} className="rl-credit">
            <h3>
              {title}
              {!layer.available && <span className="rl-flag"> not included</span>}
            </h3>
            <dl>
              <dt>Source</dt>
              <dd>{layer.source ?? '—'}</dd>
              <dt>Year</dt>
              <dd>{layer.year ?? '—'}</dd>
              <dt>License</dt>
              <dd>{layer.licence ?? '—'}</dd>
              <dt>Credit</dt>
              <dd>{layer.credit ?? '—'}</dd>
              <dt>Link</dt>
              <dd>{!layer.url ? '—' : layer.url.includes('{') ? layer.url : <a href={layer.url}>{layer.url}</a>}</dd>
              <dt>Terms</dt>
              <dd>{layer.terms}</dd>
              {layer.note && (
                <>
                  <dt>Note</dt>
                  <dd>{layer.note}</dd>
                </>
              )}
            </dl>
          </article>
        ))}
      </div>
    </details>
  )
}
