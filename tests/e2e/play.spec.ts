import { expect, fen, move, myTurn, open, setLive, test } from './helpers.ts'

test('play, get feedback, take back and redo', async ({ page }) => {
  await open(page, 'play/new'); await page.getByText('Start the game').click(); await myTurn(page)
  const t0 = Date.now(); await move(page, 'e2', 'e4')
  await expect(page.getByText('Your opponent played')).toBeVisible({ timeout: 20000 }); await myTurn(page)
  expect(Date.now() - t0).toBeLessThan(8000)
  // After a threatening reply the danger comes first, and the note about your move is folded away.
  const note = page.getByText(/Your move( before)?: e4/).first(); await expect(note).toBeAttached()
  if (!(await note.isVisible())) await page.getByText('More from the coach').click()
  await expect(note).toBeVisible()
  const after = await fen(page)
  await page.getByText('Take back').click(); await myTurn(page); expect(await fen(page)).toMatch(/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP/)
  await page.getByRole('button', { name: 'Redo' }).click(); await expect.poll(() => fen(page)).toBe(after)
})

test('warns before a blunder, shows the reply and safer moves, and can be overruled', async ({ page }) => {
  await open(page); await setLive(page, { startFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1' }); await myTurn(page)
  const before = await fen(page)
  await move(page, 'f3', 'f6'); const w = page.locator('.warning')
  await expect(w).toBeVisible({ timeout: 20000 }); await expect(w).toContainText('queen'); await expect(w.locator('.safer li')).toHaveCount(2)
  await expect(page.locator('.arrow.bad').first()).toBeVisible()
  await w.getByText('Show it on the board').first().click(); await expect(page.locator('.linebar')).toBeVisible(); await page.getByText('Back to the game').click()
  await w.getByText('Take it back').click(); await expect.poll(() => fen(page)).toBe(before)
  await move(page, 'f3', 'f6'); await w.getByText(/anyway/).click(); await expect(w).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Your move: Qxf6|Your move: Qf6/ })).toBeVisible()
})

test('does not stop a good checkmate, ends the game, reviews it', async ({ page }) => {
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6' }); await myTurn(page)
  await move(page, 'h5', 'f7'); await expect(page.getByText('You won!')).toBeVisible({ timeout: 15000 })
  await page.getByText('Review this game').click(); await expect(page.getByText('Accuracy', { exact: true })).toBeVisible({ timeout: 40000 })
  await page.goto('/#/review'); await expect(page.getByText('Won against Casual')).toBeVisible()
})

test('castling, en passant and promotion work on the board', async ({ page }) => {
  await open(page); await setLive(page, { startFen: '4k3/P7/8/8/8/8/8/4K2R w K - 0 1' }); await myTurn(page)
  await move(page, 'a7', 'a8'); await page.getByRole('button', { name: 'knight' }).click(); await expect.poll(() => fen(page)).toMatch(/^N3k3|^N/)
  await setLive(page, { startFen: 'rnbqkbnr/ppp1pppp/8/8/3pP3/5N2/PPPP1PPP/RNBQKB1R b KQkq e3 0 2', me: 'b' }); await myTurn(page)
  await move(page, 'd4', 'e3'); const go = page.getByText(/anyway/); await Promise.race([go.click().catch(() => {}), page.waitForTimeout(4000)])
  await expect.poll(() => fen(page)).not.toContain('3pP3')
  await setLive(page, { startFen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1' }); await myTurn(page)
  await move(page, 'e1', 'g1'); await expect.poll(() => fen(page)).toContain('R4RK1')
})

test('keyboard only: choose a square, see it announced, and move', async ({ page }) => {
  await open(page); await setLive(page, {}); await myTurn(page)
  await page.locator('[data-square=e2]').first().focus(); await page.keyboard.press('Enter')
  await expect(page.locator('[data-square=e4]').first()).toHaveAttribute('aria-label', /you can move here/)
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter')
  await expect.poll(() => fen(page)).toContain('4P3')
})

test('drag and drop, and illegal moves are refused', async ({ page }) => {
  await open(page); await setLive(page, {}); await myTurn(page)
  const c = async (s: string) => { const b = (await page.locator(`[data-square=${s}]`).first().boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const }
  const drag = async (a: string, b: string) => { await page.mouse.move(...await c(a)); await page.mouse.down(); await page.mouse.move(...await c(b), { steps: 6 }); await page.mouse.up() }
  const s = await fen(page); await drag('e2', 'e5'); expect(await fen(page)).toBe(s); await drag('e2', 'e4'); await expect.poll(() => fen(page)).not.toBe(s)
})

test('the coach answers questions in the game', async ({ page }) => {
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. c3 O-O' }); await myTurn(page)
  await page.getByRole('button', { name: 'Ask', exact: true }).click(); await page.getByLabel('Your question').fill('Why did my opponent castle?'); await page.keyboard.press('Enter')
  await expect(page.locator('.chat')).toContainText('king now stands on g8', { timeout: 15000 })
  await page.getByText('What happens if we trade queens?').click(); await expect(page.locator('.chat')).toContainText('cannot trade queens on this move', { timeout: 15000 })
})

test('the clock runs, and running out of time ends the game', async ({ page }) => {
  await open(page); await setLive(page, { clock: 10, left: { w: 3500, b: 600000 } })
  await expect(page.getByText('Your opponent won')).toBeVisible({ timeout: 12000 }); await expect(page.getByText('time ran out')).toBeVisible()
})

test('resign and draw offers', async ({ page }) => {
  await open(page); await setLive(page, {}); await myTurn(page)
  await page.getByText('Offer draw').click(); await expect(page.getByText('Too early for a draw')).toBeVisible({ timeout: 10000 })
  await page.getByRole('button', { name: 'Resign' }).click(); await page.locator('dialog').getByText('Resign', { exact: true }).click(); await expect(page.getByText('Your opponent won')).toBeVisible()
})

test('the engine check behind a warning can be opened', async ({ page }) => {
  const at = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1'
  await open(page); await setLive(page, { startFen: at }); await myTurn(page); await move(page, 'f3', 'f6'); await expect(page.locator('.warning')).toBeVisible({ timeout: 15000 })
  await page.getByText('How does the coach know?').click(); await expect(page.locator('.evidence .fen')).toHaveText(at); await expect(page.locator('.evidence')).toContainText('half-moves deep'); await expect(page.locator('.evidence')).toContainText('Qxf6')
})

test('the review says the same about a mistake as the live coach did', async ({ page }) => {
  test.setTimeout(120_000)
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5' }); await myTurn(page)
  await move(page, 'e5', 'f7')
  const warning = page.locator('.warning'); await expect(warning).toBeVisible({ timeout: 20000 })
  const said = (await warning.locator('h2').textContent())!
  const claims = await warning.locator('.claims').first().innerText()
  await page.getByRole('button', { name: 'Play Nxf7 anyway' }).click()
  await myTurn(page)
  await page.getByRole('button', { name: 'Resign' }).click(); await page.locator('dialog').getByRole('button', { name: 'Resign' }).click()
  await page.getByText('Review this game').click()
  await expect(page.getByText('Accuracy', { exact: true })).toBeVisible({ timeout: 60000 })
  await expect(page.getByText(said).first()).toBeVisible()
  await page.getByRole('button', { name: /Move 5: Nxf7/ }).click()
  const words = (t: string) => t.replace(/Practise this idea|\s+/g, ' ').trim()
  await expect.poll(async () => words(await page.locator('.claims').first().innerText())).toContain(words(claims))
})
