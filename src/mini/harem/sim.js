// Balance runs on the real engine: computer players play many whole games, and one seat can be given a
// different habit to see whether it wins more than its share.
import * as E from './engine'

export const engine = E
const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].slice(0, n)

const act = (st, p, m, change) => (m.a === 'act' ? { ...m, ...change(st, p, m) } : m)
const banned = (kinds) => (st, p, m) => act(st, p, m, (s, x, y) => ({ card: y.card && kinds.includes(E.CARDS[y.card.k].kind) ? null : y.card }))
export const HABITS = {
  noCards: (st, p, m) => (m.a === 'buy' ? null : act(st, p, m, () => ({ card: null }))),
  noScheme: banned(['scheme', 'contest']),
  noBuy: (st, p, m) => (m.a === 'buy' ? { a: 'noop' } : m),
  noTip: (st, p, m) => (m.a === 'tip' ? { a: 'noop', kind: m.kind } : m),
  noSign: (st, p, m) => act(st, p, m, () => ({ sign: false })),
  allSign: (st, p, m) => act(st, p, m, (s, x) => ({ sign: !!s.empress && s.empress !== x })),
  noBoast: (st, p, m) => act(st, p, m, () => ({ do: 'work' })),
  solo: (st, p, m) => {
    if (m.a !== 'seat') return m
    const empty = st.tasks.map((_, k) => k).filter((k) => !st.order.some((q) => st.seats[q] === k))
    return empty.length ? { a: 'seat', k: empty[0] } : m
  },
}

export function play(n, settings = {}, habits = {}, tweak = null) {
  const st = E.create(ids(n), settings, ctx)
  tweak?.(st)
  const seen = { crowned: 0, fallen: 0, firstCrown: null, leader5: null }
  let guard = 0, counted = 0
  while (st.phase !== 'over' && guard++ < 4000) {
    let moved = false
    // players choose at the same time, so ask them in a new order each pass: always asking in seat order
    // made some seats look much stronger than they are
    const asked = [...st.order]
    for (let i = asked.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [asked[i], asked[j]] = [asked[j], asked[i]] }
    for (const p of asked) {
      let m = E.botMove(st, p)
      if (m && habits[p]) m = habits[p](st, p, m)
      if (!m) continue
      if (m.a === 'noop') {
        if (m.kind) st.tips[p] = { ...st.tips[p], [m.kind]: false }
        else st.bought[p] = true
        moved = true; continue
      }
      E.handle(st, p, m, ctx)
      moved = true
    }
    if (st.results && st.results.round > counted) {
      counted = st.results.round
      if (st.results.crowned) { seen.crowned += 1; seen.firstCrown ??= counted }
      if (st.results.dethroned) seen.fallen += 1
      if (counted === 5) seen.leader5 = E.ranking(st)[0]
    }
    if (!moved) E.handle(st, st.order[0], { a: 'next' }, host)
  }
  return { st, ...seen }
}

export function shape(n, settings, games = 500) {
  const rounds = [], firsts = []
  let crowned = 0, fallen = 0, held = 0, led = 0, ledWon = 0, capped = 0
  for (let i = 0; i < games; i++) {
    const g = play(n, settings)
    rounds.push(g.st.round)
    if (g.firstCrown) firsts.push(g.firstCrown)
    crowned += g.crowned; fallen += g.fallen; held += g.st.rank[g.st.winner] === E.DOWAGER ? 1 : 0
    capped += g.st.rank[g.st.winner] === E.DOWAGER ? 0 : 1
    if (g.leader5) { led += 1; if (g.st.winner === g.leader5) ledWon += 1 }
  }
  rounds.sort((a, b) => a - b); firsts.sort((a, b) => a - b)
  return {
    n, median: rounds[games >> 1], p90: rounds[Math.floor(games * 0.9)], firstCrown: firsts[firsts.length >> 1],
    // the share of reigns that lasted to the end
    held: held / Math.max(1, crowned), falls: fallen / games, capped: capped / games, leader5: ledWon / Math.max(1, led),
  }
}

// how often one player with this habit wins, as a percentage of an equal share
export function habit(n, settings, name, games = 2000) {
  let wins = 0
  for (let i = 0; i < games; i++) {
    const seat = ids(n)[i % n]
    if (play(n, settings, { [seat]: HABITS[name] }).st.winner === seat) wins += 1
  }
  return Math.round((wins / games) * n * 100)
}
