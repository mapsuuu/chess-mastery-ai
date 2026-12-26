# Licences and sources

Chess Mastery AI is released under the GNU General Public License, version 3 (see `LICENSE`). Stockfish is part of the app, so this is the simplest correct choice.

## Inside the app
| Part | Version | Licence |
|---|---|---|
| Stockfish (WebAssembly build, npm `stockfish`) | 19.0.2 | GPL-3.0. Source: github.com/nmrugg/stockfish.js and github.com/official-stockfish/Stockfish |
| Piece images (`public/pieces`) | | GPL-2.0 or later, from the Lichess source code |
| chess.js | 1.4.0 | BSD-2-Clause |
| React, React DOM | 19.3.1 | MIT |
| pdf.js (`pdfjs-dist`) | 6.5.438 | Apache-2.0 |
| Lucide icons | 1.96.0 | ISC |
| Alegreya, Atkinson Hyperlegible Next (fonts) | 6.0.0 | SIL Open Font License 1.1 |
| Anthropic SDK (only in the optional local server) | 1.25.0 | Apache-2.0 |

## Data
| Data | Source | Licence |
|---|---|---|
| 6,211 puzzles | Lichess puzzle database | CC0 1.0 |
| Opening names | github.com/lichess-org/chess-openings | CC0 1.0 |
| 16 master games (moves only) | pgnmentor.com player collections | No licence is stated there. Moves of played games are facts. All notes were written for this app. |
| Lessons, opening texts, word list | Written for this app | GPL-3.0 |

Engine numbers for master games and openings were calculated on this computer with Stockfish 19.

## Tools for building and testing
Vite, Vitest, oxlint, hyparquet, hyparquet-compressors (MIT), TypeScript and Playwright (Apache-2.0). They are not part of the finished app.
