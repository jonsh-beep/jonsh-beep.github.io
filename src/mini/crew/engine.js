// 云舟寻宝 Cloud Ship Treasure: draw a two-sided crew tile, keep the face you see or flip it once (and then live
// with the other one), and put it in a column of your ship, bottom up. Most coins wins.
export const defaults = { board: 'cloud', secs: 40 }

export const CREW = {
  mapper: { zh: '画舆师', en: 'Mapmaker' },
  stargazer: { zh: '观星师', en: 'Stargazer' },
  cook: { zh: '掌勺', en: 'Cook' },
  fox: { zh: '灵狐', en: 'Spirit Fox' },
  crane: { zh: '纸鹤', en: 'Paper Crane' },
  firework: { zh: '爆竹匠', en: 'Firework Maker' },
  carpenter: { zh: '木匠', en: 'Carpenter' },
  lookout: { zh: '瞭望手', en: 'Lookout' },
  rower: { zh: '桨手', en: 'Rower' },
}
export const KEYS = Object.keys(CREW)
// every pair of different crew is printed back to back, twice: 72 tiles, each crew on 16 of them
export const TILES = KEYS.flatMap((a, i) => KEYS.slice(i + 1).flatMap((b) => [[a, b], [b, a]]))

export const COIN = { fox: 1, firework: 5 }
export const MAP_COIN = 1 // paid at the end of the holder's own turn
export const PER_MAPPER = 2
export const BOMBS = 3 // this many fireworks face up at the end and the ship blows up
export const CARPENTER = 3
export const LOOKOUT = 4
export const CRANE = -1
export const ROWERS = [0, 1, 4, 9, 16, 25] // by the number of columns that hold a rower
export const FULL_TO_END = 4

// columns are [lowest level, number of places]; a row is one level across the whole ship. Every ship has 15 places.
export const BOARDS = {
  cloud: { zh: '云舟', en: 'Cloud Ship', cols: [[0, 2], [0, 3], [0, 5], [2, 2], [0, 3]] },
  whale: { zh: '鲸背', en: 'Whale Back', cols: [[0, 2], [0, 3], [0, 5], [0, 1], [0, 4]] },
  raft: { zh: '竹筏', en: 'Bamboo Raft', cols: [[0, 3], [0, 3], [0, 2], [0, 5], [0, 2]] },
  isle: { zh: '浮岛', en: 'Floating Isle', cols: [[1, 3], [0, 4], [0, 5], [2, 2], [2, 1]] },
}
export const CLOUD = { map: 1, coins: { 2: 5, 4: 3 } } // column numbers count from 0
export const WHALE = { first: [1, 2, 6, 0, 4], later: [0, 1, 3, 2, 2] }
export const RAFT = { map: 0, same: { col: 1, coins: 6 }, differ: { col: 3, coins: 4 } }
export const ISLE = { flat: { col: 0, coins: 3 }, perFull: { col: 1, coins: 2 }, perKind: { col: 2, coins: 1 }, pay: { col: 4, coins: 1 } }

const FINAL_MS = 0
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-11), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export const face = (tile) => TILES[tile.t][tile.up]
export const full = (st, pid, c) => st.ships[pid][c].length >= BOARDS[st.board].cols[c][1]
export const fullCount = (st, pid) => BOARDS[st.board].cols.filter((_, c) => full(st, pid, c)).length
const tilesOf = (st, pid) => st.ships[pid].flatMap((col, c) => col.map((tile, i) => ({ tile, c, i, row: BOARDS[st.board].cols[c][0] + i, face: face(tile) })))
export const countFace = (st, pid, k) => tilesOf(st, pid).filter((x) => x.face === k).length

// where a new tile may go
export function legal(st, pid) {
  return BOARDS[st.board].cols.map((_, c) => c).filter((c) => !full(st, pid, c) && !(st.board === 'isle' && c === ISLE.pay.col && st.coins[pid] < ISLE.pay.coins))
}
// the tiles touching this one: above and below in its column, and the same row next door
export function neighbours(st, pid, c, i) {
  const cols = BOARDS[st.board].cols, row = cols[c][0] + i
  return tilesOf(st, pid).filter((x) => (x.c === c && Math.abs(x.i - i) === 1) || (Math.abs(x.c - c) === 1 && x.row === row)).map(({ c, i }) => ({ c, i }))
}

export function create(ids, settings = {}, ctx) {
  const board = BOARDS[settings.board] ? settings.board : defaults.board
  const secs = [25, 40, 60].includes(settings.secs) ? settings.secs : defaults.secs
  const st = {
    board, secs, order: ids.slice(), turn: ids[0], turnNo: 0, round: 1, phase: 'place', hand: null, fox: null, col: null, draws: 0, final: false,
    bag: shuffle(TILES.map((_, i) => i)), map: null, claimed: {}, winner: null, result: null, seq: 0, events: [], deadline: null, gain: [],
    coins: Object.fromEntries(ids.map((p) => [p, 0])),
    ships: Object.fromEntries(ids.map((p) => [p, BOARDS[board].cols.map(() => [])])),
  }
  log(st, 'start')
  startTurn(st, ctx)
  return st
}

// take the next tile that can go somewhere; false when there is none to take
function draw(st) {
  if (!legal(st, st.turn).length) return false
  if (!st.bag.length) return false
  st.hand = { t: st.bag.pop(), up: Math.random() < 0.5 ? 0 : 1, flipped: false }
  return true
}
function startTurn(st, ctx) {
  st.turnNo++
  st.col = null; st.fox = null; st.draws = 0; st.gain = []
  st.phase = 'place'
  if (!draw(st)) return endTurn(st, ctx)
  arm(st, ctx, st.secs * 1000)
}

const pay = (st, pid, n, why) => { if (!n) return; st.coins[pid] += n; st.gain.push({ n, why }) }
function takeMap(st, pid) {
  if (st.map === pid) return
  log(st, 'map', pid, { from: st.map })
  st.map = pid
}

// what a crew member does the moment they arrive, or are turned up by the fox
function arrive(st, pid, c, i) {
  const x = tilesOf(st, pid).find((y) => y.c === c && y.i === i), k = x.face
  if (k === 'mapper') takeMap(st, pid)
  else if (k === 'stargazer') pay(st, pid, PER_MAPPER * countFace(st, pid, 'mapper'), k)
  else if (k === 'cook') pay(st, pid, tilesOf(st, pid).filter((y) => y.row === x.row).length, k)
  else if (k === 'firework') { pay(st, pid, COIN.firework, k); if (countFace(st, pid, k) === BOMBS) log(st, 'danger', pid) }
  else if (k === 'crane') st.draws++
  else if (k === 'fox') {
    pay(st, pid, COIN.fox, k)
    if (neighbours(st, pid, c, i).length) st.fox = { c, i }
  }
}

// what filling a column is worth right now (end-of-game column bonuses are counted at the end)
function columnBonus(st, pid, c) {
  if (st.board === 'cloud') {
    if (c === CLOUD.map) takeMap(st, pid)
    else pay(st, pid, CLOUD.coins[c] || 0, 'column')
  } else if (st.board === 'whale') {
    const first = st.claimed[c] === undefined
    if (first) st.claimed[c] = pid
    pay(st, pid, (first ? WHALE.first : WHALE.later)[c], 'column')
  } else if (st.board === 'raft') {
    if (c === RAFT.map) takeMap(st, pid)
  } else {
    if (c === ISLE.flat.col) pay(st, pid, ISLE.flat.coins, 'column')
    else if (c === ISLE.perFull.col) pay(st, pid, ISLE.perFull.coins * fullCount(st, pid), 'column')
    else if (c === ISLE.perKind.col) pay(st, pid, ISLE.perKind.coins * new Set(st.ships[pid][c].map(face)).size, 'column')
  }
}

// after a placement: the fox first, then the column, then any extra draw, then the turn ends
function carryOn(st, ctx) {
  const pid = st.turn
  if (st.fox) { st.phase = 'fox'; return arm(st, ctx, st.secs * 1000) }
  if (st.col !== null) {
    if (full(st, pid, st.col)) columnBonus(st, pid, st.col)
    st.col = null
    if (fullCount(st, pid) >= FULL_TO_END && !st.final) { st.final = true; log(st, 'final', pid) }
  }
  if (st.draws > 0) {
    st.draws--
    st.phase = 'place'
    if (draw(st)) return arm(st, ctx, st.secs * 1000)
  }
  endTurn(st, ctx)
}

function endTurn(st, ctx) {
  const pid = st.turn
  st.hand = null; st.fox = null; st.draws = 0
  if (st.map === pid) pay(st, pid, MAP_COIN, 'map')
  log(st, 'turn', pid, { gain: st.gain })
  const next = (st.order.indexOf(pid) + 1) % st.order.length
  // the round that somebody filled four columns in is played to the last seat; an empty bag ends it at once
  if (!st.bag.length || (next === 0 && st.final) || st.order.every((p) => !legal(st, p).length)) return finish(st, ctx)
  if (next === 0) st.round++
  st.turn = st.order[next]
  startTurn(st, ctx)
}

// every coin of the final count, one player
export function tally(st, pid) {
  const all = tilesOf(st, pid)
  const of = (k) => all.filter((x) => x.face === k)
  const rowers = ROWERS[new Set(of('rower').map((x) => x.c)).size]
  const guns = of('firework')
  const carpenter = CARPENTER * of('carpenter').filter((x) => !guns.some((g) => g.c === x.c || g.row === x.row)).length
  const lookout = LOOKOUT * of('lookout').filter((x) => x.i === st.ships[pid][x.c].length - 1).length
  const crane = CRANE * of('crane').length
  let raft = 0
  if (st.board === 'raft') {
    const faces = (c) => st.ships[pid][c].map(face)
    if (full(st, pid, RAFT.same.col) && new Set(faces(RAFT.same.col)).size === 1) raft += RAFT.same.coins
    if (full(st, pid, RAFT.differ.col) && new Set(faces(RAFT.differ.col)).size === faces(RAFT.differ.col).length) raft += RAFT.differ.coins
  }
  const coins = st.coins[pid]
  return { coins, rowers, carpenter, lookout, crane, raft, total: coins + rowers + carpenter + lookout + crane + raft, out: guns.length >= BOMBS }
}

function finish(st, ctx) {
  st.result = Object.fromEntries(st.order.map((p) => [p, tally(st, p)]))
  const alive = st.order.filter((p) => !st.result[p].out)
  const best = Math.max(...alive.map((p) => st.result[p].total))
  const top = alive.filter((p) => st.result[p].total === best)
  st.winner = top.includes(st.map) ? [st.map] : top // a tie goes to the map holder, otherwise it is shared
  st.phase = 'over'; st.hand = null; st.fox = null
  log(st, 'over')
  arm(st, ctx, FINAL_MS)
}

function place(st, pid, c, ctx) {
  if (st.board === 'isle' && c === ISLE.pay.col) pay(st, pid, -ISLE.pay.coins, 'toll')
  const col = st.ships[pid][c]
  col.push({ t: st.hand.t, up: st.hand.up })
  log(st, 'place', pid, { c, face: face(col.at(-1)) })
  st.hand = null
  st.col = c
  arrive(st, pid, c, col.length - 1)
  carryOn(st, ctx)
}
function turnOver(st, pid, c, i, ctx) {
  const tile = st.ships[pid][c][i]
  tile.up = 1 - tile.up
  st.fox = null
  log(st, 'turned', pid, { face: face(tile) })
  arrive(st, pid, c, i)
  carryOn(st, ctx)
}

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over' || !['flip', 'place', 'turn'].includes(msg.a)) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (msg.a === 'turn') {
    if (st.phase !== 'fox') return '现在不能这样做 / not now'
    if (!neighbours(st, pid, st.fox.c, st.fox.i).some((n) => n.c === msg.c && n.i === msg.i)) return '只能翻灵狐旁边的 / only a tile next to the fox'
    turnOver(st, pid, msg.c, msg.i, ctx)
    return null
  }
  if (st.phase !== 'place' || !st.hand) return '现在不能这样做 / not now'
  if (msg.a === 'flip') {
    if (st.hand.flipped) return '每张只能翻一次 / a tile flips only once'
    st.hand.up = 1 - st.hand.up
    st.hand.flipped = true
    log(st, 'flip', pid, { face: face(st.hand) })
    return null
  }
  if (!legal(st, pid).includes(msg.c)) return '这一列放不下 / that column is not open'
  place(st, pid, msg.c, ctx)
  return null
}

// ---- computer player (also moves for anyone whose time runs out) ----
// what a face is worth in a column, counting what it pays now and what it should pay at the end
export function worthAt(st, pid, k, c) {
  const [lo, h] = BOARDS[st.board].cols[c], i = st.ships[pid][c].length, row = lo + i
  const all = tilesOf(st, pid), n = (x) => all.filter((y) => y.face === x).length
  let v = 0
  if (k === 'mapper') v = st.map === pid ? 0.5 : 3 + n('stargazer')
  else if (k === 'stargazer') v = PER_MAPPER * n('mapper') + 0.3
  else if (k === 'cook') v = 1 + all.filter((y) => y.row === row).length
  else if (k === 'fox') v = 1.8
  else if (k === 'crane') v = st.bag.length ? 1.6 : -1
  else if (k === 'firework') v = n('firework') >= BOMBS - 1 ? -60 : n('firework') ? 3 : 5
  else if (k === 'carpenter') v = all.some((y) => y.face === 'firework' && (y.c === c || y.row === row)) ? 0 : 2.4
  else if (k === 'lookout') v = i === h - 1 ? LOOKOUT : 0.8
  else if (k === 'rower') {
    const cols = new Set(all.filter((y) => y.face === 'rower').map((y) => y.c))
    v = cols.has(c) ? 0.2 : ROWERS[cols.size + 1] - ROWERS[cols.size] + 0.5
  }
  // getting a column nearer to full
  v += (i + 1) / h
  if (i + 1 === h) {
    if (st.board === 'cloud') v += c === CLOUD.map ? 4 : CLOUD.coins[c] || 0
    else if (st.board === 'whale') v += (st.claimed[c] === undefined ? WHALE.first : WHALE.later)[c]
    else if (st.board === 'raft') v += c === RAFT.map ? 4 : 0
    else v += c === ISLE.flat.col ? 3 : c === ISLE.perFull.col ? 2 * (fullCount(st, pid) + 1) : c === ISLE.perKind.col ? 3 : 0
  }
  if (st.board === 'isle' && c === ISLE.pay.col) v -= ISLE.pay.coins
  return v
}
const bestColumn = (st, pid, k) => legal(st, pid).map((c) => [c, worthAt(st, pid, k, c)]).sort((a, b) => b[1] - a[1])[0]
// which neighbour the fox should turn: the one that loses least (the back is unknown)
function foxPick(st, pid) {
  const all = tilesOf(st, pid)
  const keep = ({ c, i }) => {
    const x = all.find((y) => y.c === c && y.i === i)
    if (x.face === 'firework') return all.filter((y) => y.face === 'firework').length >= BOMBS ? -50 : 1
    if (x.face === 'crane') return -2
    if (x.face === 'rower') return all.filter((y) => y.face === 'rower' && y.c === c).length > 1 ? 0 : 5
    if (x.face === 'carpenter') return all.some((y) => y.face === 'firework' && (y.c === c || y.row === x.row)) ? -1 : CARPENTER
    if (x.face === 'lookout') return x.i === st.ships[pid][c].length - 1 ? LOOKOUT : -1
    return 0
  }
  return neighbours(st, pid, st.fox.c, st.fox.i).sort((a, b) => keep(a) - keep(b))[0]
}

export function botMove(st, pid) {
  if (st.turn !== pid || st.phase === 'over') return null
  if (st.phase === 'fox') return { a: 'turn', ...foxPick(st, pid) }
  if (!st.hand) return null
  const [c, v] = bestColumn(st, pid, face(st.hand))
  if (!st.hand.flipped) {
    // the back is one of the other eight: flip when what is showing is worse than the average of those
    const others = KEYS.filter((k) => k !== face(st.hand))
    const average = others.reduce((a, k) => a + bestColumn(st, pid, k)[1], 0) / others.length
    if (v < average - 0.3) return { a: 'flip' }
  }
  return { a: 'place', c }
}

// clock ran out, or the host skipped: place what is showing, never flip
function auto(st, ctx) {
  if (st.phase === 'fox') { const p = foxPick(st, st.turn); turnOver(st, st.turn, p.c, p.i, ctx) }
  else if (st.phase === 'place' && st.hand) place(st, st.turn, bestColumn(st, st.turn, face(st.hand))[0], ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

// the back of a tile is nobody's business until it is turned, so only the face showing ever leaves the host
export function pub(st) {
  const over = st.phase === 'over'
  const allOut = over && st.order.every((p) => st.result[p].out)
  return {
    board: st.board, phase: st.phase, order: st.order, turn: st.turn, turnNo: st.turnNo, round: st.round, deadline: st.deadline,
    coins: st.coins, map: st.map, final: st.final, claimed: st.claimed, bag: st.bag.length, events: st.events,
    ships: Object.fromEntries(st.order.map((p) => [p, st.ships[p].map((col) => col.map(face))])),
    hand: st.hand ? { face: face(st.hand), flipped: st.hand.flipped } : null,
    fox: st.fox, winner: over ? st.winner : null, result: st.result,
    ...(allOut ? {} : { scores: Object.fromEntries(st.order.map((p) => [p, over ? (st.result[p].out ? 0 : st.result[p].total) : st.coins[p]])) }),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid && st.phase !== 'over'
  return {
    mine,
    canFlip: mine && st.phase === 'place' && !!st.hand && !st.hand.flipped,
    cols: mine && st.phase === 'place' ? legal(st, pid) : [],
    targets: mine && st.phase === 'fox' ? neighbours(st, pid, st.fox.c, st.fox.i) : [],
  }
}
