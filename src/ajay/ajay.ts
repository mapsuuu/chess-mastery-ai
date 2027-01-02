// Ajay's White and Ajay's Black: our trained moves, and what to do when the opponent leaves them. Training: scripts/ajay.
import { Chess } from 'chess.js'
import { fenAfter, toUci } from '../core/board.ts'
import { cpFor } from '../core/score.ts'
import { blueprintOf, type Blueprint } from '../content/blueprints.ts'
import type { Color, Line, Score, Square } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import type { Puzzle } from '../training/review.ts'

/** Everything that differs between the two openings. */
export interface Kit { me: Color; base: 'ajay' | 'ajay-black'; file: string; pdf: string; name: string; gambit: string; us: string; them: string; puzzle: string }
export const KITS: Record<Color, Kit> = {
  w: { me: 'w', base: 'ajay', file: 'data/ajay.json', pdf: 'ajay-guide.pdf', name: "Ajay's White", gambit: 'Ajay Gambit', us: 'White', them: 'Black', puzzle: 'ajay-' },
  b: { me: 'b', base: 'ajay-black', file: 'data/ajay-black.json', pdf: 'ajay-black-guide.pdf', name: "Ajay's Black", gambit: 'Ajay Black Gambit', us: 'Black', them: 'White', puzzle: 'ajayb-' },
}
export const kitOf = (opening?: string | null): Kit | undefined => Object.values(KITS).find((k) => k.base === opening)
/** White's first moves that Ajay's Black answers with e5. The others get d5 or a knight move. Checked against the book in the tests. */
const E5 = ['e4', 'c4', 'a3', 'a4', 'b3', 'b4', 'e3', 'f3', 'h3', 'Na3', 'Nh3']
/** The map for this game. Black has two: one that starts with e5, one that starts with d5. */
export const ajayMap = (k: Kit, first?: string): Blueprint => blueprintOf(k.me === 'w' ? 'ajay' : first && !E5.includes(first) ? 'ajay-black-d4' : 'ajay-black-e4')!

/** position -> [our move, score for White in hundredths, how likely the position is, games it was trained in] */
export type Book = Record<string, [string, number, number, number]>
export interface Result { name: string; win: number; draw: number; loss: number }
export interface Home { piece: string; from: string; to: string; share: number }
export interface Trap { moves: string[]; slip: string; punish: string; before: number; after: number }
/** A strong trap from the training games. `fen` is the position in which the opponent goes wrong. */
export interface BigTrap { id: string; name: string; stage: 'opening' | 'middlegame' | 'endgame'; before: string; bait: string; fen: string; slip: string; solution: string[]; avoid: string; /** Our chance to win, of 100. */ fine: number; won: number; /** How many of `tried` test opponents played a losing move here, and how many chose exactly `slip`. */ fell: number; times: number; tried: number; /** The opponent's safe moves, of all legal ones. */ safe: number; legal: number; gift: boolean; mate: number }
export interface AjayData { trained: number; book: Book; results: Result[]; homes: Home[]; traps: Trap[]; big: BigTrap[]; puzzles: Puzzle[] }

export const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
export interface Answer { uci: string; score: Score; from: 'book' | 'engine' }

export function fromBook(book: Book, fen: string): Answer | null {
  const x = book[key(fen)]
  return x ? { uci: x[0], score: { cp: x[1] }, from: 'book' } : null
}

/** The engine's best move. When we are ahead it does not walk back into a position the game already had. */
export function avoidRepeat(fen: string, lines: Line[], seen: string[], me: Color = 'w'): Line {
  const top = lines[0]
  if (cpFor(top.score, me) < 60) return top
  const old = new Set(seen.map(key))
  return lines.find((l) => cpFor(l.score, me) >= 60 && !old.has(key(fenAfter(fen, [l.uci[0]])))) ?? top
}

/** What Ajay AI plays. In the trained book it is instant; anywhere else the engine finds the answer, so every move has one. */
export async function ajayMove(engine: Engine, book: Book, fen: string, seen: string[] = [], opt: SearchOptions = {}): Promise<Answer> {
  const b = fromBook(book, fen)
  if (b) return b
  const a = await engine.analyse(fen, { depth: 16, multipv: 3, movetime: 1500, ...opt })
  const l = avoidRepeat(fen, a.lines, seen, fen.split(' ')[1] as Color)
  return { uci: l.uci[0], score: l.score, from: 'engine' }
}

/** The heart of the gambit, in our own words. Everywhere else the reason comes from the position itself. */
export function noteFor(fen: string, uci: string): string | undefined {
  const c = new Chess(fen); const n = c.moveNumber()
  if (c.turn() === 'b') {
    const other = uci === 'd7d5' ? 'e7' : uci === 'e7e5' ? 'd7' : ''
    return other && !c.get(other as Square) ? 'This is the Ajay strike. Your second centre pawn goes forward and opens the way for your pieces.' : undefined
  }
  if (n === 2 && uci === 'd2d4') return ['e5', 'c5'].some((s) => c.get(s as 'e5')?.color === 'b') ? 'This is the Ajay Gambit. You offer a pawn. If they take it, you bring out your pieces fast.' : 'Two pawns side by side in the centre. Your bishops can now come out.'
  if (n === 3 && uci === 'g1f3' && c.get('d4')?.color === 'b') return 'Do not take the pawn back yet. Bring out your knight first.'
  return undefined
}

export interface Reply { san: string; uci: string; answer: string; weight: number; cp: number }
/** The opponent's moves that were trained here, the most likely first. */
export function repliesIn(book: Book, fen: string): Reply[] {
  return new Chess(fen).moves({ verbose: true }).flatMap((m) => {
    const x = book[key(m.after)]
    return x ? [{ san: m.san, uci: toUci(m), answer: new Chess(m.after).move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4), promotion: x[0][4] }).san, weight: x[2], cp: x[1] }] : []
  }).sort((a, b) => b.weight - a.weight)
}
