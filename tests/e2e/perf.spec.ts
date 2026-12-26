import { expect, open, setLive, test } from './helpers.ts'

test('moving pieces stays smooth while the engine works', async ({ page }) => {
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. c3 O-O' })
  const r = await page.evaluate(() => new Promise<{ fps: number; worst: number }>((res) => { const t: number[] = []; const f = (x: number) => { t.push(x); if (x - t[0] < 3000) requestAnimationFrame(f); else { const d = t.slice(1).map((v, i) => v - t[i]); res({ fps: Math.round(d.length / 3), worst: Math.round(Math.max(...d)) }) } }; requestAnimationFrame(f) }))
  console.log('frames per second while the engine works:', r.fps, 'longest frame ms:', r.worst); expect(r.fps).toBeGreaterThan(50); expect(r.worst).toBeLessThan(200)
})
