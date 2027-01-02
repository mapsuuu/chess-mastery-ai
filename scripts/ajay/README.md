# How the Ajay openings were trained

The steps below are written for the White opening. Put `SIDE=b` in front of any script to train Ajay's Black instead. `ideas.ts` compared 15 gambit ideas for Black with a deep search and with practice games; the chosen idea is one centre pawn first, then a strike with the other (e5 and later d5 against e4, d5 and later e5 against d4).

1. `train.ts`: White plays short games (24 half-moves) against seven strengths, from a beginner imitation (about 200) to Stockfish's 3000 setting. At each position White may only choose moves that the engine calls sound. Each game's result is compared with the usual result at that strength, and moves with better results are tried more often. Games with a sound offer count a little more. The first moves of the gambit are fixed by hand (`ANCHORS` in `fish.ts`) so they are easy to remember.
2. `book.ts`: keeps the most likely positions and checks every move again with a longer search.
3. `harden.ts`: checks every White move with a deep search, replaces the weak ones, and adds every legal Black answer on move 2 and the strongest answers after that.
   `lines.ts` then deepens the book along lines people really play, and `slips.ts` lets test opponents move from the most common positions, so their usual mistakes are in the book too.
4. `games.ts`: full games from the first move to the end, against every strength and against Stockfish at full strength with the same thinking time.
5. `puzzles.ts`: positions from those games where every White move is the only good one.
6. `traps.ts`: goes through positions from the games and the book. A trap stays only when White is fine after Black's best move, Black has very few good moves, and at least 14 of 40 test opponents (600 to 2000, ten each) play a losing move. `select.ts` chooses the strongest; other finds become puzzles.
7. `pack.ts` writes `public/data/ajay.json`; `pdf.ts` draws `public/ajay-guide.pdf` from it.

Limits: the traps were chosen because many test opponents went wrong in that position, so a new group would probably go wrong a little less often. Strengths are engine settings with little thinking time, not ratings of real people. Under 1500 the opponent is our own imitation. Most moves deep in the book were played in only a few training games or none; there the engine chose them.
