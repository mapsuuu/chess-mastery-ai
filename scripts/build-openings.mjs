// Builds public/data/openings.json from the Lichess opening list (CC0): [position, ECO code, name].
import { writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
const out = new Map()
for (const f of 'abcde') {
  const t = await (await fetch(`https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`)).text()
  for (const row of t.trim().split('\n').slice(1)) {
    const [eco, name, pgn] = row.split('\t')
    const c = new Chess(); c.loadPgn(pgn)
    out.set(c.fen().split(' ').slice(0, 3).join(' '), [eco, name])
  }
}
writeFileSync('public/data/openings.json', JSON.stringify([...out].map(([k, v]) => [k, ...v])))
console.log(out.size)
