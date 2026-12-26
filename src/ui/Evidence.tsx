// Shows what stands behind a judgement: the position, how deep the engine looked, both scores and both lines. Anyone can check it again.
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { Assessment } from '../coach/assess.ts'
import { scoreText, winChance } from '../core/score.ts'

const numbered = (fen: string, san: string[]) => {
  let [, side, , , , n] = fen.split(' '); let k = Number(n)
  return san.map((m, i) => { const t = side === 'w' ? `${k}. ${m}` : `${i ? '' : `${k}... `}${m}`; if (side === 'b') k++; side = side === 'w' ? 'b' : 'w'; return t }).join(' ')
}

export function evidenceText(a: Assessment): string {
  return [`Position (FEN): ${a.fen}`, `Move played: ${a.san}`, `Engine: Stockfish 19 lite, depth ${a.depth ?? 'unknown'}`,
    a.best ? `Best line: ${numbered(a.fen, a.best.san.slice(0, 8))} (${scoreText(a.bestScore)})` : '',
    `After ${a.san}: ${numbered(a.fen, [a.san, ...(a.expected ?? [])].slice(0, 9))} (${scoreText(a.score)})`,
    `Winning chances for ${a.me === 'w' ? 'White' : 'Black'}: ${Math.round(winChance(a.bestScore, a.me))} with the best move, ${Math.round(winChance(a.score, a.me))} after ${a.san}`].filter(Boolean).join('\n')
}

export function Evidence({ a }: { a: Assessment }) {
  const [copied, setCopied] = useState(false)
  if (!a.depth) return null
  const copy = () => void navigator.clipboard?.writeText(evidenceText(a)).then(() => setCopied(true)).catch(() => setCopied(false))
  return (
    <details className="more evidence"><summary>How does the coach know?</summary>
      <dl>
        <dt>Best move</dt><dd>{a.best ? <><b>{scoreText(a.bestScore)}</b> {numbered(a.fen, a.best.san.slice(0, 8))}</> : 'none'}</dd>
        <dt>Your move</dt><dd><b>{scoreText(a.score)}</b> {numbered(a.fen, [a.san, ...(a.expected ?? [])].slice(0, 9))}</dd>
        <dt>Winning chances</dt><dd>about {Math.round(winChance(a.bestScore, a.me))} of 100 with the best move, about {Math.round(winChance(a.score, a.me))} after yours</dd>
        <dt>Search</dt><dd>Stockfish, {a.depth} half-moves deep</dd>
        <dt>Position</dt><dd className="fen">{a.fen}</dd>
      </dl>
      <p className="muted small">The number is from White's side: +1.0 is worth about one pawn for White, -1.0 for Black. M3 means checkmate in 3. Winning chances are an estimate made from that number, not a promise.</p>
      <button onClick={copy}>{copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />} {copied ? 'Copied' : 'Copy to check it elsewhere'}</button>
    </details>
  )
}
