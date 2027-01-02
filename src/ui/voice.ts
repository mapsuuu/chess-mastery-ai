// The coach's voice, and questions by voice. Both use what the browser already has.
import { useEffect, useState } from 'react'
import { getState } from '../store/state.ts'
import { moveWords } from './bits.tsx'

export const canSpeak = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'
/** "Nxf3+" is hard to listen to. This turns chess signs into words. */
export const sayable = (t: string) => t.replace(/\bO-O(?:-O)?[+#]?|\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8][+#]?|\b[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|\b[a-h][18]=[QRBN][+#]?/g, (m) => moveWords(m)).replace(/\b([a-h])([1-8])-(?=[a-z])/g, '$1$2 ')

let talk = 0; let busy: Promise<void> = Promise.resolve()
const listeners = new Set<(on: boolean) => void>()
const tellAll = (on: boolean) => { for (const f of listeners) f(on) }
export function hush() { talk++; if (canSpeak()) speechSynthesis.cancel(); tellAll(false) }

/** Reads a text aloud. `always` is for the "Read aloud" button, which works even when the voice is off. */
export function say(text: string, always = false): void {
  if (!text || !canSpeak() || !(always || getState().settings.voice)) return
  hush(); const mine = talk
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'))
  const voice = ['en-in', 'en-gb', 'en-us'].map((l) => voices.find((v) => v.lang.toLowerCase().replace('_', '-') === l)).find(Boolean) ?? voices[0]
  // Short pieces: some browsers stop in the middle of a long text.
  const parts = sayable(text).split(/(?<=[.!?])\s+/).filter(Boolean)
  tellAll(true)
  busy = new Promise((done) => {
    const end = () => { if (mine === talk) tellAll(false); done() }
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); if (voice) { u.voice = voice; u.lang = voice.lang } else u.lang = 'en-US'; u.rate = 0.96; if (i === parts.length - 1) { u.onend = end; u.onerror = end } speechSynthesis.speak(u) })
    listeners.add(function off(on) { if (!on) { listeners.delete(off); done() } })
  })
}
/** Lets the opponent wait until the coach has finished, but never for long. */
export const quiet = (max = 14000) => (canSpeak() && getState().settings.voice ? Promise.race([busy, new Promise<void>((r) => setTimeout(r, max))]) : Promise.resolve())
export function useSpeaking() { const [on, set] = useState(false); useEffect(() => { listeners.add(set); return () => { listeners.delete(set) } }, []); return on }

// ------------------------------------------------------------------ listening
interface Heard { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Ear { lang: string; interimResults: boolean; onresult: (e: Heard) => void; onerror: (e: { error: string }) => void; onend: () => void; start(): void; stop(): void }
const Listener = (globalThis as unknown as Record<string, (new () => Ear) | undefined>)
export const canListen = () => !!(Listener.SpeechRecognition ?? Listener.webkitSpeechRecognition)

const NUM: Record<string, string> = { one: '1', two: '2', three: '3', four: '4', for: '4', five: '5', six: '6', seven: '7', eight: '8' }
const LETTER: Record<string, string> = { knight: 'N', night: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K' }
/** "why is knight to f 3 good" becomes "why is Nf3 good". */
export function heardToText(t: string): string {
  return t.replace(/\b([a-h])\s?(one|two|three|four|five|six|seven|eight)\b/gi, (_, f: string, n: string) => f.toLowerCase() + NUM[n.toLowerCase()])
    .replace(/\b([a-h])\s([1-8])\b/gi, (_, f: string, n: string) => f.toLowerCase() + n).replace(/\b([A-H])([1-8])\b/g, (_, f: string, n: string) => f.toLowerCase() + n)
    .replace(/\b(knight|night|bishop|rook|queen|king)\s+(?:(takes)\s+(?:on\s+)?|to\s+)?([a-h][1-8])\b/gi, (_, p: string, x: string | undefined, s: string) => LETTER[p.toLowerCase()] + (x ? 'x' : '') + s)
}
export function listen(onText: (t: string) => void, onEnd: (problem?: string) => void): () => void {
  const Make = Listener.SpeechRecognition ?? Listener.webkitSpeechRecognition
  if (!Make) { onEnd('This browser cannot listen. Please type your question.'); return () => {} }
  hush()
  const ear = new Make(); let problem: string | undefined
  ear.lang = 'en-IN'; ear.interimResults = false
  ear.onresult = (e) => onText(heardToText(e.results[0][0].transcript))
  ear.onerror = (e) => { problem = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'The microphone is not allowed. Allow it in your browser, or type your question.' : e.error === 'network' ? 'Listening needs the internet in this browser. Please type your question.' : e.error === 'aborted' ? undefined : 'I did not hear a question. Please try again.' }
  ear.onend = () => onEnd(problem)
  try { ear.start() } catch { onEnd('The microphone could not start. Please type your question.') }
  return () => ear.stop()
}
