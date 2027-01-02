// Gives every position of the master games one deeper engine score, so the bar and the text always agree.
// Usage: node scripts/deepen-masters.ts [depth]
import { readFileSync, writeFileSync } from 'node:fs'
import { fenAfter } from '../src/core/board.ts'
import { nodeEngine } from '../tests/node-engine.ts'
const depth = Number(process.argv[2] ?? 19)
interface Ply { san: string; uci: string; score: unknown; best: string; bestLine: string[]; deep?: { best: { san: string[]; score: unknown }[]; after: { score: unknown } } }
const data = JSON.parse(readFileSync('public/data/masters.json', 'utf8')) as Record<string, { plies: Ply[]; final: unknown }>
const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const jobs = Object.values(data).flatMap((g) => { const ucis = g.plies.map((p) => p.uci); return [...g.plies.keys(), g.plies.length].map((i) => ({ g, i, fen: fenAfter(start, ucis.slice(0, i)) })) })
console.log(jobs.length, 'positions')
let at = 0
await Promise.all(Array.from({ length: 8 }, async () => {
  const e = nodeEngine()
  while (at < jobs.length) {
    const { g, i, fen } = jobs[at++]
    const known = g.plies[i - 1]?.deep?.after.score ?? g.plies[i]?.deep?.best[0].score
    const l = (await e.analyse(fen, { depth })).lines[0]
    if (!l) continue
    if (i === g.plies.length) g.final = known ?? l.score
    else Object.assign(g.plies[i], { score: known ?? l.score, best: l.san[0], bestLine: l.san.slice(0, 7) })
  }
  e.dispose()
}))
writeFileSync('public/data/masters.json', JSON.stringify(data))
console.log('done')
