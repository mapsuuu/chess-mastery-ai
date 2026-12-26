// Finds statements about the board in ordinary sentences, so the checker can test them:
//   "the pawn on d4 attacks the knight on c3", "The knight on d2 and the bishop on d3 guard e4",
//   "The rook attacks g2", "Your knight on c6 is attacked by a pawn", "Nobody protects the pawn on e5".
// It does not understand every sentence. What it cannot read is listed as such in docs/CONTENT_AUDIT.md.
import { Chess } from 'chess.js'
import { structure } from '../src/core/structure.ts'
import type { Square } from '../src/core/types.ts'

const P = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' } as const
type Word = keyof typeof P
/** `kind` move: the piece can really go to the square. isolated or passed: a pawn on `to` with that property. */
export interface Said { sentence: string; pieces: { word: Word; at?: Square }[]; to: Square; target?: Word; none?: boolean; kind?: 'move' | 'isolated' | 'passed' }

const N = '(?:pawn|knight|bishop|rook|queen|king)'; const SQ = '[a-h][1-8]'
const WHO = "(?:the |a |an |your |its |White's |Black's |white's |black's )?(?:own |other |white |black |passed |weak |isolated )*"
const ONE = `${WHO}${N}(?: on ${SQ})?`
const MANY = `${ONE}(?:(?:, (?:and )?| and |, and behind it )${ONE})*`
const VERB = '(?:guards?|attacks?|attacked|protects?|defends?|hits?|looks? at|looks? down the diagonal at|sees?)'
const SOFT = '(?:also |now |still |already |both |all |simply |would |could |again |would then |then )*'
const GOAL = `(?:${WHO}(${N}) on )?(${SQ})`
const re = (t: string, f = 'gi') => new RegExp(t, f)

export const sentences = (text: string) => text.split(/(?<=[.?!])\s+/).filter(Boolean)
const units = (t: string) => [...t.matchAll(re(`(${N})(?: on (${SQ}))?`))].map((m) => ({ word: m[1].toLowerCase() as Word, ...(m[2] && { at: m[2] as Square }) }))

export function claimsIn(text: string): Said[] {
  const out: Said[] = []; let last: { word: Word; at?: Square } | undefined
  for (const sentence of sentences(text)) {
    // "It also attacks d6." speaks about the first piece of the sentence before.
    const it = re(`^(?:From there |There )?it ${SOFT}${VERB} ${GOAL}`, 'i').exec(sentence)
    if (it && last && !/\b(cannot|not)\b/.test(it[0])) out.push({ sentence, pieces: [last], to: it[2] as Square, ...(it[1] && { target: it[1].toLowerCase() as Word }) })
    last = units(sentence)[0] ?? last
    for (const m of sentence.matchAll(re(`${WHO}(${N})(?: on (${SQ}))? ${SOFT}(?:can |then |will |simply |now |must )*(?:takes?|jumps? to|goes to|go to|comes to|reaches|arrives on|steps from ${SQ} to|lands on) (?:on )?${GOAL}`))) out.push({ sentence, pieces: [{ word: m[1].toLowerCase() as Word, ...(m[2] && { at: m[2] as Square }) }], to: m[4] as Square, kind: 'move' })
    for (const m of sentence.matchAll(re(`(?:pawn on (${SQ})|both (${SQ}) and (${SQ})|both the pawn on (${SQ}) and the pawn on (${SQ})) (?:is|are) (?:now )?(isolated|passed)`))) for (const q of m.slice(1, 6)) if (q) out.push({ sentence, pieces: [], to: q as Square, kind: m[6].toLowerCase() as 'isolated' | 'passed' })
    for (const m of sentence.matchAll(re(`(?:nobody|nothing|no piece) (?:protects?|guards?|defends?) ${GOAL}`))) out.push({ sentence, pieces: [], to: m[2] as Square, ...(m[1] && { target: m[1].toLowerCase() as Word }), none: true })
    // "... guard e5: the pawn on d4, the knight on f3 and the bishop on f4"
    const list = re(`(?:guard|attack|protect) (${SQ}): (${MANY})`, 'i').exec(sentence)
    if (list) { out.push({ sentence, pieces: units(list[2]), to: list[1] as Square }); continue }
    for (const m of sentence.matchAll(re(`(${MANY}) ${SOFT}${VERB} ${GOAL}`))) {
      if (/\b(cannot|not|no longer|only)\b/i.test(sentence.slice(Math.max(0, m.index - 12), m.index + m[0].length).replace(/^only /i, '')) && !/^only/i.test(sentence)) continue
      out.push({ sentence, pieces: units(m[1]), to: m[3] as Square, ...(m[2] && { target: m[2].toLowerCase() as Word }) })
    }
    for (const m of sentence.matchAll(re(`${WHO}(${N}) on (${SQ}) is (?:attacked|guarded|protected) by (${ONE})`))) out.push({ sentence, pieces: units(m[3]), to: m[2] as Square, target: m[1].toLowerCase() as Word })
    for (const m of sentence.matchAll(re(`(?<!on )(${SQ}) is (?:attacked|guarded|protected) by (${ONE})`))) out.push({ sentence, pieces: units(m[2]), to: m[1] as Square })
  }
  return out
}

/** True when every named piece really guards or attacks the square in this position. */
export function trueOn(fen: string, s: Said): boolean {
  const c = new Chess(fen); const goal = c.get(s.to)
  if (s.kind === 'isolated' || s.kind === 'passed') return goal?.type === 'p' && structure(fen, goal.color)[s.kind].includes(s.to)
  if (s.kind === 'move') {
    if (s.target && goal?.type !== P[s.target]) return false
    const p = s.pieces[0]
    // A plan may speak about the side that is not to move.
    let turned: Chess | null = null; try { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; turned = new Chess(f.join(' ')) } catch { /* not possible here */ }
    return [...c.moves({ verbose: true }), ...(turned?.moves({ verbose: true }) ?? [])].some((m) => m.to === s.to && m.piece === P[p.word] && (!p.at || p.at === m.from))
  }
  if (s.target && goal?.type !== P[s.target]) return false
  if (s.none) return !!goal && !c.attackers(s.to, goal.color).length
  return (['w', 'b'] as const).some((side) => {
    const from = c.attackers(s.to, side)
    return s.pieces.every((p) => { const i = from.findIndex((q) => c.get(q)!.type === P[p.word] && (!p.at || p.at === q)); if (i >= 0) from.splice(i, 1); return i >= 0 })
  })
}
