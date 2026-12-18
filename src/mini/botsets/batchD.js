// Computer players for avalon, chaos, liars. (bomb intentionally unsupported: see report / note below.)
// bomb (拆炸弹): the Defuser can only succeed with information on the *experts'* manual pages, which humans
// read aloud. A bot has no way to ask or hear them, so any bot defuser would just fake random cuts.
import { leader, isEvil } from '../avalon/engine'
import { deckFor } from '../liars/index.jsx'

const pick = (a) => (a.length ? a[Math.floor(Math.random() * a.length)] : undefined)
const shuf = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1])

const avalon = (st, pid) => {
  try {
    if (!st.order || !st.order.includes(pid)) return null
    const role = st.roles[pid], evil = isEvil(st, pid)
    if (st.phase === 'team') {
      if (leader(st) !== pid) return null
      const size = st.quests[st.q].size
      let pool = st.order.filter((p) => p !== pid)
      if (role === 'merlin') pool = shuf(pool.filter((p) => !isEvil(st, p))).concat(shuf(pool.filter((p) => isEvil(st, p))))
      else if (evil) { const al = pool.filter((p) => isEvil(st, p)), ot = pool.filter((p) => !isEvil(st, p)); pool = Math.random() < 0.6 ? shuf(al).slice(0, 1).concat(shuf(ot), shuf(al).slice(1)) : shuf(pool) }
      else pool = shuf(pool)
      const team = [pid, ...pool].slice(0, size)
      return { a: 'team', team }
    }
    if (st.phase === 'vote') {
      if (st.votes[pid]) return null
      const hasEvil = st.team.some((p) => isEvil(st, p))
      let yes
      if (st.rejects >= 4) yes = !evil || hasEvil
      else if (evil) yes = hasEvil ? Math.random() < 0.9 : Math.random() < 0.45
      else if (role === 'merlin') yes = hasEvil ? Math.random() < 0.1 : true
      else yes = Math.random() < 0.8
      return { a: 'vote', v: yes ? 'yes' : 'no' }
    }
    if (st.phase === 'quest') {
      if (!st.team.includes(pid) || st.plays[pid]) return null
      const failNow = evil && Math.random() < 0.65
      return { a: 'play', v: failNow ? 'fail' : 'success' }
    }
    if (st.phase === 'snipe') {
      if (role !== 'assassin') return null
      const good = st.order.filter((p) => !isEvil(st, p))
      // Assassin heuristic: Merlin tends to be on successful teams; here just pick randomly among good players.
      return { a: 'snipe', target: pick(good) }
    }
  } catch (e) { /* never throw */ }
  return null
}

// Chaos: a bot "hears" commands read out by others and operates its own panel controls.
const chaos = (st, pid) => {
  try {
    if (st.phase !== 'play' || !st.controls?.[pid]) return null
    const mine = st.controls[pid]
    for (const p of shuf(st.order)) {
      const cmd = st.cmds[p]; if (!cmd) continue
      const c = mine.find((x) => x.id === cmd.ctl); if (!c) continue
      if (Math.random() < 0.12) continue // human-like slowness / missed callout
      if (c.type === 'button') return { a: 'ctl', id: c.id }
      if (c.val === cmd.val) continue
      return { a: 'ctl', id: c.id, v: cmd.val }
    }
  } catch (e) { /* never throw */ }
  return null
}

const liars = (st, pid) => {
  try {
    if (st.phase !== 'play' || st.turn !== pid || !st.alive.includes(pid)) return null
    const hand = st.hands[pid] || []
    if (st.forced || hand.length === 0) return st.last ? { a: 'liar' } : null
    if (st.last && st.last.pid !== pid) {
      const total = deckFor(st.alive.length).filter((c) => c === st.table || c === 'J').length
      const mine = hand.filter((c) => c === st.table || c === 'J').length
      const impossible = st.last.n + mine > total
      const p = impossible ? 0.97 : Math.min(0.75, 0.12 + 0.17 * st.last.n + 0.01 * (st.pile || 0))
      if (Math.random() < p) return { a: 'liar' }
    }
    const good = hand.map((c, i) => [c, i]).filter(([c]) => c === st.table || c === 'J').map(([, i]) => i)
    const bad = hand.map((c, i) => [c, i]).filter(([c]) => !(c === st.table || c === 'J')).map(([, i]) => i)
    let idx
    if (good.length && Math.random() > 0.15) idx = shuf(good).slice(0, 1 + Math.floor(Math.random() * Math.min(3, good.length)))
    else if (bad.length) idx = shuf(bad).slice(0, 1 + (Math.random() < 0.25 && bad.length > 1 ? 1 : 0))
    else idx = [0]
    return { a: 'play', i: idx }
  } catch (e) { /* never throw */ }
  return null
}

export const BOTS_D = { avalon, chaos, liars }
