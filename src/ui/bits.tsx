// Small shared pieces of the interface.
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { GLOSSARY } from '../content/glossary.ts'
import { scoreText, winChance } from '../core/score.ts'
import type { Claim, Color, Quality, Score } from '../core/types.ts'

export const cx = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ')

/** Hash routes, so the app works from any plain file server. */
export const go = (path: string) => { location.hash = `#/${path}` }
export function useRoute(): string[] {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [r, set] = useState(read)
  useEffect(() => { const f = () => { set(read()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}

export function Page({ title, lead, actions, children, wide }: { title: string; lead?: ReactNode; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => { document.title = `${title} · Chess Mastery AI` }, [title])
  return (
    <main className={cx('page', wide && 'wide')} id="main" tabIndex={-1}>
      <header className="page-head"><div><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>{actions && <div className="row">{actions}</div>}</header>
      {children}
    </main>
  )
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: [T, string][]; label: string }) {
  return <div className="tabs" role="group" aria-label={label}>{items.map(([k, n]) => <button key={k} aria-pressed={k === value} onClick={() => onChange(k)}>{n}</button>)}</div>
}

const KIND: Record<Claim['kind'], [string, string]> = {
  fact: ['Fact', 'Read directly from the board.'],
  engine: ['Engine', 'Calculated by Stockfish.'],
  idea: ['Idea', 'General chess strategy that fits this position. It is advice, not a calculation.'],
  tip: ['Tip', 'A thinking habit or the meaning of a word.'],
}
export const Kind = ({ kind }: { kind: Claim['kind'] }) => <span className={`kind ${kind}`} title={KIND[kind][1]}>{KIND[kind][0]}</span>

const WORDS = Object.keys(GLOSSARY).filter((w) => !['check', 'rank', 'file', 'line', 'move'].includes(w)).sort((a, b) => b.length - a.length)
const WORD_RE = new RegExp(`\\b(${WORDS.map((w) => w.replace(/[^a-z ]/gi, '.')).join('|')})(s|es)?\\b`, 'gi')

/** Text where the first use of each chess word can be tapped to see its meaning. */
export function Explained({ text }: { text: string }) {
  const seen = new Set<string>()
  const out: ReactNode[] = []
  let i = 0
  for (const m of text.matchAll(WORD_RE)) {
    const key = m[1].toLowerCase()
    const def = GLOSSARY[key]
    if (!def || seen.has(key)) continue
    seen.add(key)
    out.push(text.slice(i, m.index), <Term key={m.index} word={m[0]} meaning={def} />)
    i = m.index + m[0].length
  }
  out.push(text.slice(i))
  return <>{out.map((x, k) => <Fragment key={k}>{x}</Fragment>)}</>
}
function Term({ word, meaning }: { word: string; meaning: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!open) return
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', off); addEventListener('keydown', off)
    return () => { removeEventListener('pointerdown', off); removeEventListener('keydown', off) }
  }, [open])
  return <span className="term" ref={ref}><button aria-expanded={open} aria-controls={id} onClick={(e) => { e.stopPropagation(); setOpen(!open) }}>{word}</button>{open && <span className="meaning" id={id} role="note">{meaning}</span>}</span>
}

const Q: Record<Quality, string> = { best: 'Best', good: 'Good', inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' }
export const QualityTag = ({ q }: { q: Quality }) => <span className={`quality ${q}`}>{Q[q]}</span>

export function EvalBar({ score, side }: { score: Score | null; side: Color }) {
  const white = score ? winChance(score, 'w') : 50
  const words = score ? `Evaluation ${scoreText(score)}. White's winning chances: ${Math.round(white)} out of 100.` : 'No evaluation yet'
  return (
    <div className={cx('eval', side === 'b' && 'flip')} role="img" aria-label={words} title={words}>
      <div className="eval-white" style={{ height: `${white}%` }} />
      <span>{score ? scoreText(score).replace(/^[+-](?=\d)/, '') : ''}</span>
    </div>
  )
}

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><h3>{title}</h3>{children}</div>
export const Busy = ({ children }: { children: ReactNode }) => <p className="busy" role="status"><i aria-hidden />{children}</p>

export function Meter({ value, label, note }: { value: number | null; label: string; note?: string }) {
  return (
    <div className="meter"><div className="row between"><span>{label}</span><b>{value === null ? <span className="muted">{note ?? 'Not enough yet'}</span> : `${value}%`}</b></div>
      <div className="track" role="img" aria-label={`${label}: ${value === null ? 'not enough data' : `${value} percent`}`}><i style={{ width: `${value ?? 0}%` }} /></div></div>
  )
}

const PIECE: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight' }
/** "Nxf3+" -> "knight takes on f3, check" for players who are still learning the notation. */
export function moveWords(san: string): string {
  const end = san.endsWith('#') ? ', checkmate' : san.endsWith('+') ? ', check' : ''
  const s = san.replace(/[+#]/g, '')
  if (s === 'O-O') return `castle on the king's side${end}`
  if (s === 'O-O-O') return `castle on the queen's side${end}`
  const [body, pro] = s.split('=')
  const what = PIECE[body[0]] ?? 'pawn'
  return `${what} ${body.includes('x') ? 'takes on' : 'to'} ${body.slice(-2)}${pro ? ` and becomes a ${PIECE[pro]}` : ''}${end}`
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} aria-label={title}><h2>{title}</h2>{children}</dialog>
}
export const Confirm = ({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) =>
  <Dialog title={title} onClose={onClose}><p>{text}</p><div className="row end"><button onClick={onClose}>Cancel</button><button className="primary" onClick={() => { onClose(); onYes() }}>{yes}</button></div></Dialog>

export function download(name: string, text: string, type = 'text/plain') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
