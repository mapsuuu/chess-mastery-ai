// Speaks like a teacher: which stage the game is in, one clear aim, where to press, and one next move that every button agrees on.
import { Chess } from 'chess.js'
import { mapState, type Blueprint, type MapState, type PhaseState } from '../content/blueprints.ts'
import type { Opening } from '../content/openings.ts'
import { balance, other, pieces, relRank, toUci, withTurn } from '../core/board.ts'
import { phase, structure } from '../core/structure.ts'
import type { Color, Square } from '../core/types.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'
import { assessMove } from './assess.ts'
import type { Brief } from './brief.ts'
import { nextSteps } from './course.ts'
import type { Drawing } from '../ui/Claims.tsx'

export interface Stage {
  stage: 'opening' | 'middlegame' | 'endgame'
  /** For an endgame: its name, for example "Rook endgame". */
  name: string
  aim: string; steps: string[]; draw: Drawing
  map?: MapState
  /** In this endgame we are ahead, or have a free pawn. */ won?: boolean
  /** The three phases of the opening, also after it is over. */ journey?: PhaseState[]
  /** A picture of the position we want to reach. */ target?: Target
  /** The lesson that teaches this kind of endgame. */
  lesson?: string
}
export interface Target extends Drawing { fen: string; side: Color; text: string }
type Played = { san: string; to: string; piece: string; color: string }[]
const good = (...xs: Square[]) => xs.map((square) => ({ square, tone: 'good' as const }))
const NOTHING: Drawing = { arrows: [], marks: [] }

export function stageOf(fen: string, me: Color, map: Blueprint | undefined, played: Played): Stage {
  const s0 = stage(fen, me, map, played); const s = { ...s0, target: targetOf(s0, me, map) }; if (!map || map.side !== me) return s
  const all = mapState(map, fen, played).phases
  return { ...s, journey: s.stage === 'opening' ? all : all.map((p) => (p.state === 'now' || p.state === 'next' ? { ...p, state: 'skipped', why: 'The opening is over, so it is not needed.' } : p)) }
}
export interface Milestone { title: string; text: string }
const ORDER = ['opening', 'middlegame', 'endgame']
/** Something was finished with this move: a phase, or a whole part of the game. */
export function milestone(a: Stage, b: Stage): Milestone | null {
  const moved = ORDER.indexOf(b.stage) > ORDER.indexOf(a.stage)
  const now = b.journey?.findIndex((p) => p.state === 'now') ?? -1
  const then = moved ? (b.stage === 'middlegame' ? `The opening is finished. Now the middlegame. Our aim: ${b.aim}` : `Now the endgame: ${b.name}. Our aim: ${b.aim}`) : now >= 0 ? `Now phase ${now + 1}: ${b.journey![now].name}.` : ''
  const fresh = (state: string) => (a.journey && b.journey && a.journey.length === b.journey.length ? b.journey.findIndex((p, i) => p.state === state && a.journey![i].state !== state && p.name === a.journey![i].name) : -1)
  const done = fresh('done'); if (done >= 0) return { title: `Phase ${done + 1} completed`, text: `${b.journey![done].name}. ${then}`.trim() }
  if (moved) return { title: b.stage === 'middlegame' ? 'The opening is finished' : 'Now the endgame', text: b.stage === 'middlegame' ? `Now the middlegame. Our aim: ${b.aim}` : `${b.name}. Our aim: ${b.aim}` }
  const off = fresh('skipped'); return off >= 0 ? { title: `Phase ${off + 1} skipped`, text: `${b.journey![off].why ?? ''} ${then}`.trim() } : null
}
function stage(fen: string, me: Color, map: Blueprint | undefined, played: Played): Stage {
  const p = phase(fen)
  if (p === 'endgame') return endgame(fen, me)
  const m = map && map.side === me ? mapState(map, fen, played) : undefined
  const asleep = structure(fen, me).undeveloped.length
  // The board decides when the opening is over: pieces out and king safe, or many pieces already traded.
  const left = pieces(new Chess(fen)).filter((x) => !'pk'.includes(x.type)).length
  const canCastle = new RegExp(me === 'w' ? '[KQ]' : '[kq]').test(fen.split(' ')[2])
  if (m ? !m.complete && left > 9 && Number(fen.split(' ')[5]) <= 20 && (asleep > 0 || canCastle) : p === 'opening' && asleep > 0) {
    return { stage: 'opening', name: 'Opening', aim: m ? `${m.name}.` : 'Bring out your pieces and castle.', steps: m ? [] : ['A pawn in the middle.', 'Knights and bishops come out.', 'Castle.'], draw: m ? { arrows: waysTo(fen, me, m), marks: good(...m.next.slice(0, 3).map((s) => s.to)) } : NOTHING, map: m }
  }
  return middlegame(fen, me, map)
}

/** Arrows from your pieces to their next places, when one move is enough. */
function waysTo(fen: string, me: Color, m: MapState): Drawing['arrows'] {
  let c: Chess; try { c = new Chess(withTurn(fen, me)) } catch { return [] }
  const all = c.moves({ verbose: true })
  return m.next.slice(0, 3).flatMap((s) => { const x = all.find((y) => (s.san.startsWith('O-O') ? y.san === s.san : y.piece === s.piece && y.to === s.to)); return x ? [{ from: x.from as Square, to: x.to as Square, tone: 'good' as const }] : [] })
}
/** The goal as a picture: our own pieces on the squares we want. Endgames show the winning idea. */
function targetOf(s: Stage, me: Color, map?: Blueprint): Target | undefined {
  if (s.stage === 'endgame') return s.won ? { side: me, fen: me === 'w' ? '8/4k3/8/3PK3/8/8/8/8 w - - 0 1' : '8/8/8/8/3pk3/8/4K3/8 b - - 0 1', arrows: [{ from: me === 'w' ? 'd5' : 'd4', to: me === 'w' ? 'd8' : 'd1', tone: 'good' }], marks: [], text: 'Your king walks next to your free pawn. The pawn becomes a queen.' } : undefined
  if (!map || map.side !== me) return undefined
  const fen = map.phases.at(-1)!.steps.at(-1)!.fen; const c = new Chess(fen, { skipValidation: true })
  if (s.stage === 'opening') return { side: me, fen, arrows: [], marks: good(...(s.map?.next ?? []).map((x) => x.to)), text: s.map?.next.length ? `Still to do: ${s.map.next.map((x) => (x.san.startsWith('O-O') ? 'castle' : `${{ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[x.piece]} to ${x.to}`)).join(', ')}.` : 'All pieces are ready.' }
  return { side: me, fen, arrows: map.middle.arrows.filter((a) => c.get(a.slice(0, 2) as Square)?.color === me).map((a) => ({ from: a.slice(0, 2) as Square, to: a.slice(2) as Square, tone: 'good' as const })), marks: map.middle.press.map((square) => ({ square, tone: 'bad' as const })), text: `${map.middle.aim} Press on ${map.middle.press.join(' and ')}.` }
}

const TARGETS: Record<string, string> = { a: 'queen\'s side', b: 'queen\'s side', c: 'queen\'s side', f: 'king\'s side', g: 'king\'s side', h: 'king\'s side' }
function middlegame(fen: string, me: Color, map?: Blueprint): Stage {
  const c = new Chess(fen); const foe = other(me)
  const king = structure(fen, foe).king; const mine = structure(fen, me).king
  const lead = balance(c, me)
  const base = { stage: 'middlegame' as const, name: 'Middlegame' }
  const at = (aim: string, steps: string[], squares: Square[] = [], arrows: string[] = []): Stage => ({ ...base, aim, steps, draw: { marks: good(...squares), arrows: arrows.filter((a) => c.get(a.slice(0, 2) as Square)?.color === me && !c.get(a.slice(2) as Square)?.color?.includes(me)).map((a) => ({ from: a.slice(0, 2) as Square, to: a.slice(2) as Square, tone: 'good' })) } })
  // The pawns in front of their king are where the pressure belongs.
  const wall = pieces(c, foe).filter((x) => x.type === 'p' && Math.abs(x.square.charCodeAt(0) - king.square.charCodeAt(0)) <= 1 && relRank(x.square, foe) <= 3).map((x) => x.square)
  if (lead >= 3) return at('You have more. Trade pieces.', ['Trade pieces, but keep your pawns.', 'Do not hurry. Stay safe.', 'Then make a new queen in the endgame.'])
  if (lead <= -3) return at('You are behind. Make it hard for them.', ['Keep your pieces. Do not trade.', 'Attack something with every move.', 'Look for checks and tricks.'], wall)
  const file = king.square[0]
  const queens = pieces(c, foe).some((x) => x.type === 'q') && pieces(c, me).some((x) => x.type === 'q')
  if (!king.castled && 'de'.includes(file) && queens) return at('Their king is still in the middle. Attack it.', ['Open the middle: trade the middle pawns.', 'Put rooks on the d-file and e-file.', 'Look for checks.'], [king.square])
  const side = TARGETS[file]
  if (side && king.castled && mine.castled && TARGETS[mine.square[0]] && side !== TARGETS[mine.square[0]] && queens) return at(`Kings are on different sides. Attack first.`, [`Push your pawns on the ${side}, at their king.`, 'Open a file for your rooks.', 'Be faster than they are.'], [king.square, ...wall])
  if (map && map.side === me) return at(map.middle.aim, map.middle.steps, map.middle.press.filter((s) => c.get(s)?.color !== me), map.middle.arrows)
  const weak = [...structure(fen, foe).isolated, ...structure(fen, foe).backward][0]
  if (weak) return at(`Attack the weak pawn on ${weak}.`, ['No other pawn can protect it.', 'Point two or three pieces at it.', 'Take it when you have more attackers than they have protectors.'], [weak])
  if (side && wall.length) return at(`Their king is on the ${side}. Put pressure there.`, [`Bring your pieces to the ${side}.`, `Attack a pawn near the king: ${wall.slice(0, 3).join(', ')}.`, 'Then look for checks.'], [king.square, ...wall])
  return at('Make your worst piece better.', ['Find the piece that does the least.', 'Give it a better square.', 'Put your rooks on open files.'])
}

const dark = (s: string) => (s.charCodeAt(0) + Number(s[1])) % 2
/** The usual name of an ending, read from the pieces that are left. */
export function endgameKind(fen: string, me: Color): { name: string; lesson: string } {
  const c = new Chess(fen); const of = (x: Color) => pieces(c, x).filter((p) => p.type !== 'k')
  const a = of(me); const b = of(other(me)); const all = [...a, ...b]
  const bare = (xs: typeof a, ys: typeof a, t: string) => !ys.length && xs.length > 0 && xs.every((x) => x.type === t)
  if (bare(a, b, 'q') || bare(b, a, 'q')) return { name: 'Queen against a lone king', lesson: 'queen-mate' }
  if (bare(a, b, 'r') || bare(b, a, 'r')) return { name: 'Rook against a lone king', lesson: 'rook-mate' }
  const kinds = new Set(all.filter((p) => p.type !== 'p').map((p) => p.type))
  if (!kinds.size) return { name: 'Pawn endgame', lesson: 'king-pawn' }
  const has = (...t: string[]) => [...kinds].every((k) => t.includes(k))
  if (has('r')) return { name: 'Rook endgame', lesson: 'rook-endings' }
  if (has('q')) return { name: 'Queen endgame', lesson: 'queen-endings' }
  const bishops = (xs: typeof a) => xs.filter((p) => p.type !== 'p')
  if (has('b') && bishops(a).length === 1 && bishops(b).length === 1) return dark(bishops(a)[0].square) === dark(bishops(b)[0].square) ? { name: 'Bishop endgame, same colour', lesson: 'minor-endings' } : { name: 'Bishop endgame, opposite colours', lesson: 'minor-endings' }
  if (has('n')) return { name: 'Knight endgame', lesson: 'minor-endings' }
  if (has('b', 'n')) return { name: 'Bishop and knight endgame', lesson: 'minor-endings' }
  return { name: 'Endgame with several pieces', lesson: 'convert' }
}
function endgame(fen: string, me: Color): Stage {
  const c = new Chess(fen); const foe = other(me); const k = endgameKind(fen, me)
  const a = structure(fen, me); const b = structure(fen, foe); const lead = balance(c, me)
  const far = (xs: Square[], x: Color) => [...xs].sort((p, q) => relRank(q, x) - relRank(p, x))[0]
  const run = far(a.passed, me); const stop = far(b.passed, foe)
  const mine = pieces(c, me); const rook = mine.some((p) => p.type === 'r')
  const middle = /[c-f][3-6]/.test(a.king.square)
  const out = (aim: string, steps: (string | false)[], marks: Drawing['marks'] = [], arrows: Drawing['arrows'] = []): Stage => ({ stage: 'endgame', name: k.name, lesson: k.lesson, won: !k.lesson.endsWith('-mate') && (!!run || lead >= 2), aim, steps: steps.filter((s): s is string => !!s).slice(0, 3), draw: { marks, arrows } })
  if (k.lesson.endsWith('-mate')) return lead > 0 ? out('Checkmate the lone king.', ['Push their king to the edge of the board.', 'Bring your own king close to help.', 'Be careful: do not leave them without any move. That is a draw.'], [{ square: b.king.square, tone: 'good' }]) : out('Stay in the middle with your king.', ['Keep your king away from the edge.', 'Hope for a draw: if you have no move and no check, it is a draw.'])
  const kingStep = !middle && 'Walk your king to the middle.'
  const ahead = (s: Square, x: Color) => `${s[0]}${x === 'w' ? 8 : 1}` as Square
  const danger = stop && relRank(stop, foe) >= 5 && (!run || relRank(stop, foe) > relRank(run, me))
  if (danger) return out(`Stop their pawn on ${stop}.`, ['Put your king or a piece in front of it.', rook && 'Put your rook behind it.', 'Then attack that pawn.'], [{ square: stop, tone: 'bad' }], [{ from: stop, to: ahead(stop, foe), tone: 'bad' }])
  if (run) return out(`Make a new queen with your pawn on ${run}.`, ['No enemy pawn can stop it.', kingStep || 'Your king walks with the pawn.', rook ? 'Put your rook behind the pawn.' : 'Push it when the next square is safe.'], good(run), [{ from: run, to: ahead(run, me), tone: 'good' }])
  if (lead >= 2) return out('You have more. Turn it into a new queen.', [kingStep, 'Trade pieces, but keep your pawns.', 'Make a passed pawn: a pawn that no enemy pawn can stop.'])
  if (lead <= -2) return out('You are behind. Play for a draw.', [kingStep, 'Trade pawns, but keep your pieces.', 'Stop every pawn that runs.'])
  const weak = [...b.isolated, ...b.backward][0]
  return out(weak ? `Win the weak pawn on ${weak}.` : 'Make your king strong.', [kingStep || 'Keep your king in the middle.', weak ? 'Attack that pawn with your king and pieces.' : 'Trade pawns until one of yours is free to run.', rook && 'Keep your rook active.'], weak ? good(weak) : [])
}

/** What kind of move is needed now, without giving the move away. */
export function jobOf(fen: string, uci: string): string {
  const c = new Chess(fen); const me = c.turn(); const check = c.isCheck()
  const s = structure(fen, me); const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  if (c.isCheckmate()) return 'You can checkmate now. Look at every check.'
  if (check) return 'Your king is in check. Get it out of check.'
  if (m.promotion) return 'Make a new queen.'
  if (m.captured) return 'You can take something good. Look for it.'
  if (m.san.startsWith('O-O')) return 'Make your king safe.'
  if (c.isCheck()) return 'Look for a good check.'
  if (c.attackers(m.from as Square, c.turn()).length && m.piece !== 'p') return `Your ${{ n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king', p: 'pawn' }[m.piece]} is attacked. Look after it.`
  if (s.undeveloped.includes(m.from as Square)) return 'Bring out a new piece.'
  if (m.piece === 'p') return s.passed.includes(m.from as Square) ? 'Push your free pawn.' : 'Make a good pawn move.'
  if (m.piece === 'k') return 'Move your king to a better place.'
  return `Give your ${{ n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }[m.piece]} a better place.`
}

export interface Advice { uci: string; san: string; from: 'book' | 'map' | 'engine'; note?: string; where?: string; line: string[]; variation?: string }
type Where = (uci: string) => { text: string; why: string } | undefined
function locator(fen: string, me: Color, map: Blueprint | undefined, played: Played): { state?: MapState; where: Where } {
  const state = map && map.side === me ? mapState(map, fen, played) : undefined
  return { state, where: (uci) => { const c = new Chess(fen); const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); const s = state?.next.find((x) => (x.san.startsWith('O-O') ? m.san.startsWith('O-O') : x.piece === m.piece && x.to === m.to)); if (!s || !map) return undefined; const i = map.phases.findIndex((p) => p.steps.includes(s)); return { text: `Phase ${i + 1} of your map: ${map.phases[i].name}.`, why: s.why } } }
}
export function bookAdvice(fen: string, me: Color, o: Opening | undefined, map: Blueprint | undefined, played: Played): Advice | null {
  const book = o ? nextSteps(o, fen)[0] : undefined; if (!book) return null
  const w = locator(fen, me, map, played).where(book.uci)
  return { uci: book.uci, san: book.san, from: 'book', note: o!.side === me ? book.note ?? w?.why : undefined, where: w?.text, line: [], variation: book.line.phase > 1 ? book.line.name : undefined }
}
/** One answer for Hint, AI move and the coach: the opening book, then the piece map while it is safe, then the engine. */
export async function decide(engine: Engine, fen: string, me: Color, o: Opening | undefined, map: Blueprint | undefined, played: Played, b: Brief, opt: SearchOptions = {}): Promise<Advice | null> {
  const book = bookAdvice(fen, me, o, map, played); if (book) return book
  const { state, where } = locator(fen, me, map, played)
  const top = b.candidates[0]; if (!top) return null
  const engineMove: Advice = { uci: top.uci, san: top.san, from: 'engine', line: top.line, ...((w) => w && { where: w.text })(where(top.uci)) }
  if (!state || state.complete || b.urgent || new Chess(fen).isCheck()) return engineMove
  const legal = new Chess(fen).moves({ verbose: true })
  const open = state.next.flatMap((s) => { const m = legal.find((x) => !x.captured && (s.san.startsWith('O-O') ? x.san.startsWith('O-O') && x.san === s.san : x.piece === s.piece && x.to === s.to)); return m ? [{ s, m }] : [] }).slice(0, 2)
  for (const { s, m } of open) {
    if (toUci(m) === top.uci) return { ...engineMove, from: 'map', note: s.why, line: top.line }
    const a = await assessMove(engine, fen, toUci(m), { ...opt, depth: 12 })
    if (a.severity === 'none' && a.loss <= 4) return { uci: toUci(m), san: m.san, from: 'map', note: s.why, where: where(toUci(m))?.text, line: [] }
  }
  return engineMove
}
