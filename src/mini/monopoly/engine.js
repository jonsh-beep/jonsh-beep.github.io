// Spirit Town Monopoly (妖灵大富翁) – pure game logic. 32-tile clockwise loop.
import { watch } from '../money.js'
export const N = 32
// Tile centres, laid along the stone ring of public/assets/monopoly-map.png (rounded-rectangle loop, 1280x720 space).
const XL = 210, XR = 1098, YT = 141, YB = 627, RR = 215
const cxL = XL + RR, cxR = XR - RR, cyT = YT + RR, cyB = YB - RR, D = RR * Math.SQRT1_2
const sq = (v) => Math.sqrt(Math.max(0, v))
const topY = (x) => (x < cxL ? cyT - sq(RR * RR - (cxL - x) ** 2) : x > cxR ? cyT - sq(RR * RR - (x - cxR) ** 2) : YT)
const botY = (x) => (x < cxL ? cyB + sq(RR * RR - (cxL - x) ** 2) : x > cxR ? cyB + sq(RR * RR - (x - cxR) ** 2) : YB)
const leftX = (y) => (y < cyT ? cxL - sq(RR * RR - (cyT - y) ** 2) : y > cyB ? cxL - sq(RR * RR - (y - cyB) ** 2) : XL)
const rightX = (y) => (y < cyT ? cxR + sq(RR * RR - (cyT - y) ** 2) : y > cyB ? cxR + sq(RR * RR - (y - cyB) ** 2) : XR)
const X0 = cxL - D, X1 = cxR + D, Y0 = cyT - D, Y1 = cyB + D
export const posOf = (i) => {
  if (i === 0) return [X0, Y0]
  if (i <= 9) { const x = X0 + ((X1 - X0) / 10) * i; return [x, topY(x)] }
  if (i === 10) return [X1, Y0]
  if (i <= 15) { const y = Y0 + ((Y1 - Y0) / 6) * (i - 10); return [rightX(y), y] }
  if (i === 16) return [X1, Y1]
  if (i <= 25) { const x = X1 - ((X1 - X0) / 10) * (i - 16); return [x, botY(x)] }
  if (i === 26) return [X0, Y1]
  const y = Y1 - ((Y1 - Y0) / 6) * (i - 26); return [leftX(y), y]
}
export const pctOf = (i) => { const [x, y] = posOf(i); return [(x / 1280) * 100, (y / 720) * 100] }
// which way is "inside" the ring (where houses/shops are built)
export const inward = (i) => (i === 0 ? [0.7, 0.7] : i === 10 ? [-0.7, 0.7] : i === 16 ? [-0.7, -0.7] : i === 26 ? [0.7, -0.7] : i <= 9 ? [0, 1] : i <= 15 ? [-1, 0] : i <= 25 ? [0, -1] : [1, 0])
export const GROUPS = [
  { c: '#3fae6e', zh: '翠竹' }, { c: '#8fd14f', zh: '青竹' }, { c: '#2c8f6b', zh: '竹海' },
  { c: '#f4a261', zh: '灯笼' }, { c: '#e76f51', zh: '红灯' },
  { c: '#4cc9f0', zh: '荷塘' }, { c: '#4895ef', zh: '锦鲤' }, { c: '#7b6cf6', zh: '莲港' },
  { c: '#c77dff', zh: '灵馆' }, { c: '#f15bb5', zh: '宗祠' },
]
const P = (i, g, zh, en, price) => ({ i, t: 'prop', g, zh, en, price })
const S = (i, t, zh, en) => ({ i, t, zh, en })
export const TILES = [
  S(0, 'go', '起点', 'GO'),
  P(1, 0, '竹影小径', 'Bamboo Path', 60), P(2, 0, '翠竹茶舍', 'Jade Teahouse', 60), S(3, 'chance', '机会', 'Chance'), P(4, 1, '竹笋集市', 'Shoot Market', 80), P(5, 1, '青竹书院', 'Bamboo School', 100), S(6, 'tax', '税收', 'Tax'),
  P(7, 2, '竹海观景台', 'Bamboo Lookout', 120), P(8, 2, '熊猫乐园', 'Panda Park', 120), P(9, 2, '清风竹楼', 'Breeze Loft', 140),
  S(10, 'inn', '客栈歇脚', 'Inn'),
  P(11, 3, '灯笼铺', 'Lantern Shop', 150), P(12, 3, '糖画摊', 'Sugar Art', 160), S(13, 'fate', '命运', 'Fate'), P(14, 4, '纸鸢坊', 'Kite Works', 180), P(15, 4, '灯谜广场', 'Riddle Plaza', 200),
  S(16, 'pot', '灵泉奖池', 'Spring Pool'),
  P(17, 5, '莲叶渡口', 'Lily Ferry', 220), P(18, 5, '荷塘酒肆', 'Pond Tavern', 240), S(19, 'chance', '机会', 'Chance'), P(20, 6, '锦鲤码头', 'Koi Wharf', 260), P(21, 6, '睡莲花舫', 'Lily Barge', 280), S(22, 'warp', '传送门', 'Portal'),
  P(23, 7, '月见桥', 'Moon Bridge', 300), P(24, 7, '荷风水榭', 'Breeze Pavilion', 300), P(25, 7, '莲花港大宅', 'Lotus Manor', 320),
  S(26, 'jail', '误入结界', 'Barrier'),
  P(27, 8, '妖灵茶馆', 'Spirit Tea', 340), P(28, 8, '灵石工坊', 'Stone Forge', 360), S(29, 'lux', '豪华税', 'Luxury Tax'), P(30, 9, '御剑学院', 'Sword School', 380), P(31, 9, '九尾宗祠', 'Fox Shrine', 400),
]
export const baseRent = (t) => Math.max(2, Math.round(t.price / 10))
export const LV_MULT = [1, 3, 6, 10]
export const LV_NAME = ['空地', '小屋', '阁楼', '灵殿']
export const LV_EN = ['Land', 'House', 'Loft', 'Spirit Hall']
export const upCost = (t) => Math.round(t.price / 2)
export const TAX = 100, LUX = 150, BAIL = 100, GO_BONUS = 200
export const groupTiles = (g) => TILES.filter((t) => t.g === g && t.t === 'prop')
export const CHANCE = [
  { zh: '请全村喝奶茶：每人发50金币', en: 'Bubble tea for the village: pay everyone 50', k: 'all_pay', n: 50 }, { zh: '捡到灵石：获得250金币', en: 'You found a spirit stone: get 250', k: 'gain', n: 250 }, { zh: '御剑飞行：前进3格', en: 'Sword flight: move forward 3', k: 'fwd', n: 3 },
  { zh: '修缮屋顶：每级建筑付30金币', en: 'Roof repairs: pay 30 per building level', k: 'repair', n: 30 }, { zh: '灵泉抽奖：获得120金币', en: 'Spring raffle: get 120', k: 'gain', n: 120 }, { zh: '狐仙借路：直接回到起点', en: 'A fox shows you a shortcut: go to GO', k: 'to', t: 0 },
  { zh: '投喂小黑猫：付80金币入奖池', en: 'Feed the black cat: pay 80 to the pool', k: 'lose', n: 80 }, { zh: '竹林迷路：后退3格', en: 'Lost in the bamboo: move back 3', k: 'back', n: 3 }, { zh: '生日派对：每人送你30金币', en: 'Birthday party: everyone gives you 30', k: 'all_get', n: 30 },
  { zh: '偷吃糖葫芦：罚款60金币', en: 'Snuck a candied haw: fined 60', k: 'lose', n: 60 }, { zh: '仙鹤送信：前进5格', en: 'A crane brings a letter: move forward 5', k: 'fwd', n: 5 }, { zh: '抓到小偷：获得赏金150', en: 'You caught a thief: 150 reward', k: 'gain', n: 150 },
]
export const FATE = [
  { zh: '灵泉暴涨：罚款100入奖池', en: 'The spring floods: pay 100 to the pool', k: 'lose', n: 100 }, { zh: '师父夸奖：获得200金币', en: 'Your master is pleased: get 200', k: 'gain', n: 200 }, { zh: '被狐狸捉弄：进客栈歇脚', en: 'Tricked by a fox: go and rest at the inn', k: 'jail' },
  { zh: '灯笼节：每人送你40金币', en: 'Lantern Festival: everyone gives you 40', k: 'all_get', n: 40 }, { zh: '云朵团走丢了：付50金币', en: 'Your cloud pet ran off: pay 50', k: 'lose', n: 50 }, { zh: '月下赏花：直奔灵泉奖池', en: 'Flowers by moonlight: go to the Spring Pool', k: 'to', t: 16 },
  { zh: '雷劫：每级建筑付50金币', en: 'Thunder strike: pay 50 per building level', k: 'repair', n: 50 }, { zh: '福袋：获得180金币', en: 'Lucky bag: get 180', k: 'gain', n: 180 }, { zh: '请客吃饭：每人发40金币', en: 'Dinner is on you: pay everyone 40', k: 'all_pay', n: 40 },
  { zh: '古树开花：获得90金币', en: 'The old tree blossoms: get 90', k: 'gain', n: 90 }, { zh: '脚下打滑：后退2格', en: 'You slip: move back 2', k: 'back', n: 2 }, { zh: '修炼突破：获得160金币', en: 'Training breakthrough: get 160', k: 'gain', n: 160 },
]
const rnd = (n) => Math.floor(Math.random() * n)
const die = () => 1 + rnd(6)
export const MS = { roll: 40000, buy: 25000, up: 20000, jail: 30000, debt: 30000, auction: 10000, after: 1500, hop: 260 }

export function create(ids, { money = 1500, mode = 'r15' } = {}, ctx) {
  const st = {
    phase: 'roll', order: ids.slice(), alive: Object.fromEntries(ids.map((i) => [i, true])), cash: Object.fromEntries(ids.map((i) => [i, money])),
    pos: Object.fromEntries(ids.map((i) => [i, 0])), props: {}, jailed: {}, turn: 0, round: 1, mode, rounds: mode === 'r20' ? 20 : mode === 'r15' ? 15 : 0, pot: 0,
    doubles: 0, dice: [1, 1], rollN: 0, move: null, auction: null, debt: null, banner: null, bn: 0, emote: null, en: 0, deadline: null, winner: null, ranking: null, tile: null, money, turnN: 0,
  }
  startTurn(st, ctx)
  return st
}
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('tm', ms || null) }
export const cur = (st) => st.order[st.turn]
const banner = (st, icon, text, en, kind = 'info') => { st.banner = { n: ++st.bn, icon, text, en, kind } }
export const nameOf = () => ''
export function netWorth(st, pid) {
  let w = st.cash[pid] || 0
  for (const [ti, p] of Object.entries(st.props)) if (p.o === pid) { const t = TILES[ti]; w += p.mort ? Math.round(t.price / 2) : t.price; w += p.lv * upCost(t) }
  return w
}
export const mortValue = (st, ti) => { const p = st.props[ti], t = TILES[ti]; return Math.round(t.price / 2) + Math.round(p.lv * upCost(t) / 2) }
export const redeemCost = (ti) => Math.round(TILES[ti].price * 0.6)
const owned = (st, pid) => Object.keys(st.props).filter((ti) => st.props[ti].o === pid).map(Number)
const liquid = (st, pid) => owned(st, pid).filter((ti) => !st.props[ti].mort).reduce((a, ti) => a + mortValue(st, ti), 0)
export const hasSet = (st, pid, g) => groupTiles(g).every((t) => st.props[t.i]?.o === pid)
export function rentOf(st, ti) {
  const p = st.props[ti], t = TILES[ti]
  if (!p || p.mort) return 0
  return baseRent(t) * LV_MULT[p.lv] * (hasSet(st, p.o, t.g) ? 2 : 1)
}
const aliveIds = (st) => st.order.filter((i) => st.alive[i])

function startTurn(st, ctx) {
  const p = cur(st)
  st.turnN++
  st.move = null; st.tile = null
  if (st.jailed[p]) { st.phase = 'jail'; arm(st, MS.jail, ctx) } else { st.phase = 'roll'; arm(st, MS.roll, ctx) }
}
function finish(st, ctx) {
  st.phase = 'over'; arm(st, 0, ctx)
  st.ranking = st.order.slice().sort((a, b) => (st.alive[b] - st.alive[a]) || netWorth(st, b) - netWorth(st, a))
  st.winner = st.ranking[0]
}
function nextTurn(st, ctx) {
  if (aliveIds(st).length <= 1) return finish(st, ctx)
  st.doubles = 0
  let n = st.turn, wrapped = false
  do { n = (n + 1) % st.order.length; if (n <= st.turn) wrapped = true } while (!st.alive[st.order[n]])
  st.turn = n
  if (wrapped) { st.round++; if (st.rounds && st.round > st.rounds) { st.round = st.rounds; return finish(st, ctx) } if (!st.rounds && st.round > 40) return finish(st, ctx) }
  startTurn(st, ctx)
}
function after(st, ctx) { st.phase = 'after'; arm(st, MS.after, ctx) }
function advance(st, ctx) {
  const p = cur(st)
  if (!st.alive[p]) return nextTurn(st, ctx)
  if (aliveIds(st).length <= 1) return finish(st, ctx)
  if (st.doubles > 0 && !st.jailed[p]) { st.phase = 'roll'; st.move = null; arm(st, MS.roll, ctx) } else nextTurn(st, ctx)
}
function goJail(st, p, ctx) {
  st.pos[p] = 10; st.jailed[p] = true; st.doubles = 0
  banner(st, '🏮', '被关进结界！下回合歇脚', 'Trapped in the barrier! Rest next turn', 'bad')
}
function bankrupt(st, p, to, ctx) {
  st.alive[p] = false
  for (const ti of owned(st, p)) { if (to && st.alive[to]) st.props[ti] = { o: to, lv: 0, mort: st.props[ti].mort } ; else delete st.props[ti] }
  if (to && st.alive[to]) st.cash[to] += Math.max(0, st.cash[p])
  st.cash[p] = 0; st.debt = null
  banner(st, '💸', '破产出局！', 'Bankrupt and out!', 'bad')
}
// pay `amt` from p to `to` (null = pot). Returns true if settled, false if a debt/bankruptcy state took over.
function pay(st, p, to, amt, ctx) {
  if (st.cash[p] >= amt) { st.cash[p] -= amt; if (to) st.cash[to] += amt; else st.pot += amt; return true }
  if (st.cash[p] + liquid(st, p) < amt) { bankrupt(st, p, to, ctx); after(st, ctx); return false }
  st.debt = { pid: p, to, amt }; st.phase = 'debt'; arm(st, MS.debt, ctx); return false
}
const loose = (st, p, to, amt) => { const a = Math.min(Math.max(0, st.cash[p]), amt); st.cash[p] -= a; if (to) st.cash[to] += a; else st.pot += a }

function moveTo(st, p, dest, ctx, fwd = true) {
  const from = st.pos[p]
  if (fwd && dest < from) { st.cash[p] += GO_BONUS; banner(st, '💰', `经过起点 +${GO_BONUS}`, `Passed GO +${GO_BONUS}`, 'good') }
  st.pos[p] = dest
}
function card(st, p, deck, ctx, depth) {
  const c = deck[rnd(deck.length)]
  const others = aliveIds(st).filter((i) => i !== p)
  banner(st, deck === CHANCE ? '🎴' : '🔮', c.zh, c.en, 'card')
  switch (c.k) {
    case 'gain': st.cash[p] += c.n; return after(st, ctx)
    case 'lose': loose(st, p, null, c.n); return after(st, ctx)
    case 'all_get': others.forEach((o) => loose(st, o, p, c.n)); return after(st, ctx)
    case 'all_pay': others.forEach((o) => loose(st, p, o, c.n)); return after(st, ctx)
    case 'repair': { const lv = owned(st, p).reduce((a, ti) => a + st.props[ti].lv, 0); loose(st, p, null, lv * c.n); return after(st, ctx) }
    case 'jail': goJail(st, p, ctx); return after(st, ctx)
    case 'fwd': { const d = (st.pos[p] + c.n) % N; st.move = { pid: p, from: st.pos[p], steps: c.n, n: ++st.rollN }; moveTo(st, p, d, ctx); return landLater(st, ctx, c.n, depth + 1) }
    case 'back': { const d = (st.pos[p] - c.n + N) % N; st.move = { pid: p, from: st.pos[p], steps: -c.n, n: ++st.rollN }; st.pos[p] = d; return landLater(st, ctx, c.n, depth + 1) }
    case 'to': { st.move = { pid: p, from: st.pos[p], steps: (c.t - st.pos[p] + N) % N, n: ++st.rollN }; moveTo(st, p, c.t, ctx); return landLater(st, ctx, st.move.steps, depth + 1) }
  }
  after(st, ctx)
}
function landLater(st, ctx, steps, depth) { st.phase = 'moving'; st.depth = depth; arm(st, Math.abs(steps) * MS.hop + 900, ctx) }

export function land(st, ctx, depth = 0) {
  const p = cur(st), ti = st.pos[p], t = TILES[ti]
  st.tile = ti
  switch (t.t) {
    case 'go': banner(st, '🌟', '回到起点', 'Back at GO', 'good'); return after(st, ctx)
    case 'inn': banner(st, '🏮', '客栈歇脚（路过）', 'Passing by the inn'); return after(st, ctx)
    case 'pot': { const g = st.pot; st.cash[p] += g; st.pot = 0; banner(st, '⛲', g ? `灵泉奖池！赢得 ${g}` : '灵泉奖池（空的）', g ? `Spring Pool! Won ${g}` : 'Spring Pool (empty)', 'good'); return after(st, ctx) }
    case 'jail': goJail(st, p, ctx); return after(st, ctx)
    case 'tax': case 'lux': { const a = t.t === 'tax' ? TAX : LUX; banner(st, '🧾', `${t.zh}：缴纳 ${a}`, `${t.en}: pay ${a}`, 'bad'); if (pay(st, p, null, a, ctx)) after(st, ctx); return }
    case 'chance': return card(st, p, CHANCE, ctx, depth)
    case 'fate': return card(st, p, FATE, ctx, depth)
    case 'warp': {
      if (depth >= 2) return after(st, ctx)
      let d; do { d = rnd(N) } while ([22, 26, 10, ti].includes(d))
      banner(st, '🌀', `传送门！传送到「${TILES[d].zh}」`, `Portal! Off to ${TILES[d].en}`, 'card')
      st.move = { pid: p, from: ti, steps: 0, warp: true, n: ++st.rollN }; st.pos[p] = d
      return landLater(st, ctx, 3, depth + 1)
    }
    case 'prop': {
      const pr = st.props[ti]
      if (!pr) { st.phase = 'buy'; arm(st, MS.buy, ctx); return }
      if (pr.o === p) {
        if (!pr.mort && pr.lv < 3 && st.cash[p] >= upCost(t)) { st.phase = 'upgrade'; arm(st, MS.up, ctx); return }
        banner(st, '🏠', `回到自己的「${t.zh}」`, `Back at your own ${t.en}`); return after(st, ctx)
      }
      if (pr.mort) { banner(st, '🕸️', `「${t.zh}」已抵押，免租`, `${t.en} is mortgaged: no rent`); return after(st, ctx) }
      const r = rentOf(st, ti)
      st.lastRent = { from: p, to: pr.o, amt: r, n: ++st.bn }
      banner(st, '🪙', `付给 ${'{' + pr.o + '}'} 房租 ${r}`, `Pay {${pr.o}} rent ${r}`, 'bad')
      if (pay(st, p, pr.o, r, ctx)) after(st, ctx)
      return
    }
  }
  after(st, ctx)
}

export function roll(st, ctx) {
  const p = cur(st), a = die(), b = die()
  st.dice = [a, b]; st.rollN++
  const dbl = a === b
  if (dbl) st.doubles++; else st.doubles = 0
  if (st.doubles >= 3) { st.move = { pid: p, from: st.pos[p], steps: 0, n: st.rollN }; goJail(st, p, ctx); st.phase = 'moving'; return arm(st, 1800, ctx) }
  const from = st.pos[p], steps = a + b, dest = (from + steps) % N
  st.move = { pid: p, from, steps, n: st.rollN, roll: true }
  if (from + steps >= N) { st.cash[p] += GO_BONUS; banner(st, '💰', `经过起点 +${GO_BONUS}`, `Passed GO +${GO_BONUS}`, 'good') }
  st.pos[p] = dest; st.depth = 0
  st.phase = 'moving'; arm(st, steps * MS.hop + 1700, ctx)
}
function endAuction(st, ctx) {
  const a = st.auction
  if (a && a.by) { st.cash[a.by] -= a.bid; st.props[a.tile] = { o: a.by, lv: 0, mort: false }; banner(st, '🔨', `${'{' + a.by + '}'} 以 ${a.bid} 拍得「${TILES[a.tile].zh}」`, `{${a.by}} won ${TILES[a.tile].en} for ${a.bid}`, 'good') } else banner(st, '🔨', '流拍，无人出价', 'No bids, no sale')
  st.auction = null; after(st, ctx)
}
function autoDebt(st, ctx) {
  const d = st.debt; if (!d) return after(st, ctx)
  for (const ti of owned(st, d.pid).sort((a, b) => TILES[a].price - TILES[b].price)) {
    if (st.cash[d.pid] >= d.amt) break
    if (!st.props[ti].mort) { st.cash[d.pid] += mortValue(st, ti); st.props[ti] = { ...st.props[ti], lv: 0, mort: true } }
  }
  settle(st, ctx)
}
function settle(st, ctx) {
  const d = st.debt
  if (!d) return
  if (st.cash[d.pid] >= d.amt) { st.cash[d.pid] -= d.amt; if (d.to) st.cash[d.to] += d.amt; else st.pot += d.amt; st.debt = null; after(st, ctx) } else bankrupt(st, d.pid, d.to, ctx), after(st, ctx)
}

// what to call the money that moved: the banner the step raised, or the step itself
const DOING = { buy: ['买地', 'Bought land'], upgrade: ['盖楼', 'Built'], bail: ['保释', 'Bail'], settle: ['还债', 'Paid a debt'], bid: ['拍卖成交', 'Auction'], mortgage: ['抵押', 'Mortgaged'], redeem: ['赎回', 'Redeemed'], roll: ['过路费或路费事件', 'Move and rent'] }
function tracked(st, a, fn) {
  const before = st.banner?.n
  return watch(st, (x) => x.cash, (x) => x.round, (p, d) => {
    const fresh = st.banner && st.banner.n !== before
    const said = fresh ? st.banner.text : ''
    if (said.includes('房租')) return d > 0 ? ['收到房租', 'Rent received'] : ['付房租', 'Rent paid']
    if (a !== 'roll' && DOING[a]) return DOING[a] // short names fit the narrow TV box
    return said ? [said, st.banner.en || said] : DOING[a] || ['结算', 'Settled']
  }, fn)
}
export function handle(st, pid, m, ctx) { return tracked(st, m.a, () => step(st, pid, m, ctx)) }
function step(st, pid, m, ctx) {
  const p = cur(st), isCur = pid === p
  const ph = st.phase
  if (m.a === 'emote') { if (st.order.includes(pid)) { st.emote = { pid, k: String(m.k).slice(0, 12), n: ++st.en } } return null }
  if (m.a === 'next' && ctx.isHost) { onTimer(st, 'tm', ctx); return null }
  if (m.a === 'bid' && ph === 'auction') {
    const amt = Math.floor(Number(m.amt))
    if (!st.alive[pid] || !(amt > st.auction.bid) || amt > st.cash[pid]) return 'bad bid'
    st.auction.bid = amt; st.auction.by = pid
    const left = st.deadline - Date.now(); if (left < 4000) arm(st, 4000, ctx)
    return null
  }
  if (ph === 'debt' && st.debt && pid === st.debt.pid) {
    if (m.a === 'mortgage') { const ti = Number(m.tile); const pr = st.props[ti]; if (!pr || pr.o !== pid || pr.mort) return 'bad'; st.cash[pid] += mortValue(st, ti); st.props[ti] = { ...pr, lv: 0, mort: true }; if (st.cash[pid] >= st.debt.amt) settle(st, ctx); return null }
    if (m.a === 'settle' && st.cash[pid] >= st.debt.amt) { settle(st, ctx); return null }
    if (m.a === 'giveup') { const d = st.debt; bankrupt(st, d.pid, d.to, ctx); after(st, ctx); return null }
    return null
  }
  if (m.a === 'redeem' && isCur && ph === 'roll') { const ti = Number(m.tile), pr = st.props[ti]; if (pr && pr.o === pid && pr.mort && st.cash[pid] >= redeemCost(ti)) { st.cash[pid] -= redeemCost(ti); st.props[ti] = { ...pr, mort: false } } return null }
  if (!isCur) return null
  if (ph === 'roll' && m.a === 'roll') { roll(st, ctx); return null }
  if (ph === 'jail') {
    if (m.a === 'bail' && st.cash[pid] >= BAIL) { st.cash[pid] -= BAIL; st.pot += BAIL; st.jailed[pid] = false; roll(st, ctx) } else if (m.a === 'rest') { st.jailed[pid] = false; banner(st, '😴', '歇了一回合', 'Rested for a turn'); after(st, ctx); st.doubles = 0 }
    return null
  }
  if (ph === 'buy') {
    const t = TILES[st.pos[p]]
    if (m.a === 'buy' && st.cash[p] >= t.price) { st.cash[p] -= t.price; st.props[t.i] = { o: p, lv: 0, mort: false }; banner(st, '🏷️', `购入「${t.zh}」`, `Bought ${t.en}`, 'good'); after(st, ctx) }
    else if (m.a === 'skip') { st.auction = { tile: t.i, bid: 0, by: null }; st.phase = 'auction'; arm(st, MS.auction, ctx) }
    return null
  }
  if (ph === 'upgrade') {
    const t = TILES[st.pos[p]], pr = st.props[t.i]
    if (m.a === 'upgrade' && st.cash[p] >= upCost(t) && pr.lv < 3) { st.cash[p] -= upCost(t); pr.lv++; banner(st, '🏯', `「${t.zh}」升级为 ${LV_NAME[pr.lv]}`, `${t.en} is now a ${LV_EN[pr.lv]}`, 'good'); after(st, ctx) }
    else if (m.a === 'noup') after(st, ctx)
    return null
  }
  return null
}
export function onTimer(st, n, ctx) { return tracked(st, st.phase === 'buy' ? 'buy' : st.phase === 'auction' ? 'bid' : 'roll', () => tick(st, n, ctx)) }
function tick(st, n, ctx) {
  switch (st.phase) {
    case 'roll': if (st.jailed[cur(st)]) break; roll(st, ctx); break
    case 'jail': { const p = cur(st); st.jailed[p] = false; after(st, ctx); st.doubles = 0; break }
    case 'moving': if (st.jailed[cur(st)] && st.pos[cur(st)] === 10) { after(st, ctx); break } land(st, ctx, st.depth || 0); break
    case 'buy': { const t = TILES[st.pos[cur(st)]]; st.auction = { tile: t.i, bid: 0, by: null }; st.phase = 'auction'; arm(st, MS.auction, ctx); break }
    case 'upgrade': after(st, ctx); break
    case 'auction': endAuction(st, ctx); break
    case 'debt': autoDebt(st, ctx); break
    case 'after': advance(st, ctx); break
  }
}
export const pub = (st) => ({ ...st, nw: Object.fromEntries(st.order.map((i) => [i, netWorth(st, i)])) })
export const priv = (st, pid) => (st.order.includes(pid) ? { mine: owned(st, pid) } : null)
