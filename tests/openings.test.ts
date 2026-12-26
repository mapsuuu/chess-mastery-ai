import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, expect, it } from 'vitest'
import { NOTES, ratingOf, soundness } from '../src/content/opening-notes.ts'
import { OPENINGS, openingById } from '../src/content/openings.ts'
import { lessonById } from '../src/content/lessons.ts'
import { MASTERS } from '../src/content/masters.ts'
import { checkOpening } from '../src/training/opening-check.ts'
import { emptyProfile } from '../src/training/profile.ts'
import { needOf, THEMES } from '../src/training/puzzles.ts'
import { closest, countGame, ROLES, styleOf } from '../src/training/style.ts'
import { nodeEngine } from './node-engine.ts'

const e = nodeEngine(); afterAll(() => e.dispose())

it('every opening has good sides, weak sides and a mark from 1 to 10', () => {
  for (const o of OPENINGS) { const n = NOTES[o.id]; expect(n?.good.length >= 2 && n.bad.length >= 2, o.id).toBe(true); const r = ratingOf(o.id)!; expect(r.total).toBeGreaterThan(1); expect(r.total).toBeLessThan(10) }
  expect(ratingOf('ruy-lopez')!.sound).toBeGreaterThan(ratingOf('kings-gambit')!.sound)
})
it('finds the weak move of a home-made opening, and does not reward the opponent\'s mistakes', async () => {
  const bad = await checkOpening(e, ['f3', 'e5', 'g4', 'd5', 'e4'], 'w', { depth: 12 })
  expect(bad.moves.toSorted((a, b) => b.loss - a.loss)[0].san).toBe('g4'); expect(soundness(bad.lost)).toBeLessThan(4)
  const good = await checkOpening(e, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], 'w', { depth: 12 }); expect(soundness(good.lost)).toBeGreaterThan(7.5)
  // Black blunders with g5; White's own weak move h3 must still count.
  const gift = await checkOpening(e, ['e4', 'g5', 'd4', 'f6', 'h3'], 'w', { depth: 12 }); expect(gift.moves.at(-1)!.loss).toBeGreaterThan(5)
  const mated = await checkOpening(e, ['f3', 'e5', 'g4', 'Qh4#'], 'b', { depth: 12 }); expect(mated.win).toBe(100); expect(mated.next).toBeNull()
}, 60000)
it('roles point at content that exists', () => {
  for (const r of Object.values(ROLES)) { r.openings.forEach((x) => expect(openingById(x), x).toBeTruthy()); r.lessons.forEach((x) => expect(lessonById(x), x).toBeTruthy()); r.themes.forEach((x) => expect(THEMES[x], x).toBeTruthy()); expect(MASTERS.some((m) => m.player === r.name), r.name).toBe(true) }
  expect(needOf({ ...emptyProfile(), role: 'tal' }, 'sacrifice')).toBeGreaterThan(needOf(emptyProfile(), 'sacrifice'))
})
it('counts style from real games: Tal takes more risks than Capablanca', () => {
  const data = JSON.parse(readFileSync('public/data/masters.json', 'utf8'))
  const of = (n: string) => styleOf(MASTERS.filter((m) => m.player === n).map((m) => ({ san: data[m.id].plies.map((p: { san: string }) => p.san), me: m.hero })))
  const tal = of('Mikhail Tal'); const capa = of('José Raúl Capablanca'); console.log({ tal, capa, fischer: of('Bobby Fischer'), kasparov: of('Garry Kasparov') })
  expect(tal.risk).toBeGreaterThan(capa.risk); expect(closest(tal, { tal, capablanca: capa })).toBe('tal')
  const c = new Chess(); for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']) c.move(s)
  expect(countGame(c.history(), 'w').castled).toBe(true); expect(countGame(c.history(), 'b').castled).toBe(false)
})
