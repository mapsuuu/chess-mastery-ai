import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { endOf, nextSteps, pickReply, tell } from '../src/coach/course.ts'
import { allCourses, readLine } from '../src/content/courses.ts'
import { openingById } from '../src/content/openings.ts'
import { fenAfter } from '../src/core/board.ts'
import { emptyProfile } from '../src/training/profile.ts'
import { courseKey, ENDGAMES, recommend } from '../src/training/recommend.ts'
import { finish, newGame, playBoth, switchSides, follow, withMove } from '../src/store/game.ts'
import { outcome } from '../src/training/profile.ts'
import { heardToText, sayable } from '../src/ui/voice.ts'

const S = new Chess().fen(); const qg = openingById('queens-gambit')!
describe('opening courses', () => {
  it('every opening has all three phases, variations, legal moves, a plan and an endgame idea', () => {
    for (const { o, lines } of allCourses()) {
      expect(new Set(lines.map((l) => l.phase)).size, o.id).toBe(3); expect(lines.filter((l) => l.phase === 2).length, o.id).toBeGreaterThanOrEqual(4)
      for (const l of lines) { const c = new Chess(); for (const m of l.moves) expect(c.move(m).san).toBe(m); expect(l.plan.length).toBeGreaterThan(20); for (const k of Object.keys(l.notes)) expect(Number(k)).toBeLessThanOrEqual(l.moves.length) }
      expect(ENDGAMES[o.id], o.id).toBeTruthy()
    }
  })
  it('knows many answers to the Queen\'s Gambit, and one answer of yours to each', () => {
    const f = fenAfter(S, ['d4', 'd5', 'c4']); const xs = nextSteps(qg, f)
    expect(xs.length).toBeGreaterThanOrEqual(8)
    for (const x of xs) expect(nextSteps(qg, fenAfter(f, [x.uci])).length, x.san).toBeGreaterThan(0)
  })
  it('finds the same position by another move order', () => { expect(nextSteps(qg, fenAfter(S, ['c4', 'd5', 'd4'])).length).toBeGreaterThan(5) })
  it('the opponent tries every answer before it repeats one', () => {
    const xs = nextSteps(qg, fenAfter(S, ['d4', 'd5', 'c4'])); const seen: Record<string, number> = {}
    for (let i = 0; i < xs.length; i++) { const p = pickReply(xs, seen); expect(seen[p.san]).toBeUndefined(); seen[p.san] = 1 }
  })
  it('every line can be walked to its end, with a plan there', () => { for (const { o, lines } of allCourses()) for (const l of lines) expect(endOf(o, fenAfter(S, l.moves))?.plan).toBeTruthy() })
  it('explains a move with its arrow, and the opponent\'s move from your side', () => {
    const t = tell(S, 'e2e4', 'w'); expect(t.arrows[0]).toEqual({ from: 'e2', to: 'e4', tone: 'good' }); expect(t.text).toMatch(/centre/)
    const f = fenAfter(S, ['e4', 'e5', 'Nf3']); const b = tell(f, 'b8c6', 'w'); expect(b.arrows[0].tone).toBe('bad'); expect(b.text + b.facts.map((x) => x.text).join()).not.toMatch(/\byour (knight|bishop)/i)
  })
  it('reads a line with notes', () => { expect(readLine('d4 {One.} d5 c4 {Two.}')).toEqual({ moves: ['d4', 'd5', 'c4'], notes: { 1: 'One.', 3: 'Two.' } }) })
})
const PLAN = { w: 'london', e4: 'caro-kann', other: 'kings-indian' }
describe('recommendation', () => {
  it('follows the plan: first the map, then the lines of the same opening', () => {
    const p = emptyProfile(); expect(recommend(p, 'w', PLAN).o.id).toBe('london'); expect(recommend(p, 'b', PLAN).o.id).toBe('caro-kann'); expect(recommend(p, 'w', { ...PLAN, w: 'italian' }).o.id).toBe('italian')
    const l = openingById('london')!; p.lessons['map-london'] = { done: true, at: 5 }; p.lessons[courseKey(l, allCourses().find((c) => c.o.id === 'london')!.lines[0])] = { done: true, at: 6 }
    const a = recommend(p, 'w', PLAN); expect(a.done).toBe(1); expect(a.why).toMatch(/1 of/)
  })
})
describe('voice', () => {
  it('says moves in words', () => {
    expect(sayable('Play Nf3 now')).toBe('Play knight to f3 now'); expect(sayable('Qxc6+ wins')).toBe('queen takes on c6, check wins'); expect(sayable('O-O is safe')).toBe("castle on the king's side is safe")
    expect(sayable('dxc4 and e4')).toBe('pawn takes on c4 and e4'); expect(sayable('the c8-bishop')).toBe('the c8 bishop')
  })
  it('understands spoken moves', () => { expect(heardToText('why is knight to F 3 good')).toBe('why is Nf3 good'); expect(heardToText('what about bishop takes f 7')).toBe('what about Bxf7'); expect(heardToText('should I play e four')).toBe('should I play e4'); expect(heardToText('what is my plan')).toBe('what is my plan') })
})
describe('changing sides', () => {
  const g = newGame({ me: 'w', level: 'casual', style: 'balanced', clock: 0 })
  it('gives you the other colour and counts the game as practice', () => { const s = switchSides(g); expect(s.me).toBe('b'); expect(outcome(finish(s, { result: '1-0', reason: 'x' }, ''))).toBe('practice') })
  it('follows the side to move while you play both', () => { let b = playBoth(g); expect(b.me).toBe('w'); b = follow(withMove(b, 'e2e4')); expect(b.me).toBe('b'); expect(b.both).toBe('w'); expect(playBoth(b).both).toBeNull(); expect(playBoth(b).me).toBe('b') })
})
