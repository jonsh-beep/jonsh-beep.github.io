// 灵市跑商: walk your merchant 1-2 stalls, drop or collect an assistant, trade your way to five spirit rubies.
import { shuffle, rand, pickOne, nextIn, arm, tell, hostSkip } from '../six'

export const defaults = { goal: 5 }
export const GOODS = ['fabric', 'spice', 'fruit']
export const GOOD_INFO = { fabric: ['布匹', 'Fabric', '🧵'], spice: ['香料', 'Spice', '🌶️'], fruit: ['鲜果', 'Fruit', '🍑'] }
export const TILES = {
  fountain: ['灵泉', 'Fountain', '⛲', '召回所有助手', 'Recall every assistant'],
  fabric: ['布庄', 'Fabric Store', '🧵', '布匹装满', 'Fill your fabric'],
  spice: ['香料铺', 'Spice Shop', '🌶️', '香料装满', 'Fill your spice'],
  fruit: ['果园', 'Orchard', '🍑', '鲜果装满', 'Fill your fruit'],
  tea: ['茶馆', 'Tea House', '🍵', '赚 3-6 铜钱', 'Earn 3-6 coins'],
  post: ['驿站', 'Post House', '📮', '2 铜钱和 1 件货', '2 coins and a good'],
  caravan: ['商队客栈', 'Caravan Inn', '🐫', '两种货各 1', 'Two different goods'],
  black: ['黑市', 'Black Market', '🏮', '任选 1 货，另得 2 铜钱', 'Any good plus 2 coins'],
  small: ['小集市', 'Small Market', '🧺', '按需求卖货', 'Sell what is wanted'],
  large: ['大集市', 'Grand Market', '🏪', '按需求卖货，价更高', 'Sell what is wanted, pays more'],
  gem: ['宝石商', 'Gem Dealer', '💎', '铜钱买灵玉', 'Buy a ruby with coins'],
  palace: ['王宫', 'Palace', '🏯', '进贡货物换灵玉', 'Trade goods for a ruby'],
  cart: ['车匠铺', 'Cartwright', '🛒', '6 铜钱扩车（满 5 得灵玉）', '6 coins: bigger cart (ruby at 5)'],
  shrine: ['小灵庙', 'Little Shrine', '🕯️', '2 件同货得 1 名助手', '2 of a good: +1 assistant'],
  great: ['大灵庙', 'Great Shrine', '⛩️', '3 件同货得灵玉', '3 of a good: a ruby'],
  changer: ['钱庄', 'Money Changer', '🪙', '一种货全换铜钱', 'Cash in one kind of good'],
}
const PRICES = { small: [0, 2, 5, 9, 14, 20], large: [0, 3, 7, 12, 18, 25] }
const T = { turn: 45000 }

export function create(ids, { goal = 5 } = {}, ctx) {
  if (ids.length < 2 || ids.length > 5) return { error: '灵市跑商需要 2-5 人 / Needs 2-5 players' }
  const grid = shuffle(Object.keys(TILES)), home = grid.indexOf('fountain')
  const st = {
    order: ids.slice(), goal: [3, 4, 5].includes(goal) ? goal : 5, grid,
    p: Object.fromEntries(ids.map((id, i) => [id, { pos: home, stack: 4, drops: [], coins: 3 + i, goods: { fabric: 0, spice: 0, fruit: 0 }, cap: 2, rubies: 0, shrine: false, great: [] }])),
    gem: 9, tribute: { fabric: 1, spice: 1, fruit: 1 }, tributeStep: 0, demand: { small: newDemand(), large: newDemand() },
    turn: ids[0], turns: 0, phase: 'move', seq: 0, events: [],
  }
  tell(st, `灵市开张！先拿到${st.goal}颗灵玉的商人获胜。`, `The bazaar is open! First to ${st.goal} rubies wins.`, { voice: true })
  arm(st, ctx, T.turn)
  return st
}

function newDemand() {
  const d = { fabric: 0, spice: 0, fruit: 0 }
  for (let i = 0; i < 5; i++) d[pickOne(GOODS)]++
  return d
}

const xy = (i) => [i % 4, Math.floor(i / 4)]
export const distance = (a, b) => Math.abs(xy(a)[0] - xy(b)[0]) + Math.abs(xy(a)[1] - xy(b)[1])
export function moves(st, pid) {
  const me = st.p[pid]
  return st.grid.map((k, i) => i).filter((i) => { const d = distance(me.pos, i); return d >= 1 && d <= 2 && (st.grid[i] === 'fountain' || me.drops.includes(i) || me.stack > 0) })
}

// the choices a stall offers this player right now (empty = nothing to decide)
export function options(st, pid) {
  const me = st.p[pid], k = st.grid[me.pos], has = (n) => GOODS.filter((g) => me.goods[g] >= n)
  if (k === 'black') return GOODS
  if (k === 'gem') return me.coins >= st.gem ? ['buy'] : []
  if (k === 'palace') return GOODS.every((g) => me.goods[g] >= st.tribute[g]) ? ['buy'] : []
  if (k === 'cart') return me.coins >= 6 && me.cap < 5 ? ['buy'] : []
  if (k === 'shrine') return me.shrine ? [] : has(2)
  if (k === 'great') return has(3).filter((g) => !me.great.includes(g))
  if (k === 'changer') return has(1)
  return []
}

const fill = (me, g, n = 1) => { me.goods[g] = Math.min(me.cap, me.goods[g] + n) }

function ruby(st, pid) {
  st.p[pid].rubies++
  tell(st, `{a}拿到了第${st.p[pid].rubies}颗灵玉！`, `{a} takes ruby number ${st.p[pid].rubies}!`, { a: pid, voice: true })
}

// stalls with no choice act at once
function autoAct(st, pid) {
  const me = st.p[pid], k = st.grid[me.pos]
  if (GOODS.includes(k)) me.goods[k] = me.cap
  else if (k === 'tea') me.coins += 3 + rand(4)
  else if (k === 'post') { me.coins += 2; fill(me, pickOne(GOODS)) }
  else if (k === 'caravan') shuffle(GOODS).slice(0, 2).forEach((g) => fill(me, g))
  else if (k === 'small' || k === 'large') {
    const d = st.demand[k], sold = Math.min(5, GOODS.reduce((s, g) => s + Math.min(me.goods[g], d[g]), 0))
    GOODS.forEach((g) => { me.goods[g] -= Math.min(me.goods[g], d[g]) })
    me.coins += PRICES[k][sold]
    if (sold) { st.demand[k] = newDemand(); tell(st, `{a}卖货赚了${PRICES[k][sold]}铜钱。`, `{a} sold for ${PRICES[k][sold]} coins.`, { a: pid }) }
  }
}

function choose(st, pid, pick) {
  const me = st.p[pid], k = st.grid[me.pos]
  if (k === 'black') { fill(me, pick); me.coins += 2 }
  else if (k === 'gem') { me.coins -= st.gem; st.gem++; ruby(st, pid) }
  else if (k === 'palace') {
    GOODS.forEach((g) => { me.goods[g] -= st.tribute[g] })
    const g = GOODS[st.tributeStep++ % 3]; st.tribute[g] = Math.min(3, st.tribute[g] + 1)
    ruby(st, pid)
  } else if (k === 'cart') { me.coins -= 6; me.cap++; if (me.cap === 5) ruby(st, pid) }
  else if (k === 'shrine') { me.goods[pick] -= 2; me.shrine = true; me.stack++ }
  else if (k === 'great') { me.goods[pick] -= 3; me.great.push(pick); ruby(st, pid) }
  else if (k === 'changer') { me.coins += 3 * me.goods[pick]; me.goods[pick] = 0 }
}

function finish(st, ctx) {
  st.phase = 'over'
  st.winner = st.order.slice().sort((a, b) => st.p[b].rubies - st.p[a].rubies || st.p[b].coins - st.p[a].coins)[0]
  arm(st, ctx, 0)
  tell(st, '{a}赢得了灵市之冠！', '{a} rules the bazaar!', { a: st.winner, voice: true })
}

function endTurn(st, ctx) {
  st.turns++
  if (st.p[st.turn].rubies >= st.goal || st.turns >= 90 * st.order.length) return finish(st, ctx)
  st.turn = nextIn(st.order, st.turn)
  st.phase = 'move'
  arm(st, ctx, T.turn)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase === 'over' || st.turn !== pid) return '还没轮到你 / Not your turn'
  const me = st.p[pid]
  if (st.phase === 'move') {
    if (msg?.a === 'pass') { if (moves(st, pid).length) return '还有地方可走 / You can still move'; endTurn(st, ctx); return null }
    if (msg?.a !== 'move' || !moves(st, pid).includes(msg.to)) return '走不到那里 / Cannot move there'
    me.pos = msg.to
    const key = st.grid[msg.to], name = TILES[key]
    tell(st, `{a}来到了${name[0]}。`, `{a} visits the ${name[1]}.`, { a: pid })
    if (key === 'fountain') { me.stack += me.drops.length; me.drops = []; endTurn(st, ctx); return null }
    if (me.drops.includes(msg.to)) { me.drops = me.drops.filter((x) => x !== msg.to); me.stack++ } else { me.drops.push(msg.to); me.stack-- }
    autoAct(st, pid)
    if (options(st, pid).length) { st.phase = 'act'; arm(st, ctx, T.turn) } else endTurn(st, ctx)
    return null
  }
  if (msg?.a === 'skip') { endTurn(st, ctx); return null }
  if (msg?.a === 'do' && options(st, pid).includes(msg.pick)) { choose(st, pid, msg.pick); endTurn(st, ctx); return null }
  return '无效操作 / Invalid action'
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'over') return
  const pid = st.turn
  handle(st, pid, botMove(st, pid), { ...ctx, isHost: false })
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, goal: st.goal, grid: st.grid, p: st.p, gem: st.gem, tribute: st.tribute, demand: st.demand, turn: st.turn, winner: st.winner ?? null,
    scores: Object.fromEntries(st.order.map((id) => [id, st.p[id].rubies])), events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase !== 'over' && st.turn === pid
  return { mine, moves: mine && st.phase === 'move' ? moves(st, pid) : [], options: mine && st.phase === 'act' ? options(st, pid) : [] }
}

// how tempting a stall is for a computer player
function appeal(st, pid, i) {
  const me = st.p[pid], k = st.grid[i], at = { ...st, p: { ...st.p, [pid]: { ...me, pos: i } } }
  const room = (g) => me.cap - me.goods[g], can = options(at, pid).length > 0
  if (k === 'gem' || k === 'palace' || k === 'great') return can ? 100 : 0
  if (GOODS.includes(k)) return room(k) * 4
  if (k === 'small' || k === 'large') return PRICES[k][Math.min(5, GOODS.reduce((s, g) => s + Math.min(me.goods[g], st.demand[k][g]), 0))]
  if (k === 'cart') return can ? 30 : 0
  if (k === 'fountain') return me.stack === 0 ? 40 : me.stack === 1 ? 6 : 0
  if (k === 'changer') return can ? GOODS.reduce((s, g) => Math.max(s, me.goods[g] * 2), 0) : 0
  if (k === 'shrine') return can ? 7 : 0
  return 5
}

export function botMove(st, pid) {
  if (st.phase === 'over' || st.turn !== pid) return null
  if (st.phase === 'act') {
    const list = options(st, pid), me = st.p[pid]
    if (!list.length) return { a: 'skip' }
    return { a: 'do', pick: st.grid[me.pos] === 'black' ? GOODS.slice().sort((a, b) => me.goods[a] - me.goods[b])[0] : list.slice().sort((a, b) => (me.goods[b] || 0) - (me.goods[a] || 0))[0] }
  }
  const list = moves(st, pid)
  if (!list.length) return { a: 'pass' }
  const scored = list.map((i) => [i, appeal(st, pid, i) + (st.p[pid].drops.includes(i) ? 3 : 0) + Math.random() * 8]).sort((a, b) => b[1] - a[1])
  return { a: 'move', to: scored[0][0] }
}
