// 妖灵夜市 Spirit Night Market: roll dice, shops pay out, buy one shop or landmark a turn; four landmarks wins.
export const defaults = { coins: 3 }
const T = { roll: 30000, reroll: 15000, buy: 45000 }
export const CAP = 70 // rounds after which the richest builder wins
export const STOCK = 6

// type: all = pays on anyone's roll, own = only your roll, take = the roller pays you, grab = your roll, everyone pays you
export const SHOPS = {
  candy: { zh: '麦田', en: 'Wheat Field', cost: 1, on: [1], type: 'all', pay: 1, produce: true },
  bun: { zh: '包子铺', en: 'Bakery', cost: 1, on: [2, 3], type: 'own', pay: 1, stall: true },
  tea: { zh: '茶摊', en: 'Cafe', cost: 2, on: [3], type: 'take', pay: 1, stall: true },
  lotus: { zh: '灵木林', en: 'Forest', cost: 3, on: [5], type: 'all', pay: 2, produce: true },
  puppet: { zh: '大戏场', en: 'Stadium', cost: 6, on: [6], type: 'grab', pay: 2, stock: 5, unique: true },
  relay: { zh: '传讯台', en: 'TV Station', cost: 4, on: [6], type: 'grab', pay: 1, stock: 5, unique: true },
  sugar: { zh: '乳酪坊', en: 'Cheese Works', cost: 5, on: [7], type: 'own', pay: 3, per: ['candy'] },
  jade: { zh: '灵矿', en: 'Mine', cost: 6, on: [9], type: 'all', pay: 5 },
  hotpot: { zh: '酒楼', en: 'Restaurant', cost: 3, on: [9, 10], type: 'take', pay: 2, stall: true },
  bazaar: { zh: '市集', en: 'Market', cost: 2, on: [11, 12], type: 'own', pay: 2, per: ['candy', 'lotus', 'jade'] },
}
export const MARKS = {
  station: { zh: '石桥', en: 'Bridge', cost: 4, zhd: '可以掷 2 颗骰子', end: 'You may roll 2 dice' },
  arch: { zh: '灵门', en: 'Spirit Gate', cost: 10, zhd: '你的小吃/商铺每张多收 1', end: 'Your stalls each earn +1' },
  stage: { zh: '茶楼', en: 'Tea House', cost: 16, zhd: '掷出对子再走一回合', end: 'Doubles give another turn' },
  tower: { zh: '钟楼', en: 'Bell Tower', cost: 22, zhd: '每回合可重掷一次', end: 'Re-roll once per turn' },
}
export const SHOP_KEYS = Object.keys(SHOPS)
export const MARK_KEYS = Object.keys(MARKS)
const isKey = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k)

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const die = () => 1 + Math.floor(Math.random() * 6)
export const has = (st, pid, mark) => st.marks[pid].includes(mark)

export function create(ids, settings = {}, ctx) {
  const coins = settings.coins === 8 ? 8 : 3
  const st = {
    order: ids.slice(), seq: 0, events: [], turnNo: 1, turn: ids[0], phase: 'roll', dice: null, rollNo: 0, flows: [], rerolled: false, winner: null, deadline: null,
    coins: Object.fromEntries(ids.map((p) => [p, coins])),
    shops: Object.fromEntries(ids.map((p) => [p, { candy: 1, bun: 1 }])),
    marks: Object.fromEntries(ids.map((p) => [p, []])),
    supply: Object.fromEntries(SHOP_KEYS.map((k) => [k, SHOPS[k].stock || STOCK])),
  }
  log(st, 'start')
  arm(st, ctx, T.roll)
  return st
}

// how much one player's copies of a shop earn when it fires
export function earn(st, pid, key) {
  const s = SHOPS[key], n = st.shops[pid][key] || 0
  if (!n) return 0
  const mult = s.per ? s.per.reduce((a, k) => a + (st.shops[pid][k] || 0), 0) : 1
  return n * (s.pay * mult + (s.stall && has(st, pid, 'arch') ? 1 : 0))
}

// all money movements for a roll of `sum` by `roller`; mutates coins and returns the list
export function settle(st, roller, sum) {
  const flows = []
  const move = (from, to, amt, k) => {
    const n = from ? Math.min(amt, st.coins[from]) : amt
    if (n <= 0) return
    if (from) st.coins[from] -= n
    st.coins[to] += n
    flows.push({ from, to, n, k })
  }
  const at = st.order.indexOf(roller), len = st.order.length
  const others = Array.from({ length: len - 1 }, (_, i) => st.order[(at - 1 - i + len * 2) % len]) // counter-clockwise from the roller
  const firing = (type) => SHOP_KEYS.filter((k) => SHOPS[k].type === type && SHOPS[k].on.includes(sum))
  for (const q of others) for (const k of firing('take')) move(roller, q, earn(st, q, k), k)
  for (const p of st.order) for (const k of firing('all')) move(null, p, earn(st, p, k), k)
  for (const k of firing('own')) move(null, roller, earn(st, roller, k), k)
  for (const k of firing('grab')) if (st.shops[roller][k]) for (const q of others) move(q, roller, SHOPS[k].pay, k)
  if (st.coins[roller] === 0) move(null, roller, 1, 'alms')
  return flows
}

function throwDice(st, n, ctx) {
  st.dice = Array.from({ length: n }, die)
  st.rollNo++
  st.flows = []
  log(st, 'roll', st.turn, { dice: st.dice })
  if (has(st, st.turn, 'tower') && !st.rerolled) { st.phase = 'reroll'; return arm(st, ctx, T.reroll) }
  resolve(st, ctx)
}
const total = (st) => (st.dice || []).reduce((a, b) => a + b, 0)
function resolve(st, ctx) {
  st.flows = settle(st, st.turn, total(st))
  log(st, 'pay', st.turn, { sum: total(st) })
  st.phase = 'buy'
  arm(st, ctx, T.buy)
}

export function canBuy(st, pid, key) {
  if (isKey(MARKS, key)) return !has(st, pid, key) && st.coins[pid] >= MARKS[key].cost
  if (!isKey(SHOPS, key)) return false
  const s = SHOPS[key]
  return st.supply[key] > 0 && st.coins[pid] >= s.cost && !(s.unique && st.shops[pid][key])
}

const rank = (st, a, b) => st.marks[b].length - st.marks[a].length || st.marks[b].reduce((s, k) => s + MARKS[k].cost, 0) - st.marks[a].reduce((s, k) => s + MARKS[k].cost, 0) || st.coins[b] - st.coins[a]
function finish(st, winner, ctx) {
  st.winner = winner; st.phase = 'over'
  log(st, 'win', winner)
  arm(st, ctx, null)
}

function endTurn(st, ctx) {
  const pid = st.turn
  if (st.marks[pid].length >= MARK_KEYS.length) return finish(st, pid, ctx)
  if (st.turnNo >= CAP * st.order.length) return finish(st, st.order.slice().sort((a, b) => rank(st, a, b))[0], ctx)
  const again = has(st, pid, 'stage') && st.dice?.length === 2 && st.dice[0] === st.dice[1]
  if (!again) st.turn = st.order[(st.order.indexOf(pid) + 1) % st.order.length]
  else log(st, 'again', pid)
  st.turnNo++; st.phase = 'roll'; st.rerolled = false
  arm(st, ctx, T.roll)
}

function buy(st, pid, key, ctx) {
  if (isKey(MARKS, key)) {
    st.coins[pid] -= MARKS[key].cost
    st.marks[pid] = [...st.marks[pid], key]
    log(st, 'mark', pid, { key })
  } else {
    st.coins[pid] -= SHOPS[key].cost
    st.shops[pid][key] = (st.shops[pid][key] || 0) + 1
    st.supply[key]--
    log(st, 'buy', pid, { key })
  }
  endTurn(st, ctx)
}

// clock ran out, or the host skipped
function auto(st, ctx) {
  if (st.phase === 'roll') throwDice(st, 1, ctx)
  else if (st.phase === 'reroll') resolve(st, ctx)
  else if (st.phase === 'buy') endTurn(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const a = msg.a
  if (!['roll', 'keep', 'reroll', 'buy', 'pass'].includes(a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'roll' || a === 'reroll') {
    if (st.phase !== (a === 'roll' ? 'roll' : 'reroll')) return '现在不能掷骰子 / cannot roll now'
    const n = msg.n === undefined ? 1 : msg.n
    if (n !== 1 && n !== 2) return '只能掷 1 或 2 颗 / roll 1 or 2 dice'
    if (n === 2 && !has(st, pid, 'station')) return '先建石桥才能掷 2 颗 / build the Bridge first'
    if (a === 'reroll') st.rerolled = true
    throwDice(st, n, ctx)
  } else if (a === 'keep') {
    if (st.phase !== 'reroll') return '现在不能这样做 / not now'
    resolve(st, ctx)
  } else {
    if (st.phase !== 'buy') return '现在不能购买 / cannot buy now'
    if (a === 'pass') { endTurn(st, ctx); return null }
    if (!canBuy(st, pid, msg.k)) return '买不了 / cannot buy that'
    buy(st, pid, msg.k, ctx)
  }
  return null
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, deadline: st.deadline, coins: st.coins, shops: st.shops, marks: st.marks, supply: st.supply,
    dice: st.dice, rollNo: st.rollNo, flows: st.flows, winner: st.winner, events: st.events,
    scores: Object.fromEntries(st.order.map((p) => [p, st.marks[p].length * 10 + (st.winner === p ? 5 : 0)])),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  return {
    mine, canTwo: has(st, pid, 'station'),
    buyable: mine && st.phase === 'buy' ? [...MARK_KEYS, ...SHOP_KEYS].filter((k) => canBuy(st, pid, k)) : [],
  }
}

// ---- computer player ----
const ODDS = { 1: [0, 6, 6, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0].map((x) => x / 36), 2: [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((x) => x / 36) }
const chance = (key, n) => SHOPS[key].on.reduce((a, v) => a + ODDS[n][v], 0)
// expected coins over one full lap if the player rolls n dice
function value(st, pid, key, n) {
  const s = SHOPS[key], per = s.per ? s.per.reduce((a, k) => a + (st.shops[pid][k] || 0), 0) : 1
  const gain = s.pay * per, p = chance(key, n), foes = st.order.length - 1
  if (s.type === 'all') return gain * p * st.order.length
  if (s.type === 'take') return gain * p * foes
  if (s.type === 'grab') return gain * p * foes
  return gain * p
}
const bestDice = (st, pid) => {
  if (!has(st, pid, 'station')) return 1
  const sum = (n) => SHOP_KEYS.reduce((a, k) => a + (st.shops[pid][k] || 0) * (SHOPS[k].type === 'take' ? 0 : value(st, pid, k, n)), 0)
  return sum(2) > sum(1) ? 2 : 1
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.turn !== pid || st.phase === 'over') return null
  if (st.phase === 'roll') return { a: 'roll', n: bestDice(st, pid) }
  if (st.phase === 'reroll') {
    const sum = total(st)
    const useful = SHOP_KEYS.some((k) => st.shops[pid][k] && SHOPS[k].type !== 'take' && SHOPS[k].on.includes(sum) && earn(st, pid, k) >= 3)
    return useful ? { a: 'keep' } : { a: 'reroll', n: bestDice(st, pid) }
  }
  if (st.phase !== 'buy') return null
  const mark = MARK_KEYS.find((k) => canBuy(st, pid, k))
  if (mark) return { a: 'buy', k: mark }
  const count = SHOP_KEYS.reduce((a, k) => a + (st.shops[pid][k] || 0), 0)
  if (count >= 11 || (count >= 6 && Math.random() < 0.45)) return { a: 'pass' } // save up for a landmark
  const n = has(st, pid, 'station') ? 2 : 1
  const scored = SHOP_KEYS.filter((k) => canBuy(st, pid, k))
    .map((k) => [k, (value(st, pid, k, n) / (SHOPS[k].cost + 1)) * (1 + Math.random()) / (1 + (st.shops[pid][k] || 0) * 0.3)])
    .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])
  return scored.length ? { a: 'buy', k: scored[0][0] } : { a: 'pass' }
}
