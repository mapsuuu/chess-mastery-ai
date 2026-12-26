// Checks every opening course: legal moves, no weak move taught to the player, and opponent mistakes that are not named.
import { Chess } from 'chess.js'
import { allCourses } from '../src/content/courses.ts'
import { fenAfter } from '../src/core/board.ts'
import { scoreText, winChance } from '../src/core/score.ts'
import type { Line } from '../src/core/types.ts'
import { claimsIn, trueOn } from './claims.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const only = process.argv[2]; const depth = Number(process.env.DEPTH ?? 14); const start = new Chess().fen()
const courses = allCourses().filter((c) => !only || only.split(',').includes(c.o.id))
const bad: string[] = []; const info: string[] = []; const jobs = new Map<string, Line | null>()
for (const { o, lines } of courses) for (const l of lines) {
  const c = new Chess()
  for (const [i, m] of l.moves.entries()) { try { if (c.move(m).san !== m) bad.push(`${o.id}/${l.id} ${i + 1}: write ${c.history().at(-1)} instead of ${m}`) } catch { bad.push(`${o.id}/${l.id} ${i + 1}: ${m} is not legal after ${l.moves.slice(0, i).join(' ')}`); l.moves.length = i; break } }
  for (let i = 0; i <= l.moves.length; i++) jobs.set(fenAfter(start, l.moves.slice(0, i)), null)
}
const todo = [...jobs.keys()]
await Promise.all(Array.from({ length: 6 }, async () => { const e = nodeEngine(); for (let f; (f = todo.pop());) jobs.set(f, (await e.analyse(f, { depth })).lines[0] ?? null); e.dispose() }))
let own = 0; let read = 0
for (const { o, lines } of courses) for (const l of lines) {
  const at = l.moves.map((_, i) => fenAfter(start, l.moves.slice(0, i))); at.push(fenAfter(start, l.moves))
  for (const [i, san] of l.moves.entries()) {
    const side = i % 2 ? 'b' : 'w'; const a = jobs.get(at[i])!; const b = jobs.get(at[i + 1])
    const loss = !b || a.san[0] === san ? 0 : winChance(a.score, side) - winChance(b.score, side)
    const where = `${o.id}/${l.id} ${i + 1}. ${san}`
    if (side === o.side) { own++; if (loss > (o.id === 'kings-gambit' ? 14 : 9)) bad.push(`${where}: gives away ${loss.toFixed(0)}, best ${a.san.slice(0, 5).join(' ')} | ${l.moves.slice(0, i + 1).join(' ')}`) }
    else if (loss > 11 && !/mistake|not best|greedy|too early|gives|without help|gift|risky|odd|trap|dangerous|sharp/i.test(l.notes[i + 1] ?? '')) info.push(`${where}: opponent gives away ${loss.toFixed(0)}, not said; best ${a.san[0]}`)
    const note = l.notes[i + 1]
    if (note) for (const s of claimsIn(note)) { read++; if (![at[i + 1], at[i], at[Math.min(i + 2, at.length - 1)]].some((f) => trueOn(f, s))) bad.push(`${where}: not true? "${note}"`) }
  }
  const end = jobs.get(at.at(-1)!); if (end) { const w = winChance(end.score, o.side); if (w < (o.id === 'kings-gambit' ? 30 : 38)) bad.push(`${o.id}/${l.id}: ends badly for you (${scoreText(end.score)})`) }
}
console.log(`${courses.length} openings, ${courses.reduce((n, c) => n + c.lines.length, 0)} lines, ${jobs.size} positions, ${own} own moves, ${read} sentences read by the program`)
if (info.length) console.log('TO SAY:\n' + info.join('\n')); if (bad.length) { console.log('PROBLEMS:\n' + bad.join('\n')); process.exitCode = 1 } else console.log('All course checks passed')
process.exit()
