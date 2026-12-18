// 阿瓦隆 (Avalon): no eliminations; Merlin sees evil, Percival sees wizards, Assassin snipes Merlin.
import { shuffle } from '../../poker/engine'

export const defaults = {}
const SIZES = { 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] }
const EVIL = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 }
export const TEAM_MS = 90000, VOTE_MS = 45000, QUEST_MS = 45000, RESULT_MS = 8000, SNIPE_MS = 90000

export function create(ids, _s, ctx) {
  const n = ids.length, order = shuffle(ids), ne = EVIL[n]
  const evilRoles = ['assassin', 'morgana', ...Array(Math.max(0, ne - 2)).fill('minion')]
  const goodRoles = ['merlin', 'percival', ...Array(n - ne - 2).fill('servant')]
  const pool = shuffle([...evilRoles, ...goodRoles])
  const roles = Object.fromEntries(order.map((p, i) => [p, pool[i]]))
  const st = { phase: 'team', order, roles, quests: SIZES[n].map((size, i) => ({ size, needFails: n >= 7 && i === 3 ? 2 : 1, result: null, fails: 0 })), q: 0, leader: 0, rejects: 0, team: [], votes: {}, lastVotes: null, plays: {}, winner: null, why: null, deadline: null }
  arm(st, TEAM_MS, ctx); return st
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
export const leader = (st) => st.order[st.leader % st.order.length]
export const isEvil = (st, p) => ['assassin', 'morgana', 'minion'].includes(st.roles[p])
const wins = (st) => ({ good: st.quests.filter((q) => q.result === 'success').length, evil: st.quests.filter((q) => q.result === 'fail').length })

function startTeam(st, ctx) { st.phase = 'team'; st.team = []; st.votes = {}; st.plays = {}; arm(st, TEAM_MS, ctx) }
function finish(st, w, why, ctx) { st.phase = 'over'; st.winner = w; st.why = why; arm(st, 0, ctx) }
function tallyVote(st, ctx) {
  const yes = Object.values(st.votes).filter((v) => v === 'yes').length, ok = yes > st.order.length / 2
  st.lastVotes = { ...st.votes, ok }
  if (ok) { st.rejects = 0; st.phase = 'quest'; st.plays = {}; arm(st, QUEST_MS, ctx); st.showVotes = true }
  else { st.rejects++; if (st.rejects >= 5) return finish(st, 'evil', 'rejects', ctx); st.leader++; st.phase = 'votereveal'; arm(st, RESULT_MS, ctx) }
}
function resolveQuest(st, ctx) {
  st.team.forEach((p) => { if (!st.plays[p]) st.plays[p] = 'success' })
  const fails = Object.values(st.plays).filter((v) => v === 'fail').length, q = st.quests[st.q]
  q.fails = fails; q.result = fails >= q.needFails ? 'fail' : 'success'
  st.leader++; st.phase = 'questresult'; arm(st, RESULT_MS, ctx)
}
function afterResult(st, ctx) {
  const w = wins(st)
  if (w.evil >= 3) return finish(st, 'evil', 'quests', ctx)
  if (w.good >= 3) { st.phase = 'snipe'; arm(st, SNIPE_MS, ctx); return }
  st.q++; startTeam(st, ctx)
}
export function handle(st, pid, m, ctx) {
  if (m.a === 'next' && ctx.isHost) { onTimer(st, 't', ctx); return null }
  if (!st.order.includes(pid)) return null
  if (m.a === 'team' && st.phase === 'team') {
    if (pid !== leader(st)) return 'not the leader'
    const size = st.quests[st.q].size, team = [...new Set(m.team || [])].filter((p) => st.order.includes(p))
    if (team.length !== size) return `选 ${size} 人 / pick ${size}`
    st.team = team; st.phase = 'vote'; st.votes = {}; arm(st, VOTE_MS, ctx)
  } else if (m.a === 'vote' && st.phase === 'vote') {
    if (m.v !== 'yes' && m.v !== 'no') return null
    st.votes[pid] = m.v
    if (st.order.every((p) => st.votes[p])) tallyVote(st, ctx)
  } else if (m.a === 'play' && st.phase === 'quest') {
    if (!st.team.includes(pid)) return null
    st.plays[pid] = m.v === 'fail' && isEvil(st, pid) ? 'fail' : 'success'
    if (st.team.every((p) => st.plays[p])) resolveQuest(st, ctx)
  } else if (m.a === 'snipe' && st.phase === 'snipe') {
    if (st.roles[pid] !== 'assassin' || !st.order.includes(m.target)) return 'not allowed'
    const hit = st.roles[m.target] === 'merlin'
    st.sniped = m.target; finish(st, hit ? 'evil' : 'good', hit ? 'merlin' : 'good', ctx)
  }
  return null
}
export function onTimer(st, n, ctx) {
  if (st.phase === 'team') { st.team = shuffle(st.order).slice(0, st.quests[st.q].size); st.phase = 'vote'; st.votes = {}; arm(st, VOTE_MS, ctx) }
  else if (st.phase === 'vote') { st.order.forEach((p) => { if (!st.votes[p]) st.votes[p] = 'yes' }); tallyVote(st, ctx) }
  else if (st.phase === 'votereveal') startTeam(st, ctx)
  else if (st.phase === 'quest') resolveQuest(st, ctx)
  else if (st.phase === 'questresult') afterResult(st, ctx)
  else if (st.phase === 'snipe') { const g = st.order.filter((p) => !isEvil(st, p)); st.sniped = g[Math.floor(Math.random() * g.length)]; const hit = st.roles[st.sniped] === 'merlin'; finish(st, hit ? 'evil' : 'good', hit ? 'merlin' : 'good', ctx) }
}
export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase === 'votereveal' ? 'votereveal' : st.phase, order: st.order, quests: st.quests, q: st.q, leader: st.phase === 'over' ? null : leader(st), team: st.team, size: st.quests[Math.min(st.q, 4)].size,
    rejects: st.rejects, voted: Object.keys(st.votes), votes: st.phase === 'votereveal' || st.phase === 'quest' || st.phase === 'questresult' ? st.lastVotes : null,
    played: Object.keys(st.plays).length, deadline: st.deadline, winner: st.winner, why: st.why, roles: over ? st.roles : null, sniped: over ? st.sniped : null,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const r = st.roles[pid], seen = []
  if (r === 'merlin') st.order.forEach((p) => { if (isEvil(st, p)) seen.push({ p, k: 'evil' }) })
  if (r === 'percival') st.order.forEach((p) => { if (st.roles[p] === 'merlin' || st.roles[p] === 'morgana') seen.push({ p, k: 'wizard' }) })
  if (isEvil(st, pid)) st.order.forEach((p) => { if (p !== pid && isEvil(st, p)) seen.push({ p, k: 'ally' }) })
  return { role: r, evil: isEvil(st, pid), seen, vote: st.votes[pid] || null, onTeam: st.team.includes(pid), play: st.plays[pid] || null }
}
