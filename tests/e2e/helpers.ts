import { test as base, expect, type Page } from '@playwright/test'
/** Every test fails on console errors, page errors and any request to another computer. */
export const test = base.extend<{ watch: string[] }>({
  watch: [async ({ page }, use) => {
    const bad: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()) })
    page.on('pageerror', (e) => bad.push(String(e)))
    page.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', ''].includes(u.hostname)) bad.push(`outside request: ${r.url()}`) })
    await use(bad)
    expect(bad).toEqual([])
  }, { auto: true }],
})
export { expect }
export async function open(page: Page, path = '') {
  await page.goto('/'); const d = page.locator('dialog'); await d.waitFor(); await d.locator('.options button').first().click(); await expect(d).toHaveCount(0)
  if (path) await page.goto(`/#/${path}`)
}
export async function move(page: Page, a: string, b: string) { for (const s of [a, b]) { const x = (await page.locator(`[data-square=${s}]`).first().boundingBox())!; await page.mouse.click(x.x + x.width / 2, x.y + x.height / 2) } }
export const fen = (page: Page) => page.locator('.board').first().getAttribute('data-fen')
export const myTurn = (page: Page) => expect(page.getByText('What to do now')).toBeVisible({ timeout: 25000 })
/** Puts a game into storage and opens it. */
export async function setLive(page: Page, live: object) {
  await page.evaluate((v) => new Promise<void>((res, rej) => { const r = indexedDB.open('chess-mastery', 1); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'live'); t.oncomplete = () => { r.result.close(); res() }; t.onerror = () => rej(t.error) } }), { id: 'gtest', at: Date.now(), pgn: '', startFen: null, me: 'w', level: 'casual', style: 'balanced', clock: 0, left: { w: 0, b: 0 }, seconds: [], opening: null, warned: 0, undone: 0, ...live })
  await page.goto('/#/play'); await page.reload()
}
