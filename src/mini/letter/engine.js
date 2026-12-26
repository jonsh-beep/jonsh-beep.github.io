// 妖灵密信 (Spirit Letter): a tiny deduction game. Cards are just their value 1–8; deck[0] is the top card.
import { shuffle } from '../../poker/engine'

export const ROLES = {
  1: { zh: '铃铛精', en: 'Bell Sprite', tip: ['猜一位对手的身份（不能猜 1），猜中则对方出局', 'Guess a rival’s role (not 1). Right: they are out'] },
  2: { zh: '萤火', en: 'Firefly', tip: ['偷看一位对手的牌', 'Peek at a rival’s card'] },
  3: { zh: '石敢当', en: 'Stone Guard', tip: ['和一位对手比大小，小的出局', 'Compare with a rival: the lower card is out'] },
  4: { zh: '荷叶仙', en: 'Lotus Fairy', tip: ['保护自己，直到你下次回合', 'You are protected until your next turn'] },
  5: { zh: '风狸', en: 'Gale Fox', tip: ['让任意一人（可选自己）弃牌重抽', 'Anyone (you too) discards and draws again'] },
  6: { zh: '镜妖', en: 'Mirror Imp', tip: ['和一位对手交换手牌', 'Swap hands with a rival'] },
  7: { zh: '月姬', en: 'Moon Maiden', tip: ['手上同时有 5 或 6 时必须打出她', 'You must play her if you also hold a 5 or 6'] },
  8: { zh: '灵主', en: 'Spirit Heart', tip: ['一旦被弃掉（或打出）就出局', 'If it is discarded or played, you are out'] },
}
export const VALUES = [1, 2, 3, 4, 5, 6, 7, 8]
// copies of each value; 5–6 players use a bigger deck
export const copies = (n) => (n <= 4 ? [5, 2, 2, 2, 2, 1, 1, 1] : [7, 3, 3, 3, 3, 1, 1, 1])
export const autoTarget = (n) => ({ 2: 5, 3: 4 }[n] || 3)
export const defaults = { target: 0 }
const T = { play: 45000, result: 12000 }

const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const note = (st, pid, extra) => { st.notes[pid] = { seq: st.seq, ...extra } }
const rand = (n) => Math.floor(Math.random() * n)

export function create(ids, { target = 0 } = {}, ctx) {
  const st = {
    order: ids.slice(), scores: Object.fromEntries(ids.map((p) => [p, 0])), target: [3, 4, 5, 7].includes(target) ? target : autoTarget(ids.length),
    round: 1, starter: ids[rand(ids.length)], seq: 0, events: [],
  }
  deal(st, ctx)
  return st
}

export function deal(st, ctx, cards) {
  const n = st.order.length
  const deck = cards ? cards.slice() : shuffle(copies(n).flatMap((c, i) => Array(c).fill(i + 1)))
  st.burn = deck.shift()
  st.faceUp = n === 2 ? deck.splice(0, 3) : []
  st.hands = Object.fromEntries(st.order.map((p) => [p, [deck.shift()]]))
  st.deck = deck
  st.discards = Object.fromEntries(st.order.map((p) => [p, []]))
  Object.assign(st, { out: {}, safe: {}, notes: {}, result: null, phase: 'play' })
  log(st, 'deal', null, { round: st.round })
  begin(st, st.starter, ctx)
}

function begin(st, pid, ctx) {
  st.turn = pid
  delete st.safe[pid]
  st.hands[pid].push(st.deck.shift())
  arm(st, ctx, T.play)
}

// who the given card may be aimed at
export function targets(st, pid, v) {
  const others = st.order.filter((p) => p !== pid && !st.out[p] && !st.safe[p])
  if (v === 5) return [...others, pid]
  return [1, 2, 3, 6].includes(v) ? others : []
}
export const mustSeven = (hand) => hand.includes(7) && (hand.includes(5) || hand.includes(6))

function knockOut(st, pid) {
  st.out[pid] = true
  st.discards[pid].push(...st.hands[pid])
  st.hands[pid] = []
  delete st.safe[pid]; delete st.notes[pid]
  log(st, 'out', pid)
}

function play(st, pid, v, to, guess, ctx) {
  st.hands[pid].splice(st.hands[pid].indexOf(v), 1)
  st.discards[pid].push(v)
  log(st, 'play', pid, { v, to, ...(v === 1 && to ? { guess } : {}) })
  if (v === 4) st.safe[pid] = true
  else if (v === 8) knockOut(st, pid)
  else if (to) {
    if (v === 1) {
      if (st.hands[to][0] === guess) { log(st, 'hit', pid, { to }); knockOut(st, to) } else log(st, 'miss', pid, { to })
    } else if (v === 2) note(st, pid, { t: 'peek', who: to, v: st.hands[to][0] })
    else if (v === 3) {
      const mine = st.hands[pid][0], theirs = st.hands[to][0]
      note(st, pid, { t: 'duel', who: to, mine, v: theirs })
      note(st, to, { t: 'duel', who: pid, mine: theirs, v: mine })
      if (mine === theirs) log(st, 'tie', pid, { to })
      else knockOut(st, mine > theirs ? to : pid)
    } else if (v === 5) {
      const c = st.hands[to].shift()
      st.discards[to].push(c)
      log(st, 'drop', to, { v: c })
      if (c === 8) knockOut(st, to)
      else if (st.deck.length) st.hands[to].push(st.deck.shift())
      else { st.hands[to].push(st.burn); st.burn = null }
      delete st.notes[to]
    } else if (v === 6) {
      ;[st.hands[pid], st.hands[to]] = [st.hands[to], st.hands[pid]]
      note(st, pid, { t: 'swap', who: to, mine: st.hands[to][0], v: st.hands[pid][0] })
      note(st, to, { t: 'swap', who: pid, mine: st.hands[pid][0], v: st.hands[to][0] })
    }
  }
  const left = st.order.filter((p) => !st.out[p])
  if (left.length <= 1 || !st.deck.length) return endRound(st, ctx)
  const i = st.order.indexOf(pid), n = st.order.length
  for (let k = 1; k <= n; k++) { const p = st.order[(i + k) % n]; if (!st.out[p]) return begin(st, p, ctx) }
}

const sum = (a) => a.reduce((s, x) => s + x, 0)
function endRound(st, ctx) {
  const left = st.order.filter((p) => !st.out[p])
  const rank = (p) => [st.hands[p][0], sum(st.discards[p])]
  const best = left.map(rank).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]
  const winners = left.filter((p) => rank(p)[0] === best[0] && rank(p)[1] === best[1])
  winners.forEach((p) => { st.scores[p]++ })
  st.result = { winners, last: left.length === 1, hands: Object.fromEntries(left.map((p) => [p, st.hands[p][0]])) }
  st.starter = winners[0]
  st.turn = null
  log(st, 'round', winners[0])
  // the match ends once one player alone leads at or past the target
  const top = Math.max(...st.order.map((p) => st.scores[p]))
  const leaders = st.order.filter((p) => st.scores[p] === top)
  if (top >= st.target && leaders.length === 1) {
    st.phase = 'over'
    st.result.champ = leaders[0] // a shared last round still has only one match winner
    log(st, 'win', leaders[0])
    arm(st, ctx, null)
  } else {
    st.phase = 'result'
    arm(st, ctx, T.result)
  }
}

function nextRound(st, ctx) { st.round++; deal(st, ctx) }

// the clock ran out (or the host skipped): play the lower card at someone random
function auto(st, ctx) {
  if (st.phase === 'result') return nextRound(st, ctx)
  if (st.phase !== 'play') return
  const pid = st.turn, hand = st.hands[pid]
  const v = mustSeven(hand) ? 7 : Math.min(...hand)
  const all = targets(st, pid, v), rivals = all.filter((p) => p !== pid)
  const pool = rivals.length ? rivals : all
  play(st, pid, v, pool.length ? pool[rand(pool.length)] : null, 2 + rand(7), ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (st.phase !== 'play' || a !== 'play') return null
  if (pid !== st.turn) return '还没轮到你 / not your turn'
  const v = msg.v, hand = st.hands[pid]
  if (!hand.includes(v)) return '你没有这张牌 / you do not have that card'
  if (v !== 7 && mustSeven(hand)) return '必须打出月姬 / you must play the Moon Maiden'
  const can = targets(st, pid, v)
  let to = null
  if (can.length) {
    if (!can.includes(msg.to)) return '选一个目标 / pick a player'
    to = msg.to
    if (v === 1 && !(Number.isInteger(msg.guess) && msg.guess >= 2 && msg.guess <= 8)) return '猜 2–8 / guess 2 to 8'
  }
  play(st, pid, v, to, msg.guess, ctx)
  return null
}

export function pub(st) {
  const open = st.phase !== 'play'
  return {
    phase: st.phase, order: st.order, scores: st.scores, target: st.target, round: st.round, turn: st.turn, deadline: st.deadline,
    deckCount: st.deck.length, faceUp: st.faceUp, discards: st.discards, out: st.out, safe: st.safe,
    result: open ? st.result : null, seq: st.seq, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const hand = st.hands[pid].slice()
  const mine = st.phase === 'play' && st.turn === pid
  return {
    hand, mine, out: !!st.out[pid], safe: !!st.safe[pid], must7: mine && mustSeven(hand),
    targets: mine ? Object.fromEntries(hand.map((v) => [v, targets(st, pid, v)])) : {},
    note: st.notes[pid] || null,
  }
}

// computer player: sees its own cards, its own notes and the face-up cards
export function botMove(st, pid) {
  if (st.phase !== 'play' || st.turn !== pid) return null
  const hand = st.hands[pid]
  const seen = [...hand, ...st.faceUp, ...st.order.flatMap((p) => st.discards[p])]
  const unseen = copies(st.order.length).map((c, i) => Math.max(0, c - seen.filter((x) => x === i + 1).length))
  const memo = st.notes[pid]
  const knows = (p) => (memo && memo.who === p && ['peek', 'swap', 'duel'].includes(memo.t) && !st.out[p] ? memo.v : null)
  const other = (v) => { const h = hand.slice(); h.splice(h.indexOf(v), 1); return h[0] }
  const score = (v) => {
    const rest = other(v), rivals = targets(st, pid, v).filter((p) => p !== pid)
    if (v === 8) return -100
    if (v === 4) return 6
    if (v === 1) return rivals.some((p) => knows(p) > 1) ? 20 : 5
    if (v === 2) return 4
    if (v === 3) return !rivals.length ? 2 : rivals.some((p) => knows(p) != null && knows(p) < rest) ? 15 : rest >= 5 ? 4.5 : -3
    if (v === 5) return !rivals.length ? (rest === 8 ? -99 : 0) : 3
    if (v === 6) return !rivals.length ? 2 : rest <= 3 ? 3.5 : -2
    return 1 // 7
  }
  const legal = mustSeven(hand) ? [7] : [...new Set(hand)]
  const v = legal.map((x) => [x, score(x) + Math.random()]).sort((a, b) => b[1] - a[1])[0][0]
  const msg = { a: 'play', v }
  const can = targets(st, pid, v)
  if (!can.length) return msg
  const rivals = can.filter((p) => p !== pid)
  const pool = rivals.length ? rivals : can
  const useful = pool.find((p) => (v === 1 ? knows(p) > 1 : v === 3 ? knows(p) != null && knows(p) < other(v) : false))
  msg.to = useful ?? pool[rand(pool.length)]
  if (v === 1) {
    if (knows(msg.to) > 1) msg.guess = knows(msg.to)
    else msg.guess = [2, 3, 4, 5, 6, 7, 8].map((g) => [g, unseen[g - 1] + Math.random() * 0.9]).sort((a, b) => b[1] - a[1])[0][0]
  }
  return msg
}
