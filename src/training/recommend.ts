// "Learn this now": one opening that fits the player, with a plan for the whole game.
import { courseOf, type CourseLine } from '../content/courses.ts'
import { OPENINGS, suggest, type Opening } from '../content/openings.ts'
import type { Color } from '../core/types.ts'
import type { Profile } from './profile.ts'

/** What this opening usually leads to when the queens are gone. */
export const ENDGAMES: Record<string, string> = {
  'queens-gambit': 'Enter through the c-file with your rooks and attack weak pawns on the queen\'s side.', italian: 'Keep your pawns healthy, bring your king to the centre and make a passed pawn.',
  'ruy-lopez': 'Use your better pawns. Four pawns against three on the king\'s side is a real advantage.', london: 'Your pawns are solid, so trades are safe. Bring the king to the centre first.',
  scotch: 'Use the open files. Rooks belong behind passed pawns or on the seventh row.', vienna: 'Use your extra space, and trade when you are a pawn ahead.',
  'four-knights': 'Two bishops like an open board. Open lines and bring your king forward.', english: 'Your queen\'s side pawns are ready to make a passed pawn. Push them with help from a rook.',
  catalan: 'Your bishop on g2 stays strong. Trade queens and press on the queen\'s side pawns.', 'kings-gambit': 'If the attack is over, count the pawns. Win back what you gave before you trade.',
  sicilian: 'You often have more centre pawns. Trade pieces and push them.', dragon: 'Your bishop on g7 is strong in the endgame too. Attack pawns on the queen\'s side.',
  french: 'Trade your light-squared bishop if you can, and keep your pawn chain safe.', 'caro-kann': 'Your pawns have no weak spots, so most endgames are good for you. Trade happily.',
  scandinavian: 'Solid pawns make trades easy. Bring your king to the centre early.', petrov: 'The position is balanced. An active king and an active rook decide it.',
  pirc: 'Use your long bishop, and attack White\'s centre pawns once the pieces are gone.', 'kings-indian': 'Watch your dark-squared bishop. Place your pawns so that it can move.',
  nimzo: 'White\'s doubled pawns are weak in the endgame. Block them and then attack them.', qgd: 'You are solid. Trade pieces and bring your king to the centre.',
  slav: 'Your pawns are healthy. Trade pieces and use the open file.', dutch: 'Fill the hole on e6 with your king or a piece, and keep your pawns together.',
}

export const courseKey = (o: Opening, l: CourseLine) => `course-${o.id}-${l.id}`
export function progress(p: Profile, o: Opening) {
  const lines = courseOf(o); const done = lines.filter((l) => p.lessons[courseKey(o, l)]?.done)
  return { lines, done: done.length, total: lines.length, next: lines.find((l) => !p.lessons[courseKey(o, l)]?.done) }
}
export interface Advice { o: Opening; why: string; done: number; total: number; next?: CourseLine; plan: { opening: string; middlegame: string; endgame: string } }
export const planOf = (o: Opening): Advice['plan'] => ({ opening: o.goal, middlegame: o.plans.join(' '), endgame: ENDGAMES[o.id] ?? 'Trade when you are ahead, bring your king to the centre and make a passed pawn.' })

export function recommend(p: Profile, side: Color = 'w'): Advice {
  const make = (o: Opening, why: string): Advice => { const g = progress(p, o); return { o, why, done: g.done, total: g.total, next: g.next, plan: planOf(o) } }
  const mine = OPENINGS.filter((o) => o.side === side)
  const latest = (o: Opening) => Math.max(0, ...Object.entries(p.lessons).filter(([k]) => k.startsWith(`course-${o.id}-`)).map(([, v]) => v.at ?? 0))
  const begun = mine.filter((o) => { const g = progress(p, o); return g.done > 0 && g.done < g.total }).sort((a, b) => latest(b) - latest(a))[0]
  if (begun) { const g = progress(p, begun); return make(begun, `You know ${g.done} of ${g.total} lines. Finish this one before you start another opening.`) }
  // Results from positional practice decide what kind of opening helps most.
  const plans = Object.entries(p.skills).filter(([k]) => k.startsWith('pos:')).flatMap(([, s]) => s.recent)
  const rate = plans.length >= 6 ? Math.round((plans.filter(Boolean).length / plans.length) * 100) : null
  const taste = rate === null || rate < 75 ? (side === 'w' ? 'positional' : 'solid') : 'attacking'
  const left = suggest(side, taste, rate === null || rate < 75 ? 1 : 2).find((o) => progress(p, o).done === 0) ?? mine.find((o) => progress(p, o).done === 0) ?? mine[0]
  return make(left, rate === null ? 'It teaches plans and good squares with clear, safe moves. That is the best base for everything else.'
    : rate < 75 ? `You solved ${rate}% of your recent questions about plans. This opening trains exactly that.` : `You solved ${rate}% of your recent questions about plans. You are ready for sharper positions.`)
}
