// Reads the old English way of writing moves, such as "P - K 4" and "Kt - K B 3". Many classic books use it.
// Squares are named from the side of the player who moves, so one text can fit several moves. All fitting
// games are followed at the same time, and only moves that are certain are kept.
import { Chess, type Move } from 'chess.js'
import type { BookLine } from './notation.ts'

const FILE: Record<string, [string, string]> = { a: ['QR', 'R'], b: ['QKt', 'Kt'], c: ['QB', 'B'], d: ['Q', 'Q'], e: ['K', 'K'], f: ['KB', 'B'], g: ['KKt', 'Kt'], h: ['KR', 'R'] }
const PIECE: Record<string, string> = { n: 'Kt', b: 'B', r: 'R', q: 'Q', k: 'K' }
const NAME = '(?:(?:[KQ]\\s*)?(?:Kt|B|R|K|Q)\\s*)?P|(?:[KQ]\\s*)?(?:Kt|R|B)(?!\\s*P)|[KQ]'
const MOVE = new RegExp(`^(O\\s*-\\s*O\\s*-\\s*O|O\\s*-\\s*O|(?:${NAME})\\s*(?:\\([^)]*\\)\\s*)?(?:-?\\s*(?:(?:[KQ]\\s*)?(?:Kt|B|R)|[KQ])\\s*[1-8]|[×x]\\s*(?:(?:(?:[KQ]\\s*)?(?:Kt|B|R|K|Q)\\s*)?P|(?:[KQ]\\s*)?(?:Kt|R|B)(?!\\s*[-×x])|Q|R|B|Kt))(?:\\s*\\(\\s*Q\\s*\\)|\\s*=\\s*Q)?)\\s*(dis\\.?\\s*ch\\.?|dbl\\.?\\s*ch\\.?|ch\\.?|mate|e\\.\\s*p\\.)?\\s*[!?]*\\s*`)
const ROW = /^\s*(\d{1,3})\.\s*((?:\.\s?){4,})?\s*(\S.*)$/

const names = (type: string, square: string) => (type === 'p' ? ['P', ...FILE[square[0]].map((f) => `${f}P`)] : type === 'k' || type === 'q' ? [PIECE[type]] : [PIECE[type]])
/** All ways this move could be printed, without spaces. */
function forms(m: Move): Set<string> {
  if (m.san.startsWith('O-O')) return new Set([m.san.replace(/[+#]/, '')])
  const row = m.color === 'w' ? m.to[1] : String(9 - Number(m.to[1]))
  const end = m.promotion ? ['(Q)', '=Q'] : ['']
  const out = new Set<string>()
  for (const n of names(m.piece, m.from)) for (const e of end) {
    if (m.captured) for (const c of names(m.captured, m.to)) out.add(`${n}x${c}${e}`)
    else for (const f of FILE[m.to[0]]) out.add(`${n}-${f}${row}${e}`)
  }
  return out
}

/** Legal moves that fit the printed text. "K R" means the rook further to the right, seen from White. */
export function readMove(c: Chess, text: string, check = false): Move[] {
  let t = text.replace(/\s+/g, '').replace('×', 'x').replace(/\([^Q)][^)]*\)/g, '')
  if (!/^O-O|[-x]/.test(t)) t = t.replace(/^((?:[KQ]?(?:Kt|B|R|K|Q))?P|[KQ]?(?:Kt|B|R)|[KQ])/, '$1-')
  t = t.replace(/x[KQ](Kt|R|B)(?!P)/, 'x$1')
  let side = ''
  const p = /^([KQ])(Kt|R|B)(?=[-x])/.exec(t)
  if (p) { side = p[1]; t = t.slice(1) }
  if (/=Q|\(Q\)/.test(t) === false && /^[A-Za-z]*P-[A-Za-z]+8$/.test(t)) t += '=Q'
  let fit = c.moves({ verbose: true }).filter((m) => (!m.promotion || m.promotion === 'q') && forms(m).has(t))
  if (check && fit.some((m) => /[+#]/.test(m.san))) fit = fit.filter((m) => /[+#]/.test(m.san))
  if (side && fit.length > 1) { const s = fit.toSorted((a, b) => (a.from < b.from ? -1 : 1)); const w = (side === 'K' ? s.at(-1) : s[0])!.from; fit = fit.filter((m) => m.from === w) }
  return fit
}

export function findDescriptive(pages: { page: number; text: string }[], min = 6): BookLine[] {
  const out: BookLine[] = []
  let games: { san: string[]; fen: string }[] = []
  let where: number[] = []
  let first = 0
  const close = () => {
    // Keep the moves on which all remaining readings agree.
    let n = 0
    while (games.length && games.every((g) => g.san[n] !== undefined && g.san[n] === games[0].san[n])) n++
    if (n >= min) out.push({ page: first, startFen: null, san: games[0].san.slice(0, n), pages: where.slice(0, n) })
    games = []; where = []
  }
  const step = (text: string, check: boolean, page: number) => {
    const next: typeof games = []
    for (const g of games) for (const m of readMove(new Chess(g.fen), text, check)) next.push({ san: [...g.san, m.san], fen: m.after })
    if (!next.length || next.length > 60) return false
    games = next; where.push(page); return true
  }
  for (const { page, text } of pages) for (const line of text.split('\n')) {
    const r = ROW.exec(line)
    if (!r) continue
    const found: { text: string; check: boolean }[] = []
    let rest = r[3]
    for (let m = MOVE.exec(rest); m && found.length < 2; m = MOVE.exec(rest)) { found.push({ text: m[1], check: /ch/.test(m[2] ?? '') }); rest = rest.slice(m[0].length) }
    if (!found.length || /[A-Za-z0-9]/.test(rest)) continue // A sentence, not a row of the game.
    const number = Number(r[1]); const black = !!r[2]
    if (number === 1 && !black) { close(); games = [{ san: [], fen: new Chess().fen() }]; first = page }
    if (!games.length) continue
    const ply = (number - 1) * 2 + (black ? 1 : 0)
    if (ply !== where.length) { if (ply > where.length) close(); continue }
    for (const f of found) if (!step(f.text, f.check, page)) { close(); break }
  }
  close()
  return out
}
