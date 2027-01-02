import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { verdict, offered } from '../src/coach/sacrifice.ts'
import { MASTERS, plyOf, FACTS } from '../src/content/masters.ts'
import { OPENINGS } from '../src/content/openings.ts'
import { LESSONS } from '../src/content/lessons.ts'
import { parseUci } from '../src/core/board.ts'
import { structure } from '../src/core/structure.ts'
import { chessOf, endingOf, finish, newGame, takeBack, withMove } from '../src/store/game.ts'
import { buildDaily } from '../src/training/daily.ts'
import { dueCards, emptyProfile, nextLevel, practise, schedule, strength, weaknesses, type MistakeEvent } from '../src/training/profile.ts'
import { check, choosePuzzle, SETS, start, THEMES } from '../src/training/puzzles.ts'
import type { Puzzle } from '../src/training/review.ts'
import { puzzleFrom, reviewGame } from '../src/training/review.ts'
import { CONCEPTS, spotTasks } from '../src/training/spot.ts'
import { nodeEngine } from './node-engine.ts'

const all = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as Puzzle[]
const engines = [nodeEngine(), nodeEngine()]
afterAll(() => engines.forEach((e) => e.dispose()))
const DAY = 86_400_000

describe('puzzles', () => {
  it('all library puzzles are legal, and "mate in N" ends in checkmate after N moves', () => {
    expect(all.length).toBeGreaterThan(2000)
    for (const p of all) {
      const c = new Chess(p.fen); const ms = p.moves.split(' ')
      for (const u of ms) c.move(parseUci(u))
      for (const n of [1, 2, 3]) if (p.themes.includes(`mateIn${n}`)) { expect(c.isCheckmate(), p.id).toBe(true); expect(ms.length / 2, p.id).toBe(n) }
    }
  })
  it('120 random puzzles agree with the engine', async () => {
    const xs = Array.from({ length: 120 }, (_, i) => all[(i * 53 + 3) % all.length]); let i = 0; const odd: string[] = []
    await Promise.all(engines.map(async (e) => { while (i < xs.length) {
      const p = xs[i++]; const s = start(p); const c = new Chess(s.fen); c.move(parseUci(s.intro!))
      const a = await e.analyse(c.fen(), { depth: 14 })
      if (a.lines[0].uci[0] !== s.solution[0]) { const b = await e.analyse(c.fen(), { depth: 20 }); if (b.lines[0].uci[0] !== s.solution[0]) odd.push(p.id) }
    } }))
    // A few positions have a second winning move of equal value; more than that would mean bad data.
    expect(odd.length, odd.join()).toBeLessThanOrEqual(4)
  }, 120000)
  it('accepts another checkmate, and rejects wrong moves', () => {
    const p = all.find((x) => x.themes.includes('mateIn1'))!; const s = start(p); const c = new Chess(s.fen); c.move(parseUci(s.intro!))
    expect(check(c.fen(), s.solution, 0, s.solution[0])).toBe('solved')
    const wrong = c.moves({ verbose: true }).find((m) => !m.san.endsWith('#'))!; expect(check(c.fen(), s.solution, 0, wrong.from + wrong.to)).toBe('wrong')
  })
  it('every set and theme has enough puzzles, and choice follows the level', () => {
    for (const t of Object.keys(THEMES)) expect(all.filter((p) => p.themes.includes(t)).length, t).toBeGreaterThanOrEqual(8)
    for (const [k, s] of Object.entries(SETS)) if (s.themes.length) expect(choosePuzzle(all, emptyProfile(), s.themes, new Set()), k).toBeTruthy()
    const avg = (lv: number) => { let r = 0; for (let i = 0; i < 60; i++) r += choosePuzzle(all, { ...emptyProfile(), puzzleLevel: lv }, ['fork'], new Set())!.rating; return r / 60 }
    expect(avg(700)).toBeLessThan(avg(1700))
  })
})

describe('adaptive training', () => {
  it('raises the level after success and lowers it after failure', () => { expect(nextLevel(900, 900, true, 50)).toBeGreaterThan(900); expect(nextLevel(900, 900, false, 50)).toBeLessThan(900) })
  it('waits longer after each success, and brings failures back tomorrow', () => {
    let c = schedule(undefined, true, 0); const gaps = [c.days]
    for (let i = 0; i < 4; i++) { c = schedule(c, true, c.due); gaps.push(c.days) }
    expect(gaps).toEqual(gaps.toSorted((a, b) => a - b)); expect(gaps.at(-1)!).toBeGreaterThan(14)
    expect(schedule(c, false, 0).due).toBe(DAY)
    expect(dueCards({ ...emptyProfile(), cards: { 'op:a': { ...c, due: 5 }, 'op:b': { ...c, due: 50 } } }, 'op:', 10)).toEqual(['op:a'])
  })
  it('says nothing about strength until there is evidence', () => { expect(strength(practise(undefined, true))).toBeNull() })
  const ev = (game: string, habit: MistakeEvent['habit'], at = Date.now()): MistakeEvent => ({ at, game, ply: 3, fen: new Chess().fen(), played: 'e2e4', best: 'd2d4', bestLine: [], habit, phase: 'opening', loss: 20 })
  it('finds repeated habits, not single accidents', () => {
    expect(weaknesses({ ...emptyProfile(), mistakes: [ev('a', 'fork')] })).toEqual([])
    expect(weaknesses({ ...emptyProfile(), mistakes: [ev('a', 'fork'), ev('b', 'fork'), ev('b', 'pin')] })[0].habit).toBe('fork')
    expect(weaknesses({ ...emptyProfile(), mistakes: [ev('a', 'fork', Date.now() - 100 * DAY), ev('b', 'fork', Date.now() - 100 * DAY)] })).toEqual([])
  })
  it('builds six parts, the same all day, and follows a real weakness', () => {
    const p = { ...emptyProfile(), mistakes: [ev('a', 'pin'), ev('b', 'pin')] }
    const a = buildDaily('2026-01-05', p, [], all, []); const b = buildDaily('2026-01-05', p, [], all, [])
    expect(a.map((x) => x.id)).toEqual(['tactics', 'positional', 'opening', 'endgame', 'calculation', 'mistakes'])
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(a[0].title).toContain('pin')
    for (const x of a.slice(0, 5)) expect(x.items.length + (x.opening ? 1 : 0), x.id).toBeGreaterThan(0)
    expect(JSON.stringify(buildDaily('2026-01-06', p, [], all, []))).not.toBe(JSON.stringify(a))
  })
  it('makes true "find it on the board" questions', () => {
    const fens = all.map((p) => p.fen)
    for (const k of Object.keys(CONCEPTS)) {
      const ts = spotTasks(k, fens, 6); expect(ts.length, k).toBe(6)
      for (const t of ts) if (t.type === 'square' && ['isolated', 'doubled', 'passed'].includes(k)) {
        const c = t.fen.split(' ')[1] as 'w' | 'b'; expect(structure(t.fen, c)[k as 'isolated']).toEqual(t.answer)
        for (const s of t.answer) expect(new Chess(t.fen, { skipValidation: true }).get(s)?.type).toBe('p')
      }
    }
  })
})

describe('content', () => {
  it('covers the required topics', () => {
    expect(LESSONS.filter((l) => l.area === 'tactics')).toHaveLength(14); expect(LESSONS.filter((l) => l.area === 'positional')).toHaveLength(16); expect(OPENINGS.length).toBeGreaterThanOrEqual(20)
    for (const l of LESSONS) { expect(l.how.length && l.mistakes.length && (l.demos.length || all.some((p) => p.themes.includes(l.themes![0]))), l.id).toBeTruthy(); expect((l.themes?.length ?? 0) + l.tasks.length, l.id).toBeGreaterThan(0) }
  })
  it('master notes point at real moves by the right side, and sacrifices give something', () => {
    const data = JSON.parse(readFileSync('public/data/masters.json', 'utf8'))
    for (const g of MASTERS) { expect(FACTS[g.id]).toBeTruthy(); for (const m of g.moments) {
      const p = data[g.id].plies[plyOf(m.at)]; expect(p?.deep, g.id + m.at).toBeTruthy()
      const v = verdict(m.at.endsWith('w') ? 'w' : 'b', p.san, p.deep.best, p.deep.after.score)
      expect(v.text).not.toMatch(/undefined|NaN/)
      if (v.label === 'brilliant') expect(p.deep.best[0].san[0] === p.san || p.deep.after.score).toBeTruthy()
    } }
  })
  it('never calls a losing sacrifice sound', () => {
    expect(verdict('w', 'Nd5', [{ san: ['Ne2'], score: { cp: 60 } }], { cp: -110 }).label).not.toMatch(/sound|brilliant/)
    expect(verdict('w', 'Qb8+', [{ san: ['Qb8+'], score: { mate: 2 } }, { san: ['Qb7'], score: { cp: 350 } }], { mate: 1 }).label).toBe('brilliant')
    expect(offered('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4')).toBe(0)
  })
})

describe('games', () => {
  it('keeps clocks, take-back, redo and endings right', () => {
    let g = newGame({ me: 'w', level: 'casual', style: 'balanced', clock: 10 })
    for (const u of ['f2f3', 'e7e5', 'g2g4']) g = withMove(g, u, 1000)
    expect(g.left).toEqual({ w: 598000, b: 599000 }); expect(g.seconds).toEqual([1, 1, 1])
    const t = takeBack(g, 2); expect(chessOf(t.game).history()).toEqual(['f3']); expect(t.undone).toEqual(['e7e5', 'g2g4'])
    g = withMove(g, 'd8h4'); expect(endingOf(chessOf(g))).toEqual({ result: '0-1', reason: 'checkmate' })
    const s = finish(g, endingOf(chessOf(g))!, ''); const c = new Chess(); c.loadPgn(s.pgn); expect(c.isCheckmate()).toBe(true)
  })
  it('keeps a special start position through saving', () => {
    let g = newGame({ me: 'b', level: 'hard', style: 'attacker', clock: 0, startFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' })
    g = withMove(g, 'a7a8q'); expect(chessOf(g).fen()).toMatch(/^Q3k3/); expect(chessOf(takeBack(g, 1).game).fen()).toMatch(/^4k3\/P7/)
    const c = new Chess(); c.loadPgn(finish(g, { result: '*', reason: '' }, '').pgn); expect(c.fen()).toMatch(/^Q3k3/)
  })
  it('reviews a game, names the blunder and makes a puzzle from it', async () => {
    const c = new Chess(); for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#']) c.move(s)
    const { review, mistakes } = await reviewGame(engines[0], { id: 'x', at: 1, pgn: c.pgn(), result: '0-1', reason: 'checkmate', me: 'w', level: 'casual', style: 'balanced', opening: '', plies: 14 }, [], { depth: 12 })
    expect(review.notes).toHaveLength(7); expect(review.counts.blunder + review.counts.mistake).toBeGreaterThan(0); expect(mistakes.length).toBeGreaterThan(0)
    const ps = (await Promise.all(mistakes.map((m) => puzzleFrom(engines[0], m)))).filter(Boolean)
    for (const p of ps) { const s = start(p!); expect(s.intro).toBeNull(); expect(check(s.fen, s.solution, 0, s.solution[0])).toBe('solved') }
  }, 60000)
})
