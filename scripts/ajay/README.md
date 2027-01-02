# How the Ajay Gambit was trained

1. `train.ts`: White plays short games (24 half-moves) against seven strengths, from a beginner imitation (about 200) to Stockfish's 3000 setting. At each position White may only choose moves that the engine calls sound. Each game's result is compared with the usual result at that strength, and moves with better results are tried more often. Games with a sound offer count a little more. The first moves of the gambit are fixed by hand (`ANCHORS` in `fish.ts`) so they are easy to remember.
2. `book.ts`: keeps the most likely positions and checks every move again with a longer search.
3. `games.ts`: full games from the first move to the end, against every strength and against Stockfish at full strength with the same thinking time.
4. `puzzles.ts`: positions from those games where every White move is the only good one.
5. `pack.ts` writes `public/data/ajay.json`; `pdf.ts` draws `public/ajay-guide.pdf` from it.

Limits: strengths are engine settings with little thinking time, not ratings of real people. Under 1500 the opponent is our own imitation. Most moves deep in the book were played in only a few training games or none; there the engine chose them.
