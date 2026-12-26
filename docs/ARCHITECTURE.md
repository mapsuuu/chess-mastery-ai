# Architecture

One rule shapes everything: **Stockfish calculates, the coach explains.** No language model ever decides a chess fact.

```
 React pages (src/pages)  +  shared parts (src/ui)
        |
 Coach (src/coach)   Opponent (src/opponent)   Training (src/training)
        |                    |                       |
 Chess facts (src/core)  <---+--->  Engine adapter (src/engine) -> Stockfish 19 in a Web Worker
        |
 Storage (src/store) -> IndexedDB, the browser's built-in database
        |
 Optional: local server (server/index.mjs) -> Ollama, Claude, OpenAI or Gemini, for wording only
```

## The three intelligence systems

1. **Opponent** picks a move from engine candidates, using a level (how strong) and a style (what it likes).
2. **Coach** collects facts from the board and the engine, then puts them into plain words.
3. **Training** records mistakes by type, finds repeated ones, and schedules practice.

They share data only through the types in `src/core/types.ts`.

## Coach claim labels

| Label | Meaning |
|---|---|
| Fact | Read directly from the board |
| Engine | Calculated by Stockfish; the line can be replayed |
| Idea | A strategic interpretation; good players may differ |
| Tip | General learning advice |

## Data stored on this computer

| Store | Contents |
|---|---|
| `kv` | Settings, profile, skill results, review schedule, game in progress |
| `games` | Finished games with PGN and review |
| `books`, `chunks` | Book details, and page text for search |

## Terms

- **Web Worker**: a background thread, so heavy calculation does not freeze the screen.
- **WASM**: a compact format that lets programs such as Stockfish run in a browser at high speed.
- **UCI**: the text language chess engines use, for example `go depth 12`.
- **RAG**: find the relevant book pages first, then answer only from them.
