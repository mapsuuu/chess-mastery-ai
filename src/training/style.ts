// Playing style: what your own games show, next to games of great players. Counted from moves, never guessed.
import { Chess } from 'chess.js'
import { offered } from '../coach/sacrifice.ts'
import { fileOf, other, rankOf, toUci } from '../core/board.ts'
import type { Color } from '../core/types.ts'

export type RoleId = 'tal' | 'fischer' | 'capablanca' | 'kasparov'
export interface Role { name: string; short: string; about: string; habits: string[]; openings: string[]; themes: string[]; lessons: string[]; rival: string; rivalStyle: 'defender' | 'attacker' | 'positional' | 'balanced' }
export const ROLES: Record<RoleId, Role> = {
  tal: { name: 'Mikhail Tal', short: 'Attack and surprise', about: 'World Champion from 1960 to 1961. He gave up pieces to open the enemy king, and asked his opponents questions they could not answer in time.', habits: ['Before a quiet move, look at every check and every sacrifice near the king.', 'Count attackers: bring one more piece before you give one away.', 'Keep pieces on the board while you attack.'], openings: ['kings-gambit', 'vienna', 'sicilian', 'kings-indian'], themes: ['sacrifice', 'attraction', 'kingsideAttack', 'exposedKing'], lessons: ['initiative', 'clearance', 'exchange-sac', 'queen-sac'], rival: 'a careful defender', rivalStyle: 'defender' },
  fischer: { name: 'Bobby Fischer', short: 'Clear and exact', about: 'World Champion from 1972 to 1975. He knew his openings deeply, played for a win with both colours, and turned small advantages into full points.', habits: ['Learn a few openings well, not many openings a little.', 'Put every piece on its best square before you attack.', 'When you are ahead, trade pieces and stay exact.'], openings: ['ruy-lopez', 'italian', 'sicilian', 'kings-indian'], themes: ['fork', 'trappedPiece', 'rookEndgame', 'bishopEndgame'], lessons: ['open-files', 'bishops', 'coordination', 'convert'], rival: 'a balanced player', rivalStyle: 'balanced' },
  capablanca: { name: 'José Raúl Capablanca', short: 'Simple and smooth', about: 'World Champion from 1921 to 1927. He made hard positions look easy: healthy pawns, active pieces, and endgames he almost never spoiled.', habits: ['Ask which piece is your worst one, then improve it.', 'Trade pieces when the endgame is good for you.', 'Use your king as a strong piece in the endgame.'], openings: ['queens-gambit', 'four-knights', 'ruy-lopez', 'qgd'], themes: ['rookEndgame', 'pawnEndgame', 'quietMove'], lessons: ['rook-endings', 'opposition', 'coordination', 'convert'], rival: 'an attacker', rivalStyle: 'attacker' },
  kasparov: { name: 'Garry Kasparov', short: 'Energy and preparation', about: 'World Champion from 1985 to 2000. He prepared deeply, took the initiative early and never let go.', habits: ['Fight for the centre from the first move.', 'Make threats that also improve a piece.', 'Study your own games after you play them.'], openings: ['scotch', 'queens-gambit', 'sicilian', 'kings-indian'], themes: ['kingsideAttack', 'discoveredAttack', 'intermezzo', 'sacrifice'], lessons: ['initiative', 'outposts', 'space', 'mating'], rival: 'a positional player', rivalStyle: 'positional' },
}

export interface Axes { attack: number; risk: number; trades: number; safety: number }
export const AXES: Record<keyof Axes, { name: string; about: string }> = {
  attack: { name: 'Attack', about: 'Moves after move 8 that give check or land next to the enemy king.' },
  risk: { name: 'Risk', about: 'Moves that offer material.' },
  trades: { name: 'Trading', about: 'Pieces exchanged in the first 25 moves.' },
  safety: { name: 'King safety', about: 'Games where you castled by move 10.' },
}
const near = (a: string, b: string) => Math.max(Math.abs(fileOf(a as never) - fileOf(b as never)), Math.abs(rankOf(a as never) - rankOf(b as never)))

interface Counts { own: number; late: number; hits: number; offers: number; traded: number; castled: boolean }
export function countGame(san: string[], me: Color): Counts {
  const c = new Chess()
  const r: Counts = { own: 0, late: 0, hits: 0, offers: 0, traded: 0, castled: false }
  for (let i = 0; i < san.length; i++) {
    const fen = c.fen(); const m = c.move(san[i]); const move = Math.floor(i / 2) + 1
    if (move <= 25 && m.captured && m.captured !== 'p') r.traded++
    if (m.color !== me) continue
    r.own++
    if (move <= 10 && /^O-O/.test(m.san)) r.castled = true
    if (move > 8) { r.late++; const k = c.findPiece({ type: 'k', color: other(me) })[0]; if (/[+#]/.test(m.san) || (k && near(m.to, k) <= 2)) r.hits++ }
    if (offered(fen, toUci(m)) >= 2) r.offers++
  }
  return r
}
/** Four numbers from 0 to 100, averaged over the games. */
export function styleOf(games: { san: string[]; me: Color }[]): Axes {
  const cs = games.map((g) => countGame(g.san, g.me)); const sum = (f: (c: Counts) => number) => cs.reduce((s, c) => s + f(c), 0)
  const cap = (x: number) => Math.round(Math.max(0, Math.min(100, x)))
  const late = sum((c) => c.late)
  return {
    attack: cap(late ? (sum((c) => c.hits) / late) * 200 : 0),
    risk: cap((sum((c) => c.offers) / Math.max(1, sum((c) => c.own))) * 700),
    trades: cap((sum((c) => c.traded) / cs.length / 12) * 100),
    safety: cap((cs.filter((c) => c.castled).length / cs.length) * 100),
  }
}
export function closest(a: Axes, to: Partial<Record<RoleId, Axes>>): RoleId | null {
  const d = (b: Axes) => Math.hypot(a.attack - b.attack, a.risk - b.risk, a.trades - b.trades, a.safety - b.safety)
  return (Object.entries(to) as [RoleId, Axes][]).sort((x, y) => d(x[1]) - d(y[1]))[0]?.[0] ?? null
}
