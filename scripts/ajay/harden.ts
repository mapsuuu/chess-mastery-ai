// Makes the book harder to beat. Every White move is checked with a deep search and replaced when it is not close to the best.
// The book also grows: every legal Black answer on move 2, then the strongest and the most natural answers after that.
// Run: node scripts/ajay/harden.ts <book.json> <out.json> <positions> [nodes]
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ANCHORS, Fish, key, mv, opening } from './fish.ts'

const [inp, out, max = '3600', nodes = '350000'] = process.argv.slice(2)
const { book, trained } = JSON.parse(readFileSync(inp, 'utf8')) as { trained: number; book: Record<string, [string, number, number, number]> }
const fresh: typeof book = {}; const q: { fen: string; p: number; d: number }[] = []
const c0 = opening(); for (const m of c0.moves({ verbose: true })) q.push({ fen: m.after, p: 10, d: 1 })
let replaced = 0; let busy = 0; const t0 = Date.now(); let worst = 999
await Promise.all(Array.from({ length: 10 }, async () => {
  const f = new Fish(); await f.start()
  while (Object.keys(fresh).length < Number(max) && Date.now() - t0 < 540000) {
    if (!q.length) { if (!busy) break; await new Promise((r) => setTimeout(r, 20)); continue }
    let bi = 0; for (let i = 1; i < q.length; i++) if (q[i].p > q[bi].p) bi = i
    const x = q.splice(bi, 1)[0]; const k = key(x.fen); if (fresh[k] || new Chess(x.fen).isGameOver()) continue
    const had = book[k]; fresh[k] = ['', 0, 0, 0]; busy++
    const { lines } = await f.go(x.fen, `nodes ${had ? nodes : Number(nodes) / 2}`, { multipv: 3 }); let pick = { uci: lines[0].uci, cp: lines[0].cp }
    const want = ANCHORS[k] ?? had?.[0]
    if (want && want !== pick.uci) {
      const c = new Chess(x.fen); c.move(mv(want)); const cp = lines.find((l) => l.uci === want)?.cp ?? (await f.go(c.fen(), `nodes ${nodes}`)).lines[0]?.cp ?? 99000
      // The fixed first moves stay. Anything else must be nearly as good as the best move.
      if (ANCHORS[k] || pick.cp - cp <= 18 || (cp > 250 && pick.cp - cp < 120)) pick = { uci: want, cp }; else replaced++
    }
    // New positions are rare ones: they must not push the usual answers out of the lessons.
    fresh[k] = [pick.uci, Math.max(-3000, Math.min(3000, pick.cp)), had?.[2] ?? Number((0.00003 * Math.min(10, x.p)).toFixed(6)), had?.[3] ?? 0]; if (x.d > 1) worst = Math.min(worst, pick.cp)
    const c = new Chess(x.fen); c.move(mv(pick.uci))
    if (!c.isGameOver()) {
      const all = c.moves({ verbose: true }); const r = (await f.go(c.fen(), 'nodes 40000', { multipv: 6 })).lines
      // x.p orders the work: all answers on move 2 first, then known positions, then good answers by strength.
      for (const m of all) { const at = r.findIndex((l) => l.uci === m.lan); const known = !!book[key(m.after)]; if (x.d === 1) q.push({ fen: m.after, p: 9, d: 2 }); else if (known) q.push({ fen: m.after, p: 8, d: x.d + 1 }); else if (at >= 0 && x.d < 12 && pick.cp < 500) q.push({ fen: m.after, p: (4 / x.d) * Math.exp(-(r[at].cp - r[0].cp) / 60), d: x.d + 1 }) }
    }
    busy--
  }
  f.stop()
}))
for (const k in fresh) if (!fresh[k][0]) delete fresh[k]
// Keep only what can still come up.
const live = new Set<string>(); const todo = c0.moves({ verbose: true }).map((m) => m.after)
while (todo.length) { const fen = todo.pop()!; const k = key(fen); if (!fresh[k] || live.has(k)) continue; live.add(k); const c = new Chess(fen); c.move(mv(fresh[k][0])); for (const m of c.moves({ verbose: true })) todo.push(m.after) }
for (const k in fresh) if (!live.has(k)) delete fresh[k]
writeFileSync(out, JSON.stringify({ trained, book: fresh }))
console.log('positions', Object.keys(fresh).length, 'replaced', replaced, 'worst score for us', worst, 'below -15 / -60 / -90:', [15, 60, 90].map((n) => Object.values(fresh).filter((x) => x[1] < -n).length).join(' '), `${Math.round((Date.now() - t0) / 1000)} s`)
