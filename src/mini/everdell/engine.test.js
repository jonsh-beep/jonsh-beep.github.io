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

describe('spirit glade at big tables', () => {
  it('takes up to 10 players', () => {
    expect(V.create(ids(10), {}, ctx).error).toBeUndefined()
    expect(V.create(ids(11), {}, ctx).error).toBeTruthy()
    expect(V.create(ids(1), {}, ctx).error).toBeTruthy()
  })
  it('keeps the original numbers for 2-4', () => {
    for (let n = 2; n <= 4; n++) {
      const st = V.create(ids(n), {}, ctx)
      expect(st.order.map((p) => st.hand[p].length)).toEqual(Array(n).fill(6))
      expect([st.meadow.length, st.deck.length + st.meadow.length + st.order.reduce((s, p) => s + st.hand[p].length, 0), V.turnMs(n), V.turnCapFor('standard', n)]).toEqual([6, 96, 60000, 300])
    }
  })
  for (const [n, hands, cards, ms] of [[5, Array(5).fill(6), 128, 40000], [10, Array(10).fill(6), 240, 30000]]) {
    it(`deals ${n} players and lets all of them use one spot`, () => {
      const st = V.create(ids(n), {}, ctx)
      expect(st.order.map((p) => st.hand[p].length)).toEqual(hands)
      expect(st.meadow).toHaveLength(8)
      expect(st.deck.length + 8 + hands.reduce((a, b) => a + b)).toBe(cards)
      expect(V.turnMs(n)).toBe(ms)
      st.order.forEach((p) => { st.turn = p; expect(V.handle(st, p, { a: 'work', spot: 'pebble' }, ctx)).toBeNull() })
      expect(V.spotOpen(st, st.order[0], 'pebble')).toBe(false) // one of your own a season
      expect(V.spotOpen(st, st.order[0], 'timber')).toBe(true)
    })
    it(`finishes whole games with ${n} players, in both editions`, () => {
      for (const mode of ['standard', 'abyss']) for (let g = 0; g < 10; g++) {
        const st = playOut(V.create(ids(n), { mode }, ctx))
        expect(st.phase).toBe('over')
        expect(st.order.every((p) => st.done[p])).toBe(true) // ended on its own, not by the turn cap
        expect(st.deck.length).toBeGreaterThan(0) // nobody ran out of cards
        const uids = [...st.deck, ...st.meadow, ...st.discard, ...st.order.flatMap((p) => [...st.hand[p], ...st.city[p]])].map((c) => c.uid)
        expect(new Set(uids).size).toBe(uids.length)
      }
    })
  }
  it('rewards the runner-up of an award only at 5 or more', () => {
    const run = (n) => {
      const st = V.create(ids(n), { mode: 'abyss' }, ctx)
      st.city.p1 = [{ k: 'mine' }, { k: 'farm' }]; st.city.p2 = [{ k: 'inn' }]
      st.order.forEach((p) => { st.done[p] = true }); st.done.p1 = false; st.season.p1 = 4; st.turn = 'p1'
      V.handle(st, 'p1', { a: 'season' }, ctx)
      return st
    }
    const big = run(5), small = run(4)
    expect(big.phase).toBe('over')
    expect(big.awards.find((a) => a.key === 'build')).toMatchObject({ who: ['p1'], second: ['p2'] })
    expect(V.scoreOf(big, 'p2')).toBe(V.cityScore(big.city.p2) + V.AWARD_2)
    expect(small.awards.find((a) => a.key === 'build').second).toBeUndefined()
    expect(V.scoreOf(small, 'p2')).toBe(V.cityScore(small.city.p2))
  })
})

describe('turn order', () => {
  it('gives everybody one turn a round, in an order drawn for that round', () => {
    const st = V.create(ids(6), {}, ctx)
    const rounds = [[], []]
    for (const [k, r] of rounds.entries()) for (let i = 0; i < 6; i++) {
      r.push(st.turn)
      expect(V.pub(st).queue[0]).toBeTruthy()
      expect(V.handle(st, st.turn, { a: 'work', spot: ['timber', 'resin'][k] }, ctx)).toBeNull()
    }
    for (const r of rounds) expect([...r].sort()).toEqual(ids(6))
  })
})
