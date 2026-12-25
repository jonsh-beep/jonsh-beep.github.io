// 灵石拉密 Gem Rummy: 106 tiles (1–13 in four colours, twice, plus two jokers). Empty your rack first.
import { shuffle } from '../../poker/engine'

export const defaults = { time: 90 }
export const OPENING = 30
export const JOKER_PENALTY = 30
export const CAP = 400 // turns, so no game runs forever
export const TILES = 106
export const isJoker = (t) => t >= 104
export const colorOf = (t) => Math.floor((t % 52) / 13)
export const numOf = (t) => (t % 13) + 1
export const tileId = (color, num, copy = 0) => copy * 52 + color * 13 + num - 1

// reads a set of tiles: null if it is not a legal run or same-number group, else its type, value and display order
export function analyze(set) {
  const len = set.length
  if (len < 3 || len > 13) return null
  const real = set.filter((t) => !isJoker(t)).sort((a, b) => numOf(a) - numOf(b) || colorOf(a) - colorOf(b))
  const jokers = set.filter(isJoker)
  if (!real.length) return null
  let best = null
  if (len <= 4 && real.every((t) => numOf(t) === numOf(real[0])) && new Set(real.map(colorOf)).size === real.length) {
    best = { type: 'group', value: numOf(real[0]) * len, tiles: [...real, ...jokers] }
  }
  const nums = real.map(numOf)
  if (real.every((t) => colorOf(t) === colorOf(real[0])) && new Set(nums).size === nums.length && nums.at(-1) - nums[0] < len) {
    const start = Math.min(nums[0], 14 - len) // spare jokers extend upwards first
    const value = (len * (2 * start + len - 1)) / 2
    if (!best || value > best.value) {
      let j = 0
      best = { type: 'run', value, tiles: Array.from({ length: len }, (_, i) => real.find((t) => numOf(t) === start + i) ?? jokers[j++]) }
    }
  }
  return best
}

const keyOf = (set) => set.slice().sort((a, b) => a - b).join()

// is `next` a legal table to leave behind? returns an error string or null
export function judge(next, table, rack, melded) {
  if (!Array.isArray(next) || next.length > TILES) return '桌面数据不对 / bad table'
  if (!next.every((s) => Array.isArray(s) && s.length >= 1 && s.length <= 13)) return '桌面数据不对 / bad table'
  const all = next.flat()
  if (!all.every((t) => Number.isInteger(t) && t >= 0 && t < TILES)) return '桌面数据不对 / bad tiles'
  const set = new Set(all)
  if (set.size !== all.length) return '有重复的牌 / duplicate tiles'
  const old = new Set(table.flat())
  if (![...old].every((t) => set.has(t))) return '桌上的牌不能拿回手里 / table tiles must stay on the table'
  const mine = new Set(rack)
  const added = all.filter((t) => !old.has(t))
  if (!added.every((t) => mine.has(t))) return '这不是你的牌 / not your tiles'
  if (!added.length) return '至少打出一张牌 / play at least one tile'
  if (!next.every(analyze)) return '有不成立的组合 / some sets are not valid'
  if (!melded) {
    const keys = new Set(next.map(keyOf))
    if (!table.every((s) => keys.has(keyOf(s)))) return `首次出牌不能动桌上的组合 / opening cannot touch the table`
    const before = new Set(table.map(keyOf))
    const value = next.filter((s) => !before.has(keyOf(s))).reduce((a, s) => a + analyze(s).value, 0)
    if (value < OPENING) return `首次出牌要满 ${OPENING} 点（现在 ${value}） / opening needs ${OPENING} (you have ${value})`
  }
  return null
}

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings = {}, ctx) {
  const pool = shuffle(Array.from({ length: TILES }, (_, i) => i))
  const time = [60, 90, 150].includes(settings.time) ? settings.time : defaults.time
  const st = {
    order: ids.slice(), phase: 'play', turnMs: time * 1000, turnNo: 1, turn: ids[Math.floor(Math.random() * ids.length)], table: [], last: [], passes: 0,
    racks: Object.fromEntries(ids.map((p) => [p, pool.splice(0, 14)])), melded: Object.fromEntries(ids.map((p) => [p, false])),
    scores: Object.fromEntries(ids.map((p) => [p, 0])), pool, seq: 0, events: [], result: null, deadline: null,
  }
  log(st, 'deal')
  arm(st, ctx, st.turnMs)
  return st
}

export const rackValue = (rack) => rack.reduce((a, t) => a + (isJoker(t) ? JOKER_PENALTY : numOf(t)), 0)

function finish(st, out, ctx) {
  const totals = Object.fromEntries(st.order.map((p) => [p, rackValue(st.racks[p])]))
  // blocked: the lightest rack wins
  const winner = out || st.order.slice().sort((a, b) => totals[a] - totals[b] || st.racks[a].length - st.racks[b].length)[0]
  let sum = 0
  for (const p of st.order) if (p !== winner) { const d = totals[p] - totals[winner]; st.scores[p] = d ? -d : 0; sum += d }
  st.scores[winner] = sum || 1 // an all-square table still needs one winner on top
  st.result = { winner, blocked: !out, totals }
  st.phase = 'over'; st.turn = null
  log(st, 'win', winner, { blocked: !out })
  arm(st, ctx, null)
}

function nextTurn(st, ctx) {
  if (st.turnNo >= CAP) return finish(st, null, ctx)
  st.turnNo++
  st.turn = st.order[(st.order.indexOf(st.turn) + 1) % st.order.length]
  arm(st, ctx, st.turnMs)
}

function draw(st, ctx) {
  const pid = st.turn
  st.last = []
  if (st.pool.length) {
    st.racks[pid] = [...st.racks[pid], st.pool.pop()]
    st.passes = 0
    log(st, 'draw', pid)
  } else {
    st.passes++
    log(st, 'pass', pid)
    if (st.passes >= st.order.length) return finish(st, null, ctx)
  }
  nextTurn(st, ctx)
}

function play(st, table, ctx) {
  const pid = st.turn, old = new Set(st.table.flat())
  const added = table.flat().filter((t) => !old.has(t))
  const first = !st.melded[pid]
  st.table = table.map((s) => analyze(s).tiles)
  st.racks[pid] = st.racks[pid].filter((t) => !added.includes(t))
  st.melded[pid] = true
  st.last = added
  st.passes = 0
  log(st, first ? 'open' : 'play', pid, { n: added.length, left: st.racks[pid].length })
  if (!st.racks[pid].length) return finish(st, pid, ctx)
  nextTurn(st, ctx)
}

export function onTimer(st, name, ctx) { if (st.phase === 'play') draw(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { if (st.phase === 'play') draw(st, ctx); return null }
  if (!st.order.includes(pid) || st.phase !== 'play' || (msg.a !== 'play' && msg.a !== 'draw')) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (msg.a === 'draw') { draw(st, ctx); return null }
  const err = judge(msg.table, st.table, st.racks[pid], st.melded[pid])
  if (err) return err
  play(st, msg.table, ctx)
  return null
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, scores: st.scores, turn: st.turn, turnNo: st.turnNo, deadline: st.deadline, table: st.table, last: st.last,
    counts: Object.fromEntries(st.order.map((p) => [p, st.racks[p].length])), pool: st.pool.length, melded: st.melded, events: st.events,
    result: st.result, racks: st.phase === 'over' ? st.racks : null,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { rack: st.racks[pid], mine: st.turn === pid, melded: st.melded[pid] }
}

// ---- computer player ----
// every run and group that can be laid down from these tiles
function candidates(tiles) {
  const jokers = tiles.filter(isJoker), out = []
  const grid = Array.from({ length: 4 }, () => ({}))
  for (const t of tiles) if (!isJoker(t)) grid[colorOf(t)][numOf(t)] = t
  for (let n = 1; n <= 13; n++) {
    const have = grid.map((g) => g[n]).filter((t) => t !== undefined)
    for (let mask = 1; mask < 1 << have.length; mask++) {
      const part = have.filter((_, i) => mask & (1 << i))
      for (const size of [3, 4]) if (part.length >= 2 && part.length <= size && size - part.length <= jokers.length) out.push([...part, ...jokers.slice(0, size - part.length)])
    }
  }
  for (const g of grid) for (let s = 1; s <= 11; s++) {
    const part = []
    let used = 0
    for (let n = s; n <= 13; n++) {
      if (g[n] !== undefined) part.push(g[n])
      else if (used < jokers.length) part.push(jokers[used++])
      else break
      if (part.length >= 3 && part.length - used >= 2) out.push(part.slice())
    }
  }
  return out
}
const jokerCount = (s) => s.filter(isJoker).length
export function findMelds(rack) {
  const orders = [
    (a, b) => b.set.length - a.set.length || b.value - a.value,
    (a, b) => (b.type === 'run') - (a.type === 'run') || b.set.length - a.set.length || b.value - a.value,
    (a, b) => (b.type === 'group') - (a.type === 'group') || b.value - a.value,
    (a, b) => b.value - a.value,
  ]
  let best = { sets: [], used: 0, value: 0 }
  for (const order of orders) {
    let left = rack.slice()
    const res = { sets: [], used: 0, value: 0 }
    for (;;) {
      const list = candidates(left).map((set) => ({ set, ...analyze(set) })).filter((c) => c.value)
      if (!list.length) break
      list.sort((a, b) => jokerCount(a.set) - jokerCount(b.set) || order(a, b))
      const c = list[0]
      res.sets.push(c.set); res.used += c.set.length; res.value += c.value
      left = left.filter((t) => !c.set.includes(t))
    }
    // prefer anything that reaches the opening score, then the most tiles
    const score = (r) => (r.value >= OPENING ? 1e6 : 0) + r.used * 1000 + r.value
    if (score(res) > score(best)) best = res
  }
  return best
}

// a table set with tile x taken out: what is left (one or two sets), or null if it would break
function without(set, x) {
  const rest = set.filter((t) => t !== x)
  if (analyze(rest)) return [rest]
  const a = analyze(set)
  if (a?.type !== 'run') return null
  const i = a.tiles.indexOf(x), parts = [a.tiles.slice(0, i), a.tiles.slice(i + 1)]
  return parts.every(analyze) ? parts : null
}

// make room for one tile: add it to a set, or cut a run in two around it
function slotIn(table, t) {
  const set = table.find((s) => analyze([...s, t]))
  if (set) { set.push(t); return true }
  for (let i = 0; i < table.length; i++) {
    const a = analyze(table[i])
    if (a?.type !== 'run') continue
    for (let k = 1; k < a.tiles.length; k++) {
      const head = a.tiles.slice(0, k), tail = a.tiles.slice(k)
      const cut = [[[...head, t], tail], [head, [t, ...tail]]].find((two) => two.every(analyze))
      if (cut) { table.splice(i, 1, ...cut); return true }
    }
  }
  return false
}

// build a new set from hand tiles plus tiles the table can spare. Returns the hand tiles it used.
function borrow(table, left) {
  const spares = table.flatMap((s) => s.filter((x) => without(s, x)))
  const hand = new Set(left)
  const uses = (c) => c.filter((t) => hand.has(t))
  const options = candidates([...spares, ...left]).filter((c) => uses(c).length && analyze(c)) // hand copies last so they win a tie
  options.sort((a, b) => uses(b).length - uses(a).length || jokerCount(a) - jokerCount(b))
  for (const c of options) {
    const next = table.slice()
    const ok = c.filter((t) => !hand.has(t)).every((x) => {
      const i = next.findIndex((s) => s.includes(x)), parts = i >= 0 && without(next[i], x)
      if (parts) next.splice(i, 1, ...parts)
      return !!parts
    })
    if (ok) { table.splice(0, table.length, ...next, c); return uses(c) }
  }
  return null
}

export function botMove(st, pid) {
  if (st.phase !== 'play' || st.turn !== pid || !st.order.includes(pid)) return null
  const rack = st.racks[pid]
  const found = findMelds(rack)
  if (!st.melded[pid]) return found.value >= OPENING ? { a: 'play', table: [...st.table, ...found.sets] } : { a: 'draw' }
  const table = [...st.table, ...found.sets].map((s) => s.slice())
  let left = rack.filter((t) => !found.sets.some((s) => s.includes(t)))
  for (let moved = true; moved && left.length;) {
    moved = false
    for (const t of left.slice().sort((a, b) => isJoker(a) - isJoker(b))) {
      if (slotIn(table, t)) { left = left.filter((x) => x !== t); moved = true }
    }
    const used = left.length && borrow(table, left)
    if (used) { left = left.filter((x) => !used.includes(x)); moved = true }
  }
  // never offer a table the rules would refuse
  return left.length < rack.length && !judge(table, st.table, rack, true) ? { a: 'play', table } : { a: 'draw' }
}
