// Answers questions about the current position. It works offline: the answer is built from
// board facts and engine lines. A language model may reword it later, but never replaces the facts.
import { Chess } from 'chess.js'
import { findTerm, GLOSSARY } from '../content/glossary.ts'
import { balance, NAME, other, pieces, sq, toUci } from '../core/board.ts'
import { structure } from '../core/structure.ts'
import type { Claim, Color, Square } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import { assessMove, purposes } from './assess.ts'
import { briefing, explainOpponentMove, type Brief } from './brief.ts'

export interface AskContext {
  fen: string; me: Color
  /** Positions before each move, and the moves, so the coach can look back. */
  history: { before: string; uci: string; san: string }[]
}
export interface Answer { topic: string; claims: Claim[] }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** Finds a legal move the question mentions, such as "Nf3", "castle" or "e2 to e4". */
export function moveIn(question: string, fen: string): string | null {
  const c = new Chess(fen)
  const legal = c.moves({ verbose: true })
  const clean = (s: string) => s.replace(/[+#!?=x]/g, '')
  const words = question.replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').split(/[\s,.;:?!()"]+/)
  for (const w of words) {
    const m = legal.find((l) => w.length > 1 && (clean(l.san) === clean(w) || l.lan === w))
    if (m) return toUci(m)
  }
  const pair = /\b([a-h][1-8])\s*(?:-|to|→)\s*([a-h][1-8])\b/i.exec(question)
  if (pair) { const m = legal.find((l) => l.from === pair[1].toLowerCase() && l.to === pair[2].toLowerCase()); if (m) return toUci(m) }
  return null
}

export function topicOf(q: string): string {
  const t = q.toLowerCase()
  if (/(trade|exchange|swap)\w*\s+(the\s+|my\s+|our\s+)?queen/.test(t) || /queen\w*\s+(trade|exchange|swap)/.test(t)) return 'queens'
  if (/\b(why|what)\b.*\b(opponent|they|he|she|computer|enemy|black|white)\b.*(castle|play|move|do\b|did|mean)/.test(t) || /(opponent'?s?|last) (last )?move/.test(t)) return 'opponent-move'
  if (/threat|danger|planning|opponent want|careful|safe\?|being attacked/.test(t)) return 'threats'
  if (/missing|overlook|not see/.test(t)) return 'missing'
  if (/another|other (variation|line|option|move|idea)|alternative|different|candidate/.test(t)) return 'variation'
  if (/attack.*king|king.*attack|should i attack|go for mate/.test(t)) return 'attack'
  if (/should i (defend|trade|exchange|simplify)|exchange pieces|trade pieces/.test(t)) return 'stance'
  if (/plan|strategy|long.?term|objective|goal|middlegame|what next/.test(t)) return 'plan'
  if (/worst|bad(ly)? (piece|placed|positioned)|which piece|poorly|improve/.test(t)) return 'pieces'
  if (/\bsquares?\b/.test(t) || /(important|good|weak|strong|use).*\b[a-h][1-8]\b/.test(t)) return 'squares'
  if (/winning|losing|who is better|evaluat|how am i|score/.test(t)) return 'score'
  if (/best|what should i (play|do)|which move|hint|help|suggest|recommend/.test(t)) return 'best'
  return ''
}

const bestClaims = (b: Brief, n = 3): Claim[] => b.candidates.slice(0, n).map((c, i) => ({
  kind: 'engine' as const,
  text: `${i + 1}. ${c.san}. ${c.why[0]?.text ?? ''}`,
  arrows: [{ from: c.uci.slice(0, 2) as Square, to: c.uci.slice(2, 4) as Square, tone: i ? 'info' as const : 'good' as const }],
  line: { fen: b.fen, san: c.line.slice(0, 6) },
}))

export async function ask(engine: Engine, question: string, ctx: AskContext, opt: SearchOptions = {}): Promise<Answer> {
  const { fen, me } = ctx
  const c = new Chess(fen)
  const topic = topicOf(question)
  const term = findTerm(question)
  if (term && /what (is|are|does)|meaning|mean|explain|define/i.test(question) && !/\b(my|this|here)\b/i.test(question)) {
    return { topic: 'word', claims: [{ kind: 'tip', text: `${cap(term)}: ${GLOSSARY[term]}` }] }
  }
  if (c.isGameOver()) return { topic: 'over', claims: [{ kind: 'fact', text: 'This game is over. Open the review to go through the key moments together.' }] }

  // "Why is Qxf6 best?" is about a move the player could make now, whatever else the question says.
  if (topic === 'opponent-move' && !(c.turn() === me && moveIn(question, fen) && !/opponent|\b(they|he|she|computer|enemy)\b/i.test(question))) {
    const last = ctx.history.at(-1)
    const lastFoe = last && new Chess(last.before).turn() !== me ? last : ctx.history.at(-2)
    const castled = /castl/i.test(question) ? [...ctx.history].reverse().find((h) => h.san.startsWith('O-O') && new Chess(h.before).turn() !== me) : undefined
    const h = castled ?? lastFoe
    if (/castl/i.test(question) && !castled) return { topic, claims: [{ kind: 'fact', text: 'Your opponent has not castled in this game yet.' }, { kind: 'tip', text: `Castling: ${GLOSSARY.castling}` }] }
    if (!h || new Chess(h.before).turn() === me) return { topic, claims: [{ kind: 'fact', text: 'Your opponent has not moved yet.' }] }
    const claims = h === last ? await explainOpponentMove(engine, h.before, h.uci, me, opt) : purposes(h.before, h.uci).map((p) => ({ ...p, text: p.text.replace(/\bYour\b/g, 'Their').replace(/\byour\b/g, 'their') }))
    if (h.san.startsWith('O-O')) {
      const s = structure(fen, other(me))
      claims.push({ kind: 'fact', text: `Their king now stands on ${s.king.square} with ${s.king.shield} pawn${s.king.shield === 1 ? '' : 's'} in front of it.`, marks: [{ square: s.king.square, tone: 'info' }] })
      claims.push({ kind: 'idea', text: s.openFiles.length ? `Next they may put a rook on the open ${s.openFiles[0]}-file.` : 'Next they may bring the rook to a central file.' })
    }
    return { topic, claims: [{ kind: 'fact', text: `Your opponent played ${h.san}.` }, ...claims] }
  }

  // A named move: judge it, and compare it with the best one.
  const mine = c.turn() === me
  const uci = mine && topic !== 'queens' ? moveIn(question, fen) : null
  if (uci) {
    const a = await assessMove(engine, fen, uci, opt)
    const claims: Claim[] = [{ kind: 'engine', text: a.severity === 'none' ? `${a.san} is ${a.quality === 'best' ? 'the best move, or as good as the best' : 'a good move'}.` : `${a.san}: ${a.headline}.` }, ...a.claims]
    if (a.severity !== 'none') for (const s of a.safer) claims.push({ kind: 'engine', text: `Better is ${s.san}. ${s.why}`, arrows: [{ from: s.uci.slice(0, 2) as Square, to: s.uci.slice(2, 4) as Square, tone: 'good' }] })
    return { topic: 'move', claims }
  }

  const b = await briefing(engine, fen, me, opt)
  const wait: Claim[] = mine ? [] : [{ kind: 'tip', text: 'It is your opponent\'s turn. Use the time to guess their move.' }]
  switch (topic) {
    case 'queens': return { topic, claims: await queenTrade(engine, fen, me, b, opt) }
    case 'threats': return { topic, claims: b.threats.length ? b.threats : [{ kind: 'engine', text: 'Your opponent has no direct threat that wins material right now.' }, ...b.pieces.slice(0, 2), ...wait] }
    case 'missing': {
      const claims = [...b.threats, ...b.pieces.filter((p) => p.kind === 'fact')]
      const top = b.candidates[0]
      if (top) claims.push({ kind: 'engine', text: `The strongest idea here is ${top.san}. ${top.why[0]?.text ?? ''}`, arrows: bestClaims(b)[0].arrows, line: { fen, san: top.line.slice(0, 6) } })
      claims.push({ kind: 'tip', text: 'Before every move, look for checks, captures and threats: first your opponent\'s, then your own.' })
      return { topic, claims: [...claims, ...wait] }
    }
    case 'variation': {
      const alt = bestClaims(b).slice(1)
      return { topic, claims: mine ? (alt.length ? [{ kind: 'tip', text: 'Here are other moves worth thinking about. Press "Play line" to watch each one.' }, ...alt] : [{ kind: 'fact', text: 'You have only one legal move here.' }]) : wait }
    }
    case 'attack': {
      const foe = structure(fen, other(me)).king
      const yes = b.stance === 'attack'
      return { topic, claims: [
        { kind: 'fact', text: `The enemy king is on ${foe.square}. ${foe.shield} pawn${foe.shield === 1 ? ' shields' : 's shield'} it, and ${foe.attackers} of your pieces look${foe.attackers === 1 ? 's' : ''} at squares near it.`, marks: [{ square: foe.square, tone: 'bad' }] },
        { kind: 'idea', text: yes ? 'Yes, an attack makes sense. Look at checks and captures near the king first.' : `Not yet. ${foe.attackers < 2 ? 'An attack usually needs at least two or three pieces near the king. Bring more pieces first.' : b.stanceWhy}` },
        ...bestClaims(b, 1), ...wait] }
    }
    case 'plan': return { topic, claims: [{ kind: 'idea', text: b.stanceWhy }, ...b.plan, ...bestClaims(b, 1), ...wait] }
    case 'stance': return { topic, claims: [{ kind: 'idea', text: `My advice: ${b.stance === 'improve' ? 'improve your position' : b.stance === 'exchange' ? 'exchange pieces' : b.stance}. ${b.stanceWhy}` }, ...bestClaims(b, 1), ...wait] }
    case 'pieces': return { topic, claims: b.pieces.length ? b.pieces : [{ kind: 'fact', text: 'No piece of yours is in danger or badly blocked right now.' }] }
    case 'squares': {
      const one = /\b([a-h][1-8])\b/i.exec(question)?.[1].toLowerCase() as Square | undefined
      if (one) return { topic, claims: aboutSquare(fen, me, one, b) }
      return { topic, claims: b.squares.length ? b.squares : [{ kind: 'tip', text: `No special squares stand out yet. The centre matters most: ${GLOSSARY.centre}`, marks: (['d4', 'e4', 'd5', 'e5'] as Square[]).map((square) => ({ square, tone: 'info' })) }] }
    }
    case 'score': return { topic, claims: [{ kind: 'engine', text: b.summary }, { kind: 'fact', text: materialText(fen, me) }, { kind: 'idea', text: b.stanceWhy }] }
    case 'best': return { topic, claims: mine ? [...b.threats.slice(0, 1), ...bestClaims(b)] : wait }
  }
  if (term) return { topic: 'word', claims: [{ kind: 'tip', text: `${cap(term)}: ${GLOSSARY[term]}` }] }
  const one = /\b([a-h][1-8])\b/i.exec(question)?.[1].toLowerCase() as Square | undefined
  if (one) return { topic: 'squares', claims: aboutSquare(fen, me, one, b) }
  // Unknown question: say so honestly and give the overview.
  return { topic: 'overview', claims: [
    { kind: 'tip', text: 'I am not sure I understood that question, so here is the most useful thing to know now. You can ask about a move, a square, threats, your plan, or a chess word.' },
    { kind: 'engine', text: b.summary }, ...b.threats, { kind: 'idea', text: b.stanceWhy }, ...bestClaims(b, 1), ...wait] }
}

function materialText(fen: string, me: Color): string {
  const d = balance(new Chess(fen), me)
  return d === 0 ? 'Material is equal: both sides have pieces of the same total value.' : `You are ${Math.abs(d)} point${Math.abs(d) === 1 ? '' : 's'} of material ${d > 0 ? 'ahead' : 'behind'}.`
}

function aboutSquare(fen: string, me: Color, s: Square, b: Brief): Claim[] {
  const c = new Chess(fen)
  const p = c.get(s)
  const mine = c.attackers(s, me).length
  const theirs = c.attackers(s, other(me)).length
  const mark = [{ square: s, tone: 'info' as const }]
  const out: Claim[] = [{ kind: 'fact', text: `${s} is ${p ? `occupied by ${p.color === me ? 'your' : 'their'} ${NAME[p.type]}` : 'empty'}. You guard it ${times(mine)} and your opponent ${times(theirs)}.`, marks: mark }]
  const a = structure(fen, me)
  const f = structure(fen, other(me))
  if (['d4', 'e4', 'd5', 'e5'].includes(s)) out.push({ kind: 'fact', text: `${s} is a centre square. A piece here reaches both sides of the board.`, marks: mark })
  if (a.outposts.includes(s)) out.push({ kind: 'fact', text: `${s} is an outpost for you: your pawn guards it and no enemy pawn can ever attack it. It is perfect for a knight.`, marks: mark })
  if (f.outposts.includes(s)) out.push({ kind: 'fact', text: `${s} is an outpost for your opponent. Try to keep their knight away from it.`, marks: mark })
  if (a.weak.includes(s)) out.push({ kind: 'fact', text: `${s} is a weak square for you: your pawns can no longer guard it.`, marks: mark })
  const k = structure(fen, other(me)).king.square
  const zone = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => sq(k.charCodeAt(0) - 97 + x, Number(k[1]) - 1 + y)))
  if (zone.includes(s)) out.push({ kind: 'fact', text: `${s} is right next to the enemy king, so controlling it helps an attack.`, marks: mark })
  const use = b.candidates.find((x) => x.uci.slice(2, 4) === s)
  if (use) out.push({ kind: 'engine', text: `One of the best moves uses this square: ${use.san}.`, line: { fen, san: use.line.slice(0, 5) }, marks: mark })
  if (out.length === 1) out.push({ kind: 'idea', text: `${s} is not a key square at this moment.`, marks: mark })
  return out
}
const times = (n: number) => (n === 0 ? 'zero times' : n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)

async function queenTrade(engine: Engine, fen: string, me: Color, b: Brief, opt: SearchOptions): Promise<Claim[]> {
  const c = new Chess(fen)
  const queens = pieces(c).filter((p) => p.type === 'q')
  if (new Set(queens.map((q) => q.color)).size < 2) return [{ kind: 'fact', text: 'A queen trade is not possible: both sides must still have a queen.' }]
  const out: Claim[] = []
  const lead = balance(c, me)
  const takes = c.turn() === me ? c.moves({ verbose: true }).find((m) => m.piece === 'q' && m.captured === 'q') : undefined
  if (takes) {
    const a = await assessMove(engine, fen, toUci(takes), opt)
    out.push({ kind: 'engine', text: a.severity === 'none' ? `You can trade now with ${takes.san}, and it is a good move.` : `You can trade now with ${takes.san}, but it lowers your winning chances by about ${Math.round(a.loss)} out of 100.`, line: { fen, san: [takes.san] }, arrows: [{ from: takes.from as Square, to: takes.to as Square, tone: a.severity === 'none' ? 'good' : 'bad' }] })
  } else out.push({ kind: 'fact', text: 'You cannot trade queens on this move, so think of it as a plan.' })
  const k = structure(fen, me).king
  out.push({ kind: 'idea', text: lead >= 2 ? `You are ${lead} points ahead, so trading queens usually helps you: fewer pieces means fewer chances for your opponent.`
    : lead <= -2 ? `You are ${-lead} points behind, so you should usually keep queens on. They give you chances to attack.`
      : k.attackers >= 2 ? `Your king has ${k.attackers} enemy pieces near it. Trading queens would make it much safer.`
        : 'Material is close to equal. Trade queens if your king is less safe than theirs, and keep them if theirs is less safe.' })
  if (!takes) out.push(...bestClaims(b, 1))
  return out
}

/** Facts sent to an optional language model, and the list of moves it may mention. */
export function factPack(a: Answer, ctx: AskContext): { facts: string[]; allowed: string[] } {
  const allowed = new Set(ctx.history.map((h) => h.san))
  for (const m of new Chess(ctx.fen).moves()) allowed.add(m)
  for (const cl of a.claims) for (const s of cl.line?.san ?? []) allowed.add(s)
  return { facts: a.claims.map((x) => `[${x.kind}] ${x.text}${x.line ? ` Line: ${x.line.san.join(' ')}` : ''}`), allowed: [...allowed] }
}

/** Rejects model text that names a move that is not legal or not in the verified lines. */
export function wordingIsSafe(text: string, allowed: string[]): boolean {
  const norm = (s: string) => s.replace(/[+#!?]/g, '')
  const ok = new Set(allowed.map(norm))
  const said = text.match(/\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?/g) ?? []
  return said.every((s) => ok.has(norm(s))) && !/mate in \d/i.test(text.replace(/checkmate in \d+/gi, (m) => (allowed.join(' ').includes('#') ? '' : m)))
}
