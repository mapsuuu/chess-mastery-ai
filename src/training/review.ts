// Goes through a finished game with the engine, and turns mistakes into lessons and puzzles.
import { Chess } from 'chess.js'
import { parseUci, toUci } from '../core/board.ts'
import { cpFor, winChance } from '../core/score.ts'
import { phase, structure } from '../core/structure.ts'
import type { Color, Quality } from '../core/types.ts'
import { assessMove, type Assessment } from '../coach/assess.ts'
import { offered } from '../coach/sacrifice.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import type { Habit, MistakeEvent, MoveNote, SavedGame } from './profile.ts'

export function habitOf(a: Assessment): Habit {
  if (a.motifs.includes('removing the defender')) return 'removing the defender'
  const first = a.motifs.find((m) => m !== 'hanging piece') ?? a.motifs[0]
  if (first) return first
  if (a.headline.includes('forced checkmate')) return 'missed mate'
  if (a.headline.includes('chance to win')) return 'missed win'
  return phase(a.fen) === 'opening' && structure(a.fen, a.me).undeveloped.length >= 2 ? 'slow development' : 'weak position'
}

const samePosition = (a: string, b: string) => a.split(' ').slice(0, 4).join(' ') === b.split(' ').slice(0, 4).join(' ')

/** Gives two points or more, loses nothing by engine count, and the game was not already decided. */
function brilliant(a: Assessment): boolean {
  const was = cpFor(a.bestScore, a.me)
  return a.loss < 1 && offered(a.fen, a.uci) >= 2 && cpFor(a.score, a.me) >= -50 && (was < 600 || a.score.mate !== undefined)
}

export function plies(pgn: string): { before: string; uci: string; san: string }[] {
  const c = new Chess()
  c.loadPgn(pgn)
  return c.history({ verbose: true }).map((m) => ({ before: m.before, uci: toUci(m), san: m.san }))
}

export async function reviewGame(engine: Engine, g: SavedGame, seconds: (number | undefined)[] = [], opt: SearchOptions & { onProgress?: (done: number, all: number) => void } = {}): Promise<{ review: NonNullable<SavedGame['review']>; mistakes: MistakeEvent[] }> {
  const mine = plies(g.pgn).map((m, ply) => ({ ...m, ply })).filter((m) => (new Chess(m.before).turn() as Color) === g.me)
  const notes: MoveNote[] = []
  const mistakes: MistakeEvent[] = []
  for (const [i, m] of mine.entries()) {
    const known = g.seen?.find((x) => x.uci === m.uci && samePosition(x.fen, m.before))
    const quick = known ?? await assessMove(engine, m.before, m.uci, { depth: opt.depth ?? 11, signal: opt.signal })
    // A possible mistake gets the same full check as the live coach, so both tell the same story.
    const a = known || quick.severity === 'none' || opt.depth ? quick : await assessMove(engine, m.before, m.uci, { signal: opt.signal })
    const ph = phase(m.before)
    notes.push({ ply: m.ply, san: m.san, uci: m.uci, before: m.before, quality: a.quality, loss: a.loss, accuracy: a.accuracy, phase: ph, headline: a.headline, ...(a.kind && { kind: a.kind }), best: a.best?.san[0] ?? '', bestLine: a.best?.san.slice(0, 8) ?? [], seconds: seconds[m.ply], score: a.score, ...(a.severity !== 'none' && { full: a }), ...(brilliant(a) && { brilliant: true }), ...(a.severity !== 'none' && a.claims.some((c) => c.lesson) && { idea: a.claims.find((c) => c.lesson)!.lesson }) })
    if (a.severity === 'danger' && a.best) mistakes.push({ at: g.at, game: g.id, ply: m.ply, fen: m.before, played: m.uci, best: a.best.uci[0], bestLine: a.best.uci.slice(0, 5), habit: habitOf(a), phase: ph, loss: a.loss, seconds: seconds[m.ply], square: parseUci(m.uci).to })
    opt.onProgress?.(i + 1, mine.length)
  }
  const mean = (xs: MoveNote[]) => (xs.length ? Math.round(xs.reduce((s, n) => s + n.accuracy, 0) / xs.length) : 0)
  const counts: Record<Quality, number> = { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
  for (const n of notes) counts[n.quality]++
  const byPhase: NonNullable<SavedGame['review']>['byPhase'] = {}
  for (const ph of ['opening', 'middlegame', 'endgame'] as const) { const xs = notes.filter((n) => n.phase === ph); if (xs.length) byPhase[ph] = mean(xs) }
  return { review: { accuracy: mean(notes), notes, byPhase, counts }, mistakes }
}

export interface Puzzle { id: string; fen: string; moves: string; rating: number; themes: string[]; own?: boolean }

/**
 * Makes a puzzle from a real mistake. Accepted only when a deeper search finds exactly one clearly best move,
 * so the solution is never open to argument. Returns null otherwise.
 */
export async function puzzleFrom(engine: Engine, m: MistakeEvent, opt: SearchOptions = {}): Promise<Puzzle | null> {
  const a = await engine.analyse(m.fen, { depth: 16, multipv: 2, ...opt })
  const me = new Chess(m.fen).turn()
  const [x, y] = a.lines
  if (!x || cpFor(x.score, me) < -300) return null
  const gap = y ? winChance(x.score, me) - winChance(y.score, me) : 100
  if (gap < 12) return null
  return { id: `own-${m.game}-${m.ply}`, fen: m.fen, moves: x.uci[0], rating: 900, themes: [m.habit], own: true }
}
