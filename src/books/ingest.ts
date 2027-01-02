// Turns a PDF into pages, chapters, chess lines and concepts. Text only: pictures of boards are not read.
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { GLOSSARY } from '../content/glossary.ts'
import { findLines, type BookLine } from './notation.ts'
import { findDescriptive } from './descriptive.ts'

export interface Chapter { title: string; page: number; level: number }
export interface Book {
  id: string; title: string; author: string; pages: number; at: number; size: number
  chapters: Chapter[]; chaptersFrom: 'outline' | 'headings' | 'none'
  lines: BookLine[]
  /** Chess idea -> pages where the book talks about it. */
  concepts: Record<string, number[]>
  /** Pages without readable text, usually scanned pictures. */
  empty: number
  words: number
}
/** One page of text, stored in the "chunks" table. */
export interface Page { id: string; book: string; page: number; chapter: string; text: string }

interface Row { text: string; size: number }
interface Item { str: string; height: number; width: number; hasEOL: boolean; transform: number[] }

const GAP = 6
/**
 * Some books print two columns line by line, so the file mixes left and right. Finds the empty strip between
 * them and puts the left column first. Narrow columns, such as a table of moves, are left as they are.
 */
export function readingOrder(items: Item[]): Item[] {
  const solid = items.filter((i) => i.str.trim())
  if (solid.length < 8) return items
  const x = (i: Item) => i.transform[4]; const end = (i: Item) => x(i) + i.width
  const [from, to] = [Math.min(...solid.map(x)), Math.max(...solid.map(end))]
  const chars = (xs: Item[]) => xs.reduce((n, i) => n + i.str.length, 0); const all = chars(solid)
  const rows = (xs: Item[]) => new Set(xs.map((i) => Math.round(i.transform[5] / 3)))
  let gap = 0; let best = 0
  for (let g = 0.35; g <= 0.65; g += 0.01) {
    const at = from + (to - from) * g
    // A real gap is a clearly empty strip, much wider than the space between two words.
    const across = solid.filter((i) => x(i) < at + GAP && end(i) > at - GAP); const left = solid.filter((i) => end(i) <= at - GAP); const right = solid.filter((i) => x(i) >= at + GAP)
    if (chars(across) > all * 0.25 || rows(across).size > rows(solid).size * 0.25) continue
    const [l, r] = [rows(left), rows(right)]; const shared = [...l].filter((y) => r.has(y)).length
    if (shared < 4 || chars(left) / l.size < 20 || chars(right) / r.size < 20) continue
    if (shared * 100 - chars(across) > best) { best = shared * 100 - chars(across); gap = at }
  }
  if (!gap) return items
  const out: Item[] = []; let left: Item[] = []; let right: Item[] = []; let side: Item[] = left
  const empty = () => { out.push(...left, ...right); left = []; right = []; side = left }
  for (const i of items) {
    if (i.str.trim()) {
      if (x(i) < gap + GAP && end(i) > gap - GAP) { empty(); out.push(i); continue }
      side = x(i) >= gap ? right : left
    }
    side.push(i)
  }
  empty()
  return out
}

function rowsOf(items: Item[]): Row[] {
  const rows: Row[] = []
  let text = ''; let size = 0; let y: number | null = null
  const flush = () => { const t = text.replace(/\s+/g, ' ').trim(); if (t) rows.push({ text: t, size: Math.round(size * 10) / 10 }); text = ''; size = 0 }
  for (const i of items) {
    if (y !== null && i.str.trim() && Math.abs(i.transform[5] - y) > Math.max(4, i.height * 0.6)) flush()
    if (i.str.trim()) { y = i.transform[5]; size = Math.max(size, i.height) }
    text += i.str
    if (i.hasEOL) { flush(); y = null }
  }
  flush()
  return rows
}
/** Joins rows into running text and repairs words that were split at a line end. */
/** A change of letter size starts a new paragraph, so headings do not melt into the text. */
const flow = (rows: Row[]) => rows.map((r, i) => (i && Math.abs(r.size - rows[i - 1].size) > rows[i - 1].size * 0.12 ? '\n' : '') + r.text).join('\n').replace(/([a-z])-\n([a-z])/g, '$1$2')

const NUMBERED = /^(chapter|part|lesson|section|game|unit)\s+([0-9]+|[ivxlc]+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i

export async function readPdf(doc: PDFDocumentProxy, file: { name: string; size: number }, onPage?: (n: number, all: number) => void): Promise<{ book: Book; pages: Page[] }> {
  const id = `b${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
  const raw: { rows: Row[]; text: string }[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n)
    const rows = rowsOf(readingOrder((await p.getTextContent()).items.filter((i) => 'str' in i) as Item[]))
    raw.push({ rows, text: flow(rows) })
    p.cleanup()
    onPage?.(n, doc.numPages)
  }
  const meta = (await doc.getMetadata().catch(() => null))?.info as { Title?: string; Author?: string } | undefined
  let chapters = await outlineOf(doc)
  let from: Book['chaptersFrom'] = chapters.length ? 'outline' : 'none'
  if (!chapters.length) { chapters = headings(raw.map((r) => r.rows)); if (chapters.length) from = 'headings' }

  const chapterAt = (n: number) => chapters.filter((c) => c.page <= n).at(-1)?.title ?? ''
  const pages = raw.map((r, i): Page => ({ id: `${id}:${String(i + 1).padStart(5, '0')}`, book: id, page: i + 1, chapter: chapterAt(i + 1), text: r.text }))
  const texts = pages.map((p) => ({ page: p.page, text: p.text }))
  const title = meta?.Title?.trim() && !/^(untitled|microsoft word)/i.test(meta.Title) ? meta.Title.trim() : file.name.replace(/\.pdf$/i, '')
  return {
    pages,
    book: { id, title, author: meta?.Author?.trim() ?? '', pages: doc.numPages, at: Date.now(), size: file.size, chapters, chaptersFrom: from, lines: [...findLines(texts), ...findDescriptive(texts)].sort((a, b) => a.page - b.page).slice(0, 300), concepts: conceptsOf(texts), empty: raw.filter((r) => r.text.length < 20).length, words: raw.reduce((s, r) => s + r.text.split(/\s+/).length, 0) },
  }
}

async function outlineOf(doc: PDFDocumentProxy): Promise<Chapter[]> {
  const out: Chapter[] = []
  type Node = { title: string; dest: string | unknown[] | null; items: Node[] }
  const walk = async (nodes: Node[], level: number): Promise<void> => {
    for (const n of nodes) {
      try {
        const dest = typeof n.dest === 'string' ? await doc.getDestination(n.dest) : n.dest
        if (dest?.[0]) out.push({ title: n.title.trim(), page: (typeof dest[0] === 'number' ? dest[0] : await doc.getPageIndex(dest[0] as Parameters<typeof doc.getPageIndex>[0])) + 1, level })
      } catch { /* A broken bookmark is skipped. */ }
      if (level < 3 && n.items?.length) await walk(n.items, level + 1)
    }
  }
  await walk(((await doc.getOutline()) ?? []) as Node[], 0)
  // The deepest level that still gives a list a person can read.
  const named = out.filter((c) => c.title)
  const fit = [3, 2, 1, 0].map((l) => named.filter((c) => c.level <= l)).find((x) => x.length <= 150) ?? named.slice(0, 150)
  return fit.map((c, i) => [c, i] as const).sort((a, b) => a[0].page - b[0].page || a[1] - b[1]).map(([c]) => c)
}

/** Without bookmarks: "Chapter 3 ..." lines, or short lines in clearly larger letters. */
export function headings(pages: Row[][]): Chapter[] {
  const sizes = new Map<number, number>()
  for (const p of pages) for (const r of p) sizes.set(r.size, (sizes.get(r.size) ?? 0) + r.text.length)
  const body = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
  const out: Chapter[] = []
  for (const [i, rows] of pages.entries()) {
    // A page with many "Chapter" lines is the table of contents.
    if (rows.filter((r) => NUMBERED.test(r.text)).length > 3) continue
    for (const [j, r] of rows.slice(0, 6).entries()) {
      const big = body > 0 && r.size >= body * 1.35 && r.text.length >= 4 && r.text.length < 80 && /[a-z]{3}/i.test(r.text)
      if (!(NUMBERED.test(r.text) && r.text.length < 90 && (big || j < 3)) && !big) continue
      const next = rows[j + 1]
      const title = NUMBERED.test(r.text) && r.text.length < 14 && next && next.size >= body * 1.2 && next.text.length < 80 ? `${r.text}: ${next.text}` : r.text
      if (out.at(-1)?.title !== title) out.push({ title, page: i + 1, level: 0 })
      break
    }
  }
  return out.length >= 2 && out.length <= pages.length ? out : []
}

export function conceptsOf(pages: { page: number; text: string }[]): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  for (const term of Object.keys(GLOSSARY)) {
    const re = new RegExp(`\\b${term.replace(/[^a-z ]/gi, '.').replace(/ /g, '[\\s-]+')}(?:s|es)?\\b`, 'i')
    const hits = pages.filter((p) => re.test(p.text)).map((p) => p.page)
    if (hits.length) out[term] = hits
  }
  return out
}
