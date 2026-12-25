import { shuffle } from '../../poker/engine'

// Spirit Mine: hidden-role tunnel digging. All state is plain JSON so the TV can save it.
export const defaults = { rounds: 3, turnSec: 45 }
export const W = 11, H = 7
export const START = { x: 1, y: 3 }
export const GOALS = [{ x: 9, y: 1 }, { x: 9, y: 3 }, { x: 9, y: 5 }]
export const TOOLS = ['pick', 'lamp', 'cart']
const END_MS = 15000

// openings are bits: north 1, east 2, south 4, west 8
export const DIRS = [{ b: 1, o: 4, dx: 0, dy: -1 }, { b: 2, o: 8, dx: 1, dy: 0 }, { b: 4, o: 1, dx: 0, dy: 1 }, { b: 8, o: 2, dx: -1, dy: 0 }]
export const flip180 = (m) => ((m << 2) | (m >> 2)) & 15

// [openings, dead end?, copies] — in a dead-end card the openings do not join each other
export const PATHS = [
  [5, false, 4], [10, false, 4], [15, false, 5], [7, false, 5], [11, false, 5], [3, false, 5], [9, false, 4],
  [1, true, 1], [2, true, 1], [5, true, 1], [10, true, 1], [15, true, 1], [7, true, 1], [11, true, 1], [3, true, 1], [9, true, 1],
]
// [saboteur cards, miner cards] in the role deck; one card stays hidden
const ROLES = { 3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5], 8: [3, 6], 9: [3, 7], 10: [4, 7] }
export const handSize = (n) => (n <= 5 ? 6 : n <= 7 ? 5 : 4)
export const sabRange = (n) => { const [s, m] = ROLES[n] || ROLES[3]; return [Math.max(1, n - m), Math.min(s, n - 1)] }

export function newDeck() {
  const list = []
  for (const [m, dead, c] of PATHS) for (let i = 0; i < c; i++) list.push({ k: 'path', m, dead })
  for (const tool of TOOLS) for (let i = 0; i < 3; i++) list.push({ k: 'break', tool })
  for (const tool of TOOLS) for (let i = 0; i < 2; i++) list.push({ k: 'repair', tools: [tool] })
  list.push({ k: 'repair', tools: ['pick', 'lamp'] }, { k: 'repair', tools: ['pick', 'cart'] }, { k: 'repair', tools: ['lamp', 'cart'] })
  for (let i = 0; i < 3; i++) list.push({ k: 'rock' })
  for (let i = 0; i < 6; i++) list.push({ k: 'map' })
  return list.map((c, id) => ({ id, ...c }))
}

export const key = (x, y) => x + ',' + y
const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < W && y < H
const goalAt = (x, y) => GOALS.findIndex((g) => g.x === x && g.y === y)
// the card lying on a cell: a placed tunnel, or a goal door that has been opened (a crossroads)
export function cellAt(st, x, y) {
  const c = st.board[key(x, y)]
  if (c) return c
  const g = goalAt(x, y)
  return g >= 0 && st.revealed[g] ? { m: 15, dead: false } : null
}

// every cell connected to the start by an unbroken tunnel
export function reach(st) {
  const seen = new Set([key(START.x, START.y)])
  const queue = [[START.x, START.y]]
  while (queue.length) {
    const [x, y] = queue.pop()
    const c = cellAt(st, x, y)
    if (!c || c.dead) continue
    for (const d of DIRS) {
      if (!(c.m & d.b)) continue
      const nx = x + d.dx, ny = y + d.dy, n = cellAt(st, nx, ny), k = key(nx, ny)
      if (n && n.m & d.o && !seen.has(k)) { seen.add(k); queue.push([nx, ny]) }
    }
  }
  return seen
}

export function canPlace(st, m, x, y, r = reach(st)) {
  if (!inside(x, y) || st.board[key(x, y)] || goalAt(x, y) >= 0) return false
  let linked = false
  for (const d of DIRS) {
    const nx = x + d.dx, ny = y + d.dy, c = cellAt(st, nx, ny)
    if (!c) continue
    const mine = !!(m & d.b), theirs = !!(c.m & d.o)
    if (mine !== theirs) return false
    if (mine && !c.dead && r.has(key(nx, ny))) linked = true
  }
  return linked
}

export function spots(st, m, r = reach(st)) {
  const out = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (canPlace(st, m, x, y, r)) out.push([x, y])
  return out
}

const rockable = (st) => Object.keys(st.board).filter((k) => k !== key(START.x, START.y)).map((k) => k.split(',').map(Number))
const isBroken = (st, pid) => TOOLS.some((t) => st.broken[pid][t])

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings = {}, ctx) {
  const rounds = [1, 3, 5].includes(settings.rounds) ? settings.rounds : defaults.rounds
  const turnSec = [30, 45, 75].includes(settings.turnSec) ? settings.turnSec : defaults.turnSec
  const st = {
    order: ids.slice(), rounds, turnSec, round: 1, starter: Math.floor(Math.random() * ids.length), seq: 0, events: [],
    scores: Object.fromEntries(ids.map((p) => [p, 0])),
  }
  deal(st, ctx)
  return st
}

export function deal(st, ctx) {
  const n = st.order.length, [s, m] = ROLES[n] || ROLES[3]
  const roleDeck = [...Array(s).fill('saboteur'), ...Array(m).fill('miner')]
  let roles
  do roles = shuffle(roleDeck).slice(0, n)
  while (!roles.includes('saboteur') || !roles.includes('miner'))
  const deck = shuffle(newDeck()), size = handSize(n)
  st.roles = Object.fromEntries(st.order.map((p, i) => [p, roles[i]]))
  st.hands = Object.fromEntries(st.order.map((p) => [p, deck.splice(0, size)]))
  Object.assign(st, {
    deck, phase: 'play', board: { [key(START.x, START.y)]: { m: 15, dead: false } },
    gold: Math.floor(Math.random() * 3), revealed: [false, false, false],
    broken: Object.fromEntries(st.order.map((p) => [p, { pick: false, lamp: false, cart: false }])),
    seen: Object.fromEntries(st.order.map((p) => [p, {}])), sus: Object.fromEntries(st.order.map((p) => [p, 0])),
    discards: 0, result: null, turn: st.order[(st.starter + st.round - 1) % n],
  })
  log(st, 'deal')
  arm(st, ctx, st.turnSec * 1000)
}

// open every goal door that the tunnel now reaches; returns their indexes
function openGoals(st) {
  const opened = []
  for (let again = true; again;) {
    again = false
    const r = reach(st)
    GOALS.forEach((g, i) => {
      if (st.revealed[i]) return
      const hit = DIRS.some((d) => {
        const x = g.x + d.dx, y = g.y + d.dy, c = cellAt(st, x, y)
        return c && !c.dead && r.has(key(x, y)) && c.m & d.o
      })
      if (hit) { st.revealed[i] = true; opened.push(i); again = true }
    })
  }
  return opened
}

function endRound(st, winner, finisher, ctx) {
  const sabs = st.order.filter((p) => st.roles[p] === 'saboteur')
  const gains = Object.fromEntries(st.order.map((p) => [p, 0]))
  if (winner === 'miners') {
    st.order.forEach((p) => { if (st.roles[p] === 'miner') gains[p] = 3 })
    if (st.roles[finisher] === 'miner') gains[finisher] += 1
  } else sabs.forEach((p) => { gains[p] = sabs.length === 1 ? 4 : sabs.length <= 3 ? 3 : 2 })
  st.order.forEach((p) => { st.scores[p] += gains[p] })
  st.result = { winner, finisher: finisher || null, gains, roles: { ...st.roles } }
  st.phase = st.round >= st.rounds ? 'over' : 'roundend'
  st.turn = null
  log(st, winner, finisher || undefined)
  arm(st, ctx, st.phase === 'over' ? null : END_MS)
}

// the card is used up: draw, and pass the turn to the next player who still holds cards
function endTurn(st, pid, card, ctx) {
  st.hands[pid] = st.hands[pid].filter((c) => c.id !== card.id)
  if (st.deck.length) st.hands[pid].push(st.deck.pop())
  const n = st.order.length, i = st.order.indexOf(pid)
  for (let k = 1; k <= n; k++) {
    const p = st.order[(i + k) % n]
    if (st.hands[p].length) { st.turn = p; arm(st, ctx, st.turnSec * 1000); return }
  }
  endRound(st, 'saboteurs', null, ctx)
}

function discard(st, pid, card, ctx) {
  st.discards++
  log(st, 'discard', pid)
  endTurn(st, pid, card, ctx)
}

// clock ran out (or the host skips): throw away a card / start the next round
function auto(st, ctx) {
  if (st.phase === 'play') {
    const hand = st.hands[st.turn]
    discard(st, st.turn, hand[Math.floor(Math.random() * hand.length)], ctx)
  } else if (st.phase === 'roundend') { st.round++; deal(st, ctx) }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (!['path', 'rock', 'map', 'break', 'repair', 'discard'].includes(a)) return null
  if (st.phase !== 'play') return '本局已结束 / round is over'
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  const card = st.hands[pid].find((c) => c.id === msg.c)
  if (!card) return '没有这张牌 / no such card'
  if (a === 'discard') { discard(st, pid, card, ctx); return null }
  if (card.k !== a) return '这张牌不能这样用 / wrong card'
  if (a === 'path') {
    if (isBroken(st, pid)) return '工具坏了，先修好 / fix your tools first'
    const m = msg.flip ? flip180(card.m) : card.m
    if (!canPlace(st, m, msg.x, msg.y)) return '这里放不下 / cannot place there'
    st.board[key(msg.x, msg.y)] = { m, dead: card.dead }
    if (card.dead) st.sus[pid] += 2
    log(st, 'path', pid, { dead: card.dead })
    const opened = openGoals(st)
    for (const g of opened) if (g !== st.gold) log(st, 'stone', pid, { goal: g })
    if (opened.includes(st.gold)) {
      st.hands[pid] = st.hands[pid].filter((c) => c.id !== card.id)
      log(st, 'gold', pid)
      endRound(st, 'miners', pid, ctx)
      return null
    }
  } else if (a === 'rock') {
    if (!rockable(st).some(([x, y]) => x === msg.x && y === msg.y)) return '这里没有可以炸的通道 / nothing to collapse'
    if (!st.board[key(msg.x, msg.y)].dead) st.sus[pid] += 1
    delete st.board[key(msg.x, msg.y)]
    log(st, 'rock', pid)
  } else if (a === 'map') {
    const g = msg.goal
    if (![0, 1, 2].includes(g) || st.revealed[g]) return '选一扇没打开的石门 / pick a closed door'
    st.seen[pid][g] = g === st.gold
    log(st, 'map', pid, { goal: g })
  } else if (a === 'break') {
    const to = msg.to
    if (!st.order.includes(to) || to === pid) return '选另一位玩家 / pick another player'
    if (st.broken[to][card.tool]) return '已经坏了 / already broken'
    st.broken[to][card.tool] = true
    st.sus[pid] += 1
    log(st, 'break', pid, { to, tool: card.tool })
  } else {
    const to = msg.to
    if (!st.order.includes(to)) return '选一位玩家 / pick a player'
    const tool = card.tools.includes(msg.tool) && st.broken[to][msg.tool] ? msg.tool : msg.tool == null ? card.tools.find((t) => st.broken[to][t]) : null
    if (!tool) return '没有可修的工具 / nothing to repair'
    st.broken[to][tool] = false
    log(st, 'repair', pid, { to, tool })
  }
  endTurn(st, pid, card, ctx)
  return null
}

export function pub(st) {
  const ended = st.phase !== 'play'
  return {
    phase: st.phase, order: st.order, scores: st.scores, round: st.round, rounds: st.rounds, turn: st.turn, deadline: st.deadline,
    cards: Object.entries(st.board).map(([k, c]) => { const [x, y] = k.split(',').map(Number); return { x, y, m: c.m, dead: c.dead } }),
    lit: [...reach(st)],
    goals: GOALS.map((g, i) => ({ ...g, open: st.revealed[i], gold: st.revealed[i] || ended ? i === st.gold : null })),
    broken: st.broken, counts: Object.fromEntries(st.order.map((p) => [p, st.hands[p].length])), deck: st.deck.length, discards: st.discards,
    sabs: sabRange(st.order.length), result: ended ? st.result : null, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.phase === 'play' && st.turn === pid, broken = isBroken(st, pid)
  const legal = {}
  let rocks = []
  if (mine) {
    const r = reach(st)
    for (const c of st.hands[pid]) if (c.k === 'path' && !broken) legal[c.id] = { n: spots(st, c.m, r), f: spots(st, flip180(c.m), r) }
    rocks = rockable(st)
  }
  return { role: st.roles[pid], hand: st.hands[pid], mine, broken: st.broken[pid], legal, rocks, seen: st.seen[pid] }
}

// ---- computer players: they only use what that seat is allowed to know ----
const rand = (a) => a[Math.floor(Math.random() * a.length)]
function targets(st, pid) {
  const known = [0, 1, 2].find((i) => st.seen[pid][i] === true)
  if (known !== undefined && !st.revealed[known]) return [GOALS[known]]
  const open = [0, 1, 2].filter((i) => !st.revealed[i] && st.seen[pid][i] !== false)
  return (open.length ? open : [0, 1, 2]).map((i) => GOALS[i])
}
// how far the live tunnel ends are from the doors we care about (lower = closer), with a small bonus for more open ends
function gap(st, tg) {
  let best = 40, ends = 0
  for (const k of reach(st)) {
    const [x, y] = k.split(',').map(Number), c = cellAt(st, x, y)
    if (!c || c.dead) continue
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy
      if (!(c.m & d.b) || !inside(nx, ny) || cellAt(st, nx, ny)) continue
      ends++
      for (const g of tg) best = Math.min(best, Math.abs(g.x - nx) + Math.abs(g.y - ny))
    }
  }
  return ends ? best * 10 - Math.min(ends, 6) : 1000
}
function tryCell(st, k, card, tg) {
  const old = st.board[k]
  if (card) st.board[k] = card
  else delete st.board[k]
  const revealed = st.revealed.slice()
  openGoals(st)
  const hit = tg.some((g) => st.revealed[GOALS.indexOf(g)] && !revealed[GOALS.indexOf(g)])
  const v = hit ? -100 : gap(st, tg)
  st.revealed = revealed
  if (old) st.board[k] = old
  else delete st.board[k]
  return v
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase !== 'play' || st.turn !== pid) return null
  const hand = st.hands[pid], sab = st.roles[pid] === 'saboteur', tg = targets(st, pid), others = st.order.filter((p) => p !== pid)
  const of = (k) => hand.filter((c) => c.k === k)
  const broken = isBroken(st, pid)
  for (const c of of('repair')) if (c.tools.some((t) => st.broken[pid][t])) return { a: 'repair', c: c.id, to: pid, tool: c.tools.find((t) => st.broken[pid][t]) }
  const now = gap(st, tg)

  if (sab && Math.random() < 0.7) for (const c of of('break')) {
    const list = others.filter((p) => !isBroken(st, p))
    if (list.length) return { a: 'break', c: c.id, to: rand(list) }
  }
  // best placement: miners close the gap, saboteurs widen it
  if (!broken) {
    const r = reach(st)
    let best = null
    for (const c of of('path')) {
      if (sab ? false : c.dead) continue
      for (const flip of [false, true]) {
        const m = flip ? flip180(c.m) : c.m
        for (const [x, y] of spots(st, m, r)) {
          const v = tryCell(st, key(x, y), { m, dead: c.dead }, tg)
          const score = (sab ? -v : v) + Math.random()
          if (!best || score < best.score) best = { score, v, move: { a: 'path', c: c.id, x, y, flip } }
        }
      }
    }
    if (best && (sab ? best.v > now + 1 : best.v <= now + 2)) return best.move
  }
  const rock = of('rock')[0]
  if (rock) {
    let best = null
    for (const [x, y] of rockable(st)) {
      const dead = st.board[key(x, y)].dead
      if (sab ? dead : !dead) continue
      const v = tryCell(st, key(x, y), null, tg)
      if (sab ? v > now && (!best || v > best.v) : true) best = { v, move: { a: 'rock', c: rock.id, x, y } }
    }
    if (best) return best.move
  }
  const map = of('map')[0]
  const closed = [0, 1, 2].filter((i) => !st.revealed[i] && st.seen[pid][i] === undefined)
  if (map && closed.length && !Object.values(st.seen[pid]).includes(true)) return { a: 'map', c: map.id, goal: rand(closed) }
  if (!sab) {
    for (const c of of('repair')) {
      const list = others.filter((p) => st.sus[p] < 2 && c.tools.some((t) => st.broken[p][t]))
      if (list.length) { const to = rand(list); return { a: 'repair', c: c.id, to, tool: c.tools.find((t) => st.broken[to][t]) } }
    }
    for (const c of of('break')) {
      const list = others.filter((p) => st.sus[p] >= 2 && !st.broken[p][c.tool]).sort((a, b) => st.sus[b] - st.sus[a])
      if (list.length) return { a: 'break', c: c.id, to: list[0] }
    }
  }
  const junk = sab ? hand.find((c) => c.k === 'path' && !c.dead) : hand.find((c) => c.k === 'path' && c.dead) || of('break')[0]
  return { a: 'discard', c: (junk || rand(hand)).id }
}
