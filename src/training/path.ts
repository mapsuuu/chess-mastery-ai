// The hero path: one small pattern per level. See it, find it, then find it among old ones without being told its name.
// Old patterns come back after about 1, 3 and 7 days (schedule in profile.ts).
import type { Exercise } from '../ui/Exercises.tsx'
import { dueCards, type Profile } from './profile.ts'
import { choosePuzzle, start } from './puzzles.ts'
import type { Puzzle } from './review.ts'
import { spotTasks } from './spot.ts'

export type HeroId = 'tal' | 'fischer'
export interface Level { id: string; name: string; /** What to look for, in one breath. */ look: string; theme?: string; spot?: string; /** Lesson with a checked example board. */ lesson?: string }
const list: Level[] = [
  { id: 'free', name: 'Free pieces', look: 'Look for a piece that nobody protects. Take it.', theme: 'hangingPiece' },
  { id: 'mate1', name: 'Checkmate in one', look: 'Look at every check. One of them ends the game.', theme: 'mateIn1' },
  { id: 'fork', name: 'Forks', look: 'One piece attacks two things. They can save only one.', theme: 'fork' },
  { id: 'pin', name: 'Pins', look: 'A piece cannot move well, because something bigger stands behind it.', theme: 'pin' },
  { id: 'files', name: 'Open files', look: 'A file with no pawns is a road for your rook.', spot: 'open-files', lesson: 'open-files' },
  { id: 'strong', name: 'Strong squares', look: 'A square your pawn guards, and no enemy pawn can attack. Put a knight there.', spot: 'strong-squares', lesson: 'outposts' },
  { id: 'passed', name: 'Free pawns', look: 'No enemy pawn can stop this pawn. It wants to become a queen.', spot: 'passed', lesson: 'passed' },
  { id: 'rooks', name: 'Rook endgames', look: 'Few pieces are left. Keep your rook and your king active.', theme: 'rookEndgame' },
  { id: 'back', name: 'The back row', look: 'The king is stuck behind its own pawns. Check on the last row.', theme: 'backRankMate' },
  { id: 'defender', name: 'Remove the guard', look: 'One piece guards everything. Take that piece first.', theme: 'capturingDefender' },
  { id: 'pull', name: 'Pull a piece in', look: 'Give something, so that their king or piece must step on a bad square.', theme: 'attraction' },
  { id: 'king', name: 'Attack the king', look: 'Bring your pieces near their king. Then look at every check.', theme: 'kingsideAttack' },
  { id: 'gift', name: 'Give to win', look: 'Give a piece only when you can see what you get back.', theme: 'sacrifice' },
]
export const LEVELS: Record<string, Level> = Object.fromEntries(list.map((l) => [l.id, l]))
export const HEROES: Record<HeroId, { name: string; short: string; why: string; levels: string[]; game: string }> = {
  fischer: { name: 'Bobby Fischer', short: 'Clear and strong', why: 'First you stop losing pieces. Then every piece gets a good place. Then you win the endgame.', levels: ['free', 'mate1', 'fork', 'pin', 'files', 'strong', 'passed', 'rooks'], game: 'fischer-dbyrne' },
  tal: { name: 'Mikhail Tal', short: 'Attack and surprise', why: 'First you stop losing pieces. Then you learn to open the king. At the end you give pieces to win.', levels: ['free', 'mate1', 'fork', 'back', 'defender', 'pull', 'king', 'gift'], game: 'tal-smyslov' },
}
export const levelKey = (id: string) => `path-${id}`
export const cardOf = (id: string) => `path:${id}`
export const heroOf = (p: Profile): HeroId | null => (p.role === 'tal' || p.role === 'fischer' ? p.role : null)
export const passed = (p: Profile, id: string) => !!p.lessons[levelKey(id)]?.done
export const currentLevel = (p: Profile): Level | null => { const h = heroOf(p); const id = h && HEROES[h].levels.find((x) => !passed(p, x)); return id ? LEVELS[id] : null }
export const dueLevels = (p: Profile, now = Date.now()): Level[] => dueCards(p, 'path:', now).flatMap((id) => LEVELS[id.slice(5)] ?? [])

/** Fresh exercises for one pattern. `plain` hides its name. `used` keeps positions from coming twice. */
export function practice(l: Level, n: number, all: Puzzle[], p: Profile, used: Set<string>, plain = false, rnd: () => number = Math.random): Exercise[] {
  if (l.spot) return spotTasks(l.spot, all.map((x) => start(x).fen).filter((f) => !used.has(f)), n, rnd).map((task) => { used.add(task.fen); return { kind: 'task' as const, task } })
  const out: Exercise[] = []
  while (out.length < n) { const puzzle = choosePuzzle(all, p, [l.theme!], used, rnd); if (!puzzle) break; used.add(puzzle.id); out.push({ kind: 'puzzle', puzzle, plain }) }
  return out
}
export interface Item { level: string; x: Exercise }
/** Takes one from each pattern in turn, so the same idea does not come many times in a row. */
export function weave(levels: Level[], n: number, all: Puzzle[], p: Profile, used: Set<string>, rnd: () => number = Math.random): Item[] {
  const out: Item[] = []
  for (let i = 0; i < n * 2 && out.length < n; i++) { const l = levels[i % levels.length]; const x = practice(l, 1, all, p, used, true, rnd)[0]; if (x) out.push({ level: l.id, x }) }
  return out
}
/** Six positions: half from this level, half from the levels before it. */
export function mixed(l: Level, hero: HeroId, all: Puzzle[], p: Profile, used: Set<string>, rnd: () => number = Math.random): Item[] {
  const ids = HEROES[hero].levels; const old = ids.slice(0, Math.max(0, ids.indexOf(l.id))).map((id) => LEVELS[id]).sort(() => rnd() - 0.5).slice(0, 3)
  return weave(old.length ? old.flatMap((o) => [o, l]).slice(0, 6) : [l], 6, all, p, used, rnd)
}
export const verdict = (right: number): 'pass' | 'near' | 'again' => (right >= 5 ? 'pass' : right === 4 ? 'near' : 'again')
