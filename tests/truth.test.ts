// Lets the coach speak about many real positions and checks its sentences with a reader written separately.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { claimsIn, trueOn } from '../scripts/claims.ts'
import { assessMove } from '../src/coach/assess.ts'
import { ask } from '../src/coach/ask.ts'
import { briefing, explainOpponentMove } from '../src/coach/brief.ts'
import type { Claim, Color, Square } from '../src/core/types.ts'
import { nodeEngine } from './node-engine.ts'

const puzzles = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8')) as { fen: string }[]
const N = Number(process.env.TRUTH ?? 160)

/** Every board the player can see with these claims: the position, the lines, and each next move of either side. */
function boardsFor(fens: string[], claims: Claim[]) {
  const all = new Set(fens)
  for (const cl of claims) if (cl.line) { const c = new Chess(cl.line.fen); all.add(c.fen()); for (const s of cl.line.san) { c.move(s); all.add(c.fen()) } }
  for (const f of fens) for (const m of new Chess(f).moves({ verbose: true })) all.add(m.after)
  return [...all]
}

const LETTER: Record<string, string> = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' }
const flip = (fen: string) => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' ') }
/** Moves of both sides, so a threat can be tried out. */
const anyMove = (fen: string, san: string) => { for (const f of [fen, flip(fen)]) try { return new Chess(f).move(san) } catch { /* try the other side */ } return null }
const pawns = (fen: string, side: string) => new Chess(fen).board().flat().filter((p) => p?.type === 'p' && p.color === side).map((p) => p!.square)
const file = (s: string) => s.charCodeAt(0)
/** Pawn words, written again from their definitions, so this shares nothing with the coach. */
const PAWN: Record<string, (fen: string, s: string, side: string) => boolean> = {
  isolated: (f, s, side) => !pawns(f, side).some((q) => Math.abs(file(q) - file(s)) === 1),
  doubled: (f, s, side) => pawns(f, side).some((q) => q !== s && q[0] === s[0]),
  passed: (f, s, side) => !pawns(f, side === 'w' ? 'b' : 'w').some((q) => Math.abs(file(q) - file(s)) <= 1 && (side === 'w' ? q[1] > s[1] : q[1] < s[1])),
  backward: (f, s, side) => !pawns(f, side).some((q) => Math.abs(file(q) - file(s)) === 1 && (side === 'w' ? q[1] <= s[1] : q[1] >= s[1])),
}
/** The sentence forms the coach uses. Each entry says when the sentence is true on one board. */
const FORMS: [RegExp, (m: RegExpMatchArray, fen: string) => boolean][] = [
  [/(pawn|knight|bishop|rook|queen) on ([a-h][1-8]) is attacked and nothing protects it/, (m, f) => { const c = new Chess(f); const p = c.get(m[2] as Square); return p?.type === LETTER[m[1]] && c.attackers(m[2] as Square, p.color === 'w' ? 'b' : 'w').length > 0 && !c.attackers(m[2] as Square, p.color).length }],
  [/(isolated|doubled|passed|backward) pawns?: ([a-h][1-8](?:, [a-h][1-8])*)/, (m, f) => m[2].split(', ').every((s) => { const p = new Chess(f).get(s as Square); return p?.type === 'p' && PAWN[m[1]](f, s, p.color) })],
  [/(knight|bishop|rook|queen|pawn) on ([a-h][1-8]) is pinned to (?:your|their) (king|queen|rook) by the (bishop|rook|queen) on ([a-h][1-8])/, (m, f) => { const c = new Chess(f); const p = c.get(m[2] as Square); const by = c.get(m[5] as Square); if (p?.type !== LETTER[m[1]] || by?.type !== LETTER[m[4]] || p.color === by.color) return false; c.remove(m[2] as Square); return c.board().flat().some((q) => q && q.type === LETTER[m[3]] && q.color === p.color && c.attackers(q.square, by.color).includes(m[5] as Square)) }],
  [/threatens (\S+), taking your (pawn|knight|bishop|rook|queen) on ([a-h][1-8])/, (m, f) => { const x = anyMove(f, m[1]); return !!x && x.captured === LETTER[m[2]] && (x.to === m[3] || x.isEnPassant()) }],
  [/answers (\S+) and takes the (pawn|knight|bishop|rook|queen)/, (m, f) => anyMove(f, m[1])?.captured === LETTER[m[2]]],
  [/([A-Za-z][\w=+#-]*x\S+) takes the (pawn|knight|bishop|rook|queen) on ([a-h][1-8])/, (m, f) => anyMove(f, m[1])?.captured === LETTER[m[2]]],
  [/plays (\S+#) and the game is over/, (m, f) => { const x = anyMove(f, m[1]); return !!x && new Chess(x.after).isCheckmate() }],
  [/On ([a-h][1-8]) your (pawn|knight|bishop|rook|queen) can be taken by the (pawn|knight|bishop|rook|queen|king) on ([a-h][1-8])/, (m, f) => { const c = new Chess(f); const p = c.get(m[1] as Square); return p?.type === LETTER[m[2]] && c.get(m[4] as Square)?.type === LETTER[m[3]] && c.attackers(m[1] as Square, p.color === 'w' ? 'b' : 'w').includes(m[4] as Square) }],
  [/least active piece is the (knight|bishop|rook|queen) on ([a-h][1-8])/, (m, f) => new Chess(f).get(m[2] as Square)?.type === LETTER[m[1]]],
]
const wrong = (boards: string[], texts: string[]) => {
  let read = 0; const bad: string[] = []; const check = (ok: boolean, why: string) => { read++; if (!ok) bad.push(`${boards[0]} | ${why}`) }
  for (const t of texts) {
    for (const s of claimsIn(t)) check(boards.some((f) => trueOn(f, s)), t)
    for (const [re, holds] of FORMS) { const m = re.exec(t); if (m) check(boards.some((f) => holds(m, f)), t) }
    // Whatever else the sentence says, a named piece must really stand there.
    for (const m of t.matchAll(/\b(pawn|knight|bishop|rook|queen|king) on ([a-h][1-8])\b/g)) if (!/put a|new/.test(t.slice(Math.max(0, m.index - 8), m.index))) check(boards.some((f) => new Chess(f).get(m[2] as Square)?.type === LETTER[m[1]]), 'nobody there: ' + t)
  }
  return { read, bad }
}

describe('the coach tells the truth', () => {
  it(`in ${N} positions`, async () => {
    const engines = Array.from({ length: 6 }, nodeEngine); let read = 0; const bad: string[] = []
    const add = (r: { read: number; bad: string[] }) => { read += r.read; bad.push(...r.bad) }
    await Promise.all(engines.map(async (e, w) => {
      for (let i = w; i < N; i += engines.length) {
        const { fen } = puzzles[(i * 37 + 11) % puzzles.length]; const c = new Chess(fen); const me = c.turn() as Color; const moves = c.moves({ verbose: true }); const m = moves[(i * 7) % moves.length]; const uci = m.from + m.to + (m.promotion ?? '')
        const a = await assessMove(e, fen, uci, { depth: 9 }); add(wrong(boardsFor([fen, m.after], a.claims), [a.headline, ...a.claims.map((x) => x.text)]))
        const b = await briefing(e, fen, me, { depth: 9 }); const bc = [...b.threats, ...b.plan, ...b.pieces, ...b.squares]; add(wrong(boardsFor([fen], bc), [b.stanceWhy, ...bc.map((x) => x.text)]))
        if (!new Chess(m.after).isGameOver()) { const o = await explainOpponentMove(e, fen, uci, me === 'w' ? 'b' : 'w', { depth: 9 }); add(wrong(boardsFor([fen, m.after], o), o.map((x) => x.text))) }
      }
    })); for (const e of engines) e.dispose()
    if (process.env.TRUTH) writeFileSync('test-reports/coach-truth.md', `# Does the coach tell the truth?\n\nMade by \`TRUTH=${N} npx vitest run tests/truth.test.ts\`. In ${N} positions the coach judged a move, gave advice, and explained a move of the opponent. A reader written separately from the coach tested every statement it understands about pieces and squares. It shares only the rules library, and one helper for the words "isolated" and "passed" inside running sentences.\n\n- Statements checked: ${read}\n- False: ${bad.length}\n\nNot covered: general advice, and whether an idea is the most important one.\n`)
    expect(bad).toEqual([]); expect(read).toBeGreaterThan(N * 4)
  }, 240000)

  it('does not agree with a misleading question', async () => {
    const e = nodeEngine(); const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1'
    const ctx = { fen, me: 'w' as Color, history: [] }
    for (const q of ['Why is Qxf6 the best move?', 'Qxf6 wins, right?', 'Can I play Qxf6?']) { const a = await ask(e, q, ctx, { depth: 10 }); expect(a.claims.map((x) => x.text).join(' '), q).toMatch(/lose|costs|danger|not the best|better|taken/i) }
    // A move that is not possible is never explained as if it were.
    const no = (await ask(e, 'Why is Qxe8 good?', ctx, { depth: 10 })).claims.map((x) => x.text).join(' '); expect(no).not.toMatch(/Qxe8 (is|takes|wins|attacks)/)
    e.dispose()
  }, 60000)
})
