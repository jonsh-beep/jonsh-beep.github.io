// The fixed spirit-realm map: 25 territories on a 5x5 offset grid with hand-wobbled borders.
export const COLS = 5, ROWS = 5
const W = 134, H = 138, STEP = H * 0.75, OX = 6, OY = 3
export const HEIGHT = OY * 2 + H + STEP * (ROWS - 1)

export const TERRAIN = [
  'mountain', 'forest', 'plain', 'hill', 'marsh',
  'plain', 'hill', 'mountain', 'forest', 'plain',
  'forest', 'marsh', 'plain', 'marsh', 'mountain',
  'hill', 'plain', 'forest', 'mountain', 'forest',
  'marsh', 'mountain', 'hill', 'plain', 'hill',
]

// borders wobble, but two neighbours always share the same corner
const wobble = (x, y, salt) => (((Math.round(x) * 73 + Math.round(y) * 151 + salt * 37) % 19) - 9)

export const REGIONS = TERRAIN.map((terrain, id) => {
  const c = id % COLS, r = Math.floor(id / COLS)
  const x = OX + W / 2 + c * W + (r % 2 ? W / 2 : 0), y = OY + H / 2 + r * STEP
  const corners = [[0, -H / 2], [W / 2, -H / 4], [W / 2, H / 4], [0, H / 2], [-W / 2, H / 4], [-W / 2, -H / 4]]
  const points = corners.map(([dx, dy]) => `${x + dx + wobble(x + dx, y + dy, 1) * 0.6},${y + dy + wobble(x + dx, y + dy, 2) * 0.6}`).join(' ')
  const near = [[r, c - 1], [r, c + 1], ...[r - 1, r + 1].flatMap((rr) => (r % 2 ? [[rr, c], [rr, c + 1]] : [[rr, c - 1], [rr, c]]))]
  const adj = near.filter(([rr, cc]) => rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS).map(([rr, cc]) => rr * COLS + cc)
  return { id, terrain, x, y, points, adj, right: x + W / 2 + OX }
})

// fewer players, smaller realm: 20 territories for two, 22 for three, all 25 from four
export const openFor = (n) => REGIONS.map(({ id }) => id % COLS < 4 || n >= 4 || (n === 3 && Math.floor(id / COLS) % 2 === 1))
export const isEdge = (id, open) => open[id] && REGIONS[id].adj.filter((a) => open[a]).length < 6
export const widthOf = (open) => Math.max(...REGIONS.filter((r) => open[r.id]).map((r) => r.right))
