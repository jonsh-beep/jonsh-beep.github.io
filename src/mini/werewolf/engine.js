// 狼人杀 (simplified): wolves, seer, guard, villagers. No moderator needed.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const NIGHT_MS = 45000, DAY_MS = 120000, VOTE_MS = 45000, RESULT_MS = 9000
// the night never ends faster than the TV narration, so nobody can tell who is dead / a bot by how fast it ends
export const nightMin = (n) => (n >= 6 ? 31000 : 23000)
export const wolfCount = (n) => (n <= 7 ? 1 : n <= 9 ? 2 : 3)

export function create(ids, _s, ctx) {
  const n = ids.length, order = shuffle(ids)
  const roles = {}
  const wc = wolfCount(n)
  order.forEach((id, i) => { roles[id] = i < wc ? 'wolf' : i === wc ? 'seer' : i === wc + 1 && n >= 6 ? 'guard' : 'villager' })
  const st = { phase: 'night', round: 1, order: ids.slice(), roles, alive: Object.fromEntries(ids.map((i) => [i, true])), wolfVotes: {}, seerPick: null, guardPick: null, lastGuard: null, seerLog: [], deaths: [], eliminated: null, votes: {}, lastVotes: null, winner: null, deadline: null }
  st.nightAt = Date.now()
  arm(st, NIGHT_MS, ctx); return st
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const aliveIds = (st) => st.order.filter((i) => st.alive[i])
const aliveBy = (st, r) => aliveIds(st).filter((i) => st.roles[i] === r)
function winner(st) {
  const w = aliveBy(st, 'wolf').length, g = aliveIds(st).length - w
  return w === 0 ? 'good' : w >= g ? 'wolf' : null
}
function nightDone(st) {
  const wolves = aliveBy(st, 'wolf')
  return wolves.every((w) => st.wolfVotes[w]) && (!aliveBy(st, 'seer').length || st.seerPick) && (!aliveBy(st, 'guard').length || st.guardPick)
}
function endGame(st, w, ctx) { st.phase = 'over'; st.winner = w; arm(st, 0, ctx) }
function resolveNight(st, ctx) {
  const tally = {}
  Object.values(st.wolfVotes).forEach((t) => { tally[t] = (tally[t] || 0) + 1 })
  const max = Math.max(0, ...Object.values(tally)), top = Object.keys(tally).filter((k) => tally[k] === max)
  const target = top.length ? top[Math.floor(Math.random() * top.length)] : null
  const seer = aliveBy(st, 'seer')[0]
  if (seer && st.seerPick) st.seerLog.push({ round: st.round, pid: st.seerPick, wolf: st.roles[st.seerPick] === 'wolf' })
  st.deaths = target && target !== st.guardPick ? [target] : []
  st.deaths.forEach((d) => { st.alive[d] = false })
  st.lastGuard = st.guardPick
  const w = winner(st)
  if (w) return endGame(st, w, ctx)
  st.phase = 'day'; st.votes = {}; arm(st, DAY_MS, ctx)
}
function tally(st, ctx) {
  const count = {}
  Object.values(st.votes).forEach((t) => { if (t !== 'skip') count[t] = (count[t] || 0) + 1 })
  const max = Math.max(0, ...Object.values(count)), top = Object.keys(count).filter((k) => count[k] === max)
  st.lastVotes = { ...st.votes }
  st.eliminated = max > 0 && top.length === 1 ? { pid: top[0], role: st.roles[top[0]] } : null
  if (st.eliminated) st.alive[st.eliminated.pid] = false
  const w = winner(st)
  if (w) return endGame(st, w, ctx)
  st.phase = 'result'; arm(st, RESULT_MS, ctx)
}
function toNight(st, ctx) { st.nightAt = Date.now(); st.round++; st.phase = 'night'; st.wolfVotes = {}; st.seerPick = null; st.guardPick = null; st.deaths = []; st.eliminated = null; arm(st, NIGHT_MS, ctx) }

export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) {
    if (st.phase === 'night') resolveNight(st, ctx); else if (st.phase === 'day') { st.phase = 'vote'; arm(st, VOTE_MS, ctx) } else if (st.phase === 'vote') tally(st, ctx); else if (st.phase === 'result') toNight(st, ctx)
    return null
  }
  if (!st.alive[pid]) return null
  if (m.a === 'night' && st.phase === 'night') {
    const t = m.target
    if (!st.alive[t]) return 'invalid target'
    const r = st.roles[pid]
    if (r === 'wolf') st.wolfVotes[pid] = t
    else if (r === 'seer') { if (t === pid) return 'invalid target'; st.seerPick = t }
    else if (r === 'guard') { if (t === st.lastGuard) return '不能连续两晚守护同一个人 / cannot guard the same player twice in a row'; st.guardPick = t }
    if (nightDone(st)) { const left = st.nightAt + nightMin(st.order.length) - Date.now(); if (left > 300) arm(st, left, ctx); else resolveNight(st, ctx) }
  }
  if (m.a === 'vote' && st.phase === 'vote') {
    if (m.target !== 'skip' && (!st.alive[m.target] || m.target === pid)) return 'invalid vote'
    st.votes[pid] = m.target
    if (aliveIds(st).every((i) => st.votes[i])) tally(st, ctx)
  }
  return null
}
export function onTimer(st, n, ctx) {
  if (st.phase === 'night') resolveNight(st, ctx)
  else if (st.phase === 'day') { st.phase = 'vote'; arm(st, VOTE_MS, ctx) }
  else if (st.phase === 'vote') tally(st, ctx)
  else if (st.phase === 'result') toNight(st, ctx)
}
export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase, round: st.round, order: st.order, alive: st.alive, deadline: st.deadline,
    deaths: st.phase === 'day' || st.phase === 'vote' || over ? st.deaths : [], eliminated: st.eliminated, votedCount: Object.keys(st.votes).length,
    votes: st.phase === 'result' || over ? st.lastVotes : null, winner: st.winner, roles: over ? st.roles : null,
    counts: { wolves: wolfCount(st.order.length), n: st.order.length }, hasGuard: st.order.length >= 6,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const role = st.roles[pid], alive = st.alive[pid]
  const out = { role, alive, lastGuard: role === 'guard' ? st.lastGuard : null }
  if (role === 'wolf') { out.mates = st.order.filter((i) => st.roles[i] === 'wolf'); out.wolfVotes = st.wolfVotes }
  if (role === 'seer') out.seerLog = st.seerLog
  out.acted = role === 'wolf' ? !!st.wolfVotes[pid] : role === 'seer' ? !!st.seerPick : role === 'guard' ? !!st.guardPick : false
  out.vote = st.votes[pid] || null
  return out
}
