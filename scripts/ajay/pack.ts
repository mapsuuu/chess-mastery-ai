// Puts book, results, favourite squares, slips and puzzles into public/data/ajay.json, or ajay-black.json with SIDE=b.
// Run: node scripts/ajay/pack.ts <book.json> <games.json> <selected.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { winChance } from '../../src/core/score.ts'
import { opening, US } from './fish.ts'
import { repliesIn, type AjayData, type Trap } from '../../src/ajay/ajay.ts'

const [b, g, p] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')))
const NAMES: Record<number, string> = { 200: 'Beginner, about 200', 600: 'Beginner, about 600', 1000: 'Learner, about 1000', 1500: 'Stockfish set to 1500', 2000: 'Stockfish set to 2000', 2500: 'Stockfish set to 2500', 3000: 'Stockfish set to 3000', 0: 'Stockfish at full strength' }
const results = [200, 600, 1000, 1500, 2000, 2500, 3000, 0].map((e) => { const x = g.games.filter((y: any) => y.elo === e); const n = (r: string) => x.filter((y: any) => y.result === r).length; return { name: NAMES[e], win: n('win'), draw: n('draw'), loss: n('loss') } })
const PIECE: Record<string, string> = { a1: 'Rook', h1: 'Rook', b1: 'Knight', g1: 'Knight', c1: 'Bishop', f1: 'Bishop', d1: 'Queen', e1: 'King', c2: 'Pawn', d2: 'Pawn', f2: 'Pawn', a8: 'Rook', h8: 'Rook', b8: 'Knight', g8: 'Knight', c8: 'Bishop', f8: 'Bishop', d8: 'Queen', e8: 'King', c7: 'Pawn', d7: 'Pawn', e7: 'Pawn', f7: 'Pawn' }
// Where each piece stood after ten moves when it had left its first square. The most frequent places first; two pieces never share a square.
const taken = new Set(US === 'w' ? ['e4'] : []); const done = new Set<string>(); const homes: AjayData['homes'] = []
for (const [k, n] of Object.entries(g.homes as Record<string, number>).sort((x, y) => y[1] - x[1])) { const [from, to] = k.split('>'); if (from === to || ['a1', 'c2', 'f2', 'a8', 'c7', 'f7'].includes(from) || done.has(from) || taken.has(to)) continue; done.add(from); taken.add(to); homes.push({ piece: PIECE[from], from, to, share: Math.round((n / g.home) * 100) }) }
// Natural-looking Black moves that lose a lot, found by walking the book.
const traps: Trap[] = []
const walk = (c: Chess, line: string[]) => { const x = b.book[c.fen().split(' ').slice(0, 4).join(' ')]; if (!x || line.length > 15) return; const m = c.move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4), promotion: x[0][4] }); const fen = c.fen(); const before = winChance({ cp: x[1] }, 'w')
  for (const r of repliesIn(b.book, fen)) { const after = winChance({ cp: r.cp }, 'w'); if (after - before >= 18 && before < 75 && r.weight >= 0.0008) traps.push({ moves: [...line, m.san], slip: r.san, punish: r.answer, before: Math.round(before), after: Math.round(after), w: r.weight } as Trap & { w: number }); const d = new Chess(fen); d.move(r.san); walk(d, [...line, m.san, r.san]) } }
for (const r of opening().moves()) { const c = opening(); c.move(r); walk(c, c.history()) }
// The same position can come from two move orders. Show it once.
const place = (t: Trap) => { const c = new Chess(); for (const m of [...t.moves, t.slip]) c.move(m); return c.fen().split(' ')[0] }
const best = (traps as (Trap & { w: number })[]).sort((a, z) => z.w * (z.after - z.before) - a.w * (a.after - a.before)).filter((t, i, all) => all.findIndex((x) => x.moves.join() === t.moves.join() || place(x) === place(t)) === i).filter((t, i, all) => all.slice(0, i).filter((x) => (US === 'w' ? x.moves[1] === t.moves[1] : x.moves.slice(0, 3).join() === t.moves.slice(0, 3).join())).length < 3).slice(0, 12).map(({ w: _, ...t }) => t)
// The app keeps every score from White's side.
if (US === 'b') for (const k in b.book) b.book[k][1] = -b.book[k][1]
const data: AjayData = { trained: b.trained, book: b.book, results, homes, traps: best, big: p.big, puzzles: p.puzzles }
writeFileSync(`public/data/${US === 'w' ? 'ajay' : 'ajay-black'}.json`, JSON.stringify(data))
console.log(results, homes, best.map((t) => `${t.moves.join(' ')} ${t.slip}? ${t.punish} ${t.before}->${t.after}`), JSON.stringify(data).length)
