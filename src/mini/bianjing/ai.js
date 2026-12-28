// The computer players. They send the same messages a phone would, and only ones the engine will accept.
import { BET, BUYABLE, CROWDS, DISH, EVENTS, HAND_MAX, PERMIT_COST, PICKS, REPAIR_COST, SHOPS, inGroup } from './data'
import { CARD, VETO } from './cards'
import { checkCard, cheapestChoice, richest, targetsOf } from './effects'
import { avgDish, canCut, dishCount, dishes, extraCost, landPrice, others, shielded, shopsOf, unlicensed } from './table'
import { betError, buyError, jumpCost, platesFor, visitsFor } from './engine'

// how much a computer player likes holding each card (higher = keep, take first)
const LIKES = [19, 2, 12, 8, 14, 23, 10, 3, 9, 4, 5, 6, 16, 21, 11, 1, 18, 15, 17, 22, 13, 7, 20]
const worth = (id) => LIKES.length - LIKES.indexOf(id)
const worst = (hand) => [...hand].sort((a, b) => worth(a) - worth(b))[0]
const most = (list, score) => [...list].sort((a, b) => score(b) - score(a))[0]

// when to play a card, and with what. null = keep it for now.
function plan(st, p, id, rest) {
  const mine = shopsOf(st, p), rivals = others(st, p)
  const leader = most(rivals, (q) => shopsOf(st, q).length * 100 + st.money[q])
  const picks = (group) => {
    const all = inGroup(group)
    if (!all.some((k) => mine.includes(k))) return null
    return { picks: [...all].sort((a, b) => Number(mine.includes(b)) - Number(mine.includes(a)) || SHOPS[b].rent - SHOPS[a].rent).slice(0, 2) }
  }
  switch (id) {
    case 1: return EVENTS[st.event].bad ? {} : null
    case 2: return {}
    case 3: return { src: st.used[p].slice(-2).reduce((a, t) => a + DISH[t].value, 0) > 2 * avgDish(st, p) ? 'hall' : 'kitchen' }
    case 4: return picks('washe')
    case 5: return picks('youyi')
    case 6: return picks('yawu')
    case 7: return st.order.indexOf(p) > 0 ? {} : null
    case 8: return dishCount(st, p)[3] && dishCount(st, p)[2] ? { opt: '32' } : dishCount(st, p)[3] >= 3 ? { opt: '333' } : null
    case 9: {
      for (const t of rivals) {
        for (const theirs of shopsOf(st, t).filter((k) => !mine.includes(k))) {
          const give = mine.find((k) => !shopsOf(st, t).includes(k) && SHOPS[k].price < SHOPS[theirs].price)
          if (give) return { target: t, mine: give, theirs }
        }
      }
      return null
    }
    case 10: {
      const shop = shopsOf(st, leader).find((k) => !mine.includes(k))
      return shop && shopsOf(st, leader).length >= mine.length ? { shop } : null
    }
    case 11: return { mode: 'collect' }
    case 12: return { stock: Math.random() < 0.5 ? 'one2' : 'two3' }
    case 13: return dishCount(st, p)[4] >= 2 && dishes(st, p).length > 7 ? { dishes: [4, 4] } : null
    case 14: return st.money[p] >= 10 && mine.length < st.goal.shops ? {} : null
    case 15: return mine.length < st.goal.shops && mine.length <= shopsOf(st, leader).length ? {} : null
    case 16: {
      const t = most(rivals.filter((q) => st.hand[q].length), (q) => st.hand[q].length)
      return t ? { target: t } : null
    }
    case 17: {
      const t = rivals.find((q) => st.hand[q].length)
      return t && rest.length ? { target: t, mine: worst(rest) } : null
    }
    case 18: return {}
    case 20: return st.shopRow.every((k) => mine.includes(k)) ? { markets: ['shops', 'guests'] } : null
    case 21: return richest(st).includes(p) ? null : {}
    case 22: return st.money[p] >= 15 && !st.lamp[p] ? {} : null
    case 23: return mine.length + 1 < shopsOf(st, leader).length ? {} : null
    default: return null
  }
}

function answer(st, p) {
  const { play } = st.pending
  const hurt = targetsOf(st, play).includes(p)
  if (!play.vetoed && st.hand[p].includes(1) && hurt && !shielded(st, p) && Math.random() < 0.7) return { a: 'respond', with: 'ward' }
  const veto = st.hand[p].includes(VETO) && (play.vetoed ? play.by === p : play.by !== p && Math.random() < (hurt ? 0.7 : 0.15))
  return { a: 'respond', with: veto ? 'veto' : 'pass' }
}

function shopping(st, p) {
  const mine = shopsOf(st, p), extra = extraCost(st, p)
  const leak = [...st.broken[p]].sort((a, b) => SHOPS[b].rent - SHOPS[a].rent)[0]
  if (leak && st.money[p] >= REPAIR_COST + 3) return { a: 'repair', shop: leak }
  const bare = unlicensed(st, p).length
  if (bare && st.money[p] >= bare * PERMIT_COST + 4) return { a: 'permit' }
  const orders = st.orders[p].length
  if (mine.length + orders < st.goal.shops) {
    // the players do not all want the same one: a little luck keeps them from colliding every time
    const kind = (k) => SHOPS[k].rent * 2 - SHOPS[k].price + mine.filter((x) => SHOPS[x].group === SHOPS[k].group).length + Math.random() * 2
    if (!orders || st.unlimited[p]) {
      const shops = [...new Set(st.shopRow)].filter((k) => !buyError(st, p, { a: 'build', shops: [k], lic: true })).map((k) => ({ k, n: kind(k) })).sort((a, b) => b.n - a.n).map((x) => x.k).slice(0, st.unlimited[p] ? 1 : PICKS)
      if (shops.length) return { a: 'build', shops, lic: true }
    }
    const land = landPrice(st, p)
    if (st.lots[p].filter((k) => !k).length <= orders && land != null && st.money[p] >= land + 2 + extra && !buyError(st, p, { a: 'land' })) return { a: 'land' }
    // a better dish only once money is not needed for the next shop
    const tier = avgDish(st, p) < 2.2 && BUYABLE.filter((t) => t > 1).reverse().find((t) => st.money[p] >= DISH[t].price + 7 && !buyError(st, p, { a: 'dish', tier: t }))
    if (tier) return { a: 'dish', tier }
  }
  return { a: 'done' }
}

export function botMove(st, p) {
  if (st.phase === 'over' || !st.order.includes(p)) return null
  if (st.pending) return st.pending.ask.includes(p) ? answer(st, p) : null
  if (st.asking) return st.asking.need.includes(p) && !st.asking.got[p] ? { a: 'choose', ...cheapestChoice(st, p) } : null
  const hand = st.hand[p], mine = st.todo.includes(p)
  switch (st.phase) {
    case 'bid': {
      if (st.bids[p] != null) return null
      const top = st.money[p] >= 30 ? 2 : st.money[p] >= 8 ? 3 : 1
      return { a: 'bid', amt: Math.min(st.money[p], Math.floor(Math.random() * (top + 1))) }
    }
    case 'lamp': return st.todo[0] === p ? { a: 'lamp', yes: st.lampPrice * 8 <= st.money[p] } : null
    case 'draft': {
      if (!mine) return null
      const want = st.cardRow.map((id, i) => ({ id, i, n: worth(id) + Math.random() * 6 })).sort((a, b) => b.n - a.n).slice(0, PICKS)
      const full = hand.length >= HAND_MAX
      const picks = want.filter((x) => !full || worth(x.id) > worth(worst(hand))).map((x) => x.i)
      return { a: 'take', picks, drop: full ? worst(hand) : undefined }
    }
    case 'cards': {
      if (!mine) return null
      for (const id of [...hand].sort((a, b) => worth(b) - worth(a))) {
        if (CARD[id].response) continue
        const rest = hand.slice()
        rest.splice(rest.indexOf(id), 1)
        const args = plan(st, p, id, rest)
        if (args && !checkCard(st, p, id, args, rest)) return { a: 'play', card: id, args }
      }
      return { a: 'done' }
    }
    case 'trim': return mine ? { a: 'drop', card: worst(hand) } : null
    case 'buy': return mine ? shopping(st, p) : null
    case 'prep': {
      if (st.ready[p]) return null
      if (canCut(st, p) && dishCount(st, p)[4] && st.money[p] >= 4 && shopsOf(st, p).length < st.goal.shops) return { a: 'cut', tier: 4 }
      if (!betError(st, p) && st.money[p] >= BET + 8 && Math.random() < 0.15) return { a: 'bet' }
      const crowd = avgDish(st, p) >= 2.2 && st.money[p] >= 14 ? 'rich' : avgDish(st, p) >= 1.6 ? 'road' : 'folk'
      if (!st.recruit[p] && st.money[p] >= CROWDS[crowd].cost + 7 && shopsOf(st, p).length < st.goal.shops && Math.random() < 0.3) return { a: 'flyer', crowd }
      return { a: 'done' }
    }
    case 'serve': {
      if (!mine) return null
      const guest = (i) => (i < 0 ? st.recruit[p] : st.queue[i])
      const value = (i) => platesFor(st, p, guest(i)) * avgDish(st, p) + visitsFor(st, p, guest(i)).reduce((a, v) => a + v.n, 0) - (i < 0 ? 0 : jumpCost(st, p, i))
      const open = st.queue.map((_, i) => i).filter((i) => jumpCost(st, p, i) <= st.money[p])
      const picks = (st.recruit[p] ? [-1, ...open] : open).map((k) => ({ k, n: value(k) + Math.random() * 2 })).sort((a, b) => b.n - a.n).map((x) => x.k).slice(0, PICKS)
      return { a: 'serve', picks }
    }
    default: return null
  }
}
