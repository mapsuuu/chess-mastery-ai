// My style: pick a great player to learn from, and see what your own games look like next to theirs.
import { Chess } from 'chess.js'
import { useMemo } from 'react'
import { FACTS, MASTERS } from '../content/masters.ts'
import { lessonById } from '../content/lessons.ts'
import { openingById } from '../content/openings.ts'
import { newGame } from '../store/game.ts'
import { getState, setLive, setProfile, useStore } from '../store/state.ts'
import { outcome } from '../training/profile.ts'
import { THEMES } from '../training/puzzles.ts'
import { AXES, closest, ROLES, styleOf, type Axes, type RoleId } from '../training/style.ts'
import { Busy, Confirm, go } from '../ui/bits.tsx'
import { getJson, useAsync } from '../ui/hooks.ts'
import { Choices } from './Setup.tsx'
import { useState } from 'react'

const NEED = 5
type Games = Record<string, { plies: { san: string }[] }>

export function MyStyle() {
  const role = useStore((s) => s.profile.role ?? null)
  const games = useStore((s) => s.games)
  const { data, error } = useAsync(() => getJson<Games>('data/masters.json'), [])
  const [sure, setSure] = useState(false)
  const long = useMemo(() => games.filter((g) => !['unfinished', 'practice'].includes(outcome(g)) && g.plies >= 24).slice(0, 30), [games])
  const mine = useMemo(() => (long.length >= NEED ? styleOf(long.map((g) => { const c = new Chess(); c.loadPgn(g.pgn); return { san: c.history(), me: g.me } })) : null), [long])
  const theirs = useMemo(() => {
    if (!data) return null
    const out: Partial<Record<RoleId, Axes>> = {}
    for (const id of Object.keys(ROLES) as RoleId[]) { const xs = MASTERS.filter((m) => m.player === ROLES[id].name); if (xs.length) out[id] = styleOf(xs.map((m) => ({ san: data[m.id].plies.map((p) => p.san), me: m.hero }))) }
    return out
  }, [data])
  const near = mine && theirs ? closest(mine, theirs) : null
  const r = role ? ROLES[role] : null
  const play = () => { const s = getState().settings; setLive(newGame({ me: s.color === 'random' ? 'w' : s.color, level: s.level, style: r!.rivalStyle, clock: s.clock })); go('play') }
  return (
    <div className="stack" style={{ gap: 32 }}>
      <Choices<RoleId | ''> name="Whose style do you want to learn from?" value={role ?? ''} onChange={(v) => setProfile((p) => ({ ...p, role: v || null }))} items={[...(Object.keys(ROLES) as RoleId[]).map((id) => ({ id, name: ROLES[id].name, about: ROLES[id].short })), { id: '' as const, name: 'My own way', about: 'A bit of everything' }]} />
      {r ? <>
        <section className="prose"><h2>{r.name}</h2><p>{r.about}</p><h3>Three habits to borrow</h3><ol>{r.habits.map((h) => <li key={h}>{h}</li>)}</ol></section>
        <div className="cols">
          <section className="stack"><h2>Openings that fit</h2><ul className="list">{r.openings.map((id) => { const o = openingById(id)!; return <li key={id}><button className="item" onClick={() => go(`learn/openings/${id}`)}><b>{o.name}</b><span>For {o.side === 'w' ? 'White' : 'Black'}</span></button></li> })}</ul></section>
          <section className="stack"><h2>Lessons first</h2><ul className="list">{r.lessons.map((id) => { const l = lessonById(id)!; return <li key={id}><button className="item" onClick={() => go(`learn/${l.area}/${l.id}`)}><b>{l.title}</b></button></li> })}</ul></section>
          <section className="stack"><h2>Games to study</h2><ul className="list">{MASTERS.filter((m) => m.player === r.name).slice(0, 4).map((m) => <li key={m.id}><button className="item" onClick={() => go(`masters/${m.id}`)}><b>{m.title}</b><span>{FACTS[m.id][0]} against {FACTS[m.id][1]}</span></button></li>)}</ul></section>
        </div>
        <p className="notice"><span>Smart mix in Puzzle Lab now gives you more of these: {r.themes.map((t) => THEMES[t].toLowerCase()).join(', ')}.</span><span className="row"><button className="primary" onClick={() => go('puzzles/mix')}>Solve puzzles</button><button onClick={() => (getState().live?.pgn ? setSure(true) : play())}>Play against {r.rival}</button></span></p>
      </> : <p>Great players borrowed ideas from each other, then found their own way. Try the four styles above, or build something new: <button className="link" onClick={() => go('learn/openings/new')}>make your own opening</button>.</p>}
      <section className="stack"><h2>What your games show</h2>
        {error ? <p className="notice bad">{error}</p> : !mine ? <p className="muted">This needs {NEED} finished games of at least 12 moves. You have {long.length}.</p> : !theirs ? <Busy>Counting moves</Busy> : <>
          {near && <p>Your last {long.length} games look most like the games of <b>{ROLES[near].name}</b> in this app. This compares habits, not strength.</p>}
          <table><thead><tr><th>Habit</th><th>You</th>{r && role && theirs[role] && <th>{r.name.split(' ').at(-1)}</th>}</tr></thead><tbody>{(Object.keys(AXES) as (keyof Axes)[]).map((k) => <tr key={k}><td><b>{AXES[k].name}</b><br /><span className="muted small">{AXES[k].about}</span></td><td className="num">{mine[k]}</td>{role && theirs[role] && <td className="num">{theirs[role]![k]}</td>}</tr>)}</tbody></table>
          <p className="muted small">Each number runs from 0 to 100. The master games here are famous ones, so they are sharper than an ordinary day.</p></>}</section>
      {sure && <Confirm title="Leave your current game?" text="You have a game in progress. A new game throws it away." yes="Start new game" onYes={play} onClose={() => setSure(false)} />}
    </div>
  )
}
