// Piece maps: where your pieces go in an opening, shown without the opponent. Three phases, then the plan.
// "-d4 {why}" means: the piece on d4 is usually traded off.
import { Chess } from 'chess.js'
import { NAME, toUci, withTurn } from '../core/board.ts'
import type { Color, PieceSymbol, Square } from '../core/types.ts'

export interface MapStep { san: string; why: string; /** Position after the step, with your pieces only. */ fen: string; uci: string; piece: PieceSymbol; to: Square; trade?: boolean; /** Any good square for this bishop counts. */ any?: boolean }
export interface MapPhase { name: string; steps: MapStep[] }
export interface Middle { aim: string; /** Where to put pressure. */ press: Square[]; arrows: string[]; steps: string[] }
export interface Blueprint { id: string; side: Color; start: string; phases: MapPhase[]; middle: Middle }

type Raw = { p: [string, string][]; aim: string; press: string; arrows: string; steps: string[] }
const RAW: Record<string, Raw> = {
  london: { p: [['Take the centre', 'd4 {A pawn in the middle.} Nf3 {The knight comes out and guards the middle.} Bf4 {Bring this bishop out first, before a pawn blocks it.}'],
    ['Build the pawn wall', 'e3 {Protects the pawn on d4.} c3 {Protects d4 again. Now you have a strong triangle.} Nbd2 {The last knight comes out.}'],
    ['Build the castle', 'Bd3 {This bishop looks at h7, next to the black king.} O-O {Your king is safe.}']],
    aim: 'Attack the black king.', press: 'h7', arrows: 'd3h7 f3e5', steps: ['Put a knight on e5.', 'Bring the queen to f3 or h5.', 'Attack the pawn on h7.'] },
  italian: { p: [['Take the centre', 'e4 {A pawn in the middle.} Nf3 {Attacks the black pawn on e5.} Bc4 {Looks at f7, the weak spot near the king.}'],
    ['Build the castle', 'O-O {Your king is safe.} d3 {Protects the pawn on e4.} c3 {Gets ready for d4 later.}'],
    ['Bring the rest', 'Re1 {The rook helps the centre.} Nbd2 {The last knight comes out.} Nf1 {It walks to g3, near the black king.}']],
    aim: 'Push d4, then attack the king.', press: 'f7', arrows: 'c4f7 f1g3', steps: ['Knight to g3.', 'Push the pawn to d4.', 'Attack f7 and the king behind it.'] },
  'ruy-lopez': { p: [['Take the centre', 'e4 {A pawn in the middle.} Nf3 {Attacks the black pawn on e5.} Bb5 {Attacks the knight that protects e5.}'],
    ['Build the castle', 'Ba4 {Step back when a pawn attacks you.} O-O {Your king is safe.} Re1 {Protects the pawn on e4.}'],
    ['Get ready for d4', 'Bb3 {Step back again. It now looks at f7.} c3 {Helps the pawn go to d4.} h3 {Stops a black piece from coming to g4.}']],
    aim: 'Push d4 and take the whole centre.', press: 'e5 f7', arrows: 'd2d4 b3f7', steps: ['Push the pawn to d4.', 'Walk the knight: b1, d2, f1, g3.', 'Attack the king.'] },
  'queens-gambit': { p: [['Take the centre', 'd4 {A pawn in the middle.} c4 {Attacks the black pawn on d5.} Nc3 {Attacks d5 again.}'],
    ['Bring out the pieces', 'Bg5 {Attacks the knight that guards d5.} e3 {Protects d4 and opens the way for a bishop.} Nf3 {The last knight comes out.}'],
    ['Build the castle', 'Bd3 {This bishop looks at h7.} O-O {Your king is safe.} Rc1 {The rook waits here. This file will open.}']],
    aim: 'Attack on the c-file.', press: 'c7 c6', arrows: 'c1c3 b2b4', steps: ['Trade the c-pawn on d5.', 'Push the pawns b4 and b5.', 'Attack the weak pawn on c6.'] },
  scotch: { p: [['Open the centre', 'e4 {A pawn in the middle.} Nf3 {Attacks e5.} d4 {Opens the middle at once.}'],
    ['Bring out the pieces', '-d4 {This pawn is traded for the black e-pawn.} Nd4 {The knight stands strong in the middle.} Nc3 {Protects the pawn on e4.}'],
    ['Build the castle', 'Bd3 {Looks at h7.} O-O {Your king is safe.} Re1 {The rook helps the e-pawn.}']],
    aim: 'Use the open middle.', press: 'h7 e5', arrows: 'e4e5 d1h5', steps: ['Push the pawn to e5.', 'Bring the queen near the king.', 'Put the last rook on d1.'] },
  vienna: { p: [['Take the centre', 'e4 {A pawn in the middle.} Nc3 {Protects e4 first.} f4 {Attacks the black pawn on e5.}'],
    ['Bring out the pieces', 'Nf3 {The second knight comes out.} d4 {A second pawn in the middle.}'],
    ['Build the castle', 'Bd3 {Looks at h7.} O-O {Your king is safe, and the rook is on the f-file.}']],
    aim: 'Attack on the f-file.', press: 'f7 h7', arrows: 'f1f7 d3h7', steps: ['Open the f-file.', 'Bring the queen to e1 and h4.', 'Attack the king.'] },
  'four-knights': { p: [['Bring out the knights', 'e4 {A pawn in the middle.} Nf3 {Attacks e5.} Nc3 {Protects e4.}'],
    ['Build the castle', 'Bb5 {Attacks a black knight.} O-O {Your king is safe.} d3 {Protects e4 again.}'],
    ['Hold their knight', 'Bg5 {The black knight cannot move safely now.}']],
    aim: 'Attack the knight on f6.', press: 'f6', arrows: 'g5f6 c3d5', steps: ['Knight to d5.', 'Attack f6 again.', 'Open the black king.'] },
  english: { p: [['Watch the centre', 'c4 {Guards d5 from the side.} Nc3 {Guards d5 again.} Nf3 {Attacks e5.}'],
    ['Build the castle', 'g3 {Opens a home for the bishop.} Bg2 {Looks down the long diagonal.} O-O {Your king is safe.}'],
    ['Get ready on the left', 'd3 {A safe pawn wall.} Rb1 {Helps the b-pawn.} b4 {Start walking on the left side.}']],
    aim: 'Win space on the left side.', press: 'b7 c6', arrows: 'b4b5 c3d5', steps: ['Push the pawn to b5.', 'Open a file for the rook.', 'Attack the pawn on b7.'] },
  catalan: { p: [['Take the centre', 'd4 {A pawn in the middle.} c4 {Attacks d5.} g3 {Opens a home for the bishop.}'],
    ['Build the castle', 'Bg2 {The strongest piece of this opening.} Nf3 {The knight comes out.} O-O {Your king is safe.}'],
    ['Win the pawn back', 'Qc2 {Attacks c4 if Black took the pawn.} Rd1 {The rook helps the centre.} Nc3 {The last knight comes out.}']],
    aim: 'Attack the left side with your bishop on g2.', press: 'b7', arrows: 'f3e5 e2e4', steps: ['Knight to e5. Now the bishop sees b7.', 'Push the pawn to e4.', 'Attack the pawn on b7.'] },
  'kings-gambit': { p: [['Open the f-file', 'e4 {A pawn in the middle.} f4 {Offers a pawn to open a file.} Nf3 {Stops the black queen from giving check on h4.}'],
    ['Aim at the king', 'Bc4 {Looks at f7.} d4 {Takes the middle.} O-O {The rook joins the f-file.}'],
    ['Bring the rest', 'Nc3 {The last knight comes out.}']],
    aim: 'Attack f7 with everything.', press: 'f7', arrows: 'c4f7 f3e5', steps: ['Win back the pawn on f4.', 'Knight to e5.', 'Rook and bishop attack f7.'] },
  'caro-kann': { p: [['Take the centre', 'c6 {Helps the next pawn.} d5 {Attacks the white pawn on e4.} -d5 {This pawn is traded for the white e-pawn.} Bf5 {Bring this bishop out first, before a pawn blocks it.}'],
    ['Build a strong wall', 'Bg6 {Step back when you are attacked.} e6 {A solid wall. Nothing is weak.} Nd7 {The first knight comes out.} Ngf6 {The second knight comes out.}'],
    ['Build the castle', 'Be7 {Makes room for castling.} O-O {Your king is safe.}']],
    aim: 'Attack the white pawn on d4.', press: 'd4', arrows: 'c6c5 d7b6', steps: ['Push the pawn to c5.', 'Put a rook on the d-file or c-file.', 'Attack the pawn on d4.'] },
  'kings-indian': { p: [['Build the castle', 'Nf6 {The knight comes out.} g6 {Opens a home for the bishop.} Bg7 {Looks down the long diagonal.} d6 {Stops a white pawn on e5.} O-O {Your king is safe in its castle.}'],
    ['Hit the centre', 'e5 {Attacks the white pawn on d4.} Nc6 {Attacks d4 again.}'],
    ['Get ready to attack', 'Ne7 {Go here when a white pawn attacks the knight.} Nd7 {Opens the way for the f-pawn.} f5 {The attack starts.}']],
    aim: 'Push your pawns at the white king.', press: 'g2 f3', arrows: 'f5f4 g6g5', steps: ['Push the pawn to f4.', 'Then push g5 and g4.', 'Open the white king.'] },
  pirc: { p: [['Start the castle', 'd6 {A small, safe pawn move.} Nf6 {Attacks the white pawn on e4.} g6 {Opens a home for the bishop.}'],
    ['Build the castle', 'Bg7 {Looks down the long diagonal.} O-O {Your king is safe.} c6 {Guards d5.}'],
    ['Hit the centre', 'Nbd7 {Helps the e-pawn.} e5 {Attacks the white pawn on d4.}']],
    aim: 'Attack the white centre.', press: 'd4 e4', arrows: 'e5d4 b7b5', steps: ['Trade on d4, or keep the pressure.', 'Rook to e8.', 'Attack the pawn on e4.'] },
  sicilian: { p: [['Fight for d4', 'c5 {Guards d4 from the side.} d6 {Guards e5.} -c5 {This pawn is traded for the white d-pawn.} Nf6 {Attacks the pawn on e4.}'],
    ['Build a wall', 'a6 {White pieces cannot come to b5.} e5 {Takes the middle and chases a knight.} Be7 {Makes room for castling.}'],
    ['Build the castle', 'O-O {Your king is safe.} Be6 {Looks at the left side.} Nbd7 {The last knight comes out.}']],
    aim: 'Attack on the c-file.', press: 'c2 e4', arrows: 'a8c8 b7b5', steps: ['Rook to c8.', 'Push the pawn to b5.', 'Later push d5.'] },
  dragon: { p: [['Fight for d4', 'c5 {Guards d4 from the side.} d6 {Guards e5.} -c5 {This pawn is traded for the white d-pawn.} Nf6 {Attacks the pawn on e4.}'],
    ['Build the castle', 'g6 {Opens a home for the bishop.} Bg7 {The dragon bishop. It looks down the long diagonal.} O-O {Your king is safe.}'],
    ['Bring the rest', 'Nc6 {The last knight comes out.} Bd7 {Makes room for the rook.} Rc8 {The rook takes the c-file.}']],
    aim: 'Attack the left side with the rook and bishop.', press: 'c3 b2', arrows: 'c6e5 c8c3', steps: ['Knight to e5, then c4.', 'Rook presses on the c-file.', 'Attack c3 and b2.'] },
  french: { p: [['Take the centre', 'e6 {Helps the next pawn.} d5 {Attacks the pawn on e4.} c5 {Attacks the pawn on d4.}'],
    ['Attack d4', 'Nc6 {Attacks d4 again.} Qb6 {Attacks d4 and b2.}'],
    ['Bring the rest', 'Nh6 {This knight goes to f5.} Nf5 {Attacks d4 one more time.} Bd7 {The last bishop comes out.}']],
    aim: 'Break the white pawn on d4.', press: 'd4', arrows: 'f5d4 c5d4', steps: ['Trade pawns on d4.', 'Attack d4 with knights and queen.', 'Rook to the c-file.'] },
  scandinavian: { p: [['Trade the centre pawn', 'd5 {Attacks e4 at once.} -d5 {This pawn is traded.} Qd5 {The queen takes back.} Qa5 {Step away from the knight. This is a safe place.}'],
    ['Bring out the pieces', 'Nf6 {The knight comes out.} c6 {Gives the queen a way home.} Bf5 {Bring this bishop out before e6.}'],
    ['Build the castle', 'e6 {A solid wall.} Nbd7 {The last knight comes out.} Be7 {Makes room for castling.} O-O {Your king is safe.}']],
    aim: 'Stay solid, then attack d4.', press: 'd4', arrows: 'c6c5 d7b6', steps: ['Keep every piece protected.', 'Push the pawn to c5.', 'Put a rook on d8.'] },
  petrov: { p: [['Copy and attack', 'e5 {A pawn in the middle.} Nf6 {Attacks the white pawn on e4.} d6 {Chases the white knight away.}'],
    ['Take the pawn back', '-e5 {This pawn is traded for the white e-pawn.} Ne4 {The knight stands strong in the middle.} d5 {Protects the knight.}'],
    ['Build the castle', 'Nc6 {Attacks d4.} Be7 {Makes room for castling.} O-O {Your king is safe.}']],
    aim: 'Keep your strong knight on e4.', press: 'd4 f2', arrows: 'f8e8 f7f5', steps: ['Rook to e8.', 'Help the knight with the pawn on f5.', 'Attack the pawn on d4.'] },
  nimzo: { p: [['Stop e4', 'Nf6 {Guards e4.} e6 {Opens the way for the bishop.} Bb4 {Holds the white knight on c3.}'],
    ['Build the castle', 'O-O {Your king is safe.} d5 {Takes the middle.} c5 {Attacks d4.}'],
    ['Bring the rest', 'Nc6 {The last knight comes out.}']],
    aim: 'Attack the white pawns on c4 and d4.', press: 'c4 d4', arrows: 'd5c4 c5d4', steps: ['Trade the bishop on c3 if it makes doubled pawns.', 'Attack the pawn on c4.', 'Rook to the c-file.'] },
  qgd: { p: [['Hold the centre', 'd5 {A pawn in the middle.} e6 {Protects d5.} Nf6 {Protects d5 again.}'],
    ['Build the castle', 'Be7 {Makes room for castling.} O-O {Your king is safe.} h6 {Asks the white bishop to decide.}'],
    ['Free the last bishop', 'b6 {Opens a home for the bishop.} Bb7 {Now it looks at the middle.} Nbd7 {The last knight comes out.}']],
    aim: 'Free your game with c5.', press: 'd4', arrows: 'c7c5 b7d5', steps: ['Push the pawn to c5.', 'Rooks to c8 and d8.', 'Attack the pawn on d4.'] },
  slav: { p: [['Hold the centre', 'd5 {A pawn in the middle.} c6 {Protects d5.} Nf6 {The knight comes out.}'],
    ['Free the bishop', '-d5 {This pawn is traded for the white c-pawn.} Bf5 {Bring this bishop out before e6.} e6 {A solid wall.}'],
    ['Build the castle', 'Bb4 {Holds the white knight on c3.} O-O {Your king is safe.} Nbd7 {The last knight comes out.}']],
    aim: 'Hit the white centre.', press: 'd4 e4', arrows: 'c6c5 e6e5', steps: ['Keep a white pawn from e4.', 'Push the pawn to c5 or e5.', 'Attack the pawn on d4.'] },
  dutch: { p: [['Guard e4', 'f5 {Guards e4 from the side.} Nf6 {Guards e4 again.} g6 {Opens a home for the bishop.}'],
    ['Build the castle', 'Bg7 {Looks down the long diagonal.} O-O {Your king is safe.} d6 {Helps the e-pawn.}'],
    ['Get ready to attack', 'Qe8 {The queen can go to the king\'s side.} Nc6 {The last knight comes out.} e5 {Takes the middle.}']],
    aim: 'Attack the white king.', press: 'e4 g2', arrows: 'e8h5 f5f4', steps: ['Push the pawn to f4.', 'Queen to h5.', 'Attack near the white king.'] },
  ajay: { p: [['Offer the pawn', 'e4 {A pawn in the middle.} d4 {This is the gambit. You offer a pawn. If they take it, your pieces come out fast.}'],
    ['Bring out the pieces', 'Nf3 {The knight comes out and attacks the middle.} Bd3* {The bishop comes out. On c4 it looks at f7, on d3 it looks at h7.} Nc3 {The second knight comes out.}'],
    ['Build the castle', 'O-O {Your king is safe, and your rook can join the attack.}']],
    aim: 'Attack the black king.', press: 'f7 h7', arrows: 'd3h7 c4f7 f3g5 f1e1', steps: ['Point your bishop at f7 or h7.', 'Put a rook on the open e-file.', 'Look for checks and free pieces.'] },
  'ajay-black-e4': { p: [['Your first centre pawn', 'e5 {A pawn in the middle. It stops White from taking all the space.}'],
    ['Bring out the pieces', 'Nc6 {Protects the pawn on e5.} Nf6 {Attacks the white pawn on e4.} Be7* {Makes room for castling. On c5 it looks at f2.}'],
    ['Castle and strike', 'O-O {Your king is safe.} d5 {The Ajay strike. Your second centre pawn goes forward and opens the way for your pieces.}']],
    aim: 'Attack the white king.', press: 'f2 h2', arrows: 'e7c5 f6g4 f8e8', steps: ['Point your bishop at f2 or h2.', 'Put a rook on the open e-file.', 'Look for checks and free pieces.'] },
  'ajay-black-d4': { p: [['Your first centre pawn', 'd5 {A pawn in the middle. It stops White from playing e4.} c6 {Protects d5.}'],
    ['Strike and develop', 'e5 {The Ajay strike. Your second centre pawn goes forward and opens the way for your pieces.} Nf6 {The knight comes out.} Bd6* {The bishop comes out. Here it looks at h2.}'],
    ['Build the castle', 'O-O {Your king is safe, and your rook can join the attack.}']],
    aim: 'Attack the white king.', press: 'h2 f2', arrows: 'd6h2 f6g4 f8e8', steps: ['Point your bishop at h2.', 'Put a rook on the e-file.', 'Look for checks and free pieces.'] },
}

const EMPTY: Record<Color, string> = { w: '8/8/8/8/8/8/PPPPPPPP/RNBQKBNR w KQ - 0 1', b: 'rnbqkbnr/pppppppp/8/8/8/8/8/8 b kq - 0 1' }
const made = new Map<string, Blueprint>()
export function blueprintOf(id: string): Blueprint | undefined {
  const raw = RAW[id]; if (!raw) return undefined
  const have = made.get(id); if (have) return have
  const side: Color = MAP_BLACK.has(id) ? 'b' : 'w'
  let fen = EMPTY[side]
  const phases = raw.p.map(([name, text]) => ({ name, steps: [...text.matchAll(/(\S+) \{([^}]+)\}/g)].map(([, raw, why]): MapStep => {
    const any = raw.endsWith('*') || undefined; const san = raw.replace('*', '')
    const c = new Chess(fen, { skipValidation: true })
    if (san[0] === '-') { const to = san.slice(1) as Square; const p = c.remove(to); if (!p) throw new Error(`${id}: nothing on ${to}`); fen = c.fen(); return { san, why, fen, uci: '', piece: p.type, to, trade: true } }
    const m = c.move(san); fen = withTurn(c.fen(), side)
    return { san, why, fen, uci: toUci(m), piece: m.piece, to: m.to as Square, any }
  }) }))
  const b: Blueprint = { id, side, start: EMPTY[side], phases, middle: { aim: raw.aim, press: raw.press.split(' ') as Square[], arrows: raw.arrows.split(' '), steps: raw.steps } }
  made.set(id, b)
  return b
}
const MAP_BLACK = new Set(['ajay-black-e4', 'ajay-black-d4', 'caro-kann', 'kings-indian', 'pirc', 'sicilian', 'dragon', 'french', 'scandinavian', 'petrov', 'nimzo', 'qgd', 'slav', 'dutch'])
/** The maps of the openings in the Academy. The Ajay Gambit has its own place. */
export const MAP_IDS = Object.keys(RAW).filter((id) => !id.startsWith('ajay'))

export interface PhaseState { name: string; state: 'done' | 'now' | 'next' | 'skipped'; /** Why something in it was left out. */ why?: string }
export interface MapState { phases: PhaseState[]; phase: number; of: number; name: string; steps: { step: MapStep; done: boolean }[]; next: MapStep[]; complete: boolean }
/** How far a real game has followed the map. Moves may come in any order, and a piece that is gone is skipped. */
/** Why a step is no longer possible, read from the board. */
function goneWhy(s: MapStep, have: { type: string }[]): string {
  if (s.san.startsWith('O-O')) return 'Your king can no longer castle.'
  if (s.piece === 'p') return `No pawn can go to ${s.to} now.`
  return have.some((p) => p.type === s.piece) ? `The ${NAME[s.piece]} for ${s.to} is gone.` : `You have no ${NAME[s.piece]} left for ${s.to}.`
}
export function mapState(b: Blueprint, fen: string, played: { san: string; to: string; piece: string; color: string }[]): MapState {
  const c = new Chess(fen); const mine = played.filter((m) => m.color === b.side)
  const have = c.board().flat().filter((p) => p?.color === b.side)
  const status = (s: MapStep): 'done' | 'open' | 'gone' => {
    if (s.san.startsWith('O-O')) return mine.some((m) => m.san.startsWith('O-O')) ? 'done' : new RegExp(b.side === 'w' ? '[KQ]' : '[kq]').test(fen.split(' ')[2]) ? 'open' : 'gone'
    const there = c.get(s.to)
    if ((there?.color === b.side && there.type === s.piece) || mine.some((m) => m.to === s.to && m.piece === s.piece)) return 'done'
    const dark = (q: string) => (q.charCodeAt(0) + Number(q[1])) % 2
    if (s.any && mine.some((m) => m.piece === s.piece && dark(m.to) === dark(s.to))) return 'done'
    return have.some((p) => p!.type === s.piece && (s.piece === 'b' ? dark(p!.square) === dark(s.to) : s.piece === 'p' ? p!.square[0] === s.to[0] && (b.side === 'w' ? p!.square[1] < s.to[1] : p!.square[1] > s.to[1]) : true)) ? 'open' : 'gone'
  }
  const all = b.phases.map((p) => ({ name: p.name, steps: p.steps.filter((s) => !s.trade).map((step) => ({ step, state: status(step) })) }))
  const at = all.findIndex((p) => p.steps.some((s) => s.state === 'open'))
  const cur = all[at < 0 ? all.length - 1 : at]
  const phases: PhaseState[] = all.map((p, i) => { const gone = p.steps.filter((s) => s.state === 'gone'); const why = gone.length ? goneWhy(gone[0].step, have as { type: string }[]) : undefined
    return { name: p.name, why, state: p.steps.some((s) => s.state === 'open') ? (i === at ? 'now' : 'next') : p.steps.some((s) => s.state === 'done') ? 'done' : 'skipped' } })
  return { phases, phase: at < 0 ? all.length : at + 1, of: all.length, name: cur.name, complete: at < 0,
    steps: cur.steps.filter((s) => s.state !== 'gone').map((s) => ({ step: s.step, done: s.state === 'done' })),
    next: at < 0 ? [] : all.slice(at).flatMap((p) => p.steps.filter((s) => s.state === 'open').map((s) => s.step)) }
}
