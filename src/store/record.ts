// Writes practice results into the player's profile.
import { THEMES } from '../training/puzzles.ts'
import { nextLevel, practise, schedule } from '../training/profile.ts'
import type { Puzzle } from '../training/review.ts'
import { getState, setProfile } from './state.ts'

export function recordPuzzle(p: Puzzle, ok: boolean, ms: number) {
  setProfile((x) => {
    const skills = { ...x.skills }
    for (const t of p.themes) if (THEMES[t]) skills[t] = practise(skills[t], ok)
    if (p.themes.some((t) => t === 'long' || t === 'veryLong')) skills.calculation = practise(skills.calculation, ok)
    const id = `pz:${p.id}`
    const cards = { ...x.cards }
    // Failed puzzles and own mistakes come back later; easy successes do not.
    if (!ok || cards[id] || p.own) cards[id] = schedule(cards[id], ok)
    return { ...x, skills, cards, puzzleLevel: p.own ? x.puzzleLevel : nextLevel(x.puzzleLevel, p.rating, ok, x.attempts.length), attempts: [...x.attempts, { at: Date.now(), id: p.id, theme: p.themes.find((t) => THEMES[t]) ?? 'mix', ok, ms, rating: p.rating }] }
  })
}
export function recordSkill(key: string, ok: boolean) { setProfile((x) => ({ ...x, skills: { ...x.skills, [key]: practise(x.skills[key], ok) } })) }
export function recordCard(id: string, ok: boolean) { setProfile((x) => ({ ...x, cards: { ...x.cards, [id]: schedule(x.cards[id], ok) } })) }
export function recordLesson(id: string, p: { before?: number; after?: number; done?: boolean }) { setProfile((x) => ({ ...x, lessons: { ...x.lessons, [id]: { ...x.lessons[id], ...p, at: Date.now() } } })) }
/** Puzzles whose turn has come again, both from the library and from own games. */
export function duePuzzles(all: Puzzle[], own: Puzzle[], now = Date.now()): Puzzle[] {
  const { cards } = getState().profile
  const byId = new Map([...all, ...own].map((p) => [p.id, p]))
  return Object.entries(cards).filter(([id, c]) => id.startsWith('pz:') && c.due <= now).sort((a, b) => a[1].due - b[1].due).flatMap(([id]) => byId.get(id.slice(3)) ?? [])
}
