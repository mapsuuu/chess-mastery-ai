// The academy: openings, tactics, positional play, endgames and the word list.
import { Play as PlayIcon } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { GLOSSARY } from '../content/glossary.ts'
import { LESSONS, lessonById, type Demo, type Lesson } from '../content/lessons.ts'
import { OPENINGS, openingById, PRINCIPLES, suggest, type Opening } from '../content/openings.ts'
import { fenAfter, parseUci, toUci } from '../core/board.ts'
import type { Mark, Square } from '../core/types.ts'
import { newGame, withMove } from '../store/game.ts'
import { recordCard, recordLesson, recordSkill } from '../store/record.ts'
import { getState, setLive, setSettings, useStore } from '../store/state.ts'
import { openingTrail } from '../content/names.ts'
import { NOTES, ratingOf } from '../content/opening-notes.ts'
import { SCORES } from '../content/opening-scores.ts'
import { choosePuzzle, loadPuzzles, sacrificeOf, SETS, start } from '../training/puzzles.ts'
import type { Puzzle } from '../training/review.ts'
import { CONCEPTS, spotTasks } from '../training/spot.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, Confirm, cx, Explained, go, moveWords, Page, Tabs } from '../ui/bits.tsx'
import { LineBar, useLine } from '../ui/Claims.tsx'
import { Series, type Exercise } from '../ui/Exercises.tsx'
import { useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { PLANS } from '../content/plans.ts'
import { PlanList, PlanPage } from './Think.tsx'
import { Guided, Varied } from './Course.tsx'
import { AiButton, Recommend, spoken } from '../ui/Coach.tsx'
import { say } from '../ui/voice.ts'
import { tell } from '../coach/course.ts'
import { ATTACKS } from '../content/attacks.ts'
import { blueprintOf } from '../content/blueprints.ts'
import { AttackPage, Attacks, MapView, MyPlan } from './Map.tsx'
import { PathPage } from './Path.tsx'
import { MyStyle } from './MyStyle.tsx'
import { MyList, numbered, OwnOpenings } from './Own.tsx'

type Area = 'plan' | 'openings' | 'middlegame' | 'endgame' | 'style' | 'words'
const AREAS: [Area, string][] = [['plan', 'My plan'], ['openings', 'Openings'], ['middlegame', 'Middlegame'], ['endgame', 'Endgame'], ['style', 'My style'], ['words', 'Chess words']]
const LEAD: Record<Area, string> = {
  plan: 'What to play, what to learn, and what comes next. The coach decides, you can change it.', openings: 'Good first moves, and the reasons behind them.', middlegame: 'Your pieces are out. Now find plans, and spot tricks.', endgame: 'Checkmates and exact endings: how to finish the game.', style: 'Learn from a great player, and find your own way to play.', words: 'Every chess word in this app, in plain English.' }

export function Learn({ route }: { route: string[] }) {
  const area = (route[0] === 'tactics' || route[0] === 'positional' || route[0] === 'plans' ? 'middlegame' : AREAS.some(([a]) => a === route[0]) ? route[0] : 'plan') as Area
  if (area === 'openings' && (route[1] === 'new' || route[1]?.startsWith('my-'))) return <OwnOpenings key={route[1]} id={route[1]} />
  if (route[0] === 'path') return <PathPage id={route[1]} />
  if (route[0] === 'attacks') { const a = ATTACKS.find((x) => x.id === route[1]); if (a) return <AttackPage key={a.id} a={a} /> }
  if (route[0] === 'plans') { const p = PLANS.find((x) => x.id === route[1]); if (p) return <PlanPage key={p.id} p={p} /> }
  if (route[1] && area === 'openings') { const o = openingById(route[1]); if (o) return <OpeningPage key={o.id} o={o} /> }
  if (route[1]) { const l = lessonById(route[1]); if (l) return <LessonPage key={l.id} l={l} /> }
  return (
    <Page title="Academy" lead={LEAD[area]}>
      <Tabs label="Subject" value={area} onChange={(a) => go(`learn/${a}`)} items={AREAS} />
      {area === 'plan' ? <MyPlan onPlay={startWith} /> : area === 'openings' ? <Openings /> : area === 'words' ? <Words /> : area === 'style' ? <MyStyle /> : area === 'middlegame' ? <Middlegame /> : <Endgame />}
    </Page>
  )
}

function Middlegame() {
  return (
    <div className="stack" style={{ gap: 32 }}>
      <section className="stack"><h2>Three questions before every move</h2><p>They take a few seconds and prevent most mistakes.</p><ol className="rules">
        <li><b>What does my opponent want?</b> Look at the move they just played.</li><li><b>Can I win something?</b> Look at checks, captures and threats, in that order.</li>
        <li><b>Is my move safe?</b> Imagine it on the board, then look for the best answer to it.</li></ol>
        <p>Nothing to win and nothing to defend? Then make a plan. The lessons below show you how, one step at a time.</p></section>
      <section className="stack"><h2>Think it through</h2><p className="muted">One position from a master game, five small steps. You look, choose, see the answer, and then use the idea yourself.</p><PlanList /></section>
      <section className="stack"><h2>Plans and good squares</h2><p className="muted">What to do when there is nothing to win at once.</p><LessonList area="positional" /></section>
      <section className="stack"><h2>Famous attacks</h2><p className="muted">First a map: where your pieces must stand. Then the attack, step by step. Then you do it.</p><Attacks /></section>
      <section className="stack"><h2>Checkmates in real games</h2><p className="muted">From one move to five and more.</p><Mates /></section>
      <section className="stack"><h2>Tactics</h2><p className="muted">Short tricks that win material or give checkmate.</p><LessonList area="tactics" /></section>
    </div>
  )
}

/** Checkmates from real games. They happen in the middlegame, so they are shown there. */
function Mates() {
  const { data: all } = useAsync(() => loadPuzzles(), [])
  const count = (k: string) => all?.filter((p) => p.themes.includes(SETS[k]?.themes[0] ?? k)).length
  return <ul className="list">{MATES.map(([k, n]) => <li key={k}><button className="item" onClick={() => go(`puzzles/${k}`)}><b>{n}</b><span>{SETS[k]?.about ?? (k === 'backRankMate' ? 'The king is trapped behind its own pawns.' : 'A knight mates a king that its own pieces shut in.')}</span><span className="side">{count(k) ? `${count(k)} puzzles` : ''}</span></button></li>)}</ul>
}

const MATES: [string, string][] = [['m1', 'Mate in 1'], ['m2', 'Mate in 2'], ['m3', 'Mate in 3'], ['m4', 'Mate in 4'], ['m5', 'Mate in 5 or more'], ['backRankMate', 'Back-rank mates'], ['smotheredMate', 'Smothered mates']]
function Endgame() {
  const mates = ['queen-mate', 'rook-mate']
  return (
    <div className="stack" style={{ gap: 32 }}>
      <section className="stack"><h2>The two basic checkmates</h2><p className="muted">Learn these first. Every won ending finishes with one of them.</p>
        <LessonList area="endgame" only={(l) => mates.includes(l.id)} />
</section>
      <section className="stack"><h2>Exact endings</h2><p className="muted">Few pieces, clear rules. One right move often decides everything.</p><LessonList area="endgame" only={(l) => !mates.includes(l.id)} /></section>
    </div>
  )
}

/** One or two sentences, so a definition in the list is never cut in half. */
const brief = (l: Lesson) => { const s = l.what.split(/(?<=\.) /); return s[1] && (s[0] + s[1]).length < 130 ? `${s[0]} ${s[1]}` : s[0] }
function LessonList({ area, only = () => true }: { area: Lesson['area']; only?: (l: Lesson) => boolean }) {
  const done = useStore((s) => s.profile.lessons)
  return <ul className="list">{LESSONS.filter((l) => l.area === area && only(l)).map((l) => {
    const d = done[l.id]
    return <li key={l.id}><button className="item" onClick={() => go(`learn/${area}/${l.id}`)}><b>{l.title}</b><span>{brief(l)}</span><span className="side">{d?.after !== undefined ? `Last check: ${d.after} of 3` : d?.done ? 'Read' : ''}</span></button></li>
  })}</ul>
}

function Words() {
  const [q, setQ] = useState('')
  const xs = Object.entries(GLOSSARY).filter(([w, t]) => `${w} ${t}`.toLowerCase().includes(q.toLowerCase()))
  return <div className="stack"><div className="field"><label htmlFor="word">Find a word</label><input id="word" value={q} onChange={(e) => setQ(e.target.value)} placeholder="For example: pin" /></div>
    {xs.length ? <dl className="words">{xs.map(([w, t]) => <div key={w}><dt>{w[0].toUpperCase() + w.slice(1)}</dt><dd>{t}</dd></div>)}</dl> : <p className="muted">No word matches "{q}".</p>}</div>
}

// ------------------------------------------------------------------ openings
function Openings() {
  const [side, setSide] = useState<'w' | 'b'>('w')
  const [taste, setTaste] = useState('')
  const [level, setLevel] = useState(1)
  const [asked, setAsked] = useState(false)
  const mine = useStore((s) => s.mine)
  const best = suggest(side, taste || null, level)
  const row = (o: Opening) => <li key={o.id}><button className="item" onClick={() => go(`learn/openings/${o.id}`)}><b>{o.name}</b><span>{o.what}</span><span className="side">{['', 'Good first choice', 'Some experience', 'Experienced'][o.level]}{ratingOf(o.id) && <><br /><b className="num">{ratingOf(o.id)!.total.toFixed(1)}</b> of 10</>}</span></button></li>
  return (
    <div className="stack" style={{ gap: 32 }}>
      <Recommend side={side} onPlay={startWith} />
      <section className="stack"><h2>Help me choose</h2>
        <div className="row"><label>I play <select style={{ width: 'auto' }} value={side} onChange={(e) => { setSide(e.target.value as 'w' | 'b'); setAsked(true) }}><option value="w">White</option><option value="b">Black</option></select></label>
          <label>I like <select style={{ width: 'auto' }} value={taste} onChange={(e) => { setTaste(e.target.value); setAsked(true) }}><option value="">anything</option><option value="attacking">attacking</option><option value="solid">safe and solid</option><option value="simple">simple plans</option><option value="positional">slow strategy</option></select></label>
          <label>I am <select style={{ width: 'auto' }} value={level} onChange={(e) => { setLevel(Number(e.target.value)); setAsked(true) }}><option value={1}>a beginner</option><option value={2}>getting better</option><option value={3}>experienced</option></select></label></div>
        <p aria-live="polite">{asked ? 'These fit you best' : 'Good places to start'}: {best.map((o, i) => <span key={o.id}>{i > 0 && ', '}<button className="link" onClick={() => go(`learn/openings/${o.id}`)}>{o.name}</button></span>)}.</p></section>
      <section className="stack"><h2>Seven rules for every opening</h2><ol className="rules">{PRINCIPLES.map((p) => <li key={p.title}><b>{p.title}.</b> <Explained text={p.text} /></li>)}</ol></section>
      <section className="stack"><h2>My own openings</h2><p>Invent your own first moves, like the great players did. The engine tells you how sound they are.</p>{mine.length > 0 && <MyList mine={mine} />}<div><button onClick={() => go('learn/openings/new')}>Make an opening</button></div></section>
      {(['w', 'b'] as const).map((c) => <section key={c} className="stack"><h2>{c === 'w' ? 'Openings for White' : 'Openings for Black'}</h2><ul className="list">{OPENINGS.filter((o) => o.side === c).map(row)}</ul></section>)}
    </div>
  )
}

/** Opens the game setup with this opening chosen. */
export const startWith = (o: Opening) => { setSettings({ color: o.side }); go(`play/new/${o.id}`) }

function OpeningPage({ o }: { o: Opening }) {
  const [tab, setTab] = useState<'map' | 'steps' | 'practise' | 'about'>(() => (blueprintOf(o.id) ? 'map' : 'steps'))
  const [sure, setSure] = useState<string[] | null>(null)
  const line = useLine()
  const base = new Chess().fen()
  const { data: code } = useAsync(() => openingTrail(o.moves).then((t) => t.eco), [o.id])
  const main = useMemo(() => fenAfter(base, o.moves), [base, o])
  const show = (san: string[], title: string) => line.open({ fen: base, san, title })
  const note = line.line?.san === o.moves ? o.notes[line.at] : undefined
  const play = (moves: string[]) => { const s = getState().settings; setLive(moves.reduce((g, u) => withMove(g, u), newGame({ me: o.side, level: s.level, style: s.style, clock: s.clock, opening: o.id }))); setSettings({ color: o.side }); go('play') }
  const askPlay = (moves: string[] = []) => (getState().live?.pgn ? setSure(moves) : play(moves))
  return (
    <Page wide title={o.name} lead={`${o.side === 'w' ? 'For White' : 'For Black'}. Family ${o.eco} in opening books${code && code !== o.eco ? `, this line is ${code}` : ''}.`} actions={<button onClick={() => go('learn/openings')}>All openings</button>}>
      <Tabs label="View" value={tab} onChange={(t) => { line.close(); setTab(t) }} items={[['map', 'The map'], ['steps', 'Every move'], ['practise', 'Practise'], ['about', 'About']]} />
      {tab === 'map' ? <MapView o={o} onPlay={() => askPlay()} /> : tab === 'steps' ? <Guided o={o} onPractise={() => setTab('practise')} /> : tab === 'practise' ? <Varied o={o} onPlayOn={askPlay} /> : (
        <div className="study">
          <div className="hold"><Board fen={line.view?.fen ?? main} side={o.side} last={line.view?.uci} />
            {line.line ? <LineBar v={line} back="Close the line" /> : <p className="muted small">The position after the main moves.</p>}
            {note && <p className="notice"><Explained text={note} /></p>}</div>
          <div className="prose">
            <section className="prose"><h2>What is it?</h2><p><Explained text={o.what} /></p><p className="num">{numbered(o.moves)}</p><div className="row"><button className="primary" onClick={() => show(o.moves, o.name)}><PlayIcon size={15} aria-hidden /> Go through the moves</button><button onClick={() => askPlay()}>Play a game with it</button></div></section>
            <Marks o={o} />
            <section className="prose"><h2>Why play it?</h2><p><Explained text={o.why} /></p></section>
            <section className="prose"><h2>What is it trying to do?</h2><p><Explained text={o.goal} /></p></section>
            <section className="prose"><h2>What will your opponent do?</h2><ul className="list">{o.replies.map((r) => <li key={r.name}><button className="item" onClick={() => show(r.moves, r.name)}><b>{r.name}</b><span>{r.text}</span><span className="side">Show it</span></button></li>)}</ul></section>
            <section className="prose"><h2>Mistakes to avoid</h2><ul>{o.mistakes.map((m) => <li key={m}><Explained text={m} /></li>)}</ul></section>
            <section className="prose"><h2>What next, in the middlegame?</h2><ul>{o.plans.map((m) => <li key={m}><Explained text={m} /></li>)}</ul></section>
            {o.trap && <section className="prose"><h2>A trap to know: {o.trap.name}</h2><p><Explained text={o.trap.text} /></p><div><button onClick={() => show(o.trap!.moves, o.trap!.name)}>Show the trap</button></div></section>}
          </div>
        </div>
      )}
      {sure && <Confirm title="Leave your current game?" text="You have a game in progress. A new game throws it away." yes="Start new game" onYes={() => play(sure)} onClose={() => setSure(null)} />}
    </Page>
  )
}
function Marks({ o }: { o: Opening }) {
  const r = ratingOf(o.id); const n = NOTES[o.id]; const s = SCORES[o.id]
  if (!r) return null
  return <section className="prose"><h2>Learner rating</h2>
    <div className="mark"><b>{r.total.toFixed(1)}</b><span>out of 10</span></div>
    <dl className="facts"><div><dt>Sound (measured by the engine)</dt><dd>{r.sound.toFixed(1)}</dd></div><div><dt>Easy to learn (our opinion)</dt><dd>{n.ease}</dd></div><div><dt>Attacking chances (our opinion)</dt><dd>{n.attack}</dd></div></dl>
    <details className="more"><summary>Where do these marks come from?</summary><p>Only the first mark is measured: Stockfish checked every move of the main line, 17 half-moves deep. {s.lost < 1 ? 'Your moves give nothing away.' : `Your moves give away about ${Math.round(s.lost)} of 100 winning chances${s.worst ? `, most of it with ${s.worst}` : ''}.`} After it the engine says {s.score} from White's side. The other two marks are opinions for learners, not measurements. The total counts sound 40%, easy to learn 35% and attacking chances 25%.</p></details>
    <div className="cols" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}><div><h3>Good sides</h3><ul>{n.good.map((x) => <li key={x}><Explained text={x} /></li>)}</ul></div><div><h3>Weak sides</h3><ul>{n.bad.map((x) => <li key={x}><Explained text={x} /></li>)}</ul></div></div></section>
}

export function Trainer({ o, onDone }: { o: Opening; onDone?: (ok: boolean) => void }) {
  const lines = [{ name: 'Main line', moves: o.moves }, ...o.replies]
  const [which, setWhich] = useState(0)
  const [n, setN] = useState(0)
  const [slip, setSlip] = useState('')
  const [slips, setSlips] = useState(0)
  const [show, setShow] = useState(false)
  const saved = useRef(false)
  const moves = lines[which].moves
  const fen = useMemo(() => fenAfter(new Chess().fen(), moves.slice(0, n)), [moves, n])
  const mine = new Chess(fen).turn() === o.side
  const done = n >= moves.length
  useEffect(() => {
    if (done) { if (!saved.current) { saved.current = true; recordCard(`op:${o.id}`, slips < 2); recordSkill('opening', slips < 2); onDone?.(slips < 2) } return }
    if (mine) return
    const id = setTimeout(() => { setN(n + 1); sound('move') }, 550)
    return () => clearTimeout(id)
  }, [n, mine, done, o.id, slips, onDone])
  const next = !done ? new Chess(fen).move(moves[n]) : null
  const ai = () => { const t = tell(fen, toUci(next!), o.side, which === 0 ? o.notes[n + 1] : undefined); say(spoken('You play', next!.san, t)); setSlips(slips + 1); setSlip(''); setShow(false); setN(n + 1); sound('move') }
  const restart = (w = which) => { setWhich(w); setN(0); setSlip(''); setSlips(0); setShow(false); saved.current = false }
  const move = (uci: string) => {
    if (next && uci === toUci(next)) { setSlip(''); setShow(false); setN(n + 1); sound('move'); return }
    setSlips(slips + 1); setSlip(`${new Chess(fen).move(parseUci(uci)).san} is not the move in this line.`)
  }
  const note = which === 0 ? o.notes[n] : undefined
  const mark: Mark[] = show && next ? [{ square: next.from as Square, tone: 'good' }, { square: next.to as Square, tone: 'good' }] : []
  const last = n ? (() => { const c = new Chess(fenAfter(new Chess().fen(), moves.slice(0, n - 1))); return toUci(c.move(moves[n - 1])) })() : null
  return (
    <div className="study"><div className="hold"><Board fen={fen} side={o.side} move={mine && !done ? o.side : null} onMove={move} marks={mark} last={last} /></div>
      <div className="stack">
        <label className="field"><b>Line</b><select value={which} onChange={(e) => restart(Number(e.target.value))}>{lines.map((l, i) => <option key={l.name} value={i}>{l.name}</option>)}</select></label>
        <h2>{done ? (slips === 0 ? 'Perfect. No slips.' : `Done, with ${slips} slip${slips > 1 ? 's' : ''}.`) : mine ? `Play move ${Math.floor(n / 2) + 1} for ${o.side === 'w' ? 'White' : 'Black'}` : 'Your opponent answers…'}</h2>
        {n > 0 && <p className="num muted">{numbered(moves.slice(0, n))}</p>}
        {note && <p className="notice"><Explained text={note} /></p>}
        {slip && !done && <p className="notice bad" role="status">{slip} Think about the centre, your pieces and your king.</p>}
        {show && next && <p className="notice">The move is <b>{next.san}</b> ({moveWords(next.san)}).</p>}
        <div className="row">{!done && mine && <AiButton onClick={ai} />}{!done && mine && <button onClick={() => { setShow(true); setSlips(slips + 1) }}>Show me the move</button>}<button className={cx(done && 'primary')} onClick={() => restart()}>Start again</button></div>
        {done && <p className="muted">This opening will come back in your daily training when it is time to repeat it.</p>}
      </div></div>
  )
}

// ------------------------------------------------------------------ lessons
/** Three questions that test this lesson's idea with positions the player has not seen here. */
export function checkFor(l: Lesson, all: Puzzle[], n = 3): Exercise[] {
  if (CONCEPTS[l.id] && l.id !== 'pin') { const t = spotTasks(l.id, all.map((p) => start(p).fen), n); if (t.length >= n) return t.map((task) => ({ kind: 'task', task })) }
  const themes = l.themes?.length ? l.themes : ['mateIn2']
  const pool = l.sacrifice ? all.filter((p) => sacrificeOf(p) === l.sacrifice) : all
  const skip = new Set<string>()
  const out: Exercise[] = []
  while (out.length < n) { const p = choosePuzzle(pool, getState().profile, themes, skip); if (!p) break; skip.add(p.id); out.push({ kind: 'puzzle', puzzle: p }) }
  return out
}

function LessonPage({ l }: { l: Lesson }) {
  const { data: all, error } = useAsync(() => loadPuzzles(), [])
  const rec = useStore((s) => s.profile.lessons[l.id])
  const [mode, setMode] = useState<'read' | 'before' | 'tasks' | 'after'>('read')
  const items = useMemo(() => (mode === 'before' || mode === 'after' ? checkFor(l, all ?? []) : mode === 'tasks' ? l.tasks.map((task): Exercise => ({ kind: 'task', task })) : []), [mode, l, all])
  const sibs = LESSONS.filter((x) => x.area === l.area)
  const next = sibs[sibs.indexOf(l) + 1]
  const skill = (ok: boolean) => recordSkill(l.area === 'positional' ? `pos:${l.id}` : l.area === 'endgame' ? 'endgame' : `tac:${l.id}`, ok)
  if (mode !== 'read') return (
    <Page wide title={l.title} lead={mode === 'before' ? 'What do you know already? Three quick questions before the lesson.' : mode === 'after' ? 'Three fresh positions. See what you can do now.' : 'Try it yourself.'} actions={<button onClick={() => setMode('read')}>Back to the lesson</button>}>
      <Series key={mode} items={items} onEach={(_, ok) => skill(ok)} onFinish={(right) => recordLesson(l.id, mode === 'before' ? { before: right } : mode === 'after' ? { after: right, done: true } : { done: true })}
        finish={(right) => mode === 'before' ? <><p>{right === 3 ? 'You know this well. The lesson can still sharpen it.' : 'Good to know. Now read the lesson, then check again.'}</p><div><button className="primary" onClick={() => setMode('read')}>Read the lesson</button></div></>
          : mode === 'after' ? <><p>{rec?.before !== undefined ? `Before the lesson: ${rec.before} of 3. Now: ${right} of 3.` : `You solved ${right} of 3.`} {right < 2 ? 'Read the lesson once more, then try again tomorrow.' : ''}</p><p className="muted small">Three questions are a quick check, not proof. Your Progress page follows this over time.</p><div className="row"><button onClick={() => setMode('read')}>Read it again</button>{next && <button className="primary" onClick={() => go(`learn/${l.area}/${next.id}`)}>Next: {next.title}</button>}</div></>
            : <div className="row"><button className="primary" onClick={() => setMode('after')}>Check what I learned</button><button onClick={() => setMode('read')}>Back to the lesson</button></div>} />
    </Page>
  )
  return (
    <Page wide title={l.title} lead={<Explained text={l.what} />} actions={<button onClick={() => go(`learn/${l.area === 'endgame' ? 'endgame' : 'middlegame'}`)}>All lessons</button>}>
      {error && <p className="notice bad">{error}</p>}
      {rec?.before === undefined && rec?.after === undefined && all && <p className="notice"><span>New here? See what you know already, so you can measure your progress.</span><button onClick={() => setMode('before')}>Three quick questions first</button></p>}
      {l.demos.map((d) => <DemoView key={d.title} d={d} />)}
      <div className="cols"><section className="prose"><h2>How to do it</h2><ol>{l.how.map((h) => <li key={h}><Explained text={h} /></li>)}</ol></section>
        <section className="prose"><h2>Common mistakes</h2><ul>{l.mistakes.map((h) => <li key={h}><Explained text={h} /></li>)}</ul></section></div>
      {all && (l.themes?.length ?? 0) > 0 && l.area !== 'positional' && <RealExample l={l} all={all} />}
      <div className="row">{l.tasks.length > 0 && <button className="primary big" onClick={() => setMode('tasks')}>Practise this</button>}{all ? <button className={cx('big', !l.tasks.length && 'primary')} onClick={() => setMode('after')}>{l.tasks.length ? 'Check what I learned' : 'Practise this'}</button> : !error && <Busy>Loading positions</Busy>}</div>
    </Page>
  )
}

function DemoView({ d }: { d: Demo }) {
  const line = useLine()
  const side = d.fen.split(' ')[1] as 'w' | 'b'
  return (
    <section className="study"><div className="hold"><Board fen={line.view?.fen ?? d.fen} side={side} last={line.view?.uci} arrows={line.view ? [] : d.arrows} marks={line.view ? [] : d.marks} label={d.title} />{line.line && <LineBar v={line} back="Back to the start position" />}</div>
      <div className="stack"><h2>{d.title}</h2><p><Explained text={d.text} /></p>{d.san && <div><button className="primary" onClick={() => line.open({ fen: d.fen, san: d.san! })}><PlayIcon size={15} aria-hidden /> Play the moves</button></div>}</div></section>
  )
}

/** One easy puzzle of this theme, shown solved: the idea in a real game. */
function RealExample({ l, all }: { l: Lesson; all: Puzzle[] }) {
  const p = useMemo(() => all.filter((x) => (l.sacrifice ? sacrificeOf(x) === l.sacrifice : x.themes.includes(l.themes![0]))).sort((a, b) => a.rating - b.rating)[2], [l, all])
  if (!p) return null
  const s = start(p)
  const fen = fenAfter(s.fen, s.intro ? [s.intro] : [])
  const c = new Chess(fen)
  const san = s.solution.map((u) => c.move(parseUci(u)).san)
  return <DemoView d={{ title: 'From a real game', fen, san, text: `This position comes from a real online game. ${fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move. Look for the idea first, then play the moves.` }} />
}
