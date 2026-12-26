// Complete games between two opponent levels, from different openings, each opening played with both colours.
// node scripts/match.ts <level A> <level B> [games] [seconds]   Adds its result to test-reports/match.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { OPENINGS } from '../src/content/openings.ts'
import { parseUci } from '../src/core/board.ts'
import { cpFor } from '../src/core/score.ts'
import { chooseMove, type Level } from '../src/opponent/opponent.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const [a, b] = process.argv.slice(2, 4) as Level[]
const games = Number(process.argv[4] ?? 20); const until = Date.now() + Number(process.argv[5] ?? 300) * 1000
let next = 0; let plies = 0
const r = { a, b, played: 0, winA: 0, draw: 0, winB: 0, byMate: 0, byRule: 0, byScore: 0, illegal: 0, stopped: 0 }
await Promise.all(Array.from({ length: 3 }, async () => {
  const e = nodeEngine()
  while (next < games && Date.now() < until) {
    const n = next++; const c = new Chess()
    for (const m of OPENINGS[(n >> 1) % OPENINGS.length].moves.slice(0, 6)) c.move(m)
    const white = n % 2 ? b : a
    while (!c.isGameOver() && c.history().length < 240 && Date.now() < until) {
      const uci = await chooseMove(e, c.fen(), c.turn() === 'w' ? white : white === a ? b : a, 'balanced')
      try { c.move(parseUci(uci)) } catch { r.illegal++; break }
    }
    if (!c.isGameOver() && Date.now() >= until && c.history().length < 240) { r.stopped++; continue }
    plies += c.history().length; r.played++
    let won: Level | null = null
    if (c.isCheckmate()) { r.byMate++; won = c.turn() === 'w' ? (white === a ? b : a) : white }
    else if (c.isGameOver()) r.byRule++
    else { r.byScore++; const cp = cpFor((await e.analyse(c.fen(), { depth: 14 })).lines[0].score, 'w'); if (Math.abs(cp) > 300) won = cp > 0 ? white : white === a ? b : a }
    if (!won) r.draw++; else if (won === a) r.winA++; else r.winB++
  }
  e.dispose()
}))
const file = 'test-reports/match.json'
const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown> : {}
all[`${a} - ${b}`] = { ...r, averageMoves: Math.round(plies / 2 / Math.max(1, r.played)) }
writeFileSync(file, JSON.stringify(all, null, 1)); console.log(JSON.stringify(all[`${a} - ${b}`]))
