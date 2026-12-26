// 妖灵茶点 Spirit Dim Sum: everyone picks one card at once, picks are shown, hands are passed on. 3 rounds.
import { shuffle } from '../../poker/engine'

export const defaults = { secs: 30 }
export const ROUNDS = 3
export const HAND = { 2: 10, 3: 9, 4: 8, 5: 7 }
const REVEAL_MS = 3500, SCORE_MS = 15000

export const COUNTS = { dumpling: 14, matcha: 14, lotus: 14, noodle1: 6, noodle2: 12, noodle3: 8, bun1: 5, bun2: 10, bun3: 5, sauce: 6, pudding: 10, chop: 4 }
export const KINDS = Object.keys(COUNTS)
// a card is a number 0..107; its kind is its place in this list
export const DECK = KINDS.flatMap((k) => Array(COUNTS[k]).fill(k))
export const kindOf = (c) => DECK[c]
export const BUN = { bun1: 1, bun2: 2, bun3: 3 }
export const NOODLE = { noodle1: 1, noodle2: 2, noodle3: 3 }
export const DUMPLING = [0, 1, 3, 6, 10, 15]

const count = (cards, k) => cards.reduce((n, c) => n + (kindOf(c) === k ? 1 : 0), 0)
export const bowls = (cards) => cards.reduce((n, c) => n + (NOODLE[kindOf(c)] || 0), 0)

// what is on a table, in the order it was taken: each sauce triples the next bun taken after it
export function tableView(cards) {
  const out = [], free = []
  for (const c of cards) {
    const k = kindOf(c)
    const item = { c, k, boosted: false }
    if (BUN[k] && free.length) { item.boosted = true; item.sauce = free.shift().c; out.splice(out.findIndex((x) => x.c === item.sauce), 1) }
    out.push(item)
    if (k === 'sauce') free.push(item)
  }
  return out
}

// points that depend only on your own table (noodles and puddings compare players)
export function setPoints(cards) {
  const dumpling = DUMPLING[Math.min(count(cards, 'dumpling'), 5)]
  const matcha = Math.floor(count(cards, 'matcha') / 3) * 10
  const lotus = Math.floor(count(cards, 'lotus') / 2) * 5
  const bun = tableView(cards).reduce((s, x) => s + (BUN[x.k] || 0) * (x.boosted ? 3 : 1), 0)
  return { dumpling, matcha, lotus, bun, total: dumpling + matcha + lotus + bun }
}

// most bowls 6, second 3; ties split (rounded down); a tie for first leaves no second prize
export function noodlePoints(tables, order) {
  const out = Object.fromEntries(order.map((p) => [p, 0]))
  const n = order.map((p) => [p, bowls(tables[p])]).filter(([, v]) => v > 0)
  if (!n.length) return out
  const top = Math.max(...n.map(([, v]) => v))
  const first = n.filter(([, v]) => v === top)
  first.forEach(([p]) => { out[p] = Math.floor(6 / first.length) })
  if (first.length > 1) return out
  const rest = n.filter(([, v]) => v < top)
  if (!rest.length) return out
  const next = Math.max(...rest.map(([, v]) => v))
  const second = rest.filter(([, v]) => v === next)
  second.forEach(([p]) => { out[p] = Math.floor(3 / second.length) })
  return out
}

export function roundPoints(tables, order) {
  const noodle = noodlePoints(tables, order)
  return Object.fromEntries(order.map((p) => { const s = setPoints(tables[p]); return [p, { ...s, noodle: noodle[p], total: s.total + noodle[p] }] }))
}

// end of the game: most puddings +6, fewest -6 (no penalty with 2 players); nothing if everyone is level
export function puddingPoints(puddings, order) {
  const out = Object.fromEntries(order.map((p) => [p, 0]))
  const v = order.map((p) => puddings[p])
  const hi = Math.max(...v), lo = Math.min(...v)
  if (hi === lo) return out
  const most = order.filter((p) => puddings[p] === hi), least = order.filter((p) => puddings[p] === lo)
  most.forEach((p) => { out[p] += Math.floor(6 / most.length) })
  if (order.length > 2) least.forEach((p) => { out[p] -= Math.floor(6 / least.length) })
  return out
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings = {}, ctx) {
  const secs = [20, 30, 45].includes(settings?.secs) ? settings.secs : defaults.secs
  const zero = () => Object.fromEntries(ids.map((i) => [i, 0]))
  const st = { order: ids.slice(), secs, round: 1, rounds: ROUNDS, scores: zero(), puddings: zero(), history: Object.fromEntries(ids.map((i) => [i, []])), seq: 0, events: [] }
  st.deck = shuffle(DECK.map((_, i) => i))
  deal(st, ctx)
  return st
}

export function deal(st, ctx) {
  const n = st.order.length, size = HAND[n] || Math.max(3, Math.min(10, Math.floor(DECK.length / (ROUNDS * n))))
  st.hands = Object.fromEntries(st.order.map((p) => [p, st.deck.splice(0, size)]))
  st.table = Object.fromEntries(st.order.map((p) => [p, []]))
  Object.assign(st, { phase: 'pick', pick: 1, handSize: size, picked: {}, last: null, result: null })
  log(st, 'deal', null, { round: st.round })
  arm(st, ctx, st.secs * 1000)
}

// how much a card is worth to someone right now (computer players and timeouts)
function worth(c, table, left) {
  const k = kindOf(c)
  const unsauced = tableView(table).filter((x) => x.k === 'sauce').length
  if (k === 'dumpling') { const n = count(table, k); return n >= 5 ? 0 : DUMPLING[n + 1] - DUMPLING[n] + (left > 3 ? 1 : 0) }
  if (k === 'matcha') { const m = count(table, k) % 3; return m === 2 ? 10 : m === 1 ? (left > 1 ? 4 : 0.3) : left > 4 ? 2.6 : 0.2 }
  if (k === 'lotus') return count(table, k) % 2 ? 5 : left > 2 ? 2.3 : 0.2
  if (NOODLE[k]) return NOODLE[k] * 1.3
  if (BUN[k]) return BUN[k] * (unsauced ? 3 : 1)
  if (k === 'sauce') return !unsauced && left > 3 ? 4 : 0.3
  if (k === 'pudding') return 1.8
  return left > 3 && !count(table, 'chop') ? 1.6 : 0.1 // chopsticks
}
const best = (hand, table, left) => hand.map((c) => [c, worth(c, table, left)]).sort((a, b) => b[1] - a[1])[0]

export function choose(st, pid) {
  const hand = st.hands[pid], table = st.table[pid]
  const [a] = best(hand, table, hand.length)
  if (hand.length < 2 || !count(table, 'chop')) return [a]
  const [b, v] = best(hand.filter((c) => c !== a), [...table, a], hand.length)
  return v >= 3.5 || (hand.length <= 3 && v >= 1.2) ? [a, b] : [a]
}

function resolve(st, ctx) {
  for (const p of st.order) {
    if (!st.picked[p]) st.picked[p] = choose(st, p)
    // sauce goes down before a bun taken in the same turn
    const cards = st.picked[p].slice().sort((a, b) => (kindOf(b) === 'sauce') - (kindOf(a) === 'sauce'))
    st.hands[p] = st.hands[p].filter((c) => !cards.includes(c))
    const before = setPoints(st.table[p])
    if (cards.length === 2) { // the chopsticks go back into the hand and travel on
      const i = st.table[p].findIndex((c) => kindOf(c) === 'chop')
      st.hands[p].push(...st.table[p].splice(i, 1))
      log(st, 'double', p)
    }
    st.table[p] = [...st.table[p], ...cards]
    st.picked[p] = cards
    const now = setPoints(st.table[p])
    if (now.matcha > before.matcha) log(st, 'matcha', p)
    if (now.lotus > before.lotus) log(st, 'lotus', p)
    if (tableView(st.table[p]).some((x) => x.boosted && x.k === 'bun3' && cards.includes(x.c))) log(st, 'feast', p)
  }
  st.last = st.picked
  st.phase = 'reveal'
  arm(st, ctx, REVEAL_MS)
}

// after the reveal: every hand moves one seat along
function pass(st, ctx) {
  const n = st.order.length
  st.hands = Object.fromEntries(st.order.map((p, i) => [p, st.hands[st.order[(i + n - 1) % n]]]))
  st.picked = {}
  const left = st.hands[st.order[0]].length
  if (!left) return scoreRound(st, ctx)
  st.pick++
  if (left === 1) { // no choice left
    st.picked = Object.fromEntries(st.order.map((p) => [p, st.hands[p].slice()]))
    return resolve(st, ctx)
  }
  st.last = null
  st.phase = 'pick'
  arm(st, ctx, st.secs * 1000)
}

function scoreRound(st, ctx) {
  const pts = roundPoints(st.table, st.order)
  for (const p of st.order) {
    st.puddings[p] += count(st.table[p], 'pudding')
    st.scores[p] += pts[p].total
    st.history[p] = [...st.history[p], pts[p].total]
  }
  let pudding = null
  if (st.round >= st.rounds) {
    pudding = puddingPoints(st.puddings, st.order)
    st.order.forEach((p) => { st.scores[p] += pudding[p] })
  }
  st.result = { pts, pudding }
  st.phase = 'score'
  st.last = null
  log(st, 'score', null, { round: st.round })
  arm(st, ctx, SCORE_MS)
}

function nextRound(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, ctx, null); return }
  st.round++
  deal(st, ctx)
}

function auto(st, ctx) {
  if (st.phase === 'pick') resolve(st, ctx)
  else if (st.phase === 'reveal') pass(st, ctx)
  else if (st.phase === 'score') nextRound(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return 'bad message'
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || msg.a !== 'pick') return null
  if (st.phase !== 'pick') return '现在不能选牌 / not picking right now'
  const cards = msg.cards
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > 2 || new Set(cards).size !== cards.length || !cards.every((c) => st.hands[pid].includes(c))) return '这不是你的牌 / not your cards'
  if (cards.length === 2 && !count(st.table[pid], 'chop')) return '要先拿到灵筷 / you need chopsticks first'
  st.picked[pid] = cards.slice()
  if (st.order.every((p) => st.picked[p])) resolve(st, ctx)
  return null
}

// highest score first, most puddings breaks a tie
export const ranking = (st) => st.order.slice().sort((a, b) => st.scores[b] - st.scores[a] || st.puddings[b] - st.puddings[a])

export function pub(st) {
  const open = st.phase === 'score' || st.phase === 'over'
  return {
    phase: st.phase, winner: st.phase === 'over' ? ranking(st)[0] : null, order: st.phase === 'over' ? ranking(st) : st.order, seats: st.order, scores: st.scores, round: st.round, rounds: st.rounds, pick: st.pick, handSize: st.handSize,
    left: st.hands[st.order[0]].length, deadline: st.deadline, locked: st.phase === 'pick' ? Object.keys(st.picked) : [], table: st.table,
    last: st.phase === 'reveal' ? st.last : null, result: open ? st.result : null, history: st.history,
    puddings: Object.fromEntries(st.order.map((p) => [p, st.puddings[p] + (open ? 0 : count(st.table[p], 'pudding'))])),
    events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { hand: st.hands[pid], picked: st.phase === 'pick' || st.phase === 'reveal' ? st.picked[pid] || null : null, canDouble: st.phase === 'pick' && st.hands[pid].length > 1 && count(st.table[pid], 'chop') > 0 }
}

export function botMove(st, pid) {
  if (st.phase !== 'pick' || !st.order.includes(pid) || st.picked[pid]) return null
  return { a: 'pick', cards: choose(st, pid) }
}
