import { describe, it, expect } from 'vitest'
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import * as E from './engine'
import * as G from './index.jsx'

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i)
const ctx = (isHost = false) => ({ isHost, timer: () => {} })
const make = (n = 2) => { const st = E.create(ids(n), {}, ctx()); st.turn = 'p0'; return st }
const act = (st, msg) => E.handle(st, st.turn, msg, ctx())
const take = (from, color, row) => ({ a: 'take', from, color, row })
const count = (st) => st.bag.length + st.lid.length + st.center.length + st.factories.flat().length
  + st.order.reduce((s, p) => { const b = st.boards[p]; return s + b.wall.flat().filter(Boolean).length + b.rows.reduce((a, r) => a + r.n, 0) + b.floor.filter((x) => x !== E.MARK).length }, 0)

describe('setup', () => {
  it('lays 5, 7 or 9 trays of four from a bag of 100', () => {
    for (const [n, trays] of [[2, 5], [3, 7], [4, 9]]) {
      const st = make(n)
      expect(st.factories.length).toBe(trays)
      expect(st.factories.every((f) => f.length === 4)).toBe(true)
      expect(count(st)).toBe(100)
    }
  })
  it.each([[5, 11, 125], [10, 21, 250]])('gives %i players %i trays and a bag big enough to fill them', (n, trays, tiles) => {
    const st = make(n)
    expect(st.factories.length).toBe(trays)
    expect(st.factories.every((f) => f.length === 4)).toBe(true)
    expect(count(st)).toBe(tiles)
    const all = [...st.bag, ...st.factories.flat()]
    for (let c = 0; c < 5; c++) expect(all.filter((x) => x === c).length).toBe(tiles / 5)
    expect(st.deadline - Date.now()).toBeLessThanOrEqual(30000)
  })
  it('has each colour once in every wall row and column', () => {
    for (let i = 0; i < 5; i++) {
      expect(new Set([0, 1, 2, 3, 4].map((c) => E.colorAt(i, c))).size).toBe(5)
      expect(new Set([0, 1, 2, 3, 4].map((r) => E.colorAt(r, i))).size).toBe(5)
      for (let k = 0; k < 5; k++) expect(E.colorAt(i, E.colOf(i, k))).toBe(k)
    }
  })
})

describe('drafting', () => {
  it('moves leftovers to the centre and overflow to the floor', () => {
    const st = make()
    st.factories[0] = [0, 0, 0, 1]
    expect(act(st, take(0, 0, 1))).toBe(null)
    expect(st.boards.p0.rows[1]).toEqual({ c: 0, n: 2 })
    expect(st.boards.p0.floor).toEqual([0])
    expect(st.center).toEqual([1])
    expect(st.factories[0]).toEqual([])
    expect(st.turn).toBe('p1')
  })
  it('gives the seal to the first player who takes from the centre', () => {
    const st = make()
    st.center = [2, 2, 3]
    expect(act(st, take(-1, 2, 4))).toBe(null)
    expect(st.first).toBe('p0')
    expect(st.boards.p0.floor).toEqual([E.MARK])
    expect(st.center).toEqual([3])
    expect(act(st, take(-1, 3, 0))).toBe(null)
    expect(st.boards.p1.floor).toEqual([])
  })
  it('refuses wrong colours, mismatched rows and colours already on the wall', () => {
    const st = make()
    st.factories[0] = [0, 0, 1, 1]
    st.boards.p0.rows[2] = { c: 1, n: 1 }
    st.boards.p0.wall[3][E.colOf(3, 0)] = true
    expect(act(st, take(0, 4, 0))).toBeTruthy()
    expect(act(st, take(0, 0, 2))).toBeTruthy()
    expect(act(st, take(0, 0, 3))).toBeTruthy()
    expect(E.handle(st, 'p1', take(0, 0, 0), ctx())).toBeTruthy()
    expect(act(st, take(0, 0, -1))).toBe(null)
    expect(st.boards.p0.floor).toEqual([0, 0])
  })
})

describe('scoring', () => {
  it('counts the connected runs through a placed tile', () => {
    const wall = Array.from({ length: 5 }, () => [false, false, false, false, false])
    wall[2][2] = true
    expect(E.adjacency(wall, 2, 2)).toBe(1)
    wall[2][1] = wall[2][3] = true
    expect(E.adjacency(wall, 2, 2)).toBe(3)
    wall[1][2] = true
    expect(E.adjacency(wall, 2, 2)).toBe(5)
    wall[4][2] = true // a gap does not count
    expect(E.adjacency(wall, 2, 2)).toBe(5)
  })
  const lastTake = (st) => { st.factories = st.factories.map(() => []); st.center = [4]; st.marker = false }
  it('tiles full rows, keeps partial ones, charges the floor and starts the next round', () => {
    const st = make()
    st.boards.p1.rows[2] = { c: 0, n: 3 }
    st.boards.p1.rows[3] = { c: 1, n: 2 }
    st.boards.p1.floor = [E.MARK, 2, 2]
    st.boards.p1.score = 10
    st.first = 'p1'
    lastTake(st)
    expect(act(st, take(-1, 4, 0))).toBe(null)
    expect(st.phase).toBe('score')
    expect(st.boards.p0.score).toBe(1)
    expect(st.boards.p1.score).toBe(10 + 1 - 4)
    expect(st.boards.p1.wall[2][E.colOf(2, 0)]).toBe(true)
    expect(st.boards.p1.rows[2].n).toBe(0)
    expect(st.boards.p1.rows[3].n).toBe(2)
    expect(E.botMove(st, 'p0')).toBe(null)
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
    expect([st.phase, st.round, st.turn]).toEqual(['draft', 2, 'p1'])
  })
  it('never goes below zero', () => {
    const st = make()
    st.boards.p1.floor = [0, 0, 0, 0, 0, 0, 0]
    lastTake(st)
    act(st, take(-1, 4, -1))
    expect(st.boards.p1.score).toBe(0)
  })
  it('ends on a full wall row with row, column and colour bonuses', () => {
    const st = make()
    const b = st.boards.p0
    for (let c = 1; c < 5; c++) b.wall[0][c] = true
    for (let r = 1; r < 5; r++) b.wall[r][0] = true
    for (let r = 1; r < 5; r++) b.wall[r][E.colOf(r, E.colorAt(0, 0))] = true
    st.factories = st.factories.map(() => []); st.center = [E.colorAt(0, 0)]; st.marker = false
    expect(act(st, take(-1, E.colorAt(0, 0), 0))).toBe(null)
    expect(st.phase).toBe('over')
    expect(st.result.by.p0.bonus).toEqual({ rows: 1, cols: 1, colors: 1, pts: 19 })
    expect(E.pub(st).order[0]).toBe('p0')
  })
  it('refills the bag from the lid', () => {
    const st = make()
    st.phase = 'score'; st.lid = st.bag.concat(st.factories.flat()); st.bag = []; st.factories = st.factories.map(() => [])
    E.onTimer(st, 't', ctx())
    expect(st.factories.every((f) => f.length === 4)).toBe(true)
    expect(count(st)).toBe(100)
  })
})

describe('timer, host skip and bad input', () => {
  it('default moves alone finish a game', () => {
    const st = make(4)
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) E.onTimer(st, 't', ctx())
    expect(st.phase).toBe('over')
    E.handle(st, 'p0', { a: 'next' }, ctx(true))
  })
  it('never throws on garbage', () => {
    const st = make()
    const junk = [undefined, null, 5, 'x', [], {}, { a: 'take' }, take(99, 0, 0), take(1e12, 0, 0), take('0', 0, 0), take(0, 9, 0), take(0, '__proto__', 0), take(0, 0, 77), take(0, 0, '1'), take(null, null, null), { a: 'next' }]
    const before = JSON.stringify(E.pub(st))
    for (const m of junk) for (const p of ['p0', 'p1', 'ghost', '__proto__']) expect(() => E.handle(st, p, m, ctx())).not.toThrow()
    expect(JSON.stringify(E.pub(st))).toBe(before)
    expect(E.priv(st, 'ghost')).toBe(null)
  })
})

describe('computer players', () => {
  for (const n of [2, 3, 4, 5, 10]) {
    it(`finish complete games with ${n} players`, () => {
      for (let game = 0; game < (n > 4 ? 8 : 30); game++) {
        const st = E.create(ids(n), {}, ctx())
        for (let i = 0; i < 2000 && st.phase !== 'over'; i++) {
          if (st.phase === 'score') { E.onTimer(st, 't', ctx()); continue }
          const m = E.botMove(st, st.turn)
          expect(m).toBeTruthy()
          expect(E.handle(st, st.turn, m, ctx())).toBe(null)
          expect(count(st)).toBe(E.sizes(n).bag)
        }
        expect(st.phase).toBe('over')
        // ended by a finished wall row, not the round cap
        expect(st.order.some((p) => E.fullRows(st.boards[p].wall))).toBe(true)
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
  it('draws the TV and phones in drafting, scoring and the end', () => {
    const seen = new Set()
    for (const n of [2, 4]) {
      const st = G.create(ids(n), {}, ctx())
      for (let i = 0; i < 2000 && st.phase !== 'over'; i++) {
        if (i % 9 === 0 || st.phase === 'score') { draw(st); seen.add(st.phase) }
        if (st.phase === 'score') G.onTimer(st, 't', ctx()); else G.handle(st, st.turn, E.botMove(st, st.turn), ctx())
      }
      draw(st); seen.add(st.phase)
    }
    expect([...seen].sort()).toEqual(['draft', 'over', 'score'])
    renderToString(h(G.Rules, { big: true }))
    renderToString(h(G.Settings, { settings: {}, set: () => {} }))
  }, 60000)
  it.each([5, 10])('draws a %i player table with every board on the TV', (n) => {
    const st = G.create(ids(n), {}, ctx())
    const seen = new Set()
    for (let i = 0; i < 2000 && st.phase !== 'over'; i++) {
      if (i % 41 === 0 || st.phase === 'score') {
        const tv = draw(st)[0]; seen.add(st.phase)
        for (const p of st.order) expect(tv).toContain('N' + p)
      }
      if (st.phase === 'score') G.onTimer(st, 't', ctx()); else G.handle(st, st.turn, E.botMove(st, st.turn), ctx())
    }
    draw(st); seen.add(st.phase)
    expect([...seen].sort()).toEqual(['draft', 'over', 'score'])
  }, 60000)
})
