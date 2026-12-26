import { useEffect, useState } from 'react'
import { Cancelled } from '../engine/engine.ts'

export interface Loaded<T> { data: T | null; error: string | null }
/** Runs async work for the current inputs and drops results that arrive too late. */
export function useAsync<T>(work: (signal: AbortSignal) => Promise<T>, deps: unknown[]): Loaded<T> {
  const [s, set] = useState<Loaded<T>>({ data: null, error: null })
  useEffect(() => {
    const stop = new AbortController()
    set({ data: null, error: null })
    work(stop.signal).then((data) => { if (!stop.signal.aborted) set({ data, error: null }) }).catch((e) => { if (!stop.signal.aborted && !(e instanceof Cancelled)) set({ data: null, error: e instanceof Error ? e.message : 'Something went wrong.' }) })
    return () => stop.abort()
    // The caller lists what the work depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return s
}
const files = new Map<string, Promise<unknown>>()
export function getJson<T>(path: string): Promise<T> {
  if (!files.has(path)) files.set(path, fetch(path).then((r) => { if (!r.ok) throw new Error('A data file could not be loaded.'); return r.json() }).catch((e) => { files.delete(path); throw e }))
  return files.get(path) as Promise<T>
}
