import { describe, it, expect } from 'vitest'
import { MINI } from './registry'
import { BOTS } from './bots'
import { BOTS_B } from './botsets/batchB'
import { WAITS, waitKey } from './waits'

const ctxFor = (S, isHost = false) => (pid) => ({ pid, isHost, now: Date.now(), timer: (name, ms) => { S.tm = ms ? name : null } })

// play with computer players until the game is sitting on the wanted screen
function reach(game, phase) {
  const G = MINI[game], bot = BOTS[game] || BOTS_B[game], // One Clue ships without computer players; the test borrows one
        n = Math.min(G.max, Math.max(G.min, 5))
  for (let tries = 0; tries < 60; tries++) {
    const ids = Array.from({ length: G.counts ? G.counts.at(-1) : n }, (_, i) => 'bot-' + (i + 1)), S = { tm: null }, ctx = ctxFor(S)
    const st = G.create(ids, { ...G.defaults }, ctx())
    for (let steps = 0; steps < 6000 && st.phase !== 'over'; steps++) {
      if (st.phase === phase) return { G, st, ids, S }
      let acted = false
      if (bot) for (const id of ids) { const m = bot(st, id); if (m && !G.handle(st, id, { type: 'mg', ...m }, ctx(id))) acted = true; if (st.phase === phase) return { G, st, ids, S } }
      if (!acted) G.onTimer?.(st, S.tm || 't', ctx())
    }
  }
  return null
}

describe('ready buttons on the waiting screens', () => {
  for (const [game, phases] of Object.entries(WAITS)) {
    for (const phase of phases) {
      it(`${game} moves on from ${phase}`, () => {
        const found = reach(game, phase)
        expect(found, `never reached ${phase}`).not.toBeNull()
        const { G, st, ids, S } = found
        st.deadline ??= 0
        const before = waitKey(game, st)
        expect(before).not.toBeNull()
        const last = ids.at(-1)
        // a deadline is only told apart by the millisecond, so move the old one back
        st.deadline -= 1
        const marked = waitKey(game, st)
        expect(G.handle(st, last, { type: 'mg', a: 'next' }, ctxFor(S, true)(last)) || null).toBeNull()
        expect(waitKey(game, st)).not.toBe(marked)
      })
    }
  }
})
