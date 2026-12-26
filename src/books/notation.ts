// Finds chess moves printed in book text and turns them into positions you can play through.
import { Chess } from 'chess.js'

export interface BookLine { page: number; startFen: string | null; san: string[]; /** Page of every move. */ pages: number[] }

/** Chess books often print pieces as small pictures. These are the usual characters behind them. */
const FIGURES: Record<string, string> = { '♔': 'K', '♚': 'K', '♕': 'Q', '♛': 'Q', '♖': 'R', '♜': 'R', '♗': 'B', '♝': 'B', '♘': 'N', '♞': 'N', '♙': '', '♟': '', '¢': 'K', '£': 'Q', '¦': 'R', '¥': 'B', '¤': 'N' }
export const plainPieces = (t: string) => t.replace(/[♔♚♕♛♖♜♗♝♘♞♙♟¢£¦¥¤]\s?(?=[a-h1-8x])/g, (m) => FIGURES[m[0]])

const TOKEN = /[()[\]]|(\d{1,3})(?=\s*(?:\.|…|\s[a-hKQRBNO0]))\s*(?:\.{1,3}|…)?|(?:[O0]-[O0](?:-[O0])?|[KQRBN][a-h]?[1-8]?[x:]?[a-h][1-8]|[a-h](?:[x:][a-h])?[1-8](?:=?[QRBN])?)[+#†]?/g
const FEN = /\b([rnbqkpRNBQKP1-8]{1,8}(?:\/[rnbqkpRNBQKP1-8]{1,8}){7})\s+([wb])(?:\s+(-|[KQkq]{1,4})\s+(-|[a-h][36]))?/g

export function findLines(pages: { page: number; text: string }[], min = 6): BookLine[] {
  const out: BookLine[] = []
  let c: Chess | null = null
  let cur: BookLine | null = null
  let number = 0
  let depth = 0
  let idle = 0
  const close = () => { if (cur && cur.san.length >= min) out.push(cur); cur = null; c = null; idle = 0 }

  for (const { page, text } of pages) {
    const t = plainPieces(text)
    for (const f of t.matchAll(FEN)) {
      const fen = `${f[1]} ${f[2]} ${f[3] ?? '-'} ${f[4] ?? '-'} 0 1`
      try { new Chess(fen); out.push({ page, startFen: fen, san: [], pages: [] }) } catch { /* Not a real position. */ }
    }
    depth = 0
    for (const m of t.matchAll(TOKEN)) {
      const w = m[0]
      if (w === '(' || w === '[') { depth++; continue }
      if (w === ')' || w === ']') { depth = Math.max(0, depth - 1); continue }
      if (depth) continue // Side lines in brackets are not part of the main game.
      if (m[1]) { number = Number(m[1]); continue }
      const san = w.replace(/0/g, 'O').replace(':', 'x').replace(/[†+#]/g, '')
      if (number === 1 && (!cur || cur.san.length > 1)) {
        const fresh = new Chess()
        const mv = tryMove(fresh, san)
        const sameStart: boolean = !!cur && cur.san.length < 2
        if (mv && !sameStart) { close(); c = fresh; cur = { page, startFen: null, san: [mv], pages: [page] }; number = 0; continue }
      }
      if (!c || !cur) continue
      if (number && number !== c.moveNumber()) { if (++idle > 60) close(); continue }
      const mv = tryMove(c, san)
      if (mv) { cur.san.push(mv); cur.pages.push(page); idle = 0; if (c.turn() === 'w') number = 0; if (c.isGameOver()) close() }
      else if (++idle > 60) close()
    }
  }
  close()
  return out.sort((a, b) => a.page - b.page)
}

function tryMove(c: Chess, san: string): string | null {
  try { return c.move(san).san } catch { return null }
}
