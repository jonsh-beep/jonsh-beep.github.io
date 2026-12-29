// 江湖客栈街 Jianghu Inn Street. Rulebook: docs/jianghu-inn.md; numbers: data.js; computer players: ai.js.
// A night: open (read the night's news) -> prep (everybody at once) -> turns (cards, one by one) ->
// result (the doors are open: customers, police, books) -> next night, or over.
import { shuffle } from '../../poker/engine'
import {
  AREAS, AREA_KEYS, BUILDABLE, BUILDS, BUSY, CARD_KEYS, COPIES, CREDIT, DEBT_RATE, DEMAND, DRAGON, DRAGON_CAP, DRAGON_UP, DRAW, EVENTS, EVENT_DECK,
  FEAST, FINE, GOODS_PRICE, HAND_MAX, HEAT, HIREABLE, INN_COST, LURE_PULL, MAX_PLAYERS, MAX_STAFF, NIGHTS, ORDER, POISON_HEAT, POISON_REP, POSTS,
  PRICE_MAX, PRICE_MIN, RAID_REP, REP_MAX, RUMOR_COST, SCORE, SLOTS, SPECIALS, STAFF, START_CASH, STORE, STORE_COUNTER, STORE_LEVEL, TIERS, TIGHT_CHANCE, TRUTH,
  UPKEEP, VIP, cardSets,
} from './data'
export { botMove } from './ai'

export const defaults = { version: 'jianghu' }
export const T = { open: 10000, prep: 45000, first: 90000, turn: 15000, turnBig: 12000, result: 25000 }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export function log(st, zh, en, { who, to } = {}) {
  st.seq++
  st.log = [...st.log.slice(-59), { seq: st.seq, n: st.night, zh, en, who, to }]
}
const int = (n) => Number.isInteger(n)

// ---- what an inn is ----
const dragon = (st) => st.version === 'longmen'
export const capsOf = (st, k) => (dragon(st) ? DRAGON_CAP[k] : AREAS[k].cap)
export const upsOf = (st, k) => (dragon(st) ? DRAGON_UP[k] : AREAS[k].up)
export const priceToRaise = (st, pid, k) => { const l = st.p[pid].lv[k] || 0; return l ? upsOf(st, k)[l - 1] : AREAS[k].build }
export const types = (p) => Object.keys(p.lv).filter((k) => k !== 'rooms').length
export const ups = (p) => Object.values(p.lv).reduce((a, l) => a + l - 1, 0)
export const levels = (p) => Object.values(p.lv).reduce((a, l) => a + l, 0)
// the whole inn charges one price: the best it has earned
export function tierOf(p) {
  let t = 0
  for (let i = 1; i < TIERS.length; i++) { const q = TIERS[i]; if (types(p) >= q.types && ups(p) >= q.ups && p.rep >= q.rep) t = i; else break }
  return t
}
// who keeps which area: specialists first, then waiters, then hands, then the owner
export function posts(p) {
  const at = {}, pool = p.staff.slice()
  const put = (k, job) => { const i = pool.indexOf(job); if (i >= 0 && p.lv[k] && !at[k]) { at[k] = job; pool.splice(i, 1) } }
  put('kitchen', 'cook'); put('tea', 'teller'); put('wine', 'brewer'); put('casino', 'guard'); put('stable', 'guard')
  for (const k of STAFF.waiter.at) put(k, 'waiter')
  for (const k of POSTS) put(k, 'hand')
  const free = POSTS.find((k) => p.lv[k] && !at[k])
  if (free) at[free] = 'owner'
  return at
}
export const unkept = (p) => { const at = posts(p); return POSTS.filter((k) => p.lv[k] && !at[k]) }
export const has = (p, job) => p.staff.includes(job)
export const storeOf = (p) => STORE + (p.lv.counter ? STORE_COUNTER : 0) + STORE_LEVEL * Object.entries(p.lv).reduce((a, [k, l]) => a + (AREAS[k].goods ? l : 0), 0)
export const roomFor = (p) => Math.max(0, storeOf(p) - p.goods - (p.listing?.qty || 0))
export const capOf = (st, p, k, job) => capsOf(st, k)[p.lv[k] - 1]
  + (k === 'kitchen' && job === 'cook' ? 3 : 0) + (k === 'tea' && job === 'teller' ? 3 : 0) + (k === 'stable' && job === 'waiter' ? 2 : 0)
export const unitOf = (p, k, job) => AREAS[k].price[tierOf(p)] + (k === 'kitchen' && job === 'cook' ? 1 : 0) + (k === 'wine' && job === 'brewer' ? 2 : 0)
export const wagesOf = (p) => p.staff.reduce((a, j) => a + STAFF[j].wage, 0)
export const upkeepOf = (p) => Math.floor(levels(p) * UPKEEP / (has(p, 'clerk') ? 2 : 1))
export const hasGoodsPost = (p) => Object.keys(posts(p)).some((k) => AREAS[k].goods)
// goods a night's trade would use, with an order in hand counted too
export function wanted(st, pid) {
  const p = st.p[pid], at = posts(p), N = st.ids.length
  let n = 0
  for (const k in p.lv) if (AREAS[k].goods && at[k]) n += Math.min(capOf(st, p, k, at[k]), DEMAND[k] * N)
  if (p.hand.includes('order') && hasGoodsPost(p)) n += ORDER.goods
  return n
}
export const marketPrice = (st) => GOODS_PRICE + (EVENTS[st.event].price || 0)
export const marketShut = (st) => st.event === 'famine'

export function estimate(st, pid) {
  const p = st.p[pid]
  return p.cash + (p.inn ? SCORE.inn : 0) + Math.floor(p.spent * SCORE.build) + (p.goods + (p.listing?.qty || 0)) * SCORE.goods
    + Math.floor(p.staff.reduce((a, j) => a + STAFF[j].cost, 0) * SCORE.staff) + p.rep * SCORE.rep - p.debt * SCORE.debt
}

// ---- money ----
// spent on the spot (buying, hiring, rumours)
const spend = (p, n) => { p.cash -= n; p.now.spent += n }
// received on the spot (selling goods, being paid for a worker): debts come off first
const receive = (p, n) => { const d = Math.min(n, p.debt); p.debt -= d; p.cash += n - d; p.now.earned += n }

// ---- setting up ----
export function create(ids, settings, ctx) {
  if (ids.length < 2 || ids.length > MAX_PLAYERS) return { error: `需要 2–${MAX_PLAYERS} 人 / Needs 2–${MAX_PLAYERS} players` }
  const version = settings?.version === 'longmen' ? 'longmen' : 'jianghu'
  const st = {
    version, ids: ids.slice(), order: shuffle(ids), night: 0, seq: 0, log: [], deadline: null, phase: 'open', turn: null, turnAt: -1,
    deck: [], discard: [], events: shuffle(EVENT_DECK), event: 'calm', board: [], tight: false, rumours: [], poisons: [], poisoned: [],
    report: null, final: false, caller: [], winner: null, rank: null, score: null, awards: null,
    p: Object.fromEntries(ids.map((id) => [id, {
      cash: START_CASH, inn: false, lv: {}, staff: [], goods: 0, rep: 0, heat: 0, debt: 0, hand: [], guests: [], listing: null,
      casino: true, safe: false, orders: 0, feast: 0, lure: {}, queue: [], queueFail: false, ready: false, rumor: null, credit: 0,
      revenue: 0, wages: 0, spent: 0, built: 0, lastRev: 0, robbed: -9, works: 0, stock: 0, now: { spent: 0, earned: 0 },
    }])),
  }
  st.deck = freshDeck(st)
  startNight(st, ctx)
  return st
}
const freshDeck = (st) => shuffle(CARD_KEYS.flatMap((k) => Array(COPIES * cardSets(st.ids.length)).fill(k)))
function draw(st) {
  if (!st.deck.length) { st.deck = st.discard.length ? shuffle(st.discard) : freshDeck(st); st.discard = [] }
  return st.deck.pop()
}

export const lastNight = (st) => (dragon(st) ? DRAGON.max : NIGHTS)

function startNight(st, ctx) {
  const N = st.ids.length
  st.night++
  if (st.night === 1) st.event = 'calm'
  else {
    if (!st.events.length) st.events = shuffle(EVENT_DECK)
    st.event = st.events.shift()
  }
  st.board = Array.from({ length: Math.ceil(N / 4) }, () => SPECIALS[Math.floor(Math.random() * SPECIALS.length)])
  Object.assign(st, { phase: 'open', turn: null, turnAt: -1, rumours: [], poisons: [], report: null })
  for (const id of st.ids) {
    const p = st.p[id]
    Object.assign(p, { ready: false, rumor: null, built: 0, credit: 0, queue: [], queueFail: false, safe: false, orders: 0, feast: 0, lure: {}, now: { spent: 0, earned: 0 } })
    p.hand.push(...Array.from({ length: DRAW }, () => draw(st)))
    if (st.event === 'famine' && !p.lv.counter) p.goods = Math.floor(p.goods / 2)
  }
  if (st.event === 'works') st.ids.filter((id) => st.p[id].lastRev > 0).sort((a, b) => st.p[b].lastRev - st.p[a].lastRev).slice(0, Math.ceil(N / 4)).forEach((id) => { st.p[id].works = st.night; log(st, '{0} 门前修路', 'Road works outside {0}’s inn', { who: id }) })
  const e = EVENTS[st.event]
  log(st, `第 ${st.night} 晚 · ${e.zh}：${e.zhText}`, `Night ${st.night} · ${e.en}: ${e.enText}`)
  arm(st, ctx, T.open)
}

function toPrep(st, ctx) {
  for (const id of st.ids) {
    const p = st.p[id]
    while (p.hand.length > HAND_MAX) st.discard.push(p.hand.shift()) // nobody chose: the oldest go
    p.ready = false
  }
  st.phase = 'prep'
  arm(st, ctx, st.night === 1 ? T.first : T.prep)
}

function toTurns(st, ctx) {
  st.tight = st.event === 'raids' || Math.random() < TIGHT_CHANCE
  const system = Math.random() < TRUTH ? st.tight : !st.tight
  st.rumours = shuffle([system, ...st.ids.map((id) => st.p[id].rumor).filter(Boolean).map((r) => r === 'tight')])
  // the poorest moves first; night one is by lot
  const lot = Object.fromEntries(st.ids.map((id) => [id, Math.random()]))
  st.order = st.ids.slice().sort((a, b) => (st.night > 1 ? estimate(st, a) - estimate(st, b) : 0) || lot[a] - lot[b])
  for (const id of st.ids) st.p[id].stock = st.p[id].goods
  st.phase = 'turns'
  st.turnAt = -1
  nextTurn(st, ctx)
}
function nextTurn(st, ctx) {
  for (;;) {
    st.turnAt++
    const id = st.order[st.turnAt]
    if (!id) return judge(st, ctx)
    const p = st.p[id]
    if (!p.inn) continue // no inn, nothing to do
    st.turn = id
    arm(st, ctx, st.ids.length > 6 ? T.turnBig : T.turn)
    // cards chosen ahead of time happen at once; if all of them work the turn is over
    const queued = p.queue
    p.queue = []
    if (!queued.length) return
    const failed = queued.filter((q) => playCard(st, id, q.card, q.args))
    if (failed.length) { p.queueFail = true; return }
  }
}

// ---- what a player may do (an error text, or null) ----
const NO = '现在不能这样做 / Not now'
const POOR = '银两不够 / Not enough silver'
const OWE = '欠账还清前不能这样做 / Pay off your debt first'
const NOINN = '先买下客栈 / Buy the inn first'
export function innError(st, pid) {
  const p = st.p[pid]
  if (p.inn) return NO
  return p.debt ? OWE : p.cash < INN_COST ? POOR : null
}
export function buildError(st, pid, k) {
  const p = st.p[pid]
  if (!AREA_KEYS.includes(k)) return NO
  if (!p.inn) return NOINN
  const l = p.lv[k] || 0
  if (l >= capsOf(st, k).length) return '已经满级了 / Already at the top level'
  if (!l && BUILDABLE.includes(k) && types(p) >= SLOTS) return `${SLOTS} 格空地都用完了 / All ${SLOTS} lots are full`
  if (p.built >= BUILDS) return `每晚只能建造或升级 ${BUILDS} 次 / ${BUILDS} building job a night`
  return p.debt ? OWE : p.cash < priceToRaise(st, pid, k) ? POOR : null
}
export function hireError(st, pid, job) {
  const p = st.p[pid]
  if (!HIREABLE.includes(job)) return NO
  if (!p.inn) return NOINN
  if (p.staff.length >= MAX_STAFF) return `最多雇 ${MAX_STAFF} 人 / ${MAX_STAFF} workers at most`
  if (STAFF[job].one && has(p, job)) return '这种只能雇 1 名 / Only one of these'
  return p.debt ? OWE : p.cash < STAFF[job].cost ? POOR : null
}
export function goodsError(st, pid, n) {
  const p = st.p[pid]
  if (!int(n) || n < 1) return NO
  if (!p.inn) return NOINN
  if (marketShut(st)) return '断粮，官市关门了 / The market is shut'
  if (n > roomFor(p)) return '货仓放不下 / The store is full'
  return p.cash < n * marketPrice(st) ? POOR : null
}
export function creditError(st, pid, n) {
  const p = st.p[pid]
  if (!int(n) || n < 1) return NO
  if (!p.inn) return NOINN
  if (marketShut(st)) return '断粮，官市关门了 / The market is shut'
  if (p.credit + n > CREDIT) return `一晚最多赊 ${CREDIT} 份 / ${CREDIT} on credit a night at most`
  if (n > roomFor(p)) return '货仓放不下 / The store is full'
  return p.cash >= marketPrice(st) ? '有现钱就先用现钱 / Use your silver first' : null
}
export function listError(st, pid, qty, price) {
  const p = st.p[pid]
  if (!int(qty) || qty < 0) return NO
  if (qty > 0 && (!int(price) || price < PRICE_MIN || price > PRICE_MAX)) return `单价 ${PRICE_MIN}–${PRICE_MAX} / Price ${PRICE_MIN}–${PRICE_MAX}`
  return qty > p.goods + (p.listing?.qty || 0) ? '货不够 / Not that many goods' : null
}
export function buyFromError(st, pid, from, n) {
  const p = st.p[pid], q = st.p[from]
  if (!q || from === pid || !int(n) || n < 1) return NO
  if (!p.inn) return NOINN
  if (!q.listing || n > q.listing.qty) return '对方没挂这么多 / Not that many on offer'
  if (n > roomFor(p)) return '货仓放不下 / The store is full'
  return p.cash < n * q.listing.price ? POOR : null
}
export function rumorError(st, pid, kind) {
  const p = st.p[pid]
  if (!['tight', 'loose'].includes(kind) || p.rumor) return NO
  return p.cash < RUMOR_COST ? POOR : null
}
export const robbable = (st, pid) => st.p[pid].robbed < st.night - 1
export const poisoned = (st, pid) => st.poisons.some((x) => x.target === pid)
export function cardError(st, pid, card, args = {}) {
  const p = st.p[pid]
  if (!CARD_KEYS.includes(card) || !p.hand.includes(card)) return '手上没有这张牌 / You do not hold that card'
  if (!p.inn) return NOINN
  if (card === 'order') {
    if (!hasGoodsPost(p)) return '要有人守着能卖货的区域 / Needs a staffed goods area'
    return p.goods < ORDER.goods ? `要 ${ORDER.goods} 份货 / Needs ${ORDER.goods} goods` : null
  }
  if (card === 'feast') return p.cash < FEAST.cost ? POOR : null
  if (card === 'lure') {
    const k = args?.area
    if (!AREA_KEYS.includes(k) || !posts(p)[k]) return '选一个有人守的区域 / Pick a staffed area'
    if (p.lure[k]) return '这个区域今晚已经揽过客 / Already touted tonight'
    return k === 'casino' && !p.casino ? '赌坊今晚没开 / The dice room is shut tonight' : null
  }
  if (card === 'poach') {
    if (p.staff.length >= MAX_STAFF) return `最多雇 ${MAX_STAFF} 人 / ${MAX_STAFF} workers at most`
    if (p.debt) return OWE
    const job = args?.job
    if (!STAFF[job]) return NO
    if (args.target == null) return !st.board.includes(job) ? '榜上没有这个人 / Not on the board' : p.cash < STAFF[job].cost ? POOR : null
    const q = st.p[args.target]
    if (!q || args.target === pid || !q.staff.includes(job)) return '对方没有这个员工 / They have no such worker'
    if (!robbable(st, args.target)) return '这家刚被挖过，受保护 / They are protected for now'
    if (STAFF[job].one && has(p, job)) return '这种只能雇 1 名 / Only one of these'
    return p.cash < STAFF[job].cost ? POOR : null
  }
  if (card === 'poison') {
    if (st.night === 1) return '第一晚不能下毒 / Not on the first night'
    const q = st.p[args?.target]
    if (!q || args.target === pid || !q.inn || !q.lv[args.area]) return '选一位对手的区域 / Pick a rival’s area'
    return poisoned(st, args.target) ? '这家今晚已经挨过一次了 / Already poisoned tonight' : null
  }
  if (card === 'ward') return !p.lv.casino ? '没有赌坊：留着挡下毒 / No dice room: keep it against poison' : p.safe ? NO : null
  return NO
}

const toss = (st, p, card) => { const i = p.hand.indexOf(card); if (i >= 0) st.discard.push(...p.hand.splice(i, 1)) }
// play one card; returns an error text if it cannot be played
function playCard(st, pid, card, args = {}) {
  const err = cardError(st, pid, card, args)
  if (err) return err
  const p = st.p[pid]
  if (card === 'order') {
    p.goods -= ORDER.goods; p.orders++
    log(st, '{0} 接了一张订单', '{0} takes a big order', { who: pid })
  } else if (card === 'feast') {
    spend(p, FEAST.cost); p.rep = Math.min(REP_MAX, p.rep + FEAST.rep); p.feast++
    log(st, '{0} 设宴请客', '{0} holds a banquet', { who: pid })
  } else if (card === 'lure') {
    p.lure[args.area] = true
    log(st, `{0} 为${AREAS[args.area].zh}揽客`, `{0} touts for the ${AREAS[args.area].en.toLowerCase()}`, { who: pid })
  } else if (card === 'poach') {
    const job = args.job, s = STAFF[job]
    spend(p, s.cost)
    if (args.target == null) {
      st.board.splice(st.board.indexOf(job), 1)
      log(st, `{0} 请来了${s.zh}`, `{0} hires the ${s.en.toLowerCase()}`, { who: pid })
    } else {
      const q = st.p[args.target]
      q.staff.splice(q.staff.indexOf(job), 1)
      q.robbed = st.night
      receive(q, s.cost)
      log(st, `{0} 挖走了 {1} 的${s.zh}`, `{0} takes {1}’s ${s.en.toLowerCase()}`, { who: pid, to: args.target })
    }
    p.staff.push(job)
  } else if (card === 'poison') {
    st.poisons.push({ by: pid, target: args.target, area: args.area }) // nobody hears of it until the doors open
  } else if (card === 'ward') p.safe = true
  toss(st, p, card)
  return null
}

// ---- the doors open ----
function judge(st, ctx) {
  const N = st.ids.length, event = EVENTS[st.event], ids = st.ids
  st.turn = null
  const rep = {} // what each player's night came to
  for (const id of ids) {
    const p = st.p[id]
    if (p.listing) { p.goods += p.listing.qty; p.listing = null }
    rep[id] = { sales: [], lodgers: 0, rooms: 0, casino: null, orders: 0, feast: 0, vip: 0, fine: 0, repWas: p.rep, served: 0, short: false }
  }
  const at = Object.fromEntries(ids.map((id) => [id, st.p[id].inn ? posts(st.p[id]) : {}]))
  // an order whose keeper was taken away is off
  for (const id of ids) {
    const p = st.p[id]
    if (p.orders && !hasGoodsPost(p)) {
      p.goods += ORDER.refund * p.orders; p.orders = 0; p.rep = Math.max(0, p.rep - 1)
      log(st, '{0} 的订单交不了货，作废', '{0}’s order falls through', { who: id })
    }
  }
  // poisonings come to light, unsigned
  const halved = {}
  for (const x of st.poisons) {
    const q = st.p[x.target], a = AREAS[x.area]
    const blocked = q.hand.includes('ward')
    st.poisoned.push({ ...x, night: st.night, blocked })
    if (blocked) { toss(st, q, 'ward'); log(st, '有人给 {0} 下毒，被护身挡掉了', 'A poisoning at {0}’s is stopped by a talisman', { who: x.target }); continue }
    if (x.area === 'casino') q.heat = Math.min(HEAT.max, q.heat + POISON_HEAT)
    else { (halved[x.target] ||= {})[x.area] = true; q.rep = Math.max(0, q.rep - POISON_REP) }
    log(st, `{0} 的${a.zh}被人下毒`, `Somebody poisons {0}’s ${a.en.toLowerCase()}`, { who: x.target })
  }
  const demand = {}
  for (const k of AREA_KEYS) demand[k] = Math.ceil((k === 'rooms' ? Math.ceil(DEMAND.rooms * N) : DEMAND[k] * N) * (event.mult?.[k] ?? 1))
  const attract = (id, k) => {
    const p = st.p[id]
    return Math.max(1, p.rep + p.lv[k] + (at[id][k] === 'waiter' ? 2 : 0) + (has(p, 'boss') ? 2 : 0) + (p.lure[k] ? LURE_PULL : 0) - (p.works === st.night ? 3 : 0))
  }
  const worth = Object.fromEntries(ids.map((id) => [id, estimate(st, id)]))
  // customers of one kind spread over everybody who offers it, by draw
  const share = (k, room) => {
    const list = ids.filter((id) => at[id][k] && (k !== 'casino' || st.p[id].casino)).map((id) => {
      let cap = room(id)
      if (halved[id]?.[k]) cap = Math.floor(cap / 2)
      return { id, a: attract(id, k), cap, got: 0 }
    })
    if (!list.length) return list
    for (const e of list) if (st.p[e.id].lure[k]) e.got = Math.min(N, e.cap) // touted guests come only to their host
    const sum = list.reduce((s, e) => s + e.a, 0)
    let left = demand[k]
    for (const e of list) { const n = Math.min(e.cap - e.got, Math.floor(demand[k] * e.a / sum)); e.got += n; left -= n }
    const queue = list.slice().sort((a, b) => b.a - a.a || worth[a.id] - worth[b.id])
    while (left > 0) {
      let moved = false
      for (const e of queue) if (left > 0 && e.got < e.cap) { e.got++; left--; moved = true }
      if (!moved) break
    }
    return list
  }
  const goodsArea = (k) => {
    const room = (id) => Math.min(capOf(st, st.p[id], k, at[id][k]), st.p[id].goods)
    const stock = Object.fromEntries(ids.map((id) => [id, st.p[id].goods]))
    for (const e of share(k, room)) {
      const p = st.p[e.id], n = e.got, unit = unitOf(p, k, at[e.id][k])
      const full = capOf(st, p, k, at[e.id][k])
      const short = stock[e.id] < full && n >= stock[e.id] // the goods ran out before the seats did
      p.goods -= n
      rep[e.id].served += n
      if (short) rep[e.id].short = true
      rep[e.id].sales.push({ area: k, n, unit, sum: n * unit, short })
    }
  }
  for (const k of ['wine', 'kitchen', 'tea', 'counter']) goodsArea(k)
  // lodging: a guest stays two nights at the price of the night they came
  for (const id of ids) st.p[id].guests = st.p[id].guests.filter((g) => g.left > 0)
  const empty = (id) => Math.max(0, capOf(st, st.p[id], 'rooms') - st.p[id].guests.length)
  for (const e of share('rooms', empty)) {
    const price = unitOf(st.p[e.id], 'rooms')
    for (let i = 0; i < e.got; i++) st.p[e.id].guests.push({ price, left: 2 })
    rep[e.id].lodgers = e.got
  }
  for (const id of ids) for (const g of st.p[id].guests) { rep[id].rooms += g.price; g.left--; rep[id].served++ }
  goodsArea('stable')
  // the dice rooms, then the police
  const tables = share('casino', (id) => capOf(st, st.p[id], 'casino'))
  for (const id of ids) {
    const p = st.p[id]
    if (!p.lv.casino) continue
    if (!p.casino || !at[id].casino) { p.heat = Math.max(0, p.heat - HEAT.close); rep[id].casino = { open: false }; continue }
    p.heat = Math.min(HEAT.max, p.heat + HEAT.open)
    const n = tables.find((e) => e.id === id)?.got || 0, unit = unitOf(p, 'casino')
    const risk = Math.min(100, p.heat * HEAT.step + (st.tight ? HEAT.tight : 0))
    if (!p.safe && Math.random() * 100 < risk) {
      const fine = at[id].casino === 'guard' ? Math.floor(FINE / 2) : FINE
      rep[id].fine = fine
      p.rep = Math.max(0, p.rep - RAID_REP)
      p.heat = HEAT.after
      rep[id].casino = { open: true, n, sum: 0, caught: true }
      log(st, `{0} 的赌坊被官府查了，罚 ${fine} 银`, `{0}’s dice room is raided: fined ${fine}`, { who: id })
    } else rep[id].casino = { open: true, n, sum: n * unit, caught: false }
  }
  // honoured guests go to the most famous houses, one each
  let vips = Math.ceil(N / 4) + (event.vip || 0)
  const famous = ids.filter((id) => st.p[id].inn && st.p[id].rep >= VIP.rep).sort((a, b) => st.p[b].rep - st.p[a].rep || Object.keys(at[b]).length - Object.keys(at[a]).length || worth[a] - worth[b])
  for (const id of famous.slice(0, vips)) rep[id].vip = VIP.pay
  // fame, then the books
  for (const id of ids) {
    const p = st.p[id], r = rep[id]
    if (p.inn) {
      let d = 0
      if (!r.short && r.served >= BUSY) d++
      if (at[id].tea) d++
      if (at[id].tea === 'teller') d++
      if (r.short) d--
      p.rep = Math.max(0, Math.min(REP_MAX, p.rep + d))
    }
    r.orders = p.orders * (ORDER.pay + (p.lv.stable ? ORDER.stable : 0) + (at[id].stable === 'guard' ? ORDER.guard : 0))
    r.feast = p.feast * FEAST.pay
    const takings = r.sales.reduce((a, s) => a + s.sum, 0) + r.rooms + (r.casino?.sum || 0) + r.orders + r.feast + r.vip
    p.lastRev = takings
    p.revenue += takings + p.now.earned
    const repaid = Math.min(takings, p.debt)
    p.debt -= repaid
    p.cash += takings - repaid
    const wages = wagesOf(p), upkeep = upkeepOf(p), bill = wages + upkeep + r.fine
    p.wages += wages
    const paid = Math.min(p.cash, bill)
    p.cash -= paid
    p.debt += bill - paid
    if (p.debt && !has(p, 'clerk')) p.debt += Math.ceil(p.debt * DEBT_RATE)
    const income = takings + p.now.earned, expense = p.now.spent + bill
    Object.assign(r, { wages, upkeep, income, expense, net: income - expense, cash: p.cash, rep: p.rep, heat: p.heat, debt: p.debt })
  }
  st.report = { night: st.night, demand, tight: st.tight, players: rep }
  st.final = st.caller.length > 0 || st.night >= lastNight(st)
  st.phase = 'result'
  arm(st, ctx, T.result)
}

function finish(st, ctx) {
  const ids = st.ids
  const score = Object.fromEntries(ids.map((id) => [id, estimate(st, id)]))
  const measures = {
    revenue: (p) => p.revenue,
    rep: (p) => p.rep,
    levels: (p) => levels(p),
    thrift: (p) => p.revenue / Math.max(1, p.wages),
  }
  st.awards = {}
  for (const [key, f] of Object.entries(measures)) {
    const top = Math.max(...ids.map((id) => f(st.p[id])))
    if (top <= 0) continue
    const who = ids.filter((id) => f(st.p[id]) === top)
    st.awards[key] = who
    for (const id of who) score[id] += SCORE.ach / who.length
  }
  for (const id of ids) score[id] = Math.round(score[id] * 10) / 10
  st.score = score
  st.rank = ids.slice().sort((a, b) => score[b] - score[a] || st.p[b].rep - st.p[a].rep || st.p[b].cash - st.p[a].cash)
  st.winner = st.rank[0]
  st.phase = 'over'
  log(st, '{0} 的客栈冠绝江湖', '{0} runs the finest inn in the land', { who: st.winner })
  arm(st, ctx, null)
}
const afterResult = (st, ctx) => (st.final ? finish(st, ctx) : startNight(st, ctx))

export const canCall = (st, pid) => dragon(st) && st.phase === 'open' && !st.caller.includes(pid) && st.p[pid].cash >= DRAGON.goal && !st.p[pid].debt

function advance(st, ctx) {
  if (st.phase === 'open') toPrep(st, ctx)
  else if (st.phase === 'prep') toTurns(st, ctx)
  else if (st.phase === 'turns') nextTurn(st, ctx)
  else if (st.phase === 'result') afterResult(st, ctx)
}

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next') { if (!ctx?.isHost) return NO; advance(st, ctx); return null }
  if (!st.ids.includes(pid) || st.phase === 'over') return NO
  const p = st.p[pid], prep = st.phase === 'prep', mine = st.phase === 'turns' && st.turn === pid
  const act = (error, run) => { if (error) return error; run(); return null }
  switch (a) {
    case 'ready': {
      if (st.phase !== 'open' && !prep) return NO
      p.ready = true
      if (st.ids.every((id) => st.p[id].ready || ctx?.online?.(id) === false)) advance(st, ctx)
      return null
    }
    case 'discard': return act(st.phase === 'open' && p.hand.length > HAND_MAX && p.hand.includes(msg.card) ? null : NO, () => toss(st, p, msg.card))
    case 'call': return act(canCall(st, pid) ? null : NO, () => { st.caller.push(pid); log(st, '{0} 喊了收山！今晚是最后一晚', '{0} calls it: tonight is the last night', { who: pid }) })
    case 'inn': return act(prep ? innError(st, pid) : NO, () => {
      spend(p, INN_COST); p.inn = true; p.lv.rooms = 1
      log(st, '{0} 买下了客栈', '{0} buys an inn', { who: pid })
    })
    case 'build': return act(prep ? buildError(st, pid, msg.area) : NO, () => {
      const k = msg.area, cost = priceToRaise(st, pid, k)
      spend(p, cost); p.spent += cost; p.built++; p.lv[k] = (p.lv[k] || 0) + 1
      const zh = AREAS[k].zh, en = AREAS[k].en.toLowerCase()
      if (p.lv[k] === 1) log(st, `{0} 建了${zh}`, `{0} builds the ${en}`, { who: pid })
      else log(st, `{0} 把${zh}升到 ${p.lv[k]} 级`, `{0} raises the ${en} to level ${p.lv[k]}`, { who: pid })
    })
    case 'hire': return act(prep ? hireError(st, pid, msg.job) : NO, () => { spend(p, STAFF[msg.job].cost); p.staff.push(msg.job) })
    case 'fire': return act(prep && p.staff.includes(msg.job) ? null : NO, () => { p.staff.splice(p.staff.indexOf(msg.job), 1) })
    case 'goods': return act(prep ? goodsError(st, pid, msg.n) : NO, () => { spend(p, msg.n * marketPrice(st)); p.goods += msg.n })
    case 'credit': return act(prep ? creditError(st, pid, msg.n) : NO, () => { p.debt += msg.n * marketPrice(st); p.now.spent += msg.n * marketPrice(st); p.goods += msg.n; p.credit += msg.n })
    case 'list': return act(prep || st.phase === 'turns' ? listError(st, pid, msg.qty, msg.price) : NO, () => {
      p.goods += p.listing?.qty || 0
      p.listing = msg.qty ? { qty: msg.qty, price: msg.price } : null
      p.goods -= msg.qty
    })
    case 'buyFrom': return act(prep || mine ? buyFromError(st, pid, msg.from, msg.n) : NO, () => {
      const q = st.p[msg.from], cost = msg.n * q.listing.price
      spend(p, cost); receive(q, cost)
      p.goods += msg.n; q.listing.qty -= msg.n
      if (!q.listing.qty) q.listing = null
      log(st, `{0} 向 {1} 买了 ${msg.n} 份货`, `{0} buys ${msg.n} goods from {1}`, { who: pid, to: msg.from })
    })
    case 'rumor': return act(prep ? rumorError(st, pid, msg.kind) : NO, () => { spend(p, RUMOR_COST); p.rumor = msg.kind })
    case 'casino': return act((prep || st.phase === 'turns') && p.lv.casino ? null : NO, () => { p.casino = !!msg.open })
    case 'queue': {
      if (!(prep || st.phase === 'turns') || mine) return NO
      const list = Array.isArray(msg.plays) ? msg.plays.slice(0, HAND_MAX) : []
      const hand = p.hand.slice()
      for (const q of list) { const i = hand.indexOf(q?.card); if (i < 0) return NO; hand.splice(i, 1) }
      p.queue = list.map((q) => ({ card: q.card, args: { area: q.args?.area, job: q.args?.job, target: q.args?.target } }))
      return null
    }
    case 'play': return mine ? playCard(st, pid, msg.card, msg.args || {}) : NO
    case 'done': return act(mine ? null : NO, () => nextTurn(st, ctx))
    default: return NO
  }
}

export function onTimer(st, name, ctx) {
  if (st.phase !== 'over') advance(st, ctx)
}

export const ranking = (st) => st.rank ?? st.ids.slice().sort((a, b) => st.p[b].cash - st.p[a].cash || st.p[b].rep - st.p[a].rep)

export function pub(st) {
  const players = Object.fromEntries(st.ids.map((id) => {
    const p = st.p[id]
    return [id, {
      inn: p.inn, lv: p.lv, staff: p.staff, posts: p.inn ? posts(p) : {}, rep: p.rep, heat: p.heat, cash: p.cash, debt: p.debt, tier: tierOf(p),
      listing: p.listing, ready: p.ready, guests: p.guests.filter((g) => g.left > 0).length, protected: !robbable(st, id), works: p.works === st.night,
    }]
  }))
  return {
    version: st.version, ids: st.ids, order: st.order, night: st.night, nights: lastNight(st), phase: st.phase, deadline: st.deadline, turn: st.turn,
    event: st.event, price: marketPrice(st), shut: marketShut(st), board: st.board, players, log: st.log, seq: st.seq,
    rumours: st.phase === 'turns' || st.phase === 'result' ? st.rumours : [],
    announced: st.event === 'raids', report: st.report, final: st.final, caller: st.caller,
    winner: st.winner, rank: st.rank, score: st.score, awards: st.awards, poisons: st.phase === 'over' ? st.poisoned : null,
  }
}
export function priv(st, pid) {
  const p = st.p[pid]
  if (!p) return null
  return {
    hand: p.hand, goods: p.goods, built: p.built, store: storeOf(p), casino: p.casino, safe: p.safe, queue: p.queue, queueFail: p.queueFail,
    rumor: p.rumor, orders: p.orders, lure: p.lure, spent: p.now.spent, earned: p.now.earned, wanted: wanted(st, pid), stock: p.stock,
    creditLeft: CREDIT - p.credit, worth: estimate(st, pid), canCall: canCall(st, pid), poisoned: st.poisons.filter((x) => x.by === pid).length,
  }
}
