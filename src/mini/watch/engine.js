// 妖灵守夜人 Spirit Night Watch: every roll can pay every player, so nobody waits.
// Each player keeps 12 watch posts (1-12). Two dice are rolled; everyone picks "the two single posts" or "the post
// of the total". The roller collects the guard on duty, everyone else collects the retired guards standing behind.
export const defaults = {}
export const GOAL = 30 // merit that starts the last round
export const CAP = 20 // rounds after which the game ends whatever the score
export const HISTORY_ROUNDS = 3
export const T = { roll: 20000, pick: 20000, shop: 45000, idle: 12000 }
// from seven players a round is long and everyone earns from many more rolls, so the goal and the shopping clock shrink
export const BIG = 7, BIG_GOAL = 24, BIG_SHOP = 30000
export const goalFor = (n) => (n >= BIG ? BIG_GOAL : GOAL)
export const shopMs = (n) => (n >= BIG ? BIG_SHOP : T.shop)
export const START_COINS = 2
export const HEAD_START = 1 // extra coins for the first seat, who is paid for one roll fewer

// the eight kinds of guard; a card is one kind at one post
export const KINDS = {
  lanternboy: { zh: '提灯童子', en: 'Lantern Boy', zhd: '稳稳地赚铜钱', end: 'Steady coins' },
  dogguard: { zh: '护院犬', en: 'Guard Dog', zhd: '稳稳地攒灵力', end: 'Steady power' },
  monk: { zh: '敲钟僧', en: 'Bell Monk', zhd: '值守直接给功德', end: 'Merit while on duty' },
  archer: { zh: '弓手', en: 'Archer', zhd: '值守给大量灵力，后备给铜钱', end: 'Big power on duty, coins in reserve' },
  drummer: { zh: '更鼓手', en: 'Night Drummer', zhd: '铜钱和灵力一起给', end: 'Coins and power together' },
  firedancer: { zh: '火舞人', en: 'Fire Dancer', zhd: '值守给灵力，后备给功德', end: 'Power on duty, merit in reserve' },
  tigercub: { zh: '虎崽', en: 'Tiger Cub', zhd: '值守给大量铜钱，后备给灵力', end: 'Big coins on duty, power in reserve' },
  swordmaiden: { zh: '剑姬', en: 'Sword Maiden', zhd: '功德和灵力，只守大数岗位', end: 'Merit and power, high posts only' },
}
export const KIND_KEYS = Object.keys(KINDS)

// [kind, post, cost in coins, watch reward, reserve reward, copies]
const R = (c = 0, p = 0, m = 0) => ({ c, p, m })
const TABLE = [
  ['lanternboy', 1, 2, R(2), R(1), 2], ['lanternboy', 3, 2, R(2), R(1), 2], ['lanternboy', 5, 3, R(3), R(2), 2],
  ['dogguard', 2, 2, R(0, 2), R(0, 1), 2], ['dogguard', 4, 2, R(0, 2), R(0, 1), 2], ['dogguard', 6, 3, R(0, 3), R(0, 2), 2],
  ['drummer', 1, 3, R(1, 1), R(1), 2], ['drummer', 4, 3, R(2, 1), R(1), 2], ['drummer', 6, 4, R(2, 2), R(1, 1), 2],
  ['tigercub', 2, 3, R(3), R(0, 1), 2], ['tigercub', 5, 4, R(4), R(0, 2), 2],
  ['archer', 3, 3, R(0, 3), R(1), 2], ['archer', 6, 4, R(0, 4), R(2), 2],
  ['monk', 1, 6, R(0, 0, 1), R(1), 1], ['monk', 4, 7, R(1, 0, 1), R(1), 1],
  ['firedancer', 2, 6, R(0, 2), R(0, 0, 1), 1], ['firedancer', 5, 7, R(0, 3), R(0, 0, 1), 1],

  ['lanternboy', 7, 6, R(7), R(4), 2], ['lanternboy', 9, 7, R(10), R(6), 2],
  ['dogguard', 8, 6, R(0, 8), R(0, 4), 2], ['dogguard', 10, 7, R(0, 11), R(0, 6), 2],
  ['drummer', 7, 7, R(4, 4), R(2, 2), 2], ['drummer', 11, 8, R(8, 8), R(4, 4), 2],
  ['tigercub', 8, 7, R(10), R(0, 5), 2], ['tigercub', 12, 8, R(20), R(0, 10), 2],
  ['archer', 9, 7, R(0, 10), R(5), 2], ['archer', 11, 8, R(0, 15), R(8), 2],
  ['monk', 7, 10, R(2, 0, 2), R(3), 1], ['monk', 10, 11, R(0, 0, 6), R(5), 2],
  ['firedancer', 8, 10, R(0, 7), R(0, 2, 1), 1], ['firedancer', 12, 11, R(0, 18), R(0, 4, 3), 1],
  ['swordmaiden', 7, 12, R(0, 3, 3), R(0, 1, 1), 1], ['swordmaiden', 9, 13, R(0, 4, 4), R(0, 2, 1), 1],
  ['swordmaiden', 11, 14, R(0, 5, 7), R(0, 2, 2), 1], ['swordmaiden', 12, 15, R(0, 6, 10), R(0, 3, 4), 1],
]
export const CARDS = Object.fromEntries(TABLE.map(([kind, post, cost, w, r, copies]) => [`${kind}-${post}`, { kind, post, cost, w, r, copies }]))
export const CARD_KEYS = Object.keys(CARDS)

// the guard everyone starts with on each post: odd posts hold a coin lantern, even posts a power hound
export const starter = (post) => `start-${post}`
for (let post = 1; post <= 12; post++) {
  const coin = post % 2 === 1
  CARDS[starter(post)] = { kind: coin ? 'lanternboy' : 'dogguard', post, cost: 0, w: coin ? R(1) : R(0, 1), r: coin ? R(1) : R(0, 1), copies: 0, start: true }
}

// monsters: one face-up in each strength (tier 0 weak, 1 strong, 2 king)
export const MONSTERS = {
  fox1: { kind: 'shadowfox', tier: 0, zh: '幼影狐', en: 'Shadow Fox Kit', cost: 3, m: 1, c: 3 },
  imp1: { kind: 'stoneimp', tier: 0, zh: '小石妖', en: 'Pebble Imp', cost: 3, m: 2, c: 0 },
  ghost1: { kind: 'riverghost', tier: 0, zh: '小水鬼', en: 'Puddle Ghost', cost: 4, m: 2, c: 2 },
  fox2: { kind: 'shadowfox', tier: 1, zh: '影狐', en: 'Shadow Fox', cost: 6, m: 3, c: 3 },
  imp2: { kind: 'stoneimp', tier: 1, zh: '石妖', en: 'Stone Imp', cost: 6, m: 4, c: 0 },
  ghost2: { kind: 'riverghost', tier: 1, zh: '水鬼', en: 'River Ghost', cost: 7, m: 4, c: 3 },
  fox3: { kind: 'shadowfox', tier: 2, zh: '影狐王', en: 'Shadow Fox King', cost: 10, m: 6, c: 4 },
  imp3: { kind: 'stoneimp', tier: 2, zh: '石妖王', en: 'Stone Imp King', cost: 10, m: 7, c: 0 },
  ghost3: { kind: 'riverghost', tier: 2, zh: '水鬼王', en: 'River Ghost King', cost: 13, m: 9, c: 4 },
}
export const MONSTER_KEYS = Object.keys(MONSTERS)
export const TIERS = [{ zh: '小妖', en: 'Small', copies: 3 }, { zh: '大妖', en: 'Big', copies: 3 }, { zh: '妖王', en: 'King', copies: 2 }]

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k)
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const die = () => 1 + Math.floor(Math.random() * 6)
export const isLow = (id) => CARDS[id].post <= 6
const freshDeck = (low) => shuffle(CARD_KEYS.filter((id) => !CARDS[id].start && isLow(id) === low).flatMap((id) => Array(CARDS[id].copies).fill(id)))
const freshPile = (tier) => shuffle(MONSTER_KEYS.filter((k) => MONSTERS[k].tier === tier).flatMap((k) => Array(TIERS[tier].copies).fill(k)))

function drawCard(st, half) {
  // never show the same card twice in a half of the row
  const shown = st.row[half].map((x) => x.id)
  let i = st.decks[half].findIndex((id) => !shown.includes(id))
  if (i < 0) { st.decks[half] = freshDeck(half === 'low'); i = st.decks[half].findIndex((id) => !shown.includes(id)) }
  const [id] = st.decks[half].splice(i, 1)
  st.drawn++
  st.row[half].push({ id, n: st.drawn })
}
function drawMonster(st, tier) {
  if (!st.piles[tier].length) st.piles[tier] = freshPile(tier)
  st.monsters[tier] = st.piles[tier].pop()
}
export const rowCards = (st) => [...st.row.low, ...st.row.high]

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-11), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings, ctx) {
  const zero = (v) => Object.fromEntries(ids.map((p) => [p, v]))
  const st = {
    goal: goalFor(ids.length), order: ids.slice(), phase: 'roll', turn: ids[0], turnNo: 1, round: 1, dice: null, rollNo: 0, deadline: null,
    lastRound: false, winner: null, seq: 0, events: [], drawn: 0,
    // whoever moves first has been paid for fewer rolls, so the first seats get a little extra
    coins: Object.fromEntries(ids.map((p, i) => [p, START_COINS + Math.max(0, HEAD_START - i)])), power: zero(0), merit: zero(0), slain: zero(0),
    posts: Object.fromEntries(ids.map((p) => [p, Array.from({ length: 12 }, (_, i) => ({ g: starter(i + 1), r: [] }))])),
    row: { low: [], high: [] }, decks: { low: freshDeck(true), high: freshDeck(false) },
    monsters: [null, null, null], piles: [freshPile(0), freshPile(1), freshPile(2)],
    picks: {}, need: [], pay: null, did: { hire: false, slay: false },
    ledger: [{ round: 1, by: ids[0], dice: null, rows: [] }],
  }
  for (const half of ['low', 'high']) for (let i = 0; i < 3; i++) drawCard(st, half)
  for (let t = 0; t < 3; t++) drawMonster(st, t)
  log(st, 'start')
  arm(st, ctx, T.roll)
  return st
}

// ---- what a roll pays ----
export const postsFor = (dice, pick) => (pick === 'sum' ? [dice[0] + dice[1]] : [dice[0], dice[1]])

// what one player gets from these posts: the guard on duty for the roller, every reserve for the others
export function reward(st, pid, posts, active = pid === st.turn) {
  const out = { c: 0, p: 0, m: 0, posts, alms: false }
  for (const n of posts) {
    const post = st.posts[pid][n - 1]
    for (const id of active ? [post.g] : post.r) {
      const g = active ? CARDS[id].w : CARDS[id].r
      out.c += g.c; out.p += g.p; out.m += g.m
    }
  }
  if (!out.c && !out.p && !out.m) { out.c = 1; out.alms = true }
  return out
}
export const options = (st, pid) => ({ pair: reward(st, pid, postsFor(st.dice, 'pair')), sum: reward(st, pid, postsFor(st.dice, 'sum')) })
const covers = (a, b) => a.c >= b.c && a.p >= b.p && a.m >= b.m
// a pick that is at least as good in every resource needs no tap
export function obvious(st, pid) {
  const { pair, sum } = options(st, pid)
  return covers(pair, sum) ? 'pair' : covers(sum, pair) ? 'sum' : null
}
export const worth = (x) => x.c + x.p + x.m * 2.5
const fallbackPick = (st, pid) => { const o = options(st, pid); return worth(o.sum) > worth(o.pair) ? 'sum' : 'pair' }

const entry = (st) => st.ledger[st.ledger.length - 1]
const note = (st, who, k, c, p, m, extra) => entry(st).rows.push({ who, k, c, p, m, ...extra })
function gain(st, pid, x) { st.coins[pid] += x.c; st.power[pid] += x.p; st.merit[pid] += x.m }

function checkGoal(st) {
  if (st.lastRound) return
  const p = st.order.find((q) => st.merit[q] >= st.goal)
  if (!p) return
  st.lastRound = true
  log(st, 'last', p)
}

function roll(st, ctx) {
  st.dice = [die(), die()]
  st.rollNo++
  st.pay = null
  st.picks = {}
  st.need = []
  entry(st).dice = st.dice
  for (const p of st.order) {
    const o = obvious(st, p)
    if (o) st.picks[p] = o
    else st.need.push(p)
  }
  log(st, 'roll', st.turn, { dice: st.dice })
  if (!st.need.length) return resolve(st, ctx)
  st.phase = 'pick'
  arm(st, ctx, T.pick)
}

function resolve(st, ctx) {
  const pay = {}
  for (const p of st.order) {
    const pick = st.picks[p] || fallbackPick(st, p)
    st.picks[p] = pick
    const x = reward(st, p, postsFor(st.dice, pick))
    pay[p] = { ...x, pick }
    gain(st, p, x)
    note(st, p, x.alms ? 'alms' : p === st.turn ? 'watch' : 'reserve', x.c, x.p, x.m, { posts: x.posts })
  }
  st.pay = pay
  st.need = []
  log(st, 'pay', st.turn, { sum: st.dice[0] + st.dice[1] })
  checkGoal(st)
  st.phase = 'shop'
  st.did = { hire: false, slay: false }
  arm(st, ctx, canAct(st) ? shopMs(st.order.length) : T.idle)
}

export const canHire = (st, pid, id) => rowCards(st).some((x) => x.id === id) && st.coins[pid] >= CARDS[id].cost
export const canSlay = (st, pid, k) => st.monsters.includes(k) && st.power[pid] >= MONSTERS[k].cost
// is there anything the roller can still do this turn?
export function canAct(st) {
  const p = st.turn
  return (!st.did.hire && rowCards(st).some((x) => canHire(st, p, x.id))) || (!st.did.slay && st.monsters.some((k) => canSlay(st, p, k)))
}

function hire(st, pid, id) {
  const card = CARDS[id], half = isLow(id) ? 'low' : 'high'
  const post = st.posts[pid][card.post - 1]
  st.coins[pid] -= card.cost
  const old = post.g
  post.r = [...post.r, old]
  post.g = id
  st.row[half].splice(st.row[half].findIndex((x) => x.id === id), 1)
  drawCard(st, half)
  st.did.hire = true
  note(st, pid, 'hire', -card.cost, 0, 0, { card: id, old })
  log(st, 'hire', pid, { card: id, old })
}

function slay(st, pid, k) {
  const mon = MONSTERS[k]
  st.power[pid] -= mon.cost
  st.coins[pid] += mon.c
  st.merit[pid] += mon.m
  st.slain[pid]++
  drawMonster(st, mon.tier)
  st.did.slay = true
  note(st, pid, 'slay', mon.c, -mon.cost, mon.m, { mon: k })
  log(st, 'slay', pid, { mon: k })
  checkGoal(st)
}

// who is ahead: merit, then monsters beaten, then coins and power, then the later seat
export const rank = (st, a, b) => st.merit[b] - st.merit[a] || st.slain[b] - st.slain[a] || (st.coins[b] + st.power[b]) - (st.coins[a] + st.power[a]) || st.order.indexOf(b) - st.order.indexOf(a)

function finish(st, ctx) {
  st.winner = st.order.slice().sort((a, b) => rank(st, a, b))[0]
  st.phase = 'over'
  st.need = []
  log(st, 'win', st.winner)
  arm(st, ctx, null)
}

function endTurn(st, ctx) {
  // nobody hired: the guard who has waited longest leaves, so the row never gets stuck
  if (!st.did.hire) {
    const oldest = rowCards(st).reduce((a, b) => (b.n < a.n ? b : a))
    const half = isLow(oldest.id) ? 'low' : 'high'
    drawCard(st, half) // draw first so the one leaving cannot come straight back
    st.row[half] = st.row[half].filter((x) => x.n !== oldest.n)
    log(st, 'leave', undefined, { card: oldest.id })
  }
  const at = st.order.indexOf(st.turn)
  if (at === st.order.length - 1) {
    if (st.lastRound || st.round >= CAP) return finish(st, ctx)
    st.round++
  }
  st.turn = st.order[(at + 1) % st.order.length]
  st.turnNo++
  st.phase = 'roll'
  st.did = { hire: false, slay: false }
  st.ledger = [...st.ledger, { round: st.round, by: st.turn, dice: null, rows: [] }].filter((e) => e.round >= st.round - HISTORY_ROUNDS)
  arm(st, ctx, T.roll)
}

// the best monster the roller can pay for right now
const bestSlay = (st, pid) => st.monsters.filter((k) => canSlay(st, pid, k)).sort((a, b) => MONSTERS[b].m - MONSTERS[a].m || MONSTERS[b].c - MONSTERS[a].c)[0]

// clock ran out, or the host skipped: roll, take the better pick, beat the best affordable monster, spend no coins
function auto(st, ctx) {
  if (st.phase === 'roll') roll(st, ctx)
  else if (st.phase === 'pick') resolve(st, ctx)
  else if (st.phase === 'shop') {
    const k = !st.did.slay && bestSlay(st, st.turn)
    if (k) slay(st, st.turn, k)
    endTurn(st, ctx)
  }
}
export function onTimer(st, name, ctx) { if (st.phase !== 'over') auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (st.phase === 'over') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  const a = msg.a
  if (a === 'pick') {
    if (st.phase !== 'pick') return '现在不用选岗位 / nothing to pick now'
    if (msg.v !== 'pair' && msg.v !== 'sum') return '请选两个单岗或总和岗 / pick the two posts or the total'
    if (!st.need.includes(pid)) return '你这次已经定了 / already decided'
    st.picks[pid] = msg.v
    st.need = st.need.filter((p) => p !== pid)
    if (!st.need.length) resolve(st, ctx)
    return null
  }
  if (!['roll', 'hire', 'slay', 'done'].includes(a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'roll') {
    if (st.phase !== 'roll') return '现在不能掷骰子 / cannot roll now'
    roll(st, ctx)
    return null
  }
  if (st.phase !== 'shop') return '现在不能这样做 / not now'
  if (a === 'done') { endTurn(st, ctx); return null }
  if (a === 'hire') {
    if (st.did.hire) return '每回合只能雇 1 名守夜人 / one hire a turn'
    if (!own(CARDS, msg.k) || !canHire(st, pid, msg.k)) return '雇不了 / cannot hire that'
    hire(st, pid, msg.k)
  } else {
    if (st.did.slay) return '每回合只能打 1 只妖 / one monster a turn'
    if (!own(MONSTERS, msg.k) || !canSlay(st, pid, msg.k)) return '打不过 / not enough power'
    slay(st, pid, msg.k)
  }
  if (!canAct(st)) endTurn(st, ctx)
  return null
}

export function pub(st) {
  return {
    goal: st.goal, phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, round: st.round, cap: CAP, lastRound: st.lastRound,
    dice: st.dice, rollNo: st.rollNo, deadline: st.deadline, winner: st.winner, events: st.events,
    coins: st.coins, power: st.power, merit: st.merit, slain: st.slain, posts: st.posts,
    row: { low: st.row.low.map((x) => x.id), high: st.row.high.map((x) => x.id) }, monsters: st.monsters,
    // who has decided, never what, until the roll is paid out
    decided: st.phase === 'pick' ? st.order.filter((p) => !st.need.includes(p)) : [],
    pay: st.pay,
    did: st.did, ledger: st.ledger,
    scores: Object.fromEntries(st.order.map((p) => [p, st.merit[p] * 10 + (st.winner === p ? 5 : 0)])),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  const shop = mine && st.phase === 'shop'
  return {
    mine,
    choose: st.phase === 'pick' && st.need.includes(pid),
    picked: st.phase === 'pick' && !st.need.includes(pid) ? st.picks[pid] : null,
    hireable: shop && !st.did.hire ? rowCards(st).map((x) => x.id).filter((id) => canHire(st, pid, id)) : [],
    slayable: shop && !st.did.slay ? st.monsters.filter((k) => canSlay(st, pid, k)) : [],
  }
}

// ---- computer player ----
const ROLLS = [1, 2, 3, 4, 5, 6].flatMap((a) => [1, 2, 3, 4, 5, 6].map((b) => [a, b]))
// how much this bot likes a reward: whatever it has piled up is worth less to it
const like = (st, pid, x) => x.c * (st.coins[pid] >= 12 ? 0.4 : 1) + x.p * (st.power[pid] >= 16 ? 0.5 : 1) + x.m * 2.8

// average value of a full round of rolls with this board: once on duty, the rest in reserve
function income(st, pid) {
  let duty = 0, reserve = 0
  for (const dice of ROLLS) {
    const pair = postsFor(dice, 'pair'), sum = postsFor(dice, 'sum')
    duty += Math.max(like(st, pid, reward(st, pid, pair, true)), like(st, pid, reward(st, pid, sum, true)))
    reserve += Math.max(like(st, pid, reward(st, pid, pair, false)), like(st, pid, reward(st, pid, sum, false)))
  }
  return (duty + reserve * (st.order.length - 1)) / ROLLS.length
}
function withCard(st, pid, id) {
  const posts = st.posts[pid].slice(), i = CARDS[id].post - 1
  posts[i] = { g: id, r: [...posts[i].r, posts[i].g] }
  return { ...st, posts: { ...st.posts, [pid]: posts } }
}

function bestHire(st, pid) {
  const can = rowCards(st).map((x) => x.id).filter((id) => canHire(st, pid, id))
  if (!can.length) return null
  const now = income(st, pid)
  // rounds a new guard still has to pay itself back
  const left = st.lastRound ? 0 : Math.max(1, Math.min(8, (st.goal - Math.max(...st.order.map((p) => st.merit[p]))) / 3))
  // coins beyond what the next guard needs are worth little, so a rich computer buys smaller improvements too
  const scored = can.map((id) => ({ id, up: income(withCard(st, pid, id), pid) - now })).filter((x) => x.up * left > CARDS[x.id].cost * 0.8 || x.up > 0.2 && st.coins[pid] >= CARDS[x.id].cost + 10)
    .map((x) => ({ ...x, score: st.coins[pid] >= 14 ? x.up : x.up / (CARDS[x.id].cost + 2) }))
    .sort((a, b) => b.score - a.score)
  if (!scored.length) return null
  // not always the very best, so two computers do not play alike
  return scored[Math.random() < 0.75 || scored.length < 2 ? 0 : 1].id
}

function bestMonster(st, pid) {
  const k = bestSlay(st, pid)
  if (!k) return null
  const mon = MONSTERS[k]
  if (st.lastRound || st.merit[pid] + mon.m >= st.goal) return k
  // hold back from a small one when the next size up is nearly in reach
  const up = mon.tier < 2 ? MONSTERS[st.monsters[mon.tier + 1]] : null
  if (mon.tier === 0 && up && up.cost - st.power[pid] <= 1) return null
  return k
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (st.phase === 'pick') {
    if (!st.need.includes(pid)) return null
    const o = options(st, pid)
    return { a: 'pick', v: like(st, pid, o.sum) > like(st, pid, o.pair) ? 'sum' : 'pair' }
  }
  if (st.turn !== pid) return null
  if (st.phase === 'roll') return { a: 'roll' }
  if (st.phase !== 'shop') return null
  if (!st.did.slay) { const k = bestMonster(st, pid); if (k) return { a: 'slay', k } }
  if (!st.did.hire) { const id = bestHire(st, pid); if (id) return { a: 'hire', k: id } }
  return { a: 'done' }
}
