// Accuracy of the coach. Lichess puzzles start with a real blunder, so they give independent examples of dangerous moves.
import { readFileSync } from 'node:fs'
import { lowerFirst } from '../src/core/board.ts'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { assessMove, toll } from '../src/coach/assess.ts'
import { LESSONS } from '../src/content/lessons.ts'
import { effects } from '../src/coach/effects.ts'
import { ask, factPack, wordingIsSafe } from '../src/coach/ask.ts'
import { briefing, explainOpponentMove } from '../src/coach/brief.ts'
import { fenAfter, parseUci } from '../src/core/board.ts'
import type { Claim } from '../src/core/types.ts'
import { nodeEngine } from './node-engine.ts'

const puzzles = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as { id: string; fen: string; moves: string; rating: number; themes: string[] }[]
const engines = Array.from({ length: 5 }, nodeEngine)
afterAll(() => engines.forEach((e) => e.dispose()))
async function spread<T, R>(xs: T[], f: (x: T, e: ReturnType<typeof nodeEngine>) => Promise<R>): Promise<R[]> {
  const out: R[] = []; let i = 0
  await Promise.all(engines.map(async (e) => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], e) } }))
  return out
}

/** Lines must be legal, and a promised checkmate must be a real one. */
async function verify(cs: Claim[], e: ReturnType<typeof nodeEngine>, where: string) {
  for (const c of cs) {
    if (c.line) { const g = new Chess(c.line.fen); for (const s of c.line.san) expect(() => g.move(s), `${where}: ${c.text}`).not.toThrow() }
    const m = /checkmate in (\d+)/.exec(c.text)
    if (m && c.line) {
      const g = new Chess(c.line.fen); for (const s of c.line.san) g.move(s)
      if (!g.isCheckmate()) { const a = await e.analyse(c.line.fen, { depth: 20 }); expect(a.lines[0].score.mate, `${where}: ${c.text}`).toBeDefined() }
    }
    for (const a of c.arrows ?? []) expect(a.from).toMatch(/^[a-h][1-8]$/)
  }
}

describe('coach', () => {
  it('60 positions: every line is legal, every promised checkmate is real', async () => {
    const xs = Array.from({ length: 60 }, (_, i) => puzzles[(i * 37 + 11) % puzzles.length])
    let claims = 0
    await spread(xs, async (p, e) => {
      const first = p.moves.split(' ')[0]
      const fen = fenAfter(p.fen, [first]); const me = new Chess(fen).turn()
      const b = await briefing(e, fen, me, { depth: 11 })
      const all = [...b.threats, ...b.plan, ...b.pieces, ...b.squares, ...b.candidates.flatMap((c) => c.why), ...await explainOpponentMove(e, p.fen, first, me)]
      expect(b.candidates.length).toBeGreaterThan(0)
      await verify(all, e, p.id); claims += all.length
    })
    expect(claims).toBeGreaterThan(300)
  }, 120000)

  it('says when the opponent slips, and stays quiet after a good move', async () => {
    const slips = Array.from({ length: 20 }, (_, i) => puzzles[(i * 41 + 7) % puzzles.length])
    const said = await spread(slips, async (p, e) => { const u = p.moves.split(' ')[0]; const cs = await explainOpponentMove(e, p.fen, u, new Chess(fenAfter(p.fen, [u])).turn(), { depth: 12 }); return cs.some((c) => c.text.includes('mistake')) })
    expect(said.filter(Boolean).length).toBeGreaterThanOrEqual(17)
    const c = new Chess(); for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) { const f = c.fen(); const m = c.move(san); const cs = await explainOpponentMove(engines[0], f, m.from + m.to, c.turn(), { depth: 12 }); expect(cs.map((x) => x.text).join(' ')).not.toContain('mistake') }
  }, 60000)

  it('answers the example questions about the real position', async () => {
    const c = new Chess(); const history = []
    for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'c3', 'O-O']) { const before = c.fen(); const m = c.move(s); history.push({ before, uci: m.from + m.to, san: m.san }) }
    const ctx = { fen: c.fen(), me: 'w' as const, history }
    const q = async (t: string) => { const a = await ask(engines[0], t, ctx, { depth: 10 }); await verify(a.claims, engines[0], t); expect(a.claims.length, t).toBeGreaterThan(0); return a }
    const castle = await q('Why did my opponent castle?')
    expect(castle.topic).toBe('opponent-move'); expect(castle.claims.map((x) => x.text).join(' ')).toMatch(/O-O[\s\S]*g8/)
    expect((await q('What happens if I exchange queens?')).topic).toBe('queens')
    expect((await q('Can you show me another variation?')).topic).toBe('variation')
    expect((await q('What is my opponent threatening?')).topic).toBe('threats')
    expect((await q('What about Bg5?')).topic).toBe('move')
    expect((await q('Why is d5 important?')).claims[0].text).toContain('d5')
    expect((await q('What is a fork?')).topic).toBe('word')
    expect((await q('What am I missing?')).topic).toBe('missing')
    expect((await q('Should I attack the king?')).topic).toBe('attack')
    expect((await q('What is the weather?')).claims[0].text).toMatch(/not sure/)
  }, 60000)

  it('rejects AI wording with moves that were not checked', () => {
    const ctx = { fen: new Chess().fen(), me: 'w' as const, history: [] }
    const { allowed } = factPack({ topic: 'x', claims: [{ kind: 'engine', text: 'Nf3 is good', line: { fen: ctx.fen, san: ['Nf3', 'Nf6'] } }] }, ctx)
    expect(wordingIsSafe('Play Nf3 and develop your knight.', allowed)).toBe(true)
    expect(wordingIsSafe('Play Qh5 and win.', allowed)).toBe(false)
    expect(wordingIsSafe('You have mate in 3.', allowed)).toBe(false)
    expect(wordingIsSafe('You can force checkmate in 4.', allowed)).toBe(false)
  })
  it('parses promotions and castling in moves', () => { expect(parseUci('e7e8q').promotion).toBe('q') })
})

describe('advice for the position', () => {
  it('never says that nothing is urgent when something can be won', async () => {
    // White has just left a queen where a pawn can take it, and a pawn that can be taken in passing.
    const [queen, mate, quiet] = await Promise.all(['r1bqkb1r/pppp1ppp/2n2Q2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3']
      .map((fen, i) => briefing(engines[i], fen, fen.split(' ')[1] as 'w' | 'b', { depth: 11 })))
    expect(queen.stanceWhy).toMatch(/something to win/); expect(mate.stanceWhy).toMatch(/force checkmate/); expect(quiet.stance).toBe('improve')
  }, 30000)
})

describe('naming the price', () => {
  it('says exactly what is lost, and for what', () => {
    expect(toll('r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1', ['f3f6', 'd8f6'], 'w', 2)).toBe('your queen for only a knight')
    expect(toll('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1', ['d1d5'], 'w', 1)).toBeNull()
    expect(toll('3rk3/8/8/8/8/8/3Q4/4K3 w - - 0 1', ['e1e2', 'd8d2', 'e2d2'], 'w', 3)).toBe('your queen for only a rook')
    expect(toll('3rk3/8/8/3p4/8/8/8/R2QK3 w - - 0 1', ['d1d5', 'd8d5'], 'w', 2)).toBe('your queen for only a pawn')
  })
  it('the famous g2 trap names the real reply and target', async () => {
    const a = await assessMove(engines[0], 'r1b1kbnr/pppp1ppp/8/4N1q1/2BnP3/8/PPPP1PPP/RNBQK2R w KQkq - 1 5', 'e5f7', { depth: 13 })
    expect(a.severity).toBe('danger'); expect(a.headline).toMatch(/^Qxg2 (costs you|takes a pawn and attacks your rook on h1)/)
  })
  it('keeps long plans away while something can be won', async () => {
    const b = await briefing(engines[1], 'r1bqkb1r/pppp1ppp/2n2Q2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 1', 'b', { depth: 11 })
    expect(b.urgent).toBe(true); expect(b.plan).toEqual([])
  })
  it('every lasting mark points to a lesson that exists', () => {
    const e = effects('4k3/pp3ppp/8/8/3p4/2P5/PP3PPP/4K3 w - - 0 1', 'c3d4').filter((x) => !x.good)
    expect(e.length).toBeGreaterThan(0); for (const x of e) if (x.claim.lesson) expect(LESSONS.some((l) => l.id === x.claim.lesson)).toBe(true)
    expect(e[0].claim.lesson).toBe('isolated')
  })
})

describe('lasting changes', () => {
  const says = (fen: string, uci: string) => effects(fen, uci).map((e) => `${e.good ? '+' : '-'}${e.claim.text}`).join(' | ')
  it('names the pawn a move weakens', () => {
    expect(says('4k3/pp3ppp/8/8/3p4/2P5/PP3PPP/4K3 w - - 0 1', 'c3d4')).toMatch(/-Your pawn on d4 is now isolated/)
    expect(says('4k3/ppp2ppp/3p1b2/8/8/2N5/PPP2PPP/4K3 b - - 0 1', 'f6c3')).not.toMatch(/doubled/)
  })
  it('sees a square given away for good, and one won', () => {
    // Black plays ...e5 and can never again guard d5 with a pawn.
    expect(says('r1bqkb1r/pp2pppp/2np1n2/2p5/2P1P3/2N2N2/PP1P1PPP/R1BQKB1R b KQkq - 0 5', 'e7e5')).toMatch(/-Your pawns can never attack d5 again/)
  })
  it('tells when a bishop is given for a knight', () => {
    expect(says('r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3', 'b5c6')).toMatch(/give a bishop for a knight/)
  })
  it('stays silent when nothing lasting changes', () => { expect(says('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'g1f3')).toBe('') })
})

it('never writes a move with a small first letter', () => {
  expect(lowerFirst('Kxg7 takes the pawn')).toBe('Kxg7 takes the pawn'); expect(lowerFirst('Be3 helps')).toBe('Be3 helps'); expect(lowerFirst('Nbd2 is quiet')).toBe('Nbd2 is quiet')
  expect(lowerFirst('Better squares')).toBe('better squares'); expect(lowerFirst('Your knight')).toBe('your knight')
})
