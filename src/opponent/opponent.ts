// Chooses the opponent's move. Level = how strong. Style = what it likes. They are independent.
import { Chess } from 'chess.js'
import { balance, exchangeGain, fenAfter, fileOf, other, parseUci, rankOf, VALUE } from '../core/board.ts'
import { cpFor } from '../core/score.ts'
import { structure } from '../core/structure.ts'
import type { Line } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'

export type Level = 'casual' | 'challenging' | 'hard'
export type Style = 'balanced' | 'attacker' | 'positional' | 'defender' | 'sacrificer'

export const LEVELS: Record<Level, { name: string; about: string; depth: number; multipv: number; movetime: number; slack: number; slipChance: number; slip: [number, number] }> = {
  casual: { name: 'Casual', about: 'Friendly. Makes small, controlled mistakes so you can practise punishing them.', depth: 5, multipv: 24, movetime: 500, slack: 90, slipChance: 0.45, slip: [90, 420] },
  challenging: { name: 'Challenging', about: 'Plays sensibly and punishes careless moves. Slips now and then.', depth: 9, multipv: 12, movetime: 900, slack: 40, slipChance: 0.2, slip: [70, 220] },
  hard: { name: 'Hard', about: 'Calculates deeply and gives almost nothing away.', depth: 17, multipv: 3, movetime: 1800, slack: 8, slipChance: 0, slip: [0, 0] },
}

export const STYLES: Record<Style, { name: string; about: string }> = {
  balanced: { name: 'Balanced', about: 'Plays the position, with no special taste.' },
  attacker: { name: 'Tactical attacker', about: 'Likes checks, threats and pieces near your king.' },
  positional: { name: 'Positional strategist', about: 'Likes strong squares, healthy pawns and active pieces.' },
  defender: { name: 'Defensive specialist', about: 'Keeps its king safe and trades attacking pieces.' },
  sacrificer: { name: 'Aggressive sacrificer', about: 'Happily gives material for an attack when it can afford to.' },
}

/** 0 to 1: how much a style enjoys this move. */
export function taste(fen: string, uci: string, style: Style): number {
  if (style === 'balanced') return 0
  const c = new Chess(fen)
  const me = c.turn()
  const foe = other(me)
  const m = c.move(parseUci(uci))
  const after = c.fen()
  const k = structure(after, foe).king
  const dist = Math.max(Math.abs(fileOf(m.to) - fileOf(k.square)), Math.abs(rankOf(m.to) - rankOf(k.square)))
  const near = Math.max(0, (5 - dist) / 5)
  const gives = Math.min(1, Math.max(0, exchangeGain(after, m.to, foe) - (m.captured ? VALUE[m.captured] : 0)) / 3)
  if (style === 'attacker') return Math.min(1, (c.isCheck() ? 0.5 : 0) + near * 0.6 + (m.captured ? 0.1 : 0))
  if (style === 'sacrificer') return Math.min(1, gives * 0.8 + near * 0.3 + (c.isCheck() ? 0.2 : 0))
  const s = structure(after, me)
  if (style === 'defender') return Math.min(1, s.king.shield / 3 * 0.4 + (s.king.castled ? 0.2 : 0) + (m.captured && VALUE[m.captured] >= 3 ? 0.4 : 0) + (m.san.startsWith('O') ? 0.4 : 0))
  const health = 1 - Math.min(1, (s.isolated.length + s.doubled.length + s.backward.length) / 5)
  return Math.min(1, health * 0.4 + s.space / 12 * 0.4 + (s.outposts.includes(m.to) ? 0.3 : 0))
}

/** Pure choice from engine lines, so it can be tested without the engine. `rnd` returns 0..1. */
export function pick(fen: string, lines: Line[], level: Level, style: Style, rnd: () => number = Math.random): string {
  const L = LEVELS[level]
  const me = new Chess(fen).turn()
  const cp = (l: Line) => cpFor(l.score, me)
  const top = cp(lines[0])
  const loss = (l: Line) => top - cp(l)
  if (L.slipChance && lines.length > 1 && rnd() < L.slipChance) {
    // A controlled slip: worse, but never a move that allows forced mate.
    const slips = lines.filter((l) => loss(l) >= L.slip[0] && loss(l) <= L.slip[1])
    if (slips.length) return slips[Math.floor(rnd() * slips.length)].uci[0]
  }
  const ok = lines.filter((l) => loss(l) <= L.slack)
  const rated = ok.map((l) => ({ l, v: -loss(l) + taste(fen, l.uci[0], style) * L.slack * 1.6 + rnd() * L.slack * 0.5 }))
  return rated.sort((a, b) => b.v - a.v)[0].l.uci[0]
}

export async function chooseMove(engine: Engine, fen: string, level: Level, style: Style, opt: SearchOptions = {}): Promise<string> {
  const L = LEVELS[level]
  const a = await engine.analyse(fen, { ...opt, depth: L.depth, multipv: L.multipv, movetime: L.movetime })
  return pick(fen, a.lines, level, style)
}

/** Would a fair opponent accept a draw here? Only when it is not better. */
export async function acceptsDraw(engine: Engine, fen: string): Promise<boolean> {
  const c = new Chess(fen)
  const bot = other(c.turn())
  const a = await engine.analyse(fen, { depth: 12 })
  return !!a.lines[0] && cpFor(a.lines[0].score, bot) <= 20 && Number(fen.split(' ')[5]) >= 20 && balance(c, bot) <= 0
}

export const nextFen = (fen: string, uci: string) => fenAfter(fen, [uci])
