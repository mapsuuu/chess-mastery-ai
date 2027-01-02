import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, expect, it } from 'vitest'
import { fenAfter, fileOf, parseUci, rankOf } from '../src/core/board.ts'
import { cpFor } from '../src/core/score.ts'
import { LEVELS, pick, type Level, type Style } from '../src/opponent/opponent.ts'
import { structure } from '../src/core/structure.ts'
import { nodeEngine } from './node-engine.ts'

const masters = JSON.parse(readFileSync('public/data/masters.json', 'utf8')) as Record<string, { plies: { san: string }[] }>
const fens = Object.values(masters).flatMap((g) => { const c = new Chess(); return g.plies.slice(0, 40).map((p) => { c.move(p.san); return c.fen() }) }).filter((_, i) => i % 13 === 6).slice(0, 48)
const engines = Array.from({ length: 4 }, nodeEngine)
afterAll(() => engines.forEach((e) => e.dispose()))
mkdirSync('test-reports', { recursive: true })
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647

it('hard is stronger than challenging, and challenging is stronger than casual', async () => {
  const levels: Level[] = ['casual', 'challenging', 'hard']
  const loss: Record<string, number[]> = { casual: [], challenging: [], hard: [] }
  const missed: string[] = []
  let i = 0
  await Promise.all(engines.map(async (e) => { while (i < fens.length) {
    const fen = fens[i++]; const me = new Chess(fen).turn()
    const best = cpFor((await e.analyse(fen, { depth: 15 })).lines[0].score, me)
    for (const lv of levels) {
      const L = LEVELS[lv]
      const uci = pick(fen, (await e.analyse(fen, { depth: L.depth, multipv: L.multipv, movetime: L.movetime })).lines, lv, 'balanced', rnd)
      const after = await e.analyse(fenAfter(fen, [uci]), { depth: 15 })
      const l = after.lines[0] ? Math.max(0, Math.min(800, best) - Math.min(800, cpFor(after.lines[0].score, me))) : 0
      loss[lv].push(Math.min(600, l)); if (lv === 'hard' && l > 120) missed.push(fen)
    } } }))
  const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length
  writeFileSync('test-reports/opponent.md', `# Opponent strength\n\nAverage loss per move in ${fens.length} positions, measured by a deeper search (100 = one pawn).\n\n${levels.map((l) => `- ${l}: ${avg(loss[l]).toFixed(0)}`).join('\n')}\n`)
  expect(avg(loss.hard)).toBeLessThan(avg(loss.challenging) * 0.8)
  expect(avg(loss.challenging)).toBeLessThan(avg(loss.casual) * 0.8)
}, 240000)

it('styles really change the choice of moves', async () => {
  const near: Record<string, number[]> = {}; const shield: Record<string, number[]> = {}; let differs = 0
  for (const fen of fens.slice(0, 40)) {
    const a = await engines[0].analyse(fen, { depth: 8, multipv: 10 })
    const got: Record<string, string> = {}
    for (const st of ['balanced', 'attacker', 'defender', 'positional', 'sacrificer'] as Style[]) {
      got[st] = pick(fen, a.lines, 'casual', st, () => 0.5)
      const { to } = parseUci(got[st]); const c = new Chess(fen); const me = c.turn(); const k = structure(fen, me === 'w' ? 'b' : 'w').king.square
      ;(near[st] ??= []).push(Math.max(Math.abs(fileOf(to) - fileOf(k)), Math.abs(rankOf(to) - rankOf(k))))
      ;(shield[st] ??= []).push(structure(fenAfter(fen, [got[st]]), me).king.shield)
    }
    if (new Set(Object.values(got)).size > 1) differs++
  }
  const avg = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length
  expect(differs).toBeGreaterThan(15)
  expect(avg(near.attacker)).toBeLessThan(avg(near.balanced))
  expect(avg(shield.defender)).toBeGreaterThanOrEqual(avg(shield.attacker))
}, 60000)

it('a casual slip never allows a forced checkmate', () => {
  const fen = new Chess().fen()
  const L = (uci: string, score: object) => ({ uci: [uci], san: ['x'], depth: 6, score })
  for (let i = 0; i < 200; i++) expect(pick(fen, [L('e2e4', { cp: 30 }), L('f2f3', { mate: -2 }), L('g2g4', { cp: -100 })], 'casual', 'balanced', rnd)).not.toBe('f2f3')
})
