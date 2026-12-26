// Books are made as real PDF files with a browser, then read back with the same code the app uses.
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { beforeAll, describe, expect, it } from 'vitest'
import { readingOrder, readPdf, type Book, type Page } from '../src/books/ingest.ts'
import { findLines } from '../src/books/notation.ts'
import { findDescriptive } from '../src/books/descriptive.ts'
import { answer, buildIndex, revisionCards, search } from '../src/books/search.ts'

const page = (h: string, body: string) => `<section style="break-after:page">${h ? `<h1>${h}</h1>` : ''}${body}</section>`
const filler = '<p>Good players look at the whole board. They ask what changed after every move and only then decide what to do.</p>'
const BOOKS = {
  strategy: { outline: true, html: `<title>Plans for Beginners</title>${page('Chapter 1: Open files', '<p>An open file is a file without pawns. Rooks belong on open files, because nothing blocks their way.</p><p>The first player to put a rook on the open file usually keeps control of it.</p>' + filler)}${page('Chapter 2: Trading queens', '<p>Trade queens when your king is in danger, or when you are ahead in material. Without queens the attacker has fewer chances.</p><p>Do not trade queens when your own attack is strong.</p>')}${page('', filler + '<p>An outpost is a square where your knight can never be chased away by an enemy pawn.</p>')}` },
  games: { outline: false, html: `<title>untitled</title>${page('Chapter 1', '<h2 style="font-size:26px">The Italian Game</h2><p>White develops quickly: 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 (3... Nf6 4. Ng5 is the Two Knights) 4. c3 Nf6 5. d3 d6 6. O-O O-O and both kings are safe.</p>' + filler)}${page('Chapter 2', '<h2 style="font-size:26px">A short game</h2><p>1.e4 e5 2.♘f3 d6 3.d4 ♗g4 4.dxe5 ♗xf3 5.♕xf3 dxe5 6.♗c4 ♘f6 7.♕b3 ♕e7 8.♘c3 c6 9.♗g5 b5</p><p>White gave a knight here. Then 10.♘xb5 cxb5 11.♗xb5+ ♘bd7 12.0-0-0 and Black is stuck.</p>')}${page('', '<p>Study this position: 8/8/8/4k3/8/8/8/3QK3 w - - 0 1</p>' + filler)}` },
  tricky: { outline: false, html: `<title>Pins and Forks</title>${page('', '<p>A fork is an attack on two pieces at once. A pin stops a piece from moving because something more valu-<br>able stands behind it.</p>')}${page('', '<p>Zugzwang means that every legal move makes your position worse.</p>' + filler)}` },
  columns: { outline: false, html: `<title>Two columns</title><div style="position:relative;height:300px"><h2 style="margin:0">A heading over both columns of this page</h2>${[['A passed pawn is a pawn that no enemy', 'A bishop pair is strong in open'], ['pawn can stop on its way to the last row.', 'positions, because both colours are covered.'], ['Put your rook behind the passed pawn.', 'Open the centre when you have two bishops.'], ['1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6', '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7'], ['This is called the Ruy Lopez opening.', 'This is one line of a closed opening.']].map(([l, r], i) => `<div style="position:absolute;top:${50 + i * 24}px;left:0">${l}</div><div style="position:absolute;top:${50 + i * 24}px;left:350px">${r}</div>`).join('')}</div>` },
  table: { outline: false, html: `<title>Moves</title><p>The moves of the game in a table, as many books print them.</p>${['e4 e5', 'Nf3 Nc6', 'Bc4 Bc5', 'c3 Nf6', 'd3 d6', 'O-O O-O'].map((x, i) => `<div style="display:flex"><span style="width:300px">${i + 1}. ${x.split(' ')[0]}</span><span>${x.split(' ')[1]}</span></div>`).join('')}` },
}
const got: Record<string, { book: Book; pages: Page[] }> = {}
beforeAll(async () => {
  mkdirSync('test-reports/tmp', { recursive: true })
  const b = await chromium.launch(); const p = await b.newPage()
  for (const [k, v] of Object.entries(BOOKS)) {
    await p.setContent(`<html lang="en"><body style="font:16px serif">${v.html}</body></html>`)
    const pdf = await p.pdf({ outline: v.outline, tagged: v.outline })
    writeFileSync(`test-reports/tmp/${k}.pdf`, pdf)
    got[k] = await readPdf(await getDocument({ data: new Uint8Array(pdf) }).promise, { name: `${k}.pdf`, size: pdf.length })
  }
  await b.close()
}, 60000)

describe('three PDF books', () => {
  it('reads chapters from bookmarks or from headings', () => {
    expect(got.strategy.book.chaptersFrom).toBe('outline')
    expect(got.strategy.book.chapters.map((c) => [c.title, c.page])).toEqual([['Chapter 1: Open files', 1], ['Chapter 2: Trading queens', 2]])
    expect(got.games.book.chaptersFrom).toBe('headings'); expect(got.games.book.chapters.map((c) => c.page)).toEqual([1, 2])
    expect(got.games.book.title).toBe('games')
  })
  it('turns printed moves into real games, also with piece pictures, and skips side lines', () => {
    const [a, b, c] = got.games.book.lines
    expect(a.san.join(' ')).toBe('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'); expect(a.page).toBe(1)
    expect(b.san.slice(0, 6).join(' ')).toBe('e4 e5 Nf3 d6 d4 Bg4'); expect(b.san.at(-1)).toBe('O-O-O'); expect(b.page).toBe(2)
    expect(c.startFen).toMatch(/^8\/8\/8\/4k3/); expect(c.page).toBe(3)
  })
  it('reads two columns one after the other, even when the file prints them line by line', () => {
    const text = got.columns.pages[0].text.replace(/\s+/g, ' ')
    expect(text).toContain('no enemy pawn can stop on its way to the last row. Put your rook behind the passed pawn.')
    expect(text).toContain('strong in open positions, because both colours are covered.')
    expect(text.startsWith('A heading over both columns')).toBe(true)
    expect(got.columns.book.lines.map((l) => l.san.join(' '))).toEqual(['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7'])
  })
  it('leaves an ordinary page alone when every word is a separate piece', () => {
    const words = 'White cannot win by playing the pawn here because Black simply waits and then draws'.split(' ')
    const page = Array.from({ length: 12 }, (_, r) => { let x = 50; return words.map((w, i) => { const it = { str: w, height: 11, width: w.length * 5.2 + ((r * 7 + i) % 4), hasEOL: i === words.length - 1, transform: [11, 0, 0, 11, x, 700 - r * 14] }; x += it.width + 3; return it }) }).flat()
    expect(readingOrder(page)).toEqual(page)
  })
  it('does not tear a table of moves apart', () => expect(got.table.book.lines[0]?.san.join(' ')).toBe('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'))
  it('repairs words split at line ends', () => { expect(got.tricky.pages[0].text).toContain('valuable') })
  it('answers with the right page, across books', () => {
    const ix = buildIndex(Object.values(got).flatMap((x) => x.pages))
    for (const [q, k, n] of [['When should I trade queens?', 'strategy', 2], ['Why do rooks belong on open files?', 'strategy', 1], ['What is zugzwang?', 'tricky', 2], ['What is an outpost?', 'strategy', 3], ['What is a fork?', 'tricky', 1]] as const) {
      const a = answer(ix, q); expect(a.found, q).toBe(true); expect(a.passages[0].quote, q).not.toMatch(/^Chapter/); expect([a.passages[0].book, a.passages[0].page], q).toEqual([got[k].book.id, n])
      // The quote must be printed on that very page.
      const text = got[k].pages[n - 1].text.replace(/\s+/g, ' '); expect(text, q).toContain(a.passages[0].quote.replace(/\s+/g, ' '))
    }
  })
  it('says so when the books do not cover a question', () => {
    const ix = buildIndex(Object.values(got).flatMap((x) => x.pages))
    for (const q of ['How do I play the Sicilian Dragon?', 'Who won the football cup?', '???']) expect(answer(ix, q).found, q).toBe(false)
    expect(search(ix, '')).toEqual([]); expect(answer(buildIndex([]), 'What is a fork?').found).toBe(false)
  })
  it('keeps a printed heading out of the quotation', () => {
    const ix = buildIndex([{ book: 'b', page: 1, chapter: '', text: 'GENERAL STRATEGY OF THE OPENING The main thing is to develop the pieces quickly.' } as never])
    expect(answer(ix, 'How do I develop pieces?').passages[0].quote).toBe('The main thing is to develop the pieces quickly.')
  })
  it('makes revision cards only from the book\'s own sentences', () => {
    const cards = Object.values(got).flatMap((x) => revisionCards(x.book, x.pages))
    expect(cards.map((c) => c.term)).toEqual(expect.arrayContaining(['open file', 'outpost', 'zugzwang', 'fork']))
    for (const c of cards) { const g = Object.values(got).find((x) => x.book.id === c.book)!; expect(g.pages[c.page - 1].text.replace(/\s+/g, ' ')).toContain(c.back); expect(c.front.toLowerCase()).not.toContain(c.term) }
  })
  it('does not invent games from ordinary text', () => { expect(findLines([{ page: 1, text: 'In 1. chapter we met a4 paper and 2. b5 rooms. On page 3 see d4.' }])).toEqual([]) })
})

describe('old English notation', () => {
  it('reads a classic game, and stops where the print is unclear', () => {
    const text = ['1. P - K 4 P - K 4', '2. Kt - K B 3 Kt - Q B 3', '3. B - Kt 5 Kt - B 3', '4. O - O P - Q 3', 'White now threatens P - Q 4.', '5. P - Q 4 B - Q 2', '6. Kt - B 3 B - K 2', '7. R - K 1 P × P', '8. Kt × P Kt × Kt', '9. Q × Kt B × B', '10. Kt × B O - O', '11. Kt - Kt 9'].join('\n')
    const [g] = findDescriptive([{ page: 75, text }])
    expect(g.san.join(' ')).toBe('e4 e5 Nf3 Nc6 Bb5 Nf6 O-O d6 d4 Bd7 Nc3 Be7 Re1 exd4 Nxd4 Nxd4 Qxd4 Bxb5 Nxb5 O-O'); expect(g.page).toBe(75)
  })
  it('does not take sentences for games', () => { expect(findDescriptive([{ page: 1, text: '1. Bring out your knights.\n2. Castle early.\n3. P - K 4 is a good first move.' }])).toEqual([]) })
})
