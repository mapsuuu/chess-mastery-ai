// Looks up the opening name of a game in the Lichess opening list.
import { Chess } from 'chess.js'
let cache: Promise<Map<string, [string, string]>> | null = null
const list = () => (cache ??= fetch('data/openings.json').then((r) => r.json() as Promise<[string, string, string][]>).then((x) => new Map(x.map(([k, e, n]) => [k, [e, n] as [string, string]]))).catch(() => { cache = null; return new Map() }))
export const openingName = async (san: string[]) => (await openingTrail(san)).name
/** The most exact known name, and how many moves (of both sides) are still in the list. */
export async function openingTrail(san: string[]): Promise<{ name: string; known: number; eco: string }> {
  const names = await list()
  const c = new Chess()
  let name = ''
  let eco = ''
  let known = 0
  for (const [i, s] of san.slice(0, 36).entries()) {
    try { c.move(s) } catch { break }
    const n = names.get(c.fen().split(' ').slice(0, 3).join(' '))
    if (n) { [eco, name] = n; known = i + 1 }
  }
  return { name, known, eco }
}
