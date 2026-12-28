import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const sum = (a) => a.reduce((x, y) => x + y, 0)
const make = (n = 2) => { const st = E.create(ids(n), {}, ctx()); st.start = 0; st.turn = 'p0'; return st }
const act = (st, msg) => E.handle(st, st.turn, msg, ctx())
// every gem and card is somewhere exactly once
const conserved = (st, per, gold = 5, copies = 1) => {
  for (let c = 0; c < 6; c++) expect(st.bank[c] + st.order.reduce((s, p) => s + st.p[p].gems[c], 0)).toBe(c === E.GOLD ? gold : per)
  const cards = [...st.table.flat().filter((x) => x !== null), ...st.decks.flat(), ...st.order.flatMap((p) => [...st.p[p].cards, ...st.p[p].reserved])]
  expect(cards.length).toBe(E.CARDS.length * copies)
  expect(new Set(cards).size).toBe(E.CARDS.length * copies)
}

describe('setup', () => {
  it('has our own balanced deck and sizes the table by player count', () => {
    expect([1, 2, 3].map((t) => E.CARDS.filter((c) => c.tier === t).length)).toEqual([40, 30, 20])
    for (let c = 0; c < 5; c++) expect(E.CARDS.filter((x) => x.c === c).length).toBe(18)
    for (const [n, per] of [[2, 4], [3, 5], [4, 7]]) {
      const st = make(n)
      expect(st.bank).toEqual([per, per, per, per, per, 5])
      expect(st.table.map((r) => r.length)).toEqual([4, 4, 4])
      expect(st.elders.length).toBe(n + 1)
      expect([E.pub(st).win, st.p.p0.cards.length]).toEqual([15, 0])
      conserved(st, per)
    }
  })
  it.each([
    [5, { per: 9, gold: 5, face: 5, copies: 2, elders: 6, head: 2 }],
    [10, { per: 14, gold: 10, face: 6, copies: 3, elders: 10, head: 3 }],
  ])('scales the table for %i players', (n, x) => {
    const st = make(n)
    expect(st.bank).toEqual([x.per, x.per, x.per, x.per, x.per, x.gold])
    expect(st.table.map((r) => r.length)).toEqual([x.face, x.face, x.face])
    expect([st.elders.length, E.pub(st).win]).toEqual([x.elders, 12])
    for (const p of st.order) {
      const bonus = E.priv(st, p).bonus
      expect([st.p[p].cards.length, bonus.filter((b) => b === 1).length, E.pub(st).scores[p]]).toEqual([x.head, x.head, 0])
    }
    conserved(st, x.per, x.gold, x.copies)
  })
  it.each([5, 10])('ends a %i player game on 12 points, after equal turns', (n) => {
    const st = make(n)
    st.p.p1.cards = E.CARDS.filter((c) => c.pts >= 4).slice(0, 3).map((c) => c.id)
    for (let i = 0; i < n; i++) {
      expect(st.phase).toBe('turn')
      act(st, { a: 'take', gems: [0, 1, 2] })
    }
    expect([st.phase, st.turns, E.pub(st).winner]).toEqual(['over', n, 'p1'])
  })
})

describe('taking gems', () => {
  it('allows three different colours or a pair from a stack of four', () => {
    const st = make()
    expect(act(st, { a: 'take', gems: [0, 1] })).toBeTruthy()
    expect(act(st, { a: 'take', gems: [0, 0, 1] })).toBeTruthy()
    expect(act(st, { a: 'take', gems: [0, 1, 5] })).toBeTruthy()
    expect(act(st, { a: 'take', gems: [0, 1, 2] })).toBe(null)
    expect(st.p.p0.gems).toEqual([1, 1, 1, 0, 0, 0])
    expect(st.turn).toBe('p1')
    expect(act(st, { a: 'take', gems: [0, 0] })).toBeTruthy() // only 3 left
    expect(act(st, { a: 'take', gems: [3, 3] })).toBe(null)
    conserved(st, 4)
  })
  it('takes fewer when fewer colours remain', () => {
    const st = make()
    st.bank = [0, 0, 0, 2, 1, 5]
    expect(act(st, { a: 'take', gems: [3] })).toBeTruthy()
    expect(act(st, { a: 'take', gems: [3, 4] })).toBe(null)
  })
  it('makes you return down to ten gems', () => {
    const st = make()
    st.p.p0.gems = [3, 3, 3, 0, 0, 0]; st.bank = [1, 1, 1, 4, 4, 5]
    expect(act(st, { a: 'take', gems: [0, 1, 2] })).toBe(null)
    expect(st.phase).toBe('discard')
    expect(st.turn).toBe('p0')
    expect(E.priv(st, 'p0').excess).toBe(2)
    expect(act(st, { a: 'discard', gems: [0] })).toBeTruthy()
    expect(act(st, { a: 'discard', gems: [4, 4] })).toBeTruthy()
    expect(act(st, { a: 'discard', gems: [0, 1] })).toBe(null)
    expect(sum(st.p.p0.gems)).toBe(10)
    expect([st.turn, st.phase]).toEqual(['p1', 'turn'])
  })
})

describe('reserving and buying', () => {
  it('reserves privately, gives gold, refills the slot and stops at three', () => {
    const st = make()
    const first = st.table[0][0], top = st.decks[0][0]
    expect(act(st, { a: 'reserve', id: first })).toBe(null)
    expect(st.p.p0.reserved).toEqual([first])
    expect(st.p.p0.gems[E.GOLD]).toBe(1)
    expect(st.table[0][0]).toBe(top)
    act(st, { a: 'take', gems: [0, 1, 2] })
    const hidden = st.decks[2][0]
    expect(act(st, { a: 'reserve', tier: 3 })).toBe(null)
    expect(E.pub(st).players.p0.reserved).toEqual([1, 3])
    expect(JSON.stringify(E.pub(st))).not.toContain(`"id":${hidden},`)
    expect(E.priv(st, 'p0').reserved.map((c) => c.id)).toEqual([first, hidden])
    act(st, { a: 'take', gems: [0, 1, 2] })
    act(st, { a: 'reserve', tier: 1 })
    act(st, { a: 'take', gems: [3, 4, 2] })
    expect(act(st, { a: 'reserve', tier: 1 })).toBeTruthy()
    conserved(st, 4)
  })
  it('applies card discounts and uses gold for the shortfall', () => {
    const card = E.CARDS.find((c) => c.tier === 2 && c.cost.filter(Boolean).length >= 2)
    const [a, b] = card.cost.map((n, c) => [n, c]).filter(([n]) => n).map(([, c]) => c)
    const bonus = [0, 0, 0, 0, 0]; bonus[a] = 1
    const gems = [...card.cost.map((n, c) => Math.max(0, n - bonus[c])), 1]
    gems[b]--
    const pay = E.payment(card, gems, bonus)
    expect(pay[E.GOLD]).toBe(1)
    expect(pay[a]).toBe(card.cost[a] - 1)
    gems[E.GOLD] = 0
    expect(E.payment(card, gems, bonus)).toBe(null)
  })
  it('buys from the table or from reserve and returns the gems', () => {
    const st = make()
    const id = st.table[0][1], card = E.CARDS[id]
    expect(act(st, { a: 'buy', id })).toBeTruthy()
    st.p.p0.gems = [...card.cost, 0]
    card.cost.forEach((n, c) => { st.bank[c] -= n })
    expect(act(st, { a: 'buy', id })).toBe(null)
    expect(st.p.p0.cards).toEqual([id])
    expect(sum(st.p.p0.gems)).toBe(0)
    expect(E.priv(st, 'p0').bonus[card.c]).toBe(1)
    conserved(st, 4)
  })
  it('gives an elder once the discounts are there', () => {
    const st = make()
    const elder = st.elders[0]
    st.p.p0.cards = E.ELDERS[elder].req.flatMap((n, c) => E.CARDS.filter((x) => x.c === c && x.tier === 1 && !x.pts).slice(0, n).map((x) => x.id))
    act(st, { a: 'take', gems: st.bank.slice(0, 5).map((x, c) => (x ? c : -1)).filter((c) => c >= 0).slice(0, 3) })
    expect(st.p.p0.elders).toEqual([elder])
    expect(st.elders).not.toContain(elder)
    expect(E.pub(st).scores.p0).toBe(3)
  })
})

describe('ending', () => {
  const fifteen = () => E.CARDS.filter((c) => c.pts === 5).slice(0, 3).map((c) => c.id)
  it('finishes the round after somebody reaches 15', () => {
    const st = make(3)
    st.p.p1.cards = fifteen()
    act(st, { a: 'take', gems: [0, 1, 2] })
    act(st, { a: 'take', gems: [0, 1, 2] })
    expect([st.final, st.phase]).toEqual([true, 'turn'])
    act(st, { a: 'take', gems: [0, 1, 2] })
    expect(st.phase).toBe('over')
    expect(E.pub(st).order[0]).toBe('p1')
  })
  it('breaks a tie by fewer cards', () => {
    const st = make()
    st.p.p0.cards = [...fifteen(), E.CARDS.find((c) => !c.pts).id]
    st.p.p1.cards = fifteen()
    expect(E.ranking(st)).toEqual(['p1', 'p0'])
  })
})

describe('timer, host skip and bad input', () => {
  it('default moves advance the game and it cannot hang', () => {
    const st = make(3)
    for (let i = 0; i < 200 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
  })
  it('never throws on garbage', () => {
    const st = make()
    const junk = [undefined, null, 5, 'x', [], {}, { a: 'take' }, { a: 'take', gems: 'abc' }, { a: 'take', gems: [1e9] }, { a: 'take', gems: [null, {}, []] }, { a: 'buy', id: 1e12 }, { a: 'buy', id: '__proto__' }, { a: 'reserve', tier: 99 }, { a: 'reserve', id: -1 }, { a: 'discard', gems: [9] }, { a: 'pass' }, { a: 'next' }]
    const before = JSON.stringify(E.pub(st))
    for (const m of junk) for (const p of ['p0', 'p1', 'ghost', '__proto__']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    expect(JSON.stringify(E.pub(st))).toBe(before)
    expect(E.priv(st, 'ghost')).toBe(null)
    expect(E.botMove(st, 'ghost')).toBe(null)
  })
})

describe('computer players', () => {
  for (const n of [2, 3, 4, 5, 10]) {
    it(`finish complete games with ${n} players`, () => {
      for (let game = 0; game < (n > 4 ? 8 : 30); game++) {
        const st = E.create(ids(n), {}, ctx())
        for (let i = 0; i < 2000 && st.phase !== 'over'; i++) {
          const m = E.botMove(st, st.turn)
          expect(m).toBeTruthy()
          expect(E.handle(st, st.turn, m, ctx())).toBe(null)
        }
        expect(st.phase).toBe('over')
        // a real win, not the deadlock safety net
        expect(Math.max(...Object.values(E.pub(st).scores))).toBeGreaterThanOrEqual(E.sizes(n).win)
        const size = E.sizes(n)
        conserved(st, size.per, size.gold, size.copies)
      }
    }, 60000)
  }
})

describe('rendering', () => {
  const t = (zh) => zh
  const players = ids(10).map((id) => ({ id, name: 'N' + id, avatar: '🐇', connected: true }))
  const draw = (st) => {
    const mg = G.pub(st), v = { players, mg }
    const out = [renderToString(h(G.TV, { v, t, name: (p) => 'N' + p }))]
    for (const p of [...st.order, 'ghost']) out.push(renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid: p, mg: G.priv(st, p) }, send: () => {}, t })))
    for (const html of out) expect(html.replace(/<img[^>]*>/g, '')).not.toContain('🐇')
    return out
  }
  it('draws the TV and phones through a game, including discard and the end', () => {
    const st = G.create(ids(4), {}, ctx())
    draw(st)
    st.p[st.turn].gems = [3, 3, 3, 0, 0, 0]; st.p[st.turn].reserved = st.decks[2].splice(0, 2)
    G.handle(st, st.turn, { a: 'take', gems: [0, 1, 2] }, ctx())
    expect(st.phase).toBe('discard')
    draw(st)
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) { G.handle(st, st.turn, E.botMove(st, st.turn), ctx()); if (i % 7 === 0) draw(st) }
    draw(st)
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  }, 60000)
  it.each([5, 10])('draws a %i player table with every player on the TV', (n) => {
    const st = G.create(ids(n), {}, ctx())
    const tv = draw(st)[0]
    for (const p of st.order) expect(tv).toContain('N' + p)
    st.p[st.turn].gems = [3, 3, 3, 0, 0, 0]
    G.handle(st, st.turn, { a: 'take', gems: [0, 1, 2] }, ctx())
    draw(st)
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) { G.handle(st, st.turn, E.botMove(st, st.turn), ctx()); if (i % 41 === 0) draw(st) }
    draw(st)
  }, 60000)
})
