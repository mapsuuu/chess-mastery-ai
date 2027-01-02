// Compares gambit ideas for Black: how safe against a long look, and how well they score against test opponents.
// Run: SIDE=b node scripts/ajay/ideas.ts
import { Chess } from 'chess.js'
import { foe, mv, pool, win } from './fish.ts'
const IDEAS: [string, string][] = [
  ['Scandinavian gambit', 'e4 d5 exd5 Nf6'], ['Scandinavian gambit, c4 c6', 'e4 d5 exd5 Nf6 c4 c6'], ['Scandinavian gambit, c4 e6', 'e4 d5 exd5 Nf6 c4 e6'], ['Scandinavian gambit, d4 Bg4', 'e4 d5 exd5 Nf6 d4 Bg4'],
  ['Caro-Kann, c5 pawn offer', 'e4 c6 d4 d5 e5 c5'], ['Elephant', 'e4 e5 Nf3 d5'], ['Two Knights, d5', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5'], ['Marshall', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5'], ['Latvian', 'e4 e5 Nf3 f5'],
  ['Albin', 'd4 d5 c4 e5'], ['Slav, e5 offer', 'd4 d5 c4 c6 Nc3 e5'], ['Budapest', 'd4 Nf6 c4 e5'], ['Benko', 'd4 Nf6 c4 c5 d5 b5'], ['Blumenfeld', 'd4 Nf6 c4 e6 Nf3 c5 d5 b5'], ['Englund', 'd4 e5'],
]
const out: string[] = []
await pool(IDEAS, 10, async (f, [name, line]) => {
  const c0 = new Chess(); for (const m of line.split(' ')) c0.move(m)
  const deep = (await f.go(c0.fen(), 'nodes 2500000')).lines[0]; const pct: number[] = []
  for (const e of [1000, 1500, 2000]) { let sum = 0; for (let i = 0; i < 12; i++) { const c = new Chess(c0.fen()); for (let p = 0; p < 20 && !c.isGameOver(); p++) c.move(mv(c.turn() === 'w' ? await foe(f, c, e, 4000) : (await f.go(c.fen(), 'nodes 8000')).best)); sum += c.isCheckmate() ? (c.turn() === 'w' ? 100 : 0) : c.isGameOver() ? 50 : win((await f.go(c.fen(), 'nodes 12000')).lines[0].cp) } pct.push(Math.round(sum / 12)) }
  out.push(`${String(deep.cp).padStart(5)}  ${pct.join(' ')}  ${name}  (best for White: ${new Chess(c0.fen()).move(mv(deep.uci)).san})`)
})
console.log('deep score for Black | chance after ten moves against 1000 1500 2000'); console.log(out.sort((a, b) => parseInt(b) - parseInt(a)).join('\n'))
