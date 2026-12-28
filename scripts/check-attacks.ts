// Checks the famous attacks: legal moves, real checkmates, winning positions, pieces on the named squares, and enough real games.
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { ATTACKS, realGames } from '../src/content/attacks.ts'
import { cpFor } from '../src/core/score.ts'
import { nodeEngine } from '../tests/node-engine.ts'
const all = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')); let bad = 0; const e = nodeEngine()
const no = (...x: unknown[]) => { bad++; console.log('PROBLEM', ...x) }
for (const a of ATTACKS) {
  const c = new Chess(a.fen); const me = c.turn()
  for (const r of a.roles) { if (c.get(r.at)?.color !== me) no(a.id, 'nothing of ours on', r.at) }
  if (a.notes.length !== a.san.length) no(a.id, 'notes', a.notes.length, 'moves', a.san.length)
  const from = await e.analyse(a.fen, { depth: 16 }); console.log(a.id, 'best', from.lines[0].san[0], JSON.stringify(from.lines[0].score), 'ours', a.san[0])
  for (const s of a.san) try { c.move(s) } catch { no(a.id, 'illegal', s, c.fen()); break }
  if (a.san.at(-1)!.endsWith('#') !== c.isCheckmate()) no(a.id, 'mate mark is wrong')
  if (!c.isCheckmate()) { const x = await e.analyse(c.fen(), { depth: 16 }); const cp = cpFor(x.lines[0].score, me); console.log(a.id, 'end', cp); if (cp < 200) no(a.id, 'not winning at the end') }
  const g = realGames(a, all); console.log(a.id, 'real games', g.length, g.slice(0, 5).map((p) => p.rating).join(' ')); if (g.length < 5) no(a.id, 'too few real games')
}
console.log(bad ? `${bad} problems` : 'All attacks fine'); process.exit(bad ? 1 : 0)
