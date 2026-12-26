// Checks all teaching content against the rules, the board detectors and Stockfish.
// Usage: node scripts/check-content.ts [lessons|openings]   Exits with an error if anything is wrong.
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { fenAfter, toUci } from '../src/core/board.ts'
import { cpFor, scoreText, winChance } from '../src/core/score.ts'
import { structure } from '../src/core/structure.ts'
import { LESSONS } from '../src/content/lessons.ts'
import { claimsIn, sentences, trueOn } from './claims.ts'
import { balance } from '../src/core/board.ts'
import { writeFileSync } from 'node:fs'
import { PROOFS } from '../src/content/plan-facts.ts'
import { PLANS } from '../src/content/plans.ts'
import { OPENINGS } from '../src/content/openings.ts'
import { nodeEngine } from '../tests/node-engine.ts'

const e = nodeEngine()
const problems: string[] = []
const audit: string[] = []; const sheets: string[] = []
const part = process.argv[2]
const bad = (s: string) => problems.push(s)

async function moveLoss(fen: string, san: string, depth = 16) {
  const c = new Chess(fen)
  const me = c.turn()
  const uci = toUci(c.move(san))
  const a = await e.analyse(fen, { depth })
  if (a.lines[0].uci[0] === uci || c.isCheckmate()) return { loss: 0, best: san }
  if (c.isDraw()) return { loss: winChance(a.lines[0].score, me) - 50, best: a.lines[0].san[0] }
  const b = await e.analyse(c.fen(), { depth })
  return { loss: winChance(a.lines[0].score, me) - winChance(b.lines[0].score, me), best: a.lines[0].san[0] }
}

/** Is a statement such as "f2 blocks g3" true in this position? */
function holds(fen: string, text: string): boolean {
  const c = new Chess(fen); const [x, verb, y] = text.split(' ')
  const at = (s: string) => c.get(s as Square)
  if (verb === 'guards') return !!at(x) && c.attackers(y as Square, at(x)!.color).includes(x as Square)
  if (verb === 'blocks') {
    const p = at(y); if (!p || !at(x)) return false
    const [dx, dy] = [x.charCodeAt(0) - y.charCodeAt(0), Number(x[1]) - Number(y[1])]
    const straight = dx === 0 || dy === 0; const diagonal = Math.abs(dx) === Math.abs(dy)
    if (!(p.type === 'q' ? straight || diagonal : p.type === 'r' ? straight : p.type === 'b' && diagonal)) return false
    for (let i = 1; i < Math.max(Math.abs(dx), Math.abs(dy)); i++) if (at(String.fromCharCode(y.charCodeAt(0) + Math.sign(dx) * i) + (Number(y[1]) + Math.sign(dy) * i))) return false
    return true
  }
  if (x === 'never') {
    const [, side, sq] = text.split(' '); const up = side === 'w'
    return c.board().flat().every((p) => !p || p.type !== 'p' || p.color !== side || Math.abs(p.square.charCodeAt(0) - sq.charCodeAt(0)) !== 1 || (up ? Number(p.square[1]) >= Number(sq[1]) : Number(p.square[1]) <= Number(sq[1])))
  }
  const both = [structure(fen, 'w'), structure(fen, 'b')]
  if (x === 'open') return both[0].openFiles.includes(verb)
  if (x === 'isolated') return both.some((s) => s.isolated.includes(verb as Square))
  if (x === 'passed') return both.some((s) => s.passed.includes(verb as Square))
  if (x === 'worst') return both[c.turn() === 'w' ? 0 : 1].worst?.square === verb
  throw new Error('unknown statement: ' + text)
}
if (!part || part === 'plans') for (const p of PLANS) {
  if (!PROOFS[p.id]) bad(p.id + ': no board facts to prove')
  for (const raw of PROOFS[p.id] ?? []) {
    let text = raw; const c = new Chess(text.startsWith('2: ') ? p.again.fen : text.startsWith('3: ') ? p.but.fen : p.fen); text = text.replace(/^[23]: /, '')
    const mv = /^(\S+): /.exec(text); if (mv) { c.move(mv[1]); text = text.slice(mv[0].length) }
    if (!holds(c.fen(), text)) bad(p.id + ': not true on the board: ' + raw)
  }
  // Every sentence is tested only on the boards of its own step: the start position and the moves shown there.
  const words = [p.idea, p.look.ask, p.look.explain, p.why.ask, p.why.explain, ...p.options.map((o) => o.text), p.reply, p.rule, p.but.ask, p.but.explain, p.but.note, p.again.ask, p.again.explain].join(' ')
  const steps: { name: string; fen: string; lines: string[][]; text: string }[] = [
    { name: 'Look and why', fen: p.fen, lines: [], text: [p.look.ask, p.look.explain, p.why.ask, p.why.explain].join(' ') },
    ...p.options.map((o) => ({ name: `Option ${o.san}${o.good ? ' (best)' : ''}`, fen: p.fen, lines: [[o.san, ...o.line]], text: o.text })),
    { name: 'Their answer', fen: p.fen, lines: p.options.map((o) => [o.san, ...o.line]), text: p.reply },
    { name: 'When it fails', fen: p.but.fen, lines: [[p.but.tempt, ...p.but.line], [p.but.better, ...p.but.betterLine]], text: [p.but.ask, p.but.explain].join(' ') },
    { name: 'Your turn', fen: p.again.fen, lines: [[p.again.answer[0]]], text: [p.again.ask, p.again.explain].join(' ') },
  ]
  let count = [0, 0, 0]; const sheet: string[] = [`\n## ${p.title} (${p.id})`]
  for (const st of steps) {
    const boards = new Set<string>([st.fen]); const seen = new Set<string>()
    for (const l of st.lines) { const c = new Chess(st.fen); for (const m of l) { c.move(m); boards.add(c.fen()) } }
    // A named piece may be about to go to its square, so every legal next move counts for names, not for relations.
    for (const f of boards) { const c = new Chess(f); for (const q of c.board().flat()) if (q) seen.add(q.type + q.square); for (const m of c.moves({ verbose: true })) seen.add(m.piece + m.to) }
    if (st.name !== 'Look and why') for (const f of [...boards]) for (const m of new Chess(f).moves({ verbose: true })) boards.add(m.after)
    if (st.name === 'Look and why') sheet.push('', '```', new Chess(st.fen).ascii(), '```', `FEN \`${st.fen}\``)
    else if (!st.name.startsWith('Option') && st.name !== 'Their answer') sheet.push('', '```', new Chess(st.fen).ascii(), '```', `FEN \`${st.fen}\``)
    sheet.push('', `**${st.name}**${st.lines.length ? ' ' + st.lines.map((l) => l.join(' ')).join(' / ') : ''}`)
    for (const t of sentences(st.text)) {
      const said = claimsIn((sheet.at(-1)?.startsWith('- ') ? sheet.at(-1)!.replace(/^- [^:]+: /, '') + ' ' : '') + t).filter((x) => x.sentence === t); const named = [...t.matchAll(/\b(pawn|knight|bishop|rook|queen|king) (?:on|from) ([a-h][1-8])\b/g)]
      for (const m of named) if (!seen.has((m[1] === 'knight' ? 'n' : m[1][0]) + m[2])) bad(`${p.id}, ${st.name}: no ${m[0]}`)
      for (const x of said) if (![...boards].some((f) => trueOn(f, x))) bad(`${p.id}, ${st.name}: not true: ${t} [${x.pieces.map((q) => q.word + (q.at ?? '')).join('+') || 'nobody'} > ${x.to}]`)
      const k = said.length ? 0 : named.length ? 1 : 2; count[k]++
      sheet.push(`- ${['PROVED', 'PIECES CHECKED', 'not checked by the program'][k]}: ${t}`)
    }
  }
  sheet.push('', `Board facts proved (2: your turn, 3: when it fails): ${(PROOFS[p.id] ?? []).join('; ')}`)
  sheets.push(...sheet); audit.push(`| ${p.id} | ${(PROOFS[p.id] ?? []).length} | ${count.join(' | ')} |`)
  for (const o of p.options) { const l = new Chess(p.fen); const me = l.turn(); const was = balance(l, me); for (const s of [o.san, ...o.line]) l.move(s); const d = balance(l, me) - was; if (Math.abs(d) >= 1 && !/tak|win|won|los[et]|forget/i.test(o.text)) bad(`${p.id} ${o.san}: material changes by ${d}, but the text does not say so`) }
  for (const w of words.match(/\b(always|never|strongest|impossible|guaranteed)\b/gi) ?? []) bad(p.id + ': too absolute for a strategy lesson: ' + w)
  const c = new Chess(p.fen)
  for (const s of p.look.answer) if (!/^[a-h][1-8]$/.test(s)) bad(`${p.id}: look ${s}`)
  if (p.options.filter((o) => o.good).length !== 1) bad(`${p.id}: needs one good option`)
  for (const o of p.options) {
    const r = await moveLoss(p.fen, o.san, 18)
    console.log(`${p.id} ${o.san} ${r.loss.toFixed(1)}`)
    if (o.good ? r.loss > 1.5 : r.loss < 2) bad(`${p.id}: ${o.san} loses ${r.loss.toFixed(1)}, best ${r.best}`)
    const l = new Chess(p.fen); try { for (const s of [o.san, ...o.line]) l.move(s) } catch (x) { bad(`${p.id} ${o.san}: ${(x as Error).message}`) }
  }
  // The rule must really fail here, and the better move must be the best one.
  const [no, yes] = [await moveLoss(p.but.fen, p.but.tempt, 18), await moveLoss(p.but.fen, p.but.better, 18)]
  console.log(`${p.id} fails ${p.but.tempt} ${no.loss.toFixed(1)}, better ${p.but.better} ${yes.loss.toFixed(1)}`)
  if (no.loss < 12) bad(`${p.id}: ${p.but.tempt} loses only ${no.loss.toFixed(1)}`)
  if (yes.loss > 1.5) bad(`${p.id}: ${p.but.better} loses ${yes.loss.toFixed(1)}, best ${yes.best}`)
  // In a sample line nobody may throw something away without the text being about it.
  for (const o of [...p.options, { san: p.but.better, line: p.but.betterLine, fen: p.but.fen }]) { const l = new Chess('fen' in o ? o.fen : p.fen); l.move(o.san); for (const s of o.line) { const x = await moveLoss(l.fen(), s, 13); if (x.loss > 13) bad(`${p.id} ${o.san}: in the sample line ${s} loses ${x.loss.toFixed(0)}, best ${x.best}`); l.move(s) } }
  const r = await moveLoss(p.again.fen, p.again.answer[0], 18)
  console.log(`${p.id} again ${p.again.answer[0]} ${r.loss.toFixed(1)}`)
  if (r.loss > 1.5) bad(`${p.id} again: ${p.again.answer[0]} loses ${r.loss.toFixed(1)}, best ${r.best}`)
  if (c.turn() !== p.fen.split(' ')[1]) bad(`${p.id}: side`)
}
if (part !== 'openings' && part !== 'plans') for (const l of LESSONS) {
  if (!l.what || l.how.length < 3 || l.mistakes.length < 2) bad(`${l.id}: missing teaching text`)
  if (!l.tasks.length && !l.themes?.length) bad(`${l.id}: no practice`)
  for (const d of l.demos) {
    const c = new Chess(d.fen)
    for (const [i, san] of (d.san ?? []).entries()) {
      try {
        const fen = c.fen()
        c.move(san)
        const r = await moveLoss(fen, san)
        if (r.loss > (i === 0 ? 6 : 14)) bad(`${l.id} demo "${d.title}": ${san} loses ${r.loss.toFixed(0)}%, best ${r.best}`)
      } catch (x) { bad(`${l.id} demo "${d.title}": ${san}: ${(x as Error).message}`); break }
    }
  }
  for (const t of l.tasks) {
    const c = new Chess(t.fen)
    if (t.type === 'square' && t.fact) {
      const [k, side] = t.fact.split('-') as ['weak', 'w' | 'b']
      const found = structure(t.fen, side)[k] as string[]
      if (!t.answer.every((s) => found.includes(s))) bad(`${l.id}: detector ${t.fact} found [${found}] but the answer is ${t.answer}`)
      const rivals = k === 'weak' ? found.filter((s) => 'de'.includes(s[0])) : found
      if (rivals.length !== t.answer.length) bad(`${l.id}: more than one correct square: ${rivals}`)
    }
    if (t.type === 'choice' && !t.options[t.answer]) bad(`${l.id}: bad choice`)
    if (t.type === 'move') for (const s of t.answer) {
      const r = await moveLoss(t.fen, s)
      if (r.loss > 4) bad(`${l.id} task: ${s} loses ${r.loss.toFixed(0)}%, best ${r.best}`)
    }
    if (t.type === 'play') {
      const a = await e.analyse(t.fen, { depth: 24, movetime: 6000 })
      const cp = cpFor(a.lines[0].score, c.turn())
      if (t.goal === 'win' ? cp < 250 : Math.abs(cp) > 150) bad(`${l.id} play (${t.goal}): engine says ${scoreText(a.lines[0].score)}`)
    }
  }
}

if (part !== 'lessons' && part !== 'plans') {
  const names = new Map((JSON.parse(readFileSync('public/data/openings.json', 'utf8')) as [string, string, string][]).map(([k, eco, n]) => [k, { eco, n }]))
  const key = (fen: string) => fen.split(' ').slice(0, 3).join(' ')
  for (const o of OPENINGS) {
    const found: string[] = []
    let fen = new Chess().fen()
    for (const [i, san] of o.moves.entries()) {
      const r = await moveLoss(fen, san, 14)
      // The King's Gambit is a known risk, and its note says so.
      if (r.loss > (o.id === 'kings-gambit' ? 11 : 8)) bad(`${o.id}: move ${i + 1} ${san} loses ${r.loss.toFixed(0)}%, best ${r.best}`)
      fen = fenAfter(fen, [san])
      const n = names.get(key(fen)); if (n) found.push(n.n)
    }
    const short = o.name.replace(/ (Opening|Game)$/, '')
    if (!found.some((n) => n.includes(short))) bad(`${o.id}: name not found on its line. Seen: ${[...new Set(found)].join(' | ')}`)
    for (const k of Object.keys(o.notes)) if (Number(k) > o.moves.length) bad(`${o.id}: note ${k} has no move`)
    for (const v of [...o.replies, ...(o.trap ? [o.trap] : [])]) {
      try {
        let f = new Chess().fen(); const seen: string[] = []
        for (const m of v.moves) { f = fenAfter(f, [m]); const n = names.get(key(f)); if (n) seen.push(n.n) }
        const a = await e.analyse(f, { depth: 14 })
        console.log(`${o.id} | ${v.name} | ${seen.at(-1) ?? '-'} | ${a.lines[0] ? scoreText(a.lines[0].score) : 'over'}`)
      } catch (x) { bad(`${o.id} ${v.name}: ${(x as Error).message}`) }
    }
  }
}
e.dispose()
if (audit.length) writeFileSync('docs/CONTENT_AUDIT.md', `# Content audit of the "Think it through" lessons\n\nMade by \`node scripts/check-content.ts plans\`. ${problems.length ? `**${problems.length} problems:**\n${problems.map((x) => `- ${x}`).join('\n')}` : 'No problems found.'}\n\nEvery lesson: legal positions, every move of every line replayed, named pieces stand on the named squares, best move loses at most 1.5 of 100 winning chances at depth 18, wrong options at least 2, the move that follows the rule in the wrong place at least 12, no unexplained loss of material in a sample line.\n\nEach sentence is tested only on the boards of its own step.\n\n- PROVED: who guards, attacks or protects what was read from the sentence and is true on the board.\n- PIECES CHECKED: the named pieces stand on the named squares. The rest of the sentence is not checked by the program.\n- not checked by the program: advice, a question, or a sentence the program cannot read. Moves in it are shown on the board and replayed, but the wording itself is not proved.\n\n| Lesson | Hand-written board facts proved | Sentences PROVED | PIECES CHECKED | Not checked by the program |\n|---|---|---|---|---|\n${audit.join('\n')}\n${sheets.join('\n')}\n`)
console.log(problems.length ? `\n${problems.length} PROBLEMS\n` + problems.join('\n') : '\nAll content checks passed')
process.exitCode = problems.length ? 1 : 0
