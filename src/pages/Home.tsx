import { useMemo } from 'react'
import { DEVELOPER } from '../credits.ts'
import { MASTERS } from '../content/masters.ts'
import { chessOf } from '../store/game.ts'
import { setSettings, useStore } from '../store/state.ts'
import { LEVELS, type Level } from '../opponent/opponent.ts'
import { dayKey, outcome, weaknesses } from '../training/profile.ts'
import { Board } from '../ui/Board.tsx'
import { Dialog, go, Page, when } from '../ui/bits.tsx'
import { Recommend } from '../ui/Coach.tsx'
import { startWith } from './Learn.tsx'
import { WORD } from './Review.tsx'

export function Home() {
  const { live, games, profile, settings } = useStore((s) => s)
  const running = live && live.pgn && !games.some((g) => g.id === live.id) ? live : null
  const chess = useMemo(() => (running ? chessOf(running) : null), [running])
  const daily = profile.daily?.day === dayKey() ? profile.daily.done.length : 0
  const w = weaknesses(profile).find((x) => !x.improving)
  const last = games[0]
  const master = MASTERS[Math.floor(Date.now() / 86_400_000) % MASTERS.length]
  const fresh = !games.length && !profile.attempts.length && !running
  return (
    <Page title={fresh ? 'Welcome to your chess academy' : 'Welcome back'}>
      <section className="today">
        <div className="stack">
          {running && chess ? <><h2>Your game is waiting</h2><p>You play {running.me === 'w' ? 'White' : 'Black'} against the {LEVELS[running.level].name.toLowerCase()} opponent. {chess.turn() === running.me ? 'It is your move.' : 'It is your opponent\'s move.'}</p><div className="row"><button className="primary big" onClick={() => go('play')}>Continue the game</button><button className="big" onClick={() => go('play/new')}>New game</button></div></>
            : <><h2>Play a game with a coach beside you</h2><p>It warns you before a serious mistake, explains what your opponent wants, and helps you find a plan. All in plain words.</p><div><button className="primary big" onClick={() => go('play/new')}>Play a game</button></div></>}
        </div>
        <Board fen={chess?.fen() ?? 'r1bq1rk1/pppp1ppp/2n2n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 b - - 0 6'} side={running?.me ?? 'w'} label="Position preview" />
      </section>
      <Recommend onPlay={startWith} />
      <div className="cols">
        <section className="stack"><h2>Today's training</h2><p>{daily >= 5 ? 'You did today\'s training. Well done.' : daily ? `${daily} of 6 parts done.` : fresh ? 'Six short exercises that adapt to you: tactics, plans, an opening, an endgame, calculation and your own mistakes.' : 'Six short parts, chosen from your results.'}</p><div><button className={daily < 5 && running ? 'primary' : undefined} onClick={() => go('daily')}>{daily ? 'Open training' : 'Start training'}</button></div></section>
        {w ? <section className="stack"><h2>Your next step</h2><p><b>{w.title}.</b> {w.advice}</p><div><button onClick={() => go(`focus/${encodeURIComponent(w.habit)}`)}>Practise with 5 positions</button></div></section>
          : <section className="stack"><h2>Learn an idea</h2><p>Know the rules, but not what to do next? Start with plans and good squares.</p><div><button onClick={() => go('learn/positional')}>Positional play</button></div></section>}
        <section className="stack"><h2>Game of the day: {master.title}</h2><p>{master.lesson}</p><div><button onClick={() => go(`masters/${master.id}`)}>Guess {master.player.split(' ').at(-1)}'s moves</button></div></section>
      </div>
      {last && <section className="stack"><div className="row between"><h2>Your last game</h2><button className="link" onClick={() => go('review')}>All games</button></div><ul className="list"><li><button className="item" onClick={() => go(`review/${last.id}`)}><b>{WORD[outcome(last)]} against {LEVELS[last.level as Level]?.name ?? last.level}</b><span>{last.opening || 'Unnamed opening'}, {when(last.at)}</span><span className="side">{last.review ? `Accuracy ${last.review.accuracy}%` : 'Review it'}</span></button></li></ul></section>}
      <footer className="credit">Developed by <b>{DEVELOPER}</b></footer>
      {!settings.welcomed && <Dialog title="Hello! How well do you know chess?" onClose={() => setSettings({ welcomed: true })}><p>This sets how much the coach explains. You can change it at any time in Settings.</p>
        <div className="options"><button autoFocus onClick={() => setSettings({ welcomed: true, detail: 'simple', level: 'casual', warnings: 'serious' })}>I know the rules, but I need help with plans</button><button onClick={() => setSettings({ welcomed: true, detail: 'simple', level: 'challenging', warnings: 'serious' })}>I play now and then</button><button onClick={() => setSettings({ welcomed: true, detail: 'advanced', level: 'hard', warnings: 'off' })}>I play well and want numbers too</button></div></Dialog>}
    </Page>
  )
}
