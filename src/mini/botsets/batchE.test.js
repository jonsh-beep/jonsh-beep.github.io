import { describe, it, expect } from 'vitest'
import { BOTS_E } from './batchE'
import { MINI } from '../registry'

function play(game, n) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of ids) {
      const m = BOTS_E[game](st, id)
      if (m) { const err = G.handle(st, id, { type: 'mg', ...m }, ctx(id)); expect(err).toBeFalsy(); acted = true }
    }
    if (!acted) G.onTimer?.(st, tm || 't', ctx())
  }
  return st
}
describe('batch E bots', () => {
  for (const [g, n] of [['cashguns', 5], ['wits', 4], ['stock', 5], ['thief', 5]]) {
    it(`bots finish a full ${g} game`, () => { for (let k = 0; k < 5; k++) expect(play(g, n).phase).toBe('over') })
  }
})
