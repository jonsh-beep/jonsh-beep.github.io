// 琉璃花窗 Glass Lantern Window: draft glass dice from a shared tray and set them into your own 4x5 window.
// Ten rounds, 2N+1 dice a round, snake-order picks. Three public goals, one secret colour, three favour tokens.
export const defaults = {}
export const ROWS = 4, COLS = 5, CELLS = ROWS * COLS
export const ROUNDS = 10
export const TOKENS = 3
// six players means two of them hold the same secret colour; they chase the same dice, so each gets this at the end
export const SHARE_BONUS = 3
export const T = { choose: 60000, pick: 45000, away: 15000 }
// dice of each colour in the bag. Five or six players fill more windows than 90 dice can, so their bag is bigger.
export const bagSize = (n) => (n <= 4 ? 18 : 28)

export const COLOURS = {
  r: { zh: '朱红', en: 'Vermilion', hex: '#d9453a', deep: '#8f211c', shape: 'tri', zhs: '三角', ens: 'triangle' },
  y: { zh: '琥珀', en: 'Amber', hex: '#e59a12', deep: '#96600a', shape: 'dot', zhs: '圆点', ens: 'circle' },
  g: { zh: '翡翠', en: 'Jade', hex: '#2c9b66', deep: '#15613d', shape: 'square', zhs: '方块', ens: 'square' },
  b: { zh: '靛青', en: 'Indigo', hex: '#2f6cc0', deep: '#183f7a', shape: 'diamond', zhs: '菱形', ens: 'diamond' },
  p: { zh: '紫晶', en: 'Violet', hex: '#8b52c4', deep: '#552a82', shape: 'star', zhs: '星形', ens: 'star' },
}
export const COLOUR_KEYS = Object.keys(COLOURS)

// '.' = any glass, 1-6 = that number, R Y G B P = that colour. Each was cut from a full legal window, so all can be completed.
const win = (zh, en, rows) => ({ zh, en, cells: rows.join('').split('').map((x) => (x === '.' ? null : /\d/.test(x) ? Number(x) : x.toLowerCase())) })
export const PATTERNS = {
  dew: win('晨露', 'Morning Dew', ['GP4..', '..1..', 'Y.6..', '2..6B']),
  moongate: win('月门', 'Moon Gate', ['.1.BG', '...23', '4..R.', 'P5...']),
  koi: win('锦鲤溪', 'Koi Stream', ['G..G.', '.62.B', '..5P.', '..46.']),
  lotus: win('莲灯', 'Lotus Lamp', ['.63R.', '.G.P.', '6....', '..51Y']),
  bamboo: win('竹影', 'Bamboo Shade', ['.G.61', '.Y3.P', '....G', '12...']),
  bridge: win('云桥', 'Cloud Bridge', ['.1.15', '.PB..', '....6', '3.R.R']),
  phoenix: win('丹凤', 'Red Phoenix', ['....B', '..2R2', '..YG.', '35.6.']),
  celadon: win('青瓷', 'Celadon', ['.16..', '..B.R', '.1..P', '.4B5.']),
  rain: win('夜雨', 'Night Rain', ['.46.G', '.3.1.', '..3P.', '.BG..']),
  blossom: win('花间', 'Among Blossoms', ['3..YB', '...G2', '4..4.', '6...Y']),
  starriver: win('星河', 'Star River', ['.35.R', '61Y..', '.B...', 'R..4.']),
  pavilion: win('暖阁', 'Warm Pavilion', ['6Y..3', '.2.3G', 'R...Y', '4....']),
}
export const PATTERN_KEYS = Object.keys(PATTERNS)

export const rowOf = (i) => Math.floor(i / COLS)
export const colOf = (i) => i % COLS
export const isEdge = (i) => rowOf(i) === 0 || rowOf(i) === ROWS - 1 || colOf(i) === 0 || colOf(i) === COLS - 1
const near = (i, diag) => {
  const out = []
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if ((!dr && !dc) || (!diag && dr && dc)) continue
    const r = rowOf(i) + dr, c = colOf(i) + dc
    if (r >= 0 && r < ROWS && c >= 0 && c < COLS) out.push(r * COLS + c)
  }
  return out
}
const CELL_LIST = Array.from({ length: CELLS }, (_, i) => i)
export const SIDE = CELL_LIST.map((i) => near(i, false))
export const AROUND = CELL_LIST.map((i) => near(i, true))
export const DIAG = CELL_LIST.map((i) => AROUND[i].filter((j) => !SIDE[i].includes(j)))

// every rule a die {c, v} breaks at this cell, or [] if it may go there
export function faults(window, pattern, die, cell) {
  if (window[cell]) return ['taken']
  const out = [], need = PATTERNS[pattern].cells[cell]
  if (!window.some(Boolean)) { if (!isEdge(cell)) out.push('edge') } else if (!AROUND[cell].some((j) => window[j])) out.push('touch')
  if (typeof need === 'string' && need !== die.c) out.push('needColour')
  if (typeof need === 'number' && need !== die.v) out.push('needNumber')
  if (SIDE[cell].some((j) => window[j]?.c === die.c)) out.push('sameColour')
  if (SIDE[cell].some((j) => window[j]?.v === die.v)) out.push('sameNumber')
  return out
}
export const why = (window, pattern, die, cell) => faults(window, pattern, die, cell)[0] || null
export const legalCells = (window, pattern, die) => CELL_LIST.filter((i) => !faults(window, pattern, die, i).length)

// ---- public goals ----
const rowsOf = (w) => Array.from({ length: ROWS }, (_, r) => w.slice(r * COLS, r * COLS + COLS))
const colsOf = (w) => Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, (_, r) => w[r * COLS + c]))
const allDifferent = (line, key) => line.every(Boolean) && new Set(line.map((d) => d[key])).size === line.length
const counts = (w, key) => w.reduce((m, d) => (d ? ((m[d[key]] = (m[d[key]] || 0) + 1), m) : m), {})

export const GOALS = {
  goalrow: {
    zh: '五色横行', en: 'Five-Colour Row', pts: 5,
    zhd: '每一行放满且 5 种颜色各不相同：+5', end: 'Each full row with 5 different colours: +5',
    count: (w) => rowsOf(w).filter((l) => allDifferent(l, 'c')).length,
  },
  goalcol: {
    zh: '四数成柱', en: 'Unrepeated Column', pts: 4,
    zhd: '每一列放满且 4 个数字各不相同：+4', end: 'Each full column with 4 different numbers: +4',
    count: (w) => colsOf(w).filter((l) => allDifferent(l, 'v')).length,
  },
  goalpair: {
    zh: '成双成对', en: 'Number Pairs', pts: 2,
    zhd: '每凑成一对 1和2、3和4、或 5和6：+2（位置不限）', end: 'Each pair of 1 & 2, 3 & 4, or 5 & 6, anywhere: +2',
    count: (w) => { const n = counts(w, 'v'); return [[1, 2], [3, 4], [5, 6]].reduce((a, [x, y]) => a + Math.min(n[x] || 0, n[y] || 0), 0) },
  },
  goalrainbow: {
    zh: '虹彩全套', en: 'Rainbow Set', pts: 4,
    zhd: '每凑齐一套 5 种颜色各 1 颗：+4（位置不限）', end: 'Each set of all 5 colours, anywhere: +4',
    count: (w) => { const n = counts(w, 'c'); return Math.min(...COLOUR_KEYS.map((c) => n[c] || 0)) },
  },
  goaldiag: {
    zh: '斜角同辉', en: 'Slant Echo', pts: 1,
    zhd: '每颗斜角方向有同色邻居的琉璃：+1', end: 'Each die with a same-colour diagonal neighbour: +1',
    count: (w) => w.filter((d, i) => d && DIAG[i].some((j) => w[j]?.c === d.c)).length,
  },
}
export const GOAL_KEYS = Object.keys(GOALS)
export const goalPoints = (window, k) => GOALS[k].count(window) * GOALS[k].pts
export const publicPoints = (st, pid) => Object.fromEntries(st.goals.map((k) => [k, goalPoints(st.win[pid], k)]))
const sumOf = (o) => Object.values(o).reduce((a, b) => a + b, 0)
export const secretSum = (window, colour) => window.reduce((a, d) => a + (d && d.c === colour ? d.v : 0), 0)
export function finalScore(st, pid) {
  const goals = publicPoints(st, pid), secret = secretSum(st.win[pid], st.colour[pid])
  const empty = st.win[pid].filter((d) => !d).length
  const bonus = st.order.some((p) => p !== pid && st.colour[p] === st.colour[pid]) ? SHARE_BONUS : 0
  return { goals, colour: st.colour[pid], secret, bonus, tokens: st.tokens[pid], empty, total: sumOf(goals) + secret + bonus + st.tokens[pid] - empty }
}

// what a placement would add: public goal points by goal, and the secret colour
export function preview(window, goals, colour, die, cell) {
  const after = window.slice(); after[cell] = { c: die.c, v: die.v }
  const gains = {}
  for (const k of goals) { const d = goalPoints(after, k) - goalPoints(window, k); if (d) gains[k] = d }
  return { gains, secret: die.c === colour ? die.v : 0 }
}

// ---- flow ----
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-11), { seq: st.seq, k, pid, ...extra }] }
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const roll = () => 1 + Math.floor(Math.random() * 6)
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export function create(ids, settings = {}, ctx) {
  if (ids.length < 2 || ids.length > 6) return { error: '琉璃花窗需要 2-6 人 / Glass Lantern Window needs 2-6 players' }
  const pats = shuffle(PATTERN_KEYS.slice())
  // one colour each; with six players one colour is dealt twice, to two random seats
  const five = shuffle(COLOUR_KEYS.slice())
  const cols = shuffle(Array.from({ length: ids.length }, (_, i) => five[i % five.length]))
  const each = (f) => Object.fromEntries(ids.map((p, i) => [p, f(p, i)]))
  const st = {
    phase: 'choose', order: ids.slice(), seq: 0, events: [], round: 0, turn: null, picks: [], pickIdx: 0, pool: [], dieNo: 0, moves: [], winner: null, results: null, deadline: null,
    goals: shuffle(GOAL_KEYS.slice()).slice(0, 3),
    bag: Object.fromEntries(COLOUR_KEYS.map((c) => [c, bagSize(ids.length)])),
    offers: each((p, i) => [pats[(i * 2) % pats.length], pats[(i * 2 + 1) % pats.length]]),
    pattern: each(() => null),
    colour: each((p, i) => cols[i]),
    win: each(() => Array(CELLS).fill(null)),
    tokens: each(() => TOKENS),
    hist: each(() => []),
    away: each(() => false),
  }
  log(st, 'start')
  arm(st, ctx, T.choose)
  return st
}

function drawDie(st) {
  const left = COLOUR_KEYS.reduce((a, c) => a + st.bag[c], 0)
  if (!left) return null
  let n = Math.floor(Math.random() * left)
  const c = COLOUR_KEYS.find((k) => (n -= st.bag[k]) < 0)
  st.bag[c]--
  return { id: ++st.dieNo, c, v: roll() }
}

// a new round: unused dice go back in the bag, 2N+1 are drawn, the first player moves along one seat
function deal(st) {
  for (const d of st.pool) st.bag[d.c]++
  st.round++
  st.pool = Array.from({ length: st.order.length * 2 + 1 }, () => drawDie(st)).filter(Boolean)
  const s = (st.round - 1) % st.order.length
  const seats = [...st.order.slice(s), ...st.order.slice(0, s)]
  st.picks = [...seats, ...seats.slice().reverse()]
  st.pickIdx = 0
  log(st, 'round', seats[0], { round: st.round })
}

// can this player set any die in the tray, spending a token on a nudge if they have one?
export function canPlaceAny(st, pid) {
  const nudges = st.tokens[pid] > 0 ? [0, -1, 1] : [0]
  return st.pool.some((die) => nudges.some((d) => die.v + d >= 1 && die.v + d <= 6 && legalCells(st.win[pid], st.pattern[pid], { c: die.c, v: die.v + d }).length))
}
// nothing to do at all: no legal cell, and no token left to reroll with (or the window is full)
const stuck = (st, pid) => st.win[pid].every(Boolean) || (st.tokens[pid] < 1 && !canPlaceAny(st, pid))

const note = (st, pid, row) => { st.hist[pid] = [...st.hist[pid], { r: st.round, ...row }].filter((e) => e.r >= st.round - 3) }
const moved = (st, pid, row) => { st.seq++; st.moves = [...st.moves.slice(-7), { seq: st.seq, r: st.round, pid, ...row }] }

function finish(st, ctx) {
  st.results = Object.fromEntries(st.order.map((p) => [p, finalScore(st, p)]))
  // ties: more secret colour, then more tokens, then the later seat
  st.winner = st.order.slice().sort((a, b) => st.results[b].total - st.results[a].total || st.results[b].secret - st.results[a].secret || st.results[b].tokens - st.results[a].tokens || st.order.indexOf(b) - st.order.indexOf(a))[0]
  st.phase = 'over'; st.turn = null; st.pool = []
  log(st, 'win', st.winner)
  arm(st, ctx, null)
}

// move on to the next player who can actually do something
function proceed(st, ctx) {
  for (;;) {
    if (st.pickIdx >= st.picks.length) {
      if (st.round >= ROUNDS) return finish(st, ctx)
      deal(st)
      continue
    }
    const pid = st.picks[st.pickIdx]
    if (!stuck(st, pid)) break
    note(st, pid, { k: 'stuck' })
    moved(st, pid, { k: 'stuck' })
    st.pickIdx++
  }
  st.turn = st.picks[st.pickIdx]
  arm(st, ctx, st.away[st.turn] ? T.away : T.pick)
}

function choose(st, pid, i, ctx) {
  st.pattern[pid] = st.offers[pid][i]
  log(st, 'chose', pid)
  if (st.order.every((p) => st.pattern[p])) { st.phase = 'draft'; proceed(st, ctx) }
}

function place(st, pid, die, cell, d, ctx, timeout) {
  const set = { c: die.c, v: die.v + d }
  const { gains, secret } = preview(st.win[pid], st.goals, st.colour[pid], set, cell)
  st.win[pid][cell] = set
  st.pool = st.pool.filter((x) => x.id !== die.id)
  st.tokens[pid] -= Math.abs(d)
  const row = { k: 'place', die: set, from: die.v, cell, gains, ...(timeout && { timeout: true }) }
  note(st, pid, { ...row, secret })
  moved(st, pid, row) // no secret here: this list is public
  log(st, 'place', pid, { die: set, cell, gains })
  st.pickIdx++
  proceed(st, ctx)
}

function reroll(st, pid, die, ctx) {
  const from = die.v
  die.v = roll()
  st.tokens[pid]--
  note(st, pid, { k: 'reroll', die: { c: die.c, v: die.v }, from })
  moved(st, pid, { k: 'reroll', die: { c: die.c, v: die.v }, from })
  log(st, 'reroll', pid, { die: { c: die.c, v: die.v }, from })
  proceed(st, ctx) // still their pick, unless the reroll left nothing at all to do
}

function pass(st, pid, ctx, timeout) {
  const row = { k: 'pass', ...(timeout && { timeout: true }) }
  note(st, pid, row)
  moved(st, pid, row)
  st.pickIdx++
  proceed(st, ctx)
}

// clock ran out, or the host skipped
function auto(st, ctx, timeout) {
  if (st.phase === 'choose') {
    for (const p of st.order) if (st.phase === 'choose' && !st.pattern[p]) { if (timeout) st.away[p] = true; choose(st, p, easier(st, p), ctx) }
  } else if (st.phase === 'draft') {
    const pid = st.turn, best = bestPlace(st, pid, false)
    if (timeout) st.away[pid] = true
    if (best && best.value > 0) place(st, pid, best.die, best.cell, 0, ctx, timeout)
    else pass(st, pid, ctx, timeout)
  }
}
export function onTimer(st, name, ctx) { auto(st, ctx, true) }

export function handle(st, pid, msg, ctx) {
  if (!msg || typeof msg !== 'object') return null
  if (msg.a === 'next' && ctx?.isHost) { auto(st, ctx, false); return null }
  if (!st.order.includes(pid) || st.phase === 'over') return null
  const a = msg.a
  if (!['choose', 'place', 'reroll', 'pass'].includes(a)) return null
  if (a === 'choose') {
    if (st.phase !== 'choose' || st.pattern[pid]) return '花窗已经选好了 / window already chosen'
    if (msg.i !== 0 && msg.i !== 1) return '请选左或右 / pick one of the two'
    st.away[pid] = false
    choose(st, pid, msg.i, ctx)
    return null
  }
  if (st.phase !== 'draft') return '现在还不能放 / not yet'
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  if (a === 'pass') { st.away[pid] = false; pass(st, pid, ctx); return null }
  const die = st.pool.find((x) => x.id === msg.die)
  if (!die) return '这颗琉璃已经不在了 / that die is gone'
  if (a === 'reroll') {
    if (st.tokens[pid] < 1) return '花签用完了 / no favour tokens left'
    st.away[pid] = false
    reroll(st, pid, die, ctx)
    return null
  }
  const d = msg.d === undefined ? 0 : msg.d, cell = msg.cell
  if (d !== 0 && d !== 1 && d !== -1) return '只能加减 1 / you can only nudge by 1'
  if (d && st.tokens[pid] < 1) return '花签用完了 / no favour tokens left'
  if (die.v + d < 1 || die.v + d > 6) return '点数只能是 1 到 6 / numbers stay between 1 and 6'
  if (!Number.isInteger(cell) || cell < 0 || cell >= CELLS) return '请选一个格子 / pick a cell'
  if (why(st.win[pid], st.pattern[pid], { c: die.c, v: die.v + d }, cell)) return '这里放不下 / it cannot go there'
  st.away[pid] = false
  place(st, pid, die, cell, d, ctx)
  return null
}

export function pub(st) {
  const each = (f) => Object.fromEntries(st.order.map((p) => [p, f(p)]))
  const over = st.phase === 'over'
  const points = each((p) => publicPoints(st, p))
  // the hub reads `scores` to name the winner, so a tied winner gets a hair more
  const top = over ? Math.max(...st.order.map((p) => st.results[p].total)) : 0
  const tied = over && st.order.filter((p) => st.results[p].total === top).length > 1
  return {
    phase: st.phase, order: st.order, turn: st.turn, round: st.round, deadline: st.deadline, picks: st.picks, pickIdx: st.pickIdx, pool: st.pool,
    goals: st.goals, win: st.win, tokens: st.tokens, points, moves: st.moves, events: st.events, winner: st.winner, results: st.results,
    pattern: st.phase === 'choose' ? each(() => null) : st.pattern,
    ready: each((p) => !!st.pattern[p]),
    scores: each((p) => (over ? st.results[p].total + (tied && p === st.winner ? 0.1 : 0) : sumOf(points[p]))),
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return {
    colour: st.colour[pid], chosen: st.pattern[pid], offers: st.phase === 'choose' && !st.pattern[pid] ? st.offers[pid] : null,
    history: st.hist[pid], mine: st.phase === 'draft' && st.turn === pid,
  }
}

// ---- computer player (also plays for anyone whose clock runs out) ----
// of the two offered windows, the one that asks for less
function easier(st, pid) {
  const hard = (k) => PATTERNS[k].cells.reduce((a, x, i) => a + (x === null ? 0 : (typeof x === 'number' ? 1.1 : 1) - (x === st.colour[pid] ? 0.4 : 0) + (isEdge(i) ? 0 : 0.2)), 0)
  return hard(st.offers[pid][0]) <= hard(st.offers[pid][1]) ? 0 : 1
}

// how many of the 30 kinds of die an empty cell could still take, ignoring the touching rule
function room(window, pattern, cell) {
  const need = PATTERNS[pattern].cells[cell]
  const badC = SIDE[cell].map((j) => window[j]?.c), badV = SIDE[cell].map((j) => window[j]?.v)
  let colours = 0, numbers = 0
  for (const c of COLOUR_KEYS) if ((typeof need !== 'string' || need === c) && !badC.includes(c)) colours++
  for (let v = 1; v <= 6; v++) if ((typeof need !== 'number' || need === v) && !badV.includes(v)) numbers++
  return colours * numbers
}
// a small nudge towards lines that can still score
function promise(window, goals) {
  let s = 0
  const line = (l, key) => { const got = l.filter(Boolean); return new Set(got.map((d) => d[key])).size === got.length ? (got.length / l.length) ** 2 : 0 }
  if (goals.includes('goalrow')) for (const l of rowsOf(window)) s += 2 * line(l, 'c')
  if (goals.includes('goalcol')) for (const l of colsOf(window)) s += 1.5 * line(l, 'v')
  return s
}

function worth(st, pid, die, cell) {
  const window = st.win[pid], pattern = st.pattern[pid]
  const after = window.slice(); after[cell] = die
  let value = 2.2 // a filled cell is one less penalty, and one more die for every goal
  for (const k of st.goals) value += goalPoints(after, k) - goalPoints(window, k)
  value += promise(after, st.goals) - promise(window, st.goals)
  if (die.c === st.colour[pid]) value += die.v * 0.6
  if (PATTERNS[pattern].cells[cell] !== null) value += 1.6
  for (const j of SIDE[cell]) {
    if (window[j]) continue
    const was = room(window, pattern, j), now = room(after, pattern, j)
    if (!now && was) value -= 3
    else if (was) value -= (1 - now / was) * 1.6
  }
  // keep the frontier wide so later dice have somewhere to go
  value += AROUND[cell].filter((j) => !window[j] && !AROUND[j].some((x) => window[x])).length * 0.15
  return value
}

function bestPlace(st, pid, tokens = true) {
  let best = null
  const spend = tokens && st.tokens[pid] > 0 ? [0, -1, 1] : [0]
  const cost = st.round >= ROUNDS - 1 ? 1.2 : 2.6
  for (const die of st.pool) for (const d of spend) {
    const v = die.v + d
    if (v < 1 || v > 6) continue
    for (const cell of legalCells(st.win[pid], st.pattern[pid], { c: die.c, v })) {
      const value = worth(st, pid, { c: die.c, v }, cell) - (d ? cost : 0)
      if (!best || value > best.value) best = { die, cell, d, value }
    }
  }
  return best
}

export function botMove(st, pid) {
  if (!st.order.includes(pid) || st.phase === 'over') return null
  if (st.phase === 'choose') return st.pattern[pid] ? null : { a: 'choose', i: easier(st, pid) }
  if (st.turn !== pid) return null
  const best = bestPlace(st, pid)
  if (best && best.value > 0) return { a: 'place', die: best.die.id, cell: best.cell, d: best.d }
  // nothing worth placing: try the colour that is most likely to fit once rerolled
  if (st.tokens[pid] > 0 && st.round >= 4) {
    const fits = (die) => [1, 2, 3, 4, 5, 6].filter((v) => legalCells(st.win[pid], st.pattern[pid], { c: die.c, v }).length).length
    const die = st.pool.slice().sort((a, b) => fits(b) - fits(a))[0]
    if (die && fits(die) >= 3) return { a: 'reroll', die: die.id }
  }
  return { a: 'pass' }
}
