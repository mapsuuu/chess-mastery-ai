// Today's training: six short parts, one after another.
import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { duePuzzles, recordCard, recordLesson, recordSkill } from '../store/record.ts'
import { getState, setProfile, useStore } from '../store/state.ts'
import { asOpening } from '../store/openings.ts'
import { buildDaily, type Part } from '../training/daily.ts'
import { dayKey, HABITS, type Habit } from '../training/profile.ts'
import { choosePuzzle, loadPuzzles } from '../training/puzzles.ts'
import type { Puzzle } from '../training/review.ts'
import { Busy, cx, go, Page } from '../ui/bits.tsx'
import { Series, type Exercise } from '../ui/Exercises.tsx'
import { useAsync } from '../ui/hooks.ts'
import { Trainer } from './Learn.tsx'

export function Daily() {
  const { data: all, error } = useAsync(() => loadPuzzles(), [])
  if (!all) return <Page title="Daily training">{error ? <p className="notice bad">{error}</p> : <Busy>Preparing your training</Busy>}</Page>
  return <Plan all={all} key={dayKey()} />
}

function Plan({ all }: { all: Puzzle[] }) {
  const day = dayKey()
  // Built once, so results during the session do not reshuffle the plan.
  const parts = useMemo(() => { const s = getState(); return buildDaily(day, s.profile, s.games, all, duePuzzles(all, s.ownPuzzles), s.mine.map(asOpening)) }, [day, all])
  const daily = useStore((s) => s.profile.daily)
  const done = daily?.day === day ? daily.done : []
  const isDone = (p: Part) => done.includes(p.id) || (!p.items.length && !p.opening)
  const [cur, setCur] = useState<Part | null>(null)
  const finish = (p: Part) => {
    setProfile((x) => ({ ...x, daily: { day, done: [...new Set([...(x.daily?.day === day ? x.daily.done : []), p.id])] } }))
    if (p.id === 'endgame' && p.lesson) recordLesson(p.lesson, { done: true })
  }
  const next = (after: Part) => { const i = parts.indexOf(after); setCur([...parts.slice(i + 1), ...parts.slice(0, i)].find((p) => !isDone(p)) ?? null) }
  const left = parts.filter((p) => !isDone(p)).length
  const button = (p: Part) => <button className="primary" onClick={() => next(p)}>{left > 0 ? 'Next part' : 'Finish'}</button>
  return (
    <Page wide title="Daily training" lead={cur ? cur.why : left ? 'Six short parts, chosen from your own results. Do them in any order.' : undefined} actions={cur ? <button onClick={() => setCur(null)}>Overview</button> : undefined}>
      {cur ? <>
        <ol className="steps">{parts.map((p) => <li key={p.id} className={cx(p === cur ? 'now' : isDone(p) && 'done')} aria-current={p === cur ? 'step' : undefined}>{p.title.split(':')[0]}</li>)}</ol>
        <h2>{cur.title}</h2>
        {cur.opening ? <div className="stack"><Trainer key={cur.id} o={cur.opening} onDone={() => finish(cur)} />{done.includes(cur.id) && <div>{button(cur)}</div>}</div>
          : <Series key={cur.id} items={cur.items} onEach={(i, ok) => { const card = cur.items[i]; if (card.kind === 'task' && card.id?.startsWith('plan:')) recordCard(card.id, ok); if (cur.id === 'positional') recordSkill(`pos:${cur.lesson}`, ok); if (cur.id === 'endgame') recordSkill('endgame', ok) }} onFinish={() => finish(cur)} finish={() => <div className="row">{button(cur)}{cur.lesson && <button onClick={() => go(`learn/${cur.id === 'endgame' ? 'endgame' : 'positional'}/${cur.lesson}`)}>Read the lesson</button>}</div>} />}
      </> : <>
        {!left && <p className="notice good"><b>Today's training is done.</b><span>Come back tomorrow for new positions, or play a game with your coach now.</span><button onClick={() => go('play')}>Play a game</button></p>}
        <ol className="list">{parts.map((p) => <li key={p.id}><button className="item" disabled={!p.items.length && !p.opening} onClick={() => setCur(p)}><b>{p.title}</b><span>{p.why}</span><span className="side">{done.includes(p.id) ? <><Check size={16} aria-hidden /> Done</> : p.items.length ? `${p.items.length} exercise${p.items.length > 1 ? 's' : ''}` : p.opening ? 'Practise the moves' : 'Nothing due'}</span></button></li>)}</ol>
        {left > 0 && <div><button className="primary big" onClick={() => setCur(parts.find((p) => !isDone(p))!)}>{left === 6 || !done.length ? 'Start training' : 'Continue'}</button></div>}
      </>}
    </Page>
  )
}

/** Five positions on one repeated mistake, and the same kind of test again some days later. */
export function Focus({ habit }: { habit: Habit }) {
  const { data: all } = useAsync(() => loadPuzzles(), [])
  const tests = useStore((s) => s.profile.tests[habit])
  const [round, setRound] = useState(0)
  const items = useMemo((): Exercise[] => {
    if (!all) return []
    const { ownPuzzles, profile } = getState()
    const own = ownPuzzles.filter((p) => p.themes.includes(habit)).slice(-2)
    const skip = new Set<string>()
    const out = [...own]
    while (out.length < 5) { const p = choosePuzzle(all, profile, HABITS[habit].themes, skip); if (!p) break; skip.add(p.id); out.push(p) }
    return out.map((puzzle) => ({ kind: 'puzzle', puzzle }))
    // "round" asks for a fresh set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, habit, round])
  const before = tests?.at(-1)
  return (
    <Page wide title={HABITS[habit].title} lead={HABITS[habit].advice} actions={<button onClick={() => go('progress')}>Back to progress</button>}>
      {!all ? <Busy>Choosing five positions</Busy> : <Series key={round} items={items} onFinish={(right) => setProfile((p) => ({ ...p, tests: { ...p.tests, [habit]: [...(p.tests[habit] ?? []), { at: Date.now(), right, of: items.length }].slice(-12) } }))}
        finish={(right) => <><p>{tests && tests.length > 1 && before ? `Last time you had ${tests.at(-2)!.right} of ${tests.at(-2)!.of}. Now: ${right} of ${items.length}.` : 'This is your first test on this habit. Take it again in three days and compare.'}</p><div className="row"><button onClick={() => setRound(round + 1)}>Five more</button><button className="primary" onClick={() => go('progress')}>See my progress</button></div></>} />}
    </Page>
  )
}
