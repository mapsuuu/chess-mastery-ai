// Ajay Traps: see the bait, find the punishment, then play it against the AI.
import { Chess } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import type { AjayData, BigTrap, Kit } from '../ajay/ajay.ts'
import { tell } from '../coach/course.ts'
import { NAME, parseUci } from '../core/board.ts'
import type { Arrow, Square } from '../core/types.ts'
import { newGame } from '../store/game.ts'
import { recordLesson } from '../store/record.ts'
import { getState, setLive, useStore } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { cx, Explained, go, moveWords, Page } from '../ui/bits.tsx'
import { ReadAloud } from '../ui/Coach.tsx'
import { ExerciseView } from '../ui/Exercises.tsx'
import { hush, say } from '../ui/voice.ts'

const STAGE = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' } as const
const arrow = (u: string, tone: Arrow['tone']): Arrow => ({ from: u.slice(0, 2) as Square, to: u.slice(2, 4) as Square, tone })
const keyOf = (t: BigTrap) => `ajay-trap:${t.fen.split(' ').slice(0, 4).join(' ')}`
const often = (t: BigTrap) => `${t.fell} of ${t.tried} test opponents went wrong here.`

export function Traps({ d, k, id }: { d: AjayData; k: Kit; id?: string }) {
  const done = useStore((s) => s.profile.lessons)
  const t = d.big.find((x) => x.id === id)
  if (t) return <Trap key={t.id} k={k} t={t} next={d.big[d.big.indexOf(t) + 1]} />
  return (
    <Page title="Ajay Traps" lead={`${k.them}'s move looks good, but it loses. If ${k.them} sees the trap, you are still safe.`} actions={<button onClick={() => go(k.base)}>{k.name}</button>}>
      {(['opening', 'middlegame', 'endgame'] as const).map((s) => { const xs = d.big.filter((x) => x.stage === s); return xs.length > 0 && <section key={s} className="stack"><h2>{STAGE[s]}</h2><ul className="list">{xs.map((x) => <li key={x.id}><button className="item" onClick={() => go(`${k.base}/traps/${x.id}`)}><b>{x.name}</b><span>{often(x)} {x.mate ? 'It ends in checkmate.' : x.gift ? 'You give a piece to win more.' : ''}</span><span className="side">{done[keyOf(x)]?.done ? '✓ Learned' : ''}</span></button></li>)}</ul></section> })}
      <p className="muted small">The test opponents are computer players set between 600 and 2000, ten games each. Real people will not go wrong exactly as often.</p>
    </Page>
  )
}

type Step = 'bait' | 'find' | 'play'
function Trap({ k, t, next }: { k: Kit; t: BigTrap; next?: BigTrap }) {
  const [step, setStep] = useState<Step>('bait')
  const [shown, setShown] = useState(false)
  const [solved, setSolved] = useState(false)
  const w = useMemo(() => {
    const a = new Chess(t.before); const bait = a.move(parseUci(t.bait)); const b = new Chess(t.fen); const slip = b.move(parseUci(t.slip)); const s = new Chess(t.fen); const avoid = s.move(parseUci(t.avoid)).san
    const first = b.move(parseUci(t.solution[0])).san
    return { bait, slip, avoid, first, why: tell(t.before, t.bait, k.me), tempt: slip.captured ? `It takes your ${NAME[slip.captured]} on ${slip.to}. That looks free.` : slip.san.includes('+') ? 'It gives a check. That looks strong.' : tell(t.fen, t.slip, k.me).text }
  }, [t])
  useEffect(() => () => hush(), [])
  const words = `You play ${moveWords(w.bait.san)}. ${w.why.text}`
  const trick = `${k.them} wants to play ${moveWords(w.slip.san)}. ${w.tempt} But it is a mistake.`
  const playIt = () => { const s = getState().settings; setLive(newGame({ me: k.me, level: 'challenging', style: s.style, clock: 0, startFen: t.before })); go('play') }
  return (
    <Page wide title={t.name} lead={`${STAGE[t.stage]} trap`} actions={<button onClick={() => go(`${k.base}/traps`)}>All traps</button>}>
      <ol className="stages trap-steps" aria-label="Steps">{([['bait', '1. The bait'], ['find', '2. Punish it'], ['play', '3. Play it']] as const).map(([k, n]) => <li key={k} aria-current={k === step ? 'step' : undefined}><button onClick={() => { hush(); setStep(k) }}>{n}</button></li>)}</ol>
      {step === 'bait' && <div className="study course">
        <div className="hold"><Board fen={shown ? t.fen : t.before} side={k.me} last={shown ? t.bait : undefined} arrows={shown ? [arrow(t.slip, 'bad')] : [arrow(t.bait, 'good')]} />
          <div className="row stepbar">{!shown ? <button className="primary grow" onClick={() => { setShown(true); say(trick) }}>Play {w.bait.san}</button> : <><button onClick={() => setShown(false)}>Back</button><button className="primary grow" onClick={() => setStep('find')}>Find the punishment</button></>}</div></div>
        <div className="stack">
          {!shown ? <><h2>You play {w.bait.san}</h2><p><Explained text={w.why.text} /></p><ReadAloud text={words} /></>
            : <><h2>{k.them} wants to play {w.slip.san}</h2><p>{w.tempt}</p><p><b>But it is a mistake.</b></p><ReadAloud text={trick} /></>}
          <div className="notice"><b>How strong is this trap?</b><ul><li>{often(t)} {t.times} of them played this move.</li><li>{k.them} has {t.legal} possible moves here. Only {t.safe} {t.safe === 1 ? 'keeps' : 'keep'} {k.them} out of trouble.</li><li>Your chance to win goes from {t.fine} to {t.won} of 100 when {k.them} falls for it.</li></ul></div>
          <p><b>If {k.them} sees the trap:</b> the best answer is {w.avoid}. Your chance is then {t.fine} of 100{t.fine >= 49 ? ', so you lose nothing by trying' : ', close to equal'}.</p>
        </div></div>}
      {step === 'find' && <ExerciseView x={{ kind: 'puzzle', puzzle: { id: `${t.id}-${t.slip}`, fen: t.fen, moves: [t.slip, ...t.solution].join(' '), rating: 1200, themes: [...(t.mate && t.mate <= 5 ? [`mateIn${t.mate}`] : []), ...(t.gift ? ['sacrifice'] : [])] } }} onDone={(ok) => { if (ok) { setSolved(true); recordLesson(keyOf(t), { done: true }) } }} next={<button className="primary" onClick={() => setStep('play')}>Play it against the AI</button>} />}
      {step === 'play' && <div className="stack"><p>{solved ? 'You know the trap now.' : 'Solve step 2 first if you can.'} Start from the position before the bait. The AI plays {k.them} and may fall for it or not.</p>
        <p>If it does not fall for it, play on: your position is still safe.</p>
        <div className={cx('row')}><button className="primary" onClick={playIt}>Start the game</button>{next && <button onClick={() => go(`${k.base}/traps/${next.id}`)}>Next trap: {next.name}</button>}</div></div>}
    </Page>
  )
}
