// The chess board: drag, tap or keyboard. It only offers legal moves; the parent decides what a move does.
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { FILES, NAME, pieces, sideName, toUci } from '../core/board.ts'
import type { Arrow, Color, Mark, PieceSymbol, Square } from '../core/types.ts'

interface Shown { id: number; square: Square; type: PieceSymbol; color: Color }
export interface BoardProps {
  fen: string
  /** Which side sits at the bottom. */
  side: Color
  /** Sides the player may move. Leave empty for a board to look at. */
  move?: Color | 'both' | null
  onMove?: (uci: string) => void
  onSquare?: (s: Square) => void
  last?: string | null
  arrows?: Arrow[]
  marks?: Mark[]
  hints?: boolean
  label?: string
}

let nextId = 1
/** Keeps the same picture for a piece that moved, so it slides instead of jumping. */
function follow(old: Shown[], fen: string): Shown[] {
  const now = pieces(new Chess(fen, { skipValidation: true }))
  const free = [...old]
  const out: (Shown | null)[] = now.map((p) => {
    const i = free.findIndex((o) => o.square === p.square && o.type === p.type && o.color === p.color)
    return i >= 0 ? free.splice(i, 1)[0] : null
  })
  return now.map((p, k) => {
    const same = out[k]
    if (same) return same
    const i = free.findIndex((o) => o.type === p.type && o.color === p.color)
    return { id: i >= 0 ? free.splice(i, 1)[0].id : nextId++, square: p.square, type: p.type, color: p.color }
  }).sort((a, b) => a.id - b.id)
}

export function Board({ fen, side, move = null, onMove, onSquare, last, arrows = [], marks = [], hints = true, label }: BoardProps) {
  const root = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(() => ({ fen, list: follow([], fen) }))
  if (shown.fen !== fen) setShown({ fen, list: follow(shown.list, fen) })
  const [picked, setPicked] = useState<Square | null>(null)
  const [cursor, setCursor] = useState<Square>(side === 'w' ? 'e2' : 'e7')
  const [drag, setDrag] = useState<{ square: Square; x: number; y: number; moved: boolean; wasPicked: boolean } | null>(null)
  const [promo, setPromo] = useState<{ from: Square; to: Square } | null>(null)

  const chess = useMemo(() => new Chess(fen, { skipValidation: true }), [fen])
  const turn = chess.turn()
  const active = !!onMove && (move === 'both' || move === turn)
  const legal = useMemo(() => { try { return active ? chess.moves({ verbose: true }) : [] } catch { return [] } }, [chess, active])
  const targets = picked ? legal.filter((m) => m.from === picked) : []
  const checked = useMemo(() => (chess.isCheck() ? pieces(chess, turn).find((p) => p.type === 'k')?.square : undefined), [chess, turn])
  useEffect(() => { setPicked(null); setPromo(null); setDrag(null) }, [fen])

  const at = (s: Square) => { const f = s.charCodeAt(0) - 97; const r = Number(s[1]) - 1; return side === 'w' ? [f, 7 - r] : [7 - f, r] }
  const squareAt = (col: number, row: number) => (side === 'w' ? `${FILES[col]}${8 - row}` : `${FILES[7 - col]}${row + 1}`) as Square

  const tryMove = (from: Square, to: Square) => {
    const m = legal.filter((l) => l.from === from && l.to === to)
    if (!m.length) return false
    if (m[0].promotion) setPromo({ from, to })
    else { setPicked(null); onMove!(toUci(m[0])) }
    return true
  }
  const tap = (s: Square) => {
    onSquare?.(s)
    if (picked && picked !== s && tryMove(picked, s)) return
    const p = chess.get(s)
    setPicked(active && p?.color === turn && picked !== s ? s : null)
  }
  const spot = (e: PointerEvent) => {
    const b = root.current!.getBoundingClientRect()
    const x = (e.clientX - b.left) / b.width * 8; const y = (e.clientY - b.top) / b.height * 8
    return { x, y, square: x >= 0 && x < 8 && y >= 0 && y < 8 ? squareAt(Math.floor(x), Math.floor(y)) : null }
  }
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || promo) return
    const { x, y, square } = spot(e)
    if (!square) return
    setCursor(square)
    const p = chess.get(square)
    if (active && p?.color === turn) {
      root.current!.setPointerCapture(e.pointerId)
      const wasPicked = picked === square
      setPicked(square)
      setDrag({ square, x, y, moved: false, wasPicked })
      onSquare?.(square)
    } else tap(square)
  }
  const moveDrag = (e: PointerEvent) => {
    if (!drag) return
    const { x, y } = spot(e)
    setDrag({ ...drag, x, y, moved: drag.moved || Math.hypot(x - drag.x, y - drag.y) > 0.15 })
  }
  const up = (e: PointerEvent) => {
    if (!drag) return
    const { square } = spot(e)
    setDrag(null)
    if (drag.moved) { if (square && square !== drag.square) tryMove(drag.square, square) }
    else if (drag.wasPicked) setPicked(null)
  }
  const keys = (e: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    if (step[e.key]) {
      e.preventDefault(); e.stopPropagation()
      const [c, r] = at(cursor)
      const n = squareAt(Math.max(0, Math.min(7, c + step[e.key][0])), Math.max(0, Math.min(7, r + step[e.key][1])))
      setCursor(n)
      root.current?.querySelector<HTMLElement>(`[data-square="${n}"]`)?.focus()
    } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(cursor) } else if (e.key === 'Escape') { setPicked(null); setPromo(null) }
  }

  const lastSquares = last ? [last.slice(0, 2), last.slice(2, 4)] : []
  const name = (s: Square) => {
    const p = chess.get(s)
    const t = targets.some((m) => m.to === s) ? ', you can move here' : ''
    return `${s}, ${p ? `${sideName(p.color)} ${NAME[p.type]}` : 'empty'}${picked === s ? ', selected' : ''}${t}`
  }

  return (
    <div className="board" ref={root} role="grid" aria-label={label ?? `Chess board. ${sideName(turn)} to move.`} onPointerDown={down} onPointerMove={moveDrag} onPointerUp={up} onPointerCancel={() => setDrag(null)} onKeyDown={keys} data-fen={fen} data-active={active || undefined}>
      {Array.from({ length: 8 }, (_, row) => (
        <div role="row" className="board-row" key={row}>
          {Array.from({ length: 8 }, (_, col) => {
            const s = squareAt(col, row)
            const mark = marks.find((m) => m.square === s)
            const t = hints && targets.some((m) => m.to === s)
            return (
              <div key={s} role="gridcell" tabIndex={s === cursor ? 0 : -1} data-square={s} aria-label={name(s)} aria-selected={picked === s}
                className={['sq', (col + row) % 2 ? 'dark' : 'light', lastSquares.includes(s) && 'last', picked === s && 'picked', checked === s && 'checked', mark && `mark-${mark.tone ?? 'info'}`, t && (chess.get(s) ? 'take' : 'dot')].filter(Boolean).join(' ')}>
                {col === 0 && <span className="rank" aria-hidden>{s[1]}</span>}
                {row === 7 && <span className="file" aria-hidden>{s[0]}</span>}
              </div>
            )
          })}
        </div>
      ))}
      {shown.list.map((p) => {
        const d = drag?.moved && drag.square === p.square ? drag : null
        const [c, r] = d ? [d.x - 0.5, d.y - 0.5] : at(p.square)
        return <img key={p.id} className={`piece${d ? ' dragged' : ''}`} src={`pieces/${p.color}${p.type.toUpperCase()}.svg`} alt="" draggable={false} style={{ transform: `translate(${c * 100}%, ${r * 100}%)` }} />
      })}
      <svg className="arrows" viewBox="0 0 8 8" aria-hidden>
        {arrows.map((a, i) => {
          const [x1, y1] = at(a.from); const [x2, y2] = at(a.to)
          const dx = x2 - x1; const dy = y2 - y1; const len = Math.hypot(dx, dy) || 1
          const ux = dx / len; const uy = dy / len
          const sx = x1 + 0.5 + ux * 0.28; const sy = y1 + 0.5 + uy * 0.28
          const ex = x2 + 0.5 - ux * 0.12; const ey = y2 + 0.5 - uy * 0.12
          const bx = ex - ux * 0.34; const by = ey - uy * 0.34
          return (
            <g key={`${a.from}${a.to}${i}`} className={`arrow ${a.tone ?? 'info'}`}>
              <line x1={sx} y1={sy} x2={bx} y2={by} />
              <polygon points={`${ex},${ey} ${bx - uy * 0.2},${by + ux * 0.2} ${bx + uy * 0.2},${by - ux * 0.2}`} />
            </g>
          )
        })}
      </svg>
      {promo && (
        <div className="promo" role="dialog" aria-label="Choose a piece" onPointerDown={(e) => e.stopPropagation()}>
          <p>Your pawn becomes a…</p>
          <div>{(['q', 'r', 'b', 'n'] as const).map((t, i) => (
            <button key={t} autoFocus={i === 0} onClick={() => { const { from, to } = promo; setPromo(null); setPicked(null); onMove!(from + to + t) }} aria-label={NAME[t]}><img src={`pieces/${turn}${t.toUpperCase()}.svg`} alt="" /></button>
          ))}</div>
          <button className="quiet" onClick={() => setPromo(null)}>Cancel</button>
        </div>
      )}
    </div>
  )
}
