# Test plan

| Command | What it checks | Time |
|---|---|---|
| `npx vitest run` | 138 tests: rules, engine, coach, truth of its sentences, warnings, opponent, lessons, openings, books, training | about 2 minutes |
| `npx playwright test` | 28 tests in a real browser, then the speed test alone. The local server must run | about 1 to 2 minutes |
| `node scripts/check-content.ts` | All lessons and openings against Stockfish. With `plans`: only the thinking lessons, and a new `CONTENT_AUDIT.md` | several minutes |
| `node scripts/check-courses.ts` | The 139 opening course lines: every own move and every named mistake against Stockfish. Add opening ids to check only those | about 5 minutes |
| `node scripts/check-maps.ts` | The 22 piece maps: legal steps, and moves known from the checked courses | a second |
| `node scripts/check-attacks.ts` | The 8 famous attacks: legal, real checkmates, winning for Stockfish, enough real games | half a minute |

## Covered

| Risk | Test |
|---|---|
| Wrong rules | Known position counts, castling, en passant, promotion, all kinds of draw |
| Engine answers for an old position | 100 analyses in a row, 150 cancelled searches |
| Coach says something false | 4,288 statements in 600 positions checked by a separate reader (`test-reports/coach-truth.md`). Named pieces, exact losses, dangerous and safe moves (`test-reports/warnings.md`) |
| Levels in the wrong order | Complete games between levels (`test-reports/opponent.md`) |
| Wrong lesson | Depth 18 check, proved board facts, sentences read by a program |
| Live coach and review disagree | Browser test compares the words |
| Mistake does not lead to training | A complete game is reviewed and chooses the next lesson |
| Invented book answers | Every quotation must be printed on the page it names |
| Damaged data, scanned or broken PDF | Clear message, the rest is kept |
| Data leaves the computer | Every browser test fails on any request to another computer |
| Buttons hidden on a phone | Five screen sizes |

## Not covered
- A real phone: touch, heat, battery, memory.
- Browsers other than Chromium.
- Whether beginners understand and remember.
- The wording of advice. A program can prove that a bishop attacks a square, not that an explanation is good.
