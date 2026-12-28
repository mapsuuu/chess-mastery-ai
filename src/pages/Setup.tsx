// Choose colour, strength, style and opening before a game.
import { Chess } from 'chess.js'
import { useState } from 'react'
import { OPENINGS, suggest } from '../content/openings.ts'
import { LEVELS, STYLES, type Level, type Style } from '../opponent/opponent.ts'
import { findOpening } from '../store/openings.ts'
import { newGame } from '../store/game.ts'
import { getState, setLive, setSettings, useStore } from '../store/state.ts'
import { Confirm, go, Page } from '../ui/bits.tsx'
import type { ReactNode } from 'react'
import { GamePlan } from '../ui/Coach.tsx'

export function Choices<T extends string | number>({ name, value, onChange, items }: { name: string; value: T; onChange: (v: T) => void; items: { id: T; name: string; about?: ReactNode }[] }) {
  return (
    <fieldset className="choices"><legend>{name}</legend><div>{items.map((i) => (
      <label key={i.id} className={i.id === value ? 'on' : undefined}><input type="radio" name={name} checked={i.id === value} onChange={() => onChange(i.id)} /><b>{i.name}</b>{i.about && <span>{i.about}</span>}</label>
    ))}</div></fieldset>
  )
}

export function Setup({ pick = '' }: { pick?: string }) {
  const s = useStore((x) => x.settings)
  const live = useStore((x) => x.live)
  const mine = useStore((x) => x.mine).filter((m) => s.color === 'random' || m.side === s.color)
  const [opening, setOpening] = useState(() => (findOpening(pick) ? pick : 'plan'))
  const [fen, setFen] = useState('')
  const [error, setError] = useState('')
  const [sure, setSure] = useState(false)
  const start = () => {
    let startFen: string | null = null
    if (fen.trim()) {
      try { const c = new Chess(fen.trim()); if (c.isGameOver()) throw new Error('over'); startFen = c.fen() } catch (e) { setError(e instanceof Error && e.message === 'over' ? 'The game is already over in this position.' : 'This is not a valid position. A FEN looks like "8/8/8/4k3/8/8/8/3QK3 w - - 0 1".'); return }
    }
    const o = findOpening(opening)
    const me = o && !startFen ? o.side : s.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : s.color
    setLive(newGame({ me, level: s.level, style: s.style, clock: s.clock, startFen, opening: startFen ? null : opening || null }))
    go('play')
  }
  const chosen = OPENINGS.find((o) => o.id === (opening === 'plan' && s.color === 'w' ? s.plan.w : opening))
  const busy = !!live && !!live.pgn && !getState().games.some((g) => g.id === live.id)
  const ideas = s.color === 'random' ? [] : suggest(s.color, null, 1, undefined)
  return (
    <Page title="New game" lead="Strength and style are separate, so you can meet a gentle attacker or a very strong defender." actions={busy ? <button onClick={() => go('play')}>Go back to your game</button> : undefined}>
      <div className="setup">
        <Choices<Level> name="Opponent strength" value={s.level} onChange={(level) => setSettings({ level })} items={(Object.keys(LEVELS) as Level[]).map((id) => ({ id, ...LEVELS[id] }))} />
        <Choices<Style> name="Opponent style" value={s.style} onChange={(style) => setSettings({ style })} items={(Object.keys(STYLES) as Style[]).map((id) => ({ id, ...STYLES[id] }))} />
        <Choices name="Your colour" value={s.color} onChange={(color) => { setSettings({ color }); setOpening('plan') }} items={[{ id: 'w', name: 'White', about: 'You move first.' }, { id: 'b', name: 'Black', about: 'You answer.' }, { id: 'random', name: 'Surprise me' }]} />
        <Choices name="Clock" value={s.clock} onChange={(clock) => setSettings({ clock })} items={[{ id: 0, name: 'No clock', about: 'Best for learning.' }, { id: 10, name: '10 minutes' }, { id: 15, name: '15 minutes' }, { id: 30, name: '30 minutes' }]} />
        <div className="field"><label htmlFor="opening">Opening to practise</label>
          <select id="opening" value={opening} onChange={(e) => setOpening(e.target.value)}><option value="plan">My plan (recommended)</option><option value="">No special opening</option>{mine.length > 0 && <optgroup label="My own openings">{mine.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>}{(['w', 'b'] as const).filter((c) => s.color === 'random' || s.color === c).map((c) => <optgroup key={c} label={c === 'w' ? 'As White' : 'As Black'}>{OPENINGS.filter((o) => o.side === c).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>)}</select>
          {ideas.length > 0 && !opening && <p className="muted small">Good first choices: {ideas.map((o, i) => <span key={o.id}>{i > 0 && ', '}<button className="link" onClick={() => setOpening(o.id)}>{o.name}</button></span>)}.</p>}
          {opening === 'plan' && s.color !== 'w' && <p className="notice"><span>As Black: <b>{findOpening(s.plan.e4)?.name}</b> when White starts with e4, <b>{findOpening(s.plan.other)?.name}</b> against everything else. The coach shows you each step.</span></p>}
          {chosen && <div className="stack recommend"><h3>Your plan with the {chosen.name}</h3><GamePlan o={chosen} /><p className="muted small">Press "AI move" in the game at any time. The AI plays the move with you and explains it. Your opponent chooses a different variation each time.</p></div>}</div>
        <details className="more"><summary>Start from a special position</summary><div className="field"><label htmlFor="fen">Position (FEN)</label><input id="fen" value={fen} onChange={(e) => { setFen(e.target.value); setError('') }} placeholder="Paste a FEN here" /><p className="muted small">FEN is a short line of text that describes a chess position.</p></div></details>
        {error && <p className="notice bad" role="alert">{error}</p>}
        <div><button className="primary big" onClick={() => (busy ? setSure(true) : start())}>Start the game</button></div>
      </div>
      {sure && <Confirm title="Leave your current game?" text="You have a game in progress. Starting a new one throws it away." yes="Start new game" onYes={start} onClose={() => setSure(false)} />}
    </Page>
  )
}
