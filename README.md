# Chess Mastery AI

A personal chess academy for phone and computer. Developed by BADEPALLY AJAY.

**Play it here: https://mapsuuu.github.io/chess-mastery-ai/**

## Start it on your own computer
1. Double-click **Start Chess Mastery.cmd**.
2. Your browser opens http://localhost:4310.
3. Keep the black window open while you play. Close it to stop.

You need [Node.js](https://nodejs.org) 22 or newer. The first start may need the internet once. After that the app works offline.

## What is inside
- **Play** against Casual, Challenging or Hard, with a coach that explains every move and warns you before a serious mistake.
- **AI partner**: press "AI move" and the AI plays with you, shows arrows, explains why and names the book line. The coach can speak.
- **My plan**: which openings to play, a map of where your pieces go, famous attacks, and one next lesson at a time.
- **Ajay's White and Ajay's Black**: two own openings. White: the Ajay Gambit (e4, then d4). Black: the Ajay Black Gambit (one centre pawn, then a strike with the other). Learn them move by move while you also move the other side, play against them, or play them yourself with the coach. Ajay Traps teaches strong traps for the opening, middlegame and endgame. The app always shows the stage of the game, the aim, and a picture of the position you want. There are also puzzles from its games and a PDF guide.
- **Hero path**: choose Fischer or Tal and build that way of playing in 8 small levels.
- **Phases and Assess**: the board tells you when a phase is completed, and one button tells you what is going on and what to do.
- **Opening courses**: 139 lines in three phases, with an opponent who changes moves.
- **Academy**: openings, middlegame, endgame, "Think it through" lessons on real master games, your own style, your own openings.
- **Puzzles**: thousands of checked positions, with checkmates in 1 to 5 moves.
- **Masters**: games by Tal, Fischer and others, with engine marks.
- **Training**: six short parts each day, chosen from your own results.
- **Books**: add your own PDF books and ask them questions. Answers are quotations with page numbers.
- **Progress**: what you do well and what to practise. It is not an official rating.

## Your data
Everything stays in this browser on this device. Save a backup now and then: Settings, Backup.

## Optional: an AI model for the wording
The coach works without one. To add your own key, copy `.env.example` to `.env.local` and fill in one service. The key stays on the local server and never reaches the browser. Chess facts always come from Stockfish, not from the AI model.

## For developers
| Command | What it does |
|---|---|
| `npm run dev` | Development version |
| `npm run build` | Builds the app into `dist` |
| `npx vitest run` | Rules, engine, coach, training and book tests |
| `npx playwright test` | Tests in a real browser |
| `node scripts/check-content.ts` | Checks all lessons and openings with Stockfish |

Licence: GPL-3.0, see [LICENSES.md](LICENSES.md). More in `docs/`.
