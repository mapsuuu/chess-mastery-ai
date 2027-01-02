// Free analysis board: move both sides, load a game or a position, and see what the engine thinks.
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, FlipVertical2, Play as PlayIcon } from 'lucide-react'
import { Chess } from 'chess.js'
import { useMemo, useState } from 'react'
import { purposes } from '../coach/assess.ts'
import { briefing } from '../coach/brief.ts'
import { fenAfter, parseUci } from '../core/board.ts'
import { scoreText, scoreWords } from '../core/score.ts'
import type { Color, Square } from '../core/types.ts'
import { coachEngine } from '../engine/browser.ts'
import { newGame } from '../store/game.ts'
import { setLive, useStore } from '../store/state.ts'
import { Board } from '../ui/Board.tsx'
import { Busy, Confirm, EvalBar, Explained, go, moveWords, Page } from '../ui/bits.tsx'
import { Claims, NOTHING, type Drawing } from '../ui/Claims.tsx'
import { useAsync } from '../ui/hooks.ts'

export interface LabStart { title?: string; fen: string | null; san: string[]; at?: number; back?: string; side?: Color }
let handed: LabStart | null = null
/** Opens a position from anywhere in the app on the analysis board. */
export function toLab(s: LabStart) { handed = s; go('lab') }

const START = new Chess().fen()
export function readGame(text: string): LabStart {
  const t = text.trim()
  if (!t) throw new Error('Paste a game (PGN) or a position (FEN) first.')
  if (/^[rnbqkpRNBQKP1-8]+(\/[rnbqkpRNBQKP1-8]+){7}/.test(t)) { try { return { fen: new Chess(t).fen(), san: [] } } catch { throw new Error('This position is not possible in chess. Check that both kings are there.') } }
  const c = new Chess()
  try { c.loadPgn(t) } catch { throw new Error('This game could not be read. It may contain a move that is not legal.') }
  const san = c.history()
  if (!san.length) throw new Error('No moves were found in this text.')
  const h = c.getHeaders()
  return { fen: h.FEN ?? null, san, title: h.White && h.White !== '?' ? `${h.White} against ${h.Black}` : undefined }
}

export function Lab() {
  const [src, setSrc] = useState<LabStart>(() => handed ?? { fen: null, san: [] })
  const [moves, setMoves] = useState<string[]>(src.san)
  const [at, setAt] = useState(src.at ?? src.san.length)
  const [flip, setFlip] = useState(src.side === 'b')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [drawing, setDrawing] = useState<Drawing>(NOTHING)
  const [sure, setSure] = useState(false)
  const live = useStore((s) => s.live)
  const simple = useStore((s) => s.settings.detail === 'simple')
  const base = src.fen ?? START
  const fen = useMemo(() => fenAfter(base, moves.slice(0, at)), [base, moves, at])
  const last = useMemo(() => { if (!at) return null; const m = new Chess(fenAfter(base, moves.slice(0, at - 1))).move(moves[at - 1]); return m.from + m.to }, [base, moves, at])
  const c = new Chess(fen)
  const over = c.isGameOver()
  const { data: b, error: trouble } = useAsync((signal) => briefing(coachEngine, fen, c.turn(), { signal, depth: 15 }), [fen])
  const play = (uci: string) => { const san = new Chess(fen).move(parseUci(uci)).san; setMoves([...moves.slice(0, at), san]); setAt(at + 1); setDrawing(NOTHING) }
  const load = (s: LabStart) => { handed = s; setSrc(s); setMoves(s.san); setAt(s.at ?? 0); setError(''); setText('') }
  const playHere = () => { const s = newGame({ me: c.turn(), level: 'challenging', style: 'balanced', clock: 0, startFen: fen }); setLive(s); go('play') }
  const first = Number(base.split(' ')[5]) || 1; const black = base.split(' ')[1] === 'b'
  return (
    <Page wide title={src.title ?? 'Analysis board'} lead="Move the pieces for both sides. The engine checks every position." actions={src.back ? <button onClick={() => go(src.back!)}>Go back</button> : undefined}>
      <div className="study">
        <div className="hold">
          <div className="with-eval"><EvalBar score={b?.analysis.lines[0]?.score ?? null} side={flip ? 'b' : 'w'} /><Board fen={fen} side={flip ? 'b' : 'w'} move="both" onMove={play} last={last} arrows={drawing.arrows} marks={drawing.marks} /></div>
          <Stepper at={at} n={moves.length} onGo={setAt} extra={<><button className="icon" aria-label="Turn board" onClick={() => setFlip(!flip)}><FlipVertical2 size={18} /></button><button disabled={over} onClick={() => (live?.pgn ? setSure(true) : playHere())}><PlayIcon size={15} aria-hidden /> Play from here</button></>} />
        </div>
        <div className="stack">
          {moves.length > 0 && <div className="moves-inline">{moves.map((m, i) => { const n = i + (black ? 1 : 0); return <span key={i}>{(n % 2 === 0 || !i) && <em>{first + Math.floor(n / 2)}{n % 2 ? '…' : '.'}</em>}<button aria-current={at === i + 1} onClick={() => setAt(i + 1)}>{m}</button></span> })}</div>}
          {over ? <h2>{c.isCheckmate() ? 'Checkmate' : 'The game is a draw'}</h2> : trouble ? <p className="notice bad">{trouble}</p> : !b ? <Busy>The engine is thinking</Busy> : <>
            <h2>{c.turn() === 'w' ? 'White' : 'Black'} to move: {scoreWords(b.analysis.lines[0].score, c.turn()).replace(/^you have/, 'it has').replace(/^you are/, 'they are').replace('your opponent', 'the other side')}</h2>
            <ol className="candidates">{b.candidates.map((x, i) => <li key={x.uci} onPointerEnter={() => setDrawing({ arrows: [{ from: x.uci.slice(0, 2) as Square, to: x.uci.slice(2, 4) as Square, tone: i ? 'info' : 'good' }], marks: [] })} onPointerLeave={() => setDrawing(NOTHING)}>
              <div className="row between"><button onClick={() => play(x.uci)}><b>{x.san}</b> {simple && <span className="muted small">{moveWords(x.san)}</span>}</button><span className="num">{scoreText(x.analysis.score)}</span></div>
              <p><Explained text={purposes(fen, x.uci)[0]?.text ?? ''} /></p><p className="muted small num">{x.line.slice(0, 8).join(' ')}</p></li>)}</ol>
            {b.threats.length > 0 && <Claims claims={b.threats} draw={setDrawing} />}
            {b.squares.length > 0 && <Claims claims={b.squares} draw={setDrawing} />}
          </>}
          <details className="more" open={!moves.length && !src.fen}><summary>Load a game or a position</summary>
            <div className="field"><label htmlFor="load">PGN or FEN text</label><textarea id="load" rows={5} value={text} onChange={(e) => { setText(e.target.value); setError('') }} placeholder="1. e4 e5 2. Nf3 …" />
              {error && <p className="notice bad" role="alert">{error}</p>}
              <div className="row"><button className="primary" onClick={() => { try { load(readGame(text)) } catch (e) { setError((e as Error).message) } }}>Load it</button>
                <label className="row small">or open a file <input type="file" accept=".pgn,.fen,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((t) => { try { load(readGame(t)) } catch (x) { setError((x as Error).message) } }); e.target.value = '' }} /></label></div></div></details>
        </div>
      </div>
      {sure && <Confirm title="Leave your current game?" text="You have a game in progress. Playing from here throws it away." yes="Play from here" onYes={playHere} onClose={() => setSure(false)} />}
    </Page>
  )
}

export function Stepper({ at, n, onGo, extra }: { at: number; n: number; onGo: (x: number) => void; extra?: React.ReactNode }) {
  return <div className="row"><button className="icon" aria-label="To the start" disabled={!at} onClick={() => onGo(0)}><ChevronFirst size={18} /></button><button className="icon" aria-label="Previous move" disabled={!at} onClick={() => onGo(at - 1)}><ChevronLeft size={18} /></button><button className="icon" aria-label="Next move" disabled={at >= n} onClick={() => onGo(at + 1)}><ChevronRight size={18} /></button><button className="icon" aria-label="To the end" disabled={at >= n} onClick={() => onGo(n)}><ChevronLast size={18} /></button>{extra}</div>
}
