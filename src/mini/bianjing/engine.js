// 汴京百味街 Bianjing Food Street: the round, phase by phase. Numbers are in data.js, commercial cards in
// cards.js + effects.js, the computer players in ai.js.
//   bid -> (lamp) -> draft -> cards -> (trim) -> buy -> prep -> serve -> tally -> next round
// Everybody acts at the same time. When all are in, what two people both want is judged in turn order.
import { shuffle } from '../../poker/engine'
import { BET, BET_CUT, BUYABLE, CROWDS, DISH, EVENTS, FINE, GUESTS, HAND_MAX, INSPECT, MAX_PLAYERS, MAX_ROUNDS, PERMIT_COST, PICKS, REPAIR_COST, REPAIR_EVERY, REPAIR_FROM, SHOPS, SHOP_KEYS, START_DECK, START_MONEY, TAX_EVERY, WEATHER, cardSets, goalFor } from './data'
import { CARD, COMMERCIAL_CARDS, VETO, WARD } from './cards'
import { checkCard, cheapestChoice, choiceError, finishAsking, resolveCardEffect, targetsOf } from './effects'
import { bad, canCut, dishCount, drawDish, drop, emptyLot, extraCost, gain, landPrice, log, others, pay, placeShop, removeDish, rentOf, rollDie, shielded, shopsOf, unlicensed, openShops } from './table'
export { botMove } from './ai'

export const defaults = {}
export const T = { bid: 30000, lamp: 15000, draft: 30000, cards: 60000, respond: 15000, choose: 30000, trim: 20000, buy: 60000, prep: 30000, serve: 30000, tally: 12000 }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const nobody = (st) => Object.fromEntries(st.order.map((p) => [p, []]))
// a ranked wish list as sent by a phone: a few different things, best first
const ranked = (list, real) => Array.isArray(list) && list.length <= PICKS && new Set(list).size === list.length && list.every(real)

// ---- the decks ----
// a card that hits everybody is never multiplied: at a big table each play already tears down far more
const cardDeck = (n) => shuffle(COMMERCIAL_CARDS.flatMap((c) => Array(c.copies * (c.wide ? 1 : cardSets(n))).fill(c.id)))
const weatherDeck = () => shuffle(Object.entries(WEATHER).flatMap(([k, w]) => Array(w.copies).fill(k)))
const inspectDeck = () => shuffle(INSPECT)
const eventDeck = () => shuffle(Object.entries(EVENTS).flatMap(([k, e]) => Array(e.copies).fill(k)))
// every guest likes three different shops, and every shop is liked equally often
export function guestDeck() {
  const kinds = shuffle(Object.keys(GUESTS).flatMap((k) => [k, k, k, k])), out = []
  let bag = []
  while (out.length < kinds.length) {
    if (bag.length < 3) bag = [...bag, ...shuffle(SHOP_KEYS.filter((k) => !bag.includes(k)))]
    out.push({ kind: kinds[out.length], eats: GUESTS[kinds[out.length]].eats, likes: bag.splice(0, 3) })
  }
  return out
}
const draw = (st, deck, refill) => {
  if (!st[deck].length) st[deck] = refill()
  return st[deck].shift()
}
function fillQueue(st) {
  while (st.queue.length < st.order.length + 2) st.queue.push(draw(st, 'guestDeck', guestDeck))
}
function dealCards(st) {
  while (st.cardRow.length < st.order.length + 1) {
    if (!st.cardDeck.length) { st.cardDeck = shuffle(st.cardDiscard); st.cardDiscard = [] }
    if (!st.cardDeck.length) break
    st.cardRow.push(st.cardDeck.shift())
  }
}

export function create(ids, settings, ctx) {
  if (ids.length < 2 || ids.length > MAX_PLAYERS) return { error: `需要 2–${MAX_PLAYERS} 人 / Needs 2–${MAX_PLAYERS} players` }
  const order = shuffle(ids)
  const per = (f) => Object.fromEntries(order.map((p, i) => [p, f(p, i)]))
  const st = {
    order, round: 0, seq: 0, log: [], deadline: null, dice: null,
    money: per((p, i) => START_MONEY[i]), lots: per(() => []), permit: per(() => []), broken: per(() => []), goal: goalFor(order.length), draw: per(() => shuffle(START_DECK)), used: per(() => []), hand: per(() => []), lamp: per(() => 0),
    guestDeck: guestDeck(), queue: [], shopDeck: [], shopRow: [], cardDeck: cardDeck(order.length), cardRow: [], cardDiscard: [], eventDeck: eventDeck(), event: 'calm',
    weatherDeck: weatherDeck(), weather: 'sunny', forecast: 'sunny', inspectDeck: inspectDeck(),
    pending: null, asking: null, picks: {}, plays: {}, orders: {}, judging: [], served: [], winner: null, rank: null, how: null,
  }
  fillQueue(st)
  st.forecast = draw(st, 'weatherDeck', weatherDeck)
  startRound(st, ctx)
  return st
}

function startRound(st, ctx) {
  const per = (f) => Object.fromEntries(st.order.map((p) => [p, f()]))
  st.round++
  st.event = draw(st, 'eventDeck', eventDeck)
  st.weather = st.forecast
  st.forecast = draw(st, 'weatherDeck', weatherDeck)
  Object.assign(st, {
    phase: 'bid', todo: [], bids: {}, paid: null, shield: per(() => false), free: per(() => false), extra: per(() => null), visits: per(() => []),
    unlimited: per(() => false), bought: per(() => ({ land: 0, shop: 0, dish: 0 })), cuts: per(() => 0), bet: per(() => false), ready: per(() => false), served: [], recruit: per(() => null),
    picks: {}, judging: [], plays: nobody(st), orders: nobody(st),
  })
  dealCards(st)
  openShops(st)
  const e = EVENTS[st.event], w = WEATHER[st.weather]
  log(st, `第 ${st.round} 轮 · ${w.zh} · ${e.zh}：${e.zhText}`, `Round ${st.round} · ${w.en} · ${e.en}: ${e.enText}`)
  if (st.round % REPAIR_EVERY === 0) leaks(st)
  arm(st, ctx, T.bid)
}

// every third round a roof leaks somewhere in each street: that shop earns nothing until repaired
function leaks(st) {
  for (const p of st.order) {
    const sound = shopsOf(st, p).filter((k) => !st.broken[p].includes(k))
    if (shopsOf(st, p).length < REPAIR_FROM || !sound.length) continue
    const k = sound[Math.floor(Math.random() * sound.length)]
    st.broken[p].push(k)
    log(st, `{0} 的${SHOPS[k].zh}屋漏瓦破，要修`, `{0}’s ${SHOPS[k].en} needs repairs`, { who: p, tip: [`修好要 ${REPAIR_COST} 两；没修好不收钱`, `Repairs cost ${REPAIR_COST}; it earns nothing until then`] })
  }
}

// a phase everybody plays at the same time: it is judged when the last one is in, or time runs out
function together(st, ctx, phase) {
  st.phase = phase
  st.todo = st.order.slice()
  st.picks = {}
  arm(st, ctx, T[phase])
}
function inNow(st, pid, ctx) {
  st.todo = st.todo.filter((p) => p !== pid)
  if (!st.todo.length) judge(st, ctx)
}
function judge(st, ctx) {
  if (st.phase === 'draft') { judgeDraft(st); together(st, ctx, 'cards') }
  else if (st.phase === 'cards') {
    st.judging = st.order.flatMap((p) => st.plays[p].map((x) => ({ ...x, by: p })))
    st.plays = nobody(st)
    resolveNext(st, ctx)
  } else if (st.phase === 'buy') { judgeBuy(st); st.phase = 'prep'; arm(st, ctx, T.prep) }
  else if (st.phase === 'serve') { judgeServe(st); endRound(st, ctx) }
}
function cardsDone(st, ctx) {
  const over = st.order.filter((p) => st.hand[p].length > HAND_MAX)
  if (over.length) { st.phase = 'trim'; st.todo = over; arm(st, ctx, T.trim) } else together(st, ctx, 'buy')
}

// ---- turn order: everyone bids in secret, the highest goes first ----
function closeBids(st, ctx) {
  const before = st.order.slice()
  for (const p of st.order) st.bids[p] ??= 0
  st.order = before.slice().sort((a, b) => st.bids[b] - st.bids[a] || before.indexOf(a) - before.indexOf(b))
  st.paid = { ...st.bids }
  for (const p of st.order) pay(st, p, st.bids[p])
  const top = st.bids[st.order[0]]
  log(st, `竞价：${st.order.map((p) => st.bids[p]).join(' / ')} 两，{0} 排第一`, `Bids: ${st.order.map((p) => st.bids[p]).join(' / ')}; {0} goes first`, { who: st.order[0], tip: ['价高者先；同价按上一轮顺位；每个人都要付自己的价', 'Highest first; ties keep last round’s order; everybody pays their own bid'] })
  const lamps = st.order.filter((p, i) => i > 0 && st.lamp[p] > 0 && st.money[p] >= top)
  st.lampPrice = top
  for (const p of st.order) if (st.lamp[p] > 0) st.lamp[p]--
  if (lamps.length) { st.phase = 'lamp'; st.todo = lamps; arm(st, ctx, T.lamp) } else together(st, ctx, 'draft')
}
// the lantern is the one thing asked in turn: only one player can have it
function lampNext(st, ctx) {
  st.todo.shift()
  if (st.todo.length) arm(st, ctx, T.lamp)
  else together(st, ctx, 'draft')
}

// ---- taking cards: two people after one card, the earlier in order gets it ----
function judgeDraft(st) {
  const row = st.cardRow.slice(), taken = new Set()
  const claim = (i) => {
    if (!taken.has(i)) return i
    return row.findIndex((c, k) => c === row[i] && !taken.has(k)) // another copy of the same card
  }
  const missed = []
  for (const p of st.order) {
    const w = st.picks[p]
    if (!w?.list.length) continue
    let k = -1, n = 0
    while (k < 0 && n < w.list.length) k = claim(w.list[n++])
    const second = n > 1
    if (k < 0) { missed.push(p); continue }
    if (st.hand[p].length >= HAND_MAX) take(st, p, w.drop)
    taken.add(k)
    st.hand[p].push(row[k])
    log(st, second ? '{0} 首选被抢，拿了下一张' : '{0} 拿了一张商业牌', second ? '{0} takes a later choice' : '{0} takes a card', { who: p })
  }
  // whoever missed every choice gets one of those left over, once all choices are served.
  // A full hand is left alone: nobody is made to drop a card for one they did not ask for
  for (const p of missed) {
    const k = row.findIndex((_, i) => !taken.has(i))
    if (k < 0 || st.hand[p].length >= HAND_MAX) { log(st, '{0} 想要的牌被抢走了', 'Somebody got {0}’s card first', { who: p }); continue }
    taken.add(k)
    st.hand[p].push(row[k])
    log(st, '{0} 想要的都被抢走了，补一张', '{0} misses every choice and is given a card', { who: p })
  }
  st.cardDiscard.push(...row.filter((_, k) => !taken.has(k)))
  st.cardRow = []
}

// ---- commercial cards: every card can be vetoed before it happens ----
const holds = (st, p, id) => st.hand[p].includes(id)
const take = (st, p, id) => st.cardDiscard.push(...st.hand[p].splice(st.hand[p].indexOf(id), 1))
function askFor(st, play, last) {
  const hurt = targetsOf(st, play)
  return st.order.filter((p) => p !== last && (holds(st, p, VETO) || (!play.vetoed && holds(st, p, WARD) && hurt.includes(p) && !shielded(st, p))))
}
function announce(st, ctx, play) {
  const c = CARD[play.id]
  log(st, `{0} 打出「${c.zh}」`, `{0} plays ${c.en}`, { who: play.by, to: play.args.target })
  const ask = askFor(st, play, play.by)
  if (!ask.length) return settle(st, ctx, play)
  st.pending = { play, ask }
  arm(st, ctx, T.respond)
}
function settle(st, ctx, play) {
  st.pending = null
  st.cardDiscard.push(play.id)
  if (play.vetoed) log(st, `「${CARD[play.id].zh}」被驳回，作废`, `${CARD[play.id].en} is vetoed`, { who: play.by })
  else resolveCardEffect(play.id, { st, by: play.by, args: play.args })
  if (st.asking) arm(st, ctx, T.choose)
}
// the played cards take effect one at a time, in turn order, until one needs an answer
function resolveNext(st, ctx) {
  while (!st.pending && !st.asking) {
    const x = st.judging.shift()
    if (!x) return cardsDone(st, ctx)
    if (checkCard(st, x.by, x.id, x.args, st.hand[x.by])) {
      st.hand[x.by].push(x.id)
      log(st, `{0} 的「${CARD[x.id].zh}」用不上了，收回手上`, `{0}’s ${CARD[x.id].en} no longer fits and goes back`, { who: x.by })
    } else announce(st, ctx, { id: x.id, by: x.by, args: x.args, vetoed: false })
  }
}
function respond(st, pid, m, ctx) {
  const { play, ask } = st.pending
  if (!ask.includes(pid)) return '这次不用你回应 / Nothing for you to answer'
  if (m.with === 'veto') {
    if (!holds(st, pid, VETO)) return '你没有驳回牌 / No veto in hand'
    take(st, pid, VETO)
    play.vetoed = !play.vetoed
    log(st, play.vetoed ? '{0} 驳回！' : '{0} 驳回了那张驳回', play.vetoed ? '{0} vetoes!' : '{0} vetoes the veto', { who: pid, tip: play.vetoed ? null : ['驳回被驳回，原来的牌照常生效', 'A vetoed veto lets the first card happen'] })
    const next = askFor(st, play, pid)
    if (!next.length) { settle(st, ctx, play); resolveNext(st, ctx); return null }
    st.pending = { play, ask: next }
    arm(st, ctx, T.respond)
    return null
  }
  if (m.with === 'ward') {
    if (play.vetoed || !holds(st, pid, WARD) || !targetsOf(st, play).includes(pid)) return '现在用不上 / Not usable now'
    take(st, pid, WARD)
    st.shield[pid] = true
    log(st, '{0} 当场请出门神护佑', '{0} answers with a ward', { who: pid, tip: ['护佑只保自己，牌对其他人照样生效', 'A ward protects only its player; the card still hits the rest'] })
  } else if (m.with !== 'pass') return '?'
  st.pending.ask = ask.filter((p) => p !== pid)
  if (!st.pending.ask.length) { settle(st, ctx, play); resolveNext(st, ctx) }
  return null
}
function choose(st, pid, m, ctx) {
  const a = st.asking
  if (!a.need.includes(pid) || a.got[pid]) return '这次不用你选 / Nothing for you to choose'
  const err = choiceError(st, pid, m)
  if (err) return err
  a.got[pid] = { card: st.hand[pid].length ? m.card : null, shop: typeof m.shop === 'string' ? m.shop : null }
  if (a.need.every((p) => a.got[p])) { finishAsking(st); resolveNext(st, ctx) }
  return null
}

// ---- buying ----
const limit = (st, p, what) => (st.unlimited[p] || st.bought[p][what] < 1 ? null : '本轮已经用过了 / Once a round')
const priceOf = (st, p, k) => SHOPS[k].price + extraCost(st, p)
// silver put by for the first choice of each order; a later choice is built only if it can still be paid for
export const reserved = (st, p) => (st.orders[p] || []).reduce((a, o) => a + priceOf(st, p, o.shops[0]) + (o.lic ? PERMIT_COST : 0), 0)
export const spare = (st, p) => st.money[p] - reserved(st, p)
const ordered = (st, p) => (st.orders[p] || []).flatMap((o) => o.shops)
const freeLots = (st, p) => st.lots[p].filter((k) => !k).length - (st.orders[p] || []).length
export function buyError(st, p, m) {
  if (m.a === 'land') {
    const price = landPrice(st, p)
    return price == null ? '地基已经买满 / No more lots' : limit(st, p, 'land') || (spare(st, p) >= price ? null : '银两不够 / Not enough silver')
  }
  if (m.a === 'build') {
    const want = m.shops
    if (!ranked(want, (k) => st.shopRow.includes(k)) || !want.length) return '市场上没有这家店 / Not on offer'
    if (want.some((k) => st.lots[p].includes(k))) return '你已经有一间了 / You already own one'
    if (want.some((k) => ordered(st, p).includes(k))) return '这间已经下单了 / Already ordered'
    if (freeLots(st, p) < 1) return '先买一块地 / Clear a lot first'
    const cost = priceOf(st, p, want[0]) + (m.lic ? PERMIT_COST : 0)
    return limit(st, p, 'shop') || (spare(st, p) >= cost ? null : '银两不够 / Not enough silver')
  }
  if (m.a === 'permit') return !unlicensed(st, p).length ? '每间店都有牌照了 / Every shop is licensed' : spare(st, p) >= PERMIT_COST ? null : '银两不够 / Not enough silver'
  if (m.a === 'repair') return !st.broken[p].includes(m.shop) ? '这间店没坏 / Nothing to repair' : spare(st, p) >= REPAIR_COST ? null : '银两不够 / Not enough silver'
  if (!BUYABLE.includes(m.tier)) return '没有这种菜 / No such dish'
  return limit(st, p, 'dish') || (spare(st, p) >= DISH[m.tier].price + extraCost(st, p) ? null : '银两不够 / Not enough silver')
}
function buy(st, p, m) {
  // without the building spree there is one order, and a new one replaces it
  const before = st.orders[p], had = st.bought[p].shop
  if (m.a === 'build' && !st.unlimited[p]) { st.orders[p] = []; st.bought[p].shop = 0 }
  const err = buyError(st, p, m)
  if (err) { st.orders[p] = before; st.bought[p].shop = had; return err }
  if (m.a === 'permit') {
    let n = 0
    for (const k of unlicensed(st, p)) { if (spare(st, p) < PERMIT_COST) break; st.money[p] -= PERMIT_COST; st.permit[p].push(k); n++ }
    log(st, `{0} 办了 ${n} 张营业牌照`, `{0} takes out ${n} licences`, { who: p })
  } else if (m.a === 'repair') {
    st.money[p] -= REPAIR_COST
    drop(st.broken[p], m.shop)
    log(st, `{0} 修好了${SHOPS[m.shop].zh}`, `{0} repairs the ${SHOPS[m.shop].en}`, { who: p })
  } else if (m.a === 'land') {
    st.money[p] -= landPrice(st, p)
    st.lots[p].push(null)
    st.bought[p].land++
    log(st, '{0} 清了一块地', '{0} clears a lot', { who: p })
  } else if (m.a === 'build') {
    st.orders[p].push({ shops: m.shops.slice(), lic: !!m.lic })
    st.bought[p].shop++
  } else {
    st.money[p] -= DISH[m.tier].price + extraCost(st, p)
    st.used[p].push(m.tier)
    st.bought[p].dish++
    log(st, `{0} 买了一道${DISH[m.tier].zh}`, `{0} buys a ${DISH[m.tier].en} dish`, { who: p })
  }
  return null
}
// each shop on offer can only be built once: two orders for it, the earlier in order gets it
function judgeBuy(st) {
  for (const p of st.order) {
    for (const o of st.orders[p]) {
      const k = o.shops.find((x) => st.shopRow.includes(x) && !st.lots[p].includes(x) && st.money[p] >= priceOf(st, p, x))
      if (!k || emptyLot(st, p) < 0) { log(st, `{0} 想建的${SHOPS[o.shops[0]].zh}被抢走了（钱不扣）`, `{0} misses out on the ${SHOPS[o.shops[0]].en} and keeps the silver`, { who: p }); continue }
      st.money[p] -= priceOf(st, p, k)
      placeShop(st, p, k)
      st.shopRow.splice(st.shopRow.indexOf(k), 1)
      if (o.lic && st.money[p] >= PERMIT_COST) { st.money[p] -= PERMIT_COST; st.permit[p].push(k) }
      const back = k !== o.shops[0]
      log(st, `{0} ${back ? '首选被抢，改' : ''}开了${SHOPS[k].zh}（第 ${shopsOf(st, p).length} 间）`, `{0} ${back ? 'takes the backup and ' : ''}opens a ${SHOPS[k].en} (shop ${shopsOf(st, p).length})`, { who: p })
    }
  }
  st.orders = nobody(st)
}

// ---- serving ----
// what a guest would pay this player, not counting which dishes come up
export function visitsFor(st, p, guest) {
  return [...guest.likes, ...st.visits[p]].filter((k) => st.lots[p].includes(k)).map((k) => ({ shop: k, n: takings(st, p, k) }))
}
// one visit to one shop, with the weather, the fair and the state of the roof counted
export function takings(st, p, k) {
  if (st.broken[p].includes(k)) return 0
  const g = SHOPS[k].group, w = st.weather
  let n = rentOf(st, p, k) + (st.event === 'temple' ? 1 : 0)
  if (w === 'breeze' && g === 'youyi') n += 1
  if (w === 'heat' && ['yinzi', 'chaguan', 'jiusi'].includes(k)) n += 2
  if (w === 'snow' && g === 'washe') n += 2
  return w === 'rain' ? Math.floor(n / 2) : n
}
export const platesFor = (st, p, guest) => Math.max(1, guest.eats + (st.event === 'lantern' ? 1 : 0) + (st.extra[p] === 'kitchen' ? 2 : 0) - (st.weather === 'snow' ? 1 : 0))
// a handbill brings one guest of the chosen crowd, for this player only; with a street to advertise,
// one of their three favourites is a shop on it
export function flyer(st, p, crowd) {
  const c = CROWDS[crowd], kind = c.kinds[Math.floor(Math.random() * c.kinds.length)]
  const mine = shopsOf(st, p), lead = mine.length ? [mine[Math.floor(Math.random() * mine.length)]] : []
  const likes = [...lead, ...shuffle(SHOP_KEYS.filter((k) => !lead.includes(k)))].slice(0, 3)
  st.money[p] -= c.cost
  st.recruit[p] = { kind, eats: GUESTS[kind].eats, likes, mine: true }
  log(st, `{0} 发传单招揽${c.zh}`, `{0} hands out bills for ${c.en}`, { who: p })
}
export const houses = (st) => st.order.filter((p) => st.lots[p].some((k) => k && SHOPS[k].dice && !st.broken[p].includes(k)))
export function betError(st, p) {
  if (!houses(st).length) return '街上还没有赌坊 / There is no dice house yet'
  if (st.bet[p]) return '本轮已经押过了 / Already bet this round'
  return st.money[p] >= BET ? null : '银两不够 / Not enough silver'
}
// even wins the stake again, odd loses it
function bet(st, p) {
  st.bet[p] = true
  const die = rollDie(st, p), won = die % 2 === 0
  st.money[p] += won ? BET : -BET
  log(st, `{0} 押宝掷出 ${die}，${won ? '赢' : '输'} ${BET} 两`, `{0} bets and rolls ${die}: ${won ? 'wins' : 'loses'} ${BET}`, { who: p })
  for (const q of houses(st)) if (q !== p) gain(st, q, BET_CUT)
}
export const jumpCost = (st, p, i) => (st.free[p] ? 0 : i)
function serve(st, p, guest, cost, how) {
  st.money[p] -= cost
  const again = st.extra[p] === 'hall' ? st.used[p].slice(-2) : []
  const plates = []
  for (let k = platesFor(st, p, guest); k > 0; k--) { const d = drawDish(st, p); if (d == null) break; plates.push(d) }
  st.used[p].push(...plates)
  const food = [...plates, ...again].reduce((a, t) => a + DISH[t].value, 0)
  const visits = visitsFor(st, p, guest)
  // the dice house: its ordinary rent is swapped for a throw of the die
  for (const v of visits) {
    if (!SHOPS[v.shop].dice || !v.n) continue
    const die = rollDie(st, p)
    v.n = Math.max(0, v.n - SHOPS[v.shop].rent + die)
    log(st, `{0} 的${SHOPS[v.shop].zh}掷出 ${die}`, `{0}’s ${SHOPS[v.shop].en} rolls ${die}`, { who: p })
  }
  const total = food + visits.reduce((a, v) => a + v.n, 0) + (st.event === 'harvest' ? 2 : 0)
  gain(st, p, total)
  st.served.push({ p, guest, plates, again, visits, food, total, cost, how })
  const missed = how === 'left' ? ['（想要的客人都被抢了）', ' (beaten to every choice)'] : how === 'second' ? ['（顺延）', ' (next choice)'] : ['', '']
  log(st, `{0} 招待${GUESTS[guest.kind].zh}${missed[0]}：菜 ${food}${visits.length ? ` + 逛店 ${visits.reduce((a, v) => a + v.n, 0)}` : ''} = ${total} 两`, `{0} serves the ${GUESTS[guest.kind].en}${missed[1]}: dishes ${food}${visits.length ? ` + shops ${visits.reduce((a, v) => a + v.n, 0)}` : ''} = ${total}`, { who: p, tip: cost ? [`插队 ${cost} 位，付 ${cost} 两`, `Jumped ${cost}: paid ${cost}`] : null })
}
// a guest sits with one host only. Whoever misses every choice gets the first one left, free of charge.
function judgeServe(st) {
  const queue = st.queue.slice(), taken = new Set()
  for (const p of st.order) {
    const list = st.picks[p]?.list ?? []
    const open = (i) => (i === -1 ? !!st.recruit[p] : !taken.has(i))
    const at = list.findIndex(open)
    const i = at >= 0 ? list[at] : queue.findIndex((_, k) => !taken.has(k))
    const how = at > 0 ? 'second' : at < 0 && list.length ? 'left' : 'first'
    const guest = i === -1 ? st.recruit[p] : queue[i]
    if (i === -1) st.recruit[p] = null
    else taken.add(i)
    serve(st, p, guest, i === -1 || at < 0 ? 0 : jumpCost(st, p, i), how)
  }
  st.queue = queue.filter((_, k) => !taken.has(k))
  fillQueue(st)
}

// ---- end of the round ----
export const reached = (st, p) => shopsOf(st, p).length >= st.goal.shops && st.money[p] >= st.goal.money
export function ranking(st) {
  return st.order.slice().sort((a, b) => Number(reached(st, b)) - Number(reached(st, a))
    || (reached(st, a) && reached(st, b) ? st.money[b] - st.money[a] : 0)
    || shopsOf(st, b).length - shopsOf(st, a).length || st.money[b] - st.money[a])
}
// the officials drop in without warning: a fine for every unlicensed shop, which is then licensed
function inspect(st) {
  log(st, '官差上门查营业牌照！', 'Officials arrive to check licences!', { tip: [`无牌的店每间罚 ${FINE} 两，当场补牌；有门神护佑的不查`, `${FINE} a shop without a licence, then licensed; warded players are passed over`] })
  for (const p of st.order) {
    const bare = unlicensed(st, p)
    if (!bare.length || shielded(st, p)) continue
    const n = pay(st, p, FINE * bare.length)
    st.permit[p].push(...bare)
    log(st, `{0} 有 ${bare.length} 间无牌，罚 ${n} 两`, `{0}: ${bare.length} unlicensed, fined ${n}`, { who: p })
  }
}
function endRound(st, ctx) {
  for (const p of st.order) {
    if (bad(st, p) && st.event === 'thief' && st.money[p] >= 20) { const n = pay(st, p, 3); log(st, `偷儿摸走 {0} ${n} 两`, `Pickpockets take ${n} from {0}`, { who: p }) }
  }
  if (st.round % TAX_EVERY === 0) {
    for (const p of st.order) { const n = pay(st, p, Math.floor(shopsOf(st, p).length / 2)); if (n) log(st, `商税：{0} 交 ${n} 两`, `Merchant tax: {0} pays ${n}`, { who: p }) }
  }
  if (!st.inspectDeck.length) st.inspectDeck = inspectDeck()
  if (st.inspectDeck.shift()) inspect(st)
  const done = st.order.filter((p) => reached(st, p))
  if (done.length || st.round >= MAX_ROUNDS) {
    st.rank = ranking(st)
    st.winner = st.rank[0]
    st.how = done.length ? 'goal' : 'time'
    st.phase = 'over'
    st.todo = []
    log(st, '{0} 胜出！', '{0} wins!', { who: st.winner, tip: done.length ? [`建满 ${st.goal.shops} 间店且有 ${st.goal.money} 两；同轮达成比银两`, `${st.goal.shops} shops and ${st.goal.money} silver; if several get there together, silver decides`] : [`打满 ${MAX_ROUNDS} 轮：先比店数再比银两`, `${MAX_ROUNDS} rounds played: most shops, then silver`] })
    return arm(st, ctx, null)
  }
  st.phase = 'tally'
  st.todo = []
  arm(st, ctx, T.tally)
}

// ---- the clock (and the host's skip): finish whatever is being waited for, spending nothing ----
function auto(st, ctx) {
  if (st.phase === 'over') return
  if (st.pending) { settle(st, ctx, st.pending.play); return resolveNext(st, ctx) }
  if (st.asking) {
    const a = st.asking
    for (const p of a.need) a.got[p] ??= cheapestChoice(st, p)
    finishAsking(st)
    return resolveNext(st, ctx)
  }
  if (st.phase === 'bid') closeBids(st, ctx)
  else if (st.phase === 'lamp') lampNext(st, ctx)
  else if (st.phase === 'trim') {
    for (const p of st.todo) st.cardDiscard.push(...st.hand[p].splice(HAND_MAX))
    together(st, ctx, 'buy')
  } else if (st.phase === 'prep') together(st, ctx, 'serve')
  else if (st.phase === 'tally') startRound(st, ctx)
  else { st.todo = []; judge(st, ctx) }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, m, ctx) {
  if (!m || typeof m.a !== 'string') return '?'
  if (m.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return '旁观中 / Spectating'
  if (st.phase === 'over') return '已经结束 / Game over'
  if (st.pending) return m.a === 'respond' ? respond(st, pid, m, ctx) : '等一下：有张牌等待回应 / A card is waiting for answers'
  if (st.asking) return m.a === 'choose' ? choose(st, pid, m, ctx) : '等一下：有人在选 / Waiting for choices'
  const mine = st.todo.includes(pid)
  switch (st.phase) {
    case 'bid':
      if (m.a !== 'bid' || !Number.isInteger(m.amt) || m.amt < 0 || m.amt > st.money[pid]) return '出价要在 0 和你的银两之间 / Bid between 0 and your silver'
      if (st.bids[pid] != null) return '已经出价了 / Already bid'
      st.bids[pid] = m.amt
      if (st.order.every((p) => st.bids[p] != null)) closeBids(st, ctx)
      return null
    case 'lamp':
      if (m.a !== 'lamp' || st.todo[0] !== pid) return '?'
      if (m.yes && st.money[pid] >= st.lampPrice) {
        pay(st, pid, st.lampPrice)
        st.order = [pid, ...others(st, pid)]
        log(st, `{0} 点天灯，付 ${st.lampPrice} 两抢到第一`, `{0} pays ${st.lampPrice} and jumps to first`, { who: pid, tip: ['天灯付的价和本轮最高价一样，每轮只有一个人能抢', 'The lantern costs the top bid; only one player jumps a round'] })
        st.todo = [pid]
      }
      lampNext(st, ctx)
      return null
    case 'draft': {
      if (m.a !== 'take') return '?'
      if (!mine) return '已经选好了 / Already chosen'
      if (!ranked(m.picks, (i) => !!st.cardRow[i])) return '没有这张 / No such card'
      if (m.picks.length && st.hand[pid].length >= HAND_MAX && !holds(st, pid, m.drop)) return `手牌最多 ${HAND_MAX} 张，先选一张丢掉 / Hand is full: choose one to drop`
      st.picks[pid] = { list: m.picks.slice(), drop: m.drop }
      inNow(st, pid, ctx)
      return null
    }
    case 'cards': {
      if (!mine) return '等判定 / Waiting for the result'
      if (m.a === 'done') { inNow(st, pid, ctx); return null }
      if (m.a === 'undo') {
        const last = st.plays[pid].pop()
        if (!last) return '还没打牌 / Nothing to take back'
        st.hand[pid].push(last.id)
        return null
      }
      if (m.a !== 'play' || !holds(st, pid, m.card)) return '你没有这张牌 / Not in your hand'
      const args = m.args && typeof m.args === 'object' ? m.args : {}
      const rest = st.hand[pid].slice()
      rest.splice(rest.indexOf(m.card), 1)
      const err = checkCard(st, pid, m.card, args, rest)
      if (err) return err
      st.hand[pid] = rest
      st.plays[pid].push({ id: m.card, args })
      return null
    }
    case 'trim':
      if (m.a !== 'drop' || !mine || !holds(st, pid, m.card)) return '?'
      take(st, pid, m.card)
      if (st.hand[pid].length <= HAND_MAX) st.todo = st.todo.filter((p) => p !== pid)
      if (!st.todo.length) together(st, ctx, 'buy')
      return null
    case 'buy':
      if (!mine) return '已经买好了 / Already done'
      if (m.a === 'done') { inNow(st, pid, ctx); return null }
      if (m.a === 'cancel') { st.orders[pid] = []; st.bought[pid].shop = 0; return null }
      return ['land', 'build', 'dish', 'permit', 'repair'].includes(m.a) ? buy(st, pid, m) : '?'
    case 'prep':
      if (st.ready[pid]) return '你已经备好菜了 / Already done'
      if (m.a === 'cut') {
        if (!canCut(st, pid) || !dishCount(st, pid)[m.tier]) return '现在删不了 / Cannot remove that'
        removeDish(st, pid, m.tier)
        st.money[pid] -= 1
        st.cuts[pid]++
        log(st, '{0} 撤掉一道菜', '{0} removes a dish', { who: pid })
        return null
      }
      if (m.a === 'flyer') {
        if (!Object.hasOwn(CROWDS, m.crowd)) return '?'
        if (st.recruit[pid]) return '本轮已经发过传单 / Already done this round'
        if (st.money[pid] < CROWDS[m.crowd].cost) return '银两不够 / Not enough silver'
        flyer(st, pid, m.crowd)
        return null
      }
      if (m.a === 'bet') {
        const err = betError(st, pid)
        if (err) return err
        bet(st, pid)
        return null
      }
      if (m.a !== 'done') return '?'
      st.ready[pid] = true
      if (st.order.every((p) => st.ready[p])) together(st, ctx, 'serve')
      return null
    case 'serve': {
      if (m.a !== 'serve') return '?'
      if (!mine) return '已经选好了 / Already chosen'
      const real = (i) => Number.isInteger(i) && (i === -1 ? !!st.recruit[pid] : !!st.queue[i])
      if (!ranked(m.picks, real) || !m.picks.length) return '没有这位客人 / No such guest'
      if (m.picks.some((i) => i !== -1 && st.money[pid] < jumpCost(st, pid, i))) return '插队费不够 / Cannot afford to jump the queue'
      st.picks[pid] = { list: m.picks.slice() }
      inNow(st, pid, ctx)
      return null
    }
    default: return '?'
  }
}

export function pub(st) {
  const each = (f) => Object.fromEntries(st.order.map((p) => [p, f(p)]))
  return {
    order: st.order, round: st.round, phase: st.phase, todo: st.todo, turn: st.phase === 'lamp' ? st.todo[0] : null, weather: st.weather, forecast: st.forecast, goal: st.goal, permit: st.permit, broken: st.broken, recruited: each((p) => !!st.recruit[p]), deadline: st.deadline, log: st.log, dice: st.dice, event: st.event,
    money: st.money, lots: st.lots, shopRow: st.shopRow, market: st.market, cardRow: st.cardRow, queue: st.queue, served: st.served,
    cards: each((p) => st.hand[p].length), houses: houses(st), bet: st.bet, deck: each((p) => dishCount(st, p)),
    shield: st.shield, free: st.free, extra: st.extra, visits: st.visits, unlimited: st.unlimited, lamp: st.lamp, lampPrice: st.lampPrice ?? 0, bought: st.bought, cuts: st.cuts, ready: st.ready,
    paid: st.paid, bidIn: each((p) => st.bids[p] != null),
    // who is being asked about a card stays private: it would give the veto holders away
    pending: st.pending ? { play: st.pending.play } : null,
    asking: st.asking ? { type: st.asking.type, by: st.asking.by, target: st.asking.target ?? null, waiting: st.asking.need.filter((p) => !st.asking.got[p]) } : null,
    winner: st.winner, rank: st.rank, how: st.how,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return { spectator: true }
  const can = st.pending?.ask.includes(pid)
  return {
    hand: st.hand[pid], queued: st.plays?.[pid] ?? [], orders: st.orders?.[pid] ?? [], spare: spare(st, pid), pick: st.picks?.[pid] ?? null, recruit: st.recruit?.[pid] ?? null, bid: st.bids?.[pid] ?? null, hall: st.used[pid].slice(-2), kitchen: st.draw[pid].length, canCut: canCut(st, pid),
    respond: can ? { veto: holds(st, pid, VETO), ward: !st.pending.play.vetoed && holds(st, pid, WARD) && targetsOf(st, st.pending.play).includes(pid) && !shielded(st, pid) } : null,
    choose: st.asking && st.asking.need.includes(pid) && !st.asking.got[pid] ? { type: st.asking.type, by: st.asking.by } : null,
  }
}
