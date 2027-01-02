// Chooses the hardest traps: many opponents fall for them, and Black has few safe moves. The other good ones become puzzles.
// Run: node scripts/ajay/select.ts <traps.json> <old puzzles.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { motifsOf, NAME } from '../../src/core/board.ts'
import type { BigTrap } from '../../src/ajay/ajay.ts'
import { key, mv, US, win } from './fish.ts'

const [inp, oldP, out] = process.argv.slice(2)
const all = JSON.parse(readFileSync(inp, 'utf8')) as any[]
const list = all
const WORD: Record<string, string> = { fork: 'The fork', pin: 'The pin', skewer: 'The skewer', discovered: 'The hidden attack', discoveredAttack: 'The hidden attack', doubleCheck: 'The double check' }
const pick: any[] = []; const shapes = new Set<string>()
const take = (stage: string, n: number) => { for (const x of list) { if (pick.filter((p) => p.stage === stage).length >= n) break
  if (x.stage !== stage || x.fell < 14 || pick.includes(x)) continue
  const shape = [x.slip.slice(2), x.solution[0]].join(); if (shapes.has(shape) || pick.some((p) => p.line.slice(0, 11).join() === x.line.slice(0, 11).join() && p.solution[0] === x.solution[0])) continue
  shapes.add(shape); pick.push(x) } }
if (US === 'w') { take('opening', 4); take('middlegame', 8); take('endgame', 4) } else { take('opening', 14); take('middlegame', 18); take('endgame', 8) }
const used: Record<string, number> = {}
const big: BigTrap[] = pick.map((x, i) => {
  const c = new Chess(x.fen); const s = c.move(mv(x.slip)); const m = motifsOf(c.fen(), x.solution[0])[0]
  let name = x.mate ? 'The mating net' : s.captured ? `The poisoned ${NAME[s.captured]}` : x.gift ? 'The gift' : m && WORD[m.motif] ? WORD[m.motif] : `The ${NAME[new Chess(c.fen()).move(mv(x.solution[0])).piece]} strike`
  used[name] = (used[name] ?? 0) + 1; if (used[name] > 1) name += ` ${used[name]}`
  return { id: `${US === 'w' ? 'trap' : 'black'}-${i + 1}`, name, stage: x.stage, before: x.before, bait: x.bait, fen: x.fen, slip: x.slip, solution: x.solution, avoid: x.avoid, fine: Math.round(win(x.was)), won: Math.round(win(x.now)), fell: x.fell, times: x.times, tried: x.tried, safe: x.safe, legal: x.legal, gift: x.gift, mate: x.mate }
})
const have = new Set<string>(pick.map((x) => key(x.fen))); const puzzles = JSON.parse(readFileSync(oldP, 'utf8')) as any[]
for (const p of puzzles) have.add(key(p.fen))
const extra = all.filter((x) => x.moves > 1 && !have.has(key(x.fen)) && have.add(key(x.fen))).sort((a, b) => (b.gift ? 6 : 0) + (b.mate ? 5 : 0) + b.moves - (a.gift ? 6 : 0) - (a.mate ? 5 : 0) - a.moves).slice(0, 43)
const quiet = (x: any) => { const c = new Chess(x.fen); c.move(mv(x.slip)); const m = c.move(mv(x.solution[0])); return !m.captured && !c.isCheck() }
// Old puzzles keep their numbers, so solved ones stay solved.
const more = extra.map((x, i) => ({ id: `${US === 'w' ? 'ajay' : 'ajayb'}-${puzzles.length + i + 1}`, fen: x.fen, moves: [x.slip, ...x.solution].join(' '), rating: 900 + x.moves * 200 + (x.gift ? 200 : 0) + (quiet(x) ? 200 : 0), themes: [...(x.mate && x.mate <= 5 ? [`mateIn${x.mate}`] : []), ...(x.gift ? ['sacrifice'] : []), ...(quiet(x) ? ['quietMove'] : []), ...(x.moves >= 3 ? ['long'] : [])] }))
const joined = [...puzzles, ...more].sort((a, b) => a.rating - b.rating)
writeFileSync(out, JSON.stringify({ big, puzzles: joined }))
for (const b of big) { const c = new Chess(b.before); const a = c.move(mv(b.bait)).san; const s = c.move(mv(b.slip)).san; console.log(b.stage, '|', b.name, '|', a, s + '?', b.solution.map((u) => c.move(mv(u)).san).join(' '), '| wrong', b.fell, 'of', b.tried, 'this way', b.times, '| safe', b.safe, 'of', b.legal, '|', b.fine, '->', b.won) }
console.log('puzzles', joined.length, 'sacrifice', joined.filter((p) => p.themes.includes('sacrifice')).length, 'mate', joined.filter((p) => p.themes.some((t: string) => t.startsWith('mate'))).length)
