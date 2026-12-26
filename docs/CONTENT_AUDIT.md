# Content audit of the "Think it through" lessons

Made by `node scripts/check-content.ts plans`. No problems found.

Every lesson: legal positions, every move of every line replayed, named pieces stand on the named squares, best move loses at most 1.5 of 100 winning chances at depth 18, wrong options at least 2, the move that follows the rule in the wrong place at least 12, no unexplained loss of material in a sample line.

Each sentence is tested only on the boards of its own step.

- PROVED: who guards, attacks or protects what was read from the sentence and is true on the board.
- PIECES CHECKED: the named pieces stand on the named squares. The rest of the sentence is not checked by the program.
- not checked by the program: advice, a question, or a sentence the program cannot read. Moves in it are shown on the board and replayed, but the wording itself is not proved.

| Lesson | Hand-written board facts proved | Sentences PROVED | PIECES CHECKED | Not checked by the program |
|---|---|---|---|---|
| worst-piece | 10 | 2 | 7 | 17 |
| outpost | 10 | 4 | 4 | 18 |
| open-file | 7 | 3 | 4 | 20 |
| centre | 12 | 3 | 6 | 18 |
| free-bishop | 9 | 5 | 6 | 17 |
| weak-pawn | 10 | 2 | 6 | 19 |
| other-side | 7 | 4 | 2 | 21 |
| trade-best | 7 | 3 | 5 | 19 |
| pawn-break | 8 | 3 | 3 | 22 |
| king-attack | 8 | 4 | 4 | 19 |
| rook-second-row | 5 | 5 | 4 | 14 |
| active-king | 4 | 4 | 4 | 15 |
| passed-pawns | 9 | 5 | 4 | 18 |
| stop-plan | 8 | 7 | 4 | 16 |
| trade-ahead | 8 | 3 | 3 | 19 |
| two-bishops | 9 | 4 | 7 | 16 |

## Help your worst piece (worst-piece)

```
   +------------------------+
 8 | .  .  r  q  .  r  k  . |
 7 | p  b  .  .  b  p  p  . |
 6 | .  .  .  p  .  n  .  p |
 5 | n  p  p  P  p  .  .  . |
 4 | .  .  .  .  P  .  .  . |
 3 | .  B  P  .  .  N  .  P |
 2 | P  P  .  .  .  P  P  . |
 1 | R  .  B  Q  R  N  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2rq1rk1/pb2bpp1/3p1n1p/nppPp3/4P3/1BP2N1P/PP3PP1/R1BQRNK1 w - - 1 14`

**Look and why**
- not checked by the program: One white bishop stares at its own pawn, and a knight can trade itself for it at any moment.
- not checked by the program: Tap it.
- PROVED: The bishop on b3 looks at the white pawn on d5, so it has nothing to do.
- PIECES CHECKED: The knight on a5 also attacks it.
- not checked by the program: Why is this bishop White's problem piece?
- not checked by the program: A bishop needs open lines.
- PIECES CHECKED: Here White's own pawn on d5 closes the line, and that pawn will stay there for a long time.

**Option Bc2 (best)** Bc2 Rb8 a4 a6 Ng3
- PIECES CHECKED: The bishop escapes the knight and now protects the pawn on e4.
- not checked by the program: It has a new job.

**Option Ng3** Ng3 Nxb3 axb3 a6
- not checked by the program: A natural developing move, but Black takes the bishop.
- not checked by the program: White loses one of two bishops and gets doubled pawns on the b-file.

**Option a4** a4 b4 Bc2 bxc3 bxc3 Ba6
- not checked by the program: This attacks b5, but Black simply pushes past.
- not checked by the program: The queenside opens, and Black's bishop finds a good square on a6.

**Their answer** Bc2 Rb8 a4 a6 Ng3 / Ng3 Nxb3 axb3 a6 / a4 b4 Bc2 bxc3 bxc3 Ba6
- not checked by the program: Black has nothing to take any more.
- PIECES CHECKED: The knight on a5 attacked a bishop, and now it attacks nothing.
- not checked by the program: White continues with a4 and Ng3.

```
   +------------------------+
 8 | .  .  .  r  .  .  k  . |
 7 | .  .  .  .  .  r  .  p |
 6 | p  .  p  .  Q  .  p  . |
 5 | .  .  p  .  B  .  .  P |
 4 | .  .  N  p  P  .  .  . |
 3 | .  P  .  R  .  .  .  . |
 2 | P  .  .  .  q  b  .  P |
 1 | .  .  .  R  .  .  .  K |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `3r2k1/5r1p/p1p1Q1p1/2p1B2P/2NpP3/1P1R4/P3qb1P/3R3K w - - 2 28`

**When it fails** R3d2 Qxe4# / Nd6 Rxd6 Bxd6
- PIECES CHECKED: The rook on d3 looks shut in, so R3d2 looks natural.
- not checked by the program: But this rook has a secret job.
- not checked by the program: Tap the square where it can block a check from e4.
- PROVED: If the queen takes on e4 with check, the rook can go to f3 and stand in the way.
- not checked by the program: After R3d2 nobody can do that, and Qxe4 is checkmate.

```
   +------------------------+
 8 | r  .  b  .  k  b  .  r |
 7 | .  .  q  p  .  p  p  . |
 6 | p  .  .  .  p  .  .  . |
 5 | .  .  .  .  .  .  P  . |
 4 | .  p  .  Q  n  N  .  . |
 3 | .  .  .  .  B  .  .  . |
 2 | P  P  P  .  .  P  .  . |
 1 | .  .  K  R  .  B  R  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r1b1kb1r/2qp1pp1/p3p3/6P1/1p1QnN2/4B3/PPP2P2/2KR1BR1 b kq - 2 17`

**Your turn** Bb7
- not checked by the program: Black to move.
- PIECES CHECKED: The knight on e4 is attacked, and one bishop is still asleep.
- not checked by the program: Solve both problems with one move.
- PIECES CHECKED: The bishop wakes up and protects the knight on e4 at the same time.
- not checked by the program: One move, two jobs.

Board facts proved (2: your turn, 3: when it fails): worst b3; d5 blocks b3; a5 guards b3; Bc2: c2 guards e4; 2: worst c8; 2: d4 guards e4; 2: Bb7: b7 guards e4; 3: worst d3; 3: d3 guards f3; 3: e2 guards e4

## A home for your knight (outpost)

```
   +------------------------+
 8 | r  .  .  q  .  r  k  . |
 7 | p  p  p  n  .  p  b  p |
 6 | .  .  n  p  .  .  p  . |
 5 | .  .  .  P  p  .  .  . |
 4 | .  .  P  .  P  .  .  . |
 3 | .  .  N  .  B  B  .  P |
 2 | P  P  .  .  .  P  P  . |
 1 | R  .  .  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2q1rk1/pppn1pbp/2np2p1/3Pp3/2P1P3/2N1BB1P/PP3PP1/R2Q1RK1 b - - 0 11`

**Look and why**
- PROVED: Your knight on c6 is attacked by a pawn.
- not checked by the program: Tap the square in White's half where no white pawn can ever chase it.
- not checked by the program: It is d4.
- PIECES CHECKED: The black pawn on e5 guards it.
- not checked by the program: White's pawns on c4 and e4 have already gone past, and pawns cannot go back.
- not checked by the program: What makes d4 so safe for a knight?
- not checked by the program: White pawns attack d4 only from c3 or e3.
- not checked by the program: Those pawns have moved on, so the square is yours for good.

**Option Nd4 (best)** Nd4 Be2 a6 Qd2 f5
- not checked by the program: The knight lands in the middle of the board.
- PIECES CHECKED: From d4 it looks at eight squares, and it attacks the bishop on f3.

**Option Ne7** Ne7 b4 b6 Rc1 f5 c5
- not checked by the program: Safe, but the knight goes backwards.
- not checked by the program: White uses the time to push the pawns on the other side.

**Option Nb4** Nb4 a3 Na6 b4
- not checked by the program: The knight goes forward, but to a square that a pawn can attack.
- not checked by the program: After a3 it must go to the edge, and White has won two pawn moves for free.

**Their answer** Nd4 Be2 a6 Qd2 f5 / Ne7 b4 b6 Rc1 f5 c5 / Nb4 a3 Na6 b4
- PROVED: White can take the knight with the bishop, but then a black pawn lands on d4 and White's good bishop is gone.
- not checked by the program: In the main line White steps back, and Black starts play with the f-pawn.

```
   +------------------------+
 8 | .  .  .  .  r  .  .  r |
 7 | p  .  p  b  .  p  N  k |
 6 | .  .  p  p  .  .  .  p |
 5 | .  q  n  .  .  .  .  N |
 4 | .  .  .  .  P  P  P  . |
 3 | .  P  .  .  Q  .  .  . |
 2 | .  .  .  .  R  .  .  P |
 1 | .  .  R  .  .  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4r2r/p1pb1pNk/2pp3p/1qn4N/4PPP1/1P2Q3/4R2P/2R3K1 w - - 1 29`

**When it fails** Nf5 Nxe4 Nd4 Qa6 / Nxe8 Bxe8 Qc3
- PIECES CHECKED: The knight on g7 could go to the lovely square f5.
- not checked by the program: But it can win something first.
- not checked by the program: Tap the piece it can take.
- PROVED: The knight takes the rook on e8.
- not checked by the program: A good square for a knight is nice, but a whole rook is better.

```
   +------------------------+
 8 | r  .  .  q  r  n  k  . |
 7 | .  b  .  .  .  p  p  . |
 6 | p  .  p  .  .  b  .  p |
 5 | .  p  .  p  .  .  .  . |
 4 | N  .  .  P  .  .  .  . |
 3 | .  Q  .  .  P  N  .  . |
 2 | P  P  .  .  .  P  P  P |
 1 | .  B  .  R  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2qrnk1/1b3pp1/p1p2b1p/1p1p4/N2P4/1Q2PN2/PP3PPP/1B1RR1K1 w - - 0 17`

**Your turn** Nc5
- not checked by the program: White to move.
- PIECES CHECKED: The knight on a4 is attacked.
- not checked by the program: Find the square where no pawn can chase it.
- PROVED: c5 is guarded by the pawn on d4.
- not checked by the program: Black's pawns on b5 and d5 have already gone past, so no pawn can attack the knight there.

Board facts proved (2: your turn, 3: when it fails): d5 guards c6; e5 guards d4; never w d4; Nd4: d4 guards f3; 2: b5 guards a4; 2: d4 guards c5; 2: never b c5; 3: g7 guards e8; 3: g7 guards f5; 3: never b f5

## Rooks need open files (open-file)

```
   +------------------------+
 8 | .  .  .  r  .  r  k  . |
 7 | p  p  .  .  .  p  p  p |
 6 | .  b  .  .  .  q  n  . |
 5 | .  .  .  .  .  .  .  . |
 4 | .  .  .  p  R  .  .  . |
 3 | .  N  .  Q  .  .  .  P |
 2 | P  P  P  B  .  P  P  . |
 1 | R  .  .  .  .  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `3r1rk1/pp3ppp/1b3qn1/8/3pR3/1N1Q3P/PPPB1PP1/R5K1 w - - 4 18`

**Look and why**
- not checked by the program: One file has no pawns at all.
- not checked by the program: Tap any square on it.
- not checked by the program: It is the e-file.
- not checked by the program: White already has one rook on it, and the other rook still sleeps on a1.
- not checked by the program: What will Black do if White waits?
- not checked by the program: Black also has rooks.
- PROVED: If White gives time, a black rook comes to e8 and White's control is gone.

**Option Rae1 (best)** Rae1 Qd6 g3 f5 Re6 Qd7
- not checked by the program: Now two rooks stand behind each other.
- not checked by the program: If Black offers a trade on e8, White takes and still has a rook on the file.

**Option Rd1** Rd1 Rfe8 Rxe8+ Rxe8
- not checked by the program: The rook leaves for a file that is full of pieces.
- not checked by the program: After the trade Black's rook has the open file.

**Option h4** h4 Rfe8 Bg5 Qc6 Rxe8+ Rxe8
- PIECES CHECKED: It looks active, but it lets Black put a rook on e8.
- not checked by the program: After the trade the only rook on the open file is black.

**Their answer** Rae1 Qd6 g3 f5 Re6 Qd7 / Rd1 Rfe8 Rxe8+ Rxe8 / h4 Rfe8 Bg5 Qc6 Rxe8+ Rxe8
- not checked by the program: Black does not dare to trade on the e-file.
- PROVED: White's rook can now jump to e6, deep in Black's half.

```
   +------------------------+
 8 | r  n  b  q  .  r  k  . |
 7 | p  p  .  .  .  p  p  p |
 6 | .  .  p  b  .  .  .  . |
 5 | .  .  .  p  .  .  .  . |
 4 | .  .  P  P  .  .  .  . |
 3 | .  .  n  B  .  N  .  . |
 2 | P  P  .  .  .  P  P  P |
 1 | R  .  B  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `rnbq1rk1/pp3ppp/2pb4/3p4/2PP4/2nB1N2/PP3PPP/R1BQ1RK1 w - - 0 10`

**When it fails** Re1 Nxd1 Rxd1 / bxc3 dxc4 Bxc4
- not checked by the program: The e-file is open, so Re1 looks natural.
- not checked by the program: But Black attacks something big.
- not checked by the program: Tap the black piece that attacks your queen.
- PROVED: The knight on c3 attacks the queen on d1.
- not checked by the program: After Re1 it simply takes her.
- not checked by the program: White must take the knight first.

```
   +------------------------+
 8 | .  .  r  .  k  b  .  r |
 7 | p  .  .  q  .  p  p  p |
 6 | .  p  n  .  .  n  .  . |
 5 | .  N  .  p  .  .  .  . |
 4 | Q  .  .  .  .  B  .  . |
 3 | .  .  .  .  .  .  P  . |
 2 | P  P  .  .  P  P  K  P |
 1 | R  N  .  .  .  R  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2r1kb1r/p2q1ppp/1pn2n2/1N1p4/Q4B2/6P1/PP2PPKP/RN3R2 w k - 2 13`

**Your turn** Rc1
- not checked by the program: White to move.
- not checked by the program: Black's rook stands on the open c-file.
- PIECES CHECKED: Fight for it, and press on the knight on c6.
- PIECES CHECKED: The rook fights for the open file and attacks the knight on c6.
- PIECES CHECKED: When your own knight on b5 moves, the queen attacks it too.
- not checked by the program: A move that does two jobs is often the best one.

Board facts proved (2: your turn, 3: when it fails): open e; e4 guards e8; 2: open c; 2: Rc1: c1 guards c6; 3: open e; 3: c3 guards d1; 3: b2 guards c3

## Take the centre with pawns (centre)

```
   +------------------------+
 8 | r  .  b  q  .  r  k  . |
 7 | .  .  .  .  b  p  p  p |
 6 | p  .  .  p  .  n  .  . |
 5 | n  p  p  .  p  .  .  . |
 4 | .  .  .  .  P  .  .  . |
 3 | .  .  P  .  .  N  .  P |
 2 | P  P  B  P  .  P  P  . |
 1 | R  N  B  Q  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r1bq1rk1/4bppp/p2p1n2/npp1p3/4P3/2P2N1P/PPBP1PP1/RNBQR1K1 w - - 0 11`

**Look and why**
- PIECES CHECKED: White prepared a push in the centre with the pawn on c3.
- not checked by the program: Tap the pawn that wants to go there.
- PROVED: The pawn on d2 can jump to d4.
- PIECES CHECKED: There the pawn on c3 and the knight on f3 already support it.
- not checked by the program: Why did White play c3 before this push?
- not checked by the program: After a trade on d4 the c-pawn takes back.
- not checked by the program: White then still has two pawns side by side in the centre.

**Option d4 (best)** d4 cxd4 cxd4 Qc7 Nc3
- PIECES CHECKED: White takes the centre and opens the way for the bishop on c1.
- not checked by the program: Two moves later the knight comes out as well.

**Option d3** d3 Bb7 d4 exd4 cxd4 d5
- not checked by the program: Playable, but too modest.
- PIECES CHECKED: White often needs a second move to reach d4 later, and the bishop on c2 is shut in for now.

**Option a3** a3 c4 a4 Be6
- not checked by the program: This loses time.
- not checked by the program: Black pushes to c4 first, and White's big push in the centre becomes much harder.

**Their answer** d4 cxd4 cxd4 Qc7 Nc3 / d3 Bb7 d4 exd4 cxd4 d5 / a3 c4 a4 Be6
- not checked by the program: Black trades on d4 or protects e5.
- not checked by the program: In both cases White has more space, so the knights and bishops find good squares easily.

```
   +------------------------+
 8 | .  .  r  .  k  .  .  r |
 7 | p  p  .  b  b  p  p  p |
 6 | .  q  n  .  p  n  .  . |
 5 | .  .  .  p  .  .  .  . |
 4 | .  .  .  P  .  B  .  . |
 3 | .  .  N  .  P  N  .  . |
 2 | P  P  Q  .  B  P  P  P |
 1 | .  .  R  .  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2r1k2r/pp1bbppp/1qn1pn2/3p4/3P1B2/2N1PN2/PPQ1BPPP/2R2RK1 b k - 3 11`

**When it fails** e5 dxe5 Nb4 Qb3 / O-O Qb1 Nh5
- not checked by the program: You play Black.
- not checked by the program: The push e5 looks brave.
- not checked by the program: Count first.
- not checked by the program: Tap a white piece or pawn that guards e5.
- PROVED: Three white units guard e5: the pawn on d4, the knight on f3 and the bishop on f4.
- PIECES CHECKED: Black has only the knight on c6.
- not checked by the program: The pawn would simply be lost, and Black's king is still in the middle.

```
   +------------------------+
 8 | .  .  .  .  r  .  k  . |
 7 | p  .  p  q  .  .  p  p |
 6 | .  p  .  p  p  r  .  . |
 5 | n  .  .  .  .  p  .  . |
 4 | P  .  P  P  .  P  .  . |
 3 | .  .  P  B  P  Q  .  . |
 2 | .  .  .  .  .  .  P  P |
 1 | R  .  .  .  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4r1k1/p1pq2pp/1p1ppr2/n4p2/P1PP1P2/2PBPQ2/6PP/R3R1K1 w - - 2 19`

**Your turn** e4
- not checked by the program: White to move.
- PIECES CHECKED: The rook on e1 stands behind a pawn.
- not checked by the program: Which push takes the centre and opens its file?
- PROVED: The pawn goes to e4 with help from the rook, the bishop and the queen.
- not checked by the program: If Black takes, White's pieces come to life on the e-file.

Board facts proved (2: your turn, 3: when it fails): c3 guards d4; f3 guards d4; d2 blocks c1; d4: c1 guards g5; 2: e3 blocks e1; 2: d3 guards e4; 2: f3 guards e4; 2: e4: e1 guards e4; 3: d4 guards e5; 3: f3 guards e5; 3: f4 guards e5; 3: c6 guards e5

## Open the door for your bishop (free-bishop)

```
   +------------------------+
 8 | r  .  .  q  r  .  k  . |
 7 | .  b  p  .  .  p  b  p |
 6 | p  n  .  p  .  n  p  . |
 5 | .  p  .  P  p  .  .  . |
 4 | .  .  .  .  P  .  .  . |
 3 | .  P  P  .  .  N  N  P |
 2 | P  .  B  .  Q  P  P  . |
 1 | R  .  B  .  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2qr1k1/1bp2pbp/pn1p1np1/1p1Pp3/4P3/1PP2NNP/P1B1QPP1/R1B1R1K1 b - - 2 17`

**Look and why**
- not checked by the program: You play Black.
- not checked by the program: One of your bishops looks at a wall.
- not checked by the program: Tap it.
- PROVED: The bishop on b7 looks at the white pawn on d5.
- not checked by the program: That pawn is protected, so the bishop sees nothing behind it.
- not checked by the program: How can Black remove the wall on d5?
- not checked by the program: A pawn attack is the cheap way.
- not checked by the program: Black gives a pawn and gets a pawn, and the long diagonal opens.

**Option c6 (best)** c6 dxc6 Bxc6 a4 d5
- not checked by the program: White takes and the bishop takes back.
- not checked by the program: Now it looks at e4, and Black is ready to push d5 next.

**Option Rc8** Rc8 c4 c6 Bg5
- not checked by the program: The idea is right, but it comes one move late.
- not checked by the program: White first supports the wall with c4, and it stays strong.

**Option Qd7** Qd7 c4 bxc4 bxc4 a5
- not checked by the program: The queen comes out, but nothing changes for the bishop.
- PIECES CHECKED: White supports the pawn on d5 with c4 and keeps the space.

**Their answer** c6 dxc6 Bxc6 a4 d5 / Rc8 c4 c6 Bg5 / Qd7 c4 bxc4 bxc4 a5
- not checked by the program: If White does not take on c6, Black can trade on d5.
- PIECES CHECKED: The c-file then opens for the rooks, and the pawn on d5 has lost one of its helpers.

```
   +------------------------+
 8 | .  .  .  r  k  b  .  r |
 7 | .  p  q  .  .  p  p  p |
 6 | .  .  p  .  p  .  b  . |
 5 | p  .  .  .  n  .  .  . |
 4 | .  P  .  .  .  B  .  . |
 3 | P  .  P  .  Q  .  N  . |
 2 | .  .  .  .  B  P  P  P |
 1 | R  .  .  .  K  .  .  R |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `3rkb1r/1pq2ppp/2p1p1b1/p3n3/1P3B2/P1P1Q1N1/4BPPP/R3K2R b KQk - 1 17`

**When it fails** c5 Bb5+ Ke7 Bxe5 / Bd6 Bg5 f6 Bf4
- not checked by the program: You play Black.
- PIECES CHECKED: The push c5 attacks the pawn that stops your bishop on f8.
- PIECES CHECKED: But the pawn on c6 has a job.
- not checked by the program: Tap the square where White's bishop could give check if it leaves.
- PROVED: The pawn on c6 guards b5.
- PROVED: When it goes to c5, White's bishop comes to b5 with check, and Black loses the knight on e5.

```
   +------------------------+
 8 | r  .  .  q  k  .  .  r |
 7 | p  b  .  n  .  p  p  p |
 6 | .  .  p  .  p  b  .  . |
 5 | .  .  .  .  .  .  .  . |
 4 | .  .  .  P  .  .  .  . |
 3 | .  .  P  .  .  N  .  . |
 2 | P  .  .  .  B  P  P  P |
 1 | R  .  B  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2qk2r/pb1n1ppp/2p1pb2/8/3P4/2P2N2/P3BPPP/R1BQ1RK1 b kq - 0 13`

**Your turn** c5
- not checked by the program: Black to move.
- PIECES CHECKED: The bishop on b7 is shut in by its own pawn.
- not checked by the program: Open its line and hit the centre at once.
- PROVED: The pawn steps from c6 to c5.
- PROVED: There it attacks White's pawn on d4.
- PIECES CHECKED: And because it has left c6, the bishop on b7 sees the long diagonal again.

Board facts proved (2: your turn, 3: when it fails): worst b7; d5 blocks b7; c6: c6 guards d5; 2: c6 blocks b7; 2: c5: c5 guards d4; 2: c5: b7 guards f3; 3: c6 guards b5; 3: e2 guards b5; 3: f4 guards e5

## Aim at a weak pawn (weak-pawn)

```
   +------------------------+
 8 | r  .  .  .  .  .  .  k |
 7 | .  .  .  .  .  .  p  p |
 6 | p  .  b  q  .  .  .  . |
 5 | .  .  .  .  .  .  .  . |
 4 | .  .  .  .  p  .  .  . |
 3 | .  .  .  .  Q  B  .  . |
 2 | P  P  P  .  .  .  P  P |
 1 | R  .  .  .  .  .  .  K |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r6k/6pp/p1bq4/8/4p3/4QB2/PPP3PP/R6K w - - 0 27`

**Look and why**
- PROVED: Your bishop on f3 is attacked by a pawn.
- not checked by the program: First look for targets: tap a black pawn that no other pawn can protect.
- PROVED: Both a6 and e4 are isolated: there is no black pawn on the files next to them.
- not checked by the program: Only pieces can protect them.
- not checked by the program: The bishop must move anyway.
- not checked by the program: What makes a retreat better than others?
- not checked by the program: You must spend the move in any case.
- not checked by the program: If the bishop also attacks a weak pawn, you get something extra for it.

**Option Be2 (best)** Be2 Rd8 Kg1 Qb4 b3 h6 Bxa6
- PIECES CHECKED: The bishop is safe and attacks the weak pawn on a6.
- not checked by the program: In this line White wins it a few moves later.

**Option Bg4** Bg4 Qe5 c3 Bb5
- not checked by the program: Safe, but it attacks nothing.
- PIECES CHECKED: Black's queen comes to the middle and hits the pawn on b2.

**Option Bh5** Bh5 Qe5 Bf7 Qxb2
- not checked by the program: The bishop is far from the action, and it cannot help b2.
- not checked by the program: Black's queen attacks two things and wins the pawn.

**Their answer** Be2 Rd8 Kg1 Qb4 b3 h6 Bxa6 / Bg4 Qe5 c3 Bb5 / Bh5 Qe5 Bf7 Qxb2
- not checked by the program: Black starts counterplay with the rook and the queen.
- PIECES CHECKED: White stays calm, protects b2 with b3, and then collects the weak pawn on a6.

```
   +------------------------+
 8 | .  .  .  .  r  .  k  . |
 7 | Q  .  .  .  .  p  p  p |
 6 | .  .  .  p  .  .  .  . |
 5 | .  .  p  .  .  .  .  . |
 4 | .  .  .  .  .  .  .  . |
 3 | .  .  P  .  P  .  .  q |
 2 | P  P  .  R  K  .  .  P |
 1 | .  .  .  .  R  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4r1k1/Q4ppp/3p4/2p5/8/2P1P2q/PP1RK2P/4R3 b - - 0 27`

**When it fails** Re6 Qb8+ Re8 Qxe8# / Qxe3+ Kd1 Qxe1+
- not checked by the program: You play Black.
- PIECES CHECKED: On e6 the rook would press on the weak pawn on e3 and protect d6.
- not checked by the program: But it also leaves your back row.
- not checked by the program: Tap a square where White's queen could then give check.
- PIECES CHECKED: Without the rook on e8 the back row is empty.
- not checked by the program: White gives check there, and it ends in checkmate.

```
   +------------------------+
 8 | .  .  .  .  k  .  r  . |
 7 | p  b  .  p  .  .  .  p |
 6 | .  .  .  P  p  .  n  . |
 5 | .  .  r  .  .  p  p  . |
 4 | .  .  P  .  .  P  .  . |
 3 | .  .  .  N  K  .  P  . |
 2 | P  .  .  .  .  .  .  P |
 1 | .  .  R  .  .  B  R  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4k1r1/pb1p3p/3Pp1n1/2r2pp1/2P2P2/3NK1P1/P6P/2R2BR1 b - - 4 26`

**Your turn** Ra5
- not checked by the program: Black to move.
- not checked by the program: White's knight attacks your rook.
- not checked by the program: Move it to a square where it attacks a weak pawn.
- PIECES CHECKED: The rook is safe on a5 and attacks the pawn on a2.
- not checked by the program: That pawn has no neighbour on the b-file, so White must use a piece to protect it.

Board facts proved (2: your turn, 3: when it fails): e4 guards f3; isolated a6; isolated e4; Be2: e2 guards a6; 2: d3 guards c5; 2: isolated a2; 2: Ra5: a5 guards a2; 3: isolated e3; 3: e8 guards b8; 3: a7 guards b8

## Play where they cannot help (other-side)

```
   +------------------------+
 8 | r  r  .  .  .  .  .  . |
 7 | .  .  .  .  .  .  .  . |
 6 | .  .  p  b  k  p  .  . |
 5 | p  p  p  .  p  .  p  . |
 4 | P  .  .  .  P  .  .  . |
 3 | .  P  .  P  .  P  B  . |
 2 | R  .  P  .  .  P  K  . |
 1 | R  .  .  .  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `rr6/8/2pbkp2/ppp1p1p1/P3P3/1P1P1PB1/R1P2PK1/R7 b - - 1 23`

**Look and why**
- not checked by the program: You play Black.
- not checked by the program: One white piece is locked out of the game.
- not checked by the program: Tap it.
- PIECES CHECKED: The pawn on e5 closes one diagonal, and White's own pawn on f2 closes another.
- PROVED: The pawn on g5 guards f4 and h4.
- not checked by the program: Only h2 is safe, and from there the bishop does no more.
- not checked by the program: Material is equal.
- not checked by the program: Why can Black still play for a win?
- not checked by the program: White's bishop is far from the queenside.
- not checked by the program: There Black fights with two rooks and a bishop against two rooks.

**Option c4 (best)** c4 axb5 cxb3 cxb3 Rxb5
- not checked by the program: Black opens lines on the queenside, far away from the sleeping bishop.
- PIECES CHECKED: The rooks and the bishop on d6 all join in.

**Option b4** b4 Rf1 Rh8 Raa1
- not checked by the program: This closes the queenside.
- not checked by the program: That is a gift: where nothing is open, White does not miss the bishop.

**Option Bc7** Bc7 Rh1 Rh8 Rd1
- not checked by the program: Too slow.
- not checked by the program: White gets time to bring the rooks to better places.

**Their answer** c4 axb5 cxb3 cxb3 Rxb5 / b4 Rf1 Rh8 Raa1 / Bc7 Rh1 Rh8 Rd1
- not checked by the program: Whatever White does, lines open.
- PROVED: In the main line Black's rook arrives on b5, and White's bishop can only watch.

```
   +------------------------+
 8 | r  .  .  q  k  .  .  r |
 7 | .  .  .  .  b  p  p  p |
 6 | p  .  p  .  b  n  .  . |
 5 | .  .  p  .  .  .  N  . |
 4 | .  .  .  p  P  B  .  . |
 3 | .  .  N  Q  .  .  .  . |
 2 | P  P  P  .  .  P  P  P |
 1 | .  .  .  R  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2qk2r/4bppp/p1p1bn2/2p3N1/3pPB2/2NQ4/PPP2PPP/3RR1K1 w kq - 0 15`

**When it fails** b4 dxc3 Nxe6 fxe6 / Nxe6 fxe6 Qh3
- not checked by the program: White could start play on the queenside with b4.
- not checked by the program: But something is wrong.
- not checked by the program: Tap the white piece that a black pawn attacks.
- PROVED: The pawn on d4 attacks the knight on c3.
- not checked by the program: If White plays b4, Black takes the knight.

```
   +------------------------+
 8 | r  r  .  .  .  .  .  . |
 7 | .  p  .  .  .  .  .  . |
 6 | .  .  p  b  k  p  .  . |
 5 | p  .  p  .  p  .  p  . |
 4 | P  .  .  .  P  .  .  . |
 3 | .  P  .  P  .  P  B  . |
 2 | R  .  P  .  .  P  K  . |
 1 | .  .  .  .  .  .  .  R |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `rr6/1p6/2pbkp2/p1p1p1p1/P3P3/1P1P1PB1/R1P2PK1/7R b - - 1 22`

**Your turn** b5
- not checked by the program: Black to move.
- not checked by the program: Which pawn push starts the fight on the queenside?
- PROVED: The pawn attacks a4 and prepares to open lines for the rooks.
- not checked by the program: The slower b6 would only protect.

Board facts proved (2: your turn, 3: when it fails): f2 blocks g3; e5 blocks g3; g5 guards f4; g5 guards h4; 2: b5: b5 guards a4; 3: d4 guards c3; 3: g5 guards e6

## Trade off their best piece (trade-best)

```
   +------------------------+
 8 | r  .  .  q  .  r  k  . |
 7 | .  .  .  n  b  p  p  p |
 6 | p  .  .  p  b  .  .  . |
 5 | .  p  .  N  p  .  P  n |
 4 | .  .  .  .  P  .  .  . |
 3 | .  N  .  .  B  P  .  . |
 2 | P  P  P  Q  .  .  .  P |
 1 | .  .  K  R  .  B  .  R |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2q1rk1/3nbppp/p2pb3/1p1Np1Pn/4P3/1N2BP2/PPPQ3P/2KR1B1R b - - 2 13`

**Look and why**
- not checked by the program: You play Black.
- not checked by the program: One white piece does more work than all the others.
- not checked by the program: Tap it.
- PIECES CHECKED: The knight on d5 stands in the middle of your position.
- PROVED: It attacks your bishop on e7, and no black pawn can chase it away.
- not checked by the program: Why should Black act now and not later?
- PIECES CHECKED: If Black waits, White chooses: trade the knight for the bishop on e7, or leave it on its dream square.
- not checked by the program: Black wants to choose.

**Option Bxd5 (best)** Bxd5 exd5 f6 gxf6 Bxf6
- not checked by the program: Black gives a bishop for the great knight.
- not checked by the program: A white pawn now stands on d5, so no white piece can use that square, and Black plays f6 to open lines.

**Option Nf4** Nf4 Nxe7+ Qxe7 h4
- PIECES CHECKED: An active move, but White takes the bishop on e7 with check.
- not checked by the program: Black no longer has the pair of bishops, and White's pieces are free.

**Option Nc5** Nc5 Nxe7+ Qxe7 Qxd6
- PIECES CHECKED: This forgets the pawn on d6.
- not checked by the program: White takes the bishop with check, and then the queen takes the pawn.

**Their answer** Bxd5 exd5 f6 gxf6 Bxf6 / Nf4 Nxe7+ Qxe7 h4 / Nc5 Nxe7+ Qxe7 Qxd6
- not checked by the program: White takes back with the pawn.
- not checked by the program: The square d5 is now blocked by White's own pawn.
- not checked by the program: Black attacks with f6, and all black pieces get open lines.

```
   +------------------------+
 8 | r  n  b  q  r  .  k  . |
 7 | p  p  p  .  .  p  p  p |
 6 | .  .  .  .  .  .  .  . |
 5 | .  .  .  p  .  .  .  . |
 4 | .  b  P  P  n  .  .  . |
 3 | .  .  .  B  .  N  .  . |
 2 | P  P  .  N  .  P  P  P |
 1 | R  .  B  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `rnbqr1k1/ppp2ppp/8/3p4/1bPPn3/3B1N2/PP1N1PPP/R1BQ1RK1 w - - 5 10`

**When it fails** Bxe4 dxe4 Ne1 Qxd4 / cxd5 Bxd2 Bxd2 Qxd5
- PIECES CHECKED: Black's knight on e4 is a strong piece.
- not checked by the program: If White takes it, a black pawn takes back on e4.
- not checked by the program: Tap the white piece that this pawn would attack.
- PROVED: The pawn on e4 would attack the knight on f3.
- PROVED: When that knight leaves, nobody protects the pawn on d4 any more, and Black's queen takes it.

```
   +------------------------+
 8 | r  .  .  q  .  r  k  . |
 7 | p  .  .  b  p  p  b  p |
 6 | .  .  n  .  .  n  p  . |
 5 | .  .  p  .  N  .  .  . |
 4 | .  .  .  .  P  P  .  . |
 3 | .  .  P  .  .  .  .  P |
 2 | P  .  B  .  .  .  P  N |
 1 | R  .  B  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2q1rk1/p2bppbp/2n2np1/2p1N3/4PP2/2P4P/P1B3PN/R1BQ1RK1 b - - 0 15`

**Your turn** Nxe5
- not checked by the program: Black to move.
- not checked by the program: One white knight stands proudly in the centre.
- not checked by the program: Trade it off.
- not checked by the program: The strong knight disappears.
- not checked by the program: White takes back with a pawn, and the centre pawns can now become targets.

Board facts proved (2: your turn, 3: when it fails): d5 guards e7; never b d5; e6 guards d5; 2: c6 guards e5; 2: f4 guards e5; 3: d5 guards e4; 3: f3 guards d4

## Push the lonely pawn (pawn-break)

```
   +------------------------+
 8 | .  .  r  .  .  r  k  . |
 7 | .  p  .  q  b  p  p  . |
 6 | p  .  n  .  p  n  .  p |
 5 | .  .  .  .  .  .  .  . |
 4 | P  .  B  P  .  B  .  . |
 3 | .  .  N  .  .  .  .  . |
 2 | .  P  .  .  .  P  P  P |
 1 | .  .  R  Q  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2r2rk1/1p1qbpp1/p1n1pn1p/8/P1BP1B2/2N5/1P3PPP/2RQR1K1 w - - 0 16`

**Look and why**
- not checked by the program: One white pawn has no white pawn on the files next to it.
- not checked by the program: Tap it.
- PIECES CHECKED: It is the pawn on d4.
- not checked by the program: There is no white pawn on the c-file or the e-file, so only pieces can protect it.
- not checked by the program: This is called an isolated pawn.
- not checked by the program: Why is White ready to push this pawn now?
- not checked by the program: Count the helpers before you push.
- PROVED: White's bishop and knight look at d5, and the queen and a rook get open lines after a trade.

**Option d5 (best)** d5 exd5 Nxd5 Nxd5 Qxd5
- not checked by the program: The weak pawn disappears, and White's pieces come forward one after another.
- not checked by the program: The game stays about equal, and White has no weak pawn to worry about.

**Option Be3** Be3 Rfd8 Ba2 Bb4
- not checked by the program: This only protects the pawn.
- not checked by the program: Black brings a rook to d8, and White must keep guarding.

**Option Ne4** Ne4 Nxd4 Be5 Rfd8
- not checked by the program: The knight goes forward, but it forgets the pawn.
- PIECES CHECKED: Black's knight on c6 simply takes it.

**Their answer** d5 exd5 Nxd5 Nxd5 Qxd5 / Be3 Rfd8 Ba2 Bb4 / Ne4 Nxd4 Be5 Rfd8
- not checked by the program: Black takes, White takes back, and some pieces come off.
- not checked by the program: White's queen stands in the middle, and there is nothing weak left to attack.

```
   +------------------------+
 8 | r  .  .  q  .  r  k  . |
 7 | p  p  .  .  .  p  p  . |
 6 | .  n  p  .  .  .  .  p |
 5 | .  .  .  .  .  b  b  . |
 4 | .  .  .  P  .  .  .  . |
 3 | .  B  N  .  .  N  .  P |
 2 | P  P  .  .  .  P  P  . |
 1 | .  .  R  Q  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2q1rk1/pp3pp1/1np4p/5bb1/3P4/1BN2N1P/PP3PP1/2RQR1K1 w - - 5 16`

**When it fails** d5 Bxc1 Qxc1 Nxd5 / Ra1 a5 Ne5
- PIECES CHECKED: White has an isolated pawn on d4 and could push it.
- not checked by the program: But first look for threats.
- not checked by the program: Tap the white piece that is under attack.
- PROVED: The bishop on g5 looks down the diagonal at the rook on c1.
- not checked by the program: If White pushes the pawn, the rook is lost.
- not checked by the program: Kasparov moved the rook first.

```
   +------------------------+
 8 | r  .  .  .  k  .  .  r |
 7 | p  b  .  n  q  .  .  p |
 6 | .  p  .  .  p  p  .  . |
 5 | .  .  p  p  .  .  .  . |
 4 | .  .  .  .  .  P  .  . |
 3 | .  .  P  B  P  .  .  . |
 2 | P  P  .  N  Q  .  P  P |
 1 | R  .  .  .  K  .  .  R |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r3k2r/pb1nq2p/1p2pp2/2pp4/5P2/2PBP3/PP1NQ1PP/R3K2R w KQkq - 0 14`

**Your turn** e4
- not checked by the program: White to move.
- not checked by the program: Black's king still stands in the middle.
- not checked by the program: Which push opens the e-file?
- not checked by the program: Three white pieces are ready to help.
- PROVED: The knight on d2 and the bishop on d3 guard e4, and once the pawn has moved the queen on e2 helps too.
- not checked by the program: After a trade of pawns, the e-file opens in front of Black's king.

Board facts proved (2: your turn, 3: when it fails): isolated d4; c4 guards d5; c3 guards d5; c6 guards d4; 2: d2 guards e4; 2: d3 guards e4; 3: isolated d4; 3: g5 guards c1

## Open lines at an unsafe king (king-attack)

```
   +------------------------+
 8 | r  .  .  .  r  .  .  . |
 7 | p  p  q  b  .  k  p  p |
 6 | .  .  .  .  p  .  n  . |
 5 | .  .  .  p  .  .  .  B |
 4 | P  .  p  Q  .  P  .  . |
 3 | B  .  P  .  .  .  .  . |
 2 | .  .  P  .  .  .  P  P |
 1 | R  .  .  .  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r3r3/ppqb1kpp/4p1n1/3p3B/P1pQ1P2/B1P5/2P3PP/R3R1K1 w - - 1 19`

**Look and why**
- not checked by the program: One black piece cannot legally move, because the king stands behind it.
- not checked by the program: Tap it.
- PROVED: The bishop on h5 attacks the knight on g6, and behind it stands the king on f7.
- not checked by the program: The knight is pinned.
- PIECES CHECKED: What does the pawn on f4 do if it goes to f5?
- not checked by the program: One small pawn attacks two things near the king.
- not checked by the program: Black cannot ignore it, and any trade opens lines.

**Option f5 (best)** f5 exf5 Qxd5+ Kf6 Bd6
- PROVED: If Black takes, the queen takes the pawn on d5 with check.
- not checked by the program: The king must walk to f6, and White's pieces are all around it.

**Option Re5** Re5 Kg8 Bxg6 hxg6
- not checked by the program: A strong-looking rook move, but the king uses the time to step back to g8.
- not checked by the program: White is still better, only much less.

**Option Bb4** Bb4 Kg8 a5 b6
- not checked by the program: Too quiet.
- not checked by the program: The king goes back to g8, and the pin is gone.

**Their answer** f5 exf5 Qxd5+ Kf6 Bd6 / Re5 Kg8 Bxg6 hxg6 / Bb4 Kg8 a5 b6
- not checked by the program: Black's king ends up on f6, in front of its own pieces.
- not checked by the program: White's queen and bishops attack it before Black can bring help.

```
   +------------------------+
 8 | r  .  b  .  q  r  k  . |
 7 | p  .  p  n  .  p  .  p |
 6 | .  .  p  b  .  .  p  . |
 5 | .  .  .  .  p  .  B  . |
 4 | .  .  .  .  P  .  .  N |
 3 | .  .  N  .  .  .  .  . |
 2 | P  P  P  .  Q  P  P  P |
 1 | R  .  .  R  .  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r1b1qrk1/p1pn1p1p/2pb2p1/4p1B1/4P2N/2N5/PPP1QPPP/R2R2K1 w - - 0 13`

**When it fails** f4 exf4 Nf3 f6 / Bh6 Qe7 Bxf8 Nxf8
- not checked by the program: White could open lines with f4.
- not checked by the program: But there is something simpler.
- PROVED: If the bishop goes to h6, which black piece does it attack?
- not checked by the program: This piece cannot run away.
- not checked by the program: Tap it.
- PIECES CHECKED: The rook on f8 is stuck between its own king, queen and pawn.
- not checked by the program: The bishop wins it for a bishop.

```
   +------------------------+
 8 | .  .  k  .  .  .  r  r |
 7 | .  p  .  .  .  p  .  . |
 6 | p  .  b  .  .  n  .  . |
 5 | q  .  p  .  p  P  p  . |
 4 | .  .  P  .  P  .  .  p |
 3 | P  .  P  .  N  .  .  . |
 2 | .  Q  B  .  .  .  P  P |
 1 | R  .  .  .  R  .  .  K |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2k3rr/1p3p2/p1b2n2/q1p1pPp1/2P1P2p/P1P1N3/1QB3PP/R3R2K b - - 3 30`

**Your turn** h3
- not checked by the program: Black to move.
- not checked by the program: Both black rooks look at White's king side.
- PIECES CHECKED: Which push attacks the pawn on g2, right next to the king?
- PROVED: The pawn attacks g2.
- PIECES CHECKED: If the pawns are traded, the h-file opens for the rook on h8, straight at the white king.

Board facts proved (2: your turn, 3: when it fails): h5 guards g6; g6 blocks h5; f5: f5 guards g6; f5: f5 guards e6; 2: h3: h3 guards g2; 3: g5 guards h6; 3: Bh6: h6 guards f8; 3: f7 blocks f8

## A rook deep in their position (rook-second-row)

```
   +------------------------+
 8 | r  .  .  .  .  .  k  . |
 7 | p  p  .  .  .  p  p  p |
 6 | .  b  n  r  .  .  .  . |
 5 | .  .  .  .  .  .  q  . |
 4 | .  P  .  .  Q  .  .  . |
 3 | P  .  .  .  P  .  .  . |
 2 | .  B  .  .  B  P  P  P |
 1 | R  .  .  .  .  R  .  K |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r5k1/pp3ppp/1bnr4/6q1/1P2Q3/P3P3/1B2BPPP/R4R1K b - - 0 19`

**Look and why**
- not checked by the program: You play Black.
- PIECES CHECKED: Tap the square where your rook on d6 would attack both white bishops at once.
- PIECES CHECKED: On d2 the rook looks left at the bishop on b2 and right at the bishop on e2.
- not checked by the program: Why is the second row a good place for a black rook?
- not checked by the program: For White it is the second row, for Black it is the seventh.
- not checked by the program: Pawns start there, and a rook can attack them one after another.

**Option Rd2 (best)** Rd2 Ba6 bxa6 Qxc6 Rad8
- not checked by the program: The rook attacks two bishops at once.
- not checked by the program: White has to look for tricks to save both.

**Option Re6** Re6 Qg4 Qxg4 Bxg4
- PROVED: This attacks the queen, but the queen goes to g4 and offers a trade.
- not checked by the program: After it, White's bishop attacks your rook.

**Option Qe7** Qe7 Qxe7 Nxe7 Rfd1
- not checked by the program: Trading queens lets White breathe.
- not checked by the program: White's rook then comes to the open d-file.

**Their answer** Rd2 Ba6 bxa6 Qxc6 Rad8 / Re6 Qg4 Qxg4 Bxg4 / Qe7 Qxe7 Nxe7 Rfd1
- PIECES CHECKED: In the main line White gives one bishop to win the knight on c6.
- PROVED: Each side has lost one piece, but Black's rook on d2 still attacks the bishop on b2.

```
   +------------------------+
 8 | .  .  .  .  .  r  k  . |
 7 | Q  .  .  .  .  p  p  p |
 6 | .  R  .  b  q  .  .  . |
 5 | .  .  .  p  .  .  .  . |
 4 | .  .  .  P  .  .  .  . |
 3 | .  .  .  r  B  P  .  P |
 2 | P  .  .  .  .  P  .  . |
 1 | .  .  .  .  .  R  .  K |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `5rk1/Q4ppp/1R1bq3/3p4/3P4/3rBP1P/P4P2/5R1K w - - 8 24`

**When it fails** Rb7 Qxh3+ Kg1 Qh2# / Kg2 Qg6+ Kh1 Qf5
- not checked by the program: White could bring the rook to b7, deep in Black's position.
- PROVED: But Black's queen can take on h3 and then go to h2.
- not checked by the program: Tap the black piece that would protect her there.
- PROVED: The bishop on d6 looks at h2.
- not checked by the program: After Rb7 Black takes on h3 with check, and then the queen gives checkmate on h2.

```
   +------------------------+
 8 | .  .  .  .  .  .  k  . |
 7 | Q  .  .  .  .  p  p  . |
 6 | p  .  .  .  .  r  .  p |
 5 | P  .  .  .  .  .  .  . |
 4 | .  .  .  .  .  .  .  . |
 3 | .  .  .  .  P  .  .  P |
 2 | .  .  .  .  .  .  P  K |
 1 | .  .  .  r  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `6k1/Q4pp1/p4r1p/P7/8/4P2P/6PK/3r4 b - - 2 35`

**Your turn** Rd2
- not checked by the program: Black to move.
- PIECES CHECKED: Bring the rook on d1 to the row where it attacks the pawn in front of White's king.
- PROVED: The rook attacks g2.
- not checked by the program: The other rook can join it on f2, and then two rooks attack the same pawn.

Board facts proved (2: your turn, 3: when it fails): Rd2: d2 guards b2; Rd2: d2 guards e2; 2: Rd2: d2 guards g2; 3: e6 guards h3; 3: d6 guards h2

## Now the king must work (active-king)

```
   +------------------------+
 8 | .  .  .  .  .  .  .  . |
 7 | .  p  .  .  .  .  .  p |
 6 | .  .  .  k  .  p  p  . |
 5 | .  .  .  .  .  .  .  . |
 4 | .  .  P  .  .  K  P  P |
 3 | .  .  .  .  .  .  .  . |
 2 | P  .  .  .  .  .  .  . |
 1 | .  .  .  .  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `8/1p5p/3k1pp1/8/2P2KPP/8/P7/8 b - - 0 37`

**Look and why**
- not checked by the program: You play Black.
- not checked by the program: One white pawn is close to your king and has no protection.
- not checked by the program: Tap it.
- PIECES CHECKED: The pawn on c4 stands alone, and White's king is far away on f4.
- not checked by the program: Why is it safe to walk with the king now?
- not checked by the program: Only kings and pawns are left.
- not checked by the program: With no enemy queen or rook on the board, the king can go forward and fight.

**Option Kc5 (best)** Kc5 Ke3 Kxc4 Ke4 b5
- not checked by the program: The king attacks the pawn and wins it.
- not checked by the program: White's king comes one move too late.

**Option Kc6** Kc6 Ke3 Kc5 Kd3
- not checked by the program: One slow step costs the win.
- PROVED: White's king reaches d3 just in time and protects the pawn on c4.

**Option Ke6** Ke6 Ke4 Kd6 Kd4
- not checked by the program: The wrong way.
- PIECES CHECKED: White's king takes the middle of the board and protects the pawn on c4.

**Their answer** Kc5 Ke3 Kxc4 Ke4 b5 / Kc6 Ke3 Kc5 Kd3 / Ke6 Ke4 Kd6 Kd4
- PROVED: After the king takes on c4, Black is a pawn ahead, and the king also helps the b-pawn to run.

```
   +------------------------+
 8 | .  .  .  .  .  .  .  . |
 7 | .  .  .  .  .  .  .  . |
 6 | .  .  .  .  .  .  .  . |
 5 | .  .  .  .  .  .  k  . |
 4 | .  .  .  .  .  R  .  . |
 3 | .  .  .  .  .  K  .  . |
 2 | r  .  .  .  .  .  P  P |
 1 | .  .  .  .  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `8/8/8/6k1/5R2/5K2/r5PP/8 w - - 0 50`

**When it fails** Ke4 Ra4+ Kd5 Kxf4 / h4+ Kh5 g3 Rc2
- not checked by the program: White's king wants to walk forward to e4.
- not checked by the program: But there is still an enemy rook.
- not checked by the program: Tap the square where this rook would give check along the row.
- PIECES CHECKED: On e4 the king stands next to its rook on f4.
- PROVED: The black rook gives check from a4, the king must step away, and Black's king takes the rook on f4.

```
   +------------------------+
 8 | .  .  .  .  .  .  .  . |
 7 | .  .  .  .  .  .  .  . |
 6 | .  .  .  .  .  .  p  . |
 5 | .  .  .  k  .  .  .  p |
 4 | .  .  .  .  .  .  .  P |
 3 | .  .  .  .  .  K  P  . |
 2 | .  .  .  .  .  P  .  . |
 1 | .  .  .  .  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `8/8/6p1/3k3p/7P/5KP1/5P2/8 w - - 4 53`

**Your turn** Kf4
- not checked by the program: White to move.
- PIECES CHECKED: Take the shortest way with your king towards the pawn on g6.
- PROVED: From f4 the king goes to g5, right next to the pawn on g6.
- not checked by the program: Black's king has to hurry back.

Board facts proved (2: your turn, 3: when it fails): Kc5: c5 guards c4; 2: Kf4: f4 guards g5; 3: a2 guards a4; 3: g5 guards f4

## Run together (passed-pawns)

```
   +------------------------+
 8 | .  .  .  .  .  .  .  . |
 7 | .  .  .  .  .  .  .  . |
 6 | .  .  .  k  .  .  .  p |
 5 | .  .  .  p  p  .  b  R |
 4 | .  P  p  .  .  p  .  . |
 3 | .  .  P  .  .  .  .  . |
 2 | .  .  .  .  K  .  .  P |
 1 | .  .  .  .  .  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `8/8/3k3p/3pp1bR/1Pp2p2/2P5/4K2P/8 b - - 1 41`

**Look and why**
- not checked by the program: You play Black.
- not checked by the program: Tap a passed pawn in the middle of the board: no white pawn stands in front of it or on the files next to it.
- PROVED: Both the pawn on e5 and the pawn on f4 are passed.
- not checked by the program: White has no pawns on the d-, e-, f- or g-file.
- not checked by the program: White has a rook and Black has a bishop.
- not checked by the program: Why can Black still play for a win?
- not checked by the program: Normally a rook is worth more.
- not checked by the program: But one rook has a hard time stopping two or three pawns that move together.

**Option e4 (best)** e4 Ke1 f3 Kd1 Bf4
- not checked by the program: The pawns go forward as a team.
- PROVED: After f3 the pawn on e4 protects the pawn on f3.

**Option d4** d4 cxd4 exd4 h4
- not checked by the program: This breaks up the team.
- not checked by the program: After the trade White attacks the bishop with the h-pawn and wins time.

**Option Kc6** Kc6 h4 f3+ Kxf3
- not checked by the program: The king steps away for no reason.
- PIECES CHECKED: White attacks the bishop, and in the end Black loses the pawn on f3.

**Their answer** e4 Ke1 f3 Kd1 Bf4 / d4 cxd4 exd4 h4 / Kc6 h4 f3+ Kxf3
- not checked by the program: White's king must stay in front of the pawns, and the rook stands far away at the edge.
- not checked by the program: Black brings the bishop to f4 to help.

```
   +------------------------+
 8 | .  .  .  .  .  .  .  . |
 7 | p  .  .  .  .  .  .  . |
 6 | .  b  .  .  .  .  .  . |
 5 | .  .  .  .  p  .  .  . |
 4 | .  P  .  .  P  p  .  . |
 3 | .  .  .  N  .  .  k  P |
 2 | .  .  .  .  .  .  .  . |
 1 | .  .  .  .  .  K  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `8/p7/1b6/4p3/1P2Pp2/3N2kP/8/5K2 b - - 2 50`

**When it fails** f3 Nxe5 Kf4 Nc4 / Bd4 h4 Kxh4 Kg2
- not checked by the program: You play Black.
- PIECES CHECKED: The passed pawn on f4 wants to run to f3.
- PIECES CHECKED: But look at White's knight on d3.
- not checked by the program: Tap the black pawn that it can win.
- PROVED: Nobody protects the pawn on e5.
- PROVED: If the f-pawn runs, the knight takes on e5.
- not checked by the program: Capablanca first played the bishop to d4, where it protects the pawn.

```
   +------------------------+
 8 | .  .  .  .  r  .  .  . |
 7 | .  b  .  .  .  N  p  k |
 6 | .  .  .  .  .  .  .  p |
 5 | .  .  P  .  .  p  .  . |
 4 | p  .  .  .  p  P  .  . |
 3 | .  .  .  .  .  .  .  . |
 2 | .  P  .  R  .  .  P  P |
 1 | .  .  .  .  .  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4r3/1b3Npk/7p/2P2p2/p3pP2/8/1P1R2PP/6K1 b - - 0 38`

**Your turn** e3
- not checked by the program: Black to move.
- not checked by the program: Push the passed pawn so that it attacks a rook and opens the line of your bishop.
- PROVED: The pawn attacks the rook on d2.
- PIECES CHECKED: The bishop on b7 now looks across the whole board to g2.

Board facts proved (2: your turn, 3: when it fails): passed e5; passed f4; e4: e4 guards f3; 2: passed e4; 2: e3: e3 guards d2; 2: e3: b7 guards g2; 3: passed f4; 3: d3 guards e5; 3: Bd4: d4 guards e5

## First ask what they want (stop-plan)

```
   +------------------------+
 8 | r  .  .  .  .  r  k  . |
 7 | p  b  .  q  .  p  .  . |
 6 | .  p  .  p  .  .  .  Q |
 5 | .  .  p  P  b  P  p  . |
 4 | .  .  P  .  .  .  .  . |
 3 | .  .  N  .  .  .  .  . |
 2 | P  P  .  .  N  .  P  P |
 1 | R  .  .  .  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r4rk1/pb1q1p2/1p1p3Q/2pPbPp1/2P5/2N5/PP2N1PP/R4RK1 b - - 0 19`

**Look and why**
- not checked by the program: White's queen stands close to your king.
- not checked by the program: Which white pawn wants to take one more step and help it?
- not checked by the program: Tap it.
- PROVED: If the pawn on f5 reaches f6, it guards g7.
- PROVED: The two work together: the queen on h6 goes to g7, the pawn protects her there, and that is checkmate.
- PIECES CHECKED: What does a black pawn on f6 do?
- not checked by the program: One quiet pawn move solves two problems.
- PIECES CHECKED: White's pawn cannot pass, and your own pawn on g5 is safe.

**Option f6 (best)** f6 Rae1 Rae8 Ne4 Re7
- not checked by the program: Black blocks the pawn.
- not checked by the program: White brings more pieces, but Black has time to defend with the rook on the seventh row.

**Option Rae8** Rae8 Qxg5+ Kh7 f6
- not checked by the program: A normal rook move that ignores the danger.
- PROVED: White takes on g5 with check, and then the pawn goes to f6.

**Option Bg7** Bg7 Qxg5 f6 Qg4
- PROVED: This attacks the queen, but the queen takes the pawn on g5 and escapes.
- not checked by the program: Black has lost a pawn and the king is less safe.

**Their answer** f6 Rae1 Rae8 Ne4 Re7 / Rae8 Qxg5+ Kh7 f6 / Bg7 Qxg5 f6 Qg4
- not checked by the program: White still has pressure, but no quick checkmate.
- PROVED: Black's rook goes to e7 and helps to guard the king.

```
   +------------------------+
 8 | r  .  b  q  k  .  .  r |
 7 | .  .  .  n  b  p  p  p |
 6 | p  .  p  .  .  .  .  . |
 5 | .  p  .  .  P  .  B  . |
 4 | .  .  .  .  P  .  n  . |
 3 | .  .  N  B  .  N  .  . |
 2 | P  P  .  .  .  P  P  P |
 1 | R  .  .  Q  K  .  .  R |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r1bqk2r/3nbppp/p1p5/1p2P1B1/4P1n1/2NB1N2/PP3PPP/R2QK2R w KQkq - 1 12`

**When it fails** a3 Bxg5 Nxg5 Qxg5 / Bf4 Qc7 Rc1
- not checked by the program: White could play a3 to stop the pawn move b4.
- not checked by the program: But Black has a bigger threat.
- not checked by the program: Tap the white piece that two black pieces attack along one line.
- PROVED: The bishop on e7 and behind it the queen on d8 both look at g5.
- PIECES CHECKED: Only the knight on f3 protects it.
- not checked by the program: After a3 Black wins a piece.

```
   +------------------------+
 8 | r  .  b  .  .  r  k  . |
 7 | p  p  .  n  .  p  .  p |
 6 | .  .  p  .  .  .  p  . |
 5 | .  .  .  .  .  .  .  . |
 4 | .  .  .  .  N  P  n  q |
 3 | .  .  .  .  .  .  .  . |
 2 | P  P  Q  B  P  .  B  P |
 1 | R  .  .  .  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r1b2rk1/pp1n1p1p/2p3p1/8/4NPnq/8/PPQBP1BP/R4RK1 w - - 0 19`

**Your turn** h3
- not checked by the program: White to move.
- PROVED: Black's queen and knight both look at h2.
- not checked by the program: Stop the checkmate and attack a piece with the same move.
- not checked by the program: Black wanted to take on h2 with the queen, and that is checkmate.
- PIECES CHECKED: The pawn closes the h-file and attacks the knight on g4.

Board facts proved (2: your turn, 3: when it fails): h6 guards g7; f6: f6 guards g5; 2: h4 guards h2; 2: g4 guards h2; 2: h3: h3 guards g4; 3: e7 guards g5; 3: f3 guards g5; 3: e7 blocks d8

## Ahead? Trade pieces (trade-ahead)

```
   +------------------------+
 8 | .  .  r  .  .  .  .  . |
 7 | p  .  .  .  k  .  .  . |
 6 | .  .  .  p  p  .  .  . |
 5 | .  .  r  .  .  R  P  . |
 4 | .  .  .  .  .  .  R  . |
 3 | .  P  .  .  .  .  .  . |
 2 | P  .  P  .  .  .  P  . |
 1 | .  .  .  .  .  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `2r5/p3k3/3pp3/2r2RP1/6R1/1P6/P1P3P1/6K1 w - - 0 35`

**Look and why**
- not checked by the program: You play White and you are two pawns ahead.
- PIECES CHECKED: Your rook on f5 can trade itself for a black rook.
- not checked by the program: Tap that black rook.
- PROVED: The rook on c5 attacks your rook on f5 and also looks at your pawn on c2.
- not checked by the program: It is Black's active piece.
- not checked by the program: Why is a trade of rooks good for White here?
- not checked by the program: White has five pawns against three.
- not checked by the program: With fewer pieces on the board, Black has fewer ways to attack them.

**Option Rxc5 (best)** Rxc5 Rxc5 c4 Kf7 b4
- not checked by the program: One pair of rooks leaves the board.
- PIECES CHECKED: The pawn steps to c4, protected by the pawn on b3, and White's pawns start to walk.

**Option Rff4** Rff4 Rxc2 g6 Rc1+
- not checked by the program: This keeps all the rooks, and Black takes on c2.
- not checked by the program: Black's rooks become active and give checks.

**Option Rf2** Rf2 Rxc2 Ra4 Rc1+
- not checked by the program: The rook wants to protect c2, but Black simply takes there, because the other black rook helps.

**Their answer** Rxc5 Rxc5 c4 Kf7 b4 / Rff4 Rxc2 g6 Rc1+ / Rf2 Rxc2 Ra4 Rc1+
- not checked by the program: White has pawns on both sides of the board.
- not checked by the program: Black's king and one rook cannot stop them everywhere.

```
   +------------------------+
 8 | .  .  .  .  k  .  .  . |
 7 | p  .  .  .  .  .  .  . |
 6 | .  p  .  B  n  .  .  b |
 5 | .  .  .  .  .  p  N  . |
 4 | .  .  .  p  .  .  .  . |
 3 | P  q  .  .  .  P  P  . |
 2 | .  P  .  Q  P  .  .  . |
 1 | .  .  .  .  K  .  .  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `4k3/p7/1p1Bn2b/5pN1/3p4/Pq3PP1/1P1QP3/4K3 w - - 5 30`

**When it fails** Nxe6 Bxd2+ Kxd2 Qxe6 / Bf4 Bxg5 Bxg5
- not checked by the program: White is ahead and could trade knights on e6.
- PIECES CHECKED: But the knight on g5 stands in front of something.
- not checked by the program: Tap the black piece that would then attack your queen.
- PROVED: When the knight leaves g5, the bishop on h6 sees the queen on d2.
- not checked by the program: Black takes her with check.

```
   +------------------------+
 8 | .  .  .  r  .  r  k  . |
 7 | Q  p  .  .  .  q  b  p |
 6 | .  .  .  .  .  .  .  . |
 5 | .  .  .  n  .  .  .  . |
 4 | .  .  .  .  .  p  .  . |
 3 | .  P  N  .  .  P  .  . |
 2 | P  .  .  .  N  .  P  P |
 1 | .  .  .  R  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `3r1rk1/Qp3qbp/8/3n4/5p2/1PN2P2/P3N1PP/3R1RK1 w - - 1 23`

**Your turn** Nxd5
- not checked by the program: White to move.
- not checked by the program: You are two pawns ahead.
- not checked by the program: Trade off Black's knight in the centre.
- PROVED: The knight on d5 attacked c3 and could jump to e3.
- not checked by the program: Now it is gone, and White keeps the two extra pawns.

Board facts proved (2: your turn, 3: when it fails): c5 guards f5; c5 guards c2; b3 guards c4; 2: d5 guards c3; 2: d5 guards e3; 2: c3 guards d5; 3: g5 blocks h6; 3: g5 guards e6

## Win the pair of bishops (two-bishops)

```
   +------------------------+
 8 | r  .  .  .  k  .  .  r |
 7 | .  p  .  b  .  p  .  . |
 6 | .  p  n  b  p  .  .  p |
 5 | .  .  .  p  .  .  p  n |
 4 | .  .  .  P  .  .  .  . |
 3 | .  .  P  .  .  N  B  . |
 2 | P  P  .  N  B  P  P  P |
 1 | R  .  .  .  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r3k2r/1p1b1p2/1pnbp2p/3p2pn/3P4/2P2NB1/PP1NBPPP/R3R1K1 b kq - 1 14`

**Look and why**
- not checked by the program: You play Black.
- PIECES CHECKED: Tap the white bishop that your knight on h5 can take.
- PIECES CHECKED: It is the bishop on g3.
- PROVED: It also attacks your bishop on d6.
- not checked by the program: A knight and a bishop are worth about the same.
- not checked by the program: What does Black gain from this trade?
- not checked by the program: Nothing is won in points.
- not checked by the program: But Black's two bishops see both colours, and White's last bishop sees only one.

**Option Nxg3 (best)** Nxg3 hxg3 g4 Nh4 h5
- not checked by the program: Black gets the pair of bishops.
- PIECES CHECKED: Then the pawn on g4 pushes White's knight to the edge of the board.

**Option Bf4** Bf4 Bxf4 Nxf4 Bf1
- not checked by the program: Here Black trades a bishop for a bishop.
- not checked by the program: The game is about equal, and Black has only one bishop left.

**Option Be7** Be7 Bc7 Bd8 Bxd8 Kxd8
- PROVED: The bishop runs away, and White's bishop comes to c7.
- not checked by the program: After the next trade Black's king can no longer castle.

**Their answer** Nxg3 hxg3 g4 Nh4 h5 / Bf4 Bxf4 Nxf4 Bf1 / Be7 Bc7 Bd8 Bxd8 Kxd8
- not checked by the program: White takes back with a pawn.
- not checked by the program: Black gains space with the pawns on g4 and h5, and White's knight has few good squares.

```
   +------------------------+
 8 | r  .  .  .  r  .  k  . |
 7 | p  p  q  .  .  p  p  p |
 6 | .  .  p  p  .  b  n  . |
 5 | .  .  .  .  .  N  .  . |
 4 | .  .  P  B  P  n  .  . |
 3 | .  P  .  B  .  Q  .  P |
 2 | P  .  .  .  .  P  P  . |
 1 | .  .  R  .  R  .  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r3r1k1/ppq2ppp/2pp1bn1/5N2/2PBPn2/1P1B1Q1P/P4PP1/2R1R1K1 b - - 0 18`

**When it fails** Nxd3 Qxd3 Be5 Bxe5 / Bxd4 Nxd4 Ne5 Qxf4 Nxd3
- not checked by the program: You play Black.
- PIECES CHECKED: You could take the bishop on d3 with your knight.
- not checked by the program: But there is more.
- PIECES CHECKED: Tap the square where the knight on g6 would attack White's queen and that bishop at the same time.
- PROVED: From e5 the knight attacks f3 and d3.
- PIECES CHECKED: White's bishop on d4 guards that square, so Black takes this bishop first and then jumps in.

```
   +------------------------+
 8 | r  .  .  q  .  r  k  . |
 7 | p  p  p  n  .  p  b  p |
 6 | .  .  .  p  .  .  p  . |
 5 | .  N  .  P  p  .  .  . |
 4 | .  .  P  n  P  .  .  . |
 3 | .  .  .  .  B  B  .  P |
 2 | P  P  .  .  .  P  P  . |
 1 | R  .  .  Q  .  R  K  . |
   +------------------------+
     a  b  c  d  e  f  g  h
```
FEN `r2q1rk1/pppn1pbp/3p2p1/1N1Pp3/2PnP3/4BB1P/PP3PP1/R2Q1RK1 b - - 2 12`

**Your turn** Nxf3+
- not checked by the program: Black to move.
- PIECES CHECKED: Two white pieces attack your knight on d4.
- not checked by the program: Trade it for a bishop with check.
- PROVED: White's knight and dark-squared bishop both attacked d4.
- not checked by the program: Black trades with check, and White has only one bishop left.

Board facts proved (2: your turn, 3: when it fails): h5 guards g3; g3 guards d6; 2: b5 guards d4; 2: e3 guards d4; 2: d4 guards f3; 3: g6 guards e5; 3: d4 guards e5; 3: f4 guards d3; 3: f6 guards d4
