// The Ajay Gambit: White's trained moves, and what to do when Black leaves them. Training: scripts/ajay.
import { Chess } from 'chess.js'
import { fenAfter, toUci } from '../core/board.ts'
import { cpFor } from '../core/score.ts'
import type { Line, Score } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import type { Puzzle } from '../training/review.ts'

/** position -> [White's move, score for White in hundredths, how likely the position is, games it was trained in] */
export type Book = Record<string, [string, number, number, number]>
export interface Result { name: string; win: number; draw: number; loss: number }
export interface Home { piece: string; from: string; to: string; share: number }
export interface Trap { moves: string[]; slip: string; punish: string; before: number; after: number }
/** A strong trap from the training games. `fen` is the position in which Black goes wrong. */
export interface BigTrap { id: string; name: string; stage: 'opening' | 'middlegame' | 'endgame'; before: string; bait: string; fen: string; slip: string; solution: string[]; avoid: string; /** White's chance to win, of 100. */ fine: number; won: number; /** How many of `tried` test opponents played a losing move here, and how many chose exactly `slip`. */ fell: number; times: number; tried: number; /** Black's safe moves, of all legal ones. */ safe: number; legal: number; gift: boolean; mate: number }
export interface AjayData { trained: number; book: Book; results: Result[]; homes: Home[]; traps: Trap[]; big: BigTrap[]; puzzles: Puzzle[] }

export const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
export interface Answer { uci: string; score: Score; from: 'book' | 'engine' }

export function fromBook(book: Book, fen: string): Answer | null {
  const x = book[key(fen)]
  return x ? { uci: x[0], score: { cp: x[1] }, from: 'book' } : null
}

/** The engine's best move. When White is ahead it does not walk back into a position the game already had. */
export function avoidRepeat(fen: string, lines: Line[], seen: string[]): Line {
  const top = lines[0]
  if (cpFor(top.score, 'w') < 60) return top
  const old = new Set(seen.map(key))
  return lines.find((l) => cpFor(l.score, 'w') >= 60 && !old.has(key(fenAfter(fen, [l.uci[0]])))) ?? top
}

/** What Ajay AI plays as White. In the trained book it is instant; anywhere else the engine finds the answer, so every Black move has one. */
export async function ajayMove(engine: Engine, book: Book, fen: string, seen: string[] = [], opt: SearchOptions = {}): Promise<Answer> {
  const b = fromBook(book, fen)
  if (b) return b
  const a = await engine.analyse(fen, { depth: 16, multipv: 3, movetime: 1500, ...opt })
  const l = avoidRepeat(fen, a.lines, seen)
  return { uci: l.uci[0], score: l.score, from: 'engine' }
}

/** The heart of the gambit, in our own words. Everywhere else the reason comes from the position itself. */
export function noteFor(fen: string, uci: string): string | undefined {
  const c = new Chess(fen); const n = c.moveNumber()
  if (n === 2 && uci === 'd2d4') return ['e5', 'c5'].some((s) => c.get(s as 'e5')?.color === 'b') ? 'This is the Ajay Gambit. You offer a pawn. If they take it, you bring out your pieces fast.' : 'Two pawns side by side in the centre. Your bishops can now come out.'
  if (n === 3 && uci === 'g1f3' && c.get('d4')?.color === 'b') return 'Do not take the pawn back yet. Bring out your knight first.'
  return undefined
}

export interface Reply { san: string; uci: string; answer: string; weight: number; cp: number }
/** Black's answers that were trained here, the most likely first. */
export function repliesIn(book: Book, fen: string): Reply[] {
  return new Chess(fen).moves({ verbose: true }).flatMap((m) => {
    const x = book[key(m.after)]
    return x ? [{ san: m.san, uci: toUci(m), answer: new Chess(m.after).move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4), promotion: x[0][4] }).san, weight: x[2], cp: x[1] }] : []
  }).sort((a, b) => b.weight - a.weight)
}
