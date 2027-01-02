// Short wooden clicks, made in code so no sound files are needed.
import { getState } from '../store/state.ts'
let ctx: AudioContext | null = null
export function sound(kind: 'move' | 'take' | 'warn' | 'good') {
  if (!getState().settings.sound) return
  try {
    ctx ??= new AudioContext()
    const t = ctx.currentTime
    const tones: Record<typeof kind, [number, number][]> = { move: [[190, 0]], take: [[150, 0], [230, 0.04]], warn: [[330, 0], [260, 0.13]], good: [[440, 0], [660, 0.1]] }
    for (const [hz, at] of tones[kind]) {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = kind === 'move' || kind === 'take' ? 'triangle' : 'sine'
      o.frequency.setValueAtTime(hz, t + at)
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.16, t + at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.14)
      o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + 0.16)
    }
  } catch { /* Sound is a bonus. */ }
}
