// How often each game has been played, kept in the main TV's browser.
const KEY = 'ph_play_stats'
export const loadStats = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
// one more round of `game` with `people` real players; computer-only test rounds are not counted
export function countPlay(stats, game, people) {
  if (!people) return stats
  const was = stats[game] || { n: 0, p: 0 }
  const next = { ...stats, [game]: { n: was.n + 1, p: was.p + people } }
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private window: keep counting in memory */ }
  return next
}
// most played first: by how many people have sat down to it, then by rounds
export const ranking = (stats = {}) => Object.entries(stats).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.p - a.p || b.n - a.n)
