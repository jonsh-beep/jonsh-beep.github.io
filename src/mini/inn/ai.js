// The computer players. Each follows one of four ways of running an inn (the balance routes), and only
// ever sends a message the engine will accept: every choice is checked with the engine's own rules first.
import { AREAS, CARD_KEYS, DRAGON, HAND_MAX, ORDER, PRICE_MAX, RUMOR_COST, SPECIALS, STAFF } from './data'
import {
  buildError, buyFromError, capOf, capsOf, cardError, creditError, estimate, goodsError, has, hireError, innError, listError, marketPrice,
  marketShut, posts, priceToRaise, roomFor, rumorError, tierOf, types, unkept, upkeepOf, wagesOf, wanted,
} from './engine'

const steps = (s) => s.split(' ').map((x) => [x.replace(/\d/, ''), +x.match(/\d/)[0]])
export const STYLES = [
  { id: 'steady', plan: steps('kitchen1 tea1 rooms2 kitchen2 tea2 rooms3 kitchen3 wine1 tea3 counter1'), hoard: 4, sell: false, risk: 0, aggro: false, cook: true, waiter: false, boss: false, orderBias: 1 },
  { id: 'gamble', plan: steps('casino1 rooms2 wine1 wine2 stable1 tea1 tea2 wine3 rooms3'), hoard: 6, sell: true, risk: 0.45, aggro: false, cook: false, waiter: false, boss: false, orderBias: 1.5 },
  { id: 'expand', plan: steps('kitchen1 rooms2 wine1 counter1 tea1 kitchen2 wine2 tea2 rooms3 kitchen3'), hoard: 6, sell: true, risk: 0.5, aggro: false, cook: true, waiter: true, boss: true, orderBias: 1.5 },
  { id: 'compete', plan: steps('stable1 rooms2 wine1 wine2 counter1 kitchen1 wine3 kitchen2'), hoard: 8, sell: true, risk: 0.5, aggro: true, cook: false, waiter: true, boss: false, orderBias: 0.7 },
]
export const styleOf = (st, pid) => {
  const s = STYLES[st.ids.indexOf(pid) % STYLES.length]
  // once the plan is done, carry the same areas on to their top level (5 in Dragon Gate)
  const areas = [...new Set([...s.plan.map((x) => x[0]), 'rooms'])]
  return { ...s, plan: [...s.plan, ...[2, 3, 4, 5].flatMap((l) => areas.map((a) => [a, l]))] }
}

const rivals = (st, pid) => st.ids.filter((id) => id !== pid && st.p[id].inn)
const leader = (st, list) => list.slice().sort((a, b) => estimate(st, b) - estimate(st, a))[0]

function discard(st, pid) {
  const p = st.p[pid]
  const poor = (c) => (c === 'ward' && !p.lv.casino ? 0 : c === 'poison' ? 1 : c === 'lure' ? 2 : 3)
  return { a: 'discard', card: p.hand.slice().sort((a, b) => poor(a) - poor(b) || CARD_KEYS.indexOf(a) - CARD_KEYS.indexOf(b))[0] }
}

function buy(st, pid, limit) {
  const p = st.p[pid], short = wanted(st, pid) - p.goods
  if (short <= 0) return null
  for (const from of rivals(st, pid).filter((id) => st.p[id].listing).sort((a, b) => st.p[a].listing.price - st.p[b].listing.price)) {
    const { qty, price } = st.p[from].listing
    if (price > limit) continue
    const n = Math.min(short, qty, roomFor(p), Math.floor(p.cash / price))
    if (n > 0 && !buyFromError(st, pid, from, n)) return { a: 'buyFrom', from, n }
  }
  return null
}

function prep(st, pid) {
  const p = st.p[pid], s = styleOf(st, pid)
  if (p.ready) return null
  if (!p.inn) return innError(st, pid) ? { a: 'ready' } : { a: 'inn' }
  const gaps = unkept(p)
  if (gaps.length && p.cash >= wagesOf(p) + upkeepOf(p)) {
    const job = s.cook && gaps.includes('kitchen') && !has(p, 'cook') ? 'cook' : s.waiter && !has(p, 'waiter') && gaps.some((k) => STAFF.waiter.at.includes(k)) ? 'waiter' : 'hand'
    if (!hireError(st, pid, job)) return { a: 'hire', job }
    if (job !== 'hand' && !hireError(st, pid, 'hand')) return { a: 'hire', job: 'hand' }
  }
  const price = marketPrice(st)
  // enough back for tonight's goods and the bills, so as not to slide into debt
  const keep = (marketShut(st) ? 0 : Math.min(wanted(st, pid), 12) * price) + wagesOf(p) + upkeepOf(p)
  const saving = st.version === 'longmen' && p.cash >= DRAGON.goal * 0.8
  if (!saving) {
    for (const [k, l] of s.plan) {
      if ((p.lv[k] || 0) >= l || l > capsOf(st, k).length) continue
      if (!p.lv[k] && k !== 'rooms' && types(p) >= 4) continue
      // one level at a time, in the order of the plan; save up rather than skip ahead
      if (!buildError(st, pid, k) && p.cash - priceToRaise(st, pid, k) >= keep) return { a: 'build', area: k }
      break
    }
    if (s.boss && p.lv.rooms && !has(p, 'boss') && !hireError(st, pid, 'boss') && p.cash - STAFF.boss.cost > keep + 20) return { a: 'hire', job: 'boss' }
  }
  const need = wanted(st, pid)
  const cheap = buy(st, pid, marketShut(st) ? 6 : price - 1)
  if (cheap) return cheap
  if (!marketShut(st)) {
    const n = Math.min(need + s.hoard - p.goods - (p.listing?.qty || 0), roomFor(p), Math.floor(p.cash / price))
    if (n > 0 && !goodsError(st, pid, n)) return { a: 'goods', n }
    if (!p.goods && !p.debt && p.cash < price && need > 0 && !creditError(st, pid, Math.min(3, need))) return { a: 'credit', n: Math.min(3, need) }
  }
  const spare = p.goods - need
  if (spare > 0 && !p.listing && (marketShut(st) || s.sell)) {
    const ask = marketShut(st) ? 6 : Math.min(PRICE_MAX, price + 1)
    if (!listError(st, pid, spare, ask)) return { a: 'list', qty: spare, price: ask }
  }
  if (p.lv.casino && s.risk && rivals(st, pid).some((id) => st.p[id].lv.casino) && p.cash >= RUMOR_COST + 15 && (st.night + st.ids.indexOf(pid)) % 2 === 0 && !rumorError(st, pid, 'tight')) return { a: 'rumor', kind: 'tight' }
  return { a: 'ready' }
}

function turn(st, pid) {
  const p = st.p[pid], s = styleOf(st, pid)
  if (st.turn !== pid) return null
  const can = (card, args) => (p.hand.includes(card) && !cardError(st, pid, card, args) ? { a: 'play', card, args } : null)
  if (p.lv.casino) {
    const guess = st.event === 'raids' ? 1 : st.rumours.filter(Boolean).length / Math.max(1, st.rumours.length) * 0.7
    const risk = Math.min(1, (p.heat + 2) / 10 + guess * 0.3)
    const open = risk <= s.risk
    if (!p.safe && p.hand.includes('ward') && (open ? risk >= 0.35 : risk < 0.75)) {
      if (!p.casino) return { a: 'casino', open: true }
      const m = can('ward')
      if (m) return m
    } else if (!p.safe && p.casino !== open) return { a: 'casino', open }
  }
  const cheap = buy(st, pid, marketShut(st) ? 6 : marketPrice(st))
  if (cheap) return cheap
  for (const job of st.board) {
    const useful = (job === 'teller' && p.lv.tea) || (job === 'brewer' && p.lv.wine) || (job === 'guard' && (p.lv.stable || p.lv.casino))
    if (useful && !has(p, job) && SPECIALS.includes(job) && p.cash >= STAFF[job].cost + 8) { const m = can('poach', { job }); if (m) return m }
  }
  if (s.aggro) {
    const t = leader(st, rivals(st, pid).filter((id) => st.p[id].staff.length))
    if (t) for (const job of st.p[t].staff.slice().sort((a, b) => STAFF[b].cost - STAFF[a].cost)) {
      if (p.cash >= STAFF[job].cost + 8 && !has(p, job)) { const m = can('poach', { job, target: t }); if (m) return m }
    }
  }
  if (p.cash >= 20 && !p.debt) { const m = can('feast'); if (m) return m }
  if (p.hand.includes('order')) {
    const at = posts(p), goods = Object.keys(at).filter((k) => AREAS[k].goods)
    const own = goods.reduce((a, k) => a + Math.min(capOf(st, p, k, at[k]), 3 * st.ids.length), 0)
    const unit = goods.reduce((a, k) => a + AREAS[k].price[tierOf(p)], 0) / Math.max(1, goods.length)
    if (p.goods - own >= ORDER.goods || ORDER.pay >= ORDER.goods * unit * s.orderBias) { const m = can('order'); if (m) return m }
  }
  if (p.hand.includes('lure')) {
    const at = posts(p)
    const room = (k) => capOf(st, p, k, at[k]) - (3 * st.ids.length) / Math.max(1, st.ids.filter((id) => st.p[id].lv[k]).length)
    const best = Object.keys(at).filter((k) => (!AREAS[k].goods || p.goods > 0) && !cardError(st, pid, 'lure', { area: k })).sort((a, b) => room(b) - room(a))[0]
    if (best && room(best) > 0) return { a: 'play', card: 'lure', args: { area: best } }
  }
  if (p.hand.includes('poison') && st.night > 1) {
    const t = leader(st, rivals(st, pid).filter((id) => !st.poisons.some((x) => x.target === id)))
    if (t) {
      const q = st.p[t]
      const value = (k) => capsOf(st, k)[q.lv[k] - 1] * AREAS[k].price[tierOf(q)]
      const area = Object.keys(q.lv).sort((a, b) => value(b) - value(a))[0]
      const m = can('poison', { target: t, area })
      if (m) return m
    }
  }
  return { a: 'done' }
}

export function botMove(st, pid) {
  const p = st.p[pid]
  if (!p) return null
  if (st.phase === 'open') {
    if (p.hand.length > HAND_MAX) return discard(st, pid)
    if (st.version === 'longmen' && !st.caller.includes(pid) && p.cash >= DRAGON.goal && !p.debt && leader(st, st.ids) === pid) return { a: 'call' }
    return p.ready ? null : { a: 'ready' }
  }
  if (st.phase === 'prep') return prep(st, pid)
  if (st.phase === 'turns') return turn(st, pid)
  return null
}
