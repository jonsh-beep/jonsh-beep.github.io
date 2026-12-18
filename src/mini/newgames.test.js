import { describe, it, expect } from 'vitest'
import * as M from './monopoly/engine'

describe('monopoly engine', () => {
  it('plays full games to completion with random legal actions', () => {
    for (let g = 0; g < 30; g++) {
      const ids = ['a', 'b', 'c', 'd'].slice(0, 2 + (g % 3))
      const ctx = { isHost: true, timer() {} }
      const st = M.create(ids, { money: 1500, mode: g % 2 ? 'last' : 'r15' }, ctx)
      let guard = 0
      while (st.phase !== 'over' && guard++ < 60000) {
        const p = M.cur(st)
        if (st.phase === 'roll') M.handle(st, p, { a: 'roll' }, ctx)
        else if (st.phase === 'buy') M.handle(st, p, { a: Math.random() < 0.7 ? 'buy' : 'skip' }, ctx)
        else if (st.phase === 'upgrade') M.handle(st, p, { a: 'upgrade' }, ctx)
        else if (st.phase === 'auction') { const q = ids[Math.floor(Math.random() * ids.length)]; M.handle(st, q, { a: 'bid', amt: st.auction.bid + 10 }, ctx); M.onTimer(st, 'tm', ctx) }
        else M.onTimer(st, 'tm', ctx)
        for (const i of ids) { expect(Number.isFinite(st.cash[i])).toBe(true); if (st.alive[i]) expect(st.cash[i]).toBeGreaterThanOrEqual(0) }
      }
      expect(st.phase).toBe('over'); expect(st.winner).toBeTruthy()
    }
  })
  it('32-tile loop with specials at the corners', () => {
    expect(M.TILES.length).toBe(32)
    expect(M.TILES[10].t).toBe('inn'); expect(M.TILES[16].t).toBe('pot'); expect(M.TILES[26].t).toBe('jail')
    for (let i = 0; i < 32; i++) { const [x, y] = M.pctOf(i); expect(x).toBeGreaterThan(5); expect(x).toBeLessThan(95); expect(y).toBeGreaterThan(5); expect(y).toBeLessThan(95) }
  })
})
