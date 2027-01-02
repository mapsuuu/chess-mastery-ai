// Measures a few ideas with a long search. Run: node scripts/ajay/probe.ts "e4 e5 d4" ...
import { Chess } from 'chess.js'
import { pool } from './fish.ts'
await pool(process.argv.slice(2), 8, async (f, l) => { const c = new Chess(); for (const m of l.split(' ')) c.move(m); const { lines } = await f.go(c.fen(), 'nodes 1500000', { multipv: 3 }); console.log(l, '|', lines.map((x) => { const d = new Chess(c.fen()); return `${x.cp} ${x.pv.slice(0, 7).map((u) => d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san).join(' ')}` }).join(' | ')) })
