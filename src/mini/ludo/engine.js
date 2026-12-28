// 妖灵飞行棋 Spirit Flying Chess for 2-10, everyone for themselves.
// From 5 players the four corners are shared (player 5 has player 1's colour), but every player owns their own planes,
// and planes of two players knock each other even in the same colour. Big tables get fewer planes.
// A token's progress: -1 airfield, 0 take-off spot, 1..50 shared loop, 51..55 own home lane, 56 home.
export const defaults = { takeoff: '56', goal: 2 }
export const GOAL = 56, FLY_FROM = 18, FLY_TO = 30
const T = { roll: 20000, move: 25000, wait: 2000 }
const T_BIG = { roll: 12000, move: 18000, wait: 1500 } // 5 or more
const SEATS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] }
export const MAX_PLAYERS = 10
// At 3, 5 and 6 the four corners fill unevenly, and the seats hunted most won far less often. Those players start with a
// plane already out (tuned by simulation). seat index -> how far that plane has gone (0 = on the take-off spot).
export const HEAD_START = { 3: { 2: 0 }, 5: { 0: 8, 1: 4, 2: 4, 4: 8 }, 6: { 0: 3, 1: 8, 2: 3, 4: 3, 5: 8 } }
export const bigTable = (n) => n > 4
export const planesFor = (n) => (n <= 4 ? 4 : n <= 6 ? 3 : 2)
// planes to bring home: the setting is 2 (short game) or 4 (long game, "all of them")
export function goalFor(n, setting) {
  if (n <= 4) return setting
  return setting === 4 ? planesFor(n) : n <= 6 ? 2 : 1
}
const times = (st) => (bigTable(st.order.length) ? T_BIG : T)

export const loopAt = (color, p) => (13 * color + p) % 52 // loop square under progress p
export const colorAt = (i) => (i + 2) % 4 // whose colour loop square i is
export const takeoffRolls = (rule) => (rule === '6' ? [6] : [5, 6])
const onLoop = (p) => p >= 1 && p <= 50
const ownSquare = (p) => p > 0 && p < 50 && p % 4 === 2
export const homeCount = (st, pid) => st.tokens[pid].filter((p) => p === GOAL).length

// what would happen if pid moved token i with a roll of d (null = not allowed). Changes nothing.
export function plan(st, pid, i, d) {
  const from = st.tokens[pid]?.[i]
  if (from === undefined || from === GOAL) return null
  if (from < 0) return takeoffRolls(st.rules.takeoff).includes(d) ? { from, to: 0, path: [0], knocked: [], takeoff: true, jumped: false, flew: false, bounced: false } : null
  const path = []
  const back = (p) => (p > GOAL ? 2 * GOAL - p : p) // overshooting home bounces back
  for (let k = 1; k <= d; k++) path.push(back(from + k))
  let to = back(from + d), jumped = false, flew = false
  const bounced = from + d > GOAL
  const touched = [to]
  const go = (p) => { to = p; path.push(p); touched.push(p) }
  const fly = () => { flew = true; go(FLY_TO) }
  if (ownSquare(to)) {
    if (to === FLY_FROM) { fly(); jumped = true; go(to + 4) } // fly, then hop once more
    else { jumped = true; go(to + 4); if (to === FLY_FROM) fly() } // hop, and maybe catch the flight line
  }
  const color = st.color[pid], knocked = []
  for (const p of touched.filter(onLoop)) {
    for (const q of st.order) {
      if (q === pid) continue
      st.tokens[q].forEach((at, j) => {
        if (onLoop(at) && loopAt(st.color[q], at) === loopAt(color, p) && !knocked.some((x) => x.pid === q && x.i === j)) knocked.push({ pid: q, i: j, at })
      })
    }
  }
  return { from, to, path, knocked, takeoff: false, jumped, flew, bounced }
}

export const movableFor = (st, pid, d) => (st.tokens[pid] || []).map((_, i) => i).filter((i) => plan(st, pid, i, d))

const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, settings = {}, ctx) {
  const n = ids.length
  if (n < 2 || n > MAX_PLAYERS) return { error: '妖灵飞行棋需要 2-10 人 / Needs 2-10 players' }
  const rules = { takeoff: settings?.takeoff === '6' ? '6' : '56', goal: goalFor(n, settings?.goal === 4 ? 4 : 2), planes: planesFor(n) }
  const seats = SEATS[n] || SEATS[4]
  const st = {
    order: ids.slice(), rules, color: Object.fromEntries(ids.map((p, i) => [p, seats[i % seats.length]])),
    tokens: Object.fromEntries(ids.map((p) => [p, Array(rules.planes).fill(-1)])), turn: ids[Math.floor(Math.random() * ids.length)],
    phase: 'roll', die: null, rollN: 0, streak: 0, sixMoved: [], movable: [], note: null, last: null, winner: null, seq: 0, events: [],
  }
  for (const [seat, at] of Object.entries(HEAD_START[n] || {})) st.tokens[ids[seat]][0] = at
  arm(st, ctx, times(st).roll)
  return st
}

function toRoll(st, ctx) { st.phase = 'roll'; st.movable = []; arm(st, ctx, times(st).roll) }
function passTurn(st, ctx) {
  st.turn = st.order[(st.order.indexOf(st.turn) + 1) % st.order.length]
  st.streak = 0; st.sixMoved = []; st.note = null
  toRoll(st, ctx)
}
function hold(st, note, ctx) { st.note = note; st.phase = 'wait'; st.movable = []; arm(st, ctx, times(st).wait) }

export function applyRoll(st, d, ctx) {
  const pid = st.turn
  st.die = d; st.rollN++; st.note = null
  st.streak = d === 6 ? st.streak + 1 : 0
  log(st, 'roll', pid, { v: d })
  if (st.streak >= 3) { // three sixes: the tokens moved by the first two go back
    const back = [...new Set(st.sixMoved)].filter((i) => st.tokens[pid][i] !== GOAL)
    back.forEach((i) => { st.tokens[pid][i] = -1 })
    st.streak = 0; st.sixMoved = []; st.last = null
    log(st, 'triple', pid)
    return hold(st, 'triple', ctx)
  }
  const movable = movableFor(st, pid, d)
  if (!movable.length) return hold(st, 'none', ctx)
  st.movable = movable
  st.phase = 'move'
  arm(st, ctx, times(st).move)
}
const rollDie = () => 1 + Math.floor(Math.random() * 6)

function move(st, pid, i, ctx) {
  const m = plan(st, pid, i, st.die)
  st.tokens[pid][i] = m.to
  m.knocked.forEach((k) => { st.tokens[k.pid][k.i] = -1 })
  if (st.die === 6) st.sixMoved.push(i)
  st.seq++
  st.last = { seq: st.seq, pid, i, from: m.from, path: m.path, knocked: m.knocked }
  if (m.takeoff) log(st, 'takeoff', pid)
  if (m.flew) log(st, 'fly', pid)
  if (m.knocked.length) log(st, 'knock', pid, { victims: [...new Set(m.knocked.map((k) => k.pid))] })
  if (m.to === GOAL) log(st, 'home', pid, { n: homeCount(st, pid) })
  if (homeCount(st, pid) >= st.rules.goal) {
    st.winner = pid; st.phase = 'over'; st.movable = []; arm(st, ctx, null)
    log(st, 'win', pid)
  } else if (st.die === 6) toRoll(st, ctx) // a six rolls again
  else passTurn(st, ctx)
}

// the computer player's choice among the movable tokens
export function choose(st, pid) {
  const color = st.color[pid]
  // is an opponent 1-6 squares behind this spot?
  const danger = (p) => onLoop(p) && st.order.some((q) => q !== pid && st.tokens[q].some((at) => { if (!onLoop(at)) return false; const gap = (loopAt(color, p) - loopAt(st.color[q], at) + 52) % 52; return gap >= 1 && gap <= 6 }))
  const scored = st.movable.map((i) => {
    const m = plan(st, pid, i, st.die)
    let s = m.to - Math.max(0, m.from) + Math.random()
    if (m.to === GOAL) s += 1000
    s += m.knocked.length * 200
    if (m.takeoff) s += 40
    if (m.to > 50 && m.from <= 50) s += 60
    if (danger(m.from)) s += 25
    if (danger(m.to)) s -= 30
    s += Math.max(0, m.from) * 0.1
    return [i, s]
  })
  return scored.sort((a, b) => b[1] - a[1])[0]?.[0]
}

function auto(st, ctx) {
  if (st.phase === 'roll') applyRoll(st, rollDie(), ctx)
  else if (st.phase === 'move') move(st, st.turn, choose(st, st.turn), ctx)
  else if (st.phase === 'wait') { if (st.note === 'none' && st.die === 6) { st.note = null; toRoll(st, ctx) } else passTurn(st, ctx) }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return 'bad message'
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || (msg.a !== 'roll' && msg.a !== 'move')) return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (msg.a === 'roll') {
    if (st.phase !== 'roll') return '现在不能掷骰子 / cannot roll now'
    applyRoll(st, rollDie(), ctx)
  } else {
    if (st.phase !== 'move') return '先掷骰子 / roll first'
    if (!st.movable.includes(msg.i)) return '这架飞机不能走 / that token cannot move'
    move(st, pid, msg.i, ctx)
  }
  return null
}

// tokens home is the score, so the winner is always strictly ahead
export function pub(st) {
  return {
    phase: st.phase, order: st.order, scores: Object.fromEntries(st.order.map((p) => [p, homeCount(st, p)])), color: st.color, tokens: st.tokens, turn: st.turn,
    die: st.die, rollN: st.rollN, streak: st.streak, movable: st.movable, note: st.note, last: st.last, winner: st.winner, rules: st.rules, deadline: st.deadline, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const mine = st.turn === pid
  const previews = mine && st.phase === 'move' ? st.movable.map((i) => { const m = plan(st, pid, i, st.die); return { i, to: m.to, knock: m.knocked.length, takeoff: m.takeoff, jumped: m.jumped, flew: m.flew, bounced: m.bounced } }) : []
  return { mine, previews }
}

export function botMove(st, pid) {
  if (pid !== st.turn) return null
  if (st.phase === 'roll') return { a: 'roll' }
  if (st.phase === 'move') return { a: 'move', i: choose(st, pid) }
  return null
}
