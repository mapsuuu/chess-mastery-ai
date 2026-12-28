// Shared parts of the AI partner: voice buttons, the reason for a move, and the plan for the whole game.
import { Bot, Mic, Square as Stop, Volume2, VolumeX } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Told } from '../coach/course.ts'
import type { Opening } from '../content/openings.ts'
import { setSettings, useStore } from '../store/state.ts'
import { planOf, recommend } from '../training/recommend.ts'
import { Claims } from './Claims.tsx'
import { cx, Explained, go, moveWords } from './bits.tsx'
import { canListen, canSpeak, hush, listen, say, useSpeaking } from './voice.ts'

export const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
export const spoken = (who: string, san: string, t: Told) => `${who} ${moveWords(san)}. ${[t.text, ...t.facts.map((f) => f.text)].join(' ')}`

export function AiButton({ onClick, disabled, label = 'AI move' }: { onClick: () => void; disabled?: boolean; label?: string }) {
  return <button className="ai-move" onClick={onClick} disabled={disabled}><Bot size={17} aria-hidden /> {label}</button>
}
export function VoiceSwitch() {
  const on = useStore((s) => s.settings.voice)
  if (!canSpeak()) return null
  return <button className="quiet" aria-pressed={on} onClick={() => { if (on) hush(); setSettings({ voice: !on }) }}>{on ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />} Voice {on ? 'on' : 'off'}</button>
}
export function ReadAloud({ text }: { text: string }) {
  const on = useSpeaking()
  if (!canSpeak()) return null
  return <button className="line-btn" onClick={() => (on ? hush() : say(text, true))}>{on ? <><Stop size={12} aria-hidden /> Stop reading</> : <><Volume2 size={14} aria-hidden /> Read aloud</>}</button>
}
export function MicButton({ onText, disabled }: { onText: (t: string) => void; disabled?: boolean }) {
  const [stop, setStop] = useState<(() => void) | null>(null); const [problem, setProblem] = useState('')
  if (!canListen()) return null
  const start = () => { setProblem(''); const s = listen(onText, (p) => { setStop(null); setProblem(p ?? '') }); setStop(() => s) }
  return <><button type="button" className={cx('icon', stop && 'hearing')} disabled={disabled} aria-pressed={!!stop} aria-label={stop ? 'Stop listening' : 'Ask by voice'} title="Your browser turns your voice into text. Chrome and some others send the sound to their maker for this." onClick={() => (stop ? stop() : start())}><Mic size={18} aria-hidden /></button>{(stop || problem) && <span className="mic-note small muted" role="status">{stop ? 'Listening… ask your question.' : problem}</span>}</>
}

/** The reason for one move: heading, words and where it comes from. */
export function MoveReason({ who, san, told, book, children }: { who: 'You play' | 'They play' | 'AI played'; san: string; told: Told; book?: ReactNode; children?: ReactNode }) {
  return (
    <section className={cx('block reason', who === 'They play' && 'theirs')}>
      <h2>{who} {san}</h2><p className="muted small">{cap(moveWords(san))}</p>
      <p><Explained text={told.text} /></p>
      {told.facts.length > 0 && <Claims claims={told.facts} plain />}
      {book && <p className="muted small">{book}</p>}
      <div className="row"><ReadAloud text={spoken(who, san, told)} />{children}</div>
    </section>
  )
}

export function GamePlan({ o }: { o: Opening }) {
  const p = planOf(o)
  return <ol className="gameplan">{([['Opening', p.opening], ['Middlegame', p.middlegame], ['Endgame', p.endgame]] as const).map(([n, t]) => <li key={n}><b>{n}</b><span><Explained text={t} /></span></li>)}</ol>
}

/** "Learn this now", with the reason and the plan for the whole game. */
export function Recommend({ side = 'w', onPlay }: { side?: 'w' | 'b'; onPlay: (o: Opening) => void }) {
  const profile = useStore((s) => s.profile)
  const plan = useStore((s) => s.settings.plan)
  const a = recommend(profile, side, plan)
  return (
    <section className="recommend stack">
      <div><p className="small muted row"><Bot size={16} aria-hidden /> Recommended for you now</p><h2>{a.done ? 'Go on with' : 'Learn'} the {a.o.name.replace(/^The /, '')}</h2></div>
      <p>{a.why}</p>
      <GamePlan o={a.o} />
      <div className="row"><button className="primary" onClick={() => go(`learn/openings/${a.o.id}`)}>Show me the map</button><button onClick={() => onPlay(a.o)}>Play it with the AI</button></div>
      {a.next && <p className="muted small">Next lesson: {a.next.name}. {a.done} of {a.total} done.</p>}
    </section>
  )
}
