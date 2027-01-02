// Master games. At key moments the game stops, you guess, and then you see why it works, and when it would not.
import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { assessMove } from '../coach/assess.ts'
import { LABELS, verdict } from '../coach/sacrifice.ts'
import { FACTS, masterById, MASTERS, plyOf, SOURCE, type MasterGame, type Moment } from '../content/masters.ts'
import { parseUci } from '../core/board.ts'
import { scoreText } from '../core/score.ts'
import type { Color, Score } from '../core/types.ts'
import { coachEngine } from '../engine/browser.ts'
import { recordSkill } from '../store/record.ts'
import { useStore } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, cx, EvalBar, Explained, go, moveWords, Page, Tabs } from '../ui/bits.tsx'
import { LineBar, useLine } from '../ui/Claims.tsx'
import { getJson, useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { Stepper, toLab } from './Lab.tsx'

interface Ply { san: string; uci: string; score: Score; best: string; bestLine: string[]; gives?: number; deep?: { depth: number; best: { san: string[]; score: Score }[]; after: { score: Score; line: string[] } } }
interface Data { white: string; black: string; event: string; date: string; result: string; eco: string; plies: Ply[]; final: Score }
const useGames = () => useAsync(() => getJson<Record<string, Data>>('data/masters.json'), [])
const LEVEL = ['', 'Easy to follow', 'Medium', 'Deep']

export function Masters({ route }: { route: string[] }) {
  const g = route[0] && route[0] !== 'tal' ? masterById(route[0]) : undefined
  const { data, error } = useGames()
  const tab = route[0] === 'tal' ? 'tal' : 'all'
  if (g) return error ? <Page title={g.title}><p className="notice bad">{error}</p></Page> : data ? <GameView key={g.id} g={g} d={data[g.id]} /> : <Page title={g.title}><Busy>Loading the game</Busy></Page>
  const xs = MASTERS.filter((m) => (tab === 'tal' ? m.tal : true)).toSorted((a, b) => a.level - b.level)
  return (
    <Page title={tab === 'tal' ? 'Tal\'s Magic' : 'Master games'} lead={tab === 'tal' ? 'Mikhail Tal was World Champion in 1960 and 1961. He gave pieces away to create problems nobody could solve in time. See when that was right, and when it was only brave.' : 'Real games by great players. Each one stops at the key moments and lets you find the move.'}>
      <Tabs label="Collection" value={tab} onChange={(t) => go(t === 'tal' ? 'masters/tal' : 'masters')} items={[['all', 'All games'], ['tal', 'Tal\'s Magic']]} />
      <ul className="list">{xs.map((m) => { const d = data?.[m.id]; return <li key={m.id}><button className="item" onClick={() => go(`masters/${m.id}`)}><b>{m.title}</b><span>{d ? `${FACTS[m.id][0]} against ${FACTS[m.id][1]}, ${d.date.slice(0, 4)}. ` : `${m.player}. `}{m.lesson}</span><span className="side">{LEVEL[m.level]}</span></button></li> })}</ul>
      <p className="muted small">{SOURCE}</p>
    </Page>
  )
}

function GameView({ g, d }: { g: MasterGame; d: Data }) {
  const sans = useMemo(() => d.plies.map((p) => p.san), [d])
  const fens = useMemo(() => { const c = new Chess(); return [c.fen(), ...sans.map((s) => { c.move(s); return c.fen() })] }, [sans])
  const [at, setAt] = useState(0)
  const [solved, setSolved] = useState<Record<string, 'found' | 'shown'>>({})
  const [tried, setTried] = useState<{ san: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const showEval = useStore((s) => s.settings.evalBar)
  const line = useLine()
  const by = useMemo(() => new Map(g.moments.map((m) => [plyOf(m.at), m])), [g])
  const quiz = by.get(at)
  const open = quiz?.guess && !solved[quiz.at] ? quiz : null
  const told = at > 0 ? by.get(at - 1) : undefined
  // Moments with a question stay closed until the player guesses or asks to see the move.
  const card = told && (!told.guess || solved[told.at]) ? told : undefined
  const jump = (n: number) => { line.close(); setTried(null); setAt(n) }
  const forward = (n: number) => {
    // Walking forward stops at the next open question.
    const stop = n > at ? g.moments.map((m) => ({ m, p: plyOf(m.at) })).find(({ m, p }) => m.guess && !solved[m.at] && p >= at && p < n) : undefined
    if (stop && stop.p === at) return
    jump(stop ? stop.p : n)
  }
  const reveal = (how: 'found' | 'shown') => { setSolved({ ...solved, [quiz!.at]: how }); recordSkill(quiz!.sacrifice ? 'sacrifice' : 'masters', how === 'found' && !tried); jump(at + 1); sound(how === 'found' ? 'good' : 'move') }
  const guess = async (uci: string) => {
    const san = new Chess(fens[at]).move(parseUci(uci)).san
    if (san === sans[at]) return reveal('found')
    setBusy(true)
    const a = await assessMove(coachEngine, fens[at], uci, { depth: 14 }).catch(() => null)
    setBusy(false)
    setTried({ san, text: !a ? 'That is not the move from the game.' : a.severity === 'none' ? `${san} is a good move too, but ${name(g)} chose something else.` : `${san} is not it. ${a.headline}.` })
  }
  const score = at < d.plies.length ? d.plies[at].score : d.final
  const last = line.view ? line.view.uci : at ? d.plies[at - 1].uci : null
  const total = g.moments.filter((m) => m.guess).length
  return (
    <Page wide title={g.title} lead={`${FACTS[g.id][0]} against ${FACTS[g.id][1]}. ${FACTS[g.id][2]}, ${d.date.slice(0, 4)}. Result ${d.result}.`} actions={<button onClick={() => go(g.tal ? 'masters/tal' : 'masters')}>All games</button>}>
      <div className="study">
        <div className="hold">
          <div className={cx(showEval && 'with-eval')}>{showEval && <EvalBar score={open || line.view ? null : score} side={g.hero} />}<Board fen={line.view?.fen ?? fens[at]} side={g.hero} move={open && !busy ? (fens[at].split(' ')[1] as Color) : null} onMove={(u) => void guess(u)} last={last} /></div>
          {line.line ? <LineBar v={line} /> : <Stepper at={at} n={sans.length} onGo={forward} extra={<button onClick={() => toLab({ title: g.title, fen: null, san: sans, at, back: `masters/${g.id}`, side: g.hero })}>Analyse this position</button>} />}
        </div>
        <div className="stack">
          {at === 0 && <><p><Explained text={g.story} /></p><p><b>What to learn:</b> <Explained text={g.lesson} /></p><p className="muted">The game stops {total} time{total === 1 ? '' : 's'} and asks you for the move.</p><div><button className="primary" onClick={() => jump(plyOf(g.moments[0].at))}>Go to the first key moment</button></div></>}
          {open && <><h2>What would {open.at.endsWith(g.hero) ? name(g) : 'you'} play here?</h2><p>{fens[at].split(' ')[1] === 'w' ? 'White' : 'Black'} to move. Play your idea on the board.{open.sacrifice && ' A hint: do not be afraid to give something.'}</p>{busy && <Busy>Checking your idea</Busy>}{tried && <p className="notice bad" role="status">{tried.text}</p>}<div className="row"><button onClick={() => reveal('shown')}>Show me the move</button></div></>}
          {card && <MomentCard m={card} p={d.plies[at - 1]} fen={fens[at]} before={fens[at - 1]} g={g} found={solved[card.at] === 'found'} play={(san, fen) => line.open({ fen, san })} />}
          {!open && at > 0 && <NextMoment g={g} at={at} jump={jump} end={() => jump(sans.length)} n={sans.length} />}
          <details className="more" open={at > 0 && !open}><summary>All moves</summary><div className="moves-inline">{sans.map((s, i) => { const hidden = g.moments.some((m) => m.guess && !solved[m.at] && plyOf(m.at) <= i); return <span key={i}>{i % 2 === 0 && <em>{i / 2 + 1}.</em>}<button disabled={hidden} aria-current={at === i + 1} onClick={() => jump(i + 1)}>{hidden ? '…' : s}</button></span> })}</div></details>
        </div>
      </div>
    </Page>
  )
}
const name = (g: MasterGame) => g.player.split(' ').at(-1)!

function NextMoment({ g, at, jump, end, n }: { g: MasterGame; at: number; jump: (n: number) => void; end: () => void; n: number }) {
  const next = g.moments.map((m) => plyOf(m.at)).find((p) => p > at || (p === at && !g.moments.find((m) => plyOf(m.at) === p)!.guess))
  if (next !== undefined) return <div><button className="primary" onClick={() => jump(g.moments.find((m) => plyOf(m.at) === next)!.guess ? next : next + 1)}>Next key moment</button></div>
  if (at < n) return <div><button className="primary" onClick={end}>Go to the end of the game</button></div>
  return <p className="notice good"><b>What to remember:</b> <span><Explained text={g.lesson} /></span></p>
}

function MomentCard({ m, p, fen, before, g, found, play }: { m: Moment; p: Ply; fen: string; before: string; g: MasterGame; found: boolean; play: (san: string[], fen: string) => void }) {
  const side: Color = m.at.endsWith('w') ? 'w' : 'b'
  const v = p.deep ? verdict(side, p.san, p.deep.best, p.deep.after.score) : null
  const over = new Chess(fen).isGameOver()
  const { data } = useAsync(async (signal) => (over || !m.sacrifice ? null : coachEngine.analyse(fen, { depth: 15, multipv: 3, signal })), [fen])
  return (
    <section className="prose" aria-live="polite">
      <h2>{parseInt(m.at)}{side === 'w' ? '.' : '…'} {p.san}{found && ' You found it!'}</h2>
      <p className="muted small">{moveWords(p.san)[0].toUpperCase() + moveWords(p.san).slice(1)}</p>
      <p><Explained text={m.idea} /></p>
      {m.compensation && <p><b>What {side === g.hero ? name(g) : 'the player'} gets for it:</b> <Explained text={m.compensation} /></p>}
      <p><b>Why:</b> <Explained text={m.why} /></p>
      {v && <p className={cx('notice', v.label === 'risky' && 'bad', (v.label === 'brilliant' || v.label === 'sound') && 'good')}><b>{m.sacrifice ? LABELS[v.label] : 'Engine check'}</b><span>{v.text}</span></p>}
      {m.fails && <p><b>When it would not work:</b> <Explained text={m.fails} /></p>}
      {m.sacrifice && !over && <div className="stack" style={{ gap: 8 }}><h3>What if the defender chooses differently?</h3>
        {!data ? <Busy>Looking for the best defences</Busy> : <ul className="list">{data.lines.map((l) => <li key={l.uci[0]}><button className="item" onClick={() => play(l.san.slice(0, 9), fen)}><b>{l.san[0]}</b><span>Then {l.san.slice(1, 6).join(' ')}</span><span className="side num">{scoreText(l.score)}</span></button></li>)}</ul>}
        <div className="row"><button onClick={() => toLab({ title: `${g.title}: try to defend`, fen, san: [], back: `masters/${g.id}`, side: side === 'w' ? 'b' : 'w' })}>Try to defend it yourself</button>{p.deep && p.deep.best[0].san[0] !== p.san && <button onClick={() => play(p.deep!.best[0].san, before)}>Show the engine's choice</button>}</div></div>}
    </section>
  )
}
