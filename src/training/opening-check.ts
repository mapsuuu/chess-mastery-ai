// Measures an opening: how much each of your own moves gives away. Your opponent's mistakes do not count for you.
import { Chess } from 'chess.js'
import { fenAfter } from '../core/board.ts'
import { scoreText, winChance } from '../core/score.ts'
import type { Color, Line } from '../core/types.ts'
import type { Engine } from '../engine/engine.ts'

export interface MoveCheck { ply: number; san: string; loss: number; best: string }
export interface OpeningCheck { lost: number; moves: MoveCheck[]; win: number; score: string; next: string | null; line: string[] }
/** Smaller differences are only noise in the engine's numbers. */
const NOISE = 1

export async function checkOpening(engine: Engine, san: string[], side: Color, opt: { depth?: number; signal?: AbortSignal; seen?: Map<string, Line | null> } = {}): Promise<OpeningCheck> {
  const { depth = 14, signal, seen = new Map<string, Line | null>() } = opt
  const start = new Chess().fen()
  const lines: (Line | null)[] = []
  for (let i = 0; i <= san.length; i++) {
    const fen = fenAfter(start, san.slice(0, i))
    if (!seen.has(fen)) seen.set(fen, (await engine.analyse(fen, { depth, signal })).lines[0] ?? null)
    lines.push(seen.get(fen)!)
  }
  const end = new Chess(fenAfter(start, san))
  const win = (i: number) => { const l = lines[i]; return l ? winChance(l.score, side) : end.isCheckmate() ? (end.turn() === side ? 0 : 100) : 50 }
  const moves: MoveCheck[] = []
  for (let i = side === 'w' ? 0 : 1; i < san.length; i += 2) {
    const loss = lines[i]!.san[0] === san[i] ? 0 : Math.max(0, win(i) - win(i + 1))
    moves.push({ ply: i, san: san[i], loss: loss < NOISE ? 0 : loss, best: lines[i]!.san[0] })
  }
  const last = lines[san.length]
  return { lost: moves.reduce((s, m) => s + m.loss, 0), moves, win: win(san.length), score: last ? scoreText(last.score) : '', next: last?.san[0] ?? null, line: last?.san ?? [] }
}
