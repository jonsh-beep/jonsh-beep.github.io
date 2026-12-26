// 七灵奇观：大匠: everyone draws one card at once; materials raise your five-stage wonder. First finished wonder ends the game.
import { shuffle, rand, arm, tell, hostSkip } from '../six'

export const defaults = {}
export const MAX_ROUNDS = 60
export const WAR_POINTS = 3
export const MATS = ['wood', 'stone', 'brick', 'glass', 'paper']
export const SCIENCE = ['compass', 'gear', 'scroll']
export const SOURCES = ['left', 'mid', 'right']
export const CARDS = {
  wood: { zh: '木材', en: 'Wood', type: 'mat' },
  stone: { zh: '石料', en: 'Stone', type: 'mat' },
  brick: { zh: '砖瓦', en: 'Brick', type: 'mat' },
  glass: { zh: '琉璃', en: 'Glass', type: 'mat' },
  paper: { zh: '纸张', en: 'Paper', type: 'mat' },
  gold: { zh: '金币', en: 'Gold', type: 'mat' },
  compass: { zh: '罗盘', en: 'Compass', type: 'sci' },
  gear: { zh: '机关', en: 'Gear', type: 'sci' },
  scroll: { zh: '书卷', en: 'Scroll', type: 'sci' },
  mil0: { zh: '护盾', en: 'Shield', type: 'war', horns: 0 },
  mil1: { zh: '护盾·号角', en: 'Shield + horn', type: 'war', horns: 1 },
  mil2: { zh: '护盾·双号角', en: 'Shield + 2 horns', type: 'war', horns: 2 },
}
// every wonder is raised with the same five steps
export const STAGES = [
  { kind: 'diff', n: 2, vp: 3 },
  { kind: 'same', n: 2, vp: 4 },
  { kind: 'diff', n: 3, vp: 5 },
  { kind: 'same', n: 3, vp: 6 },
  { kind: 'diff', n: 4, vp: 8 },
]
export const WONDERS = {
  whale: { zh: '云鲸灯塔', en: 'Cloudwhale Beacon', color: '#7fb8d8' },
  archive: { zh: '万竹书阁', en: 'Bamboo Archive', color: '#9cc77f' },
  bridge: { zh: '月潮石桥', en: 'Moontide Bridge', color: '#b7aee0' },
  bell: { zh: '百灵钟楼', en: 'Songbird Belfry', color: '#f0bd5e' },
  stair: { zh: '灵木天梯', en: 'Spiritwood Stair', color: '#c99a6b' },
  lotus: { zh: '琉璃莲台', en: 'Glass Lotus Terrace', color: '#f2a0ae' },
  tortoise: { zh: '玄龟城门', en: 'Tortoise Gate', color: '#6fb3a0' },
}
// progress tokens
export const TOKENS = {
  chart: { zh: '星图', en: 'Star Chart', vp: 4, how: ['2 个罗盘', '2 compasses'], what: ['+4 分', '+4 points'], icon: 'compass' },
  automaton: { zh: '机关匠', en: 'Automaton', vp: 0, how: ['2 个机关', '2 gears'], what: ['每阶段少需 1 张材料', 'every stage needs 1 card less'], icon: 'gear' },
  manual: { zh: '兵书', en: 'War Manual', vp: 0, how: ['2 个书卷', '2 scrolls'], what: ['永久 +2 护盾', '+2 shields forever'], icon: 'scroll' },
  insight: { zh: '大成', en: 'Grand Insight', vp: 8, how: ['3 种各 1', 'one of each'], what: ['+8 分', '+8 points'], icon: 'laurel' },
}
const PAIR_TOKEN = { compass: 'chart', gear: 'automaton', scroll: 'manual' }
const T = { pick: 30000, show: 4000, war: 7000 }

const DECK = { wood: 3, stone: 3, brick: 3, glass: 3, paper: 3, gold: 3, compass: 2, gear: 2, scroll: 2, mil0: 2, mil1: 3, mil2: 1 }
export const newDeck = () => shuffle(Object.entries(DECK).flatMap(([k, n]) => Array(n).fill(k)))

// seat i shares deck i with the player on the right and deck i-1 with the player on the left
export function deckOf(order, pid, from) {
  const i = order.indexOf(pid), n = order.length
  return from === 'left' ? (i - 1 + n) % n : i
}
export const neighbours = (order, pid) => {
  const i = order.indexOf(pid), n = order.length
  return [order[(i - 1 + n) % n], order[(i + 1) % n]]
}

export const shieldsOf = (me) => me.shields + 2 * me.tokens.filter((k) => k === 'manual').length
export const freeOf = (me) => me.tokens.filter((k) => k === 'automaton').length
export function scoreOf(me) {
  const stage = STAGES.slice(0, me.stage).reduce((s, x) => s + x.vp, 0)
  const token = me.tokens.reduce((s, k) => s + TOKENS[k].vp, 0)
  return { stage, token, war: me.war, total: stage + token + me.war }
}

// which cards would pay the current stage: { spend: {kind: count} } or null. Gold and automatons fill gaps.
export function payment(me, stage = STAGES[me.stage]) {
  if (!stage) return null
  const held = MATS.filter((r) => me.mat[r] > 0).sort((a, b) => me.mat[b] - me.mat[a])
  const spend = {}
  let got = 0
  const need = Math.max(0, stage.n - freeOf(me)) // what an automaton covers is never taken from the hand
  if (stage.kind === 'diff') held.slice(0, need).forEach((r) => { spend[r] = 1; got++ })
  else if (held.length) { got = Math.min(need, me.mat[held[0]]); if (got) spend[held[0]] = got }
  const gold = need - got
  if (gold > me.mat.gold) return null
  if (gold) spend.gold = gold
  return { spend }
}
// cards still missing for the current stage
export function missing(me, stage = STAGES[me.stage]) {
  if (!stage) return 0
  const have = MATS.map((r) => me.mat[r])
  const got = stage.kind === 'diff' ? Math.min(stage.n, have.filter((x) => x > 0).length) : Math.min(stage.n, Math.max(...have))
  return Math.max(0, stage.n - got - me.mat.gold - freeOf(me))
}

export function create(ids, _settings, ctx) {
  if (ids.length < 2 || ids.length > 7) return { error: '七灵奇观需要 2-7 人 / Needs 2-7 players' }
  const wonders = shuffle(Object.keys(WONDERS))
  const st = {
    order: ids.slice(),
    p: Object.fromEntries(ids.map((id, i) => [id, { wonder: wonders[i], stage: 0, mat: { wood: 0, stone: 0, brick: 0, glass: 0, paper: 0, gold: 0 }, sci: { compass: 0, gear: 0, scroll: 0 }, shields: 0, tokens: [], war: 0 }])),
    decks: ids.map(() => newDeck()), mid: newDeck(),
    horns: 0, hornMax: Math.max(3, ids.length), war: null,
    round: 1, phase: 'pick', picks: {}, last: {}, seq: 0, events: [],
  }
  tell(st, '大匠们开工了！最先建成五阶段奇观，游戏结束。', 'Architects, start building! The first finished wonder ends the game.', { voice: true })
  arm(st, ctx, T.pick)
  return st
}

function draw(st, pile) {
  const card = pile.shift()
  if (!pile.length) pile.push(...newDeck())
  return card
}

// play a freshly drawn card at once
export function play(st, pid, card) {
  const me = st.p[pid], info = CARDS[card], out = { card, built: null, token: null }
  if (info.type === 'mat') me.mat[card]++
  else if (info.type === 'war') { me.shields++; st.horns += info.horns }
  else {
    me.sci[card]++
    let token = null
    if (me.sci[card] >= 2) { me.sci[card] -= 2; token = PAIR_TOKEN[card] }
    else if (SCIENCE.every((k) => me.sci[k] > 0)) { SCIENCE.forEach((k) => me.sci[k]--); token = 'insight' }
    if (token) {
      me.tokens.push(token); out.token = token
      tell(st, `{a}研究出「${TOKENS[token].zh}」：${TOKENS[token].what[0]}`, `{a} earns the ${TOKENS[token].en}: ${TOKENS[token].what[1]}`, { a: pid })
    }
  }
  // at most one stage per turn
  const pay = payment(me)
  if (pay) {
    Object.entries(pay.spend).forEach(([r, n]) => { me.mat[r] -= n })
    me.stage++
    out.built = me.stage
    const w = WONDERS[me.wonder]
    tell(st, `{a}的${w.zh}建到第 ${me.stage} 阶段！`, `{a} raises stage ${me.stage} of the ${w.en}!`, { a: pid, voice: me.stage >= 3 })
  }
  return out
}

export function fight(st) {
  const shields = Object.fromEntries(st.order.map((id) => [id, shieldsOf(st.p[id])]))
  const gain = Object.fromEntries(st.order.map((id) => [id, neighbours(st.order, id).filter((o) => shields[id] > shields[o]).length * WAR_POINTS]))
  st.order.forEach((id) => { st.p[id].war += gain[id]; st.p[id].shields = 0 })
  st.horns = 0
  st.war = { round: st.round, shields, gain }
  tell(st, '号角齐鸣，开战！比邻居多护盾者得分。', 'The horns sound: war! Out-shield a neighbour to score.', { voice: true })
}

function finish(st, ctx) {
  st.phase = 'over'
  const key = (id) => [scoreOf(st.p[id]).total, st.p[id].stage, shieldsOf(st.p[id])]
  st.winner = st.order.slice().sort((a, b) => { const x = key(a), y = key(b); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] })[0]
  arm(st, ctx, 0)
  tell(st, `{a}以${scoreOf(st.p[st.winner]).total}分夺得大匠之名！`, `{a} is the master architect with ${scoreOf(st.p[st.winner]).total} points!`, { a: st.winner, voice: true })
}

function resolve(st, ctx) {
  const n = st.order.length, first = (st.round - 1) % n
  const seen = st.decks.map((d) => d[0]), taken = new Set()
  st.last = {}
  for (let k = 0; k < n; k++) {
    const pid = st.order[(first + k) % n], from = st.picks[pid]
    let card, bumped = false
    if (from === 'mid') card = draw(st, st.mid)
    else {
      const i = deckOf(st.order, pid, from)
      bumped = taken.has(i)
      taken.add(i)
      card = draw(st, st.decks[i])
    }
    st.last[pid] = { ...play(st, pid, card), from, bumped, wanted: bumped ? seen[deckOf(st.order, pid, from)] : null }
  }
  st.picks = {}
  const war = st.horns >= st.hornMax
  if (war) fight(st)
  // the round is always resolved in full before a finished wonder ends the game
  if (st.order.some((id) => st.p[id].stage >= STAGES.length) || st.round >= MAX_ROUNDS) return finish(st, ctx)
  st.phase = 'show'
  arm(st, ctx, war ? T.war : T.show)
}

function nextRound(st, ctx) {
  st.round++
  st.phase = 'pick'
  arm(st, ctx, T.pick)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (st.phase !== 'pick') return '现在不能选牌 / Not choosing now'
  if (msg?.a !== 'pick' || !SOURCES.includes(msg.from)) return '无效操作 / Invalid action'
  if (st.picks[pid]) return '你已经选过了 / Already chosen'
  st.picks[pid] = msg.from
  if (st.order.every((id) => st.picks[id])) resolve(st, ctx)
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'show') return nextRound(st, ctx)
  if (st.phase !== 'pick') return
  for (const id of st.order) if (!st.picks[id]) st.picks[id] = choose(st, id)
  resolve(st, ctx)
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, round: st.round, p: st.p,
    tops: st.decks.map((d) => d[0]), done: Object.keys(st.picks),
    horns: st.horns, hornMax: st.hornMax, war: st.war, last: st.last, winner: st.winner ?? null,
    scores: Object.fromEntries(st.order.map((id) => [id, scoreOf(st.p[id]).total])), events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { pick: st.picks[pid] ?? null, can: st.phase === 'pick' && !st.picks[pid] }
}

// how much a visible card is worth to this player right now
function appeal(st, pid, card) {
  const me = st.p[pid], info = CARDS[card]
  if (info.type === 'mat') {
    if (card === 'gold') return missing(me) ? 11 : 6
    const better = missing({ ...me, mat: { ...me.mat, [card]: me.mat[card] + 1 } }) < missing(me)
    return better ? 10 : me.mat[card] ? 2 : 4
  }
  if (info.type === 'sci') return me.sci[card] || SCIENCE.filter((k) => me.sci[k]).length === 2 ? 9 : 5
  const mine = shieldsOf(me), behind = neighbours(st.order, pid).filter((o) => shieldsOf(st.p[o]) >= mine).length
  const soon = st.horns + info.horns >= st.hornMax
  return 2 + behind * (soon ? 4 : 1.5)
}

function choose(st, pid) {
  const value = (from) => (from === 'mid' ? 6 : appeal(st, pid, st.decks[deckOf(st.order, pid, from)][0])) + rand(300) / 100
  return SOURCES.map((from) => [from, value(from)]).sort((a, b) => b[1] - a[1])[0][0]
}

export function botMove(st, pid) {
  if (st.phase !== 'pick' || !st.order.includes(pid) || st.picks[pid]) return null
  return { a: 'pick', from: choose(st, pid) }
}
