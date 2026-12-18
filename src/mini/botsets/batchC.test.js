import { describe, it, expect } from 'vitest'
import { BOTS_C } from './batchC'
import { MINI } from '../registry'

function play(game, n) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of ids) {
      const m = BOTS_C[game](st, id)
      if (m) { const err = G.handle(st, id, { type: 'mg', ...m }, ctx(id)); expect(err).toBeFalsy(); acted = true }
    }
    if (!acted) G.onTimer?.(st, tm || 't', ctx())
  }
  return st.phase
}
describe('batch C bots', () => {
  for (const [g, n] of [['idiom', 4], ['incan', 5], ['quiplash', 4], ['coup', 5], ['coup', 4], ['incan', 4]]) {
    it(`bots finish a full ${g} game (${n})`, () => { for (let k = 0; k < 5; k++) expect(play(g, n)).toBe('over') })
  }
})
