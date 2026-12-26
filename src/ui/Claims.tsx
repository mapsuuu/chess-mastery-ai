// Coach statements. Pointing at one draws it on the board; lines can be played through move by move.
import { ChevronLeft, ChevronRight, GraduationCap, Play, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { toUci } from '../core/board.ts'
import type { Arrow, Claim, Mark } from '../core/types.ts'
import { PLANS } from '../content/plans.ts'
import { Explained, go, Kind, moveWords } from './bits.tsx'

export interface Drawing { arrows: Arrow[]; marks: Mark[] }
export interface Shown { fen: string; san: string[]; title?: string }
export const NOTHING: Drawing = { arrows: [], marks: [] }

export function Claims({ claims, draw, play, plain, learn }: { claims: Claim[]; learn?: boolean; draw?: (d: Drawing) => void; play?: (l: Shown) => void; plain?: boolean }) {
  return (
    <ul className="claims">
      {claims.map((c, i) => {
        const has = !!(c.arrows?.length || c.marks?.length)
        const on = () => has && draw?.({ arrows: c.arrows ?? [], marks: c.marks ?? [] })
        return (
          <li key={i + c.text} className={has ? 'drawable' : undefined} onPointerEnter={on} onPointerLeave={() => has && draw?.(NOTHING)} onFocus={on} onBlur={() => has && draw?.(NOTHING)} onClick={(e) => { if (has && !(e.target as HTMLElement).closest('button')) { on(); const b = document.querySelector('.board'); if (b && b.getBoundingClientRect().top < -40) b.scrollIntoView({ block: 'start', behavior: 'smooth' }) } }}>
            {!plain && <Kind kind={c.kind} />}
            <span className="claim-text"><Explained text={c.text} />
              {c.line && c.line.san.length > 0 && play && <button className="line-btn" onClick={() => play({ fen: c.line!.fen, san: c.line!.san })}><Play size={13} aria-hidden /> Show it on the board</button>}
              {learn && c.lesson && <button className="line-btn" onClick={() => go(`learn/${PLANS.some((p) => p.skill === c.lesson) ? `plans/${PLANS.find((p) => p.skill === c.lesson)!.id}` : `positional/${c.lesson}`}`)}><GraduationCap size={14} aria-hidden /> Practise this idea</button>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Steps through a line. The page shows `view.fen` on its board while a line is open. */
export function useLine() {
  const [line, setLine] = useState<Shown | null>(null)
  const [at, setAt] = useState(0)
  const steps = useMemo(() => {
    if (!line) return []
    const c = new Chess(line.fen, { skipValidation: true })
    const out = [{ fen: line.fen, uci: '', san: '' }]
    for (const s of line.san) { try { const m = c.move(s); out.push({ fen: c.fen(), uci: toUci(m), san: m.san }) } catch { break } }
    return out
  }, [line])
  const open = (l: Shown) => { setLine(l); setAt(1) }
  const close = () => { setLine(null); setAt(0) }
  useEffect(() => {
    if (!line) return
    const f = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) || (e.target as HTMLElement).closest?.('.board')) return
      if (e.key === 'ArrowRight') setAt((x) => Math.min(steps.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setAt((x) => Math.max(0, x - 1))
      if (e.key === 'Escape') close()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [line, steps.length])
  const view = line ? steps[Math.min(at, steps.length - 1)] : null
  return { line, steps, at, setAt, open, close, view }
}

export function LineBar({ v, back = 'Back to the game' }: { v: ReturnType<typeof useLine>; back?: string }) {
  if (!v.line) return null
  const first = Number(v.line.fen.split(' ')[5]) || 1
  const black = v.line.fen.split(' ')[1] === 'b'
  return (
    <div className="linebar" role="region" aria-label="Line on the board">
      <div className="moves-inline">{v.steps.slice(1).map((s, i) => {
        const n = i + (black ? 1 : 0)
        return <span key={i}>{(n % 2 === 0 || i === 0) && <em>{first + Math.floor(n / 2)}{n % 2 ? '…' : '.'}</em>}<button aria-current={v.at === i + 1} onClick={() => v.setAt(i + 1)}>{s.san}</button></span>
      })}</div>
      <p className="muted small" aria-live="polite">{v.at ? `Move ${v.at} of ${v.steps.length - 1}: ${moveWords(v.steps[v.at]?.san ?? '')}` : 'Start of the line'}</p>
      <div className="row"><button className="icon" aria-label="Previous move" disabled={v.at <= 0} onClick={() => v.setAt(v.at - 1)}><ChevronLeft size={18} /></button>
        <button className="icon" aria-label="Next move" disabled={v.at >= v.steps.length - 1} onClick={() => v.setAt(v.at + 1)}><ChevronRight size={18} /></button>
        <button onClick={v.close}><X size={16} aria-hidden /> {back}</button></div>
    </div>
  )
}
