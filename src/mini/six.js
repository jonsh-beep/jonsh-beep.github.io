// Small engine helpers shared by ninja, dixit, cabo, wonders, everdell and istanbul.
export { shuffle } from '../poker/engine'
export const rand = (n) => Math.floor(Math.random() * n)
export const pickOne = (a) => a[rand(a.length)]
export const isIdx = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length
export const nextIn = (order, pid, step = 1) => order[(order.indexOf(pid) + step + order.length) % order.length]

// one timer per game, mirrored into st.deadline for the countdowns
export function arm(st, ctx, ms) {
  st.deadline = ms ? Date.now() + ms : null
  ctx?.timer('t', ms || null)
}

// a public event: logged on the TV and (voice = true) read out by the moderator. {a} {b} are player ids.
export function tell(st, zh, en, { a, b, voice = false } = {}) {
  st.seq = (st.seq || 0) + 1
  st.events = [...(st.events || []).slice(-7), { seq: st.seq, zh, en, a, b, voice }]
}

// the host's "skip" button: do whatever a timeout would do
export function hostSkip(st, ctx, onTimer) {
  if (!ctx?.isHost) return '只有房主可以跳过 / Host only'
  if (st.phase !== 'over') onTimer(st, 't', ctx)
  return null
}
