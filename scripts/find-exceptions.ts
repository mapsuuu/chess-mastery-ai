// Finds positions where a good rule fails: node scripts/find-exceptions.ts <pgn folder> <out.json> [seconds] [rules,comma] [player]
// The move that follows the rule must lose clearly by a short, concrete line, and the master's own move must be the engine's first choice.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { materialSwing } from '../src/coach/assess.ts'
import { balance, exchangeGain, other, toUci } from '../src/core/board.ts'
import { cpFor, winChance } from '../src/core/score.ts'
import { structure } from '../src/core/structure.ts'
import type { Color, Square } from '../src/core/types.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const [dir, out, secs = '60', only, player] = process.argv.slice(2)
const end = Date.now() + Number(secs) * 1000
interface Cand { rule: string; fen: string; tempt: string; san: string; played: string; from: string }
const pool: Record<string, Cand[]> = {}
const readUntil = Date.now() + Number(secs) * 350
for (const who of player ? [player] : ['Capablanca', 'Fischer', 'Carlsen', 'Tal', 'Kasparov']) {
  const games = readFileSync(`${dir}/${who}.pgn`, 'utf8').replace(/\r/g, '').split(/\n\n(?=\[Event )/)
  for (let g = 3; g < games.length && Date.now() < readUntil; g += Math.max(1, Math.floor(games.length / 90))) {
    const c = new Chess(); try { c.loadPgn(games[g]) } catch { continue }
    const h = c.getHeaders(); const master: Color = h.White?.includes(who) ? 'w' : 'b'
    if (h.Result === (master === 'w' ? '0-1' : '1-0')) continue
    for (const m of c.history({ verbose: true })) {
      const n = Number(m.before.split(' ')[5]); if (m.color !== master || n < 10 || n > 60) continue
      const b = new Chess(m.before); if (b.isCheck()) continue
      const a = structure(m.before, master); const foe = structure(m.before, other(master)); const men = b.board().flat().filter(Boolean).length; const lead = balance(b, master); const up = master === 'w' ? 1 : -1
      for (const x of b.moves({ verbose: true })) {
        if (x.san === m.san || /[+#]/.test(x.san)) continue
        const row = master === 'w' ? Number(x.to[1]) : 9 - Number(x.to[1]); const rules: string[] = []
        const quiet = !x.captured; const safe = quiet && exchangeGain(x.after, x.to as Square, other(master)) <= 0
        if (safe && x.piece === 'n' && a.outposts.includes(x.to as Square)) rules.push('outpost')
        if (safe && x.piece === 'r' && x.from[0] !== x.to[0] && a.openFiles.includes(x.to[0])) rules.push('open-file')
        if (safe && x.piece === 'r' && row === 7 && men > 9) rules.push('rook-second-row')
        if (quiet && x.piece === 'p' && a.isolated.includes(x.from as Square) && /[de]/.test(x.from[0])) rules.push('pawn-break')
        if (quiet && x.piece === 'p' && /[de]/.test(x.to[0]) && row === 4 && n < 20) rules.push('centre')
        if (safe && x.piece === 'k' && men <= 14 && /[b-g][3-6]/.test(x.to) && (Number(x.to[1]) - Number(x.from[1])) * up > 0) rules.push('active-king')
        if (quiet && x.piece === 'p' && a.passed.includes(x.from as Square) && row >= 5) rules.push('passed-pawns')
        if (x.captured === x.piece && lead >= 1 && x.piece !== 'p') rules.push('trade-ahead')
        if (x.piece === 'n' && x.captured === 'b') rules.push('two-bishops')
        if (x.piece === 'b' && x.captured === 'n') rules.push('trade-best')
        if (safe && 'nbr'.includes(x.piece) && a.worst?.square === x.from) rules.push('worst-piece')
        if (quiet && x.piece === 'p' && /[fgh]/.test(x.to[0]) && row >= 4 && men > 20) rules.push('king-attack')
        if (quiet && x.piece === 'p' && /^([ah][36]|[gb][36])$/.test(x.to) && row === 3) rules.push('stop-plan')
        if (quiet && x.piece === 'p' && /[abc]/.test(x.to[0]) && row >= 4 && men > 18) rules.push('other-side', ...(foe.outposts.length ? [] : []))
        if (safe && x.piece !== 'p' && x.piece !== 'k' && [...foe.isolated, ...foe.backward].some((s) => (new Chess(x.after).attackers(s, master) as string[]).includes(x.to))) rules.push('weak-pawn')
        if (quiet && x.piece === 'p' && /[bcdef]/.test(x.to[0]) && a.badBishops.length && b.attackers(x.to as Square, other(master)).length) rules.push('free-bishop')
        for (const r of rules) if (!only || only.split(',').includes(r)) (pool[r] ??= []).push({ rule: r, fen: m.before, tempt: toUci(x), san: x.san, played: m.san, from: `${h.White} - ${h.Black} ${(h.Date ?? '').slice(0, 4)}` })
      }
    }
  }
}
console.log(Object.entries(pool).map(([k, v]) => `${k} ${v.length}`).join(', '))
const names = Object.keys(pool); const kept: Record<string, unknown[]> = {}; let turn = 0; let seen = 0
await Promise.all(Array.from({ length: only ? 5 : 9 }, async () => {
  const e = nodeEngine()
  while (Date.now() < end) {
    const r = names[turn++ % names.length]; if ((kept[r]?.length ?? 0) >= 6) { if (names.every((n) => (kept[n]?.length ?? 0) >= 6)) break; await new Promise((f) => setTimeout(f, 1)); continue }
    const v = pool[r]; if (!v.length) continue
    const x = v.splice(Math.floor(((turn * 7919) % 10007) / 10007 * v.length), 1)[0]; const me = new Chess(x.fen).turn(); seen++
    const top = (await e.analyse(x.fen, { depth: 9 })).lines[0]; const best = new Chess(x.fen).move(x.played); if (!top || top.uci[0] !== toUci(best) || Math.abs(cpFor(top.score, me)) > 500) continue
    const c = new Chess(x.fen); c.move(x.san)
    const q = (await e.analyse(c.fen(), { depth: 9, multipv: 1 })).lines[0]; if (!q || winChance(top.score, me) - winChance(q.score, me) < 14) continue
    const A = (await e.analyse(x.fen, { depth: 15 })).lines[0]; const B = (await e.analyse(c.fen(), { depth: 15 })).lines[0]
    const loss = winChance(A.score, me) - winChance(B.score, me); if (A.uci[0] !== top.uci[0] || loss < 14) continue
    const s = materialSwing(c.fen(), B.uci, me); if (B.score.mate === undefined && s.delta >= 0 && r !== 'trade-ahead' && r !== 'active-king') continue
    ;(kept[r] ??= []).push({ ...x, loss: Math.round(loss), cp: cpFor(A.score, me), line: B.san.slice(0, 7), delta: s.delta, best: A.san.slice(0, 7) })
  }
  e.dispose()
}))
writeFileSync(out, JSON.stringify(kept, null, 1)); console.log('looked at', seen, Object.entries(kept).map(([k, v]) => `${k} ${v.length}`).join(', '))
