// Grows public/data/puzzles.json from the official Lichess puzzle file (CC0-1.0), read in one slice of about 490,000 puzzles.
// Usage: node scripts/extend-puzzles.mjs   (run after fetch-puzzles.mjs; downloads about 60 MB)
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from 'hyparquet'
import { compressors } from 'hyparquet-compressors'

const EACH = 300
const WANT = { mateIn4: 320, mateIn5: 260, mateIn3: 360 }
const THEMES = ['mateIn1', 'mateIn2', 'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'attraction', 'interference', 'intermezzo', 'backRankMate', 'smotheredMate', 'clearance', 'sacrifice', 'defensiveMove', 'hangingPiece', 'trappedPiece', 'capturingDefender', 'quietMove', 'zugzwang', 'promotion', 'advancedPawn', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'kingsideAttack', 'exposedKing', ...Object.keys(WANT)]

const file = await asyncBufferFromUrl({ url: 'https://huggingface.co/api/datasets/Lichess/chess-puzzles/parquet/default/train/1.parquet' })
const metadata = await parquetMetadataAsync(file)
const rows = await parquetReadObjects({ file, metadata, compressors, rowStart: 0, rowEnd: Number(metadata.row_groups[0].num_rows), columns: ['PuzzleId', 'FEN', 'Moves', 'Rating', 'RatingDeviation', 'Popularity', 'NbPlays', 'Themes'] })
console.log('read', rows.length)

/** Only well-tested puzzles, and every line is played through. A mate puzzle must end in checkmate after exactly that many moves. */
function sound(r) {
  try {
    const c = new Chess(r.FEN); const ms = r.Moves.split(' ')
    for (const u of ms) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    for (const n of [1, 2, 3, 4, 5]) if (r.Themes.includes(`mateIn${n}`) && (!c.isCheckmate() || (n < 5 ? ms.length !== n * 2 : ms.length < 10))) return false
    return true
  } catch { return false }
}
const all = JSON.parse(readFileSync('public/data/puzzles.json', 'utf8'))
const ids = new Set(all.map((p) => p.id))
const tested = rows.filter((r) => r.Popularity >= 85 && Number(r.NbPlays) >= 200 && r.RatingDeviation <= 100 && !ids.has(r.PuzzleId))
const count = (t) => all.filter((p) => p.themes.includes(t)).length
for (const t of THEMES) {
  const pool = tested.filter((r) => r.Themes.includes(t) && !ids.has(r.PuzzleId)).sort((a, b) => a.Rating - b.Rating)
  // Take evenly over the difficulty scale, not mostly from the crowded middle.
  const bands = Map.groupBy(pool, (r) => Math.floor(r.Rating / 200)); let need = (WANT[t] ?? EACH) - count(t)
  for (let i = 0; need > 0 && [...bands.values()].some((b) => i < b.length); i++) for (const b of bands.values()) { const r = b[i]; if (r && need > 0 && !ids.has(r.PuzzleId) && sound(r)) { ids.add(r.PuzzleId); all.push({ id: r.PuzzleId, fen: r.FEN, moves: r.Moves, rating: Number(r.Rating), themes: [...r.Themes] }); need-- } }
  console.log(t, 'available', pool.length, 'now', count(t))
}
writeFileSync('public/data/puzzles.json', JSON.stringify(all))
console.log('total', all.length)
