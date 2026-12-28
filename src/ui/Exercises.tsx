// Everything you can solve: puzzles, "tap the square", choices, single moves and play-it-out positions.
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { assessMove, purposes, type Assessment } from '../coach/assess.ts'
import type { Task } from '../content/lessons.ts'
import { balance, fenAfter, parseUci, sideName, toUci, VALUE } from '../core/board.ts'
import { cpFor } from '../core/score.ts'
import type { Claim, Color, Mark, Square } from '../core/types.ts'
import { coachEngine } from '../engine/browser.ts'
import { Cancelled } from '../engine/engine.ts'
import { recordPuzzle } from '../store/record.ts'
import { useStore } from '../store/state.ts'
import { check, playerColor, start, THEMES } from '../training/puzzles.ts'
import type { Puzzle } from '../training/review.ts'
import { Board } from './Board.tsx'
import { Busy, cx, Explained, moveWords } from './bits.tsx'
import { Claims, LineBar, NOTHING, useLine, type Drawing } from './Claims.tsx'
import { sound } from './sound.ts'
import { AiButton, MoveReason, spoken } from './Coach.tsx'
import { say } from './voice.ts'
import { tell, type Told } from '../coach/course.ts'

export type Exercise = { kind: 'puzzle'; puzzle: Puzzle; mode?: 'move' | 'choose' | 'blind'; /** Does not say what kind of idea it is. */ plain?: boolean } | { kind: 'task'; task: Task; id?: string }
type Done = (ok: boolean) => void

function Frame({ board, children, below, id }: { id?: string; board: ReactNode; children: ReactNode; below?: ReactNode }) {
  return <div className="study" data-puzzle={id}><div className="hold">{board}{below}</div><div className="stack">{children}</div></div>
}

export function ExerciseView({ x, onDone, next }: { x: Exercise; onDone: Done; next?: ReactNode }) {
  const once = useRef(false)
  const done: Done = (ok) => { if (!once.current) { once.current = true; sound(ok ? 'good' : 'warn'); onDone(ok) } }
  if (x.kind === 'puzzle') return <PuzzleView puzzle={x.puzzle} mode={x.mode ?? 'move'} plain={x.plain} onDone={done} next={next} />
  const t = x.task
  if (t.type === 'square') return <SquareView t={t} onDone={done} next={next} />
  if (t.type === 'choice') return <ChoiceView t={t} onDone={done} next={next} />
  if (t.type === 'move') return <MoveView t={t} onDone={done} next={next} />
  return <PlayOut t={t} onDone={done} next={next} />
}

// ------------------------------------------------------------------ puzzles
function PuzzleView({ puzzle, mode, plain, onDone, next }: { puzzle: Puzzle; plain?: boolean; mode: 'move' | 'choose' | 'blind'; onDone: Done; next?: ReactNode }) {
  const s0 = useMemo(() => start(puzzle), [puzzle])
  const me = playerColor(puzzle)
  const hints = useStore((s) => s.settings.hints)
  const first = useMemo(() => (s0.intro ? fenAfter(s0.fen, [s0.intro]) : s0.fen), [s0])
  const [ready, setReady] = useState(!s0.intro)
  const [step, setStep] = useState(0)
  const [state, setState] = useState<'play' | 'solved' | 'shown'>('play')
  const [slip, setSlip] = useState<{ san: string; a: Assessment | null } | null>(null)
  const [missed, setMissed] = useState(false)
  const [hint, setHint] = useState(false)
  const [ai, setAi] = useState<{ san: string; told: Told } | null>(null)
  const [drawing, setDrawing] = useState<Drawing>(NOTHING)
  const line = useLine()
  const t0 = useRef(performance.now())
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => { if (ready) { t0.current = performance.now(); return } const id = setTimeout(() => { setReady(true); sound('move') }, 700); return () => clearTimeout(id) }, [ready])

  const fen = ready ? fenAfter(first, s0.solution.slice(0, step)) : s0.fen
  const over = state !== 'play'
  const finish = (ok: boolean) => { recordPuzzle(puzzle, ok, Math.round(performance.now() - t0.current)); onDone(ok) }
  const miss = () => { if (!missed) { setMissed(true); finish(false) } }

  const onMove = (uci: string, helping = false) => {
    if (over || !ready) return
    const v = check(fen, s0.solution, step, uci)
    if (v === 'wrong') {
      const san = new Chess(fen).move(parseUci(uci)).san
      setSlip({ san, a: null }); miss()
      void assessMove(coachEngine, fen, uci, { depth: 12 }).then((a) => alive.current && setSlip((x) => (x?.san === san ? { san, a } : x))).catch(() => {})
      return
    }
    setSlip(null); setHint(false); setAi(null); sound('move')
    if (v === 'solved') { setStep(step + 1); setState('solved'); if (!missed) finish(true); return }
    setStep(step + 1)
    setTimeout(() => { if (alive.current) { setStep(step + 2); setDrawing(NOTHING); sound('move') } }, mode === 'blind' ? 60 : helping ? 1200 : 480)
  }
  /** Plays the next right move and says why. The puzzle then counts as not solved alone. */
  const aiMove = () => { const uci = s0.solution[step]; const san = sanLine(fen, [uci])[0]; const told = tell(fen, uci, me); miss(); onMove(uci, true); setAi({ san, told }); setDrawing(told); say(spoken('AI played', san, told)) }
  const reveal = () => { miss(); setState('shown'); setSlip(null); line.open({ fen: first, san: sanLine(first, s0.solution) }) }
  const myTurn = ready && step % 2 === 0 && !over
  const goal = plain ? 'Find the best move.' : goalOf(puzzle)
  const hintSq = s0.solution[step]?.slice(0, 2) as Square | undefined
  const marks: Mark[] = hint && hintSq && myTurn ? [{ square: hintSq, tone: 'good' }] : []
  const boardFen = line.view?.fen ?? (mode === 'blind' && !over ? first : fen)
  const last = line.view ? line.view.uci : mode === 'blind' && !over ? s0.intro : step ? s0.solution[step - 1] : ready ? s0.intro : null
  const options = useMemo(() => (mode === 'choose' ? fourMoves(first, s0.solution[0]) : []), [mode, first, s0])
  const blind = mode === 'blind' && !over

  return (
    <Frame id={puzzle.id} board={<Board fen={boardFen} side={me} move={myTurn && mode === 'move' && !line.line ? me : null} onMove={onMove} last={last} hints={hints} marks={line.view ? [] : [...marks, ...drawing.marks]} arrows={line.view ? [] : drawing.arrows} />} below={line.line ? <LineBar v={line} back="Back to the puzzle" /> : undefined}>
      <h2>{over ? (state === 'solved' ? (missed ? 'You found it in the end' : 'Correct!') : 'The solution') : !ready ? `${sideName(me === 'w' ? 'b' : 'w')} plays first. Watch the move.` : `${sideName(me)} to move. ${goal}`}</h2>
      {puzzle.own && <p className="muted">This position is from one of your own games.</p>}
      {!over && mode === 'choose' && <><p>Four moves to think about. Only one is right.</p><div className="options">{options.map((o) => <button key={o.uci} onClick={() => onMove(o.uci)} onPointerEnter={() => setDrawing({ arrows: [{ from: o.uci.slice(0, 2) as Square, to: o.uci.slice(2, 4) as Square, tone: 'info' }], marks: [] })} onPointerLeave={() => setDrawing(NOTHING)}><b>{o.san}</b><span className="muted">{moveWords(o.san)}</span></button>)}</div></>}
      {blind && <BlindMoves key={step} fen={fen} played={sanLine(first, s0.solution.slice(0, step))} ready={myTurn} onMove={onMove} />}
      {!over && step > 0 && mode !== 'blind' && <p className="notice good">Yes. {step % 2 === 0 ? 'Now find the next move.' : ''}</p>}
      {slip && <div className="notice bad" role="status"><p><b>{slip.san} is not the answer.</b> {slip.a ? (slip.a.severity === 'none' ? 'It is not a bad move, but there is something much stronger.' : `${slip.a.headline}.`) : ''}</p>{slip.a && slip.a.severity !== 'none' && <Claims claims={slip.a.claims.filter((c) => !/leads to checkmate|wins \d/.test(c.text)).slice(0, 1)} plain draw={setDrawing} />}<p>Try again.</p></div>}
      {ai && <MoveReason who="AI played" san={ai.san} told={ai.told} />}
      {!over ? <div className="row">{mode === 'move' && <AiButton onClick={aiMove} disabled={!myTurn || !!line.line} />}{mode === 'move' && <button onClick={() => { setHint(true); miss() }} disabled={!myTurn || hint}>Show which piece</button>}<button onClick={reveal} disabled={!ready}>Show the solution</button></div> : <>
        <Why fen={first} solution={s0.solution} themes={puzzle.themes} draw={setDrawing} />
        <div className="row">{next}<button onClick={() => line.open({ fen: first, san: sanLine(first, s0.solution) })}>Play the solution again</button></div>
        {missed && <p className="muted small">This one will come back in a day or more, so you can try again.</p>}
      </>}
    </Frame>
  )
}
const sanLine = (fen: string, uci: string[]) => { const c = new Chess(fen); return uci.map((u) => c.move(parseUci(u)).san) }
function goalOf(p: Puzzle): string {
  for (const [t, g] of [['mateIn1', 'Give checkmate in one move.'], ['mateIn2', 'Find checkmate in two moves.'], ['mateIn3', 'Find checkmate in three moves.'], ['defensiveMove', 'Find the move that holds.'], ['quietMove', 'Find the strong quiet move.']]) if (p.themes.includes(t)) return g
  return p.own ? 'Find a better move than you played.' : 'Find the best move.'
}
/** The right move and three others that look natural: captures, checks and central moves first. */
function fourMoves(fen: string, right: string) {
  const c = new Chess(fen)
  const all = c.moves({ verbose: true }).map((m) => ({ uci: toUci(m), san: m.san, v: (m.captured ? VALUE[m.captured] : 0) + (/[+]/.test(m.san) ? 3 : 0) + (/[cdef][3-6]/.test(m.to) ? 1 : 0), mate: m.san.endsWith('#') }))
  const good = all.find((m) => m.uci === right)!
  return [good, ...all.filter((m) => m.uci !== right && !m.mate).sort((a, b) => b.v - a.v || (a.uci < b.uci ? -1 : 1)).slice(0, 3)].sort((a, b) => (a.uci < b.uci ? -1 : 1))
}
function BlindMoves({ fen, played, ready, onMove }: { fen: string; played: string[]; ready: boolean; onMove: (u: string) => void }) {
  const [pick, setPick] = useState('')
  const moves = useMemo(() => new Chess(fen).moves({ verbose: true }).map((m) => ({ uci: toUci(m), san: m.san })).sort((a, b) => a.san.localeCompare(b.san)), [fen])
  return <>
    <p>The pieces stay where they are. See the moves in your mind, and choose each one from the list.</p>
    {played.length > 0 && <p>Played so far: <b>{played.join(' ')}</b></p>}
    <form className="row" onSubmit={(e) => { e.preventDefault(); if (pick) onMove(pick) }}><label className="sr" htmlFor="blind">Your move</label><select id="blind" style={{ width: 'auto' }} value={pick} disabled={!ready} onChange={(e) => setPick(e.target.value)}><option value="">Choose a move</option>{ready && moves.map((m) => <option key={m.uci} value={m.uci}>{m.san}</option>)}</select><button className="primary" disabled={!pick || !ready}>Play it</button></form>
  </>
}
function Why({ fen, solution, themes, draw }: { fen: string; solution: string[]; themes: string[]; draw: (d: Drawing) => void }) {
  const claims = useMemo(() => {
    const out: Claim[] = []
    let f = fen
    for (let i = 0; i < solution.length; i++) {
      if (i % 2 === 0) { const p = purposes(f, solution[i])[0]; const san = sanLine(f, [solution[i]])[0]; if (p) out.push({ ...p, text: p.text.startsWith(san) ? p.text : `${san}: ${p.text}`, arrows: i ? undefined : p.arrows, marks: i ? undefined : p.marks }) }
      f = fenAfter(f, [solution[i]])
    }
    const me = new Chess(fen).turn()
    const gain = balance(new Chess(f), me) - balance(new Chess(fen), me)
    if (new Chess(f).isCheckmate()) out.push({ kind: 'fact', text: 'It ends in checkmate.' })
    else if (gain > 0) out.push({ kind: 'fact', text: `At the end you are ${gain} point${gain > 1 ? 's' : ''} of material better off than at the start.` })
    return out
  }, [fen, solution])
  const names = themes.flatMap((t) => THEMES[t] ?? [])
  return <><Claims claims={claims} draw={draw} />{names.length > 0 && <p className="muted small">Ideas in this puzzle: {names.join(', ')}.</p>}</>
}

// ------------------------------------------------------------------ tasks
const sideOf = (fen: string) => fen.split(' ')[1] as Color
function SquareView({ t, onDone, next }: { t: Extract<Task, { type: 'square' }>; onDone: Done; next?: ReactNode }) {
  const [tap, setTap] = useState<Square | null>(null)
  const ok = tap && t.answer.includes(tap)
  const marks: Mark[] = tap ? [...t.answer.map((square) => ({ square, tone: 'good' as const })), ...(ok ? [] : [{ square: tap, tone: 'bad' as const }])] : []
  return <Frame board={<Board fen={t.fen} side={sideOf(t.fen)} onSquare={(s) => { if (!tap) { setTap(s); onDone(t.answer.includes(s)) } }} marks={tap ? [...(t.show?.marks ?? []).filter((m) => !marks.some((x) => x.square === m.square)), ...marks] : marks} arrows={tap ? t.show?.arrows : undefined} label={t.ask} />}>
    <h2>{t.ask}</h2>{tap && <><p className={cx('notice', ok ? 'good' : 'bad')} role="status"><b>{ok ? 'Yes, that is it.' : `Not ${tap}.`}</b><span><Explained text={t.explain} /></span></p><div className="row">{next}</div></>}</Frame>
}
function ChoiceView({ t, onDone, next }: { t: Extract<Task, { type: 'choice' }>; onDone: Done; next?: ReactNode }) {
  const [n, setN] = useState<number | null>(null)
  // The right answer is moved around, so it is not always the first one.
  const order = useMemo(() => t.options.map((_, i) => i).sort((a, b) => ((a * 7 + t.ask.length) % 5) - ((b * 7 + t.ask.length) % 5)), [t])
  return <Frame board={<Board fen={t.fen} side={sideOf(t.fen)} marks={n === null ? t.marks : [...(t.marks ?? []), ...(t.show?.marks ?? [])]} arrows={n === null ? undefined : t.show?.arrows} />}>
    <h2>{t.ask}</h2><div className="options">{order.map((i) => <button key={i} disabled={n !== null && i !== n && i !== t.answer} className={n === null ? undefined : i === t.answer ? 'right' : i === n ? 'wrong' : undefined} onClick={() => { if (n === null) { setN(i); onDone(i === t.answer) } }}>{t.options[i]}</button>)}</div>
    {n !== null && <><p className={cx('notice', n === t.answer ? 'good' : 'bad')} role="status"><b>{n === t.answer ? 'Right.' : 'Not quite.'}</b><span><Explained text={t.explain} /></span></p><div className="row">{next}</div></>}</Frame>
}
function MoveView({ t, onDone, next }: { t: Extract<Task, { type: 'move' }>; onDone: Done; next?: ReactNode }) {
  const [fen, setFen] = useState(t.fen)
  const [last, setLast] = useState<string | null>(null)
  const [state, setState] = useState<'play' | 'checking' | 'ok' | 'shown'>('play')
  const [slip, setSlip] = useState('')
  const show = () => { onDone(false); const m = new Chess(t.fen).move(t.answer[0]); setFen(fenAfter(t.fen, [t.answer[0]])); setLast(toUci(m)); setState('shown'); say(`${m.san}. ${t.explain}`) }
  const move = async (uci: string) => {
    const san = new Chess(t.fen).move(parseUci(uci)).san
    const good = () => { setFen(fenAfter(t.fen, [uci])); setLast(uci); setState('ok'); setSlip(''); onDone(true) }
    if (t.answer.includes(san) || san.endsWith('#')) return good()
    setState('checking')
    // Another move may be just as strong; the engine decides, not the answer list.
    const a = await assessMove(coachEngine, t.fen, uci, { depth: 14 }).catch(() => null)
    if (a && a.loss < 1.5) return good()
    setState('play'); setSlip(`${san} is not the strongest move.${a && a.severity !== 'none' ? ` ${a.headline}.` : ''}`); onDone(false)
  }
  const over = state === 'ok' || state === 'shown'
  return <Frame board={<Board fen={fen} side={sideOf(t.fen)} move={state === 'play' ? sideOf(t.fen) : null} onMove={(u) => void move(u)} last={last} arrows={over ? t.show?.arrows : undefined} marks={over ? t.show?.marks : undefined} />}>
    <h2>{t.ask}</h2>{state === 'checking' && <Busy>Checking your move</Busy>}{slip && !over && <p className="notice bad" role="status">{slip} Try again.</p>}
    {over ? <><p className="notice good" role="status"><b>{state === 'ok' ? 'Well done.' : `The move is ${t.answer[0]}.`}</b><span><Explained text={t.explain} /></span></p><div className="row">{next}</div></> : <div className="row"><AiButton onClick={show} /></div>}</Frame>
}

/** Play a position to the end against Stockfish. */
function PlayOut({ t, onDone, next }: { t: Extract<Task, { type: 'play' }>; onDone: Done; next?: ReactNode }) {
  const me = sideOf(t.fen)
  const [moves, setMoves] = useState<string[]>([])
  const [slip, setSlip] = useState<string | null>(null)
  const [state, setState] = useState<'play' | 'ok' | 'fail'>('play')
  const [error, setError] = useState('')
  const fen = useMemo(() => fenAfter(t.fen, moves), [t, moves])
  const c = useMemo(() => new Chess(fen), [fen])
  const mateLesson = !new Chess(t.fen).board().flat().some((p) => p?.type === 'p' && p.color === me)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (state !== 'play') return
    const replay = new Chess(t.fen); for (const u of moves) replay.move(parseUci(u))
    const end = (ok: boolean) => { setState(ok ? 'ok' : 'fail'); onDone(ok) }
    if (replay.isCheckmate()) return end(replay.turn() !== me)
    if (replay.isDraw()) return end(t.goal === 'draw')
    if (c.turn() === me) return
    const stop = new AbortController()
    void coachEngine.analyse(fen, { depth: 15, signal: stop.signal }).then((a) => {
      if (stop.signal.aborted) return
      const cp = cpFor(a.lines[0].score, me)
      const mine = moves.length ? Math.ceil(moves.length / 2) : 0
      const queened = moves.some((u, i) => i % 2 === 0 && u.length === 5)
      if (t.goal === 'win' && cp < 150) { setSlip('That lets the win slip away. Take it back and look for another move.'); return }
      if (t.goal === 'draw' && cp < -300) { setSlip('Now your opponent is winning. Take it back and try another move.'); return }
      if (t.goal === 'win' && !mateLesson && queened && cp > 500) return end(true)
      if (t.goal === 'draw' && mine >= 12 && cp > -200) return end(true)
      setTimeout(() => { if (!stop.signal.aborted) { setMoves((m) => [...m, a.lines[0].uci[0]]); sound('move') } }, 350)
    }).catch((e) => { if (!(e instanceof Cancelled)) setError('The chess engine had a problem.') })
    return () => stop.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves, state, tries])
  /** The engine plays your next move and says why. A position finished with help is not counted as your own. */
  const [thinking, setThinking] = useState(false); const [ai, setAi] = useState<{ san: string; told: Told; n: number } | null>(null)
  const aiMove = async () => {
    setThinking(true)
    const a = await coachEngine.analyse(fen, { depth: 16, urgent: true }).catch(() => null); setThinking(false)
    const uci = a?.lines[0]?.uci[0]; if (!uci) return
    const told = tell(fen, uci, me); const san = a!.lines[0].san[0]
    onDone(false); setAi({ san, told, n: moves.length }); setMoves([...moves, uci]); sound('move'); say(spoken('AI played', san, told))
  }
  const reset = () => { setMoves([]); setSlip(null); setAi(null); setState('play') }
  return <Frame board={<Board fen={fen} side={me} move={state === 'play' && !slip ? me : null} onMove={(u) => setMoves([...moves, u])} last={moves.at(-1)} arrows={ai && moves.length === ai.n + 1 ? ai.told.arrows : undefined} />}>
    <h2>{t.ask}</h2><p className="muted">You play {sideName(me)} against Stockfish. {t.goal === 'win' ? (mateLesson ? 'The goal is checkmate.' : 'The goal is a winning queen or checkmate.') : 'The goal is to hold the draw for twelve moves.'}</p>
    <p>Your moves so far: {Math.ceil(moves.length / 2)}</p>
    {error && <div className="notice bad"><p>{error}</p><button onClick={() => { setError(''); setTries(tries + 1) }}>Try again</button></div>}
    {slip && <div className="notice bad" role="status"><p>{slip}</p><button onClick={() => { setMoves(moves.slice(0, -1)); setSlip(null) }}>Take it back</button></div>}
    {ai && moves.length - ai.n <= 2 && <MoveReason who="AI played" san={ai.san} told={ai.told} />}
    {state === 'ok' && <p className="notice good" role="status"><b>{ai ? 'Finished, with help from the AI.' : 'You did it.'}</b><span><Explained text={t.explain} /></span></p>}
    {state === 'fail' && <p className="notice bad" role="status"><b>{c.isStalemate() ? 'Stalemate! That is a draw.' : 'Not this time.'}</b><span><Explained text={t.explain} /></span></p>}
    <div className="row">{state === 'play' && <AiButton onClick={() => void aiMove()} disabled={thinking || !!slip || c.turn() !== me} />}{state !== 'play' && next}<button onClick={reset}>Start again</button>{state === 'play' && <button onClick={() => { setState('fail'); onDone(false) }}>Give up</button>}</div>
  </Frame>
}

// ------------------------------------------------------------------ series
export function Series({ items, onFinish, finish, onEach }: { items: Exercise[]; onFinish?: (right: number) => void; finish?: (right: number) => ReactNode; onEach?: (i: number, ok: boolean) => void }) {
  const [i, setI] = useState(0)
  const [res, setRes] = useState<boolean[]>([])
  if (!items.length) return <p className="muted">There is nothing to practise here yet.</p>
  const right = res.filter(Boolean).length
  if (i >= items.length) return <div className="stack"><h2>{right} of {items.length} right at the first try</h2>{finish?.(right)}</div>
  const lastOne = i === items.length - 1
  return (
    <div className="stack">
      <p className="muted" aria-live="polite">Exercise {i + 1} of {items.length}</p>
      <ExerciseView key={i} x={items[i]} onDone={(ok) => { setRes((r) => { const n = [...r]; n[i] = ok; return n }); onEach?.(i, ok) }}
        next={<button className="primary" autoFocus onClick={() => { setI(i + 1); if (lastOne) onFinish?.(right) }}>{lastOne ? 'Finish' : 'Next'}</button>} />
    </div>
  )
}
