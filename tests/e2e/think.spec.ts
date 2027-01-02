import { Chess } from 'chess.js'
import { PLANS } from '../../src/content/plans.ts'
import { expect, move, open, test } from './helpers.ts'

for (const p of [PLANS[0], PLANS[6]]) test(`thinking lesson: ${p.id}`, async ({ page }) => {
  await open(page, `learn/plans/${p.id}`)
  await expect(page.locator('[data-square=' + p.look.answer[0] + ']')).toBeVisible()
  await page.locator('[data-square=' + p.look.answer[0] + ']').click()
  await page.getByRole('button', { name: 'Next step' }).click()
  await page.getByRole('button', { name: p.why.options[p.why.answer] }).click()
  await page.getByRole('button', { name: 'Next step' }).click()
  const good = p.options.find((o) => o.good)!
  await page.locator('.options button', { hasText: good.san }).first().click()
  await expect(page.getByText(`${good.san} is best.`)).toBeVisible()
  await page.getByRole('button', { name: 'Next step' }).click()
  await page.getByRole('button', { name: 'Play the next moves' }).click()
  await page.getByRole('button', { name: 'Next step' }).click()
  await page.locator('[data-square=' + p.but.answer[0] + ']').click()
  await expect(page.getByText('Yes, that is it.')).toBeVisible()
  await page.getByRole('button', { name: `Why ${p.but.tempt} fails` }).click()
  await page.getByRole('button', { name: 'Next step' }).click()
  const m = new Chess(p.again.fen).move(p.again.answer[0])
  await move(page, m.from, m.to)
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText('5 of 5 right at the first try')).toBeVisible()
  await page.getByRole('button', { name: 'All lessons' }).click()
  await expect(page.getByText('Last time: 5 of 5')).toBeVisible()
})
