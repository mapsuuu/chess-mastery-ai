// Talks to Stockfish in its own language (UCI). One search runs at a time; the rest wait in a queue.
import { Chess } from 'chess.js'
import { uciToSan } from '../core/board.ts'
import type { Analysis, Line, Score } from '../core/types.ts'

/** The only thing the adapter needs from the outside: a way to send and receive text. */
export interface Transport { send(cmd: string): void; onLine(cb: (line: string) => void): void; close(): void }

export interface SearchOptions { depth?: number; multipv?: number; movetime?: number; signal?: AbortSignal; onUpdate?: (a: Analysis) => void; urgent?: boolean }
interface Job { fen: string; opt: SearchOptions; resolve: (a: Analysis) => void; reject: (e: Error) => void; lines: Map<number, Line>; stopping?: boolean; timer?: ReturnType<typeof setTimeout> }

export class Cancelled extends Error { constructor() { super('Analysis cancelled'); this.name = 'Cancelled' } }

export class Engine {
  #make: () => Transport
  #io: Transport | null = null
  #ready: Promise<void> | null = null
  #queue: Job[] = []
  #job: Job | null = null
  #cache = new Map<string, Analysis>()
  restarts = 0

  constructor(make: () => Transport) { this.#make = make }

  #boot(): Promise<void> {
    this.#ready ??= new Promise((resolve, reject) => {
      const io = this.#make()
      this.#io = io
      const t = setTimeout(() => { this.#reset(); reject(new Error('The chess engine did not start.')) }, 20000)
      io.onLine((l) => {
        if (this.#io !== io) return
        if (l === 'uciok') { io.send('setoption name Hash value 32'); io.send('isready') }
        else if (l === 'readyok') { clearTimeout(t); resolve() }
        else this.#line(l)
      })
      io.send('uci')
    })
    return this.#ready
  }

  #reset() { this.#io?.close(); this.#io = null; this.#ready = null; this.restarts++ }

  /** Analyse a position. Scores come back from White's point of view. */
  analyse(fen: string, opt: SearchOptions = {}): Promise<Analysis> {
    if (new Chess(fen).isGameOver()) return Promise.resolve({ fen, depth: 0, lines: [] })
    const key = `${fen}|${opt.depth ?? 0}|${opt.movetime ?? 0}|${opt.multipv ?? 1}`
    const hit = this.#cache.get(key)
    if (hit) return Promise.resolve(hit)
    if (opt.signal?.aborted) return Promise.reject(new Cancelled())
    return new Promise<Analysis>((resolve, reject) => {
      const job: Job = { fen, opt, reject, lines: new Map(), resolve: (a) => {
        if (this.#cache.size > 400) this.#cache.delete(this.#cache.keys().next().value!)
        this.#cache.set(key, a)
        resolve(a)
      } }
      opt.signal?.addEventListener('abort', () => {
        const i = this.#queue.indexOf(job)
        if (i >= 0) { this.#queue.splice(i, 1); reject(new Cancelled()) }
        else if (this.#job === job && !job.stopping) { job.stopping = true; this.#io?.send('stop'); reject(new Cancelled()) }
      }, { once: true })
      if (opt.urgent) this.#queue.unshift(job); else this.#queue.push(job)
      void this.#next()
    })
  }

  async #next() {
    if (this.#job || !this.#queue.length) return
    const job = (this.#job = this.#queue.shift()!)
    try { await this.#boot() } catch (e) { this.#ready = null; this.#job = null; job.reject(e as Error); void this.#next(); return }
    if (job.stopping) { this.#job = null; void this.#next(); return }
    const { depth, movetime, multipv = 1 } = job.opt
    this.#io!.send(`setoption name MultiPV value ${multipv}`)
    this.#io!.send(`position fen ${job.fen}`)
    this.#io!.send(movetime ? `go movetime ${movetime}${depth ? ` depth ${depth}` : ''}` : `go depth ${depth ?? 12}`)
    // Watchdog: a stuck engine is restarted instead of freezing the app.
    job.timer = setTimeout(() => {
      if (this.#job !== job) return
      this.#reset(); this.#job = null
      job.reject(new Error('The chess engine stopped responding and was restarted.'))
      void this.#next()
    }, 45000)
  }

  #line(l: string) {
    const job = this.#job
    if (!job) return
    if (l.startsWith('bestmove')) {
      clearTimeout(job.timer)
      this.#job = null
      if (!job.stopping) {
        const a = snapshot(job)
        if (a.lines.length) job.resolve(a); else job.reject(new Error('The chess engine returned no moves.'))
      }
      void this.#next()
      return
    }
    if (job.stopping || !l.startsWith('info ') || !l.includes(' pv ') || / (lower|upper)bound /.test(l)) return
    const n = Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1)
    const s = / score (cp|mate) (-?\d+)/.exec(l)
    if (!s) return
    const flip = job.fen.split(' ')[1] === 'w' ? 1 : -1
    const v = Number(s[2]) * flip
    const score: Score = s[1] === 'cp' ? { cp: v } : { mate: v }
    const uci = l.split(' pv ')[1].trim().split(' ')
    job.lines.set(n, { score, depth: Number(/ depth (\d+)/.exec(l)?.[1] ?? 0), uci, san: [] })
    if (job.opt.onUpdate && n === (job.opt.multipv ?? 1)) job.opt.onUpdate(snapshot(job))
  }

  dispose() { this.#io?.close(); this.#io = null; this.#ready = null }
}

function snapshot(job: Job): Analysis {
  const lines = [...job.lines.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => {
    const san = uciToSan(job.fen, l.uci)
    return { ...l, san, uci: l.uci.slice(0, san.length) }
  }).filter((l) => l.san.length)
  return { fen: job.fen, depth: lines[0]?.depth ?? 0, lines }
}
