// "Think it through": one position, five small steps, from looking to using the idea somewhere else.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { PLANS, type Plan } from '../content/plans.ts'
import { drawFacts } from '../content/plan-facts.ts'
import type { Task } from '../content/lessons.ts'
import { toUci } from '../core/board.ts'
import type { Color, Square } from '../core/types.ts'
import { recordCard, recordLesson, recordSkill } from '../store/record.ts'
import { useStore } from '../store/state.ts'
import { Chess } from 'chess.js'
import { Board } from '../ui/Board.tsx'
import { cx, Explained, go, moveWords, Page } from '../ui/bits.tsx'
import { LineBar, useLine } from '../ui/Claims.tsx'
import { ExerciseView } from '../ui/Exercises.tsx'

const STEPS = ['Look', 'Why?', 'Compare', 'Their answer', 'When it fails', 'Your turn'] as const
const LAST = STEPS.length - 1
const LEGEND = 'Blue arrows show who guards or attacks. Red arrows show a line that is blocked.'
const POINTS = 5

export function PlanList() {
  const done = useStore((s) => s.profile.lessons)
  return <ul className="list">{PLANS.map((p) => {
    const d = done[`plan-${p.id}`]
    return <li key={p.id}><button className="item" onClick={() => go(`learn/plans/${p.id}`)}><b>{p.title}</b><span>{p.idea}</span><span className="side">{d?.after !== undefined ? `Last time: ${d.after} of ${POINTS}` : `${STEPS.length} steps`}</span></button></li>
  })}</ul>
}

export function PlanPage({ p }: { p: Plan }) {
  const [step, setStep] = useState(0)
  const [right, setRight] = useState(0)
  const [end, setEnd] = useState(false)
  const score = useRef(0)
  const hit = (ok: boolean) => { if (ok) { score.current++; setRight(score.current) } recordSkill(`pos:${p.skill}`, ok) }
  const next = () => {
    if (step < LAST) return setStep(step + 1)
    recordLesson(`plan-${p.id}`, { after: score.current, done: true }); recordCard(`plan:${p.id}`, score.current >= 4); setEnd(true)
  }
  const again = () => { score.current = 0; setRight(0); setStep(0); setEnd(false) }
  const button = <button className="primary" ref={focusQuietly} onClick={next}>{step === LAST ? 'Finish' : 'Next step'}</button>
  const i = PLANS.indexOf(p); const after = PLANS[i + 1]
  return (
    <Page wide title={p.title} lead={p.idea} actions={<button onClick={() => go('learn/middlegame')}>All lessons</button>}>
      <ol className="steps">{STEPS.map((s, n) => <li key={s} className={cx(!end && n === step ? 'now' : (end || n < step) && 'done')} aria-current={!end && n === step ? 'step' : undefined}>{s}</li>)}</ol>
      {end ? <section className="prose"><h2>{right} of {POINTS} right at the first try</h2><p className="notice good"><b>Remember:</b><span><Explained text={p.rule} /></span></p><p>{right >= 4 ? 'You can use this idea now. It comes back in your daily training, so you do not forget it.' : 'Go through it once more, slowly. It also comes back in your daily training soon.'}</p><p className="muted small">The first position is from {p.from}. The second is from {p.again.from}.</p><div className="row">{after && <button className="primary" onClick={() => go(`learn/plans/${after.id}`)}>Next: {after.title}</button>}<button onClick={again}>Do it again</button></div></section>
        : step === 0 ? <ExerciseView key="0" x={{ kind: 'task', task: { type: 'square', fen: p.fen, ...p.look, show: drawFacts(p.id, 1) } }} onDone={hit} next={button} />
          : step === 1 ? <ExerciseView key="1" x={{ kind: 'task', task: { type: 'choice', fen: p.fen, ...p.why, marks: p.look.answer.map((square) => ({ square, tone: 'info' as const })), show: drawFacts(p.id, 1) } }} onDone={hit} next={button} />
            : step === 2 ? <Compare key="2" p={p} onDone={hit} next={button} />
              : step === 3 ? <Reply key="3" p={p} next={button} />
                : step === 4 ? <But key="4" p={p} onDone={hit} next={button} />
                : <ExerciseView key="5" x={{ kind: 'task', task: again5(p) }} onDone={hit} next={button} />}
    </Page>
  )
}
/** Ready for the Enter key, without moving the page away from the board. */
const focusQuietly = (b: HTMLButtonElement | null) => b?.focus({ preventScroll: true })
const again5 = (p: Plan): Task => ({ type: 'move', fen: p.again.fen, ask: p.again.ask, answer: p.again.answer, explain: p.again.explain, show: drawFacts(p.id, 2, p.again.answer[0]) })

/** The same rule in a position where it is wrong, so it is never learned as a law. */
function But({ p, onDone, next }: { p: Plan; onDone: (ok: boolean) => void; next: ReactNode }) {
  const [tapped, setTapped] = useState<Square | null>(null)
  const line = useLine(); const b = p.but; const ok = tapped && b.answer.includes(tapped)
  const side = b.fen.split(' ')[1] as Color; const facts = drawFacts(p.id, 3)
  const m = new Chess(b.fen).move(b.tempt)
  const marks = tapped ? [...facts.marks.filter((x) => !b.answer.includes(x.square)), ...b.answer.map((square) => ({ square, tone: 'good' as const })), ...(ok ? [] : [{ square: tapped, tone: 'bad' as const }])] : []
  return <div className="study"><div className="hold"><Board fen={line.view?.fen ?? b.fen} side={side} last={line.view?.uci} arrows={line.view ? [] : tapped ? facts.arrows : [{ from: m.from, to: m.to, tone: 'info' }]} marks={line.view ? [] : marks} label={b.ask}
    onSquare={line.view ? undefined : (s) => { if (!tapped) { setTapped(s); onDone(b.answer.includes(s)) } }} />{line.line && <LineBar v={line} back="Back" />}</div>
    <div className="stack"><p className="muted small">No rule works every time. Here following it is a mistake.</p><h2><Explained text={b.ask} /></h2>
      {tapped && <><p className={cx('notice', ok ? 'good' : 'bad')} role="status"><b>{ok ? 'Yes, that is it.' : `Not ${tapped}.`}</b><span><Explained text={b.explain} /></span></p>
        <div className="row"><button onClick={() => line.open({ fen: b.fen, san: [b.tempt, ...b.line] })}>Why {b.tempt} fails</button><button onClick={() => line.open({ fen: b.fen, san: [b.better, ...b.betterLine] })}>Best: {b.better}</button></div>
        <p className="notice"><b>Remember:</b><span><Explained text={b.note} /></span></p><p className="muted small">{b.from}. {LEGEND}</p><div className="row">{next}</div></>}</div></div>
}

function Compare({ p, onDone, next }: { p: Plan; onDone: (ok: boolean) => void; next: ReactNode }) {
  const [pick, setPick] = useState<number | null>(null)
  const [see, setSee] = useState<number | null>(null)
  const line = useLine()
  // Shown in the order of the moves, so the good one is not always first.
  const order = useMemo(() => p.options.map((_, i) => i).sort((a, b) => p.options[a].san.localeCompare(p.options[b].san)), [p])
  const show = see ?? pick
  const uci = show === null ? null : toUci(new Chess(p.fen).move(p.options[show].san))
  const side = p.fen.split(' ')[1] as Color
  const arrows = uci && !line.view ? [{ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, tone: pick === null ? 'info' as const : p.options[show!].good ? 'good' as const : 'bad' as const }] : []
  return <div className="study"><div className="hold"><Board fen={line.view?.fen ?? p.fen} side={side} arrows={arrows} last={line.view?.uci} />{line.line && <LineBar v={line} back="Back to the choice" />}</div>
    <div className="stack"><h2>Which move fits this position best?</h2>
      <div className="options">{order.map((i) => { const o = p.options[i]; return <button key={o.san} disabled={pick !== null && i !== pick && !o.good} className={pick === null ? undefined : o.good ? 'right' : i === pick ? 'wrong' : undefined} onPointerEnter={() => setSee(i)} onPointerLeave={() => setSee(null)} onFocus={() => setSee(i)} onBlur={() => setSee(null)} onClick={() => { if (pick === null) { setPick(i); onDone(!!o.good) } }}><b>{o.san}</b><span className="muted">{moveWords(o.san)}</span></button> })}</div>
      {pick !== null && <><ul className="list">{order.map((i) => { const o = p.options[i]; return <li key={o.san} className="stack" style={{ gap: 6, padding: '10px 0' }}><p><b>{o.san}{o.good ? ' is best. ' : '. '}</b><Explained text={o.text} /></p><div><button onClick={() => line.open({ fen: p.fen, san: [o.san, ...o.line] })}>Show what happens</button></div></li> })}</ul><div className="row">{next}</div></>}
    </div></div>
}

function Reply({ p, next }: { p: Plan; next: ReactNode }) {
  const good = p.options.find((o) => o.good)!
  const line = useLine()
  const side = p.fen.split(' ')[1] as Color
  const after = useMemo(() => { const c = new Chess(p.fen); const m = c.move(good.san); return { fen: c.fen(), uci: toUci(m) } }, [p, good])
  return <div className="study"><div className="hold"><Board fen={line.view?.fen ?? after.fen} side={side} last={line.view ? line.view.uci : after.uci} arrows={line.view ? [] : drawFacts(p.id, 1, good.san).arrows} />{line.line && <LineBar v={line} back="Back" />}</div>
    <div className="stack"><h2>What will your opponent do?</h2><p><Explained text={p.reply} /></p><div className="row"><button onClick={() => line.open({ fen: after.fen, san: good.line })}><b>Play the next moves</b></button></div>
      <p className="notice"><b>The rule:</b><span><Explained text={p.rule} /></span></p><div className="row">{next}</div></div></div>
}
