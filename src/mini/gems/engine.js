// 灵石商行 / Spirit Gem Guild: a gem-collecting engine builder. Host-side rules only.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const GOLD = 5, WIN = 15, LIMIT = 10, RESERVE_MAX = 3, ELDER_PTS = 3

// What the table holds for n players. 2-4 is the original game. 5-10 get bigger stacks, extra copies of the
// card list, more face-up cards, free starting cards, a lower target and a shorter clock, so a big table does not drag.
export function sizes(n) {
  if (n <= 4) return { per: n <= 2 ? 4 : n === 3 ? 5 : 7, gold: 5, face: 4, copies: 1, elders: n + 1, head: 0, win: WIN, turn: 60000, discard: 30000 }
  const huge = n >= 8
  return { per: n + 4, gold: n, face: huge ? 6 : 5, copies: huge ? 3 : 2, elders: Math.min(n + 1, ELDERS.length), head: huge ? 3 : 2, win: 12, turn: 45000, discard: 20000 }
}
const MAX_ROUNDS = 100 // safety net so a deadlocked table still ends

// Own card list: each shape is [cost of colour c, c+1, c+2, c+3, c+4, points], rotated over the five colours.
const SHAPES = [
  [[0, 1, 1, 1, 1, 0], [0, 2, 1, 1, 0, 0], [0, 0, 2, 0, 2, 0], [0, 3, 0, 0, 0, 0], [0, 0, 1, 2, 2, 0], [1, 0, 3, 0, 1, 0], [0, 0, 0, 2, 1, 0], [0, 0, 0, 0, 4, 1]],
  [[0, 0, 3, 2, 2, 1], [2, 0, 3, 0, 3, 1], [0, 1, 4, 2, 0, 2], [0, 0, 0, 5, 1, 2], [0, 5, 3, 0, 0, 2], [0, 0, 6, 1, 0, 3]],
  [[0, 3, 4, 3, 3, 3], [0, 0, 7, 2, 0, 4], [3, 0, 6, 3, 0, 4], [2, 0, 0, 7, 3, 5]],
]
export const CARDS = []
SHAPES.forEach((shapes, t) => shapes.forEach((shape) => {
  for (let c = 0; c < 5; c++) {
    const cost = [0, 0, 0, 0, 0]
    for (let k = 0; k < 5; k++) cost[(c + k) % 5] = shape[k]
    CARDS.push({ id: CARDS.length, tier: t + 1, c, pts: shape[5], cost })
  }
}))
// big tables play with two or three of every card, so each extra copy needs ids of its own
export const ALL_CARDS = [0, 1, 2].flatMap((k) => (k ? CARDS.map((card) => ({ ...card, id: card.id + k * CARDS.length })) : CARDS))

// elders look at permanent discounts only
export const ELDERS = [0, 1, 2, 3, 4].flatMap((c) => [[c, (c + 2) % 5], [c, (c + 1) % 5, (c + 3) % 5]]).map((cols, id) => {
  const req = [0, 0, 0, 0, 0]
  cols.forEach((c) => { req[c] = cols.length === 2 ? 4 : 3 })
  return { id, req }
})

const sum = (a) => a.reduce((x, y) => x + y, 0)
export const bonusOf = (p) => { const b = [0, 0, 0, 0, 0]; for (const id of p.cards) b[ALL_CARDS[id].c]++; return b }
export const scoreOf = (p) => p.cards.reduce((s, id) => s + ALL_CARDS[id].pts, 0) + p.elders.length * ELDER_PTS
// gems this player would hand over, or null when they cannot afford the card
export function payment(card, gems, bonus) {
  const pay = [0, 0, 0, 0, 0, 0]
  for (let c = 0; c < 5; c++) {
    const due = Math.max(0, card.cost[c] - bonus[c])
    pay[c] = Math.min(due, gems[c])
    pay[GOLD] += due - pay[c]
  }
  return pay[GOLD] <= gems[GOLD] ? pay : null
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const tableIds = (st) => st.table.flat().filter((x) => x !== null)

export function create(ids, settings, ctx) {
  const n = ids.length, { per, gold, face, copies, elders, head, turn } = sizes(n)
  const start = Math.floor(Math.random() * n)
  const cards = ALL_CARDS.slice(0, CARDS.length * copies)
  const decks = [1, 2, 3].map((t) => shuffle(cards.filter((c) => c.tier === t).map((c) => c.id)))
  // big tables: everyone starts with a few different free discounts (0-point Spirit cards out of the deck)
  const starter = (c) => decks[0].splice(decks[0].findIndex((id) => ALL_CARDS[id].c === c && !ALL_CARDS[id].pts), 1)[0]
  const free = Object.fromEntries(ids.map((i) => [i, head ? shuffle([0, 1, 2, 3, 4]).slice(0, head).map(starter) : []]))
  const st = {
    order: ids.slice(), start, turn: ids[start], phase: 'turn', bank: [per, per, per, per, per, gold],
    table: decks.map((d) => d.splice(0, face)), decks, elders: shuffle(ELDERS.map((e) => e.id)).slice(0, elders),
    p: Object.fromEntries(ids.map((i) => [i, { gems: [0, 0, 0, 0, 0, 0], cards: free[i], reserved: [], elders: [] }])),
    turns: 0, passes: 0, final: false, seq: 0, events: [],
  }
  log(st, 'start', st.turn)
  arm(st, ctx, turn)
  return st
}

function over(st, ctx) {
  st.phase = 'over'; st.turn = null
  arm(st, ctx, null)
  log(st, 'over', ranking(st)[0])
}
// most points; fewer cards bought breaks ties
export const ranking = (st) => [...st.order].sort((a, b) => scoreOf(st.p[b]) - scoreOf(st.p[a]) || st.p[a].cards.length - st.p[b].cards.length)

function endTurn(st, pid, ctx) {
  const me = st.p[pid], bonus = bonusOf(me)
  const elder = st.elders.find((id) => ELDERS[id].req.every((r, c) => bonus[c] >= r))
  if (elder !== undefined) {
    st.elders = st.elders.filter((x) => x !== elder); me.elders.push(elder)
    log(st, 'elder', pid, { elder })
  }
  if (!st.final && scoreOf(me) >= sizes(st.order.length).win) { st.final = true; log(st, 'final', pid) }
  st.turns++
  const i = (st.order.indexOf(pid) + 1) % st.order.length
  // the round is completed so everyone has had the same number of turns
  if ((st.final && i === st.start) || st.passes >= st.order.length * 3 || st.turns >= st.order.length * MAX_ROUNDS) return over(st, ctx)
  st.turn = st.order[i]; st.phase = 'turn'
  arm(st, ctx, sizes(st.order.length).turn)
}
function afterGain(st, pid, ctx) {
  if (sum(st.p[pid].gems) > LIMIT) { st.phase = 'discard'; arm(st, ctx, sizes(st.order.length).discard) } else endTurn(st, pid, ctx)
}

function take(st, pid, gems, ctx) {
  for (const c of gems) { st.bank[c]--; st.p[pid].gems[c]++ }
  st.passes = 0
  log(st, 'take', pid, { gems })
  afterGain(st, pid, ctx)
}
const takeError = (st, gems) => {
  if (!Array.isArray(gems) || gems.length < 1 || gems.length > 3 || !gems.every((c) => Number.isInteger(c) && c >= 0 && c < 5)) return '选灵石 / pick gems'
  if (gems.length === 2 && gems[0] === gems[1]) return st.bank[gems[0]] >= 4 ? null : '该色至少要剩 4 颗才能拿两颗 / need 4 in the stack to take 2'
  if (new Set(gems).size !== gems.length) return '三颗要不同颜色 / colours must differ'
  if (!gems.every((c) => st.bank[c] > 0)) return '这堆空了 / that stack is empty'
  const need = Math.min(3, st.bank.slice(0, 5).filter((x) => x > 0).length)
  return gems.length === need ? null : `要拿 ${need} 种不同颜色 / take ${need} different colours`
}

// refill the same slot so the other cards do not jump around
function removeFromTable(st, id) {
  const t = ALL_CARDS[id].tier - 1, i = st.table[t].indexOf(id)
  st.table[t][i] = st.decks[t].length ? st.decks[t].shift() : null
}

function reserve(st, pid, id, blind, ctx) {
  const me = st.p[pid]
  me.reserved.push(id)
  const gold = st.bank[GOLD] > 0
  if (gold) { st.bank[GOLD]--; me.gems[GOLD]++ }
  st.passes = 0
  // the card stays off the public log: it is shown only on its owner's phone
  log(st, 'reserve', pid, { tier: ALL_CARDS[id].tier, blind, gold })
  afterGain(st, pid, ctx)
}

function buy(st, pid, id, pay, ctx) {
  const me = st.p[pid]
  for (let c = 0; c < 6; c++) { me.gems[c] -= pay[c]; st.bank[c] += pay[c] }
  if (me.reserved.includes(id)) me.reserved = me.reserved.filter((x) => x !== id)
  else removeFromTable(st, id)
  me.cards.push(id)
  st.passes = 0
  log(st, 'buy', pid, { card: id, pts: ALL_CARDS[id].pts })
  endTurn(st, pid, ctx)
}

function pass(st, pid, ctx) {
  st.passes++
  log(st, 'pass', pid)
  endTurn(st, pid, ctx)
}

export function canAct(st, pid) {
  const me = st.p[pid], bonus = bonusOf(me)
  if (st.bank.slice(0, 5).some((x) => x > 0)) return true
  if (me.reserved.length < RESERVE_MAX && (tableIds(st).length || st.decks.some((d) => d.length))) return true
  return [...tableIds(st), ...me.reserved].some((id) => payment(ALL_CARDS[id], me.gems, bonus))
}

function discard(st, pid, gems, ctx) {
  for (const c of gems) { st.p[pid].gems[c]--; st.bank[c]++ }
  log(st, 'discard', pid, { n: gems.length })
  endTurn(st, pid, ctx)
}
// give back from the biggest stacks, gold last
function autoDiscard(st, pid) {
  const have = st.p[pid].gems.slice(), out = []
  while (sum(have) > LIMIT) {
    let best = 0
    for (let c = 1; c < 5; c++) if (have[c] > have[best]) best = c
    if (!have[best]) best = GOLD
    have[best]--; out.push(best)
  }
  return out
}

// clock ran out or the host skipped
function auto(st, ctx) {
  if (st.phase === 'discard') return discard(st, st.turn, autoDiscard(st, st.turn), ctx)
  if (st.phase !== 'turn') return
  const open = shuffle([0, 1, 2, 3, 4].filter((c) => st.bank[c] > 0)).slice(0, 3)
  if (open.length && sum(st.p[st.turn].gems) + open.length <= LIMIT) take(st, st.turn, open, ctx)
  else pass(st, st.turn, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return '无效操作 / bad move'
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  const me = st.p[pid]
  if (st.phase === 'discard') {
    if (msg.a !== 'discard') return '先归还多余灵石 / return gems first'
    const excess = sum(me.gems) - LIMIT
    if (!Array.isArray(msg.gems) || msg.gems.length !== excess) return `要归还 ${excess} 颗 / return ${excess}`
    const have = me.gems.slice()
    for (const c of msg.gems) { if (!Number.isInteger(c) || c < 0 || c > GOLD || !have[c]) return '你没有那么多 / you do not have those'; have[c]-- }
    discard(st, pid, msg.gems.slice(), ctx)
    return null
  }
  if (msg.a === 'take') {
    const err = takeError(st, msg.gems)
    if (err) return err
    take(st, pid, msg.gems.slice(), ctx)
  } else if (msg.a === 'reserve') {
    if (me.reserved.length >= RESERVE_MAX) return '最多预留 3 张 / 3 reserved at most'
    if (Number.isInteger(msg.id) && tableIds(st).includes(msg.id)) {
      removeFromTable(st, msg.id)
      reserve(st, pid, msg.id, false, ctx)
    } else if ([1, 2, 3].includes(msg.tier) && st.decks[msg.tier - 1].length) {
      reserve(st, pid, st.decks[msg.tier - 1].shift(), true, ctx)
    } else return '那张牌不在了 / card not available'
  } else if (msg.a === 'buy') {
    if (!Number.isInteger(msg.id) || !(tableIds(st).includes(msg.id) || me.reserved.includes(msg.id))) return '那张牌不在了 / card not available'
    const pay = payment(ALL_CARDS[msg.id], me.gems, bonusOf(me))
    if (!pay) return '灵石不够 / not enough gems'
    buy(st, pid, msg.id, pay, ctx)
  } else if (msg.a === 'pass') {
    if (canAct(st, pid)) return '你还有可以做的事 / you still have a move'
    pass(st, pid, ctx)
  } else return '无效操作 / bad move'
  return null
}

export function pub(st) {
  return {
    phase: st.phase, winner: st.phase === 'over' ? ranking(st)[0] : null, order: st.phase === 'over' ? ranking(st) : st.order, scores: Object.fromEntries(st.order.map((i) => [i, scoreOf(st.p[i])])),
    turn: st.turn, deadline: st.deadline, bank: st.bank, win: sizes(st.order.length).win, final: st.final, round: Math.floor(st.turns / st.order.length) + 1,
    table: st.table.map((row) => row.map((id) => (id === null ? null : ALL_CARDS[id]))), decks: st.decks.map((d) => d.length), elders: st.elders,
    players: Object.fromEntries(st.order.map((i) => { const p = st.p[i]; return [i, { gems: p.gems, bonus: bonusOf(p), cards: p.cards.length, reserved: p.reserved.map((id) => ALL_CARDS[id].tier), elders: p.elders }] })),
    events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const me = st.p[pid], mine = st.turn === pid
  return {
    gems: me.gems, bonus: bonusOf(me), reserved: me.reserved.map((id) => ALL_CARDS[id]), mine,
    excess: mine && st.phase === 'discard' ? sum(me.gems) - LIMIT : 0, stuck: mine && st.phase === 'turn' && !canAct(st, pid),
  }
}

// ---- computer player ----
function plan(st, pid) {
  const me = st.p[pid], bonus = bonusOf(me)
  const short = (card) => card.cost.map((x, c) => Math.max(0, x - bonus[c] - me.gems[c]))
  const missing = (card) => Math.max(0, sum(short(card)) - me.gems[GOLD])
  const elderHelp = (c) => st.elders.filter((id) => ELDERS[id].req[c] > bonus[c]).length
  const worth = (card) => card.pts * 3 + 3 + elderHelp(card.c) * 0.6 - sum(card.cost.map((x, c) => Math.max(0, x - bonus[c]))) * 0.35
  const visible = [...tableIds(st), ...me.reserved].map((id) => ALL_CARDS[id])
  const aim = (card) => worth(card) - missing(card) * 1.3 - short(card).reduce((s, x, c) => s + Math.max(0, x - st.bank[c]), 0)
  const target = visible.slice().sort((a, b) => aim(b) - aim(a))[0] || null
  return { me, bonus, short, missing, worth, visible, target }
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.turn !== pid || st.phase === 'over') return null
  const { me, bonus, short, missing, worth, visible, target } = plan(st, pid)
  const goal = target ? target.cost.map((x, c) => Math.max(0, x - bonus[c])) : [0, 0, 0, 0, 0]
  if (st.phase === 'discard') {
    const have = me.gems.slice(), out = []
    while (sum(have) > LIMIT) {
      let best = -1, val = -Infinity
      for (let c = 0; c < 5; c++) if (have[c] && have[c] - goal[c] + Math.random() * 0.5 > val) { val = have[c] - goal[c] + Math.random() * 0.5; best = c }
      if (best < 0) best = GOLD
      have[best]--; out.push(best)
    }
    return { a: 'discard', gems: out }
  }
  const affordable = visible.filter((c) => payment(c, me.gems, bonus)).sort((a, b) => worth(b) - worth(a))
  if (affordable.length) return { a: 'buy', id: affordable[0].id }
  const total = sum(me.gems), canReserve = me.reserved.length < RESERVE_MAX
  const onTable = target && !me.reserved.includes(target.id)
  if (canReserve && onTable && st.bank[GOLD] > 0 && (total >= 9 || (target.pts >= 2 && missing(target) <= 3 && me.reserved.length < 2))) return { a: 'reserve', id: target.id }
  const open = [0, 1, 2, 3, 4].filter((c) => st.bank[c] > 0)
  if (open.length) {
    const want = target ? short(target) : [0, 0, 0, 0, 0]
    const wanted = open.filter((c) => want[c] > 0)
    if (wanted.length === 1 && want[wanted[0]] >= 2 && st.bank[wanted[0]] >= 4) return { a: 'take', gems: [wanted[0], wanted[0]] }
    const demand = (c) => want[c] * 10 + visible.reduce((s, card) => s + short(card)[c], 0) / 10 + Math.random()
    const score = Object.fromEntries(open.map((c) => [c, demand(c)]))
    return { a: 'take', gems: open.sort((a, b) => score[b] - score[a]).slice(0, 3) }
  }
  if (canReserve) {
    const id = tableIds(st)[0]
    if (id !== undefined) return { a: 'reserve', id }
    const t = st.decks.findIndex((d) => d.length)
    if (t >= 0) return { a: 'reserve', tier: t + 1 }
  }
  return { a: 'pass' }
}
