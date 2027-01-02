// Good and weak sides of each opening, and an honest mark out of ten.
import type { Color } from '../core/types.ts'
import { SCORES } from './opening-scores.ts'

/** `ease` and `attack` (1-10) are the academy's own judgement for learners. Soundness is measured with the engine. */
export interface Notes { good: string[]; bad: string[]; ease: number; attack: number }
export const NOTES: Record<string, Notes> = {
  italian: { ease: 9, attack: 7, good: ['Every move brings out a piece.', 'You castle quickly, often by move five or six.', 'Teaches attack and defence of f7.'], bad: ['Black can reach an equal game with calm moves.', 'The slow lines need patience.'] },
  'ruy-lopez': { ease: 5, attack: 7, good: ['Pressure that lasts for many moves.', 'Teaches real plans, not tricks.', 'Strong at every level, up to the World Championship.'], bad: ['Black has many good answers to learn.', 'Results come slowly.'] },
  'queens-gambit': { ease: 7, attack: 6, good: ['A strong centre and a safe king.', 'You can usually win the pawn back.', 'Clear plans on the c-file.'], bad: ['Fewer quick attacks.', 'The c1-bishop can get stuck if you play e3 too early.'] },
  london: { ease: 10, attack: 5, good: ['Almost the same setup in every game.', 'Very little to memorise.', 'No early risks for your king.'], bad: ['Easy to play without thinking, and then you learn less.', 'Gives Black an easy, equal game.'] },
  scotch: { ease: 8, attack: 7, good: ['Opens the centre at once.', 'Active pieces from the start.', 'Fewer lines to learn than the Ruy Lopez.'], bad: ['Trades a centre pawn early, so the tension is gone.', 'Black\'s pieces get active too.'] },
  vienna: { ease: 7, attack: 8, good: ['Prepares f4 with a knight already out.', 'Many opponents do not know it.'], bad: ['Pushing the f-pawn opens your own king.', 'Black is fine with a quick ...d5.'] },
  'four-knights': { ease: 9, attack: 5, good: ['The most natural moves in chess.', 'Safe and easy to remember.'], bad: ['Black can copy you and stay equal.', 'Can become quiet very early.'] },
  english: { ease: 5, attack: 5, good: ['Flexible: you choose the kind of game.', 'Opponents have fewer prepared answers.'], bad: ['Plans are harder to see for a beginner.', 'Gives Black space in the centre if you are slow.'] },
  catalan: { ease: 4, attack: 6, good: ['The g2-bishop presses for the whole game.', 'Very safe king.'], bad: ['You may play a pawn down for a while.', 'Needs patience and good technique.'] },
  'kings-gambit': { ease: 4, attack: 9, good: ['Fast attacks on the open f-file.', 'Teaches courage and quick development.'], bad: ['Your own king is less safe.', 'With good defence Black stands better.'] },
  sicilian: { ease: 5, attack: 9, good: ['Unequal positions, so Black can play to win.', 'The half-open c-file gives clear play.'], bad: ['White often attacks first.', 'There is a lot to learn.'] },
  dragon: { ease: 3, attack: 10, good: ['A powerful bishop on g7.', 'Exciting attacks for both sides.'], bad: ['One slow move can lose the game.', 'You need to remember exact moves.'] },
  french: { ease: 7, attack: 6, good: ['A strong pawn wall.', 'You always know the target: the d4-pawn.'], bad: ['The c8-bishop is often shut in.', 'White gets more space.'] },
  'caro-kann': { ease: 8, attack: 5, good: ['Solid, with few weak pawns.', 'The c8-bishop gets out before the door closes.'], bad: ['Less space at the start.', 'It takes time to become active.'] },
  scandinavian: { ease: 9, attack: 5, good: ['You decide the opening on move one.', 'Very little to memorise.'], bad: ['Your queen comes out early and loses time.', 'White gets a small lead in development.'] },
  petrov: { ease: 7, attack: 4, good: ['Very solid.', 'Open lines and easy development.'], bad: ['Hard to win against careful play.', 'One wrong move order loses material early.'] },
  pirc: { ease: 5, attack: 6, good: ['Flexible, and hard to prepare against.', 'The g7-bishop can become strong later.'], bad: ['White gets a big centre.', 'You can get squeezed if you wait too long.'] },
  'kings-indian': { ease: 5, attack: 9, good: ['Real chances to attack White\'s king.', 'You can use the same setup against many first moves.'], bad: ['White gets more space.', 'If your attack fails, White wins on the other side.'] },
  nimzo: { ease: 4, attack: 7, good: ['Fights for the centre with pieces.', 'Trusted at the highest level.'], bad: ['You often give up a bishop for a knight.', 'You must understand pawn structures.'] },
  qgd: { ease: 8, attack: 4, good: ['One of the safest answers to d4.', 'Teaches sound, classical chess.'], bad: ['The c8-bishop starts behind its own pawns.', 'You defend first and attack later.'] },
  slav: { ease: 7, attack: 5, good: ['Solid, and the c8-bishop stays free.', 'A strong pawn on d5.'], bad: ['Some lines are sharp when you take on c4.', 'A bit passive if you never push ...c5 or ...e5.'] },
  dutch: { ease: 4, attack: 9, good: ['Fights for a win from move one.', 'Clear plan: attack the king\'s side.'], bad: ['The f-pawn move weakens your own king.', 'White has several strong setups against it.'] },
}

/** Marks for soundness: `lost` is how many of 100 winning chances your own moves gave away. */
export const soundness = (lost: number) => Math.round(Math.max(1, Math.min(9.5, 9.5 - lost * 0.35)) * 10) / 10
export const WEIGHTS = { sound: 0.4, ease: 0.35, attack: 0.25 }
export interface Rating { total: number; sound: number; ease: number; attack: number }
export function ratingOf(id: string): Rating | null {
  const n = NOTES[id]; const s = SCORES[id]
  if (!n || !s) return null
  const sound = soundness(s.lost)
  return { sound, ease: n.ease, attack: n.attack, total: Math.round((sound * WEIGHTS.sound + n.ease * WEIGHTS.ease + n.attack * WEIGHTS.attack) * 10) / 10 }
}
export const sideWord = (c: Color) => (c === 'w' ? 'White' : 'Black')
