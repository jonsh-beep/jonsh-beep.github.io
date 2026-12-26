// Money history for the money games: who gained or lost, how much and why, for the last few rounds.
export const KEEP = 3

// `extra.mine` keeps a line off the TV (only its owner sees it); `extra.flow` marks cash moving that is no gain or loss
export function note(st, r, p, n, why, extra) {
  n = Math.round(n)
  if (!n) return
  st.book = [...(st.book || []), { r, p, n, why, ...extra }].filter((e) => e.r > r - KEEP)
}
// run one step of a game and write down everybody's money that moved during it
export function watch(st, money, round, why, fn) {
  const before = { ...money(st) }, r = round(st)
  const out = fn()
  const after = money(st)
  for (const p of Object.keys(after)) note(st, r, p, after[p] - (before[p] ?? after[p]), typeof why === 'function' ? why(p, after[p] - before[p]) : why)
  return out
}
export const forTV = (st) => (st.book || []).filter((e) => !e.mine)
export const forMe = (st, pid) => (st.book || []).filter((e) => e.p === pid)
