// Plugin registry for the "mini" party games. Each game module exports:
//   id, icon, zh, en, min, max, defaults,
//   create(ids, settings, ctx) -> state | {error}
//   handle(state, pid, msg, ctx) -> error string | null        (msg = payload the phone sent)
//   onTimer(state, name, ctx)                                    (ctx.timer(name, ms) schedules it)
//   pub(state) / priv(state, pid)                                (what the TV+phones / one phone may see)
//   TV, Phone, Rules (React components), optional Settings
import * as telephone from './telephone/index.jsx'
import * as fakeartist from './fakeartist/index.jsx'
import * as wavelength from './wavelength/index.jsx'
import * as trivia from './trivia/index.jsx'
import * as codenames from './codenames/index.jsx'

export const MINI = { telephone, fakeartist, wavelength, trivia, codenames }

export const CORE = [
  { id: 'poker', icon: '🃏', zh: '德州扑克', en: "Hold'em" },
  { id: 'undercover', icon: '🕵️', zh: '谁是卧底', en: 'Undercover' },
  { id: 'territory', icon: '🗺️', zh: '领地战', en: 'Territory' },
]
export const allGames = () => [...CORE, ...Object.values(MINI).map((g) => ({ id: g.id, icon: g.icon, zh: g.zh, en: g.en }))]
