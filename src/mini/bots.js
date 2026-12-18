// Computer players. Each bot gets the host-side game state and returns one message (or null) per tick.
import * as M from './monopoly/engine'
import { turnPid as camelTurn } from './camel/index.jsx'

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

export const BOTS = { werewolf, monopoly, auction, take5, camel, ...BOTS_A, ...BOTS_B, ...BOTS_C, ...BOTS_D, ...BOTS_E }
