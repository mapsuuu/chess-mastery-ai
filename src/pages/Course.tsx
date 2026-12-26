// Learn an opening step by step: phases, variations, the reason for every move, and an opponent who changes moves.
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { endOf, nextSteps, pickReply, tell, treeOf, type Step } from '../coach/course.ts'
import { PHASES, type CourseLine, type PhaseId } from '../content/courses.ts'
import type { Opening } from '../content/openings.ts'
import { fenAfter, parseUci, toUci } from '../core/board.ts'
import type { Arrow, Color, Square } from '../core/types.ts'
import { recordCard, recordLesson, recordSkill } from '../store/record.ts'
import { useStore } from '../store/state.ts'
import { courseKey } from '../training/recommend.ts'
import { Board } from '../ui/Board.tsx'
import { cx, Explained, moveWords } from '../ui/bits.tsx'
import { AiButton, MoveReason, ReadAloud, spoken, VoiceSwitch } from '../ui/Coach.tsx'
import { sound } from '../ui/sound.ts'
import { hush, say } from '../ui/voice.ts'

const START = new Chess().fen()
const uciArrow = (uci: string, tone: Arrow['tone']): Arrow => ({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, tone })
interface Fork { step: Step; answer?: Step }
/** Everything the opponent may play here, each with your answer. */
export function forksAt(o: Opening, fen: string): Fork[] {
  return nextSteps(o, fen).map((step) => ({ step, answer: nextSteps(o, fenAfter(fen, [step.uci]))[0] }))
}

function Forks({ forks, now, onGo, draw }: { forks: Fork[]; now?: string; onGo: (f: Fork) => void; draw: (a: Arrow[] | null) => void }) {
  return <ul className="forks">{forks.map((f) => <li key={f.step.san}><button aria-current={f.step.san === now || undefined} onClick={() => onGo(f)}
    onPointerEnter={() => draw([uciArrow(f.step.uci, 'bad'), ...(f.answer ? [uciArrow(f.answer.uci, 'good')] : [])])} onPointerLeave={() => draw(null)} onFocus={() => draw([uciArrow(f.step.uci, 'bad'), ...(f.answer ? [uciArrow(f.answer.uci, 'good')] : [])])} onBlur={() => draw(null)}>
    <span>If they play <b className="bad-text">{f.step.san}</b></span>{f.answer && <span>you play <b className="good-text">{f.answer.san}</b></span>}</button></li>)}</ul>
}

// ------------------------------------------------------------------ step by step
export function Guided({ o, onPractise }: { o: Opening; onPractise: () => void }) {
  const lines = useMemo(() => treeOf(o).lines, [o])
  const done = useStore((s) => s.profile.lessons)
  const hints = useStore((s) => s.settings.hints)
  const [line, setLine] = useState<CourseLine>(() => lines.find((l) => !done[courseKey(o, l)]?.done) ?? lines[0])
  const [n, setN] = useState(() => (line.phase === 3 ? o.moves.length : 0))
  const [slip, setSlip] = useState('')
  const [peek, setPeek] = useState<Arrow[] | null>(null)
  const me = o.side as Color
  const fens = useMemo(() => { const c = new Chess(); return [{ fen: START, uci: '' }, ...line.moves.map((m) => { const x = c.move(m); return { fen: c.fen(), uci: toUci(x) } })] }, [line])
  const fen = fens[n].fen
  const end = n === line.moves.length
  const turn = fen.split(' ')[1] as Color
  const told = useMemo(() => (n ? tell(fens[n - 1].fen, fens[n].uci, me, line.notes[n]) : null), [fens, n, me, line])
  const mineLast = turn !== me
  const next = end ? null : { san: line.moves[n], uci: fens[n + 1].uci }
  const forks = useMemo(() => (mineLast && n ? forksAt(o, fen) : []), [o, fen, mineLast, n])
  const index = lines.indexOf(line)
  const nextLine = lines[index + 1]

  useEffect(() => () => hush(), [])
  const goTo = (l: CourseLine, at: number) => {
    setLine(l); setN(at); setSlip(''); setPeek(null)
    if (at < 1) { hush(); return }
    const c = new Chess(); let before = START; let uci = ''
    for (const m of l.moves.slice(0, at)) { before = c.fen(); uci = toUci(c.move(m)) }
    say(spoken((before.split(' ')[1] as Color) === me ? 'You play' : 'They play', l.moves[at - 1], tell(before, uci, me, l.notes[at])) + (at === l.moves.length ? ` The plan now: ${l.plan}` : ''))
    if (at === l.moves.length) recordLesson(courseKey(o, l), { done: true })
  }
  const step = () => { if (!end) { sound('move'); goTo(line, n + 1) } }
  const open = (l: CourseLine) => goTo(l, l.phase === 3 ? o.moves.length : 0)
  const onMove = (uci: string) => {
    if (next && uci === next.uci) return step()
    setSlip(`${new Chess(fen).move(parseUci(uci)).san} is not the move in this lesson. Try again, or press "AI move".`)
  }
  const top = useRef<HTMLDivElement>(null)
  const branch = (f: Fork) => {
    // On a phone the list is below the board, so bring the board back into view.
    top.current?.scrollIntoView({ block: 'nearest' })
    if (next && f.step.san === next.san) return step()
    // Continue in the lesson that teaches this answer, at the same place.
    const here = [...line.moves.slice(0, n), f.step.san]
    const l = lines.find((x) => here.every((m, i) => x.moves[i] === m)) ?? f.step.line
    sound('move'); goTo(l, l === f.step.line ? f.step.ply + 1 : n + 1)
  }
  return (
    <div className="study course">
      <div className="hold" ref={top}>
        <Board fen={fen} side={me} move={turn === me && !end ? me : null} onMove={onMove} hints={hints} last={fens[n].uci} arrows={peek ?? told?.arrows ?? []} marks={peek ? [] : told?.marks ?? []} />
        <div className="row stepbar">
          <button className="icon" aria-label="Back one move" disabled={!n} onClick={() => goTo(line, n - 1)}><ChevronLeft size={20} /></button>
          {end ? <button className="primary grow" onClick={() => (nextLine ? open(nextLine) : onPractise())}>{nextLine ? 'Next lesson' : 'Practise it all'}</button>
            : turn === me ? <AiButton onClick={step} /> : <button className="primary grow" onClick={step}>Next step <ChevronRight size={18} aria-hidden /></button>}
          <button className="icon" aria-label="Start this lesson again" onClick={() => goTo(line, 0)}><RotateCcw size={17} /></button>
          <VoiceSwitch />
        </div>
        <p className="muted small">{end ? 'This lesson is finished.' : turn === me ? 'Your turn. Move the piece yourself, or let the AI play and explain it.' : 'Press "Next step" to see what they play.'}</p>
      </div>
      <div className="stack">
        <div><p className="muted small">Phase {line.phase} of 3: {PHASES[line.phase].name}</p><h2>{line.name}</h2></div>
        {slip && <p className="notice bad" role="status">{slip}</p>}
        <div aria-live="polite" className="stack">
          {!told ? <p className="notice"><span><Explained text={line.phase === 2 ? `Here your opponent leaves the main line. ${line.plan}` : o.what} /></span></p>
            : <MoveReason who={mineLast ? 'You play' : 'They play'} san={line.moves[n - 1]} told={told} book={<>Move {Math.ceil(n / 2)} in the {o.name} book.</>} />}
          {end && <div className="notice good"><b>{line.phase === 3 ? 'Your plan from here' : 'What to do next'}</b><span><Explained text={line.plan} /></span><ReadAloud text={line.plan} /></div>}
        </div>
        {forks.length > 0 && <section className="stack" style={{ gap: 8 }}><h3>{forks.length > 1 ? 'What can they play now?' : 'What comes next?'}</h3><Forks forks={forks} now={next?.san} onGo={branch} draw={setPeek} />{forks.length > 1 && <p className="muted small">Red is their move, green is your answer. Press one to learn it.</p>}</section>}
        <Lessons o={o} lines={lines} now={line} onOpen={open} />
      </div>
    </div>
  )
}

function Lessons({ o, lines, now, onOpen }: { o: Opening; lines: CourseLine[]; now: CourseLine; onOpen: (l: CourseLine) => void }) {
  const done = useStore((s) => s.profile.lessons)
  return <div className="phases">{([1, 2, 3] as PhaseId[]).map((ph) => { const xs = lines.filter((l) => l.phase === ph); const d = xs.filter((l) => done[courseKey(o, l)]?.done).length
    return xs.length > 0 && <details key={`${ph}${ph === now.phase}`} open={ph === now.phase}><summary><b>Phase {ph}: {PHASES[ph].name}</b> <span className="muted small">{d} of {xs.length} done</span></summary><p className="muted small">{PHASES[ph].about}</p>
      <ul>{xs.map((l) => <li key={l.id}><button className={cx('quiet', done[courseKey(o, l)]?.done && 'done')} aria-current={l === now || undefined} onClick={() => onOpen(l)}>{l.phase === 1 ? 'The main line' : l.name}</button></li>)}</ul></details> })}</div>
}

// ------------------------------------------------------------------ the opponent changes moves
export function Varied({ o, onPlayOn }: { o: Opening; onPlayOn: (moves: string[]) => void }) {
  const me = o.side as Color
  const hints = useStore((s) => s.settings.hints)
  const [path, setPath] = useState<string[]>([])
  const [slip, setSlip] = useState('')
  const [slips, setSlips] = useState(0)
  const [peek, setPeek] = useState<Arrow[] | null>(null)
  const seen = useRef(new Map<string, Record<string, number>>())
  const saved = useRef(false)
  const steps = useMemo(() => { const c = new Chess(); return path.map((uci) => { const before = c.fen(); const known = nextSteps(o, before).find((s) => s.uci === uci); const m = c.move(parseUci(uci)); return { before, uci, san: m.san, note: known?.note } }) }, [path, o])
  const fen = useMemo(() => fenAfter(START, path), [path])
  const options = useMemo(() => nextSteps(o, fen), [o, fen])
  const over = !options.length
  const turn = fen.split(' ')[1] as Color
  const finished = over ? endOf(o, fen) : undefined

  useEffect(() => () => hush(), [])
  const talk = (before: string, uci: string, note?: string) => { const t = tell(before, uci, me, note); say(spoken(before.split(' ')[1] === me ? 'You play' : 'They play', new Chess(before).move(parseUci(uci)).san, t)) }
  useEffect(() => {
    if (over) { if (!saved.current && path.length) { saved.current = true; recordCard(`op:${o.id}`, slips < 2); recordSkill('opening', slips < 2) } return }
    if (turn === me) return
    const id = setTimeout(() => {
      const had = seen.current.get(fen) ?? {}
      const pick = pickReply(options, had)
      seen.current.set(fen, { ...had, [pick.san]: (had[pick.san] ?? 0) + 1 })
      sound('move'); setPath((p) => [...p, pick.uci]); talk(fen, pick.uci, pick.note)
    }, 700)
    return () => clearTimeout(id)
    // Only the position decides when the opponent moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen])
  const onMove = (uci: string) => {
    const s = options.find((x) => x.uci === uci)
    if (!s) { setSlips(slips + 1); setSlip(`${new Chess(fen).move(parseUci(uci)).san} is not the answer from this course. Look again, or press "AI move".`); return }
    setSlip(''); setPeek(null); sound('move'); setPath([...path, uci])
  }
  const ai = () => { const s = options[0]; setSlips(slips + 1); setSlip(''); setPeek(null); sound('move'); setPath([...path, s.uci]); talk(fen, s.uci, s.note) }
  const back = () => { hush(); setSlip(''); saved.current = false; let k = path.length - 1; while (k > 0 && (k % 2 === 0 ? 'w' : 'b') !== me) k--; setPath(path.slice(0, Math.max(0, k))) }
  const again = () => { hush(); setPath([]); setSlip(''); setSlips(0); saved.current = false }
  const last = steps.at(-1); const mine = steps.findLast((s) => s.before.split(' ')[1] === me)
  const lastTold = last && tell(last.before, last.uci, me, last.note)
  return (
    <div className="study course">
      <div className="hold">
        <Board fen={fen} side={me} move={turn === me && !over ? me : null} onMove={onMove} hints={hints} last={last?.uci} arrows={peek ?? lastTold?.arrows ?? []} marks={peek ? [] : lastTold?.marks ?? []} />
        <div className="row stepbar"><button onClick={back} disabled={path.length < (me === 'w' ? 1 : 2)}><ChevronLeft size={18} aria-hidden /> Back</button>
          {over ? <button className="primary grow" onClick={again}>Another variation</button> : <AiButton onClick={ai} disabled={turn !== me} />}
          <VoiceSwitch /></div>
        <p className="muted small">Go back and play your move again: your opponent then tries another answer.</p>
      </div>
      <div className="stack" aria-live="polite">
        <h2>{over ? (slips ? 'You reached the end of this line' : 'Perfect. You knew every move.') : turn === me ? (path.length ? 'What do you play now?' : 'You start. Play the first move.') : 'Your opponent is choosing…'}</h2>
        {slip && <p className="notice bad" role="status">{slip}</p>}
        {last && lastTold && last !== mine && <MoveReason who="They play" san={last.san} told={lastTold} />}
        {mine && <MoveReason who="You play" san={mine.san} told={tell(mine.before, mine.uci, me, mine.note)} book={<>From the {o.name} book.</>} />}
        {over && <><div className="notice good"><b>The opening is over. Your plan:</b><span><Explained text={finished?.plan ?? o.goal} /></span></div>
          <div className="row"><button className="primary" onClick={() => onPlayOn(path)}>Play on against the computer</button><button onClick={again}>Another variation</button></div></>}
        {steps.length > 0 && <p className="num muted small">{steps.map((s, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${s.san}`).join(' ')}</p>}
        {!path.length && me === 'w' && <p>Your opponent chooses a different variation each time. Every mistake is only a try, so be brave.</p>}
        {last && turn === me && !over && <p className="muted small">In words: {moveWords(last.san)}. What does this move want?</p>}
      </div>
    </div>
  )
}
