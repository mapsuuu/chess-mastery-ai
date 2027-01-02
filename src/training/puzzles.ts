// Puzzle rules: which puzzle comes next, and whether an answer is right.
import { Chess } from 'chess.js'
import { exchangeGain, other, parseUci, toUci, VALUE } from '../core/board.ts'
import type { Profile } from './profile.ts'
import { strength } from './profile.ts'
import type { Puzzle } from './review.ts'
import { ROLES } from './style.ts'

export const THEMES: Record<string, string> = {
  mateIn1: 'Mate in one', mateIn2: 'Mate in two', mateIn3: 'Mate in three', mateIn4: 'Mate in four', mateIn5: 'Mate in five or more', fork: 'Forks', pin: 'Pins', skewer: 'Skewers',
  discoveredAttack: 'Discovered attacks', deflection: 'Deflection', attraction: 'Decoys', interference: 'Interference',
  intermezzo: 'In-between moves', backRankMate: 'Back-rank mates', smotheredMate: 'Smothered mates', clearance: 'Clearance',
  sacrifice: 'Sacrifices', defensiveMove: 'Defence', hangingPiece: 'Free pieces', trappedPiece: 'Trapped pieces',
  capturingDefender: 'Remove the defender', quietMove: 'Quiet moves', zugzwang: 'Zugzwang', promotion: 'Promotion',
  advancedPawn: 'Advanced pawns', pawnEndgame: 'Pawn endings', rookEndgame: 'Rook endings', queenEndgame: 'Queen endings',
  bishopEndgame: 'Bishop endings', knightEndgame: 'Knight endings', kingsideAttack: 'Kingside attack', exposedKing: 'Exposed king',
}
/** The groups shown in Puzzle Lab. */
export const SETS: Record<string, { name: string; about: string; themes: string[] }> = {
  mix: { name: 'Smart mix', about: 'Picks what you need most right now.', themes: [] },
  tactics: { name: 'Tactics', about: 'Forks, pins, skewers and more.', themes: ['fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'hangingPiece', 'trappedPiece'] },
  m1: { name: 'Mate in one', about: 'Finish the game now.', themes: ['mateIn1'] },
  m2: { name: 'Mate in two', about: 'Two moves to checkmate.', themes: ['mateIn2'] },
  m3: { name: 'Mate in three', about: 'Look a little further.', themes: ['mateIn3'] },
  m4: { name: 'Mate in four', about: 'Force the king step by step.', themes: ['mateIn4'] },
  m5: { name: 'Mate in five or more', about: 'A whole attack in your head.', themes: ['mateIn5'] },
  defence: { name: 'Defence', about: 'Find the move that holds.', themes: ['defensiveMove'] },
  positional: { name: 'Quiet moves', about: 'No check, no capture: just a strong move.', themes: ['quietMove', 'zugzwang'] },
  endgame: { name: 'Endgames', about: 'Few pieces, exact moves.', themes: ['pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame'] },
  sacrifice: { name: 'Sacrifices', about: 'Give something to get more.', themes: ['sacrifice', 'attraction', 'clearance'] },
  calculation: { name: 'Calculation', about: 'Long lines. See it all before you move.', themes: ['long', 'veryLong'] },
  own: { name: 'My mistakes', about: 'Positions from your own games.', themes: [] },
}

let cache: Promise<Puzzle[]> | null = null
export function loadPuzzles(): Promise<Puzzle[]> {
  cache ??= fetch('data/puzzles.json').then((r) => { if (!r.ok) throw new Error('The puzzle file could not be loaded.'); return r.json() as Promise<Puzzle[]> }).catch((e) => { cache = null; throw e })
  return cache
}

/** Lichess puzzles begin with the opponent's move; own puzzles begin with yours. */
export function start(p: Puzzle): { fen: string; intro: string | null; solution: string[] } {
  const ms = p.moves.split(' ')
  return p.own ? { fen: p.fen, intro: null, solution: ms } : { fen: p.fen, intro: ms[0], solution: ms.slice(1) }
}

export type Verdict = 'wrong' | 'right' | 'solved'
/** `step` counts through the solution; even steps are the player's. Any checkmate is accepted. */
export function check(fen: string, solution: string[], step: number, uci: string): Verdict {
  const c = new Chess(fen)
  c.move(parseUci(uci))
  if (c.isCheckmate()) return 'solved'
  if (uci !== solution[step]) return 'wrong'
  return step >= solution.length - 1 ? 'solved' : 'right'
}

/** What the first move gives up. Used for the queen and exchange sacrifice lessons. */
export function sacrificeOf(p: Puzzle): 'queen' | 'exchange' | 'piece' | null {
  const { fen, intro, solution } = start(p)
  const c = new Chess(fen)
  if (intro) c.move(parseUci(intro))
  const m = c.move(parseUci(solution[0]))
  const reply = solution[1] && parseUci(solution[1])
  if (!reply || reply.to !== m.to) return null
  const got = m.captured ? VALUE[m.captured] : 0
  if (exchangeGain(c.fen(), m.to, other(m.color)) - got < 1) return null
  if (m.piece === 'q' && got < 9) return 'queen'
  if (m.piece === 'r' && got === 3) return 'exchange'
  return VALUE[m.piece] - got >= 2 ? 'piece' : null
}

/** Weak themes and themes not seen yet come first; mastered ones only now and then. */
export function needOf(profile: Profile, theme: string): number {
  const s = strength(profile.skills[theme])
  const fits = profile.role && ROLES[profile.role].themes.includes(theme) ? 2 : 1
  return (s === null ? 55 : 100 - s + 5) * fits
}

export function choosePuzzle(all: Puzzle[], profile: Profile, themes: string[], skip: Set<string>, rnd: () => number = Math.random): Puzzle | null {
  const recent = new Set(profile.attempts.slice(-300).map((a) => a.id))
  let wanted = themes
  if (!wanted.length) {
    const beginner = profile.attempts.length < 15
    const pool = (beginner ? ['mateIn1', 'hangingPiece', 'fork', 'pin'] : Object.keys(THEMES)).map((t) => ({ t, w: needOf(profile, t) }))
    let x = rnd() * pool.reduce((s, p) => s + p.w, 0)
    wanted = [(pool.find((p) => (x -= p.w) <= 0) ?? pool[0]).t]
  }
  const fits = all.filter((p) => !skip.has(p.id) && p.themes.some((t) => wanted.includes(t)))
  const fresh = fits.filter((p) => !recent.has(p.id))
  const list = (fresh.length ? fresh : fits).toSorted((a, b) => Math.abs(a.rating - profile.puzzleLevel) - Math.abs(b.rating - profile.puzzleLevel)).slice(0, 12)
  return list.length ? list[Math.floor(rnd() * list.length)] : null
}

export const playerColor = (p: Puzzle) => { const c = new Chess(p.fen); return p.own ? c.turn() : other(c.turn()) }
export { toUci }
