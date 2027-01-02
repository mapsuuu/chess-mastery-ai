import { spawn, type ChildProcess } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { get } from 'node:http'
import { afterAll, beforeAll, expect, it } from 'vitest'

let p: ChildProcess; const base = 'http://127.0.0.1:4319'
beforeAll(async () => { p = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: '4319', COACH_PROVIDER: '', ANTHROPIC_API_KEY: 'test-secret-123', OPENAI_API_KEY: '', GEMINI_API_KEY: '', OLLAMA_MODEL: '' } }); await new Promise<void>((r) => p.stdout!.once('data', () => r())) })
afterAll(() => { p.kill() })

it('the finished app holds no keys and no addresses of AI services', () => {
  const text = readdirSync('dist/assets').filter((f) => /\.(js|css)$/.test(f)).map((f) => readFileSync(join('dist/assets', f), 'utf8')).join('')
  expect(text).not.toMatch(/sk-ant-|sk-proj-|AIza[0-9A-Za-z]{20}|api\.openai\.com|api\.anthropic\.com|generativelanguage/)
})
it('tells the browser which service is ready, but never the key', async () => { const t = await (await fetch(`${base}/api/status`)).text(); expect(JSON.parse(t)).toEqual({ provider: 'claude' }); expect(t).not.toContain('secret') })
it('serves the app, and nothing outside its folder', async () => {
  expect((await fetch(base)).headers.get('content-security-policy')).toContain("default-src 'self'")
  for (const u of ['/..%2f.env.local', '/%2e%2e/package.json', '/..%5cpackage.json', '/assets/../../package.json']) expect((await fetch(base + u)).status, u).toBeGreaterThanOrEqual(400)
  expect((await fetch(base + '/%')).status).toBe(400)
})
it('refuses other websites and other host names', async () => {
  expect((await fetch(`${base}/api/coach`, { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' })).status).toBe(403)
  expect(await new Promise((r) => get({ host: '127.0.0.1', port: 4319, path: '/api/status', agent: false, headers: { host: 'evil.example' } }, (x) => { x.resume(); r(x.statusCode) }).on('error', () => {}))).toBe(403)
})
