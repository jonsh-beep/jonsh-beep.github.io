// Computer players. Each bot gets the host-side game state and returns one message (or null) per tick.
import * as M from './monopoly/engine'
import { turnPid as camelTurn } from './camel/index.jsx'

import { botMove as doudizhu } from './doudizhu/engine'
import { botMove as guessnum } from './guessnum/engine'
import { botMove as stack } from './stack/engine'
import { botMove as battleship } from './battleship/engine'
import { botMove as ducks } from './ducks/engine'
import { botMove as kitten } from './kitten/engine'
import { botMove as ninja } from './ninja/engine'
import { botMove as cabo } from './cabo/engine'
import { botMove as wonders } from './wonders/engine'
import { botMove as everdell } from './everdell/engine'
import { botMove as siege } from './siege/engine'
import { botMove as istanbul } from './istanbul/engine'
import { botMove as island } from './island/engine'
import { botMove as land } from './land/engine'
import { botMove as market } from './market/engine'
import { botMove as worksite } from './worksite/engine'
import { botMove as watch } from './watch/engine'
import { botMove as bazaar } from './bazaar/engine'
import { botMove as lanterntown } from './lanterntown/engine'
import { botMove as glasswindow } from './glasswindow/engine'
import { botMove as beacon } from './beacon/engine'
import { botMove as crew } from './crew/engine'
import { botMove as court } from './court/engine'
import { botMove as harem } from './harem/engine'
import { botMove as bianjing } from './bianjing/engine'
import { botMove as inn } from './inn/engine'
import { botMove as architects } from './architects/engine'
import { botMove as smallworld } from './smallworld/engine'
import { botMove as dimsum } from './dimsum/engine'
import { botMove as letter } from './letter/engine'
import { botMove as gems } from './gems/engine'
import { botMove as mine } from './mine/engine'
import { botMove as sky } from './sky/engine'
import { botMove as gate } from './gate/engine'
import { botMove as tiles } from './tiles/engine'
import { botMove as rummy } from './rummy/engine'
import { botMove as ludo } from './ludo/engine'
import * as MJ from './mahjong/engine'
import { bestDiscard, availFrom, shantenAll } from './mahjong/hints'
import { countsOf } from './mahjong/tiles'
import { stdShanten } from './mahjong/shanten'
import { removeOne } from './mahjong/scoring'
import * as T from '../territory/engine'
import { zonePoints } from '../territory/map'

// Territory: split energy over 2-3 high-value / adjacent zones, sometimes trap an owned zone
export function territoryPlan(st, pid) {
  const p = st.players[pid], legal = T.legalZones(st, pid)
  let trap = null, energy = p.energy
  const own = legal.filter((z) => st.zones[z].owner === pid && !st.zones[z].trap)
  if (own.length && energy >= 6 && Math.random() < 0.3) { trap = own[Math.floor(Math.random() * own.length)]; energy -= T.TRAP_COST }
  const ranked = legal.map((z) => [z, zonePoints(z) + (st.zones[z].owner === pid ? 0 : 1) + Math.random() * 2]).sort((a, b) => b[1] - a[1]).map((x) => x[0])
  const picks = ranked.slice(0, Math.min(ranked.length, Math.random() < 0.5 ? 2 : 3))
  const bids = {}
  let left = energy
  picks.forEach((z, i) => { const n = i === picks.length - 1 ? left : Math.max(1, Math.floor(left / (picks.length - i) * (0.8 + Math.random() * 0.4))); if (n >= 1 && left >= 1) { bids[z] = Math.min(n, left); left -= bids[z] } })
  return { bids, trap }
}

const pick = (a) => a[Math.floor(Math.random() * a.length)]

const werewolf = (st, pid) => {
  if (!st.alive[pid]) return null
  const alive = st.order.filter((i) => st.alive[i])
  const r = st.roles[pid]
  if (st.phase === 'night') {
    if (r === 'wolf') return st.wolfVotes[pid] ? null : { a: 'night', target: pick(alive.filter((i) => st.roles[i] !== 'wolf')) }
    if (r === 'seer') return st.seerPick ? null : { a: 'night', target: pick(alive.filter((i) => i !== pid)) }
    if (r === 'guard') return st.guardPick ? null : { a: 'night', target: pick(alive.filter((i) => i !== st.lastGuard)) }
    return null
  }
  if (st.phase === 'vote' && !st.votes[pid]) {
    const pool = alive.filter((i) => i !== pid && !(r === 'wolf' && st.roles[i] === 'wolf'))
    return { a: 'vote', target: pool.length && Math.random() < 0.9 ? pick(pool) : 'skip' }
  }
  return null
}

const monopoly = (st, pid) => {
  const ph = st.phase
  if (ph === 'auction' && st.alive[pid] && st.auction.by !== pid && Math.random() < 0.35) {
    const t = M.TILES[st.auction.tile], amt = st.auction.bid + pick([10, 20, 50])
    return amt <= st.cash[pid] && amt <= t.price * 1.1 ? { a: 'bid', amt } : null
  }
  if (ph === 'debt' && st.debt && st.debt.pid === pid) {
    if (st.cash[pid] >= st.debt.amt) return { a: 'settle' }
    const ti = Object.keys(st.props).find((k) => st.props[k].o === pid && !st.props[k].mort)
    return ti != null ? { a: 'mortgage', tile: Number(ti) } : { a: 'giveup' }
  }
  if (M.cur(st) !== pid) return null
  const t = M.TILES[st.pos[pid]]
  if (ph === 'roll') return { a: 'roll' }
  if (ph === 'jail') return st.cash[pid] >= M.BAIL + 250 ? { a: 'bail' } : { a: 'rest' }
  if (ph === 'buy') return st.cash[pid] >= t.price + 120 ? { a: 'buy' } : { a: 'skip' }
  if (ph === 'upgrade') return st.cash[pid] >= M.upCost(t) + 250 ? { a: 'upgrade' } : { a: 'noup' }
  return null
}

const auction = (st, pid) => {
  if (st.phase !== 'bid' || st.bids[pid] !== undefined) return null
  const mid = (st.cur.lo + st.cur.hi) / 2
  return { a: 'bid', value: Math.min(st.cash[pid], Math.round((mid * (0.55 + Math.random() * 0.4)) / 10) * 10) }
}

const take5 = (st, pid) => (st.phase === 'pick' && st.picked[pid] == null && st.hands[pid]?.length ? { a: 'pick', card: pick(st.hands[pid]) } : null)

const camel = (st, pid) => (st.phase === 'play' && camelTurn(st) === pid ? { a: 'roll' } : null)

import { BOTS_A } from './botsets/batchA'
import { BOTS_B } from './botsets/batchB'
import { BOTS_C } from './botsets/batchC'
import { BOTS_D } from './botsets/batchD'
import { BOTS_E } from './botsets/batchE'

// Chaos Control: a bot reacts 1.8-3.5s after a callout it can serve (10% chance of an extra 1s hesitation)
const chaosHuman = (st, pid) => {
  const m = BOTS_D.chaos(st, pid)
  const bt = (st._botAt = st._botAt || {})
  if (!m) return null
  const key = pid + ':' + m.id + ':' + (m.v ?? '')
  const now = Date.now()
  if (bt[key] == null) { bt[key] = now + 1800 + Math.random() * 1700 + (Math.random() < 0.1 ? 1000 : 0); return null }
  if (now < bt[key]) return null
  delete bt[key]
  return m
}
const { telephone: _t, fakeartist: _f, ...A_OK } = BOTS_A // drawing games stay human-only
const { justone: _j, ...B_OK } = BOTS_B                  // Just One needs real word sense
const mahjong = (st, pid) => {
  if (!st.order.includes(pid)) return null
  const m = MJ.priv(st, pid)
  const need = 4 - m.melds.length
  if (m.mine) {
    if (m.hu?.ok) return { a: 'hu' }
    const k = m.kongs.find((x) => x >= 27)
    if (k !== undefined) return { a: 'kong', t: k }
    const avail = availFrom(m.hand, m.melds, MJ.pub(st).players)
    return { a: 'discard', t: bestDiscard({ hand: m.hand, melds: m.melds, avail, style: st.style, seatWind: m.seatWind, roundWind: st.roundWind, flowers: m.flowers, minFaan: st.minFaan }).t }
  }
  if (!m.claim) return null
  if (m.claim.hu) return { a: 'claim', do: 'hu' }
  const x = m.claim.t, now = shantenAll(m.hand, m.melds.length, st.style)
  if (m.claim.pung) {
    const after = removeOne(removeOne(m.hand, x), x)
    const valuable = x >= 31 || x === 27 + m.seatWind || x === 27 + st.roundWind
    if (valuable || (st.style === 'hk' && stdShanten(countsOf(after), need - 1) < now)) return { a: 'claim', do: 'pung' }
  }
  if (m.claim.chow && st.style === 'hk' && st.minFaan <= 1) for (const c of m.claim.chow) {
    const after = [c, c + 1, c + 2].filter((y) => y !== x).reduce(removeOne, m.hand)
    if (stdShanten(countsOf(after), need - 1) < now) return { a: 'claim', do: 'chow', x: c }
  }
  return { a: 'claim', do: 'pass' }
}

export const BOTS = {
  worksite, court, harem, bianjing, inn,
  island, land, market, architects, smallworld, dimsum, letter, gems, mine, sky, gate, tiles, rummy, ludo, watch, bazaar, lanterntown, glasswindow, beacon, crew,
  ninja, cabo, wonders, everdell, istanbul, siege, // dixit needs real imagination: humans only
  guessnum,
  stack,
  kitten,
  battleship,
  ducks,
  doudizhu,
  mahjong, werewolf, monopoly, auction, take5, camel, ...A_OK, ...B_OK, ...BOTS_C, ...BOTS_D, chaos: chaosHuman, ...BOTS_E }
