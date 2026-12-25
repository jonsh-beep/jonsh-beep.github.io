// 海战 Battleship for 2-8: hide your fleet, then take turns shelling anyone else's sea.
export const defaults = { again: true }
const PLACE_MS = 90000, TURN_MS = 30000

const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const sizeFor = (n) => (n <= 3 ? 10 : 8)
export const fleetFor = (n) => (n <= 3 ? [5, 4, 3, 3, 2] : [4, 3, 3, 2])
export const cellsOf = (s, size) => Array.from({ length: s.len }, (_, i) => (s.y + (s.h ? 0 : i)) * size + s.x + (s.h ? i : 0))

export function fits(ship, others, size) {
  if (![ship.x, ship.y].every(Number.isInteger) || ship.x < 0 || ship.y < 0) return false
  if (ship.h ? ship.x + ship.len > size || ship.y >= size : ship.y + ship.len > size || ship.x >= size) return false
  const taken = new Set(others.flatMap((o) => cellsOf(o, size)))
  return cellsOf(ship, size).every((c) => !taken.has(c))
}
export function randomFleet(n) {
  const size = sizeFor(n)
  for (;;) {
    const ships = []
    for (const len of fleetFor(n)) {
      for (let tries = 0; tries < 200; tries++) {
        const s = { len, h: Math.random() < 0.5, x: Math.floor(Math.random() * size), y: Math.floor(Math.random() * size) }
        if (fits(s, ships, size)) { ships.push(s); break }
      }
    }
    if (ships.length === fleetFor(n).length) return ships
  }
}

export function create(ids, { again = true } = {}, ctx) {
  const n = ids.length
  const st = {
    phase: 'place', again: !!again, size: sizeFor(n), order: ids.slice(), scores: Object.fromEntries(ids.map((i) => [i, 0])),
    ships: Object.fromEntries(ids.map((i) => [i, randomFleet(n)])), shots: Object.fromEntries(ids.map((i) => [i, {}])),
    ready: {}, turn: null, winner: null, last: null, seq: 0, deadline: null,
  }
  arm(st, ctx, PLACE_MS)
  return st
}

const sunk = (st, p, s) => cellsOf(s, st.size).every((c) => st.shots[p][c] === 1)
export const shipsLeft = (st, p) => st.ships[p].filter((s) => !sunk(st, p, s)).length
export const alive = (st) => st.order.filter((p) => shipsLeft(st, p) > 0)

function begin(st, ctx) { st.phase = 'play'; st.turn = st.order[Math.floor(Math.random() * st.order.length)]; arm(st, ctx, TURN_MS) }
function passTurn(st, ctx) {
  const n = st.order.length, i = st.order.indexOf(st.turn)
  for (let k = 1; k <= n; k++) { const p = st.order[(i + k) % n]; if (shipsLeft(st, p) > 0) { st.turn = p; break } }
  arm(st, ctx, TURN_MS)
}

function fire(st, pid, target, cell, ctx) {
  const ship = st.ships[target].find((s) => cellsOf(s, st.size).includes(cell))
  st.shots[target][cell] = ship ? 1 : 0
  const down = !!ship && sunk(st, target, ship)
  const out = !!ship && shipsLeft(st, target) === 0
  if (ship) st.scores[pid] += down ? 3 : 1
  st.last = { seq: ++st.seq, by: pid, target, cell, hit: !!ship, sunk: down, out }
  const left = alive(st)
  if (left.length === 1) {
    st.winner = left[0]; st.scores[left[0]] += 20
    st.phase = 'over'; st.turn = null; arm(st, ctx, null)
    return
  }
  if (ship && st.again) arm(st, ctx, TURN_MS)
  else passTurn(st, ctx)
}

const openCells = (st, p) => Array.from({ length: st.size * st.size }, (_, c) => c).filter((c) => st.shots[p][c] === undefined)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

// hunt around unfinished hits, otherwise probe a checkerboard
export function aim(st, pid) {
  const targets = alive(st).filter((p) => p !== pid), size = st.size
  for (const p of targets) {
    const done = new Set(st.ships[p].filter((s) => sunk(st, p, s)).flatMap((s) => cellsOf(s, size)))
    const hits = Object.keys(st.shots[p]).map(Number).filter((c) => st.shots[p][c] === 1 && !done.has(c))
    const open = (x, y) => x >= 0 && y >= 0 && x < size && y < size && st.shots[p][y * size + x] === undefined
    const near = [], line = []
    for (const c of hits) {
      const x = c % size, y = Math.floor(c / size)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!open(x + dx, y + dy)) continue
        const cell = (y + dy) * size + x + dx
        near.push(cell)
        const bx = x - dx, by = y - dy
        if (bx >= 0 && by >= 0 && bx < size && by < size && hits.includes(by * size + bx)) line.push(cell)
      }
    }
    if (near.length) return { target: p, cell: pick(line.length ? line : near) }
  }
  const p = pick(targets), free = openCells(st, p), checker = free.filter((c) => (c % size + Math.floor(c / size)) % 2 === 0)
  return { target: p, cell: pick(checker.length ? checker : free) }
}

function auto(st, ctx) {
  if (st.phase === 'place') begin(st, ctx)
  else if (st.phase === 'play') { const a = aim(st, st.turn); fire(st, st.turn, a.target, a.cell, ctx) }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (st.phase === 'place') {
    if (msg.a === 'random' && !st.ready[pid]) st.ships[pid] = randomFleet(st.order.length)
    else if (msg.a === 'layout' && !st.ready[pid]) {
      const list = Array.isArray(msg.ships) ? msg.ships : []
      const want = fleetFor(st.order.length)
      const ships = []
      for (let i = 0; i < want.length; i++) {
        const s = list[i] && { x: list[i].x, y: list[i].y, h: !!list[i].h, len: want[i] }
        if (!s || !fits(s, ships, st.size)) return 'ships overlap or leave the sea'
        ships.push(s)
      }
      st.ships[pid] = ships
    } else if (msg.a === 'ready') {
      st.ready[pid] = true
      if (st.order.every((p) => st.ready[p])) begin(st, ctx)
    }
  } else if (st.phase === 'play' && msg.a === 'fire') {
    if (pid !== st.turn) return 'not your turn'
    const { target, cell } = msg
    if (target === pid || !st.order.includes(target) || shipsLeft(st, target) === 0) return 'pick another fleet'
    if (!Number.isInteger(cell) || cell < 0 || cell >= st.size * st.size || st.shots[target][cell] !== undefined) return 'already shot there'
    fire(st, pid, target, cell, ctx)
  }
  return null
}

export function pub(st) {
  const boards = Object.fromEntries(st.order.map((p) => [p, {
    shots: st.shots[p], left: shipsLeft(st, p), sunk: st.ships[p].filter((s) => sunk(st, p, s)),
    ships: st.phase === 'over' ? st.ships[p] : null, ready: !!st.ready[p],
  }]))
  return { phase: st.phase, size: st.size, again: st.again, order: st.order, scores: st.scores, turn: st.turn, winner: st.winner, last: st.last, deadline: st.deadline, boards }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { ships: st.ships[pid], ready: !!st.ready[pid], mine: st.phase === 'play' && st.turn === pid } : null)

export function botMove(st, pid) {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'place') return st.ready[pid] ? null : { a: 'ready' }
  if (st.phase !== 'play' || st.turn !== pid) return null
  return { a: 'fire', ...aim(st, pid) }
}
