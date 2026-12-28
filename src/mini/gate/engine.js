// 城门查税 City Gate Inspection: merchants seal 1–5 cards and name one legal good; the gate guard passes or opens.
import { shuffle } from '../../poker/engine'

import { note, forTV, forMe } from '../money.js'
export const GOODS = {
  rice: { zh: '米', en: 'Rice', value: 2, penalty: 2, copies: 60, legal: true, bonus: [12, 6] },
  tea: { zh: '茶叶', en: 'Tea', value: 3, penalty: 2, copies: 48, legal: true, bonus: [11, 5] },
  porcelain: { zh: '瓷器', en: 'Porcelain', value: 4, penalty: 2, copies: 40, legal: true, bonus: [10, 5] },
  herb: { zh: '药材', en: 'Herbs', value: 5, penalty: 3, copies: 30, legal: true, bonus: [9, 4] },
  wine: { zh: '私酒', en: 'Moonshine', value: 7, penalty: 4, copies: 22 },
  firework: { zh: '火药', en: 'Gunpowder', value: 8, penalty: 4, copies: 18 },
  scroll: { zh: '禁书', en: 'Banned Scroll', value: 9, penalty: 5, copies: 14 },
  pearl: { zh: '夜明珠', en: 'Night Pearl', value: 11, penalty: 5, copies: 8 },
}
export const KINDS = Object.keys(GOODS)
export const LEGAL = KINDS.filter((k) => GOODS[k].legal)
// 240 cards: enough for up to seven players bagging five every time; eight or more shuffle in a second set
const ONE = KINDS.flatMap((k) => Array(GOODS[k].copies).fill(k))
const DECK = [...ONE, ...ONE]
export const kindOf = (c) => DECK[c]
export const DECK_SIZE = ONE.length
export const TWO_GATES = 6, TWO_DECKS = 8 // player counts
export const deckSize = (n) => DECK_SIZE * (n >= TWO_DECKS ? 2 : 1)
export const roundsFor = (n) => (n >= TWO_GATES ? n : n * 2) // either way everyone guards twice
// from six players the East and West gates are both manned, by two players half the table apart
export function guardsFor(order, round) {
  const n = order.length, first = order[round % n]
  return n >= TWO_GATES ? [first, order[(round + Math.floor(n / 2)) % n]] : [first]
}
export const idsOfKind = (k) => DECK.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0)

export const START_GOLD = 50, HAND = 6, BAG = 5
export const defaults = {}
const T = { pack: 75000, inspect: 45000, result: 10000 }

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const merchants = (st) => st.order.filter((p) => !st.guards.includes(p))
const pending = (st) => merchants(st).filter((p) => !st.results.some((r) => r.who === p))
export const pendingAt = (st, guard) => pending(st).filter((p) => st.gates[p] === guard)
// each merchant queues at the gate of the closest guard before them in seat order
function gatesFor(order, guards) {
  const n = order.length
  return Object.fromEntries(order.filter((p) => !guards.includes(p)).map((p) => {
    let i = order.indexOf(p)
    while (!guards.includes(order[i])) i = (i + n - 1) % n
    return [p, order[i]]
  }))
}

function draw(st, n) {
  const out = []
  for (let i = 0; i < n; i++) {
    if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = [] }
    if (!st.deck.length) break
    out.push(st.deck.pop())
  }
  return out
}

export function create(ids, settings, ctx) {
  const st = {
    order: ids.slice(), round: 0, rounds: roundsFor(ids.length), seq: 0, events: [], deck: shuffle(Array.from({ length: deckSize(ids.length) }, (_, i) => i)), discard: [],
    gold: Object.fromEntries(ids.map((p) => [p, START_GOLD])), hands: Object.fromEntries(ids.map((p) => [p, []])),
    stalls: Object.fromEntries(ids.map((p) => [p, []])), final: null, deadline: null,
  }
  startRound(st, ctx)
  return st
}

function startRound(st, ctx) {
  st.guards = guardsFor(st.order, st.round)
  st.guard = st.guards[0]
  st.gates = gatesFor(st.order, st.guards)
  for (const p of st.order) st.hands[p] = [...st.hands[p], ...draw(st, HAND - st.hands[p].length)]
  Object.assign(st, { phase: 'pack', bags: {}, swapped: {}, results: [], due: {} })
  log(st, 'round', st.guard, { other: st.guards[1] })
  arm(st, ctx, T.pack)
}

function swap(st, pid, cards) {
  st.hands[pid] = st.hands[pid].filter((c) => !cards.includes(c))
  const got = draw(st, cards.length) // draw first so the thrown cards cannot come straight back
  st.discard.push(...cards)
  st.hands[pid].push(...got)
  st.swapped[pid] = true
}

function pack(st, pid, cards, good, bribe, ctx) {
  st.hands[pid] = st.hands[pid].filter((c) => !cards.includes(c))
  st.bags[pid] = { cards: cards.slice(), good, bribe }
  log(st, 'seal', pid)
  if (merchants(st).every((p) => st.bags[p])) {
    st.phase = 'inspect'
    log(st, 'inspect', st.guard)
    for (const g of st.guards) st.due[g] = Date.now() + T.inspect
    armGates(st, ctx)
  }
}

// every gate has its own clock; the one timer runs to the earliest of the gates still busy
function armGates(st, ctx) {
  const now = Date.now(), busy = st.guards.filter((g) => pendingAt(st, g).length)
  for (const g of busy) if (!(st.due[g] > now - 1000)) st.due[g] = now + T.inspect // a stale clock (room restored) starts again
  st.deadline = Math.min(...busy.map((g) => st.due[g]))
  ctx?.timer('t', Math.max(0, st.deadline - now))
}
function afterDecisions(st, ctx) {
  if (pending(st).length) armGates(st, ctx)
  else { st.phase = 'result'; arm(st, ctx, T.result) }
}

function decide(st, who, open) {
  const { cards, good, bribe } = st.bags[who], guard = st.gates[who]
  const pay = (from, to, amt, out, got) => { const n = Math.min(amt, st.gold[from]); st.gold[from] -= n; st.gold[to] += n; note(st, st.round + 1, from, -n, out); note(st, st.round + 1, to, n, got); return n }
  const bad = cards.filter((c) => kindOf(c) !== good)
  const res = { who, guard, open, good, n: cards.length, bribe }
  if (!open) {
    res.paid = pay(who, guard, bribe, ['给守卫买路钱', 'Bribe to the guard'], ['收下买路钱', 'Bribe received'])
    st.stalls[who].push(...cards)
  } else {
    res.cards = cards.slice()
    res.truthful = !bad.length
    if (bad.length) {
      res.paid = pay(who, guard, bad.reduce((a, c) => a + GOODS[kindOf(c)].penalty, 0), ['开包被抓，交罚款', 'Caught: fine paid'], ['查到暗货，收罚款', 'Fine collected'])
      st.stalls[who].push(...cards.filter((c) => kindOf(c) === good))
      st.discard.push(...bad)
    } else {
      res.paid = pay(guard, who, cards.reduce((a, c) => a + GOODS[kindOf(c)].penalty, 0), ['错开好人，赔钱', 'Wrong search: paid'], ['货是真的，得赔偿', 'Honest: compensated'])
      st.stalls[who].push(...cards)
    }
  }
  st.results.push(res)
  log(st, open ? (res.truthful ? 'honest' : 'caught') : 'wave', who, { paid: res.paid, guard })
  st.due[guard] = Date.now() + T.inspect
}

const countOf = (st, pid, k) => st.stalls[pid].filter((c) => kindOf(c) === k).length
// most / second most of each legal good; ties share
export function bonuses(st) {
  const out = Object.fromEntries(st.order.map((p) => [p, 0]))
  const awards = []
  for (const k of LEGAL) {
    const [king, queen] = GOODS[k].bonus
    const counts = st.order.map((p) => [p, countOf(st, p, k)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])
    if (!counts.length) continue
    const top = counts.filter((x) => x[1] === counts[0][1]).map((x) => x[0])
    const give = (who, total, place) => { const each = Math.floor(total / who.length); for (const p of who) { out[p] += each; awards.push({ k, p, place, n: each }) } }
    if (top.length > 1) { give(top, king + queen, 1); continue }
    give(top, king, 1)
    const rest = counts.slice(1)
    if (rest.length) give(rest.filter((x) => x[1] === rest[0][1]).map((x) => x[0]), queen, 2)
  }
  return { out, awards }
}
const goodsValue = (st, pid, legalOnly) => st.stalls[pid].reduce((a, c) => a + (legalOnly && !GOODS[kindOf(c)].legal ? 0 : GOODS[kindOf(c)].value), 0)

function finish(st, ctx) {
  const { out, awards } = bonuses(st)
  st.final = { awards, rows: Object.fromEntries(st.order.map((p) => {
    const goods = goodsValue(st, p, false)
    return [p, { gold: st.gold[p], goods, bonus: out[p], total: st.gold[p] + goods + out[p] }]
  })) }
  st.phase = 'over'
  log(st, 'win', st.order.slice().sort((a, b) => st.final.rows[b].total - st.final.rows[a].total)[0])
  arm(st, ctx, null)
}

// a safe, honest bag (used when the clock runs out)
export function honestBag(hand) {
  const groups = LEGAL.map((k) => [k, hand.filter((c) => kindOf(c) === k)]).sort((a, b) => b[1].length - a[1].length || GOODS[b[0]].value - GOODS[a[0]].value)
  const [good, cards] = groups[0]
  return cards.length ? { good, cards: cards.slice(0, BAG) } : { good: 'rice', cards: hand.slice(0, 1) }
}

function auto(st, ctx) {
  if (st.phase === 'pack') {
    // a clock running out must never smuggle for someone: with nothing legal in hand the bag goes up empty
    for (const p of merchants(st)) if (!st.bags[p]) { const b = honestBag(st.hands[p]); pack(st, p, LEGAL.includes(kindOf(b.cards[0] ?? '')) ? b.cards : [], b.good, 0, ctx) }
  } else if (st.phase === 'inspect') {
    // time is up at the gate (or gates) whose clock runs out first: the next bag there is waved through
    const busy = st.guards.filter((g) => pendingAt(st, g).length), first = Math.min(...busy.map((g) => st.due[g]))
    for (const g of busy) if (st.due[g] <= first) decide(st, pendingAt(st, g)[0], false)
    afterDecisions(st, ctx)
  } else if (st.phase === 'result') {
    st.round++
    if (st.round >= st.rounds) { st.round = st.rounds - 1; finish(st, ctx) } else startRound(st, ctx)
  }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

const coin = (st, pid, v) => Number.isInteger(v) && v >= 0 && v <= st.gold[pid]
const inHand = (st, pid, list, most) => {
  if (!Array.isArray(list) || list.length < 1 || list.length > most) return false
  return new Set(list).size === list.length && list.every((c) => st.hands[pid].includes(c))
}

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const guard = st.guards.includes(pid)
  if (msg.a === 'swap' || msg.a === 'pack') {
    if (guard) return '守卫不用装货 / the guard does not pack'
    if (st.phase !== 'pack' || st.bags[pid]) return '现在不能装货 / too late to pack'
    if (msg.a === 'swap') {
      if (st.swapped[pid]) return '这轮已经换过了 / already swapped this round'
      if (!inHand(st, pid, msg.cards, HAND)) return '选择要换掉的牌 / pick cards to throw'
      swap(st, pid, msg.cards)
    } else {
      if (!inHand(st, pid, msg.cards, BAG)) return `装 1–${BAG} 张牌 / bag 1–${BAG} cards`
      if (!LEGAL.includes(msg.good)) return '申报一种合法货物 / declare a legal good'
      const bribe = msg.bribe === undefined ? 0 : msg.bribe
      if (!coin(st, pid, bribe)) return '金币不够 / not enough gold'
      pack(st, pid, msg.cards, msg.good, bribe, ctx)
    }
  } else if (msg.a === 'bribe') {
    if (guard || !st.bags[pid] || st.results.some((r) => r.who === pid)) return '现在不能出价 / cannot bribe now'
    if (!coin(st, pid, msg.gold)) return '金币不够 / not enough gold'
    st.bags[pid].bribe = msg.gold
    log(st, 'bribe', pid, { v: msg.gold })
  } else if (msg.a === 'decide') {
    if (!guard) return '只有守卫能决定 / only the guard decides'
    if (st.phase !== 'inspect') return '现在不能查验 / not inspecting now'
    if (typeof msg.open !== 'boolean' || !pending(st).includes(msg.who)) return '这包已经处理过了 / already handled'
    if (st.gates[msg.who] !== pid) return '这位商人走另一个城门 / that merchant is at the other gate'
    decide(st, msg.who, msg.open)
    afterDecisions(st, ctx)
  }
  return null
}

export function pub(st) {
  const shown = st.phase !== 'pack'
  return {
    phase: st.phase, order: st.order, round: st.round + 1, rounds: st.rounds, guard: st.guard, turn: st.phase === 'inspect' ? st.guard : null, deadline: st.deadline,
    guards: st.guards, gates: st.gates, due: st.phase === 'inspect' ? st.due : {},
    gold: st.gold, book: forTV(st), deck: st.deck.length,
    // the gold and face-up (legal) goods only; hidden cargo counts at the end
    scores: st.final ? Object.fromEntries(st.order.map((p) => [p, st.final.rows[p].total])) : Object.fromEntries(st.order.map((p) => [p, st.gold[p] + goodsValue(st, p, true)])),
    stalls: Object.fromEntries(st.order.map((p) => [p, { legal: Object.fromEntries(LEGAL.map((k) => [k, countOf(st, p, k)])), hidden: st.stalls[p].filter((c) => !GOODS[kindOf(c)].legal).length }])),
    locked: merchants(st).filter((p) => st.bags[p]),
    bags: shown ? Object.fromEntries(Object.entries(st.bags).map(([p, b]) => [p, { n: b.cards.length, good: b.good, bribe: b.bribe }])) : {},
    decided: st.results.map((r) => r.who), results: st.results, final: st.final,
    contraband: st.final ? Object.fromEntries(st.order.map((p) => [p, st.stalls[p].map(kindOf).filter((k) => !GOODS[k].legal)])) : null,
    events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return {
    hand: st.hands[pid], isGuard: st.guards.includes(pid), bag: st.bags[pid] || null, swapped: !!st.swapped[pid],
    stash: st.stalls[pid].map(kindOf).filter((k) => !GOODS[k].legal), book: forMe(st, pid),
  }
}

// ---- computer player ----
export function botMove(st, pid) {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'pack') {
    if (st.guards.includes(pid) || st.bags[pid]) return null
    const hand = st.hands[pid], honest = honestBag(hand)
    const hot = hand.filter((c) => !GOODS[kindOf(c)].legal).sort((a, b) => GOODS[kindOf(b)].value - GOODS[kindOf(a)].value)
    const allLegal = LEGAL.includes(kindOf(honest.cards[0]))
    if (!hot.length || Math.random() < 0.45) {
      return { a: 'pack', cards: honest.cards, good: honest.good, bribe: allLegal ? 0 : Math.min(st.gold[pid], 3) }
    }
    const smuggle = hot.slice(0, 1 + Math.floor(Math.random() * 3))
    const cards = [...smuggle, ...(allLegal ? honest.cards : [])].slice(0, BAG)
    const worth = smuggle.reduce((a, c) => a + GOODS[kindOf(c)].value, 0)
    const bribe = Math.random() < 0.55 ? Math.min(st.gold[pid], Math.ceil(worth * (0.15 + Math.random() * 0.3))) : 0
    return { a: 'pack', cards, good: honest.good, bribe }
  }
  if (st.phase === 'inspect' && pendingAt(st, pid).length) {
    const who = pendingAt(st, pid)[0], bag = st.bags[who]
    const chance = 0.2 + bag.cards.length * 0.08 - bag.bribe * 0.05
    return { a: 'decide', who, open: st.gold[pid] >= 8 && Math.random() < chance }
  }
  return null
}
