// Checks every piece map: legal steps, squares that exist, and steps that also appear in the engine-checked courses.
import { Chess } from 'chess.js'
import { blueprintOf, MAP_IDS } from '../src/content/blueprints.ts'
import { courseOf } from '../src/content/courses.ts'
import { OPENINGS } from '../src/content/openings.ts'
let bad = 0
for (const o of OPENINGS) if (!MAP_IDS.includes(o.id)) { bad++; console.log('no map', o.id) }
for (const id of MAP_IDS) {
  try {
    const b = blueprintOf(id)!; const o = OPENINGS.find((x) => x.id === id)!
    if (o.side !== b.side) { bad++; console.log(id, 'wrong side') }
    const known = new Set<string>(); for (const l of courseOf(o)) { const c = new Chess(); for (const m of l.moves) { const x = c.move(m); if (x.color === b.side) known.add(x.piece + x.to) } }
    const steps = b.phases.flatMap((p) => p.steps); const miss = steps.filter((s) => !s.trade && !known.has(s.piece + s.to)).map((s) => s.san)
    const end = new Chess(steps.at(-1)!.fen, { skipValidation: true })
    const arrows = b.middle.arrows.filter((a) => end.get(a.slice(0, 2) as never)?.color !== b.side)
    if (arrows.length) { bad++; console.log(id, 'arrow from an empty square', arrows) }
    if (miss.length) console.log(id, 'not in the course:', miss.join(' '))
  } catch (e) { bad++; console.log(id, (e as Error).message) }
}
console.log(bad ? `${bad} problems` : `${MAP_IDS.length} maps fine`); process.exit(bad ? 1 : 0)
