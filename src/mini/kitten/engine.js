// 炸毛小黑 (Frazzled Cat): draw-and-survive. The TV host holds the whole state; deck[0] is the top card.
import { shuffle } from '../../poker/engine'

export const defaults = { hand: 4, wait: 5 }
export const SOLO = ['skip', 'attack', 'peek', 'shuffle'] // action cards that need no target
export const ACTIONS = [...SOLO, 'favor']
export const SNACKS = ['fish', 'yarn', 'bell', 'lantern', 'mooncake'] // only useful in pairs
export const COUNTS = { skip: 4, attack: 4, peek: 5, shuffle: 4, favor: 4, nope: 5, fish: 4, yarn: 4, bell: 4, lantern: 4, mooncake: 4 }
const T = { turn: 45000, favor: 20000, place: 25000 }

const count = (hand, k) => hand.filter((c) => c === k).length
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const log = (st, k, pid, extra) => { st.seq++; st.events = [...st.events.slice(-9), { seq: st.seq, k, pid, ...extra }] }
const note = (st, pid, t, k) => { st.notes[pid] = { seq: st.seq, t, k } }
const rand = (n) => Math.floor(Math.random() * n)
const take = (hand, k) => { hand.splice(hand.indexOf(k), 1) }

export function nextAlive(st, pid) {
  const n = st.order.length, i = st.order.indexOf(pid)
  for (let k = 1; k <= n; k++) { const p = st.order[(i + k) % n]; if (st.alive.includes(p)) return p }
  return pid
}

export function create(ids, { hand = 4, wait = 5 } = {}, ctx) {
  const n = ids.length
  const size = hand === 6 ? 6 : 4
  const cards = shuffle(Object.entries(COUNTS).flatMap(([k, c]) => Array(c).fill(k)))
  const hands = Object.fromEntries(ids.map((p) => [p, ['nip', ...cards.splice(0, size)]]))
  const nips = n === 2 ? 2 : Math.max(1, 6 - n)
  const st = {
    order: ids.slice(), scores: Object.fromEntries(ids.map((p) => [p, 0])), rules: { hand: size, wait: [3, 5, 8].includes(wait) ? wait : 5 },
    phase: 'turn', turn: ids[rand(n)], turns: 1, alive: ids.slice(), out: [], hands,
    deck: shuffle([...cards, ...Array(nips).fill('nip'), ...Array(n - 1).fill('boom')]),
    discard: [], peeks: {}, notes: {}, pending: null, favor: null, placing: null, winner: null, flash: null, seq: 0, events: [], deadline: null,
  }
  log(st, 'deal')
  arm(st, ctx, T.turn)
  return st
}

function toTurn(st, ctx) { st.phase = 'turn'; arm(st, ctx, T.turn) }

function endTurn(st, ctx) {
  st.turns--
  if (st.turns <= 0) { st.turn = nextAlive(st, st.turn); st.turns = 1 }
  toTurn(st, ctx)
}

function draw(st, pid, ctx) {
  const card = st.deck.shift()
  // whoever peeked still knows the cards that are left
  for (const p of Object.keys(st.peeks)) { st.peeks[p].shift(); if (!st.peeks[p].length) delete st.peeks[p] }
  if (card === 'boom') {
    if (st.hands[pid].includes('nip')) {
      take(st.hands[pid], 'nip'); st.discard.push('nip')
      st.phase = 'place'; st.placing = pid
      log(st, 'defuse', pid)
      st.flash = { seq: st.seq, pid, saved: true }
      arm(st, ctx, T.place)
    } else eliminate(st, pid, ctx)
    return
  }
  log(st, 'draw', pid)
  if (card) { st.hands[pid].push(card); note(st, pid, 'draw', card) }
  endTurn(st, ctx)
}

function eliminate(st, pid, ctx) {
  log(st, 'boom', pid)
  st.flash = { seq: st.seq, pid, saved: false }
  st.scores[pid] = st.out.length // finishing order: the later you go out, the higher
  st.out.push(pid)
  st.alive = st.alive.filter((p) => p !== pid)
  st.discard.push('boom')
  st.hands[pid] = []
  delete st.peeks[pid]; delete st.notes[pid]
  if (st.alive.length === 1) {
    st.winner = st.alive[0]
    st.scores[st.winner] = st.order.length - 1
    st.phase = 'over'; st.turn = null
    log(st, 'win', st.winner)
    arm(st, ctx, null)
    return
  }
  st.turn = nextAlive(st, pid); st.turns = 1
  toTurn(st, ctx)
}

function place(st, pid, pos, ctx) {
  st.deck.splice(pos, 0, 'boom')
  st.peeks = {}
  st.placing = null
  log(st, 'hide', pid)
  endTurn(st, ctx)
}

function openWindow(st, pid, kind, card, to, ctx) {
  st.pending = { by: pid, kind, card, to: to || null, nopes: 0, last: pid, passed: [] }
  st.phase = 'nope'
  log(st, kind === 'pair' ? 'pair' : 'play', pid, { card, to: to || null })
  arm(st, ctx, st.rules.wait * 1000)
}

function resolve(st, ctx) {
  const p = st.pending
  st.pending = null
  if (p.nopes % 2) { log(st, 'blocked', p.by, { card: p.card }); return toTurn(st, ctx) }
  if (p.kind === 'skip') return endTurn(st, ctx)
  if (p.kind === 'attack') {
    st.turn = nextAlive(st, p.by); st.turns = 2
    log(st, 'attacked', st.turn)
    return toTurn(st, ctx)
  }
  if (p.kind === 'peek') { st.peeks[p.by] = st.deck.slice(0, 3); log(st, 'peeked', p.by) }
  if (p.kind === 'shuffle') { st.deck = shuffle(st.deck); st.peeks = {}; log(st, 'shuffled', p.by) }
  if (p.kind === 'favor' && st.hands[p.to].length) {
    st.phase = 'favor'; st.favor = { from: p.to, to: p.by }
    return arm(st, ctx, T.favor)
  }
  if (p.kind === 'pair' && st.hands[p.to].length) {
    const k = st.hands[p.to][rand(st.hands[p.to].length)]
    take(st.hands[p.to], k); st.hands[p.by].push(k)
    log(st, 'steal', p.by, { to: p.to })
    note(st, p.by, 'got', k); note(st, p.to, 'lost', k)
  }
  toTurn(st, ctx)
}

function give(st, k, ctx) {
  const { from, to } = st.favor
  take(st.hands[from], k); st.hands[to].push(k)
  st.favor = null
  log(st, 'gave', to, { to: from })
  note(st, to, 'got', k); note(st, from, 'lost', k)
  toTurn(st, ctx)
}

// the clock ran out (or the host skipped)
function auto(st, ctx) {
  if (st.phase === 'turn') draw(st, st.turn, ctx)
  else if (st.phase === 'nope') resolve(st, ctx)
  else if (st.phase === 'favor') { const h = st.hands[st.favor.from]; give(st, h[rand(h.length)], ctx) }
  else if (st.phase === 'place') place(st, st.placing, rand(st.deck.length + 1), ctx)
}
export function onTimer(st, name, ctx) { auto(st, ctx) }

const canTarget = (st, pid, to) => to !== pid && st.alive.includes(to) && st.hands[to].length > 0

export function handle(st, pid, msg, ctx) {
  const a = msg?.a
  if (a === 'next' && ctx?.isHost) { auto(st, ctx); return null }
  if (!st.order.includes(pid)) return null
  if (st.phase === 'over') return null
  if (!st.alive.includes(pid)) return '你已经出局了 / you are out'
  const hand = st.hands[pid]
  const mine = st.phase === 'turn' && st.turn === pid
  if (a === 'draw') {
    if (!mine) return '还没轮到你 / not your turn'
    draw(st, pid, ctx)
  } else if (a === 'play') {
    if (!mine) return '还没轮到你 / not your turn'
    const k = msg.k
    if (!ACTIONS.includes(k) || !hand.includes(k)) return '不能这样出 / cannot play that'
    if (k === 'favor' && !canTarget(st, pid, msg.to)) return '选一位有牌的玩家 / pick a player with cards'
    take(hand, k); st.discard.push(k)
    openWindow(st, pid, k, k, k === 'favor' ? msg.to : null, ctx)
  } else if (a === 'pair') {
    if (!mine) return '还没轮到你 / not your turn'
    const k = msg.k
    if (count(hand, k) < 2) return '需要两张一样的牌 / you need two of a kind'
    if (!canTarget(st, pid, msg.to)) return '选一位有牌的玩家 / pick a player with cards'
    take(hand, k); take(hand, k); st.discard.push(k, k)
    openWindow(st, pid, 'pair', k, msg.to, ctx)
  } else if (a === 'nope') {
    const p = st.pending
    if (st.phase !== 'nope' || (msg.n !== undefined && msg.n !== p.nopes)) return '太慢了 / too late'
    if (p.last === pid) return '不能否决自己 / you cannot cancel your own card'
    if (!hand.includes('nope')) return '你没有这张牌 / you have none'
    take(hand, 'nope'); st.discard.push('nope')
    p.nopes++; p.last = pid; p.passed = []
    log(st, 'nope', pid)
    arm(st, ctx, st.rules.wait * 1000)
  } else if (a === 'pass') {
    const p = st.pending
    if (st.phase !== 'nope' || p.last === pid || p.passed.includes(pid)) return null
    p.passed.push(pid)
    if (st.alive.every((x) => x === p.last || p.passed.includes(x))) resolve(st, ctx)
  } else if (a === 'give') {
    if (st.phase !== 'favor' || st.favor.from !== pid) return '现在不用给牌 / nothing to give'
    if (!hand.includes(msg.k)) return '你没有这张牌 / you do not have it'
    give(st, msg.k, ctx)
  } else if (a === 'place') {
    if (st.phase !== 'place' || st.placing !== pid) return '现在不能放 / nothing to hide'
    if (!Number.isInteger(msg.pos) || msg.pos < 0 || msg.pos > st.deck.length) return '位置不对 / bad position'
    place(st, pid, msg.pos, ctx)
  }
  return null
}

export function pub(st) {
  return {
    phase: st.phase, order: st.order, scores: st.scores, turn: st.turn, turns: st.turns, deadline: st.deadline, rules: st.rules,
    alive: st.alive, out: st.out, deckCount: st.deck.length, bombs: st.alive.length - 1, discard: st.discard.slice(-4), discardCount: st.discard.length,
    counts: Object.fromEntries(st.order.map((p) => [p, st.hands[p].length])),
    pending: st.pending && { ...st.pending, passed: st.pending.passed.slice() },
    favor: st.favor, placing: st.placing, winner: st.winner, flash: st.flash, seq: st.seq, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const alive = st.alive.includes(pid), p = st.pending
  const open = alive && st.phase === 'nope' && p.last !== pid
  return {
    hand: st.hands[pid].slice(), alive, mine: st.phase === 'turn' && st.turn === pid,
    peek: st.peeks[pid]?.slice() || null, note: st.notes[pid] || null,
    canNope: open && st.hands[pid].includes('nope'), canPass: open && !p.passed.includes(pid),
  }
}

// computer player: only looks at its own cards, its own peek and what is on the table
export function botMove(st, pid) {
  if (!st.order.includes(pid) || !st.alive.includes(pid) || st.phase === 'over') return null
  const hand = st.hands[pid]
  if (st.phase === 'nope') {
    const p = st.pending
    if (p.last === pid) return null
    const atMe = p.to === pid || (p.kind === 'attack' && nextAlive(st, p.by) === pid)
    const cancelled = p.nopes % 2 === 1
    // stop what hurts me, or defend my own card after someone cancelled it
    if (hand.includes('nope') && ((atMe && !cancelled && Math.random() < 0.7) || (p.by === pid && cancelled && Math.random() < 0.5))) return { a: 'nope', n: p.nopes }
    return p.passed.includes(pid) ? null : { a: 'pass' }
  }
  if (st.phase === 'favor') {
    if (st.favor.from !== pid) return null
    const worth = (k) => (k === 'nip' ? 9 : SNACKS.includes(k) ? (count(hand, k) > 1 ? 2 : 0) : k === 'nope' ? 5 : 3)
    return { a: 'give', k: hand.slice().sort((a, b) => worth(a) - worth(b))[0] }
  }
  if (st.phase === 'place') return st.placing === pid ? { a: 'place', pos: Math.random() < 0.4 ? 0 : rand(st.deck.length + 1) } : null
  if (st.turn !== pid) return null
  const has = (k) => hand.includes(k)
  const victims = st.alive.filter((x) => canTarget(st, pid, x))
  const known = st.peeks[pid]?.[0]
  const risk = known ? (known === 'boom' ? 1 : 0) : (st.alive.length - 1) / Math.max(1, st.deck.length)
  if (risk >= 1 || (!known && Math.random() < risk)) {
    if (!known && has('peek')) return { a: 'play', k: 'peek' }
    const dodge = ['attack', 'skip', 'shuffle'].find(has)
    if (dodge) return { a: 'play', k: dodge }
  }
  if (victims.length && Math.random() < 0.35) {
    const to = victims[rand(victims.length)]
    const two = SNACKS.find((k) => count(hand, k) >= 2)
    if (two) return { a: 'pair', k: two, to }
    if (has('favor')) return { a: 'play', k: 'favor', to }
  }
  return { a: 'draw' }
}
