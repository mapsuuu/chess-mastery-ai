// Shows every line of the book that ends in a position where White is behind. Run: node scripts/ajay/weak.ts [limit]
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { repliesIn, key } from '../../src/ajay/ajay.ts'
const { book } = JSON.parse(readFileSync('public/data/ajay.json', 'utf8')); const lim = Number(process.argv[2] ?? -30); const seen = new Set<string>()
const walk = (fen: string, line: string[]) => { const k = key(fen); const x = book[k]; if (!x || seen.has(k)) return; seen.add(k); const c = new Chess(fen); const m = c.move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4), promotion: x[0][4] }); if (x[1] <= lim) console.log(x[1], [...line, `[${m.san}]`].join(' ')); for (const r of repliesIn(book, c.fen())) { const d = new Chess(c.fen()); d.move(r.san); walk(d.fen(), [...line, m.san, r.san]) } }
const s = new Chess(); s.move('e4'); for (const m of s.moves()) { const c = new Chess(s.fen()); c.move(m); walk(c.fen(), ['e4', m]) }
console.log('positions reached', seen.size, 'of', Object.keys(book).length)
