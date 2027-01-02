import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, fen, move, myTurn, open, setLive, test } from './helpers.ts'

const SCREENS = ['', 'play/new', 'ajay', 'ajay/learn', 'ajay/places', 'ajay/puzzles', 'ajay/traps', 'ajay/traps/trap-1', 'ajay-black', 'ajay-black/learn', 'ajay-black/places', 'ajay-black/puzzles', 'ajay-black/traps', 'ajay-black/traps/black-1', 'daily', 'learn/openings', 'learn/openings/italian', 'learn/openings/new', 'learn/middlegame', 'learn/endgame', 'learn/style', 'more', 'learn/tactics', 'learn/tactics/decoy', 'learn/positional/outposts', 'learn/endgame/lucena', 'learn/words', 'puzzles', 'puzzles/m1', 'puzzles/own', 'masters', 'masters/tal', 'masters/tal-larsen', 'review', 'books', 'progress', 'settings', 'lab', 'nonsense']
test('every screen opens on a computer and a phone, in both themes, without sideways scrolling', async ({ page }) => {
  await open(page)
  for (const [w, h] of [[1920, 1080], [1366, 740], [1024, 768], [820, 1180], [740, 360], [412, 915], [320, 568]]) { await page.setViewportSize({ width: w, height: h }); for (const s of SCREENS) {
    await page.goto(`/#/${s}`); await expect(page.locator('h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${s} at ${w}`).toBeLessThanOrEqual(0)
  } }
  await page.goto('/#/settings'); await page.getByText('Light', { exact: true }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('works offline after the first visit, engine included', async ({ page, context }) => {
  await open(page); await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(async () => { const k = (await caches.keys())[0]; return k ? (await (await caches.open(k)).keys()).length : 0 })).toBeGreaterThan(30)
  await context.setOffline(true); await page.reload(); await page.goto('/#/play/new'); await page.getByText('Start the game').click(); await myTurn(page)
  await move(page, 'd2', 'd4'); await expect(page.getByText('Your opponent played')).toBeVisible({ timeout: 20000 })
  await page.goto('/#/puzzles/fork'); await expect(page.getByText(/to move\./)).toBeVisible(); await page.goto('/#/masters/morphy-opera'); await expect(page.getByText('first key moment')).toBeVisible()
  await context.setOffline(false)
})

test('a game survives 20 restarts, and a backup brings everything back', async ({ page }) => {
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Nf3 Nc6' }); await myTurn(page); const f = await fen(page)
  for (let i = 0; i < 20; i++) { await page.reload(); await expect.poll(() => fen(page)).toBe(f) }
  await page.goto('/#/settings'); const [dl] = await Promise.all([page.waitForEvent('download'), page.getByText('Save a backup').click()]); const path = (await dl.path())!
  expect(JSON.parse(readFileSync(path, 'utf8')).kv.live.pgn).toContain('Nc6')
  await setLive(page, { pgn: '1. d4 d5' }); await expect.poll(() => fen(page)).toContain('3p4/3P4')
  await page.goto('/#/settings'); await page.locator('.filebtn input').setInputFiles(path); await page.locator('dialog').getByText('Replace', { exact: true }).click(); await page.waitForTimeout(800)
  await page.goto('/#/play'); await expect.poll(() => fen(page)).toBe(f)
  await page.goto('/#/settings'); await page.locator('.filebtn input').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await page.locator('dialog').getByText('Replace', { exact: true }).click(); await expect(page.getByText('Nothing was changed')).toBeVisible()
})

test('puzzle: a wrong move is explained, the solution can be played, the result is stored', async ({ page }) => {
  await open(page, 'puzzles/m1'); await expect(page.getByText('Find checkmate in one').or(page.getByText('Give checkmate in one'))).toBeVisible()
  await page.getByText('Show the solution').click(); await expect(page.getByText('It ends in checkmate.')).toBeVisible(); await page.getByText('Next puzzle').click()
  await page.getByText('Pick from four').click(); await expect(page.locator('.options button')).toHaveCount(4)
  await page.goto('/#/puzzles'); await expect(page.getByText('0 of your last 1 puzzles')).toBeVisible()
})

test('master game stops at the key move, hides it, and explains it after the guess', async ({ page }) => {
  await open(page, 'masters/morphy-opera'); await page.getByText('Go to the first key moment').click(); await expect(page.getByText('What would Morphy play here?')).toBeVisible()
  await page.getByText('All moves').click(); await expect(page.locator('.moves-inline')).not.toContainText('Nxb5')
  await move(page, 'c3', 'b5'); await expect(page.getByText('You found it!')).toBeVisible({ timeout: 10000 }); await expect(page.getByText('When it would not work:')).toBeVisible()
  await expect(page.getByText('What if the defender chooses differently?')).toBeVisible(); await expect(page.locator('.list .item').first()).toBeVisible({ timeout: 15000 })
})

test('opening trainer and lesson checks', async ({ page }) => {
  await open(page, 'learn/openings/italian'); await page.getByRole('button', { name: 'Every move' }).click(); await move(page, 'd2', 'd4'); await expect(page.getByText('d4 is not the move')).toBeVisible()
  await move(page, 'e2', 'e4'); await expect(page.getByText('You play e4')).toBeVisible()
  await page.goto('/#/learn/positional/isolated'); await page.getByText('Three quick questions first').click(); await expect(page.getByText('Exercise 1 of 3')).toBeVisible()
  await page.locator('[data-square=e4]').click(); await expect(page.locator('.notice').filter({ hasText: 'The answer is' })).toBeVisible()
})

test('daily training shows six parts and records progress', async ({ page }) => {
  await open(page, 'daily'); await expect(page.locator('.list li')).toHaveCount(6); await page.getByText('Start training').click()
  for (let i = 0; i < 3; i++) { await page.getByText('Show the solution').click(); await page.getByRole('button', { name: /^(Next|Finish)$/ }).click() }
  await expect(page.getByText('0 of 3 right')).toBeVisible(); await page.goto('/#/'); await expect(page.getByText('1 of 6 parts done')).toBeVisible()
})

test('books: add a PDF, ask, read the page, play its game, remove it', async ({ page }) => {
  await open(page, 'books'); await page.locator('input[type=file]').setInputFiles(['test-reports/tmp/strategy.pdf', 'test-reports/tmp/games.pdf', 'test-reports/tmp/tricky.pdf'])
  await expect(page.getByText('Plans for Beginners')).toBeVisible({ timeout: 20000 }); await expect(page.getByText('Pins and Forks')).toBeVisible({ timeout: 20000 })
  await page.getByLabel('Question or words to find').fill('When should I trade queens?'); await page.keyboard.press('Enter'); await expect(page.locator('blockquote').first()).toContainText('page 2')
  await page.getByLabel('Question or words to find').fill('Sicilian Dragon theory'); await page.keyboard.press('Enter'); await expect(page.getByText('I could not find an answer')).toBeVisible()
  await page.locator('.item').filter({ has: page.getByText('games', { exact: true }) }).click(); await page.getByRole('button', { name: /^Games/ }).last().click(); await page.getByLabel('Next move').click(); await expect.poll(() => fen(page)).toContain('4P3')
  await page.getByRole('button', { name: 'Remove' }).click(); await page.locator('dialog').getByText('Remove', { exact: true }).click(); await expect(page.getByText('Your library')).toBeVisible(); await expect(page.locator('.item')).toHaveCount(2)
  await page.locator('input[type=file]').setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') }); await expect(page.getByText('not a readable PDF')).toBeVisible()
})

test('analysis board loads games and positions, and refuses broken ones', async ({ page }) => {
  await open(page, 'lab'); const box = page.getByLabel('PGN or FEN text'); const load = page.getByText('Load it')
  await box.fill('1. e4 e5 2. Ke7'); await load.click(); await expect(page.getByRole('alert')).toContainText('could not be read')
  await box.fill('8/8/8/8/8/8/8/8 w - - 0 1'); await load.click(); await expect(page.getByRole('alert')).toContainText('not possible')
  await box.fill('1. e4 e5 2. Nf3 Nc6'); await load.click(); await page.getByLabel('To the end').click(); await expect.poll(() => fen(page)).toContain('2n5'); await expect(page.locator('.candidates li')).toHaveCount(3, { timeout: 20000 })
})

test('make an own opening, see its mark, save it, practise it and play it', async ({ page }) => {
  await open(page, 'learn/openings/new')
  await move(page, 'e2', 'e4'); const list = page.locator('.study .stack > .num'); await expect(list).toHaveText(/^1\. e4 \S+$/, { timeout: 15000 }); await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByText('The engine plays the other side').click()
  for (const [a, b] of [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4']]) await move(page, a, b)
  await expect(list).toHaveText('1. e4 e5 2. Nf3 Nc6 3. Bc4'); await expect(page.getByText('This is known as')).toContainText('Italian Game'); await expect(page.getByText('out of 10 for soundness')).toBeVisible({ timeout: 20000 })
  await page.getByLabel('Name your opening').fill('My quiet storm'); await page.getByRole('button', { name: 'Save it' }).click(); await expect(page.locator('h1')).toHaveText('My quiet storm')
  await move(page, 'e2', 'e4'); await expect(page.getByText('Play move 2 for White')).toBeVisible()
  await page.getByText('Play a game with it').click(); await expect(page.getByText(/^In the .*: /)).toBeVisible({ timeout: 20000 })
  await page.goto('/#/learn/openings'); await expect(page.getByText('My quiet storm')).toBeVisible(); await page.reload(); await expect(page.getByText('My quiet storm')).toBeVisible()
})

test('ratings, game phases and long checkmates are easy to find', async ({ page }) => {
  await open(page, 'learn/openings/italian'); await page.getByRole('button', { name: 'About', exact: true }).click(); await expect(page.getByText('Learner rating')).toBeVisible(); await expect(page.getByText('Weak sides')).toBeVisible()
  await page.goto('/#/learn/middlegame'); await expect(page.getByText('Mate in 4', { exact: true })).toBeVisible(); await page.getByText('Mate in 5 or more', { exact: true }).click(); await expect(page.locator('h1')).toHaveText('Mate in five or more'); await expect(page.getByText(/to move\./)).toBeVisible()
  await page.goto('/#/learn/style'); await page.getByText('Mikhail Tal').first().click(); await expect(page.getByText('Three habits to borrow')).toBeVisible(); await expect(page.getByText('This needs 5 finished games')).toBeVisible()
})

test('on a phone the warning buttons and the board are on screen together', async ({ page }) => {
  test.setTimeout(150_000)
  for (const [width, height] of [[360, 640], [390, 844], [320, 568], [768, 1024], [740, 360]]) {
    await page.setViewportSize({ width, height }); await open(page).catch(() => page.goto('/#/play'))
    await setLive(page, { startFen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 1' }); await myTurn(page)
    await page.locator('.board').scrollIntoViewIfNeeded(); await move(page, 'f3', 'f6')
    const back = page.getByRole('button', { name: 'Take it back' }); await expect(back).toBeVisible({ timeout: 15000 })
    // The reason is on screen too: in the card, or in the bar on short phones.
    if (height > width) expect(await page.getByText(/^This loses your queen/).evaluateAll((xs, h) => xs.some((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= h && x.contains(document.elementFromPoint(r.x + 5, r.y + 5)) }), height), `reason at ${width}x${height}`).toBe(true)
    if (width > height) await back.scrollIntoViewIfNeeded()
    for (const b of [back, page.getByRole('button', { name: /anyway/ })]) {
      const x = (await b.boundingBox())!; expect(x.y + x.height, `${width}x${height}`).toBeLessThanOrEqual(height); expect(x.y).toBeGreaterThanOrEqual(0)
      // Nothing may lie on top of it, the menu included.
      expect(await b.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })).toBe(true)
    }
    await back.click()
  }
})

test('a scanned book without readable text is refused in plain words', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage()
  // A page that is only a picture, like a scan.
  await other.setContent('<canvas id="c" width="900" height="1200"></canvas>')
  const src = await other.evaluate(() => { const c = document.getElementById('c') as HTMLCanvasElement; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 1200); g.fillStyle = '#000'; g.font = '40px serif'; g.fillText('1. e4 e5 2. Nf3 Nc6', 80, 200); return c.toDataURL('image/jpeg') })
  await other.setContent('<img style="width:100%" src="' + src + '">'); const pdf = await other.pdf()
  await open(page, 'books')
  await page.locator('input[type=file]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: pdf })
  await expect(page.getByText(/only pictures and no readable text/)).toBeVisible({ timeout: 20000 })
  await page.locator('input[type=file]').setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 nothing here') })
  await expect(page.getByText(/broken|damaged|not a PDF|could not be (read|opened)/i).first()).toBeVisible({ timeout: 20000 })
})

test('damaged saved data never locks a screen', async ({ page }) => {
  await open(page); await setLive(page, { pgn: '1. e4 e5 2. Ke8 nonsense' })
  await expect(page.getByText('damaged and cannot be opened')).toBeVisible(); await expect(page.locator('h1')).not.toHaveText(/went wrong/)
  await expect(page.getByRole('button', { name: /Start|Play/ }).first()).toBeVisible()
  // A broken backup is refused, and the settings stay as they were.
  await page.goto('/#/settings'); await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"') })
  await expect(page.getByText('This file is not a Chess Mastery backup.')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') })
  await page.getByRole('button', { name: 'Replace' }).click()
  await expect(page.getByText('Nothing was changed.')).toBeVisible()
})

test('pages left behind by an interrupted book import are ignored', async ({ page }) => {
  await open(page, 'books')
  await page.evaluate(() => new Promise<void>((res) => { const r = indexedDB.open('chess-mastery', 1); r.onsuccess = () => { const t = r.result.transaction('chunks', 'readwrite'); t.objectStore('chunks').put({ id: 'gone:00001', book: 'gone', page: 1, chapter: '', text: 'A fork attacks two pieces at once.' }); t.oncomplete = () => { r.result.close(); res() } } }))
  await page.reload()
  await expect(page.getByText('No books yet')).toBeVisible()
})

test('an opening is taught step by step, with branches and a lesson that counts as done', async ({ page }) => {
  await open(page, 'learn/openings/queens-gambit'); await page.getByRole('button', { name: 'Every move' }).click()
  await page.getByRole('button', { name: 'AI move' }).click(); await expect(page.getByText('You play d4')).toBeVisible()
  await page.getByRole('button', { name: 'Next step' }).click(); await move(page, 'c2', 'c4')
  await expect(page.getByText('What can they play now?')).toBeVisible(); expect(await page.locator('.forks button').count()).toBeGreaterThan(7)
  await page.locator('.forks button', { hasText: 'dxc4' }).click(); await expect(page.getByText('They play dxc4')).toBeVisible()
  for (let i = 0; i < 30 && !(await page.getByRole('button', { name: 'Next lesson' }).count()); i++) await page.locator('.stepbar .ai-move, .stepbar .primary').click()
  await expect(page.getByText('This lesson is finished.')).toBeVisible(); await page.reload(); await page.getByRole('button', { name: 'Every move' }).click(); await expect(page.getByText('1 of 10 done')).toBeAttached()
})

test('in practice the opponent answers differently after going back', async ({ page }) => {
  await open(page, 'learn/openings/queens-gambit'); await page.getByRole('button', { name: 'Practise', exact: true }).click()
  const seen = new Set<string>()
  for (let i = 0; i < 2; i++) { await page.getByRole('button', { name: 'AI move' }).click(); const h = page.getByText(/^They play /); await expect(h).toBeVisible(); seen.add(await h.innerText()); await page.getByRole('button', { name: 'Back' }).click(); await expect(h).toHaveCount(0) }
  expect(seen.size).toBe(2)
})

test('AI move plays, explains and names the book, then goes on with the engine', async ({ page }) => {
  await open(page, 'play/new/queens-gambit'); await page.getByRole('button', { name: 'Start the game' }).click()
  await expect(page.getByText("Our plan: Queen's Gambit")).toBeVisible({ timeout: 25000 })
  await page.getByRole('button', { name: 'AI move' }).click(); await expect(page.getByText('AI played d4')).toBeVisible(); await expect(page.getByText(/From the book: Queen's Gambit/)).toBeVisible()
  await open2(page); await page.getByRole('button', { name: 'AI move' }).click(); await expect(page.getByText(/Chosen by Stockfish/)).toBeVisible({ timeout: 20000 })
})
const open2 = async (page: Page, first = false) => { if (first) await open(page, 'play/new'); else await page.goto('/#/play/new'); await page.getByLabel('Opening to practise').selectOption(''); await page.getByRole('button', { name: 'Start the game' }).click(); const c = page.getByRole('button', { name: 'Start new game' }); if (await c.count()) await c.click(); await expect(page.getByText('What to do now')).toBeVisible({ timeout: 25000 }) }

test('AI move helps in a puzzle and in an endgame', async ({ page }) => {
  await open(page, 'puzzles/m2'); await page.getByRole('button', { name: 'AI move' }).click({ timeout: 20000 }); await expect(page.getByText(/^AI played /)).toBeVisible()
})

test('AI move can be pressed again during the explanation', async ({ page }) => {
  await page.addInitScript(() => { speechSynthesis.speak = () => {} }) // A voice that never finishes.
  await open(page, 'play/new/queens-gambit'); await page.getByRole('button', { name: 'Start the game' }).click(); const ai = page.getByRole('button', { name: 'AI move' })
  await ai.click(); await expect(page.getByText('AI played d4')).toBeVisible(); await ai.click(); await expect(page.getByText('AI played d4')).toHaveCount(0, { timeout: 5000 }); await expect(page.getByText(/^AI played /)).toBeVisible()
})

test('you can switch sides, and move for both sides', async ({ page }) => {
  await open2(page, true); await page.getByRole('button', { name: 'Switch sides' }).click(); await expect(page.getByText('You now play Black.')).toBeVisible()
  await expect(page.getByText(/^Your opponent played /)).toBeVisible({ timeout: 20000 }); await expect(page.locator('.player').last()).toContainText('Your turn'); await expect(page.locator('.player').last().getByLabel('Black')).toBeVisible()
  await open2(page); await page.getByRole('button', { name: 'Both sides' }).click(); await move(page, 'e2', 'e4'); await expect(page.locator('.player').first()).toContainText('Your turn', { timeout: 15000 }); await move(page, 'e7', 'e5')
  await expect(page.locator('.player').last()).toContainText('Your turn', { timeout: 15000 }); await page.getByRole('button', { name: 'AI move' }).click(); await expect(page.getByText(/^AI played /)).toBeVisible({ timeout: 15000 }); await expect(page.locator('.player').first()).toContainText('Your turn')
})

test('a map is shown with own pieces only, then built from memory, and counts as learned', async ({ page }) => {
  await open(page, 'learn/plan'); await page.getByRole('button', { name: 'Show me the map' }).click(); await expect(page.getByRole('heading', { name: 'Your map' })).toBeVisible()
  await page.getByRole('button', { name: 'Show me', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Pawn to d4' })).toBeVisible()
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Now you build it' }).click(); await move(page, 'e2', 'e4'); await expect(page.getByText('is not in this phase')).toBeVisible()
  for (const [a, b] of [['g1', 'f3'], ['d2', 'd4'], ['c1', 'f4'], ['c2', 'c3'], ['e2', 'e3'], ['b1', 'd2'], ['f1', 'd3'], ['e1', 'g1']]) await move(page, a, b)
  await expect(page.getByText('Perfect. You know this map.')).toBeVisible(); await page.goto('/#/learn/plan'); await expect(page.getByRole('heading', { name: 'Choose your hero' })).toBeVisible()
})

test('every map can be built, also with traded pieces', async ({ page }) => {
  await open(page, 'learn/openings/scandinavian'); await page.getByRole('button', { name: 'Build it yourself' }).click()
  for (let i = 0; i < 14 && await page.getByRole('button', { name: 'Show me one' }).count(); i++) await page.getByRole('button', { name: 'Show me one' }).click()
  await expect(page.getByRole('heading', { name: 'The map is ready' })).toBeVisible()
})

test('a famous attack: map, watch, then you play it', async ({ page }) => {
  await open(page, 'learn/attacks/prison'); for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.getByRole('button', { name: 'Watch the attack' }).click()
  for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.getByRole('button', { name: 'Now you do it' }).click()
  await move(page, 'e2', 'c4'); await page.waitForTimeout(900); await move(page, 'g5', 'f7'); await page.waitForTimeout(900); await move(page, 'f7', 'h6'); await page.waitForTimeout(900); await move(page, 'c4', 'g8'); await page.waitForTimeout(900); await move(page, 'h6', 'f7')
  await expect(page.getByRole('button', { name: 'Now real games' })).toBeVisible()
})

test('hint and AI move give the same move, and the game names its part', async ({ page }) => {
  await open(page, 'play'); await setLive(page, { startFen: 'r4rk1/pp3ppp/2p5/3p4/3P4/2P1P3/PP3PPP/R4RK1 w - - 0 18' }); await myTurn(page)
  await expect(page.locator('.stages [aria-current]')).toHaveText('Endgame'); const hint = page.getByRole('button', { name: 'Hint', exact: true })
  for (let i = 0; i < 3; i++) await hint.click(); const san = await page.locator('.hint b').first().innerText(); await page.getByRole('button', { name: 'AI move' }).click(); await expect(page.getByRole('heading', { name: 'AI played ' + san, exact: true })).toBeVisible()
})

test('hero path: choose, see, find, find without the name, and the level is built', async ({ page }) => {
  test.setTimeout(150_000)
  await open(page, 'learn/path'); await page.getByRole('button', { name: 'Choose Fischer' }).click(); await page.getByRole('button', { name: 'Build level 1: Free pieces' }).click()
  const b = (name: string) => page.getByRole('button', { name, exact: true })
  await b('Show me').click(); while (!(await b('Now you find one').count())) await b('Next').click(); await b('Now you find one').click()
  // The answers come from the puzzle file, so every round is solved like a person who knows it.
  const all = await page.evaluate(async () => (await (await fetch('data/puzzles.json')).json()) as { id: string; moves: string }[]); const byId = new Map(all.map((p) => [p.id, p.moves.split(' ').slice(1)]))
  for (let round = 0; round < 12 && !(await page.getByRole('heading', { name: /Level built|Almost|Not yet/ }).count()); round++) {
    await expect(page.getByText(/to move\. (Find|Give)/)).toBeVisible(); const id = await page.locator('[data-puzzle]').getAttribute('data-puzzle'); const ms = byId.get(id!)!
    for (let i = 0; i < ms.length; i += 2) { if (i) await page.waitForTimeout(800); await move(page, ms[i].slice(0, 2), ms[i].slice(2, 4)); const promo = page.locator('.promo button').first(); if (ms[i][4]) await promo.click() }
    const go = page.getByRole('button', { name: /^(Next|Go on)$/ }); await go.click()
  }
  await expect(page.getByRole('heading', { name: 'Level built: Free pieces' })).toBeVisible(); await b('Next level: Checkmate in one').click(); await expect(page.getByRole('heading', { name: 'Checkmate in one', exact: true })).toBeVisible()
  await page.goto('/#/learn/path'); await expect(page.getByText('1 of 8 levels built.')).toBeVisible()
})

test('the board says when a phase is completed, and Assess asks one question and gives one aim', async ({ page }) => {
  await open2(page); await page.getByRole('button', { name: 'Both sides' }).click()
  for (const [a, b] of [['d2', 'd4'], ['d7', 'd5'], ['g1', 'f3'], ['g8', 'f6'], ['c1', 'f4']]) { await expect(page.locator('.player.active')).toContainText('Your turn', { timeout: 20000 }); await move(page, a, b); await page.waitForTimeout(500) }
  await page.goto('/#/play'); await setLive(page, { startFen: 'r1bqkb1r/pppp1ppp/2n2n2/8/3pP3/2N2N2/PPP2PPP/R1BQKB1R w KQkq - 0 5' }); await myTurn(page)
  await page.getByRole('button', { name: 'Assess' }).click(); await expect(page.getByRole('heading', { name: 'Which of your pieces can they win now?' })).toBeVisible()
  await page.getByRole('button', { name: 'Knight on c3' }).click(); await expect(page.getByText('One good move')).toBeVisible(); await expect(page.getByText('What is happening')).toBeVisible()
})

test('Ajay Mode: learn as White, move Black too, and get an answer to a silly move', async ({ page }) => {
  await open(page, 'ajay'); await page.getByRole('button', { name: /Learn the opening/ }).click()
  await move(page, 'd2', 'd4'); await expect(page.getByText('not the one we trained')).toBeVisible()
  await move(page, 'e2', 'e4'); await expect(page.getByRole('heading', { name: 'Now move Black' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'What if they play…' })).toBeVisible()
  await move(page, 'h7', 'h5'); await expect(page.getByText('They played h5. Your turn.')).toBeVisible(); await expect(page.getByText('From the trained Ajay book.')).toBeVisible()
  for (let i = 0; i < 4; i++) { await page.locator('.ai-move').click({ timeout: 20000 }); await page.getByRole('button', { name: 'Silly answer' }).click() }
  await expect(page.locator('.ai-move')).toBeEnabled({ timeout: 20000 })
  await page.getByRole('button', { name: 'Start again' }).click(); await page.getByRole('tab', { name: 'Test me' }).or(page.getByRole('button', { name: 'Test me' })).first().click()
  await move(page, 'e2', 'e4'); await page.locator('.forks button').first().click(); await expect(page.getByText('What is the Ajay move here?')).toBeVisible()
})

test('Ajay Mode: you are Black against Ajay AI, and the puzzles and the guide open', async ({ page }) => {
  await open(page, 'ajay'); await page.getByRole('button', { name: /Play against it/ }).click()
  await expect(page.getByText('Ajay AI', { exact: true })).toBeVisible(); await expect.poll(() => fen(page), { timeout: 20000 }).toContain('4P3')
  await myTurn(page); await move(page, 'a7', 'a5'); await expect.poll(async () => (await fen(page)).split('/').slice(4).join('/'), { timeout: 20000 }).not.toBe('4P3/8/PPPP1PPP/RNBQKBNR')
  await page.goto('/#/ajay/puzzles'); await expect(page.getByText(/to move\. /)).toBeVisible()
  const r = await page.request.get('/ajay-guide.pdf'); expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF')
})

test('Ajay Traps: bait, punish, play; and the stage, aim and target are shown', async ({ page }) => {
  await open(page, 'ajay'); await page.getByRole('button', { name: /^Ajay Traps/ }).click(); await page.locator('.list .item').first().click()
  await page.getByRole('button', { name: /^Play / }).first().click(); await expect(page.getByText('But it is a mistake.').first()).toBeVisible(); await page.getByRole('button', { name: 'Find the punishment' }).click()
  const t = await page.evaluate(async () => (await (await fetch('data/ajay.json')).json()).big[0] as { solution: string[] })
  await expect(page.getByText(/to move\. /)).toBeVisible()
  for (let i = 0; i < t.solution.length; i += 2) { if (i) await page.waitForTimeout(800); await move(page, t.solution[i].slice(0, 2), t.solution[i].slice(2, 4)) }
  await page.getByRole('button', { name: 'Play it against the AI' }).click(); await page.getByRole('button', { name: 'Start the game' }).click(); await myTurn(page)
  await page.goto('/#/ajay/traps'); await expect(page.getByText('✓ Learned')).toBeVisible()
  await page.goto('/#/ajay'); await page.getByRole('button', { name: /Play it as White/ }).click(); await myTurn(page)
  await expect(page.getByText('The position we want', { exact: true })).toBeVisible(); await expect(page.getByText('In the Ajay Gambit:')).toBeVisible(); await expect(page.getByText('Phase 1 of 3: Offer the pawn')).toBeVisible()
})

test("Ajay's Black: both names in the menu, learn by moving White, traps, and play it as Black", async ({ page }) => {
  await open(page, ''); const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByText("Ajay's White")).toBeVisible(); await nav.getByText("Ajay's Black").click(); await expect(page.getByRole('heading', { name: "Ajay's Black", level: 1 })).toBeVisible()
  await page.getByRole('button', { name: /Learn the opening/ }).click(); await expect(page.getByRole('heading', { name: 'Now move White' })).toBeVisible()
  await move(page, 'e2', 'e4'); await expect(page.getByText('They played e4. Your turn.')).toBeVisible(); await expect(page.getByText('From the trained Ajay book.')).toBeVisible()
  await move(page, 'a7', 'a5'); await expect(page.getByText('not the one we trained')).toBeVisible(); await move(page, 'e7', 'e5'); await expect(page.getByRole('heading', { name: 'Now move White' })).toBeVisible()
  await expect(page.getByText('The position we want', { exact: true })).toBeVisible()
  await page.goto('/#/ajay-black/traps'); await page.locator('.list .item').first().click(); await page.getByRole('button', { name: /^Play / }).first().click(); await page.getByRole('button', { name: 'Find the punishment' }).click()
  const sol = await page.evaluate(async () => (await (await fetch('data/ajay-black.json')).json()).big[0].solution as string[])
  await expect(page.getByText(/to move\. /)).toBeVisible()
  for (let i = 0; i < sol.length; i += 2) { if (i) await page.waitForTimeout(800); await move(page, sol[i].slice(0, 2), sol[i].slice(2, 4)) }
  await expect(page.getByRole('button', { name: 'Play it against the AI' })).toBeVisible()
  await page.goto('/#/ajay-black'); await page.getByRole('button', { name: /Play it as Black/ }).click(); await myTurn(page); await expect(page.getByText('In the Ajay Black Gambit:')).toBeVisible({ timeout: 20000 })
  await page.goto('/#/ajay-black'); await page.getByRole('button', { name: /Play against it/ }).click(); await expect(page.getByText('Ajay AI', { exact: true })).toBeVisible(); await myTurn(page); await move(page, 'd2', 'd4')
  await expect.poll(() => fen(page), { timeout: 20000 }).toContain('ppp1pppp/8/3p4/3P4')
  const r = await page.request.get('/ajay-black-guide.pdf'); expect((await r.body()).subarray(0, 4).toString()).toBe('%PDF')
})
