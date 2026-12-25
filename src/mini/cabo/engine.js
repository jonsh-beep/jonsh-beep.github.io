// 组队开溜: four face-down cards each, keep your team's total low, shout "开溜!" when you dare.
import { shuffle, rand, pickOne, nextIn, arm, tell, hostSkip } from '../six'

export const defaults = { rounds: 3 }
export const COUNTS = [4, 6]
export const TEAMS = [['红队', 'Red', '#e8564b'], ['蓝队', 'Blue', '#3f7fd6'], ['绿队', 'Green', '#3f9d5a']]
const T = { peek: 5000, turn: 45000, drawn: 35000, power: 25000, reveal: 15000 }
export const PENALTY = 10
export const powerOf = (v) => (v === 7 || v === 8 ? 'own' : v === 9 || v === 10 ? 'other' : v === 11 || v === 12 ? 'swap' : null)

export function create(ids, { rounds = 3 } = {}, ctx) {
  if (!COUNTS.includes(ids.length)) return { error: '组队开溜需要 4 或 6 人 / Needs 4 or 6 players' }
  const teams = ids.length / 2 // pairs sit across from each other
  const team = Object.fromEntries(ids.map((p, i) => [p, i % teams]))
  const st = {
    order: ids.slice(), team, teams, rounds: [1, 3, 5].includes(rounds) ? rounds : 3, round: 0,
    wins: Array(teams).fill(0), totals: Array(teams).fill(0), scores: Object.fromEntries(ids.map((p) => [p, 0])), seq: 0, events: [],
  }
  startRound(st, ctx)
  return st
}

function deck52() {
  const values = [0, 0, 13, 13, ...Array.from({ length: 12 }, (_, i) => Array(4).fill(i + 1)).flat()]
  return shuffle(values).map((v, id) => ({ id, v }))
}

function startRound(st, ctx) {
  const deck = deck52()
  st.round++
  st.slots = Object.fromEntries(st.order.map((p) => [p, deck.splice(0, 4)]))
  st.discard = [deck.shift()]; st.deck = deck
  st.known = Object.fromEntries(st.order.map((p) => [p, Object.fromEntries([2, 3].map((i) => [st.slots[p][i].id, st.slots[p][i].v]))]))
  st.peek = {}; st.drawn = null; st.caller = null; st.left = []; st.turns = 0; st.marks = []; st.result = null
  st.turn = st.order[(st.round - 1) % st.order.length]
  st.phase = 'peek'
  tell(st, `第${st.round}局，记住你下面两张牌！`, `Round ${st.round}. Remember your two bottom cards!`, { voice: true })
  arm(st, ctx, T.peek)
}

const toTurn = (st, ctx) => { st.phase = 'turn'; st.drawn = null; arm(st, ctx, T.turn) }

function endTurn(st, ctx) {
  st.turns++
  if (st.caller) {
    if (!st.left.length) return showdown(st, ctx)
    st.turn = st.left.shift()
  } else {
    st.turn = nextIn(st.order, st.turn)
    if (st.turns >= 12 * st.order.length) return showdown(st, ctx) // nobody dares: flip anyway
  }
  toTurn(st, ctx)
}

export function teamSums(st) {
  return Array.from({ length: st.teams }, (_, k) => st.order.filter((p) => st.team[p] === k).reduce((s, p) => s + st.slots[p].reduce((a, c) => a + c.v, 0), 0))
}

export function settle(sums, callerTeam) {
  const total = sums.slice()
  const penalised = callerTeam != null && sums[callerTeam] > Math.min(...sums)
  if (penalised) total[callerTeam] += PENALTY
  const best = Math.min(...total)
  return { total, penalised, winners: total.map((v, k) => (v === best ? k : -1)).filter((k) => k >= 0) }
}

function showdown(st, ctx) {
  const sums = teamSums(st), r = settle(sums, st.caller ? st.team[st.caller] : null)
  r.winners.forEach((k) => { st.wins[k]++ })
  r.total.forEach((v, k) => { st.totals[k] += v })
  st.order.forEach((p) => { st.scores[p] = st.wins[st.team[p]] })
  st.result = { sums, ...r }
  st.phase = 'reveal'; st.drawn = null
  const names = r.winners.map((k) => TEAMS[k]).map((x) => x[0]).join('、')
  tell(st, `翻牌！${names}赢下这一局。`, `Flip! ${r.winners.map((k) => TEAMS[k][1]).join(' & ')} wins the round.`, { voice: true })
  arm(st, ctx, T.reveal)
}

export function matchWinner(st) {
  return st.wins.map((w, k) => k).sort((a, b) => st.wins[b] - st.wins[a] || st.totals[a] - st.totals[b])[0]
}

const slot = (st, pid, i) => (typeof pid === 'string' && st.slots[pid] && Number.isInteger(i) && i >= 0 && i < 4 ? st.slots[pid][i] : null)
const locked = (st, pid) => st.caller === pid

function refill(st) {
  if (st.deck.length) return
  const top = st.discard.pop()
  st.deck = shuffle(st.discard); st.discard = [top]
  st.known = Object.fromEntries(st.order.map((p) => [p, Object.fromEntries(Object.entries(st.known[p]).filter(([id]) => st.order.some((q) => st.slots[q].some((c) => c.id === Number(id)))))]))
}

function showPeek(st, pid, owner, i, ctx) {
  const c = st.slots[owner][i]
  st.known[pid][c.id] = c.v
  st.peek[pid] = { seq: (st.peek[pid]?.seq || 0) + 1, until: (ctx?.now || Date.now()) + 3500, pid: owner, i, v: c.v }
}

export function handle(st, pid, msg, ctx) {
  if (msg?.a === 'next') return hostSkip(st, ctx, onTimer)
  if (!st.order.includes(pid)) return '你不在本局中 / Not in this game'
  if (pid !== st.turn || !['turn', 'drawn', 'power'].includes(st.phase)) return '还没轮到你 / Not your turn'
  if (st.phase === 'turn') {
    if (msg?.a === 'call') {
      if (st.caller) return '已经有人开溜了 / Already called'
      st.caller = pid
      st.left = st.order.slice(1).map((_, k) => nextIn(st.order, pid, k + 1))
      tell(st, '{a}喊了开溜！其他人还有最后一回合。', '{a} calls Escape! Everyone else gets one last turn.', { a: pid, voice: true })
      endTurn(st, ctx)
      return null
    }
    if (msg?.a === 'draw' && (msg.from === 'deck' || msg.from === 'discard')) {
      if (msg.from === 'deck') refill(st)
      const card = msg.from === 'deck' ? st.deck.shift() : st.discard.pop()
      if (!card) return '没有牌了 / No card'
      st.drawn = { card, from: msg.from }
      st.known[pid][card.id] = card.v
      st.phase = 'drawn'
      arm(st, ctx, T.drawn)
      return null
    }
    return '无效操作 / Invalid action'
  }
  if (st.phase === 'drawn') {
    if (msg?.a === 'swap') {
      const old = slot(st, msg.pid, msg.i)
      if (!old || st.team[msg.pid] !== st.team[pid] || locked(st, msg.pid)) return '只能换自己或队友的牌 / Own or partner only'
      st.slots[msg.pid][msg.i] = st.drawn.card
      st.discard.push(old)
      st.marks = [{ pid: msg.pid, i: msg.i }]
      tell(st, '{a}换下了{b}的一张牌。', "{a} swapped one of {b}'s cards.", { a: pid, b: msg.pid })
      endTurn(st, ctx)
      return null
    }
    if (msg?.a === 'discard') {
      if (st.drawn.from !== 'deck') return '从弃牌堆拿的必须换掉一张 / Must swap a discard'
      const v = st.drawn.card.v
      st.discard.push(st.drawn.card); st.drawn = null; st.marks = []
      if (powerOf(v)) { st.phase = 'power'; st.power = powerOf(v); arm(st, ctx, T.power) } else endTurn(st, ctx)
      return null
    }
    return '无效操作 / Invalid action'
  }
  if (msg?.a === 'skip') { endTurn(st, ctx); return null }
  if (msg?.a !== 'power') return '无效操作 / Invalid action'
  const x = slot(st, msg.pid, msg.i)
  if (!x) return '请选一张牌 / Pick a card'
  if (st.power === 'own') {
    if (msg.pid !== pid) return '只能看自己的牌 / Your own card'
    showPeek(st, pid, msg.pid, msg.i, ctx)
    tell(st, '{a}偷看了自己的一张牌。', '{a} peeked at an own card.', { a: pid })
  } else if (st.power === 'other') {
    if (st.team[msg.pid] === st.team[pid]) return '只能看对手的牌 / Opponents only'
    showPeek(st, pid, msg.pid, msg.i, ctx)
    tell(st, '{a}偷看了{b}的一张牌。', "{a} spied on {b}'s card.", { a: pid, b: msg.pid })
  } else {
    const y = slot(st, msg.pid2, msg.i2)
    if (!y || y === x || locked(st, msg.pid) || locked(st, msg.pid2)) return '请选两张可交换的牌 / Pick two cards'
    st.slots[msg.pid][msg.i] = y; st.slots[msg.pid2][msg.i2] = x
    st.marks = [{ pid: msg.pid, i: msg.i }, { pid: msg.pid2, i: msg.i2 }]
    tell(st, '{a}和{b}的牌被对调了！', 'Cards of {a} and {b} were swapped!', { a: msg.pid, b: msg.pid2, voice: true })
  }
  endTurn(st, ctx)
  return null
}

export function onTimer(st, _name, ctx) {
  if (st.phase === 'peek') toTurn(st, ctx)
  else if (st.phase === 'turn') { refill(st); if (st.deck.length) st.discard.push(st.deck.shift()); endTurn(st, ctx) }
  else if (st.phase === 'drawn') {
    if (st.drawn.from === 'deck') st.discard.push(st.drawn.card)
    else { const i = rand(4), who = locked(st, st.turn) ? null : st.turn; if (who) { st.discard.push(st.slots[who][i]); st.slots[who][i] = st.drawn.card } }
    endTurn(st, ctx)
  } else if (st.phase === 'power') endTurn(st, ctx)
  else if (st.phase === 'reveal') {
    if (st.round >= st.rounds) { st.phase = 'over'; st.winner = matchWinner(st); arm(st, ctx, 0) }
    else startRound(st, ctx)
  }
}

export function pub(st) {
  const open = st.phase === 'reveal' || st.phase === 'over'
  return {
    phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, team: st.team, teams: st.teams, wins: st.wins, totals: st.totals, scores: st.scores,
    turn: st.turn, caller: st.caller, power: st.phase === 'power' ? st.power : null, from: st.drawn?.from || null,
    deckCount: st.deck.length, top: st.discard[st.discard.length - 1]?.v ?? null, marks: st.marks, result: st.result, winner: st.winner ?? null,
    cards: open ? Object.fromEntries(st.order.map((p) => [p, st.slots[p].map((c) => c.v)])) : null,
    events: st.events, deadline: st.deadline,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const seen = st.peek[pid]
  return {
    mine: st.turn === pid,
    drawn: st.turn === pid && st.drawn ? st.drawn.card.v : null,
    bottom: st.phase === 'peek' ? [st.slots[pid][2].v, st.slots[pid][3].v] : null,
    peek: seen && Date.now() < seen.until ? seen : null,
  }
}

// computer players only use what they have actually seen
export function botMove(st, pid) {
  if (st.turn !== pid || !['turn', 'drawn', 'power'].includes(st.phase)) return null
  const val = (p, i) => st.known[pid][st.slots[p][i].id] ?? 6.5
  const mates = st.order.filter((p) => st.team[p] === st.team[pid] && !locked(st, p))
  const foes = st.order.filter((p) => st.team[p] !== st.team[pid] && !locked(st, p))
  const own = mates.flatMap((p) => [0, 1, 2, 3].map((i) => ({ pid: p, i, v: val(p, i) })))
  const worst = own.slice().sort((a, b) => b.v - a.v)[0]
  if (st.phase === 'turn') {
    const estimate = st.order.filter((p) => st.team[p] === st.team[pid]).reduce((s, p) => s + [0, 1, 2, 3].reduce((a, i) => a + val(p, i), 0), 0)
    if (!st.caller && st.turns >= st.order.length && (estimate <= 30 || st.turns >= 6 * st.order.length)) return { a: 'call' }
    const top = st.discard[st.discard.length - 1]
    return { a: 'draw', from: top && top.v <= 3 && worst && worst.v > top.v + 2 ? 'discard' : 'deck' }
  }
  if (st.phase === 'drawn') {
    const { card, from } = st.drawn
    if (worst && (card.v < worst.v - 1 || from === 'discard')) return { a: 'swap', pid: worst.pid, i: worst.i }
    return { a: 'discard' }
  }
  if (st.power === 'own') {
    const i = [0, 1, 2, 3].find((k) => st.known[pid][st.slots[pid][k].id] === undefined)
    return { a: 'power', pid, i: i ?? 0 }
  }
  if (st.power === 'other') return foes.length ? { a: 'power', pid: pickOne(foes), i: rand(4) } : { a: 'skip' }
  return worst && worst.v >= 9 && foes.length ? { a: 'power', pid: worst.pid, i: worst.i, pid2: pickOne(foes), i2: rand(4) } : { a: 'skip' }
}
