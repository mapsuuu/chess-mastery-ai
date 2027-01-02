// Takes a picture of the listed screens: node scripts/shots.mjs [filter]
import { chromium } from '@playwright/test'
const base = process.env.URL ?? 'http://localhost:4310'
const screens = { home: '', setup: 'play/new', openings: 'learn/openings', italian: 'learn/openings/italian', tactics: 'learn/tactics', fork: 'learn/tactics/fork', own: 'learn/openings/new', middle: 'learn/middlegame', endgame: 'learn/endgame', style: 'learn/style', outposts: 'learn/positional/outposts', words: 'learn/words', puzzles: 'puzzles', mate2: 'puzzles/m2', masters: 'masters', tal: 'masters/tal', opera: 'masters/morphy-opera', daily: 'daily', progress: 'progress', books: 'books', review: 'review', settings: 'settings', lab: 'lab' }
const only = process.argv[2]
const b = await chromium.launch()
const errors = []
await Promise.all(Object.entries({ desk: { width: 1366, height: 768 }, phone: { width: 390, height: 844 } }).map(async ([size, vp]) => {
  const c = await b.newContext({ viewport: vp }); const p = await c.newPage()
  // Leave the developer's name out of the pictures.
  if (process.env.PRIVATE) await p.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '.credit{visibility:hidden}' }))))
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(base); await p.waitForSelector('dialog'); if (!only || only === 'welcome') await p.screenshot({ path: `shots/${size}-welcome.png` })
  await p.click('dialog .options button')
  for (const [n, path] of Object.entries(screens)) {
    if (only && !n.match(only)) continue
    await p.goto(`${base}/#/${path}`); await p.waitForTimeout(700)
    await p.screenshot({ path: `shots/${size}-${n}.png` })
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) console.log(size, n, 'overflows by', over)
  }
  await c.close()
}))
await b.close(); console.log(errors.length ? [...new Set(errors)] : 'no console errors')

// Contact sheets, to look at many screens at once.
