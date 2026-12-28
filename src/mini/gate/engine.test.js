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
  it.each([3, 4, 5, 6, 7, 8, 9, 10])('has cards enough for the greediest %i-player game', (n) => {
    const st = setup(n)
    for (let i = 0; i < 400 && st.phase !== 'over'; i++) {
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

describe('two gates', () => {
  it.each([3, 4, 5, 6, 7, 8, 9, 10])('%i players: everyone guards exactly twice and never queues more than four', (n) => {
    const st = setup(n)
    expect(st.rounds).toBe(n < 6 ? n * 2 : n)
    expect(E.deckSize(n)).toBe(n < 8 ? 240 : 480)
    const turns = Object.fromEntries(ids(n).map((p) => [p, 0]))
    for (let r = 0; r < st.rounds; r++) {
      const guards = E.guardsFor(st.order, r)
      expect(new Set(guards).size).toBe(n < 6 ? 1 : 2)
      for (const g of guards) turns[g]++
      if (r) for (const g of guards) expect(E.guardsFor(st.order, r - 1)).not.toContain(g)
    }
    expect(Object.values(turns)).toEqual(Array(n).fill(2))
    for (const g of st.guards) expect(E.merchants(st).filter((p) => st.gates[p] === g).length).toBeLessThanOrEqual(4)
    expect(E.merchants(st).every((p) => st.guards.includes(st.gates[p]))).toBe(true)
  })
  const tenInspecting = () => {
    const st = setup(10)
    expect(st.guards).toEqual(['p0', 'p5'])
    for (const p of E.merchants(st)) expect(seal(st, p, [st.hands[p][0]], 'rice', 2)).toBe(null)
    expect(st.phase).toBe('inspect')
    return st
  }
  it('each guard rules only on their own queue, and the round ends when both are done', () => {
    const st = tenInspecting()
    expect(E.pendingAt(st, 'p0')).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(E.pendingAt(st, 'p5')).toEqual(['p6', 'p7', 'p8', 'p9'])
    expect(E.handle(st, 'p0', { a: 'decide', who: 'p6', open: false }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p5', { a: 'decide', who: 'p6', open: false }, ctx())).toBe(null)
    expect(st.gold).toMatchObject({ p0: 50, p5: 52, p6: 48 })
    for (const who of ['p1', 'p2', 'p3', 'p4']) expect(E.handle(st, 'p0', { a: 'decide', who, open: false }, ctx())).toBe(null)
    expect(st.phase).toBe('inspect')
    for (const who of ['p7', 'p8', 'p9']) E.handle(st, 'p5', { a: 'decide', who, open: false }, ctx())
    expect(st.phase).toBe('result')
    expect(E.priv(st, 'p5').isGuard).toBe(true)
  })
  it('each gate has its own clock', () => {
    const st = tenInspecting(), timers = []
    const c = { timer: (name, ms) => timers.push(ms) }
    st.due.p0 -= 30000 // the east guard has been sitting for 30 s
    E.handle(st, 'p5', { a: 'decide', who: 'p6', open: false }, c)
    expect(timers.at(-1)).toBeLessThanOrEqual(15000) // the west guard moving does not buy the east guard time
    E.onTimer(st, 't', c)
    expect(st.results.map((r) => r.who)).toEqual(['p6', 'p1'])
    for (let i = 0; i < 20 && st.phase === 'inspect'; i++) E.onTimer(st, 't', c)
    expect(st.phase).toBe('result')
  })
  it('skipping through a ten-player game ends it', () => {
    const st = setup(10)
    for (let i = 0; i < 300 && st.phase !== 'over'; i++) E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect(st.phase).toBe('over')
    expect(Object.values(st.gold).reduce((a, b) => a + b, 0)).toBe(10 * E.START_GOLD)
  })
})

describe('computer players', () => {
  it('finish games at every player count', () => {
    for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) for (let g = 0; g < 8; g++) {
      const st = E.create(ids(n), {}, ctx())
      for (let i = 0; i < 1000 && st.phase !== 'over'; i++) {
        let acted = false
        for (const p of st.order) { const m = E.botMove(st, p); if (m) { expect(E.handle(st, p, { type: 'mg', ...m }, ctx())).toBe(null); acted = true } }
        if (!acted) { expect(st.phase).toBe('result'); E.onTimer(st, 't', ctx()) }
      }
      expect(st.phase).toBe('over')
      const all = [...st.deck, ...st.discard, ...Object.values(st.hands).flat(), ...Object.values(st.stalls).flat()]
      expect(new Set(all).size).toBe(E.deckSize(n))
      expect(all.length).toBe(E.deckSize(n))
      expect(Object.values(st.gold).reduce((a, b) => a + b, 0)).toBe(n * E.START_GOLD)
    }
  })
})

describe('screens', () => {
  const t = (zh) => zh, name = (p) => p
  it.each([5, 6, 10])('render TV, phones and rules in every phase at %i players', (n) => {
    const players = ids(n).map((p) => ({ id: p, name: 'N' + p, avatar: '🐇', connected: true }))
    const st = E.create(ids(n), {}, ctx())
    const show = () => {
      const u = E.pub(st)
      expect(renderToString(h(G.TV, { v: { players, mg: u }, t, name })).length).toBeGreaterThan(200)
      for (const p of [...ids(n), 'ghost']) renderToString(h(G.Phone, { pub: { players, mg: u, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t }))
    }
    show()
    const bot = (p) => E.handle(st, p, E.botMove(st, p), ctx())
    bot('p1'); show()
    for (const p of E.merchants(st).slice(1)) bot(p)
    show()
    const [first, second] = E.pendingAt(st, 'p0')
    E.handle(st, 'p0', { a: 'decide', who: first, open: true }, ctx()); show()
    E.handle(st, 'p0', { a: 'decide', who: second, open: false }, ctx()); show()
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) { E.handle(st, 'p0', { a: 'next' }, ctx(true)); show() }
    expect(st.phase).toBe('over')
    expect(renderToString(h(G.Rules, { big: true })).length).toBeGreaterThan(50)
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})
