// Small helpers on the game state, shared by the engine, the card effects and the computer players.
import { shuffle } from '../../poker/engine'
import { CUT_MAX, DECK_MIN, DISH, EVENTS, GROUPS, LAND, OPEN_KINDS, SHOPS, SHOP_KEYS, copiesFor, inGroup } from './data'

// one line of the action log. `{0}` is `who`, `{1}` is `to`; `tip` is the ruling behind it
export function log(st, zh, en, { who, to, tip } = {}) {
  st.seq++
  st.log = [...st.log.slice(-89), { seq: st.seq, r: st.round, zh, en, who, to, tip }]
}
export const rollDie = (st, who) => {
  const n = 1 + Math.floor(Math.random() * 6)
  st.dice = { seq: st.seq + 1, n, who }
  return n
}

// this round's market: a few different shops, all sixteen taking turns through the deck
export function openShops(st) {
  const kinds = []
  while (kinds.length < OPEN_KINDS) {
    if (!st.shopDeck.some((k) => !kinds.includes(k))) st.shopDeck = [...st.shopDeck, ...shuffle(SHOP_KEYS)]
    kinds.push(...st.shopDeck.splice(st.shopDeck.findIndex((k) => !kinds.includes(k)), 1))
  }
  st.market = kinds // kept for the TV: what opened this round, sold out or not
  st.shopRow = kinds.flatMap((k) => Array(copiesFor(st.order.length)).fill(k))
}

export const others = (st, p) => st.order.filter((q) => q !== p)
export const gain = (st, p, n) => { st.money[p] += n; return n }
// nobody goes below zero: you pay what you have
export const pay = (st, p, n, to) => {
  const paid = Math.max(0, Math.min(n, st.money[p]))
  st.money[p] -= paid
  if (to) st.money[to] += paid
  return paid
}

export const shopsOf = (st, p) => st.lots[p].filter(Boolean)
export const emptyLot = (st, p) => st.lots[p].indexOf(null)
export const landPrice = (st, p) => LAND[st.lots[p].length] ?? null
export const placeShop = (st, p, key) => { st.lots[p][emptyLot(st, p)] = key }
export const removeShop = (st, p, key, withLot) => {
  const i = st.lots[p].indexOf(key)
  if (i < 0) return false
  if (withLot) st.lots[p].splice(i, 1)
  else st.lots[p][i] = null
  drop(st.permit[p], key)
  drop(st.broken[p], key)
  return true
}
export const drop = (list, x) => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1) }
export const unlicensed = (st, p) => shopsOf(st, p).filter((k) => !st.permit[p].includes(k))
// owning 3 shops of a kind makes each visit there pay 1 more, all 4 pays 2 more
export const combo = (st, p, group) => {
  const n = inGroup(group).filter((k) => st.lots[p].includes(k)).length
  return n >= 4 ? 2 : n >= 3 ? 1 : 0
}
export const rentOf = (st, p, key) => SHOPS[key].rent + combo(st, p, SHOPS[key].group)

export const dishes = (st, p) => [...st.draw[p], ...st.used[p]]
export const dishCount = (st, p) => Object.fromEntries([4, 3, 2, 1].map((t) => [t, dishes(st, p).filter((d) => d === t).length]))
// take a dish of this grade out of the game, from the hall first
export const removeDish = (st, p, tier) => {
  for (const pile of [st.used[p], st.draw[p]]) {
    const i = pile.indexOf(tier)
    if (i >= 0) { pile.splice(i, 1); return true }
  }
  return false
}
export const hasDishes = (st, p, tiers) => {
  const have = dishCount(st, p)
  return [4, 3, 2, 1].every((t) => tiers.filter((x) => x === t).length <= have[t])
}
// the kitchen cycles: when the deck is empty the served dishes are shuffled back
export function drawDish(st, p) {
  if (!st.draw[p].length) { st.draw[p] = shuffle(st.used[p]); st.used[p] = [] }
  if (!st.draw[p].length) return null
  const d = st.draw[p].pop()
  return d
}
export const avgDish = (st, p) => dishes(st, p).reduce((a, t) => a + DISH[t].value, 0) / Math.max(1, dishes(st, p).length)

export const shielded = (st, p) => !!st.shield[p]
export const bad = (st, p) => !!EVENTS[st.event]?.bad && !shielded(st, p)
export const extraCost = (st, p) => (st.event === 'price' && !shielded(st, p) ? 1 : 0)
export const canCut = (st, p) => st.cuts[p] < CUT_MAX && st.money[p] >= 1 && dishes(st, p).length > DECK_MIN
export const groupName = (g) => GROUPS[g]
export const missingShops = (st, p) => SHOP_KEYS.filter((k) => !st.lots[p].includes(k))
