# Design system

All values are in `src/index.css`. Pages use the names below, never their own colours.

## Colours

| Name | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #17181a | #e9eaea | Page |
| `--surface` | #1f2124 | #fafaf9 | Panels |
| `--text`, `--muted` | #ece8df, #a8a49c | #212327, #5b5e63 | Text, less important text |
| `--gold` | #dcae52 | #7d560b | The one main button, the current place |
| `--good` | #7cc096 | #1e6b3f | Right, safe, facts |
| `--bad` | #ee8371 | #ae3323 | Real mistakes only |
| `--info` | #8db3e2 | #2a5c99 | Engine, neutral arrows |
| `--light-sq`, `--dark-sq` | #ecdfc3, #a4734b | the same | Board |

Red is kept for real mistakes. A playable move is never red. Colour is never the only sign: a word stands beside it.

## Letters
Headings: Alegreya. Text: Atkinson Hyperlegible Next, made to be easy to read. Both are stored in the app.

## Board
- Green square: right answer. Red square: wrong, or a piece that blocks.
- Blue arrow: guards or attacks. Red arrow: a blocked line, or a threat. Green arrow: a better move.
- Works with mouse, finger and keyboard.

## Sizes
- Computer: board left, coach right. Below 860 px: board on top, coach below, menu at the bottom.
- Touch targets are at least 44 px high.
- During a warning on a phone, the two buttons stay above the menu, and the board stays visible.

## Writing
- Short sentences and everyday words. One idea at a time.
- Say what happened, then why, then what to do.
- Name the piece and the square: "Your knight on c6", not "the piece".
- No "always" or "never" in strategy. Show where the rule fails.
- Labels: Fact, Engine, Idea, Tip.
