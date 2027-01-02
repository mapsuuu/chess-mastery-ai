// Finds strong traps in Ajay AI's games: White is fine even when Black finds the best move, but many test opponents lose at once.
// Run: node scripts/ajay/traps.ts <games.json,games.json,...> <traps.json> [minutes for the first look] [book.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { exchangeGain } from '../../src/core/board.ts'
import { phase } from '../../src/core/structure.ts'
import { type Fish, FLOOR, foe, key, mv, opening, pool, THEM, US, win } from './fish.ts'

const [inp, out, mins = '2.5', bookFile] = process.argv.slice(2)
interface Spot { line: string[]; before: string; bait: string; fen: string }
const spots: Spot[] = []; const seen = new Set<string>()
for (const f of inp.split(',')) for (const g of JSON.parse(readFileSync(f, 'utf8')).games as { pgn: string }[]) {
  const c = new Chess(); const line: string[] = []
  for (const san of g.pgn.split(' ')) {
    const m = c.move(san); line.push(m.san)
    if (m.color !== US || line.length < 11 || line.length > 130) continue
    const k = key(m.after); if (seen.has(k)) continue; seen.add(k)
    spots.push({ line: [...line], before: m.before, bait: m.lan, fen: m.after })
  }
}
// Every position of the opening book, reached by White's book move.
if (bookFile) {
  const { book } = JSON.parse(readFileSync(bookFile, 'utf8')) as { book: Record<string, [string]> }
  const walk = (fen: string, line: string[]) => { const x = book[key(fen)]; if (!x) return; const c = new Chess(fen); const m = c.move(mv(x[0])); const k = key(m.after); if (seen.has(k) && line.length > 2) return; seen.add(k); const l = [...line, m.san]; if (l.length > 3) spots.push({ line: l, before: m.before, bait: m.lan, fen: m.after }); for (const b of c.moves({ verbose: true })) walk(b.after, [...l, b.san]) }
  const s = opening(); for (const b of s.moves({ verbose: true })) walk(b.after, [...s.history(), b.san])
}
spots.sort(() => Math.random() - 0.5)
const FOES = [600, 1000, 1500, 2000]
const t0 = Date.now(); const clock = () => `${Math.round((Date.now() - t0) / 1000)} s`
// 1. Quick look: White is fine, and Black has only a few good moves.
const hard: Spot[] = []; let looked = 0
await pool(spots, 10, async (f, s) => {
  const c = new Chess(s.fen); if (c.isGameOver() || c.isCheck() || c.moves().length < 15) return
  looked++
  const { lines } = await f.go(s.fen, 'nodes 22000', { multipv: 6 }); const best = lines[0].cp
  if (best < FLOOR - 5 || best > 260 || lines.length < 6) return
  if (lines.filter((l) => win(l.cp) - win(best) < 12).length <= 3) hard.push(s)
}, Date.now() + Number(mins) * 60000)
console.log('positions', spots.length, 'looked at', looked, 'hard for Black', hard.length, clock())

// 2. Put opponents there and count how many go wrong, whatever losing move they choose.
const losing = (cp: number, best: number) => cp >= 150 && win(cp) - win(best) >= 15
const cost = async (f: Fish, fen: string, limit: string) => { const { lines } = await f.go(fen, limit, { multipv: 60 }); return { lines, best: lines[0].cp, by: new Map(lines.map((l) => [l.uci, l.cp])) } }
const cands: (Spot & { rate: number })[] = []
await pool(hard, 10, async (f, s) => {
  const { best, by } = await cost(f, s.fen, 'nodes 60000'); let bad = 0
  for (let i = 0; i < 12; i++) if (losing(by.get(await foe(f, new Chess(s.fen), FOES[i % 4], 4000)) ?? 0, best)) bad++
  if (bad >= 5) cands.push({ ...s, rate: bad })
}, Date.now() + 420000)
cands.sort((x, y) => y.rate - x.rate); console.log('opponents often go wrong', cands.length, clock())

// 3. Long look at every one that is left, with 40 new opponents.
const found: any[] = []
await pool(cands, 10, async (f, s) => {
  const { lines, best, by } = await cost(f, s.fen, 'nodes 900000'); if (best < FLOOR || best > 280) return
  const tally: Record<string, number> = {}; let fell = 0
  for (const e of FOES) for (let i = 0; i < 10; i++) { const u = await foe(f, new Chess(s.fen), e, 4000); if (losing(by.get(u) ?? 0, best)) { fell++; tally[u] = (tally[u] ?? 0) + 1 } }
  if (fell < 14) return
  for (const [slip, times] of Object.entries(tally).sort((x, y) => y[1] - x[1]).slice(0, 3)) {
    if (times < 3) break
    const c = new Chess(s.fen); c.move(mv(slip)); const sol: string[] = []; let gift = false; let first = 0; let mate = 0
    while (sol.length < 11 && !c.isGameOver()) {
      const { lines: [a, b] } = await f.go(c.fen(), `nodes ${sol.length ? 150000 : 500000}`, { multipv: 2 }); const mating = a.cp > 90000
      if (!sol.length) { first = a.cp; if (!losing(a.cp, best)) break; if (mating) mate = Math.ceil((100000 - a.cp) / 100) }
      if (b && !(mating ? b.cp < 1000 : sol.length ? win(a.cp) - win(b.cp) >= 12 && b.cp < 500 : win(a.cp) - win(b.cp) >= 7 && a.cp - b.cp >= 110)) break
      const m = c.move(mv(a.uci)); sol.push(a.uci)
      if (!gift && exchangeGain(c.fen(), m.to, THEM) - (m.captured ? { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[m.captured] : 0) >= 2) gift = true
      if (c.isGameOver()) break
      const u = (await f.go(c.fen(), 'nodes 80000')).best; c.move(mv(u)); sol.push(u)
    }
    if (!sol.length) continue
    if (sol.length % 2 === 0) sol.pop()
    const moves = (sol.length + 1) / 2
    const end = new Chess(s.fen); end.move(mv(slip)); for (const u of sol) end.move(mv(u)); if (!end.isCheckmate()) mate = 0
    found.push({ line: s.line, before: s.before, bait: s.bait, fen: s.fen, slip, solution: sol, was: best, now: first, avoid: lines[0].uci, fell, times, tried: 40, legal: lines.length, safe: lines.filter((l) => !losing(l.cp, best)).length, gift, mate: mate === moves ? mate : 0, stage: phase(s.fen), moves })
    break
  }
}, Date.now() + 420000)
for (const x of found) x.score = x.fell / 4 + (1 - x.safe / x.legal) * 5 + Math.min(4, x.moves) * 1.2 + (x.gift ? 2.5 : 0) + (x.mate ? 2.5 : 0)
found.sort((x, y) => y.score - x.score)
writeFileSync(out, JSON.stringify(found))
const n = (t: (x: any) => boolean) => found.filter(t).length
console.log('strong', found.length, 'two moves or more', n((x) => x.moves > 1), 'sacrifice', n((x) => x.gift), 'mate', n((x) => x.mate), '|', ['opening', 'middlegame', 'endgame'].map((t) => `${t} ${n((x) => x.stage === t)}`).join(', '), '| fell half or more', n((x) => x.fell >= 20), clock())
