import { describe, it, expect } from 'vitest'
import { BOTS } from './bots'
import { MINI } from './registry'
import * as T from '../territory/engine'
import { territoryPlan } from './bots'

// Drive a whole game with bots only; the host loop is simulated (timers fire when nothing else can progress).
function play(game, n) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    if (game === 'werewolf') st.nightAt = 0
    for (const id of ids) { const m = BOTS[game](st, id); if (m) { G.handle(st, id, { type: 'mg', ...m }, ctx(id)); acted = true } }
    if (!acted) G.onTimer?.(st, tm || 't', ctx())
  }
  return st.phase
}
describe('computer players', () => {
  for (const [g, n] of [['werewolf', 6], ['take5', 4], ['auction', 4], ['camel', 4], ['monopoly', 4]]) {
    it(`bots finish a full ${g} game`, () => { expect(play(g, n)).toBe('over') })
  }
})

describe('territory bots', () => {
  it('bot plans are always legal and finish the game', () => {
    for (let g = 0; g < 20; g++) {
      const ids = ['a', 'b', 'c', 'd'], st = T.create(ids, { rounds: 6 })
      for (let i = 0; i < 40 && st.phase !== 'over'; i++) {
        if (st.phase === 'plan') ids.forEach((id) => { if (!st.players[id].locked) { const { bids, trap } = territoryPlan(st, id); const e = T.submit(st, id, bids, trap) && T.submit(st, id, bids, null); expect(e || null).toBe(null) } })
        else T.nextRound(st)
      }
      expect(st.phase).toBe('over')
    }
  })
  it('humanOnly games have no bot', async () => { const { BOTS } = await import('./bots'); for (const g of ['telephone', 'fakeartist', 'justone', 'bomb']) expect(BOTS[g]).toBeUndefined() })
})
