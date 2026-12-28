// 灯镇 Lantern Town: roll five goods dice, swap with friends out loud, build the town.
// Pure engine: the only clock is ctx.timer('t', ms), and everything in the state is plain JSON.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const TARGET = 15 // points that start the last round
export const ROUND_CAP = 18
export const STORE = 12 // goods one player can keep
export const OFFERS = 3 // offers a turn
export const ROAD = 5 // the first builder to this many paths gets ROAD_BONUS
export const ROAD_BONUS = 2
export const STALL = 3 // the village stall takes this many of one good for one of any
export const DICE = 5
export const HISTORY_ROUNDS = 3
export const T = { roll: 30000, dice: 30000, gold: 25000, build: 75000, answer: 30000 }
// Tables of 6 to 10 (2 to 5 play exactly as they always have): a lower goal and shorter clocks
export const BIG = 6
export const BIG_TARGET = 12
export const BIG_T = { roll: 20000, dice: 20000, gold: 15000, build: 45000, answer: 20000 }
export const targetFor = (players) => (players >= BIG ? BIG_TARGET : TARGET)
export const clocksFor = (players) => (players >= BIG ? BIG_T : T)
const clocks = (st) => clocksFor(st.order.length)

export const GOODS = ['wood', 'brick', 'rice', 'cloth', 'stone']
export const FACES = [...GOODS, 'gold']
export const GOOD = {
  wood: { zh: '木', en: 'Wood' },
  brick: { zh: '砖', en: 'Brick' },
  rice: { zh: '米', en: 'Rice' },
  cloth: { zh: '布', en: 'Cloth' },
  stone: { zh: '石', en: 'Stone' },
  gold: { zh: '金', en: 'Gold' },
}
export const BUILDS = {
  path: { zh: '石板路', en: 'Stone Path', cost: { wood: 1, brick: 1 }, pts: 1, zhd: `第一个铺到 ${ROAD} 条的人另得 ${ROAD_BONUS} 分`, end: `First to ${ROAD} paths gets +${ROAD_BONUS}` },
  house: { zh: '民居', en: 'House', cost: { wood: 1, brick: 1, rice: 1, cloth: 1 }, pts: 2, zhd: '石板路要比民居多才能盖（楼阁也算一座民居）', end: 'You need more paths than houses (a pavilion still counts as a house)' },
  pavilion: { zh: '楼阁', en: 'Pavilion', cost: { rice: 2, stone: 3 }, pts: 2, zhd: '把一座民居升级，再加 2 分（共 4 分）', end: 'Upgrades one house for 2 more points (4 in all)' },
  lantern: { zh: '花灯', en: 'Lantern', cost: { cloth: 1, stone: 1, rice: 1 }, pts: 1, zhd: '以后每回合多重掷 1 次（每人最多 2 盏）', end: '+1 re-roll every turn (2 lanterns at most)' },
  bridge: { zh: '石桥', en: 'Stone Bridge', cost: { stone: 2, wood: 2 }, pts: 3, zhd: '全镇的石桥只有“人数减 1”座，先到先得', end: 'Only (players - 1) bridges in the whole town: first come, first built' },
}
export const BUILD_KEYS = Object.keys(BUILDS)

const none = () => Object.fromEntries(GOODS.map((g) => [g, 0]))
export const total = (bag) => GOODS.reduce((a, g) => a + (bag[g] || 0), 0)
export const count = (list) => list.reduce((bag, g) => { if (GOODS.includes(g)) bag[g] = (bag[g] || 0) + 1; return bag }, {})
export const houses = (st, pid) => st.built[pid].house + st.built[pid].pavilion // a pavilion is still a house
export const bridgesLeft = (st) => st.order.length - 1 - st.order.reduce((a, p) => a + st.built[p].bridge, 0)
export function points(st, pid) {
  const b = st.built[pid]
  // b.house counts houses not yet upgraded; an upgraded one is worth the house plus the pavilion
  return b.path + b.house * 2 + b.pavilion * 4 + b.lantern + b.bridge * 3 + (st.road === pid ? ROAD_BONUS : 0)
}
export const missing = (bag, cost) => Object.fromEntries(Object.entries(cost).map(([g, n]) => [g, n - (bag[g] || 0)]).filter(([, n]) => n > 0))

// why this cannot be built right now (null = it can)
export function blocker(st, pid, k) {
  const b = st.built[pid]
  if (k === 'lantern' && b.lantern >= 2) return { why: 'max' }
  if (k === 'bridge' && bridgesLeft(st) <= 0) return { why: 'taken' }
  if (k === 'house' && b.path <= houses(st, pid)) return { why: 'paths', n: houses(st, pid) + 1 - b.path }
  if (k === 'pavilion' && b.house < 1) return { why: 'nohouse' }
  const short = missing(st.goods[pid], BUILDS[k].cost)
  return Object.keys(short).length ? { why: 'goods', short } : null
}

// lose goods over the limit, always from the biggest pile (ties: wood, brick, rice, cloth, stone)
export function overflow(bag) {
  const left = { ...bag }, lost = {}
  while (total(left) > STORE) {
    const g = GOODS.reduce((a, x) => (left[x] > left[a] ? x : a), GOODS[0])
    left[g]--; lost[g] = (lost[g] || 0) + 1
  }
  return lost
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-13), { seq: st.seq, k, pid, r: st.round, ...extra }] }
const note = (st, row) => { st.ledger = [...st.ledger, { r: st.round, ...row }].filter((x) => x.r >= st.round - HISTORY_ROUNDS) }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const face = () => FACES[Math.floor(Math.random() * FACES.length)]
const negate = (bag) => Object.fromEntries(Object.entries(bag).map(([g, n]) => [g, -n]))

// add and remove goods in one move, note why, then trim the store; returns what was thrown away
function change(st, pid, delta, row) {
  for (const g in delta) st.goods[pid][g] += delta[g]
  note(st, { p: pid, d: delta, ...row })
  const lost = overflow(st.goods[pid])
  if (Object.keys(lost).length) {
    for (const g in lost) st.goods[pid][g] -= lost[g]
    note(st, { p: pid, d: negate(lost), k: 'trim' })
  }
  return lost
}

export function create(ids, settings = {}, ctx) {
  const line = shuffle(ids)
  const st = {
    order: ids.slice(), line, after: shuffle(ids), seq: 0, events: [], ledger: [], round: 1, turnNo: 0, turn: line[0], phase: 'roll', dice: null, rollNo: 0, golds: [],
    rerolls: 0, haul: null, offer: null, offers: 0, tried: [], road: null, final: false, winner: null, deadline: null,
    goods: Object.fromEntries(ids.map((p) => [p, none()])),
    built: Object.fromEntries(ids.map((p) => [p, { path: 0, house: 0, pavilion: 0, lantern: 0, bridge: 0 }])),
  }
  startTurn(st, line[0], ctx)
  return st
}

function startTurn(st, pid, ctx) {
  Object.assign(st, { turn: pid, turnNo: st.turnNo + 1, phase: 'roll', dice: null, golds: [], rerolls: 1 + st.built[pid].lantern, offer: null, offers: 0, tried: [] })
  log(st, 'turn', pid)
  arm(st, ctx, clocks(st).roll)
}

function roll(st, ctx) {
  st.dice = Array.from({ length: DICE }, face)
  st.rollNo++
  st.haul = null
  st.phase = 'dice'
  log(st, 'roll', st.turn, { dice: st.dice.slice() })
  arm(st, ctx, clocks(st).dice)
}

function reroll(st, picked, ctx) {
  for (const i of picked) st.dice[i] = face()
  st.rerolls--
  st.rollNo++
  log(st, 'reroll', st.turn, { dice: st.dice.slice(), n: picked.length })
  if (st.rerolls > 0) arm(st, ctx, clocks(st).dice)
  else settle(st, ctx) // no re-rolls left: these dice are final
}

export const goldCount = (st) => (st.dice || []).filter((d) => d === 'gold').length
function settle(st, ctx) {
  if (goldCount(st) > st.golds.length) { st.phase = 'gold'; arm(st, ctx, clocks(st).gold) } else collect(st, ctx)
}

// the goods that three or more dice show as printed (gold does not count towards it)
export const shareGood = (dice) => GOODS.find((g) => dice.filter((d) => d === g).length >= 3) || null

function collect(st, ctx) {
  const pid = st.turn, got = count([...st.dice, ...st.golds]), share = shareGood(st.dice), lost = {}
  const keep = (p, x) => { if (Object.keys(x).length) lost[p] = x }
  keep(pid, change(st, pid, got, { k: 'roll' }))
  if (share) for (const p of st.order) if (p !== pid) keep(p, change(st, p, { [share]: 1 }, { k: 'share', by: pid }))
  st.haul = { by: pid, got, share, lost, golds: st.golds.slice() }
  log(st, 'haul', pid, { got, share, lost })
  st.phase = 'build'
  arm(st, ctx, clocks(st).build)
}

function build(st, pid, k) {
  const spec = BUILDS[k]
  change(st, pid, negate(spec.cost), { k: 'build', key: k, pts: spec.pts })
  st.built[pid][k]++
  if (k === 'pavilion') st.built[pid].house--
  log(st, 'build', pid, { key: k, pts: spec.pts })
  if (k === 'path' && !st.road && st.built[pid].path >= ROAD) {
    st.road = pid
    note(st, { p: pid, d: {}, k: 'road', pts: ROAD_BONUS })
    log(st, 'road', pid)
  }
  if (!st.final && points(st, pid) >= targetFor(st.order.length)) { st.final = true; log(st, 'final', pid) }
  // an offer the builder can no longer pay is taken down
  if (st.offer && st.goods[pid][st.offer.give] < st.offer.n) st.offer = null
}

// The turn order is drawn afresh every round (the next one a round early, so the screen can say who is next), so no
// seat is always first to the bridges and the long road. `order` is only the seating; `line` is this round's order.
export function nextUp(st) {
  const line = st.line || st.order, at = line.indexOf(st.turn)
  if (at < line.length - 1) return line[at + 1]
  return st.final || st.round >= ROUND_CAP ? null : (st.after || st.order)[0]
}

const better = (st, a, b) => points(st, b) - points(st, a)
  || (st.built[b].pavilion + st.built[b].bridge) - (st.built[a].pavilion + st.built[a].bridge)
  || total(st.goods[b]) - total(st.goods[a])
  || (st.line || st.order).indexOf(b) - (st.line || st.order).indexOf(a) // still level: later in this round's order

function finish(st, ctx) {
  st.winner = st.order.slice().sort((a, b) => better(st, a, b))[0]
  st.phase = 'over'
  st.offer = null
  log(st, 'win', st.winner)
  arm(st, ctx, null)
}

function endTurn(st, ctx) {
  st.offer = null
  const next = nextUp(st)
  if (!next) return finish(st, ctx)
  if (st.turn === (st.line || st.order).at(-1)) {
    st.round++
    st.line = st.after || st.order.slice()
    st.after = shuffle(st.order)
    st.ledger = st.ledger.filter((x) => x.r >= st.round - HISTORY_ROUNDS)
    log(st, 'draw', next)
  }
  startTurn(st, next, ctx)
}

// clock ran out, or the host skipped: play something sensible
function auto(st, ctx) {
  if (st.phase === 'roll') roll(st, ctx)
  else if (st.phase === 'dice') settle(st, ctx)
  else if (st.phase === 'gold') {
    while (st.golds.length < goldCount(st)) st.golds.push(bestGold(st, st.turn))
    collect(st, ctx)
  } else if (st.phase === 'build') {
    const pid = st.turn
    st.offer = null
    for (let k = bestBuild(st, pid); k; k = bestBuild(st, pid)) build(st, pid, k)
    endTurn(st, ctx)
  }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }
// a game restored from storage needs its clock again
export function resume(st, ctx) { if (st.deadline && st.phase !== 'over') ctx?.timer('t', Math.max(5000, st.deadline - Date.now())) }

const NOT_NOW = '现在不能这样做 / not now'
const isCount = (n) => n === 1 || n === 2 || n === 3

// what another player may do: answer the open offer
function answer(st, pid, msg) {
  const o = st.offer
  if (!o || msg.id !== o.id) return '这个换货请求已经没有了 / that offer is gone'
  const from = st.turn
  if (msg.a === 'no') {
    if (!o.no.includes(pid)) o.no.push(pid)
    if (o.no.length >= st.order.length - 1) { st.offer = null; log(st, 'refused', from) }
    return null
  }
  if (o.no.includes(pid)) return '你已经拒绝了这个请求 / you already said no'
  if (st.goods[pid][o.want] < o.m) return '你的货不够 / you do not have enough'
  const deal = { give: o.give, n: o.n, want: o.want, m: o.m }
  st.offer = null
  change(st, from, { [o.give]: -o.n, [o.want]: o.m }, { k: 'trade', with: pid })
  change(st, pid, { [o.want]: -o.m, [o.give]: o.n }, { k: 'trade', with: from })
  log(st, 'trade', pid, { with: from, ...deal })
  return null
}

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const a = msg.a
  if (a === 'accept' || a === 'no') return pid === st.turn ? '不能回应自己的请求 / not your own offer' : answer(st, pid, msg)
  if (!['roll', 'reroll', 'keep', 'gold', 'build', 'swap', 'offer', 'withdraw', 'end'].includes(a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'roll') {
    if (st.phase !== 'roll') return NOT_NOW
    roll(st, ctx)
  } else if (a === 'reroll') {
    if (st.phase !== 'dice' || st.rerolls <= 0) return '不能再重掷了 / no re-roll left'
    const picked = Array.isArray(msg.i) ? [...new Set(msg.i)].filter((i) => Number.isInteger(i) && i >= 0 && i < DICE) : []
    if (!picked.length) return '先点要重掷的骰子 / tap the dice to re-roll'
    reroll(st, picked, ctx)
  } else if (a === 'keep') {
    if (st.phase !== 'dice') return NOT_NOW
    settle(st, ctx)
  } else if (a === 'gold') {
    if (st.phase !== 'gold') return NOT_NOW
    if (!GOODS.includes(msg.g)) return '金只能变成木、砖、米、布、石 / pick one of the five goods'
    st.golds.push(msg.g)
    if (st.golds.length >= goldCount(st)) collect(st, ctx)
  } else {
    if (st.phase !== 'build') return NOT_NOW
    if (a === 'end') endTurn(st, ctx)
    else if (a === 'build') {
      if (!BUILD_KEYS.includes(msg.k) || blocker(st, pid, msg.k)) return '现在建不了 / cannot build that'
      build(st, pid, msg.k)
    } else if (a === 'swap') {
      const { give, want } = msg
      if (!GOODS.includes(give) || !GOODS.includes(want) || give === want) return '换货选错了 / pick two different goods'
      if (st.goods[pid][give] < STALL) return `要有 ${STALL} 个同样的货 / you need ${STALL} of one good`
      change(st, pid, { [give]: -STALL, [want]: 1 }, { k: 'swap' })
      log(st, 'swap', pid, { give, want })
      if (st.offer && st.goods[pid][st.offer.give] < st.offer.n) st.offer = null
    } else if (a === 'offer') {
      const { give, want, n, m } = msg
      if (!GOODS.includes(give) || !GOODS.includes(want) || give === want || !isCount(n) || !isCount(m)) return '换货请求不对 / bad offer'
      if (st.offers >= OFFERS) return `每回合最多发 ${OFFERS} 次 / ${OFFERS} offers a turn`
      if (st.goods[pid][give] < n) return '你的货不够 / you do not have enough'
      st.offers++
      st.offer = { id: `${st.turnNo}-${st.offers}`, give, n, want, m, no: [], at: Date.now() }
      st.tried.push(`${give}>${want}`)
      log(st, 'offer', pid, { give, n, want, m })
      arm(st, ctx, Math.max(clocks(st).answer, (st.deadline || 0) - Date.now())) // leave the others time to answer
    } else { // withdraw
      if (!st.offer) return '没有挂着的请求 / no offer to withdraw'
      st.offer = null
    }
  }
  return null
}

export function pub(st) {
  const pts = Object.fromEntries(st.order.map((p) => [p, points(st, p)]))
  return {
    phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, round: st.round, deadline: st.deadline, goods: st.goods, built: st.built,
    dice: st.dice, golds: st.golds, rollNo: st.rollNo, rerolls: st.rerolls, haul: st.haul, road: st.road, final: st.final, winner: st.winner,
    offer: st.offer && { id: st.offer.id, give: st.offer.give, n: st.offer.n, want: st.offer.want, m: st.offer.m, no: st.offer.no },
    offersLeft: OFFERS - st.offers, next: st.phase === 'over' ? null : nextUp(st), bridgesLeft: bridgesLeft(st), points: pts, scores: pts, events: st.events, ledger: st.ledger,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return {
    mine: st.turn === pid && st.phase !== 'over',
    blockers: Object.fromEntries(BUILD_KEYS.map((k) => [k, blocker(st, pid, k)])),
  }
}

// ---- computer player (also picks for a player whose clock ran out) ----
const WANT = { bridge: 3.6, pavilion: 2.4, house: 2.3, path: 1.3, lantern: 1.4 }
// what is still worth saving for, best first given the goods in `bag`
function targets(st, pid, bag) {
  return BUILD_KEYS.filter((k) => { const b = blocker(st, pid, k); return !b || b.why === 'goods' })
    .map((k) => {
      const short = total(missing(bag, BUILDS[k].cost))
      let w = WANT[k]
      if (k === 'lantern' && st.round <= 4) w += 0.6 // a re-roll pays off early
      if (k === 'path' && st.built[pid].path <= houses(st, pid)) w += 0.6 // the next house waits for it
      return { k, short, v: w / (1 + short) ** 1.5 }
    }).sort((a, b) => b.v - a.v)
}
// how good a store of goods is for this player
const value = (st, pid, bag) => targets(st, pid, bag).reduce((a, x, i) => a + x.v / (1 + i * 0.6), 0) + 0.04 * Math.min(STORE, total(bag))
const plus = (bag, delta) => {
  const b = { ...bag }
  for (const g in delta) b[g] += delta[g]
  const lost = overflow(b)
  for (const g in lost) b[g] -= lost[g]
  return b
}
const best = (list, score) => list.reduce((a, x) => { const v = score(x); return v > a.v ? { x, v } : a }, { x: null, v: -Infinity })

export function bestGold(st, pid) {
  // judge it on top of the goods already on the dice
  const bag = plus(st.goods[pid], count([...(st.dice || []), ...st.golds]))
  return best(GOODS, (g) => value(st, pid, plus(bag, { [g]: 1 }))).x
}
const ORDER = ['bridge', 'pavilion', 'house', 'lantern', 'path']
export function bestBuild(st, pid) {
  return ORDER.find((k) => !blocker(st, pid, k)) || null
}

// dice worth throwing again: the ones that bring nothing to the two nearest builds
function toss(st, pid) {
  const have = { ...st.goods[pid] }
  const goals = targets(st, pid, plus(have, count(st.dice))).slice(0, 3)
  const need = none()
  for (const { k } of goals) for (const g in BUILDS[k].cost) need[g] = Math.max(need[g], BUILDS[k].cost[g])
  for (const g of GOODS) need[g] = Math.max(0, need[g] - have[g])
  return st.dice.map((d, i) => {
    if (d === 'gold') return null
    if (need[d] > 0) { need[d]--; return null }
    return i
  }).filter((i) => i !== null)
}

function stallSwap(st, pid) {
  const bag = st.goods[pid], now = value(st, pid, bag)
  const moves = GOODS.filter((g) => bag[g] >= STALL).flatMap((give) => GOODS.filter((want) => want !== give).map((want) => ({ give, want })))
  const top = best(moves, (x) => value(st, pid, plus(bag, { [x.give]: -STALL, [x.want]: 1 })))
  if (!top.x) return null
  // worth it when it brings a build closer, or when the store is about to overflow anyway
  return top.v > now || (total(bag) >= STORE - 1 && top.v > now - 0.15) ? { a: 'swap', ...top.x } : null
}

function makeOffer(st, pid) {
  if (st.offers >= OFFERS || st.offer) return null
  const bag = st.goods[pid], now = value(st, pid, bag)
  const moves = []
  for (const give of GOODS) for (const want of GOODS) {
    if (give === want || st.tried.includes(`${give}>${want}`)) continue
    const n = bag[give] >= 4 ? 2 : 1
    if (bag[give] < n) continue
    // no use asking for something nobody else holds
    if (!st.order.some((p) => p !== pid && st.goods[p][want] >= 1)) continue
    moves.push({ give, n, want, m: 1 })
  }
  const top = best(moves, (x) => value(st, pid, plus(bag, { [x.give]: -x.n, [x.want]: x.m })))
  return top.x && top.v > now + 0.12 ? { a: 'offer', ...top.x } : null
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const o = st.offer
  if (pid !== st.turn) {
    if (!o || o.no.includes(pid)) return null
    const bag = st.goods[pid]
    // no help for someone about to win
    const good = bag[o.want] >= o.m && points(st, st.turn) < targetFor(st.order.length) - 3
      && value(st, pid, plus(bag, { [o.want]: -o.m, [o.give]: o.n })) > value(st, pid, bag) + 0.02
    if (!good) return { a: 'no', id: o.id }
    // give the people at the table a head start on an offer
    const humans = st.order.some((p) => p !== st.turn && !String(p).startsWith('bot-'))
    return humans && Date.now() - o.at < 6000 ? null : { a: 'accept', id: o.id }
  }
  if (st.phase === 'roll') return { a: 'roll' }
  if (st.phase === 'dice') {
    const i = toss(st, pid)
    return i.length && st.rerolls > 0 ? { a: 'reroll', i } : { a: 'keep' }
  }
  if (st.phase === 'gold') return { a: 'gold', g: bestGold(st, pid) }
  if (st.phase !== 'build') return null
  if (o) return Date.now() - o.at > 12000 ? { a: 'withdraw' } : null
  const k = bestBuild(st, pid)
  if (k) return { a: 'build', k }
  return makeOffer(st, pid) || stallSwap(st, pid) || { a: 'end' }
}
