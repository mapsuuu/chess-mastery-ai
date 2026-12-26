// "Find it on the board" questions made from real game positions. The board detectors are the judge.
import { Chess } from 'chess.js'
import { other, pieces, pins, relRank, sideName, withTurn } from '../core/board.ts'
import { phase, structure, type Structure } from '../core/structure.ts'
import type { Color, Square } from '../core/types.ts'
import type { Task } from '../content/lessons.ts'

type Find = (fen: string, c: Color) => Square[]
const from = (k: 'isolated' | 'doubled' | 'backward' | 'passed' | 'outposts' | 'weak' | 'badBishops'): Find => (fen, c) => structure(fen, c)[k]
const file = (k: 'openFiles' | 'halfOpenFiles'): Find => (fen, c) => (structure(fen, c) as Structure)[k].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}` as Square))

interface Concept { ask: (who: string) => string; explain: (a: Square[], who: string) => string; find: Find; max: number; allow?: (fen: string) => boolean }
const list = (a: Square[]) => a.join(' and ')
export const CONCEPTS: Record<string, Concept> = {
  isolated: { ask: (w) => `Tap an isolated pawn of ${w}.`, explain: (a) => `The answer is ${list(a)}. There is no pawn of the same colour on the files next to it.`, find: from('isolated'), max: 2 },
  doubled: { ask: (w) => `Tap a doubled pawn of ${w}.`, explain: (a) => `The answer is ${list(a)}. Two pawns stand on the same file.`, find: from('doubled'), max: 2 },
  backward: { ask: (w) => `Tap a backward pawn of ${w}.`, explain: (a) => `The answer is ${list(a)}. Its neighbours have moved ahead, and the square in front of it is guarded.`, find: from('backward'), max: 1 },
  passed: { ask: (w) => `Tap a passed pawn of ${w}.`, explain: (a) => `The answer is ${list(a)}. No enemy pawn can block it or capture it on its way.`, find: from('passed'), max: 2 },
  outposts: { ask: (w) => `Tap an outpost square for ${w}.`, explain: (a, w) => `The answer is ${list(a)}. A pawn of ${w} guards it, and no enemy pawn can ever attack it.`, find: from('outposts'), max: 2 },
  'strong-squares': { ask: (w) => `Tap a strong square for ${w}: safe from enemy pawns and guarded by a pawn.`, explain: (a) => `The answer is ${list(a)}.`, find: from('outposts'), max: 2 },
  'open-files': { ask: () => 'Tap any square on a fully open file.', explain: (a) => `The ${[...new Set(a.map((s) => s[0]))].join('- and ')}-file has no pawns at all.`, find: file('openFiles'), max: 8 },
  'half-open': { ask: (w) => `Tap any square on a half-open file for ${w}.`, explain: (a, w) => `On the ${[...new Set(a.map((s) => s[0]))].join('- and ')}-file ${w} has no pawn, but the other side has one.`, find: file('halfOpenFiles'), max: 8 },
  bishops: { ask: (w) => `Tap the bad bishop of ${w}.`, explain: (a) => `The answer is ${list(a)}. Its own pawns stand on its colour and block it.`, find: from('badBishops'), max: 1 },
  pin: { ask: (w) => `Tap the pinned piece of ${w}.`, explain: (a) => `The answer is ${list(a)}. If it moves, the more valuable piece behind it is exposed.`, find: (f, c) => pins(f, c).filter((p) => p.absolute).map((p) => p.front.square), max: 1 },
}

/** Builds `n` different questions. `rnd` returns 0..1, so tests can repeat the same ones. */
export function spotTasks(concept: string, fens: string[], n: number, rnd: () => number = Math.random): Task[] {
  const k = CONCEPTS[concept]
  if (!k) return []
  const out: Task[] = []
  const begin = Math.floor(rnd() * fens.length)
  for (let i = 0; i < fens.length && out.length < n; i++) {
    const raw = fens[(begin + i * 7) % fens.length]
    const who: Color = rnd() < 0.5 ? 'w' : 'b'
    for (const c of [who, other(who)]) {
      const fen = withTurn(raw, c)
      const count = pieces(new Chess(fen, { skipValidation: true })).length
      if (count < 10 || (concept !== 'passed' && phase(fen) === 'endgame' && count < 14)) continue
      const a = [...new Set(k.find(fen, c))]
      if (!a.length || a.length > k.max || (concept.endsWith('squares') && a.some((s) => relRank(s, c) < 4))) continue
      out.push({ type: 'square', ask: k.ask(sideName(c)), fen, answer: a, explain: k.explain(a, sideName(c)) })
      break
    }
  }
  return out
}
