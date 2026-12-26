// Rules for a game in progress. Pure functions: a game goes in, a new game comes out.
import { Chess } from 'chess.js'
import { other, parseUci, toUci } from '../core/board.ts'
import type { Color } from '../core/types.ts'
import type { Level, Style } from '../opponent/opponent.ts'
import type { SavedGame } from '../training/profile.ts'
import type { LiveGame } from './state.ts'

export function newGame(o: { me: Color; level: Level; style: Style; clock: number; startFen?: string | null; opening?: string | null }): LiveGame {
  return { id: `g${Date.now().toString(36)}`, at: Date.now(), pgn: '', startFen: o.startFen ?? null, me: o.me, level: o.level, style: o.style, clock: o.clock, left: { w: o.clock * 60000, b: o.clock * 60000 }, seconds: [], opening: o.opening ?? null, warned: 0, undone: 0 }
}
export function chessOf(g: LiveGame): Chess {
  const c = g.startFen ? new Chess(g.startFen) : new Chess()
  if (g.pgn) c.loadPgn(g.pgn)
  return c
}
export function withMove(g: LiveGame, uci: string, ms?: number): LiveGame {
  const c = chessOf(g)
  const mover = c.turn()
  c.move(parseUci(uci))
  const seconds = [...g.seconds]
  seconds[c.history().length - 1] = ms === undefined ? undefined : Math.round(ms / 100) / 10
  return { ...g, pgn: c.pgn(), seconds, left: g.clock && ms !== undefined ? { ...g.left, [mover]: Math.max(0, g.left[mover] - ms) } : g.left }
}
/** Goes back `n` half-moves and also returns the moves taken back, newest last. */
export function takeBack(g: LiveGame, n: number): { game: LiveGame; undone: string[] } {
  const c = chessOf(g)
  const undone: string[] = []
  for (let i = 0; i < n; i++) { const m = c.undo(); if (!m) break; undone.unshift(toUci(m)) }
  const left = c.history().length
  return { game: { ...g, pgn: left ? c.pgn() : '', seconds: g.seconds.slice(0, left), undone: g.undone + 1 }, undone }
}
export interface Ending { result: SavedGame['result']; reason: string }
export function endingOf(c: Chess): Ending | null {
  if (!c.isGameOver()) return null
  if (c.isCheckmate()) return { result: c.turn() === 'w' ? '0-1' : '1-0', reason: 'checkmate' }
  if (c.isStalemate()) return { result: '1/2-1/2', reason: 'stalemate: the side to move has no legal move and is not in check' }
  if (c.isInsufficientMaterial()) return { result: '1/2-1/2', reason: 'not enough pieces left to give checkmate' }
  if (c.isThreefoldRepetition()) return { result: '1/2-1/2', reason: 'the same position came up three times' }
  return { result: '1/2-1/2', reason: 'fifty moves without a capture or a pawn move' }
}
export const winFor = (c: Color): SavedGame['result'] => (c === 'w' ? '1-0' : '0-1')
export function finish(g: LiveGame, e: Ending, opening: string): SavedGame {
  const c = chessOf(g)
  c.setHeader('White', g.both || g.me === 'w' ? 'You' : `Chess Mastery AI (${g.level})`)
  c.setHeader('Black', g.both || g.me === 'b' ? 'You' : `Chess Mastery AI (${g.level})`)
  c.setHeader('Result', e.result)
  c.setHeader('Date', new Date(g.at).toISOString().slice(0, 10).replaceAll('-', '.'))
  return { id: g.id, at: g.at, pgn: c.pgn(), result: e.result, reason: e.reason, me: g.me, level: g.level, style: g.style, opening, plies: c.history().length, ...(g.mixed && { mixed: true }), ...(g.seen?.length && { seen: g.seen }) }
}
/** You take over the other colour, and the computer takes yours. */
export const switchSides = (g: LiveGame): LiveGame => ({ ...g, me: other(g.me), both: null, mixed: true })
/** While you move for both colours, "me" is always the side to move. */
export const follow = (g: LiveGame): LiveGame => (g.both ? { ...g, me: chessOf(g).turn() } : g)
export const playBoth = (g: LiveGame): LiveGame => (g.both ? { ...g, both: null } : follow({ ...g, both: g.me, mixed: true }))
export const foe = (g: LiveGame) => other(g.me)
