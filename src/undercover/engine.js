// 谁是卧底 engine (pure logic, runs on the TV host)
import { shuffle } from '../poker/engine'
import { UC_EN, isWord } from '../data/english/words'

export const SPEAK_SECONDS = 45
const norm = (s) => String(s || '').trim().replace(/\s+/g, '').toLowerCase()

export function maxBad(n) { return Math.max(0, Math.floor((n - 1) / 2)) } // civilians must outnumber the bad side

// ids: joined player ids; pair: [civWord, spyWord]
export function create(ids, { spies = 1, white = false }, pair, pairId = null, rnd) {
  const n = ids.length
  spies = Math.max(1, Math.min(3, spies))
  if (spies + (white ? 1 : 0) > maxBad(n)) return { error: 'too many undercover for this many players' }
  const order = shuffle(ids, rnd)
  const roles = {}
  order.forEach((id, i) => { roles[id] = i < spies ? 'spy' : i === spies && white ? 'white' : 'civ' })
  const players = ids.map((id) => ({
    id, role: roles[id], alive: true,
    word: roles[id] === 'civ' ? pair[0] : roles[id] === 'spy' ? pair[1] : null,
  }))
  return {
    phase: 'reveal', round: 1, pair, pairId, players, seen: [], order: [], turn: 0, votes: {}, candidates: null,
    tieCount: 0, elim: null, winner: null, note: null, lastVotes: null, guess: null,
  }
}

const alive = (st) => st.players.filter((p) => p.alive)
const get = (st, id) => st.players.find((p) => p.id === id)

export function seen(st, id) {
  if (st.phase !== 'reveal' || !get(st, id) || st.seen.includes(id)) return
  st.seen.push(id)
  if (st.seen.length >= st.players.length) beginSpeak(st)
}
export function beginSpeak(st) {
  st.phase = 'speak'
  st.order = shuffle(alive(st).map((p) => p.id))
  st.turn = 0
  st.votes = {}; st.candidates = null; st.tieCount = 0; st.elim = null; st.note = null; st.lastVotes = null
}
export const speaker = (st) => (st.phase === 'speak' ? st.order[st.turn] : null)
export function doneSpeaking(st) {
  if (st.phase !== 'speak') return
  st.turn++
  if (st.turn >= st.order.length) { st.phase = 'vote'; st.votes = {}; st.candidates = null }
}
export function vote(st, voter, target) {
  if (st.phase !== 'vote') return 'not voting'
  const v = get(st, voter), tg = get(st, target)
  if (!v?.alive || !tg?.alive || voter === target) return 'invalid vote'
  if (st.candidates && !st.candidates.includes(target)) return 'invalid vote'
  st.votes[voter] = target
  if (alive(st).every((p) => st.votes[p.id])) tally(st)
  return null
}
function tally(st) {
  const count = {}
  Object.values(st.votes).forEach((t) => { count[t] = (count[t] || 0) + 1 })
  const max = Math.max(...Object.values(count))
  const top = Object.keys(count).filter((k) => count[k] === max)
  st.lastVotes = { ...st.votes }
  if (top.length > 1) {
    if (st.tieCount === 0) { st.tieCount = 1; st.candidates = top; st.votes = {}; st.note = 'tie-revote'; return }
    st.elim = null; st.note = 'tie-none'; st.phase = 'result'; return
  }
  eliminate(st, top[0])
}
function eliminate(st, id) {
  const p = get(st, id)
  p.alive = false
  st.elim = { id, role: p.role }
  st.note = null
  if (p.role === 'white') { st.phase = 'guess'; return }
  checkWin(st)
}
export function guess(st, id, text) {
  if (st.phase !== 'guess' || st.elim?.id !== id) return 'not allowed'
  const ok = norm(text) !== '' && isWord(text, st.pair[0], UC_EN)
  st.guess = { text: String(text).slice(0, 40), ok }
  if (ok) { st.winner = 'white'; st.phase = 'over'; return null }
  checkWin(st)
  return null
}
export function skipGuess(st) { if (st.phase === 'guess') { st.guess = { text: '', ok: false }; checkWin(st) } }

function checkWin(st) {
  const a = alive(st)
  const spies = a.filter((p) => p.role === 'spy').length
  const whites = a.filter((p) => p.role === 'white').length
  const civs = a.length - spies - whites
  if (spies + whites === 0) { st.winner = 'civ'; st.phase = 'over' }
  else if (spies + whites >= civs) { st.winner = spies > 0 ? 'spy' : 'white'; st.phase = 'over' }
  else st.phase = 'result'
}
export function nextRound(st) {
  if (st.phase !== 'result') return
  st.round++
  beginSpeak(st)
}

export function forceTally(st) { if (st.phase === 'vote' && Object.keys(st.votes).length) tally(st) }
export function forceStart(st) { if (st.phase === 'reveal') beginSpeak(st) }
