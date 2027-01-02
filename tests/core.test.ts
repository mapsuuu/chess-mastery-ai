import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { abandoned, exchangeGain, hanging, motifsOf, pins } from '../src/core/board.ts'
import { moveAccuracy, quality, scoreText, winChance } from '../src/core/score.ts'
import { phase, structure } from '../src/core/structure.ts'

// Published move counts (chessprogramming.org, "Perft Results").
describe('rules: standard move counts', () => {
  it.each([
    ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 3, 8902],
    ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['en passant', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['promotion', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['promotion with check', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ])('%s', (_n, fen, depth, nodes) => { expect(new Chess(fen).perft(depth)).toBe(nodes) }, 60000)

  it('ends games correctly', () => {
    const c = new Chess(); for (const m of ['f3', 'e5', 'g4', 'Qh4#']) c.move(m)
    expect(c.isCheckmate()).toBe(true)
    expect(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').isStalemate()).toBe(true)
    expect(new Chess('8/8/4k3/8/8/3BK3/8/8 w - - 0 1').isInsufficientMaterial()).toBe(true)
  })
})

describe('100 random games survive undo, redo, FEN and PGN', () => {
  it('round-trips', () => {
    let seed = 7
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let g = 0; g < 100; g++) {
      const c = new Chess()
      for (let i = 0; i < 80 && !c.isGameOver(); i++) { const ms = c.moves(); c.move(ms[Math.floor(rnd() * ms.length)]) }
      const fen = c.fen(); const moves = c.history()
      const again = new Chess(); again.loadPgn(c.pgn()); expect(again.fen()).toBe(fen)
      const back = Math.min(10, moves.length)
      for (let i = 0; i < back; i++) c.undo()
      for (const m of moves.slice(moves.length - back)) c.move(m)
      expect(c.fen()).toBe(fen); expect(new Chess(fen).fen()).toBe(fen)
    }
  }, 60000)
})

describe('exchange counting', () => {
  it('sees a free piece', () => expect(exchangeGain('4k3/8/8/3n4/8/8/3R4/4K3 w - - 0 1', 'd5', 'w')).toBe(3))
  it('knows a guarded pawn is not free', () => expect(exchangeGain('4k3/8/4p3/3p4/8/8/3R4/4K3 w - - 0 1', 'd5', 'w')).toBeLessThanOrEqual(0))
  it('counts stacked rooks', () => expect(exchangeGain('3rk3/8/8/3p4/8/8/3R4/3RK3 w - - 0 1', 'd5', 'w')).toBe(1))
  it('ignores a pinned attacker', () => expect(exchangeGain('4k3/4r3/8/3p4/8/4N3/8/4K3 w - - 0 1', 'd5', 'w')).toBe(0))
  it('lists hanging pieces', () => expect(hanging('4k3/8/8/3n4/8/8/3R4/4K3 w - - 0 1', 'b').map((h) => h.square)).toEqual(['d5']))
})

describe('tactical ideas', () => {
  const names = (fen: string, uci: string) => motifsOf(fen, uci).map((m) => m.motif)
  it('knight fork', () => expect(names('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7')).toContain('fork'))
  it('no fork when the knight is simply taken', () => expect(names('r2qk3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7')).not.toContain('fork'))
  it('pin', () => expect(names('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5')).toContain('pin'))
  it('skewer', () => expect(names('4q3/8/4k3/8/8/8/8/R5K1 w - - 0 1', 'a1e1')).toContain('skewer'))
  it('discovered attack', () => expect(names('3qk3/8/8/8/3N4/8/8/3RK3 w - - 0 1', 'd4b5')).toContain('discovered attack'))
  it('back-rank mate', () => expect(names('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toEqual(['back-rank mate']))
  it('finds pinned pieces', () => expect(pins('4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', 'b')[0]?.absolute).toBe(true))
  it('notices an abandoned defender', () => expect(abandoned('3rk3/8/8/8/3B4/5N2/8/4K3 w - - 0 1', 'f3g5').map((h) => h.square)).toContain('d4'))
})

describe('pawn and square facts', () => {
  it('isolated, passed, doubled', () => {
    const s = structure('4k3/5ppp/8/3P4/8/P7/P7/4K3 w - - 0 1', 'w')
    expect(s.isolated).toEqual(expect.arrayContaining(['d5', 'a3', 'a2'])); expect(s.passed).toEqual(expect.arrayContaining(['d5', 'a3']))
    expect(s.doubled.sort()).toEqual(['a2', 'a3']); expect(s.openFiles).toEqual(['b', 'c', 'e'])
  })
  it('backward pawn and outpost', () => {
    const fen = '4k3/pp3ppp/3p4/4p3/2P1P3/2N5/PP3PPP/4K3 w - - 0 1'
    expect(structure(fen, 'b').backward).toContain('d6'); expect(structure(fen, 'w').outposts).toContain('d5')
  })
  it('phase', () => { expect(phase(new Chess().fen())).toBe('opening'); expect(phase('4k3/8/8/8/8/8/4P3/4K3 w - - 0 40')).toBe('endgame') })
})

describe('scores', () => {
  it('behaves', () => {
    expect(winChance({ cp: 0 }, 'w')).toBe(50); expect(winChance({ mate: -2 }, 'b')).toBe(100)
    expect(quality(0)).toBe('best'); expect(quality(16)).toBe('blunder'); expect(moveAccuracy(0)).toBeCloseTo(100, 0)
    expect(scoreText({ cp: 120 })).toBe('+1.2'); expect(scoreText({ mate: -3 })).toBe('-M3')
  })
})
