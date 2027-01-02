// Positional facts: pawns, files, squares, king safety and piece activity.
import { Chess } from 'chess.js'
import { FILES, fileOf, other, pieces, rankOf, relRank, sq, VALUE, withTurn, type Placed } from './board.ts'
import type { Color, Square } from './types.ts'

export interface Structure {
  isolated: Square[]; doubled: Square[]; backward: Square[]; passed: Square[]
  openFiles: string[]; halfOpenFiles: string[]
  /** Safe advanced squares guarded by our pawn that no enemy pawn can ever attack. */
  outposts: Square[]
  /** Squares near our side that our own pawns can no longer guard. */
  weak: Square[]
  badBishops: Square[]
  /** Minor pieces still on their starting squares. */
  undeveloped: Square[]
  king: { square: Square; castled: boolean; shield: number; openNear: string[]; attackers: number }
  space: number
  /** Our least active piece (knight, bishop, rook or queen), by number of safe squares it can reach. */
  worst: (Placed & { mobility: number }) | null
}

const HOME: Record<Color, Record<string, Square[]>> = {
  w: { n: ['b1', 'g1'], b: ['c1', 'f1'] },
  b: { n: ['b8', 'g8'], b: ['c8', 'f8'] },
}

export function structure(fen: string, me: Color): Structure {
  const c = new Chess(fen)
  const foe = other(me)
  const mine = pieces(c, me)
  const theirs = pieces(c, foe)
  const myPawns = mine.filter((p) => p.type === 'p')
  const foePawns = theirs.filter((p) => p.type === 'p')
  const dir = me === 'w' ? 1 : -1
  const ahead = (a: Square, b: Square) => (rankOf(b) - rankOf(a)) * dir > 0
  const near = (a: Square, b: Square) => Math.abs(fileOf(a) - fileOf(b)) === 1

  const isolated = myPawns.filter((p) => !myPawns.some((q) => near(p.square, q.square))).map((p) => p.square)
  const doubled = myPawns.filter((p) => myPawns.some((q) => q !== p && fileOf(q.square) === fileOf(p.square))).map((p) => p.square)
  const passed = myPawns.filter((p) =>
    !foePawns.some((q) => Math.abs(fileOf(p.square) - fileOf(q.square)) <= 1 && ahead(p.square, q.square)) &&
    !myPawns.some((q) => fileOf(q.square) === fileOf(p.square) && ahead(p.square, q.square))).map((p) => p.square)
  const pawnHits = (pawns: Placed[], color: Color, target: Square) =>
    pawns.some((q) => near(q.square, target) && rankOf(target) - rankOf(q.square) === (color === 'w' ? 1 : -1))
  // Backward: neighbours have all gone ahead, and an enemy pawn guards the square in front.
  const backward = myPawns.filter((p) => {
    if (isolated.includes(p.square)) return false
    const helpers = myPawns.filter((q) => near(p.square, q.square))
    const front = sq(fileOf(p.square), rankOf(p.square) + dir)
    return !!front && helpers.every((q) => ahead(p.square, q.square)) && pawnHits(foePawns, foe, front) && !c.get(front)
  }).map((p) => p.square)

  const has = (ps: Placed[], f: number) => ps.some((p) => fileOf(p.square) === f)
  const openFiles = [...FILES].filter((_, f) => !has(myPawns, f) && !has(foePawns, f))
  const halfOpenFiles = [...FILES].filter((_, f) => !has(myPawns, f) && has(foePawns, f))

  /** Could a pawn from `pawns` ever attack this square by advancing on a neighbouring file? */
  const everHit = (pawns: Placed[], color: Color, target: Square) => {
    const d = color === 'w' ? 1 : -1
    return pawns.some((q) => near(q.square, target) && (rankOf(target) - rankOf(q.square)) * d >= 1)
  }
  const outposts: Square[] = []
  const weak: Square[] = []
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const s = sq(f, r)!
    const rel = relRank(s, me)
    if (rel >= 4 && rel <= 6 && pawnHits(myPawns, me, s) && !everHit(foePawns, foe, s) && c.get(s)?.type !== 'p') outposts.push(s)
    if (rel >= 3 && rel <= 4 && f >= 1 && f <= 6 && !everHit(myPawns, me, s) && c.get(s)?.type !== 'p') weak.push(s)
  }

  const shade = (s: Square) => (fileOf(s) + rankOf(s)) % 2
  const badBishops = mine.filter((p) => p.type === 'b').filter((b) => {
    const same = myPawns.filter((p) => shade(p.square) === shade(b.square))
    const blockedCentre = same.filter((p) => fileOf(p.square) >= 2 && fileOf(p.square) <= 5 && !!c.get(sq(fileOf(p.square), rankOf(p.square) + dir)!))
    const inside = !myPawns.some((p) => blockedCentre.includes(p)) || relRank(b.square, me) <= 3
    return same.length >= 4 && same.length > myPawns.length / 2 && blockedCentre.length >= 1 && inside
  }).map((p) => p.square)

  const undeveloped = mine.filter((p) => HOME[me][p.type]?.includes(p.square)).map((p) => p.square)

  const k = mine.find((p) => p.type === 'k')!.square
  const kf = fileOf(k)
  const files = [kf - 1, kf, kf + 1].filter((f) => f >= 0 && f <= 7)
  const shield = myPawns.filter((p) => files.includes(fileOf(p.square)) && ahead(k, p.square) && Math.abs(rankOf(p.square) - rankOf(k)) <= 2).length
  const zone: Square[] = []
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { const s = sq(kf + df, rankOf(k) + dr); if (s) zone.push(s) }
  const attackers = new Set(zone.flatMap((s) => c.attackers(s, foe) as Square[]).filter((s) => !'pk'.includes(c.get(s)!.type))).size

  let space = 0
  for (const f of [2, 3, 4, 5]) for (let rel = 4; rel <= 6; rel++) {
    const s = sq(f, me === 'w' ? rel - 1 : 8 - rel)!
    if (c.attackers(s, me).length && !pawnHits(foePawns, foe, s)) space++
  }

  const mv = new Chess(withTurn(fen, me)).moves({ verbose: true })
  const active = mine.filter((p) => 'nbrq'.includes(p.type)).map((p) => ({
    ...p,
    mobility: mv.filter((m) => m.from === p.square && !(c.attackers(m.to, foe) as Square[]).some((a) => VALUE[c.get(a)!.type] < VALUE[p.type])).length,
  }))
  const worst = c.isCheck() ? null : active.filter((p) => p.type !== 'q').sort((a, b) => a.mobility - b.mobility || VALUE[a.type] - VALUE[b.type])[0] ?? null

  return {
    isolated, doubled, backward, passed, openFiles, halfOpenFiles, outposts, weak, badBishops, undeveloped, space, worst,
    king: { square: k, castled: relRank(k, me) === 1 && (kf >= 6 || kf <= 2), shield, openNear: files.filter((f) => !has(myPawns, f)).map((f) => FILES[f]), attackers },
  }
}

export type Phase = 'opening' | 'middlegame' | 'endgame'
export function phase(fen: string): Phase {
  const c = new Chess(fen)
  const heavy = pieces(c).filter((p) => !'pk'.includes(p.type)).reduce((s, p) => s + VALUE[p.type], 0)
  if (heavy <= 26) return 'endgame'
  const asleep = structure(fen, 'w').undeveloped.length + structure(fen, 'b').undeveloped.length
  return Number(fen.split(' ')[5]) <= 12 && asleep >= 2 ? 'opening' : 'middlegame'
}
