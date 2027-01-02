// Teaching notes for the master games. The moves and engine numbers live in public/data/masters.json.
// Key moments are numbered the way players write them: "21b" is Black's 21st move.
export interface Moment {
  at: string
  /** Ask the player to find the move first. */
  guess?: boolean
  sacrifice?: boolean
  idea: string
  /** What the player gets for the material. */
  compensation?: string
  why: string
  /** When the same idea would not work. */
  fails?: string
}
export interface MasterGame { id: string; title: string; player: string; hero: 'w' | 'b'; tal?: boolean; level: 1 | 2 | 3; story: string; lesson: string; moments: Moment[] }

export const MASTERS: MasterGame[] = [
  { id: 'morphy-opera', title: 'The Opera Game', player: 'Paul Morphy', hero: 'w', level: 1,
    story: 'Morphy played this in an opera box in Paris, against two noblemen who chose their moves together.',
    lesson: 'Bring out every piece fast. An attack works when all your pieces take part.',
    moments: [
      { at: '10w', guess: true, sacrifice: true, idea: 'Morphy gives a knight for two pawns to open lines towards the king.', compensation: 'Two pawns, a bishop with check, and a king stuck in the centre.', why: 'Black\'s queen and king\'s bishop block each other, so most of Black\'s army cannot help.', fails: 'If Black had already castled, there would be no king in the centre to attack.' },
      { at: '13w', guess: true, sacrifice: true, idea: 'A rook takes the defender on d7.', compensation: 'The second rook arrives on d1 at once, with the same pressure.', why: 'The pinned pieces on d7 cannot be protected often enough.', fails: 'Without a second rook ready to come to d1, White would simply have lost a rook for a knight.' },
      { at: '16w', guess: true, sacrifice: true, idea: 'The queen goes to b8, where the knight must take her.', compensation: 'Checkmate on the next move.', why: 'The knight leaves d7, the d-file opens, and Rd8 is checkmate, protected by the bishop on g5.', fails: 'If the bishop did not guard d8, the king could take the rook.' }] },
  { id: 'tal-botvinnik', title: 'The knight on f4', player: 'Mikhail Tal', hero: 'b', tal: true, level: 3,
    story: 'Game 6 of the 1960 World Championship match. Tal was 23, and he won the title that year.',
    lesson: 'A sacrifice can be risky by engine standards and still be very hard to answer at the board.',
    moments: [
      { at: '21b', guess: true, sacrifice: true, idea: 'Tal gives a knight to open the diagonal for his g7-bishop and give life to all his pieces.', compensation: 'An open long diagonal, pressure on b2, a pawn that runs down the f-file, and many hard choices for White.', why: 'It worked because White had to find several exact moves in a row, and missed one.', fails: 'The engine prefers White after 23.a3. With enough time to calculate, a defender could have punished it.' },
      { at: '23w', idea: 'Botvinnik plays the natural developing move, and the advantage is gone.', why: '23.a3 was stronger, because it asks the black queen a question first.' },
      { at: '25w', idea: 'White takes the queen, but Black\'s pawn takes the white queen in return.', why: '25.Bxf3 was good for White. After the queens leave, Black\'s pieces are far more active and Black is winning.' }] },
  { id: 'tal-smyslov', title: 'Queen on f7', player: 'Mikhail Tal', hero: 'w', tal: true, level: 2,
    story: 'Played in the 1959 Candidates Tournament against Vasily Smyslov, a former World Champion.',
    lesson: 'When many pieces are under attack, look for the strongest check or capture, not the most natural move.',
    moments: [
      { at: '13w', idea: 'The knight lands on f5, close to Black\'s king, and the bishop on c4 is left to be taken.', why: 'White\'s pieces gather near the king. The engine calls the position balanced, but Black has the harder job.' },
      { at: '18b', idea: 'Smyslov\'s natural knight move loses.', why: '18...Bc7 kept the balance, and 18...Bf6 was also much better than the knight move.' },
      { at: '19w', guess: true, sacrifice: true, idea: 'The queen takes on f7, next to the king.', compensation: 'After ...Rxf7 the knight takes back with check, and White stays far ahead.', why: 'Black\'s rook must guard the back row. If it leaves f8, the d1-rook gives checkmate on d8.', fails: 'If Black\'s back row had one more defender, White would just lose the queen.' }] },
  { id: 'tal-hecht', title: 'The queen left hanging', player: 'Mikhail Tal', hero: 'w', tal: true, level: 3,
    story: 'From the 1962 Chess Olympiad in Varna.',
    lesson: 'Threats can matter more than the piece under attack.',
    moments: [
      { at: '18w', idea: 'Tal ignores his own problems and attacks the queen and the knight with a pawn.', why: 'The game becomes a chain of threats, and Tal is comfortable in it.' },
      { at: '19w', guess: true, sacrifice: true, idea: 'Tal lets his queen be taken and captures a knight with the pawn instead.', compensation: 'A pawn that reaches g7, open lines, and attacks on Black\'s queen and king.', why: 'White wins most of the material back by force. The engine still calls it about balanced.', fails: 'If Black\'s king were already castled, the pawn on f6 would not come with so many threats.' },
      { at: '21w', guess: true, sacrifice: true, idea: 'The bishop goes to f5, right in front of the queen, although it can be captured.', compensation: 'If the queen takes the bishop, the knight jumps to d6 and forks the king and the queen.', why: 'After every capture White wins the piece back. White reaches a slightly better ending and wins it slowly.' }] },
  { id: 'tal-vasiukov', title: 'The calm sacrifice', player: 'Mikhail Tal', hero: 'w', tal: true, level: 3,
    story: 'From the 1964 Soviet Championship. Tal later wrote that he could not calculate everything here and trusted his feeling.',
    lesson: 'Sometimes you give a piece for long-term pressure, and not for a quick mate.',
    moments: [
      { at: '19w', guess: true, sacrifice: true, idea: 'The knight takes on g7 and destroys the pawns around the king.', compensation: 'Two pawns, an open king, and pieces that all point at the king\'s side.', why: 'Black\'s king loses its shelter, and defending such a position for many moves is hard.', fails: 'If Black\'s pieces could reach the king quickly, two pawns would not be enough for a knight.' },
      { at: '25b', idea: 'Under pressure, Black chooses the wrong square for the queen.', why: 'Long pressure leads to mistakes. 25...f5 or 25...Qxc4 would have kept Black in the game.' }] },
  { id: 'tal-larsen', title: 'Knight to d5', player: 'Mikhail Tal', hero: 'w', tal: true, level: 2,
    story: 'The deciding tenth game of the 1965 Candidates semi-final against Bent Larsen.',
    lesson: 'In the Sicilian, a knight sacrifice on d5 opens the e-file against the king and the bishop on e7.',
    moments: [
      { at: '16w', guess: true, sacrifice: true, idea: 'The knight jumps to d5, where the e-pawn can take it.', compensation: 'The open e-file, two strong bishops, and more space.', why: 'Black\'s pieces are cramped, and one careless move loses. The engine actually prefers Black here, but only if Black finds every defensive move.', fails: 'With exact defence Black ends up better, so by engine standards this is a gamble. A quiet knight retreat was the safer move.' },
      { at: '18b', idea: 'Larsen protects the bishop with the wrong move.', why: '18...Bd8 was better. After the rook move, White is clearly on top.' },
      { at: '20w', guess: true, sacrifice: true, idea: 'The bishop takes on f5.', compensation: 'The rook on f7 is pulled away, and White\'s rook enters on e7.', why: 'Black\'s rook had to protect e7. This is deflection in a real game.' }] },
  { id: 'tal-portisch', title: 'Rook takes on e6', player: 'Mikhail Tal', hero: 'w', tal: true, level: 2,
    story: 'From the 1965 Candidates quarter-final against Lajos Portisch.',
    lesson: 'A king that has not castled is a target, even with few pieces on the board.',
    moments: [
      { at: '16w', guess: true, sacrifice: true, idea: 'The rook captures the pawn in front of the uncastled king.', compensation: 'The queen comes to e6 with check, and Black\'s king cannot find peace.', why: 'The engine says the position is level with best play. In practice one careless move loses.', fails: 'If Black had castled one move earlier, the capture would not come with a check afterwards.' },
      { at: '22b', idea: 'Black\'s king steps to e7, and that is the mistake.', why: '22...g6 was better. On e7 the king walks into the open e-file.' },
      { at: '27w', guess: true, sacrifice: true, idea: 'The rook takes on f6 and finishes the game.', compensation: 'White gets the piece back at once.', why: 'After Black recaptures, White is winning. Portisch resigned.' }] },
  { id: 'fischer-dbyrne', title: 'The Game of the Century', player: 'Bobby Fischer', hero: 'b', level: 2,
    story: 'Fischer was 13 years old when he played this in New York.',
    lesson: 'Active pieces that work together can be worth more than a queen.',
    moments: [
      { at: '11b', guess: true, sacrifice: true, idea: 'The knight goes to a4, where White\'s knight could capture it.', compensation: 'If Nxa4, then Nxe4 attacks the queen and the bishop, and the e-file opens.', why: 'White\'s king is still in the centre, so every open line helps Black.', fails: 'If White had castled, opening the e-file would not be dangerous.' },
      { at: '17b', guess: true, sacrifice: true, idea: 'Fischer leaves his queen to be captured and plays the bishop to e6.', compensation: 'A windmill: the knight and bishop give check after check and collect a rook, two bishops and a pawn.', why: 'White\'s king cannot hide from the discovered checks.', fails: 'It works because White\'s rook on h1 is locked in. With that rook free, White could defend.' },
      { at: '41b', guess: true, idea: 'The pieces finish the job together.', why: 'Rook, bishops and knight work as a team. White\'s queen only watches.' }] },
  { id: 'fischer-rbyrne', title: 'Twenty-one moves', player: 'Bobby Fischer', hero: 'b', level: 3,
    story: 'From the 1963/64 US Championship, which Fischer won with a perfect score of 11 out of 11.',
    lesson: 'If you remove the bishop that protects the king\'s light squares, those squares stay weak.',
    moments: [
      { at: '15b', guess: true, sacrifice: true, idea: 'The knight takes on f2 and pulls the king out.', compensation: 'The king is open, and the knight on e3 and bishop on a6 are very strong.', why: 'White\'s light squares collapse once the g2-bishop is gone.', fails: 'Without the bishop on a6 cutting across the board, the king could step to safety.' },
      { at: '18b', guess: true, idea: 'Fischer takes the BISHOP on g2, not the rook on d1.', why: 'The bishop was the defender. Without it, the long diagonal to the king is open. The most valuable piece is not always the most important one.' },
      { at: '21b', guess: true, idea: 'A quiet queen move ends the game.', why: 'The queen comes to h3 next. White resigned.' }] },
  { id: 'fischer-spassky', title: 'Game 6, 1972', player: 'Bobby Fischer', hero: 'w', level: 2,
    story: 'From the World Championship in Reykjavik. Spassky himself is said to have joined the applause.',
    lesson: 'A small positional advantage can grow into an attack.',
    moments: [
      { at: '20w', guess: true, idea: 'Fischer attacks the centre pawns at once.', why: 'Black must decide what to do with d5. Every choice leaves a weakness.' },
      { at: '20b', idea: 'Pushing the pawn looks active, but it gives White the c4-square.', why: 'The bishop gets a perfect diagonal to e6 and g8. A calmer move such as 20...Qd6 or 20...Kh8 was better.' },
      { at: '26w', guess: true, idea: 'White opens the f-file.', why: 'Queen, rooks and bishop all join the attack.' },
      { at: '38w', guess: true, sacrifice: true, idea: 'The rook takes the last defender of the king.', compensation: 'The king has no pawns and no pieces near it.', why: 'After gxf6, White\'s other rook and queen come in, and nothing can stop them.' }] },
  { id: 'kasparov-topalov', title: 'Kasparov\'s Immortal', player: 'Garry Kasparov', hero: 'w', level: 3,
    story: 'Played in Wijk aan Zee in 1999. It is one of the most famous attacks of modern chess.',
    lesson: 'A king hunt works when every move makes a threat and the king cannot turn back.',
    moments: [
      { at: '24w', guess: true, sacrifice: true, idea: 'The rook takes on d4 and invites the pawn to capture it.', compensation: 'The second rook comes to e7 with check, and Black\'s king is pulled up the board.', why: 'Topalov took the rook, and the hunt began. With 24...Kb6 instead, Black would have stood better.', fails: 'If Black declines calmly, the attack fades and Black is ahead. It depended on a natural-looking capture.' },
      { at: '25w', guess: true, sacrifice: true, idea: 'The second rook goes to e7, also free to take.', compensation: 'If the queen takes it, White\'s queen checks on d4 and mates soon.', why: 'The black queen must keep watching d4.' },
      { at: '36w', guess: true, sacrifice: true, idea: 'A quiet bishop move in the middle of a king hunt.', compensation: 'The bishop cannot be taken because of checkmate on e1.', why: 'It attacks the queen and closes the escape squares. The best attacking moves are not always checks.', fails: 'If Black\'s king had one safe square, a quiet move would give it time to run.' },
      { at: '37w', guess: true, sacrifice: true, idea: 'The rook goes to d7 and deflects Black\'s rook.', compensation: 'White wins the queen.', why: 'All of Black\'s pieces are tied to jobs, so one deflection breaks everything.' }] },
  { id: 'karpov-kasparov', title: 'The octopus knight', player: 'Garry Kasparov', hero: 'b', level: 2,
    story: 'Game 16 of the 1985 World Championship. Kasparov became World Champion in this match.',
    lesson: 'A knight on an outpost deep in enemy territory can paralyse a whole army.',
    moments: [
      { at: '16b', guess: true, idea: 'The knight lands on d3, supported by the bishop on f5.', why: 'From d3 it takes b2, c1, e1 and f2 away. White\'s rooks and queen cannot work together.' },
      { at: '17w', idea: 'White drives itself back instead of fighting the knight.', why: '17.d6 was better. After the knight goes back to b1, White has three pieces with no good squares.' },
      { at: '23b', idea: 'Kasparov keeps improving, and does not hurry.', why: 'When your opponent cannot move well, there is no need to rush.' },
      { at: '37b', guess: true, idea: 'The rook enters on c1.', why: 'White\'s pieces were tied up for twenty moves, and now everything falls.' }] },
  { id: 'aronian-anand', title: 'Two bishops in the air', player: 'Viswanathan Anand', hero: 'b', level: 3,
    story: 'From Wijk aan Zee, 2013. Many people compared it to a famous old game by Rubinstein.',
    lesson: 'When your bishops point at the king, speed matters more than material.',
    moments: [
      { at: '12b', guess: true, idea: 'Anand attacks the centre and lets White take on h7.', why: 'Opening the centre wakes up both black bishops.' },
      { at: '15b', guess: true, sacrifice: true, idea: 'The bishop steps to c5, where the pawn could take it.', compensation: 'The diagonal to g1 opens, and the queen gets to d4.', why: 'White\'s king has lost its shelter, and White\'s queen\'s side is asleep.', fails: 'If White\'s king were on h1 already, the check on the diagonal would not exist.' },
      { at: '16b', guess: true, sacrifice: true, idea: 'The other knight jumps to e5, also free to take.', compensation: 'All of Black\'s pieces enter the attack with threats.', why: 'The engine finds another strong move too, ...Bxd4+. Black is clearly better in both cases.' },
      { at: '23b', guess: true, sacrifice: true, idea: 'The bishop moves to e3 and blocks the queen\'s way.', compensation: 'Black threatens ...Qxh3+ with checkmate.', why: 'White\'s queen was guarding h3 along the row. This is interference. White resigned.' }] },
  { id: 'carlsen-karjakin', title: 'The birthday queen', player: 'Magnus Carlsen', hero: 'w', level: 1,
    story: 'The last game of the 2016 World Championship tie-break, played on Carlsen\'s birthday.',
    lesson: 'Even with little time, look at every check until the end.',
    moments: [
      { at: '49w', idea: 'White gives a check that looks simple, and sets up a famous finish.', why: 'A deep engine search confirms that this check starts a forced checkmate. A short search misses it, which is why checks must be followed to the end.' },
      { at: '50w', guess: true, sacrifice: true, idea: 'The queen goes to h6, right next to the king.', compensation: 'Checkmate next move, whichever way Black captures.', why: 'If the king takes, Rh8 is mate. If the pawn takes, Rxf7 is mate. Black resigned.', fails: 'Both rooks are needed. With one rook less, the king would escape.' }] },
  { id: 'capablanca-tartakower', title: 'The king walks in', player: 'José Raúl Capablanca', hero: 'w', level: 2,
    story: 'From New York, 1924. It is a model of how to play rook endings.',
    lesson: 'In rook endings an active king can be worth more than pawns.',
    moments: [
      { at: '35w', guess: true, idea: 'Capablanca lets Black take a pawn with check.', compensation: 'The king starts its walk towards f6.', sacrifice: true, why: 'White gives pawns, and gets the king and the g-pawn moving.', fails: 'If White\'s rook were not cutting off the king on the seventh row, giving pawns would lose.' },
      { at: '37w', guess: true, idea: 'The pawn goes forward and another pawn is left behind.', why: 'The passed pawn and the active king are all White needs.' },
      { at: '39w', guess: true, idea: 'The king steps to f6 and hides in front of an enemy pawn.', why: 'White does not take the pawn on f5. It works as a shield against checks.' }] },
  { id: 'capablanca-marshall', title: 'Cool defence', player: 'José Raúl Capablanca', hero: 'w', level: 3,
    story: 'Marshall prepared this attack, which is still called the Marshall Attack today.',
    lesson: 'Against a wild attack: stay calm, find the real threat, and give material back when it helps.',
    moments: [
      { at: '14w', guess: true, idea: 'White does not take the knight. The queen comes to f3 instead.', why: 'Taking on g4 opens the way for Black\'s queen. The queen on f3 defends and attacks.' },
      { at: '16w', idea: 'The rook move is good, although taking on f2 was possible too.', why: 'White keeps the king\'s neighbours protected.' },
      { at: '23w', guess: true, idea: 'The king walks to safety through the middle.', why: 'A king can defend itself when the attackers run out of pieces.' },
      { at: '36w', guess: true, idea: 'White strikes at f7, and it is mate in a few moves.', sacrifice: true, compensation: 'A forced checkmate.', why: 'After good defence comes a strong counter-attack.' }] },
]
/** Names and places in plain form; the data file keeps the original PGN tags. */
export const FACTS: Record<string, [white: string, black: string, where: string]> = {
  'tal-botvinnik': ['Mikhail Botvinnik', 'Mikhail Tal', 'World Championship, Moscow'], 'tal-smyslov': ['Mikhail Tal', 'Vasily Smyslov', 'Candidates Tournament, Yugoslavia'],
  'tal-hecht': ['Mikhail Tal', 'Hans-Joachim Hecht', 'Chess Olympiad, Varna'], 'tal-vasiukov': ['Mikhail Tal', 'Evgeni Vasiukov', 'Soviet Championship, Kiev'],
  'tal-larsen': ['Mikhail Tal', 'Bent Larsen', 'Candidates semi-final, Bled'], 'tal-portisch': ['Mikhail Tal', 'Lajos Portisch', 'Candidates quarter-final, Bled'],
  'fischer-dbyrne': ['Donald Byrne', 'Bobby Fischer', 'Rosenwald Memorial, New York'], 'fischer-rbyrne': ['Robert Byrne', 'Bobby Fischer', 'US Championship, New York'],
  'fischer-spassky': ['Bobby Fischer', 'Boris Spassky', 'World Championship, Reykjavik'], 'kasparov-topalov': ['Garry Kasparov', 'Veselin Topalov', 'Hoogovens, Wijk aan Zee'],
  'karpov-kasparov': ['Anatoly Karpov', 'Garry Kasparov', 'World Championship, Moscow'], 'aronian-anand': ['Levon Aronian', 'Viswanathan Anand', 'Tata Steel, Wijk aan Zee'],
  'carlsen-karjakin': ['Magnus Carlsen', 'Sergey Karjakin', 'World Championship tie-break, New York'], 'capablanca-tartakower': ['José Raúl Capablanca', 'Savielly Tartakower', 'New York'],
  'capablanca-marshall': ['José Raúl Capablanca', 'Frank Marshall', 'New York'], 'morphy-opera': ['Paul Morphy', 'the Duke of Brunswick and Count Isouard', 'Paris Opera'],
}
export const masterById = (id: string) => MASTERS.find((g) => g.id === id)
/** "21b" -> index in the list of half-moves. */
export const plyOf = (at: string) => (parseInt(at) - 1) * 2 + (at.endsWith('b') ? 1 : 0)
export const SOURCE = 'Game scores: PGN Mentor player collections (pgnmentor.com). Notes written for this app; numbers from Stockfish 19.'
