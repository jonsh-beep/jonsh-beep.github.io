import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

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
  it('the fourth landmark wins and tops the score list', () => {
    const st = fresh(3)
    st.marks.p0 = ['station', 'arch', 'stage']; st.coins.p0 = 22; toBuy(st)
    expect(E.handle(st, 'p0', { a: 'buy', k: 'tower' }, ctx())).toBe(null)
    expect(st.phase).toBe('over')
    const s = E.pub(st).scores
    expect(s.p0).toBeGreaterThan(Math.max(s.p1, s.p2))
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
