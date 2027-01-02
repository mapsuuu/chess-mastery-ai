// Saves everything in IndexedDB, the browser's own database on this computer.
const NAME = 'chess-mastery'
const STORES = ['kv', 'games', 'books', 'chunks'] as const
export type StoreName = (typeof STORES)[number]

let opening: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(NAME, 1)
    r.onupgradeneeded = () => {
      const d = r.result
      d.createObjectStore('kv')
      d.createObjectStore('games', { keyPath: 'id' })
      d.createObjectStore('books', { keyPath: 'id' })
      d.createObjectStore('chunks', { keyPath: 'id' }).createIndex('book', 'book')
    }
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => { opening = null; reject(r.error) }
  })
  return opening
}

const done = <T,>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error) })
const finished = (t: IDBTransaction) => new Promise<void>((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error) })

export const db = {
  async get<T>(key: string): Promise<T | undefined> { return done((await open()).transaction('kv').objectStore('kv').get(key)) as Promise<T | undefined> },
  async set(key: string, value: unknown) { const t = (await open()).transaction('kv', 'readwrite'); t.objectStore('kv').put(value, key); await finished(t) },
  async all<T>(store: Exclude<StoreName, 'kv'>): Promise<T[]> { return done((await open()).transaction(store).objectStore(store).getAll()) as Promise<T[]> },
  async put(store: Exclude<StoreName, 'kv'>, items: unknown[]) {
    const t = (await open()).transaction(store, 'readwrite')
    for (const x of items) t.objectStore(store).put(x)
    await finished(t)
  },
  async remove(store: Exclude<StoreName, 'kv'>, id: string) { const t = (await open()).transaction(store, 'readwrite'); t.objectStore(store).delete(id); await finished(t) },
  /** Book and pages in one step, so closing the app in the middle never leaves half a book. */
  async addBook(book: unknown, pages: unknown[]) {
    const t = (await open()).transaction(['books', 'chunks'], 'readwrite')
    for (const x of pages) t.objectStore('chunks').put(x)
    t.objectStore('books').put(book)
    await finished(t)
  },
  async removeBook(id: string) {
    const t = (await open()).transaction(['books', 'chunks'], 'readwrite')
    t.objectStore('books').delete(id)
    const cur = t.objectStore('chunks').index('book').openKeyCursor(IDBKeyRange.only(id))
    cur.onsuccess = () => { const c = cur.result; if (c) { t.objectStore('chunks').delete(c.primaryKey); c.continue() } }
    await finished(t)
  },
  /** Everything, for a backup file. */
  async dump(): Promise<Record<string, unknown>> {
    const d = await open()
    const t = d.transaction([...STORES])
    const kv = t.objectStore('kv')
    const [keys, values, games, books, chunks] = await Promise.all([done(kv.getAllKeys()), done(kv.getAll()), done(t.objectStore('games').getAll()), done(t.objectStore('books').getAll()), done(t.objectStore('chunks').getAll())])
    return { app: NAME, version: 1, kv: Object.fromEntries(keys.map((k, i) => [String(k), values[i]])), games, books, chunks }
  },
  /** Replaces everything with a backup. Runs as one step: it all works, or nothing changes. */
  async restore(data: Record<string, unknown>) {
    if (data.app !== NAME || typeof data.kv !== 'object' || !data.kv || !Array.isArray(data.games) || !Array.isArray(data.books) || !Array.isArray(data.chunks)) throw new Error('This file is not a Chess Mastery backup.')
    const t = (await open()).transaction([...STORES], 'readwrite')
    const undone = finished(t)
    try {
    for (const s of STORES) t.objectStore(s).clear()
    for (const [k, v] of Object.entries(data.kv)) t.objectStore('kv').put(v, k)
    for (const s of ['games', 'books', 'chunks'] as const) for (const x of data[s] as unknown[]) t.objectStore(s).put(x)
    } catch (e) { undone.catch(() => {}); t.abort(); throw e }
    await finished(t)
  },
}
