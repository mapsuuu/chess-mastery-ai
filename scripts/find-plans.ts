// Finds quiet teaching positions in master games: node scripts/find-plans.ts <pgn folder> <out.json> [seconds] [more]
// "more" looks for the second set of ideas: passed pawn, rook on the 7th row, active king, trading when ahead, attack, own king
// A position counts when the master's quiet move is also the engine's first choice, uses a known idea,
// and a natural quiet move is clearly weaker without losing material at once.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { materialSwing } from '../src/coach/assess.ts'
import { balance, other, toUci } from '../src/core/board.ts'
import { cpFor, winChance } from '../src/core/score.ts'
import { structure } from '../src/core/structure.ts'
import type { Color, Square } from '../src/core/types.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const [dir, out, secs = '55', more] = process.argv.slice(2)
interface Cand { fen: string; uci: string; san: string; ideas: string[]; white: string; black: string; year: string; move: number }
const cands: Cand[] = []
for (const who of ['Capablanca', 'Fischer', 'Kasparov', 'Tal', 'Carlsen']) {
  const games = readFileSync(`${dir}/${who}.pgn`, 'utf8').replace(/\r/g, '').split(/\n\n(?=\[Event )/)
  for (let g = 0; g < games.length; g += Math.max(1, Math.floor(games.length / (more ? 160 : 420)))) {
    const c = new Chess()
    try { c.loadPgn(games[g]) } catch { continue }
    const h = c.getHeaders()
    const master: Color = h.White?.includes(who) ? 'w' : 'b'
    if (h.Result !== (master === 'w' ? '1-0' : '0-1')) continue
    for (const m of c.history({ verbose: true })) {
      const n = Number(m.before.split(' ')[5])
      if (more) {
        if (m.color !== master || n < 14 || n > 55 || /[+#=O]/.test(m.san)) continue
        const board = new Chess(m.before); const men = board.board().flat().filter(Boolean).length
        if (board.isCheck()) continue
        const a = structure(m.before, master); const lead = balance(board, master); const row = master === 'w' ? Number(m.to[1]) : 9 - Number(m.to[1])
        const king = structure(m.before, other(master)).king.square; const near = Math.max(Math.abs(m.to.charCodeAt(0) - king.charCodeAt(0)), Math.abs(Number(m.to[1]) - Number(king[1])))
        const ideas: string[] = []
        if (m.piece === 'p' && !m.captured && a.passed.includes(m.from as Square) && row >= 5) ideas.push('passed')
        if (m.piece === 'r' && !m.captured && row === 7 && men > 9) ideas.push('seventh')
        if (m.piece === 'k' && men <= 14 && /[c-f][3-6]/.test(m.to)) ideas.push('king-active')
        if (m.captured && m.captured !== 'p' && lead >= 2 && lead <= 5 && m.captured === m.piece) ideas.push('simplify')
        if (!m.captured && men >= 20 && near <= 2 && 'pr'.includes(m.piece) && row >= 4) ideas.push('attack')
        if (men >= 22 && !m.captured && (m.piece === 'k' || (m.piece === 'p' && /[fgh]/.test(m.to[0]) && row <= 3))) ideas.push('own-king')
        if (ideas.length) cands.push({ fen: m.before, uci: toUci(m), san: m.san, ideas, white: h.White ?? '', black: h.Black ?? '', year: (h.Date ?? '').slice(0, 4), move: n })
        continue
      }
      if (m.color !== master || n < 11 || n > 32 || m.captured || /[+#=O]/.test(m.san)) continue
      const a = structure(m.before, master); const b = structure(m.after, master); const foe = structure(m.before, other(master))
      const board = new Chess(m.before)
      if (board.isCheck() || board.board().flat().filter(Boolean).length < 16) continue
      const ideas: string[] = []
      if (m.piece === 'n' && a.outposts.includes(m.to as Square)) ideas.push('outpost')
      if (m.piece === 'r' && m.from[0] !== m.to[0] && a.openFiles.includes(m.to[0])) ideas.push('open-file')
      if ('nb'.includes(m.piece) && a.worst?.square === m.from && b.worst?.square !== m.to) ideas.push('worst-piece')
      const weak = [...foe.isolated, ...foe.backward]
      const hit = (fen: string, s: string) => (new Chess(fen).attackers(s as Square, master) as string[])
      if (m.piece !== 'p' && weak.some((s) => hit(m.after, s).includes(m.to) && !hit(m.before, s).includes(m.from))) ideas.push('weak-pawn')
      if (m.piece === 'p' && foe.outposts.length > structure(m.after, other(master)).outposts.length) ideas.push('stop-outpost')
      if (m.piece === 'p' && /[bcdef]/.test(m.to[0]) && (new Chess(m.after).attackers(m.to as Square, other(master)) as Square[]).some((s) => new Chess(m.after).get(s)?.type === 'p')) ideas.push('break')
      if (ideas.length) cands.push({ fen: m.before, uci: toUci(m), san: m.san, ideas, white: h.White ?? '', black: h.Black ?? '', year: (h.Date ?? '').slice(0, 4), move: n })
    }
  }
}
// Rare ideas first, and mixed games.
const count: Record<string, number> = {}
for (const x of cands) for (const i of x.ideas) count[i] = (count[i] ?? 0) + 1
console.log('candidates', cands.length, count)
const kept: unknown[] = []; const per: Record<string, number> = {}
const until = Date.now() + Number(secs) * 1000
const order = cands.map((x, i) => ({ x, k: ((i * 7919) % 10007) / 10007 / Math.max(...x.ideas.map((t) => 1 / count[t])) })).sort((a, b) => a.k - b.k).map((o) => o.x)
let at = 0
await Promise.all(Array.from({ length: 6 }, async () => {
  const e = nodeEngine()
  while (at < order.length && Date.now() < until) {
    const x = order[at++]; const me = new Chess(x.fen).turn()
    if (x.ideas.every((i) => (per[i] ?? 0) >= (more ? 9 : 22))) continue
    const quick = await e.analyse(x.fen, { depth: 10 })
    if (quick.lines[0]?.uci[0] !== x.uci || Math.abs(cpFor(quick.lines[0].score, me)) > (more ? 450 : 170)) continue
    const a = await e.analyse(x.fen, { depth: 15, multipv: 6 })
    const [best, second] = a.lines
    if (best?.uci[0] !== x.uci || !more && materialSwing(x.fen, best.uci, me).delta !== 0) continue
    const gap = winChance(best.score, me) - winChance(second.score, me)
    const alts = a.lines.slice(1).filter((l) => !/[x+#]/.test(l.san[0])).map((l) => ({ san: l.san[0], uci: l.uci[0], loss: Math.round((winChance(best.score, me) - winChance(l.score, me)) * 10) / 10, line: l.san.slice(0, 6) })).filter((l) => l.loss >= 5)
    if (gap < 3 || !alts.length) continue
    for (const i of x.ideas) per[i] = (per[i] ?? 0) + 1
    kept.push({ ...x, cp: cpFor(best.score, me), gap: Math.round(gap * 10) / 10, line: best.san.slice(0, 8), second: second.san[0], alts: alts.slice(0, 3) })
  }
  e.dispose()
}))
writeFileSync(out, JSON.stringify(kept, null, 1))
console.log('looked at', at, 'kept', kept.length, per)
