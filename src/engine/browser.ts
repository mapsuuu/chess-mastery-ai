// Runs Stockfish in a background thread (Web Worker) so the screen never freezes.
import { Engine, type Transport } from './engine.ts'

function workerTransport(): Transport {
  const w = new Worker('engine/stockfish-19-lite-single.js')
  return {
    send: (c) => w.postMessage(c),
    onLine: (cb) => { w.onmessage = (e: MessageEvent) => { if (typeof e.data === 'string') for (const l of e.data.split('\n')) cb(l.trim()) } },
    close: () => w.terminate(),
  }
}

/** For the coach, warnings and reviews. */
export const coachEngine = new Engine(workerTransport)
/** Separate engine for the opponent, so its thinking never waits for the coach. */
export const opponentEngine = new Engine(workerTransport)
