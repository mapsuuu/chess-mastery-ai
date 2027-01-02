// The playing table: board, clocks, live coach, warnings before a move, chat and move list.
import { ArrowLeftRight, Flag, Users, FlipVertical2, Handshake, Lightbulb, RotateCcw, ScanSearch, Undo2, Redo2, Copy } from 'lucide-react'
import { Chess } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ask, type Answer } from '../coach/ask.ts'
import { assessMove, type Assessment } from '../coach/assess.ts'
import { briefing, explainOpponentMove, type Brief } from '../coach/brief.ts'
import { aiProvider, reword } from '../coach/llm.ts'
import { OPENINGS } from '../content/openings.ts'
import { openingName } from '../content/names.ts'
import { findOpening } from '../store/openings.ts'
import { balance, fenAfter, NAME, pieces, toUci, VALUE } from '../core/board.ts'
import type { Claim, Color, PieceSymbol, Score, Square } from '../core/types.ts'
import { coachEngine, opponentEngine } from '../engine/browser.ts'
import { Cancelled } from '../engine/engine.ts'
import { ajayMove, type AjayData } from '../ajay/ajay.ts'
import { getJson } from '../ui/hooks.ts'
import { acceptsDraw, chooseMove, LEVELS, STYLES } from '../opponent/opponent.ts'
import { chessOf, endingOf, finish, follow, newGame, playBoth, switchSides, takeBack, winFor, withMove, type Ending } from '../store/game.ts'
import { saveGame, setLive, useStore, type LiveGame } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, Confirm, cx, EvalBar, Explained, go, moveWords, QualityTag, Tabs } from '../ui/bits.tsx'
import { Evidence } from '../ui/Evidence.tsx'
import { Claims, LineBar, NOTHING, useLine, type Drawing } from '../ui/Claims.tsx'
import { sound } from '../ui/sound.ts'
import { Setup } from './Setup.tsx'
import { nextSteps, pickReply, tell, type Told } from '../coach/course.ts'
import { bookAdvice, decide, jobOf, milestone, stageOf, type Advice, type Milestone, type Stage } from '../coach/teacher.ts'
import { question, report, type Question, type Report } from '../coach/assessment.ts'
import { currentLevel } from '../training/path.ts'
import { blueprintOf } from '../content/blueprints.ts'
import { planOpening } from '../training/recommend.ts'
import { AiButton, GamePlan, MicButton, MoveReason, ReadAloud, spoken, VoiceSwitch } from '../ui/Coach.tsx'
import { hush, quiet, say } from '../ui/voice.ts'

export function Play({ route }: { route: string[] }) {
  const live = useStore((s) => s.live)
  if (!live || route[0] === 'new') return <Setup key={route[1]} pick={route[1]} />
  return <Table key={live.id} game={live} />
}

const STANCE = { attack: 'Attack', defend: 'Defend', exchange: 'Trade pieces', improve: 'Improve your position' }
type Tab = 'coach' | 'ask' | 'moves'
/** A move the AI partner played for you, with everything needed to explain it again. */
interface Partner { ply: number; san: string; told: Told; book?: string; where?: string; then?: string }
/** Which answers the opponent already gave, so a new game or a step back brings another one. */
const given = new Map<string, Record<string, number>>()
interface Chat { q: string; a?: Answer; ai?: string; note?: string; error?: string }

function Table({ game }: { game: LiveGame }) {
  const s = useStore((x) => x.settings)
  const chess = useMemo(() => chessOf(game), [game])
  const history = useMemo(() => chess.history({ verbose: true }).map((m) => ({ before: m.before, uci: toUci(m), san: m.san, color: m.color, to: m.to as string, piece: m.piece as string })), [chess])
  const fen = chess.fen()
  const me = game.me
  const mine = chess.turn() === me

  const opener = history[0]?.san
  const plan = useMemo(() => (!game.opening || game.startFen ? undefined : game.opening === 'plan' ? planOpening(s.plan, me, opener) : findOpening(game.opening)), [game.opening, game.startFen, s.plan, me, opener])
  const map = useMemo(() => (plan ? blueprintOf(plan.id) : undefined), [plan])
  const stage = useMemo(() => stageOf(fen, me, map, history), [fen, me, map, history])
  /** In Ajay Mode the computer is Ajay AI, and it always has White. */
  const rival = game.opening === 'ajay' && me === 'b' && !game.both
  const [advice, setAdvice] = useState<(Advice & { fen: string }) | null>(null)
  const told = useRef('')
  // A phase or a part of the game is finished: say it once, on the board.
  const [banner, setBanner] = useState<(Milestone & { n: number }) | null>(null)
  const before = useRef({ stage, n: history.length, me }); const cheered = useRef(new Set<string>()); const cheer = useRef('')
  useEffect(() => {
    const b = before.current; before.current = { stage, n: history.length, me }
    if (b.me !== me || history.length <= b.n || history.length > b.n + 2) return
    const m = milestone(b.stage, stage); if (!m || cheered.current.has(m.title)) return
    cheered.current.add(m.title); setBanner({ ...m, n: history.length }); cheer.current = `${m.title}. ${m.text}`; sound('good')
  }, [stage, history.length, me])
  useEffect(() => { if (!banner) return; const id = setTimeout(() => setBanner(null), 3400); return () => clearTimeout(id) }, [banner])
  const [assess, setAssess] = useState<{ fen: string; q: Question | null; pick: number | null; r: Report } | null>(null)
  const mission = useStore((x) => currentLevel(x.profile))
  const [flip, setFlip] = useState(false)
  const [tab, setTab] = useState<Tab>('coach')
  const [ending, setEnding] = useState<Ending | null>(() => endingOf(chess))
  const [pending, setPending] = useState<{ uci: string; fen: string; warn: Assessment | null } | null>(null)
  const [mineNote, setMineNote] = useState<Assessment | null>(null)
  const [theirs, setTheirs] = useState<{ san: string; claims: Claim[] } | null>(null)
  const [brief, setBrief] = useState<Brief | null>(null)
  const [score, setScore] = useState<Score | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [drawing, setDrawing] = useState<Drawing>(NOTHING)
  const [redo, setRedo] = useState<string[]>([])
  const [past, setPast] = useState<number | null>(null)
  const [hint, setHint] = useState(0)
  const [asking, setAsking] = useState<'resign' | 'restart' | null>(null)
  const [notice, setNotice] = useState('')
  const [opening, setOpening] = useState('')
  const [chat, setChat] = useState<Chat[]>([])
  const [partner, setPartner] = useState<Partner | null>(null)
  const helped = useRef(false)
  /** Pressing "AI move" again skips the talking: the opponent answers at once, and the AI then plays your next move. */
  const [queued, setQueued] = useState(false)
  const wants = useRef(false); wants.current = queued
  const skip = useRef(() => {})
  const greet = useRef('')
  const line = useLine()
  const since = useRef(performance.now())
  const checking = useRef<AbortController | null>(null)
  const clock = useClock(game, ending !== null || !!pending?.warn, chess.turn(), (loser) => end({ result: winFor(loser === 'w' ? 'b' : 'w'), reason: 'time ran out' }))

  const end = useCallback((e: Ending) => {
    setEnding(e)
    void openingName(chessOf(game).history()).then((o) => saveGame(finish(game, e, o)))
  }, [game])

  useEffect(() => { void openingName(chess.history()).then(setOpening) }, [chess])
  useEffect(() => { const e = endingOf(chess); if (e && !ending) { end(e); sound(e.result === winFor(me) ? 'good' : 'warn') } }, [chess, ending, end, me])

  // After every move: either the opponent thinks, or the coach reads the new position for you.
  useEffect(() => {
    if (ending || endingOf(chess)) return
    const stop = new AbortController()
    const opt = { signal: stop.signal }
    setTrouble(null); setHint(0); setBrief(null); setAdvice(null)
    since.current = performance.now()
    void (async () => {
      try {
        if (!mine) {
          const known = plan ? nextSteps(plan, fen) : []
          const [uci] = await Promise.all([rival ? getJson<AjayData>('data/ajay.json').then(async (d) => (history.length ? (await ajayMove(opponentEngine, d.book, fen, history.map((h) => fenAfter(h.before, [h.uci])), opt)).uci : 'e2e4')) : known.length ? bookReply(fen, known) : game.opening === 'plan' && !history.length ? bookReply(fen, [{ san: 'e4', uci: 'e2e4' }, { san: 'd4', uci: 'd2d4' }]) : chooseMove(opponentEngine, fen, game.level, game.style, opt), new Promise<void>((r) => { skip.current = () => setTimeout(r, 250); setTimeout(r, helped.current ? 2600 : 650) }), helped.current ? quiet() : null])
          helped.current = false
          if (stop.signal.aborted) return
          sound(chess.get(uci.slice(2, 4) as Square) ? 'take' : 'move')
          setLive(withMove(game, uci, performance.now() - since.current))
        } else {
          const last = history.at(-1)
          const b = await briefing(coachEngine, fen, me, opt)
          if (stop.signal.aborted) return
          const d = await decide(coachEngine, fen, me, plan, map, history, b, opt)
          if (stop.signal.aborted) return
          setAdvice(d && { ...d, fen }); setBrief(b); setScore(b.analysis.lines[0]?.score ?? null)
          const claims = last ? await explainOpponentMove(coachEngine, last.before, last.uci, me, { ...opt, depth: 11 }) : []
          if (stop.signal.aborted) return
          setTheirs(last ? { san: last.san, claims } : null)
          // Like a teacher: what they did, where we are in the game, and what to do now.
          const place = stage.stage + (stage.map?.phase ?? ''); const news = cheer.current || (told.current !== place ? stageWords(stage) : ''); told.current = place; cheer.current = ''
          const now = d ? `Now: ${jobOf(fen, d.uci)}` : ''
          if (greet.current) { say(`${greet.current} ${stageWords(stage)} ${now}`); greet.current = '' }
          else if (!wants.current) say(game.both ? news : `${last ? `Your opponent played ${last.san}. ${claims[0]?.text ?? ''}` : ''} ${news} ${now}`.trim())
        }
      } catch (e) { if (!(e instanceof Cancelled) && !stop.signal.aborted) setTrouble(e instanceof Error ? e.message : 'The chess engine had a problem.') }
    })()
    return () => stop.abort()
    // Settings may change during a game, so only the position restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.pgn, game.id, game.me, ending, retry])

  const commit = (uci: string, a: Assessment | null) => {
    const spent = performance.now() - since.current
    hush(); setPending(null); setDrawing(NOTHING); setMineNote(a); setTheirs(null); setRedo([]); setNotice('')
    if (a) setScore(a.score)
    sound(chess.get(uci.slice(2, 4) as Square) ? 'take' : 'move')
    const next = withMove({ ...game, warned: game.warned + (a?.severity === 'danger' ? 1 : 0), ...(a && !game.both && a.severity !== 'none' && { seen: [...(game.seen ?? []), a] }) }, uci, spent)
    setLive(follow(next))
    if (!a) void assessMove(coachEngine, fen, uci).then((x) => { setMineNote(x); setScore(x.score) }).catch(() => {})
  }
  const onMove = async (uci: string) => {
    if (ending || !mine || pending) return
    setQueued(false)
    if (s.warnings === 'off') return commit(uci, null)
    const stop = (checking.current = new AbortController())
    setPending({ uci, fen: fenAfter(fen, [uci]), warn: null })
    try {
      const a = await assessMove(coachEngine, fen, uci, { signal: stop.signal, urgent: true })
      if (a.severity === 'danger' || (a.severity === 'care' && s.warnings === 'all')) { sound('warn'); say(`Wait. Look at ${a.san} again. ${a.headline}.`); setTab('coach'); setPending({ uci, fen: fenAfter(fen, [uci]), warn: a }); setDrawing({ arrows: a.claims.flatMap((c) => c.arrows ?? []).slice(0, 2), marks: a.claims.flatMap((c) => c.marks ?? []) }) } else commit(uci, a)
    } catch (e) { if (!(e instanceof Cancelled)) commit(uci, null) }
  }
  /** The AI partner plays the next move for you: from the opening book while it lasts, then the engine's best move. */
  const aiMove = () => {
    setQueued(false)
    if (!best || !free || !mine) return
    const { uci, san } = best
    const told = tell(fen, uci, me, best.note)
    const rest = best.line.slice(1, 3)
    const p: Partner = { ply: history.length, san, told, book: best.from === 'engine' ? undefined : `${plan!.name}${best.from === 'map' ? '' : best.variation ? `: ${best.variation}` : ', main line'}`, where: best.where, then: rest.length === 2 ? `The engine expects ${rest[0]}. Then you can play ${rest[1]}.` : undefined }
    helped.current = !game.both; setTab('coach'); setPartner(p); commit(uci, null)
    say(`${spoken('AI played', san, told)} ${p.then ?? ''}`)
  }
  const startAssess = () => {
    if (!best || brief?.fen !== fen) return
    const q = question(fen, me); const r = report(fen, me, brief, stage, best.uci)
    hush(); setTab('coach'); setAssess({ fen, q, pick: null, r }); if (q) say(q.ask); else say(reportWords(r, best.san))
  }
  const answer = (pick: number) => { if (!assess?.q || !best) return; const ok = pick === assess.q.answer; setAssess({ ...assess, pick }); if (pick >= 0) sound(ok ? 'good' : 'warn'); say(`${pick < 0 ? '' : ok ? 'Yes.' : 'Not that one.'} ${assess.q.explain} ${reportWords(assess.r, best.san)}`); if (assess.q.mark) setDrawing({ arrows: [], marks: [{ square: assess.q.mark, tone: 'info' }] }) }
  const dropPending = () => { checking.current?.abort(); setPending(null); setDrawing(NOTHING); line.close() }

  const change = (g: LiveGame, words: string) => {
    hush(); dropPending(); setQueued(false); setPartner(null); setPast(null); setMineNote(null); setTheirs(null); setRedo([]); setFlip(false); setNotice(words); told.current = ''
    helped.current = false; greet.current = words; setTab('coach'); setLive(g)
  }
  const undo = () => {
    setQueued(false); hush(); setPartner(null); dropPending(); setPast(null); setMineNote(null); setTheirs(null)
    const n = game.both ? 1 : ending ? (mine ? 2 : 1) : mine ? 2 : 1
    const { game: g, undone } = takeBack(game, n)
    setEnding(null); setRedo([...undone, ...redo]); setLive(follow(g))
  }
  const again = () => {
    const n = mine && !game.both ? 2 : 1
    let g = game
    for (const u of redo.slice(0, n)) g = withMove(g, u)
    setRedo(redo.slice(n)); setMineNote(null); setTheirs(null); setLive(follow(g))
  }
  const offer = async () => {
    setNotice('Asking…')
    try {
      if (await acceptsDraw(coachEngine, fen)) end({ result: '1/2-1/2', reason: 'both sides agreed to a draw' })
      else setNotice(Number(fen.split(' ')[5]) < 20 ? 'Too early for a draw. Play at least 20 moves first.' : 'Your opponent wants to play on, because it likes its position.')
    } catch { setNotice('The offer could not be checked. Please try again.') }
  }
  const restart = () => { const g = newGame({ me, level: game.level, style: game.style, clock: game.clock, startFen: game.startFen, opening: game.opening }); setLive(game.both ? { ...g, me: chessOf(g).turn(), both: game.both, mixed: true } : g) }

  const askCoach = async (q: string) => {
    if (!q.trim()) return
    setTab('ask')
    setChat((c) => [...c, { q }])
    const put = (p: Partial<Chat>) => setChat((c) => c.map((x, i) => (i === c.length - 1 ? { ...x, ...p } : x)))
    try {
      const ctx = { fen, me, history }
      const a = await ask(coachEngine, q, ctx)
      put({ a }); say(a.claims.map((x) => x.text).join(' '))
      if (s.useAi && await aiProvider()) { const r = await reword(q, a, ctx); put('text' in r ? { ai: r.text } : { note: r.problem }) }
    } catch (e) { put({ error: e instanceof Error ? e.message : 'Something went wrong. Please ask again.' }) }
  }

  const shownFen = line.view?.fen ?? (past !== null ? (past === 0 ? history[0]?.before ?? fen : fenAfter(history[past - 1].before, [history[past - 1].uci])) : pending?.fen ?? fen)
  const lastUci = line.view ? line.view.uci : past !== null ? history[past - 1]?.uci : pending?.uci ?? history.at(-1)?.uci
  const free = !line.view && past === null && !pending && !ending
  /** One answer for Hint, AI move and the coach. */
  const best = mine ? (advice?.fen === fen ? advice : null) ?? bookAdvice(fen, me, plan, map, history) : null
  const top = best && { ...best, why: tell(fen, best.uci, me, best.note).text }
  const hintDraw: Drawing = hint && top && free ? { arrows: hint > 1 ? [{ from: top.uci.slice(0, 2) as Square, to: top.uci.slice(2, 4) as Square, tone: 'good' }] : [], marks: [{ square: top.uci.slice(0, 2) as Square, tone: 'good' }] } : NOTHING
  const by = partner && history[partner.ply]?.san === partner.san && history.length - partner.ply <= 2 ? partner : null
  const show = drawing !== NOTHING ? drawing : by && (!mine || (game.both && history.length === by.ply + 1)) ? by.told : hintDraw
  const low = game.both ?? me; const high: Color = low === 'w' ? 'b' : 'w'
  const side: Color = flip ? high : low
  const colour = (c: Color) => (c === 'w' ? 'White' : 'Black')
  const oppo = rival ? { name: 'Ajay AI', note: 'Ajay Gambit' } : { name: `${LEVELS[game.level].name} opponent`, note: STYLES[game.style].name }

  const ready = !!best
  useEffect(() => {
    if (!queued) return
    if (ending || trouble) { setQueued(false); return }
    if (!mine || !free || !ready) return
    const id = setTimeout(aiMove, 600)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queued, mine, free, ready, fen, ending, trouble])
  const pressAi = () => { if (mine && ready) aiMove(); else { hush(); skip.current(); setQueued(true) } }

  return (
    <main className="table" id="main" tabIndex={-1}>
      <h1 className="sr">Game against the {oppo.name}</h1>
      <section className="board-side" aria-label="Board">
        <Player name={game.both ? `You, ${colour(high)}` : oppo.name} note={game.both ? (chess.turn() === high && !ending ? 'Your turn' : '') : !mine && !ending ? 'Thinking…' : oppo.note} color={high} chess={chess} time={game.clock ? clock[high] : null} active={chess.turn() === high && !ending} />
        <div className={cx('board-wrap', s.evalBar && 'with-eval')}>
          {s.evalBar && <EvalBar score={score} side={side} />}
          <Board fen={shownFen} side={side} move={free ? me : null} onMove={(u) => void onMove(u)} last={lastUci} arrows={line.view ? [] : show.arrows} marks={line.view ? [] : show.marks} hints={s.hints} />
          {banner && <div key={banner.n} className="milestone" role="status"><b>{banner.title}</b>{banner.text}</div>}
        </div>
        <Player name={game.both ? `You, ${colour(low)}` : 'You'} note={pending && !pending.warn ? 'Checking your move…' : !ending && chess.turn() === low ? 'Your turn' : ''} color={low} chess={chess} time={game.clock ? clock[low] : null} active={chess.turn() === low && !ending} />
        {line.line ? <LineBar v={line} /> : past !== null ? <div className="row"><button onClick={() => setPast(null)}>Back to the current position</button></div> : (
          <div className={cx('row tools', pending?.warn && 'waiting')}>
            <button onClick={undo} disabled={history.length < (game.both || me === 'w' ? 1 : 2) || (!!ending && ending.reason === 'time ran out')}><Undo2 size={16} aria-hidden /> <span className="long">Take back</span><span className="short" aria-hidden>Back</span></button>
            <button onClick={again} disabled={!redo.length || !!ending}><Redo2 size={16} aria-hidden /> Redo</button>
            <AiButton onClick={pressAi} disabled={!free} />
            <button className="assess" onClick={startAssess} disabled={!best || !free || brief?.fen !== fen}><ScanSearch size={16} aria-hidden /> Assess</button>
            <button onClick={() => change(switchSides(game), `You now play ${colour(me === 'w' ? 'b' : 'w')}.`)} disabled={!!ending || !!game.both}><ArrowLeftRight size={16} aria-hidden /> <span className="long">Switch sides</span><span className="short" aria-hidden>Switch</span></button>
            <button onClick={() => change(playBoth(game), game.both ? `You now play ${colour(chess.turn())}. The computer plays the other side.` : 'You now move for both sides.')} disabled={!!ending} aria-pressed={!!game.both}><Users size={16} aria-hidden /> <span className="long">Both sides</span><span className="short" aria-hidden>Both</span></button>
            <button onClick={() => setHint(Math.min(3, hint + 1))} disabled={!top || !free}><Lightbulb size={16} aria-hidden /> Hint</button>
            <button onClick={() => setFlip(!flip)}><FlipVertical2 size={16} aria-hidden /> <span className="long">Turn board</span><span className="short" aria-hidden>Turn</span></button>
            <button onClick={() => void offer()} disabled={!mine || !!ending || !!game.both}><Handshake size={16} aria-hidden /> <span className="long">Offer draw</span><span className="short" aria-hidden>Draw</span></button>
            <button onClick={() => setAsking('resign')} disabled={!!ending}><Flag size={16} aria-hidden /> Resign</button>
            <button onClick={() => setAsking('restart')}><RotateCcw size={16} aria-hidden /> Restart</button>
          </div>
        )}
        {notice && <p className="muted small" role="status">{notice}</p>}
      </section>

      <aside className="panel" aria-label="Coach">
        <div className="row between"><Tabs label="Coach panel" value={tab} onChange={setTab} items={[['coach', 'Coach'], ['ask', 'Ask'], ['moves', 'Moves']]} /><VoiceSwitch /></div>
        {tab === 'coach' && (
          <div className="panel-body" aria-live="polite">
            {trouble && <div className="notice bad"><p>{trouble}</p><button onClick={() => setRetry(retry + 1)}>Try again</button></div>}
            {ending ? <Finished both={!!game.both} e={ending} me={me} id={game.id} plies={history.length} onNew={() => go('play/new')} />
              : pending?.warn ? <Warning a={pending.warn} onBack={dropPending} onPlay={() => { line.close(); commit(pending.uci, pending.warn) }} onInstead={(u) => { dropPending(); void assessMove(coachEngine, fen, u).then((a) => commit(u, a)).catch(() => commit(u, null)) }} draw={setDrawing} play={line.open} />
                : <>
                  {assess?.fen === fen && best && <AssessBlock a={assess} san={best.san} why={top!.why} onPick={answer} onShow={() => setDrawing({ arrows: [{ from: best.uci.slice(0, 2) as Square, to: best.uci.slice(2, 4) as Square, tone: 'good' }], marks: [] })} onClose={() => { hush(); setAssess(null); setDrawing(NOTHING) }} />}
                  <StageBlock s={stage} draw={setDrawing} paused={mine && (chess.isCheck() || (brief?.fen === fen && brief.stance === 'defend'))} />
                  {mission && !game.both && <p className="muted small">Your pattern today: <b>{mission.name}</b>. {mission.look}</p>}
                  {hint > 0 && top && <Hint step={hint} best={top} onMore={() => setHint(hint + 1)} play={() => line.open({ fen, san: top.line.length ? top.line.slice(0, 6) : [top.san] })} />}
                  {by && <MoveReason who="AI played" san={by.san} told={by.told} book={by.book ? <>From the book: {by.book}.{by.where && ` ${by.where}`}</> : <>Chosen by Stockfish, the chess engine.{by.then && ` ${by.then}`}</>}>{mine && <button className="line-btn" onClick={() => setDrawing(by.told)}>Show the arrows</button>}</MoveReason>}
                  {!game.both && theirs && theirs.claims.length > 0 && <section className="block"><h2>Your opponent played {theirs.san}</h2>{s.detail === 'simple' && <p className="muted small">{cap(moveWords(theirs.san))}</p>}<Claims claims={theirs.claims} draw={setDrawing} play={line.open} /></section>}
                  {!mine ? <Busy>Your opponent is thinking</Busy> : brief?.fen !== fen ? <Busy>The coach is looking at the position</Busy> : <>
                    {plan && plan.side === me && history.length < 2 && OPENING_PLANS.has(plan.id) && <More title={`Our plan: ${plan.name}`}><GamePlan o={plan} /></More>}
                    {best && <section className="block"><h2>What to do now</h2><p><b>{jobOf(fen, best.uci)}</b>{(brief.urgent || brief.stance === 'defend') && <> <Explained text={brief.stanceWhy} /></>}</p>
                      {best.from !== 'engine' && !hint ? <p>In the {plan!.name}: <b>{moveWords(best.san)}</b> ({best.san}). {best.note && plan!.side === me && <Explained text={best.note} />}</p> : !hint && <p className="muted small">Try to find it yourself. Hint helps you a little. AI move plays the same move and explains it.</p>}</section>}
                    <Deeper simple={s.detail === 'simple'}>
                    <section className="block"><h2>The position: {STANCE[brief.stance]}</h2><p><Explained text={brief.stanceWhy} /></p><Claims claims={s.detail === 'simple' ? brief.plan.slice(0, 2) : brief.plan} draw={setDrawing} plain={s.detail === 'simple'} /></section>
                    {s.detail === 'simple' && brief.plan.length > 2 && <More title="One more idea"><Claims claims={brief.plan.slice(2)} draw={setDrawing} plain /></More>}
                    <More title="Moves worth thinking about" key={fen}><Candidates b={brief} simple={s.detail === 'simple'} draw={setDrawing} play={line.open} /></More>
                    {!brief.urgent && brief.pieces.length > 0 && <More title="Your pieces"><Claims claims={brief.pieces} draw={setDrawing} /></More>}
                    {!brief.urgent && brief.squares.length > 0 && <More title="Important squares and pawns"><Claims claims={brief.squares} draw={setDrawing} /></More>}
                    {mineNote && brief.urgent && <More title={`Your move before: ${mineNote.san}`}><Claims claims={mineNote.claims.slice(0, 2)} draw={setDrawing} play={line.open} /></More>}
                    </Deeper>
                    <p className="muted small">{brief.summary} {s.detail === 'advanced' && `Engine depth ${brief.analysis.depth}.`}</p>
                  </>}
                  {mineNote && !by && !brief?.urgent && <section className="block"><h2>Your move: {mineNote.san} <QualityTag q={mineNote.quality} /></h2>{mineNote.severity !== 'none' && <p><b>{mineNote.headline}.</b></p>}<Claims claims={mineNote.claims.slice(0, 2)} draw={setDrawing} play={line.open} />{mineNote.severity !== 'none' && <Evidence a={mineNote} />}</section>}
                </>}
          </div>
        )}
        {tab === 'ask' && <AskPanel chat={chat} onAsk={(q) => void askCoach(q)} draw={setDrawing} play={line.open} />}
        {tab === 'moves' && <Moves history={history} at={past ?? history.length} onGo={(n) => { line.close(); setPast(n === history.length ? null : n) }} opening={opening} pgn={finish(game, ending ?? { result: '*', reason: '' }, opening).pgn} fen={fen} />}
      </aside>
      {asking === 'resign' && <Confirm title="Give up this game?" text="The game ends and counts as a loss. You can still review it." yes="Resign" onYes={() => end({ result: winFor(me === 'w' ? 'b' : 'w'), reason: 'you resigned' })} onClose={() => setAsking(null)} />}
      {asking === 'restart' && <Confirm title="Start again?" text={ending ? 'A new game starts with the same settings.' : 'This game will be thrown away, and a new one starts with the same settings.'} yes="Start again" onYes={restart} onClose={() => setAsking(null)} />}
    </main>
  )
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
const OPENING_PLANS = new Set(OPENINGS.map((o) => o.id))
/** While the opponent knows the book it changes its answer from game to game. */
function bookReply(fen: string, steps: { san: string; uci: string }[]): string {
  const had = given.get(fen) ?? {}; const s = pickReply(steps as Parameters<typeof pickReply>[0], had)
  given.set(fen, { ...had, [s.san]: (had[s.san] ?? 0) + 1 })
  return s.uci
}

function useClock(g: LiveGame, paused: boolean, turn: Color, out: (loser: Color) => void) {
  const [left, setLeft] = useState(g.left)
  const fire = useRef(out); fire.current = out
  useEffect(() => {
    setLeft(g.left)
    if (!g.clock || paused) return
    const t0 = performance.now()
    const id = setInterval(() => {
      const now = Math.max(0, g.left[turn] - (performance.now() - t0))
      setLeft({ ...g.left, [turn]: now })
      if (now <= 0) { clearInterval(id); fire.current(turn) }
    }, 200)
    return () => clearInterval(id)
  }, [g, paused, turn])
  return left
}
const time = (ms: number) => { const t = Math.ceil(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

function Player({ name, note, color, chess, time: t, active }: { name: string; note: string; color: Color; chess: Chess; time: number | null; active: boolean }) {
  const lost = useMemo(() => {
    const start: Record<string, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 }
    const foe = color === 'w' ? 'b' : 'w'
    const have = pieces(chess, foe)
    return (['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]).flatMap((k) => Array<PieceSymbol>(Math.max(0, start[k] - have.filter((p) => p.type === k).length)).fill(k)).map((k) => ({ k, foe }))
  }, [chess, color])
  const lead = balance(chess, color)
  return (
    <div className={cx('player', active && 'active')}>
      <i className={`disc ${color}`} aria-label={color === 'w' ? 'White' : 'Black'} role="img" /><b>{name}</b><span className="muted small">{note}</span>
      <span className="taken" aria-label={lost.length ? `Has captured: ${lost.map((x) => NAME[x.k]).join(', ')}` : undefined} role={lost.length ? 'img' : undefined}>{lost.toSorted((a, b) => VALUE[a.k] - VALUE[b.k]).map((x, i) => <img key={i} src={`pieces/${x.foe}${x.k.toUpperCase()}.svg`} alt="" />)}{lead > 0 && <em>+{lead}</em>}</span>
      {t !== null && <span className={cx('clock', t < 30000 && 'low')} role="timer">{time(t)}</span>}
    </div>
  )
}

function Warning({ a, onBack, onPlay, onInstead, draw, play }: { a: Assessment; onBack: () => void; onPlay: () => void; onInstead: (uci: string) => void; draw: (d: Drawing) => void; play: (l: { fen: string; san: string[] }) => void }) {
  return (
    <section className={cx('warning', a.severity)} role="alert">
      <p className="small">Wait, look at {a.san} again</p>
      <h2>{a.headline}</h2>
      <Claims claims={a.claims} draw={draw} play={play} />
      {a.safer.length > 0 && <><h3>Safer ideas</h3><ul className="safer">{a.safer.map((x) => <li key={x.uci} onPointerEnter={() => draw({ arrows: [{ from: x.uci.slice(0, 2) as Square, to: x.uci.slice(2, 4) as Square, tone: 'good' }], marks: [] })} onPointerLeave={() => draw(NOTHING)}><button onClick={() => onInstead(x.uci)}>Play {x.san}</button><span><Explained text={x.why} /></span></li>)}</ul></>}
      <Evidence a={a} />
      <div className="row acts"><b className="acts-why" aria-hidden>{a.headline}</b><button className="primary" onClick={onBack}>Take it back</button><button onClick={onPlay}>Play {a.san} anyway</button></div>
    </section>
  )
}

function Hint({ step, best, onMore, play }: { step: number; best: Advice & { why: string }; onMore: () => void; play: () => void }) {
  return (
    <section className="block hint">
      <h2>Hint {step} of 3</h2>
      {step === 1 && <p>Look at the piece on <b>{best.uci.slice(0, 2)}</b>. What could it do?</p>}
      {step === 2 && <p>Its best square is <b>{best.uci.slice(2, 4)}</b>. Can you see why?</p>}
      {step >= 3 && <><p>The strongest move is <b>{best.san}</b> ({moveWords(best.san)}). <Explained text={best.why} /></p><button onClick={play}>Show the line</button></>}
      {step < 3 && <button onClick={onMore}>Tell me more</button>}
    </section>
  )
}

/** Extra detail stays closed for beginners, so the panel says one thing at a time. */
function Deeper({ simple, children }: { simple: boolean; children: React.ReactNode }) { return simple ? <More title="More from the coach">{children}</More> : <>{children}</> }
const stageWords = (s: Stage) => (s.map ? `Phase ${s.map.phase} of ${s.map.of}: ${s.map.name}.` : s.stage === 'opening' ? s.aim : s.stage === 'middlegame' ? `We are in the middlegame. Our aim: ${s.aim} ${s.steps[0] ?? ''}` : `We are in the endgame now. ${s.name}. Our aim: ${s.aim} ${s.steps[0] ?? ''}`)
/** Where we are in the game, and the one aim of this part. */
const reportWords = (r: Report, san: string) => `${r.now.join(' ')} ${r.aim} ${r.steps.join(' ')} My move: ${moveWords(san)}.`
/** The answer to "what is going on, and what do I do?" */
function AssessBlock({ a, san, why, onPick, onShow, onClose }: { a: { q: Question | null; pick: number | null; r: Report }; san: string; why: string; onPick: (n: number) => void; onShow: () => void; onClose: () => void }) {
  const box = useRef<HTMLElement>(null); useEffect(() => { box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [a.pick])
  const { q, pick, r } = a
  if (q && pick === null) return <section className="block recommend" ref={box}><h2>{q.ask}</h2><div className="options">{q.options.map((o, i) => <button key={o} onClick={() => onPick(i)}>{o}</button>)}</div><div><button className="link" onClick={() => onPick(-1)}>Just tell me</button></div></section>
  return <section className="block recommend" ref={box}>{q && <p className={cx('notice', pick === q.answer ? 'good' : pick! >= 0 && 'bad')}><span>{pick! >= 0 && <b>{pick === q.answer ? 'Yes. ' : 'Not that one. '}</b>}{q.explain}</span></p>}
    <div><p className="muted small">What is happening</p><ul>{r.now.map((x) => <li key={x}><Explained text={x} /></li>)}</ul></div>
    <div><p className="muted small">Our aim</p><h2>{r.aim}</h2>{r.steps.map((x) => <p key={x}>{x}</p>)}</div>
    <div><p className="muted small">One good move</p><p><b>{cap(moveWords(san))}</b> ({san}). <Explained text={why} /></p></div>
    <div className="row"><button className="line-btn" onClick={onShow}>Show me on the board</button><button className="line-btn" onClick={onClose}>Close</button></div></section>
}
const SIGN = { done: '✓', now: '●', next: '○', skipped: '–' }
function StageBlock({ s, draw, paused }: { s: Stage; draw: (d: Drawing) => void; paused?: boolean }) {
  return <section className="block"><ol className="stages" aria-label="Part of the game">{(['opening', 'middlegame', 'endgame'] as const).map((x) => <li key={x} aria-current={x === s.stage ? 'step' : undefined}>{cap(x)}</li>)}</ol>
    {s.journey && s.stage !== 'endgame' && <ol className="journey" aria-label="Phases of the opening">{s.journey.map((p, i) => <li key={p.name} className={p.state}>{SIGN[p.state]} Phase {i + 1}: {p.name}{p.state === 'done' ? ', completed' : p.state === 'skipped' ? ', skipped' : ''}{p.why && (p.state === 'skipped' ? s.stage === 'opening' : p.state !== 'next') && <span className="muted small"> {p.why}</span>}</li>)}</ol>}
    {paused && s.map && <p className="notice bad"><b>The plan waits. First answer the danger.</b></p>}
    {s.map ? <><h2>Phase {s.map.phase} of {s.map.of}: {s.map.name}</h2><ul className="ticks">{s.map.steps.map((x) => <li key={x.step.san} className={x.done ? 'done' : undefined}>{x.done ? '✓' : '○'} {cap(moveWords(x.step.san))}</li>)}</ul></>
      : <>{s.stage === 'endgame' && <p className="muted small">{s.name}</p>}<h2>Our aim: {s.aim}</h2><ol className="aim-steps">{s.steps.map((x) => <li key={x}><Explained text={x} /></li>)}</ol></>}
    {(s.draw.arrows.length > 0 || s.draw.marks.length > 0 || s.lesson) && <div className="row">{(s.draw.arrows.length > 0 || s.draw.marks.length > 0) && <button className="line-btn" onClick={() => draw(s.draw)}>Show me where</button>}{s.lesson && <button className="line-btn" onClick={() => go(`learn/endgame/${s.lesson}`)}>Learn this endgame</button>}</div>}</section>
}

function More({ title, children }: { title: string; children: React.ReactNode }) {
  return <details className="more"><summary>{title}</summary>{children}</details>
}

function Candidates({ b, simple, draw, play }: { b: Brief; simple: boolean; draw: (d: Drawing) => void; play: (l: { fen: string; san: string[] }) => void }) {
  return (
    <ol className="candidates">{b.candidates.map((c, i) => (
      <li key={c.uci} onPointerEnter={() => draw({ arrows: [{ from: c.uci.slice(0, 2) as Square, to: c.uci.slice(2, 4) as Square, tone: i ? 'info' : 'good' }], marks: [] })} onPointerLeave={() => draw(NOTHING)}>
        <div className="row between"><b>{c.san}</b>{simple ? <span className="muted small">{moveWords(c.san)}</span> : <span className="num">{(c.analysis.score.mate !== undefined ? `M${c.analysis.score.mate}` : ((c.analysis.score.cp ?? 0) / 100).toFixed(2))}</span>}</div>
        <p><Explained text={c.why[0]?.text ?? ''} /></p>
        {!simple && <p className="muted small num">{c.line.slice(0, 7).join(' ')}</p>}
        <button className="line-btn" onClick={() => play({ fen: b.fen, san: c.line.slice(0, 7) })}>Show it on the board</button>
      </li>))}</ol>
  )
}

const QUESTIONS = ['Why did my opponent play that?', 'What is my opponent threatening?', 'What am I missing?', 'What is my plan?', 'Which piece is badly placed?', 'Should I attack the king?', 'What happens if we trade queens?', 'Can you show me another variation?']
function AskPanel({ chat, onAsk, draw, play }: { chat: Chat[]; onAsk: (q: string) => void; draw: (d: Drawing) => void; play: (l: { fen: string; san: string[] }) => void }) {
  const [q, setQ] = useState('')
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [chat])
  const send = (t: string) => { onAsk(t); setQ('') }
  const waiting = chat.length > 0 && !chat.at(-1)!.a && !chat.at(-1)!.error
  return (
    <div className="panel-body ask">
      <div className="chat" role="log">
        {!chat.length && <p className="muted">Ask about this position in your own words. You can name a move ("What about Nf3?"), a square ("Why is d5 important?") or a chess word ("What is a pin?").</p>}
        {chat.map((c, i) => (
          <div key={i}><p className="said">{c.q}</p>
            {c.error ? <p className="notice bad">{c.error}</p> : !c.a ? <Busy>Checking the position</Busy> : <>
              {c.ai && <p className="ai">{c.ai}</p>}
              {c.ai ? <details className="more"><summary>The checked facts behind this answer</summary><Claims claims={c.a.claims} draw={draw} play={play} /></details> : <Claims claims={c.a.claims} draw={draw} play={play} />}
              {c.note && <p className="muted small">{c.note}</p>}<ReadAloud text={c.ai ?? c.a.claims.map((x) => x.text).join(' ')} /></>}
          </div>))}
        <div ref={endRef} />
      </div>
      <div className="chips">{QUESTIONS.map((x) => <button key={x} disabled={waiting} onClick={() => send(x)}>{x}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (!waiting) send(q) }}><label className="sr" htmlFor="ask">Your question</label><input id="ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask the coach…" autoComplete="off" maxLength={300} /><MicButton disabled={waiting} onText={(t) => { setQ(t); send(t) }} /><button className="primary" disabled={!q.trim() || waiting}>Ask</button></form>
    </div>
  )
}

function Moves({ history, at, onGo, opening, pgn, fen }: { history: { san: string; color: Color; before: string }[]; at: number; onGo: (n: number) => void; opening: string; pgn: string; fen: string }) {
  const [copied, setCopied] = useState('')
  const copy = (name: string, t: string) => void navigator.clipboard.writeText(t).then(() => setCopied(`${name} copied.`)).catch(() => setCopied('Copying was blocked by the browser.'))
  const rows: { n: number; w?: number; b?: number }[] = []
  history.forEach((h, i) => { const n = Number(h.before.split(' ')[5]); if (rows.at(-1)?.n !== n) rows.push({ n }); rows.at(-1)![h.color] = i })
  return (
    <div className="panel-body">
      {opening && <p><b>{opening}</b></p>}
      {!history.length ? <p className="muted">No moves yet.</p> : (
        <ol className="movelist">{rows.map((r) => <li key={r.n}><span className="num">{r.n}.</span>{(['w', 'b'] as const).map((k) => r[k] === undefined ? <span key={k} /> : <button key={k} aria-current={at === r[k]! + 1} onClick={() => onGo(r[k]! + 1)}>{history[r[k]!].san}</button>)}</li>)}</ol>
      )}
      <div className="row"><button onClick={() => copy('Game', pgn)}><Copy size={15} aria-hidden /> Copy game (PGN)</button><button onClick={() => copy('Position', fen)}><Copy size={15} aria-hidden /> Copy position (FEN)</button></div>
      <p className="muted small" role="status">{copied}</p>
    </div>
  )
}

function Finished({ both, e, me, id, plies, onNew }: { both: boolean; e: Ending; me: Color; id: string; plies: number; onNew: () => void }) {
  const won = e.result === winFor(me)
  return (
    <section className="block finish">
      <h2>{e.result === '1/2-1/2' ? 'A draw' : both ? `${e.result === '1-0' ? 'White' : 'Black'} won` : won ? 'You won!' : 'Your opponent won'}</h2>
      <p>The game ended by {e.reason}.</p>
      <p>{both ? 'You played both sides, so this counts as practice.' : won ? 'Well played. A review shows what worked and what nearly went wrong.' : 'Every lost game holds a lesson. The review finds the most useful ones for you.'}</p>
      <div className="row">{plies >= 4 && <button className="primary" onClick={() => go(`review/${id}`)}>Review this game</button>}<button onClick={onNew}>New game</button></div>
    </section>
  )
}
