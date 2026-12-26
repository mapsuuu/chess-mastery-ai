// One-series line chart with a hover read-out and a table for screen readers and exact values.
import { useState } from 'react'
export interface Point { label: string; value: number; note?: string }

export function LineChart({ points, title, unit = '', min = 0, max = 100, mid, onPick, at, dots = true }: { points: Point[]; title: string; unit?: string; min?: number; max?: number; mid?: number; onPick?: (i: number) => void; at?: number | null; dots?: boolean }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return null
  const W = 640; const H = 170; const L = 34; const R = 12; const T = 12; const B = 12
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B)
  const ticks = mid === undefined ? [min, (min + max) / 2, max] : [min, mid, max]
  const near = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (points.length - 1)))) }
  const sel = hover ?? at ?? null
  const p = sel === null ? null : points[sel]
  return (
    <figure className="chart">
      <figcaption><b>{title}</b><span className="muted small" aria-live="polite">{p ? `${p.label}: ${Math.round(p.value)}${unit}${p.note ? `, ${p.note}` : ''}` : onPick ? 'Tap the line to jump to a move.' : ' '}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. From ${Math.round(points[0].value)}${unit} to ${Math.round(points.at(-1)!.value)}${unit}.`} onPointerMove={(e) => setHover(near(e))} onPointerLeave={() => setHover(null)} onClick={(e) => onPick?.(near(e as unknown as React.PointerEvent<SVGSVGElement>))} style={{ cursor: onPick ? 'pointer' : undefined }}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 7} y={y(t) + 4} textAnchor="end">{Math.round(t)}</text></g>)}
        {sel !== null && <line x1={x(sel)} x2={x(sel)} y1={T} y2={H - B} className="cross" />}
        <polyline points={points.map((q, i) => `${x(i)},${y(q.value)}`).join(' ')} className="series" />
        {points.map((q, i) => (i === sel || (dots && points.length <= 24)) && <circle key={i} cx={x(i)} cy={y(q.value)} r={i === sel ? 6 : 4} className="dot" />)}
      </svg>
      <details className="small"><summary className="muted">Show as a table</summary><table><tbody>{points.map((q, i) => <tr key={i}><td>{q.label}</td><td className="num">{Math.round(q.value)}{unit}</td></tr>)}</tbody></table></details>
    </figure>
  )
}
