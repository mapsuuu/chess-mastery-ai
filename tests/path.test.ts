import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { loose, question, report } from '../src/coach/assessment.ts'
import { milestone, stageOf } from '../src/coach/teacher.ts'
import type { Brief } from '../src/coach/brief.ts'
import { blueprintOf } from '../src/content/blueprints.ts'
import { exchangeGain } from '../src/core/board.ts'
import { structure } from '../src/core/structure.ts'
import { cardOf, currentLevel, dueLevels, HEROES, LEVELS, levelKey, mixed, practice, verdict, weave } from '../src/training/path.ts'
import { emptyProfile, schedule } from '../src/training/profile.ts'
import { nextLesson } from '../src/training/recommend.ts'
import type { Puzzle } from '../src/training/review.ts'

const all = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as Puzzle[]
const plan = { w: 'london', e4: 'caro-kann', other: 'kings-indian' }
const walk = (sans: string[], me: 'w' | 'b', id: string) => { const c = new Chess(); const out = [stageOf(c.fen(), me, blueprintOf(id), [])]; for (const s of sans) { c.move(s); out.push(stageOf(c.fen(), me, blueprintOf(id), c.history({ verbose: true }))) } return out }
const said = (xs: ReturnType<typeof walk>) => xs.slice(1).flatMap((s, i) => milestone(xs[i], s) ?? [])

describe('phases on the board', () => {
  it('London: three phases are completed, then the middlegame', () => {
    const m = said(walk(['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'e3', 'Be7', 'c3', 'O-O', 'Nbd2', 'c5', 'Bd3', 'Nc6', 'O-O'], 'w', 'london'))
    expect(m.map((x) => x.title)).toEqual(['Phase 1 completed', 'Phase 2 completed', 'Phase 3 completed']); expect(m[0].text).toContain('Now phase 2'); expect(m[2].text).toContain('Now the middlegame')
  })
  it('a lost bishop changes the plan and is explained', () => {
    const s = walk(['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'Nh5', 'Nf3', 'Nxf4', 'exf4'], 'w', 'london').at(-1)!
    expect(s.journey![0].state).toBe('done')
    const t = walk(['d4', 'd5', 'Bg5', 'h6', 'Bxe7', 'Qxe7'], 'w', 'london').at(-1)!; expect(t.journey![0].why).toBe('The bishop for f4 is gone.')
  })
  it('a short opening goes on to the middlegame, and the rest is marked as skipped', () => {
    const s = stageOf('r1bq1rk1/ppp2ppp/2n2n2/3p4/3P4/3B1N2/PPP2PPP/R1BQ1RK1 w - - 0 9'.replace('R1BQ1RK1', 'R2Q1RK1'), 'w', blueprintOf('london'), [])
    expect(s.stage).toBe('middlegame'); expect(s.journey!.every((p) => p.state === 'done' || p.state === 'skipped')).toBe(true)
  })
})
describe('assess', () => {
  it('asks about the piece that can be won, then about the king, then about the lazy piece', () => {
    const q = question('r1bqkb1r/pppp1ppp/2n2n2/8/3pP3/2N2N2/PPP2PPP/R1BQKB1R w KQkq - 0 5', 'w')!; expect(q.ask).toContain('can they win'); expect(q.options[q.answer]).toBe('Knight on c3')
    const k = question('r1bqk2r/ppp2ppp/2n2n2/3p4/3P4/5N2/PPP2PPP/RNBQ1RK1 w kq - 0 9', 'w')!; expect(k.ask).toContain('king'); expect(k.options[k.answer]).toBe('My king')
  })
  it.each([3, 1009, 20011, 300007])('is true in 125 random positions (start %i)', (first) => {
    let seed = first; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let n = 0; const kinds = new Set<string>()
    while (n < 125) { const c = new Chess()
      for (let i = 0; i < 90 && !c.isGameOver(); i++) { const ms = c.moves(); c.move(ms[Math.floor(rnd() * ms.length)]); if (i % 7 || c.isGameOver()) continue
        n++; const me = c.turn(); const foe = me === 'w' ? 'b' : 'w'; const fen = c.fen(); const q = question(fen, me)
        const r = report(fen, me, { threats: [], stance: 'improve', urgent: false } as unknown as Brief, stageOf(fen, me, undefined, []), c.moves({ verbose: true })[0].lan); expect(r.now.length).toBeGreaterThan(0); expect(r.now.length).toBeLessThan(4); expect(r.aim).toBeTruthy()
        if (!q) continue
        kinds.add(q.ask); expect(new Set(q.options).size).toBe(q.options.length)
        const sq = q.options.map((o) => o.slice(-2) as 'a1')
        if (q.ask.includes('they win')) sq.forEach((s, j) => expect(exchangeGain(fen, s, foe) >= 1).toBe(j === q.answer))
        else if (q.ask.includes('least')) expect(sq[q.answer]).toBe(structure(fen, me).worst!.square)
        else expect(structure(fen, q.answer === 0 ? me : foe).king.castled).toBe(true)
        expect(loose(fen, me).every((p) => c.get(p.square)?.color === me)).toBe(true)
      } }
    expect(kinds.size).toBeGreaterThan(0)
  }, 60000)
})
describe('hero path', () => {
  it('every level of both heroes has enough real positions, and never the same one twice', () => {
    for (const h of ['tal', 'fischer'] as const) { expect(HEROES[h].levels.length).toBe(8)
      for (const id of HEROES[h].levels) { const p = emptyProfile(); const used = new Set<string>(); const a = practice(LEVELS[id], 6, all, p, used); const m = mixed(LEVELS[id], h, all, p, used); expect(a.length, id).toBe(6); expect(m.length, id).toBe(6); expect(used.size, id).toBe(12)
        if (HEROES[h].levels.indexOf(id) > 0) expect(m.filter((x) => x.level === id).length, id).toBe(3) } }
    expect(HEROES.tal.levels.slice(0, 3)).toEqual(HEROES.fischer.levels.slice(0, 3))
  }, 60000)
  it('passes with 5 of 6, and comes back after 1, 3 and about 7 days', () => {
    expect([6, 5, 4, 3].map(verdict)).toEqual(['pass', 'pass', 'near', 'again'])
    let c = schedule(undefined, true, 0); const days = [c.days]; for (let i = 0; i < 2; i++) { c = schedule(c, true, 0); days.push(c.days) } expect(days).toEqual([1, 3, 7])
  })
  it('a look back comes before anything new', () => {
    const p = emptyProfile(); p.role = 'tal'; expect(currentLevel(p)!.id).toBe('free'); p.lessons[levelKey('free')] = { done: true, at: 1 }; expect(currentLevel(p)!.id).toBe('mate1')
    p.cards[cardOf('free')] = schedule(undefined, true, 0); expect(dueLevels(p, 1000)).toEqual([]); expect(nextLesson(p, plan, 1000).to).toBe('learn/openings/london'); expect(nextLesson(p, plan, 2 * 86_400_000).to).toBe('learn/path/review')
    expect(weave(dueLevels(p, 2 * 86_400_000), 4, all, p, new Set()).length).toBe(4)
  })
})
