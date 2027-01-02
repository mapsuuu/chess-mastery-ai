import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { Cancelled, Engine } from '../src/engine/engine.ts'
import { nodeEngine } from './node-engine.ts'

const puzzles = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as { fen: string }[]
const engine = nodeEngine()
afterAll(() => engine.dispose())

describe('Stockfish adapter', () => {
  it('runs 100 analyses in a row, with legal lines every time', async () => {
    for (let i = 0; i < 100; i++) {
      const fen = puzzles[i * 22].fen
      const a = await engine.analyse(fen, { depth: 8, multipv: 2 })
      expect(a.lines.length).toBeGreaterThan(0)
      for (const l of a.lines) { const c = new Chess(fen); for (const s of l.san) c.move(s); expect(l.san.length).toBe(l.uci.length) }
    }
    expect(engine.restarts).toBe(0)
  }, 120000)

  it('gives scores from White\'s side for both colours', async () => {
    for (const turn of ['w', 'b']) { const a = await engine.analyse(`4k3/8/8/8/8/8/8/3QK3 ${turn} - - 0 1`, { depth: 10 }); const s = a.lines[0].score; expect(s.mate ?? s.cp).toBeGreaterThan(0) }
  })

  it('cancels a running search and keeps working', async () => {
    const stop = new AbortController()
    const slow = engine.analyse(puzzles[5].fen, { depth: 30, signal: stop.signal })
    const queued = engine.analyse(puzzles[6].fen, { depth: 30, signal: stop.signal })
    setTimeout(() => stop.abort(), 200)
    await expect(slow).rejects.toBeInstanceOf(Cancelled)
    await expect(queued).rejects.toBeInstanceOf(Cancelled)
    expect((await engine.analyse(puzzles[7].fen, { depth: 8 })).lines[0].san.length).toBeGreaterThan(0)
  })

  it('answers nothing for finished games', async () => {
    expect((await engine.analyse('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).lines).toEqual([])
  })

  it('reports an engine that cannot start, and recovers on the next try', async () => {
    let n = 0
    const e = new Engine(() => {
      let cb: (l: string) => void = () => {}
      const broken = n++ === 0
      if (broken) throw new Error('no worker')
      return { onLine: (f) => { cb = f }, close() {}, send(c) { queueMicrotask(() => { if (c === 'uci') cb('uciok'); if (c === 'isready') cb('readyok'); if (c.startsWith('go')) { cb('info depth 1 multipv 1 score cp 20 pv e2e4'); cb('bestmove e2e4') } }) } }
    })
    await expect(e.analyse(new Chess().fen())).rejects.toThrow('no worker')
    expect((await e.analyse(new Chess().fen())).lines[0].san).toEqual(['e4'])
  })
})

it('stays correct over a long session with many cancelled searches', async () => {
  const x = nodeEngine(); const mate = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  let cancelled = 0
  for (let i = 0; i < 150; i++) {
    const stop = new AbortController()
    const long = x.analyse(start, { depth: 30, signal: stop.signal }).catch(() => { cancelled++ })
    await new Promise((r) => setTimeout(r, i % 7)); stop.abort(); await long
    // The answer after a cancelled search must belong to the new position, never to the old one.
    const a = await x.analyse(mate, { depth: 6 }); expect(a.lines[0].san[0]).toBe('Qxf7#')
  }
  expect(cancelled).toBe(150); x.dispose()
}, 60000)
