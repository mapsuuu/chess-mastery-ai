// Puzzle Lab: choose a kind of puzzle and a way to solve it. The next puzzle fits your level and weak spots.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { duePuzzles } from '../store/record.ts'
import { getState, useStore } from '../store/state.ts'
import { strength } from '../training/profile.ts'
import { choosePuzzle, loadPuzzles, SETS, THEMES } from '../training/puzzles.ts'
import type { Puzzle } from '../training/review.ts'
import { Busy, Empty, go, Page, Tabs } from '../ui/bits.tsx'
import { ExerciseView } from '../ui/Exercises.tsx'
import { useAsync } from '../ui/hooks.ts'

export function Puzzles({ route }: { route: string[] }) {
  const { data: all, error } = useAsync(() => loadPuzzles(), [])
  const p = useStore((s) => s.profile)
  const own = useStore((s) => s.ownPuzzles)
  const key = route[0]
  if (key && (SETS[key] || THEMES[key])) return all ? <Solve key={key} set={key} all={all} own={own} /> : <Page title="Puzzle Lab">{error ? <p className="notice bad">{error}</p> : <Busy>Loading puzzles</Busy>}</Page>
  const last = p.attempts.slice(-50)
  const due = all ? duePuzzles(all, own).length : 0
  return (
    <Page title="Puzzle Lab" lead="Every library puzzle comes from a real game and was tested by thousands of players.">
      {error && <p className="notice bad">{error}</p>}
      {last.length > 0 && <p>{last.filter((a) => a.ok).length} of your last {last.length} puzzles were right at the first try. {due > 0 && <><b>{due}</b> missed puzzle{due > 1 ? 's are' : ' is'} ready for another try; Smart mix starts with {due > 1 ? 'them' : 'it'}.</>}</p>}
      <ul className="list">{Object.entries(SETS).map(([k, s]) => <li key={k}><button className="item" onClick={() => go(`puzzles/${k}`)}><b>{s.name}</b><span>{s.about}</span><span className="side">{k === 'own' ? `${own.length} position${own.length === 1 ? '' : 's'}` : ''}</span></button></li>)}</ul>
      <details className="more"><summary>Choose one single theme</summary><div className="chips">{Object.entries(THEMES).map(([k, n]) => { const s = strength(p.skills[k]); return <button key={k} onClick={() => go(`puzzles/${k}`)}>{n}{s !== null && <span className="muted"> {s}%</span>}</button> })}</div></details>
    </Page>
  )
}

function Solve({ set, all, own }: { set: string; all: Puzzle[]; own: Puzzle[] }) {
  const skip = useRef(new Set<string>())
  const themes = useMemo(() => SETS[set]?.themes ?? [set], [set])
  const pick = useCallback((): Puzzle | null => {
    const { profile } = getState()
    const due = duePuzzles(all, own).filter((p) => !skip.current.has(p.id))
    if (set === 'own') return due.find((p) => p.own) ?? own.filter((p) => !skip.current.has(p.id)).at(-1) ?? null
    if (set === 'mix' && due[0]) return due[0]
    return choosePuzzle(all, profile, themes, skip.current)
  }, [all, own, set, themes])
  const [cur, setCur] = useState<Puzzle | null>(pick)
  const [mode, setMode] = useState<'move' | 'choose' | 'blind'>('move')
  const [n, setN] = useState({ right: 0, all: 0 })
  useEffect(() => { if (cur) skip.current.add(cur.id) }, [cur])
  const name = SETS[set]?.name ?? THEMES[set]
  return (
    <Page wide title={name} lead={SETS[set]?.about} actions={<button onClick={() => go('puzzles')}>All puzzles</button>}>
      {!cur ? <Empty title={set === 'own' ? (own.length ? 'You went through all of them' : 'Nothing here yet') : 'No more puzzles here for now'}>{set === 'own' && !own.length && <p>Finish a game and open its review. Positions where one move was clearly best become puzzles here.</p>}<button className="primary" onClick={() => go(set === 'own' && !own.length ? 'play' : 'puzzles')}>{set === 'own' && !own.length ? 'Play a game' : 'Choose other puzzles'}</button></Empty> : <>
        <div className="row between"><Tabs label="How to solve" value={mode} onChange={setMode} items={[['move', 'Play the move'], ['choose', 'Pick from four'], ['blind', 'See it in your mind']]} /><span className="muted" aria-live="polite">{n.all > 0 && `${n.right} of ${n.all} this session`}</span></div>
        <ExerciseView key={cur.id + mode} x={{ kind: 'puzzle', puzzle: cur, mode }} onDone={(ok) => setN((x) => ({ right: x.right + (ok ? 1 : 0), all: x.all + 1 }))} next={<button className="primary" autoFocus onClick={() => setCur(pick())}>Next puzzle</button>} />
      </>}
    </Page>
  )
}
