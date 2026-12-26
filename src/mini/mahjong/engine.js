import { shuffle } from '../../poker/engine'
import { fullWall, isFlower, setTiles } from './tiles'
import { score, meetsMin, hkPoints, removeOne } from './scoring'

export const defaults = { style: 'hk', hands: 4, minFaan: 1 }
const TURN_MS = 45000, CLAIM_MS = 15000, END_MS = 15000

const count = (arr, t) => arr.reduce((n, x) => n + (x === t ? 1 : 0), 0)
const seatWind = (st, pid) => (st.order.indexOf(pid) - st.dealerIdx + 4) % 4
const after = (st, pid, k = 1) => st.order[(st.order.indexOf(pid) + k) % 4]
const log = (st, k, pid, t) => { st.seq++; st.events = [...st.events.slice(-7), { seq: st.seq, k, pid, t }] }
const sortHand = (st, pid) => st.hands[pid].sort((a, b) => a - b)
const arm = (st, ctx, ms) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }

export function create(ids, { style = 'hk', hands = 4, minFaan = 1 } = {}, ctx) {
  const st = { style: style === 'mcr' ? 'mcr' : 'hk', length: hands, minFaan, order: ids.slice(0, 4), scores: Object.fromEntries(ids.map((i) => [i, 0])), handNo: 1, dealerIdx: 0, roundWind: 0, seq: 0, events: [] }
  startHand(st, ctx)
  return st
}

function draw(st, pid, fromBack = false) {
  while (st.wall.length) {
    const t = fromBack ? st.wall.shift() : st.wall.pop()
    if (!isFlower(t)) return t
    st.flowers[pid].push(t); fromBack = true
    log(st, 'flower', pid, t)
  }
  return null
}

function startHand(st, ctx, wall) {
  Object.assign(st, { phase: 'play', wall: wall || shuffle(fullWall()), hands: {}, melds: {}, flowers: {}, discards: {}, result: null, claim: null, last: null, drawn: null, kongDraw: false })
  for (const p of st.order) { st.hands[p] = []; st.melds[p] = []; st.flowers[p] = []; st.discards[p] = [] }
  for (let i = 0; i < 13; i++) for (const p of st.order) st.hands[p].push(draw(st, p))
  st.order.forEach((p) => sortHand(st, p))
  turnTo(st, st.order[st.dealerIdx], ctx)
}

// a player takes a tile from the wall (the back of it after a kong)
function turnTo(st, pid, ctx, fromBack = false) {
  st.turn = pid; st.phase = 'play'; st.claim = null
  const t = draw(st, pid, fromBack)
  if (t === null) return drawGame(st, ctx)
  st.hands[pid].push(t); st.drawn = t; st.kongDraw = fromBack
  sortHand(st, pid)
  arm(st, ctx, TURN_MS)
}

function handInfo(st, pid, tile, extra) {
  return { melds: st.melds[pid], win: tile, seatWind: seatWind(st, pid), roundWind: st.roundWind, flowers: st.flowers[pid], lastTile: st.wall.length === 0, ...extra }
}
export function scoreSelf(st, pid) {
  if (st.phase !== 'play' || st.turn !== pid || st.drawn === null) return null
  const r = score(handInfo(st, pid, st.drawn, { concealed: st.hands[pid], selfDraw: true, kongDraw: st.kongDraw }), st.style)
  return r && { ...r, ok: meetsMin(r, st.style, st.minFaan) }
}
function scoreOn(st, pid, tile, robKong) {
  const lastOfKind = st.style === 'mcr' && visible(st, tile) >= 3
  const r = score(handInfo(st, pid, tile, { concealed: [...st.hands[pid], tile], selfDraw: false, robKong, lastOfKind }), st.style)
  return r && meetsMin(r, st.style, st.minFaan) ? r : null
}
// copies of a tile already face up, not counting the one being claimed
function visible(st, t) {
  let n = 0
  for (const p of st.order) { n += count(st.discards[p], t); st.melds[p].forEach((m) => { if (m.open) n += count(setTiles(m), t) }) }
  return st.last && st.last.t === t && !st.claim?.kong ? n - 1 : n
}

export function kongsOf(st, pid) {
  if (st.phase !== 'play' || st.turn !== pid || st.drawn === null || !st.wall.length) return []
  const h = st.hands[pid]
  return [...new Set(h)].filter((t) => count(h, t) === 4 || st.melds[pid].some((m) => m.type === 'pung' && m.x === t))
}

function discard(st, pid, t, ctx) {
  st.hands[pid] = removeOne(st.hands[pid], t)
  st.discards[pid].push(t); st.drawn = null; st.kongDraw = false
  st.last = { pid, t }
  log(st, 'discard', pid, t)
  const options = {}
  const open = st.wall.length > 0
  for (let k = 1; k < 4; k++) {
    const p = after(st, pid, k), h = st.hands[p], o = {}
    if (scoreOn(st, p, t)) o.hu = true
    if (open && count(h, t) >= 2) o.pung = true
    if (open && count(h, t) >= 3) o.kong = true
    if (open && k === 1 && t < 27) {
      const n = t % 9, chows = [t - 2, t - 1, t].filter((x) => x >= t - n && x <= t - n + 6 && [x, x + 1, x + 2].every((y) => y === t || h.includes(y)))
      if (chows.length) o.chow = chows
    }
    if (Object.keys(o).length) options[p] = o
  }
  if (!Object.keys(options).length) return turnTo(st, after(st, pid), ctx)
  st.phase = 'claim'; st.claim = { from: pid, t, options, replies: {} }
  arm(st, ctx, CLAIM_MS)
}

function resolve(st, ctx) {
  const { from, t, replies, kong } = st.claim
  const inOrder = [1, 2, 3].map((k) => after(st, from, k))
  const said = (what) => inOrder.find((p) => replies[p]?.a === what)
  const huBy = said('hu')
  if (huBy) return win(st, huBy, from, t, ctx, { robKong: !!kong })
  if (kong) return addKong(st, from, t, ctx)
  const p = said('kong') || said('pung') || said('chow')
  if (!p) return turnTo(st, after(st, from), ctx)
  const kind = replies[p].a
  st.discards[from].pop()
  const meld = { type: kind, x: kind === 'chow' ? replies[p].x : t, open: true, from }
  const need = setTiles(meld); need.splice(need.indexOf(t), 1)
  need.forEach((y) => { st.hands[p] = removeOne(st.hands[p], y) })
  st.melds[p].push(meld)
  st.claim = null; st.last = null
  log(st, kind, p, t)
  if (kind === 'kong') return turnTo(st, p, ctx, true)
  st.turn = p; st.phase = 'play'; st.drawn = null
  arm(st, ctx, TURN_MS)
}

function addKong(st, pid, t, ctx) {
  const m = st.melds[pid].find((x) => x.type === 'pung' && x.x === t)
  st.hands[pid] = removeOne(st.hands[pid], t)
  m.type = 'kong'
  st.claim = null
  log(st, 'kong', pid, t)
  turnTo(st, pid, ctx, true)
}

function declareKong(st, pid, t, ctx) {
  if (count(st.hands[pid], t) === 4) {
    st.hands[pid] = st.hands[pid].filter((x) => x !== t)
    st.melds[pid].push({ type: 'kong', x: t, open: false })
    log(st, 'kong', pid) // no tile: a concealed kong stays concealed
    return turnTo(st, pid, ctx, true)
  }
  // adding to a pung can be robbed
  st.last = { pid, t }; st.claim = { from: pid, t, kong: true, options: {}, replies: {} }
  for (let k = 1; k < 4; k++) { const p = after(st, pid, k); if (scoreOn(st, p, t, true)) st.claim.options[p] = { hu: true } }
  st.drawn = null
  if (!Object.keys(st.claim.options).length) return addKong(st, pid, t, ctx)
  st.phase = 'claim'
  arm(st, ctx, CLAIM_MS)
}

function win(st, pid, from, tile, ctx, extra = {}) {
  const selfDraw = from === pid
  const concealed = selfDraw ? st.hands[pid].slice() : [...st.hands[pid], tile]
  const r = score(handInfo(st, pid, tile, { concealed, selfDraw, kongDraw: selfDraw && st.kongDraw, lastOfKind: !selfDraw && st.style === 'mcr' && visible(st, tile) >= 3, ...extra }), st.style)
  const delta = Object.fromEntries(st.order.map((p) => [p, 0]))
  for (const p of st.order) {
    if (p === pid) continue
    let pay = 0
    if (st.style === 'hk') pay = selfDraw ? hkPoints(r.total) : p === from ? 2 * hkPoints(r.total) : 0
    else pay = selfDraw || p === from ? 8 + r.total : 8
    delta[p] -= pay; delta[pid] += pay
  }
  st.order.forEach((p) => { st.scores[p] += delta[p] })
  if (!selfDraw && !extra.robKong) st.discards[from].pop()
  st.result = { type: 'win', winner: pid, from, selfDraw, fans: r.fans, total: r.total, hand: removeOne(concealed, tile).sort((a, b) => a - b), melds: st.melds[pid], flowers: st.flowers[pid], tile, delta }
  st.phase = 'handover'; st.claim = null; st.turn = null
  log(st, selfDraw ? 'zimo' : 'hu', pid, tile)
  arm(st, ctx, END_MS)
}

function drawGame(st, ctx) {
  st.result = { type: 'draw', delta: {} }
  st.phase = 'handover'; st.claim = null; st.turn = null; st.drawn = null
  log(st, 'draw')
  arm(st, ctx, END_MS)
}

function nextHand(st, ctx) {
  if (st.handNo >= st.length) { st.phase = 'over'; arm(st, ctx, null); return }
  const dealer = st.order[st.dealerIdx]
  // Hong Kong: the dealer stays after winning or a drawn hand; Chinese Official always rotates
  const stays = st.style === 'hk' && (st.result.type === 'draw' || st.result.winner === dealer)
  if (!stays) { st.dealerIdx = (st.dealerIdx + 1) % 4; if (st.dealerIdx === 0) st.roundWind = (st.roundWind + 1) % 4 }
  st.handNo++
  startHand(st, ctx)
}

function autoMove(st, ctx) {
  const h = st.hands[st.turn]
  discard(st, st.turn, st.drawn ?? h[h.length - 1], ctx)
}

export function handle(st, pid, msg, ctx) {
  if (msg.a === 'next' && ctx.isHost) {
    if (st.phase === 'handover') nextHand(st, ctx)
    else if (st.phase === 'claim') resolve(st, ctx)
    else if (st.phase === 'play') autoMove(st, ctx)
    return null
  }
  if (!st.order.includes(pid)) return null
  if (st.phase === 'play') {
    if (pid !== st.turn) return 'not your turn'
    if (msg.a === 'discard') {
      if (!st.hands[pid].includes(msg.t)) return 'not in your hand'
      discard(st, pid, msg.t, ctx)
    } else if (msg.a === 'hu') {
      const r = scoreSelf(st, pid)
      if (!r) return 'not a winning hand'
      if (!r.ok) return '番数不够 / not enough to win'
      win(st, pid, pid, st.drawn, ctx)
    } else if (msg.a === 'kong') {
      if (!kongsOf(st, pid).includes(msg.t)) return 'cannot kong'
      declareKong(st, pid, msg.t, ctx)
    }
    return null
  }
  if (st.phase === 'claim' && msg.a === 'claim') {
    const o = st.claim.options[pid]
    if (!o || st.claim.replies[pid]) return null
    const what = msg.do
    if (what !== 'pass' && !o[what]) return 'not allowed'
    if (what === 'chow' && !o.chow.includes(msg.x)) return 'bad chow'
    st.claim.replies[pid] = { a: what, x: msg.x }
    if (Object.keys(st.claim.options).every((p) => st.claim.replies[p])) resolve(st, ctx)
  }
  return null
}

export function onTimer(st, name, ctx) {
  if (st.phase === 'play') autoMove(st, ctx)
  else if (st.phase === 'claim') resolve(st, ctx)
  else if (st.phase === 'handover') nextHand(st, ctx)
}

export function pub(st) {
  const players = Object.fromEntries(st.order.map((p) => [p, {
    count: st.hands[p].length, discards: st.discards[p], flowers: st.flowers[p], wind: seatWind(st, p),
    open: st.melds[p].filter((m) => m.open), melds: st.melds[p].map((m) => (m.open ? m : { type: m.type, x: null, open: false })),
  }]))
  return {
    phase: st.phase, style: st.style, minFaan: st.minFaan, length: st.length, handNo: st.handNo, roundWind: st.roundWind, dealer: st.order[st.dealerIdx],
    order: st.order, scores: st.scores, turn: st.turn, deadline: st.deadline, wallLeft: st.wall.length, last: st.last, players, result: st.result, events: st.events,
  }
}

export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  const self = scoreSelf(st, pid)
  const o = st.phase === 'claim' && !st.claim.replies[pid] ? st.claim.options[pid] : null
  return {
    hand: st.hands[pid], drawn: st.turn === pid ? st.drawn : null, melds: st.melds[pid], flowers: st.flowers[pid],
    seatWind: seatWind(st, pid), mine: st.phase === 'play' && st.turn === pid,
    hu: self ? { ok: self.ok, total: self.total } : null, kongs: kongsOf(st, pid),
    claim: o ? { ...o, t: st.claim.t, from: st.claim.from } : null,
  }
}
