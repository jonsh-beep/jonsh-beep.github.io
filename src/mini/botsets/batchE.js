// Bots for cashguns, wits, stock, thief. Each returns one message {a:...} or null per tick.
import { STOCKS } from '../stock/index.jsx'
import { adj } from '../thief/index.jsx'

const pick = (a) => a[Math.floor(Math.random() * a.length)]

const cashguns = (st, pid) => {
  if (!st.alive?.includes(pid)) return null
  if (st.phase === 'load' && !st.aims[pid]) {
    const foes = st.alive.filter((p) => p !== pid)
    if (!foes.length) return null
    // aim at the richest foe; load a real bullet sometimes (more often when few rounds remain)
    const rich = [...foes].sort((a, b) => st.cash[b] - st.cash[a])[0]
    const to = Math.random() < 0.6 ? rich : pick(foes)
    const left = st.rounds - st.round
    const real = st.reals[pid] > 0 && Math.random() < (st.reals[pid] >= left ? 0.7 : 0.4)
    return { a: 'aim', to, real }
  }
  if (st.phase === 'decide' && !st.choice[pid]) {
    const threats = st.alive.filter((p) => st.aims[p]?.to === pid).length // public: who aims at me
    const duck = threats >= 2 ? Math.random() < 0.7 : threats === 1 ? Math.random() < 0.25 : Math.random() < 0.05
    return { a: 'choose', c: duck ? 'duck' : 'stand' }
  }
  return null
}

const wits = (st, pid) => {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'guess' && st.guesses[pid] === undefined) {
    const ans = st.q[3], noise = (Math.random() - 0.5) * 2 * 0.45
    let g = ans * (1 + noise)
    g = ans >= 20 ? Math.round(g) : Math.round(g * 100) / 100
    return { a: 'guess', n: g }
  }
  if (st.phase === 'bet' && !st.bets[pid]) {
    const own = st.guesses[pid]
    const slots = st.board.filter((s) => !s.low && s.value <= own)
    // bet on the highest guess not exceeding my own estimate; if none, "all too high"
    const best = slots.length ? slots[slots.length - 1] : st.board[0]
    const s = [best.idx]
    if (Math.random() < 0.5) s.push(best.idx)
    else if (Math.random() < 0.3) s.length = 0
    return { a: 'bet', slots: s }
  }
  return null
}

const stock = (st, pid) => {
  if (st.phase !== 'trade' || !st.order.includes(pid)) return null
  const rec = (st._botE ||= { round: -1, n: {} })
  if (rec.round !== st.round) { rec.round = st.round; rec.n = {} }
  const n = rec.n[pid] || 0, tip = st.tips?.[pid]
  if (n >= 3 || !tip) return null
  rec.n[pid] = n + 1
  const p = tip.pct, s = tip.s
  if (Math.abs(p) < 6) return null // weak tip: hold
  const sign = p > 0 ? 1 : -1, pos = st.hold[pid][s], px = st.prices[s]
  const want = Math.abs(p) >= 20 ? 5 : 1 // scale in; hedge a bit against fake tips
  let d = sign * want
  const ok = (x) => { const np = pos + x; return np <= 30 && np >= -10 && !(x > 0 && px * x > st.cash[pid]) }
  if (!ok(d)) d = sign
  if (!ok(d)) return null
  return { a: 'trade', s, d }
}

const dist = (from) => {
  const D = { [from]: 0 }, q = [from]
  for (let i = 0; i < q.length; i++) for (const o of adj(q[i])) if (D[o.to] === undefined) { D[o.to] = D[q[i]] + 1; q.push(o.to) }
  return D
}

const thief = (st, pid) => {
  if (st.phase === 'thief' && pid === st.thief) {
    const opts = adj(st.thiefAt).filter((o) => st.tickets[o.type] > 0 && !Object.values(st.detAt).includes(o.to))
    if (!opts.length) return null
    const dets = Object.values(st.detAt)
    const score = (o) => { const D = dist(o.to); return Math.min(...dets.map((d) => D[d] ?? 9)) + Math.random() * 1.5 - (o.type === 'subway' ? 0.5 : 0) }
    const best = [...opts].sort((a, b) => score(b) - score(a))[0]
    return { a: 'move', to: best.to, type: best.type }
  }
  if (st.phase === 'hunt' && st.dets.includes(pid) && st.moves[pid] === undefined) {
    const at = st.detAt[pid], nb = adj(at)
    if (!nb.length) return { a: 'stay' }
    const target = st.seen ? st.seen.node : null // only what detectives publicly know
    if (target === null) return Math.random() < 0.2 ? { a: 'stay' } : { a: 'move', to: pick(nb).to }
    const D = dist(target)
    const best = [...nb].sort((a, b) => (D[a.to] ?? 99) - (D[b.to] ?? 99) + (Math.random() - 0.5))[0]
    return (D[best.to] ?? 99) >= (D[at] ?? 99) && Math.random() < 0.3 ? { a: 'stay' } : { a: 'move', to: best.to }
  }
  return null
}

export const BOTS_E = { cashguns, wits, stock, thief }
