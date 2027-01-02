// Deepens the book along lines people really play. Only the opponent's moves are written here; ours come from the book or a deep search.
// Run: SIDE=b node scripts/ajay/lines.ts <book.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ANCHORS, key, mv, opening, pool } from './fish.ts'
const [inp, out] = process.argv.slice(2)
const data = JSON.parse(readFileSync(inp, 'utf8')) as { book: Record<string, [string, number, number, number]> }
const LINES = ['e4 Nf3 Bb5 Ba4 O-O Re1 Bb3 c3 exd5 Nxe5 Rxe5', 'e4 Nf3 Bb5 Ba4 O-O Re1 Bb3 h3', 'e4 Nf3 Bb5 Ba4 O-O Re1 Bb3 d3', 'e4 Nf3 Bb5 Ba4 d3', 'e4 Nf3 Bb5 Bxc6 Nxe5 Nf3', 'e4 Nf3 Bb5 Bxc6 O-O d4', 'e4 Nf3 Bb5 Bxc6 Nc3',
  'e4 Nf3 d4 Nxd4 Nxc6 e5 Qe2', 'e4 Nf3 d4 Nxd4 Nc3 Nxc6 Bd3 exd5', 'e4 Nf3 d4 Bc4 O-O e5', 'e4 Nf3 d4 c3', 'e4 Nf3 Bc4 Ng5 exd5 Bb5+ dxc6', 'e4 Nf3 Bc4 Ng5 exd5 d6', 'e4 Nf3 Bc4 Ng5 exd5 c3', 'e4 Nf3 Bc4 Ng5 exd5 d3', 'e4 Nf3 Bc4 Ng5 exd5 dxc6', 'e4 Nf3 Bc4 Ng5 exd5 Nc3',
  'e4 Nf3 Bc4 d3 O-O Re1 c3', 'e4 Nf3 Bc4 d3 c3 O-O Re1', 'e4 Nf3 Bc4 O-O d3 Re1', 'e4 Nf3 Bc4 O-O d4 Nxd4', 'e4 Nf3 Bc4 Nc3 O-O d3', 'e4 Nf3 Bc4 Nc3 d3 Bg5', 'e4 Nf3 Bc4 d4 e5', 'e4 Nf3 Nc3 Bb5 O-O d3', 'e4 Nf3 Nc3 d4 Nxd4', 'e4 Nf3 Nc3 Bc4 O-O', 'e4 Nf3 d3 Be2 O-O', 'e4 Nf3 c3 d4',
  'e4 Bc4 d3 Nc3 Nf3', 'e4 Bc4 d3 Nf3 O-O', 'e4 Bc4 Qf3 Ne2', 'e4 Bc4 Nc3 d3', 'e4 Qh5 Bc4 Qf3 Ne2', 'e4 d4 Qxd4 Qe3 Nc3 Bd2', 'e4 d4 Qxd4 Qd1', 'e4 d4 c3 Bc4', 'e4 d4 Nf3', 'e4 f4 Bc4 Nf3', 'e4 f4 Nf3 d4', 'e4 f4 exd5 Nc3', 'e4 f4 Nc3', 'e4 Nc3 f4 fxe5 Nf3', 'e4 Nc3 Bc4 d3', 'e4 Nc3 Nf3 Bb5', 'e4 d3 Nf3 Be2', 'e4 c3 d4', 'e4 Qf3 Bc4', 'e4 a3',
  'd4 c4 Nc3 dxe5 Ne4 Bd2', 'd4 c4 Nc3 dxe5 Na4', 'd4 c4 Nc3 dxe5 cxd5', 'd4 c4 Nc3 cxd5 dxe5', 'd4 c4 Nc3 cxd5 Nf3', 'd4 c4 Nc3 e3 Qxd4', 'd4 c4 Nc3 e3 exd4', 'd4 c4 Nc3 Nf3 Qxd4', 'd4 c4 Nf3 Nc3 e3 Bd3', 'd4 c4 Nf3 Nc3 cxd5 Bf4', 'd4 c4 Nf3 e3 Nc3', 'd4 c4 cxd5 Nc3 Nf3 Bf4 e3', 'd4 c4 cxd5 Nf3 Nc3 Bf4', 'd4 c4 e3 Nf3 Nc3', 'd4 c4 c5 Nc3',
  'd4 Bf4 e3 Nf3 c3 Nbd2 Bd3', 'd4 Bf4 Nf3 e3 c3', 'd4 Bf4 Nc3 e3', 'd4 Nf3 Bf4 e3 c3 Nbd2', 'd4 Nf3 c4 Nc3 Bg5', 'd4 Nf3 e3 Bd3 O-O', 'd4 Nf3 g3 Bg2 O-O', 'd4 e3 Bd3 f4', 'd4 e3 Nf3 Bd3 O-O', 'd4 Nc3 Bf4 e3 Nf3', 'd4 Nc3 Nf3 Bf4', 'd4 Nc3 e4', 'd4 Bg5 Bh4 e3', 'd4 e4 Nc3 f3', 'd4 f4 Nf3 e3',
  'c4 Nc3 Nf3 g3 Bg2', 'c4 Nc3 g3 Bg2 Nf3', 'c4 g3 Bg2 cxd5 Nc3', 'c4 e3 Nc3 d4', 'c4 d3 Nf3', 'c4 Nf3 Nxe5', 'Nf3 g3 Bg2 O-O d3', 'Nf3 g3 Bg2 O-O d4', 'Nf3 d4 c4 Nc3', 'Nf3 c4 cxd5 Nc3', 'Nf3 d3 Nbd2 e4', 'Nf3 e3 d4', 'f4 Nf3 e3 b3', 'b3 Bb2 e3 Nf3', 'g3 Bg2 d3 Nf3', 'Nc3 e4 Bc4', 'b4 Bb2 Bxe5 Nf3', 'e3 d4 Bd3 f4']
let added = 0; const stuck: string[] = []; const asked = new Map<string, Promise<[string, number]>>()
// Every first move gets its own workers, so a shared beginning is searched only once.
await pool(LINES, 10, async (f, l) => {
  const c = opening(); let w = 0.4
  for (const m of [...l.split(' '), '']) {
    if (m) { try { c.move(m) } catch { stuck.push(`${c.history().join(' ')} (${m}?)`); return } } else if (c.isGameOver()) return; else { const u = (await f.go(c.fen(), 'nodes 120000')).best; c.move(mv(u)) }
    if (c.isGameOver()) return
    const k = key(c.fen()); w *= 0.8
    if (!data.book[k]) {
      const fen = c.fen()
      if (!asked.has(k)) asked.set(k, (async () => { const a = (await f.go(fen, 'nodes 700000')).lines[0]; const want = ANCHORS[k]; if (!want || want === a.uci) return [a.uci, a.cp]; const d = new Chess(fen); d.move(mv(want)); return [want, (await f.go(d.fen(), 'nodes 700000')).lines[0].cp] })())
      const [uci, cp] = await asked.get(k)!
      if (!data.book[k]) { added++; data.book[k] = [uci, Math.max(-3000, Math.min(3000, cp)), 0, 0] }
    }
    data.book[k][2] = Math.max(data.book[k][2], Number(w.toFixed(5))); c.move(mv(data.book[k][0]))
  }
})
writeFileSync(out, JSON.stringify(data))
console.log('added', added, 'positions, now', Object.keys(data.book).length, '| worst', Math.min(...Object.values(data.book).map((x) => x[1])), '| lines that stopped early:', stuck.length); console.log(stuck.join('\n'))
