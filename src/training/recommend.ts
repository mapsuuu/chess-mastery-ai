// "Learn this now": one opening that fits the player, with a plan for the whole game.
import { courseOf, type CourseLine } from '../content/courses.ts'
import { OPENINGS, openingById, type Opening } from '../content/openings.ts'
import { ATTACKS, attackKey } from '../content/attacks.ts'
import { dueLevels, HEROES, heroOf, LEVELS, passed } from './path.ts'
import { blueprintOf } from '../content/blueprints.ts'
import { lessonById } from '../content/lessons.ts'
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
export const planOf = (o: Opening): Advice['plan'] => { const b = blueprintOf(o.id); return b ? { opening: b.phases.map((p, i) => `${i + 1}. ${p.name}.`).join(' '), middlegame: `${b.middle.aim} ${b.middle.steps.join(' ')}`, endgame: ENDGAMES[o.id] } : { opening: o.goal, middlegame: o.plans.join(' '), endgame: ENDGAMES[o.id] ?? 'Trade when you are ahead, bring your king to the centre and make a passed pawn.' } }

export interface PlanChoice { w: string; e4: string; other: string }
export const mapKey = (o: Opening) => `map-${o.id}`
/** The opening of "My plan" for this side. Black must see White's first move before choosing. */
export function planOpening(plan: PlanChoice, me: Color, first?: string): Opening | undefined {
  return openingById(me === 'w' ? plan.w : !first ? '' : first === 'e4' ? plan.e4 : plan.other)
}
export function recommend(p: Profile, side: Color, plan: PlanChoice): Advice {
  const ids = side === 'w' ? [plan.w] : [plan.e4, plan.other]
  const mine = ids.map((id) => openingById(id) ?? OPENINGS.find((o) => o.side === side)!)
  const o = mine.find((x) => !p.lessons[mapKey(x)]?.done) ?? mine.find((x) => progress(p, x).next) ?? mine[0]
  const g = progress(p, o)
  const why = !p.lessons[mapKey(o)]?.done ? (side === 'w' ? 'This is your opening for White. First see where your pieces go. No opponent yet.' : `This is your opening for Black${o.id === plan.e4 ? ' when White starts with e4' : ' when White does not start with e4'}. First see where your pieces go.`)
    : g.done ? `You know the map, and ${g.done} of ${g.total} lines. Keep going with this one.` : 'You know the map. Now learn what to do when they answer.'
  return { o, why, done: g.done, total: g.total, next: g.next, plan: planOf(o) }
}

/** The most useful endings, easiest first. */
export const ENDGAME_PATH = ['queen-mate', 'rook-mate', 'king-pawn', 'opposition', 'rook-endings', 'race', 'convert', 'minor-endings', 'queen-endings', 'philidor', 'lucena']
export interface NextLesson { title: string; why: string; to: string; button: string }
/** One thing to do now. A look back comes first, then maps, path levels, endings and attacks take turns. */
export function nextLesson(p: Profile, plan: PlanChoice, now = Date.now()): NextLesson {
  const due = dueLevels(p, now)
  if (due.length) return { title: 'A short look back', why: `Four positions with patterns you know: ${due.slice(0, 4).map((l) => l.name.toLowerCase()).join(', ')}.`, to: 'learn/path/review', button: 'Remember them' }
  const [w, e4, other] = [plan.w, plan.e4, plan.other].map((id) => openingById(id)!)
  const map = (o: Opening, why: string): (NextLesson | false) => !p.lessons[mapKey(o)]?.done && { title: `The map of the ${o.name.replace(/^The /, '')}`, why, to: `learn/openings/${o.id}`, button: 'Show me the map' }
  const hero = heroOf(p)
  const levels = hero ? HEROES[hero].levels.map((id, i): (NextLesson | false) => !passed(p, id) && { title: `Level ${i + 1}: ${LEVELS[id].name}`, why: LEVELS[id].look, to: `learn/path/${id}`, button: 'Build this level' }) : [{ title: 'Choose your hero', why: 'Bobby Fischer or Mikhail Tal? Choose one, and build that way of playing, level by level.', to: 'learn/path', button: 'Choose' }]
  const ends = ENDGAME_PATH.map((id): (NextLesson | false) => !(p.lessons[id]?.done || p.lessons[id]?.after !== undefined) && { title: `An endgame: ${lessonById(id)!.title}`, why: 'Winning is not enough. You must know how to finish.', to: `learn/endgame/${id}`, button: 'Learn this endgame' })
  const attacks = ATTACKS.map((a): (NextLesson | false) => !p.lessons[attackKey(a)]?.done && { title: `An attack: ${a.name}`, why: a.what, to: `learn/attacks/${a.id}`, button: 'Show me the attack' })
  const order = [map(w, 'Start here. This is your opening for White. You see only your pieces, step by step.'), levels[0], levels[1], map(e4, 'Your opening for Black when White starts with e4.'), ends[0], levels[2], map(other, 'Your opening for Black when White starts with anything else.'), attacks[0]]
  for (let i = 0; i < Math.max(levels.length, ends.length, attacks.length); i++) order.push(levels[i + 3], ends[i + 1], attacks[i + 1])
  return order.find((x) => !!x) || { title: 'Play a game with your plan', why: 'You know the maps, the patterns and the endings. Now use them.', to: 'play/new/plan', button: 'Play' }
}
