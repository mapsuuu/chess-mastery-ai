// Board facts that the "Think it through" lessons state in words. scripts/check-content.ts proves each one on the board.
// The lesson page draws the same facts on the board after you answer.
// "f2 blocks g3": f2 is the first piece on a line of the bishop, rook or queen on g3.   "g5 guards f4": the piece on g5 attacks or protects f4.
// "never w d4": no white pawn can ever attack d4.   "isolated e4", "open e", "worst b3": the app's own detector agrees.
// "Bb7: b7 guards e4": true after that move.   "2: ...": in the second position.   "3: ...": in the position where the rule fails.
import type { Arrow, Mark, Square } from '../core/types.ts'

/** Turns the facts of one position into arrows and marks. `part`: 1 main, 2 second, 3 where the rule fails. */
export function drawFacts(id: string, part: 1 | 2 | 3, after?: string): { arrows: Arrow[]; marks: Mark[] } {
  const arrows: Arrow[] = []; const marks: Mark[] = []
  for (const raw of PROOFS[id] ?? []) {
    const m = /^(?:([23]): )?(?:(\S+): )?(.+)$/.exec(raw)!
    if (Number(m[1] ?? 1) !== part || m[2] !== after) continue
    const [x, verb, y] = m[3].split(' ') as [Square, string, Square]
    if (verb === 'guards') arrows.push({ from: x, to: y, tone: 'info' })
    else if (verb === 'blocks') { arrows.push({ from: y, to: x, tone: 'bad' }); marks.push({ square: x, tone: 'bad' }) }
    else if (m[3].startsWith('never')) marks.push({ square: y, tone: 'good' })
    else if (m[3].startsWith('open')) for (let r = 1; r <= 8; r++) marks.push({ square: `${verb}${r}` as Square, tone: 'info' })
    else marks.push({ square: verb as Square, tone: m[3].startsWith('passed') ? 'good' : 'bad' })
  }
  // Some lessons are about a square that is still empty: then show what the piece will do there.
  if (part === 1 && !after && !arrows.length && !marks.length) { const next = (PROOFS[id] ?? []).map((r) => /^(\S+): .+ guards /.exec(r)?.[1]).find((x) => x && !/^[23]$/.test(x)); if (next) return drawFacts(id, 1, next) }
  return { arrows, marks }
}

export const PROOFS: Record<string, string[]> = {
  'worst-piece': ['worst b3', 'd5 blocks b3', 'a5 guards b3', 'Bc2: c2 guards e4', '2: worst c8', '2: d4 guards e4', '2: Bb7: b7 guards e4', '3: worst d3', '3: d3 guards f3', '3: e2 guards e4'],
  outpost: ['d5 guards c6', 'e5 guards d4', 'never w d4', 'Nd4: d4 guards f3', '2: b5 guards a4', '2: d4 guards c5', '2: never b c5', '3: g7 guards e8', '3: g7 guards f5', '3: never b f5'],
  'open-file': ['open e', 'e4 guards e8', '2: open c', '2: Rc1: c1 guards c6', '3: open e', '3: c3 guards d1', '3: b2 guards c3'],
  centre: ['c3 guards d4', 'f3 guards d4', 'd2 blocks c1', 'd4: c1 guards g5', '2: e3 blocks e1', '2: d3 guards e4', '2: f3 guards e4', '2: e4: e1 guards e4', '3: d4 guards e5', '3: f3 guards e5', '3: f4 guards e5', '3: c6 guards e5'],
  'free-bishop': ['worst b7', 'd5 blocks b7', 'c6: c6 guards d5', '2: c6 blocks b7', '2: c5: c5 guards d4', '2: c5: b7 guards f3', '3: c6 guards b5', '3: e2 guards b5', '3: f4 guards e5'],
  'weak-pawn': ['e4 guards f3', 'isolated a6', 'isolated e4', 'Be2: e2 guards a6', '2: d3 guards c5', '2: isolated a2', '2: Ra5: a5 guards a2', '3: isolated e3', '3: e8 guards b8', '3: a7 guards b8'],
  'other-side': ['f2 blocks g3', 'e5 blocks g3', 'g5 guards f4', 'g5 guards h4', '2: b5: b5 guards a4', '3: d4 guards c3', '3: g5 guards e6'],
  'trade-best': ['d5 guards e7', 'never b d5', 'e6 guards d5', '2: c6 guards e5', '2: f4 guards e5', '3: d5 guards e4', '3: f3 guards d4'],
  'pawn-break': ['isolated d4', 'c4 guards d5', 'c3 guards d5', 'c6 guards d4', '2: d2 guards e4', '2: d3 guards e4', '3: isolated d4', '3: g5 guards c1'],
  'king-attack': ['h5 guards g6', 'g6 blocks h5', 'f5: f5 guards g6', 'f5: f5 guards e6', '2: h3: h3 guards g2', '3: g5 guards h6', '3: Bh6: h6 guards f8', '3: f7 blocks f8'],
  'rook-second-row': ['Rd2: d2 guards b2', 'Rd2: d2 guards e2', '2: Rd2: d2 guards g2', '3: e6 guards h3', '3: d6 guards h2'],
  'active-king': ['Kc5: c5 guards c4', '2: Kf4: f4 guards g5', '3: a2 guards a4', '3: g5 guards f4'],
  'passed-pawns': ['passed e5', 'passed f4', 'e4: e4 guards f3', '2: passed e4', '2: e3: e3 guards d2', '2: e3: b7 guards g2', '3: passed f4', '3: d3 guards e5', '3: Bd4: d4 guards e5'],
  'stop-plan': ['h6 guards g7', 'f6: f6 guards g5', '2: h4 guards h2', '2: g4 guards h2', '2: h3: h3 guards g4', '3: e7 guards g5', '3: f3 guards g5', '3: e7 blocks d8'],
  'trade-ahead': ['c5 guards f5', 'c5 guards c2', 'b3 guards c4', '2: d5 guards c3', '2: d5 guards e3', '2: c3 guards d5', '3: g5 blocks h6', '3: g5 guards e6'],
  'two-bishops': ['h5 guards g3', 'g3 guards d6', '2: b5 guards d4', '2: e3 guards d4', '2: d4 guards f3', '3: g6 guards e5', '3: d4 guards e5', '3: f4 guards d3', '3: f6 guards d4'],
}
