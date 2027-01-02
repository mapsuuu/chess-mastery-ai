import { BookOpen, ChartNoAxesColumn, CalendarCheck, Crown, Ellipsis, GraduationCap, History, House, Puzzle, Settings as Gear, Swords, Moon, Sun } from 'lucide-react'
import { useEffect } from 'react'
import { DEVELOPER } from './credits.ts'
import { Ajay } from './pages/Ajay.tsx'
import { Books } from './pages/Books.tsx'
import { Daily, Focus } from './pages/Daily.tsx'
import { Home } from './pages/Home.tsx'
import { Lab } from './pages/Lab.tsx'
import { Learn } from './pages/Learn.tsx'
import { Masters } from './pages/Masters.tsx'
import { Play } from './pages/Play.tsx'
import { Progress } from './pages/Progress.tsx'
import { Puzzles } from './pages/Puzzles.tsx'
import { Review } from './pages/Review.tsx'
import { Settings } from './pages/Settings.tsx'
import { dismissFailure, useStore } from './store/state.ts'
import { HABITS, type Habit } from './training/profile.ts'
import { Busy, go, Page, useRoute } from './ui/bits.tsx'

const NAV = [['', 'Home', House], ['play', 'Play', Swords], ['ajay', "Ajay's White", Sun], ['ajay-black', "Ajay's Black", Moon], ['daily', 'Training', CalendarCheck], ['learn', 'Academy', GraduationCap], ['puzzles', 'Puzzles', Puzzle], ['masters', 'Masters', Crown], ['review', 'Games', History], ['books', 'Books', BookOpen], ['progress', 'Progress', ChartNoAxesColumn]] as const

/** On a phone these move behind "More", so every button stays in reach of a thumb. */
const MORE = [...NAV.slice(6), ['settings', 'Settings', Gear] as const]

function More() {
  return <Page title="More"><ul className="list">{MORE.map(([to, name, Icon]) => <li key={to}><a className="item more-link" href={`#/${to}`}><Icon size={20} aria-hidden /><b>{name}</b></a></li>)}</ul><p className="credit">Developed by <b>{DEVELOPER}</b></p></Page>
}

function Screen({ route: [name = '', ...rest] }: { route: string[] }) {
  switch (name) {
    case '': return <Home />
    case 'play': return <Play route={rest} />
    case 'ajay': return <Ajay key={`w${rest[0] ?? ''}`} side="w" route={rest} />
    case 'ajay-black': return <Ajay key={`b${rest[0] ?? ''}`} side="b" route={rest} />
    case 'daily': return <Daily />
    case 'learn': return <Learn route={rest} />
    case 'puzzles': return <Puzzles key={rest[0]} route={rest} />
    case 'masters': return <Masters route={rest} />
    case 'review': return <Review route={rest} />
    case 'books': return <Books route={rest} />
    case 'progress': return <Progress />
    case 'settings': return <Settings />
    case 'lab': return <Lab />
    case 'more': return <More />
    case 'focus': if (rest[0] in HABITS) return <Focus habit={rest[0] as Habit} />
  }
  return <Page title="This page does not exist"><p>The address may be old or mistyped.</p><div><button className="primary" onClick={() => go('')}>Go to the start</button></div></Page>
}

export function App() {
  const route = useRoute()
  const ready = useStore((s) => s.ready)
  const failed = useStore((s) => s.failed)
  const { theme, board } = useStore((s) => s.settings)
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.dataset.board = board }, [theme, board])
  const here = route[0] === 'focus' ? 'progress' : route[0] === 'lab' ? 'review' : route[0] ?? ''
  const link = ([to, name, Icon]: readonly [string, string, typeof House]) => <a key={to} className={MORE.some((m) => m[0] === to) ? 'later' : undefined} href={`#/${to}`} aria-current={here === to ? 'page' : undefined}><Icon size={20} aria-hidden />{name}</a>
  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to the content</a>
      <nav className="nav" aria-label="Main"><a className="brand" href="#/"><img src="favicon.svg" alt="" /><span>Chess<br />Mastery AI</span></a>{NAV.map(link)}<a className="only-phone" href="#/more" aria-current={here === 'more' || MORE.some((m) => m[0] === here) ? 'page' : undefined}><Ellipsis size={20} aria-hidden />More</a><div className="spacer" />{link(['settings', 'Settings', Gear])}<p className="credit">Developed by <b>{DEVELOPER}</b></p></nav>
      {ready ? <Screen route={route} /> : <main className="page"><Busy>Setting up the board</Busy></main>}
      {failed && <div className="toast" role="alert"><p>{failed}</p><button onClick={dismissFailure}>Close</button></div>}
    </div>
  )
}
