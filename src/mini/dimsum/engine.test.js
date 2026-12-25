import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
// cards of the given kinds, each used once
const C = (...kinds) => { const used = new Set(); return kinds.map((k) => { const i = E.DECK.findIndex((x, j) => x === k && !used.has(j)); used.add(i); return i }) }

describe('dim sum scoring', () => {
  it('has a 108 card deck', () => expect(E.DECK.length).toBe(108))
  it('scores dumplings, matcha sets and lotus pairs', () => {
    expect(E.setPoints(C('dumpling')).total).toBe(1)
    expect(E.setPoints(C('dumpling', 'dumpling', 'dumpling')).total).toBe(6)
    expect(E.setPoints(C(...Array(7).fill('dumpling'))).total).toBe(15)
    expect(E.setPoints(C('matcha', 'matcha')).total).toBe(0)
    expect(E.setPoints(C(...Array(7).fill('matcha'))).total).toBe(20)
    expect(E.setPoints(C('lotus', 'lotus', 'lotus')).total).toBe(5)
  })
  it('sauce triples only the next bun taken after it', () => {
    expect(E.setPoints(C('sauce', 'bun3')).bun).toBe(9)
    expect(E.setPoints(C('bun3', 'sauce')).bun).toBe(3)
    expect(E.setPoints(C('sauce', 'bun2', 'bun3')).bun).toBe(9)
    expect(E.setPoints(C('sauce', 'sauce', 'bun1', 'bun2')).bun).toBe(9)
    expect(E.tableView(C('sauce', 'bun3')).length).toBe(1)
  })
  it('splits noodle prizes', () => {
    const t = (a, b, c) => E.noodlePoints({ a, b, c }, ['a', 'b', 'c'])
    expect(t(C('noodle3'), C('noodle2'), C('noodle1'))).toEqual({ a: 6, b: 3, c: 0 })
    expect(t(C('noodle2'), C('noodle2'), C('noodle1'))).toEqual({ a: 3, b: 3, c: 0 })
    expect(t(C('noodle3'), C('noodle1'), C('noodle1'))).toEqual({ a: 6, b: 1, c: 1 })
    expect(t([], [], [])).toEqual({ a: 0, b: 0, c: 0 })
  })
  it('scores puddings, without a penalty for two players', () => {
    expect(E.puddingPoints({ a: 3, b: 1, c: 0 }, ['a', 'b', 'c'])).toEqual({ a: 6, b: 0, c: -6 })
    expect(E.puddingPoints({ a: 3, b: 1 }, ['a', 'b'])).toEqual({ a: 6, b: 0 })
    expect(E.puddingPoints({ a: 2, b: 2, c: 2 }, ['a', 'b', 'c'])).toEqual({ a: 0, b: 0, c: 0 })
  })
})

describe('dim sum flow', () => {
  it('deals by player count', () => {
    for (const [n, size] of [[2, 10], [3, 9], [4, 8], [5, 7]]) {
      const st = E.create(ids(n), {}, ctx())
      for (const p of st.order) expect(st.hands[p].length).toBe(size)
      expect(st.deck.length).toBe(108 - n * size)
    }
  })
  it('waits for everyone, reveals, then passes hands along', () => {
    const st = E.create(ids(3), {}, ctx())
    const [a, b, c] = st.order
    const before = { a: st.hands[a].slice(), b: st.hands[b].slice(), c: st.hands[c].slice() }
    expect(E.handle(st, a, { a: 'pick', cards: [before.a[0]] }, ctx())).toBe(null)
    expect(st.phase).toBe('pick')
    expect(E.pub(st).table[a]).toEqual([])
    E.handle(st, b, { a: 'pick', cards: [before.b[0]] }, ctx())
    E.handle(st, c, { a: 'pick', cards: [before.c[0]] }, ctx())
    expect(st.phase).toBe('reveal')
    expect(E.pub(st).table[a]).toEqual([before.a[0]])
    E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('pick')
    expect(st.pick).toBe(2)
    expect(st.hands[b]).toEqual(before.a.slice(1))
    expect(st.hands[a]).toEqual(before.c.slice(1))
  })
  it('chopsticks take two cards and go back into the hand', () => {
    const st = E.create(ids(2), {}, ctx())
    const [a, b] = st.order
    const [chop] = C('chop')
    const two = st.hands[a].slice(0, 2)
    expect(E.handle(st, a, { a: 'pick', cards: two }, ctx())).toMatch(/chopsticks/)
    st.table[a] = [chop]
    expect(E.priv(st, a).canDouble).toBe(true)
    expect(E.handle(st, a, { a: 'pick', cards: two }, ctx())).toBe(null)
    E.handle(st, b, { a: 'pick', cards: [st.hands[b][0]] }, ctx())
    expect(st.table[a].sort()).toEqual(two.slice().sort())
    expect(st.hands[a]).toContain(chop)
    expect(st.hands[a].length).toBe(9)
    expect(st.hands[b].length).toBe(9)
  })
  it('keeps hands and unrevealed picks out of the public state', () => {
    const st = E.create(ids(2), {}, ctx())
    E.handle(st, st.order[0], { a: 'pick', cards: [st.hands[st.order[0]][0]] }, ctx())
    const p = E.pub(st)
    expect(p.hands).toBeUndefined()
    expect(p.deck).toBeUndefined()
    expect(p.last).toBe(null)
    expect(p.locked).toEqual([st.order[0]])
  })
  it('never throws on garbage', () => {
    const st = E.create(ids(3), {}, ctx())
    const junk = [null, undefined, 1, 'x', {}, { a: 'pick' }, { a: 'pick', cards: 5 }, { a: 'pick', cards: [1e12] }, { a: 'pick', cards: [null, null] }, { a: 'pick', cards: {} }, { a: '__proto__' }, { a: 'next' }]
    for (const m of junk) for (const pid of ['p0', 'ghost', '__proto__']) expect(() => E.handle(st, pid, m, ctx())).not.toThrow()
    expect(st.phase).toBe('pick')
    expect(E.priv(st, 'ghost')).toBe(null)
  })
  it('bots finish complete games at every player count', () => {
    for (let n = 2; n <= 5; n++) {
      for (let game = 0; game < 30; game++) {
        const st = E.create(ids(n), {}, ctx())
        let steps = 0, doubles = 0
        for (; steps < 500 && st.phase !== 'over'; steps++) {
          let acted = false
          for (const p of st.order) {
            const m = E.botMove(st, p)
            if (m) { if (m.cards.length === 2) doubles++; expect(E.handle(st, p, m, ctx())).toBe(null); acted = true }
          }
          if (!acted) E.onTimer(st, 't', ctx())
          const sizes = new Set(st.order.map((p) => st.hands[p].length))
          if (st.phase === 'pick') expect(sizes.size).toBe(1)
        }
        expect(st.phase).toBe('over')
        for (const p of st.order) expect(st.history[p].length).toBe(3)
        const top = Math.max(...st.order.map((p) => st.scores[p]))
        expect(st.scores[E.pub(st).order[0]]).toBe(top)
      }
    }
  })
  it('timers alone finish a game', () => {
    const st = E.create(ids(4), {}, ctx())
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
  })
})

describe('dim sum screens', () => {
  const t = (zh) => zh
  it('renders TV, phones, rules and settings through a whole game', () => {
    for (const n of [2, 5]) {
      const st = G.create(ids(n), { ...G.defaults }, ctx())
      const players = st.order.map((p) => ({ id: p, name: 'N' + p, avatar: '🧣' }))
      const seen = new Set()
      for (let step = 0; step < 100; step++) {
        seen.add(st.phase)
        const mg = G.pub(st)
        expect(renderToString(h(G.TV, { v: { players, mg }, t, name: (p) => 'N' + p })).length).toBeGreaterThan(200)
        for (const pid of [...st.order, 'ghost']) {
          expect(renderToString(h(G.Phone, { pub: { players, mg, hostId: st.order[0] }, me: { pid, mg: G.priv(st, pid) }, send: () => {}, t }))).not.toContain('>🧣<')
        }
        if (st.phase === 'over') break
        G.handle(st, 'p0', { a: 'next' }, ctx(true))
      }
      expect([...seen].sort()).toEqual(['over', 'pick', 'reveal', 'score'])
    }
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  })
})
