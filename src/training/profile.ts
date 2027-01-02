// The player's record: skills, repeated mistakes and what to practise. Pure functions, no screen code.
import type { Motif, Quality, Square } from '../core/types.ts'
import type { Assessment } from '../coach/assess.ts'
import type { Phase } from '../core/structure.ts'

/** Kinds of mistakes the app can recognise with evidence from a game. */
export type Habit = Motif | 'missed win' | 'missed mate' | 'slow development' | 'weak position' | 'moved too fast'

export interface MistakeEvent {
  at: number; game: string; ply: number; fen: string; played: string; best: string; bestLine: string[]
  habit: Habit; phase: Phase; loss: number; seconds?: number; square?: Square
}
export interface Skill { seen: number; right: number; recent: boolean[] }
export interface Card { due: number; days: number; ease: number; reps: number; lapses: number }
export interface Attempt { at: number; id: string; theme: string; ok: boolean; ms: number; rating: number }

export interface Profile {
  /** Internal puzzle level. Only used to choose puzzles; it is not a chess rating. */
  puzzleLevel: number
  skills: Record<string, Skill>
  mistakes: MistakeEvent[]
  cards: Record<string, Card>
  attempts: Attempt[]
  lessons: Record<string, { at: number; before?: number; after?: number; done?: boolean }>
  days: string[]
  daily: { day: string; done: string[] } | null
  /** Short tests on one weakness, repeated some days later to see if it got better. */
  /** The great player whose style you want to learn from. Smart mix then favours fitting puzzles. */
  role?: 'tal' | 'fischer' | 'capablanca' | 'kasparov' | null
  tests: Record<string, { at: number; right: number; of: number }[]>
}

export const emptyProfile = (): Profile => ({ puzzleLevel: 700, skills: {}, mistakes: [], cards: {}, attempts: [], lessons: {}, days: [], daily: null, tests: {} })

const DAY = 86_400_000
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function practise(s: Skill | undefined, ok: boolean): Skill {
  const b = s ?? { seen: 0, right: 0, recent: [] }
  return { seen: b.seen + 1, right: b.right + (ok ? 1 : 0), recent: [...b.recent, ok].slice(-10) }
}
/** 0-100 from the last ten tries, or null when there is too little evidence to say. */
export const strength = (s: Skill | undefined): number | null => (!s || s.recent.length < 3 ? null : Math.round((s.recent.filter(Boolean).length / s.recent.length) * 100))
export const mastered = (s: Skill | undefined) => !!s && s.recent.length >= 8 && (strength(s) ?? 0) >= 90

/** Moves the puzzle level up after success and down after failure, faster in the beginning. */
export function nextLevel(level: number, puzzle: number, ok: boolean, tries: number): number {
  const expected = 1 / (1 + 10 ** ((puzzle - level) / 400))
  const k = tries < 20 ? 48 : tries < 60 ? 28 : 18
  return Math.round(Math.max(400, Math.min(2800, level + k * ((ok ? 1 : 0) - expected))))
}

/** Spaced repetition: each success waits longer; a failure comes back tomorrow. */
export function schedule(c: Card | undefined, ok: boolean, now = Date.now()): Card {
  const b = c ?? { due: now, days: 0, ease: 2.3, reps: 0, lapses: 0 }
  if (!ok) return { due: now + DAY, days: 1, ease: Math.max(1.4, b.ease - 0.2), reps: 0, lapses: b.lapses + (c ? 1 : 0) }
  const days = b.reps === 0 ? 1 : b.reps === 1 ? 3 : Math.min(180, Math.round(b.days * b.ease))
  return { due: now + days * DAY, days, ease: Math.min(2.8, b.ease + 0.05), reps: b.reps + 1, lapses: b.lapses }
}
export const dueCards = (p: Profile, prefix: string, now = Date.now()) =>
  Object.entries(p.cards).filter(([id, c]) => id.startsWith(prefix) && c.due <= now).sort((a, b) => a[1].due - b[1].due).map(([id]) => id)

export interface Weakness { habit: Habit; title: string; advice: string; count: number; games: number; themes: string[]; examples: MistakeEvent[]; improving: boolean }

export const HABITS: Record<Habit, { title: string; advice: string; themes: string[] }> = {
  'removing the defender': { title: 'You move pieces that were guarding something', advice: 'Before you move a piece, ask: "What is this piece protecting right now?"', themes: ['capturingDefender', 'deflection'] },
  'hanging piece': { title: 'You leave pieces where they can be taken', advice: 'Before you let go, check every enemy piece that can reach the square.', themes: ['hangingPiece', 'defensiveMove'] },
  fork: { title: 'You miss forks', advice: 'Look at each enemy knight, and at every square it can jump to next.', themes: ['fork'] },
  pin: { title: 'You get caught in pins', advice: 'Look along the lines from enemy bishops, rooks and the queen towards your king.', themes: ['pin'] },
  skewer: { title: 'You get caught in skewers', advice: 'Avoid lining up your king or queen with another piece on an open line.', themes: ['skewer'] },
  'discovered attack': { title: 'You miss discovered attacks', advice: 'When two enemy pieces stand in line, ask what happens if the front one moves.', themes: ['discoveredAttack'] },
  'double check': { title: 'You miss double checks', advice: 'Only a king move answers a double check, so keep an escape square.', themes: ['discoveredAttack', 'exposedKing'] },
  checkmate: { title: 'You allow checkmate threats', advice: 'First look at every check your opponent could give next move.', themes: ['mateIn1', 'mateIn2', 'defensiveMove'] },
  'back-rank mate': { title: 'Your back row is weak', advice: 'Give your king an escape square with a small pawn move.', themes: ['backRankMate'] },
  promotion: { title: 'You let pawns promote', advice: 'Stop enemy passed pawns early, while they are still far away.', themes: ['advancedPawn', 'promotion'] },
  'king exposure': { title: 'You open up your own king', advice: 'Pawns in front of your king cannot move back. Push them only for a good reason.', themes: ['exposedKing', 'kingsideAttack'] },
  'missed win': { title: 'You miss chances to win material', advice: 'Every move, look at all captures, even the ones that look silly.', themes: ['fork', 'hangingPiece', 'trappedPiece'] },
  'missed mate': { title: 'You miss forced checkmates', advice: 'When the enemy king is open, look at every check until the end.', themes: ['mateIn2', 'mateIn3'] },
  'slow development': { title: 'You bring your pieces out slowly', advice: 'In the first ten moves, use each turn to bring out a new piece or to castle.', themes: ['quietMove'] },
  'weak position': { title: 'You drift without a plan', advice: 'When nothing is happening, find your least active piece and improve it.', themes: ['quietMove'] },
  'moved too fast': { title: 'You make mistakes when you move too fast', advice: 'Take at least ten seconds before any move that changes something.', themes: ['defensiveMove'] },
}

/** Habits that appear at least three times, or in two different games, in the last 90 days. */
export function weaknesses(p: Profile, now = Date.now()): Weakness[] {
  const recent = p.mistakes.filter((m) => now - m.at < 90 * DAY)
  const by = Map.groupBy(recent, (m) => m.habit)
  const fast = recent.filter((m) => m.seconds !== undefined && m.seconds < 5)
  if (fast.length >= 3) by.set('moved too fast', fast)
  const order = [...new Set(p.mistakes.toSorted((a, b) => a.at - b.at).map((m) => m.game))]
  return [...by.entries()].map(([habit, ms]) => {
    const games = new Set(ms.map((m) => m.game)).size
    const h = HABITS[habit]
    const last3 = new Set(order.slice(-3))
    const improving = order.length >= 6 && !ms.some((m) => last3.has(m.game))
    return { habit, ...h, count: ms.length, games, examples: ms.toSorted((a, b) => b.at - a.at).slice(0, 5), improving }
  }).filter((w) => w.count >= 3 || w.games >= 2)
    .sort((a, b) => Number(a.improving) - Number(b.improving) || b.count - a.count)
}

export interface MoveNote { ply: number; san: string; uci: string; before: string; quality: Quality; loss: number; accuracy: number; phase: Phase; headline: string; kind?: 'mate' | 'material' | 'chance' | 'position'; best: string; bestLine: string[]; seconds?: number; score: { cp?: number; mate?: number }; /** A real sacrifice that the engine confirms. */ brilliant?: boolean; /** Positional lesson for lasting damage done by this move. */ idea?: string; /** Full explanation of a weak move. */ full?: Assessment }
export interface SavedGame {
  id: string; at: number; pgn: string; result: '1-0' | '0-1' | '1/2-1/2' | '*'; reason: string; me: 'w' | 'b'
  level: string; style: string; opening: string; plies: number
  seen?: Assessment[]
  /** Played from both sides: practice, not a win or a loss. */ mixed?: boolean
  review?: { accuracy: number; notes: MoveNote[]; byPhase: Partial<Record<Phase, number>>; counts: Record<Quality, number> }
}
export const outcome = (g: SavedGame): 'win' | 'loss' | 'draw' | 'unfinished' | 'practice' =>
  g.mixed ? 'practice' : g.result === '*' ? 'unfinished' : g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (g.me === 'w') ? 'win' : 'loss'
