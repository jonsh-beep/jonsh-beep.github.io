// Plays whole games between computer players, to check how long a mode runs and whether it stays a contest.
import * as E from './engine'

const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0

export function simulate(mode, players = 4, games = 100) {
  const ids = Array.from({ length: players }, (_, i) => 'p' + i), ctx = { timer() {} }
  const turns = [], wins = ids.map(() => 0), dry = [], first = [], behind = []
  let capped = 0
  for (let g = 0; g < games; g++) {
    const st = E.create(ids, { ...E.defaults, mode }, ctx)
    const streak = ids.map(() => 0), longest = ids.map(() => 0), mine = ids.map(() => 0), firstAt = ids.map(() => null), deficit = ids.map(() => 0)
    let roll = 0
    for (let i = 0; i < 40000 && st.phase !== 'over'; i++) {
      const at = ids.indexOf(st.turn)
      const m = E.botMove(st, st.turn)
      if (m.a === 'buy' || m.a === 'pass') mine[at]++
      E.handle(st, st.turn, m, ctx)
      if (st.rollNo !== roll && st.phase === 'buy') {
        roll = st.rollNo
        ids.forEach((p, j) => { if (st.flows.some((f) => f.to === p && f.n > 0)) streak[j] = 0; else longest[j] = Math.max(longest[j], ++streak[j]) })
      }
      const lead = Math.max(...ids.map((p) => st.marks[p].length))
      ids.forEach((p, j) => { deficit[j] = Math.max(deficit[j], lead - st.marks[p].length); if (firstAt[j] === null && st.marks[p].length) firstAt[j] = mine[j] })
    }
    const w = ids.indexOf(st.winner)
    wins[w]++
    if (!E.won(st, st.winner)) capped++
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
  }
}
