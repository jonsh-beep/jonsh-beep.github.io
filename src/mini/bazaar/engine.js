// 流动夜市 Travelling Night Market: a shared row of stalls that keeps changing and five landmarks drawn anew each game.
// Three quick opening buys, then roll one or two dice, stalls pay out, buy one thing. First to build three landmarks wins.
// State is plain JSON; the two decks stay inside the state and never leave through pub/priv.
// A third landmark does not end the game on the spot: the round is played out, so everybody gets the same turns.
// The turn order: `order` is only the seating, `line` is this round's order. The opening is drawn once, runs backwards the
// second time and is drawn again the third; round one goes in the first draw's order; after that every round is drawn afresh.
// Whoever picks first is so also first to start with nothing earned from the others, which evens the two out.
export const defaults = {}

export const START_COINS = 5
export const SETUP_ROUNDS = 3
export const ROUND_CAP = 25
export const WIN = 3 // landmarks needed
export const ROW = 5 // different stalls on show in each half of the row
export const COPIES = 12 // cards of each stall in its deck
export const HISTORY_ROUNDS = 3
export const PITY = 1 // your own roll brought you nothing
export const LOTUS_COINS = 2
export const KITE_COINS = 1
export const T = { setup: 30000, roll: 25000, reroll: 15000, buy: 45000 }
// Tables of 6 to 10 (2 to 5 play exactly as they always have): bigger decks and shorter clocks
export const BIG = 6
export const BIG_T = { setup: 20000, roll: 18000, reroll: 12000, buy: 30000 }
export const isBig = (st) => st.order.length >= BIG
export const clocks = (st) => (isBig(st) ? BIG_T : T)
export const copiesFor = (players) => (players >= BIG ? Math.ceil((COPIES * players) / 5) : COPIES)

// type: all = blue, pays on anyone's roll; own = green, your roll only; take = red, the roller pays you;
// grab = purple, your roll only, every rival pays you (one per player)
export const STALLS = {
  skewer: { zh: '糖葫芦摊', en: 'Candied Haw Cart', set: 'low', type: 'all', on: [1], cost: 1, pay: 1 },
  squid: { zh: '烤鱿鱼摊', en: 'Grilled Squid Stall', set: 'low', type: 'own', on: [2, 3], cost: 2, pay: 2 },
  tofu: { zh: '臭豆腐车', en: 'Stinky Tofu Cart', set: 'low', type: 'take', on: [3], cost: 2, pay: 2 },
  jelly: { zh: '凉粉摊', en: 'Cool Jelly Stall', set: 'low', type: 'all', on: [4], cost: 2, pay: 2 },
  sugarart: { zh: '糖画摊', en: 'Sugar Painting Stall', set: 'low', type: 'own', on: [5, 6], cost: 3, pay: 4 },
  ringtoss: { zh: '套圈摊', en: 'Ring Toss', set: 'low', type: 'grab', on: [6], cost: 4, pay: 3 },
  masks: { zh: '面具铺', en: 'Mask Shop', set: 'high', type: 'all', on: [7], cost: 3, pay: 3 },
  shadowplay: { zh: '皮影戏台', en: 'Shadow Puppet Stage', set: 'high', type: 'grab', on: [8], cost: 4, pay: 5 },
  umbrella: { zh: '油纸伞铺', en: 'Paper Umbrella Shop', set: 'high', type: 'own', on: [7, 8], cost: 4, pay: 8 },
  herbs: { zh: '药膳炉', en: 'Herbal Stew Pot', set: 'high', type: 'take', on: [9, 10], cost: 3, pay: 5 },
  silver: { zh: '银器铺', en: 'Silversmith', set: 'high', type: 'all', on: [9, 10], cost: 5, pay: 5 },
  story: { zh: '说书棚', en: 'Storyteller Tent', set: 'high', type: 'own', on: [10, 11, 12], cost: 3, pay: 9 },
}
export const STALL_KEYS = Object.keys(STALLS)

// tier sets the price: the price of a landmark depends on how many you already have
export const TIERS = { 1: [12, 18, 26], 2: [15, 22, 30], 3: [18, 26, 34] }
export const LANDMARKS = {
  ferry: { zh: '渡船码头', en: 'Ferry Pier', tier: 2, zhd: '你的每座蓝摊每次多收 1 铜钱', end: 'Your blue stalls earn 1 more each' },
  bellhall: { zh: '钟楼', en: 'Bell Tower', tier: 3, zhd: '自己回合掷完后，可以重掷一次', end: 'Reroll once on your turn' },
  lotuspond: { zh: '荷花池', en: 'Lotus Pond', tier: 1, zhd: `自己回合什么都不买，就领 ${LOTUS_COINS} 铜钱`, end: `Buy nothing on your turn: take ${LOTUS_COINS}` },
  teahouse: { zh: '望月茶楼', en: 'Moon-view Tea House', tier: 2, zhd: '你的每座红摊每次多收 1 铜钱', end: 'Your red stalls take 1 more each' },
  stage: { zh: '大戏台', en: 'Grand Opera Stage', tier: 2, zhd: '你的每座绿摊每次多收 1 铜钱', end: 'Your green stalls earn 1 more each' },
  shrine: { zh: '土地庙', en: 'Earth God Shrine', tier: 1, zhd: '红摊、紫摊向你收钱时，每一笔少付 1 铜钱', end: 'Red and purple stalls take 1 less from you' },
  kite: { zh: '风筝台', en: 'Kite Terrace', tier: 2, zhd: `你的每个回合开始时先领 ${KITE_COINS} 铜钱`, end: `Take ${KITE_COINS} coin as your turn starts` },
}
export const LANDMARK_KEYS = Object.keys(LANDMARKS)
const BOOST = { all: 'ferry', own: 'stage', take: 'teahouse' }

// ---- small helpers (they work on the state and on pub alike) ----
export const has = (st, pid, mark) => st.marks[pid].includes(mark)
export const total = (st) => (st.dice || []).reduce((a, b) => a + b, 0)
export const isDouble = (st) => st.dice?.length === 2 && st.dice[0] === st.dice[1]
// somebody has all their landmarks: this is the last round
export const lastRound = (st) => st.order.some((p) => st.marks[p].length >= WIN)
export const landmarkPrice = (st, pid, key) => TIERS[LANDMARKS[key].tier][Math.min(st.marks[pid].length, WIN - 1)]
export const priceOf = (st, pid, key) => (LANDMARK_KEYS.includes(key) ? landmarkPrice(st, pid, key) : STALLS[key].cost)
export const inRow = (st, key) => !!STALL_KEYS.includes(key) && (st.row[STALLS[key].set][key] || 0) > 0
// stalls on show in one half, smallest number first
export const rowKeys = (st, set) => STALL_KEYS.filter((k) => STALLS[k].set === set && st.row[set][k] > 0).sort((a, b) => STALLS[a].on[0] - STALLS[b].on[0])
// why this player cannot buy this right now (ignoring whose turn it is), or null if they can
export function blocked(st, pid, key) {
  if (typeof key !== 'string') return 'gone'
  if (LANDMARK_KEYS.includes(key)) {
    if (!st.landmarks.includes(key)) return 'gone'
    if (has(st, pid, key)) return 'owned'
    if (st.phase === 'setup') return 'setup'
  } else {
    if (!inRow(st, key)) return 'gone'
    if (STALLS[key].type === 'grab' && st.stalls[pid][key]) return 'one'
  }
  return st.coins[pid] < priceOf(st, pid, key) ? 'money' : null
}
export const canBuy = (st, pid, key) => blocked(st, pid, key) === null

// how much one copy of a stall earns its owner when it fires
export const unitPay = (st, pid, key) => STALLS[key].pay + (BOOST[STALLS[key].type] && has(st, pid, BOOST[STALLS[key].type]) ? 1 : 0)

// all coin movements for a roll of `sum` by `roller`; mutates coins and returns the list
export function settle(st, roller, sum) {
  const flows = []
  const at = st.order.indexOf(roller), len = st.order.length
  const others = Array.from({ length: len - 1 }, (_, i) => st.order[(at - 1 - i + len) % len]) // backwards from the roller
  const firing = (type) => STALL_KEYS.filter((k) => STALLS[k].type === type && STALLS[k].on.includes(sum))
  let income = 0
  const give = (to, k, n, count) => {
    st.coins[to] += n
    if (to === roller) income += n
    flows.push({ from: null, to, n, k, count })
  }
  // a rival's stall takes coins: the shrine softens it, and nobody goes below zero
  const takeFrom = (from, to, want, k, count) => {
    const saved = has(st, from, 'shrine') ? Math.min(1, want) : 0
    const n = Math.min(want - saved, st.coins[from])
    if (n <= 0 && !saved) return
    st.coins[from] -= n
    st.coins[to] += n
    if (to === roller) income += n
    flows.push({ from, to, n, k, count, ...(saved ? { shrine: true } : {}) })
  }
  // 1. red, out of the roller's purse
  for (const q of others) for (const k of firing('take')) {
    const c = st.stalls[q][k] || 0
    if (c) takeFrom(roller, q, c * unitPay(st, q, k), k, c)
  }
  // 2. blue for everyone, green for the roller
  for (const p of st.order) for (const k of firing('all')) {
    const c = st.stalls[p][k] || 0
    if (c) give(p, k, c * unitPay(st, p, k), c)
  }
  for (const k of firing('own')) {
    const c = st.stalls[roller][k] || 0
    if (c) give(roller, k, c * unitPay(st, roller, k), c)
  }
  // 3. purple, from every rival
  for (const k of firing('grab')) {
    const c = st.stalls[roller][k] || 0
    if (c) for (const q of others) takeFrom(q, roller, c * unitPay(st, roller, k), k, c)
  }
  if (!income) { st.coins[roller] += PITY; flows.push({ from: null, to: roller, n: PITY, k: 'pity' }) }
  return flows
}

// ---- setting up ----
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const die = () => 1 + Math.floor(Math.random() * 6)

// turn cards over until five different stalls are on show; a card already on show joins its pile
function refill(st, set) {
  const row = st.row[set], deck = st.deck[set]
  while (Object.keys(row).length < ROW && deck.length) { const k = deck.pop(); row[k] = (row[k] || 0) + 1 }
}
// a purple stall that every player already owns can never be bought again: clear it away
function sweep(st) {
  for (const k of STALL_KEYS) {
    const s = STALLS[k]
    if (s.type !== 'grab' || !st.order.every((p) => st.stalls[p][k])) continue
    delete st.row[s.set][k]
    st.deck[s.set] = st.deck[s.set].filter((x) => x !== k)
  }
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings = {}, ctx) {
  const order = ids.slice(), line = shuffle(ids.slice()) // shuffle works in place
  const first = line.slice()
  const st = {
    order, line, first, after: first.slice().reverse(), phase: 'setup', turn: line[0], turnNo: 1, round: 0, setupRound: 1, extra: false, seq: 0, events: [], deadline: null,
    dice: null, rollNo: 0, rolledBy: null, flows: [], rerolled: false, winner: null, capped: false,
    coins: Object.fromEntries(order.map((p) => [p, START_COINS])),
    stalls: Object.fromEntries(order.map((p) => [p, {}])),
    marks: Object.fromEntries(order.map((p) => [p, []])),
    landmarks: shuffle(LANDMARK_KEYS.slice()).slice(0, 5),
    row: { low: {}, high: {} },
    deck: {},
    ledger: [{ round: 0, by: line[0], sum: null, rows: [] }],
  }
  for (const set of ['low', 'high']) {
    st.deck[set] = shuffle(STALL_KEYS.filter((k) => STALLS[k].set === set).flatMap((k) => Array(copiesFor(order.length)).fill(k)))
    refill(st, set)
  }
  log(st, 'start')
  arm(st, ctx, clocks(st).setup)
  return st
}

// ---- the coin history: one entry a turn with every coin in or out and why, for the last few rounds ----
const entry = (st) => st.ledger[st.ledger.length - 1]
const note = (st, row) => entry(st).rows.push(row)
function nextEntry(st) {
  st.ledger = [...st.ledger.filter((e) => e.rows.length), { round: st.round, by: st.turn, sum: null, rows: [] }].filter((e) => e.round >= st.round - HISTORY_ROUNDS)
}

// ---- a turn ----
function throwDice(st, n, ctx) {
  st.dice = Array.from({ length: n }, die)
  st.rollNo++
  st.rolledBy = st.turn
  st.flows = []
  log(st, 'roll', st.turn, { dice: st.dice })
  if (has(st, st.turn, 'bellhall') && !st.rerolled) { st.phase = 'reroll'; return arm(st, ctx, clocks(st).reroll) }
  resolve(st, ctx)
}
function resolve(st, ctx) {
  st.flows = settle(st, st.turn, total(st))
  entry(st).sum = total(st)
  st.flows.forEach((f) => note(st, f))
  log(st, 'pay', st.turn, { sum: total(st) })
  st.phase = 'buy'
  arm(st, ctx, clocks(st).buy)
}

const stallValue = (st, p) => Object.entries(st.stalls[p]).reduce((a, [k, n]) => a + STALLS[k].cost * n, 0)
// most landmarks, then coins plus what the stalls cost, then coins, then the later seat
export const standings = (st) => st.order.slice().sort((a, b) =>
  st.marks[b].length - st.marks[a].length
  || (st.coins[b] + stallValue(st, b)) - (st.coins[a] + stallValue(st, a))
  || st.coins[b] - st.coins[a]
  || (st.line || st.order).indexOf(b) - (st.line || st.order).indexOf(a))

function finish(st, winner, ctx) {
  st.winner = winner
  st.phase = 'over'
  log(st, 'win', winner, { capped: st.capped })
  arm(st, ctx, null)
}

const lapDone = (st) => st.turn === (st.line || st.order).at(-1)
function newLap(st) {
  st.line = st.after || st.order.slice()
  st.after = shuffle(st.order.slice())
}
// who plays after this turn (null: the game ends)
export function nextUp(st) {
  const line = st.line || st.order, at = line.indexOf(st.turn)
  if (at < line.length - 1) return line[at + 1]
  return st.phase !== 'setup' && (lastRound(st) || st.round >= ROUND_CAP) ? null : (st.after || st.order)[0]
}

function startTurn(st, pid, ctx) {
  st.turn = pid
  st.turnNo++
  st.rerolled = false
  st.phase = 'roll'
  nextEntry(st)
  if (has(st, pid, 'kite')) {
    st.coins[pid] += KITE_COINS
    note(st, { from: null, to: pid, n: KITE_COINS, k: 'kite' })
  }
  arm(st, ctx, clocks(st).roll)
}

// after a buy or a pass during the opening
function nextOpening(st, ctx) {
  const wrap = lapDone(st)
  const pid = nextUp(st)
  if (wrap) {
    newLap(st)
    st.setupRound++
    if (st.setupRound === SETUP_ROUNDS && st.first) st.after = st.first.slice() // round one follows the first draw
  }
  if (st.setupRound > SETUP_ROUNDS) {
    st.setupRound = SETUP_ROUNDS
    st.round = 1
    log(st, 'open')
    return startTurn(st, pid, ctx)
  }
  st.turn = pid
  st.turnNo++
  nextEntry(st)
  arm(st, ctx, clocks(st).setup)
}

function endTurn(st, ctx) {
  if (st.phase === 'setup') return nextOpening(st, ctx)
  const pid = st.turn
  // doubles: one more turn, never two extra in a row, and none for a market that is already complete
  if (isDouble(st) && !st.extra && st.marks[pid].length < WIN) {
    st.extra = true
    log(st, 'again', pid)
    return startTurn(st, pid, ctx)
  }
  st.extra = false
  const next = nextUp(st)
  if (lapDone(st)) {
    if (lastRound(st)) return finish(st, standings(st)[0], ctx)
    if (st.round >= ROUND_CAP) { st.capped = true; return finish(st, standings(st)[0], ctx) }
    st.round++
    newLap(st)
  }
  startTurn(st, next, ctx)
}

function buy(st, pid, key, ctx) {
  const price = priceOf(st, pid, key)
  st.coins[pid] -= price
  note(st, { from: pid, to: null, n: price, k: 'buy', key })
  if (LANDMARK_KEYS.includes(key)) {
    const first = !lastRound(st)
    st.marks[pid] = [...st.marks[pid], key]
    log(st, 'mark', pid, { key })
    if (first && lastRound(st)) log(st, 'final', pid)
  } else {
    st.stalls[pid][key] = (st.stalls[pid][key] || 0) + 1
    const set = STALLS[key].set
    if (--st.row[set][key] <= 0) delete st.row[set][key]
    sweep(st)
    refill(st, 'low')
    refill(st, 'high')
    log(st, 'buy', pid, { key })
  }
  endTurn(st, ctx)
}

function pass(st, ctx) {
  const pid = st.turn
  if (st.phase === 'buy' && has(st, pid, 'lotuspond')) {
    st.coins[pid] += LOTUS_COINS
    note(st, { from: null, to: pid, n: LOTUS_COINS, k: 'lotus' })
  }
  log(st, 'pass', pid)
  endTurn(st, ctx)
}

// the clock ran out, or the host skipped: an opening stall is bought for you (you would be stuck without one),
// later a quiet player keeps their coins
function auto(st, ctx) {
  if (st.phase === 'setup') {
    const k = openingPick(st, st.turn)
    if (k) buy(st, st.turn, k, ctx)
    else pass(st, ctx)
  } else if (st.phase === 'roll') throwDice(st, bestDice(st, st.turn), ctx)
  else if (st.phase === 'reroll') resolve(st, ctx)
  else if (st.phase === 'buy') pass(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  const a = msg.a
  if (a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (!['roll', 'keep', 'reroll', 'buy', 'pass'].includes(a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'roll' || a === 'reroll') {
    if (st.phase !== (a === 'roll' ? 'roll' : 'reroll')) return '现在不能掷骰子 / cannot roll now'
    if (msg.n !== 1 && msg.n !== 2) return '只能掷 1 或 2 颗 / roll 1 or 2 dice'
    if (a === 'reroll') st.rerolled = true
    throwDice(st, msg.n, ctx)
  } else if (a === 'keep') {
    if (st.phase !== 'reroll') return '现在不能这样做 / not now'
    resolve(st, ctx)
  } else {
    if (st.phase !== 'buy' && st.phase !== 'setup') return '现在不能购买 / cannot buy now'
    if (a === 'pass') pass(st, ctx)
    else if (!canBuy(st, pid, msg.k)) return '买不了 / cannot buy that'
    else buy(st, pid, msg.k, ctx)
  }
  return null
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, round: st.round, setupRound: st.setupRound, extra: st.extra, deadline: st.deadline,
    coins: st.coins, stalls: st.stalls, marks: st.marks, landmarks: st.landmarks, row: st.row,
    deckLeft: { low: st.deck.low.length, high: st.deck.high.length },
    dice: st.dice, rollNo: st.rollNo, rolledBy: st.rolledBy, flows: st.flows, winner: st.winner, capped: st.capped, last: st.phase !== 'over' && lastRound(st), next: st.phase === 'over' ? null : nextUp(st), events: st.events, ledger: st.ledger,
    scores: Object.fromEntries(st.order.map((p) => [p, st.marks[p].length * 10 + (st.winner === p ? 5 : 0)])),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  const open = mine && (st.phase === 'buy' || st.phase === 'setup')
  return { mine, buyable: open ? [...st.landmarks, ...rowKeys(st, 'low'), ...rowKeys(st, 'high')].filter((k) => canBuy(st, pid, k)) : [] }
}

// ---- computer player ----
const FACES = [1, 2, 3, 4, 5, 6]
const ROLLS = { 1: FACES.map((a) => [[a], 1 / 6]), 2: FACES.flatMap((a) => FACES.map((b) => [[a, b], 1 / 36])) }
const chance = (n, on) => ROLLS[n].reduce((s, [dice, p]) => (on.includes(dice.reduce((a, b) => a + b, 0)) ? s + p : s), 0)

// what a roll of these dice would leave the roller with, net
function netOf(st, sum) {
  const trial = { ...st, coins: { ...st.coins } }
  settle(trial, st.turn, sum)
  return trial.coins[st.turn] - st.coins[st.turn]
}
// expected net coins from rolling n dice now
function expected(st, n) {
  return ROLLS[n].reduce((s, [dice, p]) => {
    const sum = dice.reduce((a, b) => a + b, 0)
    return s + p * (netOf(st, sum) + (n === 2 && dice[0] === dice[1] && !st.extra ? 1 : 0))
  }, 0)
}
export function bestDice(st, pid) {
  const trial = pid === st.turn ? st : { ...st, turn: pid }
  return expected(trial, 2) > expected(trial, 1) ? 2 : 1
}
const rollsTwo = (st, pid) => Object.keys(st.stalls[pid]).some((k) => STALLS[k].set === 'high')

// expected coins a full round of dice brings this player: their own roll, plus what rivals' rolls pay them
function income(st, pid) {
  const mine = Object.entries(st.stalls[pid])
  const own = [1, 2].map((n) => mine.reduce((s, [k, c]) => {
    const t = STALLS[k].type
    if (t === 'take') return s
    return s + chance(n, STALLS[k].on) * c * unitPay(st, pid, k) * (t === 'grab' ? st.order.length - 1 : 1)
  }, 0))
  // the other choice still counts for something: a first big-number stall is the start of a two-dice plan
  let sum = Math.max(...own) + Math.min(...own) * 0.35
  for (const q of st.order) {
    if (q === pid) continue
    const n = rollsTwo(st, q) ? 2 : 1
    for (const [k, c] of mine) if (STALLS[k].type === 'all' || STALLS[k].type === 'take') sum += chance(n, STALLS[k].on) * c * unitPay(st, pid, k)
  }
  return sum
}
const gain = (st, pid, k) => income({ ...st, stalls: { ...st.stalls, [pid]: { ...st.stalls[pid], [k]: (st.stalls[pid][k] || 0) + 1 } } }, pid) - income(st, pid)
const onSale = (st) => [...rowKeys(st, 'low'), ...rowKeys(st, 'high')]
// stalls worth buying, best value first
const shortlist = (st, pid) => onSale(st).filter((k) => canBuy(st, pid, k))
  .map((k) => ({ k, cost: priceOf(st, pid, k), up: gain(st, pid, k) }))
  .filter((x) => x.up > 0).sort((a, b) => b.up / (b.cost + 1) - a.up / (a.cost + 1))
// not always the very best, so two computers do not play alike
const vary = (list) => list[Math.random() < 0.7 || list.length < 2 ? 0 : 1]?.k ?? null

// the three opening buys: with no stalls yet a cheap one that pays often beats a dear one
function openingPick(st, pid) {
  const list = shortlist(st, pid)
  if (!list.length) return null
  // spread the five coins over three buys
  const left = SETUP_ROUNDS - st.setupRound
  const fair = list.filter((x) => x.cost <= st.coins[pid] - left)
  return vary(fair.length ? fair : list)
}

// how much a landmark would matter to this player
function appeal(st, pid, k) {
  const after = { ...st, marks: { ...st.marks, [pid]: [...st.marks[pid], k] } }
  const extra = { bellhall: 1.5, lotuspond: 0.6, shrine: 0.5, kite: 1 }[k] || 0
  return income(after, pid) - income(st, pid) + extra
}

function shopping(st, pid) {
  const coins = st.coins[pid]
  const open = st.landmarks.filter((k) => !has(st, pid, k))
  const affordable = open.filter((k) => canBuy(st, pid, k))
    .sort((a, b) => (appeal(st, pid, b) + 1) / priceOf(st, pid, b) - (appeal(st, pid, a) + 1) / priceOf(st, pid, a))
  if (affordable.length) return affordable[0]
  const now = income(st, pid)
  const next = Math.min(...open.map((k) => priceOf(st, pid, k)))
  const list = shortlist(st, pid)
  // nearly enough for a landmark: only a bargain is worth the delay
  if (next - coins <= now * 0.8) return vary(list.filter((x) => x.cost / x.up <= 2))
  return vary(list.filter((x) => x.cost / x.up <= 9))
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.turn !== pid || st.phase === 'over') return null
  if (st.phase === 'setup') { const k = openingPick(st, pid); return k ? { a: 'buy', k } : { a: 'pass' } }
  if (st.phase === 'roll') return { a: 'roll', n: bestDice(st, pid) }
  if (st.phase === 'reroll') {
    const n = bestDice(st, pid)
    return netOf(st, total(st)) >= expected(st, n) * 0.8 ? { a: 'keep' } : { a: 'reroll', n }
  }
  if (st.phase !== 'buy') return null
  const k = shopping(st, pid)
  return k ? { a: 'buy', k } : { a: 'pass' }
}
