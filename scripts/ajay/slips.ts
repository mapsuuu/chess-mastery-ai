// Finds out which replies people would likely play. Test opponents (600 to 2000) move from the most common book positions, and every reply they choose gets a likelihood.
// Run: SIDE=b node scripts/ajay/slips.ts <book.json> <out.json> [positions]
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { foe, key, mv, opening, pool, win } from './fish.ts'
const [inp, out, count = '300'] = process.argv.slice(2)
const data = JSON.parse(readFileSync(inp, 'utf8')) as { book: Record<string, [string, number, number, number]> }; const { book } = data
const spots: { fen: string; w: number; cp: number }[] = []; const seen = new Set<string>()
const walk = (fen: string, d: number) => { const k = key(fen); const x = book[k]; if (!x || seen.has(k) || d > 9) return; seen.add(k); const c = new Chess(fen); c.move(mv(x[0])); if (c.isGameOver()) return; spots.push({ fen: c.fen(), w: x[2], cp: x[1] }); for (const m of c.moves({ verbose: true })) walk(m.after, d + 1) }
for (const m of opening().moves({ verbose: true })) walk(m.after, 1)
spots.sort((a, b) => b.w - a.w); let added = 0; let bad = 0
await pool(spots.slice(0, Number(count)), 10, async (f, s) => {
  const tally: Record<string, number> = {}; for (let i = 0; i < 32; i++) { const u = await foe(f, new Chess(s.fen), [600, 1000, 1500, 2000][i % 4], 4000); tally[u] = (tally[u] ?? 0) + 1 }
  for (const [u, n] of Object.entries(tally)) {
    if (n < 2) continue
    const c = new Chess(s.fen); c.move(mv(u)); if (c.isGameOver()) continue; const k = key(c.fen())
    if (!book[k]) { const a = (await f.go(c.fen(), 'nodes 400000')).lines[0]; book[k] ??= [a.uci, Math.max(-3000, Math.min(3000, a.cp)), 0, 0]; added++ }
    book[k][2] = Math.max(book[k][2], Number((s.w * n / 32).toFixed(5))); if (win(book[k][1]) - win(s.cp) >= 15) bad++
  }
})
writeFileSync(out, JSON.stringify(data)); console.log('looked at', Math.min(spots.length, Number(count)), 'added', added, 'likely mistakes', bad)
