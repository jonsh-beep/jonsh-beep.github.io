import { shuffle } from '../../poker/engine'
import { newDeck, rankOf, suitOf, byRank, playable, isBomb, options, hasTwins } from './cards'

export const defaults = { decks: 1, twin: true, team: 'call', rounds: 5, double: true }
const T = { bid: 20000, call: 30000, double: 15000, play: 40000, handover: 15000 }

// how many cards each player gets; what is left over goes to the landlord
export const DEAL = { '1-3': [17, 3], '1-4': [13, 2], '2-4': [25, 8], '2-5': [20, 8], '2-6': [17, 6], '2-7': [15, 3], '2-8': [13, 4] }
export const decksFor = (n, decks) => (n <= 3 ? 1 : n >= 5 ? 2 : decks === 2 ? 2 : 1)
export const partnerCap = (n) => Math.max(0, Math.floor(n / 2) - 1)
export const callsFor = (n) => (n <= 3 ? 0 : n >= 8 ? 2 : 1) // how many suits of 3 the landlord names

const seat = (st, pid) => st.order.indexOf(pid)
const after = (st, pid, k = 1) => st.order[(seat(st, pid) + k) % st.order.length]
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, { decks = 1, twin = true, team = 'call', rounds = 5, double = true } = {}, ctx) {
  const n = ids.length, d = decksFor(n, decks)
  const st = {
    order: ids.slice(), rules: { decks: d, twin: d === 2 && !!twin }, team: team === 'pick' ? 'pick' : 'call', rounds, useDouble: !!double,
    scores: Object.fromEntries(ids.map((i) => [i, 0])), round: 1, starter: Math.floor(Math.random() * n), seq: 0, events: [], redeals: 0,
  }
  deal(st, ctx)
  return st
}

export function deal(st, ctx, deck) {
  const n = st.order.length, [each] = DEAL[`${st.rules.decks}-${n}`]
  const cards = deck || shuffle(newDeck(st.rules.decks))
  st.hands = Object.fromEntries(st.order.map((p, i) => [p, cards.slice(i * each, (i + 1) * each).sort(byRank)]))
  Object.assign(st, {
    bottom: cards.slice(n * each), phase: 'bid', bid: { best: 0, by: null, count: 0, said: {} }, turn: st.order[st.starter % n], landlord: null, partners: [], called: [], shown: [],
    doubles: {}, redouble: null, table: null, passes: 0, plays: Object.fromEntries(st.order.map((p) => [p, 0])), last: {}, bombs: 0, result: null,
  })
  log(st, 'deal')
  arm(st, ctx, T.bid)
}

function bid(st, pid, v, ctx) {
  st.bid.said[pid] = v; st.bid.count++
  if (v) { st.bid.best = v; st.bid.by = pid }
  log(st, 'bid', pid, { v })
  if (v === 3 || st.bid.count >= st.order.length) {
    if (!st.bid.by) { // everyone passed
      if (st.redeals < 2) { st.redeals++; st.starter++; return deal(st, ctx) }
      st.bid.best = 1; st.bid.by = st.order[st.starter % st.order.length]
    }
    return crown(st, st.bid.by, ctx)
  }
  st.turn = after(st, pid)
  arm(st, ctx, T.bid)
}

function crown(st, pid, ctx) {
  st.landlord = pid; st.redeals = 0
  st.hands[pid] = [...st.hands[pid], ...st.bottom].sort(byRank)
  log(st, 'landlord', pid)
  st.turn = pid
  if (partnerCap(st.order.length) > 0) { st.phase = 'call'; arm(st, ctx, T.call) } else afterTeams(st, ctx)
}

// call mode: the holders of the named 3s are secretly on the landlord's side (at most partnerCap of them, in seat order)
function callCards(st, suits, ctx) {
  const n = st.order.length, mine = []
  for (let k = 1; k < n && mine.length < partnerCap(n); k++) {
    const p = after(st, st.landlord, k)
    if (st.hands[p].some((c) => rankOf(c) === 3 && suits.includes(suitOf(c)))) mine.push(p)
  }
  st.called = suits; st.partners = mine
  log(st, 'call', st.landlord, { suits })
  afterTeams(st, ctx)
}
function pickTeam(st, ids, ctx) {
  st.partners = ids; st.shown = ids.slice()
  log(st, 'team', st.landlord, { ids })
  afterTeams(st, ctx)
}

function afterTeams(st, ctx) {
  if (!st.useDouble) return startPlay(st, ctx)
  st.phase = 'double'; st.turn = null
  arm(st, ctx, T.double)
}
const others = (st) => st.order.filter((p) => p !== st.landlord)
function setDouble(st, pid, v, ctx) {
  if (pid === st.landlord) {
    if (st.redouble === null && others(st).every((p) => st.doubles[p] !== undefined) && others(st).some((p) => st.doubles[p])) { st.redouble = v; startPlay(st, ctx) }
    return
  }
  if (st.doubles[pid] !== undefined) return
  // a secret partner is asked too (so the table learns nothing), but cannot raise their own side's stake
  st.doubles[pid] = st.partners.includes(pid) ? false : v
  if (st.doubles[pid]) log(st, 'double', pid)
  if (others(st).every((p) => st.doubles[p] !== undefined)) {
    if (!others(st).some((p) => st.doubles[p])) startPlay(st, ctx)
    else arm(st, ctx, T.double)
  }
}

function startPlay(st, ctx) {
  st.phase = 'play'; st.turn = st.landlord
  arm(st, ctx, T.play)
}

function play(st, pid, cards, combo, ctx) {
  st.hands[pid] = st.hands[pid].filter((c) => !cards.includes(c))
  st.table = { by: pid, cards: cards.slice().sort(byRank), combo }
  st.passes = 0; st.plays[pid]++
  st.last = { ...st.last, [pid]: { cards: st.table.cards } }
  if (isBomb(combo)) st.bombs++
  log(st, 'play', pid, { type: combo.type, rank: combo.rank, left: st.hands[pid].length })
  if (st.partners.includes(pid) && !st.shown.includes(pid) && cards.some((c) => rankOf(c) === 3 && st.called.includes(suitOf(c)))) {
    st.shown = [...st.shown, pid]
    log(st, 'partner', pid)
  }
  if (!st.hands[pid].length) return finish(st, pid, ctx)
  next(st, pid, ctx)
}

function pass(st, pid, ctx) {
  st.passes++
  st.last = { ...st.last, [pid]: { pass: true } }
  log(st, 'pass', pid)
  next(st, pid, ctx)
}
function next(st, pid, ctx) {
  st.turn = after(st, pid)
  if (st.table && st.turn === st.table.by) { st.table = null; st.passes = 0; st.last = {} }
  else { const l = { ...st.last }; delete l[st.turn]; st.last = l }
  arm(st, ctx, T.play)
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a)
function finish(st, winner, ctx) {
  const side = [st.landlord, ...st.partners], farmers = st.order.filter((p) => !side.includes(p))
  const lordWins = side.includes(winner)
  const spring = lordWins ? farmers.every((p) => !st.plays[p]) : st.plays[st.landlord] === 1
  const stake = st.bid.best * 2 ** st.bombs * (spring ? 2 : 1)
  const g = gcd(side.length, farmers.length) || 1
  const delta = Object.fromEntries(st.order.map((p) => [p, 0]))
  const sign = lordWins ? 1 : -1
  let fsum = 0
  for (const p of farmers) { const mult = st.doubles[p] ? (st.redouble ? 4 : 2) : 1; delta[p] = -sign * stake * mult * (side.length / g); fsum += delta[p] }
  for (const p of st.partners) delta[p] = sign * stake * (farmers.length / g)
  delta[st.landlord] = -fsum - st.partners.reduce((s, p) => s + delta[p], 0)
  st.order.forEach((p) => { st.scores[p] += delta[p] })
  st.shown = st.partners.slice()
  st.result = { winner, lordWins, spring, bombs: st.bombs, base: st.bid.best, stake, delta }
  st.phase = 'handover'; st.turn = null
  log(st, lordWins ? 'lordwin' : 'farmwin', winner, { spring })
  arm(st, ctx, T.handover)
}

function nextRound(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, ctx, null); return }
  st.round++; st.starter++
  deal(st, ctx)
}

const defaultSuits = (st) => {
  const have = new Set(st.hands[st.landlord].filter((c) => rankOf(c) === 3).map(suitOf))
  return [0, 1, 2, 3].sort((a, b) => have.has(a) - have.has(b)).slice(0, callsFor(st.order.length))
}
// what happens when the clock runs out (or the host skips)
function auto(st, ctx) {
  if (st.phase === 'bid') bid(st, st.turn, 0, ctx)
  else if (st.phase === 'call') { if (st.team === 'call') callCards(st, defaultSuits(st), ctx); else pickTeam(st, shuffle(others(st)).slice(0, partnerCap(st.order.length)), ctx) }
  else if (st.phase === 'double') {
    // the farmers' clock and the landlord's are separate: running out on one must not answer for the other
    const waiting = others(st).filter((p) => st.doubles[p] === undefined)
    if (waiting.length) waiting.forEach((p) => { if (st.phase === 'double') setDouble(st, p, false, ctx) })
    else setDouble(st, st.landlord, false, ctx)
  } else if (st.phase === 'play') {
    if (st.table) pass(st, st.turn, ctx)
    else { const c = [st.hands[st.turn][st.hands[st.turn].length - 1]]; play(st, st.turn, c, playable(c, null, st.rules), ctx) }
  } else if (st.phase === 'handover') nextRound(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (st.phase === 'bid' && msg.a === 'bid') {
    if (pid !== st.turn) return 'not your turn'
    const v = msg.v
    if (v !== 0 && !(Number.isInteger(v) && v > st.bid.best && v <= 3)) return 'bid higher'
    bid(st, pid, v, ctx)
  } else if (st.phase === 'call' && pid === st.landlord && msg.a === 'call' && st.team === 'call') {
    const suits = [...new Set(Array.isArray(msg.suits) ? msg.suits : [])].filter((s) => [0, 1, 2, 3].includes(s))
    if (suits.length !== callsFor(st.order.length)) return `选 ${callsFor(st.order.length)} 个花色 / Pick ${callsFor(st.order.length)} suit(s)`
    callCards(st, suits, ctx)
  } else if (st.phase === 'call' && pid === st.landlord && msg.a === 'team' && st.team === 'pick') {
    const ids = [...new Set(Array.isArray(msg.ids) ? msg.ids : [])].filter((p) => p !== st.landlord && st.order.includes(p))
    if (ids.length !== partnerCap(st.order.length)) return `选 ${partnerCap(st.order.length)} 个队友 / Pick ${partnerCap(st.order.length)} partner(s)`
    pickTeam(st, ids, ctx)
  } else if (st.phase === 'double' && msg.a === 'double') {
    setDouble(st, pid, !!msg.v, ctx)
  } else if (st.phase === 'play' && (msg.a === 'play' || msg.a === 'pass')) {
    if (pid !== st.turn) return 'not your turn'
    if (msg.a === 'pass') { if (!st.table) return '你先出牌 / you lead'; pass(st, pid, ctx); return null }
    const cards = [...new Set(Array.isArray(msg.cards) ? msg.cards : [])]
    if (!cards.length || !cards.every((c) => st.hands[pid].includes(c))) return 'not your cards'
    if (st.rules.twin && hasTwins(cards)) return '同花色同点不能组合 / identical cards cannot be combined'
    const combo = playable(cards, st.table?.combo || null, st.rules)
    if (!combo) return st.table ? '压不过 / does not beat it' : '牌型不对 / not a valid combination'
    play(st, pid, cards, combo, ctx)
  }
  return null
}

export function pub(st) {
  const open = st.phase === 'handover' || st.phase === 'over'
  return {
    phase: st.phase, order: st.order, scores: st.scores, round: st.round, rounds: st.rounds, turn: st.turn, deadline: st.deadline, rules: st.rules, team: st.team,
    landlord: st.landlord, partners: open ? st.partners : st.shown, teamSize: partnerCap(st.order.length), calls: callsFor(st.order.length),
    called: st.called, bid: st.bid, bottom: st.landlord ? st.bottom : null, bottomCount: st.bottom.length, doubles: st.doubles, redouble: st.redouble,
    counts: Object.fromEntries(st.order.map((p) => [p, st.hands[p].length])), table: st.table, last: st.last, bombs: st.bombs,
    result: st.result, hands: open ? st.hands : null, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const lord = pid === st.landlord
  const rest = st.order.filter((p) => p !== st.landlord)
  const answered = rest.every((p) => st.doubles[p] !== undefined)
  return {
    hand: st.hands[pid], role: !st.landlord ? null : lord ? 'landlord' : st.partners.includes(pid) ? 'partner' : 'farmer',
    mine: st.turn === pid, canPass: st.phase === 'play' && st.turn === pid && !!st.table,
    askDouble: st.phase === 'double' && (lord ? answered && st.redouble === null && rest.some((p) => st.doubles[p]) : st.doubles[pid] === undefined),
  }
}

// computer player
export function botMove(st, pid) {
  if (!st.order.includes(pid)) return null
  const hand = st.hands[pid]
  const count = (r) => hand.filter((c) => rankOf(c) === r).length
  if (st.phase === 'bid' && st.turn === pid) {
    const power = hand.reduce((s, c) => s + (rankOf(c) >= 16 ? 3 : rankOf(c) === 15 ? 2 : rankOf(c) === 14 ? 0.5 : 0), 0) + [...new Set(hand.map(rankOf))].filter((r) => count(r) >= 4).length * 3
    const want = power >= 4 + 3 * st.rules.decks * 2 ? 3 : power >= 3 + 2 * st.rules.decks * 2 ? 2 : power >= 2 + st.rules.decks * 2 ? 1 : 0
    return { a: 'bid', v: want > st.bid.best ? want : 0 }
  }
  if (st.phase === 'call' && pid === st.landlord) {
    if (st.team === 'call') return { a: 'call', suits: defaultSuits(st) }
    return { a: 'team', ids: shuffle(st.order.filter((p) => p !== pid)).slice(0, partnerCap(st.order.length)) }
  }
  if (st.phase === 'double' && priv(st, pid).askDouble) return { a: 'double', v: false }
  if (st.phase !== 'play' || st.turn !== pid) return null
  const cur = st.table?.combo || null
  const list = options(hand, cur, st.rules)
  const whole = playable(hand, cur, st.rules)
  if (whole) return { a: 'play', cards: hand }
  if (!cur) return { a: 'play', cards: list[0] || [hand[hand.length - 1]] }
  // don't beat a team-mate; save bombs for when someone is nearly out
  const mine = (p) => p === st.landlord || st.partners.includes(p)
  const friend = mine(pid) === mine(st.table.by) && (st.order.length === 3 || st.shown.includes(st.table.by) || st.table.by === st.landlord)
  if (friend) return { a: 'pass' }
  const safe = list.filter((c) => !isBomb(playable(c, cur, st.rules)) && c.every((x) => count(rankOf(x)) < 4))
  if (safe.length) return { a: 'play', cards: safe[0] }
  if (list.length && st.hands[st.table.by].length <= 6) return { a: 'play', cards: list[0] }
  return { a: 'pass' }
}
