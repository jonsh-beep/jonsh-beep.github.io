// 叠房子: everyone stacks their own tower at the same time. Widths are in percent of the screen.
export const defaults = { rounds: 3 }
export const ROUND_MS = 75000, REVEAL_MS = 9000
export const BASE_W = 40, ROOF = 40 // a tower this tall is finished
const PERFECT = 1.6

const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const height = (tw) => tw.floors.length - 1

export function create(ids, { rounds = 3 } = {}, ctx) {
  const st = { rounds, round: 1, order: ids.slice(), scores: Object.fromEntries(ids.map((i) => [i, 0])), seq: 0, events: [] }
  startRound(st, ctx)
  return st
}
function startRound(st, ctx) {
  st.phase = 'play'
  st.towers = Object.fromEntries(st.order.map((p) => [p, { floors: [{ x: (100 - BASE_W) / 2, w: BASE_W }], down: false, streak: 0 }]))
  st.best = null
  arm(st, ctx, ROUND_MS)
}

// where the swinging block is, `ms` after it appeared (a triangle wave that speeds up as the tower grows)
export function swing(ms, w, floor) {
  const span = 100 - w, period = Math.max(1100, 2600 - floor * 55)
  const k = ((ms % period) / period) * 2
  return span * (k < 1 ? k : 2 - k)
}

export function drop(tw, x) {
  const top = tw.floors[tw.floors.length - 1], w = tw.floors.length ? top.w : BASE_W
  let nx = x, nw = w, perfect = false
  if (Math.abs(x - top.x) <= PERFECT) { nx = top.x; perfect = true }
  else {
    const left = Math.max(x, top.x), right = Math.min(x + w, top.x + top.w)
    nx = left; nw = right - left
  }
  if (nw <= 0.5) { tw.down = true; tw.miss = { x, w }; return { down: true } }
  tw.streak = perfect ? tw.streak + 1 : 0
  if (tw.streak >= 3) { const grow = Math.min(3, BASE_W - nw); nx = Math.max(0, nx - grow / 2); nw += grow } // three perfect floors widen the house again
  tw.floors.push({ x: nx, w: nw })
  return { perfect, done: height(tw) >= ROOF }
}

function endRound(st, ctx) {
  const heights = st.order.map((p) => height(st.towers[p]))
  const top = Math.max(...heights)
  st.order.forEach((p) => { st.scores[p] += height(st.towers[p]) + (top > 0 && height(st.towers[p]) === top ? 5 : 0) })
  st.best = top > 0 ? st.order.filter((p) => height(st.towers[p]) === top) : []
  st.phase = 'reveal'
  arm(st, ctx, REVEAL_MS)
}
function next(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, ctx, null); return }
  st.round++; startRound(st, ctx)
}
export function onTimer(st, name, ctx) { if (st.phase === 'play') endRound(st, ctx); else if (st.phase === 'reveal') next(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (st.phase !== 'play' || msg.a !== 'drop' || !st.order.includes(pid)) return null
  const tw = st.towers[pid]
  if (tw.down || height(tw) >= ROOF) return null
  // the phone says which floor it was dropping, so a delayed double tap cannot place two
  if (msg.floor !== undefined && msg.floor !== tw.floors.length) return null
  const w = tw.floors[tw.floors.length - 1].w
  if (typeof msg.x !== 'number' || !Number.isFinite(msg.x)) return 'bad drop'
  const res = drop(tw, Math.max(0, Math.min(100 - w, msg.x)))
  const h = height(tw)
  if (res.down) st.events = [...st.events.slice(-5), { seq: ++st.seq, k: 'down', pid, h }]
  else if (h % 10 === 0) st.events = [...st.events.slice(-5), { seq: ++st.seq, k: 'mile', pid, h }]
  if (st.order.every((p) => st.towers[p].down || height(st.towers[p]) >= ROOF)) endRound(st, ctx)
  return null
}

export function pub(st) {
  return { phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline, towers: st.towers, best: st.best, events: st.events }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { in: true } : null)

export function botMove(st, pid) {
  if (st.phase !== 'play' || !st.order.includes(pid)) return null
  const tw = st.towers[pid]
  if (tw.down || height(tw) >= ROOF || Math.random() < 0.35) return null
  const top = tw.floors[tw.floors.length - 1]
  const off = (Math.random() + Math.random() + Math.random() - 1.5) * 7
  return { a: 'drop', x: top.x + off, floor: tw.floors.length }
}
