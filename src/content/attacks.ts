// Famous attacks: first a map of where your pieces must stand, then the moves, then you do it. scripts/check-attacks.ts verifies all of it.
import type { Square } from '../core/types.ts'
import type { Puzzle } from '../training/review.ts'
import { sacrificeOf, start } from '../training/puzzles.ts'

export interface Attack {
  id: string; name: string; star: string; what: string
  /** Where each of your pieces belongs, one at a time. */
  roles: { at: Square; to?: Square; text: string }[]
  fen: string; san: string[]; notes: string[]
  themes: string[]
  /** Extra test for real-game puzzles. */ fits?: (p: Puzzle) => boolean
  game?: string
}
const first = (re: RegExp, piece: string) => (p: Puzzle) => { const s = start(p); const uci = s.solution[0]; const rows = s.fen.split(' ')[0].split('/'); if (!re.test(uci)) return false
  const row = rows[8 - Number(uci[1])].replace(/\d/g, (d) => '.'.repeat(Number(d))); const from = row[uci.charCodeAt(0) - 97]; return from?.toLowerCase() === piece }

export const ATTACKS: Attack[] = [
  { id: 'ladder', name: 'The ladder', star: 'Everyone learns this first', what: 'Two rooks push the king to the edge, one row at a time.',
    roles: [{ at: 'a2', to: 'a7', text: 'One rook goes to row 7 and closes it. The king cannot cross.' }, { at: 'b1', to: 'b8', text: 'The other rook gives check on the next row.' }],
    fen: '5k2/8/8/8/8/8/R7/1R4K1 w - - 0 1', san: ['Ra7', 'Ke8', 'Rb8#'], notes: ['This rook closes row 7.', 'The king can only walk along the edge.', 'Checkmate. One rook gives check, the other closes the way out.'], themes: ['mateIn2'], fits: (p) => p.themes.includes('rookEndgame') || p.themes.includes('endgame') },
  { id: 'back-row', name: 'The back row', star: 'The most common checkmate', what: 'The king is stuck behind its own pawns. One check on the last row ends the game.',
    roles: [{ at: 'd2', to: 'd8', text: 'Your queen looks down the open file.' }, { at: 'd1', to: 'd8', text: 'Your rook stands behind the queen and helps.' }],
    fen: 'r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', san: ['Qxd8+', 'Rxd8', 'Rxd8#'], notes: ['Give the queen. It looks crazy, but watch.', 'They must take.', 'Checkmate. Their own three pawns lock the king in.'], themes: ['backRankMate'] },
  { id: 'queen-bishop', name: 'Queen and bishop on h7', star: 'Works very often for beginners', what: 'Queen in front, bishop behind, both looking at the pawn next to the king.',
    roles: [{ at: 'c2', to: 'h7', text: 'Your bishop looks at h7 from far away.' }, { at: 'd1', to: 'd3', text: 'Your queen goes to d3, in front of the bishop. Now both look at h7.' }],
    fen: 'r1bq1rk1/pp1n1ppp/2p1p3/8/3P4/P1P5/1PB2PPP/R1BQ1RK1 w - - 0 1', san: ['Qd3', 'b5', 'Qxh7#'], notes: ['Now queen and bishop both look at h7.', 'A mistake. Black had to stop it with g6 or Nf6.', 'Checkmate. The bishop protects the queen, so the king cannot take it.'], themes: ['mateIn1'], fits: first(/^[a-h][1-8]h[27]$/, 'q') },
  { id: 'greek-gift', name: 'The Greek gift', star: 'Known for 400 years', what: 'Give your bishop on h7 to pull the king out. Then the knight and queen come.',
    roles: [{ at: 'd3', to: 'h7', text: 'Your bishop looks at h7. It will be the gift.' }, { at: 'f3', to: 'g5', text: 'Your knight can jump to g5 with check.' }, { at: 'd1', to: 'h5', text: 'Your queen can come to h5 when the knight has moved.' }, { at: 'e5', to: 'f6', text: 'Your pawn on e5 keeps a black knight away from f6.' }, { at: 'c1', to: 'g5', text: 'Your other bishop protects the square g5.' }],
    fen: 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', san: ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5', 'Re8', 'Qh7+', 'Kf8', 'Qh8+', 'Ke7', 'Qxg7'], notes: ['The gift. The king is pulled out.', 'Black takes it.', 'The knight jumps in with check.', 'The king steps back.', 'Now you threaten checkmate on h7.', 'Black makes room to run away.', 'Check. The king must run.', '', 'Chase it.', '', 'The black king is in the open, and your queen and knight attack it.'], themes: ['sacrifice', 'kingsideAttack'], fits: first(/^[a-h][1-8]h[27]$/, 'b') },
  { id: 'prison', name: 'The king in prison', star: 'Smothered mate, over 500 years old', what: 'The king\'s own pieces lock it in. Then one knight is enough.',
    roles: [{ at: 'e2', to: 'c4', text: 'Your queen goes to c4. From there it looks at the king on g8.' }, { at: 'g5', to: 'f7', text: 'Your knight can jump to f7 with check.' }],
    fen: 'r4rk1/6pp/8/6N1/8/8/4QPPP/6K1 w - - 0 1', san: ['Qc4+', 'Kh8', 'Nf7+', 'Kg8', 'Nh6+', 'Kh8', 'Qg8+', 'Rxg8', 'Nf7#'], notes: ['Check on the long line.', 'The king goes to the corner.', 'Knight check.', 'The king steps back.', 'Two checks at once: from the knight and from the queen.', 'Back to the corner again.', 'Give the queen. Now a rook must stand next to the king.', 'The prison is closed.', 'Checkmate. The king has no free square, and nothing can take the knight.'], themes: ['smotheredMate'] },
  { id: 'opera', name: 'Morphy\'s Opera mate', star: 'Paul Morphy, 1858', what: 'Rook on the last row, protected by the bishop. The king never left the middle.',
    roles: [{ at: 'g5', to: 'd8', text: 'Your bishop looks at d8.' }, { at: 'd1', to: 'd8', text: 'Your rook goes to d8. The bishop protects it there.' }, { at: 'b3', to: 'b8', text: 'Your queen pulls the last guard away.' }],
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1', san: ['Qb8+', 'Nxb8', 'Rd8#'], notes: ['Give the queen to pull the knight away.', 'The knight must take.', 'Checkmate. The bishop protects the rook.'], themes: ['operaMate'], game: 'morphy-opera' },
  { id: 'anastasia', name: 'Anastasia\'s mate', star: 'Named after an old novel', what: 'The knight on e7 takes away two squares. The rook comes from the side.',
    roles: [{ at: 'd5', to: 'e7', text: 'Your knight goes to e7. There it guards g8 and g6.' }, { at: 'c5', to: 'h5', text: 'Your rook can swing to the h-file.' }, { at: 'c2', to: 'h7', text: 'Your queen will open the h-file.' }],
    fen: '5rk1/1b3ppp/8/2RN4/8/8/2Q2PPP/6K1 w - - 0 1', san: ['Ne7+', 'Kh8', 'Qxh7+', 'Kxh7', 'Rh5#'], notes: ['The knight comes in with check.', 'The king goes to the corner.', 'Give the queen to open the file.', 'The king must take.', 'Checkmate. The knight guards g8 and g6.'], themes: ['anastasiaMate', 'hookMate', 'arabianMate', 'mateIn3'], fits: (p) => p.themes.includes('sacrifice') || p.themes.includes('anastasiaMate') },
  { id: 'tal', name: 'Tal gives his queen', star: 'Mikhail Tal against Smyslov, 1959', what: 'Tal puts his queen where the rook can take it. If the rook takes, it leaves the back row, and Black is lost.',
    roles: [{ at: 'h6', to: 'f7', text: 'Your knight stands close to the king and looks at f7.' }, { at: 'd1', to: 'd8', text: 'Your rook looks at the back row.' }, { at: 'h5', to: 'f7', text: 'Your queen goes to f7. Only a rook can take it, and that rook guards the back row.' }],
    fen: 'r1bb1r1k/p4ppp/2p2n1N/7Q/2p5/2B2N2/qPP2PPP/2KR3R w - - 2 19', san: ['Qxf7', 'Rxf7', 'Rxd8+', 'Ng8', 'Nxf7#'], notes: ['Tal played this. The queen can be taken.', 'What if Black takes? In the real game Smyslov gave a check first, and still lost.', 'The back row is open. Check.', 'The knight must help.', 'Checkmate. The king is in prison, and one knight is enough.'], themes: ['sacrifice'], fits: (p) => p.themes.includes('mate') && sacrificeOf(p) === 'queen', game: 'tal-smyslov' },
]
export const attackKey = (a: Attack) => `attack-${a.id}`
export const realGames = (a: Attack, all: Puzzle[]) => all.filter((p) => p.themes.some((t) => a.themes.includes(t)) && (!a.fits || a.fits(p))).sort((x, y) => x.rating - y.rating)
