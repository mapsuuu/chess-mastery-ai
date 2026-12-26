// Do warnings appear when they should, and only then? Lichess puzzles start with a real blunder, so they give independent examples of dangerous moves.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { assessMove, type Assessment } from '../src/coach/assess.ts'
import { MASTERS } from '../src/content/masters.ts'
import { fenAfter } from '../src/core/board.ts'
import { winChance } from '../src/core/score.ts'
import type { Claim } from '../src/core/types.ts'
import { nodeEngine } from './node-engine.ts'

const puzzles = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as { id: string; fen: string; moves: string; rating: number; themes: string[] }[]
const masters = JSON.parse(readFileSync('public/data/masters.json', 'utf8')) as Record<string, { plies: { san: string; uci: string }[] }>
const engines = Array.from({ length: 5 }, nodeEngine)
afterAll(() => engines.forEach((e) => e.dispose()))
async function spread<T, R>(xs: T[], f: (x: T, e: ReturnType<typeof nodeEngine>) => Promise<R>): Promise<R[]> {
  const out: R[] = []; let i = 0
  await Promise.all(engines.map(async (e) => { while (i < xs.length) { const k = i++; out[k] = await f(xs[k], e) } }))
  return out
}
mkdirSync('test-reports', { recursive: true })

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

describe('warnings', () => {
  it('warns about dangerous moves and leaves safe moves alone', async () => {
    const bad = Array.from({ length: 75 }, (_, i) => puzzles[(i * 29 + 5) % puzzles.length]).map((p) => ({ fen: p.fen, uci: p.moves.split(' ')[0], id: p.id }))
    const calm = MASTERS.flatMap((g) => { const c = new Chess(); return masters[g.id].plies.slice(0, 40).map((p) => { const fen = c.fen(); c.move(p.san); return { fen, uci: p.uci, id: g.id } }) }).filter((_, i) => i % 11 === 3)
    // Dangerous: a separate, deeper search also says the move throws away a lot.
    const judged = await spread([...bad.map((x) => ({ ...x, kind: 'bad' })), ...calm.map((x) => ({ ...x, kind: 'calm' }))], async (x, e) => {
      // Judged without any coach code: only engine scores before and after the move, searched deeper.
      const me = new Chess(x.fen).turn(); const next = fenAfter(x.fen, [x.uci])
      const best = (await e.analyse(x.fen, { depth: 16 })).lines[0].score; const got = (await e.analyse(next, { depth: 16 })).lines[0]?.score
      const loss = got ? Math.max(0, winChance(best, me) - winChance(got, me)) : 0
      const live = await assessMove(e, x.fen, x.uci, { depth: 13 })
      await verify(live.claims, e, x.id)
      return { ...x, truth: loss, live }
    })
    // The judge can be wrong too. Where judge and coach disagree, a fresh engine decides at depth 20, whichever way it goes.
    const split = judged.filter((x) => (x.live.severity === 'danger') !== (x.truth >= 15) && (x.truth >= 15 || x.truth < 5))
    const settled: string[] = []
    for (const x of split) {
      const e = nodeEngine(); const me = new Chess(x.fen).turn()
      const best = (await e.analyse(x.fen, { depth: 20 })).lines[0].score; const got = (await e.analyse(fenAfter(x.fen, [x.uci]), { depth: 20 })).lines[0]?.score; e.dispose()
      const now = got ? Math.max(0, winChance(best, me) - winChance(got, me)) : 0
      settled.push(`- ${x.id} ${x.live.san}: first judge ${x.truth.toFixed(1)}, depth 20 ${now.toFixed(1)}`); x.truth = now
    }
    const danger = judged.filter((x) => x.truth >= 15); const safe = judged.filter((x) => x.truth < 5)
    const warned = (x: { live: Assessment }) => x.live.severity === 'danger'
    const caught = danger.filter(warned).length; const alarms = safe.filter(warned)
    const twoSafer = danger.filter(warned).filter((x) => x.live.safer.length >= 1).length
    const report = `# Warning test\n\nDangerous moves (deeper search says 15+ of 100 winning chances lost): ${danger.length}\nWarned: ${caught} (${Math.round(caught / danger.length * 100)}%)\nSafe moves (less than 5 lost): ${safe.length}\nFalse alarms: ${alarms.length}\nWarnings that offered at least one safer move: ${twoSafer}\n\nMissed:\n${danger.filter((x) => !warned(x)).map((x) => `- ${x.id} ${x.live.san} deep loss ${x.truth.toFixed(0)}, live loss ${x.live.loss.toFixed(0)}`).join('\n')}\n\nFalse alarms:\n${alarms.map((x) => `- ${x.id} ${x.live.san}`).join('\n')}\n\nHeadlines:\n${danger.filter(warned).map((x) => `- ${x.live.san}: ${x.live.headline}`).join('\n')}\n`
    writeFileSync('test-reports/warnings.md', `${report}\n\nDisagreements decided by a fresh depth 20 search: ${settled.length}\n${settled.join('\n')}\n`)
    expect(danger.length).toBeGreaterThanOrEqual(30); expect(safe.length).toBeGreaterThanOrEqual(20)
    expect(caught / danger.length).toBeGreaterThanOrEqual(0.93)
    expect(alarms.length / safe.length).toBeLessThanOrEqual(0.03)
  }, 240000)
})
