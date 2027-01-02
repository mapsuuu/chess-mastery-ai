// Optional: asks the local server to reword verified facts. If anything looks wrong, the built-in answer is used.
import { factPack, wordingIsSafe, type Answer, type AskContext } from './ask.ts'

export async function aiProvider(): Promise<string | null> {
  try {
    const r = await fetch('api/status', { signal: AbortSignal.timeout(2500) })
    return r.ok && r.headers.get('content-type')?.includes('json') ? ((await r.json()) as { provider: string | null }).provider : null
  } catch { return null }
}

export async function reword(question: string, a: Answer, ctx: AskContext): Promise<{ text: string } | { problem: string }> {
  const { facts, allowed } = factPack(a, ctx)
  try {
    const r = await fetch('api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, facts }), signal: AbortSignal.timeout(50000) })
    const j = (await r.json()) as { text?: string; error?: string }
    if (!r.ok || !j.text) return { problem: j.error ?? 'The AI service gave no answer.' }
    return wordingIsSafe(j.text, allowed) ? { text: j.text } : { problem: 'The AI wording mentioned a move I could not verify, so I kept my own answer.' }
  } catch { return { problem: 'The AI service could not be reached.' } }
}
