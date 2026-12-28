// The Assess button: one small question when the board has a clear answer, then what is happening and what to do. Every fact is counted from the board.
import { Chess } from 'chess.js'
import { balance, exchangeGain, NAME, other, pieces } from '../core/board.ts'
import { structure, type Structure } from '../core/structure.ts'
import type { Color, Square } from '../core/types.ts'
import type { Brief } from './brief.ts'
import { jobOf, type Stage } from './teacher.ts'

export interface Question { ask: string; options: string[]; answer: number; explain: string; mark?: Square }
const at = (p: { type: string; square: string }) => `${NAME[p.type as 'p'][0].toUpperCase()}${NAME[p.type as 'p'].slice(1)} on ${p.square}`
/** Puts the right answer in a place that depends on the position, not always first. */
const mix = (right: string, wrong: string[], fen: string) => { const n = [...fen].reduce((s, x) => s + x.charCodeAt(0), 0) % (wrong.length + 1); const options = [...wrong]; options.splice(n, 0, right); return { options, answer: n } }

const safe = (k: Structure['king']) => k.castled && k.shield >= 2 && k.attackers === 0
const open = (k: Structure['king']) => !k.castled && 'cdef'.includes(k.square[0]) && (k.openNear.length > 0 || k.attackers >= 2)

/** My pieces that can be won right now by a capture. */
export function loose(fen: string, me: Color): { type: string; square: Square }[] {
  const c = new Chess(fen); if (c.isCheck()) return []
  return pieces(c, me).filter((p) => !'kp'.includes(p.type) && exchangeGain(fen, p.square, other(me)) >= 1)
}
export function question(fen: string, me: Color): Question | null {
  const c = new Chess(fen); if (c.isCheck()) return null
  const mine = pieces(c, me).filter((p) => !'kp'.includes(p.type)); const lost = loose(fen, me)
  const quiet = mine.filter((p) => !lost.some((x) => x.square === p.square) && !c.attackers(p.square, other(me)).length)
  if (lost.length === 1 && quiet.length >= 2) return { ask: 'Which of your pieces can they win now?', ...mix(at(lost[0]), quiet.slice(0, 2).map(at), fen), explain: `They can take on ${lost[0].square} and win something.`, mark: lost[0].square }
  const a = structure(fen, me); const b = structure(fen, other(me))
  if (new Chess(fen).board().flat().filter((p) => p?.type === 'q').length === 2 && ((safe(a.king) && open(b.king)) || (open(a.king) && safe(b.king)))) {
    const good = safe(a.king); return { ask: 'Whose king is safer now?', options: ['My king', 'Their king'], answer: good ? 0 : 1, explain: `${good ? 'Your' : 'Their'} king is castled, with pawns in front. ${good ? 'Their' : 'Your'} king on ${good ? b.king.square : a.king.square} is still in the middle.`, mark: good ? b.king.square : a.king.square }
  }
  const w = a.worst
  if (w && !lost.length && w.mobility <= 2) {
    const busy = mine.filter((p) => p.square !== w.square && p.type !== 'q').map((p) => ({ p, n: reach(fen, me, p.square) })).filter((x) => x.n >= w.mobility + 3).sort((x, y) => y.n - x.n)
    if (busy.length >= 2) return { ask: 'Which of your pieces is doing the least?', ...mix(at(w), busy.slice(0, 2).map((x) => at(x.p)), fen), explain: w.mobility ? `Your ${NAME[w.type]} on ${w.square} has only ${w.mobility} safe ${w.mobility === 1 ? 'square' : 'squares'} to go to.` : `Your ${NAME[w.type]} on ${w.square} has no safe square to go to.`, mark: w.square }
  }
  return null
}
const reach = (fen: string, me: Color, s: Square) => { const c = new Chess(fen); return c.turn() === me ? c.moves({ square: s }).length : 0 }

export interface Report { now: string[]; aim: string; steps: string[] }
/** What is happening, in at most three short sentences, and one aim. */
export function report(fen: string, me: Color, b: Brief, s: Stage, uci: string): Report {
  const c = new Chess(fen); const lead = balance(c, me); const foe = other(me); const a = structure(fen, me); const o = structure(fen, foe); const lost = loose(fen, me)
  const now: string[] = []
  if (c.isCheck()) now.push('Your king is in check.')
  else if (b.threats[0]) now.push(b.threats[0].text)
  else if (lost[0]) now.push(`Your ${NAME[lost[0].type as 'p']} on ${lost[0].square} can be taken.`)
  now.push(lead === 0 ? 'Nobody is ahead in points.' : `${lead > 0 ? 'You have' : 'They have'} ${Math.abs(lead)} more ${Math.abs(lead) === 1 ? 'point' : 'points'} in pieces.`)
  if (s.stage !== 'endgame') { if (open(o.king)) now.push(`Their king on ${o.king.square} is still in the middle.`); else if (open(a.king)) now.push(`Your king on ${a.king.square} is still in the middle.`); else if (a.undeveloped.length) now.push(`${a.undeveloped.length} of your knights and bishops ${a.undeveloped.length === 1 ? 'is' : 'are'} still at home.`) }
  else if (o.passed[0]) now.push(`They have a free pawn on ${o.passed[0]}.`)
  const defend = c.isCheck() || b.stance === 'defend'
  return { now: now.slice(0, 3), aim: defend ? 'First defend.' : b.urgent ? 'Take your chance now.' : s.map ? `Phase ${s.map.phase}: ${s.map.name}.` : s.aim, steps: defend || b.urgent ? [jobOf(fen, uci)] : s.steps.slice(0, 2) }
}
