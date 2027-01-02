import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { ajayMove, avoidRepeat, key, repliesIn, type AjayData } from '../src/ajay/ajay.ts'
import { check, start } from '../src/training/puzzles.ts'
import { nodeEngine } from './node-engine.ts'

const d = JSON.parse(readFileSync('public/data/ajay.json', 'utf8')) as AjayData
const E4 = (() => { const c = new Chess(); c.move('e4'); return c.fen() })()
const engine = nodeEngine()
afterAll(() => engine.dispose())

describe('Ajay Gambit', () => {
  it('has a legal White move in every trained position, and never one that leaves White clearly worse', () => {
    for (const [k, [uci, cp]] of Object.entries(d.book)) { const c = new Chess(`${k} 0 1`); expect(c.turn()).toBe('w'); expect(() => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })).not.toThrow(); expect(cp).toBeGreaterThan(-30) }
  })
  it('answers all 20 first moves of Black', () => {
    expect(new Chess(E4).moves()).toHaveLength(20)
    expect(repliesIn(d.book, E4)).toHaveLength(20)
  })
  it('finds a move with the engine when Black leaves the book', async () => {
    const c = new Chess(); for (const m of ['e4', 'h5', 'd4', 'a5', 'Nf3', 'Rh6', 'Bxh6', 'Ra6']) c.move(m)
    expect(d.book[key(c.fen())]).toBeUndefined()
    const a = await ajayMove(engine, d.book, c.fen(), [], { depth: 10 })
    expect(a.from).toBe('engine'); expect(a.score.cp ?? 9999).toBeGreaterThan(300)
  })
  it('does not repeat a position while it is winning, but may when it is not', () => {
    const fen = '6k1/8/8/8/8/8/8/R5K1 w - - 0 1'; const c = new Chess(fen); c.move('Ra7')
    const L = (cp: number) => ['a1a7', 'a1a6'].map((u) => ({ uci: [u], san: [], depth: 9, score: { cp } }))
    expect(avoidRepeat(fen, L(500), [c.fen()]).uci[0]).toBe('a1a6')
    expect(avoidRepeat(fen, L(0), [c.fen()]).uci[0]).toBe('a1a7')
  })
  it('has puzzles that can be solved and need at least two moves', () => {
    expect(d.puzzles.length).toBeGreaterThan(9)
    for (const p of d.puzzles) { const s = start(p); const c = new Chess(s.fen); c.move({ from: s.intro!.slice(0, 2), to: s.intro!.slice(2, 4), promotion: s.intro![4] }); expect(c.turn()).toBe('w'); expect(s.solution.length).toBeGreaterThanOrEqual(3)
      s.solution.forEach((u, i) => { if (i % 2 === 0) expect(check(c.fen(), s.solution, i, u)).not.toBe('wrong'); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) }) }
  })
  it('shows the real results of every strength', () => { expect(d.results).toHaveLength(8); for (const r of d.results) expect(r.win + r.draw + r.loss).toBeGreaterThan(0) })
})
