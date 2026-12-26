// Searches the user's books and answers only with what is really printed there, always with the page.
import type { Book, Page } from './ingest.ts'

const STOP = new Set('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my no not of on or our should so some than that the their them then there these they this to us was we were what when where which who why will with would you your about book books say says tell explain mean means please chapter page'.split(' '))
export const stem = (w: string) => w.replace(/(?:ies)$/, 'y').replace(/(?<=[a-z]{3})(?:ing|ed)$/, '').replace(/(?<=[a-z]{3}[^s])s$/, '').replace(/([^aeiouls])\1$/, '$1').replace(/(?<=[a-z]{4})e$/, '')
export const terms = (t: string) => (t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-z][a-z'-]+|[a-h][1-8]/g) ?? []).flatMap((w) => w.split(/[-']/)).filter((w) => w.length > 1 && !STOP.has(w)).map(stem)

/** Single sentences. A heading stays a line of its own. */
const sentences = (text: string) => text.split(/\n{2,}/).flatMap((p) => p.replace(/\n/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z"“(\d])/))
  .flatMap((s) => s.replace(/^((?:[A-Z][A-Z'’,:-]*\s+){2,}[A-Z]{2,})\s+(?=[A-Z][a-z]|A [a-z])/, '$1\n').split('\n')).filter((s) => s.trim())

export interface Passage { book: string; page: number; chapter: string; text: string }
export interface Hit extends Passage { score: number; matched: string[] }
interface Doc extends Passage { tf: Map<string, number>; len: number }
export interface Index { docs: Doc[]; df: Map<string, number>; avg: number }

/** Cuts pages into passages of about 90 words, so results point to the right paragraph. */
export function buildIndex(pages: Page[]): Index {
  const docs: Doc[] = []
  const df = new Map<string, number>()
  for (const p of pages) {
    const sents = sentences(p.text)
    let buf: string[] = []; let words = 0
    const flush = () => {
      const text = buf.join('\n').trim(); buf = []; words = 0
      if (text.length < 15) return
      const ts = terms(text); const tf = new Map<string, number>()
      for (const t of ts) tf.set(t, (tf.get(t) ?? 0) + 1)
      for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1)
      docs.push({ book: p.book, page: p.page, chapter: p.chapter, text, tf, len: ts.length })
    }
    for (const s of sents) { buf.push(s); words += s.split(' ').length; if (words >= 90) flush() }
    flush()
  }
  return { docs, df, avg: docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length) }
}

/** How much of a text is moves, from 0 to 1. A question in words is better answered by words. */
export const density = (t: string) => { const all = t.split(/\s+/).length; const mv = t.match(/(?:^|\s)(?:[KQRBPN]|Kt|[1-8]|×|-|\d+\.+|[KQRBN]?[a-h]?x?[a-h][1-8][+#]?|O-O(?:-O)?)(?=[\s,;.)!]|$)/g)?.length ?? 0; return Math.min(1, mv / all) }

export function search(ix: Index, query: string, n = 8, only?: { book?: string; from?: number; to?: number }): Hit[] {
  const q = [...new Set(terms(query))]
  if (!q.length) return []
  const N = ix.docs.length
  const idf = (t: string) => Math.log(1 + (N - (ix.df.get(t) ?? 0) + 0.5) / ((ix.df.get(t) ?? 0) + 0.5))
  return ix.docs
    .filter((d) => !only || ((!only.book || d.book === only.book) && (!only.from || d.page >= only.from) && (!only.to || d.page <= only.to)))
    .map((d) => {
      let score = 0; const matched: string[] = []
      for (const t of q) { const f = d.tf.get(t); if (f) { matched.push(t); score += idf(t) * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.len / ix.avg)) } }
      return { book: d.book, page: d.page, chapter: d.chapter, text: d.text, score: score * (0.5 + 0.5 * matched.length / q.length) * (1 - 0.6 * density(d.text)), matched }
    })
    .filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, n)
}

export interface BookAnswer { found: boolean; passages: (Hit & { quote: string })[]; missing: string[] }
/** Answers with the most fitting sentences. When the books do not cover the question, it says so. */
export function answer(ix: Index, question: string, only?: Parameters<typeof search>[3]): BookAnswer {
  const q = [...new Set(terms(question))]
  const missing = q.filter((t) => !ix.df.has(t))
  const hits = search(ix, question, 6, only)
  const need = Math.max(1, Math.ceil(q.length / 2))
  const good = hits.filter((h) => h.matched.length >= need && h.score >= hits[0].score * 0.45).slice(0, 3)
  if (!q.length || missing.length > q.length / 2 || !good.length) return { found: false, passages: [], missing }
  return { found: true, missing, passages: good.map((h) => ({ ...h, quote: bestSentences(h.text, q) })) }
}

function bestSentences(text: string, q: string[]): string {
  const all = text.split('\n')
  const full = all.filter((x) => /[.!?:"”)]$/.test(x.trim()) && terms(x).length > 2)
  const s = full.length ? full : all
  const val = s.map((x) => { const t = new Set(terms(x)); return q.filter((w) => t.has(w)).length - 2 * density(x) })
  const i = val.indexOf(Math.max(...val))
  // Two sentences only when the book prints them next to each other.
  const next = s[i + 1] && all.indexOf(s[i + 1]) === all.indexOf(s[i]) + 1 ? s[i + 1] : ''
  const two = `${s[i]} ${next}`.trim()
  return two.length <= 420 ? two : s[i].length <= 420 ? s[i] : `${s[i].slice(0, 420).replace(/\s+\S*$/, '')} …`
}

export interface RevisionCard { id: string; book: string; page: number; term: string; front: string; back: string }
/** Cards made from sentences where the book itself explains a word. The word is hidden on the front. */
export function revisionCards(book: Book, pages: Page[], max = 60): RevisionCard[] {
  const out: RevisionCard[] = []
  for (const [term, where] of Object.entries(book.concepts)) {
    const re = new RegExp(`\\b(${term.replace(/ /g, '[\\s-]+')}(?:s|es)?)\\b,?\\s+(?:is|are|means|happens|occurs|refers|consists|takes place)\\b`, 'i')
    for (const n of where) {
      const p = pages.find((x) => x.page === n)
      const s = sentences(p?.text ?? '').find((x) => re.test(x) && x.length > 24 && x.length < 280)
      if (!s) continue
      out.push({ id: `book:${book.id}:${term}`, book: book.id, page: n, term, front: s.trim().replace(new RegExp(term.replace(/ /g, '[\\s-]+') + '(?:s|es)?', 'gi'), '_____'), back: s.trim() })
      break
    }
    if (out.length >= max) break
  }
  return out
}
