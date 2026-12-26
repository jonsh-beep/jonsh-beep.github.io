// 画画接龙 (Telephone): write -> draw -> guess -> draw -> guess ...
import { shuffle } from '../../poker/engine'

export const defaults = { steps: 3, mode: 'parallel' } // parallel = everyone at once; serial = one chain at a time, passed player to player
export const TEXT_MS = 60000, DRAW_MS = 90000
export const stepType = (step) => (step % 2 === 1 ? 'text' : 'draw')
const dur = (step) => (stepType(step) === 'draw' ? DRAW_MS : TEXT_MS)

// a long line keeps its whole shape with fewer points, instead of losing its end
const thin = (pts, max) => { const p = (Array.isArray(pts) ? pts : []).filter(Array.isArray); return p.length <= max ? p : Array.from({ length: max }, (_, i) => p[Math.round((i * (p.length - 1)) / (max - 1))]) }

export function create(ids, { steps = 3, mode = 'parallel' } = {}, ctx) {
  const n = ids.length
  const maxS = n % 2 ? n : n - 1 // nobody should get a chain they already touched
  steps = Math.max(3, Math.min(steps, maxS))
  if (steps % 2 === 0) steps--
  const order = shuffle(ids)
  const st = { mode: mode === 'serial' ? 'serial' : 'parallel', c: 0, phase: 'step', step: 1, steps, order, chains: order.map((id) => ({ origin: id, entries: [] })), submitted: {}, pb: null, deadline: null }
  arm(st, ctx)
  return st
}
export const actor = (st) => st.order[(st.c + st.step - 1) % st.order.length]
export const chainFor = (st, pid, step) => { const i = st.order.indexOf(pid); return (((i - (step - 1)) % st.order.length) + st.order.length) % st.order.length }

function arm(st, ctx) {
  st.deadline = Date.now() + dur(st.step)
  ctx?.timer('step', dur(st.step))
}
function fill(st) {
  const who = st.mode === 'serial' ? [actor(st)] : st.order
  who.forEach((pid) => {
    if (st.submitted[pid]) return
    const e = stepType(st.step) === 'draw' ? { by: pid, type: 'draw', strokes: [], auto: true } : { by: pid, type: 'text', text: st.step === 1 ? '（没写）' : '（没猜）', auto: true }
    st.chains[cIdx(st, pid)].entries.push(e)
    st.submitted[pid] = true
  })
}
const cIdx = (st, pid) => (st.mode === 'serial' ? st.c : chainFor(st, pid, st.step))
function advance(st, ctx) {
  if (st.step >= st.steps) {
    if (st.mode === 'serial' && st.c + 1 < st.order.length) { st.c++; st.step = 1; st.submitted = {}; arm(st, ctx); return }
    startPlayback(st, ctx); return
  }
  st.step++; st.submitted = {}
  arm(st, ctx)
}
function entryMs(e) { return e.type === 'draw' ? 3000 + Math.min(7000, e.strokes.length * 450) : 4500 }
function startPlayback(st, ctx) {
  st.phase = 'play'; st.deadline = null
  st.pb = { c: 0, e: 0 }
  ctx?.timer('step', null)
  ctx?.timer('pb', entryMs(st.chains[0].entries[0]))
}
function stepPlayback(st, ctx) {
  const { c, e } = st.pb
  if (e + 1 < st.chains[c].entries.length) st.pb = { c, e: e + 1 }
  else if (e + 1 === st.chains[c].entries.length) { st.pb = { c, e: e + 1 }; ctx?.timer('pb', 5500); return } // linger on the full chain
  else if (c + 1 < st.chains.length) st.pb = { c: c + 1, e: 0 }
  else { st.phase = 'over'; ctx?.timer('pb', null); return }
  const ch = st.chains[st.pb.c]
  ctx?.timer('pb', entryMs(ch.entries[Math.min(st.pb.e, ch.entries.length - 1)]))
}

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) {
    if (st.phase === 'step') { fill(st); advance(st, ctx) } else if (st.phase === 'play') stepPlayback(st, ctx)
    return null
  }
  if (msg.a !== 'submit' || st.phase !== 'step') return null
  if (!st.order.includes(pid) || st.submitted[pid]) return 'already submitted'
  if (st.mode === 'serial' && pid !== actor(st)) return 'not your turn'
  const type = stepType(st.step)
  let entry
  if (type === 'text') {
    const text = String(msg.text || '').trim().slice(0, 40)
    if (!text) return 'write something'
    entry = { by: pid, type, text }
  } else {
    const strokes = (Array.isArray(msg.strokes) ? msg.strokes : []).slice(0, 80).map((k) => ({ c: String(k.c).slice(0, 9), w: Math.min(40, Number(k.w) || 8), p: thin(k.p, 400).map((p) => [Math.round(p[0]), Math.round(p[1])]) })).filter((k) => k.p.length)
    entry = { by: pid, type, strokes }
  }
  st.chains[cIdx(st, pid)].entries.push(entry)
  st.submitted[pid] = true
  if (st.mode === 'serial' || st.order.every((id) => st.submitted[id])) advance(st, ctx)
  return null
}
export function onTimer(st, name, ctx) {
  if (name === 'step' && st.phase === 'step') { fill(st); advance(st, ctx) }
  else if (name === 'pb' && st.phase === 'play') stepPlayback(st, ctx)
}
export function pub(st) {
  return { mode: st.mode, c: st.c, actor: st.phase === 'step' && st.mode === 'serial' ? actor(st) : null, phase: st.phase, step: st.step, steps: st.steps, order: st.order, type: stepType(st.step), done: Object.keys(st.submitted), deadline: st.deadline, pb: st.pb, chains: st.phase === 'play' || st.phase === 'over' ? st.chains : null }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const out = { done: !!st.submitted[pid] || (st.mode === 'serial' && st.phase === 'step' && pid !== actor(st)) }
  if (st.phase === 'step' && st.step > 1 && !out.done) out.from = st.chains[cIdx(st, pid)].entries[st.step - 2] || null
  return out
}
