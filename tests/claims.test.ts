// The checker behind the lessons must catch wrong sentences, not only accept right ones.
import { describe, expect, it } from 'vitest'
import { claimsIn, trueOn } from '../scripts/claims.ts'
import { drawFacts, PROOFS } from '../src/content/plan-facts.ts'
import { PLANS } from '../src/content/plans.ts'

const CENTRE = '4r1k1/p1pq2pp/1p1ppr2/n4p2/P1PP1P2/2PBPQ2/6PP/R3R1K1 w - - 2 19'
const DE_LA_FUENTE = 'r3k2r/pb1nq2p/1p2pp2/2pp4/4PP2/2PB4/PP1NQ1PP/R3K2R b KQkq - 0 14'
describe('sentences about the board', () => {
  it('reads who guards what', () => {
    expect(claimsIn('The knight, the bishop and the queen all guard e4.')[0]).toMatchObject({ pieces: [{ word: 'knight' }, { word: 'bishop' }, { word: 'queen' }], to: 'e4' })
    expect(claimsIn('The knight on c3 attacks the queen on d1.')[0]).toMatchObject({ pieces: [{ word: 'knight', at: 'c3' }], to: 'd1', target: 'queen' })
  })
  it('accepts a true sentence and rejects the same words in another position', () => {
    const [s] = claimsIn('The knight, the bishop and the queen all guard e4.')
    expect(trueOn(DE_LA_FUENTE, s)).toBe(true)
    expect(trueOn(CENTRE, s)).toBe(false) // no white knight there
  })
  it('reads lists, passive sentences, first and second pieces, and "nobody protects"', () => {
    const one = (t: string) => claimsIn(t)[0]
    expect(one('Three white units guard e5: the pawn on d4, the knight on f3 and the bishop on f4.').pieces.map((x) => x.at)).toEqual(['d4', 'f3', 'f4'])
    expect(one('Your knight on c6 is attacked by a pawn.')).toMatchObject({ to: 'c6', target: 'knight', pieces: [{ word: 'pawn' }] })
    const fen = '8/p7/1b6/4p3/1P2Pp2/3N2kP/8/5K2 b - - 2 50'
    expect(trueOn(fen, one('Nobody protects the pawn on e5.'))).toBe(true)
    expect(trueOn(fen, one('Nobody protects the bishop on b6.'))).toBe(false)
  })
  it('a pawn in the way blocks a bishop, and a queen behind a pawn protects it', () => {
    const s = claimsIn('The bishop on b7 looks at the white pawn on d5.')[0]
    expect(trueOn('r2qr1k1/1bp2pbp/pn1p1np1/1p1Pp3/4P3/1PP2NNP/P1B1QPP1/R1B1R1K1 b - - 2 17', s)).toBe(true)
    expect(trueOn('r2qr1k1/1b3pbp/pnpp1np1/1p1Pp3/4P3/1PP2NNP/P1B1QPP1/R1B1R1K1 b - - 2 17', s)).toBe(false)
    expect(trueOn('4k3/8/8/8/4P3/8/4Q3/4K3 b - - 0 1', claimsIn('The queen on e2 protects e4.')[0])).toBe(true)
  })
  it('rejects a wrong piece or a wrong square', () => {
    const fen = 'rnbq1rk1/pp3ppp/2pb4/3p4/2PP4/2nB1N2/PP3PPP/R1BQ1RK1 w - - 0 10'
    const ok = (t: string) => trueOn(fen, claimsIn(t)[0])
    expect(ok('The knight on c3 attacks the queen on d1.')).toBe(true)
    expect(ok('The bishop on c3 attacks the queen on d1.')).toBe(false)
    expect(ok('The knight on c3 attacks the king on g1.')).toBe(false)
    expect(ok('The knight on c4 attacks the queen on d1.')).toBe(false)
  })
})
describe('arrows in the lessons', () => {
  it('every lesson has something to show in all three positions', () => {
    for (const p of PLANS) {
      expect(PROOFS[p.id], p.id).toBeTruthy()
      for (const part of [1, 3] as const) { const d = drawFacts(p.id, part); expect(d.arrows.length + d.marks.length, `${p.id} ${part}`).toBeGreaterThan(0) }
    }
  })
})
