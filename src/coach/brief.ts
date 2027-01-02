// Reads a whole position for the player: threats, strategy, weak points and a plan.
import { Chess } from 'chess.js'
import { balance, hanging, motifsOf, NAME, other, parseUci, pieces, pins, withTurn } from '../core/board.ts'
import { cpFor, scoreWords, winChance } from '../core/score.ts'
import { phase, structure } from '../core/structure.ts'
import type { Analysis, Claim, Color, Score, Square } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import { materialSwing, purposes } from './assess.ts'

export type Stance = 'attack' | 'defend' | 'exchange' | 'improve'
export interface Brief {
  fen: string; me: Color; analysis: Analysis
  threats: Claim[]; stance: Stance; stanceWhy: string
  /** Something can be won right now, so long-term advice stays out of the way. */
  urgent: boolean
  plan: Claim[]; pieces: Claim[]; squares: Claim[]
  candidates: { san: string; uci: string; line: string[]; analysis: Analysis['lines'][number]; why: Claim[] }[]
  summary: string
}

/** Engine check of "what would the opponent do if I did nothing useful?" */
export async function findThreats(engine: Engine, fen: string, me: Color, opt: SearchOptions = {}, now?: Score): Promise<Claim[]> {
  const c = new Chess(fen)
  if (c.isGameOver()) return []
  if (c.turn() === me && c.isCheck()) return [{ kind: 'fact', text: 'Your king is in check. You must answer it now: move the king, block the check, or take the attacker.' }]
  const foe = other(me)
  const q = withTurn(fen, foe)
  if (new Chess(q).isGameOver()) return []
  const a = await engine.analyse(q, { ...opt, depth: Math.min(opt.depth ?? 12, 12) })
  const l = a.lines[0]
  if (!l) return []
  const swing = materialSwing(q, l.uci, foe)
  const { from, to } = parseUci(l.uci[0])
  const arrows = [{ from, to, tone: 'bad' as const }]
  const mate = l.score.mate !== undefined && cpFor(l.score, foe) > 0
  if (mate) return [{ kind: 'engine', text: `Danger: your opponent threatens ${l.san[0]}, with checkmate in ${Math.abs(l.score.mate!)} if you do not stop it.`, arrows, line: { fen: q, san: l.san } }]
  if (swing.delta < 1) return []
  // A pawn that comes back a few moves later is not a threat: doing nothing must really cost something.
  if (now && now.mate === undefined && l.score.mate === undefined && cpFor(l.score, foe) - cpFor(now, foe) < 90) return []
  const taken = new Chess(q).get(to)
  const out: Claim[] = [{ kind: 'engine', text: taken
    ? `Your opponent threatens ${l.san[0]}, taking your ${NAME[taken.type]} on ${to}.`
    : `Your opponent threatens ${l.san[0]}, which wins ${swing.delta} point${swing.delta > 1 ? 's' : ''} of material if you ignore it.`,
  arrows, line: { fen: q, san: l.san.slice(0, Math.max(1, swing.plies)) } }]
  const hit = motifsOf(q, l.uci[0]).find((h) => h.motif !== 'hanging piece')
  if (hit) out.push({ kind: 'fact', text: hit.text, marks: hit.squares.map((square) => ({ square, tone: 'bad' })) })
  return out
}

const WIN = ['You can force checkmate from here. Look at every check, one by one.', 'There is something to win now. Look at every check, then every capture, then every threat.']
function chooseStance(fen: string, me: Color, a: Analysis, threats: Claim[]): [Stance, string] {
  const mine = structure(fen, me)
  const theirs = structure(fen, other(me))
  const lead = balance(new Chess(fen), me)
  const cp = a.lines[0] ? cpFor(a.lines[0].score, me) : 0
  // Something to win comes before every quiet plan, but only when the engine sees a real gain.
  const top = a.lines[0]
  if (top?.score.mate !== undefined && cp > 0) return ['attack', WIN[0]]
  if (top && new Chess(fen).turn() === me && cp >= 100 && materialSwing(fen, top.uci, me).delta >= 1) return ['attack', WIN[1]]
  if (threats.length && cp < 150) return ['defend', 'Your opponent has a real threat. Deal with it before you start your own plans.']
  if (cp < -150 && mine.king.attackers >= 2) return ['defend', `${mine.king.attackers} enemy pieces are looking at squares near your king. Bring defenders closer.`]
  if (phase(fen) !== 'endgame' && theirs.king.attackers >= 2 && cp > -60) return ['attack', `${theirs.king.attackers} of your pieces already look at squares near the enemy king. Look first at checks and captures there.`]
  if (lead >= 2 && cp > 100) return ['exchange', `You are ${lead} points ahead in material. Trading pieces (not pawns) makes your extra material count for more.`]
  if (mine.undeveloped.length) return ['improve', `You still have ${mine.undeveloped.length} knight${mine.undeveloped.length > 1 ? 's or bishops' : ' or bishop'} on starting squares. Bring every piece into the game first.`]
  return ['improve', 'Nothing is urgent. Find your least active piece and give it a better square.']
}

function planFor(fen: string, me: Color, threatened: boolean): Claim[] {
  const foe = other(me)
  const a = structure(fen, me)
  const b = structure(fen, foe)
  const p = phase(fen)
  const out: Claim[] = []
  const idea = (text: string, marks: Claim['marks'] = []) => out.push({ kind: 'idea', text, marks })
  const c = new Chess(fen)
  const named = (xs: Square[]) => { const n = xs.map((s) => `${NAME[c.get(s)!.type]} on ${s}`); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` }
  if (threatened) idea('There are four ways to meet a threat: move the piece away, protect it, block the line, or take the attacker. Check each one.')
  if (p !== 'endgame') {
    if (a.undeveloped.length) idea(`Still at home: your ${named(a.undeveloped)}. Bring them out.`, a.undeveloped.map((square) => ({ square, tone: 'info' })))
    if (!a.king.castled && /[KQkq]/.test(castling(fen, me))) idea('Castle soon, so your king is safe before the centre opens.', [{ square: a.king.square, tone: 'info' }])
  } else {
    if (a.passed.length) idea(`Push your passed pawn on ${a.passed[0]} with help from your king and rook.`, [{ square: a.passed[0], tone: 'good' }])
    if (!/[c-f][3-6]/.test(a.king.square)) idea('Walk your king towards the middle. With few pieces left it is safe there, and strong.', [{ square: a.king.square, tone: 'info' }])
  }
  const target = [...b.isolated, ...b.backward][0]
  if (target) idea(`Attack the weak pawn on ${target}. No other pawn can protect it, so pieces must do that job.`, [{ square: target, tone: 'good' }])
  const free = a.outposts.filter((s) => !c.get(s))
  const knight = pieces(c, me).some((x) => x.type === 'n'); const bishop = pieces(c, me).find((x) => x.type === 'b' && free.some((s) => shade(s) === shade(x.square)))
  const home = knight ? free[0] : bishop && free.find((s) => shade(s) === shade(bishop.square))
  if (home) idea(`Look for a way to put a ${knight ? 'knight' : 'bishop'} on ${home}. No enemy pawn can chase it away from there.`, [{ square: home, tone: 'good' }])
  if (a.openFiles.length && pieces(c, me).some((x) => x.type === 'r')) idea(`Put a rook on the open ${a.openFiles[0]}-file before your opponent does.`)
  if (b.passed.length) idea(`Block the enemy passed pawn on ${b.passed[0]}. A knight or king makes a good blocker.`, [{ square: b.passed[0], tone: 'bad' }])
  if (!out.length) idea('Improve your least active piece, and before each move ask what your opponent wants.')
  return out.slice(0, 3)
}

const shade = (s: Square) => (s.charCodeAt(0) + Number(s[1])) % 2
const castling = (fen: string, me: Color) => fen.split(' ')[2].replace(me === 'w' ? /[a-z-]/g : /[A-Z-]/g, '')

function pieceNotes(fen: string, me: Color): Claim[] {
  const s = structure(fen, me)
  const out: Claim[] = []
  for (const h of hanging(fen, me)) out.push({ kind: 'fact', text: h.defended
    ? `Your ${NAME[h.type]} on ${h.square} is attacked, and its protection is not enough.`
    : `Your ${NAME[h.type]} on ${h.square} is attacked and nothing protects it.`, marks: [{ square: h.square, tone: 'bad' }] })
  for (const p of pins(fen, me)) out.push({ kind: 'fact', text: p.absolute
    ? `Your ${NAME[p.front.type]} on ${p.front.square} is pinned to your king by the ${NAME[p.attacker.type]} on ${p.attacker.square}.`
    : `Your ${NAME[p.front.type]} on ${p.front.square} is pinned: if it moves, your ${NAME[p.back.type]} on ${p.back.square} can be taken.`, marks: [{ square: p.front.square, tone: 'bad' }], arrows: [{ from: p.attacker.square, to: p.back.square, tone: 'bad' }] })
  for (const b of s.badBishops) out.push({ kind: 'idea', text: `Your bishop on ${b} is a "bad bishop": your own pawns stand on its colour and block it. Try to trade it or move those pawns.`, marks: [{ square: b, tone: 'info' }] })
  if (s.worst && s.worst.mobility <= 3) out.push({ kind: 'idea', text: `Your least active piece is the ${NAME[s.worst.type]} on ${s.worst.square}. It has only ${s.worst.mobility} safe move${s.worst.mobility === 1 ? '' : 's'}.`, marks: [{ square: s.worst.square, tone: 'info' }] })
  return out.slice(0, 4)
}

function squareNotes(fen: string, me: Color): Claim[] {
  const a = structure(fen, me)
  const b = structure(fen, other(me))
  const out: Claim[] = []
  if (a.outposts.length) out.push({ kind: 'fact', text: `Strong squares for you: ${a.outposts.join(', ')}. A pawn of yours guards them and no enemy pawn can attack them.`, marks: a.outposts.map((square) => ({ square, tone: 'good' })) })
  if (b.outposts.length) out.push({ kind: 'fact', text: `Strong squares for your opponent: ${b.outposts.join(', ')}. ${pieces(new Chess(fen), other(me)).some((x) => x.type === 'n') ? 'Watch for a knight landing there.' : 'Pieces can sit there safely.'}`, marks: b.outposts.map((square) => ({ square, tone: 'bad' })) })
  if (a.openFiles.length) out.push({ kind: 'fact', text: `Open files (no pawns at all): ${a.openFiles.join(', ')}.${pieces(new Chess(fen)).some((x) => x.type === 'r') ? ' Rooks belong there.' : ''}` })
  if (a.passed.length) out.push({ kind: 'fact', text: `Your passed pawn: ${a.passed.join(', ')}.`, marks: a.passed.map((square) => ({ square, tone: 'good' })) })
  for (const [name, xs] of [['isolated', a.isolated], ['doubled', a.doubled], ['backward', a.backward]] as const)
    if (xs.length) out.push({ kind: 'fact', text: `Your ${name} pawn${xs.length > 1 ? 's' : ''}: ${xs.join(', ')}. ${name === 'doubled' ? 'They stand on the same file, so they cannot protect each other.' : 'No neighbouring pawn can protect it, so guard it with pieces.'}`, marks: xs.map((square) => ({ square, tone: 'info' })) })
  return out.slice(0, 4)
}

/** Everything the coach panel shows for the player `me`. Works on either side's turn. */
export async function briefing(engine: Engine, fen: string, me: Color, opt: SearchOptions = {}): Promise<Brief> {
  const analysis = await engine.analyse(fen, { depth: 13, multipv: 3, ...opt })
  const threats = new Chess(fen).turn() === me ? await findThreats(engine, fen, me, { signal: opt.signal, depth: 11 }, analysis.lines[0]?.score) : []
  const [stance, stanceWhy] = chooseStance(fen, me, analysis, threats)
  const urgent = WIN.includes(stanceWhy)
  const mine = new Chess(fen).turn() === me
  const candidates = mine ? analysis.lines.map((l) => ({ san: l.san[0], uci: l.uci[0], line: l.san, analysis: l, why: purposes(fen, l.uci[0]).slice(0, 2) })) : []
  const s = analysis.lines[0] ? scoreWords(analysis.lines[0].score, me) : 'the game is over'
  return { fen, me, analysis, threats, stance, stanceWhy, urgent, plan: urgent ? [] : planFor(fen, me, stance === 'defend' && threats.length > 0), pieces: pieceNotes(fen, me), squares: squareNotes(fen, me), candidates, summary: s[0].toUpperCase() + s.slice(1) + '.' }
}

/** Explains the opponent's last move: what it does, and what it threatens. */
export async function explainOpponentMove(engine: Engine, before: string, uci: string, me: Color, opt: SearchOptions = {}): Promise<Claim[]> {
  const does = purposes(before, uci).slice(0, 2).map((p) => ({ ...p, text: forOpponent(p.text), arrows: [{ from: parseUci(uci).from, to: parseUci(uci).to, tone: 'info' as const }], marks: undefined }))
  const c = new Chess(before)
  c.move(parseUci(uci))
  return [...does, ...await chance(engine, before, c, me, opt), ...await findThreats(engine, c.fen(), me, opt)]
}

/** Tells you when your opponent slipped, without giving the answer away. The answer is in the line you can open. */
async function chance(engine: Engine, before: string, now: Chess, me: Color, opt: SearchOptions): Promise<Claim[]> {
  if (now.isGameOver()) return []
  const was = (await engine.analyse(before, { ...opt, multipv: 1 })).lines[0]
  const is = (await engine.analyse(now.fen(), { ...opt, multipv: 1 })).lines[0]
  if (!was || !is) return []
  const gain = winChance(is.score, me) - winChance(was.score, me)
  if (gain < 10 || winChance(is.score, me) < 40) return []
  const text = is.score.mate !== undefined ? 'This move is a serious mistake. You have a forced checkmate now. Look at every check.' : gain >= 20 ? 'This move is a serious mistake. Look for checks and captures before you do anything else.' : 'This move is a mistake. It gives you a real chance, so take your time here.'
  return [{ kind: 'engine', text, line: { fen: now.fen(), san: is.san.slice(0, 5) } }]
}

/** purposes() speaks to the player who moves; this rewords it for the person watching. */
export function forOpponent(t: string): string {
  return t.replace(/\byour opponent must\b/g, 'you must').replace(/\bYour\b/g, 'Their').replace(/\byour\b/g, 'their')
}
