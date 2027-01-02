// Honest verdicts for sacrifices. A move is only called brilliant when the engine confirms it.
import { Chess } from 'chess.js'
import { exchangeGain, other, parseUci, VALUE } from '../core/board.ts'
import { cpFor, scoreText, winChance } from '../core/score.ts'
import type { Color, Score } from '../core/types.ts'

/** Points of material the move offers at once (0 when it offers nothing). */
export function offered(fen: string, uci: string): number {
  const c = new Chess(fen)
  const m = c.move(parseUci(uci))
  if (c.isGameOver()) return 0
  return Math.max(0, exchangeGain(c.fen(), m.to, other(m.color)) - (m.captured ? VALUE[m.captured] : 0))
}

export type Label = 'brilliant' | 'sound' | 'playable' | 'risky'
export const LABELS: Record<Label, string> = { brilliant: 'Brilliant, and the engine confirms it', sound: 'Sound', playable: 'Playable, with practical chances', risky: 'Risky by engine standards' }
export interface Verdict { label: Label; text: string }

/** `best` holds the engine's top moves before the move; `after` is the score once it was played. */
export function verdict(side: Color, san: string, best: { san: string[]; score: Score }[], after: Score): Verdict {
  const top = best[0]
  const isBest = top.san[0] === san
  const loss = isBest ? 0 : Math.max(0, winChance(top.score, side) - winChance(after, side))
  const now = winChance(after, side)
  const second = best.find((b) => b.san[0] !== san)
  const gap = second ? now - winChance(second.score, side) : 100
  const mates = after.mate !== undefined && cpFor(after, side) > 0
  const num = scoreText(after)
  if (mates) return { label: gap >= 10 ? 'brilliant' : 'sound', text: after.mate && Math.abs(after.mate) > 0 ? `The engine confirms a forced checkmate (${num}).` : 'It is checkmate.' }
  if (loss < 2 && now >= 45) return gap >= 10
    ? { label: 'brilliant', text: `The engine agrees (${num}), and every other move is clearly weaker.` }
    : { label: 'sound', text: `The engine agrees that this works (${num}). ${second ? `${second.san[0]} was about as good.` : ''}`.trim() }
  if (loss < 10) return { label: 'playable', text: `The engine slightly prefers ${top.san[0]} (${scoreText(top.score)}), and gives ${num} after ${san}.` }
  return { label: 'risky', text: `The engine prefers ${top.san[0]} (${scoreText(top.score)}). After ${san} it gives ${num}, so exact defence should have been rewarded.` }
}
