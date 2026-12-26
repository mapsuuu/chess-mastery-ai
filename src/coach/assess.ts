// Judges one move: how good it is, what the opponent's real reply is, and why.
import { Chess, type PieceSymbol } from 'chess.js'
import { abandoned, balance, exchangeGain, fenAfter, fileOf, hanging, motifsOf, NAME, other, parseUci, realTargets, relRank, VALUE, withTurn, lowerFirst } from '../core/board.ts'
import { cpFor, moveAccuracy, quality, winChance } from '../core/score.ts'
import { structure } from '../core/structure.ts'
import type { Analysis, Claim, Color, Line, Motif, Quality, Score, Square } from '../core/types.ts'
import { effects } from './effects.ts'
import type { Engine, SearchOptions } from '../engine/engine.ts'

/** mate: allows checkmate. material: loses pieces. chance: misses a win. position: nothing falls, the position gets worse. */
export type Slip = 'mate' | 'material' | 'chance' | 'position'
export type Severity = 'none' | 'care' | 'danger'
export interface Assessment {
  fen: string; uci: string; san: string; me: Color
  quality: Quality; loss: number; accuracy: number; severity: Severity
  /** Short title such as "This move loses your knight". */
  headline: string
  /** What sort of mistake it is, for the review. */
  kind: Slip | null
  claims: Claim[]
  motifs: Motif[]
  best: Line | null
  /** Two better moves, already in plain notation. */
  safer: { san: string; uci: string; why: string }[]
  score: Score; bestScore: Score
  /** How deep the engine looked, and the answer it expects. Lets anyone check the claim again. */
  depth?: number; expected?: string[]
}

/** Motifs that do not fit the sentence "This walks into a ...". */
const WALKS: Partial<Record<Motif, string>> = {
  'removing the defender': 'This lets your opponent remove a defender', promotion: 'This lets a pawn become a queen',
  'hanging piece': 'This loses material by force', 'king exposure': 'This opens up your king', checkmate: 'This allows a checkmate attack',
}
const pts = (n: number) => (n === 1 ? '1 point' : `${n} points`)

/** Follows an engine line until captures stop, and reports the change in material for `me`. */
export function materialSwing(fen: string, uci: string[], me: Color, max = 8): { delta: number; plies: number; mate: boolean } {
  const c = new Chess(fen)
  const start = balance(c, me)
  let delta = 0
  let plies = 0
  for (let i = 0; i < uci.length && i < max + 4; i++) {
    const m = c.move(parseUci(uci[i]))
    if (c.isCheckmate()) return { delta: balance(c, me) - start, plies: i + 1, mate: true }
    const next = uci[i + 1] && c.get(parseUci(uci[i + 1]).to)
    // Only count quiet moments, so a half-finished exchange is never reported as a win.
    if (!next && !c.isCheck()) { delta = balance(c, me) - start; plies = i + 1 }
    if (i >= max && !m.captured) break
  }
  return { delta, plies, mate: false }
}

const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
/** "your queen for a knight", "your rook for nothing": what really changes hands in a line, equal trades left out. Null when nothing is lost. */
export function toll(fen: string, uci: string[], me: Color, plies: number): string | null {
  const c = new Chess(fen); const lost: PieceSymbol[] = []; const won: PieceSymbol[] = []
  for (const u of uci.slice(0, plies)) { const m = c.move(parseUci(u)); if (m.promotion) return null; if (m.captured) (m.color === me ? won : lost).push(m.captured) }
  const worth = (x: PieceSymbol) => VALUE[x]
  for (const x of [...lost]) { const k = won.findIndex((y) => worth(y) === worth(x)); if (k >= 0) { won.splice(k, 1); lost.splice(lost.indexOf(x), 1) } }
  if (!lost.length || lost.reduce((n, x) => n + worth(x), 0) <= won.reduce((n, x) => n + worth(x), 0)) return null
  const say = (xs: PieceSymbol[], my: boolean) => listed((['q', 'r', 'b', 'n', 'p'] as const).flatMap((k) => { const n = xs.filter((x) => x === k).length; return n ? [n > 1 ? `${['', '', 'two', 'three', 'four'][n] ?? n} ${NAME[k]}s` : `${my ? 'your' : 'a'} ${NAME[k]}`] : [] }))
  return `${say(lost, true).replace(/ and your pawn$/, ' and a pawn')} for ${won.length ? `only ${say(won, false)}` : 'nothing'}`
}

function finished(fen: string): Score | null {
  const c = new Chess(fen)
  if (c.isCheckmate()) return { mate: c.turn() === 'w' ? -0.5 : 0.5 }
  return c.isGameOver() ? { cp: 0 } : null
}

export async function assessMove(engine: Engine, fen: string, uci: string, opt: SearchOptions = {}): Promise<Assessment> {
  const depth = opt.depth ?? 13
  const before = await engine.analyse(fen, { ...opt, depth, multipv: 3 })
  const next = fenAfter(fen, [uci])
  const over = finished(next)
  const after = over ? { fen: next, depth: 0, lines: [] } : await engine.analyse(next, { ...opt, depth })
  return judge(fen, uci, before, after, over ?? undefined)
}

export function judge(fen: string, uci: string, before: Analysis, after: Analysis, over?: Score): Assessment {
  const c = new Chess(fen)
  const me = c.turn()
  const foe = other(me)
  const mv = c.move(parseUci(uci))
  const best = before.lines[0] ?? null
  const listed = before.lines.find((l) => l.uci[0] === uci)
  const isBest = best?.uci[0] === uci
  const score = over ?? (isBest ? best!.score : after.lines[0]?.score ?? listed?.score ?? { cp: 0 })
  const bestScore = best?.score ?? score
  let loss = isBest || over?.mate ? 0 : Math.max(0, winChance(bestScore, me) - winChance(score, me))
  const allowsMate = score.mate !== undefined && cpFor(score, me) < 0
  const hadMateAgainst = bestScore.mate !== undefined && cpFor(bestScore, me) < 0
  // Being mated soon is always serious, even from a bad position.
  if (allowsMate && !hadMateAgainst && !isBest) loss = Math.max(loss, 20)
  const q = quality(loss)
  const severity: Severity = q === 'blunder' || q === 'mistake' ? 'danger' : q === 'inaccuracy' ? 'care' : 'none'

  const claims: Claim[] = []
  let motifs: Motif[] = []
  let headline = ''
  let kind: Slip | null = null

  if (severity !== 'none' && after.lines[0]) {
    const reply = after.lines[0]
    const hits = motifsOf(after.fen, reply.uci[0])
    motifs = hits.map((h) => h.motif)
    const swing = materialSwing(after.fen, reply.uci, me)
    const bestSwing = best ? materialSwing(fen, best.uci, me) : null
    const r = parseUci(reply.uci[0])
    const taken = new Chess(after.fen).get(r.to)
    const left = abandoned(fen, uci)
    const guard = left.find((h) => h.square === r.to)
    const line = { fen: after.fen, san: reply.san.slice(0, Math.max(3, Math.min(8, swing.plies || 5))) }

    // Missing a short checkmate matters more than anything else the move does.
    const missed = !allowsMate && bestScore.mate !== undefined && Math.abs(bestScore.mate) <= 3 && cpFor(bestScore, me) > 0 && score.mate === undefined
    kind = allowsMate ? 'mate' : missed ? 'chance' : guard || swing.delta < 0 ? 'material' : (bestSwing && bestSwing.delta > Math.max(0, swing.delta)) || (bestScore.mate !== undefined && cpFor(bestScore, me) > 0 && score.mate === undefined) ? 'chance' : 'position'
    const price = swing.delta < 0 || mv.captured ? toll(fen, [uci, ...reply.uci], me, 1 + swing.plies) : null
    /** The first capture is often only the start. Says what the whole line costs. */
    const whole = (first: number) => {
      const was = Math.round(winChance(bestScore, me)); const now = Math.round(winChance(score, me))
      const also = realTargets(fenAfter(after.fen, [reply.uci[0]]), r.to).filter((t) => t.type !== 'p')
      const hit = also.toSorted((a, b) => VALUE[b.type] - VALUE[a.type])[0]
      if (loss >= 15 && -swing.delta > first && price) headline = `${reply.san[0]} costs you ${price}`
      else if (loss >= 15 && first <= 1) headline = `${reply.san[0]} takes a pawn${hit ? hit.type === 'k' ? ' with check' : ` and attacks your ${NAME[hit.type]} on ${hit.square}` : ' and comes into your position'}`
      if (-swing.delta > first) claims.push({ kind: 'engine', text: price ? `That is only the start. By the end of this line you lose ${price}.` : `That is only the start. By the end of this line you are ${pts(-swing.delta)} of material worse off than now.`, line })
      else if (loss >= 15 && first <= 1) claims.push({ kind: 'engine', text: `The pawn is not the real problem. Your chances fall from about ${was} to ${now} out of 100, because ${reply.san[0]} also brings ${/[+]/.test(reply.san.slice(1, 5).join(' ')) || structure(after.fen, me).king.attackers >= 2 ? 'an attack on your king' : 'your opponent\'s pieces into your position'}. Play the line through to see it.`, line })
    }
    if (allowsMate) {
      headline = `This allows checkmate in ${Math.abs(score.mate!)}`
      motifs.unshift('checkmate')
      claims.push({ kind: 'engine', text: Math.abs(score.mate!) <= 1 ? `After ${mv.san}, your opponent plays ${reply.san[0]} and the game is over at once.` : `After ${mv.san}, your opponent plays ${reply.san[0]} and can force checkmate in ${Math.abs(score.mate!)}, whatever you answer.`, line: { fen: after.fen, san: reply.san }, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
    } else if (missed) {
      headline = Math.abs(bestScore.mate!) === 1 ? 'You are missing checkmate in one move' : `You are missing checkmate in ${Math.abs(bestScore.mate!)}`
      claims.push({ kind: 'engine', text: Math.abs(bestScore.mate!) === 1 ? `${best!.san[0]} ends the game at once.` : `${best!.san[0]} leads to checkmate in ${Math.abs(bestScore.mate!)}, whatever your opponent plays.`, line: { fen, san: best!.san }, arrows: [{ from: parseUci(best!.uci[0]).from, to: parseUci(best!.uci[0]).to, tone: 'good' }] })
      if (price) claims.push({ kind: 'engine', text: `And after ${reply.san[0]} you even lose ${price}.`, line })
    } else if (guard) {
      headline = `Your ${NAME[mv.piece]} was guarding the ${NAME[guard.type]} on ${guard.square}`
      motifs.unshift('removing the defender')
      claims.push({ kind: 'fact', text: `The ${NAME[mv.piece]} on ${mv.from} protects your ${NAME[guard.type]} on ${guard.square}. When it leaves, that ${NAME[guard.type]} can be won.`, marks: [{ square: guard.square, tone: 'bad' }] })
      claims.push({ kind: 'engine', text: `The strongest reply is ${reply.san[0]}.`, line, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
      whole(VALUE[guard.type])
    } else if (taken && r.to === mv.to && exchangeGain(after.fen, mv.to, foe) > 0) {
      const takers = [...new Set(new Chess(after.fen).moves({ verbose: true }).filter((m) => m.to === mv.to && m.captured).map((m) => `the ${NAME[m.piece]} on ${m.from}`))]
      headline = price ? `This loses ${price}` : `Your ${NAME[taken.type]} on ${mv.to} can be taken`
      motifs.unshift('hanging piece')
      claims.push({ kind: 'engine', text: `On ${mv.to} your ${NAME[taken.type]} can be taken by ${takers.length > 1 ? `${takers.slice(0, -1).join(', ')} or ${takers.at(-1)}` : takers[0]}. ${takers.length > 1 ? `The engine would choose ${reply.san[0]}.` : `Your opponent answers ${reply.san[0]}.`}`, line, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
    } else if (taken && swing.delta < 0 && exchangeGain(after.fen, r.to, foe) > 0) {
      headline = `This leaves your ${NAME[taken.type]} on ${r.to} in danger`
      motifs.unshift('hanging piece')
      claims.push({ kind: 'engine', text: `Your opponent answers ${reply.san[0]} and takes the ${NAME[taken.type]}.`, line, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
      whole(VALUE[taken.type])
    } else if (swing.delta < 0) {
      headline = hits[0] ? WALKS[hits[0].motif] ?? `This walks into a ${hits[0].motif}` : 'This loses material by force'
      claims.push({ kind: 'engine', text: `Your opponent starts with ${reply.san[0]}, and at the end of the line you lose ${price ?? `${pts(-swing.delta)} of material`}.`, line, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
    } else if (bestSwing && bestSwing.delta > Math.max(0, swing.delta)) {
      headline = 'You are missing a chance to win material'
      claims.push({ kind: 'engine', text: `${best!.san[0]} wins ${pts(bestSwing.delta)} of material. After ${mv.san} that chance is gone.`, line: { fen, san: best!.san.slice(0, Math.max(3, bestSwing.plies)) }, arrows: [{ from: parseUci(best!.uci[0]).from, to: parseUci(best!.uci[0]).to, tone: 'good' }] })
    } else if (bestScore.mate !== undefined && cpFor(bestScore, me) > 0 && score.mate === undefined) {
      headline = 'You are missing a forced checkmate'
      claims.push({ kind: 'engine', text: `${best!.san[0]} leads to checkmate in ${Math.abs(bestScore.mate)}.`, line: { fen, san: best!.san }, arrows: [{ from: parseUci(best!.uci[0]).from, to: parseUci(best!.uci[0]).to, tone: 'good' }] })
    } else {
      headline = q === 'inaccuracy' ? 'There is a better move here' : 'This gives your opponent a much better position'
      claims.push({ kind: 'engine', text: `No piece is lost at once, but after ${reply.san[0]} your winning chances drop by about ${Math.round(loss)} out of 100.`, line, arrows: [{ from: r.from, to: r.to, tone: 'bad' }] })
      const lasting = effects(fen, uci).filter((e) => !e.good).slice(0, 2)
      if (lasting[0] && q !== 'inaccuracy') headline = 'This move weakens your position'
      claims.push(...lasting.map((e) => e.claim))
      const weaker = kingLooser(fen, after.fen, me)
      if (weaker) { if (!lasting.some((e) => /king/.test(e.claim.text))) claims.push(weaker); motifs.push('king exposure') }
      if (best && !lasting.length) { const plus = effects(fen, best.uci[0]).find((e) => e.good) ?? null; const why = plus?.claim.text ?? purposes(fen, best.uci[0])[0]?.text; if (why) claims.push({ kind: plus ? 'fact' : 'idea', text: `Compare ${best.san[0]}: ${lowerFirst(why)}` }) }
    }
    if (kind === 'material' || kind === 'chance') { const e = effects(fen, uci).find((x) => !x.good); if (e && claims.length < 3) claims.push(e.claim) }
    for (const h of hits.slice(0, 2)) if (h.motif !== 'hanging piece' && !(allowsMate && h.motif === 'checkmate')) claims.push({ kind: 'fact', text: h.text, marks: h.squares.map((square) => ({ square, tone: 'bad' as const })) })
  } else {
    headline = over?.mate ? 'Checkmate!' : isBest ? 'The best move' : 'A good move'
    claims.push(...purposes(fen, uci))
    if (!over?.mate) claims.push(...effects(fen, uci).slice(0, 2).map((e) => e.claim))
  }

  const safer = before.lines
    .filter((l) => l.uci[0] !== uci && winChance(bestScore, me) - winChance(l.score, me) < 5)
    .slice(0, 2)
    .map((l) => ({ san: l.san[0], uci: l.uci[0], why: purposes(fen, l.uci[0])[0]?.text ?? 'It keeps your position safe.' }))
  return { fen, uci, san: mv.san, me, quality: q, loss, accuracy: moveAccuracy(loss), severity, headline, kind, claims, motifs: [...new Set(motifs)], best, safer, score, bestScore, depth: before.depth, expected: isBest ? best!.san.slice(1, 9) : after.lines[0]?.san.slice(0, 8) ?? [] }
}

function kingLooser(before: string, after: string, me: Color): Claim | null {
  const a = structure(before, me).king
  const b = structure(after, me).king
  if (b.shield < a.shield) return { kind: 'fact', text: `There are fewer pawns in front of your king now (${b.shield} instead of ${a.shield}).`, marks: [{ square: b.square, tone: 'bad' }] }
  if (a.castled && !b.castled) return { kind: 'fact', text: 'Your king leaves its safe castled place.', marks: [{ square: b.square, tone: 'bad' }] }
  return null
}

/** What a move does, read from the board. The most important reason comes first. */
export function purposes(fen: string, uci: string): Claim[] {
  const c = new Chess(fen)
  const me = c.turn()
  const foe = other(me)
  const inCheck = c.isCheck()
  const wasHanging = hanging(fen, me)
  const s0 = structure(fen, me)
  const m = c.move(parseUci(uci))
  const after = c.fen()
  const out: Claim[] = []
  const arrow = { from: m.from as Square, to: m.to as Square, tone: 'good' as const }
  const add = (text: string, marks?: Claim['marks'], kind: Claim['kind'] = 'fact') => out.push({ kind, text, marks, arrows: [arrow] })
  const piece = NAME[m.piece]

  for (const h of motifsOf(fen, uci)) add(h.text, h.squares.map((square) => ({ square, tone: 'good' })))
  if (m.captured && !out.some((x) => x.text.includes('takes the'))) {
    const g = exchangeGain(fen, m.to, me)
    add(g > 0 ? `${m.san} takes the ${NAME[m.captured]} and wins ${pts(g)} of material.`
      : VALUE[m.captured] === VALUE[m.piece] ? `${m.san} trades your ${piece} for a ${NAME[m.captured]}.`
        : `${m.san} takes the ${NAME[m.captured]} on ${m.to}.`)
  }
  if (inCheck) add(`${m.san} gets your king out of check.`)
  if (m.san.startsWith('O-O')) add(`${m.san} is castling. Your king moves to a safer place behind its pawns, and your rook joins the game.`)
  const saved = wasHanging.filter((h) => h.square === m.from || !hanging(after, me).some((x) => x.square === h.square))
  if (saved[0] && !m.captured) add(saved[0].square === m.from ? `Your ${NAME[saved[0].type]} was in danger on ${m.from}, and this moves it to safety.` : `This protects your ${NAME[saved[0].type]} on ${saved[0].square}, which was in danger.`, [{ square: saved[0].square, tone: 'info' }])

  const wasAttacked = new Set(realTargets(withTurn(fen, me), m.from).map((t) => t.square))
  const attacks = realTargets(after, m.to).filter((t) => t.type !== 'k' && !wasAttacked.has(t.square))
  if (attacks.length === 1 && exchangeGain(after, m.to, foe) <= 0) add(`It attacks the ${NAME[attacks[0].type]} on ${attacks[0].square}.`, [{ square: attacks[0].square, tone: 'good' }])
  if (s0.undeveloped.includes(m.from)) add(`It develops your ${piece}. That means the piece leaves its starting square and joins the game.`)
  if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to)) add(`The pawn takes space in the centre. The centre is the four middle squares, and pieces there reach more of the board.`)
  else if (m.piece === 'p' && ['c4', 'c5'].includes(m.to)) add('The pawn fights for the centre from the side.')
  if (m.piece === 'n' && s0.outposts.includes(m.to)) add(`${m.to} is an outpost: a safe square for your knight that no enemy pawn can attack.`, [{ square: m.to, tone: 'good' }])
  if (m.piece === 'r' && s0.openFiles.includes(m.to[0])) add(`Your rook takes the open ${m.to[0]}-file. An open file has no pawns, so the rook sees all the way down it.`)
  else if (m.piece === 'r' && s0.halfOpenFiles.includes(m.to[0]) && fileOf(m.from) !== fileOf(m.to)) add(`Your rook moves to the half-open ${m.to[0]}-file and can press on the pawn there.`)
  if (m.piece === 'p' && structure(after, me).passed.includes(m.to)) add(`This is a passed pawn: no enemy pawn can stop it on its way to becoming a queen. It is now on row ${relRank(m.to, me)} of 8.`)
  if (m.piece === 'k' && !m.san.startsWith('O') && !inCheck && structure(fen, me).king.castled === false && c.board().flat().filter(Boolean).length <= 12) add('The king becomes active. In the endgame the king is a strong fighting piece.')
  if (c.isCheck() && !c.isCheckmate() && !out.some((x) => /check/.test(x.text))) add(`${m.san} gives check, so your opponent must answer it.`)
  if (!out.length) {
    const was = new Chess(withTurn(fen, me)).moves({ square: m.from }).length
    const now = new Chess(withTurn(after, me)).moves({ square: m.to }).length
    if ('nbrq'.includes(m.piece) && now > was) add(`Your ${piece} can reach more squares from ${m.to} (${now}) than from ${m.from} (${was}).`)
    else if (m.piece === 'p') {
      const hits = pawnGuards(m.to, me).filter((s) => c.get(s as Square)?.color === foe)
      const rest = pawnGuards(m.to, me).filter((s) => !hits.includes(s))
      add(hits.length ? `The pawn attacks ${hits.map((s) => `the ${NAME[c.get(s as Square)!.type]} on ${s}`).join(' and ')}.` : `The pawn moves to ${m.to}. From there it controls ${rest.join(' and ')}.`)
    }
    else out.push({ kind: 'idea', text: `${m.san} is a quiet move. It makes no threat at once.`, arrows: [arrow] })
  }
  return out
}

function pawnGuards(s: Square, me: Color): string[] {
  const r = Number(s[1]) + (me === 'w' ? 1 : -1)
  return [-1, 1].map((d) => String.fromCharCode(s.charCodeAt(0) + d)).filter((f) => f >= 'a' && f <= 'h').map((f) => f + r)
}
