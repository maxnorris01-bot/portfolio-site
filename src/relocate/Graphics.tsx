// The profile's graphics, in inline SVG and CSS. Every one is beside its value in words, so the drawings themselves are hidden
// from screen readers, and none relies on colour alone.
import type { Histogram } from './distribution.ts'

const width = (value: number, max: number) => ({ width: `${max > 0 ? Math.min(100, (100 * value) / max) : 0}%` })

/** The fold mark on the priorities' heading. */
export function Icon({ name }: { name: 'chevron' }) {
  return (
    <svg className={`rl-icon rl-icon-${name}`} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Every block group's figure as bars, this one's in colour and the median dashed. No end of it is better. */
export function Bars({ shape, here, median, colour }: { shape: Histogram; here: number | null; median: number | null; colour: string }) {
  const most = Math.max(...shape.counts)
  const mine = here === null ? -1 : shape.bin(here)
  const step = 240 / shape.counts.length
  return (
    <svg className="rl-hist" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {shape.counts.map((n, i) => {
        // A bar with anything in it shows, and this block group's is tall enough to find.
        const tall = n ? Math.max(i === mine ? 6 : 3, (36 * n) / most) : 0
        return <rect key={i} className={i === mine ? 'is-here' : undefined} x={i * step} y={36 - tall} width={step * 0.8} height={tall} rx="2" fill={i === mine ? colour : '#dcdbd3'} />
      })}
      {median !== null && <path className="rl-mid" d={`M${(240 * shape.at(median)).toFixed(1)} 0V38`} stroke="#4a5568" strokeWidth="1.5" strokeDasharray="3 3" />}
    </svg>
  )
}

/** One bar in two parts: the first solid, the second hatched, each named with its value. */
export function Split({ parts }: { parts: { label: string; value: number; text: string }[] }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0)
  return (
    <div className="rl-split">
      {total > 0 && (
        <span className="rl-track" aria-hidden="true">
          {parts.map((p, i) => (
            <i key={p.label} className={i ? 'is-second' : 'is-first'} style={width(p.value, total)} />
          ))}
        </span>
      )}
      <ul>
        {parts.map((p, i) => (
          <li key={p.label}>
            <i className={i ? 'is-second' : 'is-first'} aria-hidden="true" />
            {p.label} <span className="rl-value">{p.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Walking distance: rings at 500 m and 1 km to scale, the one that applies filled round by the share of residents in reach. */
export function Rings({ metres, share }: { metres: 500 | 1000; share: number }) {
  return (
    <svg className="rl-rings" viewBox="-68 -68 136 136" width="136" height="136" aria-hidden="true" focusable="false" data-share={Math.round(share * 100)}>
      {[500, 1000].map((m) => (
        <circle key={m} className={m === metres ? 'rl-ring-track' : 'rl-ring-guide'} r={m / 16} />
      ))}
      {share > 0 && <circle className="rl-ring-reach" r={metres / 16} pathLength="100" strokeDasharray={`${share * 100} 100`} transform="rotate(-90)" />}
      <circle className="rl-ring-home" r="4" />
      <text y="-9" textAnchor="middle">
        500 m
      </text>
      <text y="-42" textAnchor="middle">
        1 km
      </text>
    </svg>
  )
}

/** One mark for every school with a city rank at this level, best on the right, with this school's standing out. */
export function RankMarks({ rank, of }: { rank: number | null; of: number }) {
  const x = (r: number) => (of > 1 ? (100 * (of - r)) / (of - 1) : 50)
  return (
    <span className="rl-marks" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => i + 1).map((r) => (
        <i key={r} className={r === rank ? 'is-this' : undefined} style={{ left: `${x(r)}%` }} />
      ))}
    </span>
  )
}

/** One share of residents as a bar in a single neutral colour. */
export function ShareBar({ label, share, text }: { label: string; share: number | null; text: string }) {
  return (
    <li className="rl-bar-row">
      <span>{label}</span>
      <span className="rl-value">{text}</span>
      <span className="rl-track" aria-hidden="true">
        <i className="is-plain" style={width(share ?? 0, 1)} />
      </span>
    </li>
  )
}
