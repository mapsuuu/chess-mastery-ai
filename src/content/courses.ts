// Opening courses: what to do when the opponent plays something else, and what to do after the opening.
// A line is written like a normal game. Text in braces explains the move before it.
// scripts/check-courses.ts replays every line and lets Stockfish check every move.
import { OPENINGS, type Opening } from './openings.ts'

export type PhaseId = 1 | 2 | 3
export interface CourseLine { id: string; phase: PhaseId; name: string; moves: string[]; notes: Record<number, string>; plan: string }
export const PHASES: Record<PhaseId, { name: string; about: string }> = {
  1: { name: 'First moves', about: 'The main line, one move at a time.' },
  2: { name: 'If they play something else', about: 'The other moves you will meet, and your answer to each one.' },
  3: { name: 'Into the middlegame', about: 'The opening is over. This is the plan that follows.' },
}

/** `v` lines start at move one. `m` lines go on from the end of the main line. */
interface Raw { v: [name: string, line: string, plan: string][]; m: [name: string, line: string, plan: string][] }

const RAW: Record<string, Raw> = {
  'queens-gambit': {
    v: [
      ['They take the pawn and hold on to it', 'd4 d5 c4 dxc4 {Black takes. This is called the Queen\'s Gambit Accepted.} e3 {Your bishop on f1 now looks at c4. You will take the pawn back.} b5 {Black tries to keep the pawn. This is a mistake.} a4 {Hit the pawn that holds everything together.} c6 {This does not help. It is a mistake too.} axb5 {Open the a-file for your rook.} cxb5 {Black takes back. This is another mistake.} Qf3 {Your queen looks along the long diagonal at the rook on a8. It has no good way out.} Nc6 {Black gives a knight to save the rook.} Qxc6+ {You are a whole piece ahead.}', 'Do not hurry to win the pawn back. If Black clings to it, attack its support with a4.'],
      ['They take the pawn, then develop', 'd4 d5 c4 dxc4 e3 {Open the bishop\'s path to c4.} Nf6 Bxc4 {You have the pawn back, and your bishop is already active.} e6 Nf3 {Bring out the knight and get ready to castle.} c5 {Black attacks your centre.} O-O {King first. The centre can wait.} a6 Bb3 {Step back before b5 attacks your bishop with gain of time.} Nc6 Nc3', 'Use your extra space in the centre. The push e4 is your main idea.'],
      ['They protect with the c-pawn: the Slav', 'd4 d5 c4 c6 {Black protects d5 and keeps the c8-bishop free.} Nf3 Nf6 Nc3 {Another attacker on d5.} dxc4 {Now Black takes.} a4 {Stop b5, so Black cannot keep the pawn.} Bf5 e3 {Open the way for your bishop to take on c4.} e6 Bxc4 {The pawn is back.} Bb4 O-O {Your king is safe and your centre is healthy.}', 'Prepare e4. It takes space and pushes the bishop on f5 away.'],
      ['They hit back with c5: the Tarrasch', 'd4 d5 c4 e6 Nc3 c5 {Black wants active pieces and accepts a weak pawn.} cxd5 {Trade first. This gives Black a lonely pawn on d5.} exd5 Nf3 Nc6 g3 {The bishop will aim at d5 from g2.} Nf6 Bg2 {Now d5 is under pressure.} Be7 O-O O-O Bg5 {Attack the knight that protects d5.}', 'The pawn on d5 is your target. Put a piece in front of it on d4, then attack it.'],
      ['They push e5: the Albin Counter-Gambit', 'd4 d5 c4 e5 {Black gives a pawn for quick play.} dxe5 {Take it.} d4 {This pawn gets in your way.} Nf3 {Develop and attack d4. Do not play e3 here, it runs into a famous trap.} Nc6 g3 {Your bishop belongs on g2 in this line.} Be6 Nbd2 {This protects c4.} Qd7 Bg2 {You keep the extra pawn and get ready to castle.}', 'Castle, then push b4 or a3 on the queen\'s side. You are a pawn ahead.'],
      ['They bring out the knight: the Chigorin', 'd4 d5 c4 Nc6 {The knight blocks Black\'s own c-pawn.} Nc3 {Attack d5 again.} dxc4 Nf3 {Protect d4 before you do anything else.} Nf6 e4 {Now you own the centre.} Bg4 Be3 {Protect d4 once more. You will take c4 next.}', 'You have the big centre. Keep it protected and win the c4-pawn back with your bishop.'],
      ['They protect with the knight: the Marshall', 'd4 d5 c4 Nf6 {This looks natural but is not best.} cxd5 {Take. A knight must take back, and you can chase it.} Nxd5 Nf3 {Do not rush e4. First cover e5, so Black cannot strike there.} g6 e4 {Now chase the knight and take the whole centre.} Nb6 Nc3 Bg7 Be2 {Develop and castle next.}', 'Pawns on d4 and e4 give you space. Castle, and keep both pawns protected.'],
      ['They bring the bishop out early', 'd4 d5 c4 Bf5 {The bishop leaves b7 and d5 without help.} cxd5 {Take the centre pawn.} Bxb1 {Black must trade, or you simply keep a pawn.} Qa4+ {A check first! Your rook on b1 can wait one move.} c6 Rxb1 {Now take back the bishop.} Qxd5 Nf3 {You have two bishops and quick development. Your a2-pawn is protected by the queen.}', 'Play e3 and Bd3, castle, and use your two bishops.'],
      ['They copy you with c5', 'd4 d5 c4 c5 {Black copies you. The side that moves first gains from that.} cxd5 {Open the position while you are a move ahead.} Qxd5 {The queen comes out too early.} Nf3 {Protect d4 calmly.} cxd4 Nc3 {Attack the queen while you bring out a piece.} Qa5 Nxd4 {You took the pawn back, and your knight is strong in the centre.} Nf6 Nb3 {Hit the queen again.}', 'You are ahead in development. Bring your pieces out with threats against the queen.'],
      ['They do not play d5 at all', 'd4 Nf6 c4 g6 {This is the King\'s Indian. It is not a Queen\'s Gambit, but you will meet it often.} Nc3 Bg7 e4 {Black lets you have the centre, so take it.} d6 Nf3 O-O Be2 {Get ready to castle.} e5 {Black attacks your centre.} O-O {Do not worry about e5. If Black wins it, you win the pawn back with your knight.}', 'Use your space on the queen\'s side. The push c5 is the main idea.'],
    ],
    m: [
      ['The main plan: central play', 'Bd3 {The bishop looks at h7.} dxc4 {Black waited for your bishop to move.} Bxc4 {Take back.} Nd5 {Black wants to trade pieces, because the position is cramped.} Bxe7 {Trade once.} Qxe7 O-O {King safety before anything else.} Nxc3 Rxc3 {The rook takes back and stays on the half-open c-file.} e5 {Black frees the bishop on c8.} Bb3 {Step out of trouble and keep looking at f7.}', 'You are more active. Put your rooks on the open files and fight for d4 and e5.'],
    ],
  },
  italian: {
    v: [
      ['They attack e4: the Two Knights', 'e4 e5 Nf3 Nc6 Bc4 Nf6 {Black attacks your e4-pawn.} d3 {The calm answer. The pawn is protected and your bishop can develop.} Bc5 c3 {Prepare d4 for later, and give your bishop a home on c2.} d6 O-O {Your king is safe.} O-O Re1 {The rook supports e4.} a6 Bb3 {Step back before you are chased.}', 'Play h3, bring the b1-knight to f1 and g3, and prepare d4.'],
      ['They develop quietly: the Hungarian', 'e4 e5 Nf3 Nc6 Bc4 Be7 {Safe, but a little passive.} d4 {Black did not fight for the centre, so you take it.} d6 dxe5 {Open the position.} dxe5 Qxd8+ {Trade queens. Black must now lose the right to castle, or move the bishop back.} Bxd8 Nc3 {Develop. Your pieces are more active.} Nf6 Be3', 'You have the freer game. Put a rook on d1 and look for active squares.'],
      ['They play Nd4: do not be greedy', 'e4 e5 Nf3 Nc6 Bc4 Nd4 {This is a trap. The pawn on e5 looks free.} Nxd4 {Do not take on e5. Trade the knight instead.} exd4 O-O {Black has moved one knight twice and developed nothing.} d6 c3 {Attack the pawn on d4 and open the centre.}', 'You are ahead in development. Open the centre before Black castles.'],
      ['They copy with d6', 'e4 e5 Nf3 Nc6 Bc4 d6 {Solid, but the f8-bishop is now shut in.} c3 {Prepare d4.} Nf6 d3 {Protect e4 first.} Be7 O-O O-O Re1', 'Play h3 and Nbd2, then bring the knight to f1 and g3.'],
    ],
    m: [
      ['The slow plan with d4', 'Re1 {The rook gets ready to support d4 and e4.} a6 Bb3 {Give the bishop a safe square before it is chased.} Ba7 h3 {Stop a bishop from coming to g4 and pinning your knight.} h6 Nbd2 {This knight is going to f1, and then to g3.} Re8 Nf1 {Halfway there.} Be6 Bc2 {Avoid the trade and support e4.} d5', 'Bring the knight to g3. Then look at d4, or at an attack near the enemy king.'],
    ],
  },
  'ruy-lopez': {
    v: [
      ['They attack e4: the Berlin', 'e4 e5 Nf3 Nc6 Bb5 Nf6 {Black attacks e4 at once.} O-O {You can castle and let Black take.} Nxe4 Re1 {Attack the knight. You will win the pawn back.} Nd6 Nxe5 {The pawn is back.} Be7 Bf1 {The bishop steps back to a safe square.} Nxe5 Rxe5 {Your rook is active on the open file.} O-O d4', 'You have an open e-file and a simple position. Develop with c3 and Bf4.'],
      ['They protect with d6: the Steinitz', 'e4 e5 Nf3 Nc6 Bb5 d6 {Black protects e5, but the knight on c6 is now pinned.} d4 {Strike in the centre at once.} Bd7 Nc3 {Develop and support e4.} Nf6 O-O Be7 Re1 {Now e4 is well protected, and e5 is under pressure.}', 'You have more space. Keep the tension in the centre and develop everything.'],
      ['They take with the bishop pawn first: f5', 'e4 e5 Nf3 Nc6 Bb5 f5 {This is the Schliemann. It is sharp and risky.} d3 {The calm answer. Your centre stays firm.} fxe4 dxe4 Nf6 O-O {Your king is safe. Black\'s is not.} Bc5 Nc3', 'Black\'s king has lost a protecting pawn. Develop fast and open lines.'],
      ['They play Bc5: the Classical', 'e4 e5 Nf3 Nc6 Bb5 Bc5 c3 {Prepare d4 with gain of time on the bishop.} Nf6 d4 {Take the centre.} exd4 e5 {Push the knight away.} Ne4 O-O {Do not hurry to take d4 back. King first.} d5 cxd4', 'Your pawn on e5 takes squares away from Black. Attack the knight on e4.'],
    ],
    m: [
      ['The Spanish plan: d4 and the knight tour', 'h3 {Stop a bishop from pinning your knight on g4.} Na5 {Black chases your bishop.} Bc2 {It waits here and supports e4.} c5 d4 {The move you prepared with c3 and h3.} Qc7 Nbd2 {The knight starts its tour: f1, then g3.} cxd4 cxd4', 'Bring the knight to f1 and g3. From there it looks at f5, near the enemy king.'],
    ],
  },
  london: {
    v: [
      ['They attack b2 with the queen', 'd4 d5 Nf3 Nf6 Bf4 c5 e3 Qb6 {The queen looks at your b2-pawn.} Nc3 {You do not have to protect it. Taking it is dangerous for Black.} Qxb2 {Greedy.} Nb5 {Now your knight looks at c7, where it would attack king and rook.} Na6 a3 {The black queen has very few squares left.}', 'Black\'s queen is in trouble. Look for ways to close the door behind it.'],
      ['They trade bishops with Bd6', 'd4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 {Black offers a trade.} Bg3 {Let Black take. Then your h-file opens for the rook.} O-O Bd3 {The bishop looks at h7.} b6 Nbd2 {Get ready to jump to e5.} Bb7 Ne5 {A strong square for your knight.} c5 c3 {Protect d4.}', 'With a knight on e5, push f4 and attack on the king\'s side.'],
      ['They set up a King\'s Indian', 'd4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O Be2 {A modest square. Here the bishop is not blocked by the pawn on g6.} d6 h3 {Give your f4-bishop a safe square on h2.} Nbd7 O-O', 'Expect e5 from Black. Keep your centre firm with c3 or c4.'],
      ['They bring out their bishop too', 'd4 d5 Nf3 Nf6 Bf4 Bf5 {Black copies you.} e3 e6 Bd3 {Offer a trade. Black\'s best bishop goes away.} Bxd3 Qxd3 {Your queen takes a good central square.} c6 O-O Be7 Nbd2', 'Prepare the push e4 or c4. You are ready first.'],
    ],
    m: [
      ['Knight to e5, then attack', 'Bd3 {Your bishop looks at h7, near the king.} b6 Ne5 {A knight on e5 is the heart of the London.} Bb7 f4 {Now the knight cannot be pushed away easily.} Ne7 Qf3 {The queen joins the attack and also covers e4.}', 'Your pieces point at the king. Castle, then bring the rook or push g4.'],
    ],
  },
  scotch: {
    v: [
      ['They develop the bishop: the Classical', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 {Black attacks your knight.} Be3 {Protect it, and hide a small trick: a knight move would attack Black\'s bishop.} Qf6 {A second attack on d4.} c3 {Protect it a second time.} Nge7 Bc4 {Look at f7.} O-O O-O', 'You have more space in the centre. Develop with Nd2 and f4 ideas.'],
      ['They bring the queen out: Qh4', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 {Black attacks e4.} Nc3 {Protect e4 and develop.} Bb4 Be2 {King safety first. You can give the pawn.} Qxe4 Nb5 {Your knight looks at c7.} Bxc3+ bxc3 {The threat on c7 is still there.} Kd8 O-O {Black\'s king can no longer castle.}', 'You gave a pawn. In return Black\'s king is stuck in the centre, so open lines.'],
      ['They check with the bishop', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bb4+ c3 {Block the check and attack the bishop.} Bc5 Be3 {Protect d4 and develop.} Bb6 Bc4 Nf6 O-O', 'You gained time. Your centre is strong and your king is safe.'],
      ['They do not take and play d6', 'e4 e5 Nf3 Nc6 d4 d6 dxe5 {Trade, because Black has lost time.} Nxe5 {Taking with the pawn would lose the right to castle.} Nxe5 dxe5 Qxd8+ {Now the black king must take.} Kxd8 Bc4 {Attack f7.} Be6 Bxe6 {Black gets weak doubled pawns.} fxe6 Be3', 'Black\'s pawns on e5 and e6 are weak. Trade pieces and attack them.'],
    ],
    m: [
      ['Open files and active bishops', 'Nc3 {Develop and attack d5.} O-O Bg5 {Put pressure on the knight that protects d5.} c6 Qf3 {The queen eyes f6.} h6 Bf4 {Keep the bishop.} Bd6 Rfe1 {The rook takes the open file.}', 'Use the e-file and watch the black king. Black\'s centre pawns can become targets.'],
    ],
  },
  vienna: {
    v: [
      ['They take the pawn: the Vienna Gambit', 'e4 e5 Nc3 Nf6 f4 exf4 {This is a mistake here.} e5 {Push the knight back.} Ng8 {It has to go home.} Nf3 {Stop the check on h4 and develop.} d6 d4 {You own the centre.} dxe5 Qe2 {Protect e5\'s square and get ready to take back.} Be7 Qxe5', 'You are far ahead in development. Take the pawn on f4 and castle.'],
      ['They develop the other knight', 'e4 e5 Nc3 Nc6 Bc4 {Look at f7.} Nf6 d3 {A calm, strong setup.} Bc5 Bg5 {Pin the knight on f6.} h6 Be3 {Offer a trade. It would open the f-file for you.} d6 Qd2', 'You can castle on either side. The push f4 opens lines for an attack.'],
      ['They play Bc5', 'e4 e5 Nc3 Bc5 Nf3 {Attack e5 and stop queen checks.} d6 d4 {Strike in the centre.} exd4 Nxd4 {Your knight stands well here.} Nf6 Be2 {Prepare to castle.} O-O O-O', 'You have more space. Bring your bishop out and place a rook on e1.'],
      ['They play d6', 'e4 e5 Nc3 Nf6 f4 d6 {Safe, but passive.} Nf3 {Develop and add pressure on e5.} Nc6 Bb5 {Pin the knight that protects e5.} Bd7 d3 {Protect e4.} exf4 Bxf4 {Your bishop comes out with a gain of time.} Be7 O-O', 'Your rook on f1 has an open road. Attack on the king\'s side.'],
    ],
    m: [
      ['Take the knight and use your space', 'exf6 {Take in passing, the special pawn rule. Otherwise the knight stays strong on e4.} Bxf6 O-O {King safety first.} Nc6 Nxe4 {Remove the strong knight.} dxe4 Bxe4 {You win a pawn for the moment.} Nxd4 Ng5 {Your knight, bishop and queen all look at the black king.}', 'Open position, open files. Look at every check and capture near the king.'],
    ],
  },
  'four-knights': {
    v: [
      ['They push the knight forward: Nd4', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Nd4 {The Rubinstein. Black attacks your bishop.} Nxd4 {The simple answer.} exd4 e5 {Attack the knight on f6.} dxc3 exf6 {Both sides take.} Qxf6 dxc3 {Take back. Your bishops are free now.} Qe5+ Qe2 {Offer to trade queens.}', 'The position is equal and simple. Develop the c1-bishop and castle.'],
      ['They take on e4', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bd6 {An odd move that blocks the d-pawn.} d3 {Protect e4 and open your bishop.} O-O Bg5 {Pin the knight on f6.} h6 Bh4 {Keep the pin.} Re8 O-O', 'Black\'s pieces are a little tangled. Put a knight on d5.'],
      ['They play Bc5', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bc5 O-O {Castle first.} O-O Nxe5 {You can take, because of a fork that comes next.} Nxe5 d4 {This pawn attacks the bishop and the knight at once. You win the piece back.} Bd6 f4 {Push the knight away with gain of space.} Nc6 e5', 'You have a big pawn centre. Keep pushing it with care.'],
      ['They play g6 on move three', 'e4 e5 Nf3 Nc6 Nc3 g6 d4 {Open the centre before Black is ready.} exd4 Nxd4 Bg7 Be3 {Protect the knight on d4.} Nf6 Be2 O-O O-O', 'You have more space. The knight on d4 is strong, so keep it protected.'],
    ],
    m: [
      ['Two bishops and a rook on e1', 'Re1 {Support e4, so your centre can move.} Nd8 {Black\'s knight goes to e6 to chase your bishop.} d4 {Take space in the centre.} Ne6 Bc1 {The bishop goes home for a moment. It is safe there and will come back.} c5', 'You have two bishops. Keep the centre strong and wait for lines to open.'],
    ],
  },
  english: {
    v: [
      ['They copy you: the Symmetrical', 'c4 c5 Nf3 Nf6 Nc3 Nc6 g3 {Your bishop goes to g2 and looks through the centre.} g6 Bg2 Bg7 O-O O-O d4 {You break the symmetry first.} cxd4 Nxd4', 'Your bishop on g2 is strong. You have a little more space.'],
      ['They play e6 and d5', 'c4 e6 Nf3 d5 g3 {A calm setup.} Nf6 Bg2 Be7 O-O O-O b3 {Protect c4 and prepare a second long bishop.} c5 Bb2', 'Two long bishops look at the centre. Prepare e3 and d4 or d3.'],
      ['They play g6', 'c4 g6 Nc3 Bg7 g3 {Bishop against bishop on the long diagonal.} d6 Bg2 e5 d3 {Open the way for your other bishop.} Nf6 Nf3 O-O O-O', 'Push on the queen\'s side with Rb1 and b4.'],
      ['They attack early with e4', 'c4 e5 Nc3 Nf6 Nf3 e4 {The pawn attacks your knight, but it goes far from home.} Ng5 {Attack the pawn at once.} b5 {A wild gift.} d3 {Do not grab. Break the pawn chain and open your bishop.} exd3 cxb5 {Now take the pawn.} h6 Nf3', 'You have an extra pawn in the centre area. Take back on d3 and develop.'],
    ],
    m: [
      ['Queen\'s side pressure', 'd3 {Open the way for your bishop.} O-O a3 {Prepare b4.} Be6 b4 {Gain space on the queen\'s side.} f5 Be3 {Look at the knight on b6.} Bf6 Rc1 {The rook goes to the half-open c-file.}', 'Use the c-file and the square c5. A knight there would be strong.'],
    ],
  },
  catalan: {
    v: [
      ['They keep the centre closed', 'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O Nbd7 {Solid.} Qc2 {Support e4 and protect c4.} c6 Nbd2 {Another helper for e4.} b6 e4 {The break you prepared.} Bb7 e5 {Take space and push the knight away.}', 'You have space on the king\'s side. Black\'s bishop on b7 is shut in.'],
      ['They take at once', 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4 {Black takes early.} Nf3 {Develop. The pawn will come back.} a6 O-O {Black wants to protect c4 with b5.} Nc6 e3 {Protect d4.} Bd7 Qe2 {Attack c4 a second time.} Bd6 Qxc4', 'The pawn is back, and your bishop on g2 rules the long diagonal.'],
      ['They check with the bishop', 'd4 Nf6 c4 e6 g3 Bb4+ Bd2 {Block with the bishop. You develop.} Be7 {Black wants your bishop on a worse square.} Bg2 d5 Nf3 O-O O-O c6 Qc2', 'Play Rd1 and prepare e4. Your space is worth more than Black\'s trick.'],
      ['They play c5', 'd4 Nf6 c4 e6 g3 c5 d5 {Take space.} exd5 cxd5 d6 Nc3 {Protect d5.} g6 Bg2 Bg7 Nf3 O-O O-O', 'You have more pawns in the centre. Prepare e4 and later e5.'],
    ],
    m: [
      ['Press on the long diagonal', 'Bd2 {Prepare Ba5 or a rook on c1.} Be4 {Black attacks your queen.} Qc1 {A quiet safe square that still sees the c-file.} Bb7 Bf4 {Look at c7.} Bd6 Nbd2 {Develop the last knight.}', 'The c7-pawn is behind the others. Attack it on the open c-file.'],
    ],
  },
  'kings-gambit': {
    v: [
      ['They hit back: the Falkbeer', 'e4 e5 f4 d5 {Black does not take. Black attacks.} exd5 {Take this pawn. Taking e5 would be a big mistake, because of a queen check on h4.} e4 d3 {Attack the pawn on e4 at once.} Nf6 dxe4 Nxe4 Nf3 {Stop the queen check on h4.} Bc5 Qe2 {Attack the knight.}', 'Remove the strong knight on e4, then castle on the queen\'s side.'],
      ['They decline with the bishop', 'e4 e5 f4 Bc5 {The bishop stops you from castling.} Nf3 {Do not take e5 now. The queen check on h4 would hurt.} d6 c3 {Prepare d4 to push the bishop away.} Nf6 d4 {Gain space with time.} exd4 cxd4 Bb4+ Bd2 {Block the check and offer a trade.} Bxd2+ Nbxd2 {Take back and develop. This also protects e4.}', 'You have a big centre. Protect it, develop with Bd3 and castle.'],
      ['They protect with d6: the Fischer Defence', 'e4 e5 f4 exf4 Nf3 d6 {Bobby Fischer liked this move.} d4 {Take the centre.} g5 h4 {Break the pawn chain at once.} g4 Ng1 {It looks strange, but the pawns on f4 and g4 are now weak.} Bh6 Nc3', 'Win back the f4-pawn. Your centre is strong.'],
      ['They strike with d5', 'e4 e5 f4 exf4 Nf3 d5 {The modern answer.} exd5 Nf6 Bc4 {Protect d5.} Nxd5 O-O {King first. Your rook looks down the f-file.} Be7 Bxd5 {Trade to win time.} Qxd5 Nc3 {Attack the queen.} Qd8 d4', 'You gave a pawn for quick development. Take on f4 and use the open file.'],
    ],
    m: [
      ['Open the f-file', 'd4 {Take the centre and attack f4.} Nh5 {Black holds the pawn.} O-O {Your rook looks at f4.} Qxh4 Qe1 {Offer a queen trade. Black\'s king is still in the centre.} Qxe1 Rxe1 {Now the rook looks at the king on e8.} O-O', 'You are a pawn behind, but your pieces are active. Look at the pawns on f4 and g4.'],
    ],
  },
  sicilian: {
    v: [
      ['They play c3: the Alapin', 'e4 c5 c3 {White wants d4 with a second pawn behind it.} Nf6 {Attack e4 at once, before White is ready.} e5 Nd5 {A good central square.} d4 cxd4 {Trade once.} Nf3 Nc6 cxd4 d6 {Attack the pawn on e5.} Bc4 Nb6 {Move away and attack the bishop.}', 'White\'s centre is a target. Attack d4 and e5 with your pieces.'],
      ['They keep it closed', 'e4 c5 Nc3 Nc6 {Watch d4.} g3 g6 {Your bishop goes to g7 and looks at d4 too.} Bg2 Bg7 d3 d6 Be3 e5 {Take firm control of d4.} Qd2 Nge7', 'White attacks on the king\'s side. You push b5 and b4 on the queen\'s side.'],
      ['They check on b5: the Moscow', 'e4 c5 Nf3 d6 Bb5+ Bd7 {Block and offer a trade.} Bxd7+ Qxd7 {Take back with the queen and develop.} O-O Nc6 c3 Nf6 Re1 e6 {Solid. Your bishop goes to e7.} d4 cxd4 cxd4 d5 {Stop White\'s centre.}', 'Trading the bishops solved your problems. Finish development and castle.'],
      ['They give a pawn: the Smith-Morra', 'e4 c5 d4 cxd4 c3 {White gives a pawn for speed.} dxc3 {Take it.} Nxc3 Nc6 Nf3 d6 {Stop the push e5.} Bc4 e6 {Close the bishop\'s diagonal to f7.} O-O Nf6 Qe2 Be7 {Now you are ready to castle.}', 'You are a pawn ahead. Castle, stay careful, and trade pieces.'],
      ['They attack fast: the English Attack', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 {White plans f3, Qd2 and a pawn storm.} e5 {Push the knight away from the centre.} Nb3 Be6 {Watch d5 and develop.} f3 Be7 Qd2 O-O O-O-O Nbd7', 'Both kings are on different sides. Push b5 and b4 before White\'s pawns arrive.'],
    ],
    m: [
      ['Queen\'s side counterplay', 'O-O O-O {Both kings are safe.} Kh1 Nc6 {The knight watches d4.} f3 Be6 {Guard d5, the square in front of your weak pawn.} Nd5 a5 {Gain space and think about a4, to push the knight on b3.} Be3 a4', 'Use the c-file and the a-pawn. Keep d5 under control.'],
    ],
  },
  dragon: {
    v: [
      ['They develop quietly: the Classical', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2 Bg7 {Your dragon bishop looks down the long diagonal.} O-O O-O {Safe king.} Be3 Nc6 {Attack d4 with a second piece.} Nb3 Be6 {Develop and look at c4.} f4 Rc8 {The half-open c-file belongs to you.}', 'Put a knight on c4 or a5, and press on the c-file.'],
      ['They castle long and attack', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O d5 {Hit back in the centre at once. An attack on the side is answered in the centre.} exd5 Nxd5 {Your pieces wake up.} Nxc6 bxc6 {The b-file is open, and it points at the white king.} Bd4 e5 {Attack the bishop.}', 'Use the b-file against the white king. Every move counts here.'],
      ['They bring the bishop to c4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Bc4 Bg7 O-O O-O Bb3 {The bishop looks at f7.} Nc6 Be3 Na5 {Attack the bishop. You can take it when you like.} f4 {This is a mistake. The bishop on e3 has lost its support.} Ng4 {Jump in and attack the bishop on e3.}', 'You will win one of the two white bishops. Your bishop on g7 then has no rival.'],
      ['They play it closed', 'e4 c5 Nc3 d6 g3 Nc6 Bg2 g6 d3 Bg7 {The dragon bishop works here too.} f4 e6 {Keep the f-pawn from running.} Nf3 Nge7 {Leave the diagonal of the g7-bishop open.} O-O O-O', 'Push b5 with help from your rook on b8.'],
    ],
    m: [
      ['Race: their pawns, your c-file', 'Bc4 Bd7 {Free the c8-square for your rook.} O-O-O Rc8 {The rook looks at the king on c1.} Bb3 Nxd4 {Trade the strong knight.} Bxd4 b5 {Your pawns run at the king too.} h4 a5', 'Be fast. Push a4 and b4, and use the c-file. Do not wait.'],
    ],
  },
  french: {
    v: [
      ['They trade pawns: the Exchange', 'e4 e6 d4 d5 exd5 exd5 {Your c8-bishop is free now.} Nf3 Nf6 Bd3 Bd6 {Mirror the good squares.} O-O O-O Bg5 Bg4 {Pin their knight too.} Nbd2 Nbd7', 'The position is equal. Use the e-file with your rooks.'],
      ['They protect with the knight on d2', 'e4 e6 d4 d5 Nd2 c5 {Attack the centre at once.} exd5 exd5 {You get an open game.} Ngf3 Nc6 Bb5 Bd6 dxc5 Bxc5 {Your bishop is active.} O-O Ne7 Nb3 Bd6', 'You may get a lonely pawn on d5. In return your pieces are active.'],
      ['They play Nc3', 'e4 e6 d4 d5 Nc3 Nf6 {Attack e4.} Bg5 {White pins your knight.} dxe4 {The simple way. The pressure is gone.} Nxe4 Be7 {Break the pin.} Bxf6 Bxf6 {You have two bishops.} Nf3 O-O Qd2 Nd7', 'Prepare b6 and Bb7, or strike with c5.'],
      ['They push and defend with f4', 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 {Step back. You will attack the pawn chain.} f4 c5 {Hit the base of the chain.} Nf3 Nc6 Be3 cxd4 Nxd4 Bc5 {Attack d4 with more pieces.} Qd2 O-O', 'Attack on the queen\'s side with a6 and b5.'],
    ],
    m: [
      ['Attack the base of the chain', 'b4 cxd4 {Open the c-file before White is ready.} cxd4 Nf5 {Attack d4. White must protect it.} Bb2 Bd7 {Develop, and prepare a rook on c8.} g4 {White chases your knight.} Nfe7 {Step back. The pawns in front of the white king have moved forward.} Nc3', 'White\'s pawn on d4 needs help all game. Put a rook on c8 and aim a knight at c4.'],
    ],
  },
  'caro-kann': {
    v: [
      ['They push e5: the Advance', 'e4 c6 d4 d5 e5 Bf5 {Bring the bishop out before you close the door with e6.} Nf3 e6 Be2 c5 {Attack the base of the pawn chain.} Be3 cxd4 Nxd4 Ne7 {Protect the bishop and leave c6 for the other knight.} O-O Nbc6', 'Put pressure on d4 and e5. Finish development and castle.'],
      ['They trade pawns: the Exchange', 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 {Attack d4.} c3 Nf6 Bf4 Bg4 {Active, and it attacks the queen.} Qb3 Qd7 {Protect b7 and keep everything together.} Nd2 e6 Ngf3', 'Push b5 and b4 later. This attack with fewer pawns is called the minority attack.'],
      ['They attack with c4: the Panov', 'e4 c6 d4 d5 exd5 cxd5 c4 {White wants open lines.} Nf6 {Protect d5.} Nc3 e6 {Solid.} Nf3 Bb4 {Pin the knight that attacks d5.} cxd5 Nxd5 {Take with the knight, so d4 stays weak.} Bd2 Nc6 Bd3 O-O', 'White\'s pawn on d4 stands alone. Block it and attack it.'],
      ['They play both knights', 'e4 c6 Nf3 d5 Nc3 Bg4 {Pin the knight.} h3 Bxf3 {Give the bishop. Your pawns will be very solid.} Qxf3 e6 d4 Nf6 Bd3 dxe4 Nxe4 Nxe4 {Trade. A solid position likes trades.} Qxe4 Nd7', 'You have no weak pawns. Play Nf6 with gain of time on the queen.'],
    ],
    m: [
      ['Solid play, then c5', 'h5 Bh7 {The bishop keeps its strong diagonal.} Bd3 Bxd3 {Trade. White\'s attacking bishop goes away.} Qxd3 e6 {Now your position has no holes.} Bd2 Ngf6 O-O-O Be7 Kb1 O-O', 'White may attack with g4. You answer with c5 in the centre.'],
    ],
  },
  scandinavian: {
    v: [
      ['They do not take and push e5', 'e4 d5 e5 {The pawn runs past.} c5 {Take space in the centre.} Nf3 Nc6 {Attack e5.} Bb5 Bg4 {Bring the bishop out before e6.} h3 Bxf3 Qxf3 e6', 'This is like a French Defense, but without your bad bishop. Attack e5 and d4.'],
      ['They develop first, then d4', 'e4 d5 exd5 Qxd5 Nf3 Bg4 {No knight attacks your queen, so develop.} Be2 Nc6 {Look at d4.} d4 O-O-O {Your rook joins on the d-file at once.} Be3 Qf5 {A more active square for the queen.} O-O Nf6', 'You castled on different sides. Look for activity on the d-file.'],
      ['They attack your queen with a bishop', 'e4 d5 exd5 Qxd5 Nc3 Qa5 Bc4 Nf6 Nf3 c6 {Give the queen a way back.} d3 Bf5 {The bishop is outside the pawn chain.} Bd2 Qc7 {Step out of the hidden attack from the bishop on d2.} O-O e6 {Open the way for your last bishop.} Re1 Be7', 'Your queen is safe and your pawns are solid. Castle, then bring your last knight to d7.'],
      ['They push the b-pawn', 'e4 d5 exd5 Qxd5 Nc3 Qa5 b4 {A pawn gift to open lines.} Qxb4 {You can take it.} Rb1 Qd6 {Bring the queen back to safety.} Nf3 Nf6 d4 a6 {Keep a knight away from b5.}', 'You are a pawn ahead. Develop calmly and castle.'],
    ],
    m: [
      ['Safe setup and the queen steps back', 'Bd2 e6 {Your pawn wall is solid, and your bishop is already outside.} Nd5 Qd8 {The hidden attack on your queen is over.} Nxf6+ Qxf6 {Take back and develop at once.} Qe2 Nd7 O-O-O Bg4 {Pin the knight on f3 against the queen.}', 'Your position is firm. Castle on the queen\'s side, and bring your last bishop out.'],
    ],
  },
  petrov: {
    v: [
      ['They strike with d4', 'e4 e5 Nf3 Nf6 d4 {The Modern Attack.} Nxe4 {Take the pawn.} Bd3 d5 {Protect your knight.} Nxe5 Nd7 {Challenge the strong knight.} Nxd7 Bxd7 {Develop while you take back.} O-O Bd6 c4 c6', 'Equal and active. Castle, and look at h2.'],
      ['They play Nc3', 'e4 e5 Nf3 Nf6 Nc3 Nc6 {Protect e5. This is now a Four Knights Game.} Bb5 Bb4 {Mirror.} O-O O-O d3 d6 {Solid and equal.}', 'Copy the good ideas, but watch for a pin on g5.'],
      ['They trade queens early', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Qe2 {White wants a quiet game.} Qe7 {Protect the knight.} d3 Nf6 Bg5 Qxe2+ {Trade queens and avoid trouble.} Bxe2 Be7 Nc3 c6', 'Calm and equal. Develop and castle.'],
      ['They sacrifice on f7: the Cochrane', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nxf7 {White gives a knight for two pawns and an attack.} Kxf7 {Take it.} d4 g6 {Make a safe home on g7 for your king.} Nc3 Kg7 {The king is safe here.} Bc4 Nc6', 'You are ahead in material. Stay calm, bring the pieces out and trade.'],
    ],
    m: [
      ['Fight for e4', 'c4 Nb4 {Attack the bishop on d3.} Be2 O-O {King first.} Nc3 Bf5 {Protect e4 and develop.} a3 Nxc3 {Trade before you are chased.} bxc3 Nc6 {Back to a useful square.} Re1 Re8', 'Fight for the open e-file. White\'s c-pawns can become targets.'],
    ],
  },
  pirc: {
    v: [
      ['They push three pawns: the Austrian', 'e4 d6 d4 Nf6 Nc3 g6 f4 {White takes a lot of space.} Bg7 Nf3 O-O {Castle first, then strike.} Bd3 Na6 {This knight supports c5.} O-O c5 {Now attack the big centre.} d5 Bg4', 'White has space. Attack it with c5, e6 and pressure on the diagonal.'],
      ['They plan to trade your bishop', 'e4 d6 d4 Nf6 Nc3 g6 Be3 {White prepares Qd2 and Bh6.} c6 {Prepare b5. Wait with castling.} Qd2 b5 {Gain space and look at the knight on c3.} Bd3 Nbd7 Nf3 e5', 'Do not castle into an attack. Play on the queen\'s side and in the centre first.'],
      ['They bring the bishop to c4', 'e4 d6 d4 Nf6 Nc3 g6 Bc4 Bg7 Qe2 Nc6 {Attack d4.} e5 Nxd4 {Hit the queen while you take the pawn.} exf6 Nxe2 {You win the queen.} fxg7 Rg8 {Save the rook.} Ngxe2 Rxg7', 'You have a queen and two pawns for three pieces. Keep your king safe and trade.'],
      ['They play a safe setup with c3', 'e4 d6 d4 Nf6 Bd3 {White protects with the bishop.} e5 {Strike in the centre at once.} c3 Nbd7 Nf3 Be7 {Here the bishop is fine on e7.} O-O O-O Re1 c6', 'You have a solid centre. Bring your queen to c7 and a rook to e8.'],
    ],
    m: [
      ['Strike with e5 or b5', 'a4 {White stops b5.} Nbd7 {Support the push e5.} Re1 e5 {Strike in the centre.} dxe5 dxe5 Qd6 Re8 {Get the rook out of the queen\'s sight.} Bc4 Qe7', 'The centre is stable. Bring the d7-knight to b6 or c5.'],
    ],
  },
  'kings-indian': {
    v: [
      ['They copy your bishop: the Fianchetto', 'd4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 {Support e5.} Nc3 e5 {The key push.} e4 c6 {Give the queen a road and cover d5.} h3 Re8', 'Put pressure on e4 with your rook and a knight on c5.'],
      ['They build a wall with f3: the Sämisch', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 {Strike at d4. It even offers a pawn.} Nge2 Nc6 {More pressure on d4.} d5 Ne5 {A strong square for your knight.} Ng3 h5', 'Your knight on e5 is strong. Attack with h4, or break with e6.'],
      ['They attack with four pawns', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {A huge centre, but it can become weak.} O-O Nf3 c5 {Attack it at once.} d5 e6 {Hit it again.} Be2 exd5 cxd5 Re8 {Press on the pawn on e4.}', 'A big centre needs a lot of protection. Attack e4 again and again.'],
      ['They play a quiet London', 'd4 Nf6 Nf3 g6 Bf4 Bg7 e3 d6 {Take away e5 from the bishop.} Be2 O-O O-O Nbd7 {Support e5.} h3 b6 {A second long bishop.} c3 Bb7', 'Prepare e5 when it attacks the bishop on f4.'],
    ],
    m: [
      ['The pawn storm: f5', 'Ne1 Nd7 {Free the f-pawn.} Nd3 f5 {The attack begins.} Bd2 Nf6 {Attack e4.} f3 f4 {Close the centre and take space near the king.} c5 g5 {The next pawn runs.}', 'White plays on the queen\'s side. You attack the king with g5, Ng6, h5 and g4.'],
    ],
  },
  nimzo: {
    v: [
      ['They protect with the queen: the Classical', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 {White does not want doubled pawns.} O-O a3 Bxc3+ {Trade. You are far ahead in development.} Qxc3 d5 {Now take your share of the centre.} Nf3 dxc4 Qxc4 b6 {Prepare a bishop on b7 or a6.} Bg5 Ba6', 'White has two bishops, but you develop faster. Open lines quickly.'],
      ['They ask with a3: the Sämisch', 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ {White gets doubled pawns on the c-file.} bxc3 c5 {Fix the pawns so they cannot move.} e3 Nc6 Bd3 O-O Ne2 b6 {The bishop goes to a6 and attacks c4.} O-O Ba6', 'The pawn on c4 is your target. Attack it with Ba6 and Na5.'],
      ['They play Nf3', 'd4 Nf6 c4 e6 Nc3 Bb4 Nf3 b6 {A second bishop will watch e4.} Bg5 Bb7 e3 h6 Bh4 Bxc3+ {Give White doubled pawns.} bxc3 d6 {A solid dark-square wall.} Bd3 Nbd7', 'Keep e4 under control. White\'s doubled pawns are slow.'],
      ['They avoid it with Nf3 first', 'd4 Nf6 c4 e6 Nf3 {No knight on c3, so no pin.} d5 {Go into a Queen\'s Gambit Declined.} Nc3 Be7 Bg5 h6 Bh4 O-O e3 b6 {Prepare the bishop for b7.}', 'Solid and safe. Trade a pair of pieces with Ne4 later.'],
    ],
    m: [
      ['Trade, then attack the centre', 'a3 Bxc3 {Trade for the knight.} bxc3 dxc4 {White must take with the bishop.} Bxc4 Qc7 {The queen supports the push e5.} Bd3 e5 {Strike in the centre.} Qc2 Re8', 'Push e4 when you can, or press on the pawns on c3 and d4.'],
    ],
  },
  qgd: {
    v: [
      ['They trade pawns: the Exchange', 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 {Your c8-bishop is free.} Bg5 Be7 {Break the pin.} e3 c6 {Make d5 rock solid.} Bd3 Nbd7 Qc2 O-O Nf3 Re8 {The rook takes the half-open e-file.}', 'White will push b4 and b5. You put a knight on e4 and play on the king\'s side.'],
      ['They play Bf4', 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 Bf4 O-O e3 c5 {Strike before White is ready.} dxc5 Bxc5 {Your bishop is active.} Qc2 Nc6 a3 Qa5 {Active queen. It looks at the knight on c3.}', 'Trade in the centre and use your active pieces.'],
      ['They play the Catalan with g3', 'd4 d5 c4 e6 Nf3 Nf6 g3 Be7 Bg2 O-O O-O dxc4 {Take while it is awkward for White to take back.} Qc2 a6 {Threaten to hold the pawn with b5.} Qxc4 b5 {Gain time on the queen.} Qc2 Bb7 {Challenge the strong white bishop.}', 'Play c5 as soon as you can. It solves all your problems.'],
      ['They play a quiet Colle', 'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 {Fight for the centre.} c3 Nc6 Nbd2 Bd6 {Watch e5.} O-O O-O dxc5 Bxc5 e4 Qc7', 'Ready for e4. Your pieces cover the centre well.'],
    ],
    m: [
      ['The Tartakower plan', 'cxd5 Nxd5 {Trade pieces, because it makes your position easier.} Bxe7 Qxe7 {Your queen is active.} Nxd5 exd5 {A healthy pawn in the centre.} Rc1 Be6 {A useful bishop here.} Qa4 c5 {Take space.}', 'Your pawns on c5 and d5 take space. Put rooks behind them.'],
    ],
  },
  slav: {
    v: [
      ['They trade pawns: the Exchange', 'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 {Mirror the good squares.} Bf4 Bf5 {Both bishops are outside.} e3 e6 Bd3 Bxd3 {Trade the active bishop.} Qxd3 Bd6 {Offer another trade.}', 'Equal and safe. Use the open c-file with a rook.'],
      ['They protect c4 with e3', 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 {Bring the bishop out before you play e6.} Nc3 e6 Nh4 {White chases your bishop.} Bg6 {Let White take. You get an open h-file.} Nxg6 hxg6 Bd3 Nbd7', 'Your position is very solid. The open h-file helps your rook.'],
      ['They attack b7 with the queen', 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 cxd5 cxd5 Qb3 {The queen looks at b7.} Qc7 {Protect b7 and take the open c-file.} Bd2 e6 Bb5+ Nc6 {Block. Everything is protected.}', 'Do not panic about b7. Finish development and castle.'],
      ['They give a pawn with e4', 'd4 d5 c4 c6 Nc3 Nf6 e4 {Sharp, but not dangerous.} dxe4 {Take.} f3 exf3 Nxf3 Bf5 {Develop before White opens lines.} Bd3 Bxd3 {Trade. White\'s attack gets weaker.} Qxd3 e6 {Open the way for your last bishop.} O-O Be7', 'You are a pawn ahead. Castle, and trade pieces.'],
    ],
    m: [
      ['Hold e4', 'O-O O-O {Both kings are safe.} Nh4 {White wants your bishop.} Bg4 {Attack the queen first.} f3 Nd5 {A nice trick. The white knight on h4 is in danger from your queen.} fxg4 Qxh4 {You win the piece back.}', 'Your queen is active. Bring your last knight to d7.'],
    ],
  },
  dutch: {
    v: [
      ['They give a pawn: the Staunton', 'd4 f5 e4 fxe4 {Take it.} Nc3 Nf6 {Protect e4.} Bg5 Nc6 {Attack d4. Do not try to hold e4 at any price.} d5 Ne5 {A strong central square.} Qd4 Nf7 {Attack the bishop on g5.} Bxf6 exf6 Nxe4 Be7', 'White has the pawn back. Castle quickly, and you are fine.'],
      ['They attack with Bg5', 'd4 f5 Bg5 g6 {Prepare Bg7. Do not play Nf6 at once.} Nc3 Bg7 e4 fxe4 Nxe4 d5 {Take the centre and chase the knight.} Nc5 b6 {Chase it again.} Nb3 Nh6', 'You gained time on the knight. Castle and develop.'],
      ['They develop with Nc3', 'd4 f5 Nc3 d5 {Stop e4.} Bg5 g6 e3 Bg7 h4 Be6 {Protect d5 and develop.} Nf3 Nd7', 'Your grip on e4 is firm. Bring a knight there.'],
      ['They play c4 and Nc3', 'd4 f5 c4 Nf6 Nc3 g6 {The Leningrad setup again.} Nf3 Bg7 e3 O-O Be2 d6 O-O e5 {The push you want.}', 'You reached your plan. Push e4 or attack on the king\'s side.'],
    ],
    m: [
      ['Push e5 with the queen on e8', 'Nc3 Qe8 {The queen supports e5 and can go to h5.} d5 {White stops e5 for now.} a5 {Stop White\'s pawns on the queen\'s side.} Nd4 Na6 {The knight goes to c5.} e4 fxe4 Nxe4 Nxe4 Bxe4 Bh3 {Attack the rook.}', 'Use the open f-file. Your knight belongs on c5.'],
    ],
  },
}

/** "d4 d5 {text} c4" becomes moves plus notes. Notes use the move number in the list, starting at 1. */
export function readLine(text: string): { moves: string[]; notes: Record<number, string> } {
  const moves: string[] = []; const notes: Record<number, string> = {}
  for (const [, note, san] of text.matchAll(/\{([^}]*)\}|(\S+)/g)) { if (san) moves.push(san); else notes[moves.length] = note }
  return { moves, notes }
}

export function courseOf(o: Opening): CourseLine[] {
  const raw = RAW[o.id]
  const out: CourseLine[] = [{ id: 'main', phase: 1, name: o.name, moves: o.moves, notes: o.notes, plan: o.goal }]
  raw?.v.forEach(([name, line, plan], i) => out.push({ id: `v${i + 1}`, phase: 2, name, plan, ...readLine(line) }))
  raw?.m.forEach(([name, line, plan], i) => {
    const l = readLine(line)
    out.push({ id: `m${i + 1}`, phase: 3, name, plan, moves: [...o.moves, ...l.moves], notes: { ...o.notes, ...Object.fromEntries(Object.entries(l.notes).map(([k, v]) => [Number(k) + o.moves.length, v])) } })
  })
  return out
}
export const COURSE_IDS = Object.keys(RAW)
export const allCourses = () => OPENINGS.map((o) => ({ o, lines: courseOf(o) }))
