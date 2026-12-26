import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { DEVELOPER } from './credits.ts'
import './index.css'
import { load } from './store/state.ts'

/** If a screen breaks, the player sees a way back instead of an empty page. */
class Safety extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    if (!this.state.broken) return this.props.children
    return <main className="page"><h1>Something went wrong on this screen</h1><p>Your saved games and progress are safe.</p><div className="row"><button className="primary" onClick={() => { location.hash = '#/'; location.reload() }}>Back to the start</button></div></main>
  }
}
document.head.append(Object.assign(document.createElement('meta'), { name: 'author', content: DEVELOPER }))
void load()
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js').catch(() => {})
createRoot(document.getElementById('root')!).render(<StrictMode><Safety><App /></Safety></StrictMode>)
