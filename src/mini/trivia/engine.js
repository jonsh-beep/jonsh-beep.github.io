// 瞎编大王 (Fibbage): write a convincing lie, then find the truth.
import { shuffle } from '../../poker/engine'
import { FACTS } from '../../data/triviaFacts'
import { FACT_EN } from '../../data/english/trivia'

export const defaults = { rounds: 8 }
export const WRITE_MS = 60000, VOTE_MS = 45000, REVEAL_MS = 9000
export const TRUTH_PTS = 1000, FOOL_PTS = 500
const norm = (s) => String(s || '').trim().replace(/^(the|an?)\s+(?=\S)/i, '').replace(/[\s。.,，！!？?]/g, '').toLowerCase()

// Every question is used once before any repeats; the history survives TV reloads.
const SEEN = 'ph_trivia_used'
let memory = []
export function pickFacts(n) {
  const store = typeof localStorage !== 'undefined' ? localStorage : null
  let used = memory
  try { used = JSON.parse(store?.getItem(SEEN)) || memory } catch {}
  let fresh = shuffle(FACTS.map((_, i) => i).filter((i) => !used.includes(FACTS[i][0])))
  if (fresh.length < n) { // bank exhausted: start over, keeping the leftovers first
    const rest = shuffle(FACTS.map((_, i) => i).filter((i) => !fresh.includes(i)))
    used = []; fresh = [...fresh, ...rest]
  }
  const out = fresh.slice(0, n)
  memory = [...used, ...out.map((i) => FACTS[i][0])]
  try { store?.setItem(SEEN, JSON.stringify(memory)) } catch {}
  return out
}
export function create(ids, { rounds = 8 } = {}, ctx) {
  const total = Math.max(2, Math.min(rounds, FACTS.length))
  const st = { phase: 'write', round: 0, rounds: total, order: ids.slice(), facts: pickFacts(total), lies: {}, options: [], votes: {}, scores: Object.fromEntries(ids.map((i) => [i, 0])), last: null, deadline: null }
  startRound(st, ctx)
  return st
}
const fact = (st) => FACTS[st.facts[st.round]]
const isTruth = (st, text) => { const [q, a, alts] = fact(st); return [a, ...alts, ...(FACT_EN[q]?.slice(1) || [])].some((x) => norm(x) === norm(text)) }

function startRound(st, ctx) {
  st.phase = 'write'; st.lies = {}; st.votes = {}; st.options = []; st.last = null
  st.deadline = Date.now() + WRITE_MS; ctx?.timer('t', WRITE_MS)
}
function startVote(st, ctx) {
  const map = new Map()
  Object.entries(st.lies).forEach(([pid, text]) => { const k = norm(text); if (!map.has(k)) map.set(k, { text, authors: [] }); map.get(k).authors.push(pid) })
  const opts = [...map.values()].map((o) => ({ ...o, truth: false }))
  opts.push({ text: fact(st)[1], authors: [], truth: true })
  st.options = shuffle(opts).map((o, i) => ({ ...o, id: i }))
  st.phase = 'vote'; st.deadline = Date.now() + VOTE_MS; ctx?.timer('t', VOTE_MS)
}
function reveal(st, ctx) {
  const gain = Object.fromEntries(st.order.map((i) => [i, 0]))
  Object.entries(st.votes).forEach(([pid, oid]) => {
    const o = st.options[oid]
    if (!o) return
    if (o.truth) gain[pid] += TRUTH_PTS
    else o.authors.forEach((a) => { if (a !== pid) gain[a] += FOOL_PTS })
  })
  st.order.forEach((i) => { st.scores[i] += gain[i] })
  st.last = { gain }
  st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS; ctx?.timer('t', REVEAL_MS)
}
function next(st, ctx) {
  if (st.round + 1 >= st.rounds) { st.phase = 'over'; st.deadline = null; ctx?.timer('t', null) } else { st.round++; startRound(st, ctx) }
}
export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { if (st.phase === 'write') startVote(st, ctx); else if (st.phase === 'vote') reveal(st, ctx); else if (st.phase === 'reveal') next(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (msg.a === 'lie' && st.phase === 'write') {
    const text = String(msg.text || '').trim().slice(0, 30)
    if (!text) return 'write something'
    if (isTruth(st, text)) return 'too close to the truth – try another lie!'
    st.lies[pid] = text
    if (st.order.every((i) => st.lies[i])) startVote(st, ctx)
    return null
  }
  if (msg.a === 'vote' && st.phase === 'vote') {
    const o = st.options[msg.id]
    if (!o) return 'bad option'
    if (o.authors.includes(pid)) return "that's your own lie"
    st.votes[pid] = msg.id
    if (st.order.every((i) => st.votes[i] !== undefined)) reveal(st, ctx)
  }
  return null
}
export function onTimer(st, name, ctx) {
  if (st.phase === 'write') { if (Object.keys(st.lies).length) startVote(st, ctx); else next(st, ctx) }
  else if (st.phase === 'vote') reveal(st, ctx)
  else if (st.phase === 'reveal') next(st, ctx)
}
export function pub(st) {
  const show = st.phase === 'reveal' || st.phase === 'over'
  return {
    phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores, deadline: st.deadline,
    question: st.phase === 'over' ? null : fact(st)[0], written: Object.keys(st.lies),
    options: st.phase === 'vote' || st.phase === 'reveal' ? st.options.map((o) => ({ id: o.id, text: o.text, ...(st.phase === 'reveal' ? { truth: o.truth, authors: o.authors } : {}) })) : null,
    voted: Object.keys(st.votes), votes: st.phase === 'reveal' ? st.votes : null, last: show ? st.last : null,
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { lie: st.lies[pid] || null, voted: st.votes[pid] ?? null, own: st.options.filter((o) => o.authors.includes(pid)).map((o) => o.id) }
}
