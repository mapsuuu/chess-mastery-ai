// Draws the guide as a PDF, straight from the trained data, so the pages can never disagree with the app.
// Run: node scripts/ajay/pdf.ts [folder for pictures]   (SIDE=b for Ajay's Black)
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { chromium } from '@playwright/test'
import { ajayMap, key, KITS, noteFor, repliesIn, type AjayData } from '../../src/ajay/ajay.ts'
import { tell } from '../../src/coach/course.ts'
import { stageOf } from '../../src/coach/teacher.ts'
import { DEVELOPER } from '../../src/credits.ts'
import { US } from './fish.ts'

const kit = KITS[US]; const THEY = kit.them
const d = JSON.parse(readFileSync(`public/${kit.file}`, 'utf8')) as AjayData
const svg = Object.fromEntries(['w', 'b'].flatMap((c) => [...'KQRBNP'].map((p) => [c + p, `data:image/svg+xml;base64,${readFileSync(`public/pieces/${c}${p}.svg`).toString('base64')}`])))
/** Your own side is always at the bottom. */
const flip = US === 'b'
const xy = (s: string) => { const x = s.charCodeAt(0) - 97; const y = 8 - Number(s[1]); return flip ? [7 - x, 7 - y] : [x, y] }
function board(fen: string, arrows: [string, string, string][] = []) {
  let o = ''
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) o += `<rect x="${f * 10}" y="${r * 10}" width="10" height="10" fill="${(r + f) % 2 ? '#b98a5e' : '#f1dfc2'}"/>`
  for (let i = 0; i < 8; i++) o += `<text x="${i * 10 + 9.6}" y="79.4" text-anchor="end" class="co">${(flip ? 'hgfedcba' : 'abcdefgh')[i]}</text><text x=".4" y="${i * 10 + 2.2}" class="co">${flip ? i + 1 : 8 - i}</text>`
  fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) if (/\d/.test(ch)) f += +ch; else { o += `<image x="${(flip ? 7 - f : f) * 10 + 0.4}" y="${(flip ? 7 - r : r) * 10 + 0.4}" width="9.2" height="9.2" href="${svg[(ch < 'a' ? 'w' : 'b') + ch.toUpperCase()]}"/>`; f++ } })
  for (const [a, b, col] of arrows) { const [x1, y1] = xy(a); const [x2, y2] = xy(b); const X = x2 * 10 + 5; const Y = y2 * 10 + 5; const g = Math.atan2(y2 - y1, x2 - x1); const p = (q: number, w: number) => `${X - Math.cos(g) * q - Math.sin(g) * w},${Y - Math.sin(g) * q + Math.cos(g) * w}`; o += `<line x1="${x1 * 10 + 5}" y1="${y1 * 10 + 5}" x2="${X - Math.cos(g) * 3.4}" y2="${Y - Math.sin(g) * 3.4}" stroke="${col}" stroke-width="1.5" opacity=".85"/><polygon points="${p(0, 0)} ${p(3.8, 2)} ${p(3.8, -2)}" fill="${col}" opacity=".9"/>` }
  return `<svg viewBox="0 0 80 80">${o}</svg>`
}
const GREEN = '#1f8a4c'; const RED = '#c23b2e'
const text = (fen: string, uci: string) => { const t = tell(fen, uci, US, noteFor(fen, uci)); return [t.text, ...t.facts.map((f) => f.text)].join(' ') }
interface S { n: number; san: string; uci: string; before: string; after: string; cp: number; reply: string; replyUci: string; why: string }
/** Our trained moves against the most likely answers, starting after the moves in `first`. */
function flow(first: string, count: number, usual: string[] = []): S[] {
  const c = new Chess(); let m = c.move(US === 'w' ? 'e4' : first.split(' ')[0]); for (const x of US === 'w' ? [first] : first.split(' ').slice(1)) m = c.move(x); const out: S[] = []
  while (out.length < count) {
    const before = c.fen(); const x = d.book[key(before)]; if (!x) break
    const w = c.move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4), promotion: x[0][4] })
    out.push({ n: new Chess(before).moveNumber(), san: w.san, uci: x[0], before, after: c.fen(), cp: x[1], reply: m.san, replyUci: m.from + m.to, why: text(before, x[0]) })
    const all = repliesIn(d.book, c.fen()); const r = all.find((z) => z.san === usual[out.length - 1]) ?? all[0]; if (!r) break
    m = c.move(r.san)
  }
  return out
}
const pages: string[] = []
const page = (title: string, body: string) => pages.push(`<section><header><span>${kit.gambit}</span><span>Page ${pages.length + 1}</span></header><h1>${title}</h1>${body}</section>`)
const cells = (s: S[]) => `<div class="grid">${s.map((x) => `<figure>${board(x.before, [[x.uci.slice(0, 2), x.uci.slice(2, 4), GREEN]])}<figcaption><b>${THEY} played ${x.reply}. You play <i>${x.n}${flip ? '...' : '.'} ${x.san}</i></b><span>${x.why}</span></figcaption></figure>`).join('')}</div>`

const end = US === 'w' ? '8/5k2/8/3P4/8/5K2/8/8 w - - 0 50' : '8/8/5k2/8/3p4/8/5K2/8 b - - 0 50'
const start = new Chess()
if (US === 'w') whitePages(); else blackPages()
function whitePages() {
const e4 = new Chess(); e4.move('e4')
page('The idea in one page', `<div class="two">${board(start.fen(), [['e2', 'e4', GREEN]])}<div><p class="big">You are White. Always start with <b>1. e4</b>.</p><p>${text(start.fen(), 'e2e4')}</p><p class="big">Then play <b>d4</b> against almost everything. If a pawn takes on d4, do not take back yet: play <b>Nf3</b>. You give a pawn for a moment and bring out your pieces fast.</p><h2>Do this every move</h2><ol><li>Look at what Black just moved. Is something of yours in danger?</li><li>Can you take a piece for free? Then take it.</li><li>If nothing is urgent, play the move from this guide.</li><li>Bring out knights and bishops, then castle.</li></ol><p>Black will not always follow these pages. Then use the app: <b>Ajay Mode, Learn the opening</b>. It answers any Black move.</p></div></div>`)
// The same pictures as in the app: the position we want in each part of the game.
const map = ajayMap(kit)
const played = new Chess(); for (const m of 'e4 e5 d4 exd4 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Nc3 d6'.split(' ')) played.move(m)
const want = (fen: string, moves: ReturnType<typeof moveList> = []) => stageOf(fen, 'w', map, moves).target!
function moveList() { return played.history({ verbose: true }) }
const stages = [['1. Opening', 'Aim: pieces out, king safe.', want(start.fen()), ['Pawns to e4 and d4.', 'Knights to f3 and c3, bishop to d3 or c4.', 'Castle. Then the opening is finished.']], ['2. Middlegame', `Aim: ${map.middle.aim.toLowerCase()}`, want(played.fen(), moveList()), map.middle.steps], ['3. Endgame', 'Aim: make a new queen.', want(end), ['Walk your king to the middle.', 'Trade pieces, but keep your pawns.', 'Your king walks next to the free pawn.']]] as const
page('Where are we, and what do we want?', `<p>A game has three parts. In each part we want one thing. Green arrows show where your pieces go. Red arrows would be Black's.</p>${stages.map(([n, a, t, s]) => `<div class="stage">${board(t.fen, t.arrows.map((x) => [x.from, x.to, GREEN]))}<div><h2>${n}</h2><p class="big">${a}</p><ol>${s.map((x) => `<li>${x}</li>`).join('')}</ol></div></div>`).join('')}<p>The boards show only the pieces that matter, so you can remember the picture.</p>`)
const first = flow('e5', 12, ['exd4', 'Nc6'])
page('The Ajay Gambit against e5', `<p>Green arrow: the move you play. Between the pictures, Black plays a common answer.</p>${cells(first.slice(0, 4))}`)
if (first.length > 4) page('The main flow, part two', cells(first.slice(4, 8)))
const WHAT: [string, string, string[]][] = [['c5', 'The Ajay Gambit against c5', ['cxd4', 'Nc6']], ['e6', 'Black plays e6 (French)', ['d5']], ['c6', 'Black plays c6 (Caro-Kann)', ['d5', 'cxd5']], ['d5', 'Black plays d5 (Scandinavian)', ['Qxd5', 'Nc6']]]
for (const [m, t, u] of WHAT) page(t, cells(flow(m, 4, u)))
const rest = new Chess(e4.fen()).moves({ verbose: true }).filter((m) => !['e5', 'c5', 'e6', 'c6', 'd5'].includes(m.san)).flatMap((m) => { const x = d.book[key(m.after)]; return x ? [{ m, x, san: new Chess(m.after).move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4) }).san }] : [] })
page('Every other first move by Black', `<p>Even the strange ones have an answer.</p><table><tr><th>Black plays</th><th>You play</th><th>Why</th></tr>${rest.map((r) => `<tr><td>1... ${r.m.san}</td><td><b>2. ${r.san}</b></td><td>${tell(r.m.after, r.x[0], 'w', noteFor(r.m.after, r.x[0])).text}</td></tr>`).join('')}</table>`)
}

function blackPages() {
  const at = (line: string) => { const c = new Chess(); for (const m of line.split(' ')) c.move(m); return c }
  const pic = (line: string, uci: string, cap: string) => { const fen = at(line).fen(); return `<figure>${board(fen, [[uci.slice(0, 2), uci.slice(2, 4), GREEN]])}<figcaption><b>${cap}</b><span>${text(fen, uci)}</span></figcaption></figure>` }
  page('The idea in one page', `<p class="big">You are Black. Put one pawn in the centre. Later, strike with the other one, even if it costs a pawn.</p><div class="grid snug small">${pic('e4', 'e7e5', 'White plays e4. You play e5.')}${pic('d4', 'd7d5', 'White plays d4. You play d5.')}${pic('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'd7d5', 'The strike against e4: d5')}${pic('d4 d5 c4 c6 Nc3', 'e7e5', 'The strike against d4: e5')}</div><p>First look for danger and free pieces. If there are none, play the move from this guide. When White leaves it, use the app: <b>Ajay's Black, Learn the opening</b>.</p>`)
  const show = (title: string, lead: string, line: string) => { const c = at(line); const map = ajayMap(kit, line.split(' ')[0]); const h = c.history({ verbose: true })
    const open = stageOf(at(line.split(' ')[0]).fen(), 'b', map, []).target!; const mid = stageOf(c.fen(), 'b', map, h).target!; const last = stageOf(end, 'b', map, []).target!
    page(title, `<p>${lead}</p>${([['1. Opening', 'Aim: pieces out, king safe.', open, map.phases.map((p) => `${p.name}: ${p.steps.filter((s) => !s.trade).map((s) => s.san).join(', ')}.`)], ['2. Middlegame', `Aim: ${map.middle.aim.toLowerCase()}`, mid, map.middle.steps], ['3. Endgame', 'Aim: make a new queen.', last, ['Walk your king to the middle.', 'Trade pieces, but keep your pawns.', 'Your king walks next to the free pawn.']]] as const).map(([n, a, t, s]) => `<div class="stage">${board(t.fen, t.arrows.map((x) => [x.from, x.to, GREEN]))}<div><h2>${n}</h2><p class="big">${a}</p><ol>${s.map((x) => `<li>${x}</li>`).join('')}</ol></div></div>`).join('')}`) }
  show('What do we want? White played e4', 'A game has three parts. In each part we want one thing. The boards show only the pieces that matter.', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d5')
  show('What do we want? White played d4', 'The same three parts, with the other strike.', 'd4 d5 c4 c6 Nc3 e5 dxe5 d4 Ne4 Nf6 Nxf6 Qxf6 Nf3 Bd6 g3 O-O')
  const LINES: [string, string, string[]][] = [['e4', 'Against e4: White plays Bc4', ['Nf3', 'Bc4', 'Ng5', 'exd5']], ['e4 e5 Nf3 Nc6 Bb5', 'Against e4: White plays Bb5', ['Ba4', 'O-O', 'Re1']], ['e4 e5 Nf3 Nc6 d4', 'Against e4: White plays d4 early', ['Nxd4']], ['d4', 'Against d4: White plays c4', ['c4', 'Nc3', 'dxe5']], ['d4 d5 Bf4', 'Against d4: the London, Bf4', ['e3', 'Nf3']], ['d4 d5 c4 c6 Nf3', 'Against d4: White plays Nf3', ['Nc3']], ['c4', 'Against c4', ['Nc3']], ['Nf3', 'Against Nf3', ['d4', 'g3']]]
  for (const [l, t, u] of LINES) { const s = flow(l, 4, u); if (s.length >= 2) page(t, cells(s)) ; else console.log('line too short in the book:', l) }
  const rest = new Chess().moves({ verbose: true }).filter((m) => !['e4', 'd4', 'c4', 'Nf3'].includes(m.san)).flatMap((m) => { const x = d.book[key(m.after)]; return x ? [{ m, x, san: new Chess(m.after).move({ from: x[0].slice(0, 2), to: x[0].slice(2, 4) }).san }] : [] })
  page('Every other first move by White', `<p>Even the strange ones have an answer.</p><table><tr><th>White plays</th><th>You play</th><th>Why</th></tr>${rest.map((r) => `<tr><td>1. ${r.m.san}</td><td><b>1... ${r.san}</b></td><td>${tell(r.m.after, r.x[0], 'b', noteFor(r.m.after, r.x[0])).text}</td></tr>`).join('')}</table>`)
}
const nums = (ms: string[]) => ms.map((m, i) => (i % 2 ? m : `${i / 2 + 1}. ${m}`)).join(' ')
for (let i = 0; i < Math.min(8, d.traps.length); i += 4) page(i ? 'More traps' : `Traps: when ${THEY} goes wrong`, `${i ? '' : '<p>Red: the mistake. Green: your answer.</p>'}<div class="grid${US === 'b' ? ' snug' : ''}">${d.traps.slice(i, i + 4).map((t) => { const c = new Chess(); for (const m of t.moves) c.move(m); const a = c.move(t.slip); const fen = c.fen(); const w = new Chess(fen).move(t.punish); return `<figure>${board(fen, [[a.from, a.to, RED], [w.from, w.to, GREEN]])}<figcaption><b>${nums([...t.moves, t.slip])}? You play <i>${t.punish}</i></b><span>${text(fen, w.from + w.to + (w.promotion ?? ''))} Your winning chance goes from ${t.before} to ${t.after} out of 100.</span></figcaption></figure>` }).join('')}</div>`)
// Strong traps: the bait on the left, the punishment on the right.
const NAMES = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame' }
const many = US === 'w' ? [2, 6, 2] : [8, 12, 6]
const chosen = (['opening', 'middlegame', 'endgame'] as const).flatMap((s, i) => d.big.filter((t) => t.stage === s).slice(0, many[i]))
for (let i = 0; i < chosen.length; i += 2) page(i ? 'Ajay Traps, more' : 'Ajay Traps: strong traps', `${i ? '' : `<p>Left: your move (green) and the mistake ${THEY} wants to make (red). Right: how you punish it.</p>`}${chosen.slice(i, i + 2).map((t) => {
  const a = new Chess(t.before); const bait = a.move({ from: t.bait.slice(0, 2), to: t.bait.slice(2, 4), promotion: t.bait[4] }); const s = new Chess(t.fen); const slip = s.move({ from: t.slip.slice(0, 2), to: t.slip.slice(2, 4), promotion: t.slip[4] }); const after = s.fen(); const line = t.solution.map((u) => s.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }))
  return `<h2>${NAMES[t.stage]}: ${t.name}</h2><div class="grid snug"><figure>${board(t.fen, [[bait.from, bait.to, GREEN], [slip.from, slip.to, RED]])}<figcaption><b>You played <i>${bait.san}</i>. ${THEY} wants ${slip.san}?</b><span>${t.fell} of ${t.tried} test opponents went wrong here. If ${THEY} sees it, your chance is ${t.fine >= 49 ? 'still ' : ''}${t.fine} of 100.</span></figcaption></figure><figure>${board(after, [[line[0].from, line[0].to, GREEN]])}<figcaption><b>You play <i>${line[0].san}</i></b><span>${text(after, t.solution[0])}${line.length > 1 ? ` Then: ${line.slice(1).map((m) => m.san).join(' ')}.` : ''} Your chance goes to ${t.won} of 100.</span></figcaption></figure></div>` }).join('')}`)
const homes = d.homes.filter((h) => h.from !== h.to)
page('The best places for your pieces', `<div class="two">${board(start.fen(), homes.map((h) => [h.from, h.to, GREEN]))}<div><p>This is where each piece stood most often after ten moves, once it had left its first square. It is a guide, not a rule: look at ${THEY}'s move first.</p><table><tr><th>Piece</th><th>From</th><th>To</th><th>Of 100 games</th></tr>${homes.map((h) => `<tr><td>${h.piece}</td><td>${h.from}</td><td><b>${h.to}</b></td><td>${h.share}</td></tr>`).join('')}</table></div></div>`)
page('How strong is it, honestly?', `<p>After training, Ajay AI played these full games as ${kit.us}.</p><table><tr><th>Opponent</th><th>Won</th><th>Drawn</th><th>Lost</th></tr>${d.results.map((r) => `<tr><td>${r.name}</td><td>${r.win}</td><td>${r.draw}</td><td>${r.loss}</td></tr>`).join('')}</table><p>The strengths are settings of the test opponents, not real people. No opening can win every game. What it gives you is a good position and a plan. In these games a computer also played the middlegame and the endgame, so your own results will be different.</p>`)
const html = `<meta charset="utf-8"><title>${kit.gambit}</title><style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font:11.5pt/1.45 Georgia,serif;color:#1d1a16}section{width:210mm;height:296mm;padding:14mm 16mm;page-break-after:always;overflow:hidden}section:last-child{page-break-after:auto}header{display:flex;justify-content:space-between;font-size:9.5pt;color:#6b6257;border-bottom:1px solid #cfc4b2;padding-bottom:2mm}h1{font-size:24pt;margin:7mm 0 4mm}h2{font-size:14pt}.co{font:2px Arial;fill:#5b4327}svg{width:100%;display:block;border:1px solid #6b4c2e}.grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm 9mm}figure{margin:0}figcaption{padding-top:2mm;font-size:10pt}figcaption b,figcaption span{display:block}i{font-style:normal;color:${GREEN}}.snug svg{width:74mm}.small svg{width:69mm}.stage{display:grid;grid-template-columns:62mm 1fr;gap:8mm;margin-bottom:5mm}.stage h2{margin:0}.stage .big{margin:1mm 0}section>h2{margin:4mm 0 2mm}.two{display:grid;gap:7mm}.two>svg{width:98mm}.big{font-size:15pt}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:1.7mm 4mm 1.7mm 0;border-bottom:1px solid #ddd3c3;vertical-align:top}footer{font-size:9pt}</style>${pages.join('').replace('</section>', `<p>Made by <b>${DEVELOPER}</b></p></section>`)}`
const br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 794, height: 1123 } }); await p.setContent(html)
const over = await p.$$eval('section', (s) => s.flatMap((x, i) => (x.scrollHeight > x.clientHeight + 1 ? [`page ${i + 1} is too long by ${x.scrollHeight - x.clientHeight}`] : [])))
await p.pdf({ path: `public/${kit.pdf}`, preferCSSPageSize: true, printBackground: true })
if (process.argv[2]) { const all = await p.$$('section'); for (let i = 0; i < all.length; i++) await all[i].screenshot({ path: `${process.argv[2]}/pdf-${i + 1}.png` }) }
await br.close(); console.log('pages', pages.length, over.length ? over : 'everything fits')
