import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { ajayMap, ajayMove, avoidRepeat, key, KITS, noteFor, repliesIn, type AjayData } from '../src/ajay/ajay.ts'
import { stageOf } from '../src/coach/teacher.ts'
import { blueprintOf } from '../src/content/blueprints.ts'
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

describe('Ajay Traps and aims', () => {
  const go = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
  it('every trap is playable, leaves White fine, and was hard for the test opponents', () => {
    expect(d.big.length).toBeGreaterThanOrEqual(8); expect(new Set(d.big.map((t) => t.id)).size).toBe(d.big.length)
    for (const t of d.big) {
      const c = new Chess(t.before); expect(go(c, t.bait).color).toBe('w'); expect(c.fen().split(' ')[0]).toBe(t.fen.split(' ')[0])
      go(new Chess(t.fen), t.avoid); go(c, t.slip); for (const u of t.solution) go(c, u); if (t.mate) expect(c.isCheckmate()).toBe(true)
      expect(t.fine).toBeGreaterThanOrEqual(49); expect(t.won - t.fine).toBeGreaterThanOrEqual(13); expect(t.fell / t.tried).toBeGreaterThanOrEqual(0.35); expect(t.safe).toBeLessThan(t.legal)
    }
  })
  it('a deep search agrees that the best trap works', async () => {
    const t = d.big[0]; const a = await engine.analyse(t.fen, { depth: 15 }); const c = new Chess(t.fen); go(c, t.slip); const b = await engine.analyse(c.fen(), { depth: 15 })
    expect(a.lines[0].score.cp ?? 0).toBeGreaterThan(-40); expect(b.lines[0].score.mate ? 9999 : b.lines[0].score.cp!).toBeGreaterThan(130)
  }, 30000)
  it('shows the stage, the next squares with arrows, and the position we want', () => {
    const map = blueprintOf('ajay')!; const c = new Chess(); const play = (...xs: string[]) => xs.forEach((x) => c.move(x)); const at = () => stageOf(c.fen(), 'w', map, c.history({ verbose: true }))
    play('e4', 'e5', 'd4', 'exd4'); let s = at(); expect(s.stage).toBe('opening'); expect(s.journey!.map((p) => p.state)).toEqual(['done', 'now', 'next']); expect(s.draw.arrows.some((a) => a.from === 'g1' && a.to === 'f3')).toBe(true); expect(s.target!.text).toContain('castle')
    play('Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6', 'Nc3', 'd6'); s = at(); expect(s.stage).toBe('middlegame'); expect(s.journey!.every((p) => p.state === 'done')).toBe(true); expect(s.target!.arrows.length).toBeGreaterThan(0); expect(s.target!.text).toContain('f7')
    const e = stageOf('8/5k2/8/3P4/8/5K2/8/8 w - - 0 50', 'w', map, []); expect(e.stage).toBe('endgame'); expect(e.target!.text).toContain('queen')
  })
})

describe("Ajay's Black", () => {
  const b: AjayData = JSON.parse(readFileSync('public/data/ajay-black.json', 'utf8'))
  const go = (c: Chess, x: string) => c.move({ from: x.slice(0, 2), to: x.slice(2, 4), promotion: x[4] })
  it('has an answer to every first move, and to every second move by White', () => {
    for (const m of new Chess().moves({ verbose: true })) { const c = new Chess(m.after); const x = b.book[key(c.fen())]; expect(x, m.san).toBeTruthy(); go(c, x[0]); if (!c.isGameOver()) for (const n of c.moves({ verbose: true })) expect(b.book[key(n.after)], `${m.san} ${n.san}`).toBeTruthy() }
  })
  it('keeps the idea: one centre pawn first, then the strike with the other', () => {
    const at = (line: string) => { const c = new Chess(); for (const m of line.split(' ')) c.move(m); return b.book[key(c.fen())]?.[0] }
    expect(at('e4')).toBe('e7e5'); expect(at('d4')).toBe('d7d5'); expect(at('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5')).toBe('d7d5'); expect(at('d4 d5 c4 c6 Nc3')).toBe('e7e5')
  })
  it('the map starts with the same centre pawn as the trained answer', () => {
    for (const m of new Chess().moves({ verbose: true })) { const u = b.book[key(m.after)][0]; if (u === 'e7e5' || u === 'd7d5') expect(ajayMap(KITS.b, m.san).phases[0].steps[0].uci, m.san).toBe(u) }
  })
  it('every move in the book is legal and is a move for Black', () => { for (const [k, x] of Object.entries(b.book)) { expect(k.split(' ')[1]).toBe('b'); go(new Chess(`${k} 0 1`), x[0]) } })
  it('every trap is playable, keeps Black safe, and was hard for the test opponents', () => {
    expect(b.big.length).toBeGreaterThanOrEqual(20); expect(new Set(b.big.map((t) => t.id)).size).toBe(b.big.length)
    for (const t of b.big) { const c = new Chess(t.before); expect(go(c, t.bait).color).toBe('b'); expect(c.fen().split(' ')[0]).toBe(t.fen.split(' ')[0]); go(new Chess(t.fen), t.avoid); go(c, t.slip); for (const u of t.solution) go(c, u); if (t.mate) expect(c.isCheckmate()).toBe(true); expect(t.fine).toBeGreaterThanOrEqual(43); expect(t.won - t.fine).toBeGreaterThanOrEqual(13); expect(t.fell / t.tried).toBeGreaterThanOrEqual(0.35) }
  })
  it('a deep search agrees that the best trap works for Black', async () => {
    const t = b.big[0]; const a = await engine.analyse(t.fen, { depth: 15 }); const c = new Chess(t.fen); go(c, t.slip); const z = await engine.analyse(c.fen(), { depth: 15 })
    expect(a.lines[0].score.cp ?? 0).toBeLessThan(95); expect(z.lines[0].score.mate ? -9999 : z.lines[0].score.cp!).toBeLessThan(-130)
  }, 30000)
  it('shows its own map: d5 is the strike against e4, e5 is the strike against d4', () => {
    const c = new Chess(); const play = (...xs: string[]) => xs.forEach((x) => c.move(x)); play('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6')
    const s = stageOf(c.fen(), 'b', ajayMap(KITS.b, 'e4'), c.history({ verbose: true })); expect(s.stage).toBe('opening'); expect(s.target!.side).toBe('b'); expect(s.target!.text).toContain('d5')
    const e = new Chess(); e.move('d4'); e.move('d5'); expect(stageOf(e.fen(), 'b', ajayMap(KITS.b, 'd4'), e.history({ verbose: true })).target!.text).toContain('e5')
    expect(noteFor(c.fen().replace(' w ', ' b '), 'd7d5')).toBeTruthy()
  })
})
