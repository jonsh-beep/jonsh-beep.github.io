import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
// an empty market with chosen coins, past the opening
function table(n = 3) {
  const st = E.create(ids(n), {}, ctx())
  Object.assign(st, { phase: 'roll', round: 1, line: ids(n), after: ids(n), turn: 'p0' })
  st.order.forEach((p) => { st.coins[p] = 5; st.stalls[p] = {} })
  st.landmarks = ['ferry', 'bellhall', 'lotuspond', 'stage', 'shrine']
  return st
}
// force the next dice
function rig(faces, fn) {
  const real = Math.random
  let i = 0
  Math.random = () => (faces[i++ % faces.length] - 1) / 6 + 0.01
  try { return fn() } finally { Math.random = real }
}
const cards = (st) => ['low', 'high'].map((s) => st.deck[s].length + Object.values(st.row[s]).reduce((a, b) => a + b, 0))

describe('setting up', () => {
  it('five coins, five landmarks, five different stalls in each half of the row', () => {
    const st = E.create(ids(4), {}, ctx())
    expect(st.phase).toBe('setup')
    expect(Object.values(st.coins)).toEqual([5, 5, 5, 5])
    expect(new Set(st.landmarks).size).toBe(5)
    for (const set of ['low', 'high']) {
      expect(Object.keys(st.row[set])).toHaveLength(5)
      expect(Object.keys(st.row[set]).every((k) => E.STALLS[k].set === set)).toBe(true)
    }
    expect(cards(st)).toEqual([72, 72])
  })
  it('three opening rounds in turn order, stalls only, then dice', () => {
    const st = Object.assign(E.create(ids(2), {}, ctx()), { line: ids(2), after: ids(2), turn: 'p0' })
    // later laps are drawn at random; hold them still for this check
    Object.defineProperty(st, 'after', { get: () => ids(2), set: () => {}, enumerable: true })
    expect(E.handle(st, 'p0', { a: 'roll', n: 1 }, ctx())).toBeTruthy()
    st.coins.p0 = 50
    expect(E.handle(st, 'p0', { a: 'buy', k: st.landmarks[0] }, ctx())).toBeTruthy()
    st.coins.p0 = 5
    const seen = []
    for (let i = 0; i < 6; i++) { seen.push(st.turn); expect(E.handle(st, st.turn, { a: 'pass' }, ctx())).toBe(null) }
    expect(seen).toEqual(['p0', 'p1', 'p0', 'p1', 'p0', 'p1'])
    expect(st.phase).toBe('roll')
    expect([st.turn, st.round]).toEqual(['p0', 1])
  })
})

describe('the opening order', () => {
  it('runs backwards the second time, and round one follows the first draw', () => {
    const st = E.create(ids(5), {}, ctx())
    const first = st.line.slice()
    const laps = [first]
    for (let i = 0; i < 5 * E.SETUP_ROUNDS; i++) {
      E.handle(st, st.turn, { a: 'pass' }, ctx())
      if ((i + 1) % 5 === 0) laps.push(st.line.slice())
    }
    expect(laps[1]).toEqual(first.slice().reverse())
    expect([st.round, st.turn]).toEqual([1, first[0]])
    expect(laps[3]).toEqual(first)
    expect(st.order).toEqual(ids(5))
  })
})

describe('the row', () => {
  it('refills to five different stalls after a pile is bought out', () => {
    const st = table(2)
    st.phase = 'buy'; st.coins.p0 = 40
    const k = Object.keys(st.row.low)[0]
    st.row.low[k] = 1
    expect(E.handle(st, 'p0', { a: 'buy', k }, ctx())).toBe(null)
    expect(st.stalls.p0[k]).toBe(1)
    expect(Object.keys(st.row.low)).toHaveLength(5)
  })
  it('purple is one per player and leaves once everyone has it', () => {
    const st = table(2)
    st.row.low = { ringtoss: 3, skewer: 1 }; st.deck.low = ['ringtoss', 'jelly']
    st.stalls.p1.ringtoss = 1; st.coins.p0 = 20; st.phase = 'buy'
    expect(E.blocked(st, 'p1', 'ringtoss')).toBe('one')
    expect(E.handle(st, 'p0', { a: 'buy', k: 'ringtoss' }, ctx())).toBe(null)
    expect(st.row.low.ringtoss).toBeUndefined()
    expect(st.deck.low).not.toContain('ringtoss')
  })
  it('refuses stalls that are not on show and odd keys', () => {
    const st = table(2)
    st.phase = 'buy'; st.coins.p0 = 99
    for (const k of ['__proto__', 'toString', undefined, 5, {}, 'nope']) expect(E.handle(st, 'p0', { a: 'buy', k }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', null, ctx())).toBe(null)
  })
})

describe('payouts', () => {
  it('red first, then blue and green, then purple, never below zero', () => {
    const st = table(3)
    st.coins = { p0: 1, p1: 0, p2: 1 }
    st.stalls.p1 = { tofu: 2 } // red on 3
    st.stalls.p0 = { squid: 1 } // green on 3
    E.settle(st, 'p0', 3)
    expect(st.coins).toEqual({ p0: 2, p1: 1, p2: 1 })
    st.coins = { p0: 0, p1: 2, p2: 10 }
    st.stalls = { p0: { ringtoss: 1 }, p1: {}, p2: {} }
    E.settle(st, 'p0', 6)
    expect(st.coins).toEqual({ p0: 5, p1: 0, p2: 7 }) // p1 only had 2
  })
  it('blue pays anyone, green only the roller, broke coin when nothing comes in', () => {
    const st = table(3)
    st.stalls.p1 = { jelly: 2, sugarart: 1 }
    E.settle(st, 'p0', 4)
    expect(st.coins).toEqual({ p0: 6, p1: 9, p2: 5 }) // p0 earned nothing: +1
    E.settle(st, 'p0', 5)
    expect(st.coins).toEqual({ p0: 7, p1: 9, p2: 5 }) // p1's green stays quiet on p0's roll
  })
  it('landmarks change what stalls pay', () => {
    const st = table(2)
    st.marks.p0 = ['ferry', 'stage']; st.marks.p1 = ['shrine', 'teahouse']
    st.stalls.p0 = { jelly: 1, squid: 2, ringtoss: 1 }
    expect(E.unitPay(st, 'p0', 'jelly')).toBe(3)
    expect(E.unitPay(st, 'p0', 'squid')).toBe(3)
    E.settle(st, 'p0', 6)
    expect(st.coins).toEqual({ p0: 7, p1: 3 }) // the shrine takes 1 off the 3 p1 would pay
    st.stalls.p1 = { tofu: 1 }
    E.settle(st, 'p0', 3)
    expect(st.coins.p1).toBe(3 + 3)
  })
})

describe('turns', () => {
  it('doubles give one more turn, never two', () => {
    const st = table(3)
    rig([2, 2], () => {
      E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx())
      E.handle(st, 'p0', { a: 'pass' }, ctx())
      expect([st.turn, st.extra]).toEqual(['p0', true])
      E.handle(st, 'p0', { a: 'roll', n: 2 }, ctx())
      E.handle(st, 'p0', { a: 'pass' }, ctx())
      expect([st.turn, st.extra]).toEqual(['p1', false])
    })
  })
  it('the bell tower rerolls once; the lotus pond and kite pay', () => {
    const st = table(2)
    st.marks.p0 = ['bellhall', 'lotuspond']; st.marks.p1 = ['kite']
    rig([1], () => E.handle(st, 'p0', { a: 'roll', n: 1 }, ctx()))
    expect(st.phase).toBe('reroll')
    rig([4], () => E.handle(st, 'p0', { a: 'reroll', n: 1 }, ctx()))
    expect([st.phase, st.dice]).toEqual(['buy', [4]])
    E.handle(st, 'p0', { a: 'pass' }, ctx())
    expect(st.coins).toEqual({ p0: 5 + 1 + 2, p1: 6 })
  })
  it('price grows with landmarks owned; the third one starts the last round', () => {
    const st = table(3)
    expect(E.priceOf(st, 'p0', 'shrine')).toBe(12)
    st.marks.p0 = ['ferry', 'stage']; st.coins.p0 = 26; st.phase = 'buy'
    expect(E.priceOf(st, 'p0', 'shrine')).toBe(26)
    expect(E.handle(st, 'p0', { a: 'buy', k: 'shrine' }, ctx())).toBe(null)
    // the others still get their turn in this round
    expect([st.phase, st.turn, E.pub(st).last]).toEqual(['roll', 'p1', true])
    for (const p of ['p1', 'p2']) {
      rig([1], () => E.handle(st, p, { a: 'roll', n: 1 }, ctx()))
      E.handle(st, p, { a: 'pass' }, ctx())
    }
    expect([st.phase, st.winner]).toEqual(['over', 'p0'])
    const s = E.pub(st).scores
    expect(s.p0).toBeGreaterThan(Math.max(s.p1, s.p2))
  })
  it('a silent table still finishes at the round cap', () => {
    const st = E.create(ids(5), {}, ctx())
    for (let i = 0; i < 5000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    expect(st.round).toBeLessThanOrEqual(E.ROUND_CAP)
    expect(st.ledger.every((e) => e.round >= st.round - 3)).toBe(true)
  })
  it('pub keeps the deck order to itself and survives a save', () => {
    const st = E.create(ids(3), {}, ctx())
    expect(E.pub(st).deck).toBeUndefined()
    const copy = JSON.parse(JSON.stringify(st))
    expect(copy).toEqual(st)
    expect(E.handle(copy, copy.turn, E.botMove(copy, copy.turn), ctx())).toBe(null)
  })
})

describe('whole games between computers', () => {
  for (let n = 2; n <= 5; n++) {
    it(`${n} players finish, no coins go negative, no card goes missing`, () => {
      for (let g = 0; g < 40; g++) {
        const st = E.create(ids(n), {}, ctx())
        for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
          for (const p of st.order) if (p !== st.turn) expect(E.botMove(st, p)).toBe(null)
          const m = E.botMove(st, st.turn)
          expect(E.handle(st, st.turn, m, ctx())).toBe(null)
          expect(Math.min(...Object.values(st.coins))).toBeGreaterThanOrEqual(0)
        }
        expect(st.phase).toBe('over')
        expect(st.order).toContain(st.winner)
        const owned = st.order.reduce((a, p) => a + Object.values(st.stalls[p]).reduce((x, y) => x + y, 0), 0)
        const [low, high] = cards(st)
        expect(low + high + owned).toBeLessThanOrEqual(144) // purple cards swept away are the only ones that leave
      }
    })
  }
})

describe('rubbish input', () => {
  it('never throws, never moves a ghost, and the game still ends', () => {
    const junk = [{}, { a: null }, { a: 'nope' }, { a: '__proto__' }, { a: [1] }, { a: 'roll' }, { a: 'roll', n: 3 }, { a: 'reroll', n: '2' }, { a: 'keep' },
      { a: 'buy' }, { a: 'buy', k: null }, { a: 'buy', k: 'constructor' }, { a: 'pass', k: 1e9 }, { a: 'next' }, null, 7, 'roll']
    const st = E.create(ids(4), {}, ctx())
    for (let i = 0; i < 6000 && st.phase !== 'over'; i++) {
      const before = JSON.stringify(st)
      E.handle(st, 'ghost', junk[i % junk.length], ctx())
      expect(JSON.stringify(st)).toBe(before)
      E.handle(st, st.order[i % 4], junk[(i * 7) % junk.length], ctx())
      if (i % 5 === 0) E.onTimer(st, 't', ctx())
      E.pub(st); E.priv(st, 'ghost'); E.botMove(st, 'ghost')
    }
    expect(st.phase).toBe('over')
  })
})

describe('screens', () => {
  const t = (zh) => zh
  for (const n of [2, 5]) {
    it(`TV, phone and rules render through a whole game with ${n}`, () => {
      const players = ids(n).map((p) => ({ id: p, name: '玩家' + p, avatar: '👧' }))
      const st = E.create(ids(n), {}, ctx())
      const phases = new Set()
      const show = () => {
        const mg = E.pub(st)
        for (const tr of [t, (zh, en) => en]) {
          const screens = [renderToStaticMarkup(h(G.TV, { v: { players, mg }, t: tr, name: (p) => '玩家' + p })),
            ...[...st.order, 'watcher'].map((p) => renderToStaticMarkup(h(G.Phone, { pub: { players, mg }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t: tr })))]
          for (const html of screens) { expect(html.length).toBeGreaterThan(20); expect(html).not.toMatch(/undefined|NaN|\[object/) }
        }
      }
      for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
        if (!phases.has(st.phase) || i % 9 === 0) { phases.add(st.phase); show() }
        E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
      }
      show()
      expect([...phases]).toEqual(expect.arrayContaining(['setup', 'roll', 'buy']))
      for (const big of [true, false]) expect(renderToStaticMarkup(h(G.Rules, { big }))).toContain(big ? '完整清单' : '说书棚')
    })
  }
  it('renders the reroll choice and every landmark', () => {
    const st = table(2)
    st.marks.p0 = ['bellhall']
    rig([3], () => E.handle(st, 'p0', { a: 'roll', n: 1 }, ctx()))
    const players = ids(2).map((p) => ({ id: p, name: p, avatar: '👧' }))
    const html = renderToStaticMarkup(h(G.Phone, { pub: { players, mg: E.pub(st) }, me: { pid: 'p0', mg: E.priv(st, 'p0') }, send: () => {}, t }))
    expect(html).toContain('钟楼：重掷 2 颗')
  })
})

describe('big tables (6 to 10)', () => {
  const total = (st) => cards(st).reduce((a, b) => a + b, 0) + st.order.reduce((a, p) => a + Object.values(st.stalls[p]).reduce((x, y) => x + y, 0), 0)
  it('is offered up to 10, and 2 to 5 keep the old deck and clocks', () => {
    expect([G.min, G.max]).toEqual([2, 10])
    for (const n of [2, 5]) {
      const st = E.create(ids(n), {}, ctx())
      expect([cards(st), E.clocks(st)]).toEqual([[72, 72], E.T])
    }
  })
  for (const [n, copies] of [[6, 15], [10, 24]]) {
    it(`${n}: ${copies} cards of each stall, shorter clocks`, () => {
      const st = E.create(ids(n), {}, ctx())
      expect(cards(st)).toEqual([copies * 6, copies * 6])
      expect(Object.values(st.coins)).toEqual(Array(n).fill(E.START_COINS))
      expect(E.clocks(st).buy).toBeLessThan(E.T.buy)
    })
    it(`${n} computers finish, no coins go negative, no card goes missing`, () => {
      for (let g = 0; g < 15; g++) {
        const st = E.create(ids(n), {}, ctx())
        for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
          expect(E.handle(st, st.turn, E.botMove(st, st.turn), ctx())).toBe(null)
          expect(Math.min(...Object.values(st.coins))).toBeGreaterThanOrEqual(0)
        }
        expect([st.phase, st.capped]).toEqual(['over', false])
        expect(total(st)).toBeLessThanOrEqual(copies * 12)
      }
    })
    it(`${n}: TV and phones render through a whole game`, () => {
      const t = (zh) => zh
      const players = ids(n).map((p) => ({ id: p, name: '玩家' + p, avatar: '👧' }))
      const st = E.create(ids(n), {}, ctx())
      const show = () => {
        const mg = E.pub(st)
        const tv = renderToStaticMarkup(h(G.TV, { v: { players, mg }, t, name: (p) => '玩家' + p }))
        expect(tv).toContain('玩家p' + (n - 1))
        for (const html of [tv, ...[...st.order, 'watcher'].map((p) => renderToStaticMarkup(h(G.Phone, { pub: { players, mg }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t })))]) expect(html).not.toMatch(/undefined|NaN|\[object/)
      }
      for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
        if (i % 17 === 0) show()
        E.handle(st, st.turn, E.botMove(st, st.turn), ctx())
      }
      show()
      expect(renderToStaticMarkup(h(G.Rules, {}))).toContain('10 人')
    })
  }
})

describe('turn order', () => {
  it('gives everybody one turn a lap, in an order drawn for that lap', () => {
    const players = ids(5), st = E.create(players, {}, ctx())
    for (let lap = 0; lap < E.SETUP_ROUNDS; lap++) {
      const seen = [], line = st.line.slice()
      for (let i = 0; i < 5; i++) { seen.push(st.turn); expect(E.handle(st, st.turn, { a: 'pass' }, ctx())).toBe(null) }
      expect(seen).toEqual(line) // the order does not change in the middle of a lap
      expect([...seen].sort()).toEqual(ids(5))
    }
    expect([st.phase, st.round]).toEqual(['roll', 1])
    // neither the seating nor the caller's list is reshuffled
    expect([st.order, players]).toEqual([ids(5), ids(5)])
  })
})
