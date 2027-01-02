// Ajay's White and Ajay's Black: your own openings. Learn them move by move, play against them, see where the pieces belong, and solve their puzzles.
import { ChevronLeft, Dices, FileText, RotateCcw, Swords } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ajayMap, ajayMove, fromBook, KITS, noteFor, repliesIn, type AjayData, type Answer, type Kit } from '../ajay/ajay.ts'
import { tell } from '../coach/course.ts'
import { milestone, stageOf, type Milestone } from '../coach/teacher.ts'
import { parseUci, toUci } from '../core/board.ts'
import { winChance } from '../core/score.ts'
import type { Arrow, Square } from '../core/types.ts'
import { coachEngine, opponentEngine } from '../engine/browser.ts'
import { Cancelled } from '../engine/engine.ts'
import { chooseMove } from '../opponent/opponent.ts'
import { newGame } from '../store/game.ts'
import { getState, setLive, useStore } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, cx, EvalBar, Explained, go, Page, Tabs } from '../ui/bits.tsx'
import { AiButton, MoveReason, spoken, VoiceSwitch } from '../ui/Coach.tsx'
import { StageBlock } from '../ui/StageBlock.tsx'
import type { Drawing } from '../ui/Claims.tsx'
import { Traps } from './AjayTraps.tsx'
import { ExerciseView } from '../ui/Exercises.tsx'
import { getJson, useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { hush, say } from '../ui/voice.ts'

const START = new Chess().fen()
export const loadAjay = (k: Kit) => getJson<AjayData>(k.file)
const arrow = (uci: string, tone: Arrow['tone']): Arrow => ({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, tone })

/** Ajay AI plays our opening, you play the other colour. */
export function playAjay(k: Kit) {
  const live = getState().live; const me = k.me === 'w' ? 'b' : 'w'
  if (live?.opening !== k.base || live.me !== me || !live.pgn || getState().games.some((g) => g.id === live.id)) setLive(newGame({ me, level: 'hard', style: 'attacker', clock: 0, opening: k.base }))
  go('play')
}

/** You play our opening yourself, and the coach shows stage, aim and arrows. */
export function playOwn(k: Kit) {
  const s = getState().settings; const live = getState().live
  if (live?.opening !== k.base || live.me !== k.me || !live.pgn || getState().games.some((g) => g.id === live.id)) setLive(newGame({ me: k.me, level: s.level, style: s.style, clock: 0, opening: k.base }))
  go('play')
}

export function Ajay({ side, route: [part, id] }: { side: 'w' | 'b'; route: string[] }) {
  const k = KITS[side]; const white = side === 'w'
  const { data, error } = useAsync(() => loadAjay(k), [k])
  const live = useStore((s) => s.live); const games = useStore((s) => s.games)
  const solved = useStore((s) => s.profile.attempts.filter((a) => a.ok && a.id.startsWith(k.puzzle)).length)
  if (!data) return <Page title={k.name}>{error ? <p className="notice bad">{error}</p> : <Busy>Loading your opening</Busy>}</Page>
  if (part === 'learn') return <Learn d={data} k={k} />
  if (part === 'traps') return <Traps d={data} k={k} id={id} />
  if (part === 'places') return <Places d={data} k={k} />
  if (part === 'puzzles') return <AjayPuzzles d={data} k={k} solved={solved} />
  const other = !!live?.pgn && live.opening !== k.base && !games.some((g) => g.id === live.id)
  return (
    <Page title={k.name} lead={white ? 'Your own opening for White: the Ajay Gambit.' : 'Your own opening for Black: the Ajay Black Gambit.'}>
      <div className="notice good"><b>The whole idea in three steps</b>{white ? <ol><li>Play the pawn to e4.</li><li>Play the pawn to d4.</li><li>If a pawn takes on d4, do not take back yet. Bring out your knight to f3 and develop fast.</li></ol>
        : <ol><li>White plays e4? Answer e5. White plays d4? Answer d5.</li><li>Bring out your pieces.</li><li>Strike: push your second centre pawn, d5 or e5, even if it costs a pawn.</li></ol>}</div>
      <p>Every first move by {k.them} has an answer, even a silly one. Later in the game, the chess engine helps when {k.them} plays something we did not train.</p>
      <ul className="list">
        <li><button className="item" onClick={() => go(`${k.base}/learn`)}><b>Learn the opening</b><span>You play {k.us}. You also move {k.them}, so you can ask "what if they play this?"</span></button></li>
        <li><button className="item" onClick={() => go(`${k.base}/places`)}><b>Best places for your pieces</b><span>Where {k.us}'s pieces went in the test games.</span></button></li>
        <li><button className="item" onClick={() => go(`${k.base}/traps`)}><b>Ajay Traps</b><span>{data.big.length} strong traps for the opening, the middlegame and the endgame.</span></button></li>
        <li><button className="item" onClick={() => playOwn(k)}><b>Play it as {k.us}</b><span>The coach shows where you are in the game, your aim, and arrows.{other ? ' This replaces the game you have open.' : ''}</span></button></li>
        <li><button className="item" onClick={() => playAjay(k)}><b>Play against it</b><span>You are {k.them}. Ajay AI is {k.us}.{other ? ' This replaces the game you have open.' : ''}</span></button></li>
        <li><button className="item" onClick={() => go(`${k.base}/puzzles`)}><b>Ajay puzzles</b><span>{data.puzzles.length} positions from its own games, some with a sacrifice. You need at least two moves for each.</span></button></li>
        <li><a className="item more-link guide" href={k.pdf} target="_blank" rel="noreferrer"><b><FileText size={17} aria-hidden /> Guide as a PDF</b><span>Page by page, with board pictures. You can print it.</span></a></li>
      </ul>
      <section className="stack"><h2>How strong is it?</h2>
        <p>It learned from {data.trained.toLocaleString('en')} short training games. Then it played these full games as {k.us}, from the first move to the end:</p>
        <div className="scroll-x"><table className="ajay-table"><thead><tr><th>Opponent</th><th>Won</th><th>Drawn</th><th>Lost</th></tr></thead><tbody>{data.results.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.win}</td><td>{r.draw}</td><td>{r.loss}</td></tr>)}</tbody></table></div>
        <p className="muted small">The strengths are settings of the test opponents, not real people. The ones under 1500 are our own imitation of a beginner. No opening can win every game: {white ? 'with perfect play Black can hold.' : 'White moves first, so Black starts a little behind.'}</p>
      </section>
    </Page>
  )
}

// ------------------------------------------------------------------ learn
function Learn({ d, k }: { d: AjayData; k: Kit }) {
  const me = k.me
  const [moves, setMoves] = useState<string[]>([])
  const [test, setTest] = useState<'show' | 'test'>('show')
  const [answer, setAnswer] = useState<(Answer & { fen: string }) | null>(null)
  const [trouble, setTrouble] = useState('')
  const [slip, setSlip] = useState('')
  const [peek, setPeek] = useState<Arrow[] | null>(null)
  const [thinking, setThinking] = useState(false)
  const [aim, setAim] = useState<Drawing | null>(null)
  const [banner, setBanner] = useState<(Milestone & { n: number }) | null>(null)
  const hints = useStore((s) => s.settings.hints)
  const top = useRef<HTMLDivElement>(null)
  const steps = useMemo(() => { const c = new Chess(); return moves.map((u) => { const before = c.fen(); const m = c.move(parseUci(u)); return { before, san: m.san, uci: u, fen: c.fen(), color: m.color as string, to: m.to as string, piece: m.piece as string } }) }, [moves])
  const fen = steps.at(-1)?.fen ?? START
  const chess = useMemo(() => new Chess(fen), [fen])
  const mine = chess.turn() === me; const over = chess.isGameOver()
  const now = answer?.fen === fen ? answer : null
  const last = steps.at(-1)
  const replies = useMemo(() => (mine ? [] : repliesIn(d.book, fen).slice(0, 6)), [d, fen, mine])

  const stage = useMemo(() => stageOf(fen, me, ajayMap(k, steps[0]?.san), steps), [fen, steps, me, k])
  const old = useRef({ stage, n: 0 })
  useEffect(() => { const b = old.current; old.current = { stage, n: steps.length }; if (steps.length !== b.n + 1) { setBanner(null); return } const m = milestone(b.stage, stage); if (m) setBanner({ ...m, n: steps.length }) }, [stage, steps.length])
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 3400); return () => clearTimeout(t) }, [banner])

  useEffect(() => () => hush(), [])
  useEffect(() => {
    if (!mine || over) return
    const stop = new AbortController(); setTrouble('')
    const first: Answer | null = moves.length ? null : { uci: 'e2e4', score: { cp: 30 }, from: 'book' }
    void (first ? Promise.resolve(first) : ajayMove(coachEngine, d.book, fen, steps.map((s) => s.fen), { signal: stop.signal })).then((a) => {
      if (stop.signal.aborted) return
      setAnswer({ ...a, fen })
      if (test === 'show' && moves.length) say(spoken('You play', new Chess(fen).move(parseUci(a.uci)).san, tell(fen, a.uci, me, noteFor(fen, a.uci))))
    }).catch((e) => { if (!(e instanceof Cancelled)) setTrouble('The chess engine had a problem. Go back one move and try again.') })
    return () => stop.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, mine, over, d])

  const add = (uci: string) => { hush(); sound(chess.get(uci.slice(2, 4) as Square) ? 'take' : 'move'); setSlip(''); setPeek(null); setAim(null); setMoves([...moves, uci]) }
  const back = (n: number) => { hush(); setSlip(''); setPeek(null); setAim(null); setMoves(moves.slice(0, Math.max(0, moves.length - n))) }
  const onMove = (uci: string) => {
    if (!mine) return add(uci)
    if (!now) return
    if (uci === now.uci) return add(uci)
    sound('warn'); setSlip(`${chess.moves({ verbose: true }).find((m) => toUci(m) === uci)?.san} is a legal move, but not the one we trained. ${test === 'test' ? 'Try again, or press "AI move" to see it.' : 'Follow the green arrow.'}`)
  }
  const reply = async (kind: 'silly' | 'strong') => {
    top.current?.scrollIntoView({ block: 'nearest' })
    if (kind === 'silly') { const all = chess.moves({ verbose: true }); return add(toUci(all[Math.floor(Math.random() * all.length)])) }
    setThinking(true)
    try { add(await chooseMove(opponentEngine, fen, 'hard', 'balanced')) } catch { setTrouble('The chess engine had a problem. Please try again.') }
    setThinking(false)
  }

  const told = useMemo(() => (mine && now ? tell(fen, now.uci, me, noteFor(fen, now.uci)) : null), [mine, now, fen, me])
  const san = mine && now ? new Chess(fen).move(parseUci(now.uci)).san : ''
  const show = test === 'show' || !!slip
  // What the opponent's last move did to our chances, measured by the engine.
  const was = last && steps.length > 1 ? fromBook(d.book, steps.at(-2)!.before) : null
  const gain = mine && now && was ? Math.round(winChance(now.score, me) - winChance(was.score, me)) : 0
  const full = Math.floor(moves.length / 2) + 1
  return (
    <Page wide title={`Learn the ${k.gambit}`} actions={<button onClick={() => go(k.base)}>{k.name}</button>}>
      <Tabs label="How to learn" value={test} onChange={(v) => { setTest(v); setSlip('') }} items={[['show', 'Show me'], ['test', 'Test me']]} />
      <div className="study course ajay">
        <div className="hold" ref={top}>
          <div className="board-wrap with-eval"><EvalBar score={now?.score ?? (mine ? null : fromBook(d.book, last?.before ?? '')?.score ?? null)} side={me} />
            <Board fen={fen} side={me} move={over || thinking ? null : chess.turn()} onMove={onMove} last={last?.uci} hints={hints} arrows={aim?.arrows ?? peek ?? (show && told ? told.arrows : [])} marks={aim?.marks ?? (peek || !show ? [] : told?.marks ?? [])} />
            {banner && <div key={banner.n} className="milestone" role="status"><b>{banner.title}</b>{banner.text}</div>}</div>
          <div className="row stepbar">
            <button className="icon" aria-label="Back one move" disabled={!moves.length} onClick={() => back(1)}><ChevronLeft size={20} /></button>
            {mine ? <AiButton onClick={() => now && add(now.uci)} disabled={!now || over} /> : <button className="primary grow" disabled={over || thinking} onClick={() => void reply('strong')}><Swords size={17} aria-hidden /> Strong answer</button>}
            {!mine && <button disabled={over || thinking} onClick={() => void reply('silly')}><Dices size={17} aria-hidden /> Silly answer</button>}
            <button className="icon" aria-label="Start again" onClick={() => back(moves.length)}><RotateCcw size={17} /></button>
            <VoiceSwitch />
          </div>
        </div>
        <div className="stack">
          <div aria-live="polite" className="stack">
            <h2>{over ? (chess.isCheckmate() ? 'Checkmate' : 'The game is drawn') : mine ? (moves.length ? `They played ${last!.san}. Your turn.` : 'Start with the pawn to e4') : thinking ? `${k.them} is thinking…` : `Now move ${k.them}`}</h2>
            {trouble && <p className="notice bad">{trouble}</p>}
            {slip && <p className="notice bad" role="status">{slip}</p>}
            {gain >= 8 && <p className="notice good">That was a mistake by {k.them}. Your chance to win went up by {gain} points out of 100.</p>}
            {mine && !over && (!now ? <Busy>Looking for your best move</Busy> : show ? <MoveReason who="You play" san={san} told={told!} book={now.from === 'book' ? 'From the trained Ajay book.' : `${k.them} left the trained book, so the engine found this move.`} /> : <p>What is the Ajay move here? Play it on the board.</p>)}
            {!mine && !over && <p>Move any {k.them.toLowerCase()} piece you like, even a bad move. Ask yourself: "What if they play this?" Then see your answer.</p>}
            {full === 11 && mine && <div className="notice good"><b>The opening is finished</b><span>Look at your pieces now. Are they on their best places?</span><div className="row"><button onClick={() => go(`${k.base}/places`)}>Show the best places</button></div></div>}
          </div>
          {steps.length > 0 && !over && <StageBlock s={stage} draw={(x) => { setAim(x); top.current?.scrollIntoView({ block: 'nearest' }) }} />}
          {replies.length > 0 && !over && <section className="stack" style={{ gap: 8 }}><h3>What if they play…</h3><ul className="forks">{replies.map((r) => <li key={r.uci}><button onClick={() => { top.current?.scrollIntoView({ block: 'nearest' }); add(r.uci) }}
            onPointerEnter={() => setPeek([arrow(r.uci, 'bad')])} onPointerLeave={() => setPeek(null)}><span><b className="bad-text">{r.san}</b></span>{test === 'show' && <span>you play <b className="good-text">{r.answer}</b></span>}</button></li>)}</ul></section>}
          {steps.length > 0 && <p className="muted small ajay-line">{steps.map((s, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${s.san}`).join(' ')}</p>}
        </div>
      </div>
    </Page>
  )
}

// ------------------------------------------------------------------ best places
function Places({ d, k }: { d: AjayData; k: Kit }) {
  const [on, setOn] = useState<number | null>(null)
  const moved = d.homes.filter((h) => h.from !== h.to)
  const fen = useMemo(() => { const c = new Chess(START); c.clear(); for (const p of new Chess().board().flat()) if (p && (p.color !== k.me || p.type === 'p')) c.put({ type: p.type, color: p.color }, p.square); for (const h of d.homes) { const t = new Chess().get(h.from as Square)!; if (t.type === 'p') c.remove(h.from as Square); c.put({ type: t.type, color: k.me }, h.to as Square) } if (k.me === 'w') { c.remove('e2'); c.put({ type: 'p', color: 'w' }, 'e4') } return c.fen({ skipValidation: true } as never) }, [d, k])
  const shown = on === null ? moved : [moved[on]]
  return (
    <Page wide title="Best places for your pieces" lead="Where each piece of yours stood most often after ten moves, once it had left its first square." actions={<button onClick={() => go(k.base)}>{k.name}</button>}>
      <div className="study course">
        <div className="hold"><Board fen={fen} side={k.me} label="Your pieces on their usual places" arrows={shown.map((h) => arrow(h.from + h.to, 'good'))} marks={shown.map((h) => ({ square: h.to as Square, tone: 'good' as const }))} /><p className="muted small">This picture is a goal, not a real game position. {k.them} has not moved here.</p></div>
        <div className="stack"><ul className="forks">{moved.map((h, i) => <li key={h.from}><button className={cx(on === i && 'on')} aria-pressed={on === i} onClick={() => setOn(on === i ? null : i)}><span><b>{h.piece}</b> on {h.from}</span><span>to <b className="good-text">{h.to}</b> in {h.share} of 100 games</span></button></li>)}</ul>
          <p><Explained text="Use these places when nothing urgent is happening. First look at what Black threatens, and at what you can take." /></p>
          <div className="row"><button className="primary" onClick={() => go(`${k.base}/learn`)}>Practise it on the board</button></div></div>
      </div>
    </Page>
  )
}

// ------------------------------------------------------------------ puzzles
function AjayPuzzles({ d, k, solved }: { d: AjayData; k: Kit; solved: number }) {
  const done = useStore((s) => s.profile.attempts)
  const [i, setI] = useState(() => { const ok = new Set(done.filter((a) => a.ok).map((a) => a.id)); return Math.max(0, d.puzzles.findIndex((p) => !ok.has(p.id))) })
  const p = d.puzzles[i]
  return (
    <Page wide title="Ajay puzzles" lead="Easy ones first. Every move of yours has only one good answer." actions={<button onClick={() => go(k.base)}>{k.name}</button>}>
      <p className="muted">Puzzle {i + 1} of {d.puzzles.length}. Solved so far: {solved}.</p>
      <ExerciseView key={p.id} x={{ kind: 'puzzle', puzzle: p }} onDone={() => {}} next={<button className="primary" autoFocus onClick={() => setI((i + 1) % d.puzzles.length)}>Next puzzle</button>} />
    </Page>
  )
}
