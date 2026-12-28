// Finds the taught answer for a position, and explains a move with words and arrows.
import { Chess } from 'chess.js'
import { courseOf, type CourseLine } from '../content/courses.ts'
import type { Opening } from '../content/openings.ts'
import { parseUci, toUci } from '../core/board.ts'
import type { Arrow, Claim, Color, Mark, Square } from '../core/types.ts'
import { purposes } from './assess.ts'
import { forOpponent } from './brief.ts'

export interface Step { san: string; uci: string; line: CourseLine; ply: number; note?: string }
interface Tree { lines: CourseLine[]; next: Map<string, Step[]>; ends: Map<string, CourseLine> }
/** The same position can come from another move order, so positions are compared and not moves. */
const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const trees = new Map<string, Tree>()

export function treeOf(o: Opening): Tree {
  const id = `${o.id}:${o.moves.join(' ')}`
  const have = trees.get(id); if (have) return have
  const t: Tree = { lines: courseOf(o), next: new Map(), ends: new Map() }
  for (const line of t.lines) {
    const c = new Chess()
    line.moves.forEach((san, i) => {
      const k = key(c.fen()); const m = c.move(san); const list = t.next.get(k) ?? []
      const old = list.find((s) => s.san === san); const note = line.notes[i + 1]
      if (!old) list.push({ san, uci: toUci(m), line, ply: i, note }); else if (!old.note && note) old.note = note
      t.next.set(k, list)
    })
    if (!t.ends.has(key(c.fen()))) t.ends.set(key(c.fen()), line)
  }
  trees.set(id, t)
  return t
}
export const nextSteps = (o: Opening, fen: string): Step[] => treeOf(o).next.get(key(fen)) ?? []
export const endOf = (o: Opening, fen: string): CourseLine | undefined => treeOf(o).ends.get(key(fen))

/** Takes the reply that was seen least often, so going back and forward brings a new one. */
export function pickReply(steps: Step[], seen: Record<string, number>, rnd: () => number = Math.random): Step {
  const least = Math.min(...steps.map((s) => seen[s.san] ?? 0))
  const fresh = steps.filter((s) => (seen[s.san] ?? 0) === least)
  return fresh[Math.floor(rnd() * fresh.length)]
}

export interface Told { text: string; facts: Claim[]; arrows: Arrow[]; marks: Mark[] }
const squaresIn = (t: string) => [...new Set([...t.matchAll(/(?<![A-Za-z])([a-h][1-8])(?![a-z0-9])/g)].map((m) => m[1] as Square))]

/** Why a move is played: the written reason first, then what can be read from the board. The arrows show the squares the text talks about. */
export function tell(fen: string, uci: string, me: Color, note?: string): Told {
  const c = new Chess(fen); const mine = c.turn() === me
  const facts = purposes(fen, uci).map((p) => (mine ? p : { ...p, text: forOpponent(p.text) }))
  const m = c.move(parseUci(uci)); const to = m.to as Square
  const text = note ?? facts[0]?.text ?? ''
  const rest = (note ? facts : facts.slice(1)).filter((f) => f.text !== text && !(note && /^This (brings out|pawn)|controls|sees more/.test(f.text))).slice(0, 1)
  const arrows: Arrow[] = [{ from: m.from as Square, to, tone: mine ? 'good' : 'bad' }]; const marks: Mark[] = []
  for (const s of squaresIn([text, ...rest.map((r) => r.text)].join(' '))) {
    if (s === m.from || s === to) continue
    if (arrows.length < 4 && c.attackers(s, m.color).includes(to)) arrows.push({ from: to, to: s, tone: 'info' }); else if (marks.length < 3) marks.push({ square: s, tone: 'info' })
  }
  return { text, facts: rest.map(({ kind, text: t }) => ({ kind, text: t })), arrows, marks }
}
