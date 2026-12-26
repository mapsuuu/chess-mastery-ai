// Turns engine scores into winning chances, move labels and plain words.
import type { Color, Quality, Score } from './types.ts'

/** Winning chance (0-100) for `side`. Formula published by Lichess, based on real games. */
export function winChance(s: Score, side: Color): number {
  let white: number
  if (s.mate !== undefined) white = s.mate > 0 ? 100 : 0
  else white = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, s.cp ?? 0)))) - 1)
  return side === 'w' ? white : 100 - white
}

/** Score in centipawns for `side`; mates become very large numbers so they sort correctly. */
export function cpFor(s: Score, side: Color): number {
  const v = s.mate !== undefined ? Math.sign(s.mate || 1) * (100000 - Math.abs(s.mate) * 100) : s.cp ?? 0
  return side === 'w' ? v : -v
}

/** Label from lost winning chance, in percentage points. */
export function quality(loss: number): Quality {
  if (loss < 1) return 'best'
  if (loss < 5) return 'good'
  if (loss < 10) return 'inaccuracy'
  if (loss < 15) return 'mistake'
  return 'blunder'
}

/** Accuracy (0-100) of one move, from lost winning chance. Lichess formula. */
export const moveAccuracy = (loss: number) =>
  Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669))

/** Always from White's side, the way chess books print it. */
export function scoreText(s: Score): string {
  if (s.mate !== undefined) return `${s.mate < 0 ? '-' : ''}M${Math.abs(s.mate)}`
  const v = (s.cp ?? 0) / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}

export function scoreWords(s: Score, side: Color): string {
  if (s.mate !== undefined) {
    const mine = s.mate > 0 === (side === 'w')
    const n = Math.abs(s.mate)
    return mine ? `you have a forced checkmate in ${n}` : `your opponent has a forced checkmate in ${n}`
  }
  const v = cpFor(s, side)
  const a = Math.abs(v)
  if (a < 50) return 'the position is about equal'
  const who = v > 0 ? 'you are' : 'your opponent is'
  if (a < 100) return `${who} slightly better`
  if (a < 250) return `${who} clearly better`
  return `${who} winning`
}
