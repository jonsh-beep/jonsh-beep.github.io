// 御剑航线 / Sword Routes: collect travel cards, open flying-sword routes, finish secret tickets.
import { shuffle } from '../../poker/engine'
import { CITIES, COLORS, WILD, ROUTES, POINTS, TICKETS, shortest } from './map'

export const defaults = { pieces: 22 }
export const PIECES = [16, 22, 30]
export const LOW = 2 // this few swords left starts the last round
export const BONUS = 10 // longest unbroken path
export const MAX_TURNS = 400 // safety net so a game can never run forever
const T = { setup: 60000, turn: 45000, second: 30000, tickets: 60000 }
const CARDS = [...COLORS, WILD]

export const totalCards = (hand) => CARDS.reduce((s, c) => s + (hand[c] || 0), 0)
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

// ---- the card deck ----
function drawCard(st) {
  if (!st.deck.length && st.discard.length) { st.deck = shuffle(st.discard); st.discard = [] }
  return st.deck.pop() ?? null
}
// keep five cards face up; three or more wilds there are swept away
function refill(st) {
  for (let attempt = 0; ; attempt++) {
    st.market = st.market.map((c) => c ?? drawCard(st))
    if (attempt >= 3 || st.market.filter((c) => c === WILD).length < 3) return
    if ([...st.deck, ...st.discard, ...st.market].filter((c) => c && c !== WILD).length < 3) return
    st.discard.push(...st.market.filter(Boolean))
    st.market = [null, null, null, null, null]
  }
}
const canBlind = (st) => st.deck.length + st.discard.length > 0
const canDraw = (st) => canBlind(st) || st.market.some(Boolean)
const canSecond = (st) => canBlind(st) || st.market.some((c) => c && c !== WILD)

// ---- routes ----
export function routeOpen(st, pid, i) {
  const r = ROUTES[i]
  if (!r || st.claimed[i] || st.pieces[pid] < r.len) return false
  if (r.twin === null) return true
  const other = st.claimed[r.twin]
  // one player never owns both lanes; with 2-3 players the second lane closes altogether
  return !other || (other !== pid && st.order.length > 3)
}
export function payOptions(hand, route) {
  const wild = hand[WILD] || 0
  const list = (route.color === 'gray' ? COLORS : [route.color]).filter((c) => hand[c] > 0 && hand[c] + wild >= route.len)
  if (wild >= route.len) list.push(WILD)
  return list
}
const claimsFor = (st, pid) => ROUTES.map((r, i) => (routeOpen(st, pid, i) ? { r: i, colors: payOptions(st.hands[pid], r) } : null)).filter((x) => x && x.colors.length)
const mustPass = (st, pid) => !canDraw(st) && !st.tdeck.length && !claimsFor(st, pid).length

const ownRoutes = (st, pid) => ROUTES.map((_, i) => i).filter((i) => st.claimed[i] === pid)
export function connected(routes, a, b) {
  const seen = new Set([a]), stack = [a]
  while (stack.length) {
    const at = stack.pop()
    for (const i of routes) {
      const r = ROUTES[i]
      const to = r.a === at ? r.b : r.b === at ? r.a : null
      if (to !== null && !seen.has(to)) { seen.add(to); stack.push(to) }
    }
  }
  return seen.has(b)
}
// longest path that uses each route at most once (landmarks may repeat)
export function longestPath(routes) {
  let best = { len: 0, routes: [] }
  const used = []
  const walk = (at, len) => {
    if (len > best.len) best = { len, routes: used.slice() }
    for (const i of routes) {
      const r = ROUTES[i]
      if (used.includes(i) || (r.a !== at && r.b !== at)) continue
      used.push(i)
      walk(r.a === at ? r.b : r.a, len + r.len)
      used.pop()
    }
  }
  for (const c of new Set(routes.flatMap((i) => [ROUTES[i].a, ROUTES[i].b]))) walk(c, 0)
  return best
}

export function create(ids, { pieces = 22 } = {}, ctx) {
  const start = PIECES.includes(pieces) ? pieces : 22
  const each = (fn) => Object.fromEntries(ids.map((i) => [i, fn()]))
  const st = {
    order: ids.slice(), start, pieces: each(() => start), hands: each(() => Object.fromEntries(CARDS.map((c) => [c, 0]))), tickets: each(() => []),
    deck: shuffle([...COLORS.flatMap((c) => Array(12).fill(c)), ...Array(14).fill(WILD)]), discard: [], market: [null, null, null, null, null],
    tdeck: shuffle(TICKETS.map((_, i) => i)), pending: {}, claimed: {}, scores: each(() => 0),
    phase: 'tickets', turn: null, turnNo: 0, drawn: 0, last: null, passes: 0, result: null, seq: 0, events: [],
  }
  for (const p of ids) {
    for (let k = 0; k < 4; k++) st.hands[p][drawCard(st)]++
    st.pending[p] = st.tdeck.splice(0, 3)
  }
  refill(st)
  log(st, 'start')
  arm(st, ctx, T.setup)
  return st
}

function finish(st, ctx) {
  const result = {}
  for (const p of st.order) {
    const own = ownRoutes(st, p)
    const tickets = st.tickets[p].map((id) => ({ id, done: connected(own, TICKETS[id].a, TICKETS[id].b) }))
    const sum = tickets.reduce((s, x) => s + (x.done ? 1 : -1) * TICKETS[x.id].v, 0)
    const path = longestPath(own)
    result[p] = { routes: st.scores[p], tickets, ticketSum: sum, longest: path.len, path: path.routes }
  }
  const max = Math.max(...st.order.map((p) => result[p].longest))
  for (const p of st.order) {
    const r = result[p]
    r.bonus = max > 0 && r.longest === max ? BONUS : 0
    r.total = r.routes + r.ticketSum + r.bonus
    st.scores[p] = r.total
  }
  Object.assign(st, { result, phase: 'over', turn: null, drawn: 0, pending: {} })
  log(st, 'over')
  arm(st, ctx, null)
}

function startPlay(st, ctx) {
  st.phase = 'play'; st.turn = st.order[0]; st.turnNo = 1
  log(st, 'turn', st.turn)
  arm(st, ctx, T.turn)
}
function endTurn(st, ctx) {
  st.drawn = 0
  const n = st.order.length
  if (st.last) {
    st.last = { ...st.last, left: st.last.left - 1 }
    if (st.last.left <= 0) return finish(st, ctx)
  } else if (st.pieces[st.turn] <= LOW || !ROUTES.some((_, i) => st.order.some((p) => routeOpen(st, p, i)))) {
    st.last = { by: st.turn, left: n }
    log(st, 'last', st.turn)
  }
  st.turnNo++
  if (st.turnNo > MAX_TURNS) return finish(st, ctx)
  st.turn = st.order[(st.order.indexOf(st.turn) + 1) % n]
  log(st, 'turn', st.turn)
  arm(st, ctx, T.turn)
}

function keep(st, pid, ids, ctx) {
  st.tickets[pid] = [...st.tickets[pid], ...ids]
  st.tdeck.push(...st.pending[pid].filter((t) => !ids.includes(t))) // the rest go to the bottom
  delete st.pending[pid]
  log(st, 'keep', pid, { n: ids.length })
  if (st.phase === 'tickets') { if (!Object.keys(st.pending).length) startPlay(st, ctx) } else { st.passes = 0; endTurn(st, ctx) }
}
const minKeep = (st, pid) => Math.min(st.phase === 'tickets' ? 2 : 1, st.pending[pid]?.length || 0)

function takeCard(st, pid, i, ctx) {
  const card = i < 0 ? drawCard(st) : st.market[i]
  if (i >= 0) { st.market[i] = null; refill(st) }
  st.hands[pid][card]++
  st.passes = 0
  log(st, 'draw', pid, { card: i < 0 ? null : card }) // a blind card stays secret
  if ((i >= 0 && card === WILD) || st.drawn === 1) return endTurn(st, ctx)
  st.drawn = 1
  if (!canSecond(st)) return endTurn(st, ctx)
  arm(st, ctx, T.second)
}

function claim(st, pid, i, color, ctx) {
  const r = ROUTES[i], hand = st.hands[pid]
  const plain = color === WILD ? 0 : Math.min(r.len, hand[color])
  const wild = r.len - plain
  if (plain) hand[color] -= plain
  hand[WILD] -= wild
  st.discard.push(...Array(plain).fill(color), ...Array(wild).fill(WILD))
  refill(st)
  st.claimed[i] = pid
  st.pieces[pid] -= r.len
  st.scores[pid] += POINTS[r.len]
  st.passes = 0
  log(st, 'claim', pid, { r: i })
  endTurn(st, ctx)
}

function drawTickets(st, pid, ctx) {
  st.pending[pid] = st.tdeck.splice(0, 3)
  log(st, 'tickets', pid)
  arm(st, ctx, T.tickets)
}

// the cheapest tickets of an offer, for timeouts
const easiest = (st, pid, n) => [...st.pending[pid]].sort((a, b) => TICKETS[a].v - TICKETS[b].v).slice(0, n)

// what happens when the clock runs out (or the host skips)
function auto(st, ctx) {
  if (st.phase === 'tickets') {
    for (const p of Object.keys(st.pending)) keep(st, p, easiest(st, p, minKeep(st, p)), ctx)
    return
  }
  if (st.phase !== 'play') return
  const p = st.turn
  if (st.pending[p]) return keep(st, p, easiest(st, p, 1), ctx)
  if (st.drawn || canDraw(st)) {
    while (st.phase === 'play' && st.turn === p) {
      let i = canBlind(st) ? -1 : st.market.findIndex((c) => c && c !== WILD)
      if (i < 0 && !canBlind(st)) i = st.market.findIndex(Boolean)
      takeCard(st, p, i, ctx)
    }
    return
  }
  const list = claimsFor(st, p).sort((a, b) => ROUTES[b.r].len - ROUTES[a.r].len)
  if (list.length) return claim(st, p, list[0].r, list[0].colors[0], ctx)
  if (st.tdeck.length) { drawTickets(st, p, ctx); return keep(st, p, easiest(st, p, 1), ctx) }
  pass(st, ctx)
}
function pass(st, ctx) {
  log(st, 'pass', st.turn)
  st.passes++
  if (st.passes >= st.order.length) return finish(st, ctx)
  endTurn(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (msg.a === 'keep') {
    const offered = st.pending[pid]
    if (!offered) return '没有要选的秘券 / no tickets to choose'
    const ids = [...new Set(Array.isArray(msg.ids) ? msg.ids : [])].filter((t) => offered.includes(t))
    if (ids.length < minKeep(st, pid)) return `至少留 ${minKeep(st, pid)} 张 / keep at least ${minKeep(st, pid)}`
    keep(st, pid, ids, ctx)
    return null
  }
  if (!['draw', 'claim', 'tickets', 'pass'].includes(msg.a)) return null
  if (st.phase !== 'play' || pid !== st.turn) return 'not your turn'
  if (st.pending[pid]) return '先选秘券 / choose your tickets first'
  if (msg.a === 'draw') {
    const i = msg.i
    if (i !== -1 && !(Number.isInteger(i) && i >= 0 && i < 5)) return '没有这张牌 / no such card'
    if (i === -1 ? !canBlind(st) : !st.market[i]) return '没有牌可抽 / nothing to draw'
    if (i >= 0 && st.drawn && st.market[i] === WILD) return '第二张不能拿虹牌 / no wild as your second card'
    takeCard(st, pid, i, ctx)
  } else if (st.drawn) {
    return '已经抽牌了，再抽一张 / finish drawing first'
  } else if (msg.a === 'claim') {
    const i = msg.r
    if (!Number.isInteger(i) || !routeOpen(st, pid, i)) return '这条航线不能开 / that route is closed'
    if (!payOptions(st.hands[pid], ROUTES[i]).includes(msg.color)) return '牌不够 / not enough cards'
    claim(st, pid, i, msg.color, ctx)
  } else if (msg.a === 'tickets') {
    if (!st.tdeck.length) return '秘券抽完了 / no tickets left'
    drawTickets(st, pid, ctx)
  } else {
    if (!mustPass(st, pid)) return '还有可做的事 / you can still act'
    pass(st, ctx)
  }
  return null
}

export function pub(st) {
  const n = (fn) => Object.fromEntries(st.order.map((p) => [p, fn(p)]))
  return {
    phase: st.phase, order: st.order, scores: st.scores, turn: st.turn, turnNo: st.turnNo, deadline: st.deadline, start: st.start, pieces: st.pieces,
    cards: n((p) => totalCards(st.hands[p])), ticketCounts: n((p) => st.tickets[p].length), market: st.market, deckN: st.deck.length + st.discard.length,
    ticketsLeft: st.tdeck.length, claimed: st.claimed, drawn: st.drawn, picking: Object.keys(st.pending), last: st.last, events: st.events, result: st.result,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const own = ownRoutes(st, pid)
  const mine = st.turn === pid && st.phase === 'play'
  const pending = st.pending[pid] || null
  const free = mine && !pending && !st.drawn
  return {
    hand: st.hands[pid], tickets: st.tickets[pid].map((id) => ({ id, done: connected(own, TICKETS[id].a, TICKETS[id].b) })),
    pending, minKeep: minKeep(st, pid), mine, drawn: mine ? st.drawn : 0, canBlind: canBlind(st), canTickets: st.tdeck.length > 0,
    claims: free ? claimsFor(st, pid) : [], mustPass: free && mustPass(st, pid),
  }
}

// ---- computer player ----
// cheapest route set for a ticket: own routes are free, `planned` ones nearly free, rivals' are walls
function plan(st, pid, id, planned = new Set()) {
  const t = TICKETS[id]
  return shortest(t.a, t.b, (i) => (st.claimed[i] === pid ? 0 : routeOpen(st, pid, i) ? ROUTES[i].len * (planned.has(i) ? 0.3 : 1) : Infinity))
}
const unclaimed = (st, pid, p) => p.routes.filter((i) => st.claimed[i] !== pid)
const lengthOf = (list) => list.reduce((s, i) => s + ROUTES[i].len, 0)

function botKeep(st, pid) {
  const min = minKeep(st, pid)
  const planned = new Set(), ids = []
  const cost = (id) => { const p = plan(st, pid, id, planned); return p.cost === Infinity ? 999 : lengthOf(unclaimed(st, pid, p).filter((i) => !planned.has(i))) }
  const left = [...st.pending[pid]]
  while (left.length) {
    left.sort((a, b) => cost(a) - TICKETS[a].v * 0.3 - (cost(b) - TICKETS[b].v * 0.3))
    const id = left[0], extra = cost(id)
    if (ids.length >= min && !(extra <= 3 && lengthOf([...planned]) + extra <= st.pieces[pid] * 0.7)) break
    left.shift(); ids.push(id)
    for (const i of unclaimed(st, pid, plan(st, pid, id, planned))) planned.add(i)
  }
  return ids
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (st.pending[pid]) return { a: 'keep', ids: botKeep(st, pid) }
  if (st.phase !== 'play' || st.turn !== pid) return null
  const hand = st.hands[pid], own = ownRoutes(st, pid)

  const want = new Set() // routes still needed for unfinished tickets
  const open = st.tickets[pid].filter((id) => !connected(own, TICKETS[id].a, TICKETS[id].b)).sort((a, b) => TICKETS[b].v - TICKETS[a].v)
  for (const id of open) {
    const p = plan(st, pid, id, want)
    if (p.cost === Infinity) continue
    const extra = unclaimed(st, pid, p)
    if (lengthOf([...new Set([...want, ...extra])]) <= st.pieces[pid]) extra.forEach((i) => want.add(i))
  }
  const claims = st.drawn ? [] : claimsFor(st, pid).sort((a, b) => ROUTES[b.r].len - ROUTES[a.r].len)
  const pay = ({ r, colors }) => {
    const needed = new Set([...want].filter((i) => i !== r).map((i) => ROUTES[i].color))
    const score = (c) => (c === WILD ? -99 : Math.min(hand[c], ROUTES[r].len) * 10 - (needed.has(c) ? 25 : 0) - hand[c])
    return { a: 'claim', r, color: colors.reduce((a, b) => (score(b) > score(a) ? b : a)) }
  }
  const held = totalCards(hand)
  if (!st.drawn) {
    const wanted = claims.find((c) => want.has(c.r))
    if (wanted) return pay(wanted)
    if (!want.size) {
      if (!open.length && st.pieces[pid] >= 10 && st.tickets[pid].length < 4 && st.tdeck.length && Math.random() < 0.25) return { a: 'tickets' }
      const good = claims.find((c) => ROUTES[c.r].len >= 3 || held >= 8 || st.pieces[pid] <= 5 || st.last)
      if (good) return pay(good)
    } else if (claims.length && (held >= 16 || st.last)) return pay(claims[0])
  }

  // draw: a colour we are collecting, else a wild, else blind
  const most = COLORS.reduce((a, b) => (hand[b] > hand[a] ? b : a))
  const colours = new Set([...want].map((i) => (ROUTES[i].color === 'gray' ? most : ROUTES[i].color)))
  if (!colours.size) colours.add(most)
  let i = st.market.findIndex((c) => c && c !== WILD && colours.has(c))
  if (i < 0 && !st.drawn && want.size && Math.random() < 0.5) i = st.market.indexOf(WILD)
  if (i >= 0) return { a: 'draw', i }
  if (canBlind(st)) return { a: 'draw', i: -1 }
  i = st.market.findIndex((c) => c && c !== WILD)
  if (i < 0 && !st.drawn) i = st.market.findIndex(Boolean)
  if (i >= 0) return { a: 'draw', i }
  if (claims.length) return pay(claims[0])
  if (st.tdeck.length) return { a: 'tickets' }
  return { a: 'pass' }
}

export { CITIES, ROUTES, TICKETS }
