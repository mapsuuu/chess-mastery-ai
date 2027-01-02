// Builds today's training: six short parts, chosen from what the player's results show.
import { LESSONS } from '../content/lessons.ts'
import { PLANS } from '../content/plans.ts'
import { OPENINGS, type Opening } from '../content/openings.ts'
import type { Exercise } from '../ui/Exercises.tsx'
import { dueCards, mastered, strength, weaknesses, type Profile, type SavedGame } from './profile.ts'
import { choosePuzzle, needOf, start, THEMES } from './puzzles.ts'
import type { Puzzle } from './review.ts'
import { CONCEPTS, spotTasks } from './spot.ts'

export type PartId = 'tactics' | 'positional' | 'opening' | 'endgame' | 'calculation' | 'mistakes'
export interface Part { id: PartId; title: string; why: string; items: Exercise[]; opening?: Opening; lesson?: string }

/** The same day always gives the same plan, also after a restart. */
export function seeded(text: string): () => number {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

export function buildDaily(day: string, p: Profile, games: SavedGame[], all: Puzzle[], due: Puzzle[], own: Opening[] = []): Part[] {
  const rnd = seeded(day)
  const used = new Set<string>()
  const take = (themes: string[], n: number): Exercise[] => {
    const out: Exercise[] = []
    while (out.length < n) { const x = choosePuzzle(all, p, themes, used, rnd); if (!x) break; used.add(x.id); out.push({ kind: 'puzzle', puzzle: x }) }
    return out
  }
  const weakest = (themes: string[]) => themes.filter((t) => !mastered(p.skills[t])).sort((a, b) => needOf(p, b) - needOf(p, a))[0] ?? themes[Math.floor(rnd() * themes.length)]
  const parts: Part[] = []

  // 1. Tactics: a repeated mistake from real games comes first.
  const w = weaknesses(p).find((x) => !x.improving && x.themes.some((t) => THEMES[t] && !['quietMove', 'defensiveMove'].includes(t)))
  const theme = w ? w.themes[0] : weakest(p.attempts.length < 20 ? ['mateIn1', 'hangingPiece', 'fork', 'pin'] : ['fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'hangingPiece', 'trappedPiece', 'backRankMate', 'capturingDefender'])
  const s = strength(p.skills[theme])
  parts.push({ id: 'tactics', title: `Tactics: ${THEMES[theme].toLowerCase()}`, why: w ? `Chosen from your games: ${w.title[0].toLowerCase() + w.title.slice(1)}.` : s === null ? 'You have not practised this much yet.' : `You solved ${s}% of your recent ones.`, items: take([theme], 3) })

  // 2. Positional play: one idea, two real positions, then a question from its lesson.
  const ideas = Object.keys(CONCEPTS).filter((c) => c !== 'pin')
  // Lasting damage in the last reviewed games comes first, until the idea is mastered.
  const hurt: Record<string, number> = {}
  for (const g of games.filter((x) => x.review).slice(0, 10)) for (const n of g.review!.notes) { const k = n.idea === 'weak-squares' ? 'outposts' : n.idea; if (k && ideas.includes(k) && !mastered(p.skills[`pos:${k}`])) hurt[k] = (hurt[k] ?? 0) + 1 }
  const fromGames = Object.keys(hurt).sort((a, b) => hurt[b] - hurt[a])[0]
  const idea = fromGames ?? ideas.filter((c) => !mastered(p.skills[`pos:${c}`])).sort((a, b) => needOf(p, `pos:${b}`) - needOf(p, `pos:${a}`) || seeded(day + a)() - seeded(day + b)())[0] ?? ideas[Math.floor(rnd() * ideas.length)]
  const les = LESSONS.find((l) => l.id === idea)!
  // A thinking lesson that is due comes back as one fresh move to find.
  const duePlan = dueCards(p, 'plan:')[0]?.slice(5)
  const plan = PLANS.find((x) => x.id === duePlan) ?? PLANS.find((x) => x.skill === idea && p.lessons[`plan-${x.id}`]?.done)
  parts.push({ id: 'positional', title: `Positional play: ${les.title.toLowerCase()}`, why: fromGames ? `Chosen from your games: this cost you something ${hurt[idea] === 1 ? 'once' : `${hurt[idea]} times`} in your last games.` : les.what.split('. ')[0].replace(/\.$/, '') + '.', lesson: idea, items: [...(plan ? [{ kind: 'task', id: `plan:${plan.id}`, task: { type: 'move', fen: plan.again.fen, ask: plan.again.ask, answer: plan.again.answer, explain: plan.again.explain } } satisfies Exercise] : []), ...spotTasks(idea, all.map((x) => start(x).fen), 2, rnd).map((task): Exercise => ({ kind: 'task', task })), ...les.tasks.filter((t) => t.type !== 'play').slice(0, 1).map((task): Exercise => ({ kind: 'task', task }))] })

  // 3. Opening: what is due, then what you play, then a good first opening.
  const dueOp = dueCards(p, 'op:')[0]?.slice(3)
  const lastPlayed = games.map((g) => OPENINGS.find((o) => g.opening && (g.opening.startsWith(o.name) || o.name.startsWith(g.opening.split(':')[0])) && o.side === g.me)).find(Boolean)
  const known = new Set(Object.keys(p.cards).filter((k) => k.startsWith('op:')).map((k) => k.slice(3)))
  const op = [...OPENINGS, ...own].find((o) => o.id === dueOp) ?? (lastPlayed && !known.has(lastPlayed.id) ? lastPlayed : undefined) ?? OPENINGS.find((o) => o.level === 1 && !known.has(o.id)) ?? OPENINGS[Math.floor(rnd() * OPENINGS.length)]
  parts.push({ id: 'opening', title: `Opening: ${op.name}`, why: dueOp ? 'It is time to repeat this one.' : op === lastPlayed ? 'You played this in a recent game.' : 'A good opening to add to your set.', opening: op, items: [] })

  // 4. Endgame: the first lesson not practised yet, otherwise mixed endings.
  const eg = LESSONS.filter((l) => l.area === 'endgame')
  const nextEg = eg.find((l) => !p.lessons[l.id]?.done) ?? eg[Math.floor(rnd() * eg.length)]
  parts.push({ id: 'endgame', title: `Endgame: ${nextEg.title.toLowerCase()}`, why: nextEg.what.split('. ')[0].replace(/\.$/, '') + '.', lesson: nextEg.id, items: [...nextEg.tasks.slice(0, 1).map((task): Exercise => ({ kind: 'task', task })), ...take(nextEg.themes?.length ? nextEg.themes : ['mateIn1'], 1)] })

  // 5. Calculation: longer lines, matched to the current level.
  const calm = p.puzzleLevel < 1100
  parts.push({ id: 'calculation', title: 'Calculation', why: calm ? 'See two of your own moves ahead before you touch a piece.' : 'Longer lines. See the whole line before you touch a piece.', items: take(calm ? ['mateIn2'] : ['long', 'veryLong'], 2).map((x) => (x.kind === 'puzzle' && !calm && (strength(p.skills.calculation) ?? 0) >= 60 ? { ...x, mode: 'blind' } : x)) })

  // 6. Past mistakes that are due again.
  const back = due.filter((x) => !used.has(x.id)).slice(0, 3)
  parts.push({ id: 'mistakes', title: 'Your past mistakes', why: back.length ? 'You missed these before. Now they come back.' : 'Nothing is due today. Missed puzzles and mistakes from your games will come back here.', items: back.map((puzzle) => ({ kind: 'puzzle', puzzle })) })
  return parts
}
