// Finished games: the engine goes through your moves, names the key moments and lets you try them again.
import { useEffect, useMemo, useRef, useState } from 'react'
import { assessMove } from '../coach/assess.ts'
import { fenAfter } from '../core/board.ts'
import { winChance } from '../core/score.ts'
import { coachEngine } from '../engine/browser.ts'
import { LEVELS, type Level } from '../opponent/opponent.ts'
import { addOwnPuzzles, deleteGame, saveGame, setProfile, useStore } from '../store/state.ts'
import { HABITS, outcome, practise, type SavedGame } from '../training/profile.ts'
import { plies, puzzleFrom, reviewGame, type Puzzle } from '../training/review.ts'
import { Board } from '../ui/Board.tsx'
import { Confirm, download, Empty, go, Page, QualityTag, when } from '../ui/bits.tsx'
import { LineChart } from '../ui/Chart.tsx'
import { Claims, LineBar, NOTHING, useLine, type Drawing } from '../ui/Claims.tsx'
import { useAsync } from '../ui/hooks.ts'
import { Stepper, toLab } from './Lab.tsx'

const KIND = { mate: 'This allowed checkmate.', material: 'This lost material.', chance: 'This missed a chance to win something.', position: 'Nothing was lost at once, but the position got worse.' }
export const WORD = { win: 'Won', loss: 'Lost', draw: 'Draw', unfinished: 'Not finished', practice: 'Practice' }
export function Review({ route }: { route: string[] }) {
  const games = useStore((s) => s.games)
  const g = route[0] ? games.find((x) => x.id === route[0]) : undefined
  if (g) return <GameReview key={g.id} g={g} />
  return (
    <Page title="Your games" lead="Every finished game is kept on this computer. Open one to see what went well and what to work on." actions={<button onClick={() => go('lab')}>Open the analysis board</button>}>
      {!games.length ? <Empty title="No finished games yet"><p>Play a game first. Afterwards the coach goes through it with you, move by move.</p><button className="primary" onClick={() => go('play/new')}>Play a game</button></Empty>
        : <ul className="list">{games.map((x) => <li key={x.id}><button className="item" onClick={() => go(`review/${x.id}`)}><b>{WORD[outcome(x)]} against {LEVELS[x.level as Level]?.name ?? x.level}</b><span>{x.opening || 'Unnamed opening'}, {Math.ceil(x.plies / 2)} moves, {when(x.at)}</span><span className="side">{x.review ? `Accuracy ${x.review.accuracy}%` : 'Not reviewed yet'}</span></button></li>)}</ul>}
    </Page>
  )
}

function GameReview({ g }: { g: SavedGame }) {
  const list = useMemo(() => plies(g.pgn), [g.pgn])
  const [progress, setProgress] = useState<[number, number] | null>(null)
  const [error, setError] = useState('')
  const [tries, setTries] = useState(0)
  const [at, setAt] = useState(0)
  const [retry, setRetry] = useState<string | null>(null)
  const [drawing, setDrawing] = useState<Drawing>(NOTHING)
  const [sure, setSure] = useState(false)
  const line = useLine()
  const live = useStore((s) => s.live)
  const started = useRef(false)
  const r = g.review

  useEffect(() => {
    if (r) return
    const stop = new AbortController()
    setError('')
    const seconds = live?.id === g.id ? live.seconds : []
    reviewGame(coachEngine, g, seconds, { signal: stop.signal, onProgress: (a, b) => setProgress([a, b]) }).then(async ({ review, mistakes }) => {
      if (stop.signal.aborted) return
      await saveGame({ ...g, review })
      setProfile((p) => ({ ...p, mistakes: [...p.mistakes.filter((m) => m.game !== g.id), ...mistakes], skills: { ...p.skills, games: practise(p.skills.games, review.accuracy >= 75) } }))
      const ps: Puzzle[] = []
      for (const m of mistakes.toSorted((a, b) => b.loss - a.loss).slice(0, 6)) { const p = await puzzleFrom(coachEngine, m).catch(() => null); if (p) ps.push(p) }
      addOwnPuzzles(ps)
      setProfile((p) => ({ ...p, cards: { ...p.cards, ...Object.fromEntries(ps.filter((x) => !p.cards[`pz:${x.id}`]).map((x) => [`pz:${x.id}`, { due: Date.now(), days: 0, ease: 2.3, reps: 0, lapses: 0 }])) } }))
    }).catch((e) => { if (!stop.signal.aborted) setError(e instanceof Error ? e.message : 'The review stopped.') })
    return () => stop.abort()
    // Runs once per game, or again after a failure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g.id, !!r, tries])

  const notes = useMemo(() => new Map((r?.notes ?? []).map((n) => [n.ply, n])), [r])
  const keys = useMemo(() => (r?.notes ?? []).filter((n) => n.quality === 'blunder' || n.quality === 'mistake' || n.brilliant).toSorted((a, b) => b.loss - a.loss).slice(0, 5).sort((a, b) => a.ply - b.ply), [r])
  useEffect(() => { if (r && !started.current) { started.current = true; if (keys[0]) setAt(keys[0].ply + 1) } }, [r, keys])
  const note = at ? notes.get(at - 1) : undefined
  const fen = at ? fenAfter(list[at - 1].before, [list[at - 1].uci]) : list[0]?.before
  const { data: a } = useAsync(async (signal) => (note ? note.full ?? assessMove(coachEngine, note.before, note.uci, { signal }) : null), [note?.ply, !!r])
  const trying = retry !== null && note
  const boardFen = line.view?.fen ?? (trying ? note.before : fen)
  const [answer, setAnswer] = useState<{ ok: boolean; text: string } | null>(null)
  const go2 = (n: number) => { line.close(); setRetry(null); setAnswer(null); setDrawing(NOTHING); setAt(n) }
  const tryMove = async (uci: string) => {
    const x = await assessMove(coachEngine, note!.before, uci).catch(() => null)
    if (!x) return setAnswer({ ok: false, text: 'The engine could not check that move.' })
    setAnswer(x.severity === 'none' ? { ok: true, text: `${x.san} is ${x.quality === 'best' ? 'the best move' : 'a good move'}. ${x.claims[0]?.text ?? ''}` } : { ok: false, text: `${x.san}: ${x.headline}. Try once more.` })
  }
  if (!list.length) return <Page title="Empty game"><p>This game has no moves.</p></Page>
  return (
    <Page wide title={`${WORD[outcome(g)]} against ${LEVELS[g.level as Level]?.name ?? g.level}`} lead={`${g.opening || 'Unnamed opening'}, ${when(g.at)}. Ended by ${g.reason}.`} actions={<><button onClick={() => download(`game-${g.id}.pgn`, g.pgn)}>Save as PGN</button><button onClick={() => setSure(true)}>Delete</button><button onClick={() => go('review')}>All games</button></>}>
      <div className="study">
        <div className="hold">
          <Board fen={boardFen} side={g.me} move={trying && !answer?.ok ? g.me : null} onMove={(u) => void tryMove(u)} last={line.view ? line.view.uci : trying ? null : at ? list[at - 1].uci : null} arrows={line.view || trying ? [] : drawing.arrows} marks={line.view || trying ? [] : drawing.marks} />
          {line.line ? <LineBar v={line} /> : <Stepper at={at} n={list.length} onGo={go2} extra={<button onClick={() => toLab({ title: 'Your game', fen: null, san: list.map((x) => x.san), at, back: `review/${g.id}`, side: g.me })}>Analyse this position</button>} />}
        </div>
        <div className="stack">
          {error ? <div className="notice bad"><p>{error}</p><button onClick={() => setTries(tries + 1)}>Try again</button></div> : !r ? <div className="stack" role="status"><h2>The coach is reading your game</h2><div className="track"><i style={{ width: `${progress ? progress[0] / progress[1] * 100 : 2}%` }} /></div><p className="muted">{progress ? `${progress[0]} of ${progress[1]} moves` : 'Starting the engine'}</p></div> : <>
            <dl className="facts"><div><dt>Accuracy</dt><dd>{r.accuracy}%</dd></div><div><dt>Best or good moves</dt><dd>{r.counts.best + r.counts.good}</dd></div><div><dt>Mistakes</dt><dd>{r.counts.mistake}</dd></div><div><dt>Blunders</dt><dd>{r.counts.blunder}</dd></div></dl>
            <details className="more"><summary>{r.notes.length < 15 ? `Only ${r.notes.length} of your moves were checked, so accuracy says little here` : `${r.notes.length} of your moves were checked`}</summary><p>The engine compares each of your moves with its own first choice. A move that keeps your winning chances counts 100, and a move that throws them away counts close to 0. Accuracy is the average. It describes this one game. It is not a rating of how strong you are.</p></details>
            {note && <section className="stack block">
              <h2>{Math.floor(note.ply / 2) + 1}{note.ply % 2 ? '…' : '.'} {note.san} <QualityTag q={note.quality} /></h2>
              {note.kind && <p className="muted small">{KIND[note.kind]}</p>}
              {note.brilliant && <p className="notice good"><b>A real sacrifice, and the engine confirms it.</b></p>}
              {trying ? <><p>Go back to this moment. What would you play now?</p>{answer && <p className={`notice ${answer.ok ? 'good' : 'bad'}`} role="status">{answer.text}</p>}<div className="row"><button onClick={() => { setRetry(null); setAnswer(null) }}>{answer?.ok ? 'Done' : 'Stop trying'}</button><button onClick={() => line.open({ fen: note.before, san: note.bestLine })}>Show the best move</button></div></>
                : <>{a && <Claims learn claims={a.claims} draw={setDrawing} play={line.open} />}{note.quality !== 'best' && note.best && <div className="row"><button className="primary" onClick={() => { setRetry(note.before); setAnswer(null) }}>Try this moment again</button><button onClick={() => line.open({ fen: note.before, san: note.bestLine })}>Show the better move</button></div>}</>}
            </section>}
            {!note && <p className="muted">{at ? 'This was your opponent\'s move.' : 'Step through the game, or choose a key moment.'}</p>}
            {keys.length > 0 ? <section><h2>Key moments</h2><ul className="list">{keys.map((n) => <li key={n.ply}><button className="item" onClick={() => go2(n.ply + 1)}><b>Move {Math.floor(n.ply / 2) + 1}: {n.san}</b><span>{n.headline}{n.kind === 'position' ? ' (positional)' : ''}</span><span className="side"><QualityTag q={n.quality} /></span></button></li>)}</ul></section> : <p className="notice good">No big mistakes in this game. Well done.</p>}
            <LineChart title="Your winning chances after each of your moves" points={r.notes.map((n) => ({ label: `Move ${Math.floor(n.ply / 2) + 1}, ${n.san}`, value: winChance(n.score, g.me) }))} mid={50} unit="%" dots={false} onPick={(i) => go2(r.notes[i].ply + 1)} at={note ? r.notes.indexOf(note) : null} />
            <Habits g={g} />
          </>}
        </div>
      </div>
      {sure && <Confirm title="Delete this game?" text="The game and its review are removed for good. What you learned stays in your progress." yes="Delete" onYes={() => { void deleteGame(g.id); go('review') }} onClose={() => setSure(false)} />}
    </Page>
  )
}
function Habits({ g }: { g: SavedGame }) {
  const all = useStore((s) => s.profile.mistakes)
  const own = useStore((s) => s.ownPuzzles)
  const ms = all.filter((m) => m.game === g.id)
  const n = own.filter((p) => p.id.startsWith(`own-${g.id}-`)).length
  if (!ms.length) return null
  return <section className="prose"><h2>What to work on</h2><ul>{[...new Set(ms.map((m) => m.habit))].slice(0, 3).map((h) => <li key={h}>{HABITS[h].advice}</li>)}</ul>{n > 0 && <p>{n} position{n > 1 ? 's' : ''} from this game {n > 1 ? 'are' : 'is'} now in your puzzles. <button className="link" onClick={() => go('puzzles/own')}>Practise {n > 1 ? 'them' : 'it'}</button></p>}</section>
}
