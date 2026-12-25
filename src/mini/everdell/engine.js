// 妖灵幽谷: a party-sized woodland city builder. Place a spirit worker, play a card, or move on to the next season.
import { shuffle, isIdx, nextIn, arm, tell, hostSkip } from '../six'

export const defaults = {}
export const RES = ['timber', 'resin', 'pebble', 'berry']
export const RES_INFO = { timber: ['木材', 'Timber', '🪵'], resin: ['琥珀', 'Amber', '🍯'], pebble: ['卵石', 'Pebble', '🪨'], berry: ['浆果', 'Berry', '🫐'] }
export const SPOTS = { timber: 3, resin: 2, pebble: 1, berry: 2 }
export const SEASONS = [['春', 'Spring'], ['夏', 'Summer'], ['秋', 'Autumn']]
export const CITY_MAX = 10
const HAND_MAX = 8
const T = { turn: 60000 }

const B = (k, zh, en, icon, cost, vp, extra) => ({ k, zh, en, icon, type: 'build', cost, vp, ...extra })
const P = (k, zh, en, icon, pair, berry, vp, extra) => ({ k, zh, en, icon, type: 'critter', pair, cost: { berry }, vp, ...extra })
export const CARDS = [
  B('mine', '灵石矿洞', 'Mine', '⛏️', { timber: 1, resin: 1, pebble: 1 }, 2, { prod: { pebble: 1 } }), P('mole', '鼹鼠矿工', 'Mole Miner', '🐭', 'mine', 3, 1, { prod: { pebble: 1 } }),
  B('farm', '浆果田', 'Berry Farm', '🌾', { timber: 2, resin: 1 }, 1, { prod: { berry: 1 } }), P('rabbit', '兔农', 'Rabbit Farmer', '🐰', 'farm', 2, 1, { prod: { berry: 1 } }),
  B('kiln', '琥珀坊', 'Amber Works', '🏺', { resin: 1, pebble: 1 }, 1, { prod: { resin: 1 } }), P('toad', '蟾蜍药师', 'Toad Chemist', '🐸', 'kiln', 3, 2),
  B('sawmill', '伐木屋', 'Sawmill', '🪚', { timber: 2, pebble: 1 }, 1, { prod: { timber: 2 } }), P('beaver', '河狸樵夫', 'Beaver Woodsman', '🦫', 'sawmill', 3, 2, { prod: { timber: 1 } }),
  B('inn', '树洞旅店', 'Tree Inn', '🏮', { timber: 2, resin: 1 }, 3), P('hedgehog', '刺猬掌柜', 'Hedgehog Keeper', '🦔', 'inn', 2, 2),
  B('school', '林间学堂', 'Forest School', '📚', { timber: 2, resin: 2 }, 4), P('owl', '猫头鹰先生', 'Owl Teacher', '🦉', 'school', 4, 3),
  B('temple', '古树神龛', 'Old Shrine', '⛩️', { timber: 1, resin: 2, pebble: 1 }, 5), P('crane', '鹤道长', 'Crane Monk', '🕊️', 'temple', 4, 3),
  B('castle', '灵树宫', 'Great Tree Palace', '🏯', { timber: 3, resin: 2, pebble: 2 }, 8), P('bear', '熊大王', 'Bear King', '🐻', 'castle', 6, 5),
]
export const CARD = Object.fromEntries(CARDS.map((c) => [c.k, c]))

export function create(ids, _settings, ctx) {
  if (ids.length < 2 || ids.length > 4) return { error: '妖灵幽谷需要 2-4 人 / Needs 2-4 players' }
  const deck = shuffle(CARDS.flatMap((c) => Array(6).fill(c.k))).map((k, uid) => ({ uid, k }))
  const each = (f) => Object.fromEntries(ids.map((p, i) => [p, f(i)]))
  const st = {
    order: ids.slice(), season: each(() => 0), done: each(() => false), workers: each(() => 2), placed: each(() => []), res: each(() => ({ timber: 0, resin: 0, pebble: 0, berry: 0 })),
    city: each(() => []), hand: each((i) => deck.splice(0, 5 + i)), meadow: deck.splice(0, 6), deck, discard: [], turn: ids[0], turns: 0, phase: 'turn', seq: 0, events: [],
  }
  tell(st, '春天到了，开始建设妖灵小城！', 'Spring is here. Build your woodland city!', { voice: true })
  arm(st, ctx, T.turn)
  return st
}

export const spotCap = (n) => (n <= 2 ? 1 : 2)
export function spotOpen(st, pid, spot) {
  if (!SPOTS[spot] || st.placed[pid].length >= st.workers[pid] || st.placed[pid].includes(spot)) return false
  return st.order.filter((p) => st.placed[p].includes(spot)).length < spotCap(st.order.length)
}
// a critter is free once if its building is already in your city
export const freeBuilding = (st, pid, card) => (CARD[card.k].type === 'critter' ? st.city[pid].find((c) => c.k === CARD[card.k].pair && !c.used) || null : null)
export function canPlay(st, pid, card) {
  if (st.city[pid].length >= CITY_MAX) return false
  if (freeBuilding(st, pid, card)) return true
  return Object.entries(CARD[card.k].cost).every(([r, n]) => st.res[pid][r] >= n)
}
export const cityScore = (city) => city.reduce((s, c) => s + CARD[c.k].vp, 0)

function draw(st) {
  if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = [] }
  return st.deck.shift()
}

function endTurn(st, ctx) {
  st.turns++
  const open = st.order.filter((p) => !st.done[p])
  if (!open.length || st.turns > 300) { st.phase = 'over'; arm(st, ctx, 0); tell(st, '秋天结束，清点各自的小城！', 'Autumn is over. Count your cities!', { voice: true }); return }
  let p = st.turn
  do p = nextIn(st.order, p); while (st.done[p])
  st.turn = p
  arm(st, ctx, T.turn)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase !== 'turn' || st.turn !== pid) return '还没轮到你 / Not your turn'
  if (msg?.a === 'work') {
    if (!spotOpen(st, pid, msg.spot)) return '这里不能派工 / Spot not open'
    st.placed[pid].push(msg.spot)
    st.res[pid][msg.spot] += SPOTS[msg.spot]
    tell(st, `{a}派工采集${RES_INFO[msg.spot][0]}。`, `{a} gathers ${RES_INFO[msg.spot][1]}.`, { a: pid })
    endTurn(st, ctx)
    return null
  }
  if (msg?.a === 'play') {
    const list = msg.from === 'meadow' ? st.meadow : msg.from === 'hand' ? st.hand[pid] : null
    const i = list ? list.findIndex((c) => c.uid === msg.uid) : -1
    if (i < 0 || !canPlay(st, pid, list[i])) return '资源不足或小城已满 / Cannot play that'
    const card = list[i], home = freeBuilding(st, pid, card), def = CARD[card.k]
    if (home) home.used = true
    else Object.entries(def.cost).forEach(([r, n]) => { st.res[pid][r] -= n })
    list.splice(i, 1)
    if (msg.from === 'meadow') { const next = draw(st); if (next) st.meadow.splice(i, 0, next) }
    st.city[pid].push({ uid: card.uid, k: card.k })
    tell(st, home ? `{a}的${def.zh}免费入住！` : `{a}建成了${def.zh}。`, home ? `${def.en} moves in free for {a}!` : `{a} played ${def.en}.`, { a: pid, voice: !!home })
    endTurn(st, ctx)
    return null
  }
  if (msg?.a === 'season') {
    if (st.season[pid] >= 2) {
      st.done[pid] = true
      tell(st, '{a}收工了。', '{a} is finished.', { a: pid, voice: true })
    } else {
      st.season[pid]++; st.workers[pid]++; st.placed[pid] = []
      st.city[pid].forEach((c) => Object.entries(CARD[c.k].prod || {}).forEach(([r, n]) => { st.res[pid][r] += n }))
      for (let k = 0; k < 2 && st.hand[pid].length < HAND_MAX; k++) { const c = draw(st); if (c) st.hand[pid].push(c) }
      const s = SEASONS[st.season[pid]]
      tell(st, `{a}迎来了${s[0]}天。`, `{a} enters ${s[1]}.`, { a: pid, voice: true })
    }
    endTurn(st, ctx)
    return null
  }
  return '无效操作 / Invalid action'
}

export function onTimer(st, _name, ctx) {
  if (st.phase !== 'turn') return
  const pid = st.turn
  handle(st, pid, botMove(st, pid) || { a: 'season' }, { ...ctx, isHost: false })
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, turn: st.turn, season: st.season, done: st.done, workers: st.workers, placed: st.placed, res: st.res, city: st.city, meadow: st.meadow,
    handCount: Object.fromEntries(st.order.map((p) => [p, st.hand[p].length])), deckCount: st.deck.length,
    scores: Object.fromEntries(st.order.map((p) => [p, cityScore(st.city[p])])), events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase === 'turn' && st.turn === pid
  const tag = (c) => ({ ...c, can: mine && canPlay(st, pid, c), free: !!freeBuilding(st, pid, c) })
  return { mine, hand: st.hand[pid].map(tag), meadow: st.meadow.map(tag), spots: Object.keys(SPOTS).filter((s) => mine && spotOpen(st, pid, s)) }
}

export function botMove(st, pid) {
  if (st.phase !== 'turn' || st.turn !== pid) return null
  const options = [...st.hand[pid].map((c) => ({ c, from: 'hand' })), ...st.meadow.map((c) => ({ c, from: 'meadow' }))]
  const value = ({ c }) => CARD[c.k].vp + (CARD[c.k].prod && st.season[pid] < 2 ? 2 : 0) + (freeBuilding(st, pid, c) ? 4 : 0) + Math.random()
  const playable = options.filter((o) => canPlay(st, pid, o.c)).sort((a, b) => value(b) - value(a))
  if (playable.length) return { a: 'play', from: playable[0].from, uid: playable[0].c.uid }
  const open = Object.keys(SPOTS).filter((s) => spotOpen(st, pid, s))
  if (open.length && st.city[pid].length < CITY_MAX) {
    const short = (spot) => options.reduce((s, { c }) => s + Math.max(0, (CARD[c.k].cost[spot] || 0) - st.res[pid][spot]), 0) + Math.random()
    return { a: 'work', spot: open.sort((a, b) => short(b) - short(a))[0] }
  }
  return { a: 'season' }
}
