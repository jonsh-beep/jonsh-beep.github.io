// 抓鸭子: ducks paddle round a pond on the TV; each phone steers a net. Positions are 0..1.
export const defaults = { seconds: 60, rounds: 2 }
// the swimming zone inside the painted water of duck-pond.jpg, in TV stage pixels
export const POND = { x: 128, y: 101, w: 998, h: 518 }
export const ASPECT = POND.w / POND.h
export const REACH = 0.075, COOLDOWN = 700
export const POINTS = { duck: 10, duckling: 15, gold: 30, croc: -20 }
const SPEED = { duck: 0.1, duckling: 0.2, gold: 0.17, croc: 0.07 }
const REVEAL_MS = 7000

const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const wave = (p) => { const m = ((p % 2) + 2) % 2; return m < 1 ? m : 2 - m } // bounce off the banks
export const at = (d, now) => { const s = (now - d.born) / 1000; return { x: wave(d.x + d.vx * s), y: wave(d.y + d.vy * s), face: wave(d.x + d.vx * (s + 0.05)) >= wave(d.x + d.vx * s) ? 1 : -1 } }

function spawn(st, kind) {
  const roll = Math.random()
  kind = kind || (roll < 0.08 ? 'gold' : roll < 0.2 ? 'croc' : roll < 0.38 ? 'duckling' : 'duck')
  const speed = SPEED[kind]
  const a = Math.random() * Math.PI * 2
  return { id: ++st.nextId, kind, x: Math.random(), y: Math.random(), vx: Math.cos(a) * speed * (0.7 + Math.random() * 0.6), vy: Math.sin(a) * speed * (0.7 + Math.random() * 0.6), born: Date.now() }
}

export function create(ids, { seconds = 60, rounds = 2 } = {}, ctx) {
  const st = { seconds, rounds, round: 1, order: ids.slice(), scores: Object.fromEntries(ids.map((i) => [i, 0])), nets: {}, nextId: 0, seq: 0, events: [] }
  startRound(st, ctx)
  return st
}
function startRound(st, ctx) {
  st.phase = 'play'; st.cool = {}; st.streak = {}; st.caught = Object.fromEntries(st.order.map((p) => [p, 0]))
  const n = 6 + Math.min(8, st.order.length)
  st.ducks = Array.from({ length: n }, (_, i) => spawn(st, ['gold', 'croc', 'duckling'][i] || 'duck'))
  arm(st, ctx, st.seconds * 1000)
}
function next(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, ctx, null); return }
  st.round++; startRound(st, ctx)
}
export function onTimer(st, name, ctx) { if (st.phase === 'play') { st.phase = 'reveal'; arm(st, ctx, REVEAL_MS) } else if (st.phase === 'reveal') next(st, ctx) }

const clamp = (v) => Math.max(0, Math.min(1, Number(v) || 0))
// realtime net movement: updated in place, never re-broadcast
export function rt(st, pid, msg) { if (st.order.includes(pid)) st.nets[pid] = { x: clamp(msg.x), y: clamp(msg.y) } }

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (st.phase !== 'play' || msg.a !== 'catch' || !st.order.includes(pid)) return null
  const now = Date.now()
  if (now - (st.cool[pid] || 0) < COOLDOWN) return null
  st.cool[pid] = now
  const x = clamp(msg.x), y = clamp(msg.y)
  st.nets[pid] = { x, y }
  let best = -1, bd = REACH
  st.ducks.forEach((d, i) => { const p = at(d, now); const dist = Math.hypot(p.x - x, (p.y - y) / ASPECT); if (dist <= bd) { bd = dist; best = i } })
  const kind = best >= 0 ? st.ducks[best].kind : null
  if (best >= 0) {
    st.scores[pid] = Math.max(0, st.scores[pid] + POINTS[kind])
    if (kind !== 'croc') st.caught[pid]++
    st.ducks = st.ducks.map((d, i) => (i === best ? spawn(st) : d))
  }
  st.streak[pid] = kind && kind !== 'croc' ? (st.streak[pid] || 0) + 1 : 0 // ducks in a row
  st.events = [...st.events.slice(-9), { seq: ++st.seq, pid, x, y, kind }]
  return null
}

export function pub(st) {
  return { phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, caught: st.caught, streak: st.streak, deadline: st.deadline, ducks: st.ducks, nets: st.nets, events: st.events }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { in: true } : null)

export function botMove(st, pid) {
  if (st.phase !== 'play' || !st.order.includes(pid)) return null
  if (Date.now() - (st.cool[pid] || 0) < COOLDOWN || Math.random() < 0.4) return null
  const targets = st.ducks.filter((d) => d.kind !== 'croc')
  const d = targets[Math.floor(Math.random() * targets.length)]
  if (!d) return null
  const p = at(d, Date.now())
  return { a: 'catch', x: p.x + (Math.random() - 0.5) * 0.16, y: p.y + (Math.random() - 0.5) * 0.22 }
}
