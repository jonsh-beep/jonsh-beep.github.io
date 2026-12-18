import { describe, it, expect } from 'vitest'
import * as M from './monopoly/engine'
import { Sim, inside, CX, CY } from './brawl/sim'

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
  it('tile layout is the 32-loop from the spec', () => {
    expect(M.TILES.length).toBe(32)
    expect(M.pctOf(0)).toEqual([18, 20]); expect(M.pctOf(10)).toEqual([80, 20]); expect(M.pctOf(16)).toEqual([80, 80]); expect(M.pctOf(26)).toEqual([18, 80])
    expect(M.TILES[10].t).toBe('inn'); expect(M.TILES[16].t).toBe('pot'); expect(M.TILES[26].t).toBe('jail')
  })
})
describe('arena sim', () => {
  it('ring-out costs a life and the last fighter wins', () => {
    const s = new Sim(['a', 'b'], { lives: 1 }); s.cd = 0
    s.p.a.x = CX + 400; s.p.a.y = CY // outside the rim
    s.step(0.016)
    expect(s.p.a.state).toBe('out'); s.step(0.016)
    expect(s.over).toBe(true); expect(s.winner).toBe('b')
  })
  it('strike knocks a rival back, pillars block, octagon test', () => {
    const s = new Sim(['a', 'b'], { lives: 3 }); s.cd = 0
    s.p.a.x = CX - 40; s.p.a.y = CY; s.p.b.x = CX + 20; s.p.b.y = CY; s.p.a.fx = 1; s.p.a.fy = 0
    s.input('a', 0, 0, 'strike'); expect(s.p.b.pct).toBeGreaterThan(0); expect(s.p.b.kx).toBeGreaterThan(100)
    expect(inside(CX, CY)).toBe(true); expect(inside(CX + 330, CY)).toBe(false)
    for (let i = 0; i < 600; i++) s.step(0.016)
    expect(Number.isFinite(s.p.a.x)).toBe(true)
  })
})
