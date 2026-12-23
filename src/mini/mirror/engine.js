// 灵镜迷阵 — co-op mirror puzzle. Pure logic, shared by the game, the tests and the solver.
// Legend: . floor   # wall   / \ rotatable mirror   > < ^ v beam source   * exit crystal
//         a b plates   A B gates (open while their plate is stood on)   1 paired teleport rune
export const W = 10, H = 7
export const LEVELS = [
  { zh: '初见灵镜', en: 'First Light', tip: ['走到镜子旁边，转动它，把光引到水晶上。', 'Stand next to a mirror and rotate it to guide the beam into the crystal.'],
    map: ['..........', '>..../....', '..........', '..........', '...../...*', '..........', '..........'],
    spawn: [[2, 3], [7, 3], [2, 6], [7, 6]] },
  { zh: '双人机关', en: 'Two Keys', tip: ['闸门只在有人踩着机关时打开。两道门，两个人！', 'A gate is open only while someone stands on its plate. Two gates, two people!'],
    map: ['.........*', '.a......b.', '..........', '>..A..B..\\', '..........', '..........', '..........'],
    spawn: [[2, 5], [7, 5], [2, 6], [7, 6]] },
  { zh: '传送符文', en: 'Rune Jump', tip: ['紫色符文成对相连：光束和人都能穿过去。', 'The purple runes are linked: both the beam and you can pass through.'],
    map: ['..........', '>.B.1...a.', '..........', '##########', '....1../..', '.b.....A..', '.......*..'],
    spawn: [[2, 2], [3, 2], [6, 2], [7, 2]] },
  { zh: '灵阵合一', en: 'Spirit Array', tip: ['镜子、机关、符文一起用。想清楚谁站哪里。', 'Mirrors, plates and runes together. Decide who stands where.'],
    map: ['v....#....', '.....#.b..', '/.A.1#....', '..........', '######....', '1.../.....', 'a.../..B.*'],
    spawn: [[1, 1], [2, 1], [3, 1], [1, 3]] },
]

const DIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] }
export const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const isMirror = (c) => c === '/' || c === '\\'
const isPlate = (c) => c === 'a' || c === 'b'
const isGate = (c) => c === 'A' || c === 'B'

export function loadLevel(i, n) {
  const L = LEVELS[i]
  const cells = L.map.map((r) => r.split(''))
  const mirrors = {}
  cells.forEach((row, y) => row.forEach((c, x) => { if (isMirror(c)) mirrors[`${x},${y}`] = c }))
  return { cells, mirrors, players: L.spawn.slice(0, n).map(([x, y]) => ({ x, y })) }
}

const at = (lv, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : lv.cells[y][x])
const occupied = (lv, x, y, except = -1) => lv.players.some((p, i) => i !== except && p.x === x && p.y === y)
export const gateOpen = (lv, g) => lv.players.some((p) => at(lv, p.x, p.y) === g.toLowerCase())

function partner(lv, x, y) {
  const c = lv.cells[y][x]
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (lv.cells[j][i] === c && (i !== x || j !== y)) return [i, j]
  return null
}

// Returns { segments: [[[x,y],...], ...], hit }. A new segment starts after each rune jump.
export function trace(lv) {
  let x = 0, y = 0, dir = null
  lv.cells.forEach((row, j) => row.forEach((c, i) => { if (DIRS[c]) { x = i; y = j; dir = DIRS[c] } }))
  const segments = [[[x, y]]], seen = new Set()
  let [dx, dy] = dir
  for (let step = 0; step < 300; step++) {
    x += dx; y += dy
    const c = at(lv, x, y)
    const seg = segments[segments.length - 1]
    if (c === null) { seg.push([x - dx / 2, y - dy / 2]); break }
    if (c === '#' || DIRS[c] || (isGate(c) && !gateOpen(lv, c))) { seg.push([x - dx / 2, y - dy / 2]); break }
    seg.push([x, y])
    if (c === '*') return { segments, hit: true }
    const k = `${x},${y},${dx},${dy}`
    if (seen.has(k)) break
    seen.add(k)
    const m = lv.mirrors[`${x},${y}`]
    if (m === '/') [dx, dy] = [-dy || 0, -dx || 0]
    else if (m === '\\') [dx, dy] = [dy, dx]
    else if (c === '1') { const q = partner(lv, x, y); if (q) { x = q[0]; y = q[1]; segments.push([[x, y]]) } }
  }
  return { segments, hit: false }
}

// One step for player i. Returns true if they moved.
export function move(lv, i, d) {
  const v = MOVES[d], p = lv.players[i]
  if (!v || !p) return false
  let x = p.x + v[0], y = p.y + v[1]
  const c = at(lv, x, y)
  if (c === null || c === '#' || c === '*' || DIRS[c] || isMirror(c) || (isGate(c) && !gateOpen(lv, c)) || occupied(lv, x, y, i)) return false
  if (c === '1') {
    const q = partner(lv, x, y)
    if (q) { if (occupied(lv, q[0], q[1], i)) return false; [x, y] = q }
  }
  p.x = x; p.y = y
  return true
}

export const adjacentMirrors = (lv, i) => {
  const p = lv.players[i]
  if (!p) return []
  return Object.values(MOVES).map(([dx, dy]) => `${p.x + dx},${p.y + dy}`).filter((k) => lv.mirrors[k])
}

export function rotate(lv, i, key) {
  if (!adjacentMirrors(lv, i).includes(key)) return false
  lv.mirrors[key] = lv.mirrors[key] === '/' ? '\\' : '/'
  return true
}

// Breadth-first search over (positions, mirrors). Used by tests to prove each level is solvable.
export function solve(levelIndex, n, limit = 2e6) {
  const start = loadLevel(levelIndex, n)
  if (trace(start).hit) return 0
  const keys = Object.keys(start.mirrors)
  const enc = (lv) => lv.players.map((p) => `${p.x}.${p.y}`).join(';') + '|' + keys.map((k) => lv.mirrors[k]).join('')
  const copy = (lv) => ({ cells: lv.cells, mirrors: { ...lv.mirrors }, players: lv.players.map((p) => ({ ...p })) })
  const seen = new Set([enc(start)])
  let frontier = [start]
  for (let depth = 1; frontier.length && seen.size < limit; depth++) {
    const next = []
    for (const s of frontier) {
      for (let i = 0; i < n; i++) {
        const tries = [...Object.keys(MOVES).map((d) => (lv) => move(lv, i, d)), ...adjacentMirrors(s, i).map((k) => (lv) => rotate(lv, i, k))]
        for (const f of tries) {
          const t = copy(s)
          if (!f(t)) continue
          const k = enc(t)
          if (seen.has(k)) continue
          if (trace(t).hit) return depth
          seen.add(k); next.push(t)
        }
      }
    }
    frontier = next
  }
  return -1
}
