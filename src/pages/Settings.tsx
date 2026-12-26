import { useEffect, useState } from 'react'
import { aiProvider } from '../coach/llm.ts'
import { DEVELOPER } from '../credits.ts'
import { db } from '../store/db.ts'
import { setSettings, useStore, type Settings as S } from '../store/state.ts'
import { Confirm, download, Page } from '../ui/bits.tsx'
import { Choices } from './Setup.tsx'

const Switch = ({ name, about, on, set }: { name: string; about: string; on: boolean; set: (v: boolean) => void }) =>
  <label className="switch"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span><b>{name}</b><span className="muted small">{about}</span></span></label>

export function Settings() {
  const s = useStore((x) => x.settings)
  const [ai, setAi] = useState<string | null | undefined>(undefined)
  const [file, setFile] = useState<Record<string, unknown> | null>(null)
  const [note, setNote] = useState('')
  useEffect(() => { void aiProvider().then(setAi) }, [])
  const set = <K extends keyof S>(k: K) => (v: S[K]) => setSettings({ [k]: v })
  const backup = async () => { try { download(`chess-mastery-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await db.dump()), 'application/json'); setNote('Backup saved to your downloads folder.') } catch { setNote('The backup could not be made.') } }
  const restore = async () => { try { await db.restore(file!); location.reload() } catch (e) { setNote(e instanceof Error ? `${e.message} Nothing was changed.` : 'The backup could not be read. Nothing was changed.') } }
  return (
    <Page title="Settings">
      <div className="setup">
        <Choices name="Colours" value={s.theme} onChange={set('theme')} items={[{ id: 'dark', name: 'Dark' }, { id: 'light', name: 'Light' }]} />
        <Choices name="Board" value={s.board} onChange={set('board')} items={[{ id: 'walnut', name: 'Walnut' }, { id: 'slate', name: 'Slate' }, { id: 'green', name: 'Green' }]} />
        <Choices name="Explanations" value={s.detail} onChange={set('detail')} items={[{ id: 'simple', name: 'Simple', about: 'Plain words, and every move is also written out.' }, { id: 'advanced', name: 'Advanced', about: 'Adds engine numbers, depth and full lines.' }]} />
        <Choices name="Warnings before your move" value={s.warnings} onChange={set('warnings')} items={[{ id: 'serious', name: 'Serious mistakes', about: 'Only when a move loses a lot.' }, { id: 'all', name: 'Small mistakes too', about: 'Stops you more often.' }, { id: 'off', name: 'Off', about: 'Like a real tournament game.' }]} />
        <section className="stack"><h2>While you play</h2>
          <Switch name="Evaluation bar" about="Shows who is better, next to the board." on={s.evalBar} set={set('evalBar')} />
          <Switch name="Show legal moves" about="Marks the squares a piece can go to." on={s.hints} set={set('hints')} />
          <Switch name="Sounds" about="Short clicks for moves and warnings." on={s.sound} set={set('sound')} />
          <Switch name="Voice" about="The coach reads AI moves, warnings and lesson steps aloud." on={s.voice} set={set('voice')} /></section>
        <section className="stack"><h2>AI wording for the coach</h2>
          <p>The coach works fully without this. With an AI service it can say the same checked facts in a more natural way. It never adds moves of its own: every move in its answer is compared with the engine's facts.</p>
          {ai === undefined ? <p className="muted">Checking…</p> : ai ? <Switch name={`Use ${ai[0].toUpperCase() + ai.slice(1)}`} about={ai === 'ollama' ? 'Runs on this computer.' : 'Your question and the facts about the position are sent to this service.'} on={s.useAi} set={set('useAi')} /> : <p className="notice">No AI service is set up. To add one, copy the file ".env.example" to ".env.local" in the app folder, fill in one service, and start the app again. Your key stays in that file and never reaches the browser.</p>}</section>
        <section className="stack"><h2>Your data</h2><p>Games, progress and books are stored only in this browser on this computer. Make a backup now and then.</p>
          <div className="row"><button onClick={() => void backup()}>Save a backup</button><label className="filebtn">Load a backup<input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then((t) => setFile(JSON.parse(t))).catch(() => setNote('This file is not a Chess Mastery backup.')) }} /></label></div>
          {note && <p role="status" className="notice">{note}</p>}</section>
        <section className="stack"><h2>About</h2><p className="credit">Developed by <b>{DEVELOPER}</b></p><p>Chess Mastery AI is free software under the GPL 3.0 licence. Chess calculation: Stockfish 19. Rules: chess.js. Puzzles and opening names: Lichess, public domain. Piece drawings: Colin M.L. Burnett.</p><p className="muted small">The full list is in the file LICENSES.md in the app folder.</p></section>
      </div>
      {file && <Confirm title="Replace everything with this backup?" text="Your current games, progress and books in this app are replaced by the ones in the file." yes="Replace" onYes={() => void restore()} onClose={() => setFile(null)} />}
    </Page>
  )
}
