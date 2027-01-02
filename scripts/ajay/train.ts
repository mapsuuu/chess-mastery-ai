// Learning by playing. White starts with 1.e4 and tries sound moves. Moves that lead to better positions are tried more often.
// Run: node scripts/ajay/train.ts <out.json> <minutes>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { Chess } from 'chess.js'
import { exchangeGain } from '../../src/core/board.ts'
import { ANCHORS, ELOS, FLOOR, firstMove, foe, key, mv, pool, THEM, US, win } from './fish.ts'

const [out, mins = '8'] = process.argv.slice(2)
interface Move { uci: string; cp: number; n: number; sum: number; gift: number }
interface Spot { n: number; moves: Move[]; gap: number }
const old = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : { T: {}, games: 0 }
const T: Record<string, Spot> = old.T
const log: { elo: number; r: number }[] = []
const until = Date.now() + Number(mins) * 60000
const PLIES = 24
const base: Record<number, number> = {}

await pool(Array.from({ length: 1e6 }, (_, i) => i), 10, async (f, _x, i) => {
  const elo = ELOS[i % ELOS.length]; const c = new Chess(); c.move(US === 'w' ? 'e4' : firstMove()); const path: Move[] = []; let ply = 1
  let r = -1
  while (ply < PLIES && !c.isGameOver()) {
    ply++
    if (c.turn() === THEM) { c.move(mv(await foe(f, c, elo, 5000))); continue }
    const k = key(c.fen())
    if (ANCHORS[k]) { c.move(mv(ANCHORS[k])); continue }
    let s = T[k]
    if (!s) {
      const { lines } = await f.go(c.fen(), 'nodes 20000', { multipv: 5 })
      const top = lines[0].cp
      // Sound only: near the best move, and never worse than a hair below equal when White had a choice.
      const ok = lines.filter((l, j) => !j || (top - l.cp <= 50 && l.cp >= Math.min(top, FLOOR)))
      s = T[k] = { n: 0, gap: top - (lines[1]?.cp ?? top), moves: ok.map((l) => { const d = new Chess(c.fen()); const m = d.move(mv(l.uci)); const loose = d.board().flat().reduce((g, p) => p && p.color === US && p.type !== 'k' && d.isAttacked(p.square, THEM) ? Math.max(g, exchangeGain(d.fen(), p.square, THEM)) : g, 0); return { uci: l.uci, cp: l.cp, n: 0, sum: 0, gift: loose > 0 && !m.captured ? Math.min(3, loose) : 0 } }) }
      if (top > 1200) { r = win(top); break }
    }
    s.n++
    const see = (m: Move) => (m.sum + 3 * win(m.cp)) / (m.n + 3) + (m.gift ? 4 : 0)
    const m = s.moves.reduce((a, b) => (see(b) + 7 * Math.sqrt(Math.log(s.n + 1) / (b.n + 1)) > see(a) + 7 * Math.sqrt(Math.log(s.n + 1) / (a.n + 1)) ? b : a))
    path.push(m); c.move(mv(m.uci))
  }
  if (r < 0) r = c.isCheckmate() ? (c.turn() === THEM ? 100 : 0) : c.isGameOver() ? 50 : win((await f.go(c.fen(), 'nodes 20000')).lines[0].cp)
  // Compared with the usual result at this strength, so a win against a weak player does not make a move look good.
  // Style: a game in which White offered something counts a little more. Only sound offers are ever candidates.
  if (path.some((m) => m.gift)) r = Math.min(100, r + 6)
  const b = base[elo] ?? r; base[elo] = b + (r - b) / 40
  for (const m of path) { m.n++; m.sum += 54 + r - b }
  log.push({ elo, r })
  if (log.length % 100 === 0) console.log(log.length, ELOS.map((e) => { const a = log.filter((x) => x.elo === e).slice(-60); return `${e}:${(a.reduce((q, x) => q + x.r, 0) / a.length).toFixed(0)}` }).join(' '))
}, until)
writeFileSync(out, JSON.stringify({ games: old.games + log.length, T }))
console.log('games', log.length, 'positions', Object.keys(T).length)
const walk = (c: Chess, d: number, pre: string) => { const s = T[key(c.fen())]; if (!s || d > 3) return; const m = [...s.moves].sort((a, b) => b.n - a.n)[0]; const r = c.move(mv(m.uci)); console.log(pre, r.san, 'cp', m.cp, 'n', m.n, 'avg', (m.sum / m.n).toFixed(0), m.gift ? 'GIFT' : '', '| also', s.moves.filter((x) => x !== m).map((x) => `${x.uci}:${x.n}:${(x.sum / (x.n || 1)).toFixed(0)}`).join(' ')); const fen = c.fen(); for (const b of new Chess(fen).moves()) { const e = new Chess(fen); e.move(b); if ((T[key(e.fen())]?.n ?? 0) >= 25) walk(e, d + 1, `${pre} ${r.san} ${b}`) } }
for (const b of US === 'w' ? ['e5', 'c5', 'e6', 'c6', 'd5', 'd6', 'Nf6', 'g6', 'Nc6', 'a6', 'h6'] : ['e4', 'd4', 'c4', 'Nf3', 'g3', 'f4']) { const c = new Chess(); if (US === 'w') c.move('e4'); c.move(b); walk(c, 0, b) }
