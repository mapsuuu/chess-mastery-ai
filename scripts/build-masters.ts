// Builds public/data/masters.json: replays each documented game and stores the engine's view of every position.
// Usage: node scripts/build-masters.ts <folder with Tal.pgn, Fischer.pgn ...>
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { exchangeGain, other, toUci, VALUE } from '../src/core/board.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const dir = process.argv[2]
const WANT: [id: string, file: string, white: string, black: string, date: string, round?: string][] = [
  ['tal-botvinnik', 'Tal', 'Botvinnik', 'Tal', '1960', '6'], ['tal-smyslov', 'Tal', 'Tal', 'Smyslov', '1959', '8'],
  ['tal-hecht', 'Tal', 'Tal', 'Hecht', '1962'], ['tal-vasiukov', 'Tal', 'Tal', 'Vasiukov', '1964'],
  ['tal-larsen', 'Tal', 'Tal', 'Larsen', '1965', '10'], ['tal-portisch', 'Tal', 'Tal', 'Portisch', '1965', '2'],
  ['fischer-dbyrne', 'Fischer', 'Byrne, Donald', 'Fischer', '1956'], ['fischer-rbyrne', 'Fischer', 'Byrne, Robert', 'Fischer', '1963'],
  ['fischer-spassky', 'Fischer', 'Fischer', 'Spassky', '1972', '6'],
  ['kasparov-topalov', 'Kasparov', 'Kasparov', 'Topalov', '1999.01'], ['karpov-kasparov', 'Kasparov', 'Karpov', 'Kasparov', '1985', '16'],
  ['aronian-anand', 'Anand', 'Aronian', 'Anand', '2013.01'], ['carlsen-karjakin', 'Carlsen', 'Carlsen', 'Karjakin', '2016.11.30', '4'],
  ['capablanca-tartakower', 'Capablanca', 'Capablanca', 'Tartakower', '1924'], ['capablanca-marshall', 'Capablanca', 'Capablanca', 'Marshall', '1918'],
  ['morphy-opera', 'Morphy', 'Morphy', 'Isouard', '1858'],
]
interface Ply { san: string; uci: string; score: { cp?: number; mate?: number }; best: string; bestLine: string[]; gives?: number }
const jobs = WANT.map(([id, file, w, b, d, r]) => {
  const g = readFileSync(`${dir}/${file}.pgn`, 'latin1').split(/\r?\n(?=\[Event )/).find((x) => {
    const t = (k: string) => new RegExp(`\\[${k} "(.*?)"`).exec(x)?.[1] ?? ''
    return t('White').includes(w) && t('Black').includes(b) && t('Date').startsWith(d) && (!r || t('Round') === r)
  })
  if (!g) throw new Error('Game not found: ' + id)
  return { id, pgn: g }
})
const out: Record<string, unknown> = {}
async function worker() {
  const e = nodeEngine()
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const c = new Chess()
    c.loadPgn(job.pgn)
    const h = c.getHeaders()
    const plies: Ply[] = []
    for (const m of c.history({ verbose: true })) {
      const a = await e.analyse(m.before, { depth: 15 })
      const gives = Math.max(0, exchangeGain(m.after, m.to, other(m.color)) - (m.captured ? VALUE[m.captured] : 0))
      plies.push({ san: m.san, uci: toUci(m), score: a.lines[0].score, best: a.lines[0].san[0], bestLine: a.lines[0].san.slice(0, 7), ...(gives >= 2 ? { gives } : {}) })
    }
    const last = await e.analyse(c.fen(), { depth: 15 })
    out[job.id] = { white: h.White, black: h.Black, event: h.Event, date: h.Date.replaceAll('.??', ''), result: h.Result, eco: h.ECO, plies, final: last.lines[0]?.score ?? null }
    console.log(job.id, plies.length)
  }
  e.dispose()
}
await Promise.all([worker(), worker(), worker(), worker()])
writeFileSync('public/data/masters.json', JSON.stringify(Object.fromEntries(WANT.map(([id]) => [id, out[id]]))))
