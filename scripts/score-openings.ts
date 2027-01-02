// Measures the main line of every opening with Stockfish: node scripts/score-openings.ts
import { writeFileSync } from 'node:fs'
import { OPENINGS } from '../src/content/openings.ts'
import { checkOpening } from '../src/training/opening-check.ts'
import { nodeEngine } from '../tests/node-engine.ts'
const depth = 17
const out: Record<string, { lost: number; win: number; score: string; worst: string }> = {}
let i = 0
await Promise.all(Array.from({ length: 8 }, async () => {
  const e = nodeEngine()
  while (i < OPENINGS.length) {
    const o = OPENINGS[i++]
    const r = await checkOpening(e, o.moves, o.side, { depth })
    const w = r.moves.toSorted((a, b) => b.loss - a.loss)[0]
    out[o.id] = { lost: Math.round(r.lost * 10) / 10, win: Math.round(r.win), score: r.score, worst: w.loss ? w.san : '' }
  }
  e.dispose()
}))
const body = OPENINGS.map((o) => `  '${o.id}': ${JSON.stringify(out[o.id]).replace(/"(\w+)":/g, ' $1: ').replace(/"/g, '\'').replace(/^\{ /, '{ ').replace(/\}$/, ' }')},`).join('\n')
writeFileSync('src/content/opening-scores.ts', `// Made by scripts/score-openings.ts with Stockfish 19 at depth ${depth}. Do not edit by hand.\n/** lost: winning chances (of 100) your own moves give away in the main line. win: your chances after it. */\nexport const SCORES: Record<string, { lost: number; win: number; score: string; worst: string }> = {\n${body}\n}\n`)
console.log(body)
