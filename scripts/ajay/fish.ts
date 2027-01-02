// A small, fast way to talk to many Stockfish processes at once. Only used for training, never in the app.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { Chess } from 'chess.js'

/** The colour we train. Run any script with SIDE=b in front for Ajay Black. Every score in these scripts is from our side. */
export const US = process.env.SIDE === 'b' ? 'b' : 'w'
export const THEM = US === 'w' ? 'b' : 'w'
/** The board before the opponent's first choice: after 1.e4 when we are White, the start position when we are Black. */
export const opening = () => { const c = new Chess(); if (US === 'w') c.move('e4'); return c }
/** The lowest score we accept by choice. Black starts a little behind, so its floor is lower. */
export const FLOOR = US === 'w' ? -10 : -65
/** White's first move in practice games: mostly the two big ones, sometimes anything. */
export const firstMove = () => { const x = Math.random(); return x < 0.48 ? 'e4' : x < 0.82 ? 'd4' : x < 0.88 ? 'c4' : x < 0.94 ? 'Nf3' : ['b3', 'f4', 'g3', 'Nc3', 'e3', 'd3', 'b4', 'c3', 'g4', 'a3', 'h4'][Math.floor(Math.random() * 11)] }

export interface L { uci: string; cp: number; pv: string[] }
export class Fish {
  #p; #rest = ''; #on: (l: string) => void = () => {}
  constructor() {
    this.#p = spawn(process.execPath, [createRequire(import.meta.url)('stockfish').findEngine('lite-single')], { stdio: ['pipe', 'pipe', 'ignore'] })
    this.#p.stdout!.on('data', (d: Buffer) => { const a = (this.#rest + d).split('\n'); this.#rest = a.pop()!; for (const l of a) this.#on(l.trim()) })
  }
  #ask(cmds: string[], end: string, each: (l: string) => void = () => {}) {
    return new Promise<string>((ok) => { this.#on = (l) => { each(l); if (l.startsWith(end)) ok(l) }; this.#p.stdin!.write(cmds.join('\n') + '\n') })
  }
  async start() { await this.#ask(['uci'], 'uciok'); await this.#ask(['setoption name Hash value 16', 'isready'], 'readyok') }
  /** Scores are from our side, in hundredths of a pawn; mates are near 100000. */
  async go(fen: string, limit: string, o: { multipv?: number; elo?: number } = {}): Promise<{ best: string; lines: L[] }> {
    const m = new Map<number, L>(); const flip = fen.split(' ')[1] === US ? 1 : -1
    const end = await this.#ask([`setoption name UCI_LimitStrength value ${!!o.elo}`, ...(o.elo ? [`setoption name UCI_Elo value ${o.elo}`] : []), `setoption name MultiPV value ${o.multipv ?? 1}`, `position fen ${fen}`, `go ${limit}`], 'bestmove', (l) => {
      const s = / score (cp|mate) (-?\d+)/.exec(l)
      if (!s || !l.includes(' pv ') || / (lower|upper)bound /.test(l)) return
      const v = Number(s[2]); const pv = l.split(' pv ')[1].trim().split(' ')
      m.set(Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1), { uci: pv[0], pv, cp: flip * (s[1] === 'cp' ? v : (v > 0 ? 1 : -1) * (100000 - Math.abs(v) * 100)) })
    })
    return { best: end.split(' ')[1], lines: [...m.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]) }
  }
  stop() { this.#p.kill() }
}

export const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
export const win = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1)
export const mv = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
export const ELOS = [200, 600, 1000, 1500, 2000, 2500, 3000]

/** The opponent. 1500 and up is Stockfish's own strength setting. Below that it is our imitation: random moves mixed with short-sighted ones. */
export async function foe(f: Fish, c: Chess, elo: number, nodes = 15000): Promise<string> {
  if (elo >= 1500) return (await f.go(c.fen(), `nodes ${nodes}`, { elo })).best
  const [wild, t] = elo === 200 ? [0.35, 260] : elo === 600 ? [0.12, 150] : [0.04, 80]
  const all = c.moves({ verbose: true })
  if (Math.random() < wild) { const x = all[Math.floor(Math.random() * all.length)]; return x.from + x.to + (x.promotion ?? '') }
  const { lines } = await f.go(c.fen(), `depth ${elo === 1000 ? 5 : 3}`, { multipv: 30 })
  const s = c.turn() === US ? 1 : -1; const top = lines[0].cp * s
  const w = lines.map((l) => Math.exp(-Math.min(3000, top - l.cp * s) / t)); let r = Math.random() * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return lines[i].uci }
  return lines[0].uci
}
export async function pool<T>(items: T[], n: number, job: (f: Fish, x: T, i: number) => Promise<void>, until = Infinity) {
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => { const f = new Fish(); await f.start(); while (i < items.length && Date.now() < until) { const k = i++; await job(f, items[k], k) } f.stop() }))
}

/** Moves that are fixed on purpose, so the opening is easy to remember. */
export const ANCHORS: Record<string, string> = {}
const fix = (line: string, san: string) => { const c = new Chess(); for (const m of line.split(' ')) c.move(m); ANCHORS[key(c.fen())] = c.move(san).lan }
if (US === 'w') whiteHeart(); else blackHeart()
function whiteHeart() {
/** The heart of the Ajay Gambit, fixed on purpose so it is easy to remember: e4, then d4. If a pawn takes on d4, do not take back: play Nf3. */
{ const c = new Chess(); c.move('e4'); for (const m of c.moves()) if (!['d5', 'Nf6', 'f5', 'b5'].includes(m)) fix(`e4 ${m}`, 'd4') }
fix('e4 d5', 'exd5'); fix('e4 Nf6', 'e5'); fix('e4 f5', 'exf5'); fix('e4 b5', 'Bxb5')
fix('e4 e5 d4 exd4', 'Nf3'); fix('e4 e5 d4 exd4 Nf3 Nf6', 'e5'); fix('e4 c5 d4 cxd4', 'Nf3'); fix('e4 d5 exd5 Qxd5', 'd4'); fix('e4 d5 exd5 Nf6', 'd4'); fix('e4 Nf6 e5 Nd5', 'd4'); fix('e4 Nf6 e5 Ng8', 'd4')
}
/** The heart of Ajay Black: put one pawn in the centre, then offer the other. Against e4: e5, later d5. Against d4: d5, later e5. */
function blackHeart() {
  const line = (t: string) => { const a = t.split(' '); for (let i = 1; i < a.length; i += 2) fix(a.slice(0, i).join(' '), a[i]) }
  line('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5'); line('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5'); line('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6'); line('e4 e5 Nf3 Nc6 Nc3 Nf6'); line('e4 e5 Bc4 Nf6'); line('e4 e5 Nc3 Nf6'); line('e4 e5 d4 exd4')
  line('d4 d5 c4 c6 Nc3 e5'); line('d4 d5 c4 c6 Nf3 Nf6'); line('d4 d5 c4 c6 cxd5 cxd5'); line('c4 e5'); line('Nf3 d5')
}
