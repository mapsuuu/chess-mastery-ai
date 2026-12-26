// What your own games and exercises show. No guesses: with too little data the page says so.
import { LESSONS } from '../content/lessons.ts'
import { useStore } from '../store/state.ts'
import { outcome, strength, weaknesses, type Skill } from '../training/profile.ts'
import { THEMES } from '../training/puzzles.ts'
import { Empty, go, Meter, Page, when } from '../ui/bits.tsx'
import { LineChart } from '../ui/Chart.tsx'

const DAY = 86_400_000
const merge = (xs: (Skill | undefined)[]): Skill | undefined => { const r = xs.flatMap((x) => x?.recent ?? []); return r.length ? { seen: r.length, right: r.filter(Boolean).length, recent: r } : undefined }
const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null)

export function Progress() {
  const p = useStore((s) => s.profile)
  const games = useStore((s) => s.games)
  const done = games.filter((g) => g.review).toSorted((a, b) => a.at - b.at)
  const ws = weaknesses(p)
  const played = games.filter((g) => !['unfinished', 'practice'].includes(outcome(g)))
  const notes = done.flatMap((g) => g.review!.notes)
  const timed = notes.filter((n) => n.seconds !== undefined)
  const quick = timed.filter((n) => n.seconds! < 5); const slow = timed.filter((n) => n.seconds! >= 5)
  const bad = (xs: typeof notes) => Math.round(xs.filter((n) => n.quality === 'blunder' || n.quality === 'mistake').length / xs.length * 100)
  const phase = (k: 'opening' | 'middlegame' | 'endgame') => mean(done.slice(-10).flatMap((g) => g.review!.byPhase[k] ?? []))
  const tactics = Object.keys(THEMES).filter((t) => p.skills[t]).sort((a, b) => (strength(p.skills[a]) ?? 101) - (strength(p.skills[b]) ?? 101))
  const checks = Object.entries(p.lessons).filter(([, v]) => v.before !== undefined && v.after !== undefined)
  const byOpening = Object.entries(Object.groupBy(done.filter((g) => g.opening), (g) => g.opening.split(':')[0])).map(([name, gs]) => ({ name, n: gs!.length, acc: mean(gs!.map((g) => g.review!.byPhase.opening ?? g.review!.accuracy))!, won: gs!.filter((g) => outcome(g) === 'win').length })).sort((a, b) => b.n - a.n).slice(0, 6)
  if (!games.length && !p.attempts.length) return <Page title="Your progress"><Empty title="Nothing to show yet"><p>Play and review a game, or solve a few puzzles. Then this page shows your strong and weak sides.</p><div className="row"><button className="primary" onClick={() => go('play/new')}>Play a game</button><button onClick={() => go('puzzles/mix')}>Solve puzzles</button></div></Empty></Page>
  return (
    <Page title="Your progress" lead="These numbers describe your work in this app. They are not an official chess rating.">
      <dl className="facts"><div><dt>Games finished</dt><dd>{played.length}</dd></div><div><dt>Won, drawn, lost</dt><dd>{['win', 'draw', 'loss'].map((o) => played.filter((g) => outcome(g) === o).length).join(' / ')}</dd></div><div><dt>Puzzles tried</dt><dd>{p.attempts.length}</dd></div><div><dt>Days with practice</dt><dd>{p.days.length}</dd></div></dl>
      <section className="stack"><h2>What to work on next</h2>
        {!ws.length ? <p className="muted">{done.length < 2 ? 'Review at least two games. Then the app can see which mistakes you repeat.' : 'No mistake repeats itself often enough to call it a habit. Good sign.'}</p> : <ul className="list">{ws.slice(0, 5).map((w) => {
          const t = p.tests[w.habit]; const last = t?.at(-1); const ready = last && Date.now() - last.at >= 3 * DAY
          return <li key={w.habit} className="weak"><div><h3>{w.title}</h3><p>{w.count} time{w.count > 1 ? 's' : ''} in {w.games} game{w.games > 1 ? 's' : ''}. {w.improving ? 'Not in your last three games, so this is getting better.' : w.advice}</p>
            {t && <p className="muted small">Your tests: {t.slice(-4).map((x) => `${x.right} of ${x.of}`).join(', then ')}. {ready ? 'It is time to test yourself again.' : `Next test from ${when(last!.at + 3 * DAY)}.`}</p>}
            <p className="small">{w.examples.slice(0, 3).map((e, i) => <button key={i} className="link" style={{ marginRight: 12 }} onClick={() => go(`review/${e.game}`)}>See game, move {Math.floor(e.ply / 2) + 1}</button>)}</p></div><button className={ready || !last ? 'primary' : undefined} onClick={() => go(`focus/${encodeURIComponent(w.habit)}`)}>{last ? 'Test me again' : 'Practise with 5 positions'}</button></li>
        })}</ul>}</section>
      {done.length >= 2 ? <LineChart title="Accuracy in your reviewed games" unit="%" points={done.slice(-30).map((g) => ({ label: when(g.at), value: g.review!.accuracy, note: `against ${g.level}` }))} /> : <p className="muted">Accuracy over time appears after two reviewed games.</p>}
      <div className="cols">
        <section className="stack"><h2>By part of the game</h2><p className="muted small">Accuracy in your last ten reviewed games.</p><Meter label="Opening" value={phase('opening')} /><Meter label="Middlegame" value={phase('middlegame')} /><Meter label="Endgame" value={phase('endgame')} /></section>
        <section className="stack"><h2>By skill</h2><p className="muted small">Right at the first try, from your latest exercises.</p>
          <Meter label="Tactics" value={strength(merge(tactics.map((t) => p.skills[t])))} />
          <Meter label="Positional play" value={strength(merge(LESSONS.filter((l) => l.area === 'positional').map((l) => p.skills[`pos:${l.id}`])))} />
          <Meter label="Endgames" value={strength(merge([p.skills.endgame, p.skills.pawnEndgame, p.skills.rookEndgame]))} />
          <Meter label="Calculation" value={strength(merge([p.skills.calculation, p.skills.mateIn2, p.skills.mateIn3]))} />
          <Meter label="Openings remembered" value={strength(p.skills.opening)} /></section>
      </div>
      <div className="cols">
        <section className="stack"><h2>Time and mistakes</h2>{quick.length >= 8 && slow.length >= 8 ? <p>When you moved in under 5 seconds, {bad(quick)}% of your moves were mistakes. When you took longer, it was {bad(slow)}%. {bad(quick) > bad(slow) + 3 ? 'Slowing down helps you.' : 'Your speed is not the problem right now.'}</p> : <p className="muted">This needs more reviewed moves, both fast and slow ones.</p>}
          {p.attempts.length >= 10 && <p>You solve a puzzle in {median(p.attempts.slice(-50).map((a) => a.ms / 1000))} seconds on a typical try. Puzzle level now: {p.puzzleLevel}. It only decides which puzzles you get.</p>}</section>
        <section className="stack"><h2>Your openings</h2>{byOpening.length ? <table><thead><tr><th>Opening</th><th>Games</th><th>Won</th><th>Opening accuracy</th></tr></thead><tbody>{byOpening.map((o) => <tr key={o.name}><td>{o.name}</td><td className="num">{o.n}</td><td className="num">{o.won}</td><td className="num">{o.acc}%</td></tr>)}</tbody></table> : <p className="muted">Shown after your first reviewed game.</p>}</section>
      </div>
      {tactics.length > 0 && <section className="stack"><h2>Tactical themes, weakest first</h2><div className="grid-meters">{tactics.slice(0, 12).map((t) => <Meter key={t} label={THEMES[t]} value={strength(p.skills[t])} note={`${p.skills[t].seen} tried`} />)}</div></section>}
      {checks.length > 0 && <section className="stack"><h2>Before and after lessons</h2><table><thead><tr><th>Lesson</th><th>Before</th><th>After</th></tr></thead><tbody>{checks.map(([id, v]) => <tr key={id}><td>{LESSONS.find((l) => l.id === id)?.title ?? id}</td><td className="num">{v.before} of 3</td><td className="num">{v.after} of 3</td></tr>)}</tbody></table></section>}
    </Page>
  )
}
const median = (xs: number[]) => Math.round(xs.toSorted((a, b) => a - b)[Math.floor(xs.length / 2)])
