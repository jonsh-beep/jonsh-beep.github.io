// 妖灵夜市 Spirit Night Market: roll dice, shops pay out, buy one shop or landmark a turn.
// 普通: four landmarks wins. 长夜版 / 深夜场: dearer landmarks, four more shops, a night event every round, and the
// 天灯台 (lit after any five of the other six) wins.
// Meeting the goal does not end the game on the spot: the round is played out so every seat has had the same turns.
export const defaults = { coins: 3, mode: 'standard' }
const T = { roll: 15000, reroll: 10000, steal: 20000, buy: 30000, skip: 4000 } // skip: nothing is affordable, so the turn moves on
export const CAP = 70 // rounds after which the richest builder wins
export const STOCK = 6
// Tables of 6 to 10 (2 to 5 play exactly as they always have): fuller shelves, a take-a-shop roll reaches at most
// TAKES rivals, cheaper landmarks and shorter clocks, so twice the players do not mean twice the evening
export const BIG = 6
export const BIG_T = { roll: 12000, reroll: 8000, steal: 20000, buy: 20000, skip: 3000 }
export const BIG_MARKS = 0.8 // landmarks cost this much of the list price
export const TAKES = 4
export const isBig = (st) => st.order.length >= BIG
export const clocks = (st) => (isBig(st) ? BIG_T : T)
export const takesFor = (st) => Math.min(TAKES, st.order.length - 1)
export const bigPrice = (price) => Math.round(price * BIG_MARKS)
// the God of Wealth helps whoever is worth the least, so a slow start is not the end of the game
export const RELIEF = { from: { standard: 10, long: 10, super: 5 }, every: 5, coins: { standard: 10, long: 20, super: 30 }, rise: { standard: 0, long: 20, super: 20 } }
export const reliefLap = (lap, mode = 'standard') => RELIEF.from[mode] + Math.max(0, Math.ceil((lap - RELIEF.from[mode]) / RELIEF.every)) * RELIEF.every // this round or the next one that pays
// what the gift at that round is worth: in the long modes each one is bigger than the last
export const reliefCoins = (lap, mode = 'standard') => RELIEF.coins[mode] + RELIEF.rise[mode] * ((reliefLap(lap, mode) - RELIEF.from[mode]) / RELIEF.every)

// shops sell out, so the shelves are filled again every few rounds
export const RESTOCK = { from: 10, every: 5 }
// 抢铺时间: late on the market gets wilder: a third die brings 13 to 18 into play (13-14 raid, 15-16 take a shop,
// 17-18 take a landmark), and nothing is limited any more: no shop sells out and the one-each shops may be bought again
export const LATE = { from: 15 }
export const isLate = (st) => (st.lap || 1) >= LATE.from
// the coin for ending your own roll with an empty purse grows as prices do: [from this round, coins]
export const ALMS = [[15, 10], [10, 5], [1, 1]]
export const almsCoins = (lap = 1) => ALMS.find(([from]) => lap >= from)[1]
// long modes: a Harbour owner whose own roll brings no coin and nothing to take is paid this instead
export const HARBOUR_DRY = { long: 5, super: 10 }
// 天灾: now and then fire takes the top earner's extra copies of one shop, never leaving fewer than `keep`
export const DISASTER = { from: 10, gap: 5, keep: 3, most: 3 }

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
  arch: { zh: '灵门', en: 'Spirit Gate', cost: 10, zhd: '包子铺、茶摊、酒楼每张多收 1', end: 'Bakery, Cafe and Restaurant each earn +1' },
  stage: { zh: '茶楼', en: 'Tea House', cost: 16, zhd: '掷出对子再走一回合', end: 'Doubles give another turn' },
  tower: { zh: '钟楼', en: 'Bell Tower', cost: 22, zhd: '每回合可重掷一次', end: 'Re-roll once per turn' },
}
export const SHOP_KEYS = Object.keys(SHOPS)
export const MARK_KEYS = Object.keys(MARKS)

// ---- the long nights ----
export const MODES = {
  standard: { zh: '普通', en: 'Normal', cap: 70 },
  long: { zh: '长夜版', en: 'Long Night', cap: 80, target: 21 },
  super: { zh: '深夜场', en: 'Late Night', cap: 120, target: 30 },
}
export const NIGHT_SHOPS = {
  flower: { zh: '花圃', en: 'Flower Garden', cost: 2, on: [4], type: 'all', pay: 1, produce: true },
  boat: { zh: '渔船', en: 'Fishing Boat', cost: 4, on: [8], type: 'all', pay: 2 },
  pawn: { zh: '当铺', en: 'Pawn Shop', cost: 3, on: [4], type: 'own', pay: 1, indoor: true },
  taxman: { zh: '税吏亭', en: 'Tax Booth', cost: 7, on: [8], type: 'grab', pay: 0, stock: 5 }, // the one purple shop you may own several of
}
export const ALL_SHOPS = { ...SHOPS, sugar: { ...SHOPS.sugar, indoor: true }, ...NIGHT_SHOPS }
export const TAX_CAP = 5
// a Tax Booth owner also pays less whenever a shop or a raid charges them: this much a booth, up to a limit
export const TAX_OFF = { each: 1, most: 3 }
export const taxOff = (st, pid) => Math.min(TAX_OFF.most, TAX_OFF.each * (st.shops[pid]?.taxman || 0))
const nightMark = (zh, en, long, sup, zhd, end) => ({ zh, en, cost: { long, super: sup }, zhd, end })
export const NIGHT_MARKS = {
  station: nightMark('石桥', 'Bridge', 22, 30, '可掷 2 颗：自己回合两颗骰子和总数都算', 'Roll 2: on your turn each die and the total count'),
  arch: nightMark('灵门', 'Spirit Gate', 50, 90, '包子铺、茶摊、酒楼每张多收 1；夜巡夜轮流当巡夜人收钱', 'Bakery, Cafe and Restaurant +1; on watch nights take turns collecting as the watchman'),
  harbor: nightMark('码头', 'Harbour', 60, 115, `渔船收入翻倍；自己掷完没进账，补你钱（长夜版 ${HARBOUR_DRY.long}、深夜场 ${HARBOUR_DRY.super}）`, `Boats pay double; if your own roll brings nothing you get ${HARBOUR_DRY.long} (Late Night ${HARBOUR_DRY.super})`),
  bank: nightMark('钱庄', 'Bank', 70, 135, '每轮挡掉最大的一笔付款（收钱的人也有钱庄就照样收到），不怕夜巡，回合开始 +1', 'Blocks your biggest charge once a round (a collector with a Bank is still paid), safe from the watch, +1 a turn'),
  stage: nightMark('茶楼', 'Tea House', 95, 175, '掷出对子再走一回合', 'Doubles give another turn'),
  tower: nightMark('钟楼', 'Bell Tower', 110, 210, '每回合可重掷一次', 'Re-roll once per turn'),
  lantern: nightMark('天灯台', 'Sky Lantern', 170, 110, '先建另外六座中的任意五座；点亮后打完这一轮分胜负', 'Needs any 5 of the other 6; light it, then the round is played out'),
}
export const BEACONS = 3 // 深夜场: the lantern is lit in three payments
export const EVENTS = {
  calm: { zh: '晴夜', en: 'Clear night', zhd: '一切照常', end: 'Nothing changes', icon: '🌙' },
  rain: { zh: '雨夜', en: 'Rainy night', zhd: '包子铺、茶摊、酒楼不收钱；乳酪坊、当铺多收 1', end: 'Bakery, Cafe, Restaurant earn 0; Cheese and Pawn +1', icon: '🌧️' },
  fair: { zh: '庙会', en: 'Temple fair', zhd: '蓝铺收入翻倍', end: 'Blue shops pay double', icon: '🎪' },
  watch: { zh: '夜巡', en: 'Night watch', zhd: '超过限额的铜钱罚一半', end: 'Lose half of what you hold above the limit', icon: '🏮' },
  price: { zh: '涨价', en: 'Price rise', zhd: '店铺贵 1，还没人买过的店便宜 1', end: 'Shops +1; shops nobody has bought -1', icon: '📈' },
  disaster: { zh: '天灾', en: 'Disaster', zhd: `收入最高的人，超过 ${DISASTER.keep} 张的店起火`, end: `Fire takes the top earner's shops above ${DISASTER.keep} copies`, icon: '🔥' },
}
export const WATCH_LIMIT = { long: 40, super: 90 } // coins you may hold on a watch night
// on a night-watch night the owners of this landmark take turns as the watchman, and everyone else pays them
export const WATCH_MARK = 'arch'
export const WATCH_MIN = { long: 5, super: 10 } // the least each rival pays the watchman
export const NIGHT_PAY = 2 // long modes: blue and green shops draw this many times as much from the bank
export const isNight = (st) => !!st.mode && st.mode !== 'standard'
export const shopKeys = (st) => (isNight(st) ? Object.keys(ALL_SHOPS) : SHOP_KEYS)
export const markKeys = (st) => (isNight(st) ? Object.keys(NIGHT_MARKS) : MARK_KEYS)
export const markInfo = (st, k) => {
  const m = isNight(st) ? { ...NIGHT_MARKS[k], cost: NIGHT_MARKS[k].cost[st.mode] } : MARKS[k]
  return isBig(st) ? { ...m, cost: bigPrice(m.cost) } : m
}
// copies of a shop on the market: in proportion to the table from 6 players on
export const stockFor = (k, players) => {
  const base = ALL_SHOPS[k].stock || STOCK
  return players >= BIG ? Math.ceil((base * players) / 5) : base
}
export function costOf(st, k) {
  if (markKeys(st).includes(k)) return markInfo(st, k).cost
  const c = ALL_SHOPS[k].cost
  return st.night === 'price' ? (st.supply[k] >= stockFor(k, st.order.length) ? Math.max(1, c - 1) : c + 1) : c
}
// the night for `round`: never the same twice running, and a disaster only late enough and well apart
export function nightPool(prev, round, lastDisaster) {
  const ripe = round >= DISASTER.from && !(lastDisaster && round - lastDisaster < DISASTER.gap)
  return Object.keys(EVENTS).filter((k) => k !== prev && (k !== 'disaster' || ripe))
}
const drawNight = (prev, round, lastDisaster) => { const pool = nightPool(prev, round, lastDisaster); return pool[Math.floor(Math.random() * pool.length)] }

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const die = () => 1 + Math.floor(Math.random() * 6)
export const has = (st, pid, mark) => st.marks[pid].includes(mark)

export function create(ids, settings = {}, ctx) {
  const coins = settings.coins === 8 ? 8 : 3
  const mode = MODES[settings.mode] ? settings.mode : 'standard'
  const st = {
    mode, order: ids.slice(), seq: 0, events: [], turnNo: 1, turn: ids[0], phase: 'roll', dice: null, rollNo: 0, flows: [], rerolled: false, winner: null, deadline: null,
    coins: Object.fromEntries(ids.map((p) => [p, coins])),
    shops: Object.fromEntries(ids.map((p) => [p, { candy: 1, bun: 1 }])),
    marks: Object.fromEntries(ids.map((p) => [p, []])),
  }
  st.supply = Object.fromEntries(shopKeys(st).map((k) => [k, stockFor(k, ids.length)]))
  st.lap = 1
  st.ledger = [{ lap: 1, by: ids[0], sum: null, rows: [] }]
  if (isNight(st)) Object.assign(st, { round: 1, night: 'calm', nextNight: drawNight('calm', 2), shield: {}, fired: [], beacons: Object.fromEntries(ids.map((p) => [p, 0])) })
  log(st, 'start')
  arm(st, ctx, clocks(st).roll)
  return st
}

// how much one player's copies of a shop earn when it fires
export function earn(st, pid, key) {
  const s = ALL_SHOPS[key], n = st.shops[pid][key] || 0
  if (!n) return 0
  if (s.stall && st.night === 'rain') return 0
  let pay = s.pay
  if (key === 'boat' && has(st, pid, 'harbor')) pay *= 2
  if (key === 'pawn') pay = Math.max(1, st.marks[pid].length)
  if (isNight(st) && (s.type === 'all' || s.type === 'own')) pay *= NIGHT_PAY
  const mult = s.per ? s.per.reduce((a, k) => a + (st.shops[pid][k] || 0), 0) : 1
  let unit = pay * mult + (s.stall && has(st, pid, 'arch') ? 1 : 0)
  if (s.indoor && st.night === 'rain') unit += 1
  if (s.type === 'all' && st.night === 'fair') unit *= 2
  return n * unit
}

// all money movements for a roll of `sum` by `roller`; mutates coins and returns the list.
// `own` is the set of numbers the roller's shops answer to (more than the total with the long-night Bridge).
export function settle(st, roller, sum, own = [sum]) {
  // the Bank turns away the biggest charge of the roll, so the money is walked through once on a copy to find it
  const spare = {}
  if (isNight(st)) {
    const owed = []
    walk({ ...st, coins: { ...st.coins } }, roller, sum, own, {}, (c) => owed.push(c))
    for (const c of owed) if (has(st, c.from, 'bank') && !st.shield[c.from] && !(spare[c.from]?.amt >= c.amt)) spare[c.from] = c
  }
  return walk(st, roller, sum, own, spare)
}
function walk(st, roller, sum, own, spare, seen) {
  const flows = [], keys = shopKeys(st)
  const tag = (k, mine) => ({
    ...(mine && !ALL_SHOPS[k].on.includes(sum) ? { via: 'bridge' } : {}),
    ...(st.night === 'fair' && ALL_SHOPS[k].type === 'all' || st.night === 'rain' && ALL_SHOPS[k].indoor ? { ev: st.night } : {}),
  })
  const move = (from, to, amt, k, more = {}) => {
    const off = from ? Math.max(0, Math.min(taxOff(st, from), amt)) : 0, due = amt - off
    const extra = off ? { ...more, off } : more
    const n = from ? Math.min(due, st.coins[from]) : due
    if (n <= 0) return
    if (from) seen?.({ from, to, k, amt: due })
    // once a round the Bank turns a charge away. A collector who owns a Bank too is still paid, out of the bank
    if (from && spare[from]?.to === to && spare[from].k === k) {
      st.shield[from] = true
      flows.push({ from, to, n: 0, k: 'shield' })
      if (has(st, to, 'bank')) { st.coins[to] += n; flows.push({ from: null, to, n, k, ...extra, covered: from }) }
      return
    }
    if (from) st.coins[from] -= n
    st.coins[to] += n
    flows.push({ from, to, n, k, ...extra })
  }
  const at = st.order.indexOf(roller), len = st.order.length
  const others = Array.from({ length: len - 1 }, (_, i) => st.order[(at - 1 - i + len * 2) % len]) // counter-clockwise from the roller
  const firing = (type, nums) => keys.filter((k) => ALL_SHOPS[k].type === type && ALL_SHOPS[k].on.some((v) => nums.includes(v)))
  for (const q of others) for (const k of firing('take', [sum])) move(roller, q, earn(st, q, k), k, tag(k, false))
  for (const p of st.order) for (const k of firing('all', p === roller ? own : [sum])) move(null, p, earn(st, p, k), k, tag(k, p === roller))
  for (const k of firing('own', own)) move(null, roller, earn(st, roller, k), k, tag(k, true))
  for (const k of firing('grab', own)) {
    if (!st.shops[roller][k]) continue
    // each Tax Booth raises the most it takes, never past half the gap
    for (const q of others) move(q, roller, k === 'taxman' ? Math.min(TAX_CAP * st.shops[roller][k], Math.floor((st.coins[q] - st.coins[roller]) / 2)) : ALL_SHOPS[k].pay * st.shops[roller][k], k, tag(k, true))
  }
  if (isLate(st) && (sum === 13 || sum === 14) && others.length) {
    const rich = others.reduce((a, q) => (st.coins[q] > st.coins[a] ? q : a))
    move(rich, roller, Math.floor(st.coins[rich] / 2), 'raid')
  }
  if (isNight(st) && has(st, roller, 'harbor') && !flows.some((f) => f.to === roller && f.n > 0) && !stealKindFor(st, roller, sum)) move(null, roller, HARBOUR_DRY[st.mode], 'harbor')
  if (st.coins[roller] === 0) move(null, roller, almsCoins(st.lap), 'alms')
  return flows
}

// ---- the money history: one entry a turn with every coin in or out and why, for the last 3 rounds ----
export const HISTORY_ROUNDS = 3
function entry(st) {
  if (!st.ledger?.length) st.ledger = [{ lap: st.lap || 1, by: st.turn, sum: null, rows: [] }]
  return st.ledger[st.ledger.length - 1]
}
const note = (st, row) => entry(st).rows.push(row)
function nextEntry(st) {
  st.ledger = [...(st.ledger || []), { lap: st.lap, by: st.turn, sum: null, rows: [] }].filter((e) => e.lap >= st.lap - HISTORY_ROUNDS)
}

function throwDice(st, n, ctx) {
  st.dice = Array.from({ length: n }, die)
  st.rollNo++
  st.flows = []
  if (isNight(st)) st.fired = []
  log(st, 'roll', st.turn, { dice: st.dice })
  if (has(st, st.turn, 'tower') && !st.rerolled) { st.phase = 'reroll'; return arm(st, ctx, clocks(st).reroll) }
  resolve(st, ctx)
}
export const total = (st) => (st.dice || []).reduce((a, b) => a + b, 0)
export function firedBy(st) {
  const sum = total(st)
  return isNight(st) && st.dice.length === 2 && has(st, st.turn, 'station') ? [...new Set([st.dice[0], st.dice[1], sum])] : [sum]
}
function resolve(st, ctx) {
  const own = firedBy(st)
  if (isNight(st)) st.fired = own
  st.flows = settle(st, st.turn, total(st), own)
  entry(st).sum = total(st)
  st.flows.forEach((f) => note(st, f))
  log(st, 'pay', st.turn, { sum: total(st) })
  const raid = st.flows.find((f) => f.k === 'raid')
  if (raid) log(st, 'raid', st.turn, { from: raid.from || raid.covered, n: raid.n, sum: total(st) })
  const kind = stealKindFor(st, st.turn, total(st))
  // one clock for the whole steal, however many rivals there are to pick from
  if (kind) { st.stealKind = kind; st.picked = []; st.phase = 'steal'; return arm(st, ctx, clocks(st).steal) }
  toShop(st, ctx)
}
const buyable = (st, pid) => [...markKeys(st), ...shopKeys(st)].filter((k) => canBuy(st, pid, k))
function toShop(st, ctx) {
  st.phase = 'buy'
  st.skip = !buyable(st, st.turn).length
  arm(st, ctx, st.skip ? clocks(st).skip : clocks(st).buy)
}
// what a roll of `sum` lets this player take: 17-18 a landmark, else (15 and up) a shop from every rival
export function stealKindFor(st, pid, sum) {
  if (!isLate(st) || sum < 15) return null
  if (sum >= 17 && markStealable(st, pid).length) return 'mark'
  return stealable(st, pid).length ? 'shop' : null
}

// every rival's shop the thief may take
export const stealable = (st, thief) => st.order.filter((q) => q !== thief).flatMap((from) =>
  Object.keys(st.shops[from]).filter((k) => st.shops[from][k] > 0 && !(ALL_SHOPS[k].unique && !isLate(st) && st.shops[thief][k])).map((k) => ({ from, k })))
// every rival's landmark the thief does not have yet (the lantern ends the game, so it is never up for grabs)
export const markStealable = (st, thief) => st.order.filter((q) => q !== thief).flatMap((from) =>
  st.marks[from].filter((k) => k !== 'lantern' && !has(st, thief, k)).map((k) => ({ from, k })))
const onOffer = (st, thief) => (st.stealKind === 'mark' ? markStealable(st, thief) : stealable(st, thief).filter((x) => !st.picked?.includes(x.from)))
// the dearest one, from whoever holds the most coins
const bestSteal = (st, thief) => {
  const price = (k) => (st.stealKind === 'mark' ? markInfo(st, k).cost : ALL_SHOPS[k].cost)
  return onOffer(st, thief).sort((a, b) => price(b.k) - price(a.k) || st.coins[b.from] - st.coins[a.from])[0]
}
function steal(st, { from, k }, ctx) {
  const thief = st.turn, mark = st.stealKind === 'mark'
  if (mark) {
    st.marks[from] = st.marks[from].filter((x) => x !== k)
    st.marks[thief] = [...st.marks[thief], k]
  } else {
    st.shops[from][k]--
    st.shops[thief][k] = (st.shops[thief][k] || 0) + 1
  }
  note(st, { from, to: thief, n: 0, k: 'steal', key: k, ...(mark ? { mark } : {}) })
  log(st, 'steal', thief, { from, key: k, ...(mark ? { mark } : {}) })
  // one shop from every rival (from four of them at a big table): the clock runs until those picks are made
  if (!mark) { st.picked = [...(st.picked || []), from]; if (st.picked.length < takesFor(st) && onOffer(st, thief).length) return }
  toShop(st, ctx)
}

function restock(st) {
  if (st.lap < RESTOCK.from || (st.lap - RESTOCK.from) % RESTOCK.every) return
  // one for each player, but never a full shelf (the price rise counts a full shelf as untouched)
  for (const k of shopKeys(st)) st.supply[k] = Math.max(st.supply[k], Math.min(st.order.length, stockFor(k, st.order.length) - 1))
  log(st, 'restock')
}

export function canBuy(st, pid, key) {
  if (typeof key !== 'string') return false
  if (markKeys(st).includes(key)) {
    if (has(st, pid, key) || st.coins[pid] < costOf(st, key)) return false
    return !(isNight(st) && key === 'lantern' && st.marks[pid].length < 5)
  }
  if (!shopKeys(st).includes(key)) return false
  if (st.coins[pid] < costOf(st, key)) return false
  return isLate(st) || (st.supply[key] > 0 && !(ALL_SHOPS[key].unique && st.shops[pid][key]))
}

const worth = (st, p) => st.marks[p].reduce((s, k) => s + markInfo(st, k).cost, 0) + (st.beacons?.[p] && !has(st, p, 'lantern') ? st.beacons[p] * markInfo(st, 'lantern').cost : 0)
// everything a player has, at list price: spending your coins does not make you poor
export const wealth = (st, p) => st.coins[p] + worth(st, p) + Object.entries(st.shops[p]).reduce((s, [k, n]) => s + n * ALL_SHOPS[k].cost, 0)
function relieve(st) {
  if (reliefLap(st.lap, st.mode || 'standard') !== st.lap) return []
  const all = st.order.map((p) => wealth(st, p)), low = Math.min(...all)
  const who = st.order.filter((p, i) => all[i] === low)
  if (who.length === st.order.length) return [] // everyone level: nobody is behind
  const n = reliefCoins(st.lap, st.mode || 'standard')
  for (const p of who) st.coins[p] += n
  st.relief = { lap: st.lap, who, n }
  log(st, 'relief', undefined, { who, n })
  return who
}
const rank = (st, a, b) => Number(has(st, b, 'lantern')) - Number(has(st, a, 'lantern')) || st.marks[b].length - st.marks[a].length || worth(st, b) - worth(st, a) || st.coins[b] - st.coins[a]
function finish(st, winner, ctx) {
  st.winner = winner; st.phase = 'over'
  log(st, 'win', winner)
  arm(st, ctx, null)
}
export const won = (st, pid) => (isNight(st) ? has(st, pid, 'lantern') : st.marks[pid].length >= MARK_KEYS.length)

// the post passes round the table: the first gate owner after whoever held it last
function nextGuard(st) {
  const from = st.order.indexOf(st.lastGuard) + 1
  const turn = [...st.order.slice(from), ...st.order.slice(0, from)]
  const guard = turn.find((p) => has(st, p, WATCH_MARK)) || null
  if (guard) st.lastGuard = guard
  return guard
}

// a new round brings the night that was announced, and announces the one after
function newRound(st) {
  st.round++
  st.night = st.nextNight
  if (st.night === 'disaster') st.lastDisaster = st.round
  st.nextNight = drawNight(st.night, st.round + 1, st.lastDisaster)
  st.shield = {}
  st.guard = st.night === 'watch' ? nextGuard(st) : null
  const fined = {}
  if (st.night === 'watch') for (const p of st.order) {
    if (p === st.guard || has(st, p, 'bank')) continue
    // the fine on a full purse; with a watchman on duty nobody gets away with less than the minimum
    const over = Math.max(0, Math.ceil((st.coins[p] - WATCH_LIMIT[st.mode]) / 2))
    const due = Math.min(st.coins[p], st.guard ? Math.max(over, WATCH_MIN[st.mode]) : over)
    if (!due) continue
    fined[p] = due
    st.coins[p] -= due
    if (st.guard) st.coins[st.guard] += due
  }
  const burned = st.night === 'disaster' ? strike(st) : []
  log(st, 'night', undefined, { night: st.night, fined, guard: st.guard, burned })
  return { fined, burned }
}

// what each player's shops have brought in over the rounds the history still shows
export function shopEarnings(st) {
  const out = Object.fromEntries(st.order.map((p) => [p, { total: 0 }])), keys = shopKeys(st)
  for (const e of st.ledger || []) {
    if (e.lap < st.lap - HISTORY_ROUNDS) continue
    for (const f of e.rows) if (f.n > 0 && out[f.to] && keys.includes(f.k)) { out[f.to][f.k] = (out[f.to][f.k] || 0) + f.n; out[f.to].total += f.n }
  }
  return out
}
// fire hits whoever's shops earned most: their best earner among those they hold more than `keep` of
function strike(st) {
  const earned = shopEarnings(st), top = Math.max(...st.order.map((p) => earned[p].total))
  const who = st.order.filter((p) => earned[p].total === top)
  if (!top || who.length === st.order.length) { st.disaster = { round: st.round, who: [], hits: [] }; return [] }
  const hits = []
  for (const pid of who) {
    const [k] = shopKeys(st).filter((x) => st.shops[pid][x] > DISASTER.keep)
      .sort((a, b) => (earned[pid][b] || 0) - (earned[pid][a] || 0) || ALL_SHOPS[b].cost - ALL_SHOPS[a].cost)
    if (!k) continue
    const n = Math.min(DISASTER.most, st.shops[pid][k] - DISASTER.keep), back = Math.floor(ALL_SHOPS[k].cost * n / 2)
    st.shops[pid][k] -= n
    st.coins[pid] += back
    hits.push({ pid, k, n, back })
  }
  st.disaster = { round: st.round, who, hits }
  return hits
}

function endTurn(st, ctx) {
  const pid = st.turn
  const again = has(st, pid, 'stage') && st.dice?.length === 2 && st.dice[0] === st.dice[1]
  const best = () => st.order.slice().sort((a, b) => rank(st, a, b))[0]
  // judged once the last seat has played: a landmark taken back before then no longer counts
  const reached = st.order.some((p) => won(st, p))
  if (reached && !again && pid === st.order[st.order.length - 1]) return finish(st, best(), ctx)
  if (st.turnNo >= MODES[st.mode || 'standard'].cap * st.order.length) return finish(st, best(), ctx)
  if (reached && !st.final) log(st, 'final', st.order.find((p) => won(st, p)))
  st.final = reached
  let fined = {}, burned = [], gifted = []
  if (!again) {
    st.turn = st.order[(st.order.indexOf(pid) + 1) % st.order.length]
    if (st.turn === st.order[0]) {
      st.lap = (st.lap || 1) + 1
      if (isNight(st)) ({ fined, burned } = newRound(st))
      gifted = relieve(st)
      restock(st)
      if (st.lap === LATE.from) log(st, 'late')
    }
  } else log(st, 'again', pid)
  nextEntry(st)
  for (const p in fined) note(st, { from: p, to: st.guard || null, n: fined[p], k: 'watch' })
  for (const h of burned) {
    note(st, { from: h.pid, to: null, n: 0, k: 'disaster', key: h.k, count: h.n })
    if (h.back) note(st, { from: null, to: h.pid, n: h.back, k: 'insurance', key: h.k })
  }
  for (const p of gifted) note(st, { from: null, to: p, n: st.relief.n, k: 'relief' })
  if (isNight(st) && has(st, st.turn, 'bank')) { st.coins[st.turn]++; note(st, { from: null, to: st.turn, n: 1, k: 'interest' }) }
  st.turnNo++; st.phase = 'roll'; st.rerolled = false
  arm(st, ctx, clocks(st).roll)
}

function buy(st, pid, key, ctx) {
  const price = costOf(st, key)
  st.coins[pid] -= price
  note(st, { from: pid, to: null, n: price, k: 'buy', key })
  if (isNight(st) && key === 'lantern' && st.mode === 'super' && ++st.beacons[pid] < BEACONS) log(st, 'beacon', pid, { n: st.beacons[pid] })
  else if (markKeys(st).includes(key)) {
    st.marks[pid] = [...st.marks[pid], key]
    log(st, 'mark', pid, { key })
  } else {
    st.shops[pid][key] = (st.shops[pid][key] || 0) + 1
    st.supply[key] = Math.max(0, st.supply[key] - 1)
    log(st, 'buy', pid, { key })
  }
  endTurn(st, ctx)
}

// clock ran out, or the host skipped
function auto(st, ctx) {
  if (st.phase === 'roll') throwDice(st, 1, ctx)
  else if (st.phase === 'reroll') resolve(st, ctx)
  else if (st.phase === 'steal') {
    // every pick still open is made for them
    while (st.phase === 'steal') { const pick = bestSteal(st, st.turn); if (pick) steal(st, pick, ctx); else toShop(st, ctx) }
  }
  else if (st.phase === 'buy') endTurn(st, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const a = msg.a
  if (!['roll', 'keep', 'reroll', 'steal', 'buy', 'pass'].includes(a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'roll' || a === 'reroll') {
    if (st.phase !== (a === 'roll' ? 'roll' : 'reroll')) return '现在不能掷骰子 / cannot roll now'
    const n = msg.n === undefined ? 1 : msg.n
    if (n !== 1 && n !== 2 && !(n === 3 && isLate(st))) return '现在只能掷 1 或 2 颗 / roll 1 or 2 dice for now'
    if (n === 2 && !has(st, pid, 'station')) return '先建石桥才能掷 2 颗 / build the Bridge first'
    if (a === 'reroll') st.rerolled = true
    throwDice(st, n, ctx)
  } else if (a === 'keep') {
    if (st.phase !== 'reroll') return '现在不能这样做 / not now'
    resolve(st, ctx)
  } else if (a === 'steal') {
    if (st.phase !== 'steal') return '现在不能这样做 / not now'
    const pick = onOffer(st, pid).find((x) => x.from === msg.from && x.k === msg.k)
    if (!pick) return '这个拿不了 / cannot take that'
    steal(st, pick, ctx)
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
    mode: st.mode || 'standard', phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, deadline: st.deadline, coins: st.coins, shops: st.shops, marks: st.marks, supply: st.supply,
    lap: st.lap || 1, closing: st.phase === 'over' ? [] : st.order.filter((p) => won(st, p)), relief: st.relief || null, stealKind: st.stealKind || null, skip: st.phase === 'buy' && !!st.skip,
    takes: st.phase === 'steal' && st.stealKind === 'shop' ? takesFor(st) - (st.picked?.length || 0) : 0,
    dice: st.dice, rollNo: st.rollNo, flows: st.flows, winner: st.winner, events: st.events, ledger: st.ledger || [],
    ...(isNight(st) ? { round: st.round, night: st.night, nextNight: st.nextNight, fired: st.fired, beacons: st.beacons, guard: st.guard || null, disaster: st.disaster || null } : {}),
    scores: Object.fromEntries(st.order.map((p) => [p, st.marks[p].length * 10 + (st.winner === p ? 5 : 0)])),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  return {
    mine, canTwo: has(st, pid, 'station'), canThree: isLate(st),
    stealable: mine && st.phase === 'steal' ? onOffer(st, pid) : [],
    buyable: mine && st.phase === 'buy' ? buyable(st, pid) : [],
  }
}

// ---- computer player ----
// every way the dice can fall, as [dice, chance]
const FACES = [1, 2, 3, 4, 5, 6]
// three dice only ever count as their total, so they are listed by total
const THREE = [1, 3, 6, 10, 15, 21, 25, 27, 27, 25, 21, 15, 10, 6, 3, 1].map((ways, i) => [[i + 3], ways / 216])
const ROLLS = { 1: FACES.map((a) => [[a], 1 / 6]), 2: FACES.flatMap((a) => FACES.map((b) => [[a, b], 1 / 36])), 3: THREE }
const fires = (key, nums) => ALL_SHOPS[key].on.some((v) => nums.includes(v))

// expected coins from your own roll of n dice
function ownIncome(st, pid, n) {
  const foes = st.order.length - 1, bridge = isNight(st) && has(st, pid, 'station')
  let sum = 0
  for (const [dice, p] of ROLLS[n]) {
    const total = dice.reduce((a, b) => a + b, 0)
    const nums = bridge && n === 2 ? [dice[0], dice[1], total] : [total]
    let got = 0
    for (const k in st.shops[pid]) {
      const s = ALL_SHOPS[k]
      if (!st.shops[pid][k] || s.type === 'take' || !fires(k, nums)) continue
      got += s.type === 'grab' ? (k === 'taxman' ? 2 : s.pay) * st.shops[pid][k] * foes : earn(st, pid, k)
    }
    if (!got && isNight(st) && has(st, pid, 'harbor') && !(isLate(st) && total >= 13)) got = HARBOUR_DRY[st.mode]
    sum += p * got
  }
  return sum
}
// what a roll of 13 or more is worth on top of the shops
function lateBonus(st, pid, n) {
  if (!isLate(st) || n !== 3) return 0
  const half = Math.max(0, ...st.order.filter((q) => q !== pid).map((q) => Math.floor(st.coins[q] / 2)))
  // a shop from every rival: the dearest each of them holds
  const best = {}
  for (const { from, k } of stealable(st, pid)) best[from] = Math.max(best[from] || 0, ALL_SHOPS[k].cost)
  const shop = Object.values(best).sort((a, b) => b - a).slice(0, takesFor(st)).reduce((a, b) => a + b, 0)
  const mark = Math.max(0, ...markStealable(st, pid).map((x) => markInfo(st, x.k).cost))
  return (36 / 216) * half + (16 / 216) * shop + (4 / 216) * (mark || shop)
}
function bestDice(st, pid) {
  const options = [1, ...(has(st, pid, 'station') ? [2] : []), ...(isLate(st) ? [3] : [])]
  const worthOf = (n) => ownIncome(st, pid, n) + lateBonus(st, pid, n)
  return options.reduce((a, n) => (worthOf(n) > worthOf(a) ? n : a))
}

// expected coins a full round brings: your own roll, plus what rivals' rolls pay you
function income(st, pid) {
  const quiet = { ...st, night: 'calm' } // plan for an ordinary night
  let sum = ownIncome(quiet, pid, bestDice(quiet, pid))
  for (const q of st.order) {
    if (q === pid) continue
    const n = has(st, q, 'station') ? 2 : 1
    for (const [dice, p] of ROLLS[n]) {
      const total = dice.reduce((a, b) => a + b, 0)
      for (const k in st.shops[pid]) {
        const t = ALL_SHOPS[k].type
        if (st.shops[pid][k] && (t === 'all' || t === 'take') && fires(k, [total])) sum += p * earn(quiet, pid, k)
      }
    }
  }
  return sum
}
// what one more of this shop or landmark would add to a round
function gain(st, pid, key) {
  if (markKeys(st).includes(key)) return income({ ...st, marks: { ...st.marks, [pid]: [...st.marks[pid], key] } }, pid) - income(st, pid)
  return income({ ...st, shops: { ...st.shops, [pid]: { ...st.shops[pid], [key]: (st.shops[pid][key] || 0) + 1 } } }, pid) - income(st, pid)
}
// what the dice on the table would pay the roller, net
function payNow(st) {
  const trial = { ...st, coins: { ...st.coins }, shield: { ...st.shield } }
  const before = trial.coins[st.turn]
  settle(trial, st.turn, total(trial), firedBy(trial))
  return trial.coins[st.turn] - before
}

function shopping(st, pid) {
  const marks = markKeys(st), mine = st.coins[pid], now = income(st, pid)
  const night = isNight(st)
  if (night && canBuy(st, pid, 'lantern')) return 'lantern'
  const lanternOpen = night && st.marks[pid].length >= 5 && !has(st, pid, 'lantern')
  const missing = marks.filter((k) => !has(st, pid, k) && !(night && k === 'lantern'))
  const next = lanternOpen ? costOf(st, 'lantern') : Math.min(...missing.map((k) => costOf(st, k)), Infinity)
  const scored = shopKeys(st).filter((k) => canBuy(st, pid, k)).map((k) => ({ k, cost: costOf(st, k), up: gain(st, pid, k) }))
    .filter((x) => x.up > 0).sort((a, b) => b.up / (b.cost + 1) - a.up / (a.cost + 1))
  if (!night) {
    const mark = marks.find((k) => canBuy(st, pid, k))
    if (mark) return mark
  } else if (!lanternOpen) {
    // a landmark once the stalls can carry it: the dearer it is, the more income first
    const mark = missing.filter((k) => canBuy(st, pid, k)).sort((a, b) => costOf(st, a) - costOf(st, b))[0]
    if (mark && now >= costOf(st, mark) / 7) return mark
  }
  const count = shopKeys(st).reduce((a, k) => a + (st.shops[pid][k] || 0), 0)
  const fined = night && st.nextNight === 'watch' && !has(st, pid, 'bank') && mine > WATCH_LIMIT[st.mode]
  const horizon = lanternOpen ? 3 : night ? 9 : 14 // turns a shop needs to pay for itself
  const good = scored.filter((x) => fined || x.cost / x.up <= horizon)
  if (!good.length) return null
  if (!fined) {
    if (next - mine > 0 && next - mine <= now * 1.2) return null // nearly there: save
    if (!night && (count >= 11 || count >= 6 && Math.random() < 0.45)) return null
  }
  // not always the very best, so two computers do not play alike
  return good[Math.random() < 0.7 || good.length < 2 ? 0 : 1].k
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.turn !== pid || st.phase === 'over') return null
  if (st.phase === 'roll') return { a: 'roll', n: bestDice(st, pid) }
  // a roll that takes something is always kept
  if (st.phase === 'reroll') return stealKindFor(st, pid, total(st)) || payNow(st) >= ownIncome(st, pid, st.dice.length) * 0.7 ? { a: 'keep' } : { a: 'reroll', n: bestDice(st, pid) }
  if (st.phase === 'steal') { const pick = bestSteal(st, pid); return pick ? { a: 'steal', ...pick } : null }
  if (st.phase !== 'buy') return null
  const k = shopping(st, pid)
  return k ? { a: 'buy', k } : { a: 'pass' }
}
