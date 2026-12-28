// The fingerprint: a small wheel of one petal per priority, in the measure's colour, longer the better its percentile ranking,
// with the score in the middle. A priority left out, or without a figure, is a dashed outline, so neither reads as a short petal.
// The wheel has no key: each petal carries its own label, and the rows below give the figures.
import { UNRANKED_EDGE } from './mapstyle.ts'
import { inkOn } from './palette.ts'
import { petalText, sector, SPREAD } from './petals.ts'
import type { Petal } from './scoring.ts'

const [INNER, SHORTEST, FULL] = [25, 27, 39]

export default function Fingerprint({ petals, score, colour }: { petals: Petal[]; score: number | null; colour: string }) {
  const step = 360 / petals.length
  const shown = score === null ? '–' : score.toFixed(1)
  return (
    <svg className="rl-ring" viewBox="-40 -40 80 80" role="group" aria-label={score === null ? 'Not ranked' : `Score ${shown} out of 100`}>
      {petals.map((p, i) => (
        <path
          key={p.id}
          role="img"
          aria-label={`${p.label}: ${p.state === 'value' ? `percentile ranking ${petalText(p)}` : petalText(p)}`}
          className={`rl-petal is-${p.state}`}
          style={p.state === 'value' ? { fill: p.colour } : { stroke: p.colour }}
          d={sector(INNER, p.state === 'value' ? SHORTEST + p.good! * (FULL - SHORTEST) : FULL, i * step + step / 2, step * SPREAD)}
        />
      ))}
      <circle r="23" fill={colour} stroke={score === null ? UNRANKED_EDGE : undefined} />
      <text className="rl-print-score" y="5" textAnchor="middle" fill={inkOn(colour)}>
        {shown}
      </text>
    </svg>
  )
}
