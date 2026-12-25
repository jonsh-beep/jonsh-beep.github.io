import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import { CITIES, ROUTES, TICKETS, COLORS } from './map'
import * as G from './index.jsx'

const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const step = (st) => {
  for (const p of st.order) {
    const m = E.botMove(st, p)
    if (m) { expect(E.handle(st, p, m, ctx()), JSON.stringify(m)).toBe(null); return true }
  }
  return false
}
const none = () => Object.fromEntries([...COLORS, 'rainbow'].map((c) => [c, 0]))
const hand = (o) => ({ ...none(), ...o })
const playing = (n = 3, opts = {}) => {
  const st = E.create(ids(n), opts, ctx())
  for (const p of st.order) E.handle(st, p, { a: 'keep', ids: st.pending[p] }, ctx())
  return st
}
const route = (color, len) => ROUTES.findIndex((r) => r.color === color && r.len === len && r.twin === null)
const cardCount = (st) => st.deck.length + st.discard.length + st.market.filter(Boolean).length + st.order.reduce((s, p) => s + E.totalCards(st.hands[p]), 0)

describe('map', () => {
  it('has 18 landmarks, all connected, and priced tickets', () => {
    expect(CITIES.length).toBe(18)
    expect(E.connected(ROUTES.map((_, i) => i), 0, 17)).toBe(true)
    for (let c = 1; c < CITIES.length; c++) expect(E.connected(ROUTES.map((_, i) => i), 0, c)).toBe(true)
    for (const t of TICKETS) { expect(t.v).toBeGreaterThan(3); expect(t.v).toBeLessThan(30) }
    expect(new Set(TICKETS.map((t) => [t.a, t.b].sort().join())).size).toBe(TICKETS.length)
    expect(ROUTES.reduce((s, r) => s + r.len, 0)).toBeGreaterThan(5 * 22)
  })
})

describe('rules', () => {
  it('deals cards and asks to keep at least 2 of 3 tickets', () => {
    const st = E.create(ids(4), {}, ctx())
    expect(E.totalCards(st.hands.p0)).toBe(4)
    expect(st.pending.p0.length).toBe(3)
    expect(cardCount(st)).toBe(110)
    expect(E.handle(st, 'p0', { a: 'keep', ids: [st.pending.p0[0]] }, ctx())).toBeTruthy()
    expect(E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx())).toBeTruthy()
    for (const p of st.order) expect(E.handle(st, p, { a: 'keep', ids: st.pending[p].slice(0, 2) }, ctx())).toBe(null)
    expect(st.phase).toBe('play')
    expect(st.turn).toBe('p0')
    expect(st.tdeck.length).toBe(TICKETS.length - 8)
  })
  it('a turn draws two cards, but a face-up wild counts as both', () => {
    const st = playing()
    expect(E.handle(st, 'p1', { a: 'draw', i: -1 }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx())
    expect(st.turn).toBe('p0')
    st.market[0] = 'rainbow'
    expect(E.handle(st, 'p0', { a: 'draw', i: 0 }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx())
    expect(st.turn).toBe('p1')
    st.market[2] = 'rainbow'
    E.handle(st, 'p1', { a: 'draw', i: 2 }, ctx())
    expect(st.turn).toBe('p2')
  })
  it('claiming pays colour then wilds, scores by length and keeps every card accounted for', () => {
    const st = playing()
    const i = route('ink', 6)
    st.hands.p0 = hand({ ink: 4, rainbow: 3, jade: 6 })
    expect(E.handle(st, 'p0', { a: 'claim', r: i, color: 'jade' }, ctx())).toBeTruthy()
    const before = cardCount(st)
    expect(E.handle(st, 'p0', { a: 'claim', r: i, color: 'ink' }, ctx())).toBe(null)
    expect(st.hands.p0).toEqual(hand({ rainbow: 1, jade: 6 }))
    expect(cardCount(st)).toBe(before)
    expect([st.scores.p0, st.pieces.p0, st.claimed[i]]).toEqual([15, 16, 'p0'])
    st.hands.p1 = hand({ ink: 9 })
    expect(E.handle(st, 'p1', { a: 'claim', r: i, color: 'ink' }, ctx())).toBeTruthy()
  })
  it('grey routes take any one colour', () => {
    const i = route('gray', 3)
    expect(E.payOptions(hand({ jade: 3, amber: 1, rainbow: 2 }), ROUTES[i])).toEqual(['jade', 'amber'])
    expect(E.payOptions(hand({ amber: 1 }), ROUTES[i])).toEqual([])
    expect(E.payOptions(hand({ rainbow: 3 }), ROUTES[i])).toEqual(['rainbow'])
  })
  it('double lanes: never both to one player, and only one opens with 2-3 players', () => {
    const i = ROUTES.findIndex((r) => r.twin !== null), j = ROUTES[i].twin
    const small = playing(3)
    small.claimed[i] = 'p0'
    expect(E.routeOpen(small, 'p1', j)).toBe(false)
    const big = playing(4)
    big.claimed[i] = 'p0'
    expect(E.routeOpen(big, 'p1', j)).toBe(true)
    expect(E.routeOpen(big, 'p0', j)).toBe(false)
  })
  it('drawing tickets keeps at least one and ends the turn', () => {
    const st = playing()
    E.handle(st, 'p0', { a: 'tickets' }, ctx())
    expect(E.handle(st, 'p0', { a: 'keep', ids: [] }, ctx())).toBeTruthy()
    E.handle(st, 'p0', { a: 'keep', ids: [st.pending.p0[1]] }, ctx())
    expect([st.tickets.p0.length, st.turn]).toEqual([4, 'p1'])
  })
  it('running low starts a last round; the end scores tickets and the longest path', () => {
    const st = playing(2)
    const a = ROUTES.findIndex((r) => r.a === 0 && r.b === 1) // 云隐峰-古剑冢
    st.claimed[a] = 'p1'
    st.tickets.p0 = [0]; st.tickets.p1 = [2]
    st.pieces.p0 = 4
    st.hands.p0 = hand({ rainbow: 2 })
    const i = ROUTES.findIndex((r, k) => r.len === 2 && k !== a)
    E.handle(st, 'p0', { a: 'claim', r: i, color: 'rainbow' }, ctx())
    expect(st.last).toEqual({ by: 'p0', left: 2 })
    E.handle(st, 'p1', { a: 'draw', i: -1 }, ctx()); E.handle(st, 'p1', { a: 'draw', i: -1 }, ctx())
    expect(st.phase).toBe('play')
    E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx()); E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx())
    expect(st.phase).toBe('over')
    const r = st.result
    expect(r.p0.ticketSum).toBe(-TICKETS[0].v)
    expect(r.p1.longest).toBe(3)
    expect(r.p1.bonus).toBe(10)
    expect(r.p0.bonus).toBe(0)
    expect(st.scores.p0).toBe(2 - TICKETS[0].v)
  })
  it('longest path does not reuse a route', () => {
    const tri = [[0, 1], [1, 5], [0, 5]].map(([a, b]) => ROUTES.findIndex((r) => r.a === a && r.b === b))
    expect(E.longestPath(tri).len).toBe(7)
    expect(E.longestPath([]).len).toBe(0)
  })
  it('public state hides hands and tickets until the end', () => {
    const st = playing()
    const p = E.pub(st)
    expect(p.tickets).toBeUndefined()
    expect(p.hands).toBeUndefined()
    expect(p.result).toBe(null)
    E.handle(st, 'p0', { a: 'draw', i: -1 }, ctx())
    expect(E.pub(st).events.filter((e) => e.k === 'draw').at(-1).card).toBe(null)
  })
})

describe('robustness', () => {
  it('never throws on garbage and keeps the deck whole', () => {
    const junk = [null, undefined, 7, 'x', [], {}, { a: null }, { a: 'keep' }, { a: 'keep', ids: 'all' }, { a: 'keep', ids: [999, {}, null] }, { a: 'draw' }, { a: 'draw', i: 99 }, { a: 'draw', i: -2 }, { a: 'draw', i: '0' }, { a: 'draw', i: 1.5 },
      { a: 'claim' }, { a: 'claim', r: 1e12 }, { a: 'claim', r: -1 }, { a: 'claim', r: 0, color: '__proto__' }, { a: 'claim', r: '0', color: {} }, { a: 'pass' }, { a: 'next' }, { a: '__proto__' }]
    const st = E.create(ids(5), {}, ctx())
    for (let i = 0; i < 3000 && st.phase !== 'over'; i++) {
      E.handle(st, st.order[i % 5], junk[i % junk.length], ctx())
      E.handle(st, 'ghost', junk[(i * 7) % junk.length], ctx())
      if (!step(st)) E.onTimer(st, 't', ctx())
      expect(cardCount(st)).toBe(110)
    }
    expect(st.phase).toBe('over')
  }, 60000)
  it('computer players finish games at every size and setting', () => {
    for (const n of [2, 3, 4, 5]) for (const pieces of E.PIECES) for (let g = 0; g < 4; g++) {
      const st = E.create(ids(n), { pieces }, ctx())
      for (let i = 0; i < 6000 && st.phase !== 'over'; i++) if (!step(st)) E.onTimer(st, 't', ctx())
      expect(st.phase).toBe('over')
      expect(st.turnNo).toBeLessThanOrEqual(E.MAX_TURNS)
      for (const p of st.order) expect(st.scores[p]).toBe(st.result[p].total)
    }
  }, 90000)
  it('timeouts alone and host skips alone reach the end', () => {
    for (const n of [2, 5]) {
      const a = E.create(ids(n), {}, ctx()), b = E.create(ids(n), {}, ctx())
      for (let i = 0; i < 2000 && a.phase !== 'over'; i++) E.onTimer(a, 't', ctx())
      for (let i = 0; i < 2000 && b.phase !== 'over'; i++) E.handle(b, 'host', { a: 'next' }, ctx(true))
      expect([a.phase, b.phase]).toEqual(['over', 'over'])
    }
  }, 60000)
})

describe('screens render', () => {
  const players = ids(5).map((i) => ({ id: i, name: 'N' + i, avatar: '🐇' }))
  const t = (zh) => zh
  const draw = (st, tr = t) => {
    const mg = E.pub(st)
    const out = [renderToString(h(G.TV, { v: { players, mg }, t: tr, name: (i) => 'N' + i }))]
    for (const p of [...st.order, 'ghost']) out.push(renderToString(h(G.Phone, { pub: { players, mg, hostId: 'p0' }, me: { pid: p, mg: E.priv(st, p) }, send: () => {}, t: tr })))
    return out
  }
  it('renders ticket choice, a turn with claims, ticket draw and the reveal', () => {
    const st = E.create(ids(5), {}, ctx())
    expect(draw(st)[1]).toContain('秘密航线')
    for (const p of st.order) E.handle(st, p, { a: 'keep', ids: st.pending[p] }, ctx())
    st.hands.p0 = hand({ rainbow: 6, jade: 3 })
    expect(draw(st)[1]).toContain('可以开通的航线')
    E.handle(st, 'p0', { a: 'claim', r: route('ink', 6), color: 'rainbow' }, ctx())
    E.handle(st, 'p1', { a: 'tickets' }, ctx())
    draw(st, (zh, en) => en)
    st.last = { by: 'p1', left: 1 }
    E.handle(st, 'p1', { a: 'keep', ids: st.pending.p1 }, ctx())
    expect(st.phase).toBe('over')
    const out = draw(st)
    expect(out[0]).toContain('Np0')
    expect(out[1]).toContain('结算')
    expect(renderToString(h(G.Rules, { big: true }))).toContain('目标')
    expect(renderToString(h(G.Settings, { settings: {}, set: () => {} }))).toContain('22')
    for (const html of out) expect(html.replace(/<[^>]*>/g, '')).not.toContain('🐇')
  })
})
