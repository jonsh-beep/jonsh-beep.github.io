// Generic sound cues for every mini game, derived from how the public state changes.
// Games just need to expose the usual fields (phase, scores, voted/written/... lists, strikes, health, outcome, winner...).
const LISTS = ['voted', 'written', 'locked', 'answered', 'bidded', 'decided', 'done', 'passed']
const len = (x) => (Array.isArray(x) ? x.length : 0)
const sum = (o) => (o && typeof o === 'object' ? Object.values(o).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0) : 0)

export function miniSound(a, b, sfx) {
  if (!b) return
  if (!a) return void sfx.turn()
  // end of game
  if (b.phase === 'over' && a.phase !== 'over') {
    const lost = b.winner === false || b.outcome === 'boom' || b.winner === 'evil' && false
    return void setTimeout(() => (lost ? sfx.lose() : sfx.fanfare()), 300)
  }
  // co-op games: progress / damage
  if (b.hits > a.hits) { sfx.boom(); setTimeout(() => sfx.bad(), 120); return }
  if (b.oks > a.oks) { sfx.good(); setTimeout(() => sfx.laser(), 60); return }
  if (b.strikes > a.strikes) { sfx.bad(); return }
  if (b.health < a.health) { sfx.boom(); return }
  if (b.outcome && b.outcome !== a.outcome) { b.outcome === 'defused' ? sfx.fanfare() : (sfx.boom(), setTimeout(() => sfx.lose(), 500)); return }
  if (b.stage > a.stage || b.done > a.done && typeof b.done === 'number') return void sfx.good()
  // phase change: reveals sound dramatic, new rounds ding
  if (b.phase !== a.phase) {
    if (/reveal|result|questresult|votereveal|roundend/.test(b.phase)) sfx.reveal()
    else sfx.turn()
    return
  }
  // scoring (competitive games)
  const sa = sum(a.scores), sb = sum(b.scores)
  if (sb > sa) return void sfx.good()
  // someone locked in / submitted
  if (LISTS.some((k) => len(b[k]) > len(a[k]))) return void sfx.pop()
  // a new turn / leader / current player
  if ((b.turn && b.turn !== a.turn) || (b.current && b.current !== a.current) || (b.leader && b.leader !== a.leader) || (b.actor && b.actor !== a.actor)) sfx.turn()
  else if (len(b.chain) > len(a.chain) || len(b.strokes) > len(a.strokes) || len(b.log) > len(a.log)) sfx.pop()
}

// ticks during the last seconds of any timed phase
export function countdownTick(mg, sfx) {
  if (!mg || !mg.deadline || mg.phase === 'over') return
  const s = Math.ceil((mg.deadline - Date.now()) / 1000)
  if (s > 0 && s <= 5) sfx.tick()
}
