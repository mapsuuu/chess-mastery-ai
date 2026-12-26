# Product Requirements Document — Chess Mastery AI

**Goal.** Teach a beginner to *think* like a strong player. Simple English, correct chess.
**User.** One person, on their own Windows PC. Weakest area: positional understanding and noticing strategic ideas.
**Promise.** After every important move the learner can answer: what is happening, what does my opponent want, what are my options, and why is one better?

## What similar products do well (research)

| Product | Strength to learn from | Gap we fill |
|---|---|---|
| Lichess | Free, fast, large open puzzle set | Shows engine lines, but rarely explains *why* |
| Chess.com | Game review with move labels | The best parts are paid; warnings come after the mistake |
| Chessable | Spaced repetition | Mostly memorising, little live coaching |

These are summaries from comparison articles, not hands-on audits of each product.

## Modules and acceptance criteria

| ID | Module | Accepted when |
|---|---|---|
| M1 | Board and rules | Standard perft counts match; castling, en passant, promotion and draws work; PGN/FEN round-trip |
| M2 | Engine | 100 analyses in a row without a crash; every line is legal; stale searches are cancelled |
| M3 | Opponent | Three levels and five styles, set independently; measured strength order Hard > Challenging > Casual |
| M4 | Coach | Every claim comes from the board or an engine line; claims are labelled by type; no illegal lines |
| M5 | Move warnings | At least 30 dangerous and 20 safe moves tested; the real reply is shown on the board |
| M6 | Opening academy | At least 20 openings, each answering the seven teaching questions, with practice |
| M7 | Tactics and positional academy | Every listed concept has a definition, a real position, arrows, an exercise and common mistakes |
| M8 | Endgame academy | Every listed topic; results are engine-checked |
| M9 | Master games | Source recorded, notation replayable, sacrifices engine-checked, guess-the-move |
| M10 | Puzzle Lab | Every puzzle legal and validated; difficulty follows results |
| M11 | Books | Multiple PDFs, search, page references, never invents an answer |
| M12 | Training and profile | Daily plan from real weaknesses, spaced repetition, no invented rating |

## Non-functional requirements

- Works offline after installation. No account. No paid service needed.
- API keys live only in a local server file, never in the browser.
- The interface never freezes while the engine thinks.
- Keyboard use, visible focus, dark and light themes.

## Out of scope for version 1

Online play, cloud sync, voice, 3D pieces, leaderboards, and automatic reading of printed board diagrams in PDFs.
