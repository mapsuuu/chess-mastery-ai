// Builds public/data/puzzles.json from the official Lichess puzzle dataset (CC0-1.0).
// Usage: node scripts/fetch-puzzles.mjs
// Takes a spread sample, checks every line for legality, then balances by theme and rating.
import { mkdirSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'

const API = 'https://datasets-server.huggingface.co/rows?dataset=Lichess%2Fchess-puzzles&config=default&split=train'
const TOTAL = 6_157_341
const PAGES = 320
const PER_THEME_BAND = 16
const BANDS = [[0, 800], [800, 1100], [1100, 1400], [1400, 1700], [1700, 2000], [2000, 2400], [2400, 3500]]
const THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'attraction',
  'interference', 'intermezzo', 'backRankMate', 'smotheredMate', 'clearance', 'sacrifice', 'defensiveMove',
  'hangingPiece', 'trappedPiece', 'capturingDefender', 'quietMove', 'zugzwang', 'promotion', 'advancedPawn',
  'pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'kingsideAttack', 'exposedKing',
]

async function page(offset, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(`${API}&offset=${offset}&length=100`)
      if (r.ok) return (await r.json()).rows.map((x) => x.row)
      await new Promise((s) => setTimeout(s, 3000 * (i + 1)))
    } catch { await new Promise((s) => setTimeout(s, 2000)) }
  }
  return []
}

const rows = []
const offsets = Array.from({ length: PAGES }, (_, i) => Math.floor((i + 0.5) * (TOTAL / PAGES)))
async function worker() {
  while (offsets.length) rows.push(...await page(offsets.pop()))
}
await Promise.all([worker(), worker(), worker(), worker()])
console.log('sampled', rows.length)

// Keep only well-tested puzzles whose whole line is legal; mate puzzles must really end in mate.
const good = rows.filter((r) => {
  if (r.Popularity < 80 || r.NbPlays < 100 || r.RatingDeviation > 110) return false
  try {
    const c = new Chess(r.FEN)
    for (const m of r.Moves.split(' ')) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    return !r.Themes.some((t) => /^mateIn/.test(t)) || c.isCheckmate()
  } catch { return false }
})
console.log('legal and well tested', good.length)

const picked = new Map()
for (const theme of THEMES) for (const [lo, hi] of BANDS) {
  let n = 0
  for (const r of good) {
    if (n >= PER_THEME_BAND) break
    if (r.Rating < lo || r.Rating >= hi || !r.Themes.includes(theme)) continue
    picked.set(r.PuzzleId, r)
    n++
  }
}
const out = [...picked.values()]
  .sort((a, b) => a.Rating - b.Rating)
  .map((r) => ({ id: r.PuzzleId, fen: r.FEN, moves: r.Moves, rating: r.Rating, themes: r.Themes }))
mkdirSync('public/data', { recursive: true })
writeFileSync('public/data/puzzles.json', JSON.stringify(out))
const count = {}
for (const p of out) for (const t of p.themes) if (THEMES.includes(t)) count[t] = (count[t] ?? 0) + 1
console.log('kept', out.length, count)
