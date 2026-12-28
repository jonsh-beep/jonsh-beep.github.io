import { describe, it, expect, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'
import { simulate } from './sim'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const fresh = (n = 3) => E.create(ids(n), { ...E.defaults }, ctx())
const toBuy = (st) => { st.phase = 'buy' }

describe('payouts', () => {
  it('pays the right people for each shop type', () => {
    const st = fresh(3)
    st.shops.p1 = { tea: 1 }; st.shops.p2 = { lotus: 1 }
    E.settle(st, 'p0', 3) // p0 own bun pays 1, p1 tea takes 1 from p0
    expect(st.coins).toEqual({ p0: 3, p1: 4, p2: 3 })
    E.settle(st, 'p0', 5) // lotus pays p2 on anyone's roll
    expect(st.coins.p2).toBe(5)
    E.settle(st, 'p1', 2) // p0's bun only fires on p0's roll
    expect(st.coins.p0).toBe(3)
  })
  it('take shops resolve first and never push anyone below zero', () => {
    const st = fresh(2)
    st.coins = { p0: 1, p1: 0 }; st.shops.p1 = { hotpot: 3 }
    st.shops.p0 = { bazaar: 1, candy: 2 }
    E.settle(st, 'p0', 9)
    expect(st.coins).toEqual({ p0: 1, p1: 1 }) // p0 paid the only coin, then got the broke coin
    E.settle(st, 'p0', 11)
    expect(st.coins.p0).toBe(1 + 2 * 2)
  })
  it('arch, per-shop bonuses and the puppet tent', () => {
    const st = fresh(3)
    st.shops.p0 = { bun: 2, sugar: 1, candy: 3, puppet: 1 }
    st.marks.p0 = ['arch']
    expect(E.earn(st, 'p0', 'bun')).toBe(4)
    expect(E.earn(st, 'p0', 'sugar')).toBe(9)
    E.settle(st, 'p0', 6)
    expect(st.coins).toEqual({ p0: 7, p1: 1, p2: 1 })
  })
})

describe('turns', () => {
  it('one purchase per turn, with stock and unique limits', () => {
    const st = fresh(2)
    expect(E.handle(st, 'p1', { a: 'roll' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx())).toBeTruthy() // no station yet
    expect(E.handle(st, 'p0', { a: 'roll' }, ctx())).toBe(null)
    expect(st.phase).toBe('buy')
    st.coins.p0 = 30; st.shops.p0.puppet = 1
    expect(E.handle(st, 'p0', { a: 'buy', k: 'puppet' }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'buy', k: 'station' }, ctx())).toBe(null)
    expect(st.turn).toBe('p1')
    expect(st.coins.p0).toBe(26)
  })
  // everyone after the current player passes, so the round is played out
  const playOut = (st) => { while (st.phase !== 'over') { const p = st.turn; toBuy(st); E.handle(st, p, { a: 'pass' }, ctx()); if (p === st.order.at(-1)) break } }
  it('the fourth landmark wins once the round is played out, and tops the score list', () => {
    const st = fresh(3)
    st.marks.p0 = ['station', 'arch', 'stage']; st.coins.p0 = 22; toBuy(st)
    expect(E.handle(st, 'p0', { a: 'buy', k: 'tower' }, ctx())).toBe(null)
    expect([st.phase, st.turn, E.pub(st).closing]).toEqual(['roll', 'p1', ['p0']])
    expect(st.events.at(-1)).toMatchObject({ k: 'final', pid: 'p0' })
    playOut(st)
    expect([st.phase, st.winner, E.pub(st).closing]).toEqual(['over', 'p0', []])
    const s = E.pub(st).scores
    expect(s.p0).toBeGreaterThan(Math.max(s.p1, s.p2))
  })
  it('a later seat that also gets there in the same round is compared, and the last seat ends it at once', () => {
    const st = fresh(3)
    st.marks.p0 = ['station', 'arch', 'stage']; st.coins.p0 = 22; toBuy(st)
    E.handle(st, 'p0', { a: 'buy', k: 'tower' }, ctx())
    st.marks.p1 = ['station', 'arch', 'stage']; st.coins.p1 = 100; toBuy(st)
    E.handle(st, 'p1', { a: 'buy', k: 'tower' }, ctx())
    expect(st.phase).toBe('roll')
    playOut(st)
    expect([st.winner, st.lap]).toEqual(['p1', 1]) // same landmarks and value: more coins left
    const s = fresh(3)
    s.turn = 'p2'; s.marks.p2 = ['station', 'arch', 'stage']; s.coins.p2 = 22; toBuy(s)
    E.handle(s, 'p2', { a: 'buy', k: 'tower' }, ctx())
    expect([s.phase, s.winner]).toEqual(['over', 'p2'])
  })
  it('doubles with the stage give another turn; the tower allows one re-roll', () => {
    const st = fresh(2)
    st.marks.p0 = ['station', 'stage', 'tower']
    const r = Math.random; Math.random = () => 0.5
    try {
      E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx())
      expect(st.phase).toBe('reroll')
      expect(E.handle(st, 'p0', { a: 'reroll', n: 2 }, ctx())).toBe(null)
      expect(st.phase).toBe('buy')
      E.handle(st, 'p0', { a: 'pass' }, ctx())
      expect(st.turn).toBe('p0')
    } finally { Math.random = r }
  })
  it('the turn cap ends a game that nobody is finishing', () => {
    const st = fresh(4)
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.phase).toBe('over')
    expect(st.order).toContain(st.winner)
  })
  it('survives garbage', () => {
    const st = fresh(3)
    for (const m of [null, undefined, 5, 'x', {}, { a: 'buy', k: '__proto__' }, { a: 'buy', k: 'constructor' }, { a: 'roll', n: 1e12 }, { a: [1] }, { a: 'reroll' }, { a: 'keep' }, { a: 'buy', k: {} }]) {
      for (const p of ['p0', 'p1', 'ghost']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
      st.phase = 'buy'; expect(() => E.handle(st, 'p0', m, ctx())).not.toThrow(); st.phase = 'roll'; st.turn = 'p0'
    }
    expect(st.coins.p0).toBeGreaterThanOrEqual(0)
  })
})

describe('computer players', () => {
  it('finish games at every player count', () => {
    for (const n of [2, 3, 4]) for (let g = 0; g < 8; g++) {
      const st = fresh(n)
      let i = 0
      for (; i < 3000 && st.phase !== 'over'; i++) {
        const m = E.botMove(st, st.turn)
        expect(m).toBeTruthy()
        expect(E.handle(st, st.turn, { type: 'mg', ...m }, ctx())).toBe(null)
      }
      expect(st.phase).toBe('over')
      for (const p of st.order) expect(E.botMove(st, p)).toBe(null)
    }
  })
})

describe('screens', () => {
  const t = (zh) => zh, name = (p) => p
  it('render TV, phones and rules', () => {
    const players = ids(4).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    const st = fresh(4)
    st.marks.p0 = ['station', 'tower']; st.shops.p0 = Object.fromEntries(E.SHOP_KEYS.map((k) => [k, 1]))
    const show = () => {
      const u = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(200)
      for (const p of [...ids(4), 'ghost']) renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
    }
    show()
    E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx()); show()
    E.handle(st, 'p0', { a: 'keep' }, ctx()); st.flows = [{ from: 'p1', to: 'p0', n: 2, k: 'tea' }, { from: null, to: 'p2', n: 1, k: 'alms' }]; show()
    st.phase = 'over'; st.winner = 'p0'; show()
    expect(renderToString(h(G.Rules, { big: true })).length).toBeGreaterThan(50)
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})

const night = (n = 3, mode = 'long') => E.create(ids(n), { ...E.defaults, mode }, ctx())
const rig = (faces, run) => { const r = Math.random; let i = 0; Math.random = () => (faces[i++ % faces.length] - 0.5) / 6; try { run() } finally { Math.random = r } }

describe('long nights', () => {
  it('keeps the standard game as it was', () => {
    const st = fresh(3)
    expect(st.mode).toBe('standard')
    expect(Object.keys(st.supply)).toEqual(E.SHOP_KEYS)
    expect(E.pub(st).night).toBeUndefined()
    expect(E.costOf(st, 'tower')).toBe(22)
  })
  it('the Bridge pays each die and the total, once each, for the roller only', () => {
    const st = night()
    st.marks.p0 = ['station']
    st.shops.p0 = { bun: 1, lotus: 1, sugar: 1, candy: 1 }; st.shops.p1 = { lotus: 1 }
    rig([2, 5], () => E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx()))
    expect(st.fired).toEqual([2, 5, 7])
    expect(st.coins).toEqual({ p0: 3 + 2 + 4 + 6, p1: 3, p2: 3 }) // doubled in the long modes: bun on 2, forest on 5, cheese on 7; p1's forest only answers the total
    expect(st.flows.filter((f) => f.via === 'bridge').map((f) => f.k).sort()).toEqual(['bun', 'lotus'])
    st.phase = 'roll'
    st.coins.p0 = 3
    rig([2, 2], () => E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx()))
    expect(st.flows.filter((f) => f.k === 'bun')).toHaveLength(1)
  })
  it('the lantern needs five other landmarks, and wins; three lights in the super night', () => {
    const st = night(2)
    st.coins.p0 = 999; toBuy(st)
    expect(E.canBuy(st, 'p0', 'lantern')).toBe(false)
    st.marks.p0 = ['station', 'arch', 'harbor', 'bank', 'stage']
    E.handle(st, 'p0', { a: 'buy', k: 'lantern' }, ctx())
    expect([st.winner, E.pub(st).closing]).toEqual([null, ['p0']])
    toBuy(st); E.handle(st, 'p1', { a: 'pass' }, ctx())
    expect(st.winner).toBe('p0')
    const s = night(2, 'super')
    s.marks.p0 = ['station', 'arch', 'harbor', 'bank', 'tower']; s.coins.p0 = 999
    for (let i = 1; i <= 3; i++) {
      s.turn = 'p0'; s.phase = 'buy'
      E.handle(s, 'p0', { a: 'buy', k: 'lantern' }, ctx())
      expect(s.beacons.p0).toBe(i)
      expect(E.pub(s).closing.length > 0).toBe(i === 3)
    }
  })
  it('the Harbour pays for a dry roll, and doubles the boats', () => {
    const st = night(2)
    st.marks.p0 = ['station', 'harbor']; st.shops.p0 = { boat: 1 }
    expect(E.earn(st, 'p0', 'boat')).toBe(8)
    st.shops.p0 = { candy: 1 }
    rig([5, 6], () => E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx()))
    expect([st.phase, E.total(st)]).toEqual(['buy', 11]) // no add-2 question any more
    expect(st.flows).toContainEqual({ from: null, to: 'p0', n: E.HARBOUR_DRY.long, k: 'harbor' })
    const paid = night(2, 'super')
    paid.marks.p0 = ['harbor']; paid.shops.p0 = { candy: 1 }
    expect(E.settle(paid, 'p0', 1).some((f) => f.k === 'harbor')).toBe(false) // the wheat paid
    expect(E.settle(paid, 'p0', 11)).toContainEqual({ from: null, to: 'p0', n: E.HARBOUR_DRY.super, k: 'harbor' })
    paid.lap = 20; paid.shops.p1 = { tea: 1 }
    expect(E.settle(paid, 'p0', 15).some((f) => f.k === 'harbor')).toBe(false) // there is a shop to take
  })
  it('the bank turns away one payment a round, and the tax booth is capped', () => {
    const st = night(2)
    st.marks.p0 = ['bank']; st.shops.p1 = { tea: 2, hotpot: 1 }
    E.settle(st, 'p0', 3)
    expect(st.shield.p0).toBe(true)
    expect(st.coins).toEqual({ p0: 3 + 2, p1: 3 }) // the toll is turned away; the bun shop still pays
    expect(E.settle(st, 'p0', 3).some((f) => f.k === 'tea')).toBe(true) // the second toll of the round goes through
    const s = night(2)
    s.shops.p0 = { taxman: 1 }; s.coins = { p0: 0, p1: 100 }
    E.settle(s, 'p0', 8)
    expect(s.coins).toEqual({ p0: E.TAX_CAP, p1: 100 - E.TAX_CAP })
  })
  it('the broke coin grows at round 10 and again at round 15', () => {
    for (const [lap, n] of [[1, 1], [9, 1], [10, 5], [14, 5], [15, 10], [30, 10]]) {
      const st = fresh(2)
      st.lap = lap; st.coins.p0 = 0; st.shops.p0 = {}
      expect(E.settle(st, 'p0', 2).find((f) => f.k === 'alms')?.n, `round ${lap}`).toBe(n)
    }
  })
  it('disasters only come from round 10, and well apart', () => {
    expect(E.nightPool('calm', 9)).not.toContain('disaster')
    expect(E.nightPool('calm', 10)).toContain('disaster')
    expect(E.nightPool('calm', 14, 10)).not.toContain('disaster')
    expect(E.nightPool('calm', 15, 10)).toContain('disaster')
  })
  // finish round `lap - 1` so that a disaster night begins
  const burn = (shops, earned) => {
    const st = night(3)
    st.lap = 11; st.round = 11; st.nextNight = 'disaster'; st.turn = 'p2'; st.coins = { p0: 0, p1: 0, p2: 0 }
    st.shops = shops
    st.ledger = [{ lap: 10, by: 'p0', sum: 1, rows: earned }]
    toBuy(st)
    E.handle(st, 'p2', { a: 'pass' }, ctx())
    return st
  }
  it('a disaster burns the top earner\'s best shop down to three, three at most, with half the price back', () => {
    const rows = [{ from: null, to: 'p0', n: 20, k: 'jade' }, { from: null, to: 'p0', n: 9, k: 'candy' }, { from: null, to: 'p1', n: 10, k: 'jade' }, { from: null, to: 'p1', n: 99, k: 'relief' }]
    const st = burn({ p0: { jade: 8, candy: 9 }, p1: { jade: 8 }, p2: {} }, rows)
    expect(st.night).toBe('disaster')
    expect(st.shops).toEqual({ p0: { jade: 5, candy: 9 }, p1: { jade: 8 }, p2: {} })
    expect(st.disaster.hits).toEqual([{ pid: 'p0', k: 'jade', n: 3, back: 9 }])
    expect(st.coins.p0).toBe(9)
    expect(st.ledger.at(-1).rows).toContainEqual({ from: 'p0', to: null, n: 0, k: 'disaster', key: 'jade', count: 3 })
    expect(st.nextNight).not.toBe('disaster')
  })
  it('a disaster leaves three or fewer of everything alone, and picks a stacked shop over a bigger earner', () => {
    const rows = [{ from: null, to: 'p0', n: 20, k: 'jade' }]
    expect(burn({ p0: { jade: 3, candy: 3 }, p1: {}, p2: {} }, rows).disaster.hits).toEqual([])
    expect(burn({ p0: { jade: 3, candy: 5 }, p1: {}, p2: {} }, rows).disaster.hits).toEqual([{ pid: 'p0', k: 'candy', n: 2, back: 1 }])
    expect(burn({ p0: { jade: 8 }, p1: {}, p2: {} }, []).disaster.hits).toEqual([]) // nobody earned anything
  })
  it('passes the turn quickly when nothing is affordable', () => {
    const st = fresh(2), timer = vi.fn()
    st.coins.p0 = 0; st.shops.p0 = {}
    rig([6], () => E.handle(st, 'p0', { a: 'roll', n: 1 }, { timer }))
    st.coins.p0 = 0
    E.handle(st, 'p0', { a: 'pass' }, { timer })
    st.coins.p1 = 0; st.shops.p1 = {}; st.coins.p0 = 0
    rig([6], () => E.handle(st, 'p1', { a: 'roll', n: 1 }, { timer }))
    expect([st.phase, E.pub(st).skip]).toEqual(['buy', false]) // the broke coin buys a wheat field
    const s = fresh(2)
    s.coins.p0 = 0; s.shops.p0 = { candy: 1 }
    s.supply = Object.fromEntries(Object.keys(s.supply).map((k) => [k, 0]))
    rig([6], () => E.handle(s, 'p0', { a: 'roll', n: 1 }, { timer }))
    expect([s.phase, E.pub(s).skip]).toEqual(['buy', true])
    expect(timer).toHaveBeenLastCalledWith('t', 4000)
  })
  it('nights: rain, fair, price rise and the watch', () => {
    const st = night(2)
    st.shops.p0 = { bun: 1, sugar: 1, candy: 1, lotus: 1 }
    st.night = 'rain'
    expect([E.earn(st, 'p0', 'bun'), E.earn(st, 'p0', 'sugar'), E.earn(st, 'p0', 'candy')]).toEqual([0, 7, 2])
    st.night = 'fair'
    expect(E.earn(st, 'p0', 'lotus')).toBe(8)
    st.night = 'price'; st.supply.bun = 5
    expect([E.costOf(st, 'bun'), E.costOf(st, 'jade')]).toEqual([2, 5])
    // the announced night arrives when the round comes back to the first player
    st.night = 'calm'; st.nextNight = 'watch'; st.coins = { p0: 60, p1: 60 }; st.marks.p1 = ['bank']
    st.turn = 'p1'; st.phase = 'buy'
    E.handle(st, 'p1', { a: 'pass' }, ctx())
    expect([st.round, st.night, st.coins.p0, st.coins.p1]).toEqual([2, 'watch', 50, 60])
    expect(st.nextNight).not.toBe('watch')
  })
  it('computer players finish both, and the night lasts about as long as promised', () => {
    const long = simulate('long', 4, 12), sup = simulate('super', 4, 8)
    expect(long.capped).toBe(0)
    expect(sup.capped).toBe(0)
    expect(long.turns).toBeGreaterThan(18)
    expect(long.turns).toBeLessThan(31)
    expect(sup.turns).toBeGreaterThan(23) // random games: the median of 8 can dip to about 25
    expect(sup.turns).toBeLessThan(41)
  }, 600000)
  it('renders both long nights on TV and phones', () => {
    const t = (zh) => zh, name = (p) => p
    const players = ids(4).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    for (const mode of ['long', 'super']) {
      const st = night(4, mode)
      st.marks.p0 = ['station', 'harbor', 'tower']; st.shops.p0 = Object.fromEntries(Object.keys(E.ALL_SHOPS).map((k) => [k, 1]))
      const show = () => {
        const u = E.pub(st)
        expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(200)
        for (const p of ids(4)) renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
      }
      show()
      rig([5, 6], () => E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx())); show()
      E.handle(st, 'p0', { a: 'keep' }, ctx()); show()
      expect(st.phase).toBe('buy')
      st.night = 'disaster'; st.disaster = { round: 1, who: ['p0'], hits: [{ pid: 'p0', k: 'jade', n: 2, back: 6 }] }
      st.ledger.at(-1).rows.push({ from: 'p0', to: null, n: 0, k: 'disaster', key: 'jade', count: 2 }, { from: null, to: 'p0', n: 6, k: 'insurance', key: 'jade' }, { from: null, to: 'p0', n: 5, k: 'harbor' })
      show()
    }
  })
  it('renders the choice of shop or landmark to take, and the history of it', () => {
    const t = (zh) => zh, name = (p) => p
    const players = ids(3).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    for (const dice of [[6, 6, 3], [6, 6, 5]]) {
      const st = night(3, 'long')
      st.lap = 20; st.marks = { p0: [], p1: ['arch'], p2: [] }
      rig(dice, () => E.handle(st, 'p0', { a: 'roll', n: 3 }, ctx()))
      const phone = () => renderToString(h(G.Phone, { pub: { players, mg: E.pub(st), hostId: 'p0' }, me: { pid: 'p0', mg: E.priv(st, 'p0') }, send: () => {}, t }))
      expect(phone()).toContain(dice[2] === 5 ? '抢一座地标' : '向每家各拿 1 张')
      const { from, k } = E.priv(st, 'p0').stealable[0]
      E.handle(st, 'p0', { a: 'steal', from, k }, ctx())
      expect(phone()).toContain(dice[2] === 5 ? '抢地标 ' : '抢铺 ')
      expect(renderToString(h(G.TV, { v: { players, mg: E.pub(st) }, t, name })).length).toBeGreaterThan(200)
    }
  })
})

describe('money history', () => {
  it('says why every coin moved and keeps the last 3 rounds', () => {
    const st = night(2)
    st.shops.p1 = { tea: 1 }; st.coins.p0 = 20
    rig([3], () => E.handle(st, 'p0', { a: 'roll', n: 1 }, ctx()))
    E.handle(st, 'p0', { a: 'buy', k: 'candy' }, ctx())
    const first = E.pub(st).ledger[0]
    expect(first).toMatchObject({ lap: 1, by: 'p0', sum: 3 })
    expect(first.rows.map((f) => f.k)).toEqual(['tea', 'bun', 'buy'])
    expect(first.rows.at(-1)).toMatchObject({ from: 'p0', n: 1, key: 'candy' })
    for (let i = 0; i < 40; i++) E.handle(st, 'p0', { a: 'next' }, ctx(true))
    const laps = E.pub(st).ledger.map((e) => e.lap)
    expect(Math.max(...laps) - Math.min(...laps)).toBe(E.HISTORY_ROUNDS)
  })
})

describe('comeback gift', () => {
  // end the last player's turn of round `lap`, so the next round starts
  const startRound = (mode, lap, set) => {
    const st = E.create(ids(3), { ...E.defaults, mode }, ctx())
    st.lap = lap - 1; st.turn = 'p2'
    set(st)
    toBuy(st)
    E.handle(st, 'p2', { a: 'pass' }, ctx())
    return st
  }
  const rich = (st) => { st.coins = { p0: 40, p1: 2, p2: 30 } }

  it('pays whoever is worth the least at round 10 in Standard and every 5 rounds after', () => {
    for (const [lap, pays] of [[9, false], [10, true], [11, false], [15, true], [20, true]]) {
      const st = startRound('standard', lap, rich)
      expect(st.lap).toBe(lap)
      expect(st.coins.p1, `round ${lap}`).toBe(pays ? 12 : 2)
      expect(st.coins.p0).toBe(40)
    }
  })
  it('gives more in the long modes and writes it in the history', () => {
    const st = startRound('long', 20, rich)
    expect(st.coins.p1).toBeGreaterThanOrEqual(62)
    expect(st.ledger.at(-1).rows).toContainEqual({ from: null, to: 'p1', n: 60, k: 'relief' })
    expect(E.pub(st).relief).toEqual({ lap: 20, who: ['p1'], n: 60 })
  })
  it('counts shops and landmarks, so an empty purse alone is not poor', () => {
    const st = startRound('standard', 20, (s) => { s.coins = { p0: 0, p1: 5, p2: 9 }; s.marks.p0 = ['tower'] })
    expect(st.relief.who).toEqual(['p1'])
  })
  it('shares between those tied for least, and skips it when all are level', () => {
    expect(startRound('standard', 20, (s) => { s.coins = { p0: 2, p1: 2, p2: 30 } }).relief.who).toEqual(['p0', 'p1'])
    expect(startRound('standard', 20, (s) => { s.coins = { p0: 7, p1: 7, p2: 7 } }).relief).toBeUndefined()
  })
  it('grows each time in the long modes, and stays the same in Standard', () => {
    expect([10, 15, 20].map((l) => E.reliefCoins(l, 'long'))).toEqual([20, 40, 60])
    expect([5, 10, 15, 20].map((l) => E.reliefCoins(l, 'super'))).toEqual([30, 50, 70, 90])
    expect([10, 15, 20].map((l) => E.reliefCoins(l))).toEqual([10, 10, 10])
  })
  it('tells when the next one comes', () => {
    expect([1, 10, 11, 15, 16].map((l) => E.reliefLap(l))).toEqual([10, 10, 15, 15, 20])
    expect([1, 11, 20, 21].map((l) => E.reliefLap(l, 'long'))).toEqual([10, 15, 20, 25])
  })
  it('starts at round 10 in 长夜版 and round 5 in 深夜场', () => {
    expect(startRound('long', 9, rich).relief).toBeUndefined()
    expect(startRound('long', 10, rich).relief.n).toBe(20)
    expect(startRound('super', 4, rich).relief).toBeUndefined()
    expect(startRound('super', 5, rich).relief.n).toBe(30)
    expect([1, 6].map((l) => E.reliefLap(l, 'super'))).toEqual([5, 10])
  })
})

describe('late market', () => {
  const late = (mode = 'long') => {
    const st = E.create(ids(3), { ...E.defaults, mode }, ctx())
    st.lap = 20
    st.night = 'calm'
    st.coins = { p0: 5, p1: 41, p2: 10 }
    return st
  }
  const rollThree = (st, dice) => {
    const spy = vi.spyOn(Math, 'random')
    dice.forEach((d) => spy.mockReturnValueOnce((d - 1) / 6))
    E.handle(st, 'p0', { a: 'roll', n: 3 }, ctx())
    spy.mockRestore()
  }
  it('allows the third die only late', () => {
    const early = fresh(3)
    expect(E.handle(early, 'p0', { a: 'roll', n: 3 }, ctx())).toBeTruthy()
    expect(early.dice).toBeNull()
    const st = late()
    rollThree(st, [1, 1, 1])
    expect(st.dice).toHaveLength(3)
  })
  it('13 takes half from the richest rival', () => {
    const st = late()
    rollThree(st, [6, 6, 1])
    expect(st.coins).toEqual({ p0: 25, p1: 21, p2: 10 })
    expect(st.ledger.at(-1).rows).toContainEqual({ from: 'p1', to: 'p0', n: 20, k: 'raid' })
    expect(st.phase).toBe('buy')
  })
  it('14 raids like 13 does', () => {
    const st = late()
    rollThree(st, [6, 6, 2])
    expect(st.coins).toEqual({ p0: 25, p1: 21, p2: 10 })
    expect(st.phase).toBe('buy')
  })
  it('15 takes one shop from every rival, and the clock picks what nobody chose', () => {
    const st = late()
    st.shops.p1 = { jade: 1, tea: 2 }
    rollThree(st, [6, 6, 3])
    expect([st.phase, st.stealKind]).toEqual(['steal', 'shop'])
    expect(E.handle(st, 'p0', { a: 'steal', from: 'p1', k: 'lotus' }, ctx())).toBeTruthy()
    const auto = structuredClone(st)
    E.handle(st, 'p0', { a: 'steal', from: 'p2', k: 'candy' }, ctx())
    expect([st.phase, st.shops.p2.candy]).toEqual(['steal', 0])
    expect(E.priv(st, 'p0').stealable.every((x) => x.from === 'p1')).toBe(true)
    expect(E.handle(st, 'p0', { a: 'steal', from: 'p2', k: 'bun' }, ctx())).toBeTruthy() // one each
    E.handle(st, 'p0', { a: 'steal', from: 'p1', k: 'tea' }, ctx())
    expect([st.phase, st.shops.p0.tea, st.shops.p1.tea]).toEqual(['buy', 1, 1])
    E.onTimer(auto, 't', ctx())
    expect([auto.phase, auto.shops.p0.jade, auto.shops.p1.jade]).toEqual(['buy', 1, 0])
    expect(auto.ledger.at(-1).rows.filter((r) => r.k === 'steal').map((r) => r.from).sort()).toEqual(['p1', 'p2'])
  })
  it('17 takes a landmark the thief does not have, never the lantern', () => {
    const st = late()
    st.marks = { p0: ['station'], p1: ['station', 'arch'], p2: [] }
    rollThree(st, [6, 6, 5])
    expect([st.phase, st.stealKind]).toEqual(['steal', 'mark'])
    expect(E.priv(st, 'p0').stealable).toEqual([{ from: 'p1', k: 'arch' }])
    expect(E.handle(st, 'p0', { a: 'steal', from: 'p1', k: 'station' }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'steal', from: 'p1', k: 'arch' }, ctx())
    expect([st.marks.p0, st.marks.p1, st.phase]).toEqual([['station', 'arch'], ['station'], 'buy'])
  })
  it('18 takes a shop when there is no landmark to take', () => {
    const st = late()
    rollThree(st, [6, 6, 6])
    expect([st.phase, st.stealKind]).toEqual(['steal', 'shop'])
  })
  it('taking the fourth landmark counts once the round is played out, unless it is taken back first', () => {
    const st = late('standard')
    st.marks = { p0: ['station', 'arch', 'stage'], p1: ['tower'], p2: [] }
    rollThree(st, [6, 6, 5])
    if (st.phase === 'reroll') E.handle(st, 'p0', { a: 'keep' }, ctx())
    E.handle(st, 'p0', { a: 'steal', from: 'p1', k: 'tower' }, ctx())
    expect([st.phase, st.winner, E.pub(st).closing]).toEqual(['buy', null, ['p0']])
    const back = structuredClone(st)
    for (const p of ['p0', 'p1', 'p2']) { toBuy(st); E.handle(st, p, { a: 'pass' }, ctx()) }
    expect([st.phase, st.winner]).toEqual(['over', 'p0'])
    E.handle(back, 'p0', { a: 'pass' }, ctx())
    back.marks = { p0: ['station', 'arch', 'stage'], p1: ['tower'], p2: [] } // p1 takes one back
    for (const p of ['p1', 'p2']) { toBuy(back); E.handle(back, p, { a: 'pass' }, ctx()) }
    expect([back.phase, back.winner, back.lap]).toEqual(['roll', null, 21])
  })
  it('limits the one-each shops and the shelves only before raid hours', () => {
    const st = late()
    st.coins.p0 = 100; st.phase = 'buy'; st.turn = 'p0'
    st.shops.p0 = { puppet: 1 }; st.supply.puppet = 0; st.supply.jade = 0
    expect([E.canBuy(st, 'p0', 'puppet'), E.canBuy(st, 'p0', 'jade')]).toEqual([true, true])
    st.lap = 14
    expect([E.canBuy(st, 'p0', 'puppet'), E.canBuy(st, 'p0', 'jade')]).toEqual([false, false])
  })
  it('pays each copy of a purple shop', () => {
    const st = late()
    st.coins = { p0: 0, p1: 20, p2: 20 }
    st.shops = { p0: { puppet: 2 }, p1: {}, p2: {} }
    E.settle(st, 'p0', 6)
    expect(st.coins).toEqual({ p0: 8, p1: 16, p2: 16 })
  })
  it('restocks at round 10 and every five rounds, in every mode', () => {
    for (const [lap, filled] of [[9, false], [10, true], [12, false], [15, true], [20, true]]) {
      const st = E.create(ids(3), { ...E.defaults, mode: 'long' }, ctx())
      st.lap = lap - 1; st.turn = 'p2'; st.supply.jade = 0; st.supply.tea = 5
      toBuy(st)
      E.handle(st, 'p2', { a: 'pass' }, ctx())
      expect([st.supply.jade, st.supply.tea], `round ${lap}`).toEqual([filled ? 3 : 0, 5])
    }
  })
  it('lets one player own several Tax Booths, each raising what it takes', () => {
    const st = E.create(ids(2), { ...E.defaults, mode: 'long' }, ctx())
    st.coins = { p0: 30, p1: 60 }
    st.shops.p0 = { taxman: 1 }
    st.turn = 'p0'
    expect(E.canBuy(st, 'p0', 'taxman')).toBe(true)
    st.shops.p0.taxman = 2
    E.settle(st, 'p0', 8)
    expect(st.coins).toEqual({ p0: 40, p1: 50 })
  })
})

describe('the Bank', () => {
  it('turns away the biggest charge, not the first in line, and only once a round', () => {
    const st = E.create(ids(3), { ...E.defaults, mode: 'long' }, ctx())
    st.coins = { p0: 20, p1: 0, p2: 0 }
    st.marks.p0 = ['bank']
    st.shops = { p0: {}, p1: { hotpot: 3 }, p2: { hotpot: 1 } } // p2 played just before p0, so is first in line
    const flows = E.settle(st, 'p0', 9)
    expect(flows).toContainEqual({ from: 'p0', to: 'p1', n: 0, k: 'shield' })
    expect(st.coins).toEqual({ p0: 18, p1: 0, p2: 2 })
    E.settle(st, 'p0', 9)
    expect(st.coins).toEqual({ p0: 10, p1: 6, p2: 4 })
  })
  it('still pays a collector who owns a Bank too, out of the bank', () => {
    const st = E.create(ids(3), { ...E.defaults, mode: 'long' }, ctx())
    st.coins = { p0: 20, p1: 0, p2: 0 }
    st.marks = { p0: ['bank'], p1: ['bank'], p2: [] }
    st.shops = { p0: {}, p1: { hotpot: 3 }, p2: {} }
    const flows = E.settle(st, 'p0', 9)
    expect(flows).toContainEqual({ from: 'p0', to: 'p1', n: 0, k: 'shield' })
    expect(flows).toContainEqual({ from: null, to: 'p1', n: 6, k: 'hotpot', covered: 'p0' })
    expect(st.coins).toEqual({ p0: 20, p1: 6, p2: 0 })
  })
})

describe('the Tax Booth discount', () => {
  const make = (booths) => {
    const st = E.create(ids(3), { ...E.defaults, mode: 'long' }, ctx())
    st.coins = { p0: 30, p1: 0, p2: 0 }
    st.shops = { p0: { taxman: booths }, p1: { hotpot: 3 }, p2: {} }
    return st
  }
  it('takes one coin a booth off what its owner is charged, three at most', () => {
    for (const [booths, paid] of [[0, 6], [1, 5], [2, 4], [3, 3], [5, 3]]) {
      const st = make(booths)
      E.settle(st, 'p0', 9)
      expect(st.coins.p0, `${booths} booths`).toBe(30 - paid)
      expect(st.coins.p1).toBe(paid)
    }
  })
  it('takes it off purple shops and raids too, and says so in the history row', () => {
    const st = make(1)
    st.shops.p1 = { puppet: 1 }
    expect(E.settle(st, 'p1', 6)).toContainEqual({ from: 'p0', to: 'p1', n: 1, k: 'puppet', off: 1 })
    const late = make(2)
    late.lap = 20; late.shops.p1 = {}
    expect(E.settle(late, 'p1', 13)).toContainEqual({ from: 'p0', to: 'p1', n: 13, k: 'raid', off: 2 })
  })
})

describe('the watchman', () => {
  // start a night-watch round with these purses
  const watch = (st) => {
    st.nextNight = 'watch'
    st.lap = 4; st.turn = 'p2'
    toBuy(st)
    E.handle(st, 'p2', { a: 'pass' }, ctx())
  }
  const make = (gates, coins) => {
    const st = E.create(ids(3), { ...E.defaults, mode: 'long' }, ctx())
    for (const p of gates) st.marks[p] = ['arch']
    st.coins = { ...coins }
    return st
  }
  it('is a gate owner, collects from the others, and takes no less than the minimum', () => {
    const st = make(['p1'], { p0: 50, p1: 10, p2: 3 })
    watch(st)
    expect(st.guard).toBe('p1')
    expect(st.coins).toEqual({ p0: 45, p1: 18, p2: 0 }) // p0 is 10 over the limit (5), p2 has only 3
    expect(st.ledger.at(-1).rows).toContainEqual({ from: 'p0', to: 'p1', n: 5, k: 'watch' })
  })
  it('takes turns between gate owners', () => {
    const st = make(['p0', 'p2'], { p0: 20, p1: 40, p2: 20 })
    const seen = []
    for (let i = 0; i < 3; i++) { watch(st); seen.push(st.guard) }
    expect(seen).toEqual(['p0', 'p2', 'p0'])
  })
  it('leaves Bank owners alone, and fines as before when nobody has the gate', () => {
    const held = make(['p1'], { p0: 20, p1: 0, p2: 20 })
    held.marks.p0 = ['bank']
    watch(held)
    expect(held.coins.p0).toBeGreaterThanOrEqual(20)
    const none = make([], { p0: 50, p1: 10, p2: 3 })
    watch(none)
    expect(none.guard).toBeNull()
    expect(none.coins).toEqual({ p0: 45, p1: 10, p2: 3 })
  })
})

describe('big tables (6 to 10)', () => {
  const t = (zh) => zh, name = (p) => p
  it('is offered up to 10, and 2 to 5 keep the old numbers', () => {
    expect([G.min, G.max]).toEqual([2, 10])
    for (const n of [2, 5]) {
      const st = night(n)
      expect([st.supply.candy, st.supply.puppet, E.takesFor(st)]).toEqual([E.STOCK, 5, n - 1])
      expect(E.markInfo(st, 'station').cost).toBe(E.NIGHT_MARKS.station.cost.long)
      expect(E.clocks(st).buy).toBe(30000)
    }
  })
  for (const [n, shelf] of [[6, 8], [10, 12]]) {
    it(`${n}: fuller shelves, cheaper landmarks, shorter clocks`, () => {
      const st = night(n)
      expect([st.supply.candy, st.supply.puppet, st.supply.taxman]).toEqual([shelf, n, n])
      expect(E.markInfo(st, 'station').cost).toBe(Math.round(E.NIGHT_MARKS.station.cost.long * E.BIG_MARKS))
      expect(E.costOf(fresh(n), 'tower')).toBe(Math.round(E.MARKS.tower.cost * E.BIG_MARKS))
      expect(E.clocks(st).buy).toBeLessThan(30000)
      // a price night still tells an untouched shelf from one somebody has bought from
      st.night = 'price'
      expect(E.costOf(st, 'jade')).toBe(E.ALL_SHOPS.jade.cost - 1)
      st.supply.jade--
      expect(E.costOf(st, 'jade')).toBe(E.ALL_SHOPS.jade.cost + 1)
      st.night = 'calm'
      st.lap = 10; st.supply.candy = 0; st.turn = st.order.at(-1); toBuy(st); st.turn = st.order.at(-1); st.lap = 9
      E.handle(st, st.turn, { a: 'pass' }, ctx())
      expect([st.lap, st.supply.candy]).toEqual([10, n])
    })
    it(`${n}: a 15 takes one shop from four rivals, not from all of them`, () => {
      const st = fresh(n)
      st.lap = E.LATE.from
      rig([5], () => E.handle(st, 'p0', { a: 'roll', n: 3 }, ctx()))
      expect([st.phase, E.pub(st).takes]).toEqual(['steal', 4])
      const from = []
      while (st.phase === 'steal') {
        const pick = E.priv(st, 'p0').stealable.at(-1) // any rival, not just the next in line
        from.push(pick.from)
        expect(E.handle(st, 'p0', { a: 'steal', ...pick }, ctx())).toBe(null)
      }
      expect([st.phase, new Set(from).size]).toEqual(['buy', 4])
      expect(E.pub(st).takes).toBe(0)
      expect(E.ALL_SHOPS && Object.values(st.shops.p0).reduce((a, b) => a + b, 0)).toBe(2 + 4)
    })
  }
  it('computers finish all three modes with 6 and with 10', () => {
    for (const n of [6, 10]) for (const mode of ['standard', 'long', 'super']) {
      const r = simulate(mode, n, 1)
      expect(r.capped, `${mode} ${n}`).toBe(0)
    }
  }, 60000)
  it('ten boards, the pick-a-rival phone and the rules all render', () => {
    const players = ids(10).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    for (const mode of ['standard', 'super']) {
      const st = night(10, mode)
      for (const p of st.order) st.shops[p] = Object.fromEntries(E.shopKeys(st).map((k) => [k, 1]))
      st.lap = E.LATE.from
      rig([5], () => E.handle(st, 'p0', { a: 'roll', n: 3 }, ctx()))
      if (st.phase === 'reroll') E.handle(st, 'p0', { a: 'keep' }, ctx())
      const u = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name }))).toContain('Np9')
      const phone = renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: 'p0', mg: E.priv(st, 'p0') }, send: () => {}, t }))
      expect(phone).toContain('挑一家拿 1 张（还能拿 4 次）')
    }
    expect(renderToString(h(G.Rules, {}))).toContain('10 人大桌')
  })
})
