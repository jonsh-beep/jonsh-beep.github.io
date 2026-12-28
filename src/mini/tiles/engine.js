// 青瓷花砖 / Porcelain Tiles: drafting tiles from tea trays onto a 5×5 wall. Host-side rules only.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const FLOOR = [-1, -1, -2, -2, -2, -3, -3]
export const BONUS = { row: 2, col: 7, color: 10 }
export const MARK = 'M' // the first-mover seal, which also occupies a floor slot
// 2-4 players is the original game. A bigger table keeps 2n+1 trays, needs a bigger bag to fill them
// (5 tiles of each colour per player) and gets a shorter turn clock.
export function sizes(n) {
  const big = n > 4
  return { trays: 2 * n + 1, bag: big ? 25 * n : 100, draft: big ? 30000 : 45000, score: big ? 20000 : 15000 }
}
const MAX_ROUNDS = 25 // safety net: if nobody ever finishes a row the game still ends

// our own wall layout: every colour appears once in each row and column
export const colorAt = (r, c) => (c + 2 * r) % 5
export const colOf = (r, color) => (((color - 2 * r) % 5) + 5) % 5

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const newBoard = () => ({ score: 0, rows: Array.from({ length: 5 }, () => ({ c: null, n: 0 })), wall: Array.from({ length: 5 }, () => [false, false, false, false, false]), floor: [] })

export function create(ids, settings, ctx) {
  const n = ids.length, start = Math.floor(Math.random() * n), size = sizes(n)
  const st = {
    order: ids.slice(), turn: ids[start], first: null, phase: 'draft', round: 0, bag: shuffle(Array.from({ length: size.bag }, (_, i) => i % 5)), lid: [],
    factories: Array.from({ length: size.trays }, () => []), center: [], marker: true, boards: Object.fromEntries(ids.map((i) => [i, newBoard()])),
    result: null, seq: 0, events: [],
  }
  deal(st, ctx)
  return st
}

function deal(st, ctx) {
  st.round++
  st.factories = st.factories.map(() => {
    const tray = []
    while (tray.length < 4) {
      if (!st.bag.length) { if (!st.lid.length) break; st.bag = shuffle(st.lid); st.lid = [] }
      tray.push(st.bag.pop())
    }
    return tray.sort()
  })
  st.center = []; st.marker = true; st.first = null; st.phase = 'draft'
  log(st, 'round', null, { round: st.round })
  arm(st, ctx, sizes(st.order.length).draft)
}

export const canPlace = (board, row, color) => row === -1 || (!board.wall[row][colOf(row, color)] && board.rows[row].n <= row && (board.rows[row].n === 0 || board.rows[row].c === color))
const sourceOf = (st, from) => (from === -1 ? st.center : st.factories[from])
const isSource = (st, from) => Number.isInteger(from) && from >= -1 && from < st.factories.length

function take(st, pid, from, color, row, ctx) {
  const board = st.boards[pid], src = sourceOf(st, from)
  const n = src.filter((c) => c === color).length
  const rest = src.filter((c) => c !== color)
  const seal = from === -1 && st.marker
  if (from === -1) {
    st.center = rest
    if (st.marker) {
      st.marker = false; st.first = pid
      if (board.floor.length < FLOOR.length) board.floor.push(MARK)
    }
  } else { st.factories[from] = []; st.center = [...st.center, ...rest].sort() }
  let left = n
  if (row >= 0) {
    const line = board.rows[row], put = Math.min(left, row + 1 - line.n)
    line.c = color; line.n += put; left -= put
  }
  for (; left > 0; left--) (board.floor.length < FLOOR.length ? board.floor : st.lid).push(color)
  log(st, 'take', pid, { from, color, n, row, seal })
  if (!st.center.length && st.factories.every((f) => !f.length)) return tiling(st, ctx)
  st.turn = st.order[(st.order.indexOf(pid) + 1) % st.order.length]
  arm(st, ctx, sizes(st.order.length).draft)
}

// points for a tile just set at (r, c): the connected run across plus the run down
export function adjacency(wall, r, c) {
  const run = (dr, dc) => { let k = 0; for (let y = r + dr, x = c + dc; y >= 0 && y < 5 && x >= 0 && x < 5 && wall[y][x]; y += dr, x += dc) k++; return k }
  const h = 1 + run(0, -1) + run(0, 1), v = 1 + run(-1, 0) + run(1, 0)
  return (h > 1 ? h : 0) + (v > 1 ? v : 0) || 1
}
export const fullRows = (wall) => wall.filter((r) => r.every(Boolean)).length
const fullCols = (wall) => [0, 1, 2, 3, 4].filter((c) => wall.every((r) => r[c])).length
const fullColors = (wall) => [0, 1, 2, 3, 4].filter((k) => wall.every((r, y) => r[colOf(y, k)])).length

function tiling(st, ctx) {
  const result = {}
  for (const pid of st.order) {
    const b = st.boards[pid], before = b.score, gains = []
    b.rows.forEach((line, r) => {
      if (line.n !== r + 1) return
      const c = colOf(r, line.c)
      b.wall[r][c] = true
      const pts = adjacency(b.wall, r, c)
      b.score += pts; gains.push({ r, c, pts })
      for (let i = 0; i < r; i++) st.lid.push(line.c)
      b.rows[r] = { c: null, n: 0 }
    })
    const penalty = b.floor.reduce((s, _, i) => s + FLOOR[i], 0)
    b.score = Math.max(0, b.score + penalty)
    for (const t of b.floor) if (t !== MARK) st.lid.push(t)
    b.floor = []
    result[pid] = { before, gains, penalty, after: b.score, bonus: null }
  }
  st.result = { round: st.round, by: result }
  const left = st.bag.length + st.lid.length
  if (st.order.some((p) => fullRows(st.boards[p].wall)) || st.round >= MAX_ROUNDS || !left) return finish(st, ctx)
  st.phase = 'score'; st.turn = null
  log(st, 'score', null)
  arm(st, ctx, sizes(st.order.length).score)
}

function finish(st, ctx) {
  for (const pid of st.order) {
    const b = st.boards[pid], bonus = { rows: fullRows(b.wall), cols: fullCols(b.wall), colors: fullColors(b.wall) }
    bonus.pts = bonus.rows * BONUS.row + bonus.cols * BONUS.col + bonus.colors * BONUS.color
    b.score += bonus.pts
    st.result.by[pid].bonus = bonus
    st.result.by[pid].after = b.score
  }
  st.phase = 'over'; st.turn = null
  arm(st, ctx, null)
  log(st, 'over', ranking(st)[0])
}
// most points; more finished rows breaks ties
export const ranking = (st) => [...st.order].sort((a, b) => st.boards[b].score - st.boards[a].score || fullRows(st.boards[b].wall) - fullRows(st.boards[a].wall))

function nextRound(st, ctx) {
  st.turn = st.first || st.order[0]
  st.result = null
  deal(st, ctx)
  if (st.factories.every((f) => !f.length)) { st.result = { round: st.round, by: Object.fromEntries(st.order.map((p) => [p, { before: st.boards[p].score, gains: [], penalty: 0, after: st.boards[p].score, bonus: null }])) }; finish(st, ctx) }
}

// clock ran out or the host skipped
function auto(st, ctx) {
  if (st.phase === 'score') return nextRound(st, ctx)
  if (st.phase !== 'draft') return
  const m = botMove(st, st.turn)
  take(st, st.turn, m.from, m.color, m.row, ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return '无效操作 / bad move'
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (msg.a !== 'take') return '无效操作 / bad move'
  if (st.phase !== 'draft' || pid !== st.turn) return '还没轮到你 / not your turn'
  const { from, color, row } = msg
  if (!isSource(st, from) || !Number.isInteger(color) || !sourceOf(st, from).includes(color)) return '那里没有这种花砖 / those tiles are gone'
  if (!Number.isInteger(row) || row < -1 || row > 4) return '选一行 / pick a row'
  if (!canPlace(st.boards[pid], row, color)) return '这一行放不下这种颜色 / that row cannot take this colour'
  take(st, pid, from, color, row, ctx)
  return null
}

export function pub(st) {
  return {
    phase: st.phase, winner: st.phase === 'over' ? ranking(st)[0] : null, order: st.phase === 'over' ? ranking(st) : st.order, scores: Object.fromEntries(st.order.map((p) => [p, st.boards[p].score])),
    turn: st.turn, first: st.first, deadline: st.deadline, round: st.round, factories: st.factories, center: st.center, marker: st.marker,
    boards: st.boards, bag: st.bag.length, result: st.result, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { board: st.boards[pid], mine: st.turn === pid }
}

// ---- computer player ----
function value(st, board, from, color, row) {
  const n = sourceOf(st, from).filter((c) => c === color).length
  const marker = from === -1 && st.marker ? 1 : 0
  let put = 0, gain = 0
  if (row >= 0) {
    const line = board.rows[row], cap = row + 1 - line.n
    put = Math.min(n, cap)
    const c = colOf(row, color)
    const wall = board.wall.map((r) => r.slice())
    // assume other full rows above will be tiled first
    board.rows.forEach((l, r) => { if (r < row && l.n === r + 1) wall[r][colOf(r, l.c)] = true })
    wall[row][c] = true
    const worth = adjacency(wall, row, c) + wall[row].filter(Boolean).length * 0.35 + wall.filter((r) => r[c]).length * 0.4
    gain = put === cap ? worth + 1.5 : (worth * (line.n + put)) / (row + 1) * 0.6 - (cap - put) * 0.25
    gain += put * 0.2
  }
  const start = board.floor.length
  let penalty = 0
  for (let i = start; i < Math.min(FLOOR.length, start + marker + n - put); i++) penalty += FLOOR[i]
  return gain + penalty
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase !== 'draft' || st.turn !== pid) return null
  const board = st.boards[pid]
  let best = null, top = -Infinity
  for (let from = -1; from < st.factories.length; from++) {
    for (const color of new Set(sourceOf(st, from))) {
      for (let row = -1; row < 5; row++) {
        if (!canPlace(board, row, color)) continue
        const v = value(st, board, from, color, row) + Math.random() * 0.6
        if (v > top) { top = v; best = { a: 'take', from, color, row } }
      }
    }
  }
  return best
}
