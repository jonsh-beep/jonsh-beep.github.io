// 影阁夜宴: secret houses, a two-pick draft, then spies, mystics, tricksters and assassins act in that order.
import { shuffle, rand, pickOne, isIdx, nextIn, arm, tell, hostSkip } from '../six'

export const defaults = { target: 10 }
export const PHASES = ['spy', 'mystic', 'trickster', 'assassin']
export const NAMES = { spy: ['密探', 'Spy'], mystic: ['通灵师', 'Mystic'], trickster: ['诈术师', 'Trickster'], assassin: ['刺客', 'Assassin'], guard: ['护卫', 'Guard'], martyr: ['殉道者', 'Martyr'] }
export const HOUSES = { lotus: ['莲花阁', 'Lotus'], crane: ['鹤鸣阁', 'Crane'], ronin: ['浪人', 'Ronin'] }
const PATTERN = ['assassin', 'spy', 'mystic', 'trickster', 'assassin', 'spy', 'guard', 'mystic', 'trickster', 'assassin', 'martyr']
const T = { draft: 35000, act: 25000, result: 16000 }

export function create(ids, { target = 10 } = {}, ctx) {
  if (ids.length < 4 || ids.length > 11) return { error: '影阁夜宴需要 4-11 人 / Needs 4-11 players' }
  const st = { order: ids.slice(), scores: Object.fromEntries(ids.map((p) => [p, 0])), target: [8, 10, 15].includes(target) ? target : 10, round: 0, seq: 0, events: [] }
  startRound(st, ctx)
  return st
}

function startRound(st, ctx) {
  const ids = st.order, n = ids.length, half = Math.floor(n / 2)
  const houses = shuffle([
    ...Array.from({ length: half }, (_, i) => ({ f: 'lotus', r: i + 1 })),
    ...Array.from({ length: half }, (_, i) => ({ f: 'crane', r: i + 1 })),
    ...(n % 2 ? [{ f: 'ronin', r: 0 }] : []),
  ])
  const deck = shuffle(Array.from({ length: n * 3 }, (_, i) => PATTERN[i % PATTERN.length]))
  st.round++
  st.role = Object.fromEntries(ids.map((p, i) => [p, houses[i]]))
  st.hand = Object.fromEntries(ids.map((p, i) => [p, deck.slice(i * 3, i * 3 + 3)]))
  st.cards = Object.fromEntries(ids.map((p) => [p, []]))
  st.alive = Object.fromEntries(ids.map((p) => [p, true]))
  st.intel = Object.fromEntries(ids.map((p) => [p, []]))
  st.revealed = {}; st.picked = {}; st.pick = 1; st.act = null; st.result = null; st.phase = 'draft'
  tell(st, `第${st.round}回合，请各自挑选忍者牌。`, `Round ${st.round}. Draft your ninja cards.`, { voice: true })
  arm(st, ctx, T.draft)
}

function advanceDraft(st, ctx) {
  const ids = st.order
  for (const p of ids) st.cards[p].push(...st.hand[p].splice(st.picked[p], 1))
  st.picked = {}
  if (st.pick === 1) {
    const old = st.hand
    st.hand = Object.fromEntries(ids.map((p) => [p, old[nextIn(ids, p, -1)]])) // pass left
    st.pick = 2
    tell(st, '把牌传给左边，再挑一张。', 'Pass left and pick one more.', { voice: true })
    arm(st, ctx, T.draft)
    return
  }
  st.hand = Object.fromEntries(ids.map((p) => [p, []]))
  st.stage = -1; st.queue = []
  nextActor(st, ctx)
}

function nextActor(st, ctx) {
  for (;;) {
    if (!st.queue.length) {
      st.stage++
      if (st.stage >= PHASES.length) return endRound(st, ctx)
      const type = PHASES[st.stage]
      st.queue = st.order.flatMap((p) => (st.alive[p] ? st.cards[p].filter((c) => c === type).map(() => p) : []))
      if (st.queue.length) tell(st, `${NAMES[type][0]}，请行动。`, `${NAMES[type][1]}, make your move.`, { voice: true })
      continue
    }
    const pid = st.queue.shift(), type = PHASES[st.stage]
    if (!st.alive[pid] || !st.cards[pid].includes(type)) continue
    st.phase = 'act'; st.act = { pid, type }
    arm(st, ctx, T.act)
    return
  }
}

const swapHouses = (st, a, b) => {
  ;[st.role[a], st.role[b]] = [st.role[b], st.role[a]]
  const ra = st.revealed[a], rb = st.revealed[b]
  if (rb) st.revealed[a] = true; else delete st.revealed[a]
  if (ra) st.revealed[b] = true; else delete st.revealed[b]
}

function doAct(st, pid, msg, ctx) {
  const { type } = st.act, { to, to2, mode } = msg
  const living = (x) => typeof x === 'string' && st.order.includes(x) && st.alive[x]
  const other = (x) => living(x) && x !== pid
  if (type === 'spy') {
    if (!other(to)) return '请选择一名其他玩家 / Pick another player'
    st.intel[pid].push({ who: to, ...st.role[to] })
    tell(st, '{a}暗中查看了{b}。', '{a} spied on {b}.', { a: pid, b: to })
  } else if (type === 'mystic' && mode === 'peek') {
    if (!other(to)) return '请选择一名其他玩家 / Pick another player'
    st.intel[pid].push({ who: to, ...st.role[to], card: st.cards[to].length ? pickOne(st.cards[to]) : null })
    tell(st, '{a}对{b}通灵窥探。', '{a} read {b}.', { a: pid, b: to })
  } else if ((type === 'mystic' || type === 'trickster') && mode === 'swap') {
    if (!living(to) || !living(to2) || to === to2) return '请选择两名不同的玩家 / Pick two players'
    swapHouses(st, to, to2)
    tell(st, '{a}和{b}的阵营被调换了！', '{a} and {b} had their houses swapped!', { a: to, b: to2, voice: true })
  } else if (type === 'trickster' && mode === 'reveal') {
    if (!other(to)) return '请选择一名其他玩家 / Pick another player'
    st.revealed[to] = true
    tell(st, '{a}的身份曝光了！', "{a}'s house is exposed!", { a: to, voice: true })
  } else if (type === 'trickster' && mode === 'steal') {
    if (!other(to) || !st.cards[to].length) return '对方没有牌可偷 / Nothing to steal'
    const [card] = st.cards[to].splice(rand(st.cards[to].length), 1)
    st.cards[pid].push(card)
    tell(st, '{a}偷走了{b}的一张牌。', '{a} stole a card from {b}.', { a: pid, b: to })
  } else if (type === 'assassin') {
    if (!other(to)) return '请选择一名其他玩家 / Pick another player'
    const guard = st.cards[to].indexOf('guard')
    if (guard >= 0) {
      st.cards[to].splice(guard, 1)
      tell(st, '{b}的护卫挡下了这一击！', "{b}'s guard blocked the strike!", { a: pid, b: to, voice: true })
    } else {
      st.alive[to] = false; st.revealed[to] = true
      tell(st, '{a}被刺杀了！', '{a} has been assassinated!', { a: to, voice: true })
      if (st.cards[to].includes('martyr')) { st.scores[to] += 1; tell(st, '{a}是殉道者，获得一点荣誉。', '{a} was a martyr: +1 honor.', { a: to }) }
      st.cards[to] = []
    }
  } else return '无效操作 / Invalid action'
  spend(st, pid, type)
  nextActor(st, ctx)
  return null
}

const spend = (st, pid, type) => { const i = st.cards[pid].indexOf(type); if (i >= 0) st.cards[pid].splice(i, 1) }

// the house whose best surviving rank is lower wins; equal bests fall through to the next survivor
export function houseWinner(role, alive, order) {
  const ranks = (f) => order.filter((p) => alive[p] && role[p].f === f).map((p) => role[p].r).sort((a, b) => a - b)
  const a = ranks('lotus'), b = ranks('crane')
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? Infinity, y = b[i] ?? Infinity
    if (x !== y) return x < y ? 'lotus' : 'crane'
  }
  return null
}

function endRound(st, ctx) {
  const winner = houseWinner(st.role, st.alive, st.order), tokens = {}
  for (const p of st.order) {
    if (winner && st.role[p].f === winner) tokens[p] = 1 + rand(4)
    else if (st.role[p].f === 'ronin' && st.alive[p]) tokens[p] = 1
    if (tokens[p]) st.scores[p] += tokens[p]
  }
  st.result = { winner, tokens }
  st.phase = 'result'; st.act = null
  if (winner) tell(st, `${HOUSES[winner][0]}赢下了这一夜！`, `The ${HOUSES[winner][1]} house wins the night!`, { voice: true })
  else tell(st, '今夜无人胜出。', 'No house wins tonight.', { voice: true })
  arm(st, ctx, T.result)
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (msg?.a === 'pick') {
    if (st.phase !== 'draft' || st.picked[pid] != null || !isIdx(msg.i, st.hand[pid])) return '现在不能选牌 / Cannot pick now'
    st.picked[pid] = msg.i
    if (st.order.every((p) => st.picked[p] != null)) advanceDraft(st, ctx)
    return null
  }
  if (st.phase !== 'act' || st.act.pid !== pid) return '还没轮到你 / Not your turn'
  if (msg?.a === 'skip') { spend(st, pid, st.act.type); nextActor(st, ctx); return null }
  if (msg?.a === 'act') return doAct(st, pid, msg, ctx)
  return '无效操作 / Invalid action'
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'draft') { for (const p of st.order) if (st.picked[p] == null) st.picked[p] = rand(st.hand[p].length); advanceDraft(st, ctx) }
  else if (st.phase === 'act') { spend(st, st.act.pid, st.act.type); nextActor(st, ctx) }
  else if (st.phase === 'result') {
    if (st.order.some((p) => st.scores[p] >= st.target) || st.round >= 30) { st.phase = 'over'; arm(st, ctx, 0) }
    else startRound(st, ctx)
  }
}

export function pub(st) {
  const open = st.phase === 'result' || st.phase === 'over'
  return {
    phase: st.phase, round: st.round, target: st.target, order: st.order, scores: st.scores, alive: st.alive,
    revealed: Object.fromEntries(st.order.filter((p) => open || st.revealed[p]).map((p) => [p, st.role[p]])),
    picked: Object.keys(st.picked), pick: st.pick, act: st.act, result: st.result, events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { role: st.role[pid], hand: st.hand[pid], cards: st.cards[pid], intel: st.intel[pid], picked: st.picked[pid] ?? null, mine: st.phase === 'act' && st.act.pid === pid }
}

const WANT = ['assassin', 'guard', 'spy', 'trickster', 'mystic', 'martyr']
export function botMove(st, pid) {
  if (!st.order.includes(pid)) return null
  if (st.phase === 'draft') {
    if (st.picked[pid] != null) return null
    const best = WANT.find((c) => st.hand[pid].includes(c))
    return { a: 'pick', i: Math.max(0, st.hand[pid].indexOf(best)) }
  }
  if (st.phase !== 'act' || st.act.pid !== pid) return null
  const others = st.order.filter((p) => p !== pid && st.alive[p])
  if (!others.length) return { a: 'skip' }
  const { type } = st.act
  if (type === 'assassin') {
    const me = st.role[pid].f, foes = st.intel[pid].filter((x) => x.f !== me && x.f !== 'ronin' && st.alive[x.who]).map((x) => x.who)
    const friends = st.intel[pid].filter((x) => x.f === me).map((x) => x.who)
    const pool = others.filter((p) => !friends.includes(p))
    return { a: 'act', to: foes.length ? pickOne(foes) : pickOne(pool.length ? pool : others) }
  }
  if (type === 'spy') return { a: 'act', to: pickOne(others) }
  if (type === 'mystic') return { a: 'act', mode: 'peek', to: pickOne(others) }
  return { a: 'act', mode: 'reveal', to: pickOne(others) }
}
