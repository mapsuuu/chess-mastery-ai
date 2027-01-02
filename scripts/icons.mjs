// Draws the phone icons from public/favicon.svg.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
const svg = readFileSync('public/favicon.svg', 'utf8'); const b = await chromium.launch()
for (const n of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: n, height: n } })
  await p.setContent(`<style>*{margin:0}body{background:#17181a}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`)
  await p.screenshot({ path: `public/icon-${n}.png` })
}
await b.close()
