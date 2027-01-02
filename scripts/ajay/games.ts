// Full games, opening to ending: Ajay AI is White against every strength. Also collects favourite squares, slips and puzzle positions.
// Run: node scripts/ajay/games.ts <book.json> <games.json> <games per strength> [hunt]   (hunt: many short games, only to look for puzzles)
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ELOS, firstMove, foe, key, mv, pool, THEM, US, win } from './fish.ts'

const [inp, out, per = '12', hunt] = process.argv.slice(2)
const { book } = JSON.parse(readFileSync(inp, 'utf8'))
const N = hunt ? 15000 : 40000
const jobs = Array.from({ length: Number(per) }, () => (hunt ? [600, 1000, 1500, 2000] : [...ELOS, 0])).flat()
const games: { elo: number; result: string; plies: number; pgn: string }[] = []
const spots: { before: string; uci: string; fen: string; gap: number; cp: number }[] = []
const homes: Record<string, number> = {}; let home = 0
await pool(jobs, 10, async (f, elo) => {
  const c = new Chess(); const m0 = c.move(US === 'w' ? 'e4' : firstMove())
  const at: Record<string, string> = {}; for (const r of US === 'w' ? ['a1', 'b1', 'c1', 'd1', 'e1', 'f1', 'g1', 'h1', 'c2', 'd2', 'f2'] : ['a8', 'b8', 'c8', 'd8', 'e8', 'f8', 'g8', 'h8', 'c7', 'd7', 'e7', 'f7']) at[r] = r
  const line: { before: string; lan: string; after: string; san: string; from: string; to: string }[] = [m0]; const seen = new Set<string>()
  while (!c.isGameOver() && line.length < (hunt ? 100 : 300)) {
    if (c.turn() === THEM) { const u = elo ? await foe(f, c, elo, N) : (await f.go(c.fen(), `nodes ${N}`)).best; const m = c.move(mv(u)); line.push(m); seen.add(key(m.after)); for (const k in at) if (at[k] === m.to) delete at[k]; continue }
    const fen = c.fen(); const b = book[key(fen)]; let uci = b?.[0]
    if (!uci) {
      const { lines } = await f.go(fen, `nodes ${N}`, { multipv: 3 })
      const fresh = (u: string) => { const d = new Chess(fen); d.move(mv(u)); return !seen.has(key(d.fen())) }
      const l = lines[0].cp < 60 ? lines[0] : lines.find((x) => x.cp >= 60 && fresh(x.uci)) ?? lines[0]
      uci = l.uci
      const gap = win(lines[0].cp) - win(lines[1]?.cp ?? lines[0].cp); const last = line.at(-1)!
      if (gap >= 20 && lines[0].cp >= 150) spots.push({ before: last.before, uci: last.lan, fen, gap, cp: lines[0].cp })
    }
    const m = c.move(mv(uci)); line.push(m); seen.add(key(m.after)); for (const k in at) if (at[k] === m.from) { at[k] = m.to; break }
    if (m.san.startsWith('O-O')) { const long = m.san.startsWith('O-O-O'); const row = US === 'w' ? '1' : '8'; if (at[(long ? 'a' : 'h') + row]) at[(long ? 'a' : 'h') + row] = (long ? 'd' : 'f') + row }
    if (line.length === (US === 'w' ? 21 : 22)) { home++; for (const k in at) homes[`${k}>${at[k]}`] = (homes[`${k}>${at[k]}`] ?? 0) + 1 }
  }
  games.push({ elo, result: c.isCheckmate() ? (c.turn() === THEM ? 'win' : 'loss') : 'draw', plies: line.length, pgn: line.map((m) => m.san).join(' ') })
})
writeFileSync(out, JSON.stringify({ games, spots, homes, home }))
for (const e of [...ELOS, 0]) { const g = games.filter((x) => x.elo === e); console.log(e || 'full', ['win', 'draw', 'loss'].map((r) => `${r} ${g.filter((x) => x.result === r).length}`).join(' '), 'avg moves', (g.reduce((a, x) => a + x.plies, 0) / g.length / 2).toFixed(0)) }
console.log('puzzle positions', spots.length)
