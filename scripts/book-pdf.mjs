// Prints a saved web book as a real PDF for testing: node scripts/book-pdf.mjs <in.htm> <out.pdf>
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'
const [src, out] = process.argv.slice(2)
const b = await chromium.launch()
const c = await b.newContext({ javaScriptEnabled: false, offline: true })
const p = await c.newPage()
await p.goto(pathToFileURL(src).href, { waitUntil: 'load' })
await p.pdf({ path: out, format: 'A5', outline: true, tagged: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center"><span class="pageNumber"></span></div>', margin: { top: '15mm', bottom: '15mm', left: '12mm', right: '12mm' } })
await b.close()
