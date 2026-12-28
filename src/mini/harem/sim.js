// Balance runs on the real engine: computer players play many whole games, and one seat (or one side)
// can be given a different habit to see whether it wins more than its share.
import * as E from './engine'

export const engine = E
const ctx = { isHost: false, timer() {} }
const host = { ...ctx, isHost: true }
const ids = (n) => ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].slice(0, n)

const act = (st, p, m, change) => (m.a === 'act' ? { ...m, ...change(st, p, m) } : m)
const canBuy = (st, p, k) => st.silver[p] >= E.PRICE[k]
const others = (st, p) => st.tasks.map((_, k) => k).filter((k) => k !== st.seats[p] && st.order.some((x) => st.seats[x] === k))
const without = (ts) => (st, p, m) => act(st, p, m, (s, x, y) => ({ trick: ts.includes(y.trick?.t) ? null : y.trick }))
const only = (make) => (st, p, m) => act(st, p, m, (s, x, y) => { const t = make(s, x); return t ? { trick: t } : { trick: y.trick } })
const leaderErrand = (s, x) => {
  const top = E.ranking(s).find((q) => q !== x && s.seats[q] !== s.seats[x])
  return top != null && s.arrows[x] > 0 ? { t: 'shoot', k: s.seats[top] } : null
}
const help = (s, x) => (others(s, x).length ? { t: 'help', k: others(s, x)[0] } : null)
const wager = (s, x) => (s.advanced && s.rank[x] >= E.PIN && others(s, x).length ? { t: 'bet', k: others(s, x)[0], win: s.tasks[others(s, x)[0]].tier !== 'risk' } : null)
const item = (k) => (s, x) => (canBuy(s, x, k) ? { t: k } : null)
// what a player found: sit alone on the richest errand, dress for the draw
const solo = (st, p, m) => {
  if (m.a === 'seat') {
    const rich = { risk: 3, mid: 2, safe: 1 }
    const empty = st.tasks.map((_, k) => k).filter((k) => !st.order.some((x) => st.seats[x] === k)).sort((a, b) => rich[st.tasks[b].tier] - rich[st.tasks[a].tier])
    return empty.length ? { a: 'seat', k: empty[0] } : m
  }
  return act(st, p, m, (s, x, y) => ({ do: 'work', trick: item('dress')(s, x) || wager(s, x) || y.trick }))
}
export const HABITS = {
  solo,
  noArrow: without(['shoot']),
  shootAll: only(leaderErrand),
  noBoast: (st, p, m) => act(st, p, m, () => ({ do: 'work' })),
  helpAll: only(help),
  guard: only(item('guard')),
  dress: only(item('dress')),
  buff: only((s, x) => (s.boosted?.[x] === s.round - 1 ? null : item('buff')(s, x))), // every other day, the most allowed
  noShop: without(['dress', 'guard', 'buff']),
  noTrick: (st, p, m) => act(st, p, m, () => ({ trick: null })),
  noRoom: without(['spy', 'bet', 'arrow', 'party', 'sister']),
  onlyBet: only(wager),
}

export function play(n, settings = {}, habits = {}, tweak = null) {
  const st = E.create(ids(n), settings, ctx)
  tweak?.(st)
  const seen = { demotions: 0, leader5: null, tasks: 0, passed: 0, arrows: 0 }
  let guard = 0, counted = 0
  while (st.phase !== 'over' && guard++ < 3000) {
    let moved = false
    for (const p of st.order) {
      let m = E.botMove(st, p)
      if (m && habits[p]) m = habits[p](st, p, m)
      if (!m) continue
      E.handle(st, p, m, ctx)
      moved = true
    }
    if (st.results && st.results.round > counted) {
      counted = st.results.round
      seen.demotions += st.results.moves.filter((x) => !x.up).length
      seen.tasks += st.results.tasks.filter((x) => x.team.length).length
      seen.passed += st.results.tasks.filter((x) => x.pass).length
      seen.arrows += st.shooters.length
      if (counted === 5) seen.leader5 = E.ranking(st)[0]
    }
    if (!moved) E.handle(st, st.order[0], { a: 'next' }, host)
  }
  return { st, ...seen }
}

export function shape(n, settings, games = 500) {
  const rounds = []
  let demotions = 0, tasks = 0, passed = 0, arrows = 0, led = 0, ledWon = 0
  for (let i = 0; i < games; i++) {
    const g = play(n, settings)
    rounds.push(g.st.round)
    demotions += g.demotions; tasks += g.tasks; passed += g.passed; arrows += g.arrows
    if (g.leader5) { led += 1; if (g.st.winners.includes(g.leader5)) ledWon += 1 }
  }
  rounds.sort((a, b) => a - b)
  return {
    n, median: rounds[games >> 1], p90: rounds[Math.floor(games * 0.9)], overtime: rounds.filter((r) => r > E.paceOf(settings?.edition === 'advanced').overtime).length / games,
    demotions: demotions / games, success: passed / tasks, arrows: arrows / games, leader5: ledWon / Math.max(1, led),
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

// the smaller house's share of wins at an odd table
export function smallSide(n, settings, games = 2000, tweak = null) {
  let wins = 0
  for (let i = 0; i < games; i++) {
    let small = null
    const g = play(n, { ...settings, mode: 'faction' }, {}, (st) => { tweak?.(st); small = Object.values(st.party).filter((x) => x === 'peony').length === Math.floor(n / 2) ? 'peony' : 'crab' })
    if (g.st.party[g.st.winner] === small) wins += 1
  }
  return wins / games
}
