import { shuffle } from '../../poker/engine'

// Mountains & Rivers: a tile-laying game. All state is plain JSON so the TV can save it.
export const defaults = { tiles: 45, turnSec: 60 }
export const FOLLOWERS = 7
const FOLLOW_MS = 25000

// Sides are 0 north, 1 east, 2 south, 3 west. e: edge kinds (t town, r road, f bamboo field).
// towns / roads list the sides each separate feature touches; n = copies in the box.
const tile = (e, n, o = {}) => ({ e, n, towns: [], roads: [], temple: false, lantern: false, ...o })
export const TILES = [
  tile('ffff', 4, { temple: true }),
  tile('ffrf', 2, { temple: true, roads: [[2]] }),
  tile('tttt', 1, { towns: [[0, 1, 2, 3]], lantern: true }),
  tile('tfff', 5, { towns: [[0]] }),
  tile('trfr', 4, { towns: [[0]], roads: [[1, 3]] }), // 4: the opening tile
  tile('trrf', 3, { towns: [[0]], roads: [[1, 2]] }),
  tile('tfrr', 3, { towns: [[0]], roads: [[2, 3]] }),
  tile('trrr', 3, { towns: [[0]], roads: [[1], [2], [3]] }),
  tile('ttff', 3, { towns: [[0, 1]] }),
  tile('ttff', 2, { towns: [[0, 1]], lantern: true }),
  tile('ttrr', 3, { towns: [[0, 1]], roads: [[2, 3]] }),
  tile('ttrr', 1, { towns: [[0, 1]], roads: [[2, 3]], lantern: true }),
  tile('tftf', 3, { towns: [[0], [2]] }),
  tile('ttff', 2, { towns: [[0], [1]] }),
  tile('ftft', 2, { towns: [[1, 3]] }),
  tile('ftft', 1, { towns: [[1, 3]], lantern: true }),
  tile('ttft', 3, { towns: [[0, 1, 3]] }),
  tile('ttft', 1, { towns: [[0, 1, 3]], lantern: true }),
  tile('ttrt', 1, { towns: [[0, 1, 3]], roads: [[2]] }),
  tile('ttrt', 2, { towns: [[0, 1, 3]], roads: [[2]], lantern: true }),
  tile('rfrf', 7, { roads: [[0, 2]] }),
  tile('ffrr', 8, { roads: [[2, 3]] }),
  tile('frrr', 4, { roads: [[1], [2], [3]] }),
  tile('rrrr', 1, { roads: [[0], [1], [2], [3]] }),
]
export const START_TILE = 4
export const DECK_SIZE = TILES.reduce((s, t) => s + t.n, 0) - 1

export const features = (t) => [
  ...TILES[t].towns.map((sides) => ({ type: 'town', sides })),
  ...TILES[t].roads.map((sides) => ({ type: 'road', sides })),
  ...(TILES[t].temple ? [{ type: 'temple', sides: [] }] : []),
]
export const edgeAt = (t, rot, side) => TILES[t].e[(side - rot + 4) % 4]
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]
export const key = (x, y) => x + ',' + y

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function fits(st, t, x, y, rot) {
  if (st.board[key(x, y)]) return false
  let touching = false
  for (let d = 0; d < 4; d++) {
    const n = st.board[key(x + DIRS[d][0], y + DIRS[d][1])]
    if (!n) continue
    if (edgeAt(n.t, n.rot, (d + 2) % 4) !== edgeAt(t, rot, d)) return false
    touching = true
  }
  return touching
}

// every legal cell for this tile, with the rotations that work there
export function spotsFor(st, t) {
  const seen = new Set(), out = []
  for (const c of Object.values(st.board)) for (const [dx, dy] of DIRS) {
    const x = c.x + dx, y = c.y + dy, k = key(x, y)
    if (seen.has(k) || st.board[k]) continue
    seen.add(k)
    const rots = [0, 1, 2, 3].filter((r) => fits(st, t, x, y, r))
    if (rots.length) out.push({ x, y, rots })
  }
  return out
}

const neighbours = (st, x, y) => {
  let n = 0
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && st.board[key(x + dx, y + dy)]) n++
  return n
}

// the whole town / road / temple that feature f of the tile at x,y belongs to
export function component(st, x, y, f) {
  const first = features(st.board[key(x, y)].t)[f]
  if (first.type === 'temple') {
    const around = neighbours(st, x, y)
    return { type: 'temple', nodes: [{ x, y, f }], ids: new Set([`${x},${y},${f}`]), tiles: around + 1, lanterns: 0, open: around < 8 }
  }
  const ids = new Set([`${x},${y},${f}`]), cells = new Set(), nodes = [], queue = [{ x, y, f }]
  let lanterns = 0, open = false
  while (queue.length) {
    const node = queue.pop(), c = st.board[key(node.x, node.y)]
    nodes.push(node)
    cells.add(key(node.x, node.y))
    const feat = features(c.t)[node.f]
    if (feat.type === 'town' && TILES[c.t].lantern) lanterns++
    for (const side of feat.sides) {
      const d = (side + c.rot) % 4, nx = node.x + DIRS[d][0], ny = node.y + DIRS[d][1]
      const n = st.board[key(nx, ny)]
      if (!n) { open = true; continue }
      const back = (d + 2) % 4
      const g = features(n.t).findIndex((q) => q.sides.some((s) => (s + n.rot) % 4 === back))
      const id = `${nx},${ny},${g}`
      if (g >= 0 && !ids.has(id)) { ids.add(id); queue.push({ x: nx, y: ny, f: g }) }
    }
  }
  return { type: first.type, nodes, ids, tiles: cells.size, lanterns, open }
}

// town 2 per tile and lantern when finished (1 if not), road 1 per tile, temple 1 + tiles around it
export const points = (c) => (c.type === 'town' ? (c.tiles + c.lanterns) * (c.open ? 1 : 2) : c.tiles)
export const followersOn = (st, c) => st.followers.filter((w) => c.ids.has(`${w.x},${w.y},${w.f}`))
export const supply = (st, pid) => FOLLOWERS - st.followers.filter((w) => w.pid === pid).length

// the majority owner(s) score, then everyone on the feature goes home
function award(st, c, done) {
  const on = followersOn(st, c)
  if (!on.length) return
  const count = {}
  on.forEach((w) => { count[w.pid] = (count[w.pid] || 0) + 1 })
  const max = Math.max(...Object.values(count)), winners = Object.keys(count).filter((p) => count[p] === max), pts = points(c)
  winners.forEach((p) => { st.scores[p] += pts; st.tally[p][c.type] += pts })
  st.followers = st.followers.filter((w) => !on.includes(w))
  if (done) log(st, 'score', undefined, { type: c.type, pts, ids: winners })
}

// score whatever the tile just placed has completed
function scoreCompleted(st) {
  const { x, y } = st.last
  features(st.board[key(x, y)].t).forEach((feat, f) => {
    if (feat.type === 'temple') return
    const c = component(st, x, y, f)
    if (!c.open) award(st, c, true)
  })
  for (const w of st.followers.slice()) {
    if (features(st.board[key(w.x, w.y)].t)[w.f].type !== 'temple') continue
    const c = component(st, w.x, w.y, w.f)
    if (!c.open) award(st, c, true)
  }
}

function finish(st, ctx) {
  while (st.followers.length) { const w = st.followers[0]; award(st, component(st, w.x, w.y, w.f), false) }
  st.phase = 'over'; st.turn = null; st.tile = null
  log(st, 'end')
  arm(st, ctx, null)
}

// draw until a tile can actually be placed
function draw(st, ctx) {
  while (st.deck.length) {
    const t = st.deck.pop()
    if (!spotsFor(st, t).length) { log(st, 'toss'); continue }
    st.tile = t; st.phase = 'place'
    arm(st, ctx, st.turnSec * 1000)
    return
  }
  finish(st, ctx)
}

function nextTurn(st, ctx) {
  scoreCompleted(st)
  st.turn = st.order[(st.order.indexOf(st.turn) + 1) % st.order.length]
  draw(st, ctx)
}

export function create(ids, settings = {}, ctx) {
  const tiles = [30, 45, DECK_SIZE].includes(settings.tiles) ? settings.tiles : defaults.tiles
  const turnSec = [30, 60, 90].includes(settings.turnSec) ? settings.turnSec : defaults.turnSec
  const box = TILES.flatMap((d, t) => Array(d.n).fill(t))
  box.splice(box.indexOf(START_TILE), 1)
  const st = {
    order: ids.slice(), turnSec, total: tiles, deck: shuffle(box).slice(0, tiles),
    board: { [key(0, 0)]: { x: 0, y: 0, t: START_TILE, rot: 0 } }, followers: [], last: null, seq: 0, events: [],
    scores: Object.fromEntries(ids.map((p) => [p, 0])), tally: Object.fromEntries(ids.map((p) => [p, { town: 0, road: 0, temple: 0 }])),
    turn: ids[Math.floor(Math.random() * ids.length)], tile: null, phase: 'place',
  }
  draw(st, ctx)
  return st
}

// features of the just-placed tile that nobody holds yet
export function options(st) {
  if (!st.last) return []
  const { x, y } = st.last
  return features(st.board[key(x, y)].t).flatMap((feat, f) => {
    const c = component(st, x, y, f)
    return followersOn(st, c).length ? [] : [{ f, type: feat.type, tiles: c.tiles, open: c.open, pts: points(c) }]
  })
}

function place(st, x, y, rot, ctx) {
  st.board[key(x, y)] = { x, y, t: st.tile, rot }
  st.last = { x, y }
  st.tile = null
  log(st, 'place', st.turn)
  if (supply(st, st.turn) > 0 && options(st).length) { st.phase = 'follow'; arm(st, ctx, FOLLOW_MS) } else nextTurn(st, ctx)
}

function follow(st, f, ctx) {
  if (f >= 0) {
    st.followers = [...st.followers, { pid: st.turn, x: st.last.x, y: st.last.y, f }]
    log(st, 'follow', st.turn, { type: features(st.board[key(st.last.x, st.last.y)].t)[f].type })
  }
  nextTurn(st, ctx)
}

// clock ran out (or the host skips)
function auto(st, ctx) {
  if (st.phase === 'place') {
    const list = spotsFor(st, st.tile), s = list[Math.floor(Math.random() * list.length)]
    place(st, s.x, s.y, s.rots[0], ctx)
  } else if (st.phase === 'follow') follow(st, -1, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (a !== 'place' && a !== 'follow') return null
  if (st.phase === 'over') return '游戏结束了 / game over'
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (st.phase !== a) return '现在不能这样做 / not now'
  if (a === 'place') {
    const { x, y, rot } = msg
    if (![x, y, rot].every(Number.isInteger) || rot < 0 || rot > 3 || !fits(st, st.tile, x, y, rot)) return '这里放不下 / cannot place there'
    place(st, x, y, rot, ctx)
  } else {
    const f = msg.f
    if (f !== -1 && !options(st).some((o) => o.f === f)) return '这里不能派随从 / cannot put a follower there'
    follow(st, f, ctx)
  }
  return null
}

// nothing in this game is secret except the order of the deck
export function pub(st) {
  return {
    phase: st.phase, order: st.order, scores: st.scores, turn: st.turn, deadline: st.deadline, board: Object.values(st.board), followers: st.followers,
    tile: st.tile, last: st.last, left: st.deck.length, total: st.total, supply: Object.fromEntries(st.order.map((p) => [p, supply(st, p)])),
    spots: st.phase === 'place' ? spotsFor(st, st.tile) : [], tally: st.phase === 'over' ? st.tally : null, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase !== 'over' && st.turn === pid
  return { mine, options: mine && st.phase === 'follow' ? options(st) : [] }
}

// ---- computer players ----
function rate(st, pid, s, rot) {
  const k = key(s.x, s.y)
  st.board[k] = { x: s.x, y: s.y, t: st.tile, rot }
  let v = Math.random() * 0.8
  const have = supply(st, pid)
  features(st.tile).forEach((feat, f) => {
    const c = component(st, s.x, s.y, f), on = followersOn(st, c)
    if (feat.type === 'temple') { if (have > 1) v += 2 + c.tiles * 0.4; return }
    if (on.length) {
      const mine = on.filter((w) => w.pid === pid).length, rest = Math.max(0, ...st.order.filter((p) => p !== pid).map((p) => on.filter((w) => w.pid === p).length))
      const sign = mine && mine >= rest ? 1 : -1
      v += sign * (c.open ? (c.type === 'town' ? 1.5 : 0.8) : points(c) * 1.5)
    } else if (have > 0) v += c.open ? c.tiles * 0.3 : points(c)
  })
  for (const w of st.followers) if (Math.abs(w.x - s.x) <= 1 && Math.abs(w.y - s.y) <= 1 && features(st.board[key(w.x, w.y)].t)[w.f].type === 'temple') v += w.pid === pid ? 1.5 : -0.7
  delete st.board[k]
  return v
}

export function botMove(st, pid) {
  if (st.phase === 'over' || st.turn !== pid) return null
  if (st.phase === 'place') {
    let best = null
    for (const s of spotsFor(st, st.tile)) for (const rot of s.rots) {
      const v = rate(st, pid, s, rot)
      if (!best || v > best.v) best = { v, move: { a: 'place', x: s.x, y: s.y, rot } }
    }
    return best.move
  }
  const have = supply(st, pid)
  let best = { f: -1, v: have > 4 ? 0 : have > 2 ? 3 : 4.5 } // keep some followers back when running low
  for (const o of options(st)) {
    const v = !o.open ? o.pts * 3 : o.type === 'temple' ? 4 + o.tiles : o.type === 'town' ? 2 + o.tiles * 2 : 1 + o.tiles
    if (v > best.v) best = { f: o.f, v }
  }
  return { a: 'follow', f: best.f }
}
