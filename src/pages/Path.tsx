// Hero path: choose one hero, then climb eight small levels.
import { Check, ChevronRight } from 'lucide-react'
import { Chess } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { tell } from '../coach/course.ts'
import { lessonById } from '../content/lessons.ts'
import { fenAfter } from '../core/board.ts'
import { recordCard, recordLesson, recordSkill } from '../store/record.ts'
import { getState, setProfile, useStore } from '../store/state.ts'
import { cardOf, currentLevel, dueLevels, HEROES, heroOf, LEVELS, levelKey, mixed, passed, practice, verdict, weave, type HeroId, type Item, type Level } from '../training/path.ts'
import { loadPuzzles, start } from '../training/puzzles.ts'
import type { Puzzle } from '../training/review.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, cx, Explained, go, moveWords, Page } from '../ui/bits.tsx'
import { cap, ReadAloud } from '../ui/Coach.tsx'
import { ExerciseView } from '../ui/Exercises.tsx'
import { useAsync } from '../ui/hooks.ts'
import { sound } from '../ui/sound.ts'
import { hush, say } from '../ui/voice.ts'

export function Ladder() {
  const p = useStore((s) => s.profile); const h = heroOf(p); const now = currentLevel(p)
  if (!h) return <HeroChoice />
  const ids = HEROES[h].levels; const n = ids.filter((id) => passed(p, id)).length
  return <div className="stack"><p><b>{HEROES[h].name}</b>. {n} of {ids.length} levels built.</p>
    <ol className="bricks">{ids.map((id, i) => <li key={id} className={cx(passed(p, id) && 'done', now?.id === id && 'now')}><button onClick={() => go(`learn/path/${id}`)} aria-current={now?.id === id ? 'step' : undefined}><span className="muted small">{passed(p, id) ? <><Check size={14} aria-hidden /> Built</> : `Level ${i + 1}`}</span><b>{LEVELS[id].name}</b></button></li>)}
      <li className={cx('last', !now && 'now')}><button onClick={() => go(`masters/${HEROES[h].game}`)}><span className="muted small">At the top</span><b>Play a famous {HEROES[h].name.split(' ')[1]} game</b></button></li></ol></div>
}
function HeroChoice() {
  const pick = (role: HeroId) => { setProfile((p) => ({ ...p, role })); go('learn/path') }
  return <div className="plan-cards">{(['fischer', 'tal'] as const).map((id) => <article key={id} className="plan-card"><p className="muted small">{id === 'fischer' ? 'My advice for you' : 'If you love attacking'}</p><h3>{HEROES[id].name}: {HEROES[id].short.toLowerCase()}</h3><p>{HEROES[id].why}</p><div><button className={id === 'fischer' ? 'primary' : undefined} onClick={() => pick(id)}>Choose {HEROES[id].name.split(' ')[1]}</button></div></article>)}</div>
}
export function PathPage({ id }: { id?: string }) {
  const p = useStore((s) => s.profile); const h = heroOf(p)
  const { data: all, error } = useAsync(() => loadPuzzles(), [])
  if (id && h) {
    if (error) return <Page title="Your path"><p className="notice bad">The exercises could not be loaded. Check your connection and try again.</p></Page>
    if (!all) return <Page title="Your path"><Busy>Loading real games</Busy></Page>
    if (id === 'review') return <ReviewPage all={all} />
    if (LEVELS[id]) return <LevelPage key={id} l={LEVELS[id]} hero={h} all={all} />
  }
  const now = currentLevel(p); const due = dueLevels(p)
  return <Page title={h ? `Your path: ${HEROES[h].name}` : 'Choose your hero'} lead={h ? HEROES[h].why : 'Choose one and stay with it. The first three levels are the same, so you cannot choose wrong.'} actions={<button onClick={() => go('learn/plan')}>My plan</button>}>
    {h && due.length > 0 && <p className="notice"><span><b>First a short look back.</b> {due.map((l) => l.name).join(', ')}.</span><button className="primary" onClick={() => go('learn/path/review')}>Remember them</button></p>}
    <Ladder />
    {h && <div className="row">{now && <button className={due.length ? undefined : 'primary'} onClick={() => go(`learn/path/${now.id}`)}>Build level {HEROES[h].levels.indexOf(now.id) + 1}: {now.name}</button>}<button className="link" onClick={() => setProfile((x) => ({ ...x, role: null }))}>Change hero</button></div>}
    {h && <p className="muted small">Each level: see it, find it, then find it without being told its name. It comes back after about 1, 3 and 7 days, so it stays in your memory.</p>}
  </Page>
}

/** One exercise after another. `streak` ends the round early when you already know it. */
function Round({ items, streak, onEnd }: { items: Item[]; streak?: number; onEnd: (res: { level: string; ok: boolean }[]) => void }) {
  const [i, setI] = useState(0); const res = useRef<{ level: string; ok: boolean }[]>([])
  const [, draw] = useState(0)
  const enough = () => !!streak && res.current.length >= streak && res.current.slice(-streak).every((r) => r.ok)
  const over = i === items.length - 1 || enough()
  return <div className="stack"><p className="dots" role="img" aria-label={`Position ${i + 1} of ${items.length}`}>{items.map((_, k) => <span key={k} className={cx(res.current[k] && (res.current[k].ok ? 'ok' : 'no'), k === i && 'now')} />)}{streak && <span className="word-note muted small">{streak} right in a row, and you go on.</span>}</p>
    <ExerciseView key={i} x={items[i].x} onDone={(ok) => { res.current[i] = { level: items[i].level, ok }; const l = LEVELS[items[i].level]; if (l.spot) recordSkill(`pos:${l.spot}`, ok); draw((n) => n + 1) }}
      next={<button className="primary" autoFocus onClick={() => (over ? onEnd(res.current) : setI(i + 1))}>{over ? 'Go on' : 'Next'}</button>} /></div>
}

type Step = 'see' | 'find' | 'mixed' | 'end'
function LevelPage({ l, hero, all }: { l: Level; hero: HeroId; all: Puzzle[] }) {
  const [step, setStep] = useState<Step>('see'); const [turn, setTurn] = useState(0); const [right, setRight] = useState(0)
  const used = useRef(new Set<string>())
  // New positions for every try. The profile is read once, so the round does not change while you play it.
  const set = useMemo(() => { const p = getState().profile; const example = l.spot ? null : practice(l, 1, all, p, used.current)[0]; return { example, find: practice(l, 5, all, p, used.current).map((x) => ({ level: l.id, x })), mix: mixed(l, hero, all, p, used.current) } }, [l, hero, all, turn])
  const ids = HEROES[hero].levels; const next = ids[ids.indexOf(l.id) + 1]; const v = verdict(right)
  const again = (to: Step) => { setTurn(turn + 1); setStep(to) }
  const nameOf = { see: 'See it', find: 'Find it', mixed: 'Find it without its name', end: 'Done' }
  useEffect(() => () => hush(), [])
  return <Page wide title={l.name} lead={l.look} actions={<button onClick={() => go('learn/path')}>My path</button>}>
    <ol className="stages" aria-label="Steps of this level">{(['see', 'find', 'mixed'] as const).map((x) => <li key={x} aria-current={x === step ? 'step' : undefined}>{nameOf[x]}</li>)}</ol>
    {step === 'see' && <See key={turn} l={l} puzzle={set.example?.kind === 'puzzle' ? set.example.puzzle : null} onNext={() => { hush(); setStep('find') }} />}
    {step === 'find' && <Round key={`f${turn}`} items={set.find} streak={3} onEnd={() => setStep('mixed')} />}
    {step === 'mixed' && <Round key={`m${turn}`} items={set.mix} onEnd={(r) => { const n = r.filter((x) => x.ok).length; setRight(n); setStep('end'); if (verdict(n) === 'pass') { recordLesson(levelKey(l.id), { done: true }); if (!getState().profile.cards[cardOf(l.id)]) recordCard(cardOf(l.id), true); sound('good'); say(`${l.name}: level built.`) } }} />}
    {step === 'end' && <section className="recommend stack" role="status"><h2>{v === 'pass' ? `Level built: ${l.name}` : v === 'near' ? 'Almost. One more try.' : 'Not yet, and that is normal.'}</h2>
      <p>{right} of {set.mix.length} right at the first try. {v === 'pass' ? 'Tomorrow it comes back for a moment, so you keep it.' : v === 'near' ? 'You see the idea. Try it with new positions.' : 'Look at one more example, slowly. Then try again.'}</p>
      <div className="row">{v === 'pass' ? <><button className="primary" onClick={() => go('play/new/plan')}>Use it in a game</button><button onClick={() => go(next ? `learn/path/${next}` : 'learn/path')}>{next ? `Next level: ${LEVELS[next].name}` : 'My path'}</button></> : <><button className="primary" onClick={() => again(v === 'near' ? 'mixed' : 'see')}>{v === 'near' ? 'Try again' : 'Show me another example'}</button><button onClick={() => go(next ? `learn/path/${next}` : 'learn/path')}>Go on anyway</button></>}</div></section>}
  </Page>
}

/** One worked example. You think first, then you see the move and the reason. */
function See({ l, puzzle, onNext }: { l: Level; puzzle: Puzzle | null; onNext: () => void }) {
  const demo = l.lesson ? lessonById(l.lesson)!.demos[0] : null
  const s = useMemo(() => (puzzle ? start(puzzle) : null), [puzzle])
  const first = s ? (s.intro ? fenAfter(s.fen, [s.intro]) : s.fen) : demo!.fen
  const [n, setN] = useState(0); const side = new Chess(first).turn()
  const move = s && n ? (() => { const fen = fenAfter(first, s.solution.slice(0, n - 1)); const uci = s.solution[n - 1]; return { uci, san: new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san, told: tell(fen, uci, side) } })() : null
  const total = s ? s.solution.length : 1; const end = n >= total
  const words = !n ? '' : move ? `${n % 2 ? 'The move is' : 'They answer'} ${cap(moveWords(move.san))}. ${move.told.text}` : demo!.text
  const forward = () => { setN(n + 1); sound('move') }
  useEffect(() => { if (words) say(words) }, [words])
  const fen = s ? fenAfter(first, s.solution.slice(0, n)) : first
  return <div className="study"><div className="hold"><Board fen={fen} side={side} last={move?.uci ?? s?.intro} arrows={n ? move?.told.arrows ?? demo?.arrows ?? [] : []} marks={n ? move?.told.marks ?? demo?.marks ?? [] : []} label={`Example: ${l.name}`} /></div>
    <div className="stack"><section className="block reason" aria-live="polite">{!n ? <><h2>Look first. Can you see it?</h2><p>{l.look} You play {side === 'w' ? 'White' : 'Black'}. Take a moment. Then see the answer.</p></> : <><h2>{move ? `${n % 2 ? 'You play' : 'They answer'} ${move.san}` : demo!.title}</h2><p><Explained text={move ? move.told.text || cap(moveWords(move.san)) : demo!.text} /></p><div><ReadAloud text={words} /></div></>}</section>
      <div className="row">{end ? <button className="primary" onClick={onNext}>Now you find one</button> : <button className="primary" onClick={forward}>{n ? 'Next' : 'Show me'} <ChevronRight size={18} aria-hidden /></button>}</div>
      {puzzle && <p className="muted small">This position is from a real game.</p>}</div></div>
}

function ReviewPage({ all }: { all: Puzzle[] }) {
  // The list is fixed when the page opens: answers move the dates while you play.
  const [items] = useState(() => { const p = getState().profile; const due = dueLevels(p).slice(0, 4); return due.length ? weave(due, 4, all, p, new Set()) : [] })
  const [res, setRes] = useState<{ level: string; ok: boolean }[] | null>(null)
  const end = (r: { level: string; ok: boolean }[]) => { for (const id of new Set(r.map((x) => x.level))) { const mine = r.filter((x) => x.level === id); recordCard(cardOf(id), mine.filter((x) => x.ok).length * 2 >= mine.length) } setRes(r) }
  return <Page wide title="A short look back" lead="Four positions with patterns you know. We do not tell you which one.">
    {!items.length ? <><p>Nothing to look back at today.</p><div><button className="primary" onClick={() => go('learn/path')}>My path</button></div></>
      : !res ? <Round items={items} onEnd={end} />
        : <section className="recommend stack" role="status"><h2>{res.filter((r) => r.ok).length} of {res.length} remembered</h2><p>{res.every((r) => r.ok) ? 'Very good. The next look back comes later now.' : 'What you missed comes back tomorrow.'}</p><div><button className="primary" onClick={() => go('learn/path')}>Go on with my path</button></div></section>}</Page>
}
