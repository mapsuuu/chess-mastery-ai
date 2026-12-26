// Opening academy. Names are checked against the Lichess opening list; moves are checked by the engine.
export interface Opening {
  id: string; name: string; eco: string; side: 'w' | 'b'
  /** 1 = good first choice, 3 = needs more experience. */
  level: 1 | 2 | 3
  taste: ('attacking' | 'solid' | 'simple' | 'positional')[]
  /** What White starts with. Used to suggest an answer for Black. */
  against?: 'e4' | 'd4'
  moves: string[]
  what: string; why: string; goal: string
  /** Notes for single moves: key = move number in the list, starting at 1. */
  notes: Record<number, string>
  replies: { name: string; moves: string[]; text: string }[]
  mistakes: string[]; plans: string[]
  trap?: { name: string; moves: string[]; text: string }
}

export const PRINCIPLES = [
  { title: 'Control the centre', text: 'Put a pawn on e4 or d4 early. Pieces near the middle reach more of the board.' },
  { title: 'Develop your pieces', text: 'Bring out a new knight or bishop with almost every move.' },
  { title: 'Make your king safe', text: 'Castle early, usually within the first ten moves.' },
  { title: 'Do not lose time', text: 'A tempo is one turn. Moving the same piece twice wastes one.' },
  { title: 'Look after your pawns', text: 'Pawns cannot go back. Every pawn move leaves squares behind.' },
  { title: 'Keep the queen home for a while', text: 'An early queen gets chased, and your opponent develops for free.' },
  { title: 'Ask what they want', text: 'Most opening traps work only against players who do not ask why a move was played.' },
]

export const OPENINGS: Opening[] = [
  { id: 'italian', name: 'Italian Game', eco: 'C50', side: 'w', level: 1, taste: ['attacking', 'simple'], moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O'],
    what: 'A classic opening where White puts the bishop on c4, looking at f7.', why: 'It is easy to understand, and every move brings out a piece.', goal: 'Fast development, a safe king, and pressure on f7. That pawn is protected only by the king at the start.',
    notes: { 3: 'The knight develops and attacks e5.', 5: 'The bishop looks at f7, the weakest point near Black\'s king.', 7: 'c3 prepares to build a centre with d4 later.', 11: 'The king is safe, and the rook joins the game.' },
    replies: [{ name: 'Two Knights Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], text: 'Black attacks e4 at once. The calm answer is d3.' }, { name: 'Hungarian Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7'], text: 'A quiet, safe setup. White can take space with d4.' }],
    mistakes: ['Attacking f7 with only two pieces and no support.', 'Forgetting to castle.'], plans: ['Prepare d4 with c3 and Re1.', 'Bring the b1-knight to f1 and g3, near the enemy king.'],
    trap: { name: 'The greedy knight', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'], text: 'White grabbed the e5-pawn and got mated. After Nd4, simply castle or take the knight.' } },
  { id: 'ruy-lopez', name: 'Ruy Lopez', eco: 'C60', side: 'w', level: 2, taste: ['positional'], moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O'],
    what: 'White\'s bishop goes to b5 and presses on the knight that protects e5. It is also called the Spanish Opening.', why: 'It gives long-lasting pressure and teaches real strategy.', goal: 'Keep pressure on e5, build a centre with c3 and d4, and play for a long-term advantage.',
    notes: { 5: 'The bishop questions the defender of e5.', 6: 'Black asks the bishop to decide.', 9: 'White castles first. The e4-pawn can be taken, but White wins it back.', 15: 'c3 prepares d4 and gives the bishop a home on c2.' },
    replies: [{ name: 'Berlin Defense', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6'], text: 'Very solid. Black attacks e4 straight away.' }, { name: 'Exchange Variation', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'], text: 'White doubles Black\'s pawns and heads for a calm endgame.' }],
    mistakes: ['Thinking Bxc6 and Nxe5 wins a pawn on move four. Black gets it back with Qd4.', 'Losing the bishop to pawns on b5 and c4.'], plans: ['Knight tour: b1-d2-f1-g3.', 'Play d4 at the right moment.'],
    trap: { name: 'Noah\'s Ark Trap', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'd6', 'd4', 'b5', 'Bb3', 'Nxd4', 'Nxd4', 'exd4', 'Qxd4', 'c5', 'Qd5', 'Be6', 'Qc6+', 'Bd7', 'Qd5', 'c4'], text: 'Black\'s pawns close in and trap the white bishop.' } },
  { id: 'queens-gambit', name: 'Queen\'s Gambit', eco: 'D06', side: 'w', level: 1, taste: ['positional', 'solid'], moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7', 'Rc1', 'c6'],
    what: 'White offers the c-pawn to pull Black\'s d-pawn away from the centre.', why: 'It gives a strong centre and safe, clear plans.', goal: 'Win control of the centre and use the c-file.',
    notes: { 3: 'This is not a real gift. If Black takes, White usually wins the pawn back.', 7: 'The bishop puts pressure on the knight that helps guard d5.', 13: 'The rook goes to the file that will open later.' },
    replies: [{ name: 'Queen\'s Gambit Accepted', moves: ['d4', 'd5', 'c4', 'dxc4'], text: 'Black takes. Play e3 or Nf3 and win the pawn back calmly.' }, { name: 'Slav Defense', moves: ['d4', 'd5', 'c4', 'c6'], text: 'Black protects d5 and keeps the c8-bishop free.' }],
    mistakes: ['Chasing the c4-pawn in a hurry.', 'Forgetting to develop the king\'s side.'], plans: ['The minority attack: b4 and b5.', 'A central push with e4 when it is ready.'],
    trap: { name: 'Elephant Trap', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Nbd7', 'cxd5', 'exd5', 'Nxd5', 'Nxd5', 'Bxd8', 'Bb4+', 'Qd2', 'Bxd2+', 'Kxd2', 'Kxd8'], text: 'White thought the knight was pinned and grabbed d5. Black comes out a piece ahead.' } },
  { id: 'london', name: 'London System', eco: 'D02', side: 'w', level: 1, taste: ['solid', 'simple'], moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'c5', 'e3', 'Nc6', 'c3', 'e6', 'Nbd2', 'Bd6', 'Bg3', 'O-O'],
    what: 'White builds the same strong setup against almost everything: pawns on d4, e3, c3 and the bishop on f4.', why: 'There is little to memorise, so you can think about ideas.', goal: 'A solid position first, then a knight on e5 and an attack.',
    notes: { 5: 'The bishop comes out BEFORE e3 closes its path.', 9: 'c3 makes a strong triangle with d4 and e3.', 13: 'The bishop steps back and keeps the tension.' },
    replies: [{ name: 'Early ...c5 and ...Qb6', moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4', 'c5', 'e3', 'Qb6'], text: 'Black attacks b2. White can defend with Nc3 or Qc1.' }, { name: 'King\'s Indian setup', moves: ['d4', 'Nf6', 'Nf3', 'g6', 'Bf4', 'Bg7', 'e3', 'O-O'], text: 'Black castles behind the bishop. White develops with Be2, h3 and castles.' }],
    mistakes: ['Playing e3 before the bishop is out.', 'Playing the setup without looking at Black\'s threats.'], plans: ['Put a knight on e5 and support it with f4.', 'Bring the queen to f3 or h5 for an attack.'] },
  { id: 'scotch', name: 'Scotch Game', eco: 'C45', side: 'w', level: 1, taste: ['attacking', 'simple'], moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6', 'Bd3', 'd5', 'exd5', 'cxd5', 'O-O', 'Be7'],
    what: 'White opens the centre at once with d4.', why: 'Open lines from the start, and few surprises.', goal: 'Free development and quick activity.',
    notes: { 5: 'White fights for the centre immediately.', 7: 'The knight stands strongly in the middle.', 11: 'The bishop protects e4 and looks at h7.' },
    replies: [{ name: 'Classical Variation', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5'], text: 'Black attacks the knight. Be3 protects it well.' }, { name: 'Steinitz Variation', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Qh4'], text: 'Black grabs at e4. Nc3 gives White good play for it.' }],
    mistakes: ['Moving the d4-knight again without a reason.', 'Leaving e4 unprotected.'], plans: ['Castle and put rooks on e1 and d1.', 'Use the pawn majority on the queen\'s side.'] },
  { id: 'vienna', name: 'Vienna Game', eco: 'C25', side: 'w', level: 2, taste: ['attacking'], moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4', 'Nf3', 'Be7', 'd4', 'O-O', 'Bd3', 'f5'],
    what: 'White develops the queen\'s knight first and often follows with f4.', why: 'It leads to attacking games, and many opponents do not know it.', goal: 'Open the f-file and attack.',
    notes: { 3: 'The knight protects e4 and keeps the f-pawn free to move.', 5: 'White attacks e5 from the side.', 6: 'Black\'s best answer is to strike back in the centre.' },
    replies: [{ name: 'Max Lange Defense', moves: ['e4', 'e5', 'Nc3', 'Nc6'], text: 'Bc4 is a calm and strong answer.' }],
    mistakes: ['Pushing f4 when the diagonal to your king is open.', 'Forgetting Black\'s ...d5.'], plans: ['Castle on the king\'s side and use the f-file.', 'Trade the strong knight on e4.'] },
  { id: 'four-knights', name: 'Four Knights Game', eco: 'C47', side: 'w', level: 1, taste: ['simple', 'solid'], moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6', 'Bb5', 'Bb4', 'O-O', 'O-O', 'd3', 'd6', 'Bg5', 'Bxc3', 'bxc3', 'Qe7'],
    what: 'Both sides bring out both knights first.', why: 'It is the clearest example of simple, healthy development.', goal: 'Safe development, then a fight for the centre.',
    notes: { 5: 'All knights are on their best squares.', 9: 'Castling early keeps everything safe.', 13: 'The bishop pins the knight to the queen.' },
    replies: [{ name: 'Scotch Variation', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6', 'd4'], text: 'White opens the centre instead of Bb5.' }],
    mistakes: ['Copying your opponent\'s moves for too long.', 'Pinning a knight and then doing nothing with it.'], plans: ['Push d4 when it is well supported.', 'Move the f3-knight and play f4.'] },
  { id: 'english', name: 'English Opening', eco: 'A20', side: 'w', level: 3, taste: ['positional'], moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6', 'O-O', 'Be7'],
    what: 'White controls d5 from the side with the c-pawn.', why: 'It is flexible, and it avoids many memorised lines.', goal: 'Control the light squares, d5 above all.',
    notes: { 1: 'The c-pawn watches d5.', 7: 'The bishop will stand on g2 and look down the long diagonal.' },
    replies: [{ name: 'Symmetrical Variation', moves: ['c4', 'c5'], text: 'Black copies. White can prepare d4.' }],
    mistakes: ['Forgetting the centre completely.', 'Blocking the g2-bishop.'], plans: ['Push b4 and b5 on the queen\'s side.', 'Put a rook on the c-file.'] },
  { id: 'catalan', name: 'Catalan Opening', eco: 'E00', side: 'w', level: 3, taste: ['positional', 'solid'], moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'dxc4', 'Qc2', 'a6', 'Qxc4', 'b5', 'Qc2', 'Bb7'],
    what: 'A Queen\'s Gambit with the bishop on g2.', why: 'The g2-bishop presses on Black\'s queen\'s side for the whole game.', goal: 'Long pressure along the diagonal from g2 to b7.',
    notes: { 5: 'The bishop gets the long diagonal.', 13: 'White wins the pawn back calmly.' },
    replies: [{ name: 'Closed Variation', moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O', 'Nbd7'], text: 'Black keeps the centre closed. White prepares e4.' }],
    mistakes: ['Trading the g2-bishop without a reason.', 'Worrying too much about the c4-pawn.'], plans: ['Rooks to c1 and d1.', 'The e4 push.'] },
  { id: 'kings-gambit', name: 'King\'s Gambit', eco: 'C30', side: 'w', level: 3, taste: ['attacking'], moves: ['e4', 'e5', 'f4', 'exf4', 'Nf3', 'g5', 'h4', 'g4', 'Ne5', 'Nf6', 'Bc4', 'd5', 'exd5', 'Bd6'],
    what: 'White gives a pawn on move two to attack quickly.', why: 'It teaches attack, initiative and courage.', goal: 'Open the f-file and attack before Black is ready.',
    notes: { 3: 'White offers the f-pawn to pull Black\'s pawn away from the centre. Engines think this is slightly risky for White, so play it for fun and practice, not as your main weapon.', 5: 'The knight stops the queen check on h4.' },
    replies: [{ name: 'Falkbeer Countergambit', moves: ['e4', 'e5', 'f4', 'd5'], text: 'Black strikes back instead of taking.' }, { name: 'King\'s Gambit Declined', moves: ['e4', 'e5', 'f4', 'Bc5'], text: 'The bishop stops White from castling for now.' }],
    mistakes: ['Attacking without developing.', 'Forgetting that your own king is open too.'], plans: ['Castle quickly and use the f-file.', 'Bring every piece towards f7.'] },
  { id: 'sicilian', name: 'Sicilian Defense', eco: 'B20', side: 'b', against: 'e4', level: 2, taste: ['attacking'], moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5', 'Nb3', 'Be7'],
    what: 'Black answers e4 with c5, fighting for d4 from the side.', why: 'The position is not symmetrical, so both sides can play for a win.', goal: 'Use the half-open c-file and counter-attack on the queen\'s side.',
    notes: { 2: 'The c-pawn guards d4 without copying White.', 6: 'Black trades a side pawn for a centre pawn.', 10: 'a6 stops pieces from landing on b5. This is the Najdorf Variation.', 12: 'Black takes central space and accepts a backward pawn on d6.' },
    replies: [{ name: 'Alapin Variation', moves: ['e4', 'c5', 'c3'], text: 'White prepares d4. Answer with Nf6 or d5.' }, { name: 'Closed', moves: ['e4', 'c5', 'Nc3'], text: 'White keeps the centre closed. Nc6 and g6 are a good setup.' }],
    mistakes: ['Developing slowly while White attacks your king.', 'Weakening d5 without watching it.'], plans: ['Rook to c8 and play on the c-file.', 'The ...b5 push, and later ...d5.'] },
  { id: 'dragon', name: 'Sicilian Defense: Dragon Variation', eco: 'B70', side: 'b', against: 'e4', level: 3, taste: ['attacking'], moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3', 'Bg7', 'f3', 'O-O', 'Qd2', 'Nc6'],
    what: 'A Sicilian where the bishop goes to g7 and breathes fire down the long diagonal.', why: 'The plans are clear and the games are exciting.', goal: 'Pressure on the long diagonal and the c-file.',
    notes: { 10: 'The bishop will be very strong on g7.', 13: 'White stops Ng4 and prepares a pawn storm.' },
    replies: [{ name: 'Classical Variation', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be2'], text: 'A calmer plan: White castles on the king\'s side.' }],
    mistakes: ['Trading the g7-bishop without a good reason.', 'Moving too slowly when White castles on the other side.'], plans: ['Rook to c8, knight to e5 and c4.', 'The exchange sacrifice on c3.'] },
  { id: 'french', name: 'French Defense', eco: 'C00', side: 'b', against: 'e4', level: 1, taste: ['solid', 'positional'], moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Qb6', 'a3', 'Nh6'],
    what: 'Black prepares d5 with the e-pawn and builds a strong wall.', why: 'It is solid, and Black always knows what to attack: White\'s centre.', goal: 'Attack the base of White\'s pawn chain with c5.',
    notes: { 4: 'Black challenges e4 at once.', 5: 'White closes the centre. This is the Advance Variation.', 6: 'Black attacks the base of the chain.', 10: 'The queen adds pressure on d4 and b2.' },
    replies: [{ name: 'Exchange Variation', moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5'], text: 'An open and equal position. Develop quickly.' }, { name: 'Tarrasch Variation', moves: ['e4', 'e6', 'd4', 'd5', 'Nd2'], text: 'White avoids the pin on b4. Answer with c5 or Nf6.' }],
    mistakes: ['Forgetting about the c8-bishop. It is often the problem piece.', 'Not attacking d4 soon enough.'], plans: ['Pressure on d4 with queen and knights.', 'Break with ...f6.'] },
  { id: 'caro-kann', name: 'Caro-Kann Defense', eco: 'B10', side: 'b', against: 'e4', level: 1, taste: ['solid', 'simple'], moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'h4', 'h6', 'Nf3', 'Nd7'],
    what: 'Black supports d5 with the c-pawn, and keeps the light-squared bishop free.', why: 'Few weaknesses and a healthy pawn structure.', goal: 'Reach a solid position with no bad pieces.',
    notes: { 2: 'c6 supports d5 and does not block the c8-bishop.', 8: 'The bishop gets out before e6 closes the door.', 12: 'h6 makes a safe square for the bishop on h7.' },
    replies: [{ name: 'Advance Variation', moves: ['e4', 'c6', 'd4', 'd5', 'e5'], text: 'Play Bf5, then e6 and c5.' }, { name: 'Exchange Variation', moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5'], text: 'Simple development with Nc6 and Nf6.' }],
    mistakes: ['Losing the bishop to h5 because you forgot h6.', 'Playing too passively and never challenging d4.'], plans: ['Finish with e6, Ngf6 and Be7.', 'Break with ...c5.'] },
  { id: 'scandinavian', name: 'Scandinavian Defense', eco: 'B01', side: 'b', against: 'e4', level: 1, taste: ['simple', 'solid'], moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5'],
    what: 'Black attacks e4 on the very first move.', why: 'You choose the opening, and there is little to memorise.', goal: 'A solid setup with c6 and e6, and an active bishop.',
    notes: { 4: 'The queen comes out early, but she has a safe place to go.', 6: 'On a5 the queen is active and hard to attack.', 10: 'c6 gives the queen a way back.' },
    replies: [{ name: 'Modern Variation', moves: ['e4', 'd5', 'exd5', 'Nf6'], text: 'Black can also take back with the knight.' }],
    mistakes: ['Moving the queen again and again.', 'Leaving the queen without a way back.'], plans: ['e6, Nbd7, and castle.', 'Watch for White\'s d5 push.'] },
  { id: 'petrov', name: 'Petrov\'s Defense', eco: 'C42', side: 'b', against: 'e4', level: 2, taste: ['solid'], moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3', 'Nc6', 'O-O', 'Be7'],
    what: 'Black does not defend e5. Black attacks e4 instead.', why: 'It is one of the most solid answers to e4.', goal: 'Equal pieces and an open, healthy position.',
    notes: { 4: 'A counter-attack instead of a defence.', 6: 'First chase the knight away. THEN take on e4.', 10: 'Black supports the knight in the centre.' },
    replies: [{ name: 'Modern Attack', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'd4'], text: 'White opens the centre. Nxe4 is a good answer.' }],
    mistakes: ['Taking on e4 at once with 3...Nxe4. White then plays Qe2.', 'Leaving the king in the centre.'], plans: ['Castle, then put a rook on e8.', 'Keep the e4-knight well supported.'],
    trap: { name: 'The copycat mistake', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nxe4', 'Qe2', 'Nf6', 'Nc6+'], text: 'Black copied White, and the discovered check wins the queen.' } },
  { id: 'pirc', name: 'Pirc Defense', eco: 'B07', side: 'b', against: 'e4', level: 2, taste: ['positional'], moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7', 'Be2', 'O-O', 'O-O', 'c6'],
    what: 'Black lets White build a big centre, and plans to attack it later.', why: 'The setup is flexible and leads to rich games.', goal: 'Undermine White\'s centre with ...e5 or ...c5.',
    notes: { 4: 'The knight makes White protect e4.', 8: 'The bishop looks at the centre from far away.' },
    replies: [{ name: 'Austrian Attack', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'f4'], text: 'White\'s most aggressive plan. Castle, then hit back with c5.' }],
    mistakes: ['Waiting too long to challenge the centre.', 'Allowing White\'s e5 push at a bad moment.'], plans: ['Break with ...e5 or ...c5.', 'Expand with ...b5.'] },
  { id: 'kings-indian', name: 'King\'s Indian Defense', eco: 'E60', side: 'b', against: 'd4', level: 2, taste: ['attacking'], moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5', 'O-O', 'Nc6', 'd5', 'Ne7'],
    what: 'Black castles quickly behind the g7-bishop, and lets White take the centre at first.', why: 'It gives real chances to attack White\'s king.', goal: 'Strike with e5, then attack on the king\'s side with f5.',
    notes: { 4: 'The bishop goes to the long diagonal.', 12: 'Black hits the centre at the right moment.', 16: 'The knight steps back and gets out of the way of the f-pawn plan.' },
    replies: [{ name: 'Fianchetto Variation', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nf3', 'Bg7', 'g3'], text: 'White makes the king very safe. Play in the centre with d6 and e5.' }, { name: 'Sämisch Variation', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'f3'], text: 'White builds a strong centre. Castle, then play c5 or e5.' }],
    mistakes: ['Never challenging White\'s centre.', 'Attacking too late when White is faster on the other side.'], plans: ['Knight away from f6, then ...f5.', 'A pawn storm with f4, g5 and g4.'] },
  { id: 'nimzo', name: 'Nimzo-Indian Defense', eco: 'E20', side: 'b', against: 'd4', level: 3, taste: ['positional', 'solid'], moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5', 'O-O', 'Nc6'],
    what: 'Black pins the c3-knight and controls e4 with pieces.', why: 'It is active, solid, and trusted at the highest level.', goal: 'Control e4, and sometimes double White\'s c-pawns.',
    notes: { 6: 'The pin stops White from playing e4.', 10: 'Now Black takes a share of the centre.' },
    replies: [{ name: 'Classical Variation', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'Qc2'], text: 'White avoids doubled pawns.' }],
    mistakes: ['Giving up the bishop without getting anything.', 'Letting White play e4 for free.'], plans: ['Attack the doubled pawns on the c-file.', 'Block the position with ...d6 and ...e5.'] },
  { id: 'qgd', name: 'Queen\'s Gambit Declined', eco: 'D30', side: 'b', against: 'd4', level: 1, taste: ['solid', 'simple'], moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6', 'Bh4', 'b6'],
    what: 'Black says "no, thank you" to the pawn, and keeps a strong point on d5.', why: 'It is one of the safest answers to d4.', goal: 'Hold d5, develop calmly and free the c8-bishop.',
    notes: { 4: 'Black keeps the centre.', 8: 'The bishop breaks the pin.', 14: 'The c8-bishop will go to b7.' },
    replies: [{ name: 'Exchange Variation', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5', 'exd5'], text: 'Watch for White\'s minority attack.' }],
    mistakes: ['Leaving the c8-bishop asleep.', 'Never playing ...c5.'], plans: ['Free your game with ...c5.', 'Bishop to b7 and rooks to the centre.'] },
  { id: 'slav', name: 'Slav Defense', eco: 'D10', side: 'b', against: 'd4', level: 1, taste: ['solid'], moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4'],
    what: 'Black protects d5 with the c-pawn, so the c8-bishop stays free.', why: 'It is solid and has no bad bishop.', goal: 'Strong centre and easy development.',
    notes: { 4: 'c6 supports d5 without blocking the bishop.', 9: 'White stops ...b5.', 10: 'The bishop comes out before e6.' },
    replies: [{ name: 'Exchange Variation', moves: ['d4', 'd5', 'c4', 'c6', 'cxd5', 'cxd5'], text: 'A quiet, equal game. Keep developing.' }],
    mistakes: ['Trying to keep the extra pawn on c4 at any price.', 'Blocking your bishop with an early ...e6.'], plans: ['Break with ...e5 or ...c5.', 'Use the b4-square.'] },
  { id: 'dutch', name: 'Dutch Defense', eco: 'A80', side: 'b', against: 'd4', level: 3, taste: ['attacking'], moves: ['d4', 'f5', 'g3', 'Nf6', 'Bg2', 'g6', 'Nf3', 'Bg7', 'O-O', 'O-O', 'c4', 'd6'],
    what: 'Black fights for e4 with the f-pawn on move one.', why: 'It avoids quiet games and leads to attacks.', goal: 'Control e4 and attack on the king\'s side.',
    notes: { 2: 'The f-pawn guards e4, but it also opens your king a little.', 8: 'This setup is called the Leningrad.' },
    replies: [{ name: 'Staunton Gambit', moves: ['d4', 'f5', 'e4'], text: 'White gives a pawn for an attack. Take it, and develop quickly.' }],
    mistakes: ['Forgetting that the f-pawn weakens your king.', 'Leaving e6 weak.'], plans: ['Push ...e5.', 'Bring the queen to e8 and h5.'] },
]
export const openingById = (id: string) => OPENINGS.find((o) => o.id === id)

/** Suggests openings that match colour, taste and experience. */
export function suggest(side: 'w' | 'b', taste: string | null, level: number, against?: 'e4' | 'd4'): Opening[] {
  return OPENINGS.filter((o) => o.side === side && (!against || o.against === against))
    .map((o) => ({ o, s: (taste && (o.taste as string[]).includes(taste) ? 3 : 0) - Math.abs(o.level - level) * 1.5 }))
    .sort((a, b) => b.s - a.s).slice(0, 3).map((x) => x.o)
}
