// Board facts: everything here is read from the position itself, never guessed.
import { Chess } from 'chess.js'
import type { Color, Motif, PieceSymbol, Square } from './types.ts'

/** Small first letter inside a sentence, but never in a move: "Kxg7" must keep its K. */
export const lowerFirst = (t: string) => (/^(O-O|[KQRBN][a-h1-8]{0,2}x?[a-h][1-8])/.test(t) ? t : t[0].toLowerCase() + t.slice(1))
export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
export const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
export const sideName = (c: Color) => (c === 'w' ? 'White' : 'Black')
export const FILES = 'abcdefgh'

export interface Placed { square: Square; type: PieceSymbol; color: Color }

const fx = (s: Square) => s.charCodeAt(0) - 97
const ry = (s: Square) => Number(s[1]) - 1
export const sq = (f: number, r: number): Square | null =>
  f < 0 || f > 7 || r < 0 || r > 7 ? null : (`${FILES[f]}${r + 1}` as Square)
export const fileOf = fx
export const rankOf = ry
/** Rank counted from a side's own edge: 1 is home, 8 is the promotion rank. */
export const relRank = (s: Square, c: Color) => (c === 'w' ? ry(s) + 1 : 8 - ry(s))

export function pieces(chess: Chess, color?: Color): Placed[] {
  const out: Placed[] = []
  for (const row of chess.board()) for (const p of row) if (p && (!color || p.color === color)) out.push(p)
  return out
}

/** Same position with the other side to move. Used to ask "what would you do if it were your turn?" */
export function withTurn(fen: string, turn: Color): string {
  const p = fen.split(' ')
  if (p[1] === turn) return fen
  p[1] = turn
  p[3] = '-'
  return p.join(' ')
}

export const parseUci = (u: string) => ({ from: u.slice(0, 2) as Square, to: u.slice(2, 4) as Square, promotion: u[4] })
export const toUci = (m: { from: string; to: string; promotion?: string }) => m.from + m.to + (m.promotion ?? '')

/** Turns engine moves into normal chess notation. Stops at the first illegal move. */
export function uciToSan(fen: string, uci: string[]): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of uci) {
    try { out.push(c.move(parseUci(u)).san) } catch { break }
  }
  return out
}

export function fenAfter(fen: string, moves: string[]): string {
  const c = new Chess(fen)
  for (const m of moves) c.move(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) ? parseUci(m) : m)
  return c.fen()
}

export function material(chess: Chess, color: Color): number {
  return pieces(chess, color).reduce((s, p) => s + (p.type === 'k' ? 0 : VALUE[p.type]), 0)
}
export const balance = (chess: Chess, color: Color) => material(chess, color) - material(chess, other(color))

/**
 * Exchange count: how many points `side` wins by starting captures on `target`.
 * Both sides capture with their cheapest piece and may stop at any time.
 */
export function exchangeGain(fen: string, target: Square, side: Color): number {
  const c = new Chess(withTurn(fen, side))
  const victim = c.get(target)
  if (!victim || victim.color === side || victim.type === 'k') return 0
  const legal = c.moves({ verbose: true }).filter((m) => m.to === target && m.captured)
  if (!legal.length) return 0
  const first = legal.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] ? b : a))
  const swap = (turn: Color, onSquare: number): number => {
    const from = (c.attackers(target, turn) as Square[])
      .map((s) => ({ s, p: c.get(s)! }))
      .sort((a, b) => VALUE[a.p.type] - VALUE[b.p.type])[0]
    if (!from) return 0
    c.remove(from.s)
    if (from.p.type === 'k' && c.attackers(target, other(turn)).length) { c.put(from.p, from.s); return 0 }
    const gain = Math.max(0, onSquare - swap(other(turn), VALUE[from.p.type]))
    c.put(from.p, from.s)
    return gain
  }
  const p = c.get(first.from)!
  c.remove(first.from)
  return VALUE[victim.type] - swap(other(side), VALUE[p.type])
}

export interface Hanging extends Placed { gain: number; attackers: Square[]; defended: boolean }
/** Pieces of `color` that the other side can win material from right now. */
export function hanging(fen: string, color: Color): Hanging[] {
  const c = new Chess(fen)
  return pieces(c, color)
    .filter((p) => p.type !== 'k')
    .map((p) => ({
      ...p,
      gain: exchangeGain(fen, p.square, other(color)),
      attackers: c.attackers(p.square, other(color)) as Square[],
      defended: c.attackers(p.square, color).length > 0,
    }))
    .filter((p) => p.gain > 0)
    .sort((a, b) => b.gain - a.gain)
}

const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const raysOf = (t: PieceSymbol) => (t === 'b' ? DIAG : t === 'r' ? STRAIGHT : t === 'q' ? [...DIAG, ...STRAIGHT] : [])

export interface LineHit { attacker: Placed; front: Placed; back: Placed }
/** Two enemy pieces standing in line in front of a long-range piece. */
export function lineHits(chess: Chess, from: Square): LineHit[] {
  const a = chess.get(from)
  if (!a) return []
  const out: LineHit[] = []
  for (const [df, dr] of raysOf(a.type)) {
    let front: Placed | null = null
    for (let i = 1; i < 8; i++) {
      const s = sq(fx(from) + df * i, ry(from) + dr * i)
      if (!s) break
      const p = chess.get(s)
      if (!p) continue
      if (p.color === a.color) break
      if (front) { out.push({ attacker: { square: from, ...a }, front, back: { square: s, ...p } }); break }
      front = { square: s, ...p }
    }
  }
  return out
}

/** Pieces of `color` pinned to their king (they cannot legally leave the line) or to a more valuable piece. */
export function pins(fen: string, color: Color): (LineHit & { absolute: boolean })[] {
  const c = new Chess(fen)
  return pieces(c, other(color))
    .flatMap((p) => lineHits(c, p.square))
    .filter((h) => h.back.type === 'k' || (VALUE[h.back.type] > VALUE[h.front.type] && VALUE[h.back.type] > VALUE[h.attacker.type]))
    .filter((h) => h.front.type !== 'k')
    .map((h) => ({ ...h, absolute: h.back.type === 'k' }))
}

/** Enemy pieces a piece really threatens: the king, bigger pieces, or pieces that can be won. */
export function realTargets(fen: string, from: Square): Placed[] {
  const c = new Chess(fen)
  const me = c.get(from)
  if (!me) return []
  return pieces(c, other(me.color)).filter((t) => {
    if (!(c.attackers(t.square, me.color) as Square[]).includes(from)) return false
    if (t.type === 'k') return true
    return VALUE[t.type] > VALUE[me.type] || c.attackers(t.square, t.color).length === 0
  })
}

export interface MotifHit { motif: Motif; squares: Square[]; text: string }

const at = (p: { type: PieceSymbol; square: Square }) => `${NAME[p.type]} on ${p.square}`
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

/** Names the tactical ideas inside one legal move, using only the board. */
export function motifsOf(fen: string, uci: string): MotifHit[] {
  const before = new Chess(fen)
  const after = new Chess(fen)
  const m = after.move(parseUci(uci))
  const me = m.color
  const foe = other(me)
  const out: MotifHit[] = []
  const afterFen = after.fen()
  const king = pieces(after, foe).find((p) => p.type === 'k')!

  if (after.isCheckmate()) {
    const backRank = relRank(king.square, foe) === 1 && 'rq'.includes(after.get(m.to)!.type) && ry(m.to) === ry(king.square)
    out.push({ motif: backRank ? 'back-rank mate' : 'checkmate', squares: [m.to, king.square], text: backRank
      ? `${m.san} is checkmate on the back rank. The king has no way off its first row.`
      : `${m.san} is checkmate.` })
    return out
  }
  if (m.promotion) out.push({ motif: 'promotion', squares: [m.to], text: `${m.san} turns the pawn into a ${NAME[m.promotion]}.` })

  const checkers = after.attackers(king.square, me) as Square[]
  if (checkers.length > 1) out.push({ motif: 'double check', squares: checkers, text: `${m.san} gives check from two pieces at once, so the king itself must move.` })

  // The moved piece must survive on its new square for a fork, pin or skewer to be a real threat.
  const lost = exchangeGain(afterFen, m.to, foe)
  if (lost <= 0) {
    const targets = realTargets(afterFen, m.to)
    if (targets.length >= 2) {
      out.push({ motif: 'fork', squares: [m.to, ...targets.map((t) => t.square)], text: `${m.san} is a fork: the ${NAME[after.get(m.to)!.type]} attacks the ${list(targets.map(at))} at the same time.` })
    }
    for (const h of lineHits(after, m.to)) {
      const [f, b, a] = [VALUE[h.front.type], VALUE[h.back.type], VALUE[h.attacker.type]]
      const backWinnable = b > a || after.attackers(h.back.square, foe).length === 0
      if (f > b && f > a && backWinnable && h.back.type !== 'p') {
        out.push({ motif: 'skewer', squares: [m.to, h.front.square, h.back.square], text: `${m.san} is a skewer: the ${at(h.front)} must move, and then the ${at(h.back)} behind it can be taken.` })
      } else if (h.front.type !== 'p' && b > f && (h.back.type === 'k' || b > a)) {
        out.push({ motif: 'pin', squares: [m.to, h.front.square, h.back.square], text: `${m.san} pins the ${at(h.front)}: if it moves, the ${at(h.back)} behind it is exposed.` })
      }
    }
  }

  // Discovered attack: a different piece gains a new real target because this one stepped away.
  for (const p of pieces(after, me)) {
    if (p.square === m.to || !'brq'.includes(p.type) || !before.get(p.square)) continue
    const had = new Set(realTargets(withTurn(fen, me), p.square).map((t) => t.square))
    const fresh = realTargets(afterFen, p.square).filter((t) => !had.has(t.square) && t.square !== m.to)
    if (fresh.length) out.push({ motif: 'discovered attack', squares: [p.square, ...fresh.map((t) => t.square)], text: `${m.san} opens a line: the ${at(p)} now attacks the ${list(fresh.map(at))}.` })
  }

  if (m.captured) {
    if (exchangeGain(fen, m.to, me) >= VALUE[m.captured] && before.attackers(m.to, foe).length === 0) {
      out.push({ motif: 'hanging piece', squares: [m.to], text: `${m.san} takes the ${NAME[m.captured]} on ${m.to}, which nothing was defending.` })
    }
    const was = new Set(hanging(fen, foe).map((h) => h.square))
    const now = hanging(afterFen, foe).filter((h) => !was.has(h.square) && h.square !== m.to && (before.attackers(h.square, foe) as Square[]).includes(m.to))
    if (now.length) out.push({ motif: 'removing the defender', squares: [m.to, ...now.map((h) => h.square)], text: `${m.san} removes a defender. The ${list(now.map(at))} is no longer protected well enough.` })
  }
  return out
}

/** What a piece was guarding before it moved, and no longer guards well enough. */
export function abandoned(fen: string, uci: string): Hanging[] {
  const { from, to } = parseUci(uci)
  const c = new Chess(fen)
  const me = c.get(from)!.color
  const was = new Set(hanging(fen, me).map((h) => h.square))
  const after = fenAfter(fen, [uci])
  return hanging(after, me).filter((h) => h.square !== to && !was.has(h.square) && (c.attackers(h.square, me) as Square[]).includes(from))
}
