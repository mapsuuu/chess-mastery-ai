// Turns the training into a book: the most likely positions first, every move checked again with a longer search.
// Run: node scripts/ajay/book.ts <train.json> <book.json> <positions> [old book to extend along natural human answers]
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ANCHORS, Fish, FLOOR, key, mv, opening, US, win } from './fish.ts'

const [inp, out, max = '1400', old] = process.argv.slice(2)
const { T, games } = JSON.parse(readFileSync(inp, 'utf8'))
const book: Record<string, [string, number, number, number]> = {}
const q: { fen: string; p: number; d: number }[] = []
const c0 = opening()
for (const m of c0.moves()) { const c = new Chess(c0.fen()); c.move(m); q.push({ fen: c.fen(), p: (US === 'w' ? ['e5', 'c5', 'e6', 'c6', 'd5', 'd6', 'Nf6', 'g6', 'Nc6', 'b6'] : ['e4', 'd4']).includes(m) ? (US === 'w' ? 1 : 5) : ['c4', 'Nf3'].includes(m) ? 1 : 0.3, d: 1 }) }
// Answers people really play, even when the engine prefers something else. White's moves here come from the book itself.
const HUMAN = ['e5 exd4 Nc6', 'e5 exd4 Nf6', 'e5 exd4 d6', 'e5 exd4 c5', 'e5 exd4 Bc5', 'e5 Nc6', 'e5 d6', 'e5 Nf6', 'c5 cxd4 Nc6', 'c5 cxd4 d6', 'c5 cxd4 e6', 'c5 cxd4 a6', 'c5 cxd4 g6', 'c5 e6', 'e6 d5', 'e6 Nf6', 'c6 d5', 'd5 Qxd5 Nc6', 'd5 Qxd5 Nf6', 'd5 Nf6', 'd6 Nf6', 'Nf6 Nd5 d6', 'g6 Bg7']
if (old) {
  Object.assign(book, JSON.parse(readFileSync(old, 'utf8')).book); q.length = 0
  for (const h of HUMAN) { const c = new Chess(); c.move('e4'); let ok = true; for (const m of h.split(' ')) { if (c.turn() === 'w') { const x = book[key(c.fen())]; if (!x) { ok = false; break } c.move(mv(x[0])) } try { c.move(m) } catch { ok = false; break } } if (ok) q.push({ fen: c.fen(), p: 0.5, d: 3 }); else console.log('no line for', h) }
}
const fresh = new Set<string>()
let changed = 0; let busy = 0
await Promise.all(Array.from({ length: 10 }, async () => {
  const f = new Fish(); await f.start()
  while (Object.keys(book).length < Number(max)) {
    if (!q.length) { if (!busy) break; await new Promise((r) => setTimeout(r, 30)); continue }
    q.sort((a, b) => b.p - a.p); const x = q.shift()!; const k = key(x.fen)
    if (fresh.has(k) || (!old && book[k]) || new Chess(x.fen).isGameOver()) continue
    const had = ANCHORS[k] && book[k]?.[0] !== ANCHORS[k] ? undefined : book[k]; fresh.add(k); book[k] ??= ['', 0, 0, 0]; busy++
    const { lines } = await f.go(x.fen, 'nodes 110000', { multipv: 5 })
    const s = T[k]; let pick = had ? { uci: had[0], cp: had[1], pv: [] } : lines[0]
    if (had) { /* checked before */ } else if (ANCHORS[k]) { const c = new Chess(x.fen); c.move(mv(ANCHORS[k])); const l = (await f.go(c.fen(), 'nodes 200000')).lines[0]; pick = { uci: ANCHORS[k], cp: l.cp, pv: [] } } else if (s?.n >= 8) {
      const best = [...s.moves].filter((m: any) => m.n >= 3).sort((a: any, b: any) => (b.sum + 3 * win(b.cp)) / (b.n + 3) - (a.sum + 3 * win(a.cp)) / (a.n + 3))[0]
      let l = best && lines.find((y) => y.uci === best.uci)
      if (best && !l) { const c = new Chess(x.fen); c.move(mv(best.uci)); const r = (await f.go(c.fen(), 'nodes 60000')).lines[0]; if (r) l = { uci: best.uci, cp: r.cp, pv: [best.uci] } }
      if (l && lines[0].cp - l.cp <= 60 && l.cp >= Math.min(lines[0].cp, FLOOR - 2)) pick = l; else changed++
    }
    book[k] = [pick.uci, Math.max(-3000, Math.min(3000, pick.cp)), Math.max(had?.[2] ?? 0, Number(x.p.toFixed(5))), s?.n ?? 0]
    const c = new Chess(x.fen); c.move(mv(pick.uci))
    if (!c.isGameOver() && x.d < 10 && pick.cp < 700) {
      const r = (await f.go(c.fen(), 'nodes 25000', { multipv: 10 })).lines
      const w = r.map((l) => Math.exp(-(l.cp - r[0].cp) / 90)); const sum = w.reduce((a, b) => a + b, 0)
      r.forEach((l, i) => { const d = new Chess(c.fen()); d.move(mv(l.uci)); q.push({ fen: d.fen(), p: x.p * (0.85 * w[i] / sum + 0.015), d: x.d + 1 }) })
    }
    busy--
  }
  f.stop()
}))
for (const k in book) if (!book[k][0]) delete book[k]
const live = new Set<string>(); const todo = c0.moves().map((m) => { const c = new Chess(c0.fen()); c.move(m); return c.fen() })
while (todo.length) { const fen = todo.pop()!; const k = key(fen); if (!book[k] || live.has(k)) continue; live.add(k); const c = new Chess(fen); c.move(mv(book[k][0])); for (const m of c.moves({ verbose: true })) todo.push(m.after) }
for (const k in book) if (!live.has(k)) delete book[k]
writeFileSync(out, JSON.stringify({ trained: games, book })); if (old) console.log('looked at', fresh.size)
console.log('book', Object.keys(book).length, 'trained moves replaced after the longer check:', changed)
const show = (c: Chess, n: number): string => { const b = book[key(c.fen())]; if (!b || !n) return ''; const m = c.move(mv(b[0])); const a = `${m.san}(${b[1]},${b[3]})`; const r = c.moves({ verbose: true }).map((v) => ({ v, w: book[key(v.after)]?.[2] ?? 0 })).sort((p, z) => z.w - p.w)[0]; if (!r?.w) return a; c.move(r.v.san); return `${a} ${r.v.san} ${show(c, n - 1)}` }
for (const m of c0.moves()) { const c = new Chess(c0.fen()); c.move(m); console.log(m, show(c, 9)) }
