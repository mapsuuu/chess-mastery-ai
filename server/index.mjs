// Small local server: serves the app and, if you want, passes coach facts to a language model.
// Keys stay in .env.local on this computer. They are never sent to the browser.
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const envFile = join(ROOT, '.env.local')
if (existsSync(envFile)) for (const l of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l)
  if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2')
}
const env = process.env
const PORT = Number(env.PORT ?? 4310)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' }

const RULES = `You are a kind chess coach for a beginner. Rewrite the FACTS below as a short answer to the question.
Rules:
- Use only the facts given. Never add a move, a threat, an evaluation or a claim that is not in the facts.
- Write every chess move exactly as it appears in the facts.
- Simple English a nine-year-old can follow. At most 90 words. Plain sentences, no lists, no headings.
- If the facts do not answer the question, say so honestly.`
const prompt = (b) => `QUESTION: ${b.question}\n\nFACTS:\n${b.facts.map((f) => `- ${f}`).join('\n')}`

async function post(url, headers, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) })
  if (!r.ok) throw new Error(`The AI service answered with error ${r.status}.`)
  return r.json()
}

/** Every provider takes the same facts and returns plain text. */
const providers = {
  claude: { ready: () => !!env.ANTHROPIC_API_KEY, async run(b) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk')
    const r = await new Anthropic({ timeout: 45000 }).beta.messages.create({
      model: env.CLAUDE_MODEL || 'claude-opus-5-6', max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'low' }, system: RULES, messages: [{ role: 'user', content: prompt(b) }] })
    if (r.stop_reason === 'refusal') throw new Error('The AI service declined this question.')
    return r.content.filter((x) => x.type === 'text').map((x) => x.text).join('')
  } },
  openai: { ready: () => !!env.OPENAI_API_KEY && !!env.OPENAI_MODEL, async run(b) {
    const r = await post('https://api.openai.com/v1/chat/completions', { authorization: `Bearer ${env.OPENAI_API_KEY}` }, { model: env.OPENAI_MODEL, messages: [{ role: 'system', content: RULES }, { role: 'user', content: prompt(b) }] })
    return r.choices?.[0]?.message?.content ?? ''
  } },
  gemini: { ready: () => !!env.GEMINI_API_KEY && !!env.GEMINI_MODEL, async run(b) {
    const r = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`, { 'x-goog-api-key': env.GEMINI_API_KEY }, { systemInstruction: { parts: [{ text: RULES }] }, contents: [{ role: 'user', parts: [{ text: prompt(b) }] }] })
    return r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  } },
  ollama: { ready: () => !!env.OLLAMA_MODEL, async run(b) {
    const r = await post(`${env.OLLAMA_URL || 'http://127.0.0.1:11434'}/api/chat`, {}, { model: env.OLLAMA_MODEL, stream: false, messages: [{ role: 'system', content: RULES }, { role: 'user', content: prompt(b) }] })
    return r.message?.content ?? ''
  } },
}
const current = () => (providers[env.COACH_PROVIDER]?.ready() ? env.COACH_PROVIDER : Object.keys(providers).find((k) => providers[k].ready()) ?? null)

const readBody = async (req) => {
  let s = ''
  for await (const c of req) { s += c; if (s.length > 40000) throw new Error('Too much text.') }
  const b = JSON.parse(s)
  if (typeof b.question !== 'string' || !Array.isArray(b.facts) || !b.facts.every((f) => typeof f === 'string')) throw new Error('Wrong request.')
  return { question: b.question.slice(0, 500), facts: b.facts.slice(0, 30) }
}

export const server = createServer(async (req, res) => {
  const json = (code, v) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)) }
  // Only this computer's own pages may talk to the server.
  const host = (req.headers.host ?? '').replace(/:\d+$/, '')
  if (!['localhost', '127.0.0.1'].includes(host)) return json(403, { error: 'Local use only.' })
  const url = new URL(req.url, 'http://localhost')
  if (url.pathname === '/api/status') return json(200, { provider: current() })
  if (url.pathname === '/api/coach') {
    const o = req.headers.origin
    if (req.method !== 'POST' || (o && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o))) return json(403, { error: 'Not allowed.' })
    const p = current()
    if (!p) return json(503, { error: 'No AI service is set up.' })
    try { return json(200, { text: (await providers[p].run(await readBody(req))).trim(), provider: p }) }
    catch (e) { return json(502, { error: e instanceof Error ? e.message.slice(0, 200) : 'The AI service failed.' }) }
  }
  let path
  try { path = normalize(decodeURIComponent(url.pathname)) } catch { return json(400, { error: 'Wrong address.' }) }
  path = path.replace(/^[/\\]+/, '')
  if (!path) path = 'index.html'
  const file = join(DIST, path)
  if (!file.startsWith(DIST + sep)) return json(403, { error: 'Not allowed.' })
  try {
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': path.startsWith('assets') ? 'max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" })
    res.end(data)
  } catch { json(404, { error: 'Not found.' }) }
})

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Chess Mastery AI is probably already running. Open http://localhost:${PORT}` : e.message)
  process.exit(e.code === 'EADDRINUSE' ? 0 : 1)
})
server.listen(PORT, '127.0.0.1', () => console.log(`Chess Mastery AI is ready: http://localhost:${PORT}\nKeep this window open while you play. Close it to stop.`))
