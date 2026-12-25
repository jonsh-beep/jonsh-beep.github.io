import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const some = (k, n, skip = 0) => E.idsOfKind(k).slice(skip, skip + n)
// p0 guards the first round; give the merchants known hands
function setup(n = 3, hands = {}) {
  const st = E.create(ids(n), {}, ctx())
  const used = new Set(Object.values(hands).flat())
  for (const p of st.order) st.hands[p] = hands[p] || st.hands[p].filter((c) => !used.has(c))
  return st
}
const seal = (st, p, cards, good, bribe = 0) => E.handle(st, p, { a: 'pack', cards, good, bribe }, ctx())

describe('rules', () => {
  const tea = some('tea', 3), wine = some('wine', 2)
  const ready = (bribe = 4) => {
    const st = setup(3, { p1: [...tea, ...wine], p2: some('rice', 5) })
    expect(st.guard).toBe('p0')
    expect(seal(st, 'p1', [tea[0], ...wine], 'tea', bribe)).toBe(null)
    expect(seal(st, 'p2', some('rice', 3), 'rice', 0)).toBe(null)
    expect(st.phase).toBe('inspect')
    return st
  }
  it('passing hands over the bribe and keeps the bag secret', () => {
    const st = ready(4)
    expect(E.handle(st, 'p0', { a: 'decide', who: 'p1', open: false }, ctx())).toBe(null)
    expect(st.gold).toMatchObject({ p0: 54, p1: 46 })
    expect(E.pub(st).stalls.p1).toEqual({ legal: { rice: 0, tea: 1, porcelain: 0, herb: 0 }, hidden: 2 })
    expect(E.pub(st).results[0].cards).toBeUndefined()
  })
  it('opening a liar seizes the wrong cards and fines them; the bribe stays put', () => {
    const st = ready(4)
    E.handle(st, 'p0', { a: 'decide', who: 'p1', open: true }, ctx())
    expect(st.gold).toMatchObject({ p0: 58, p1: 42 })
    expect(st.stalls.p1).toEqual([tea[0]])
    expect(st.discard).toEqual(expect.arrayContaining(wine))
  })
  it('opening an honest merchant costs the guard', () => {
    const st = ready()
    E.handle(st, 'p0', { a: 'decide', who: 'p2', open: true }, ctx())
    expect(st.gold).toMatchObject({ p0: 44, p2: 56 })
    expect(st.stalls.p2.length).toBe(3)
  })
  it('hides bags while packing, lets the bribe change until decided, and rejects bad input', () => {
    const st = setup(3, { p1: [...tea, ...wine] })
    expect(seal(st, 'p0', [st.hands.p0[0]], 'tea')).toBeTruthy()
    expect(seal(st, 'p1', [tea[0]], 'wine')).toBeTruthy()
    expect(seal(st, 'p1', [], 'tea')).toBeTruthy()
    expect(seal(st, 'p1', [tea[0], tea[0]], 'tea')).toBeTruthy()
    expect(seal(st, 'p1', [tea[0]], 'tea', 51)).toBeTruthy()
    expect(seal(st, 'p1', [tea[0]], 'tea', 1.5)).toBeTruthy()
    expect(seal(st, 'p1', tea, 'tea', 2)).toBe(null)
    expect(E.pub(st).bags).toEqual({})
    expect(E.handle(st, 'p1', { a: 'bribe', gold: 9 }, ctx())).toBe(null)
    expect(E.handle(st, 'p1', { a: 'bribe', gold: -1 }, ctx())).toBeTruthy()
    expect(st.bags.p1.bribe).toBe(9)
    for (const m of [null, undefined, 3, {}, { a: 'pack' }, { a: 'pack', cards: 'abc' }, { a: 'pack', cards: [1e12], good: '__proto__' }, { a: 'swap', cards: {} }, { a: 'bribe', gold: 1e12 }, { a: 'decide', who: 'ghost', open: true }, { a: 'decide', who: {}, open: 'yes' }, { a: '__proto__' }]) for (const p of [...ids(3), 'ghost']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
  })
  it('one swap per round, keeping the hand at six', () => {
    const st = setup(3)
    const out = st.hands.p1.slice(0, 2)
    expect(E.handle(st, 'p1', { a: 'swap', cards: out }, ctx())).toBe(null)
    expect(st.hands.p1.length).toBe(6)
    expect(st.hands.p1).not.toContain(out[0])
    expect(E.handle(st, 'p1', { a: 'swap', cards: [st.hands.p1[0]] }, ctx())).toBeTruthy()
  })
  it('has cards enough for the greediest five-player game', () => {
    const st = setup(5)
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) {
      if (st.phase === 'pack') for (const p of E.merchants(st)) { expect(st.hands[p].length).toBe(E.HAND); seal(st, p, st.hands[p].slice(0, E.BAG), 'rice') }
      else E.handle(st, 'p0', { a: 'next' }, ctx(true))
    }
    expect(st.phase).toBe('over')
  })
  it('everyone guards twice, then majorities are paid', () => {
    const st = setup(4)
    const guards = []
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) { if (st.phase === 'pack') guards.push(st.guard); E.handle(st, 'p0', { a: 'next' }, ctx(true)) }
    expect(st.phase).toBe('over')
    expect(guards).toEqual([...ids(4), ...ids(4)])
    st.stalls = { p0: some('rice', 3), p1: some('rice', 3, 3), p2: some('tea', 2), p3: some('tea', 1, 2) }
    expect(E.bonuses(st).out).toEqual({ p0: 9, p1: 9, p2: 11, p3: 5 })
  })
})

describe('computer players', () => {
  it('finish games at every player count', () => {
    for (const n of [3, 4, 5]) for (let g = 0; g < 8; g++) {
      const st = E.create(ids(n), {}, ctx())
      for (let i = 0; i < 1000 && st.phase !== 'over'; i++) {
        let acted = false
        for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, { type: 'mg', ...m }, ctx())).toBe(null); acted = true } }
        if (!acted) { expect(st.phase).toBe('result'); E.onTimer(st, 't', ctx()) }
      }
      expect(st.phase).toBe('over')
      const all = [...st.deck, ...st.discard, ...Object.values(st.hands).flat(), ...Object.values(st.stalls).flat()]
      expect(new Set(all).size).toBe(E.DECK_SIZE)
      expect(all.length).toBe(E.DECK_SIZE)
      expect(Object.values(st.gold).reduce((a, b) => a + b, 0)).toBe(n * E.START_GOLD)
    }
  })
})

describe('screens', () => {
  const t = (zh) => zh, name = (p) => p
  it('render TV, phones and rules in every phase', () => {
    const players = ids(5).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    const st = E.create(ids(5), {}, ctx())
    const show = () => {
      const u = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(200)
      for (const p of [...ids(5), 'ghost']) renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
    }
    show()
    const bot = (p) => E.handle(st, p, E.botMove(st, p), ctx())
    bot('p1'); show()
    for (const p of ['p2', 'p3', 'p4']) bot(p)
    show()
    E.handle(st, 'p0', { a: 'decide', who: 'p1', open: true }, ctx()); show()
    E.handle(st, 'p0', { a: 'decide', who: 'p2', open: false }, ctx()); show()
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) { E.handle(st, 'p0', { a: 'next' }, ctx(true)); show() }
    expect(st.phase).toBe('over')
    expect(renderToString(h(G.Rules, { big: true })).length).toBeGreaterThan(50)
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})
