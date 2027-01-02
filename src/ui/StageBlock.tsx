// Where we are in the game (opening, middlegame, endgame), our aim, what to do, and a picture of the position we want.
import type { Stage } from '../coach/teacher.ts'
import { Board } from './Board.tsx'
import { Explained, go, moveWords } from './bits.tsx'
import type { Drawing } from './Claims.tsx'

const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
const SIGN = { done: '✓', now: '▸', next: '○', skipped: '–' }
export function StageBlock({ s, draw, paused }: { s: Stage; draw: (d: Drawing) => void; paused?: boolean }) {
  return <section className="block"><ol className="stages" aria-label="Part of the game">{(['opening', 'middlegame', 'endgame'] as const).map((x) => <li key={x} aria-current={x === s.stage ? 'step' : undefined}>{cap(x)}</li>)}</ol>
    {s.journey && s.stage !== 'endgame' && <ol className="journey" aria-label="Phases of the opening">{s.journey.map((p, i) => <li key={p.name} className={p.state}>{SIGN[p.state]} Phase {i + 1}: {p.name}{p.state === 'done' ? ', completed' : p.state === 'skipped' ? ', skipped' : ''}{p.why && (p.state === 'skipped' ? s.stage === 'opening' : p.state !== 'next') && <span className="muted small"> {p.why}</span>}</li>)}</ol>}
    {paused && s.map && <p className="notice bad"><b>The plan waits. First answer the danger.</b></p>}
    {s.map ? <><h2>Phase {s.map.phase} of {s.map.of}: {s.map.name}</h2><ul className="ticks">{s.map.steps.map((x) => <li key={x.step.san} className={x.done ? 'done' : undefined}>{x.done ? '✓' : '○'} {cap(moveWords(x.step.san))}</li>)}</ul></>
      : <>{s.stage === 'endgame' && <p className="muted small">{s.name}</p>}<h2>Our aim: {s.aim}</h2><ol className="aim-steps">{s.steps.map((x) => <li key={x}><Explained text={x} /></li>)}</ol></>}
    {(s.draw.arrows.length > 0 || s.draw.marks.length > 0 || s.lesson) && <div className="row">{(s.draw.arrows.length > 0 || s.draw.marks.length > 0) && <button className="line-btn" onClick={() => draw(s.draw)}>Show me where</button>}{s.lesson && <button className="line-btn" onClick={() => go(`learn/endgame/${s.lesson}`)}>Learn this endgame</button>}</div>}
    {s.target && <figure className="target"><div inert><Board fen={s.target.fen} side={s.target.side} arrows={s.target.arrows} marks={s.target.marks} hints={false} label={`The position we want: ${s.target.text}`} /></div><figcaption><b>The position we want</b><span>{s.target.text}</span></figcaption></figure>}
  </section>
}
