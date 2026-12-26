// 谁是假画家: everyone adds one stroke to a shared picture; one player doesn't know the word.
import { shuffle } from '../../poker/engine'
import { DRAW_WORDS } from '../../data/drawWords'

export const defaults = { laps: 2 }
export const TURN_MS = 40000, VOTE_MS = 60000, GUESS_MS = 45000
const norm = (s) => String(s || '').trim().replace(/\s+/g, '').toLowerCase()

// a long line keeps its whole shape with fewer points, instead of losing its end
const thin = (pts, max) => { const p = (Array.isArray(pts) ? pts : []).filter(Array.isArray); return p.length <= max ? p : Array.from({ length: max }, (_, i) => p[Math.round((i * (p.length - 1)) / (max - 1))]) }

export function create(ids, { laps = 2 } = {}, ctx) {
  const row = DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)]
  const word = row[1 + Math.floor(Math.random() * (row.length - 1))]
  const order = shuffle(ids)
  const st = { phase: 'draw', category: row[0], word, fake: order[Math.floor(Math.random() * order.length)], order, laps: Math.max(1, Math.min(3, laps)), turn: 0, strokes: [], votes: {}, lastVotes: null, guess: null, winner: null, note: null, deadline: null }
  armTurn(st, ctx)
  return st
}
export const turnList = (st) => Array.from({ length: st.laps }, () => st.order).flat()
export const current = (st) => (st.phase === 'draw' ? turnList(st)[st.turn] : null)

function armTurn(st, ctx) { st.deadline = Date.now() + TURN_MS; ctx?.timer('t', TURN_MS) }
function nextTurn(st, ctx) {
  st.turn++
  if (st.turn >= turnList(st).length) { st.phase = 'vote'; st.votes = {}; st.deadline = Date.now() + VOTE_MS; ctx?.timer('t', VOTE_MS) } else armTurn(st, ctx)
}
function tally(st, ctx) {
  const count = {}
  Object.values(st.votes).forEach((t) => { count[t] = (count[t] || 0) + 1 })
  st.lastVotes = { ...st.votes }
  const max = Math.max(0, ...Object.values(count))
  const top = Object.keys(count).filter((k) => count[k] === max)
  if (max > 0 && top.length === 1 && top[0] === st.fake) {
    st.phase = 'guess'; st.note = 'caught'; st.deadline = Date.now() + GUESS_MS; ctx?.timer('t', GUESS_MS)
  } else { st.phase = 'over'; st.winner = 'fake'; st.note = top.length > 1 || max === 0 ? 'tie' : 'wrong'; st.deadline = null; ctx?.timer('t', null) }
}
export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) {
    if (st.phase === 'draw') nextTurn(st, ctx)
    else if (st.phase === 'vote') tally(st, ctx)
    else if (st.phase === 'guess') { st.phase = 'over'; st.winner = 'artists'; ctx?.timer('t', null) }
    return null
  }
  if (msg.a === 'stroke' && st.phase === 'draw') {
    if (current(st) !== pid) return 'not your turn'
    const p = thin(msg.stroke?.p, 500).map((q) => [Math.round(q[0]), Math.round(q[1])])
    if (!p.length) return 'draw something'
    st.strokes.push({ by: pid, c: String(msg.stroke.c || '#000').slice(0, 9), w: Math.min(30, Number(msg.stroke.w) || 10), p })
    nextTurn(st, ctx)
    return null
  }
  if (msg.a === 'vote' && st.phase === 'vote') {
    if (!st.order.includes(pid) || msg.target === pid || !st.order.includes(msg.target)) return 'invalid vote'
    st.votes[pid] = msg.target
    if (st.order.every((id) => st.votes[id])) tally(st, ctx)
    return null
  }
  if (msg.a === 'guess' && st.phase === 'guess') {
    if (pid !== st.fake) return 'not allowed'
    st.guess = String(msg.text || '').slice(0, 20)
    st.winner = norm(st.guess) === norm(st.word) ? 'fake' : 'artists'
    st.phase = 'over'; ctx?.timer('t', null)
  }
  return null
}
export function onTimer(st, name, ctx) {
  if (st.phase === 'draw') nextTurn(st, ctx)
  else if (st.phase === 'vote') tally(st, ctx)
  else if (st.phase === 'guess') { st.phase = 'over'; st.winner = 'artists' }
}
export function pub(st) {
  const over = st.phase === 'over'
  return {
    phase: st.phase, order: st.order, category: st.category, laps: st.laps, turn: st.turn, total: turnList(st).length, current: current(st),
    strokes: st.strokes, voted: Object.keys(st.votes), deadline: st.deadline, lastVotes: st.lastVotes, note: st.note, winner: st.winner,
    fake: st.phase === 'guess' || over ? st.fake : null, word: over ? st.word : null, guess: st.guess,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { category: st.category, word: pid === st.fake ? null : st.word, fake: pid === st.fake }
}
