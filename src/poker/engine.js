// Texas Hold'em engine. Pure logic, runs on the TV host.
const RANKS = '23456789TJQKA'
const SUITS = 'shdc'
export const HAND_NAMES = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺']
export const HAND_NAMES_EN = ['High Card', 'Pair', 'Two Pair', 'Trips', 'Straight', 'Flush', 'Full House', 'Quads', 'Straight Flush']

export function newDeck() {
  const d = []
  for (const r of RANKS) for (const s of SUITS) d.push(r + s)
  return d
}
export function shuffle(arr, rnd = secureRandom) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function secureRandom() {
  const b = new Uint32Array(1)
  crypto.getRandomValues(b)
  return b[0] / 4294967296
}
const rankVal = (c) => RANKS.indexOf(c[0]) + 2

// Score exactly 5 cards -> comparable array [category, ...tiebreakers]
function score5(cards) {
  const vals = cards.map(rankVal).sort((a, b) => b - a)
  const flush = cards.every((c) => c[1] === cards[0][1])
  const uniq = [...new Set(vals)]
  let straightHigh = 0
  if (uniq.length === 5) {
    if (vals[0] - vals[4] === 4) straightHigh = vals[0]
    else if (vals[0] === 14 && vals[1] === 5) straightHigh = 5 // wheel A-2-3-4-5
  }
  const counts = {}
  vals.forEach((v) => (counts[v] = (counts[v] || 0) + 1))
  const groups = Object.entries(counts)
    .map(([v, c]) => [Number(v), c])
    .sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const shape = groups.map((g) => g[1]).join('')
  const ranked = groups.map((g) => g[0])
  if (straightHigh && flush) return [8, straightHigh]
  if (shape === '41') return [7, ...ranked]
  if (shape === '32') return [6, ...ranked]
  if (flush) return [5, ...vals]
  if (straightHigh) return [4, straightHigh]
  if (shape === '311') return [3, ...ranked]
  if (shape === '221') return [2, ...ranked]
  if (shape === '2111') return [1, ...ranked]
  return [0, ...vals]
}
export function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0)
    if (d) return d
  }
  return 0
}
// Both hands have the same name: the first card value that differs is what settled it.
export function decidingCard(win, lose) {
  if (!lose || win[0] !== lose[0]) return null
  const i = win.findIndex((v, j) => v !== lose[j])
  if (i < 1) return null
  const kickerFrom = { 1: 2, 2: 3, 3: 2, 7: 2 }[win[0]] // pair, two pair, trips, quads: the side cards
  return { win: win[i], lose: lose[i], kicker: i >= kickerFrom }
}
// Best 5 of up to 7 cards
export function bestHand(cards) {
  let best = null
  const n = cards.length
  const pick = (start, chosen) => {
    if (chosen.length === 5) {
      const s = score5(chosen)
      if (!best || compareScores(s, best) > 0) best = s
      return
    }
    for (let i = start; i < n; i++) {
      chosen.push(cards[i])
      pick(i + 1, chosen)
      chosen.pop()
    }
  }
  pick(0, [])
  return best
}

// Build main + side pots from per-player total contributions.
export function buildPots(contribs) {
  // contribs: [{id, total, folded}]
  const levels = [...new Set(contribs.filter((c) => c.total > 0).map((c) => c.total))].sort((a, b) => a - b)
  const pots = []
  let prev = 0
  for (const lvl of levels) {
    const inPot = contribs.filter((c) => c.total >= lvl)
    const amount = (lvl - prev) * inPot.length
    const eligible = inPot.filter((c) => !c.folded).map((c) => c.id)
    const last = pots[pots.length - 1]
    if (last && last.eligible.join() === eligible.join()) last.amount += amount
    else pots.push({ amount, eligible, ...(inPot.length === 1 ? { refund: true } : {}) }) // nobody called it
    prev = lvl
  }
  // a pot with no eligible players (everyone folded) goes to previous pot
  const out = []
  for (const p of pots) {
    if (!p.eligible.length && out.length) out[out.length - 1].amount += p.amount
    else out.push(p)
  }
  return out
}

export const MAX_SEATS = 10

export function createTable({ sb = 1, bb = 2 } = {}) {
  return {
    sb, bb,
    phase: 'waiting', // waiting | cut | preflop | flop | turn | river | showdown
    seats: Array(MAX_SEATS).fill(null),
    players: {}, // id -> player
    dealer: -1,
    board: [],
    deck: [],
    currentBet: 0,
    minRaise: bb,
    toAct: null,
    handNo: 0,
    results: null,
    log: [],
  }
}

export function addPlayer(t, { id, name, avatar }) {
  if (t.players[id]) {
    Object.assign(t.players[id], { name, avatar })
    return
  }
  t.players[id] = { id, name, avatar, seat: null, stack: 0, buyIn: 0, hole: [], bet: 0, total: 0, folded: false, allIn: false, acted: false, inHand: false, lastAction: '' }
}

export function sit(t, id, seat, buyIn) {
  const p = t.players[id]
  if (!p || p.seat !== null) return 'already seated'
  if (!Number.isInteger(seat) || seat < 0 || seat >= MAX_SEATS || t.seats[seat]) return 'seat taken'
  if (!Number.isInteger(buyIn) || buyIn < t.bb) return 'buy-in too small'
  p.seat = seat
  p.stack = buyIn
  p.buyIn = buyIn
  t.seats[seat] = id
  return null
}

export function leave(t, id) {
  const p = t.players[id]
  if (!p) return
  const midHand = t.phase !== 'waiting' && t.phase !== 'showdown' && p.inHand
  if (midHand && !p.folded && t.phase !== 'cut') {
    p.folded = true // forfeit
    advanceAfterAction(t, id)
  } else if (midHand && !p.folded) p.folded = true
  if (midHand && p.total > 0 && t.phase !== 'waiting') {
    // keep chips already committed in the pot until the hand ends (ghost record, cleared next hand)
    const gid = `${id}#left${t.handNo}`
    t.players[gid] = { ...p, id: gid, seat: null, stack: 0, left: true, folded: true }
    if (t.sbId === id) t.sbId = gid
    if (t.bbId === id) t.bbId = gid
  }
  if (p.seat !== null) t.seats[p.seat] = null
  delete t.players[id]
}

export function canRebuy(t, id) {
  const p = t.players[id]
  return !!p && p.seat !== null && p.stack === 0 && (t.phase === 'waiting' || t.phase === 'showdown')
}
export function rebuy(t, id, amount) {
  if (!canRebuy(t, id)) return 'not allowed'
  if (!Number.isInteger(amount) || amount < t.bb) return 'amount too small'
  const p = t.players[id]
  p.stack = amount
  p.buyIn += amount
  return null
}

const seatedFrom = (t, from, pred) => {
  // next seat clockwise after `from` whose player satisfies pred
  for (let i = 1; i <= MAX_SEATS; i++) {
    const s = (from + i) % MAX_SEATS
    const id = t.seats[s]
    if (id && pred(t.players[id])) return id
  }
  return null
}
const ready = (p) => p.stack > 0

export function canStart(t) {
  return Object.values(t.players).filter((p) => p.seat !== null && ready(p)).length >= 2
}

export function startHand(t) {
  if (!(t.phase === 'waiting' || t.phase === 'showdown') || !canStart(t)) return 'cannot start'
  Object.keys(t.players).forEach((k) => { if (t.players[k].left) delete t.players[k] })
  Object.values(t.players).forEach((p) => {
    p.hole = []; p.bet = 0; p.total = 0; p.folded = false; p.allIn = false; p.acted = false; p.lastAction = ''
    p.inHand = p.seat !== null && ready(p)
  })
  const prevDealer = t.dealer
  const dealerId = seatedFrom(t, prevDealer < 0 ? -1 : prevDealer, (p) => p.inHand)
  t.dealer = t.players[dealerId].seat
  t.board = []
  t.results = null
  t.handNo++
  const active = () => Object.values(t.players).filter((p) => p.inHand).length
  const headsUp = active() === 2
  const sbId = headsUp ? dealerId : seatedFrom(t, t.dealer, (p) => p.inHand)
  const bbId = seatedFrom(t, t.players[sbId].seat, (p) => p.inHand)
  t.sbId = sbId
  t.bbId = bbId
  postBlind(t, sbId, t.sb)
  postBlind(t, bbId, t.bb)
  t.currentBet = t.bb
  t.minRaise = t.bb
  t.deck = shuffle(newDeck())
  t.phase = 'cut'
  t.log = [`第 ${t.handNo} 手`]
  return null
}
function postBlind(t, id, amt) {
  const p = t.players[id]
  const pay = Math.min(amt, p.stack)
  p.stack -= pay; p.bet += pay; p.total += pay
  if (p.stack === 0) p.allIn = true
}

// Any player may cut. index 1..51 = how many cards go to the bottom.
export function cutDeck(t, index) {
  if (t.phase !== 'cut') return 'not cutting'
  const i = Math.max(1, Math.min(51, Math.floor(index) || 26))
  t.deck = [...t.deck.slice(i), ...t.deck.slice(0, i)]
  return dealHole(t)
}

export function dealHole(t) {
  if (t.phase !== 'cut') return 'not cutting'
  const order = []
  let id = seatedFrom(t, t.dealer, (p) => p.inHand)
  while (id && !order.includes(id)) {
    order.push(id)
    id = seatedFrom(t, t.players[id].seat, (p) => p.inHand)
  }
  for (let r = 0; r < 2; r++) order.forEach((pid) => t.players[pid].hole.push(t.deck.pop()))
  t.phase = 'preflop'
  const first = seatedFrom(t, t.players[t.bbId].seat, (p) => p.inHand && !p.folded && !p.allIn)
  // heads-up preflop: dealer(SB) acts first, which equals "next after BB"
  t.toAct = first
  if (!first || !needsAction(t)) return runOutIfNeeded(t)
  return null
}

const live = (t) => Object.values(t.players).filter((p) => p.inHand && !p.folded)
const needsAction = (t) => {
  const canAct = live(t).filter((p) => !p.allIn)
  if (canAct.length === 0) return false
  if (canAct.length === 1 && live(t).length > 1) {
    // only one can act: still needs action if they owe a call
    return canAct[0].bet < t.currentBet
  }
  return canAct.some((p) => !p.acted || p.bet < t.currentBet)
}

export function legal(t, id) {
  const p = t.players[id]
  if (!p || t.toAct !== id) return null
  const toCall = Math.min(t.currentBet - p.bet, p.stack)
  const maxTo = p.bet + p.stack
  const minTo = Math.min(t.currentBet + t.minRaise, maxTo)
  return {
    toCall,
    canCheck: toCall === 0,
    // someone who has acted and only faces a short all-in may call or fold, not raise again
    canRaise: !p.acted && p.stack > toCall && maxTo > t.currentBet,
    canAllIn: !p.acted || maxTo <= t.currentBet,
    minTo, maxTo,
    pot: potTotal(t),
  }
}
export const potTotal = (t) => Object.values(t.players).reduce((s, p) => s + p.total, 0)

export function act(t, id, action, amount) {
  const p = t.players[id]
  if (!p || t.toAct !== id || !['preflop', 'flop', 'turn', 'river'].includes(t.phase)) return 'not your turn'
  const L = legal(t, id)
  if (action === 'fold') {
    p.folded = true; p.lastAction = '弃牌'
  } else if (action === 'check') {
    if (!L.canCheck) return 'cannot check'
    p.acted = true; p.lastAction = '过牌'
  } else if (action === 'call') {
    const pay = L.toCall
    p.stack -= pay; p.bet += pay; p.total += pay; p.acted = true
    p.lastAction = pay === 0 ? '过牌' : '跟注'
    if (p.stack === 0) { p.allIn = true; p.lastAction = '全下' }
  } else if (action === 'raise' || action === 'allin') {
    let to = action === 'allin' ? L.maxTo : Math.floor(Number(amount))
    if (!Number.isFinite(to)) return 'bad amount'
    to = Math.min(to, L.maxTo)
    if (to <= t.currentBet) {
      // all-in for less than a call is just a call
      if (to < L.maxTo) return 'raise too small'
    }
    if (to < L.minTo && to < L.maxTo) return 'raise too small'
    if (p.acted && to > t.currentBet) return 'betting is not reopened: call or fold'
    const pay = to - p.bet
    p.stack -= pay; p.bet = to; p.total += pay
    const raiseBy = to - t.currentBet
    if (raiseBy > 0) {
      t.currentBet = to
      // only a full raise reopens the action for those who have already acted
      if (raiseBy >= t.minRaise) { t.minRaise = raiseBy; live(t).forEach((o) => { if (o.id !== id) o.acted = false }) }
    }
    p.acted = true
    p.lastAction = to >= L.maxTo && p.stack === 0 ? '全下' : '加注 ' + to
    if (p.stack === 0) p.allIn = true
  } else return 'unknown action'
  return advanceAfterAction(t, id)
}

function advanceAfterAction(t, id) {
  if (live(t).length === 1) return awardUncontested(t)
  if (needsAction(t)) {
    const from = t.players[id] ? t.players[id].seat : t.dealer
    t.toAct = seatedFrom(t, from, (p) => p.inHand && !p.folded && !p.allIn && (!p.acted || p.bet < t.currentBet))
    if (t.toAct) return null
  }
  return nextStreet(t)
}

function nextStreet(t) {
  Object.values(t.players).forEach((p) => { p.bet = 0; p.acted = false; if (!p.allIn && !p.folded) p.lastAction = '' })
  t.currentBet = 0
  t.minRaise = t.bb
  const order = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'showdown' }
  const next = order[t.phase]
  if (next === 'showdown') return showdown(t)
  t.phase = next
  t.deck.pop() // burn
  const n = next === 'flop' ? 3 : 1
  for (let i = 0; i < n; i++) t.board.push(t.deck.pop())
  const canAct = live(t).filter((p) => !p.allIn)
  if (canAct.length < 2) return runOutIfNeeded(t)
  t.toAct = seatedFrom(t, t.dealer, (p) => p.inHand && !p.folded && !p.allIn)
  return null
}

function runOutIfNeeded(t) {
  while (t.phase !== 'showdown' && t.phase !== 'waiting') {
    const r = nextStreetNoAction(t)
    if (r === 'done') break
  }
  return null
}
function nextStreetNoAction(t) {
  t.toAct = null
  Object.values(t.players).forEach((p) => { p.bet = 0 })
  t.currentBet = 0
  const order = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'showdown' }
  const next = order[t.phase]
  if (next === 'showdown') { showdown(t); return 'done' }
  t.phase = next
  t.deck.pop()
  const n = next === 'flop' ? 3 : 1
  for (let i = 0; i < n; i++) t.board.push(t.deck.pop())
  return 'ok'
}

function awardUncontested(t) {
  const winner = live(t)[0]
  const amount = potTotal(t)
  winner.stack += amount
  t.results = { uncontested: true, pots: [{ amount, winners: [winner.id], hand: null }], revealed: {} }
  finishHand(t)
  return null
}

function showdown(t) {
  const contribs = Object.values(t.players).filter((p) => p.inHand).map((p) => ({ id: p.id, total: p.total, folded: p.folded }))
  const pots = buildPots(contribs)
  const scores = {}
  live(t).forEach((p) => { scores[p.id] = bestHand([...p.hole, ...t.board]) })
  const resPots = []
  for (const pot of pots) {
    let best = null
    let winners = []
    for (const id of pot.eligible) {
      const s = scores[id]
      const c = best ? compareScores(s, best) : 1
      if (c > 0) { best = s; winners = [id] } else if (c === 0) winners.push(id)
    }
    // split equally; odd chips go to the first winner clockwise from the dealer
    const share = Math.floor(pot.amount / winners.length)
    let rem = pot.amount - share * winners.length
    const ordered = [...winners].sort((a, b) => ((t.players[a].seat - t.dealer - 1 + MAX_SEATS) % MAX_SEATS) - ((t.players[b].seat - t.dealer - 1 + MAX_SEATS) % MAX_SEATS))
    ordered.forEach((id) => {
      t.players[id].stack += share + (rem > 0 ? 1 : 0)
      if (rem > 0) rem--
    })
    const runnerUp = pot.eligible.filter((id) => !winners.includes(id)).map((id) => scores[id]).sort(compareScores).pop()
    const edge = best && decidingCard(best, runnerUp)
    resPots.push({ amount: pot.amount, winners: ordered, hand: best ? best[0] : null, share, ...(edge ? { edge } : {}), ...(pot.refund ? { refund: true } : {}) })
  }
  const revealed = {}
  live(t).forEach((p) => { revealed[p.id] = { hole: p.hole, hand: scores[p.id][0] } })
  t.results = { uncontested: false, pots: resPots, revealed }
  finishHand(t)
}

function finishHand(t) {
  t.phase = 'showdown'
  t.toAct = null
  Object.values(t.players).forEach((p) => { p.bet = 0 })
}
