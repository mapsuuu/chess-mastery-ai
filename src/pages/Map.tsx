// Piece maps: your pieces only, one step at a time. Then you build the map yourself. Also the famous attacks and "My plan".
import { Check, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { ATTACKS, attackKey, realGames, type Attack } from '../content/attacks.ts'
import { blueprintOf, type Blueprint, type MapStep } from '../content/blueprints.ts'
import { lessonById } from '../content/lessons.ts'
import { OPENINGS, openingById, type Opening } from '../content/openings.ts'
import { NAME, parseUci, toUci, withTurn } from '../core/board.ts'
import type { Arrow, Color, Mark, Square } from '../core/types.ts'
import { recordLesson } from '../store/record.ts'
import { setSettings, useStore } from '../store/state.ts'
import { loadPuzzles } from '../training/puzzles.ts'
import { ENDGAMES, ENDGAME_PATH, mapKey, nextLesson } from '../training/recommend.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, cx, Explained, go, moveWords, Page, Tabs } from '../ui/bits.tsx'
import { cap, ReadAloud, VoiceSwitch } from '../ui/Coach.tsx'
import { ExerciseView, Series } from '../ui/Exercises.tsx'
import { useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { hush, say } from '../ui/voice.ts'
import { Ladder } from './Path.tsx'

const arrow = (from: string, to: string, tone: Arrow['tone'] = 'good'): Arrow => ({ from: from as Square, to: to as Square, tone })
export const stepWords = (s: MapStep) => (s.trade ? `The ${NAME[s.piece]} on ${s.to} is traded` : cap(moveWords(s.san)))

export function MapView({ o, onPlay }: { o: Opening; onPlay: () => void }) {
  const b = useMemo(() => blueprintOf(o.id)!, [o])
  const [build, setBuild] = useState(false)
  return build ? <BuildMap key="b" b={b} o={o} onBack={() => setBuild(false)} onPlay={onPlay} /> : <ShowMap key="s" b={b} o={o} onBuild={() => setBuild(true)} onPlay={onPlay} />
}

function PhaseList({ b, done, now, onGo }: { b: Blueprint; done: (s: MapStep) => boolean; now?: MapStep; onGo?: (s: MapStep) => void }) {
  return <ol className="map-phases">{b.phases.map((p, i) => <li key={p.name} className={cx(p.steps.every(done) && 'done')}><b>Phase {i + 1}: {p.name}</b>
    <ul>{p.steps.map((s) => <li key={s.san + s.fen} className={cx(done(s) && 'done', s === now && 'now')}>{onGo ? <button className="quiet" aria-current={s === now || undefined} onClick={() => onGo(s)}>{done(s) && <Check size={14} aria-hidden />}{stepWords(s)}</button> : <span>{done(s) && <Check size={14} aria-hidden />}{done(s) ? stepWords(s) : '…'}</span>}</li>)}</ul></li>)}</ol>
}

function ShowMap({ b, o, onBuild, onPlay }: { b: Blueprint; o: Opening; onBuild: () => void; onPlay: () => void }) {
  const steps = useMemo(() => b.phases.flatMap((p, phase) => p.steps.map((s) => ({ ...s, ref: s, phase }))), [b])
  const [n, setN] = useState(0)
  useEffect(() => () => hush(), [])
  const s = n >= 1 && n <= steps.length ? steps[n - 1] : null
  const middle = n === steps.length + 1; const end = n === steps.length + 2
  const words = (k: number) => { const x = steps[k - 1]; if (k === 0) return ''; if (k === steps.length + 1) return `Now the middlegame. Our aim: ${b.middle.aim} ${b.middle.steps.join(' ')}`; if (k > steps.length) return `The endgame. ${ENDGAMES[o.id]}`
    return `${k === 1 || steps[k - 2].phase !== x.phase ? `Phase ${x.phase + 1}. ${b.phases[x.phase].name}. ` : ''}${stepWords(x)}. ${x.why}` }
  const to = (k: number) => { setN(k); if (k > n) sound('move'); if (k) say(words(k)); else hush() }
  const press: Mark[] = b.middle.press.map((square) => ({ square, tone: 'bad' }))
  return (
    <div className="study course">
      <div className="hold">
        <Board fen={n === 0 ? b.start : steps[Math.min(n, steps.length) - 1].fen} side={b.side} last={s?.uci} arrows={s?.uci ? [arrow(s.uci.slice(0, 2), s.uci.slice(2, 4))] : middle ? b.middle.arrows.map((a) => arrow(a.slice(0, 2), a.slice(2))) : []} marks={middle ? press : []} label="Your pieces only" />
        <div className="row stepbar"><button className="icon" aria-label="Back one step" disabled={!n} onClick={() => to(n - 1)}><ChevronLeft size={20} /></button>
          {end ? <button className="primary grow" onClick={onBuild}>Now you build it</button> : <button className="primary grow" onClick={() => to(n + 1)}>{n ? 'Next' : 'Show me'} <ChevronRight size={18} aria-hidden /></button>}
          <button className="icon" aria-label="Start again" onClick={() => to(0)}><RotateCcw size={17} /></button><VoiceSwitch /></div>
      </div>
      <div className="stack">
        <section className="block reason" aria-live="polite">
          {n === 0 ? <><h2>Your map</h2><p>The board shows only your pieces. First learn where they go. Later the other side joins.</p></>
            : middle ? <><p className="muted small">Middlegame</p><h2>{b.middle.aim}</h2><ol className="aim-steps">{b.middle.steps.map((x) => <li key={x}><Explained text={x} /></li>)}</ol><p className="muted small">Red squares: put pressure here.</p></>
              : end ? <><p className="muted small">Endgame</p><h2>Few pieces are left</h2><p><Explained text={ENDGAMES[o.id]} /></p><p>In a real game the coach looks at the board and tells you what kind of endgame it is.</p></>
                : <><p className="muted small">Phase {s!.phase + 1} of 3: {b.phases[s!.phase].name}</p><h2>{stepWords(s!)}</h2><p><Explained text={s!.why} /></p></>}
          {n > 0 && <div><ReadAloud text={words(n)} /></div>}
        </section>
        <PhaseList b={b} now={s?.ref} done={(x) => steps.findIndex((y) => y.ref === x) < n} onGo={(x) => to(steps.findIndex((y) => y.ref === x) + 1)} />
        <div className="row"><button onClick={onBuild}>Build it yourself</button><button onClick={onPlay}>Play a game with it</button></div>
        <p className="muted small">This is a map, not a rule. If they attack something, look after that first.</p>
      </div>
    </div>
  )
}

/** You place the pieces from memory. Inside a phase the order is free. */
function BuildMap({ b, o, onBack, onPlay }: { b: Blueprint; o: Opening; onBack: () => void; onPlay: () => void }) {
  const [fen, setFen] = useState(b.start)
  const [did, setDid] = useState<MapStep[]>([])
  const [slip, setSlip] = useState(''); const [helped, setHelped] = useState(0); const [last, setLast] = useState('')
  const at = b.phases.findIndex((p) => p.steps.some((s) => !did.includes(s)))
  const left = at < 0 ? [] : b.phases[at].steps.filter((s) => !did.includes(s))
  const cut = left.findIndex((s) => s.trade); const open = cut < 0 ? left : left.slice(0, cut)
  const over = at < 0
  useEffect(() => () => hush(), [])
  useEffect(() => { if (over) { recordLesson(mapKey(o), { done: true }); sound('good'); say(helped ? 'The map is ready.' : 'Perfect. You know this map.') } }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const place = (s: MapStep, uci: string, now = fen) => {
    const c = new Chess(now, { skipValidation: true }); c.move(parseUci(uci)); let f = withTurn(c.fen(), b.side); const add = [s]
    // Trades happen by themselves when the moves before them are done.
    const rest = left.filter((x) => x !== s)
    while (rest[0]?.trade) { const t = rest.shift()!; const x = new Chess(f, { skipValidation: true }); x.remove(t.to); f = x.fen(); add.push(t) }
    setFen(f); setDid([...did, ...add]); setLast(uci); setSlip(''); sound('move')
  }
  const legalFor = (s: MapStep) => new Chess(fen, { skipValidation: true }).moves({ verbose: true }).find((m) => (s.san.startsWith('O') ? m.san === s.san : m.piece === s.piece && m.to === s.to && (s.piece === 'p' || m.from === s.uci.slice(0, 2) || !s.uci)))
  const onMove = (uci: string) => {
    const m = new Chess(fen, { skipValidation: true }).move(parseUci(uci))
    const s = open.find((x) => (x.san.startsWith('O') ? m.san === x.san : x.piece === m.piece && x.to === m.to))
    if (s) place(s, uci); else setSlip(`${cap(moveWords(m.san))} is not in this phase. Think: ${b.phases[at].name}.`)
  }
  const show = () => { for (const s of open) { const m = legalFor(s) ?? new Chess(fen, { skipValidation: true }).moves({ verbose: true }).find((x) => x.piece === s.piece && x.to === s.to); if (m) { setHelped(helped + 1); place(s, toUci(m)); say(`${stepWords(s)}. ${s.why}`); return } } }
  const again = () => { setFen(b.start); setDid([]); setHelped(0); setSlip(''); setLast('') }
  return (
    <div className="study course">
      <div className="hold"><Board fen={fen} side={b.side} move={over ? null : b.side} onMove={onMove} last={last} label="Build your map" />
        <div className="row stepbar"><button onClick={onBack}><ChevronLeft size={18} aria-hidden /> Map</button>{over ? <button className="primary grow" onClick={onPlay}>Play a game with it</button> : <button className="grow" onClick={show}>Show me one</button>}<button className="icon" aria-label="Start again" onClick={again}><RotateCcw size={17} /></button></div></div>
      <div className="stack" aria-live="polite">
        <h2>{over ? (helped ? 'The map is ready' : 'Perfect. You know this map.') : `Phase ${at + 1}: ${b.phases[at].name}`}</h2>
        {!over && <p>Put your pieces where they belong. {open.length > 1 ? `${open.length} moves, in any order.` : 'One move.'}</p>}
        {slip && <p className="notice bad" role="status">{slip}</p>}
        {over && <p className="notice good"><span>Now the middlegame: <b>{b.middle.aim}</b></span></p>}
        <PhaseList b={b} done={(s) => did.includes(s)} />
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ famous attacks
/** Your pieces, the enemy king and the pawns around it. Everything else is left out. */
export function attackMap(fen: string): string {
  const c = new Chess(fen, { skipValidation: true }); const me = c.turn(); const all = c.board().flat().filter((p) => !!p)
  const k = all.find((p) => p.color !== me && p.type === 'k')!.square
  for (const p of all) if (p.color !== me && p.type !== 'k' && !(p.type === 'p' && Math.abs(p.square.charCodeAt(0) - k.charCodeAt(0)) <= 1 && Math.abs(Number(p.square[1]) - Number(k[1])) <= 1)) c.remove(p.square)
  return c.fen()
}
export function Attacks() {
  const done = useStore((s) => s.profile.lessons)
  return <ul className="list">{ATTACKS.map((a) => <li key={a.id}><button className="item" onClick={() => go(`learn/attacks/${a.id}`)}><b>{a.name}</b><span>{a.what}</span><span className="side">{done[attackKey(a)]?.done ? 'Done' : a.star}</span></button></li>)}</ul>
}
export function AttackPage({ a }: { a: Attack }) {
  const [tab, setTab] = useState<'map' | 'watch' | 'do' | 'games'>('map')
  const [n, setN] = useState(0)
  const { data: all } = useAsync(() => loadPuzzles(), [])
  const games = useMemo(() => (all ? realGames(a, all).slice(0, 5) : null), [all, a])
  const steps = useMemo(() => { const c = new Chess(a.fen); return a.san.map((s) => { const m = c.move(s); return { fen: c.fen(), uci: toUci(m), san: m.san } }) }, [a])
  const side = new Chess(a.fen).turn() as Color
  useEffect(() => () => hush(), [])
  const role = tab === 'map' && n ? a.roles[n - 1] : null
  const max = tab === 'map' ? a.roles.length : steps.length
  const words = (t: 'map' | 'watch', k: number) => (k < 1 ? a.what : t === 'map' ? a.roles[k - 1].text : `${cap(moveWords(steps[k - 1].san))}. ${a.notes[k - 1]}`)
  const to = (k: number) => { setN(k); sound('move'); say(words(tab as 'map', k)) }
  const open = (t: typeof tab) => { hush(); setN(0); setTab(t) }
  const own = useMemo(() => ({ id: `attack-${a.id}`, fen: a.fen, moves: steps.map((s) => s.uci).join(' '), themes: a.themes, rating: 800, own: true as const }), [a, steps])
  const finish = <button className="primary" onClick={() => open('games')}>Now real games</button>
  return (
    <Page wide title={a.name} lead={`${a.star}. ${a.what}`} actions={<button onClick={() => go('learn/plan')}>My plan</button>}>
      <Tabs label="Step" value={tab} onChange={open} items={[['map', '1. Map'], ['watch', '2. Watch'], ['do', '3. Do it'], ['games', '4. Games']]} />
      {tab === 'do' ? <ExerciseView key={a.id} x={{ kind: 'puzzle', puzzle: own as never }} onDone={() => recordLesson(attackKey(a), { done: true })} next={finish} />
        : tab === 'games' ? (!games ? <Busy>Loading games</Busy> : <Series items={games.map((puzzle) => ({ kind: 'puzzle' as const, puzzle }))} finish={(r) => <div className="stack"><h2>{r} of {games.length} right</h2><p>These came from real games. Look for this picture in your own games.</p><div className="row"><button className="primary" onClick={() => go('learn/plan')}>Back to my plan</button>{a.game && <button onClick={() => go(`masters/${a.game}`)}>See the famous game</button>}</div></div>} />)
          : <div className="study course"><div className="hold">
            <Board fen={tab === 'map' ? attackMap(a.fen) : n ? steps[n - 1].fen : a.fen} side={side} last={tab === 'watch' && n ? steps[n - 1].uci : null} label="The attack"
              arrows={tab === 'map' ? a.roles.slice(0, n).flatMap((r) => (r.to ? [arrow(r.at, r.to, r === role ? 'good' : 'info')] : [])) : n ? [arrow(steps[n - 1].uci.slice(0, 2), steps[n - 1].uci.slice(2, 4), n % 2 ? 'good' : 'bad')] : []} marks={role ? [{ square: role.at, tone: 'good' }] : []} />
            <div className="row stepbar"><button className="icon" aria-label="Back one step" disabled={!n} onClick={() => to(n - 1)}><ChevronLeft size={20} /></button>
              {n < max ? <button className="primary grow" onClick={() => to(n + 1)}>Next <ChevronRight size={18} aria-hidden /></button> : <button className="primary grow" onClick={() => open(tab === 'map' ? 'watch' : 'do')}>{tab === 'map' ? 'Watch the attack' : 'Now you do it'}</button>}<VoiceSwitch /></div></div>
            <div className="stack"><section className="block reason" aria-live="polite"><h2>{tab === 'map' ? (n ? `Piece ${n} of ${max}` : 'Where must your pieces stand?') : n ? `${n % 2 ? 'You play' : 'They play'} ${steps[n - 1].san}` : 'Watch how it works'}</h2>
              <p><Explained text={tab === 'watch' && n ? a.notes[n - 1] || cap(moveWords(steps[n - 1].san)) : words(tab, n)} /></p><div><ReadAloud text={words(tab, n)} /></div></section>
              {tab === 'map' && <><ol className="map-phases roles">{a.roles.map((r, i) => <li key={r.at} className={cx(i < n && 'done', i === n - 1 && 'now')}>{i < n ? r.text : '…'}</li>)}</ol><p className="muted small">The board shows your pieces and their king. When a game looks like this, the attack is near.</p></>}</div></div>}
    </Page>
  )
}

// ------------------------------------------------------------------ my plan
/** The one thing to learn now. The same on Home and in "My plan". */
export function NextCard({ link }: { link?: boolean }) {
  const profile = useStore((s) => s.profile); const plan = useStore((s) => s.settings.plan); const next = nextLesson(profile, plan)
  return <section className="recommend stack"><p className="small muted">Do this next</p><h2>{next.title}</h2><p>{next.why}</p><div className="row"><button className="primary" onClick={() => go(next.to)}>{next.button}</button>{link && <button onClick={() => go('learn/plan')}>See my whole plan</button>}</div></section>
}

export function MyPlan({ onPlay }: { onPlay: (o: Opening) => void }) {
  const profile = useStore((s) => s.profile); const plan = useStore((s) => s.settings.plan)
  const cards: [keyof typeof plan, string, string][] = [['w', 'When you are White', 'You build the same setup almost every game. Less to remember.'], ['e4', 'Black, when White starts e4', 'A strong wall. No weak spots, and your bishop comes out early.'], ['other', 'Black, when White starts with anything else', 'First build a castle for your king. Then attack.']]
  const endLesson = lessonById(ENDGAME_PATH.find((id) => !profile.lessons[id]?.done && profile.lessons[id]?.after === undefined) ?? ENDGAME_PATH[0])!
  const attack = ATTACKS.find((a) => !profile.lessons[attackKey(a)]?.done) ?? ATTACKS[0]
  return (
    <div className="stack" style={{ gap: 28 }}>
      <NextCard />
      <section className="stack"><h2>1. Your openings</h2><p>Only three. Play them every time, and they become your own style.</p>
        <div className="plan-cards">{cards.map(([k, when, why]) => { const o = openingById(plan[k])!; const b = blueprintOf(o.id)!; const last = b.phases.at(-1)!.steps.at(-1)!; const known = profile.lessons[mapKey(o)]?.done
          return <article key={k} className="plan-card"><p className="muted small">{when}</p><h3>{o.name}</h3><Board fen={last.fen} side={b.side} label={`${o.name}: where your pieces go`} /><p>{plan[k] === DEFAULT_PLAN[k] ? why : o.why}</p>
            <div className="row"><button className="primary" onClick={() => go(`learn/openings/${o.id}`)}>{known ? 'See the map again' : 'Learn the map'}</button><button onClick={() => onPlay(o)}>Play it</button></div>
            <label className="small muted">Change <select value={plan[k]} onChange={(e) => setSettings({ plan: { ...plan, [k]: e.target.value } })}>{OPENINGS.filter((x) => (k === 'w' ? x.side === 'w' : x.side === 'b' && (x.against === 'e4') === (k === 'e4'))).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label></article> })}</div></section>
      <section className="stack"><div className="row between"><h2>2. Your hero path</h2><button className="link" onClick={() => go('learn/path')}>Open</button></div><p>One hero, eight small levels. Each level is one pattern that you will see again and again in your games.</p><Ladder /></section>
      <section className="stack"><h2>3. An attack to learn: {attack.name}</h2><p>{attack.what}</p><div className="row"><button onClick={() => go(`learn/attacks/${attack.id}`)}>See its map</button></div>
        <details className="more"><summary>All famous attacks</summary><Attacks /></details></section>
      <section className="stack"><h2>4. An endgame to learn: {endLesson.title}</h2><p>We cannot know which endgame will come. So learn the common ones first. In a game the coach names it and tells you what to do.</p><div><button onClick={() => go(`learn/endgame/${endLesson.id}`)}>Learn this endgame</button></div></section>
    </div>
  )
}
const DEFAULT_PLAN = { w: 'london', e4: 'caro-kann', other: 'kings-indian' }
