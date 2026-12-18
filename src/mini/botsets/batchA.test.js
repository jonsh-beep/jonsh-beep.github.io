import { describe, it, expect } from 'vitest'
import { BOTS_A } from './batchA'
import { MINI } from '../registry'

function play(game, n, opts = {}) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults, ...opts }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of ids) { const m = BOTS_A[game](st, id); if (m) { G.handle(st, id, { type: 'mg', ...m }, ctx(id)); acted = true } }
    if (!acted) G.onTimer?.(st, tm || 't', ctx())
  }
  return st
}
describe('batch A bots', () => {
  for (const [g, n, o] of [['telephone', 4, {}], ['telephone', 5, { mode: 'serial' }], ['fakeartist', 5, {}], ['wavelength', 4, {}], ['trivia', 4, {}]]) {
    it(`bots finish a full ${g} game ${o.mode || ''}`, () => { expect(play(g, n, o).phase).toBe('over') })
  }
  it('telephone chains are filled by bots, not timeouts', () => {
    const st = play('telephone', 4)
    expect(st.chains.every((c) => c.entries.every((e) => !e.auto))).toBe(true)
  })
})
