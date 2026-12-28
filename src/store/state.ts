// One small shared store. Changes are shown at once and saved to the browser database.
import { Chess } from 'chess.js'
import { useSyncExternalStore } from 'react'
import type { Level, Style } from '../opponent/opponent.ts'
import type { Assessment } from '../coach/assess.ts'
import { dayKey, emptyProfile, type Profile, type SavedGame } from '../training/profile.ts'
import type { Puzzle } from '../training/review.ts'
import { db } from './db.ts'

export interface Settings {
  theme: 'dark' | 'light'; board: 'walnut' | 'slate' | 'green'
  detail: 'simple' | 'advanced'
  warnings: 'all' | 'serious' | 'off'
  evalBar: boolean; hints: boolean; sound: boolean
  /** The coach reads explanations aloud. */ voice: boolean
  useAi: boolean
  level: Level; style: Style; color: 'w' | 'b' | 'random'; clock: 0 | 10 | 15 | 30
  /** The openings of "My plan": as White, against e4, and against everything else. */ plan: { w: string; e4: string; other: string }
  welcomed: boolean
}
export const defaults: Settings = { theme: 'dark', board: 'walnut', detail: 'simple', warnings: 'serious', evalBar: true, hints: true, sound: true, voice: true, useAi: false, level: 'casual', style: 'balanced', color: 'w', clock: 0, plan: { w: 'london', e4: 'caro-kann', other: 'kings-indian' }, welcomed: false }

export interface LiveGame { id: string; at: number; pgn: string; startFen: string | null; me: 'w' | 'b'; level: Level; style: Style; clock: number; left: { w: number; b: number }; seconds: (number | undefined)[]; opening: string | null; warned: number; undone: number; /** You move for both colours; this one is at the bottom of the board. */ both?: 'w' | 'b' | null; /** You changed sides or moved for both, so it is practice and not a result. */ mixed?: boolean; /** What the coach said about weak moves, reused by the review. */ seen?: Assessment[] }

/** `lost`: winning chances (of 100) your own moves give away, or null when not measured. */
export interface MyOpening { id: string; name: string; side: 'w' | 'b'; moves: string[]; at: number; lost: number | null }

interface State { ready: boolean; failed: string | null; settings: Settings; profile: Profile; games: SavedGame[]; ownPuzzles: Puzzle[]; live: LiveGame | null; mine: MyOpening[] }
let state: State = { ready: false, failed: null, settings: defaults, profile: emptyProfile(), games: [], ownPuzzles: [], live: null, mine: [] }
const subs = new Set<() => void>()
const emit = (next: Partial<State>) => { state = { ...state, ...next }; for (const f of subs) f() }

export const getState = () => state
export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => pick(state))
}

const save = (key: string, value: unknown) => db.set(key, value).catch(() => emit({ failed: 'Your progress could not be saved. Check that the browser has free disk space and is not in private mode.' }))

/** A damaged record must never lock the player out of a screen. It is left out, and the player is told. */
const readable = (g: { pgn: string; startFen?: string | null }) => { try { const c = g.startFen ? new Chess(g.startFen) : new Chess(); if (g.pgn) c.loadPgn(g.pgn); return true } catch { return false } }
const list = <T,>(x: unknown): T[] => (Array.isArray(x) ? x : [])

export async function load() {
  try {
    const [settings, profile, own, live, mine, games] = await Promise.all([db.get<Settings>('settings'), db.get<Profile>('profile'), db.get<Puzzle[]>('own'), db.get<LiveGame | null>('live'), db.get<MyOpening[]>('mine'), db.all<SavedGame>('games')])
    const good = games.filter((g) => typeof g.pgn === 'string' && readable(g))
    const liveOk = !live || (typeof live.pgn === 'string' && readable(live))
    const lost = games.length - good.length + (liveOk ? 0 : 1)
    emit({ ready: true, settings: { ...defaults, ...settings }, profile: { ...emptyProfile(), ...profile }, ownPuzzles: list(own), live: liveOk ? live ?? null : null, mine: list(mine), games: good.sort((a, b) => b.at - a.at),
      failed: lost ? `${lost === 1 ? 'One saved game is' : `${lost} saved games are`} damaged and cannot be opened. Everything else is fine.` : null })
  } catch { emit({ ready: true, failed: 'This browser is blocking storage, so progress will not be saved.' }) }
}

export function setSettings(p: Partial<Settings>) { emit({ settings: { ...state.settings, ...p } }); void save('settings', state.settings) }
export function setProfile(f: (p: Profile) => Profile) {
  let p = f(state.profile)
  const today = dayKey()
  if (!p.days.includes(today)) p = { ...p, days: [...p.days, today].slice(-400) }
  emit({ profile: { ...p, mistakes: p.mistakes.slice(-600), attempts: p.attempts.slice(-2000) } })
  void save('profile', state.profile)
}
export function setLive(live: LiveGame | null) { emit({ live }); void save('live', live) }
export function saveOpening(m: MyOpening) { emit({ mine: [m, ...state.mine.filter((x) => x.id !== m.id)].slice(0, 100) }); void save('mine', state.mine) }
export function deleteOpening(id: string) {
  emit({ mine: state.mine.filter((x) => x.id !== id) }); void save('mine', state.mine)
  setProfile((p) => ({ ...p, cards: Object.fromEntries(Object.entries(p.cards).filter(([k]) => k !== `op:${id}`)) }))
}
export function addOwnPuzzles(ps: Puzzle[]) {
  const ids = new Set(ps.map((p) => p.id))
  emit({ ownPuzzles: [...state.ownPuzzles.filter((p) => !ids.has(p.id)), ...ps].slice(-200) })
  void save('own', state.ownPuzzles)
}
export async function saveGame(g: SavedGame) {
  emit({ games: [g, ...state.games.filter((x) => x.id !== g.id)].sort((a, b) => b.at - a.at) })
  await db.put('games', [g]).catch(() => emit({ failed: 'This game could not be saved.' }))
}
export async function deleteGame(id: string) {
  emit({ games: state.games.filter((g) => g.id !== id) })
  await db.remove('games', id)
}
export const dismissFailure = () => emit({ failed: null })
