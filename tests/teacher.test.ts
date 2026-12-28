import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { briefing } from '../src/coach/brief.ts'
import { decide, endgameKind, jobOf, stageOf } from '../src/coach/teacher.ts'
import { ATTACKS } from '../src/content/attacks.ts'
import { blueprintOf, MAP_IDS, mapState } from '../src/content/blueprints.ts'
import { OPENINGS, openingById } from '../src/content/openings.ts'
import { toUci } from '../src/core/board.ts'
import { structure } from '../src/core/structure.ts'
import { emptyProfile } from '../src/training/profile.ts'
import { nextLesson, planOpening, mapKey } from '../src/training/recommend.ts'
import { nodeEngine } from './node-engine.ts'

const playing = (sans: string[]) => { const c = new Chess(); for (const s of sans) c.move(s); return { fen: c.fen(), h: c.history({ verbose: true }).map((m) => ({ san: m.san, to: m.to as string, piece: m.piece as string, color: m.color as string })) } }
const plan = { w: 'london', e4: 'caro-kann', other: 'kings-indian' }

describe('piece maps', () => {
  it('every opening has a map: three phases, own pieces only, a middlegame aim', () => {
    expect(MAP_IDS.sort()).toEqual(OPENINGS.map((o) => o.id).sort())
    for (const id of MAP_IDS) { const b = blueprintOf(id)!; expect(b.phases.length).toBe(3); expect(b.middle.steps.length).toBe(3); expect(b.middle.press.length).toBeGreaterThan(0)
      for (const s of b.phases.flatMap((p) => p.steps)) { expect(s.why.split(' ').length, s.why).toBeLessThan(16); expect(new Chess(s.fen, { skipValidation: true }).board().flat().every((p) => !p || p.color === b.side)).toBe(true) } }
  })
  it('follows a real game, in any order', () => {
    const g = playing(['d4', 'd5', 'Bf4', 'Nf6']); const m = mapState(blueprintOf('london')!, g.fen, g.h)
    expect(m.phase).toBe(1); expect(m.steps.map((s) => s.done)).toEqual([true, false, true]); expect(m.next[0].san).toBe('Nf3')
  })
  it('skips a piece that is gone', () => { const g = playing(['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'e6', 'Nbd2', 'Bd6', 'Bxd6', 'cxd6']); const m = mapState(blueprintOf('london')!, g.fen, g.h); expect(m.phase).toBe(2) })
})
describe('stages', () => {
  it('opening, then middlegame, then endgame', () => {
    const g = playing(['d4', 'd5']); expect(stageOf(g.fen, 'w', blueprintOf('london'), g.h).stage).toBe('opening')
    expect(stageOf('r1bq1rk1/pp1nbppp/2p1pn2/3p4/3P1B2/2PBPN2/PP1N1PPP/R2Q1RK1 w - - 0 15', 'w', blueprintOf('london'), []).aim).toBe('Attack the black king.')
    const e = stageOf('8/5k2/8/3P4/8/4K3/8/8 w - - 0 60', 'w', undefined, []); expect(e.stage).toBe('endgame'); expect(e.name).toBe('Pawn endgame'); expect(e.aim).toContain('d5')
  })
  it('names endings', () => {
    const n = (f: string) => endgameKind(f, 'w').name
    expect(n('4k3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe('Queen against a lone king'); expect(n('4k3/7r/8/8/8/8/P7/R3K3 w - - 0 1')).toBe('Rook endgame')
    expect(n('2b1k3/p7/8/8/8/8/P7/2B1K3 w - - 0 1')).toBe('Bishop endgame, opposite colours'); expect(n('4kb2/p7/8/8/8/8/P7/2B1K3 w - - 0 1')).toBe('Bishop endgame, same colour'); expect(n('4kn2/p7/8/8/8/8/P7/2B1K3 w - - 0 1')).toBe('Bishop and knight endgame')
  })
  it('never says anything false in 400 random positions', () => {
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let n = 0
    for (let g = 0; n < 400; g++) { const c = new Chess()
      for (let i = 0; i < 150 && !c.isGameOver(); i++) { const ms = c.moves({ verbose: true }); const m = ms[Math.floor(rnd() * ms.length)]; c.move(m)
        if (i % 9 || c.isGameOver()) continue
        n++; const me = c.turn(); const foe = me === 'w' ? 'b' : 'w'; const s = stageOf(c.fen(), me, blueprintOf(me === 'w' ? 'london' : 'kings-indian'), c.history({ verbose: true }))
        const at = s.aim.match(/(weak pawn|their pawn|your pawn) on ([a-h][1-8])/)
        if (at) { const p = c.get(at[2] as 'a1'); expect(p?.type).toBe('p'); expect(p!.color).toBe(at[1] === 'your pawn' ? me : foe); if (at[1] === 'weak pawn') { const f = structure(c.fen(), foe); expect([...f.isolated, ...f.backward]).toContain(at[2]) } else expect(structure(c.fen(), p!.color).passed).toContain(at[2]) }
        if (s.aim.includes('still in the middle')) expect('de').toContain(structure(c.fen(), foe).king.square[0])
        for (const a of s.draw.arrows) expect(c.get(a.from)).toBeTruthy()
        const mv = c.moves({ verbose: true })[0]; const j = jobOf(c.fen(), toUci(mv)); if (j.includes('take something')) expect(mv.captured).toBeTruthy()
      } }
  })
})
describe('one answer for every button', () => {
  it('uses the book, then the map while it is safe, then the engine', async () => {
    const e = nodeEngine(); const o = openingById('london')!; const b = blueprintOf('london')!
    const ask = async (sans: string[]) => { const g = playing(sans); return decide(e, g.fen, 'w', o, b, g.h, await briefing(e, g.fen, 'w', { depth: 11 })) }
    expect((await ask(['d4', 'd5']))!.from).toBe('book')
    const odd = (await ask(['d4', 'a6', 'Nf3', 'h6']))!; expect(['map', 'engine', 'book']).toContain(odd.from); expect(odd.san).toBeTruthy()
    const free = (await ask(['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'Qd6']))!; expect(free.from).toBe('engine'); expect(free.san).toBe('Bxd6')
  }, 60000)
})
describe('my plan', () => {
  it('chooses by side and by White\'s first move', () => { expect(planOpening(plan, 'w')!.id).toBe('london'); expect(planOpening(plan, 'b')).toBeUndefined(); expect(planOpening(plan, 'b', 'e4')!.id).toBe('caro-kann'); expect(planOpening(plan, 'b', 'c4')!.id).toBe('kings-indian') })
  it('gives one next lesson, and moves on', () => { const p = emptyProfile(); expect(nextLesson(p, plan).to).toBe('learn/openings/london'); p.lessons[mapKey(openingById('london')!)] = { done: true, at: 1 }; expect(nextLesson(p, plan).to).toContain('attacks') })
  it('attacks: every mate is a mate', () => { for (const a of ATTACKS) { const c = new Chess(a.fen); for (const s of a.san) c.move(s); expect(c.isCheckmate(), a.id).toBe(a.san.at(-1)!.endsWith('#')); for (const r of a.roles) expect(new Chess(a.fen).get(r.at)?.color).toBe(new Chess(a.fen).turn()) } })
})
