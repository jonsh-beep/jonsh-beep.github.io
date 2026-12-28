// 妖灵幽谷: a party-sized woodland city builder. Place a spirit worker, play a card, or move on to the next season.
// 2-10 players, everyone for themselves. Tables of 5 or more get a bigger deck and meadow, a shorter turn
// timer and a runner-up award; 2-4 play with the original numbers.
import { shuffle, isIdx, arm, tell, hostSkip } from '../six'

export const defaults = { mode: 'standard' }
// 深渊版 is the long game: two more seasons, a bigger city, a fifth resource, deep cards and three end awards
export const MODES = {
  standard: { seasons: 3, city: 10, hand: 8, turnCap: 300, workers: 4 },
  abyss: { seasons: 5, city: 15, hand: 10, turnCap: 700, workers: 5 },
}
export const DEEP_FROM = 3 // 冬: the rift opens and deep cards can be built
export const AWARD = 6
export const AWARD_2 = 3 // runner-up, at tables of 5 or more only
export const RES = ['timber', 'resin', 'pebble', 'berry']
export const RES_INFO = { timber: ['木材', 'Timber', '🪵'], resin: ['琥珀', 'Amber', '🍯'], pebble: ['卵石', 'Pebble', '🪨'], berry: ['浆果', 'Berry', '🫐'], crystal: ['结晶', 'Crystal', '💎'] }
export const SPOTS = { timber: 3, resin: 2, pebble: 1, berry: 2 }
export const RIFT = { crystal: 1 } // the fifth spot, 深渊版 from 冬 on
export const SEASONS = [['春', 'Spring'], ['夏', 'Summer'], ['秋', 'Autumn'], ['冬', 'Winter'], ['深渊', 'Abyss']]
export const CITY_MAX = MODES.standard.city
export const modeOf = (st) => MODES[st.mode] || MODES.standard
export const resOf = (mode) => (mode === 'abyss' ? [...RES, 'crystal'] : RES)
export const spotsOf = (mode) => (mode === 'abyss' ? { ...SPOTS, ...RIFT } : SPOTS)
export const MAX_PLAYERS = 10
export const bigTable = (n) => n > 4
export const copiesFor = (n) => (bigTable(n) ? Math.ceil(n * 1.5) : 6) // of every base card
export const deepCopiesFor = (n) => (bigTable(n) ? Math.ceil(n * 0.75) : 3) // of every deep card
export const meadowFor = (n) => (bigTable(n) ? 8 : 6)
export const riftCardsFor = (n) => (bigTable(n) ? 3 : 2) // deep cards that surface when the rift opens
// later seats start with more cards: 5 to 8, spread over the whole table when it is big
// everybody starts with the same hand: the turn order is drawn afresh every round, so no seat needs making up for
export const HAND_START = 6
// who still has a turn coming, in order: the rest of this round, then the next one
export function queueOf(st) {
  const line = st.line || st.order, open = (p) => !st.done[p]
  return [...line.slice(line.indexOf(st.turn) + 1).filter(open), ...(st.after || st.order).filter(open)]
}
export const turnMs = (n) => (n > 6 ? 30000 : bigTable(n) ? 40000 : 60000)
export const turnCapFor = (mode, n) => Math.round((MODES[mode] || MODES.standard).turnCap * Math.max(1, n / 4))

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
// deep cards: shuffled in when the first player reaches 冬. `bonus` scores again for every card of that kind in your city.
export const DEEP = [
  B('lighthouse', '深渊灯塔', 'Abyss Lighthouse', '🗼', { timber: 2, resin: 2, crystal: 1 }, 6, { bonus: 'build' }), P('angler', '灯笼鱼', 'Lantern Fish', '🐡', 'lighthouse', 5, 4, { bonus: 'critter' }),
  B('dock', '暗河码头', 'Undercurrent Dock', '⚓', { timber: 2, pebble: 2 }, 3, { prod: { pebble: 2, resin: 1 } }), P('fisher', '盲鱼渔夫', 'Cave Fisher', '🎣', 'dock', 3, 3, { prod: { berry: 2 } }),
  B('geode', '结晶工坊', 'Geode Works', '🔮', { resin: 1, pebble: 2 }, 2, { prod: { crystal: 1 } }), P('granny', '龙婆', 'Dragon Granny', '🐉', 'geode', 6, 8),
  B('rift', '深渊之门', 'Gate of the Deep', '🌀', { timber: 3, resin: 3, pebble: 3, crystal: 3 }, 16), P('turtle', '海龟长老', 'Elder Turtle', '🐢', 'rift', 8, 10, { bonus: 'deep' }),
].map((c) => ({ ...c, deep: true }))
export const CARD = Object.fromEntries([...CARDS, ...DEEP].map((c) => [c.k, c]))

export function create(ids, settings, ctx) {
  const n = ids.length
  if (n < 2 || n > MAX_PLAYERS) return { error: '妖灵幽谷需要 2-10 人 / Needs 2-10 players' }
  const mode = settings?.mode === 'abyss' ? 'abyss' : 'standard'
  const deck = shuffle(CARDS.flatMap((c) => Array(copiesFor(n)).fill(c.k))).map((k, uid) => ({ uid, k }))
  const each = (f) => Object.fromEntries(ids.map((p, i) => [p, f(i)]))
  const line = shuffle(ids)
  const st = {
    order: ids.slice(), line, after: shuffle(ids), season: each(() => 0), done: each(() => false), workers: each(() => 2), placed: each(() => []), res: each(() => Object.fromEntries(resOf(mode).map((r) => [r, 0]))), mode, deepOpen: false, awards: null,
    city: each(() => []), hand: each(() => deck.splice(0, HAND_START)), meadow: deck.splice(0, meadowFor(n)), deck, discard: [], turn: line[0], turns: 0, phase: 'turn', seq: 0, events: [],
  }
  tell(st, '春天到了，开始建设妖灵小城！', 'Spring is here. Build your woodland city!', { voice: true })
  arm(st, ctx, turnMs(n))
  return st
}

// a spot takes any number of workers (one of yours a season): when spots could fill up, some seats won far more often
export function spotOpen(st, pid, spot) {
  if (!spotsOf(st.mode)[spot] || st.placed[pid].length >= st.workers[pid] || st.placed[pid].includes(spot)) return false
  if (RIFT[spot] && st.season[pid] < DEEP_FROM) return false
  return true
}
// a critter is free once if its building is already in your city
export const freeBuilding = (st, pid, card) => (CARD[card.k].type === 'critter' ? st.city[pid].find((c) => c.k === CARD[card.k].pair && !c.used) || null : null)
export function canPlay(st, pid, card) {
  if (st.city[pid].length >= modeOf(st).city) return false
  if (CARD[card.k].deep && st.season[pid] < DEEP_FROM) return false
  if (freeBuilding(st, pid, card)) return true
  return Object.entries(CARD[card.k].cost).every(([r, n]) => st.res[pid][r] >= n)
}
const kind = { build: (d) => d.type === 'build', critter: (d) => d.type === 'critter', deep: (d) => !!d.deep }
export const cityScore = (city) => city.reduce((s, c) => s + CARD[c.k].vp + (CARD[c.k].bonus ? city.filter((o) => o !== c && kind[CARD[c.k].bonus](CARD[o.k])).length : 0), 0)

// 深渊版 closes with three awards: most critters, most buildings, most producers. Everyone tied gets it.
export const AWARDS = [['critter', '最多居民', 'Most critters', (d) => d.type === 'critter'], ['build', '最多建筑', 'Most buildings', (d) => d.type === 'build'], ['prod', '最多生产', 'Most producers', (d) => !!d.prod]]
function giveAwards(st) {
  return AWARDS.map(([key, zh, en, is]) => {
    const n = st.order.map((p) => st.city[p].filter((c) => is(CARD[c.k])).length), top = Math.max(...n)
    const who = top ? st.order.filter((p, i) => n[i] === top) : []
    if (!bigTable(st.order.length)) return { key, zh, en, who }
    const next = Math.max(0, ...n.filter((x) => x < top))
    return { key, zh, en, who, second: next ? st.order.filter((p, i) => n[i] === next) : [] }
  })
}
export const awardPoints = (a, p) => (a.who.includes(p) ? AWARD : a.second?.includes(p) ? AWARD_2 : 0)
export const scoreOf = (st, p) => cityScore(st.city[p]) + (st.awards || []).reduce((s, a) => s + awardPoints(a, p), 0)

// the rift opens once: deep cards go into the deck and two of them surface in the meadow
function openDeep(st) {
  st.deepOpen = true
  let uid = 1000
  const n = st.order.length, up = riftCardsFor(n)
  const deep = shuffle(DEEP.flatMap((c) => Array(deepCopiesFor(n)).fill(c.k))).map((k) => ({ uid: uid++, k }))
  st.discard.push(...st.meadow.splice(0, up))
  st.meadow.unshift(...deep.splice(0, up))
  st.deck = shuffle([...st.deck, ...deep])
  tell(st, '深渊裂开了！结晶和深渊牌现身。', 'The abyss opens! Crystals and deep cards appear.', { voice: true })
}

function draw(st) {
  if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = [] }
  return st.deck.shift()
}

function endTurn(st, ctx) {
  st.turns++
  const open = st.order.filter((p) => !st.done[p])
  if (!open.length || st.turns > turnCapFor(st.mode, st.order.length)) {
    st.phase = 'over'; arm(st, ctx, 0)
    if (st.mode === 'abyss') st.awards = giveAwards(st)
    tell(st, st.mode === 'abyss' ? '深渊沉寂，清点小城和三项大奖！' : '秋天结束，清点各自的小城！', st.mode === 'abyss' ? 'The abyss falls quiet. Count cities and awards!' : 'Autumn is over. Count your cities!', { voice: true }); return
  }
  const line = st.line || st.order
  let next = line.slice(line.indexOf(st.turn) + 1).find((p) => !st.done[p])
  if (!next) { // a new round: the order drawn earlier, and another drawn for after it
    st.line = (st.after || st.order).filter((p) => !st.done[p])
    st.after = shuffle(st.order)
    next = st.line[0]
  }
  st.turn = next
  arm(st, ctx, turnMs(st.order.length))
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase !== 'turn' || st.turn !== pid) return '还没轮到你 / Not your turn'
  if (msg?.a === 'work') {
    if (!spotOpen(st, pid, msg.spot)) return '这里不能派工 / Spot not open'
    st.placed[pid].push(msg.spot)
    st.res[pid][msg.spot] += spotsOf(st.mode)[msg.spot]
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
    if (st.season[pid] >= modeOf(st).seasons - 1) {
      st.done[pid] = true
      st.placed[pid] = [] // their workers come home, freeing those spots for everyone else
      tell(st, '{a}收工了。', '{a} is finished.', { a: pid, voice: true })
    } else {
      st.season[pid]++; st.workers[pid] = Math.min(modeOf(st).workers, st.workers[pid] + 1); st.placed[pid] = []
      if (st.mode === 'abyss' && st.season[pid] >= DEEP_FROM && !st.deepOpen) openDeep(st)
      st.city[pid].forEach((c) => Object.entries(CARD[c.k].prod || {}).forEach(([r, n]) => { st.res[pid][r] += n }))
      for (let k = 0; k < (st.season[pid] >= DEEP_FROM ? 3 : 2) && st.hand[pid].length < modeOf(st).hand; k++) { const c = draw(st); if (c) st.hand[pid].push(c) }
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
    phase: st.phase, order: st.order, turn: st.turn, queue: st.phase === 'turn' ? queueOf(st) : [], season: st.season, done: st.done, workers: st.workers, placed: st.placed, res: st.res, city: st.city, meadow: st.meadow,
    handCount: Object.fromEntries(st.order.map((p) => [p, st.hand[p].length])), deckCount: st.deck.length,
    scores: Object.fromEntries(st.order.map((p) => [p, scoreOf(st, p)])), mode: st.mode || 'standard', cityMax: modeOf(st).city, awards: st.awards || null, deepOpen: !!st.deepOpen, events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase === 'turn' && st.turn === pid
  const tag = (c) => ({ ...c, can: mine && canPlay(st, pid, c), free: !!freeBuilding(st, pid, c) })
  return { mine, hand: st.hand[pid].map(tag), meadow: st.meadow.map(tag), spots: Object.keys(spotsOf(st.mode)).filter((s) => mine && spotOpen(st, pid, s)) }
}

export function botMove(st, pid) {
  if (st.phase !== 'turn' || st.turn !== pid) return null
  const options = [...st.hand[pid].map((c) => ({ c, from: 'hand' })), ...st.meadow.map((c) => ({ c, from: 'meadow' }))]
  const last = modeOf(st).seasons - 1
  const value = ({ c }) => CARD[c.k].vp + (CARD[c.k].bonus ? st.city[pid].length / 2 : 0) + (CARD[c.k].prod && st.season[pid] < last ? 2 : 0) + (freeBuilding(st, pid, c) ? 4 : 0) + Math.random()
  const playable = options.filter((o) => canPlay(st, pid, o.c)).sort((a, b) => value(b) - value(a))
  if (playable.length) return { a: 'play', from: playable[0].from, uid: playable[0].c.uid }
  const open = Object.keys(spotsOf(st.mode)).filter((s) => spotOpen(st, pid, s))
  if (open.length && st.city[pid].length < modeOf(st).city) {
    const short = (spot) => options.reduce((s, { c }) => s + Math.max(0, (CARD[c.k].cost[spot] || 0) - st.res[pid][spot]), 0) + Math.random()
    return { a: 'work', spot: open.sort((a, b) => short(b) - short(a))[0] }
  }
  return { a: 'season' }
}
