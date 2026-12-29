// Plugin registry for the "mini" party games. Each game module exports:
//   id, icon, zh, en, min, max, defaults,
//   create(ids, settings, ctx) -> state | {error}
//   handle(state, pid, msg, ctx) -> error string | null        (msg = payload the phone sent)
//   onTimer(state, name, ctx)                                    (ctx.timer(name, ms) schedules it)
//   pub(state) / priv(state, pid)                                (what the TV+phones / one phone may see)
//   TV, Phone, Rules (React components), optional Settings
// Realtime games also give rt(state, pid, msg) (input applied without re-broadcast), and may give
//   resume(state, ctx), presence(state, pid, online), tvOnly (phones never show the big screen); onTimer returns 'frame'.
import * as telephone from './telephone/index.jsx'
import * as fakeartist from './fakeartist/index.jsx'
import * as wavelength from './wavelength/index.jsx'
import * as trivia from './trivia/index.jsx'
import * as codenames from './codenames/index.jsx'

import * as likely from './likely/index.jsx'

import * as quicktap from './quicktap/index.jsx'

import * as justone from './justone/index.jsx'

import * as auction from './auction/index.jsx'

import * as idiom from './idiom/index.jsx'

import * as werewolf from './werewolf/index.jsx'

import * as take5 from './take5/index.jsx'
import * as incan from './incan/index.jsx'

import * as quiplash from './quiplash/index.jsx'

import * as coup from './coup/index.jsx'

import * as avalon from './avalon/index.jsx'

import * as chaos from './chaos/index.jsx'

import * as bomb from './bomb/index.jsx'

import * as liars from './liars/index.jsx'
import * as cashguns from './cashguns/index.jsx'

import * as camel from './camel/index.jsx'
import * as wits from './wits/index.jsx'

import * as stock from './stock/index.jsx'
import * as thief from './thief/index.jsx'

import * as monopoly from './monopoly/index.jsx'

import * as mirror from './mirror/index.jsx'
import * as mahjong from './mahjong/index.jsx'
import * as doudizhu from './doudizhu/index.jsx'
import * as guessnum from './guessnum/index.jsx'
import * as stack from './stack/index.jsx'
import * as battleship from './battleship/index.jsx'
import * as ducks from './ducks/index.jsx'
import * as kitten from './kitten/index.jsx'
import * as ninja from './ninja/index.jsx'
import * as dixit from './dixit/index.jsx'
import * as cabo from './cabo/index.jsx'
import * as wonders from './wonders/index.jsx'
import * as everdell from './everdell/index.jsx'
import * as siege from './siege/index.jsx'
import * as istanbul from './istanbul/index.jsx'
import * as island from './island/index.jsx'
import * as land from './land/index.jsx'
import * as market from './market/index.jsx'
import * as architects from './architects/index.jsx'
import * as smallworld from './smallworld/index.jsx'
import * as dimsum from './dimsum/index.jsx'
import * as letter from './letter/index.jsx'
import * as gems from './gems/index.jsx'
import * as mine from './mine/index.jsx'
import * as sky from './sky/index.jsx'
import * as gate from './gate/index.jsx'
import * as tiles from './tiles/index.jsx'
import * as rummy from './rummy/index.jsx'
import * as ludo from './ludo/index.jsx'
import * as worksite from './worksite/index.jsx'
import * as watch from './watch/index.jsx'
import * as bazaar from './bazaar/index.jsx'
import * as lanterntown from './lanterntown/index.jsx'
import * as glasswindow from './glasswindow/index.jsx'
import * as beacon from './beacon/index.jsx'
import * as crew from './crew/index.jsx'
import * as court from './court/index.jsx'
import * as harem from './harem/index.jsx'
import * as bianjing from './bianjing/index.jsx'
import * as inn from './inn/index.jsx'

export const MINI = { monopoly, telephone, fakeartist, wavelength, trivia, codenames, likely, quicktap, justone, auction, idiom, werewolf, take5, incan, quiplash, coup, avalon, chaos, bomb, liars, cashguns, camel, wits, stock, thief, mirror, mahjong, doudizhu, guessnum, stack, battleship, ducks, kitten, ninja, dixit, cabo, wonders, everdell, istanbul, island, land, market, architects, smallworld, dimsum, letter, gems, mine, sky, gate, tiles, rummy, ludo, worksite, watch, bazaar, lanterntown, glasswindow, beacon, siege, crew, court, harem, bianjing, inn }

export const CORE = [
  { id: 'poker', icon: '🃏', zh: '德州扑克', en: "Hold'em" },
  { id: 'undercover', icon: '🕵️', zh: '谁是卧底', en: 'Undercover' },
  { id: 'territory', icon: '🗺️', zh: '领地战', en: 'Territory' },
]
export const allGames = () => [...CORE, ...Object.values(MINI).map((g) => ({ id: g.id, icon: g.icon, zh: g.zh, en: g.en }))]
