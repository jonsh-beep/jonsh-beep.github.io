// 15-zone island map (5 x 3). Vertices are shared between neighbouring cells so the
// zones fit together like a real territory map.
export const COLS = 5, ROWS = 3
const CW = 180, CH = 160
const vx = (i, j) => {
  const edge = i === 0 || j === 0 || i === COLS || j === ROWS
  const dx = edge ? 0 : (((i * 53 + j * 29) % 25) - 12) * 2
  const dy = edge ? 0 : (((i * 31 + j * 67) % 25) - 12) * 1.6
  return [i * CW + dx, j * CH + dy]
}
const POINTS = [1, 2, 3, 2, 1, 2, 3, 5, 3, 2, 1, 2, 3, 2, 1]
const BONUS = { 1: 'energy', 13: 'energy', 5: 'shield', 9: 'shield', 7: 'double' }
export const BONUS_INFO = {
  energy: { icon: '⚡', zh: '能量 +2/轮', en: '+2 energy / round' },
  shield: { icon: '🛡️', zh: '护盾 防守+2', en: 'Shield: +2 defence' },
  double: { icon: '✨', zh: '双倍得分', en: 'Double points' },
}
export const ZONES = Array.from({ length: COLS * ROWS }, (_, id) => {
  const c = id % COLS, r = Math.floor(id / COLS)
  const pts = [vx(c, r), vx(c + 1, r), vx(c + 1, r + 1), vx(c, r + 1)]
  const center = [pts.reduce((s, p) => s + p[0], 0) / 4, pts.reduce((s, p) => s + p[1], 0) / 4]
  const adj = []
  if (c > 0) adj.push(id - 1)
  if (c < COLS - 1) adj.push(id + 1)
  if (r > 0) adj.push(id - COLS)
  if (r < ROWS - 1) adj.push(id + COLS)
  return { id, c, r, points: POINTS[id], bonus: BONUS[id] || null, poly: pts.map((p) => p.join(',')).join(' '), center, adj }
})
export const START_ORDER = [0, 14, 4, 10, 2, 12, 5, 9]
export const COLORS = ['#ff6b9d', '#5ec8ff', '#ffd166', '#35e0a1', '#b388ff', '#ff9f5e', '#7fe3ff', '#f78fff']
export const zonePoints = (id) => ZONES[id].points * (ZONES[id].bonus === 'double' ? 2 : 1)
