// 妖灵开拓岛 / Spirit Isle: hex-island settlement game. Pure host-side state; no React here.
import { shuffle } from '../../poker/engine'

export const defaults = { target: 10 }
export const MAX_TURNS = 300 // safety net so a game can never run forever
const T = { setup: 45000, roll: 20000, discard: 40000, fox: 30000, main: 90000 }

export const RES = ['bamboo', 'stone', 'lotus', 'clay', 'wheat']
export const RES_INFO = {
  bamboo: { zh: '木材', en: 'Wood', icon: '🪵', color: '#8a5a2b' },
  stone: { zh: '矿石', en: 'Ore', icon: '🪨', color: '#8b93a3' },
  lotus: { zh: '羊毛', en: 'Wool', icon: '🐑', color: '#b9a98a' },
  clay: { zh: '砖块', en: 'Brick', icon: '🧱', color: '#c46a45' },
  wheat: { zh: '麦子', en: 'Wheat', icon: '🌾', color: '#e8b23c' },
}
export const COST = {
  road: { bamboo: 1, clay: 1 },
  village: { bamboo: 1, clay: 1, lotus: 1, wheat: 1 },
  city: { wheat: 2, stone: 3 },
  scroll: { lotus: 1, wheat: 1, stone: 1 },
}
export const LIMIT = { road: 15, village: 5, city: 4 }
export const SCROLLS = {
  guard: { zh: '护卫卷', en: 'Guard', tip: ['移动灵狐并偷一张牌', 'Move the fox and steal a card'] },
  merit: { zh: '功德卷', en: 'Merit', tip: ['暗藏 +1 分', 'A hidden +1 point'] },
  path: { zh: '筑路卷', en: 'Roadwork', tip: ['免费修 2 条路', 'Build 2 roads for free'] },
  bounty: { zh: '丰收卷', en: 'Harvest', tip: ['从仓库拿任意 2 张', 'Take any 2 resources'] },
  gather: { zh: '聚灵卷', en: 'Gather', tip: ['拿走所有人的某一种资源', "Take everyone's cards of one kind"] },
}
const DECK = { guard: 14, merit: 5, path: 2, bounty: 2, gather: 2 }

// ---- island geometry: 19 pointy-top hexes, 54 corners, 72 sides (unit = hex radius) ----
export const HEXES = [], VERTS = [], EDGES = []
;(() => {
  const vmap = new Map(), emap = new Map(), S3 = Math.sqrt(3)
  for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) {
    if (Math.abs(q + r) > 2) continue
    const x = S3 * (q + r / 2), y = 1.5 * r, h = { x, y, v: [], e: [] }
    const hi = HEXES.length
    for (let i = 0; i < 6; i++) {
      const a = ((60 * i - 90) * Math.PI) / 180, vx = x + Math.cos(a), vy = y + Math.sin(a)
      const k = `${Math.round(vx * 100)},${Math.round(vy * 100)}`
      if (!vmap.has(k)) { vmap.set(k, VERTS.length); VERTS.push({ x: vx, y: vy, hexes: [], adj: [], edges: [] }) }
      const v = vmap.get(k)
      h.v.push(v); VERTS[v].hexes.push(hi)
    }
    for (let i = 0; i < 6; i++) {
      const a = h.v[i], b = h.v[(i + 1) % 6], k = a < b ? `${a}-${b}` : `${b}-${a}`
      if (!emap.has(k)) {
        emap.set(k, EDGES.length)
        EDGES.push({ a, b, x: (VERTS[a].x + VERTS[b].x) / 2, y: (VERTS[a].y + VERTS[b].y) / 2 })
        VERTS[a].adj.push(b); VERTS[b].adj.push(a)
        VERTS[a].edges.push(emap.get(k)); VERTS[b].edges.push(emap.get(k))
      }
      h.e.push(emap.get(k))
    }
    HEXES.push(h)
  }
})()

const pips = (n) => (n ? 6 - Math.abs(7 - n) : 0)
const isRed = (n) => n === 6 || n === 8
function makeHexes() {
  const lands = shuffle([...Array(4).fill('bamboo'), ...Array(3).fill('stone'), ...Array(4).fill('lotus'), ...Array(3).fill('clay'), ...Array(4).fill('wheat'), 'barren'])
  const near = (i, j) => i !== j && HEXES[i].e.some((e) => HEXES[j].e.includes(e))
  for (let attempt = 0; ; attempt++) {
    const nums = shuffle([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12])
    let k = 0
    const hexes = lands.map((res) => ({ res, num: res === 'barren' ? null : nums[k++] }))
    if (attempt > 200 || !hexes.some((h, i) => isRed(h.num) && hexes.some((o, j) => isRed(o.num) && near(i, j)))) return hexes
  }
}

const bag = () => Object.fromEntries(RES.map((r) => [r, 0]))
export const total = (b) => RES.reduce((s, r) => s + (b[r] || 0), 0)
export const afford = (have, cost) => Object.entries(cost).every(([r, n]) => have[r] >= n)
const pay = (have, cost) => { for (const [r, n] of Object.entries(cost)) have[r] -= n }
// a resource bag from a phone message; null when it is not a clean set of small counts
function parseBag(o) {
  if (!o || typeof o !== 'object') return null
  const out = bag()
  for (const r of RES) {
    const n = o[r] ?? 0
    if (!Number.isInteger(n) || n < 0 || n > 99) return null
    out[r] = n
  }
  return out
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

// ---- legal spots ----
const roadCount = (st, pid) => Object.values(st.roads).filter((p) => p === pid).length
const buildCount = (st, pid, city) => Object.values(st.buildings).filter((b) => b.p === pid && b.city === city).length
const clearSite = (st, v) => !st.buildings[v] && VERTS[v].adj.every((a) => !st.buildings[a])

export function villageSpots(st, pid, setup = st.phase === 'setup') {
  if (buildCount(st, pid, false) >= LIMIT.village) return []
  return VERTS.map((_, v) => v).filter((v) => clearSite(st, v) && (setup || VERTS[v].edges.some((e) => st.roads[e] === pid)))
}
export function roadSpots(st, pid) {
  if (roadCount(st, pid) >= LIMIT.road) return []
  if (st.phase === 'setup') return st.setup.last === null ? [] : VERTS[st.setup.last].edges.filter((e) => !st.roads[e])
  const reaches = (v, e) => {
    const b = st.buildings[v]
    if (b) return b.p === pid // a rival's building blocks the way through
    return VERTS[v].edges.some((o) => o !== e && st.roads[o] === pid)
  }
  return EDGES.map((_, e) => e).filter((e) => !st.roads[e] && (reaches(EDGES[e].a, e) || reaches(EDGES[e].b, e)))
}
export function citySpots(st, pid) {
  if (buildCount(st, pid, true) >= LIMIT.city) return []
  return Object.keys(st.buildings).map(Number).filter((v) => st.buildings[v].p === pid && !st.buildings[v].city)
}
const spotsFor = (st, pid, kind) => (kind === 'road' ? roadSpots(st, pid) : kind === 'village' ? villageSpots(st, pid) : citySpots(st, pid))

// ---- bonuses and points ----
export function roadLength(st, pid) {
  let best = 0
  const used = new Set()
  const walk = (v, len) => {
    if (len > best) best = len
    for (const e of VERTS[v].edges) {
      if (st.roads[e] !== pid || used.has(e)) continue
      used.add(e)
      const to = EDGES[e].a === v ? EDGES[e].b : EDGES[e].a
      const b = st.buildings[to]
      if (b && b.p !== pid) { if (len + 1 > best) best = len + 1 } else walk(to, len + 1)
      used.delete(e)
    }
  }
  for (let v = 0; v < VERTS.length; v++) if (VERTS[v].edges.some((e) => st.roads[e] === pid)) walk(v, 0)
  return best
}
function updateLongest(st) {
  st.roadLen = Object.fromEntries(st.order.map((p) => [p, roadLength(st, p)]))
  const max = Math.max(...Object.values(st.roadLen))
  const prev = st.longest
  if (prev && st.roadLen[prev] === max && max >= 5) return
  const top = st.order.filter((p) => st.roadLen[p] === max)
  st.longest = max >= 5 && top.length === 1 ? top[0] : null
  if (st.longest && st.longest !== prev) log(st, 'longest', st.longest, { n: max })
}
export function points(st, pid, hidden = true) {
  let n = 0
  for (const b of Object.values(st.buildings)) if (b.p === pid) n += b.city ? 2 : 1
  if (st.longest === pid) n += 2
  if (st.largest === pid) n += 2
  if (hidden) n += st.scrolls[pid].filter((s) => s.k === 'merit').length
  return n
}

export function create(ids, { target = 10 } = {}, ctx) {
  const hexes = makeHexes()
  const st = {
    order: ids.slice(), target: target === 7 ? 7 : 10, hexes, fox: hexes.findIndex((h) => h.res === 'barren'),
    buildings: {}, roads: {}, res: Object.fromEntries(ids.map((i) => [i, bag()])), scrolls: Object.fromEntries(ids.map((i) => [i, []])),
    guards: Object.fromEntries(ids.map((i) => [i, 0])), roadLen: Object.fromEntries(ids.map((i) => [i, 0])),
    deck: shuffle(Object.entries(DECK).flatMap(([k, n]) => Array(n).fill(k))),
    phase: 'setup', setup: { i: 0, step: 'village', last: null }, turn: ids[0], turnNo: 0, dice: null, gain: null,
    need: {}, back: 'main', offer: null, offers: 0, freeRoads: 0, played: false, longest: null, largest: null, stolen: null, winner: null, seq: 0, events: [],
  }
  log(st, 'start', ids[0])
  arm(st, ctx, T.setup)
  return st
}

const setupSeat = (st, i) => (i < st.order.length ? st.order[i] : st.order[2 * st.order.length - 1 - i])

function finish(st, ctx) {
  const current = st.turn
  const best = Math.max(...st.order.map((p) => points(st, p)))
  st.winner = points(st, current) === best ? current : st.order.find((p) => points(st, p) === best)
  st.phase = 'over'; st.offer = null; st.freeRoads = 0; st.need = {}
  log(st, 'win', st.winner)
  arm(st, ctx, null)
}
const checkWin = (st, ctx) => {
  if (st.phase === 'setup' || st.phase === 'over') return false
  if (points(st, st.turn) < st.target) return false
  finish(st, ctx)
  return true
}

function startTurn(st, pid, ctx) {
  Object.assign(st, { turn: pid, phase: 'roll', turnNo: st.turnNo + 1, played: false, offer: null, offers: 0, freeRoads: 0, stolen: null, need: {} })
  if (st.turnNo > MAX_TURNS) return finish(st, ctx)
  if (checkWin(st, ctx)) return
  log(st, 'turn', pid)
  arm(st, ctx, T.roll)
}
const endTurn = (st, ctx) => startTurn(st, st.order[(st.order.indexOf(st.turn) + 1) % st.order.length], ctx)

function place(st, pid, kind, id) {
  if (kind === 'road') st.roads[id] = pid
  else st.buildings[id] = { p: pid, city: kind === 'city' }
  log(st, kind, pid)
  updateLongest(st)
}

function setupBuild(st, pid, id, ctx) {
  const n = st.order.length
  if (st.setup.step === 'village') {
    place(st, pid, 'village', id)
    if (st.setup.i >= n) for (const h of VERTS[id].hexes) { const r = st.hexes[h].res; if (r !== 'barren') st.res[pid][r]++ }
    st.setup = { ...st.setup, step: 'road', last: id }
    return arm(st, ctx, T.setup)
  }
  place(st, pid, 'road', id)
  st.setup = { i: st.setup.i + 1, step: 'village', last: null }
  if (st.setup.i >= 2 * n) return startTurn(st, st.order[0], ctx)
  st.turn = setupSeat(st, st.setup.i)
  arm(st, ctx, T.setup)
}

function build(st, pid, kind, id, ctx) {
  if (kind === 'road' && st.freeRoads > 0) st.freeRoads--
  else pay(st.res[pid], COST[kind])
  st.offer = null
  place(st, pid, kind, id)
  if (st.freeRoads > 0 && !roadSpots(st, pid).length) st.freeRoads = 0
  if (!checkWin(st, ctx)) arm(st, ctx, T.main)
}

function roll(st, ctx, fixed) {
  const d = fixed || [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]
  const sum = d[0] + d[1]
  st.dice = d; st.gain = {}
  log(st, 'roll', st.turn, { n: sum })
  if (sum === 7) {
    st.need = Object.fromEntries(st.order.filter((p) => total(st.res[p]) > 7).map((p) => [p, Math.floor(total(st.res[p]) / 2)]))
    st.back = 'main'
    log(st, 'seven', st.turn)
    if (Object.keys(st.need).length) { st.phase = 'discard'; arm(st, ctx, T.discard) } else { st.phase = 'fox'; arm(st, ctx, T.fox) }
    return
  }
  st.hexes.forEach((h, i) => {
    if (h.num !== sum || i === st.fox) return
    for (const v of HEXES[i].v) {
      const b = st.buildings[v]
      if (!b) continue
      const n = b.city ? 2 : 1
      st.res[b.p][h.res] += n
      st.gain[b.p] = st.gain[b.p] || {}
      st.gain[b.p][h.res] = (st.gain[b.p][h.res] || 0) + n
    }
  })
  st.phase = 'main'
  arm(st, ctx, T.main)
}

function discard(st, pid, cards, ctx) {
  pay(st.res[pid], cards)
  delete st.need[pid]
  log(st, 'discard', pid, { n: total(cards) })
  if (!Object.keys(st.need).length) { st.phase = 'fox'; arm(st, ctx, T.fox) }
}

export function foxVictims(st, hex) {
  return st.order.filter((p) => p !== st.turn && total(st.res[p]) > 0 && HEXES[hex].v.some((v) => st.buildings[v]?.p === p))
}
function moveFox(st, hex, victim, ctx) {
  st.fox = hex
  const list = foxVictims(st, hex)
  const from = list.includes(victim) ? victim : list[Math.floor(Math.random() * list.length)]
  log(st, 'fox', st.turn)
  if (from) {
    const cards = RES.flatMap((r) => Array(st.res[from][r]).fill(r))
    const r = cards[Math.floor(Math.random() * cards.length)]
    st.res[from][r]--; st.res[st.turn][r]++
    st.stolen = { by: st.turn, from, res: r }
    log(st, 'steal', st.turn, { from }) // the resource stays secret
  }
  st.phase = st.back
  arm(st, ctx, st.back === 'roll' ? T.roll : T.main)
}

const playable = (st, pid, k) => k !== 'merit' && !st.played && st.scrolls[pid].some((s) => s.k === k && s.turn < st.turnNo)
function playScroll(st, pid, msg, ctx) {
  const k = msg.k
  if (typeof k !== 'string' || !Object.hasOwn(SCROLLS, k) || !playable(st, pid, k)) return '现在不能用 / cannot play that now'
  if (st.phase !== 'main' && !(st.phase === 'roll' && k === 'guard')) return '先掷骰子 / roll first'
  if (k === 'bounty' && !(Array.isArray(msg.res) && msg.res.length === 2 && msg.res.every((r) => RES.includes(r)))) return '选 2 张资源 / pick 2 resources'
  if (k === 'gather' && !RES.includes(msg.res)) return '选一种资源 / pick a resource'
  if (k === 'path' && !roadSpots(st, pid).length) return '没有可修路的位置 / no room for roads'
  st.scrolls[pid].splice(st.scrolls[pid].findIndex((s) => s.k === k && s.turn < st.turnNo), 1)
  st.played = true; st.offer = null
  log(st, 'play', pid, { card: k })
  if (k === 'guard') {
    st.guards[pid]++
    if (st.guards[pid] >= 3 && st.largest !== pid && (!st.largest || st.guards[pid] > st.guards[st.largest])) { st.largest = pid; log(st, 'largest', pid) }
    st.back = st.phase; st.phase = 'fox'
    if (points(st, pid) >= st.target) return void finish(st, ctx)
    return void arm(st, ctx, T.fox)
  }
  if (k === 'path') st.freeRoads = Math.min(2, LIMIT.road - roadCount(st, pid))
  if (k === 'bounty') for (const r of msg.res) st.res[pid][r]++
  if (k === 'gather') for (const p of st.order) if (p !== pid) { st.res[pid][msg.res] += st.res[p][msg.res]; st.res[p][msg.res] = 0 }
  arm(st, ctx, T.main)
  return null
}

function buy(st, pid, ctx) {
  pay(st.res[pid], COST.scroll)
  st.offer = null
  st.scrolls[pid].push({ k: st.deck.pop(), turn: st.turnNo })
  log(st, 'buy', pid)
  if (!checkWin(st, ctx)) arm(st, ctx, T.main)
}

function makeOffer(st, pid, msg) {
  const give = parseBag(msg.give), want = parseBag(msg.want)
  if (!give || !want || !total(give) || !total(want) || RES.some((r) => give[r] && want[r])) return '交易内容不对 / invalid trade'
  if (!afford(st.res[pid], give)) return '资源不够 / you do not have that'
  if (st.offers >= 4) return '本回合交易次数用完 / no more offers this turn'
  st.offers++
  st.offer = { by: pid, id: st.offers, give, want, replies: {} }
  log(st, 'offer', pid)
  return null
}
function reply(st, pid, yes) {
  const o = st.offer
  if (!o || pid === o.by || o.replies[pid]) return '没有可回应的交易 / no offer'
  if (yes) {
    if (!afford(st.res[pid], o.want)) return '资源不够 / you do not have that'
    for (const r of RES) {
      st.res[o.by][r] += o.want[r] - o.give[r]
      st.res[pid][r] += o.give[r] - o.want[r]
    }
    st.offer = null
    log(st, 'trade', o.by, { with: pid })
    return null
  }
  o.replies = { ...o.replies, [pid]: 'no' }
  if (st.order.every((p) => p === o.by || o.replies[p])) { st.offer = null; log(st, 'declined', o.by) }
  return null
}

// what happens when the clock runs out (or the host skips)
function auto(st, ctx) {
  const run = (pid) => { const m = botMove(st, pid); if (m) handle(st, pid, m, ctx) }
  if (st.phase === 'setup') run(st.turn)
  else if (st.phase === 'roll') roll(st, ctx)
  else if (st.phase === 'discard') for (const p of Object.keys(st.need)) discard(st, p, botDiscard(st, p, st.need[p]), ctx)
  else if (st.phase === 'fox') { const m = botFox(st); moveFox(st, m.hex, m.victim, ctx) }
  else if (st.phase === 'main') {
    while (st.phase === 'main' && st.freeRoads > 0) {
      const spots = roadSpots(st, st.turn)
      if (!spots.length) break
      build(st, st.turn, 'road', botRoad(st, st.turn, spots), ctx)
    }
    if (st.phase === 'main') endTurn(st, ctx)
  }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (msg.a === 'discard') {
    if (st.phase !== 'discard' || !st.need[pid]) return '现在不用弃牌 / nothing to discard'
    const cards = parseBag(msg.res)
    if (!cards || total(cards) !== st.need[pid] || !afford(st.res[pid], cards)) return `要弃 ${st.need[pid]} 张 / discard exactly ${st.need[pid]}`
    discard(st, pid, cards, ctx)
    return null
  }
  if (msg.a === 'reply') return st.phase === 'main' ? reply(st, pid, msg.yes === true) : '没有可回应的交易 / no offer'
  if (pid !== st.turn) return 'not your turn'
  if (msg.a === 'build') {
    const { kind, id } = msg
    if (kind !== 'road' && kind !== 'village' && kind !== 'city') return '不能建这个 / cannot build that'
    if (st.phase === 'setup') {
      if (kind !== st.setup.step || !spotsFor(st, pid, kind).includes(id)) return '这里不能建 / not a legal spot'
      setupBuild(st, pid, id, ctx)
      return null
    }
    if (st.phase !== 'main') return '现在不能建 / not now'
    const free = kind === 'road' && st.freeRoads > 0
    if (!free && !afford(st.res[pid], COST[kind])) return '资源不够 / not enough resources'
    if (!spotsFor(st, pid, kind).includes(id)) return '这里不能建 / not a legal spot'
    build(st, pid, kind, id, ctx)
  } else if (msg.a === 'roll') {
    if (st.phase !== 'roll') return '现在不能掷 / not now'
    roll(st, ctx)
  } else if (msg.a === 'fox') {
    if (st.phase !== 'fox') return '现在不能移动灵狐 / not now'
    if (!Number.isInteger(msg.hex) || !HEXES[msg.hex] || msg.hex === st.fox) return '换一个地块 / pick another tile'
    moveFox(st, msg.hex, msg.victim, ctx)
  } else if (msg.a === 'play') {
    if (st.phase !== 'main' && st.phase !== 'roll') return '现在不能用 / not now'
    return playScroll(st, pid, msg, ctx) || null
  } else if (st.phase !== 'main') {
    return ['buy', 'bank', 'offer', 'cancel', 'end'].includes(msg.a) ? '现在不行 / not now' : null
  } else if (msg.a === 'buy') {
    if (!st.deck.length) return '卷轴抽完了 / no scrolls left'
    if (!afford(st.res[pid], COST.scroll)) return '资源不够 / not enough resources'
    buy(st, pid, ctx)
  } else if (msg.a === 'bank') {
    const { give, get } = msg
    if (!RES.includes(give) || !RES.includes(get) || give === get) return '换不了 / invalid swap'
    if (st.res[pid][give] < 4) return '要 4 张相同的 / you need 4 of a kind'
    st.res[pid][give] -= 4; st.res[pid][get]++; st.offer = null
    log(st, 'bank', pid)
    arm(st, ctx, T.main)
  } else if (msg.a === 'offer') {
    return makeOffer(st, pid, msg)
  } else if (msg.a === 'cancel') {
    st.offer = null
  } else if (msg.a === 'end') {
    endTurn(st, ctx)
  }
  return null
}

export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase, order: st.order, target: st.target, turn: st.turn, turnNo: st.turnNo, deadline: st.deadline,
    scores: Object.fromEntries(st.order.map((p) => [p, points(st, p, over)])),
    hexes: st.hexes, fox: st.fox, buildings: st.buildings, roads: st.roads, dice: st.dice, gain: st.gain,
    counts: Object.fromEntries(st.order.map((p) => [p, total(st.res[p])])),
    scrollCounts: Object.fromEntries(st.order.map((p) => [p, st.scrolls[p].length])),
    merits: over ? Object.fromEntries(st.order.map((p) => [p, st.scrolls[p].filter((s) => s.k === 'merit').length])) : null,
    guards: st.guards, roadLen: st.roadLen, longest: st.longest, largest: st.largest, need: st.need, offer: st.offer, offers: st.offers,
    setupStep: st.phase === 'setup' ? st.setup.step : null, freeRoads: st.freeRoads, deckLeft: st.deck.length, winner: st.winner, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  const res = st.res[pid]
  const spots = { road: [], village: [], city: [] }
  if (mine && st.phase === 'setup') spots[st.setup.step] = spotsFor(st, pid, st.setup.step)
  if (mine && st.phase === 'main') for (const k of ['road', 'village', 'city']) spots[k] = spotsFor(st, pid, k)
  const s = st.stolen
  return {
    res, mine, spots,
    scrolls: st.scrolls[pid].map((c) => ({ k: c.k, ready: mine && (st.phase === 'main' || (st.phase === 'roll' && c.k === 'guard')) && c.k !== 'merit' && !st.played && c.turn < st.turnNo, fresh: c.turn >= st.turnNo })),
    discard: st.phase === 'discard' ? st.need[pid] || 0 : 0,
    fox: mine && st.phase === 'fox' ? HEXES.map((_, i) => (i === st.fox ? null : foxVictims(st, i))) : null,
    stolen: s && (s.by === pid || s.from === pid) ? s : null,
  }
}

// ---- computer player ----
const vertexValue = (st, v, pid) => {
  const have = new Set()
  if (pid) for (const [id, b] of Object.entries(st.buildings)) if (b.p === pid) for (const h of VERTS[id].hexes) have.add(st.hexes[h].res)
  let n = 0
  for (const h of VERTS[v].hexes) {
    const { res, num } = st.hexes[h]
    if (res !== 'barren') n += pips(num) + (have.has(res) ? 0 : 1.5)
  }
  return n
}
const best = (list, score) => list.reduce((a, b) => (a === null || score(b) > score(a) ? b : a), null)

// first road on the way to the most attractive reachable building site
function botRoad(st, pid, spots) {
  const seen = new Map(), queue = []
  for (const e of spots) {
    for (const v of [EDGES[e].a, EDGES[e].b]) if (!seen.has(v)) { seen.set(v, { first: e, d: 1 }); queue.push(v) }
  }
  let pick = null, score = -1
  while (queue.length) {
    const v = queue.shift(), { first, d } = seen.get(v)
    const mineAlready = VERTS[v].edges.some((e) => st.roads[e] === pid)
    if (!mineAlready && clearSite(st, v)) {
      const s = vertexValue(st, v, pid) / (d + 0.5)
      if (s > score) { score = s; pick = first }
    }
    if (d >= 4 || (st.buildings[v] && st.buildings[v].p !== pid)) continue
    for (const e of VERTS[v].edges) {
      if (st.roads[e]) continue
      const to = EDGES[e].a === v ? EDGES[e].b : EDGES[e].a
      if (!seen.has(to)) { seen.set(to, { first, d: d + 1 }); queue.push(to) }
    }
  }
  return pick ?? spots[Math.floor(Math.random() * spots.length)]
}

function botDiscard(st, pid, n) {
  const have = { ...st.res[pid] }, out = bag()
  for (let i = 0; i < n; i++) {
    const r = best(RES.filter((x) => have[x] > 0), (x) => have[x])
    have[r]--; out[r]++
  }
  return out
}

function botFox(st) {
  const me = st.turn
  const score = (i) => {
    const h = st.hexes[i]
    let s = Math.random()
    for (const v of HEXES[i].v) {
      const b = st.buildings[v]
      if (!b) continue
      const w = pips(h.num) * (b.city ? 2 : 1)
      s += b.p === me ? -3 * w : w * (1 + points(st, b.p, false) / 5)
    }
    return s + (foxVictims(st, i).length ? 2 : 0)
  }
  const hex = best(HEXES.map((_, i) => i).filter((i) => i !== st.fox), score)
  const victim = best(foxVictims(st, hex), (p) => points(st, p, false) * 100 + total(st.res[p]))
  return victim ? { a: 'fox', hex, victim } : { a: 'fox', hex }
}

const missing = (have, cost) => Object.entries(cost).reduce((s, [r, n]) => s + Math.max(0, n - have[r]), 0)

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const have = st.res[pid]
  if (st.phase === 'discard') return st.need[pid] ? { a: 'discard', res: botDiscard(st, pid, st.need[pid]) } : null
  if (st.phase === 'main' && st.offer && pid !== st.offer.by) {
    if (st.offer.replies[pid]) return null
    const { give, want, by } = st.offer
    const good = afford(have, want) && total(give) >= total(want) && points(st, by, false) < st.target - 2 &&
      RES.every((r) => !want[r] || have[r] - want[r] >= 1) && RES.some((r) => give[r] && have[r] === 0)
    return { a: 'reply', yes: good }
  }
  if (st.turn !== pid) return null
  if (st.phase === 'setup') {
    const kind = st.setup.step
    const spots = spotsFor(st, pid, kind)
    if (!spots.length) return null
    return { a: 'build', kind, id: kind === 'village' ? best(spots, (v) => vertexValue(st, v, pid) + Math.random()) : botRoad(st, pid, spots) }
  }
  if (st.phase === 'roll') {
    const blocked = HEXES[st.fox].v.some((v) => st.buildings[v]?.p === pid)
    if (playable(st, pid, 'guard') && (blocked || st.scrolls[pid].filter((s) => s.k === 'guard').length > 1)) return { a: 'play', k: 'guard' }
    return { a: 'roll' }
  }
  if (st.phase === 'fox') return botFox(st)

  const roads = roadSpots(st, pid)
  if (st.freeRoads > 0 && roads.length) return { a: 'build', kind: 'road', id: botRoad(st, pid, roads) }
  const cities = citySpots(st, pid), villages = villageSpots(st, pid)
  const value = (v) => vertexValue(st, v, pid)
  if (cities.length && afford(have, COST.city)) return { a: 'build', kind: 'city', id: best(cities, value) }
  if (villages.length && afford(have, COST.village)) return { a: 'build', kind: 'village', id: best(villages, value) }

  // what are we saving up for?
  const goals = []
  if (cities.length) goals.push(COST.city)
  if (villages.length) goals.push(COST.village)
  else if (roads.length && buildCount(st, pid, false) < LIMIT.village) goals.push(COST.road)
  if (!goals.length && st.deck.length) goals.push(COST.scroll)
  const goal = best(goals, (c) => -missing(have, c))

  if (goal) {
    const short = RES.filter((r) => (goal[r] || 0) > have[r])
    if (playable(st, pid, 'bounty') && short.length) {
      const first = short[0]
      const second = (goal[first] || 0) - have[first] >= 2 ? first : short[1] || first
      return { a: 'play', k: 'bounty', res: [first, second] }
    }
    if (playable(st, pid, 'gather') && short.length) return { a: 'play', k: 'gather', res: best(short, (r) => st.order.reduce((s, p) => s + (p === pid ? 0 : st.res[p][r]), 0)) }
  }
  if (playable(st, pid, 'path') && roads.length && !villages.length) return { a: 'play', k: 'path' }
  if (playable(st, pid, 'guard')) return { a: 'play', k: 'guard' }

  if (!villages.length && roads.length && buildCount(st, pid, false) < LIMIT.village && afford(have, COST.road)) return { a: 'build', kind: 'road', id: botRoad(st, pid, roads) }
  if (st.deck.length && afford(have, COST.scroll)) {
    const spare = RES.every((r) => !goal || !COST.scroll[r] || have[r] - COST.scroll[r] >= (goal[r] || 0))
    if (!goal || spare || total(have) > 7) return { a: 'buy' }
  }
  if (goal) {
    const get = RES.find((r) => (goal[r] || 0) > have[r])
    const give = best(RES.filter((r) => r !== get && have[r] - (goal[r] || 0) >= 4), (r) => have[r] - (goal[r] || 0))
    if (get && give) return { a: 'bank', give, get }
  }
  // nothing to aim for with a resource: turn a big pile into what we have least of
  const pile = RES.find((r) => have[r] >= 8)
  if (pile) return { a: 'bank', give: pile, get: best(RES.filter((r) => r !== pile), (r) => -have[r]) }
  if (total(have) > 7 && roads.length && afford(have, COST.road)) return { a: 'build', kind: 'road', id: botRoad(st, pid, roads) }
  return { a: 'end' }
}
