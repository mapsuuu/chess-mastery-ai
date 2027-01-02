// My openings: try your own first moves. The engine measures every idea, so you know if it is good before you play it.
import { Undo2 } from 'lucide-react'
import { Chess } from 'chess.js'
import { useMemo, useRef, useState } from 'react'
import { openingTrail } from '../content/names.ts'
import { soundness, sideWord } from '../content/opening-notes.ts'
import { fenAfter, parseUci } from '../core/board.ts'
import type { Color, Line } from '../core/types.ts'
import { coachEngine } from '../engine/browser.ts'
import { newGame } from '../store/game.ts'
import { asOpening } from '../store/openings.ts'
import { deleteOpening, getState, saveOpening, setLive, setSettings, useStore, type MyOpening } from '../store/state.ts'
import { checkOpening } from '../training/opening-check.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, Confirm, go, moveWords, Page, Tabs } from '../ui/bits.tsx'
import { useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { Stepper } from './Lab.tsx'
import { Trainer } from './Learn.tsx'

const START = new Chess().fen()
const MAX = 30
export const numbered = (san: string[]) => san.map((m, i) => (i % 2 ? m : `${i / 2 + 1}. ${m}`)).join(' ')
const words = (n: number) => (n >= 8.5 ? 'Very sound.' : n >= 7 ? 'Good enough for real games.' : n >= 5 ? 'Playable, but it gives something away.' : 'Too risky against a careful opponent.')

export function OwnOpenings({ id }: { id?: string }) {
  const mine = useStore((s) => s.mine)
  const old = mine.find((m) => m.id === id)
  if (id && id !== 'new' && old) return <OwnPage key={old.id} m={old} />
  return <Workshop key="new" />
}

function Workshop() {
  const mine = useStore((s) => s.mine)
  const [side, setSide] = useState<Color>('w')
  const [auto, setAuto] = useState(true)
  const [moves, setMoves] = useState<string[]>([])
  const [at, setAt] = useState(0)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const seen = useRef(new Map<string, Line | null>())
  const fen = useMemo(() => fenAfter(START, moves.slice(0, at)), [moves, at])
  const c = new Chess(fen)
  const { data: r, error } = useAsync((signal) => (busy ? Promise.resolve(null) : checkOpening(coachEngine, moves, side, { signal, seen: seen.current })), [moves, side, busy])
  const { data: trail } = useAsync(() => openingTrail(moves), [moves])
  const last = useMemo(() => { if (!at) return null; const m = new Chess(fenAfter(START, moves.slice(0, at - 1))).move(moves[at - 1]); return m.from + m.to }, [moves, at])
  const answer = async (now: string[]) => {
    const f = fenAfter(START, now); const x = new Chess(f)
    if (x.isGameOver() || now.length >= MAX) return
    setBusy(true)
    const line = (await coachEngine.analyse(f, { depth: 13 }).catch(() => null))?.lines[0]
    setBusy(false)
    if (line) { const next = [...now, line.san[0]]; setMoves(next); setAt(next.length); sound('move') }
  }
  const play = (uci: string) => { const next = [...moves.slice(0, at), new Chess(fen).move(parseUci(uci)).san]; setMoves(next); setAt(next.length); sound('move'); if (auto && new Chess(fenAfter(START, next)).turn() !== side) void answer(next) }
  const fresh = (s: Color) => { setSide(s); setMoves([]); setAt(0); if (s === 'b' && auto) void answer([]) }
  const back = () => { const n = Math.max(0, moves.length - (auto && moves.length > 1 && new Chess(fenAfter(START, moves)).turn() === side ? 2 : 1)); setMoves(moves.slice(0, n)); setAt(n) }
  const mark = r && moves.length > (side === 'w' ? 0 : 1) ? soundness(r.lost) : null
  const weak = r?.moves.filter((m) => m.loss >= 3).toSorted((a, b) => b.loss - a.loss)[0]
  const enough = moves.length >= 5
  const save = () => { const m: MyOpening = { id: `my-${Date.now().toString(36)}`, name: name.trim() || trail?.name || 'My opening', side, moves, at: Date.now(), lost: r?.lost ?? null }; saveOpening(m); go(`learn/openings/${m.id}`) }
  return (
    <Page wide title="My own openings" lead="Try your own first moves. The engine measures every idea, so you know how good it is before you play it." actions={<button onClick={() => go('learn/openings')}>All openings</button>}>
      <div className="study">
        <div className="hold"><Board fen={fen} side={side} move={busy || moves.length >= MAX || c.isGameOver() ? null : auto ? side : 'both'} onMove={play} last={last} label="Board for your own opening" />
          <Stepper at={at} n={moves.length} onGo={setAt} extra={<button disabled={!moves.length || busy} onClick={back}><Undo2 size={15} aria-hidden /> Undo</button>} /></div>
        <div className="stack">
          <div className="row"><Tabs label="Your side" value={side} onChange={fresh} items={[['w', 'I am White'], ['b', 'I am Black']]} />
            <label className="row small"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> The engine plays the other side</label></div>
          {!moves.length ? <p className="muted">{busy ? 'The engine is choosing a move.' : 'Play your first move on the board.'}</p> : <p className="num">{numbered(moves)}</p>}
          {trail?.name && <p>{trail.known >= moves.length ? <>This is known as <b>{trail.name}</b>.</> : <>It starts as <b>{trail.name}</b>. After move {Math.ceil(trail.known / 2)} you are outside the named lines in our list, so this part is your own.</>}</p>}
          {error ? <p className="notice bad">{error}</p> : moves.length > 0 && (!r || busy ? <Busy>The engine is checking your idea</Busy> : mark !== null && <>
            <div className="mark"><b>{mark.toFixed(1)}</b><span>out of 10 for soundness<br /><span className="muted">{words(mark)}</span></span></div>
            {weak ? <p className={weak.loss >= 5 ? 'notice bad' : 'notice'}><span>{weak.loss >= 10 ? 'The biggest mistake is' : weak.loss >= 5 ? 'The move that costs you most is' : 'All your moves are playable. The least exact one is'} <b>{Math.floor(weak.ply / 2) + 1}{weak.ply % 2 ? '…' : '.'} {weak.san}</b>. {weak.loss >= 5 ? 'It clearly helps your opponent.' : 'The difference is small, and strong players sometimes choose such moves on purpose.'} The engine's first choice is <b>{weak.best}</b> ({moveWords(weak.best)}).</span><button onClick={() => { setMoves(moves.slice(0, weak.ply)); setAt(weak.ply) }}>Go back and try something else</button></p> : <p className="notice good">None of your moves gives anything important away.</p>}
            <p className="muted small">Position now: {r.score || 'game over'} from White's side.{r.next && ` The engine expects ${r.line.slice(0, 5).join(' ')}.`}</p></>)}
          {enough && !busy && <form className="field" onSubmit={(e) => { e.preventDefault(); save() }}><label htmlFor="own-name">Name your opening</label><div className="row"><input id="own-name" style={{ flex: 1, minWidth: 180 }} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder={trail?.name ?? 'My opening'} /><button className="primary" disabled={!r}>Save it</button></div></form>}
          {!enough && moves.length > 0 && <p className="muted small">Play at least five moves in total, then you can save and practise it.</p>}
          {mine.length > 0 && <section className="stack"><h2>Saved</h2><MyList mine={mine} /></section>}
        </div>
      </div>
    </Page>
  )
}

export function MyList({ mine }: { mine: MyOpening[] }) {
  return <ul className="list">{mine.map((m) => <li key={m.id}><button className="item" onClick={() => go(`learn/openings/${m.id}`)}><b>{m.name}</b><span className="num">{numbered(m.moves.slice(0, 8))}</span><span className="side">{sideWord(m.side)}{m.lost !== null && `, ${soundness(m.lost).toFixed(1)} of 10`}</span></button></li>)}</ul>
}

function OwnPage({ m }: { m: MyOpening }) {
  const [ask, setAsk] = useState<'play' | 'delete' | null>(null)
  const play = () => { const s = getState().settings; setLive(newGame({ me: m.side, level: s.level, style: s.style, clock: s.clock, opening: m.id })); setSettings({ color: m.side }); go('play') }
  const o = useMemo(() => asOpening(m), [m])
  return (
    <Page wide title={m.name} lead={`Your own opening for ${sideWord(m.side)}${m.lost !== null ? `. Soundness ${soundness(m.lost).toFixed(1)} out of 10` : ''}.`} actions={<><button onClick={() => (getState().live?.pgn ? setAsk('play') : play())}>Play a game with it</button><button onClick={() => setAsk('delete')}>Delete</button><button onClick={() => go('learn/openings/new')}>My openings</button></>}>
      <Trainer o={o} />
      {ask === 'play' && <Confirm title="Leave your current game?" text="You have a game in progress. A new game throws it away." yes="Start new game" onYes={play} onClose={() => setAsk(null)} />}
      {ask === 'delete' && <Confirm title={`Delete ${m.name}?`} text="This cannot be undone." yes="Delete" onYes={() => { deleteOpening(m.id); go('learn/openings') }} onClose={() => setAsk(null)} />}
    </Page>
  )
}
