// What a move changes for good: pawns, squares, files and bishops. Every sentence is read from the board.
import { Chess } from 'chess.js'
import { NAME, other, parseUci, pieces } from '../core/board.ts'
import { structure } from '../core/structure.ts'
import type { Claim, Color, Square } from '../core/types.ts'

export interface Effect { good: boolean; claim: Claim }

/** Lasting changes made by one move, bad ones first. Pawns cannot go back, so these matter for the whole game. */
export function effects(fen: string, uci: string): Effect[] {
  const c = new Chess(fen)
  const me = c.turn() as Color
  const foe = other(me)
  const m = c.move(parseUci(uci))
  const next = c.fen()
  const a = structure(fen, me); const b = structure(next, me)
  const x = structure(fen, foe); const y = structure(next, foe)
  const out: Effect[] = []
  const add = (good: boolean, text: string, squares: Square[] = [], tone: 'good' | 'bad' | 'info' = good ? 'good' : 'bad', lesson?: string) => out.push({ good, claim: { kind: 'fact', text, marks: squares.map((square) => ({ square, tone })), ...(lesson && { lesson }) } })
  const moved = (s: Square) => (s === m.to ? m.from as Square : s)
  const fresh = (now: Square[], was: Square[]) => now.filter((s) => !was.includes(moved(s)))
  const two = (xs: Square[]) => xs.slice(0, 2).join(' and ')

  if (m.piece === 'p' || m.captured) {
    const iso = fresh(b.isolated, a.isolated); const dbl = fresh(b.doubled, a.doubled); const back = fresh(b.backward, a.backward)
    if (iso.length) add(false, `Your pawn on ${two(iso)} is now isolated. No pawn stands next to it, so only pieces can protect it.`, iso, 'bad', 'isolated')
    if (dbl.length > 1) add(false, `Your pawns on ${two(dbl)} are now doubled. They cannot protect each other.`, dbl, 'bad', 'doubled')
    if (back.length && !iso.length) add(false, `Your pawn on ${two(back)} is now backward. The pawns next to it have gone ahead, so it needs pieces to protect it.`, back, 'bad', 'backward')
    const foeIso = fresh(y.isolated, x.isolated).filter((s) => c.get(s)); const foeBack = y.backward.filter((s) => !x.backward.includes(s))
    if (foeIso.length) add(true, `Your opponent's pawn on ${two(foeIso)} is now isolated. That is a target for your pieces.`, foeIso)
    else if (foeBack.length) add(true, `Your opponent's pawn on ${two(foeBack)} can no longer move ahead safely. That is a target for your pieces.`, foeBack)
  }
  if (m.piece === 'p') {
    const gift = y.outposts.filter((s) => !x.outposts.includes(s))
    if (gift.length) add(false, `Your pawns can never attack ${two(gift)} again. An enemy piece can sit there safely.`, gift, 'bad', 'weak-squares')
    const taken = x.outposts.filter((s) => !y.outposts.includes(s) && s !== m.to)
    if (taken.length) add(true, `Your pawn now guards against an enemy piece settling on ${two(taken)}.`, taken)
    const won = b.outposts.filter((s) => !a.outposts.includes(s))
    if (won.length) add(true, `${two(won)} is now a safe square for your pieces. No enemy pawn can attack it.`, won)
  }
  const stuck = b.badBishops.filter((s) => !a.badBishops.includes(moved(s)))
  if (stuck.length) add(false, `Your bishop on ${stuck[0]} is now shut in behind your own pawns.`, stuck, 'bad', 'bishops')
  const freed = a.badBishops.filter((s) => c.get(s)?.type === 'b' && !b.badBishops.includes(s))
  if (freed.length) add(true, `Your bishop on ${freed[0]} has more room now. Fewer of your own pawns block it.`, freed)
  const count = (f: string, side: Color, t: string) => pieces(new Chess(f), side).filter((p) => p.type === t).length
  if (m.captured === 'n' && m.piece === 'b' && count(fen, me, 'b') === 2 && count(fen, foe, 'b') === 2)
    add(false, 'You give a bishop for a knight. Your opponent keeps both bishops, which grow stronger when the position opens.', [], 'info', 'bishops')
  if (m.captured === 'b' && m.piece === 'n' && count(fen, me, 'b') === 2) add(true, `You trade a ${NAME.n} for a ${NAME.b} and keep both of your bishops. They work well together on open lines.`)
  if ((m.piece === 'p' || m.captured === 'p') && b.king.castled && a.king.castled) {
    const opened = b.king.openNear.filter((f) => !a.king.openNear.includes(f))
    if (opened.length) add(false, `The ${opened[0]}-file in front of your king has lost its pawn. Rooks and queens can use it.`, [b.king.square])
    else if (b.king.shield < a.king.shield) add(false, 'One pawn fewer stands in front of your king.', [b.king.square])
  }
  if (m.piece === 'p' && b.space - a.space >= 3) add(true, 'You gain space: your pieces control more squares in the enemy half.')
  if (m.piece !== 'p' && m.piece !== 'k' && a.worst?.square === m.from && b.worst?.square !== m.to) {
    add(true, `This was your least active piece, and now it is not. Improving your worst piece is almost always a good plan.`, [m.to as Square])
  }
  return out.sort((p, q) => Number(p.good) - Number(q.good))
}

