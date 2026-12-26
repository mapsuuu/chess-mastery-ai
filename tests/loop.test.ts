// Known mistakes must lead to the right words, the right review entry and the right training.
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { assessMove } from '../src/coach/assess.ts'
import { LESSONS } from '../src/content/lessons.ts'
import { emptyProfile, type SavedGame } from '../src/training/profile.ts'
import { buildDaily } from '../src/training/daily.ts'
import { reviewGame } from '../src/training/review.ts'
import { nodeEngine } from './node-engine.ts'

const e = nodeEngine(); afterAll(() => e.dispose())
const game = (pgn: string, me: 'w' | 'b' = 'w'): SavedGame => ({ id: 'x', at: 1, pgn, result: '*', reason: '', me, level: 'casual', style: 'balanced', opening: '', plies: 1 })
const at = async (fen: string, san: string) => { const m = new Chess(fen).move(san); return assessMove(e, fen, m.from + m.to) }

describe('a mistake finds its lesson', () => {
  it('a piece left without protection', async () => { const a = await at('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1', 'Qxf6'); expect(a.severity).toBe('danger'); expect(a.kind).toBe('material'); expect(a.headline).toMatch(/queen/) })
  it('a missed checkmate', async () => { const a = await at('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qf3'); expect(a.kind).toBe('chance'); expect(a.headline).toMatch(/checkmate/) })
  it('allowing checkmate', async () => { const a = await at('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'Nf6'); expect(a.headline).toMatch(/allows checkmate in 1/) })
  it('a complete game with a lasting mistake chooses the next training, with nothing prepared by hand', async () => {
    // 11.gxf3 leaves the h-pawn without a neighbour.
    const g = game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nf6 5. d3 d6 6. Bg5 h6 7. Bh4 O-O 8. Nc3 g5 9. Bg3 Bg4 10. h3 Bxf3 11. gxf3')
    const { review } = await reviewGame(e, g, [], { depth: 13 })
    const n = review.notes.find((x) => x.san === 'gxf3')!
    expect(n.idea).toBe('isolated'); expect(n.full!.claims.find((c) => c.lesson === 'isolated')!.text).toMatch(/pawn on h3 is now isolated/)
    const part = buildDaily('2026-12-27', emptyProfile(), [{ ...g, review }], [], []).find((x) => x.id === 'positional')!
    expect(part.lesson).toBe('isolated'); expect(part.why).toMatch(/Chosen from your games/)
    expect(LESSONS.some((l) => l.id === part.lesson)).toBe(true)
  }, 60000)
  it('the review repeats what the live coach said, word for word', async () => {
    const c = new Chess(); for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5']) c.move(s)
    const live = await assessMove(e, c.fen(), 'e5f7'); c.move('Nxf7'); c.move('Qxg2')
    const { review } = await reviewGame(e, { ...game(c.pgn()), seen: [live] })
    const n = review.notes.find((x) => x.san === 'Nxf7')!
    expect(n.headline).toBe(live.headline); expect(n.full!.claims).toEqual(live.claims)
  })
})
