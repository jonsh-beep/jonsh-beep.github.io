// Plays whole games between computer players, to check how long a mode runs and whether it stays a contest.
import * as E from './engine'

const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0

// `rules` lets an older copy of the engine be measured the same way
export function simulate(mode, players = 4, games = 100, rules = E) {
  const ids = Array.from({ length: players }, (_, i) => 'p' + i), ctx = { timer() {} }
  const turns = [], wins = ids.map(() => 0), dry = [], first = [], behind = []
  let capped = 0, rolls = 0, empty = 0, leaderGames = 0, leaderWins = 0
  for (let g = 0; g < games; g++) {
    const st = rules.create(ids, { ...rules.defaults, mode }, ctx)
    const streak = ids.map(() => 0), longest = ids.map(() => 0), mine = ids.map(() => 0), firstAt = ids.map(() => null), deficit = ids.map(() => 0)
    let roll = 0, leader = null
    for (let i = 0; i < 40000 && st.phase !== 'over'; i++) {
      const at = ids.indexOf(st.turn)
      const who = st.turn, m = rules.botMove(st, who)
      if (m.a === 'buy' || m.a === 'pass') mine[at]++
      rules.handle(st, who, m, ctx)
      if (leader === null && st.lap === 10) leader = ids.reduce((a, p) => (rules.wealth(st, p) > rules.wealth(st, a) ? p : a))
      if (st.rollNo !== roll && ['buy', 'steal', 'over'].includes(st.phase)) {
        roll = st.rollNo
        // the roller's own roll brought them no coin and nothing to take
        rolls++
        if (st.phase === 'buy' && !st.flows.some((f) => f.to === who && f.n > 0 && f.k !== 'alms')) empty++
        ids.forEach((p, j) => { if (st.flows.some((f) => f.to === p && f.n > 0)) streak[j] = 0; else longest[j] = Math.max(longest[j], ++streak[j]) })
      }
      const lead = Math.max(...ids.map((p) => st.marks[p].length))
      ids.forEach((p, j) => { deficit[j] = Math.max(deficit[j], lead - st.marks[p].length); if (firstAt[j] === null && st.marks[p].length) firstAt[j] = mine[j] })
    }
    const w = ids.indexOf(st.winner)
    wins[w]++
    if (!rules.won(st, st.winner)) capped++
    if (leader !== null) { leaderGames++; if (leader === st.winner) leaderWins++ }
    turns.push(st.turnNo / players); behind.push(deficit[w]); dry.push(Math.max(...longest))
    first.push(median(firstAt.filter((x) => x !== null)))
  }
  return {
    turns: median(turns), // turns per player
    seatSpread: (Math.max(...wins) - Math.min(...wins)) / games, // gap between the luckiest and unluckiest seat
    comeback: Math.max(...behind), // most landmarks a winner was ever behind
    dry: median(dry), // longest run of rolls that paid a player nothing
    firstMark: median(first), // own turns until the first landmark
    capped: capped / games, // games stopped by the turn limit
    empty: empty / rolls, // share of own rolls that brought nothing
    wins: wins.map((n) => n / games), // by seat
    leaderWins: leaderGames ? leaderWins / leaderGames : 0, // how often whoever leads at round 10 wins
  }
}
