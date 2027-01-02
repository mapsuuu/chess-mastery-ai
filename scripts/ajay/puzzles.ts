// Turns moments from Ajay AI's own games into puzzles. Every White move must be the only good one, checked with a longer search.
// Run: node scripts/ajay/puzzles.ts <games.json> <puzzles.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { exchangeGain } from '../../src/core/board.ts'
import { key, mv, pool, THEM, US, win } from './fish.ts'

const [inp, out] = process.argv.slice(2)
// <games.json> may be several files, joined with commas.
const spots = inp.split(',').flatMap((f) => (JSON.parse(readFileSync(f, 'utf8')) as { spots: { before: string; uci: string; fen: string; gap: number }[] }).spots)
const until = Date.now() + 75000
const seen = new Set<string>(); const todo = spots.filter((s) => { const k = key(s.fen); return !seen.has(k) && seen.add(k) }).sort((a, b) => b.gap - a.gap)
const found: any[] = []
await pool(todo, 10, async (f, s) => {
  const c = new Chess(s.fen); const sol: string[] = []; let gift = false; let quiet = false; let mate = 0
  while (sol.length < 11 && !c.isGameOver()) {
    const { lines } = await f.go(c.fen(), `nodes ${sol.length ? 120000 : 250000}`, { multipv: 2 })
    const [a, b] = lines; const mating = a.cp > 90000
    // One clear answer only: the second move must be much worse, or not a mate at all.
    const only = !b || (mating ? b.cp < 1000 : a.cp >= 150 && win(a.cp) - win(b.cp) >= 20 && b.cp < 500)
    if (!only || a.cp < 150) break
    if (!sol.length && mating) mate = Math.ceil((100000 - a.cp) / 100)
    const m = c.move(mv(a.uci)); sol.push(a.uci)
    if (!gift && exchangeGain(c.fen(), m.to, THEM) - (m.captured ? { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[m.captured] : 0) >= 2) gift = true
    if (sol.length === 1 && !m.captured && !c.isCheck()) quiet = true
    if (c.isGameOver()) break
    const u = (await f.go(c.fen(), 'nodes 60000')).best; c.move(mv(u)); sol.push(u)
  }
  if (sol.length % 2 === 0) sol.pop()
  const moves = (sol.length + 1) / 2
  if (moves < 2) return
  const done = new Chess(s.fen); for (const u of sol) done.move(mv(u))
  if (mate && !done.isCheckmate()) mate = 0
  found.push({ fen: s.before, moves: [s.uci, ...sol].join(' '), rating: 900 + moves * 200 + (gift ? 200 : 0) + (quiet ? 200 : 0), themes: [...(mate === moves && moves <= 4 ? [`mateIn${moves}`] : []), ...(gift ? ['sacrifice'] : []), ...(quiet ? ['quietMove'] : []), ...(moves >= 3 ? ['long'] : [])], score: moves + (gift ? 3 : 0) + (mate ? 2 : 0) + (quiet ? 1 : 0) })
}, until)
found.sort((a, b) => b.score - a.score)
writeFileSync(out, JSON.stringify(found.slice(0, 40).sort((a, b) => a.rating - b.rating).map(({ score: _, ...p }, i) => ({ id: `${US === 'w' ? 'ajay' : 'ajayb'}-${i + 1}`, ...p }))))
console.log('tried', todo.length, 'good puzzles', found.length, 'with a sacrifice', found.filter((p) => p.themes.includes('sacrifice')).length, 'mates', found.filter((p) => p.themes.some((t: string) => t.startsWith('mate'))).length, 'first five', found.slice(0, 5).map((p) => p.themes.join('+') + ':' + p.moves))
