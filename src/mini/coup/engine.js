// 政变 (Coup): bluffing with challenge / block windows.
import { shuffle } from '../../poker/engine'

export const defaults = {}
export const CHARS = ['duke', 'assassin', 'captain', 'ambassador', 'contessa']
export const NAME = { duke: ['公爵', 'Duke', '👑'], assassin: ['刺客', 'Assassin', '🗡️'], captain: ['队长', 'Captain', '⚓'], ambassador: ['大使', 'Ambassador', '📜'], contessa: ['女伯爵', 'Contessa', '💃'] }
export const ACTIONS = {
  income: { cost: 0 }, aid: { cost: 0, block: ['duke'] }, coup: { cost: 7, target: true },
  tax: { claim: 'duke' }, assassinate: { claim: 'assassin', cost: 3, target: true, block: ['contessa'] },
  steal: { claim: 'captain', target: true, block: ['captain', 'ambassador'] }, exchange: { claim: 'ambassador' },
}
const WINDOW_MS = 15000, ACTION_MS = 50000, LOSE_MS = 30000

export function create(ids, _s, ctx) {
  const n = ids.length, copies = n > 6 ? 4 : 3
  const deck = shuffle(CHARS.flatMap((c) => Array(copies).fill(c)))
  const order = shuffle(ids)
  const st = { phase: 'action', order, coins: {}, cards: {}, deck, turn: 0, act: null, block: null, passes: {}, lose: null, exch: null, log: [], winner: null, deadline: null }
  order.forEach((p) => { st.coins[p] = 2; st.cards[p] = [{ c: deck.pop(), dead: false }, { c: deck.pop(), dead: false }] })
  startTurn(st, ctx, true); return st
}
export const cur = (st) => st.order[st.turn % st.order.length]
export const alive = (st) => st.order.filter((p) => st.cards[p].some((k) => !k.dead))
const live = (st, p) => st.cards[p].filter((k) => !k.dead)
const arm = (st, ms, ctx) => { st.deadline = ms ? Date.now() + ms : null; ctx?.timer('t', ms || null) }
const log = (st, o) => { st.log.push(o); if (st.log.length > 12) st.log.shift() }

function startTurn(st, ctx, first = false) {
  if (!first) { do { st.turn++ } while (!alive(st).includes(cur(st))) }
  st.phase = 'action'; st.act = null; st.block = null; st.passes = {}; st.lose = null; st.exch = null
  arm(st, ACTION_MS, ctx)
}
function checkWin(st, ctx) {
  const a = alive(st)
  if (a.length === 1) { st.phase = 'over'; st.winner = a[0]; arm(st, 0, ctx); return true }
  return false
}
// lose an influence; `next` = continuation after the loss
function loseInfluence(st, pid, next, ctx) {
  const l = live(st, pid)
  if (!l.length) return cont(st, next, ctx)
  if (l.length === 1) return doLose(st, pid, st.cards[pid].indexOf(l[0]), next, ctx)
  st.phase = 'lose'; st.lose = { pid, next }; arm(st, LOSE_MS, ctx)
}
function doLose(st, pid, idx, next, ctx) {
  st.cards[pid][idx].dead = true
  log(st, { ev: 'lost', pid, c: st.cards[pid][idx].c })
  if (checkWin(st, ctx)) return
  cont(st, next, ctx)
}
function cont(st, next, ctx) {
  if (next === 'afterClaim') afterClaim(st, ctx)
  else if (next === 'execute') execute(st, ctx)
  else startTurn(st, ctx)
}
function window(st, phase, ctx) { st.phase = phase; st.passes = {}; arm(st, WINDOW_MS, ctx) }
function others(st, p) { return alive(st).filter((x) => x !== p) }

export function doAction(st, pid, a, target, ctx) {
  const def = ACTIONS[a]
  if (!def) return 'bad action'
  const coins = st.coins[pid]
  if (coins >= 10 && a !== 'coup') return '10+ 金币必须政变 / must Coup with 10+ coins'
  if ((def.cost || 0) > coins) return '金币不足 / not enough coins'
  if (def.target && (!alive(st).includes(target) || target === pid)) return '需要选择目标 / pick a target'
  st.act = { a, actor: pid, target: def.target ? target : null, paid: def.cost || 0 }
  st.coins[pid] -= def.cost || 0
  log(st, { ev: 'act', pid, a, target: st.act.target })
  if (a === 'income') { st.coins[pid]++; return startTurn(st, ctx), null }
  if (a === 'coup') { loseInfluence(st, target, 'endTurn', ctx); return null }
  if (def.claim) window(st, 'challenge', ctx)
  else afterClaim(st, ctx) // foreign aid
  return null
}
function afterClaim(st, ctx) {
  const def = ACTIONS[st.act.a]
  // a target who has just been knocked out has nobody left to block with
  if (def.block && (!st.act.target || live(st, st.act.target).length)) { window(st, 'block', ctx); return }
  execute(st, ctx)
}
function execute(st, ctx) {
  const { a, actor, target } = st.act
  if (a === 'aid') st.coins[actor] += 2
  else if (a === 'tax') st.coins[actor] += 3
  else if (a === 'steal') { if (live(st, target).length) { const g = Math.min(2, st.coins[target]); st.coins[target] -= g; st.coins[actor] += g } }
  else if (a === 'assassinate') { if (live(st, target).length) return loseInfluence(st, target, 'endTurn', ctx) }
  else if (a === 'exchange') {
    const draw = [st.deck.pop(), st.deck.pop()].filter(Boolean)
    st.exch = { pid: actor, options: [...live(st, actor).map((k) => k.c), ...draw], keep: live(st, actor).length }
    st.phase = 'exchange'; arm(st, LOSE_MS, ctx); return
  }
  startTurn(st, ctx)
}
// A challenge to `claimant`'s claim of `char`. returns true if the claim was TRUE.
function resolveChallenge(st, challenger, claimant, char, kind, ctx) {
  const idx = st.cards[claimant].findIndex((k) => !k.dead && k.c === char)
  log(st, { ev: 'challenge', pid: challenger, target: claimant, c: char, ok: idx >= 0 })
  if (idx >= 0) {
    // proven: claimant swaps the card, challenger loses an influence
    st.deck.push(st.cards[claimant][idx].c); st.deck = shuffle(st.deck); st.cards[claimant][idx].c = st.deck.pop()
    loseInfluence(st, challenger, kind === 'action' ? 'afterClaim' : 'endTurn', ctx)
  } else {
    if (kind === 'action') { st.coins[st.act.actor] += st.act.paid; loseInfluence(st, claimant, 'endTurn', ctx) }
    else loseInfluence(st, claimant, 'execute', ctx)
  }
}

export function handle(st, pid, m, ctx) {
  const host = ctx.isHost
  if (m.a === 'next' && host) { onTimer(st, 't', ctx); return null }
  if (!st.order.includes(pid)) return null
  const isAlive = alive(st).includes(pid)
  if (st.phase === 'action' && m.a === 'act') { if (pid !== cur(st)) return 'not your turn'; return doAction(st, pid, m.act, m.target, ctx) }
  if (!isAlive && st.phase !== 'lose') return null
  if (st.phase === 'challenge') {
    if (pid === st.act.actor) return null
    if (m.a === 'challenge') return void resolveChallenge(st, pid, st.act.actor, ACTIONS[st.act.a].claim, 'action', ctx) || null
    if (m.a === 'pass') { st.passes[pid] = true; if (others(st, st.act.actor).every((p) => st.passes[p])) afterClaim(st, ctx) }
  } else if (st.phase === 'block') {
    const def = ACTIONS[st.act.a]
    const eligible = st.act.a === 'aid' ? others(st, st.act.actor) : [st.act.target].filter((p) => alive(st).includes(p))
    if (!eligible.includes(pid)) return null
    if (m.a === 'block') {
      const claim = def.block.includes(m.claim) ? m.claim : def.block[0]
      st.block = { by: pid, claim }; log(st, { ev: 'block', pid, c: claim })
      window(st, 'challengeblock', ctx)
    } else if (m.a === 'pass') { st.passes[pid] = true; if (eligible.every((p) => st.passes[p])) execute(st, ctx) }
  } else if (st.phase === 'challengeblock') {
    if (pid === st.block.by) return null
    if (m.a === 'challenge') resolveChallenge(st, pid, st.block.by, st.block.claim, 'block', ctx)
    else if (m.a === 'pass') { st.passes[pid] = true; if (others(st, st.block.by).every((p) => st.passes[p])) startTurn(st, ctx) }
  } else if (st.phase === 'lose' && m.a === 'lose' && pid === st.lose.pid) {
    const k = st.cards[pid][m.i]; if (!k || k.dead) return 'bad card'
    doLose(st, pid, m.i, st.lose.next, ctx)
  } else if (st.phase === 'exchange' && m.a === 'keep' && pid === st.exch.pid) {
    const picks = [...new Set(m.idx || [])].filter((i) => Number.isInteger(i) && i >= 0 && i < st.exch.options.length)
    if (picks.length !== st.exch.keep) return `选 ${st.exch.keep} 张 / pick ${st.exch.keep}`
    finishExchange(st, picks, ctx)
  }
  return null
}
function finishExchange(st, picks, ctx) {
  const pid = st.exch.pid, opts = st.exch.options
  const keep = picks.map((i) => opts[i]), rest = opts.filter((_, i) => !picks.includes(i))
  const liveCards = st.cards[pid].filter((k) => !k.dead)
  liveCards.forEach((k, i) => { k.c = keep[i] })
  st.deck = shuffle([...st.deck, ...rest]); startTurn(st, ctx)
}
export function onTimer(st, n, ctx) {
  if (st.phase === 'action') { doAction(st, cur(st), st.coins[cur(st)] >= 10 ? 'coup' : 'income', st.coins[cur(st)] >= 10 ? others(st, cur(st))[0] : null, ctx) }
  else if (st.phase === 'challenge') afterClaim(st, ctx)
  else if (st.phase === 'block') execute(st, ctx)
  else if (st.phase === 'challengeblock') startTurn(st, ctx)
  else if (st.phase === 'lose') { const p = st.lose.pid; doLose(st, p, st.cards[p].findIndex((k) => !k.dead), st.lose.next, ctx) }
  else if (st.phase === 'exchange') finishExchange(st, st.exch.options.slice(0, st.exch.keep).map((_, i) => i), ctx)
}
export function pub(st) {
  return {
    phase: st.phase, order: st.order, coins: st.coins, turn: st.phase === 'over' ? null : cur(st), act: st.act, block: st.block, passed: Object.keys(st.passes),
    cards: Object.fromEntries(st.order.map((p) => [p, st.cards[p].map((k) => (k.dead || st.phase === 'over' ? { c: k.c, dead: k.dead } : { c: null, dead: false }))])),
    lose: st.lose?.pid || null, exch: st.exch?.pid || null, log: st.log.slice(-6), winner: st.winner, deadline: st.deadline, alive: alive(st),
  }
}
export function priv(st, pid) {
  if (!st.order.includes(pid)) return null
  return { cards: st.cards[pid], exch: st.exch && st.exch.pid === pid ? st.exch : null }
}
