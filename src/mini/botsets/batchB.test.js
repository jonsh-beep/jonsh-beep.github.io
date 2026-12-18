import { describe, it, expect, vi, afterEach } from 'vitest'
import { BOTS_B } from './batchB'
import { MINI } from '../registry'

// Drive a whole game with bots only; fake clock advances 250ms per loop so human-like delays elapse.
function play(game, n) {
  let clock = 1_000_000
  vi.spyOn(Date, 'now').mockImplementation(() => clock)
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: clock, timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of ids) { const m = BOTS_B[game](st, id); if (m) { G.handle(st, id, { type: 'mg', ...m }, ctx(id)); acted = true } }
    if (!acted) { clock += 250; if (i % 40 === 39) G.onTimer?.(st, tm || 't', ctx()) }
  }
  return st
}
afterEach(() => vi.restoreAllMocks())
describe('batch B computer players', () => {
  for (const [g, n] of [['codenames', 4], ['codenames', 5], ['likely', 4], ['quicktap', 4], ['justone', 4], ['justone', 5]]) {
    it(`bots finish a full ${g} game (${n})`, () => { expect(play(g, n).phase).toBe('over') })
  }
  it('quicktap bots score points via their own taps', () => {
    const st = play('quicktap', 4)
    expect(Object.values(st.scores).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
  })
})
