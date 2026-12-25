// 七灵古都: three ages of simultaneous drafting. Build, raise your wonder, or sell; fight your neighbours each age.
import { shuffle, nextIn, isIdx, arm, tell, hostSkip } from '../six'

export const defaults = {}
export const RES = ['wood', 'stone', 'jade', 'silk']
export const RES_NAMES = { wood: ['木', 'Timber'], stone: ['石', 'Stone'], jade: ['玉', 'Jade'], silk: ['丝', 'Silk'] }
export const CITIES = ['青龙城', '白虎城', '朱雀城', '玄武城', '麒麟城', '凤凰城', '灵龟城']
const T = { draft: 60000, military: 10000 }
const TURNS = 6
const WIN = [1, 3, 5]

const C = (age, k, zh, en, kind, cost, gain) => ({ age, k, zh, en, kind, cost, ...gain })
export const CARDS = [
  C(1, 'lumber', '伐木场', 'Lumber Yard', 'res', {}, { prod: { wood: 1 } }),
  C(1, 'quarry', '采石场', 'Quarry', 'res', {}, { prod: { stone: 1 } }),
  C(1, 'mine', '玉矿', 'Jade Mine', 'res', {}, { prod: { jade: 1 } }),
  C(1, 'loom', '织坊', 'Loom', 'res', {}, { prod: { silk: 1 } }),
  C(1, 'tower', '瞭望塔', 'Watchtower', 'war', { wood: 1 }, { shields: 1 }),
  C(1, 'camp', '营寨', 'Camp', 'war', { stone: 1 }, { shields: 1 }),
  C(1, 'bath', '灵泉浴池', 'Spirit Bath', 'civic', { stone: 1 }, { vp: 3 }),
  C(1, 'altar', '祭坛', 'Altar', 'civic', {}, { vp: 2 }),
  C(1, 'herb', '药庐', 'Herb Hall', 'sci', { silk: 1 }, { sci: 'compass' }),
  C(1, 'study', '书斋', 'Study', 'sci', { wood: 1 }, { sci: 'scroll' }),
  C(1, 'works', '工坊', 'Workshop', 'sci', { jade: 1 }, { sci: 'gear' }),
  C(1, 'market', '集市', 'Market', 'trade', {}, { coins: 5 }),
  C(2, 'sawmill', '大伐木场', 'Sawmill', 'res', { coin: 1 }, { prod: { wood: 2 } }),
  C(2, 'masonry', '大采石场', 'Stoneworks', 'res', { coin: 1 }, { prod: { stone: 2 } }),
  C(2, 'foundry', '大玉矿', 'Jade Works', 'res', { coin: 1 }, { prod: { jade: 2 } }),
  C(2, 'silkhouse', '大织坊', 'Silk House', 'res', { coin: 1 }, { prod: { silk: 2 } }),
  C(2, 'stable', '马厩', 'Stables', 'war', { wood: 1, stone: 1 }, { shields: 2 }),
  C(2, 'range', '靶场', 'Archery Range', 'war', { wood: 2, jade: 1 }, { shields: 2 }),
  C(2, 'temple', '神庙', 'Temple', 'civic', { wood: 1, jade: 1, silk: 1 }, { vp: 5 }),
  C(2, 'aqueduct', '水渠', 'Aqueduct', 'civic', { stone: 3 }, { vp: 5 }),
  C(2, 'academy', '学宫', 'Academy', 'sci', { jade: 1, silk: 1 }, { sci: 'compass' }),
  C(2, 'library', '藏经阁', 'Library', 'sci', { stone: 2, silk: 1 }, { sci: 'scroll' }),
  C(2, 'lab', '天工院', 'Artificers', 'sci', { wood: 2, jade: 1 }, { sci: 'gear' }),
  C(2, 'bank', '钱庄', 'Money House', 'trade', { stone: 1 }, { coins: 9 }),
  C(3, 'arsenal', '兵库', 'Arsenal', 'war', { wood: 2, stone: 1 }, { shields: 3 }),
  C(3, 'walls', '城墙', 'Great Wall', 'war', { stone: 3 }, { shields: 3 }),
  C(3, 'palace', '皇宫', 'Palace', 'civic', { wood: 1, stone: 1, jade: 1, silk: 1 }, { vp: 8 }),
  C(3, 'hall', '议事堂', 'Council Hall', 'civic', { stone: 2, wood: 1, jade: 1 }, { vp: 6 }),
  C(3, 'pagoda', '灵塔', 'Spirit Pagoda', 'civic', { stone: 2, jade: 2 }, { vp: 7 }),
  C(3, 'observatory', '观星台', 'Observatory', 'sci', { silk: 2, stone: 1 }, { sci: 'compass' }),
  C(3, 'hanlin', '翰林院', 'Hanlin Yuan', 'sci', { jade: 2, silk: 1 }, { sci: 'scroll' }),
  C(3, 'automata', '机关城', 'Automata', 'sci', { wood: 2, jade: 2 }, { sci: 'gear' }),
  C(3, 'guild', '商会', 'Merchant Guild', 'trade', { wood: 1, silk: 1 }, { vp: 3, coins: 6 }),
]
export const CARD = Object.fromEntries(CARDS.map((c) => [c.k, c]))
export const WONDER = [
  { cost: { stone: 2 }, vp: 3 },
  { cost: { wood: 2, jade: 1 }, shields: 2, coins: 3 },
  { cost: { jade: 2, silk: 1, stone: 1 }, vp: 7 },
]

export function create(ids, _settings, ctx) {
  if (ids.length < 3 || ids.length > 7) return { error: '七灵古都需要 3-7 人 / Needs 3-7 players' }
  const start = shuffle(ids.map((_, i) => RES[i % RES.length]))
  const st = { order: ids.slice(), city: Object.fromEntries(ids.map((p, i) => [p, { name: CITIES[i], base: start[i], built: [], stage: 0, coins: 3, mil: 0 }])), age: 0, seq: 0, events: [], battles: null }
  startAge(st, ctx)
  return st
}

function startAge(st, ctx) {
  st.age++
  const pool = CARDS.filter((c) => c.age === st.age), need = st.order.length * (TURNS + 1)
  const deck = shuffle(pool), extra = shuffle(Array.from({ length: need }, (_, i) => pool[i % pool.length]))
  const all = shuffle([...deck, ...extra].slice(0, need)).map((c) => c.k)
  st.hands = Object.fromEntries(st.order.map((p, i) => [p, all.slice(i * (TURNS + 1), (i + 1) * (TURNS + 1))]))
  st.turnNo = 1; st.choice = {}; st.battles = null; st.phase = 'draft'
  tell(st, `第${st.age}时代开始！`, `Age ${st.age} begins!`, { voice: true })
  arm(st, ctx, T.draft)
}

export function production(city) {
  const out = { wood: 0, stone: 0, jade: 0, silk: 0 }
  out[city.base]++
  for (const k of city.built) for (const [r, n] of Object.entries(CARD[k].prod || {})) out[r] += n
  return out
}
export const shields = (city) => city.built.reduce((s, k) => s + (CARD[k].shields || 0), 0) + (city.stage >= 2 ? WONDER[1].shields : 0)

// what paying this cost takes right now: coins in total, and how much goes to each neighbour (2 per missing unit)
export function price(st, pid, cost) {
  const own = production(st.city[pid]), sides = [nextIn(st.order, pid, -1), nextIn(st.order, pid, 1)]
  const sell = sides.map((q) => production(st.city[q])), pay = [0, 0]
  for (const r of RES) {
    let need = Math.max(0, (cost[r] || 0) - own[r])
    for (let s = 0; s < 2 && need > 0; s++) { const n = Math.min(need, sell[s][r]); pay[s] += n * 2; need -= n }
    if (need > 0) return null
  }
  const total = (cost.coin || 0) + pay[0] + pay[1]
  return total <= st.city[pid].coins ? { total, pay: [[sides[0], pay[0]], [sides[1], pay[1]]] } : null
}

export function science(city) {
  const n = { compass: 0, scroll: 0, gear: 0 }
  city.built.forEach((k) => { if (CARD[k].sci) n[CARD[k].sci]++ })
  return n
}
export function scoreOf(city) {
  const civic = city.built.reduce((s, k) => s + (CARD[k].vp || 0), 0)
  const wonder = WONDER.slice(0, city.stage).reduce((s, w) => s + (w.vp || 0), 0)
  const n = Object.values(science(city)), sci = n.reduce((s, x) => s + x * x, 0) + 7 * Math.min(...n)
  return { civic, wonder, coins: Math.floor(city.coins / 3), military: city.mil, science: sci, total: civic + wonder + Math.floor(city.coins / 3) + city.mil + sci }
}

function canDo(st, pid, i, how) {
  const k = st.hands[pid][i], city = st.city[pid]
  if (how === 'sell') return { total: 0, pay: [] }
  if (how === 'build') return city.built.includes(k) ? null : price(st, pid, CARD[k].cost)
  if (how === 'wonder') return city.stage < 3 ? price(st, pid, WONDER[city.stage].cost) : null
  return null
}

function resolve(st, ctx) {
  const plan = st.order.map((pid) => {
    const { i, how } = st.choice[pid]
    return { pid, i, how, k: st.hands[pid][i], deal: canDo(st, pid, i, how) || { total: 0, pay: [] } }
  })
  for (const { pid, i, how, k, deal } of plan) {
    const city = st.city[pid]
    city.coins -= deal.total
    deal.pay.forEach(([q, n]) => { st.city[q].coins += n })
    if (how === 'build') { city.built.push(k); city.coins += CARD[k].coins || 0 }
    else if (how === 'wonder') { city.coins += WONDER[city.stage].coins || 0; city.stage++; tell(st, '{a}的奇观更上一层！', "{a}'s wonder rises!", { a: pid, voice: true }) }
    else city.coins += 3
    st.hands[pid].splice(i, 1)
  }
  st.choice = {}
  st.turnNo++
  if (st.turnNo > TURNS) return war(st, ctx)
  const dir = st.age === 2 ? 1 : -1 // ages I and III pass left (to the next player), age II the other way
  const old = st.hands
  st.hands = Object.fromEntries(st.order.map((p) => [p, old[nextIn(st.order, p, dir)]]))
  arm(st, ctx, T.draft)
}

function war(st, ctx) {
  const win = WIN[st.age - 1]
  st.battles = {}
  for (const p of st.order) {
    const mine = shields(st.city[p])
    st.battles[p] = [-1, 1].map((d) => { const v = shields(st.city[nextIn(st.order, p, d)]); return mine > v ? win : mine < v ? -1 : 0 })
  }
  st.order.forEach((p) => { st.city[p].mil += st.battles[p][0] + st.battles[p][1] })
  st.phase = 'military'
  tell(st, '时代结束，两邻交战！', 'The age ends. Neighbours clash!', { voice: true })
  arm(st, ctx, T.military)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (msg?.a === 'pick') {
    if (st.phase !== 'draft' || !isIdx(msg.i, st.hands[pid]) || !['build', 'wonder', 'sell'].includes(msg.how)) return '现在不能出牌 / Not now'
    if (!canDo(st, pid, msg.i, msg.how)) return '资源或铜钱不足 / Cannot afford'
    st.choice[pid] = { i: msg.i, how: msg.how }
    if (st.order.every((p) => st.choice[p])) resolve(st, ctx)
    return null
  }
  return '无效操作 / Invalid action'
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'draft') {
    for (const p of st.order) if (!st.choice[p]) st.choice[p] = bestChoice(st, p)
    resolve(st, ctx)
  } else if (st.phase === 'military') {
    if (st.age < 3) startAge(st, ctx)
    else { st.phase = 'over'; arm(st, ctx, 0); tell(st, '三个时代落幕！', 'The three ages are over!', { voice: true }) }
  }
}

export function pub(st) {
  return {
    phase: st.phase, age: st.age, turn: st.turnNo, order: st.order,
    city: Object.fromEntries(st.order.map((p) => { const c = st.city[p]; return [p, { name: c.name, coins: c.coins, stage: c.stage, mil: c.mil, shields: shields(c), prod: production(c), sci: science(c), built: c.built, score: scoreOf(c) }] })),
    scores: Object.fromEntries(st.order.map((p) => [p, scoreOf(st.city[p]).total])),
    done: Object.keys(st.choice), battles: st.battles, events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const city = st.city[pid]
  return {
    choice: st.choice[pid] || null,
    hand: st.phase === 'draft' ? st.hands[pid].map((k, i) => ({ k, build: canDo(st, pid, i, 'build')?.total ?? null, owned: city.built.includes(k) })) : [],
    wonder: city.stage < 3 ? price(st, pid, WONDER[city.stage].cost)?.total ?? null : null,
  }
}

function worth(st, pid, k) {
  const c = CARD[k], city = st.city[pid], prod = production(city)
  if (c.kind === 'res') return Object.entries(c.prod).reduce((s, [r, n]) => s + (prod[r] < 2 ? 3 * n : 0.6), 2)
  if (c.kind === 'war') { const top = Math.max(shields(st.city[nextIn(st.order, pid, -1)]), shields(st.city[nextIn(st.order, pid, 1)])); return shields(city) <= top ? 4 + c.shields : 1 }
  if (c.kind === 'sci') return 5
  return (c.vp || 0) + (c.coins || 0) / 3
}

export function bestChoice(st, pid) {
  let best = null
  st.hands[pid].forEach((k, i) => {
    if (canDo(st, pid, i, 'build')) { const w = worth(st, pid, k) + Math.random(); if (!best || w > best.w) best = { i, how: 'build', w } }
  })
  if (canDo(st, pid, 0, 'wonder') && (!best || best.w < 5)) return { i: st.hands[pid].length - 1, how: 'wonder' }
  return best ? { i: best.i, how: best.how } : { i: 0, how: 'sell' }
}

export function botMove(st, pid) {
  if (st.phase !== 'draft' || !st.order.includes(pid) || st.choice[pid]) return null
  return { a: 'pick', ...bestChoice(st, pid) }
}
