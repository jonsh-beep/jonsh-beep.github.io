import { describe, it, expect } from 'vitest'
import * as V from './engine'

const ctx = { isHost: true, timer() {} }
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + (i + 1))
const playOut = (st) => { let guard = 0; while (st.phase === 'turn' && guard++ < 2000) V.handle(st, st.turn, V.botMove(st, st.turn) || { a: 'season' }, ctx); return st }

describe('spirit glade, abyss edition', () => {
  it('runs five seasons, opens the rift in winter and hands out awards', () => {
    for (let g = 0; g < 40; g++) {
      const st = playOut(V.create(ids(2 + (g % 3)), { mode: 'abyss' }, ctx))
      expect(st.phase).toBe('over')
      expect(st.order.every((p) => st.season[p] === 4 && st.city[p].length <= 15 && st.workers[p] <= 5)).toBe(true)
      expect(st.deepOpen).toBe(true)
      expect(st.awards).toHaveLength(3)
      expect(Object.values(st.res).every((r) => Object.values(r).every((n) => n >= 0))).toBe(true)
    }
  })
  it('lasts clearly longer than the standard game', () => {
    const turns = (mode) => { let n = 0; for (let g = 0; g < 20; g++) n += playOut(V.create(ids(3), { mode }, ctx)).turns; return n }
    expect(turns('abyss')).toBeGreaterThan(turns('standard') * 1.5)
  })
  it('keeps deep cards and the rift shut before winter', () => {
    const st = V.create(ids(2), { mode: 'abyss' }, ctx)
    st.res.p1 = { timber: 9, resin: 9, pebble: 9, berry: 9, crystal: 9 }
    expect(V.canPlay(st, 'p1', { k: 'rift' })).toBe(false)
    expect(V.spotOpen(st, 'p1', 'crystal')).toBe(false)
    st.season.p1 = 3
    expect(V.canPlay(st, 'p1', { k: 'rift' })).toBe(true)
    expect(V.spotOpen(st, 'p1', 'crystal')).toBe(true)
  })
  it('counts card bonuses', () => {
    expect(V.cityScore([{ k: 'lighthouse' }, { k: 'farm' }, { k: 'mine' }, { k: 'mole' }])).toBe(6 + 1 + 2 + 1 + 2)
  })
})
