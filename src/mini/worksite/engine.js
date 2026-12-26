// 妖灵工地 Spirit Site Chase: a maze chase on a building site. One or two builders fetch 4 chickens a level while spirits hunt them.
// The TV runs it in 100 ms ticks; phones only send directions and button presses.
export const W = 21, H = 11, LEVELS = 30, CHICKENS = 4, LEVEL_S = 120, JUMP_S = 5, TICK_MS = 100, PICK_S = 45
export const defaults = { startLevel: 1, lives: 3 }
export const BUILDERS = {
  brick: { zh: '阿砖', en: 'Brick', hat: '#f4c430', speed: 3.6, stun: 4, refill: 8, zhd: '跳跃能量回得快一倍', end: 'Jump energy refills twice as fast' },
  pip: { zh: '小锤', en: 'Pip', hat: '#ef6f4e', speed: 4.1, stun: 4, refill: 4, zhd: '跑得更快', end: 'Runs faster' },
  rope: { zh: '老绳', en: 'Rope', hat: '#3d9970', speed: 3.6, stun: 7, refill: 4, zhd: '撞晕妖怪更久', end: 'Stuns spirits longer' },
}
export const ENEMIES = { red: { zh: '红灯鬼', en: 'Lantern Spirit' }, blue: { zh: '蓝火鬼', en: 'Blue Wisp' }, roller: { zh: '滚桶怪', en: 'Barrel Imp' } }
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }
const NAMES = Object.keys(DIRS)
export const STARTS = [[1, 1], [W - 2, 1]]
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k)

const seeded = (a) => () => {
  a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const open = (walls, x, y) => walls[y]?.[x] === '.'
const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1
const key = (x, y) => y * W + x

// every level has its own maze, the same each time it is played
export function buildMaze(level) {
  const r = seeded(level * 7919 + 17)
  const g = Array.from({ length: H }, () => Array(W).fill('#'))
  const stack = [[1, 1]]
  g[1][1] = '.'
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]
    const next = Object.values(DIRS).map(([dx, dy]) => [x + 2 * dx, y + 2 * dy, x + dx, y + dy]).filter(([nx, ny]) => inside(nx, ny) && g[ny][nx] === '#')
    if (!next.length) { stack.pop(); continue }
    const [nx, ny, mx, my] = next[Math.floor(r() * next.length)]
    g[my][mx] = '.'; g[ny][nx] = '.'
    stack.push([nx, ny])
  }
  // open extra ways so a chase has somewhere to go; fewer of them as the levels rise
  const braid = Math.max(0.5, 1 - level * 0.017)
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
    const shut = Object.values(DIRS).filter(([dx, dy]) => g[y + dy][x + dx] === '#')
    if (shut.length < 3 || r() > braid) continue
    const can = shut.filter(([dx, dy]) => inside(x + 2 * dx, y + 2 * dy))
    if (can.length) { const [dx, dy] = can[Math.floor(r() * can.length)]; g[y + dy][x + dx] = '.' }
  }
  let extra = Math.max(3, 14 - Math.floor(level / 3))
  for (let i = 0; i < 600 && extra > 0; i++) {
    const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2))
    if (g[y][x] !== '#' || (x + y) % 2 === 0) continue
    g[y][x] = '.'; extra--
  }
  return g.map((row) => row.join(''))
}

// steps from the nearest of `from` to every open cell (-1: cannot be reached)
export function distances(walls, from, blocked) {
  const d = new Int16Array(W * H).fill(-1), q = []
  for (const [x, y] of from) if (d[key(x, y)] < 0) { d[key(x, y)] = 0; q.push(key(x, y)) }
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % W, y = (c - x) / W
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx, ny = y + dy
      if (!open(walls, nx, ny) || d[key(nx, ny)] >= 0 || blocked?.(nx, ny)) continue
      d[key(nx, ny)] = d[c] + 1
      q.push(key(nx, ny))
    }
  }
  return d
}

// ---- things that move: a cell, a direction and how far along they are to the next cell ----
const mob = (x, y, extra) => ({ x, y, d: null, t: 0, ...extra })
export const at = (e) => (e.d && e.t ? [e.x + DIRS[e.d][0] * e.t, e.y + DIRS[e.d][1] * e.t] : [e.x, e.y])
export const cellOf = (e) => at(e).map(Math.round)
const gap = (a, b) => { const [ax, ay] = at(a), [bx, by] = at(b); return Math.hypot(ax - bx, ay - by) }
function walk(e, speed, dt, choose) {
  let left = speed * dt
  for (let i = 0; i < 4 && left > 1e-6; i++) {
    if (!e.t) { e.d = choose(e); if (!e.d) return; e.face = e.d }
    const step = Math.min(left, 1 - e.t)
    e.t += step; left -= step
    if (e.t > 1 - 1e-6) { e.x += DIRS[e.d][0]; e.y += DIRS[e.d][1]; e.t = 0 }
  }
}
// turn straight back without waiting for the next cell
function flip(e) {
  if (!e.t || !e.d) return
  e.x += DIRS[e.d][0]; e.y += DIRS[e.d][1]
  e.d = OPP[e.d]; e.t = 1 - e.t; e.face = e.d
}

// ---- levels ----
export const enemyKinds = (level) => [
  ...Array(Math.min(3, 1 + Math.floor((level - 1) / 10))).fill('red'),
  ...Array(level < 2 ? 1 : Math.min(3, 1 + Math.floor((level - 2) / 11))).fill('blue'),
  ...Array(level < 5 ? 0 : Math.min(2, 1 + Math.floor((level - 5) / 15))).fill('roller'),
]
export const speedOf = (kind, level) => ({ red: Math.min(3.3, 1.8 + level * 0.05), blue: Math.min(3.1, 1.6 + level * 0.05), roller: Math.min(3.5, 2.1 + level * 0.045) })[kind]
const smartness = (level) => Math.min(0.92, 0.3 + level * 0.022)

function spread(walls, r, n, min, taken) {
  const from = distances(walls, STARTS), cells = []
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (from[key(x, y)] >= min) cells.push([x, y])
  const got = []
  while (got.length < n && cells.length) {
    const near = ([x, y]) => Math.min(...[...taken, ...got, ...STARTS].map(([a, b]) => Math.abs(a - x) + Math.abs(b - y)))
    let best = 0, score = -1
    cells.forEach((c, i) => { const s = near(c) + r() * 3; if (s > score) { score = s; best = i } })
    got.push(cells.splice(best, 1)[0])
  }
  return got
}

function place(st, pid, i) {
  const [x, y] = STARTS[i]
  Object.assign(st.p[pid], { x, y, d: null, t: 0, want: null, jump: 0, inv: 2.5, face: 'down' })
}

function setLevel(st) {
  const L = st.level, walls = buildMaze(L), r = seeded(L * 104729 + 3)
  st.walls = walls
  const chickens = spread(walls, r, CHICKENS, 7, [])
  st.chickens = chickens.map(([x, y], i) => mob(x, y, { id: i }))
  const kinds = enemyKinds(L), homes = spread(walls, r, kinds.length, 10, [])
  st.enemies = kinds.map((k, i) => mob(homes[i][0], homes[i][1], { k, id: i, home: homes[i], stun: 0, face: 'left' }))
  st.thieves = spread(walls, r, L >= 10 ? 2 : 1, 5, chickens).map(([x, y], i) => mob(x, y, { id: i, drop: 6 + i * 4, gone: 0, face: 'left' }))
  st.items = []; st.signs = []; st.got = 0; st.left = LEVEL_S; st.itemIn = 4
  st.ids.forEach((p, i) => { if (!st.p[p].out) place(st, p, i) })
}

const log = (st, k, pid, n) => { st.events = [...st.events, { seq: ++st.seq, k, pid, n }].slice(-12) }
const getReady = (st, why = null) => { st.phase = 'ready'; st.count = 3; st.why = why }
const arm = (ctx) => ctx?.timer?.('tick', TICK_MS)

export function create(ids, settings = {}, ctx) {
  if (ids.length < 1 || ids.length > 2) return { error: '这个游戏只能 1–2 人 / 1 or 2 players' }
  const startLevel = [1, 6, 11, 16, 21, 26].includes(settings.startLevel) ? settings.startLevel : 1
  const lives = settings.lives === 5 ? 5 : 3
  const st = {
    ids: ids.slice(), startLevel, lives, level: startLevel, phase: 'pick', count: PICK_S, why: null, by: null, win: false,
    seq: 0, events: [], uid: 0,
    p: Object.fromEntries(ids.map((pid) => [pid, mob(1, 1, { char: null, ready: false, away: false, out: false, lives, score: 0, gauge: 100, jump: 0, item: null, inv: 0, want: null, face: 'down' })])),
  }
  setLevel(st)
  arm(ctx)
  return st
}

const freeChar = (st) => Object.keys(BUILDERS).find((c) => !st.ids.some((p) => st.p[p].char === c))
function begin(st) {
  for (const p of st.ids) if (!st.p[p].char) st.p[p].char = freeChar(st)
  setLevel(st)
  getReady(st)
  log(st, 'level', undefined, st.level)
}
const allReady = (st) => st.ids.some((p) => st.p[p].ready) && st.ids.every((p) => st.p[p].ready || st.p[p].away)

function over(st, win) {
  st.phase = 'over'; st.win = win
  log(st, win ? 'win' : 'lose')
}
const alive = (st) => st.ids.filter((p) => !st.p[p].out)

function hurt(st, pid) {
  const p = st.p[pid]
  p.lives--
  p.jump = 0
  if (p.lives <= 0) { p.lives = 0; p.out = true; log(st, 'out', pid) }
}
function caught(st, pid, e) {
  log(st, 'caught', pid)
  hurt(st, pid)
  Object.assign(e, { x: e.home[0], y: e.home[1], d: null, t: 0 })
  if (!st.p[pid].out) place(st, pid, st.ids.indexOf(pid))
  else if (!alive(st).length) over(st, false)
}
function timeUp(st) {
  log(st, 'timeup')
  for (const pid of alive(st)) hurt(st, pid)
  if (!alive(st).length) return over(st, false)
  setLevel(st)
  getReady(st, 'timeup')
}
function clearLevel(st) {
  const bonus = Math.ceil(st.left) * 10
  for (const pid of alive(st)) st.p[pid].score += bonus
  st.phase = 'clear'; st.count = 4
  log(st, 'clear', undefined, st.level)
}
function nextLevel(st) {
  if (st.level >= LEVELS) return over(st, true)
  const bonusLife = st.level % 5 === 0 // one more life every 5 levels cleared
  st.level++
  for (const pid of st.ids) {
    const p = st.p[pid]
    if (p.out) { p.out = false; p.lives = 1 } // a partner who got through brings you back
    else if (bonusLife) p.lives = Math.min(5, p.lives + 1)
    p.gauge = 100
  }
  setLevel(st)
  getReady(st)
  log(st, 'level', undefined, st.level)
}

// ---- items ----
const ITEMS = ['rice', 'rice', 'feather', 'sign']
function drop(st, x, y, k = ITEMS[Math.floor(Math.random() * ITEMS.length)]) {
  if (st.items.length >= 4 || st.items.some((i) => i.x === x && i.y === y)) return
  st.items.push({ id: ++st.uid, k, x, y })
}
function randomCell(st) {
  const near = alive(st).map((p) => st.p[p])
  for (let i = 0; i < 40; i++) {
    const x = 1 + Math.floor(Math.random() * (W - 2)), y = 1 + Math.floor(Math.random() * (H - 2))
    if (open(st.walls, x, y) && near.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) > 3)) return [x, y]
  }
  return null
}
// the feather: over the wall in front, to the open cell behind it
function hop(st, p) {
  const [x, y] = cellOf(p)
  for (const d of [p.want, p.d, p.face]) {
    if (!has(DIRS, d)) continue
    const [dx, dy] = DIRS[d]
    if (inside(x + dx, y + dy) && !open(st.walls, x + dx, y + dy) && open(st.walls, x + 2 * dx, y + 2 * dy)) {
      Object.assign(p, { x: x + 2 * dx, y: y + 2 * dy, d: null, t: 0, face: d, inv: Math.max(p.inv, 0.6) })
      return true
    }
  }
  return false
}
function useItem(st, pid) {
  const p = st.p[pid]
  if (!p.item) return '还没有道具 / no item yet'
  if (p.item === 'feather') { if (!hop(st, p)) return '前面没有可以飞过的墙 / no wall to hop here' }
  else {
    const [x, y] = cellOf(p)
    if (!open(st.walls, x, y)) return '这里放不下 / cannot place it here'
    st.signs = [...st.signs, { id: ++st.uid, x, y, left: 8 }].slice(-3)
  }
  log(st, 'use-' + p.item, pid)
  p.item = null
  return null
}
function jump(st, pid) {
  const p = st.p[pid]
  if (p.jump > 0) return null
  if (p.gauge < 100) return '能量还没满 / not charged yet'
  p.jump = JUMP_S
  log(st, 'jump', pid)
  return null
}
// the jump ran out over a wall: drop into the nearest open cell
function land(st, p) {
  const [px, py] = at(p), [cx, cy] = cellOf(p)
  const nextBlocked = p.t && !open(st.walls, p.x + DIRS[p.d][0], p.y + DIRS[p.d][1])
  if (open(st.walls, cx, cy) && !nextBlocked && open(st.walls, p.x, p.y)) return
  let best = null
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (open(st.walls, x, y)) {
    const dd = Math.hypot(x - px, y - py)
    if (!best || dd < best[2]) best = [x, y, dd]
  }
  Object.assign(p, { x: best[0], y: best[1], d: null, t: 0 })
}

// ---- who goes where ----
const canStep = (st, p, d) => { const x = p.x + DIRS[d][0], y = p.y + DIRS[d][1]; return inside(x, y) && (p.jump > 0 || open(st.walls, x, y)) }
function steerPlayer(st, p) {
  if (p.want === 'stop') return null
  if (p.want && canStep(st, p, p.want)) return p.want
  return p.d && canStep(st, p, p.d) ? p.d : null
}
const signAt = (st, x, y) => st.signs.some((s) => s.x === x && s.y === y)
function steerEnemy(st, e, fields) {
  let dirs = NAMES.filter((d) => { const x = e.x + DIRS[d][0], y = e.y + DIRS[d][1]; return open(st.walls, x, y) && !signAt(st, x, y) })
  if (!dirs.length) return null
  const on = dirs.filter((d) => d !== OPP[e.face])
  if (e.d !== null && on.length) dirs = on
  const any = () => dirs[Math.floor(Math.random() * dirs.length)]
  if (e.k === 'roller') return dirs.includes(e.d) ? e.d : any()
  if (!fields.chase || Math.random() >= smartness(st.level)) return any()
  let field = fields.chase
  if (e.k === 'blue' && fields.ambush) { const here = fields.chase[key(e.x, e.y)]; if (here < 0 || here > 4) field = fields.ambush }
  let best = null
  for (const d of dirs) {
    const v = field[key(e.x + DIRS[d][0], e.y + DIRS[d][1])]
    if (v >= 0 && (!best || v < best[1])) best = [d, v]
  }
  return best ? best[0] : any()
}
// distance maps the spirits follow: to the builders, and to where the builders are heading
function fieldsFor(st) {
  const prey = alive(st).map((p) => st.p[p]).filter((p) => !p.away && p.jump <= 0 && open(st.walls, ...cellOf(p)))
  if (!prey.length) return {}
  const block = (x, y) => signAt(st, x, y)
  const ahead = prey.map((p) => {
    let [x, y] = cellOf(p)
    const [dx, dy] = DIRS[p.face] || [0, 0]
    for (let i = 0; i < 4 && open(st.walls, x + dx, y + dy); i++) { x += dx; y += dy }
    return [x, y]
  })
  return { chase: distances(st.walls, prey.map(cellOf), block), ambush: distances(st.walls, ahead, block) }
}
const wander = (st, e) => {
  let dirs = NAMES.filter((d) => open(st.walls, e.x + DIRS[d][0], e.y + DIRS[d][1]))
  const on = dirs.filter((d) => d !== OPP[e.face])
  if (on.length) dirs = on
  return dirs[Math.floor(Math.random() * dirs.length)] || null
}

// ---- the computer builder: fetch chickens, stay away from spirits ----
export const isCpu = (pid) => pid.startsWith('bot-')
const foeCells = (st) => st.enemies.filter((e) => e.stun <= 0).map(cellOf).filter(([x, y]) => open(st.walls, x, y))
function steerCpu(st, p) {
  if (!open(st.walls, p.x, p.y)) { // still in the air over a wall: keep going if possible
    return NAMES.find((d) => open(st.walls, p.x + DIRS[d][0], p.y + DIRS[d][1])) || steerPlayer(st, p)
  }
  const danger = distances(st.walls, foeCells(st))
  const risky = (x, y) => { const d = danger[key(x, y)]; return d >= 0 && d <= 2 }
  const goals = st.chickens.map(cellOf).filter(([x, y]) => open(st.walls, x, y))
  const way = goals.length ? distances(st.walls, goals, risky) : null
  let best = null, flee = null
  for (const d of NAMES) {
    const x = p.x + DIRS[d][0], y = p.y + DIRS[d][1]
    if (!open(st.walls, x, y)) continue
    const w = way ? way[key(x, y)] : -1, safe = danger[key(x, y)] < 0 ? 999 : danger[key(x, y)]
    if (w >= 0 && !risky(x, y) && (!best || w < best[1])) best = [d, w]
    if (!flee || safe > flee[1]) flee = [d, safe]
  }
  return (best || flee)?.[0] || null
}
function cpuActs(st, pid) {
  const p = st.p[pid]
  const [x, y] = cellOf(p)
  if (!open(st.walls, x, y)) return
  const d = distances(st.walls, foeCells(st))[key(x, y)]
  if (d < 0 || d > 2) return
  if (p.gauge >= 100 && !p.jump) jump(st, pid)
  else if (p.item === 'sign' && !p.jump) useItem(st, pid)
}

function move(st, h) {
  const fields = fieldsFor(st)
  for (const pid of st.ids) {
    const p = st.p[pid]
    if (p.out || p.away) continue
    const who = BUILDERS[p.char]
    p.inv = Math.max(0, p.inv - h)
    if (p.jump > 0) {
      p.jump -= h
      p.gauge = Math.max(0, (p.jump / JUMP_S) * 100)
      if (p.jump <= 0) { p.jump = 0; land(st, p) }
    } else p.gauge = Math.min(100, p.gauge + who.refill * h)
    if (p.t && p.want === OPP[p.d]) flip(p)
    walk(p, who.speed, h, (q) => (isCpu(pid) ? steerCpu(st, q) : steerPlayer(st, q)))
  }
  for (const e of st.enemies) {
    if (e.stun > 0) { e.stun = Math.max(0, e.stun - h); continue }
    walk(e, speedOf(e.k, st.level), h, (q) => steerEnemy(st, q, fields))
  }
  for (const th of st.thieves) if (!th.gone) walk(th, 2.4, h, (q) => wander(st, q))
  if (st.level >= 16) for (const c of st.chickens) walk(c, 0.8, h, (q) => wander(st, q))
  meet(st)
}

function meet(st) {
  for (const pid of st.ids) {
    const p = st.p[pid]
    if (p.out || p.away || st.phase !== 'play') continue
    const who = BUILDERS[p.char]
    for (const c of st.chickens.filter((c) => gap(p, c) < 0.65)) {
      st.chickens = st.chickens.filter((x) => x !== c)
      st.got++; p.score += 500
      log(st, 'chicken', pid, st.got)
    }
    for (const it of st.items.filter((i) => gap(p, i) < 0.55)) {
      st.items = st.items.filter((x) => x !== it)
      p.score += 50
      if (it.k === 'rice') { p.gauge = 100; if (p.jump > 0) p.jump = JUMP_S } else p.item = it.k
      log(st, 'got-' + it.k, pid)
    }
    for (const th of st.thieves) if (!th.gone && gap(p, th) < 0.65) {
      p.score += 100
      drop(st, ...cellOf(th))
      th.gone = 8
      log(st, 'thief', pid)
    }
    for (const e of st.enemies) {
      if (p.out || e.stun > 0 || gap(p, e) >= 0.65) continue
      if (p.jump > 0) { e.stun = who.stun; p.score += 200; log(st, 'stun', pid) }
      else if (p.inv <= 0) { caught(st, pid, e); if (st.phase !== 'play') return }
    }
  }
  if (st.phase === 'play' && st.got >= CHICKENS) clearLevel(st)
}

export function tick(st, dt = TICK_MS / 1000) {
  if (st.phase === 'pick' || st.phase === 'ready' || st.phase === 'clear') {
    st.count -= dt
    if (st.count > 1e-6) return
    if (st.phase === 'pick') begin(st)
    else if (st.phase === 'ready') { st.phase = 'play'; st.why = null }
    else nextLevel(st)
    return
  }
  if (st.phase !== 'play') return
  st.left -= dt
  for (const pid of alive(st)) if (isCpu(pid) && !st.p[pid].away) cpuActs(st, pid)
  for (let i = 0; i < 2 && st.phase === 'play'; i++) move(st, dt / 2)
  if (st.phase !== 'play') return
  st.signs = st.signs.map((s) => ({ ...s, left: s.left - dt })).filter((s) => s.left > 0)
  st.itemIn -= dt
  if (st.itemIn <= 0) {
    st.itemIn = 6 + st.level * 0.15
    const c = randomCell(st)
    if (c) drop(st, ...c)
  }
  for (const th of st.thieves) {
    if (th.gone) {
      th.gone = Math.max(0, th.gone - dt)
      if (!th.gone) { const c = randomCell(st); if (c) Object.assign(th, { x: c[0], y: c[1], d: null, t: 0 }) }
      continue
    }
    th.drop -= dt
    if (th.drop <= 0) { th.drop = 10; drop(st, ...cellOf(th)) }
  }
  if (st.left <= 0) { st.left = 0; timeUp(st) }
}

export function onTimer(st, name, ctx) {
  tick(st)
  if (st.phase !== 'over') arm(ctx)
  return 'frame' // only the picture changed: the host sends phones an update only when theirs differs
}
// after the TV page reloads: wait, paused, until someone carries on
export function resume(st, ctx) {
  if (st.phase === 'over') return
  if (st.phase === 'play' || st.phase === 'ready') { st.phase = 'paused'; st.why = 'reload' }
  arm(ctx)
}
// a phone dropped or came back
export function presence(st, pid, on) {
  const p = st.p[pid]
  if (!p || p.away === !on) return
  p.away = !on
  p.want = 'stop'
  if (!on) {
    log(st, 'away', pid)
    if (st.phase === 'play' || st.phase === 'ready') { st.phase = 'paused'; st.why = 'away'; st.by = pid } else if (st.phase === 'pick' && allReady(st)) begin(st)
  } else {
    log(st, 'back', pid)
    p.inv = 2.5
    if (st.phase === 'paused' && st.why === 'away' && st.by === pid) getReady(st)
  }
}

// directions come in as realtime input: applied on the next tick, never re-broadcast
export function rt(st, pid, msg) {
  if (msg?.a === 'dir' && st.p[pid] && (has(DIRS, msg.d) || msg.d === 'stop')) st.p[pid].want = msg.d
}

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  const a = msg.a
  if (a === 'next' && ctx?.isHost) { // the host's skip button
    if (st.phase === 'pick') begin(st)
    else if (st.phase === 'ready') st.phase = 'play'
    else if (st.phase === 'paused') getReady(st)
    else if (st.phase === 'clear') nextLevel(st)
    return null
  }
  if (!st.ids.includes(pid)) return null
  const p = st.p[pid]
  if (a === 'dir') rt(st, pid, msg)
  else if (a === 'pick') {
    if (st.phase !== 'pick' || !has(BUILDERS, msg.c)) return null
    if (st.ids.some((q) => q !== pid && st.p[q].char === msg.c)) return '这位师傅已经被选走了 / that builder is taken'
    p.char = msg.c; p.ready = false
  } else if (a === 'ready') {
    if (st.phase !== 'pick') return null
    if (!p.char) return '先选一位师傅 / pick a builder first'
    p.ready = true
    if (allReady(st)) begin(st)
  } else if (a === 'jump' || a === 'item') {
    if (st.phase !== 'play' || p.out) return null
    return a === 'jump' ? jump(st, pid) : useItem(st, pid)
  } else if (a === 'pause') {
    if (st.phase === 'play' || st.phase === 'ready') { st.phase = 'paused'; st.why = 'user'; st.by = pid }
    else if (st.phase === 'paused') getReady(st)
  } else if (a === 'retry') { // lost: try this level again
    if (st.phase !== 'over' || st.win) return null
    for (const q of st.ids) Object.assign(st.p[q], { out: false, lives: st.lives, gauge: 100, item: null, score: 0 })
    setLevel(st)
    getReady(st)
    log(st, 'level', undefined, st.level)
    arm(ctx)
  }
  return null
}

const spot = (e) => at(e).map((v) => Math.round(v * 100) / 100)
export function pub(st) {
  return {
    phase: st.phase, level: st.level, levels: LEVELS, left: Math.ceil(st.left), count: Math.ceil(st.count), why: st.why, by: st.by, win: st.win,
    walls: st.walls, got: st.got, ids: st.ids, events: st.events,
    players: Object.fromEntries(st.ids.map((pid) => {
      const p = st.p[pid], [x, y] = spot(p)
      return [pid, { x, y, face: p.face, go: !!p.d, char: p.char, ready: p.ready, away: p.away, out: p.out, lives: p.lives, score: p.score, gauge: Math.round(p.gauge), jump: p.jump > 0, safe: p.inv > 0, item: p.item }]
    })),
    chickens: st.chickens.map((c) => { const [x, y] = spot(c); return { id: c.id, x, y, face: c.face } }),
    enemies: st.enemies.map((e) => { const [x, y] = spot(e); return { id: e.id, k: e.k, x, y, stun: e.stun > 0, face: e.face } }),
    thieves: st.thieves.filter((t) => !t.gone).map((t) => { const [x, y] = spot(t); return { id: t.id, x, y, face: t.face } }),
    items: st.items, signs: st.signs.map((s) => ({ id: s.id, x: s.x, y: s.y })),
    scores: Object.fromEntries(st.ids.map((p) => [p, st.p[p].score])),
  }
}

// what one phone needs for its buttons (rounded, so it only changes now and then)
export function priv(st, pid) {
  const p = st.p[pid]
  if (!p) return null
  return { char: p.char, ready: p.ready, out: p.out, lives: p.lives, score: p.score, item: p.item, jumping: p.jump > 0, gauge: p.jump > 0 ? Math.ceil(p.gauge / 20) * 20 : Math.floor(p.gauge / 10) * 10 }
}

// computer players only need to choose a builder; the maze itself steers them
export function botMove(st, pid) {
  const p = st.p[pid]
  if (!p || st.phase !== 'pick') return null
  if (!p.char) return { a: 'pick', c: freeChar(st) }
  return p.ready ? null : { a: 'ready' }
}
