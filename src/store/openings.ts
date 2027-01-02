// Openings the player made. They work everywhere a normal opening works: trainer, games and daily practice.
import { openingById, type Opening } from '../content/openings.ts'
import { getState, type MyOpening } from './state.ts'

export const asOpening = (m: MyOpening): Opening => ({
  id: m.id, name: m.name, eco: '', side: m.side, level: 2, taste: [], moves: m.moves, notes: {}, replies: [], mistakes: [], plans: [],
  what: 'Your own opening.', why: '', goal: '',
})
export function findOpening(id: string): Opening | undefined {
  const own = getState().mine.find((m) => m.id === id)
  return own ? asOpening(own) : openingById(id)
}
