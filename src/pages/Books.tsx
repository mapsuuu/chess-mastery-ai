// Book library: add PDFs, read them, search all of them, ask questions, and practise with their games.
import { Upload } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Book, Page as BookPage } from '../books/ingest.ts'
import { answer, buildIndex, revisionCards, search, type BookAnswer, type Hit } from '../books/search.ts'
import { GLOSSARY } from '../content/glossary.ts'
import { LESSONS } from '../content/lessons.ts'
import { toUci } from '../core/board.ts'
import type { Color } from '../core/types.ts'
import { recordCard } from '../store/record.ts'
import { db } from '../store/db.ts'
import { useStore } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, Confirm, Empty, Explained, go, Page, Tabs, when } from '../ui/bits.tsx'
import { sound } from '../ui/sound.ts'
import { Stepper, toLab } from './Lab.tsx'

let changed = 0
const listeners = new Set<() => void>()
const touch = () => { changed++; for (const f of listeners) f() }
function useBooks() {
  const [s, set] = useState<{ books: Book[]; pages: BookPage[] } | null>(null)
  const [error, setError] = useState('')
  const [v, setV] = useState(changed)
  useEffect(() => { const f = () => setV(changed); listeners.add(f); return () => { listeners.delete(f) } }, [])
  useEffect(() => { Promise.all([db.all<Book>('books'), db.all<BookPage>('chunks')]).then(([books, pages]) => { const ids = new Set(books.map((b) => b.id)); set({ books: books.sort((a, b) => b.at - a.at), pages: pages.filter((p) => ids.has(p.book)) }) }).catch(() => setError('The book library could not be opened.')) }, [v])
  return { ...(s ?? { books: [], pages: [] }), ready: !!s, error }
}

export function Books({ route }: { route: string[] }) {
  const { books, pages, ready, error } = useBooks()
  const index = useMemo(() => buildIndex(pages), [pages])
  const b = books.find((x) => x.id === route[0])
  if (!ready) return <Page title="Books">{error ? <p className="notice bad">{error}</p> : <Busy>Opening your books</Busy>}</Page>
  if (b) return <BookView key={b.id} b={b} books={books} pages={pages.filter((p) => p.book === b.id)} index={index} route={route.slice(1)} />
  return (
    <Page title="Books" lead="Add your own chess books as PDF files. They stay on this computer.">
      <AddBook />
      {!books.length ? <Empty title="No books yet"><p>Choose a PDF with text you can select. Scanned pictures of pages cannot be read. The app finds chapters, chess moves and ideas, and answers questions with the page number.</p></Empty> : <>
        <AskBooks books={books} index={index} />
        <section className="stack"><h2>Your library</h2><ul className="list">{books.map((x) => <li key={x.id}><button className="item" onClick={() => go(`books/${x.id}`)}><b>{x.title}</b><span>{[x.author, `${x.pages} pages`, x.chapters.length ? `${x.chapters.length} chapters` : 'no chapters found', x.lines.length ? `${x.lines.length} game${x.lines.length > 1 ? 's or positions' : ' or position'}` : 'no games found'].filter(Boolean).join(', ')}</span><span className="side">Added {when(x.at)}</span></button></li>)}</ul></section>
      </>}
    </Page>
  )
}

function AddBook() {
  const [state, setState] = useState<{ name: string; n: number; all: number } | null>(null)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const add = async (files: File[]) => {
    setError('')
    for (const f of files) {
      setState({ name: f.name, n: 0, all: 0 })
      try { const { importPdf } = await import('../books/open.ts'); await importPdf(f, (n, all) => setState({ name: f.name, n, all })); touch() } catch (e) { setError(`${f.name}: ${e instanceof Error ? e.message : 'could not be read.'}`) }
    }
    setState(null)
  }
  return (
    <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...e.dataTransfer.files].filter((f) => /pdf$/i.test(f.name))) }}>
      <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = '' }} />
      {state ? <Busy>Reading {state.name}{state.all > 0 && `: page ${state.n} of ${state.all}`}</Busy> : <><button className="primary" onClick={() => input.current?.click()}><Upload size={16} aria-hidden /> Add a PDF book</button><span className="muted">or drop files here</span></>}
      {error && <p className="notice bad" role="alert">{error}</p>}
    </div>
  )
}

function AskBooks({ books, index, only }: { books: Book[]; index: ReturnType<typeof buildIndex>; only?: { book: string; from?: number; to?: number } }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<{ q: string; a: BookAnswer; more: Hit[] } | null>(null)
  const name = (id: string) => books.find((b) => b.id === id)?.title ?? 'Book'
  const run = (t: string) => { if (!t.trim()) return; const a = answer(index, t, only); setRes({ q: t, a, more: search(index, t, 10, only).filter((h) => !a.passages.some((p) => p.page === h.page && p.book === h.book)) }) }
  return (
    <section className="stack"><h2>{only ? 'Ask this book' : 'Ask your books'}</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); run(q) }}><label className="sr" htmlFor="bookq">Question or words to find</label><input id="bookq" style={{ flex: 1, minWidth: 220, width: 'auto' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: When should I trade queens?" /><button className="primary" disabled={!q.trim()}>Find</button></form>
      {res && <div className="stack" aria-live="polite">
        {!res.a.found ? <p className="notice">I could not find an answer to this in {only ? 'this book' : 'your books'}.{res.a.missing.length > 0 && ' Some of your words do not appear in the text at all.'} {res.more.length > 0 && 'These pages only touch on it:'}</p>
          : res.a.passages.map((p, i) => <blockquote key={i}><p>{p.quote}</p><footer><button className="link" onClick={() => go(`books/${p.book}/read/${p.page}`)}>{name(p.book)}, page {p.page}</button>{p.chapter && <span className="muted">, {p.chapter}</span>}</footer></blockquote>)}
        {res.more.length > 0 && <details className="more" open={!res.a.found}><summary>{res.a.found ? 'More pages about this' : 'Pages with some of these words'}</summary><ul className="list">{res.more.slice(0, 7).map((h, i) => <li key={i}><button className="item" onClick={() => go(`books/${h.book}/read/${h.page}`)}><b>Page {h.page}</b><span>{h.text.slice(0, 150)}…</span><span className="side">{only ? '' : name(h.book)}</span></button></li>)}</ul></details>}
        <p className="muted small">These are the book's own words. Nothing is added.</p>
        {res.a.found && <p className="notice"><b>Coach's note:</b> books give general advice. It fits many positions, but not all. Before you follow it, <button className="link" onClick={() => go('lab')}>check it on the analysis board</button>.</p>}
      </div>}
    </section>
  )
}

type Tab = 'chapters' | 'read' | 'games' | 'ideas' | 'cards'
function BookView({ b, books, pages, index, route }: { b: Book; books: Book[]; pages: BookPage[]; index: ReturnType<typeof buildIndex>; route: string[] }) {
  const tab = (['read', 'games', 'ideas', 'cards'].includes(route[0]) ? route[0] : 'chapters') as Tab
  const [sure, setSure] = useState(false)
  const to = (t: string) => go(`books/${b.id}/${t}`)
  return (
    <Page wide title={b.title} lead={[b.author, `${b.pages} pages`].filter(Boolean).join(', ')} actions={<><button onClick={() => setSure(true)}>Remove</button><button onClick={() => go('books')}>All books</button></>}>
      {b.empty > b.pages / 4 && <p className="notice">{b.empty} of {b.pages} pages have no readable text. They may be scanned pictures or diagrams.</p>}
      <Tabs label="Book view" value={tab} onChange={to} items={[['chapters', 'Chapters'], ['read', 'Read'], ['games', `Games (${b.lines.length})`], ['ideas', 'Ideas'], ['cards', 'Revision']]} />
      {tab === 'chapters' && <Chapters b={b} books={books} pages={pages} index={index} />}
      {tab === 'read' && <Reader b={b} pages={pages} n={Math.max(1, Math.min(b.pages, Number(route[1]) || 1))} />}
      {tab === 'games' && <Games b={b} start={Number(route[1]) || 0} />}
      {tab === 'ideas' && <Ideas b={b} books={books} />}
      {tab === 'cards' && <Cards b={b} pages={pages} />}
      {sure && <Confirm title={`Remove "${b.title}"?`} text="The book and its pages are removed from this app. The PDF file on your computer is not touched." yes="Remove" onYes={() => { void db.removeBook(b.id).then(() => { touch(); go('books') }) }} onClose={() => setSure(false)} />}
    </Page>
  )
}

function Chapters({ b, books, pages, index }: { b: Book; books: Book[]; pages: BookPage[]; index: ReturnType<typeof buildIndex> }) {
  const [open, setOpen] = useState<number | null>(null)
  const tops = b.chapters.filter((c) => c.level === 0)
  const list = tops.length ? tops : b.chapters
  const range = (i: number) => ({ from: list[i].page, to: Math.max(list[i].page, (list[i + 1]?.page ?? b.pages + 1) - 1) })
  return <div className="stack" style={{ gap: 28 }}>
    <AskBooks books={books} index={index} only={{ book: b.id }} />
    <section className="stack"><h2>Chapters</h2>
      {!list.length ? <p className="muted">No chapters could be found in this file. You can still read, search and ask.</p> : <>
        <p className="muted small">{b.chaptersFrom === 'outline' ? 'Taken from the bookmarks in the PDF.' : 'Guessed from the large headings, so check them against the book.'}</p>
        <ul className="list">{list.map((c, i) => { const r = range(i); return <li key={i}><button className="item" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}><b>{c.title}</b><span>Pages {r.from} to {r.to}</span></button>{open === i && <ChapterGuide b={b} pages={pages.filter((p) => p.page >= r.from && p.page <= r.to)} r={r} />}</li> })}</ul></>}
    </section></div>
}

/** What a chapter is about, built only from its own sentences. */
function ChapterGuide({ b, pages, r }: { b: Book; pages: BookPage[]; r: { from: number; to: number } }) {
  const ideas = Object.entries(b.concepts).map(([t, ps]) => ({ t, ps: ps.filter((n) => n >= r.from && n <= r.to) })).filter((x) => x.ps.length).sort((a, c) => c.ps.length - a.ps.length).slice(0, 6)
  const key = useMemo(() => keySentences(pages, ideas.map((i) => i.t)), [pages, ideas])
  const games = b.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.page >= r.from && l.page <= r.to)
  return <div className="prose guide">
    {key.length > 0 && <><h3>Key sentences</h3><ul>{key.map((k, i) => <li key={i}>{k.text} <button className="link small" onClick={() => go(`books/${b.id}/read/${k.page}`)}>page {k.page}</button></li>)}</ul></>}
    {ideas.length > 0 && <><h3>Chess ideas in this chapter</h3><ul>{ideas.map(({ t, ps }) => <li key={t}><b>{t}</b>: {GLOSSARY[t]} <span className="muted small">(meaning from this app; in the book on page {ps.slice(0, 4).join(', ')})</span></li>)}</ul></>}
    <div className="row"><button className="primary" onClick={() => go(`books/${b.id}/read/${r.from}`)}>Read the chapter</button>{games.length > 0 && <button onClick={() => go(`books/${b.id}/games/${games[0].i}`)}>Play through {games.length} game{games.length > 1 ? 's' : ''}</button>}</div>
  </div>
}
function keySentences(pages: BookPage[], words: string[]) {
  const all = pages.flatMap((p) => p.text.replace(/\n/g, ' ').split(/(?<=[.!?])\s+/).map((text) => ({ text: text.trim(), page: p.page }))).filter((s) => s.text.length > 45 && s.text.length < 240 && /^[A-Z"“]/.test(s.text) && !/\d\.\s?[KQRBNa-h]/.test(s.text))
  return all.map((s, i) => ({ ...s, i, v: words.filter((w) => s.text.toLowerCase().includes(w)).length * 2 + (/\b(always|never|must|should|important|remember|rule|principle|because|key)\b/i.test(s.text) ? 2 : 0) + (i < 3 ? 1 : 0) })).filter((s) => s.v >= 2).sort((a, b) => b.v - a.v || a.i - b.i).slice(0, 5).sort((a, b) => a.i - b.i)
}

function Reader({ b, pages, n }: { b: Book; pages: BookPage[]; n: number }) {
  const p = pages.find((x) => x.page === n)
  const at = (x: number) => go(`books/${b.id}/read/${x}`)
  const games = b.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.page === n)
  return <div className="stack">
    <div className="row"><button disabled={n <= 1} onClick={() => at(n - 1)}>Previous page</button><label className="row">Page <input style={{ width: 80 }} inputMode="numeric" key={n} defaultValue={n} onKeyDown={(e) => { if (e.key === 'Enter') at(Number(e.currentTarget.value) || n) }} onBlur={(e) => { const v = Number(e.currentTarget.value); if (v && v !== n) at(v) }} /> of {b.pages}</label><button disabled={n >= b.pages} onClick={() => at(n + 1)}>Next page</button>{p?.chapter && <span className="muted">{p.chapter}</span>}</div>
    {games.map(({ l, i }) => <button key={i} style={{ justifySelf: 'start' }} onClick={() => go(`books/${b.id}/games/${i}`)}>{l.san.length ? `Play through the game that starts here (${Math.ceil(l.san.length / 2)} moves)` : 'Set up the position from this page'}</button>)}
    <article className="book-page">{p?.text.trim() ? p.text.split(/\n(?=[A-Z0-9])/).map((t, i) => <p key={i}><Explained text={t.replace(/\n/g, ' ')} /></p>) : <p className="muted">This page has no readable text. It may be a picture.</p>}</article>
    <p className="muted small">Only the text is shown. Board diagrams that are pictures do not appear, so keep the PDF next to you.</p>
  </div>
}

function Games({ b, start }: { b: Book; start: number }) {
  const [i, setI] = useState(Math.min(start, Math.max(0, b.lines.length - 1)))
  const [at, setAt] = useState(0)
  const [guess, setGuess] = useState(false)
  const [slip, setSlip] = useState('')
  const l = b.lines[i]
  const steps = useMemo(() => { const c = l?.startFen ? new Chess(l.startFen) : new Chess(); return [{ fen: c.fen(), uci: '' }, ...(l?.san ?? []).map((s) => { const m = c.move(s); return { fen: c.fen(), uci: toUci(m) } })] }, [l])
  if (!l) return <Empty title="No games found in this book"><p>The app looks for moves such as "1. e4 e5 2. Nf3". Moves printed as pictures cannot be read.</p></Empty>
  const jump = (n: number) => { setAt(n); setSlip('') }
  const label = (x: typeof l) => (x.san.length ? x.san.slice(0, 6).map((s, k) => (k % 2 ? s : `${k / 2 + 1}. ${s}`)).join(' ') + (x.san.length > 6 ? ' …' : '') : 'A position')
  return <div className="study"><div className="hold">
    <Board fen={steps[at].fen} side="w" last={steps[at].uci} move={guess && at < l.san.length ? (steps[at].fen.split(' ')[1] as Color) : null} onMove={(u) => { if (u === steps[at + 1].uci) { sound('move'); jump(at + 1) } else setSlip('The book plays a different move here.') }} />
    <Stepper at={at} n={l.san.length} onGo={jump} extra={<button onClick={() => toLab({ title: b.title, fen: l.startFen, san: l.san, at, back: `books/${b.id}/games/${i}` })}>Ask the engine</button>} /></div>
    <div className="stack">
      <label className="field"><b>Game or position</b><select value={i} onChange={(e) => { setI(Number(e.target.value)); jump(0) }}>{b.lines.map((x, k) => <option key={k} value={k}>Page {x.page}: {label(x)}</option>)}</select></label>
      <p><button className="link" onClick={() => go(`books/${b.id}/read/${at ? l.pages[at - 1] : l.page}`)}>Read page {at ? l.pages[at - 1] : l.page}</button></p>
      {l.san.length > 0 && <label className="row"><input type="checkbox" checked={guess} onChange={(e) => { setGuess(e.target.checked); setSlip('') }} /> Let me guess the book's moves</label>}
      {slip && <p className="notice bad" role="status">{slip}</p>}
      {guess ? <p className="num">{l.san.slice(0, at).map((s, k) => (k % 2 ? s : `${k / 2 + 1}. ${s}`)).join(' ')}</p> : <div className="moves-inline">{l.san.map((s, k) => <span key={k}>{k % 2 === 0 && <em>{k / 2 + 1}.</em>}<button aria-current={at === k + 1} onClick={() => jump(k + 1)}>{s}</button></span>)}</div>}
      <p className="muted small">The moves were read from the text automatically and are all legal. Side lines in brackets are left out, so compare with the page if something looks odd.</p>
    </div></div>
}

function Ideas({ b, books }: { b: Book; books: Book[] }) {
  const xs = Object.entries(b.concepts).sort((a, c) => c[1].length - a[1].length)
  if (!xs.length) return <p className="muted">No known chess ideas were found in the text.</p>
  return <ul className="list">{xs.map(([t, ps]) => {
    const also = books.filter((x) => x.id !== b.id && x.concepts[t])
    const l = LESSONS.find((x) => x.title.toLowerCase().includes(t) || t.includes(x.title.toLowerCase().replace(/s$/, '')))
    return <li key={t} className="weak"><div><h3>{t[0].toUpperCase() + t.slice(1)}</h3><p>Pages {ps.slice(0, 14).map((n, i) => <span key={n}>{i > 0 && ', '}<button className="link" onClick={() => go(`books/${b.id}/read/${n}`)}>{n}</button></span>)}{ps.length > 14 && ' and more'}</p>
      {also.length > 0 && <p className="small">Also in: {also.map((x, i) => <span key={x.id}>{i > 0 && ', '}<button className="link" onClick={() => go(`books/${x.id}/read/${x.concepts[t][0]}`)}>{x.title}, page {x.concepts[t][0]}</button></span>)}</p>}</div>{l && <button onClick={() => go(`learn/${l.area}/${l.id}`)}>Lesson: {l.title}</button>}</li>
  })}</ul>
}

function Cards({ b, pages }: { b: Book; pages: BookPage[] }) {
  const saved = useStore((s) => s.profile.cards)
  const all = useMemo(() => revisionCards(b, pages), [b, pages])
  // The queue is fixed when the page opens, so answered cards do not jump around.
  const [queue] = useState(() => all.filter((c) => !saved[c.id] || saved[c.id].due <= Date.now()))
  const [i, setI] = useState(0)
  const [open, setOpen] = useState(false)
  const c = queue[i]
  if (!all.length) return <Empty title="No cards from this book"><p>Cards are made from sentences where the book itself explains a chess word. None were found.</p></Empty>
  if (!c) return <Empty title="All done for today"><p>{all.length} card{all.length > 1 ? 's come' : ' comes'} from this book. They return when it is time to repeat them.</p></Empty>
  const mark = (ok: boolean) => { recordCard(c.id, ok); setOpen(false); setI(i + 1) }
  return <div className="flash"><p className="muted">Card {i + 1} of {queue.length}. Which chess word is missing?</p><p className="big-text">{open ? c.back : c.front}</p>
    {open ? <><p>The word is <b>{c.term}</b>. <button className="link" onClick={() => go(`books/${b.id}/read/${c.page}`)}>Page {c.page}</button></p><div className="row"><button onClick={() => mark(false)}>I did not know it</button><button className="primary" onClick={() => mark(true)}>I knew it</button></div></> : <div><button className="primary" onClick={() => setOpen(true)}>Show the word</button></div>}</div>
}
