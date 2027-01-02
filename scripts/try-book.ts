// Reads one PDF with the app's own code and reports speed and results: node scripts/try-book.ts <file.pdf> [question...]
import { readFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readPdf } from '../src/books/ingest.ts'
import { answer, buildIndex, revisionCards } from '../src/books/search.ts'
const [file, ...qs] = process.argv.slice(2)
const data = readFileSync(file)
const t0 = performance.now()
const { book, pages } = await readPdf(await getDocument({ data: new Uint8Array(data) }).promise, { name: 'book.pdf', size: data.length })
const t1 = performance.now()
const ix = buildIndex(pages)
const t2 = performance.now()
console.log(`${book.title} | ${book.pages} pages | ${book.words} words | read ${Math.round(t1 - t0)} ms | index ${Math.round(t2 - t1)} ms | memory ${Math.round(process.memoryUsage().heapUsed / 1e6)} MB`)
console.log(`chapters from ${book.chaptersFrom}: ${book.chapters.length}`, book.chapters.slice(0, 12).map((c) => `${c.title} (${c.page})`))
console.log(`games or positions: ${book.lines.length}`, book.lines.slice(0, 6).map((l) => `p${l.page}: ${l.san.slice(0, 8).join(' ')}`))
console.log(`pages without text: ${book.empty} | concepts: ${Object.entries(book.concepts).map(([k, v]) => `${k} ${v.length}`).join(', ')}`)
console.log(`revision cards: ${revisionCards(book, pages).length}`, revisionCards(book, pages).slice(0, 4).map((c) => `p${c.page} ${c.back}`))
for (const q of qs) {
  const s = performance.now(); const a = answer(ix, q); const ms = Math.round(performance.now() - s)
  console.log(`\nQ ${q} (${ms} ms) found ${a.found}`)
  for (const p of a.passages) console.log(`  p${p.page} [${p.chapter}] ${p.quote}  ${pages[p.page - 1].text.replace(/\s+/g, ' ').includes(p.quote.replace(/\s+/g, ' ')) ? 'ON THE PAGE' : 'NOT ON THE PAGE'}`)
}
