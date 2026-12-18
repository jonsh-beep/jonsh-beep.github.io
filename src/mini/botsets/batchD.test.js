import { describe, it, expect } from 'vitest'
import { BOTS_D } from './batchD'
import { MINI } from '../registry'

function play(game, n) {
  const G = MINI[game], ids = Array.from({ length: n }, (_, i) => 'bot-' + (i + 1))
  let tm = null
  const ctx = (pid) => ({ pid, isHost: false, now: Date.now(), timer: (name, ms) => { tm = ms ? name : null } })
  const st = G.create(ids, { ...G.defaults }, ctx())
  for (let i = 0; i < 20000 && st.phase !== 'over'; i++) {
    let acted = false
    for (const id of ids) { const m = BOTS_D[game](st, id); if (m) { G.handle(st, id, { type: 'mg', ...m }, ctx(id)); acted = true } }
    if (!acted) G.onTimer?.(st, tm || 't', ctx())
  }
  return st
}
describe('batch D bots', () => {
  for (const [g, ns] of [['avalon', [5, 6, 8]], ['chaos', [2, 4, 6]], ['liars', [3, 4, 6]]]) {
    for (const n of ns) it(`${g} with ${n} bots reaches over`, () => { for (let k = 0; k < 5; k++) expect(play(g, n).phase).toBe('over') })
  }
  it('never throws on junk state', () => { for (const b of Object.values(BOTS_D)) expect(b({}, 'x')).toBeNull() })
})
