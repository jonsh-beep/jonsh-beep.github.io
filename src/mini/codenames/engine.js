// 代号 (Codenames): two teams, two spymasters, 25 words.
import { fresh } from '../fresh'
import { shuffle } from '../../poker/engine'
import { CODE_WORDS } from '../../data/codenamesWords'
import { clashes } from '../../data/english/words'

export const defaults = {}
export const other = (t) => (t === 'red' ? 'blue' : 'red')

export function create(ids) {
  const order = shuffle(ids)
  const teams = { red: [], blue: [] }
  order.forEach((id, i) => teams[i % 2 ? 'blue' : 'red'].push(id))
  const first = Math.random() < 0.5 ? 'red' : 'blue'
  const colors = shuffle([...Array(9).fill(first), ...Array(8).fill(other(first)), ...Array(7).fill('neutral'), 'assassin'])
  return {
    phase: 'clue', teams, spy: { red: teams.red[0], blue: teams.blue[0] }, turn: first, first,
    words: fresh('codenames', CODE_WORDS, 25), colors, revealed: Array(25).fill(false),
    clue: null, left: 0, log: [], winner: null, why: null, deadline: null,
  }
}
export const teamOf = (st, pid) => (st.teams.red.includes(pid) ? 'red' : st.teams.blue.includes(pid) ? 'blue' : null)
const remaining = (st, team) => st.colors.filter((c, i) => c === team && !st.revealed[i]).length
function endGame(st, winner, why) { st.phase = 'over'; st.winner = winner; st.why = why; st.clue = null }
function switchTurn(st) { st.turn = other(st.turn); st.phase = 'clue'; st.clue = null; st.left = 0 }

export function handle(st, pid, msg, ctx) {
  const team = teamOf(st, pid)
  if (msg.a === 'next' && ctx.isHost && st.phase === 'guess') { st.log.push({ team: st.turn, ev: 'skip' }); switchTurn(st); return null }
  // skipping a clue: a spymaster whose phone has gone is replaced. One who is still there has seen
  // the key and must not move to the guessing side, so the team just loses the turn
  if (msg.a === 'next' && ctx.isHost && st.phase === 'clue') {
    const mates = st.teams[st.turn]
    if (!ctx.online?.(st.spy[st.turn])) st.spy[st.turn] = mates[(mates.indexOf(st.spy[st.turn]) + 1) % mates.length]
    else { st.log.push({ team: st.turn, ev: 'skip' }); switchTurn(st) }
    return null
  }
  if (!team) return null
  if (msg.a === 'clue' && st.phase === 'clue') {
    if (team !== st.turn || pid !== st.spy[team]) return 'not your turn'
    const word = String(msg.word || '').trim().slice(0, 24)
    const num = Math.max(0, Math.min(9, Math.round(Number(msg.num) || 0)))
    if (!word) return 'give a clue word'
    if (st.words.some((w, i) => !st.revealed[i] && clashes(word, w))) return 'the clue cannot be a word on the board'
    st.clue = { word, num, team }; st.left = num + 1; st.phase = 'guess'
    st.log.push({ team, ev: 'clue', word, num })
    return null
  }
  if (msg.a === 'pick' && st.phase === 'guess') {
    if (team !== st.turn || pid === st.spy[team]) return 'not allowed'
    const i = Number(msg.i)
    if (!(i >= 0 && i < 25) || st.revealed[i]) return 'invalid card'
    st.revealed[i] = true
    const c = st.colors[i]
    st.log.push({ team, ev: 'pick', word: st.words[i], color: c })
    if (c === 'assassin') return endGame(st, other(team), 'assassin'), null
    if (remaining(st, 'red') === 0) return endGame(st, 'red', 'cleared'), null
    if (remaining(st, 'blue') === 0) return endGame(st, 'blue', 'cleared'), null
    st.left--
    if (c !== team || st.left <= 0) switchTurn(st)
    return null
  }
  if (msg.a === 'end' && st.phase === 'guess') {
    if (team !== st.turn || pid === st.spy[team]) return 'not allowed'
    switchTurn(st)
  }
  return null
}
export function onTimer() {}
export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase, teams: st.teams, spy: st.spy, turn: st.turn, words: st.words, revealed: st.revealed,
    colors: st.colors.map((c, i) => (st.revealed[i] || over ? c : null)), clue: st.clue, left: st.left,
    remain: { red: remaining(st, 'red'), blue: remaining(st, 'blue') }, log: st.log.slice(-6), winner: st.winner, why: st.why, first: st.first,
  }
}
export function priv(st, pid) {
  const team = teamOf(st, pid)
  if (!team) return null
  const spy = st.spy[team] === pid
  return { team, spy, colors: spy ? st.colors : null }
}
