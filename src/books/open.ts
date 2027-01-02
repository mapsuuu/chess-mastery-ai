// Opens a PDF in the browser. pdf.js runs in its own worker file that ships with the app.
import * as pdfjs from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { db } from '../store/db.ts'
import { readPdf, type Book, type Page } from './ingest.ts'

pdfjs.GlobalWorkerOptions.workerSrc = worker

export async function importPdf(file: File, onPage: (n: number, all: number) => void): Promise<Book> {
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  task.onPassword = () => { throw new Error('locked') }
  try {
    const doc = await task.promise
    const { book, pages } = await readPdf(doc, file, onPage)
    if (book.empty === book.pages) throw new Error('This PDF has only pictures and no readable text. It is probably a scan. Try a version with selectable text.')
    await db.addBook(book, pages)
    return book
  } catch (e) {
    const m = e instanceof Error ? e : new Error(String(e))
    if (m.name === 'PasswordException' || m.message === 'locked') throw new Error('This PDF is locked with a password. Open it in a PDF reader, save an unlocked copy, and add that.')
    if (m.name === 'InvalidPDFException') throw new Error('This file is not a readable PDF.')
    throw m
  } finally { void task.destroy() }
}
export const allPages = () => db.all<Page>('chunks')
