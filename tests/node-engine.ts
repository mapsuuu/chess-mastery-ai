// Runs the same Stockfish files inside Node, for tests and content checks.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { Engine, type Transport } from '../src/engine/engine.ts'

const require = createRequire(import.meta.url)

export function nodeTransport(): Transport {
  const path = require('stockfish').findEngine('lite-single') as string
  const p = spawn(process.execPath, [path], { stdio: 'pipe' })
  let cb: (l: string) => void = () => {}
  let rest = ''
  p.stdout.on('data', (d: Buffer) => {
    const parts = (rest + d.toString()).split('\n')
    rest = parts.pop()!
    for (const l of parts) cb(l.trim())
  })
  return { send: (c) => p.stdin.write(c + '\n'), onLine: (f) => { cb = f }, close: () => p.kill() }
}
export const nodeEngine = () => new Engine(nodeTransport)
