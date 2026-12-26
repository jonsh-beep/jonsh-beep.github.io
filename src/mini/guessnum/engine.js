// 猜号码: "number bomb" (the range closes in, don't hit it) or 1A2B code breaking.
import { shuffle } from '../../poker/engine'

export const defaults = { mode: 'bomb', max: 100, digits: 4, rounds: 5 }
const TURN_MS = 30000, REVEAL_MS = 7000
export const TRIES = 8 // code mode: guesses per player before the code is revealed

const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
export const makeCode = (digits) => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, digits).join('')
export const validCode = (g, digits) => typeof g === 'string' && g.length === digits && /^\d+$/.test(g) && new Set(g).size === digits
export function mark(secret, guess) {
  let a = 0, b = 0
  for (let i = 0; i < guess.length; i++) { if (guess[i] === secret[i]) a++; else if (secret.includes(guess[i])) b++ }
  return [a, b]
}

export function create(ids, { mode = 'bomb', max = 100, digits = 4, rounds = 5 } = {}, ctx) {
  const st = { mode: mode === 'code' ? 'code' : 'bomb', max, digits: digits === 3 ? 3 : 4, rounds, round: 1, order: ids.slice(), scores: Object.fromEntries(ids.map((i) => [i, 0])), starter: 0, seq: 0 }
  startRound(st, ctx)
  return st
}

function startRound(st, ctx) {
  Object.assign(st, { phase: 'play', history: [], result: null, turn: st.order[st.starter % st.order.length], lo: 0, hi: st.max + 1 })
  st.secret = st.mode === 'bomb' ? rand(1, st.max) : makeCode(st.digits)
  arm(st, ctx, TURN_MS)
}

function finishRound(st, pid, ctx) {
  const delta = Object.fromEntries(st.order.map((i) => [i, 0]))
  if (st.mode === 'bomb') st.order.forEach((i) => { if (i !== pid) delta[i] = 1 }) // pid stepped on the bomb
  else if (pid) delta[pid] = 3
  st.order.forEach((i) => { st.scores[i] += delta[i] })
  st.result = { pid, secret: st.secret, delta }
  st.phase = 'reveal'
  arm(st, ctx, REVEAL_MS)
}

const advance = (st, ctx) => { st.turn = st.order[(st.order.indexOf(st.turn) + 1) % st.order.length]; arm(st, ctx, TURN_MS) }

function guess(st, pid, value, ctx) {
  st.seq++
  if (st.mode === 'bomb') {
    st.history.push({ pid, g: value, seq: st.seq })
    if (value === st.secret) return finishRound(st, pid, ctx)
    if (value < st.secret) st.lo = value; else st.hi = value
  } else {
    const [a, b] = mark(st.secret, value)
    st.history.push({ pid, g: value, a, b, seq: st.seq })
    if (a === st.digits) return finishRound(st, pid, ctx)
    if (st.history.length >= TRIES * st.order.length) return finishRound(st, null, ctx)
  }
  advance(st, ctx)
}

function next(st, ctx) {
  if (st.round >= st.rounds) { st.phase = 'over'; arm(st, ctx, null); return }
  st.round++
  // in bomb mode whoever blew up starts the next round
  st.starter = st.mode === 'bomb' && st.result?.pid ? st.order.indexOf(st.result.pid) : st.starter + 1
  startRound(st, ctx)
}

// out of time: the bomb game must move on, so a number is picked for you; in code mode the turn is skipped
function auto(st, ctx) {
  if (st.phase === 'reveal') next(st, ctx)
  else if (st.phase === 'play') {
    if (st.mode === 'bomb') guess(st, st.turn, rand(st.lo + 1, st.hi - 1), ctx)
    else {
      st.history.push({ pid: st.turn, g: null, seq: ++st.seq })
      if (st.history.length >= TRIES * st.order.length) finishRound(st, null, ctx); else advance(st, ctx)
    }
  }
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid) || msg.a !== 'guess' || st.phase !== 'play') return null
  if (pid !== st.turn) return 'not your turn'
  if (st.mode === 'bomb') {
    const v = msg.v
    if (!Number.isInteger(v) || v <= st.lo || v >= st.hi) return `${st.lo + 1} – ${st.hi - 1}`
    guess(st, pid, v, ctx)
  } else {
    if (!validCode(msg.v, st.digits)) return `${st.digits} 个不同数字 / ${st.digits} different digits`
    guess(st, pid, msg.v, ctx)
  }
  return null
}

export function pub(st) {
  return {
    phase: st.phase, mode: st.mode, max: st.max, digits: st.digits, round: st.round, rounds: st.rounds, order: st.order, scores: st.scores,
    turn: st.phase === 'play' ? st.turn : null, deadline: st.deadline, lo: st.lo, hi: st.hi, history: st.mode === 'code' ? st.history : st.history.slice(-24), used: st.history.length, result: st.result,
  }
}
export const priv = (st, pid) => (st.order.includes(pid) ? { mine: st.phase === 'play' && st.turn === pid } : null)

export function botMove(st, pid) {
  if (st.phase !== 'play' || st.turn !== pid) return null
  if (st.mode === 'bomb') { const span = st.hi - st.lo - 1; return { a: 'guess', v: st.lo + 1 + Math.floor((Math.random() + Math.random()) / 2 * span) } }
  // pick any code that fits every answer so far
  const fits = []
  const limit = 10 ** st.digits
  for (let n = 0; n < limit; n++) {
    const c = String(n).padStart(st.digits, '0')
    if (validCode(c, st.digits) && st.history.every((h) => h.g === null || mark(c, h.g).join() === `${h.a},${h.b}`)) fits.push(c)
  }
  return { a: 'guess', v: fits[Math.floor(Math.random() * fits.length)] || makeCode(st.digits) }
}
